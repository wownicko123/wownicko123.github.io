/*
  Agent orchestration patterns, and what they do to reliability.

  Part 1 animates six ways to arrange language-model calls. The first five and
  their names follow Anthropic's "Building effective agents"; the sixth, a
  supervisor with a human approval gate, is the one I use for anything that
  acts on the world. The messages are a script, written to show the shape of
  each pattern. No model is called.

  Part 2 is arithmetic, not a simulation of any product: given how reliable one
  step is, how reliable is the whole arrangement, and what does it cost? The
  formulas and their assumptions are stated beside the chart.
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors, token = 0, board = null;
  var PINK = "#e24d8b", AQUA = "#00a888";
  function n(id, label, role, x, y, hub) { return { id: id, label: label, role: role, x: x, y: y, hub: !!hub, idle: "idle" }; }
  var PATTERNS = [
    { id: "chain", label: "Prompt chaining", what: "A fixed sequence. Each call does one job and passes its output on, with a programmed check between steps.", when: "The task splits cleanly into the same steps every time, and each step is easier to get right alone.", watch: "Errors carry forward. Without the check in the middle, a wrong extract becomes a confident wrong answer.",
      agents: [n("in", "Request", "a question", 12, 64), n("a", "Extract", "pull the figures", 31, 24), n("g", "Check", "code, not a model", 50, 64, true), n("b", "Analyse", "explain the change", 69, 24), n("out", "Answer", "to the user", 88, 64)],
      links: [["in", "a"], ["a", "g"], ["g", "b"], ["b", "out"]],
      script: [[["in", "a", "Why did demand fall in March?"]], [["a", "g", "March figures, by region"]], [["g", "b", "totals reconcile: pass"]], [["b", "out", "two regions explain the fall"]]] },
    { id: "route", label: "Routing", what: "One call classifies the request and sends it to the specialist built for that kind of request.", when: "Requests fall into distinct kinds that need different prompts, tools or models. Easy ones can go to a cheaper model.", watch: "The router is a single point of failure. Measure its accuracy on its own, and give it somewhere to send what it does not recognise.",
      agents: [n("in", "Request", "a question", 12, 50), n("r", "Router", "classifies", 36, 50, true), n("a", "Data questions", "runs SQL", 62, 15), n("b", "Forecast questions", "runs a model", 62, 50), n("c", "Policy questions", "retrieves documents", 62, 85), n("out", "Answer", "to the user", 88, 50)],
      links: [["in", "r"], ["r", "a"], ["r", "b"], ["r", "c"], ["a", "out"], ["b", "out"], ["c", "out"]],
      script: [[["in", "r", "What will demand be next quarter?"]], [["r", "b", "this is a forecast question"]], [["b", "out", "forecast with its range"]]] },
    { id: "par", label: "Parallelisation", what: "Independent pieces run at the same time, or the same piece runs several times and the results are compared.", when: "Subtasks do not depend on each other, or one answer is not trustworthy enough and a vote is worth the cost.", watch: "Copies of the same model make the same mistakes, so a vote is worth less than the arithmetic suggests.",
      agents: [n("in", "Request", "a draft reply", 12, 50), n("a", "Reviewer 1", "accuracy", 38, 15), n("b", "Reviewer 2", "tone", 38, 50), n("c", "Reviewer 3", "compliance", 38, 85), n("j", "Combine", "all must pass", 64, 50, true), n("out", "Answer", "to the user", 88, 50)],
      links: [["in", "a"], ["in", "b"], ["in", "c"], ["a", "j"], ["b", "j"], ["c", "j"], ["j", "out"]],
      script: [[["in", "a", "check the facts"], ["in", "b", "check the tone"], ["in", "c", "check the policy"]], [["a", "j", "facts correct"], ["b", "j", "tone fine"], ["c", "j", "refund wording breaks policy", "alert"]], [["j", "out", "blocked: one reviewer failed it", "alert"]]] },
    { id: "orch", label: "Orchestrator and workers", what: "A lead call reads the task, decides what subtasks it needs, hands them to workers and combines what comes back.", when: "You cannot know the subtasks in advance, because they depend on the request.", watch: "The plan is made by a model, so it must be logged and bounded: a ceiling on steps, on cost and on which tools each worker may use.",
      agents: [n("in", "Request", "a question", 12, 40), n("o", "Orchestrator", "plans and combines", 40, 40, true), n("a", "Query worker", "SQL", 74, 15), n("b", "Model worker", "forecast", 74, 50), n("c", "Chart worker", "plot", 74, 85), n("out", "Answer", "to the user", 40, 85)],
      links: [["in", "o"], ["o", "a"], ["o", "b"], ["o", "c"], ["o", "out"]],
      script: [[["in", "o", "explain last quarter and what comes next"]], [["o", "a", "pull last quarter by product"]], [["a", "o", "figures returned"]], [["o", "b", "forecast the two products that moved"]], [["b", "o", "forecasts with ranges"]], [["o", "c", "chart both"]], [["c", "o", "chart ready"]], [["o", "out", "combined answer"]]] },
    { id: "eval", label: "Evaluator and optimiser", what: "One call writes, another judges against stated criteria, and the writer revises until the judge passes it or the budget runs out.", when: "There are clear criteria and a draft measurably improves with feedback.", watch: "A loop needs a limit. Two models can also agree with each other and both be wrong, so the criteria should include checks done in code.",
      agents: [n("in", "Request", "a brief", 12, 50), n("w", "Writer", "drafts", 37, 50), n("e", "Evaluator", "judges against criteria", 63, 50, true), n("out", "Answer", "to the user", 88, 50)],
      links: [["in", "w"], ["w", "e"], ["e", "out"]],
      script: [[["in", "w", "summarise the incident for customers"]], [["w", "e", "draft 1"]], [["e", "w", "line 2 claims a cause the report does not support", "alert"]], [["w", "e", "draft 2, claim removed"]], [["e", "out", "passes: every claim is in the report"]]] },
    { id: "sup", label: "Supervisor with approval", what: "A supervisor delegates to specialists, and anything that changes the world waits for a person.", when: "The system can act: send, spend, change a record. Reading can be automatic. Acting cannot.", watch: "Approval fatigue. If every step asks, people stop reading. Gate the few actions that matter and make each request specific.",
      agents: [n("in", "Request", "an instruction", 12, 40), n("s", "Supervisor", "delegates, keeps the log", 37, 40, true), n("a", "Analyst agent", "reads data", 63, 15), n("b", "Action agent", "prepares the change", 63, 80), n("hu", "Person", "approves or refuses", 88, 40), n("x", "System of record", "prices", 88, 82)],
      links: [["in", "s"], ["s", "a"], ["s", "b"], ["s", "hu"], ["b", "x"]],
      script: [[["in", "s", "reprice the slow sellers"]], [["s", "a", "which products, and by how much?"]], [["a", "s", "14 products, 5% lower"]], [["s", "b", "prepare the change, do not apply it"]], [["b", "s", "change ready"]], [["s", "hu", "approve 14 price changes?", "human"]], [["hu", "s", "approved"]], [["s", "b", "apply"]], [["b", "x", "14 prices updated"]]] }
  ];

  function mount(root) {
    var mine = ++token, cur = PATTERNS[0], paused = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var s1 = K.fig(root, "Six ways to arrange the work", "One model doing everything is hard to test. These are the standard arrangements, from the most predictable to the most flexible. Choose one to watch a request move through it.");
    var seg = K.seg("Pattern", PATTERNS.map(function (p) { return { id: p.id, label: p.label }; }), cur.id, function (id) { cur = PATTERNS.filter(function (p) { return p.id === id; })[0]; show(); });
    var again = h("button", { class: "mini-btn ghost", type: "button", text: "Replay pattern" });
    var pause = h("button", { class: "mini-btn", type: "button", text: paused ? "Play patterns" : "Pause patterns" });
    var playback = h("span", { class: "orch-playback-state", role: "status", "aria-live": "polite" });
    pause.addEventListener("click", function () { paused = !paused; if (board) board.setPaused(paused); });
    s1.appendChild(h("div", { class: "filter fan-controls" }, [seg, pause, again, playback]));
    var holder = h("div"), info = h("dl", { class: "pat-info" }); s1.appendChild(holder); s1.appendChild(info);
    s1.appendChild(h("p", { class: "fig-text muted" }, ["The first five patterns and their names follow ", h("a", { class: "link", href: "https://www.anthropic.com/engineering/building-effective-agents", target: "_blank", rel: "noopener", text: "Anthropic, Building effective agents" }), ". Its advice is the right place to start: use the simplest arrangement that works, and add structure only when a measurement says you need it. The messages are a script, not a model."]));
    function show() {
      var my = ++token; mine = my; if (board) board.destroy();
      holder.textContent = ""; info.textContent = "";
      seg.querySelectorAll("button").forEach(function(b,i){b.setAttribute("aria-pressed",String(PATTERNS[i].id===cur.id));});
      board = window.Orchestra.board(holder, { paused: paused, onPlaybackChange: function(s){ paused=s.paused; pause.textContent=paused?"Play patterns":"Pause patterns"; playback.textContent=paused?"Paused · selection and replay keep this pause":s.playing?"Playing · cycles through all six patterns":"Paused while diagram is offscreen or tab is hidden"; }, height: 340, logTitle: "Messages, newest first", agents: cur.agents.map(function (a) { return Object.assign({}, a); }), links: cur.links });
      [["What it is", cur.what], ["Use it when", cur.when], ["Watch for", cur.watch]].forEach(function (r) { info.appendChild(h("dt", { text: r[0] })); info.appendChild(h("dd", { text: r[1] })); });
      var b = board, script = cur.script;
      (async function(){
        if(!await b.wait(350))return;
        for(var i=0;i<script.length;i++){
          if(my!==token||!root.isConnected)return;
          var completed=await Promise.all(script[i].map(function(m){return b.send(m[0],m[1],m[2],m[3]||"info","step "+(i+1));}));
          if(completed.indexOf(false)>=0||!await b.wait(650))return;
        }
        if(await b.wait(3500)&&my===token&&root.isConnected){cur=PATTERNS[(PATTERNS.indexOf(cur)+1)%PATTERNS.length];show();}
      })();
    }
    again.addEventListener("click", show);
    show();

    // ---- reliability arithmetic
    var p = 95, steps = 8, c = 80, r = 2;
    var s2 = K.fig(root, "Why the arrangement matters: reliability compounds", "A step that is right 95% of the time sounds good. Chain eight of them and the task succeeds about two times in three. Checks and retries buy the reliability back, and cost more calls. Set your own numbers.");
    var sP = UI.slider("pt-p", "One step is right", 70, 99.5, 0.5, p, function (v) { return num(+v, 1) + "% of the time"; });
    var sN = UI.slider("pt-n", "Steps in the task", 1, 20, 1, steps, function (v) { return v + ""; });
    var sC = UI.slider("pt-c", "A checker catches a wrong step", 0, 100, 5, c, function (v) { return v + "% of the time"; });
    var sR = UI.slider("pt-r", "Retries allowed per step", 0, 4, 1, r, function (v) { return v + ""; });
    [[sP, function (v) { p = v; }], [sN, function (v) { steps = v; }], [sC, function (v) { c = v; }], [sR, function (v) { r = v; }]].forEach(function (x) { x[0].input.addEventListener("input", function () { var v = +x[0].input.value; x[1](v); x[0].set(v); draw(); }); });
    s2.appendChild(h("div", { class: "controls pat-sliders" }, [sP.wrap, sN.wrap, sC.wrap, sR.wrap]));
    var g = h("div", { class: "plot-grid" }); s2.appendChild(g);
    function cell(title, hgt) { var cc = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; cc.appendChild(b); g.appendChild(cc); return b; }
    var bS = cell("Chance the whole task is right", 320), bC = cell("Model calls for the whole task", 320), cap = h("p", { class: "fig-text", "aria-live": "polite" });
    s2.appendChild(cap);
    s2.appendChild(K.table(["Arrangement", "Chance one step ends right", "Calls per step", "Assumes"], [
      { cells: ["Plain chain", "p", "1", "Steps fail independently. A wrong step is never noticed."] },
      { cells: ["Check and retry", "p \u00d7 (1 \u2212 q^(r+1)) / (1 \u2212 q), with q = (1 \u2212 p) \u00d7 c", "2 \u00d7 (1 \u2212 q^(r+1)) / (1 \u2212 q)", "The checker never rejects a correct step. A wrong step it misses goes through."] },
      { cells: ["Vote of three", "p\u00b3 + 3p\u00b2(1 \u2212 p)", "3", "The three attempts fail independently, which copies of one model do not. Treat this line as a best case."] }
    ], "decide"));
    function per(pp, cc, rr) { var q = (1 - pp) * cc, att = Math.abs(1 - q) < 1e-12 ? rr + 1 : (1 - Math.pow(q, rr + 1)) / (1 - q); return { s: pp * att, calls: 2 * att }; }
    function draw() {
      var pp = p / 100, cc = c / 100, ck = per(pp, cc, r), vote = pp * pp * pp + 3 * pp * pp * (1 - pp), xs = [], i; for (i = 1; i <= 20; i++) xs.push(i);
      var D = [{ name: "Plain chain", s: pp, calls: 1, color: PINK, dash: "dot" }, { name: "Check and retry", s: ck.s, calls: ck.calls, color: C.GOLD_HI, dash: "solid" }, { name: "Vote of three", s: vote, calls: 3, color: AQUA, dash: "dash" }];
      K.plot(bS, D.map(function (d) { return { x: xs, y: xs.map(function (k) { return Math.pow(d.s, k) * 100; }), mode: "lines", name: d.name, line: { color: d.color, width: d.name === "Check and retry" ? 3 : 2, dash: d.dash }, hovertemplate: "%{x} steps: %{y:.1f}%<extra>" + d.name + "</extra>" }; }),
        { uirevision: "s", xaxis: K.axis({ title: { text: "Steps in the task" }, dtick: 2 }), yaxis: K.axis({ title: { text: "Task succeeds, %" }, range: [0, 102] }), margin: { r: 16 }, shapes: [{ type: "line", x0: steps, x1: steps, yref: "paper", y0: 0, y1: 1, line: { color: C.HAZE, width: 1, dash: "dash" } }] });
      K.plot(bC, [{ type: "bar", x: D.map(function (d) { return d.name; }), y: D.map(function (d) { return d.calls * steps; }), marker: { color: D.map(function (d) { return d.color; }) }, text: D.map(function (d) { return num(d.calls * steps, 1); }), textposition: "outside", textfont: { color: "#e4e8ff" }, cliponaxis: false, hovertemplate: "%{x}: %{y:.1f} calls<extra></extra>" }],
        { showlegend: false, uirevision: "c", xaxis: K.axis({}), yaxis: K.axis({ title: { text: "Calls for " + steps + " steps" }, rangemode: "tozero" }), margin: { r: 16, t: 30 } });
      var a = Math.pow(pp, steps) * 100, b = Math.pow(ck.s, steps) * 100, v = Math.pow(vote, steps) * 100;
      cap.textContent = "With each step right " + num(p, 1) + "% of the time, a plain chain of " + steps + " steps succeeds " + num(a, 1) + "% of the time. Adding a checker that catches " + c + "% of wrong steps, with " + r + " retr" + (r === 1 ? "y" : "ies") + ", lifts that to " + num(b, 1) + "% for " + num(ck.calls, 2) + " times the calls. A vote of three gives " + num(v, 1) + "% for 3 times the calls, if the three really fail independently." + (c < 100 && b < 99 ? " What is left is mostly the wrong steps the checker does not catch, so the checker's own accuracy is the thing to measure and improve." : "");
    }
    draw();

    var s3 = K.fig(root, "What an orchestrated system needs around it", "The arrangement is the easy part. These are what make one safe to run.");
    s3.appendChild(K.table(["Need", "What it means in practice"], [
      { cells: ["A trace of every run", "Each call, tool use, input and output is logged with one request id, so a wrong answer can be followed back to the step that caused it."] },
      { cells: ["Evaluation per step and end to end", "A fixed test set for the router, for each worker and for the whole task, rerun on every change. The retrieval evaluation on this site is the pattern."] },
      { cells: ["Least privilege", "Each agent gets only the tools and data its job needs. The agent that reads cannot write."] },
      { cells: ["Budgets", "A ceiling on steps, time and spend per request, enforced in code, with a defined answer when it is hit."] },
      { cells: ["A person at the right gate", "Automatic for reading and drafting. Approval for anything that sends, spends or changes a record."] }
    ], "decide"));
    s3.appendChild(h("p", { class: "fig-text muted" }, ["On Databricks these map to Agent Bricks, whose Multi-Agent Supervisor coordinates agents and tools, with MLflow tracing and ", h("a", { class: "link", href: "https://docs.databricks.com/generative-ai/agent-evaluation/index.html", target: "_blank", rel: "noopener", text: "mlflow.genai.evaluate()" }), " for the evaluation, and Unity Catalog for what each agent may touch (", h("a", { class: "link", href: "https://databricks.com/blog/introducing-agent-bricks", target: "_blank", rel: "noopener", text: "Databricks, Introducing Agent Bricks" }), "). The same needs apply on any platform."]));
    K.enhance(root);
  }

  window.Patterns = {
    mount: function (root) { K.loadScript(K.PLOTLY_URL).catch(function () {}).then(function () { if (root.isConnected) mount(root); }); },
    cleanup: function () { token++; if (board) { board.destroy(); board = null; } }
  };
})();
