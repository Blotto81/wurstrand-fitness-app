import {evaluate,today} from './arena-engine.mjs';
export function createArenaStore(client,identity,{notify=()=>{},clock=()=>today()}={}){
 let snapshot=null,pending=null,error='',version=0;
 const items=()=>!snapshot?[]:snapshot.challenges.map(challenge=>{const members=snapshot.members.filter(m=>m.challenge_id===challenge.id);return {challenge,members,result:evaluate(challenge,members,snapshot.results,snapshot.activity,snapshot.today||clock())};});
 async function refresh(){
  if(pending)return pending;
  pending=(async()=>{try{const {data,error:e}=await client.rpc('wrc_arena_snapshot');if(e)throw e;if(!data||!['challenges','members','results','activity','reactions'].every(k=>Array.isArray(data[k])))throw Error('Unvollständige Arena-Daten');snapshot=data;version++;error='';}catch(e){error=e.message||'Arena nicht erreichbar';}finally{pending=null;notify();}return snapshot;})();return pending;
 }
 async function send(action,cid,payload={},requestId=crypto.randomUUID()){
  const actor=identity();if(!actor)throw Error('Bitte zuerst Mein Gerät auswählen.');
  const {data,error:e}=await client.rpc('wrc_arena_command',{actor,action,cid,payload:{...payload,request_id:requestId}});
  if(e){await refresh();throw Error(e.message||'Änderung nicht gespeichert');}await refresh();if(error)throw Error('Gespeichert, aber die Anzeige konnte noch nicht aktualisiert werden. Bitte erneut laden; dieselbe Eingabe nicht neu anlegen.');return data;
 }
 return {refresh,send,items,get snapshot(){return snapshot},get error(){return error},get version(){return version},get loading(){return !!pending}};
}
