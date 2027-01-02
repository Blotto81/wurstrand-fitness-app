const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,".."),html=fs.readFileSync(path.join(root,"index.html"),"utf8");
const ctx=vm.createContext({});
const titleSource=html.match(/function getMonthTitle\(key\) \{[\s\S]*?\n    \}(?=\s+function getLastEntryDate)/)[0];
vm.runInContext(titleSource,ctx);
vm.runInContext(fs.readFileSync(path.join(root,"modules/dashboard/month-crests.js"),"utf8"),ctx);
const M=ctx.WRCMonthCrests;
const describe=key=>M.describe(key,ctx.getMonthTitle(key));
assert.equal(describe("2026-01"),null);assert.equal(describe("2025-12"),null);assert.equal(describe("invalid"),null);
for(const [date,number,replace] of [["2026-02","I",true],["2026-12","I",true],["2027-01","I",false],["2027-02","II",false],["2027-12","II",false],["2028-01","II",true],["2028-02","III",true],["2030-01","IV",true],["2036-01","X",true],["2056-01","XXX",true]]){
 const d=describe(date);assert.equal(d.edition,number,date);assert.equal(d.replace,replace,date);assert.ok(d.width>200&&d.height===360);
}
const sw=fs.readFileSync(path.join(root,"service-worker.js"),"utf8");
const paths=new Set();
for(let month=1;month<=12;month++){
 const mm=String(month).padStart(2,"0"),d=describe("2027-"+mm);
 assert.equal(d.src,describe("2032-"+mm).src);
 assert.equal(describe("2028-"+mm).edition,month===1?"II":"III");
 assert.equal(describe("2032-"+mm).edition,month===1?"VI":"VII");
 const bytes=fs.readFileSync(path.join(root,d.src));
 assert.equal(bytes.toString("ascii",0,4),"RIFF");assert.equal(bytes.toString("ascii",8,12),"WEBP");
 assert.ok(sw.includes('"./'+d.src+'"'));paths.add(d.src);
}
assert.equal(paths.size,12);
assert.ok(sw.includes('"./modules/dashboard/month-crests.js"')&&sw.includes('"./modules/dashboard/month-crests.css"'));
assert.ok(html.includes('WRCMonthCrests.render(key, monthTitle)')&&html.includes('id="wrcMonthCrest"'));
// Simulate switches on the actual rendering function; verify the image stays
// stable between editions and the number changes in both directions.
const img={set src(x){this._src=x;},get src(){return this._src;},getAttribute(){return this._src;}};
const number={};const host={dataset:{},hidden:true,style:{setProperty(){}},querySelector:s=>s==="img"?img:number,setAttribute(k,v){this[k]=v;}};
for(const [key,num,hidden] of [["2027-01","I",true],["2028-01","II",false],["2026-12","I",false],["2027-12","II",true],["2032-12","VII",false],["2027-01","I",true]]){
 M.render(key,ctx.getMonthTitle(key),host);
 assert.equal(host.hidden,false);assert.equal(number.textContent,num);assert.equal(number.hidden,hidden);assert.equal(img.src,describe(key).src);
 assert.ok(host["aria-label"].endsWith("Ausgabe "+num));
}
M.render("2026-01",ctx.getMonthTitle("2026-01"),host);assert.equal(host.hidden,true);
console.log("PASS: 12 artwork files, archive/year switching, 2026–2056 incl. leap years, edition plates, cache and invalid months.");
