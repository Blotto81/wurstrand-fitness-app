/* Browser-independent regression of the event UI, using a synthetic server and
 * lightweight DOM stub. No real player data, no production date override. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const source=fs.readFileSync('modules/holidays/newyear.js','utf8');
const css=fs.readFileSync('modules/holidays/newyear.css','utf8');
const members=['Thorsten','Basti','Marian','Fabi'];
const sleep=()=>new Promise(r=>setImmediate(r));
async function flush(){for(let i=0;i<6;i++)await sleep();}
function harness(initialDay,reduce=false){
 let currentDay=initialDay,player=members[0],storedFigure=null,storedEnvelope=null,sequence=0;
 const nodes=new Map(),storage=new Map(),events={},timers=new Map(),calls=[],downloads=[],revoked=[];let downloadFails=false;
 class Node{
  constructor(tag='div',selector=''){this.tag=tag;this.selector=selector;this.nodes=new Map();this.children=[];this.dataset={};this.style={};this.disabled=false;this.checked=false;this.value='';this.open=false;this.classList={add:n=>this.classes=(this.classes||'')+' '+n};}
  set id(v){this._id=v;nodes.set(v,this)}get id(){return this._id}
  set innerHTML(v){this.html=v;this.nodes.clear();}get innerHTML(){return this.html||''}
  append(n){this.children.push(n);}after(n){this.children.push(n);}
  prepend(n){this.children.unshift(n);}remove(){nodes.delete(this._id);}click(){if(this.tag==='a'){if(downloadFails)throw Error('download denied');downloads.push({filename:this.download,href:this.href,blob:blobs.get(this.href)});}}
  replaceChildren(){this.innerHTML='';}
  setAttribute(n,v){(this.attrs||={})[n]=v;}
  focus(){this.focused=true;}showModal(){this.open=true;}close(){this.open=false;}
  addEventListener(){}
  querySelector(q){if(!this.nodes.has(q))this.nodes.set(q,new Node('span',q));return this.nodes.get(q);}
  querySelectorAll(q){if(q!=='[data-ny]')return [];return [...this.innerHTML.matchAll(/data-ny="([^"]+)"/g)].map(m=>{const el=this.querySelector('[data-ny="'+m[1]+'"]');el.dataset.ny=m[1];return el;});}
  insertAdjacentHTML(where,value){this.inserted=(this.inserted||'')+value;}
 }
 const blobs=new Map();const URL={createObjectURL:blob=>{const url='blob:synthetic-'+(blobs.size+1);blobs.set(url,blob);return url;},revokeObjectURL:url=>{revoked.push(url);blobs.delete(url);}};
 const document={body:new Node(),hidden:false,createElement:t=>new Node(t),getElementById:k=>nodes.get(k)||null,addEventListener:(k,cb)=>events[k]=cb};
 nodes.set('dashboard',new Node());nodes.set('settings',new Node());
 const now=()=>({today:currentDay,server_now:currentDay+'T10:00:00Z',valid_until:currentDay+'T23:59:59Z'});
 const supabaseClient={rpc:async(method,args)=>{calls.push({method,args});if(method==='wrc_newyear_clock')return {data:now()};
  if(method==='wrc_oracle'){if(args.p_draw&&storedFigure===null)storedFigure=4;return {data:{...now(),figure:storedFigure}};}
  if(method==='wrc_future_letter'){if(args.p_ciphertext&&!storedEnvelope)storedEnvelope=args;const readable=!!storedEnvelope&&['07-01','12-30','12-31'].includes(currentDay.slice(5))&&Number(currentDay.slice(0,4))===args.p_year;return {data:{...now(),exists:!!storedEnvelope,readable,matches:true,ciphertext:readable?storedEnvelope.p_ciphertext:null,iv:readable?storedEnvelope.p_iv:null}};}
  throw Error('Unexpected RPC');}};
 const win={addEventListener:(k,cb)=>events[k]=cb};
 const context={window:win,document,WRCHolidayCalendar:{members},WRCHolidayData:{preview:false},location:{hostname:'production.test'},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},wrcDevicePlayer:()=>player,supabaseClient,crypto:webcrypto,Blob,URL,TextEncoder,TextDecoder,performance,atob,btoa,matchMedia:()=>({matches:reduce}),navigator:{clipboard:{writeText:async()=>{}}},setTimeout:(fn,ms)=>{timers.set(++sequence,{fn,ms});return sequence;},clearTimeout:id=>timers.delete(id),setInterval:()=>0,console};
 vm.runInNewContext(source,context);return {events,storage,calls,timers,document,downloads,revoked,failDownload:()=>{downloadFails=true;},context:win.WRCNewYear,host:()=>nodes.get('wrcNewYearMoment'),dialog:()=>document.body.children.find(n=>n.tag==='dialog'),setDay:d=>currentDay=d,setPlayer:p=>player=p};
}
(async()=>{
 const h=harness('2026-12-30');await h.events.DOMContentLoaded();await flush();
 assert.equal(h.host(),undefined);
 for(const [date,writing,target,phase] of [['2026-12-30',false,2026,null],['2026-12-31',true,2027,null],['2027-01-01',true,2027,null],['2027-01-02',false,2027,null],['2027-07-01',false,2027,'mid'],['2027-07-02',false,2027,'collect'],['2027-12-30',false,2027,'end'],['2027-12-31',true,2028,'end']]){
  const c=h.context.context(date);assert.equal(c.writing,writing);assert.equal(c.target,target);assert.equal(c.phase,phase);
 }
 h.setDay('2026-12-31');await h.events.online();await flush();
 const host=h.host();assert.ok(host);assert.equal(host.dataset.edition,String(2027%3));assert.match(host.innerHTML,/ny-hero/);assert.match(host.innerHTML,/aria-hidden="true"/);
 const original=host.innerHTML;await h.events.online();await flush();assert.equal(host.innerHTML,original); // no visual restart for a clock refresh
 await host.querySelector('[data-ny="oracle"]').onclick();await flush();
 let d=h.dialog();assert.equal(d.open,true);assert.equal(d.dataset.scene,'ritual');assert.equal(d.attrs['aria-labelledby'],'nyDialogTitle');assert.ok(d.querySelector('#nyDialogTitle').focused);
 const draw=d.querySelector('#nyDraw');assert.equal(draw.disabled,false);const drawing=draw.onclick();await flush();
 const forming=d.querySelector('.ny-oracle').querySelector('.ny-ritual-stage').inserted;
 assert.match(forming,/ny-forming.*aria-hidden="true"/);assert.ok(!forming.includes('<button'));assert.match(draw.inserted,/--duration:5200ms/);
 assert.ok([...h.timers.values()].some(t=>t.ms===5200));await draw.onclick();await drawing;await flush();
 assert.equal(d.dataset.scene,'reveal');assert.match(d.innerHTML,/ny-reveal-art/);
 assert.equal(h.calls.filter(c=>c.method==='wrc_oracle'&&c.args.p_draw).length,1);
 await host.querySelector('[data-ny="oracle"]').onclick();await flush();assert.equal(d.dataset.scene,'reveal');assert.equal(h.calls.filter(c=>c.method==='wrc_oracle'&&c.args.p_draw).length,1);
 await host.querySelector('[data-ny="write"]').onclick();await flush();
 assert.equal(d.dataset.scene,'letter');
 assert.ok(d.innerHTML.indexOf('nyCodeSaved')<d.innerHTML.indexOf('nyText'));
 const recoveryCode=d.innerHTML.match(/value="(WRC-2027-[0-9a-f]{64})"/)[1];
 assert.match(d.innerHTML,/id="nyDownload"/);
 const beforeDownloads=h.calls.length; const beforeStorage=JSON.stringify([...h.storage]);
 d.querySelector('#nyDownload').onclick();
 assert.equal(h.downloads.length,1);const card=h.downloads[0],cardText=await card.blob.text();
 assert.equal(card.filename,'WRC-Zukunftsbrief-2027-Wiederherstellung.txt');
 assert.ok(cardText.includes(recoveryCode));assert.match(cardText,/1\. Juli sowie am 30\. und 31\. Dezember 2027/);assert.match(cardText,/Nicht teilen!/);
 assert.ok(!cardText.includes('Synthetic test only'));assert.ok(!card.filename.includes(recoveryCode));
 assert.equal(h.calls.length,beforeDownloads);assert.equal(JSON.stringify([...h.storage]),beforeStorage);
 assert.equal(d.querySelector('#nyCodeSaved').checked,false);
 const revoke=[...h.timers.values()].find(x=>x.ms===30000);assert.ok(revoke);revoke.fn();assert.ok(h.revoked.includes(card.href));
 const t=d.querySelector('#nyText'),b=d.querySelector('#nySeal'),check=d.querySelector('#nyCodeSaved');
 t.value='Synthetic test only';t.oninput();await flush();assert.equal(b.disabled,true);
 check.checked=true;check.onchange();assert.equal(b.disabled,false);
 const saving=b.onclick();for(let i=0;i<100&&!d.innerHTML.includes('nySkip');i++)await new Promise(r=>setTimeout(r,5));
 assert.ok(d.innerHTML.includes('nySkip'),d.querySelector('.ny-status').textContent||'No animation after saving');assert.match(d.innerHTML,/--duration:8500ms/);
 const saved=h.calls.find(c=>c.method==='wrc_future_letter'&&c.args.p_ciphertext);
 assert.ok(saved);assert.equal(saved.args.p_year,2027);assert.ok(!JSON.stringify(saved.args).includes('Synthetic test only'));await d.querySelector('#nySkip').onclick();await saving;await flush();
 assert.equal(h.storage.get('wrcFuture:Thorsten:2027:receipt'),'1');assert.equal(h.storage.has('wrcFuture:Thorsten:2027:draft'),false);
 assert.match(d.innerHTML,/id="nyDownload"/);d.querySelector('#nyDownload').onclick();
 assert.equal(await h.downloads[1].blob.text(),cardText);
 h.setPlayer('Basti');h.events['wrc:identity']();assert.equal(d.open,false);assert.equal(d.innerHTML,'');
 // Restore an existing envelope without a local unlocked key and download its unchanged code.
 h.setPlayer('Thorsten');h.events['wrc:identity']();
 const access=h.document.getElementById('nyRecoveryAccess');assert.ok(access);
 await access.onclick();d.querySelector('#nyYear').value='2027';d.querySelector('#nyYearGo').onclick();
 d.querySelector('#nyCode').value=recoveryCode;await d.querySelector('#nyRecover').onclick();
 assert.match(d.innerHTML,/Dein Brief ist unterwegs/);d.querySelector('#nyDownload').onclick();
 assert.equal(await h.downloads[2].blob.text(),cardText);
 // During the summer reading window the same code remains downloadable after opening.
 h.setDay('2027-07-01');await h.events.online();await access.onclick();
 d.querySelector('#nyYear').value='2027';d.querySelector('#nyYearGo').onclick();
 d.querySelector('#nyCode').value=recoveryCode;const restoring=d.querySelector('#nyRecover').onclick();
 for(let i=0;i<100&&!/nySkip|nyRead/.test(d.innerHTML);i++)await new Promise(r=>setTimeout(r,5));
 if(d.innerHTML.includes('nySkip'))d.querySelector('#nySkip').onclick();await restoring;assert.match(d.innerHTML,/nyRead/);
 const reading=d.querySelector('#nyRead').onclick();await flush();assert.match(d.innerHTML,/nySkip/);d.querySelector('#nySkip').onclick();await reading;
 assert.match(d.innerHTML,/Synthetic test only/);assert.match(d.innerHTML,/<details class="ny-recovery">/);
 d.querySelector('#nyDownload').onclick();assert.equal(await h.downloads[3].blob.text(),cardText);
 h.failDownload();d.querySelector('#nyDownload').onclick();assert.match(d.querySelector('.ny-status').textContent,/Download nicht möglich/);
 assert.equal(h.calls.filter(c=>c.method==='wrc_future_letter'&&c.args.p_ciphertext).length,1);
 // Reduced motion still draws exactly once and has no wait beyond the next run-loop.
 const r=harness('2027-01-01',true);r.events.DOMContentLoaded();await flush();
 await r.host().querySelector('[data-ny="oracle"]').onclick();await flush();
 const dr=r.dialog().querySelector('#nyDraw'),reveal=dr.onclick();await flush();
 const timer=[...r.timers.values()].find(t=>t.ms===0);assert.ok(timer);timer.fn();await reveal;assert.equal(r.dialog().dataset.scene,'reveal');
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);assert.match(css,/\.ny-firework,\.ny-forming,\.ny-timeline\{display:none!important\}/);
 assert.match(css,/\.ny-forming\{left:50%;top:52%/);
 assert.match(fs.readFileSync('modules/post/post.js','utf8'),/\.wr-announcement\[open\], \.wrc-ny-dialog\[open\]/);
 assert.ok(Number(fs.readFileSync('service-worker.js','utf8').match(/wrc-app-v(\d+)/)?.[1])>=130);
 console.log('New Year: dates, annual style, modal focus, existing result, skip, encrypted save, identity lock, private recovery download (write, sealed, restored, read, failure) and reduced motion passed.');
})().catch(err=>{console.error(err);process.exitCode=1;});
