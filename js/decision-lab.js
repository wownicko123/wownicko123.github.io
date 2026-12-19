/* Split conformal and adaptive conformal inference, calculated in the browser.
   Synthetic demand; all decisions precede their corresponding observed outcome. */
(function () {
  "use strict";
  var activeCleanup = null;
  function random(seed) { var a = seed >>> 0; return function () { a = (a + 0x6d2b79f5) >>> 0; var t = Math.imul(a ^ a >>> 15, a | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function gaussian(r) { return Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r()); }
  function features(t) { return [1, Math.sin(2 * Math.PI * t / 7), Math.cos(2 * Math.PI * t / 7)]; }
  function fit(y) {
    var m = Array.from({ length: 3 }, function () { return [0, 0, 0, 0]; });
    y.forEach(function (value, t) { var x = features(t); for (var j = 0; j < 3; j++) { for (var k = 0; k < 3; k++) m[j][k] += x[j] * x[k]; m[j][3] += x[j] * value; } });
    for (var i = 0; i < 3; i++) { var pivot = m[i][i]; for (var c = i; c < 4; c++) m[i][c] /= pivot; for (var row = 0; row < 3; row++) if (row !== i) { var q = m[row][i]; for (c = i; c < 4; c++) m[row][c] -= q * m[i][c]; } }
    return m.map(function (row) { return row[3]; });
  }
  function prediction(weights, t) { return features(t).reduce(function (sum, x, i) { return sum + x * weights[i]; }, 0); }
  // Finite-sample conformal rank. The extended endpoints are intentional: no alpha clipping.
  function radius(scores, alpha) {
    if (alpha >= 1) return -Infinity; // empty prediction set
    var rank = Math.ceil((scores.length + 1) * (1 - alpha));
    if (rank > scores.length || alpha <= 0) return Infinity; // unbounded prediction set
    return scores.slice().sort(function (a, b) { return a - b; })[Math.max(0, rank - 1)];
  }
  function generate(config) {
    var r = random(config.seed), y = [];
    // 84 training days; 80 separate calibration days; 96 sequential test days.
    for (var t = 0; t < 260; t++) { var shifted = t >= 188; y.push(Math.max(0, 100 + 13 * Math.sin(2 * Math.PI * t / 7) + (shifted ? config.drift : 0) + (shifted ? 8 + Math.abs(config.drift) / 12 : 8) * gaussian(r))); }
    return y;
  }
  function summarize(rows, key) {
    var intervals = rows.map(function (r) { return r[key]; }), finite = intervals.filter(function (v) { return Number.isFinite(v.width); });
    return { coverage: intervals.filter(function (v) { return v.covered; }).length / rows.length,
      width: intervals.some(function (v) { return v.width === Infinity; }) ? Infinity : intervals.reduce(function (s, v) { return s + v.width; }, 0) / rows.length,
      finiteWidth: finite.reduce(function (s, v) { return s + v.width; }, 0) / (finite.length || 1),
      unbounded: intervals.filter(function (v) { return v.unbounded; }).length,
      empty: intervals.filter(function (v) { return v.empty; }).length,
      cost: intervals.reduce(function (s, v) { return s + v.cost; }, 0),
      shortage: intervals.reduce(function (s, v) { return s + v.shortage; }, 0),
      excess: intervals.reduce(function (s, v) { return s + v.excess; }, 0) };
  }
  function evaluate(config, supplied) {
    var y = supplied || generate(config), weights = fit(y.slice(0, 84)), calibration = [];
    for (var t = 84; t < 164; t++) calibration.push(Math.abs(y[t] - prediction(weights, t)));
    var alpha = 1 - config.coverage, stateAlpha = alpha, recent = calibration.slice(), fixed = radius(calibration, alpha), rows = [];
    for (t = 164; t < y.length; t++) {
      var point = prediction(weights, t), adaptive = radius(recent, stateAlpha), before = stateAlpha;
      // Decisions use the training fit, calibration/previous residuals, and current alpha ONLY.
      var choices = [fixed, adaptive].map(function (q) {
        return { lower: point - q, upper: point + q, order: Math.min(config.capacity, Math.max(0, point + q)),
          width: q === -Infinity ? 0 : 2 * q, unbounded: q === Infinity, empty: q === -Infinity };
      });
      // Reveal this day's outcome only after both intervals and orders have been fixed.
      var observed = y[t], score = Math.abs(observed - point);
      choices.forEach(function (v) { v.covered = observed >= v.lower && observed <= v.upper; v.shortage = Math.max(0, observed - v.order); v.excess = Math.max(0, v.order - observed); v.cost = config.shortCost * v.shortage + 2 * v.excess; });
      stateAlpha += config.rate * (alpha - (choices[1].covered ? 0 : 1));
      recent.push(score); recent.shift();
      rows.push({ day: t - 163, actual: observed, point: point, alphaBefore: before, alphaAfter: stateAlpha, split: choices[0], adaptive: choices[1] });
    }
    return { config: config, weights: weights, calibration: calibration, rows: rows,
      split: summarize(rows, "split"), adaptive: summarize(rows, "adaptive") };
  }
  function source(config) { return "// Synthetic one-period inventory experiment. No dependencies.\n'use strict';\n" + [random, gaussian, features, fit, prediction, radius, generate, summarize, evaluate].map(function (f) { return f.toString(); }).join("\n\n") + "\nconst config=" + JSON.stringify(config) + ";\nconst result=evaluate(config);\nconsole.table({split:result.split,adaptive:result.adaptive});\n"; }
  function h(tag, attrs, kids) { var e = document.createElement(tag); Object.keys(attrs || {}).forEach(function (k) { if (k === "text") e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }); (kids || []).forEach(function (c) { e.appendChild(c); }); return e; }
  function svg(tag, attrs, text) { var e = document.createElementNS("http://www.w3.org/2000/svg", tag); Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); if (text != null) e.textContent = text; return e; }
  function fmt(n, d) { return Number.isFinite(n) ? n.toLocaleString("en-GB", { maximumFractionDigits: d == null ? 1 : d }) : "∞"; }
  function save(name, text) { var url = URL.createObjectURL(new Blob([text], { type: "text/javascript" })), a = h("a", { href: url, download: name }); a.click(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000); }
  function chart(result, kind, index, bounds) {
    var rows = result.rows, color = kind === "split" ? "#819bff" : "#e1b85e", s = svg("svg", { viewBox: "0 0 520 260", role: "img", "aria-label": (kind === "split" ? "Fixed split-conformal" : "Adaptive conformal") + " interval and actual warehouse demand over 96 days" });
    var x = function (i) { return 45 + i / (rows.length - 1) * 460; }, y = function (v) { return 221 - (Math.max(bounds[0], Math.min(bounds[1], v)) - bounds[0]) / (bounds[1] - bounds[0]) * 187; };
    for (var k = 0; k < 4; k++) { var value = bounds[0] + k / 3 * (bounds[1] - bounds[0]); s.appendChild(svg("line", { x1: 45, x2: 505, y1: y(value), y2: y(value), stroke: "#2c3652" })); s.appendChild(svg("text", { x: 38, y: y(value) + 4, "text-anchor": "end", fill: "#a4b1d0", "font-size": 11 }, fmt(value, 0))); }
    // Unbounded sets reach the plot boundary and are explicitly marked below the graph.
    var upper = rows.map(function (r, i) { return x(i) + "," + y(r[kind].empty ? r.point : r[kind].upper); });
    var lower = rows.map(function (r, i) { return x(i) + "," + y(r[kind].empty ? r.point : r[kind].lower); }).reverse();
    s.appendChild(svg("polygon", { points: upper.concat(lower).join(" "), fill: color, opacity: .2 }));
    [["actual", "#eef2ff", ""], ["point", color, "4 3"]].forEach(function (a) { s.appendChild(svg("path", { d: rows.map(function (r, i) { return (i ? "L" : "M") + x(i) + " " + y(r[a[0]]); }).join(" "), fill: "none", stroke: a[1], "stroke-width": 1.7, "stroke-dasharray": a[2] })); });
    s.appendChild(svg("line", { x1: x(24), x2: x(24), y1: 26, y2: 221, stroke: "#da8295", "stroke-dasharray": "3 4" }));
    s.appendChild(svg("text", { x: x(24) + 5, y: 18, fill: "#da8295", "font-size": 11 }, "Shift starts"));
    s.appendChild(svg("line", { x1: x(index), x2: x(index), y1: 25, y2: 221, stroke: color, opacity: .6 }));
    rows.forEach(function (r, i) { if (r[kind].unbounded) s.appendChild(svg("text", { x: x(i), y: 237, fill: color, "text-anchor": "middle", "font-size": 10 }, "∞")); });
    [[0, "Day 1"], [47, "48"], [95, "96"]].forEach(function (v) { s.appendChild(svg("text", { x: x(v[0]), y: 254, fill: "#a4b1d0", "font-size": 11, "text-anchor": v[0] === 95 ? "end" : "start" }, v[1])); }); return s;
  }
  function build(root) {
    if (activeCleanup) activeCleanup();
    root.classList.add("decision-lab");
    var config = { seed: 73, drift: 30, coverage: .9, shortCost: 12, rate: .025, capacity: 200 }, selected = 48, result, player = null;
    root.appendChild(h("p", { class: "dc-kicker", text: "UNCERTAINTY → INVENTORY → COST" }));
    root.appendChild(h("h2", { text: "A forecast can be accurate and still stock the wrong amount." }));
    root.appendChild(h("p", { class: "dc-lede", text: "Give two interval methods the same demand forecast. Change the shift, target coverage or shortage cost. Then inspect the stock decisions made before each outcome arrived." }));
    root.appendChild(h("div", { class: "dc-flow" }, ["84 days: fit a small forecast", "80 days: calibrate errors", "96 days: decide, reveal, update"].map(function (v) { return h("span", { text: v }); })));
    var controls = h("div", { class: "dc-controls" }), inputs = {};
    function control(key, label, min, max, step, scale, suffix) {
      var id = "dc-" + key, input = h("input", { id: id, type: "range", min: min, max: max, step: step, value: config[key] * scale }), output = h("output", { for: id });
      inputs[key] = { input: input, output: output, scale: scale, suffix: suffix };
      input.addEventListener("input", function () { config[key] = +input.value / scale; render(); }); controls.appendChild(h("label", { for: id }, [h("span", { text: label }), output, input]));
    }
    control("drift", "Demand change from day 25", -35, 65, 1, 1, " units");
    control("coverage", "Requested interval coverage", 70, 95, 1, 100, "%");
    control("shortCost", "Cost per unit short", 1, 30, 1, 1, " credits");
    control("rate", "Adaptive learning rate γ", 1, 100, 1, 1000, "");
    control("capacity", "Daily stock limit", 120, 260, 5, 1, " units"); root.appendChild(controls);
    var actions = h("div", { class: "dc-actions" });
    function button(text, fn) { var b = h("button", { type: "button", text: text }); b.addEventListener("click", fn); return b; }
    actions.appendChild(button("Stable demand", function () { config.drift = 0; render(); }));
    actions.appendChild(button("Sudden increase", function () { config.drift = 45; render(); }));
    actions.appendChild(button("Another demand sample", function () { config.seed++; render(); }));
    actions.appendChild(button("Reset", function () { config = { seed: 73, drift: 30, coverage: .9, shortCost: 12, rate: .025, capacity: 200 }; selected = 48; render(); }));
    var enlarged = false, expand = button("Enlarge charts for detail", function () { enlarged = !enlarged; root.classList.toggle("dc-expanded", enlarged); expand.textContent = enlarged ? "Fit charts to panels" : "Enlarge charts for detail"; expand.setAttribute("aria-pressed", String(enlarged)); }); expand.setAttribute("aria-pressed", "false"); actions.appendChild(expand); root.appendChild(actions);
    var plots = h("div", { class: "dc-plots" }), metrics = h("div", { class: "dc-table-wrap", tabindex: "0", "aria-label": "Scrollable method comparison" }); root.appendChild(plots);
    root.appendChild(h("p", { class: "dc-small", text: "White: actual demand · dashed: the same frozen point forecast · shaded: prediction interval. Pink marks the distribution shift. ∞ marks an unbounded interval, displayed only up to the chart edge. Enlarge the charts for readable detail, then scroll each panel horizontally." }));
    root.appendChild(h("p", { class: "dc-small", text: "Comparison below: all 96 decision days. Replay changes the inspected day, while full-period coverage and cost remain fixed." }));
    root.appendChild(metrics);
    var day = h("input", { type: "range", min: "1", max: "96", value: selected + 1, id: "dc-day" }), readout = h("div", { class: "dc-readout", "aria-live": "polite" });
    day.addEventListener("input", function () { selected = +day.value - 1; render(false); });
    var dayControls = h("section", { class: "dc-replay", "aria-label": "Decision day playback" }), playerHost = h("div");
    dayControls.appendChild(h("div", { class: "dc-day" }, [h("label", { for: "dc-day", text: "Inspect a decision day" }), day]));
    dayControls.appendChild(playerHost); root.appendChild(dayControls); root.appendChild(readout);
    var conclusion = h("p", { class: "dc-conclusion" }); root.appendChild(conclusion);
    root.appendChild(h("div", { class: "dc-explain" }, [
      h("article", {}, [h("h3", { text: "Fixed split conformal" }), h("p", { text: "Fit the point model on 84 observations. Rank the absolute errors on 80 separate calibration observations and keep that interval radius fixed. The usual marginal coverage guarantee needs exchangeability of calibration and test scores. The deliberately shifted time series does not meet that assumption." })]),
      h("article", {}, [h("h3", { text: "Adaptive conformal inference" }), h("p", { text: "Recompute the error quantile from the last 80 observed errors. After revealing each outcome, update αₜ₊₁ = αₜ + γ(α − missₜ). Misses lower αₜ and tend to widen the next interval. This feedback follows Gibbs and Candès’ ACI rule. It targets long-run error frequency, not coverage on every day or subgroup." })]),
      h("article", {}, [h("h3", { text: "A one-period stock decision" }), h("p", { text: "Each day, order to that method’s upper interval bound, capped by the stock limit. Charge the chosen penalty for each unmet unit and 2 credits per excess unit. This is a repeated one-period newsvendor-style calculation, not a replenishment system: no carry-over, lead time or correlated stockouts. The upper-bound policy is not claimed to be cost-optimal." })])
    ]));
    root.appendChild(h("p", { class: "dc-note", text: "No α clipping is hidden here. If the required empirical quantile exceeds the largest calibration score, the interval is genuinely unbounded; if αₜ ≥ 1, it is empty. These cases count in coverage and width. Inventory remains capped, so even an unbounded prediction interval cannot eliminate physical shortages. More coverage can cost more; average coverage can hide failure just after a shift." }));
    var detail = h("details", { class: "dc-code" }, [h("summary", { text: "Inspect and download the exact running experiment" })]), code = h("code"); detail.appendChild(h("pre", {}, [code])); detail.appendChild(button("Download runnable decision experiment (.js)", function () { save("conformal-inventory-seed-" + config.seed + ".js", source(config)); })); root.appendChild(detail);
    root.appendChild(h("h3", { text: "How a team would use this" }));
    root.appendChild(h("p", { class: "dc-lede", text: "The operations owner supplies stock limits and failure costs. A data scientist validates coverage by horizon and demand regime, including the first days after change. An engineer monitors delayed outcomes, interval width and stock-limit hits. Pilot against the existing order policy, and keep its fallback until realised service and cost improve." }));
    root.appendChild(h("p", { class: "dc-sources" }, [document.createTextNode("Primary methods: "), h("a", { href: "https://arxiv.org/abs/2107.07511", target: "_blank", rel: "noopener", text: "Angelopoulos & Bates: split conformal prediction" }), document.createTextNode(" · "), h("a", { href: "https://arxiv.org/abs/2106.00170", target: "_blank", rel: "noopener", text: "Gibbs & Candès: adaptive conformal inference" }), document.createTextNode(". Original local implementation on seeded synthetic demand; not a paper benchmark or learned foundation model. Sources checked 19 December 2026.") ]));
    function render(recalculate) {
      if (recalculate !== false && player) player.userPause();
      if (!result || recalculate !== false) result = evaluate(config); Object.keys(inputs).forEach(function (key) { var x = inputs[key]; x.input.value = config[key] * x.scale; x.output.textContent = fmt(key === "coverage" ? 100 * config[key] : config[key], key === "rate" ? 3 : 0) + x.suffix; }); day.value = selected + 1;
      var finiteValues = []; result.rows.forEach(function (r) { finiteValues.push(r.actual, r.point); ["split", "adaptive"].forEach(function (key) { if (Number.isFinite(r[key].lower)) finiteValues.push(r[key].lower); if (Number.isFinite(r[key].upper)) finiteValues.push(r[key].upper); }); });
      var bounds = [Math.min.apply(null, finiteValues) - 8, Math.max.apply(null, finiteValues) + 8];
      plots.textContent = ""; ["split", "adaptive"].forEach(function (key) { plots.appendChild(h("section", { tabindex: "0", "aria-label": (key === "split" ? "Frozen" : "Adaptive") + " interval chart, horizontally scrollable when enlarged" }, [h("h3", { text: key === "split" ? "Frozen calibration" : "Online adaptation" }), chart(result, key, selected, bounds)])); });
      metrics.textContent = ""; metrics.appendChild(h("table", {}, [h("caption", { text: "Full 96-day results" }), h("thead", {}, [h("tr", {}, ["Method", "Observed coverage", "Mean width", "Unbounded days", "Realised cost"].map(function (text) { return h("th", { scope: "col", text: text }); }))]), h("tbody", {}, ["split", "adaptive"].map(function (key) { var v = result[key]; return h("tr", {}, [h("th", { scope: "row", text: key === "split" ? "Split conformal" : "Adaptive conformal" }), h("td", { text: fmt(v.coverage * 100) + "%" }), h("td", { text: fmt(v.width) + " units" }), h("td", { text: v.unbounded + " / 96" }), h("td", { text: fmt(v.cost, 0) + " credits" })]); }))]));
      var row = result.rows[selected]; readout.setAttribute("aria-live", player && player.isPlaying() ? "off" : "polite"); readout.textContent = "";
      readout.appendChild(h("strong", { text: "Day " + row.day + " · demand " + fmt(row.actual) + " · forecast " + fmt(row.point) }));
      ["split", "adaptive"].forEach(function (key) { var v = row[key]; readout.appendChild(h("p", { text: (key === "split" ? "Frozen" : "Adaptive") + ": order " + fmt(v.order) + "; " + fmt(v.shortage) + " units short, " + fmt(v.excess) + " excess; cost " + fmt(v.cost) + " credits. " + (v.unbounded ? "Unbounded interval." : v.empty ? "Empty interval." : "Interval [" + fmt(v.lower) + ", " + fmt(v.upper) + "].") })); });
      readout.appendChild(h("p", { class: "dc-small", text: "Adaptive α before observing this day: " + fmt(row.alphaBefore, 4) + "; after observing it: " + fmt(row.alphaAfter, 4) + ". Average finite adaptive interval width: " + fmt(result.adaptive.finiteWidth) + " units; empty intervals: " + result.adaptive.empty + "." }));
      var gap = result.adaptive.cost - result.split.cost;
      conclusion.textContent = "On seed " + config.seed + ", adaptive coverage is " + fmt(result.adaptive.coverage * 100) + "% against a " + fmt(config.coverage * 100) + "% target; frozen coverage is " + fmt(result.split.coverage * 100) + "%. The adaptive order policy costs " + fmt(Math.abs(gap), 0) + " credits " + (gap <= 0 ? "less" : "more") + ". " + (result.adaptive.unbounded ? "Some adaptive intervals became unbounded; inspect those days before treating coverage as a useful service level. " : "") + "These are realised outcomes on this sample, not a promise about the next one.";
      code.textContent = source(config);
      if (player) player.set(selected, false);
    }
    render();
    if (window.TimelinePlayer) player = window.TimelinePlayer.bindRange(day, { container: playerHost, label: "Decision day", note: "Replays the decisions already computed for this scenario. Both cursors move together; full-period coverage and cost stay unchanged. No model is refitted.", format: function (value) { return "Day " + value; }, observeElement: dayControls });
    function cleanup() { if (player) player.dispose(); player = null; }
    activeCleanup = cleanup;
    return { evaluate: function () { return result; }, cleanup: cleanup };
  }
  window.DecisionLab = { build: build, cleanup: function () { if (activeCleanup) activeCleanup(); activeCleanup = null; }, core: { evaluate: evaluate, generate: generate, radius: radius, source: source } };
})();
