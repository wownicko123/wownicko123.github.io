/*
  RAG evaluation: the retrieval half, measured in your browser.

  A fixed set of questions, each labelled with the passage on this site that
  answers it, is run through four retrievers over the same index the search box
  uses. Nothing here is precomputed: the scores are worked out when the page
  opens, from the text of the site as it is now. If a labelled passage has been
  edited away, its question is dropped and the count says so.

  The questions were written by the site's author, who knows the corpus. Half
  of them deliberately avoid the wording of the passage they are about. Ten
  more have no answer on the site at all, to test whether the pipeline can tell.
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors;
  var PINK = "#e24d8b", AQUA = "#00a888", VIOLET = "#9887ef";
  var P = "project-";
  /* q: the question. t: "same" shares its wording with the passage, "para" is a paraphrase. r: pages. m: any of these marks the right passage. */
  var QUESTIONS = [
    { q: "Which model had the lowest test error?", t: "same", r: [P + "bakeoff"], m: ["arima had the lowest test error"] },
    { q: "How did Prophet score against the naive forecast?", t: "same", r: [P + "bakeoff"], m: ["prophet scored"] },
    { q: "What was the best neural network?", t: "same", r: [P + "bakeoff"], m: ["best neural network was"] },
    { q: "How many models beat the naive forecast by a significant margin?", t: "same", r: [P + "bakeoff"], m: ["beat the naive forecast by a margin"] },
    { q: "What error did shuffled 5-fold estimate for growth rates only?", t: "same", r: [P + "validation"], m: ["growth rates only: shuffled"] },
    { q: "What does the data steward do?", t: "same", r: ["leadership"], m: ["data steward. runs"] },
    { q: "What is an analytics engineer?", t: "same", r: ["leadership"], m: ["analytics engineer. sits"] },
    { q: "When should you use fine-tuning?", t: "same", r: ["ops"], m: ["fine-tuning. use it when"] },
    { q: "What does the FastAPI service do?", t: "same", r: [P + "deploy"], m: ["fastapi service"] },
    { q: "What is in the Docker image?", t: "same", r: [P + "deploy"], m: ["a docker image"] },
    { q: "What was Nick's role at Bertram Books?", t: "same", r: ["career"], m: ["bertram books"] },
    { q: "Which university awarded the MSc in Data Science?", t: "same", r: ["career"], m: ["msc data science"] },
    { q: "What schedules the Spark jobs?", t: "same", r: [P + "pipelines"], m: ["chronos"] },
    { q: "What is a vector autoregression used for?", t: "same", r: [P + "macro"], m: ["vector autoregression"] },
    { q: "How many images was the network trained on?", t: "same", r: [P + "vision"], m: ["54,000"] },
    { q: "What does the federated structure look like?", t: "same", r: ["leadership"], m: ["federated. a central group"] },
    { q: "What happens at the chunk stage?", t: "same", r: [P + "rag", "ops"], m: ["chunk. split"] },
    { q: "How is the mixed model fitted?", t: "same", r: [P + "mixed"], m: ["restricted maximum likelihood"] },
    { q: "What do attention weights show?", t: "same", r: [P + "attention"], m: ["attention weights show"] },
    { q: "When is retraining triggered?", t: "same", r: ["ops"], m: ["retrain. triggered"] },
    { q: "What does a machine learning engineer do?", t: "same", r: ["leadership"], m: ["machine learning engineer. builds"] },
    { q: "What does the watch stage log?", t: "same", r: [P + "deploy"], m: ["watch. log inputs"] },
    { q: "Which forecasting approach came out on top?", t: "para", r: [P + "bakeoff"], m: ["arima had the lowest test error"] },
    { q: "Who has the final say over what a set of data means?", t: "para", r: ["leadership"], m: ["data owner. a senior person"] },
    { q: "Why is it wrong to split a time series at random for testing?", t: "para", r: [P + "validation"], m: ["can't be shuffled", "used in one direction"] },
    { q: "Whose job is it to connect business leaders with the modelling team?", t: "para", r: ["leadership"], m: ["analytics translator. uses"] },
    { q: "How do we know the deployed model behaves like the one that was trained?", t: "para", r: [P + "deploy", "ops"], m: ["served model"] },
    { q: "Where did Nick work before joining Arm?", t: "para", r: ["career"], m: ["marsh mclennan"] },
    { q: "What happens to incoming records that are malformed?", t: "para", r: ["ops"], m: ["validate at the door"] },
    { q: "Are neural networks always the better choice for predicting an economic indicator?", t: "para", r: [P + "bakeoff"], m: ["deep learning gets the attention", "best neural network was"] },
    { q: "In what order should a new team bring in specialist skills?", t: "para", r: ["leadership"], m: ["add specialists when"] },
    { q: "Why is generating plausible futures difficult when there is little history?", t: "para", r: [P + "diffusion"], m: ["what makes this hard on one series"] },
    { q: "How do you stop people retrieving files they are not allowed to read?", t: "para", r: [P + "rag", "ops"], m: ["permissions"] },
    { q: "What grade did Nick get for his undergraduate degree?", t: "para", r: ["career", "about"], m: ["bsc"] },
    { q: "Were the results checked with different random starting points?", t: "para", r: [P + "bakeoff"], m: ["random seeds"] },
    { q: "Do the forecasts get worse in an economic downturn?", t: "para", r: [P + "bakeoff"], m: ["recess"] },
    { q: "Who looks after a reusable package of data for other teams?", t: "para", r: ["leadership"], m: ["data product manager. looks after"] },
    { q: "What is the simplest thing every new model has to outperform?", t: "para", r: ["leadership", "ops"], m: ["baseline. the simplest method", "beat the naive baseline"] },
    { q: "How does the trading desk idea relate to AI agents?", t: "para", r: [P + "ai-systems"], m: ["where it applies to markets"] },
    { q: "What do you do with data once it is no longer needed?", t: "para", r: ["ops"], m: ["retire. retention"] },
    { q: "How were the hyperparameters of the deep models chosen?", t: "para", r: [P + "tuning"], m: ["bayesian optimisation for the neural networks"] },
    { q: "Why give a spread of outcomes instead of one figure when planning?", t: "para", r: [P + "scenarios"], m: ["report a range"] },
    { q: "What is Nick's favourite football team?", t: "none" }, { q: "How do I reset my home router?", t: "none" }, { q: "What is the capital of Australia?", t: "none" },
    { q: "What salary does a data science manager earn?", t: "none" }, { q: "What is the recipe for sourdough bread?", t: "none" }, { q: "Who won the 2022 World Cup?", t: "none" },
    { q: "What is the share price today?", t: "none" }, { q: "How many people report to Nick?", t: "none" }, { q: "Which language is Kubernetes written in?", t: "none" }, { q: "What is the weather in Cambridge tomorrow?", t: "none" }
  ];
  var RETRIEVERS = [
    { id: "overlap", label: "Count of shared words", color: C.HAZE, dash: "dot" },
    { id: "tfidf", label: "TF-IDF cosine", color: PINK, dash: "dash" },
    { id: "bm25", label: "BM25, the search box above", color: C.GOLD_HI, dash: "solid" },
    { id: "hybrid", label: "Hybrid: BM25 fused with character trigrams", color: AQUA, dash: "solid" }
  ];

  function grams(text) { var s = " " + text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() + " ", m = {}; for (var i = 0; i + 3 <= s.length; i++) { var g = s.substr(i, 3); m[g] = (m[g] || 0) + 1; } return m; }

  function prepare(ix) {
    var N = ix.docs.length, gdf = {};
    ix.docs.forEach(function (d, i) {
      d.i = i; d.low = d.text.toLowerCase(); d.g = grams(d.title + " " + d.text);
      Object.keys(d.g).forEach(function (g) { gdf[g] = (gdf[g] || 0) + 1; });
      var n2 = 0; Object.keys(d.tf).forEach(function (t) { var w = d.tf[t] * Math.log(N / ix.df[t]); n2 += w * w; }); d.norm = Math.sqrt(n2) || 1;
    });
    ix.docs.forEach(function (d) { var n2 = 0; Object.keys(d.g).forEach(function (g) { var w = (1 + Math.log(d.g[g])) * Math.log(N / gdf[g]); d.g[g] = w; n2 += w * w; }); d.gn = Math.sqrt(n2) || 1; });
    return gdf;
  }
  function rankBy(ix, score) { return ix.docs.map(function (d) { return { doc: d, score: score(d) }; }).filter(function (r) { return r.score > 0; }).sort(function (a, b) { return b.score - a.score || a.doc.i - b.doc.i; }); }
  function run(ix, gdf, id, query) {
    var R = K.rag, q = R.tokens(query), N = ix.docs.length, uniq = q.filter(function (t, i) { return q.indexOf(t) === i; });
    if (id === "overlap") return rankBy(ix, function (d) { var s = 0; uniq.forEach(function (t) { if (d.tf[t]) s++; }); return s; });
    if (id === "tfidf") return rankBy(ix, function (d) { var s = 0; uniq.forEach(function (t) { if (d.tf[t]) { var idf = Math.log(N / ix.df[t]); s += d.tf[t] * idf * idf; } }); return s / d.norm; });
    var bm = R.search(ix, query, N).hits;
    if (id === "bm25") return bm;
    var qg = grams(query), tri = rankBy(ix, function (d) { var s = 0; Object.keys(qg).forEach(function (g) { if (d.g[g]) s += d.g[g] * (1 + Math.log(qg[g])) * Math.log(N / gdf[g]); }); return s / d.gn; });
    var fused = {};
    [bm, tri].forEach(function (list) { list.forEach(function (r, k) { fused[r.doc.i] = (fused[r.doc.i] || 0) + 1 / (60 + k + 1); }); });
    return Object.keys(fused).map(function (i) { return { doc: ix.docs[+i], score: fused[i] }; }).sort(function (a, b) { return b.score - a.score || a.doc.i - b.doc.i; });
  }

  function evaluate(ix) {
    var gdf = prepare(ix), R = K.rag, dropped = 0, rows = [];
    QUESTIONS.forEach(function (Q) {
      var rel = Q.t === "none" ? [] : ix.docs.filter(function (d) { return Q.r.indexOf(d.route) >= 0 && Q.m.some(function (m) { return d.low.indexOf(m) >= 0; }); });
      if (Q.t !== "none" && !rel.length) { dropped++; return; }
      var row = { q: Q.q, t: Q.t, rel: rel, rank: {}, top: {}, topScore: 0, shared: 0 };
      RETRIEVERS.forEach(function (rt) {
        var list = run(ix, gdf, rt.id, Q.q), at = 0;
        for (var k = 0; k < list.length; k++) if (rel.indexOf(list[k].doc) >= 0) { at = k + 1; break; }
        row.rank[rt.id] = at; row.top[rt.id] = list.slice(0, 3);
        if (rt.id === "bm25") row.topScore = list.length ? list[0].score : 0;
      });
      if (rel.length) { var qt = R.tokens(Q.q); row.shared = Math.max.apply(null, rel.map(function (d) { return qt.filter(function (t, i) { return qt.indexOf(t) === i && d.tf[t]; }).length; })); }
      rows.push(row);
    });
    return { rows: rows, dropped: dropped };
  }
  function metric(rows, id, k) { var a = rows.filter(function (r) { return r.t !== "none"; }); return a.filter(function (r) { return r.rank[id] && r.rank[id] <= k; }).length / a.length; }
  function mrr(rows, id) { var a = rows.filter(function (r) { return r.t !== "none"; }), s = 0; a.forEach(function (r) { if (r.rank[id] && r.rank[id] <= 10) s += 1 / r.rank[id]; }); return s / a.length; }

  function mount(parent, ix) {
    var root = h("div", { class: "lab rag-eval" }); parent.appendChild(root);
    K.loadScript(K.PLOTLY_URL).then(function () { if (root.isConnected) { build(root, ix); K.enhance(parent); } }).catch(function (e) { root.appendChild(h("p", { class: "muted", text: "The evaluation could not load its charts." })); if (window.console) console.error(e); });
  }
  function build(root, ix) {
    var E = evaluate(ix), rows = E.rows, ans = rows.filter(function (r) { return r.t !== "none"; }), none = rows.filter(function (r) { return r.t === "none"; }), same = ans.filter(function (r) { return r.t === "same"; }), para = ans.filter(function (r) { return r.t === "para"; });
    var view = "bm25", thr = 0;
    if (window.RetrievalWalkthrough) {
      var teachingRoot = h("section", { class: "retrieval-walkthrough" }); root.appendChild(teachingRoot);
      window.RetrievalWalkthrough.build(teachingRoot);
    }
    var s1 = K.fig(root, "Evaluating the retriever", "A search box that returns plausible passages proves nothing. This is the test behind it: " + ans.length + " questions, each labelled with the passage on this site that answers it, run through four retrievers when you opened the page. " + same.length + " questions share wording with their passage. " + para.length + " ask the same kind of thing in different words, the way people do." + (E.dropped ? " " + E.dropped + " labelled questions were dropped because their passage has been edited." : ""));
    s1.appendChild(h("div", { class: "stats" }, RETRIEVERS.map(function (rt) {
      return K.stat(rt.label, num(metric(rows, rt.id, 3) * 100, 0) + "%", "right passage in the top 3. First place " + num(metric(rows, rt.id, 1) * 100, 0) + "%, mean reciprocal rank " + num(mrr(rows, rt.id), 2));
    })));
    var g = h("div", { class: "plot-grid" }); s1.appendChild(g);
    function cell(title, hgt) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); g.appendChild(c); return b; }
    var bK = cell("How often the right passage is in the top k", 320), bT = cell("Top 3 hit rate: same wording against paraphrase", 320);
    var ks = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    K.plot(bK, RETRIEVERS.map(function (rt) { return { x: ks, y: ks.map(function (k) { return metric(rows, rt.id, k) * 100; }), mode: "lines+markers", name: rt.label, line: { color: rt.color, width: rt.id === "bm25" ? 3 : 2, dash: rt.dash }, marker: { size: 6 }, hovertemplate: "top %{x}: %{y:.0f}%<extra>" + rt.label + "</extra>" }; }),
      { xaxis: K.axis({ title: { text: "Passages handed to the language model (k)" }, dtick: 1 }), yaxis: K.axis({ title: { text: "Questions answered by one of them, %" }, range: [0, 104] }), margin: { r: 16 } });
    K.plot(bT, [{ rows: same, name: "Same wording", color: C.GOLD }, { rows: para, name: "Paraphrased", color: VIOLET }].map(function (grp) {
      return { type: "bar", x: RETRIEVERS.map(function (rt) { return rt.label.split(",")[0].split(":")[0]; }), y: RETRIEVERS.map(function (rt) { return metric(grp.rows, rt.id, 3) * 100; }), name: grp.name, marker: { color: grp.color }, hovertemplate: "%{x}: %{y:.0f}%<extra>" + grp.name + "</extra>" }; }),
      { barmode: "group", bargap: 0.3, yaxis: K.axis({ title: { text: "Right passage in the top 3, %" }, range: [0, 104] }), xaxis: K.axis({}), margin: { r: 16 } });

    // why it missed
    var missed = ans.filter(function (r) { return !(r.rank.bm25 && r.rank.bm25 <= 3); }), gap = missed.filter(function (r) { return r.shared === 0; }).length;
    var s2 = K.fig(root, "Every question, and where the right passage ranked", "Select a question to see what was retrieved for it. A dash means the right passage was not in the top ten.");
    var segV = K.seg("Show passages retrieved by", RETRIEVERS.map(function (rt) { return { id: rt.id, label: rt.label.split(",")[0].split(":")[0] }; }), view, function (v) { view = v; show(cur); });
    s2.appendChild(h("div", { class: "controls" }, [segV]));
    var tb = h("tbody"), cur = null, detail = h("div", { class: "rq-detail", "aria-live": "polite" });
    ans.forEach(function (r) {
      var tr = h("tr", { tabindex: "0" }, [h("th", { scope: "row", text: r.q }), h("td", { text: r.t === "same" ? "Same" : "Paraphrase" })].concat(RETRIEVERS.map(function (rt) {
        var k = r.rank[rt.id]; return h("td", { class: !k || k > 10 ? "rq-miss" : k <= 3 ? "rq-hit" : "rq-low", text: !k || k > 10 ? "\u2013" : String(k) }); })));
      function pick() { Array.prototype.forEach.call(tb.children, function (x) { x.classList.remove("hot"); }); tr.classList.add("hot"); show(r); }
      tr.addEventListener("click", pick); tr.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
      r.tr = tr; tb.appendChild(tr);
    });
    s2.appendChild(h("div", { class: "rq-split" }, [h("div", { class: "table-wrap rq-table" }, [h("table", { class: "data" }, [h("thead", {}, [h("tr", {}, ["Question", "Type", "Words", "TF-IDF", "BM25", "Hybrid"].map(function (x) { return h("th", { scope: "col", text: x }); }))]), tb])]), detail]));
    function show(r) {
      cur = r; detail.textContent = ""; if (!r) return;
      detail.appendChild(h("h3", { class: "plot-title", text: r.q }));
      var list = r.top[view]; if (!list.length) detail.appendChild(h("p", { class: "muted", text: "Nothing on the site shares a word with this question." }));
      list.forEach(function (hit, k) {
        var ok = r.rel.indexOf(hit.doc) >= 0;
        detail.appendChild(h("div", { class: "rq-hitrow" + (ok ? " ok" : "") }, [h("span", { class: "rq-k", text: (k + 1) + ". " + hit.doc.title + (ok ? ": the labelled passage" : "") }), h("p", { text: hit.doc.text.length > 260 ? hit.doc.text.slice(0, 260) + "\u2026" : hit.doc.text })]));
      });
      if (r.rel.length && !list.some(function (x) { return r.rel.indexOf(x.doc) >= 0; })) detail.appendChild(h("div", { class: "rq-hitrow want" }, [h("span", { class: "rq-k", text: "Should have been found: " + r.rel[0].title + (r.rank[view] ? ", ranked " + r.rank[view] : "") }), h("p", { text: r.rel[0].text.slice(0, 260) + (r.rel[0].text.length > 260 ? "\u2026" : "") }), h("p", { class: "muted", text: r.shared === 0 ? "It shares no word with the question, so no word-based retriever can find it." : "It shares " + r.shared + " word" + (r.shared > 1 ? "s" : "") + " with the question, but other passages scored higher." })]));
    }
    var first = missed[0] || ans[0]; first.tr.classList.add("hot"); show(first);

    // knowing when not to answer
    var top = Math.max.apply(null, rows.map(function (r) { return r.topScore; }));
    var s3 = K.fig(root, "Knowing when there is no answer", none.length + " more questions have no answer anywhere on this site. A pipeline should decline them instead of handing unrelated passages to a language model. The simplest guard is a floor on the top retrieval score. Move it and watch the trade.");
    var sl = UI.slider("rq-thr", "Decline when the best BM25 score is below", 0, Math.ceil(top), 0.25, thr, function (v) { return num(+v, 2); });
    sl.input.addEventListener("input", function () { thr = +sl.input.value; sl.set(thr); drawThr(); });
    s3.appendChild(h("div", { class: "controls" }, [sl.wrap]));
    var bA = K.box(s3, 300), capA = h("p", { class: "fig-text" }); s3.appendChild(capA); bA._noPin = true;
    function drawThr() {
      var kept = ans.filter(function (r) { return r.topScore >= thr; }).length, wrong = none.filter(function (r) { return r.topScore >= thr && r.topScore > 0; }).length;
      function tr(list, name, color, y) { return { x: list.map(function (r) { return r.topScore; }), y: list.map(function (r, i) { return y + ((i * 7) % 11 - 5) * 0.035; }), text: list.map(function (r) { return r.q; }), mode: "markers", name: name, marker: { color: color, size: 9, opacity: 0.85, line: { color: "#0a0e1d", width: 1 } }, hovertemplate: "%{text}<br>best score %{x:.2f}<extra>" + name + "</extra>" }; }
      K.plot(bA, [tr(ans, "Has an answer on the site", C.GOLD, 1), tr(none, "Has no answer on the site", PINK, 0)],
        { hovermode: "closest", uirevision: "a", xaxis: K.axis({ title: { text: "Score of the best passage found" }, range: [-0.4, Math.ceil(top) + 0.5] }), yaxis: K.axis({ tickvals: [0, 1], ticktext: ["No answer", "Has an answer"], range: [-0.6, 1.6] }), margin: { r: 16, l: 110 },
          shapes: [{ type: "line", x0: thr, x1: thr, yref: "paper", y0: 0, y1: 1, line: { color: "#e4e8ff", width: 1.5, dash: "dash" } }, { type: "rect", x0: -0.4, x1: thr, yref: "paper", y0: 0, y1: 1, fillcolor: "rgba(226,77,139,0.07)", line: { width: 0 }, layer: "below" }] });
      capA.textContent = "With the floor at " + num(thr, 2) + ": " + num(kept) + " of " + ans.length + " real questions still get an answer, and " + num(wrong) + " of " + none.length + " questions with no answer get passages anyway." + (thr === 0 ? " With no floor, any question that shares a single word with the site is answered." : "");
    }
    // the floor that best separates the two groups, found by trying every value
    var bestT = 0, bestJ = -1; for (var t = 0; t <= top; t += 0.25) { var j = ans.filter(function (r) { return r.topScore >= t; }).length / ans.length - none.filter(function (r) { return r.topScore >= t && r.topScore > 0; }).length / none.length; if (j > bestJ + 1e-9) { bestJ = j; bestT = t; } }
    thr = bestT; sl.input.value = thr; sl.set(thr); drawThr();

    var s4 = K.fig(root, "The half this page does not measure", "Generation needs a language model, and this site has no server to call one from. These are the checks I would add, each scored on the same fixed question set, with retrieval and generation reported separately so a failure can be traced to the half that caused it.");
    s4.appendChild(K.table(["Check", "Question it answers", "How it is measured"], [
      { cells: ["Groundedness", "Is every claim in the answer supported by a retrieved passage?", "A judge model or a person compares each sentence of the answer with the context."] },
      { cells: ["Answer relevance", "Does the answer address the question that was asked?", "Judge model, calibrated against a sample of human ratings."] },
      { cells: ["Correctness", "Does the answer agree with the reference answer?", "Exact facts by string match, the rest by judge against a written reference."] },
      { cells: ["Citation accuracy", "Do the cited passages contain what they are cited for?", "Checked in code: each citation must point at a retrieved passage that contains the claim."] },
      { cells: ["Refusal", "Does it decline when the context does not hold the answer?", "The unanswerable questions above, scored on whether the model says so."] },
      { cells: ["Cost and latency", "What does one answer cost and how long does it take?", "Logged per request, reported at the median and the 95th percentile."] }
    ], "decide"));
    s4.appendChild(h("p", { class: "fig-text muted" }, ["On Databricks this is the job of MLflow: ", h("a", { class: "link", href: "https://docs.databricks.com/generative-ai/agent-evaluation/index.html", target: "_blank", rel: "noopener", text: "mlflow.genai.evaluate()" }), " runs built-in judges such as RetrievalGroundedness and RelevanceToQuery, and code-based scorers like the ones on this page, over an evaluation dataset and attaches each result to the trace of the request."]));

    var b = function (id, k) { return num(metric(rows, id, k) * 100, 0) + "%"; }, bestR = RETRIEVERS.slice().sort(function (x, y) { return metric(rows, y.id, 3) - metric(rows, x.id, 3) || mrr(rows, y.id) - mrr(rows, x.id); })[0];
    var keptB = ans.filter(function (r) { return r.topScore >= bestT; }).length, wrongB = none.filter(function (r) { return r.topScore >= bestT && r.topScore > 0; }).length, wrong0 = none.filter(function (r) { return r.topScore > 0; }).length;
    K.findings(root, "What the evaluation says", [
      "BM25, the retriever behind the search box, puts the right passage in the top 3 for " + b("bm25", 3) + " of questions and first for " + b("bm25", 1) + ". The best of the four on this test: " + bestR.label.split(",")[0].split(":")[0] + ", at " + b(bestR.id, 3) + ".",
      "Wording decides it. Questions that share words with their passage are answered " + num(metric(same, "bm25", 3) * 100, 0) + "% of the time by BM25. Paraphrased questions drop to " + num(metric(para, "bm25", 3) * 100, 0) + "%.",
      "Of the " + missed.length + " questions BM25 missed, " + gap + " share no word at all with the passage that answers them" + (missed.length - gap ? " and " + (missed.length - gap) + " shared words but were outranked" : "") + ". Character trigrams recover variants of the same word. They cannot recover a synonym. That is the measured case for adding embedding search, and for reranking the top results.",
      "Handing the model more passages helps up to a point: BM25 goes from " + b("bm25", 1) + " at one passage to " + b("bm25", 3) + " at three and " + b("bm25", 10) + " at ten. Every extra passage is also more for the model to be distracted by, so k is a setting to tune on this test, not to guess.",
      "Without a score floor, " + wrong0 + " of the " + none.length + " unanswerable questions still retrieve something. The floor that separates the two groups best (" + num(bestT, 2) + ") keeps " + keptB + " of " + ans.length + " real questions and lets through " + wrongB + " of " + none.length + ". That floor was chosen on these same questions, so it would need checking on new ones.",
      "The limits of this test: " + ans.length + " questions is small, so a difference of one or two questions between retrievers is noise. I wrote the questions and I know the site. A production test set comes from real user questions, and grows every time the system gets one wrong."
    ]);
  }

  window.RagEval = { mount: mount, QUESTIONS: QUESTIONS, evaluate: evaluate, metric: metric, mrr: mrr, RETRIEVERS: RETRIEVERS,
    prepare: prepare, run: run, grams: grams };
})();
