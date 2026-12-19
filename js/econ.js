/*
  Scenario modelling under uncertainty: a market model run as a Monte Carlo
  simulation, in the browser.

  Revenue = market size x adoption share x price, with volume responding to price.
    market size   grows at a mean rate with persistent AR(1) shocks
    adoption      Bass diffusion from a 20% share towards an uncertain ceiling at an uncertain speed
    price         a trend with noise, correlated with the growth shocks (Cholesky)
    volume        responds to price through an elasticity

  Every slider change re-simulates 4,000 five-year futures with the same random
  numbers, so differences between runs come from the assumptions, not the dice.
  "The plan" is the median path under the starting assumptions. All assumptions are illustrative.
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors;
  var N = 4000, T = 20, DT = 0.25, PHI = 0.6, AQUA = "#00a888", PINK = "#e24d8b";
  var DEF = { g: 5, gv: 3, ceil: 35, spd: 0.5, pc: -3, el: 0.8, rho: 0.3 };
  var INPUTS = [
    { id: "g", label: "Market growth, % a year", min: 0, max: 15, step: 0.5, swing: 2, fmt: function (v) { return num(v, 1) + "%"; } },
    { id: "gv", label: "Uncertainty in growth, % points", min: 0, max: 10, step: 0.5, swing: 2, fmt: function (v) { return "\u00b1" + num(v, 1); } },
    { id: "ceil", label: "Adoption ceiling, % of the market", min: 25, max: 70, step: 1, swing: 5, fmt: function (v) { return num(v, 0) + "%"; } },
    { id: "spd", label: "Adoption speed", min: 0.2, max: 1, step: 0.05, swing: 0.15, fmt: function (v) { return num(v, 2); } },
    { id: "pc", label: "Price change, % a year", min: -10, max: 5, step: 0.5, swing: 2, fmt: function (v) { return (v > 0 ? "+" : "") + num(v, 1) + "%"; } },
    { id: "el", label: "Price elasticity of demand", min: 0, max: 2, step: 0.1, swing: 0.4, fmt: function (v) { return num(v, 1); } },
    { id: "rho", label: "Link between growth and price shocks", min: -0.8, max: 0.8, step: 0.1, swing: 0.4, fmt: function (v) { return (v > 0 ? "+" : "") + num(v, 1); } }
  ];

  // fixed random numbers, drawn once: the same futures are replayed under every set of assumptions
  var Z = null;
  function draws() {
    if (Z) return Z;
    var a = 20240229, rnd = function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    function nrm() { return Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(6.283185307 * rnd()); }
    Z = { c: new Float32Array(N), s: new Float32Array(N), e: new Float32Array(N * T), x: new Float32Array(N * T) };
    for (var i = 0; i < N; i++) { Z.c[i] = nrm(); Z.s[i] = nrm(); for (var t = 0; t < T; t++) { Z.e[i * T + t] = nrm(); Z.x[i * T + t] = nrm(); } }
    return Z;
  }

  function simulate(p, n) {
    var z = draws(), out = new Float32Array(n * (T + 1)), drive = { c: [], s: [], g: [], pr: [] };
    var sx = p.gv * Math.sqrt(1 - PHI * PHI), sp = 0.012, r2 = Math.sqrt(1 - p.rho * p.rho);
    for (var i = 0; i < n; i++) {
      var ceil = Math.min(0.95, p.ceil / 100 * Math.exp(0.15 * z.c[i])), q = p.spd * Math.exp(0.25 * z.s[i]);
      var share = 0.20, s0 = share, mkt = 1, lp = 0, x = 0, gs = 0, ps = 0;
      out[i * (T + 1)] = 100;
      for (var t = 0; t < T; t++) {
        var e = z.e[i * T + t], eta = p.rho * e + r2 * z.x[i * T + t];
        x = PHI * x + sx * e;
        mkt *= Math.exp((p.g + x) / 100 * DT);
        share += DT * (0.03 + q * share / ceil) * Math.max(0, ceil - share);
        lp += p.pc / 100 * DT + sp * eta;
        gs += x; ps += eta;
        out[i * (T + 1) + t + 1] = 100 * mkt * (share / s0) * Math.exp(lp * (1 - p.el));
      }
      drive.c.push(z.c[i]); drive.s.push(z.s[i]); drive.g.push(gs); drive.pr.push(ps);
    }
    return { v: out, n: n, drive: drive };
  }
  function column(sim, t) { var a = new Float32Array(sim.n); for (var i = 0; i < sim.n; i++) a[i] = sim.v[i * (T + 1) + t]; return a; }
  function q(sorted, p) { var k = (sorted.length - 1) * p, i = Math.floor(k); return sorted[i] + (sorted[Math.min(i + 1, sorted.length - 1)] - sorted[i]) * (k - i); }
  function median(sim) { return q(Array.prototype.slice.call(column(sim, T)).sort(function (a, b) { return a - b; }), 0.5); }
  function ranks(a) { var idx = a.map(function (v, i) { return i; }).sort(function (i, j) { return a[i] - a[j]; }), r = new Array(a.length); idx.forEach(function (i, k) { r[i] = k; }); return r; }
  function spearman(a, b) {
    var ra = ranks(a), rb = ranks(b), n = a.length, m = (n - 1) / 2, sab = 0, saa = 0, sbb = 0;
    for (var i = 0; i < n; i++) { sab += (ra[i] - m) * (rb[i] - m); saa += (ra[i] - m) * (ra[i] - m); sbb += (rb[i] - m) * (rb[i] - m); }
    return sab / Math.sqrt(saa * sbb);
  }

  function build(root) {
    var p = {}, k; for (k in DEF) p[k] = DEF[k];
    var planSim = simulate(DEF, N), planPath = [];
    for (var tp = 0; tp <= T; tp++) planPath.push(q(Array.prototype.slice.call(column(planSim, tp)).sort(function (a, b) { return a - b; }), 0.5));
    var plan = planPath[T];
    var sliders = INPUTS.map(function (inp) {
      var s = UI.slider("ec-" + inp.id, inp.label, inp.min, inp.max, inp.step, p[inp.id], inp.fmt);
      s.input.addEventListener("input", function () { p[inp.id] = +s.input.value; s.set(p[inp.id]); draw(); });
      return s;
    });
    var reset = h("button", { class: "mini-btn ghost", type: "button", text: "Reset to the plan's assumptions" });
    reset.addEventListener("click", function () { INPUTS.forEach(function (inp, i) { p[inp.id] = DEF[inp.id]; sliders[i].input.value = DEF[inp.id]; sliders[i].set(DEF[inp.id]); }); draw(); });
    root.appendChild(h("div", { class: "ctrls econ-ctrls" }, sliders.map(function (s) { return s.wrap; })));
    root.appendChild(h("div", { class: "rag-row" }, [reset]));
    var tiles = h("div", { class: "stats" }); root.appendChild(tiles);
    function cell(grid, title, hgt) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); grid.appendChild(c); return b; }
    var one = h("div", { class: "plot-grid one" }); root.appendChild(one);
    var bFan = cell(one, "Revenue index over five years: prediction intervals from 4,000 simulated futures", 400);
    var g2 = h("div", { class: "plot-grid" }); root.appendChild(g2);
    var bHist = cell(g2, "Where year 5 lands", 320), bTor = cell(g2, "Which assumption moves the answer most", 320);
    var g3 = h("div", { class: "plot-grid" }); root.appendChild(g3);
    var bDrv = cell(g3, "Where the uncertainty comes from", 300), bProb = cell(g3, "Chance of beating the plan, year by year", 300);
    var note = h("p", { class: "fig-text" }); root.appendChild(note);
    var X = []; for (var t = 0; t <= T; t++) X.push(t * DT);

    function draw() {
      var sim = simulate(p, N), Q = [[], [], [], [], []], beat = [];
      for (var t2 = 0; t2 <= T; t2++) {
        var col = Array.prototype.slice.call(column(sim, t2)).sort(function (a, b) { return a - b; });
        [0.05, 0.25, 0.5, 0.75, 0.95].forEach(function (pp, j) { Q[j].push(q(col, pp)); });
        beat.push(t2 === 0 ? null : 100 * col.filter(function (v) { return v > planPath[t2]; }).length / sim.n);
      }
      var fin = Array.prototype.slice.call(column(sim, T)), sorted = fin.slice().sort(function (a, b) { return a - b; });
      var pBeat = fin.filter(function (v) { return v > plan; }).length / sim.n, pFall = fin.filter(function (v) { return v < 100; }).length / sim.n;

      var traces = [
        { x: X, y: Q[4], mode: "lines", line: { width: 0 }, hoverinfo: "skip", showlegend: false },
        { x: X, y: Q[0], mode: "lines", line: { width: 0 }, fill: "tonexty", fillcolor: "rgba(189,147,60,0.16)", name: "90% of futures", hoverinfo: "skip" },
        { x: X, y: Q[3], mode: "lines", line: { width: 0 }, hoverinfo: "skip", showlegend: false },
        { x: X, y: Q[1], mode: "lines", line: { width: 0 }, fill: "tonexty", fillcolor: "rgba(189,147,60,0.30)", name: "Middle 50%", hoverinfo: "skip" }
      ];
      for (var s = 0; s < 24; s++) traces.push({ x: X, y: Array.prototype.slice.call(sim.v.subarray(s * (T + 1), (s + 1) * (T + 1))), mode: "lines", line: { color: "rgba(228,232,255,0.16)", width: 1 }, name: "Single simulated futures", hoverinfo: "skip" });
      traces.push({ x: X, y: planPath, mode: "lines", line: { color: C.BLUE, width: 2, dash: "dash" }, name: "The plan", hovertemplate: "%{y:.0f}<extra>Plan</extra>" });
      traces.push({ x: X, y: Q[2], mode: "lines", line: { color: C.GOLD_HI, width: 3 }, name: "Median", customdata: X.map(function (v, i) { return [Q[0][i], Q[4][i], Q[1][i], Q[3][i]]; }),
        hovertemplate: "Median %{y:.0f}<br>50% range %{customdata[2]:.0f} to %{customdata[3]:.0f}<br>90% range %{customdata[0]:.0f} to %{customdata[1]:.0f}<extra></extra>" });
      K.plot(bFan, traces, { hovermode: "x", xaxis: K.axis({ title: { text: "Years from now" }, dtick: 1 }), yaxis: K.axis({ title: { text: "Revenue index, now = 100" } }), margin: { r: 24 } });

      K.plot(bHist, [{ type: "histogram", x: fin, nbinsx: 60, marker: { color: C.GOLD, line: { color: "#0a0e1d", width: 1 } }, name: "Simulated futures", hovertemplate: "%{x}: %{y} futures<extra></extra>" }], {
        hovermode: "closest", showlegend: false, bargap: 0.04, xaxis: K.axis({ title: { text: "Revenue index in year 5" }, range: [q(sorted, 0.002), q(sorted, 0.995)] }), yaxis: K.axis({ title: { text: "Futures" } }),
        shapes: [{ type: "line", x0: plan, x1: plan, yref: "paper", y0: 0, y1: 1, line: { color: C.BLUE, width: 2, dash: "dash" } }, { type: "line", x0: 100, x1: 100, yref: "paper", y0: 0, y1: 1, line: { color: C.HAZE, width: 1 } }],
        annotations: [{ x: plan, y: 1, yref: "paper", yanchor: "bottom", showarrow: false, text: "Plan " + num(plan, 0), font: { color: C.BLUE, size: 12 } }, { x: 100, y: 0.9, yref: "paper", xanchor: "right", xshift: -4, showarrow: false, text: "today", font: { color: C.HAZE, size: 11 } }], margin: { t: 26 } });

      var base = median(simulate(p, 1500));
      var tor = INPUTS.map(function (inp) {
        var lo = {}, hi = {}, k2; for (k2 in p) { lo[k2] = p[k2]; hi[k2] = p[k2]; }
        lo[inp.id] = Math.max(inp.min, p[inp.id] - inp.swing); hi[inp.id] = Math.min(inp.max, p[inp.id] + inp.swing);
        var a = median(simulate(lo, 1500)) - base, b = median(simulate(hi, 1500)) - base;
        return { label: inp.label.split(",")[0], lo: a, hi: b, span: Math.abs(a - b), loTxt: inp.fmt(lo[inp.id]), hiTxt: inp.fmt(hi[inp.id]) };
      }).sort(function (u, v) { return u.span - v.span; });
      K.plot(bTor, [
        { type: "bar", orientation: "h", y: tor.map(function (d) { return d.label; }), x: tor.map(function (d) { return d.lo; }), name: "Assumption lower", marker: { color: PINK }, customdata: tor.map(function (d) { return d.loTxt; }), hovertemplate: "%{y} at %{customdata}: %{x:+.1f} index points<extra></extra>" },
        { type: "bar", orientation: "h", y: tor.map(function (d) { return d.label; }), x: tor.map(function (d) { return d.hi; }), name: "Assumption higher", marker: { color: AQUA }, customdata: tor.map(function (d) { return d.hiTxt; }), hovertemplate: "%{y} at %{customdata}: %{x:+.1f} index points<extra></extra>" }
      ], { barmode: "overlay", hovermode: "closest", xaxis: K.axis({ title: { text: "Change in median year-5 index" }, zeroline: true, zerolinecolor: C.HAZE }), yaxis: K.axis({ gridcolor: "rgba(0,0,0,0)" }), margin: { l: 200, r: 16 } });

      var dr = [["Adoption ceiling", sim.drive.c], ["Adoption speed", sim.drive.s], ["Growth shocks", sim.drive.g], ["Price shocks", sim.drive.pr]].map(function (d) { var r = spearman(d[1], fin); return { label: d[0], r: r, share: r * r }; });
      var tot = dr.reduce(function (s2, d) { return s2 + d.share; }, 0);
      dr.sort(function (u, v) { return u.share - v.share; });
      K.plot(bDrv, [{ type: "bar", orientation: "h", y: dr.map(function (d) { return d.label; }), x: dr.map(function (d) { return 100 * d.share / tot; }), marker: { color: C.BLUE }, width: 0.55,
        text: dr.map(function (d) { return num(100 * d.share / tot, 0) + "%"; }), textposition: "outside", textfont: { color: C.ICE, size: 12 }, cliponaxis: false, customdata: dr.map(function (d) { return d.r; }),
        hovertemplate: "%{y}: rank correlation with the outcome %{customdata:+.2f}<extra></extra>" }],
        { hovermode: "closest", showlegend: false, xaxis: K.axis({ title: { text: "Share of the spread explained, %" }, range: [0, 100] }), yaxis: K.axis({ gridcolor: "rgba(0,0,0,0)" }), margin: { l: 130, r: 40, t: 10 } });

      K.plot(bProb, [{ x: X, y: beat, mode: "lines+markers", line: { color: C.GOLD_HI, width: 2.5 }, marker: { size: 5 }, name: "Chance of being ahead of plan", hovertemplate: "Year %{x}: %{y:.0f}%<extra></extra>" }],
        { showlegend: false, hovermode: "closest", xaxis: K.axis({ title: { text: "Years from now" }, dtick: 1 }), yaxis: K.axis({ range: [0, 100], ticksuffix: "%" }),
          shapes: [{ type: "line", xref: "paper", x0: 0, x1: 1, y0: 50, y1: 50, line: { color: C.HAZE, width: 1, dash: "dash" } }], margin: { t: 10 } });

      tiles.textContent = "";
      tiles.appendChild(K.stat("Median in year 5", num(q(sorted, 0.5), 0), "index, now = 100"));
      tiles.appendChild(K.stat("90% prediction interval", num(q(sorted, 0.05), 0) + " to " + num(q(sorted, 0.95), 0), "5th to 95th percentile"));
      tiles.appendChild(K.stat("Chance of beating the plan", num(100 * pBeat, 0) + "%", "plan is " + num(plan, 0)));
      tiles.appendChild(K.stat("Chance revenue shrinks", num(100 * pFall, 0) + "%", "year 5 below today"));
      var top = tor[tor.length - 1], lead = dr[dr.length - 1];
      note.textContent = "Under these assumptions the median future reaches " + num(q(sorted, 0.5), 0) + ", but nine futures in ten fall anywhere from " + num(q(sorted, 0.05), 0) + " to " + num(q(sorted, 0.95), 0) +
        ". The assumption with the most leverage on the central case is " + top.label.toLowerCase() + ". The spread itself comes mostly from " + lead.label.toLowerCase() + " (" + num(100 * lead.share / tot, 0) +
        "%), which is where better evidence would narrow the range fastest. Click a legend entry to hide it, drag to zoom, double-click to reset.";
    }
    draw();
    K.enhance(root);
  }

  window.Econ = {
    mount: function (root) {
      var status = h("p", { class: "muted lab-status", text: "Loading the model." });
      root.appendChild(status);
      K.loadScript(K.PLOTLY_URL).then(function () { if (!root.isConnected) return; root.removeChild(status); build(root); })
        .catch(function () { status.textContent = "The charts could not load. They need an internet connection to fetch the Plotly library. Reload the page to try again."; });
    }
  };
})();
