/* Deterministic UI contract regression without a browser or production
 * connection. All payloads in the repository are invented test examples. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('modules/holidays/annual-notice.js','utf8');
const css=fs.readFileSync('modules/holidays/annual-notice.css','utf8');
const testPayload={mode:'modal',theme:'system',interaction:'button',sender:'WRC · Test',eyebrow:'Test',title:'Neutraler Test für {player}',message:'Testnachricht',detailLabel:'Beispiel',detailValue:'123',detailNote:'Test Detail',action:'Ansehen',reveal:'Test beendet',revealText:'Kein echter Aprilscherz.',choices:['Option A','Option B']};
const members=['Thorsten','Basti','Fabi','Marian'];
const examplePayloads=[testPayload,{...testPayload,mode:'inline',theme:'release',interaction:'choice'},{...testPayload,mode:'context',theme:'policy',interaction:'auto'}];
const all=process.env.PRIVATE_NOTICE_FIXTURES?JSON.parse(fs.readFileSync(process.env.PRIVATE_NOTICE_FIXTURES,'utf8')):examplePayloads;
function harness(n=testPayload, initial={}){
 let time=0,d=initial.day||'2027-04-01',p=initial.player??'Thorsten',hidden=false,blocked=false,active='dashboard',preview=!!initial.preview,tokenCount=0;
 const rpcCalls=[],roots=[],timers=new Map(),storage=initial.storage||new Map();
 let seq=0,staleDate=false,fail=false;
 class Node {
  constructor(tag='div',id=''){this.tagName=tag.toUpperCase();this.id=id;this.dataset={};this.nodes=new Map();this.children=[];this.isConnected=true;this.open=false;this.attrs={};this.listeners={};this.className='';this.classList={contains:x=>x==='active'&&this.id===active};}
  set innerHTML(x){this.html=x;this.nodes.clear();}get innerHTML(){return this.html||'';}
  setAttribute(k,v){this.attrs[k]=v;}
  querySelector(k){if(!this.nodes.has(k))this.nodes.set(k,new Node('button',k));return this.nodes.get(k);}
  querySelectorAll(k){return [this.querySelector(k)];}
  matches(){return false;}closest(k){return k==='.panel.active'&&this.parent?.id===active?this.parent:null;}
  getClientRects(){return [1];}focus(){}
  addEventListener(k,f){this.listeners[k]=f;}
  append(n){n.parent=this;n.isConnected=true;if(n.className==='wrc-annual-notice')roots.push(n);}
  prepend(n){if(!roots.includes(n))this.append(n);else n.parent=this;}
  showModal(){this.open=true;}
  close(){this.open=false;this.listeners.close?.();}
  remove(){this.isConnected=false;const i=roots.indexOf(this);if(i>=0)roots.splice(i,1);}
 }
 const body=new Node('body'),panels=new Map(['dashboard','spieler','analyse','dartPanel','eintragen'].map(x=>[x,new Node('div',x)]));
 const document={body,activeElement:body,get hidden(){return hidden;},getElementById:k=>panels.get(k),querySelector:k=>k==='.panel.active'?panels.get(active):null,querySelectorAll:()=>blocked?[new Node('dialog')]:[],createElement:t=>new Node(t),addEventListener(){}};
 const ctx={window:{addEventListener(){}},document,WRCHolidayCalendar:{members,berlinDate:()=>d,preview:false},WRCBirthdayData:{get preview(){return preview}},performance:{now:()=>time},wrcDevicePlayer:()=>p,crypto:{randomUUID:()=>String(++tokenCount)},setTimeout:(fn,delay)=>{timers.set(++seq,{fn,delay});return seq;},clearTimeout:id=>timers.delete(id),setInterval(){},getComputedStyle:()=>({visibility:'visible'}),supabaseClient:{rpc:async(method,args)=>{
   rpcCalls.push({method,args});if(fail)return {error:new Error('offline')};
   const k=args.p_player+':'+d,exists=storage.get(k);
   if(exists&&exists!==args.p_request)return {data:{day:d,notice:null}};
   storage.set(k,args.p_request);
   return {data:{day:staleDate?'2027-03-31':d,notice:n,server_now:'2027-04-01T10:00:00Z',expires_at:'2027-04-01T22:00:00Z'}};
 } }};
 vm.runInNewContext(source.replace(/\}\)\(\);\s*$/,'window.test={tick,reveal,close,validPayload};})();'),ctx);
 return {roots,rpcCalls,storage,timers,...ctx.window.test,advance:ms=>{time+=ms;},date:x=>d=x,player:x=>p=x,active:x=>active=x,hidden:x=>hidden=x,blocked:x=>blocked=x,fail:x=>fail=x,stale:x=>staleDate=x};
}
(async()=>{
 for(const n of all){
  const h=harness(n);
  assert.ok(h.validPayload(n));
  await h.tick();h.advance(5000);await h.tick();
  assert.equal(h.roots.length,1);const root=h.roots[0];
  assert.equal(root.dataset.phase,'notice');assert.equal(root.dataset.theme,n.theme);
  assert.equal(root.tagName,n.mode==='inline'?'SECTION':'DIALOG');
  assert.equal(h.rpcCalls.length,1);
  assert.ok(!root.innerHTML.includes('{player}'));assert.ok(!root.innerHTML.includes('April, April!'));
  assert.ok(h.timers.size);
  const t=[...h.timers.values()].find(x=>x.delay===8500||x.delay===18000);assert.ok(t);
  if(n.interaction==='auto')t.fn();else root.querySelector('[data-an-reveal]').onclick();
  assert.equal(root.dataset.phase,'reveal');assert.ok(root.innerHTML.includes('April, April!'));
  root.querySelector('[data-an-close]').onclick();assert.equal(h.roots.length,0);
  await h.tick();assert.equal(h.rpcCalls.length,1);
 }
 for(const day of ['2026-04-01','2027-03-31','2027-04-02','2028-02-29']){
  const h=harness(testPayload,{day});await h.tick();assert.equal(h.rpcCalls.length,0);
 }
 for(const day of ['2028-04-01','2035-04-01','2056-04-01']){
  const h=harness(testPayload,{day});await h.tick();assert.equal(h.roots.length,1);
 }
 for(const init of [{preview:true},{player:''}]){
  const h=harness(testPayload,init);await h.tick();assert.equal(h.rpcCalls.length,0);
 }
 const h=harness();h.blocked(true);await h.tick();assert.equal(h.rpcCalls.length,0);
 h.blocked(false);h.active('dartPanel');await h.tick();assert.equal(h.rpcCalls.length,0);
 h.active('eintragen');await h.tick();assert.equal(h.rpcCalls.length,0);
 h.active('dashboard');h.hidden(true);await h.tick();assert.equal(h.rpcCalls.length,0);
 h.hidden(false);await h.tick();assert.equal(h.roots.length,1);
 h.date('2027-04-02');await h.tick();assert.equal(h.roots.length,0);
 const same=harness(testPayload,{storage:h.storage});same.storage.set('Thorsten:2027-04-01','another-device');await same.tick();assert.equal(same.roots.length,0);
 const switched=harness();await switched.tick();switched.player('Basti');await switched.tick();assert.equal(switched.roots.length,1);assert.equal(switched.rpcCalls.length,2);
 const offline=harness();offline.fail(true);await offline.tick();assert.equal(offline.roots.length,0);await offline.tick();assert.equal(offline.rpcCalls.length,1);offline.advance(31000);offline.fail(false);await offline.tick();assert.equal(offline.roots.length,1);
 const stale=harness();stale.stale(true);await stale.tick();assert.equal(stale.roots.length,0);
 const xss=harness({...testPayload,title:'<script>test</script>'});await xss.tick();assert.ok(xss.roots[0].innerHTML.includes('&lt;script&gt;'));
 const inline=harness({...testPayload,mode:'inline'});await inline.tick();inline.active('spieler');await inline.tick();assert.equal(inline.roots[0].dataset.phase,'reveal');
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/max-height:calc\(100dvh/);
 assert.match(fs.readFileSync('index.html','utf8'),/modules\/holidays\/annual-notice\.js/);
 assert.match(fs.readFileSync('service-worker.js','utf8'),/modules\/holidays\/annual-notice\.css/);
 console.log('PASS',all.length,'rendering payloads and variants; dates, once-only delivery, identity, other interactions, offline retry, escaping, reduced-motion and integration checks.');
})().catch(err=>{console.error(err.stack);process.exitCode=1;});
