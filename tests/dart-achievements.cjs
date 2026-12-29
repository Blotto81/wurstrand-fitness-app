'use strict';
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const context=vm.createContext({console,Intl,Date,Map,Set,document:{getElementById(){return null}},addEventListener(){},calcPoints:()=>({total:0,bonus:0}),cleanLoadedEntries:x=>x,WRCBonusStreakCore:null,WRCClubs:{definitions:[]},HISTORIC_PLAYER_TOTALS:{},HISTORIC_TOTALS:{}});
context.window=context;
for(const p of ["modules/dart-stats/dart-stats.js","modules/insights/insights.js","modules/insights/occasions.js","modules/year-review/wrapped-story.js","modules/year-review/wrapped-data.js"])
  vm.runInContext(fs.readFileSync(p,"utf8"),context);
const {WRCDartAchievements:A,WRCDartCheckoutGap:G,WRCInsights:I,WRCWrappedStory:S,WRCOccasions:O,WRCWrappedData:D}=context;
// 301: Thorsten checks 121 after two visits; Marian later checks 82.
// Marian has a bust (the entire visit is rolled back) and a miss.
// The winning first checkout must stay unchanged.
const create=(id,date,mode="301")=>({id,game_date:date,mode:"WRC Caller "+mode,dart_results:[{player:"Thorsten",place:1},{player:"Marian",place:2}]});
const turn=(id,player,t,values)=>values.map(([base,mult,bust],i)=>({game_id:id,player,turn_number:t,dart_position:i+1,base_value:base,multiplier:mult,scored_value:base*mult,is_bust:!!bust}));
const a=create(1,"2027-01-01"),darts=[
 ...turn(1,"Thorsten",1,[[20,3],[20,3],[20,3]]),
 ...turn(1,"Marian",2,[[20,3],[20,3],[20,3]]),
 ...turn(1,"Thorsten",3,[[20,3],[20,3],[1,1]]),
 ...turn(1,"Marian",4,[[20,3],[20,3],[20,3,true]]),
 ...turn(1,"Marian",5,[[20,1],[19,1],[0,1]]),
 ...turn(1,"Marian",6,[[20,3],[11,2]])];
const rs=A.records([a],darts);
assert.equal(rs.length,2);
assert.equal(rs[0].checkout,121);assert.equal(rs[0].dartsUsed,6);
assert.equal(rs[1].checkout,82);assert.equal(rs[1].dartsUsed,11);
assert.equal(rs[1].route.join(","),"T20,D11");
assert.equal(G.records([a],darts)[0].remaining,121);
assert.equal(A.records([a],darts.filter(d=>d.turn_number!==4)).length,1,"Do not count a finish after an omitted turn; earlier verified finish remains");
assert.equal(A.records([a],darts.filter(d=>d.turn_number!==2)).length,0,"Missing turn before first finish");
assert.equal(A.records([a],darts.filter(d=>d.turn_number!==6)).length,1,"Unfinished player must not count");
const compact=(game,rows)=>({...game,throws:rows.filter(t=>t.game_id===game.id).map(t=>[t.player,t.turn_number,t.dart_position,t.scored_value,t.is_bust,t.base_value,t.multiplier])});
const summarize=rows=>JSON.stringify(rows.map(r=>[r.id,r.player,r.checkout,r.dartsUsed,r.route,r.values]));
assert.equal(summarize(A.archivedRecords([compact(a,darts)])),summarize(rs),"Archived replay agrees (exact fields)");
// Equal counts share the same step, and modes never compete.
const mock=(id,player,mode,dartsUsed,checkout,date)=>({id:String(id),player,mode,dartsUsed,checkout,date,route:["20"],values:[20]});
const ordered=[mock(2,"Thorsten","501",33,30,"2026-01-01"),mock(3,"Marian","501",33,43,"2026-01-01"),mock(4,"Fabi","501",32,34,"2026-01-01"),mock(5,"Basti","501",35,72,"2026-03-01"),mock(6,"Fabi","301",20,42,"2026-04-01")];
const podium=A.groups(ordered,"501","dartsUsed");assert.deepEqual(Array.from(podium,g=>g.value),[32,33,35]);assert.equal(podium[1].players.join(","),"Thorsten,Marian");
assert.equal(A.groups(ordered,"301","dartsUsed")[0].value,20);
assert.equal(A.personal(ordered,"501").find(p=>p.player==="Basti").checkout.value,72);
// Prior history establishes a record; only future version 7 can use it in Wrapped.
const games=[1,2,3,4].map(i=>create(i,i<4?"2026-0"+i+"-01":"2027-01-01"));
const simulated=games.flatMap((g,i)=>[
  ...turn(g.id,"Thorsten",1,[[20,3],[20,3],[20,3]]),
  ...turn(g.id,"Marian",2,[[19,1],[20,1],[10,1]]),
  ...(i<3?[...turn(g.id,"Thorsten",3,[[20,1],[20,1],[20,1]]),...turn(g.id,"Marian",4,[[19,1],[20,1],[10,1]]),...turn(g.id,"Thorsten",5,[[20,3],[1,1]])]:turn(g.id,"Thorsten",3,[[20,3],[20,3],[1,1]]))
]);
const history=games.map(g=>compact(g,simulated)),current=games[3];
const snap={version:7,year:2027,through:"2027-12-23",players:["Thorsten","Marian"],entries:[],
  games:current.dart_results.map(r=>({...r,kind:"dart",id:String(current.id),date:current.game_date})),
  dart_games:[current],dart_throws:simulated.filter(d=>d.game_id===current.id),
  dart_gap_history:history};
const res=O.archive(snap,"2027-12-27T09:00:00Z");
assert.equal(res.personalStoryVersion,6);
assert.equal(D.valid({year:2027,player:"Thorsten",mode:"personal",available:true,snapshot:snap},2027,"Thorsten","personal"),true);
const candidates=res.facts.filter(f=>f.provider==="dart-achievements");
assert.ok(candidates.some(f=>f.metric==="checkout"&&f.value===121&&f.player==="Thorsten"));
assert.ok(candidates.some(f=>f.metric==="dartsUsed"&&f.value===6));
const scene=ss=>ss.find(s=>s.kind==="dartHighlight");
// A 180-scoring highlight is deliberately stronger than a routine alternative.
assert.equal(scene(S.personal(res,"Thorsten")).dart.score,180);
const noSpectacular={...res,facts:res.facts.map(f=>f.provider==="dart"?{...f,spotlight:null}:f)};
assert.equal(scene(S.personal(noSpectacular,"Thorsten")).dart.achievement,"checkout");
assert.equal(S.team(noSpectacular).filter(s=>s.kind==="dartHighlight").length,1);
assert.ok(S.personal(noSpectacular,"Thorsten").length<=8);
assert.ok(S.team(noSpectacular).length<=7);
const old=O.archive({...snap,version:6},"2027-12-27T09:00:00Z");
assert.equal(old.personalStoryVersion,5);
assert.ok(!old.facts.some(f=>f.provider==="dart-achievements"));
assert.equal(JSON.stringify(old.awards),JSON.stringify(res.awards));
assert.ok(!O.archive({...snap,version:5}).facts.some(f=>f.provider==="dart-achievements"));
// Birthday in the next year may select the last year's proven achievement, but never a future one.
const live=A.archivedRecords(history);
const opts={score:context.calcPoints,clean:context.cleanLoadedEntries,liveCheckoutRecords:live,occasion:"birthday"};
assert.match(I.highlight("Thorsten",[],"2027-05-20",opts),/121 Punkte|6 Darts/);
assert.doesNotMatch(I.highlight("Thorsten",[],"2026-12-29",opts),/121 Punkte|6 Darts/);
assert.doesNotMatch(I.highlight("Marian",[],"2027-05-20",opts),/121 Punkte|6 Darts/);
console.log("Checkout achievements: verified complete prefixes, bust/miss handling, all ties, modes, selective v7 Wrapped & birthday, unchanged v5/v6.");
