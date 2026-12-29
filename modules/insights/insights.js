/* Shared, read-only occasion facts. Version 1 is retained for frozen Wrapped archives. */
(function(root){
  'use strict';
  const providers = new Map();
  const fmt=(n,d=0)=>Number(n||0).toLocaleString('de-DE',{maximumFractionDigits:d});
  const dateOK=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')&&!Number.isNaN(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
  const distance=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000);
  const round=n=>Math.round(n*1000)/1000;
  function register(id, provider){if(providers.has(id))throw Error('Duplicate insight provider: '+id);providers.set(id,provider);}
  function build(options){
    const {year,through,players,score,clean,streakCore,clubDefinitions=[]}=options;
    if(!dateOK(through)||!Number.isInteger(year)||typeof score!=='function'||typeof clean!=='function')throw Error('Incomplete insight context');
    const start=year+'-01-01',end=[through,year+'-12-31'].sort()[0];
    const archive=clean((options.entries||[]).filter(e=>dateOK(e.date)&&e.date<=end)).sort((a,b)=>a.date.localeCompare(b.date)||a.person.localeCompare(b.person));
    const inYear=d=>dateOK(d)&&d>=start&&d<=end;
    const history=year===2026&&end>='2026-04-30'?(options.history||{}):{};
    const members=[...new Set(players)];
    const result={version:1,year,through:end,players:[],team:{},facts:[]};
    for(const name of members){
      const all=archive.filter(e=>e.person===name),own=all.filter(e=>inYear(e.date));
      const h=history.players?.[name]||{};
      const activity=own.filter(e=>score(e).total>0);
      const p={name,year,through:end,steps:+h.steps||0,bike:+h.bike||0,squats:+h.squats||0,pushups:+h.pushups||0,exercises:+h.exercises||0,trainingPoints:+h.points||0,bonusDays:+h.bonusCount||0,bonusPoints:+h.bonusPoints||0,activeDays:activity.length,activityStreak:0,streakEarned:0,bonusStreak:0,carriedIn:0,patches:[],records:[],months:[],dailyCount:null,bestDay:null,comeback:null,historical:!!h.points};
      let run=0,previous=null;const monthMap=new Map();
      for(const e of own){const scored=score(e);for(const key of ['steps','bike','squats','pushups'])p[key]+=Number(e[key])||0;p.exercises+=e.exercise?1:0;p.trainingPoints+=scored.total;p.bonusDays+=scored.bonus>0?1:0;p.bonusPoints+=scored.bonus;
        if(scored.total>0){run=previous&&distance(previous,e.date)===1?run+1:1;p.activityStreak=Math.max(p.activityStreak,run);if(previous&&distance(previous,e.date)>=15&&(!p.comeback||distance(previous,e.date)-1>p.comeback.pause))p.comeback={date:e.date,pause:distance(previous,e.date)-1};previous=e.date;}
        if(scored.total>0&&(!p.bestDay||scored.total>p.bestDay.points))p.bestDay={date:e.date,points:scored.total};
        const month=e.date.slice(0,7),m=monthMap.get(month)||{month,points:0,days:0};m.points+=scored.total;m.days+=scored.total>0?1:0;monthMap.set(month,m);
      }
      p.months=[...monthMap.values()].map(m=>({...m,points:round(m.points)}));
      p.bestMonth=[...p.months].sort((a,b)=>b.points-a.points||a.month.localeCompare(b.month))[0]||null;
      const ledger=(options.bonuses||[]).filter(g=>g.recipient===name&&inYear(g.gift_date));
      p.giftPoints=ledger.reduce((s,g)=>s+(+g.points||0),0);p.points=round(p.trainingPoints+p.giftPoints);p.bike=round(p.bike);
      if(Array.isArray(options.dailys))p.dailyCount=new Set(options.dailys.filter(d=>d.player===name&&inYear(d.completed_date)).map(d=>d.completed_date+':'+d.daily_id)).size;
      if(streakCore&&end>=streakCore.START){
        // Replay all prior history once, then project only this year's earned days.
        const state=streakCore.calculate(archive,name,end,score,options.streakRulesVersion ?? 2),days=state.days.filter(d=>inYear(d.date));
        let earned=0,series=null;
        for(const d of days){if(d.seriesStart!==series){earned=0;series=d.seriesStart;}if(d.status==='bonus'){earned++;p.streakEarned++;p.bonusStreak=Math.max(p.bonusStreak,earned);}}
        p.carriedIn=state.days.filter(d=>d.date<start).at(-1)?.current||0;
        p.patches=state.patches.filter(x=>inYear(x.date)).map(x=>({kind:'bonus',name:x.milestone+' Bonustage',date:x.date,value:x.milestone,seriesStart:x.seriesStart}));
        const priorRecord=Math.max(0,...state.days.filter(d=>d.date<start).map(d=>d.current));
        const yearRecord=Math.max(0,...days.filter(d=>d.status==='bonus').map(d=>d.current));
        if(yearRecord>priorRecord)p.streakRecord={value:yearRecord,date:days.find(d=>d.current===yearRecord)?.date,carried:priorRecord>0};
      }
      for(const club of clubDefinitions){for(const tier of club.tiers){const first=all.find(e=>(+e[club.metric]||0)>=tier.threshold);if(first&&inYear(first.date))p.patches.push({kind:'sport',name:tier.title,date:first.date,value:tier.threshold,metric:club.metric});}}
      // These are records of the detailed archive, not unprovable lifetime records.
      for(const metric of ['steps','bike','squats','pushups','points']){let best=0;for(const e of all){const value=metric==='points'?score(e).total:(+e[metric]||0);if(value>best){if(inYear(e.date)&&best>0)p.records.push({metric,date:e.date,value,previous:best});best=value;}}}
      const prev=all.filter(e=>e.date>=`${year-1}-01-01`&&e.date<=`${year-1}${end.slice(4)}`);
      if(prev.length&&own.length){const old=prev.reduce((s,e)=>s+score(e).total,0);if(old>0)p.previousYear={points:round(old),current:round(own.reduce((s,e)=>s+score(e).total,0)),delta:round(own.reduce((s,e)=>s+score(e).total,0)-old),days:prev.length,partial:true};}
      const months=p.months.filter(m=>m.days>=7);if(months.length>=2){const first=months[0],last=months.at(-1),a=first.points/first.days,b=last.points/last.days;if(b>a*1.1)p.improvement={from:first.month,to:last.month,percent:Math.round((b/a-1)*100),basis:'Punkte je aktivem Tag; mindestens 7 aktive Tage je Monat'};}
      result.players.push(p);
    }
    const t=result.team;for(const key of ['steps','bike','squats','pushups','exercises','points','trainingPoints','giftPoints','activeDays','bonusDays','bonusPoints','streakEarned'])t[key]=round(result.players.reduce((sum,p)=>sum+p[key],0));
    // Existing legacy team totals are authoritative where individual legacy sums differ.
    for(const key of ['steps','bike','squats','pushups','exercises'])if(history.team&&Number.isFinite(history.team[key]))t[key]=round(t[key]-result.players.reduce((s,p)=>s+(+history.players?.[p.name]?.[key]||0),0)+history.team[key]);
    if(history.team?.points){const correction=history.team.points-result.players.reduce((s,p)=>s+(+history.players?.[p.name]?.points||0),0);t.points=round(t.points+correction);t.trainingPoints=round(t.trainingPoints+correction);}
    t.calendarDays=new Set(archive.filter(e=>members.includes(e.person)&&inYear(e.date)&&score(e).total>0).map(e=>e.date)).size;
    t.dailyCount=Array.isArray(options.dailys)?result.players.reduce((s,p)=>s+p.dailyCount,0):null;t.patches=result.players.reduce((s,p)=>s+p.patches.length,0);t.records=result.players.reduce((s,p)=>s+p.records.length,0);
    for(const p of result.players){for(const [id,value,unit] of [['steps',p.steps,'Schritte'],['bike',p.bike,'km auf dem Rad'],['bonus-series',p.bonusStreak,'verdiente Bonustage in einer Serie'],['patches',p.patches.length,'neue Patches']])if(value>0)result.facts.push({id,player:p.name,from:start,through:end,value,unit,occasions:['birthday','christmas','personal-wrapped','team-wrapped','honor','message']});}
    for(const [id,provider] of providers){const facts=provider({result,archive,inYear,options});for(const f of facts||[])if(members.includes(f.player)&&Number.isFinite(f.value)&&f.value>0&&(!f.date||inYear(f.date)||(!options.archiveVersion&&f.scope==="occasion-window"&&dateOK(f.date)&&f.date<=end)))result.facts.push({...f,provider:id});}
    result.awards=awards(result);
    if(options.personalStoryVersion>=2){
      personalEditorial(result,archive,score);
      result.personalStoryVersion=options.personalStoryVersion;
      if(options.personalStoryVersion>=3){
        const ids=new Set((options.games||[]).filter(g=>g.kind==='dart'&&members.includes(g.player)&&inYear(g.date)&&g.place>=1&&g.place<=6).map(g=>String(g.id)));
        result.dartTeamGames=ids.size;
      }
      if(options.personalStoryVersion>=4&&year>=2027)yearComparison(result,archive);
    }
    return result;
  }
  // V4 editorial only: compare raw, deduplicated movement from equivalent
  // detailed calendar periods inside THIS frozen snapshot. No made-up history,
  // gifts, bonus-rule changes, or active-day counts influence this selection.
  const comparisonMetrics={
    steps:{minimum:100000,gain:10000},bike:{minimum:50,gain:15},
    squats:{minimum:100,gain:50},pushups:{minimum:100,gain:50},
    exercises:{minimum:12,gain:5}
  };
  function yearComparison(result,archive){
    const y=result.year,previous=y-1,md=result.through.slice(5);
    // Daily rows only exist from 1 May 2026. Historic Feb–Apr aggregates
    // have no matched day-by-day basis; do not compare a full year with them.
    const startMD=previous===2026?'05-01':'01-01';
    const oldFrom=previous+'-'+startMD,oldThrough=previous+'-'+md;
    const from=y+'-'+startMD,through=result.through;
    if(from>through||!dateOK(oldThrough))return;
    const keys=Object.keys(comparisonMetrics),persons=result.players.map(p=>p.name);
    const total=()=>Object.fromEntries(keys.map(k=>[k,0]));
    function sum(name,a,b){
      const values=total();let recorded=false;
      for(const row of archive){
        // Keep equal numbers of calendar dates, including in leap-year pairs.
        if(row.person!==name||row.date<a||row.date>b||row.date.slice(5)==='02-29')continue;
        recorded=true;
        for(const k of keys)values[k]+=k==='exercises'?Number(!!row.exercise):Math.max(0,Number(row[k])||0);
      }
      values.bike=round(values.bike);
      return {recorded,values};
    }
    const pairs=persons.map(name=>({name,old:sum(name,oldFrom,oldThrough),now:sum(name,from,through)}));
    function select(before,after,multiplier=1){
      const dated={previous,year:y,oldFrom,oldThrough,from,through,leapDayExcluded:startMD<='02-29'&&md>='02-29'&&(dateOK(y+'-02-29')||dateOK(previous+'-02-29'))};
      const data=keys.map(metric=>{
        const prior=round(before[metric]),current=round(after[metric]),delta=round(current-prior);
        const {minimum,gain}=comparisonMetrics[metric];
        return {metric,prior,current,delta,minimum:minimum*multiplier,gain:gain*multiplier};
      });
      const growth=data.filter(x=>x.prior>=x.minimum&&x.delta>=x.gain)
        .sort((a,b)=>b.delta/b.prior-a.delta/a.prior||b.delta/b.gain-a.delta/a.gain||a.metric.localeCompare(b.metric))[0];
      if(growth)return {...dated,...growth,mode:'growth',percent:Math.round(growth.delta/growth.prior*1000)/10};
      // A genuinely new discipline is also a nice story – never divide by zero.
      const fresh=data.filter(x=>x.prior===0&&x.current>=x.minimum)
        .sort((a,b)=>b.current/b.minimum-a.current/a.minimum||a.metric.localeCompare(b.metric))[0];
      if(fresh)return {...dated,...fresh,mode:'new'};
      // No significant improvement? Celebrate the two-year contribution,
      // with the exact two values. Never present a decrease as an increase.
      const sustained=data.filter(x=>x.prior>0&&x.current>0&&x.prior+x.current>=x.minimum)
        .sort((a,b)=>Math.min(b.prior,b.current)/b.minimum-Math.min(a.prior,a.current)/a.minimum||a.metric.localeCompare(b.metric))[0];
      return sustained?{...dated,...sustained,mode:'together'}:null;
    }
    for(const pair of pairs){
      if(!pair.old.recorded||!pair.now.recorded)continue;
      const comparison=select(pair.old.values,pair.now.values);
      if(comparison)result.players.find(p=>p.name===pair.name).yearComparison=comparison;
    }
    // A team comparison is only meaningful with the same represented roster
    // in both periods; never inflate it by mixing a new/missing member.
    if(pairs.length&&pairs.every(p=>p.old.recorded&&p.now.recorded)){
      const teamTotal=side=>Object.fromEntries(keys.map(k=>[k,round(pairs.reduce((s,p)=>s+p[side].values[k],0))]));
      const comparison=select(teamTotal('old'),teamTotal('now'),pairs.length);
      if(comparison)result.team.yearComparison=comparison;
    }
  }
  // Personal show V2 is a presentation projection of the SAME frozen source.
  // Never changes the historical scoring, awards, other occasions or the shared archive.
  function personalEditorial(result,archive,score){
    const from=result.year===2026?result.year+'-05-01':result.year+'-01-01';
    const through=result.through;
    const days=Math.max(0,distance(from,through)+1);
    const members=new Set(result.players.map(p=>p.name));
    const rows=archive.filter(e=>members.has(e.person)&&e.date>=from&&e.date<=through);
    const byDate=new Map();
    for(const e of rows){
      if(score(e).total<=0)continue;
      if(!byDate.has(e.date))byDate.set(e.date,new Set());
      byDate.get(e.date).add(e.person);
    }
    const metrics=['steps','bike','squats','pushups'];
    const types=e=>Number(+e.steps>0)+Number(+e.bike>0)+Number(+e.squats>0||+e.pushups>0)+Number(!!e.exercise);
    for(const p of result.players){
      const own=rows.filter(e=>e.person===p.name);
      const active=own.filter(e=>score(e).total>0);
      const dates=[...new Set(active.map(e=>e.date))];
      const monthMap=new Map();
      for(const e of own){
        const m=e.date.slice(0,7),data=monthMap.get(m)||{month:m,points:0,steps:0,bike:0,squats:0,pushups:0,exercises:0,contribution:{steps:0,bike:0,squats:0,pushups:0,exercises:0}};
        const s=score(e);data.points+=s.total;
        for(const k of metrics)data[k]+=+e[k]||0;
        data.exercises+=e.exercise?1:0;
        for(const [k,part] of [['steps','stepPts'],['bike','bikePts'],['squats','squatPts'],['pushups','pushPts'],['exercises','exercisePts']])data.contribution[k]+=Number(s[part])||0;
        monthMap.set(m,data);
      }
      const months=[];
      for(let m=from.slice(0,7);m<=through.slice(0,7);){
        const data=monthMap.get(m)||{month:m,points:0,steps:0,bike:0,squats:0,pushups:0,exercises:0,contribution:{}};
        months.push({...data,points:round(data.points),bike:round(data.bike)});
        const next=new Date(m+'-01T12:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);m=next.toISOString().slice(0,7);
      }
      const peaks=metrics.flatMap(metric=>{
        const top=own.reduce((best,e)=>+e[metric]>(+best?.[metric]||0)?e:best,null);
        return top?[{metric,date:top.date,value:round(+top[metric])}]:[];
      });
      p.editorial={from,through,days,activeDays:dates.length,
        sharedDays:dates.filter(d=>byDate.get(d)?.size>=2).length,
        allTeamDays:dates.filter(d=>byDate.get(d)?.size===members.size&&members.size>=2).length,
        variedDays:active.filter(e=>types(e)>=2).length,
        months,peaks};
    }
    result.personalStoryVersion=2;
  }
  function awards(result){
    const definitions=[['bonusStreak',7,['Der Glutminister','Die ewige Grillwache'],'verdiente Bonustage in einer Serie','Bertha hat den Feuerlöscher vorsorglich weggeräumt.'],['bike',1,['Die Kettenreaktion','Der Sattel-Souverän'],'Kilometer auf dem Rad','Dein Sattel hat einen Urlaubsantrag eingereicht.'],['steps',1,['Der Sohlen-Sprinter','Die wandernde Wurst'],'Schritte','Selbst deine Schuhe möchten kurz sitzen.'],['dailyCount',1,['Der Missionsmeister','Der Daily-Detektiv'],'erfolgreiche Dailys','Auftrag erledigt. Bertha hatte nichts anderes erwartet.'],['exercises',1,['Der Trainings-Taktgeber','Die Übungs-Instanz'],'Übungseinheiten','Die Ausrede war da. Du warst trotzdem aktiv.'],['activeDays',2,['Der Wiederkommer','Die WRC-Konstante'],'aktive Tage','Immer wieder da. Genau davon lebt der Wurstrand.']];
    const picks=[];for(const p of result.players){for(const [key,min,titles,unit,joke] of definitions){if(p[key]>=min){const max=Math.max(...result.players.map(x=>x[key]||0));picks.push({player:p.name,key,value:p[key],unit,title:titles[result.year%titles.length],joke,strength:p[key]/max+(key==='bonusStreak'?.12:0)});}}if(p.comeback)picks.push({player:p.name,key:'comeback',value:p.comeback.pause,unit:'Tage Pause vor deiner Rückkehr',title:'Die Wiederauferstehung',joke:'Der Wurstrand hatte die Bühne für dich freigehalten.',strength:.95,date:p.comeback.date});}
    picks.sort((a,b)=>b.strength-a.strength||a.player.localeCompare(b.player)||a.key.localeCompare(b.key));
    const used=new Set(),chosen=new Map();for(const pick of picks)if(!chosen.has(pick.player)&&!used.has(pick.key)){chosen.set(pick.player,pick);used.add(pick.key);}
    return result.players.map((p,i)=>chosen.get(p.name)||{player:p.name,key:'welcome',title:['Ein Platz am Feuer','Teil dieser Truppe','Mitten im Wurstrand','Unser vierter Musketier'][i%4],value:null,unit:'',joke:p.activeDays?`${fmt(p.activeDays)} ${p.activeDays===1?'aktiver Tag hat':'aktive Tage haben'} dieses Jahr mitgeschrieben. Danke dafür.`:'Für diesen Zeitraum liegt keine belegte Aktivität vor. Dein Platz in der Runde bleibt trotzdem deiner.'});
  }
  register('games', ({result,inYear,options}) => {
    if(!Array.isArray(options.games))return [];
    return result.players.flatMap(p=>{
      const games=new Map(options.games.filter(g=>(!(options.archiveVersion>=5)||g.kind==='uno')&&g.player===p.name&&inYear(g.date)&&g.place>=1&&g.place<=6).map(g=>[g.kind+':'+g.id,g]));
      return games.size?[{id:'games',player:p.name,value:games.size,unit:options.archiveVersion>=5?'gespeicherte UNO-Partien':'gespeicherte Dart-/UNO-Partien',label:'Auch am Spieltisch dabei.',text:[...games.values()].filter(g=>g.place===1).length+' davon auf Platz 1. Aus gespeicherten Ergebnissen.',from:result.year+'-01-01',through:result.through,occasions:['personal-wrapped','team-wrapped','birthday','christmas','honor','message']}]:[];
    });
  });
  // Archive v5 captures saved placements and exact x01 throw rows in the same server snapshot.
  // Live occasions use dated saved placements, never estimates or draft games.
  register('dart', ({result,inYear,options}) => {
    const archived=options.archiveVersion>=5;
    const rows=archived?options.games:options.liveDartGames;
    if(!Array.isArray(rows))return [];
    const gapHighlights=options.archiveVersion>=6 && root.WRCDartCheckoutGap && Array.isArray(options.dart_gap_history)
      ?root.WRCDartCheckoutGap.yearHighlights(root.WRCDartCheckoutGap.archivedRecords(options.dart_gap_history),result.year,result.through):[];
    return result.players.flatMap(p=>{
      const games=new Map(rows.filter(g=>g.kind==='dart'&&g.player===p.name&&inYear(g.date)&&g.place>=1&&g.place<=6).map(g=>[String(g.id),g]));
      if(!games.size)return [];
      const wins=[...games.values()].filter(g=>Number(g.place)===1).length;
      const gameRows=archived&&Array.isArray(options.dart_games)?options.dart_games.filter(g=>inYear(g.game_date)&&games.has(String(g.id))):[];
      const avg=archived&&Array.isArray(options.dart_throws)&&root.WRCDartAverage
        ?root.WRCDartAverage.summarizePlayerV1(p.name,options.dart_throws,gameRows):null;
      const from=result.year+'-01-01',through=result.through;
      return [{id:'dart-season',player:p.name,value:games.size,wins,unit:'gespeicherte Dartpartien',
        label:'Am Oche zu Hause.',text:wins+' '+(wins===1?'Sieg':'Siege')+' aus belegten Partien.',
        average:avg?.average??null,first9:avg?.first9.opening??null,first12:avg?.first12.opening??null,
        first9Games:avg?.first9.starts??0,first12Games:avg?.first12.starts??0,
        ...(options.personalStoryVersion>=3&&archived&&root.WRCDartAverage?.wrappedHighlights&&Array.isArray(options.dart_throws)
          ?{spotlight:root.WRCDartAverage.wrappedHighlights(p.name,options.dart_throws,gameRows)}:{}),
        ...(options.archiveVersion>=6?{checkoutGaps:gapHighlights.filter(g=>g.lastPlayers.includes(p.name))}:{}),
        from,through,date:[...games.values()].map(g=>g.date).sort().at(-1),
        occasions:archived?['personal-wrapped','team-wrapped']:['christmas','honor','message']}];
    });
  });
  // Positive darts achievements are additional *candidates*, not mandatory
  // scenes or collectible titles. V7 archives the exact dated throw source.
  register('dart-achievements', ({result,options}) => {
    const A=root.WRCDartAchievements,archived=options.archiveVersion>=7;
    if(!A||(!archived&&(options.archiveVersion||!Array.isArray(options.liveCheckoutRecords))))return [];
    const records=archived?A.archivedRecords(options.dart_gap_history):options.liveCheckoutRecords;
    const previous=new Date(result.through+'T12:00:00Z');previous.setUTCDate(previous.getUTCDate()-365);
    const from=archived?result.year+'-01-01':previous.toISOString().slice(0,10);
    const candidates=A.highlights(records,from,result.through,archived?result.players.map(p=>p.name):undefined);
    return candidates.map(c=>({...c,achievementId:c.id,id:'dart-'+c.metric+'-'+c.id+'-'+c.player,
      from,through:result.through,scope:archived?'year':'occasion-window',
      unit:c.metric==='checkout'?'Punkte beim Finish':'Darts bis auf 0',
      label:c.metric==='checkout'?'High Finish':'Kürzestes Leg',
      text:c.metric==='checkout'?c.value+' Punkte in einer Aufnahme ausgecheckt.':c.value+' Darts für '+c.mode+' auf 0.',
      occasions:archived?['personal-wrapped','team-wrapped']:['birthday','christmas','honor']}));
  });
  register('halloween', ({result,inYear,options}) => {
    const rows=Array.isArray(options.halloween)?options.halloween:[];
    const unique=new Map(rows.filter(r=>r.status==='complete'&&Number.isSafeInteger(r.doors)&&r.doors>0&&['scare','gold','curse'].includes(r.outcome)&&r.completed_date===r.event_year+'-10-31'&&inYear(r.completed_date)).map(r=>[r.player+':'+r.event_year,r]));
    return [...unique.values()].map(r=>({id:'halloween',player:r.player,value:r.doors,unit:'geöffnete Halloween-Türen',label:'Vier Türen. Ein Schicksal.',text:r.player+' öffnete an Halloween '+r.doors+' '+(r.doors===1?'Tür':'Türen')+(r.outcome==='gold'?' und fand die legendäre Goldwurst. Genau ein Feiertagspunkt.':r.outcome==='scare'?', bevor Wursti zuschlug. Bertha bestreitet jede Verantwortung.':' und nahm einen absurden Fluch mit nach Hause.'),date:r.completed_date,from:result.year+'-01-01',through:result.through,occasions:['personal-wrapped','team-wrapped','message']}));
  });
  // Presentation-only facts: existing occasions and frozen archives stay unchanged.
  register('dashboard', context => context.options.dashboard && root.WRCDashboardStoryCore
    ? root.WRCDashboardStoryCore.facts(context) : []);
  function highlight(player,entries,through,context={}){
    const year=Number(through.slice(0,4));const r=build({...context,year,through,entries,players:[player]});const p=r.players[0];
    const occasion=context.occasion||'message';
    const achievement=r.facts.find(f=>f.player===player&&f.provider==='dart-achievements'&&f.occasions?.includes(occasion));
    const extra=r.facts.find(f=>f.player===player&&f.provider&&f.provider!=='dart-achievements'&&f.occasions?.includes(occasion));
    if(achievement&&(achievement.team||(!extra&&p.bonusStreak<7&&!p.patches.length))){
      const a=achievement,d=new Date(a.date+'T12:00:00Z').toLocaleDateString('de-DE',{day:'numeric',month:'long',timeZone:'UTC'});
      return a.metric==='checkout'?player+', am '+d+' hast du '+a.value+' Punkte in einer Aufnahme gecheckt. Was für ein Finish!':player+', am '+d+' hast du '+a.mode+' in nur '+a.value+' Darts ausgecheckt. Stark am Oche!';
    }
    if(extra)return `${player}, ${fmt(extra.value)} ${extra.unit} dieses Jahr. Schön, dass du unsere Runde mit Leben füllst.`;
    if(p.bonusStreak>=7)return `${player}, ${fmt(p.bonusStreak)} selbst verdiente Bonustage in deiner längsten Serie dieses Jahres – dein Grill kann offenbar Überstunden. ${p.streakRecord?'Dein Serienrekord bis heute: '+fmt(p.streakRecord.value)+' verdiente Bonustage. ':''}${p.patches.length?fmt(p.patches.length)+' neue Patches sind dazugekommen.':''}`;
    if(p.patches.length)return `${player}, ${fmt(p.patches.length)} neue Patches dieses Jahr. Die hast du dir verdient. Bertha hat mitgezählt.`;
    if(p.bike>0)return `${player}, ${fmt(p.bike,1)} Kilometer auf dem Rad dieses Jahr. Heute darf der Sattel einmal Pause haben.`;
    if(p.steps>0)return `${player}, ${fmt(p.steps)} Schritte dieses Jahr. Schön, dass dein Weg immer wieder zum Wurstrand führt.`;
    return `${player}, schön, dass du zu unserer Runde gehörst. Wursti und Bertha halten deinen Platz frei.`;
  }
  root.WRCInsights=Object.freeze({build,awards,highlight,register,fmt,dateOK});
})(typeof window==='undefined'?globalThis:window);
