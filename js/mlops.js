/*
  The MLOps concepts, animated.

  The concepts and their names follow ml-ops.org (MLOps Principles, and Three
  Levels of ML Software). The explanations and the animations are mine. The ML
  Test Score calculator applies that page's scoring rule: half a point for a
  check done by hand, a full point for an automated one, summed within each of
  four sections, and the final score is the lowest section.
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit;
  var run = 0, current = null;

  function node(id, label, role, x, y, extra) { var n = { id: id, label: label, role: role, x: x, y: y }; for (var k in extra || {}) n[k] = extra[k]; return n; }

  var PIPE = [node("data", "New data", "arrives", 9, 30), node("val", "Validate", "data checks", 27, 30), node("train", "Train", "fit the model", 45, 30), node("eval", "Evaluate", "against the bar", 63, 30), node("dep", "Deploy", "release", 81, 30), node("serve", "Serving", "predictions", 93, 70)];
  var PIPE_LINKS = [["data", "val"], ["val", "train"], ["train", "eval"], ["eval", "dep"], ["dep", "serve"]];

  var CONCEPTS = [
    {
      id: "loop", tab: "The loop", title: "Three phases that never finish",
      text: "An ML product moves through design, model development and operations, and then round again. What production teaches about the data and the users changes the design. Treating the first release as the finish line is the most common way these projects stall.",
      check: ["Is there a named owner for each phase, and for the hand-offs between them?", "What did the last production month change about the design?"],
      agents: [node("design", "Design", "use case, data, success measure", 20, 28, { hub: true }), node("dev", "Model development", "experiments to a candidate", 78, 28, { hub: true }), node("ops", "Operations", "release, serve, monitor", 50, 80, { hub: true })],
      links: [["design", "dev"], ["dev", "ops"], ["ops", "design"]],
      script: [["design", "dev", "A use case with data to back it and a number that defines success."], ["dev", "ops", "A candidate model that beats the baseline on held-out data."], ["ops", "design", "Production findings: the inputs have shifted and users want a different horizon.", "alert"],
        ["design", "dev", "Requirements revised. New experiments start."], ["dev", "ops", "Improved model, released through the same pipeline."]]
    },
    {
      id: "levels", tab: "Automation levels", title: "From notebooks to a factory",
      text: "The levels describe how much of the path from new data to a served model runs without a person. At the first, everything is done by hand. At the second, the training pipeline runs itself whenever data arrives. At the third, the pipeline itself is built, tested and released automatically, so changing it is as safe as running it.",
      check: ["How long from new data to a refreshed model in service, and how many people touch it?", "If the pipeline code changes, what tests run before it trains anything?"],
      variants: [
        { id: 0, label: "Manual process", agents: PIPE.concat([node("ds", "Data scientist", "runs each step by hand", 45, 80, { human: true, idle: "at the keyboard" })]), links: PIPE_LINKS.concat([["ds", "val"], ["ds", "train"], ["ds", "eval"], ["ds", "dep"]]),
          script: [["data", "val", "A new extract lands in a shared folder."], ["ds", "val", "Opens a notebook and checks it by eye.", "human"], ["ds", "train", "Re-runs the training cells.", "human"], ["ds", "eval", "Compares with last month's numbers, from memory.", "human"], ["ds", "dep", "Emails the model file to engineering.", "human"], ["dep", "serve", "Released, some weeks later."]] },
        { id: 1, label: "ML pipeline automation", agents: PIPE.concat([node("ds", "Data scientist", "changes the pipeline", 45, 80, { human: true, idle: "working on the next model" })]), links: PIPE_LINKS.concat([["ds", "train"]]),
          script: [["data", "val", "New data arrives. The pipeline starts by itself."], ["val", "train", "Schema and ranges pass."], ["train", "eval", "Retrained."], ["eval", "dep", "Beats the model in service. Promote."], ["dep", "serve", "Released the same day."], ["ds", "train", "A change to the pipeline code is still copied in by hand.", "human"]] },
        { id: 2, label: "CI/CD pipeline automation", agents: PIPE.concat([node("ds", "Data scientist", "commits a change", 20, 80, { human: true, idle: "writing code" }), node("ci", "CI/CD", "build, test, release the pipeline", 50, 80, { hub: true })]), links: PIPE_LINKS.concat([["ds", "ci"], ["ci", "val"], ["ci", "train"], ["ci", "dep"]]),
          script: [["ds", "ci", "Commits a new feature and its tests.", "human"], ["ci", "train", "Unit tests, data tests and a trial training run pass. Pipeline released."], ["data", "val", "New data arrives. The new pipeline runs by itself."], ["val", "train", "Checks pass."], ["train", "eval", "Retrained."], ["eval", "dep", "Beats the model in service. Promote."], ["dep", "serve", "Released, with nobody copying anything."]] }
      ]
    },
    {
      id: "cx", tab: "Continuous X", title: "Integration, delivery, training, monitoring",
      text: "Software has continuous integration and delivery. ML keeps both and adds two. Integration now tests data and models as well as code. Delivery ships a training pipeline, which in turn ships the model. Continuous training re-fits the model when something tells it to, and continuous monitoring is what does the telling.",
      check: ["What triggers a retrain here: the calendar, new data, or a monitor? Which one fired last?", "When a monitor alerts, does anything happen without a meeting?"],
      agents: [node("code", "Code change", "a commit", 9, 24, { human: true, idle: "idle" }), node("ci", "CI", "test code, data, model", 30, 24), node("cd", "CD", "ship the pipeline", 52, 24), node("ct", "CT", "retrain the model", 74, 24), node("serve", "Serving", "predictions", 93, 54), node("cm", "CM", "watch data and accuracy", 62, 84, { hub: true }), node("newd", "New data", "arrives daily", 30, 84)],
      links: [["code", "ci"], ["ci", "cd"], ["cd", "ct"], ["ct", "serve"], ["serve", "cm"], ["cm", "ct"], ["newd", "ct"], ["newd", "cm"]],
      script: [["code", "ci", "A commit changes a feature.", "human"], ["ci", "cd", "Code, data schema and model quality tests all pass."], ["cd", "ct", "Training pipeline released."], ["ct", "serve", "Model trained and deployed."], ["serve", "cm", "Predictions and outcomes logged."], ["newd", "cm", "Today's inputs look unlike the training data.", "alert"], ["cm", "ct", "Drift alert. Trigger a retrain.", "alert"], ["newd", "ct", "Latest data pulled in."], ["ct", "serve", "Refreshed model deployed after passing the same tests."]]
    },
    {
      id: "version", tab: "Versioning", title: "Three things to version, not one",
      text: "A model is the product of code, data and settings. Version only the code and a result cannot be reproduced, an incident cannot be traced, and a rollback restores the wrong thing. Each model in the registry should name the exact data snapshot and commit that made it.",
      check: ["Pick last quarter's model. Can the team rebuild it, bit for bit, this afternoon?", "After a bad release, how long to roll back, and to what exactly?"],
      agents: [node("code", "Code", "git commit a41c", 15, 22), node("data", "Data", "snapshot 2026-03", 15, 54), node("conf", "Settings", "config v7", 15, 86), node("train", "Training run", "run 0193, logged", 48, 54, { hub: true }), node("reg", "Model registry", "model v12 and its lineage", 80, 30), node("serve", "Serving", "v12 live, v11 kept", 80, 80)],
      links: [["code", "train"], ["data", "train"], ["conf", "train"], ["train", "reg"], ["reg", "serve"]],
      script: [["code", "train", "Commit a41c."], ["data", "train", "Data snapshot 2026-03, checksum recorded."], ["conf", "train", "Config v7: learning rate, features, seed."], ["train", "reg", "Model v12 registered with all three pointers and its test results."], ["reg", "serve", "v12 promoted. v11 stays one click away."], ["serve", "reg", "Accuracy drops after release. Roll back to v11.", "alert"], ["reg", "serve", "v11 restored in minutes, and v12's lineage shows which data changed."]]
    },
    {
      id: "serving", tab: "Serving patterns", title: "Five ways to put a model to work",
      text: "How a model is served decides its latency, its cost and how hard it is to update. The right pattern follows from how fresh a prediction has to be and where it is used, not from what the team built last time.",
      check: ["Does anyone need this prediction within a second? If not, precompute it.", "Can the model be updated without redeploying the application around it?"],
      variants: [
        { id: "service", label: "Model as a service", agents: [node("app", "Application", "asks over the network", 14, 50), node("api", "Model service", "its own deployment", 50, 50, { hub: true }), node("mon", "Monitoring", "logs every call", 84, 50)], links: [["app", "api"], ["api", "mon"]],
          script: [["app", "api", "POST /predict with one customer's features."], ["api", "app", "Score returned in 40 ms."], ["api", "mon", "Request and response logged."], ["api", "api", "Model updated behind the same address. The application never notices."]], why: "The default for live predictions. Independent releases, at the price of a network hop." },
        { id: "dep", label: "Model as a dependency", agents: [node("build", "Build", "packages app and model", 16, 50), node("app", "Application", "model inside", 52, 50, { hub: true }), node("user", "User", "", 86, 50, { human: true, idle: "waiting" })], links: [["build", "app"], ["app", "user"]],
          script: [["build", "app", "Model file bundled into the application package."], ["user", "app", "Requests a prediction.", "human"], ["app", "user", "Answer computed in-process, no network call."], ["build", "app", "A new model means a new release of the whole application.", "alert"]], why: "Simple and fast. Every model update is an application release." },
        { id: "pre", label: "Precompute", agents: [node("batch", "Batch job", "nightly", 14, 50), node("store", "Results table", "one row per customer", 50, 50, { hub: true }), node("app", "Application", "reads a row", 86, 50)], links: [["batch", "store"], ["store", "app"]],
          script: [["batch", "store", "02:00. Score every customer and write the table."], ["app", "store", "Look up customer 1042."], ["store", "app", "Answer in 2 ms. No model is running."], ["batch", "store", "Predictions are up to a day old, which is fine for most planning uses."]], why: "Cheapest and most robust. Right whenever yesterday's prediction is fresh enough." },
        { id: "demand", label: "Model on demand", agents: [node("app", "Application", "publishes events", 12, 50), node("bus", "Message broker", "queue", 40, 50), node("model", "Model worker", "own release cycle", 68, 50, { hub: true }), node("out", "Subscribers", "receive results", 92, 50)], links: [["app", "bus"], ["bus", "model"], ["model", "out"]],
          script: [["app", "bus", "Event: a new order."], ["bus", "model", "Delivered when the worker is ready."], ["model", "out", "Prediction published to whoever subscribed."], ["bus", "model", "A burst of events queues up. Nothing is lost, it just waits."]], why: "For event streams. Decoupled and resilient, but not immediate." },
        { id: "hybrid", label: "Hybrid (federated)", agents: [node("server", "Server model", "shared", 50, 22, { hub: true }), node("d1", "Device A", "trains on its own data", 18, 76), node("d2", "Device B", "trains on its own data", 50, 76), node("d3", "Device C", "trains on its own data", 82, 76)], links: [["server", "d1"], ["server", "d2"], ["server", "d3"]],
          script: [["server", "d2", "Shared model sent to every device."], ["d1", "server", "Sends back weight updates only. The data never leaves the device."], ["d3", "server", "Weight updates."], ["server", "d1", "Improved shared model sent out again."]], why: "When data cannot leave the device, for privacy or bandwidth. Hardest to operate." }
      ]
    }
  ];

  var TESTS = [
    { id: "data", label: "Features and data", items: ["Schema and value ranges are checked", "Each feature earns its place", "Privacy and policy rules are enforced in the pipeline", "Feature code has unit tests"] },
    { id: "model", label: "Model development", items: ["Offline metric is tied to a business measure", "Model beats a simple baseline", "Staleness has been measured", "Quality is checked on important slices"] },
    { id: "infra", label: "ML infrastructure", items: ["Training is reproducible", "The full pipeline has an integration test", "Models are validated before serving", "Releases are canaried, with rollback"] },
    { id: "monitor", label: "Monitoring", items: ["Input drift is watched", "Training and serving features match", "Model age and prediction quality are tracked", "Latency and resource use are tracked"] }
  ];
  var BANDS = [[0, "More a research project than a production system."], [0.5, "Not wholly untested, but serious holes in reliability are likely."], [1.5, "A first pass at basic productionisation. More investment may be needed."], [2.5, "Reasonably tested. More of the checks could be automated."], [3.5, "Strong automated testing and monitoring."], [5.5, "Exceptional levels of automated testing and monitoring."]];

  function play(holder, cfg, speedGet, onCycle, onPlaybackChange) {
    var mine = ++run;
    if (current) current.destroy();
    holder.textContent = "";
    var B = window.Orchestra.board(holder, { paused: speedGet() === 0, onPlaybackChange: onPlaybackChange, height: 330, logTitle: "What is happening", agents: cfg.agents.map(function (a) { var c = {}; for (var k in a) c[k] = a[k]; return c; }), links: cfg.links.map(function (l) { return l.slice(); }) });
    current = B;
    (async function () {
      if (!await B.wait(400)) return;
      while (mine === run && holder.isConnected) {
        for (var i = 0; i < cfg.script.length; i++) {
          if (mine !== run || !holder.isConnected) return;
          var s = cfg.script[i];
          if (s[0] === s[1]) { B.status(s[0], s[2], "busy"); B.note(s[0], null, s[2], "info"); await B.wait(1100); B.status(s[0], s[2], null); }
          else await B.send(s[0], s[1], s[2], s[3]);
          if (!await B.wait(650)) return;
        }
        if (!await B.wait(3500)) return;
        if (mine !== run) return;
        if (onCycle) { onCycle(); return; } B.clear();
      }
    })();
  }

  function mount(root) {
    var paused = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1, concept = CONCEPTS[0], variant = 0;   // 1 = playing, 0 = held
    var tabs = K.seg("Concept", CONCEPTS.map(function (c) { return { id: c.id, label: c.tab }; }).concat([{ id: "score", label: "ML test score" }]), concept.id, function (id) { pick(id); });
    var pauseBtn = h("button", { class: "mini-btn ghost", type: "button", text: paused ? "Pause" : "Play" });
    var replayBtn = h("button", { class: "mini-btn ghost", type: "button", text: "Replay concept" });
    var playback = h("span", { class: "orch-playback-state", role: "status", "aria-live": "polite" });
    function playbackChanged(s) { paused = s.paused ? 0 : 1; pauseBtn.textContent = paused ? "Pause" : "Play"; playback.textContent = s.paused ? "Paused · select Play to continue" : s.playing ? "Playing · cycles through the concepts" : "Paused while diagram is offscreen or tab is hidden"; }
    pauseBtn.addEventListener("click", function () { paused = paused ? 0 : 1; if (current) current.setPaused(!paused); });
    replayBtn.addEventListener("click", function () { pick(concept.id); });
    root.appendChild(h("div", { class: "controls mlops-tabs" }, [tabs, pauseBtn, replayBtn, playback]));
    var body = h("div", { class: "mlops-body" }); root.appendChild(body);

    function pick(id) {
      run++; if (current) { current.destroy(); current = null; }
      body.textContent = "";
      tabs.querySelectorAll("button").forEach(function(b,i){b.setAttribute("aria-pressed",String(i<CONCEPTS.length?CONCEPTS[i].id===id:id==="score"));});
      if (id === "score") { pauseBtn.hidden = true; replayBtn.hidden = true; playback.hidden = true; return score(body); }
      pauseBtn.hidden = false; replayBtn.hidden = false; playback.hidden = false;
      concept = CONCEPTS.filter(function (c) { return c.id === id; })[0]; variant = 0;
      body.appendChild(h("h3", { class: "lead-sub", text: concept.title }));
      body.appendChild(h("p", { class: "lead-text", text: concept.text }));
      var holder = h("div"), why = h("p", { class: "fig-text" });
      if (concept.variants) {
        body.appendChild(h("div", { class: "controls" }, [K.seg("Variant", concept.variants.map(function (v, i) { return { id: i, label: v.label }; }), 0, function (i) { variant = i; why.textContent = concept.variants[i].why || ""; play(holder, concept.variants[i], function () { return paused; }, nextConcept, playbackChanged); })]));
      }
      body.appendChild(holder); body.appendChild(why);
      why.textContent = concept.variants ? (concept.variants[0].why || "") : "";
      body.appendChild(h("h4", { class: "mlops-q", text: "What I ask as the person accountable" }));
      body.appendChild(h("ul", { class: "findings" }, concept.check.map(function (t) { return h("li", { text: t }); })));
      play(holder, concept.variants ? concept.variants[0] : concept, function () { return paused; }, nextConcept, playbackChanged);
    }
    function nextConcept() { pick(CONCEPTS[(CONCEPTS.indexOf(concept) + 1) % CONCEPTS.length].id); }

    function score(el) {
      el.appendChild(h("h3", { class: "lead-sub", text: "How production-ready is this system?" }));
      el.appendChild(h("p", { class: "lead-text", text: "A scoring rule from the ML Test Score rubric: each check earns half a point if someone does it by hand and a full point if it is automated. Points are added up within each of four sections, and the final score is the lowest of the four, because a system is only as ready as its weakest area. Set each check for a system you know." }));
      var state = {}, out = h("div", { class: "stats" }), verdict = h("p", { class: "fig-text" });
      var grid = h("div", { class: "score-grid" });
      TESTS.forEach(function (sec) {
        var box = h("div", { class: "score-sec" }, [h("h4", { text: sec.label })]);
        sec.items.forEach(function (it, i) {
          var key = sec.id + i; state[key] = sec.id === "monitor" ? 0 : sec.id === "infra" ? 0.5 : 1;
          var btns = [[0, "Not done"], [0.5, "By hand"], [1, "Automated"]].map(function (o) {
            var b = h("button", { type: "button", text: o[1], "aria-pressed": String(state[key] === o[0]) });
            b.addEventListener("click", function () { state[key] = o[0]; btns.forEach(function (x, j) { x.setAttribute("aria-pressed", String([0, 0.5, 1][j] === o[0])); }); calc(); });
            return b;
          });
          box.appendChild(h("div", { class: "score-row" }, [h("span", { text: it }), h("div", { class: "seg seg-mini", role: "group", "aria-label": it }, btns)]));
        });
        grid.appendChild(box);
      });
      el.appendChild(grid); el.appendChild(out); el.appendChild(verdict);
      function calc() {
        var sums = TESTS.map(function (sec) { return sec.items.reduce(function (s, it, i) { return s + state[sec.id + i]; }, 0); }), final = Math.min.apply(null, sums), weak = TESTS[sums.indexOf(final)];
        out.textContent = "";
        TESTS.forEach(function (sec, i) { out.appendChild(K.stat(sec.label, num(sums[i], 1), "of " + sec.items.length + (sums[i] === final ? ", the weakest" : ""))); });
        out.appendChild(K.stat("ML test score", num(final, 1), "the lowest section"));
        var band = BANDS[0][1]; BANDS.forEach(function (b) { if (final >= b[0]) band = b[1]; });
        verdict.textContent = band + " The score is held down by " + weak.label.toLowerCase() + ": improving any other section will not move it. This short version uses four checks per section; the full rubric has more, and its bands assume the longer list.";
      }
      calc();
    }
    pick(concept.id);
    window.MLOps.stop = function () { run++; if (current) { current.destroy(); current = null; } };
  }

  window.MLOps = { mount: mount, cleanup: function () { if (window.MLOps.stop) { window.MLOps.stop(); window.MLOps.stop = null; } } };
})();
