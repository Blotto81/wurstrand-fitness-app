// Calendar arithmetic deliberately uses UTC days; the actual current date is Berlin.
export const PEOPLE = Object.freeze(['Thorsten','Basti','Fabi','Marian']);
export const day = value => Date.parse(value+'T00:00:00Z') / 86400000;
export const iso = value => new Date(value*86400000).toISOString().slice(0,10);
export const today = (now=new Date()) => new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(now);
export const weekStart = value => value-((value+3)%7+7)%7;
const sum = values => values.reduce((a,b)=>a+b,0);
const monthEnd = value => {let d=value;while(iso(d+1).slice(0,7)===iso(value).slice(0,7))d++;return d;};
export const weekTarget=(target,days)=>Math.max(1,Math.round(target*Math.min(7,Math.max(1,days))/7));
export function eligible(c,m,person){
 if(m?.status==='withdrawn'&&m.updated_at&&today(new Date(m.updated_at))<m.joined_on)return false;
 if(c.kind==='personal')return person===c.creator&&['active','withdrawn'].includes(m?.status);
 if(m)return ['active','withdrawn'].includes(m.status);
 return !!c.auto_score&&!c.invitation_only&&c.metric!=='manual';
}
export function participantStart(c,m){
 // Public automatic competition has an identical scoring window, independent of opting in.
 return Math.max(day(c.starts_on),c.kind==='duel'||c.auto_score&&m?.start_mode!=='individual'?day(c.starts_on):m?.joined_on?day(m.joined_on):day(c.starts_on));
}
export function evaluateChase(c,members,results,asOf=today()){
 const roster=members.filter(m=>m.challenge_id===c.id),opponent=roster.find(m=>m.person!==c.creator);
 const accepted=!!opponent?.joined_on,attempts=results.filter(a=>a.challenge_id===c.id&&a.chase_seq!=null&&a.day<=asOf).sort((a,b)=>a.chase_seq-b.chase_seq);
 let leader=null,high=0,highSeq=0,records=[];
 for(const a of attempts){if(Number(a.value)>high){high=Number(a.value);leader=a.person;highSeq=a.chase_seq;records.push(a);}}
 const withdrawn=roster.find(m=>m.status==='withdrawn'&&m.left_on<=asOf),goal=accepted&&c.chase_goal!=null&&high>=Number(c.chase_goal);
 const closed=asOf>c.ends_on||opponent?.status==='declined'||!!withdrawn||goal||!!(c.ended_on&&c.ended_on<=asOf);
 const finishedOn=closed?(goal?records.at(-1)?.day:withdrawn?.left_on|| (opponent?.status==='declined'?today(new Date(opponent.updated_at)):c.ended_on||c.ends_on)):null;
 const winner=closed&&accepted?(withdrawn?roster.find(m=>m.person!==withdrawn.person)?.person:leader):null;
 const turn=accepted&&!closed?roster.find(m=>m.person!==leader)?.person:null;
 const used=attempts.filter(a=>a.person===turn&&a.chase_seq>highSeq&&a.day===asOf).length;
 const rows=roster.map(m=>{const own=attempts.filter(a=>a.person===m.person),best=Math.max(0,...own.map(a=>Number(a.value)));return {person:m.person,active:m.status==='active',automatic:false,withdrawn:m.status==='withdrawn',first:m.joined_on||c.starts_on,total:best,best,score:best,periods:[],series:own.map(a=>({day:a.day,value:Number(a.value),total:Number(a.value)})),streak:0,longest:0,broken:null,reached:null,success:winner===m.person,finished:closed,finishedOn,rank:accepted?(winner===m.person||!closed&&leader===m.person?1:2):null,winner:winner===m.person};});
 return {rows,closed,finishedOn,teamTotal:0,teamSuccess:false,teamReached:null,chase:{opponent:opponent?.person,accepted,leader,high,turn,used,remaining:Math.max(0,c.chase_attempts-used),attempts,records,seq:attempts.at(-1)?.chase_seq||0,winner,goal,withdrawn:withdrawn?.person,cancelled:closed&&!accepted}};
}
export function evaluate(c,members=[],results=[],activity=[],asOf=today()){
 if(c.chase_attempts>0)return evaluateChase(c,members,results,asOf);
 members=members.filter(m=>m.challenge_id===c.id);
 const start=day(c.starts_on),now=day(asOf),scheduledEnd=Math.min(c.ends_on?day(c.ends_on):Infinity,c.ended_on?day(c.ended_on):Infinity);
 const preliminary=PEOPLE.filter(person=>eligible(c,members.find(m=>m.person===person),person)).map(person=>{
  const m=members.find(m=>m.person===person),first=participantStart(c,m),last=Math.min(now,scheduledEnd,m?.left_on?day(m.left_on):Infinity,m?.continue_through?day(m.continue_through):Infinity);
  const values=new Map();
  for(const r of c.metric==='manual'?results:activity){
   if(r.person!==person||c.metric==='manual'&&r.challenge_id!==c.id)continue;
   const d=day(r.day??r.date),v=Math.max(0,Number(c.metric==='manual'?r.value:r[c.metric])||0);
   if(!Number.isFinite(v)||d<first||d>last)continue;
   values.set(d,(c.habit||c.metric==='manual'&&c.unit==='Erledigt')?Math.max(values.get(d)||0,Number(v>0)):c.metric!=='manual'||c.mechanic==='best'?Math.max(values.get(d)||0,v):(values.get(d)||0)+v);
  }
  return {person,m,first,last,values};
 });
 // Amount-based team challenges stop together on their first reached date, unless fixed-term.
 let teamReached=null;
 if(c.kind==='team'&&['total','once'].includes(c.mechanic)){
  const daily=new Map();for(const r of preliminary)for(const [d,v]of r.values)daily.set(d,(daily.get(d)||0)+v);
  let n=0;for(const [d,v]of [...daily].sort((a,b)=>a[0]-b[0])){n+=v;if(n>=c.target){teamReached=iso(d);break;}}
 }
 const rows=preliminary.map(({person,m,first,last,values})=>{
  const periods=[],series=[];let streak=0,longest=0,broken=null,reached=null,total=0,best=0;
  let finish=last;
  if(c.kind==='team'&&!c.ends_on&&teamReached)finish=Math.min(finish,day(teamReached));
  for(let d=first;d<=finish;d++){
   const value=values.get(d)||0;total+=value;best=Math.max(best,value);series.push({day:iso(d),value,total});
   if(['total','once'].includes(c.mechanic)&&total>=c.target&&!reached)reached=iso(d);
   if(['daily','progressive'].includes(c.mechanic)){
    const target=Number(c.target)+(c.mechanic==='progressive'?(d-(m?.start_mode==='individual'?first:start))*Number(c.increment):0),met=value>=target;
    if(met&&!broken){streak++;longest=Math.max(longest,streak);}else if(!met&&d<now){if(c.strict_streak&&!broken)broken=iso(d);streak=0;}
    periods.push({key:iso(d),value,target,met:met&&!broken,closed:d<now});
   }else if(['weekly','monthly'].includes(c.mechanic)){
    const key=c.mechanic==='weekly'?iso(weekStart(d)):iso(d).slice(0,7);let p=periods.at(-1);
    if(!p||p.key!==key){const end=Math.min(c.mechanic==='weekly'?weekStart(d)+6:monthEnd(d),scheduledEnd,m?.left_on?day(m.left_on):Infinity,m?.continue_through?day(m.continue_through):Infinity);p={key,value:0,target:c.mechanic==='weekly'?weekTarget(Number(c.target),end-d+1):Number(c.target),closed:now>end};periods.push(p);}p.value+=value;p.met=p.value>=p.target;
   }
   // The achievement day is included in full; later days cannot inflate an open-ended amount goal.
   if(c.kind!=='duel'&&c.kind!=='team'&&!c.ends_on&&reached&&['total','once'].includes(c.mechanic))break;
  }
  const periodType=['daily','progressive','weekly','monthly'].includes(c.mechanic);
  const score=c.mechanic==='best'?best:c.mechanic==='once'?Number(!!reached):periodType?periods.filter(p=>p.met).length:total;
  const finished=now>scheduledEnd||!!broken||!!m?.left_on&&m.left_on<=asOf||!!m?.continue_through&&asOf>m.continue_through||!c.ends_on&&c.kind!=='duel'&&(c.kind==='team'?!!teamReached:!!reached);
  const success=c.kind==='team'?!!teamReached:periodType?periods.length>0&&!broken&&periods.every(p=>p.met||!p.closed&&!finished):c.mechanic==='best'?best>=c.target:!!reached;
  const finishedOn=broken||(m?.left_on&&m.left_on<=asOf?m.left_on:null)||(m?.continue_through&&asOf>m.continue_through?m.continue_through:null)||(now>scheduledEnd?iso(scheduledEnd):!c.ends_on?(c.kind==='team'?teamReached:reached):null);
  return {person,active:m?.status==='active'||m?.status==='withdrawn'&&m.left_on>asOf,automatic:!m?.joined_on,withdrawn:m?.status==='withdrawn'&&m.left_on<=asOf,first:iso(first),total,best,score,periods,series,streak,longest,broken,reached,success,finished,finishedOn};
 });
 const closed=now>scheduledEnd||(c.kind==='team'&&!c.ends_on&&!!teamReached)||(rows.length>0&&rows.every(r=>r.finished));
 if(c.kind==='duel'){
  const ranked=rows.filter(r=>!r.withdrawn).sort((a,b)=>b.score-a.score);
  ranked.forEach((r,i)=>{r.rank=i&&r.score===ranked[i-1].score?ranked[i-1].rank:i+1;r.winner=closed&&r.rank===1&&r.score>0;});
 }
 const teamTotal=sum(rows.map(r=>r.total));
 if(c.kind==='team')for(const r of rows)r.success=teamTotal>=c.target;
 const finishedOn=now>scheduledEnd?iso(scheduledEnd):c.kind==='team'?teamReached:closed?rows.map(r=>r.finishedOn).filter(Boolean).sort().at(-1):null;
 return {rows,closed,finishedOn,teamTotal,teamSuccess:teamTotal>=c.target,teamReached};
}
export function canJoin(c,m,asOf=today(),now=new Date()){
 return !c.ended_on&&(!c.ends_on||asOf<=c.ends_on)&&c.kind!=='personal'&&!['withdrawn','declined','active'].includes(m?.status)&&(!c.invitation_only||m?.status==='invited')&&(!m?.invite_expires_at||Date.parse(m.invite_expires_at)>+now)&&!(c.kind==='duel'&&c.metric==='manual'&&!c.chase_attempts&&asOf>c.starts_on);
}
export function canEdit(c,members,person,asOf=today()){
 return c.creator===person&&!c.ended_on&&(!c.ends_on||asOf<=c.ends_on)&&!members.some(m=>m.challenge_id===c.id&&m.person!==person&&m.joined_on)&&!(c.auto_score&&asOf>=c.starts_on);
}
export function archiveFilter(items,{year='',person='',kind='',own=false,actor=''}={}){
 return items.filter(x=>x.result.closed&&(!year||x.result.finishedOn?.startsWith(year))&&(!kind||x.challenge.kind===kind)&&(!person||x.result.rows.some(r=>r.person===person))&&(!own||x.members.some(m=>m.person===actor&&m.joined_on))).sort((a,b)=>(b.result.finishedOn||'').localeCompare(a.result.finishedOn||''));
}
export function statistics(items,person,reactions=[],period=''){
 const relevant=items.filter(x=>!period||(x.result.finishedOn||x.challenge.starts_on).startsWith(period));
 const own=relevant.flatMap(x=>{const r=x.result.rows.find(r=>r.person===person);return r?[{...r,c:x.challenge,result:x.result,joined:x.members.some(m=>m.person===person&&m.joined_on)}]:[];});
 const completed=own.filter(r=>r.joined&&r.finished),wins=own.filter(r=>r.winner);
 return {created:relevant.filter(x=>x.challenge.creator===person).length,participations:own.filter(r=>r.joined).length,successful:completed.filter(r=>r.success).length,wins:wins.length,sharedWins:wins.filter(r=>r.result.rows.filter(x=>x.winner).length>1).length,successRate:completed.length?Math.round(100*completed.filter(r=>r.success).length/completed.length):null,longest:Math.max(0,...own.map(r=>r.longest)),received:reactions.filter(r=>r.recipient===person&&(!period||r.created_at.startsWith(period))).length,given:reactions.filter(r=>r.sender===person&&(!period||r.created_at.startsWith(period))).length,types:Object.fromEntries(['duel','join','personal','team'].map(k=>[k,own.filter(r=>r.joined&&r.c.kind===k).length])),contributions:own.filter(r=>r.c.kind==='team').map(r=>({title:r.c.title,value:r.total,unit:r.c.unit})),awards:own.flatMap(r=>awards(r.c,r.result).filter(a=>a.person===person))};
}
export function awards(c,result){
 const out=[];for(const r of result.rows){
  if(r.longest>=30)out.push({person:r.person,code:'unstoppable',title:'🔥 Unaufhaltsam',date:r.finishedOn||r.periods.find((p,i)=>i>=29&&p.met)?.key});
  if(r.winner&&result.rows.filter(p=>p.winner).length>1)out.push({person:r.person,code:'shared',title:'👑 Doppelte Krone',date:result.finishedOn});
  if(r.winner&&c.previous_id)out.push({person:r.person,code:'rematch',title:'⚔️ Revanche geglückt',date:result.finishedOn});
  if(r.winner&&/wandsitz/i.test(c.title))out.push({person:r.person,code:'wall',title:'🧱 Die menschliche Mauer',date:result.finishedOn});
  if(c.kind==='team'&&result.closed&&result.teamSuccess&&r.total>0&&r.total===Math.max(...result.rows.map(x=>x.total)))out.push({person:r.person,code:'motor',title:'🤝 Team-Motor',date:result.finishedOn});
 }return out;
}

export function insightFacts(snapshot,through=today()){
 if(!snapshot?.challenges)return [];
 return snapshot.challenges.filter(c=>c.starts_on<=through).flatMap(c=>{
  const members=snapshot.members.filter(m=>m.challenge_id===c.id&&(!m.joined_on||m.joined_on<=through));
  const result=evaluate(c,members,snapshot.results,snapshot.activity,through);
  return result.rows.filter(r=>r.finished&&r.success&&r.finishedOn&&r.finishedOn<=through&&members.some(m=>m.person===r.person&&m.joined_on)).map(r=>({id:'arena:'+c.id,player:r.person,value:1,unit:'erreichte Arena-Ziele',label:'Dein Ziel. Geschafft.',text:c.title+' · '+r.finishedOn, date:r.finishedOn,from:c.starts_on,through:r.finishedOn,occasions:['birthday','christmas','personal-wrapped','team-wrapped','honor','message']}));
 });
}
