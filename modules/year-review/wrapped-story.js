/* Pure dramaturgy: only facts from the shared, dated archive enter a show. */
(function(root){
  'use strict';
  const n=(v,d=0)=>Number(v||0).toLocaleString('de-DE',{maximumFractionDigits:d});
  const stamp=d=>new Date(d+'T12:00:00Z').toLocaleDateString('de-DE',{timeZone:'UTC'});
  function personal(r,name){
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
  function team(r){const t=r.team;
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
