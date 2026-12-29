const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const context = {window:{addEventListener(){}},document:{getElementById(){return null}},console};
vm.createContext(context);
for(const file of ["dart-stats/dart-stats.js","insights/insights.js","year-review/wrapped-story.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,"..","modules",file),"utf8"),context);
}
const W=context.window;
const make=(id,game_date,values)=>({
  id,game_date,mode:"WRC Caller 301",
  dart_results:[{player:"Thorsten",place:1},{player:"Marian",place:2}],
  throws:[[60,60,60],values,[60,60,1]].flatMap((t,i)=>t.map((v,j)=>[i===1?"Marian":"Thorsten",i+1,j+1,v,false]))
});
const history=[make(1,"2026-03-01",[20,20,20]),make(2,"2026-05-01",[20,40,20]),make(3,"2026-09-01",[20,20,20]),make(4,"2027-01-01",[19,20,10])];
const current=history.at(-1);
const options={year:2027,through:"2027-12-23",players:["Thorsten","Marian"],entries:[],score:()=>({total:0,bonus:0}),clean:x=>x,archiveVersion:6,personalStoryVersion:5,
  games:current.dart_results.map(r=>({...r,kind:"dart",id:String(current.id),date:current.game_date})),
  dart_games:[current],dart_throws:current.throws.map(t=>({game_id:current.id,player:t[0],turn_number:t[1],dart_position:t[2],scored_value:t[3],is_bust:t[4]})),
  dart_gap_history:history};
const res=W.WRCInsights.build(options);
const fact=res.facts.find(f=>f.provider==="dart"&&f.player==="Marian");
assert.equal(fact.checkoutGaps[0].remaining,252);
assert.equal(res.facts.find(f=>f.provider==="dart"&&f.player==="Thorsten").checkoutGaps.length,0);
const dart=(scenes)=>scenes.find(s=>s.kind==="dartHighlight");
assert.equal(dart(W.WRCWrappedStory.personal(res,"Marian")).dart.score,252);
assert.equal(dart(W.WRCWrappedStory.team(res)).dart.gap,true);
assert.notEqual(dart(W.WRCWrappedStory.personal(res,"Thorsten")).dart?.gap,true);
const old=W.WRCInsights.build({...options,archiveVersion:5,personalStoryVersion:4});
assert.notEqual(dart(W.WRCWrappedStory.team(old)).dart?.gap,true);
console.log("Frozen v6 personal/team checkout gap story, unchanged v5, and unaffected players passed.");
