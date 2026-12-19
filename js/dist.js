/*
  Distributions and mixed-effects models (lab/mixed.py).

  Part A. Three models of a market's daily return, fitted on the first 70% of
  days. The page holds every daily return, so the histogram, the quantile plot
  and the count of large moves are all computed here from the data, for
  whichever sample and threshold you choose.

  Part B. The sleep study from lme4. The variance components of each mixed
  model come from statsmodels. Each person's partially pooled line is then
  computed in the browser from the closed form, which matches statsmodels to
  thirteen decimal places (checked in the lab script).
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors;
  var PINK = "#e24d8b", AQUA = "#00a888", VIOLET = "#9887ef";
  var MODELS = [{ id: "normal", label: "Normal", color: PINK }, { id: "t", label: "Student t", color: C.GOLD_HI }, { id: "mix", label: "Two regimes", color: AQUA }];
  function signed(x, d) { return (x > 0 ? "+" : x < 0 ? "-" : "") + num(Math.abs(x), d); }
  function interp(xs, ys, x) {
    if (x <= xs[0]) return ys[0]; if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
    var lo = 0, hi = xs.length - 1; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; }
    return ys[lo] + (ys[hi] - ys[lo]) * (x - xs[lo]) / (xs[hi] - xs[lo]);
  }
  function solve(A, b) {                                    // Gaussian elimination with pivoting, small systems
    var n = b.length, M = A.map(function (r, i) { return r.concat([b[i]]); }), i, j, k;
    for (i = 0; i < n; i++) {
      var p = i; for (j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j;
      var t = M[i]; M[i] = M[p]; M[p] = t;
      for (j = i + 1; j < n; j++) { var f = M[j][i] / M[i][i]; for (k = i; k <= n; k++) M[j][k] -= f * M[i][k]; }
    }
    var x = new Array(n);
    for (i = n - 1; i >= 0; i--) { var s = M[i][n]; for (j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; }
    return x;
  }
  function ols(xs, ys) {
    var n = xs.length, mx = 0, my = 0, sxx = 0, sxy = 0, i;
    for (i = 0; i < n; i++) { mx += xs[i] / n; my += ys[i] / n; }
    for (i = 0; i < n; i++) { sxx += (xs[i] - mx) * (xs[i] - mx); sxy += (xs[i] - mx) * (ys[i] - my); }
    var b = sxy / sxx; return [my - b * mx, b];
  }
  /* One person's offsets from the population line: D Z' (Z D Z' + s2 I)^-1 (y - Z beta). */
  function blup(beta, D, s2, days, y) {
    var n = days.length, V = [], r = [], i, j;
    for (i = 0; i < n; i++) { V.push([]); r.push(y[i] - beta[0] - beta[1] * days[i]);
      for (j = 0; j < n; j++) V[i].push(D[0][0] + D[0][1] * (days[i] + days[j]) + D[1][1] * days[i] * days[j] + (i === j ? s2 : 0)); }
    var a = solve(V, r), u0 = 0, u1 = 0;
    for (i = 0; i < n; i++) { u0 += (D[0][0] + D[0][1] * days[i]) * a[i]; u1 += (D[0][1] + D[1][1] * days[i]) * a[i]; }
    return [u0, u1];
  }

  function partA(root, X) {
    var code = X.order[0], sample = "out", logy = false, qq = "normal", cut = 3;
    var s1 = K.fig(root, "What a day in this market looks like", "Three models of the daily return were fitted on the first 70% of days. Compare them with the days they were fitted on, or with the later days they never saw. Switch to the log scale to see the tails, which is where the models disagree and where the money is lost.");
    var segM = K.seg("Market", X.order.map(function (c) { return { id: c, label: X.markets[c].name }; }), code, function (c) { code = c; draw(); });
    var segS = K.seg("Days shown", [{ id: "out", label: "Later days, never seen" }, { id: "in", label: "Days used to fit" }], sample, function (v) { sample = v; draw(); });
    var segL = K.seg("Scale", [{ id: "lin", label: "Linear" }, { id: "log", label: "Log, shows the tails" }], "lin", function (v) { logy = v === "log"; draw(); });
    s1.appendChild(h("div", { class: "filter fan-controls" }, [segM, segS, segL]));
    var bH = K.box(s1, 400), capH = h("p", { class: "fig-text" }); s1.appendChild(capH);
    var s2 = K.fig(root, "Where the models go wrong", "Left: each day's return against what the chosen model expected for a day of that rank. A model that fits sits on the diagonal. Right: move the slider to count large days, and compare the count with what each model said to expect.");
    var segQ = K.seg("Model", MODELS.map(function (m) { return { id: m.id, label: m.label }; }), qq, function (v) { qq = v; draw(); });
    var sl = UI.slider("ds-cut", "A move bigger than", 1, 8, 0.25, cut, function (v) { return num(+v, 2) + "% in a day"; });
    sl.input.addEventListener("input", function () { cut = +sl.input.value; sl.set(cut); drawTail(); });
    s2.appendChild(h("div", { class: "filter fan-controls" }, [segQ, sl.wrap]));
    var g = h("div", { class: "plot-grid" }); s2.appendChild(g);
    function cell(title, hgt) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); g.appendChild(c); b._t = c.firstChild; return b; }
    var bQ = cell("", 330), bT = cell("", 330), capT = h("p", { class: "fig-text" }); s2.appendChild(capT);
    var tblSlot = h("div"); s2.appendChild(tblSlot);
    var s3 = K.fig(root, "The distribution is not fixed", "The same market in five-year blocks. Each shape is the distribution of daily returns in that block: wide where days were violent, narrow where they were calm. Below it, the two-regime model's reading of each month: the share of days it assigns to the turbulent state.");
    var bV = K.box(s3, 340), bR = K.box(s3, 300);

    function data() { var M = X.markets[code], a = sample === "in" ? M.bp.slice(0, M.n_train) : M.bp.slice(M.n_train); return a.map(function (v) { return v / 100; }); }
    function draw() {
      var M = X.markets[code], r = data(), n = r.length, sd = M.params.normal[1], w = Math.max(0.05, Math.round(sd / 5 * 20) / 20), lo = -12, bins = Math.round(24 / w), cnt = new Array(bins).fill(0);
      r.forEach(function (v) { var b = Math.floor((v - lo) / w); if (b >= 0 && b < bins) cnt[b]++; });
      var bx = [], by = []; cnt.forEach(function (c, i) { if (c) { bx.push(lo + (i + 0.5) * w); by.push(c / n / w); } });
      var span = logy ? Math.min(12, Math.max.apply(null, r.map(Math.abs)) * 1.08) : sd * 5;
      K.plot(bH, [{ type: "bar", x: bx, y: by, width: w * 0.92, name: "What happened", marker: { color: "rgba(125,146,255,0.45)" }, hovertemplate: "%{x:.2f}%: density %{y:.3f}<extra>What happened</extra>" }].concat(MODELS.map(function (m) {
        return { x: X.grid, y: M.models[m.id].pdf, mode: "lines", name: m.label, line: { color: m.color, width: 2.2 }, hovertemplate: "%{x:.2f}%: %{y:.4f}<extra>" + m.label + "</extra>" }; })),
        { bargap: 0, uirevision: code + sample + logy, xaxis: K.axis({ title: { text: "Daily return, %" }, range: [-span, span] }),
          yaxis: K.axis(logy ? { type: "log", title: { text: "Density, log scale" }, range: [Math.log10(0.4 / n / w), Math.log10(Math.max.apply(null, by) * 1.6)] } : { title: { text: "Density" } }), margin: { r: 20 } });
      var best = MODELS.slice().sort(function (a, b) { return M.models[b.id].ll_out - M.models[a.id].ll_out; })[0], T = M.params.t, mx = M.params.mix;
      capH.textContent = M.name + ", " + (sample === "in" ? num(M.n_train) + " days from " + M.first + " to " + M.split : num(M.n - M.n_train) + " days from " + M.split + " to " + M.last) + ". Fitted Student t has " + num(T[0], 1) + " degrees of freedom (the lower, the fatter the tails; a normal is the limit as it grows). The two-regime model puts " + num(mx.w[0] * 100, 0) + "% of days in a calm state with daily moves of about " + num(mx.sd[0], 2) + "% and " + num(mx.w[1] * 100, 0) + "% in a turbulent one at " + num(mx.sd[1], 2) + "%. On the unseen days the best fit is the " + best.label + " model.";
      // quantile plot
      var s = r.slice().sort(function (a, b) { return a - b; }), cdf = M.models[qq].cdf, keep = [], i;
      for (i = 0; i < n; i++) if (i < 25 || i >= n - 25 || i % Math.ceil(n / 350) === 0) keep.push(i);
      var qx = keep.map(function (k) { return interp(cdf, X.grid, (k + 0.5) / n); }), qy = keep.map(function (k) { return s[k]; }), lim = Math.min(12, Math.max(Math.abs(s[0]), Math.abs(s[n - 1])) * 1.05);
      var mdl = MODELS.filter(function (m) { return m.id === qq; })[0];
      bQ._t.textContent = "Quantile plot against the " + mdl.label.toLowerCase() + " model";
      K.plot(bQ, [{ x: [-lim, lim], y: [-lim, lim], mode: "lines", name: "Perfect fit", line: { color: C.HAZE, width: 1, dash: "dot" }, hoverinfo: "skip" },
        { x: qx, y: qy, mode: "markers", name: "Days", marker: { color: mdl.color, size: 5, opacity: 0.8 }, hovertemplate: "model expected %{x:.2f}%<br>the day was %{y:.2f}%<extra></extra>" }],
        { showlegend: false, hovermode: "closest", uirevision: code + sample + qq, xaxis: K.axis({ title: { text: "What the model expected, %" }, range: [-lim, lim] }), yaxis: K.axis({ title: { text: "What happened, %" }, range: [-lim, lim] }), margin: { r: 16 } });
      drawTail();
      tblSlot.textContent = "";
      tblSlot.appendChild(K.table(["Model", "Parameters", "Log-likelihood per day, fitted days", "Log-likelihood per day, unseen days", "Largest gap between model and data (KS), unseen days"], MODELS.map(function (m) {
        var R = M.models[m.id]; return { hot: m.id === best.id, cells: [m.label, String(m.id === "normal" ? 2 : m.id === "t" ? 3 : 5), num(R.ll_in, 3), num(R.ll_out, 3), num(R.ks, 3)] }; })));
      // by period
      var at = 0, blocks = {}, names = [];
      M.years.forEach(function (y) { var key = Math.floor(y[0] / 5) * 5, nm = key + " to " + String(key + 4).slice(2); if (!blocks[nm]) { blocks[nm] = []; names.push(nm); } for (var q = 0; q < y[1]; q++) blocks[nm].push(M.bp[at + q] / 100); at += y[1]; });
      K.plot(bV, names.map(function (nm) { return { type: "violin", y: blocks[nm], name: nm, points: false, box: { visible: true, width: 0.12 }, meanline: { visible: true }, line: { color: C.GOLD, width: 1.2 }, fillcolor: "rgba(189,147,60,0.25)", spanmode: "hard", hoveron: "violins+kde", showlegend: false }; }),
        { showlegend: false, uirevision: code, violingap: 0.15, yaxis: K.axis({ title: { text: "Daily return, %" }, range: [-sd * 7, sd * 7] }), xaxis: K.axis({}), margin: { r: 16 } });
      var G = M.regime;
      K.plot(bR, [{ x: G.month, y: G.p.map(function (v) { return v * 100; }), mode: "lines", name: "Share of days read as turbulent", fill: "tozeroy", fillcolor: "rgba(0,168,136,0.18)", line: { color: AQUA, width: 1.6 }, hovertemplate: "%{y:.0f}%<extra>Turbulent</extra>" }],
        { showlegend: false, uirevision: code, yaxis: K.axis({ title: { text: "Turbulent, % of the month" }, range: [0, 100] }), xaxis: K.axis({ type: "date" }), margin: { r: 16 },
          shapes: [{ type: "line", x0: M.split, x1: M.split, yref: "paper", y0: 0, y1: 1, line: { color: C.HAZE, width: 1, dash: "dash" } }],
          annotations: [{ x: M.split, y: 1, yref: "paper", xanchor: "left", xshift: 6, yanchor: "top", showarrow: false, text: "fitted on the days before this line", font: { size: 11, color: C.HAZE } }] });
    }
    function drawTail() {
      var M = X.markets[code], r = data(), n = r.length, seen = r.filter(function (v) { return Math.abs(v) > cut; }).length;
      var exp = MODELS.map(function (m) { var c = M.models[m.id].cdf; return (interp(X.grid, c, -cut) + 1 - interp(X.grid, c, cut)) * n; });
      bT._t.textContent = "Days with a move bigger than " + num(cut, 2) + "%";
      K.plot(bT, [{ type: "bar", x: ["What happened"].concat(MODELS.map(function (m) { return m.label; })), y: [seen].concat(exp), marker: { color: ["rgba(125,146,255,0.8)"].concat(MODELS.map(function (m) { return m.color; })) },
        text: [num(seen)].concat(exp.map(function (v) { return v < 10 ? num(v, 1) : num(v, 0); })), textposition: "outside", textfont: { color: "#e4e8ff" }, hovertemplate: "%{x}: %{y:.1f} days<extra></extra>", cliponaxis: false }],
        { showlegend: false, uirevision: "t", yaxis: K.axis({ title: { text: "Days out of " + num(n) }, rangemode: "tozero" }), xaxis: K.axis({}), margin: { r: 16, t: 30 } });
      var yrs = n / 252, ne = exp[0];
      capT.textContent = "In these " + num(n) + " days (about " + num(yrs, 0) + " years) a move bigger than " + num(cut, 2) + "% happened " + num(seen) + " times. The normal model expected " + (ne < 0.05 ? "none: it puts such a day at one in " + num(n / Math.max(ne, 1e-9) / 252, 0) + " years" : num(ne, 1)) + ". The Student t expected " + num(exp[1], 1) + " and the two-regime model " + num(exp[2], 1) + ".";
    }
    draw();
    var wins = { normal: 0, t: 0, mix: 0 }, under = 0;
    X.order.forEach(function (c) { var M = X.markets[c], b = MODELS.slice().sort(function (a, z) { return M.models[z.id].ll_out - M.models[a.id].ll_out; })[0]; wins[b.id]++;
      if (M.models.normal.tail[1] * (M.n - M.n_train) < M.seen[1]) under++; });
    var SP = X.markets.SP500, nS = SP.n - SP.n_train;
    return [
      "On the days no model had seen, the Student t fitted best in " + wins.t + " of " + X.order.length + " markets, the two-regime mixture in " + wins.mix + " and the normal in " + wins.normal + "." + (wins.normal === 0 ? " The normal has the fewest parameters and still loses on unseen data, so this is not overfitting: daily returns have fatter tails than a normal allows." : ""),
      "In " + under + " of " + X.order.length + " markets the normal model expected fewer 3% days than there were. For the S&P 500 it expected " + num(SP.models.normal.tail[2] * nS, 1) + " days beyond 4% in the unseen period. There were " + SP.seen[2] + ".",
      "The fat-tailed models are not right either. For the S&P 500 the Student t expected " + num(SP.models.t.tail[2] * nS, 0) + " such days and the mixture " + num(SP.models.mix.tail[2] * nS, 0) + ", " + num(SP.models.t.tail[2] * nS / SP.seen[2], 1) + " times what happened. The fitting period includes 2008, and a model fitted to a crisis expects the next period to contain one.",
      "The lower half of the page shows why one fixed shape cannot be right: the spread of returns changes from one five-year block to the next, and turbulent days arrive in clusters. That is the case for modelling volatility as something that moves, which the path forecasts on the markets page do."
    ];
  }

  function partB(root, Y) {
    var k = 4, who = 0, days = Y.days, N = Y.subjects.length;
    var s1 = K.fig(root, "A mixed-effects model: borrowing strength", "Eighteen people had their reaction time measured on each of ten days of restricted sleep. Everyone slows down, but not at the same rate. Suppose you have only the first few days for someone and must forecast the rest. You can give them the average line, fit a line to their own few points, or use a mixed model, which does both: it starts from the average and moves towards the person's own data as far as that data justifies.");
    var F = Y.full;
    s1.appendChild(h("div", { class: "stats" }, [
      K.stat("The average person", num(F.beta[0], 0) + " ms, +" + num(F.beta[1], 1) + " a day", "the fixed effects: starting point and daily slowdown"),
      K.stat("How much people differ", "\u00b1" + num(Math.sqrt(F.D[0][0]), 0) + " ms, \u00b1" + num(Math.sqrt(F.D[1][1]), 1) + " a day", "the random effects: spread of starting points and slopes"),
      K.stat("Noise in one reading", "\u00b1" + num(Math.sqrt(F.s2), 0) + " ms", "what is left after a person's own line")
    ]));
    var sl = UI.slider("mx-k", "Data seen so far", 2, 9, 1, k, function (v) { return +v > 8 ? "all ten days" : "the first " + v + " days"; });
    sl.input.addEventListener("input", function () { k = +sl.input.value; sl.set(k); draw(); });
    var pick = h("select", { class: "mx-pick", id: "mx-who", "aria-label": "Person" }, Y.subjects.map(function (s, i) { return h("option", { value: i, text: "Person " + s }); }));
    pick.addEventListener("change", function () { who = +pick.value; draw(); });
    s1.appendChild(h("div", { class: "filter fan-controls" }, [h("label", { class: "rag-label", for: "mx-who", text: "Person" }), pick, sl.wrap]));
    var g = h("div", { class: "plot-grid" }); s1.appendChild(g);
    function cell(title, hgt) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); g.appendChild(c); b._t = c.firstChild; return b; }
    var bP = cell("", 360), bS = cell("Every person: their own line, pulled towards the average. Select a point to choose that person", 360); bS._noPin = true;
    var cap = h("p", { class: "fig-text" }); s1.appendChild(cap);
    var s2 = K.fig(root, "Which forecast was best, by how much data there was", "Each method was trained on the first days only and scored on the days it had not seen. Root mean squared error across all eighteen people, in milliseconds. Lower is better.");
    var bE = K.box(s2, 320);

    function comp() { return k > 8 ? { beta: F.beta, D: F.D, s2: F.s2, pooled: Y.pooled, n: 10 } : (function () { var H = Y.hold[k - 2]; return { beta: H.beta, D: H.D, s2: H.s2, pooled: H.pooled, n: k }; })(); }
    function draw() {
      var Q = comp(), seen = days.slice(0, Q.n), own = [], mix = [];
      Y.y.forEach(function (y) { var o = ols(seen, y.slice(0, Q.n)), u = blup(Q.beta, Q.D, Q.s2, seen, y.slice(0, Q.n)); own.push(o); mix.push([Q.beta[0] + u[0], Q.beta[1] + u[1]]); });
      var y = Y.y[who], xs = [0, 9];
      function line(p, name, color, dash, w) { return { x: xs, y: xs.map(function (d) { return p[0] + p[1] * d; }), mode: "lines", name: name, line: { color: color, width: w || 2, dash: dash || "solid" }, hovertemplate: "day %{x}: %{y:.0f} ms<extra>" + name + "</extra>" }; }
      bP._t.textContent = "Person " + Y.subjects[who] + ": three forecasts from " + (Q.n === 10 ? "all ten days" : "the first " + Q.n + " days");
      K.plot(bP, [line(Q.pooled, "The average line for everyone", PINK, "dot"), line(own[who], "This person's own line", C.BLUE, "dash"), line(mix[who], "Mixed model", C.GOLD_HI, null, 3),
        { x: seen, y: y.slice(0, Q.n), mode: "markers", name: "Seen", marker: { color: "#e4e8ff", size: 9 }, hovertemplate: "day %{x}: %{y:.0f} ms<extra>Seen</extra>" },
        { x: days.slice(Q.n), y: y.slice(Q.n), mode: "markers", name: "Not yet seen", marker: { color: "rgba(0,0,0,0)", size: 9, line: { color: "#e4e8ff", width: 1.5 } }, hovertemplate: "day %{x}: %{y:.0f} ms<extra>Not yet seen</extra>" }],
        { uirevision: "p" + who, xaxis: K.axis({ title: { text: "Days of restricted sleep" }, dtick: 1, range: [-0.4, 9.4] }), yaxis: K.axis({ title: { text: "Reaction time, ms" }, range: [150, 520] }), margin: { r: 16 }, shapes: Q.n < 10 ? [{ type: "rect", x0: Q.n - 0.5, x1: 9.4, yref: "paper", y0: 0, y1: 1, fillcolor: "rgba(125,146,255,0.06)", line: { width: 0 }, layer: "below" }] : [] });
      var lx = [], ly = [];
      own.forEach(function (o, i) { lx.push(o[0], mix[i][0], null); ly.push(o[1], mix[i][1], null); });
      var sizes = Y.subjects.map(function (s, i) { return i === who ? 15 : 9; });
      K.plot(bS, [{ x: lx, y: ly, mode: "lines", line: { color: "rgba(150,159,196,0.55)", width: 1 }, hoverinfo: "skip", showlegend: false },
        { x: own.map(function (o) { return o[0]; }), y: own.map(function (o) { return o[1]; }), mode: "markers", name: "Own line", text: Y.subjects.map(function (s) { return "Person " + s; }), marker: { color: "rgba(0,0,0,0)", size: sizes, line: { color: C.BLUE, width: 1.6 } }, hovertemplate: "%{text}, own line<br>starts %{x:.0f} ms, %{y:+.1f} a day<extra></extra>" },
        { x: mix.map(function (o) { return o[0]; }), y: mix.map(function (o) { return o[1]; }), mode: "markers", name: "Mixed model", text: Y.subjects.map(function (s) { return "Person " + s; }), marker: { color: C.GOLD_HI, size: sizes }, hovertemplate: "%{text}, mixed model<br>starts %{x:.0f} ms, %{y:+.1f} a day<extra></extra>" },
        { x: [Q.beta[0]], y: [Q.beta[1]], mode: "markers", name: "The average person", marker: { color: PINK, size: 14, symbol: "cross" }, hovertemplate: "average: starts %{x:.0f} ms, %{y:+.1f} a day<extra></extra>" }],
        { hovermode: "closest", uirevision: "s", xaxis: K.axis({ title: { text: "Starting reaction time, ms" } }), yaxis: K.axis({ title: { text: "Slowdown per day, ms" } }), margin: { r: 16 } });
      if (!bS._wired && bS.on) { bS._wired = true; bS.on("plotly_click", function (e) { var p = e.points && e.points[0]; if (p && p.curveNumber >= 1 && p.curveNumber <= 2) { who = p.pointNumber; pick.value = who; draw(); } }); }
      var dOwn = Math.abs(own[who][1] - Q.beta[1]), dMix = Math.abs(mix[who][1] - Q.beta[1]), kept = dOwn > 1e-9 ? dMix / dOwn * 100 : 100;
      cap.textContent = "From " + (Q.n === 10 ? "all ten days" : "the first " + Q.n + " days") + ", person " + Y.subjects[who] + "'s own line says " + signed(own[who][1], 1) + " ms a day. The mixed model says " + signed(mix[who][1], 1) + ", keeping " + num(kept, 0) + "% of the distance from the average of " + signed(Q.beta[1], 1) + ". Move the slider: the less data a person has, the harder the model pulls them towards everyone else, and the hollow points on the right show how wild the unpooled estimates are when data is thin.";
      var H = Y.hold, ks = H.map(function (r) { return r.k; });
      function el(key, name, color, dash, w) { return { x: ks, y: H.map(function (r) { return r.rmse[key]; }), mode: "lines+markers", name: name, line: { color: color, width: w || 2, dash: dash || "solid" }, marker: { size: 7 }, hovertemplate: "first %{x} days: %{y:.1f} ms<extra>" + name + "</extra>" }; }
      K.plot(bE, [el("pooled", "The average line for everyone", PINK, "dot"), el("none", "Each person's own line", C.BLUE, "dash"), el("mixed", "Mixed model", C.GOLD_HI, null, 3)],
        { uirevision: "e", xaxis: K.axis({ title: { text: "Days of data used for training" }, dtick: 1 }), yaxis: K.axis({ title: { text: "Error on unseen days, ms" }, rangemode: "tozero" }), margin: { r: 16 },
          shapes: k <= 8 ? [{ type: "line", x0: k, x1: k, yref: "paper", y0: 0, y1: 1, line: { color: C.HAZE, width: 1, dash: "dash" } }] : [] });
    }
    draw();
    var H = Y.hold, best = { pooled: 0, none: 0, mixed: 0 }, lost = [];
    H.forEach(function (r) { var b = ["pooled", "none", "mixed"].sort(function (a, z) { return r.rmse[a] - r.rmse[z]; })[0]; best[b]++; if (b !== "mixed") lost.push(r.k); });
    var h2 = H[0], h8 = H[H.length - 1];
    return [
      "With two days of data, a line fitted to each person alone was off by " + num(h2.rmse.none, 0) + " ms on the days that followed. The mixed model was off by " + num(h2.rmse.mixed, 0) + " and the average line by " + num(h2.rmse.pooled, 0) + ". Two points always define a line exactly, which is the problem.",
      "The mixed model had the lowest error at " + best.mixed + " of the " + H.length + " training lengths tested. It was not always best: with " + lost.join(" and ") + " days the plain average line did better, because the first days of this study are noisy and the model trusted them a little too much.",
      "With eight days, the mixed model's error was " + num(h8.rmse.mixed, 1) + " ms against " + num(h8.rmse.none, 1) + " for separate lines and " + num(h8.rmse.pooled, 1) + " for the average. Once each person has enough data the two personal methods converge and the average falls behind.",
      "The same structure fits most business data: products, stores, customers or markets, each with its own history and some with very little. A mixed model gives the new product a sensible forecast on day one and lets it earn its own as evidence arrives.",
      "Method: lab/mixed.py. Reaction ~ Days + (Days | Subject), fitted by restricted maximum likelihood in statsmodels. The lines on this page are recomputed in your browser from the fitted variance components; the closed form agrees with statsmodels to " + Y.blup_check.toExponential(0) + " ms. Data: Belenky et al. (2003), from the lme4 package."
    ];
  }

  window.Dist = {
    build: function (root) {
      var status = h("p", { class: "muted lab-status", text: "Loading the data." });
      root.appendChild(status);
      Promise.all([K.loadScript("data/mixed-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () {
        if (!root.isConnected) return;
        root.removeChild(status);
        var fa = partA(root, window.MIXED.dist), slot = h("div"); root.appendChild(slot);
        K.findings(slot, "What the distributions say", fa);
        var fb = partB(root, window.MIXED.mixed);
        K.findings(root, "What the mixed model says", fb);
        K.enhance(root);
      }).catch(function (e) { status.textContent = "The data could not load. Reload the page to try again."; if (window.console) console.error(e); });
    },
    blup: blup, ols: ols
  };
})();
