/*
  Big data pipelines: a nightly batch you can run.

  The board shows where each step lives. The numbers are real: a few thousand
  synthetic order events, with the faults real feeds have (duplicates, missing
  values, late arrivals, unknown products), are generated and then processed in
  the browser by the same steps a Spark job would run. Row counts, rejected rows
  and the reconciliation check come from that run, not from a script.
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors;
  var COUNTRIES = ["UK", "US", "DE", "JP", "IN", "FR"];
  var STAGES = [
    { id: "ingest", label: "Ingest", where: "Landing zone in object storage. Files and event streams arrive as they are.", how: "Append only. Nothing is cleaned or dropped here, so any later step can be replayed from the raw copy.",
      code: "// Scala, Spark Structured Streaming: land events exactly as they arrive\nval raw = spark.readStream\n  .format(\"kafka\").option(\"subscribe\", \"orders\")\n  .load()\n  .select($\"value\".cast(\"string\").as(\"payload\"), $\"timestamp\".as(\"ingested_at\"))\n\nraw.writeStream\n  .format(\"delta\").option(\"checkpointLocation\", \"/chk/orders_bronze\")\n  .toTable(\"bronze.orders\")          // append only, never updated" },
    { id: "validate", label: "Validate", where: "A Spark job with declared expectations, run before anything is trusted.", how: "Schema first, then row rules. Bad rows go to a quarantine table with the reason. A broken schema stops the run.",
      code: "// expectations, declared once and enforced on every run\nval checks = Seq(\n  (\"price_present\",  col(\"price\").isNotNull),\n  (\"quantity_positive\", col(\"qty\") > 0),\n  (\"known_product\",  col(\"sku\").isin(products: _*)))\n\nval tagged = checks.foldLeft(parsed) { case (df, (name, rule)) =>\n  df.withColumn(name, rule) }\n\ntagged.filter(checks.map(c => !col(c._1)).reduce(_ || _))\n  .write.mode(\"append\").saveAsTable(\"quarantine.orders\")   // kept, with the reason" },
    { id: "silver", label: "Clean and merge", where: "Clean tables, partitioned by event date.", how: "One row per order. Late events are merged into the day they belong to, so re-running the job never double counts.",
      code: "-- SQL: an idempotent upsert. Running it twice gives the same table.\nMERGE INTO silver.orders AS t\nUSING (\n  SELECT * FROM (\n    SELECT *, ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY ingested_at DESC) AS rn\n    FROM validated_orders)\n  WHERE rn = 1                      -- keep the latest copy of each order\n) AS s\nON t.order_id = s.order_id AND t.event_date = s.event_date\nWHEN MATCHED THEN UPDATE SET *\nWHEN NOT MATCHED THEN INSERT *" },
    { id: "gold", label: "Aggregate", where: "Business tables: one row per day and country.", how: "Small, documented, and reconciled against the clean layer before release.",
      code: "-- SQL: the table the dashboard reads\nCREATE OR REPLACE TABLE gold.revenue_daily AS\nSELECT event_date, country,\n       COUNT(*)            AS orders,\n       SUM(qty * price)    AS revenue\nFROM silver.orders\nGROUP BY event_date, country;\n\n-- reconciliation: totals must match the layer below, to the penny\nSELECT ABS((SELECT SUM(revenue) FROM gold.revenue_daily)\n         - (SELECT SUM(qty * price) FROM silver.orders)) < 0.01 AS reconciled" },
    { id: "serve", label: "Serve", where: "Dashboards, model features and extracts read from here.", how: "Consumers see a table only after its checks pass. Freshness is published with it.",
      code: "# the schedule: each step runs only if the one before it passed\nwith DAG(\"orders_nightly\", schedule=\"0 2 * * *\", catchup=True) as dag:\n    ingest >> validate >> merge >> aggregate >> reconcile >> publish\n    validate >> alert_on_failure\n\n# catchup=True means a missed night is back-filled for its own date,\n# and because every step is idempotent, back-filling is safe." }
  ];

  function generate(seed, messy, broken) {
    var a = seed, rnd = function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    var products = []; for (var i = 0; i < 40; i++) products.push("SKU-" + (100 + i));
    var rows = [], n = 6000;
    for (i = 0; i < n; i++) {
      var late = messy && rnd() < 0.03;
      var r = { order_id: "O" + (100000 + i), day: late ? -(1 + Math.floor(rnd() * 3)) : 0, sku: products[Math.floor(rnd() * 40)], qty: 1 + Math.floor(rnd() * 5), price: Math.round((5 + rnd() * 195) * 100) / 100, country: COUNTRIES[Math.floor(Math.pow(rnd(), 1.6) * 6)], seq: i };
      if (messy && rnd() < 0.02) r.price = null;
      if (messy && rnd() < 0.015) r.qty = -r.qty;
      if (messy && rnd() < 0.01) r.sku = "SKU-999";
      rows.push(r);
      if (messy && rnd() < 0.04) { var d = {}; for (var k in r) d[k] = r[k]; d.seq = i + 0.5; rows.push(d); }
    }
    if (broken) rows.forEach(function (x) { x.unit_price = x.price; delete x.price; });
    return { rows: rows, products: products };
  }

  function run(data) {
    var res = [], t0 = performance.now(), rows = data.rows, known = {};
    data.products.forEach(function (p) { known[p] = 1; });
    function lap() { var t = performance.now(), d = t - t0; t0 = t; return d; }
    res.push({ id: "ingest", inn: rows.length, out: rows.length, note: "landed unchanged", ok: true, ms: lap() });
    var need = ["order_id", "day", "sku", "qty", "price", "country"], missing = need.filter(function (c) { return !(c in rows[0]); });
    if (missing.length) { res.push({ id: "validate", inn: rows.length, out: 0, note: "schema check failed: column \u201c" + missing.join(", ") + "\u201d is missing", ok: false, ms: lap() }); return { stages: res, halted: true }; }
    var bad = { price: 0, qty: 0, sku: 0 }, good = [];
    rows.forEach(function (r) { if (r.price == null) bad.price++; else if (r.qty <= 0) bad.qty++; else if (!known[r.sku]) bad.sku++; else good.push(r); });
    var nbad = bad.price + bad.qty + bad.sku;
    res.push({ id: "validate", inn: rows.length, out: good.length, note: nbad ? nbad + " quarantined: " + bad.price + " no price, " + bad.qty + " bad quantity, " + bad.sku + " unknown product" : "all rows passed", ok: true, ms: lap(), bad: nbad });
    var latest = {}; good.forEach(function (r) { if (!latest[r.order_id] || latest[r.order_id].seq < r.seq) latest[r.order_id] = r; });
    var silver = Object.keys(latest).map(function (k) { return latest[k]; }), lateN = silver.filter(function (r) { return r.day < 0; }).length;
    res.push({ id: "silver", inn: good.length, out: silver.length, note: (good.length - silver.length) + " duplicates removed, " + lateN + " late events merged into earlier days", ok: true, ms: lap(), late: lateN });
    var gold = {}, total = 0; silver.forEach(function (r) { var key = r.day + "|" + r.country; gold[key] = (gold[key] || 0) + r.qty * r.price; total += r.qty * r.price; });
    var gsum = Object.keys(gold).reduce(function (s, k) { return s + gold[k]; }, 0), ok = Math.abs(gsum - total) < 0.01;
    res.push({ id: "gold", inn: silver.length, out: Object.keys(gold).length, note: "reconciled with the clean layer: " + (ok ? "totals match" : "MISMATCH"), ok: ok, ms: lap() });
    var by = {}; COUNTRIES.forEach(function (c) { by[c] = 0; }); Object.keys(gold).forEach(function (k) { by[k.split("|")[1]] += gold[k]; });
    res.push({ id: "serve", inn: Object.keys(gold).length, out: Object.keys(gold).length, note: "published, freshness stamped", ok: true, ms: lap() });
    return { stages: res, halted: false, by: by, total: total };
  }

  function build(root) {
    var messy = true, broken = false, busy = false, picked = "validate", runs = 0, cycle = 0, alive = true;
    var paused = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var go = h("button", { class: "mini-btn", type: "button", text: paused ? "Play batch" : "Pause batch" });
    var replay = h("button", { class: "mini-btn ghost", type: "button", text: "Replay batch" });
    var playback = h("span", { class: "orch-playback-state", role: "status", "aria-live": "polite" });
    var cb1 = h("input", { type: "checkbox", id: "pp-messy" }), cb2 = h("input", { type: "checkbox", id: "pp-break" });
    cb1.checked = true;
    cb1.addEventListener("change", function () { messy = cb1.checked; }); cb2.addEventListener("change", function () { broken = cb2.checked; });
    root.appendChild(h("div", { class: "rag-row pipe-controls" }, [go, replay, playback,
      h("label", { class: "check", for: "pp-messy" }, [cb1, h("span", { text: "Real-world faults: duplicates, missing values, late events" })]),
      h("label", { class: "check", for: "pp-break" }, [cb2, h("span", { text: "Break the schema upstream (a column is renamed)" })])]));
    var holder = h("div"); root.appendChild(holder);
    var B = window.Orchestra.board(holder, {
      paused: paused, onPlaybackChange: function(s){ paused=s.paused; go.textContent=paused?"Play batch":"Pause batch"; playback.textContent=paused?"Paused · replay respects this pause":s.playing?"Playing · repeats the selected batch scenario":"Paused while diagram is offscreen or tab is hidden"; },
      height: 400, logTitle: "Run log, newest first",
      agents: [
        { id: "sched", label: "Scheduler", role: "runs steps in order, 02:00", x: 50, y: 9, hub: true, idle: "waiting for 02:00" },
        { id: "src", label: "Sources", role: "order events, product file", x: 8, y: 46 },
        { id: "ingest", label: "Raw layer", role: "ingest, append only", x: 26, y: 46 },
        { id: "validate", label: "Validate", role: "schema and row checks", x: 44, y: 46 },
        { id: "silver", label: "Clean layer", role: "dedupe, merge late data", x: 62, y: 46 },
        { id: "gold", label: "Business layer", role: "aggregate, reconcile", x: 80, y: 46 },
        { id: "serve", label: "Consumers", role: "dashboards, models", x: 94, y: 80 },
        { id: "quar", label: "Quarantine", role: "bad rows, with reasons", x: 44, y: 86, idle: "empty" },
        { id: "oncall", label: "On call", role: "a person, paged on failure", x: 18, y: 86, human: true, idle: "not paged" }
      ],
      links: [["src", "ingest"], ["ingest", "validate"], ["validate", "silver"], ["silver", "gold"], ["gold", "serve"], ["validate", "quar"], ["sched", "ingest"], ["sched", "validate"], ["sched", "silver"], ["sched", "gold"], ["validate", "oncall"]]
    });
    var tableSlot = h("div"); root.appendChild(tableSlot);
    var g = h("div", { class: "plot-grid" }); root.appendChild(g);
    var codeBox = h("div", { class: "viz pipe-code" }), chartCell = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: "What the consumers see: revenue by country" })]), chart = h("div", { class: "plot" });
    chart.style.height = K.scaled(300) + "px"; chartCell.appendChild(chart); g.appendChild(codeBox); g.appendChild(chartCell);
    var note = h("p", { class: "fig-text", text: "The batch plays while its diagram is visible. Change the faults, then Replay batch to follow the selected case." }); root.appendChild(note);
    root.appendChild(h("p", { class: "fig-text muted", text: "The stack I ran this on: Spark jobs written in Scala, scheduled by Chronos on a Mesos cluster and released through Jenkins. The same five layers map directly onto a current lakehouse stack, with Airflow or a managed scheduler in Chronos's place." }));

    function showCode() {
      var st = STAGES.filter(function (s) { return s.id === picked; })[0];
      codeBox.textContent = "";
      codeBox.appendChild(h("h3", { class: "plot-title", text: st.label + ": how, and where it runs" }));
      codeBox.appendChild(h("p", { class: "plot-cap", text: st.where + " " + st.how }));
      codeBox.appendChild(h("pre", {}, [h("code", { text: st.code })]));
    }
    function table(result) {
      tableSlot.textContent = "";
      var rows = STAGES.map(function (st) {
        var r = result && result.stages.filter(function (x) { return x.id === st.id; })[0];
        var b = h("button", { class: "row-btn", type: "button", text: st.label, "aria-pressed": String(st.id === picked) });
        b.addEventListener("click", function () { picked = st.id; showCode(); table(result); });
        var tr = h("tr", st.id === picked ? { class: "hot" } : {}, [h("th", { scope: "row" }, [b]), h("td", { text: st.where }),
          h("td", { text: r ? num(r.inn) : "" }), h("td", { text: r ? num(r.out) : "" }), h("td", { text: r ? r.note : (result && result.halted ? "not run" : "") }), h("td", { text: r ? (r.ms < 1 ? "<1" : num(r.ms, 0)) + " ms" : "" })]);
        return tr;
      });
      tableSlot.appendChild(h("div", { class: "table-wrap" }, [h("table", { class: "data decide pipe-table" }, [
        h("thead", {}, [h("tr", {}, ["Step", "Where it runs", "Rows in", "Rows out", "Result of this run", "Time"].map(function (x) { return h("th", { scope: "col", text: x }); }))]), h("tbody", {}, rows)])]));
    }
    function draw(result) {
      if (!window.Plotly || !result || result.halted) return;
      var cs = COUNTRIES.slice().sort(function (a, b) { return result.by[b] - result.by[a]; });
      K.plot(chart, [{ type: "bar", x: cs, y: cs.map(function (c) { return result.by[c]; }), marker: { color: C.GOLD }, width: 0.6, hovertemplate: "%{x}: %{y:,.0f}<extra></extra>" }],
        { hovermode: "closest", showlegend: false, yaxis: K.axis({ title: { text: "Revenue" } }), margin: { t: 12 } });
    }
    function valid(n) { return alive && root.isConnected && cycle === n; }
    async function start() {
      var n = ++cycle; B.cancel(); B.clear(); busy = true;
      async function message() { if (!valid(n) || !await B.send.apply(B, arguments) || !valid(n)) throw new Error("cancelled"); }
      async function delay(ms) { if (!valid(n) || !await B.wait(ms) || !valid(n)) throw new Error("cancelled"); }
      async function next() { busy = false; if (await B.wait(3600) && valid(n)) start(); }
      try {
        await delay(500); runs++;
      var data = generate(1000 + runs, messy, broken), result = run(data), S = {};
      result.stages.forEach(function (x) { S[x.id] = x; });
      await message("sched", "ingest", "02:00. Start the nightly run.");
      await message("src", "ingest", num(S.ingest.inn) + " events landed, unchanged.");
      await message("sched", "validate", "Check the schema, then every row.");
      await message("ingest", "validate", num(S.validate.inn) + " rows to check.");
      if (result.halted) {
        B.status("validate", S.validate.note, "alert");
        await message("validate", "oncall", "Run stopped. " + S.validate.note + ".", "alert");
        await message("validate", "sched", "Failed. Later steps skipped.", "alert");
        B.status("serve", "still showing yesterday's data, marked stale", null);
        note.textContent = "The upstream team renamed a column. The schema check caught it before a single bad row reached a dashboard: the run stopped, a person was paged, and consumers keep yesterday's table, marked as stale. A wrong number published quietly is far more expensive than a late one.";
        table(result); await next(); return;
      }
      if (S.validate.bad) await message("validate", "quar", S.validate.note + ".", "alert");
      await message("validate", "silver", num(S.validate.out) + " valid rows.");
      await message("sched", "silver", "Merge into the clean tables.");
      B.status("silver", S.silver.note, "busy"); await delay(700);
      await message("silver", "gold", num(S.silver.out) + " orders, one row each.");
      await message("sched", "gold", "Aggregate, then reconcile.");
      B.status("gold", S.gold.note, null); await delay(600);
      await message("gold", "serve", "Published: " + num(S.gold.out) + " rows by day and country.");
      B.status("sched", "run complete", null);
      table(result); draw(result);
      var dropped = S.ingest.inn - S.silver.out;
      note.textContent = num(S.ingest.inn) + " events came in and " + num(S.silver.out) + " orders went out. The " + num(dropped) + " that did not make it are all accounted for: " + (S.validate.bad || 0) + " sit in quarantine with a reason, and " +
        (S.validate.out - S.silver.out) + " were duplicates. " + (S.silver.late || 0) + " late events were merged into the days they belong to. Revenue in the business table matches the clean layer exactly. Run it again and the answer is the same, which is the property that makes back-fills safe.";
      await next();

      } catch (error) { if (valid(n) && error.message !== "cancelled") { paused = true; B.setPaused(true); note.textContent = "The local simulation could not complete. Replay to try again; no external action ran."; } }
    }
    go.addEventListener("click", function () { paused = !paused; B.setPaused(paused); });
    replay.addEventListener("click", start);
    table(null); showCode();
    Pipes.stop = function () { alive = false; cycle++; B.destroy(); window.Lakehouse.cleanup(); };
    start();
    var sL = K.fig(root, "The same pipeline on Databricks", "The batch above is written the classic way: Spark jobs, a scheduler and hand-written checks. On Databricks the same layers are declared, and the platform works out the order, the incremental processing and the retries. The interesting decision that remains is what to do when a row breaks a rule. The stream plays while its diagram is visible; try all three answers.");
    var slot = h("div", { class: "lab lake" }); sL.appendChild(slot);
    window.Lakehouse.mount(slot);
  }

  var Pipes = window.Pipes = {
    mount: function (root) { K.loadScript(K.PLOTLY_URL).catch(function () {}).then(function () { if (root.isConnected) { build(root); K.enhance(root); } }); },
    cleanup: function () { if (Pipes.stop) { Pipes.stop(); Pipes.stop = null; } }
  };
})();
