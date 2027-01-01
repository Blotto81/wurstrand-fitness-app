import assert from 'node:assert/strict';
const id='sweets';
const challenge={id,creator:'Basti',title:'Januar ohne Süßigkeiten',kind:'join',metric:'manual',mechanic:'daily',unit:'Erledigt',target:1,habit:true,strict_streak:false,starts_on:'2027-01-01',ends_on:'2027-01-31',revision:2};
const snapshot={today:'2027-01-03',challenges:[challenge],members:[{challenge_id:id,person:'Basti',status:'active',joined_on:'2027-01-01'},{challenge_id:id,person:'Fabi',status:'active',joined_on:'2027-01-01'}],results:[{challenge_id:id,person:'Basti',day:'2027-01-01',value:1,id:'a',revision:1}],reactions:[],activity:[],history:[]};
class Element {
 constructor(){this.innerHTML='';this.listeners={};this.open=false;this.value='Basti';}
 setAttribute(){} addEventListener(name,fn){this.listeners[name]=fn;} replaceChildren(){this.innerHTML='';}
 querySelector(sel){if(sel==='form'&&this.innerHTML.includes('id="arenaRecord"')){return this.form??={elements:{day:{value:'2027-01-02'},done:{checked:false}},onsubmit:null};}return null;} querySelectorAll(){return [];} showModal(){this.open=true;} close(){this.open=false;}
}
const nodes=Object.fromEntries(['arenaPanel','arenaDashboard','arenaPersonal','playerSelect'].map(k=>[k,new Element()]));
let actor='Basti',dialog,commands=[];
globalThis.document={getElementById:k=>nodes[k],body:{append:el=>{dialog=el}},createElement:()=>new Element(),querySelectorAll:()=>[],addEventListener(){}};
globalThis.window={addEventListener(){}};
globalThis.wrcDevicePlayer=()=>actor;
globalThis.supabaseClient={rpc:async(name,args)=>{
 if(name==='wrc_arena_snapshot')return {data:structuredClone(snapshot)};
 if(args.action==='record'){
  commands.push(args);assert.equal(args.actor,actor);
  const own=snapshot.results.find(r=>r.person===actor&&r.challenge_id===id&&r.day===args.payload.day);
  if(own){own.value=args.payload.value;own.revision++;}
  else snapshot.results.push({id:'r'+commands.length,challenge_id:id,person:actor,day:args.payload.day,value:args.payload.value,revision:1});
  return {data:{id}};
 }
 return {data:{claimed:false}};
}};
globalThis.setInterval=()=>0;
await import('../modules/arena/arena-ui.mjs');
await new Promise(r=>setImmediate(r));
const arena=()=>nodes.arenaPanel.innerHTML,dash=()=>nodes.arenaDashboard.innerHTML;
const click=(node,action)=>node.listeners.click({target:{closest:()=>({dataset:{arena:action,id}})}});
const change=(node,checked)=>{const input={dataset:{habitToday:id},checked,disabled:false};return node.listeners.change({target:{closest:()=>input}});};
const own=()=>window.WRCArena.items()[0].result.rows.find(r=>r.person===actor);
const refresh=async()=>{window.WRCArena.refresh();await new Promise(r=>setTimeout(r,350));};
assert.equal(own().finished,false,'missed day does not end challenge');
assert.ok(dash().includes('31 Tage geschafft'));
assert.ok(dash().includes('3,23 %'));
assert.ok(dash().includes('type="checkbox" data-habit-today="sweets"'));
assert.equal(commands.length,0);
await change(nodes.arenaDashboard,true);
assert.equal(commands.length,1);assert.equal(commands[0].payload.day,'2027-01-03');assert.equal(commands[0].payload.value,1);
assert.ok(dash().includes('6,45 %'));
assert.equal(own().total,2);
assert.equal(own().periods.filter(p=>p.met).length,2);
await click(nodes.arenaDashboard,'details');
assert.ok(dialog.innerHTML.includes('Heute geschafft'));
assert.ok(dialog.innerHTML.includes('2 von 31 Tagen geschafft'));
await change(dialog,false);
assert.equal(commands.length,2);assert.equal(own().total,1);
assert.equal(snapshot.results.filter(r=>r.person==='Basti'&&r.day==='2027-01-03').length,1);
await click(dialog,'record');
assert.ok(dialog.innerHTML.includes('name="done" type="checkbox"'));
assert.ok(!dialog.innerHTML.includes('name="value" type="number"'));
dialog.form.elements.day.value='2027-01-02';dialog.form.elements.done.checked=true;
await dialog.form.onsubmit({preventDefault(){}});
assert.equal(own().total,2);
assert.ok(dialog.innerHTML.includes('2 von 31 Tagen geschafft'));
assert.ok(arena().includes('6,45 %'));
await click(dialog,'close');
actor='Thorsten';await refresh();
assert.ok(!dash().includes('Januar ohne Süßigkeiten'));
assert.ok(!arena().includes('data-habit-today='));
actor='Fabi';await refresh();
assert.ok(dash().includes('0</strong><span> / 31 Tage geschafft'));
assert.ok(dash().includes('data-habit-today="sweets"'));
assert.equal(own().total,0);
assert.equal(commands.length,3);
console.log('PASS habit checkbox, undo, past-day correction, no duplicate daily result, missed days do not end challenge, monthly percentage, independent voluntary participants');
