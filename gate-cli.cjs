#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const {parseReport,evaluate,MAX_JSON}=require('./gate.js');
function read(path){if(path==='-')return null;if(!fs.statSync(path).isFile()||fs.statSync(path).size>MAX_JSON)throw new Error('Input must be a regular JSON file within 2 MB.');return parseReport(fs.readFileSync(path,'utf8'))}
try{
 const args=process.argv.slice(2);
 if(args.length!==3)throw new Error('Usage: node gate-cli.cjs npm-audit.json ci-run.json policy.json (use - for missing evidence)');
 const [audit,run,policy]=args.map(read);
 const result=evaluate({audit,run,policy});
 process.stdout.write(JSON.stringify(result,null,2)+'\n');
 process.exitCode=result.status==='pass'?0:result.status==='fail'?1:2;
}catch(e){process.stderr.write('Evidence gate: '+e.message+'\n');process.exitCode=2;}
