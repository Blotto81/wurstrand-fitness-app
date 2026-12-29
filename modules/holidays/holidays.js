(function () {
  "use strict";
  const C = WRCHolidayCalendar, D = WRCHolidayData;
  const labels = { easter: "Die große Eiersuche", halloween: "Wurst oder Saures", nikolaus: "Der Nikolaus war da!", christmas: "Post vom WRC-Weihnachtsmann", newyear: "Unser WRC-Jahr" };
  const outcomes = Object.freeze([
    ["🌭 WURST!", "Herzlichen Glückwunsch. Du hast eine virtuelle Wurst gewonnen.", "Warenwert: erschütternd gering."],
    ["👑 DIE EHRENWURST", "Bertha hat deine Wurst zur Ehrenwurst ernannt.", "Sie hat weder zusätzliche Rechte noch einen höheren Fleischanteil."],
    ["📦 LIEFERUNG VERZÖGERT", "Deine Wurst wurde versandt. Wursti war leider gleichzeitig Versandabteilung und Qualitätskontrolle.", "Die Sendung gilt als aufgegessen."],
    ["🧛 DER FLUCH DES WURSTRANDS", "Du bist dazu verdammt, heute mindestens einmal völlig unnötig die WRC zu öffnen.", "Möglicherweise ist der Fluch gerade schon erfüllt."],
    ["👻 BERTHA HAT DICH GESEHEN", "Weitere Einzelheiten wurden aus Gründen des Persönlichkeitsschutzes geschwärzt.", "Bertha erinnert sich trotzdem."],
    ["🕯️ DIE GEISTERPRÜFUNG", "Ein Geist hat deine Ausreden kontrolliert. Er möchte sie in seine Sammlung aufnehmen.", "Selten so lebendige Fantasie bei lebenden Menschen gesehen."]
  ]);
  const busy = new Set(), notices = new Map(), eating = new Map();
  let previewPlayer = C.previewPlayer;
  let lastDate = D.today(), syncTask = null, initialized = false;
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n, digits = 0) => Number(n).toLocaleString("de-DE", { maximumFractionDigits: digits });
  function player() {
    if (D.preview && C.members.includes(previewPlayer)) return previewPlayer;
    if (WRCBirthdayData.preview && C.members.includes(WRCBirthdayData.previewPlayer)) return document.getElementById("person")?.value || WRCBirthdayData.previewPlayer;
    try { const p = localStorage.getItem("wrcPostLastPlayer"); if (C.members.includes(p)) return p; } catch { /* Visible selector is the fallback. */ }
    return document.getElementById("person")?.value;
  }
  const actionKey = (event, p) => `${event.type}:${event.year}:${p}`;
  function make(id, parent, tag = "div") {
    let node = document.getElementById(id);
    if (!node && parent) { node = document.createElement(tag); node.id = id; parent.append(node); }
    return node;
  }
  function button(text, action, disabled = false, extra = "") { return `<button type="button" class="wh-button ${extra}" data-wh-action="${action}" ${disabled ? "disabled" : ""}>${text}</button>`; }
  function render() {
    WRCChristmasSeason.renderAdvent();
    const dashboard = document.getElementById("dashboard"); if (!dashboard) return;
    const event = C.resolve(D.today()), p = player();
    const host = make("wrcHolidayEvent", dashboard, "section");
    const birthday = document.getElementById("memberBirthdayHero");
    if (birthday && birthday.nextElementSibling !== host) birthday.after(host);
    host.hidden = !event || !C.members.includes(p) || event.type === "newyear";
    window.WRCNewYear?.render();
    if (typeof WRCSpringUI !== "undefined") WRCSpringUI.sync(event, p);
    renderEggs(event, p);
    renderLedger();
    WRCHalloween.archive();
    if (host.hidden) { host.replaceChildren(); return; }
    if (typeof WRCSpringUI !== "undefined" && WRCSpringUI.render(host, event, p)) return;
    if (event.type === "halloween" && (!D.receipt("halloween", p, event.year) || D.receipt("halloween", p, event.year).halloween_version === 2)) { WRCHalloween.render(host, p, event.year); return; }
    const saved = D.receipt(event.type, p, event.year), key = actionKey(event, p);
    const pending = busy.has(key), disabled = pending || !D.ready;
    host.className = `wh-card wh-${event.type}`;
    host.setAttribute("aria-label", labels[event.type]);
    let body = "";
    if (event.type === "easter") {
      body = `<div class="wh-compact-icon" aria-hidden="true">🐰</div><div><span class="wh-eyebrow">OSTERN · ${event.year}</span><h2>Wursti hat ein Problem.</h2><p>Vier Ostereier waren eben noch da. Jetzt sind sie irgendwo in der WRC verteilt. Eines davon gehört dir.</p><p class="wh-highlight">${saved ? "✅ Dein Osterei wurde gefunden. +5 Punkte sind im Korb." : "🥚 Finde dein Ei und sichere dir +5 WRC-Punkte."}</p><small>Die Suche läuft bis Ostermontag, 23:59 Uhr. Bertha verrät nichts.</small></div>`;
    } else if (event.type === "halloween") {
      body = `<span class="wh-eyebrow">31. OKTOBER · EINE ENTSCHEIDUNG</span><h2>Wurst oder Saures?</h2><p>Wursti behauptet, hinter einer dieser Türen befinde sich etwas Wertvolles.<br><span class="wh-note">Bertha bestreitet das.</span></p>`;
      if (saved) {
        const result = outcomes[saved.result];
        body += `<div class="wh-reveal"><h3>${result[0]}</h3><p>${result[1]}</p><small>${result[2]}</small><p class="wh-note">Deine Tür ${event.year}: ${saved.choice === 0 ? "WURST" : "SAURES"}. Ergebnis gespeichert. Keine Punkte, nur Schicksal.</p></div>`;
      }
    } else if (event.type === "nikolaus") {
      body = '<span class="wh-eyebrow">6. DEZEMBER · DER SCHUH DER VERSUCHUNG</span><h2>Der Nikolaus war da!</h2>';
      const choices = C.nikolausChoices(event.year);
      if (saved?.nikolaus_version === 2) {
        const chosen = choices[saved.choice];
        body += '<div class="wh-reveal wh-nikolaus-own"><h3>' + chosen.emoji + ' ' + esc(chosen.label) + ' · ' + (saved.points > 0 ? '+' : '−') + Math.abs(saved.points) + ' WRC-Punkt</h3></div>';
        const team = C.members.map(name => {
          const receipt = D.receipt("nikolaus", name, event.year), option = receipt?.nikolaus_version === 2 ? choices[receipt.choice] : null;
          return '<div class="wh-nikolaus-member"><strong>' + esc(name) + '</strong><span>' + (option ? option.emoji + ' ' + esc(option.label) : '– ' + (receipt ? 'Entschieden' : D.ready ? 'Offen' : 'Nicht bestätigt')) + '</span></div>';
        }).join('');
        body += '<div class="wh-nikolaus-team" aria-label="Nikolaus-Entscheidungen im Team"><h4>So hat das Team gewählt</h4><div class="wh-nikolaus-grid">' + team + '</div></div>';
      } else if (saved) {
        body += '<p class="wh-note">Deine frühere Nikolaus-Bescheinigung für ' + event.year + ' bleibt gespeichert. Damals wurden keine Punkte vergeben.</p>';
      } else if (event.year >= 2027) {
        body += '<p>In einem Schuh steckt eine Mandarine, im anderen ein Keks. Welchen öffnest du?</p><div class="wh-hidden-shoes">' + button(WRCChristmasSeason.hiddenShoe(0) + '<strong>Schuh 1</strong>', 'cookie', disabled) + button(WRCChristmasSeason.hiddenShoe(1) + '<strong>Schuh 2</strong>', 'mandarin', disabled) + '</div>';
      } else {
        body += '<p>In deinem Schuh liegen zwei Überraschungen. Du darfst nur eine davon wählen.</p>' + WRCChristmasSeason.shoe(choices) + '<div class="wh-shoe-choices">' + button(choices[0].emoji + ' ' + esc(choices[0].label), 'cookie', disabled) + button(choices[1].emoji + ' ' + esc(choices[1].label), 'mandarin', disabled) + '</div>';
      }
    } else if (event.type === "christmas") {
      body = `<div class="wh-tree" aria-hidden="true">🎄</div><span class="wh-eyebrow">24.–26. DEZEMBER · VON WURSTI</span><h2>Da liegt etwas für dich.</h2><p class="wh-gift-label">Von: Wursti 🌭<br>An: <strong>${p}</strong></p>`;
      if (saved) body += '<div class="wh-reveal"><h3>🎄 Frohe Weihnachten!</h3><p>Wursti hat heute ausnahmsweise nicht nur an sich selbst gedacht.</p><strong class="wh-five">+5 WRC-Punkte</strong><p class="wh-note">Dein Geschenk ist ausgepackt und dauerhaft gespeichert.</p></div>';
      else body += `${WRCChristmasSeason.gift()}${button("🎁 Wurstis Geschenk öffnen", "open", disabled)}<p class="wh-note">Bis zum 26. Dezember, 23:59 Uhr, wartet es auf dich.</p>`;
      if (saved && typeof WRCOccasions !== "undefined" && typeof allEntries !== "undefined") body += `<p class="wh-note">${esc(WRCOccasions.occasion(p, allEntries, D.today(), 'christmas'))}</p>`;
    }
    host.innerHTML = body + `<div class="wh-status" role="status">${esc(notices.get(key) || (pending ? "Wursti kümmert sich …" : !D.ready ? "Verbindung wird geprüft. Geschenke erst nach Bestätigung verfügbar." : ""))}</div>${D.preview ? '<p class="wh-preview-label">Lokale Vorschau · keine echten Feiertags- oder Geburtstagspunkte</p>' : ""}`;
    if (pending) { host.classList.add("wh-opening"); if (eating.has(key)) host.classList.add("wh-eating-" + eating.get(key)); }
    host.querySelectorAll("[data-wh-action]").forEach(node => node.addEventListener("click", () => act(event, p, node.dataset.whAction)));
  }
  function renderEggs(event, p) {
    const targets = [document.getElementById("dashboardHighlight")?.parentElement, document.querySelector("#eintragen > .card"), document.querySelector("#analyse .analysis-header"), document.querySelector("#spieler > .card")];
    targets.forEach((target, slot) => {
      const mount = make(`wrcHolidayEgg${slot}`, target); if (!mount) return;
      mount.className = "wh-egg-wrap"; mount.hidden = event?.type !== "easter" || event.year >= 2027;
      if (mount.hidden) { mount.replaceChildren(); return; }
      const key = actionKey(event, p), note = notices.get(`${key}:egg:${slot}`);
      mount.innerHTML = `<button type="button" class="wh-egg" aria-label="Verstecktes Osterei öffnen" ${busy.has(key) || !D.ready ? "disabled" : ""}><span aria-hidden="true">🥚</span></button><span class="wh-egg-answer" role="status">${esc(note || "")}</span>`;
      mount.querySelector("button").addEventListener("click", () => {
        const owner = C.eggOwner(event.year, slot);
        if (owner !== p) { notices.set(`${key}:egg:${slot}`, `🥚 Finger weg! Das ist ${owner}s Ei. Such dir gefälligst dein eigenes. 😏`); render(); return; }
        if (D.receipt("easter", p, event.year)) { notices.set(`${key}:egg:${slot}`, "✅ Bereits gefunden. Deine +5 Punkte sind sicher im Korb."); render(); return; }
        act(event, p, "egg", slot);
      });
    });
  }
  function renderLedger() {
    const ledger = make("wrcHolidayLedger", document.getElementById("entriesList")?.parentElement);
    if (!ledger) return;
    const rows = D.matching({ key: selectedMonth() }); ledger.hidden = !rows.length; ledger.className = "wh-ledger";
    ledger.innerHTML = rows.length ? `<strong>🎁 Feiertagspunkte · getrennt vom Training</strong>${rows.map(row => `<p>${esc(row.gift_date)} · ${row.recipient}: ${row.label} · ${row.points > 0 ? "+" : "−"}${Math.abs(row.points)} Punkte</p>`).join("")}` : "";
  }
  async function act(event, p, action, slot) {
    const key = actionKey(event, p); if (busy.has(key)) return;
    busy.add(key); notices.delete(key);
    if (event.type === "nikolaus") eating.set(key, action);
    render();
    const host = document.getElementById("wrcHolidayEvent"); host?.classList.add("wh-opening");
    try {
      const [saved] = await Promise.all([D.claim(event.type, p, { slot, choice: event.type === "nikolaus" ? (action === "cookie" ? 0 : action === "mandarin" ? 1 : undefined) : undefined }), new Promise(resolve => setTimeout(resolve, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : event.type === "christmas" ? 2400 : 850))]);
      if (event.type === "easter") notices.set(`${key}:egg:${slot}`, `🥚 GEFUNDEN! Das ist tatsächlich dein Ei, ${p}! +5 Punkte sind gespeichert. Wursti gratuliert. Bertha behauptet, sie hätte es besser versteckt.`);
      busy.delete(key); eating.delete(key); if(event.type==="christmas")await refreshOccasionDarts(); renderAll(); render();
      if (saved.points && event.type !== "nikolaus" && player() === p && C.resolve(D.today())?.type === event.type) burst(event.type);
    } catch (error) { busy.delete(key); eating.delete(key); notices.set(key, error.message); if (slot !== undefined) notices.set(`${key}:egg:${slot}`, error.message); render(); }
  }
  function burst(type) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.body.classList.contains("wrc-member-birthday-active")) return;
    const host = document.getElementById("wrcHolidayEvent"); if (!host) return;
    const layer = document.createElement("div"); layer.className = `wh-burst wh-burst-${type}`; layer.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 20; i++) { const dot = document.createElement("i"); dot.style.setProperty("--x", `${(i * 37) % 100}%`); dot.style.setProperty("--r", `${i * 41}deg`); dot.style.setProperty("--d", `${i % 4 * 60}ms`); layer.append(dot); }
    host.append(layer); setTimeout(() => layer.remove(), 1600);
  }
  async function refreshOccasionDarts(){
    if(C.resolve(D.today())?.type==='christmas' && typeof WRCOccasions!=='undefined')await Promise.all([WRCOccasions.refreshDarts(),WRCOccasions.refreshCheckoutAchievements?.()]);
  }
  async function onEntriesLoaded() { initialized = true; render(); await Promise.all([WRCHalloweenData.load(),refreshOccasionDarts()]); render(); }
  async function refresh() {
    if (document.hidden) return;
    if (lastDate !== D.today()) { lastDate = D.today(); render(); }
    if (!initialized || syncTask) return;
    syncTask = (async () => { await D.load(); if (typeof WRCSpringData !== "undefined") await WRCSpringData.load(); await WRCHalloweenData.load(); await refreshOccasionDarts(); renderAll(); })();
    try { await syncTask; } finally { syncTask = null; }
  }
  document.addEventListener("DOMContentLoaded", () => {
    render();
    document.getElementById("person")?.addEventListener("change", event => { if (D.preview) previewPlayer = event.target.value; render(); });
    window.addEventListener("storage", event => { if (event.key === "wrcPostLastPlayer") render(); });
    window.addEventListener("focus", refresh); document.addEventListener("visibilitychange", refresh);
    setInterval(() => { if (D.today() !== lastDate) refresh(); }, 1000);
    setInterval(() => { if (C.resolve(D.today())) refresh(); }, 60000);
  });
  window.WRCHolidays = Object.freeze({ render, onEntriesLoaded, player });
})();

