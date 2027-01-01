/* A presentation-only gala for existing round birthdays.
 * No generated statistics, gift ledger, date overrides or new award records. */
(function(root){
 "use strict";
 const colors=Object.freeze(["sapphire","ruby","emerald","amethyst"]);
 const people=Object.freeze(["Fabi","Marian","Basti","Thorsten"]);
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function isGala(b){return !!b&&Number.isInteger(b.age)&&b.age>0&&b.age%10===0&&b.jubilee===true&&people.includes(b.person);}
 function theme(b){
  if(!isGala(b))return "";
  return colors[(people.indexOf(b.person)+Math.floor(b.age/10)-1)%colors.length];
 }
 function glints(count=13){
  return '<div class="jg-glints" aria-hidden="true">'+Array.from({length:count},(_,i)=>'<i style="--gx:'+((i*37+9)%100)+'%;--gy:'+((i*49+7)%100)+'%;--gs:'+(3+i%4*2)+'px;--gd:'+(i%6*.13)+'s"></i>').join('')+'</div>';
 }
 function stage(b,portrait,compact=false){
  return '<section class="jg-stage'+(compact?' jg-stage-compact':' jg-stage-opening')+'" aria-label="'+esc(b.person.toUpperCase()+' WIRD '+b.age+'!')+'">'+
   '<div class="jg-stage-light" aria-hidden="true"><i></i><i></i><i></i></div>'+glints(compact?11:21)+
   '<div class="jg-stage-arch" aria-hidden="true"></div>'+
   '<div class="jg-stage-copy"><span class="jg-overline">WRC · JUBILÄUMSGALA</span><strong class="jg-stage-age">'+b.age+'</strong><span class="jg-stage-name">'+esc(b.person)+'</span><span class="jg-stage-edition">'+b.year+' · Ehrenausgabe</span></div>'+
   '<div class="jg-stage-portrait">'+portrait+'<div class="jg-podium" aria-hidden="true"></div></div>'+
   (compact?'':'<div class="jg-curtain" aria-hidden="true"><i></i><i></i></div>')+'</section>';
 }
 function hero(b,src,formatDate){
  const portrait=src?'<img src="'+esc(src)+'" alt="'+esc(b.person)+' – WRC-Spielerkarte">':'<span class="jg-initials">'+esc(b.person.slice(0,2).toUpperCase())+'</span>';
  return stage(b,portrait,true)+'<div class="jg-hero-line"><strong>Alles Gute zum '+b.age+'. Geburtstag!</strong><span>'+esc(formatDate(b.date))+'</span></div>';
 }
 function medallion(b,extra=""){
  return '<div class="jg-medallion '+extra+'" aria-hidden="true"><div class="jg-medallion-rim"><i>✦</i><b>'+b.age+'</b><small>JAHRE</small><i>✦</i></div></div>';
 }
 function upgrade({b,step,portrait,ordinary,formatDate,today}){
  if(!isGala(b))return ordinary;
  let {title,content,button}=ordinary;
  if(step===0){
   title="Der Vorhang geht auf!";
   content=stage(b,portrait)+'<p class="jg-tribute-line">Heute gehört die große Bühne dir.</p>'+
    (b.date!==today?'<p class="jg-catchup">Deine Gala vom '+esc(formatDate(b.date))+'. Schön, dass du da bist.</p>':'');
   button="Gala beginnen";
  }else if(step===1){
   content='<div class="jg-honor-stage">'+glints(16)+'<div class="jg-honor-orbit" aria-hidden="true"></div><div class="jg-honor-portrait">'+portrait+'</div>'+medallion(b)+'</div><p class="mb-lead">Ein ganz besonderer Meilenstein.</p><p>Seit der WRC-Gründung gehören deine kleinen und großen Momente zu unserer Geschichte. Heute feiern wir dich.</p>';
   button="Dein WRC-Lebenswerk";
  }else if(step===2){
   content='<div class="jg-life-panel"><div class="jg-section-rule"><i></i><span>DEIN WRC-LEBENSWERK</span><i></i></div>'+content+'</div>';
   button="Weiter zur Ehrenrunde";
  }else if(step===3){
   content='<div class="jg-team-stage">'+glints(12)+content+'</div>';
  }else if(step===4){
   content='<div class="jg-gift-stage">'+glints(10)+content+'</div>';
  }else if(step===5){
   content='<div class="jg-letter-stage">'+content+'</div>';
  }else if(step===6){
   content='<div class="jg-final-stage">'+glints(15)+medallion(b,'jg-medallion-final')+content+'</div>';
  }
  return {title,content,button};
 }
 root.WRCJubileeGala=Object.freeze({isGala,theme,hero,upgrade});
})(typeof window!=="undefined"?window:globalThis);
