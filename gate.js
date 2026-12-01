/* Release evidence gate — inspect reports, never execute scans or supplied code. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ReleaseGate=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const LEVELS=['info','low','moderate','high','critical'];
const MAX_JSON=2_000_000;
function object(v){return !!v&&typeof v==='object'&&!Array.isArray(v);}
function parseReport(text){if(typeof text!=='string'||text.length>MAX_JSON)throw new Error('Report exceeds the 2 million character limit.');let value;try{value=JSON.parse(text)}catch{throw new Error('Invalid JSON report.')}if(!object(value))throw new Error('Report must be a JSON object.');return value;}
function count(v){return Number.isSafeInteger(v)&&v>=0;}
function auditCounts(audit){
 if(!object(audit)||audit.auditReportVersion!==2||audit.error||!object(audit.vulnerabilities)||!object(audit.metadata)||!object(audit.metadata.vulnerabilities))throw new Error('Expected a complete npm audit version 2 report.');
 const declared=audit.metadata.vulnerabilities;
 if(!LEVELS.every(k=>count(declared[k]))||!count(declared.total))throw new Error('Audit severity totals are missing or invalid.');
 const actual=Object.fromEntries(LEVELS.map(k=>[k,0]));
 for(const entry of Object.values(audit.vulnerabilities)){
  if(!object(entry)||!LEVELS.includes(entry.severity))throw new Error('Invalid vulnerability entry.');
  actual[entry.severity]++;
 }
 const total=LEVELS.reduce((sum,k)=>sum+actual[k],0);
 if(total!==declared.total||LEVELS.some(k=>declared[k]!==actual[k]))throw new Error('Audit severity totals do not match the package entries.');
 return {...actual,total};
}
function normalizePolicy(policy){
 if(!object(policy))throw new Error('Policy is required.');
 const {maxHigh,maxCritical,requiredJobs,expectedCommit}=policy;
 if(!count(maxHigh)||maxHigh>100000||!count(maxCritical)||maxCritical>100000)throw new Error('Severity limits must be whole numbers from 0 to 100,000.');
 if(!Array.isArray(requiredJobs)||!requiredJobs.length||requiredJobs.length>50||requiredJobs.some(n=>typeof n!=='string'||!n.trim()||n.length>200))throw new Error('Specify 1–50 exact required CI job names.');
 const jobs=requiredJobs.map(n=>n.trim());
 if(new Set(jobs).size!==jobs.length)throw new Error('Required CI job names must be unique.');
 if(typeof expectedCommit!=='string'||!/^[a-f0-9]{40}$/i.test(expectedCommit))throw new Error('Expected commit must be a full 40-character Git SHA.');
 return {maxHigh,maxCritical,requiredJobs:jobs,expectedCommit:expectedCommit.toLowerCase()};
}
function inspectRun(run,policy){
 if(!object(run)||typeof run.headSha!=='string'||!/^[a-f0-9]{40}$/i.test(run.headSha)||typeof run.status!=='string'||!Array.isArray(run.jobs))throw new Error('Expected a GitHub CLI run report with headSha, status, conclusion and jobs.');
 const jobs=run.jobs;
 if(jobs.length>500||jobs.some(j=>!object(j)||typeof j.name!=='string'||typeof j.status!=='string'||!(j.conclusion===null||typeof j.conclusion==='string')))throw new Error('CI job evidence is invalid or exceeds 500 jobs.');
 const match=run.headSha.toLowerCase()===policy.expectedCommit;
 const overall=run.status!=='completed'?'unknown':run.conclusion==='success'?'pass':typeof run.conclusion==='string'&&run.conclusion.length?'fail':'unknown';
 const required=policy.requiredJobs.map(name=>{
  const matches=jobs.filter(j=>j.name===name);
  if(!matches.length)return {name,status:'unknown',reason:'Required job missing'};
  if(matches.length!==1)return {name,status:'unknown',reason:'Ambiguous repeated job name'};
  const job=matches[0];
  if(job.status!=='completed')return {name,status:'unknown',reason:'Job not completed'};
  if(job.conclusion==='success')return {name,status:'pass',reason:'Completed successfully'};
  if(!job.conclusion)return {name,status:'unknown',reason:'Conclusion missing'};
  return {name,status:'fail',reason:'Required job did not succeed'};
 });
 return {match,overall,required,reportedJobs:jobs.length};
}
function evaluate({audit,run,policy}){
 const p=normalizePolicy(policy);const checks=[];let dependencies=null,ci=null;
 function add(id,status,detail){checks.push({id,status,detail});}
 if(audit==null){add('audit','unknown','Dependency audit not supplied');}
 else{try{dependencies=auditCounts(audit);add('high',dependencies.high<=p.maxHigh?'pass':'fail',dependencies.high+' high-severity packages; limit '+p.maxHigh);add('critical',dependencies.critical<=p.maxCritical?'pass':'fail',dependencies.critical+' critical-severity packages; limit '+p.maxCritical);}catch(e){add('audit','unknown',e.message)}}
 if(run==null){add('ci','unknown','CI run evidence not supplied');}
 else{try{ci=inspectRun(run,p);add('commit',ci.match?'pass':'fail',ci.match?'CI evidence matches the expected commit':'CI evidence is for another commit');add('run',ci.overall,'Overall CI run');for(const j of ci.required)add('job',j.status,j.name+': '+j.reason);}catch(e){add('ci','unknown',e.message)}}
 const status=checks.some(c=>c.status==='fail')?'fail':checks.some(c=>c.status==='unknown')?'unknown':'pass';
 return {version:1,status,policy:p,dependencies,ci,checks,limitations:'Checks supplied report content only. Does not authenticate evidence, prove audit provenance or freshness, scan code, or certify release safety.'};
}
return {parseReport,auditCounts,normalizePolicy,inspectRun,evaluate,MAX_JSON};
});
