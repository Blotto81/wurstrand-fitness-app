const assert=require("node:assert/strict"), fs=require("node:fs"), vm=require("node:vm");
const read=p=>fs.readFileSync(p,"utf8");
const ctx=vm.createContext({console,Intl,Date,Map,Set,document:{getElementById(){return null;}},addEventListener(){},calcPoints:()=>({total:0,bonus:0}),cleanLoadedEntries:x=>x,WRCBonusStreakCore:null,WRCClubs:{definitions:[]},HISTORIC_PLAYER_TOTALS:{},HISTORIC_TOTALS:{}});
ctx.window=ctx;
for(const p of ["modules/dart-stats/dart-stats.js","modules/insights/insights.js","modules/insights/occasions.js","modules/year-review/wrapped-story.js"])vm.runInContext(read(p),ctx);
const snapshot={version:5,year:2026,through:"2026-12-23",players:["A","B","C","D"],entries:[],
 games:[
  {kind:"dart",id:"1",date:"2026-12-01",player:"A",place:1},
  {kind:"dart",id:"1",date:"2026-12-01",player:"A",place:1},
  {kind:"dart",id:"2",date:"2026-12-02",player:"A",place:2},
  {kind:"dart",id:"3",date:"2026-12-24",player:"A",place:1},
  {kind:"dart",id:"4",date:"2025-12-01",player:"A",place:1},
  {kind:"dart",id:"5",date:"2026-12-03",player:"B",place:1},
  {kind:"uno",id:"1",date:"2026-12-01",player:"A",place:1}
 ],
 dart_games:[
  {id:1,game_date:"2026-12-01",mode:"WRC Caller 501"},
  {id:2,game_date:"2026-12-02",mode:"WRC Caller Cricket"},
  {id:3,game_date:"2026-12-24",mode:"WRC Caller 501"},
  {id:4,game_date:"2025-12-01",mode:"WRC Caller 501"},
  {id:99,game_date:"2026-12-03",mode:"WRC Caller 501"}
 ],
 dart_throws:[]
};
for(const id of [1,2,3,4,99])for(let i=0;i<12;i++)snapshot.dart_throws.push({game_id:id,player:"A",turn_number:1+Math.floor(i/3),dart_position:1+i%3,scored_value:id===1?20:60,is_bust:id===1&&i===5});
const {WRCOccasions:O,WRCWrappedStory:S,WRCInsights:I}=ctx;
const before=JSON.stringify(snapshot);
const r=O.archive(snapshot,"2026-12-25T10:00:00Z");
const f=r.facts.find(f=>f.provider==="dart"&&f.player==="A");
assert.equal(f.value,2);assert.equal(f.wins,1);
assert.equal(f.average,45);assert.equal(f.first9,40);assert.equal(f.first12,45);
assert.equal(f.first9Games,1);assert.equal(f.first12Games,1);
assert.equal(r.facts.find(f=>f.player==="B"&&f.provider==="dart").average,null);
assert.equal(r.facts.find(f=>f.player==="A"&&f.provider==="games").value,1);
assert.ok(S.personal(r,"A").some(s=>s.title==="Dein Dartjahr."));
assert.ok(S.team(r).some(s=>s.title==="Unser Dartjahr."));
assert.equal(JSON.stringify(snapshot),before);
const old=O.archive({...snapshot,version:4},"2026-12-25T10:00:00Z");
assert.equal(old.facts.filter(f=>f.provider==="dart").length,0);
assert.equal(old.facts.find(f=>f.player==="A"&&f.provider==="games").value,3);
assert.deepEqual(r.awards,old.awards);
const opts={year:2026,through:"2026-12-23",players:["A"],entries:[],score:ctx.calcPoints,clean:ctx.cleanLoadedEntries,liveDartGames:snapshot.games};
assert.equal(I.build(opts).facts.find(f=>f.provider==="dart").value,2);
assert.match(I.highlight("A",[],"2026-12-23",{...opts,occasion:"christmas"}),/2 gespeicherte Dartpartien/);
assert.doesNotMatch(I.highlight("A",[],"2026-12-23",{...opts,occasion:"birthday"}),/Dartpartien/);
const h=read("index.html"),d=read("modules/dart/dart.js");
assert.match(d,/WRCOpenSharedDartStatistics = \(player = null\)[\s\S]*?WRCDartStatsSelectPlayer\?\.\(player\)[\s\S]*?selectDartCockpit\("scoring"\)/);
assert.equal((h.match(/window\.WRCOpenSharedDartStatistics\(player\)/g)||[]).length,3);
assert.match(h,/WRCDartAverage\.summarizePlayer\(player, throws, games/);
assert.match(d,/wrc:dart-game-saved/);
const migration=read("supabase/migrations/20261219_dart_wrapped_v5.sql");
assert.match(migration,/'version',5/);
assert.match(migration,/if available and r\.snapshot is null then/);
assert.match(migration,/t\.player=any\(names\).*x\.player=t\.player/);
console.log("Dart integration: exact player links, scoped archive v5, preserved v4, wins, opening averages, date cutoff, guests/drafts excluded, live occasion and old archive isolation passed.");
