(function(){
"use strict";
const C=WRCHolidayCalendar,D=WRCHolidayData;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// Stable indices: append-only meanings, matching the database's 24 outcomes.
const figures=[
["Der Schlüssel","Neue Türen","Nicht jede Tür muss sofort aufgehen. Eine neue Möglichkeit kann ganz klein anfangen.","M35 42a18 18 0 1 1 36 0 18 18 0 0 1-15 18v48H42V93H30V81h12V60a18 18 0 0 1-7-18Zm18-8a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z"],
["Die Rakete","Mut zum Start","Nicht alles braucht einen perfekten Plan. Manchmal reicht ein guter erster Schritt.","M60 12Q88 36 77 76L92 98 72 92 60 112 48 92 28 98 43 76Q32 36 60 12ZM60 42a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z"],
["Der Anker","Halt finden","Auch in bewegten Zeiten darfst du wissen, wo dein sicherer Hafen ist.","M60 13a12 12 0 1 0 0 24 12 12 0 0 0 0-24Zm-5 24h10v45q22-4 30-23l-15 4 20-20 11 25-11-3Q93 109 60 115 27 109 20 65l-11 3 11-25 20 20-15-4q8 19 30 23Z"],
["Das Herz","Für dich und andere","Gönn dir dieselbe Freundlichkeit, die du den anderen schenkst.","M60 110Q8 75 13 43 18 17 42 21 55 23 60 38 65 23 78 21 102 17 107 43 112 75 60 110Z"],
["Der Stern","Dein eigener Glanz","Du musst nicht jeden Tag strahlen. Die kleinen guten Momente zählen genauso.","M60 10 73 43 109 45 81 67 90 103 60 82 30 103 39 67 11 45 47 43Z"],
["Der Berg","Schritt für Schritt","Der Gipfel läuft dir nicht weg. Freu dich auch über den Weg dorthin.","M8 106 45 35 59 58 79 15 112 106ZM64 45l15-30 14 30-14-10Z"],
["Die Welle","Im eigenen Rhythmus","Manche Tage tragen dich, manche nicht. Du darfst deinen Rhythmus finden.","M7 92Q26 26 61 39 84 47 77 69 102 62 113 83L113 103H7Z"],
["Die Wurst","Wurstiges Glück","Ein seltenes Zeichen für Humor, Zusammenhalt und die Fähigkeit, nicht alles zu ernst zu nehmen.","M23 29Q63 7 95 39L105 32 111 47 101 52Q121 87 85 105L75 116 65 104Q24 108 15 69L4 62 12 49 19 53Q16 38 23 29Z"],
["Der Baum","Wachsen lassen","Was du heute pflegst, kann morgen Wurzeln schlagen. Geduld ist auch Fortschritt.","M60 8 91 45H76l30 32H72v32H48V77H14l30-32H29Z"],
["Der Kompass","Dein Kurs","Du darfst die Richtung ändern, ohne das Ziel aus den Augen zu verlieren.","M60 8a52 52 0 1 1 0 104 52 52 0 0 1 0-104Zm0 10a42 42 0 1 0 0 84 42 42 0 0 0 0-84ZM86 33 70 70 34 87 50 50Z"],
["Die Schildkröte","Beständigkeit","Ein ruhiges Tempo kann dich erstaunlich weit bringen.","M19 48 8 42 3 54 15 65 8 84 25 86 33 75Q60 98 88 75l9 12 17-5-8-16 12-10-12-13-12 5Q83 20 60 20 34 20 19 48Z"],
["Der Mond","Zeit für Ruhe","Auch Pausen gehören zu einem guten Jahr. Nicht jede Nacht muss produktiv sein.","M81 10A52 52 0 1 0 109 91 48 48 0 0 1 81 10Z"],
["Die Krone","Kleine Siege","Feiere auch die Erfolge, die sonst niemand bemerkt.","M12 30 38 55 60 19 82 55 108 30 96 91H24ZM25 99H95V109H25Z"],
["Der Blitz","Frische Energie","Vielleicht überrascht dich ein Moment, in dem du mehr kannst, als du dachtest.","M66 6 22 70H53L45 115 100 48H68L83 6Z"],
["Der Fisch","Leichtigkeit","Finde Momente, in denen sich Bewegung und Alltag nicht wie Arbeit anfühlen.","M10 60Q45 13 86 49L110 28V92L86 71Q45 107 10 60ZM32 53a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z"],
["Die Brücke","Verbunden bleiben","Ein gutes Gespräch, ein gemeinsamer Weg: Manchmal ist das schon ein großer Gewinn.","M8 43H112V58H103V106H91V64Q60 38 29 64V106H17V58H8Z"],
["Der Pilz","Kleine Wunder","Achte auf die Überraschungen am Wegesrand, nicht nur auf die großen Ziele.","M7 60Q9 13 60 13 111 13 113 60H73L80 108H40L47 60Z"],
["Der Vogel","Neue Perspektiven","Ein Blick von oben zeigt manchmal, dass die Dinge gar nicht so festgefahren sind.","M9 29Q48 29 60 65 72 29 111 29 96 55 73 67L91 99 60 86 29 99 47 67Q24 55 9 29Z"],
["Das Hufeisen","Eine Portion Glück","Ein bisschen Glück ist willkommen. Den Rest darfst du ganz in Ruhe gestalten.","M17 14H40V53Q40 86 60 86 80 86 80 53V14H103V55Q103 110 60 110 17 110 17 55Z"],
["Die Kerze","Wärme","Halte die Momente fest, die dir Kraft geben, auch wenn sie unscheinbar sind.","M60 7Q86 39 60 48 34 39 60 7ZM38 53H82V109H38Z"],
["Das Segelboot","Rückenwind","Wenn der Wind sich dreht, musst du nicht gegen alles ankämpfen.","M57 9V76H17ZM64 25 101 76H64ZM8 84H112L91 110H29Z"],
["Der Fußabdruck","Deine Spuren","Jeder kleine Schritt ist Teil deiner Geschichte. Nicht jeder muss ein Rekord sein.","M46 45Q76 40 77 65 76 106 57 112 36 112 35 90 31 69 46 45ZM39 15a9 12 0 1 0 0 24 9 12 0 0 0 0-24ZM61 10a9 13 0 1 0 0 26 9 13 0 0 0 0-26ZM81 20a7 10 0 1 0 0 20 7 10 0 0 0 0-20Z"],
["Das Kleeblatt","Vier gewinnt","Vier Wurstrandler, vier eigene Wege. Zusammen wird daraus etwas Besonderes.","M60 49Q30 9 13 35 2 62 42 64 12 86 37 105 60 117 64 76 84 110 107 86 119 62 79 62 111 35 86 15 60 49ZM58 67 65 114 75 112 65 65Z"],
["Der Kreis","Ein neuer Anfang","Du musst nichts beweisen. Das neue Jahr ist eine Einladung, kein Vertrag.","M60 8a52 52 0 1 1 0 104 52 52 0 0 1 0-104Zm0 17a35 35 0 1 0 0 70 35 35 0 0 0 0-70Z"]
];
// All scene artwork is decorative; no storage or date logic depends on it.
const edition=y=>String(((Number(y)||2027)%3+3)%3);
function sky(){return '<div class="ny-sky" aria-hidden="true"><i class="ny-orbit"></i><i class="ny-orbit"></i><i class="ny-orbit"></i>'+Array.from({length:18},(_,i)=>'<i class="ny-star" style="--x:'+((i*37+11)%100)+'%;--y:'+((i*23+7)%91)+'%;--s:'+(i%4+2)+'px;--delay:'+(i%9*.23)+'s"></i>').join('')+'<i class="ny-firework ny-firework-a"></i><i class="ny-firework ny-firework-b"></i><i class="ny-firework ny-firework-c"></i></div>';}
function progress(duration){return '<div class="ny-timeline" aria-hidden="true" style="--duration:'+duration+'ms"><i></i></div>';}
function scene(){return '<div class="ny-ritual-stage">'+sky()+'<div class="ny-stage-halo" aria-hidden="true"></div><svg class="ny-ritual" viewBox="0 0 320 230" aria-hidden="true"><defs><linearGradient id="nyMetal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f8fcff"/><stop offset=".35" stop-color="#adb9cd"/><stop offset=".7" stop-color="#64748a"/><stop offset="1" stop-color="#f0f3f5"/></linearGradient><radialGradient id="nyWater"><stop stop-color="#76d4cb" stop-opacity=".85"/><stop offset="1" stop-color="#233d60"/></radialGradient><radialGradient id="nyGlow"><stop stop-color="#d8eaff" stop-opacity=".4"/><stop offset="1" stop-color="#c5daff" stop-opacity="0"/></radialGradient></defs><circle cx="160" cy="126" r="95" fill="url(#nyGlow)"/>'+Array.from({length:18},(_,i)=>'<circle class="ny-spark" cx="'+(23+(i*47)%274)+'" cy="'+(15+(i*29)%170)+'" r="'+(i%3===0?2:1)+'" style="--d:'+(i%6*.2)+'s" fill="#e8d8ae"/>').join("")+'<g class="ny-basin"><ellipse cx="160" cy="191" rx="115" ry="15" fill="#000" opacity=".3"/><path d="M47 148Q60 202 160 204 260 202 273 148" fill="#53637f" stroke="#adb9cb" stroke-width="2"/><ellipse cx="160" cy="148" rx="113" ry="35" fill="url(#nyWater)" stroke="#d4e5e9" stroke-width="2"/><ellipse class="ny-ripple" cx="160" cy="148" rx="38" ry="13" fill="none" stroke="#e9fcff" stroke-width="2"/></g><g class="ny-ladle"><path d="M23 28 125 76" stroke="#596b84" stroke-width="12" stroke-linecap="round"/><path d="M23 26 125 74" stroke="#d7dee6" stroke-width="5" stroke-linecap="round"/><ellipse cx="149" cy="86" rx="30" ry="16" fill="url(#nyMetal)" transform="rotate(24 149 86)"/><ellipse cx="149" cy="82" rx="23" ry="9" fill="#eef5fc" transform="rotate(24 149 82)"/></g><path class="ny-stream" d="M166 99Q176 121 160 145" fill="none" stroke="#ecf8ff" stroke-width="6" stroke-linecap="round"/><g class="ny-splash" fill="#b9ecec"><circle cx="134" cy="130" r="4"/><circle cx="183" cy="126" r="3"/><circle cx="159" cy="117" r="4"/></g></svg></div>';}
function medal(f,id='nySilver'){const path=figures[f][3];return '<div class="ny-medallion" aria-hidden="true"><svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#faffff"/><stop offset=".27" stop-color="#a8bdd1"/><stop offset=".52" stop-color="#edf6fb"/><stop offset=".8" stop-color="#8393ab"/><stop offset="1" stop-color="#e7edf5"/></linearGradient></defs><path d="'+path+'" fill="url(#'+id+')" stroke="#d9e8ef" stroke-width="1" fill-rule="evenodd"/></svg></div>';}
function figureView(f,y){const [name,theme,meaning]=figures[f];return '<div class="ny-reveal">'+sky()+'<small>DEIN ZEICHEN FÜR '+y+'</small><div class="ny-reveal-art">'+medal(f)+'<i aria-hidden="true"></i></div><h2>'+esc(name)+'</h2><strong>'+esc(theme)+'</strong><p>'+esc(meaning)+'</p><small>Ein spielerischer Blick nach vorne. Keine Punkte, keine Pflicht.</small><button type="button" data-ny-close>Mitnehmen ins neue Jahr</button></div>';}
const localPreview = ['localhost','127.0.0.1'].includes(location.hostname) && D.preview;
const person=()=>localPreview?(C.previewPlayer||'Thorsten'):(typeof wrcDevicePlayer==='function'?wrcDevicePlayer():'');
const get=k=>{try{return localStorage.getItem(k);}catch{return null;}};
const set=(k,v)=>localStorage.setItem(k,v);
const prefix=localPreview?'wrcFuturePreview:':'wrcFuture:';
const name=(p,y)=>prefix+p+':'+y;
const meta=(p,y)=>name(p,y)+':receipt';
const hex=b=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join('');
const unhex=s=>Uint8Array.from(s.match(/../g)||[],v=>parseInt(v,16));
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const code=(raw,y)=>'WRC-'+y+'-'+raw;
let clock=null,clockAt=0,clockJob=null,dialog,epoch=0,busy=false,expiryTimer,animationTimer,finishAnimation;
let unlocked=null,activePerson='',activeDate='',stamp='',writingDraft=null;
function context(day=clock?.today||''){
 const y=Number(day.slice(0,4)),md=day.slice(5);
 return {day,y,writing:day>='2026-12-31'&&(md==='12-31'||md==='01-01'),target:y+(md==='12-31'?1:0),phase:y>=2027?(md==='07-01'?'mid':md==='12-30'||md==='12-31'?'end':md==='07-02'?'collect':null):null};
}
function acceptClock(data,started=performance.now()){
 if(!data?.today||!data.server_now||!data.valid_until)throw Error('Die Serverzeit konnte nicht bestätigt werden.');
 clock=data;clockAt=performance.now();
 clearTimeout(expiryTimer);
 const remaining=Math.max(0,Date.parse(data.valid_until)-Date.parse(data.server_now)-(performance.now()-started));
 expiryTimer=setTimeout(()=>{lock();clock=null;render(true);sync();},Math.min(remaining,2147483647));
}
async function sync(){
 if(clockJob)return clockJob;
 clockJob=(async()=>{try{
  const start=performance.now();
  if(localPreview){const day=D.today();acceptClock({today:day,server_now:day+'T12:00:00Z',valid_until:day+'T23:00:00Z'},start);}
  else{const r=await supabaseClient.rpc('wrc_newyear_clock');if(r.error)throw r.error;acceptClock(r.data,start);}
  if(activeDate&&activeDate!==clock.today)lock();activeDate=clock.today;render(true);
 }catch{clock=null;lock();render(true);}finally{clockJob=null;}})();return clockJob;
}
async function rpc(method,payload){const r=await supabaseClient.rpc(method,payload);if(r.error)throw Error('Nicht bestätigt. Bitte Verbindung prüfen und erneut versuchen.');return r.data;}
async function cryptoInfo(raw){
 if(!/^[a-f0-9]{64}$/.test(raw)||!crypto?.subtle)throw Error('Bitte einen gültigen privaten Code verwenden.');
 const bytes=unhex(raw);return {id:hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))),key:await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt'])};
}
async function encrypt(raw,y,text){const info=await cryptoInfo(raw),iv=crypto.getRandomValues(new Uint8Array(12));return {p_id:info.id,p_year:y,p_iv:b64(iv),p_ciphertext:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(String(y))},info.key,new TextEncoder().encode(text)))};}
async function decrypt(raw,y,data){const info=await cryptoInfo(raw);return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(data.iv),additionalData:new TextEncoder().encode(String(y))},info.key,unb64(data.ciphertext)));}
async function letter(y,raw,payload){
 const info=await cryptoInfo(raw),args=payload||{p_id:info.id,p_year:y},started=performance.now();let data;
 if(localPreview){const k=prefix+'envelope:'+info.id+':'+y;
  if(payload&&!get(k))set(k,JSON.stringify(payload));const saved=JSON.parse(get(k)||'null'),c=context(D.today());
  const readable=c.y===y&&['mid','end'].includes(c.phase);
  data={...clock,exists:!!saved,readable,ciphertext:readable?saved?.p_ciphertext:null,iv:readable?saved?.p_iv:null};
 }else data=await rpc('wrc_future_letter',args);
 acceptClock(data,started);return data;
}
function close(){epoch++;busy=false;clearTimeout(animationTimer);finishAnimation?.();finishAnimation=null;if(dialog?.open)dialog.close();dialog?.replaceChildren();}
function lock(){close();unlocked=null;writingDraft=null;}
function open(title,html){
 if(!dialog){dialog=document.createElement('dialog');dialog.className='wrc-ny-dialog';document.body.append(dialog);dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.addEventListener('click',e=>{if(e.target.closest('[data-ny-close]'))close();});}
 const wasOpen=dialog.open,c=context();
 dialog.dataset.edition=edition(c.writing?c.target:c.y);
 dialog.dataset.scene=html.includes('ny-oracle')?'ritual':html.includes('ny-reveal')?'reveal':html.includes('ny-postal')?'postal':html.includes('ny-letter')?'letter':'simple';
 dialog.setAttribute('aria-labelledby','nyDialogTitle');dialog.innerHTML='<header><span id="nyDialogTitle" tabindex="-1">'+esc(title)+'</span><button type="button" data-ny-close aria-label="Schließen">×</button></header><div class="ny-body">'+html+'<p class="ny-status" role="status" aria-live="polite"></p></div>';
 if(!wasOpen)dialog.showModal();
 dialog.scrollTop=0;dialog.querySelector('#nyDialogTitle').focus({preventScroll:true});
}
function status(s){const n=dialog?.querySelector('.ny-status');if(n)n.textContent=s;}
const valid=(ticket,p)=>ticket===epoch&&person()===p;
function recoveryCardText(raw,y){
 return ['WRC · PRIVATE WIEDERHERSTELLUNGSKARTE','Zukunftsbrief für '+y,'','DEIN CODE (vollständig kopieren):',code(raw,y),'','Dein Brief ist am 1. Juli sowie am 30. und 31. Dezember '+y+' lesbar.','Öffne in der WRC „Privaten Zukunftsbrief wiederherstellen“, wähle '+y+' und füge den vollständigen Code ein.','','Bitte nur privat aufbewahren. Nicht teilen! Wer den Code besitzt, kann deinen Brief an den Lesetagen öffnen und auch löschen.','Ohne diesen Code ist dein Brief nicht wiederherstellbar.','Diese Datei enthält deinen Code, nicht deinen Brieftext.'].join('\r\n');
}
function downloadRecoveryCard(raw,y){
 let url,link;
 try{
  url=URL.createObjectURL(new Blob([recoveryCardText(raw,y)],{type:'text/plain;charset=utf-8'}));
  link=document.createElement('a');link.href=url;link.download='WRC-Zukunftsbrief-'+y+'-Wiederherstellung.txt';link.hidden=true;
  document.body.append(link);link.click();
  status('Download angestoßen. Bitte prüfe deine Downloads und bewahre die Datei privat auf.');
 }catch{status('Download nicht möglich. Bitte kopiere den Code und sichere ihn privat.');}
 finally{link?.remove();if(url)setTimeout(()=>URL.revokeObjectURL(url),30000);}
}
function recovery(raw,y,expanded=true){return '<details class="ny-recovery"'+(expanded?' open':'')+'><summary>Privaten Code sichern</summary><p>Speichere deine Wiederherstellungskarte oder kopiere den Code. Ohne ihn ist der Brief nicht wiederherstellbar. Wer den Code besitzt, kann deinen Brief öffnen und löschen. Bitte nicht teilen.</p><input readonly aria-label="Wiederherstellungscode" value="'+code(raw,y)+'"><div class="ny-recovery-actions"><button type="button" id="nyDownload">Wiederherstellungskarte herunterladen</button><button type="button" id="nyCopy">Code kopieren</button></div></details>';}
function bindCopy(raw,y){const download=dialog.querySelector('#nyDownload');if(download)download.onclick=()=>downloadRecoveryCard(raw,y);const b=dialog.querySelector('#nyCopy');if(b)b.onclick=async()=>{try{await navigator.clipboard.writeText(code(raw,y));status('Code kopiert. Bitte privat aufbewahren.');}catch{dialog.querySelector('.ny-recovery input')?.select();status('Bitte den markierten Code kopieren.');}};}
function postman(){return '<div class="ny-postman" aria-hidden="true"><img src="wursti-wave.png" alt=""><svg class="ny-cap" viewBox="0 0 100 50"><path d="M8 31Q5 0 50 4 91 2 94 31Z" fill="#294d64" stroke="#e9c98f" stroke-width="2"/><path d="M11 30H94Q77 50 29 38Z" fill="#162c42"/><rect x="41" y="13" width="19" height="12" rx="2" fill="#f1d29a"/><path d="m42 14 9 6 8-6" fill="none" stroke="#294d64"/></svg><span class="ny-strap"></span><span class="ny-bag"><i></i></span></div>';}
function mailbox(){return '<div class="ny-mailbox" aria-hidden="true"><span class="ny-box-roof"></span><span class="ny-box-slot"></span><span class="ny-box-flap"></span><span class="ny-box-flag"></span><b>WRC</b><span class="ny-box-leg"></span></div>';}
function postalScene(kind){return '<div class="ny-postal ny-'+kind+'" aria-hidden="true">'+sky()+'<div class="ny-postal-horizon"></div><div class="ny-floor"></div>'+mailbox()+postman()+'<div class="ny-moving-letter"><span></span></div><div class="ny-folding-paper"><i></i><i></i><i></i></div></div>';}
async function animate(kind,p,y){
 const ticket=epoch;if(matchMedia('(prefers-reduced-motion: reduce)').matches)return valid(ticket,p);
 const duration=kind==='pickup'?8500:6500;
 open('Wurstis Briefpost · '+y,postalScene(kind)+'<p class="ny-animation-caption">'+({pickup:'Wursti nimmt deinen Brief mit.',deliver:'Post von deinem früheren Ich.',collect:'Ich passe weiter auf deinen Brief auf. Bis Dezember!',unfold:'Deine Worte kommen zurück.'}[kind])+'</p>'+progress(duration)+'<button id="nySkip" class="ny-skip" type="button">Animation überspringen</button>');
 await new Promise(resolve=>{finishAnimation=resolve;dialog.querySelector('#nySkip').onclick=resolve;animationTimer=setTimeout(resolve,duration);});
 clearTimeout(animationTimer);finishAnimation=null;return valid(ticket,p);
}
async function oracle(p,y,draw=false){
 if(localPreview){
  const k=prefix+'oracle:'+p+':'+y;let f=get(k);
  if(f===null&&draw){
   const last=new Map();
   for(let year=2027;year<y;year++){
    const saved=get(prefix+'oracle:'+p+':'+year);
    if(saved!==null&&Number.isInteger(Number(saved))&&figures[Number(saved)])last.set(Number(saved),year);
   }
   const used=new Set(C.members.map(other=>get(prefix+'oracle:'+other+':'+y)).filter(v=>v!==null).map(Number));
   const candidates=figures.map((_,i)=>({i,year:last.get(i)??-Infinity}));
   const oldest=Math.min(...candidates.map(c=>c.year));
   let pool=candidates.filter(c=>c.year===oldest);
   const freshForGroup=pool.filter(c=>!used.has(c.i));if(freshForGroup.length)pool=freshForGroup;
   f=String(pool[crypto.getRandomValues(new Uint32Array(1))[0]%pool.length].i);set(k,f);
  }
  return f===null?null:Number(f);
 }
 const data=await rpc('wrc_oracle',{p_player:p,p_year:y,p_draw:draw});acceptClock(data);return data.figure;
}
async function showOracle(p,y){
 const ticket=++epoch;open('WRC · Silvester-Orakel','<div class="ny-oracle"><small>MIT WURSTI & BERTHA</small><h2>Ein Blick ins neue Jahr.</h2><p>Eine Figur. Eine Botschaft. Ein Moment nur für dich.</p>'+scene()+'<button id="nyDraw" type="button" disabled>Orakel wird vorbereitet …</button></div>');
 try{const f=await oracle(p,y);if(!valid(ticket,p))return;if(f!==null){open('WRC · Silvester-Orakel',figureView(f,y));return;}
 const b=dialog.querySelector('#nyDraw');b.disabled=false;b.textContent='Jetzt gießen';b.onclick=async()=>{
  if(busy)return;busy=true;b.disabled=true;b.textContent='Wird gegossen …';
  try{const result=await oracle(p,y,true);if(!valid(ticket,p))return;if(!Number.isInteger(result)||!figures[result])throw Error('Keine Figur bestätigt.');
   const wrap=dialog.querySelector('.ny-oracle');wrap.querySelector('.ny-ritual-stage').insertAdjacentHTML('beforeend','<div class="ny-forming" aria-hidden="true">'+medal(result,'nySilverForming')+'</div>');b.insertAdjacentHTML('beforebegin',progress(5200));wrap.classList.add('pour');b.classList.add('ny-skip');b.textContent='Enthüllung überspringen';b.disabled=false;
   await new Promise(resolve=>{finishAnimation=resolve;b.onclick=resolve;animationTimer=setTimeout(resolve,matchMedia('(prefers-reduced-motion: reduce)').matches?0:5200);});clearTimeout(animationTimer);finishAnimation=null;
   if(valid(ticket,p))open('WRC · Silvester-Orakel',figureView(result,y));
  }catch(e){if(valid(ticket,p)){status(e.message);b.disabled=false;b.textContent='Bitte erneut öffnen';b.onclick=()=>showOracle(p,y);}}finally{busy=false;}
 };}catch(e){if(valid(ticket,p))status(e.message);}
}
function sealed(p,y,raw){
 open('Brief für '+y,'<div class="ny-letter">'+postalScene('rest')+'<h2>Dein Brief ist unterwegs in die Zukunft.</h2><p>Wursti bringt ihn am 1. Juli und am 30. Dezember '+y+' zurück.</p>'+recovery(raw,y)+'<button id="nyDelete" class="ny-link" type="button">Meinen Brief löschen</button><button type="button" data-ny-close>Bis bald, Zukunfts-Ich</button></div>');bindCopy(raw,y);bindDelete(p,y,raw);
}
function bindDelete(p,y,raw){dialog.querySelector('#nyDelete').onclick=()=>{
 const ticket=++epoch;open('Brief bewusst löschen','<div class="ny-letter"><h2>Brief für '+y+' löschen?</h2><p>Dieser Brief wird endgültig entfernt. Andere Jahresbriefe bleiben erhalten.</p><button id="nyConfirmDelete" type="button">Diesen Brief endgültig löschen</button><button type="button" data-ny-close>Abbrechen</button></div>');
 dialog.querySelector('#nyConfirmDelete').onclick=async()=>{if(busy)return;busy=true;try{const info=await cryptoInfo(raw);if(localPreview)localStorage.removeItem(prefix+'envelope:'+info.id+':'+y);else await rpc('wrc_future_letter_delete',{p_id:info.id,p_year:y});if(!valid(ticket,p))return;localStorage.removeItem(meta(p,y));localStorage.removeItem(name(p,y)+':draft');unlocked=null;open('Brief gelöscht','<p>Dein Brief für '+y+' wurde gelöscht.</p><button data-ny-close>Schließen</button>');render(true);}catch(e){status(e.message);}finally{busy=false;}};
 };}
async function writeLetter(p,y,raw=null,draft=''){
 if(!raw&&(get(meta(p,y))||get(name(p,y)+':draft')||get(name(p,y))))return restore(p,y,true);
 raw=raw||hex(crypto.getRandomValues(new Uint8Array(32)));unlocked={p,y,raw};const ticket=++epoch;
 open('Brief für '+y,'<div class="ny-letter"><h2>Ein Brief an dich selbst.</h2><p>Schreib dir selbst ein paar Gedanken für das kommende Jahr auf – Wünsche, Hoffnungen, Ziele oder einfach Dinge, die dir wichtig sind.</p>'+'<div class="ny-security">'+recovery(raw,y)+'<label class="ny-code-check"><input id="nyCodeSaved" type="checkbox"> Ich habe meinen privaten Code gesichert.</label></div><div class="ny-writing-paper"><label for="nyText">Deine Worte für '+y+'</label><textarea id="nyText" maxlength="1800" rows="7" placeholder="Liebes Zukunfts-Ich …">'+esc(draft)+'</textarea><small id="nyCount">'+draft.length+' / 1.800 Zeichen · freiwillig · keine Punkte</small></div><button id="nySeal" type="button" disabled>Brief versiegeln</button><button id="nyRestore" class="ny-link" type="button">Vorhandenen Brief wiederherstellen</button></div>');
 bindCopy(raw,y);const t=dialog.querySelector('#nyText'),b=dialog.querySelector('#nySeal'),check=dialog.querySelector('#nyCodeSaved');
 writingDraft={p,y,raw};let revision=0,pendingPayload=null,pendingText='';
 const saveDraft=async()=>{const v=t.value,version=++revision;const payload=await encrypt(raw,y,v);if(version===revision&&valid(ticket,p))set(name(p,y)+':draft',JSON.stringify(payload));};
 t.oninput=()=>{b.disabled=!t.value.trim()||!check.checked;dialog.querySelector('#nyCount').textContent=t.value.length+' / 1.800 Zeichen · freiwillig · keine Punkte';saveDraft().catch(()=>status('Entwurf kann auf diesem Gerät nicht gesichert werden. Bitte lasse die Ansicht geöffnet.'));};check.onchange=()=>{b.disabled=!t.value.trim()||!check.checked;};
 dialog.querySelector('#nyRestore').onclick=()=>restore(p,y,true);
 b.onclick=async()=>{if(busy||!check.checked||!t.value.trim())return;busy=true;b.disabled=true;b.textContent='Brief wird versiegelt …';t.readOnly=true;
  try{if(!pendingPayload||pendingText!==t.value){pendingText=t.value;pendingPayload=await encrypt(raw,y,t.value);}const payload=pendingPayload;set(name(p,y)+':draft',JSON.stringify(payload));const r=await letter(y,raw,payload);if(r?.exists&&r.matches===false)throw Error('Ein früherer Brief wurde bereits gespeichert und nicht überschrieben. Öffne ihn mit deinem Code.');if(!r?.exists)throw Error('Speicherung nicht bestätigt.');if(!valid(ticket,p))return;
   set(meta(p,y),'1');localStorage.removeItem(name(p,y)+':draft');writingDraft=null;t.value='';await animate('pickup',p,y);if(valid(ticket,p))sealed(p,y,raw);render(true);
  }catch(e){if(valid(ticket,p)){status(e.message+' Dein Entwurf bleibt erhalten.');b.disabled=false;b.textContent='Brief versiegeln';t.readOnly=false;}}finally{busy=false;}
 };
}
function restore(p,y,writing=false){
 const ticket=++epoch;open('Brief für '+y+' entsperren','<div class="ny-letter"><h2>Dein privater Schlüssel</h2><p>Ein Spielerwechsel öffnet keine Briefe. Gib deinen privat gesicherten Code für '+y+' ein.</p><label for="nyCode">Wiederherstellungscode</label><input id="nyCode" autocomplete="off" spellcheck="false" placeholder="WRC-'+y+'-…"><button type="button" id="nyRecover">Brief entsperren</button></div>');
 dialog.querySelector('#nyRecover').onclick=async()=>{if(busy)return;const m=dialog.querySelector('#nyCode').value.trim().match(/^WRC-(\d{4})-([0-9a-f]{64})$/i);if(!m||Number(m[1])!==y){status('Bitte den vollständigen Code für '+y+' eingeben.');return;}busy=true;
 try{const raw=m[2].toLowerCase(),r=await letter(y,raw);if(!valid(ticket,p))return;unlocked={p,y,raw};
  if(!r.exists)localStorage.removeItem(meta(p,y));if(r.exists){set(meta(p,y),'1');if(r.readable)await readLetter(p,y,raw);else sealed(p,y,raw);}
  else if(writing){const saved=JSON.parse(get(name(p,y)+':draft')||'null');if(!saved)throw Error('Kein gespeicherter Brief oder Entwurf zu diesem Code gefunden.');const text=await decrypt(raw,y,{ciphertext:saved.p_ciphertext,iv:saved.p_iv});if(valid(ticket,p))writeLetter(p,y,raw,text);}
  else throw Error('Zu diesem Code wurde kein Brief gefunden.');render(true);
 }catch(e){if(valid(ticket,p))status(e.message);}finally{busy=false;}};
}
async function readLetter(p,y,raw=unlocked?.p===p&&unlocked?.y===y?unlocked.raw:null){
 if(!raw)return restore(p,y);const ticket=++epoch;
 open('Post von deinem früheren Ich','<p>Wursti prüft deinen Umschlag …</p>');
 try{let r=await letter(y,raw);if(!valid(ticket,p))return;if(!r.exists||!r.readable||!r.ciphertext)throw Error('Dein Brief ist versiegelt. Lesetage: 1. Juli sowie 30. und 31. Dezember.');
 const phase=context().phase,key=name(p,y)+':animation:'+phase;
 if(!get(key)){set(key,'1');await animate('deliver',p,y);if(!valid(ticket,p))return;}
 open('Post von deinem früheren Ich','<div class="ny-letter"><h2>'+ (phase==='end'?'Das waren deine Wünsche für dieses Jahr.':'Post von deinem früheren Ich.')+'</h2><button class="ny-mailbox-button" id="nyRead" aria-label="Briefkasten öffnen und Brief für '+y+' lesen">'+mailbox()+'<span>Brief für '+y+' öffnen</span></button></div>');
 dialog.querySelector('#nyRead').onclick=async()=>{if(busy)return;busy=true;try{
  // Recheck the server immediately before decrypting, also after the animation.
  await animate('unfold',p,y);if(!valid(ticket,p))return;r=await letter(y,raw);if(!r.readable||!r.ciphertext)throw Error('Der Lesetag ist vorbei. Wursti bewahrt deinen Brief weiter auf.');
  const text=await decrypt(raw,y,r);if(!valid(ticket,p)||document.hidden)return;
  open('Dein Brief für '+y,'<div class="ny-letter"><small>DEINE WORTE FÜR '+y+'</small><div class="ny-paper">'+esc(text)+'</div><p>Dieser Moment gehört dir.</p>'+recovery(raw,y,false)+'<button id="nyDelete" class="ny-link" type="button">Meinen Brief löschen</button><button type="button" data-ny-close>Brief schließen</button></div>');bindCopy(raw,y);bindDelete(p,y,raw);
 }catch(e){if(valid(ticket,p)){open('Dein Brief ist versiegelt','<p>'+esc(e.message)+'</p><button data-ny-close>Schließen</button>');}}finally{busy=false;}};
 }catch(e){if(valid(ticket,p))status(e.message);}
}
function render(force=false){
 const parent=document.getElementById('dashboard');if(!parent)return;let host=document.getElementById('wrcNewYearMoment');const p=person(),c=context(),has=!!get(meta(p,c.y));
 if(activePerson&&activePerson!==p)lock();activePerson=p;
 const relevant=C.members.includes(p)&&clock&&(c.writing||c.phase&&has);
 const sig=[p,c.day,has,!!get(meta(p,c.target)),relevant].join('|');if(sig===stamp&&(!relevant||host))return;stamp=sig;
 if(!relevant){host?.remove();return;}
 if(!host){host=document.createElement('section');host.id='wrcNewYearMoment';host.className='ny-card';const holiday=document.getElementById('wrcHolidayEvent');if(holiday)holiday.after(host);else parent.prepend(host);}
 host.dataset.edition=edition(c.writing?c.target:c.y);
 host.innerHTML=(c.writing?'<div class="ny-hero">'+sky()+'<div class="ny-topline">WRC · JAHRESWECHSEL</div><h2>Auf uns vier.<span>'+c.target+'</span></h2></div><button class="ny-entry" data-ny="oracle"><span aria-hidden="true">✧</span><span><strong>Das WRC-Orakel</strong><small>Dein Zeichen für '+c.target+'</small></span><b>›</b></button><button class="ny-entry" data-ny="write"><span aria-hidden="true">✉</span><span><strong>'+(get(meta(p,c.target))?'Dein versiegelter Brief':'Brief ans zukünftige Ich')+'</strong><small>Für '+c.target+'</small></span><b>›</b></button>':'')+(c.phase&&has?'<button class="ny-entry" data-ny="'+(c.phase==='collect'?'collect':'read')+'"><span class="ny-mailbox-mini">'+mailbox()+'</span><span><strong>'+(c.phase==='collect'?'Wursti holt deinen Brief ab':'Post von deinem früheren Ich')+'</strong><small>Dein Brief für '+c.y+'</small></span><b>›</b></button>':'');
 const eventKey=name(p,c.y)+':animation:'+c.phase;
 if(c.phase&&has&&!get(eventKey)&&!document.hidden){
  set(eventKey,'1');const delivery=document.createElement('div');delivery.className='ny-dashboard-delivery';
  delivery.innerHTML=postalScene(c.phase==='collect'?'collect':'deliver')+'<p>'+(c.phase==='collect'?'Ich passe weiter auf deinen Brief auf. Bis Dezember!':'Post von deinem früheren Ich.')+'</p><button class="ny-link" type="button">Animation überspringen</button>';
  host.prepend(delivery);const stop=()=>delivery.remove();delivery.querySelector('button').onclick=stop;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)stop();else setTimeout(stop,6500);
 }
 host.querySelectorAll('[data-ny]').forEach(b=>b.onclick=async()=>{if(person()!==p)return;await sync();if(person()!==p||context().day!==c.day)return;
  if(b.dataset.ny==='oracle')showOracle(p,c.target);else if(b.dataset.ny==='write')writeLetter(p,c.target);else if(b.dataset.ny==='read')readLetter(p,c.y);else{
   const ticket=++epoch,k=name(p,c.y)+':animation:collect';if(!get(k)){set(k,'1');await animate('collect',p,c.y);}if(valid(ticket,p))open('Bis Dezember!','<p>Ich passe weiter auf deinen Brief auf. Bis Dezember!</p><button data-ny-close>Schließen</button>');}
 });
}
// Recovery stays reachable on a new device without showing an empty mailbox.
function recoveryAccess(){const panel=document.getElementById('datenschutz')||document.getElementById('settings')||document.getElementById('spieler');if(!panel||document.getElementById('nyRecoveryAccess'))return;const b=document.createElement('button');b.id='nyRecoveryAccess';b.className='ny-recovery-access';b.textContent='Privaten Zukunftsbrief wiederherstellen';b.onclick=async()=>{await sync();const p=person();if(!C.members.includes(p)||!clock)return;open('Privaten Zukunftsbrief wiederherstellen','<label for="nyYear">Jahr deines Briefes</label><input id="nyYear" type="number" min="2027" max="'+(context().y+1)+'" value="'+Math.max(2027,context().y)+'"><button id="nyYearGo">Code eingeben</button>');dialog.querySelector('#nyYearGo').onclick=()=>{const y=Number(dialog.querySelector('#nyYear').value);if(Number.isInteger(y)&&y>=2027&&y<=context().y+1)restore(p,y,context().writing&&y===context().target);};};panel.append(b);}
window.WRCNewYear=Object.freeze({render,context});
document.addEventListener('DOMContentLoaded',()=>{recoveryAccess();sync();});
window.addEventListener('wrc:identity',()=>{lock();render(true);});
window.addEventListener('storage',e=>{if(e.key==='wrcDevicePlayerV1'){lock();render(true);}});
window.addEventListener('pagehide',lock);
document.addEventListener('visibilitychange',()=>{if(document.hidden)lock();else sync();});
window.addEventListener('pageshow',()=>sync());window.addEventListener('online',sync);
setInterval(()=>{if(!document.hidden){if(activePerson!==person())lock();if(!clock||performance.now()-clockAt>(dialog?.open||context().writing||context().phase?60000:900000))sync();}},1000);
})();