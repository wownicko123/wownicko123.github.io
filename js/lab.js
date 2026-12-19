/*
  Lab project pages: Plotly charts drawn from real model runs.

  The numbers come from data/lab-data.js, which is written by
  lab/experiments.py. Nothing on these pages is typed in by hand.

  Lab.mount(type, container, project)
  Lab.cleanup()
*/
(function () {
  "use strict";

  var PLOTLY_URL = "https://cdnjs.cloudflare.com/ajax/libs/plotly.js/2.35.2/plotly.min.js";
  var UI = window.UI, h = UI.h, num = UI.num;
  var BLUE = "#7d92ff", GOLD = "#bd933c", GOLD_HI = "#d9b25f", ICE = "#e4e8ff", HAZE = "#969fc4", MUTE = "#46507a";
  var GRID = "#171d36", AXIS = "#2f3759";
  var FONT = '"Instrument Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
  var CFG = { displayModeBar: "hover", displaylogo: false, responsive: true, scrollZoom: false, doubleClick: "reset",
    modeBarButtonsToRemove: ["lasso2d", "select2d", "autoScale2d", "toggleSpikelines", "hoverClosestCartesian", "hoverCompareCartesian"],
    toImageButtonOptions: { format: "png", scale: 2 } };
  var NO_LEGEND = { heatmap: 1, contour: 1, histogram2dcontour: 1, surface: 1, histogram2d: 1 };
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // the chart's wrapper is watched, not the chart: a fully clipped element never counts as visible
  var seen = window.IntersectionObserver ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      seen.unobserve(e.target);
      Array.prototype.forEach.call(e.target.querySelectorAll(".plot.reveal"), function (pl) {
        pl.classList.add("in");
        setTimeout(function () { pl.classList.remove("reveal", "in"); }, 1300);
      });
    });
  }, { threshold: 0.12 }) : null;
  var plots = [], timers = [], loads = {}, token = 0;
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function loadScript(src) {
    if (!loads[src]) {
      loads[src] = new Promise(function (ok, fail) {
        var el = document.createElement("script");
        el.src = src; el.onload = ok;
        el.onerror = function () { delete loads[src]; fail(new Error("Could not load " + src)); };
        document.head.appendChild(el);
      });
    }
    return loads[src];
  }

  function merge(a, b) {
    var out = {}, k;
    for (k in a) out[k] = a[k];
    for (k in b || {}) out[k] = (b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && a[k] && typeof a[k] === "object") ? merge(a[k], b[k]) : b[k];
    return out;
  }
  function axis(extra) {
    return merge({ gridcolor: GRID, linecolor: AXIS, zeroline: false, tickfont: { color: HAZE, size: 12 }, title: { font: { color: HAZE, size: 12 }, standoff: 8 }, automargin: true }, extra);
  }
  function layout(extra) {
    return merge({
      paper_bgcolor: "rgba(0,0,0,0)", plot_bgcolor: "rgba(0,0,0,0)",
      font: { family: FONT, size: 12, color: HAZE },
      margin: { l: 52, r: 20, t: 16, b: 44 },
      xaxis: axis(), yaxis: axis(),
      showlegend: false, hovermode: "x unified",
      legend: { orientation: "h", x: 0, xanchor: "left", y: 1.07, yanchor: "bottom", bgcolor: "rgba(0,0,0,0)", font: { color: HAZE, size: 12 }, itemclick: "toggle", itemdoubleclick: "toggleothers", itemsizing: "constant" },
      modebar: { bgcolor: "rgba(0,0,0,0)", color: MUTE, activecolor: GOLD_HI, orientation: "v" },
      hoverlabel: { bgcolor: "#11162c", bordercolor: "rgba(160,175,255,0.3)", font: { family: FONT, color: ICE, size: 12 } }
    }, extra);
  }
  /* Every chart gets the same behaviour.
       legend     click a name to hide a series, double-click to isolate it
       zoom       drag to zoom, double-click to reset; charts that share a timeline zoom together
       range      1-year, 5-year style buttons on long time series
       crosshair  a vertical guide follows the pointer on time series
       pin        click a point to pin its value, click it again to remove it
       readout    under a time series, the start, end and change of each line over the visible window
       reveal     a draw-in the first time the chart is seen */
  var syncing = false;
  function isDate(v) { return typeof v === "string" && /^\d{4}-\d{2}(-\d{2})?/.test(v); }
  function ms(v) { return typeof v === "number" ? v : Date.parse(String(v).replace(" ", "T").slice(0, 19)); }
  function fmtVal(v) { var a = Math.abs(v); return num(v, a >= 1000 ? 0 : a >= 100 ? 1 : 2); }
  function fmtX(x) { return isDate(x) ? monthName(String(x).slice(0, 7)) + (String(x).length > 7 && String(x).slice(8, 10) !== "01" ? " " + (+String(x).slice(8, 10)) : "") : (typeof x === "number" ? fmtVal(x) : String(x)); }
  function peers(box) {
    var scope = box.closest("[data-link]") || box.closest("section") || box.parentNode;       // nearest linking scope: a group, or the whole page
    return plots.filter(function (p) { return p !== box && p._date && !p._solo && p.isConnected && scope.contains(p); });
  }
  function readout(box) {
    var wrap = box.parentNode;
    if (!wrap || !wrap.classList.contains("viz") || !box.data) return;
    var strip = null; Array.prototype.forEach.call(wrap.children, function (c) { if (c.classList.contains("plot-readout")) strip = c; });
    var lines = box._date ? box.data.filter(function (t) { return !(t.meta && t.meta.intervalBoundary) && t.name && t.showlegend !== false && t.visible !== "legendonly" && t.visible !== false && String(t.mode || "").indexOf("lines") >= 0 && !t.stackgroup && t.x && t.x.length && isDate(t.x[0]); }) : [];
    if (!lines.length || lines.length > 6) { if (strip) strip.remove(); return; }
    var r = box.layout && box.layout.xaxis && box.layout.xaxis.range; if (!r) return;
    var a = ms(r[0]), b = ms(r[1]);
    if (!strip) { strip = h("div", { class: "plot-readout", "aria-live": "off" }); wrap.appendChild(strip); }
    strip.textContent = "";
    var first = null, last = null, items = [];
    lines.forEach(function (t) {
      var i0 = -1, i1 = -1;
      for (var i = 0; i < t.x.length; i++) { var tx = ms(t.x[i]); if (tx < a || tx > b || t.y[i] == null) continue; if (i0 < 0) i0 = i; i1 = i; }
      if (i0 < 0 || i1 === i0) return;
      if (!first || ms(t.x[i0]) < ms(first)) first = t.x[i0];
      if (!last || ms(t.x[i1]) > ms(last)) last = t.x[i1];
      var d = t.y[i1] - t.y[i0];
      items.push(h("span", { class: "ro-item" }, [h("i", { style: "background:" + ((t.line && t.line.color) || "#969fc4") }), h("b", { text: t.name.replace(/ \(selected\)$/, "") }), h("span", { text: fmtVal(t.y[i0]) + " to " + fmtVal(t.y[i1]) }), h("em", { class: d >= 0 ? "up" : "down", text: (d >= 0 ? "+" : "-") + fmtVal(Math.abs(d)) })]));
    });
    if (!items.length) { strip.remove(); return; }
    strip.appendChild(h("span", { class: "ro-window", text: "In view, " + fmtX(first) + " to " + fmtX(last) }));
    items.forEach(function (it) { strip.appendChild(it); });
  }
  function pinNotes(box) {
    return (box._pins || []).map(function (p) { return { x: p.x, y: p.y, text: p.text, showarrow: true, arrowhead: 0, arrowwidth: 1, arrowcolor: GOLD_HI, ax: 0, ay: -30, bgcolor: "#11162c", bordercolor: GOLD, borderwidth: 1, borderpad: 3, font: { color: ICE, size: 11 }, captureevents: false }; });
  }
  function plot(box, traces, lay) {
    box._timelineDisposed = false;
    var timelineRevision = (box._timelineRevision || 0) + 1; box._timelineRevision = timelineRevision;
    if (window.TimelinePlayer) window.TimelinePlayer.stopPlot(box);
    var L = layout(lay), names = {}, shown = 0, date = false, x0 = null, x1 = null;
    traces.forEach(function (t) {
      if (t.showlegend === undefined) {
        if (!t.name || NO_LEGEND[t.type]) t.showlegend = false;
        else if (names[t.name]) { t.showlegend = false; t.legendgroup = t.legendgroup || t.name; }
        else { names[t.name] = 1; t.legendgroup = t.legendgroup || t.name; }
      }
      if (t.showlegend !== false && t.name) shown++;
      if (t.x && t.x.length && isDate(t.x[0]) && !t.orientation) {
        date = true;
        if (x0 == null || ms(t.x[0]) < ms(x0)) x0 = t.x[0];
        if (x1 == null || ms(t.x[t.x.length - 1]) > ms(x1)) x1 = t.x[t.x.length - 1];
      }
    });
    if (L.xaxis.type === "category" || L.scene) date = false;
    if (!lay || lay.showlegend === undefined) L.showlegend = shown >= 2;
    if (L.showlegend) L.margin.t = Math.max(L.margin.t, L.scene ? 44 : 62);
    if (date) {
      var years = (ms(x1) - ms(x0)) / 31557600000, sig = x0 + "|" + x1;
      L.xaxis.showspikes = true; L.xaxis.spikemode = "across"; L.xaxis.spikethickness = 1; L.xaxis.spikedash = "dot"; L.xaxis.spikecolor = HAZE; L.xaxis.spikesnap = "cursor";
      if (!lay || lay.uirevision === undefined) L.uirevision = sig;
      if (years > 2.5 && (box.clientWidth || 600) >= 520 && !L.xaxis.rangeselector) {
        var steps = years > 25 ? [[5, "5y"], [10, "10y"], [20, "20y"]] : years > 8 ? [[1, "1y"], [5, "5y"]] : [[1, "1y"], [3, "3y"]];
        L.xaxis.rangeselector = { x: 1, xanchor: "right", y: 1.07, yanchor: "bottom", bgcolor: "#0d1228", activecolor: "#39427a", bordercolor: "#2f3759", borderwidth: 1, font: { color: ICE, size: 11 },
          buttons: steps.map(function (s) { return { count: s[0], label: s[1], step: "year", stepmode: "backward" }; }).concat([{ step: "all", label: "All" }]) };
        L.margin.t = Math.max(L.margin.t, 62);
      }
      if (box._sig !== sig) { box._pins = []; box._sig = sig; }
    } else {
      var sg = traces.length + "|" + (traces[0] && traces[0].x ? traces[0].x.length : 0);
      if (box._sig !== sg) { box._pins = []; box._sig = sg; }
    }
    box._date = date;
    box._base = L.annotations ? L.annotations.slice() : [];
    L.annotations = box._base.concat(pinNotes(box));
    var rendered = window.TimelinePlayer ? window.TimelinePlayer.renderPlot(box, traces, L, CFG) : window.Plotly.react(box, traces, L, CFG);
    Promise.resolve(rendered).then(function () {
      if (!box.isConnected || box._timelineDisposed || box._timelineRevision !== timelineRevision) return;
      if (date && window.TimelinePlayer) window.TimelinePlayer.bindPlot(box, traces, L, CFG);
      if (date) readout(box);
    }).catch(function () {});
    if (box.parentNode && box.parentNode.classList.contains("viz")) {
      if (L.showlegend) box.parentNode.setAttribute("data-legend", "1"); else box.parentNode.removeAttribute("data-legend");
    }
    if (plots.indexOf(box) < 0) {
      plots.push(box);
      if (seen && !still && box.parentNode) { box.classList.add("reveal"); seen.observe(box.parentNode); }
      box.on("plotly_relayout", function (ev) {
        if (box._date) readout(box);
        if (syncing || !box._date || box._solo) return;
        var r0 = ev["xaxis.range[0]"], r1 = ev["xaxis.range[1]"], auto = ev["xaxis.autorange"];
        if (ev["xaxis.range"]) { r0 = ev["xaxis.range"][0]; r1 = ev["xaxis.range"][1]; }
        if (r0 === undefined && !auto) return;
        var others = peers(box); if (!others.length) return;
        syncing = true;
        var done = function () { syncing = false; others.forEach(readout); };
        Promise.all(others.map(function (p) { return window.Plotly.relayout(p, auto ? { "xaxis.autorange": true } : { "xaxis.range": [r0, r1] }); })).then(done, done);
      });
      box.on("plotly_restyle", function () { if (box._date) setTimeout(function () { readout(box); }, 0); });
      box.on("plotly_click", function (ev) {
        var pt = ev.points && ev.points[0];
        if (box._noPin || !pt || !pt.data || NO_LEGEND[pt.data.type] || pt.data.type === "scatter3d" || pt.data.type === "histogram" || pt.x == null || pt.y == null) return;
        var key = pt.curveNumber + "|" + pt.x + "|" + pt.y, pins = box._pins || (box._pins = []), at = -1;
        pins.forEach(function (p, i) { if (p.key === key) at = i; });
        if (at >= 0) pins.splice(at, 1);
        else {
          var horiz = pt.data.orientation === "h", val = horiz ? pt.x : pt.y, lab = horiz ? pt.y : pt.x;
          pins.push({ key: key, x: pt.x, y: pt.y, text: (pt.data.name ? pt.data.name.replace(/^\d+\. /, "") + "<br>" : "") + (typeof val === "number" ? fmtVal(val) : val) + " at " + fmtX(lab) });
          if (pins.length > 8) pins.shift();
        }
        window.Plotly.relayout(box, { annotations: (box._base || []).concat(pinNotes(box)) });
      });
    }
    if (date) readout(box);
  }
  function fig(root, title, text) {
    var sec = h("section", { class: "fig" }, [h("h2", { class: "section-title", text: title })]);
    if (text) sec.appendChild(h("p", { class: "fig-text", text: text }));
    root.appendChild(sec);
    return sec;
  }
  /* Charts are drawn larger on wide screens, and every chart can be opened full screen. */
  function scaled(height) { return Math.round(height * (window.innerWidth >= 900 ? 1.3 : 1)); }
  function addExpand(wrap, plotEl) {
    var btn = h("button", { class: "viz-expand", type: "button", text: "Expand" });
    function resize() { if (window.Plotly && plotEl.classList.contains("js-plotly-plot")) window.Plotly.Plots.resize(plotEl); }
    function close() { wrap.classList.remove("viz-full"); btn.textContent = "Expand"; document.removeEventListener("keydown", onKey); resize(); }
    function onKey(e) { if (e.key === "Escape") close(); }
    btn.addEventListener("click", function () {
      if (wrap.classList.contains("viz-full")) { close(); return; }
      wrap.classList.add("viz-full"); btn.textContent = "Close"; document.addEventListener("keydown", onKey); resize();
    });
    wrap.appendChild(btn);
  }
  function enhance(root) {
    if (root.querySelector(".plot") && !root.querySelector(".chart-help")) {
      var help = h("p", { class: "chart-help", text: "Every chart is live. Hover for values. Click a point to pin it. Click a name in a legend to hide that series, double-click to isolate it. Drag to zoom, and charts that share a timeline zoom together. Double-click to reset. Expand opens a chart full screen." });
      root.insertBefore(help, root.firstChild);
    }
    Array.prototype.forEach.call(root.querySelectorAll(".viz"), function (v) {
      var plotEl = null, has = false;
      Array.prototype.forEach.call(v.children, function (c) { if (c.classList.contains("plot")) plotEl = c; if (c.classList.contains("viz-expand")) has = true; });
      if (plotEl && !has) addExpand(v, plotEl);
    });
  }
  function box(sec, height) {
    var wrap = h("div", { class: "viz" }), v = h("div", { class: "plot" });
    v.style.height = scaled(height) + "px";
    wrap.appendChild(v);
    addExpand(wrap, v);
    sec.appendChild(wrap);
    return v;
  }
  var ragIndex = null;
  function retrieve(query, k) { if (!ragIndex) ragIndex = buildIndex(corpus()); return search(ragIndex, query, k); }
  function seg(label, items, selected, onPick) {
    var wrap = h("div", { class: "seg seg-wrap", role: "group", "aria-label": label });
    var buttons = items.map(function (it) {
      var b = h("button", { type: "button", "aria-pressed": String(it.id === selected), text: it.label });
      b.addEventListener("click", function () {
        buttons.forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        onPick(it.id);
      });
      wrap.appendChild(b);
      return b;
    });
    return wrap;
  }
  function findings(root, heading, items) {
    var sec = fig(root, heading);
    sec.appendChild(h("ul", { class: "findings" }, items.map(function (t) { return h("li", { text: t }); })));
    return sec;
  }
  function table(headers, rows, cls) {
    var thead = h("thead", {}, [h("tr", {}, headers.map(function (x) { return h("th", { scope: "col", text: x }); }))]);
    var tbody = h("tbody", {}, rows.map(function (r) {
      var tr = h("tr", r.hot ? { class: "hot" } : {});
      r.cells.forEach(function (c, i) { tr.appendChild(h(i === 0 ? "th" : "td", i === 0 ? { scope: "row", text: c } : { text: c })); });
      return tr;
    }));
    return h("div", { class: "table-wrap" }, [h("table", { class: "data " + (cls || "") }, [thead, tbody])]);
  }
  function monthName(d) { var p = d.split("-"); return MONTHS[+p[1] - 1] + " " + p[0]; }
  function stat(label, value, sub) {
    return h("div", { class: "stat" }, [h("div", { class: "stat-label", text: label }), h("div", { class: "stat-value", text: value }), sub ? h("div", { class: "stat-sub", text: sub }) : null]);
  }

  /* =====================================================================
     1. Train, test and walk-forward validation
     ===================================================================== */
  function validation(root) {
    var L = window.LAB, D = L.dates, sp = L.split;

    // --- the three blocks
    var s1 = fig(root, "Three blocks, in time order",
      "US industrial production, 1947 to 2004. Models are fitted on the first block, tuned on the second, and judged on the third.");
    var bands = [
      { a: 0, b: sp.train_end, name: "Train", fill: "rgba(125,146,255,0.10)" },
      { a: sp.train_end, b: sp.val_end, name: "Validation", fill: "rgba(189,147,60,0.16)" },
      { a: sp.val_end, b: sp.test_end, name: "Test", fill: "rgba(228,232,255,0.09)" }
    ];
    plot(box(s1, 320), [{ x: D, y: L.index, type: "scatter", mode: "lines", line: { color: BLUE, width: 2 }, name: "Index", hovertemplate: "%{y:.1f}<extra></extra>" }], {
      yaxis: axis({ title: { text: "Index" } }),
      shapes: bands.map(function (b) { return { type: "rect", xref: "x", yref: "paper", x0: D[b.a], x1: D[b.b], y0: 0, y1: 1, fillcolor: b.fill, line: { width: 0 }, layer: "below" }; }),
      annotations: bands.map(function (b) {
        return { x: D[Math.round((b.a + b.b) / 2)], y: 1, yref: "paper", yanchor: "bottom", showarrow: false, text: b.name + " " + D[b.a === 0 ? 0 : b.a + 1].slice(0, 4) + " to " + D[b.b].slice(0, 4), font: { color: ICE, size: 12 } };
      }),
      margin: { t: 30 }
    });

    // --- shuffled against walk-forward
    var cv = L.cv, SHORT = { lags: "Growth rates only", level: "Growth rates and<br>the index level" };
    var s2 = fig(root, "Same model, same months, two scores",
      "A gradient boosting model predicts growth over the next 12 months, with two different sets of inputs. Every bar scores the same " + num(cv.scored_to - cv.scored_from + 1) + " months, " + D[cv.scored_from].slice(0, 4) + " to " + D[cv.scored_to].slice(0, 4) + ". Only the way the data was split differs.");
    var sets = cv.sets.slice().reverse(), ylab = sets.map(function (st) { return SHORT[st.id] || st.label; });
    function bar(name, key, color) {
      return { type: "bar", orientation: "h", name: name, y: ylab, x: sets.map(function (st) { return st[key]; }), marker: { color: color },
        text: sets.map(function (st) { return num(st[key], 2) + "%"; }), textposition: "outside", textfont: { color: ICE, size: 12 }, cliponaxis: false,
        hovertemplate: name + ": %{x:.2f}%<extra></extra>" };
    }
    var top = Math.max.apply(null, cv.sets.map(function (st) { return Math.max(st.shuffled, st.walk); }));
    plot(box(s2, 230), [bar("Walk-forward, past data only", "walk", GOLD), bar("Shuffled 5-fold", "shuffled", BLUE)], {
      hovermode: "closest", barmode: "group", bargap: 0.5, bargroupgap: 0.16,
      xaxis: axis({ title: { text: "Estimated error, RMSE in % of the index" }, range: [0, top * 1.16] }),
      yaxis: axis({ gridcolor: "rgba(0,0,0,0)" }), margin: { l: 130, r: 30, t: 8 }
    });
    s2.appendChild(UI.legend([{ label: "Shuffled 5-fold", color: BLUE, box: true }, { label: "Walk-forward, past data only", color: GOLD, box: true }]));
    s2.appendChild(h("ul", { class: "findings" }, L.findings.cv.map(function (t) { return h("li", { text: t }); })));

    // --- walk-forward explorer
    var s3 = fig(root, "Walk forward through the test period",
      "Each step stands at one point in time, fits on everything before it, and forecasts the next 12 months. Move the slider or press play.");
    var model = "arima", k = 24, playing = false, timer = null;
    var models = L.models, O = L.origins;
    var sl = UI.slider("wf-origin", "Forecast origin", 0, O.length - 1, 1, k, function (v) { return monthName(D[O[v]]); });
    var play = h("button", { class: "mini-btn", type: "button", text: "Play" });
    s3.appendChild(h("div", { class: "controls" }, [sl.wrap, play]));
    s3.appendChild(seg("Model", models.map(function (m) { return { id: m.id, label: m.label }; }), model, function (id) { model = id; draw(); }));
    var stats = h("div", { class: "stats" });
    s3.appendChild(stats);
    var main = box(s3, 320), bars = box(s3, 150);

    function draw() {
      var m = models.filter(function (x) { return x.id === model; })[0];
      var o = O[k], a = Math.max(0, o - 72);
      var fx = D.slice(o, o + L.h + 1), fc = [L.index[o]].concat(m.fc[k]);
      plot(main, [
        { x: D.slice(a, o + 1), y: L.index.slice(a, o + 1), mode: "lines", line: { color: BLUE, width: 2 }, name: "Known at the origin", hovertemplate: "%{y:.1f}" },
        { x: fx, y: L.index.slice(o, o + L.h + 1), mode: "lines", line: { color: ICE, width: 1.5 }, name: "What happened", hovertemplate: "%{y:.1f}" },
        { x: fx, y: fc, mode: "lines+markers", line: { color: GOLD, width: 2 }, marker: { size: 5, color: GOLD }, name: m.label + " forecast", hovertemplate: "%{y:.1f}" }
      ], {
        yaxis: axis({ title: { text: "Index" } }),
        shapes: [
          { type: "rect", xref: "x", yref: "paper", x0: D[o], x1: D[o + L.h], y0: 0, y1: 1, fillcolor: "rgba(189,147,60,0.09)", line: { width: 0 }, layer: "below" },
          { type: "line", xref: "x", yref: "paper", x0: D[o], x1: D[o], y0: 0, y1: 1, line: { color: HAZE, width: 1.5, dash: "dash" } }
        ],
        annotations: [{ x: D[o], y: 1, yref: "paper", yanchor: "bottom", xanchor: "right", showarrow: false, text: "Training data ends", font: { color: HAZE, size: 12 } }],
        margin: { t: 26 }
      });
      plot(bars, [{
        type: "bar", x: O.map(function (oo) { return D[oo]; }), y: m.by_origin,
        marker: { color: O.map(function (oo, i) { return i === k ? GOLD_HI : BLUE; }) },
        hovertemplate: "Origin %{x|%b %Y}: %{y:.2f}%<extra></extra>"
      }], { hovermode: "closest", bargap: 0.35, yaxis: axis({ title: { text: "Error per origin, %" }, rangemode: "tozero" }), margin: { t: 8 } });
      stats.textContent = "";
      stats.appendChild(stat("Forecast origin", monthName(D[o]), "step " + (k + 1) + " of " + O.length));
      stats.appendChild(stat("Months of training data", num(o + 1)));
      stats.appendChild(stat("Error on this forecast", num(m.by_origin[k], 2) + "%", "RMSE over 12 months"));
      stats.appendChild(stat(m.label + " across all steps", num(m.rmse, 2) + "%", "naive: " + num(models[0].rmse, 2) + "%"));
    }
    sl.input.addEventListener("input", function () { k = +sl.input.value; sl.set(k); draw(); });
    play.addEventListener("click", function () {
      playing = !playing;
      play.textContent = playing ? "Pause" : "Play";
      if (!playing) { clearInterval(timer); return; }
      timer = setInterval(function () {
        k = (k + 1) % O.length; sl.input.value = k; sl.set(k); draw();
      }, 550);
      timers.push(timer);
    });
    draw();
    if(window.DemoPlayback)window.DemoPlayback.bind(main,play,s3);
  }

  /* =====================================================================
     2. Model comparison
     ===================================================================== */
  function models(root) {
    var L = window.LAB, M = L.models, sel = "arima";
    var naive = M[0];
    var pick = h("div", { class: "controls" }, [seg("Highlight a model", M.map(function (m) { return { id: m.id, label: m.label }; }), sel, function (id) { sel = id; intervalModel.value = id; updateIntervalOptions(); draw(); })]);
    root.appendChild(pick);

    var s1 = fig(root, "Test error by model", "Average error over forecasts 1 to 12 months ahead, 1990 to 2004. Lower is better. The dashed line is the naive forecast every model has to beat.");
    var b1 = box(s1, 340);
    var pr = M.filter(function (m) { return m.id === "prophet"; })[0];
    var s2 = fig(root, "Error by how far ahead", "Every model gets worse with distance. The question is how fast. Prophet is left off unless you highlight it, because its error (" + num(Math.min.apply(null, pr.by_h), 1) + "% to " + num(Math.max.apply(null, pr.by_h), 1) + "%) would flatten everything else.");
    var b2 = box(s2, 320);
    s2.appendChild(UI.legend([{ label: "Highlighted model", color: GOLD }, { label: "Naive", color: BLUE }, { label: "Other models", color: MUTE }]));
    var best = M.slice().sort(function (x, y) { return x.rmse - y.rmse; })[0];
    var s3 = fig(root, "The forecasts themselves, one date at a time",
      "Pick a forecast date or press play. White shows what actually happened. Gold shows the selected model's 12-month forecast and its uncertainty range; the other models remain available for comparison. The dashed cutoff separates known history from future outcomes. The bars rank all ten point forecasts. Click a legend name to hide it, double-click to isolate it.");
    var kOrigin = 0, playing = null, originReplay = null;
    var playBtn = h("button", { class: "mini-btn", type: "button", text: "Play" });
    var oSl = UI.slider("bk-origin", "Forecast made in", 0, L.origins.length - 1, 1, 0, function (v) { return monthName(L.dates[L.origins[v]]); });
    s3.appendChild(h("div", { class: "controls" }, [playBtn, oSl.wrap]));
    var intervalModel = h("select", { id: "bk-interval-model", class: "mini-btn" }, M.map(function (m) { return h("option", { value: m.id, text: m.label }); }));
    intervalModel.value = "arima";
    var intervalLevel = h("select", { id: "bk-interval-level", class: "mini-btn" }, [h("option", { value: "0.9", text: "90%" })]);
    intervalLevel.disabled = true;
    var intervalShow = h("input", { id: "bk-interval-show", type: "checkbox" }); intervalShow.checked = true;
    s3.appendChild(h("div", { class: "controls" }, [
      h("label", { for: "bk-interval-model", text: "Show uncertainty for" }), intervalModel,
      h("label", { for: "bk-interval-level", text: "Target coverage" }), intervalLevel,
      h("label", {}, [intervalShow, h("span", { text: " Show forecast range" })])
    ]));
    var intervalNote = h("p", { class: "fig-text", id: "bk-interval-note" }); s3.appendChild(intervalNote);
    var g3 = h("div", { class: "plot-grid wide-left" }); s3.appendChild(g3);
    var c3a = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: "Forecasts from this date" })]), b3 = h("div", { class: "plot" }); b3.style.height = scaled(460) + "px"; c3a.appendChild(b3); g3.appendChild(c3a);
    var c3b = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: "Error of each forecast, %" })]), b3b = h("div", { class: "plot" }); b3b.style.height = scaled(460) + "px"; c3b.appendChild(b3b); g3.appendChild(c3b);
    var note3 = h("p", { class: "fig-text" }); s3.appendChild(note3);
    var intervalDetails = h("details", {}, [h("summary", { text: "How the range is calculated, with values at each horizon" })]), intervalMethod = h("p", { class: "fig-text" }), intervalTable = h("div");
    intervalDetails.appendChild(intervalMethod); intervalDetails.appendChild(intervalTable); s3.appendChild(intervalDetails);
    var wins = {}; M.forEach(function (m) { wins[m.id] = 0; });
    L.origins.forEach(function (o, k) { var w = M.filter(function (m) { return m.id !== "ensemble"; }).sort(function (x, y) { return x.by_origin[k] - y.by_origin[k]; })[0]; wins[w.id]++; });
    function drawOrigin() {
      var k = kOrigin, o = L.origins[k], a0 = o - 24;
      var rank = M.slice().sort(function (x, y) { return x.by_origin[k] - y.by_origin[k]; }), top = rank[0];
      var fx = L.dates.slice(o, o + L.h + 1);
      var rangeModel = M.filter(function (m) { return m.id === intervalModel.value; })[0];
      var ranges = window.ForecastIntervals && window.ForecastIntervals.compute(L, rangeModel, k, +intervalLevel.value);
      var traces = ranges && intervalShow.checked ? window.ForecastIntervals.traces(L, ranges, GOLD_HI, rangeModel.label) : [];
      var priorVisible = {};
      (b3.data || []).forEach(function (t) { if (t.uid) priorVisible[t.uid] = t.visible; });
      traces = traces.concat([
        { uid: "bk-history", x: L.dates.slice(a0, o + 1), y: L.index.slice(a0, o + 1), mode: "lines", line: { color: ICE, width: 2.5 }, name: "Known at the time", hovertemplate: "%{y:.1f}<extra>Known at the time</extra>" },
        { uid: "bk-actual", x: fx, y: L.index.slice(o, o + L.h + 1), mode: "lines", line: { color: ICE, width: 2.5, dash: "dot" }, name: "What happened", hovertemplate: "%{y:.1f}<extra>What happened</extra>" }
      ]);
      rank.slice().reverse().forEach(function (m) {
        var hot = m.id === sel, first = m.id === top.id, pos = rank.indexOf(m) + 1;
        traces.push({ uid: "bk-model-" + m.id, legendgroup: "bk-model-" + m.id, x: fx, y: [L.index[o]].concat(m.fc[k]), mode: "lines", name: pos + ". " + m.label,
          line: { color: hot ? GOLD_HI : first ? BLUE : MUTE, width: hot ? 3.3 : first ? 2 : 1.3 }, opacity: first || hot ? 1 : 0.8,
          visible: m.id === "prophet" && !hot && !first ? "legendonly" : true,
          hovertemplate: "%{y:.1f}<extra>" + m.label + ", error " + num(m.by_origin[k], 2) + "%</extra>" });
      });
      traces.forEach(function (t) { if (Object.prototype.hasOwnProperty.call(priorVisible, t.uid)) t.visible = priorVisible[t.uid]; });
      intervalNote.textContent = ranges ? (intervalShow.checked ? "" : "Range hidden. ") + rangeModel.label + ": " + Math.round(ranges.level * 100) + (ranges.method === "native-arima" ? "% model prediction interval, saved from the original ARIMA run. Coverage depends on the model's assumptions; it applies to each future observation, not the whole path." : "% target historical-error range. " + ranges.available + " / " + ranges.points.length + " horizons have enough earlier resolved errors. Future outcomes never enter calibration; coverage is not guaranteed.") : "Forecast ranges could not load. Point forecasts remain available.";
      intervalMethod.textContent = ranges ? window.ForecastIntervals.describe(ranges, rangeModel.label) : "";
      intervalTable.textContent = "";
      if (ranges) intervalTable.appendChild(table(window.ForecastIntervals.headers, window.ForecastIntervals.tableRows(ranges).map(function (row) { return { cells: row }; })));
      var endLabels = [{ m: top, text: "Closest: " + top.label, color: top.id === sel ? GOLD_HI : BLUE }];
      if (sel !== top.id) { var cm = M.filter(function (m) { return m.id === sel; })[0]; endLabels.push({ m: cm, text: cm.label, color: GOLD_HI }); }
      plot(b3, traces, {
        uirevision: "bk-forecasts", plot_bgcolor: "#0b1324", hovermode: "closest", xaxis: axis({ gridcolor: "#182239" }), yaxis: axis({ gridcolor: "#182239", title: { text: "Index" } }), margin: { r: 20, t: 70 }, legend: { traceorder: "reversed" },
        shapes: [{ type: "line", x0: L.dates[o], x1: L.dates[o], yref: "paper", y0: 0, y1: 1, line: { color: HAZE, width: 1, dash: "dash" } }],
        annotations: endLabels.map(function (e) { return { x: fx[L.h], y: e.m.fc[k][L.h - 1], xanchor: "right", yanchor: "bottom", showarrow: false, text: e.text, font: { color: e.color, size: 12 } }; })
          .concat([{ x: L.dates[o], y: 0, yref: "paper", yanchor: "bottom", xanchor: "left", xshift: 6, showarrow: false, text: "forecast date", font: { color: HAZE, size: 11 } }])
      });
      var bars = rank.slice().reverse();
      plot(b3b, [{
        type: "bar", orientation: "h", y: bars.map(function (m) { return m.label; }), x: bars.map(function (m) { return m.by_origin[k]; }), width: 0.6,
        marker: { color: bars.map(function (m) { return m.id === top.id ? ICE : m.id === sel ? GOLD : MUTE; }) },
        text: bars.map(function (m) { return num(m.by_origin[k], 2); }), textposition: "outside", textfont: { color: ICE, size: 11 }, cliponaxis: false,
        hovertemplate: "%{y}: %{x:.2f}%<extra></extra>"
      }], { hovermode: "closest", xaxis: axis({ range: [0, Math.min(rank[rank.length - 1].by_origin[k], rank[rank.length - 2].by_origin[k] * 1.6) * 1.18] }), yaxis: axis({ gridcolor: "rgba(0,0,0,0)" }), margin: { l: 92, r: 34, t: 10, b: 30 } });
      var tally = M.filter(function (m) { return wins[m.id] > 0; }).sort(function (x, y) { return wins[y.id] - wins[x.id]; }).slice(0, 4).map(function (m) { return m.label + " " + wins[m.id]; }).join(", ");
      var mine = M.filter(function (m) { return m.id === sel; })[0];
      note3.textContent = "From " + monthName(L.dates[o]) + ", " + top.label + " was closest (" + num(top.by_origin[k], 2) + "%). " + mine.label + " ranked " + (rank.indexOf(mine) + 1) + " of " + M.length +
        " here. Across all " + L.origins.length + " dates, the single models that were most often closest: " + tally + ". On average over the whole test, " + best.label + " is best at " + num(best.rmse, 2) + "%.";
    }
    oSl.input.addEventListener("input", function () { kOrigin = +oSl.input.value; oSl.set(kOrigin); drawOrigin(); });
    function updateIntervalOptions() {
      var nativeBand = intervalModel.value === "arima", selectedLevel = intervalLevel.value;
      intervalLevel.textContent = "";
      (nativeBand ? [0.9] : [0.8, 0.9, 0.95]).forEach(function (level) { intervalLevel.appendChild(h("option", { value: String(level), text: Math.round(level * 100) + "%" })); });
      intervalLevel.value = nativeBand ? "0.9" : selectedLevel;
      intervalLevel.disabled = nativeBand;
    }
    intervalModel.addEventListener("change", function () {
      sel = intervalModel.value; updateIntervalOptions();
      Array.prototype.forEach.call(pick.querySelectorAll("button"), function (button, index) { button.setAttribute("aria-pressed", String(M[index].id === sel)); });
      draw();
    });
    intervalLevel.addEventListener("change", drawOrigin);
    intervalShow.addEventListener("change", drawOrigin);
    function inspectOriginChart() { if (originReplay) originReplay.userPause(); }
    b3.addEventListener("pointerdown", inspectOriginChart, true);
    b3.addEventListener("wheel", inspectOriginChart, { passive: true });
    playBtn.addEventListener("click", function () {
      if (playing) { clearInterval(playing); playing = null; playBtn.textContent = "Play"; return; }
      playBtn.textContent = "Pause";
      playing = setInterval(function () {
        if (!b3.isConnected) { clearInterval(playing); playing = null; return; }
        kOrigin = (kOrigin + 1) % L.origins.length; oSl.input.value = kOrigin; oSl.set(kOrigin); drawOrigin();
      }, 900);
      timers.push(playing);
    });

    if(window.DemoPlayback)originReplay=window.DemoPlayback.bind(b3,playBtn,s3);

    var sR = fig(root, "Calm months and recession months", "The same forecasts, split by whether the month being forecast fell inside a US recession (July 1990 to March 1991, March to November 2001). Each row is one model.");
    var bR = box(sR, 360);
    sR.appendChild(UI.legend([{ label: "Expansion months", color: BLUE, box: true }, { label: "Recession months", color: GOLD, box: true }]));
    var s4 = fig(root, "The numbers", "Errors are RMSE in percent of the index level. The p-value is from a Diebold-Mariano test against the naive forecast. Validation error is what each model was chosen on. Neural networks are averages of three seeds. The ensemble averages " + L.ensemble_of.join(", ") + ", the three best on validation.");
    var slot = h("div");
    s4.appendChild(slot);
    findings(root, "What the run showed", L.findings.models);
    window.Recent.mount(root);

    function draw() {
      var sorted = M.slice().sort(function (a, b) { return b.rmse - a.rmse; });
      plot(b1, [{
        type: "bar", orientation: "h", y: sorted.map(function (m) { return m.label; }), x: sorted.map(function (m) { return m.rmse; }), width: 0.55,
        marker: { color: sorted.map(function (m) { return m.id === sel ? GOLD : BLUE; }) },
        text: sorted.map(function (m) { return num(m.rmse, 2); }), textposition: "outside", textfont: { color: ICE, size: 12 }, cliponaxis: false,
        hovertemplate: "%{y}: %{x:.2f}%<extra></extra>"
      }], {
        hovermode: "closest",
        xaxis: axis({ title: { text: "Test RMSE, % of the index" }, rangemode: "tozero", range: [0, sorted[0].rmse * 1.12] }),
        yaxis: axis({ gridcolor: "rgba(0,0,0,0)" }), margin: { l: 80, r: 30, t: 26 },
        shapes: [{ type: "line", x0: naive.rmse, x1: naive.rmse, yref: "paper", y0: 0, y1: 1, line: { color: HAZE, width: 1.5, dash: "dash" } }],
        annotations: [{ x: naive.rmse, y: 1, yref: "paper", yanchor: "bottom", showarrow: false, text: "Naive " + num(naive.rmse, 2), font: { color: HAZE, size: 12 } }]
      });

      var hs = []; for (var i = 1; i <= L.h; i++) hs.push(i);
      var cur = M.filter(function (m) { return m.id === sel; })[0];
      var order = M.filter(function (m) { return m.id !== sel && m.id !== "naive" && m.id !== "prophet"; }).concat(sel === "naive" ? [] : [naive], [cur]);
      plot(b2, order.map(function (m) {
        var hot = m.id === sel, base = m.id === "naive" && !hot;
        return { x: hs, y: m.by_h, mode: "lines", name: m.label, line: { color: hot ? GOLD : base ? BLUE : MUTE, width: hot || base ? 2.5 : 1.5 }, hovertemplate: "%{y:.2f}%" };
      }), {
        xaxis: axis({ title: { text: "Months ahead" }, dtick: 1, range: [0.6, L.h + 0.4] }), yaxis: axis({ title: { text: "RMSE, %" }, rangemode: "tozero" }), margin: { r: 70 },
        annotations: [{ x: L.h, y: cur.by_h[L.h - 1], xanchor: "left", xshift: 8, showarrow: false, text: cur.label, font: { color: ICE, size: 12 } }]
      });

      drawOrigin();

      var byExp = M.slice().sort(function (x, y) { return y.rmse_expansion - x.rmse_expansion; }), yl = byExp.map(function (m) { return m.label; });
      plot(bR, [
        { x: byExp.map(function (m) { return m.rmse_expansion; }), y: yl, mode: "markers", name: "Expansion", marker: { color: BLUE, size: 11, line: { color: "#0a0e1d", width: 2 } }, hovertemplate: "%{y}, expansion: %{x:.2f}%<extra></extra>" },
        { x: byExp.map(function (m) { return m.rmse_recession; }), y: yl, mode: "markers", name: "Recession", marker: { color: GOLD, size: 11, line: { color: "#0a0e1d", width: 2 } }, hovertemplate: "%{y}, recession: %{x:.2f}%<extra></extra>" }
      ], {
        hovermode: "closest", xaxis: axis({ title: { text: "RMSE, % of the index" }, rangemode: "tozero" }), yaxis: axis({ gridcolor: "rgba(0,0,0,0)" }), margin: { l: 96, r: 20, t: 8 },
        shapes: byExp.map(function (m) { return { type: "line", layer: "below", x0: m.rmse_expansion, x1: m.rmse_recession, y0: m.label, y1: m.label, line: { color: m.id === sel ? ICE : AXIS, width: m.id === sel ? 2 : 1.5 } }; })
      });
      slot.textContent = "";
      slot.appendChild(table(["Model", "Test RMSE", "Against naive", "p-value", "Expansion", "Recession", "Validation", "Seed range"], M.slice().sort(function (x, y) { return x.rmse - y.rmse; }).map(function (m) {
        var change = (m.vs_naive - 1) * 100;
        return { hot: m.id === sel, cells: [m.label, num(m.rmse, 2), m.id === "naive" ? "baseline" : (change > 0 ? "+" : "") + num(change, 0) + "%",
          m.p_vs_naive == null ? "" : (m.p_vs_naive < 0.001 ? "under 0.001" : num(m.p_vs_naive, 3)) + (m.better ? "" : " (worse)"),
          num(m.rmse_expansion, 2), num(m.rmse_recession, 2), m.val == null ? "" : num(m.val, 2),
          m.seed_rmse ? num(Math.min.apply(null, m.seed_rmse), 2) + " to " + num(Math.max.apply(null, m.seed_rmse), 2) : ""] };
      })));
    }
    draw();
  }

  /* =====================================================================
     3. Hyperparameter optimisation
     ===================================================================== */
  /* ---------- the error terrain: a measured surface and four ways to search it ---------- */
  function terrain(sec) {
    var T = window.TERRAIN, nl = T.lrs.length, nu = T.units.length, lx = T.lrs.map(function (v) { return Math.log10(v); });
    var STRATS = [{ id: "local", label: "Local search" }, { id: "grid", label: "Grid" }, { id: "random", label: "Random" }, { id: "tpe", label: "Bayesian (TPE)" }];
    var strat = "local", step = 0, timer = null;
    var playBtn = h("button", { class: "mini-btn", type: "button", text: "Play the search" });
    var sl = UI.slider("tr-step", "Evaluations shown", 0, 20, 1, 0, function (v) { return String(v); });
    sec.appendChild(h("div", { class: "controls" }, [seg("Search strategy", STRATS, strat, function (id) { strat = id; step = 0; stop(); draw(); start(); }), playBtn, sl.wrap]));
    var g = h("div", { class: "plot-grid wide-left" }); sec.appendChild(g);
    var c1 = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: "The terrain. Drag to rotate, scroll to zoom" })]), b1 = h("div", { class: "plot" }); b1.style.height = scaled(430) + "px"; c1.appendChild(b1); g.appendChild(c1);
    var c2 = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: "The same ground from above" })]), b2 = h("div", { class: "plot" }); b2.style.height = scaled(430) + "px"; c2.appendChild(b2); g.appendChild(c2);
    var cap = h("p", { class: "fig-text" }); sec.appendChild(cap);
    var slot = h("div"); sec.appendChild(slot);
    var SCALE = [[0, "#ffe7ae"], [0.12, "#d9b25f"], [0.4, "#5b72e0"], [1, "#141a3d"]];
    function X(p) { return lx[0] + p[0] * (lx[nl - 1] - lx[0]); }
    function Y(p) { return p[1] * (nu - 1); }
    function lrAt(p) { return Math.pow(10, X(p)); }
    function unitsAt(p) { var a = Y(p), i = Math.min(Math.floor(a), nu - 2); return T.units[i] + (T.units[i + 1] - T.units[i]) * (a - i); }
    var yi = T.units.map(function (u, i) { return i; }), tick = [0.0003, 0.001, 0.003, 0.01];
    var scene = {
      xaxis: { title: { text: "Learning rate" }, tickvals: tick.map(function (v) { return Math.log10(v); }), ticktext: tick.map(String), gridcolor: "#2f3759", color: HAZE, backgroundcolor: "rgba(0,0,0,0)", showbackground: false },
      yaxis: { title: { text: "Units" }, tickvals: yi, ticktext: T.units.map(String), gridcolor: "#2f3759", color: HAZE, showbackground: false },
      zaxis: { title: { text: "Validation error, %" }, gridcolor: "#2f3759", color: HAZE, showbackground: false },
      camera: { eye: { x: -1.2, y: -1.3, z: 0.78 }, center: { x: 0, y: 0, z: -0.16 } }, aspectratio: { x: 1.2, y: 1, z: 0.72 }, domain: { x: [0, 1], y: [0, 1] }
    };
    function draw() {
      var path = T.paths[strat], shown = path.slice(0, step), bestI = -1;
      shown.forEach(function (p, i) { if (bestI < 0 || p[2] < shown[bestI][2]) bestI = i; });
      var bx = T.best.x, by = T.best.y, gx = lx[0] + bx * (lx[nl - 1] - lx[0]), gy = by * (nu - 1);
      var hov = shown.map(function (p, i) { return "Evaluation " + (i + 1) + "<br>learning rate " + lrAt(p).toPrecision(2) + ", units " + num(unitsAt(p), 0) + "<br>error " + num(p[2], 3) + "%"; });
      plot(b1, [
        { type: "surface", x: lx, y: yi, z: T.z, colorscale: SCALE, showscale: false, opacity: 0.94, contours: { z: { show: true, usecolormap: true, highlightcolor: "#ffffff", project: { z: true } } },
          lighting: { ambient: 0.75, diffuse: 0.6, specular: 0.15, roughness: 0.7 }, hovertemplate: "learning rate 10^%{x:.2f}<br>units row %{y}<br>error %{z:.3f}%<extra></extra>", name: "Measured error" },
        { type: "scatter3d", mode: "lines+markers", x: shown.map(X), y: shown.map(Y), z: shown.map(function (p) { return p[2] + 0.012; }), name: "Evaluations, in order",
          line: { color: "#ffffff", width: strat === "grid" || strat === "random" ? 1 : 5 }, marker: { size: 4.5, color: "#ffffff", line: { color: "#0a0e1d", width: 1 } }, text: hov, hovertemplate: "%{text}<extra></extra>" },
        { type: "scatter3d", mode: "markers", x: bestI < 0 ? [] : [X(shown[bestI])], y: bestI < 0 ? [] : [Y(shown[bestI])], z: bestI < 0 ? [] : [shown[bestI][2] + 0.02], name: "Best found so far", marker: { size: 9, color: "#eb6263", symbol: "diamond", line: { color: "#ffffff", width: 1.5 } }, hoverinfo: "skip" },
        { type: "scatter3d", mode: "markers+text", x: [gx], y: [gy], z: [T.best.value], name: "True lowest point", marker: { size: 6, color: "#ffe7ae", symbol: "circle-open", line: { color: "#ffe7ae", width: 3 } }, text: ["lowest point"], textposition: "top center", textfont: { color: "#ffe7ae", size: 11 }, hoverinfo: "skip" }
      ], { scene: scene, margin: { l: 0, r: 0, t: 44, b: 0 }, hovermode: "closest", uirevision: "terrain" });
      plot(b2, [
        { type: "contour", x: lx, y: yi, z: T.z, colorscale: SCALE, showscale: false, ncontours: 16, line: { width: 0.5, color: "rgba(10,14,29,0.6)" }, hovertemplate: "error %{z:.3f}%<extra></extra>" },
        { x: shown.map(X), y: shown.map(Y), mode: strat === "grid" || strat === "random" ? "markers" : "lines+markers", name: "Evaluations", line: { color: "#ffffff", width: 2 }, marker: { size: 8, color: "#ffffff", line: { color: "#0a0e1d", width: 1.5 } }, text: hov, hovertemplate: "%{text}<extra></extra>" },
        { x: bestI < 0 ? [] : [X(shown[bestI])], y: bestI < 0 ? [] : [Y(shown[bestI])], mode: "markers", name: "Best so far", marker: { size: 15, color: "#eb6263", symbol: "diamond", line: { color: "#ffffff", width: 2 } }, hoverinfo: "skip" },
        { x: [gx], y: [gy], mode: "markers", name: "True lowest", marker: { size: 18, color: "rgba(0,0,0,0)", line: { color: "#ffe7ae", width: 3 } }, hoverinfo: "skip" }
      ], { hovermode: "closest", showlegend: false, xaxis: axis({ title: { text: "Learning rate" }, tickvals: tick.map(function (v) { return Math.log10(v); }), ticktext: tick.map(String), gridcolor: "rgba(0,0,0,0)" }),
        yaxis: axis({ title: { text: "Units" }, tickvals: yi, ticktext: T.units.map(String), gridcolor: "rgba(0,0,0,0)" }), margin: { t: 12 } });
      sl.input.max = path.length; sl.input.value = step; sl.set(step + " of " + path.length);
      var gap = bestI < 0 ? null : (shown[bestI][2] / T.best.value - 1) * 100;
      cap.textContent = step === 0 ? "Press play. White dots are evaluations in the order they were made; the red diamond is the best found so far; the gold ring is the true lowest point of the measured surface." :
        STRATS.filter(function (s) { return s.id === strat; })[0].label + ", evaluation " + step + " of " + path.length + ": best error so far " + num(shown[bestI][2], 3) + "%, " + (gap < 0.5 ? "at the lowest point of the surface." : num(gap, 1) + "% above the lowest point (" + num(T.best.value, 3) + "%).") +
        (strat === "local" && step === path.length ? " It has stopped: every neighbouring cell is worse, so it is sitting in a local dip with the real valley on the far side of a ridge." : "");
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } playBtn.textContent = "Play the search"; }
    function start() {
      stop(); if (step >= T.paths[strat].length) step = 0;
      playBtn.textContent = "Pause";
      timer = setInterval(function () {
        if (!b1.isConnected) { clearInterval(timer); timer = null; return; }
        step++; draw();
        if (step >= T.paths[strat].length) stop();
      }, 620);
      timers.push(timer);
    }
    playBtn.addEventListener("click", function () { if (timer) stop(); else start(); });
    sl.input.addEventListener("input", function () { stop(); step = +sl.input.value; draw(); });
    draw();
    slot.appendChild(table(["Strategy", "Evaluations used", "Best error found", "Above the true lowest point"], STRATS.map(function (s) {
      var f = T.found[s.id];
      return { hot: f === Math.min.apply(null, STRATS.map(function (q) { return T.found[q.id]; })), cells: [s.label, String(T.paths[s.id].length), num(f, 3) + "%", num((f / T.best.value - 1) * 100, 1) + "%"] };
    })));
    var loc = T.found.local, tpe = T.found.tpe;
    sec.appendChild(h("ul", { class: "findings" }, [
      "The surface was measured, not drawn: the LSTM was trained " + (nl * nu) + " times, once at every grid point, and each height is its error on the validation years. It took " + num(T.seconds / 60, 0) + " minutes.",
      "It is not a bowl. " + T.dips.length + " cells are lower than all of their neighbours, so a search that only ever moves downhill can stop in the wrong place.",
      "Local search did exactly that: it stopped after " + T.paths.local.length + " evaluations at " + num(loc, 2) + "%, " + num((loc / T.best.value - 1) * 100, 0) + "% above the lowest point.",
      "The Bayesian search spent its first few evaluations exploring, then concentrated where the results were good, and reached " + num(tpe, 2) + "%, within " + num((tpe / T.best.value - 1) * 100, 1) + "% of the lowest point (" + num(T.best.value, 2) + "%, at " + T.best.units + " units and a learning rate of " + T.best.lr.toPrecision(2) + ").",
      "Each height is one training run with one seed, so some of the roughness is noise. That is true of every real tuning problem, and a reason to prefer searches that do not trust any single evaluation too much."
    ].map(function (t) { return h("li", { text: t }); })));
    enhance(sec);
    if(window.DemoPlayback)window.DemoPlayback.bind(b1,playBtn,sec);
  }

  function tuning(root) {
    var sT = fig(root, "The error terrain", "Every combination of settings gives a model with some error. Lay those errors out over two settings and you get a landscape. Tuning is the search for its lowest point, without being able to see it. This one is real: the validation error of the LSTM over learning rate and layer width.");
    loadScript("data/terrain-data.js").then(function () { if (sT.isConnected) terrain(sT); }).catch(function () { sT.appendChild(h("p", { class: "muted", text: "The terrain data could not load." })); });
    var L = window.LAB, kind = "lstm";
    var NAMES = { lstm: "LSTM", cnn: "CNN", tcn: "TCN", transformer: "Transformer" };
    var KINDS = ["lstm", "cnn", "tcn", "transformer"].filter(function (k) { return L.tuning[k]; });
    var PARAM = { lookback: "Lookback, months", lr: "Learning rate", dropout: "Dropout", units: "Units", filters: "Filters", kernel: "Kernel size", dense: "Dense units", depth: "Blocks", d_model: "Model width", heads: "Attention heads", blocks: "Blocks" };
    var SHORTP = { lookback: "lookback", lr: "learning rate", dropout: "dropout", units: "units", filters: "filters", kernel: "kernel", dense: "dense units", depth: "blocks", d_model: "width", heads: "heads", blocks: "blocks" };
    var naiveVal = L.models[0].val;

    // --- ARIMA grid
    var s0 = fig(root, "Grid search: every ARIMA order, scored on validation",
      "Fifteen combinations of autoregressive and moving-average terms. Each cell is the validation error for one order. The outlined cell won and went on to the test.");
    var g = L.arima.grid, ps = [0, 1, 2, 3, 4], qs = [0, 1, 2];
    var z = ps.map(function (p) { return qs.map(function (q) { var c = g.filter(function (x) { return x.p === p && x.q === q; })[0]; return c ? c.rmse : null; }); });
    var bp = L.arima.order[0], bq = L.arima.order[2];
    var flat = g.map(function (c) { return c.rmse; }).filter(function (v) { return v != null; });
    var zlo = Math.min.apply(null, flat), zhi = Math.max.apply(null, flat), cellText = [];
    ps.forEach(function (p, i) { qs.forEach(function (q, j) {
      if (z[i][j] == null) return;
      var t = (z[i][j] - zlo) / ((zhi - zlo) || 1);     // light cells take dark ink, dark cells light ink
      cellText.push({ x: j, y: i, xref: "x", yref: "y", showarrow: false, text: num(z[i][j], 2), font: { color: t < 0.45 ? "#0a0e1d" : "#ffffff", size: 13 } });
    }); });
    plot(box(s0, 300), [{
      type: "heatmap", x: qs.map(function (q) { return "q = " + q; }), y: ps.map(function (p) { return "p = " + p; }), z: z,
      colorscale: [[0, "#cfdcff"], [0.5, "#5b72e0"], [1, "#1a2150"]], xgap: 2, ygap: 2,
      hovertemplate: "ARIMA(%{y}, 1, %{x})<br>validation RMSE %{z:.3f}%<extra></extra>",
      colorbar: { title: { text: "RMSE, %", font: { color: HAZE, size: 12 } }, tickfont: { color: HAZE }, outlinewidth: 0, thickness: 12, len: 0.9 }
    }], {
      hovermode: "closest", xaxis: axis({ type: "category", gridcolor: "rgba(0,0,0,0)", title: { text: "Moving-average terms" } }),
      yaxis: axis({ type: "category", gridcolor: "rgba(0,0,0,0)", title: { text: "Autoregressive terms" } }),
      shapes: [{ type: "rect", xref: "x", yref: "y", x0: bq - 0.5, x1: bq + 0.5, y0: bp - 0.5, y1: bp + 0.5, line: { color: GOLD_HI, width: 3 } }],
      annotations: cellText,
      margin: { l: 70, r: 10 }
    });
    s0.appendChild(h("p", { class: "fig-text", text: "Chosen order: ARIMA(" + L.arima.order.join(", ") + ") with drift. Prophet's one setting, trend flexibility, was tuned the same way and came out at " + L.prophet.best + "." }));

    // --- Bayesian optimisation
    var s1 = fig(root, "Bayesian optimisation: " + L.tuning.lstm.trials.length + " trials per network" + (L.tuning.transformer ? ", " + L.tuning.transformer.trials.length + " for the Transformer" : ""),
      "Each dot is one trained network. The gold line is the best score so far. The dashed line is the naive forecast on the same validation data.");
    s1.appendChild(h("div", { class: "controls" }, [seg("Network", KINDS.map(function (k) { return { id: k, label: NAMES[k] }; }), kind, function (id) { kind = id; draw(); })]));
    var b1 = box(s1, 300);
    s1.appendChild(UI.legend([{ label: "One trial", color: BLUE, box: true }, { label: "Best so far", color: GOLD }]));
    var s2 = fig(root, "Which settings worked", "One line per trial, passing through the value it used for each setting. Brighter lines had lower validation error. Drag along any axis to filter.");
    var b2 = box(s2, 340);
    var s3 = fig(root, "Winning settings");
    var slot = h("div");
    s3.appendChild(slot);

    function draw() {
      var T = L.tuning[kind], tr = T.trials, best = [], cur = Infinity;
      tr.forEach(function (t) { cur = Math.min(cur, t.value); best.push(cur); });
      var xs = tr.map(function (t) { return t.n + 1; });
      var top = Math.max(naiveVal, Math.max.apply(null, tr.map(function (t) { return t.value; })));
      plot(b1, [
        { x: xs, y: tr.map(function (t) { return t.value; }), mode: "markers", marker: { color: BLUE, size: 9, line: { color: "#0a0e1d", width: 2 } }, name: "Trial", hovertemplate: "%{y:.3f}%" },
        { x: xs, y: best, mode: "lines", line: { color: GOLD, width: 2, shape: "hv" }, name: "Best so far", hovertemplate: "%{y:.3f}%" }
      ], {
        xaxis: axis({ title: { text: "Trial" }, dtick: 5 }), yaxis: axis({ title: { text: "Validation RMSE, %" }, range: [Math.min.apply(null, best) * 0.96, top * 1.04] }),
        shapes: [{ type: "line", xref: "paper", x0: 0, x1: 1, y0: naiveVal, y1: naiveVal, line: { color: HAZE, width: 1.5, dash: "dash" } }],
        annotations: [{ xref: "paper", x: 1, y: naiveVal, xanchor: "right", yanchor: "bottom", showarrow: false, text: "Naive " + num(naiveVal, 2), font: { color: HAZE, size: 12 } }]
      });

      var keys = Object.keys(tr[0].params);
      var dims = keys.map(function (k) {
        var v = tr.map(function (t) { return k === "lr" ? Math.log10(t.params[k]) : t.params[k]; });
        var d = { label: PARAM[k] || k, values: v };
        if (k === "lr") { d.tickvals = [-3.5, -3, -2.5, -2]; d.ticktext = ["0.0003", "0.001", "0.003", "0.01"]; d.range = [-3.55, -1.98]; }
        else if (k !== "dropout") { var u = v.filter(function (x, i) { return v.indexOf(x) === i; }).sort(function (a, b) { return a - b; }); d.tickvals = u; }
        return d;
      });
      dims.push({ label: "Validation RMSE", values: tr.map(function (t) { return t.value; }) });
      plot(b2, [{
        type: "parcoords", dimensions: dims,
        line: { color: tr.map(function (t) { return t.value; }), colorscale: [[0, "#e6ecff"], [0.35, "#7d92ff"], [1, "#232b5c"]], showscale: true,
          colorbar: { title: { text: "RMSE, %", font: { color: HAZE, size: 12 } }, tickfont: { color: HAZE }, outlinewidth: 0, thickness: 12 } },
        labelfont: { color: ICE, size: 12, family: FONT }, tickfont: { color: HAZE, size: 11, family: FONT }, rangefont: { color: "rgba(0,0,0,0)", size: 1 }
      }], { margin: { l: 60, r: 40, t: 56, b: 24 } });

      slot.textContent = "";
      slot.appendChild(table(["Network", "Validation RMSE", "Settings", "Tuning time"], KINDS.map(function (k) {
        var t = L.tuning[k];
        var txt = Object.keys(t.best).map(function (p) { return (SHORTP[p] || p) + " " + (p === "lr" ? t.best[p].toFixed(4) : p === "dropout" ? t.best[p].toFixed(2) : t.best[p]); }).join(", ");
        return { hot: k === kind, cells: [NAMES[k], num(t.val, 2), txt, num(t.seconds.tuning) + " s"] };
      }), "settings"));
    }
    draw();
  }

  /* =====================================================================
     4. Macro model
     ===================================================================== */
  function macro(root) {
    var L = window.LAB, M = L.macro;
    var LABEL = { gdp: "GDP growth", infl: "Inflation", unemp: "Unemployment", rate: "Interest rate" };
    var ids = M.names, shock = 3;
    var qs = []; for (var i = 0; i <= 16; i++) qs.push(i);

    var s1 = fig(root, "How a surprise moves through the system",
      "Pick a variable to shock. Each panel shows how one variable responds over the next four years, in percentage points, to a typical surprise in the one you picked. The shaded band is a 90% interval.");
    s1.appendChild(h("div", { class: "controls" }, [seg("Shock to", ids.map(function (id, j) { return { id: j, label: LABEL[id] }; }), shock, function (j) { shock = j; drawIrf(); })]));
    var grid = h("div", { class: "plot-grid" });
    s1.appendChild(grid);
    var cells = ids.map(function (id) {
      var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: LABEL[id] })]);
      var b = h("div", { class: "plot" }); b.style.height = "190px";
      c.appendChild(b); grid.appendChild(c);
      return b;
    });
    function drawIrf() {
      ids.forEach(function (id, r) {
        var mid = M.irf.map(function (st) { return st[r][shock]; }), lo = M.irf_lo.map(function (st) { return st[r][shock]; }), hi = M.irf_hi.map(function (st) { return st[r][shock]; });
        plot(cells[r], [
          { x: qs, y: hi, mode: "lines", line: { width: 0 }, hoverinfo: "skip" },
          { x: qs, y: lo, mode: "lines", line: { width: 0 }, fill: "tonexty", fillcolor: "rgba(125,146,255,0.16)", hoverinfo: "skip" },
          { x: qs, y: mid, mode: "lines", line: { color: BLUE, width: 2 }, name: LABEL[id], hovertemplate: "%{y:.2f} pp<extra></extra>" }
        ], {
          xaxis: axis({ title: { text: "Quarters after the shock" }, dtick: 4 }), yaxis: axis({ zeroline: true, zerolinecolor: AXIS, zerolinewidth: 1 }),
          margin: { l: 44, r: 12, t: 6, b: 40 }
        });
      });
    }
    drawIrf();
    s1.appendChild(h("p", { class: "fig-text", text: "VAR with " + M.lags + " lags chosen by AIC, " + M.nobs + " quarterly observations, stable. Shocks are one standard deviation, identified by ordering." }));

    // --- scenario
    var s2 = fig(root, "A what-if: interest rates jump",
      "The baseline is the model's own forecast from the end of the sample. The scenario adds a surprise move in the 3-month rate in the first quarter and follows it through.");
    var bp = 100, v = 2;
    var sl = UI.slider("mc-bp", "Rate surprise", -200, 200, 25, bp, function (x) { return (x > 0 ? "+" : "") + x + " basis points"; });
    s2.appendChild(h("div", { class: "controls" }, [sl.wrap, seg("Show", ids.map(function (id, j) { return { id: j, label: LABEL[id] }; }), v, function (j) { v = j; drawSc(); })]));
    var scStats = h("div", { class: "stats" });
    s2.appendChild(scStats);
    var b2 = box(s2, 320);
    s2.appendChild(UI.legend([{ label: "History", color: ICE }, { label: "Baseline forecast", color: BLUE }, { label: "With the rate surprise", color: GOLD }]));
    var fq = (function () {
      var y = +M.last_quarter.slice(0, 4), q = +M.last_quarter.slice(5), out = [];
      for (var k = 0; k < 12; k++) { q++; if (q > 4) { q = 1; y++; } out.push(y + "Q" + q); }
      return out;
    })();
    function drawSc() {
      var scale = (bp / 100) / M.irf[0][3][3];
      var base = M.forecast.map(function (row) { return row[v]; });
      var sc = base.map(function (b, k) { return b + scale * M.irf[k][v][3]; });
      var hist = M.history.map(function (row) { return row[v]; });
      var lastQ = M.history_quarters[M.history_quarters.length - 1], lastV = hist[hist.length - 1];
      var diff = sc.map(function (x, k) { return x - base[k]; }), big = 0;
      diff.forEach(function (d, k) { if (Math.abs(d) > Math.abs(diff[big])) big = k; });
      function signed(x) { return (x > 0 ? "+" : x < 0 ? "-" : "") + num(Math.abs(x), 2); }
      scStats.textContent = "";
      scStats.appendChild(stat(LABEL[ids[v]] + " in " + fq[11], num(base[11], 2) + "%", "baseline forecast"));
      scStats.appendChild(stat("With the surprise", num(sc[11], 2) + "%", signed(diff[11]) + " points against baseline"));
      scStats.appendChild(stat("Largest gap", signed(diff[big]) + " points", "in " + fq[big]));
      plot(b2, [
        { x: M.history_quarters, y: hist, mode: "lines", line: { color: ICE, width: 1.5 }, name: "History", hovertemplate: "%{y:.2f}%" },
        { x: [lastQ].concat(fq), y: [lastV].concat(base), mode: "lines", line: { color: BLUE, width: 2 }, name: "Baseline", hovertemplate: "%{y:.2f}%" },
        { x: [lastQ].concat(fq), y: [lastV].concat(sc), mode: "lines", line: { color: GOLD, width: 2 }, name: "Scenario", hovertemplate: "%{y:.2f}%" }
      ], {
        xaxis: axis({ type: "category", dtick: 4, tickangle: 0 }), yaxis: axis({ title: { text: LABEL[ids[v]] + ", %" } }), margin: { r: 70 },
        annotations: [{ x: fq[11], y: sc[11], xanchor: "left", xshift: 8, showarrow: false, text: num(sc[11], 2) + "%", font: { color: ICE, size: 12 } }]
      });
    }
    sl.input.addEventListener("input", function () { bp = +sl.input.value; sl.set(bp); drawSc(); });
    drawSc();

    // --- variance decomposition
    var s3 = fig(root, "What drives what",
      "After four years, the share of each variable's forecast uncertainty that traces back to surprises in each of the four. Rows sum to 100.");
    var tbl = table([""].concat(ids.map(function (id) { return "Shock to " + (id === "gdp" ? LABEL[id] : LABEL[id].toLowerCase()); })), ids.map(function (id, r) {
      return { cells: [LABEL[id]].concat(M.fevd[r][2].map(function (x) { return num(x * 100) + "%"; })) };
    }), "heat");
    Array.prototype.forEach.call(tbl.querySelectorAll("tbody tr"), function (trEl, r) {
      Array.prototype.forEach.call(trEl.querySelectorAll("td"), function (td, c) { td.style.background = "rgba(125,146,255," + (0.04 + 0.5 * M.fevd[r][2][c]).toFixed(3) + ")"; });
    });
    s3.appendChild(tbl);

    // --- Okun's law
    var ok = M.okun, x0 = Math.min.apply(null, ok.x), x1 = Math.max.apply(null, ok.x);
    var s4 = fig(root, "A relationship that holds up: Okun's law",
      "Replay the quarters from 1960 to 2009 to see the relationship form. Across the complete sample, a one point rise in annual growth is associated with a " + num(Math.abs(ok.slope), 2) + " point fall in the unemployment rate; the full-sample linear fit accounts for " + num(ok.r2 * 100) + "% of the variation.");
    window.OkunReplay.build(s4, ok);
  }

  /* =====================================================================
     5. Deployment: the model runs here
     ===================================================================== */
  function deploy(root, project) {
    var L = window.LAB, D = L.dates, m = L.deploy, sp = L.split;
    var s1 = fig(root, "Run the model",
      "Pick any month from 1990 onwards. Your browser feeds the model the " + m.lookback + " months before it and draws the 12-month forecast. The model was trained on data to December 1989 and has never seen these years.");
    var o = sp.val_end + 78;
    var sl = UI.slider("dp-origin", "Forecast from", sp.val_end, sp.test_end - L.h, 1, o, function (v) { return monthName(D[v]); });
    s1.appendChild(h("div", { class: "controls" }, [sl.wrap]));
    var stats = h("div", { class: "stats" });
    s1.appendChild(stats);
    var b = box(s1, 340);
    s1.appendChild(UI.legend([{ label: "Known at the forecast date", color: BLUE }, { label: "What happened next", color: ICE }, { label: "LSTM forecast, computed in your browser", color: GOLD }, { label: "Naive forecast", color: MUTE }]));
    var params = m.units * 4 + m.units * m.units * 4 + m.units * 4 + m.units * 12 + 12;

    function draw() {
      var hist = L.index.slice(0, o + 1), fc, t0 = performance.now(), runs = 40;
      for (var r = 0; r < runs; r++) fc = window.TinyLSTM.levels(m, hist);
      var ms = (performance.now() - t0) / runs;
      var a = o - 60, fx = D.slice(o, o + L.h + 1), act = L.index.slice(o, o + L.h + 1);
      var se = 0;
      for (var k = 0; k < L.h; k++) { var e = 100 * Math.log(fc[k] / act[k + 1]); se += e * e; }
      plot(b, [
        { x: D.slice(a, o + 1), y: L.index.slice(a, o + 1), mode: "lines", line: { color: BLUE, width: 2 }, name: "Known", hovertemplate: "%{y:.1f}" },
        { x: fx, y: fx.map(function () { return L.index[o]; }), mode: "lines", line: { color: MUTE, width: 1.5 }, name: "Naive", hovertemplate: "%{y:.1f}" },
        { x: fx, y: act, mode: "lines", line: { color: ICE, width: 1.5 }, name: "Actual", hovertemplate: "%{y:.1f}" },
        { x: fx, y: [L.index[o]].concat(fc), mode: "lines+markers", line: { color: GOLD, width: 2 }, marker: { size: 5, color: GOLD }, name: "LSTM", hovertemplate: "%{y:.1f}" }
      ], {
        yaxis: axis({ title: { text: "Index" } }),
        shapes: [{ type: "line", xref: "x", yref: "paper", x0: D[o], x1: D[o], y0: 0, y1: 1, line: { color: HAZE, width: 1.5, dash: "dash" } }],
        annotations: [{ x: D[o], y: 1, yref: "paper", yanchor: "bottom", xanchor: "right", showarrow: false, text: "Forecast date", font: { color: HAZE, size: 12 } }],
        margin: { t: 26 }
      });
      stats.textContent = "";
      stats.appendChild(stat("Forecast from", monthName(D[o])));
      stats.appendChild(stat("Time to compute", ms < 0.1 ? "under 0.1 ms" : num(ms, 2) + " ms", "on this device"));
      stats.appendChild(stat("Model size", num(params) + " weights", "LSTM, " + m.units + " units"));
      stats.appendChild(stat("Error on this forecast", num(Math.sqrt(se / L.h), 2) + "%", "RMSE over 12 months"));
    }
    sl.input.addEventListener("input", function () { o = +sl.input.value; sl.set(o); draw(); });
    draw();

    var s2 = fig(root, "The path to production", "Six stages take the model from an experiment to something that can be relied on. Select a stage to see what happens there.");
    UI.flow(s2, project);
  }

  /* =====================================================================
     6. Retrieval demo
     ===================================================================== */
  var STOP = "a an and are as at be but by for from has have how i in is it its of on or that the their this to was were what when which who will with you your do does did my me our not can about into than then them they there here use using used instead should would could".split(" ");
  function tokens(text) {
    return (text.toLowerCase().match(/[a-z0-9]+/g) || []).filter(function (w) { return STOP.indexOf(w) < 0 && w.length > 1; }).map(stem);
  }
  function stem(w) {
    if (w.length > 6 && /(ations|ation|ating|ated|ates|ate)$/.test(w)) return w.replace(/(ations|ation|ating|ated|ates|ate)$/, "at");
    if (w.length > 5 && /ing$/.test(w)) return w.slice(0, -3);
    if (w.length > 4 && /ed$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) return w.slice(0, -1);
    return w;
  }
  function corpus() {
    var S = window.SITE, L = window.LAB, out = [];
    function add(title, route, text) { if (text) out.push({ title: title, route: route, text: text }); }
    add("Home", "home", S.person.name + ". " + S.person.role + ". " + S.person.statement);
    S.about.paragraphs.forEach(function (p) { add("About", "about", p); });
    S.career.forEach(function (co) { co.roles.forEach(function (r) { add("Career", "career", r.title + " at " + co.company + ", " + r.dates + ". " + r.text); }); });
    S.education.forEach(function (e) { add("Education", "career", e.title + ", " + e.school + ", " + e.dates + ". " + e.note); });
    S.projects.forEach(function (p) {
      var route = "project-" + p.id;
      add(p.title, route, p.summary);
      (p.intro || []).forEach(function (t) { add(p.title, route, t); });
      (p.sections || []).forEach(function (sec) { add(p.title, route, sec.heading + ". " + (sec.text || (sec.list || []).join(" "))); });
      ((p.flow && p.flow.stages) || []).forEach(function (st) { add(p.title, route, st.label + ". " + st.detail); });
    });
    var Ld = S.leadership;
    add("Leadership", "leadership", Ld.capabilities.heading + ". " + Ld.capabilities.text);
    Ld.capabilities.items.forEach(function (c) { add("Leadership", "leadership", c.title + ". " + c.text + " Provided by: " + c.roles + "."); });
    Ld.team.roles.forEach(function (r) { add("Leadership", "leadership", r.title + ". " + r.text); });
    Ld.models.table.forEach(function (r) { add("Leadership", "leadership", Object.keys(r).map(function (k) { return r[k]; }).join(". ")); });
    Ld.setup.steps.forEach(function (st) { add("Leadership", "leadership", st.title + ". " + st.text); });
    Ld.flow.stages.forEach(function (st) { add("Leadership", "leadership", st.label + ". " + st.detail); });
    var Ai = S.aiChoices;
    add("MLOps and AI Ops", "ops", Ai.heading + ". " + Ai.text + " " + Ai.close);
    Ai.table.forEach(function (r) { add("MLOps and AI Ops", "ops", r.approach + ". Use it when: " + r.when + " Watch out for: " + r.watch); });
    Ai.stages.forEach(function (st) { add("MLOps and AI Ops", "ops", st.label + ". " + st.detail); });
    S.modelReview.items.forEach(function (i) { add("MLOps and AI Ops", "ops", S.modelReview.heading + ". " + i.text); });
    S.ops.cycles.forEach(function (c) { add("MLOps and AI Ops", "ops", c.heading + ". " + c.text); c.stages.forEach(function (st) { add("MLOps and AI Ops", "ops", st.label + ". " + st.detail); }); });
    S.ops.ladder.steps.forEach(function (st) { add("MLOps and AI Ops", "ops", st.title + ". " + st.text); });
    if (L) {
      L.findings.models.forEach(function (t) { add("Model comparison results", "project-bakeoff", t); });
      L.findings.cv.forEach(function (t) { add("Validation results", "project-validation", t); });
    }
    return out;
  }
  function buildIndex(docs) {
    var df = {}, total = 0;
    docs.forEach(function (d) {
      d.tok = tokens(d.title + " " + d.text); d.tf = {}; total += d.tok.length;
      d.tok.forEach(function (t) { d.tf[t] = (d.tf[t] || 0) + 1; });
      Object.keys(d.tf).forEach(function (t) { df[t] = (df[t] || 0) + 1; });
    });
    return { docs: docs, df: df, avg: total / docs.length };
  }
  function search(ix, query, k) {
    var q = tokens(query), N = ix.docs.length, K1 = 1.5, B = 0.75;
    var scored = ix.docs.map(function (d) {
      var s = 0;
      q.forEach(function (t) {
        var f = d.tf[t];
        if (!f) return;
        var idf = Math.log(1 + (N - ix.df[t] + 0.5) / (ix.df[t] + 0.5));
        s += idf * (f * (K1 + 1)) / (f + K1 * (1 - B + B * d.tok.length / ix.avg));
      });
      return { doc: d, score: s };
    }).filter(function (r) { return r.score > 0; }).sort(function (a, b) { return b.score - a.score; });
    return { hits: scored.slice(0, k), terms: q, matched: scored.length };
  }
  function rag(root, project) {
    var t0 = performance.now(), ix = buildIndex(corpus()), built = performance.now() - t0;
    var s1 = fig(root, "Ask this site a question",
      num(ix.docs.length) + " passages from these pages were indexed in your browser in " + num(built, 1) + " ms. Type a question to see which passages a retriever would hand to a language model.");
    var input = h("input", { type: "search", id: "rag-q", class: "rag-input", placeholder: "For example: how were the models validated?", autocomplete: "off" });
    var go = h("button", { class: "mini-btn", type: "submit", text: "Retrieve passages" });
    var form = h("form", { class: "rag-form" }, [h("label", { for: "rag-q", class: "rag-label", text: "Your question" }), h("div", { class: "rag-row" }, [input, go])]);
    s1.appendChild(form);
    var ideas = ["Which model had the lowest error?", "How were the forecasts validated?", "When should you fine-tune instead of using RAG?", "What did Nick do at Bertram Books?"];
    s1.appendChild(h("div", { class: "rag-ideas" }, ideas.map(function (q) {
      var b = h("button", { type: "button", class: "idea", text: q });
      b.addEventListener("click", function () { input.value = q; run(); });
      return b;
    })));
    var status = h("p", { class: "fig-text", "aria-live": "polite" });
    var out = h("ol", { class: "rag-hits" });
    s1.appendChild(status); s1.appendChild(out);

    function run() {
      var q = input.value.trim();
      out.textContent = "";
      if (!q) { status.textContent = "Type a question first."; return; }
      var a = performance.now(), res = search(ix, q, 3), took = performance.now() - a;
      if (!res.hits.length) { status.textContent = "No passage on this site shares a keyword with that question. Try different words. This is the weakness of keyword search that embeddings are added to fix."; return; }
      status.textContent = "Scored " + num(ix.docs.length) + " passages in " + num(took, 1) + " ms. " + num(res.matched) + " matched. The top " + res.hits.length + " would go to the language model as context:";
      var top = res.hits[0].score;
      res.hits.forEach(function (hit) {
        var body = h("p", { class: "rag-text" });
        hit.doc.text.split(/([A-Za-z0-9]+)/).forEach(function (part) {
          if (/^[A-Za-z0-9]+$/.test(part) && res.terms.indexOf(stem(part.toLowerCase())) >= 0) body.appendChild(h("mark", { text: part }));
          else body.appendChild(document.createTextNode(part));
        });
        var bar = h("span", { class: "rag-bar" }, [h("i")]);
        bar.firstChild.style.width = Math.round((hit.score / top) * 100) + "%";
        out.appendChild(h("li", { class: "rag-hit" }, [
          h("div", { class: "rag-meta" }, [h("a", { class: "link", href: "#" + hit.doc.route, text: hit.doc.title }), bar, h("span", { class: "rag-score", text: "score " + num(hit.score, 2) })]),
          body
        ]));
      });
    }
    form.addEventListener("submit", function (e) { e.preventDefault(); run(); });
    input.value = ideas[1];
    run();

    window.RagEval.mount(root, ix);
    var s2 = fig(root, "Where this sits in the full pipeline", "The search box covers the first three stages and the evaluation above covers the last. Select a stage to see what it does and what a production version adds.");
    UI.flow(s2, project);
  }

  /* =====================================================================
     7. Transformer: what attention looks at
     ===================================================================== */
  function attention(root) {
    var L = window.LAB, A = L.attention, n = A.lookback, O = L.origins, D = L.dates;
    var tr = L.models.filter(function (m) { return m.id === "transformer"; })[0];
    var stats = h("div", { class: "stats" }, [
      stat("Test error", num(tr.rmse, 2) + "%", "naive: " + num(L.models[0].rmse, 2) + "%"),
      stat("Validation error", num(tr.val, 2) + "%", "what it was chosen on"),
      stat("Seed range", num(Math.min.apply(null, tr.seed_rmse), 2) + " to " + num(Math.max.apply(null, tr.seed_rmse), 2), "three random seeds"),
      stat("Window", n + " months", "of history per forecast")
    ]);
    root.appendChild(stats);

    var s1 = fig(root, "Where the model looks before it forecasts",
      "Pick a forecast date. The top chart is the attention the final month pays to each month in its window. The bottom chart is what those months actually were. The dashed line is what even attention would look like.");
    var k = 24;
    var sl = UI.slider("at-origin", "Forecast date", 0, O.length - 1, 1, k, function (v) { return monthName(D[O[v]]); });
    s1.appendChild(h("div", { class: "controls" }, [sl.wrap]));
    var bA = box(s1, 230), bB = box(s1, 190);
    function growth(i) { return 100 * Math.log(L.index[i] / L.index[i - 1]); }
    function draw() {
      var o = O[k], xs = D.slice(o - n + 1, o + 1), w = A.rows[k], g = [];
      for (var i = o - n + 1; i <= o; i++) g.push(growth(i));
      plot(bA, [{ type: "bar", x: xs, y: w, marker: { color: GOLD }, hovertemplate: "%{x|%b %Y}: %{y:.1%} of attention<extra></extra>" }], {
        hovermode: "closest", bargap: 0.25, yaxis: axis({ title: { text: "Share of attention" }, tickformat: ".1%", rangemode: "tozero" }), margin: { t: 22 },
        shapes: [{ type: "line", xref: "paper", x0: 0, x1: 1, y0: 1 / n, y1: 1 / n, line: { color: HAZE, width: 1.5, dash: "dash" } }],
        annotations: [{ xref: "paper", x: 1, y: 1 / n, xanchor: "right", yanchor: "bottom", showarrow: false, text: "Even attention " + num(100 / n, 1) + "%", font: { color: HAZE, size: 12 } }]
      });
      plot(bB, [{ type: "bar", x: xs, y: g, marker: { color: BLUE }, hovertemplate: "%{x|%b %Y}: %{y:+.2f}%<extra></extra>" }], {
        hovermode: "closest", bargap: 0.25, yaxis: axis({ title: { text: "Monthly growth, %" }, zeroline: true, zerolinecolor: AXIS }), margin: { t: 8 }
      });
    }
    sl.input.addEventListener("input", function () { k = +sl.input.value; sl.set(k); draw(); drawFull(); });

    var s2 = fig(root, "On average, across all 57 forecasts", "The same weights averaged over every forecast in the test. Zero on the horizontal axis is the forecast date.");
    var back = []; for (var i = n - 1; i >= 0; i--) back.push(-i);
    plot(box(s2, 250), [{ type: "bar", x: back, y: A.mean, marker: { color: GOLD }, hovertemplate: "%{x} months: %{y:.1%}<extra></extra>" }], {
      hovermode: "closest", bargap: 0.25, xaxis: axis({ title: { text: "Months before the forecast date" } }), yaxis: axis({ title: { text: "Share of attention" }, tickformat: ".1%", rangemode: "tozero" }), margin: { t: 22 },
      shapes: [{ type: "line", xref: "paper", x0: 0, x1: 1, y0: 1 / n, y1: 1 / n, line: { color: HAZE, width: 1.5, dash: "dash" } }],
      annotations: [{ xref: "paper", x: 0, y: 1 / n, xanchor: "left", yanchor: "bottom", showarrow: false, text: "Even attention", font: { color: HAZE, size: 12 } }]
    });

    var s3 = fig(root, "The whole attention map", "Every month looking at every other month, for the forecast year containing the date chosen above. Each row is one month doing the looking, and each row sums to 100%. Brighter cells carry more weight.");
    var bF = box(s3, 440), capF = h("p", { class: "fig-text" });
    s3.appendChild(capF);
    function drawFull() {
      var key = String(Math.floor(k / 4) * 4), o = O[+key], lab = D.slice(o - n + 1, o + 1);
      plot(bF, [{ type: "heatmap", x: lab, y: lab, z: A.full[key], colorscale: [[0, "#0d1230"], [0.4, "#3f52c4"], [1, "#e6ecff"]],
        hovertemplate: "%{y|%b %Y} looking at %{x|%b %Y}: %{z:.1%}<extra></extra>", colorbar: { tickformat: ".1%", tickfont: { color: HAZE }, outlinewidth: 0, thickness: 12, len: 0.9 } }],
        { hovermode: "closest", xaxis: axis({ title: { text: "Month being looked at" }, gridcolor: "rgba(0,0,0,0)" }), yaxis: axis({ title: { text: "Month doing the looking" }, gridcolor: "rgba(0,0,0,0)", autorange: "reversed" }), margin: { l: 70, r: 10 } });
      capF.textContent = "Showing the model fitted in " + monthName(D[o]) + ".";
    }
    draw(); drawFull();
    findings(root, "What the run showed", L.findings.attention);
  }

  /* =====================================================================
     8. Diffusion: a forecast as a distribution
     ===================================================================== */
  /* ---------- TimeGrad results, from lab/timegrad.py ---------- */
  function timegrad(sec) {
    var F = window.FAN, panel = "fx", hz = 3;
    var LBL = { rw: "Random walk", boot: "Bootstrap of past days", tg: "TimeGrad" }, COL = { rw: MUTE, boot: BLUE, tg: GOLD };
    sec.appendChild(h("div", { class: "controls" }, [
      seg("Markets", [{ id: "fx", label: "Five exchange rates, tested 2019 to 2024" }, { id: "futures", label: "ES, NQ, gold and silver, tested 2022 to 2024" }], panel, function (id) { panel = id; draw(); }),
      seg("Horizon", F.fx.horizons.map(function (d, i) { return { id: i, label: d + (d === 1 ? " day" : " days") }; }), hz, function (i) { hz = i; draw(); })]));
    var b = box(sec, 360), note = h("p", { class: "fig-text" }); sec.appendChild(note);
    sec.appendChild(h("p", { class: "fig-text" }, [h("a", { class: "link", href: "#markets", text: "See the sampled paths as a fan on the markets page" })]));
    function draw() {
      var d = F[panel], D = d.codes.length;
      plot(b, ["rw", "boot", "tg"].map(function (m) {
        return { type: "bar", x: d.names, y: d.crps[m].map(function (r) { return r[hz]; }), name: LBL[m], marker: { color: COL[m] }, hovertemplate: "%{x}: %{y:.3f}%<extra>" + LBL[m] + "</extra>" };
      }), { barmode: "group", bargap: 0.28, hovermode: "closest", yaxis: axis({ title: { text: "CRPS at " + d.horizons[hz] + " days, % (lower is better)" } }), xaxis: axis({ type: "category" }),
        shapes: [{ type: "line", x0: D - 0.5, x1: D - 0.5, yref: "paper", y0: 0, y1: 1, line: { color: HAZE, width: 1, dash: "dash" } }],
        annotations: [{ x: D - 0.5, y: 1, yref: "paper", xanchor: "left", xshift: 6, yanchor: "top", showarrow: false, text: "ratios between markets", font: { color: HAZE, size: 11 } }] });
      function avg(m, a, e) { var s = 0; for (var i = a; i < e; i++) s += d.crps[m][i][hz]; return s / (e - a); }
      var single = (avg("tg", 0, D) / avg("boot", 0, D) - 1) * 100, sp = (avg("tg", D, d.names.length) / avg("boot", D, d.names.length) - 1) * 100, rwsp = (1 - avg("tg", D, d.names.length) / avg("rw", D, d.names.length)) * 100;
      note.textContent = d.n_origins + " forecast dates, " + d.settings.samples + " sampled paths each, model refitted every year on earlier data only. On single markets TimeGrad's " + d.horizons[hz] + "-day score is " + num(Math.abs(single), 0) + "% " + (single > 0 ? "worse" : "better") +
        " than a plain bootstrap of past days. On ratios between markets, where the joint structure matters, it is " + num(rwsp, 0) + "% better than a random walk that treats each market alone, and " + num(Math.abs(sp), 0) + "% " + (sp > 0 ? "worse" : "better") + " than the joint bootstrap. " +
        "It beat the bootstrap in " + d.years_won_vs_boot + " of " + d.years.length + " test years. The honest reading: on a handful of liquid markets with a few thousand days of history, a well-built simple method is very hard to beat, and the diffusion model's real advantage, flexible joint distributions across hundreds of series, has little room to show.";
    }
    draw();
    enhance(sec);
  }

  function diffusion(root) {
    var L = window.LAB, F = L.diffusion, O = L.origins, D = L.dates, MAG = "#e24d8b";
    var M = F.metrics;
    root.appendChild(h("div", { class: "stats" }, [
      stat("90% range held the outcome", num(M.diffusion.cov90 * 100) + "%", "ARIMA: " + num(M.arima.cov90 * 100) + "%"),
      stat("50% range held the outcome", num(M.diffusion.cov50 * 100) + "%", "ARIMA: " + num(M.arima.cov50 * 100) + "%"),
      stat("CRPS, lower is better", num(M.diffusion.crps, 2), "ARIMA: " + num(M.arima.crps, 2)),
      stat("Point error", num(M.diffusion.rmse, 2) + "%", "ARIMA: " + num(M.arima.rmse, 2) + "%")
    ]));

    // --- denoising
    var sn = F.snapshots, o0 = O[sn.origin];
    var s1 = fig(root, "From noise to forecasts",
      "Forty paths for one forecast, made in " + monthName(D[o0]) + ". They start as pure noise. At each step the model removes a little of it, guided by the " + F.lookback + " months before. Move the slider or press play.");
    var step = 0, timer = null;
    var sl = UI.slider("df-step", "Denoising", 0, sn.steps.length - 1, 1, step, function (v) { return sn.steps[v] === 0 ? "finished" : sn.steps[v] + " steps left"; });
    var play = h("button", { class: "mini-btn", type: "button", text: "Play" });
    s1.appendChild(h("div", { class: "controls" }, [sl.wrap, play]));
    var b1 = box(s1, 340);
    s1.appendChild(UI.legend([{ label: "History", color: BLUE }, { label: "Paths being denoised", color: GOLD }, { label: "What happened", color: ICE }]));
    var fx0 = D.slice(o0, o0 + L.h + 1), a0 = o0 - 36;
    var finalP = sn.paths[sn.paths.length - 1], lo0 = Infinity, hi0 = -Infinity;
    finalP.forEach(function (p) { p.forEach(function (v) { lo0 = Math.min(lo0, v); hi0 = Math.max(hi0, v); }); });
    L.index.slice(a0, o0 + L.h + 1).forEach(function (v) { lo0 = Math.min(lo0, v); hi0 = Math.max(hi0, v); });
    var pad0 = (hi0 - lo0) * 0.6;
    function drawNoise() {
      var xs = [], ys = [];
      sn.paths[step].forEach(function (p) { xs = xs.concat(fx0, [null]); ys = ys.concat([L.index[o0]], p, [null]); });
      var traces = [
        { x: xs, y: ys, mode: "lines", line: { color: GOLD, width: 1 }, opacity: 0.55, hoverinfo: "skip", connectgaps: false },
        { x: D.slice(a0, o0 + 1), y: L.index.slice(a0, o0 + 1), mode: "lines", line: { color: BLUE, width: 2 }, hovertemplate: "%{y:.1f}<extra>History</extra>" }
      ];
      if (sn.steps[step] === 0) traces.push({ x: fx0, y: L.index.slice(o0, o0 + L.h + 1), mode: "lines", line: { color: ICE, width: 2 }, hovertemplate: "%{y:.1f}<extra>Actual</extra>" });
      plot(b1, traces, { hovermode: "closest", yaxis: axis({ title: { text: "Index" }, range: [lo0 - pad0, hi0 + pad0] }) });
    }
    sl.input.addEventListener("input", function () { step = +sl.input.value; sl.set(step); drawNoise(); });
    play.addEventListener("click", function () {
      if (timer) { clearInterval(timer); timer = null; play.textContent = "Play"; return; }
      play.textContent = "Pause";
      if (step >= sn.steps.length - 1) step = -1;
      timer = setInterval(function () {
        step++; sl.input.value = step; sl.set(step); drawNoise();
        if (step >= sn.steps.length - 1) { clearInterval(timer); timer = null; play.textContent = "Play"; }
      }, 700);
      timers.push(timer);
    });
    drawNoise();
    if(window.DemoPlayback)window.DemoPlayback.bind(b1,play,s1);

    // --- fan chart explorer
    var s2 = fig(root, "A forecast as a range", "Two hundred sampled futures, summarised. The darker band holds the middle half of them and the lighter band nine in ten. The dashed lines are ARIMA's own 90% range for the same forecast.");
    var k = 30;
    var sl2 = UI.slider("df-origin", "Forecast date", 0, O.length - 1, 1, k, function (v) { return monthName(D[O[v]]); });
    s2.appendChild(h("div", { class: "controls" }, [sl2.wrap]));
    var b2 = box(s2, 360);
    s2.appendChild(UI.legend([{ label: "History", color: BLUE }, { label: "Median of the sampled futures", color: GOLD }, { label: "Middle 50% and 90% of them", color: GOLD, box: true, opacity: 0.35 }, { label: "ARIMA 90% range", color: HAZE }, { label: "What happened", color: ICE }]));
    function drawFan() {
      var o = O[k], a = o - 48, fx = D.slice(o, o + L.h + 1), q = F.quantiles[k], st = L.index[o];
      function row(i) { return [st].concat(q[i]); }
      var xs = [], ys = [];
      F.paths[k].forEach(function (p) { xs = xs.concat(fx, [null]); ys = ys.concat([st], p, [null]); });
      plot(b2, [
        { x: fx, y: row(4), mode: "lines", line: { width: 0 }, hoverinfo: "skip" },
        { x: fx, y: row(0), mode: "lines", line: { width: 0 }, fill: "tonexty", fillcolor: "rgba(189,147,60,0.16)", hoverinfo: "skip" },
        { x: fx, y: row(3), mode: "lines", line: { width: 0 }, hoverinfo: "skip" },
        { x: fx, y: row(1), mode: "lines", line: { width: 0 }, fill: "tonexty", fillcolor: "rgba(189,147,60,0.24)", hoverinfo: "skip" },
        { x: xs, y: ys, mode: "lines", line: { color: GOLD, width: 0.8 }, opacity: 0.35, hoverinfo: "skip", connectgaps: false },
        { x: fx, y: [st].concat(F.arima_band.lo[k]), mode: "lines", line: { color: HAZE, width: 1.5, dash: "dash" }, hoverinfo: "skip" },
        { x: fx, y: [st].concat(F.arima_band.hi[k]), mode: "lines", line: { color: HAZE, width: 1.5, dash: "dash" }, hoverinfo: "skip" },
        { x: D.slice(a, o + 1), y: L.index.slice(a, o + 1), mode: "lines", line: { color: BLUE, width: 2 }, name: "History", hovertemplate: "%{y:.1f}<extra>History</extra>" },
        { x: fx, y: row(2), mode: "lines", line: { color: GOLD, width: 2 }, name: "Median", hovertemplate: "%{y:.1f}<extra>Median</extra>" },
        { x: fx, y: L.index.slice(o, o + L.h + 1), mode: "lines", line: { color: ICE, width: 2 }, name: "Actual", hovertemplate: "%{y:.1f}<extra>Actual</extra>" }
      ], { hovermode: "closest", yaxis: axis({ title: { text: "Index" } }) });
    }
    sl2.input.addEventListener("input", function () { k = +sl2.input.value; sl2.set(k); drawFan(); });
    drawFan();

    // --- calibration and CRPS
    var s3 = fig(root, "Is the uncertainty honest?", "For each nominal range, how often the outcome actually fell inside it across the whole test. A perfectly calibrated forecaster sits on the dashed diagonal. Above it, ranges are too wide. Below it, too narrow.");
    var g3 = h("div", { class: "plot-grid" }); s3.appendChild(g3);
    var cA = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: "Coverage: promised against delivered" })]), pA = h("div", { class: "plot" }); pA.style.height = "300px"; cA.appendChild(pA); g3.appendChild(cA);
    var cB = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: "CRPS by months ahead" })]), pB = h("div", { class: "plot" }); pB.style.height = "300px"; cB.appendChild(pB); g3.appendChild(cB);
    var series = [["diffusion", "Diffusion", GOLD], ["arima", "ARIMA", BLUE], ["naive", "Random walk", MAG]];
    var lv = F.levels.map(function (p) { return p * 100; }), hs = [];
    for (var i = 1; i <= L.h; i++) hs.push(i);
    plot(pA, [{ x: [0, 100], y: [0, 100], mode: "lines", line: { color: HAZE, width: 1.5, dash: "dash" }, hoverinfo: "skip" }].concat(series.map(function (sr) {
      return { x: lv, y: M[sr[0]].calib.map(function (v) { return v * 100; }), mode: "lines+markers", name: sr[1], line: { color: sr[2], width: 2 }, marker: { size: 7, color: sr[2], line: { color: "#0a0e1d", width: 2 } }, hovertemplate: "%{y:.0f}%" };
    })), { xaxis: axis({ title: { text: "Promised coverage, %" }, range: [0, 100], dtick: 20 }), yaxis: axis({ title: { text: "Delivered, %" }, range: [0, 102], dtick: 20 }), margin: { l: 50, r: 12, t: 8, b: 44 } });
    plot(pB, series.map(function (sr) {
      return { x: hs, y: M[sr[0]].crps_h, mode: "lines", name: sr[1], line: { color: sr[2], width: 2 }, hovertemplate: "%{y:.2f}" };
    }), { xaxis: axis({ title: { text: "Months ahead" }, dtick: 2 }), yaxis: axis({ rangemode: "tozero" }), margin: { l: 40, r: 12, t: 8, b: 44 } });
    s3.appendChild(UI.legend(series.map(function (sr) { return { label: sr[1], color: sr[2] }; }).concat([{ label: "Perfect calibration", color: HAZE }])));
    s3.appendChild(table(["Forecaster", "CRPS", "50% range held", "90% range held", "Point RMSE"], series.map(function (sr) {
      var m = M[sr[0]];
      return { hot: sr[0] === "diffusion", cells: [sr[1], num(m.crps, 2), num(m.cov50 * 100) + "%", num(m.cov90 * 100) + "%", num(m.rmse, 2) + "%"] };
    })));
    var sTG = fig(root, "TimeGrad: joint futures for several markets at once",
      "The model above draws a whole 12-month path for one series in a single pass. TimeGrad (Rasul and colleagues, 2021) works differently. A recurrent network reads the recent history of several series together and keeps a running summary. A diffusion model, conditioned on that summary, turns noise into one plausible next day for all of them at once. That day is fed back in and the process repeats, so every sampled path is a coherent joint future.");
    loadScript("data/fan-data.js").then(function () { if (sTG.isConnected) timegrad(sTG); }).catch(function () {});
    findings(root, "What the run showed", L.findings.diffusion);
  }

  /* shared with markets.js */
  window.LabKit = { plot: plot, axis: axis, fig: fig, box: box, seg: seg, table: table, stat: stat, findings: findings, loadScript: loadScript, monthName: monthName,
    enhance: enhance, scaled: scaled, retrieve: retrieve, rag: { corpus: corpus, buildIndex: buildIndex, search: search, tokens: tokens, stem: stem },
    addTimer: function (t) { timers.push(t); },
    PLOTLY_URL: PLOTLY_URL, colors: { BLUE: BLUE, GOLD: GOLD, GOLD_HI: GOLD_HI, ICE: ICE, HAZE: HAZE, MUTE: MUTE, GRID: GRID, AXIS: AXIS }, FONT: FONT };

  function vision(root) { window.Vision.build(root); }
  var builders = { "lab-decisions": function (root) { window.DecisionLab.build(root); }, "lab-forecast-frontier": function (root) {
      var official = h("div", { class: "research-anchor", tabindex: "-1" }), teaching = h("div", { class: "research-anchor", tabindex: "-1" });
      var walkthrough = h("div", { class: "research-anchor", tabindex: "-1" });
      var jumpOfficial = h("button", { type: "button", text: "Official model runs ↓" }), jumpTeaching = h("button", { type: "button", text: "Hands-on explanations ↓" });
      var jumpWalkthrough = h("button", { type: "button", text: "How the models work ↓" });
      root.appendChild(h("nav", { class: "research-jumps", "aria-label": "Forecasting lab sections" }, [jumpOfficial, jumpTeaching, jumpWalkthrough]));
      root.appendChild(official); root.appendChild(teaching); root.appendChild(walkthrough);
      [[jumpOfficial, official], [jumpTeaching, teaching]].forEach(function (pair) { pair[0].addEventListener("click", function () { pair[1].focus({ preventScroll: true }); pair[1].scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" }); }); });
      window.OfficialForecast.build(official); window.ForecastFrontier.build(teaching);
      jumpWalkthrough.addEventListener("click", function () { walkthrough.focus({ preventScroll: true }); walkthrough.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" }); });
      window.ForecastWalkthrough.build(walkthrough);
      window.ForecastWalkthrough.selectModel("freta");
      root.addEventListener("forecast-model-select", function (event) { if (event.detail) window.ForecastWalkthrough.selectModel(event.detail.id); });
      root.addEventListener("forecast-walkthrough:modelselect", function (event) { if (event.detail && window.ForecastFrontier.selectModel) window.ForecastFrontier.selectModel(event.detail.id); });
    }, "lab-vision-frontier": function (root) {
      var footage=h("section",{class:"research-anchor real-footage-slot",tabindex:"-1","aria-label":"Real driving footage and recorded detections"});
      var jumpFootage=h("button",{type:"button",text:"Real road footage ↓"});
      var driving = h("section", { class: "research-anchor", tabindex: "-1", "aria-label": "Driving perception simulation" });
      var research = h("section", { class: "research-anchor", tabindex: "-1", "aria-label": "Inside the five vision models" });
      var jumpDriving = h("button", { type: "button", text: "Change speed and braking ↓" });
      var jumpModels = h("button", { type: "button", text: "Inside the models ↓" });
      root.appendChild(h("nav", { class: "research-jumps", "aria-label": "Vision lab sections" }, [jumpFootage, jumpDriving, jumpModels]));
      root.appendChild(footage); root.appendChild(driving); root.appendChild(research);
      [[jumpFootage, footage], [jumpDriving, driving], [jumpModels, research]].forEach(function (pair) {
        pair[0].addEventListener("click", function () { pair[1].focus({ preventScroll: true }); pair[1].scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" }); });
      });
      root.addEventListener("vision-model-select", function (event) {
        if (event.detail && window.VisionFrontier.selectModel) window.VisionFrontier.selectModel(event.detail.id);
      });
      if(window.RealDrivingLab)window.RealDrivingLab.mount(footage);
      window.DrivingLab.build(driving);
      window.VisionFrontier.build(research);
    }, "lab-sentiment": function (root) {
      var a = h("div", { class: "rv-root" }), b = h("div", { class: "sn-root" }); root.appendChild(a); root.appendChild(b);
      window.Reviews.mount(a, function () {
        fig(b, "The same toolkit on forum discussion", "Reviews arrive with a rating attached. Forum comments do not, so the model below was trained on Reddit comments that people labelled by hand. It supplies the emotion reading above, and it will score a discussion of your own: one comment, a thread split by the company each sentence is about, or a whole file.");
        window.Senti.build(b);
      });
    }, "lab-mixed": function (root) { window.Dist.build(root); }, "lab-vision": vision, "lab-validation": validation, "lab-models": function(root){var comparison=h("div",{class:"matched-comparison-slot"}),legacy=h("div",{id:"comparison-legacy"});root.appendChild(comparison);root.appendChild(legacy);window.ForecastComparison.mount(comparison);models(legacy);}, "lab-tuning": tuning, "lab-macro": macro, "lab-deploy": deploy, "lab-rag": rag, "lab-attention": attention, "lab-diffusion": diffusion };

  window.Lab = {
    has: function (type) { return !!builders[type]; },
    mount: function (type, root, project) {
      var mine = ++token;
      if (type === "lab-decisions" || type === "lab-forecast-frontier" || type === "lab-vision-frontier") {
        builders[type](root, project || {});
        return;
      }
      if (type === "lab-vision") {
        var studio = h("div", { class: "digit-studio-slot" });
        var legacy = h("div", { class: "mnist-studio-slot" });
        var studios=h("nav",{class:"research-jumps","aria-label":"Choose a vision studio"});
        [["Digit diffusion and editable layers",studio],["Original MNIST drawing and CNN",legacy]].forEach(function(pair){pair[1].tabIndex=-1;var jump=h("button",{class:"mini-btn",type:"button",text:pair[0]});jump.addEventListener("click",function(){pair[1].scrollIntoView({behavior:still?"auto":"smooth",block:"start"});pair[1].focus({preventScroll:true});});studios.appendChild(jump);});
        root.appendChild(studios);
        root.appendChild(studio);
        root.appendChild(legacy);
        window.DigitLab.build(studio);
        legacy.appendChild(h("h2", { class: "section-title", text: "The MNIST recognition lab" }));
        root = legacy;
      }
      var status = h("p", { class: "muted lab-status", text: "Loading the charts." });
      root.appendChild(status);
      var needs = [loadScript("data/lab-data.js"), loadScript("js/tiny-lstm.js")];
      if (type !== "lab-rag") needs.push(loadScript(PLOTLY_URL));
      Promise.all(needs).then(function () {
        if (mine !== token || !root.isConnected) return;
        root.removeChild(status);
        builders[type](root, project || {});
        enhance(root);
      }).catch(function () {
        status.textContent = "The charts could not load. They need an internet connection to fetch the Plotly library. Reload the page to try again.";
      });
    },
    cleanup: function () {
      token++;
      if (window.TimelinePlayer) window.TimelinePlayer.cleanup();
      plots.forEach(function (p) { p._timelineDisposed = true; });
      timers.forEach(clearInterval); timers = [];
      if (window.Plotly) plots.forEach(function (p) { function purge() { try { window.Plotly.purge(p); } catch (e) {} } if (p._timelineRender) p._timelineRender.then(purge, purge); else purge(); });
      plots = [];
    }
  };
})();
