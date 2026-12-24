const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'), source=fs.readFileSync(path.join(root,'modules/dart-caller/dart-caller-audio.js'),'utf8');
function context(){
 let draws=[],fail=false;const audio=[];
 class Audio{constructor(src){this.src=src;this.events={};audio.push(this)}addEventListener(e,fn){this.events[e]=fn}pause(){}play(){if(fail){fail=false;return Promise.reject(Error("preview asset unavailable"))}return Promise.resolve()}}
 const c={window:{},Audio,Math:Object.assign(Object.create(Math),{random:()=>draws.shift()??0.5})};vm.runInNewContext(source,c);
 return {api:c.window.WRCDartCallerAudio,audio,draw:(...values)=>draws=values,failNext:()=>{fail=true}};
}
(async()=>{
 for(let n=0;n<=180;n++){
  const p=path.join(root,'modules/dart-caller/audio/neutral',`score-${n}.mp3`);
  assert.ok(fs.existsSync(p),`Missing neutral ${n}`);assert.ok(fs.statSync(p).size>500,`Empty neutral ${n}`);
  const c=context();c.draw(0,0,0);await c.api.playTurnScore(n,{playerName:'Marian',dartCount:3});
  assert.match(c.audio.at(-1).src,new RegExp(`/neutral/score-${n}\\.mp3`));
 }
 const counts={neutral:0,personal:0};
 for(let i=0;i<900;i++){
  const c=context();c.draw((i+.5)/900,0,0);await c.api.playTurnScore(80,{playerName:'Fabi',dartCount:3});
  counts[c.audio.at(-1).src.includes('/neutral/')?'neutral':'personal']++;
 }
 assert.deepEqual(counts,{neutral:600,personal:300});
 for(const n of [38,46]){
  const c=context();c.draw(.999);await c.api.playTurnScore(n,{playerName:'Fabi'});
  assert.match(c.audio.at(-1).src,new RegExp(`/neutral/score-${n}\\.mp3`));
 }
 const c=context();c.draw(.999,.999,.999);await c.api.playTurnScore(90,{playerName:'Marian'});
 assert.doesNotMatch(c.audio.at(-1).src,/-gomesch-/);assert.doesNotMatch(c.audio.at(-1).src,/\/neutral\//);
 c.draw(0,0);await c.api.playSpecial('bust',{playerName:'Fabi'});assert.match(c.audio.at(-1).src,/special-bust/);
 c.failNext();c.draw(0,0,0,0,0);await c.api.playTurnScore(20,{playerName:'Fabi'});assert.match(c.audio.at(-1).src,/score-20-(voigt|judith|niebel|fun)/);
 const bonus=context();bonus.draw(0,0,0);await bonus.api.playTurnScore(80,{playerName:'Fabi'});bonus.draw(.025,0,0);bonus.audio[0].events.ended();assert.match(bonus.audio.at(-1).src,/bonus-alf-yeah/);
 console.log('PASS: all 181 neutral assets; 2/3 neutral and 1/3 personal; missing personal scores; fallback; special calls; bonus and Marian rules.');
})().catch(err=>{console.error(err);process.exitCode=1});
