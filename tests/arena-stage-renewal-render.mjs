import assert from 'node:assert/strict';
const id='pushups',team='team';
const challenge={id,creator:'Thorsten',title:'Jeden Tag eine Liegestütze mehr',kind:'join',metric:'pushups',mechanic:'progressive',unit:'Wiederholungen',target:1,increment:1,starts_on:'2026-12-01',monthly_stages:true,revision:1};
const snapshot={today:'2027-01-01',challenges:[challenge,{id:team,creator:'Thorsten',title:'Waschbrett',kind:'team',metric:'manual',mechanic:'total',unit:'Wiederholungen',target:2000,starts_on:'2027-01-01',ends_on:'2027-01-31'}],members:[...['Thorsten','Basti'].map(person=>({challenge_id:id,person,status:'active',joined_on:'2026-12-01',start_mode:'calendar',continue_through:'2026-12-31'})),...['Thorsten','Basti','Fabi','Marian'].map(person=>({challenge_id:team,person,status:'active',joined_on:'2027-01-01'}))],results:[{challenge_id:team,person:'Thorsten',day:'2027-01-01',value:20},{challenge_id:team,person:'Fabi',day:'2027-01-01',value:10}],reactions:[],activity:[],history:[]};
class Element {
 constructor(){this.innerHTML='';this.listeners={};this.open=false;this.value='Thorsten';}
 setAttribute(){} addEventListener(name,fn){this.listeners[name]=fn;} replaceChildren(){this.innerHTML='';}
 querySelector(){return null;} querySelectorAll(){return [];} showModal(){this.open=true;} close(){this.open=false;}
}
const nodes=Object.fromEntries(['arenaPanel','arenaDashboard','arenaPersonal','playerSelect'].map(k=>[k,new Element()]));
let dialog,actor='Thorsten',commands=[];
globalThis.document={getElementById:k=>nodes[k],body:{append:el=>{dialog=el}},createElement:()=>new Element(),querySelectorAll:()=>[],addEventListener(){}};
globalThis.window={addEventListener(){}};
globalThis.wrcDevicePlayer=()=>actor;
globalThis.supabaseClient={rpc:async(name,args)=>{
 if(name==='wrc_arena_snapshot')return {data:structuredClone(snapshot)};
 if(args.action==='continue'){
  commands.push(args);assert.equal(args.actor,actor);
  const own=snapshot.members.find(m=>m.challenge_id===args.cid&&m.person===actor);
  own.continue_through='2027-01-31';
  return {data:{id:args.cid}};
 }
 return {data:{claimed:false}};
}};
globalThis.setInterval=()=>0;
await import('../modules/arena/arena-ui.mjs');
await new Promise(r=>setImmediate(r));
const dashboard=()=>nodes.arenaDashboard.innerHTML;
const arena=()=>nodes.arenaPanel.innerHTML;
const click=(node,action,idArg=id)=>node.listeners.click({target:{closest:()=>({dataset:{arena:action,id:idArg}})}});
const refresh=async()=>{window.WRCArena.refresh();await new Promise(r=>setTimeout(r,350));};
assert.ok(window.WRCArena.items().find(x=>x.challenge.id===id).result.closed,'old stage actually ended');
assert.ok(dashboard().includes('Januar 2027 · Fortsetzung offen'));
assert.ok(dashboard().includes('Waschbrett'));
assert.ok(dashboard().includes('1,5 % geschafft'));
assert.equal([...dashboard().matchAll(/data-arena="details"/g)].length,2,'two-card limit');
assert.ok(arena().includes('Nächste Monatsetappe'));
assert.equal([...arena().matchAll(/data-arena="continue"/g)].length,1);
await click(nodes.arenaDashboard,'details');
assert.equal([...dialog.innerHTML.matchAll(/data-arena="continue"/g)].length,1);
assert.ok(dialog.innerHTML.includes('Januar 2027 – weitermachen?'));
assert.equal(commands.length,0,'opening detail does not renew');
await click(dialog,'continue');
assert.equal(commands.length,1);assert.equal(snapshot.members.find(m=>m.challenge_id===id&&m.person==='Basti').continue_through,'2026-12-31');
assert.ok(!dashboard().includes('Fortsetzung offen'),'confirmed player sees ongoing challenge');
assert.ok(dashboard().includes('Jeden Tag eine Liegestütze mehr'));
await click(dialog,'close');
actor='Basti';nodes.playerSelect.value=actor;await refresh();
assert.ok(dashboard().includes('Januar 2027 · Fortsetzung offen'),'Basti decides independently');
await click(nodes.arenaDashboard,'details');assert.ok(dialog.innerHTML.includes('data-arena="continue"'));
await click(dialog,'close');
snapshot.today='2027-01-02';await refresh();
assert.ok(!dashboard().includes('Fortsetzung offen'),'server grace period respected');
assert.ok(!arena().includes('data-arena="continue"'));
actor='Thorsten';snapshot.today='2027-01-25';await refresh();
assert.ok(dashboard().includes('Februar 2027 · Nächste Etappe'),'last week shows next stage without replacing active progress');
assert.equal(commands.length,1);
console.log('PASS rollover: two cards, visible explicit opt-in on Jan 1, per-player renewal, server deadline, proactive next-month prompt, team percentage');
