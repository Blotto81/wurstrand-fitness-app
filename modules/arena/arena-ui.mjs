import {PEOPLE,today,day,iso,canJoin,canEdit,statistics,archiveFilter,awards,insightFacts} from './arena-engine.mjs';
import {validateChallenge} from './arena-commands.mjs';
import {createArenaStore} from './arena-store.mjs';
const host=document.getElementById('arenaPanel');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Stable player identity colours throughout the Arena, independent of role or device.
const PLAYER_COLORS=Object.freeze({Thorsten:'#c39bfa',Basti:'#42d9c8',Fabi:'#ff8a84',Marian:'#9ed36a'});
const arenaColor=person=>Object.hasOwn(PLAYER_COLORS,person)?PLAYER_COLORS[person]:'#b8c5d5';
const arenaTone=person=>' style="--arena-player:'+arenaColor(person)+'"';
const labels={duel:'⚔️ Duell',join:'🔥 Mach mit',personal:'🎯 Mein Ziel',team:'🤝 Gemeinsam'};
const mechanics={daily:'Jeden Tag',weekly:'Pro Woche',monthly:'Im Monat',progressive:'Jeden Tag mehr',total:'Gesamtmenge',best:'Bestleistung',once:'Einmal schaffen'};
const metrics={steps:['Schritte','Schritte'],bike:['Radfahren','km'],squats:['Kniebeugen','Wiederholungen'],pushups:['Liegestütze','Wiederholungen'],exercise:['Individuelle Übung','erledigte Tage'],manual:['Andere Aktivität','Wiederholungen']};
const num=n=>Number(n||0).toLocaleString('de-DE',{maximumFractionDigits:2});
const date=()=>store.snapshot?.today||today();
const identity=()=>typeof wrcDevicePlayer==='function'&&PEOPLE.includes(wrcDevicePlayer())?wrcDevicePlayer():'';
const store=createArenaStore(supabaseClient,identity,{notify:render});
let view='active',limit=20,detailId=null,detailPerspective=null,busy=false,filters={},message=null,notice='';
const dialog=document.createElement('dialog');dialog.className='arena-dialog';dialog.setAttribute('aria-label','Challenge-Details');document.body.append(dialog);
const button=(text,action,id='',cls='')=>`<button type="button" class="${cls}" data-arena="${action}" data-id="${esc(id)}">${text}</button>`;
function progress(value,target,person=null){return `<div class="arena-progress"${arenaTone(person)} role="progressbar" aria-label="Fortschritt" aria-valuemin="0" aria-valuemax="${Number(target)||1}" aria-valuenow="${Math.min(Number(target)||1,Number(value)||0)}"><span style="width:${Math.max(0,Math.min(100,100*value/(target||1)))}%"></span></div>`;}
// One shared team overview: the same aggregate and contributors in every view.
function teamProgress(x,extras=null){
 const c=x.challenge,value=Number(x.result.teamTotal)||0,target=Number(c.target)||1,pct=100*value/target,bar=Math.max(0,Math.min(100,pct));
 const percent=pct>0&&pct<.01?'&lt;0,01':num(pct);
 const status=value>=target?'Ziel erreicht ✓':x.result.closed?'Abgeschlossen · '+num(Math.max(0,target-value))+' fehlen':'Noch '+num(Math.max(0,target-value))+' bis zum Ziel';
 const rows=x.result.rows.map(row=>{
  const note=row.withdrawn?'Ausgetreten':row.automatic?'Automatisch gewertet':'';
  return '<span class="arena-team-person"'+arenaTone(row.person)+'><span class="arena-team-person-line">'+arenaAvatar(row.person)+'<span class="arena-team-name"><strong>'+esc(row.person)+'</strong>'+(note?'<span class="arena-team-note">'+note+'</span>':'')+'</span><b class="arena-team-contribution">'+num(row.total)+'</b></span>'+(extras?'<span class="arena-team-extras">'+extras(row)+'</span>':'')+'</span>';
 }).join('');
 return '<span class="arena-team-overview'+(extras?' arena-team-expanded':'')+'"><span class="arena-team-label">Gemeinsames Ziel</span><span class="arena-team-total"><strong>'+num(value)+'</strong><span> / '+num(target)+'</span></span><span class="arena-team-unit">'+esc(c.unit)+'</span><span class="arena-team-bar" role="progressbar" aria-label="Gemeinsamer Fortschritt" aria-valuemin="0" aria-valuemax="'+target+'" aria-valuenow="'+Math.min(target,Math.max(0,value))+'"><span style="width:'+bar+'%"></span></span><span class="arena-team-meta"><strong>'+percent+' % geschafft</strong><span>'+status+'</span></span><span class="arena-team-roster"><span class="arena-team-roster-title">Unsere Beiträge</span>'+(rows||'<span class="arena-team-note">Noch niemand dabei.</span>')+'</span></span>';
}
const mine=x=>x.result.rows.find(r=>r.person===identity());
const membership=x=>x.members.find(m=>m.person===identity());
const openInvite=x=>membership(x)?.status==='invited'&&(!membership(x).invite_expires_at||Date.parse(membership(x).invite_expires_at)>Date.now())&&!x.result.closed;
// Renewal stays voluntary and follows the exact server window (last 7 days + first day after the stage).
function canContinueStage(x,person=identity(),asOf=date()){
 const c=x.challenge,m=x.members.find(m=>m.person===person);
 return !!(c.monthly_stages&&m?.status==='active'&&m.continue_through&&!c.ended_on&&(!c.ends_on||asOf<=c.ends_on)&&day(asOf)>=day(m.continue_through)-7&&day(asOf)<=day(m.continue_through)+1);
}
function stageAwaiting(x,person=identity()){const m=x.members.find(m=>m.person===person);return canContinueStage(x,person)&&date()>m.continue_through;}
function nextStageMonth(x,person=identity()){
 const m=x.members.find(m=>m.person===person);
 return new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date((day(m.continue_through)+1)*86400000));
}
function stagePrompt(x,interactive=false){
 if(!canContinueStage(x))return '';
 const next=nextStageMonth(x),waiting=stageAwaiting(x),deadline=iso(day(membership(x).continue_through)+1).split('-').reverse().join('.');
 if(!interactive)return '<span class="arena-stage-mini"><strong>'+esc(next)+' · '+(waiting?'Fortsetzung offen':'Nächste Etappe')+'</strong><span>Entscheide bis '+deadline+' · Zur Fortsetzung ›</span></span>';
 return '<div class="arena-stage-prompt"><strong>'+esc(next)+' – weitermachen?</strong><span>'+(waiting?'Die letzte Monatsetappe ist beendet.':'Die nächste Monatsetappe steht an.')+' Du entscheidest selbst, ob du weitermachst. Bis '+deadline+' möglich.</span>'+button('Nächste Etappe fortsetzen','continue',x.challenge.id)+'</div>';
}
// A habit counts completed calendar days, never multiple checkmarks on the same day.
function habitTotals(c,row,asOf=date()){
 const end=[c.ends_on,c.ended_on].filter(Boolean).sort()[0]||asOf;
 const total=Math.max(0,day(end)-day(c.starts_on)+1);
 const done=row?.periods.filter(p=>p.met).length||0;
 return {done,total,pct:total?100*done/total:0};
}
function habitSummary(c,row){const {done,total,pct}=habitTotals(c,row);return num(done)+' von '+num(total)+' Tagen geschafft ('+num(pct)+' %)';}
function habitProgress(c,row){
 const {done,total,pct}=habitTotals(c,row);
 return '<span class="arena-habit-progress"><span class="arena-habit-total"><strong>'+num(done)+'</strong><span> / '+num(total)+' Tage geschafft</span><b>'+num(pct)+' %</b></span><span class="arena-team-bar" role="progressbar" aria-label="Erfolgreiche Tage" aria-valuemin="0" aria-valuemax="'+Math.max(1,total)+'" aria-valuenow="'+Math.min(done,Math.max(1,total))+'"><span style="width:'+Math.min(100,pct)+'%"></span></span></span>';
}
function canHabitToday(x){
 const r=mine(x),m=membership(x),c=x.challenge;
 return !!(c.habit&&c.metric==='manual'&&m?.status==='active'&&r?.active&&!r.finished&&!x.result.closed&&r.periods.some(p=>p.key===date()));
}
function habitTodayChecked(x){return !!mine(x)?.series.find(p=>p.day===date()&&p.value>0);}
function habitTodayCheck(x){
 if(!canHabitToday(x))return '';
 const checked=habitTodayChecked(x);
 return '<label class="arena-habit-check"><input type="checkbox" data-habit-today="'+esc(x.challenge.id)+'" aria-label="Heute geschafft: '+esc(x.challenge.title)+'" '+(checked?'checked':'')+'><span><strong>Heute geschafft</strong><span>'+(checked?'Abgehakt ✓':'Tag abhaken')+'</span></span></label>';
}
function summary(x){const c=x.challenge,r=mine(x);if(x.result.chase)return chaseStatus(x);if(stageAwaiting(x))return 'Fortsetzung für '+nextStageMonth(x)+' offen';if(c.habit&&r)return habitSummary(c,r);if(x.result.closed)return x.result.rows.filter(r=>r.winner).map(r=>r.person).join(' & ')|| (c.kind==='team'&&x.result.teamSuccess?'Gemeinsam geschafft': 'Ergebnis im Archiv');if(c.kind==='team')return `${num(x.result.teamTotal)} / ${num(c.target)} ${c.unit}`;if(r?.active){const p=r.periods.at(-1);return p?`${num(p.value)} / ${num(p.target)} ${c.unit}${r.broken?' · Serie beendet':''}`:`${num(c.mechanic==='best'?r.best:r.total)} / ${num(c.target)} ${c.unit}`;}return `${num(c.target)} ${c.unit} · ${mechanics[c.mechanic]}`;}
function participation(x,now=Date.now()){
 const ordered=[x.challenge.creator,...PEOPLE.filter(p=>p!==x.challenge.creator)].filter((p,i,a)=>PEOPLE.includes(p)&&a.indexOf(p)===i);
 return ordered.map(person=>{
  const m=x.members.find(m=>m.person===person),joined=Boolean(m?.joined_on&&m.status==='active');
  const status=joined?(person===x.challenge.creator?'Initiator · dabei':'Ist dabei'):m?.status==='withdrawn'?'Ausgetreten':m?.status==='declined'?'Nicht dabei':m?.status==='invited'&&(!m.invite_expires_at||Date.parse(m.invite_expires_at)>now)?'Eingeladen':'Noch offen';
  return {person,joined,status};
 });
}
function participationCount(x){
 if(x.challenge.kind!=='join')return '';
 const people=participation(x);
 return people.filter(p=>p.joined).length+' von '+people.length+' dabei';
}
function participationOverview(x){
 if(x.challenge.kind!=='join')return '';
 const rows=participation(x);
 return '<section class="arena-participation" style="border:1px solid rgba(148,163,184,.24);border-radius:12px;padding:12px;margin:12px 0"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap"><h3 style="margin:0;font-size:1rem">🤝 Wer macht mit?</h3><small>'+esc(participationCount(x))+'</small></div><div style="display:grid;gap:8px;margin-top:10px">'+rows.map(p=>'<div style="display:flex;align-items:center;gap:8px"'+arenaTone(p.person)+'>'+arenaAvatar(p.person)+'<strong style="flex:1;min-width:0;overflow-wrap:anywhere">'+esc(p.person)+'</strong><small style="text-align:right;color:'+(p.joined?'#86efac':'inherit')+'">'+(p.joined?'✓ ':'')+esc(p.status)+'</small></div>').join('')+'</div></section>';
}
function card(x,compact=false){if(x.result.chase)return '<article class="arena-card arena-chase-card">'+chaseCard(x)+arenaCreator(x.challenge)+button('Duell ansehen ›','details',x.challenge.id)+'</article>';const c=x.challenge,m=membership(x),r=mine(x),p=r?.periods.at(-1),v=c.kind==='team'?x.result.teamTotal:p?.value??r?.total??0,t=p?.target??c.target;
return `<article class="arena-card${c.kind==='team'?' arena-team-card':''}"><small>${labels[c.kind]}${x.result.closed&&!stageAwaiting(x)?' · Abgeschlossen':''}</small><h3>${button(esc(c.title),'details',c.id,'arena-title')}</h3>${arenaCreator(c)}${c.kind==='team'?teamProgress(x):c.habit?`${r?habitProgress(c,r):'<p>Erfolgreiche Tage abhaken</p>'}${habitTodayCheck(x)}${participationCount(x)?`<small>${esc(participationCount(x))}</small>`:''}`:`<p>${esc(summary(x))}</p>${participationCount(x)?`<small>${esc(participationCount(x))}</small>`:""}${r?.active&&!stageAwaiting(x)?progress(v,t,identity()):''}`}${stagePrompt(x,true)}<div class="arena-actions">${openInvite(x)?button('Annehmen','join',c.id)+button('Nein danke','decline',c.id,'secondary'):!compact&&canJoin(c,m,date())&&!x.result.closed?button('Ich bin dabei','join',c.id):''}${r?.active&&!r.finished&&c.metric==='manual'&&!c.habit?button('Leistung eintragen','record',c.id):''}${!compact?`<small>${esc(c.starts_on)} → ${esc(c.ends_on||'bis zum Ziel / offen')}</small>`:''}</div></article>`;}
function dashboardRow(x){
 const c=x.challenge,r=mine(x),p=r?.periods.at(-1),q=x.result.chase,me=identity();
 const title='<span class="arena-mini-title"><strong>'+esc(c.title)+'</strong><span aria-hidden="true">›</span></span>';
 const creator=' · von '+esc(c.creator);
 const joined=participationCount(x),joinNote=joined?'<small>'+esc(joined)+'</small>':'';
 if(stageAwaiting(x))return button('<span class="arena-mini-body"><span class="arena-mini-type">Monatsetappe · Entscheidung offen'+creator+'</span>'+title+stagePrompt(x)+'</span>','details',c.id,'arena-dash-row arena-mini-card arena-stage-card');
 if(q){
  const names=[c.creator,q.opponent].filter(Boolean).sort((a,b)=>Number(b===me)-Number(a===me));
  const players=names.map(person=>{const row=x.result.rows.find(r=>r.person===person);const value=row?.series.length?(c.unit==='Sekunden'?num(row.best)+' s':num(row.best)+' '+esc(c.unit)):'–';return '<span class="arena-mini-duelist '+(q.leader===person?'leader':'')+'"'+arenaTone(person)+'>'+arenaAvatar(person)+'<span><small>'+esc(person)+(q.leader===person?' 👑':'')+'</small><b>'+value+'</b></span></span>';}).join('<span class="arena-mini-vs">VS</span>');
  const status=openInvite(x)?'Einladung für dich':chaseStatus(x);
  return button('<span class="arena-mini-body"><span class="arena-mini-type">⚔️ Rekordjagd'+creator+'</span>'+title+'<span class="arena-mini-duel">'+players+'</span><span class="arena-mini-status '+(q.turn===me&&q.remaining&&!x.result.closed?'ready':'')+'"'+arenaTone(q.turn||q.winner||q.leader)+'>'+esc(status)+(q.turn===me&&q.remaining&&!x.result.closed?' · '+q.remaining+'/'+c.chase_attempts+' frei':'')+'</span></span>','details',c.id,'arena-dash-row arena-mini-card');
 }
 if(c.habit&&r?.active&&!r.finished&&!x.result.closed&&!openInvite(x)){
  const peers=x.result.rows.filter(o=>o.person!==me&&o.active&&!o.withdrawn&&x.members.some(m=>m.person===o.person&&m.joined_on&&m.status==='active'));
  const other=peers.map(o=>{const h=habitTotals(c,o);return '<span class="arena-mini-peer"'+arenaTone(o.person)+'>'+arenaAvatar(o.person)+'<strong>'+esc(o.person)+'</strong><b>'+num(h.done)+'/'+num(h.total)+' Tage</b></span>';}).join('');
  return '<div class="arena-habit-dash">'+button('<span class="arena-mini-body"><span class="arena-mini-type">Tageschallenge'+creator+'</span>'+title+habitProgress(c,r)+(other?'<span class="arena-mini-peers">'+other+'</span>':'')+stagePrompt(x)+'</span>','details',c.id,'arena-dash-row arena-mini-card')+habitTodayCheck(x)+'</div>';
 }
 if(c.kind==='team'){
  const state=openInvite(x)?'<span class="arena-team-note">Einladung für dich</span>':c.starts_on>date()?'<span class="arena-team-note">Start am '+c.starts_on.split('-').reverse().join('.')+'</span>':'';
  return button('<span class="arena-mini-body"><span class="arena-mini-type">🤝 Gemeinsam'+creator+'</span>'+title+state+teamProgress(x)+'</span>','details',c.id,'arena-dash-row arena-mini-card arena-team-card');
 }
 const daily=['daily','progressive'].includes(c.mechanic),periodic=daily||['weekly','monthly'].includes(c.mechanic),future=c.starts_on>date();
 const type=c.kind==='duel'?'⚔️ Duell':c.kind==='team'?'🤝 Gemeinsam':daily?'🔥 Tageschallenge':c.mechanic==='weekly'?'Wochenziel':c.mechanic==='monthly'?'Monatsziel':'🎯 Challenge';
 const unit=v=>c.metric==='pushups'?(v===1?'Liegestütz':'Liegestütze'):c.metric==='squats'?(v===1?'Kniebeuge':'Kniebeugen'):c.unit;
 const amount=v=>num(v)+' '+esc(unit(v));
 if(openInvite(x)||future||x.result.closed||!r?.active||r.finished||!me){
  const status=openInvite(x)?'Einladung für dich':future?'Start am '+c.starts_on.split('-').reverse().join('.'):x.result.closed||r?.finished?'Ergebnis ansehen':summary(x);
  return button('<span class="arena-mini-body"><span class="arena-mini-type">'+type+creator+'</span>'+title+joinNote+'<small>'+esc(status)+'</small></span>','details',c.id,'arena-dash-row arena-mini-card');
 }
 const v=Number(c.kind==='team'?x.result.teamTotal:p?.value??(c.mechanic==='best'?r.best:r.total)??0),t=Number(c.kind==='team'?c.target:p?.target??c.target),met=c.kind==='team'?v>=t:p?p.met:v>=t;
 const remaining=Math.max(0,t-v),previous=r.periods.slice(0,-1).reverse(),miss=previous.findIndex(z=>!z.met),streak=daily?(p&&!p.met?(miss<0?previous.length:miss):r.streak):0;
 const next=daily&&met&&!r.broken?'Morgen: '+num(t+(c.mechanic==='progressive'?Number(c.increment):0)):'';
 const sub=[streak>0?'🔥 '+streak+(streak===1?' Tag':' Tage')+' in Folge':'',next].filter(Boolean).join(' · ');
 const ring='<span class="arena-mini-ring '+(met?'met':'')+'" style="--arena-player:'+arenaColor(c.kind==='team'?null:me)+';--pct:'+Math.max(0,Math.min(100,100*v/(t||1)))+'%"><span>'+(met?'✓':num(v)+'/'+num(t))+'</span></span>';
 const peers=x.result.rows.filter(o=>o.person!==me&&o.active&&!o.withdrawn&&x.members.some(m=>m.person===o.person&&m.joined_on&&m.status==='active'));
 const others=peers.map(o=>{const z=o.periods.at(-1),value=Number(z?.value??(c.mechanic==='best'?o.best:o.total)??0),target=Number(z?.target??c.target),done=o.periods.filter(p=>p.met).length,count=o.periods.length;return '<span class="arena-mini-peer"'+arenaTone(o.person)+'>'+arenaAvatar(o.person)+'<strong>'+esc(o.person)+'</strong><small>'+(c.kind==='team'?amount(value):(daily?'Heute: ':'')+num(value)+'/'+num(target))+'</small>'+(periodic&&c.kind!=='team'?'<b>'+done+'/'+count+(daily?' Tage':' Ziele')+'</b>':'')+'</span>';}).join('');
 return button('<span class="arena-mini-body"><span class="arena-mini-type">'+type+creator+'</span>'+title+joinNote+'<span class="arena-mini-main">'+ring+'<span class="arena-mini-progress"><strong>'+(r.broken?'Serie beendet':met?amount(v)+' ✓':'Noch '+amount(remaining))+'</strong><small>'+(r.broken?'Nachtrag möglich':met?(v>t?'Ziel übertroffen':'Ziel geschafft'):daily?'Tagesziel offen':'Ziel offen')+(sub?' · '+sub:'')+'</small></span></span>'+(others?'<span class="arena-mini-peers">'+others+'</span>':'')+stagePrompt(x)+'</span>','details',c.id,'arena-dash-row arena-mini-card');
}
function priorities(items){
 const priority=x=>{
  const r=mine(x),m=membership(x),q=x.result.chase;
  if(openInvite(x))return 0;
  if(stageAwaiting(x))return 0.75;
  if(x.result.closed)return Infinity;
  if(x.challenge.starts_on>date()||!m?.joined_on||m.status!=='active'||!r?.active||r.finished||r.withdrawn)return Infinity;
  if(q)return q.turn===identity()&&q.remaining>0?0.5:4;
  if(r.periods?.at(-1)&&!r.periods.at(-1).met)return 1;
  return 4;
 };
 return items.map(x=>({x,p:priority(x)})).filter(({p})=>Number.isFinite(p)).sort((a,b)=>a.p-b.p).map(({x})=>x);
}
// A viewed profile is never the acting device identity.
function personalActive(items,person){
 return items.filter(x=>{
  if(x.result.closed)return false;
  const m=x.members.find(m=>m.person===person),r=x.result.rows.find(r=>r.person===person);
  return !!(m?.joined_on&&m.status==='active'&&r?.active&&!r.finished&&!r.withdrawn)
    || (x.challenge.kind==='duel'&&m?.status==='invited'&&(!m.invite_expires_at||Date.parse(m.invite_expires_at)>Date.now()));
 });
}
function profileSummary(x,person){
 const c=x.challenge,m=x.members.find(m=>m.person===person),r=x.result.rows.find(r=>r.person===person),p=r?.periods.at(-1);
 if(m?.status==='invited')return 'Einladung offen';
 if(c.kind==='team')return 'Beitrag: '+num(r?.total)+' '+esc(c.unit);
 if(c.habit&&r)return habitSummary(c,r);
 const v=p?.value??(c.mechanic==='best'?r?.best:r?.total)??0,t=p?.target??c.target;
 return num(v)+' / '+num(t)+' '+esc(c.unit)+(p?.met?' · Ziel erreicht':r?.broken?' · Serie beendet':'');
}
function profileCard(x,person){
 const c=x.challenge,r=x.result.rows.find(r=>r.person===person),p=r?.periods.at(-1),v=p?.value??(c.mechanic==='best'?r?.best:r?.total)??0,t=p?.target??c.target;
 if(x.result.chase)return '<article class="arena-card arena-chase-card">'+chaseCard(x,true,person)+arenaCreator(c)+button('Duell ansehen ›','inspect',c.id)+'</article>';
 return '<article class="arena-card'+(c.kind==='team'?' arena-team-card':'')+'"><small>'+labels[c.kind]+'</small><h3>'+button(esc(c.title),'inspect',c.id,'arena-title')+'</h3>'+arenaCreator(c)+(c.kind==='team'?teamProgress(x):c.habit&&r?habitProgress(c,r):'<p>'+profileSummary(x,person)+'</p>'+(r?.active?progress(v,t,person):''))+'</article>';
}
function renderPersonal(items=store.items()){
 const personal=document.getElementById('arenaPersonal'),person=document.getElementById('playerSelect')?.value;
 if(!personal)return;
 const me=identity();
 if(!PEOPLE.includes(person)){personal.hidden=true;personal.replaceChildren();return;}
 const rows=personalActive(items,person),ownView=person===me;
 personal.hidden=!rows.length;
 if(personal.hidden){personal.replaceChildren();return;}
 const s=statistics(items,person,store.snapshot?.reactions||[]);
 personal.innerHTML='<h3>⚔️ '+(ownView?'Deine Arena · '+esc(person):'Arena · '+esc(person))+'</h3>'+rows.map(x=>ownView?card(x,true):profileCard(x,person)).join('')+'<div class="arena-kpis">'+[['🤝',s.participations,'Teilgenommen'],['🎯',s.successful,'Erfolgreich'],['🏆',s.wins,'Siege']].map(([i,n,t])=>'<div>'+i+'<strong>'+n+'</strong><small>'+t+'</small></div>').join('')+'</div>';
}
function inspectProfile(x,person){
 const c=x.challenge,r=x.result.rows.find(r=>r.person===person),q=x.result.chase;
 detailId=c.id;detailPerspective=person;
 const head='<small>Ansicht von '+esc(person)+'</small>';
 if(q){
  const first=Number(q.records[0]?.value),gain=first>0?(q.high/first-1)*100:0;
  const history=q.attempts.slice().reverse().map(a=>'<div class="arena-chase-event"'+arenaTone(a.person)+'>'+arenaAvatar(a.person)+'<span><strong>'+esc(a.person)+' · '+chaseAmount(c,a.value)+'</strong><small>'+esc(a.day.split('-').reverse().join('.'))+' · '+(a.chase_seq===1?'Startmarke':q.records.some(v=>v.chase_seq===a.chase_seq)?'Neue Bestmarke':'Fehlversuch')+'</small></span></div>').join('');
  openDialog('<div class="arena-detail arena-chase-detail">'+head+chaseCard(x,false,person)+'<div class="arena-chase-metrics"><span><strong>'+Math.max(0,q.records.length-1)+'</strong><small>Führungswechsel</small></span><span><strong>'+(gain>0?'+':'')+num(gain)+' %</strong><small>Steigerung</small></span><span><strong>'+q.attempts.length+'</strong><small>Versuche inkl. Start</small></span></div>'+chaseGraph(c,q)+'<h3>Duellverlauf</h3><div class="arena-chase-events">'+history+'</div></div>');return;
 }
 if(c.habit&&r){const participants=x.result.rows.filter(o=>o.active&&!o.withdrawn&&x.members.some(m=>m.person===o.person&&m.joined_on&&m.status==='active'));openDialog('<div class="arena-detail">'+head+'<header class="arena-detail-head"><small>'+labels[c.kind]+'</small><h2>'+esc(c.title)+'</h2>'+arenaCreator(c)+'</header>'+habitProgress(c,r)+'<h3>Teilnehmende</h3><div class="arena-results">'+participants.map(row=>'<section'+arenaTone(row.person)+'><div class="arena-player-line">'+arenaAvatar(row.person)+'<div><h3>'+esc(row.person)+'</h3><p>'+habitSummary(c,row)+'</p></div></div></section>').join('')+'</div></div>');return;}
 if(c.kind==='team'){
  openDialog('<div class="arena-detail">'+head+'<header class="arena-detail-head"><small>'+labels[c.kind]+'</small><h2>'+esc(c.title)+'</h2>'+arenaCreator(c)+'</header>'+teamProgress(x)+arenaTrend(r,c)+'</div>');return;
 }
 const p=r?.periods.at(-1),v=p?.value??(c.mechanic==='best'?r?.best:r?.total)??0,t=p?.target??c.target;
 const participants=x.members.filter(m=>m.joined_on&&m.status==='active').map(m=>x.result.rows.find(v=>v.person===m.person)).filter(Boolean);
 openDialog('<div class="arena-detail">'+head+'<header class="arena-detail-head"><small>'+labels[c.kind]+'</small><h2>'+esc(c.title)+'</h2>'+arenaCreator(c)+'</header><div class="arena-goal-hero">'+arenaRing(v,t,person)+'<div><strong>'+esc(person)+'</strong><p>'+profileSummary(x,person)+'</p></div></div>'+arenaTrend(r,c)+'<h3>Teilnehmende</h3><div class="arena-results">'+participants.map(row=>'<section'+arenaTone(row.person)+'><div class="arena-player-line">'+arenaAvatar(row.person)+'<div><h3>'+esc(row.person)+'</h3><p>'+profileSummary(x,row.person)+'</p></div></div></section>').join('')+'</div></div>');
}
function render(){
 if(!host)return;const items=store.items(),me=identity(),invitations=items.filter(openInvite),renewals=items.filter(x=>stageAwaiting(x)),active=items.filter(x=>!x.result.closed&&!renewals.includes(x)),own=active.filter(x=>mine(x)?.active&&!mine(x)?.finished),others=active.filter(x=>!own.includes(x)&&!invitations.includes(x));
 const badges=document.querySelectorAll('[data-arena-badge]');badges.forEach(b=>{b.textContent=invitations.length||'';b.hidden=!invitations.length;});
 let body='';
 if(view==='active'){
  for(const [title,rows]of [['Für dich eingeladen',invitations],['Nächste Monatsetappe',renewals],['Deine Challenges',own],['Entdecke die Arena',others]])if(rows.length)body+=`<section><h2>${title}</h2><div class="arena-grid">${rows.slice(0,limit).map(x=>card(x)).join('')}</div>${rows.length>limit?button('Mehr anzeigen','more'):''}</section>`;
  const recent=items.filter(x=>{if(renewals.includes(x)||x.challenge.kind==='team'&&!x.result.closed)return false;const finished=mine(x)?.finishedOn||x.result.finishedOn;return finished&&day(date())-day(finished)<=2;});if(recent.length)body+=`<section><h2>Frisch im Ziel</h2><div class="arena-grid">${recent.map(x=>card(x)).join('')}</div></section>`;
  if(!body)body='<div class="arena-empty"><span>🌱</span><h2>Hier beginnt eure nächste Geschichte.</h2><p>Ein kleines Ziel, eine große Idee oder ein freundliches Duell. Alles freiwillig.</p></div>';
 }else if(view==='archive'){
  const rows=archiveFilter(items,{...filters,actor:me});body=`<details class="arena-filters"><summary>Archiv filtern</summary><label>Jahr <input data-filter="year" inputmode="numeric" maxlength="4" value="${esc(filters.year||'')}" placeholder="Alle Jahre"></label><label>Spieler <select data-filter="person"><option value="">Alle</option>${PEOPLE.map(p=>`<option ${filters.person===p?'selected':''}>${p}</option>`).join('')}</select></label><label>Art <select data-filter="kind"><option value="">Alle</option>${Object.entries(labels).map(([k,v])=>`<option value="${k}" ${filters.kind===k?'selected':''}>${v}</option>`).join('')}</select></label><label><input type="checkbox" data-filter="own" ${filters.own?'checked':''}> Nur meine bewussten Teilnahmen</label></details><div class="arena-grid">${rows.slice(0,limit).map(x=>card(x)).join('')||'<p>Noch kein passendes Ergebnis.</p>'}</div>${rows.length>limit?button('Mehr Ergebnisse','more'):''}`;
 }else{body=stats(items,me);}
 host.innerHTML=`<header class="arena-hero"><div><small>DEIN ZIEL. EURE GESCHICHTE.</small><h1>Die Challenge-Arena</h1><p>Zusammen anfangen. Gegenseitig anfeuern.</p></div>${button('+ Challenge erstellen','create')}</header><nav class="arena-tabs" aria-label="Arena-Bereiche">${[['active','Entdecken'],['archive','Archiv'],['stats','Statistiken']].map(([k,v])=>`<button type="button" data-arena="view" data-id="${k}" aria-pressed="${view===k}">${v}</button>`).join('')}</nav>${!me?`<p>Für persönliche Aktionen: ${button('Mein Gerät auswählen','identity')}</p>`:''}<p class="arena-status" role="status">${esc(notice||store.error||(!store.snapshot?'Arena wird geladen …':''))}${store.error?button('Erneut laden','refresh'):''}</p>${body}<p class="arena-footnote">Freiwillig. Auf Vertrauen. Ohne zusätzliche WRC-Punkte.</p>`;
 const dash=document.getElementById('arenaDashboard'),selected=me?priorities(items).slice(0,2):[];dash.hidden=!selected.length&&!message;dash.innerHTML=button('⚔️ Challenge-Arena <span class="arena-mini-count">'+selected.length+' '+(selected.length===1?'Challenge':'Challenges')+' ›</span>','open','','arena-dash-head')+(message?`<p class="arena-dash-message">🌭 ${esc(message.text)} ${button('Brief öffnen','message')}</p>`:'')+selected.map(dashboardRow).join('');
 renderPersonal(items);
 if(detailId&&dialog.open&&!dialog.querySelector('form')){const top=dialog.scrollTop;details(detailId,detailPerspective);dialog.scrollTop=top;}
}
function chaseStats(items,person){
 const duels=items.filter(x=>x.result.chase?.accepted&&x.result.closed&&x.result.chase.winner&&x.members.some(m=>m.person===person&&m.joined_on)&&(!filters.period||x.result.finishedOn?.startsWith(filters.period)));
 if(!duels.length)return '';
 const vs=PEOPLE.filter(p=>p!==person).map(p=>{const ds=duels.filter(x=>x.members.some(m=>m.person===p&&m.joined_on));return {p,ds,w:ds.filter(x=>x.result.chase.winner===person).length};}).filter(x=>x.ds.length);
 const best=Math.max(...duels.map(x=>Math.max(0,x.result.chase.records.length-1)));
 return '<section class="arena-stat-card"><h3>🔥 Rekordjagd</h3>'+vs.map(x=>'<div class="arena-stat-type"'+arenaTone(x.p)+'>'+arenaAvatar(x.p)+'<span>gegen '+esc(x.p)+'</span><strong>'+x.w+' : '+(x.ds.length-x.w)+'</strong></div>').join('')+'<small>Spannendstes Duell: '+best+' Führungswechsel</small></section>';
}
function stats(items,person){
 if(!person)return '<p>Wähle „Mein Gerät“, um deine persönliche Statistik zu sehen.</p>';
 const s=statistics(items,person,store.snapshot?.reactions||[],filters.period||''),now=date(),years=[...new Set([now.slice(0,4),...items.map(x=>x.challenge.starts_on.slice(0,4))])].sort().reverse();
 const options=[['','Gesamte Zeit'],...years.flatMap(y=>[[y,y],...Array.from({length:12},(_,i)=>{const m=y+'-'+String(i+1).padStart(2,'0');return [m,new Date(y+'-'+String(i+1).padStart(2,'0')+'-15T12:00:00').toLocaleDateString('de-DE',{month:'long',year:'numeric'})];}).filter(([m])=>m<=now.slice(0,7))])];
 return `<div class="arena-stats"><header class="arena-stats-head">${arenaAvatar(person)}<div><small>DEINE ARENA</small><h2>${esc(person)}</h2></div><select id="arenaStatPeriod" aria-label="Statistikzeitraum">${options.map(([v,t])=>`<option value="${v}" ${(filters.period||'')===v?'selected':''}>${esc(t)}</option>`).join('')}</select></header>
 <div class="arena-kpis">${[['🤝',s.participations,'Teilnahmen'],['🎯',s.successful,'Erfolge'],['🏆',s.wins,'Siege']].map(([i,v,t])=>`<div><span>${i}</span><strong>${v}</strong><small>${t}</small></div>`).join('')}</div>
 <section class="arena-stat-card arena-stat-success">${arenaRing(s.successRate??0,100).replace('von 100',s.successRate===null?'Noch offen':'% Erfolgsquote').replace('<strong>0</strong>',s.successRate===null?'<strong>–</strong>':'<strong>0</strong>')}<div><h3>Deine Erfolgsquote</h3><p>${s.successRate===null?'Sobald du eine Challenge abgeschlossen hast, erscheint hier deine Erfolgsquote.':'Deine erfolgreich abgeschlossenen Teilnahmen.'}</p><small>🔥 Längste Serie: ${s.longest} Tage</small></div></section>
 <section class="arena-stat-card"><h3>Deine Challenge-Arten</h3>${Object.entries(s.types).map(([k,v])=>`<div class="arena-stat-type"><span>${labels[k]}</span><strong>${v}</strong></div>${progress(v,Math.max(1,s.participations))}`).join('')}</section>
 ${chaseStats(items,person)}
 <section class="arena-stat-card"><h3>Gemeinsam motivieren</h3><div class="arena-stat-pair"><div><span>💪</span><strong>${s.given}</strong><small>Vergeben</small></div><div><span>👏</span><strong>${s.received}</strong><small>Erhalten</small></div></div></section>
 <section class="arena-stat-card"><h3>🏅 Besondere Momente</h3>${s.awards.map(a=>`<p>${esc(a.title)} · ${esc(a.date)}</p>`).join('')||'<p class="arena-stat-empty">Deine ersten besonderen Momente warten auf dich.</p>'}${s.given>=10?'<p>💪 Motivationsmaschine</p>':''}</section>
 <details class="arena-stat-card"><summary>Weitere Zahlen & Fakten</summary><dl class="arena-numbers">${Object.entries({'Erstellte Challenges':s.created,'Geteilte Siege':s.sharedWins}).map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><h3>Gemeinsam beigetragen</h3>${s.contributions.map(x=>`<p>${esc(x.title)} · ${num(x.value)} ${esc(x.unit)}</p>`).join('')||'<p>Noch keine Beiträge.</p>'}<small>Automatisch gewertete Siege zählen nicht als bewusste Teilnahme.</small></details></div>`;
}
function openDialog(html){dialog.innerHTML=`<div class="arena-dialog-top">${button('← Zur Arena','close')}</div><div class="arena-dialog-body">${html}<p id="arenaDialogStatus" role="status"></p></div>`;if(!dialog.open)dialog.showModal();dialog.scrollTop=0;dialog.querySelector('button')?.focus();}
function arenaCreator(c){return '<span class="arena-creator">'+arenaAvatar(c.creator)+'<span>Initiator: <strong>'+esc(c.creator)+'</strong></span></span>';}
function arenaAvatar(person){const p=typeof playerProfiles!=='undefined'?playerProfiles[person]:null;return '<span class="arena-avatar"'+arenaTone(person)+'>'+(p?.image?'<img src="'+esc(p.image)+'" alt="">':esc(person[0]))+'</span>';}
function arenaRing(value,target,person=null){const pct=Math.max(0,Math.min(100,100*value/(target||1)));return '<div class="arena-ring" style="--arena-player:'+arenaColor(person)+';--pct:'+pct+'%"><div><strong>'+num(value)+'</strong><small>von '+num(target)+'</small></div></div>';}
function arenaTrend(row,c){
 const points=row?.series?.slice(-14)||[];if(!points.length)return '';
 const daily=['daily','progressive'].includes(c.mechanic),periods=new Map((row.periods||[]).map(p=>[p.key,p]));
 const data=points.map(p=>({...p,goal:daily?periods.get(p.day):null})),max=Math.max(1,...data.flatMap(p=>[p.value,p.goal?.target||0]));
 const fmt=d=>d.slice(5).split('-').reverse().join('.');
 return '<div class="arena-trend"'+arenaTone(row.person)+'><small>Leistungsverlauf · '+esc(c.unit)+'</small><div class="arena-trend-legend">● Leistung '+(daily?' · ━ Tagesziel':'')+'</div><div class="arena-chart-scroll"><div class="arena-chart-columns">'+data.map(p=>'<div class="arena-chart-col"><strong>'+num(p.value)+'</strong><div class="arena-chart-track"><i class="'+(p.goal?(p.goal.met?'met':p.goal.closed?'missed':'pending'):'')+'" style="height:'+100*p.value/max+'%"></i>'+(p.goal?'<b style="bottom:'+Math.min(98,100*p.goal.target/max)+'%" title="Ziel: '+num(p.goal.target)+'"></b>':'')+'</div><small>'+fmt(p.day)+'</small>'+(p.goal?'<small>Soll '+num(p.goal.target)+'</small>':'')+'</div>').join('')+'</div></div></div>';
}

function chaseAmount(c,v){if(c.unit==='Sekunden'&&Number.isInteger(Number(v))){const n=Number(v);return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}return num(v)+' '+esc(c.unit);}
function chaseStatus(x,perspective=identity()){const q=x.result.chase,c=x.challenge;if(q.cancelled)return 'Nicht zustande gekommen';if(x.result.closed)return q.winner?'🏆 '+q.winner+' gewinnt':'Beendet';if(!q.accepted)return perspective===q.opponent?(perspective===identity()?'Einladung für dich':perspective+' muss noch annehmen'):'Wartet auf '+q.opponent;if(q.turn===perspective&&perspective===identity())return q.remaining?'Du bist am Zug!':'Heute Pause · morgen weiter';if(!q.remaining)return q.turn+' · heute keine Versuche mehr';return q.turn+' ist am Zug';}
function chaseCard(x,compact=false,perspective=identity()){
 const c=x.challenge,q=x.result.chase,me=perspective,names=[c.creator,q.opponent].filter(Boolean).sort((a,b)=>Number(b===me)-Number(a===me));
 const recent=q.records.slice(-4);
 return '<span class="arena-chase-content"><span class="arena-chase-tag">⚔️ REKORDJAGD <small>'+ (x.result.closed?'Beendet':q.accepted?'Runde '+q.records.length:'Einladung')+'</small></span><strong class="arena-chase-title">'+esc(c.title)+'</strong><span class="arena-chase-vs">'+names.map(person=>{const row=x.result.rows.find(r=>r.person===person);return '<span class="arena-chase-player '+(q.leader===person?'leader':'')+'"'+arenaTone(person)+'>'+arenaAvatar(person)+'<strong>'+esc(person)+'</strong><b>'+(row?.series.length?chaseAmount(c,row.best):'–')+'</b><small>'+(q.winner===person?'🏆 Sieger':q.leader===person?'👑 Bestmarke':q.turn===person?'⚡ Am Zug':!q.accepted?'Wartet':'')+'</small></span>';}).join('<span class="arena-chase-versus">VS</span>')+'</span><span class="arena-chase-status"'+arenaTone(q.turn||q.winner||q.leader)+'>'+esc(chaseStatus(x,perspective))+'</span>'+(q.accepted&&!x.result.closed?'<small>'+esc(q.turn||'')+' · '+q.remaining+'/'+c.chase_attempts+' Versuche frei · bis '+esc(c.ends_on.split('-').reverse().join('.'))+'</small>':'')+(recent.length>1?'<span class="arena-chase-chain">'+recent.map(a=>num(a.value)).join(' → ')+' '+esc(c.unit)+'</span>':'')+'</span>';
}
function chaseGraph(c,q){
 const attempts=q.attempts,records=new Set(q.records.map(a=>a.chase_seq));
 if(attempts.length<2)return '';
 const bestSeq=q.records.at(-1)?.chase_seq,color=arenaColor;
 const unit=c.unit==='Sekunden'?'s':c.unit==='Minuten'?'min':c.unit==='Wiederholungen'?'':c.unit;
 const label=v=>num(v)+(unit?' '+unit:'');
 const width=Math.max(320,56+(attempts.length-1)*68),left=28,right=width-28,top=46,bottom=142,max=Math.max(1,...attempts.map(a=>Number(a.value)));
 const points=attempts.map((a,i)=>({a,x:left+i*(right-left)/(attempts.length-1),y:bottom-Number(a.value)/max*(bottom-top),record:records.has(a.chase_seq)}));
 const lines=points.slice(1).map((p,i)=>{const prev=points[i],mid=(prev.x+p.x)/2;return '<path d="M'+prev.x+' '+prev.y+' C'+mid+' '+prev.y+' '+mid+' '+p.y+' '+p.x+' '+p.y+'" stroke="'+color(p.a.person)+'" stroke-width="2.8" fill="none" stroke-linecap="round" opacity="'+(p.record?.95:.65)+'"/>';}).join('');
 const dots=points.map(p=>{const col=color(p.a.person),best=p.a.chase_seq===bestSeq,txt=esc(label(p.a.value)),dy=p.record?-12:19;
 return '<g><title>'+esc(p.a.person)+' · '+txt+' · '+(p.record?'Bestmarke':'Fehlversuch')+'</title>'+
 (best?'<circle cx="'+p.x+'" cy="'+p.y+'" r="12" fill="'+col+'" opacity=".15"/>':'')+
 (p.record?'<circle cx="'+p.x+'" cy="'+p.y+'" r="5" fill="'+col+'" stroke="#172438" stroke-width="1.5"/>':'<circle cx="'+p.x+'" cy="'+p.y+'" r="6" fill="#172438" stroke="'+col+'" stroke-width="1.5"/><path d="M'+(p.x-2.5)+' '+(p.y-2.5)+' l5 5 m-5 0 l5 -5" fill="none" stroke="'+col+'" stroke-width="1.5" stroke-linecap="round"/>')+
 '<text x="'+p.x+'" y="'+(p.y+dy)+'" text-anchor="middle" fill="'+col+'" font-size="11" font-weight="700">'+txt+'</text>'+
 (best?'<text x="'+p.x+'" y="'+(p.y-28)+'" text-anchor="middle" font-size="16">👑</text>':'')+'</g>';}).join('');
 const legend=[c.creator,q.opponent].filter(Boolean).map(person=>'<span><i style="background:'+color(person)+'"></i>'+esc(person)+'</span>').join('');
 const accessible=attempts.map(a=>a.person+': '+label(a.value)+(records.has(a.chase_seq)?' Bestmarke':' Fehlversuch')).join('; ');
 return '<section class="arena-chase-graph"><h3>Schlagabtausch</h3><div class="arena-chase-legend">'+legend+'<span><i class="miss">×</i> Fehlversuch</span></div><div class="arena-chase-scroll" tabindex="0" aria-label="Duellverlauf, bei Bedarf horizontal scrollen"><svg class="arena-chase-curve" viewBox="0 0 '+width+' 184" style="min-width:'+width+'px" role="img" aria-label="'+esc(accessible)+'"><path d="M'+left+' 166 H'+right+'" stroke="currentColor" opacity=".14" fill="none"/>'+lines+dots+'<text x="'+left+'" y="180" text-anchor="start" fill="currentColor" opacity=".65" font-size="10">Start</text><text x="'+right+'" y="180" text-anchor="end" fill="currentColor" opacity=".65" font-size="10">'+(q.winner?'Ende':'Aktuell')+'</text></svg></div></section>';
}
function chaseDetails(x){
 const c=x.challenge,q=x.result.chase,id=c.id,me=identity();detailId=id;
 const reactions=store.snapshot.reactions.filter(r=>r.challenge_id===id);
 const history=q.attempts.slice().reverse().map(a=>{const rec=q.records.some(r=>r.id===a.id),event='chase:'+a.chase_seq;return '<div class="arena-chase-event"'+arenaTone(a.person)+'>'+arenaAvatar(a.person)+'<span><strong>'+esc(a.person)+' · '+chaseAmount(c,a.value)+'</strong><small>'+esc(a.day.split('-').reverse().join('.'))+' · '+(a.chase_seq===1?'Startmarke':rec?'Neue Bestmarke':'Fehlversuch')+'</small></span>'+(rec?'👑':'')+(rec&&me&&me!==a.person?'<span class="arena-reactions">'+[['cheer','💪'],['fire','🔥'],['clap','👏'],['devil','😈']].map(([k,v])=>'<button type="button" data-arena="react" data-id="'+id+'" data-person="'+esc(a.person)+'" data-reaction="'+k+'" data-event="'+event+'" '+(reactions.some(r=>r.sender===me&&r.recipient===a.person&&r.event_key===event)?'disabled':'')+'>'+v+'</button>').join('')+'</span>':'')+'<small>'+reactions.filter(r=>r.event_key===event).map(r=>({cheer:'💪',fire:'🔥',clap:'👏',devil:'😈'}[r.reaction]||'')).join('')+'</small></div>';}).join('');
 const rec=q.records,graph=chaseGraph(c,q);
 const first=Number(rec[0]?.value),gain=first>0?(q.high/first-1)*100:0;
 const changes=rec.slice(1).filter((a,i)=>a.person!==rec[i].person).length;
 openDialog('<div class="arena-detail arena-chase-detail">'+chaseCard(x)+ (c.chase_goal!=null?'<small>Zielmarke: '+chaseAmount(c,c.chase_goal)+'</small>':'')+
 (openInvite(x)?'<div class="arena-actions">'+button('Duell annehmen','join',id)+button('Ablehnen','decline',id,'secondary')+'</div>':q.turn===me&&q.remaining&&!x.result.closed?button('Versuch eintragen','chase-attempt',id):'')+
 '<div class="arena-chase-metrics"><span><strong>'+changes+'</strong><small>Führungswechsel</small></span><span><strong>'+ (gain>0?'+':'')+num(gain,1)+' %</strong><small>Steigerung</small></span><span><strong>'+q.attempts.length+'</strong><small>Versuche inkl. Start</small></span></div>'+graph+
 '<h3>Duellverlauf</h3><div class="arena-chase-events">'+history+'</div>'+
 '<details class="arena-manage"><summary>Duell-Optionen</summary><div class="arena-actions">'+(!x.result.closed&&membership(x)?.status==='active'?button('Duell verlassen','withdraw',id,'secondary'):'')+(!x.result.closed&&!q.accepted&&c.creator===me?button('Löschen','delete',id,'secondary'):'')+(x.result.closed&&q.accepted?button('Revanche','rematch',id):'')+'</div></details><small>Auf Vertrauen · keine zusätzlichen WRC-Punkte.</small></div>');
}
function createChase(seed={}){
 if(!identity()){wrcChooseDevice();return;}detailId=null;const d=date(),end=iso(day(d)+7),previous=seed.id||null;
 openDialog('<h2>🔥 Rekordjagd</h2><p>Vorlegen. Überbieten. Zurückschlagen.</p><form id="arenaChaseCreate"><label>Disziplin<input name="title" maxlength="100" required placeholder="z. B. Wandsitzen" value="'+esc(seed.title||'')+'"></label><label>Gegen wen?<select name="opponent" required><option value="">Gegner wählen</option>'+PEOPLE.filter(p=>p!==identity()).map(p=>'<option>'+p+'</option>').join('')+'</select></label><div class="arena-form-grid"><label>Einheit<select name="unit"><option>Sekunden</option><option>Wiederholungen</option><option>Meter</option><option>Minuten</option></select></label><label>Deine bereits geschaffte Bestleistung<input name="target" type="number" min="0.001" max="1000000000" step="any" required inputmode="decimal" placeholder="z. B. 23,40"></label><label>Versuche pro Zug und Tag<select name="attempts">'+[1,2,3,4,5].map(i=>'<option '+(i===3?'selected':'')+'>'+i+'</option>').join('')+'</select></label><label>Enddatum<input name="end" type="date" min="'+d+'" value="'+end+'" required></label><label>Optionale Zielmarke<input name="goal" type="number" step="any" min="0.001" max="1000000000" placeholder="Offen"></label></div><small>Nur echte Leistungen eintragen. Wer überbietet, übernimmt die Krone. Nach ausgeschöpften Versuchen geht es morgen weiter.</small><button>Gegner herausfordern</button>'+button('Duellmodus wechseln','duel-choose','','secondary')+'</form>');
 const form=dialog.querySelector('form'),req=crypto.randomUUID();for(const [key,title,help] of [['target','Startrekord','Trage deine bereits tatsächlich erreichte Bestleistung ein. Sie ist die erste Marke für deinen Gegner.'],['attempts','Versuche','Pro Zug und Tag habt ihr so viele Versuche, den Rekord zu überbieten. Danach geht es am nächsten Tag weiter.'],['end','Enddatum','Bis einschließlich dieses Tages könnt ihr antreten. Wer am Ende den Rekord hält, gewinnt.'],['goal','Optionale Zielmarke','Wenn jemand diese Marke erreicht, endet das Duell vorzeitig. Ohne Zielmarke läuft es bis zum Enddatum.']])attachArenaHelp(form,key,title,()=>help);if(seed.opponent)form.elements.opponent.value=seed.opponent;if(seed.unit&&[...form.elements.unit.options].some(o=>o.value===seed.unit))form.elements.unit.value=seed.unit;
 form.onsubmit=e=>{e.preventDefault();run(async()=>{const f=new FormData(form),target=Number(f.get('target')),goal=f.get('goal')?Number(f.get('goal')):null;if(goal!==null&&goal<=target)throw Error('Zielmarke muss höher als deine Startmarke sein.');const data=validateChallenge({creator:identity(),title:String(f.get('title')),description:'',kind:'duel',mechanic:'best',metric:'manual',unit:f.get('unit'),target,increment:0,starts_on:d,ends_on:f.get('end'),auto_score:false,invitation_only:true,strict_streak:false,habit:false,monthly_stages:false,invitees:[f.get('opponent')],chase_attempts:Number(f.get('attempts')),chase_goal:goal,previous_id:previous});const saved=await store.send('create',null,data,req);details(saved.id);});};
}
function chaseAttempt(x){
 if(!x||!x.result.chase)return;const c=x.challenge,q=x.result.chase;if(q.turn!==identity()||!q.remaining||x.result.closed)return;detailId=c.id;
 openDialog('<h2>Du bist am Zug!</h2><div class="arena-chase-target"><small>Zu schlagen</small><strong>'+chaseAmount(c,q.high)+'</strong><span>'+q.remaining+' von '+c.chase_attempts+' Versuchen frei</span></div><form><label>'+esc(c.unit)+' geschafft<input name="value" type="number" step="any" min="0" max="1000000000000" required inputmode="decimal"></label><button>Versuch speichern</button><small>Nur die tatsächlich erreichte Leistung eintragen. Du kannst jederzeit pausieren.</small></form>');
 const form=dialog.querySelector('form'),req=crypto.randomUUID();form.onsubmit=e=>{e.preventDefault();run(async()=>{await store.send('chase-attempt',c.id,{value:Number(new FormData(form).get('value')),seq:q.seq},req);details(c.id);});};
}

function details(id,perspective=null){const x=store.items().find(x=>x.challenge.id===id);if(!x)return;detailPerspective=perspective;if(perspective&&perspective!==identity())return inspectProfile(x,perspective);if(x.result.chase)return chaseDetails(x);detailId=id;const c=x.challenge,r=mine(x),m=membership(x),rows=[...x.result.rows].sort((a,b)=>(a.rank||0)-(b.rank||0)),reactions=store.snapshot.reactions.filter(a=>a.challenge_id===id),ownResults=store.snapshot.results.filter(a=>a.challenge_id===id&&a.person===identity()).sort((a,b)=>b.day.localeCompare(a.day));
 const reactionButtons=row=>row.person===identity()?'':`<span class="arena-reactions">${[['cheer','💪'],['fire','🔥'],['clap','👏'],['devil','😈']].map(([k,v])=>`<button type="button" data-arena="react" data-id="${id}" data-person="${row.person}" data-reaction="${k}" data-event="${row.series.filter(p=>p.value>0).at(-1)?.day||'challenge'}" ${reactions.some(a=>a.sender===identity()&&a.recipient===row.person&&a.event_key===(row.series.filter(p=>p.value>0).at(-1)?.day||'challenge'))?'disabled':''} aria-label="${row.person} anfeuern: ${v}">${v}</button>`).join('')}</span>`;
 openDialog(`<div class="arena-detail"><header class="arena-detail-head"><small>${labels[c.kind]}</small><h2>${esc(c.title)}</h2>${arenaCreator(c)}<p>${esc(c.starts_on.split("-").reverse().join("."))} · ${c.ends_on?esc(c.ends_on.split("-").reverse().join(".")):"Ohne Enddatum"}</p></header>${c.description?"<p>"+esc(c.description)+"</p>":""}${stagePrompt(x,true)}${participationOverview(x)}${c.kind==="team"?teamProgress(x,row=>reactionButtons(row)+(reactions.some(a=>a.recipient===row.person)?'<span class="arena-team-note">'+reactions.filter(a=>a.recipient===row.person).length+' Anfeuerungen</span>':'')):c.habit&&r?habitProgress(c,r)+habitTodayCheck(x):`<div class="arena-goal-hero">${arenaRing(r?.periods.at(-1)?.value??(c.mechanic==="best"?r?.best:r?.total)??0,r?.periods.at(-1)?.target??c.target,identity())}<div><small>${c.starts_on>date()?"STARTZIEL":mechanics[c.mechanic]}</small><strong>${esc(c.unit)}</strong><p>${c.mechanic==="progressive"?"Täglich +"+num(c.increment):mechanics[c.mechanic]}${c.strict_streak?" · Lückenlose Serie":""}</p>${r?.streak?"🔥 "+r.streak+" Tage in Folge":""}</div></div>`}${c.kind==="team"&&c.metric==="manual"&&r?.active&&!r.finished&&c.starts_on<=date()?'<div class="arena-team-entry">'+button("Leistung eintragen","record",id)+'</div>':""}${c.metric!=="manual"?'<div class="arena-auto-note">↻ Automatische Wertung über WRC '+(r?.active&&!r.finished?button("Eintragen ›","activity"):"")+"</div>":""}${c.habit?'':arenaTrend(r,c)}${c.kind==='team'?'':`<h3 class="arena-section-title">Unsere Fortschritte</h3><div class="arena-results">${rows.map(row=>row.automatic&&c.kind==='join'?`<section class="arena-not-joined"${arenaTone(row.person)}><div class="arena-player-line">${arenaAvatar(row.person)}<div><h3>${esc(row.person)}</h3><p>Noch nicht beigetreten</p></div></div></section>`:`<section${arenaTone(row.person)}><div class="arena-player-line">${arenaAvatar(row.person)}<div><h3>${row.rank?`${row.rank}. `:''}${row.person}${row.winner?' 🏆':''}</h3><p>${c.habit?habitSummary(c,row):`${num(c.mechanic==='best'?row.best:row.total)} ${esc(c.unit)}${row.periods.length?` · ${row.periods.filter(p=>p.met).length}/${row.periods.length} Ziele erfüllt`:''}`}${row.withdrawn?' · Ausgetreten':row.automatic?' · Automatisch gewertet':''}</p></div></div>${c.habit?progress(habitTotals(c,row).done,Math.max(1,habitTotals(c,row).total),row.person):row.periods.length?progress(row.periods.filter(p=>p.met).length,row.periods.length,row.person):''}${row.broken?`<p>Serie beendet am ${row.broken}. Ein Nachtrag kann sie wiederherstellen.</p>`:''}${reactionButtons(row)}${reactions.some(a=>a.recipient===row.person)?"<small>"+reactions.filter(a=>a.recipient===row.person).length+" Anfeuerungen</small>":""}</section>`).join('')}</div>`}${awards(c,x.result).map(a=>`<p>${esc(a.title)} · ${a.person}</p>`).join('')}<div class="arena-actions">${openInvite(x)?button('Annehmen','join',id)+button('Nein danke','decline',id):canJoin(c,m,date())&&!x.result.closed?button('Ich bin dabei','join',id):''}</div><details class="arena-manage"><summary>Challenge-Optionen</summary><div class="arena-actions">${r?.active&&!r.finished?button('Challenge verlassen','withdraw',id,'secondary'):''}${c.creator===identity()&&!x.result.closed&&c.kind!=='personal'?button('Jemanden einladen','invite-form',id,'secondary'):''}${!x.result.closed&&canEdit(c,x.members,identity(),date())?button('Bearbeiten','edit',id,'secondary')+button('Löschen','delete',id,'secondary'):''}${x.result.closed?button('Neuauflage starten','rematch',id):''}</div></details>${c.metric==='manual'&&m?.joined_on?`<h3>${c.habit?'Deine Tages-Checks':'Deine Leistungen'}</h3>${button(c.habit?'Tag / Nachtrag bearbeiten':'Leistung / Nachtrag eintragen','record',id)}<div class="arena-history">${ownResults.map(a=>`<p>${a.day}: ${c.habit?(Number(a.value)>0?'✓ Geschafft':'Offen'):num(a.value)+' '+esc(c.unit)} ${button('Korrigieren','correct',a.id,'secondary')}</p>`).join('')||'<p>Noch keine Einträge.</p>'}</div>`:''}${r?.series.length?`<details><summary>Dein Verlauf</summary><div class="arena-history">${r.series.slice(-60).map(p=>`<p>${p.day} · ${c.habit?(p.value>0?'✓ Geschafft':'Offen'):num(p.value)+' '+esc(c.unit)}</p>${progress(p.value,Math.max(1,...r.series.slice(-60).map(p=>p.value)),r.person)}`).join('')}</div></details>`:''}${c.previous_id||store.items().some(y=>y.challenge.previous_id===id)?`<details><summary>Neuauflagen vergleichen</summary>${store.items().filter(y=>y.challenge.id===c.previous_id||y.challenge.previous_id===id||y.challenge.id===id).map(y=>`<p>${button(esc(y.challenge.title)+' · '+esc(y.challenge.starts_on),'details',y.challenge.id)} · ${esc(summary(y))}</p>`).join('')}</details>`:''}</div>`);
}
function record(id,resultId){const x=store.items().find(x=>x.challenge.id===id);if(!x)return;detailId=id;const c=x.challenge,old=store.snapshot.results.find(r=>r.id===resultId),m=membership(x);if(!m?.joined_on)return;
 if(c.habit){
  const max=[date(),c.ends_on,c.ended_on,m.left_on,m.continue_through].filter(Boolean).sort()[0],selected=old?.day||max;
  const byDay=d=>store.snapshot.results.find(a=>a.challenge_id===id&&a.person===identity()&&a.day===d);
  openDialog('<h2>Tag abhaken</h2><p>'+esc(c.title)+'</p><form id="arenaRecord"><label>Datum<input type="date" name="day" min="'+m.joined_on+'" max="'+max+'" value="'+selected+'" required '+(old?'readonly':'')+'></label><label class="arena-habit-check"><input name="done" type="checkbox" '+(Number(byDay(selected)?.value)>0?'checked':'')+'><span><strong>Tag geschafft</strong><span>Häkchen setzen oder bei Bedarf entfernen.</span></span></label><button>Speichern</button></form>');
  const form=dialog.querySelector('form'),req=crypto.randomUUID();
  form.elements.day.onchange=()=>{form.elements.done.checked=Number(byDay(form.elements.day.value)?.value)>0;};
  form.onsubmit=async e=>{e.preventDefault();await run(async()=>{await store.send('record',id,{day:form.elements.day.value,value:form.elements.done.checked?1:0,...(old?{id:old.id,revision:old.revision}:{})},req);details(id);});};
  return;
 }
 openDialog(`<h2>${old?'Leistung korrigieren':'Leistung eintragen'}</h2><p>${esc(c.title)}</p><form id="arenaRecord"><label>Datum<input type="date" name="day" min="${m.joined_on}" max="${[date(),c.ends_on,m.left_on,m.continue_through].filter(Boolean).sort()[0]}" value="${old?.day||date()}" required></label><label>${c.habit?'Erledigt (1) / nicht erledigt (0)':esc(c.unit)}<input name="value" type="number" inputmode="decimal" min="0" max="${c.habit?1:1000000000000}" step="${c.habit?1:'any'}" value="${old?.value??(c.habit?1:'')}" required></label><button>Speichern</button><p>Vertrauen genügt. Nachträge und Korrekturen bleiben möglich.</p></form>`);
 const requestId=crypto.randomUUID();dialog.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);await run(async()=>{await store.send('record',id,{day:f.get('day'),value:Number(f.get('value')),...(old?{id:old.id,revision:old.revision}:{})},requestId);details(id);});};
}
let duelDraft=null;
function chooseDuel(seed={}){
 detailId=null;duelDraft=seed;
 openDialog('<h2>⚔️ Dein Duell</h2><p>Wie wollt ihr gegeneinander antreten?</p><div class="arena-duel-choices"><button type="button" data-arena="chase-create"><small>🔥 REKORDJAGD</small><strong>Wer schafft mehr?</strong><span>Du legst vor. Dein Gegner überbietet. Dann bist du wieder dran.</span></button><button type="button" data-arena="duel-classic"><small>⚔️ KOPF AN KOPF</small><strong>Wer gewinnt im Zeitraum?</strong><span>Ihr sammelt parallel Leistungen bis zum Enddatum.</span></button></div>'+button('Andere Challenge wählen','create','','secondary'));
}
const kindHints={"duel":"Gegeneinander antreten","join":"Eigenes Ziel, andere machen mit","personal":"Nur für dich","team":"Ein Ziel für alle"};
const mechanicHints={"daily":"Jeden Tag das gleiche Ziel, z. B. täglich 10 Liegestütze.","weekly":"Ein Ziel pro Woche (Montag bis Sonntag). Angefangene Wochen werden anteilig gewertet.","monthly":"Ein Ziel bis zum Monatsende, z. B. 100 km Radfahren. Das Enddatum muss der letzte Tag des Startmonats sein.","progressive":"Das Tagesziel steigt jeden Tag um deinen gewählten Wert, z. B. 1, 2, 3 Liegestütze.","total":"Alle Leistungen im Zeitraum werden addiert, z. B. insgesamt 100 Liegestütze.","best":"Deine höchste einzelne Leistung zählt, z. B. die längste Wandsitz-Zeit.","once":"Das Ziel einmal erreichen; danach gilt es als geschafft. Mehrere Einträge können sich dabei zum Ziel addieren."};
function arenaHelpText(form,key){
 const val=n=>form.elements.namedItem(n)?.value;
 const mech=val('mechanic'),kind=val('kind'),metric=val('metric');
 const texts={
 title:'Ein kurzer Name, an dem alle die Challenge wiedererkennen.',
 metric:metric==='manual'?'Andere Aktivität: Du trägst die Leistung in der Arena selbst ein, z. B. vegetarische Tage, Lesen oder Wandsitzen.':'Diese Aktivität wird aus euren normalen WRC-Einträgen übernommen. Du musst nichts doppelt eintragen.',
 mechanic:mechanicHints[mech]||'Bestimmt, wie dein Ziel gewertet wird.',
 target:({daily:'So viel möchtest du jeden Tag schaffen.',weekly:'So viel möchtest du in einer ganzen Woche schaffen.',monthly:'So viel möchtest du in diesem Monat schaffen.',progressive:'Dein Ziel am ersten Tag. Danach steigt es um die tägliche Steigerung.',total:'Die Summe, die du im gesamten Zeitraum erreichen möchtest.',best:'Die Bestleistung, die du erreichen möchtest.',once:'Die Menge, die du einmal erreichen möchtest.'}[mech]||'Die gewünschte Zielmenge.')+(kind==='team'?' Die Beiträge der Teilnehmenden zählen zusammen.':' Das Ziel gilt für jeden Teilnehmer einzeln.'),
 unitChoice:'Wähle, was du zählst: Sekunden, Minuten, Wiederholungen, Seiten oder „Erledigt“. Eine eigene Einheit ist ebenfalls möglich.',
 increment:'Um diesen Wert wächst dein Tagesziel jeden Tag. Beispiel: Start 5, Steigerung 2 → 5, 7, 9.',
 starts_on:'Ab diesem Tag werden Leistungen für die Challenge berücksichtigt.',
 ends_on:form.elements.namedItem('ends_on')?.required?'Das Enddatum gehört noch zur Challenge. Bei diesem Ziel ist ein Enddatum erforderlich.':'Das Enddatum gehört noch zur Challenge. Du kannst es leer lassen, wenn dein Ziel offen bleiben soll.',
 description:'Erkläre den anderen kurz, warum du die Challenge startest und wie sie mitmachen können. Die Beschreibung steht bei den Challenge-Details.',
 invitation_only:'Nur persönlich eingeladene Spieler können beitreten.',
 auto_score:'Alle WRC-Spieler werden auch ohne bewussten Beitritt automatisch anhand ihrer normalen Einträge gewertet.',
 strict_streak:'Ein nicht erfüllter vergangener Tag beendet die Serie. Ein korrigierter Nachtrag kann sie wiederherstellen.',
 habit:'Ein Häkchen pro Tag genügt. Beispiel: heute vegetarisch gegessen. Das Tagesziel ist automatisch 1.',
 monthly_stages:'Du entscheidest am Ende einer Monatsetappe bewusst, ob du weitermachst.',
 duelOpponent:'Wähle den Spieler, den du zum Duell einladen möchtest.'
 };
 return texts[key]||'';
}
function attachArenaHelp(form,key,labelText,textFn){
 const field=form.elements.namedItem(key),label=field?.closest?.('label');if(!label)return;
 const wrap=document.createElement('div');wrap.className='arena-help-field';
 if(label.dataset.field){wrap.dataset.field=label.dataset.field;delete label.dataset.field;}
 if(field.type==='checkbox')wrap.classList.add('arena-help-checkbox');
 label.before(wrap);wrap.append(label);
 const trigger=document.createElement('button');trigger.type='button';trigger.className='arena-help-toggle';trigger.textContent='i';trigger.setAttribute('aria-label','Erklärung: '+labelText);trigger.setAttribute('aria-expanded','false');
 const help=document.createElement('div');help.className='arena-help-text';help.id='arena-help-'+key;help.hidden=true;trigger.setAttribute('aria-controls',help.id);
 wrap.append(trigger,help);
 const refresh=()=>{help.textContent=textFn();};
 trigger.addEventListener('click',()=>{refresh();help.hidden=!help.hidden;trigger.setAttribute('aria-expanded',String(!help.hidden));});
 form.addEventListener('change',()=>{if(!help.hidden)refresh();});
}
function installArenaFormHelp(form){
 for(const [key,title] of Object.entries({title:'Name',metric:'Aktivität',mechanic:'Zielmechanik',unitChoice:'Einheit',target:'Ziel',increment:'Tägliche Steigerung',starts_on:'Start',ends_on:'Enddatum',description:'Beschreibung',invitation_only:'Nur auf Einladung',auto_score:'Automatische Wertung',strict_streak:'Lückenlose Serie',habit:'Gewohnheit',monthly_stages:'Monatliche Etappen',duelOpponent:'Gegner'}))attachArenaHelp(form,key,title,()=>arenaHelpText(form,key));
}
function create(seed=null,edit=false,duelChosen=false){
 if(!identity()){wrcChooseDevice();return;}
 const c=seed||{},defaultDate=date();detailId=null;if(c.chase_attempts&&!edit)return createChase(c);if(c.kind==='duel'&&!edit&&!duelChosen)return chooseDuel(c);
 openDialog(`<h2>${edit?'Challenge bearbeiten':'Was habt ihr vor?'}</h2><form id="arenaCreate"><div class="arena-templates">${Object.entries(labels).map(([k,v])=>`<label><input type="radio" name="kind" value="${k}" ${(c.kind||'join')===k?'checked':''} ${edit?'disabled':''}><span>${v}</span><small class="arena-template-hint">${esc(kindHints[k])}</small></label>`).join('')}</div><div data-field="duel-mode" hidden class="arena-duel-mode"><strong>Kopf an Kopf</strong><small>Wer schafft im Zeitraum mehr?</small>${button("Modus wechseln","duel-choose","","secondary")}<label class="arena-duel-opponent">Gegner<select name="duelOpponent"><option value="">Gegner wählen</option>${PEOPLE.filter(p=>p!==identity()).map(p=>`<option>${p}</option>`).join("")}</select></label></div><label>Name<input name="title" maxlength="100" required placeholder="Zum Beispiel: Jeden Tag ein bisschen mehr" value="${esc(c.title||'')}"></label><div class="arena-form-grid"><label>Aktivität<select name="metric" ${edit?'disabled':''}>${Object.entries(metrics).map(([k,v])=>`<option value="${k}" ${(c.metric||'pushups')===k?'selected':''}>${v[0]}</option>`).join('')}</select></label><label>Zielmechanik<select name="mechanic" ${edit?'disabled':''}>${Object.entries(mechanics).map(([k,v])=>`<option value="${k}" ${(c.mechanic||'total')===k?'selected':''}>${v}</option>`).join('')}</select></label><label data-field="unit">Einheit<select name="unitChoice">${['Wiederholungen','Minuten','Sekunden','Kilometer','Seiten','Erledigt','Eigene Einheit'].map(v=>`<option ${c.unit===v?'selected':''}>${v}</option>`).join('')}</select><input name="unit" maxlength="40" placeholder="Eigene Einheit" value="${esc(c.unit||'')}"></label><label>Ziel<input name="target" type="number" min="0.001" max="1000000000000" step="any" value="${c.target||100}" required></label><label data-field="increment">Tägliche Steigerung<input name="increment" type="number" min="0.001" step="any" value="${c.increment||1}"></label><label>Start<input name="starts_on" type="date" min="${defaultDate}" value="${edit?c.starts_on:defaultDate}" required ${edit?'disabled':''}></label><label data-field="ends_on">Enddatum<input name="ends_on" type="date" min="${defaultDate}" value="${edit?c.ends_on||'':''}"></label></div><details><summary>Einladungen & weitere Einstellungen</summary><label>Beschreibung<textarea name="description" maxlength="1500">${esc(c.description||'')}</textarea></label><div data-field="invites"><label><input type="checkbox" name="invitation_only" ${c.invitation_only?'checked':''} ${edit?'disabled':''}> Nur auf Einladung</label><fieldset ${edit?'disabled':''}><legend>Persönlich einladen</legend>${PEOPLE.filter(p=>p!==identity()).map(p=>`<label><input type="checkbox" name="invitee" value="${p}"> ${p}</label>`).join('')}</fieldset></div><label data-field="auto"><input type="checkbox" name="auto_score" ${c.auto_score?'checked':''} ${edit?'disabled':''}> Alle automatisch werten (WRC-Aktivitäten)</label><label data-field="strict"><input type="checkbox" name="strict_streak" ${c.strict_streak?'checked':''} ${edit?'disabled':''}> Lückenlose Serie: Ein fehlender Tag beendet meine Serie</label><label data-field="habit"><input type="checkbox" name="habit" ${c.habit?'checked':''} ${edit?'disabled':''}> Gewohnheit: einmal täglich erledigt markieren</label><label data-field="stages"><input type="checkbox" name="monthly_stages" ${c.monthly_stages?'checked':''} ${edit?'disabled':''}> Monatliche Etappen bewusst fortsetzen</label></details><div id="arenaRulePreview" class="arena-review"></div><button type="submit">Regeln prüfen</button></form>`);
 const form=dialog.querySelector('form');
 installArenaFormHelp(form);
 if(c.opponent)form.elements.duelOpponent.value=c.opponent;
 if(c.unit&&!['Wiederholungen','Minuten','Sekunden','Kilometer','Seiten','Erledigt'].includes(c.unit))form.elements.unitChoice.value='Eigene Einheit';
 const val=k=>form.elements[k]?.value;
 function update(){const kind=form.querySelector('[name=kind]:checked').value,metric=val('metric'),mechanic=val('mechanic');for(const [name,visible]of Object.entries({'duel-mode':kind==='duel'&&!edit,unit:metric==='manual',increment:mechanic==='progressive',invites:kind!=='personal'&&(kind!=='duel'||edit),auto:metric!=='manual'&&kind!=='personal'&&(kind!=='duel'||edit)&&!form.elements.invitation_only.checked,strict:['daily','progressive'].includes(mechanic),habit:metric==='manual'&&mechanic==='daily',stages:['join','personal'].includes(kind)&&['daily','progressive','weekly','monthly'].includes(mechanic)})){form.querySelector(`[data-field=${name}]`).hidden=!visible;}
 form.elements.duelOpponent.disabled=kind!=='duel'||edit;form.elements.duelOpponent.required=kind==='duel'&&!edit;form.elements.ends_on.required=kind==='duel'||['best','monthly'].includes(mechanic);form.elements.unit.hidden=val('unitChoice')!=='Eigene Einheit';for(const o of form.elements.mechanic.options)o.disabled=kind==='team'&&!['total','monthly','once'].includes(o.value);if(form.elements.mechanic.selectedOptions[0].disabled){form.elements.mechanic.value='total';update();}form.dataset.reviewed='';form.querySelector('[type=submit]').textContent='Regeln prüfen';}
 form.onchange=e=>{if(!edit&&e.target.name==='kind'&&e.target.value==='duel'){chooseDuel({kind:'duel',title:val('title'),opponent:val('duelOpponent')});return;}if(form.elements.habit.checked){form.elements.target.value='1';form.elements.unitChoice.value='Erledigt';}if(val('mechanic')==='monthly'&&!val('ends_on')){const d=new Date(val('starts_on')+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+1,0);form.elements.ends_on.value=d.toISOString().slice(0,10);}update();};form.oninput=()=>{form.dataset.reviewed='';form.querySelector('[type=submit]').textContent='Regeln prüfen';};update();
 let requestId=crypto.randomUUID();form.onsubmit=async e=>{e.preventDefault();await run(async()=>{const kind=form.querySelector('[name=kind]:checked').value,metric=val('metric'),mechanic=val('mechanic'),checked=k=>!form.querySelector(`[name=${k}]`).closest('[data-field]')?.hidden&&form.elements[k].checked;
 const data=validateChallenge({...c,creator:identity(),title:val('title'),description:val('description'),kind,metric,mechanic,target:Number(val('target')),increment:mechanic==='progressive'?Number(val('increment')):0,unit:metric==='manual'?(val('unitChoice')==='Eigene Einheit'?val('unit'):val('unitChoice')):metrics[metric][1],starts_on:val('starts_on'),ends_on:val('ends_on')||null,auto_score:checked('auto_score'),invitation_only:kind==='duel'&&!edit?true:checked('invitation_only'),strict_streak:checked('strict_streak'),habit:checked('habit'),monthly_stages:checked('monthly_stages'),invitees:kind==='personal'?[]:kind==='duel'&&!edit?[val('duelOpponent')]:[...form.querySelectorAll('[name=invitee]:checked')].map(e=>e.value),previous_id:!edit&&seed?seed.id:null});
 if(data.mechanic==='monthly'&&new Date((day(data.ends_on)+1)*86400000).getUTCDate()!==1)throw Error('Monatliche Ziele enden am letzten Tag eines Monats.');
 if(form.dataset.reviewed!=='yes'){form.querySelector('#arenaRulePreview').textContent=`${labels[kind]}: ${data.title}. ${num(data.target)} ${data.unit}, ${mechanics[mechanic]}. ${data.starts_on} bis ${data.ends_on||'Zielerreichung / offen'}. ${data.auto_score?'Alle automatisch gewertet.':'Bewusste Teilnahme.'} ${data.strict_streak?'Lückenlos, ohne Joker.':''} Keine zusätzlichen WRC-Punkte.`;form.dataset.reviewed='yes';form.querySelector('[type=submit]').textContent=edit?'Änderung speichern':'Challenge veröffentlichen';return;}
 const saved=await store.send(edit?'edit':'create',edit?c.id:null,data,requestId);details(saved.id);});};
}
async function run(fn){if(busy)return;busy=true;const buttons=[...dialog.querySelectorAll('button'),...host.querySelectorAll('button')];const was=buttons.map(b=>b.disabled);buttons.forEach(b=>b.disabled=true);try{await fn();notice='';}catch(e){notice=e.message;const status=dialog.querySelector('#arenaDialogStatus');if(status)status.textContent=notice;else render();}finally{busy=false;buttons.forEach((b,i)=>b.disabled=was[i]);}}
async function action(e){const b=e.target.closest('[data-arena]');if(!b)return;const a=b.dataset.arena,id=b.dataset.id,x=store.items().find(x=>x.challenge.id===id);
 if(['join','record','create','react'].includes(a)&&!identity()){wrcChooseDevice();return;}
 if(a==='close'){dialog.close();detailId=null;return;}if(a==='identity')return wrcChooseDevice();if(a==='refresh')return store.refresh();if(a==='open'){showTab('arenaPanel');return;}if(a==='view'){view=id;limit=20;render();return;}if(a==='more'){limit+=20;render();return;}if(a==='inspect'){const person=document.getElementById('playerSelect')?.value;if(PEOPLE.includes(person)&&x&&personalActive([x],person).length)return details(id,person);return;}if(a==='details')return details(id);if(a==='create')return create();if(a==='duel-classic')return create({...duelDraft,kind:'duel'},false,true);if(a==='duel-choose'){const f=dialog.querySelector('form');return chooseDuel({kind:'duel',title:f?.elements.title?.value||'',opponent:f?.elements.duelOpponent?.value||f?.elements.opponent?.value||''});}if(a==='chase-create')return createChase(duelDraft||{});if(a==='chase-attempt')return chaseAttempt(x);if(a==='edit')return create(x.challenge,true);if(a==='rematch')return create(x.challenge);if(a==='record')return record(id);if(a==='correct'){const r=store.snapshot.results.find(r=>r.id===id);return record(r.challenge_id,r.id);}if(a==='activity'){dialog.close();showTab('eintragen');return;}
 if(a==='message'){if(message&&WRCPost.show({id:message.key,sender:'Wursti',rarity:'besonders',text:[message.text,'Deine Runde feuert dich an. Ganz ohne zusätzliche Punkte.']})){message=null;render();}return;}
 if(a==='invite-form'){openDialog(`<h2>Persönlich einladen</h2>${PEOPLE.filter(p=>p!==identity()&&!x.members.some(m=>m.person===p)).map(p=>`<button type="button" data-arena="invite" data-id="${id}" data-person="${p}">${p} einladen</button>`).join('')||'<p>Alle Spieler wurden bereits berücksichtigt.</p>'}`);return;}
 if(a==='join'&&x.challenge.kind==='join'&&x.challenge.mechanic==='progressive'&&day(date())>day(x.challenge.starts_on)){
 const c=x.challenge,base=Number(c.target),inc=Number(c.increment),current=base+inc*(day(date())-day(c.starts_on)),unit=c.metric==='pushups'?'Liegestütze':c.metric==='squats'?'Kniebeugen':c.unit;
 const amount=n=>num(n)+' '+(c.metric==='pushups'&&n===1?'Liegestütz':unit);
 openDialog(`<div class="arena-join-choice"><h2>Wie möchtest du einsteigen?</h2><p>Du kannst beim gemeinsamen Tagesziel einsteigen oder deine eigene Steigerung beginnen.</p><button type="button" class="arena-join-option" data-arena="join-calendar" data-id="${esc(id)}"><small>🤝 Mit den anderen mithalten</small><strong>${esc(amount(current))}</strong><span>Heute ${esc(amount(current))}, morgen ${esc(amount(current+inc))}.</span></button><button type="button" class="arena-join-option" data-arena="join-individual" data-id="${esc(id)}"><small>🌱 In deinem eigenen Tempo</small><strong>${esc(amount(base))}</strong><span>Heute ${esc(amount(base))}, morgen ${esc(amount(base+inc))}. Deine persönliche Steigerung beginnt heute.</span></button><p>Beide Möglichkeiten sind gleichwertig.</p><div class="arena-join-cancel">${button("Jetzt nicht teilnehmen","close")}${openInvite(x)?button("Einladung ablehnen","decline",id,"secondary"):""}</div></div>`);return;
 }
 if(['withdraw','delete'].includes(a)&&!b.dataset.confirmed){b.dataset.confirmed='yes';b.textContent=a==='delete'?'Wirklich löschen?':'Wirklich austreten? Kein erneuter Beitritt.';return;}
 await run(async()=>{await store.send(a.startsWith('join-')?'join':a,id,a==='react'?{recipient:b.dataset.person,reaction:b.dataset.reaction,event_key:b.dataset.event}:a==='invite'?{person:b.dataset.person}:a==='delete'?{revision:x.challenge.revision}:a==='join-individual'?{start_mode:'individual'}:{});if(dialog.open){if(a==='delete')dialog.close();else details(id);}});
}
async function habitChange(e){
 const input=e.target.closest?.('[data-habit-today]');if(!input)return;
 const x=store.items().find(x=>x.challenge.id===input.dataset.habitToday);
 if(!x||!canHabitToday(x)||busy){input.checked=x?habitTodayChecked(x):false;return;}
 const checked=input.checked,asOf=date();busy=true;input.disabled=true;
 try{await store.send('record',x.challenge.id,{day:asOf,value:checked?1:0});notice='';}
 catch(error){notice=error.message||'Tages-Check konnte nicht gespeichert werden.';}
 finally{busy=false;render();const status=dialog.querySelector('#arenaDialogStatus');if(dialog.open&&status&&notice)status.textContent=notice;}
}
for(const root of [host,dialog,document.getElementById('arenaDashboard'),document.getElementById('arenaPersonal')]){root.addEventListener('click',action);root.addEventListener('change',habitChange);}
host.addEventListener('change',e=>{if(e.target.dataset.filter){filters[e.target.dataset.filter]=e.target.type==='checkbox'?e.target.checked:e.target.value;limit=20;render();}if(e.target.id==='arenaStatPeriod'){filters.period=e.target.value;render();}});
let timer;function schedule(){clearTimeout(timer);timer=setTimeout(()=>store.refresh(),300);}
window.addEventListener('online',schedule);window.addEventListener('focus',schedule);window.addEventListener('wrc:entries-loaded',schedule);window.addEventListener('wrc:identity',()=>{message=null;detailId=null;if(dialog.open)dialog.close();render();schedule();});window.addEventListener('storage',e=>{if(e.key==='wrcDevicePlayerV1'){message=null;detailId=null;detailPerspective=null;if(dialog.open)dialog.close();render();schedule();}});document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});setInterval(()=>{if(!document.hidden&&navigator.onLine)store.refresh();},30000);
window.WRCArena={refresh:schedule,renderPersonal:()=>renderPersonal(),items:()=>store.items(),snapshot:()=>store.snapshot};
if(window.WRCInsights)WRCInsights.register('arena',({options,result,inYear})=>(options.arena||[]).filter(f=>inYear(f.date)&&result.players.some(p=>p.name===f.player)));
window.WRCArena.facts=()=>insightFacts(store.snapshot,date());
window.WRCArena.archiveFacts=insightFacts;
let messageCheck=false;
async function considerMessage(){
 if(messageCheck||message||!identity()||!store.snapshot)return;
 const seen=(store.snapshot.history||[]).filter(h=>h.person===identity());if(seen.some(h=>Date.now()-Date.parse(h.shown_at)<7*86400000))return;messageCheck=true;
 try{const x=store.items().find(openInvite)||store.items().find(x=>mine(x)?.active&&mine(x)?.success&&mine(x)?.finishedOn&&day(date())-day(mine(x).finishedOn)<=2);
 if(!x)return;const invited=openInvite(x),eventDate=invited?x.challenge.created_at.slice(0,10):mine(x).finishedOn;
 const key=(invited?'invitation:':'success:')+x.challenge.id;if(seen.some(h=>h.event_key===key))return;
 const result=await store.send('remember',null,{event_key:key,category:invited?'invitation':'success',event_date:eventDate});
 if(result.claimed){message={key,text:invited?`Für dich liegt eine Einladung zu „${x.challenge.title}“ bereit. Schau rein, wenn du Lust hast.`:`„${x.challenge.title}“ geschafft! Das ist eine Geschichte für den Wurstrand.`};render();}
 }catch{/* No network, no new message. */}finally{messageCheck=false;}
}
window.WRCArena.claimLetter=async(player,eventKey,eventDate)=>{
 if(player!==identity())return false;
 try{return !!(await store.send('remember',null,{event_key:('letter:'+eventKey).slice(0,150),category:'letter',event_date:eventDate})).claimed;}catch{return false;}
};
render();store.refresh().then(considerMessage);
setInterval(()=>{if(!document.hidden)considerMessage();},120000);
