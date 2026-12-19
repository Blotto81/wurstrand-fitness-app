(() => {
const key="wrc-dart-fitness-v1", members=["Thorsten","Basti","Marian","Fabi"];
const fresh=()=>({id:crypto.randomUUID(),active:false,guests:false,events:[],games:{}});
let s;try{s=JSON.parse(localStorage.getItem(key))||fresh()}catch{s=fresh()}
s.games ||= {};
let latest=null, sealedGames=new Set();
function record(game,mode,throws,winners,meta={}){if(!game||!throws.length)return;s.games[game]={mode,throws,winners,...meta};save()}
function forget(game){delete s.games[game];save()}
function summarizeSession(games){
 const legal=new Set([25,50,...Array.from({length:20},(_,i)=>i+1).flatMap(n=>[n,n*2,n*3])]);
 const players=new Map(),modeCounts={301:0,501:0,Cricket:0};let duration=0,timed=0,started=null,darts=0,highest=null;
 const make=name=>({name,games:0,wins:0,places:{},darts:0,x01Darts:0,points:0,misses:0,triples:0,busts:0,visits:0,chances:0,finishes:0,over50:0,over75:0,over100:0,highestTurn:null,highestFinish:null});
 for(const [id,g] of Object.entries(games||{})){
  const mode=String(g.mode),x01=/^(301|501)$/.test(mode),kind=x01?mode:"Cricket";
  if(!Array.isArray(g.throws)||!g.throws.length)continue;
  modeCounts[kind]++;
  const start=Number(g.startedAt||id.split(":")[1]),end=Number(g.completedAt);
  if(Number.isFinite(start)&&start>0)started=started===null?start:Math.min(started,start);
  if(start>0&&end>=start&&Number.isFinite(end)){duration+=end-start;timed++;}
  const names=new Set([...g.throws.map(d=>d.player),...(g.places||[]).map(p=>p.name)]);
  darts+=g.throws.length;
  for(const name of names){
   if(!players.has(name))players.set(name,make(name));
   const p=players.get(name),rows=g.throws.filter(d=>d.player===name);
   p.games++;p.wins+=Number((g.winners||[]).includes(name));
   const place=g.places?.find(v=>v.name===name)?.place;
   if(Number.isInteger(place)&&place>0)p.places[place]=(p.places[place]||0)+1;
   p.darts+=rows.length;p.misses+=rows.filter(d=>d.isMiss||Number(d.baseValue)===0).length;p.triples+=rows.filter(d=>Number(d.multiplier)===3&&Number(d.baseValue)>0).length;
   if(!x01)continue;
   p.x01Darts+=rows.length;
   const visits=new Map();
   for(const d of rows){const t=Number(d.turnNumber);if(!visits.has(t))visits.set(t,[]);visits.get(t).push(d);}
   let rest=Number(mode);
   for(const [,visit] of [...visits].sort((a,b)=>a[0]-b[0])){
    const turnStart=rest;p.visits++;
    let bust=false;
    for(const d of visit.slice().sort((a,b)=>a.dartPosition-b.dartPosition)){
     if(legal.has(rest))p.chances++;
     const next=rest-Number(d.scoredValue||0);
     if(d.isBust||next<0){p.busts++;rest=turnStart;bust=true;break;}
     rest=next;
     if(rest===0){p.finishes++;p.highestFinish=Math.max(p.highestFinish??0,turnStart);break;}
    }
    if(bust)continue;
    const points=turnStart-rest;p.points+=points;p.highestTurn=Math.max(p.highestTurn??0,points);
    if(points>=50)p.over50++;if(points>=75)p.over75++;if(points>=100)p.over100++;
    if(highest===null||points>highest.value)highest={name,value:points};
   }
  }
 }
 return {version:1,startedAt:started,durationMs:duration,timedGames:timed,games:Object.values(modeCounts).reduce((a,b)=>a+b,0),modeCounts,darts,highest,players:[...players.values()].sort((a,b)=>b.wins-a.wins||a.name.localeCompare(b.name,"de"))};
}

function sessionCard(summary,events=[],selected=null){
 const a=summary.players.filter(p=>!selected||selected.has(p.name)),fmt=(n,d=0)=>n===null?"–":Number(n).toLocaleString("de-DE",{minimumFractionDigits:d,maximumFractionDigits:d}),avg=p=>p.x01Darts?3*p.points/p.x01Darts:null,rate=p=>p.chances?100*p.finishes/p.chances:null;
 const card="border:1px solid rgba(148,163,184,.23);border-radius:11px;padding:10px;min-width:0;background:rgba(100,116,139,.10)";
 const tile=(label,value)=>`<div style="${card}"><small>${label}</small><div style="font-size:clamp(20px,5vw,27px);font-weight:800">${value}</div></div>`;
 const duration=summary.timedGames?`${Math.floor(summary.durationMs/3600000)}h ${Math.floor(summary.durationMs/60000)%60}m${summary.timedGames<summary.games?"*":""}`:"–";
 const color={Thorsten:"#38bdf8",Basti:"#22c55e",Marian:"#f97316",Fabi:"#a78bfa"};
 const max=Math.max(1,...a.map(p=>p.wins));
 const top=(label,key,calc,format)=>{const eligible=a.filter(p=>calc(p)!==null).sort((p,q)=>calc(q)-calc(p));return eligible.length?`<div style="${card}"><small>${label}</small><br><b>${esc(eligible[0].name)} · ${format(calc(eligible[0]))}</b></div>`:"";};
 const tableRows=[["Partien",p=>p.games],["Siege",p=>p.wins],["Average",p=>avg(p),1],["50+",p=>p.x01Darts?p.over50:null],["75+",p=>p.x01Darts?p.over75:null],["100+",p=>p.x01Darts?p.over100:null],["Höchste Aufnahme",p=>p.highestTurn],["Höchstes Finish",p=>p.highestFinish],["Finishquote",p=>rate(p),1,"%"],["Fehlwürfe",p=>p.misses],["Überwerfen",p=>p.x01Darts?p.busts:null],["Triple",p=>p.triples]];
 const table=`<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px;min-width:${Math.max(230,110+a.length*57)}px"><thead><tr><th style="text-align:left">Statistik</th>${a.map(p=>`<th style="color:${color[p.name]||"#cbd5e1"};padding:6px">${esc(p.name)}</th>`).join("")}</tr></thead><tbody>${tableRows.map(([label,fn,d=0,suffix=""])=>`<tr style="border-top:1px solid rgba(148,163,184,.18)"><th style="text-align:left;padding:7px 3px">${label}</th>${a.map(p=>{const v=fn(p);return `<td style="text-align:center;padding:5px">${fmt(v,d)}${v===null?"":suffix}${label==="Finishquote"&&v!==null?`<br><small>${p.finishes}/${p.chances}</small>`:""}</td>`;}).join("")}</tr>`).join("")}</tbody></table></div>`;
 return `<div style="display:grid;gap:10px"><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px">${tile("Partien",fmt(summary.games))}${tile("Reine Spielzeit",duration)}${tile("Pfeile",fmt(summary.darts))}${tile("Höchste Aufnahme",summary.highest?fmt(summary.highest.value)+" · "+esc(summary.highest.name):"–")}</div><small>${Object.entries(summary.modeCounts).filter(([,n])=>n).map(([m,n])=>esc(m)+" · "+n).join(" | ")}${summary.timedGames<summary.games?" · Spielzeit teilweise nicht erfasst.":""}</small><strong>🏆 Siege des Abends</strong>${a.map(p=>`<div><div style="display:flex;justify-content:space-between"><b>${esc(p.name)}</b><b>${p.wins} / ${p.games}</b></div><div style="height:7px;background:#475569;border-radius:7px;margin:5px 0"><div style="height:100%;width:${100*p.wins/max}%;background:${color[p.name]||"#d4b66b"};border-radius:7px"></div></div></div>`).join("")}<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px">${top("📈 Bester Average","average",avg,n=>fmt(n,1))}${top("🎯 Beste Finishquote","finish",rate,n=>fmt(n,1)+"%")}${top("🔥 Meiste 75+","75",p=>p.x01Darts?p.over75:null,n=>fmt(n))}${top("🧊 Wenigste Fehlwürfe (Quote)","miss",p=>p.darts?-100*p.misses/p.darts:null,n=>fmt(-n,1)+"%")}</div><details><summary style="cursor:pointer;font-weight:700">📊 Alle Spielerwerte</summary><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:8px 0">${top("⚡ Triple-Jäger","triples",p=>p.darts?p.triples:null,n=>fmt(n)+"×")}${top("🏠 Board-Stammgast","darts",p=>p.darts?p.darts:null,n=>fmt(n)+" Pfeile")}${top("🔥 Meiste 50+","50",p=>p.x01Darts?p.over50:null,n=>fmt(n)+"×")}${top("💥 Meiste 100+","100",p=>p.x01Darts?p.over100:null,n=>fmt(n)+"×")}</div>${table}<small>Average, Aufnahmen, Überwerfen und Finish nur 301/501. Fehlwürfe und Triple für alle Modi. 50+/75+/100+ sind überlappende Schwellen.</small>${a.some(p=>Object.keys(p.places||{}).length)?`<h4>Platzierungen</h4>${a.map(p=>`<div>${esc(p.name)} · ${Object.entries(p.places||{}).map(([place,n])=>place+".: "+n+"×").join(" · ")||"–"}</div>`).join("")}`:""}</details>${events.length?`<details><summary style="cursor:pointer;font-weight:700">🦵 ${events.reduce((n,e)=>n+Number(e.count||0),0)} Kniebeugen</summary>${a.map(p=>`<div>${esc(p.name)} · ${events.filter(e=>e.to===p.name).reduce((n,e)=>n+Number(e.count||0),0)} erhalten · ${events.filter(e=>e.from===p.name).reduce((n,e)=>n+Number(e.count||0),0)} verteilt</div>`).join("")}</details>`:""}</div>`;
}

function archive(rows,selected){
 const all=rows.filter(r=>r.session_summary?.version===1&&Array.isArray(r.session_summary.players)&&r.session_summary.games>0);
 const visible=all.filter(r=>!selected||r.session_summary.players.some(p=>selected.has(p.name)));
 const date=r=>new Date(r.session_summary.startedAt||r.ended_at).toLocaleDateString("de-DE",{timeZone:"Europe/Berlin",day:"2-digit",month:"2-digit",year:"numeric"});
 const fmt=(n,d=1)=>n===null?"–":n.toLocaleString("de-DE",{minimumFractionDigits:d,maximumFractionDigits:d});
 const names=[...new Set(visible.flatMap(r=>r.session_summary.players.map(p=>p.name)))].filter(n=>!selected||selected.has(n));
 const comparison=names.map(name=>{
  const evenings=visible.map(r=>({r,p:r.session_summary.players.find(p=>p.name===name)})).filter(x=>x.p);
  const a=evenings.filter(x=>x.p.x01Darts).map(x=>({...x,average:x.p.points*3/x.p.x01Darts,rate:x.p.chances?100*x.p.finishes/x.p.chances:null}));
  const best=a.slice().sort((x,y)=>y.average-x.average)[0],bestFinish=a.filter(x=>x.rate!==null).sort((x,y)=>y.rate-x.rate)[0];
  const bestWins=evenings.slice().sort((x,y)=>y.p.wins-x.p.wins)[0];
  const max=Math.max(1,...a.slice(0,6).map(x=>x.average));
  return `<details style="border:1px solid rgba(148,163,184,.25);border-radius:10px;padding:10px;margin:7px 0"><summary style="cursor:pointer"><b>${esc(name)}</b> · ${evenings.length} Abende</summary><div style="margin-top:8px;display:grid;gap:7px">${best?`<small>🏆 Bester Average: <b>${fmt(best.average)}</b> · ${date(best.r)}</small>`:""}${bestFinish?`<small>🎯 Beste Finishquote: <b>${fmt(bestFinish.rate)}%</b> · ${date(bestFinish.r)} (${bestFinish.p.finishes}/${bestFinish.p.chances})</small>`:""}${bestWins?`<small>🥇 Meiste Siege: <b>${bestWins.p.wins}</b> · ${date(bestWins.r)}</small>`:""}<small>Letzte sechs Abende mit 301/501</small>${a.slice(0,6).reverse().map(x=>`<div><div style="display:flex;justify-content:space-between;gap:8px"><small>${date(x.r)}</small><b>${fmt(x.average)} Ø · ${x.rate===null?"–":fmt(x.rate)+"%"} Finish</b></div><div style="height:6px;background:#475569;border-radius:6px"><div style="height:100%;width:${x.average/max*100}%;background:#d4b66b;border-radius:6px"></div></div></div>`).join("")||"<small>Keine 301/501-Daten.</small>"}</div></details>`;
 }).join("");
 return `<section class="dart-visual-insights" style="padding:12px"><h4>Archiv der Dartabende</h4><small>Abgeschlossene, gespeicherte Abende</small>${visible.length?`<div style="margin:10px 0"><b>${visible.length} Abende</b> · ${visible.reduce((n,r)=>n+r.session_summary.games,0)} Partien insgesamt</div>${visible.map((r,i)=>`<details style="border:1px solid rgba(148,163,184,.25);border-radius:12px;padding:10px;margin:8px 0"><summary style="cursor:pointer"><b>${date(r)}</b> · ${r.session_summary.games} Partien<br><small>${esc(r.session_summary.players.map(p=>p.name).join(" · "))}</small></summary><div style="margin-top:12px">${sessionCard(r.session_summary,r.events||[],selected)}</div></details>`).join("")}<details class="dart-stat-disclosure" data-dart-detail="session-comparison"><summary>Persönliche Entwicklung je Spieler</summary>${comparison}</details>`:"<p>Noch keine gespeicherten Dartabende mit vollständiger Spielstatistik.</p>"}${rows.some(r=>!r.session_summary)?`<small>Ältere Kniebeugen-Sessions ohne gespeicherte Spielstatistik bleiben im Fitnessbereich erhalten.</small>`:""}</section>`;
}
const save=()=>localStorage.setItem(key,JSON.stringify(s));
const esc=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sum=(name,field)=>s.events.reduce((n,e)=>n+(e[field]===name?e.count:0),0);
function add({from,players,base,multiplier,total,previousTotal,closed=0,allClosed=false,cricket=false,mode,game,position}){
 if(!s.active||(!s.guests&&!members.includes(from)))return;
 let count=(multiplier===3&&base>=15&&base<=20||base===25&&multiplier===2)?5:0;
 count+=cricket? (closed===2?10:closed>0?5:0)+(allClosed?10:0) : previousTotal<75&&total>=75?5:0;
 if(!count)return;
 const recipients=players.filter(to=>to!==from&&(s.guests||members.includes(to)));
 for(const to of recipients)s.events.push({from,to,count,mode,game,position,at:new Date().toISOString()});
 if(recipients.length)latest={from,recipients,count,game,position,at:Date.now()};
 save();
}
function undo(game,position){if(latest?.game===game&&latest.position===position)latest=null;s.events=s.events.filter(e=>e.game!==game||e.position!==position);save()}
function badge(name){return s.active&&(s.guests||members.includes(name))?' <small style="font-size:.72em;white-space:nowrap;opacity:.85">🦵 '+sum(name,"to")+'</small>':""}
function controls(mount,render,canEnd){
 const bar=mount.querySelector(".dart-caller-gamebar")||mount.querySelector(".dart-caller-shell");if(!bar)return;
 const unfinished=Boolean(localStorage.getItem("wrc-dart-caller-game-v1")||localStorage.getItem("wrc-dart-cricket-game-v1"));
 canEnd=canEnd&&!unfinished;
 const div=document.createElement("div");div.style.cssText="display:flex;flex-wrap:wrap;gap:12px 18px;align-items:center;font-size:13px;padding:10px 0";
 div.innerHTML='<label style="display:inline-flex;align-items:center;gap:7px"><input role="switch" aria-label="Kniebeugen aktivieren" type="checkbox" data-kb '+(s.active?'checked':'')+'> 🦵 Kniebeugen</label><label style="display:inline-flex;align-items:center;gap:7px"><input role="switch" aria-label="Gäste einbeziehen" type="checkbox" data-guests '+(s.guests?'checked':'')+'> Gäste einbeziehen</label>'+((s.events.length||Object.keys(s.games).length)&&canEnd?'<button type="button" data-end-kb>🏁 Dartabend beenden · '+Object.keys(s.games).length+' Partien</button>':'');
 if(bar.matches(".dart-caller-shell"))bar.prepend(div);else bar.after(div);
 const end=div.querySelector("[data-end-kb]"),winner=mount.querySelector(".dart-caller-winner:not(.dart-caller-first-winner)");if(end&&winner){end.className="dart-caller-secondary";winner.append(end);}
 if(s.active&&latest&&Date.now()-latest.at<6500){const note=document.createElement("small");note.style.cssText="flex-basis:100%;color:#22c55e";note.textContent=latest.from+" verteilt: "+latest.recipients.map(n=>n+" +"+latest.count).join(" · ");div.append(note);setTimeout(()=>note.remove(),Math.max(0,6500-(Date.now()-latest.at)));}
 const style=document.createElement("style");style.textContent='input[data-kb],input[data-guests]{appearance:none;-webkit-appearance:none;width:42px!important;min-width:42px!important;max-width:42px!important;height:24px!important;min-height:24px!important;max-height:24px!important;padding:0!important;box-sizing:border-box!important;border:1px solid #64748b;border-radius:999px;background:#475569;position:relative;cursor:pointer;margin:0!important;flex:0 0 42px!important;display:inline-block!important;transition:background .15s}input[data-kb]:before,input[data-guests]:before{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .15s}input[data-kb]:checked,input[data-guests]:checked{background:#16a34a;border-color:#16a34a}input[data-kb]:checked:before,input[data-guests]:checked:before{transform:translateX(18px)}input[data-kb]:focus-visible,input[data-guests]:focus-visible{outline:2px solid #60a5fa;outline-offset:3px}';div.append(style);
 div.querySelector("[data-kb]").onchange=e=>{s.active=e.target.checked;save();render()};
 div.querySelector("[data-guests]").onchange=e=>{s.guests=e.target.checked;save();render()};
 end?.addEventListener("click",async()=>{
 const names=[...new Set(s.events.flatMap(e=>[e.from,e.to]))];

 const button=end;
 const summary=summarizeSession(s.games);
 const panel=document.createElement("section");panel.style.cssText="position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.8);display:grid;place-items:center;padding:16px";panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","true");panel.setAttribute("aria-label","Dartabend – Abschluss");
 const allNames=[...new Set([...names,...members])];
 const total=s.events.reduce((n,e)=>n+e.count,0);
 const leader=names.slice().sort((a,b)=>sum(b,"from")-sum(a,"from"))[0];
 panel.innerHTML='<div style="background:#18181b;color:#fff;border-radius:16px;padding:20px;box-sizing:border-box;width:min(100%,620px);max-height:85vh;overflow:auto"><h2>🎯 Dartabend – Abschluss</h2>'+sessionCard(summary,[])+((s.active||s.events.length)?'<p>🦵 '+total+' Kniebeugen insgesamt</p>'+allNames.map(n=>'<div style="padding:12px 0;border-bottom:1px solid #444"><strong>'+esc(n)+'</strong><div style="font-size:24px">🦵 '+sum(n,"to")+' erhalten</div><small>'+sum(n,"from")+' verteilt</small></div>').join("")+(leader?'<p>😈 Meiste verteilt: '+esc(leader)+' ('+sum(leader,"from")+')</p>':'')+'<p>Bitte Kniebeugen manuell eintragen. Erst beim Speichern wird der Zähler zurückgesetzt.</p>':'')+'<button class="dart-caller-primary" data-confirm-end>Speichern &amp; Dartabend beenden</button><button class="dart-caller-secondary" data-cancel-end>Zurück</button><p data-end-error role="alert"></p></div>';
 document.body.append(panel);
 panel.querySelector("[data-cancel-end]").onclick=()=>panel.remove();
 panel.querySelector("[data-confirm-end]").onclick=async()=>{
 const confirmButton=panel.querySelector("[data-confirm-end]");confirmButton.disabled=true;button.disabled=true;panel.querySelector("[data-cancel-end]").disabled=true;
 let error;try{({error}=await supabaseClient.from("dart_fitness_sessions").insert({id:s.id,events:s.events,session_summary:summary}));if(error?.code==="23505"){const existing=await supabaseClient.from("dart_fitness_sessions").select("session_summary,events").eq("id",s.id).single();const canonical=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==="object"&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);if(!existing.error&&canonical(existing.data?.session_summary)===canonical(summary)&&canonical(existing.data?.events)===canonical(s.events))error=null;}}catch(e){error=e;}
 if(error){panel.querySelector("[data-end-error]").textContent="Speichern fehlgeschlagen. Zähler bleibt erhalten.";confirmButton.disabled=false;button.disabled=false;panel.querySelector("[data-cancel-end]").disabled=false;return}
 sealedGames=new Set(Object.keys(s.games));latest=null;s=fresh();save();render();window.WRCLoadDartThrowStats?.();panel.querySelector("[data-confirm-end]").remove();panel.querySelector("[data-cancel-end]").disabled=false;panel.querySelector("[data-cancel-end]").textContent="Schließen";panel.querySelector("[data-end-error]").textContent="✓ Dartabend gespeichert";
 };
 });
}
function stats(rows,selected,period){
 let events=rows.flatMap(r=>(r.events||[]).map(e=>({...e,session:r.id})));
 if(period==="month"){const now=new Date();events=events.filter(e=>new Date(e.at).getMonth()===now.getMonth()&&new Date(e.at).getFullYear()===now.getFullYear())}
 if(period==="last")events=events.filter(e=>e.session===rows[0]?.id);
 if(selected)events=events.filter(e=>selected.has(e.from));
 const pairs=new Map(),given=new Map(),received=new Map(),sessions=new Map();
 for(const e of events){const k=JSON.stringify([e.from,e.to]);for(const [map,id] of [[pairs,k],[given,e.from],[received,e.to],[sessions,e.session]])map.set(id,(map.get(id)||0)+e.count)}
 const rank=m=>[...m].sort((a,b)=>b[1]-a[1]);const top=m=>rank(m)[0];
 return `<section class="dart-visual-insights dart-fitness-stats"><h4>Darts &amp; Kniebeugen</h4>${events.length?`<p class="dart-content-note">${selected?"Spielerfilter: verteilte Kniebeugen":"Alle erfassten Kniebeugen dieses Zeitraums"}</p><div class="dart-throw-summary dart-stat-pair"><article><span>Verteilte Kniebeugen</span><strong>${events.reduce((n,e)=>n+e.count,0)}</strong></article><article><span>Rekordabend</span><strong>${top(sessions)[1]}</strong><small>Kniebeugen</small></article><article><span>😈 Kniebeugen-Terrorist</span><strong>${esc(top(given)[0])}</strong><small>${top(given)[1]} verteilt</small></article><article><span>🦵 Leidensmaschine</span><strong>${esc(top(received)[0])}</strong><small>${top(received)[1]} erhalten</small></article></div><details class="dart-stat-disclosure" data-dart-detail="fitness-pairs"><summary>Wer hat wem Kniebeugen verteilt?</summary><div class="dart-fitness-pairs">${rank(pairs).map(([k,n])=>{const [a,b]=JSON.parse(k);return `<div><span>${esc(a)} → ${esc(b)}</span><strong>${n}</strong></div>`;}).join("")}</div></details>`:"<p>Keine abgeschlossenen Kniebeugen-Abende für diese Auswahl.</p>"}</section>`;
}
window.WRCDartFitness={add,undo,badge,controls,stats,record,forget,archive,isSealed:game=>sealedGames.has(game),gameGiven:(game,name)=>s.events.filter(e=>e.game===game&&e.from===name).reduce((n,e)=>n+e.count,0)};
})();