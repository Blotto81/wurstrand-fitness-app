(() => {
  const PLAYERS = ["Thorsten", "Basti", "Marian", "Fabi"];
  const COLORS = {
    Thorsten: "#38bdf8",
    Basti: "#22c55e",
    Marian: "#f97316",
    Fabi: "#a78bfa"
  };
  const BOARD_ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  let selectedPlayers = null; // null means all players
  let selectedPeriod = "all";
  let sessionPeriod = "all";
  let activeView = "scoring";
  let lastRenderedView = null;
  let loadPromise = null;
  let dataReady = false;
  let loadFailed = false;
  let averageWindow = "all";
  let averageView = "trend";
  let openingCount = 9;
  let cachedThrows = [];
  let cachedGames = [];
  let fitnessSessions = [];
  let checkoutGapMode = "501";
  let checkoutGaps = [];
  let checkoutFinishes = [];
  let lowestRounds = [];

  const escapeHtml = value => String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

  async function fetchAll(table, columns, orderColumn) {
    const pageSize = 1000;
    const rows = [];
    for (let from = 0; ; from += pageSize) {
      let query = supabaseClient.from(table).select(columns).range(from, from + pageSize - 1);
      if (orderColumn) query = query.order(orderColumn, { ascending: false });
      const { data, error } = await query;
      if (error) throw error;
      rows.push(...(data || []));
      if (!data || data.length < pageSize) return rows;
    }
  }

  function fieldLabel(dart) {
    if (dart.is_miss || Number(dart.base_value) === 0) return "Miss";
    if (Number(dart.base_value) === 25) return Number(dart.multiplier) === 2 ? "Bull" : "25";
    return `${Number(dart.multiplier) === 3 ? "T" : Number(dart.multiplier) === 2 ? "D" : ""}${dart.base_value}`;
  }

  const achievementFieldLabel=d=>Number(d.base_value)===25&&Number(d.multiplier)===2?"Doppelbull":fieldLabel(d);
  function mostCommon(values) {
    if (!values.length) return null;
    const counts = new Map();
    values.forEach(value => counts.set(value, (counts.get(value) || 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), "de"))[0];
  }

  function filteredThrows() {
    let rows = cachedThrows;
    if (selectedPlayers !== null) rows = rows.filter(dart => selectedPlayers.has(dart.player));
    const gameDates = new Map(cachedGames.map(game => [String(game.id), game.game_date]));
    if (selectedPeriod === "month") {
      const now = new Date();
      rows = rows.filter(dart => {
        const date = new Date(`${gameDates.get(String(dart.game_id)) || ""}T12:00:00`);
        return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
      });
    }
    if (selectedPeriod === "last") {
      const latest = cachedGames.find(game => cachedThrows.some(dart => String(dart.game_id) === String(game.id)));
      rows = latest ? rows.filter(dart => String(dart.game_id) === String(latest.id)) : [];
    }
    return rows;
  }

  function threeDartTotals(rows) {
    const turns = new Map();
    rows.forEach(dart => {
      const key = `${dart.game_id}:${dart.player}:${dart.turn_number}`;
      const turn = turns.get(key) || [];
      turn.push(dart);
      turns.set(key, turn);
    });
    return [...turns.values()]
      .filter(turn => turn.length === 3)
      .map(turn => turn.reduce((sum, dart) => sum + Number(dart.scored_value), 0));
  }

  function polar(radius, angle) {
    const radians = (angle - 90) * Math.PI / 180;
    return { x: 200 + radius * Math.cos(radians), y: 200 + radius * Math.sin(radians) };
  }

  function ringSlice(innerRadius, outerRadius, startAngle, endAngle) {
    const a = polar(outerRadius, startAngle);
    const b = polar(outerRadius, endAngle);
    const c = polar(innerRadius, endAngle);
    const d = polar(innerRadius, startAngle);
    return `M ${a.x} ${a.y} A ${outerRadius} ${outerRadius} 0 0 1 ${b.x} ${b.y} L ${c.x} ${c.y} A ${innerRadius} ${innerRadius} 0 0 0 ${d.x} ${d.y} Z`;
  }

  function dartboard(rows) {
    const hits = rows.filter(dart => !dart.is_miss && Number(dart.base_value) > 0);
    const counts = new Map();
    hits.forEach(dart => {
      const key = `${dart.player}:${dart.base_value}:${dart.multiplier}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    const missCounts = new Map();
    rows.filter(dart => fieldLabel(dart) === "Miss").forEach(dart => {
      missCounts.set(dart.player, (missCounts.get(dart.player) || 0) + 1);
    });
    const maxCount = Math.max(1, ...counts.values(), ...missCounts.values());
    const bubbleRadius = count => 4 + 10 * Math.sqrt(count / maxCount);
    const totalMisses = [...missCounts.values()].reduce((sum, count) => sum + count, 0);
    const missBubbles = [...missCounts.entries()].sort(([a], [b]) => a.localeCompare(b, "de")).map(([player, count]) => {
      const detail = escapeHtml(`${player}: Fehlwurf · ${count}×`);
      return `<button type="button" class="dart-miss-marker" data-detail="${detail}" aria-label="${detail}">
        <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="${bubbleRadius(count)}" fill="${COLORS[player] || "#facc15"}" fill-opacity=".72" stroke="#fff" stroke-width="1.6"/></svg>
        <span>${escapeHtml(player)}</span><strong>${count}×</strong>
      </button>`;
    }).join("");
    const wedges = BOARD_ORDER.map((number, index) => {
      const start = index * 18 - 9;
      const end = start + 18;
      const dark = index % 2 === 0;
      const label = polar(190, index * 18);
      return `<path d="${ringSlice(42, 176, start, end)}" fill="${dark ? "#172033" : "#e2e8f0"}" stroke="#475569" stroke-width="1"/>
        <text x="${label.x}" y="${label.y}" text-anchor="middle" dominant-baseline="middle">${number}</text>`;
    }).join("");
    const bubbles = [...counts.entries()].map(([key, count]) => {
      const [player, baseText, multiplierText] = key.split(":");
      const base = Number(baseText);
      const multiplier = Number(multiplierText);
      let point;
      if (base === 25) point = polar(multiplier === 2 ? 0 : 20, 0);
      else {
        const angle = BOARD_ORDER.indexOf(base) * 18;
        point = polar(multiplier === 2 ? 164 : multiplier === 3 ? 102 : 135, angle);
      }
      const playerIndex = Math.max(0, PLAYERS.indexOf(player));
      const offset = polar(6, playerIndex * 90);
      const x = point.x + offset.x - 200;
      const y = point.y + offset.y - 200;
      const radius = bubbleRadius(count);
      const dart = { base_value: base, multiplier, is_miss: false };
      return `<circle class="dart-hit-bubble" cx="${x}" cy="${y}" r="${radius}" fill="${COLORS[player] || "#facc15"}" fill-opacity=".72" stroke="#fff" stroke-width="1.6" tabindex="0" role="button" data-detail="${escapeHtml(`${player}: ${fieldLabel(dart)} · ${count}×`)}"><title>${escapeHtml(`${player}: ${fieldLabel(dart)} · ${count} Treffer`)}</title></circle>`;
    }).join("");
    return `<svg class="dart-hit-board" viewBox="0 0 400 400" role="img" aria-label="Trefferverteilung auf der Dartscheibe">
      <circle cx="200" cy="200" r="199" fill="#0b1220"/>
      ${wedges}
      <circle cx="200" cy="200" r="176" fill="none" stroke="#ef4444" stroke-width="14" opacity=".62"/>
      <circle cx="200" cy="200" r="102" fill="none" stroke="#22c55e" stroke-width="13" opacity=".62"/>
      <circle cx="200" cy="200" r="27" fill="#16a34a" stroke="#e2e8f0" stroke-width="2"/>
      <circle cx="200" cy="200" r="11" fill="#dc2626" stroke="#e2e8f0" stroke-width="2"/>
      ${bubbles}
    </svg><section class="dart-miss-zone" aria-label="Fehlwürfe neben der Dartscheibe">
      <div class="dart-miss-heading"><strong>Fehlwürfe (Miss) · 0 Punkte</strong><span>${totalMisses}×</span></div>
      ${missBubbles ? `<div class="dart-miss-grid">${missBubbles}</div>` : '<p class="dart-miss-empty">Keine Fehlwürfe in dieser Auswahl.</p>'}
    </section>`;
  }

  function averageSeries(player, throws = cachedThrows, games = cachedGames) {
    const gameById = new Map(games.map(game => [String(game.id), game]));
    const grouped = new Map();
    throws.forEach(dart => {
      if (player !== "all" && dart.player !== player) return;
      const id = String(dart.game_id);
      if (!gameById.has(id)) return;
      if (!/^WRC Caller (301|501)$/i.test(String(gameById.get(id).mode || ""))) return;
      const key = player === "all" ? id + ":" + dart.player : id;
      const group = grouped.get(key) || { game: gameById.get(id), player: dart.player, darts: [] };
      group.darts.push(dart);
      grouped.set(key, group);
    });
    return [...grouped.values()].map(group => {
      const turns = new Map();
      group.darts.forEach(dart => {
        const key = String(dart.turn_number);
        const turn = turns.get(key) || [];
        turn.push(dart);
        turns.set(key, turn);
      });
      const scored = [...turns.values()].reduce((total, turn) =>
        total + (turn.some(d => d.is_bust) ? 0 : turn.reduce((sum, d) => sum + Number(d.scored_value || 0), 0)), 0);
      return { ...group, average: group.darts.length ? scored * 3 / group.darts.length : 0,
        date: String(group.game.game_date || group.game.created_at || "").slice(0, 10) };
    }).sort((a,b) => a.date.localeCompare(b.date) || String(a.game.created_at || "").localeCompare(String(b.game.created_at || "")));
  }

  function openingMetrics(games, count){
    let starts=0, openingPoints=0, totalPoints=0, totalDarts=0;
    for(const g of games){
      const darts=g.darts.slice().sort((a,b)=>Number(a.turn_number)-Number(b.turn_number)||Number(a.dart_position)-Number(b.dart_position));
      if(darts.length<count)continue;
      const busted=new Set(darts.filter(d=>d.is_bust).map(d=>Number(d.turn_number)));
      const points=rows=>rows.reduce((n,d)=>n+(busted.has(Number(d.turn_number))?0:Number(d.scored_value||0)),0);
      starts++;openingPoints+=points(darts.slice(0,count));totalPoints+=points(darts);totalDarts+=darts.length;
    }
    return {starts,opening:starts?openingPoints*3/(starts*count):null,overall:totalDarts?totalPoints*3/totalDarts:null};
  }

  // Reuse the same scoring for the chart, the opening analysis and the player cards.
  const isOpeningGame = g => /^WRC Caller (301|501)$/i.test(String(g.game.mode || ""));
  const formatAverage = n => n === null ? "–" : n.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  function averageSummary(games) {
    const totalDarts = games.reduce((sum,g) => sum + g.darts.length, 0);
    const totalPoints = games.reduce((sum,g) => sum + g.average * g.darts.length / 3, 0);
    const eligible = games.filter(isOpeningGame);
    return {
      totalDarts,
      average: totalDarts ? totalPoints * 3 / totalDarts : null,
      first9: openingMetrics(eligible, 9),
      first12: openingMetrics(eligible, 12)
    };
  }

  function renderOpeningAverages(summary) {
    if (!summary) return "";
    const tile = (n, metric) => `<span class="dart-opening-cell" title="3-Dart-Average der ersten ${n} tatsächlich geworfenen Darts · ${metric.starts} Spieler-Partien"><small>First ${n} Avg.</small><b>${formatAverage(metric.opening)}</b></span>`;
    return `<div class="dart-opening-strip" aria-label="Start-Average, 301/501">${tile(9,summary.first9)}${tile(12,summary.first12)}</div>`;
  }

  // V1 is also the immutable evaluation contract for Wrapped source v5.
  const summarizePlayerV1 = (player, throws, games) => averageSummary(averageSeries(player, throws, games));
  window.WRCDartAverage = Object.freeze({
    summarizePlayer: summarizePlayerV1, summarizePlayerV1,
    renderOpeningAverages, wrappedHighlights,
    formatAverage
  });

  function completeVisits(games){
    const visits=[];
    for(const g of games){
      const turns=new Map();
      for(const d of g.darts){const k=Number(d.turn_number);if(!turns.has(k))turns.set(k,[]);turns.get(k).push(d);}
      for(const [turn,darts] of turns){
        if(darts.length!==3||new Set(darts.map(d=>Number(d.dart_position))).size!==3||![1,2,3].every(p=>darts.some(d=>Number(d.dart_position)===p)))continue;
        const values=darts.slice().sort((a,b)=>a.dart_position-b.dart_position).map(d=>Number(d.scored_value));
        if(!values.every(v=>Number.isInteger(v)&&v>=0&&v<=60))continue;
        const bust=darts.some(d=>d.is_bust),score=bust?0:values.reduce((n,v)=>n+v,0);
        visits.push({score,values,bust,date:g.date,gameId:String(g.game.id),turn,player:g.player});
      }
    }
    return visits;
  }
  function wrappedHighlights(player,throws,games){
    const visits=completeVisits(averageSeries(player,throws,games));
    const valid=visits.filter(v=>!v.bust&&v.score>0).sort((a,b)=>b.score-a.score||a.date.localeCompare(b.date)||a.gameId.localeCompare(b.gameId)||a.turn-b.turn);
    return {best:valid[0]||null,count:visits.length,count75:valid.filter(v=>v.score>=75).length,count100:valid.filter(v=>v.score>=100).length};
  }
  function visitDistribution(games){
    const values=completeVisits(games).map(v=>v.score);
    const bins=[0,0,0,0,0,0];
    for(const v of values)bins[v===0?0:v<25?1:v<50?2:v<75?3:v<100?4:5]++;
    values.sort((a,b)=>a-b);
    const quantile=q=>values.length?values[Math.floor((values.length-1)*q)]:null;
    return {bins,count:values.length,low:quantile(.25),high:quantile(.75)};
  }

  function scoringView(series,view,count){
    const eligible=series.map(s=>({player:s.player,games:s.games.filter(isOpeningGame)}));
    const fmt=n=>n===null?"–":n.toLocaleString("de-DE",{minimumFractionDigits:1,maximumFractionDigits:1});
    const shell="padding:10px;border:1px solid rgba(148,163,184,.22);border-radius:11px;background:rgba(100,116,139,.10);min-width:0";
    if(view==="opening"){
      const rows=eligible.map(s=>({player:s.player,...openingMetrics(s.games,count)}));
      const max=Math.max(10,Math.ceil(Math.max(0,...rows.flatMap(r=>[r.opening??0,r.overall??0]))/10)*10);
      const bar=(label,n,color)=>`<div style="display:grid;grid-template-columns:58px minmax(0,1fr) 43px;align-items:center;gap:6px;margin:6px 0"><small>${label}</small><div style="height:9px;background:rgba(148,163,184,.17);border-radius:6px;overflow:hidden"><div style="height:100%;width:${n===null?0:n/max*100}%;background:${color};border-radius:6px"></div></div><b style="font-size:13px;text-align:right">${fmt(n)}</b></div>`;
      return `<h4 style="margin:10px 0 4px">🎯 Wie stark ist dein Spielstart?</h4><div class="dart-average-controls" aria-label="Start-Average Pfeile">${[9,12].map(n=>`<button type="button" data-opening-count="${n}" class="${count===n?"selected":""}" aria-pressed="${count===n}">Erste ${n} Darts</button>`).join("")}</div><div style="display:grid;gap:8px">${rows.map(r=>`<div style="${shell}"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><b style="color:${COLORS[r.player]||"#facc15"}">${escapeHtml(r.player)}</b><small>${r.starts} Partien</small></div>${r.starts?bar("Start",r.opening,COLORS[r.player]||"#facc15")+bar("Gesamt",r.overall,"#94a3b8"):"<small>Noch keine Partie mit genügend Pfeilen.</small>"}</div>`).join("")}</div><p class="dart-average-trend">Start = 3-Dart-Average der ersten ${count} tatsächlich geworfenen Pfeile je Partie. Gesamt = Average derselben Partien. 301/501, nur Partien mit mindestens ${count} Darts; überworfene Aufnahmen zählen 0.</p>`;
    }
    const labels=["0","1–24","25–49","50–74","75–99","100+"],colors=["#64748b","#9a8b7c","#c5a45f","#76a5b8","#5bb6a0","#398e69"];
    const rows=eligible.map(s=>({player:s.player,...visitDistribution(s.games)}));
    const legend=labels.map((l,i)=>`<span style="display:inline-flex;align-items:center;gap:4px;font-size:12px"><i style="background:${colors[i]};width:10px;height:10px;border-radius:2px;display:inline-block"></i>${l}</span>`).join("");
    return `<h4 style="margin:10px 0 5px">📊 Wie konstant sind deine Aufnahmen?</h4><small>Punkte pro 3-Dart-Aufnahme</small><div style="display:flex;flex-wrap:wrap;gap:6px 10px;margin:10px 0">${legend}</div><div style="display:grid;gap:8px">${rows.map(r=>`<div style="${shell}"><div style="display:flex;justify-content:space-between;gap:8px"><b style="color:${COLORS[r.player]||"#facc15"}">${escapeHtml(r.player)}</b><small>${r.count} Aufnahmen</small></div>${r.count?`<div role="img" aria-label="${escapeHtml(labels.map((l,i)=>l+" Punkte: "+r.bins[i]+" Aufnahmen").join("; "))}" style="display:flex;height:23px;border-radius:6px;overflow:hidden;margin:8px 0">${r.bins.map((n,i)=>n?`<div title="${labels[i]}: ${n} Aufnahmen (${Math.round(n/r.count*100)}%)" style="width:${n/r.count*100}%;background:${colors[i]};display:flex;align-items:center;justify-content:center;min-width:0;color:#101827;font-size:10px;font-weight:800">${n/r.count>=.17?Math.round(n/r.count*100)+"%":""}</div>`:"").join("")}</div><small>Mittlere 50 %: <b>${r.low}–${r.high} Punkte</b></small><details style="margin-top:5px"><summary style="cursor:pointer;font-size:12px">Genaue Anzahl</summary><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin-top:5px">${labels.map((l,i)=>`<small>${l}: <b>${r.bins[i]}</b></small>`).join("")}</div></details>`:"<small>Noch keine vollständigen 3-Dart-Aufnahmen.</small>"}</div>`).join("")}</div><p class="dart-average-trend">Jeder Balken entspricht 100 % der Aufnahmen. Je enger die mittleren 50 % beieinanderliegen, desto gleichmäßiger die typische Punktzahl. Nur volle 3-Dart-Aufnahmen in 301/501; Bust mit drei Darts = 0 Punkte.</p>`;
  }

  function averageChart() {
    const available = [...new Set(cachedThrows.map(d => d.player))];
    const players = selectedPlayers === null ? available : available.filter(player => selectedPlayers.has(player));
    const raw = players.map(player => ({ player, games: averageSeries(player) })).filter(s => s.games.length);
    if (!raw.length) return '<div class="dart-throw-empty">Noch keine Caller-Wurfdaten für die Average-Analyse.</div>';
    const allGames = raw.flatMap(s => s.games);
    const summary = averageSummary(allGames);
    const { totalDarts, average: lifetime } = summary;
    const format = formatAverage;
    const lifetimeCard = '<div class="dart-average-lifetime"><span>All-Time-3-Dart-Average</span><strong>'+format(lifetime)+'</strong>'+renderOpeningAverages(summary)+'<small>'+allGames.length+' Spieler-Partien · '+totalDarts.toLocaleString("de-DE")+' Darts · Caller 301/501</small></div>';
    const controls = '<div class="dart-control-label">Zeitraum der Analyse · Partien je Spieler</div><div class="dart-average-controls dart-average-window" aria-label="Average-Zeitraum">' +
      [["10","Letzte 10"],["25","25"],["50","50"],["all","Alle"]].map(([v,label]) =>
      '<button type="button" data-average-window="'+v+'" aria-pressed="'+(averageWindow===v)+'" class="'+(averageWindow===v?"selected":"")+'">'+label+'</button>').join("") +
      '</div><div class="dart-control-label">Auswertung</div><div class="dart-average-controls dart-average-views" aria-label="Average-Darstellung">' +
      [["trend","Verlauf"],["months","Monate"],["distribution","Verteilung"],["opening","Start-Average"],["visits","Konstanz"]].map(([v,label]) =>
      '<button type="button" data-average-view="'+v+'" aria-pressed="'+(averageView===v)+'" class="'+(averageView===v?"selected":"")+'">'+label+'</button>').join("") + '</div>';
    const series = raw.map(s => ({ ...s, games: averageWindow === "all" ? s.games : s.games.slice(-Number(averageWindow)) }));
    if (averageView === "opening" || averageView === "visits") return '<section class="dart-average-panel"><h3>📈 Average & Langzeitentwicklung</h3>'+lifetimeCard+controls+scoringView(series,averageView,openingCount)+'</section>';
    const items = series.flatMap(s => s.games.map((g,i) => ({...g, player:s.player, index:i})));
    const monthKey = date => /^\d{4}-\d{2}/.test(date) ? date.slice(0,7) : "Unbekannt";
    const group = (list,keyFn) => {
      const map = new Map();
      list.forEach(item => { const key=keyFn(item); const group=map.get(key)||[]; group.push(item); map.set(key,group); });
      return [...map.entries()].sort((a,b)=>a[0].localeCompare(b[0]));
    };
    const weighted = list => {
      const darts=list.reduce((sum,g)=>sum+g.darts.length,0);
      return darts ? list.reduce((sum,g)=>sum+g.average*g.darts.length,0)/darts : 0;
    };
    let datasets;
    if (averageView === "months") {
      datasets = series.map(s => ({ player:s.player, values:group(s.games,g=>monthKey(g.date)).map(([label,games])=>({label,value:weighted(games),count:games.length})) }));
    } else if (averageView === "distribution") {
      const bounds = [0,20,30,40,50,60,Infinity];
      const labels = ["<20","20–29","30–39","40–49","50–59","60+"];
      datasets = series.map(s => ({player:s.player,values:labels.map((label,i)=>({label,value:s.games.filter(g=>g.average>=bounds[i] && g.average<bounds[i+1]).length}))}));
    } else {
      datasets = series.map(s => {
        const games=s.games;
        const values = games.map((g,i)=>({label:String(i+1),value:g.average}));
        // For all-time history, summarize consecutive matches into at most 24 chronological groups.
        const bucket = averageWindow === "all" && values.length > 24 ? Math.ceil(values.length/24) : 1;
        return {player:s.player,values:bucket===1 ? values : Array.from({length:Math.ceil(games.length/bucket)},(_,i)=>{
          const subset=games.slice(i*bucket,(i+1)*bucket);
          return {label:String(i*bucket+1)+"–"+String(Math.min((i+1)*bucket,games.length)),value:weighted(subset)};
        })};
      });
    }
    const labels = [...new Set(datasets.flatMap(s=>s.values.map(v=>v.label)))];
    const max = Math.max(1,...datasets.flatMap(s=>s.values.map(v=>v.value)));
    const ceiling = averageView==="distribution" ? Math.ceil(max) : Math.ceil(max/10)*10;
    const W=640,H=300,L=52,R=16,T=24,B=49;
    const x=i=>L+(labels.length === 1 ? 0.5 : i/Math.max(1,labels.length-1))*(W-L-R);
    const y=v=>T+(ceiling-v)/ceiling*(H-T-B);
    const grid=[0,.25,.5,.75,1].map(f=>'<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y(ceiling*f)+'" y2="'+y(ceiling*f)+'" stroke="#64748b" stroke-opacity=".3"/><text x="'+(L-8)+'" y="'+(y(ceiling*f)+5)+'" text-anchor="end" fill="#cbd5e1" font-size="15">'+format(ceiling*f)+'</text>').join("");
    const plot=datasets.map(s=>{
      const color=COLORS[s.player]||"#facc15";
      const pts=s.values.map(v=>({x:x(labels.indexOf(v.label)),y:y(v.value),v}));
      const line=pts.map((p,i)=>(i?"L":"M")+p.x.toFixed(1)+","+p.y.toFixed(1)).join(" ");
      const marks=pts.map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="5" fill="'+color+'" stroke="#0f172a" stroke-width="2"><title>'+escapeHtml(s.player)+" · "+escapeHtml(p.v.label)+" · "+format(p.v.value)+'</title></circle>').join("");
      let trend = "";
      if (averageView === "trend" && s.values.length >= 3) {
        const moving = s.values.map((point,i) => {
          if (i < 2) return null;
          const window = s.values.slice(Math.max(0,i-4),i+1);
          return {x:x(labels.indexOf(point.label)),y:y(window.reduce((sum,p)=>sum+p.value,0)/window.length)};
        }).filter(Boolean);
        const trendPath = moving.map((p,i)=>(i?"L":"M")+p.x.toFixed(1)+","+p.y.toFixed(1)).join(" ");
        trend = '<path d="'+trendPath+'" fill="none" stroke="'+color+'" stroke-width="3" stroke-dasharray="9 7" opacity=".8"/>';
      }
      return '<path d="'+line+'" fill="none" stroke="'+color+'" stroke-width="3" stroke-linecap="round"/>'+marks+trend;
    }).join("");
    const step=Math.max(1,Math.ceil(labels.length/7));
    const axis=labels.map((label,i)=>i%step===0||i===labels.length-1?'<text x="'+x(i)+'" y="'+(H-15)+'" text-anchor="middle" fill="#e2e8f0" font-size="14">'+escapeHtml(label)+'</text>':"").join("");
    const legend=datasets.map(s=>'<span><i style="background:'+(COLORS[s.player]||"#facc15")+'"></i>'+escapeHtml(s.player)+' · '+s.values.length+' Werte</span>').join("") + (averageView === "trend" ? '<span>Durchgezogen: Spielwerte · gestrichelt: Formtrend (bis 5 Abschnitte)</span>' : "");
    const note=averageView==="trend" && averageWindow==="all" ? "All Time zeigt sämtliche Caller-Partien; bei langen Reihen werden aufeinanderfolgende Partien zu Abschnitten zusammengefasst." :
      averageView==="months" ? "Monatswerte sind nach tatsächlich geworfenen Darts gewichtet." :
      averageView==="distribution" ? "Anzahl der Partien je Average-Bereich." : "Jeder Punkt steht für eine Partie.";
    return '<section class="dart-average-panel"><h3>📈 Average & Langzeitentwicklung</h3>'+
      lifetimeCard+
      controls+'<div class="dart-average-legend">'+legend+'</div>'+
      '<div class="dart-chart-swipe-hint">Diagramm bei Bedarf seitlich wischen</div><div class="dart-average-chart-scroll" tabindex="0" aria-label="Average-Diagramm"><svg class="dart-average-chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Average '+escapeHtml(averageView)+' über den gewählten Zeitraum">'+grid+plot+axis+'</svg></div>'+
      '<p class="dart-average-trend">'+note+'</p></section>';
  }

  function funAwards(rows) {
    const people = [...new Set(rows.map(d => d.player))];
    if (!people.length) return "";
    const stats = people.map(player => {
      const darts = rows.filter(d => d.player === player);
      const triples = darts.filter(d => Number(d.multiplier) === 3 && !d.is_miss).length;
      const gameAverages = averageSeries(player).slice(-10);
      const spread = gameAverages.length >= 3 ? Math.sqrt(gameAverages.reduce((sum,g) => sum + Math.pow(g.average - gameAverages.reduce((s,v)=>s+v.average,0)/gameAverages.length,2),0)/gameAverages.length) : Infinity;
      const first = gameAverages.slice(-10,-5), last = gameAverages.slice(-5);
      const gain = first.length && last.length === 5 ? last.reduce((s,g)=>s+g.average,0)/last.length - first.reduce((s,g)=>s+g.average,0)/first.length : -Infinity;
      return {player, darts:darts.length, tripleRate:darts.length ? triples/darts.length : 0, spread, gain, games:gameAverages.length};
    });
    const eligible = stats.filter(s => s.darts >= 30);
    const award = (title, item, description) => item ? `<article><span>${title}</span><strong>${escapeHtml(item.player)}</strong><small>${description(item)}</small></article>` : "";
    const triple = eligible.slice().sort((a,b)=>b.tripleRate-a.tripleRate)[0];
    const steady = eligible.filter(s=>s.games>=3).sort((a,b)=>a.spread-b.spread)[0];
    const comeback = eligible.filter(s=>s.games>=6 && s.gain>0).sort((a,b)=>b.gain-a.gain)[0];
    return `<section class="dart-awards"><h3>🌭 WRC Dart-Auszeichnungen</h3><p>Triplequote im gewählten Zeitraum · Formpreise aus den letzten bis zu 10 Partien · mindestens 30 erfasste Pfeile.</p><div class="dart-award-grid">${award("🎯 Triple-Jäger",triple,s=>`${(s.tripleRate*100).toFixed(1)}% Triple-Treffer`)}${award("🧊 Konstanzmaschine",steady,s=>`Schwankung: ${s.spread.toFixed(1)} Average-Punkte`)}${award("🚀 Aufsteiger",comeback,s=>`+${s.gain.toFixed(1)} Average-Punkte` )}</div></section>`;
  }

  function accuracyProfile(rows) {
    const games=new Map(cachedGames.map(g=>[String(g.id),g]));
    const pct=(n,d)=>d?100*n/d:0;
    const fmt=n=>n.toFixed(1).replace(".",",")+" %";
    function metrics(darts){
      const visits=new Map();
      for(const d of darts){
        const mode=String(games.get(String(d.game_id))?.mode||"");
        if(!/\b(301|501)\b/.test(mode))continue;
        const k=JSON.stringify([d.game_id,d.player,d.turn_number]);
        visits.set(k,Boolean(visits.get(k)||d.is_bust));
      }
      const misses=darts.filter(d=>fieldLabel(d)==="Miss").length,busts=[...visits.values()].filter(Boolean).length;
      return {darts:darts.length,misses,busts,visits:visits.size,miss:pct(misses,darts.length),bust:pct(busts,visits.size)};
    }
    const names=[...new Set(rows.map(d=>d.player))];
    const people=names.map(name=>({name,...metrics(rows.filter(d=>d.player===name))}));
    const total=metrics(rows);
    const dates=[...new Set(rows.map(d=>games.get(String(d.game_id))?.game_date).filter(Boolean))].sort();
    const daily=dates.map(date=>({date,...metrics(rows.filter(d=>games.get(String(d.game_id))?.game_date===date))}));
    const latest=daily.at(-1),earlier=metrics(rows.filter(d=>games.get(String(d.game_id))?.game_date!==latest?.date));
    const colors={miss:"#ef9675",bust:"#b5a0fa"};
    const card="background:rgba(100,116,139,.13);border:1px solid rgba(148,163,184,.2);border-radius:12px;padding:12px;min-width:0";
    const grid="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px";
    const value=(p,k)=>k==="bust"&&!p.visits?"–":fmt(p[k]);
    const tile=(k,label,detail)=>'<div style="'+card+'"><small>'+label+'</small><div style="font-size:clamp(20px,5vw,30px);font-weight:800;color:'+colors[k]+'">'+value(total,k)+'</div><small>'+detail+'</small></div>';
    const chart=k=>{
      const data=daily.filter(d=>k==="miss"||d.visits);
      if(data.length<2)return "";
      const max=Math.max(5,Math.ceil(Math.max(...data.map(d=>d[k]))/5)*5);
      const points=data.map((d,i)=>({x:38+i*250/(data.length-1),y:112-d[k]*90/max,d}));
      return '<div style="'+card+';margin-top:10px"><strong>Entwicklung · '+(k==="miss"?"Fehlwürfe":"Überwerfen")+'</strong><svg viewBox="0 0 310 140" width="100%" role="img" aria-label="Quote je Spieltag">'+[0,max/2,max].map(n=>'<line x1="38" x2="288" y1="'+(112-n*90/max)+'" y2="'+(112-n*90/max)+'" stroke="currentColor" opacity=".18" stroke-dasharray="3 4"/><text x="32" y="'+(115-n*90/max)+'" text-anchor="end" font-size="9" fill="currentColor">'+n+'%</text>').join("")+'<polyline fill="none" stroke="'+colors[k]+'" stroke-width="2.5" points="'+points.map(p=>p.x+','+p.y).join(" ")+'"/>'+points.map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="3" fill="'+colors[k]+'"><title>'+p.d.date+': '+fmt(p.d[k])+'</title></circle>').join("")+'<text x="38" y="130" font-size="9" fill="currentColor">'+data[0].date.slice(5)+'</text><text x="288" y="130" text-anchor="end" font-size="9" fill="currentColor">'+data.at(-1).date.slice(5)+'</text></svg></div>';
    };
    const compare=k=>{const ok=k==="miss"?earlier.darts&&latest?.darts:earlier.visits&&latest?.visits;const delta=ok?latest[k]-earlier[k]:null;return '<div style="'+card+'"><strong style="color:'+colors[k]+'">'+(k==="miss"?"Fehlwürfe":"Überwerfen")+'</strong><div><small>Früher</small> '+value(earlier,k)+'</div><div><small>Zuletzt</small> '+value(latest,k)+'</div>'+(delta===null?"":'<small style="color:'+(delta<0?"#4ade80":delta>0?"#fca5a5":"inherit")+'">'+(delta<0?"↓ ":delta>0?"↑ ":"")+Math.abs(delta).toFixed(1).replace(".",",")+' Prozentpunkte</small>')+'</div>'};
    return '<section class="dart-visual-insights" style="padding:12px"><h4>🎯 Fehlwürfe &amp; Überwerfen</h4><div style="'+grid+'">'+tile("miss","Fehlwürfe (Miss)",total.misses+" von "+total.darts+" Pfeilen")+tile("bust","Überwerfen (Bust)",total.visits?total.busts+" von "+total.visits+" Aufnahmen":"Keine 301/501-Aufnahmen")+'</div>'+(people.length>1?'<div style="'+card+';margin-top:10px"><strong>Spielervergleich</strong><div style="display:grid;grid-template-columns:minmax(0,1.2fr) 1fr 1fr;gap:8px;margin-top:8px"><small>Spieler</small><small style="color:'+colors.miss+'">Fehlwürfe</small><small style="color:'+colors.bust+'">Überwerfen</small>'+people.map(p=>'<strong style="overflow-wrap:anywhere">'+escapeHtml(p.name)+'</strong><span>'+value(p,"miss")+'</span><span>'+value(p,"bust")+'</span>').join("")+'</div></div>':"")+(daily.length>1?'<details class="dart-stat-disclosure" data-dart-detail="accuracy-trend"><summary>Entwicklung &amp; letzter Spieltag</summary>'+chart("miss")+chart("bust")+'<h4 style="margin:14px 0 8px">Letzter Spieltag im Vergleich</h4><div style="'+grid+'">'+compare("miss")+compare("bust")+'</div></details>':"")+'<small style="display:block;margin-top:10px;opacity:.75">Fehlwürfe: Anteil aller Pfeile ohne Punkte. Überwerfen: Anteil der 301/501-Aufnahmen, die unter 0 führen.</small></section>';
  }

  // Replay chronological, validated visits once. The gap freezes at the first checkout;
  // every subsequent actual checkout has its own complete prefix and dart count.
  function replayCheckoutGames(games, throws, includeLowest=false) {
    const byGame = new Map();
    const legalScores = new Set([0,25,50,...Array.from({length:20},(_,i)=>i+1).flatMap(n=>[n,n*2,n*3])]);
    for (const dart of throws) {
      const id = String(dart.game_id);
      if (!byGame.has(id)) byGame.set(id, []);
      byGame.get(id).push(dart);
    }
    const records = [], finishes = [], scoringRounds = [];
    for (const game of games) {
      const mode = /^WRC Caller (301|501)$/i.exec(String(game.mode || ""))?.[1];
      if (!mode || !Array.isArray(game.dart_results)) continue;
      const results = game.dart_results;
      const names = results.map(row => row.player);
      const winners = results.filter(row => Number(row.place) === 1);
      const darts = byGame.get(String(game.id));
      if (!darts?.length || names.length < 2 || new Set(names).size !== names.length ||
          names.some(name => typeof name !== "string" || !name.trim()) || winners.length !== 1) continue;
      const turns = new Map();
      for (const dart of darts) {
        const number = Number(dart.turn_number);
        if (!turns.has(number)) turns.set(number, []);
        turns.get(number).push(dart);
      }
      const scores = new Map(names.map(name => [name, Number(mode)]));
      const visits = [];
      const counts=new Map(names.map(name=>[name,0]));
      let winner = null, expected = 1, valid = true;
      for (const [turn, group] of [...turns].sort((a,b) => a[0]-b[0])) {
        const ordered = group.slice().sort((a,b) => Number(a.dart_position)-Number(b.dart_position));
        const player = ordered[0]?.player;
        if (turn !== expected++ || !scores.has(player) || scores.get(player)===0 || ordered.length > 3 ||
            ordered.some((dart,i) => dart.player !== player || Number(dart.dart_position) !== i+1)) {
          valid = false; break;
        }
        const start = scores.get(player);
        let rest = start, bust = false, finish = false;
        for (let i=0;i<ordered.length;i++) {
          const d = ordered[i], base = Number(d.base_value), mult = Number(d.multiplier), score = Number(d.scored_value);
          const scoreOnly = d.base_value==null && d.multiplier==null;
          if (!Number.isInteger(score) || !legalScores.has(score) || (!scoreOnly && (score !== base*mult ||
              !(base===0 && score===0 || base===25 && [1,2].includes(mult) ||
                Number.isInteger(base) && base>=1 && base<=20 && [1,2,3].includes(mult))))) {
            valid=false; break;
          }
          if (Boolean(d.is_bust) !== (rest-score<0)) { valid=false; break; }
          if (rest-score<0) { rest=start; bust=true; }
          else { rest-=score; finish=rest===0; }
          if ((bust||finish) && i!==ordered.length-1) { valid=false; break; }
        }
        if (!valid || (!bust && !finish && ordered.length!==3 && !turns.has(turn+1))) { valid=false; break; }
        scores.set(player,rest);
        counts.set(player,counts.get(player)+ordered.length);
        visits.push({turn,player,start,rest,bust,darts:ordered});
        if (!finish) continue;
        const id=String(game.id), date=String(game.game_date||game.created_at||"").slice(0,10);
        if (!winner) {
          if (player!==winners[0].player) break;
          winner=player;
          const standings = results.map(row => ({player:row.player,rest:scores.get(row.player),place:Number(row.place)}))
            .sort((a,b) => a.rest-b.rest || a.player.localeCompare(b.player,"de"));
          const remaining = Math.max(...standings.map(row => row.rest));
          records.push({id,mode,date,winner,remaining,lastPlayers:standings.filter(row=>row.rest===remaining).map(row=>row.player),standings,visits:visits.slice()});
        }
        finishes.push({id,mode,date,player,place:Number(results.find(r=>r.player===player)?.place),
          checkout:start,dartsUsed:counts.get(player),route:ordered.map(d=>d.base_value==null?String(d.scored_value):achievementFieldLabel(d)),
          values:ordered.map(d=>Number(d.scored_value)),visits:visits.filter(v=>v.player===player)});
      }
      // Only a prefix of a saved game with a verified winner may contribute.
      // A real zero-scoring visit is different from a rolled-back bust.
      if(includeLowest && winner)for(const v of visits){
        if(v.bust||v.rest<=0||v.darts.length!==3)continue;
        scoringRounds.push({id:String(game.id),mode,date:String(game.game_date||game.created_at||"").slice(0,10),
          player:v.player,turn:v.turn,score:v.start-v.rest});
      }
    }
    return {gaps:records.sort((a,b) => b.remaining-a.remaining || a.date.localeCompare(b.date) ||
      a.id.localeCompare(b.id,"de",{numeric:true})),finishes,scoringRounds};
  }
  function checkoutGapRecords(games,throws){return replayCheckoutGames(games,throws).gaps;}

  // The three lowest *different* scores, not three arbitrary visits.
  // Counts include every matching validated visit and every saved participant.
  function lowestRoundGroups(rounds){
    const groups=new Map();
    for(const round of rounds){
      if(!Number.isInteger(round.score)||round.score<0)continue;
      if(!groups.has(round.score))groups.set(round.score,new Map());
      const names=groups.get(round.score);
      names.set(round.player,(names.get(round.player)||0)+1);
    }
    return [...groups].sort((a,b)=>a[0]-b[0]).slice(0,3).map(([score,names],i)=>({
      rank:i+1,score,players:[...names].map(([player,count])=>({player,count})).sort((a,b)=>b.count-a.count||a.player.localeCompare(b.player,"de"))
    }));
  }
  window.WRCDartLowestRounds=Object.freeze({
    records:(games,darts)=>replayCheckoutGames(games,darts,true).scoringRounds,
    groups:lowestRoundGroups
  });

  // Dedicated overview only: no dashboard, occasion provider or archived story.
  function renderLowestRounds(){
    const overview=document.getElementById("dartStatsOverview");
    if(!overview)return;
    let section=document.getElementById("dartLowestRounds");
    if(!dataReady || !lowestRounds.length){section?.remove();return;}
    if(!section){
      section=document.createElement("section");section.id="dartLowestRounds";
      section.className="dart-stats-section dart-lowest-section";
      section.setAttribute("aria-label","Niedrigste Drei-Dart-Aufnahmen aller Zeiten");
      const recent=overview.querySelector(":scope > details.dart-stats-section");
      if(recent)overview.insertBefore(section,recent);else overview.append(section);
    }
    section.innerHTML=`<div class="dart-gap-header"><h3>Niedrigste Aufnahmen</h3><span>All Time · 301/501</span></div>
      <p class="dart-content-note">3 geworfene Darts, ohne Finish und ohne Überwerfen. Fehlwürfe zählen mit.</p>
      <div class="dart-lowest-podium" aria-label="Top drei niedrigste unterschiedliche Punktzahlen">${lowestRounds.map(g=>`<article data-rank="${g.rank}" class="dart-lowest-step" aria-label="Platz ${g.rank}: ${g.score} Punkte">
        <div class="dart-lowest-value"><strong>${g.score}</strong><small>Punkte</small></div>
        <div class="dart-lowest-plinth"><b>${g.rank}</b></div>
        <ul class="dart-lowest-names">${g.players.map(p=>`<li><span>${escapeHtml(p.player)}</span><b>${p.count}×</b></li>`).join("")}</ul>
      </article>`).join("")}</div>`;
  }

  // Keep the award lists on distinct scores, with no arbitrary tie-breaks.
  function achievementGroups(records,mode,metric,players=PLAYERS) {
    const groups=new Map();
    const key=metric==="checkout"?"checkout":"dartsUsed";
    for(const f of records)if(f.mode===String(mode)&&players.includes(f.player)){
      const n=f[key];if(!groups.has(n))groups.set(n,[]);groups.get(n).push(f);
    }
    return [...groups].sort((a,b)=>key==="checkout"?b[0]-a[0]:a[0]-b[0]).slice(0,3).map(([value,games],i)=>({
      rank:i+1,value,games,players:[...new Set(games.map(g=>g.player))]
    }));
  }
  function personalAchievements(records,mode,players=PLAYERS){
    return players.map(player=>({player,checkout:achievementGroups(records,mode,"checkout",[player])[0]||null,
      short:achievementGroups(records,mode,"dartsUsed",[player])[0]||null}));
  }
  // An editorial candidate, not an automatic award. Compare with established
  // personal/team history through the requested cutoff, and keep modes separate.
  function achievementHighlights(records,from,through,players=PLAYERS){
    const scope=records.filter(f=>f.date&&f.date<=through&&players.includes(f.player));
    const sorted=scope.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id,"de",{numeric:true}));
    const output=[];
    for(const mode of ["501","301"])for(const metric of ["checkout","dartsUsed"]){
      const inMode=sorted.filter(f=>f.mode===mode);
      const cmp=metric==="checkout"?(a,b)=>a-b:(a,b)=>b-a;
      for(const f of inMode.filter(f=>f.date>=from)){
        const personal=inMode.filter(x=>x.player===f.player),prior=personal.filter(x=>x.date<f.date||(x.date===f.date&&x.id.localeCompare(f.id,"de",{numeric:true})<0));
        const teamPrior=inMode.filter(x=>x.date<f.date||(x.date===f.date&&x.id.localeCompare(f.id,"de",{numeric:true})<0));
        const value=f[metric],best=xs=>xs.reduce((v,x)=>v==null||cmp(x[metric],v)>0?x[metric]:v,null);
        const personalBest=best(personal),teamBest=best(inMode),previous=best(prior),teamPrevious=best(teamPrior);
        const personalRecord=prior.length>=3&&value===personalBest&&cmp(value,previous)>=0;
        const teamRecord=teamPrior.length>=3&&value===teamBest&&cmp(value,teamPrevious)>=0;
        const impressive=metric==="checkout"?value>=60:value<=Math.ceil(Number(mode)/15);
        const improvement=previous==null?0:cmp(value,previous);
        if(!(teamRecord||personalRecord)||!(impressive||(metric==="checkout"?improvement>=15:improvement>=3)))continue;
        output.push({id:f.id,mode,date:f.date,player:f.player,metric,value,route:f.route,values:f.values,
          personal:personalRecord,team:teamRecord,tied:teamRecord?value===teamPrevious:value===previous,
          priority:(teamRecord?2:1)+(metric==="checkout"?Math.min(1,value/120):Math.min(1,Number(mode)/value/30))+(improvement>0?.15:0)});
      }
    }
    return output.sort((a,b)=>b.priority-a.priority||b.date.localeCompare(a.date)||a.id.localeCompare(b.id,"de",{numeric:true}));
  }

  // Dense ranking: all games on the same score share a step; retain source
  // links separately, even when the same player reaches it multiple times.
  function gapPodiumGroups(records, mode) {
    const groups = new Map();
    for (const record of records) if (String(record.mode) === String(mode)) {
      if (!groups.has(record.remaining)) groups.set(record.remaining, []);
      groups.get(record.remaining).push(record);
    }
    return [...groups].sort((a,b)=>b[0]-a[0]).slice(0,3).map(([remaining,games],i)=>({
      rank:i+1,remaining,games,players:[...new Set(games.flatMap(record=>record.lastPlayers))]
    }));
  }

  function gapRankForGame(records,id) {
    const record = records.find(r=>r.id===String(id));
    if (!record) return null;
    const group=gapPodiumGroups(records,record.mode).find(g=>g.games.some(r=>r.id===record.id));
    if (!group) return null;
    return {id:record.id,mode:record.mode,remaining:record.remaining,lastPlayers:record.lastPlayers,winner:record.winner,
      rank:group.rank,tied:group.games.length>1,groupPlayers:group.players};
  }

  // Versioned compact archive source: full saved games up to the annual cutoff,
  // including guests' visits so omitted turns cannot fabricate a gap.
  function replayArchivedCheckouts(history) {
    if (!Array.isArray(history)) return {gaps:[],finishes:[]};
    const games=history.filter(g=>Array.isArray(g.dart_results)&&Array.isArray(g.throws));
    const darts=games.flatMap(g=>g.throws.filter(t=>Array.isArray(t)&&[5,7].includes(t.length)).map(t=>({
      game_id:g.id,player:t[0],turn_number:t[1],dart_position:t[2],scored_value:t[3],is_bust:t[4],base_value:t[5],multiplier:t[6]
    })));
    return replayCheckoutGames(games,darts);
  }
  function archivedGapRecords(history){return replayArchivedCheckouts(history).gaps;}
  window.WRCDartAchievements=Object.freeze({records:(games,darts)=>replayCheckoutGames(games,darts).finishes,
    archivedRecords:history=>replayArchivedCheckouts(history).finishes,groups:achievementGroups,personal:personalAchievements,highlights:achievementHighlights,
    refresh:async()=>{await load();return dataReady?checkoutFinishes.slice():[];}});

  // Only noteworthy, established all-time bests (new or equalled) at the
  // cutoff. Compare like modes, never confuse a year best with an all-time best.
  function gapYearHighlights(records,year,through) {
    const eligible=records.filter(r=>r.date && r.date<=through);
    return ["501","301"].flatMap(mode=>{
      const sorted=eligible.filter(r=>r.mode===mode).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id,"de",{numeric:true}));
      if (sorted.length<4) return [];
      const best=Math.max(...sorted.map(r=>r.remaining));
      if(best<Math.ceil(Number(mode)*.4))return [];
      let prior=0,count=0;
      const highlights=[];
      for(const r of sorted){
        if(r.remaining===best&&r.date.startsWith(String(year)+"-")&&count>=3){
          highlights.push({id:r.id,mode:r.mode,date:r.date,winner:r.winner,remaining:r.remaining,lastPlayers:r.lastPlayers,tied:r.remaining===prior});
        }
        prior=Math.max(prior,r.remaining);count++;
      }
      return highlights;
    }).sort((a,b)=>b.remaining/Number(b.mode)-a.remaining/Number(a.mode)||a.date.localeCompare(b.date)||a.id.localeCompare(b.id,"de",{numeric:true}));
  }

  async function confirmedGapRank(id) {
    await load();
    if (dataReady && !checkoutGaps.some(r=>r.id===String(id))) await load();
    return dataReady?gapRankForGame(checkoutGaps,id):null;
  }
  function openGapPodium(mode) {
    checkoutGapMode=String(mode)==="301"?"301":"501";
    window.WRCOpenSharedDartStatistics?.();
    if(typeof selectDartCockpit==="function")selectDartCockpit("finishes",true);
    if(activeView==="finishes"&&dataReady)render();
  }

  window.WRCDartCheckoutGap = Object.freeze({records:checkoutGapRecords,podium:gapPodiumGroups,rank:gapRankForGame,
    archivedRecords:archivedGapRecords,yearHighlights:gapYearHighlights,confirmedRank:confirmedGapRank,openPodium:openGapPodium});

  const gapDate = date => /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? date.split("-").reverse().join(".") : "Datum unbekannt";

  function checkoutGapPodium() {
    const records=checkoutGaps.filter(record=>record.mode===checkoutGapMode);
    const top=gapPodiumGroups(records,checkoutGapMode);
    const link=(record,label)=>`<button type="button" class="dart-gap-link" data-gap-game="${escapeHtml(record.id)}" aria-label="${escapeHtml(record.lastPlayers.join(" und "))}, ${record.remaining} Restpunkte. Spiel vom ${gapDate(record.date)} öffnen">${escapeHtml(label)} ↗</button>`;
    return `<section class="dart-visual-insights dart-gap-section" aria-label="All-Time-Rekorde">
      <div class="dart-gap-header"><h4>Größter Rückstand</h4><span>All Time</span></div>
      <p class="dart-content-note"><strong>Der Rekord, den keiner will.</strong> Wie viele Restpunkte hatte der Letzte in dem Moment, in dem der Erste genau 0 erreichte? Spätere Würfe und Endplatzierungen zählen nicht.</p>
      <div class="dart-gap-modes" aria-label="Spielmodus">${["501","301"].map(mode=>`<button type="button" data-gap-mode="${mode}" aria-pressed="${mode===checkoutGapMode}">${mode}</button>`).join("")}</div>
      ${top.length?`<div class="dart-gap-podium" aria-label="Top ${top.length} · Gleichstand teilt einen Platz">${top.map(group=>`<article data-rank="${group.rank}" class="dart-gap-step" aria-label="Platz ${group.rank}: ${escapeHtml(group.players.join(" und "))}, ${group.remaining} Restpunkte">
        <span class="dart-gap-player">${escapeHtml(group.players.join(" & "))}</span><strong>${group.remaining}</strong><small>Rest</small>
        <div class="dart-gap-plinth"><b>${group.rank}</b><div class="dart-gap-links">${group.games.map((record,i)=>link(record,group.games.length===1?"Spiel":record.lastPlayers.join(" & ")+" · "+gapDate(record.date).slice(0,6)+(group.games.filter(g=>g.date===record.date).length>1?" #"+record.id:""))).join("")}</div></div></article>`).join("")}</div>`:"<p class='dart-gap-empty'>Noch keine vollständig protokollierte "+checkoutGapMode+"-Partie.</p>"}
      <small class="dart-gap-source">${records.length} auswertbare ${records.length===1?"Partie":"Partien"} · Gleichstände teilen den Platz, je Partie ein Wert.</small>
    </section>`;
  }

  const achievementKey=f=>encodeURIComponent(JSON.stringify([f.id,f.player]));
  function achievementLink(f,label,extra=""){
    return `<button type="button" class="dart-ach-link" data-achievement-game="${escapeHtml(achievementKey(f))}" aria-label="${escapeHtml(f.player+", Partie vom "+gapDate(f.date)+", "+label)}">${escapeHtml(label)} ↗${extra?`<small>${escapeHtml(extra)}</small>`:""}</button>`;
  }
  function checkoutAchievements() {
    const mode=checkoutGapMode;
    const records=checkoutFinishes.filter(f=>f.mode===mode&&PLAYERS.includes(f.player));
    const top=achievementGroups(records,mode,"dartsUsed");
    const personal=personalAchievements(records,mode);
    const cell=(group,metric)=>{
      if(!group)return '<span class="dart-ach-none">–</span>';
      const games=group.games;
      return `<div class="dart-ach-cell">${games.map((f,i)=>achievementLink(f,i?gapDate(f.date).slice(0,6):String(group.value),i?"":metric==="checkout"?f.route.join(" · "):"Darts")).join("")}</div>`;
    };
    return `<section class="dart-visual-insights dart-achievements" aria-label="All-Time-Bestleistungen">
      <div class="dart-gap-header"><h4>Persönliche Bestleistungen</h4><span>${mode} · All Time</span></div>
      <p class="dart-content-note">Höchster Restwert, der in einer Aufnahme auf genau 0 gebracht wurde, und die wenigsten Darts vom Spielstart bis zum Checkout. Der Modus wird oben gewählt.</p>
      ${records.length?`<div class="dart-ach-grid" role="table" aria-label="Persönliche Bestleistungen">
        <div role="row" class="dart-ach-head"><span role="columnheader">Spieler</span><span role="columnheader">High Finish</span><span role="columnheader">Kürzestes Leg</span></div>
        ${personal.map(p=>`<div role="row" class="dart-ach-row"><strong role="cell" style="--ach-color:${COLORS[p.player]||"#d4b66b"}">${escapeHtml(p.player)}</strong><div role="cell">${cell(p.checkout,"checkout")}</div><div role="cell">${cell(p.short,"dartsUsed")}</div></div>`).join("")}</div>
        <h4 class="dart-ach-sub">Kürzeste Legs · Top 3</h4>
        <div class="dart-gap-podium dart-ach-podium" style="--ach-extra:${Math.max(0,Math.min(3,Math.max(...top.map(g=>g.games.length)))-1)*19}px;--ach-link-height:${Math.min(3,Math.max(...top.map(g=>g.games.length)))*31}px" aria-label="Top drei unterschiedliche Dartanzahlen">${top.map(group=>`<article class="dart-gap-step" data-rank="${group.rank}">
          <span class="dart-gap-player">${escapeHtml(group.players.join(" & "))}</span><strong>${group.value}</strong><small>Darts</small>
          <div class="dart-gap-plinth"><b>${group.rank}</b><div class="dart-gap-links">${group.games.map(f=>achievementLink(f,group.games.length===1?"Spiel":f.player+" · "+gapDate(f.date).slice(0,6))).join("")}</div></div>
        </article>`).join("")}</div>
        <small class="dart-gap-source">${records.length} belegte Checkouts der vier WRC-Spieler · Fehlwürfe und Busts zählen bei der Dartanzahl mit. Gleichstände teilen einen Platz.</small>`:
        '<p class="dart-gap-empty">Noch keine vollständig belegten Checkouts in diesem Modus.</p>'}
    </section>`;
  }

  function openAchievementGame(key,trigger) {
    const f=checkoutFinishes.find(r=>achievementKey(r)===key);
    const host=document.getElementById("dartStatsPanel");
    if(!f||!host)return;
    host.querySelector(".dart-gap-dialog")?.remove();
    const dialog=document.createElement("dialog");dialog.className="dart-gap-dialog";
    dialog.setAttribute("aria-label","Checkout von "+f.player+" am "+gapDate(f.date));
    dialog.innerHTML=`<div class="dart-gap-dialog-head"><div><small>${f.mode} · ${gapDate(f.date)} · Partie #${escapeHtml(f.id)}</small><h3>${escapeHtml(f.player)} auf 0</h3></div><button type="button" data-ach-close aria-label="Schließen">×</button></div>
      <div class="dart-ach-game-summary"><div><strong>${f.checkout}</strong><small>Finish · ${escapeHtml(f.route.join(" · "))}</small></div><div><strong>${f.dartsUsed}</strong><small>geworfene Darts</small></div></div>
      <p class="dart-content-note">${f.place>0?"Endplatz "+f.place+" · ":""}Alle belegten Würfe vom Spielstart bis zum Checkout.</p>
      <details class="dart-stat-disclosure" open><summary>Wurfverlauf (${f.visits.length} Aufnahmen)</summary><div class="dart-gap-visits">${f.visits.map((v,i)=>`<div><span>${i+1}. Aufnahme<small>${escapeHtml(v.darts.map(achievementFieldLabel).join(" · "))}</small></span><b>${v.bust?"Bust · ":""}${v.rest} Rest</b></div>`).join("")}</div></details>`;
    (host.querySelector(".dart-stats-page")||host).append(dialog);
    dialog.querySelector("[data-ach-close]").addEventListener("click",()=>dialog.close());
    dialog.addEventListener("close",()=>{dialog.remove();if(trigger?.isConnected)trigger.focus({preventScroll:true});},{once:true});
    dialog.addEventListener("click",event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
    dialog.showModal();
  }

  function openGapGame(id, trigger) {
    const record = checkoutGaps.find(r=>r.id===String(id));
    const host = document.getElementById("dartStatsPanel");
    if (!record || !host) return;
    host.querySelector(".dart-gap-dialog")?.remove();
    const dialog = document.createElement("dialog");
    dialog.className="dart-gap-dialog";
    dialog.setAttribute("aria-label","Dartpartie vom "+gapDate(record.date));
    const rows = record.standings.map(row=>`<tr><th scope="row">${escapeHtml(row.player)}</th><td>${row.rest}</td><td>${row.place>=1?row.place+".":"–"}</td></tr>`).join("");
    dialog.innerHTML=`<div class="dart-gap-dialog-head"><div><small>${record.mode} · ${gapDate(record.date)}</small><h3>Partie #${escapeHtml(record.id)}</h3></div><button type="button" data-gap-close aria-label="Schließen">×</button></div>
      <div class="dart-gap-winner"><b>${escapeHtml(record.winner)}</b> checkte als Erstes aus.</div>
      <table class="dart-gap-table"><thead><tr><th scope="col">Spieler</th><th scope="col">Rest beim Checkout</th><th scope="col">Endplatz</th></tr></thead><tbody>${rows}</tbody></table>
      <details class="dart-stat-disclosure"><summary>Wurfverlauf bis zum Checkout (${record.visits.length} Aufnahmen)</summary><div class="dart-gap-visits">${record.visits.map(v=>`<div><span>${v.turn}. ${escapeHtml(v.player)}<small>${escapeHtml(v.darts.map(fieldLabel).join(" · "))}</small></span><b>${v.bust?"Bust · ":""}${v.rest} Rest</b></div>`).join("")}</div></details>`;
    (host.querySelector('.dart-stats-page') || host).append(dialog);
    dialog.querySelector("[data-gap-close]").addEventListener("click",()=>dialog.close());
    dialog.addEventListener("close",()=>{dialog.remove();if(trigger?.isConnected)trigger.focus({preventScroll:true});},{once:true});
    dialog.addEventListener("click",event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
    dialog.showModal();
  }

  function replayFinishes(rows,games){
    const legal=new Set([25,50,...Array.from({length:20},(_,i)=>i+1).flatMap(n=>[n,n*2,n*3])]);
    const gameMap=new Map(games.map(g=>[String(g.id),g])), groups=new Map();
    for(const d of rows){
      const game=gameMap.get(String(d.game_id));
      if(!game||!/^WRC Caller (301|501)$/i.test(String(game.mode)))continue;
      const k=JSON.stringify([game.id,d.player]);
      if(!groups.has(k))groups.set(k,{game,player:d.player,darts:[]});
      groups.get(k).darts.push(d);
    }
    const results=[];let invalid=0;
    for(const {game,player,darts} of groups.values()){
      let rest=Number(game.mode.match(/\d+/)[0]),start=rest,turn=null,pos=0,ended=false,route=[],chances=0,firstHits=0,elapsed=0,finish=null,valid=true;
      for(const d of darts.slice().sort((a,b)=>a.turn_number-b.turn_number||a.dart_position-b.dart_position)){
        const t=Number(d.turn_number),p=Number(d.dart_position),base=Number(d.base_value),mult=Number(d.multiplier),score=Number(d.scored_value);
        if(!Number.isInteger(t)||t<0||!Number.isInteger(p)||p<1||p>3||!Number.isInteger(score)||score!==base*mult||!(base===0&&score===0||base===25&&[1,2].includes(mult)||Number.isInteger(base)&&base>=1&&base<=20&&[1,2,3].includes(mult))||rest===0){valid=false;break;}
        if(t!==turn){
          if(p!==1||(turn!==null&&!ended&&pos!==3)){valid=false;break;}
          turn=t;pos=0;ended=false;start=rest;route=[];
        }
        if(ended||p!==pos+1){valid=false;break;}
        pos=p;
        const chance=legal.has(rest);
        if(chance)chances++;
        if(chances)elapsed++;
        const next=rest-score;
        if(Boolean(d.is_bust)!==(next<0)){valid=false;break;}
        route.push({base_value:base,multiplier:mult,is_miss:base===0});
        if(next<0){rest=start;ended=true;continue;}
        rest=next;
        if(!rest){
          if(!chance){valid=false;break;}
          firstHits=Number(chances===1);finish={value:start,route:route.slice(),field:route.at(-1),darts:elapsed};ended=true;
        }
      }
      if(!valid){invalid++;continue;}
      results.push({player,date:String(game.game_date||game.created_at||"").slice(0,10),chances,firstChances:Number(chances>0),firstHits,finish});
    }
    return {results,invalid};
  }

  function summarizeFinishes(results){
    const finishes=results.filter(r=>r.finish).map(r=>({...r.finish,player:r.player,date:r.date}));
    const sum=k=>results.reduce((n,r)=>n+r[k],0),chances=sum("chances"),firstChances=sum("firstChances"),firstHits=sum("firstHits");
    return {chances,firstChances,firstHits,finishes,rate:chances?100*finishes.length/chances:null,firstRate:firstChances?100*firstHits/firstChances:null,avg:finishes.length?finishes.reduce((n,f)=>n+f.darts,0)/finishes.length:null,best:finishes.slice().sort((a,b)=>b.value-a.value)[0]||null,high:finishes.filter(f=>f.value>100).length};
  }

  function finishProfile(rows,names){
    const {results,invalid}=replayFinishes(rows,cachedGames),total=summarizeFinishes(results);
    const players=names.map(name=>({name,...summarizeFinishes(results.filter(r=>r.player===name))}));
    const num=n=>n===null?"–":n.toLocaleString("de-DE",{minimumFractionDigits:1,maximumFractionDigits:1}),pct=n=>n===null?"–":num(n)+" %";
    const card="background:rgba(100,116,139,.13);border:1px solid rgba(148,163,184,.24);border-radius:12px;padding:12px;min-width:0;overflow-wrap:anywhere";
    const grid="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px";
    const tile=(label,value,detail)=>`<div style="${card}"><small>${label}</small><div style="font-size:clamp(20px,5vw,29px);font-weight:800;margin:5px 0">${value}</div><small>${detail}</small></div>`;
    const route=f=>f?escapeHtml(f.route.map(fieldLabel).join(" · ")):"–";
    const bar=(n,c)=>`<div aria-hidden="true" style="height:7px;background:rgba(148,163,184,.22);border-radius:8px;overflow:hidden;margin:5px 0"><div style="height:100%;width:${n??0}%;background:${c}"></div></div>`;
    const ranking=fs=>{const m=new Map();for(const f of fs){const k=fieldLabel(f.field);m.set(k,(m.get(k)||0)+1);}return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"de"));};
    const fields=ranking(total.finishes),fav=fields[0],best=total.best;
    const months=new Map();
    for(const r of results){if(!/^\d{4}-\d{2}/.test(r.date))continue;const m=r.date.slice(0,7);if(!months.has(m))months.set(m,[]);months.get(m).push(r);}
    const monthly=[...months].sort((a,b)=>a[0].localeCompare(b[0])).map(([month,rr])=>({month,...summarizeFinishes(rr)})).filter(m=>m.chances);
    const ml=m=>m.slice(5)+"/"+m.slice(2,4);
    const plot=monthly.length>=2?`<svg viewBox="0 0 320 158" style="width:100%;display:block" role="img" aria-label="Monatliche Finishquote von 0 bis 100 Prozent">${[0,25,50,75,100].map(v=>`<line x1="37" x2="305" y1="${125-v}" y2="${125-v}" stroke="currentColor" opacity=".18"/><text x="32" y="${128-v}" fill="currentColor" text-anchor="end" font-size="9">${v}%</text>`).join("")}${monthly.map((m,i)=>{const w=268/monthly.length,x=37+i*w;return `<rect x="${x+w*.15}" y="${125-m.rate}" width="${w*.7}" height="${m.rate}" rx="2" fill="#d4b66b"><title>${m.month}: ${pct(m.rate)} (${m.finishes.length}/${m.chances})</title></rect>${monthly.length<=8||i===0||i===monthly.length-1||i%Math.ceil(monthly.length/6)===0?`<text x="${x+w/2}" y="139" text-anchor="middle" fill="currentColor" font-size="9">${ml(m.month)}</text>`:""}`;}).join("")}</svg>`:"<small>Für den Verlauf sind mindestens zwei Monate mit Chancen nötig.</small>";
    const detail=(title,body)=>`<details style="${card};margin-top:10px"><summary style="cursor:pointer;font-weight:700">${title}</summary><div style="margin-top:10px">${body}</div></details>`;
    const playerDetails=players.map(p=>{const f=ranking(p.finishes)[0];return `<div style="${card}"><strong style="color:${COLORS[p.name]||"#d4b66b"}">${escapeHtml(p.name)}</strong><div style="${grid};margin-top:8px"><div><small>Direkt beim ersten Versuch</small><br><b>${pct(p.firstRate)}</b><br><small>${p.firstHits}/${p.firstChances}</small></div><div><small>Ø Pfeile bis auf 0</small><br><b>${num(p.avg)}</b></div><div><small>Bestes Finish</small><br><b>${p.best?.value??"–"}</b><br><small>${route(p.best)}</small></div><div><small>Häufigstes letztes Feld</small><br><b>${f?escapeHtml(f[0]):"–"}</b><br><small>${f?f[1]+"× · ":""}${p.high} über 100</small></div></div></div>`;}).join("");
    return `<section class="dart-visual-insights" style="padding:12px"><h4>🎯 Finishes &amp; Checkout</h4><p class="dart-type-note">301 &amp; 501 · ohne Double-Out · ${selectedPeriod==="month"?"Dieser Monat":selectedPeriod==="last"?"Letzte Partie":"All Time"}</p>${total.chances?`<div style="${card};margin-top:8px"><div style="font-size:13px;font-weight:700">Wenn ein Dart reicht: Wie oft treffen wir genau 0?</div><div style="display:flex;align-items:center;gap:12px;margin:12px 0"><svg viewBox="0 0 104 104" style="width:100px;max-width:38%;flex:none" role="img" aria-label="Finishquote ${pct(total.rate)}"><circle cx="52" cy="52" r="44" fill="none" stroke="#64748b" stroke-opacity=".35" stroke-width="9"/><circle cx="52" cy="52" r="44" fill="none" stroke="#4ade80" stroke-width="9" stroke-dasharray="${total.rate*2.7646} 276.46" transform="rotate(-90 52 52)"/><text x="52" y="56" text-anchor="middle" fill="currentColor" font-size="17" font-weight="800">${pct(total.rate)}</text></svg><div style="min-width:0;flex:1;display:grid;gap:6px"><div><b style="color:#4ade80">✓ ${total.finishes.length}</b> <small>genau auf 0</small></div><div><b>${total.chances-total.finishes.length}</b> <small>nicht auf 0</small></div><small>${total.chances} direkte Chancen</small></div></div><details class="dart-stat-disclosure" data-dart-detail="checkout-example"><summary>Rechenbeispiel zur Finishquote</summary><small>Beispiel: 20 Rest · Wurf und neuer Rest</small><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:8px 0;text-align:center">${[["Miss (0)","20 → 20","✗"],["5","20 → 15","✗"],["15","15 → 0","✓"]].map(([dart,rest,mark])=>`<div style="background:rgba(148,163,184,.09);border-radius:8px;padding:7px 2px"><b style="color:${mark==="✓"?"#4ade80":"#fca5a5"}">${mark} ${dart}</b><br><small>${rest}</small></div>`).join("")}</div><small><b>1 von 3 = 33,3 %</b> · Rest muss mit einem Dart machbar sein.</small></details></div>${best&&(selectedPeriod!=="all"||selectedPlayers!==null)?`<div style="${card};margin-top:8px;display:flex;align-items:center;justify-content:space-between;gap:10px"><div><small>🏆 Höchstes Finish</small><div style="font-size:25px;font-weight:800">${best.value}</div><small>${escapeHtml(best.player)}</small></div><div style="text-align:right"><b>${route(best)}</b><br><small>in einer Aufnahme</small></div></div>`:""}<h4 style="margin:15px 0 8px">Spielervergleich</h4><div style="${card}">${players.slice().sort((a,b)=>(b.rate??-1)-(a.rate??-1)||b.chances-a.chances).map(p=>`<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px"><b>${escapeHtml(p.name)}</b><b>${pct(p.rate)}</b></div>${bar(p.rate,COLORS[p.name]||"#d4b66b")}<small>${p.finishes.length} auf 0 / ${p.chances} Chancen</small></div>`).join("")}</div>${detail("Weitere Finish-Kennzahlen",`<div style="${grid}">${tile("Direkt beim ersten Versuch",pct(total.firstRate),total.firstHits+" von "+total.firstChances+" Partien mit Chance")}${tile("Ø Pfeile bis auf 0",num(total.avg),"Ab erster Chance · nur erfolgreiche Partien")}${tile("🔥 Finishes über 100",total.high,"In einer Aufnahme")}${tile("Häufigstes letztes Feld",fav?escapeHtml(fav[0]):"–",fav?fav[1]+"×":"Noch kein Finish")}${best&&selectedPeriod==="all"&&selectedPlayers===null?tile("Höchstes Finish gesamt",best.value,escapeHtml(best.player)+" · "+route(best)):""}</div>`)}${detail("📈 Monatsentwicklung",plot+monthly.slice(-12).reverse().map(m=>`<div style="display:flex;justify-content:space-between;gap:8px"><small>${ml(m.month)} · ${m.finishes.length}/${m.chances}</small><b>${pct(m.rate)}</b></div>`).join(""))}${detail("🎯 Beliebte Finishfelder",fields.slice(0,8).map(([label,count])=>`<div style="margin:8px 0"><div style="display:flex;justify-content:space-between"><b>${escapeHtml(label)}</b><small>${count}×</small></div>${bar(100*count/total.finishes.length,"#d4b66b")}</div>`).join("")||"<small>Noch keine Finishes.</small>")}${detail("👤 Persönliche Finish-Details",`<div style="display:grid;gap:8px">${playerDetails}</div>`)}`:`<div style="${card}">Noch keine belegten direkten Finishchancen für diese Auswahl.</div>`}${invalid?`<p class="dart-type-note">${invalid} Spieler-Partie(n) wegen widersprüchlicher Wurfdaten nicht gewertet.</p>`:""}<details style="margin-top:12px"><summary style="cursor:pointer;font-size:12px">Wie wird gerechnet?</summary><p class="dart-type-note">Eine Chance ist jeder tatsächlich geworfene Dart, dessen Restwert vor dem Wurf mit einem legalen Einzelpfeil erreichbar ist. Fehlwürfe, andere Treffer und Überwerfen zählen dann als Fehlversuch. Beim Überwerfen wird der Rest auf den Aufnahmestart zurückgesetzt. Erste Chance: erster solcher Dart je Spieler-Partie. Ø Darts: alle tatsächlich geworfenen Pfeile ab der ersten Chance bis null, nur bei beendeten Spieler-Partien. Höchstes Finish: Restwert am Anfang der erfolgreichen Aufnahme. Nicht zu Ende gespielte Partien liefern nur echte Chancen, keine erfundenen Finishes. Cricket und manuelle Ergebnisse ohne Wurfdaten sind ausgeschlossen.</p></details></section>`;
  }

  const analysisViews = {
    scoring: ["Scoring & Form", "Average, Spielstart und Aufnahmen"],
    hits: ["Trefferbild & Genauigkeit", "Trefferzonen, Fehlwürfe und Überwerfen"],
    finishes: ["Checkouts", "Finishes, Finishquote und Entwicklung"],
    sessions: ["Dartabende", "Abendarchiv, persönliche Vergleiche und Kniebeugen"]
  };

  function analysisPlayers() {
    const names = new Set(PLAYERS);
    cachedThrows.forEach(d => { if (d.player) names.add(d.player); });
    fitnessSessions.forEach(r => {
      (Array.isArray(r.session_summary?.players) ? r.session_summary.players : []).forEach(p => { if (p.name) names.add(p.name); });
      (Array.isArray(r.events) ? r.events : []).forEach(e => { if (e.from) names.add(e.from); if (e.to) names.add(e.to); });
    });
    return [...names].sort((a,b) => {
      const ai = PLAYERS.indexOf(a), bi = PLAYERS.indexOf(b);
      return ai >= 0 && bi >= 0 ? ai-bi : ai >= 0 ? -1 : bi >= 0 ? 1 : a.localeCompare(b,"de");
    });
  }

  function playerFilter(players) {
    const buttons = ["all", ...players].map(player => {
      const active = player === "all" ? selectedPlayers === null : selectedPlayers !== null && selectedPlayers.has(player);
      return `<button type="button" aria-pressed="${active}" class="${active?"selected":""}" data-dart-player="${escapeHtml(player)}">${player === "all"?"Alle":`<i style="--dot:${COLORS[player]||"#facc15"}"></i>${escapeHtml(player)}`}</button>`;
    }).join("");
    return `<div class="dart-filter-panel"><div class="dart-control-label">Spieler auswählen</div><div class="dart-throw-filters" aria-label="Spielerfilter"><div>${buttons}</div></div><p class="dart-filter-hint">Einen Spieler antippen, weitere zum Vergleichen hinzufügen.</p></div>`;
  }

  function periodFilter({session=false,label="Zeitraum"} = {}) {
    const current = session ? sessionPeriod : selectedPeriod;
    const attr = session ? "data-dart-session-period" : "data-dart-period";
    return `<div class="dart-period-panel"><div class="dart-control-label">${label}</div><div class="dart-period-controls" aria-label="${label}">${[["all","Gesamt"],["month","Dieser Monat"],["last",session?"Letzter Abend":"Letzte Partie"]].map(([value,label])=>`<button type="button" class="${current===value?"selected":""}" aria-pressed="${current===value}" ${attr}="${value}">${label}</button>`).join("")}</div></div>`;
  }

  const emptyThrows = () => '<div class="dart-throw-empty"><strong>Keine Wurfdaten für diese Auswahl.</strong><span>Die Detaildaten entstehen mit abgeschlossenen WRC-Caller-Partien.</span></div>';

  function scoringDetails(rows) {
    const turns = new Map();
    rows.forEach(d => {
      const key = `${d.game_id}:${d.player}:${d.turn_number}`;
      const visit = turns.get(key) || {score:0,bust:false};
      visit.score += Number(d.scored_value);
      visit.bust ||= Boolean(d.is_bust);
      turns.set(key,visit);
    });
    const turnFavorite = mostCommon(threeDartTotals(rows));
    const bestTurn = Math.max(0,...[...turns.values()].filter(v=>!v.bust).map(v=>v.score));
    return `<section class="dart-visual-insights dart-scoring-extras"><h4>Aufnahmen</h4><p class="dart-content-note">Alle erfassten Caller-Modi</p>${periodFilter({label:"Zeitraum für Aufnahmen & Auszeichnungen"})}${rows.length?`<div class="dart-throw-summary dart-stat-pair"><article><span>Häufigste 3er-Aufnahme</span><strong>${turnFavorite?.[0]??"–"}</strong><small>${turnFavorite?turnFavorite[1]+"× geworfen":"Noch keine volle Aufnahme"}</small></article><article><span>Beste nicht überworfene Aufnahme</span><strong>${bestTurn}</strong><small>Punkte</small></article></div>`:"<p class='dart-content-note'>Keine Aufnahmen in diesem Zeitraum.</p>"}</section>${funAwards(rows)}`;
  }

  function hitsView(rows) {
    if (!rows.length) return emptyThrows();
    const favorite = mostCommon(rows.map(fieldLabel));
    const misses = rows.filter(dart=>fieldLabel(dart)==="Miss").length;
    const positionFavorites = [1,2,3].map(position=>mostCommon(rows.filter(d=>Number(d.dart_position)===position).map(fieldLabel)));
    const hitRanking = [...new Map(rows.map(d=>[fieldLabel(d),0])).keys()]
      .map(label=>[label,rows.filter(d=>fieldLabel(d)===label).length]).sort((a,b)=>b[1]-a[1]).slice(0,8);
    const gameModes = new Map(cachedGames.map(g=>[String(g.id),String(g.mode||"")]));
    const cricketRows = rows.filter(d=>String(gameModes.get(String(d.game_id))||"").includes("Cricket"));
    const cricketHits = cricketRows.filter(d=>[15,16,17,18,19,20,25].includes(Number(d.base_value)));
    const cricketFavorite = mostCommon(cricketHits.map(fieldLabel));
    const cricketMarks = cricketHits.reduce((sum,d)=>sum+Number(d.multiplier),0);
    const typeCounts = [
      ["Single",rows.filter(d=>Number(d.multiplier)===1&&!d.is_miss&&Number(d.base_value)>0).length],
      ["Double",rows.filter(d=>Number(d.multiplier)===2&&!d.is_miss).length],
      ["Triple",rows.filter(d=>Number(d.multiplier)===3&&!d.is_miss).length],
      ["Fehlwürfe",misses]
    ];
    const tripleCount=typeCounts[2][1];
    const funFact=tripleCount?`${tripleCount} Triple-Treffer – ${(tripleCount/rows.length*100).toFixed(1).replace(".",",")}% aller Pfeile.`:misses===0?"Kein einziger Fehlwurf in dieser Auswahl!":`${rows.length-misses} von ${rows.length} Pfeilen trafen ein Feld.`;
    return `
      <div class="dart-throw-summary dart-stat-pair">
        <article><span>Gewertete Pfeile</span><strong>${rows.length.toLocaleString("de-DE")}</strong></article>
        <article><span>Lieblingsfeld</span><strong>${escapeHtml(favorite?.[0]||"–")}</strong><small>${favorite?.[1]||0}× getroffen</small></article>
      </div>
      <div class="dart-board-layout">
        <div><h4>Trefferkarte</h4><p>Kreis antippen: Spieler, Feld und Trefferzahl.</p>${dartboard(rows)}<div id="dartBoardDetail" class="dart-board-detail" aria-live="polite">Kreis antippen für Details</div></div>
        <div class="dart-hit-ranking"><h4>Häufigste Felder</h4>${hitRanking.map(([label,count],index)=>`<div><span>${index+1}. ${escapeHtml(label)}</span><strong>${count}×</strong></div>`).join("")}</div>
      </div>
      <section class="dart-visual-insights">
        <h4>Trefferarten</h4>
        <div class="dart-type-bars">${typeCounts.map(([label,count])=>`<div class="dart-type-row"><span>${label}</span><div class="dart-type-track"><div style="width:${count/rows.length*100}%"></div></div><strong>${count}</strong></div>`).join("")}</div>
        <p class="dart-type-note">${escapeHtml(funFact)}</p>
        <details class="dart-stat-disclosure" data-dart-detail="positions"><summary>Lieblingsfeld je Dart (1, 2 und 3)</summary><div class="dart-position-favorites">${positionFavorites.map((f,i)=>`<article><span>Dart ${i+1}</span><strong>${escapeHtml(f?.[0]||"–")}</strong><small>${f?f[1]+"× getroffen":"Noch offen"}</small></article>`).join("")}</div></details>
      </section>
      ${accuracyProfile(rows)}
      ${cricketRows.length?`<section class="dart-visual-insights"><h4>Cricket</h4><div class="dart-throw-summary dart-cricket-stat-summary"><article><span>Cricket-Pfeile</span><strong>${cricketRows.length.toLocaleString("de-DE")}</strong><small>persönlich protokolliert</small></article><article><span>Cricket-Markierungen</span><strong>${cricketMarks.toLocaleString("de-DE")}</strong><small>Roh-Treffer auf 15–Bull</small></article><article><span>Stärkstes Cricket-Feld</span><strong>${escapeHtml(cricketFavorite?.[0]||"–")}</strong><small>${cricketFavorite?.[1]||0}× getroffen</small></article><article><span>Außerhalb</span><strong>${(cricketRows.length-cricketHits.length).toLocaleString("de-DE")}</strong><small>Darts neben den Cricket-Feldern</small></article></div></section>`:""}`;
  }

  function detailKey(detail) {
    return detail.dataset.dartDetail || detail.querySelector("summary")?.textContent?.trim() || "";
  }

  function render(focusSelector = null) {
    renderLowestRounds();
    const mount = document.getElementById("dartThrowStats");
    if (!mount) return;
    if (!dataReady) {
      mount.innerHTML = loadFailed ? '<div class="dart-throw-empty"><strong>Wurfdaten noch nicht verfügbar.</strong><span>Über ↻ kannst du sie erneut laden.</span></div>' : '<div class="dart-throw-loading">Wurfdaten werden geladen …</div>';
      return;
    }
    const expanded = lastRenderedView === activeView ? new Set([...mount.querySelectorAll("details[open]")].map(detailKey)) : new Set();
    const players = analysisPlayers();
    const rows = filteredThrows();
    const names = [...new Set(cachedThrows.map(d => d.player))].filter(p => selectedPlayers===null || selectedPlayers.has(p));
    const [title,subtitle] = analysisViews[activeView];
    let body;
    if (activeView==="scoring") body = averageChart()+scoringDetails(rows);
    else if (activeView==="hits") body = periodFilter()+hitsView(rows);
    else if (activeView==="finishes") body = checkoutGapPodium()+checkoutAchievements()+periodFilter()+finishProfile(rows,names);
    else body = (window.WRCDartFitness?.archive(fitnessSessions,selectedPlayers)||"")+
      '<div class="dart-session-fitness">'+periodFilter({session:true,label:"Zeitraum für Kniebeugen"})+(window.WRCDartFitness?.stats(fitnessSessions,selectedPlayers,sessionPeriod)||"")+'</div>';

    mount.innerHTML = `<section class="dart-throw-stats" data-dart-analysis-view="${activeView}">
      <h3 class="dart-content-heading">${title}</h3><p class="dart-content-note">${subtitle}</p>
      ${playerFilter(players)}
      <div class="dart-analysis-body">${body}</div>
    </section>`;
    lastRenderedView = activeView;
    mount.querySelectorAll("details").forEach(d => { if (expanded.has(detailKey(d))) d.open=true; });
    bind(mount);
    if(focusSelector) mount.querySelector(focusSelector)?.focus({preventScroll:true});
  }

  function bind(mount) {
    const preserveFocus = (attr,value) => render(`[${attr}="${CSS.escape(String(value))}"]`);
    mount.querySelectorAll("[data-gap-mode]").forEach(button => button.addEventListener("click", () => { checkoutGapMode=button.dataset.gapMode; preserveFocus("data-gap-mode",checkoutGapMode); }));
    mount.querySelectorAll("[data-gap-game]").forEach(button => button.addEventListener("click", () => openGapGame(button.dataset.gapGame,button)));
    mount.querySelectorAll("[data-achievement-game]").forEach(button=>button.addEventListener("click",()=>openAchievementGame(button.dataset.achievementGame,button)));
    mount.querySelectorAll("[data-average-window]").forEach(button => button.addEventListener("click", () => { averageWindow = button.dataset.averageWindow; preserveFocus("data-average-window",averageWindow); }));
    mount.querySelectorAll("[data-average-view]").forEach(button => button.addEventListener("click", () => { averageView = button.dataset.averageView; preserveFocus("data-average-view",averageView); }));
    mount.querySelectorAll("[data-opening-count]").forEach(button => button.addEventListener("click", () => { openingCount = Number(button.dataset.openingCount) === 12 ? 12 : 9; preserveFocus("data-opening-count",openingCount); }));
    mount.querySelectorAll("[data-dart-player]").forEach(button => button.addEventListener("click", () => {
      const player = button.dataset.dartPlayer;
      if (player === "all") selectedPlayers = null;
      else if (selectedPlayers === null) selectedPlayers = new Set([player]);
      else {
        const next = new Set(selectedPlayers);
        if(next.has(player)) next.delete(player); else next.add(player);
        selectedPlayers = next.size===0 || next.size===analysisPlayers().length ? null : next;
      }
      preserveFocus("data-dart-player",player);
    }));
    mount.querySelectorAll("[data-dart-period]").forEach(button => button.addEventListener("click", () => {
      selectedPeriod = button.dataset.dartPeriod;
      preserveFocus("data-dart-period",selectedPeriod);
    }));
    mount.querySelectorAll("[data-dart-session-period]").forEach(button => button.addEventListener("click", () => {
      sessionPeriod = button.dataset.dartSessionPeriod;
      preserveFocus("data-dart-session-period",sessionPeriod);
    }));
    mount.querySelectorAll(".dart-hit-bubble, .dart-miss-marker").forEach(bubble => {
      const showDetail = () => {
        const detail = document.getElementById("dartBoardDetail");
        if (detail) detail.textContent = bubble.dataset.detail;
      };
      bubble.addEventListener("click", showDetail);
      if (bubble.matches(".dart-hit-bubble")) bubble.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); showDetail(); }
      });
    });
  }

  function load() {
    const mount = document.getElementById("dartThrowStats");
    if (!mount || typeof supabaseClient === "undefined") return;
    if (loadPromise) return loadPromise;
    if (!dataReady) { loadFailed=false; render(); }
    loadPromise = (async () => {
      try {
        [cachedThrows, cachedGames] = await Promise.all([
          fetchAll("dart_throws", "id,game_id,player,turn_number,dart_position,base_value,multiplier,scored_value,is_miss,is_bust,created_at", "id"),
          fetchAll("dart_games", "id,game_date,mode,created_at,dart_results(player,place)", "id")
        ]);
        cachedGames.sort((a,b)=>String(b.created_at||"").localeCompare(String(a.created_at||""))||String(b.id).localeCompare(String(a.id),"de",{numeric:true}));
        const replay=replayCheckoutGames(cachedGames,cachedThrows,true);
        checkoutGaps=replay.gaps; checkoutFinishes=replay.finishes;
        lowestRounds=lowestRoundGroups(replay.scoringRounds);
        try { fitnessSessions=await fetchAll("dart_fitness_sessions","id,ended_at,events,session_summary","ended_at"); } catch(e) { console.warn(e); }
        dataReady=true; loadFailed=false;
        render();
      } catch (error) {
        console.error("DART THROW STATS ERROR:", error);
        dataReady=false; loadFailed=true;
        render();
      } finally { loadPromise=null; }
    })();
    return loadPromise;
  }

  window.WRCDartStatsView = view => {
    if (!analysisViews[view]) return;
    activeView=view;
    if (lastRenderedView!==view || !dataReady) render();
  };
  window.WRCDartStatsSelectPlayer = player => {
    selectedPlayers = player ? new Set([String(player)]) : null;
    if (dataReady) render();
  };

  window.WRCLoadDartThrowStats = load;
  window.addEventListener("wrc:dart-game-saved", load);
  document.getElementById("dartStatsReload")?.addEventListener("click", load);
})();
