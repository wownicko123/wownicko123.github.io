/* Worked retrieval examples; shares the actual evaluator's scoring functions. */
(function () {
  "use strict";
  var active = null;
  var METHODS = [
    { id: "overlap", name: "Count of shared words", short: "Shared words", color: "#b8c4dd", hook: "How many different query terms appear?", explain: "One point per distinct query term found in a passage. Repeating a word in the passage earns no extra points. Common and rare terms count equally; passage length is ignored.", formula: "score = count of distinct query terms also present in the passage" },
    { id: "tfidf", name: "TF-IDF cosine", short: "TF-IDF", color: "#ee8ba9", hook: "Do the weighted word vectors point in the same direction?", explain: "TF counts how often a term appears. IDF gives rarer terms more weight. Normalizing the passage vector reduces the advantage of a long passage. The site's ranking score omits the query-vector norm, which is constant across passages for this query; dividing by it gives cosine without changing the order.", formula: "IDF(t) = ln(N / df(t)); score = Σ [tf(t,d) × IDF(t)²] / ‖d‖" },
    { id: "bm25", name: "BM25", short: "BM25", color: "#e7c67c", hook: "Reward useful matches, with diminishing returns for repetition.", explain: "BM25 weights rare terms and rewards repeated matches, but that reward saturates. It adjusts for a passage's length relative to the corpus average. This is the exact search implementation above, using k₁ = 1.5 and b = 0.75.", formula: "IDF = ln(1 + (N − df + 0.5)/(df + 0.5)); score = Σ IDF × [2.5f / (f + 1.5(0.25 + 0.75L/avgL))]" },
    { id: "hybrid", name: "Hybrid: BM25 + character trigrams", short: "Hybrid", color: "#75d1bd", hook: "Combine a word ranking with a spelling-fragment ranking.", explain: "A character trigram is three adjacent characters, including spaces. Similar spellings can share fragments even when whole words fail to match. Here the trigram and BM25 rankings are combined with reciprocal rank fusion. This hybrid uses no embeddings, neural model or understanding of synonyms.", formula: "fused score = 1/(60 + BM25 rank) + 1/(60 + trigram rank); missing rank contributes 0" }
  ];
  var PASSAGES = [
    { title: "Forecast validation", text: "Forecast validation uses rolling windows. Each forecast is tested on later observations." },
    { title: "Model error", text: "Forecast error measures the difference between a prediction and the observed value. Lower error is better." },
    { title: "A repetitive notebook", text: "Forecast forecast forecast forecast forecast forecast forecast. This long notebook also covers dashboards, chart colours, exports, reports, meeting notes, files, folders, monitoring, service logs, presentation layouts, project labels, tabs, menus, buttons and settings." },
    { title: "Access permissions", text: "Retrieval permissions restrict which passages each person may read. Check access before searching the index." },
    { title: "Spelling fragments", text: "Character trigrams are overlapping groups of three characters. Shared fragments can help match spelling variants." },
    { title: "Deployment service", text: "Docker packages the prediction service and its dependencies. Monitor deployed models for failures." }
  ];
  var EXAMPLES = [
    { name: "Exact wording", query: "forecast validation", relevant: 0 },
    { name: "Repeated query word", query: "forecast forecast error", relevant: 1 },
    { name: "Two typos", query: "forecats eror", relevant: 1 },
    { name: "Paraphrase", query: "check predictions using unseen history", relevant: 0 },
    { name: "Access question", query: "retrieval permissions", relevant: 3 }
  ];
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function f(v, n) { return Number.isFinite(v) ? v.toFixed(n === undefined ? 3 : n) : "—"; }
  function el(tag, attrs, parent) { var e = document.createElement(tag); Object.keys(attrs || {}).forEach(function (k) { if (k === "text") e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }); if (parent) parent.appendChild(e); return e; }
  function cleanup() { if (active) { active(); active = null; } }
  function build(root) {
    cleanup(); root.classList.add("rw-root");
    var R = window.LabKit && window.LabKit.rag, E = window.RagEval;
    if (!R || !E || !E.run) { root.textContent = "The retrieval walkthrough needs the site's retrieval engine."; return; }
    if (!document.getElementById("retrieval-walkthrough-css")) el("link", { id: "retrieval-walkthrough-css", rel: "stylesheet", href: "css/retrieval-walkthrough.css" }, document.head);
    var ix = R.buildIndex(PASSAGES.map(function (d, i) { return { title: d.title, text: d.text, route: "teaching-example-" + i }; })), gdf = E.prepare(ix);
    var state = { query: EXAMPLES[0].query, relevant: 0, method: "overlap", doc: 0, k: 3, auto: true, visible: false, destroyed: false }, timer = null;
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)"), observer = null;
    var ranks = {}, raw = {}, terms = [], uniq = [], qg = {}, gramRanks = [], mini = [];
    root.innerHTML = '<p class="rw-eyebrow">An interactive guide to the four lines in the chart</p><h2>What does each retriever actually do?</h2><p class="rw-intro">Try a query, inspect the six passages, and follow the score term by term. This small authored example uses the same scoring functions as the real site evaluation below. Its example hit rates are teaching aids, separate from that evaluation.</p>' +
      '<div class="rw-query-panel"><label for="rw-query">Edit the query<input id="rw-query" data-rw="query" type="search" maxlength="180" autocomplete="off" spellcheck="false"></label><label for="rw-relevant">Labelled answer for this example<select id="rw-relevant" data-rw="relevant"><option value="-1">No known answer label</option></select></label><label for="rw-k">Passages returned: top <output data-rw="k-label">3</output><input id="rw-k" data-rw="k" type="range" min="1" max="6" step="1" value="3"></label></div><div class="rw-examples" data-rw="examples"></div>' +
      '<p class="rw-token-line" data-rw="tokens"></p><p class="rw-note">Word methods lowercase text, remove the site’s stopwords and apply its simple suffix stemmer. Passage titles are included. Trigrams use lowercase title + text, keep spaces and do not use that word stemmer.</p>' +
      '<div class="rw-method-tabs" data-rw="methods" aria-label="Retrieval methods"></div><div class="rw-cycle"><button type="button" data-rw="play" aria-pressed="false">Play explanations</button><span data-rw="cycle-status"></span></div>' +
      '<section class="rw-explanation" data-rw="explanation"></section>' +
      '<div class="rw-two"><section class="rw-panel"><h3>Same query · four rankings</h3><p class="rw-note">Each column uses its own score scale. The bars are scaled to the strongest score within that method, so bar lengths compare ranks inside a column, not confidence across methods. Select a passage to inspect its calculation.</p><div class="rw-rankings" data-rw="rankings"></div></section><section class="rw-panel"><h3>What “top k hit rate” means</h3><p class="rw-note">Top k means the first k returned passages. A hit means at least one is a labelled answer; it does not mean an answer was generated correctly. Zero-score passages are not returned.</p><div data-rw="hit-chart" class="rw-chart"></div><div data-rw="hit-summary" class="rw-hit-summary"></div><p class="rw-note">The chart uses the five labelled examples above, including the typo and paraphrase. It is a deliberately tiny demonstration, not a retrieval benchmark or a calibrated success probability.</p></section></div>' +
      '<section class="rw-panel rw-worked"><div class="rw-panel-top"><h3 data-rw="worked-title">A worked calculation</h3><label>Inspect passage<select data-rw="doc"></select></label></div><div data-rw="worked-summary" class="rw-worked-summary"></div><p class="rw-note rw-scroll-hint">Scroll the calculation table horizontally on smaller screens.</p><div class="rw-scroll" data-rw="worked-table" tabindex="0" role="region" aria-label="Worked calculation table; scroll horizontally"></div><p class="rw-note" data-rw="worked-note"></p><div data-rw="grams" class="rw-grams"></div></section>' +
      '<section class="rw-corpus"><h3>The complete example corpus</h3><p class="rw-note">Gold highlights match query word stems. For the hybrid view, blue underline also shows matching character fragments. These highlights show lexical evidence, not semantic relevance.</p><div data-rw="corpus" class="rw-corpus-grid"></div></section>' +
      '<details class="rw-details"><summary>Exact implementation, ties and sources</summary><div><p>N is the number of passages (6), df is the number containing a term, f is its count in one passage, L is passage length after word tokenization, and avgL is the average of those lengths. Logarithms are natural logs. Ties preserve corpus order. A zero score removes a passage from a method’s result list.</p><p>Shared-word count and TF-IDF deduplicate query terms. BM25 sums over all query tokens, so repeating a query term repeats its contribution. TF-IDF passage weights are raw tf × ln(N/df), with a binary query term count. The displayed ranking score divides by the passage norm only; “cosine” also divides by the query norm. A zero norm uses 1, matching the evaluator.</p><p>Trigram weights are (1 + ln(count)) × ln(N/df), where df is counted across passages. The trigram ranking also omits the constant query norm. Only positive-score results enter either ranked list; reciprocal rank fusion uses all those ranks, with constant 60. Top k is applied after fusion.</p><p>These formulas use the same shared engine as the evaluation below. Highlighting is explanatory: a matching word can be irrelevant, and a matching spelling fragment can be accidental. Character fragments may recover spelling variations, but there is no embedding model here.</p><p><a href="https://nlp.stanford.edu/IR-book/html/htmledition/queries-as-vectors-1.html" target="_blank" rel="noopener">Manning, Raghavan &amp; Schütze · cosine retrieval</a> · <a href="https://nlp.stanford.edu/IR-book/html/htmledition/okapi-bm25-a-non-binary-model-1.html" target="_blank" rel="noopener">BM25 background</a> · <a href="https://cormack.uwaterloo.ca/cormack/cormacksigir09-rrf.pdf" target="_blank" rel="noopener">Cormack, Clarke &amp; Büttcher · reciprocal rank fusion</a></p></div></details><p class="rw-sr-only" data-rw="announcement" role="status" aria-live="polite"></p>';
    function q(name) { return root.querySelector('[data-rw="' + name + '"]'); }
    var refs = {}; root.querySelectorAll("[data-rw]").forEach(function (e) { refs[e.dataset.rw] = e; });
    refs.query.value = state.query;
    ix.docs.forEach(function (d, i) { el("option", { value: i, text: "P" + (i + 1) + " · " + d.title }, refs.relevant); el("option", { value: i, text: "P" + (i + 1) + " · " + d.title }, refs.doc); }); refs.relevant.value = "0";
    var methodButtons = [];
    METHODS.forEach(function (method, i) {
      var btn = el("button", { type: "button", "data-method": method.id, "aria-pressed": "false" }, refs.methods);
      btn.innerHTML = '<span class="rw-step">0' + (i + 1) + '</span><strong>' + esc(method.name) + '</strong><span>' + esc(method.hook) + '</span>'; btn.style.setProperty("--rw-method", method.color);
      btn.onclick = function () { pause(true); state.method = method.id; render(); }; methodButtons.push(btn);
    });
    EXAMPLES.forEach(function (example, i) { var btn = el("button", { type: "button", "data-example": i, text: example.name }, refs.examples); btn.onclick = function () { pause(true); state.query = example.query; state.relevant = example.relevant; state.doc = example.relevant; refs.query.value = state.query; refs.relevant.value = String(state.relevant); calculate(); render(); }; });
    function status() { refs.play.textContent = timer ? "Pause explanations" : "Play explanations"; refs.play.setAttribute("aria-pressed", String(!!timer)); refs["cycle-status"].textContent = timer ? "Cycling through the four methods · 7 seconds each" : !state.auto ? "Paused by you. Your query stays in place." : reduced.matches ? "Reduced motion: starts paused." : "Pauses when this explorer is offscreen."; }
    function pause(manual) { clearInterval(timer); timer = null; if (manual) state.auto = false; status(); }
    function resume(force) {
      if (state.destroyed || !state.visible || document.hidden || (!force && (!state.auto || reduced.matches))) return;
      if (timer) return; state.auto = true;
      timer = setInterval(function () { if (!root.isConnected || state.destroyed) { pause(false); return; } var i = METHODS.findIndex(function (m) { return m.id === state.method; }); state.method = METHODS[(i + 1) % METHODS.length].id; render(); }, 7000); status();
    }
    refs.play.onclick = function () { if (timer) pause(true); else resume(true); };
    refs.query.oninput = function () { pause(true); state.query = this.value; state.relevant = -1; refs.relevant.value = "-1"; calculate(); render(); };
    refs.relevant.onchange = function () { pause(true); state.relevant = +this.value; render(); };
    refs.doc.onchange = function () { pause(true); state.doc = +this.value; render(); };
    refs.k.oninput = function () { pause(true); state.k = +this.value; render(); };
    function trigramList(query) {
      var grams = E.grams(query), list = ix.docs.map(function (d) { var dot = 0; Object.keys(grams).forEach(function (g) { if (d.g[g]) dot += d.g[g] * (1 + Math.log(grams[g])) * Math.log(ix.docs.length / gdf[g]); }); return { doc: d, score: dot / d.gn }; });
      return list.filter(function (r) { return r.score > 0; }).sort(function (a, b) { return b.score - a.score || a.doc.i - b.doc.i; });
    }
    function calculate() {
      terms = R.tokens(state.query); uniq = terms.filter(function (t, i) { return terms.indexOf(t) === i; }); qg = E.grams(state.query);
      METHODS.forEach(function (m) { ranks[m.id] = E.run(ix, gdf, m.id, state.query); raw[m.id] = {}; ranks[m.id].forEach(function (r, i) { raw[m.id][r.doc.i] = { score: r.score, rank: i + 1 }; }); });
      gramRanks = trigramList(state.query);
    }
    mini = EXAMPLES.map(function (example) { var row = {}; METHODS.forEach(function (m) { var rank = E.run(ix, gdf, m.id, example.query).findIndex(function (r) { return r.doc.i === example.relevant; }); row[m.id] = rank < 0 ? 0 : rank + 1; }); return row; });
    function renderRankings() {
      refs.rankings.innerHTML = "";
      METHODS.forEach(function (m) {
        var column = el("div", { class: "rw-rank-column" + (m.id === state.method ? " rw-active-column" : "") }, refs.rankings); column.style.setProperty("--rw-method", m.color);
        el("h4", { text: m.short }, column); var list = ranks[m.id], max = list.length ? list[0].score : 1;
        if (!list.length) el("p", { class: "rw-note", text: "No positive matches" }, column);
        list.forEach(function (hit, i) { var btn = el("button", { type: "button", class: "rw-rank-item" + (i < state.k ? " rw-in-k" : "") + (hit.doc.i === state.relevant ? " rw-labelled" : ""), "aria-label": m.short + " rank " + (i + 1) + ", passage " + (hit.doc.i + 1) + ", score " + f(hit.score, 5) + (hit.doc.i === state.relevant ? ", labelled answer" : "") }, column);
          btn.innerHTML = '<span><b>' + (i + 1) + '. P' + (hit.doc.i + 1) + '</b><span>' + f(hit.score, m.id === "hybrid" ? 5 : 3) + '</span></span><i style="width:' + (hit.score / max * 100) + '%"></i>' + (hit.doc.i === state.relevant ? '<small>✓ labelled answer</small>' : '');
          btn.onclick = function () { pause(true); state.doc = hit.doc.i; state.method = m.id; render(); };
        });
        var info = state.relevant >= 0 ? raw[m.id][state.relevant] : null;
        el("p", { class: "rw-column-result", text: state.relevant < 0 ? "No answer label" : info && info.rank <= state.k ? "Hit at top " + state.k : "Miss at top " + state.k }, column);
      });
    }
    function renderHitChart() {
      var w = 540, h = 280, left = 44, right = 511, top = 20, bottom = 222;
      function x(k) { return left + (k - 1) / 5 * (right - left); } function y(percent) { return bottom - percent / 100 * (bottom - top); }
      var html = '<svg viewBox="0 0 540 280" role="img" aria-label="Hit rate across five authored examples by number of returned passages. The selected k is highlighted.">';
      [0, 20, 40, 60, 80, 100].forEach(function (v) { html += '<line x1="44" x2="511" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#2c3a52"/><text x="35" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '%</text>'; });
      html += '<line x1="' + x(state.k) + '" x2="' + x(state.k) + '" y1="20" y2="222" stroke="#e7c67c" stroke-dasharray="4 4"/>';
      for (var k = 1; k <= 6; k++) html += '<text x="' + x(k) + '" y="244" text-anchor="middle">' + k + '</text>';
      METHODS.forEach(function (m) { var points = [];
        for (var k = 1; k <= 6; k++) { var count = mini.filter(function (r) { return r[m.id] && r[m.id] <= k; }).length; points.push(x(k) + "," + y(count / mini.length * 100)); }
        html += '<polyline points="' + points.join(" ") + '" fill="none" stroke="' + m.color + '" stroke-width="' + (m.id === state.method ? 3.5 : 1.6) + '" opacity="' + (m.id === state.method ? 1 : .65) + '"' + (m.id === "overlap" ? ' stroke-dasharray="3 4"' : m.id === "tfidf" ? ' stroke-dasharray="8 5"' : '') + '/>';
        var hit = mini.filter(function (r) { return r[m.id] && r[m.id] <= state.k; }).length;
        html += '<circle cx="' + x(state.k) + '" cy="' + y(hit / mini.length * 100) + '" r="' + (m.id === state.method ? 6 : 3.5) + '" fill="' + m.color + '"><title>' + esc(m.name) + ': ' + hit + '/' + mini.length + ' examples at top ' + state.k + '</title></circle>';
      });
      refs["hit-chart"].innerHTML = html + '<text x="278" y="272" text-anchor="middle">k · maximum passages returned</text></svg>';
      refs["hit-summary"].innerHTML = METHODS.map(function (m) { var count = mini.filter(function (r) { return r[m.id] && r[m.id] <= state.k; }).length; return '<span><i style="background:' + m.color + '"></i>' + esc(m.short) + ': <strong>' + count + '/' + mini.length + ' · ' + f(count / mini.length * 100, 0) + '%</strong></span>'; }).join("");
    }
    function table(headers, rows) { return '<table><thead><tr>' + headers.map(function (t) { return '<th scope="col">' + esc(t) + '</th>'; }).join("") + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (v, i) { return '<' + (i ? 'td' : 'th scope="row"') + '>' + esc(v) + '</' + (i ? 'td' : 'th') + '>'; }).join("") + '</tr>'; }).join("") + '</tbody></table>'; }
    function work() {
      var m = METHODS.find(function (x) { return x.id === state.method; }), d = ix.docs[state.doc], result = raw[m.id][d.i], N = ix.docs.length, sum = 0, rows = [];
      refs["worked-title"].textContent = m.short + " · P" + (d.i + 1) + " · " + d.title;
      refs.doc.value = String(state.doc); refs.grams.innerHTML = "";
      var title = result ? "Rank " + result.rank + " · score " + f(result.score, m.id === "hybrid" ? 6 : 4) : "Score 0 · not returned";
      refs["worked-summary"].textContent = title + ". Passage length L = " + d.tok.length + " terms; corpus mean avgL = " + f(ix.avg, 2) + "; N = " + N + ".";
      if (m.id === "overlap") {
        rows = uniq.map(function (t) { return [t, d.tf[t] || 0, d.tf[t] ? 1 : 0]; });
        refs["worked-table"].innerHTML = table(["Distinct query stem", "Occurrences in passage", "Points"], rows);
        refs["worked-note"].textContent = "Add the Points column: " + (result ? result.score : 0) + ". Repeated terms contribute at most one point. No rarity weighting or length normalization.";
      } else if (m.id === "tfidf") {
        var qnorm2 = 0;
        rows = uniq.map(function (t) { var df = ix.df[t] || 0, idf = df ? Math.log(N / df) : 0, tf = d.tf[t] || 0, v = tf * idf * idf; qnorm2 += idf * idf; sum += v; return [t, tf, df, df ? f(idf, 4) : "Outside corpus", f(v, 4)]; });
        refs["worked-table"].innerHTML = table(["Query stem", "tf", "df", "IDF = ln(N/df)", "tf × IDF²"], rows);
        var qnorm = Math.sqrt(qnorm2) || 1;
        refs["worked-note"].textContent = "Numerator " + f(sum, 5) + " ÷ passage norm " + f(d.norm, 5) + " = ranking score " + f(sum / d.norm, 5) + ". Divide again by query norm " + f(qnorm, 5) + " to get cosine " + f(sum / d.norm / qnorm, 5) + ". Query normalization changes the score scale, not the ordering for this query. Unknown query terms contribute zero in this corpus vocabulary.";
      } else if (m.id === "bm25") {
        var lengthTerm = 1.5 * (.25 + .75 * d.tok.length / ix.avg);
        rows = uniq.map(function (t) { var tf = d.tf[t] || 0, df = ix.df[t] || 0, repeats = terms.filter(function (x) { return x === t; }).length, idf = df ? Math.log(1 + (N - df + .5) / (df + .5)) : 0, saturated = tf ? 2.5 * tf / (tf + lengthTerm) : 0, v = repeats * idf * saturated; sum += v; return [t, repeats, tf, df, f(idf, 4), f(saturated, 4), f(v, 4)]; });
        refs["worked-table"].innerHTML = table(["Query stem", "Query count", "f", "df", "IDF", "2.5f / (f + length term)", "Contribution"], rows);
        refs["worked-note"].textContent = "Length term = 1.5 × (0.25 + 0.75 × " + d.tok.length + " / " + f(ix.avg, 2) + ") = " + f(lengthTerm, 5) + ". Add contributions = " + f(sum, 5) + ". Query repeats multiply that term's contribution in this site's implementation. Passage repeats receive diminishing returns.";
      } else {
        var bm = raw.bm25[d.i], triIndex = gramRanks.findIndex(function (r) { return r.doc.i === d.i; }), tri = triIndex >= 0 ? gramRanks[triIndex] : null, br = bm ? bm.rank : 0, tr = tri ? triIndex + 1 : 0;
        refs["worked-table"].innerHTML = table(["Ranked list", "Raw score (own scale)", "Rank", "Fusion contribution"], [["BM25", bm ? f(bm.score, 5) : "0", br || "Absent", br ? "1 / (60 + " + br + ") = " + f(1 / (60 + br), 6) : "0"], ["Character trigrams", tri ? f(tri.score, 5) : "0", tr || "Absent", tr ? "1 / (60 + " + tr + ") = " + f(1 / (60 + tr), 6) : "0"]]);
        refs["worked-note"].textContent = "Add the two rank contributions = " + f((br ? 1 / (60 + br) : 0) + (tr ? 1 / (60 + tr) : 0), 6) + ". Fusion adds reciprocal ranks, not the raw BM25 and trigram scores. A passage in only one list receives only that list's contribution.";
        var gramRows = Object.keys(qg).map(function (g) { var df = gdf[g] || 0, qw = df ? (1 + Math.log(qg[g])) * Math.log(N / df) : 0, dw = d.g[g] || 0; return { gram: g, df: df, queryWeight: qw, passageWeight: dw, value: qw * dw }; }).filter(function (r) { return r.value > 0; }).sort(function (a, b) { return b.value - a.value; });
        refs.grams.innerHTML = '<h4>Character evidence for this passage</h4><p class="rw-note">Three-character windows in the normalized query (· marks a space):</p><div class="rw-chips">' + Object.keys(qg).map(function (g) { return '<span class="' + (d.g[g] ? 'rw-matched-gram' : '') + '">' + esc(g.replace(/ /g, "·")) + '</span>'; }).join("") + '</div>';
        var details = el("details", {}, refs.grams); el("summary", { text: "Inspect " + gramRows.length + " contributing trigram weights" }, details);
        var holder = el("div", { class: "rw-scroll" }, details); holder.innerHTML = table(["Trigram", "df", "Query weight", "Passage weight", "Product"], gramRows.map(function (r) { return [r.gram.replace(/ /g, "·"), r.df, f(r.queryWeight, 5), f(r.passageWeight, 5), f(r.value, 5)]; }));
        el("p", { class: "rw-note", text: "Sum products " + f(gramRows.reduce(function (v, r) { return v + r.value; }, 0), 5) + " ÷ passage trigram norm " + f(d.gn, 5) + " = trigram ranking score " + f(tri ? tri.score : 0, 5) + "." }, details);
      }
      if (!uniq.length && m.id !== "hybrid") refs["worked-note"].textContent += " No query terms remain after tokenization.";
    }
    function highlighted(text) {
      var matching = {};
      if (state.method === "hybrid") {
        var normalized = " " + text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() + " ";
        Object.keys(qg).forEach(function (g) { if (normalized.indexOf(g) >= 0) matching[g] = true; });
      }
      return text.split(/([a-z0-9]+)/gi).map(function (piece) {
        var toks = R.tokens(piece), hit = toks.some(function (t) { return uniq.indexOf(t) >= 0; }), fragment = state.method === "hybrid" && Object.keys(matching).some(function (g) { return g.trim().length >= 2 && piece.toLowerCase().indexOf(g.trim()) >= 0; });
        return hit ? '<mark>' + esc(piece) + '</mark>' : fragment ? '<span class="rw-fragment">' + esc(piece) + '</span>' : esc(piece);
      }).join("");
    }
    function renderCorpus() {
      refs.corpus.innerHTML = "";
      ix.docs.forEach(function (d, i) {
        var card = el("article", { class: "rw-passage" + (state.doc === i ? " rw-selected" : "") }, refs.corpus), head = el("button", { type: "button", "aria-pressed": String(state.doc === i), "data-passage": i }, card);
        head.innerHTML = '<span>P' + (i + 1) + '</span><strong>' + highlighted(d.title) + '</strong>';
        head.onclick = function () { pause(true); state.doc = i; render(); };
        el("p", {}, card).innerHTML = highlighted(d.text);
        var score = raw[state.method][i], meta = d.tok.length + " tokenized terms · " + (score ? "rank " + score.rank + ", score " + f(score.score, state.method === "hybrid" ? 5 : 3) : "no positive score");
        el("small", { text: meta + (i === state.relevant ? " · labelled answer" : "") }, card);
      });
    }
    function render() {
      if (state.destroyed) return;
      var m = METHODS.find(function (x) { return x.id === state.method; });
      refs["k-label"].textContent = state.k; refs.k.setAttribute("aria-valuetext", "Top " + state.k + " passages");
      methodButtons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.method === state.method)); });
      refs.explanation.style.setProperty("--rw-method", m.color); refs.explanation.innerHTML = '<div><h3>' + esc(m.hook) + '</h3><p>' + esc(m.explain) + '</p></div><code>' + esc(m.formula) + '</code>';
      refs.tokens.innerHTML = '<strong>Query stems:</strong> ' + (terms.length ? terms.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join(" ") : '<em>No terms after tokenization</em>') + ' <small>· ' + uniq.length + ' distinct; ' + terms.length + ' including repeats</small>';
      root.querySelectorAll("[data-example]").forEach(function (b) { b.setAttribute("aria-pressed", String(EXAMPLES[+b.dataset.example].query === state.query)); });
      renderRankings(); renderHitChart(); work(); renderCorpus();
    }
    function onVisibility() { if (document.hidden) pause(false); else resume(false); }
    function onMotion() { if (reduced.matches) pause(false); else resume(false); }
    document.addEventListener("visibilitychange", onVisibility); if (reduced.addEventListener) reduced.addEventListener("change", onMotion);
    if (window.IntersectionObserver) { observer = new IntersectionObserver(function (entries) { state.visible = entries[0].isIntersecting; if (state.visible) resume(false); else pause(false); }); observer.observe(root); }
    else state.visible = true;
    active = function () { state.destroyed = true; pause(false); if (observer) observer.disconnect(); document.removeEventListener("visibilitychange", onVisibility); if (reduced.removeEventListener) reduced.removeEventListener("change", onMotion); };
    calculate(); render(); status();
    return { cleanup: active, getState: function () { return Object.assign({}, state); }, getRanks: function () { return ranks; }, index: ix, miniRanks: mini };
  }
  window.RetrievalWalkthrough = { build: build, cleanup: cleanup, examples: EXAMPLES, passages: PASSAGES };
})();
