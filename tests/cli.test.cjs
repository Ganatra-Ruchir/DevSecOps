const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const cli=path.resolve(__dirname,'../gate-cli.cjs');
function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'release-gate-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const sha='a'.repeat(40);
 const write=(name,value)=>{const file=path.join(dir,name);fs.writeFileSync(file,typeof value==='string'?value:JSON.stringify(value));return file};
 const audit={auditReportVersion:2,vulnerabilities:{},metadata:{vulnerabilities:{info:0,low:0,moderate:0,high:0,critical:0,total:0}}};
 const run={headSha:sha,status:'completed',conclusion:'success',jobs:[{name:'test',status:'completed',conclusion:'success'}]};
 const policy={expectedCommit:sha,requiredJobs:['test'],maxHigh:0,maxCritical:0};
 return {write,audit,run,policy,invoke:(args)=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8',timeout:10000})};
}
test('CLI returns 0 only when complete supplied evidence meets policy',t=>{const f=fixture(t);const r=f.invoke([f.write('audit.json',f.audit),f.write('run.json',f.run),f.write('policy.json',f.policy)]);assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).status,'pass');});
test('CLI exits 1 on policy failure with structured evidence',t=>{const f=fixture(t);f.audit.vulnerabilities.pkg={severity:'high'};f.audit.metadata.vulnerabilities.high=1;f.audit.metadata.vulnerabilities.total=1;const r=f.invoke([f.write('a.json',f.audit),f.write('r.json',f.run),f.write('p.json',f.policy)]);assert.equal(r.status,1,r.stderr);assert.equal(JSON.parse(r.stdout).status,'fail');});
test('CLI missing evidence exits 2 without inventing zero counts',t=>{const f=fixture(t);const r=f.invoke(['-',f.write('r.json',f.run),f.write('p.json',f.policy)]);assert.equal(r.status,2);const result=JSON.parse(r.stdout);assert.equal(result.status,'unknown');assert.equal(result.dependencies,null);});
test('CLI rejects malformed JSON, invalid policy and wrong argument count',t=>{const f=fixture(t);const a=f.write('a.json',f.audit),r=f.write('r.json',f.run),p=f.write('p.json',f.policy);for(const args of [[f.write('bad.json','{broken'),r,p],[a,r,f.write('invalid.json',{...f.policy,maxHigh:-1})],[a,r]]){const result=f.invoke(args);assert.equal(result.status,2);assert.match(result.stderr,/Evidence gate:/);assert.equal(result.stdout,'');}});
test('CLI refuses oversized input before parsing',t=>{const f=fixture(t);const r=f.invoke([f.write('big.json',' '.repeat(2000001)),f.write('r.json',f.run),f.write('p.json',f.policy)]);assert.equal(r.status,2);assert.match(r.stderr,/within 2 MB/);});
