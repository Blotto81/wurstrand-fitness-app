const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, 'modules/dart-caller', file), 'utf8');
const readRoot = file => fs.readFileSync(path.join(root, file), 'utf8');

function stageContext() {
  let now = 0, id = 0, dialog, launchCount = 0, playPolicy = 'allowed';
  const timers = new Map(), voices = [], listeners = {};
  class Element {
    constructor() { this.events = {}; this.dataset = {}; this.hidden = false; this.disabled = false; }
    addEventListener(event, callback) { this.events[event] = callback; }
    setAttribute() {}
    removeAttribute(attr) { delete this[attr]; }
    focus() { this.focused = true; }
    click() { if (!this.disabled) this.events.click?.(); }
  }
  class Dialog extends Element {
    constructor() { super(); this.nodes = {}; this.open = false; }
    querySelector(selector) {
      if (!this.nodes[selector]) {
        const node = new Element();
        if (selector === 'audio') {
          node.play = () => playPolicy === 'blocked' ? Promise.reject({name: 'NotAllowedError'}) : Promise.resolve();
          node.pause = () => { node.paused = true; };
          node.load = () => {};
        }
        this.nodes[selector] = node;
      }
      return this.nodes[selector];
    }
    showModal() { this.open = true; }
    close() { this.open = false; this.events.close?.(); }
    remove() { this.removed = true; }
  }
  const c = {
    console, navigator: {}, document: {
      hidden: false, addEventListener() {},
      createElement(tag) { assert.equal(tag, 'dialog'); return new Dialog(); },
      body: { append(node) { dialog = node; } }
    }, Math: Object.assign(Object.create(Math), { random: () => .25 }),
    setTimeout(fn, delay) { const i = ++id; timers.set(i, {fn, at:now+delay}); return i; },
    clearTimeout(i) { timers.delete(i); },
    addEventListener(name, fn) { listeners[name]=fn; },
    SpeechSynthesisUtterance: class { constructor(text) {this.text=text;} },
    speechSynthesis: { speak(utterance) { voices.push(utterance); }, cancel() {} },
    WRCDartCallerAudio: { stop() {} }
  };
  c.window = c;
  const ctx=vm.createContext(c);
  for(const file of ['dart-walkon-catalog.js','dart-walkons.js']) vm.runInContext(read(file),ctx);
  const api=ctx.WRCDartWalkOns;
  return {ctx,api,voices,listeners,dialog:()=>dialog,q:selector=>dialog.querySelector(selector),
    start: names=>api.start(names,()=>launchCount++), launched:()=>launchCount,
    policy:value=>playPolicy=value,
    tick(ms) {
      const end=now+ms;
      while(true) {
        const next=[...timers.entries()].sort((a,b)=>a[1].at-b[1].at)[0];
        if(!next||next[1].at>end)break;
        timers.delete(next[0]);now=next[1].at;next[1].fn();
      }
      now=end;
    }
  };
}

function gameContext(mode) {
  const values = new Map(), calls = [];
  const mount = { querySelectorAll:()=>[], querySelector:()=>null, addEventListener() {}, innerHTML:'' };
  const ctx = {
    console, navigator:{}, document:{ getElementById:()=>mount, addEventListener(){} },
    localStorage:{ getItem:k=>values.get(k)??null, setItem:(k,v)=>values.set(k,v), removeItem:k=>values.delete(k) },
    matchMedia:()=>({matches:true}), setTimeout:()=>1, clearTimeout(){}, structuredClone,
    WRCDartWalkOns:{ setupMarkup:()=>'<input data-walkon-toggle>', start:(names,finish)=>{ calls.push({names:[...names],finish}); return true; }, cancel(){} }
  };
  ctx.window=ctx;
  vm.createContext(ctx);
  if(mode==='x01') {
    vm.runInContext(read('dart-caller.js').replace(/  render\(\);\s*\}\)\(\);\s*$/, 'window.test={launchGame,startGame,get:()=>state,set:s=>state={...freshState(),...s}};})();'),ctx);
  } else {
    vm.runInContext(read('dart-cricket.js').replace(/\}\)\(\);\s*$/, 'window.test={launchGame,startGame,rematch,get:()=>state,set:s=>state={...freshState(),...s}};})();'),ctx);
  }
  return {test:ctx.test,calls,values,mount};
}

(async()=>{
  const s=stageContext();
  assert.equal(s.api.chooseRecording('Gast'),null);
  const approvedMarian=s.api.chooseRecording(' Marian ');
  assert.equal(approvedMarian.mc,'Hartmut');
  assert.equal(approvedMarian.language,'de');
  assert.match(approvedMarian.src,/marian-hartmut-de-one-week/);
  assert.equal(s.ctx.WRCDartWalkOnCatalog.players.marian.nickname,'Gomesch');
  const marianLanguages={de:0,en:0};
  for(let i=0;i<200;i++){
    const draws=[.25,(i+.5)/200];
    const record=s.api.chooseRecording('Marian',()=>draws.shift());
    assert.equal(record.mc,'Hartmut');
    assert.ok(fs.existsSync(path.join(root,record.src)));
    marianLanguages[record.language]++;
  }
  assert.deepEqual(marianLanguages,{de:100,en:100});
  assert.equal(s.ctx.WRCDartWalkOnCatalog.recordings.length,12);
  const approvedThorsten=s.api.chooseRecording(' Thorsten ');
  assert.equal(approvedThorsten.mc,'Hartmut');
  assert.equal(approvedThorsten.language,'de');
  assert.match(approvedThorsten.src,/thorsten-hartmut-de-hooked-on-a-feeling/);
  assert.equal(s.ctx.WRCDartWalkOnCatalog.players.thorsten.nickname,'Mastermind');
  const thorstenLanguages={de:0,en:0};
  for(let i=0;i<200;i++){
    const draws=[.25,(i+.5)/200];
    const record=s.api.chooseRecording('Thorsten',()=>draws.shift());
    assert.equal(record.mc,'Hartmut');
    assert.ok(fs.existsSync(path.join(root,record.src)));
    thorstenLanguages[record.language]++;
  }
  assert.deepEqual(thorstenLanguages,{de:100,en:100});
  const approvedFabi=s.api.chooseRecording(' Fabi ');
  assert.equal(approvedFabi.mc,'Hartmut');
  assert.equal(approvedFabi.language,'de');
  assert.ok(fs.existsSync(path.join(root,approvedFabi.src)));
  assert.match(approvedFabi.src,/fabi-hartmut-de-angels/);
  const fabiLanguages={de:0,en:0};
  for(let i=0;i<200;i++){
    const draws=[.25,(i+.5)/200];
    const record=s.api.chooseRecording('Fabi',()=>draws.shift());
    assert.equal(record.mc,'Hartmut');
    assert.ok(fs.existsSync(path.join(root,record.src)));
    fabiLanguages[record.language]++;
  }
  assert.deepEqual(fabiLanguages,{de:100,en:100});
  const approvedBasti = s.api.chooseRecording('Basti');
  assert.equal(approvedBasti.mc, 'Hartmut');
  assert.equal(approvedBasti.language, 'de');
  assert.equal(s.ctx.WRCDartWalkOnCatalog.players.basti.nickname, 'The Young Gun');
  assert.equal(s.ctx.WRCDartWalkOnCatalog.players.fabi.nickname, 'The Grandmaster');
  assert.ok(fs.existsSync(path.join(root, approvedBasti.src)));
  const bastiLanguages={de:0,en:0};
  for(let i=0;i<200;i++){
    const draws=[.25,(i+.5)/200];
    const record=s.api.chooseRecording('Basti',()=>draws.shift());
    assert.equal(record.mc,'Hartmut');
    assert.ok(fs.existsSync(path.join(root,record.src)));
    bastiLanguages[record.language]++;
  }
  assert.deepEqual(bastiLanguages,{de:100,en:100});
  // All real players use their personal versions; both MCs must have
  // equal probability even though Hartmut has two languages and Judith one.
  for (const [player, song] of Object.entries({
    basti: 'mein-ding', fabi: 'angels', thorsten: 'hooked-on-a-feeling', marian: 'one-week'
  })) {
    const real = s.api.recordingsFor(player);
    assert.equal(real.length, 3);
    assert.equal(new Set(real.map(r=>r.src)).size, 3);
    for (const r of real) {
      assert.equal(r.player, player);
      assert.ok(fs.statSync(path.join(root,r.src)).size>100000);
      assert.ok(r.src.includes(song));
    }
    const selected = {'Hartmut:de':0, 'Hartmut:en':0, 'Judith:en':0};
    for (let i=0;i<200;i++) {
      for (const take of [.25,.75]) {
        const draws=[(i+.5)/200,take];
        const r=s.api.chooseRecording(player,()=>draws.shift());
        selected[r.mc+':'+r.language]++;
      }
    }
    assert.deepEqual(selected,{'Hartmut:de':100,'Hartmut:en':100,'Judith:en':200});
  }
  const clip=(player,mc,language,take)=>({player,mc,language,src:`modules/dart-caller/walk-ons/${player}-${mc}-${language}-${take}.mp3`});
  s.ctx.WRCDartWalkOnCatalog.recordings=[
    clip('fabi','Hartmut','de',1),clip('fabi','Hartmut','en',2),clip('fabi','Alex','en',1),
    clip('thorsten','Alex','en',1),{...clip('fabi','Wrong','de',1),src:'https://example.com/file.mp3'}
  ];
  const counts={Hartmut:0,Alex:0};
  for(let i=0;i<200;i++){
    const draws=[(i+.5)/200,.75];
    const record=s.api.chooseRecording(' FABI ',()=>draws.shift());
    counts[record.mc]++;
    assert.equal(record.language,'en');
  }
  assert.deepEqual(counts,{Hartmut:100,Alex:100});
  assert.equal(s.api.chooseRecording('Thorsten').mc,'Alex');
  assert.match(s.api.setupMarkup(true,['Fabi','Gast']),/fehlt/);
  s.start(['Fabi','Thorsten','Gast']);
  assert.equal(s.dialog().open,true);
  assert.equal(s.launched(),0);
  assert.equal(s.q('[data-walkon-name]').textContent,'Fabi');
  const audio=s.q('audio'); assert.match(audio.src,/fabi-Hartmut/);
  await Promise.resolve();
  audio.ended=true;audio.onended();
  s.tick(2499);assert.equal(s.q('[data-walkon-name]').textContent,'Fabi');
  s.tick(1); assert.equal(s.q('[data-walkon-name]').textContent,'Thorsten');
  assert.match(audio.src,/thorsten-Alex-en/);
  s.q('[data-walkon-skip]').click();
  assert.equal(s.q('[data-walkon-name]').textContent,'Gast');
  assert.match(s.voices.at(-1).text,/Gast/);
  s.voices.at(-1).onend();s.tick(999);assert.equal(s.launched(),0);
  s.tick(1);assert.equal(s.launched(),1);assert.equal(s.dialog().removed,true);
  s.tick(100000);assert.equal(s.launched(),1);

  const blocked=stageContext();
  blocked.ctx.WRCDartWalkOnCatalog.recordings=[clip('fabi','Hartmut','de',1)];
  blocked.policy('blocked');blocked.start(['Fabi']);
  await new Promise(setImmediate);
  assert.equal(blocked.q('[data-walkon-retry]').hidden,false);
  blocked.policy('allowed');blocked.q('[data-walkon-retry]').click();
  await Promise.resolve();assert.equal(blocked.q('[data-walkon-retry]').hidden,true);
  blocked.q('[data-walkon-finish]').click();assert.equal(blocked.launched(),1);
  blocked.tick(300000);assert.equal(blocked.launched(),1);

  const failed=stageContext();
  failed.ctx.WRCDartWalkOnCatalog.recordings=[clip('thorsten','Alex','en',1)];
  failed.start(['Thorsten','Gast']);
  failed.q('audio').error={code:4};failed.q('audio').onerror();
  assert.match(failed.voices.at(-1).text,/Thorsten/);
  failed.listeners.popstate();failed.tick(300000);assert.equal(failed.launched(),0);
  assert.equal(failed.dialog().removed,true);
  const noSpeech=stageContext();delete noSpeech.ctx.speechSynthesis;
  noSpeech.start(['Gast']);noSpeech.tick(2299);assert.equal(noSpeech.launched(),0);
  noSpeech.tick(1001);assert.equal(noSpeech.launched(),1);

  const x=gameContext('x01');
  x.test.set({selectedPlayers:['Fabi','Basti'],walkOnsRequested:true});
  x.test.launchGame();
  assert.equal(x.calls.length,1);assert.equal(x.values.size,0);assert.equal(x.test.get().startedAt,null);
  assert.equal(x.test.get().screen,'setup');
  x.calls[0].finish();
  assert.equal(x.test.get().screen,'game');
  assert.deepEqual([...x.test.get().players.map(p=>p.name)],x.calls[0].names);
  assert.equal(x.test.get().walkOnsRequested,false);
  assert.equal(x.values.size,1);
  x.test.set({selectedPlayers:['Fabi','Basti'],walkOnsRequested:false});x.test.launchGame();
  assert.equal(x.calls.length,1);assert.equal(x.test.get().screen,'game');

  const cr=gameContext('cricket');
  cr.test.set({gameType:'team',selectedPlayers:['Thorsten','Basti','Marian','Fabi'],teams:{Thorsten:'wursti',Basti:'wursti',Marian:'bertha',Fabi:'bertha'},walkOnsRequested:true});
  cr.test.launchGame();assert.equal(cr.calls.length,1);assert.equal(cr.values.size,0);
  assert.equal(cr.test.get().startedAt,null);cr.calls[0].finish();
  assert.equal(cr.test.get().screen,'game');
  assert.equal(cr.test.get().throwers[cr.test.get().currentThrower].name,cr.calls[0].names[0]);
  assert.equal(cr.test.get().walkOnsRequested,false);
  cr.test.rematch();assert.equal(cr.calls.length,1);assert.equal(cr.test.get().screen,'game');
  cr.test.set({gameType:'solo',selectedPlayers:['Fabi','Basti'],walkOnsRequested:true});
  cr.test.launchGame();assert.equal(cr.calls.length,2);cr.calls[1].finish();
  assert.equal(cr.test.get().throwers[cr.test.get().currentThrower].name,cr.calls[1].names[0]);

  const html=readRoot('index.html'),sw=readRoot('service-worker.js');
  for(const asset of ['dart-walkon-catalog.js','dart-walkons.js','dart-walkons.css']){
    assert.ok(html.includes('modules/dart-caller/'+asset));
    assert.ok(sw.includes('modules/dart-caller/'+asset));
  }
  assert.ok(html.indexOf('dart-walkons.js')<html.indexOf('dart-cricket.js'));
  console.log('PASS: equal MC selection across multiple takes/languages, independent player selection, pause/auto-start, skip, autoplay retry, missing audio and speech fallback, cancellation, X01 + both Cricket modes, actual start order, game clock/save, rematch and PWA assets.');
})().catch(err=>{console.error(err);process.exitCode=1;});
