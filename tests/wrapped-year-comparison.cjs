'use strict';
// Synthetic archive inputs; never queries the live database.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(p,'utf8');
const c=vm.createContext({console,Intl,Date,Map,Set,document:{getElementById(){return null;}},addEventListener(){}});
c.window=c;
for(const p of ['scoring.js','modules/bonus-streaks/bonus-streaks-core.js','modules/dart-stats/dart-stats.js','modules/insights/insights.js','modules/year-review/wrapped-story.js'])vm.runInContext(read(p),c);
const h=read('index.html');vm.runInContext(h.slice(h.indexOf('    function cleanLoadedEntries('),h.indexOf('    function editEntry(')),c);
const {WRCInsights:I,WRCWrappedStory:S}=c;
const players=['A','B','C','D'];
const entry=(person,date,values)=>({person,date,steps:0,bike:0,squats:0,pushups:0,exercise:false,...values});
const entries=[
  entry('A','2026-05-01',{steps:100000,squats:200,bike:100}),
  entry('A','2026-05-01',{steps:80000,squats:50}), // duplicate is not an extra activity
  entry('A','2027-05-01',{steps:150000,squats:500,bike:105}),
  entry('A','2027-01-01',{steps:999999,squats:99999}), // incomparable earlier month
  entry('A','2026-12-24',{steps:999999,squats:99999}), // after the matching cutoff
  entry('A','2027-12-24',{steps:999999,squats:99999}),
  entry('B','2026-06-01',{steps:100000,bike:0}),
  entry('B','2027-06-01',{steps:100000,bike:100}),
  entry('C','2026-08-01',{steps:300000,squats:200}),
  entry('C','2027-08-01',{steps:150000,squats:150}),
  entry('D','2026-08-01',{steps:100000,squats:100}),
  entry('D','2027-08-01',{steps:105000,squats:102}),
];
const original=JSON.stringify(entries);
const opts={year:2027,through:'2027-12-23',players,entries,score:c.calcPoints,clean:c.cleanLoadedEntries,streakCore:c.WRCBonusStreakCore,history:{players:{A:{steps:9999999}}},archiveVersion:5,dailys:[],bonuses:[{recipient:'A',gift_date:'2027-09-01',points:999999}]};
const r=I.build({...opts,personalStoryVersion:4}),p=name=>r.players.find(x=>x.name===name);
assert.equal(JSON.stringify(entries),original);
assert.equal(p('A').yearComparison.metric,'squats');
assert.equal(p('A').yearComparison.prior,200);
assert.equal(p('A').yearComparison.current,500);
assert.equal(p('A').yearComparison.percent,150);
assert.equal(p('A').yearComparison.from,'2027-05-01');
assert.equal(p('A').yearComparison.oldFrom,'2026-05-01');
assert.equal(p('A').yearComparison.oldThrough,'2026-12-23');
assert.equal(p('B').yearComparison.mode,'new');
assert.equal(p('B').yearComparison.metric,'bike');
assert.equal(p('B').yearComparison.percent,undefined);
assert.equal(p('C').yearComparison.mode,'together');
assert.equal(p('C').yearComparison.current,p('C').yearComparison.metric==='steps'?150000:150);
assert.equal(p('D').yearComparison.mode,'together'); // tiny changes not oversold
assert.ok(r.team.yearComparison);
for(const name of players){
 const scenes=S.personal(r,name),comp=scenes.filter(x=>x.kind==='yearCompare');
 assert.equal(comp.length,1);assert.ok(scenes.length<=8);assert.equal(scenes.at(-1).kind,'finale');
 assert.match(comp[0].text,/1\. Mai.*23\. Dezember/);
 assert.ok(!JSON.stringify(comp).includes('Aktivitätstage'));
}
const team=S.team(r);assert.equal(team.filter(x=>x.kind==='yearCompare').length,1);assert.equal(team.at(-1).kind,'finale');assert.ok(team.length<=7);
assert.equal(S.personal(r,'A').find(x=>x.kind==='yearCompare').comparison.headline,'+150 %');
assert.ok(!S.personal(r,'C').find(x=>x.kind==='yearCompare').comparison.headline.startsWith('+'));
const missing=I.build({...opts,personalStoryVersion:4,entries:entries.filter(e=>!(e.person==='D'&&e.date.startsWith('2026')))});
assert.ok(!missing.team.yearComparison);assert.ok(!missing.players.find(x=>x.name==='D').yearComparison);
assert.ok(!S.team(missing).some(s=>s.kind==='yearCompare'));
assert.ok(!S.personal(missing,'D').some(s=>s.kind==='yearCompare'));
assert.ok(S.personal(missing,'A').some(s=>s.kind==='yearCompare'));
const v3=I.build({...opts,personalStoryVersion:3});
assert.ok(!v3.team.yearComparison);assert.ok(!S.personal(v3,'A').some(s=>s.kind==='yearCompare'));
const old=I.build({...opts,year:2026,through:'2026-12-23',personalStoryVersion:4});
assert.ok(!old.team.yearComparison);assert.ok(!S.team(old).some(s=>s.kind==='yearCompare'));
const later=I.build({...opts,year:2028,through:'2028-12-23',personalStoryVersion:4,players:['A'],entries:[
 entry('A','2027-01-01',{steps:100000}),entry('A','2028-01-01',{steps:200000}),
 entry('A','2028-02-29',{steps:999999}),
]});
const comp=later.players[0].yearComparison;assert.equal(comp.from,'2028-01-01');assert.equal(comp.prior,100000);assert.equal(comp.current,200000);assert.equal(comp.leapDayExcluded,true);
const noData=I.build({...opts,personalStoryVersion:4,entries:[entry('A','2027-07-01',{steps:100000})]});
assert.ok(!noData.players.some(p=>p.yearComparison));assert.ok(!noData.team.yearComparison);
const js=read('modules/year-review/year-review.js'),css=read('modules/year-review/year-review.css'),occ=read('modules/insights/occasions.js');
assert.match(occ,/snapshot\.year>=2027\?4:3/);
assert.match(js,/wr-year-compare/);assert.match(js,/wr-yoy-width/);assert.match(js,/aria-label="\$\{esc\(c.unit\)\} im Jahresvergleich"/);
assert.ok(css.includes('[data-kind="yearCompare"]'));assert.match(css,/wr-yoy-grow/);assert.match(css,/prefers-reduced-motion:no-preference/);
console.log('PASS annual comparison: matching periods, duplicates, actual positive growth, new activity, neutral fallback, team coverage, leap day, no history, unchanged V3, scene caps.');
