'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({window:{addEventListener(){}},document:{getElementById(){return null}},console});
vm.runInContext(fs.readFileSync('modules/dart-stats/dart-stats.js','utf8'),context);
const R=context.window.WRCDartLowestRounds;
const game={id:1,game_date:'2027-01-02',mode:'WRC Caller 301',dart_results:[{player:'Thorsten',place:1},{player:'Fabi',place:2},{player:'Miri',place:3}]};
const turn=(player,t,values)=>values.map(([base,mult=1,bust=false],i)=>({game_id:1,player,turn_number:t,dart_position:i+1,base_value:base,multiplier:mult,scored_value:base*mult,is_bust:bust,is_miss:base===0}));
const data=[
  ...turn('Thorsten',1,[[20,3],[20,3],[20,3]]),
  ...turn('Fabi',2,[[0],[0],[0]]),
  ...turn('Miri',3,[[1],[0],[0]]),
  ...turn('Thorsten',4,[[20,3],[20,3],[1]]),
  ...turn('Fabi',5,[[0],[0],[0]]),
  ...turn('Miri',6,[[2],[0],[0]]),
  ...turn('Fabi',7,[[1],[0],[0]]),
  ...turn('Miri',8,[[0],[0],[0]]),
  ...turn('Fabi',9,[[20,3],[20,3],[20,3]]),
  ...turn('Miri',10,[[5],[4],[3]]),
  ...turn('Fabi',11,[[20,3],[10,3],[20]]),
  ...turn('Miri',12,[[0],[0],[0]]),
  ...turn('Fabi',13,[[0],[0],[20,1,true]]),
  ...turn('Fabi',14,[[0],[0]]),
  ...turn('Miri',15,[[2],[0],[0]])
];
const records=R.records([game],data);
assert.ok(!records.some(r=>[4,13,14].includes(r.turn)),'Three-dart checkout, full bust and a short visit excluded');
assert.ok(records.some(r=>r.score===0&&r.player==='Fabi'));
const groups=R.groups(records);
assert.deepEqual(JSON.parse(JSON.stringify(groups)),[
  {rank:1,score:0,players:[{player:'Fabi',count:2},{player:'Miri',count:2}]},
  {rank:2,score:1,players:[{player:'Fabi',count:1},{player:'Miri',count:1}]},
  {rank:3,score:2,players:[{player:'Miri',count:2}]}
]);
const more=R.groups([...records,{player:'Thorsten',score:0},{player:'Fabi',score:0},{player:'Marian',score:1}]);
assert.equal(more[0].players[0].count,3);
assert.equal(more[0].players.some(p=>p.player==='Thorsten'),true);
assert.equal(more[1].players.some(p=>p.player==='Marian'),true);
assert.equal(R.records([game],data.filter(d=>d.turn_number!==2)).length,0,'Unverifiable first checkout');
assert.equal(R.records([{...game,mode:'Cricket'}],data).length,0);
assert.equal(R.records([{...game,mode:'501'}],data).length,0,'No individual throw protocol for manual result modes');
const source=fs.readFileSync('modules/dart-stats/dart-stats.js','utf8');
assert.match(source,/const overview=document\.getElementById\("dartStatsOverview"\)/);
assert.doesNotMatch(fs.readFileSync('modules/insights/insights.js','utf8'),/WRCDartLowestRounds|dartLowestRounds/);
assert.doesNotMatch(fs.readFileSync('modules/year-review/wrapped-story.js','utf8'),/WRCDartLowestRounds|dartLowestRounds/);
console.log('Lowest rounds: zero/misses valid, checkout/bust/partial/manual excluded, dense ranks, new names and repeated counts, overview only.');
