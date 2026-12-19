/*
  Sentiment and emotion in public discussion (lab/sentiment.py).

  The classifier on this page is the compact model from the lab script: TF-IDF
  of words and word pairs into one logistic regression per label, trained on
  GoEmotions (58,000 human-labelled Reddit comments). It runs here, in your
  browser. Nothing you type or load leaves the page.
*/
(function () {
  "use strict";
  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors, PINK = "#e24d8b", AQUA = "#00a888", VIOLET = "#9887ef", M = null;
  var GCOL = { positive: AQUA, negative: PINK, ambiguous: VIOLET, neutral: "#969fc4" };
  var CONTEXT = /\b(chip|chips|cpu|cpus|soc|processor|processors|cortex|neoverse|holdings|softbank|licen[cs]\w*|royalt\w*|risc|x86|arm64|aarch64|armv\d|qualcomm|nvidia|apple silicon|semiconductor\w*|architecture|shares?|stock|ipo|earnings|data ?cent\w*|smartphone\w*|server\w*)\b/i;
  function dec(b64) { var s = atob(b64), a = new Int8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) << 24 >> 24; return a; }
  function prep(S) { var m = S.model, V = m.vocab.length, at = {}; m.vocab.forEach(function (w, i) { at[w] = i; }); return { V: V, at: at, idf: m.idf, s: { q: dec(m.s.w), sc: m.s.scale, b: m.s.b, thr: m.s.thr }, e: { q: dec(m.e.w), sc: m.e.scale, b: m.e.b, thr: m.e.thr } }; }
  function tok(t) { return t.toLowerCase().match(/[a-z']+|[!?]/g) || []; }
  function vec(text) {
    var T = tok(text), cnt = {}, i, n2 = 0, f = [];
    for (i = 0; i < T.length; i++) { cnt[T[i]] = (cnt[T[i]] || 0) + 1; if (i + 1 < T.length) { var b = T[i] + " " + T[i + 1]; cnt[b] = (cnt[b] || 0) + 1; } }
    Object.keys(cnt).forEach(function (w) { var j = M.at[w]; if (j === undefined) return; var x = (1 + Math.log(cnt[w])) * M.idf[j]; f.push([j, x, w]); n2 += x * x; });
    var nrm = Math.sqrt(n2) || 1; f.forEach(function (p) { p[1] /= nrm; }); return { f: f, tokens: T };
  }
  function score(H, x) { return H.b.map(function (b, c) { var s = b, off = c * M.V; x.f.forEach(function (p) { s += H.q[off + p[0]] * H.sc[c] * p[1]; }); return 1 / (1 + Math.exp(-s)); }); }
  function read(text) { var x = vec(text), s = score(M.s, x); return { x: x, s: s, pol: s[0] - s[1] }; }
  function sentences(t) { return t.split(/(?<=[.!?])\s+|\n+/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 2; }); }
  function parse(text) {                                   // CSV with a header row, a JSON array, or one JSON object per line
    var t = text.trim(); if (!t) return [];
    if (t[0] === "[") return JSON.parse(t);
    if (t[0] === "{") return t.split(/\n+/).map(function (l) { return JSON.parse(l); });
    var rows = [], row = [], cur = "", q = false, i, ch;
    for (i = 0; i < t.length; i++) { ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true; else if (ch === ",") { row.push(cur); cur = ""; } else if (ch === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; } else if (ch !== "\r") cur += ch; }
    row.push(cur); rows.push(row);
    var head = rows.shift().map(function (x) { return x.trim().toLowerCase(); });
    return rows.filter(function (r) { return r.length >= head.length; }).map(function (r) { var o = {}; head.forEach(function (k, j) { o[k] = r[j]; }); return o; });
  }

  function build(root) {
    var S = window.SENTI; M = prep(S);
    var worst = 0; S.sample.forEach(function (d) { var s = read(d.t).s; s.forEach(function (v, c) { worst = Math.max(worst, Math.abs(v - d.s[c])); }); });
    root.appendChild(h("div", { class: "stats" }, [K.stat("Trained on", num(S.n.train), "Reddit comments, each labelled by people"), K.stat("Sentiment, four labels", num(S.compact.sentiment.macro_f1, 2), "macro F1 on " + num(S.n.test) + " unseen comments"), K.stat("Emotion, 28 labels", num(S.compact.emotion.macro_f1, 2), "macro F1, same test set"),
      K.stat("Against a word list", num(S.three_way.compact.accuracy * 100, 0) + "% v " + num(S.three_way.lexicon.accuracy * 100, 0) + "%", "accuracy, this model against VADER"), K.stat("Browser check", worst < 0.01 ? "Agrees" : "Differs", "with the lab on " + S.sample.length + " comments, to within " + worst.toFixed(4))]));

    // 1. one comment
    var s1 = K.fig(root, "Read one comment", "Type or paste a comment. The model scores it for sentiment and for 27 emotions, and shows which words moved it. Gold words pushed towards positive, pink towards negative.");
    var ta = h("textarea", { class: "rag-input sn-text", rows: "3", "aria-label": "A comment to read" });
    var EX = ["Honestly impressed, the battery life on this chip is incredible. Thanks for the tip!", "What a joke. Three years of delays and they still charge more for it.", "Wait, is that actually confirmed or just a rumour?", "I was worried about the licensing change, but the results look solid.", "Oh great, another price rise. Exactly what we needed."];
    var out1 = h("div", { class: "sn-out", "aria-live": "polite" });
    s1.appendChild(ta); s1.appendChild(h("div", { class: "rag-ideas" }, EX.map(function (e) { var b = h("button", { type: "button", class: "idea", text: e }); b.addEventListener("click", function () { ta.value = e; one(); }); return b; })));
    s1.appendChild(h("p", { class: "fig-text muted", text: "The five examples were written for this page. They are not real posts. The last one is sarcasm, which this kind of model reads literally." })); s1.appendChild(out1);
    function one() {
      var t = ta.value.trim(); out1.textContent = ""; if (!t) return;
      var R = read(t), e = score(M.e, R.x), top = S.emotions.map(function (n, i) { return [n, e[i]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5), con = {};
      R.x.f.forEach(function (p) { var w = (M.s.q[p[0]] * M.s.sc[0] - M.s.q[M.V + p[0]] * M.s.sc[1]) * p[1]; p[2].split(" ").forEach(function (u, k, a) { con[u] = (con[u] || 0) + w / a.length; }); });
      var mx = Math.max.apply(null, Object.keys(con).map(function (k) { return Math.abs(con[k]); }).concat([0.05]));
      var words = h("p", { class: "sn-words" }); t.split(/([A-Za-z']+|[!?])/).forEach(function (part) { var c = con[part.toLowerCase()]; if (c !== undefined && Math.abs(c) > mx * 0.12) { var sp = h("span", { text: part }); sp.style.background = (c > 0 ? "rgba(255,231,174," : "rgba(226,77,139,") + Math.min(0.85, 0.2 + 0.65 * Math.abs(c) / mx) + ")"; sp.style.color = c > 0 ? "#04050b" : "#fff"; words.appendChild(sp); } else words.appendChild(document.createTextNode(part)); });
      var bars = h("div", { class: "sn-bars" }); S.groups.forEach(function (gname, i) { var f = h("i"); f.style.width = Math.round(R.s[i] * 100) + "%"; f.style.background = GCOL[gname]; bars.appendChild(h("div", { class: "sn-bar" }, [h("b", { text: gname }), h("span", { class: "sn-track" }, [f]), h("span", { class: "sn-val", text: num(R.s[i] * 100, 0) + "%" })])); });
      out1.appendChild(h("div", { class: "sn-grid" }, [h("div", {}, [h("h3", { class: "plot-title", text: "Sentiment" }), bars]), h("div", {}, [h("h3", { class: "plot-title", text: "Strongest emotions" }), h("p", { class: "sn-emo", text: top.map(function (x) { return x[0] + " " + num(x[1] * 100, 0) + "%"; }).join(", ") }), h("h3", { class: "plot-title", text: "Words that moved it" }), words])]));
    }
    ta.addEventListener("input", one); ta.value = EX[3]; one();

    // 2. targets
    var s2 = K.fig(root, "Sentiment towards what? Splitting a discussion by company", "A thread about chips mentions several companies, and one score for the whole thread says nothing about any of them. This splits the text into sentences, finds which named target each one is about, and scores them separately. The name Arm needs care: most uses of the word on Reddit are about limbs. With the check on, a sentence counts only if it also contains chip or company context.");
    var targets = h("input", { class: "rag-input", type: "text", id: "sn-targets", value: "Arm, Qualcomm, Nvidia, Intel, RISC-V, Apple" });
    var cb = h("input", { type: "checkbox", id: "sn-ctx" }); cb.checked = true;
    var tb = h("textarea", { class: "rag-input sn-text", rows: "6", "aria-label": "Discussion text" });
    tb.value = "Arm raising royalties again is going to annoy every licensee. Qualcomm will be furious, and honestly I get it. That said the new Arm Cortex cores are fantastic, the efficiency gains are real. I broke my arm last week so typing this is slow. Nvidia keeps winning in the data centre and nobody is surprised. RISC-V is interesting but the software is nowhere near ready. Intel missed again, what a disappointment. Great quarter for Arm Holdings, the stock deserves it.";
    var out2 = h("div", { "aria-live": "polite" });
    s2.appendChild(h("div", { class: "rag-row pipe-controls" }, [h("label", { class: "rag-label", for: "sn-targets", text: "Targets" }), targets, h("label", { class: "check", for: "sn-ctx" }, [cb, h("span", { text: "Require chip or company context for Arm" })])]));
    s2.appendChild(tb); s2.appendChild(h("p", { class: "fig-text muted", text: "The sample text was written for this page to show the method, including one sentence about a broken arm. It is not real Reddit data and says nothing about real sentiment towards any company." })); s2.appendChild(out2);
    function aspects() {
      var names = targets.value.split(",").map(function (x) { return x.trim(); }).filter(Boolean), by = {}, rows = [];
      sentences(tb.value).forEach(function (sn) { names.forEach(function (nm) { var re = new RegExp("(^|[^A-Za-z])" + nm.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&") + "([^A-Za-z]|$)", "i"); if (!re.test(sn)) return;
        if (cb.checked && /^arm$/i.test(nm) && !CONTEXT.test(sn.replace(/\barm\b/ig, ""))) { rows.push([nm, sn, null]); return; }
        var p = read(sn).pol; (by[nm] = by[nm] || []).push(p); rows.push([nm, sn, p]); }); });
      out2.textContent = "";
      out2.appendChild(K.table(["Target", "Sentences", "Average polarity", "Reading"], names.filter(function (nm) { return by[nm]; }).map(function (nm) { var a = by[nm], m = a.reduce(function (s, v) { return s + v; }, 0) / a.length; return { hot: /^arm$/i.test(nm), cells: [nm, String(a.length), (m > 0 ? "+" : "") + num(m, 2), m > 0.15 ? "Positive" : m < -0.15 ? "Negative" : "Mixed or neutral"] }; })));
      out2.appendChild(h("ul", { class: "sn-sents" }, rows.map(function (r) { var li = h("li", {}, [h("b", { text: r[0] + ": " }), h("span", { text: r[1] }), h("em", { text: r[2] === null ? "  skipped: no chip or company context" : "  " + (r[2] > 0 ? "+" : "") + num(r[2], 2) })]); li.style.borderLeftColor = r[2] === null ? "#969fc4" : r[2] > 0.15 ? AQUA : r[2] < -0.15 ? PINK : VIOLET; return li; })));
    }
    [targets, tb].forEach(function (el) { el.addEventListener("input", aspects); }); cb.addEventListener("change", aspects); aspects();

    // 3. a whole collection
    var s3 = K.fig(root, "Read a whole collection", "Load a file of comments and the page scores every row here in your browser: the mix of sentiment and emotion, how it moved over time if the rows have dates, which communities it came from, and how much of it is the same text repeated, which is the first sign of a coordinated campaign. The lab folder has a script that collects posts mentioning a term through Reddit's own API and writes this format.");
    var file = h("input", { type: "file", id: "sn-file", accept: ".csv,.json,.jsonl,.txt" }), demo = h("button", { class: "mini-btn", type: "button", text: "Use " + S.sample.length + " real test comments" });
    s3.appendChild(h("div", { class: "rag-row pipe-controls" }, [demo, h("label", { class: "rag-label", for: "sn-file", text: "or load your own file (CSV or JSON with a text column; optional created_utc, subreddit)" }), file]));
    var tiles3 = h("div", { class: "stats" }), g3 = h("div", { class: "plot-grid" }), note3 = h("p", { class: "fig-text", "aria-live": "polite" }); s3.appendChild(tiles3); s3.appendChild(g3); s3.appendChild(note3);
    function cell(title, hgt) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); g3.appendChild(c); return b; }
    function collection(rows, label) {
      var key = rows.length ? Object.keys(rows[0]).filter(function (k) { return /^(text|body|comment|selftext|t)$/i.test(k); })[0] : null;
      if (!key) { note3.textContent = "No text column found. The file needs a column called text, body or comment."; return; }
      rows = rows.filter(function (r) { return r[key] && String(r[key]).trim().length > 2; }).slice(0, 20000);
      var n = rows.length, mix = [0, 0, 0, 0], emo = S.emotions.map(function () { return 0; }), byMonth = {}, bySub = {}, seen = {}, dup = 0, agree = 0, labelled = 0;
      rows.forEach(function (r) { var t = String(r[key]), R = read(t), e = score(M.e, R.x), top = R.s.indexOf(Math.max.apply(null, R.s)); mix[top]++; e.forEach(function (v, i) { if (v >= M.e.thr[i]) emo[i]++; });
        var nk = tok(t).join(" "); if (nk.length > 20) { if (seen[nk]) dup++; seen[nk] = 1; }
        var ts = r.created_utc || r.created || r.date; if (ts) { var d = /^\d+(\.\d+)?$/.test(String(ts)) ? new Date(+ts * 1000) : new Date(ts); if (!isNaN(d)) { var mk = d.toISOString().slice(0, 7); (byMonth[mk] = byMonth[mk] || []).push(R.pol); } }
        if (r.subreddit) (bySub[r.subreddit] = bySub[r.subreddit] || []).push(R.pol);
        if (r.y) { labelled++; var pos = r.y.some(function (x) { return S.top_emotion_words[x] && ["admiration", "amusement", "approval", "caring", "desire", "excitement", "gratitude", "joy", "love", "optimism", "pride", "relief"].indexOf(x) >= 0; }), neg = r.y.some(function (x) { return ["anger", "annoyance", "disappointment", "disapproval", "disgust", "embarrassment", "fear", "grief", "nervousness", "remorse", "sadness"].indexOf(x) >= 0; }); if ((top === 0 && pos) || (top === 1 && neg) || (top > 1 && !pos && !neg)) agree++; } });
      tiles3.textContent = ""; g3.textContent = "";
      [K.stat("Comments read", num(n), label), K.stat("Positive", num(mix[0] / n * 100, 0) + "%", "strongest label"), K.stat("Negative", num(mix[1] / n * 100, 0) + "%", "strongest label"), K.stat("Net sentiment", (mix[0] >= mix[1] ? "+" : "") + num((mix[0] - mix[1]) / n * 100, 0), "positive minus negative, points"), K.stat("Repeated text", num(dup / n * 100, 1) + "%", "rows identical to an earlier one")].forEach(function (t) { tiles3.appendChild(t); });
      var order = S.emotions.map(function (nm, i) { return [nm, emo[i] / n * 100]; }).filter(function (x) { return x[0] !== "neutral"; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 14);
      K.plot(cell("Emotions found, share of comments", 340), [{ type: "bar", orientation: "h", y: order.map(function (x) { return x[0]; }), x: order.map(function (x) { return x[1]; }), marker: { color: C.GOLD }, hovertemplate: "%{y}: %{x:.1f}%<extra></extra>" }], { showlegend: false, xaxis: K.axis({ title: { text: "% of comments" } }), yaxis: K.axis({ autorange: "reversed" }), margin: { l: 110, r: 16, t: 10 } });
      var months = Object.keys(byMonth).sort();
      if (months.length > 1) K.plot(cell("Average polarity by month", 340), [{ x: months, y: months.map(function (m) { var a = byMonth[m]; return a.reduce(function (s, v) { return s + v; }, 0) / a.length; }), mode: "lines+markers", name: "Polarity", line: { color: C.GOLD_HI, width: 2 }, customdata: months.map(function (m) { return byMonth[m].length; }), hovertemplate: "%{y:.2f} from %{customdata} comments<extra></extra>" }], { showlegend: false, xaxis: K.axis({ type: "date" }), yaxis: K.axis({ title: { text: "Positive minus negative" }, zeroline: true }), margin: { r: 16, t: 10 } });
      else { var subs = Object.keys(bySub).sort(function (a, b) { return bySub[b].length - bySub[a].length; }).slice(0, 10);
        K.plot(cell(subs.length ? "Average polarity by community" : "Sentiment mix", 340), subs.length ? [{ type: "bar", x: subs, y: subs.map(function (s) { var a = bySub[s]; return a.reduce(function (q, v) { return q + v; }, 0) / a.length; }), marker: { color: C.BLUE }, hovertemplate: "%{x}: %{y:.2f}<extra></extra>" }] : [{ type: "bar", x: S.groups, y: mix.map(function (v) { return v / n * 100; }), marker: { color: S.groups.map(function (gn) { return GCOL[gn]; }) }, hovertemplate: "%{x}: %{y:.0f}%<extra></extra>" }], { showlegend: false, xaxis: K.axis({}), yaxis: K.axis({ title: { text: subs.length ? "Positive minus negative" : "% of comments" } }), margin: { r: 16, t: 10 } }); }
      note3.textContent = (labelled ? "These comments carry human labels. The model's strongest label agrees with them on " + num(agree / labelled * 100, 0) + "% of " + labelled + ". " : "") + (months.length > 1 ? "Dates found: " + months[0] + " to " + months[months.length - 1] + ". " : "No dates in this file, so there is no time chart. ") + "Read the mix, not any single row: on unseen comments the model's sentiment label is right about three times in four.";
      K.enhance(root);
    }
    demo.addEventListener("click", function () { collection(S.sample, "GoEmotions test split"); });
    file.addEventListener("change", function () { var f = file.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { try { collection(parse(String(rd.result)), f.name); } catch (e) { note3.textContent = "That file could not be read as CSV or JSON."; } }; rd.readAsText(f); });
    collection(S.sample, "GoEmotions test split");

    // 4. how good
    var s4 = K.fig(root, "How good is it?", "Scored once on " + num(S.n.test) + " comments held out by the dataset's authors. F1 is the balance of finding a label and not crying wolf: 1 is perfect, and a label that is rare and subtle scores low for people too.");
    var g4 = h("div", { class: "plot-grid" }); s4.appendChild(g4);
    function cell4(title, hgt) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); g4.appendChild(c); return b; }
    var E = Object.keys(S.compact.emotion.by_label).map(function (k) { return [k, S.compact.emotion.by_label[k], S.emotion_prevalence[k] * 100]; }).sort(function (a, b) { return b[1] - a[1]; });
    K.plot(cell4("F1 for each emotion. Hover for how common it is", 520), [{ type: "bar", orientation: "h", y: E.map(function (x) { return x[0]; }), x: E.map(function (x) { return x[1]; }), customdata: E.map(function (x) { return x[2]; }), marker: { color: E.map(function (x) { return x[1] >= 0.5 ? C.GOLD_HI : x[1] >= 0.3 ? C.GOLD : "rgba(125,146,255,0.6)"; }) }, hovertemplate: "%{y}: F1 %{x:.2f}<br>in %{customdata:.1f}% of comments<extra></extra>" }],
      { showlegend: false, xaxis: K.axis({ title: { text: "F1 on unseen comments" }, range: [0, 1] }), yaxis: K.axis({ autorange: "reversed" }), margin: { l: 110, r: 16, t: 10 } });
    var T = S.three_way, who = [["majority", "Always guess the commonest"], ["lexicon", "VADER word list"], ["full", "Full model"], ["compact", "This page's model"]];
    K.plot(cell4("Positive, negative or neutral: accuracy on " + num(T.n) + " clear comments", 520), [{ type: "bar", x: who.map(function (w) { return w[1]; }), y: who.map(function (w) { return T[w[0]].accuracy * 100; }), marker: { color: ["#969fc4", PINK, C.BLUE, C.GOLD_HI] }, text: who.map(function (w) { return num(T[w[0]].accuracy * 100, 0) + "%"; }), textposition: "outside", textfont: { color: "#e4e8ff" }, cliponaxis: false, hovertemplate: "%{x}: %{y:.1f}%<extra></extra>" }],
      { showlegend: false, xaxis: K.axis({}), yaxis: K.axis({ title: { text: "Accuracy, %" }, range: [0, 100] }), margin: { r: 16, t: 30, b: 90 } });
    s4.appendChild(h("h3", { class: "lead-sub", text: "The words it learned for each sentiment" }));
    s4.appendChild(h("dl", { class: "pat-info" }, [].concat.apply([], S.groups.map(function (gname) { return [h("dt", { text: gname }), h("dd", { text: S.top_words[gname].join(", ") })]; }))));


    var eb = S.compact.emotion.by_label, best = E[0], worstE = E[E.length - 1];
    K.findings(root, "What it shows, and what it cannot", [
      "A plain model trained on labelled Reddit comments reads sentiment correctly on " + num(T.compact.accuracy * 100, 0) + "% of clear cases, against " + num(T.lexicon.accuracy * 100, 0) + "% for the VADER word list and " + num(T.majority.accuracy * 100, 0) + "% for always guessing the commonest label. Training on the language people actually use on the platform is worth " + num((T.compact.accuracy - T.lexicon.accuracy) * 100, 0) + " points.",
      "Emotions vary enormously in how readable they are. " + best[0].charAt(0).toUpperCase() + best[0].slice(1) + " scores " + num(best[1], 2) + ", because people say it in a few fixed words. " + worstE[0].charAt(0).toUpperCase() + worstE[0].slice(1) + " scores " + num(worstE[1], 2) + ". Macro F1 across all 28 labels is " + num(S.compact.emotion.macro_f1, 2) + ". The dataset's authors report " + num(S.paper.emotion_f1, 2) + " for a fine-tuned BERT; the two numbers are not like for like, because the thresholds here were tuned per label, and a tuned transformer would do better than both.",
      "The model on this page is the compact one: " + num(S.compact.features) + " features instead of " + num(S.features.full) + ", with weights stored as single bytes. It scores " + num(S.compact.sentiment.macro_f1, 2) + " on sentiment against " + num(S.full.sentiment.macro_f1, 2) + " for the full model, so nothing was lost by making it small enough to ship.",
      "It reads words, not meaning. Sarcasm, quotation and jokes are read literally. It was trained on general Reddit from 2005 to 2019, not on discussion of chips or shares, where words such as short, miss and beat mean something else. Before using it on a specialist community I would label a few hundred comments from that community and measure it there.",
      "There is no real data about Arm on this page, by design. Reddit could not be reached from where this site was built, and its API requires an account and has terms on collection. The lab folder has a collector that uses the official API. Run it with your own credentials and load the file above to get the real chart. Check your employer's policy before publishing analysis of public opinion about it.",
      "Reddit is not the public. It skews young, male, technical and English-speaking, a small share of accounts write most of the comments, and some of what is written is coordinated. A sentiment line from Reddit measures Reddit.",
      "Method: lab/sentiment.py. One logistic regression per label on TF-IDF of words and word pairs. Strength and thresholds were chosen on the dev split and the test split was scored once. The collector stores no usernames, and everything on this page is reported in aggregate."
    ]);
    root.appendChild(h("p", { class: "fig-text muted" }, ["Data and paper: ", h("a", { class: "link", href: "https://aclanthology.org/2020.acl-main.372", target: "_blank", rel: "noopener", text: "GoEmotions: A Dataset of Fine-Grained Emotions" }), ". The other methods and their sources are in the table above."]));
    K.enhance(root);
  }
  window.Senti = { build: function (root) { var status = h("p", { class: "muted lab-status", text: "Loading the model." }); root.appendChild(status);
    Promise.all([K.loadScript("data/sentiment-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () { if (!root.isConnected) return; root.removeChild(status); build(root); }).catch(function (e) { status.textContent = "The model could not load. Reload the page to try again."; if (window.console) console.error(e); }); },
    _test: function (S) { M = prep(S); return { read: read, score: score, M: M }; } };
})();
