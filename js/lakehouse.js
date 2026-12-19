/*
  The same pipeline on Databricks: a medallion pipeline with expectations.

  What is real here: a stream of synthetic orders is generated in the browser,
  some of them broken, and pushed through bronze, silver and gold tables under
  the expectation policy you choose. Row counts, violations and the gap between
  the dashboard and the truth are computed from that stream.

  What is not: nothing runs on Databricks. The code panel shows the declaration
  as it would be written for Lakeflow Spark Declarative Pipelines, following the
  Databricks documentation. It is shown, not executed.
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors, token = 0, stopBoard = null;
  var PINK = "#e24d8b", AQUA = "#00a888";
  var RULES = [{ id: "valid_price", sql: "price IS NOT NULL", label: "Price is present" }, { id: "positive_qty", sql: "qty > 0", label: "Quantity is positive" }, { id: "known_product", sql: "product_name IS NOT NULL", label: "Product is in the catalogue" }];
  var POLICY = {
    warn: { label: "Warn: keep the row, count it", deco: "@dp.expect_all(RULES)", note: "invalid rows are written and counted" },
    drop: { label: "Drop: remove the row, count it", deco: "@dp.expect_all_or_drop(RULES)", note: "invalid rows are removed before the write" },
    fail: { label: "Fail: stop the update", deco: "@dp.expect_all_or_fail(RULES)", note: "one invalid row stops the update and nothing downstream changes" }
  };
  var DOCS = { expect: "https://learn.microsoft.com/azure/databricks/ldp/expectations", python: "https://docs.databricks.com/aws/en/dlt/python-ref", best: "https://docs.databricks.com/aws/en/ldp/best-practices" };
  function rng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function code(policy) {
    return "from pyspark import pipelines as dp\nfrom pyspark.sql import functions as F\n\n" +
      "# Bronze: Auto Loader picks up each new file once and appends it as it is\n@dp.table(comment=\"Raw orders, exactly as they landed\")\ndef orders_bronze():\n    return (spark.readStream.format(\"cloudFiles\")\n            .option(\"cloudFiles.format\", \"json\")\n            .load(\"/Volumes/sales/landing/orders\"))\n\n" +
      "RULES = {\n" + RULES.map(function (r) { return "    \"" + r.id + "\": \"" + r.sql + "\","; }).join("\n") + "\n}\n\n" +
      "# Silver: one clean row per order. The decorator is the policy you chose.\n@dp.table(comment=\"Clean orders\")\n" + POLICY[policy].deco + "        # " + POLICY[policy].note + "\ndef orders_silver():\n    products = spark.read.table(\"sales.ref.products\")\n    return (spark.readStream.table(\"orders_bronze\")\n            .join(products, \"sku\", \"left\")\n            .withColumn(\"revenue\", F.col(\"qty\") * F.col(\"price\")))\n\n" +
      "# Gold: the table the dashboard reads, kept up to date by the pipeline\n@dp.materialized_view(comment=\"Revenue by day and country\")\ndef revenue_daily():\n    return (spark.read.table(\"orders_silver\")\n            .groupBy(\"order_date\", \"country\")\n            .agg(F.sum(\"revenue\").alias(\"revenue\"), F.count(\"*\").alias(\"orders\")))";
  }

  function mount(root, previous) {
    previous = previous || {};
    var mine = ++token, policy = previous.policy || "drop", bad = previous.bad == null ? 8 : previous.bad, playing = previous.paused == null ? !window.matchMedia("(prefers-reduced-motion: reduce)").matches : !previous.paused, busy = false, pending = false, r = rng(20261218);
    var S = { n: 0, landed: 0, bronze: 0, silver: 0, backlog: [], truth: 0, gold: 0, viol: [0, 0, 0], dropped: 0, kept_bad: 0, failed: false, xs: [], truthS: [], goldS: [] };
    root.appendChild(h("p", { class: "chart-help", text: "A simulation in your browser of what each expectation policy does to the same stream. The code is the declaration as it would be written for Databricks. It is shown here, not run: this site has no workspace behind it." }));
    var go = h("button", { class: "mini-btn", type: "button", text: playing ? "Pause stream" : "Play stream" }), restart = h("button", { class: "mini-btn ghost", type: "button", text: "Restart the update" });
    var replay = h("button", { class: "mini-btn ghost", type: "button", text: "Replay stream" });
    var playback = h("span", { class: "orch-playback-state", role: "status", "aria-live": "polite" });
    restart.disabled = true;
    var segP = K.seg("When a row breaks a rule", Object.keys(POLICY).map(function (k) { return { id: k, label: POLICY[k].label }; }), policy, function (p) { policy = p; pre.textContent = code(policy); });
    var sl = UI.slider("lh-bad", "Broken rows arriving", 0, 30, 1, bad, function (v) { return v + "%"; });
    sl.input.addEventListener("input", function () { bad = +sl.input.value; sl.set(bad); });
    root.appendChild(h("div", { class: "filter fan-controls" }, [go, replay, restart, segP, sl.wrap, playback]));
    var holder = h("div"); root.appendChild(holder);
    var B = window.Orchestra.board(holder, {
      paused: !playing, onPlaybackChange: function(s){ playing=!s.paused; go.textContent=playing?"Pause stream":"Play stream"; playback.textContent=s.paused?"Paused · replay keeps the stream paused":s.playing?"Playing · local stream simulation":"Paused while diagram is offscreen or tab is hidden"; },
      height: 400, logTitle: "Pipeline event log, newest first",
      agents: [
        { id: "jobs", label: "Lakeflow Jobs", role: "triggers each update", x: 63, y: 12, idle: "scheduled" },
        { id: "land", label: "Cloud storage", role: "order files arrive", x: 12, y: 50, idle: "waiting" },
        { id: "bronze", label: "Bronze", role: "streaming table, raw", x: 37, y: 50, idle: "0 rows" },
        { id: "silver", label: "Silver", role: "table with expectations", x: 63, y: 50, hub: true, idle: "0 rows" },
        { id: "gold", label: "Gold", role: "materialized view", x: 88, y: 50, idle: "empty" },
        { id: "serve", label: "Dashboards, models", role: "read gold only", x: 88, y: 87, idle: "no data yet" },
        { id: "log", label: "Event log", role: "quality metrics", x: 63, y: 87, idle: "no violations" },
        { id: "uc", label: "Unity Catalog", role: "permissions, lineage", x: 25, y: 87, idle: "governs every table" }
      ],
      links: [["jobs", "silver"], ["land", "bronze"], ["bronze", "silver"], ["silver", "gold"], ["gold", "serve"], ["silver", "log"], ["uc", "bronze"]]
    });
    stopBoard = function () { B.destroy(); };
    var tiles = h("div", { class: "stats" }); root.appendChild(tiles);
    var g = h("div", { class: "plot-grid" }); root.appendChild(g);
    function cell(title, hgt) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); g.appendChild(c); return b; }
    var bRev = cell("What the dashboard says against the truth", 300), bViol = cell("Rows that broke each rule", 300), cap = h("p", { class: "fig-text", "aria-live": "polite" });
    root.appendChild(cap);
    var pre = h("pre", { class: "code" }); pre.textContent = code(policy);
    root.appendChild(h("div", { class: "viz pipe-code" }, [h("h3", { class: "plot-title", text: "The declaration: three tables and one set of rules" }), pre]));
    root.appendChild(h("h3", { class: "lead-sub", text: "How, and where each piece runs" }));
    root.appendChild(K.table(["Piece", "What it does", "Where it lives"], [
      { cells: ["Auto Loader", "Finds new files in cloud storage and reads each one exactly once, tracking progress in a checkpoint.", "The source of the bronze table"] },
      { cells: ["Streaming table", "Processes only the rows that are new since the last update. Used for bronze and silver, where data only arrives.", "Bronze and silver"] },
      { cells: ["Expectations", "Rules declared on a table. Each can warn, drop the row or fail the update, and every violation is counted.", "On the silver table, metrics in the event log"] },
      { cells: ["Materialized view", "A query result the pipeline keeps up to date. Used for the aggregates people read.", "Gold"] },
      { cells: ["AUTO CDC", "Applies inserts, updates and deletes from a change feed in the right order, in place of a hand-written MERGE.", "Silver, when the source sends changes"] },
      { cells: ["Unity Catalog", "One place for permissions and lineage, so every gold number can be traced to its source files.", "Across every table"] },
      { cells: ["Lakeflow Jobs", "Schedules the update and whatever depends on it, such as model retraining.", "Orchestration"] }
    ], "decide"));
    root.appendChild(h("p", { class: "fig-text muted" }, ["Names and syntax follow the Databricks documentation for Lakeflow Spark Declarative Pipelines: ", h("a", { class: "link", href: DOCS.expect, target: "_blank", rel: "noopener", text: "expectations" }), ", the ", h("a", { class: "link", href: DOCS.python, target: "_blank", rel: "noopener", text: "Python reference" }), " and ", h("a", { class: "link", href: DOCS.best, target: "_blank", rel: "noopener", text: "best practices" }), ". The same declarative API is in open-source Apache Spark from version 4.1, without expectations."]));

    function batch() {
      var rows = [], n = 200;
      for (var i = 0; i < n; i++) {
        var row = { qty: 1 + Math.floor(r() * 5), price: Math.round((5 + r() * 55) * 100) / 100, known: true, valid: true };
        if (r() * 100 < bad) { var f = r(); row.valid = false; if (f < 0.4) row.price = null; else if (f < 0.7) row.qty = -row.qty; else row.known = false; }
        rows.push(row);
      }
      return rows;
    }
    function check(row) { return [row.price !== null, row.qty > 0, row.known]; }
    function paint() {
      var err = S.truth ? (S.gold - S.truth) / S.truth * 100 : 0;
      tiles.textContent = "";
      [K.stat("Landed in storage", num(S.landed), "order rows"), K.stat("Bronze", num(S.bronze), "rows, as they arrived"), K.stat("Silver", num(S.silver), S.dropped ? num(S.dropped) + " dropped" : S.kept_bad ? num(S.kept_bad) + " invalid rows kept" : "clean rows"),
        K.stat("Dashboard error", (err > 0 ? "+" : "") + num(err, 1) + "%", S.failed ? "stale: the update has stopped" : "gold revenue against true revenue"), K.stat("Update", S.failed ? "Failed" : S.n ? "Healthy" : "Not started", S.failed ? num(S.backlog.length) + " batches waiting" : "batch " + S.n)].forEach(function (t) { tiles.appendChild(t); });
      K.plot(bRev, [{ x: S.xs, y: S.truthS, mode: "lines", name: "True revenue from valid orders", line: { color: C.HAZE, width: 2, dash: "dot" }, hovertemplate: "batch %{x}: %{y:,.0f}<extra>Truth</extra>" },
        { x: S.xs, y: S.goldS, mode: "lines", name: "What the gold table says", line: { color: C.GOLD_HI, width: 3 }, hovertemplate: "batch %{x}: %{y:,.0f}<extra>Gold table</extra>" }],
        { uirevision: "r", xaxis: K.axis({ title: { text: "Batch" }, rangemode: "tozero" }), yaxis: K.axis({ title: { text: "Cumulative revenue" }, tickformat: ",.0f", rangemode: "tozero" }), margin: { r: 16 } });
      K.plot(bViol, [{ type: "bar", x: RULES.map(function (q) { return q.label; }), y: S.viol, marker: { color: [PINK, C.GOLD, AQUA] }, text: S.viol.map(function (v) { return num(v); }), textposition: "outside", textfont: { color: "#e4e8ff" }, cliponaxis: false, hovertemplate: "%{x}: %{y} rows<extra></extra>" }],
        { showlegend: false, uirevision: "v", xaxis: K.axis({}), yaxis: K.axis({ title: { text: "Rows, counted by the event log" }, rangemode: "tozero" }), margin: { r: 16, t: 30 } });
      cap.textContent = !S.n ? "The stream plays while its diagram is visible. Change the share of broken rows and the policy while it runs." :
        S.failed ? "The update failed on the first invalid row, as the fail policy says it should. Silver and gold are exactly as they were, so the dashboard is correct but getting older: it is now " + num(-err, 1) + "% behind. Restarting with the same policy and the same data fails again. Fix the source, or choose a different policy, then restart." :
        Math.abs(err) < 0.005 ? "The dashboard matches the truth. " + (S.dropped ? num(S.dropped) + " invalid rows were dropped at silver and counted in the event log, where someone can see the rate and chase the source." : "No invalid rows have arrived yet.") :
        "The dashboard is " + (err > 0 ? "over" : "under") + "stating revenue by " + num(Math.abs(err), 1) + "%. " + num(S.kept_bad) + " invalid rows were kept: missing prices add nothing, negative quantities subtract, and orders for unknown products are counted. The event log has the counts, but nothing stopped the numbers reaching the people who read them.";
    }
    function apply(rows, quiet) {
      var pass = 0, fail = 0, v = [0, 0, 0], rev = 0;
      rows.forEach(function (row) { var c = check(row), ok = c[0] && c[1] && c[2]; if (ok) pass++; else { fail++; c.forEach(function (x, i) { if (!x) v[i]++; }); }
        if (ok || policy === "warn") rev += (row.price === null ? 0 : row.qty * row.price); });
      if (!rows.inBronze) { S.bronze += rows.length; rows.inBronze = true; }
      if (policy === "fail" && fail) return { failed: true, fail: fail, v: v };
      S.silver += policy === "drop" ? pass : rows.length; S.gold += rev;
      if (policy === "drop") S.dropped += fail; else S.kept_bad += fail;
      v.forEach(function (x, i) { S.viol[i] += x; });
      return { pass: pass, fail: fail };
    }
    function step() {
      var rows = batch(), stamp = "batch " + (S.n + 1), quiet = false;
      S.n++; S.landed += rows.length; rows.forEach(function (row) { if (row.valid) S.truth += row.qty * row.price; });
      S.backlog.push(rows);
      var p = B.send("land", "bronze", rows.length + " new rows landed", "info", stamp, quiet);
      if (S.failed) return p.then(function () { B.status("land", num(S.backlog.length) + " batches waiting", "wait"); record(); });
      return p.then(function () { return process(stamp); });
    }
    function process(stamp) {
      var p = Promise.resolve();
      while (S.backlog.length) {
        var rows = S.backlog[0], res = apply(rows);
        if (res.failed) {
          S.failed = true; restart.disabled = false;
          (function (res) { p = p.then(function () { return B.send("bronze", "silver", res.fail + " rows break a rule", "alert", stamp); }).then(function () { return B.send("silver", "jobs", "update failed: " + RULES[res.v.indexOf(Math.max.apply(null, res.v))].id, "alert", stamp); }).then(function () { B.status("gold", "unchanged", "wait"); B.status("serve", "reading old data", "wait"); }); })(res);
          break;
        }
        S.backlog.shift();
        // a backlog is cleared quickly: only its last batch is animated
        (function (res, n, quiet, wrote) { p = p.then(function () { return B.send("bronze", "silver", n + " rows read", "info", stamp, quiet); })
          .then(function () { B.status("bronze", num(S.bronze) + " rows", null); return res.fail ? B.send("silver", "log", res.fail + " violations, " + (wrote < n ? "dropped" : "kept"), wrote < n ? "info" : "alert", stamp, quiet) : null; })
          .then(function () { return B.send("silver", "gold", wrote + " rows written", "info", stamp, quiet); })
          .then(function () { B.status("silver", num(S.silver) + " rows", null); return B.send("gold", "serve", "revenue refreshed", "info", stamp, quiet); })
          .then(function () { B.status("gold", "up to date", null); B.status("serve", "reading fresh data", null); B.status("land", "waiting", null); B.status("log", num(S.viol[0] + S.viol[1] + S.viol[2]) + " violations", null); }); })(res, rows.length, S.backlog.length > 0, policy === "drop" ? res.pass : rows.length);
      }
      return p.then(record);
    }
    function record() { if(mine!==token || !root.isConnected)return; S.xs.push(S.n); S.truthS.push(Math.round(S.truth)); S.goldS.push(Math.round(S.gold)); paint(); }
    async function loop() {
      while (mine === token && root.isConnected) {
        if (!await B.wait(700) || mine !== token || !root.isConnected) return;
        busy = true;
        if (pending && S.failed) await doRestart(); else await step();
        busy = false;
        if (mine !== token || !root.isConnected) return;
        if (S.n >= 18 && !S.failed) { if(await B.wait(3500) && mine===token) replayStream(); return; }
      }
    }
    function replayStream() {
      if(mine!==token || !root.isConnected)return;
      B.destroy(); token++; root.textContent="";
      mount(root, { policy: policy, bad: bad, paused: !playing });
    }
    function doRestart() {
      pending = false; busy = true; S.failed = false; restart.disabled = true;
      return B.send("jobs", "silver", "update restarted from the checkpoint", "human", "restart").then(function () { return process("restart"); }).then(function () { busy = false; if (S.failed) restart.disabled = false; });
    }
    go.addEventListener("click", function () { playing = !playing; B.setPaused(!playing); });
    replay.addEventListener("click", replayStream);
    restart.addEventListener("click", function () { if(S.failed) { pending=true; restart.disabled=true; } });
    loop();
    paint();
    K.enhance(root);
  }

  window.Lakehouse = {
    mount: function (root) { K.loadScript(K.PLOTLY_URL).then(function () { if (root.isConnected) mount(root); }).catch(function () { root.appendChild(h("p", { class: "muted", text: "The charts could not load." })); }); },
    cleanup: function () { token++; if (stopBoard) { stopBoard(); stopBoard = null; } }
  };
})();
