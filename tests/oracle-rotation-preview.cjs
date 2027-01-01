/* Exercise the real preview-selection function in a synthetic browser.
 * No production access and no production date override. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const members=['Thorsten','Basti','Fabi','Marian'];
const storage=new Map();
const ctx={
 window:{addEventListener(){}},document:{addEventListener(){}},
 WRCHolidayCalendar:{members},WRCHolidayData:{preview:true},
 location:{hostname:'localhost'},crypto:webcrypto,
 localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v))},
 setInterval(){}
};
const source=fs.readFileSync('modules/holidays/newyear.js','utf8');
const injected=source.replace(/\}\)\(\);\s*$/,'window.testOracle=oracle;window.testFigures=figures;})();');
assert.notEqual(source,injected);
vm.runInNewContext(injected,ctx);
const {testOracle:draw,testFigures:figures}=ctx.window;
assert.equal(figures.length,24);
for(let i=0;i<4;i++){assert.equal(new Set(figures.map(f=>f[i])).size,figures.length);assert.ok(figures.every(f=>typeof f[i]==='string'&&f[i].trim()));}
(async()=>{
 const past=new Map(members.map(p=>[p,[]]));
 for(let y=2027;y<=2056;y++){
  const group=[];
  for(const p of members){
   assert.equal(await draw(p,y),null);
   const f=await draw(p,y,true);
   assert.equal(await draw(p,y,true),f);
   assert.equal(await draw(p,y),f);
   assert.ok(Number.isInteger(f)&&f>=0&&f<figures.length);
   const history=past.get(p);
   assert.ok(!history.slice(-23).includes(f));
   if(history.length>=24)assert.equal(f,history[history.length-24]);
   history.push(f);group.push(f);
  }
  if(y<=2047)assert.equal(new Set(group).size,4);
 }
 for(const history of past.values())assert.equal(new Set(history.slice(0,24)).size,24);
 console.log('PASS 24 distinct original figures and messages, 120 annual draws, no short repeat, stable annual results.');
})().catch(err=>{console.error(err);process.exitCode=1;});
