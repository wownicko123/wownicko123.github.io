/* Recorded outputs from actual official models. No sketches are scored here. */
(function () {
  "use strict";
  var activeCleanup = null;
  function h(tag, attrs, kids) { var e = document.createElement(tag); Object.keys(attrs || {}).forEach(function (k) { if (k === "text") e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }); (kids || []).forEach(function (c) { e.appendChild(c); }); return e; }
  function s(tag, attrs, text) { var e = document.createElementNS("http://www.w3.org/2000/svg", tag); Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); if (text != null) e.textContent = text; return e; }
  function p(text, cls) { return h("p", { text: text, class: cls || "" }); }
  function a(text, href) { return h("a", { text: text, href: href, target: "_blank", rel: "noopener noreferrer" }); }
  function fmt(x) { return Number(x).toLocaleString("en-GB", { maximumFractionDigits: 2 }); }
  function btn(text, fn) { var b = h("button", { type: "button", text: text }); b.addEventListener("click", fn); return b; }
  function load(src, globalName) { if (window[globalName]) return Promise.resolve(); return new Promise(function (ok, no) { var script = h("script", { src: src }); script.onload = ok; script.onerror = no; document.head.appendChild(script); }); }
  function save(name, payload, mime) { var url = URL.createObjectURL(new Blob([payload], { type: mime })), el = h("a", { href: url, download: name }); el.click(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000); }
  function stats(pred, actual, baseline, quantiles, n) {
    var mae = 0, mse = 0, bmae = 0, covered = 0;
    for (var i = 0; i < n; i++) { var e = pred[i] - actual[i]; mae += Math.abs(e); mse += e * e; bmae += Math.abs(baseline[i] - actual[i]); if (quantiles && actual[i] >= quantiles["0.1"][i] && actual[i] <= quantiles["0.9"][i]) covered++; }
    return { mae: mae / n, rmse: Math.sqrt(mse / n), baselineMae: bmae / n, coverage: quantiles ? 100 * covered / n : null };
  }
  function plot(exp, horizon, selected, showBand, onPick, revealed) {
    revealed = revealed == null ? horizon : revealed;
    var svg = s("svg", { viewBox: "0 0 960 345", role: "img", "data-revealed": revealed, "aria-label": "Recorded official forecast, with " + revealed + " of " + horizon + " actual outcomes revealed; use the time slider for exact values" });
    var history = exp.history.slice(-Math.min(60, exp.history.length)), n = history.length, predictions = exp.prediction, all = history.concat(exp.actual.slice(0, horizon), predictions.slice(0, horizon), exp.baseline.slice(0, horizon));
    if (exp.quantiles) all = all.concat(exp.quantiles["0.1"].slice(0, horizon), exp.quantiles["0.9"].slice(0, horizon));
    if (exp.comparisonPrediction) all = all.concat(exp.comparisonPrediction.slice(0, horizon));
    var min = Math.min.apply(null, all), max = Math.max.apply(null, all), pad = (max - min || 1) * .12; min -= pad; max += pad;
    var x = function (i) { return 60 + i / (n + horizon - 1) * 875; }, y = function (v) { return 300 - (v - min) / (max - min) * 265; };
    for (var j = 0; j < 5; j++) { var v = min + (max - min) * j / 4; svg.appendChild(s("line", { x1: 60, x2: 935, y1: y(v), y2: y(v), stroke: "#29324b" })); svg.appendChild(s("text", { x: 50, y: y(v) + 4, "text-anchor": "end", fill: "#aebad9", "font-size": 11 }, fmt(v))); }
    function path(values, offset) { return values.map(function (v, i) { return (i ? "L" : "M") + x(offset + i) + " " + y(v); }).join(" "); }
    if (showBand && exp.quantiles) { var pts = exp.quantiles["0.9"].slice(0, horizon).map(function (v, i) { return x(n + i) + "," + y(v); }).concat(exp.quantiles["0.1"].slice(0, horizon).map(function (v, i) { return x(n + i) + "," + y(v); }).reverse()); svg.appendChild(s("polygon", { points: pts.join(" "), fill: "#d9b25f", opacity: .15 })); }
    [[history, 0, "#a1afd9", ""], [exp.baseline.slice(0, horizon), n, "#6fc5c0", "3 5"], [exp.actual.slice(0, revealed), n, "#eef2ff", "5 4"], [predictions.slice(0, horizon), n, "#e2b85f", ""]].forEach(function (row) { svg.appendChild(s("path", { d: path(row[0], row[1]), fill: "none", stroke: row[2], "stroke-width": 2.2, "stroke-dasharray": row[3] })); });
    if (exp.comparisonPrediction) svg.appendChild(s("path", { d: path(exp.comparisonPrediction.slice(0, horizon), n), fill: "none", stroke: "#c3a2ee", "stroke-width": 2, "stroke-dasharray": "8 3 2 3" }));
    svg.appendChild(s("line", { x1: x(n - .5), x2: x(n - .5), y1: 26, y2: 300, stroke: "#8a94b3", "stroke-dasharray": "3 5" }));
    svg.appendChild(s("text", { x: x(n - .5) + 5, y: 20, fill: "#c7d0e8", "font-size": 11 }, exp.modelId === "freta" ? "Streaming forecast window" : "Forecast cutoff"));
    var px = x(revealed ? n + selected : n - .5);
    svg.appendChild(s("line", { class: "of-replay-cursor", x1: px, x2: px, y1: 30, y2: 300, stroke: "#efc974", "stroke-width": 1.5 }));
    if (revealed) {
      svg.appendChild(s("circle", { cx: px, cy: y(predictions[selected]), r: 4.5, fill: "#efc974", stroke: "#080e1d", "stroke-width": 1.5 }));
      svg.appendChild(s("circle", { cx: px, cy: y(exp.actual[selected]), r: 4.5, fill: "#eef2ff", stroke: "#080e1d", "stroke-width": 1.5 }));
    }
    svg.appendChild(s("text", { x: px - 5, y: 290, "text-anchor": "end", fill: "#efc974", "font-size": 11 }, revealed ? "+" + revealed : "Start"));
    [[0, exp.historyDates[exp.historyDates.length - n]], [n, exp.futureDates[0]], [n + horizon - 1, exp.futureDates[horizon - 1]]].forEach(function (tick, i) { svg.appendChild(s("text", { x: x(tick[0]), y: 327, fill: "#aebad9", "font-size": 11, "text-anchor": i === 2 ? "end" : "start" }, tick[1])); });
    svg.addEventListener("click", function (event) { var r = svg.getBoundingClientRect(), xx = (event.clientX - r.left) * 960 / r.width; var i = Math.round((xx - 60) / 875 * (n + horizon - 1)) - n; if (i >= 0 && i < horizon) onPick(i); });
    return svg;
  }
  function assemble() {
    var f = window.OFFICIAL_FORECAST, c = window.OFFICIAL_CHRONOS;
    var models = f.models.slice(), experiments = f.experiments.slice();
    models.unshift({ id: "chronos", name: "Chronos-2", status: "executed", repo: c.provenance.codeUrl, commit: c.provenance.revision, weightsSha256: c.provenance.weightsSha256, licence: c.provenance.license, notes: ["Actual amazon/chronos-2 checkpoint; no local fine-tuning. Recorded CPU inference.", "Fixed-origin case studies, not a clean zero-shot benchmark: public historical series may overlap with upstream pretraining.", "The target-only, correct-campaign and wrong-campaign cases share the same synthetic actuals. Energy cases compare univariate and multivariate inputs."], provenance: c.provenance });
    c.experiments.forEach(function (e) { var x = Object.assign({}, e); x.modelId = "chronos"; x.prediction = e.quantiles["0.5"]; x.baselineLabel = e.baselineName; x.inputKind = e.dataKind; x.notes = e.description; x.parameters = { contextLength: e.contextLength, horizon: e.horizon, targetCount: e.targetCount }; experiments.push(x); });
    return { models: models, experiments: experiments };
  }
  function mount(root) {
    var data = assemble(), modelId = "chronos", experimentId = data.experiments.filter(function (e) { return e.modelId === modelId; })[0].id;
    var horizon = 0, point = 0, band = true, liveResult = null, busy = false, loadedLiveId = null, requestToken = 0, disposed = false, pendingController = null, expanded = false;
    var revealed = 0, playing = false, timer = null, speed = 1, refreshReplay = null, autoReplay = null;
    var executedCount = data.models.filter(function (m) { return m.status === "executed"; }).length;
    var pendingCount = data.models.length - executedCount;
    root.classList.add("of-root");
    root.appendChild(h("div", { class: "of-heading" }, [p("OFFICIAL MODEL EXECUTION", "of-kicker"), h("h2", { text: "The real models. Inspect the evidence." }), p(executedCount + " approaches have recorded runs using official source or checkpoints. " + (pendingCount ? pendingCount + " " + (pendingCount === 1 ? "approach still needs" : "approaches still need") + " a usable local checkpoint or recorded execution. " : "") + "Explore the stored outputs below, or connect to the local Chronos-2 runner for a fresh calculation.") ]));
    var statuses = h("div", { class: "of-status-grid" }); root.appendChild(statuses);
    data.models.forEach(function (m) { var b = btn("", function () { userPause(); revealed = 0; modelId = m.id; var first = data.experiments.filter(function (e) { return e.modelId === modelId; })[0]; experimentId = first ? first.id : null; horizon = 0; point = 0; resetLive(); render(); }); b.dataset.ofModel = m.id;
      b.appendChild(h("span", { class: "of-status " + (m.status === "executed" ? "of-executed" : "of-pending"), text: m.status === "executed" ? "Executed" : m.id === "timeh2o" ? "Local run pending" : "Checkpoint needed" })); b.appendChild(h("strong", { text: m.name })); statuses.appendChild(b); });
    var content = h("div", { class: "of-content" }); root.appendChild(content);
    var reading = h("div", { class: "of-reading" }); root.appendChild(reading);
    var paired = h("section", { class: "of-paired" }, [h("h3", { text: "A fairer comparison: the same target history" }), p("These three cases align the recorded history, horizon, actuals and seasonal baseline for the two released frozen models. Fit2Mix also receives the known seasonal period; Chronos-2 infers patterns from context. The six-decimal exported inputs are used for Fit2Mix. Future covariates and companion series are excluded from these pairs. FreTA’s streaming protocol is kept separate.")]);
    var pairRows = [];
    data.experiments.filter(function (e) { return e.modelId === "fit2mix" && e.pairedCaseId; }).forEach(function (fit) {
      var chronos = data.experiments.filter(function (e) { return e.modelId === "chronos" && e.id === fit.pairedCaseId; })[0];
      if (!chronos) return;
      var fm = stats(fit.prediction, fit.actual, fit.baseline, null, fit.actual.length), cm = stats(chronos.prediction, chronos.actual, chronos.baseline, chronos.quantiles, chronos.actual.length);
      pairRows.push(h("tr", {}, [h("th", { scope: "row", text: chronos.title }), h("td", { text: fmt(fm.baselineMae) }), h("td", { text: fmt(fm.mae) }), h("td", { text: fmt(cm.mae) })]));
    });
    paired.appendChild(h("div", { class: "of-table-wrap" }, [h("table", {}, [h("thead", {}, [h("tr", {}, ["Case · full-horizon MAE ↓", "Seasonal naive", "Fit2Mix", "Chronos-2"].map(function (t) { return h("th", { scope: "col", text: t }); }))]), h("tbody", {}, pairRows)])]));
    paired.appendChild(p("No model earns deployment from three cases. The retail target-only case is a useful failure example: a simple recurring-pattern baseline can beat a much larger model. Run many forecast origins and compare inference cost before generalising.")); root.appendChild(paired);
    var live = h("details", { class: "of-live" }, [h("summary", { text: "Run Chronos-2 locally with edited inputs" })]);
    live.appendChild(p("This optional control calls only a Python model server on your computer at 127.0.0.1:8770. It is a fresh official-model calculation. The static website works without it; a public static host does not supply a model server. This form forecasts one series; the Python API also supports joint-series inputs."));
    var input = h("textarea", { rows: "7", id: "of-live-history", spellcheck: "false", "aria-label": "History as a JSON numeric array" });
    live.appendChild(h("label", { for: "of-live-history", text: "Observed history — edit the numeric array" })); live.appendChild(input);
    var liveH = h("input", { type: "number", id: "of-live-horizon", min: "1", max: "64", value: "12" });
    live.appendChild(h("label", { for: "of-live-horizon", text: "Forecast horizon (1–64)" })); live.appendChild(liveH);
    var cov = h("input", { type: "checkbox", id: "of-live-covariates" }); cov.checked = true;
    live.appendChild(h("label", { for: "of-live-covariates" }, [cov, document.createTextNode("Include this case’s recorded covariates, when available and lengths match") ]));
    var liveStatus = p("Start the supplied lab/official_chronos.py server with --serve 8770. No model API credentials are sent by this page.", "of-caption");
    var liveChart = h("div");
    var run = btn("Run official Chronos-2", async function () {
      if (busy) return;
      var values, length = Number(liveH.value), body;
      try { values = JSON.parse(input.value); if (!Array.isArray(values) || values.length < 8 || values.length > 8192 || values.some(function (v) { return typeof v !== "number" || !Number.isFinite(v); }) || !Number.isInteger(length) || length < 1 || length > 64) throw Error("Use 8–8192 finite numbers and a horizon from 1 to 64."); }
      catch (e) { liveStatus.textContent = "Input error: " + e.message; return; }
      body = { history: values, prediction_length: length };
      var exp = data.experiments.filter(function (e) { return e.modelId === modelId && e.id === experimentId; })[0];
      if (cov.checked && exp && exp.modelId === "chronos" && values.length === exp.history.length && length === exp.actual.length) { if (exp.pastCovariates) body.past_covariates = exp.pastCovariates; if (exp.futureCovariates) body.future_covariates = exp.futureCovariates; }
      var ticket = ++requestToken; busy = true; run.disabled = true; liveStatus.textContent = "Running the actual Chronos-2 checkpoint on the local Python server…"; liveChart.textContent = "";
      var controller = new AbortController(); pendingController = controller; var timeout = setTimeout(function () { controller.abort(); }, 120000);
      try {
        var response = await fetch("http://127.0.0.1:8770/forecast", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: controller.signal });
        var payload = await response.json(); if (ticket !== requestToken) return; if (!response.ok) throw Error(payload.error || "Server rejected the request.");
        liveResult = { input: body, result: payload };
        liveStatus.textContent = "Fresh official inference completed in " + fmt(payload.inferenceSeconds) + " seconds. " + payload.model + " · revision " + payload.revision.slice(0, 12) + ". No accuracy is scored for your edited future because no future truth was supplied.";
        var q = payload.forecasts[0].quantiles, rows = q["0.5"].map(function (v, i) { return h("tr", {}, [h("th", { scope: "row", text: String(i + 1) }), h("td", { text: fmt(q["0.1"][i]) }), h("td", { text: fmt(v) }), h("td", { text: fmt(q["0.9"][i]) })]); });
        liveChart.appendChild(h("div", { class: "of-table-wrap" }, [h("table", {}, [h("thead", {}, [h("tr", {}, ["Ahead", "10%", "Median", "90%"].map(function (v) { return h("th", { scope: "col", text: v }); }))]), h("tbody", {}, rows)])]));
        liveChart.appendChild(btn("Download fresh inference JSON", function () { save("chronos-live.json", JSON.stringify(liveResult, null, 2), "application/json"); }));
      } catch (e) { if (ticket !== requestToken) return; liveStatus.textContent = "The local run did not complete: " + (e.name === "AbortError" ? "request timed out" : e.message) + ". Start the supplied Python server on this computer and open the site from localhost. Stored results above remain available."; }
      finally { clearTimeout(timeout); busy = false; pendingController = null; if (!disposed) run.disabled = false; }
    });
    live.appendChild(run); live.appendChild(liveStatus); live.appendChild(liveChart); root.appendChild(live);

    function resetLive() { liveResult = null; requestToken++; if (pendingController) pendingController.abort(); liveChart.textContent = ""; liveStatus.textContent = "Ready for a fresh local inference. Start lab/official_chronos.py with --serve 8770."; }
    function render() {
      if (autoReplay) { autoReplay.dispose(); autoReplay = null; }
      var focusedId = content.contains(document.activeElement) ? document.activeElement.id : "";
      var model = data.models.filter(function (m) { return m.id === modelId; })[0], choices = data.experiments.filter(function (e) { return e.modelId === modelId; }), exp = choices.filter(function (e) { return e.id === experimentId; })[0];
      Array.prototype.forEach.call(statuses.querySelectorAll("button"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.ofModel === modelId)); });
      content.textContent = ""; reading.textContent = ""; refreshReplay = null;
      if (!exp) {
        content.appendChild(h("h3", { text: model.name + (model.id === "timeh2o" ? ": connect an authorized local checkpoint" : ": trained checkpoint needed") }));
        model.notes.forEach(function (t) { content.appendChild(p(t)); }); content.appendChild(a("Open the official release", model.repo));
        if (model.id === "timeh2o") content.appendChild(h("pre", { text: "# With an authorized checkpoint available to the local runner:\npython lab/official_forecasting.py --model timeh2o \\\n  --input history.csv --column value --horizon 24 \\\n  --output forecast.json" }));
        if (model.id === "timeomni") content.appendChild(p("Hugging Face account access alone does not supply the paper’s trained adapters and coupled-model checkpoint. The official public repository does not link a released trained checkpoint for this experiment.", "of-caption"));
        pause(); revealed = 0; root.dataset.replayStep = "0"; root.dataset.replayModel = modelId; live.hidden = true; return;
      }
      horizon = horizon || exp.actual.length; revealed = Math.min(revealed, horizon); point = Math.max(0, revealed - 1);
      var label = modelId === "freta" ? "RECORDED STREAMING INFERENCE" : "RECORDED OFFICIAL INFERENCE";
      content.appendChild(p(label + " · computed in Python, inspected here", "of-kicker"));
      var select = h("select", { id: "of-scenario", "aria-label": "Recorded official scenario" }); choices.forEach(function (e) { var option = h("option", { value: e.id, text: e.title }); option.selected = e.id === experimentId; select.appendChild(option); });
      select.addEventListener("change", function () { userPause(); revealed = 0; experimentId = select.value; horizon = 0; point = 0; resetLive(); render(); });
      content.appendChild(h("label", { for: "of-scenario", text: "Recorded experiment" })); content.appendChild(select);
      content.appendChild(p(exp.notes || "Actual official model output on the displayed input.", "of-description"));
      if (modelId === "freta") content.appendChild(p("Streaming protocol: the official adapter updates as partial and delayed outcomes arrive. Its trajectories must not be compared as frozen-origin forecasts with Fit2Mix or Chronos-2. The original frozen OLS backbone is the matched reference.", "of-warning"));
      var controls = h("div", { class: "of-controls" });
      var range = h("input", { type: "range", id: "of-horizon", min: "1", max: exp.actual.length, value: horizon });
      range.addEventListener("change", function () { userPause(); revealed = 0; horizon = Number(range.value); render(); });
      controls.appendChild(h("label", { for: "of-horizon" }, [document.createTextNode("Replay horizon · first " + horizon + " forecast steps"), range]));
      var replay = h("div", { class: "of-replay", role: "group", "aria-label": "Recorded forecast outcome replay" });
      var play = btn("Play", function () { if (playing) userPause(); else { if (autoReplay) autoReplay.userPlay(); startReplay(); } refreshReplay(); }); play.id = "of-play";
      var restart = btn("Restart", function () { userPause(); revealed = 0; refreshReplay(); }); restart.id = "of-restart";
      var step = btn("Step forward", function () { userPause(); revealed = Math.min(horizon, revealed + 1); refreshReplay(); }); step.id = "of-step";
      var cursor = h("input", { type: "range", id: "of-point", min: "0", max: horizon, value: revealed, step: 1, "aria-label": "Revealed official forecast step" });
      var timeLabel = h("span");
      cursor.addEventListener("input", function () { var next = Number(cursor.value); userPause(); revealed = next; refreshReplay(); });
      var speedSelect = h("select", { id: "of-replay-speed", "aria-label": "Recorded forecast replay speed" });
      [[.5, "0.5×"], [1, "1×"], [2, "2×"], [4, "4×"]].forEach(function (item) { var o = h("option", { value: item[0], text: item[1] }); o.selected = item[0] === speed; speedSelect.appendChild(o); });
      speedSelect.addEventListener("change", function () { speed = Number(speedSelect.value); if (playing) schedule(); });
      replay.appendChild(h("div", { class: "of-replay-buttons" }, [play, restart, step]));
      replay.appendChild(h("label", { class: "of-replay-time", for: "of-point" }, [timeLabel, cursor]));
      replay.appendChild(h("label", { class: "of-replay-speed", for: "of-replay-speed" }, [h("span", { text: "Speed" }), speedSelect]));
      if (exp.quantiles) { var bandBox = h("input", { type: "checkbox", id: "of-band" }); bandBox.checked = band; bandBox.addEventListener("change", function () { band = bandBox.checked; refreshReplay(); }); controls.appendChild(h("label", { for: "of-band" }, [bandBox, document.createTextNode("Show model’s 10–90% quantiles")])); }
      content.appendChild(controls); content.appendChild(replay);
      content.appendChild(p(modelId === "freta" ? "Replay reveals actuals against the stored streaming-window output. The original run used adaptation; pressing Play does not rerun that adaptation or refit the model. Axes stay fixed during playback." : "Replay reveals actual outcomes against the stored fixed-origin forecast. It does not move the forecast origin, refit, or run the official model again. Axes stay fixed during playback.", "of-caption"));
      var replayStatus = p("", "of-replay-status"); replayStatus.setAttribute("role", "status"); replayStatus.setAttribute("aria-live", "polite"); content.appendChild(replayStatus);
      var pairedExp = modelId === "chronos" ? data.experiments.filter(function (e) { return e.modelId === "fit2mix" && e.pairedCaseId === exp.id; })[0] : exp.pairedCaseId ? data.experiments.filter(function (e) { return e.modelId === "chronos" && e.id === exp.pairedCaseId; })[0] : null;
      var plotted = pairedExp ? Object.assign({}, exp, { comparisonPrediction: pairedExp.prediction }) : exp;
      var enlarge = btn(expanded ? "Fit chart to panel" : "Enlarge chart for detail", function () { expanded = !expanded; chart.classList.toggle("of-expanded", expanded); enlarge.textContent = expanded ? "Fit chart to panel" : "Enlarge chart for detail"; enlarge.setAttribute("aria-pressed", String(expanded)); }); enlarge.setAttribute("aria-pressed", String(expanded)); content.appendChild(enlarge);
      if (expanded) content.appendChild(p("Scroll the chart horizontally to inspect its full timeline.", "of-caption"));
      var chart = h("div", { class: "of-chart" + (expanded ? " of-expanded" : "") }); content.appendChild(chart);
      content.appendChild(p("━ Gold: official forecast   ┄ White: actual   ┈ Teal: " + (exp.baselineLabel || "baseline") + (exp.quantiles ? "   ▰ Model’s 10–90% range" : "   · This model exports a point forecast; no invented uncertainty band."), "of-legend"));
      if (pairedExp) content.appendChild(p("┈ Purple: " + (modelId === "chronos" ? "Fit2Mix" : "Chronos-2") + " on the same target-only recorded history. Compare the purple and gold lines against the same white actuals.", "of-legend"));
      var grid = h("div", { class: "of-metrics" }); content.appendChild(grid);
      var pointReadout = p("", "of-point"); content.appendChild(pointReadout);
      var conclusion = p("", "of-conclusion"); content.appendChild(conclusion);
      refreshReplay = function () {
        point = Math.max(0, revealed - 1);
        root.dataset.replayStep = String(revealed); root.dataset.replayPlaying = String(playing); root.dataset.replayModel = modelId; root.dataset.replayCase = experimentId;
        play.textContent = playing ? "Pause" : revealed === horizon ? "Replay" : "Play"; play.setAttribute("aria-pressed", String(playing));
        step.disabled = revealed === horizon; cursor.value = revealed;
        timeLabel.textContent = revealed ? exp.futureDates[point] + " · step " + revealed + " / " + horizon : "Forecast cutoff · " + exp.historyDates[exp.historyDates.length - 1];
        cursor.setAttribute("aria-valuetext", timeLabel.textContent);
        var replayMessage = playing ? "Playing stored outcomes." : revealed === horizon ? "Replay complete. All selected outcomes revealed." : "Paused at " + (revealed ? "forecast step " + revealed : "the start of the recorded window") + "."; if (replayStatus.textContent !== replayMessage) replayStatus.textContent = replayMessage;
        chart.textContent = ""; chart.appendChild(plot(plotted, horizon, point, band, function (i) { userPause(); revealed = i + 1; refreshReplay(); }, revealed));
        var metrics = revealed ? stats(exp.prediction, exp.actual, exp.baseline, exp.quantiles, revealed) : null;
        grid.textContent = "";
        [["Cumulative MAE · " + revealed + " steps", metrics ? fmt(metrics.mae) : "—"], ["Baseline MAE · revealed", metrics ? fmt(metrics.baselineMae) : "—"], ["Cumulative RMSE", metrics ? fmt(metrics.rmse) : "—"], ["80% coverage · revealed", exp.quantiles ? (metrics ? fmt(metrics.coverage) + "%" : "—") : "Not supplied"]].forEach(function (item) { grid.appendChild(h("div", {}, [h("span", { text: item[0] }), h("strong", { text: item[1] })])); });
        if (revealed) {
          var error = exp.prediction[point] - exp.actual[point];
          pointReadout.textContent = exp.futureDates[point] + " · Actual " + fmt(exp.actual[point]) + " · Forecast " + fmt(exp.prediction[point]) + " · Signed error " + (error >= 0 ? "+" : "") + fmt(error) + " · Baseline " + fmt(exp.baseline[point]);
          conclusion.textContent = "Across " + revealed + " revealed steps, the official output " + (metrics.mae < metrics.baselineMae ? "reduces" : "increases") + " mean absolute error by " + fmt(Math.abs(metrics.baselineMae - metrics.mae)) + " versus its matched baseline. This recorded case is not a cross-model leaderboard. No business cost is assigned to these datasets.";
        } else { pointReadout.textContent = "No future actuals revealed. Press Play or Step forward to reveal " + exp.futureDates[0] + "."; conclusion.textContent = "The forecast and baseline are already recorded. Cumulative accuracy appears as outcomes are revealed; no business cost is assigned to these datasets."; }
      };
      refreshReplay();
      var actions = h("div", { class: "of-actions" });
      actions.appendChild(btn("Download selected horizon CSV (all actuals)", function () { var lines = ["step,date,actual,official_forecast,baseline,q10,q90,error"]; for (var i = 0; i < horizon; i++) lines.push([i + 1, exp.futureDates[i], exp.actual[i], exp.prediction[i], exp.baseline[i], exp.quantiles ? exp.quantiles["0.1"][i] : "", exp.quantiles ? exp.quantiles["0.9"][i] : "", exp.prediction[i] - exp.actual[i]].join(",")); save(modelId + "-" + exp.id + ".csv", lines.join("\n"), "text/csv"); }));
      actions.appendChild(btn("Download run + provenance JSON", function () { save(modelId + "-" + exp.id + ".json", JSON.stringify({ model: model, experiment: exp }, null, 2), "application/json"); })); content.appendChild(actions);
      var prov = h("details", { class: "of-provenance" }, [h("summary", { text: "Source, checkpoint, limitations and reproduction" })]);
      prov.appendChild(a("Official source / checkpoint ↗", model.repo));
      model.notes.forEach(function (t) { prov.appendChild(p(t)); });
      prov.appendChild(p("Source revision: " + model.commit)); prov.appendChild(p("Licence: " + model.licence));
      if (model.weightsSha256) prov.appendChild(h("pre", { text: "Weights SHA-256\n" + (typeof model.weightsSha256 === "string" ? model.weightsSha256 : JSON.stringify(model.weightsSha256, null, 2)) }));
      prov.appendChild(p("Data: " + exp.source)); prov.appendChild(p("Recorded input / output files and reproducible runners are included in the complete site package under lab/."));
      if (model.aggregateStandardizedMetrics) { var agg = model.aggregateStandardizedMetrics; prov.appendChild(p("Full streaming run: " + model.testOrigins + " origins, " + model.adaptationUpdates + " updates. Seven-channel standardized MSE " + fmt(agg.baseline_mse) + " → " + fmt(agg.freta_mse) + "; improvement " + fmt(100 * (agg.baseline_mse - agg.freta_mse) / agg.baseline_mse) + "%. The selected oil-temperature window can behave differently.")); }
      content.appendChild(prov);
      reading.appendChild(h("h3", { text: "What the real runs let us conclude" }));
      reading.appendChild(p("Fit2Mix ran with its released compact readout. FreTA ran with the official adaptation code and a backbone trained locally. Chronos-2 ran with its released checkpoint, including input ablations. " + (data.models.some(function (m) { return m.id === "timeh2o" && m.status === "executed"; }) ? "TimeH2O ran with its released checkpoint on " + data.experiments.filter(function (e) { return e.modelId === "timeh2o"; }).length + " recorded cases. " : "") + "Gains vary by case: retain losses and failures, and compare the same information set before making a deployment decision."));
      reading.appendChild(p("The live teaching lab below makes the underlying ideas editable. Its small algorithms are intentionally separate from these recorded official-model outputs."));
      live.hidden = modelId !== "chronos";
      if (loadedLiveId !== modelId + ":" + experimentId) { input.value = JSON.stringify(exp.history); liveH.value = Math.min(64, exp.actual.length); loadedLiveId = modelId + ":" + experimentId; }
      if (window.TimelinePlayer && window.TimelinePlayer.bindAuto) autoReplay = window.TimelinePlayer.bindAuto({ element: chart, controls: replay, label: "Official forecast auto replay", start: startReplay, pause: function () { pause(); if (!disposed && root.isConnected && refreshReplay) refreshReplay(); }, isPlaying: function () { return playing; } });
      if (focusedId) { var nextFocus = content.querySelector("#" + focusedId); if (nextFocus) nextFocus.focus({ preventScroll: true }); }
    }
    function startReplay() { if (disposed || !refreshReplay) return; if (revealed === horizon) revealed = 0; playing = true; refreshReplay(); schedule(); }
    function userPause() { if (autoReplay) autoReplay.userPause(); pause(); }
    function pause() { clearTimeout(timer); timer = null; playing = false; root.dataset.replayPlaying = "false"; }
    function schedule() { clearTimeout(timer); timer = setTimeout(function () { timer = null; if (disposed || !root.isConnected || document.hidden || (autoReplay && !autoReplay.canRun())) { pause(); return; } revealed = Math.min(horizon, revealed + 1); if (revealed === horizon) pause(); if (refreshReplay) refreshReplay(); if (playing) schedule(); else if (revealed === horizon && autoReplay) autoReplay.completed(); }, 1000 / speed); }
    function onVisibility() { if (document.hidden && playing) { pause(); if (refreshReplay) refreshReplay(); } }
    function cleanup() { disposed = true; if (autoReplay) autoReplay.dispose(); autoReplay = null; pause(); requestToken++; if (pendingController) pendingController.abort(); document.removeEventListener("visibilitychange", onVisibility); window.removeEventListener("pagehide", cleanup); }
    document.addEventListener("visibilitychange", onVisibility); window.addEventListener("pagehide", cleanup);
    render();
    return cleanup;
  }
  window.OfficialForecast = { build: function (root) { if (activeCleanup) { activeCleanup(); activeCleanup = null; } root.appendChild(p("Loading recorded official-model results…", "of-loading")); return Promise.all([load("data/official-forecast-data.js", "OFFICIAL_FORECAST"), load("data/official-chronos-data.js", "OFFICIAL_CHRONOS")]).then(function () { if (!root.isConnected) return; root.textContent = ""; activeCleanup = mount(root); return activeCleanup; }).catch(function () { root.textContent = "Official result files could not load. Reload the page or check the complete site package is being served."; }); }, cleanup: function () { if (activeCleanup) activeCleanup(); activeCleanup = null; }, stats: stats };
})();
