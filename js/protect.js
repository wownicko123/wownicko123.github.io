/*
  Buy and hold with a trend filter (lab/protect.py).

  The page holds every daily return, so the backtest below is run in your
  browser for whichever pair of averages you choose: decision at the close,
  position held from the next day, two basis points per switch, nothing earned
  while out. For the three standard rules it reproduces the numbers the lab
  script wrote (checked when the page was built). The surface of all 62
  combinations and the bootstrap intervals come from the lab script.
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors, PINK = "#e24d8b", cache = {};
  var PRESETS = [{ id: "p200", label: "Price below the 200-day average" }, { id: "x50", label: "50-day below the 200-day" }, { id: "m200", label: "200-day, checked monthly" }];
  function signed(x, d) { return (x > 0 ? "+" : x < 0 ? "-" : "") + num(Math.abs(x), d); }
  function sma(x, n) { var out = new Array(x.length), s = 0; for (var i = 0; i < x.length; i++) { s += x[i]; if (i >= n) s -= x[i - n]; out[i] = i >= n - 1 ? s / n : NaN; } return out; }
  function load(code) {
    if (cache[code]) return cache[code];
    var P = window.PROTECT, d = [], r = [], me = [];
    P.r[code].forEach(function (v, i) { if (v !== null) { d.push(P.cal[i]); r.push(v / 1e4); } });
    for (var i = 0; i < d.length; i++) me.push(i < d.length - 1 && d[i + 1].slice(5, 7) !== d[i].slice(5, 7));
    var idx = [], e = 100; r.forEach(function (v) { e *= 1 + v; idx.push(e); });
    return (cache[code] = { d: d, r: r, me: me, idx: idx });
  }
  function backtest(code, fast, slow, monthly) {
    var P = window.PROTECT, S = load(code), W = P.warm, cost = P.cost_bp / 1e4, f = sma(S.idx, fast), s = sma(S.idx, slow), n = S.r.length, sig = new Array(n), last = -1, i;
    for (i = 0; i < n; i++) sig[i] = f[i] > s[i] ? 1 : 0;
    if (monthly) { var m = new Array(n); for (i = 0; i < n; i++) { if (S.me[i]) last = i; m[i] = last >= 0 ? sig[last] : 0; } sig = m; }
    var ret = [], pos = [];
    for (i = W; i < n; i++) { var p = sig[i - 1]; pos.push(p); ret.push(p * S.r[i] - (i > W ? cost * Math.abs(p - sig[i - 2]) : 0)); }
    return { d: S.d.slice(W), bh: S.r.slice(W), ret: ret, pos: pos, idx: S.idx.slice(W), f: f.slice(W), s: s.slice(W) };
  }
  function basket(fast, slow, monthly) {
    var P = window.PROTECT, codes = P.order.filter(function (c) { return c !== "ALL"; }), runs = codes.map(function (c) { var b = backtest(c, fast, slow, monthly), at = {}; b.d.forEach(function (x, i) { at[x] = i; }); b.at = at; return b; });
    var out = { d: [], bh: [], ret: [], pos: [] };
    runs[0].d.forEach(function (day) { var ix = runs.map(function (b) { return b.at[day]; }); if (ix.some(function (v) { return v === undefined; })) return;
      var a = 0, b = 0, p = 0; runs.forEach(function (q, k) { a += q.bh[ix[k]] / 4; b += q.ret[ix[k]] / 4; p += q.pos[ix[k]]; }); out.d.push(day); out.bh.push(a); out.ret.push(b); out.pos.push(p); });
    return out;
  }
  function stats(ret) {
    var n = ret.length, e = 1, peak = 1, dd = 0, m = 0, v = 0, i; for (i = 0; i < n; i++) { e *= 1 + ret[i]; if (e > peak) peak = e; if (e / peak - 1 < dd) dd = e / peak - 1; m += ret[i] / n; }
    for (i = 0; i < n; i++) v += (ret[i] - m) * (ret[i] - m) / n;
    return { ret: (Math.pow(e, 252 / n) - 1) * 100, vol: Math.sqrt(v * 252) * 100, sharpe: v ? m / Math.sqrt(v) * Math.sqrt(252) : 0, maxdd: dd * 100 };
  }
  function curve(ret) { var e = 100, out = []; ret.forEach(function (r) { e *= 1 + r; out.push(e); }); return out; }
  function under(eq) { var p = 0; return eq.map(function (e) { if (e > p) p = e; return (e / p - 1) * 100; }); }
  function episodes(eq, floor) {
    var out = [], peak = 0, trough = 0, t;
    for (t = 1; t <= eq.length; t++) {
      if (t < eq.length && eq[t] < eq[peak]) { if (eq[t] < eq[trough]) trough = t; continue; }
      if (eq[trough] / eq[peak] - 1 <= floor) out.push({ peak: peak, trough: trough, end: t < eq.length ? t : null, depth: (eq[trough] / eq[peak] - 1) * 100 });
      if (t < eq.length) peak = trough = t;
    }
    return out.sort(function (a, b) { return a.depth - b.depth; }).slice(0, 5);
  }

  function build(root) {
    var P = window.PROTECT, code = "SP500", fast = 1, slow = 200, monthly = false, metric = "maxdd";
    var segM = K.seg("Market", P.order.map(function (c) { return { id: c, label: c === "ALL" ? "All four" : P.names[c] }; }), code, function (c) { code = c; draw(); });
    var presetRow = h("div", { class: "seg seg-wrap", role: "group", "aria-label": "Standard rules" }), pb = {};
    PRESETS.forEach(function (p) { var b = h("button", { type: "button", "aria-pressed": "false", text: p.label }); b.addEventListener("click", function () { var R = P.rules[p.id]; fast = R.fast; slow = R.slow; monthly = R.monthly; sync(); draw(); }); pb[p.id] = b; presetRow.appendChild(b); });
    var sF = UI.slider("pr-fast", "Fast average", 1, 100, 1, fast, function (v) { return +v === 1 ? "the price itself" : v + " days"; }), sS = UI.slider("pr-slow", "Slow average", 100, 300, 5, slow, function (v) { return v + " days"; });
    var cb = h("input", { type: "checkbox", id: "pr-month" });
    sF.input.addEventListener("input", function () { fast = +sF.input.value; if (fast >= slow) fast = slow - 5; sync(); draw(); });
    sS.input.addEventListener("input", function () { slow = +sS.input.value; if (fast >= slow) fast = slow - 5; sync(); draw(); });
    cb.addEventListener("change", function () { monthly = cb.checked; sync(); draw(); });
    function sync() { sF.input.value = fast; sF.set(fast); sS.input.value = slow; sS.set(slow); cb.checked = monthly; PRESETS.forEach(function (p) { var R = P.rules[p.id]; pb[p.id].setAttribute("aria-pressed", String(R.fast === fast && R.slow === slow && R.monthly === monthly)); }); }
    root.appendChild(h("div", { class: "filter fan-controls" }, [segM, presetRow]));
    root.appendChild(h("div", { class: "controls pat-sliders" }, [sF.wrap, sS.wrap, h("label", { class: "check", for: "pr-month" }, [cb, h("span", { text: "Decide only at the end of each month" })])]));
    var tiles = h("div", { class: "stats" }), rule = h("p", { class: "fig-text", "aria-live": "polite" }); root.appendChild(tiles); root.appendChild(rule);
    function cell(title, hgt) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); root.appendChild(c); b._t = c.firstChild; b._noPin = true; return b; }
    var bP = cell("", 330), bE = cell("Growth of 100, log scale", 300), bU = cell("How far below its own high each one is", 230);
    var epSlot = h("div"), decSlot = h("div"); root.appendChild(h("h3", { class: "lead-sub", text: "The five worst falls of buy and hold, and what the filter did in each" })); root.appendChild(epSlot);
    root.appendChild(h("h3", { class: "lead-sub", text: "By decade" })); root.appendChild(decSlot);
    var sG = K.fig(root, "Does it depend on the lengths chosen?", "The three standard rules were fixed before any result was looked at. This is every other combination of a fast and a slow average, run by the lab script: gold cells did better than buy and hold on the chosen measure, pink did worse. Select a cell to load that pair into the backtest above.");
    var segG = K.seg("Measure", [{ id: "maxdd", label: "Worst fall" }, { id: "sharpe", label: "Sharpe ratio" }, { id: "ret", label: "Return a year" }], metric, function (m) { metric = m; grid(); });
    sG.appendChild(h("div", { class: "controls" }, [segG]));
    var bG = K.box(sG, 330), capG = h("p", { class: "fig-text" }); sG.appendChild(capG); bG._noPin = true;

    function shade(d, pos, full) { var out = [], a = -1; for (var i = 0; i <= pos.length; i++) { var off = i < pos.length && pos[i] < full; if (off && a < 0) a = i; if (!off && a >= 0) { out.push({ type: "rect", x0: d[a], x1: d[Math.min(i, d.length - 1)], yref: "paper", y0: 0, y1: 1, fillcolor: "rgba(226,77,139,0.13)", line: { width: 0 }, layer: "below" }); a = -1; } } return out; }
    function draw() {
      var all = code === "ALL", B = all ? basket(fast, slow, monthly) : backtest(code, fast, slow, monthly), H = stats(B.bh), S = stats(B.ret), n = B.ret.length, inM = 0, sw = 0, i;
      for (i = 0; i < n; i++) { inM += B.pos[i] / (all ? 4 : 1) / n; if (i) sw += Math.abs(B.pos[i] - B.pos[i - 1]); }
      tiles.textContent = "";
      [K.stat("Return a year", signed(S.ret, 1) + "%", "buy and hold " + signed(H.ret, 1) + "%"), K.stat("Worst fall", num(S.maxdd, 0) + "%", "buy and hold " + num(H.maxdd, 0) + "%"), K.stat("Sharpe ratio", num(S.sharpe, 2), "buy and hold " + num(H.sharpe, 2)),
        K.stat("In the market", num(inM * 100, 0) + "%", "of days, " + B.d[0].slice(0, 4) + " to " + B.d[n - 1].slice(0, 4)), K.stat("Switches", num(sw / (n / 252), 1) + " a year", "each costs " + num(P.cost_bp) + " basis points")].forEach(function (t) { tiles.appendChild(t); });
      var key = PRESETS.filter(function (p) { var R = P.rules[p.id]; return R.fast === fast && R.slow === slow && R.monthly === monthly; })[0], bt = key && P.markets[code].rules[key.id].boot;
      rule.textContent = "The rule: hold " + (all ? "each market" : P.names[code]) + " while " + (fast === 1 ? "its price" : "its " + fast + "-day average") + " is above its " + slow + "-day average" + (monthly ? ", checked on the last trading day of each month" : ", checked every day") + ". Otherwise hold nothing. Pink bands are the days it was out." +
        (bt ? " Difference in Sharpe ratio against buy and hold: " + signed(S.sharpe - H.sharpe, 2) + ", with a 95% bootstrap interval of " + signed(bt.lo, 2) + " to " + signed(bt.hi, 2) + (bt.lo < 0 && bt.hi > 0 ? ". The interval includes zero, so on this evidence the filter cannot be said to improve return per unit of risk. What it changes is the shape of the losses." : ".") : " Bootstrap intervals are computed for the three standard rules only.");
      var bands = shade(B.d, B.pos, all ? 4 : 1), eqH = curve(B.bh), eqS = curve(B.ret), rangeX = [B.d[0], B.d[n - 1]];
      if (all) {
        bP._t.textContent = "How many of the four markets the filter is holding";
        K.plot(bP, [{ x: B.d, y: B.pos, mode: "lines", name: "Markets held", line: { color: C.GOLD, width: 1.2, shape: "hv" }, fill: "tozeroy", fillcolor: "rgba(189,147,60,0.18)", hovertemplate: "%{y} of 4 held<extra></extra>" }],
          { showlegend: false, uirevision: "p" + code, xaxis: K.axis({ type: "date", range: rangeX }), yaxis: K.axis({ title: { text: "Markets held" }, range: [0, 4.2], dtick: 1 }), margin: { r: 16 } });
      } else {
        bP._t.textContent = P.names[code] + " futures with " + (fast === 1 ? "the" : "the " + fast + "-day and") + " " + slow + "-day average";
        var tr = [{ x: B.d, y: B.idx, mode: "lines", name: "Price, growth of 100", line: { color: "#d6deff", width: 1.3 }, hovertemplate: "%{y:,.0f}<extra>Price</extra>" }, { x: B.d, y: B.s, mode: "lines", name: slow + "-day average", line: { color: C.GOLD_HI, width: 1.8 }, hovertemplate: "%{y:,.0f}<extra>" + slow + "-day</extra>" }];
        if (fast > 1) tr.push({ x: B.d, y: B.f, mode: "lines", name: fast + "-day average", line: { color: C.BLUE, width: 1.3 }, hovertemplate: "%{y:,.0f}<extra>" + fast + "-day</extra>" });
        K.plot(bP, tr, { uirevision: "p" + code, shapes: bands, xaxis: K.axis({ type: "date", range: rangeX }), yaxis: K.axis({ type: "log", title: { text: "Growth of 100, log scale" } }), margin: { r: 16 } });
      }
      K.plot(bE, [{ x: B.d, y: eqH, mode: "lines", name: "Buy and hold", line: { color: PINK, width: 1.8 }, hovertemplate: "%{y:,.0f}<extra>Buy and hold</extra>" }, { x: B.d, y: eqS, mode: "lines", name: "With the filter", line: { color: C.GOLD_HI, width: 2.4 }, hovertemplate: "%{y:,.0f}<extra>With the filter</extra>" }],
        { uirevision: "e" + code, xaxis: K.axis({ type: "date", range: rangeX }), yaxis: K.axis({ type: "log", title: { text: "Growth of 100" } }), margin: { r: 16 } });
      K.plot(bU, [{ x: B.d, y: under(eqH), mode: "lines", name: "Buy and hold", line: { color: PINK, width: 1.2 }, fill: "tozeroy", fillcolor: "rgba(226,77,139,0.16)", hovertemplate: "%{y:.0f}%<extra>Buy and hold</extra>" }, { x: B.d, y: under(eqS), mode: "lines", name: "With the filter", line: { color: C.GOLD_HI, width: 1.6 }, hovertemplate: "%{y:.0f}%<extra>With the filter</extra>" }],
        { uirevision: "u" + code, xaxis: K.axis({ type: "date", range: rangeX }), yaxis: K.axis({ title: { text: "Below the high, %" } }), margin: { r: 16 } });
      var eps = episodes(eqH, -0.15);
      epSlot.textContent = "";
      epSlot.appendChild(eps.length ? K.table(["From the high on", "To the low on", "Buy and hold", "With the filter, same dates", "Back at the old high"], eps.map(function (e) { var s = (eqS[e.trough] / eqS[e.peak] - 1) * 100;
        return { hot: s > e.depth / 2, cells: [B.d[e.peak], B.d[e.trough], num(e.depth, 0) + "%", signed(s, 0) + "%", e.end === null ? "not yet, at the end of the data" : B.d[e.end]] }; })) : h("p", { class: "muted", text: "Buy and hold never fell 15% over this period." }));
      var decs = {}; B.d.forEach(function (d, i) { var k = d.slice(0, 3) + "0s"; (decs[k] = decs[k] || { a: [], b: [] }).a.push(B.bh[i]); decs[k].b.push(B.ret[i]); });
      decSlot.textContent = "";
      decSlot.appendChild(K.table(["", "Buy and hold, return a year", "With the filter", "Buy and hold, worst fall", "With the filter"], Object.keys(decs).filter(function (k) { return decs[k].a.length > 250; }).map(function (k) { var a = stats(decs[k].a), b = stats(decs[k].b);
        return { hot: b.ret > a.ret, cells: [k, signed(a.ret, 1) + "%", signed(b.ret, 1) + "%", num(a.maxdd, 0) + "%", num(b.maxdd, 0) + "%"] }; })));
      grid();
    }
    function grid() {
      var M = P.markets[code];
      if (!M.grid) { bG.parentNode.style.display = "none"; capG.textContent = "The surface is computed per market. Choose a single market to see it."; return; }
      bG.parentNode.style.display = "";
      var base = M.hold[metric], z = M.grid[metric].map(function (row) { return row.map(function (v) { return v === null ? null : v - base; }); }), flat = [].concat.apply([], z).filter(function (v) { return v !== null; }), lim = Math.max.apply(null, flat.map(Math.abs)) || 1, better = flat.filter(function (v) { return v > 0; }).length;
      var unit = metric === "sharpe" ? "" : " points", name = metric === "maxdd" ? "worst fall" : metric === "sharpe" ? "Sharpe ratio" : "return a year";
      K.plot(bG, [{ type: "heatmap", x: P.slow.map(String), y: P.fast.map(String), z: z, zmin: -lim, zmax: lim, colorscale: [[0, "#b8336a"], [0.5, "#161c3d"], [1, "#a8822f"]], showscale: false, xgap: 2, ygap: 2, hoverongaps: false,
        text: z.map(function (row) { return row.map(function (v) { return v === null ? "" : signed(v, metric === "sharpe" ? 2 : 1); }); }), texttemplate: "%{text}", textfont: { size: 11, color: "#e4e8ff" }, hovertemplate: "fast %{y}, slow %{x}: %{text}" + unit + " against buy and hold<extra></extra>" }],
        { showlegend: false, hovermode: "closest", uirevision: code + metric, xaxis: K.axis({ type: "category", title: { text: "Slow average, days" } }), yaxis: K.axis({ type: "category", title: { text: "Fast average, days (1 is the price)" } }), margin: { r: 16, t: 20 } });
      if (!bG._wired && bG.on) { bG._wired = true; bG.on("plotly_click", function (e) { var p = e.points && e.points[0]; if (!p || p.z === null || p.z === undefined) return; fast = +p.y; slow = +p.x; monthly = false; sync(); draw(); }); }
      capG.textContent = P.names[code] + ": " + better + " of " + flat.length + " combinations had a " + (metric === "maxdd" ? "smaller worst fall" : "higher " + name) + " than buy and hold (" + (metric === "sharpe" ? num(base, 2) : num(base, 1) + "%") + "). Numbers in the cells are the difference" + (metric === "sharpe" ? "." : ", in percentage points.");
    }
    sync(); draw();

    var F = [], SP = P.markets.SP500, NQ = P.markets.NASDAQ, keys = Object.keys(P.rules), incl = 0, tot = 0, lower = 0;
    P.order.forEach(function (c) { keys.forEach(function (k) { var R = P.markets[c].rules[k]; tot++; if (R.boot.lo < 0 && R.boot.hi > 0) incl++; if (R.ret < P.markets[c].hold.ret) lower++; }); });
    function rng(M, f) { var v = keys.map(function (k) { return M.rules[k][f]; }); return [Math.min.apply(null, v), Math.max.apply(null, v)]; }
    function count(M, f) { var b = M.hold[f]; return [].concat.apply([], M.grid[f]).filter(function (v) { return v !== null && v > b; }).length; }
    var dS = rng(SP, "maxdd"), dN = rng(NQ, "maxdd"), tot2 = [].concat.apply([], SP.grid.maxdd).filter(function (v) { return v !== null; }).length, e20 = SP.rules.p200.episodes.filter(function (e) { return e.peak_date.slice(0, 4) === "2020"; })[0], e00 = SP.rules.p200.episodes[0];
    F.push("It does what you want it to do on equity indices. Buying and holding S&P 500 futures from " + SP.first.slice(0, 4) + " to " + SP.last.slice(0, 4) + " meant sitting through a fall of " + num(SP.hold.maxdd, 0) + "%. With the three standard filters the worst fall was between " + num(dS[1], 0) + "% and " + num(dS[0], 0) + "%. For the Nasdaq 100: " + num(NQ.hold.maxdd, 0) + "% against " + num(dN[1], 0) + "% to " + num(dN[0], 0) + "%.");
    F.push("The protection is not free. In " + lower + " of the " + tot + " market and rule combinations the filtered version returned less per year than buy and hold. For the S&P 500: " + signed(SP.hold.ret, 1) + "% a year held, against " + signed(SP.rules.p200.ret, 1) + "% with the daily 200-day rule, " + signed(SP.rules.m200.ret, 1) + "% checking it monthly and " + signed(SP.rules.x50.ret, 1) + "% with the 50-day and 200-day cross. The cross kept the most, because it switches about " + num(SP.rules.x50.switches_a_year, 0) + " time a year against " + num(SP.rules.p200.switches_a_year, 0) + " for the daily price rule, and every false alarm is a sale low and a purchase higher.");
    F.push("On return per unit of risk the case is not proven. The 95% interval for the difference in Sharpe ratio includes zero in " + incl + " of " + tot + " cases. Thirty years contains only a handful of major bear markets, and the result rests on those few.");
    F.push("It protects against slow falls, not fast ones. From " + e00.peak_date.slice(0, 4) + " to " + e00.trough_date.slice(0, 4) + " buy and hold lost " + num(-e00.depth, 0) + "% and the 200-day rule lost " + num(-e00.strat, 0) + "%." + (e20 ? " In the 2020 crash, which took five weeks, buy and hold lost " + num(-e20.depth, 0) + "% and the rule still lost " + num(-e20.strat, 0) + "%: a 200-day average cannot turn that quickly." : ""));
    var d10 = SP.periods.filter(function (p) { return p.name === "2010s"; })[0];
    if (d10 && d10.p200.ret < d10.hold.ret) F.push("The cost arrives in the good decades. In the 2010s, which had no major bear market, the 200-day rule returned " + signed(d10.p200.ret, 1) + "% a year against " + signed(d10.hold.ret, 1) + "% for buy and hold, and its worst fall (" + num(d10.p200.maxdd, 0) + "%) was " + (d10.p200.maxdd <= d10.hold.maxdd ? "no smaller" : "only a little smaller") + " than buy and hold's (" + num(d10.hold.maxdd, 0) + "%). The rule is insurance: it pays out in a 2000 or a 2008 and charges a premium the rest of the time.");
    F.push("It is not sensitive to the lengths on equities. All " + count(SP, "maxdd") + " of the " + tot2 + " combinations tested on the S&P 500 had a smaller worst fall than buy and hold, " + count(SP, "sharpe") + " had a higher Sharpe ratio, and " + count(SP, "ret") + " had a higher return.");
    F.push("It does not carry over to the metals. Gold returned " + signed(P.markets.GOLD.hold.ret, 1) + "% a year held and " + signed(P.markets.GOLD.rules.p200.ret, 1) + "% with the 200-day rule. Silver went from " + signed(P.markets.SILVER.hold.ret, 1) + "% to " + signed(P.markets.SILVER.rules.p200.ret, 1) + "%, with a worst fall still at " + num(P.markets.SILVER.rules.p200.maxdd, 0) + "%. A market that chops sideways for years costs a trend filter more than it saves.");
    F.push("Method: lab/protect.py. Futures returns, which are already net of financing, so cash earns nothing here. A cash investor would also collect interest while out, which helps the filter in years when rates are high. Decisions use the close and take effect the next day. The 10-month version of this rule is from Faber (2007); Zakamulin (2014) is the standard caution that such rules look better in backtests than out of sample. A backtest on historical data, not investment advice.");
    var sF2 = K.findings(root, "What the backtest says", F);
    sF2.appendChild(h("p", { class: "fig-text muted" }, ["Sources: ", h("a", { class: "link", href: "https://jwm.iijournals.com/content/9/4/69", target: "_blank", rel: "noopener", text: "Faber, A Quantitative Approach to Tactical Asset Allocation" }), " and ", h("a", { class: "link", href: "https://link.springer.com/article/10.1057/jam.2014.25", target: "_blank", rel: "noopener", text: "Zakamulin, The real-life performance of market timing with moving average and time-series momentum rules" }), "."]));
    K.enhance(root);
  }

  window.Protect = {
    mount: function (root) {
      var status = h("p", { class: "muted lab-status", text: "Loading 34 years of daily returns." }); root.appendChild(status);
      Promise.all([K.loadScript("data/protect-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () { if (!root.isConnected) return; root.removeChild(status); build(root); })
        .catch(function (e) { status.textContent = "The backtest could not load. Reload the page to try again."; if (window.console) console.error(e); });
    },
    backtest: backtest, basket: basket, stats: stats, episodes: episodes, curve: curve
  };
})();
