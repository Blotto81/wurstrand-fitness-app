(function(){
 "use strict";
 const C=WRCHolidayCalendar;
 const members=C.members;
 const validDay=s=>/^\d{4}-04-01$/.test(s)&&Number(s.slice(0,4))>=2027;
 // No production preview: the payload is delivered only by the date-gated RPC.
 const preview=()=>C.preview||(typeof WRCBirthdayData!=='undefined'&&WRCBirthdayData.preview);
 const person=()=>typeof wrcDevicePlayer==='function'?wrcDevicePlayer():'';
 const now=()=>performance.now();
 const day=()=>C.berlinDate();
 const tokens=new Map(),finished=new Set();
 let pending=null,shown=null,loading=false,nextRequest=0,timer=null,activeKey='';
 const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const line=(s,p)=>String(s??'').replaceAll('{player}',p);
 function key(p,d){return p+':'+d;}
 function safe(){
  if(document.hidden||!document.body||preview())return false;
  if(document.body.classList.contains('wrc-birthday-intro-active')||document.body.classList.contains('wrc-member-birthday-active'))return false;
  if([...document.querySelectorAll('dialog[open],[aria-modal="true"],.bigpop.show,.wrc-post-overlay.is-visible')].some(n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden'&&!n.closest('.wrc-post-overlay:not(.is-visible)')))return false;
  // Never interrupt a running game or an active input/entry.
  const panel=document.querySelector('.panel.active');
  const focus=document.activeElement;
  return !!panel&&['dashboard','spieler','analyse','rulesPanel','recordsPanel'].includes(panel.id)&&!focus?.matches('input,textarea,select,[contenteditable="true"]');
 }
 function validPayload(n){
  return n&&['modal','inline','context'].includes(n.mode)&&['system','policy','release'].includes(n.theme)&&['auto','button','choice'].includes(n.interaction)&&
   ['sender','eyebrow','title','message','detailLabel','detailValue','detailNote','action','reveal','revealText'].every(k=>typeof n[k]==='string'&&n[k].trim().length>0&&n[k].length<=700)&&
   (n.interaction!=='choice'||(Array.isArray(n.choices)&&n.choices.length===2&&n.choices.every(x=>typeof x==='string'&&x.length>0&&x.length<=70)));
 }
 function close(){
  clearTimeout(timer);timer=null;
  if(!shown)return;
  const {root,origin}=shown;shown=null;
  if(root.open)root.close();
  root.remove();
  if(origin?.isConnected&&document.activeElement===document.body)origin.focus({preventScroll:true});
 }
 function resetIfChanged(){
  const p=person(),d=day(),k=key(p,d);
  if(k!==activeKey){close();pending=null;activeKey=k;nextRequest=0;}
  if(shown&&now()>=shown.expires){close();}
  if(pending&&now()>=pending.expires)pending=null;
  return {p,d,k};
 }
 const icons={
  system:'<span class="an-mark an-mark-system" aria-hidden="true"><i></i><i></i><i></i></span>',
  policy:'<span class="an-mark an-mark-policy" aria-hidden="true"><i></i><i></i><i></i></span>',
  release:'<span class="an-mark an-mark-release" aria-hidden="true"><i></i><i></i><i></i></span>'
 };
 function reveal(){
  if(!shown||shown.revealed)return;
  const {root,n,p}=shown;
  if(now()>=shown.expires||day()!==shown.d||person()!==p){close();return;}
  clearTimeout(timer);shown.revealed=true;
  root.dataset.phase='reveal';
  root.innerHTML='<div class="an-frame an-reveal"><div class="an-confetti" aria-hidden="true">'+Array.from({length:18},(_,i)=>'<i style="--i:'+i+';--x:'+((i*37+7)%100)+'%;--rot:'+((i*47)%180)+'deg"></i>').join('')+'</div><div class="an-reveal-star" aria-hidden="true">✦</div><div class="an-reveal-kicker">WRC · 1. APRIL</div><h2 id="an-title" tabindex="-1">April, April!</h2><h3>'+esc(line(n.reveal,p))+'</h3><p>'+esc(line(n.revealText,p))+'</p><div class="an-safe"><span aria-hidden="true">✓</span> Alles wie vorher. Deine echten Einträge, Punkte und Challenges sind unverändert.</div><button type="button" class="an-primary" data-an-close>Weiter zur WRC</button></div>';
  root.querySelector('[data-an-close]').onclick=close;
  if(root.tagName==='DIALOG')root.querySelector('#an-title').focus({preventScroll:true});
  // No lingering interruption if the user does not respond.
  timer=setTimeout(close,18000);
 }
 function show(item){
  if(!safe()||!item||now()>=item.expires||item.d!==day()||item.p!==person())return false;
  const {n,p,d,expires}=item,origin=document.activeElement;
  const mode=n.mode,modal=mode!=='inline';
  const root=document.createElement(modal?'dialog':'section');
  root.className='wrc-annual-notice';
  root.dataset.theme=n.theme;root.dataset.mode=mode;root.dataset.phase='notice';
  root.setAttribute('aria-labelledby','an-title');
  if(!modal){root.setAttribute('role','region');root.setAttribute('aria-live','polite');}
  const actions=n.interaction==='choice'
   ? '<div class="an-choices">'+n.choices.map((x,i)=>'<button type="button" class="'+(i?'an-secondary':'an-primary')+'" data-an-reveal>'+esc(line(x,p))+'</button>').join('')+'</div>'
   : '<button type="button" class="an-primary" data-an-reveal>'+esc(line(n.action,p))+'</button>';
  root.innerHTML='<div class="an-frame"><header class="an-header"><img src="wurstrand-logo.png" alt="WRC"><div><strong>'+esc(line(n.sender,p))+'</strong><span>Wurstrand Challenge · '+d.slice(0,4)+'</span></div><button type="button" class="an-dismiss" data-an-reveal aria-label="Mitteilung schließen">×</button></header><main class="an-content">'+icons[n.theme]+'<div class="an-eyebrow">'+esc(line(n.eyebrow,p))+'</div><h2 id="an-title" tabindex="-1">'+esc(line(n.title,p))+'</h2><p class="an-copy">'+esc(line(n.message,p))+'</p><div class="an-detail"><span>'+esc(line(n.detailLabel,p))+'</span><strong>'+esc(line(n.detailValue,p))+'</strong><small>'+esc(line(n.detailNote,p))+'</small></div><div class="an-actions">'+actions+'</div></main></div>';
  root.querySelectorAll('[data-an-reveal]').forEach(b=>b.onclick=reveal);
  if(modal){
   root.addEventListener('cancel',e=>{e.preventDefault();shown?.revealed?close():reveal();});
   root.addEventListener('close',()=>{if(shown?.root===root)close();});
   document.body.append(root);
  }else{
   const host=document.getElementById('dashboard');
   if(!host?.classList.contains('active'))return false;
   host.prepend(root);
  }
  shown={root,n,p,d,expires,origin,revealed:false};
  try{if(modal){root.showModal();root.querySelector('#an-title').focus({preventScroll:true});}}catch{close();return false;}
  pending=null;finished.add(key(p,d));
  timer=setTimeout(reveal,n.interaction==='auto'?8500:18000);
  return true;
 }
 async function tick(){
  const {p,d,k}=resetIfChanged();
  if(shown&&shown.root.tagName!=='DIALOG'&&!shown.root.closest('.panel.active')){
   const target=document.querySelector('.panel.active');
   if(safe()&&target){reveal();if(shown)target.prepend(shown.root);}
  }
  if(!validDay(d)||!members.includes(p)||preview()||shown||!safe())return;
  if(pending){
   if(pending.n.mode==='inline'&&!document.getElementById('dashboard')?.classList.contains('active')){
    // Wait for dashboard navigation; do not obstruct other controls.
    return;
   }
   if(pending.n.mode==='context'&&now()<pending.showAfter)return;
   show(pending);return;
  }
  if(finished.has(k)||loading||now()<nextRequest||typeof supabaseClient==='undefined')return;
  if(!tokens.has(k)){if(!crypto?.randomUUID)return;tokens.set(k,crypto.randomUUID());}
  loading=true;
  try{
   const begin=now();
   const {data,error}=await supabaseClient.rpc('wrc_annual_notice',{p_player:p,p_request:tokens.get(k)});
   if(error)throw error;
   if(person()!==p||day()!==d||activeKey!==k||data?.day!==d)return;
   if(!data.notice){if(!data.retry)finished.add(k);else nextRequest=now()+30000;return;}
   if(!validPayload(data.notice)){finished.add(k);return;}
   const remaining=Date.parse(data.expires_at)-Date.parse(data.server_now)-(now()-begin);
   if(!Number.isFinite(remaining)||remaining<=0){finished.add(k);return;}
   pending={n:data.notice,p,d,expires:now()+remaining,showAfter:now()+4500};
  }catch{nextRequest=now()+30000;}
  finally{loading=false;}
  if(pending&&pending.n.mode!=='context'&&safe())show(pending);
 }
 function update(){void tick();}
 document.addEventListener('DOMContentLoaded',()=>setTimeout(update,1600));
 window.addEventListener('wrc:identity',()=>{resetIfChanged();setTimeout(update,400);});
 window.addEventListener('storage',e=>{if(e.key==='wrcDevicePlayerV1')update();});
 window.addEventListener('pageshow',update);window.addEventListener('online',update);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)update();});
 // Also catches the date change while the PWA is open and deferred safe navigation.
 setInterval(update,1500);
})();
