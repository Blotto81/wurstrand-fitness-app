const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
function audioContext() {
  let draws = [];
  const instances = [];
  class Audio {
    constructor(src) { this.src = src; this.events = {}; instances.push(this); }
    addEventListener(name, fn) { this.events[name] = fn; }
    pause() {}
    play() { return Promise.resolve(); }
  }
  const c = { window: {}, Audio, Math: Object.assign(Object.create(Math), { random: () => draws.shift() ?? .5 }) };
  vm.runInNewContext(read('modules/dart-caller/dart-caller-audio.js').replace('const NEUTRAL_CALLER_CHANCE = 2 / 3;', 'const NEUTRAL_CALLER_CHANCE = 0;').replace(/\}\)\(\);\s*$/, 'window.test={randomSource,turnScores,specialCalls};})();'), c);
  return { ...c.window, instances, draw: values => { draws = values; } };
}
(async () => {
  const c = audioContext(), api = c.WRCDartCallerAudio;
  const callers = ['voigt', 'judith', 'marco', 'niebel', 'gomesch'];
  const pool = callers.map(name => `score-1-${name}-01.wav`), counts = Object.fromEntries(callers.map(name => [name, 0]));
  for (let i = 0; i < 500; i++) {
    c.draw([(i + .5) / 500, 0]);
    counts[callers[pool.indexOf(c.test.randomSource(pool))]]++;
  }
  assert.deepEqual(counts, { voigt: 100, judith: 100, marco: 125, niebel: 125, gomesch: 50 });
  // Judith's replacement is the single existing 37 slot, with a new cache version.
  const call37=audioContext();
  assert.deepEqual([...call37.test.turnScores[37]], ['modules/dart-caller/audio/score-37-judith-01.wav?v=62']);
  const wav37=fs.readFileSync(path.join(root,'modules/dart-caller/audio/score-37-judith-01.wav'));
  assert.equal(wav37.toString('ascii',0,4),'RIFF');
  assert.equal(wav37.toString('ascii',8,12),'WAVE');
  for(const playerName of ['Marian','Fabi','Basti','Thorsten','Gast']){
    await call37.WRCDartCallerAudio.playTurnScore(37,{dartCount:3,playerName});
    assert.match(call37.instances.at(-1).src,/score-37-judith-01\.wav\?v=62$/);
  }
  assert.equal(call37.test.turnScores[38], undefined);
  assert.ok(!fs.existsSync(path.join(root, 'modules/dart-caller/audio/score-38-judith-01.wav')));
  // Reactivated Voigt takes: verify each filename is registered exactly once for its score.
  for (const filename of ["score-6-voigt-03.wav","score-9-voigt-03.wav","score-12-voigt-02.wav","score-12-voigt-03.wav","score-14-voigt-02.wav","score-16-voigt-02.wav","score-18-voigt-02.wav","score-18-voigt-03.wav","score-20-voigt-03.wav","score-24-voigt-02.wav","score-27-voigt-01.wav","score-30-voigt-02.wav","score-56-voigt-01.wav","score-60-voigt-01.wav"]) {
    const score = Number(filename.split('-')[1]);
    const path = 'modules/dart-caller/audio/' + filename + '?v=62';
    assert.equal(call37.test.turnScores[score].filter(source => source === path).length, 1, filename);
  }
  // Check real PCM data, not the last sample of pre-existing silence padding.
  const audioDir=path.join(root,'modules/dart-caller/audio');
  function pcm16(filename) {
    const wav=fs.readFileSync(path.join(audioDir,filename));
    assert.equal(wav.toString('ascii',0,4),'RIFF');
    assert.equal(wav.toString('ascii',8,12),'WAVE');
    let fmt, data;
    for(let i=12;i+8<=wav.length;){
      const size=wav.readUInt32LE(i+4), type=wav.toString('ascii',i,i+4);
      assert.ok(i+8+size<=wav.length);
      if(type==='fmt ')fmt=wav.subarray(i+8,i+8+size);
      if(type==='data')data=wav.subarray(i+8,i+8+size);
      i+=8+size+(size%2);
    }
    assert.ok(fmt&&data);
    assert.equal(fmt.readUInt16LE(0),1);
    assert.equal(fmt.readUInt16LE(14),16);
    return {data,rate:fmt.readUInt32LE(4),channels:fmt.readUInt16LE(2)};
  }
  const voigtFiles=fs.readdirSync(audioDir).filter(f=>/-voigt-.*\.wav$/.test(f));
  assert.ok(voigtFiles.length>=60);
  for(const name of voigtFiles){
    const {data,rate,channels}=pcm16(name);
    assert.equal(channels,1);
    let last=0,run=0;
    for(let i=0;i<data.length;i+=2){
      const sample=data.readInt16LE(i);
      if(sample===0){
        if(++run===Math.round(rate*.02))assert.ok(Math.abs(last)<=3,name+' discontinuity into silence');
      }else{last=sample;run=0;}
    }
    assert.ok(run>=Math.round(rate*.02),name+' missing silent ending');
  }
  const song20=pcm16('score-20-fun-20cm-01.wav');
  let peak20=0;
  for(let i=0;i<song20.data.length;i+=2)peak20=Math.max(peak20,Math.abs(song20.data.readInt16LE(i)));
  assert.ok(peak20>0&&peak20<13045,'20cm volume should remain safely attenuated');
  assert.equal(c.test.turnScores[20].filter(src=>src.includes('score-20-fun-20cm-01.wav')).length,1);
  // Test the legacy personal pool in isolation (neutral chance intentionally 0).
  // Every numeric score and special call excludes Gomesch for Marian, including alternate takes.
  for (const playerName of ['Marian', ' MARIAN ']) {
    for (let score = 0; score <= 180; score++) {
      c.draw([.999, .999]); await api.playTurnScore(score, { dartCount: 3, playerName });
      assert.ok(c.instances.every(a => !a.src.includes('-gomesch-')), `Marian score ${score}`);
    }
    for (const event of Object.keys(c.test.specialCalls)) {
      api.stop(); c.draw([.999, .999]); await api.playSpecial(event, { playerName });
      assert.ok(c.instances.every(a => !a.src.includes('-gomesch-')), `Marian special ${event}`);
    }
    api.stop();
    await api.playCricketTurn([], 90, { playerName });
    await api.playCricketTurn(['20'], 90, { playerName });
    assert.ok(c.instances.every(a => !a.src.includes('-gomesch-')), 'Cricket including speech fallback');
  }
  // A delayed bonus belongs to its original thrower even after the caller advances the game.
  const darts = [{ base: 20, multiplier: 3 }, { base: 20, multiplier: 1 }, { base: 0, multiplier: 1 }];
  c.draw([0, 0]); await api.playTurnScore(80, { dartCount: 3, darts, playerName: 'Marian' });
  c.draw([0, .999, .999]); c.instances.at(-1).events.ended();
  assert.match(c.instances.at(-1).src, /bonus-judith-/);
  for (const playerName of ['Thorsten', 'Basti', 'Fabi', 'Gast']) {
    c.draw([.999, .999]); await api.playTurnScore(90, { dartCount: 3, playerName });
    assert.match(c.instances.at(-1).src, /score-90-gomesch-/);
    c.draw([.999, .999]); await api.playSpecial('bust', { playerName });
    assert.match(c.instances.at(-1).src, /special-bust-gomesch-/);
    c.draw([0, 0]); await api.playTurnScore(80, { dartCount: 3, darts, playerName });
    c.draw([0, .999, 0]); c.instances.at(-1).events.ended();
    assert.match(c.instances.at(-1).src, /bonus-gomesch-/);
  }
  // Repeating a score with only Judith/Gomesch must not force Gomesch every other visit.
  const repeated = audioContext();
  repeated.draw([0, 0]); await repeated.WRCDartCallerAudio.playTurnScore(61, { playerName: 'Fabi' });
  repeated.draw([0, 0]); await repeated.WRCDartCallerAudio.playTurnScore(61, { playerName: 'Fabi' });
  assert.ok(repeated.instances.every(a => a.src.includes('-judith-')));
  for (const [event, file] of [['threeFives', 'special-three-fives-fun-01'], ['threeMisses', 'special-three-misses-fun-alf-01']]) {
    api.stop(); await api.playSpecial(event, { playerName: 'Marian' }); assert.ok(c.instances.at(-1).src.includes(file));
  }
  const alf = audioContext(); alf.draw([.999, 0]); await alf.WRCDartCallerAudio.playTurnScore(7, { dartCount: 3, playerName: 'Marian' });
  assert.match(alf.instances.at(-1).src, /score-7-fun-alf-/);
  // The shortened ALF 7 has standard caller weight and retains the three-dart rule.
  const sevenWav = fs.readFileSync(path.join(root, 'modules/dart-caller/audio/score-7-fun-alf-01.wav'));
  assert.equal(sevenWav.readUInt32LE(40) / sevenWav.readUInt32LE(28), 3.5);
  const sevenTest = audioContext(), sevenPool = [...sevenTest.test.turnScores[7]];
  const sevenCounts = { voigt: 0, judith: 0, fun: 0, alf: 0 };
  for (let i = 0; i < 335; i++) {
    sevenTest.draw([(i + .5) / 335, 0]);
    const source = sevenTest.test.randomSource(sevenPool);
    sevenCounts[source.includes('-alf-') ? 'alf' : source.match(/-(voigt|judith|fun)-/)[1]]++;
  }
  assert.deepEqual(sevenCounts, { voigt: 100, judith: 100, fun: 35, alf: 100 });
  sevenTest.draw([.999, 0]); await sevenTest.WRCDartCallerAudio.playTurnScore(7, { dartCount: 2, playerName: 'Marian' });
  assert.doesNotMatch(sevenTest.instances.at(-1).src, /-alf-/);
  // ALF's 21 is an additional weighted caller, not a replacement or a special for other scores.
  const alf21 = audioContext();
  const pool21 = [...alf21.test.turnScores[21]];
  assert.ok(pool21.some(s => s.includes('score-21-voigt-01')));
  assert.ok(pool21.some(s => s.includes('score-21-voigt-02')));
  assert.ok(pool21.some(s => s.includes('score-21-judith-')));
  assert.equal(pool21.filter(s => s.includes('score-21-fun-alf-01.ogg')).length, 1);
  assert.ok(Object.entries(alf21.test.turnScores).every(([score, files]) => score === '21' || files.every(s => !s.includes('score-21-fun-alf-01.ogg'))));
  assert.ok(fs.existsSync(path.join(root, 'modules/dart-caller/audio/score-21-fun-alf-01.ogg')));
  // Each of the three voices has equal base probability, regardless of multiple takes.
  const counts21 = { voigt: 0, judith: 0, alf: 0 };
  for (let i = 0; i < 600; i++) {
    alf21.draw([(i + .5) / 600, 0]);
    const source = alf21.test.randomSource(pool21);
    counts21[source.match(/-(voigt|judith|alf)-/)[1]]++;
  }
  assert.deepEqual(counts21, { voigt: 200, judith: 200, alf: 200 });
  for (const dartCount of [1, 2, 3]) {
    const next = audioContext();
    next.draw([.999, 0]); await next.WRCDartCallerAudio.playTurnScore(21, { dartCount, playerName: 'Marian' });
    assert.match(next.instances.at(-1).src, /score-21-fun-alf-01\.ogg\?v=62$/);
    next.draw([.999, 0]); await next.WRCDartCallerAudio.playTurnScore(21, { dartCount, playerName: 'Marian' });
    assert.match(next.instances.at(-1).src, /score-21-(voigt|judith)-/);
  }
  // ALF 66 uses the new clip only for this score, with a 1.5 caller weight.
  const alf66 = audioContext(), pool66 = [...alf66.test.turnScores[66]];
  assert.equal(pool66.filter(s => s.includes('score-66-fun-alf-01.ogg')).length, 1);
  assert.ok(pool66.some(s => s.includes('score-66-judith-')));
  assert.ok(pool66.some(s => s.includes('score-66-gomesch-')));
  assert.ok(Object.entries(alf66.test.turnScores).every(([score, files]) => score === '66' || files.every(s => !s.includes('score-66-fun-alf-01.ogg'))));
  assert.ok(fs.existsSync(path.join(root, 'modules/dart-caller/audio/score-66-fun-alf-01.ogg')));
  const counts66 = { judith: 0, gomesch: 0, alf: 0 };
  for (let i=0; i<300; i++) {
    alf66.draw([(i+.5)/300, 0]);
    const source=alf66.test.randomSource(pool66);
    counts66[source.match(/-(judith|gomesch|alf)-/)[1]]++;
  }
  assert.deepEqual(counts66, { judith:100, gomesch:50, alf:150 });
  for (const playerName of ['Marian','Fabi']) {
    const next=audioContext();
    next.draw([.999,0]); await next.WRCDartCallerAudio.playTurnScore(66,{dartCount:3,playerName});
    assert.match(next.instances.at(-1).src,/score-66-fun-alf-01/);
    next.draw([0,0]); await next.WRCDartCallerAudio.playTurnScore(66,{dartCount:3,playerName});
    assert.match(next.instances.at(-1).src,/score-66-judith-/);
  }
  // Rare ALF quote is exclusive to the additional-comment slot, never a score/special.
  assert.ok(fs.existsSync(path.join(root, 'modules/dart-caller/audio/bonus-alf-yeah-01.ogg')));
  assert.ok(Object.values(alf66.test.turnScores).flat().every(src=>!src.includes('bonus-alf-yeah')));
  assert.ok(Object.values(alf66.test.specialCalls).flat().every(src=>!src.includes('bonus-alf-yeah')));
  const bonusOdds={normal:0,alf:0,none:0};
  for(let i=0;i<1000;i++){
    const run=audioContext();
    run.draw([0,0]); await run.WRCDartCallerAudio.playTurnScore(80,{dartCount:3,playerName:'Fabi'});
    assert.equal(run.instances.length,1);assert.match(run.instances[0].src,/score-80-/);
    run.draw([(i+.5)/1000,0,0]);run.instances[0].events.ended();
    const bonus=run.instances[1]?.src;
    bonusOdds[bonus?(bonus.includes('bonus-alf-yeah')?'alf':'normal'):'none']++;
  }
  assert.deepEqual(bonusOdds,{normal:20,alf:10,none:970});
  for(const score of [0,7,21,66,180]){
    const run=audioContext();run.draw([0,0]);
    await run.WRCDartCallerAudio.playTurnScore(score,{dartCount:3,playerName:'Marian'});
    run.draw([.025,0,0]);run.instances[0].events.ended();
    assert.match(run.instances.at(-1).src,/bonus-alf-yeah-01/);
    run.instances.at(-1).events.ended();assert.equal(run.instances.length,2);
  }
  const interrupted=audioContext();interrupted.draw([0,0]);
  await interrupted.WRCDartCallerAudio.playTurnScore(66,{dartCount:3});
  const old=interrupted.instances[0];interrupted.draw([0,0]);
  await interrupted.WRCDartCallerAudio.playTurnScore(80,{dartCount:3});
  interrupted.draw([.025,0,0]);old.events.ended();
  assert.equal(interrupted.instances.length,2);
  // "Ohne Plan" requires actual spatially scattered X01 darts, not merely a low score.
  assert.ok(fs.existsSync(path.join(root,'modules/dart-caller/audio/bonus-alf-ohneplan-01.ogg')));
  const scatterDarts = bases=>bases.map(base=>({base,multiplier:1}));
  const weirdCases=[scatterDarts([1,3,14]),scatterDarts([20,3,0])];
  for(const darts of weirdCases){
    const score=darts.reduce((sum,dart)=>sum+dart.base,0), counts={normal:0,alf:0,scatter:0,none:0};
    for(let i=0;i<1000;i++){
      const run=audioContext();run.draw([0,0]);
      await run.WRCDartCallerAudio.playTurnScore(score,{dartCount:3,darts,playerName:'Fabi'});
      run.draw([(i+.5)/1000,0,0]);run.instances[0].events.ended();
      const bonus=run.instances[1]?.src;
      counts[!bonus?'none':bonus.includes('bonus-alf-ohneplan')?'scatter':bonus.includes('bonus-alf-yeah')?'alf':'normal']++;
    }
    assert.deepEqual(counts,{normal:20,alf:10,scatter:20,none:950});
  }
  for(const [darts,score] of [
    [scatterDarts([20,1,5]),26], [scatterDarts([1,1,1]),3], [scatterDarts([20,1,0]),21],
    [scatterDarts([0,0,3]),3], [scatterDarts([18,19,20]),57], [scatterDarts([1,3,14]),17],
    [[{base:1,multiplier:3},{base:3,multiplier:1},{base:14,multiplier:1}],20], [[],18]
  ]){
    const run=audioContext();run.draw([0,0]);
    await run.WRCDartCallerAudio.playTurnScore(score,{dartCount:3,darts,playerName:'Fabi'});
    run.draw([.04,0,0]);run.instances[0].events.ended();
    assert.equal(run.instances.length,1);
  }
  // A separate 0.5% personal comment for Marian alone, after his score ends.
  assert.ok(fs.existsSync(path.join(root,'modules/dart-caller/audio/bonus-marian-lustig-01.ogg')));
  assert.ok(Object.values(alf66.test.turnScores).flat().every(src=>!src.includes('bonus-marian-lustig')));
  assert.ok(Object.values(alf66.test.specialCalls).flat().every(src=>!src.includes('bonus-marian-lustig')));
  for(const name of ['Marian',' MARIAN ','Fabi','Thorsten','Basti','Gast']){
    const personalExpected=name.trim().toLowerCase()==='marian';
    const counts={normal:0,alf:0,scatter:0,personal:0,none:0};
    for(let i=0;i<1000;i++){
      const run=audioContext();run.draw([0,0]);
      await run.WRCDartCallerAudio.playTurnScore(18,{dartCount:3,darts:scatterDarts([1,3,14]),playerName:name});
      assert.equal(run.instances.length,1);assert.match(run.instances[0].src,/score-18-/);
      run.draw([(i+.5)/1000,0,0]);run.instances[0].events.ended();
      const bonus=run.instances[1]?.src;
      counts[!bonus?'none':bonus.includes('bonus-marian-lustig')?'personal':bonus.includes('bonus-alf-ohneplan')?'scatter':bonus.includes('bonus-alf-yeah')?'alf':'normal']++;
      if(bonus){run.instances[1].events.ended();assert.equal(run.instances.length,2);}
    }
    assert.deepEqual(counts,{normal:20,alf:10,scatter:20,personal:personalExpected?5:0,none:personalExpected?945:950});
  }
  const personal=audioContext();
  personal.draw([0,0]);await personal.WRCDartCallerAudio.playTurnScore(0,{dartCount:3,playerName:'Marian'});
  personal.draw([.0525,0,0]);personal.instances[0].events.ended();assert.equal(personal.instances.length,1);
  personal.draw([0,0]);await personal.WRCDartCallerAudio.playSpecial('bust',{playerName:'Marian'});
  personal.draw([.0525,0,0]);personal.instances[1].events.ended();assert.equal(personal.instances.length,2);
  personal.draw([0,0]);await personal.WRCDartCallerAudio.playTurnScore(66,{dartCount:3,playerName:'Marian'});
  const oldMarian=personal.instances[2];personal.draw([0,0]);
  await personal.WRCDartCallerAudio.playTurnScore(66,{dartCount:3,playerName:'Fabi'});
  personal.draw([.0525,0,0]);oldMarian.events.ended();assert.equal(personal.instances.length,4);
  // Exercise the actual caller's throw and finish paths; no game is saved to a backend.
  const calls = [], mount = { querySelectorAll: () => [], querySelector: () => null, addEventListener() {} };
  const game = { window: { matchMedia: () => ({ matches: true }), setTimeout: () => 1, clearTimeout() {},
    WRCDartCallerAudio: { playSpecial: (event, options) => calls.push({ event, options }), playTurnScore: (score, options) => calls.push({ score, options }) } },
    document: { getElementById: () => mount, addEventListener() {} }, navigator: {}, console, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
  vm.runInNewContext(read('modules/dart-caller/dart-caller.js').replace(/  render\(\);\s*\}\)\(\);\s*$/, 'window.test={addDart,finishTurn,set:s=>{turnTimer=null;state={...freshState(),...s}}};})();'), game);
  const t = game.window.test;
  const players = score => [{ name: 'Marian', score, dartsThrown: 0, scoredPoints: 0, highestTurn: 0 }, { name: 'Fabi', score: 501 }];
  t.set({ screen: 'game', turnStartScore: 501, players: players(501) });
  t.addDart(20, 1); t.addDart(20, 1); t.addDart(20, 1); t.finishTurn();
  assert.equal(calls.at(-1).options.playerName, 'Marian'); assert.equal(calls.at(-1).score, 60);
  t.set({ screen: 'game', turnStartScore: 501, players: players(501) });
  t.addDart(20, 1); t.addDart(1, 1); t.addDart(0, 1); t.finishTurn();
  assert.equal(calls.at(-1).options.playerName, 'Marian'); assert.equal(calls.at(-1).score, 21);
  t.set({ screen: 'game', turnStartScore: 2, players: players(2) }); t.addDart(20, 1);
  assert.equal(calls.at(-1).event, 'bust'); assert.equal(calls.at(-1).options.playerName, 'Marian');
  const cricket = { state: { completed: false, darts: [{ pointsAdded: 60 }], throwers: [{ name: 'Marian' }, { name: 'Fabi' }], currentThrower: 0, turnNumber: 1 },
    turnTimer: null, persist() {}, render() {}, window: { clearTimeout() {}, WRCDartCallerAudio: { playCricketTurn: (closed, points, options) => calls.push({ points, options }) } } };
  cricket.activeThrower = () => cricket.state.throwers[cricket.state.currentThrower];
  vm.runInNewContext(read('modules/dart-caller/dart-cricket.js').split('\n').find(line => line.includes('function finishTurn()')), cricket);
  cricket.finishTurn(); assert.equal(calls.at(-1).options.playerName, 'Marian'); assert.equal(cricket.state.currentThrower, 1);
  for (const name of ['dart-caller-audio.js', 'dart-caller.js', 'dart-cricket.js']) new vm.Script(read('modules/dart-caller/' + name));
  console.log('PASS: half Gomesch weight; no self-calls for Marian across scores, bust, bonuses and Cricket; delayed ownership; other players; repeat-score selection; priority specials, ALF and real caller context.');
})().catch(error => { console.error(error); process.exitCode = 1; });
