const {chromium}=require('playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const assets={'/':'index.html','/gate.js':'gate.js','/ui.js':'ui.js'};
const server=http.createServer((req,res)=>{const file=assets[req.url];if(!file){res.writeHead(404);return res.end()}res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':'text/html; charset=utf-8');res.end(fs.readFileSync(path.resolve(__dirname,'..',file)))});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch();const context=await browser.newContext({acceptDownloads:true,reducedMotion:'reduce',viewport:{width:1440,height:900}});const page=await context.newPage(),errors=[],external=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>{if(!r.request().url().startsWith(origin+'/')){external.push(r.request().url());return r.abort()}return r.continue()});
 await page.goto(origin+'/');await page.locator('#sample').focus();await page.locator('#sample').press('Enter');
 assert.equal(await page.locator('#status').innerText(),'Policy failed');assert.match(await page.locator('#mode').innerText(),/Synthetic example/);
 await page.locator('#high').fill('1');assert.ok(await page.locator('#export').isDisabled());await page.locator('#evaluate').click();assert.equal(await page.locator('#status').innerText(),'Meets selected policy');
 const download=page.waitForEvent('download');await page.locator('#export').click();const file=await download;const summary=JSON.parse(fs.readFileSync(await file.path(),'utf8'));assert.equal(summary.inputMode,'synthetic-example');assert.equal(summary.status,'pass');assert.ok(!JSON.stringify(summary).includes('sample-package'));
 for(const width of [1440,1024,768,390,320]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow at '+width);}
 const sha='b'.repeat(40),audit={auditReportVersion:2,vulnerabilities:{},metadata:{vulnerabilities:{info:0,low:0,moderate:0,high:0,critical:0,total:0}}},run={headSha:sha,status:'completed',conclusion:'success',jobs:['test','build'].map(name=>({name,status:'completed',conclusion:'success'}))};
 const load=async(id,value)=>{await page.locator('#'+id).setInputFiles({name:id+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});await page.waitForFunction(id=>document.getElementById(id+'-info').textContent.startsWith('Report loaded'),id)};
 await load('audit',audit);assert.equal(await page.locator('#run-info').innerText(),'Not supplied');assert.equal(await page.locator('#commit').inputValue(),'');await page.locator('#commit').fill(sha);await page.locator('#evaluate').click();assert.equal(await page.locator('#status').innerText(),'Insufficient evidence');
 await load('run',run);await page.locator('#evaluate').click();assert.equal(await page.locator('#status').innerText(),'Meets selected policy');
 await page.locator('#commit').fill('c'.repeat(40));await page.locator('#evaluate').click();assert.equal(await page.locator('#status').innerText(),'Policy failed');
 await page.locator('#audit').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('not JSON')});await page.waitForFunction(()=>document.getElementById('audit-info').classList.contains('error'));await page.locator('#commit').fill(sha);await page.locator('#evaluate').click();assert.equal(await page.locator('#status').innerText(),'Insufficient evidence');
 await page.locator('#clear').click();assert.ok(await page.locator('#results').isHidden());assert.ok(await page.locator('#export').isDisabled());assert.equal(await page.locator('#checks tr').count(),0);assert.equal(await page.locator('#audit').inputValue(),'');
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
 console.log('Synthetic and supplied evidence, policy changes, no demo mixing, export, invalid input, reset, five widths and no external requests passed.');
 }finally{if(browser)await browser.close();if(server.listening)await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});
