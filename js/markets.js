/*
  Markets dashboard.

  Daily futures returns and strategy results come from data/markets-data.js,
  written by lab/markets.py. Everything on the page is recomputed in the
  browser for the period chosen in the filter row. Live charts are TradingView
  widgets, which load from tradingview.com.
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors;
  var INST = { ES: "#7d92ff", NQ: "#e24d8b", GC: "#bd933c", SI: "#00a888" };
  var SHORT = { ES: "S&P 500 (ES)", NQ: "Nasdaq 100 (NQ)", GC: "Gold (GC)", SI: "Silver (SI)" };
  var STRAT = { hold: "#00a888", volman: "#7d92ff", equalrisk: "#bd933c", trend: "#e24d8b", relval: "#9887ef" };
  var ANN = 252, token = 0;

  /* ---------- statistics ---------- */
  function mean(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s / a.length; }
  function sd(a) { var m = mean(a), s = 0; for (var i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m); return Math.sqrt(s / (a.length - 1)); }
  function corr(a, b) {
    var ma = mean(a), mb = mean(b), sab = 0, sa = 0, sb = 0;
    for (var i = 0; i < a.length; i++) { sab += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) * (a[i] - ma); sb += (b[i] - mb) * (b[i] - mb); }
    return sab / Math.sqrt(sa * sb);
  }
  function growth(r) { var out = [100], v = 100; for (var i = 0; i < r.length; i++) { v *= 1 + r[i]; out.push(v); } return out; }
  function drawdown(r) { var v = 1, peak = 1, out = []; for (var i = 0; i < r.length; i++) { v *= 1 + r[i]; if (v > peak) peak = v; out.push((v / peak - 1) * 100); } return out; }
  function summary(r) {
    var m = mean(r), s = sd(r), dd = drawdown(r), k3 = 0, k4 = 0, tail = 0;
    for (var i = 0; i < r.length; i++) { var z = (r[i] - m) / s; k3 += z * z * z; k4 += z * z * z * z; if (Math.abs(z) > 3) tail++; }
    return { ret: m * ANN * 100, vol: s * Math.sqrt(ANN) * 100, sharpe: (m / s) * Math.sqrt(ANN), mdd: Math.min.apply(null, dd),
      worst: Math.min.apply(null, r) * 100, best: Math.max.apply(null, r) * 100, skew: k3 / r.length, kurt: k4 / r.length - 3, tail: tail, n: r.length };
  }
  function rolling(a, b, w) { var out = []; for (var i = 0; i < a.length; i++) out.push(i < w - 1 ? null : corr(a.slice(i - w + 1, i + 1), b.slice(i - w + 1, i + 1))); return out; }
  function kde(xs, grid) {
    var s = sd(xs), n = xs.length, bw = 1.06 * s * Math.pow(n, -0.2), norm = 1 / (n * bw * Math.sqrt(2 * Math.PI));
    return grid.map(function (g) { var t = 0; for (var i = 0; i < n; i++) { var u = (g - xs[i]) / bw; t += Math.exp(-0.5 * u * u); } return t * norm; });
  }
  function signed(x, d) { return (x > 0 ? "+" : x < 0 ? "-" : "") + num(Math.abs(x), d); }

  /* ---------- TradingView widgets ---------- */
  // The live site uses TradingView widgets here. A private page can't load them, so the same
  // slots are drawn from the page's own closing prices.
  var TV_SYMBOLS = [
    { id: "ES", label: "S&P 500 futures" }, { id: "NQ", label: "Nasdaq 100 futures" }, { id: "GC", label: "Gold futures" }, { id: "SI", label: "Silver futures" },
    { id: "EUR", label: "EUR/USD" }, { id: "GBP", label: "GBP/USD" }, { id: "JPY", label: "USD/JPY" }, { id: "CHF", label: "USD/CHF" }, { id: "AUD", label: "AUD/USD" }, { id: "CAD", label: "USD/CAD" }
  ];
  var FLIP = { JPY: 1, CHF: 1, CAD: 1 };
  function series(id) {
    var P = window.PAIRS, M = window.MARKETS;
    if (P.fut_close[id]) return { d: M.dates, v: P.fut_close[id], dp: id === "SI" ? 2 : id === "GC" ? 1 : 2 };
    return { d: P.fx.dates, v: FLIP[id] ? P.fx.px[id].map(function (x) { return 1 / x; }) : P.fx.px[id], dp: id === "JPY" ? 2 : 4 };
  }
  function pct(a, b) { var c = 100 * (a / b - 1); return signed(c, 2) + "%"; }
  function tapeSlot(slot) {
    function run() {
      return TV_SYMBOLS.map(function (s) {
        var x = series(s.id), n = x.v.length - 1, up = x.v[n] >= x.v[n - 1];
        return h("span", {}, [s.label, h("b", { text: num(x.v[n], x.dp) }), h("i", { class: up ? "up" : "dn", text: pct(x.v[n], x.v[n - 1]) })]);
      });
    }
    slot.textContent = "";
    var second = h("div", { "aria-hidden": "true" }, run()); second.style.display = "inline-block";
    var first = h("div", {}, run()); first.style.display = "inline-block";
    slot.appendChild(h("div", { class: "tape", "aria-label": "Latest closing prices and one-day changes" }, [h("div", { class: "tape-run" }, [first, second])]));
  }
  function crossSlot(slot) {
    var F = window.PAIRS.fx, C2 = ["EUR", "USD", "JPY", "GBP", "CHF", "AUD", "CAD"], n = F.dates.length - 1;
    function usd(c, i) { return c === "USD" ? 1 : F.px[c][i]; }
    var body = C2.map(function (a) {
      return h("tr", {}, [h("th", { scope: "row", text: a })].concat(C2.map(function (b) {
        if (a === b) return h("td", { text: "" });
        var now = usd(a, n) / usd(b, n), was = usd(a, n - 1) / usd(b, n - 1);
        return h("td", { class: now >= was ? "up" : "dn", text: num(now, now > 20 ? 2 : now < 0.05 ? 5 : 4) });
      })));
    });
    slot.textContent = "";
    slot.appendChild(h("div", { class: "table-wrap xr" }, [h("table", { class: "data" }, [h("thead", {}, [h("tr", {}, [h("th", { text: "" })].concat(C2.map(function (c) { return h("th", { scope: "col", text: c }); })))]), h("tbody", {}, body)])]));
    slot.appendChild(h("p", { class: "plot-cap", text: "One unit of the row currency in the column currency. Green rose on the day, red fell. Federal Reserve noon rates." }));
  }
  var chartRange = "All";
  function chartSlot(slot, id) {
    var K = window.LabKit, C = K.colors, x = series(id), n = x.v.length, name = TV_SYMBOLS.filter(function (s) { return s.id === id; })[0].label;
    var SPAN = { "3M": 63, "6M": 126, "1Y": 252, "3Y": 756, "All": n };
    function avg(w) { var o = [], s = 0; for (var i = 0; i < n; i++) { s += x.v[i]; if (i >= w) s -= x.v[i - w]; o.push(i < w - 1 ? null : s / w); } return o; }
    var a50 = avg(50), a200 = avg(200), box = h("div", { class: "plot" }), title = h("h3", { class: "plot-title" });
    box.style.height = K.scaled(400) + "px";
    slot.textContent = "";
    slot.appendChild(h("div", { class: "controls" }, [K.seg("Range", Object.keys(SPAN).map(function (k) { return { id: k, label: k }; }), chartRange, function (k) { chartRange = k; paint(); })]));
    slot.appendChild(h("div", { class: "viz" }, [title, box]));
    function paint() {
      var a = Math.max(0, n - SPAN[chartRange]), d = x.d.slice(a), v = x.v.slice(a), up = v[v.length - 1] >= v[0], col = up ? "#00a888" : "#e24d8b";
      title.textContent = name + ": " + num(v[v.length - 1], x.dp) + ", " + pct(v[v.length - 1], v[0]) + " since " + d[0];
      K.plot(box, [
        { x: d, y: v, mode: "lines", name: "Close", line: { color: col, width: 2.2 }, hovertemplate: "%{y:.4~f}<extra>Close</extra>" },
        { x: d, y: a50.slice(a), mode: "lines", name: "50-day average", line: { color: C.GOLD, width: 1.4 }, hovertemplate: "%{y:.4~f}<extra>50-day</extra>" },
        { x: d, y: a200.slice(a), mode: "lines", name: "200-day average", line: { color: C.BLUE, width: 1.4, dash: "dash" }, hovertemplate: "%{y:.4~f}<extra>200-day</extra>" }
      ], { margin: { r: 20 } });
    }
    paint();
  }
  function tv(slot, file, config) {
    if (file.indexOf("ticker-tape") >= 0) return tapeSlot(slot);
    if (file.indexOf("cross-rates") >= 0) return crossSlot(slot);
    if (file.indexOf("advanced-chart") >= 0) return chartSlot(slot, config.symbol);
    slot.textContent = "";
    slot.appendChild(h("p", { class: "fig-text" }, ["The live calendar runs on the public site. ", h("a", { class: "link", href: "https://wownicko123.github.io/#macro", target: "_blank", rel: "noopener", text: "Open the calendar" })]));
  }

  /* ---------- the dashboard ---------- */
  function build(root) {
    var M = window.MARKETS, D = M.dates, N = D.length, codes = M.codes;
    var R = {};
    codes.forEach(function (c) { R[c] = M.ret[c].map(function (v) { return v / 1e5; }); });
    var S = M.strategies.map(function (s) { return { id: s.id, label: s.label, desc: s.desc, grid: s.grid, is: s.is, oos: s.oos, r: s.ret.map(function (v) { return v / 1e5; }) }; });
    var last12 = Math.max(0, N - 252);
    var PERIODS = [
      { id: "all", label: D[0].slice(0, 4) + " to " + D[N - 1].slice(0, 4), a: 0, b: N },
      { id: "is", label: D[0].slice(0, 4) + " to " + D[M.oos_start - 1].slice(0, 4), a: 0, b: M.oos_start },
      { id: "oos", label: D[M.oos_start].slice(0, 4) + " to " + D[N - 1].slice(0, 4), a: M.oos_start, b: N },
      { id: "year", label: "Last 12 months of data", a: last12, b: N }
    ];
    var period = PERIODS[0], ddCode = "ES";

    // live tape
    var tape = h("div", { class: "tv-slot" });
    root.appendChild(tape);
    tv(tape, "embed-widget-ticker-tape.js", { symbols: TV_SYMBOLS, showSymbolLogo: true, isTransparent: true, displayMode: "adaptive", colorTheme: "dark", locale: "en" }, 78);

    // latest closes
    var sL = K.fig(root, "Where things stand", "Closing prices and price changes for the nearest futures contract, and dollar rates for the currencies. Volatility is over the last 60 trading days, annualised.");
    (function () {
      var F = window.PAIRS, rows = [];
      function row(name, dates, v, dp) {
        var n = v.length - 1, y0 = 0, i, pk = -Infinity, lr = [];
        for (i = 0; i <= n; i++) if (dates[i].slice(0, 4) < dates[n].slice(0, 4)) y0 = i;
        for (i = n - 251; i <= n; i++) pk = Math.max(pk, v[i]);
        for (i = n - 59; i <= n; i++) lr.push(Math.log(v[i] / v[i - 1]));
        function ch(k) { return signed(100 * (v[n] / v[k] - 1), 1) + "%"; }
        rows.push({ cells: [name, num(v[n], dp), ch(n - 1), ch(n - 21), ch(y0), num(sd(lr) * Math.sqrt(ANN) * 100, 0) + "%", signed(100 * (v[n] / pk - 1), 1) + "%", dates[n].slice(5)] });
      }
      codes.forEach(function (c) { row(SHORT[c], D, F.fut_close[c], c === "SI" ? 2 : 0); });
      F.fx.codes.forEach(function (c) { row(c + "/USD", F.fx.dates, F.fx.px[c], c === "JPY" ? 5 : 4); });
      var t = K.table(["Market", "Last", "1 day", "21 days", "2026 so far", "Volatility", "From 1-year high", "Date"], rows);
      t.classList.add("latest"); sL.appendChild(t);
    })();

    root.setAttribute("data-link", "page");
    var s0 = K.fig(root, "A thousand futures from now", "Pick a market and a date. Each thin line is one simulated path for the next 20 trading days: gold paths end lower, pale paths end higher. The white line shows what actually happened next, and the chart steps forward through time on its own. Pause it, or move the date, to study one forecast. Latest forecast jumps to the newest close, where the next 20 days have not happened yet.");
    var fanSlot = h("div", { class: "fan" }); s0.appendChild(fanSlot);
    window.Fan.mount(fanSlot);

    var sB = K.fig(root, "What beats buy and hold here, and what does not", "Buying and holding is a hard benchmark, and most trading rules lose to it. Not all do. This is every strategy tested on this site, each against buy and hold over the same days and after costs.");
    window.Swarm.scoreboard(sB);

    var sWn = K.fig(root, "Watch the winners run", "A simulation of each strategy in that table that has beaten buy and hold, over its whole record or part of it, replayed up to December 2026 day by day against buy and hold over the same days. Choose a strategy and press play. The two lines grow together, and the panels underneath show the lead as it opens and how far each has fallen from its peak.");
    var wnSlot = h("div", { class: "lab protect winners" }); wnSlot.setAttribute("data-link", "group"); sWn.appendChild(wnSlot);
    window.LazyLabs.mount(wnSlot, function(slot){window.Winners.mount(slot);}, "Replay the strategies that beat their matched benchmark");

    var sPr = K.fig(root, "Buy and hold, with protection", "If buying and holding wins most of the time, the useful question is not how to beat it but how to survive its worst years. The oldest answer is a trend filter: hold the market, and step aside when its long-run average is crossed to the downside. This is that rule, backtested on futures back to 1991 and run in your browser. Choose a market, pick one of the three standard versions or set your own averages, and everything below recomputes.");
    var prSlot = h("div", { class: "lab protect trend" }); prSlot.setAttribute("data-link", "group"); sPr.appendChild(prSlot);
    window.LazyLabs.mount(prSlot, function(slot){window.Protect.mount(slot);}, "Compare buy and hold with trend protection");

    var sPa = K.fig(root, "Two AI-written strategies that beat buy and hold in a published test", "In 2026 a research group had four language models write 40 trading strategies and scored them on 2023 and 2024. Two beat buy and hold. This section applies those two to the markets on this page, first over the paper's own window and then over the full history, and scores them the way the paper did.");
    var paSlot = h("div", { class: "lab protect paper" }); paSlot.setAttribute("data-link", "group"); sPa.appendChild(paSlot);
    window.LazyLabs.mount(paSlot, function(slot){window.Paper.mount(slot);}, "Reconstruct two published AI-written rules");

    var sCl = K.fig(root, "When diversification disappears", "Holding many markets only spreads risk while they move differently. A quant's check for that is to take the correlations between them over the last month and ask how much of all the movement a single factor explains. When the answer is most of it, a portfolio of twelve things is really a portfolio of one. Press play to watch 26 years of it: each market is a hill, and the hills merge when the markets do.");
    var clSlot = h("div", { class: "lab protect collapse" }); sCl.appendChild(clSlot);
    window.LazyLabs.mount(clSlot, function(slot){window.Collapse.mount(slot);}, "Watch correlation reshape the diversification surface");

    var sMo = K.fig(root, "World indices: a momentum map on weekly and monthly charts", "A momentum map places every market by two numbers: how its trend compares with the rest, and whether that trend is strengthening or fading. Markets travel around it, from Improving to Leading to Weakening to Lagging. This one is built for fifteen world share indices on weekly and monthly bars. Press play to watch them rotate, then see below whether the map says anything about what happens next.");
    var moSlot = h("div", { class: "lab protect momentum" }); sMo.appendChild(moSlot);
    window.LazyLabs.mount(moSlot, function(slot){window.Momentum.mount(slot);}, "Explore the world momentum map");

    var sWc = K.fig(root, "World indices: how much diversification is there?", "The same surface as the twelve markets above, drawn for the fifteen world share indices on weekly returns. Each index is a hill, and the hills merge when the indices move as one. Spreading money across countries feels diversified. This measures how diversified it is, and when that fails.");
    var wcSlot = h("div", { class: "lab protect worlddiv" }); sWc.appendChild(wcSlot);
    window.LazyLabs.mount(wcSlot, function(slot){window.Collapse.mount(slot, { key: "WORLDCOLLAPSE", src: "data/world-collapse-data.js" });}, "Explore global equity diversification");

    var sDi = K.fig(root, "Where NQ should be: trading the gap between two index futures", "ES and NQ respond to mostly the same news, so what ES has just done says where NQ ought to be. When NQ strays, the trade is to bet on it coming back. This is that strategy at an hourly clock: the surface shows the gap as it opens and closes, and the test below says whether closing it paid.");
    var diSlot = h("div", { class: "lab protect disloc" }); sDi.appendChild(diSlot);
    window.LazyLabs.mount(diSlot, function(slot){window.Disloc.mount(slot);}, "Replay the gap between two index futures");

    var sW = K.fig(root, "A swarm of pattern-reading agents, backtested live", "Four agents each read the chart through one school of pattern trading: ICT liquidity sweeps and fair value gaps, LIT inducement, Elliott wave, and the Hunt volatility funnel. A risk officer sizes every trade from the distance to its stop. A head of desk weighs the agents by how well each has done lately and takes a trade when enough trust lines up. Press play to watch the backtest run day by day: the patterns as they were seen, the messages between agents, each entry, stop and exit, and the results of every possible desk moving on the surface below.");
    var swSlot = h("div", { class: "lab swarm" }); sW.appendChild(swSlot);
    window.LazyLabs.mount(swSlot, function(slot){window.Swarm.mount(slot);}, "Follow a team of pattern-reading agents");

    var sTm = K.fig(root, "The desk, rebuilt: many ideas per method and a chain of command", "The swarm above lost for two reasons that were not the methods' fault. Each school of chart reading was cut down to one drawing, and it was drawn on daily bars. This version gives every method a family of drawings on daily and weekly bars, lets each analyst trade only those that have worked, and passes their views through the organisation described in the TradingAgents paper: analysts, then researchers arguing for and against, then a trader, a risk team and a fund manager. Press play to watch the desk decide, week by week.");
    var tmSlot = h("div", { class: "lab protect team" }); tmSlot.setAttribute("data-link", "group"); sTm.appendChild(tmSlot);
    window.LazyLabs.mount(tmSlot, function(slot){window.Team.mount(slot);}, "Watch the rebuilt desk make decisions");

    var sOr = K.fig(root, "Does orchestrating agents pay? Two studies from 2026, tested", "The rebuilt desk above is narrowly ahead of buy and hold, so the idea deserves a second look. These are two recent ways of organising a team of agents, run on this page's data with every setting fixed in advance. One came out ahead of the S&P 500 for the risk it took, and one did not.");
    var orSlot = h("div", { class: "lab protect team" }); orSlot.setAttribute("data-link", "group"); sOr.appendChild(orSlot);
    window.LazyLabs.mount(orSlot, function(slot){window.Orchestration.mount(slot);}, "Replay the selector agent's decisions");

    // one filter row for everything computed below
    var bar = h("div", { class: "filter" }, [h("span", { class: "filter-label", text: "Period" }), K.seg("Period", PERIODS, period.id, function (id) { period = PERIODS.filter(function (p) { return p.id === id; })[0]; draw(); })]);
    root.appendChild(bar);
    var range = h("p", { class: "fig-text" });
    root.appendChild(range);

    var s1 = K.fig(root, "Four markets at a glance", "Returns are futures excess returns, corrected for contract rolls. Sharpe is return per unit of risk.");
    var t1 = h("div"); s1.appendChild(t1);
    var b1 = K.box(s1, 340);

    var pair = ["ES", "NQ"], WIN = 60;
    var s2 = K.fig(root, "Correlation", "Equity index futures move almost as one. The metals move with each other and only weakly with equities. Click any cell of the matrix to study that pair: the rolling chart and the density map below both follow it.");
    s2.appendChild(h("div", { class: "controls" }, [K.seg("Rolling window", [{ id: 20, label: "20 days" }, { id: 60, label: "60 days" }, { id: 120, label: "120 days" }, { id: 250, label: "250 days" }], WIN, function (w) { WIN = w; drawPair(); })]));
    var g2 = h("div", { class: "plot-grid" }); s2.appendChild(g2);
    var c2a = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: "Correlation of daily returns. Click a cell" })]), b2a = h("div", { class: "plot" }); b2a.style.height = K.scaled(340) + "px"; c2a.appendChild(b2a); g2.appendChild(c2a);
    var t2b = h("h3", { class: "plot-title", text: "Rolling correlation" });
    var c2b = h("div", { class: "viz" }, [t2b]), b2b = h("div", { class: "plot" }); b2b.style.height = K.scaled(340) + "px"; c2b.appendChild(b2b); g2.appendChild(c2b);

    var s3 = K.fig(root, "Return densities", "The filled area is the distribution of daily returns. The dashed line is a normal curve with the same mean and volatility. Real markets have a sharper peak and fatter tails than the normal curve allows.");
    var g3 = h("div", { class: "plot-grid" }); s3.appendChild(g3);
    var dens = codes.map(function (c) {
      var cell = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: SHORT[c] })]), b = h("div", { class: "plot" }), cap = h("p", { class: "plot-cap" });
      b.style.height = K.scaled(210) + "px"; cell.appendChild(b); cell.appendChild(cap); g3.appendChild(cell);
      return { b: b, cap: cap };
    });

    var s4 = K.fig(root, "Two markets, day by day", "Every dot is one day: one market's return against the other's. Contours enclose where days are most concentrated, and the tighter the ridge, the stronger the link. Press play to watch a 250-day window roll through the sample and the relationship breathe.");
    var jointMode = "all", jointEnd = 250, jointTimer = null;
    var jPlay = h("button", { class: "mini-btn", type: "button", text: "Play a rolling year" });
    var jSl = UI.slider("mk-joint", "Window ends", 250, N - 1, 5, N - 1, function (v) { return D[v]; });
    var jAll = h("button", { class: "mini-btn ghost", type: "button", text: "Show the whole period" });
    s4.appendChild(h("div", { class: "controls" }, [jPlay, jAll, jSl.wrap]));
    var b4 = K.box(s4, 440), cap4 = h("p", { class: "fig-text" }); s4.appendChild(cap4);
    jSl.input.addEventListener("input", function () { jointMode = "roll"; jointEnd = +jSl.input.value; jSl.set(jointEnd); drawJoint(); });
    jAll.addEventListener("click", function () { jointMode = "all"; if (jointTimer) { clearInterval(jointTimer); jointTimer = null; jPlay.textContent = "Play a rolling year"; } drawJoint(); });
    jPlay.addEventListener("click", function () {
      if (jointTimer) { clearInterval(jointTimer); jointTimer = null; jPlay.textContent = "Play a rolling year"; return; }
      jPlay.textContent = "Pause"; jointMode = "roll"; if (jointEnd >= N - 1) jointEnd = 250;
      jointTimer = setInterval(function () {
        if (!b4.isConnected) { clearInterval(jointTimer); jointTimer = null; return; }
        jointEnd = Math.min(N - 1, jointEnd + 10); jSl.input.value = jointEnd; jSl.set(jointEnd); drawJoint();
        if (jointEnd >= N - 1) { clearInterval(jointTimer); jointTimer = null; jPlay.textContent = "Play a rolling year"; }
      }, 220);
      K.addTimer(jointTimer);
    });

    var PR = window.PAIRS, pairId = "GC/SI";
    var s8 = K.fig(root, "Cross pairs", "A cross is one market priced in another: gold in ounces of silver, the Nasdaq in units of the S&P, the euro in pounds. The question for each is whether the ratio wanders freely or keeps returning to a level, because only the second kind can be traded as a pair.");
    var pSel = h("select", { id: "mk-pair", class: "select" });
    [["futures", "Futures ratios"], ["fx", "Currency crosses"]].forEach(function (g) {
      var og = h("optgroup", { label: g[1] });
      PR.pairs.filter(function (x) { return x.kind === g[0]; }).forEach(function (x) { og.appendChild(h("option", { value: x.name, text: x.name })); });
      pSel.appendChild(og);
    });
    pSel.value = pairId;
    pSel.addEventListener("change", function () { pairId = pSel.value; drawCross(); });
    s8.appendChild(h("div", { class: "controls" }, [h("label", { class: "ctrl-select", for: "mk-pair" }, [h("span", { text: "Pair" }), pSel])]));
    var crossTiles = h("div", { class: "stats" }); s8.appendChild(crossTiles);
    var g8 = h("div", { class: "plot-grid" }); s8.appendChild(g8);
    var t8a = h("h3", { class: "plot-title" }), c8a = h("div", { class: "viz" }, [t8a]), b8a = h("div", { class: "plot" }); b8a.style.height = K.scaled(340) + "px"; c8a.appendChild(b8a); g8.appendChild(c8a);
    var c8b = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: "Distance from its one-year average, in standard deviations" })]), b8b = h("div", { class: "plot" }); b8b.style.height = K.scaled(340) + "px"; c8b.appendChild(b8b); g8.appendChild(c8b);
    var cap8 = h("p", { class: "fig-text" }); s8.appendChild(cap8);
    s8.appendChild(h("h3", { class: "lead-sub", text: "Every pair, tested" }));
    s8.appendChild(K.table(["Pair", "Correlation of the legs", "Hedge ratio", "ADF p-value", "Mean-reverting?", "Half-life", "Now"], PR.pairs.map(function (x) {
      return { hot: x.adf_p < 0.05, cells: [x.name, num(x.corr, 2), num(x.beta, 2), x.adf_p < 0.001 ? "under 0.001" : num(x.adf_p, 3), x.adf_p < 0.05 ? "Yes, at 5%" : "Not shown", x.adf_p < 0.05 && x.half_life ? num(x.half_life, 0) + " days" : "", signed(x.z, 1) + " sd"] };
    })));
    var g8b = h("div", { class: "plot-grid" }); s8.appendChild(g8b);
    var c8c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: "How the dollar pairs move together, " + PR.fx.from.slice(0, 4) + " to " + PR.fx.to.slice(0, 4) })]), b8c = h("div", { class: "plot" }); b8c.style.height = K.scaled(340) + "px"; c8c.appendChild(b8c); g8b.appendChild(c8c);
    var c8d = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: "Cross rates, " + PR.fx.to })]), tvX = h("div", { class: "tv-slot" }); c8d.appendChild(tvX); g8b.appendChild(c8d);
    tv(tvX, "embed-widget-forex-cross-rates.js", { width: "100%", height: 400, currencies: ["EUR", "USD", "JPY", "GBP", "CHF", "AUD", "CAD"], isTransparent: true, colorTheme: "dark", locale: "en" }, 400);

    function crossSeries(x) {
      if (x.kind === "futures") return { dates: D, v: PR.fut_close[x.a].map(function (v, i) { return v / PR.fut_close[x.b][i]; }) };
      return { dates: PR.fx.dates, v: PR.fx.px[x.a].map(function (v, i) { return v / PR.fx.px[x.b][i]; }) };
    }
    function drawCross() {
      var x = PR.pairs.filter(function (q) { return q.name === pairId; })[0], cs = crossSeries(x), n = cs.v.length, W = 250;
      var mu = [], up = [], dn = [], z = [], lg = cs.v.map(Math.log), sum = 0, sq = 0;
      for (var i = 0; i < n; i++) {
        sum += lg[i]; sq += lg[i] * lg[i];
        if (i >= W) { sum -= lg[i - W]; sq -= lg[i - W] * lg[i - W]; }
        if (i < W - 1) { mu.push(null); up.push(null); dn.push(null); z.push(null); continue; }
        var m = sum / W, sdv = Math.sqrt(Math.max(1e-12, sq / W - m * m));
        mu.push(Math.exp(m)); up.push(Math.exp(m + 2 * sdv)); dn.push(Math.exp(m - 2 * sdv)); z.push((lg[i] - m) / sdv);
      }
      t8a.textContent = x.name + ", with its one-year average and a two standard deviation band";
      K.plot(b8a, [
        { x: cs.dates, y: up, mode: "lines", line: { width: 0 }, hoverinfo: "skip", showlegend: false },
        { x: cs.dates, y: dn, mode: "lines", line: { width: 0 }, fill: "tonexty", fillcolor: "rgba(189,147,60,0.14)", name: "Two standard deviations", hoverinfo: "skip" },
        { x: cs.dates, y: mu, mode: "lines", line: { color: C.GOLD, width: 1.5, dash: "dash" }, name: "One-year average", hovertemplate: "%{y:.4g}<extra>average</extra>" },
        { x: cs.dates, y: cs.v, mode: "lines", line: { color: C.ICE, width: 2 }, name: x.name, hovertemplate: "%{y:.4g}<extra>" + x.name + "</extra>" }
      ], { margin: { r: 20 } });
      K.plot(b8b, [{ x: cs.dates, y: z, mode: "lines", line: { color: C.BLUE, width: 1.8 }, fill: "tozeroy", fillcolor: "rgba(125,146,255,0.14)", name: "z-score", hovertemplate: "%{y:+.2f} sd<extra></extra>" }], {
        showlegend: false, yaxis: K.axis({ range: [-4.5, 4.5], zeroline: true, zerolinecolor: C.AXIS }),
        shapes: [2, -2].map(function (v) { return { type: "line", xref: "paper", x0: 0, x1: 1, y0: v, y1: v, line: { color: C.GOLD, width: 1, dash: "dash" } }; }) });
      crossTiles.textContent = "";
      crossTiles.appendChild(K.stat("Legs move together", num(x.corr, 2), "correlation of daily returns"));
      crossTiles.appendChild(K.stat("Hedge ratio", num(x.beta, 2), x.a + " moved this much per 1% in " + x.b));
      crossTiles.appendChild(K.stat("Mean reversion test", "p = " + (x.adf_p < 0.001 ? "<0.001" : num(x.adf_p, 3)), x.adf_p < 0.05 ? "the ratio reverts" : "no evidence it reverts"));
      crossTiles.appendChild(K.stat("Half-life of a gap", x.adf_p < 0.05 && x.half_life ? num(x.half_life, 0) + " days" : "n/a", "from an AR(1) fit"));
      crossTiles.appendChild(K.stat("Where it stands", signed(x.z, 1) + " sd", "against its one-year average"));
      var rev = PR.pairs.filter(function (q) { return q.adf_p < 0.05; }).map(function (q) { return q.name; });
      cap8.textContent = (x.adf_p < 0.05 ? x.name + " passes the test: gaps from its average have closed, half of one in about " + num(x.half_life, 0) + " trading days. " :
        x.name + " does not pass. Two markets can be highly correlated day to day and still drift apart for years, which is exactly what makes a pairs trade on it dangerous. ") +
        "Of the " + PR.pairs.length + " pairs here, " + (rev.length ? rev.join(" and ") + " show" + (rev.length === 1 ? "s" : "") + " reliable mean reversion" : "none shows reliable mean reversion") +
        " over this sample. Futures ratios run from " + D[0] + " to " + D[N - 1] + "; currency crosses from " + PR.fx.from + " to " + PR.fx.to + ".";
    }

    var s5 = K.fig(root, "Drawdowns", "How far below its previous peak each market sat.");
    s5.appendChild(h("div", { class: "controls" }, [K.seg("Market", codes.map(function (c) { return { id: c, label: SHORT[c] }; }), ddCode, function (id) { ddCode = id; drawDD(); })]));
    var b5 = K.box(s5, 260);

    var s6 = K.fig(root, "Strategies, in sample and out",
      "Five rules, from a plain benchmark to a relative-value trade. Settings were chosen on " + PERIODS[1].label + " only, then every rule ran untouched through " + PERIODS[2].label + ". Positions use the previous day's information, trading costs " + num(M.cost_bp) + " basis point of notional, and rules two to five target " + num(M.target_vol * 100) + "% volatility.");
    var b6 = K.box(s6, 360);
    var t6 = h("div"); s6.appendChild(t6);
    s6.appendChild(h("dl", { class: "roles strat-list" }, S.map(function (s) { return h("div", {}, [h("dt", { text: s.label }), h("dd", { text: s.desc })]); })));

    var kept = S.filter(function (s) { return s.id !== "hold" && s.oos.sharpe > 0; }).map(function (s) { return s.label; });
    var lost = S.filter(function (s) { return s.id !== "hold" && s.oos.sharpe <= 0; }).map(function (s) { return s.label; });
    var tr = S.filter(function (s) { return s.id === "trend"; })[0], seErr = Math.sqrt((1 + 0.5 * 0.25) / M.years_oos);
    var notes = [];
    if (kept.length) notes.push("Positive out of sample: " + kept.join(", ") + ".");
    if (lost.length) notes.push("Negative out of sample: " + lost.join(", ") + ".");
    notes.push("Trend following scored a Sharpe of " + signed(tr.is.sharpe, 2) + " on the years its lookback was chosen on and " + signed(tr.oos.sharpe, 2) + " afterwards. Picking the best of several settings on a short sample flatters a rule, and the test period is where that shows.");
    notes.push("The out-of-sample window is " + num(M.years_oos, 1) + " years. Over that span a Sharpe ratio carries a standard error of roughly " + num(seErr, 1) + ", so small differences between rules mean little.");
    K.findings(root, "What the test period showed", notes);

    var s7 = K.fig(root, "Price charts", "Daily closes with their 50-day and 200-day averages. Pick a market and a range, or drag to zoom.");
    var tvSym = TV_SYMBOLS[0].id, tvSlot = h("div", { class: "tv-slot" });
    s7.appendChild(h("div", { class: "controls" }, [K.seg("Market", TV_SYMBOLS, tvSym, function (id) { tvSym = id; drawTv(); })]));
    s7.appendChild(tvSlot);
    function drawTv() {
      tv(tvSlot, "embed-widget-advanced-chart.js", { autosize: true, symbol: tvSym, interval: "D", timezone: "Etc/UTC", theme: "dark", style: "1", locale: "en",
        allow_symbol_change: true, withdateranges: true, hide_side_toolbar: false, calendar: false, backgroundColor: "rgba(10, 14, 29, 1)", gridColor: "rgba(160, 175, 255, 0.06)", support_host: "https://www.tradingview.com" }, 520);
    }
    drawTv();

    function slice(a) { return a.slice(period.a, period.b); }

    var WORD = { ES: "ES", NQ: "NQ", GC: "gold", SI: "silver" };
    function label2(a, b) { var w = WORD[a]; return w.charAt(0).toUpperCase() + w.slice(1) + " with " + WORD[b]; }
    function drawPair() {
      var dates = slice(D), ref = [["ES", "NQ", INST.ES], ["ES", "GC", INST.NQ], ["GC", "SI", INST.GC]];
      var same = function (p) { return (p[0] === pair[0] && p[1] === pair[1]) || (p[0] === pair[1] && p[1] === pair[0]); };
      var traces = ref.filter(function (p) { return !same(p); }).map(function (p) {
        return { x: dates, y: rolling(slice(R[p[0]]), slice(R[p[1]]), WIN), mode: "lines", name: label2(p[0], p[1]), line: { color: p[2], width: 1.4 }, opacity: 0.75, hovertemplate: "%{y:.2f}" };
      });
      traces.push({ x: dates, y: rolling(slice(R[pair[0]]), slice(R[pair[1]]), WIN), mode: "lines", name: label2(pair[0], pair[1]) + " (selected)", line: { color: C.ICE, width: 3 }, hovertemplate: "%{y:.2f}" });
      t2b.textContent = "Rolling " + WIN + "-day correlation";
      K.plot(b2b, traces, { yaxis: K.axis({ range: [-1, 1], zeroline: true, zerolinecolor: C.AXIS, dtick: 0.5 }), margin: { l: 40, r: 12, b: 32 } });
    }
    function drawJoint() {
      var a = jointMode === "all" ? period.a : jointEnd - 250, b = jointMode === "all" ? period.b : jointEnd + 1;
      var ex = R[pair[0]].slice(a, b).map(function (v) { return v * 100; }), nx = R[pair[1]].slice(a, b).map(function (v) { return v * 100; }), dd = D.slice(a, b);
      var all0 = R[pair[0]].map(function (v) { return v * 100; }), all1 = R[pair[1]].map(function (v) { return v * 100; });
      var rho = corr(ex, nx), beta = rho * sd(nx) / sd(ex), lim2 = 3.4 * sd(all0), limy = 3.4 * sd(all1);
      K.plot(b4, [
        { type: "histogram2dcontour", x: ex, y: nx, ncontours: 12, colorscale: [[0, "rgba(10,14,29,0)"], [0.15, "#1f2756"], [0.55, "#5b72e0"], [1, "#dfe6ff"]], showscale: false, line: { width: 0.6, color: "rgba(160,175,255,0.35)" }, hoverinfo: "skip" },
        { x: ex, y: nx, text: dd, mode: "markers", name: "One day", marker: { color: "rgba(228,232,255,0.55)", size: 4 }, hovertemplate: "%{text}<br>" + pair[0] + " %{x:+.2f}%, " + pair[1] + " %{y:+.2f}%<extra></extra>" },
        { x: [-lim2, lim2], y: [-lim2 * beta, lim2 * beta], mode: "lines", line: { color: C.GOLD, width: 2.5 }, name: "Fitted line, slope " + num(beta, 2), hoverinfo: "skip" }
      ], { hovermode: "closest", xaxis: K.axis({ title: { text: SHORT[pair[0]] + " daily return, %" }, range: [-lim2, lim2], zeroline: true, zerolinecolor: C.AXIS }),
        yaxis: K.axis({ title: { text: SHORT[pair[1]] + " daily return, %" }, range: [-limy, limy], zeroline: true, zerolinecolor: C.AXIS }) });
      cap4.textContent = SHORT[pair[0]] + " and " + SHORT[pair[1]] + ", " + dd[0] + " to " + dd[dd.length - 1] + ": correlation " + num(rho, 2) + ". The gold line has a slope of " + num(beta, 2) + ": on a day " + pair[0] + " moves 1%, " + pair[1] + " has moved about " + num(beta, 2) + "% on average." +
        (jointMode === "roll" ? " Showing one rolling year." : " Hover a dot for its date.");
    }

    function drawDD() {
      var dd = drawdown(slice(R[ddCode]));
      K.plot(b5, [{ x: slice(D), y: dd, mode: "lines", line: { color: INST[ddCode], width: 2 }, fill: "tozeroy", fillcolor: INST[ddCode] + "1f", name: SHORT[ddCode], hovertemplate: "%{y:.1f}%<extra></extra>" }],
        { yaxis: K.axis({ title: { text: "Below previous peak, %" }, zeroline: true, zerolinecolor: C.AXIS }) });
    }

    function draw() {
      var dates = slice(D), n = dates.length;
      range.textContent = num(n) + " trading days, " + dates[0] + " to " + dates[n - 1] + ". Every table and chart below uses this period.";

      // summary table and growth lines
      var sum = {};
      codes.forEach(function (c) { sum[c] = summary(slice(R[c])); });
      t1.textContent = "";
      t1.appendChild(K.table(["Market", "Return a year", "Volatility", "Sharpe", "Worst drawdown", "Worst day", "Best day"], codes.map(function (c) {
        var x = sum[c];
        return { cells: [SHORT[c], signed(x.ret, 1) + "%", num(x.vol, 1) + "%", signed(x.sharpe, 2), num(x.mdd, 1) + "%", num(x.worst, 1) + "%", "+" + num(x.best, 1) + "%"] };
      })));
      var gx = [dates[0]].concat(dates);
      K.plot(b1, codes.map(function (c) {
        return { x: gx, y: growth(slice(R[c])), mode: "lines", name: SHORT[c], line: { color: INST[c], width: 2 }, hovertemplate: "%{y:.0f}" };
      }), { yaxis: K.axis({ type: "log", title: { text: "Growth of 100, log scale" } }), margin: { r: 24 } });

      // correlation matrix (diverging scale, grey at zero) and rolling pairs
      var z = codes.map(function (a) { return codes.map(function (b) { return corr(slice(R[a]), slice(R[b])); }); });
      var ann = [];
      codes.forEach(function (a, i) { codes.forEach(function (b, j) { ann.push({ x: j, y: i, showarrow: false, text: num(z[i][j], 2), font: { color: "#ffffff", size: 13 } }); }); });
      K.plot(b2a, [{ type: "heatmap", x: codes, y: codes, z: z, zmin: -1, zmax: 1, xgap: 2, ygap: 2, colorscale: [[0, "#338ced"], [0.5, "#2c3147"], [1, "#eb6263"]],
        hovertemplate: "%{y} with %{x}: %{z:.2f}<extra></extra>", colorbar: { tickfont: { color: C.HAZE }, outlinewidth: 0, thickness: 10, len: 0.9, tickvals: [-1, 0, 1] } }],
        { hovermode: "closest", xaxis: K.axis({ type: "category", gridcolor: "rgba(0,0,0,0)" }), yaxis: K.axis({ type: "category", gridcolor: "rgba(0,0,0,0)", autorange: "reversed" }), annotations: ann, margin: { l: 40, r: 8, t: 8, b: 32 },
          shapes: [[pair[0], pair[1]], [pair[1], pair[0]]].map(function (q) { var i = codes.indexOf(q[0]), j = codes.indexOf(q[1]); return { type: "rect", x0: j - 0.5, x1: j + 0.5, y0: i - 0.5, y1: i + 0.5, line: { color: "#ffe7ae", width: 2.5 } }; }) });
      drawPair();

      // densities
      codes.forEach(function (c, i) {
        var xs = slice(R[c]).map(function (v) { return v * 100; }), m = mean(xs), s = sd(xs), lim = 4.2 * s, grid = [];
        for (var k = 0; k <= 120; k++) grid.push(m - lim + (2 * lim * k) / 120);
        var dn = kde(xs, grid), nm = grid.map(function (g) { var u = (g - m) / s; return Math.exp(-0.5 * u * u) / (s * Math.sqrt(2 * Math.PI)); });
        K.plot(dens[i].b, [
          { x: grid, y: dn, mode: "lines", line: { color: INST[c], width: 2 }, fill: "tozeroy", fillcolor: INST[c] + "26", name: "Observed", hovertemplate: "%{x:.2f}%<extra></extra>" },
          { x: grid, y: nm, mode: "lines", line: { color: C.HAZE, width: 1.5, dash: "dash" }, name: "Normal", hoverinfo: "skip" }
        ], { hovermode: "closest", xaxis: K.axis({ title: { text: "Daily return, %" } }), yaxis: K.axis({ showticklabels: false, gridcolor: "rgba(0,0,0,0)" }), margin: { l: 14, r: 12, t: 6, b: 40 } });
        var expect = 0.0027 * xs.length, x = sum[c];
        dens[i].cap.textContent = "Skew " + signed(x.skew, 2) + ", excess kurtosis " + num(x.kurt, 1) + ". Days beyond three standard deviations: " + num(x.tail) + " observed, about " + num(expect, 0) + " expected under a normal curve.";
      });

      drawJoint();

      drawDD();

      // strategies
      var shapes = [], notes6 = [];
      if (period.a < M.oos_start && period.b > M.oos_start) {
        shapes.push({ type: "line", xref: "x", yref: "paper", x0: D[M.oos_start], x1: D[M.oos_start], y0: 0, y1: 1, line: { color: C.HAZE, width: 1.5, dash: "dash" } });
        notes6.push({ x: D[M.oos_start], y: 1, yref: "paper", yanchor: "bottom", xanchor: "left", showarrow: false, text: "Out of sample from here", font: { color: C.HAZE, size: 12 } });
      }
      K.plot(b6, S.map(function (s) {
        return { x: gx, y: growth(slice(s.r)), mode: "lines", name: s.label, line: { color: STRAT[s.id], width: s.id === "hold" ? 1.5 : 2 }, hovertemplate: "%{y:.0f}" };
      }), { yaxis: K.axis({ type: "log", title: { text: "Growth of 100, log scale" } }), shapes: shapes, annotations: notes6, margin: { t: 26, r: 24 } });
      t6.textContent = "";
      t6.appendChild(K.table(["Strategy", "Sharpe, in sample", "Sharpe, out of sample", "Return a year", "Volatility", "Worst drawdown"], S.map(function (s) {
        var x = summary(slice(s.r));
        return { cells: [s.label, signed(s.is.sharpe, 2), signed(s.oos.sharpe, 2), signed(x.ret, 1) + "%", num(x.vol, 1) + "%", num(x.mdd, 1) + "%"] };
      })));
    }
    draw();
    drawCross();
    K.plot(b8c, [{ type: "heatmap", x: PR.fx.codes, y: PR.fx.codes, z: PR.fx.corr, zmin: -1, zmax: 1, xgap: 2, ygap: 2, colorscale: [[0, "#338ced"], [0.5, "#2c3147"], [1, "#eb6263"]],
      hovertemplate: "%{y}USD with %{x}USD: %{z:.2f}<extra></extra>", colorbar: { tickfont: { color: C.HAZE }, outlinewidth: 0, thickness: 10, len: 0.9, tickvals: [-1, 0, 1] } }],
      { hovermode: "closest", xaxis: K.axis({ type: "category", gridcolor: "rgba(0,0,0,0)" }), yaxis: K.axis({ type: "category", gridcolor: "rgba(0,0,0,0)", autorange: "reversed" }), margin: { l: 44, r: 8, t: 8, b: 32 },
        annotations: [].concat.apply([], PR.fx.codes.map(function (a, i) { return PR.fx.codes.map(function (b, j) { return { x: j, y: i, showarrow: false, text: num(PR.fx.corr[i][j], 2), font: { color: "#ffffff", size: 12 } }; }); })) });
    b2a.on("plotly_click", function (ev) {
      var pt = ev.points && ev.points[0];
      if (!pt || pt.x === pt.y) return;
      pair = [pt.y, pt.x]; drawPair(); drawJoint();
      draw();
    });
    K.enhance(root);
  }

  window.Markets = {
    tv: tv,
    mount: function (root) {
      var mine = ++token, status = h("p", { class: "muted lab-status", text: "Loading the dashboard." });
      root.appendChild(status);
      Promise.all([K.loadScript("data/markets-data.js"), K.loadScript("data/pairs-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () {
        if (mine !== token || !root.isConnected) return;
        root.removeChild(status);
        build(root);
      }).catch(function () {
        status.textContent = "The dashboard could not load. It needs an internet connection to fetch the Plotly library. Reload the page to try again.";
      });
    },
    cleanup: function () { token++; }
  };
})();
