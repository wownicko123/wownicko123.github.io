/*
  Where NQ "should" be (lab/dislocation.py): the gap between Nasdaq 100 futures
  and the value S&P 500 futures imply, replayed bar by bar. The surface is the
  gap measured over eight lookbacks at once; the flat sheet is zero, where NQ
  "should" be; the ball is where it is.
*/
(function () {
  "use strict";
  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors, PINK = "#e24d8b", AQUA = "#00a888", token = 0, SPAN = 80, stopCurrent = null;
  function signed(x, d) { return (x > 0 ? "+" : x < 0 ? "-" : "") + num(Math.abs(x), d); }
  function build(root) {
    var mine = ++token, D = window.DISLOC, R = D.replay, n = R.t.length, Hn = D.horizons.length, hi = D.horizons.indexOf(D.L), i = n - 1, whole = Math.max(1, Math.ceil((n - SPAN) / 500)), hop = whole, clock = window.ReplayClock(60), playing = false, angle = -1.0, timer = null;
    var play = h("button", { class: "mini-btn", type: "button", text: "Play the replay" }), next = h("button", { class: "mini-btn ghost", type: "button", text: "Jump to the next signal" });
    var sl = UI.slider("dl-i", "Bar ending", SPAN, n - 1, 1, i, function (v) { return R.t[+v]; });
    root.appendChild(h("div", { class: "filter fan-controls" }, [play, K.seg("Speed", [{ id: 1, label: "Bar by bar" }, { id: 2, label: "Whole record" }], 2, function (v) { hop = +v === 1 ? 1 : whole; }), next, sl.wrap]));
    var tiles = h("div", { class: "stats" }); root.appendChild(tiles);
    var g = h("div", { class: "plot-grid one" }); root.appendChild(g);
    function cell(title, hgt, parent) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); (parent || g).appendChild(c); b._noPin = true; b._solo = true; return b; }
    var b3 = cell("The gap, over eight lookbacks. The sheet is where NQ should be; the ball is where it is. Drag to turn it", 430), bL = cell("NQ, and where ES says it should be, over the same bars", 280);
    function draw() {
      var a = i - SPAN + 1, xs = [], z = [], k, j; for (k = a; k <= i; k++) xs.push(k - i);
      for (j = 0; j < Hn; j++) z.push(R.z[j].slice(a, i + 1).map(function (v) { return v === null ? 0 : Math.max(-5, Math.min(5, v)); }));
      var now = R.z[hi][i] || 0, ys = D.horizons.map(function (v, q) { return q; });
      window.Plotly.react(b3, [{ type: "surface", x: xs, y: ys, z: z, cmin: -3.5, cmax: 3.5, colorscale: [[0, "#ff9a5a"], [0.25, "#e24d8b"], [0.5, "#1a2156"], [0.75, "#7d92ff"], [1, "#e4e8ff"]], showscale: false, opacity: 0.96, contours: { x: { show: true, color: "rgba(228,232,255,0.12)", width: 1 }, y: { show: true, color: "rgba(228,232,255,0.18)", width: 1 } }, hovertemplate: "%{x} bars ago, lookback %{y}<br>gap %{z:.1f}<extra></extra>" },
        { type: "surface", x: [xs[0], 0], y: [0, Hn - 1], z: [[0, 0], [0, 0]], colorscale: [[0, "rgba(125,220,255,0.5)"], [1, "rgba(125,220,255,0.5)"]], showscale: false, opacity: 0.22, hoverinfo: "skip" },
        { type: "scatter3d", mode: "lines", x: [0, 0], y: [hi, hi], z: [0, now], line: { color: "#ffe7ae", width: 6 }, hoverinfo: "skip" },
        { type: "scatter3d", mode: "markers+text", x: [0, 0], y: [hi, hi], z: [now, 0], text: ["NQ is here", "NQ should be here"], textposition: ["bottom center", "top center"], textfont: { size: 12, color: ["#ffffff", "#9fe6ff"] }, marker: { size: [8, 3], color: ["#ffffff", "#9fe6ff"] }, hoverinfo: "skip" }],
        { paper_bgcolor: "rgba(0,0,0,0)", showlegend: false, margin: { l: 0, r: 0, t: 0, b: 0 }, font: { family: K.FONT, color: "#969fc4", size: 11 }, uirevision: playing ? undefined : "keep",
          scene: { xaxis: { title: { text: "Bars ago" }, gridcolor: "#2f3759", showbackground: false }, yaxis: { title: { text: "Lookback, bars" }, tickvals: ys, ticktext: D.horizons.map(String), gridcolor: "#2f3759", showbackground: false }, zaxis: { title: { text: "Gap, in its usual sizes" }, range: [-5, 5], gridcolor: "#2f3759", showbackground: false },
            aspectratio: { x: 1.7, y: 0.8, z: 0.6 }, camera: { eye: { x: 1.9 * Math.cos(angle), y: 1.9 * Math.sin(angle), z: 0.8 }, center: { x: 0, y: 0, z: -0.12 } } } }, { displayModeBar: false, responsive: true });
      var nq = [100], fair = [100]; for (k = a + 1; k <= i; k++) { nq.push(nq[nq.length - 1] * (1 + R.nq[k] / 1e5)); fair.push(fair[fair.length - 1] * (1 + R.beta[k] * R.es[k] / 1e5)); }
      var lab = R.t.slice(a, i + 1), bands = [], s0 = -1; for (k = a; k <= i + 1; k++) { var on = k <= i && R.pos[k] !== 0; if (on && s0 < 0) s0 = k; if (!on && s0 >= 0) { bands.push({ type: "rect", xref: "x", x0: s0 - a, x1: k - 1 - a, yref: "paper", y0: 0, y1: 1, fillcolor: R.pos[s0] > 0 ? "rgba(0,168,136,0.16)" : "rgba(226,77,139,0.16)", line: { width: 0 }, layer: "below" }); s0 = -1; } }
      window.Plotly.react(bL, [{ x: xs.map(function (v, q) { return q; }), y: fair, mode: "lines", name: "Where ES says NQ should be", line: { color: "#9fe6ff", width: 1.6, dash: "dash" }, text: lab, hovertemplate: "%{text}: %{y:.2f}<extra>Implied by ES</extra>" },
        { x: xs.map(function (v, q) { return q; }), y: nq, mode: "lines", name: "NQ", line: { color: C.GOLD_HI, width: 2.4 }, text: lab, hovertemplate: "%{text}: %{y:.2f}<extra>NQ</extra>" }],
        { paper_bgcolor: "rgba(0,0,0,0)", plot_bgcolor: "rgba(0,0,0,0)", font: { family: K.FONT, color: "#969fc4", size: 12 }, margin: { l: 50, r: 16, t: 34, b: 40 }, legend: { orientation: "h", y: 1.12, x: 0, font: { size: 11 } }, shapes: bands, hovermode: "x unified",
          xaxis: { showgrid: false, tickvals: [0, SPAN / 2, SPAN - 1], ticktext: [lab[0].slice(5), lab[SPAN / 2].slice(5), lab[SPAN - 1].slice(5)], color: "#969fc4" }, yaxis: { gridcolor: "#1c2244", title: { text: "Both start at 100" }, color: "#969fc4" } }, { displayModeBar: false, responsive: true });
      tiles.textContent = "";
      [K.stat("Bar", R.t[i], "hourly bars, " + D.first.slice(0, 4) + " to " + D.last.slice(0, 4)), K.stat("The gap now", signed(now, 1), "in units of its usual size, over " + D.L + " bars"), K.stat("NQ per unit of ES", num(R.beta[i], 2), "its usual move, from the last " + D.W + " bars"),
        K.stat("Position", R.pos[i] > 0 ? "Long NQ, short ES" : R.pos[i] < 0 ? "Short NQ, long ES" : "None", "enters beyond " + num(D.zin, 0) + ", leaves at zero"), K.stat("Signal", Math.abs(now) >= D.zin ? (now < 0 ? "NQ too low" : "NQ too high") : "Inside the band", "green bands long NQ, pink short")].forEach(function (t) { tiles.appendChild(t); });
    }
    function loop() { clearTimeout(timer); timer = null; if (mine !== token || !root.isConnected || !playing) return; if (i >= n - 1) { playing = false; play.textContent = "Play the replay"; return; } i = Math.min(n - 1, i + (hop === 1 ? 1 : Math.round(clock.step(n - SPAN, 1)))); angle += 0.004; sl.input.value = i; sl.set(i); draw(); timer = setTimeout(loop, 80); }
    play.addEventListener("click", function () { playing = !playing; play.textContent = playing ? "Pause" : "Play the replay"; if (playing) { clock.reset(); if (i >= n - 1) i = SPAN; loop(); } else { clearTimeout(timer); timer = null; } });
    next.addEventListener("click", function () { playing = false; clearTimeout(timer); timer = null; play.textContent = "Play the replay"; for (var k = i + 1; k < n; k++) if (R.pos[k] !== 0 && R.pos[k - 1] === 0) { i = Math.min(n - 1, k + 6); break; } sl.input.value = i; sl.set(i); draw(); });
    sl.input.addEventListener("input", function () { playing = false; clearTimeout(timer); timer = null; play.textContent = "Play the replay"; i = +sl.input.value; sl.set(i); draw(); });
    draw();

    var s2 = K.fig(root, "Does it make money?", "The rule was fixed before the results: a gap measured over " + D.L + " bars, entry when it is beyond " + num(D.zin, 0) + " of its usual sizes, exit at zero or after " + D.hold + " bars, one basis point of cost on each leg of each trade. The answer depends entirely on which years you look at, and the reason is in the table beneath.");
    var bE = K.box(s2, 320), N = D.results.net, G = D.results.gross;
    K.plot(bE, [{ x: D.eq.d, y: D.eq.gross, mode: "lines", name: "Before costs", line: { color: C.BLUE, width: 1.4, dash: "dot" }, hovertemplate: "%{y:.1f}<extra>Before costs</extra>" }, { x: D.eq.d, y: D.eq.net, mode: "lines", name: "After costs", line: { color: C.GOLD_HI, width: 2.6 }, hovertemplate: "%{y:.1f}<extra>After costs</extra>" }],
      { xaxis: K.axis({ type: "date" }), yaxis: K.axis({ title: { text: "Growth of 100" } }), margin: { r: 16 }, shapes: [{ type: "line", x0: D.split, x1: D.split, yref: "paper", y0: 0, y1: 1, line: { color: C.HAZE, width: 1, dash: "dash" } }],
        annotations: [{ x: D.split, y: 1, yref: "paper", xanchor: "left", xshift: 6, yanchor: "top", showarrow: false, text: "out of sample from here", font: { size: 11, color: C.HAZE } }] });
    s2.appendChild(K.table(["", "Return after costs", "Sharpe ratio", "Trades", "Buy and hold NQ, return", "Buy and hold NQ, Sharpe"], [["all", "Whole period"], ["ins", "In sample, to June 2021"], ["oos", "Out of sample, from July 2021"]].map(function (r) {
      return { hot: r[0] === "oos", cells: [r[1], signed(N[r[0]].total, 1) + "%", num(N[r[0]].sharpe, 2), num(N[r[0]].trades), signed(D.hold_nq[r[0]].total, 0) + "%", num(D.hold_nq[r[0]].sharpe, 2)] }; })));
    s2.appendChild(h("h3", { class: "lead-sub", text: "The data, year by year: can these prices be trusted?" }));
    s2.appendChild(K.table(["Year", "Hourly bars", "Do ES and NQ move together within a bar?", "Does the gap bounce back by itself?", "Strategy return after costs", "Trades"], D.quality.map(function (q) {
      return { hot: q.corr < 0.7, cells: [String(q.year), num(q.bars), "correlation " + num(q.corr, 2), "correlation with the bar before " + num(q.bounce, 2), signed(q.net, 1) + "%", num(q.trades)] }; })));
    var g2 = h("div", { class: "plot-grid" }); s2.appendChild(g2);
    var bG = cell("Sharpe ratio after costs, every setting. Left: in sample. Right: out of sample", 320, g2), bLL = cell("Does ES lead NQ at this speed?", 320, g2);
    var zf = D.grid.ins.map(function (row, a) { return row.concat([null]).concat(D.grid.oos[a]); }), xl = D.Zs.map(function (v) { return "in " + v; }).concat([" "]).concat(D.Zs.map(function (v) { return "out " + v; }));
    K.plot(bG, [{ type: "heatmap", x: xl, y: D.Ls.map(String), z: zf, zmin: -2.5, zmax: 2.5, colorscale: [[0, "#b8336a"], [0.5, "#161c3d"], [1, "#a8822f"]], showscale: false, xgap: 2, ygap: 2, hoverongaps: false, text: zf.map(function (r) { return r.map(function (v) { return v === null ? "" : signed(v, 1); }); }), texttemplate: "%{text}", textfont: { size: 11, color: "#e4e8ff" }, hovertemplate: "lookback %{y}, entry %{x}: Sharpe %{text}<extra></extra>" }],
      { showlegend: false, hovermode: "closest", xaxis: K.axis({ type: "category", title: { text: "Entry level, in sample then out of sample" } }), yaxis: K.axis({ type: "category", title: { text: "Lookback, bars" } }), margin: { r: 10, t: 16 } });
    K.plot(bLL, [{ type: "bar", x: D.lead.map(function (l) { return l.k === 0 ? "same bar" : l.k > 0 ? "ES " + l.k + " earlier" : "NQ " + (-l.k) + " earlier"; }), y: D.lead.map(function (l) { return l.c; }), marker: { color: D.lead.map(function (l) { return l.k === 0 ? C.GOLD : "rgba(125,146,255,0.7)"; }) }, hovertemplate: "%{x}: %{y:.3f}<extra></extra>" }],
      { showlegend: false, xaxis: K.axis({ tickangle: -30 }), yaxis: K.axis({ title: { text: "Correlation of returns" } }), margin: { r: 16, t: 16, b: 70 } });
    var bad = D.quality.filter(function (q) { return q.corr < 0.7; }), good = D.quality.filter(function (q) { return q.corr >= 0.7; }), sum = function (a) { return a.reduce(function (s, q) { return s + q.net; }, 0); }, posOut = [].concat.apply([], D.grid.oos).filter(function (v) { return v > 0; }).length;
    K.findings(root, "What the test says, and why I do not believe the good part", [
      "On paper it looks excellent: " + signed(N.ins.total, 0) + "% in sample with a Sharpe ratio of " + num(N.ins.sharpe, 2) + ", and " + num(D.win_rate, 0) + "% of trades profitable. Out of sample, on the same rule, it returned " + signed(N.oos.total, 1) + "% with a Sharpe ratio of " + num(N.oos.sharpe, 2) + ". Buy and hold NQ made " + signed(D.hold_nq.oos.total, 0) + "% over that stretch.",
      "The in-sample profit is a fault in the data, not an edge. In " + bad.map(function (q) { return q.year; }).join(", ") + " the two futures show a correlation of only " + bad.map(function (q) { return num(q.corr, 2); }).join(", ") + " within a bar. Measured properly, at the same moment each day, it is about 0.9. Prints that are not taken at the same moment create a gap that is not there, and the next bar removes it. Those years produced " + signed(sum(bad), 0) + " percentage points of the strategy's return. The years with clean prices (" + good.map(function (q) { return q.year; }).join(", ") + ") produced " + signed(sum(good), 1) + ".",
      "This is the most common way a pairs backtest fools its author, and the check is cheap: before trusting a spread, confirm that the two legs move together within a bar as tightly as they do across days, and that the spread does not bounce back by itself at a lag of one bar.",
      "Out of sample, " + posOut + " of the " + D.Ls.length * D.Zs.length + " settings still had a positive Sharpe ratio, mostly the shortest lookbacks. Short gaps closing within a few hours is what the order-flow papers predict, and it is also where a one-bar delay and a one-basis-point cost matter most. I would not trade it on this evidence.",
      "ES does not usefully lead NQ at an hourly clock: the correlation between ES in one bar and NQ in the next is " + num(D.lead.filter(function (l) { return l.k === 1; })[0].c, 2) + " over the whole sample, and that too comes from the badly timed years. The lead-lag the papers measure lives at seconds, and needs the order book.",
      "What was not tested is the strategy as its sources describe it. The papers named in the video you sent (The Price Impact of Order Book Events, by Cont, Kukanov and Stoikov; Cross-Asset Market Order Flow, Liquidity, and Price Discovery; Returns and Order Flow Imbalances: Intraday Dynamics and Macroeconomic News Effects; Detecting Lead-Lag Relationships in Stock Returns and Portfolio Strategies; Signature Decomposition Method Applying to Pair Trading; and two on passive market impact) work from order-book events and order-flow imbalance at intervals of seconds. That needs exchange data this site does not have. This is the price-only version at an hourly clock, and it should be read as a test of that, not of them.",
      "Hourly prices are missing from April 2024 to 20 March 2025 and from 16 April to 8 June 2026, because no free source covers them. The test skips those months and the days on which one contract replaced another. From March 2025 the prices are public copies on GitHub.", "Method: lab/dislocation.py. " + num(D.bars) + " hourly bars. NQ's usual move per unit of ES is re-estimated on every bar from the " + D.W + " before it. A backtest on historical data, not investment advice."
    ]);
    stopCurrent = function () { playing = false; clearTimeout(timer); timer = null; };
    if(window.DemoPlayback)window.DemoPlayback.bind(b3,play,root);
    K.enhance(root);
  }
  window.Disloc = {
    mount: function (root) { var status = h("p", { class: "muted lab-status", text: "Loading the hourly bars." }); root.appendChild(status);
      Promise.all([K.loadScript("data/dislocation-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () { if (!root.isConnected) return; root.removeChild(status); build(root); }).catch(function (e) { status.textContent = "The replay could not load. Reload the page to try again."; if (window.console) console.error(e); }); },
    cleanup: function () { token++; if (stopCurrent) stopCurrent(); stopCurrent = null; }
  };
})();
