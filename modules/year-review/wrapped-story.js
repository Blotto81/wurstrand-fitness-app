/* Pure dramaturgy: only facts from the shared, dated archive enter a show. */
(function(root){
  'use strict';
  const n=(v,d=0)=>Number(v||0).toLocaleString('de-DE',{maximumFractionDigits:d});
  const stamp=d=>new Date(d+'T12:00:00Z').toLocaleDateString('de-DE',{timeZone:'UTC'});
  function personalV1(r,name){
    const p=r.players.find(p=>p.name===name);if(!p)throw Error('Spieler fehlt im Archiv');
    const award=r.awards.find(a=>a.player===name);
    const scenes=[{kind:'intro',theme:'ember',eyebrow:'MEIN WRC WRAPPED · '+r.year,title:`${name}.\nDas war dein Jahr.`,text:'Bertha hat die Zahlen. Wursti hat sich eine Rede geschrieben. Wir kürzen beides auf die guten Stellen.',name},
      {kind:'number',theme:'lime',eyebrow:'DU HAST SPUREN HINTERLASSEN',title:'Ein Schritt.\nUnd noch einer.',value:p.steps,unit:'Schritte',text:p.steps?'Deine Schuhe hätten genug Stoff für einen eigenen Rückblick.':'Noch keine belegten Schritte in diesem Zeitraum. Dein Platz bei uns hängt nicht an einer Zahl.'}];
    if(p.activeDays>0&&p.steps>0)scenes.push({kind:'number',theme:'gold',eyebrow:'KLEINE SCHRITTE, GROSSE WIRKUNG',title:'Dein Alltag in Zahlen.',value:Math.round(p.steps/p.activeDays),unit:'Schritte je aktivem Archivtag',text:'Ein rechnerischer Durchschnitt über deine dokumentierten Aktivitätstage. Auch Tage mit anderen Aktivitäten zählen mit.'});
    if(p.bike>0)scenes.push({kind:'journey',theme:'sky',eyebrow:'DER SATTEL HAT REDEN BEDARF',title:'Straßen?\nErledigt.',value:p.bike,decimals:1,unit:'Kilometer auf dem Rad',text:'Dein Sattel möchte vermutlich Urlaub beantragen. Bertha prüft den Antrag.'});
    if(p.squats+p.pushups+p.exercises>0)scenes.push({kind:'split',theme:'violet',eyebrow:'DAS WAR KEIN ZUFALL',title:'Du hast\nwas bewegt.',tiles:[[n(p.squats),'Kniebeugen'],[n(p.pushups),'Liegestütze'],[n(p.exercises),'Übungseinheiten']],text:'Die Wiederholung nach „eigentlich reicht’s“ zählt übrigens auch.'});
    if(p.bestDay)scenes.push({kind:'record',theme:'gold',eyebrow:stamp(p.bestDay.date)+' · DEIN PUNKTESTÄRKSTER ARCHIVTAG',title:'Diesen Tag\nheben wir auf.',value:p.bestDay.points,decimals:1,unit:'Aktivitätspunkte',text:`${p.bestMonth?'Dein stärkster Monat im Tagesarchiv: '+p.bestMonth.month+' mit '+n(p.bestMonth.points,1)+' Punkten. ':''}Kein erfundener Weltrekord. Einfach ein richtig guter Tag von dir.`});
    if(p.records.length){const record=p.records.at(-1),label={steps:'Schritte',bike:'Radkilometer',squats:'Kniebeugen',pushups:'Liegestütze',points:'Aktivitätspunkte'}[record.metric];scenes.push({kind:'record',theme:'violet',eyebrow:stamp(record.date)+' · BESTMARKE IM TAGESARCHIV',title:'Du hast dich\nübertroffen.',value:record.value,decimals:record.metric==='bike'||record.metric==='points'?1:0,unit:label,text:`Die vorherige dokumentierte Bestmarke lag bei ${n(record.previous,1)}. Dieser Vergleich gilt für das detaillierte Tagesarchiv; alte Sammelsummen belegen keine Tagesrekorde.`});}
    if(p.bonusStreak>=7)scenes.push({kind:'fire',theme:'ember',eyebrow:'DER GRILL BLEIBT HEISS',title:'Selbst verdient.\nTag für Tag.',value:p.bonusStreak,unit:'Bonustage in deiner längsten Serie dieses Jahres',text:`${n(p.streakEarned)} verdiente Bonustage im Tagesarchiv.${p.streakRecord?' Persönlicher Serienrekord bis zum Stichtag: '+p.streakRecord.value+' verdiente Bonustage.':''}${p.carriedIn?' Zu Jahresbeginn liefen bereits '+p.carriedIn+' Bonustage aus dem Vorjahr mit.':''}`,tiles:[[n(p.activityStreak),'Aktivitätstage am Stück']]});
    if(p.patches.length)scenes.push({kind:'patches',theme:'gold',eyebrow:'DIESE ABZEICHEN GEHÖREN DIR',title:'Kein Geschenk.\nVerdient.',patches:p.patches,text:'Nur Patches mit einem belegten Erreichungsdatum in diesem Jahr. Frühere Abzeichen bleiben in deinem Profil.'});
    if(p.dailyCount>0)scenes.push({kind:'number',theme:'violet',eyebrow:'MISSIONEN STATT AUSREDEN',title:'Auftrag?\nErledigt.',value:p.dailyCount,unit:'erfolgreiche Dailys',text:'Bertha hat sie gezählt. Du hast sie gemacht. Die Arbeitsteilung funktioniert.'});
    if(p.improvement)scenes.push({kind:'record',theme:'lime',eyebrow:'DU HAST NOCH MAL AUFGEDREHT',title:'Da ging\nnoch etwas.',value:p.improvement.percent,unit:'% mehr Punkte je aktivem Tag',text:`${p.improvement.from} → ${p.improvement.to}. ${p.improvement.basis}. Kein Vergleich leerer Monate.`});
    else if(p.previousYear)scenes.push({kind:'split',theme:'sky',eyebrow:'ZWEI JAHRE. DEIN WEG.',title:'Ein Blick\nzurück.',tiles:[[n(p.previousYear.current,1),String(r.year)],[n(p.previousYear.points,1),String(r.year-1)]],text:'Aktivitätspunkte bis zum gleichen Kalenderstichtag. Dokumentierte Einträge, keine Hochrechnung; Erfassungslücken können den Vergleich beeinflussen.'});
    const dart=r.facts.find(f=>f.player===name&&f.provider==='dart'&&f.occasions?.includes('personal-wrapped'));
    if(dart){
      const metric=(v,label)=>v===null||v===undefined?'':label+' '+n(v,1);
      const scores=[metric(dart.average,'Average'),metric(dart.first9,'First 9'),metric(dart.first12,'First 12')].filter(Boolean).join(' · ');
      scenes.push({kind:'split',theme:'sky',eyebrow:'AM OCHE',title:'Dein Dartjahr.',tiles:[[n(dart.value),'gespeicherte Dartpartien'],[n(dart.wins),'Siege']],text:scores?'301/501-Caller · dieses Jahr: '+scores+'.':'Aus gespeicherten Ergebnissen aller Modi.'});
    }
    const games=r.facts.filter(f=>f.player===name&&['uno'].includes(f.provider)&&f.occasions?.includes('personal-wrapped'));
    if(games.length>1)scenes.push({kind:'split',theme:'sky',eyebrow:'ABSEITS DER TRAININGSFLÄCHE',title:'Auch hier warst du dabei.',tiles:games.slice(0,4).map(f=>[n(f.value),f.label||f.unit]),text:'Aus den tatsächlich gespeicherten Spielstatistiken.'});
    const extras=r.facts.filter(f=>f.player===name&&f.provider&&f.provider!=='dart'&&f.occasions?.includes('personal-wrapped')&&!(games.length>1&&games.includes(f))).sort((a,b)=>Number(b.provider==='arena')-Number(a.provider==='arena')).slice(0,3);
    for(const f of extras)scenes.push({kind:'number',theme:'sky',eyebrow:'AUCH DAS WAR DEIN WRC-JAHR',title:f.label||'Dein Moment.',value:f.value,unit:f.unit,text:f.text||'Aus den gespeicherten Jahresdaten.'});
    scenes.push({kind:'award',theme:'violet',eyebrow:'DIE WRC-JURY HAT ENTSCHIEDEN',title:award.title,name,value:award.value,unit:award.unit,text:award.joke,reveal:'title'},
      {kind:'finale',theme:'heart',eyebrow:`DAS WAR DEIN WRC-JAHR ${r.year}`,title:`Danke,\n${name}.`,names:[name],tiles:[[n(p.points,1),'WRC-Punkte'],[n(p.activeDays),'aktive Archivtage']],text:`${p.giftPoints?n(p.giftPoints)+' Geschenkpunkte sind in deiner Summe enthalten. ':''}Du bist mehr als deine Zahlen. Danke fürs Wiederkommen, Mitmachen und für deinen Platz in dieser bekloppten Runde. Auf dein nächstes WRC-Jahr.`,signature:'Wursti & Bertha 🌭❤️'});
    return curate(scenes,r.year);
  }
  // V2: a compact, curated personal editorial. V1 and the team gala stay intact.
  // All numbers are drawn from the frozen source, with explicit detailed coverage.
  const monthName=m=>new Date(m+'-01T12:00:00Z').toLocaleDateString('de-DE',{month:'long',timeZone:'UTC'});
  const shortMonth=m=>new Date(m+'-01T12:00:00Z').toLocaleDateString('de-DE',{month:'short',timeZone:'UTC'}).replace('.','');
  const shortDate=d=>new Date(d+'T12:00:00Z').toLocaleDateString('de-DE',{day:'numeric',month:'long',timeZone:'UTC'});
  const labels={steps:'Schritte',bike:'km Rad',squats:'Kniebeugen',pushups:'Liegestütze',exercises:'Übungseinheiten'};
  const metricValue=(key,value)=>n(value,key==='bike'?1:0);
  function personalV2(r,name){
    const p=r.players.find(p=>p.name===name);if(!p)throw Error('Spieler fehlt im Archiv');
    const e=p.editorial;if(!e)return personalV1(r,name);
    const oldAward=r.awards.find(a=>a.player===name);
    const scenes=[{kind:'portrait',theme:'gold',eyebrow:'MEIN WRC WRAPPED · '+r.year,title:`${name}.\nDein Jahr in Bewegung.`,hero:name,text:'Die Momente und Zahlen, die dein WRC-Jahr ausmachen.'}];
    const totals=Object.keys(labels).filter(k=>p[k]>0).map(k=>[metricValue(k,p[k]),labels[k]]);
    if(totals.length||p.points>0)scenes.push({kind:'overview',theme:'lime',eyebrow:'DEINE JAHRESBILANZ',title:'Das hast du geschafft.',value:p.points,decimals:1,unit:'WRC-Punkte',tiles:totals,text:p.giftPoints?`Inklusive ${n(p.giftPoints,1)} ${p.giftPoints===1?'Geschenkpunkt':'Geschenkpunkte'}.`:''});
    if(e.activeDays>0&&e.days>0){
      const percent=e.activeDays/e.days*100;
      const range=`${shortDate(e.from)} – ${shortDate(e.through)}`;
      const details=[];
      if(e.variedDays>0)details.push([n(e.variedDays),'Tage mit mindestens zwei Aktivitätsarten']);
      if(p.activityStreak>=7&&p.activityStreak<e.activeDays)details.push([n(p.activityStreak),'aktive Tage am Stück']);
      scenes.push({kind:'ring',theme:'ember',eyebrow:'DEIN ALLTAG · '+range.toUpperCase(),title:e.activeDays===e.days?'Jeden einzelnen Tag.':e.activeDays>=e.days*.75?'Bewegung gehört dazu.':'Jeder aktive Tag zählt.',ring:{value:e.activeDays,max:e.days,center:n(percent,1)+' %',label:`${n(e.activeDays)} von ${n(e.days)} Tagen aktiv`},tiles:details.slice(0,2),text:`${e.variedDays>0?'Aktivitätsarten: Schritte, Rad, Kraft und Übungen. ':''}${r.year===2026?'Februar bis April sind nur als Sammelwerte erfasst.':''}`.trim()});
    }
    const chartMonths=e.months.filter(m=>Number.isFinite(m.points));
    if(chartMonths.filter(m=>m.points>0).length>=2){
      const best=chartMonths.reduce((a,b)=>a.points>=b.points?a:b);
      const last=e.through.slice(0,7),monthEnd=new Date(Date.UTC(+e.through.slice(0,4),+e.through.slice(5,7),0)).getUTCDate(),partial=Number(e.through.slice(8))<monthEnd;
      const mix=Object.keys(labels).filter(k=>best[k]>0&&best.contribution[k]>0).sort((a,b)=>best.contribution[b]-best.contribution[a]).slice(0,2).map(k=>metricValue(k,best[k])+' '+labels[k]);
      scenes.push({kind:'chart',theme:'sky',eyebrow:'DEIN JAHR IM VERLAUF',title:`Dein stärkster Monat: ${monthName(best.month)}.`,chart:{unit:'Aktivitätspunkte',items:chartMonths.map(m=>({label:shortMonth(m.month)+(m.month===last&&partial?'*':''),value:m.points,highlight:m.month===best.month}))},text:`${n(best.points,1)} Aktivitätspunkte${mix.length?' – vor allem durch diese Leistungen: '+mix.join(' und '):''}. Vergleich der detailliert erfassten Monate.${r.year===2026?' Februar–April nur als Sammelwert.':''}${partial?' * Letzter Monat bis '+shortDate(e.through)+'.':''}`});
    }
    if(e.peaks.length){
      scenes.push({kind:'records',theme:'violet',eyebrow:'PERSÖNLICHE BESTTAGE',title:'Deine stärksten Momente.',records:e.peaks.map(x=>({value:metricValue(x.metric,x.value),label:labels[x.metric],date:shortDate(x.date),metric:x.metric})),text:`Deine höchsten belegten Tageswerte vom ${shortDate(e.from)} bis ${shortDate(e.through)}.`});
    }
    if(e.sharedDays>0&&r.players.length>1){
      scenes.push({kind:'together',theme:'gold',eyebrow:'DEIN PLATZ IN DER RUNDE',title:'Dein Team. Dein Alltag.',names:r.players.map(x=>x.name),ring:{value:e.sharedDays,max:e.activeDays,center:n(e.sharedDays),label:'Tage, an denen auch jemand aus dem Team aktiv war'},tiles:e.allTeamDays>0?[[n(e.allTeamDays),'Tage, an denen ihr alle aktiv wart']]:[],text:'Gezählt werden Tage mit Aktivitätseinträgen, unabhängig vom Trainingsort.'});
    }
    const ownFacts=r.facts.filter(f=>f.player===name&&f.occasions?.includes('personal-wrapped'));
    const arena=ownFacts.filter(f=>f.provider==='arena');
    const milestone=[];
    if(p.bonusStreak>=7)milestone.push({value:n(p.bonusStreak),label:'Bonustage in deiner längsten Serie'});
    if(p.patches.length)milestone.push({value:n(p.patches.length),label:p.patches.length===1?'neues Abzeichen':'neue Abzeichen'});
    if(arena.length)milestone.push({value:n(arena.length),label:arena.length===1?'erreichtes Challenge-Ziel':'erreichte Challenge-Ziele'});
    if(p.dailyCount>0)milestone.push({value:n(p.dailyCount),label:p.dailyCount===1?'erfolgreiche Tagesaufgabe':'erfolgreiche Tagesaufgaben'});
    if(milestone.length){
      const meaningful=milestone.slice(0,3);
      const completedNames=arena.slice(0,2).map(x=>String(x.text||'').replace(/\s·\s\d{4}-\d{2}-\d{2}$/,'')).filter(Boolean);
      scenes.push({kind:'milestones',theme:'ember',eyebrow:'DRANGEBLIEBEN',title:'Mehr als Bewegung.',tiles:meaningful.map(x=>[x.value,x.label]),text:[p.bonusStreak>=7?'Nur tatsächlich erreichte Bonustage zählen.':'',completedNames.length?'Geschafft: '+completedNames.join(' · ')+'.':''].filter(Boolean).join(' ')});
    }else{
      const events=ownFacts.filter(f=>['halloween','spring-easter'].includes(f.provider));
      if(events.length)scenes.push({kind:'milestones',theme:'gold',eyebrow:'WRC-MOMENTE',title:'Auch das war dein Jahr.',tiles:events.slice(0,2).map(f=>[n(f.value),f.unit]),text:''});
    }
    const dart=ownFacts.find(f=>f.provider==='dart'),games=ownFacts.find(f=>f.provider==='games'||f.provider==='uno');
    if(dart){
      const wins=Number(dart.wins)||0,rate=Math.round(wins/dart.value*100);
      const metrics=[];
      if(dart.average!=null)metrics.push([n(dart.average,1),'Ø Punkte pro 3 Darts']);
      if(dart.first9!=null&&dart.first9Games>=3)metrics.push([n(dart.first9,1),'Ø pro 3 Darts in den ersten 9']);
      scenes.push({kind:'games',theme:'sky',eyebrow:'AM OCHE',title:'Dein Dartjahr.',ring:{value:wins,max:dart.value,center:dart.value>=3?n(rate)+' %':n(wins),label:`${n(wins)} ${wins===1?'Sieg':'Siege'} in ${n(dart.value)} Partien`},tiles:metrics,text:metrics.length?'Siege aus allen gespeicherten Modi. Averages nur aus 301/501 mit Wurfprotokoll.':'Siege aus allen gespeicherten Modi.'});
    }else if(games?.value>=2)scenes.push({kind:'number',theme:'sky',eyebrow:'AM SPIELTISCH',title:'Auch hier warst du dabei.',value:games.value,unit:games.unit,text:games.text});
    // Preserve the published award/card. It stays a keepsake, not the editorial headline.
    if(oldAward&&oldAward.key!=='welcome')scenes.push({kind:'award',theme:'violet',eyebrow:'DEINE WRC-SAMMELKARTE',title:oldAward.title,name,value:oldAward.value,unit:oldAward.unit,text:oldAward.joke,reveal:'title',collectible:true,edition:r.year});
    scenes.push({kind:'finale',theme:'heart',eyebrow:'DEIN WRC-JAHR · '+r.year,title:`Danke,\n${name}.`,hero:name,text: 'Schön, dass du zu dieser Runde gehörst. Wir freuen uns auf die nächste Geschichte mit dir.',signature:'Wursti & Bertha 🌭❤️'});
    return scenes;
  }
  // V3 editorial: meaningful cross-category stories, no activity-day counting.
  const shareMin={steps:10000,bike:25,squats:100,pushups:100,exercises:10};
  function contributions(r,p){
    return Object.keys(labels).flatMap(metric=>{
      const sum=r.players.reduce((s,x)=>s+Number(x[metric]||0),0);
      if(sum<shareMin[metric]||p[metric]/sum<.12)return [];
      return [{metric,value:p[metric],sum,share:p[metric]/sum}];
    }).sort((a,b)=>b.share-a.share||a.metric.localeCompare(b.metric));
  }
  function strength(r,p){
    const c=contributions(r,p)[0];
    if(c)return {name:p.name,value:metricValue(c.metric,c.value),label:labels[c.metric],detail:n(c.share*100,1)+' % der persönlichen Jahreswerte',metric:c.metric,share:c.share};
    const peak=p.editorial?.peaks?.slice().sort((a,b)=>b.value/shareMin[b.metric]-a.value/shareMin[a.metric])[0];
    if(peak)return {name:p.name,value:metricValue(peak.metric,peak.value),label:labels[peak.metric]+' an einem Tag',detail:shortDate(peak.date),metric:peak.metric};
    if(p.points>0)return {name:p.name,value:n(p.points,1),label:'WRC-Punkte',detail:'Jahresbilanz'};
    return {name:p.name,value:'',label:'Teil des Teams',detail:''};
  }
  function shareScene(r,p){
    const c=contributions(r,p)[0];
    if(c&&r.players.length>1){
      const peak=p.editorial?.peaks.find(x=>x.metric===c.metric);
      return {kind:'contribution',theme:'violet',eyebrow:'DEIN BEITRAG ZUM TEAM',title:'Hier hast du besonders viel beigetragen.',ring:{value:c.value,max:c.sum,center:n(c.share*100,1)+' %',label:labels[c.metric]+' · dein Anteil an euren persönlichen Jahreswerten'},tiles:[[metricValue(c.metric,c.value),labels[c.metric]+' von dir'],[metricValue(c.metric,c.sum),labels[c.metric]+' von euch allen']],text:peak?'Dein stärkster belegter Tag in dieser Disziplin: '+shortDate(peak.date)+' mit '+metricValue(c.metric,peak.value)+' '+labels[c.metric]+'.':'Anteil an den addierten persönlichen Jahreswerten.'};
    }
    const s=strength(r,p);
    if(!s.value||!s.metric||!s.detail)return null;
    return {kind:'records',theme:'violet',eyebrow:'DEIN BESTER BELEGTER TAG',title:'Ein Moment zum Merken.',records:[{value:s.value,label:s.label,date:s.detail,metric:s.metric}],text:''};
  }
  function dartScene(r,facts,teamMode){
    const title=teamMode?'Unser Dartjahr.':'Dein Dartjahr.';
    const games=teamMode?r.dartTeamGames:facts[0]?.value;
    if(!(games>0)||!facts.length)return null;
    // V7 selects at most one darts story: exceptional three-dart scoring,
    // a verified positive checkout/short leg, or the pre-existing gap.
    const spectacularRound=r.personalStoryVersion>=6&&facts.some(f=>(f.spotlight?.best?.score||0)>=140);
    if(r.personalStoryVersion>=6&&!spectacularRound){
      const picks=r.facts.filter(f=>f.provider==='dart-achievements'&&(teamMode?f.team:(f.player===facts[0]?.player&&(f.personal||f.team))));
      const chosen=picks.slice().sort((a,b)=>b.priority-a.priority||b.date.localeCompare(a.date)||a.achievementId.localeCompare(b.achievementId,"de",{numeric:true}))[0];
      if(chosen){
        const equal=picks.filter(f=>f.metric===chosen.metric&&f.mode===chosen.mode&&f.value===chosen.value);
        const names=[...new Set(equal.map(f=>f.player))],fast=chosen.metric==='dartsUsed';
        const subtitle=teamMode?names.join(' & ')+(names.length===1?' · '+shortDate(chosen.date):''):'Am '+shortDate(chosen.date);
        return {kind:'dartHighlight',theme:fast?'lime':'sky',eyebrow:fast?'DARTS · IN REKORDZEIT':'DARTS · EIN STARKES FINISH',title,
          dart:{score:chosen.value,achievement:chosen.metric,subtitle,summary:chosen.mode+' · '+(chosen.team?'All-Time-Bestwert im Team':'Persönliche All-Time-Bestmarke')},
          tiles:[[n(games),'gespeicherte Dartpartien'],[chosen.mode,'Spielmodus']],
          text:fast?'So wenige tatsächlich geworfene Darts vom Start bis genau auf 0. Auch Fehlwürfe und Busts zählen mit.':
            'So viele Restpunkte wurden in einer Aufnahme auf genau 0 gebracht.'+(names.length===1&&chosen.route?.length?' Wurffolge: '+chosen.route.join(' · ')+'.':'')};
      }
    }
    // V6 only: let a rare, verified, unwanted all-time record tell the darts
    // story instead of adding another slide or ridiculing anyone in an award.
    if(r.personalStoryVersion>=5&&!spectacularRound){
      const unique=new Map(facts.flatMap(f=>f.checkoutGaps||[]).map(g=>[g.id,g]));
      const gaps=[...unique.values()].sort((a,b)=>b.remaining/Number(b.mode)-a.remaining/Number(a.mode)||a.date.localeCompare(b.date)||a.id.localeCompare(b.id,"de",{numeric:true}));
      const gap=gaps[0];
      if(gap){
        const equal=gaps.filter(g=>g.mode===gap.mode&&g.remaining===gap.remaining);
        const names=[...new Set(equal.flatMap(g=>g.lastPlayers))];
        const description=equal.length>1
          ?names.join(" & ")+" teilen sich diesen All-Time-Wert."
          :teamMode?gap.lastPlayers.join(" & ")+" · "+shortDate(gap.date):"Am "+shortDate(gap.date);
        const tie=gap.tied?"All-Time-Bestmarke eingestellt.":"Neuer All-Time-Höchstwert.";
        return {kind:'dartHighlight',theme:'sky',eyebrow:'DARTS · DER REKORD, DEN KEINER WILL',title,
          dart:{score:gap.remaining,gap:true,subtitle:description,summary:gap.mode+' · '+tie},
          tiles:[[n(games),'gespeicherte Dartpartien'],[""+gap.mode,"Spielmodus"]],
          text:equal.length>1?"Der höchste Restpunktestand beim ersten Checkout. Spätere Würfe und Endplatzierungen zählen nicht."
            :gap.winner+" checkte zuerst aus. So viele Restpunkte hatte der Letzte in genau diesem Moment. Spätere Würfe zählen nicht."};
      }
    }
    const bests=facts.map(f=>f.spotlight?.best).filter(Boolean).sort((a,b)=>b.score-a.score||a.date.localeCompare(b.date)||a.player.localeCompare(b.player));
    const best=bests[0];
    const count75=facts.reduce((s,f)=>s+(f.spotlight?.count75||0),0);
    const ties=best?bests.filter(b=>b.score===best.score).map(b=>b.player):[];
    const sub=best?(teamMode?best.player+' am '+shortDate(best.date):'Am '+shortDate(best.date)):'';
    const stats=[[n(games),'gespeicherte Dartpartien']];
    if(count75)stats.push([n(count75),'Drei-Dart-Runden mit mindestens 75 Punkten']);
    else if(!teamMode)stats.push([n(facts[0].wins),'Siege']);
    const tieNote=ties.length>1?' Auch '+ties.filter(x=>x!==best.player).join(', ')+' erzielte'+(ties.length>2?'n':'')+' diese Punktzahl.':'';
    return {kind:'dartHighlight',theme:'sky',eyebrow:'DARTS · JAHRESHIGHLIGHT',title,
      dart:best?{score:best.score,values:best.values,subtitle:sub,summary:teamMode?'Eure beste aufgezeichnete Runde mit drei Darts.':'Deine beste aufgezeichnete Runde mit drei Darts.'}:null,
      tiles:stats,text:best?(count75?'Eine Partie besteht aus vielen Runden. Gezählt wurden nur gültige Drei-Dart-Runden aus 301/501 mit gespeicherten Einzelwürfen.':'Die Bestmarke stammt aus den gültigen Drei-Dart-Runden mit gespeicherten Einzelwürfen in 301/501.')+tieNote:'Aus den gespeicherten Ergebnissen aller Modi.'};
  }
  function personalV3(r,name){
    const p=r.players.find(p=>p.name===name);if(!p)throw Error('Spieler fehlt im Archiv');
    const base=personalV2(r,name);
    const award=r.awards.find(a=>a.player===name);
    const next=base.filter(s=>!['ring','together','records','games','award','finale'].includes(s.kind));
    const spotlight=shareScene(r,p),i=next.findIndex(s=>s.kind==='chart');
    if(spotlight)next.splice(i>=0?i+1:Math.min(2,next.length),0,spotlight);
    const dart=dartScene(r,r.facts.filter(f=>f.player===name&&f.provider==='dart'),false);
    if(dart)next.push(dart);
    if(award&&!['welcome','activeDays','comeback'].includes(award.key))next.push(base.find(s=>s.kind==='award'));
    next.push(base.at(-1));
    return next.filter(Boolean);
  }
  function teamV3(r){
    const t=r.team,names=r.players.map(p=>p.name),scenes=[{kind:'intro',theme:'violet',eyebrow:'UNSER WRC WRAPPED · '+r.year,title:'Ein Team.\nViele Geschichten.',names,text:'Was ihr gemeinsam bewegt habt – und die Momente, die dieses Jahr besonders machen.'}];
    const totals=Object.keys(labels).filter(k=>t[k]>0).map(k=>[metricValue(k,t[k]),labels[k]]);
    if(totals.length||t.points>0)scenes.push({kind:'overview',theme:'lime',eyebrow:'EURE JAHRESBILANZ',title:'Das haben wir zusammen geschafft.',value:t.points,decimals:1,unit:'WRC-Punkte',tiles:totals,text:t.giftPoints?'Inklusive '+n(t.giftPoints,1)+' Geschenkpunkte.':''});
    const months=new Map();
    for(const p of r.players)for(const m of p.editorial?.months||[])months.set(m.month,(months.get(m.month)||0)+m.points);
    const sorted=[...months].sort((a,b)=>a[0].localeCompare(b[0]));
    if(sorted.filter(([,v])=>v>0).length>=2){
      const [best,points]=sorted.reduce((a,b)=>a[1]>=b[1]?a:b);
      const last=r.through.slice(0,7),partial=Number(r.through.slice(8))<new Date(Date.UTC(+last.slice(0,4),+last.slice(5,7),0)).getUTCDate();
      scenes.push({kind:'chart',theme:'sky',eyebrow:'EUER JAHR IM VERLAUF',title:'Euer stärkster Monat: '+monthName(best)+'.',chart:{unit:'Gemeinsame Aktivitätspunkte',items:sorted.map(([m,v])=>({label:shortMonth(m)+(partial&&m===last?'*':''),value:v,highlight:m===best}))},text:n(points,1)+' Aktivitätspunkte zusammen. Vergleich der detailliert erfassten Monate.'+(r.year===2026?' Februar–April nur als Sammelwert.':'')+(partial?' * Letzter Monat bis '+shortDate(r.through)+'.':'')});
    }
    const strengths=r.players.map(p=>strength(r,p));
    if(strengths.some(s=>s.value))scenes.push({kind:'strengths',theme:'gold',eyebrow:'DAS MACHT UNS AUS',title:'Jeder bringt etwas ein.',strengths,text:'Je ein persönlicher Schwerpunkt. Prozentwerte zeigen den Anteil an euren addierten persönlichen Jahreswerten in der jeweiligen Disziplin.'});
    const arena=r.facts.filter(f=>f.provider==='arena'&&f.occasions?.includes('team-wrapped'));
    const tiles=[];
    if(arena.length)tiles.push([n(arena.length),'erreichte persönliche Challenge-Ziele']);
    if(t.patches)tiles.push([n(t.patches),'neue Abzeichen']);
    if(t.streakEarned)tiles.push([n(t.streakEarned),'verdiente Bonustage']);
    if(!tiles.length&&t.dailyCount>0)tiles.push([n(t.dailyCount),'erfolgreiche Tagesaufgaben']);
    const completed=[...new Set(arena.map(f=>String(f.text||'').replace(/\s·\s\d{4}-\d{2}-\d{2}$/,'')))].filter(Boolean).slice(0,2);
    if(tiles.length)scenes.push({kind:'milestones',theme:'ember',eyebrow:'MEHR ALS PUNKTE',title:'Gemeinsam etwas erreichen.',tiles:tiles.slice(0,3),text:completed.length?'Unter anderem: '+completed.join(' · ')+'.':''});
    const dart=dartScene(r,r.facts.filter(f=>f.provider==='dart'),true);
    if(dart)scenes.push(dart);
    scenes.push({kind:'finale',theme:'heart',eyebrow:'UNSER WRC-JAHR · '+r.year,title:'Auf uns.\nBis zum nächsten Kapitel.',names,text:'Vier unterschiedliche Wege, eine gemeinsame Geschichte. Schön, dass es euch gibt.',signature:'Wursti & Bertha 🌭❤️'});
    return scenes;
  }
  // V4: one editorial comparison, independently selected for each player and
  // for the team. No increase is invented if all values have fallen.
  function comparisonScene(c,teamMode){
    if(!c)return null;
    const units={steps:'Schritte',bike:'Kilometer auf dem Rad',squats:'Kniebeugen',pushups:'Liegestütze',exercises:'Übungseinheiten'};
    const label=units[c.metric],decimals=c.metric==='bike'?1:0;
    const range=shortDate(c.from)+' – '+shortDate(c.through);
    const period='Jeweils '+range+(c.leapDayExcluded?' (ohne 29. Februar)':'')+'. Vergleich der gespeicherten Werte im selben Zeitraum.';
    const scope=teamMode?'Euer':'Dein';
    const growth=c.mode==='growth',fresh=c.mode==='new';
    return {kind:'yearCompare',theme:'lime',eyebrow:'IM VERGLEICH ZUM VORJAHR',title:growth?scope+' Plus zum Vorjahr.':fresh?'Dieses Jahr neu dabei.':'Zwei Jahre in Bewegung.',
      comparison:{metric:c.metric,unit:label,prior:c.prior,current:c.current,previous:c.previous,year:c.year,decimals,
        headline:growth?(c.percent>0?'+'+n(c.percent,1)+' %':'+'+n(c.delta,decimals)):fresh?n(c.current,decimals):n(c.prior+c.current,decimals),
        detail:growth?(c.percent>0?'+'+n(c.delta,decimals)+' '+label:label+' mehr'):fresh?label+' erstmals im Vergleichszeitraum erfasst':label+' in beiden Zeiträumen zusammen'},
      text:period};
  }
  function includeComparison(scenes,comparison,cap){
    if(!comparison)return scenes;
    const out=scenes.slice();
    // A generic milestone panel is the first editorial slot to give way.
    // Keep the award, darts highlight, portrait, and finale untouched.
    if(out.length>=cap){const i=out.findIndex(s=>s.kind==='milestones');if(i>=0)out.splice(i,1);}
    const i=out.findIndex(s=>s.kind==='overview');
    out.splice(i>=0?i+1:Math.min(1,out.length),0,comparison);
    return out;
  }
  function personal(r,name){
    if(r.personalStoryVersion>=4){const p=r.players.find(p=>p.name===name);return includeComparison(personalV3(r,name),comparisonScene(p?.yearComparison,false),8);}
    return r.personalStoryVersion>=3?personalV3(r,name):r.personalStoryVersion===2?personalV2(r,name):personalV1(r,name);
  }
  function team(r){if(r.personalStoryVersion>=4)return includeComparison(teamV3(r),comparisonScene(r.team.yearComparison,true),7);if(r.personalStoryVersion>=3)return teamV3(r);const t=r.team;
    const scenes=[{kind:'intro',theme:'violet',eyebrow:'UNSER WRC WRAPPED · '+r.year,title:'Die Truppe.\nDie Zahlen.\nDie Eskalation.',text:'Die große Wurstrand-Gala. Ohne roten Teppich. Dafür mit erstaunlich viel Bewegung.',names:r.players.map(p=>p.name)},
      {kind:'number',theme:'lime',eyebrow:'ZUSAMMEN ZIEMLICH WEIT',title:'Das waren\nWIR.',value:t.steps,unit:'gemeinsame Schritte',text:'Jeder davon ein kleiner Beitrag. Zusammen eine verdammt große Zahl.'},
      {kind:'journey',theme:'sky',eyebrow:'DIE GEMEINSAME TOUR',title:'Der Wurstrand\nrollt.',value:t.bike,decimals:1,unit:'Kilometer auf dem Fahrrad',text:t.bike>=100?`Das entspricht ${n(t.bike/100,1)} Touren à 100 Kilometer. Rein rechnerisch. Die Pausen sind eure Sache.`:'Jeder gespeicherte Kilometer gehört in diese Geschichte.'},
      {kind:'split',theme:'ember',eyebrow:'VIELE EINZELNE TAGE. EIN TEAM.',title:'Nicht allein.\nZusammen.',tiles:[[n(t.points,1),'WRC-Punkte'],[n(t.calendarDays),'aktive Kalendertage'],[n(t.activeDays),'Spieler-Aktivitätstage']],text:'Kalendertage zählen jeden Tag einmal. Spieler-Aktivitätstage zählen jeden aktiven Spieler an diesem Tag.'}];
    if(t.activeDays>0&&t.calendarDays>0)scenes.push({kind:'split',theme:'sky',eyebrow:'ZUSAMMEN IM ALLTAG',title:'Vier Menschen.\\nViele kleine Schritte.',tiles:[[n(t.activeDays/t.calendarDays,2),'aktive Spieler je aktivem Kalendertag'],[n(t.steps/t.activeDays),'Schritte je Spieler-Aktivitätstag']],text:'Rechnerische Durchschnitte aus den dokumentierten Aktivitätstagen, keine Schätzung fehlender Einträge.'});
    r.awards.forEach((a,i)=>scenes.push({kind:'award',theme:['gold','violet','sky','ember'][i%4],eyebrow:`AUFTRITT ${i+1} · DIESE BÜHNE GEHÖRT DIR`,title:a.title,name:a.player,value:a.value,unit:a.unit,text:a.joke,reveal:['title','stat','envelope'][i%3]}));
    if(t.patches||t.streakEarned)scenes.push({kind:'split',theme:'gold',eyebrow:'BEWEISE STATT BEHAUPTUNGEN',title:'Verdient.\nNicht geschätzt.',tiles:[[n(t.patches),'neue Patches'],[n(t.streakEarned),'verdiente Bonustage']],text:`${t.dailyCount===null?'Dailys sind für diesen Stand nicht verfügbar.':n(t.dailyCount)+' erfolgreiche Dailys kommen dazu.'}`});
    const halloween=r.facts.filter(f=>f.provider==='halloween'&&f.occasions?.includes('team-wrapped'));if(halloween.length)scenes.push({kind:'split',theme:'violet',eyebrow:'31. OKTOBER · DIE AKTEN SIND ECHT',title:'Vier Türen.\nEin Schicksal.',tiles:halloween.map(f=>[n(f.value),f.player+' · geöffnete Türen']),text:halloween.map(f=>f.text).join(' ')});
    const eggs=r.facts.filter(f=>f.provider==='spring-easter'&&f.occasions?.includes('team-wrapped'));if(eggs.length)scenes.push({kind:'split',theme:'lime',eyebrow:'OSTERN · GEMEINSAM GESUCHT',title:'Acht Eier.\nVier Wurstrandler.',tiles:eggs.map(f=>[n(f.value),f.player+' · eigene Eier']),text:'Bestätigte Funde aus der gemeinsamen Eiersuche. Jedes eigene Ei brachte genau einen Feiertagspunkt.'});
    const dart=r.facts.filter(f=>f.provider==='dart'&&f.occasions?.includes('team-wrapped'));
    if(dart.length)scenes.push({kind:'split',theme:'sky',eyebrow:'AM OCHE · GEMEINSAM',title:'Unser Dartjahr.',tiles:dart.map(f=>[n(f.value),f.player+' · Partien / '+n(f.wins)+' Siege']),text:'Gespeicherte Spieler-Partien (alle Modi), keine Addition gemeinsamer Partien als Teamgesamtzahl.'});
    const extras=r.facts.filter(f=>f.provider!=='dart'&&f.provider!=='arena'&&f.provider!=='spring-easter'&&f.provider!=='halloween'&&f.provider&&f.occasions?.includes('team-wrapped'));if(extras.length)scenes.push({kind:'split',theme:'sky',eyebrow:'MEHR ALS FITNESS',title:'Auch am\nSpieltisch.',tiles:extras.slice(0,4).map(f=>[n(f.value),`${f.player} · ${f.unit}`]),text:'Gespeicherte Partien im selben Jahreszeitraum. Keine geschätzten Siege.'});
    const arena=r.facts.filter(f=>f.provider==='arena'&&f.occasions?.includes('team-wrapped'));if(arena.length)scenes.push({kind:'split',theme:'gold',eyebrow:'DIE CHALLENGE-ARENA',title:'Gemeinsam anfangen.\nZiele erreichen.',tiles:r.players.map(p=>[n(arena.filter(f=>f.player===p.name).length),p.name+' · erreichte Ziele']),text:'Bewusste Teilnahmen mit belegtem Abschluss bis zum Jahresstichtag. Ohne zusätzliche WRC-Punkte.'});
    scenes.push({kind:'finale',theme:'heart',eyebrow:`DAS WAR UNSER WRC-JAHR ${r.year}`,title:'Völlig bekloppt.\nZiemlich großartig.',names:r.players.map(p=>p.name),text:'Verrückte Zahlen. Große und kleine Momente. Und eine Truppe, die immer wieder zusammenkommt. Wir feiern euch alle. Auf das nächste Kapitel – und auf uns.',signature:'Wursti & Bertha 🌭❤️'});return curate(scenes,r.year);
  }
  function curate(scenes,year){
    const out=[];
    for(const scene of scenes){
      if(['number','journey'].includes(scene.kind)&&!(Number(scene.value)>0))continue;
      if(scene.kind==='award'){out.push({...scene,collectible:true,edition:year});continue;}
      if(scene.tiles&&scene.tiles.length>2){
        const tiles=scene.tiles.filter(([v])=>v!=='0');
        for(let i=0;i<tiles.length;i+=2)out.push({...scene,tiles:tiles.slice(i,i+2),text:i===0?scene.text:'',eyebrow:i===0?scene.eyebrow:scene.eyebrow+' · WEITER'});
      }else out.push(scene);
    }
    return out;
  }
  root.WRCWrappedStory=Object.freeze({personal,team});
})(typeof window==='undefined'?globalThis:window);
