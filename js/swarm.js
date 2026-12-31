/*
  The pattern swarm: a live replay of the backtest in lab/swarm.py.

  Four agents each read the chart through one school of pattern trading (ICT
  liquidity and imbalance, LIT inducement, Elliott wave, the Hunt volatility
  funnel). A risk officer measures volatility. A head of desk weighs their calls
  by how well each has done lately and decides.

  Everything drawn here is the recorded output of that backtest: the bars, the
  patterns each agent saw on the day it saw them, every message, every trade
  and the equity curve. The replay invents nothing.

  Swarm.scoreboard lists every strategy tested on this site against buy and hold.
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors;
  var AQUA = "#00a888", PINK = "#e24d8b", VIOLET = "#9887ef", UP = "#5fd0b3", DOWN = "#f08db5";
  var NAME = { ict: "Liquidity and imbalance", lit: "Inducement", elliott: "Elliott wave", hvf: "Volatility funnel" };
  var SCHOOL = { ict: "ICT: sweeps, value gaps", lit: "LIT: stops taken", elliott: "third wave", hvf: "HVF: squeeze, break" };
  var WINDOW = 110, token = 0, stopBoard = null;
  function signed(x, d) { return (x > 0 ? "+" : x < 0 ? "-" : "") + num(Math.abs(x), d); }
  function exitLabel(rr) { return rr ? num(rr, 1) + "R" : "Trail"; }

  function build(root) {
    var mine = token, W = window.SWARM, code = "ES", B = W.bars[code], i = B.d.length - 1, playing = false, speed = 5, clock = window.ReplayClock(75), busy = false, lastMonth = -1, surfMode = "live", timer = null;
    var evByDay = {}; W.events.forEach(function (e) { (evByDay[e.day] = evByDay[e.day] || []).push(e); });
    var S = W.stats, T = W.trade_stats;

    var tiles = h("div", { class: "stats" }, [
      K.stat("The swarm", signed(S.swarm.all.sharpe, 2), "Sharpe ratio after costs, " + W.start.slice(0, 4) + " to " + W.end.slice(0, 4)),
      K.stat("Buy and hold, four markets", signed(S.hold_all.all.sharpe, 2), "the same period, equal weights"),
      K.stat("Trades taken", num(T.swarm.n), num(T.swarm.win, 0) + "% won, " + signed(T.swarm.avgR, 2) + "R each on average"),
      K.stat("Best single agent", signed(S.solo_elliott.all.sharpe, 2), "Elliott wave alone, " + T.solo_elliott.n + " trades"),
      K.stat("Tuned in sample", signed(S.tuned.is.sharpe, 2) + " then " + signed(S.tuned.oos.sharpe, 2), "best settings before mid 2021, then after")
    ]);
    root.appendChild(tiles);

    var playBtn = h("button", { class: "mini-btn", type: "button", text: "Play the backtest" });
    var mSeg = K.seg("Market", W.codes.map(function (c) { return { id: c, label: c }; }), code, function (c) { var was = B.d[i], end = i >= B.d.length - 1; code = c; B = W.bars[c]; i = end ? B.d.length - 1 : Math.max(B.first, B.d.findIndex(function (d) { return d >= was; })); setSlider(); draw(true); });
    var sSeg = K.seg("Speed", [{ id: 1, label: "Step by step" }, { id: 5, label: "Fast" }, { id: 25, label: "Skim" }], 5, function (s) { speed = s; board.setSpeed(Math.min(s, 3)); });
    var sl = UI.slider("sw-day", "Day", B.first, B.d.length - 1, 1, i, function (v) { return B.d[v]; });
    function setSlider() { sl.input.min = B.first; sl.input.max = B.d.length - 1; sl.input.value = i; sl.set = function (v) { sl.wrap.querySelector("output").textContent = B.d[v]; }; sl.set(i); }
    root.appendChild(h("div", { class: "filter fan-controls" }, [playBtn, mSeg, sSeg, sl.wrap]));

    function cell(grid, title, hgt) { var t = h("h3", { class: "plot-title", text: title }), c = h("div", { class: "viz" }, [t]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); grid.appendChild(c); b._title = t; return b; }
    var g1 = h("div", { class: "plot-grid one" }); root.appendChild(g1);
    var bChart = cell(g1, "", 440); bChart._noPin = true; bChart._solo = true;
    var holder = h("div"); root.appendChild(holder);
    var board = window.Orchestra.board(holder, {
      height: 440, logTitle: "What the agents are saying, newest first",
      agents: [
        { id: "ict", label: NAME.ict, role: SCHOOL.ict, x: 13, y: 14, idle: "watching" },
        { id: "lit", label: NAME.lit, role: SCHOOL.lit, x: 13, y: 38, idle: "watching" },
        { id: "elliott", label: NAME.elliott, role: SCHOOL.elliott, x: 13, y: 62, idle: "watching" },
        { id: "hvf", label: NAME.hvf, role: SCHOOL.hvf, x: 13, y: 86, idle: "watching" },
        { id: "head", label: "Head of desk", role: "weighs the calls by trust", x: 50, y: 50, hub: true, idle: "listening" },
        { id: "risk", label: "Risk officer", role: "volatility, size, veto", x: 50, y: 12 },
        { id: "exec", label: "Execution", role: "entry, stop, target", x: 88, y: 50, idle: "flat" }
      ],
      links: [["ict", "head"], ["lit", "head"], ["elliott", "head"], ["hvf", "head"], ["risk", "head"], ["head", "exec"]]
    });
    stopBoard = function () { playing = false; clearTimeout(timer); timer = null; board.destroy(); };
    var g2 = h("div", { class: "plot-grid" }); root.appendChild(g2);
    var bEq = cell(g2, "Growth of 100: the swarm against buy and hold", 340), bTrust = cell(g2, "How much the desk trusts each agent", 340);
    bEq._solo = true; bTrust._solo = true;

    var sSurf = K.fig(root, "The performance surface", "The desk has two settings: how much combined trust it needs before it trades, and how it exits. Every combination is a different desk, and each one's result is a point on this surface. Watch it during the replay: it is the return so far of all " + (W.thetas.length * W.rrs.length) + " desks at once. Then compare the two static views, before and after mid 2021.");
    var surfSeg = K.seg("Show", [{ id: "live", label: "Return so far, live" }, { id: "is", label: "Sharpe, in sample" }, { id: "oos", label: "Sharpe, out of sample" }], surfMode, function (id) { surfMode = id; drawSurface(true); });
    sSurf.appendChild(h("div", { class: "controls" }, [surfSeg]));
    var bSurf = K.box(sSurf, 460), capSurf = h("p", { class: "fig-text" }); sSurf.appendChild(capSurf);

    function dayIndex(d) { var lo = 0, hi = W.dates.length - 1; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (W.dates[m] <= d) lo = m; else hi = m - 1; } return lo; }
    function monthIndex(d) { var k = -1; for (var q = 0; q < W.surface.months.length; q++) if (W.surface.months[q] <= d) k = q; return k; }

    function drawChart() {
      var a = Math.max(0, i - WINDOW), xs = B.d.slice(a, i + 1), D = W.draw[code], shapes = [], notes = [], k;
      var future = []; for (k = 1; k <= 8 && i + k < B.d.length; k++) future.push(B.d[i + k]);
      function inView(t) { return t >= a && t <= i; }
      D.fvg.forEach(function (f) { if (f[1] <= i && f[1] >= a) shapes.push({ type: "rect", x0: B.d[Math.max(a, f[0] - 2)], x1: B.d[f[1]], y0: f[2], y1: f[3], fillcolor: f[4] === 1 ? "rgba(95,208,179,0.16)" : "rgba(240,141,181,0.16)", line: { width: 0 }, layer: "below" }); });
      D.sweep.forEach(function (s) { if (inView(s[1])) { shapes.push({ type: "line", x0: B.d[Math.max(a, s[0])], x1: B.d[s[1]], y0: s[2], y1: s[2], line: { color: "#ffe7ae", width: 1.2, dash: "dot" } }); notes.push({ x: B.d[s[1]], y: s[2], text: "liquidity taken", showarrow: false, yanchor: s[3] === 1 ? "top" : "bottom", font: { size: 10, color: "#ffe7ae" } }); } });
      D.wave.forEach(function (w) { if (inView(w[6])) { [[0, 2], [2, 4]].forEach(function (s) { shapes.push({ type: "line", x0: B.d[Math.max(a, w[s[0]])], y0: w[s[0] + 1], x1: B.d[Math.max(a, w[s[1]])], y1: w[s[1] + 1], line: { color: VIOLET, width: 1.5 } }); });
        ["0", "1", "2"].forEach(function (lab, q) { if (w[q * 2] >= a) notes.push({ x: B.d[w[q * 2]], y: w[q * 2 + 1], text: lab, showarrow: false, yanchor: (q === 1) === (w[7] === 1) ? "bottom" : "top", font: { size: 12, color: VIOLET } }); }); } });
      D.hvf.forEach(function (f) { if (inView(f[2])) { var pts = f[1], hs = pts.filter(function (p, q) { return (q % 2 === 0) === (f[3] === 1); }), ls = pts.filter(function (p, q) { return (q % 2 === 1) === (f[3] === 1); });
        [hs, ls].forEach(function (ln) { shapes.push({ type: "line", x0: B.d[Math.max(a, ln[0][0])], y0: ln[0][1], x1: B.d[f[2]], y1: ln[2][1] + (ln[2][1] - ln[0][1]) * (f[2] - ln[2][0]) / Math.max(1, ln[2][0] - ln[0][0]), line: { color: "#7d92ff", width: 1.5 } }); });
        notes.push({ x: B.d[f[2]], y: hs[2][1], text: "funnel", showarrow: false, yanchor: "bottom", font: { size: 10, color: "#7d92ff" } }); } });
      var px = [], py = [], psym = [];
      D.pivots.forEach(function (p) { if (p[0] >= a && p[0] <= i - 5) { px.push(B.d[p[0]]); py.push(p[1]); psym.push(p[2] === "H" ? "triangle-down" : "triangle-up"); } });
      var ex = [], ey = [], ec = [], et = [], es = [], open = null;
      W.trades.forEach(function (t) {
        if (t.code !== code || t.t0 > i) return;
        if (t.t0 >= a) { ex.push(B.d[t.t0]); ey.push(t.entry); ec.push(t.d === 1 ? UP : DOWN); es.push(t.d === 1 ? "arrow-up" : "arrow-down"); et.push((t.d === 1 ? "Long" : "Short") + " at " + num(t.entry, 1) + ", on " + t.agents.join(" + ")); }
        if (t.t1 <= i) { if (t.t1 >= a) { ex.push(B.d[t.t1]); ey.push(t.exit); ec.push(t.R > 0 ? UP : DOWN); es.push("x"); et.push("Closed at " + num(t.exit, 1) + " (" + t.why + "), " + signed(t.R, 1) + "R"); notes.push({ x: B.d[t.t1], y: t.exit, text: signed(t.R, 1) + "R", showarrow: false, xanchor: "left", xshift: 8, font: { size: 11, color: t.R > 0 ? UP : DOWN } }); } }
        else open = t;
      });
      if (open) {
        var x0 = B.d[Math.max(a, open.t0)], x1 = future.length ? future[future.length - 1] : B.d[i];
        shapes.push({ type: "line", x0: x0, x1: x1, y0: open.stop, y1: open.stop, line: { color: DOWN, width: 1.5, dash: "dash" } });
        shapes.push({ type: "rect", x0: x0, x1: x1, y0: open.entry, y1: open.stop, fillcolor: "rgba(240,141,181,0.08)", line: { width: 0 }, layer: "below" });
        notes.push({ x: x1, y: open.stop, text: "stop " + num(open.stop, 1), showarrow: false, xanchor: "right", yanchor: open.d === 1 ? "top" : "bottom", font: { size: 10, color: DOWN } });
        if (open.target != null) { shapes.push({ type: "line", x0: x0, x1: x1, y0: open.target, y1: open.target, line: { color: UP, width: 1.5, dash: "dash" } }); shapes.push({ type: "rect", x0: x0, x1: x1, y0: open.entry, y1: open.target, fillcolor: "rgba(95,208,179,0.07)", line: { width: 0 }, layer: "below" });
          notes.push({ x: x1, y: open.target, text: "target " + num(open.target, 1), showarrow: false, xanchor: "right", yanchor: open.d === 1 ? "bottom" : "top", font: { size: 10, color: UP } }); }
      }
      bChart._title.textContent = code + " futures, daily bars to " + B.d[i] + (open ? ". " + (open.d === 1 ? "Long" : "Short") + " from " + num(open.entry, 1) : ". No position");
      K.plot(bChart, [
        { type: "candlestick", x: xs, open: B.o.slice(a, i + 1), high: B.h.slice(a, i + 1), low: B.l.slice(a, i + 1), close: B.c.slice(a, i + 1), increasing: { line: { color: "#d6deff", width: 1 }, fillcolor: "#d6deff" }, decreasing: { line: { color: "#bd933c", width: 1 }, fillcolor: "#bd933c" }, showlegend: false, name: code },
        { x: px, y: py, mode: "markers", marker: { symbol: psym, size: 7, color: "rgba(150,159,196,0.7)" }, showlegend: false, hovertemplate: "swing at %{y:,.1f}<extra></extra>" },
        { x: ex, y: ey, mode: "markers", marker: { symbol: es, size: 13, color: ec, line: { color: "#0a0e1d", width: 1.5 } }, text: et, showlegend: false, hovertemplate: "%{text}<extra></extra>" }
      ], { hovermode: "x", showlegend: false, uirevision: code + i, shapes: shapes, annotations: notes, margin: { r: 20, t: 14 },
        xaxis: K.axis({ type: "date", rangeslider: { visible: false }, range: [xs[0], future.length ? future[future.length - 1] : xs[xs.length - 1]], rangebreaks: [{ bounds: ["sat", "mon"] }] }), yaxis: K.axis({ tickformat: ",.0f" }) });
    }
    function drawEquity() {
      var e = dayIndex(B.d[i]), xs = W.dates.slice(0, e + 1);
      function ln(key, name, color, w, dash) { return { x: xs, y: W.growth[key].slice(0, e + 1), mode: "lines", name: name, line: { color: color, width: w, dash: dash || "solid" }, hovertemplate: "%{y:.1f}<extra>" + name + "</extra>" }; }
      K.plot(bEq, [ln("hold_all", "Buy and hold, four markets", PINK, 1.8), ln("swarm_matched", "The swarm, at buy and hold's risk", C.BLUE, 1.5, "dot"), ln("solo_elliott", "Elliott wave agent alone", VIOLET, 1.5), ln("swarm", "The swarm", C.GOLD_HI, 2.8)],
        { uirevision: "eq", xaxis: K.axis({ range: [W.dates[0], W.dates[W.dates.length - 1]] }), yaxis: K.axis({ title: { text: "Growth of 100" } }), margin: { r: 20 },
          shapes: [{ type: "line", x0: W.split, x1: W.split, yref: "paper", y0: 0, y1: 1, line: { color: C.HAZE, width: 1, dash: "dash" } }],
          annotations: [{ x: W.split, y: 1, yref: "paper", xanchor: "left", xshift: 6, yanchor: "top", showarrow: false, text: "out of sample from here", font: { size: 11, color: C.HAZE } }] });
      var tw = W.trust.filter(function (r) { return r[0] <= B.d[i]; }), COL = [C.GOLD, C.BLUE, VIOLET, AQUA];
      K.plot(bTrust, W.agents.map(function (a2, q) { return { x: tw.map(function (r) { return r[0]; }), y: tw.map(function (r) { return r[q + 1]; }), mode: "lines", name: NAME[a2], line: { color: COL[q], width: 2 }, hovertemplate: "%{y:.2f}<extra>" + NAME[a2] + "</extra>" }; }),
        { uirevision: "tr", xaxis: K.axis({ range: [W.dates[0], W.dates[W.dates.length - 1]] }), yaxis: K.axis({ title: { text: "Trust weight, average 1" }, range: [0, 3.2] }), margin: { r: 20 },
          shapes: [{ type: "line", xref: "paper", x0: 0, x1: 1, y0: 1, y1: 1, line: { color: C.HAZE, width: 1, dash: "dot" } }] });
      var now = tw[tw.length - 1];
      if (now) W.agents.forEach(function (a3, q) { board.status(a3, null, null); var n = board.stage.querySelectorAll(".orch-node")[q]; if (n) n.querySelector("small").textContent = SCHOOL[a3] + ". Trust " + num(now[q + 1], 2); });
      board.stage.classList.add("swarm-stage");
    }
    var SCALE = [[0, "#e24d8b"], [0.5, "#1b2250"], [1, "#ffe7ae"]];
    function drawSurface(force) {
      var mi = monthIndex(B.d[i]);
      if (!force && surfMode === "live" && mi === lastMonth) return;
      if (!force && surfMode !== "live") return;
      lastMonth = mi;
      var z = surfMode === "is" ? W.surface.is_sharpe : surfMode === "oos" ? W.surface.oos_sharpe : (mi >= 0 ? W.surface.evolve[mi] : W.thetas.map(function () { return W.rrs.map(function () { return 0; }); }));
      var flat = [].concat.apply([], z), lim = Math.max(surfMode === "live" ? 4 : 1, Math.max.apply(null, flat.map(Math.abs)));
      var xi = W.rrs.map(function (r, q) { return q; }), yi = W.thetas.map(function (t, q) { return q; });
      function mark(cfg, name, color, sym) { var a2 = W.rrs.indexOf(cfg[1]), b2 = W.thetas.indexOf(cfg[0]); return { type: "scatter3d", mode: "markers+text", x: [a2], y: [b2], z: [z[b2][a2] + lim * 0.04], name: name, text: [name], textposition: "top center", textfont: { color: color, size: 11 }, marker: { size: 6, color: color, symbol: sym, line: { color: "#0a0e1d", width: 1 } }, hovertemplate: name + ": %{z:.2f}<extra></extra>" }; }
      K.plot(bSurf, [
        { type: "surface", x: xi, y: yi, z: z, colorscale: SCALE, cmin: -lim, cmax: lim, showscale: false, opacity: 0.95, contours: { z: { show: true, usecolormap: true, project: { z: true } } },
          hovertemplate: "exit %{x}, trust needed %{y}<br>" + (surfMode === "live" ? "return so far %{z:.1f}%" : "Sharpe %{z:.2f}") + "<extra></extra>", name: "All desks" },
        { type: "surface", x: xi, y: yi, z: z.map(function (r) { return r.map(function () { return 0; }); }), colorscale: [[0, "rgba(228,232,255,0.25)"], [1, "rgba(228,232,255,0.25)"]], showscale: false, opacity: 0.25, hoverinfo: "skip", name: "Zero" },
        mark(W.default, "The default desk", "#ffe7ae", "diamond"), mark(W.chosen, "Best in sample", "#ffffff", "circle")
      ], { hovermode: "closest", uirevision: "surf", margin: { l: 0, r: 0, t: 44, b: 0 }, scene: {
        xaxis: { title: { text: "Exit" }, tickvals: xi, ticktext: W.rrs.map(exitLabel), gridcolor: "#2f3759", color: C.HAZE, showbackground: false },
        yaxis: { title: { text: "Trust needed to trade" }, tickvals: yi, ticktext: W.thetas.map(function (t) { return num(t, 2); }), gridcolor: "#2f3759", color: C.HAZE, showbackground: false },
        zaxis: { title: { text: surfMode === "live" ? "Return so far, %" : "Sharpe ratio" }, range: [-lim * 1.1, lim * 1.1], gridcolor: "#2f3759", color: C.HAZE, showbackground: false },
        camera: { eye: { x: -1.55, y: -1.5, z: 0.85 } }, aspectratio: { x: 1.15, y: 1.15, z: 0.7 } } });
      var pos = flat.filter(function (v) { return v > 0; }).length, ci = W.thetas.indexOf(W.chosen[0]), cj = W.rrs.indexOf(W.chosen[1]);
      capSurf.textContent = surfMode === "live" ? "At " + (mi >= 0 ? W.surface.months[mi] : B.d[i]) + ", " + pos + " of " + flat.length + " desks are ahead. Pink is below zero, gold above. The translucent sheet is zero." :
        surfMode === "is" ? "In sample, " + W.start.slice(0, 4) + " to mid 2021: " + pos + " of " + flat.length + " desks have a positive Sharpe. The best, needing trust of " + num(W.chosen[0], 2) + " and exiting at " + exitLabel(W.chosen[1]) + ", scores " + signed(W.surface.is_sharpe[ci][cj], 2) + ". This is the surface a researcher sees while tuning." :
        "Out of sample, mid 2021 to December 2026: " + pos + " of " + flat.length + " desks are positive, and the one that looked best in sample scores " + signed(W.surface.oos_sharpe[ci][cj], 2) + ". The peaks did not survive. Tuning found noise, which is the usual result and the reason for holding data back.";
    }
    function draw(force) { drawChart(); drawEquity(); drawSurface(force); }

    function say(day, quiet) {
      var list = evByDay[day] || [], p = Promise.resolve(), stamp = day.slice(5);
      list.forEach(function (e) {
        p = p.then(function () {
          if (mine !== token) return;
          if (e.from === e.to) { board.note("head", null, e.text, "info", stamp); board.status("head", e.text, null); return quiet ? null : board.wait(260); }
          var kind = e.kind === "veto" ? "alert" : e.kind === "order" ? "human" : e.kind === "exit" ? (/\+/.test(e.text.split("):")[1] || "") ? "info" : "alert") : "info";
          return board.send(e.from, e.to, e.text, kind, stamp, quiet);
        });
      });
      return p;
    }
    function tick() {
      clearTimeout(timer); timer = null;
      if (mine !== token || !root.isConnected) return;
      if (!playing || busy) return;
      if (i >= B.d.length - 1) { playing = false; playBtn.textContent = "Play the backtest"; return; }
      var from = i + 1, pace = clock.step(B.d.length - B.first, 1), hop = speed === 1 ? 1 : Math.max(speed === 25 ? 6 : 2, Math.round(pace * (speed === 25 ? 2.5 : 1)));
      busy = true; i = Math.min(B.d.length - 1, i + hop);
      sl.input.value = i; sl.set(i);
      var quiet = speed > 1;
      draw(false);
      var told = Promise.resolve(); for (var dd = from; dd <= i; dd++) (function (day) { told = told.then(function () { return say(day, quiet); }); })(B.d[dd]);
      told.then(function () { busy = false; if (playing && mine === token && root.isConnected) timer = setTimeout(tick, speed === 1 ? 420 : 60); });
    }
    playBtn.addEventListener("click", function () { playing = !playing; playBtn.textContent = playing ? "Pause" : "Play the backtest"; if (playing) { clock.reset(); if (i >= B.d.length - 1) i = B.first; tick(); } else { clearTimeout(timer); timer = null; draw(true); } });
    sl.input.addEventListener("input", function () { i = +sl.input.value; sl.set(i); draw(false); });
    setSlider(); draw(true);
    board.setVisibilityElements([bChart,bEq,bTrust,bSurf]);
    if(window.DemoPlayback)window.DemoPlayback.bind(holder,playBtn,root,{visibilityElements:[bChart,bEq,bTrust,bSurf],onStart:function(){board.setPaused(false);},onPause:function(){board.setPaused(true);}});

    // ---- the record
    var sR = K.fig(root, "The record", "Every desk, every agent on its own, and buy and hold, over the same days and with the same costs. Sharpe ratio is return per unit of risk.");
    var rows = [["swarm", "The swarm, default desk"], ["tuned", "The swarm, tuned in sample"], ["solo_elliott", "Elliott wave alone"], ["solo_ict", "Liquidity and imbalance alone"], ["solo_lit", "Inducement alone"], ["solo_hvf", "Volatility funnel alone"], ["hold_all", "Buy and hold, four markets"], ["hold_es", "Buy and hold, ES"]];
    sR.appendChild(K.table(["", "Return a year", "Volatility", "Sharpe", "Worst fall", "Sharpe in sample", "Sharpe out of sample", "Trades", "Won", "Average"], rows.map(function (r) {
      var s = S[r[0]], t = T[r[0]];
      return { hot: r[0] === "swarm", cells: [r[1], signed(s.all.ret, 1) + "%", num(s.all.vol, 1) + "%", signed(s.all.sharpe, 2), num(s.all.maxdd, 0) + "%", signed(s.is.sharpe, 2), signed(s.oos.sharpe, 2), t ? num(t.n) : "", t ? num(t.win, 0) + "%" : "", t ? signed(t.avgR, 2) + "R" : ""] };
    })));
    var bn = W.by_agents, one = bn["1"], two = bn["2"];
    K.findings(root, "What the backtest says", [
      "This swarm does not beat buy and hold. Over " + T.swarm.n + " trades it made " + signed(T.swarm.avgR, 2) + "R per trade, which after costs is a Sharpe of " + signed(S.swarm.all.sharpe, 2) + " against " + signed(S.hold_all.all.sharpe, 2) + " for simply holding the four markets. It was in the market " + num(W.in_market, 0) + "% of the time.",
      "Taken one at a time, as if every call were traded, none of the four pattern rules had an edge on these daily bars: " + W.agents.map(function (a) { return NAME[a].toLowerCase() + " " + signed(T["calls_" + a].avgR, 2) + "R over " + T["calls_" + a].n + " calls"; }).join(", ") + ". " + (function () { var up = ["elliott", "ict", "lit", "hvf"].filter(function (a) { return S["solo_" + a].all.ret > 0; }); return up.length ? up.map(function (a) { return NAME[a]; }).join(" and ") + " made money trading alone, and not much." : "None of the four made money trading alone over the full record; Elliott wave came closest."; })(),
      "Agreement did not help. Trades backed by one agent averaged " + (one ? signed(one.avgR, 2) + "R (" + one.n + " trades)" : "n/a") + ", trades backed by two averaged " + (two ? signed(two.avgR, 2) + "R (" + two.n + ")" : "n/a") + ". Confluence only adds value when the agents are right for different reasons.",
      "Tuning made it look better and then worse. The best settings before mid 2021 scored " + signed(S.tuned.is.sharpe, 2) + " there and " + signed(S.tuned.oos.sharpe, 2) + " afterwards. The performance surface above shows why: its in-sample peaks are not there out of sample.",
      "A first version, measured to March 2024, lost more (Sharpe " + signed(W.v1.sharpe, 2) + "). Its stops were often closer than half a day's range, so positions were oversized and gaps turned small losses into large ones. Version 2 keeps every stop at least one average true range away, trades the liquidity agent only with the trend, and looks for funnels at three swing sizes. Those changes were decided on in-sample data only.",
      "What this does not test: these methods are taught on intraday charts with true highs and lows and a trader's judgement about context. This is daily bars, built from hourly prints to March 2024 and from each day's open, high, low and close after that, with rules a computer can apply. A fair reading is that the mechanical core of these ideas, on this data, has no measurable edge, and that any edge they have lives in what was left out.",
      "Method: lab/swarm.py. Risk " + num(W.settings.risk, 1) + "% of equity per trade, costs " + num(W.settings.cost_bp) + " basis points each way, trades managed print by print; after March 2024 a day has four prints, its open, its low and high in the order the close implies, and its close. A backtest on historical data, not investment advice."
    ]);
    K.enhance(root);
  }

  /* Every strategy tested on this site, against buy and hold over the same period. */
  function scoreboard(root) {
    var M = window.MARKETS, D = window.DEEPMOM, W = window.SWARM, T = window.PROTECT, A = window.PAPER, rows = [], hold = M.strategies.filter(function (s) { return s.id === "hold"; })[0];
    if (A) { var wS = A.markets.SILVER.windows.recent, wB = A.markets.US20.windows.recent, wn = wS.start.slice(0, 4) + " to " + wS.end.slice(0, 4);
      rows.push({ name: "Buy the dip in an uptrend (RSI), the first winner from the AI-strategy paper", where: "Silver futures, " + wn, a: wS.held.sharpe, b: wS.bh.sharpe, bench: "silver" });
      rows.push({ name: "Stay out, the second winner from the AI-strategy paper", where: "Long bond futures, " + wn, a: wB.flat.sharpe, b: wB.bh.sharpe, bench: "the long bond" });
      var q = A.markets.SP500.windows.full; rows.push({ name: "Two-day RSI dip buying on the S&P 500", where: "S&P 500 futures, " + q.start.slice(0, 4) + " to " + q.end.slice(0, 4) + ". In the market " + num(q.rsi2.in_market, 0) + "% of days, so far less total return", a: q.rsi2.sharpe, b: q.bh.sharpe, bench: "S&P 500" }); }
    if (T) {
      var sp = T.markets.SP500, al = T.markets.ALL, span = sp.first.slice(0, 4) + " to " + sp.last.slice(0, 4);
      rows.push({ name: "S&P 500, out when the 50-day average is below the 200-day", where: "S&P 500 futures, " + span, a: sp.rules.x50.sharpe, b: sp.hold.sharpe, bench: "S&P 500" });
      [["NASDAQ", "Nasdaq 100"], ["GOLD", "Gold"], ["SILVER", "Silver"]].forEach(function (m) { var q2 = T.markets[m[0]]; rows.push({ name: m[1] + ", out when the 50-day average is below the 200-day", where: m[1] + " futures, " + q2.first.slice(0, 4) + " to " + q2.last.slice(0, 4), a: q2.rules.x50.sharpe, b: q2.hold.sharpe, bench: m[1].toLowerCase().replace("nasdaq", "Nasdaq") }); });
      rows.push({ name: "S&P 500, out below its 200-day average", where: "S&P 500 futures, " + span, a: sp.rules.p200.sharpe, b: sp.hold.sharpe, bench: "S&P 500" });
      rows.push({ name: "Four markets, each out below its 200-day average, checked monthly", where: "ES, NQ, gold and silver, " + al.first.slice(0, 4) + " to " + al.last.slice(0, 4), a: al.rules.m200.sharpe, b: al.hold.sharpe, bench: "the four markets" });
    }
    M.strategies.forEach(function (s) { if (s.id !== "hold") rows.push({ name: s.label, where: "ES, NQ, gold and silver, 2022 to 2026", a: s.oos.sharpe, b: hold.oos.sharpe, bench: "ES" }); });
    rows.push({ name: "Classic trend following", where: "33 futures markets, 2005 to 2026", a: D.stats.trend.sharpe, b: D.stats.hold_sp.sharpe, bench: "S&P 500" });
    rows.push({ name: "S&P 500 plus the deep momentum agent", where: "33 futures markets, 2005 to 2026", a: D.stats.with_agent.sharpe, b: D.stats.hold_sp10.sharpe, bench: "S&P 500 at the same risk" });
    rows.push({ name: "Deep momentum agent", where: "33 futures markets, 2005 to 2026. Ahead from 2005 to 2009 (" + signed(D.periods[0].agent.sharpe, 2) + " against " + signed(D.periods[0].hold_sp.sharpe, 2) + "), behind since", a: D.stats.agent.sharpe, b: D.stats.hold_sp.sharpe, bench: "S&P 500" });
    rows.push({ name: "Pattern swarm", where: "ES, NQ, gold and silver, 2019 to 2026", a: W.stats.swarm.all.sharpe, b: W.stats.hold_all.all.sharpe, bench: "the four markets" });
    var TM = window.TEAM; if (TM) { var tmT = TM.ladder.filter(function (r) { return r.kind === "team"; })[0], tmH = TM.ladder.filter(function (r) { return r.kind === "bench"; })[0];
      rows.push({ name: "The rebuilt desk: " + TM.ideas.length + " pattern ideas through a chain of command", where: "ES, NQ, gold and silver futures, " + TM.oos + " to " + TM.last.slice(0, 4), a: tmT.sharpe, b: tmH.sharpe, bench: "the four markets" }); }
    var OR = window.ORCH; if (OR) {
      rows.push({ name: "Selector agent, picks an expert from similar past months", where: "ES, NQ, gold and silver, 2005 to 2026", a: OR.s2.selector.sharpe, b: OR.s2.hold_sp.sharpe, bench: "S&P 500" });
      rows.push({ name: "Six experts, equal shares", where: "ES, NQ, gold and silver, 2005 to 2026", a: OR.s2.blend.sharpe, b: OR.s2.hold_sp.sharpe, bench: "S&P 500" });
      rows.push({ name: "Programmed team of nine specialists", where: "33 futures markets, 2005 to 2026", a: OR.s1.team.sharpe, b: OR.s1.hold_sp.sharpe, bench: "S&P 500" }); }
    rows.push({ name: "Elliott wave agent alone", where: "ES, NQ, gold and silver, 2019 to 2026", a: W.stats.solo_elliott.all.sharpe, b: W.stats.hold_all.all.sharpe, bench: "the four markets" });
    rows.sort(function (x, y) { return (y.a - y.b) - (x.a - x.b); });
    var won = rows.filter(function (r) { return r.a > r.b; }), BF = window.BEFORE;
    function was(r) { var o = BF[r.name]; return o ? +o[0] > +o[1] : null; }
    function names(l) { return l.map(function (r) { return r.name.replace(/, the (first|second) winner from the AI-strategy paper/, " (AI-strategy paper)"); }).join("; "); }
    function lost() { var l = rows.filter(function (r) { return was(r) === true && !(r.a > r.b); }); return l.length ? " No longer ahead: " + names(l) + "." : ""; }
    function gained() { var l = rows.filter(function (r) { return was(r) === false && r.a > r.b; }); return l.length ? " Newly ahead: " + names(l) + "." : ""; }
    root.appendChild(h("p", { class: "fig-text", text: won.length + " of the " + rows.length + " strategies tested on this site beat buying and holding on return per unit of risk, over the period each was tested on. On the data to March 2024 it was " + Object.keys(BF).filter(function (k) { return +BF[k][0] > +BF[k][1]; }).length + " of " + Object.keys(BF).length + "."+ lost() + gained() + " Most of the winners manage risk or diversify rather than predict. Several margins are too narrow to mean anything, as the note under the table says. The winners are replayed day by day in the simulation below the table." }));
    root.appendChild(K.table(["Strategy", "Tested on", "Its Sharpe", "Buy and hold", "Against", "Result", "To March 2024"], rows.map(function (r) {
      return { hot: r.a > r.b, cells: [r.name, r.where, signed(r.a, 2), signed(r.b, 2), r.bench, r.a > r.b ? "Beats buy and hold" : "Does not", BF[r.name] ? BF[r.name][0] + " against " + BF[r.name][1] : "New test"] };
    })));
    root.appendChild(h("p", { class: "fig-text muted", text: "Sharpe ratios after trading costs. The last column shows the same two numbers on the data to March 2024. Over a few years a Sharpe ratio is known only to within about half a point, so narrow wins and losses are not conclusive either way. Details for each are further down this page and on the trading agents page." }));
  }

  window.Swarm = {
    mount: function (root) {
      var mine = ++token, status = h("p", { class: "muted lab-status", text: "Loading the backtest." });
      root.appendChild(status);
      Promise.all([K.loadScript("data/swarm-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () {
        if (mine !== token || !root.isConnected) return;
        root.removeChild(status); build(root);
      }).catch(function () { status.textContent = "The backtest could not load. Reload the page to try again."; });
    },
    scoreboard: function (root) {
      Promise.all([K.loadScript("data/markets-data.js"), K.loadScript("data/before-data.js"), K.loadScript("data/orchestration-data.js"), K.loadScript("data/deepmom-data.js"), K.loadScript("data/swarm-data.js"), K.loadScript("data/protect-data.js"), K.loadScript("data/paper-data.js"), K.loadScript("data/team-data.js")]).then(function () { if (root.isConnected) scoreboard(root); }).catch(function () {});
    },
    cleanup: function () { token++; if (stopBoard) { stopBoard(); stopBoard = null; } }
  };
})();
