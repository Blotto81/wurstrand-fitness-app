'use strict';
// Isolated DOM/timer tests with synthetic locations, fake receipts and dates.
// No real storage, network calls, hidden locations or personal letters.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(p,'utf8');
function harness(reduce=false){
 const ids=new Map(),elements=[],timers=new Map(),events={};let counter=0;
 class Node{
  constructor(tag='div'){this.tag=tag;this.dataset={};this.nodes=new Map();this.children=[];this.hidden=false;this.open=false;this.isConnected=true;this.disabled=false;this.style={setProperty(){}};this.classList={add:n=>this.classes=(this.classes||'')+' '+n,remove(){},toggle(){}};elements.push(this);}
  set id(v){this._id=v;ids.set(v,this)}get id(){return this._id}
  set innerHTML(v){this.html=v;this.nodes.clear()}get innerHTML(){return this.html||''}
  append(n){this.children.push(n);n.parentElement=this;}
  remove(){ids.delete(this._id);this.open=false;this.isConnected=false;}replaceChildren(){this.innerHTML='';}
  setAttribute(n,v){(this.attrs||={})[n]=v}getAttribute(n){return this.attrs?.[n]}
  focus(){this.focused=true}getClientRects(){return this.isConnected&&!this.hidden?[{}]:[]}
  showModal(){this.open=true}close(){this.open=false}
  querySelector(q){if(q==='.ws-festival-intro'&&!this.innerHTML.includes('ws-festival-intro'))return null;
   if(!this.nodes.has(q))this.nodes.set(q,new Node());return this.nodes.get(q);}
  querySelectorAll(q){if(q==='.ws-chapters i')return Array.from({length:6},(_,i)=>this.querySelector('chapter-'+i));return [];}
  addEventListener(k,f){(this.listeners||={})[k]=f}
 }
 const body=new Node('body'),document={body,activeElement:new Node('button'),hidden:false,
  createElement:t=>new Node(t),getElementById:id=>ids.get(id)||null,
  querySelector:q=>ids.get(q.slice(1))||null,
  querySelectorAll:q=>q.includes('dialog[open]')?elements.filter(n=>n.tag==='dialog'&&n.open):q.includes('data-wrc-spring="egg"')?elements.filter(n=>n.isConnected&&n.dataset.wrcSpring==='egg'):[],
  addEventListener:(k,fn)=>events[k]=fn,removeEventListener(){}};
 const setT=(fn,ms)=>{if(ms===0){queueMicrotask(fn);return ++counter;}const id=++counter;timers.set(id,{fn,ms});return id;};
 const clearT=id=>timers.delete(id);
 const c=vm.createContext({document,window:null,console,matchMedia:()=>({matches:reduce}),requestAnimationFrame:fn=>{fn();return 1},setTimeout:setT,clearTimeout:clearT,setInterval:setT,clearInterval:clearT,addEventListener(){},MutationObserver:class{observe(){}},location:{hostname:'localhost'}});
 c.window=c;
 return {c,document,Node,ids,elements,timers,events,dialog:()=>elements.find(n=>n.open&&n.tag==='dialog'),tick:ms=>{const z=[...timers].find(([,t])=>t.ms===ms);assert.ok(z,'missing timed phase '+ms);timers.delete(z[0]);z[1].fn();}};
}
async function spring(reduce){
 const h=harness(reduce),{c,Node,ids}=h;
 const members=['A','B','C','D'],records=[];
 const costumes=members.map((player,i)=>({player,title:'Test '+player,detail:'Synthetic',color:'#bcadef',hat:'crown',prop:i}));
 c.WRCSpringCore={members,FIRST_YEAR:2027,shuffle:x=>x.slice(),costumes:()=>costumes,eggOwner:(year,id)=>members[Math.floor(id/2)]};
 c.WRCSpringData={preview:true,ready:true,records:()=>records.slice(),firstCarnival:async()=>false,claim:async(p,egg)=>{records.push({player:p,egg_id:egg});}};
 c.WRCHolidayCalendar={resolve:()=>null};c.WRCHolidayData={today:()=>''};
 c.WRCSpringLocations=Array.from({length:8},(_,i)=>({selector:'#synthetic'+i,variant:0}));
 for(let i=0;i<8;i++){const n=new Node();n.id='synthetic'+i;}
 vm.runInContext(read('modules/holidays/spring-art.js'),c);vm.runInContext(read('modules/holidays/spring-ui.js'),c);
 const egg1=c.WRCSpringArt.egg(0),egg2=c.WRCSpringArt.egg(0);assert.notEqual(egg1.match(/id="([^"]+)/)[1],egg2.match(/id="([^"]+)/)[1]);
 const ui=c.WRCSpringUI,host=new Node();
 ui.sync({type:'carnival',year:2027},'A');ui.render(host,{type:'carnival',year:2027},'A');
 assert.ok(host.innerHTML.includes('ws-festival-intro'));assert.ok(host.innerHTML.includes('ws-cast-details'));
 ui.openShow(2027);let d=h.dialog();assert.ok(d);const stage=d.querySelector('.ws-stage');
 if(!reduce){
  assert.ok(stage.innerHTML.includes('ws-show-opening'));h.tick(3000);assert.ok(stage.innerHTML.includes('ws-solo'));assert.ok(stage.innerHTML.includes('Test A'));
  d.querySelector('[data-show-pause]').onclick();assert.ok(![...h.timers.values()].some(t=>t.ms===4300));
  d.querySelector('[data-show-next]').onclick();assert.ok(stage.innerHTML.includes('Test B'));assert.ok(![...h.timers.values()].some(t=>t.ms===4300));
  d.querySelector('[data-show-skip]').onclick();
 }
 assert.ok(stage.innerHTML.includes('ws-final-cast'));assert.ok(d.querySelector('[data-show-skip]').hidden);d.querySelector('[data-show-next]').onclick();assert.ok(!h.dialog());
 ui.sync({type:'easter',year:2027},'A');ui.render(host,{type:'easter',year:2027},'A');assert.ok(host.innerHTML.includes('ws-own-progress'));
 const egg=ids.get('wrcSpringEgg0'),wrong=ids.get('wrcSpringEgg2');
 // The mount creates a real button as a child: the public click handler is tested.
 wrong.children[0].listeners.click({stopPropagation(){}});assert.equal(records.length,0);assert.ok(h.ids.get('wrcSpringNotice').textContent.includes('Finger weg'));
 assert.ok(!h.ids.get('wrcSpringNotice').textContent.includes('Synthetic'));
 egg.children[0].listeners.click({stopPropagation(){}});await new Promise(r=>setImmediate(r));
 assert.equal(records.length,1);const notice=h.ids.get('wrcSpringNotice');assert.ok(notice.innerHTML.includes('+1 WRC-Punkt gespeichert'));assert.ok(notice.innerHTML.includes('1 von 2 eigenen Eiern'));
 ui.sync(null,'B');assert.equal(h.ids.has('wrcSpringNotice'),false);assert.equal(h.elements.filter(n=>n.isConnected&&n.dataset.wrcSpring==='egg').length,0);
}
function birthday(reduce){
 const h=harness(reduce),{c}=h;
 vm.runInContext(read('modules/birthday/birthday-scene.js'),c);
 const completed=[];assert.equal(c.WRCBirthdayScene.show(1,r=>completed.push(r)),true);
 const d=h.dialog();assert.ok(d);assert.ok(d.innerHTML.includes('wb-age-badge'));assert.ok(d.innerHTML.includes('wb-progress'));
 if(reduce){assert.equal(d.dataset.phase,'static');d.querySelector('[data-wb-next]').onclick();}
 else{for(const ms of [1800,3000,4500,5500,7200,9350])h.tick(ms);assert.equal(d.dataset.phase,'finale');h.tick(11600);}
 assert.deepEqual(completed,['next']);assert.equal(h.dialog(),undefined);
}
(async()=>{
 await spring(false);await spring(true);birthday(false);birthday(true);
 const member=read('modules/birthday/member-birthday.js'),css=read('modules/birthday/member-birthday.css'),springCSS=read('modules/holidays/spring.css');
 assert.match(member,/data-mb-gift/);assert.match(member,/const giveGift=async/);assert.match(member,/await G.give\(giver, b.person\)/);assert.equal((member.match(/await G.give\(/g)||[]).length,1);
 assert.match(member,/mb-life" \$\{wasExpanded/);assert.match(member,/mb-chapter/);assert.match(member,/if \(!path\) \{ step=5;drawStep\(\);return; \}/);
 assert.match(css,/mb-honor-portrait/);assert.match(css,/prefers-reduced-motion:reduce/);assert.match(springCSS,/ws-party-fall/);assert.match(springCSS,/prefers-reduced-motion:reduce/);
 assert.match(read('modules/post/post.js'),/\.ws-show\[open\]/);assert.ok(Number(read('service-worker.js').match(/wrc-app-v(\d+)/)?.[1])>=132);
 console.log('PASS spring festival UI: scene advance/pause/skip, final/close, reduced motion, unique egg art, confirmed/wrong-owner feedback, identity/event cleanup, birthday timeline and gift path.');
})().catch(err=>{console.error(err.message);process.exitCode=1;});
