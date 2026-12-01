(()=>{'use strict';
const $=id=>document.getElementById(id);
const put=(id,text)=>$(id).textContent=String(text);
/* Independent synthetic hero scenarios. Never populate real workspace evidence. */
const demoPolicy={maxHigh:0,maxCritical:0,requiredJobs:['test','build'],expectedCommit:'a'.repeat(40)};
function showScenario(scenario){
 const high=scenario==='fail'?1:0;
 const audit={auditReportVersion:2,vulnerabilities:high?{'synthetic-package':{severity:'high'}}:{},metadata:{vulnerabilities:{info:0,low:0,moderate:0,high,critical:0,total:high}}};
 const run=scenario==='unknown'?null:{headSha:demoPolicy.expectedCommit,status:'completed',conclusion:'success',jobs:demoPolicy.requiredJobs.map(name=>({name,status:'completed',conclusion:'success'}))};
 const result=ReleaseGate.evaluate({audit,run,policy:demoPolicy});
 $('hero-board').dataset.outcome=result.status;
 for(const severity of ['critical','high','moderate','low'])put('demo-'+severity,result.dependencies?.[severity]??'—');
 const jobs=result.ci?.required??[];
 const passed=jobs.filter(j=>j.status==='pass').length;
 const ci=result.ci?.overall??'unknown';
 put('demo-ci',ci==='pass'?'Passed':ci==='fail'?'Failed':'Missing');
 put('demo-ci-icon',ci==='pass'?'✓':ci==='fail'?'×':'—');
 put('demo-jobs',result.ci?passed+' / '+demoPolicy.requiredJobs.length+' required jobs':'CI not supplied');
 document.querySelectorAll('.job-meter span').forEach((node,i)=>node.dataset.state=jobs[i]?.status??'unknown');
 put('demo-decision',({pass:'Meets policy',fail:'Blocked',unknown:'Insufficient evidence'})[result.status]);
 put('demo-reason',result.status==='fail'?'High severity exceeds the selected limit.':result.status==='pass'?'All supplied checks meet the selected criteria.':'CI evidence is needed before a decision.');
 const count=result.checks.filter(c=>c.status==='pass').length;
 put('demo-count',count+' / '+result.checks.length+' checks passed');
 const dependencyChecks=result.checks.filter(c=>['audit','high','critical'].includes(c.id));
 const groupStatus=checks=>checks.some(c=>c.status==='fail')?'fail':checks.length&&checks.every(c=>c.status==='pass')?'pass':'unknown';
 const states={audit:groupStatus(dependencyChecks),commit:result.checks.find(c=>c.id==='commit')?.status??'unknown',jobs:groupStatus(result.checks.filter(c=>c.id==='job')),policy:result.status};
 document.querySelectorAll('.timeline-step').forEach(node=>{const state=states[node.dataset.check];node.dataset.state=state;node.setAttribute('aria-label',node.textContent.trim()+': '+state);});
 document.querySelectorAll('[data-scenario]').forEach(node=>node.setAttribute('aria-pressed',String(node.dataset.scenario===scenario)));
}
document.querySelectorAll('[data-scenario]').forEach(node=>node.addEventListener('click',()=>showScenario(node.dataset.scenario)));
showScenario('fail');
const scene=document.querySelector('.hero-scene');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const pointer=matchMedia('(pointer: fine)');
let tiltFrame=0;
scene.addEventListener('pointermove',event=>{if(motion.matches||!pointer.matches)return;const bounds=scene.getBoundingClientRect();const x=(event.clientX-bounds.left)/bounds.width-.5,y=(event.clientY-bounds.top)/bounds.height-.5;cancelAnimationFrame(tiltFrame);tiltFrame=requestAnimationFrame(()=>{scene.style.setProperty('--tilt-x',(-y*3).toFixed(2)+'deg');scene.style.setProperty('--tilt-y',(x*4).toFixed(2)+'deg');});});
function resetTilt(){cancelAnimationFrame(tiltFrame);scene.style.setProperty('--tilt-x','0deg');scene.style.setProperty('--tilt-y','0deg');}
scene.addEventListener('pointerleave',resetTilt);motion.addEventListener('change',resetTilt);

let audit=null,run=null,last=null,synthetic=false;const generation={audit:0,run:0};const busy={audit:false,run:false};const invalid={audit:false,run:false};
function invalidate(){last=null;$('results').hidden=true;$('export').disabled=true;$('error').hidden=true;}
function info(id,text,error=false){put(id+'-info',text);$(id+'-info').classList.toggle('error',error);}
function updateBusy(){$('evaluate').disabled=busy.audit||busy.run;}
async function readFile(id){
 // Never mix a synthetic counterpart with user-provided evidence.
 if(synthetic){const other=id==='audit'?'run':'audit';generation[other]++;busy[other]=false;invalid[other]=false;$(other).value='';info(other,'Not supplied');audit=null;run=null;$('commit').value='';}
 const token=++generation[id];invalidate();synthetic=false;busy[id]=false;invalid[id]=false;
 if(id==='audit')audit=null;else run=null;
 const file=$(id).files[0];if(!file){info(id,'Not supplied');updateBusy();return;}
 busy[id]=true;updateBusy();info(id,'Reading locally…');
 try{if(file.size>ReleaseGate.MAX_JSON)throw new Error('File exceeds 2 MB.');const value=ReleaseGate.parseReport(await file.text());if(token!==generation[id])return;if(id==='audit')audit=value;else run=value;info(id,'Report loaded. Content will be validated during evaluation.');}
 catch(e){if(token===generation[id]){invalid[id]=true;info(id,e.message,true);}}
 finally{if(token===generation[id]){busy[id]=false;updateBusy();}}
}
for(const id of ['audit','run'])$(id).addEventListener('change',()=>readFile(id));
for(const id of ['commit','high','critical','jobs'])$(id).addEventListener('input',invalidate);
function reset(){
 for(const id of ['audit','run']){generation[id]++;busy[id]=false;invalid[id]=false;$(id).value='';info(id,'Not supplied');}
 audit=null;run=null;synthetic=false;$('commit').value='';$('high').value='0';$('critical').value='0';$('jobs').value='test\nbuild';
 invalidate();updateBusy();$('checks').replaceChildren();$('metrics').replaceChildren();put('status','Insufficient evidence');put('mode','');
}
function evaluate(){
 invalidate();if(busy.audit||busy.run)return;
 try{const policy={expectedCommit:$('commit').value.trim(),maxHigh:$('high').valueAsNumber,maxCritical:$('critical').valueAsNumber,requiredJobs:$('jobs').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)};
 const result=ReleaseGate.evaluate({audit,run,policy});
 for(const id of ['audit','run'])if(invalid[id]){const check=result.checks.find(c=>c.id===(id==='audit'?'audit':'ci'));if(check)check.detail='Selected file is not valid JSON evidence';}
 last={...result,inputMode:synthetic?'synthetic-example':'user-provided'};
 $('decision').dataset.state=result.status;put('status',({pass:'Meets selected policy',fail:'Policy failed',unknown:'Insufficient evidence'})[result.status]);put('mode',synthetic?'Synthetic example · not a real release':'User-provided reports');
 $('metrics').replaceChildren();
 const stats=[['High severity',result.dependencies?.high],['Critical severity',result.dependencies?.critical],['Vulnerable packages',result.dependencies?.total],['CI jobs reported',result.ci?.reportedJobs]];
 for(const [label,val] of stats){const box=document.createElement('div');box.className='metric';const s=document.createElement('span');s.textContent=label;const b=document.createElement('b');b.textContent=val??'N/A';box.append(s,b);$('metrics').append(box);}
 $('checks').replaceChildren();
 const names={audit:'Dependency audit',high:'High severity',critical:'Critical severity',ci:'CI evidence',commit:'Commit match',run:'Run conclusion',job:'Required job'};
 for(const c of result.checks){const tr=document.createElement('tr');for(const [i,value] of [names[c.id]||c.id,({pass:'Pass',fail:'Fail',unknown:'Unknown'})[c.status],c.detail].entries()){const td=document.createElement('td');td.textContent=value;if(i===1){td.className='state';td.dataset.state=c.status;}tr.append(td);} $('checks').append(tr);}
 $('results').hidden=false;$('export').disabled=false;
 }catch(e){put('error',e.message);$('error').hidden=false;}
}
$('sample').addEventListener('click',()=>{reset();synthetic=true;const sha='a'.repeat(40);audit={auditReportVersion:2,vulnerabilities:{'sample-package':{severity:'high'}},metadata:{vulnerabilities:{info:0,low:0,moderate:0,high:1,critical:0,total:1}}};run={headSha:sha,status:'completed',conclusion:'success',jobs:['test','build'].map(name=>({name,status:'completed',conclusion:'success'}))};$('commit').value=sha;info('audit','Synthetic report · one high-severity package');info('run','Synthetic CI report · two successful jobs');evaluate();});
$('clear').addEventListener('click',reset);
$('evaluate').addEventListener('click',evaluate);
$('export').addEventListener('click',()=>{if(!last)return;const blob=new Blob([JSON.stringify(last,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='release-evidence-decision.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
})();