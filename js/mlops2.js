/*
  CRISP-ML(Q) as a graph you can walk, and the remaining MLOps principles,
  each as something to try.

  Phases, tasks and principle names follow ml-ops.org (CRISP-ML(Q), and MLOps
  Principles), published by INNOQ under CC BY 4.0. The wording, the decisions
  in the walk-through and every interactive are mine.

  What is measured and what is illustration:
    experiment tracking   72 real training runs from lab/terrain.py
    monitoring            drift statistics computed live on samples drawn here
    reproducibility       a small model trained twice in your browser
    testing, coupling     logic you can change, not measurements
    delivery metrics      computed from an example log that you can edit
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, sv = UI.s, num = UI.num, K = window.LabKit, C = K.colors, token = 0;
  var PINK = "#e24d8b", AQUA = "#00a888", VIOLET = "#9887ef";
  function rng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(r) { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.283185307 * r()); }
  function cell(grid, title, hgt) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); grid.appendChild(c); b._t = c.firstChild; return b; }

  /* ------------------------------------------------------------------ CRISP-ML(Q) */
  var PHASES = [
    { label: "Business and data understanding", tasks: ["Define the business objective", "Translate it into a machine learning objective", "Collect and verify the data", "Assess whether the project is feasible", "Build a proof of concept"],
      need: "A success criterion that can be measured, and documented facts about the data.", risk: "A goal nobody can measure. Data that is unavailable, unrepresentative or not allowed to be used.", qa: "Write the success measure down before modelling. Describe the data with statistics. Check feasibility on one page before committing a team.",
      site: [["leadership", "How a piece of work moves"]], ask: "Is there a measurable success criterion, and is the data good enough to try?", go: [["Yes, move on", 1], ["No: rework the objective", 0], ["No: stop here", -1]] },
    { label: "Data engineering", tasks: ["Select features and data", "Balance the classes", "Clean: reduce noise, fill gaps", "Construct features", "Augment the data", "Standardise"],
      need: "Data preparation that can be rerun and gives the same result.", risk: "Errors made here travel into everything after. Imbalanced classes hide behind a good average.", qa: "Unit tests for data. A documented, versioned pipeline. Normalisation fitted on training data only.",
      site: [["project-pipelines", "Big data pipelines"], ["project-vision", "Augmentation in the vision project"]], ask: "Do the prepared data pass their tests?", go: [["Yes, move on", 2], ["No: the source data is not what we thought", 0]] },
    { label: "Model engineering", tasks: ["Define the quality measures", "Choose a baseline and an algorithm", "Add domain knowledge", "Train", "Use a pre-trained model where it helps", "Compress the model", "Combine models", "Document the model and the experiments"],
      need: "Quality measures agreed before training, including limits on size and speed.", risk: "Results that cannot be reproduced. A model tuned to the data it was scored on.", qa: "Record algorithm, data version, settings and run time for every run. Check the result across random seeds. Write a model card.",
      site: [["project-bakeoff", "Nine models, three seeds"], ["project-tuning", "Tuning without leaking"]], ask: "Does a reproducible model beat the baseline?", go: [["Yes, move on", 3], ["No: the data cannot support it", 1], ["No: the goal needs rethinking", 0]] },
    { label: "Quality assurance", tasks: ["Validate performance", "Test robustness", "Make the model explainable", "Decide whether to deploy", "Document the evaluation"],
      need: "A test set kept apart until now, and a stated bar the model has to clear.", risk: "A test set that leaked into training. A model that breaks on inputs slightly unlike its training data.", qa: "Score once on held-out data. Feed it noisy and wrong inputs. Prefer a model that can be explained. Record the decision and who made it.",
      site: [["project-validation", "Walk-forward validation"], ["project-vision", "Robustness and occlusion maps"]], ask: "Does it clear the bar on held-out data, and survive bad inputs?", go: [["Yes: approve for deployment", 4], ["No: back to modelling", 2], ["No: the test exposed a data fault", 1]] },
    { label: "Deployment", tasks: ["Evaluate under production conditions", "Check that users accept and can use it", "Put governance in place", "Deploy by the chosen strategy"],
      need: "A deployment approach chosen early, with a way back.", risk: "Production data that differs from training data. An outage with no fallback.", qa: "Test online on a share of traffic. Roll out gradually. Keep a fallback that needs no model.",
      site: [["project-deploy", "From notebook to service"], ["ops", "Serving patterns"]], ask: "Does it hold up in an online test on a small share of traffic?", go: [["Yes: roll out", 5], ["No: roll back and re-evaluate", 3]] },
    { label: "Monitoring and maintenance", tasks: ["Monitor how well and how efficiently it predicts", "Compare against the success criteria", "Retrain when needed", "Collect and label new data", "Repeat model engineering and evaluation", "Automate integration, training and deployment"],
      need: "Thresholds agreed in advance for when to act.", risk: "A stale model. The world moves and the model does not.", qa: "Evaluate continuously. Let a measured decline trigger retraining, and send the retrained model back through quality assurance.",
      site: [["ops", "The monitoring demo on this page"]], ask: "Is it still inside its thresholds?", go: [["Yes: keep watching", 5], ["Quality has decayed: retrain", 2], ["The business need has changed", 0]] }
  ];
  var BACK = [[2, 0], [2, 1], [3, 2], [3, 1], [4, 3], [5, 2], [1, 0]];

  function crisp(root) {
    var cur = 0, at = 0, path = [0], ended = false;
    var box = h("div", { class: "cq" }), svg = sv("svg", { class: "cq-edges", "aria-hidden": "true" }), tok = h("i", { class: "cq-token" });
    box.appendChild(svg);
    var nodes = PHASES.map(function (p, i) {
      var b = h("button", { class: "cq-node", type: "button", "aria-pressed": "false" }, [h("span", { class: "cq-num", text: String(i + 1) }), h("span", { class: "cq-lab", text: p.label })]);
      b.addEventListener("click", function () { cur = i; paint(); }); box.appendChild(b); return b;
    });
    box.appendChild(tok);
    var walk = h("div", { class: "cq-walk", "aria-live": "polite" }), panel = h("div", { class: "cq-panel", "aria-live": "polite" });
    root.appendChild(h("div", { class: "cq-wrap" }, [h("div", { class: "cq-left" }, [box, walk]), panel]));
    function pos(i, W, H) { var a = (-90 + 60 * i) * Math.PI / 180; return [W / 2 + W * 0.36 * Math.cos(a), H * 0.45 + H * 0.36 * Math.sin(a)]; }
    function edge(a, b, W, H, bend, cls) {
      var p = pos(a, W, H), q = pos(b, W, H), cx = (p[0] + q[0]) / 2 + (W / 2 - (p[0] + q[0]) / 2) * bend, cy = (p[1] + q[1]) / 2 + (H * 0.45 - (p[1] + q[1]) / 2) * bend, R = 26;
      function trim(from, to) { var dx = to[0] - from[0], dy = to[1] - from[1], L = Math.sqrt(dx * dx + dy * dy) || 1; return [from[0] + dx / L * R, from[1] + dy / L * R]; }
      var s = trim(p, [cx, cy]), e = trim(q, [cx, cy]);
      svg.appendChild(sv("path", { d: "M" + s[0].toFixed(1) + " " + s[1].toFixed(1) + " Q" + cx.toFixed(1) + " " + cy.toFixed(1) + " " + e[0].toFixed(1) + " " + e[1].toFixed(1), class: cls, "marker-end": "url(#cqArrow" + (/used/.test(cls) ? "U" : "") + ")" }));
    }
    function layout() {
      var W = box.clientWidth, H = box.clientHeight; if (!W) return;
      svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.textContent = "";
      var defs = sv("defs", {}); ["", "U"].forEach(function (k) { var m = sv("marker", { id: "cqArrow" + k, viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "7", markerHeight: "7", orient: "auto-start-reverse" }); m.appendChild(sv("path", { d: "M0 0L10 5L0 10z", class: k ? "cq-head used" : "cq-head" })); defs.appendChild(m); });
      svg.appendChild(defs);
      var used = {}; for (var k = 1; k < path.length; k++) used[path[k - 1] + ">" + path[k]] = true;
      BACK.forEach(function (e) { var u = used[e[0] + ">" + e[1]]; if (u || (e[0] === at && !ended)) edge(e[0], e[1], W, H, e[0] - e[1] === 1 ? 0.42 : 0.62, "cq-back" + (u ? " used" : "")); });
      for (var i = 0; i < 6; i++) { var j = (i + 1) % 6; edge(i, j, W, H, -0.16, "cq-fwd" + (i === 5 ? " cq-cycle" : "") + (used[i + ">" + j] ? " used" : "")); }
      PHASES.forEach(function (p, i) { var c = pos(i, W, H); nodes[i].style.left = c[0] + "px"; nodes[i].style.top = c[1] + "px"; });
      var t = pos(at, W, H); tok.style.left = t[0] + "px"; tok.style.top = t[1] + "px";
    }
    function paint() {
      nodes.forEach(function (b, i) { b.setAttribute("aria-pressed", String(i === cur)); b.classList.toggle("here", i === at && !ended); });
      var P = PHASES[cur]; panel.textContent = "";
      panel.appendChild(h("h3", { text: (cur + 1) + ". " + P.label }));
      panel.appendChild(h("h4", { text: "Tasks" })); panel.appendChild(h("ul", { class: "cq-tasks" }, P.tasks.map(function (t) { return h("li", { text: t }); })));
      panel.appendChild(h("h4", { text: "The Q: quality assurance in this phase" }));
      panel.appendChild(h("dl", { class: "pat-info" }, [h("dt", { text: "Requirement" }), h("dd", { text: P.need }), h("dt", { text: "Risk" }), h("dd", { text: P.risk }), h("dt", { text: "How to assure it" }), h("dd", { text: P.qa })]));
      panel.appendChild(h("p", { class: "cq-site" }, [document.createTextNode("On this site: ")].concat(P.site.map(function (s, i) { return h("a", { class: "link", href: "#" + s[0], text: s[1] + (i < P.site.length - 1 ? ", " : "") }); }))));
      walk.textContent = "";
      var back = 0; for (var k = 1; k < path.length; k++) if (path[k] < path[k - 1]) back++;
      walk.appendChild(h("h4", { text: ended ? "The project stopped at phase 1. That is a good outcome for an idea that cannot be measured or fed." : "Walk a project through. It is at phase " + (at + 1) + ": " + PHASES[at].label.toLowerCase() + "." }));
      if (!ended) {
        walk.appendChild(h("p", { text: PHASES[at].ask }));
        walk.appendChild(h("div", { class: "cq-choices" }, PHASES[at].go.map(function (g) {
          var b = h("button", { class: "mini-btn" + (g[1] > at ? "" : " ghost"), type: "button", text: g[0] });
          b.addEventListener("click", function () { if (g[1] < 0) ended = true; else { at = g[1]; path.push(at); cur = at; } layout(); paint(); });
          return b;
        })));
      }
      var again = h("button", { class: "idea", type: "button", text: "Start again" });
      again.addEventListener("click", function () { at = 0; cur = 0; path = [0]; ended = false; layout(); paint(); });
      walk.appendChild(h("p", { class: "muted cq-path" }, [document.createTextNode("Path: " + path.map(function (p) { return p + 1; }).join(" \u2192 ") + ". " + (path.length - 1) + " move" + (path.length === 2 ? "" : "s") + ", " + back + " of them backwards. "), again]));
    }
    UI.responsive(box, layout); layout(); paint();
  }

  /* ------------------------------------------------------------------ principles */
  function tracking(root) {
    root.appendChild(h("p", { class: "fig-text", text: "A tracker records every training run: data version, code version, settings, seed and score. Without one, the best run is whichever somebody remembers. These are the 72 real runs behind the tuning project. Drag along any axis to keep only the runs in that range, and the table follows." }));
    var slot = h("div"), status = h("p", { class: "muted", text: "Loading the runs." }); root.appendChild(status); root.appendChild(slot);
    K.loadScript("data/terrain-data.js").then(function () {
      if (!root.isConnected) return; root.removeChild(status);
      var T = window.TERRAIN, runs = [];
      T.units.forEach(function (u, i) { T.lrs.forEach(function (lr, j) { runs.push({ id: runs.length + 1, units: u, lr: lr, err: T.z[i][j] }); }); });
      var wrap = h("div", { class: "viz" }), box = h("div", { class: "plot" }); box.style.height = K.scaled(320) + "px"; box._noPin = true; wrap.appendChild(box); slot.appendChild(wrap);
      var tbl = h("div"); slot.appendChild(tbl);
      function table(list) {
        tbl.textContent = ""; var top = list.slice().sort(function (a, b) { return a.err - b.err; }).slice(0, 5);
        tbl.appendChild(h("p", { class: "fig-text muted", text: list.length + " of " + runs.length + " runs selected. The five best of them:" }));
        tbl.appendChild(K.table(["Run", "LSTM units", "Learning rate", "Validation error, %", "Status"], top.map(function (r, i) { return { hot: i === 0, cells: ["run-" + ("0" + r.id).slice(-2), String(r.units), r.lr.toPrecision(2), num(r.err, 3), i === 0 ? "Candidate for the registry" : "Logged"] }; })));
      }
      window.Plotly.newPlot(box, [{ type: "parcoords", line: { color: runs.map(function (r) { return r.err; }), colorscale: [[0, "#ffe7ae"], [0.35, "#bd933c"], [1, "#3a4170"]], cmin: T.best.value, cmax: T.best.value + (T.worst - T.best.value) * 0.6 },
        labelfont: { color: "#e4e8ff", size: 13 }, tickfont: { color: "#969fc4", size: 11 }, rangefont: { color: "#969fc4", size: 10 },
        dimensions: [{ label: "LSTM units", values: runs.map(function (r) { return Math.log2(r.units); }), tickvals: T.units.map(function (u) { return Math.log2(u); }), ticktext: T.units.map(String) },
          { label: "Learning rate", values: runs.map(function (r) { return Math.log10(r.lr); }), tickvals: [-3.5, -3, -2.5, -2, -1.5], ticktext: ["0.0003", "0.001", "0.003", "0.01", "0.03"] },
          { label: "Validation error, %", values: runs.map(function (r) { return r.err; }), tickformat: ".2f" }] }],
        { paper_bgcolor: "rgba(0,0,0,0)", plot_bgcolor: "rgba(0,0,0,0)", font: { family: K.FONT, color: "#969fc4" }, margin: { l: 60, r: 60, t: 50, b: 24 } }, { displayModeBar: false, responsive: true });
      box.on("plotly_restyle", function () {
        var dims = box.data[0].dimensions, keep = runs.filter(function (r, k) { return dims.every(function (d) { var cr = d.constraintrange; if (!cr) return true; var v = d.values[k], rs = Array.isArray(cr[0]) ? cr : [cr]; return rs.some(function (x) { return v >= x[0] && v <= x[1]; }); }); });
        table(keep);
      });
      table(runs);
    }).catch(function () { status.textContent = "The runs could not load."; });
  }

  var GATES = [["schema", "Data validation against a schema", "Data pipeline"], ["unit", "Unit tests on feature code", "Data pipeline"], ["repro", "Training is reproducible", "Model pipeline"], ["base", "Beats the baseline on held-out data", "Model pipeline"], ["fair", "Fairness check across groups", "Model pipeline"],
    ["integ", "Integration test of the full pipeline", "Application pipeline"], ["pre", "Pre-serving validation against the live model", "Application pipeline"], ["canary", "Canary: loads and predicts in serving", "Application pipeline"], ["skew", "Training and serving give the same prediction", "Application pipeline"]];
  var FAULTS = [["An upstream column changes its units", ["schema", "pre"]], ["A bug in a feature calculation", ["unit", "base", "pre"]], ["A feature is computed differently in serving", ["skew", "canary"]], ["The new model is worse than the old one", ["base", "pre"]],
    ["The model is worse for one group of customers", ["fair"]], ["Same data, different model each run", ["repro"]], ["The serving image is missing a dependency", ["integ", "canary"]]];
  function testing(root) {
    var on = {}, fault = 0; GATES.forEach(function (g) { on[g[0]] = true; });
    root.appendChild(h("p", { class: "fig-text", text: "Software has one thing to test. A machine learning system has three: the data pipeline, the model pipeline and the application around them. Choose a fault, then switch tests off and see how far it gets. The later a fault is caught, the more it has already cost." }));
    var pick = h("select", { class: "mx-pick", id: "tg-fault", "aria-label": "Fault" }, FAULTS.map(function (f, i) { return h("option", { value: i, text: f[0] }); }));
    pick.addEventListener("change", function () { fault = +pick.value; paint(); });
    root.appendChild(h("div", { class: "filter fan-controls" }, [h("label", { class: "rag-label", for: "tg-fault", text: "Inject a fault" }), pick]));
    var strip = h("div", { class: "gates" }), out = h("p", { class: "fig-text gate-out", "aria-live": "polite" }); root.appendChild(strip); root.appendChild(out);
    function paint() {
      strip.textContent = ""; var caught = -1, can = FAULTS[fault][1], group = "";
      GATES.forEach(function (g, i) { if (caught < 0 && on[g[0]] && can.indexOf(g[0]) >= 0) caught = i; });
      GATES.forEach(function (g, i) {
        if (g[2] !== group) { group = g[2]; strip.appendChild(h("span", { class: "gate-group", text: group })); }
        var state = !on[g[0]] ? "off" : i === caught ? "caught" : caught >= 0 && i > caught ? "idle" : "pass";
        var b = h("button", { class: "gate " + state, type: "button", "aria-pressed": String(on[g[0]]) }, [h("span", { class: "gate-name", text: g[1] }), h("span", { class: "gate-state", text: state === "off" ? "switched off" : state === "caught" ? "caught here" : state === "idle" ? "not reached" : "passes: cannot see this fault" })]);
        b.addEventListener("click", function () { on[g[0]] = !on[g[0]]; paint(); }); strip.appendChild(b);
      });
      strip.appendChild(h("span", { class: "gate-group", text: "Production" }));
      strip.appendChild(h("span", { class: "gate " + (caught < 0 ? "caught" : "idle") }, [h("span", { class: "gate-name", text: "Customers and monitoring" }), h("span", { class: "gate-state", text: caught < 0 ? "the fault arrives here" : "never sees it" })]));
      var offs = can.filter(function (k) { return !on[k]; }).length;
      out.textContent = caught >= 0 ? "Caught by test " + (caught + 1) + " of " + GATES.length + ": " + GATES[caught][1].toLowerCase() + ", in the " + GATES[caught][2].toLowerCase() + "." + (offs ? " An earlier test that could have caught it is switched off." : "") + " " + can.length + " of the " + GATES.length + " tests can see this fault at all, which is why no single test is enough."
        : "Nothing caught it. The fault is in production, and the first people to find out are the ones using the predictions. Select a greyed test to switch it back on.";
    }
    paint();
  }

  function monitoring(root) {
    var shift = 0.3, spread = 1, n = 500, seed = 7, ref = [], r0 = rng(11), i; for (i = 0; i < 5000; i++) ref.push(gauss(r0));
    var sorted = ref.slice().sort(function (a, b) { return a - b; }), cuts = []; for (i = 1; i < 10; i++) cuts.push(sorted[Math.floor(i * 500)]);
    function bins(xs) { var c = new Array(10).fill(0); xs.forEach(function (v) { var b = 0; while (b < 9 && v > cuts[b]) b++; c[b]++; }); return c.map(function (x) { return Math.max(x, 0.5) / xs.length; }); }
    function psi(xs) { var p = bins(xs), s = 0; p.forEach(function (q) { s += (q - 0.1) * Math.log(q / 0.1); }); return s; }
    function ks(xs) { var s = xs.slice().sort(function (a, b) { return a - b; }), d = 0, j = 0; s.forEach(function (v, k) { while (j < sorted.length && sorted[j] <= v) j++; d = Math.max(d, Math.abs((k + 1) / s.length - j / sorted.length), Math.abs(k / s.length - j / sorted.length)); }); return d; }
    function draw(sd, m, s, k) { var r = rng(sd), o = []; for (var q = 0; q < k; q++) o.push(m + s * gauss(r)); return o; }
    root.appendChild(h("p", { class: "fig-text", text: "A deployed model keeps answering after the world has changed. Monitoring compares what the model sees now with what it was trained on. The gold shape is the training data for one feature. Move the live data and watch two standard drift statistics respond. Then set the drift to zero and shrink the sample: the alarm still fires sometimes, which is why thresholds have to be tuned to the sample size." }));
    var s1 = UI.slider("mn-shift", "Live data has moved by", -1.5, 1.5, 0.05, shift, function (v) { return num(+v, 2) + " standard deviations"; }), s2 = UI.slider("mn-spread", "and is spread", 0.5, 2, 0.05, spread, function (v) { return num(+v, 2) + " times as wide"; }), s3 = UI.slider("mn-n", "Live rows in the window", 50, 5000, 50, n, function (v) { return num(+v); });
    var again = h("button", { class: "mini-btn ghost", type: "button", text: "Draw a new sample" });
    root.appendChild(h("div", { class: "controls pat-sliders" }, [s1.wrap, s2.wrap, s3.wrap, again]));
    var tiles = h("div", { class: "stats" }); root.appendChild(tiles);
    var wrap = h("div", { class: "viz" }), box = h("div", { class: "plot" }); box.style.height = K.scaled(300) + "px"; wrap.appendChild(box); root.appendChild(wrap);
    var cap = h("p", { class: "fig-text", "aria-live": "polite" }); root.appendChild(cap);
    function hist(xs) { var lo = -4.5, w = 0.25, c = new Array(36).fill(0); xs.forEach(function (v) { var b = Math.floor((v - lo) / w); if (b >= 0 && b < 36) c[b]++; }); return { x: c.map(function (q, k) { return lo + (k + 0.5) * w; }), y: c.map(function (q) { return q / xs.length / w; }) }; }
    function paint() {
      var live = draw(seed, shift, spread, n), P = psi(live), D = ks(live), fa = 0, trials = 200;
      for (var t = 0; t < trials; t++) if (psi(draw(1000 + t, 0, 1, n)) > 0.1) fa++;
      var state = P > 0.25 ? "Alert" : P > 0.1 ? "Watch" : "Stable", a = hist(ref), b = hist(live);
      tiles.textContent = "";
      [K.stat("Population stability index", num(P, 3), state + ". Common bands: under 0.1 stable, over 0.25 act"), K.stat("Kolmogorov-Smirnov distance", num(D, 3), "largest gap between the two cumulative curves"), K.stat("False alarms at this sample size", num(fa / trials * 100, 0) + "%", "of " + trials + " samples with no drift at all cross 0.1")].forEach(function (x) { tiles.appendChild(x); });
      K.plot(box, [{ type: "bar", x: a.x, y: a.y, name: "Training data", marker: { color: "rgba(189,147,60,0.55)" }, width: 0.25, hovertemplate: "%{x:.2f}: %{y:.3f}<extra>Training</extra>" }, { type: "bar", x: b.x, y: b.y, name: "Live data", marker: { color: "rgba(125,146,255,0.55)" }, width: 0.25, hovertemplate: "%{x:.2f}: %{y:.3f}<extra>Live</extra>" }],
        { barmode: "overlay", bargap: 0, uirevision: "m", xaxis: K.axis({ title: { text: "Feature value, in training standard deviations" }, range: [-4.5, 4.5] }), yaxis: K.axis({ title: { text: "Density" } }), margin: { r: 16 } });
      cap.textContent = "With " + num(n) + " live rows the index reads " + num(P, 3) + " (" + state.toLowerCase() + "). At this sample size, " + num(fa / trials * 100, 0) + "% of windows with no drift at all would still read above 0.1." + (fa / trials > 0.2 ? " A threshold of 0.1 would page someone for nothing. Use a larger window or a higher threshold." : " The threshold is safe to use at this window size.");
    }
    [[s1, function (v) { shift = v; }], [s2, function (v) { spread = v; }], [s3, function (v) { n = v; }]].forEach(function (x) { x[0].input.addEventListener("input", function () { var v = +x[0].input.value; x[1](v); x[0].set(v); paint(); }); });
    again.addEventListener("click", function () { seed++; paint(); });
    K.loadScript(K.PLOTLY_URL).then(function () { if (root.isConnected) paint(); });
    root.appendChild(h("p", { class: "fig-text muted", text: "The full list from ml-ops.org of what to watch: changes in dependencies and data versions, inputs that break the training schema, features that differ between training and serving, NaNs and infinities, speed and memory, the age of the model, and the quality of live predictions once outcomes are known. The monitoring demo further down this page applies two of these to a real model over fourteen years." }));
  }

  function repro(root) {
    var opt = { data: true, seed: true, order: true };
    function train(dataSeed, runSeed, perm) {
      var r = rng(dataSeed), X = [], y = [], i, j, e;
      for (i = 0; i < 300; i++) { var x = [gauss(r), gauss(r), gauss(r)]; X.push(x); y.push(1.2 * x[0] - 0.8 * x[1] + 0.3 * x[2] + 0.6 * gauss(r) > 0 ? 1 : 0); }
      var q = rng(runSeed), w = [0, 0, 0].map(function () { return (q() - 0.5) * 0.2; }), b = 0, idx = X.map(function (_, k) { return k; });
      for (e = 0; e < 25; e++) { for (i = idx.length - 1; i > 0; i--) { j = Math.floor(q() * (i + 1)); var t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
        idx.forEach(function (k) { var z = b, f; for (f = 0; f < 3; f++) z += w[f] * X[k][perm[f]]; var g = 1 / (1 + Math.exp(-z)) - y[k]; for (f = 0; f < 3; f++) w[f] -= 0.05 * g * X[k][perm[f]]; b -= 0.05 * g; }); }
      var out = [0, 0, 0]; perm.forEach(function (p, f) { out[p] = w[f]; }); return out.concat([b]);
    }
    root.appendChild(h("p", { class: "fig-text", text: "Reproducible means the same inputs give the same model, every time. A small classifier is trained twice below, in your browser. Leave everything pinned and the two runs agree to the last digit. Unpin one thing and they do not, and you can no longer say whether a change in the score came from your change or from chance." }));
    var row = h("div", { class: "rag-row pipe-controls" }); root.appendChild(row);
    [["data", "Same data snapshot"], ["seed", "Same random seed"], ["order", "Same feature order"]].forEach(function (o) { var cb = h("input", { type: "checkbox", id: "rp-" + o[0] }); cb.checked = true; cb.addEventListener("change", function () { opt[o[0]] = cb.checked; paint(); }); row.appendChild(h("label", { class: "check", for: "rp-" + o[0] }, [cb, h("span", { text: o[1] })])); });
    var out = h("div"); root.appendChild(out);
    function paint() {
      var A = train(1, 5, [0, 1, 2]), B = train(opt.data ? 1 : 2, opt.seed ? 5 : 6, opt.order ? [0, 1, 2] : [2, 0, 1]), diff = Math.max.apply(null, A.map(function (v, i) { return Math.abs(v - B[i]); })), same = diff === 0;
      out.textContent = "";
      out.appendChild(K.table(["", "Weight 1", "Weight 2", "Weight 3", "Bias"], [{ cells: ["Run A"].concat(A.map(function (v) { return v.toFixed(12); })) }, { hot: !same, cells: ["Run B"].concat(B.map(function (v) { return v.toFixed(12); })) }]));
      out.appendChild(h("p", { class: "fig-text", text: same ? "Identical: every weight matches to all twelve decimal places shown, and to the last bit." : "Different. The largest gap between the two runs is " + diff.toExponential(2) + ". " + (!opt.data ? "A different snapshot of the data gives a different model, which is why training sets are versioned." : !opt.seed ? "A different seed changes the starting weights and the order the rows are visited in." : "With the columns in a different order, each feature starts from a different random weight, so training ends somewhere slightly different.") }));
    }
    paint();
    root.appendChild(K.table(["Phase", "What has to be pinned"], [{ cells: ["Collecting data", "Backups, snapshots with timestamps, and a version for every dataset."] }, { cells: ["Feature engineering", "Feature code under version control, and a collection step that can be rerun."] }, { cells: ["Training", "Feature order, every transformation, the settings and the seed. For ensembles, how the models are combined."] }, { cells: ["Deployment", "The same software versions as training, in a container image, ideally the same language."] }], "decide"));
  }

  var PARTS = ["Ingestion", "Features", "Training", "Model registry", "Serving", "Monitoring", "Dashboards"];
  var TIGHT = { 0: [1, 6], 1: [2, 4, 6], 2: [3, 4, 5], 3: [4], 4: [5, 6], 5: [], 6: [] };
  function coupling(root) {
    var pick = 1;
    root.appendChild(h("p", { class: "fig-text", text: "In a tightly coupled system, components reach into each other: serving imports training code, dashboards read raw tables. In a loosely coupled one they meet only at agreed contracts: a table schema, a feature store, a model registry. Choose the component you want to change, and see what else has to be retested and redeployed with it." }));
    var a = h("div", { class: "couple" }), b = h("div", { class: "couple" }), out = h("p", { class: "fig-text", "aria-live": "polite" });
    root.appendChild(h("h4", { class: "lead-sub", text: "Tightly coupled" })); root.appendChild(a); root.appendChild(h("h4", { class: "lead-sub", text: "Loosely coupled, behind contracts" })); root.appendChild(b); root.appendChild(out);
    function reach(i) { var seen = {}, st = [i]; while (st.length) { var x = st.pop(); TIGHT[x].forEach(function (y) { if (!seen[y]) { seen[y] = true; st.push(y); } }); } return seen; }
    function paint() {
      var hit = reach(pick), nT = Object.keys(hit).length;
      [a, b].forEach(function (rowEl, k) { rowEl.textContent = ""; PARTS.forEach(function (p, i) { var btn = h("button", { type: "button", class: "part" + (i === pick ? " changed" : k === 0 && hit[i] ? " hit" : ""), "aria-pressed": String(i === pick) }, [h("span", { text: p }), h("small", { text: i === pick ? "changed" : k === 0 && hit[i] ? "retest and redeploy" : "untouched" })]); btn.addEventListener("click", function () { pick = i; paint(); }); rowEl.appendChild(btn); }); });
      out.textContent = "Changing " + PARTS[pick].toLowerCase() + " in the tightly coupled system touches " + nT + " other component" + (nT === 1 ? "" : "s") + ". Behind a contract it touches none, as long as the contract holds. Machine learning makes this harder than ordinary software, because one model's output is often another's input: a change in behaviour crosses a boundary even when no code does.";
    }
    paint();
  }

  function delivery(root) {
    var LOG = [[1, 30, false, 0], [3, 52, false, 0], [8, 26, true, 9], [10, 71, false, 0], [15, 20, false, 0], [17, 44, true, 3], [22, 33, false, 0], [24, 28, false, 0], [29, 95, true, 14], [31, 22, false, 0], [36, 40, false, 0], [38, 31, false, 0]].map(function (r, i) { return { id: i + 1, day: r[0], lead: r[1], failed: r[2], restore: r[3] || 6 }; });
    root.appendChild(h("p", { class: "fig-text", text: "Four numbers describe how well a team delivers software, and they apply to models too. They are computed from a release log, not estimated. This is an example log for six weeks: each bar runs from the change being merged to the model being live. Select a release to mark it failed or fixed, and the four numbers recompute." }));
    var tiles = h("div", { class: "stats" }); root.appendChild(tiles);
    var wrap = h("div", { class: "viz" }), box = h("div", { class: "plot" }); box.style.height = K.scaled(300) + "px"; box._noPin = true; wrap.appendChild(box); root.appendChild(wrap);
    function med(a) { var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
    function paint() {
      var fails = LOG.filter(function (r) { return r.failed; }), weeks = 6;
      tiles.textContent = "";
      [K.stat("Deployment frequency", num(LOG.length / weeks, 1) + " a week", "for a model: set by how fast it decays and how automated retraining is"), K.stat("Lead time for changes", num(med(LOG.map(function (r) { return r.lead; })), 0) + " hours", "median, merge to live: exploration, training time, manual steps"),
        K.stat("Change failure rate", num(fails.length / LOG.length * 100, 0) + "%", "releases that made the live model worse than the one before"), K.stat("Time to restore", fails.length ? num(fails.reduce(function (s, r) { return s + r.restore; }, 0) / fails.length, 1) + " hours" : "no failures", "mean: a one-step rollback, or a retrain?")].forEach(function (x) { tiles.appendChild(x); });
      K.plot(box, [{ type: "bar", orientation: "h", y: LOG.map(function (r) { return "Release " + r.id; }), x: LOG.map(function (r) { return r.lead / 24; }), base: LOG.map(function (r) { return r.day - r.lead / 24; }), name: "Merge to live", marker: { color: LOG.map(function (r) { return r.failed ? PINK : C.GOLD; }) }, customdata: LOG.map(function (r) { return [r.lead, r.failed ? "failed, restored in " + r.restore + " hours" : "healthy"]; }), hovertemplate: "%{y}: %{customdata[0]} hours from merge to live, %{customdata[1]}<extra></extra>" },
        { type: "bar", orientation: "h", y: LOG.map(function (r) { return "Release " + r.id; }), x: LOG.map(function (r) { return r.failed ? r.restore / 24 : 0; }), base: LOG.map(function (r) { return r.day; }), name: "Time to restore", marker: { color: "#ffffff" }, hoverinfo: "skip" }],
        { barmode: "overlay", hovermode: "closest", uirevision: "d", xaxis: K.axis({ title: { text: "Day" }, range: [-4, 42] }), yaxis: K.axis({ autorange: "reversed" }), margin: { l: 90, r: 16 } });
      if (!box._wired && box.on) { box._wired = true; box.on("plotly_click", function (e) { var p = e.points && e.points[0]; if (!p) return; var r = LOG[p.pointNumber]; r.failed = !r.failed; paint(); }); }
    }
    K.loadScript(K.PLOTLY_URL).then(function () { if (root.isConnected) paint(); });
    root.appendChild(h("p", { class: "fig-text muted", text: "The four measures come from the book Accelerate, as ml-ops.org applies them to machine learning. Pink bars are failed releases and the white segment is the time taken to restore service. The log is an example, not data from a real team." }));
  }

  var ROWS = ["Versioning", "Testing", "Automation", "Reproducibility", "Deployment", "Monitoring"], COLS = ["Data", "ML model", "Code"];
  var MAP = [
    [["Datasets, features and their metadata are versioned, so any model can be traced to the data that made it.", "ops", "Data lifecycle"], ["Models, their settings and every experiment are recorded.", "project-tuning", "Tuning runs"], ["Application code and configuration live in version control and are reviewed.", "project-deploy", "Deployment"]],
    [["Incoming data is validated against a schema and expected ranges.", "project-pipelines", "Expectations in the pipeline"], ["Models have unit and integration tests, are validated before serving and are tested for staleness.", "project-validation", "Walk-forward validation"], ["Ordinary unit and integration tests, plus speed and memory limits.", "project-deploy", "The service test"]],
    [["Transformation and feature creation run as pipelines, not by hand.", "project-pipelines", "A pipeline you can run"], ["Training and the choice of settings are a pipeline that anyone can run.", "project-tuning", "Search strategies"], ["Builds and releases go through CI/CD.", "project-deploy", "Release"]],
    [["Data is backed up, snapshotted and versioned.", "ops", "Data lifecycle"], ["The same settings and seeds give the same model in development and production.", "project-bakeoff", "Three seeds per model"], ["The same dependency versions everywhere, fixed in a container image.", "project-deploy", "Package"]],
    [["Features are served from one shared store, so training and serving cannot disagree.", "ops", "Prepare"], ["The model ships in a container behind an API, to cloud, on-premise or edge.", "project-vision", "A model that runs on the device"], ["The serving application is deployed like any other service.", "project-deploy", "Serve"]],
    [["Input distributions and feature values are compared with training.", "ops", "Monitoring demo"], ["Decay, numerical stability and speed are tracked.", "ops", "Monitoring demo"], ["The quality of live predictions is measured as outcomes arrive.", "ops", "Monitoring demo"]]
  ];
  function matrix(root) {
    var sel = [1, 0];
    root.appendChild(h("p", { class: "fig-text", text: "Every principle applies three times: to the data, to the model and to the code. A team that versions its code but not its data has done a third of the job. Select a cell to see what it asks for and where this site shows it." }));
    var grid = h("div", { class: "pmap", role: "grid" }), out = h("div", { class: "cq-panel pmap-out", "aria-live": "polite" });
    root.appendChild(grid); root.appendChild(out);
    function paint() {
      grid.textContent = ""; grid.appendChild(h("span", {}));
      COLS.forEach(function (c) { grid.appendChild(h("span", { class: "pmap-head", text: c })); });
      ROWS.forEach(function (r, i) { grid.appendChild(h("span", { class: "pmap-row", text: r }));
        COLS.forEach(function (c, j) { var b = h("button", { type: "button", class: "pmap-cell", "aria-pressed": String(sel[0] === i && sel[1] === j), "aria-label": r + ", " + c, text: MAP[i][j][2] }); b.addEventListener("click", function () { sel = [i, j]; paint(); }); grid.appendChild(b); }); });
      var m = MAP[sel[0]][sel[1]]; out.textContent = "";
      out.appendChild(h("h3", { text: ROWS[sel[0]] + " of " + COLS[sel[1]].toLowerCase() }));
      out.appendChild(h("p", { text: m[0] }));
      out.appendChild(h("p", { class: "cq-site" }, [document.createTextNode("On this site: "), h("a", { class: "link", href: "#" + m[1], text: m[2] })]));
    }
    paint();
    root.appendChild(h("p", { class: "fig-text muted", text: "Rows and columns follow the summary table on ml-ops.org. The notes in each cell are my summary of it." }));
  }

  var TABS = [["track", "Experiment tracking", tracking], ["test", "Testing", testing], ["monitor", "Monitoring", monitoring], ["repro", "Reproducibility", repro], ["couple", "Loose coupling", coupling], ["deliver", "Delivery metrics", delivery], ["map", "The whole map", matrix]];
  function principles(root) {
    var slot = h("div", { class: "mo2-slot" });
    root.appendChild(K.seg("Principle", TABS.map(function (t) { return { id: t[0], label: t[1] }; }), "track", function (id) { slot.textContent = ""; TABS.filter(function (t) { return t[0] === id; })[0][2](slot); }));
    root.appendChild(slot); tracking(slot);
  }

  window.MLOps2 = {
    crisp: function (root) { token++; crisp(root); },
    principles: function (root) { K.loadScript(K.PLOTLY_URL).catch(function () {}).then(function () { if (root.isConnected) principles(root); }); },
    cleanup: function () { token++; }
  };
})();
