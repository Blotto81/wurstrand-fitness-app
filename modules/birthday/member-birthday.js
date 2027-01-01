(function () {
  "use strict";
  const D = WRCBirthdayData;
  const G = WRCBirthdayGifts;
  // Individual letters only. Add another explicit person/year here when supplied.
  const letters = Object.freeze({ "Fabi:2026": "modules/birthday/fabi-2026.json" });
  let loaded = false;
  let showReady = false;
  let lifetimeEntries = null;
  let dartFacts = {};
  let previewPlayer = D.previewPlayer;
  let dialog = null;
  let active = null;
  let step = 0;
  let letter = null;
  let orderTimer;
  let lastFocus;
  let showing = false;
  let busy = false;
  let lastDate = D.today();
  let attempt = 0;
  const paused = new Set();
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n, decimals = 0) => Number(n).toLocaleString("de-DE", { maximumFractionDigits: decimals });
  const stamp = date => new Date(date + "T12:00:00").toLocaleDateString("de-DE");
  function player() {
    if (D.preview && D.members[previewPlayer]) return previewPlayer;
    try { const value = localStorage.getItem("wrcPostLastPlayer"); if (D.members[value]) return value; } catch { /* Use visible selection. */ }
    return document.getElementById("person")?.value;
  }
  function badge(person) {
    const b = D.celebrating();
    return b?.person === person ? `<span class="mb-badge">${b.jubilee?"👑 Jubiläum":"👑 Geburtstagskind"} · Level ${b.age}</span>` : "";
  }
  function stats(person) {
    if (!loaded) return '<p class="mb-muted">Das Lebenswerk wird aus den WRC-Einträgen geladen …</p>';
    if (!lifetimeEntries) return '<p class="mb-muted">Das vollständige Tagesarchiv wird geladen. Es werden keine unvollständigen Summen angezeigt.</p>';
    const value = D.lifetime(person, lifetimeEntries, HISTORIC_PLAYER_TOTALS[person]);
    if (!value) return '<p class="mb-muted">Noch keine belegten WRC-Leistungen vorhanden.</p>';
    const facts = [[value.steps,num(value.steps),"Schritte"],[value.bike,num(value.bike,1)+" km","auf dem Fahrrad"],[value.exercises,num(value.exercises),"Übungseinheiten"]].filter(([amount])=>amount>0).map(([,v,label])=>[v,label]);
    if (value.best?.[1]>0) facts.push([num(value.best[1],1)+" Pkt.","stärkster dokumentierter Tag"]);
    const dart = dartFacts[person];
    if (dart?.games) facts.push([`${dart.wins} Siege`,`in ${dart.games} gespeicherten Dartpartien`]);
    const gifts = G.matching({ person });
    const byYear = new Map();
    gifts.forEach(g => byYear.set(g.birthday_year, (byYear.get(g.birthday_year) || 0) + g.points));
    return `<div class="mb-life-hero"><strong>${num(value.points,1)}</strong><span>WRC-Punkte seit Beginn</span></div><div class="mb-facts">${facts.map(([v, label]) => `<div><strong>${v}</strong><span>${label}</span></div>`).join("")}</div>
      ${typeof WRCOccasions !== "undefined" ? `<p class="mb-source">${esc(WRCOccasions.occasion(person, lifetimeEntries, active?.person===person?active.date:D.today(), 'birthday'))}</p>` : ""}
      <div class="mb-moments">${value.first ? `<p><span>DER ANFANG IM TAGESARCHIV</span>${stamp(value.first)} · erster detaillierter WRC-Eintrag</p>` : ""}
      ${value.best ? `<p><span>DER REKORDTAG</span>${stamp(value.best[0])} · ${num(value.best[1], 1)} Punkte aus echter Aktivität</p>` : ""}
      ${[...byYear].map(([year, points]) => `<p><span>VON DEN JUNGS · ${year}</span>${points} Geburtstagspunkte zum ${D.birthday(person, year).age}. Geburtstag</p>`).join("")}</div>
      <p class="mb-source">Gesamtleistungen inklusive WRC-Historie und bestätigter Geburtstagspunkte. Tagesrekorde nur aus dem detaillierten Archiv.</p>`;
  }
  function giftStatus(b) {
    const actual = G.matching({ person: b.person, date: b.date });
    const total = actual.reduce((s, g) => s + g.points, 0);
    const givers=Object.keys(D.members).filter(p=>p!==b.person);
    return `<div class="mb-gift-status"><h3>Geburtstagsgrüße in Punkten</h3><div class="mb-gift-total"><strong>${total}<small> / 15</small></strong><span>geschenkte WRC-Punkte</span></div><div class="mb-gift-rail" role="img" aria-label="${total} von 15 Geburtstagspunkten">${givers.map(p=>`<i class="${actual.some(g=>g.giver===p)?"given":""}"></i>`).join("")}</div><div class="mb-givers">${givers.map(p=>`<span>${p} <b class="${actual.some(g=>g.giver===p)?"given":""}">${actual.some(g=>g.giver===p)?"+5 ♥":"noch offen"}</b></span>`).join("")}</div>${!G.ready?'<p>Letzter gespeicherter Stand</p>':''}</div>`;

  }
  function ensure(id, parent, tag = "div") {
    let el = document.getElementById(id);
    if (!el && parent) { el = document.createElement(tag); el.id = id; parent.prepend(el); }
    return el;
  }
  function render() {
    const b = D.celebrating();
    const hero = ensure("memberBirthdayHero", document.getElementById("dashboard"), "section");
    const header = ensure("memberBirthdayHeader", document.querySelector(".logo-header > div"));
    const input = ensure("memberBirthdayInput", document.querySelector("#eintragen > .card"));
    const invite = ensure("memberBirthdayInvitation", document.getElementById("dashboard"));
    const analysis = ensure("memberBirthdayAnalysis", document.querySelector("#analyse .analysis-header"));
    const ledger = ensure("memberBirthdayLedger", document.getElementById("entriesList")?.parentElement);
    if (ledger) {
      const rows = G.matching({ key: selectedMonth() });
      ledger.hidden = !rows.length; ledger.className = "mb-input";
      ledger.innerHTML = rows.length ? `<strong>🎁 Geburtstagsgeschenke · eigener Punktebonus</strong>${rows.map(g => `<p>${stamp(g.gift_date)} · ${g.recipient}: Geburtstagsgeschenk von ${g.giver} · +5 Punkte</p>`).join("")}` : "";
    }
    if (!hero || !input) return;
    hero.hidden = !b;
    if (header) { header.hidden = !b; header.className = "mb-header"; header.textContent = b ? `👑 ${b.person} ${b.age} · ${b.jubilee ? "Jubiläumsausgabe" : "Geburtstagsausgabe"}` : ""; }
    if (analysis) { analysis.hidden = !b; analysis.className = "mb-aside"; analysis.textContent = b ? `📊 Heute unter der ${b.person}-Festtagsverordnung. Die Zahlen bleiben ehrlich.` : ""; }
    if (b) {
      const wasExpanded=hero.querySelector(".mb-life")?.open;
      const giver=player(),given=G.matching({person:b.person,date:b.date}).some(g=>g.giver===giver);
      const canGive=giver!==b.person&&D.members[giver]&&!given;
      hero.dataset.edition=String(b.year%3);
      hero.className = `mb-hero${b.jubilee ? " mb-jubilee" : ""}`;
      const gala = b.jubilee && typeof WRCJubileeGala !== "undefined" && WRCJubileeGala.isGala(b);
      if(gala)hero.dataset.galaTheme=WRCJubileeGala.theme(b);else delete hero.dataset.galaTheme;
      const ordinaryTop = `<div class="mb-hero-top"><div class="mb-party-art" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><div class="mb-intro"><span class="mb-eyebrow">WRC · ${b.jubilee ? "DIE JUBILÄUMSAUSGABE" : "DIE GEBURTSTAGSAUSGABE"}</span><h2>Heute feiern wir<br><span>${b.person}.</span></h2><p>Heute gehört der Wurstrand dir.</p><span class="mb-date">${stamp(b.date)}</span></div><div class="mb-portrait"><span class="mb-crown" aria-hidden="true">👑</span><img src="${esc(playerProfiles[b.person].image)}" alt="${b.person} – vorhandene WRC-Playerkarte"><div class="mb-age"><strong>${b.age}</strong><span>JAHRE ${b.person.toUpperCase()}</span></div></div></div>`;
      hero.innerHTML = `${gala?WRCJubileeGala.hero(b,playerProfiles[b.person]?.image,stamp):ordinaryTop}
      ${giftStatus(b)}${canGive?`<div class="mb-hero-gift"><button type="button" class="mb-button" data-mb-gift ${busy||!G.ready?"disabled":""}>🎁 +5 Punkte an ${b.person}</button><span class="mb-feedback" role="status"></span></div>`:""}<details class="mb-life" ${wasExpanded?"open":""}><summary>${b.person}s WRC-Lebenswerk ansehen</summary>${stats(b.person)}</details>`;
      input.className = "mb-input";
      input.innerHTML = `<strong>${giver === b.person ? "👑 Seine Hoheit trägt heute persönlich ein." : `🎁 Heute wird ${b.person} ${b.age}!`}</strong><p>${giver === b.person ? "Deine Mitwurstrandler können dir heute bis zu 15 Geburtstagspunkte schenken." : given ? `Deine +5 Geburtstagspunkte für ${b.person} sind gespeichert. Der WRC ist gerührt.` : `Training zu Ehren des Geburtstagskindes ist gestattet. Du kannst ${b.person} außerdem einmalig 5 echte WRC-Punkte schenken.`}</p>${giver !== b.person && D.members[giver] && !given ? `<button type="button" class="mb-button" id="memberBirthdayGift" data-mb-gift ${busy || !G.ready ? "disabled" : ""}>🎁 +5 Punkte an ${b.person}</button>` : ""}<span class="mb-feedback" role="status"></span>${!G.ready ? '<p class="mb-muted">Geschenke werden synchronisiert. Bei fehlender Verbindung später erneut versuchen.</p>' : ""}`;
      input.hidden = false;
      const giveGift=async()=>{
        if(busy||!G.ready||player()!==giver||!canGive)return;
        busy = true; render();
        let message;
        try { await G.give(giver, b.person); message = `🎁 +5 für ${b.person}! Eine großzügige Geste. Der WRC ist gerührt.`; renderAll(); }
        catch (error) { message = error.message; }
        finally { busy = false; render(); if(player()===giver){const feedback=input.querySelector(".mb-feedback");if(feedback)feedback.textContent=message;
          const heroFeedback=hero.querySelector(".mb-gift-status");if(heroFeedback&&message){const note=document.createElement("p");note.className="mb-gift-feedback";note.setAttribute("role","status");note.textContent=message;heroFeedback.append(note);}} }
      };
      input.querySelector("[data-mb-gift]")?.addEventListener("click",giveGift);
      hero.querySelector("[data-mb-gift]")?.addEventListener("click",giveGift);
    } else { hero.replaceChildren(); input.replaceChildren(); input.hidden = true; }
    const waiting = loaded && D.unseen(player());
    invite.hidden = !waiting;
    invite.className = "mb-invitation";
    invite.innerHTML = waiting ? `<span>💌 ${waiting.person}, deine Geburtstagszeremonie ${waiting.year} wartet auf dich.</span><button type="button" class="mb-button">Zeremonie öffnen</button>` : "";
    invite.querySelector("button")?.addEventListener("click", () => openShow(waiting));
    const profileBadge = document.getElementById("memberBirthdayProfile");
    if (profileBadge) profileBadge.innerHTML = badge(document.getElementById("playerSelect")?.value);
  }
  async function loadDarts() {
    const rows = [];
    try {
      rows.push(...await WRCOccasions.refreshDarts());
      if(D.celebrating()||D.unseen(player()))await WRCOccasions.refreshCheckoutAchievements?.();
      Object.keys(D.members).forEach(person => {
        const games = new Map(rows.filter(r => r.player === person && r.id != null && r.place >= 1 && r.place <= 6).map(r => [r.id, r]));
        dartFacts[person] = { games: games.size, wins: [...games.values()].filter(r => r.place === 1).length };
      });
      render();
    } catch { /* An unavailable statistic is omitted, never estimated. */ }
  }
  function loadLifetime() {
    lifetimeEntries = allEntries.slice();
    render();
  }
  function confetti() {
    if (!dialog || !active || document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const jubilee=active.jubilee;
    dialog.querySelector(".mb-confetti")?.remove();
    const burst = document.createElement("div"); burst.className = "mb-confetti"; burst.setAttribute("aria-hidden", "true");
    for (let i = 0; i < (jubilee ? 64 : 14); i++) { const dot = document.createElement("i"); dot.style.setProperty("--x", `${(i * 31) % 100}%`); dot.style.setProperty("--r", `${i * 47}deg`); dot.style.setProperty("--d", `${i % (jubilee?9:5) * 40}ms`); if(jubilee){dot.style.setProperty("--w",`${4+i%6}px`);dot.style.setProperty("--h",`${6+i%9}px`);dot.style.setProperty("--drift",`${(i%2?-1:1)*(12+i%7*9)}px`);} burst.append(dot); }
    dialog.append(burst); setTimeout(() => burst.remove(), jubilee?2350:1500);
  }
  function closeShow() {
    attempt++; clearTimeout(orderTimer);
    if (active) paused.add(`${active.person}:${active.year}`);
    dialog?.close(); dialog?.remove(); dialog = null; active = null; showing = false; letter = null;
    document.body.classList.remove("wrc-member-birthday-active");
    if (lastFocus?.isConnected) lastFocus.focus();
    render();
  }
  function ownsShow() { return active && active.person === player(); }
  async function openShow(b) {
    if (showing || b.person !== player()) return;
    if (document.querySelector("dialog[open],.wrc-post-overlay.is-visible,.bigpop.show") || document.getElementById("bigPop")?.style.display === "flex") { setTimeout(maybeOpen, 1600); return; }
    showing = true; active = b; step = 0; letter = null; lastFocus = document.activeElement;
    dialog = document.createElement("dialog"); dialog.className = `mb-dialog${b.jubilee ? " mb-jubilee" : ""}`;dialog.dataset.edition=String(b.year%3); dialog.setAttribute("aria-labelledby", "memberBirthdayTitle");
    dialog.addEventListener("cancel", event => { event.preventDefault(); closeShow(); });
    document.body.append(dialog); document.body.classList.add("wrc-member-birthday-active");
    drawStep(); dialog.showModal(); if(b.jubilee)confetti();
    // Fetch detailed records only for an actual birthday ceremony, not every dashboard load.
    WRCOccasions.refreshCheckoutAchievements?.().then(()=>{if(ownsShow()&&active===b&&step===2)drawStep();});
  }
  function drawStep() {
    if (!ownsShow()) { closeShow(); return; }
    const b = active; const name = b.person; const others = Object.keys(D.members).filter(p => p !== name).join(" · ");
    const portrait=typeof playerProfiles!=="undefined"&&playerProfiles[name]?.image?`<img src="${esc(playerProfiles[name].image)}" alt="${esc(name)}s WRC-Spielerkarte">`:`<span aria-hidden="true">${esc(name.slice(0,2).toUpperCase())}</span>`;
    const art='<div class="mb-party-art" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>';
    let title, content, button;
    if (step === 0) { title = "🎺 HALT!"; content = `<div class="mb-ticket"><span>OFFIZIELLE WRC-FESTTAGSVERORDNUNG</span><p class="mb-lead">Heute wird hier nicht einfach trainiert.</p><div class="mb-show-age">${name.toUpperCase()} WIRD ${b.age}!</div><span>Heute feiern wir dich.</span></div>${b.date !== D.today() ? `<p>Deine Zeremonie vom ${stamp(b.date)}. Gut, dass du da bist.</p>` : ""}`; button = "👑 Huldigung beginnen"; }
    if (step === 1) { title = `${b.age} Jahre ${name}.`; content = `<div class="mb-honor-portrait">${portrait}<div class="mb-jubilee-number">${b.age}</div></div><p class="mb-lead">Und immer noch punktfähig.</p><p>Seit der WRC-Gründung gehören viele kleine und große Momente zu deiner Geschichte. Heute nehmen wir uns einen Augenblick dafür.</p>`; button = "🏆 Zum Lebenswerk"; }
    if (step === 2) { title = `🏆 ${name}s WRC-Lebenswerk`; content = `${stats(name)}`; button = "Die Huldigung entgegennehmen"; }
    if (step === 3) { title = "Der WRC verneigt sich."; content = `<div class="mb-ovation" aria-hidden="true">${Object.keys(D.members).filter(p=>p!==name).map(p=>typeof playerProfiles!=="undefined"&&playerProfiles[p]?.image?`<figure><img src="${esc(playerProfiles[p].image)}" alt=""><span>${esc(p)}</span></figure>`:`<figure><b>${esc(p.slice(0,2))}</b><span>${esc(p)}</span></figure>`).join("")}</div><p class="mb-lead">Deine Mitwurstrandler verneigen sich vor dir.</p><p>Wir, die versammelten Wurstrandler, würdigen hiermit feierlich die Verdienste von ${name} um Wurst, Rand und körperliche Ertüchtigung.</p><p class="mb-signers">${others}</p>`; button = "🎁 Zum Geburtstagsgeschenk"; }
    if (step === 4) { title = b.jubilee ? "Die Gold-Edition." : "Das Geburtstagsset."; content = `<article class="mb-product"><span class="mb-eyebrow">WRC FANSHOP · ${b.jubilee ? "JUBILÄUMSAUSGABE" : "SONDERAUSGABE"}</span><div class="mb-package" aria-hidden="true"><i class="mb-package-lid"></i><i class="mb-package-body"></i><i class="mb-package-bow"></i><b>WRC</b></div><h3>${b.jubilee ? "WRC GOLD-EDITION – JUBILÄUMSSET" : "WRC ORIGINAL – GEBURTSTAGSSET"}</h3><ul><li>🌭 1× Original WRC-Leistungswurst</li><li>👑 1× ${b.jubilee ? "Jubiläumskrone" : "Ehrenkrone"} „${b.age} & noch punktfähig“</li><li>🫘 1× handsignierte Bertha-Sammelbohne</li>${b.jubilee ? "<li>🏅 1× Wurstrand-Verdienstorden am Bande</li>" : ""}</ul><p>Warenwert: ${b.jubilee ? "149,99" : "49,99"} Wurstmark<br><strong>Geburtstagspreis: 0 Punkte</strong></p><div id="memberBirthdayOrder" role="status"></div></article>`; button = "🎁 Geschenk anfordern"; }
    if (step === 5) { title = `Okay ${name}. Eine Sache noch. ❤️`; content = `<div class="mb-envelope" aria-hidden="true"><i></i><b>WRC</b></div><p class="mb-lead">Jetzt wird es ruhig.</p><p>${letter?"Post von deinen Jungs.":"Ein Geburtstagsgruß vom WRC."}</p>`; button = letter?"💌 Brief öffnen":"Geburtstagsgruß öffnen"; }
    if (step === 6) { title = letter ? `Für ${name}.` : `Alles Gute zum ${b.age}., ${name}!`; content = letter ? `<article class="mb-letter">${letter.paragraphs.map(p => `<p>${esc(p)}</p>`).join("")}</article>` : '<article class="mb-letter mb-greeting-paper"><p class="mb-lead">Schön, dass du zu dieser Runde gehörst.</p><p>Auf viele weitere gemeinsame WRC-Momente. Heute darfst du einfach feiern.</p><p>Wursti & Bertha 🌭🫘</p></article>'; button = "Show schließen"; }
    const gala=b.jubilee&&typeof WRCJubileeGala!=="undefined"&&WRCJubileeGala.isGala(b);
    if(gala){({title,content,button}=WRCJubileeGala.upgrade({b,step,portrait,ordinary:{title,content,button},formatDate:stamp,today:D.today()}));}
    dialog.classList.toggle("mb-calm", step >= 5);if(dialog.dataset){dialog.dataset.chapter=String(step);if(gala)dialog.dataset.galaTheme=WRCJubileeGala.theme(b);else delete dialog.dataset.galaTheme;}
    dialog.innerHTML = `<div class="mb-dialog-bar"><span>WRC · ${b.year} · ${step < 5 ? gala ? "DIE JUBILÄUMSGALA" : "DIE ZEREMONIE" : "PERSÖNLICH"}</span><button type="button" class="mb-close" aria-label="Show für später schließen">×</button></div><div class="mb-scene">${step<5&&!gala?art:""}<div class="mb-chapter" aria-label="Kapitel ${step+1} von 7">${Array.from({length:7},(_,i)=>`<i class="${i<=step?"is-lit":""}" aria-hidden="true"></i>`).join("")}</div><h2 id="memberBirthdayTitle" tabindex="-1">${title}</h2>${content}<button type="button" class="mb-button mb-next">${button}</button></div>`;
    dialog.querySelector(".mb-close").addEventListener("click", closeShow);
    dialog.querySelector(".mb-next").addEventListener("click", next);
    dialog.scrollTop = 0; dialog.querySelector("h2").focus();
  }
  async function finalStage() {
    if (!ownsShow()) return;
    step = 6; drawStep();if(active?.jubilee)confetti();
    // The complete letter (or neutral ending) is visible before persisting completion.
    await D.markSeen(active);
  }
  async function next() {
    if (!ownsShow()) { closeShow(); return; }
    if (step === 6) { closeShow(); return; }
    if (step === 5) { await finalStage(); return; }
    if (step === 4) { orderGift(); return; }
    step++; drawStep(); if (step === 1 || step === 3) confetti();
  }
  function orderGift() {
    const button = dialog.querySelector(".mb-next"); button.disabled = true;
    const status = dialog.querySelector("#memberBirthdayOrder");
    status.classList.add("mb-order-running");
    const lines = ["Bestellung wird geprüft …", "Fanshop-Lagerbestand wird kontrolliert …", "Bertha wird konsultiert …"];
    let index = 0;
    function tick() {
      if (!ownsShow()) return;
      if (index < lines.length) { status.textContent = lines[index++]; orderTimer = setTimeout(tick, 850); return; }
      status.classList.remove("mb-order-running");status.classList.add("mb-order-result");
      status.innerHTML = '<h3>❌ ANTRAG ABGELEHNT</h3><p>Der WRC-Fanshop weist darauf hin, dass es ihn nicht gibt.</p><p><strong>Du bekommst selbstverständlich nichts.</strong></p><small>Aber der Gedanke zählt.</small>';
      button.disabled = false; button.textContent = "Eine Sache noch …";
      button.removeEventListener("click", next); button.addEventListener("click", prepareLetter, { once: true });
    }
    tick();
  }
  async function prepareLetter() {
    if (!ownsShow()) return;
    const b = active; const path = letters[`${b.person}:${b.year}`]; const token = ++attempt;
    const button = dialog.querySelector(".mb-next"); button.disabled = true;
    if (!path) { step=5;drawStep();return; }
    try {
      const response = await fetch(path, { cache: "no-cache" });
      if (!response.ok) throw new Error("Brief nicht erreichbar");
      const data = await response.json();
      if (!Array.isArray(data.paragraphs) || !data.paragraphs.length) throw new Error("Brief unvollständig");
      if (token !== attempt || !ownsShow()) return;
      letter = data; step = 5; drawStep();
    } catch {
      if (token !== attempt || !ownsShow()) return;
      button.disabled = false; button.textContent = "Brief erneut laden";
      button.addEventListener("click", prepareLetter, { once: true });
      dialog.querySelector("#memberBirthdayOrder").textContent = "Dein Brief konnte noch nicht geladen werden. Die Show bleibt für dich gespeichert und nachholbar.";
    }
  }
  function maybeOpen() {
    if (!loaded || !showReady || showing || document.hidden) return;
    const b = D.unseen(player());
    if (b && !paused.has(`${b.person}:${b.year}`)) openShow(b);
  }
  async function onEntriesLoaded() {
    loaded = true; render();
    await Promise.all([D.loadSeen(), loadDarts(), loadLifetime()]);
    showReady = true; render(); maybeOpen();
  }
  async function refresh() {
    if (document.hidden) return;
    if (active && active.person !== player()) closeShow();
    const now = D.today();
    if (now !== lastDate) { lastDate = now; paused.clear(); }
    render();
    if (loaded) { await G.load(); await D.loadSeen(); if(D.celebrating()||D.unseen(player())) await loadDarts(); renderAll(); render(); maybeOpen(); }
  }
  document.addEventListener("DOMContentLoaded", () => {
    render();
    document.getElementById("person")?.addEventListener("change", event => {
      if (D.preview) previewPlayer = event.target.value;
      if (active && active.person !== player()) closeShow();
      render(); maybeOpen();
    });
    window.addEventListener("storage", event => { if (event.key === "wrcPostLastPlayer") { if (active && active.person !== player()) closeShow(); render(); maybeOpen(); } });
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("wrc:dart-game-saved",()=>{if(loaded)loadDarts();});
    // Re-evaluate the calendar even in a tab left open overnight; no manual reset.
    setInterval(() => { if (D.today() !== lastDate) refresh(); }, 1000);
    setInterval(() => { if (D.celebrating()) refresh(); }, 60000);
  });
  window.WRCMemberBirthdays = Object.freeze({ onEntriesLoaded, render, badge });
})();

