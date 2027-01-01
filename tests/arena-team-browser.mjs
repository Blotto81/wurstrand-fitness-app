import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const id='wash-test',today='2027-01-01',people=['Thorsten','Basti','Fabi','Marian'];
const challenge={id,creator:'Thorsten',title:'Waschbrettbauch 2.000 Sit-Ups im Januar',kind:'team',mechanic:'total',metric:'manual',unit:'Wiederholungen',target:2000,starts_on:today,ends_on:'2027-01-31',description:'Gemeinsam 2.000 Sit-ups.',revision:1};
const snapshot={today,challenges:[challenge],members:people.map(person=>({challenge_id:id,person,status:'active',joined_on:today})),results:[{challenge_id:id,person:'Thorsten',day:today,value:20,id:'t',revision:1},{challenge_id:id,person:'Fabi',day:today,value:10,id:'f',revision:1}],activity:[],reactions:[],history:[],stages:[]};
const server=http.createServer((q,s)=>{
 if(q.url.startsWith('/__arena/')){s.setHeader('Content-Type','application/json');return s.end(JSON.stringify({data:q.url.endsWith('wrc_arena_snapshot')?snapshot:{claimed:false}}));}
 try{const p=path.join(root,decodeURIComponent(q.url.split('?')[0]));s.setHeader('Content-Type',({'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css'})[path.extname(p)]||'application/octet-stream');s.end(fs.readFileSync(p));}catch{s.statusCode=404;s.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
try{
 const page=await browser.newPage({viewport:{width:390,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('wrcDevicePlayerV1','Thorsten'));
 await page.goto('http://127.0.0.1:'+server.address().port+'/tests/arena-preview.html');
 await page.waitForFunction(()=>window.WRCArena?.items().some(x=>x.result.teamTotal===30));
 async function check(selector,total='30',target='2.000',values=['20','0','10','0']){
  const box=page.locator(selector);
  assert.equal(await box.locator('.arena-team-total strong').textContent(),total);
  assert.ok((await box.locator('.arena-team-total>span').textContent()).includes(target));
  assert.deepEqual(await box.locator('.arena-team-name strong').allTextContents(),people);
  assert.deepEqual(await box.locator('.arena-team-contribution').allTextContents(),values);
  assert.equal(await box.locator('.arena-team-bar').getAttribute('aria-valuenow'),String(Math.min(challenge.target,Number(total.replaceAll('.','').replace(',','.')))));
  assert.equal(await box.locator('details .arena-team-person').count(),0);
 }
 await check('#arenaDashboard .arena-team-overview');
 await check('#arenaPanel .arena-team-overview');
 // Details and profile use the same total, and reactions remain available.
 await page.locator('#arenaDashboard [data-arena=details]').click();
 await check('dialog .arena-team-overview');
 assert.equal(await page.locator('dialog .arena-reactions button').count(),12);
 assert.equal(await page.locator('dialog .arena-team-entry button').count(),1);
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:900});
  assert.ok(await page.locator('dialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'detail horizontal overflow at '+width);
  assert.ok(await page.locator('dialog .arena-team-total strong').evaluate(e=>parseFloat(getComputedStyle(e).fontSize)>=29));
  assert.ok(await page.locator('dialog .arena-team-person-line').first().evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  if(process.env.ARENA_SCREENSHOTS&&width===390)await page.screenshot({path:process.env.ARENA_SCREENSHOTS+'/detail.png'});
 }
 await page.locator('dialog [data-arena=close]').click();
 await page.setViewportSize({width:390,height:900});
 if(process.env.ARENA_SCREENSHOTS)await page.screenshot({path:process.env.ARENA_SCREENSHOTS+'/overview.png'});
 await page.evaluate(()=>{const sel=document.createElement('select');sel.id='playerSelect';sel.innerHTML='<option value="Fabi">Fabi</option>';document.body.append(sel);});
 await page.evaluate(()=>WRCArena.refresh());
 await page.waitForSelector('#arenaPersonal .arena-team-overview');
 await check('#arenaPersonal .arena-team-overview');
 await page.locator('#arenaPersonal [data-arena=inspect]').click();
 await check('dialog .arena-team-overview');
 assert.equal(await page.locator('dialog [data-arena=record]').count(),0);
 await page.locator('dialog [data-arena=close]').click();
 // Revised figures are automatically rendered for the team, including overachievement.
 snapshot.results[0].value=2100;
 await page.evaluate(()=>WRCArena.refresh());
 await page.waitForFunction(()=>WRCArena.items().some(x=>x.result.teamTotal===2110));
 await check('#arenaPanel .arena-team-overview','2.110','2.000',['2.100','0','10','0']);
 assert.equal(await page.locator('#arenaPanel .arena-team-bar>span').getAttribute('style'),'width:100%');
 assert.ok((await page.locator('#arenaPanel .arena-team-meta').textContent()).includes('Ziel erreicht'));
 assert.deepEqual(errors,[]);
 console.log('PASS team total and all contributors: dashboard, Arena, detail, player profile, corrections, overachievement and responsive layout');
}finally{await browser.close();server.close();}
