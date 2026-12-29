(() => {
  const mount = document.getElementById("dartCallerMount");
  const openButton = document.getElementById("openDartCaller");
  const selection = document.getElementById("dartModeSelection");
  const resultCapture = document.getElementById("dartResultCapture");
  if (!mount || !openButton || !selection || !resultCapture) return;

  const GAME_STORAGE_KEY = "wrc-dart-caller-game-v1";

  const availablePlayers = typeof people !== "undefined" && Array.isArray(people)
    ? people.slice(0, 4)
    : ["Thorsten", "Basti", "Marian", "Fabi"];
  let state = freshState();
  let turnTimer = null;
  let inputFeedbackTimer = null;
  let toastTimer = null;
  let highTurnTimer = null;
  let highTurnHighlight = null;
  let highTurnHistory = new Map();
  let highTurnHistoryReady = false;
  let highTurnHistoryRequest = 0;
  let wakeLock = null;
  let saveGeneration = 0;
  let savedGame = readSavedGame();

  function freshState() {
    return {
      screen: "setup",
      mode: 501,
      selectedPlayers: [],
      walkOnsRequested: false,
      guestPlayers: [],
      players: [],
      currentPlayer: 0,
      turnStartScore: 0,
      turnNumber: 1,
      startedAt: null,
      completedAt: null,
      darts: [],
      throwLog: [],
      turnBusted: false,
      multiplier: 1,
      lastInput: null,
      transition: null,
      toast: "",
      undoStack: [],
      winner: null,
      finishOrder: [],
      awaitingPlacementDecision: false,
      winnerCelebrated: false,
      completed: false,
      saving: false,
      saved: false,
      savedGameId: null,
      checkoutGapNotice: null,
      saveError: ""
    };
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function formatSavedAt(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Laufender Spielstand";
    return `Gesichert ${date.toLocaleDateString("de-DE")} · ${date.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}`;
  }

  function readSavedGame() {
    try {
      const saved = JSON.parse(localStorage.getItem(GAME_STORAGE_KEY));
      if (!saved || saved.version !== 1 || !saved.state || ![301, 501].includes(saved.state.mode)) return null;
      if (!Array.isArray(saved.state.players) || !saved.state.players.length || saved.state.players.length > 6) return null;
      if (saved.state.players.some(player => !validPlayerName(player?.name))) return null;
      if (new Set(saved.state.players.map(player => player.name.toLowerCase())).size !== saved.state.players.length) return null;
      return saved;
    } catch (error) {
      console.warn("WRC Caller: Spielstand konnte nicht gelesen werden.", error);
      return null;
    }
  }

  function persistGame() {
    if (state.screen !== "game" || state.completed || !state.players.length) return;
    try {
      const persistedState = {
        ...state,
        players: state.players.map(player => ({ ...player })),
        darts: state.darts.map(dart => ({ ...dart })),
        throwLog: (state.throwLog || []).map(dart => ({ ...dart })),
        undoStack: state.undoStack.map(item => ({
          ...item,
          players: item.players.map(player => ({ ...player })),
          darts: item.darts.map(dart => ({ ...dart })),
          throwLog: (item.throwLog || []).map(dart => ({ ...dart })),
          winner: item.winner ? { ...item.winner } : null,
          finishOrder: (item.finishOrder || []).slice()
        })),
        lastInput: null,
        transition: null,
        toast: "",
        saving: false,
        saved: false,
        saveError: ""
      };
      savedGame = { version: 1, savedAt: new Date().toISOString(), state: persistedState };
      localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(savedGame));
    } catch (error) {
      console.warn("WRC Caller: Spielstand konnte nicht gesichert werden.", error);
    }
  }

  function clearSavedGame() {
    savedGame = null;
    try {
      localStorage.removeItem(GAME_STORAGE_KEY);
    } catch (error) {
      console.warn("WRC Caller: Spielstand konnte nicht entfernt werden.", error);
    }
  }

  function restoreSavedGame() {
    if (!savedGame) return;
    state = {
      ...freshState(),
      ...savedGame.state,
      screen: "game",
      selectedPlayers: savedGame.state.players.map(player => player.name),
      guestPlayers: savedGame.state.players.map(player => player.name).filter(name => !availablePlayers.includes(name)),
      players: savedGame.state.players.map(player => ({ highestTurn: 0, ...player })),
      darts: (savedGame.state.darts || []).map(dart => ({ ...dart })),
      throwLog: (savedGame.state.throwLog || []).map(dart => ({ ...dart })),
      undoStack: (savedGame.state.undoStack || []).map(item => ({
        ...item,
        players: item.players.map(player => ({ highestTurn: 0, ...player })),
        darts: item.darts.map(dart => ({ ...dart })),
        throwLog: (item.throwLog || []).map(dart => ({ ...dart })),
        winner: item.winner ? { ...item.winner } : null,
        finishOrder: (item.finishOrder || []).slice()
      })),
      transition: null,
      toast: "",
      lastInput: null
    };
    render();
    refreshHighTurnHistory();
    requestWakeLock();
    if (state.darts.length >= 3 || state.turnBusted) scheduleNextTurn(900);
  }

  function discardSavedGame() {
    clearSavedGame();
    render();
  }

  async function requestWakeLock() {
    if (!("wakeLock" in navigator) || wakeLock || state.screen !== "game" || state.completed || document.visibilityState !== "visible") return;
    try {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; }, { once: true });
    } catch (error) {
      console.info("WRC Caller: Bildschirm-Wachhalten ist auf diesem Gerät nicht verfügbar.", error);
    }
  }

  async function releaseWakeLock() {
    if (!wakeLock) return;
    try {
      await wakeLock.release();
    } catch (error) {
      console.info("WRC Caller: Wake Lock war bereits beendet.", error);
    } finally {
      wakeLock = null;
    }
  }

  function setupMarkup() {
    return `
      <div class="overlay dart-caller-shell">
        <button type="button" class="dart-back-to-selection" data-caller-back>← Zur Dart-Auswahl</button>
        <div class="badge">Game Lounge</div>
        <header class="dart-caller-header">
          <span class="dart-caller-target" aria-hidden="true">🎯</span>
          <div><h2>WRC Caller</h2><p class="sub">Das Board hängt. Die WRC zählt.</p></div>
        </header>
        <button type="button" class="dart-caller-secondary dart-caller-stats-link" data-caller-stats>📊 Dart-Statistiken ansehen</button>

        ${savedGame ? `
          <section class="dart-caller-resume">
            <div>
              <span>Gespeichertes Spiel</span>
              <strong>${savedGame.state.mode} · ${savedGame.state.players.map(player => escapeHtml(player.name)).join(" · ")}</strong>
              <small>${formatSavedAt(savedGame.savedAt)}</small>
            </div>
            <div class="dart-caller-resume-actions">
              <button type="button" data-resume-game>Spiel fortsetzen</button>
              <button type="button" data-discard-game>Verwerfen</button>
            </div>
          </section>` : ""}

        <section class="dart-caller-card">
          <h3>1. Spiel wählen</h3>
          <div class="dart-caller-mode-grid">
            ${[301, 501].map(mode => `
              <button type="button" class="dart-caller-mode ${state.mode === mode ? "selected" : ""}" data-caller-mode="${mode}">
                <strong>${mode}</strong><small>Einfach losspielen</small>
              </button>
            `).join("")}
            <button type="button" class="dart-caller-mode dart-caller-mode-cricket" data-caller-cricket>
              <strong>Cricket</strong><small>Einzel oder Team Wursti gegen Team Bertha</small>
            </button>
          </div>
        </section>

        <section class="dart-caller-card">
          <h3>2. Spieler wählen <span class="dart-caller-count">${state.selectedPlayers.length}/6</span></h3>
          <div class="dart-caller-player-grid">
            ${[...availablePlayers, ...state.guestPlayers].map(name => `
              <button type="button" class="dart-caller-player ${state.selectedPlayers.includes(name) ? "selected" : ""}" data-caller-player="${escapeHtml(name)}" aria-pressed="${state.selectedPlayers.includes(name)}" ${state.selectedPlayers.length >= 6 && !state.selectedPlayers.includes(name) ? "disabled" : ""}>
                <span>${escapeHtml(name)}</span><span class="dart-caller-check" aria-hidden="true">✓</span>
              </button>
            `).join("")}
          </div>
          <button type="button" class="dart-caller-guest-toggle" data-caller-guest-toggle aria-expanded="false" aria-controls="dartCallerGuestForm">➕ Gast hinzufügen</button>
          <form id="dartCallerGuestForm" class="dart-caller-guest-form" hidden>
            <label for="dartCallerGuestName">Name des Gastes</label>
            <div class="dart-caller-guest-fields">
              <input id="dartCallerGuestName" name="guestName" type="text" maxlength="80" autocomplete="off" placeholder="z. B. Marco" aria-describedby="dartCallerGuestHint dartCallerGuestError">
              <button type="submit">Gast übernehmen</button>
            </div>
            <small id="dartCallerGuestHint">Bis zu 6 Spieler insgesamt. Gäste zählen mit.</small>
            <p id="dartCallerGuestError" role="alert"></p>
          </form>
        </section>

        ${window.WRCDartWalkOns?.setupMarkup(state.walkOnsRequested, state.selectedPlayers) || ""}
        <button type="button" class="dart-caller-primary" data-start-game ${state.selectedPlayers.length ? "" : "disabled"}>Spiel starten</button>
      </div>`;
  }

  function gameMarkup() {
    const active = state.players[state.currentPlayer];
    const turnTotal = state.darts.reduce((sum, dart) => sum + dart.score, 0);
    const checkout = checkoutSuggestion(active?.score, Math.max(0, 3 - state.darts.length));
    const highTurns = lifetimeHighTurnCounts();
    return `
      <div class="overlay dart-caller-shell">
        <div class="dart-caller-gamebar">
          <button type="button" class="dart-back-to-selection" data-caller-setup>← Neues Spiel</button>
          <span class="dart-caller-game-mode">${state.mode} · Straight Out</span>
        </div>

        ${state.toast ? `<div class="dart-caller-toast" role="status">✓ ${escapeHtml(state.toast)}</div>` : ""}
        ${highTurnHighlight ? `<aside class="dart-caller-high-turn" role="status" aria-live="polite">
          <div><span>Über 100 · Aufnahme</span><strong>${highTurnHighlight.score}</strong><span>${escapeHtml(highTurnHighlight.player)}</span></div>
          <div class="dart-caller-high-turn-count"><strong>${highTurns ? highTurns.total : "–"}</strong><span>${highTurns ? "insgesamt · alle Partien" : "Gesamtstand lädt / offline"}</span></div>
        </aside>` : ""}
        ${state.completed ? winnerMarkup() : state.awaitingPlacementDecision ? placementDecisionMarkup() : `
          <section class="dart-caller-scoreboard" aria-label="Spielstand" data-player-count="${state.players.length}">
            ${state.players.map((player, index) => `
              <article class="dart-caller-score ${index === state.currentPlayer ? "active" : ""} ${player.finished ? "finished" : ""}">
                <span class="dart-caller-player-name" title="${escapeHtml(player.name)}">${escapeHtml(player.name)}${window.WRCDartFitness?.badge(player.name)||""}</span>
                <span class="dart-caller-player-status">${player.finished ? `${player.place}. Platz` : index === state.currentPlayer ? "Am Board" : "Bereit"}</span>
                <div class="dart-caller-score-ring">
                  <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
                    <circle class="dart-caller-ring-track" cx="60" cy="60" r="52" />
                    <circle class="dart-caller-ring-value" cx="60" cy="60" r="52" pathLength="100"
                      data-ring-player="${index}" data-ring-mode="${state.mode}"
                      style="stroke-dashoffset: ${100 - Math.max(0, Math.min(1, player.score / state.mode)) * 100}" />
                  </svg>
                  <div class="dart-caller-ring-label"><strong>${player.score}</strong><span>Restpunkte</span></div>
                </div>
                <small>${player.finished ? "Ausgecheckt" : `Ø ${formatAverage(playerAverage(player, index))}`}</small>
                <span class="dart-caller-high-turn-badge" title="${highTurns ? "Aufnahmen über 100 aus gespeicherten 301/501-Partien plus laufender Partie" : "Gemeinsamer Gesamtstand noch nicht verfügbar"}">Über 100 · gesamt <b>${highTurns ? highTurns.byPlayer.get(player.name) || 0 : "–"}</b></span>
              </article>
            `).join("")}
          </section>

          ${state.transition ? transitionMarkup() : `<div class="dart-caller-play-area"><div class="dart-caller-turn-panel"><section class="dart-caller-turn">
            <div><span class="dart-caller-eyebrow">Am Board</span><h2>${escapeHtml(active.name)}</h2></div>
            <div class="dart-caller-turn-total"><span>Aufnahme</span><strong>${turnTotal}</strong></div>
          </section>

          <div class="dart-caller-darts" aria-label="Geworfene Darts">
            ${[0, 1, 2].map(index => {
              const dart = state.darts[index];
              return `<div class="dart-caller-dart ${dart ? "filled" : ""}"><span>Dart ${index + 1}</span><strong>${dart ? escapeHtml(dart.label) : "–"}</strong></div>`;
            }).join("")}
          </div>

          ${checkout ? `<div class="dart-caller-checkout"><span>🎯 Straight-Out-Weg</span><strong>${escapeHtml(checkout)}</strong></div>` : ""}
          </div><div class="dart-caller-controls-panel">
          <section class="dart-caller-input">
            <div class="dart-caller-multipliers" aria-label="Multiplikator">
              ${[{ value: 1, label: "Single" }, { value: 2, label: "Double" }, { value: 3, label: "Triple" }].map(item => `
                <button type="button" class="${state.multiplier === item.value ? "selected" : ""}" data-multiplier="${item.value}">${item.label}</button>
              `).join("")}
            </div>
            <div class="dart-caller-numbers">
              ${Array.from({ length: 20 }, (_, index) => index + 1).map(number => `<button type="button" class="${inputFeedbackClass(number)}" data-score="${number}">${number}</button>`).join("")}
              <button type="button" class="dart-caller-miss ${inputFeedbackClass(0)}" data-score="0">Miss</button>
              <button type="button" class="dart-caller-bull ${inputFeedbackClass(25, 1)}" data-bull="25">25</button>
              <button type="button" class="dart-caller-bullseye ${inputFeedbackClass(25, 2)}" data-bull="50">Bull</button>
            </div>
          </section>

          <div class="dart-caller-actions">
            <button type="button" data-undo ${state.undoStack.length ? "" : "disabled"}>↶ Letzten Dart zurück</button>
            <button type="button" data-end-turn>Aufnahme beenden →</button>
          </div></div></div>`}`}
      </div>`;
  }

  function transitionMarkup() {
    const transition = state.transition;
    if (transition.type === "bust") {
      return `<section class="dart-caller-transition bust" role="status">
        <span>Zu viel</span><strong>Bust</strong><p>Zurück auf ${transition.returnScore}</p>
      </section>`;
    }
    if (transition.type === "player") {
      return `<section class="dart-caller-transition player" role="status">
        <span>Als Nächstes</span><strong>${escapeHtml(transition.player)}</strong><p>ist am Board</p>
      </section>`;
    }
    return `<section class="dart-caller-transition turn" role="status">
      <span>${escapeHtml(transition.player)} · Aufnahme</span><strong>${transition.total}</strong>
      <p>Weiter mit ${escapeHtml(transition.nextPlayer)}</p>
    </section>`;
  }

  function placementDecisionMarkup() {
    const remaining = currentRemainingPlacements();
    return `<section class="dart-caller-winner dart-caller-first-winner">
      <span aria-hidden="true">🏆</span>
      <p>Erster Platz entschieden</p>
      <h2>${escapeHtml(state.winner.name)} gewinnt!</h2>
      <strong>Wie soll die Partie weitergehen?</strong>
      <div class="dart-caller-live-stand">
        ${remaining.map(({ player, place }) => `<div><span>${place}. ${escapeHtml(player.name)}</span><strong>${player.score} Rest</strong></div>`).join("")}
      </div>
      <div class="dart-caller-decision-actions">
        <button type="button" class="dart-caller-primary" data-play-placements>Platzierungen ausspielen</button>
        <button type="button" class="dart-caller-secondary" data-finish-by-score>Aktuellen Stand werten</button>
      </div>
      <button type="button" class="dart-caller-secondary" data-undo ${state.undoStack.length ? "" : "disabled"}>↶ Siegdart zurücknehmen</button>
    </section>`;
  }

  function matchPlayerStats(player, log, mode) {
    const legal = new Set([25,50,...Array.from({length:20},(_,i)=>i+1).flatMap(n=>[n,n*2,n*3])]);
    const darts=log.filter(d=>d.player===player.name);
    const visits=new Map();
    for(const d of darts){
      const key=Number(d.turnNumber);
      if(!visits.has(key))visits.set(key,[]);
      visits.get(key).push(d);
    }
    let rest=mode,points=0,chances=0,finishes=0,highestFinish=null,highestTurn=null,busts=0,over50=0,over75=0,over100=0;
    for(const [,visit] of [...visits].sort((a,b)=>a[0]-b[0])){
      const start=rest;
      let bust=false;
      for(const d of visit.slice().sort((a,b)=>a.dartPosition-b.dartPosition)){
        if(legal.has(rest))chances++;
        const next=rest-Number(d.scoredValue||0);
        if(d.isBust||next<0){bust=true;rest=start;break;}
        rest=next;
        if(rest===0){finishes++;highestFinish=start;break;}
      }
      if(bust){busts++;continue;}
      const scored=start-rest;
      points+=scored;
      highestTurn=Math.max(highestTurn??0,scored);
      if(scored>=50)over50++;
      if(scored>=75)over75++;
      if(scored>=100)over100++;
    }
    return {name:player.name,place:player.place,rest, darts:darts.length,average:darts.length?points*3/darts.length:null,over50,over75,over100,highestTurn,highestFinish,triples:darts.filter(d=>Number(d.multiplier)===3&&Number(d.baseValue)>0).length,misses:darts.filter(d=>d.isMiss||Number(d.baseValue)===0).length,busts,chances,finishes,finishRate:chances?100*finishes/chances:null};
  }

  function checkoutGapNoticeMarkup() {
    const gap=state.checkoutGapNotice;
    if(!gap || !state.saved || String(state.savedGameId)!==gap.id) return "";
    const names=escapeHtml(gap.lastPlayers.join(" & "));
    const title=gap.tied?"Gleichstand auf Platz "+gap.rank:gap.rank===1?"Neuer ungewollter All-Time-Rekord":"Neu auf dem All-Time-Treppchen · Platz "+gap.rank;
    return `<aside class="wrc-match-gap-notice" role="status"><small>${escapeHtml(title)} · ${gap.mode}</small><div><strong>${gap.remaining}</strong><span>Restpunkte · ${names}</span></div><p>So viel hatte der Letzte noch, als ${escapeHtml(gap.winner)} zuerst auf 0 war. Spätere Würfe zählen nicht.</p><button type="button" class="dart-caller-secondary" data-caller-gap-podium>Treppchen ansehen →</button></aside>`;
  }

  function matchStatsMarkup(ranking) {
    const stats=ranking.map(p=>matchPlayerStats(p,state.throwLog||[],state.mode));
    const color={Thorsten:"#38bdf8",Basti:"#22c55e",Marian:"#f97316",Fabi:"#a78bfa"};
    const fmt=(n,dec=0)=>n===null?"–":n.toLocaleString("de-DE",{minimumFractionDigits:dec,maximumFractionDigits:dec});
    const rows=[
      ["Average","average","max",1],
      ["50+ Aufnahmen","over50","max"],
      ["75+ Aufnahmen","over75","max"],
      ["100+ Aufnahmen","over100","max"],
      ["Triple-Treffer","triples","max"],
      ["Fehlwürfe","misses","min"],
      ["Überwerfen","busts","min"],
      ["Höchste Aufnahme","highestTurn","max"],
      ["Höchstes Finish","highestFinish","max"],
      ["Finishquote","finishRate","max",1]
    ];
    const renderRow=([label,key,dir,dec=0])=>{
      const candidates=stats.filter(p=>p.darts&&p[key]!==null);
      const rounded=p=>Number(p[key].toFixed(dec));
      const values=candidates.map(rounded);
      const best=values.length?(dir==="min"?Math.min(...values):Math.max(...values)):null;
      const varying=new Set(values).size>1;
      return `<tr><th scope="row">${label}</th>${stats.map(p=>{
        const val=p.darts?p[key]:null;
        const isBest=val!==null&&p.darts&&varying&&rounded(p)===best;
        return `<td${isBest?' class="wrc-match-best"':''}>${fmt(val,dec)}${key==="finishRate"&&val!==null?"%":""}${key==="finishRate"&&val!==null?`<small>${p.finishes}/${p.chances}</small>`:""}</td>`;
      }).join("")}</tr>`;
    };
    return `<section class="wrc-match-stats" aria-label="Match Stats – diese Partie"><div class="wrc-match-title"><small>WRC CALLER · ${state.mode}</small><h3>MATCH STATS</h3><span>Nur diese Partie</span></div><div class="wrc-match-scroll" tabindex="0" role="region" aria-label="Spielervergleich"><table class="wrc-match-table" style="--wrc-match-cols:${stats.length}"><thead><tr><th scope="col">Statistik</th>${stats.map(p=>`<th scope="col" style="--wrc-match-player:${color[p.name]||"#cbd5e1"}"><span>${placeMedal(p.place)}</span><b>${escapeHtml(p.name)}</b><small>${p.rest===0?"Aus":p.rest+" Rest"}</small></th>`).join("")}</tr></thead><tbody>${rows.map(renderRow).join("")}</tbody></table></div>${checkoutGapNoticeMarkup()}<div class="wrc-match-notes"><span>Grün = Bestwert · 50+/75+/100+ zählen ab der jeweiligen Marke (überlappend).</span><span>Finishquote = genau auf 0 / direkte Ein-Dart-Chancen. – = nicht vorhanden.</span></div></section>`;
  }

  function winnerMarkup() {
    const ranking = state.players.slice().sort((a, b) => a.place - b.place);
    const awards = gameAwards();
    return `
      <section class="dart-caller-winner">
        <span aria-hidden="true">🏆</span><p>WRC Caller meldet</p>
        <h2>${escapeHtml(state.winner.name)} gewinnt!</h2>
        <strong>${state.mode} · Spiel beendet</strong>
        <div class="dart-caller-ranking">
          ${ranking.map(player => `
            <div><span>${placeMedal(player.place)} ${escapeHtml(player.name)}</span><strong>Ø ${formatAverage(finalAverage(player))}</strong></div>
          `).join("")}
        </div>
        ${matchStatsMarkup(ranking)}
        <div class="dart-caller-awards" aria-label="Partie-Fakten">
          ${awards.map(award => `<article><span>${award.icon} ${award.label}</span><strong>${escapeHtml(award.value)}</strong><small>${escapeHtml(award.detail)}</small></article>`).join("")}
        </div>
        <div class="dart-caller-save-state ${state.saveError ? "error" : ""}">
          ${state.saving ? "Spiel wird gespeichert …" : state.saved ? "✓ Ergebnis gespeichert und Statistiken aktualisiert" : state.saveError || ""}
        </div>
        ${state.saveError ? `<button type="button" class="dart-caller-secondary" data-retry-save>Erneut speichern</button>` : ""}
        <button type="button" class="dart-caller-secondary" data-undo ${state.undoStack.length && !window.WRCDartFitness?.isSealed("x01:"+state.startedAt) ? "" : "disabled"}>↶ Letzten Dart zurück</button>
        <button type="button" class="dart-caller-primary" data-rematch ${state.saved ? "" : "disabled"}>Noch eine Runde</button>
      </section>`;
  }

  function placeMedal(place) {
    return place === 1 ? "🥇" : place === 2 ? "🥈" : place === 3 ? "🥉" : place === 4 ? "4️⃣" : place === 5 ? "5️⃣" : "6️⃣";
  }

  function formatAverage(value) {
    return Number(value || 0).toLocaleString("de-DE", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    });
  }

  function gameAwards() {
    const bestAverage = state.players.reduce((best, player) => finalAverage(player) > finalAverage(best) ? player : best, state.players[0]);
    const highestTurn = state.players.reduce((best, player) => player.highestTurn > best.highestTurn ? player : best, state.players[0]);
    const ranking = state.players.slice().sort((a, b) => a.place - b.place);
    const lastPlayer = ranking[ranking.length - 1];
    const facts = [
      { icon: "📈", label: "Bester Average", value: formatAverage(finalAverage(bestAverage)), detail: bestAverage.name },
      { icon: "🔥", label: "Höchste Aufnahme", value: String(highestTurn.highestTurn || 0), detail: highestTurn.name },
      state.players.length > 1
        ? { icon: "🎯", label: "Dart-Spanne", value: `${state.winner.dartsThrown} ↔ ${lastPlayer.dartsThrown}`, detail: `${state.winner.name} / ${lastPlayer.name}` }
        : { icon: "🎯", label: "Sieg in", value: `${state.winner.dartsThrown} Darts`, detail: state.winner.name }
    ];
    const duration = gameDurationLabel();
    if (duration) facts.push({ icon: "⏱️", label: "Spielzeit", value: duration, detail: `${state.mode} Straight Out` });
    return [...facts, ...pickGameFunFact()];
  }

  function gameDurationLabel() {
    const start = Number(state.startedAt);
    const end = Number(state.completedAt);
    if (!start || !end || end < start) return "";
    const seconds = Math.max(1, Math.round((end - start) / 1000));
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${String(seconds % 60).padStart(2, "0")} min`;
  }

  function gameFieldLabel(dart) {
    if (dart.isMiss || Number(dart.baseValue) === 0) return "Miss";
    if (Number(dart.baseValue) === 25) return Number(dart.multiplier) === 2 ? "Bull" : "25";
    const prefix = Number(dart.multiplier) === 3 ? "T" : Number(dart.multiplier) === 2 ? "D" : "";
    return `${prefix}${dart.baseValue}`;
  }

  function pickGameFunFact() {
    const throws = state.throwLog || [];
    if (!throws.length) return [];
    const misses = throws.filter(dart => dart.isMiss);
    const triples = throws.filter(dart => Number(dart.multiplier) === 3);
    const busts = throws.filter(dart => dart.isBust);
    const fieldCounts = new Map();
    throws.filter(dart => !dart.isMiss).forEach(dart => {
      const label = gameFieldLabel(dart);
      fieldCounts.set(label, (fieldCounts.get(label) || 0) + 1);
    });
    const favorite = [...fieldCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    const playerDarts = state.players.slice().sort((a, b) => b.dartsThrown - a.dartsThrown)[0];
    const candidates = [
      favorite && { icon: "🧲", label: "Pfeil-Magnet", value: favorite[0], detail: `${favorite[1]}× besucht` },
      { icon: "🫣", label: "Vornehm vorbei", value: `${misses.length} Miss`, detail: misses.length === 1 ? "Einer wollte nicht" : "Das Board war kurz zu klein" },
      { icon: "⚡", label: "Triple-Alarm", value: `${triples.length}×`, detail: triples.length ? "Dreifach hält besser" : "Heute lieber solide" },
      busts.length && { icon: "💥", label: "Knapp daneben", value: `${busts.length} ${busts.length === 1 ? "Bust" : "Busts"}`, detail: busts.length === 1 ? "Kurz zu viel gewollt" : "Mut war reichlich da" },
      playerDarts && { icon: "🏠", label: "Board-Stammgast", value: `${playerDarts.dartsThrown} Darts`, detail: playerDarts.name },
      { icon: "🧮", label: "Pfeil-Verbrauch", value: `${throws.length}`, detail: "Alle Darts dieser Partie" }
    ].filter(Boolean);
    const extra = [];
    const fitness=state.players.map(p=>[p.name,window.WRCDartFitness?.gameGiven("x01:"+state.startedAt,p.name)||0]).sort((a,b)=>b[1]-a[1])[0];
    if(fitness?.[1])extra.push({icon:"🦵",label:"Kniebeugen-Terrorist",value:fitness[1]+" verteilt",detail:fitness[0],weight:10});
    for (const p of state.players) {
      const darts = throws.filter(d=>d.player===p.name);
      let streak=0,best=0;
      for(const d of darts){streak=d.isMiss?0:streak+1;best=Math.max(best,streak);}
      if(best>=5)extra.push({icon:"🎯",label:"Trefferserie",value:best+" Darts",detail:p.name,weight:best>=10?8:4});
      const t=darts.filter(d=>d.multiplier===3).length;
      if(t>=2)extra.push({icon:"⚡",label:"Triple-Quote",value:Math.round(t/darts.length*100)+" %",detail:p.name+" · "+t+" Triple",weight:6});
      const b=darts.filter(d=>d.isBust).length;
      if(b>=2)extra.push({icon:"💥",label:"Pechvogel",value:b+" Busts",detail:p.name,weight:7});
      const f=darts.filter(d=>d.baseValue===5).length;
      if(f>=3)extra.push({icon:"🧲",label:"Fünfer-Magnet",value:f+" Treffer",detail:p.name,weight:5});
    }
    const winner=state.players.find(p=>p.name===state.winner?.name);
    if(winner&&state.players.some(p=>finalAverage(p)>finalAverage(winner)))extra.push({icon:"🏆",label:"Überraschungssieger",value:winner.name,detail:"Sieg trotz niedrigerem Average",weight:9});
    const pool=[...extra,...candidates.filter(c=>!/^0(?:×| Miss)/.test(c.value)).map(c=>({...c,weight:2}))];
    pool.sort((a,b)=>b.weight-a.weight);
    const chosen=[], labels=new Set(), people=new Set();
    for(const c of pool){if(labels.has(c.label)||people.has(c.detail))continue;chosen.push(c);labels.add(c.label);people.add(c.detail);if(chosen.length===3)break;}
    return chosen;
  }

  function checkoutSuggestion(remaining, dartsLeft) {
    const target = Number(remaining);
    if (!Number.isFinite(target) || target <= 0 || dartsLeft <= 0 || target > dartsLeft * 60) return "";
    const throws = [
      ...Array.from({ length: 20 }, (_, index) => ({ score: (20 - index) * 3, label: `T${20 - index}`, rank: 3 })),
      { score: 50, label: "Bull", rank: 4 },
      ...Array.from({ length: 20 }, (_, index) => ({ score: (20 - index) * 2, label: `D${20 - index}`, rank: 2 })),
      { score: 25, label: "25", rank: 2 },
      ...Array.from({ length: 20 }, (_, index) => ({ score: 20 - index, label: String(20 - index), rank: 1 }))
    ].sort((a, b) => b.score - a.score || a.rank - b.rank);

    const memo = new Map();
    function findRoute(rest, darts) {
      if (rest === 0) return [];
      if (!darts || rest < 0 || rest > darts * 60) return null;
      const key = `${rest}:${darts}`;
      if (memo.has(key)) return memo.get(key);
      for (const dart of throws) {
        if (dart.score > rest) continue;
        const tail = findRoute(rest - dart.score, darts - 1);
        if (tail) {
          const found = [dart.label, ...tail];
          memo.set(key, found);
          return found;
        }
      }
      memo.set(key, null);
      return null;
    }

    for (let darts = 1; darts <= dartsLeft; darts += 1) {
      const route = findRoute(target, darts);
      if (route) return route.join(" · ");
    }
    return "";
  }

  function inputFeedbackClass(base, multiplier) {
    if (!state.lastInput || state.lastInput.base !== base) return "";
    if (multiplier !== undefined && state.lastInput.multiplier !== multiplier) return "";
    return `dart-caller-hit dart-caller-hit-${state.lastInput.multiplier}`;
  }

  function showInputFeedback(base, multiplier) {
    state.lastInput = { base, multiplier };
    window.clearTimeout(inputFeedbackTimer);
    inputFeedbackTimer = window.setTimeout(() => {
      state.lastInput = null;
      mount.querySelectorAll(".dart-caller-hit").forEach(button => {
        button.classList.remove("dart-caller-hit", "dart-caller-hit-1", "dart-caller-hit-2", "dart-caller-hit-3");
      });
    }, 650);
  }

  function playerAverage(player, index) {
    const liveTurn = index === state.currentPlayer && !state.turnBusted && !state.transition
      ? state.darts.reduce((sum, dart) => sum + dart.score, 0)
      : 0;
    const darts = player.dartsThrown;
    return darts > 0
      ? ((player.scoredPoints + liveTurn) / darts) * 3
      : 0;
  }

  function finalAverage(player) {
    return player.dartsThrown > 0 ? (player.scoredPoints / player.dartsThrown) * 3 : 0;
  }

  function render() {
    // Preserve the visible ring position across the existing full markup render,
    // including when another dart arrives before an animation has finished.
    const previousRings = new Map(Array.from(mount.querySelectorAll("[data-ring-player]"), ring => [
      `${ring.dataset.ringMode}:${ring.dataset.ringPlayer}`, getComputedStyle(ring).strokeDashoffset
    ]));
    mount.innerHTML = state.screen === "setup" ? setupMarkup() : gameMarkup();
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      mount.querySelectorAll("[data-ring-player]").forEach(ring => {
        const previous = previousRings.get(`${ring.dataset.ringMode}:${ring.dataset.ringPlayer}`);
        const next = getComputedStyle(ring).strokeDashoffset;
        if (previous !== undefined && previous !== next && typeof ring.animate === "function") {
          ring.animate([{ strokeDashoffset: previous }, { strokeDashoffset: next }], {
            duration: 360, easing: "cubic-bezier(.22,.61,.36,1)"
          });
        }
      });
    }
    bindEvents();
    window.WRCDartFitness?.controls(mount,render,state.screen==="setup"||(state.completed&&state.saved));
  }

  function bindEvents() {
    const guestForm = mount.querySelector("#dartCallerGuestForm");
    mount.querySelector("[data-caller-guest-toggle]")?.addEventListener("click", event => {
      guestForm.hidden = !guestForm.hidden;
      event.currentTarget.setAttribute("aria-expanded", String(!guestForm.hidden));
      if (!guestForm.hidden) guestForm.elements.guestName.focus();
    });
    guestForm?.addEventListener("submit", event => {
      event.preventDefault();
      const input = guestForm.elements.guestName;
      const name = input.value.trim().replace(/\s+/g, " ");
      const existing = [...availablePlayers, ...state.guestPlayers].find(player => player.toLowerCase() === name.toLowerCase());
      const selectedName = existing || name;
      const error = !validPlayerName(name) ? "Bitte einen Namen mit 1 bis 80 Zeichen eingeben."
        : state.selectedPlayers.length >= 6 && !state.selectedPlayers.includes(selectedName)
          ? "Schon 6 Spieler gewählt. Bitte zuerst einen Spieler abwählen." : "";
      if (error) {
        mount.querySelector("#dartCallerGuestError").textContent = error;
        input.setAttribute("aria-invalid", "true");
        input.focus();
        return;
      }
      if (!existing) state.guestPlayers.push(name);
      if (!state.selectedPlayers.includes(selectedName)) state.selectedPlayers.push(selectedName);
      render();
      Array.from(mount.querySelectorAll("[data-caller-player]")).find(button => button.dataset.callerPlayer === selectedName)?.focus();
    });
    mount.querySelector("[data-caller-back]")?.addEventListener("click", openDartSelection);
    mount.querySelector("[data-caller-setup]")?.addEventListener("click", confirmNewGame);
    mount.querySelector("[data-resume-game]")?.addEventListener("click", restoreSavedGame);
    mount.querySelector("[data-discard-game]")?.addEventListener("click", discardSavedGame);
    mount.querySelectorAll("[data-caller-mode]").forEach(button => button.addEventListener("click", () => {
      state.mode = Number(button.dataset.callerMode);
      render();
    }));
    mount.querySelector("[data-caller-cricket]")?.addEventListener("click", () => window.WRCDartCricket?.open());
    mount.querySelectorAll("[data-caller-player]").forEach(button => button.addEventListener("click", () => {
      const name = button.dataset.callerPlayer;
      state.selectedPlayers = state.selectedPlayers.includes(name)
        ? state.selectedPlayers.filter(player => player !== name)
        : [...state.selectedPlayers, name].slice(0, 6);
      render();
    }));
    mount.querySelector("[data-walkon-toggle]")?.addEventListener("change", event => {
      state.walkOnsRequested = event.currentTarget.checked;
      render();
      mount.querySelector("[data-walkon-toggle]")?.focus();
    });
    mount.querySelector("[data-start-game]")?.addEventListener("click", launchGame);
    mount.querySelector("[data-caller-stats]")?.addEventListener("click", () => window.WRCOpenSharedDartStatistics?.());
    mount.querySelector("[data-caller-gap-podium]")?.addEventListener("click", () => window.WRCDartCheckoutGap?.openPodium(state.mode));
    mount.querySelector("[data-rematch]")?.addEventListener("click", startGame);
    mount.querySelector("[data-play-placements]")?.addEventListener("click", continuePlacements);
    mount.querySelector("[data-finish-by-score]")?.addEventListener("click", finishByCurrentScore);
    mount.querySelector("[data-retry-save]")?.addEventListener("click", saveCompletedGame);
    mount.querySelectorAll("[data-multiplier]").forEach(button => button.addEventListener("click", () => {
      state.multiplier = Number(button.dataset.multiplier);
      render();
    }));
    mount.querySelectorAll("[data-score]").forEach(button => button.addEventListener("click", () => addDart(Number(button.dataset.score), state.multiplier)));
    mount.querySelectorAll("[data-bull]").forEach(button => button.addEventListener("click", () => {
      const score = Number(button.dataset.bull);
      addDart(25, score === 50 ? 2 : 1, score === 50 ? "Bull" : "25");
    }));
    mount.querySelector("[data-undo]")?.addEventListener("click", undoLastDart);
    mount.querySelector("[data-end-turn]")?.addEventListener("click", finishTurn);
  }

  function launchGame() {
    if (state.screen !== "setup" || !state.selectedPlayers.length) return;
    if (!state.walkOnsRequested || !window.WRCDartWalkOns) { startGame(); return; }
    // Prepare the actual throwing order without changing it for the MC stage.
    const order = shuffledPlayers(state.selectedPlayers);
    window.WRCDartWalkOns.start(order, () => {
      if (state.screen === "setup") startGame(order);
    });
  }

  function startGame(preparedOrder) {
    if (!state.selectedPlayers.length) return;
    clearHighTurnHighlight();
    const startOrder = Array.isArray(preparedOrder) ? preparedOrder : state.completed
      ? state.finishOrder.slice().reverse()
      : shuffledPlayers(state.selectedPlayers);
    state.walkOnsRequested = false;
    state.players = startOrder.map(name => ({
      name,
      score: state.mode,
      dartsThrown: 0,
      scoredPoints: 0,
      highestTurn: 0,
      finished: false,
      place: 0
    }));
    state.currentPlayer = 0;
    state.turnStartScore = state.mode;
    state.turnNumber = 1;
    state.startedAt = Date.now();
    state.completedAt = null;
    state.darts = [];
    state.throwLog = [];
    state.turnBusted = false;
    state.multiplier = 1;
    state.undoStack = [];
    state.winner = null;
    state.finishOrder = [];
    state.awaitingPlacementDecision = false;
    state.winnerCelebrated = false;
    state.completed = false;
    state.saving = false;
    state.saved = false;
    state.savedGameId = null;
    state.checkoutGapNotice = null;
    state.saveError = "";
    state.screen = "game";
    clearSavedGame();
    persistGame();
    render();
    refreshHighTurnHistory();
    requestWakeLock();
  }

  function validPlayerName(name) {
    return typeof name === "string" && name.trim().length > 0 && name.length <= 80;
  }

  function shuffledPlayers(players) {
    const shuffled = players.slice();
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
    }
    return shuffled;
  }

  // Derive counts from the existing throw log so undo and saved games stay in sync.
  // A visit counts only once it has ended, and never if any dart caused a bust.
  function highTurnCounts() {
    const visits = new Map();
    for (const dart of state.throwLog || []) {
      const key = `${dart.turnNumber}:${dart.player}`;
      const visit = visits.get(key) || { player: dart.player, turn: dart.turnNumber, score: 0, bust: false, darts: 0 };
      visit.score += dart.scoredValue;
      visit.bust ||= dart.isBust;
      visit.darts += 1;
      visits.set(key, visit);
    }
    const byPlayer = new Map();
    let total = 0;
    for (const visit of visits.values()) {
      const current = visit.turn === state.turnNumber;
      const finished = state.players.find(player => player.name === visit.player)?.finished;
      const closed = !current || state.completed || visit.darts === 3 || finished || state.transition?.type === "turn";
      if (closed && !visit.bust && !(current && state.turnBusted) && visit.score > 100) {
        total += 1;
        byPlayer.set(visit.player, (byPlayer.get(visit.player) || 0) + 1);
      }
    }
    return { total, byPlayer };
  }

  function clearHighTurnHighlight() {
    window.clearTimeout(highTurnTimer);
    highTurnTimer = null;
    highTurnHighlight = null;
  }

  function highlightHighTurn(player, score) {
    if (score <= 100 || state.turnBusted) return;
    clearHighTurnHighlight();
    highTurnHighlight = { player, score };
    refreshHighTurnHistory();
    highTurnTimer = window.setTimeout(() => {
      highTurnHighlight = null;
      highTurnTimer = null;
      render();
    }, 2800);
  }

  function lifetimeHighTurnCounts() {
    if (!highTurnHistoryReady) return null;
    const counts = highTurnCounts();
    for (const [gameId, players] of highTurnHistory) {
      // The current game remains in the local log after saving: count it once.
      if (String(state.savedGameId) === gameId) continue;
      for (const [player, count] of players) {
        counts.total += count;
        counts.byPlayer.set(player, (counts.byPlayer.get(player) || 0) + count);
      }
    }
    return counts;
  }

  async function refreshHighTurnHistory() {
    if (typeof supabaseClient === "undefined") return;
    const request = ++highTurnHistoryRequest;
    const visits = new Map();
    try {
      // Read the shared source of truth, including historical games; Cricket is excluded.
      // Pagination avoids silently truncating the counter at Supabase's row limit.
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabaseClient.from("dart_throws")
          .select("id,game_id,player,turn_number,scored_value,is_bust,dart_games!inner(mode)")
          .in("dart_games.mode", ["WRC Caller 301", "WRC Caller 501"])
          .order("id", { ascending: true }).range(from, from + 999);
        if (request !== highTurnHistoryRequest) return;
        if (error) throw error;
        for (const dart of data || []) {
          const key = JSON.stringify([dart.game_id, dart.turn_number, dart.player]);
          const visit = visits.get(key) || { gameId: String(dart.game_id), player: dart.player, score: 0, bust: false };
          visit.score += dart.scored_value;
          visit.bust ||= dart.is_bust;
          visits.set(key, visit);
        }
        if ((data || []).length < 1000) break;
      }
      const history = new Map();
      for (const visit of visits.values()) {
        if (visit.bust || visit.score <= 100) continue;
        const players = history.get(visit.gameId) || new Map();
        players.set(visit.player, (players.get(visit.player) || 0) + 1);
        history.set(visit.gameId, players);
      }
      highTurnHistory = history;
      highTurnHistoryReady = true;
    } catch (error) {
      if (request !== highTurnHistoryRequest) return;
      highTurnHistoryReady = false;
      console.warn("WRC Caller: Gemeinsamer Über-100-Zähler nicht verfügbar.", error);
    }
    if (state.screen === "game") render();
  }

  function isThreeFives() {
    return state.darts.length === 3 && state.darts.every(dart => dart.base === 5 && dart.multiplier === 1);
  }

  function isThreeMisses() {
    return !state.turnBusted && state.darts.length === 3 && state.darts.every(dart => dart.base === 0);
  }

  function addDart(base, multiplier, customLabel) {
    if (state.completed || state.transition || state.awaitingPlacementDecision || state.turnBusted || state.darts.length >= 3 || turnTimer !== null) return;
    showInputFeedback(base, multiplier);
    const player = state.players[state.currentPlayer];
    const score = base * multiplier;
    const remaining = player.score - score;
    const label = customLabel || (base === 0 ? "Miss" : `${multiplier === 3 ? "T" : multiplier === 2 ? "D" : ""}${base}`);

    state.undoStack.push(snapshot(label));
    state.darts.push({ base, multiplier, score, label });
    state.throwLog.push({
      player: player.name,
      turnNumber: state.turnNumber,
      dartPosition: state.darts.length,
      baseValue: base,
      multiplier,
      scoredValue: score,
      isMiss: base === 0,
      isBust: false
    });
    window.WRCDartFitness?.add({from:player.name,players:state.players.map(p=>p.name),base,multiplier,total:state.darts.reduce((n,d)=>n+d.score,0),previousTotal:state.darts.reduce((n,d)=>n+d.score,0)-score,mode:String(state.mode),game:"x01:"+state.startedAt,position:state.throwLog.length});
    player.dartsThrown += 1;

    if (isThreeFives()) window.WRCDartCallerAudio?.playSpecial("threeFives", { playerName: player.name });
    if (isThreeMisses()) window.WRCDartCallerAudio?.playSpecial("threeMisses", { playerName: player.name });

    if (remaining < 0) {
      player.score = state.turnStartScore;
      state.turnBusted = true;
      state.darts[state.darts.length - 1].label = `${label} · Bust`;
      state.throwLog[state.throwLog.length - 1].isBust = true;
      state.transition = { type: "bust", returnScore: state.turnStartScore };
      render();
      window.WRCDartCallerAudio?.playSpecial("bust", { playerName: player.name });
      scheduleAdvanceTurn(1450);
      return;
    }

    player.score = remaining;
    state.multiplier = 1;
    if (remaining === 0) {
      const winningTurn = state.darts.reduce((sum, dart) => sum + dart.score, 0);
      player.scoredPoints += winningTurn;
      player.highestTurn = Math.max(player.highestTurn, winningTurn);
      player.finished = true;
      player.place = state.finishOrder.length + 1;
      state.finishOrder.push(player.name);
      highlightHighTurn(player.name, winningTurn);
      const isFirstWinner = !state.winner;
      if (isFirstWinner) {
        state.winner = { ...player };
        state.winnerCelebrated = true;
        window.WRCDartCallerAudio?.playSpecial("winner", { playerName: state.winner?.name });
      }

      const unfinished = state.players.filter(candidate => !candidate.finished);
      if (isFirstWinner && unfinished.length) {
        state.awaitingPlacementDecision = true;
        persistGame();
        render();
      } else if (unfinished.length <= 1) {
        if (unfinished.length === 1) {
          unfinished[0].place = state.finishOrder.length + 1;
          state.finishOrder.push(unfinished[0].name);
        }
        completeGame();
      } else {
        render();
        scheduleNextTurn(650);
      }
      return;
    }
    persistGame();
    render();
    if (state.darts.length === 3) scheduleNextTurn(420);
  }

  function continuePlacements() {
    if (!state.awaitingPlacementDecision) return;
    state.awaitingPlacementDecision = false;
    persistGame();
    finishTurn();
  }

  function finishByCurrentScore() {
    if (!state.awaitingPlacementDecision) return;
    currentRemainingPlacements().forEach(({ player, place }) => {
      player.place = place;
      state.finishOrder.push(player.name);
    });
    state.awaitingPlacementDecision = false;
    completeGame();
  }

  function currentRemainingPlacements() {
    const remaining = state.players.filter(player => !player.finished).slice().sort((a, b) => a.score - b.score);
    let previousScore = null;
    let place = state.finishOrder.length + 1;
    return remaining.map((player, index) => {
      if (previousScore !== null && player.score !== previousScore) place = state.finishOrder.length + index + 1;
      previousScore = player.score;
      return { player, place };
    });
  }

  function scheduleNextTurn(delay) {
    window.clearTimeout(turnTimer);
    turnTimer = window.setTimeout(finishTurn, delay);
  }

  function scheduleAdvanceTurn(delay) {
    window.clearTimeout(turnTimer);
    turnTimer = window.setTimeout(advanceTurn, delay);
  }

  function finishTurn() {
    if (state.completed || !state.players.length || state.turnBusted || state.transition || state.awaitingPlacementDecision) return;
    window.clearTimeout(turnTimer);
    turnTimer = null;
    const turnTotal = state.darts.reduce((sum, dart) => sum + dart.score, 0);
    const activePlayer = state.players[state.currentPlayer];
    if (!state.turnBusted && state.darts.length && !activePlayer.finished) {
      state.players[state.currentPlayer].scoredPoints += turnTotal;
      state.players[state.currentPlayer].highestTurn = Math.max(activePlayer.highestTurn, turnTotal);
    }
    if (!state.turnBusted && state.darts.length === 3 && !activePlayer.finished && !isThreeFives() && !isThreeMisses()) {
      window.WRCDartCallerAudio?.playTurnScore(turnTotal, { dartCount: state.darts.length, darts: state.darts, playerName: activePlayer.name });
    }
    const nextPlayerIndex = nextActivePlayerIndex();
    state.transition = {
      type: "turn",
      player: activePlayer.name,
      total: turnTotal,
      nextPlayer: state.players[nextPlayerIndex].name
    };
    if (!activePlayer.finished) highlightHighTurn(activePlayer.name, turnTotal);
    render();
    scheduleAdvanceTurn(1650);
  }

  function advanceTurn() {
    if (state.completed || !state.players.length) return;
    window.clearTimeout(turnTimer);
    turnTimer = null;
    state.currentPlayer = nextActivePlayerIndex();
    state.turnNumber += 1;
    state.turnStartScore = state.players[state.currentPlayer].score;
    state.darts = [];
    state.turnBusted = false;
    state.multiplier = 1;
    state.lastInput = null;
    state.transition = { type: "player", player: state.players[state.currentPlayer].name };
    persistGame();
    render();
    turnTimer = window.setTimeout(() => {
      turnTimer = null;
      state.transition = null;
      render();
    }, 850);
  }

  function nextActivePlayerIndex() {
    for (let offset = 1; offset <= state.players.length; offset += 1) {
      const index = (state.currentPlayer + offset) % state.players.length;
      if (!state.players[index].finished) return index;
    }
    return state.currentPlayer;
  }

  function completeGame() {
    window.clearTimeout(turnTimer);
    turnTimer = null;
    state.completed = true;
    state.completedAt = Date.now();
    window.WRCDartFitness?.record("x01:"+state.startedAt,String(state.mode),state.throwLog,[state.winner?.name].filter(Boolean),{startedAt:state.startedAt,completedAt:state.completedAt,places:state.players.map(p=>({name:p.name,place:p.place}))});
    state.darts = [];
    state.lastInput = null;
    state.transition = null;
    clearSavedGame();
    releaseWakeLock();
    render();
    if (!state.winnerCelebrated) window.WRCDartCallerAudio?.playSpecial("winner", { playerName: state.winner?.name });
    saveCompletedGame();
  }

  async function saveCompletedGame() {
    if (!state.completed || state.saving || state.saved) return;
    if (typeof supabaseClient === "undefined") {
      state.saveError = "Speichern derzeit nicht möglich.";
      render();
      return;
    }

    const generation = ++saveGeneration;
    state.saving = true;
    state.saveError = "";
    render();

    const gameDate = new Date().toISOString().split("T")[0];
    const { data: game, error: gameError } = await supabaseClient
      .from("dart_games")
      .insert({ game_date: gameDate, mode: `WRC Caller ${state.mode}` })
      .select()
      .single();

    if (gameError) {
      if (generation !== saveGeneration) return;
      state.saving = false;
      state.saveError = "Das Ergebnis konnte nicht gespeichert werden.";
      console.error("WRC CALLER GAME SAVE ERROR:", gameError);
      render();
      return;
    }

    if (generation !== saveGeneration) {
      await supabaseClient.from("dart_games").delete().eq("id", game.id);
      return;
    }

    const resultRows = state.players.map(player => ({
      game_id: game.id,
      player: player.name,
      place: player.place
    }));
    const { error: resultsError } = await supabaseClient.from("dart_results").insert(resultRows);

    if (resultsError) {
      await supabaseClient.from("dart_games").delete().eq("id", game.id);
      if (generation !== saveGeneration) return;
      state.saving = false;
      state.saveError = "Das Ergebnis konnte nicht vollständig gespeichert werden.";
      console.error("WRC CALLER RESULT SAVE ERROR:", resultsError);
      render();
      return;
    }

    const throwRows = (state.throwLog || []).map(dart => ({
      game_id: game.id,
      player: dart.player,
      turn_number: dart.turnNumber,
      dart_position: dart.dartPosition,
      base_value: dart.baseValue,
      multiplier: dart.multiplier,
      scored_value: dart.scoredValue,
      is_miss: dart.isMiss,
      is_bust: dart.isBust
    }));
    const { error: throwsError } = throwRows.length
      ? await supabaseClient.from("dart_throws").insert(throwRows)
      : { error: null };

    if (throwsError) {
      await supabaseClient.from("dart_results").delete().eq("game_id", game.id);
      await supabaseClient.from("dart_games").delete().eq("id", game.id);
      if (generation !== saveGeneration) return;
      state.saving = false;
      state.saveError = "Das Wurfprotokoll konnte nicht gespeichert werden.";
      console.error("WRC CALLER THROW SAVE ERROR:", throwsError);
      render();
      return;
    }

    if (generation !== saveGeneration) {
      await supabaseClient.from("dart_games").delete().eq("id", game.id);
      return;
    }

    state.saving = false;
    state.saved = true;
    state.savedGameId = game.id;
    await refreshHighTurnHistory();
    render();
    if (typeof window.WRCRefreshDartHistory === "function") await window.WRCRefreshDartHistory();
    if (typeof window.loadDartStatistics === "function") window.loadDartStatistics();
    window.dispatchEvent(new CustomEvent("wrc:dart-game-saved", { detail: { mode: state.mode } }));
    try {
      const gap=await window.WRCDartCheckoutGap?.confirmedRank(game.id);
      if(gap && generation===saveGeneration && state.completed && state.saved && String(state.savedGameId)===String(game.id)) {
        state.checkoutGapNotice=gap;
        render();
      }
    } catch(error) { console.warn("WRC Checkout-Rekord konnte nicht bestätigt werden",error); }
  }

  function snapshot(removedLabel) {
    return {
      players: state.players.map(player => ({ ...player })),
      darts: state.darts.map(dart => ({ ...dart })),
      throwLog: (state.throwLog || []).map(dart => ({ ...dart })),
      currentPlayer: state.currentPlayer,
      turnStartScore: state.turnStartScore,
      turnNumber: state.turnNumber,
      turnBusted: state.turnBusted,
      multiplier: state.multiplier,
      winner: state.winner ? { ...state.winner } : null,
      finishOrder: state.finishOrder.slice(),
      awaitingPlacementDecision: state.awaitingPlacementDecision,
      winnerCelebrated: state.winnerCelebrated,
      removedLabel
    };
  }

  async function undoLastDart() {
    if(window.WRCDartFitness?.isSealed("x01:"+state.startedAt))return;
    clearHighTurnHighlight();
    window.clearTimeout(turnTimer);
    turnTimer = null;
    window.WRCDartCallerAudio?.stop();
    const previous = state.undoStack.pop();
    if (!previous) return;
    window.WRCDartFitness?.undo("x01:"+state.startedAt,state.throwLog.length);window.WRCDartFitness?.forget("x01:"+state.startedAt);
    const savedGameId = state.savedGameId;
    if (savedGameId) highTurnHistory.delete(String(savedGameId));
    highTurnHistoryRequest += 1;
    saveGeneration += 1;
    state.players = previous.players;
    state.darts = previous.darts;
    state.throwLog = previous.throwLog || [];
    state.currentPlayer = previous.currentPlayer ?? state.currentPlayer;
    state.turnStartScore = previous.turnStartScore ?? previous.players[state.currentPlayer]?.score ?? state.mode;
    state.turnNumber = previous.turnNumber ?? state.turnNumber;
    state.turnBusted = previous.turnBusted;
    state.multiplier = previous.multiplier;
    state.winner = previous.winner;
    state.finishOrder = previous.finishOrder;
    state.awaitingPlacementDecision = previous.awaitingPlacementDecision || false;
    state.winnerCelebrated = previous.winnerCelebrated || false;
    state.completed = false;
    state.saving = false;
    state.saved = false;
    state.savedGameId = null;
    state.checkoutGapNotice = null;
    state.saveError = "";
    state.transition = null;
    state.lastInput = null;
    state.toast = `${previous.removedLabel || "Letzter Dart"} zurückgenommen`;
    persistGame();
    render();
    requestWakeLock();
    if (savedGameId && typeof supabaseClient !== "undefined") {
      const { error } = await supabaseClient.from("dart_games").delete().eq("id", savedGameId);
      if (error) {
        console.error("WRC CALLER UNDO SAVE ROLLBACK ERROR:", error);
        state.toast = "Dart korrigiert · gespeichertes Ergebnis bitte prüfen";
        render();
      } else {
        await refreshHighTurnHistory();
        if (typeof window.WRCRefreshDartHistory === "function") await window.WRCRefreshDartHistory();
        if (typeof window.loadDartStatistics === "function") window.loadDartStatistics();
        window.dispatchEvent(new CustomEvent("wrc:dart-game-saved", { detail: { deleted: true } }));
      }
    }
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      state.toast = "";
      mount.querySelector(".dart-caller-toast")?.remove();
    }, 1400);
  }

  function showSetup() {
    window.WRCDartWalkOns?.cancel();
    clearHighTurnHighlight();
    window.clearTimeout(turnTimer);
    turnTimer = null;
    window.clearTimeout(inputFeedbackTimer);
    window.clearTimeout(toastTimer);
    window.WRCDartCallerAudio?.stop();
    releaseWakeLock();
    const selectedPlayers = state.selectedPlayers.slice();
    const guestPlayers = state.guestPlayers.slice();
    const mode = state.mode;
    state = freshState();
    state.selectedPlayers = selectedPlayers;
    state.guestPlayers = guestPlayers;
    state.mode = mode;
    savedGame = readSavedGame();
    render();
  }

  window.WRCShowDartCallerSetup = showSetup;

  function confirmNewGame() {
    const untouched = state.players.every(player => player.score === state.mode);
    if (state.completed || untouched || window.confirm("Laufendes Spiel beenden und zur Auswahl zurückkehren?")) {
      clearSavedGame();
      showSetup();
    }
  }

  function openDartSelection() {
    showSetup();
    if (typeof window.WRCOpenDartSelection === "function") window.WRCOpenDartSelection();
  }

  openButton.addEventListener("click", () => {
    selection.hidden = true;
    resultCapture.hidden = true;
    mount.hidden = false;
    render();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      requestWakeLock();
      if (state.screen === "game") refreshHighTurnHistory();
    }
  });
  render();
})();
