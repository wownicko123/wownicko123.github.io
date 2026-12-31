/*
  When diversification disappears (lab/collapse.py).

  The landscape is drawn here from each month's correlation matrix: every market
  is a hill, placed so that markets which moved together stand together. When
  one factor drives everything the hills merge into a single mountain.

  The same module draws two data sets: twelve futures markets on daily returns
  (COLLAPSE) and fifteen world share indices on weekly returns (WORLDCOLLAPSE).
  Collapse.mount(root, { key, src }) chooses; the default is the first.
*/
(function () {
  "use strict";
  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors, PINK = "#e24d8b", AQUA = "#00a888", VIOLET = "#9887ef", live = [];
  var GCOL = { Shares: "#ffe7ae", Bonds: "#7d92ff", Metals: "#d9b25f", Energy: PINK, Currencies: AQUA, Americas: "#ffe7ae", Europe: "#7d92ff", Asia: AQUA };
  var WORDS = { 7: "seven", 12: "twelve", 15: "fifteen" };

  function build(root, D) {
  /* The size of a hill and of the map follow how tightly these markets sit, so both data sets fill the view: 0.24 and 1.7 for the twelve markets. */
  var co = []; D.frames.forEach(function (fr) { fr.xy.forEach(function (p) { co.push(Math.abs(p[0]), Math.abs(p[1])); }); }); co.sort(function (a, b) { return a - b; });
  var N = 40, SIG = D.unit === "sessions" ? 0.24 : Math.round(0.585 * co[Math.floor(co.length / 2)] * 100) / 100, LIM = D.unit === "sessions" ? 1.7 : Math.round((co[Math.floor(co.length * 0.99)] + 3 * SIG) * 10) / 10, GX = []; for (var q = 0; q < N; q++) GX.push(-LIM + 2 * LIM * q / (N - 1));
  function land(xy) { var z = []; for (var j = 0; j < N; j++) { var row = []; for (var i = 0; i < N; i++) { var s = 0; for (var k = 0; k < xy.length; k++) { var dx = GX[i] - xy[k][0], dy = GX[j] - xy[k][1]; s += Math.exp(-(dx * dx + dy * dy) / (2 * SIG * SIG)); } row.push(s); } z.push(row); } return z; }
  function at(xy, p) { var s = 0; xy.forEach(function (o) { var dx = p[0] - o[0], dy = p[1] - o[1]; s += Math.exp(-(dx * dx + dy * dy) / (2 * SIG * SIG)); }); return s; }

    var me = { alive: true }, F = D.frames, A = D.assets, k0 = A.length, daily = D.unit === "sessions", W = D.window + (daily ? " sessions" : " weeks"), WN = D.window + (daily ? "-session" : "-week"), NEXT = D.fwd + (daily ? " sessions" : " weeks"),
      many = WORDS[k0] || String(k0), what = daily ? "futures markets" : "world share indices", top0 = D.line > 0.6 ? 100 : 80, scale = k0 / 12, f = F.length - 1, playing = false, clock = window.ReplayClock(daily ? 60 : 45), angle = -0.9, tw = 0, timer = null;
    var play = h("button", { class: "mini-btn", type: "button", text: "Play through time" });
    live.push(me);
    var sl = UI.slider(daily ? "cl-f" : "cl-f-w", daily ? "Month ending" : "Week ending", 0, F.length - 1, 1, f, function (v) { return F[+v].d; });
    root.appendChild(h("div", { class: "filter fan-controls" }, [play, sl.wrap]));
    var tiles = h("div", { class: "stats" }); root.appendChild(tiles);
    var w3 = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: "The landscape of " + many + " " + (daily ? "markets" : "indices") + ". One hill each; hills merge when markets move as one. Drag to turn it" })]), b3 = h("div", { class: "plot" }); b3.style.height = K.scaled(440) + "px"; w3.appendChild(b3); root.appendChild(w3);
    var w1 = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: "Share of all movement explained by one factor. Select a point to jump to that " + (daily ? "month" : "date") })]), b1 = h("div", { class: "plot" }); b1.style.height = K.scaled(280) + "px"; b1._noPin = true; b1._solo = true; w1.appendChild(b1); root.appendChild(w1);
    var g = h("div", { class: "plot-grid" }); root.appendChild(g);
    function cell(title, hgt) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); g.appendChild(c); b._noPin = true; return b; }
    var bC = cell("Correlation between every pair, last " + W, 360), bR = cell("What each " + (daily ? "market" : "index") + " did over those " + W, 360);
    var names = A.map(function (a) { return a.name; }), cols = A.map(function (a) { return GCOL[a.group]; });

    function scene(xy) {
      var z = land(xy), top = Math.max(4.2 * scale, Math.max.apply(null, [].concat.apply([], z)) * 1.08);
      return { data: [{ type: "surface", x: GX, y: GX, z: z, colorscale: [[0, "#0b1030"], [0.25, "#27348f"], [0.6, "#7d92ff"], [1, "#ffe7ae"]], cmin: 0, cmax: 5 * scale, showscale: false, opacity: 0.94, hoverinfo: "skip",
          contours: { z: { show: true, start: 0.4, end: 8 * scale + 4, size: 0.5, color: "rgba(228,232,255,0.35)", width: 1 } }, lighting: { ambient: 0.75, diffuse: 0.6, specular: 0.15 } },
        { type: "scatter3d", mode: "markers+text", x: xy.map(function (p) { return p[0]; }), y: xy.map(function (p) { return p[1]; }), z: xy.map(function (p) { return at(xy, p) + 0.28; }), text: names, textposition: "top center", textfont: { size: 10, color: "#e4e8ff" },
          marker: { size: 5, color: cols, line: { color: "#04050b", width: 1 } }, customdata: A.map(function (a) { return a.group; }), hovertemplate: "%{text} (%{customdata})<extra></extra>" }],
        top: top };
    }
    function layout3(top) { return { paper_bgcolor: "rgba(0,0,0,0)", showlegend: false, margin: { l: 0, r: 0, t: 0, b: 0 }, font: { family: K.FONT, color: "#969fc4" }, uirevision: playing ? undefined : "keep",
      scene: { xaxis: { visible: false, range: [-LIM, LIM] }, yaxis: { visible: false, range: [-LIM, LIM] }, zaxis: { visible: false, range: [0, top] }, aspectratio: { x: 1.5, y: 1.5, z: 0.7 }, camera: { eye: { x: 1.45 * Math.cos(angle), y: 1.45 * Math.sin(angle), z: 0.85 }, center: { x: 0, y: 0, z: -0.2 } } } }; }
    function draw3(xy) { var S = scene(xy); window.Plotly.react(b3, S.data, layout3(S.top), { displayModeBar: false, responsive: true }); }
    function side() {
      var X = F[f], k = A.length, M = A.map(function () { return A.map(function () { return 1; }); }), c = 0, i, j;
      for (i = 0; i < k; i++) for (j = i + 1; j < k; j++) { M[i][j] = M[j][i] = X.c[c++]; }
      var avg = X.c.reduce(function (s, v) { return s + v; }, 0) / X.c.length;
      tiles.textContent = "";
      [K.stat(W + " to", X.d, daily ? "one frame a month" : "one frame every four weeks"), K.stat("Explained by one factor", num(X.s * 100, 1) + "%", "largest eigenvalue over the sum"), K.stat("Against pure noise", num(X.s / D.floor.mean, 1) + " times", "noise alone gives " + num(D.floor.mean * 100, 0) + "% on a window this short"),
        K.stat("Average pair correlation", (avg > 0 ? "+" : "") + num(avg, 2), "across all " + (k0 * (k0 - 1) / 2) + " pairs"), K.stat("Reading", X.s >= D.line ? "Concentrated" : X.s >= D.median ? "Above normal" : "Spread out", "median " + num(D.median * 100, 0) + "%, above " + num(D.line * 100, 0) + "% on " + num(D.above_line, 0) + "% of " + (daily ? "days" : "weeks"))].forEach(function (t) { tiles.appendChild(t); });
      K.plot(bC, [{ type: "heatmap", x: names, y: names, z: M, zmin: -1, zmax: 1, colorscale: [[0, "#e24d8b"], [0.5, "#11163a"], [1, "#ffe7ae"]], showscale: false, xgap: 1, ygap: 1, hovertemplate: "%{y} and %{x}: %{z:.2f}<extra></extra>" }],
        { showlegend: false, hovermode: "closest", uirevision: "c", xaxis: K.axis({ type: "category", tickangle: -45 }), yaxis: K.axis({ type: "category", autorange: "reversed" }), margin: { l: 84, r: 10, t: 10, b: 84 } });
      K.plot(bR, [{ type: "bar", orientation: "h", y: names, x: X.r, marker: { color: cols }, hovertemplate: "%{y}: %{x:.1f}%<extra></extra>" }],
        { showlegend: false, uirevision: "r", xaxis: K.axis({ title: { text: "Return over the window, %" }, range: daily ? [-25, 25] : [-45, 45] }), yaxis: K.axis({ autorange: "reversed" }), margin: { l: 84, r: 16, t: 10 } });
      if (b1.layout) window.Plotly.relayout(b1, { "shapes[2].x0": X.d, "shapes[2].x1": X.d });
    }
    function show(i) { f = i; sl.input.value = f; sl.set(f); draw3(F[f].xy); side(); }
    function loop() {
      clearTimeout(timer); timer = null;
      if (!me.alive || !root.isConnected || !playing) return;
      var a = F[f].xy, b = F[Math.min(f + 1, F.length - 1)].xy; tw += clock.step(F.length, 0.1); angle += 0.012;
      if (tw >= 1) { while (tw >= 2 && f < F.length - 2) { tw--; f++; } tw = 0; if (f >= F.length - 1) { playing = false; play.textContent = "Play through time"; return; } f++; sl.input.value = f; sl.set(f); side(); a = F[f].xy; b = F[Math.min(f + 1, F.length - 1)].xy; }
      draw3(a.map(function (p, k) { return [p[0] + (b[k][0] - p[0]) * tw, p[1] + (b[k][1] - p[1]) * tw]; }));
      timer = setTimeout(loop, 90);
    }
    play.addEventListener("click", function () { playing = !playing; play.textContent = playing ? "Pause" : "Play through time"; if (playing) { clock.reset(); tw = 0; if (f >= F.length - 1) f = 0; loop(); } else { clearTimeout(timer); timer = null; } });
    sl.input.addEventListener("input", function () { playing = false; clearTimeout(timer); timer = null; play.textContent = "Play through time"; show(+sl.input.value); });
    K.plot(b1, [{ x: D.dates, y: D.share.map(function (v) { return v * 100; }), mode: "lines", name: "One-factor share", line: { color: C.GOLD_HI, width: 1.3 }, hovertemplate: "%{y:.0f}%<extra></extra>" }],
      { showlegend: false, uirevision: "s", xaxis: K.axis({ type: "date" }), yaxis: K.axis({ title: { text: "Share of variance, %" }, range: [0, top0] }), margin: { r: 16 },
        shapes: [{ type: "rect", xref: "paper", x0: 0, x1: 1, y0: 0, y1: D.floor.p95 * 100, fillcolor: "rgba(125,146,255,0.14)", line: { width: 0 }, layer: "below" }, { type: "line", xref: "paper", x0: 0, x1: 1, y0: D.line * 100, y1: D.line * 100, line: { color: PINK, width: 1, dash: "dash" } }, { type: "line", x0: F[f].d, x1: F[f].d, yref: "paper", y0: 0, y1: 1, line: { color: "#e4e8ff", width: 1.5 } }],
        annotations: [{ xref: "paper", x: 0.01, y: D.floor.p95 * 100, yanchor: "top", xanchor: "left", showarrow: false, text: "what noise alone produces", font: { size: 11, color: "#969fc4" } }] });
    if (b1.on) b1.on("plotly_click", function (e) { var p = e.points && e.points[0]; if (!p) return; var d = String(p.x).slice(0, 10), k = F.findIndex(function (x) { return x.d >= d; }); playing = false; clearTimeout(timer); timer = null; play.textContent = "Play through time"; show(k < 0 ? F.length - 1 : k); });
    show(f);
    me.stop = function () { playing = false; clearTimeout(timer); timer = null; };
    if(window.DemoPlayback)window.DemoPlayback.bind(b3,play,root);
    var Q = D.quintiles, lo = Q[0], hi = Q[Q.length - 1], base = window.COLLAPSE, best = Math.max.apply(null, Q.map(function (x) { return x.ret; })), nq = Q.reduce(function (a, x) { return a + x.n; }, 0);
    var first = "Across " + many + " " + what + " from " + D.first.slice(0, 4) + " to " + D.last.slice(0, 4) + ", one factor typically explained " + num(D.median * 100, 0) + "% of all movement over a " + WN + " window. " +
      (daily ? "It rose above 50% on " + num(D.above_half, 0) + "% of days." : "It was above 50% in " + num(D.above_half, 0) + "% of weeks" + (base && base !== D ? ", against " + num(base.above_half, 0) + "% of days for the twelve markets across asset classes above, where the typical reading is " + num(base.median * 100, 0) + "%. Owning shares in " + many + " countries is far closer to owning one thing than owning shares, bonds, metals, oil and currencies together." : ".")) +
      " The highest readings were " + D.peaks.slice(0, 4).map(function (p) { return num(p.s * 100, 0) + "% in " + K.monthName(p.d.slice(0, 7)); }).join(", ") + ".";
    var risk = "Sorting the readings into fifths, an equal-weight basket of the " + many + " had volatility of " + num(lo.vol, 1) + "% a year over the next " + NEXT + " after the lowest fifth and " + num(hi.vol, 1) + "% after the highest" +
      (hi.dd < lo.dd ? ", and its average worst loss within that stretch went from " + num(lo.dd, 1) + "% to " + num(hi.dd, 1) + "%." : ". Its average worst loss within that stretch did not deepen, at " + num(lo.dd, 1) + "% and " + num(hi.dd, 1) + "%.") +
      " The rank correlation with volatility over that stretch is " + num(D.rank_corr, 2) + (D.rank_corr >= 0.3 ? ": a real signal about risk, and a weak one." : " on " + nq + " separate samples: a faint signal about risk, and no more than that.");
    var dir = "The basket's average return over the next " + NEXT + " was " + Q.map(function (x) { return (x.ret > 0 ? "+" : "") + num(x.ret, 2) + "%"; }).join(", ") + " from the lowest fifth to the highest" +
      (hi.ret === best && !daily ? ". The highest fifth did best, but that is " + hi.n + " samples dominated by rebounds after shocks such as March 2020, not a pattern to trade." : ", with no pattern.") + " This is a measure for sizing positions, not for timing them.";
    K.findings(root, daily ? "What the correlation structure says" : "What the correlation structure says about world indices", [
      first,
      "A window this short flatters the number. " + many.charAt(0).toUpperCase() + many.slice(1) + " unrelated random series give " + num(D.floor.mean * 100, 0) + "% on average and " + num(D.floor.p95 * 100, 0) + "% one time in twenty, against the " + num(100 / D.assets.length, 0) + "% a long sample would give. The shaded band on the chart is that noise, and the reading sits above it " + num(D.above_p95, 0) + "% of the time: these markets always share something.",
      (daily ? "It says something about what follows. " : "What follows a high reading. ") + risk,
      (daily ? "It says nothing reliable about direction. " : "On direction it says little. ") + dir,
      daily ? "The measure is the idea behind the absorption ratio of Kritzman, Li, Page and Rigobon (Principal Components as a Measure of Systemic Risk, Journal of Portfolio Management, 2011). The noise band follows the random-matrix view of Laloux, Cizeau, Bouchaud and Potters (Noise Dressing of Financial Correlation Matrices, Physical Review Letters, 1999)."
        : "Weekly returns are used because these indices close at different hours: on daily returns, a move in New York shows up in Tokyo a day later and the correlation between them is understated. The dashed line marks the top fifth of the reading's own history, " + num(D.line * 100, 0) + "%.",
      "Method: lab/collapse.py" + (daily ? "" : ", run as collapse.py world, on the index futures listed in the momentum map above") + ". Markets are placed on the plane by classical multidimensional scaling of the distance between each pair, the square root of 2 times (1 minus correlation), and each frame is rotated to line up with the one before. The height of the land at any point is the sum of one bell-shaped hill per market."
    ]);
    K.enhance(root);
  }
  window.Collapse = {
    mount: function (root, opts) {
      var key = (opts && opts.key) || "COLLAPSE", src = (opts && opts.src) || "data/collapse-data.js";
      var status = h("p", { class: "muted lab-status", text: "Loading the correlations." }); root.appendChild(status);
      Promise.all([K.loadScript(src), K.loadScript("data/collapse-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () { if (!root.isConnected) return; root.removeChild(status); build(root, window[key]); }).catch(function (e) { status.textContent = "The analysis could not load. Reload the page to try again."; if (window.console) console.error(e); }); },
    cleanup: function () { live.forEach(function (m) { m.alive = false; if (m.stop) m.stop(); }); live = []; }
  };
})();
