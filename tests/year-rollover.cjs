const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const context = { console, URLSearchParams, location:{hostname:"example.invalid",search:""} };
context.window = context;
vm.createContext(context);
for (const filename of ["insights-rendering.js","modules/holidays/holiday-calendar.js","modules/holidays/spring-core.js","modules/year-review/wrapped-data.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,"..",filename),"utf8"),context,{filename});
}
const {wrcTravelDestination: travel, WRCHolidayCalendar:C,WRCSpringCore:S,WRCWrappedData:W}=context;
const expected=["Hamburg","München","Rom","Mallorca","Istanbul","Nordkap","Paris","Wien","Kopenhagen","Amsterdam","New York"];
for(let m=2;m<=12;m++) assert.equal(travel("2026-"+String(m).padStart(2,"0")).name,expected[m-2]);
assert.equal(travel("2027-01").name,"Hamburg");
for(const year of [2027,2028,2030,2035,2050]){
  const months=Array.from({length:12},(_,i)=>travel(year+"-"+String(i+1).padStart(2,"0")).name);
  assert.equal(new Set(months).size,11);
  assert.equal(C.resolve(C.easter(year)).type,"easter");
  assert.equal(C.resolve(C.rosenmontag(year)).type,"carnival");
  assert.equal(C.resolve(year+"-12-06").type,"nikolaus");
  assert.equal(C.resolve(year+"-12-24").type,"christmas");
  assert.equal(C.resolve(year+"-12-31").type,"newyear");
  assert.equal(C.resolve(year+"-10-31").type,"halloween");
  assert.equal(C.adventSundays(year).length,4);
  const owners=Array.from({length:8},(_,egg)=>S.eggOwner(year,egg));
  for(const person of S.members) assert.equal(owners.filter(p=>p===person).length,2);
  assert.equal(W.inSeason(year,new Date(year+"-12-26T14:00:00Z")),false);
  assert.equal(W.inSeason(year,new Date(year+"-12-27T14:00:00Z")),true);
  assert.equal(W.inSeason(year,new Date((year+1)+"-01-01T14:00:00Z")),false);
}
console.log("Jahreswechsel 2027–2050: Reise-Rotation, Feiertage, Advent, Osterzuordnung und Wrapped-Zeitfenster OK");
