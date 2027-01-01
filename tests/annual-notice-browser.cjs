/* All dates and notices below are synthetic. No network calls, real catalog
   payloads or production-day overrides. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'modules/holidays/annual-notice.js'),'utf8');
const css=fs.readFileSync(path.join(root,'modules/holidays/annual-notice.css'),'utf8');
const base=fs.existsSync(path.join(root,'style.css'))?fs.readFileSync(path.join(root,'style.css'),'utf8'):'';
const calendar=fs.readFileSync(path.join(root,'modules/holidays/holiday-calendar.js'),'utf8');
const memberNames=['Thorsten','Basti','Fabi','Marian'];
const placeholder={mode:'modal',theme:'system',interaction:'button',sender:'WRC · Testansicht',eyebrow:'Beispielmitteilung',title:'Eine neutrale Testmitteilung für die WRC',message:'Diese neutrale Entwicklungsansicht prüft die mobile Darstellung sowie Zeilenumbrüche, Abstände und gut lesbare Informationen. Hallo, {player}.',detailLabel:'Beispiel für die Anzeige',detailValue:'Testwert 123',detailNote:'Dieser Text dient ausschließlich der technischen Prüfung.',action:'Beispiel ansehen',reveal:'Technische Testauflösung',revealText:'Dies ist lediglich ein neutraler Test für den zweiten Bildschirm.',choices:['Erste Testoption','Andere Testoption']};
const actual=process.env.PRIVATE_NOTICE_FIXTURES?JSON.parse(fs.readFileSync(process.env.PRIVATE_NOTICE_FIXTURES,'utf8')):null;
const html='<!doctype html><html lang="de"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+base+'\n'+css+'\n.panel:not(.active){display:none}.wrap{max-width:900px;margin:auto;padding:12px}</style></head><body><div class="wrap"><header><h1>WRC</h1></header><div class="panel active" id="dashboard"><h2>Dashboard</h2><p id="real">Echter Testinhalt: 42 Punkte</p><button id="realButton">Normaler Button</button></div><div class="panel" id="spieler">Spieler</div><div class="panel" id="dartPanel">Dart</div><div class="panel" id="eintragen"><input id="entry"></div></div></body></html>';
const start='2027-04-01T10:00:00+02:00';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox']});
 try{
  const serverReceipts=new Set();
  async function mount({notice=placeholder,width=390,height=844,date=start,player='Thorsten',blocked=false,preview=false,reducedMotion='no-preference',fresh=true,oldPage=null}={}){
   const context=oldPage?.context()||await browser.newContext({viewport:{width,height},reducedMotion});
   const page=oldPage||await context.newPage();
   if(!oldPage){
    await page.route('https://wrc.test/**',r=>r.request().url().endsWith('.png')?r.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect width="48" height="48" rx="8" fill="#28405e"/><text x="24" y="29" text-anchor="middle" fill="white" font-size="12">WRC</text></svg>'}):r.fulfill({status:200,contentType:'text/html',body:html}));
    await page.clock.install({time:new Date(date)});
    // This stub shares receipts outside the page, so reload/another device
    // exercises the one-issuance contract without touching a real DB.
   }
   await page.goto('https://wrc.test/');
   await page.evaluate(({notice,player,blocked,preview})=>{
    window.noticeFixture=notice;window.player=player;window.calls=0;window.ordinaryClicks=0;
    window.wrcDevicePlayer=()=>window.player;
    window.WRCBirthdayData={preview};
    document.getElementById('realButton').onclick=()=>window.ordinaryClicks++;
    if(blocked){const d=document.createElement('dialog');d.id='blocker';d.textContent='Other event';document.body.append(d);d.showModal();}
   },{notice,player,blocked,preview});
   if(!oldPage)await page.exposeFunction('claimTest',({p,d,token,fresh})=>{
    const k=p+':'+d;
    if(serverReceipts.has(k))return null;
    serverReceipts.add(k);return true;
   });
   if(fresh)serverReceipts.delete(player+':'+date.slice(0,10));
   await page.addScriptTag({content:calendar});
   await page.evaluate(()=>{
    window.supabaseClient={rpc:async(method,params)=>{
     if(method!=='wrc_annual_notice')throw Error('wrong RPC');
     window.calls++;const d=WRCHolidayCalendar.berlinDate();
     const yes=await window.claimTest({p:params.p_player,d,token:params.p_request});
     return {data:{day:d,notice:yes?window.noticeFixture:null,server_now:new Date().toISOString(),expires_at:new Date(d+'T22:00:00Z').toISOString()},error:null};
    }};
   });
   await page.addScriptTag({content:source});
   // The app normally loads before DOMContentLoaded; dispatch it here after adding scripts.
   await page.evaluate(()=>document.dispatchEvent(new Event('DOMContentLoaded')));
   await page.clock.runFor(2500);await page.waitForTimeout(40);
   return page;
  }
  async function visible(page,phase='notice'){await page.locator('.wrc-annual-notice[data-phase="'+phase+'"]').waitFor({state:'visible',timeout:4000});}
  async function geometry(page){
   const g=await page.locator('.wrc-annual-notice').evaluate(el=>{
    const r=el.getBoundingClientRect();const overflowing=[...el.querySelectorAll('h2,h3,p,strong,button')].filter(n=>n.scrollWidth>n.clientWidth+2).length;
    return {x:r.x,w:r.width,y:r.y,h:r.height,vw:innerWidth,vh:innerHeight,overflowing,scrollable:el.scrollHeight>el.clientHeight};
   });
   assert.ok(g.x>=-1&&g.x+g.w<=g.vw+1,'horizontal bounds');
   assert.equal(g.overflowing,0,'text overflow');
   return g;
  }
  const tests=actual||[placeholder,{...placeholder,mode:'inline',theme:'policy',interaction:'choice'},{...placeholder,mode:'context',theme:'release',interaction:'auto'}];
  let checked=0;
  for(let i=0;i<tests.length;i++){
   for(const [w,h] of [[320,640],[390,844],[768,1024],[1440,900]]){
    const p=await mount({notice:tests[i],width:w,height:h,player:memberNames[i%4]});
    if(tests[i].mode==='context'){await p.clock.runFor(5500);await p.waitForTimeout(30);}
    await visible(p);await geometry(p);
    if(!actual&&i===0&&w===390&&process.env.NOTICE_SCREENSHOT_DIR)await p.screenshot({path:process.env.NOTICE_SCREENSHOT_DIR+'/notice-neutral.png'});
    const b=p.locator('.an-actions button').first();await b.click();
    await visible(p,'reveal');await geometry(p);
    if(!actual&&i===0&&w===390&&process.env.NOTICE_SCREENSHOT_DIR)await p.screenshot({path:process.env.NOTICE_SCREENSHOT_DIR+'/reveal-neutral.png'});
    await p.locator('[data-an-close]').click();
    assert.equal(await p.locator('.wrc-annual-notice').count(),0);
    assert.equal(await p.locator('#real').textContent(),'Echter Testinhalt: 42 Punkte');
    await p.locator('#realButton').click();assert.equal(await p.evaluate(()=>ordinaryClicks),1);
    await p.context().close();checked++;
   }
  }
  const p=await mount({blocked:true});assert.equal(await p.evaluate(()=>calls),0);await p.evaluate(()=>document.getElementById('blocker').close());await p.clock.runFor(2000);await visible(p);
  await p.keyboard.press('Escape');await visible(p,'reveal');await p.keyboard.press('Escape');assert.equal(await p.locator('.wrc-annual-notice').count(),0);
  await p.clock.runFor(5000);assert.equal(await p.locator('.wrc-annual-notice').count(),0);
  await mount({oldPage:p,fresh:false});assert.equal(await p.locator('.wrc-annual-notice').count(),0);
  await p.context().close();
  for(const date of ['2027-03-31T12:00:00+02:00','2027-04-02T12:00:00+02:00','2026-04-01T12:00:00+02:00']){
   const o=await mount({date});assert.equal(await o.evaluate(()=>calls),0);await o.context().close();
  }
  for(const date of ['2028-04-01T12:00:00+02:00','2035-04-01T12:00:00+02:00','2056-04-01T12:00:00+02:00']){
   const o=await mount({date});await visible(o);await o.context().close();
  }
  const sandbox=await mount({preview:true});assert.equal(await sandbox.evaluate(()=>calls),0);await sandbox.context().close();
  const auto=await mount({notice:{...placeholder,interaction:'auto'},reducedMotion:'reduce'});await visible(auto);await auto.clock.runFor(9000);await visible(auto,'reveal');assert.equal(await auto.locator('.an-confetti').evaluate(el=>getComputedStyle(el).display),'none');await auto.context().close();
  const identity=await mount();await visible(identity);await identity.evaluate(()=>{window.player='Basti';window.dispatchEvent(new Event('wrc:identity'));});assert.equal(await identity.locator('.wrc-annual-notice').count(),0);await identity.context().close();
  console.log('PASS',checked,'responsive notice / reveal pairs; app controls, dismissal, one-time receipt, other dialogs, calendar dates, reduced motion and identity rotation.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
