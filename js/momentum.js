/*
  World indices: a momentum map on weekly and monthly charts (lab/world.py).

  Everything on this panel is recomputed in the browser from the weekly and
  monthly returns in data/world-data.js: the map coordinates, the corner test,
  the portfolios and the lookback grid. The lab's own results travel with the
  data and tools/verify checks the two agree.

      relative strength  RS = index level / level of the equal-weight basket
      across (trend)     x  = 100 * RS / average of RS over the last L periods
      up (momentum)      y  = 100 * x  / average of x  over the last M periods
*/
(function () {
  "use strict";
  var PINK = "#e24d8b", AQUA = "#00a888", VIOLET = "#9887ef", GOLD = "#d9b25f", GOLD_HI = "#ffe7ae", LAMP = "#7d92ff", ICE = "#e4e8ff", live = [];
  var RCOL = { Americas: GOLD_HI, Europe: LAMP, Asia: AQUA }, DIV = [[0, PINK], [0.25, "#7d2c5b"], [0.5, "#11163a"], [0.75, "#8f7a45"], [1, GOLD_HI]];
  var QUADS = ["Leading", "Weakening", "Lagging", "Improving"], QCOL = [GOLD_HI, LAMP, PINK, AQUA], CORNER = { leading: 0, weakening: 1, lagging: 2, improving: 3 };
  var RULES = [
    { id: "leading", label: "Hold the Leading corner", color: GOLD_HI },
    { id: "weakening", label: "Hold the Weakening corner", color: LAMP },
    { id: "lagging", label: "Hold the Lagging corner", color: PINK },
    { id: "improving", label: "Hold the Improving corner", color: AQUA },
    { id: "rising", label: "Hold the top half of the map", color: VIOLET, dash: "dot" },
    { id: "top", label: "Hold the top third by trailing return", color: GOLD, dash: "dash" },
    { id: "own", label: "Hold each index only while its own trend is up", color: "#c9cff0", dash: "dashdot" }
  ];

  /* ---------- the calculation, a line-for-line port of lab/world.py ---------- */
  function prep(S, fname) {
    var F = S.frames[fname], k = S.codes.length, T = F.d.length, R = [], Q = [], bas = [], basQ = [], blv = [], lvl = [], rs = [], i, t, e = 1;
    for (i = 0; i < k; i++) { R.push(F.r[i].map(function (v) { return v / 1e5; })); Q.push(F.late[i].map(function (v) { return v / 1e5; })); }
    for (t = 0; t < T; t++) { var a = 0, b = 0; for (i = 0; i < k; i++) { a += R[i][t]; b += Q[i][t]; } bas.push(a / k); basQ.push(b / k); e *= 1 + a / k; blv.push(e); }
    for (i = 0; i < k; i++) { var l = [], r = []; e = 1; for (t = 0; t < T; t++) { e *= 1 + R[i][t]; l.push(e); r.push(e / blv[t]); } lvl.push(l); rs.push(r); }
    return { k: k, T: T, d: F.d, R: R, Q: Q, bas: bas, basQ: basQ, blv: blv, lvl: lvl, rs: rs, ann: F.ann };
  }
  function rollMean(a, n) { var out = [], t, j, s; for (t = 0; t < a.length; t++) { if (t < n - 1) { out.push(NaN); continue; } s = 0; for (j = t - n + 1; j <= t; j++) s += a[j]; out.push(s / n); } return out; }
  function coords(P, L, M) {
    var X = [], Y = [], TR = [];
    for (var i = 0; i < P.k; i++) {
      var m = rollMean(P.rs[i], L), x = P.rs[i].map(function (v, t) { return 100 * v / m[t]; }), mx = rollMean(x, M);
      X.push(x); Y.push(x.map(function (v, t) { return 100 * v / mx[t]; }));
      TR.push(P.lvl[i].map(function (v, t) { return t >= L ? v / P.lvl[i][t - L] - 1 : NaN; }));
    }
    return { X: X, Y: Y, TR: TR, t0: L + M - 2, L: L, M: M };
  }
  function quadOf(x, y) { return isNaN(x) || isNaN(y) ? -1 : x >= 100 ? (y >= 100 ? 0 : 1) : (y >= 100 ? 3 : 2); }
  function weights(rule, P, Cd, t) {
    var k = P.k, w = [], pick = [], n = 0, i;
    for (i = 0; i < k; i++) { w.push(0); pick.push(false); }
    if (rule === "own") { for (i = 0; i < k; i++) if (Cd.TR[i][t] > 0) w[i] = 1 / k; return w; }
    if (rule === "top") { var ord = w.map(function (_, j) { return j; }).sort(function (a, b) { return (Cd.TR[b][t] - Cd.TR[a][t]) || (a - b); }); for (i = 0; i < Math.ceil(k / 3); i++) pick[ord[i]] = true; }
    else if (rule === "rising") for (i = 0; i < k; i++) pick[i] = Cd.Y[i][t] >= 100;
    else for (i = 0; i < k; i++) pick[i] = quadOf(Cd.X[i][t], Cd.Y[i][t]) === CORNER[rule];
    for (i = 0; i < k; i++) if (pick[i]) n++;
    if (!n) { n = k; for (i = 0; i < k; i++) pick[i] = true; }
    for (i = 0; i < k; i++) if (pick[i]) w[i] = 1 / n;
    return w;
  }
  function run(P, Cd, rule, t0, late, cost) {
    var R = late ? P.Q : P.R, ret = [], prev = null, held = 0, turn = 0, t, i;
    for (t = t0; t < P.T - 1; t++) {
      var w = weights(rule, P, Cd, t), tr = 0, g = 0, h = 0;
      for (i = 0; i < P.k; i++) { if (prev) tr += Math.abs(w[i] - prev[i]); g += w[i] * R[i][t + 1]; if (w[i] > 0) h++; }
      ret.push(g - cost * tr); prev = w; held += h; turn += tr;
    }
    return { ret: ret, held: held / ret.length, turnover: turn / (ret.length / P.ann) };
  }
  function stats(ret, ann) {
    var n = ret.length, e = 1, peak = 1, dd = 0, m = 0, v = 0, i;
    for (i = 0; i < n; i++) { e *= 1 + ret[i]; if (e > peak) peak = e; if (e / peak - 1 < dd) dd = e / peak - 1; m += ret[i] / n; }
    for (i = 0; i < n; i++) v += (ret[i] - m) * (ret[i] - m) / n;
    return { ret: (Math.pow(e, ann / n) - 1) * 100, vol: Math.sqrt(v * ann) * 100, sharpe: v > 0 ? m / Math.sqrt(v) * Math.sqrt(ann) : 0, maxdd: dd * 100, total: (e - 1) * 100 };
  }
  function meanSe(a) { var n = a.length, m = 0, v = 0; a.forEach(function (x) { m += x / n; }); a.forEach(function (x) { v += (x - m) * (x - m) / (n - 1); }); var se = Math.sqrt(v / n); return { mean: m, se: se, t: m / se, n: n }; }
  function corners(P, Cd, t0, late) {
    var R = late ? P.Q : P.R, B = late ? P.basQ : P.bas, per = [[], [], [], []], cnt = [0, 0, 0, 0], hit = [0, 0, 0, 0], obs = 0, dx = [], dy = [], T = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], t, i, q;
    for (t = t0; t < P.T - 1; t++) {
      var s = [0, 0, 0, 0], c = [0, 0, 0, 0];
      for (i = 0; i < P.k; i++) {
        q = quadOf(Cd.X[i][t], Cd.Y[i][t]); if (q < 0) continue;
        var f = R[i][t + 1] - B[t + 1]; s[q] += f; c[q]++; cnt[q]++; obs++; if (f > 0) hit[q]++;
        var q2 = quadOf(Cd.X[i][t + 1], Cd.Y[i][t + 1]); if (q2 >= 0) T[q][q2]++;
      }
      for (q = 0; q < 4; q++) if (c[q]) per[q].push(s[q] / c[q]);
      if (c[0] + c[1] && c[2] + c[3]) dx.push((s[0] + s[1]) / (c[0] + c[1]) - (s[2] + s[3]) / (c[2] + c[3]));
      if (c[0] + c[3] && c[1] + c[2]) dy.push((s[0] + s[3]) / (c[0] + c[3]) - (s[1] + s[2]) / (c[1] + c[2]));
    }
    var quad = QUADS.map(function (name, j) { var z = meanSe(per[j]); return { name: name, n: cnt[j], share: cnt[j] / obs * 100, mean: z.mean * 100, se: z.se * 100, t: z.t, hit: hit[j] / cnt[j] * 100, dates: z.n }; });
    var a = meanSe(dx), b = meanSe(dy), mv = { stay: 0, clockwise: 0, counter: 0, across: 0 };
    for (q = 0; q < 4; q++) { mv.stay += T[q][q]; mv.clockwise += T[q][(q + 1) % 4]; mv.counter += T[q][(q + 3) % 4]; mv.across += T[q][(q + 2) % 4]; }
    return { quad: quad, split: { trend: { mean: a.mean * 100, t: a.t, n: a.n }, momentum: { mean: b.mean * 100, t: b.t, n: b.n } }, trans: T, moves: mv };
  }
  function analyse(S, fname, L, M, late, cost) {
    var P = prep(S, fname), Cd = coords(P, L, M), t0 = Cd.t0, base = (late ? P.basQ : P.bas).slice(t0 + 1), out = { P: P, Cd: Cd, t0: t0, base: base, rules: { basket: stats(base, P.ann) }, runs: {} };
    RULES.forEach(function (r) { var b = run(P, Cd, r.id, t0, late, cost), s = stats(b.ret, P.ann); s.held = b.held; s.turnover = b.turnover; out.rules[r.id] = s; out.runs[r.id] = b.ret; });
    var c = corners(P, Cd, t0, late); out.quad = c.quad; out.split = c.split; out.trans = c.trans; out.moves = c.moves;
    return out;
  }
  function grid(S, fname, Ls, Ms, rule, late, cost) {
    var P = prep(S, fname), g0 = Math.max.apply(null, Ls) + Math.max.apply(null, Ms) - 2, gb = stats((late ? P.basQ : P.bas).slice(g0 + 1), P.ann).sharpe;
    return Ls.map(function (l) { return Ms.map(function (m) { return stats(run(P, coords(P, l, m), rule, g0, late, cost).ret, P.ann).sharpe - gb; }); });
  }

  /* ---------- the panel ---------- */
  function build(root) {
    var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, W = window.WORLD, cost = W.cost_bp / 1e4, me = { alive: true }, clock = window.ReplayClock(45);
    live.push(me);
    var set = "wide", frame = "weekly", late = true, L, M, tail, t, playing = false, A, S, lab, timer = null, lim = 6;
    function signed(x, d) { return (x > 0 ? "+" : x < 0 ? "-" : "") + num(Math.abs(x), d); }
    function unit(n) { return frame === "weekly" ? (n === 1 ? "week" : "weeks") : (n === 1 ? "month" : "months"); }
    function setName(id) { var s = W.sets[id]; return s.codes.length + " indices, " + s.first.slice(0, 4) + " to " + s.last.slice(0, 4); }

    var setSeg = K.seg("Indices", [{ id: "wide", label: setName("wide") }, { id: "long", label: setName("long") }], set, function (v) { set = v; reset(); });
    var frSeg = K.seg("Bars", [{ id: "weekly", label: "Weekly" }, { id: "monthly", label: "Monthly" }], frame, function (v) { frame = v; reset(); });
    var lateSeg = K.seg("Trades entered", [{ id: "late", label: "A day later" }, { id: "same", label: "At the same close" }], "late", function (v) { late = v === "late"; compute(); drawTests(); });
    root.appendChild(h("div", { class: "controls" }, [setSeg, frSeg]));
    var play = h("button", { class: "mini-btn", type: "button", text: "Play the rotation" });
    var slT = UI.slider("mm-t", "Bar ending", 0, 1, 1, 0, function (v) { return A ? A.P.d[+v] : ""; });
    var slTail = UI.slider("mm-tail", "Tail", 0, 26, 1, 6, function (v) { return v + " " + unit(+v); });
    var slL = UI.slider("mm-l", "Trend lookback", 4, 78, 1, 26, function (v) { return v + " " + unit(+v); });
    var slM = UI.slider("mm-m", "Momentum lookback", 2, 26, 1, 8, function (v) { return v + " " + unit(+v); });
    root.appendChild(h("div", { class: "filter fan-controls mm-controls" }, [play, slT.wrap, slTail.wrap, slL.wrap, slM.wrap]));
    var tiles = h("div", { class: "stats" }); root.appendChild(tiles);

    function viz(parent, title, hgt, cls) { var c = h("div", { class: "viz" + (cls ? " " + cls : "") }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); parent.appendChild(c); b._t = c.firstChild; b._noPin = true; b._solo = true; return b; }
    var bMap = viz(root, "", 520);
    var g1 = h("div", { class: "plot-grid" }); root.appendChild(g1);
    var bHeat = viz(g1, "", 440), b3 = viz(g1, "How far leaders and laggards stand apart, through time. Strongest trend at the back; a flat sheet means no index stands out. Drag to turn it", 440);

    var sTest = K.fig(root, "Does the corner say what happens next?", "The map is read as a forecast: favour what is Leading or Improving, avoid what is Weakening or Lagging. This is that reading, tested. Each index is sorted by the corner it sits in at the close of a bar, and scored on its return against the basket over the next bar.");
    sTest.appendChild(h("div", { class: "controls" }, [lateSeg]));
    var g2 = h("div", { class: "plot-grid" }); sTest.appendChild(g2);
    var bQ = viz(g2, "", 340), bT = viz(g2, "", 340);
    var qTable = h("div"); sTest.appendChild(qTable);

    var sRules = K.fig(root, "Does trading the map beat holding the basket?", "Seven portfolios against buying and holding all the indices in equal weight. Four hold one corner of the map each, so no corner is chosen after the fact. Three are standard rules. Costs of " + num(W.cost_bp, 0) + " basis points are charged on every unit traded.");
    var bG = viz(sRules, "", 420); bG._solo = false;
    var rTable = h("div"); sRules.appendChild(rTable);
    var g3 = h("div", { class: "plot-grid" }); sRules.appendChild(g3);
    var bG1 = viz(g3, "", 320), bG2 = viz(g3, "", 320);
    var note = h("p", { class: "fig-text muted" }); sRules.appendChild(note);
    var fSlot = h("div"); root.appendChild(fSlot);

    function reset() {
      S = W.sets[set]; lab = S.frames[frame].lab; L = lab.L; M = lab.M; tail = frame === "weekly" ? 6 : 3;
      slL.input.min = frame === "weekly" ? 8 : 3; slL.input.max = frame === "weekly" ? 78 : 24; slM.input.min = 2; slM.input.max = frame === "weekly" ? 26 : 12; slTail.input.max = frame === "weekly" ? 26 : 12;
      slL.input.value = L; slL.set(L); slM.input.value = M; slM.set(M); slTail.input.value = tail; slTail.set(tail);
      compute(); t = A.P.T - 1; slT.input.max = A.P.T - 1; clampT(); terrain(); drawAll(); drawTests(); findings();
    }
    function compute() {
      A = analyse(S, frame, L, M, late, cost);
      var v = []; A.Cd.X.forEach(function (x, i) { for (var j = A.t0; j < x.length; j++) { v.push(Math.abs(x[j] - 100)); v.push(Math.abs(A.Cd.Y[i][j] - 100)); } });
      v.sort(function (a, b) { return a - b; }); lim = Math.max(2, v[Math.floor(v.length * 0.975)] * 1.35);
    }
    function clampT() { slT.input.min = A.t0; if (t < A.t0) t = A.t0; if (t > A.P.T - 1) t = A.P.T - 1; slT.input.value = t; slT.set(t); }

    function drawMap() {
      var P = A.P, Cd = A.Cd, traces = [], byR = {}, i, a = Math.max(A.t0, t - tail), cnt = [[], [], [], []];
      for (i = 0; i < P.k; i++) {
        var col = RCOL[S.regions[i]], q = quadOf(Cd.X[i][t], Cd.Y[i][t]); cnt[q].push(S.names[i]);
        if (tail > 0) traces.push({ x: Cd.X[i].slice(a, t + 1), y: Cd.Y[i].slice(a, t + 1), mode: "lines+markers", line: { color: col, width: 1.6, shape: "spline", smoothing: 0.6 }, marker: { size: 3.5, color: col }, opacity: 0.5, hoverinfo: "skip", showlegend: false });
        var g = byR[S.regions[i]] || (byR[S.regions[i]] = { x: [], y: [], text: [], cd: [] });
        g.x.push(Cd.X[i][t]); g.y.push(Cd.Y[i][t]); g.text.push(S.names[i]);
        g.cd.push([QUADS[q], signed((P.lvl[i][t] / P.lvl[i][t - L] / (P.blv[t] / P.blv[t - L]) - 1) * 100, 1)]);
      }
      Object.keys(RCOL).forEach(function (r) { var g = byR[r]; if (!g) return;
        traces.push({ x: g.x, y: g.y, text: g.text, customdata: g.cd, mode: "markers+text", name: r, textposition: "top center", textfont: { size: 11, color: ICE }, cliponaxis: false,
          marker: { size: 12, color: RCOL[r], line: { color: "#04050b", width: 2 } }, hovertemplate: "%{text}<br>Trend %{x:.1f}, momentum %{y:.1f}<br>%{customdata[0]}. Against the basket over " + L + " " + unit(L) + ": %{customdata[1]}%<extra>" + r + "</extra>" }); });
      var lo = 100 - lim, hi = 100 + lim, tint = function (x0, x1, y0, y1, c) { return { type: "rect", x0: x0, x1: x1, y0: y0, y1: y1, fillcolor: c, line: { width: 0 }, layer: "below" }; };
      var lab2 = function (x, y, xa, ya, text) { return { x: x, y: y, xanchor: xa, yanchor: ya, showarrow: false, text: text, font: { size: 13, color: "#969fc4" } }; }, pad = lim * 0.03;
      bMap._t.textContent = "The momentum map, " + (frame === "weekly" ? "week" : "month") + " ending " + P.d[t] + ". Right is beating the basket on trend, up is that trend strengthening";
      K.plot(bMap, traces, { hovermode: "closest", uirevision: set + frame,
        xaxis: K.axis({ title: { text: "Trend against the basket (100 = in line)" }, range: [lo, hi], zeroline: false }), yaxis: K.axis({ title: { text: "Momentum of that trend (100 = steady)" }, range: [lo, hi], zeroline: false }), margin: { r: 16, t: 34 },
        shapes: [tint(100, hi, 100, hi, "rgba(255,231,174,0.07)"), tint(100, hi, lo, 100, "rgba(125,146,255,0.07)"), tint(lo, 100, lo, 100, "rgba(226,77,139,0.07)"), tint(lo, 100, 100, hi, "rgba(0,168,136,0.08)"),
          { type: "line", x0: 100, x1: 100, y0: lo, y1: hi, line: { color: "rgba(228,232,255,0.45)", width: 1 } }, { type: "line", x0: lo, x1: hi, y0: 100, y1: 100, line: { color: "rgba(228,232,255,0.45)", width: 1 } }],
        annotations: [lab2(hi - pad, hi - pad, "right", "top", "Leading"), lab2(hi - pad, lo + pad, "right", "bottom", "Weakening"), lab2(lo + pad, lo + pad, "left", "bottom", "Lagging"), lab2(lo + pad, hi - pad, "left", "top", "Improving")] });
      tiles.textContent = "";
      var list = function (a2) { return a2.length ? (a2.length > 4 ? a2.slice(0, 4).join(", ") + " and " + (a2.length - 4) + " more" : a2.join(", ")) : "none"; };
      [K.stat((frame === "weekly" ? "Week" : "Month") + " ending", P.d[t], "trend over " + L + " " + unit(L) + ", momentum over " + M)].concat(QUADS.map(function (n, j) { return K.stat(n, String(cnt[j].length), list(cnt[j])); })).forEach(function (el) { tiles.appendChild(el); });
    }
    function drawHeat() {
      var P = A.P, looks = frame === "weekly" ? [4, 13, 26, 52] : [1, 3, 6, 12], ord = S.names.map(function (_, i) { return i; }).sort(function (a, b) { return A.Cd.X[b][t] - A.Cd.X[a][t]; });
      var z = ord.map(function (i) { return looks.map(function (n) { return t >= n ? (P.lvl[i][t] / P.lvl[i][t - n] / (P.blv[t] / P.blv[t - n]) - 1) * 100 : null; }); }), cap = frame === "weekly" ? 15 : 20;
      bHeat._t.textContent = "Return against the basket to " + P.d[t] + ", by lookback, %. Strongest trend at the top";
      K.plot(bHeat, [{ type: "heatmap", x: looks.map(function (n) { return n + " " + unit(n); }), y: ord.map(function (i) { return S.names[i]; }), z: z, zmin: -cap, zmax: cap, colorscale: DIV, showscale: false, xgap: 2, ygap: 2,
        text: z.map(function (row) { return row.map(function (v) { return v === null ? "" : signed(v, 1); }); }), texttemplate: "%{text}", textfont: { size: 11 }, hoverongaps: false, hovertemplate: "%{y}, last %{x}: %{text}% against the basket<extra></extra>" }],
        { showlegend: false, hovermode: "closest", uirevision: "h", xaxis: K.axis({ type: "category", side: "top" }), yaxis: K.axis({ type: "category", autorange: "reversed" }), margin: { l: 112, r: 10, t: 34, b: 10 } });
    }
    /* The spread of trend across the indices: at every date the readings are sorted, strongest first, so the sheet is smooth and its width is how far apart leaders and laggards stand. */
    function ranked(j) { var o = S.names.map(function (_, i) { return i; }).sort(function (a, b) { return A.Cd.X[b][j] - A.Cd.X[a][j]; }); return o; }
    function mark() { var P = A.P, o = ranked(t); return { x: [o.map(function () { return P.d[t]; })], y: [o.map(function (_, r) { return r + 1; })], z: [o.map(function (i) { return Math.max(-lim, Math.min(lim, A.Cd.X[i][t] - 100)) + lim * 0.02; })] }; }
    function terrain() {
      var P = A.P, step = Math.max(1, Math.floor((P.T - A.t0) / 240)), xs = [], z = S.names.map(function () { return []; }), tx = S.names.map(function () { return []; }), j;
      for (j = A.t0; j < P.T; j += step) { xs.push(P.d[j]); ranked(j).forEach(function (i, r) { z[r].push(Math.max(-lim, Math.min(lim, A.Cd.X[i][j] - 100))); tx[r].push(S.names[i]); }); }
      var m = mark(), cap = lim * 0.7;
      window.Plotly.react(b3, [{ type: "surface", x: xs, y: S.names.map(function (_, r) { return r + 1; }), z: z, text: tx, cmin: -cap, cmax: cap, colorscale: [[0, PINK], [0.5, "#27348f"], [1, GOLD_HI]], showscale: false, opacity: 0.97, lighting: { ambient: 0.8, diffuse: 0.5, specular: 0.08 }, hovertemplate: "%{x}<br>Rank %{y}: %{text}, trend %{z:.1f} from the basket<extra></extra>" },
        { type: "scatter3d", mode: "lines+markers", x: m.x[0], y: m.y[0], z: m.z[0], line: { color: ICE, width: 5 }, marker: { size: 3, color: ICE }, hoverinfo: "skip" }],
        { paper_bgcolor: "rgba(0,0,0,0)", showlegend: false, margin: { l: 0, r: 0, t: 0, b: 0 }, font: { family: K.FONT, color: "#969fc4", size: 10 }, uirevision: set + frame,
          scene: { xaxis: { title: { text: "" }, type: "date", gridcolor: "rgba(150,159,196,0.18)", showbackground: false }, yaxis: { title: { text: "Rank by trend" }, dtick: P.k > 8 ? 2 : 1, gridcolor: "rgba(150,159,196,0.14)", showbackground: false },
            zaxis: { title: { text: "Trend less 100" }, range: [-lim * 0.85, lim * 0.85], gridcolor: "rgba(150,159,196,0.18)", showbackground: false }, aspectratio: { x: 1.7, y: 1.15, z: 0.95 }, camera: { eye: { x: -1.45, y: -1.6, z: 0.8 }, center: { x: 0.04, y: 0, z: -0.16 } } } },
        { displayModeBar: false, responsive: true });
    }
    function moveMark() { if (b3.data) window.Plotly.restyle(b3, mark(), [1]); }
    function drawAll() { drawMap(); drawHeat(); moveMark(); }

    function drawTests() {
      var q = A.quad, one = "the next " + unit(1), rl = A.rules, b = rl.basket, P = A.P;
      bQ._t.textContent = "Return against the basket over " + one + ", by corner today, %. Whiskers are two standard errors";
      K.plot(bQ, [{ type: "bar", x: QUADS, y: q.map(function (z) { return z.mean; }), error_y: { type: "data", array: q.map(function (z) { return 2 * z.se; }), color: "rgba(228,232,255,0.7)", thickness: 1.4, width: 6 }, marker: { color: QCOL },
        customdata: q.map(function (z) { return [signed(z.t, 1), num(z.hit, 0), num(z.share, 0)]; }), hovertemplate: "%{x}: %{y:+.3f}% against the basket<br>t %{customdata[0]}, ahead of the basket %{customdata[1]}% of the time<br>%{customdata[2]}% of all readings<extra></extra>" }],
        { showlegend: false, hovermode: "closest", xaxis: K.axis({ type: "category" }), yaxis: K.axis({ title: { text: "Return against the basket, %" }, zeroline: true }), margin: { r: 16, t: 30 } });
      var rowPct = A.trans.map(function (r) { var s = r.reduce(function (a, v) { return a + v; }, 0); return r.map(function (v) { return v / s * 100; }); });
      bT._t.textContent = "Where an index is " + one.replace("the ", "") + ", by where it is now, % of each row";
      K.plot(bT, [{ type: "heatmap", x: QUADS, y: QUADS, z: rowPct, zmin: 0, zmax: 80, colorscale: [[0, "#0d1230"], [1, "#6276f0"]], showscale: false, xgap: 2, ygap: 2, text: rowPct.map(function (row) { return row.map(function (v) { return num(v, 0) + "%"; }); }), texttemplate: "%{text}", textfont: { size: 12 },
        customdata: A.trans, hovertemplate: "From %{y} to %{x}: %{text} (%{customdata} times)<extra></extra>" }],
        { showlegend: false, hovermode: "closest", xaxis: K.axis({ type: "category", side: "top", title: { text: "Next" } }), yaxis: K.axis({ type: "category", autorange: "reversed", title: { text: "Now" } }), margin: { l: 96, r: 10, t: 56, b: 10 } });
      qTable.textContent = "";
      qTable.appendChild(K.table(["Corner today", "Share of readings", "Return against the basket, " + one, "t statistic", "Ahead of the basket"], q.map(function (z) {
        return { hot: Math.abs(z.t) >= 2, cells: [z.name, num(z.share, 0) + "%", signed(z.mean, 3) + "%", signed(z.t, 1), num(z.hit, 0) + "% of the time"] }; })));
      var mv = A.moves, adj = mv.clockwise + mv.counter;
      qTable.appendChild(h("p", { class: "fig-text", text: "Rotation is real: of " + adj + " moves to a neighbouring corner, " + num(mv.clockwise / adj * 100, 0) + "% went clockwise, as the method says they should. Part of that is arithmetic, because the vertical axis measures whether the horizontal one is rising. Reading left against right, the right half of the map went on to return " + signed(A.split.trend.mean, 3) + "% against the left (t " + signed(A.split.trend.t, 1) + "). Top against bottom: " + signed(A.split.momentum.mean, 3) + "% (t " + signed(A.split.momentum.t, 1) + "). A t statistic beyond about 2 either way is the usual bar for more than chance, and rows that clear it are highlighted." }));

      var d = P.d.slice(A.t0 + 1), curve = function (ret) { var e = 100; return ret.map(function (r) { e *= 1 + r; return e; }); };
      bG._t.textContent = "Growth of 100, " + d[0].slice(0, 7) + " to " + d[d.length - 1].slice(0, 7) + ", " + (late ? "trades entered a day after the signal" : "trades entered at the same close as the signal");
      K.plot(bG, [{ x: d, y: curve(A.base), mode: "lines", name: "Hold the basket", line: { color: ICE, width: 2.8 }, hovertemplate: "%{y:.0f}<extra>Hold the basket</extra>" }].concat(RULES.map(function (r) {
        return { x: d, y: curve(A.runs[r.id]), mode: "lines", name: r.label, line: { color: r.color, width: 1.6, dash: r.dash || "solid" }, hovertemplate: "%{y:.0f}<extra>" + r.label + "</extra>" }; })),
        { xaxis: K.axis({ type: "date" }), yaxis: K.axis({ title: { text: "Growth of 100" }, type: "log" }), margin: { r: 16 } });
      rTable.textContent = "";
      rTable.appendChild(K.table(["Portfolio", "Return a year", "Sharpe ratio", "Against the basket", "Worst fall", "Indices held", "Result"], [{ cells: ["Hold the basket (buy and hold)", signed(b.ret, 1) + "%", num(b.sharpe, 2), "", num(b.maxdd, 0) + "%", String(P.k), "The benchmark"] }].concat(RULES.map(function (r) {
        var z = rl[r.id], win = z.sharpe > b.sharpe, both = win && z.total > b.total;
        return { hot: win, cells: [r.label, signed(z.ret, 1) + "%", num(z.sharpe, 2), signed(z.sharpe - b.sharpe, 2), num(z.maxdd, 0) + "%", num(z.held, 1), both ? "Beats the basket" : win ? "Beats it on risk-adjusted return only" : "Does not"] }; }))));
      var Ls = lab.grid.Ls, Ms = lab.grid.Ms;
      [["leading", bG1], ["lagging", bG2]].forEach(function (pair) {
        var g = grid(S, frame, Ls, Ms, pair[0], late, cost), n = 0; g.forEach(function (row) { row.forEach(function (v) { if (v > 0) n++; }); });
        pair[1]._t.textContent = "Hold the " + QUADS[CORNER[pair[0]]] + " corner: Sharpe ratio minus the basket's, for other lookbacks. " + n + " of " + (Ls.length * Ms.length) + " beat it. Select a cell to load it";
        K.plot(pair[1], [{ type: "heatmap", x: Ms.map(function (m) { return String(m); }), y: Ls.map(function (l) { return String(l); }), z: g, zmin: -0.4, zmax: 0.4, colorscale: DIV, showscale: false, xgap: 2, ygap: 2,
          text: g.map(function (row) { return row.map(function (v) { return signed(v, 2); }); }), texttemplate: "%{text}", textfont: { size: 12 }, hovertemplate: "Trend over %{y}, momentum over %{x} " + unit(2) + ": %{text}<extra></extra>" }],
          { showlegend: false, hovermode: "closest", xaxis: K.axis({ type: "category", title: { text: "Momentum lookback, " + unit(2) } }), yaxis: K.axis({ type: "category", title: { text: "Trend lookback, " + unit(2) } }), margin: { l: 64, r: 10, t: 16 } });
        if (pair[1].on && !pair[1]._wired) { pair[1]._wired = true; pair[1].on("plotly_click", function (e) { var p = e.points && e.points[0]; if (!p) return; L = +p.y; M = +p.x; slL.input.value = L; slL.set(L); slM.input.value = M; slM.set(M); compute(); clampT(); terrain(); drawAll(); drawTests(); }); }
      });
      note.textContent = "The grids are scored over one common period so the cells are comparable, which starts a little later than the table above. Sharpe ratios on " + num(A.base.length / P.ann, 0) + " years of data are known only to within a few tenths either way.";
    }

    function findings() {
      fSlot.textContent = "";
      var Lw = W.sets.long.frames.weekly, Lm = W.sets.long.frames.monthly, Ww = W.sets.wide.frames.weekly, Wm = W.sets.wide.frames.monthly, all = [Ww, Wm, Lw, Lm], yrs = function (F) { return num(F.lab.periods / F.ann, 0); };
      var gap = function (F, r, which) { var z = F[which || "lab"].rules; return z[r].sharpe - z.basket.sharpe; };
      var nLead = all.reduce(function (a, F) { return a + (gap(F, "leading") > 0 ? 1 : 0); }, 0), gl = all.reduce(function (a, F) { var n = 0; F.lab.grid.gap.leading.forEach(function (row) { row.forEach(function (v) { if (v > 0) n++; }); }); return a + n; }, 0);
      var mv = Lw.lab.moves, lw = Lw.lab.rules, lm = Lm.lab.rules, bI = lw.lagging.boot;
      K.findings(fSlot, "What the momentum map says about world indices", [
        "As a picture of where each market stands, the map works. Indices do travel around it clockwise: over " + yrs(Lw) + " years of weekly bars, " + num(mv.clockwise / (mv.clockwise + mv.counter) * 100, 0) + "% of moves to a neighbouring corner went that way.",
        "As a forecast read the usual way, it does not. Holding the Leading corner beat the basket on Sharpe ratio in " + nLead + " of the 4 tests here (two sets of indices, weekly and monthly bars), and in " + gl + " of the 64 other lookback pairs tried. On the long weekly test it returned " + signed(lw.leading.ret, 1) + "% a year against " + signed(lw.basket.ret, 1) + "% for the basket.",
        "The corner that did best was the opposite one. Holding the Lagging corner returned " + signed(lw.lagging.ret, 1) + "% a year on weekly bars and " + signed(lm.lagging.ret, 1) + "% on monthly bars over the long test, against " + signed(lw.basket.ret, 1) + "% and " + signed(lm.basket.ret, 1) + "% for the basket. That is reversal, not momentum: beaten-down national markets tending to recover, which Richards (Journal of Finance, 1997) and Balvers, Wu and Gilliland (Journal of Finance, 2000) documented. The weekly edge in Sharpe ratio is " + signed(gap(Lw, "lagging"), 2) + " with a 95% interval of " + signed(bI.lo, 2) + " to " + signed(bI.hi, 2) + ", so it " + (bI.lo > 0 ? "clears zero, narrowly" : "does not clearly clear zero") + ", and it comes with falls as deep as the basket's.",
        "It looked far stronger before a correction for the clock. These markets close hours apart, so a late move in New York reaches Hong Kong and Singapore a day later, and a rule that trades at each market's own close appears to predict it. Entered at the same close, the Lagging corner's edge on the long weekly test was " + signed(gap(Lw, "lagging", "same"), 2) + " in Sharpe ratio. Entered one day later, once every market has traded on the same news, it is " + signed(gap(Lw, "lagging"), 2) + ". Every result on this panel uses the later entry unless you switch it.",
        "On the larger timeframes, what holds up is the plainest rule. Holding each index only while its own " + Lm.lab.L + "-month return is positive had a worst fall of " + num(lm.own.maxdd, 0) + "% against " + num(lm.basket.maxdd, 0) + "% for the basket, with a Sharpe ratio of " + num(lm.own.sharpe, 2) + " against " + num(lm.basket.sharpe, 2) + " (time-series momentum: Moskowitz, Ooi and Pedersen, Journal of Financial Economics, 2012). Holding the top third by " + Lm.lab.L + "-month return made " + signed(lm.top.ret, 1) + "% a year against " + signed(lm.basket.ret, 1) + "% (cross-sectional momentum: Asness, Liew and Stevens, Journal of Portfolio Management, 1997), with an interval on the Sharpe edge of " + signed(lm.top.boot.lo, 2) + " to " + signed(lm.top.boot.hi, 2) + " that includes zero.",
        "What this is not. These are index futures, so returns are in local currency and in excess of cash, with no currency effect. The benchmark is an equal-weight basket of the indices shown, not a value-weighted world index. The fifteen-index set has twelve years of history, which is too short to settle much on monthly bars. The axes are a plain open version of relative strength and its rate of change; the RS-Ratio and RS-Momentum behind the commercial charts (Julius de Kempenaer) are proprietary and scaled differently, though an index falls in the same corner either way.",
        "Method: lab/world.py. Lookbacks of " + Lw.lab.L + " and " + Lw.lab.M + " weeks, and " + Lm.lab.L + " and " + Lm.lab.M + " months, were fixed before any result was seen. Holdings are equal-weighted, set at the close of each bar and held for the next. A backtest on historical data, not investment advice."
      ]);
      fSlot.appendChild(h("p", { class: "fig-text muted" }, ["The layout follows State Street's ", h("a", { class: "link", href: "https://www.ssga.com/uk/en_gb/institutional/insights/sector-etf-momentum-map", target: "_blank", rel: "noopener", text: "Sector ETF Momentum Map" }), ", which applies relative rotation graphs to sector funds. Data: back-adjusted index futures published with the open-source pysystemtrade project to March 2024, then the closest public index or country fund, as described under Method and data."]));
    }

    function stop() { playing = false; play.textContent = "Play the rotation"; if (timer) { clearTimeout(timer); timer = null; } }
    function tick() {
      if (!me.alive || !root.isConnected || !playing) return;
      if (t >= A.P.T - 1) { stop(); return; }
      t = Math.min(A.P.T - 1, t + Math.round(clock.step(A.P.T - A.t0, 1))); slT.input.value = t; slT.set(t); drawAll(); timer = setTimeout(tick, frame === "weekly" ? 130 : 220);
    }
    play.addEventListener("click", function () { if (playing) { stop(); return; } playing = true; play.textContent = "Pause"; if (t >= A.P.T - 1) t = A.t0; clock.reset(); tick(); });
    slT.input.addEventListener("input", function () { stop(); t = +slT.input.value; slT.set(t); drawAll(); });
    slTail.input.addEventListener("input", function () { tail = +slTail.input.value; slTail.set(tail); drawMap(); });
    function relook() { stop(); L = +slL.input.value; M = +slM.input.value; slL.set(L); slM.set(M); compute(); clampT(); terrain(); drawAll(); drawTests(); }
    slL.input.addEventListener("change", relook); slM.input.addEventListener("change", relook);
    slL.input.addEventListener("input", function () { slL.set(+slL.input.value); }); slM.input.addEventListener("input", function () { slM.set(+slM.input.value); });
    reset();
    me.stop = stop;
    if(window.DemoPlayback)window.DemoPlayback.bind(root.querySelector(".plot"),play,root);
    K.enhance(root);
  }

  window.Momentum = {
    mount: function (root) {
      var K = window.LabKit, h = window.UI.h, status = h("p", { class: "muted lab-status", text: "Loading world index returns." }); root.appendChild(status);
      Promise.all([K.loadScript("data/world-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () { if (!root.isConnected) return; root.removeChild(status); build(root); })
        .catch(function (e) { status.textContent = "The analysis could not load. Reload the page to try again."; if (window.console) console.error(e); });
    },
    cleanup: function () { live.forEach(function (m) { m.alive = false; if (m.stop) m.stop(); }); live = []; },
    analyse: analyse, grid: grid, rules: RULES
  };
})();
