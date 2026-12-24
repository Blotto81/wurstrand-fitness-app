(() => {
  const basePath = "modules/dart-caller/audio";
  const audioVersion = "63";
  const asset = filename => `${basePath}/${filename}?v=${audioVersion}`;
  const NEUTRAL_CALLER_CHANCE = 1 / 3;
  const neutralScore = score => Number.isInteger(score) && score >= 0 && score <= 180
    ? asset(`neutral/score-${score}.mp3`) : "";
  const alfSeven = asset("score-7-fun-alf-01.wav");
  const alfTwentyOne = asset("score-21-fun-alf-01.ogg");
  const alfSixtySix = asset("score-66-fun-alf-01.ogg");
  const voigt = (score, takes = [1]) => takes.map(
    take => asset(`score-${score}-voigt-${String(take).padStart(2, "0")}.wav`)
  );
  const judith = score => asset(`score-${score}-judith-01.wav`);
  const marco = score => asset(`score-${score}-marco-01.wav`);
  const niebel = (score, takes = [1]) => takes.map(
    take => asset(`score-${score}-niebel-${String(take).padStart(2, "0")}.ogg`)
  );

  // Each score owns a list so further callers and alternative takes can be
  // appended without changing the game logic.
  const turnScores = {
    1: voigt(1), 2: voigt(2), 3: voigt(3), 4: voigt(4), 5: voigt(5),
    6: voigt(6, [1, 2, 3]), 7: voigt(7), 8: voigt(8), 9: voigt(9, [1, 2, 3]),
    10: voigt(10), 11: voigt(11), 12: voigt(12, [1, 2, 3]), 13: voigt(13), 14: voigt(14, [1, 2]),
    15: voigt(15), 16: voigt(16, [1, 2]), 17: voigt(17, [1, 2]), 18: voigt(18, [1, 2, 3]),
    19: voigt(19), 20: voigt(20, [1, 2, 3]), 21: voigt(21, [1, 2]), 22: voigt(22),
    24: voigt(24, [1, 2]), 26: voigt(26), 27: voigt(27), 28: voigt(28), 30: voigt(30, [1, 2]), 32: voigt(32),
    33: voigt(33), 36: voigt(36, [1, 2]), 39: voigt(39), 42: voigt(42),
    45: voigt(45), 48: voigt(48), 51: voigt(51, [1, 2, 3]),
    56: voigt(56, [1, 2]), 60: voigt(60), 89: voigt(89)
  };
  for (let score = 1; score <= 180; score += 1) {
    // Judith accidentally repeated 45 in place of 46 in the source recording.
    // Keep 46 on the verified caller pool until a correct take is available.
    // Judith 38 was removed on request; use the existing fallback until a new take is available.
    if (score !== 38 && score !== 46) {
      turnScores[score] = [...(turnScores[score] || []), judith(score)];
    }
  }
  [5, 6, 11, 18, 29, 69].forEach(score => {
    turnScores[score] = [...(turnScores[score] || []), marco(score)];
  });
  [25, 27, 30, 52, 99].forEach(score => {
    turnScores[score] = [...turnScores[score], asset(`score-${score}-marco-01.ogg`)];
  });
  [1, 2, 9, 10, 17, 18, 20, 22, 33, 50, 89, 90, 100].forEach(score => {
    turnScores[score] = [...turnScores[score], ...niebel(score, score === 2 ? [1, 2] : [1])];
  });
  // Gomesch: 61–90, then tens through 180; keep both recordings of 90.
  [...Array.from({ length: 30 }, (_, index) => index + 61), 100, 110, 120, 130, 140, 150, 160, 170, 180].forEach(score => {
    const takes = score === 90 ? [1, 2] : [1];
    turnScores[score] = [...turnScores[score], ...takes.map(take => asset(`score-${score}-gomesch-${String(take).padStart(2, "0")}.wav`))];
  });
  turnScores[7] = [...turnScores[7], asset("score-7-fun-seven-days-01.wav"), alfSeven];
  turnScores[21] = [...turnScores[21], alfTwentyOne];
  turnScores[66] = [...turnScores[66], alfSixtySix];
  turnScores[16] = [...turnScores[16], asset("score-16-fun-albundy-01.wav")];
  turnScores[20] = [...turnScores[20], asset("score-20-fun-20cm-01.wav")];
  [5, 8, 32].forEach(score => {
    turnScores[score] = [...turnScores[score], asset(`score-${score}-fun-homer-01.wav`)];
  });
  turnScores[51] = [...turnScores[51], asset("score-51-fun-playboy-01.wav")];

  const specialCalls = {
    threeMisses: [asset("special-three-misses-fun-alf-01.wav")],
    threeFives: [asset("special-three-fives-fun-01.wav")],
    zero: [
      asset("special-zero-voigt-01.wav"),
      asset("special-zero-judith-01.wav")
    ],
    winner: [
      asset("special-winner-voigt-01.wav"),
      asset("special-winner-judith-01.wav"),
      asset("special-winner-judith-02.wav"),
      asset("special-winner-neutral-01.mp3")
    ],
    bust: [
      asset("special-bust-judith-01.wav"),
      asset("special-bust-judith-02.wav"),
      asset("special-bust-judith-03.wav"),
      asset("special-bust-marco-01.ogg"),
      asset("special-bust-niebel-01.ogg"),
      asset("special-bust-gomesch-01.wav")
    ]
  };
  const rareAlfComment = asset("bonus-alf-yeah-01.ogg");
  const marianPersonalComment = asset("bonus-marian-lustig-01.ogg");
  const scatterAlfComment = asset("bonus-alf-ohneplan-01.ogg");
  const boardOrder = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
  const bonusCalls = [
    asset("bonus-judith-neutral-01.wav"),
    asset("bonus-judith-positive-01.wav"),
    asset("bonus-judith-tease-01.wav")
  ];
  let currentAudio = null;
  let lastSource = "";
  let playbackToken = 0;
  let priorityPlaying = false;
  const pendingPriorityCalls = [];

  function callerName(source) {
    if (source === alfSeven || source === alfTwentyOne || source === alfSixtySix) return "alf";
    if (source.includes("-fun-")) return "fun";
    return source.match(/-(voigt|judith|marco|niebel|gomesch)-/)?.[1] || "wrc";
  }

  function randomSource(sources) {
    if (!sources?.length) return "";
    const alternatives = sources.length > 1
      ? sources.filter(source => source !== lastSource)
      : sources;
    // Avoid forcing Gomesch when the only other caller just played.
    const pool = alternatives.length && !alternatives.every(source => callerName(source) === "gomesch")
      ? alternatives : sources;
    const callerGroups = new Map();
    pool.forEach(source => {
      const caller = callerName(source);
      callerGroups.set(caller, [...(callerGroups.get(caller) || []), source]);
    });
    const groups = [...callerGroups.entries()].map(([caller, takes]) => ({
      caller,
      takes,
      // ALF 7 and 21 retain standard weight; only the 66 gets a modest boost.
      weight: takes.includes(alfSixtySix) ? 1.5 : (caller === "marco" || caller === "niebel") ? 1.25 : caller === "fun" ? 0.35 : caller === "gomesch" ? 0.5 : 1
    }));
    const totalWeight = groups.reduce((sum, group) => sum + group.weight, 0);
    let draw = Math.random() * totalWeight;
    const selectedGroup = groups.find(group => {
      draw -= group.weight;
      return draw <= 0;
    }) || groups[groups.length - 1];
    return selectedGroup.takes[Math.floor(Math.random() * selectedGroup.takes.length)];
  }

  function play(sources, onEnded, priority = false, playerName = "") {
    if (String(playerName).trim().toLowerCase() === "marian") {
      sources = sources?.filter(source => callerName(source) !== "gomesch");
    }
    if (priorityPlaying) {
      if (priority) pendingPriorityCalls.push(sources);
      return Promise.resolve(false);
    }
    const source = randomSource(sources);
    if (!source) return Promise.resolve(false);
    playbackToken += 1;
    const token = playbackToken;
    currentAudio?.pause();
    window.speechSynthesis?.cancel();
    priorityPlaying = priority;
    currentAudio = new Audio(source);
    currentAudio.preload = "auto";
    lastSource = source;
    let settled = false;
    const finish = completed => {
      if (settled || token !== playbackToken) return;
      settled = true;
      priorityPlaying = false;
      if (pendingPriorityCalls.length) {
        play(pendingPriorityCalls.shift(), undefined, true);
      } else if (completed) onEnded?.();
    };
    currentAudio.addEventListener("ended", () => finish(true), { once: true });
    currentAudio.addEventListener("error", () => finish(false), { once: true });
    return currentAudio.play().then(() => true).catch(() => { finish(false); return false; });
  }

  function contextualBonusCalls(score, darts) {
    const calls = [...bonusCalls];
    // A complete, consistent visit is required for remarks about board hits.
    if (darts.length !== 3 || darts.some(dart => !Number.isFinite(dart.base) || ![1, 2, 3].includes(dart.multiplier)) ||
        darts.reduce((sum, dart) => sum + dart.base * dart.multiplier, 0) !== score) return calls;
    const has = (base, multiplier) => darts.some(dart => dart.base === base && dart.multiplier === multiplier);
    const add = name => calls.push(asset(`bonus-gomesch-${name}.wav`));
    [1, 5, 19, 20].forEach(base => { if (has(base, 1)) add(`single-${base}-01`); });
    if (darts.filter(dart => dart.base === 19 && dart.multiplier === 1).length > 1) add("repeat-19-01");
    if (has(25, 2)) { add("bull-01"); add("bull-02"); }
    if (has(20, 2)) add("tops-01");
    if (has(20, 3)) add("triple-20-01");
    if (darts.some(dart => dart.base === 0)) { add("miss-01"); add("miss-02"); }
    if (score > 0 && score <= 40) { add("tease-01"); add("tease-02"); }
    if (darts.every(dart => dart.base > 0)) add("three-hits-01");
    if (score >= 100) add("hundred-club-01");
    return calls;
  }

  // "Ohne Plan" is reserved for a spatially scattered, low-scoring X01 visit;
  // not a normal missed T20, good scores, or purposeful doubles/triples.
  function isScatterVisit(score, darts) {
    if (score <= 0 || score > 45 || darts.length !== 3 ||
        darts.some(({base,multiplier}) => !Number.isInteger(base) || base < 0 || base > 20 || multiplier !== 1) ||
        darts.reduce((sum,dart) => sum + dart.base,0) !== score) return false;
    const positions = darts.filter(dart => dart.base > 0).map(dart => boardOrder.indexOf(dart.base));
    const unique = [...new Set(positions)].sort((a,b) => a-b);
    if (positions.length === 2 && unique.length === 2) {
      const gap = unique[1] - unique[0];
      return Math.min(gap,20-gap) >= 7;
    }
    if (positions.length !== 3 || unique.length !== 3) return false;
    const gaps = [unique[1]-unique[0],unique[2]-unique[1],20+unique[0]-unique[2]];
    return Math.max(...gaps) <= 11;
  }

  function maybePlayBonus(score, darts, playerName) {
    const draw = Math.random();
    // Disjoint intervals: at most one comment after a completed score call.
    // 1% rare ALF, 2% for spatially scattered visits, 0.5% Marian only.
    if (draw >= 0.02 && draw < 0.03) {
      play([rareAlfComment], undefined, false, playerName);
      return;
    }
    if (draw >= 0.03 && draw < 0.05 && isScatterVisit(score, darts)) {
      play([scatterAlfComment], undefined, false, playerName);
      return;
    }
    if (draw >= 0.05 && draw < 0.055 && score > 0 && String(playerName).trim().toLowerCase() === "marian") {
      play([marianPersonalComment], undefined, false, playerName);
      return;
    }
    // Ordinary additional remarks: 2%, and never on zero.
    if (draw >= 0.02 || score === 0) return;
    play(contextualBonusCalls(score, darts), undefined, false, playerName);
  }

  function speakFallback(score) {
    if (priorityPlaying) return Promise.resolve(false);
    if (!("speechSynthesis" in window)) return Promise.resolve(false);
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(String(score));
    utterance.lang = "de-DE";
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
    return Promise.resolve(true);
  }

  window.WRCDartCallerAudio = {
    playTurnScore(score, { dartCount = 0, darts = [], playerName = "" } = {}) {
      if (priorityPlaying) return Promise.resolve(false);
      const numericScore = Number(score);
      const visitDarts = Array.isArray(darts) ? darts.map(({ base, multiplier }) => ({ base, multiplier })) : [];
      const candidates = numericScore === 0 ? specialCalls.zero : turnScores[numericScore];
      const isMarian = String(playerName).trim().toLowerCase() === "marian";
      const sources = candidates?.filter(source => (source !== alfSeven || dartCount === 3) &&
        (!isMarian || callerName(source) !== "gomesch"));
      const ordinaryBonus = () => maybePlayBonus(numericScore, visitDarts, playerName);
      const neutral = neutralScore(numericScore);
      // The neutral caller is a separate choice, not another weighted personal
      // caller. That preserves all personal caller/clip weights within their pool.
      if (neutral && (!sources?.length || (NEUTRAL_CALLER_CHANCE > 0 && Math.random() < NEUTRAL_CALLER_CHANCE))) {
        const expectedToken = playbackToken + 1;
        return play([neutral], ordinaryBonus, false, playerName).then(started => {
          // A failed load must not suppress the score if a personal take exists.
          // Never play a stale fallback over a newer turn or a priority call.
          if (started || playbackToken !== expectedToken || priorityPlaying) return started;
          return sources?.length ? play(sources, ordinaryBonus, false, playerName) : speakFallback(numericScore);
        });
      }
      if (!sources?.length) return speakFallback(numericScore);
      const expectedToken = playbackToken + 1;
      return play(sources, ordinaryBonus, false, playerName).then(started => {
        if (started || playbackToken !== expectedToken || priorityPlaying) return started;
        if (!neutral) return speakFallback(numericScore);
        const fallbackToken = playbackToken + 1;
        return play([neutral], ordinaryBonus, false, playerName).then(ok =>
          ok || playbackToken !== fallbackToken || priorityPlaying ? ok : speakFallback(numericScore));
      });
    },
    playSpecial(event, { playerName = "" } = {}) {
      return play(specialCalls[event], undefined, event === "threeFives" || event === "threeMisses" || event === "winner", playerName);
    },
    playCricketTurn(closedTargets, points, { playerName = "" } = {}) {
      if (priorityPlaying) return Promise.resolve(false);
      const closed = Array.isArray(closedTargets) ? closedTargets.filter(Boolean) : [];
      const numericPoints = Number(points) || 0;
      if (!closed.length && numericPoints <= 0) return Promise.resolve(false);
      if (!closed.length) return this.playTurnScore(numericPoints, { playerName });
      if (!("speechSynthesis" in window)) return numericPoints > 0 ? this.playTurnScore(numericPoints, { playerName }) : Promise.resolve(false);
      playbackToken += 1;
      currentAudio?.pause();
      window.speechSynthesis.cancel();
      const closureText = `${closed.join(" und ")} geschlossen`;
      const utterance = new SpeechSynthesisUtterance(numericPoints > 0 ? `${closureText}, ${numericPoints} Punkte` : closureText);
      utterance.lang = "de-DE";
      utterance.rate = 0.92;
      window.speechSynthesis.speak(utterance);
      return Promise.resolve(true);
    },
    stop() {
      playbackToken += 1;
      priorityPlaying = false;
      pendingPriorityCalls.length = 0;
      currentAudio?.pause();
      currentAudio = null;
      window.speechSynthesis?.cancel();
    }
  };
})();
