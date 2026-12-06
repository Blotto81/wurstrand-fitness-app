(function () {
  "use strict";
  const C = WRCHolidayCalendar;
  const preview = C.preview || WRCBirthdayData.preview;
  const key = preview ? "wrcHolidayPreview_v1" : "wrcHolidayReceipts_v1";
  const read = () => { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } };
  const persist = () => { try { localStorage.setItem(key, JSON.stringify(rows)); } catch { /* Database receipt is authoritative. */ } };
  function today() { return C.previewDate || (WRCBirthdayData.preview ? WRCBirthdayData.today() : C.berlinDate()); }
  function clean(data) {
    const unique = new Map();
    (Array.isArray(data) ? data : []).forEach(r => {
      if (!r || typeof r !== "object") return;
      const event = C.resolve(r.event_date);
      if (!C.members.includes(r.player) || !event || event.type !== r.event_type || event.year !== r.event_year) return;
      const modern = r.event_type === "halloween" && r.halloween_version === 2;
      const shoe = r.event_type === "nikolaus" && r.nikolaus_version === 2;
      if (shoe && (r.event_year < 2026 || ![0, 1].includes(r.choice) || r.result !== null)) return;
      if (r.event_type === "nikolaus" && !shoe && (r.choice != null || r.result != null || ![undefined, 1].includes(r.nikolaus_version))) return;
      if (r.points !== (["easter", "christmas"].includes(r.event_type) ? 5 : shoe ? (r.choice === 0 ? -1 : 1) : modern && r.result === 2 ? 1 : 0)) return;
      if (modern && (!Number.isInteger(r.choice) || r.choice < 0 || r.choice > 3 || ![1,2,3].includes(r.result))) return;
      if (r.event_type === "halloween" && !modern && (!Number.isInteger(r.result) || r.result < 0 || r.result > 5 || ![0, 1].includes(r.choice) || Math.floor(r.result / 3) !== r.choice)) return;
      unique.set(`${r.event_type}:${r.event_year}:${r.player}`, r);
    });
    return [...unique.values()];
  }
  let rows = clean(read()), ready = preview, loading = null;
  function receipt(type, player, year) { return rows.find(r => r.event_type === type && r.player === player && r.event_year === year) || null; }
  function matching(scope = {}) {
    const legacy = rows.filter(r => r.points && (!scope.person || r.player === scope.person) && (!scope.key || r.event_date.startsWith(scope.key)) && (!scope.date || r.event_date === scope.date) && (!scope.from || r.event_date >= scope.from) && (!scope.through || r.event_date <= scope.through))
      .map(r => ({ recipient: r.player, gift_date: r.event_date, points: r.points, event_type: r.event_type, label: r.event_type === "easter" ? "WRC-Osterei gefunden" : r.event_type === "halloween" ? "Legendäre Halloween-Goldwurst" : r.event_type === "nikolaus" ? (r.nikolaus_version === 2 ? "Nikolausschuh · " + C.nikolausChoices(r.event_year)[r.choice].label : "Nikolausschuh") : "Weihnachtsgeschenk von Wursti" }));
    return [...legacy, ...(typeof WRCSpringData === "undefined" ? [] : WRCSpringData.matching(scope))];
  }
  async function load() {
    if (preview) { rows = clean(read()); ready = true; return true; }
    if (loading) return loading;
    loading = (async () => {
      try {
        const all = [];
        for (let offset = 0; ; offset += 1000) {
          const { data, error } = await supabaseClient.from("wrc_holiday_events").select("*").order("event_year").order("event_type").order("player").range(offset, offset + 999);
          if (error) throw error;
          all.push(...data); if (data.length < 1000) break;
        }
        rows = clean(all); ready = true; persist(); return true;
      } catch (error) { ready = false; console.warn("Feiertagsbelege konnten nicht synchronisiert werden.", error.message); return false; }
      finally { loading = null; }
    })();
    return loading;
  }
  async function claim(type, player, options = {}) {
    const event = C.resolve(today());
    if (!event || event.type !== type || !C.members.includes(player)) throw new Error("Dieser Feiertagsmoment ist jetzt nicht verfügbar.");
    if (type === "carnival" || (type === "easter" && event.year >= 2027)) throw new Error("Bitte das aktuelle Frühlingsereignis verwenden.");
    if (type === "easter" && C.eggOwner(event.year, options.slot) !== player) throw new Error("Dieses Ei gehört einem anderen Wurstrandler.");
    if (type === "halloween") throw new Error("Bitte das Halloween-Labyrinth verwenden.");
    if (!ready) throw new Error("Noch keine Verbindung bestätigt. Bitte erneut laden.");
    if (preview) rows = clean(read());
    const existing = receipt(type, player, event.year);
    if (existing) return existing;
    if (type === "nikolaus" && (event.year < 2026 || ![0, 1].includes(options.choice))) throw new Error("Bitte eine der beiden Nikolaus-Überraschungen auswählen.");
    let saved;
    if (preview) {
      saved = { event_type: type, event_year: event.year, player, event_date: event.date, points: ["easter", "christmas"].includes(type) ? 5 : 0, choice: null, result: null };
      if (type === "nikolaus") { const outcome = event.year >= 2027 ? (options.choice + Math.floor(Math.random()*2)) % 2 : options.choice; Object.assign(saved, { choice: outcome, points: outcome === 0 ? -1 : 1, nikolaus_version: 2 }); }
    } else {
      const { data, error } = await supabaseClient.rpc("claim_wrc_holiday", { p_event: type, p_player: player, p_choice: options.choice ?? null, p_egg_slot: options.slot ?? null });
      if (error) { await load(); throw new Error("Nicht bestätigt. Bitte Verbindung prüfen und erneut versuchen. Bereits gespeicherte Geschenke gehen nicht verloren."); }
      saved = Array.isArray(data) ? data[0] : data;
      if (clean([saved]).length !== 1) throw new Error("Ungültiger Feiertagsbeleg. Bitte erneut laden.");
    }
    rows = clean([...rows, saved]); persist(); return saved;
  }
  function yearStats(entries, year, player = null, through = today(), historical = {}, birthdayGifts = WRCBirthdayGifts.matching) {
    const own = entries.filter(e => (!player || e.person === player) && C.members.includes(e.person) && (e.date || "").startsWith(`${year}-`) && e.date <= through);
    const h = year === 2026 && through >= "2026-04-30" ? historical : {};
    const points = own.reduce((sum, e) => sum + calcPoints(e).total, h.points || 0);
    const scope = { person: player, key: `${year}-`, through };
    const bonus = [...birthdayGifts(scope), ...matching(scope)].reduce((sum, g) => sum + g.points, 0);
    return { available: own.length > 0 || Object.keys(h).length > 0, points: points + bonus, bonus,
      steps: own.reduce((sum, e) => sum + (+e.steps || 0), h.steps || 0), bike: own.reduce((sum, e) => sum + (+e.bike || 0), h.bike || 0),
      days: new Set(own.map(e => e.date)).size, first: own.map(e => e.date).sort()[0] || null, historical: Object.keys(h).length > 0 };
  }
  window.WRCHolidayData = Object.freeze({ today, preview, load, claim, matching, receipt, yearStats, get ready() { return ready; } });
  // Read-only aggregation boundary. Existing birthday storage/behaviour stays intact.
  window.WRCBonusPoints = Object.freeze({
    points: scope => WRCBirthdayGifts.points(scope) + matching(scope).reduce((sum, row) => sum + row.points, 0),
    matching: scope => [...WRCBirthdayGifts.matching(scope), ...matching(scope)],
    load: () => Promise.all([WRCBirthdayGifts.load(), load(), ...(typeof WRCSpringData === "undefined" ? [] : [WRCSpringData.load()])])
  });
})();
