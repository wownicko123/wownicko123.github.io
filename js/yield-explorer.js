/* US Treasury curve explorer. Monthly observations only; missing rates stay missing. */
(function () {
  "use strict";
  var active = null, dataPromise = null;
  var BLUE = "#8ea8ff", GOLD = "#e7c67c", PINK = "#ee8ba9", GREEN = "#75d1bd";
  var NS = "http://www.w3.org/2000/svg";
  function valid(v) { return typeof v === "number" && Number.isFinite(v); }
  function spread(row, long, short) { return row && valid(row[long]) && valid(row[short]) ? (row[long] - row[short]) * 100 : null; }
  function breadth(row) {
    var inverted = 0, available = 0;
    for (var l = 1; l < row.length; l++) for (var s = 0; s < l; s++) {
      var v = spread(row, l, s);
      if (v !== null) { available++; if (v < -1e-8) inverted++; }
    }
    return { inverted: inverted, available: available, percent: available ? inverted / available * 100 : null };
  }
  function adjacent(a, b) { return (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)) === 1; }
  function statistics(values, dates, start, end, selected) {
    var observed = 0, inverted = 0, longest = 0, run = 0, deepest = null, sum = 0, episodes = 0;
    for (var i = start; i <= end; i++) {
      var v = values[i], cont = i > start && adjacent(dates[i - 1], dates[i]);
      if (!cont) run = 0;
      if (valid(v)) {
        observed++; deepest = deepest === null ? v : Math.min(deepest, v);
        if (v < -1e-8) { inverted++; sum += v; if (!run) episodes++; run++; longest = Math.max(longest, run); }
        else run = 0;
      } else run = 0;
    }
    var currentRun = 0;
    for (var j = selected; j >= start && valid(values[j]) && values[j] < -1e-8; j--) {
      if (j !== selected && !adjacent(dates[j], dates[j + 1])) break;
      currentRun++;
    }
    return { observed: observed, missing: end - start + 1 - observed, inverted: inverted,
      percent: observed ? inverted / observed * 100 : null, longest: longest, deepest: deepest,
      meanInversion: inverted ? sum / inverted : null, episodes: episodes, currentRun: currentRun };
  }
  function factors(row, ix) {
    var a = row[ix["2y"]], b = row[ix["5y"]], c = row[ix["10y"]];
    if (![a, b, c].every(valid)) return null;
    return { level: (a + b + c) / 3, slope: (c - a) * 100, curvature: (2 * b - a - c) * 100 };
  }
  function escape(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(v, digits) { return valid(v) ? v.toFixed(digits === undefined ? 1 : digits) : "Unavailable"; }
  function sign(v, digits) { return valid(v) ? (v > 0 ? "+" : "") + fmt(Math.abs(v) < 1e-8 ? 0 : v, digits) : "Unavailable"; }
  function month(s) { return new Date(s + "-01T12:00:00Z").toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }); }
  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === "text") n.textContent = attrs[k]; else n.setAttribute(k, attrs[k]); });
    (children || []).forEach(function (c) { n.appendChild(c); }); return n;
  }
  function svgEl(tag, attrs, parent, text) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text !== undefined) n.textContent = text;
    if (parent) parent.appendChild(n); return n;
  }
  function svgBase(host, label, width, height) {
    host.textContent = "";
    return svgEl("svg", { viewBox: "0 0 " + width + " " + height, role: "img", "aria-label": label }, host);
  }
  function linePath(points) { var pen = false; return points.map(function (p) { if (!p) { pen = false; return ""; } var s = (pen ? "L" : "M") + p[0].toFixed(2) + "," + p[1].toFixed(2); pen = true; return s; }).join(" "); }
  function range(values, includeZero) {
    var v = values.filter(valid); if (includeZero) v.push(0);
    if (!v.length) return [-1, 1]; var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), pad = Math.max((hi - lo) * .13, .15);
    return [lo - pad, hi + pad];
  }
  function loadData() {
    if (window.YIELD_CURVES) return Promise.resolve(window.YIELD_CURVES);
    if (!dataPromise) dataPromise = new Promise(function (resolve, reject) {
      var script = el("script", { src: "data/yield-curves.js" });
      script.onload = function () { if (window.YIELD_CURVES) resolve(window.YIELD_CURVES); else reject(new Error("The Treasury data file did not contain observations.")); };
      script.onerror = function () { dataPromise = null; reject(new Error("The Treasury data file could not be loaded.")); };
      document.head.appendChild(script);
    });
    return dataPromise;
  }
  function stylesheet() {
    if (!document.getElementById("yield-explorer-css")) document.head.appendChild(el("link", { id: "yield-explorer-css", rel: "stylesheet", href: "css/yield-explorer.css" }));
  }
  function cleanup() { if (active) { active.destroy(); active = null; } }
  async function build(root) {
    cleanup(); stylesheet();
    var session = { cancelled: false, destroy: function () { session.cancelled = true; } }; active = session;
    root.classList.add("yc-root"); root.innerHTML = '<p class="yc-note">Loading observed US Treasury curves…</p>';
    var data;
    try { data = await loadData(); }
    catch (error) { if (!session.cancelled) root.textContent = error.message + " No replacement or synthetic rates are shown."; return; }
    if (session.cancelled) return;
    if (!Array.isArray(data.dates) || !data.dates.length || !Array.isArray(data.maturities) || !Array.isArray(data.yields) || data.yields.length !== data.dates.length) {
      root.textContent = "Treasury observations are incomplete. No replacement or synthetic rates are shown."; return;
    }
    var dates = data.dates, mats = data.maturities, rows = data.yields, n = dates.length, ix = {};
    mats.forEach(function (m, i) { ix[m.id] = i; });
    var pairs = [];
    mats.forEach(function (m, l) { mats.slice(0, l).forEach(function (_, s) { pairs.push({ long: l, short: s, id: l + ":" + s, label: mats[l].id + " − " + mats[s].id }); }); });
    var state = { selected: n - 1, compare: Math.max(0, n - 13), start: Math.max(0, n - 120), end: n - 1,
      long: ix["10y"] === undefined ? mats.length - 1 : ix["10y"], short: ix["2y"] === undefined ? 0 : ix["2y"],
      xPair: (ix["10y"] || 0) + ":" + (ix["2y"] || 0), yPair: (ix["5y"] || 0) + ":" + (ix["3m"] || 0),
      view: "spreads", speed: 3, playing: false, timer: null, destroyed: false, visible: false, manualPause: false, autoStarted: false };
    var motion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false }, observer = null;
    var allBreadth = rows.map(breadth), allFactors = rows.map(function (r) { return factors(r, ix); });
    var lastWindowKey = "", lastPlotKey = "", plotVersion = 0, plotReady = false, plotRunning = false, plotQueued = false, mountedPlot = false, plotClickBound = false;
    root.innerHTML = '<div class="yc-heading"><div><p class="yc-eyebrow">The term structure · observed monthly Treasury rates</p><h2>Explore the curve, one month at a time</h2></div><span class="yc-data-badge"></span></div>' +
      '<p class="yc-intro">Choose any two maturities, look across all 45 spreads, and replay the shape of the curve. Every view follows the same selected month. Negative spreads mean the longer maturity yields less.</p><p class="yc-note yc-source-line" data-yc="source-line"></p>' +
      '<div class="yc-controls"><label>Long maturity<select data-yc="long"></select></label><label>Short maturity<select data-yc="short"></select></label><label>Compare with<select data-yc="compare"></select></label><label>Analysis window<select data-yc="window"><option value="60">Last 5 years</option><option value="120" selected>Last 10 years</option><option value="2000">Since 2000</option><option value="all">Full record</option><option value="custom">Custom dates</option></select></label><label>Window start<select data-yc="start"></select></label><label>Window end<select data-yc="end"></select></label></div>' +
      '<div class="yc-pair-presets" aria-label="Common yield spreads"></div>' +
      '<div class="yc-replay"><div class="yc-transport"><button type="button" data-yc="reset" aria-label="Reset to window start">↤ Start</button><button type="button" data-yc="previous" aria-label="Previous month">←</button><button type="button" data-yc="play" aria-pressed="false">Play</button><button type="button" data-yc="next" aria-label="Next month">→</button><label>Speed<select data-yc="speed"><option value="1">1 month / sec</option><option value="3" selected>3 months / sec</option><option value="6">6 months / sec</option></select></label></div><div class="yc-scrubber"><label for="yc-month-range">Selected month <output data-yc="selected-label" for="yc-month-range"></output></label><input id="yc-month-range" data-yc="scrub" type="range" step="1" aria-label="Selected Treasury month"><div class="yc-range-labels"><span data-yc="from-label"></span><span data-yc="to-label"></span></div></div></div>' +
      '<p class="yc-note yc-replay-note"><strong data-yc="playback-status"></strong> Replay moves the gold cursor; history and summary statistics cover the full analysis window. It cycles while visible. Pause keeps it stopped until you press Play. Arrow keys on the month slider step one month.</p>' +
      '<div class="yc-stats" data-yc="stats"></div><p class="yc-analysis" data-yc="analysis"></p>' +
      '<div class="yc-two"><section class="yc-panel"><div class="yc-panel-heading"><h3>Curve snapshot</h3><span>Yield · % per year</span></div><div data-yc="curve" class="yc-svg"></div><p class="yc-legend"><span class="yc-gold">● Selected month</span><span class="yc-blue">┄ Comparison month</span><span>Maturity axis uses a log scale</span></p><p class="yc-note" data-yc="curve-note"></p></section>' +
      '<section class="yc-panel"><div class="yc-panel-heading"><h3 data-yc="history-title">Selected spread</h3><span>Basis points · 100 bp = 1 percentage point</span></div><div data-yc="history" class="yc-svg yc-clickable"></div><p class="yc-legend"><span class="yc-pink">● Below zero: inversion</span><span class="yc-gold">│ Selected month</span><span>Click the history to move the cursor</span></p><p class="yc-note" data-yc="history-note"></p></section></div>' +
      '<section class="yc-panel yc-matrix-panel"><div class="yc-panel-heading"><h3>Every maturity pair</h3><span data-yc="matrix-date"></span></div><p class="yc-note">Rows are the longer maturity; columns are the shorter. Select a cell to inspect its history. Pink is inverted, teal is positive; each cell also shows the signed spread in bp.</p><div class="yc-table-scroll" tabindex="0" role="region" aria-label="All maturity spreads; scroll horizontally on smaller screens"><table class="yc-matrix" data-yc="matrix"></table></div><p class="yc-note" data-yc="breadth-note"></p></section>' +
      '<section class="yc-panel yc-dimensional"><div class="yc-panel-heading"><h3>A multidimensional view</h3><span>Explore relationships, shape and time</span></div><div class="yc-dimension-controls"><label>View<select data-yc="view"><option value="spreads">Two spreads + inversion breadth</option><option value="surface">3D · time × maturity × yield</option><option value="factors">3D · level × slope × curvature</option></select></label><label data-yc="x-label">Horizontal spread<select data-yc="x-pair"></select></label><label data-yc="y-label">Vertical spread<select data-yc="y-pair"></select></label></div><p class="yc-note" data-yc="dimension-note"></p><div data-yc="scatter" class="yc-svg yc-scatter"></div><div data-yc="plot3d" class="yc-plot3d" hidden></div><p class="yc-note" data-yc="dimension-status" role="status"></p><div class="yc-color-key"><span>0% inverted pairs</span><span class="yc-color-ramp"></span><span>100% inverted pairs</span><span class="yc-gold">◎ Selected month</span></div></section>' +
      '<details class="yc-details"><summary>Selected-month numbers and data coverage</summary><div class="yc-table-scroll"><table data-yc="coverage" class="yc-coverage"></table></div></details>' +
      '<details class="yc-details"><summary>How to read this explorer · definitions and sources</summary><div class="yc-method"><p><strong>Spreads:</strong> longer-maturity par yield minus shorter-maturity par yield, multiplied by 100 to give basis points. A negative value is an inversion; zero is flat. These are nominal Treasury par yields, not zero-coupon yields, forward rates, bond returns or inflation-adjusted yields.</p><p><strong>Monthly aggregation:</strong> arithmetic mean of published daily observations for each maturity. A monthly yield is shown only when that maturity is observed on every published date in the month, so displayed spreads compare the same dates. The final month contains observations only through the stated data date. Missing or incompletely observed maturities remain gaps. Counts and unrounded values are included in the download.</p><p><strong>Window statistics:</strong> inversion frequency divides inverted months by months with both selected maturities observed. Missing months break consecutive runs. Longest run, lowest spread, average inversion and episodes are measured only inside the chosen window; runs crossing its boundary are truncated. A run is a contiguous sequence of negative monthly means, not a daily-duration estimate.</p><p><strong>Inversion breadth:</strong> inverted longer-minus-shorter pairs divided by all pairs with two observed maturities in that month. The denominator changes when rates are missing. Ten available maturities give 45 pairs; these pairs overlap and are not independent signals.</p><p><strong>Three curve factors:</strong> level = mean of 2y, 5y and 10y yields (%); slope = 10y − 2y (bp); curvature = 2 × 5y − 2y − 10y (bp). Positive curvature places the 5y yield above the average of 2y and 10y. These are transparent summaries, not fitted principal components.</p><p><strong>Interpretation:</strong> a wider longer-minus-shorter spread is steepening; a narrower spread is flattening, even while the curve remains inverted. The movement of each leg distinguishes changes driven by falling short rates from changes driven by rising long rates. Yield spreads reflect several influences; they do not establish a cause or a guaranteed recession or investment return.</p><p><strong>Comparability:</strong> the Treasury discontinued the 30-year constant-maturity series in 2002 and resumed it in 2006. Treasury changed its yield-curve methodology on 6 December 2021. Both affect interpretation of long historical comparisons. No missing rates are interpolated here.</p><p><a href="https://home.treasury.gov/resource-center-data-chart-center/interest-rates/pages/textview?type=daily_treasury_yield_curve" target="_blank" rel="noopener">US Treasury · official daily par yield curve rates</a> · <a href="https://home.treasury.gov/treasury-daily-interest-rate-xml-feed" target="_blank" rel="noopener">Treasury data and methodology</a> · <a href="https://www.newyorkfed.org/research/capital_markets/ycfaq" target="_blank" rel="noopener">New York Fed · yield-curve research FAQ</a></p><p data-yc="provenance"></p></div></details>' +
      '<div class="yc-export-row"><button type="button" data-yc="export">Download window data · CSV</button><p class="yc-note">All maturity yields, observation counts, 45 spreads, selected axes, inversion breadth and curve factors, plus source and selection metadata.</p></div><p data-yc="announcement" class="yc-sr-only" role="status" aria-live="polite"></p>';
    function q(name) { return root.querySelector('[data-yc="' + name + '"]'); }
    var refs = {};
    root.querySelectorAll("[data-yc]").forEach(function (node) { refs[node.getAttribute("data-yc")] = node; });
    root.querySelector(".yc-data-badge").textContent = dates[0] + " → " + dates[n - 1];
    refs["source-line"].textContent = "US Treasury · " + n + " monthly snapshots · observations through " + (data.asof || dates[n - 1]) + (data.partialLastMonth ? ". " + month(dates[n - 1]) + " is a partial month." : ".") + " Historical snapshot, not a live feed.";
    refs.provenance.textContent = "Source: US Treasury. Observations through " + (data.asof || dates[n - 1]) + ". " + (data.provenance && (data.provenance.aggregation || data.provenance.description) || "Local, reproducible monthly aggregation of the official daily rates.") + (data.partialLastMonth ? " The final month is partial." : "");
    function options(select, items, value) { select.innerHTML = items.map(function (v) { return '<option value="' + escape(v.value) + '">' + escape(v.label) + '</option>'; }).join(""); select.value = String(value); }
    var dateOptions = dates.map(function (d, i) { return { value: i, label: month(d) }; });
    ["compare", "start", "end"].forEach(function (key) { options(refs[key], dateOptions, state[key]); });
    ["x-pair", "y-pair"].forEach(function (key) { options(refs[key], pairs.map(function (p) { return { value: p.id, label: p.label }; }), key === "x-pair" ? state.xPair : state.yPair); });
    function pairName(l, s) { return mats[l].id + " − " + mats[s].id; }
    function pairOptions() {
      options(refs.long, mats.map(function (m, i) { return { value: i, label: m.label }; }).filter(function (x) { return x.value > state.short; }), state.long);
      options(refs.short, mats.map(function (m, i) { return { value: i, label: m.label }; }).filter(function (x) { return x.value < state.long; }), state.short);
      root.querySelectorAll("[data-pair]").forEach(function (btn) { btn.setAttribute("aria-pressed", String(btn.dataset.pair === state.long + ":" + state.short)); });
    }
    [["10y", "2y"], ["10y", "3m"], ["5y", "2y"], ["5y", "3m"], ["30y", "10y"], ["30y", "5y"]].forEach(function (ids) {
      if (ix[ids[0]] === undefined || ix[ids[1]] === undefined) return;
      var l = ix[ids[0]], s = ix[ids[1]], btn = el("button", { type: "button", "data-pair": l + ":" + s, text: pairName(l, s), "aria-pressed": "false" });
      btn.addEventListener("click", function () { selectPair(l, s); }); root.querySelector(".yc-pair-presets").appendChild(btn);
    });
    var spreads = [], windowStats = null;
    function selectPair(l, s) { if (!(l > s)) return; state.long = l; state.short = s; lastWindowKey = ""; pairOptions(); render(); refs.announcement.textContent = "Selected spread " + pairName(l, s); }
    function playbackStatus() {
      refs["playback-status"].textContent = state.playing ? "Cycling monthly · " : state.manualPause ? "Paused by you · " : motion.matches ? "Reduced motion: paused · " : document.hidden ? "Tab hidden: paused · " : !state.visible ? "Offscreen: paused · " : "Paused · ";
    }
    function stop(manual) { if (manual) state.manualPause = true; state.playing = false; clearTimeout(state.timer); refs.play.textContent = "Play"; refs.play.setAttribute("aria-pressed", "false"); playbackStatus(); }
    function tick() {
      if (state.destroyed || !root.isConnected) { stop(); return; }
      if (!state.playing) return;
      if (document.hidden || !state.visible) { stop(); return; }
      if (state.start === state.end) { stop(); return; }
      state.selected = state.selected >= state.end ? state.start : state.selected + 1;
      render(); state.timer = setTimeout(tick, 1000 / state.speed);
    }
    function play() {
      if (state.playing) { stop(true); return; }
      state.manualPause = false;
      if (state.selected >= state.end) state.selected = state.start;
      state.playing = true; state.autoStarted = true; refs.play.textContent = "Pause"; refs.play.setAttribute("aria-pressed", "true"); playbackStatus(); render(); state.timer = setTimeout(tick, 1000 / state.speed);
    }
    function moveTo(i, announce) {
      stop(true); state.selected = Math.max(state.start, Math.min(state.end, Math.round(i))); render();
      if (announce) refs.announcement.textContent = month(dates[state.selected]) + ", " + pairName(state.long, state.short) + ", " + (valid(spreads[state.selected]) ? sign(spreads[state.selected]) + " basis points" : "unavailable");
    }
    refs.play.onclick = play; refs.reset.onclick = function () { moveTo(state.start, true); };
    refs.previous.onclick = function () { moveTo(state.selected - 1, true); }; refs.next.onclick = function () { moveTo(state.selected + 1, true); };
    refs.scrub.oninput = function () { moveTo(+this.value, false); }; refs.scrub.onchange = function () { moveTo(+this.value, true); };
    refs.speed.onchange = function () { state.speed = +this.value; if (state.playing) { clearTimeout(state.timer); state.timer = setTimeout(tick, 1000 / state.speed); } };
    refs.long.onchange = function () { selectPair(+this.value, state.short); }; refs.short.onchange = function () { selectPair(state.long, +this.value); };
    refs.compare.onchange = function () { state.compare = +this.value; render(); };
    function changeWindow(start, end) {
      stop(true); state.start = start; state.end = end; state.selected = Math.max(start, Math.min(end, state.selected));
      refs.start.value = String(start); refs.end.value = String(end); lastWindowKey = ""; lastPlotKey = ""; render();
    }
    refs.window.onchange = function () {
      var value = this.value;
      if (value === "custom") return;
      var start = value === "all" ? 0 : value === "2000" ? dates.findIndex(function (d) { return d >= "2000-01"; }) : Math.max(0, n - +value);
      changeWindow(Math.max(0, start), n - 1);
    };
    refs.start.onchange = function () { refs.window.value = "custom"; var a = +this.value; changeWindow(a, Math.max(a, state.end)); };
    refs.end.onchange = function () { refs.window.value = "custom"; var b = +this.value; changeWindow(Math.min(state.start, b), b); };
    refs.view.onchange = function () { state.view = this.value; lastPlotKey = ""; renderDimensions(); };
    refs["x-pair"].onchange = function () { state.xPair = this.value; renderDimensions(); };
    refs["y-pair"].onchange = function () { state.yPair = this.value; renderDimensions(); };

    function axisY(svg, y, limits, x0, x1, suffix) {
      for (var j = 0; j <= 4; j++) { var v = limits[0] + (limits[1] - limits[0]) * j / 4, yy = y(v);
        svgEl("line", { x1: x0, x2: x1, y1: yy, y2: yy, stroke: "#29354c", "stroke-width": 1 }, svg);
        svgEl("text", { x: x0 - 9, y: yy + 4, "text-anchor": "end", class: "yc-axis" }, svg, fmt(v, suffix === "%" ? 1 : 0) + (suffix || ""));
      }
    }
    function drawCurve() {
      var w = 580, h = 290, left = 49, right = 555, top = 20, bottom = 244;
      var r = rows[state.selected], c = rows[state.compare], limits = range(r.concat(c), false), low = Math.log(mats[0].years), high = Math.log(mats[mats.length - 1].years);
      var x = function (i) { return left + (Math.log(mats[i].years) - low) / (high - low) * (right - left); };
      var y = function (v) { return bottom - (v - limits[0]) / (limits[1] - limits[0]) * (bottom - top); };
      var svg = svgBase(refs.curve, "US Treasury curve in " + month(dates[state.selected]) + " compared with " + month(dates[state.compare]) + ". Exact rates appear in the selected-month table.", w, h);
      axisY(svg, y, limits, left, right, "%");
      mats.forEach(function (m, i) { svgEl("text", { x: x(i), y: bottom + 25, "text-anchor": "middle", class: "yc-axis" }, svg, m.id); });
      [[c, BLUE, true], [r, GOLD, false]].forEach(function (series) {
        svgEl("path", { d: linePath(series[0].map(function (v, i) { return valid(v) ? [x(i), y(v)] : null; })), fill: "none", stroke: series[1], "stroke-width": 2.4, "stroke-dasharray": series[2] ? "5 5" : "none" }, svg);
        series[0].forEach(function (v, i) { if (!valid(v)) return; var point = svgEl("circle", { cx: x(i), cy: y(v), r: series[2] ? 3 : (i === state.long || i === state.short ? 5.5 : 3.5), fill: series[1], stroke: "#0b1222", "stroke-width": 1.5 }, svg); svgEl("title", {}, point, mats[i].label + ": " + fmt(v, 3) + "% (" + dates[series[2] ? state.compare : state.selected] + ")"); });
      });
      refs["curve-note"].textContent = month(dates[state.selected]) + " (gold), " + month(dates[state.compare]) + " (blue). " + r.filter(valid).length + "/" + mats.length + " maturities observed in the selected month; " + c.filter(valid).length + "/" + mats.length + " in the comparison month. Lines stop at missing maturities.";
    }
    function drawHistory() {
      var w = 580, h = 290, left = 54, right = 556, top = 20, bottom = 244, limits = range(spreads.slice(state.start, state.end + 1), true);
      var x = function (i) { return left + (i - state.start) / Math.max(1, state.end - state.start) * (right - left); };
      var y = function (v) { return bottom - (v - limits[0]) / (limits[1] - limits[0]) * (bottom - top); };
      var svg = svgBase(refs.history, pairName(state.long, state.short) + " history in basis points. Use the month slider to choose a date.", w, h);
      axisY(svg, y, limits, left, right, "");
      svgEl("rect", { x: left, y: y(0), width: right - left, height: Math.max(0, bottom - y(0)), fill: "rgba(238,139,169,.055)" }, svg);
      svgEl("line", { x1: left, x2: right, y1: y(0), y2: y(0), stroke: "#8c98b6", "stroke-width": 1, "stroke-dasharray": "3 4" }, svg);
      var points = [];
      for (var i = state.start; i <= state.end; i++) {
        if (i > state.start && !adjacent(dates[i - 1], dates[i])) points.push(null);
        points.push(valid(spreads[i]) ? [x(i), y(spreads[i])] : null);
        if (valid(spreads[i]) && spreads[i] < -1e-8) { var dot = svgEl("circle", { cx: x(i), cy: y(spreads[i]), r: 2.7, fill: PINK }, svg); svgEl("title", {}, dot, dates[i] + ": " + sign(spreads[i]) + " bp"); }
      }
      svgEl("path", { d: linePath(points), fill: "none", stroke: BLUE, "stroke-width": 1.7 }, svg);
      for (var j = 0; j < 4; j++) { var at = Math.round(state.start + (state.end - state.start) * j / 3); svgEl("text", { x: x(at), y: bottom + 25, "text-anchor": j === 0 ? "start" : j === 3 ? "end" : "middle", class: "yc-axis" }, svg, dates[at]); }
      svgEl("line", { x1: x(state.selected), x2: x(state.selected), y1: top, y2: bottom, stroke: GOLD, "stroke-width": 1.6 }, svg);
      if (valid(spreads[state.selected])) svgEl("circle", { cx: x(state.selected), cy: y(spreads[state.selected]), r: 5, fill: GOLD, stroke: "#0b1222", "stroke-width": 2 }, svg);
      svg.addEventListener("click", function (e) { var bounds = svg.getBoundingClientRect(), xx = (e.clientX - bounds.left) / bounds.width * w; moveTo(state.start + (xx - left) / (right - left) * (state.end - state.start), true); });
      refs["history-title"].textContent = pairName(state.long, state.short) + " · spread history";
      refs["history-note"].textContent = windowStats.observed + " months with both rates; " + windowStats.missing + " missing. " + windowStats.episodes + " inversion run" + (windowStats.episodes === 1 ? "" : "s") + " inside this window. Mean spread during inverted months: " + (windowStats.meanInversion === null ? "not applicable" : sign(windowStats.meanInversion) + " bp") + ". Missing observations break lines and runs.";
    }
    var matrixButtons = [];
    function createMatrix() {
      var table = refs.matrix; table.innerHTML = '<caption class="yc-sr-only">Longer maturity minus shorter maturity, in basis points</caption>';
      var head = el("thead"), hr = el("tr"); hr.appendChild(el("th", { scope: "col", text: "Long ↓ / Short →" }));
      mats.forEach(function (m) { hr.appendChild(el("th", { scope: "col", text: m.id })); }); head.appendChild(hr); table.appendChild(head);
      var body = el("tbody");
      mats.forEach(function (m, l) {
        var tr = el("tr"); tr.appendChild(el("th", { scope: "row", text: m.id }));
        mats.forEach(function (_, s) { var td = el("td");
          if (l > s) { var btn = el("button", { type: "button", "data-long": l, "data-short": s }); btn.onclick = function () { selectPair(l, s); }; td.appendChild(btn); matrixButtons.push(btn); }
          else { td.className = "yc-unused"; td.textContent = "—"; td.setAttribute("aria-label", l === s ? "Same maturity" : "See lower triangle"); }
          tr.appendChild(td);
        }); body.appendChild(tr);
      }); table.appendChild(body);
    }
    function updateMatrix() {
      matrixButtons.forEach(function (btn) {
        var l = +btn.dataset.long, s = +btn.dataset.short, v = spread(rows[state.selected], l, s), selected = l === state.long && s === state.short;
        btn.textContent = valid(v) ? sign(v, 0) : "N/A";
        btn.setAttribute("aria-pressed", String(selected)); btn.setAttribute("aria-label", pairName(l, s) + ": " + (valid(v) ? sign(v, 1) + " basis points" + (v < -1e-8 ? ", inverted" : ", not inverted") : "missing observation") + (selected ? ", selected" : ""));
        btn.title = month(dates[state.selected]) + ": " + btn.getAttribute("aria-label");
        btn.style.background = valid(v) ? (v < -1e-8 ? "rgba(238,139,169," : "rgba(117,209,189,") + (.06 + Math.min(Math.abs(v) / 300, 1) * .28) + ")" : "#10182a";
        btn.style.color = valid(v) ? v < -1e-8 ? PINK : GREEN : "#8b97b7";
      });
      refs["matrix-date"].textContent = month(dates[state.selected]) + " · bp";
      var b = allBreadth[state.selected]; refs["breadth-note"].textContent = b.inverted + " of " + b.available + " available pairs are inverted" + (b.percent === null ? "." : " (" + fmt(b.percent, 1) + "%).") + " " + (pairs.length - b.available) + " pairs unavailable. Breadth uses this month's available pairs, so compare coverage as well as percentages.";
    }
    function updateStats() {
      var current = spreads[state.selected], previous = spreads[state.compare], diff = valid(current) && valid(previous) ? current - previous : null, b = allBreadth[state.selected];
      var cards = [
        [pairName(state.long, state.short), valid(current) ? sign(current) + " bp" : "Unavailable", valid(current) ? current < -1e-8 ? "Inverted in " + month(dates[state.selected]) : "Not inverted in " + month(dates[state.selected]) : "One or both maturities missing"],
        ["Change vs comparison", valid(diff) ? sign(diff) + " bp" : "Unavailable", "Versus " + month(dates[state.compare])],
        ["Months inverted · window", windowStats.percent === null ? "Unavailable" : fmt(windowStats.percent, 1) + "%", windowStats.inverted + " / " + windowStats.observed + " observed months"],
        ["Longest inversion · window", windowStats.longest + " months", "Current run: " + windowStats.currentRun + " months in window"],
        ["Lowest spread · window", valid(windowStats.deepest) ? sign(windowStats.deepest) + " bp" : "Unavailable", windowStats.deepest !== null && windowStats.deepest >= -1e-8 ? "No inversion in this window" : "Minimum of observed monthly means"],
        ["Inversion breadth · month", b.percent === null ? "Unavailable" : fmt(b.percent, 1) + "%", b.inverted + " / " + b.available + " observed maturity pairs"]
      ];
      refs.stats.innerHTML = cards.map(function (c) { return '<div><span>' + escape(c[0]) + '</span><strong>' + escape(c[1]) + '</strong><small>' + escape(c[2]) + '</small></div>'; }).join("");
      var a = rows[state.selected], p = rows[state.compare], l = state.long, s = state.short;
      if ([a[l], a[s], p[l], p[s]].every(valid)) {
        var dl = (a[l] - p[l]) * 100, ds = (a[s] - p[s]) * 100;
        var direction = Math.abs(diff) < .05 ? "was essentially unchanged" : diff > 0 ? "steepened" : "flattened";
        var regime = dl > .05 && ds > .05 ? "Both yields rose." : dl < -.05 && ds < -.05 ? "Both yields fell." : dl * ds < 0 ? "The two maturities moved in opposite directions." : "At least one maturity was broadly unchanged.";
        refs.analysis.textContent = "From " + month(dates[state.compare]) + " to " + month(dates[state.selected]) + ", " + pairName(l, s) + " " + direction + (Math.abs(diff) < .05 ? ": " : " by " + fmt(Math.abs(diff)) + " bp: ") + mats[l].id + " changed " + sign(dl) + " bp and " + mats[s].id + " changed " + sign(ds) + " bp. " + regime + " " + (current < -1e-8 ? "The selected spread is still below zero." : "The selected spread is at or above zero.") + " This describes rates, not a forecast of the economy or bond returns.";
      } else refs.analysis.textContent = "The selected pair cannot be compared across these two months because at least one maturity is missing. Choose another comparison month or pair. Window statistics use only months with both selected maturities observed.";
    }
    function updateCoverage() {
      var count = data.counts && data.counts[state.selected], ccount = data.counts && data.counts[state.compare];
      refs.coverage.innerHTML = '<caption>Monthly mean yields and daily observation counts: ' + month(dates[state.selected]) + ' vs ' + month(dates[state.compare]) + '</caption><thead><tr><th scope="col">Maturity</th><th scope="col">Selected yield (%)</th><th scope="col">Daily observations</th><th scope="col">Comparison yield (%)</th><th scope="col">Daily observations</th><th scope="col">Change (bp)</th></tr></thead><tbody>' + mats.map(function (m, i) {
        var v = rows[state.selected][i], c = rows[state.compare][i]; return '<tr><th scope="row">' + escape(m.label) + '</th><td>' + fmt(v, 4) + '</td><td>' + (count && valid(count[i]) ? count[i] : "Not supplied") + '</td><td>' + fmt(c, 4) + '</td><td>' + (ccount && valid(ccount[i]) ? ccount[i] : "Not supplied") + '</td><td>' + sign(valid(v) && valid(c) ? (v - c) * 100 : null, 2) + '</td></tr>';
      }).join("") + '</tbody>';
    }
    function breadthColor(percent) {
      var p = valid(percent) ? Math.max(0, Math.min(1, percent / 100)) : .5;
      return "rgb(" + Math.round(117 + 121 * p) + "," + Math.round(209 - 70 * p) + "," + Math.round(189 - 20 * p) + ")";
    }
    function pairValues(id) { var p = id.split(":").map(Number); return rows.map(function (r) { return spread(r, p[0], p[1]); }); }
    function drawScatter() {
      var xp = state.xPair.split(":").map(Number), yp = state.yPair.split(":").map(Number), xx = pairValues(state.xPair), yy = pairValues(state.yPair);
      var w = 1000, h = 420, left = 79, right = 964, top = 25, bottom = 355;
      var xlim = range(xx.slice(state.start, state.end + 1), true), ylim = range(yy.slice(state.start, state.end + 1), true);
      var x = function (v) { return left + (v - xlim[0]) / (xlim[1] - xlim[0]) * (right - left); }, y = function (v) { return bottom - (v - ylim[0]) / (ylim[1] - ylim[0]) * (bottom - top); };
      var svg = svgBase(refs.scatter, "Two spread map. Horizontal " + pairName(xp[0], xp[1]) + ", vertical " + pairName(yp[0], yp[1]) + ", both in basis points. Point color shows inversion breadth. Select a point or use the month slider.", w, h);
      axisY(svg, y, ylim, left, right, "");
      for (var j = 0; j < 6; j++) { var tick = xlim[0] + (xlim[1] - xlim[0]) * j / 5; svgEl("text", { x: x(tick), y: bottom + 21, "text-anchor": "middle", class: "yc-axis" }, svg, fmt(tick, 0)); }
      svgEl("line", { x1: x(0), x2: x(0), y1: top, y2: bottom, stroke: "#8693b4", "stroke-dasharray": "4 5" }, svg);
      svgEl("line", { x1: left, x2: right, y1: y(0), y2: y(0), stroke: "#8693b4", "stroke-dasharray": "4 5" }, svg);
      svgEl("text", { x: (left + right) / 2, y: 406, "text-anchor": "middle", class: "yc-axis-title" }, svg, pairName(xp[0], xp[1]) + " (bp)");
      svgEl("text", { transform: "translate(17," + ((top + bottom) / 2) + ") rotate(-90)", "text-anchor": "middle", class: "yc-axis-title" }, svg, pairName(yp[0], yp[1]) + " (bp)");
      var track = [], used = 0;
      for (var i = state.start; i <= state.end; i++) { if (i > state.start && !adjacent(dates[i - 1], dates[i])) track.push(null); track.push(valid(xx[i]) && valid(yy[i]) ? [x(xx[i]), y(yy[i])] : null); }
      svgEl("path", { d: linePath(track), fill: "none", stroke: "#53617f", "stroke-width": .85, opacity: .5 }, svg);
      for (var k = state.start; k <= state.end; k++) { if (!valid(xx[k]) || !valid(yy[k])) continue; used++;
        (function (at) {
          var dot = svgEl("circle", { cx: x(xx[at]), cy: y(yy[at]), r: 4.3, fill: breadthColor(allBreadth[at].percent), opacity: .85, class: "yc-scatter-dot" }, svg);
          svgEl("title", {}, dot, month(dates[at]) + " · " + pairName(xp[0], xp[1]) + ": " + sign(xx[at]) + " bp · " + pairName(yp[0], yp[1]) + ": " + sign(yy[at]) + " bp · " + allBreadth[at].inverted + "/" + allBreadth[at].available + " pairs inverted");
          dot.addEventListener("click", function () { moveTo(at, true); });
        })(k);
      }
      if (valid(xx[state.selected]) && valid(yy[state.selected])) {
        svgEl("circle", { cx: x(xx[state.selected]), cy: y(yy[state.selected]), r: 8, fill: "#0b1222", stroke: GOLD, "stroke-width": 3 }, svg);
        var labelX = x(xx[state.selected]), labelY = y(yy[state.selected]); svgEl("text", { x: Math.min(right - 5, Math.max(left + 5, labelX)), y: labelY < top + 30 ? labelY + 25 : labelY - 15, "text-anchor": labelX > right - 70 ? "end" : labelX < left + 70 ? "start" : "middle", fill: GOLD, class: "yc-axis" }, svg, dates[state.selected]);
      }
      refs["dimension-status"].textContent = used + " / " + (state.end - state.start + 1) + " window months have both plotted spreads." + (!valid(xx[state.selected]) || !valid(yy[state.selected]) ? " The selected month is missing at least one plotted spread." : " Selected: " + dates[state.selected] + ", x " + sign(xx[state.selected]) + " bp, y " + sign(yy[state.selected]) + " bp.");
    }
    function plotLayout(view) {
      var axis = function (title, extra) { return Object.assign({ title: { text: title, font: { size: 12 } }, gridcolor: "#33405b", zerolinecolor: "#61708e", color: "#c0cbe5", backgroundcolor: "#0b1222", showbackground: true }, extra || {}); };
      var scene = view === "surface" ? { xaxis: axis("Maturity (years)", { type: "log", tickvals: mats.map(function (m) { return m.years; }), ticktext: mats.map(function (m) { return m.id; }) }),
        yaxis: axis("Month", { tickvals: [state.start, Math.round((state.start + state.end) / 2), state.end], ticktext: [dates[state.start], dates[Math.round((state.start + state.end) / 2)], dates[state.end]] }), zaxis: axis("Par yield (%)") } :
        { xaxis: axis("Level (%)"), yaxis: axis("Slope: 10y − 2y (bp)"), zaxis: axis("Curvature (bp)") };
      scene.camera = { eye: { x: 1.5, y: -1.8, z: 1.1 } };
      return { paper_bgcolor: "#0b1222", plot_bgcolor: "#0b1222", font: { family: "Instrument Sans, sans-serif", color: "#c5cfe8" },
        margin: { l: 0, r: 0, t: 15, b: 15 }, height: window.innerWidth <= 640 ? 400 : 470, showlegend: false, uirevision: "yield-" + view, scene: scene };
    }
    function cursorTrace(view) {
      if (view === "surface") return { type: "scatter3d", mode: "lines+markers", x: mats.map(function (m) { return m.years; }), y: mats.map(function () { return state.selected; }), z: rows[state.selected],
        line: { color: GOLD, width: 6 }, marker: { size: 4, color: GOLD }, name: "Selected month", connectgaps: false,
        customdata: mats.map(function (m) { return [state.selected, dates[state.selected], m.id]; }), hovertemplate: "%{customdata[1]} · %{customdata[2]}<br>%{z:.3f}%<extra>Selected curve</extra>" };
      var f = allFactors[state.selected]; return { type: "scatter3d", mode: "markers", x: f ? [f.level] : [], y: f ? [f.slope] : [], z: f ? [f.curvature] : [],
        marker: { size: 8, color: GOLD, symbol: "diamond", line: { color: "#ffffff", width: 2 } }, customdata: [[state.selected, dates[state.selected]]], name: "Selected month", hovertemplate: "%{customdata[1]}<br>Level %{x:.3f}%<br>Slope %{y:.1f} bp<br>Curvature %{z:.1f} bp<extra>Selected month</extra>" };
    }
    function plotTraces(view) {
      var a = state.start, b = state.end, idx = dates.slice(a, b + 1).map(function (_, i) { return a + i; }), cursor = cursorTrace(view);
      if (view === "surface") return [{ type: "surface", x: mats.map(function (m) { return m.years; }), y: idx, z: rows.slice(a, b + 1), connectgaps: false,
        colorscale: [[0, "#163a67"], [.35, "#557eb5"], [.7, "#9a91b9"], [1, "#e7c67c"]], colorbar: { title: { text: "Yield %" }, len: .6, thickness: 12, tickfont: { color: "#c0cbe5" } },
        customdata: idx.map(function (i) { return mats.map(function (m) { return [i, dates[i], m.id]; }); }), hovertemplate: "%{customdata[1]} · %{customdata[2]}<br>%{z:.3f}%<extra></extra>" }, cursor];
      var observed = idx.filter(function (i) { return allFactors[i]; });
      return [{ type: "scatter3d", mode: "markers", x: observed.map(function (i) { return allFactors[i].level; }), y: observed.map(function (i) { return allFactors[i].slope; }), z: observed.map(function (i) { return allFactors[i].curvature; }),
        marker: { size: 3.3, opacity: .85, color: observed.map(function (i) { return allBreadth[i].percent; }), cmin: 0, cmax: 100, colorscale: [[0, GREEN], [1, PINK]], colorbar: { title: { text: "Inverted %" }, len: .6, thickness: 12 } },
        customdata: observed.map(function (i) { return [i, dates[i], allBreadth[i].inverted, allBreadth[i].available]; }), hovertemplate: "%{customdata[1]}<br>Level %{x:.3f}%<br>Slope %{y:.1f} bp<br>Curvature %{z:.1f} bp<br>%{customdata[2]}/%{customdata[3]} pairs inverted<extra></extra>" }, cursor];
    }
    async function draw3D() {
      if (state.destroyed || state.view === "spreads") return;
      if (plotRunning) { plotQueued = true; return; }
      plotRunning = true; var version = ++plotVersion, view = state.view, key = view + ":" + state.start + ":" + state.end;
      try {
        if (!plotReady || lastPlotKey !== key) {
          await window.Plotly.react(refs.plot3d, plotTraces(view), plotLayout(view), { responsive: true, displaylogo: false, scrollZoom: false, modeBarButtonsToRemove: ["toImage"] });
          mountedPlot = true; plotReady = true; lastPlotKey = key;
        } else {
          var cursor = cursorTrace(view);
          await window.Plotly.restyle(refs.plot3d, { x: [cursor.x], y: [cursor.y], z: [cursor.z], customdata: [cursor.customdata] }, [1]);
        }
        if (state.destroyed || version !== plotVersion) return;
        if (!plotClickBound && refs.plot3d.on) { plotClickBound = true; refs.plot3d.on("plotly_click", function (e) { var p = e.points && e.points[0]; if (p && Array.isArray(p.customdata) && valid(p.customdata[0])) moveTo(p.customdata[0], true); }); }
        refs["dimension-status"].textContent = view === "factors" ? allFactors.slice(state.start, state.end + 1).filter(Boolean).length + " months with all three factor maturities. " + (allFactors[state.selected] ? "Gold diamond: " + month(dates[state.selected]) + "." : "The selected month is missing a factor maturity.") : "Gold curve: " + month(dates[state.selected]) + ". Blank areas are missing yields. The surface shows monthly observations and is not a fitted curve.";
      } catch (error) {
        plotReady = false; refs.plot3d.hidden = true; refs.scatter.hidden = false; drawScatter(); refs["dimension-status"].textContent += " 3D could not start in this browser; the interactive two-spread map remains available.";
      } finally {
        plotRunning = false;
        if (state.destroyed) { if (mountedPlot && window.Plotly) window.Plotly.purge(refs.plot3d); }
        else if (plotQueued) { plotQueued = false; draw3D(); }
      }
    }
    function renderDimensions() {
      var use3D = state.view !== "spreads" && !!window.Plotly;
      refs["x-label"].hidden = state.view !== "spreads"; refs["y-label"].hidden = state.view !== "spreads";
      refs.scatter.hidden = use3D; refs.plot3d.hidden = !use3D;
      root.querySelector(".yc-color-key").hidden = use3D && state.view === "surface";
      if (state.view === "spreads") {
        refs["dimension-note"].textContent = "Each point is one month; the faint path follows calendar order. Color is the share of observed maturity pairs that are inverted. Click any point to select its month. Below/left of zero marks inversion on that axis. Different spreads share maturities, so their correlation is partly mechanical.";
        drawScatter();
      } else if (!use3D) {
        refs["x-label"].hidden = false; refs["y-label"].hidden = false;
        refs["dimension-note"].textContent = "3D needs the optional Plotly library. It is unavailable here, so the fully interactive two-spread map is shown; snapshot, history, replay, matrix and downloads still work.";
        drawScatter();
      } else {
        refs["dimension-note"].textContent = state.view === "surface" ? "Drag to rotate the landscape; use the plot toolbar to zoom or reset. Horizontal axes show maturity and month; height and color show yield. Click a surface observation to select its month. Gold traces the selected curve." : "Drag to rotate; click a point to select its month. Level = mean(2y, 5y, 10y) in %. Slope = 10y − 2y in bp. Curvature = 2 × 5y − 2y − 10y in bp. Point color is inversion breadth across all observed maturity pairs.";
        draw3D();
      }
    }
    function render() {
      if (state.destroyed) return;
      var key = state.long + ":" + state.short + ":" + state.start + ":" + state.end;
      if (key !== lastWindowKey) { spreads = rows.map(function (r) { return spread(r, state.long, state.short); }); lastWindowKey = key; }
      windowStats = statistics(spreads, dates, state.start, state.end, state.selected);
      refs.scrub.min = String(state.start); refs.scrub.max = String(state.end); refs.scrub.value = String(state.selected); refs.scrub.setAttribute("aria-valuetext", month(dates[state.selected]));
      refs["selected-label"].textContent = month(dates[state.selected]); refs["from-label"].textContent = dates[state.start]; refs["to-label"].textContent = dates[state.end];
      refs.previous.disabled = state.selected === state.start; refs.next.disabled = state.selected === state.end;
      updateStats(); drawCurve(); drawHistory(); updateMatrix(); updateCoverage(); renderDimensions();
    }
    function csvCell(v) { if (v === null || v === undefined || (typeof v === "number" && !valid(v))) return ""; return '"' + String(v).replace(/"/g, '""') + '"'; }
    function csvText() {
      var xp = state.xPair.split(":").map(Number), yp = state.yPair.split(":").map(Number), metadata = [
        ["# source", "US Treasury daily par yield curve rates", data.provenance && data.provenance.sourceUrl || "https://home.treasury.gov/treasury-daily-interest-rate-xml-feed"],
        ["# observations_through", data.asof || dates[n - 1]], ["# final_month_is_partial", !!data.partialLastMonth], ["# aggregation", "Arithmetic mean of published daily rates; tenor requires all published dates in month, otherwise blank; displayed pairs share dates; final month may be partial"],
        ["# selected_pair", pairName(state.long, state.short)], ["# selected_month", dates[state.selected]], ["# comparison_month", dates[state.compare]], ["# analysis_window", dates[state.start], dates[state.end]],
        ["# x_spread", pairName(xp[0], xp[1])], ["# y_spread", pairName(yp[0], yp[1])],
        ["# factor_definitions", "level=(2y+5y+10y)/3 in percent; slope=10y-2y in bp; curvature=2*5y-2y-10y in bp"],
        ["# inversion_definition", "spread<0; frequency denominator=months with both rates; missing months break runs; duration measured within window"],
        ["# breadth_definition", "negative longer-minus-shorter pairs / all available pairs; denominator varies; pairs are not independent"],
        ["# methodology_note", "30y missing 2002–2006; Treasury methodology changed 2021-12-06; no missing values interpolated"],
        ["# ny_fed_research", "https://www.newyorkfed.org/research/capital_markets/ycfaq"],
        ["# window_observed_months", windowStats.observed], ["# window_inverted_months", windowStats.inverted], ["# window_inversion_frequency_pct", windowStats.percent],
        ["# window_longest_inversion_months", windowStats.longest], ["# window_lowest_spread_bp", windowStats.deepest], ["# window_mean_inverted_spread_bp", windowStats.meanInversion]
      ];
      var head = ["month", "published_daily_rows", "partial_calendar_month"].concat(mats.map(function (m) { return m.id + "_yield_pct"; }), mats.map(function (m) { return m.id + "_daily_count"; }), pairs.map(function (p) { return mats[p.long].id + "_minus_" + mats[p.short].id + "_bp"; }), ["selected_spread_bp", "selected_pair_inverted", "x_spread_bp", "y_spread_bp", "inverted_pairs", "available_pairs", "inversion_breadth_pct", "level_pct", "slope_10y_2y_bp", "curvature_2x5y_2y_10y_bp"]);
      var lines = metadata.map(function (r) { return r.map(csvCell).join(","); }); lines.push(head.map(csvCell).join(","));
      for (var i = state.start; i <= state.end; i++) {
        var r = rows[i], count = data.counts && data.counts[i] || mats.map(function () { return null; }), b = allBreadth[i], f = allFactors[i], v = spreads[i];
        var row = [dates[i], data.dailyCounts && data.dailyCounts[i], i === n - 1 && !!data.partialLastMonth ? 1 : 0].concat(r, count, pairs.map(function (p) { return spread(r, p.long, p.short); }), [v, valid(v) ? v < -1e-8 ? 1 : 0 : null, spread(r, xp[0], xp[1]), spread(r, yp[0], yp[1]), b.inverted, b.available, b.percent, f && f.level, f && f.slope, f && f.curvature]);
        lines.push(row.map(csvCell).join(","));
      }
      return "\uFEFF" + lines.join("\r\n") + "\r\n";
    }
    refs.export.onclick = function () {
      var url = URL.createObjectURL(new Blob([csvText()], { type: "text/csv;charset=utf-8" }));
      var a = el("a", { href: url, download: "treasury-curves-" + dates[state.start] + "-to-" + dates[state.end] + ".csv" }); document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      refs.announcement.textContent = "CSV exported for " + dates[state.start] + " to " + dates[state.end] + ".";
    };
    function resumeAutomatic() {
      if (state.destroyed || state.playing || state.manualPause || motion.matches || document.hidden || !state.visible || state.start === state.end) { playbackStatus(); return; }
      if (!state.autoStarted) state.selected = state.start;
      play();
    }
    function onVisibility() { if (document.hidden) stop(); else resumeAutomatic(); }
    function onMotionChange() { if (motion.matches) stop(); else resumeAutomatic(); }
    document.addEventListener("visibilitychange", onVisibility);
    if (motion.addEventListener) motion.addEventListener("change", onMotionChange);
    session.destroy = function () { state.destroyed = true; session.cancelled = true; stop(); plotVersion++; if (observer) observer.disconnect(); document.removeEventListener("visibilitychange", onVisibility); if (motion.removeEventListener) motion.removeEventListener("change", onMotionChange); if (mountedPlot && !plotRunning && window.Plotly) window.Plotly.purge(refs.plot3d); };
    session.state = state; session.csvText = csvText;
    createMatrix(); pairOptions(); render(); playbackStatus();
    if (window.IntersectionObserver) {
      observer = new IntersectionObserver(function (entries) { state.visible = entries[0].isIntersecting; if (state.visible) resumeAutomatic(); else stop(); }, { threshold: 0 }); observer.observe(root);
    } else { state.visible = true; resumeAutomatic(); }
    return { cleanup: session.destroy, getState: function () { return Object.assign({}, state, { timer: undefined }); }, exportCSV: csvText };
  }
  window.YieldExplorer = { build: build, cleanup: cleanup, analytics: { spread: spread, breadth: breadth, statistics: statistics, factors: factors, adjacent: adjacent } };
})();
