(function(root){
 'use strict';
 const C=WRCSpringCore,D=WRCSpringData,A=WRCSpringArt,H=WRCHolidayCalendar;
 let current=null,person=null,scheduled=false,dialog=null,showTimer=null,showOrigin=null,loading=false;
 const pending=new Set(),autoplay=new Set(),waitingShows=new Set(),presentedShows=new Set();
 const isEaster=()=>current?.type==='easter'&&current.year>=C.FIRST_YEAR;
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 function selected(year){return C.shuffle(WRCSpringLocations,year*97+241).slice(0,8);}
 // Finite, decorative festival artwork; no egg positions or ownership data.
 function art(kind){
  return '<div class="ws-art ws-art-'+kind+'" aria-hidden="true"><i class="ws-orbit"></i><i class="ws-loop"></i><i class="ws-ray"></i>'+Array.from({length:18},(_,i)=>'<i class="ws-art-speck" style="--x:'+((i*37+7)%96)+'%;--y:'+((i*31+4)%93)+'%;--r:'+(i*47)+'deg;--delay:'+(i%7*.07)+'s"></i>').join('')+'</div>';
 }
 function burst(){return '<div class="ws-confetti" aria-hidden="true">'+Array.from({length:24},(_,i)=>'<i style="--x:'+((i*37+3)%100)+'%;--rot:'+(i*71)+'deg;--delay:'+(i%8*.045)+'s"></i>').join('')+'</div>';}
 function notify(message,medal=null){
  let n=document.getElementById('wrcSpringNotice');if(!n){n=document.createElement('div');n.id='wrcSpringNotice';n.dataset.wrcSpring='notice';n.setAttribute('role','status');document.body.append(n);}
  clearTimeout(n.hideTimer);n.className='ws-notice'+(medal?' ws-found-notice':'');
  if(medal){
   const {egg,own,total}=medal;
   n.innerHTML=art('easter')+'<div class="ws-found-medal" aria-hidden="true">'+A.egg(egg)+'</div><div><strong>'+(total===8?'Alle acht gefunden!':own===2?'Deine Eiersuche ist komplett!':'Ein Osterei gefunden!')+'</strong><b>+1 WRC-Punkt gespeichert</b><span>'+own+' von 2 eigenen Eiern · '+total+' von 8 im Team</span></div>'+burst();
  }else n.textContent=message;
  n.hideTimer=setTimeout(()=>n.remove(),medal?5200:6500);
 }
 function placeEggs(){
  const active=isEaster();const chosen=active?selected(current.year):[];
  document.querySelectorAll('[data-wrc-spring="egg"]').forEach(n=>{if(!active||n.dataset.year!==String(current.year))n.remove();});
  if(!active)return;
  const found=D.records(current.year);chosen.forEach((place,egg)=>{
   const id='wrcSpringEgg'+egg;let mount=document.getElementById(id);const target=document.querySelector(place.selector);
   if(!target)return;
   const collected=found.some(r=>r.player===person&&r.egg_id===egg);
   if(collected){mount?.remove();return;}
   if(!mount){mount=document.createElement('div');mount.id=id;mount.dataset.wrcSpring='egg';mount.dataset.year=current.year;mount.className='ws-egg-pocket ws-pocket-'+place.variant;
    const button=document.createElement('button');button.type='button';button.className='ws-hidden-egg';button.setAttribute('aria-label','Osterei untersuchen');button.innerHTML=A.egg(egg);button.addEventListener('click',e=>{e.stopPropagation();find(egg,button);});mount.append(button);
    // Keep a dedicated touch-safe pocket outside normal controls, also after rerenders.
    const cards=target.querySelectorAll(':scope > .card, :scope > details, :scope > section');const anchor=cards.length?cards[Math.min(place.variant,cards.length-1)]:target;anchor.append(mount);
   }
   mount.querySelector('button').disabled=pending.has(egg)||!C.members.includes(person);
  });
 }
 async function find(egg,button){
  if(!isEaster()||pending.has(egg))return;
  const p=person,year=current.year;
  if(C.eggOwner(year,egg)!==p){notify('Finger weg! Das gehört nicht dir. Bertha beobachtet dich! 👀');return;}
  pending.add(egg);button.disabled=true;
  try{await D.claim(p,egg);if(person===p&&isEaster()&&current.year===year){button.classList.add('ws-egg-found');const confirmed=D.records(year);notify('',{egg,own:confirmed.filter(r=>r.player===p).length,total:confirmed.length});await new Promise(r=>setTimeout(r,reduced()?0:550));}root.renderAll?.();root.WRCHolidays?.render();}
  catch(e){notify(e.message);}finally{pending.delete(egg);placeEggs();}
 }
 function decorate(){
  const active=current?.type==='carnival';const costumes=active?C.costumes(current.year):[];
  document.querySelectorAll('[data-wrc-spring="costume"]').forEach(n=>{if(!active||n.dataset.year!==String(current.year)){n.parentElement?.classList.remove('ws-costumed');n.parentElement?.removeAttribute('data-costume-title');n.remove();}});
  if(!active)return;
  document.querySelectorAll('.player-profile-avatar').forEach(host=>{
   if(host.querySelector('[data-wrc-spring="costume"]'))return;
   const img=host.querySelector('img');const c=costumes.find(c=>typeof playerProfiles!=='undefined'&&img?.getAttribute('src')===playerProfiles[c.player]?.image);if(!c)return;
   const layer=document.createElement('span');layer.dataset.wrcSpring='costume';layer.dataset.year=current.year;layer.className='ws-profile-costume';layer.innerHTML=A.costume(c);host.classList.add('ws-costumed');host.append(layer);host.setAttribute('data-costume-title',c.title);
  });
 }
 function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;placeEggs();decorate();});}
 function sync(event,p){const changed=current?.type!==event?.type||current?.year!==event?.year||person!==p;current=event;person=p;if(changed){if(dialog)closeShow();document.getElementById('wrcSpringNotice')?.remove();}schedule();}
 function render(host,event,p){
  if(event.type==='easter'&&event.year>=C.FIRST_YEAR){
   const found=D.records(event.year),own=found.filter(r=>r.player===p).length,signature=['easter',event.year,p,found.map(r=>r.egg_id).sort().join(','),D.ready].join('|');
   if(host.dataset.wsRender===signature&&host.querySelector('.ws-festival-intro'))return true;
   host.dataset.wsRender=signature;host.className='wh-card ws-easter';host.dataset.edition=String(event.year%3);host.setAttribute('aria-label','Die große WRC-Eiersuche');
   host.innerHTML='<div class="ws-festival-intro ws-easter-intro">'+art('easter')+'<div class="ws-event-heading">'+A.hosts()+'<div><span class="wh-eyebrow">OSTERN · '+event.year+'</span><h2>Die große WRC-Eiersuche!</h2><p>Wursti hat versteckt. Bertha hat nachgezählt. Jetzt seid ihr dran.</p></div></div></div><div class="ws-own-progress"><div><strong>'+(own===2?'Du hast beide!':'Deine Eiersuche')+'</strong><small>Jedes eigene Ei bringt +1 WRC-Punkt.</small></div><div class="ws-own-eggs" role="img" aria-label="'+own+' von 2 eigenen Eiern gefunden">'+Array.from({length:2},(_,i)=>'<span class="'+(i<own?'is-found':'')+'">'+A.egg(i)+'</span>').join('')+'</div></div><div class="ws-team-board"><strong class="ws-team-total">Gemeinsam gefunden: '+found.length+' von 8 Eiern</strong><div class="ws-egg-progress" role="img" aria-label="'+found.length+' von 8 Eiern gefunden">'+Array.from({length:8},(_,i)=>'<span class="'+(i<found.length?'is-found':'')+'">'+A.egg(i)+'</span>').join('')+'</div><div class="ws-player-totals">'+C.members.map(name=>{const n=found.filter(r=>r.player===name).length;return '<div class="'+(n===2?'ws-player-complete':'')+'"><strong>'+name+'</strong><span>'+n+' / 2 Eier</span><b>'+(n?'+'+n:'0')+' Punkte</b></div>';}).join('')+'</div>'+(found.length===8?'<p class="ws-complete">Acht Eier, vier Wurstrandler. Mission gemeinsam erfüllt!</p>':'')+'</div><p class="wh-note">Bis Ostermontag, 23:59 Uhr · deutsche Ortszeit. '+(D.ready?'Nur deine zwei eigenen Eier zählen. Die Verstecke bleiben geheim.':'Verbindung wird geprüft. Neue Funde werden erst nach Bestätigung gutgeschrieben.')+'</p>'+(D.preview?'<p class="wh-preview-label">Lokale Vorschau · keine echten Punkte</p>':'');return true;
  }
  if(event.type!=='carnival')return false;
  const costumes=C.costumes(event.year),signature=['carnival',event.year,p].join('|');
  if(host.dataset.wsRender!==signature||!host.querySelector('.ws-festival-intro')){
   host.dataset.wsRender=signature;host.className='wh-card ws-carnival';host.dataset.edition=String(event.year%3);host.setAttribute('aria-label','Der große WRC-Kostümball');
   host.innerHTML='<div class="ws-festival-intro ws-carnival-intro">'+art('carnival')+'<div class="ws-event-heading">'+A.hosts()+'<div><span class="wh-eyebrow">ROSENMONTAG · '+event.year+'</span><h2>WRC – Vier Narren, null Würde!</h2><p>Der rote Teppich ist ausgerollt. Wursti eröffnet die große Verwandlung.</p></div></div><button type="button" class="wh-button" data-spring-replay>Vorhang auf! Kostümball ansehen</button></div><details class="ws-cast-details"><summary>Die vier Narren im Überblick</summary><div class="ws-cast">'+costumes.map(c=>'<article>'+A.portrait(c)+'<h3>'+A.esc(c.title)+'</h3><p>'+A.esc(c.detail)+'</p></article>').join('')+'</div></details><p class="wh-note">Nur heute verkleidet. Keine Punkte, keine Aufgaben.</p>'+(D.preview?'<p class="wh-preview-label">Lokale Vorschau</p>':'');
   host.querySelector('[data-spring-replay]').addEventListener('click',()=>openShow(event.year));
  }
  maybeAutoplay(event,p);return true;
 }
 function occupied(){return document.hidden||[...document.querySelectorAll('dialog[open],[aria-modal="true"],.wrc-post-overlay.is-visible,.bigpop.show')].some(n=>n.getClientRects().length);}
 async function maybeAutoplay(event,p){const key=event.year+':'+p;if(occupied())return;if(waitingShows.has(key)){if(person===p&&current?.type==='carnival'&&current.year===event.year){waitingShows.delete(key);openShow(event.year);}return;}if(autoplay.has(key))return;autoplay.add(key);try{if(await D.firstCarnival(p)){if(presentedShows.has(key))return;waitingShows.add(key);if(person===p&&current?.type==='carnival'&&current.year===event.year&&!occupied()){waitingShows.delete(key);openShow(event.year);}}}catch{autoplay.delete(key);}}
 function closeShow(){if(showTimer){clearTimeout(showTimer);showTimer=null;}if(dialog){const d=dialog;dialog=null;if(d.open)d.close();d.remove();}if(showOrigin?.isConnected)showOrigin.focus();showOrigin=null;}
 function openShow(year){
  if(current?.type!=='carnival'||current.year!==year||!C.members.includes(person))return;
  if(!dialog&&occupied())return;const key=year+':'+person;presentedShows.add(key);waitingShows.delete(key);closeShow();showOrigin=document.activeElement;
  const cast=C.costumes(year);dialog=document.createElement('dialog');const d=dialog;dialog.className='ws-show';dialog.dataset.edition=String(year%3);dialog.dataset.wrcSpring='show';dialog.setAttribute('aria-labelledby','wsShowTitle');
  dialog.innerHTML='<div class="ws-show-top"><span>WRC · ROSENMONTAG '+year+'</span><button type="button" class="wh-button" data-show-close aria-label="Kostümball schließen">×</button></div><h2 id="wsShowTitle">Vier Narren, null Würde!</h2><div class="ws-stage" aria-live="polite"></div><div class="ws-show-foot"><div class="ws-show-progress"><span class="ws-show-step"></span><div class="ws-chapters" aria-hidden="true">'+Array.from({length:6},()=>'<i></i>').join('')+'</div></div><div class="ws-show-controls"><button type="button" class="wh-button ws-secondary" data-show-pause>Pause</button><button type="button" class="wh-button" data-show-next>Nächster Auftritt</button><button type="button" class="wh-button ws-secondary" data-show-skip>Animation überspringen</button></div></div>';
  document.body.append(dialog);dialog.querySelector('[data-show-close]').onclick=closeShow;dialog.addEventListener('cancel',e=>{e.preventDefault();closeShow();});dialog.addEventListener('close',()=>{if(dialog===d)closeShow();});
  let step=-1,paused=false;const stage=dialog.querySelector('.ws-stage'),label=dialog.querySelector('.ws-show-step'),pause=dialog.querySelector('[data-show-pause]'),next=dialog.querySelector('[data-show-next]'),skip=dialog.querySelector('[data-show-skip]');
  function chapter(index){d.querySelectorAll('.ws-chapters i').forEach((el,i)=>el.classList.toggle('is-lit',i<=index));}
  function stop(){clearTimeout(showTimer);showTimer=null;}
  const finish=()=>{if(dialog!==d)return;stop();step=4;chapter(5);stage.innerHTML=art('carnival')+'<div class="ws-curtain-open ws-final-cast">'+cast.map(c=>'<article>'+A.portrait(c)+'<h3>'+A.esc(c.title)+'</h3></article>').join('')+'</div>'+burst()+'<p class="ws-finale-line">Vier Auftritte. Ein Wurstrand. Helau!</p>';label.textContent='Alle vier auf der Bühne';skip.hidden=true;pause.hidden=true;next.textContent='Helau!';next.onclick=closeShow;};
  function scheduleNext(){stop();if(!paused&&step<4)showTimer=setTimeout(advance,step<0?3000:4300);}
  function advance(){if(dialog!==d)return;stop();step++;if(step>=4){finish();return;}const c=cast[step];chapter(step+1);stage.innerHTML=art('carnival')+'<div class="ws-curtain-open ws-solo" style="--costume:'+c.color+'"><div class="ws-spotlight" aria-hidden="true"></div><div class="ws-act-name">'+A.esc(c.player)+'</div>'+A.portrait(c)+'<h3>'+A.esc(c.title)+'</h3><p>'+A.esc(c.detail)+'</p></div>'+burst();label.textContent='Auftritt '+(step+1)+' von 4';next.textContent=step===3?'Zum Finale':'Nächster Auftritt';scheduleNext();}
  skip.onclick=finish;next.onclick=advance;pause.onclick=()=>{paused=!paused;pause.textContent=paused?'Abspielen':'Pause';pause.setAttribute('aria-pressed',String(paused));if(paused)stop();else scheduleNext();};
  stage.innerHTML=art('carnival')+'<div class="ws-show-opening">'+A.hosts()+'<strong>Vorhang auf!</strong><p>„Die Bühne ist frei!“ – Wursti<br>„Leider auch die Kostümwahl.“ – Bertha</p></div>';label.textContent='Der Vorhang hebt sich …';chapter(0);dialog.showModal();dialog.querySelector('[data-show-close]').focus();
  if(reduced())finish();else scheduleNext();
 }
 async function refresh(){if(loading||document.hidden)return;const event=H.resolve(WRCHolidayData.today());if(!event||!['easter','carnival'].includes(event.type))return;loading=true;try{if(event.type==='easter'){await D.load();root.renderAll?.();}root.WRCHolidays?.render();}finally{loading=false;}}
 document.addEventListener('DOMContentLoaded',()=>{
  new MutationObserver(records=>{if(!current||!['easter','carnival'].includes(current.type))return;if(records.some(r=>!r.target.closest?.('[data-wrc-spring],#wrcHolidayEvent')&&[...r.addedNodes].some(n=>n.nodeType===1&&!n.dataset?.wrcSpring)))schedule();}).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)closeShow();else refresh();});window.addEventListener('focus',refresh);window.addEventListener('storage',e=>{if(e.key==='wrcEasterPreview_v2'||e.key==='wrcEasterReceipts_v2')refresh();});setInterval(refresh,15000);
 });
 root.WRCSpringUI=Object.freeze({sync,render,selected,placeEggs,decorate,openShow,closeShow});
})(window);
