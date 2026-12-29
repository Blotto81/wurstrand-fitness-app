/* Existing services are injected at call time; script loading order does not copy their rules. */
(function(root){
  'use strict';
  let dartRows=[],dartAt=0,dartFlight=null,liveCheckoutRecords=[],checkoutAt=0,checkoutFlight=null;
  async function refreshDarts(force=false){
    if(dartFlight)return dartFlight;
    if(!force&&dartAt&&Date.now()-dartAt<60000)return dartRows;
    dartFlight=(async()=>{
      const rows=[];
      try{
        for(let offset=0;;offset+=1000){
          const {data,error}=await supabaseClient.from('dart_results')
            .select('id,player,place,game_id,dart_games!inner(game_date)').order('id').range(offset,offset+999);
          if(error)throw error;
          for(const row of data||[])if(row.dart_games?.game_date)rows.push({kind:'dart',id:String(row.game_id),date:row.dart_games.game_date,player:row.player,place:Number(row.place)});
          if(!data||data.length<1000)break;
        }
        dartRows=rows;dartAt=Date.now();
      }catch(error){dartRows=[];dartAt=0;console.warn('Anlass-Dartdaten nicht verfügbar',error);}
      return dartRows;
    })();
    try{return await dartFlight;}finally{dartFlight=null;}
  }
  async function refreshCheckoutAchievements(){
    if(checkoutFlight)return checkoutFlight;
    if(checkoutAt&&Date.now()-checkoutAt<60000)return liveCheckoutRecords;
    checkoutFlight=(async()=>{try{liveCheckoutRecords=await root.WRCDartAchievements?.refresh()||[];checkoutAt=liveCheckoutRecords.length?Date.now():0;}catch{liveCheckoutRecords=[];checkoutAt=0;}return liveCheckoutRecords;})();
    try{return await checkoutFlight;}finally{checkoutFlight=null;}
  }
  function context(){return {liveDartGames:dartRows,liveCheckoutRecords,arena:root.WRCArena?.facts()||[],score:calcPoints,clean:cleanLoadedEntries,streakCore:WRCBonusStreakCore,clubDefinitions:WRCClubs.definitions,history:{players:HISTORIC_PLAYER_TOTALS,team:HISTORIC_TOTALS},halloween:typeof WRCHalloweenData==='undefined'?[]:WRCHalloweenData.records(),easter:typeof WRCSpringData==='undefined'?[]:WRCSpringData.records(),bonuses:typeof WRCBonusPoints==='undefined'?[]:WRCBonusPoints.matching()};}
  function occasion(player,entries,through,occasion='message'){return WRCInsights.highlight(player,entries,through,{...context(),occasion});}
  // Evaluation version is separate from the stored source schema version.
  // The immutable server freeze timestamp avoids any database rewrite or client-clock choice.
  const STREAK_RULES_V2_FROM = Date.parse("2026-11-09T19:23:17Z");
  function archive(snapshot,frozenAt=null){if(![1,2,3,4,5,6,7].includes(snapshot.version))throw Error('Diese Archivversion wird noch nicht unterstützt.');return WRCInsights.build({...context(),...snapshot,liveDartGames:[],archiveVersion:snapshot.version,personalStoryVersion:snapshot.version>=7?6:snapshot.version>=6?5:snapshot.version>=5?(snapshot.year>=2027?4:3):1,streakRulesVersion:snapshot.version>=3 && typeof frozenAt==="string" && Number.isFinite(Date.parse(frozenAt)) && Date.parse(frozenAt)>=STREAK_RULES_V2_FROM?2:1,arena:snapshot.version>=4?root.WRCArena?.archiveFacts(snapshot.arena_sources,snapshot.through)||[]:[],easter:snapshot.version>=3?snapshot.easter:[],halloween:snapshot.version>=2?snapshot.halloween:[]});}
  root.addEventListener?.('wrc:dart-game-saved',()=>{dartAt=0;checkoutAt=0;liveCheckoutRecords=[];});
  root.WRCOccasions=Object.freeze({context,occasion,archive,refreshDarts,refreshCheckoutAchievements});
})(window);
