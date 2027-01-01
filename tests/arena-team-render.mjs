import assert from 'node:assert/strict';
import fs from 'node:fs';
const people=['Thorsten','Basti','Fabi','Marian'],today='2027-01-01',id='team';
const challenge={id,creator:'Thorsten',title:'Waschbrettbauch',kind:'team',metric:'manual',mechanic:'total',unit:'Wiederholungen',target:2000,starts_on:today,ends_on:'2027-01-31',description:'Zusammen.',revision:1};
const snapshot={today,challenges:[challenge],members:people.map(person=>({challenge_id:id,person,status:'active',joined_on:today})),results:[{challenge_id:id,day:today,person:'Thorsten',value:20},{challenge_id:id,day:today,person:'Fabi',value:10}],reactions:[],activity:[],history:[]};
class Element {
 constructor(){this.innerHTML='';this.listeners={};this.open=false;this.value='Fabi';}
 setAttribute(){} addEventListener(name,fn){this.listeners[name]=fn;} replaceChildren(){this.innerHTML='';}
 querySelector(){return null;} querySelectorAll(){return [];} showModal(){this.open=true;} close(){this.open=false;}
}
const nodes=Object.fromEntries(['arenaPanel','arenaDashboard','arenaPersonal','playerSelect'].map(k=>[k,new Element()]));
let dialog;
globalThis.document={getElementById:k=>nodes[k],body:{append:el=>{dialog=el}},createElement:()=>new Element(),querySelectorAll:()=>[],addEventListener(){}};
globalThis.window={addEventListener(){}};
globalThis.wrcDevicePlayer=()=> 'Thorsten';
globalThis.supabaseClient={rpc:async name=>({data:name==='wrc_arena_snapshot'?structuredClone(snapshot):{claimed:false}})};
globalThis.setInterval=()=>0;
await import('../modules/arena/arena-ui.mjs');
await new Promise(r=>setImmediate(r));
assert.equal(window.WRCArena.items()[0].result.teamTotal,30);
function check(html,value='30',playerValues=['20','0','10','0']){
 assert.ok(html.includes('class="arena-team-overview'));
 assert.ok(html.includes('<strong>'+value+'</strong><span> / 2.000</span>'));
 assert.deepEqual([...html.matchAll(/class="arena-team-name"><strong>([^<]+)<\/strong>/g)].map(m=>m[1]),people);
 assert.deepEqual([...html.matchAll(/class="arena-team-contribution">([^<]+)<\/b>/g)].map(m=>m[1]),playerValues);
 assert.ok(!html.includes('<summary>Unsere Beiträge</summary>'));
}
check(nodes.arenaDashboard.innerHTML);check(nodes.arenaPanel.innerHTML);check(nodes.arenaPersonal.innerHTML);
const click=(node,arena)=>node.listeners.click({target:{closest:()=>({dataset:{arena,id}})}});
await click(nodes.arenaDashboard,'details');check(dialog.innerHTML);
assert.ok(dialog.innerHTML.includes('aria-valuenow="30"'));
assert.equal([...dialog.innerHTML.matchAll(/data-arena="react"/g)].length,12);
assert.ok(dialog.innerHTML.includes('class="arena-team-entry"'));
await click(dialog,'close');
await click(nodes.arenaPersonal,'inspect');check(dialog.innerHTML);assert.ok(!dialog.innerHTML.includes('data-arena="record"'));
await click(dialog,'close');
snapshot.results[0].value=2100;
window.WRCArena.refresh();await new Promise(r=>setTimeout(r,350));
check(nodes.arenaPanel.innerHTML,'2.110',['2.100','0','10','0']);
assert.ok(nodes.arenaPanel.innerHTML.includes('width:100%'));
assert.ok(nodes.arenaPanel.innerHTML.includes('Ziel erreicht ✓'));
const css=fs.readFileSync(new URL('../modules/arena/arena.css',import.meta.url),'utf8');
assert.match(css,/\.arena-team-total>strong\{font-size:clamp\(29px,7vw,38px\)/);
assert.match(css,/\.arena-team-bar\{display:block;height:12px/);
assert.match(css,/\.arena-team-contribution\{font-size:21px/);
console.log('PASS team total and all four contributors in dashboard, Arena, detail and profile; reactions, entry, refreshed totals and accessible progress retained');
