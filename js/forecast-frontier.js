/* Forecasting frontier: five transparent, runnable mechanism sketches.
 * These are deliberately small statistical analogues, NOT the paper models.
 * No trained paper weights, external inference or future targets are used.
 * Every calibration prediction is made from a prefix ending before its target.
 */
(function () {
  "use strict";
  var H = 24, ORIGIN = 120, PERIOD = 12, activeCleanup = null, activeSelect = null;
  var COLORS = ["#99a2c2", "#d9b25f", "#bfa1f7", "#65c8ba", "#7d92ff", "#ec9fae"];
  var MODELS = [
    { id: "baseline", name: "Seasonal naive", short: "Repeat the last cycle", kind: "Reference", color: COLORS[0], steps: ["Last 12 values", "Repeat", "Point forecast"], hook: "The minimum useful comparison. Complexity has to earn its place." },
    { id: "freta", name: "FreTA", short: "Adapt when the world changes", kind: "Test-time adaptation", color: COLORS[1], date: "11 Dec 2026 · preprint", url: "https://arxiv.org/abs/2612.18035", steps: ["Frozen forecast", "Trend + spectrum", "Adapted forecast"], hook: "A stable model can become stale when demand level, trend or seasonality changes.", paper: "FreTA adds a Legendre trend adapter, frequency-specific shaping and a low-rank cross-variate mixer to a frozen model. The paper reports 9.70% average MSE reduction across 144 configurations; that is a reported benchmark result, not the result of this page.", demo: "Here: a frozen harmonic regression is corrected by a recent harmonic fit. This illustrates trend and frequency adaptation, without FreTA’s trained adapters or cross-variate mixer.", use: "Demand planning after a product mix or shopping-pattern shift. Keep the trusted backbone and test whether small updates recover accuracy.", risk: "Rapid adaptation can chase temporary noise. Use only observations available at the forecast time, limit updates, and keep a rollback baseline.", probe: "Increase the drift. Then turn recent adaptation off to compare a frozen forecast with an adaptive one.", evidence: "Title, date, mechanism and average result checked against the arXiv indexed abstract, 19 Dec 2026." },
    { id: "timeh2o", name: "TimeH2O", short: "Forecast a range of futures", kind: "Probabilistic foundation model", color: COLORS[2], date: "9 Dec 2026 · preprint", url: "https://arxiv.org/abs/2612.13597", steps: ["Real + synthetic priors", "History → decoder", "Future quantiles"], hook: "A planner needs to know how much stock is enough, not just the most likely demand.", paper: "TimeH2O learns from real series and synthetic temporal causal models, predicts quantiles and uses a separately trained adapter for known future covariates. Its paper reports leading zero-shot GIFT-Eval scores and first place on fev-bench as of October 2026. These claims are not independently reproduced here.", demo: "Here: several simple statistical forecasts form an ensemble, with intervals estimated from historical errors. No TimeH2O network or pretrained causal prior runs in this browser.", use: "New products, sparse local data, energy procurement and capacity planning where uncertainty changes the action.", risk: "Zero-shot does not mean calibrated on your data. Audit interval coverage by horizon and subgroup; a learned causal prior is not proof of a real causal effect.", probe: "Raise the noise. Compare interval width with actual coverage, then raise the cost of running short.", evidence: "Primary arXiv abstract checked, 19 Dec 2026. Leaderboard statements retain the paper’s October 2026 date." },
    { id: "fit2mix", name: "Fit2Mix", short: "Fit locally, combine cheaply", kind: "Small shared readout", color: COLORS[3], date: "4 Dec 2026 · preprint", url: "https://arxiv.org/abs/2612.04974", steps: ["Local operators", "Historical backtests", "Weighted mixture"], hook: "Thousands of small forecasting requests can make inference cost as important as accuracy.", paper: "Fit2Mix fits local operators, evaluates them inside the visible history and combines their trajectories with a learned readout containing 2,430 shared parameters. The small shared parameter count does not include request-time fitting work and does not guarantee the lowest error on every task.", demo: "Here: seasonal repetition, a damped trend and a harmonic fit receive inverse-error weights from three earlier forecast origins. These are transparent weights, not Fit2Mix’s pretrained readout or full dual-bank design.", use: "Store–SKU demand, embedded monitoring and CPU services with strict latency or memory budgets.", risk: "Weak or short histories can make reliability estimates unstable. Benchmark actual peak memory and tail latency on your target hardware.", probe: "Change seasonality and drift. Watch the operator weights change as different local patterns earn support.", evidence: "Title, date, operator workflow and parameter count checked against the arXiv indexed abstract, 19 Dec 2026." },
    { id: "chronos", name: "Chronos-2", short: "Use related series and drivers", kind: "Multivariate foundation model", color: COLORS[4], date: "30 Oct 2026 · extended paper", url: "https://arxiv.org/abs/2610.41956", steps: ["Targets + covariates", "Group attention", "Joint quantiles"], hook: "A demand spike can be predictable when a promotion or another connected signal is visible.", paper: "Chronos-2 models relationships across series and heterogeneous covariates and produces probabilistic forecasts without task-specific training. The official model card describes a 120M-parameter encoder using group attention. The supplied October paper is an extended research reference, not the original model launch.", demo: "Here: regularised regression uses the target history and a scheduled external driver. It demonstrates the value and risk of covariates; it does not implement attention, cross-series foundation learning or Chronos-2 weights.", use: "Energy load with weather forecasts, retailer demand with scheduled promotions, or capacity planning across related service metrics.", risk: "Future realised weather, sales or revised economic values are not available at forecast time. Use the contemporaneous forecast or a genuinely known schedule.", probe: "Raise the driver effect and toggle access to the schedule. The same future targets are kept hidden in both runs.", evidence: "ArXiv indexed abstract and official Amazon model card checked, 19 Dec 2026.", extra: "https://huggingface.co/amazon/chronos-2" },
    { id: "timeomni", name: "TimeOmni-o1", short: "Connect context to the forecast", kind: "Series ↔ language coupling", color: COLORS[5], date: "2026 · preprint", url: "https://arxiv.org/abs/2611.12902", steps: ["Series → text model", "Context instruction", "→ Series forecast"], hook: "A closure or launch announcement may change demand before any evidence appears in the numbers.", paper: "TimeOmni-o1 connects a time-series foundation model and a language model in both directions. Numerical representations inform the language model; contextual reasoning feeds back into numerical forecasting. The primary abstract and official source repository confirm this scope. The repository does not yet include the trained coupled-model weights or MMTR data; no numerical benchmark claim is reproduced here.", demo: "Here: a structured event note adds a timed effect to a numerical forecast. This is an explicit rule, not an LLM or a learned bidirectional adapter. Set the note to wrong-sign to see confident but incorrect context hurt.", use: "Demand around a planned closure, support staffing during a launch, or asset planning with timestamped operational reports.", risk: "Text can be stale, wrong or published after the forecast. Preserve timestamps, provenance and a numerical fallback; test with and without context.", probe: "Enable the future event, then switch the note from correct to wrong-sign. More information only helps when it is reliable.", evidence: "Primary abstract and official source repository checked, 19 Dec 2026. Trained coupled-model weights and MMTR data are not included in the release.", extra: "https://github.com/OpenTSLab/TimeOmni-o1" }
  ];

  function mean(a) { return a.reduce(function (s, x) { return s + x; }, 0) / (a.length || 1); }
  function quantile(a, p) { var b = a.slice().sort(function (x, y) { return x - y; }), j = Math.max(0, Math.min(b.length - 1, Math.floor(p * (b.length - 1)))); return b[j] || 0; }
  function rng(seed) { var n = seed >>> 0; return function () { n = (Math.imul(1664525, n) + 1013904223) >>> 0; return n / 4294967296; }; }
  function normal(r) { return Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r()); }
  function generate(cfg) {
    var r = rng(cfg.seed), y = [], drivers = [];
    for (var t = 0; t < ORIGIN + H; t++) {
      var driver = ((t % 17) < 4 ? 1 : 0) + 0.3 * Math.sin(t / 7);
      var shift = t >= 84 ? cfg.drift * (1 + 0.012 * (t - 84)) : 0;
      var seasonal = cfg.season * Math.sin(2 * Math.PI * t / PERIOD) * (t >= 84 ? 1.2 : 1);
      var event = t >= 130 && t < 138 ? cfg.event : 0;
      drivers.push(driver);
      y.push(Math.max(1, 120 + 0.12 * t + seasonal + shift + cfg.driver * driver + event + cfg.noise * normal(r)));
    }
    return { history: y.slice(0, ORIGIN), actual: y.slice(ORIGIN), pastDriver: drivers.slice(0, ORIGIN), futureDriver: drivers.slice(ORIGIN) };
  }
  // Ridge least squares. Columns are small and dimensionless for stability.
  function solve(X, y) {
    var p = X[0].length, A = Array.from({ length: p }, function () { return Array(p + 1).fill(0); });
    for (var i = 0; i < X.length; i++) for (var j = 0; j < p; j++) {
      A[j][p] += X[i][j] * y[i];
      for (var k = 0; k < p; k++) A[j][k] += X[i][j] * X[i][k];
    }
    for (j = 1; j < p; j++) A[j][j] += 0.12;
    for (j = 0; j < p; j++) {
      var pivot = j;
      for (i = j + 1; i < p; i++) if (Math.abs(A[i][j]) > Math.abs(A[pivot][j])) pivot = i;
      var row = A[j]; A[j] = A[pivot]; A[pivot] = row;
      var d = A[j][j] || 1e-9;
      for (k = j; k <= p; k++) A[j][k] /= d;
      for (i = 0; i < p; i++) if (i !== j) { var z = A[i][j]; for (k = j; k <= p; k++) A[i][k] -= z * A[j][k]; }
    }
    return A.map(function (v) { return v[p]; });
  }
  function features(t, n, driver, withDriver) {
    var f = [1, (t - n) / 24, Math.sin(2 * Math.PI * t / PERIOD), Math.cos(2 * Math.PI * t / PERIOD)];
    if (withDriver) f.push(driver || 0);
    return f;
  }
  function harmonic(history, horizon, windowSize, pastDriver, futureDriver) {
    var n = history.length, start = Math.max(0, n - windowSize), useDriver = !!pastDriver;
    var X = history.slice(start).map(function (_, i) { return features(start + i, n, useDriver ? pastDriver[start + i] : 0, useDriver); });
    var beta = solve(X, history.slice(start));
    return Array.from({ length: horizon }, function (_, i) { var f = features(n + i, n, useDriver ? futureDriver[i] : 0, useDriver); return Math.max(0, f.reduce(function (s, v, j) { return s + v * beta[j]; }, 0)); });
  }
  function seasonal(history, horizon) { var n = history.length; return Array.from({ length: horizon }, function (_, i) { return history[n - PERIOD + i % PERIOD]; }); }
  function damped(history, horizon) {
    var n = history.length, recent = mean(history.slice(-6)), earlier = mean(history.slice(-12, -6)), slope = (recent - earlier) / 6;
    return Array.from({ length: horizon }, function (_, i) { return Math.max(0, recent + slope * (1 - Math.pow(0.9, i + 4)) / 0.1); });
  }
  function mixture(history, horizon) {
    var operators = [seasonal, damped, function (a, h) { return harmonic(a, h, 36); }], losses = [1, 1, 1], n = history.length;
    [n - 36, n - 24, n - 12].forEach(function (o) {
      operators.forEach(function (op, j) { var p = op(history.slice(0, o), 12); for (var i = 0; i < 12; i++) losses[j] += Math.abs(history[o + i] - p[i]); });
    });
    var weights = losses.map(function (e) { return 1 / e; }), total = weights.reduce(function (a, b) { return a + b; }, 0);
    weights = weights.map(function (x) { return x / total; });
    var preds = operators.map(function (op) { return op(history, horizon); });
    return { pred: Array.from({ length: horizon }, function (_, i) { return preds.reduce(function (s, p, j) { return s + p[i] * weights[j]; }, 0); }), weights: weights };
  }
  function predict(id, history, horizon, pastDriver, futureDriver, cfg, eventNote) {
    if (id === "baseline") return seasonal(history, horizon);
    if (id === "fit2mix") return mixture(history, horizon).pred;
    if (id === "timeh2o") {
      var a = harmonic(history, horizon, 60), b = harmonic(history, horizon, 36), c = seasonal(history, horizon);
      return a.map(function (v, i) { return 0.3 * v + 0.5 * b[i] + 0.2 * c[i]; });
    }
    if (id === "freta") {
      var frozenHistory = history.slice(0, Math.min(72, history.length));
      var frozen = harmonic(frozenHistory, history.length - frozenHistory.length + horizon, 72).slice(history.length - frozenHistory.length);
      if (!cfg.adapt) return frozen;
      var adapted = harmonic(history, horizon, 36);
      return frozen.map(function (v, i) { return v + 0.9 * (adapted[i] - v); });
    }
    var p = harmonic(history, horizon, 36, cfg.covariates ? pastDriver : null, cfg.covariates ? futureDriver : null);
    if (id === "timeomni" && cfg.context !== "none" && eventNote) {
      p = p.map(function (v, i) { var inWindow = i >= eventNote.start && i < eventNote.end; return Math.max(0, v + (inWindow ? eventNote.effect * (cfg.context === "wrong" ? -1 : 1) : 0)); });
    }
    return p;
  }
  function evaluate(cfg) {
    var data = generate(cfg), note = { start: 10, end: 18, effect: cfg.event }, rows = [];
    MODELS.forEach(function (m) {
      var errors = [];
      // 3 origins × 12 steps, all before the displayed forecast cutoff.
      [72, 84, 96].forEach(function (o) {
        var p = predict(m.id, data.history.slice(0, o), 12, data.pastDriver.slice(0, o), data.pastDriver.slice(o, o + 12), cfg, null);
        p.forEach(function (v, i) { errors.push(data.history[o + i] - v); });
      });
      var pred = predict(m.id, data.history, H, data.pastDriver, data.futureDriver, cfg, note);
      var radius = quantile(errors.map(Math.abs), 0.8), q = cfg.shortCost / (cfg.shortCost + cfg.excessCost), shift = quantile(errors, q);
      var lower = pred.map(function (x) { return Math.max(0, x - radius); }), upper = pred.map(function (x) { return x + radius; });
      var order = pred.map(function (x) { return Math.max(0, x + shift); });
      var abs = pred.map(function (v, i) { return Math.abs(v - data.actual[i]); });
      var cost = order.reduce(function (s, v, i) { var e = data.actual[i] - v; return s + Math.max(e, 0) * cfg.shortCost + Math.max(-e, 0) * cfg.excessCost; }, 0);
      rows.push({ id: m.id, pred: pred, lower: lower, upper: upper, order: order, errors: errors, mae: mean(abs), rmse: Math.sqrt(mean(abs.map(function (x) { return x * x; }))), wape: 100 * abs.reduce(function (a, b) { return a + b; }, 0) / data.actual.reduce(function (a, b) { return a + b; }, 0), coverage: 100 * mean(data.actual.map(function (v, i) { return v >= lower[i] && v <= upper[i] ? 1 : 0; })), cost: cost, radius: radius, q: q });
    });
    return { data: data, rows: rows, weights: mixture(data.history, H).weights, note: note };
  }

  function el(tag, attrs, children) { var node = document.createElement(tag); Object.keys(attrs || {}).forEach(function (k) { if (k === "text") node.textContent = attrs[k]; else node.setAttribute(k, attrs[k]); }); (children || []).forEach(function (c) { if (c) node.appendChild(c); }); return node; }
  function svg(tag, attrs, text) { var n = document.createElementNS("http://www.w3.org/2000/svg", tag); Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); }); if (text != null) n.textContent = text; return n; }
  function fmt(n, digits) { return n.toLocaleString("en-GB", { maximumFractionDigits: digits == null ? 1 : digits, minimumFractionDigits: digits || 0 }); }
  function para(t, cls) { return el("p", { class: cls || "", text: t }); }
  function link(label, url) { return el("a", { href: url, target: "_blank", rel: "noopener noreferrer", text: label }); }
  function section(root, title, desc) { var s = el("section", { class: "ff-section" }, [el("h2", { text: title }), para(desc, "ff-intro")]); root.appendChild(s); return s; }
  function download(name, data, type) { var blob = new Blob([data], { type: type }), url = URL.createObjectURL(blob), a = el("a", { href: url, download: name }); a.click(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000); }
  function button(text, click, cls) { var b = el("button", { type: "button", class: "ff-button " + (cls || ""), text: text }); b.addEventListener("click", click); return b; }
  function table(headers, rows) { return el("div", { class: "ff-table-scroll", tabindex: "0", role: "region", "aria-label": "Scrollable comparison table" }, [el("table", {}, [el("thead", {}, [el("tr", {}, headers.map(function (x) { return el("th", { scope: "col", text: x }); }))]), el("tbody", {}, rows.map(function (r) { return el("tr", {}, r.map(function (v, i) { return el(i ? "td" : "th", i ? { text: String(v) } : { scope: "row", text: String(v) }); })); }))])]); }

  function chart(data, row, small, baseline, revealed) {
    revealed = revealed == null ? H : revealed;
    var width = small ? 420 : 960, height = small ? 190 : 360, margin = { l: small ? 42 : 55, r: 20, t: 28, b: 37 };
    var start = small ? 96 : 48, values = data.history.slice(start).concat(data.actual, row.upper, row.lower), lo = Math.max(0, Math.min.apply(null, values) - 15), hi = Math.max.apply(null, values) + 15;
    var x = function (t) { return margin.l + (t - start) / (ORIGIN + H - 1 - start) * (width - margin.l - margin.r); };
    var y = function (v) { return height - margin.b - (v - lo) / (hi - lo) * (height - margin.t - margin.b); };
    var g = svg("svg", { viewBox: "0 0 " + width + " " + height, role: "img", "data-revealed": revealed, "aria-label": "Fixed-origin demand forecast, with " + revealed + " of 24 future actuals revealed" });
    g.appendChild(svg("title", {}, "Forecast compared with held-out demand. Numeric values are available in the results table and CSV export."));
    g.appendChild(svg("rect", { x: x(119.5), y: margin.t, width: width - margin.r - x(119.5), height: height - margin.t - margin.b, fill: "#d9b25f", opacity: 0.035 }));
    for (var j = 0; j < 4; j++) { var v = lo + j / 3 * (hi - lo); g.appendChild(svg("line", { x1: margin.l, y1: y(v), x2: width - margin.r, y2: y(v), stroke: "#252d46" })); g.appendChild(svg("text", { x: margin.l - 8, y: y(v) + 4, "text-anchor": "end", fill: "#aab3d2", "font-size": 11 }, fmt(v, 0))); }
    function path(a, offset) { return a.map(function (v, i) { return (i ? "L" : "M") + x(offset + i).toFixed(2) + "," + y(v).toFixed(2); }).join(" "); }
    var poly = row.upper.map(function (v, i) { return x(ORIGIN + i) + "," + y(v); }).concat(row.lower.map(function (v, i) { return x(ORIGIN + i) + "," + y(v); }).reverse()).join(" ");
    var color = MODELS.filter(function (m) { return m.id === row.id; })[0].color;
    g.appendChild(svg("polygon", { points: poly, fill: color, opacity: 0.14 }));
    g.appendChild(svg("path", { d: path(data.history.slice(start), start), fill: "none", stroke: "#9ba7d4", "stroke-width": 2 }));
    if (baseline && baseline.id !== row.id) g.appendChild(svg("path", { d: path(baseline.pred, ORIGIN), fill: "none", stroke: "#99a2c2", "stroke-dasharray": "3 5", "stroke-width": 1.4 }));
    g.appendChild(svg("path", { class: "ff-actual-path", d: path(data.actual.slice(0, revealed), ORIGIN), fill: "none", stroke: "#f0f3ff", "stroke-dasharray": "5 5", "stroke-width": 2 }));
    g.appendChild(svg("path", { d: path(row.pred, ORIGIN), fill: "none", stroke: color, "stroke-width": 2.8 }));
    g.appendChild(svg("line", { x1: x(119.5), x2: x(119.5), y1: margin.t, y2: height - margin.b, stroke: "#d9b25f", "stroke-dasharray": "3 4", opacity: 0.7 }));
    g.appendChild(svg("text", { x: x(119.5) + 5, y: 17, fill: "#d9b25f", "font-size": 11 }, "Forecast cutoff"));
    [start, 119, 143].forEach(function (t) { g.appendChild(svg("text", { x: x(t), y: height - 13, fill: "#aab3d2", "text-anchor": t === 143 ? "end" : "middle", "font-size": 11 }, t < 120 ? "Week " + (t + 1) : "+24 weeks")); });
    var current = revealed ? ORIGIN + revealed - 1 : ORIGIN - .5, cx = x(current);
    g.appendChild(svg("line", { class: "ff-replay-cursor", x1: cx, x2: cx, y1: margin.t, y2: height - margin.b, stroke: "#f0d48b", "stroke-width": 1.5 }));
    if (revealed) {
      g.appendChild(svg("circle", { cx: cx, cy: y(row.pred[revealed - 1]), r: small ? 3 : 4.5, fill: color, stroke: "#080e1d", "stroke-width": 1.5 }));
      g.appendChild(svg("circle", { cx: cx, cy: y(data.actual[revealed - 1]), r: small ? 3 : 4.5, fill: "#f0f3ff", stroke: "#080e1d", "stroke-width": 1.5 }));
    }
    g.appendChild(svg("text", { x: cx - 5, y: height - margin.b - 8, "text-anchor": "end", fill: "#f0d48b", "font-size": 11 }, revealed ? "+" + revealed : "Cutoff"));
    return g;
  }

  function architecture(model) {
    var list = el("ol", { class: "ff-flow", "aria-label": model.name + " research architecture" });
    model.steps.forEach(function (label, i) { list.appendChild(el("li", {}, [el("span", { class: "ff-flow-num", text: "0" + (i + 1) }), el("span", { text: label })])); });
    return list;
  }

  function build(root) {
    if (activeCleanup) activeCleanup();
    root.classList.add("ff-root");
    var cfg = { seed: 42, drift: 24, season: 22, driver: 30, event: -40, noise: 7, shortCost: 8, excessCost: 2, adapt: true, covariates: true, context: "correct" };
    var selected = "freta", result, preset = "Retail demand", revealAll = false;
    var revealed = 0, playing = false, timer = null, speed = 1, disposed = false, autoReplay = null;
    var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    root.appendChild(el("div", { class: "ff-notice" }, [el("strong", { text: "Research ideas, made tangible." }), para("All five studies are covered below. The experiments are real JavaScript calculations on seeded synthetic data. They explain mechanisms; they do not run the published foundation models or reproduce their benchmark scores.")]));
    var intro = section(root, "One business question. Five ways to improve the answer.", "How much capacity should you commit before you know demand? Change the business conditions, inspect the mechanisms, and compare forecast errors with the cost of the resulting decision.");
    var cards = el("div", { class: "ff-model-grid" });
    MODELS.slice(1).forEach(function (m) {
      var b = button("", function () { select(m.id); detail.scrollIntoView({ behavior: motion.matches ? "auto" : "smooth", block: "start" }); }, "ff-model-card");
      b.dataset.model = m.id; b.style.setProperty("--ff-accent", m.color);
      b.appendChild(el("span", { class: "ff-kicker", text: m.kind })); b.appendChild(el("h3", { text: m.name })); b.appendChild(para(m.short)); b.appendChild(architecture(m));
      cards.appendChild(b);
    });
    intro.appendChild(cards);

    var lab = section(root, "The decision lab", "120 observed weeks → a frozen cutoff → 24 unseen weeks. Every approach sees the same history. Scheduled covariates and the event note are separate inputs available at the cutoff.");
    var presets = el("div", { class: "ff-presets", role: "group", "aria-label": "Business scenario presets" });
    [
      { name: "Retail demand", drift: 24, season: 22, driver: 30, event: -40, noise: 7, shortCost: 8, excessCost: 2 },
      { name: "Energy capacity", drift: 10, season: 38, driver: 45, event: 25, noise: 12, shortCost: 15, excessCost: 3 },
      { name: "Support staffing", drift: 35, season: 10, driver: 18, event: 55, noise: 15, shortCost: 10, excessCost: 5 }
    ].forEach(function (p) { var b = button(p.name, function () { preset = p.name; Object.keys(p).forEach(function (k) { if (k !== "name") cfg[k] = p[k]; }); sync(); render(); }); b.dataset.preset = p.name; presets.appendChild(b); });
    lab.appendChild(presets);
    var controls = el("div", { class: "ff-controls" }), inputs = {};
    function slider(key, label, min, max, step, unit) {
      var id = "ff-" + key, output = el("output", { for: id }), input = el("input", { type: "range", id: id, min: min, max: max, step: step, value: cfg[key] });
      var wrap = el("div", { class: "ff-control" }, [el("label", { for: id }, [el("span", { text: label }), output]), input]);
      inputs[key] = { input: input, output: output, unit: unit || "" };
      input.addEventListener("input", function () { cfg[key] = Number(input.value); preset = "Custom scenario"; sync(); render(); }); controls.appendChild(wrap);
    }
    slider("drift", "Structural shift after week 84", -35, 60, 1, " units");
    slider("season", "Seasonal swing", 0, 45, 1, " units");
    slider("driver", "Scheduled driver effect", 0, 60, 1, " units");
    slider("event", "Future event effect (+11 to +18)", -65, 65, 1, " units");
    slider("noise", "Unpredictable variation", 1, 25, 1, " units");
    slider("shortCost", "Cost per unit short", 1, 20, 1, " credits");
    slider("excessCost", "Cost per excess unit", 1, 10, 1, " credits");
    lab.appendChild(controls);
    var switches = el("div", { class: "ff-switches" });
    function checkbox(key, label) { var i = el("input", { type: "checkbox", id: "ff-" + key }); i.checked = cfg[key]; i.addEventListener("change", function () { cfg[key] = i.checked; render(); }); switches.appendChild(el("label", { for: "ff-" + key }, [i, document.createTextNode(label)])); }
    checkbox("adapt", "FreTA sketch: recent adaptation"); checkbox("covariates", "Covariate sketches: known driver schedule");
    var context = el("select", { id: "ff-context" }, [el("option", { value: "correct", text: "Correct event note" }), el("option", { value: "none", text: "No event note" }), el("option", { value: "wrong", text: "Wrong-sign event note" })]);
    context.addEventListener("change", function () { cfg.context = context.value; render(); });
    switches.appendChild(el("label", { for: "ff-context" }, [document.createTextNode("TimeOmni sketch: "), context])); lab.appendChild(switches);
    var seedRow = el("div", { class: "ff-actions" }, [button("Try another sample", function () { cfg.seed++; render(); }), button("Reset experiment", function () { cfg = { seed: 42, drift: 24, season: 22, driver: 30, event: -40, noise: 7, shortCost: 8, excessCost: 2, adapt: true, covariates: true, context: "correct" }; preset = "Retail demand"; inputs; root.querySelector("#ff-adapt").checked = true; root.querySelector("#ff-covariates").checked = true; context.value = "correct"; sync(); render(); })]);
    var stateText = para("", "ff-caption"); seedRow.appendChild(stateText); lab.appendChild(seedRow);
    var scenarioText = para("", "ff-scenario"); lab.appendChild(scenarioText);
    var tabs = el("div", { class: "ff-tabs", role: "group", "aria-label": "Select a forecasting mechanism" });
    MODELS.forEach(function (m) { var b = button(m.name, function () { select(m.id); }); b.dataset.tab = m.id; tabs.appendChild(b); }); lab.appendChild(tabs);
    var selectedSummary = para("", "ff-live-summary"); selectedSummary.setAttribute("aria-live", "polite"); lab.appendChild(selectedSummary);
    var replay = el("div", { class: "ff-replay", role: "group", "aria-label": "Forecast outcome replay" });
    var play = button("Play", function () { if (playing) userPause(); else { if (autoReplay) autoReplay.userPlay(); startReplay(); } }, "ff-play");
    var restart = button("Restart", function () { userPause(); revealed = 0; updateReplay(); });
    var step = button("Step forward", function () { userPause(); revealed = Math.min(H, revealed + 1); updateReplay(); });
    var scrub = el("input", { type: "range", id: "ff-replay-time", min: 0, max: H, value: 0, step: 1, "aria-label": "Revealed forecast week" });
    scrub.addEventListener("input", function () { var next = Number(scrub.value); userPause(); revealed = next; updateReplay(); });
    var timeLabel = el("span", { text: "Forecast cutoff · week 120" });
    var speedSelect = el("select", { id: "ff-replay-speed", "aria-label": "Replay speed" });
    [[.5, "0.5×"], [1, "1×"], [2, "2×"], [4, "4×"]].forEach(function (item) { var o = el("option", { value: item[0], text: item[1] }); o.selected = item[0] === speed; speedSelect.appendChild(o); });
    speedSelect.addEventListener("change", function () { speed = Number(speedSelect.value); if (playing) schedule(); });
    replay.appendChild(el("div", { class: "ff-replay-buttons" }, [play, restart, step]));
    replay.appendChild(el("label", { class: "ff-replay-time", for: "ff-replay-time" }, [timeLabel, scrub]));
    replay.appendChild(el("label", { class: "ff-replay-speed", for: "ff-replay-speed" }, [el("span", { text: "Speed" }), speedSelect])); lab.appendChild(replay);
    var replayNote = para("Replay reveals held-out actuals one week at a time against the same forecast issued at week 120. It does not refit, move the origin, or run a published model. Axes stay fixed during playback.", "ff-caption"); lab.appendChild(replayNote);
    var replayStatus = para("", "ff-replay-status"); replayStatus.setAttribute("role", "status"); replayStatus.setAttribute("aria-live", "polite"); lab.appendChild(replayStatus);
    var chartBox = el("div", { class: "ff-chart" }); lab.appendChild(chartBox);
    var pointReadout = para("", "ff-replay-point"); lab.appendChild(pointReadout);
    var cumulative = para("", "ff-replay-metrics"); lab.appendChild(cumulative);
    lab.appendChild(el("div", { class: "ff-legend" }, [para("━ Observed history"), para("┄ Held-out actual"), para("━ Selected sketch"), para("┈ Seasonal naive"), para("▰ Historical 80% error band")]));
    lab.appendChild(para("The interval uses the 80th percentile of absolute errors from 36 historical backtest predictions. It is a heuristic symmetric band, not a foundation-model quantile output or a coverage guarantee; uncertainty beyond the 12-week calibration horizon is uncalibrated.", "ff-caption"));
    var stats = el("div", { class: "ff-stats" }); lab.appendChild(stats);
    var explanation = para("", "ff-conclusion"); lab.appendChild(explanation);

    var detail = section(root, "Inside the selected approach", "Separate the research architecture from the small computation you can inspect here.");
    var detailBody = el("div", { class: "ff-detail" }); detail.appendChild(detailBody);
    var codeDetails = el("details", { class: "ff-code" }, [el("summary", { text: "Inspect the live JavaScript and current configuration" })]);
    var code = el("code"), pre = el("pre", {}, [code]); codeDetails.appendChild(pre);
    codeDetails.appendChild(para("This is the actual dispatch function used above. The exported script includes all helpers, synthetic inputs, historical calibration and evaluation. It runs in a browser console or Node without dependencies.", "ff-caption"));
    codeDetails.appendChild(button("Download runnable experiment (.js)", function () { download("forecast-mechanisms-seed-" + cfg.seed + ".js", source(cfg), "text/javascript"); })); detail.appendChild(codeDetails);

    var comparison = section(root, "Compare outputs, not just model names", "Full 24-week results, independent of replay position. All six rows are computed on this one synthetic holdout. The scores compare these teaching sketches only. They are not a ranking of FreTA, TimeH2O, Fit2Mix, Chronos-2 or TimeOmni-o1.");
    var tableBox = el("div"); comparison.appendChild(tableBox);
    var smallToggle = button("Show all six forecast illustrations", function () { revealAll = !revealAll; smallToggle.textContent = revealAll ? "Hide forecast illustrations" : "Show all six forecast illustrations"; smallToggle.setAttribute("aria-expanded", String(revealAll)); renderSmall(); }); smallToggle.setAttribute("aria-expanded", "false"); comparison.appendChild(smallToggle);
    var smalls = el("div", { class: "ff-small-multiples" }); comparison.appendChild(smalls);
    comparison.appendChild(button("Download forecast values + metrics (.csv)", function () {
      var lines = ["kind,approach,week,actual,forecast,lower,upper,capacity,mae,rmse,wape_pct,coverage_pct,cost_credits"];
      result.rows.forEach(function (r) { var m = MODELS.filter(function (x) { return x.id === r.id; })[0]; r.pred.forEach(function (v, i) { lines.push(["synthetic_mechanism", m.name + " sketch", i + 1, result.data.actual[i], v, r.lower[i], r.upper[i], r.order[i], r.mae, r.rmse, r.wape, r.coverage, r.cost].join(",")); }); });
      download("forecast-comparison-seed-" + cfg.seed + ".csv", lines.join("\n"), "text/csv");
    }));
    var values = el("details", { class: "ff-data" }, [el("summary", { text: "Read all 24 selected forecast values (includes unrevealed actuals)" })]), valuesBody = el("div"); values.appendChild(valuesBody); comparison.appendChild(values);

    var choose = section(root, "Which idea belongs in a real solution?", "These methods solve different parts of the system. An adaptive module can wrap a foundation model; a language pathway can add context; a small statistical service can remain the fallback.");
    choose.appendChild(table(["If the bottleneck is…", "Investigate", "Measure before choosing"], [
      ["A once-good model becomes stale", "FreTA / adaptation", "Rolling error after a shift; update cost; rollback performance"],
      ["Cold starts and uncertain futures", "TimeH2O / probabilistic foundations", "Quantile loss, horizon coverage, local data overlap"],
      ["CPU budget across many requests", "Fit2Mix / local mixtures", "p95 latency, peak RAM and error on real series"],
      ["Connected signals and known drivers", "Chronos-2 / multivariate foundations", "Covariate ablations; data vintages; gain over univariate"],
      ["Events appear first in text", "TimeOmni-o1 / multimodal coupling", "Timestamped event tests; wrong-context tests; fallback"],
      ["A simple recurring pattern already works", "Seasonal naive / ETS / ARIMA", "Stable out-of-time error and business cost"]
    ]));
    var conclusions = el("div", { class: "ff-takeaways" }, [
      el("article", {}, [el("h3", { text: "The economic test comes first" }), para("A one-point error reduction is useful only if it changes an order, staffing level or operational decision enough to justify the cost. Set the under- and over-capacity penalties with the decision owner before selecting a model.")]),
      el("article", {}, [el("h3", { text: "Information can beat architecture" }), para("A future promotion schedule or timely closure note can matter more than a larger network. The opposite holds when that context is wrong. Compare matched inputs and retain an ablation without each new signal.")]),
      el("article", {}, [el("h3", { text: "No universal winner" }), para("These papers use different model families, datasets and evaluation protocols. Their headline percentages cannot be placed in one fair league table. Use the same forecast origins, horizons, data vintages, baselines and cost function for your own comparison.")])
    ]); choose.appendChild(conclusions);
    var production = section(root, "From demonstration to a delivery team", "A practical pilot should turn the research question into an owned decision, a reproducible comparison and a monitored service.");
    production.appendChild(el("ol", { class: "ff-delivery" }, [
      el("li", {}, [el("b", { text: "1 · Product owner + domain expert" }), para("Define the action, forecast horizon, service level and asymmetric error costs. Pick one operational workflow with a measurable baseline.")]),
      el("li", {}, [el("b", { text: "2 · Data engineer" }), para("Create versioned, time-stamped series, known-future schedules and text sources. Store missingness, revisions and availability times; build a data contract for every input.")]),
      el("li", {}, [el("b", { text: "3 · Data scientist" }), para("Pin model/checkpoint versions. Run expanding or rolling-origin tests, calibrate on a separate period, report subgroup and horizon metrics, and keep the final evaluation untouched by selection.")]),
      el("li", {}, [el("b", { text: "4 · ML / software engineer" }), para("Measure throughput and p95 latency on the actual CPU or GPU. Test failure modes, fallbacks, schema validation and repeatability. Start with shadow forecasts before automating decisions.")]),
      el("li", {}, [el("b", { text: "5 · Operations + business owner" }), para("Monitor input drift, coverage, missed demand and surplus cost. Assign an escalation owner, a retraining trigger and a reversible release plan.")])
    ]));
    var sources = section(root, "Research references and evidence", "Checked on 19 December 2026. Paper claims and our implementation choices are kept separate. The original publications are the source of record.");
    MODELS.slice(1).forEach(function (m) { var a = el("article", { class: "ff-source" }, [el("h3", {}, [link(m.name, m.url)]), para(m.date + " · " + m.evidence)]); if (m.extra) a.appendChild(link(m.id === "chronos" ? "Official model card" : "Official source repository", m.extra)); sources.appendChild(a); });

    function sync() { Object.keys(inputs).forEach(function (key) { inputs[key].input.value = cfg[key]; inputs[key].output.textContent = fmt(cfg[key], 0) + inputs[key].unit; }); Array.prototype.forEach.call(presets.querySelectorAll("button"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.preset === preset)); }); }
    function select(id) { var changed = selected !== id; selected = id; render(); if (changed) root.dispatchEvent(new CustomEvent("forecast-model-select", { bubbles: true, detail: { id: id } })); }
    function startReplay() { if (disposed) return; if (revealed === H) revealed = 0; playing = true; updateReplay(); schedule(); }
    function userPause() { if (autoReplay) autoReplay.userPause(); pause(); }
    function pause() { clearTimeout(timer); timer = null; playing = false; if (play) { play.textContent = revealed === H ? "Replay" : "Play"; play.setAttribute("aria-pressed", "false"); } root.dataset.replayPlaying = "false"; }
    function schedule() { clearTimeout(timer); timer = setTimeout(function () { timer = null; if (disposed || !root.isConnected || document.hidden || (autoReplay && !autoReplay.canRun())) { pause(); return; } revealed = Math.min(H, revealed + 1); if (revealed === H) pause(); updateReplay(); if (playing) schedule(); else if (revealed === H && autoReplay) autoReplay.completed(); }, 1000 / speed); }
    function updateReplay() {
      var row = result.rows.filter(function (r) { return r.id === selected; })[0];
      root.dataset.replayStep = String(revealed); root.dataset.replayPlaying = String(playing); root.dataset.replayModel = selected;
      play.textContent = playing ? "Pause" : revealed === H ? "Replay" : "Play"; play.setAttribute("aria-pressed", String(playing));
      step.disabled = revealed === H; scrub.value = revealed;
      timeLabel.textContent = revealed ? "Week " + (ORIGIN + revealed) + " · +" + revealed + " / " + H : "Forecast cutoff · week 120";
      scrub.setAttribute("aria-valuetext", timeLabel.textContent);
      var replayMessage = playing ? "Playing recorded outcomes." : revealed === H ? "Replay complete. All 24 outcomes revealed." : "Paused at " + (revealed ? "forecast week " + revealed : "the forecast cutoff") + "."; if (replayStatus.textContent !== replayMessage) replayStatus.textContent = replayMessage;
      chartBox.textContent = ""; chartBox.appendChild(chart(result.data, row, false, result.rows[0], revealed));
      if (revealed) {
        var i = revealed - 1, error = row.pred[i] - result.data.actual[i];
        pointReadout.textContent = "Week " + (ORIGIN + revealed) + " · Forecast " + fmt(row.pred[i]) + " · Actual " + fmt(result.data.actual[i]) + " · Signed error " + (error >= 0 ? "+" : "") + fmt(error) + " units";
        var mae = mean(row.pred.slice(0, revealed).map(function (v, j) { return Math.abs(v - result.data.actual[j]); }));
        var cost = row.order.slice(0, revealed).reduce(function (sum, v, j) { var e = result.data.actual[j] - v; return sum + Math.max(e, 0) * cfg.shortCost + Math.max(-e, 0) * cfg.excessCost; }, 0);
        cumulative.textContent = "Revealed " + revealed + " / 24 weeks · Cumulative MAE " + fmt(mae) + " units · Decision cost so far " + fmt(cost, 0) + " credits";
      } else { pointReadout.textContent = "Forecast fixed at week 120. Press Play or Step forward to reveal week 121."; cumulative.textContent = "0 / 24 outcomes revealed · Cumulative MAE and decision cost await the first outcome."; }
      renderSmall();
    }
    function onVisibility() { if (document.hidden && playing) { pause(); updateReplay(); } }
    function cleanup() { disposed = true; activeSelect = null; if (autoReplay) autoReplay.dispose(); autoReplay = null; pause(); document.removeEventListener("visibilitychange", onVisibility); window.removeEventListener("pagehide", cleanup); }
    document.addEventListener("visibilitychange", onVisibility); window.addEventListener("pagehide", cleanup);
    activeCleanup = cleanup;
    activeSelect = function (id) { if (!disposed && MODELS.some(function (m) { return m.id === id; }) && selected !== id) { selected = id; render(); } };
    function renderSmall() { smalls.textContent = ""; smalls.hidden = !revealAll; if (!revealAll) return; result.rows.forEach(function (r, i) { var card = el("article", { class: "ff-small" }, [el("h3", { text: MODELS[i].name + (i ? " sketch" : "") }), chart(result.data, r, true, null, revealed), para("Full 24-week MAE " + fmt(r.mae) + " · Cost " + fmt(r.cost, 0) + " credits", "ff-caption")]); smalls.appendChild(card); }); }
    function render() {
      userPause(); revealed = 0;
      result = evaluate(cfg);
      var row = result.rows.filter(function (r) { return r.id === selected; })[0], m = MODELS.filter(function (v) { return v.id === selected; })[0], base = result.rows[0];
      Array.prototype.forEach.call(root.querySelectorAll("[data-tab], [data-model]"), function (b) { b.setAttribute("aria-pressed", String((b.dataset.tab || b.dataset.model) === selected)); });
      stateText.textContent = preset + " · seed " + cfg.seed + " · deterministic, synthetic inputs";
      scenarioText.textContent = "A " + (cfg.event < 0 ? "closure reduces" : "launch increases") + " demand by " + Math.abs(cfg.event) + " units in forecast weeks 11–18. The scheduled driver is known in advance. The event note is " + (cfg.context === "none" ? "withheld" : cfg.context === "wrong" ? "deliberately wrong about direction" : "correct") + ". Cost units are illustrative credits.";
      selectedSummary.textContent = m.name + (selected === "baseline" ? " baseline" : " mechanism sketch") + ": full 24-week mean absolute error " + fmt(row.mae) + " units; decision cost " + fmt(row.cost, 0) + " credits.";
      stats.textContent = "";
      [["Full 24-week MAE · units", fmt(row.mae)], ["Full 24-week band coverage", fmt(row.coverage, 0) + "%"], ["Full 24-week cost · credits", fmt(row.cost, 0)], ["Target service quantile", fmt(row.q * 100, 0) + "%"]].forEach(function (a) { stats.appendChild(el("div", {}, [el("span", { text: a[0] }), el("strong", { text: a[1] })])); });
      var delta = base.cost - row.cost;
      explanation.textContent = (selected === "baseline" ? "This is the reference decision." : "On this sample, the selected sketch " + (delta >= 0 ? "saves " : "costs an extra ") + fmt(Math.abs(delta), 0) + " credits versus seasonal naive.") + " Capacity uses forecast + historical error quantile, with q = shortage cost / (shortage + excess cost). Costs are summed over 24 separate weekly decisions; there is no inventory carry-over, lead time or capacity constraint. Try a new sample before drawing a conclusion.";
      detailBody.textContent = "";
      detailBody.appendChild(el("h3", { text: m.name + " · " + m.short })); detailBody.appendChild(architecture(m));
      if (selected === "baseline") { detailBody.appendChild(para("The forecast repeats the last 12 observed weeks. This transparent baseline needs no pretrained weights. It cannot anticipate a shift, a new driver schedule or an unseen event.")); }
      else {
        detailBody.appendChild(para(m.hook, "ff-hook"));
        [["What the research does", m.paper], ["What runs here", m.demo], ["A practical application", m.use], ["What can go wrong", m.risk], ["Try this", m.probe]].forEach(function (a) { detailBody.appendChild(el("div", { class: "ff-detail-row" }, [el("h4", { text: a[0] }), para(a[1])])); });
        detailBody.appendChild(link("Read the " + m.name + " paper ↗", m.url));
      }
      if (selected === "fit2mix") {
        var weights = el("div", { class: "ff-weights" });
        ["Seasonal repeat", "Damped trend", "Harmonic fit"].forEach(function (name, i) { var bar = el("i"); bar.style.width = (result.weights[i] * 100) + "%"; weights.appendChild(el("div", {}, [el("span", { text: name }), el("span", { class: "ff-weight-track" }, [bar]), el("b", { text: fmt(result.weights[i] * 100, 0) + "%" })])); }); detailBody.appendChild(weights);
      }
      code.textContent = "// Executed teaching sketch, not paper inference.\n// Current configuration:\nconst config = " + JSON.stringify(cfg, null, 2) + ";\n// Selected mechanism: " + selected + "\n\n" + predict.toString() + "\n\n// Helpers and full reproducible experiment are in the download.\n// No future target array is passed into predict().";
      tableBox.textContent = ""; tableBox.appendChild(table(["Browser mechanism", "MAE ↓", "RMSE ↓", "WAPE ↓", "80% coverage", "Cost ↓"], result.rows.map(function (r, i) { return [MODELS[i].name + (i ? " sketch" : ""), fmt(r.mae), fmt(r.rmse), fmt(r.wape) + "%", fmt(r.coverage, 0) + "%", fmt(r.cost, 0)]; })));
      valuesBody.textContent = ""; valuesBody.appendChild(table(["Ahead (weeks)", "Actual", "Forecast", "Band lower", "Band upper", "Capacity"], row.pred.map(function (v, i) { return [i + 1, fmt(result.data.actual[i]), fmt(v), fmt(row.lower[i]), fmt(row.upper[i]), fmt(row.order[i])]; })));
      updateReplay();
    }
    sync(); render();
    if (window.TimelinePlayer && window.TimelinePlayer.bindAuto) autoReplay = window.TimelinePlayer.bindAuto({ element: chartBox, controls: replay, label: "Teaching forecast auto replay", start: startReplay, pause: function () { pause(); if (!disposed && root.isConnected && result) updateReplay(); }, isPlaying: function () { return playing; } });
    return cleanup;
  }

  function source(cfg) {
    return "// Reproducible teaching experiment; NOT published-model inference.\n'use strict';\nconst H=24, ORIGIN=120, PERIOD=12;\nconst MODELS=" + JSON.stringify(MODELS.map(function (m) { return { id: m.id }; })) + ";\n" + [mean, quantile, rng, normal, generate, solve, features, harmonic, seasonal, damped, mixture, predict, evaluate].map(function (f) { return f.toString(); }).join("\n\n") + "\nconst config=" + JSON.stringify(cfg) + ";\nconst result=evaluate(config);\nconsole.table(result.rows.map(({id,mae,rmse,wape,coverage,cost})=>({id,mae,rmse,wape,coverage,cost})));\n";
  }
  window.ForecastFrontier = { build: build, selectModel: function (id) { if (activeSelect) activeSelect(id); }, cleanup: function () { if (activeCleanup) activeCleanup(); activeCleanup = null; }, evaluate: evaluate, predict: predict, generate: generate, source: source, models: MODELS };
})();
