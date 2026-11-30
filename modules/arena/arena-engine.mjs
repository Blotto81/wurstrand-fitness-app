// Pure arena scoring. ISO calendar dates, no local timezone arithmetic.
export const PEOPLE=['Thorsten','Basti','Fabi','Marian'];
const day=d=>Date.parse(d+'T00:00:00Z')/86400000;
const iso=n=>new Date(n*86400000).toISOString().slice(0,10);
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
const week=n=>n-((n+3)%7+7)%7;
const month=n=>iso(n).slice(0,7);
const sum=a=>a.reduce((s,v)=>s+v,0);
export function evaluate(c,members,results,activity,asOf=today()){
 const start=day(c.starts_on), now=day(asOf), end=Math.min(now,c.ends_on?day(c.ends_on):Infinity,c.ended_on?day(c.ended_on):Infinity);
 const closed=!!(c.ends_on&&asOf>c.ends_on||c.ended_on&&asOf>=c.ended_on);
 const roster=PEOPLE.filter(p=>{const m=members.find(x=>x.person===p);return m?['active','withdrawn'].includes(m.status):c.auto_score&&c.kind!=='personal'&&!c.invitation_only});
 const rows=roster.map(person=>{
 const m=members.find(x=>x.person===person), first=c.kind==='duel'||c.auto_score?start:Math.max(start,m?.joined_on?day(m.joined_on):start), last=Math.min(end,m?.left_on?day(m.left_on):Infinity);
 const values=new Map();
 for(const r of (c.metric==='manual'?results:activity)){
 if(r.person!==person||(c.metric==='manual'&&r.challenge_id!==c.id))continue;
 const d=day(r.day??r.date), v=Number(c.metric==='manual'?r.value:r[c.metric])||0;
 if(d<first||d>last)continue;
 values.set(d,c.metric!=='manual'||c.mechanic==='best'||c.habit?Math.max(values.get(d)||0,v):(values.get(d)||0)+v);
 }
 const periods=[]; let streak=0, longest=0, broken=null, reached=null, total=0;
 for(let d=first;d<=last;d++){
 const v=values.get(d)||0; total+=v;
 if(c.mechanic==='total'&&total>=c.target&&reached===null)reached=iso(d);
 if(['weekly','monthly'].includes(c.mechanic)){
 const key=c.mechanic==='weekly'?iso(week(d)):month(d);
 let p=periods.at(-1); if(!p||p.key!==key){p={key,value:0,days:0,start:d};periods.push(p);}
 p.value+=v;p.days++;p.end=d;
 }else if(['daily','progressive'].includes(c.mechanic)){
 const target=Number(c.target)+(c.mechanic==='progressive'?(d-(m?.start_mode==='individual'?first:start))*Number(c.increment):0);
 const met=v>=target;
 if(met&&!broken){streak++;longest=Math.max(longest,streak);}
 else if(!met&&d<now){if(c.strict_streak&&!broken)broken=iso(d);streak=0;}
 periods.push({key:iso(d),value:v,target,met:met&&!broken});
 }
 }
 for(const p of periods.filter(p=>p.days)){
 const boundary=c.mechanic==='weekly'?week(p.start)+6:day(month(p.start)+'-01')+32;
 let finish=boundary;if(c.mechanic==='monthly'){finish=p.start;while(month(finish+1)===p.key)finish++;}
 const scheduledEnd=Math.min(finish,c.ends_on?day(c.ends_on):Infinity,c.ended_on?day(c.ended_on):Infinity,m?.left_on?day(m.left_on):Infinity);
 p.target=c.mechanic==='weekly'?Math.max(1,Math.round(Number(c.target)*(scheduledEnd-p.start+1)/7)):Number(c.target);
 p.met=p.value>=p.target;p.closed=now>scheduledEnd;
 }
 const best=[...values.values()].reduce((a,b)=>Math.max(a,b),0), score=c.mechanic==='best'?best:c.mechanic==='once'?Number(total>=c.target):['daily','progressive','weekly','monthly'].includes(c.mechanic)?periods.filter(p=>p.met&&(!broken||p.key<broken)).length:total;
 const success=c.mechanic==='best'?best>=c.target:['total','once'].includes(c.mechanic)?total>=c.target:periods.length>0&&periods.every(p=>p.met)&&!broken;
 return {person,active:m?.status==='active',withdrawn:m?.status==='withdrawn',total,best,score,periods,streak,longest,broken,reached,success,finished:closed||!!broken||c.mechanic==='total'&&!!reached};
 });
 const ranked=rows.filter(r=>!r.withdrawn).sort((a,b)=>b.score-a.score);
 if(c.kind==='duel')ranked.forEach((r,i)=>r.rank=i&&r.score===ranked[i-1].score?ranked[i-1].rank:i+1);
 const teamTotal=sum(rows.map(r=>r.total));
 return {rows,closed:closed||c.kind==='team'&&c.mechanic==='total'&&teamTotal>=c.target||c.kind==='personal'&&rows.some(r=>r.finished)||c.kind==='join'&&c.mechanic==='total'&&rows.length>0&&rows.every(r=>r.finished||r.withdrawn),teamTotal,teamSuccess:teamTotal>=c.target};
}
export function canJoin(c,m,asOf=today()){
 return !c.ended_on&&(!c.ends_on||asOf<=c.ends_on)&&c.kind!=='personal'&&m?.status!=='withdrawn'&&m?.status!=='declined'&&m?.status!=='active'&&(!c.invitation_only||m?.status==='invited')&&(!m?.invite_expires_at||Date.parse(m.invite_expires_at)>Date.now());
}
export function canEdit(c,members,person){return c.creator===person&&!c.ended_on&&!members.some(m=>m.person!==person&&m.joined_on);}
