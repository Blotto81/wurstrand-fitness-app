import {PEOPLE,today,canJoin,canEdit,evaluate} from './arena-engine.mjs';
const requireRule=(ok,msg)=>{if(!ok)throw new Error(msg)};
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
export function validateChallenge(c){
 requireRule(PEOPLE.includes(c.creator),'Ungültiger Spieler');
 requireRule(typeof c.title==='string'&&c.title.trim().length>0&&c.title.trim().length<=100,'Titel fehlt oder ist zu lang');
 requireRule(['duel','join','personal','team'].includes(c.kind),'Ungültige Vorlage');
 requireRule(['daily','weekly','monthly','progressive','total','best','once'].includes(c.mechanic),'Ungültiges Ziel');
 requireRule(['steps','bike','squats','pushups','exercise','manual'].includes(c.metric),'Ungültige Aktivität');
 requireRule(Number.isFinite(+c.target)&&+c.target>0,'Ziel muss positiv sein');
 requireRule(validDate(c.starts_on)&&(!c.ends_on||validDate(c.ends_on)&&c.ends_on>=c.starts_on),'Ungültiger Zeitraum');
 requireRule(c.kind!=='team'||['total','monthly','once'].includes(c.mechanic),'Gemeinsam benötigt ein Mengenziel');
 requireRule(!c.strict_streak||['daily','progressive'].includes(c.mechanic),'Serie benötigt Tagesziele');
 requireRule(typeof c.unit==='string'&&c.unit.trim().length>0&&c.unit.length<=40,'Einheit fehlt');
 requireRule(!c.habit||c.metric==='manual'&&c.mechanic==='daily'&&Number(c.target)===1,'Gewohnheiten haben ein Tagesziel von 1');
 requireRule(c.mechanic!=='monthly'||c.ends_on&&c.starts_on.slice(0,7)===c.ends_on.slice(0,7)&&new Date(Date.parse(c.ends_on+'T00:00:00Z')+86400000).getUTCDate()===1,'Monatsziel endet am Ende desselben Monats');
 requireRule(c.kind!=='duel'||!!c.ends_on,'Duell benötigt Enddatum');
 requireRule(c.mechanic!=='best'||!!c.ends_on,'Bestleistung benötigt Enddatum');
 requireRule(c.mechanic!=='progressive'||Number.isFinite(+c.increment)&&+c.increment>0,'Steigerung fehlt');
 requireRule(!c.auto_score||c.metric!=='manual'&&!c.invitation_only&&c.kind!=='personal','Automatische Wertung nicht möglich');
 return {...c,title:c.title.trim(),target:+c.target,increment:+(c.increment||0)};
}
// Commands are transport-independent; the server must enforce the same rules atomically.
export function command(state,actor,action,payload={},date=today()){
 requireRule(PEOPLE.includes(actor),'Spieler auswählen');
 const {challenge:c,results=[],activity=[]}=state;
 const members=(state.members||[]).filter(x=>x.challenge_id===c.id);
 const m=members.find(x=>x.person===actor);
 const active=m?.status==='active';
 const open=!c.ended_on&&(!c.ends_on||date<=c.ends_on);
 switch(action){
 case 'join':
 requireRule(canJoin(c,m,date),'Teilnahme nicht möglich');
 return {member:{challenge_id:c.id,person:actor,status:'active',joined_on:date<c.starts_on?c.starts_on:date,start_mode:c.kind==='join'&&c.mechanic==='progressive'&&payload.start_mode==='individual'?'individual':'calendar'}};
 case 'decline':
 requireRule(m?.status==='invited','Keine Einladung');
 return {member:{...m,status:'declined'}};
 case 'withdraw':
 requireRule(active&&open,'Austritt nicht möglich');
 return {member:{...m,status:'withdrawn',left_on:date<m.joined_on?m.joined_on:date}};
 case 'invite':
 requireRule(actor===c.creator&&open&&c.kind!=='personal','Einladung nicht möglich');
 requireRule(PEOPLE.includes(payload.person)&&payload.person!==actor&&!members.some(x=>x.person===payload.person),'Spieler bereits berücksichtigt');
 return {member:{challenge_id:c.id,person:payload.person,status:'invited',invite_expires_at:payload.expires_at||null}};
 case 'edit':
 requireRule(open&&canEdit(c,members,actor,date),'Regeln sind gesperrt');
 return {challenge:validateChallenge({...c,...payload,id:c.id,creator:c.creator})};
 case 'delete':
 requireRule(open&&canEdit(c,members,actor,date),'Challenge ist gesperrt');
 return {deleteChallenge:c.id};
 case 'record':
 requireRule(c.metric==='manual'&&(active||m?.status==='withdrawn'),'Keine manuelle Teilnahme');
 requireRule(validDate(payload.day)&&payload.day<=date&&payload.day>=c.starts_on&&payload.day>=m.joined_on&&(!c.ends_on||payload.day<=c.ends_on)&&(!c.ended_on||payload.day<=c.ended_on)&&(!m.left_on||payload.day<=m.left_on),'Datum außerhalb der Teilnahme');
 requireRule(Number.isFinite(+payload.value)&&+payload.value>=0,'Ungültiger Wert');
 requireRule(!payload.id||results.some(r=>r.id===payload.id&&r.person===actor&&r.challenge_id===c.id),'Eintrag nicht gefunden');
 return {result:{...(payload.id?{id:payload.id}:{}),challenge_id:c.id,person:actor,day:payload.day,value:c.habit?Number(+payload.value>0):+payload.value}};
 case 'react':
 requireRule(PEOPLE.includes(payload.recipient)&&payload.recipient!==actor&&['cheer','clap','fire','devil'].includes(payload.reaction),'Ungültige Reaktion');
 requireRule(typeof payload.event_key==='string'&&payload.event_key.length>0&&payload.event_key.length<=150,'Ungültiges Ereignis');
 requireRule(evaluate(c,members,results,activity,date).rows.some(r=>r.person===payload.recipient),'Keine Teilnahme');
 return {reaction:{challenge_id:c.id,sender:actor,recipient:payload.recipient,event_key:payload.event_key,reaction:payload.reaction}};
 default:throw new Error('Unbekannte Aktion');
 }
}
