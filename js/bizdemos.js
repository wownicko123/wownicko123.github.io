/*
  Two interactive demos for the forecasting and pricing projects. Both use
  synthetic data, generated in the browser, and real estimation on that data.

  Biz.forecast   Holt-Winters fitted by search at every forecast date, with
                 prediction intervals taken from the model's own past errors
                 (rolling-origin backtest, a conformal-style interval). Click the
                 history to forecast from any month and see what then happened.
  Biz.pricing    Price elasticity estimated from noisy sales data by log-log
                 regression, with a bootstrap for the uncertainty, carried through
                 to a profit curve and a recommended price. Click the curve to
                 test a price of your own.
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors;
  var AQUA = "#00a888", PINK = "#e24d8b";
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(r) { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.283185307 * r()); }
  function quant(a, p) { var s = a.slice().sort(function (x, y) { return x - y; }), k = (s.length - 1) * p, i = Math.floor(k); return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (k - i); }
  function cell(grid, title, hgt) { var t = h("h3", { class: "plot-title", text: title }), c = h("div", { class: "viz" }, [t]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); grid.appendChild(c); b._title = t; return b; }
  function withPlotly(root, fn) {
    var status = h("p", { class: "muted lab-status", text: "Loading the model." }); root.appendChild(status);
    K.loadScript(K.PLOTLY_URL).then(function () { if (!root.isConnected) return; root.removeChild(status); fn(root); K.enhance(root); })
      .catch(function () { status.textContent = "The charts could not load. They need an internet connection to fetch the Plotly library. Reload the page to try again."; });
  }

  /* ---------------- forecasting ---------------- */
  var M = 12, MAXH = 18, FIRST = 48;
  function holt(y, n, a, b, g, steps) {
    var l = 0, l2 = 0, i, sse = 0, s = [];
    for (i = 0; i < M; i++) { l += y[i] / M; l2 += y[i + M] / M; }
    var tr = (l2 - l) / M;
    for (i = 0; i < M; i++) s.push(y[i] - l);
    for (i = M; i < n; i++) {
      var e = y[i] - (l + tr + s[i - M]), ln = a * (y[i] - s[i - M]) + (1 - a) * (l + tr);
      tr = b * (ln - l) + (1 - b) * tr; s.push(g * (y[i] - ln) + (1 - g) * s[i - M]); l = ln; sse += e * e;
    }
    if (!steps) return sse;
    var out = []; for (i = 1; i <= steps; i++) out.push(l + i * tr + s[n - M + ((i - 1) % M)]);
    return out;
  }
  function fitHolt(y, n) {
    var best = null, A = [0.1, 0.3, 0.5, 0.7, 0.9], B = [0.01, 0.05, 0.1, 0.2], G = [0.05, 0.1, 0.2, 0.4];
    A.forEach(function (a) { B.forEach(function (b) { G.forEach(function (g) { var e = holt(y, n, a, b, g); if (!best || e < best.e) best = { a: a, b: b, g: g, e: e }; }); }); });
    return best;
  }
  function forecastDemo(root) {
    var seed = 5, y, dates, n = 108, F, FN, PAR, origin = 84, level = 80, horizon = 12;
    function make() {
      var r = rng(seed), noise = 0, slope = 0.35 + r() * 0.5, amp = 5 + r() * 6, ph = r() * 6.28, sig = 1.6 + r() * 1.4, brk = 50 + Math.floor(r() * 30), jump = (r() < 0.5 ? -1 : 1) * (4 + r() * 6);
      y = []; dates = [];
      for (var t = 0; t < n; t++) {
        noise = 0.5 * noise + gauss(r) * sig;
        y.push(100 + slope * t + amp * Math.sin(6.283 * t / 12 + ph) + 0.4 * amp * Math.sin(6.283 * t / 6) + (t >= brk ? jump : 0) + noise);
        dates.push((2017 + Math.floor(t / 12)) + "-" + ("0" + (t % 12 + 1)).slice(-2) + "-01");
      }
      F = {}; FN = {}; PAR = {};
      for (var o = 36; o < n; o++) { var p = fitHolt(y, o + 1); PAR[o] = p; F[o] = holt(y, o + 1, p.a, p.b, p.g, MAXH); FN[o] = []; for (var k = 1; k <= MAXH; k++) FN[o].push(y[o + 1 - M + ((k - 1) % M)]); }
    }
    function width(o, k, lvl, src) {            // half-width at horizon k, from errors already observed at date o
      var e = []; for (var q = 36; q + k <= o; q++) e.push(Math.abs(y[q + k] - src[q][k - 1]));
      if (e.length >= 8) return quant(e, lvl / 100);
      return k > 1 ? width(o, k - 1, lvl, src) * Math.sqrt(k / (k - 1)) : null;
    }
    make();
    var oSl = UI.slider("bf-o", "Forecast made in", FIRST, n - 1, 1, origin, function (v) { return K.monthName(dates[v]); });
    var lSl = UI.slider("bf-l", "Interval level", 50, 95, 5, level, function (v) { return v + "%"; });
    var hSl = UI.slider("bf-h", "Horizon", 3, MAXH, 1, horizon, function (v) { return v + " months"; });
    var again = h("button", { class: "mini-btn ghost", type: "button", text: "Generate a new series" }), play = h("button", { class: "mini-btn", type: "button", text: "Play through time" }), timer = null;
    root.appendChild(h("div", { class: "ctrls econ-ctrls" }, [oSl.wrap, lSl.wrap, hSl.wrap]));
    root.appendChild(h("div", { class: "rag-row" }, [play, again]));
    var tiles = h("div", { class: "stats" }); root.appendChild(tiles);
    var one = h("div", { class: "plot-grid one" }); root.appendChild(one);
    var bMain = cell(one, "Click any month on the line to forecast from there", 400);
    var g2 = h("div", { class: "plot-grid" }); root.appendChild(g2);
    var bCal = cell(g2, "Do the intervals hold? Share of outcomes inside, by horizon", 300), bErr = cell(g2, "Average error by horizon, against a seasonal naive forecast", 300);
    var note = h("p", { class: "fig-text" }); root.appendChild(note);
    bMain._noPin = true;

    function draw() {
      var o = origin, f = F[o].slice(0, horizon), xs = [], lo = [], hi = [], lo5 = [], hi5 = [], k;
      for (k = 1; k <= horizon; k++) {
        var t = o + k; xs.push(t < n ? dates[t] : (2017 + Math.floor(t / 12)) + "-" + ("0" + (t % 12 + 1)).slice(-2) + "-01");
        var w = width(o, k, level, F), w5 = width(o, k, 50, F); lo.push(f[k - 1] - w); hi.push(f[k - 1] + w); lo5.push(f[k - 1] - w5); hi5.push(f[k - 1] + w5);
      }
      var future = dates.slice(o, Math.min(n, o + horizon + 1)), inside = 0, seenN = 0;
      for (k = 1; k <= horizon && o + k < n; k++) { seenN++; if (y[o + k] >= lo[k - 1] && y[o + k] <= hi[k - 1]) inside++; }
      K.plot(bMain, [
        { x: xs, y: hi, mode: "lines", line: { width: 0 }, hoverinfo: "skip", showlegend: false },
        { x: xs, y: lo, mode: "lines", line: { width: 0 }, fill: "tonexty", fillcolor: "rgba(189,147,60,0.16)", name: level + "% interval", hoverinfo: "skip" },
        { x: xs, y: hi5, mode: "lines", line: { width: 0 }, hoverinfo: "skip", showlegend: false },
        { x: xs, y: lo5, mode: "lines", line: { width: 0 }, fill: "tonexty", fillcolor: "rgba(189,147,60,0.30)", name: "50% interval", hoverinfo: "skip" },
        { x: dates.slice(0, o + 1), y: y.slice(0, o + 1), mode: "lines+markers", marker: { size: 4 }, line: { color: C.BLUE, width: 2 }, name: "Known at the time", hovertemplate: "%{y:.1f}<extra>click to forecast from here</extra>" },
        { x: future, y: y.slice(o, o + horizon + 1), mode: "lines", line: { color: C.BLUE, width: 2, dash: "dot" }, name: "What happened next", hovertemplate: "%{y:.1f}<extra>What happened</extra>" },
        { x: [dates[o]].concat(xs), y: [y[o]].concat(f), mode: "lines", line: { color: C.GOLD_HI, width: 3 }, name: "Forecast", customdata: [[y[o], y[o]]].concat(lo.map(function (v, i) { return [v, hi[i]]; })), hovertemplate: "Forecast %{y:.1f}<br>" + level + "% interval %{customdata[0]:.1f} to %{customdata[1]:.1f}<extra></extra>" }
      ], { hovermode: "closest", uirevision: "f" + seed, yaxis: K.axis({ title: { text: "Monthly value" } }), margin: { r: 20 },
        shapes: [{ type: "line", x0: dates[o], x1: dates[o], yref: "paper", y0: 0, y1: 1, line: { color: C.HAZE, width: 1, dash: "dash" } }] });

      var hs = [], cov = [], maeH = [], maeN = [];
      for (k = 1; k <= 12; k++) {
        var hit = 0, tot = 0, e1 = 0, e2 = 0;
        for (var q = FIRST; q + k < n; q++) { var ww = width(q, k, level, F); if (ww == null) continue; tot++; if (Math.abs(y[q + k] - F[q][k - 1]) <= ww) hit++; e1 += Math.abs(y[q + k] - F[q][k - 1]); e2 += Math.abs(y[q + k] - FN[q][k - 1]); }
        hs.push(k); cov.push(100 * hit / tot); maeH.push(e1 / tot); maeN.push(e2 / tot);
      }
      var avgCov = cov.reduce(function (s, v) { return s + v; }, 0) / cov.length;
      K.plot(bCal, [{ type: "bar", x: hs, y: cov, marker: { color: cov.map(function (v) { return Math.abs(v - level) <= 8 ? AQUA : PINK; }) }, width: 0.6, hovertemplate: "%{x} months ahead: %{y:.0f}% inside<extra></extra>" }],
        { hovermode: "closest", showlegend: false, xaxis: K.axis({ title: { text: "Months ahead" }, dtick: 1 }), yaxis: K.axis({ range: [0, 100], ticksuffix: "%" }),
          shapes: [{ type: "line", xref: "paper", x0: 0, x1: 1, y0: level, y1: level, line: { color: C.GOLD_HI, width: 2, dash: "dash" } }],
          annotations: [{ xref: "paper", x: 1, y: level, xanchor: "right", yanchor: "bottom", showarrow: false, text: "target " + level + "%", font: { color: C.GOLD_HI, size: 11 } }], margin: { t: 14 } });
      K.plot(bErr, [
        { x: hs, y: maeN, mode: "lines+markers", name: "Seasonal naive (same month last year)", line: { color: C.MUTE, width: 2 }, hovertemplate: "%{y:.2f}<extra>Seasonal naive</extra>" },
        { x: hs, y: maeH, mode: "lines+markers", name: "Holt-Winters", line: { color: C.GOLD_HI, width: 2.5 }, hovertemplate: "%{y:.2f}<extra>Holt-Winters</extra>" }
      ], { xaxis: K.axis({ title: { text: "Months ahead" }, dtick: 1 }), yaxis: K.axis({ title: { text: "Mean absolute error" }, rangemode: "tozero" }) });
      var skill = (1 - maeH.reduce(function (s, v) { return s + v; }, 0) / maeN.reduce(function (s, v) { return s + v; }, 0)) * 100, p = PAR[o];
      tiles.textContent = "";
      tiles.appendChild(K.stat("Forecast, " + horizon + " months on", num(f[horizon - 1], 1), level + "% interval " + num(lo[horizon - 1], 1) + " to " + num(hi[horizon - 1], 1)));
      tiles.appendChild(K.stat("What happened", seenN ? inside + " of " + seenN + " months" : "not yet known", seenN ? "landed inside the " + level + "% interval" : "this forecast runs past the data"));
      tiles.appendChild(K.stat("Intervals hold", num(avgCov, 0) + "%", "of the time across all dates, target " + level + "%"));
      tiles.appendChild(K.stat("Against seasonal naive", (skill >= 0 ? "" : "+") + num(-skill, 0) + "% error", skill >= 0 ? "lower is better: the model wins" : "the simple method wins on this series"));
      note.textContent = "From " + K.monthName(dates[o]) + " the model was refitted on everything before it (smoothing: level " + p.a + ", trend " + p.b + ", season " + p.g + "). The interval is not a formula: it is the spread of this model's own past errors at each horizon, as they were known on that date, which is why it starts wide and tightens as evidence builds. " +
        "Green bars are horizons where the interval held about as often as it promised. This series has a sudden shift in level part-way through, and forecasts made just before it are the ones that miss.";
    }
    function setOrigin(v) { origin = Math.max(FIRST, Math.min(n - 1, v)); oSl.input.value = origin; oSl.set(origin); draw(); }
    oSl.input.addEventListener("input", function () { setOrigin(+oSl.input.value); });
    lSl.input.addEventListener("input", function () { level = +lSl.input.value; lSl.set(level); draw(); });
    hSl.input.addEventListener("input", function () { horizon = +hSl.input.value; hSl.set(horizon); draw(); });
    again.addEventListener("click", function () { seed += 3; make(); draw(); });
    play.addEventListener("click", function () {
      if (timer) { clearInterval(timer); timer = null; play.textContent = "Play through time"; return; }
      play.textContent = "Pause"; if (origin >= n - 2) origin = FIRST;
      timer = setInterval(function () { if (!bMain.isConnected) { clearInterval(timer); timer = null; return; } if (origin >= n - 1) { clearInterval(timer); timer = null; play.textContent = "Play through time"; return; } setOrigin(origin + 1); }, 420);
      K.addTimer(timer);
    });
    draw();
    bMain.on("plotly_click", function (ev) { var pt = ev.points && ev.points[0]; if (!pt) return; var i = dates.indexOf(pt.x); if (i >= 0) setOrigin(i); });
  }

  /* ---------------- pricing ---------------- */
  function pricingDemo(root) {
    var seed = 9, COST = 6, P0 = 10, Q0 = 1000, trueEl = 2.4, noise = 0.18, mine = 9, cur = 9, obs, fit, boot;
    function make() {
      var r = rng(seed); obs = [];
      for (var i = 0; i < 60; i++) { var p = 7.5 + r() * 6.5; obs.push([p, Q0 * Math.pow(p / P0, -trueEl) * Math.exp(noise * gauss(r))]); }
      function ols(rows) {
        var n = rows.length, sx = 0, sy = 0, sxx = 0, sxy = 0;
        rows.forEach(function (d) { var x = Math.log(d[0]), yv = Math.log(d[1]); sx += x; sy += yv; sxx += x * x; sxy += x * yv; });
        var b = (n * sxy - sx * sy) / (n * sxx - sx * sx); return { el: -b, a: (sy - b * sx) / n };
      }
      fit = ols(obs); boot = [];
      for (var k = 0; k < 600; k++) { var s = []; for (var j = 0; j < obs.length; j++) s.push(obs[Math.floor(r() * obs.length)]); boot.push(ols(s)); }
    }
    function units(m, p) { return Math.exp(m.a) * Math.pow(p, -m.el); }
    function profit(m, p) { return (p - COST) * units(m, p); }
    function best(m) { return m.el > 1.05 ? Math.min(20, COST * m.el / (m.el - 1)) : 20; }
    make();
    var sE = UI.slider("pr-e", "True price sensitivity (hidden from the model)", 1.4, 4, 0.1, trueEl, function (v) { return num(v, 1); });
    var sN = UI.slider("pr-n", "Noise in the sales data", 0.05, 0.5, 0.01, noise, function (v) { return num(100 * v, 0) + "%"; });
    var sP = UI.slider("pr-p", "Your price", 6.5, 20, 0.1, mine, function (v) { return num(v, 2); });
    var again = h("button", { class: "mini-btn ghost", type: "button", text: "Draw new sales data" });
    root.appendChild(h("div", { class: "ctrls econ-ctrls" }, [sE.wrap, sN.wrap, sP.wrap]));
    root.appendChild(h("div", { class: "rag-row" }, [again]));
    var tiles = h("div", { class: "stats" }); root.appendChild(tiles);
    var g1 = h("div", { class: "plot-grid" }); root.appendChild(g1);
    var bFit = cell(g1, "Step 1: estimate price sensitivity from 60 weeks of sales", 340), bProf = cell(g1, "Step 2: profit at each price. Click the curve to set your price", 340);
    var g2 = h("div", { class: "plot-grid" }); root.appendChild(g2);
    var bOpt = cell(g2, "Step 3: where the best price might be", 300), bRisk = cell(g2, "Step 4: what your price is likely to earn", 300);
    var note = h("p", { class: "fig-text" }); root.appendChild(note);
    bProf._noPin = true;

    function draw() {
      var ps = [], k; for (k = 0; k <= 135; k++) ps.push(6.5 + k * 0.1);
      var els = boot.map(function (m) { return m.el; }), eLo = quant(els, 0.05), eHi = quant(els, 0.95);
      var lineX = [7, 14.5], bands = ps.map(function (p) { var v = boot.map(function (m) { return profit(m, p); }); return [quant(v, 0.05), quant(v, 0.5), quant(v, 0.95)]; });
      var fx = []; for (k = 0; k <= 30; k++) fx.push(7 + k * 0.25);
      var fb = fx.map(function (p) { var v = boot.map(function (m) { return units(m, p); }); return [quant(v, 0.05), quant(v, 0.95)]; });
      K.plot(bFit, [
        { x: fx, y: fb.map(function (d) { return d[1]; }), mode: "lines", line: { width: 0 }, hoverinfo: "skip", showlegend: false },
        { x: fx, y: fb.map(function (d) { return d[0]; }), mode: "lines", line: { width: 0 }, fill: "tonexty", fillcolor: "rgba(189,147,60,0.2)", name: "90% band on the fit", hoverinfo: "skip" },
        { x: obs.map(function (d) { return d[0]; }), y: obs.map(function (d) { return d[1]; }), mode: "markers", name: "One week of sales", marker: { color: C.BLUE, size: 7, line: { color: "#0a0e1d", width: 1 } }, hovertemplate: "Price %{x:.2f}, %{y:.0f} units<extra></extra>" },
        { x: fx, y: fx.map(function (p) { return units(fit, p); }), mode: "lines", name: "Fitted demand curve", line: { color: C.GOLD_HI, width: 2.5 }, hovertemplate: "Price %{x:.2f}: %{y:.0f} units expected<extra></extra>" }
      ], { hovermode: "closest", xaxis: K.axis({ type: "log", title: { text: "Price (log scale)" }, tickvals: [7, 8, 10, 12, 14], ticktext: ["7", "8", "10", "12", "14"] }), yaxis: K.axis({ type: "log", title: { text: "Units sold (log scale)" }, dtick: 0.30103, tickformat: ",.0f" }) });

      var pBest = best(fit), bests = boot.map(best);
      K.plot(bProf, [
        { x: ps, y: bands.map(function (d) { return d[2]; }), mode: "lines", line: { width: 0 }, hoverinfo: "skip", showlegend: false },
        { x: ps, y: bands.map(function (d) { return d[0]; }), mode: "lines", line: { width: 0 }, fill: "tonexty", fillcolor: "rgba(125,146,255,0.2)", name: "90% of plausible demand curves", hoverinfo: "skip" },
        { x: ps, y: ps.map(function (p) { return profit(fit, p); }), mode: "lines", name: "Expected gross profit", line: { color: C.BLUE, width: 2.5 }, customdata: bands, hovertemplate: "Price %{x:.2f}: profit %{y:,.0f}<br>90% range %{customdata[0]:,.0f} to %{customdata[2]:,.0f}<extra>click to set your price</extra>" },
        { x: [mine], y: [profit(fit, mine)], mode: "markers", name: "Your price", marker: { color: C.GOLD_HI, size: 14, line: { color: "#0a0e1d", width: 2 } }, hovertemplate: "Your price %{x:.2f}: %{y:,.0f}<extra></extra>" },
        { x: [cur], y: [profit(fit, cur)], mode: "markers", name: "Current price", marker: { color: C.ICE, size: 10, symbol: "diamond", line: { color: "#0a0e1d", width: 1.5 } }, hovertemplate: "Current price %{x:.2f}: %{y:,.0f}<extra></extra>" }
      ], { hovermode: "closest", uirevision: "p", xaxis: K.axis({ title: { text: "Price per unit (cost is " + num(COST, 2) + ")" } }), yaxis: K.axis({ title: { text: "Gross profit per week" }, rangemode: "tozero" }),
        shapes: [{ type: "line", x0: pBest, x1: pBest, yref: "paper", y0: 0, y1: 1, line: { color: C.HAZE, width: 1, dash: "dash" } }],
        annotations: [{ x: pBest, y: 1, yref: "paper", yanchor: "bottom", showarrow: false, text: "best estimate " + num(pBest, 2), font: { color: C.HAZE, size: 11 } }] });

      K.plot(bOpt, [{ type: "histogram", x: bests, xbins: { start: 6.5, end: 20.2, size: 0.25 }, marker: { color: C.GOLD, line: { color: "#0a0e1d", width: 1 } }, hovertemplate: "Best price near %{x:.2f} in %{y} of 600 resamples<extra></extra>" }],
        { hovermode: "closest", showlegend: false, bargap: 0.04, xaxis: K.axis({ title: { text: "Profit-maximising price, across 600 bootstrap resamples" }, range: [Math.max(6.5, quant(bests, 0.01) - 0.8), Math.min(20.2, quant(bests, 0.99) + 0.8)] }), yaxis: K.axis({ title: { text: "Resamples" } }),
          shapes: [{ type: "line", x0: mine, x1: mine, yref: "paper", y0: 0, y1: 1, line: { color: C.GOLD_HI, width: 2.5 } }, { type: "line", x0: cur, x1: cur, yref: "paper", y0: 0, y1: 1, line: { color: C.ICE, width: 1.5, dash: "dot" } }],
          annotations: [{ x: mine, y: 1, yref: "paper", yanchor: "bottom", showarrow: false, text: "yours", font: { color: C.GOLD_HI, size: 11 } }, { x: cur, y: 0.9, yref: "paper", yanchor: "bottom", showarrow: false, text: "current", font: { color: C.ICE, size: 11 } }], margin: { t: 26 } });

      var gain = boot.map(function (m) { return 100 * (profit(m, mine) / profit(m, cur) - 1); }), pWin = gain.filter(function (v) { return v > 0; }).length / gain.length;
      var regret = boot.map(function (m) { return 100 * (1 - profit(m, mine) / profit(m, best(m))); });
      K.plot(bRisk, [{ type: "histogram", x: gain, nbinsx: 50, marker: { color: gain.map(function () { return C.BLUE; }), line: { color: "#0a0e1d", width: 1 } }, hovertemplate: "%{x:.1f}% change in profit: %{y} resamples<extra></extra>" }],
        { hovermode: "closest", showlegend: false, bargap: 0.04, xaxis: K.axis({ title: { text: "Change in profit against the current price, %" }, ticksuffix: "%" }), yaxis: K.axis({ title: { text: "Resamples" } }),
          shapes: [{ type: "line", x0: 0, x1: 0, yref: "paper", y0: 0, y1: 1, line: { color: C.ICE, width: 1.5 } }], margin: { t: 14 } });

      tiles.textContent = "";
      tiles.appendChild(K.stat("Estimated sensitivity", num(fit.el, 2), "90% interval " + num(eLo, 2) + " to " + num(eHi, 2) + ". True value " + num(trueEl, 1)));
      tiles.appendChild(K.stat("Recommended price", num(pBest, 2), "90% interval " + num(quant(bests, 0.05), 2) + " to " + num(quant(bests, 0.95), 2)));
      tiles.appendChild(K.stat("Your price beats the current one", num(100 * pWin, 0) + "%", "of plausible demand curves"));
      tiles.appendChild(K.stat("Profit left on the table", num(quant(regret, 0.5), 1) + "%", "median shortfall against the best price"));
      var wide = quant(bests, 0.95) - quant(bests, 0.05);
      note.textContent = "Sixty noisy weeks put price sensitivity at " + num(fit.el, 2) + ", give or take. That uncertainty matters more than it looks: the price that maximises profit could sit anywhere from " + num(quant(bests, 0.05), 2) + " to " + num(quant(bests, 0.95), 2) +
        ". " + (wide > 3 ? "With a range that wide, the honest recommendation is a direction and a test, not a number. " : "That is narrow enough to act on. ") + "At your price of " + num(mine, 2) + ", profit beats the current price in " + num(100 * pWin, 0) + "% of the plausible cases. " +
        "Raise the noise or the sensitivity and watch how quickly a confident answer stops being one.";
    }
    function setPrice(v) { mine = Math.max(6.5, Math.min(20, Math.round(v * 10) / 10)); sP.input.value = mine; sP.set(mine); draw(); }
    sE.input.addEventListener("input", function () { trueEl = +sE.input.value; sE.set(trueEl); make(); draw(); });
    sN.input.addEventListener("input", function () { noise = +sN.input.value; sN.set(noise); make(); draw(); });
    sP.input.addEventListener("input", function () { setPrice(+sP.input.value); });
    again.addEventListener("click", function () { seed += 5; make(); draw(); });
    draw();
    bProf.on("plotly_click", function (ev) { var pt = ev.points && ev.points[0]; if (pt) setPrice(pt.x); });
  }

  window.Biz = {
    forecast: function (root) { withPlotly(root, forecastDemo); },
    pricing: function (root) { withPlotly(root, pricingDemo); }
  };
})();
