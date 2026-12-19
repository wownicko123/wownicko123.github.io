/*
  Monitoring demo on the Operations page.

  Takes the LSTM from the deployment project (trained on data to December
  1989, never retrained) and reruns it in the browser for every month from
  1990 to 2003. Two monitors are then applied, as they would be in production:
    output  is the forecast error still inside its normal range?
    input   does recent data still look like the data it was trained on?
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors, token = 0;

  function build(root) {
    var L = window.LAB, D = L.dates, I = L.index, m = L.deploy, sp = L.split, H = L.h;
    function g(i) { return 100 * Math.log(I[i] / I[i - 1]); }

    // --- rerun the model for every month
    var dates = [], err = [];
    for (var o = sp.val_end; o <= sp.test_end - H; o++) {
      var fc = window.TinyLSTM.levels(m, I.slice(0, o + 1)), se = 0;
      for (var k = 0; k < H; k++) { var e = 100 * Math.log(fc[k] / I[o + 1 + k]); se += e * e; }
      dates.push(D[o]); err.push(Math.sqrt(se / H));
    }
    // output monitor: 12-month average error against a limit set from the first three years live
    var REF = 36, W = 12, ref = err.slice(0, REF), mu = 0, sdv = 0;
    ref.forEach(function (v) { mu += v / REF; });
    ref.forEach(function (v) { sdv += (v - mu) * (v - mu) / (REF - 1); });
    var limit = mu + 3 * Math.sqrt(sdv) / Math.sqrt(W), roll = [], alerts = [];
    err.forEach(function (v, i) {
      if (i < W - 1) { roll.push(null); return; }
      var s = 0; for (var j = i - W + 1; j <= i; j++) s += err[j];
      roll.push(s / W);
      if (i >= REF && s / W > limit) alerts.push(i);
    });

    // input monitor: population stability index of recent growth against the training distribution
    // reference: the last ten years the model was trained on, the usual choice for a drift baseline
    var train = []; for (var t = sp.val_end - 119; t <= sp.val_end; t++) train.push(g(t));
    var sorted = train.slice().sort(function (a, b) { return a - b; }), BINS = 5, edges = [];
    for (var b = 1; b < BINS; b++) edges.push(sorted[Math.floor((sorted.length * b) / BINS)]);
    function share(xs) {
      var c = []; for (var i = 0; i < BINS; i++) c.push(0);
      xs.forEach(function (v) { var k2 = 0; while (k2 < BINS - 1 && v > edges[k2]) k2++; c[k2]++; });
      return c.map(function (n) { return Math.max(n / xs.length, 0.005); });
    }
    var base = share(train), WIN = 60, psi = [], breaches = 0;
    for (var o2 = sp.val_end; o2 <= sp.test_end - H; o2++) {
      var recent = []; for (var j2 = o2 - WIN + 1; j2 <= o2; j2++) recent.push(g(j2));
      var q = share(recent), v2 = 0;
      for (var i2 = 0; i2 < BINS; i2++) v2 += (q[i2] - base[i2]) * Math.log(q[i2] / base[i2]);
      psi.push(v2);
      if (v2 > 0.25) breaches++;
    }
    var rec = (L.recessions || []).map(function (r) { return { type: "rect", xref: "x", yref: "paper", x0: r[0], x1: r[1], y0: 0, y1: 1, fillcolor: "rgba(228,232,255,0.07)", line: { width: 0 }, layer: "below" }; });

    root.appendChild(h("div", { class: "stats" }, [
      K.stat("Forecasts rerun", num(err.length), "one a month, in your browser"),
      K.stat("Error alerts", num(alerts.length) + " months", alerts.length ? "first in " + K.monthName(dates[alerts[0]]) : "none raised"),
      K.stat("Input drift breaches", num(breaches) + " months", "stability index above 0.25"),
      K.stat("Retrains performed", "0", "the model was left alone")
    ]));

    var g1 = h("div", { class: "plot-grid" });
    root.appendChild(g1);
    var cA = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: "Output monitor: is the error still normal?" })]), pA = h("div", { class: "plot" }); pA.style.height = "300px"; cA.appendChild(pA);
    cA.appendChild(h("p", { class: "plot-cap", text: "Blue is each forecast's error over the following 12 months. Gold is its 12-month average. The dashed limit is three standard errors above the average of the first three years in service. Shaded spans are recessions." }));
    var cB = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: "Input monitor: has the data changed?" })]), pB = h("div", { class: "plot" }); pB.style.height = "300px"; cB.appendChild(pB);
    cB.appendChild(h("p", { class: "plot-cap", text: "Population stability index of the last 60 months of growth against the last ten years of training data (1980 to 1989), in five bands. Below 0.1 is usually read as stable and above 0.25 as a shift worth acting on. Both are rules of thumb." }));
    g1.appendChild(cA); g1.appendChild(cB);

    K.plot(pA, [
      { x: dates, y: err, mode: "lines", name: "Error", line: { color: C.BLUE, width: 1.5 }, hovertemplate: "%{y:.2f}%" },
      { x: dates, y: roll, mode: "lines", name: "12-month average", line: { color: C.GOLD, width: 2.5 }, hovertemplate: "%{y:.2f}%" },
      { x: alerts.map(function (i) { return dates[i]; }), y: alerts.map(function (i) { return roll[i]; }), mode: "markers", name: "Alert", marker: { color: "#eb6263", size: 7, line: { color: "#0a0e1d", width: 1.5 } }, hovertemplate: "Alert<extra></extra>" }
    ], { yaxis: K.axis({ title: { text: "RMSE, %" }, rangemode: "tozero" }), margin: { l: 46, r: 12, t: 22, b: 32 },
      shapes: rec.concat([{ type: "line", xref: "paper", x0: 0, x1: 1, y0: limit, y1: limit, line: { color: C.HAZE, width: 1.5, dash: "dash" } }]),
      annotations: [{ xref: "paper", x: 0, y: limit, xanchor: "left", yanchor: "bottom", showarrow: false, text: "Alert limit " + num(limit, 2), font: { color: C.HAZE, size: 12 } }] });
    K.plot(pB, [{ x: dates, y: psi, mode: "lines", name: "Stability index", line: { color: C.BLUE, width: 2 }, hovertemplate: "%{y:.2f}" }],
      { yaxis: K.axis({ rangemode: "tozero" }), margin: { l: 40, r: 12, t: 22, b: 32 },
        shapes: rec.concat([0.1, 0.25].map(function (v) { return { type: "line", xref: "paper", x0: 0, x1: 1, y0: v, y1: v, line: { color: C.HAZE, width: 1.5, dash: "dash" } }; })),
        annotations: [{ xref: "paper", x: 1, y: 0.1, xanchor: "right", yanchor: "bottom", showarrow: false, text: "Watch 0.1", font: { color: C.HAZE, size: 12 } }, { xref: "paper", x: 1, y: 0.25, xanchor: "right", yanchor: "bottom", showarrow: false, text: "Act 0.25", font: { color: C.HAZE, size: 12 } }] });
    root.appendChild(UI.legend([{ label: "Each forecast's error", color: C.BLUE }, { label: "12-month average", color: C.GOLD }, { label: "Alert", color: "#eb6263", box: true }, { label: "Limit or threshold", color: C.HAZE }]));

    K.enhance(root);
    var first = psi.findIndex(function (v) { return v > 0.25; }), live = [];
    for (var t3 = sp.val_end + 1; t3 <= sp.test_end; t3++) live.push(g(t3));
    function sdOf(a) { var mm = 0, ss = 0; a.forEach(function (v) { mm += v / a.length; }); a.forEach(function (v) { ss += (v - mm) * (v - mm) / (a.length - 1); }); return Math.sqrt(ss); }
    K.findings(root, "What the monitors caught", [
      alerts.length ? "The error monitor raised an alert in " + num(alerts.length) + " of " + num(err.length - REF) + " monitored months, the first in " + K.monthName(dates[alerts[0]]) + "." : "The error monitor raised no alert in " + num(err.length - REF) + " monitored months.",
      breaches ? "The input monitor crossed 0.25 in " + num(breaches) + " months, the first in " + K.monthName(dates[first]) + ". Monthly growth had a standard deviation of " + num(sdOf(train), 2) + "% in the reference decade and " + num(sdOf(live), 2) + "% from 1990 on, so the model was working on a " + (sdOf(live) < sdOf(train) ? "calmer" : "rougher") + " series than the one it was checked against." : "The input monitor never crossed 0.25.",
      "The two monitors answer different questions. Inputs can drift while accuracy holds, and accuracy can fail while inputs look normal. A production system needs both, and an owner who decides what each alert triggers."
    ]);
  }

  window.Ops = {
    mount: function (root) {
      var mine = ++token, status = h("p", { class: "muted lab-status", text: "Rerunning the model." });
      root.appendChild(status);
      Promise.all([K.loadScript("data/lab-data.js"), K.loadScript("js/tiny-lstm.js"), K.loadScript(K.PLOTLY_URL)]).then(function () {
        if (mine !== token || !root.isConnected) return;
        root.removeChild(status);
        build(root);
      }).catch(function () { status.textContent = "The monitoring demo could not load. It needs an internet connection to fetch the Plotly library. Reload the page to try again."; });
    },
    cleanup: function () { token++; }
  };
})();
