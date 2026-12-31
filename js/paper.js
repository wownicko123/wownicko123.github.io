/*
  Two AI-written strategies that beat buy and hold in a published test
  (arXiv:2608.23308), applied to this site's futures markets. See lab/paper.py
  for what was and was not reproducible. The backtest on the charts runs in
  your browser from the daily returns; the tables and the surface come from
  the lab script, and the two agree (checked when the page was built).
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors, PINK = "#e24d8b", AQUA = "#00a888", cache = {};
  var LABEL = { signal: "RSI below 30, in on signal days only", held: "RSI below 30, held until it recovers", rsi2: "Two-day RSI below 10 (Connors)", flat: "The strategy that never traded" };
  var SHORT = { signal: "RSI(14), signal days", held: "RSI(14), held", rsi2: "RSI(2)", flat: "Never trades", x50: "50/200-day cross" };
  function signed(x, d) { return (x > 0 ? "+" : x < 0 ? "-" : "") + num(Math.abs(x), d); }
  function sma(x, n) { var o = new Array(x.length), s = 0; for (var i = 0; i < x.length; i++) { s += x[i]; if (i >= n) s -= x[i - n]; o[i] = i >= n - 1 ? s / n : NaN; } return o; }
  function rsi(x, n) { var au = 0, ad = 0, a = 1 / n, o = [50]; for (var i = 1; i < x.length; i++) { var d = x[i] - x[i - 1]; au += a * ((d > 0 ? d : 0) - au); ad += a * ((d < 0 ? -d : 0) - ad); o.push(au + ad > 0 ? 100 * au / (au + ad) : 50); } return o; }
  function machine(enter, leave) { var on = false; return enter.map(function (e, t) { if (!on && e) on = true; else if (on && leave[t]) on = false; return on ? 1 : 0; }); }
  function load(code) {
    if (cache[code]) return cache[code];
    var d = [], r = [];
    if (code === "US20") { d = window.PAPER.us20.d; r = window.PAPER.us20.r.map(function (v) { return v / 1e4; }); }
    else window.PROTECT.r[code].forEach(function (v, i) { if (v !== null) { d.push(window.PROTECT.cal[i]); r.push(v / 1e4); } });
    var idx = [], e = 100; r.forEach(function (v) { e *= 1 + v; idx.push(e); });
    return (cache[code] = { d: d, r: r, idx: idx, ma: sma(idx, 200) });
  }
  function run(code, kind) {
    var S = load(code), n = S.r.length, above = S.idx.map(function (v, i) { return v > S.ma[i]; }), R = rsi(S.idx, kind === "rsi2" ? 2 : 14), sig, i;
    if (kind === "signal") sig = R.map(function (v, i) { return v < 30 && above[i] ? 1 : 0; });
    else if (kind === "held") sig = machine(R.map(function (v, i) { return v < 30 && above[i]; }), R.map(function (v) { return v > 50; }));
    else if (kind === "rsi2") { var m5 = sma(S.idx, 5); sig = machine(R.map(function (v, i) { return v < 10 && above[i]; }), S.idx.map(function (v, i) { return v > m5[i]; })); }
    else if (kind === "x50") { var f = sma(S.idx, 50); sig = f.map(function (v, i) { return v > S.ma[i] ? 1 : 0; }); }
    else sig = S.idx.map(function () { return 0; });
    var cost = window.PAPER.cost_bp / 1e4, ret = [0], pos = [0];
    for (i = 1; i < n; i++) { pos.push(sig[i - 1]); ret.push(sig[i - 1] * S.r[i] - cost * Math.abs(sig[i - 1] - pos[i - 1])); }
    return { S: S, ret: ret, pos: pos, rsi: R };
  }
  function stats(ret, pos) {
    var n = ret.length, e = 1, peak = 1, dd = 0, m = 0, v = 0, i, inM = 0, tr = 0;
    for (i = 0; i < n; i++) { e *= 1 + ret[i]; if (e > peak) peak = e; if (e / peak - 1 < dd) dd = e / peak - 1; m += ret[i] / n; if (pos) { inM += pos[i] / n; if (pos[i] > (i ? pos[i - 1] : 0)) tr++; } }
    for (i = 0; i < n; i++) v += (ret[i] - m) * (ret[i] - m) / n;
    return { total: (e - 1) * 100, sharpe: v > 0 ? m / Math.sqrt(v) * Math.sqrt(252) : 0, maxdd: dd * 100, in_market: inM * 100, trades: tr };
  }
  function slice(B, win) { var P = window.PAPER, a = win === "full" ? P.warm : B.S.d.findIndex(function (d) { return d >= "2023-01-01"; }), z = win === "paper" ? B.S.d.findIndex(function (d) { return d > "2024-12-31"; }) : B.S.d.length; if (z < 0) z = B.S.d.length; return { a: a, d: B.S.d.slice(a, z), ret: B.ret.slice(a, z), pos: B.pos.slice(a, z), bh: B.S.r.slice(a, z), idx: B.S.idx.slice(a, z), ma: B.S.ma.slice(a, z), rsi: B.rsi.slice(a, z) }; }
  function curve(ret) { var e = 100; return ret.map(function (r) { e *= 1 + r; return e; }); }

  /* The two winning profiles, first as the paper reports them and then rerun here over the same window. */
  var REPORTED = { fund: "TLT, the long Treasury bond fund", window: "2023 to 2024", bh: { ret: -5.5, sharpe: -0.091 }, one: { ret: 8.4, sharpe: 0.759, density: 9.8 }, two: { ret: 0 } };
  function winners(root, P) {
    var B = P.markets.US20.windows.recent, S = P.markets.SILVER.windows.recent, S0 = P.markets.SILVER.windows.paper, gp = P.markets.US20.grid_recent, gs = P.markets.SILVER.grid_recent, mk = "US20";
    function line(where, mine, bh, note) { return h("li", {}, [h("b", { text: where + ": " }), signed(mine.total, 1) + "% against " + signed(bh.total, 1) + "% for buy and hold, Sharpe ratio " + num(mine.sharpe, 2) + " against " + num(bh.sharpe, 2) + ". ", h("span", { class: "pp-win", text: mine.beat ? "Beat buy and hold" : "Did not" }), note ? " " + note : ""]); }
    function card(title, by, what, rep, lines) { return h("div", { class: "pp-card" }, [h("h3", { text: title }), h("p", { class: "pp-by", text: by }), h("p", { text: what }), h("h4", { text: "In the paper: " + REPORTED.fund + ", " + REPORTED.window }), h("p", {}, rep), h("h4", { text: "Rerun here on futures, " + B.start.slice(0, 7) + " to " + B.end.slice(0, 7) }), h("ul", { class: "pp-lines" }, lines)]); }
    root.appendChild(h("div", { class: "pp-cards" }, [
      card("Profile 1: buy the dip in an uptrend", "Written by gpt-4o", "An RSI mean-reversion rule: buy when the market is oversold while above its long-run average, and leave when it recovers. In the market about one day in ten.",
        [signed(REPORTED.one.ret, 1) + "% against " + signed(REPORTED.bh.ret, 1) + "% for buy and hold, Sharpe ratio " + num(REPORTED.one.sharpe, 2) + " against " + num(REPORTED.bh.sharpe, 2) + ". ", h("span", { class: "pp-win", text: "Beat buy and hold" })],
        [line("Silver", S.held, S.bh, "It traded " + S.held.trades + " time" + (S.held.trades === 1 ? "" : "s") + "."), line("Long bond", B.held, B.bh, B.held.trades ? "" : "The rule never fired, so it sat out the fall.")]),
      card("Profile 2: stay out", "Written by gpt-4o-mini", "A strategy that resolved to holding no position at all. Its return is zero by construction, so it wins whenever the market it would have held goes down.",
        [signed(REPORTED.two.ret, 1) + "% against " + signed(REPORTED.bh.ret, 1) + "% for buy and hold. ", h("span", { class: "pp-win", text: "Beat buy and hold" })],
        [line("Long bond", B.flat, B.bh, "")])
    ]));
    var segSlot = h("div", { class: "controls" }); root.appendChild(segSlot);
    var g = h("div", { class: "plot-grid" }); root.appendChild(g);
    function cell(title, hgt) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); g.appendChild(c); b._t = c.firstChild; b._noPin = true; b._solo = true; return b; }
    var bA = cell("As the paper reports them: return over 2023 and 2024 on TLT", 320), bB = cell("", 320);
    K.plot(bA, [{ type: "bar", x: ["Buy and hold", "Profile 1: buy the dip", "Profile 2: stay out"], y: [REPORTED.bh.ret, REPORTED.one.ret, REPORTED.two.ret], marker: { color: [PINK, C.GOLD_HI, AQUA] }, text: [signed(REPORTED.bh.ret, 1) + "%", signed(REPORTED.one.ret, 1) + "%", "0.0%"], textposition: "outside", textfont: { color: "#e4e8ff" }, cliponaxis: false,
      customdata: ["Sharpe ratio " + REPORTED.bh.sharpe, "Sharpe ratio " + REPORTED.one.sharpe + ", in the market " + REPORTED.one.density + "% of days", "no position, no return"], hovertemplate: "%{x}: %{y:.1f}%<br>%{customdata}<extra>reported by the paper</extra>" }],
      { showlegend: false, hovermode: "closest", xaxis: K.axis({}), yaxis: K.axis({ title: { text: "Total return, %" }, range: [-9, 12], zeroline: true }), margin: { r: 16, t: 30 } });
    var seg = K.seg("Rerun on", [{ id: "US20", label: "Long bond" }, { id: "SILVER", label: "Silver" }], mk, function (m) { mk = m; rerun(); });
    function rerun() {
      var one = slice(run(mk, "held"), "recent"), two = slice(run(mk, "flat"), "recent");
      bB._t.textContent = "Rerun here: growth of 100, " + P.names[mk] + " futures, " + one.d[0].slice(0, 7) + " to " + one.d[one.d.length - 1].slice(0, 7);
      K.plot(bB, [{ x: one.d, y: curve(one.bh), mode: "lines", name: "Buy and hold", line: { color: PINK, width: 2 }, hovertemplate: "%{y:.1f}<extra>Buy and hold</extra>" }, { x: one.d, y: curve(one.ret), mode: "lines", name: "Profile 1: buy the dip", line: { color: C.GOLD_HI, width: 3.2 }, hovertemplate: "%{y:.1f}<extra>Buy the dip</extra>" },
        { x: one.d, y: curve(two.ret), mode: "lines", name: "Profile 2: stay out", line: { color: AQUA, width: 2, dash: "dash" }, hovertemplate: "%{y:.1f}<extra>Stay out</extra>" }],
        { uirevision: mk, xaxis: K.axis({ type: "date" }), yaxis: K.axis({ title: { text: "Growth of 100" } }), margin: { r: 16 } });
    }
    segSlot.appendChild(seg); rerun();
    root.appendChild(h("p", { class: "fig-text" }, ["Both profiles beat buy and hold in the paper. Carried on to December 2026, they still do on the long bond, which kept falling, and not on silver: there the rule made " + signed(S.held.total, 1) + "% while silver returned " + signed(S.bh.total, 1) + "%. Over the paper's own two years it was " + signed(S0.held.total, 1) + "% against " + signed(S0.bh.total, 1) + "%. The paper gives no thresholds for profile 1, so the rerun uses the standard form of the rule, and it was not tuned to this window. Trying every reasonable version instead: on the long bond " + gp.beat + " of " + gp.versions + " beat buy and hold, " + gp.beat_and_traded + " of them by trading and the rest by standing aside while it fell. On silver " + gs.beat + " of " + gs.versions + " beat it. The figures in the left chart are the paper's own, from ", h("a", { class: "link", href: "https://arxiv.org/abs/2608.23308", target: "_blank", rel: "noopener", text: "arXiv:2608.23308" }), ". Its authors call the first profile a genuine, if sparse, edge on this one ticker and window."]));
  }

  function build(root) {
    var P = window.PAPER, code = "US20", kind = "held", win = "recent";
    winners(root, P);
    root.appendChild(h("h3", { class: "lead-sub", text: "Try them on other markets and other periods" }));
    var segM = K.seg("Market", P.order.map(function (c) { return { id: c, label: P.names[c] }; }), code, function (c) { code = c; draw(); });
    var segK = K.seg("Strategy", ["held", "signal", "rsi2", "flat"].map(function (k) { return { id: k, label: LABEL[k] }; }), kind, function (k) { kind = k; draw(); });
    var segW = K.seg("Period", [{ id: "recent", label: "2023 to December 2026" }, { id: "paper", label: "The paper's own window, 2023 and 2024" }, { id: "full", label: "Full history" }], win, function (w) { win = w; draw(); });
    root.appendChild(h("div", { class: "filter fan-controls" }, [segM, segW])); root.appendChild(h("div", { class: "controls" }, [segK]));
    var tiles = h("div", { class: "stats" }), cap = h("p", { class: "fig-text", "aria-live": "polite" }); root.appendChild(tiles); root.appendChild(cap);
    function cell(title, hgt) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); root.appendChild(c); b._t = c.firstChild; b._noPin = true; return b; }
    var bP = cell("", 300), bR = cell("", 200), bE = cell("Growth of 100", 280);
    root.appendChild(h("h3", { class: "lead-sub", text: "Every market, scored the paper's way: a strategy wins only if it beats buy and hold on both Sharpe ratio and total return" }));
    var tblSlot = h("div"); root.appendChild(tblSlot);
    var sG = K.fig(root, "Was it the thresholds?", "The paper gives no thresholds, so the three versions above are the standard ones. This is every other reasonable choice over the full history: RSI lengths from 2 to 14 days and entry levels from 10 to 40, each held until RSI is back above 50. Cells show the Sharpe ratio minus buy and hold's.");
    var bG = K.box(sG, 300), capG = h("p", { class: "fig-text" }); sG.appendChild(capG); bG._noPin = true;

    function draw() {
      var B = slice(run(code, kind), win), X = slice(run(code, "x50"), win), S = stats(B.ret, B.pos), H = stats(B.bh), beat = S.sharpe > H.sharpe && S.total > H.total, n = B.ret.length;
      tiles.textContent = "";
      [K.stat("Total return", signed(S.total, 1) + "%", "buy and hold " + signed(H.total, 1) + "%"), K.stat("Sharpe ratio", num(S.sharpe, 2), "buy and hold " + num(H.sharpe, 2)), K.stat("In the market", num(S.in_market, 0) + "%", "of " + num(n) + " days"), K.stat("Trades", num(S.trades), B.d[0] + " to " + B.d[n - 1]),
        K.stat("By the paper's test", beat ? "Beats buy and hold" : "Does not", beat && S.in_market < 1 ? "by not being in the market" : "needs both a higher Sharpe and a higher return")].forEach(function (t) { tiles.appendChild(t); });
      cap.textContent = kind === "flat" ? "This is the second of the paper's two winners: a strategy that never took a position. Its return is zero by construction, so it beats buy and hold exactly when the market falls over the window, and never otherwise. Here buy and hold returned " + signed(H.total, 1) + "%."
        : (S.trades === 0 ? "The rule never fired in this period: " + P.names[code] + " was never both oversold and above its 200-day average. It returned nothing, which " + (beat ? "beats a market that fell " + num(-H.total, 1) + "%. That is the same way the paper's second winner won." : "loses to a market that rose " + num(H.total, 1) + "%.")
          : "The rule traded " + S.trades + " time" + (S.trades === 1 ? "" : "s") + " and was in the market " + num(S.in_market, 1) + "% of the time. Gold bands mark the days it held. " + (beat ? "It beat buy and hold on both measures here." : S.sharpe > H.sharpe ? "Its Sharpe ratio is higher than buy and hold's, but it earned less, because it is out of the market most days. By the paper's test that is not a win." : "It did not beat buy and hold."));
      var bands = [], a = -1; for (var i = 0; i <= n; i++) { var on = i < n && B.pos[i] > 0; if (on && a < 0) a = i; if (!on && a >= 0) { bands.push({ type: "rect", x0: B.d[a], x1: B.d[Math.min(i, n - 1)], yref: "paper", y0: 0, y1: 1, fillcolor: "rgba(255,231,174,0.22)", line: { width: 0 }, layer: "below" }); a = -1; } }
      var rx = [B.d[0], B.d[n - 1]], log = win === "full";
      bP._t.textContent = P.names[code] + " futures with the 200-day average";
      K.plot(bP, [{ x: B.d, y: B.idx, mode: "lines", name: "Price, growth of 100", line: { color: "#d6deff", width: 1.3 }, hovertemplate: "%{y:,.0f}<extra>Price</extra>" }, { x: B.d, y: B.ma, mode: "lines", name: "200-day average", line: { color: C.GOLD_HI, width: 1.6 }, hovertemplate: "%{y:,.0f}<extra>200-day</extra>" }],
        { uirevision: code + win, shapes: bands, xaxis: K.axis({ type: "date", range: rx }), yaxis: K.axis(log ? { type: "log" } : {}), margin: { r: 16 } });
      var thr = kind === "rsi2" ? 10 : 30;
      bR.parentNode.style.display = kind === "flat" ? "none" : "";
      if (kind !== "flat") { bR._t.textContent = (kind === "rsi2" ? "Two-day" : "Fourteen-day") + " RSI, with the entry level at " + thr;
        K.plot(bR, [{ x: B.d, y: B.rsi, mode: "lines", name: "RSI", line: { color: C.BLUE, width: 1 }, hovertemplate: "%{y:.0f}<extra>RSI</extra>" }], { showlegend: false, uirevision: code + win + kind, xaxis: K.axis({ type: "date", range: rx }), yaxis: K.axis({ range: [0, 100], dtick: 25 }), margin: { r: 16 },
          shapes: bands.concat([{ type: "line", xref: "paper", x0: 0, x1: 1, y0: thr, y1: thr, line: { color: PINK, width: 1, dash: "dash" } }]) }); }
      K.plot(bE, [{ x: B.d, y: curve(B.bh), mode: "lines", name: "Buy and hold", line: { color: PINK, width: 1.8 }, hovertemplate: "%{y:,.1f}<extra>Buy and hold</extra>" }, { x: B.d, y: curve(X.ret), mode: "lines", name: "50/200-day cross, the paper's baseline", line: { color: AQUA, width: 1.4, dash: "dot" }, hovertemplate: "%{y:,.1f}<extra>50/200-day cross</extra>" },
        { x: B.d, y: curve(B.ret), mode: "lines", name: LABEL[kind], line: { color: C.GOLD_HI, width: 2.6 }, hovertemplate: "%{y:,.1f}<extra>" + SHORT[kind] + "</extra>" }],
        { uirevision: code + win, xaxis: K.axis({ type: "date", range: rx }), yaxis: K.axis(log ? { type: "log", title: { text: "Growth of 100, log scale" } } : { title: { text: "Growth of 100" } }), margin: { r: 16 } });
      var keys = ["signal", "held", "rsi2", "flat", "x50"];
      tblSlot.textContent = "";
      tblSlot.appendChild(K.table(["", "Buy and hold"].concat(keys.map(function (k) { return SHORT[k]; })), P.order.map(function (c) { var w = P.markets[c].windows[win];
        return { hot: c === code, cells: [P.names[c], signed(w.bh.total, 0) + "%, Sharpe " + num(w.bh.sharpe, 2)].concat(keys.map(function (k) { var s = w[k]; return (s.beat ? "Beats: " : "") + signed(s.total, 0) + "%, " + num(s.sharpe, 2); })) }; })));
      var M = P.markets[code], base = M.windows.full.bh, z = M.grid.sharpe.map(function (row) { return row.map(function (v) { return v - base.sharpe; }); }), flat = [].concat.apply([], z), lim = Math.max.apply(null, flat.map(Math.abs)) || 1, both = 0, hi = 0;
      M.grid.sharpe.forEach(function (row, i) { row.forEach(function (v, j) { if (v > base.sharpe) hi++; if (v > base.sharpe && M.grid.total[i][j] > base.total) both++; }); });
      K.plot(bG, [{ type: "heatmap", x: P.thrs.map(String), y: P.lens.map(String), z: z, zmin: -lim, zmax: lim, colorscale: [[0, "#b8336a"], [0.5, "#161c3d"], [1, "#a8822f"]], showscale: false, xgap: 2, ygap: 2,
        text: z.map(function (row) { return row.map(function (v) { return signed(v, 2); }); }), texttemplate: "%{text}", textfont: { size: 11, color: "#e4e8ff" }, hovertemplate: "RSI over %{y} days, enter below %{x}: Sharpe %{text} against buy and hold<extra></extra>" }],
        { showlegend: false, hovermode: "closest", uirevision: code, xaxis: K.axis({ type: "category", title: { text: "Enter when RSI is below" } }), yaxis: K.axis({ type: "category", title: { text: "RSI length, days" } }), margin: { r: 16, t: 20 } });
      capG.textContent = P.names[code] + ", " + M.first.slice(0, 4) + " to " + M.last.slice(0, 4) + ": " + hi + " of " + flat.length + " versions had a higher Sharpe ratio than buy and hold (" + num(base.sharpe, 2) + "), and " + both + " of " + flat.length + " beat it on both Sharpe ratio and total return (" + signed(base.total, 0) + "%), which is the paper's test.";
    }
    draw();

    var V = P.variants, wins = { paper: 0, full: 0 }, idle = 0, tot = 0, flatW = { paper: 0, full: 0 };
    P.order.forEach(function (c) { V.forEach(function (k) { tot++; ["paper", "full"].forEach(function (w) { if (P.markets[c].windows[w][k].beat) wins[w]++; }); var s = P.markets[c].windows.paper[k]; if (s.beat && s.in_market < 5) idle++; }); ["paper", "full"].forEach(function (w) { if (P.markets[c].windows[w].flat.beat) flatW[w]++; }); });
    var B20 = P.markets.US20.windows, SP = P.markets.SP500.windows.full, SI = P.markets.SILVER.windows.paper;
    K.findings(root, "What applying them says", [
      "The paper is right that strategies like these can beat buy and hold, and on the long bond the result reproduces here. Over 2023 and 2024, " + wins.paper + " of " + tot + " market and rule combinations beat buy and hold on both Sharpe ratio and total return. On the long bond future buy and hold lost " + num(-B20.paper.bh.total, 1) + "% while the 14-day RSI rule returned " + signed(B20.paper.held.total, 1) + "%. On silver, buy and hold returned " + signed(SI.bh.total, 1) + "% and the three versions of the rule returned " + V.map(function (k) { return signed(SI[k].total, 1) + "%"; }).join(", ") + ".",
      "How they won matters for what to expect next. In the paper both winners were on the long Treasury bond fund, which fell over those two years. One was an RSI rule that was in the market about a tenth of the time. The other never traded at all. Here, " + idle + " of the " + wins.paper + " wins came from rules that were in the market less than 5% of the time. The paper's own headline is the other 38 of its 40 strategies, which did not beat buy and hold, and a plain 50-day and 200-day cross that no model wrote scored above the average strategy from every one of the models. That cross is the trend filter backtested above.",
      "Over the full history none of it holds up: " + wins.full + " of " + tot + " market and rule combinations beat buy and hold on both measures, and doing nothing beat it in " + flatW.full + " of " + P.order.length + " markets. A strategy that wins by standing aside wins only while the market is falling.",
      "There is something real underneath, and it is not what the paper's test rewards. On the S&P 500 the two-day RSI rule had a Sharpe ratio of " + num(SP.rsi2.sharpe, 2) + " against " + num(SP.bh.sharpe, 2) + " for buy and hold while being in the market " + num(SP.rsi2.in_market, 0) + "% of the time. Buying short dips in an uptrend has paid per day of risk taken, though the 95% interval for that difference in Sharpe ratio runs from " + signed(SP.rsi2.boot.lo, 2) + " to " + signed(SP.rsi2.boot.hi, 2) + ". It returned " + signed(SP.rsi2.total, 0) + "% in total against " + signed(SP.bh.total, 0) + "%, because the other " + num(100 - SP.rsi2.in_market, 0) + "% of days it earned nothing.",
      "What could not be reproduced: the paper publishes no code and no thresholds, it tested ETFs and this is futures, its rule had a volume gate and this data has no volume. The three versions here are the standard forms of the rule it describes, fixed before any result was looked at.",
      "Method: lab/paper.py. One-day lag between signal and trade as in the paper, " + num(P.cost_bp) + " basis points per switch, nothing earned while out. Source: Tian, Ding, Wu and Chan, FIDES, arXiv:2608.23308, which its authors describe as a test of whether a model's description, code and results agree, not as evidence about market performance. A backtest on historical data, not investment advice."
    ]).appendChild(h("p", { class: "fig-text muted" }, ["Source: ", h("a", { class: "link", href: "https://arxiv.org/abs/2608.23308", target: "_blank", rel: "noopener", text: "FIDES: A Concordance Protocol for LLM-Generated Trading Strategies" }), ", reported by ", h("a", { class: "link", href: "https://algotrader.ch/blog/ai-trading-strategies-beat-buy-and-hold/", target: "_blank", rel: "noopener", text: "algotrader.ch" }), "."]));
    K.enhance(root);
  }

  window.Paper = {
    mount: function (root) {
      var status = h("p", { class: "muted lab-status", text: "Loading the test." }); root.appendChild(status);
      Promise.all([K.loadScript("data/paper-data.js"), K.loadScript("data/protect-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () { if (!root.isConnected) return; root.removeChild(status); build(root); })
        .catch(function (e) { status.textContent = "The test could not load. Reload the page to try again."; if (window.console) console.error(e); });
    },
    run: run, slice: slice, stats: stats
  };
})();
