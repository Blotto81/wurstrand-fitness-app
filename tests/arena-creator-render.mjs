import assert from 'node:assert/strict';
const id='sweets',today='2027-01-01';
const challenge={id,creator:'Basti',title:'Januar ohne Süßigkeiten',kind:'join',metric:'manual',mechanic:'daily',unit:'Erledigt',target:1,habit:true,starts_on:today,ends_on:'2027-01-31',revision:1};
const snapshot={today,challenges:[challenge],members:[{challenge_id:id,person:'Basti',status:'active',joined_on:today}],results:[],reactions:[],activity:[],history:[]};
class Element {
 constructor(){this.innerHTML='';this.listeners={};this.open=false;this.value='Basti';}
 setAttribute(){} addEventListener(name,fn){this.listeners[name]=fn;} replaceChildren(){this.innerHTML='';}
 querySelector(){return null;} querySelectorAll(){return [];} showModal(){this.open=true;} close(){this.open=false;}
}
const nodes=Object.fromEntries(['arenaPanel','arenaDashboard','arenaPersonal','playerSelect'].map(k=>[k,new Element()]));
let actor='Thorsten',dialog,writes=0;
globalThis.document={getElementById:k=>nodes[k],body:{append:el=>{dialog=el}},createElement:()=>new Element(),querySelectorAll:()=>[],addEventListener(){}};
globalThis.window={addEventListener(){}};
globalThis.wrcDevicePlayer=()=>actor;
globalThis.supabaseClient={rpc:async name=>{if(name==='wrc_arena_snapshot')return {data:structuredClone(snapshot)};writes++;return {data:{claimed:false}};}};
globalThis.setInterval=()=>0;
await import('../modules/arena/arena-ui.mjs');
await new Promise(r=>setImmediate(r));
const arena=()=>nodes.arenaPanel.innerHTML, dashboard=()=>nodes.arenaDashboard.innerHTML,personal=()=>nodes.arenaPersonal.innerHTML;
assert.ok(arena().includes('Initiator: <strong>Basti</strong>'));
assert.ok(!dashboard().includes('Januar ohne Süßigkeiten'),'nonparticipant dashboard stays clean');
assert.ok(personal().includes('Initiator: <strong>Basti</strong>'));
const refresh=async()=>{window.WRCArena.refresh();await new Promise(r=>setTimeout(r,350));};
actor='Basti';await refresh();
assert.ok(dashboard().includes('Januar ohne Süßigkeiten'));
assert.ok(dashboard().includes('von Basti'));
actor='Fabi';await refresh();
assert.ok(!dashboard().includes('Januar ohne Süßigkeiten'));
snapshot.members.push({challenge_id:id,person:'Fabi',status:'active',joined_on:today});await refresh();
assert.ok(dashboard().includes('Januar ohne Süßigkeiten')&&dashboard().includes('von Basti'));
assert.equal(writes,0,'no automatic participation or other writes');
console.log('PASS visible creator in public Arena, own and viewed player cards; dashboard follows the acting player and voluntary participation');
