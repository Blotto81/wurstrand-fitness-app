(() => {
  const GAP_MS = 2500;
  const FINAL_GAP_MS = 1000;
  const LOAD_TIMEOUT_MS = 15000;
  const SPEECH_TIMEOUT_MS = 6500;
  const MAX_RECORDING_MS = 300000;
  let active = null;
  const key = value => String(value ?? "").trim().toLowerCase();
  const esc = value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  const catalog = () => window.WRCDartWalkOnCatalog || {};
  function recordingsFor(player) {
    return (catalog().recordings || []).filter(recording => recording
      && key(recording.player) === key(player) && key(recording.mc)
      && ["de", "en"].includes(key(recording.language))
      && /^modules\/dart-caller\/walk-ons\/[\w./-]+\.(?:mp3|ogg|wav|m4a)$/i.test(recording.src || "")
      && !recording.src.includes(".."));
  }

  // Randomize the MC first, then the take. An MC with several languages or
  // recordings does not get a higher chance. Every player draws independently.
  function chooseRecording(player, random = Math.random) {
    const groups = new Map();
    for (const recording of recordingsFor(player)) {
      const id = key(recording.mc);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(recording);
    }
    const choices = [...groups.values()];
    if (!choices.length) return null;
    const takes = choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))];
    return takes[Math.min(takes.length - 1, Math.floor(random() * takes.length))];
  }

  // Build one lineup for the whole opening, in a random stage order.
  // Never draw from the full player pool again when advancing.
  function stageOrder(players, random = Math.random) {
    const seen = new Set();
    const order = [];
    for (const value of players) {
      const player = String(value ?? "").trim();
      const id = key(player);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      order.push(player);
    }
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  function setupMarkup(checked, players = []) {
    const ready = players.filter(player => recordingsFor(player).length).length;
    return `<label class="dart-walkon-option">
      <input type="checkbox" data-walkon-toggle ${checked ? "checked" : ""}>
      <span><strong>🎙️ Dartabend mit MC eröffnen</strong><small>Jeden Walk-on einzeln starten</small></span>
    </label>${checked ? `<p class="dart-walkon-setup-note">${!players.length ? "Wähle die Spieler für den Abend." : ready === players.length ? "Jeder Spieler wird einmal in zufälliger Reihenfolge aufgerufen." : ready === 0 ? "Persönliche Aufnahmen folgen. Bis dahin werden die Namen neutral angesagt." : "Wo noch eine Aufnahme fehlt, wird der Name neutral angesagt."}</p>` : ""}`;
  }

  function cancel() {
    if (active) endRun(active, false);
  }

  function isCurrent(run, step) {
    return active === run && run.step === step;
  }

  function clearStep(run) {
    run.step++;
    window.clearTimeout(run.timer);
    window.clearTimeout(run.gap);
    run.timer = null;
    run.gap = null;
    run.audio.onended = null;
    run.audio.onerror = null;
    run.audio.pause();
    run.audio.removeAttribute("src");
    run.audio.load();
    if (run.speech) {
      run.speech.onend = null;
      run.speech.onerror = null;
      run.speech = null;
      window.speechSynthesis?.cancel();
    }
    run.play.hidden = true;
    run.play.disabled = true;
  }

  async function keepScreenAwake(run) {
    if (active !== run || run.wakeLock || run.wakePending || !navigator.wakeLock || document.hidden) return;
    run.wakePending = true;
    try {
      const lock = await navigator.wakeLock.request("screen");
      if (active !== run) { await lock.release(); return; }
      run.wakeLock = lock;
      lock.addEventListener("release", () => { if (run.wakeLock === lock) run.wakeLock = null; }, { once: true });
    } catch { /* Optional on supported devices. */ }
    finally { run.wakePending = false; }
  }

  function endRun(run, launch) {
    if (active !== run) return;
    active = null;
    clearStep(run);
    run.wakeLock?.release().catch(() => {});
    if (run.dialog.open) run.dialog.close();
    run.dialog.remove();
    if (launch) run.onFinish();
  }

  function completePlayer(run, step) {
    if (!isCurrent(run, step)) return;
    clearStep(run);
    const final = run.index >= run.lineup.length - 1;
    run.status.textContent = final ? "Bereit fürs Board" : "Der nächste Spieler ist gleich bereit …";
    run.phase = run.dialog.dataset.phase = "gap";
    run.progress.value = run.index + 1;
    run.skip.disabled = true;
    run.skip.hidden = true;
    run.gap = window.setTimeout(() => {
      if (active !== run) return;
      if (final) endRun(run, true);
      else presentPlayer(run, run.index + 1);
    }, final ? FINAL_GAP_MS : GAP_MS);
  }

  function neutralAnnouncement(run, step, failed = false) {
    if (!isCurrent(run, step)) return;
    clearStep(run);
    const currentStep = run.step;
    run.phase = run.dialog.dataset.phase = "playing";
    const player = run.lineup[run.index].player;
    run.status.textContent = failed ? "Aufnahme nicht verfügbar · neutrale Ansage" : "Namensansage";
    const finish = () => completePlayer(run, currentStep);
    run.timer = window.setTimeout(finish, SPEECH_TIMEOUT_MS);
    if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== "function") {
      window.clearTimeout(run.timer);
      run.timer = window.setTimeout(finish, 2300);
      return;
    }
    try {
      const utterance = new window.SpeechSynthesisUtterance(`Willkommen am Board, ${player}!`);
      utterance.lang = "de-DE";
      utterance.rate = 0.94;
      utterance.onend = finish;
      utterance.onerror = finish;
      run.speech = utterance;
      window.speechSynthesis.speak(utterance);
    } catch {
      window.clearTimeout(run.timer);
      run.timer = window.setTimeout(finish, 2300);
    }
  }

  function playRecording(run, step) {
    if (!isCurrent(run, step)) return;
    run.phase = run.dialog.dataset.phase = "playing";
    run.play.hidden = true;
    run.play.disabled = true;
    run.status.textContent = "Walk-on läuft …";
    window.clearTimeout(run.timer);
    run.timer = window.setTimeout(() => neutralAnnouncement(run, step, true), LOAD_TIMEOUT_MS);
    // Reuse the same media element throughout an opening. On browsers that
    // require another user gesture, offer an explicit play action, not silence.
    try {
      Promise.resolve(run.audio.play()).then(() => {
        if (!isCurrent(run, step)) return;
        window.clearTimeout(run.timer);
        run.timer = window.setTimeout(() => completePlayer(run, step), MAX_RECORDING_MS);
      }).catch(error => {
        if (!isCurrent(run, step)) return;
        window.clearTimeout(run.timer);
        if (error?.name === "NotAllowedError") {
          run.phase = run.dialog.dataset.phase = "retry";
          run.status.textContent = "Ton konnte nicht starten. Bitte erneut versuchen.";
          run.play.textContent = "▶ Ton erneut starten";
          run.play.disabled = false;
          run.play.hidden = false;
          run.play.focus();
        } else neutralAnnouncement(run, step, true);
      });
    } catch {
      neutralAnnouncement(run, step, true);
    }
  }

  function presentPlayer(run, index) {
    if (active !== run) return;
    clearStep(run);
    run.index = index;
    run.phase = run.dialog.dataset.phase = "ready";
    run.skip.disabled = true;
    run.skip.hidden = true;
    const { player, profile } = run.lineup[index];
    run.counter.textContent = `${index + 1} von ${run.lineup.length}`;
    run.progress.value = index;
    run.name.textContent = player;
    run.nickname.textContent = profile.nickname || "";
    run.nickname.hidden = !profile.nickname;
    run.initial.textContent = player.trim().charAt(0).toUpperCase();
    run.portrait.hidden = !profile.image;
    run.initial.hidden = !!profile.image;
    run.portrait.onerror = () => { run.portrait.hidden = true; run.initial.hidden = false; };
    if (profile.image) run.portrait.src = profile.image;
    else run.portrait.removeAttribute("src");
    run.status.textContent = "Bereit für den Walk-on";
    run.play.textContent = "▶ " + player + " aufrufen";
    run.play.disabled = false;
    run.play.hidden = false;
    run.play.focus();
  }

  function startPlayer(run) {
    if (active !== run) return;
    if (run.phase === "retry") {
      playRecording(run, run.step);
      return;
    }
    if (run.phase !== "ready") return;
    // Lock the phase before starting any audio, even for rapid double taps.
    run.phase = run.dialog.dataset.phase = "playing";
    run.play.disabled = true;
    run.play.hidden = true;
    run.skip.disabled = false;
    run.skip.hidden = false;
    const step = run.step;
    const { recording } = run.lineup[run.index];
    if (!recording) {
      neutralAnnouncement(run, step);
      return;
    }
    run.audio.onended = () => { if (run.audio.ended) completePlayer(run, step); };
    run.audio.onerror = () => { if (run.audio.error) neutralAnnouncement(run, step, true); };
    run.audio.src = recording.src;
    playRecording(run, step);
  }

  function start(players, onFinish) {
    if (active) return false;
    const unique = stageOrder(players);
    if (!unique.length || typeof onFinish !== "function") return false;
    const lineup = unique.map(player => ({
      player, profile: catalog().players?.[key(player)] || {}, recording: chooseRecording(player)
    }));
    const dialog = document.createElement("dialog");
    if (typeof dialog.showModal !== "function") {
      window.alert?.("Die MC-Eröffnung ist in diesem Browser nicht verfügbar. Du kannst sie in der Spielauswahl deaktivieren.");
      return false;
    }
    dialog.className = "dart-walkon-stage";
    dialog.setAttribute("aria-label", "WRC Dartabend eröffnen");
    dialog.innerHTML = `
      <div class="dart-walkon-inner">
        <header class="dart-walkon-top"><span class="dart-walkon-brand">WRC <span>·</span> WALK-ON</span><span data-walkon-counter></span></header>
        <progress class="dart-walkon-progress" max="${lineup.length}" value="0" aria-label="Spielervorstellungen"></progress>
        <div class="dart-walkon-center">
          <div class="dart-walkon-portrait"><img data-walkon-portrait alt="" hidden><span data-walkon-initial aria-hidden="true"></span></div>
          <div class="dart-walkon-player" aria-live="polite" aria-atomic="true">
            <h2 data-walkon-name></h2>
            <p data-walkon-nickname hidden></p>
          </div>
          <p class="dart-walkon-status" data-walkon-status role="status"></p>
          <button type="button" class="dart-walkon-play" data-walkon-play hidden disabled>▶ Aufruf starten</button>
        </div>
        <footer class="dart-walkon-actions">
          <button type="button" data-walkon-skip hidden disabled>Walk-on beenden</button>
          <button type="button" data-walkon-cancel>Eröffnung abbrechen</button>
        </footer>
        <audio preload="auto" aria-hidden="true"></audio>
      </div>`;
    const q = selector => dialog.querySelector(selector);
    const run = {
      dialog, lineup, onFinish, step: 0, index: 0, phase: "ready", timer: null, gap: null, speech: null, wakeLock: null, wakePending: false,
      audio: q("audio"), counter: q("[data-walkon-counter]"), progress: q("progress"),
      name: q("[data-walkon-name]"), nickname: q("[data-walkon-nickname]"),
      initial: q("[data-walkon-initial]"), portrait: q("[data-walkon-portrait]"),
      status: q("[data-walkon-status]"), play: q("[data-walkon-play]"), skip: q("[data-walkon-skip]")
    };
    q("[data-walkon-cancel]").addEventListener("click", () => endRun(run, false));
    run.skip.addEventListener("click", () => {
      if (active !== run || !["playing", "retry"].includes(run.phase)) return;
      completePlayer(run, run.step);
    });
    run.play.addEventListener("click", () => startPlayer(run));
    dialog.addEventListener("cancel", event => { event.preventDefault(); endRun(run, false); });
    dialog.addEventListener("close", () => { if (active === run) endRun(run, false); });
    window.WRCDartCallerAudio?.stop();
    active = run;
    document.body.append(dialog);
    try { dialog.showModal(); } catch { endRun(run, false); window.alert?.("Die MC-Eröffnung konnte nicht geöffnet werden. Bitte erneut versuchen."); return false; }
    presentPlayer(run, 0);
    keepScreenAwake(run);
    return true;
  }

  document.addEventListener("visibilitychange", () => { if (active && !document.hidden) keepScreenAwake(active); });
  window.addEventListener("pagehide", cancel);
  window.addEventListener("popstate", cancel);
  window.WRCDartWalkOns = { chooseRecording, recordingsFor, setupMarkup, start, cancel };
})();
