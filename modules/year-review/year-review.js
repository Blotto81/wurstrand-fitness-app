(function(){
  'use strict';
  let dialog,library,announcement,scenes=[],index=0,revealed=false,sound=false,audio=null,nodes=[],frame=0,lastFocus,overflow='',token=0,loaded=false,noticeTimer;
  let currentYear=new Date().getFullYear(),accessEpoch=0,accessPlayer='',releasedYears=[];
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const format=(v,d=0)=>Number(v||0).toLocaleString('de-DE',{maximumFractionDigits:d});
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  function season(){if(['localhost','127.0.0.1'].includes(location.hostname)&&window.WRC_WRAPPED_FIXTURE)return {year:window.WRC_WRAPPED_FIXTURE.snapshot.year,active:true};const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const value=t=>Number(parts.find(p=>p.type===t).value);return {year:value('year'),active:WRCWrappedData.inSeason(value('year'))};}
  function expire(){accessEpoch++;releasedYears=[];mount(false);if(library?.open)library.close();if(announcement?.open)announcement.close();if(dialog?.open)close();}
  function selected(){try{const p=typeof wrcDevicePlayer==='function'&&people.includes(wrcDevicePlayer())?wrcDevicePlayer():localStorage.getItem('wrcPostLastPlayer');if(people.includes(p))return p;}catch{}return document.getElementById('person')?.value||people[0];}
  function stopSound(){for(const node of nodes){try{node.stop();}catch{}}nodes=[];}
  function cue(kind){if(!sound||!audio)return;stopSound();const now=audio.currentTime;const tones=kind==='award'?[220,330,440,660]:kind==='finale'?[262,330,392,523]:[330,440];tones.forEach((frequency,i)=>{const oscillator=audio.createOscillator(),gain=audio.createGain();oscillator.type='triangle';oscillator.frequency.value=frequency;gain.gain.setValueAtTime(0,now+i*.085);gain.gain.linearRampToValueAtTime(.035,now+i*.085+.025);gain.gain.exponentialRampToValueAtTime(.001,now+i*.085+.25);oscillator.connect(gain).connect(audio.destination);oscillator.start(now+i*.085);oscillator.stop(now+i*.085+.26);nodes.push(oscillator);});}
  async function toggleSound(){const requestToken=token;if(sound){sound=false;stopSound();}else{try{const Context=window.AudioContext||window.webkitAudioContext;if(!Context)throw Error();audio??=new Context();await audio.resume();if(!dialog?.open||requestToken!==token)return;sound=true;}catch{sound=false;dialog.querySelector('[data-wr-status]').textContent='Ton ist auf diesem Gerät nicht verfügbar. Die Show läuft vollständig ohne Ton.';}}const b=dialog.querySelector('[data-wr-sound]');b.textContent=sound?'Ton an':'Ton aus';b.setAttribute('aria-pressed',String(sound));}
  function portrait(name){const src=typeof playerProfiles==='undefined'?null:playerProfiles[name]?.image;return src?`<img class="wr-portrait" src="${esc(src)}" alt="WRC-Spielerkarte von ${esc(name)}">`:`<span class="wr-initial" aria-hidden="true">${esc(name.slice(0,2))}</span>`;}
  function confetti(){if(reduced())return;const stage=dialog.querySelector('.wr-stage');const burst=document.createElement('div');burst.className='wr-confetti';burst.setAttribute('aria-hidden','true');burst.innerHTML=Array.from({length:22},(_,i)=>`<i style="--x:${i*37%100}%;--delay:${i%6*40}ms;--spin:${i*39}deg"></i>`).join('');stage.append(burst);}
  // A decorative festival layer only: no statistics, extra labels or motion controls.
  function festivalArt(){return '<div class="wr-festival-art" aria-hidden="true"><i class="wr-festival-loop"></i><i class="wr-festival-ribbon"></i><i class="wr-festival-dot"></i><i class="wr-festival-twinkle"></i><i class="wr-festival-twinkle wr-festival-twinkle-small"></i></div>';}
  function render(){
    cancelAnimationFrame(frame);stopSound();const s=scenes[index];revealed=!s.reveal;
    dialog.dataset.theme=s.theme;dialog.dataset.kind=s.kind;dialog.dataset.edition=String(s.edition||currentYear);dialog.dataset.palette=String((s.edition||currentYear)%3);
    const tiles=s.tiles?`<div class="wr-tiles">${s.tiles.map(([v,label])=>`<div><strong>${esc(v)}</strong><span>${esc(label)}</span></div>`).join('')}</div>`:'';
    const number=s.value!==undefined&&s.value!==null?`<div class="wr-number"><strong data-wr-value>${format(s.value,s.decimals||0)}</strong><span>${esc(s.unit)}</span></div>`:'';
    const names=s.names?`<div class="wr-cast">${s.names.map(name=>`<figure>${portrait(name)}<figcaption>${esc(name)}</figcaption></figure>`).join('')}</div>`:'';
    const hero=s.hero?`<figure class="wr-editorial-hero">${portrait(s.hero)}</figure>`:'';
    const ring=s.ring?(()=>{const fraction=s.ring.max>0?Math.max(0,Math.min(1,s.ring.value/s.ring.max)):0;return `<div class="wr-ring-block"><div class="wr-ring" style="--wr-fraction:${(fraction*100).toFixed(3)}%" role="img" aria-label="${esc(s.ring.center+' · '+s.ring.label)}"><strong>${esc(s.ring.center)}</strong></div><div class="wr-ring-label">${esc(s.ring.label)}</div></div>`;})():'';
    const chart=s.chart?(()=>{const max=Math.max(1,...s.chart.items.map(x=>Math.max(0,x.value)));return `<div class="wr-chart"><div class="wr-chart-unit">${esc(s.chart.unit)}</div><ol aria-label="Monatliche Aktivitätspunkte">${s.chart.items.map(x=>`<li class="${x.highlight?'wr-chart-best':''}"><span>${esc(x.label)}</span><div class="wr-chart-track" aria-hidden="true"><i style="--wr-bar:${(Math.max(0,x.value)/max*100).toFixed(3)}%"></i></div><b>${format(x.value,1)}</b></li>`).join('')}</ol></div>`;})():'';
    const records=s.records?`<div class="wr-record-grid">${s.records.map(x=>`<div class="wr-record-tile" data-metric="${esc(x.metric)}"><small>${esc(x.date)}</small><strong>${esc(x.value)}</strong><span>${esc(x.label)}</span></div>`).join('')}</div>`:'';
    const dart=s.dart?`<div class="wr-dart-score"><div class="wr-dart-target"><strong>${format(s.dart.score)}</strong><small>BESTE AUFNAHME</small></div><div class="wr-dart-details"><span>${esc(s.dart.subtitle)}</span><div class="wr-dart-throws" aria-label="Punkte der drei Darts">${s.dart.values.map((v,i)=>`<div><small>Dart ${i+1}</small><b>${format(v)}</b></div>`).join('')}</div></div></div>`:'';
    const strengths=s.strengths?`<div class="wr-strengths">${s.strengths.map(x=>`<figure>${portrait(x.name)}<figcaption><b>${esc(x.name)}</b>${x.value?`<strong>${esc(x.value)}</strong>`:''}<span>${esc(x.label)}</span>${x.detail?`<small>${esc(x.detail)}</small>`:''}</figcaption></figure>`).join('')}</div>`:'';
    let content;
    if(s.reveal){
      const teaser=s.reveal==='stat'?`${number}<h2 id="wrSceneTitle" tabindex="-1">Wer steckt dahinter?</h2>`:s.reveal==='envelope'?`<div class="wr-envelope" aria-hidden="true">WRC<br><small>STRENG FEIERLICH</small></div><h2 id="wrSceneTitle" tabindex="-1">Eine Würdigung.<br>Nur für einen von euch.</h2>`:`<span class="wr-award-mark" aria-hidden="true">✦</span><h2 id="wrSceneTitle" tabindex="-1">${esc(s.title)}</h2>`;
      content=`<div class="wr-teaser">${teaser}<button class="wr-reveal" type="button" data-wr-reveal>Jetzt enthüllen <span aria-hidden="true">↗</span></button></div><div class="wr-revealed" hidden>${portrait(s.name)}<h2 class="wr-winner">${esc(s.name)}</h2><h3>${esc(s.title)}</h3>${number}<p>${esc(s.text)}</p></div>`;
    }else {
      const title=`<h2 id="wrSceneTitle" tabindex="-1">${esc(s.title).replaceAll('\n','<br>')}</h2>`;
      const description=s.text?`<p>${esc(s.text)}</p>`:'';
      const patches=s.patches?`<div class="wr-patches">${s.patches.map(p=>`<div><span aria-hidden="true">✦</span><strong>${esc(p.name)}</strong><small>${esc(p.date)}</small></div>`).join('')}</div>`:'';
      if(s.kind==='portrait')content=`<div class="wr-editorial-cover"><div>${title}${description}</div>${hero}</div>`;
      else if(s.kind==='together')content=title+`<div class="wr-together-layout">${ring}<div class="wr-together-details">${names}${tiles}</div></div>`+description;
      else content=`${s.kind==='intro'?'<div class="wr-orbit" aria-hidden="true">WRC<span>WRAPPED</span></div>':''}${title}${number}${ring}${chart}${records}${dart}${strengths}${tiles}${patches}${names}${hero}${description}${s.signature?`<div class="wr-signature">${esc(s.signature)}</div>`:''}`;
    }
    if(s.collectible){
      content=`<div class="wr-teaser"><div class="wr-foil-pack" aria-hidden="true"><small>WRC · ${esc(s.edition)}</small><b>LEGENDEN<br>EDITION.</b><span>✦</span></div><h2 id="wrSceneTitle" tabindex="-1">Deine Sammelkarte</h2><button class="wr-reveal" data-wr-reveal type="button">Pack öffnen ↗</button></div><div class="wr-revealed" hidden><button type="button" class="wr-collectible" aria-label="Sammelkarte umdrehen" aria-pressed="false"><span class="wr-card-front">${portrait(s.name)}<strong class="wr-winner">${esc(s.name)}</strong><span>${esc(s.title)}</span><small>WRC · ${esc(s.edition)} · ✦</small></span><span class="wr-card-back" hidden><strong>${esc(s.title)}</strong>${number}<span>${esc(s.text)}</span><small>WRC · ${esc(s.edition)}</small></span></button><p>Tippe auf die Karte, um sie umzudrehen.</p></div>`;
    }
    const chapterRail='<div class="wr-chapter-rail" aria-hidden="true">'+scenes.map((_,i)=>'<i class="'+(i<index?'done':i===index?'current':'')+'"></i>').join('')+'</div>';
    const stage=dialog.querySelector('.wr-stage');stage.innerHTML=`<article class="wr-scene">${dialog.dataset.skin==='4'?festivalArt():''}<span class="wr-eyebrow">${esc(s.eyebrow)}</span>${content}${chapterRail}</article>`;stage.scrollTop=0;
    const collectible=stage.querySelector('.wr-collectible');if(collectible)collectible.addEventListener('click',()=>{const flipped=collectible.getAttribute('aria-pressed')==='true';collectible.setAttribute('aria-pressed',String(!flipped));collectible.querySelector('.wr-card-front').hidden=!flipped;collectible.querySelector('.wr-card-back').hidden=flipped;});
    dialog.querySelector('[data-wr-count]').textContent=`${index+1} / ${scenes.length}`;
    const progress=dialog.querySelector('progress');progress.max=scenes.length;progress.value=index+1;progress.setAttribute('aria-valuetext',`Szene ${index+1} von ${scenes.length}`);
    dialog.querySelector('[data-wr-prev]').disabled=index===0;
    dialog.querySelector('[data-wr-next]').textContent=index===scenes.length-1?'Zurück zur WRC ✓':s.reveal?'Enthüllen →':'Weiter →';
    dialog.querySelector('[data-wr-restart]').hidden=index!==scenes.length-1;
    stage.querySelector('#wrSceneTitle').focus({preventScroll:true});
    if(!s.reveal)animateNumber(s);
    if(s.kind==='finale'){confetti();cue('finale');}
  }
  function animateNumber(s){const el=dialog.querySelector('.wr-scene [data-wr-value]');if(!el||reduced())return;const began=performance.now(),target=s.value;function tick(now){if(!dialog?.open)return;const p=Math.min(1,(now-began)/1800);el.textContent=format(target*(1-Math.pow(1-p,3)),s.decimals||0);if(p<1)frame=requestAnimationFrame(tick);}frame=requestAnimationFrame(tick);}
  function reveal(){if(revealed)return;revealed=true;const stage=dialog.querySelector('.wr-stage');stage.querySelector('.wr-teaser').hidden=true;stage.querySelector('.wr-revealed').hidden=false;const winner=stage.querySelector('.wr-winner');winner.id='wrSceneTitle';stage.querySelector('.wr-teaser h2')?.removeAttribute('id');winner.tabIndex=-1;winner.focus({preventScroll:true});dialog.querySelector('[data-wr-next]').textContent='Weiter →';stage.scrollTop=0;confetti();cue('award');}
  function next(){if(!revealed){reveal();return;}if(index===scenes.length-1){close();return;}index++;render();}
  function prev(){if(index){index--;render();}}
  function close(){token++;cancelAnimationFrame(frame);stopSound();sound=false;if(audio){audio.close().catch(()=>{});audio=null;}if(dialog?.open)dialog.close();document.body.style.overflow=overflow;if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});}
  function ensure(){if(dialog)return;dialog=document.createElement('dialog');dialog.className='wr-dialog';dialog.setAttribute('aria-labelledby','wrShowTitle');dialog.innerHTML=`<header class="wr-top"><span id="wrShowTitle"></span><div><button type="button" data-wr-sound aria-pressed="false">Ton aus</button><button type="button" data-wr-close aria-label="Wrapped schließen">×</button></div></header><progress aria-label="Fortschritt der Show" max="1" value="0"></progress><div class="wr-stage"></div><footer class="wr-bottom"><div class="wr-nav"><button type="button" data-wr-prev aria-label="Vorherige Szene">←</button><span data-wr-count aria-live="polite"></span><button type="button" data-wr-next>Weiter →</button></div><button type="button" data-wr-restart hidden>Noch einmal erleben ↻</button><small class="wr-dateline"></small><span data-wr-status role="status"></span></footer>`;document.body.append(dialog);
    dialog.querySelector('[data-wr-close]').addEventListener('click',close);dialog.querySelector('[data-wr-sound]').addEventListener('click',toggleSound);dialog.querySelector('[data-wr-prev]').addEventListener('click',prev);dialog.querySelector('[data-wr-next]').addEventListener('click',next);dialog.querySelector('[data-wr-restart]').addEventListener('click',()=>{stopSound();sound=false;dialog.querySelector('[data-wr-sound]').textContent='Ton aus';dialog.querySelector('[data-wr-sound]').setAttribute('aria-pressed','false');index=0;render();});dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.addEventListener('click',e=>{if(e.target.closest('[data-wr-reveal]'))reveal();});
    dialog.addEventListener('keydown',e=>{if(e.target.closest('input,select,textarea'))return;if(e.key==='ArrowRight'){e.preventDefault();next();}if(e.key==='ArrowLeft'){e.preventDefault();prev();}});
    let touch=null;const stage=dialog.querySelector('.wr-stage');stage.addEventListener('touchstart',e=>{const t=e.touches[0];touch=e.touches.length===1&&!e.target.closest('button')?{x:t.clientX,y:t.clientY,time:Date.now()}:null;},{passive:true});stage.addEventListener('touchend',e=>{if(!touch)return;const t=e.changedTouches[0],dx=t.clientX-touch.x,dy=t.clientY-touch.y;if(Date.now()-touch.time<900&&Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.6)dx<0?next():prev();touch=null;},{passive:true});stage.addEventListener('touchcancel',()=>{touch=null;},{passive:true});
  }
  async function open(player=selected(),year=currentYear,mode='personal'){
    if(!season().active||Number(year)!==season().year)return false;
    const attempt=++token;let data;const status=library?.querySelector('[data-wr-library-status]');if(status)status.textContent='Dein gemeinsames Jahresarchiv wird geladen …';
    try{data=await WRCWrappedData.load(year,player,mode);}catch(error){if(attempt===token&&status)status.textContent=error.message;return false;}
    if(attempt!==token||!season().active||Number(year)!==season().year)return false;if(!data.available){if(status)status.textContent='Diese Show wartet noch auf ihren Überraschungstag zwischen dem 27. und 31. Dezember.';return false;}
    let facts;try{facts=WRCOccasions.archive(data.snapshot,data.frozen_at);scenes=mode==='team'?WRCWrappedStory.team(facts):WRCWrappedStory.personal(facts,player);}catch{if(status)status.textContent='Diese Ausgabe konnte nicht geladen werden. Bitte die WRC aktualisieren und erneut versuchen.';return false;}currentYear=year;
    ensure();dialog.dataset.story=String(facts.personalStoryVersion||1);dialog.dataset.skin=facts.personalStoryVersion>=3?'4':'legacy';lastFocus=library?.open?document.getElementById('wrcWrappedLaunch'):document.activeElement;if(library?.open)library.close();overflow=document.body.style.overflow;document.body.style.overflow='hidden';sound=false;dialog.querySelector('[data-wr-sound]').textContent='Ton aus';dialog.querySelector('[data-wr-sound]').setAttribute('aria-pressed','false');dialog.querySelector('#wrShowTitle').textContent=`${mode==='team'?'UNSER':'MEIN'} WRC WRAPPED · ${year}`;
    dialog.querySelector('.wr-dateline').textContent=`${data.preview?'LOKALE VORSCHAU · ':''}Aktivitäten bis ${year===2026?'23.12.2026':`23.12.${year}`} · ${data.offline?'gespeichertes Offline-Archiv':data.frozen_at?'archiviert '+new Date(data.frozen_at).toLocaleString('de-DE',{timeZone:'Europe/Berlin',dateStyle:'short',timeStyle:'short'}):'Vorschaudaten'}`;
    dialog.showModal();index=0;render();return true;
  }
  async function refreshLibrary(){if(!library?.open)return;const year=Number(library.querySelector('[data-wr-year]').value),player=library.querySelector('[data-wr-player]').value;const attempt=++token;const status=library.querySelector('[data-wr-library-status]');status.textContent='Gemeinsamen Freischaltstatus laden …';library.querySelectorAll('[data-wr-open]').forEach(b=>{b.disabled=true;b.hidden=true;});
    try{const data=await WRCWrappedData.load(year,player);if(attempt!==token)return;library.querySelector('[data-wr-open="personal"]').disabled=!data.personal_available;library.querySelector('[data-wr-open="personal"]').hidden=!data.personal_available;library.querySelector('[data-wr-open="team"]').disabled=!data.team_available;library.querySelector('[data-wr-open="team"]').hidden=!data.team_available;status.textContent=data.personal_available||data.team_available?'Freigeschaltete Shows kannst du bis Silvester erneut ansehen.':'Euer Jahresrückblick wartet zwischen dem 27. und 31. Dezember. Noch wird nichts verraten.';}
    catch(e){if(attempt===token)status.textContent=e.message;}
  }
  function openLibrary(){
    if(!season().active){expire();return;}if(!releasedYears.length||accessPlayer!==selected())return;
    if(!library){library=document.createElement('dialog');library.className='wr-library';library.setAttribute('aria-labelledby','wrLibraryTitle');library.innerHTML=`<div class="wr-library-bar"><span>WURSTRAND · JAHRESARCHIV</span><button type="button" data-wr-library-close aria-label="Jahresarchiv schließen">×</button></div><span class="wr-eyebrow">DEIN UND EUER JAHRESRÜCKBLICK</span><h2 id="wrLibraryTitle">WRC<br><em>WRAPPED.</em></h2><div class="wr-selectors"><label>Spieler<select data-wr-player>${people.map(p=>`<option>${esc(p)}</option>`).join('')}</select></label><label>Jahr<select data-wr-year>${releasedYears.map(y=>`<option>${y}</option>`).join('')}</select></label></div><div class="wr-choices"><button type="button" data-wr-open="personal"><span>PERSÖNLICH</span><strong>Mein WRC Wrapped</strong><small>Deine Momente. Deine Geschichte. ↗</small></button><button type="button" data-wr-open="team"><span>TEAM</span><strong>Unser WRC Wrapped</strong><small>Gemeinsame Momente. Alle Wurstrandler. ↗</small></button></div><p role="status" data-wr-library-status></p><button type="button" data-wr-retry>Verfügbarkeit erneut prüfen</button><p class="wr-library-note">Beide Shows starten stumm. Der Jahresstand bis 23. Dezember wird beim ersten Aufruf nach Freischaltung gemeinsam archiviert. Spätere Nachträge ändern diese Ausgabe nicht.</p>`;document.body.append(library);library.querySelector('[data-wr-library-close]').addEventListener('click',()=>{token++;library.close();});library.addEventListener('cancel',()=>{token++;});library.querySelectorAll('select').forEach(s=>s.addEventListener('change',refreshLibrary));library.querySelector('[data-wr-retry]').addEventListener('click',refreshLibrary);library.querySelectorAll('[data-wr-open]').forEach(b=>b.addEventListener('click',()=>open(library.querySelector('[data-wr-player]').value,Number(library.querySelector('[data-wr-year]').value),b.dataset.wrOpen)));}
    library.dataset.skin='4';library.dataset.palette=String(season().year%3);library.querySelector('[data-wr-player]').value=selected();library.querySelector('[data-wr-year]').innerHTML=releasedYears.map(y=>`<option>${y}</option>`).join('');library.querySelector('[data-wr-year]').value=releasedYears.includes(currentYear)?currentYear:releasedYears[0];library.showModal();refreshLibrary();
  }
  function mount(available=false){const existing=document.getElementById('wrcWrappedLaunch');if(!available){existing?.remove();return;}const parent=document.getElementById('dashboard');if(!parent||existing)return;const button=document.createElement('button');button.id='wrcWrappedLaunch';button.className='wr-launch';button.dataset.palette=String(season().year%3);button.innerHTML='<span>WRC WRAPPED<span class="wr-launch-year"> · JAHRESARCHIV</span></span><strong>Dein Jahr. Unsere Geschichte. <b aria-hidden="true">↗</b></strong>';button.addEventListener('click',openLibrary);parent.append(button);}
  // No teaser: only the current December season may expose confirmed releases.
  async function refreshAccess(){
    const now=season();if(!now.active){expire();return;}
    const attempt=++accessEpoch,player=selected(),year=now.year;
    if(accessPlayer!==player){accessPlayer=player;releasedYears=[];mount(false);if(library?.open)library.close();if(announcement?.open)announcement.close();}
    const years=year>=2026?[year]:[];
    const results=await Promise.all(years.map(async y=>{try{return {year:y,data:await WRCWrappedData.load(y,player)};}catch{return {year:y,data:null};}}));
    if(attempt!==accessEpoch||player!==selected()||!season().active||season().year!==year)return;
    releasedYears=results.filter(({year:y,data})=>data?(data.personal_available||data.team_available):releasedYears.includes(y)).map(x=>x.year);
    mount(releasedYears.length>0);
  }
  const noticed=new Set();
  const noticeKey=(year,player,mode)=>`wrcWrappedAnnouncement_v2_${year}_${player}_${mode}`;
  function alreadyNoticed(key){try{return noticed.has(key)||!!localStorage.getItem(key);}catch{return noticed.has(key);}}
  function blockedNotice(){return document.hidden||document.querySelector('dialog[open], .wrc-post-overlay.is-visible, .bigpop.show')||document.body.classList.contains('wrc-birthday-intro-active')||document.body.classList.contains('wrc-member-birthday-active');}
  function showAnnouncement(player,year,modes){
    if(blockedNotice()||!modes.length)return false;
    announcement?.remove();
    announcement=document.createElement('dialog');announcement.className='wr-announcement';announcement.dataset.skin='4';announcement.dataset.palette=String(year%3);announcement.setAttribute('aria-labelledby','wrAnnouncementTitle');
    announcement.innerHTML=`<div class="wr-announce-art"><div class="wr-announce-sparks" aria-hidden="true">${Array.from({length:14},(_,i)=>`<i style="--x:${(i*37+13)%100}%;--y:${(i*17+8)%100}%;--spin:${i*26}deg"></i>`).join('')}</div><span class="wr-announce-tag">WURSTRAND · ${year}</span><div class="wr-announce-word" aria-hidden="true">WRAPPED<span>.</span></div><div class="wr-announce-year" aria-hidden="true">${year}</div></div><div class="wr-announce-body"><h2 id="wrAnnouncementTitle">${modes.length===2?'Eure beiden Jahresrückblicke sind da!':modes[0]==='team'?'Unser WRC Wrapped ist da!':esc(player)+', dein WRC Wrapped ist da!'}</h2><p>Die besten Momente eures Jahres. Bis Silvester kannst du die Shows immer wieder erleben.</p><div class="wr-announce-actions">${modes.map(mode=>`<button type="button" data-wr-notice-mode="${mode}">${mode==='team'?'Unser Wrapped':'Mein Wrapped'} <span aria-hidden="true">↗</span></button>`).join('')}</div><button type="button" class="wr-announce-later">Später</button></div>`;
    document.body.append(announcement);
    announcement.querySelector('.wr-announce-later').addEventListener('click',()=>announcement.close());
    announcement.querySelectorAll('[data-wr-notice-mode]').forEach(button=>button.addEventListener('click',()=>{announcement.close();if(player===selected())open(player,year,button.dataset.wrNoticeMode);}));
    announcement.showModal();
    for(const mode of modes){const key=noticeKey(year,player,mode);noticed.add(key);try{localStorage.setItem(key,'1');}catch{}}
    return true;
  }
  async function maybeAnnouncement(){
    if(!loaded||blockedNotice())return;
    const now=season();if(!now.active){expire();return;}
    if(!WRCWrappedData.noticeAllowed(now.year,now.year+'-12-31'))return;
    const player=selected(),year=now.year;
    try{
      const data=await WRCWrappedData.load(year,player);
      if(blockedNotice()||!season().active||season().year!==year||player!==selected()||data.offline||!WRCWrappedData.noticeAllowed(year,data.server_date))return;
      if(data.personal_available||data.team_available){accessPlayer=player;if(!releasedYears.includes(year))releasedYears.unshift(year);mount(true);}
      const modes=[data.personal_available?'personal':null,data.team_available?'team':null].filter(mode=>mode&&!alreadyNoticed(noticeKey(year,player,mode)));
      showAnnouncement(player,year,modes);
    }catch{/* No announcement for unconfirmed releases. */}
  }
  function onEntriesLoaded(){loaded=true;refreshAccess();clearTimeout(noticeTimer);noticeTimer=setTimeout(maybeAnnouncement,2800);}
  document.addEventListener('DOMContentLoaded',()=>{mount(false);refreshAccess();document.getElementById('person')?.addEventListener('change',()=>{refreshAccess();clearTimeout(noticeTimer);noticeTimer=setTimeout(maybeAnnouncement,1500);});window.addEventListener('online',()=>{refreshAccess();if(library?.open)refreshLibrary();maybeAnnouncement();});document.addEventListener('visibilitychange',()=>{if(document.hidden){sound=false;stopSound();if(dialog){dialog.querySelector('[data-wr-sound]').textContent='Ton aus';dialog.querySelector('[data-wr-sound]').setAttribute('aria-pressed','false');}}else{refreshAccess();maybeAnnouncement();}});setInterval(()=>{if(!season().active){expire();return;}if(!document.hidden)maybeAnnouncement();},60000);});
  window.WRCYearReview=Object.freeze({open,close,openLibrary,onEntriesLoaded});
})();
