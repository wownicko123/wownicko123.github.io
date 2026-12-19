/*
  What is costing a clothing retailer its recommendations? (lab/reviews.py)

  22,628 real customer reviews from one online clothing retailer (CC0 public
  domain). The page answers one business question, which complaints go with
  not recommending an item and what to fix first, and shows the real sentences
  behind every number.

  The compact model from the lab script runs here in the browser: TF-IDF of
  words and word pairs into two logistic regressions, one for "will not
  recommend" and one for "this sentence is negative". The aspect word lists
  and the runs-small and runs-large patterns are the lab's own, shipped with
  the data, so a review typed here is read exactly as the lab read the rest.
*/
(function () {
  "use strict";
  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, PINK = "#e24d8b", AQUA = "#00a888", VIOLET = "#9887ef", GOLD = "#d9b25f", GOLD_HI = "#ffe7ae", LAMP = "#7d92ff", ICE = "#e4e8ff", HAZE = "#969fc4", M = null;
  function dec(b64) { var s = atob(b64), a = new Int8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) << 24 >> 24; return a; }
  function prep(R) {
    var m = R.model, at = {}; m.vocab.forEach(function (w, i) { at[w] = i; });
    var rx = {}; Object.keys(R.patterns.aspects).forEach(function (a) { rx[a] = new RegExp(R.patterns.aspects[a]); });
    return { V: m.vocab.length, at: at, idf: m.idf, q: dec(m.w), sc: m.scale, b: m.b, rx: rx, small: new RegExp(R.patterns.small, "g"), large: new RegExp(R.patterns.large, "g"), guard: new RegExp(R.patterns.guard) };
  }
  function tok(t) { return t.toLowerCase().match(/[a-z']+|[!?]/g) || []; }
  function score(text) {                                   // [probability of not recommending, probability the text is negative]
    var T = tok(text), cnt = {}, i, n2 = 0, f = [];
    for (i = 0; i < T.length; i++) { cnt[T[i]] = (cnt[T[i]] || 0) + 1; if (i + 1 < T.length) { var b = T[i] + " " + T[i + 1]; cnt[b] = (cnt[b] || 0) + 1; } }
    Object.keys(cnt).forEach(function (w) { var j = M.at[w]; if (j === undefined) return; var x = (1 + Math.log(cnt[w])) * M.idf[j]; f.push([j, x]); n2 += x * x; });
    var nrm = Math.sqrt(n2) || 1;
    return M.b.map(function (b0, c) { var s = b0, off = c * M.V; f.forEach(function (p) { s += M.q[off + p[0]] * M.sc[c] * p[1] / nrm; }); return 1 / (1 + Math.exp(-s)); });
  }
  function sentences(t) { return t.split(/(?<=[.!?])\s+|\n+/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 2; }); }
  function runs(low, rx) { var m; rx.lastIndex = 0; while ((m = rx.exec(low))) { if (!M.guard.test(low.slice(Math.max(0, m.index - 28), m.index))) return true; if (m.index === rx.lastIndex) rx.lastIndex++; } return false; }
  function read(text) {
    return { p: score(text), sents: sentences(text).map(function (s) { var low = s.toLowerCase(); return { t: s, neg: score(s)[1], aspects: Object.keys(M.rx).filter(function (a) { return M.rx[a].test(low); }), small: runs(low, M.small), large: runs(low, M.large) }; }) };
  }

  function build(root) {
    var R = window.REVIEWS; M = prep(R);
    var A = R.aspects, base = R.ladder.filter(function (z) { return z.kind === "baseline"; })[0], all = A.slices.All, top = all.rows.slice().sort(function (a, b) { return b.lost - a.lost; });
    function signed(x, d) { return (x > 0 ? "+" : x < 0 ? "-" : "") + num(Math.abs(x), d); }
    function viz(parent, title, hgt) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); parent.appendChild(c); b._t = c.firstChild; b._noPin = true; b._solo = true; return b; }
    function quotes(slot, title, ex, note, label) {
      slot.textContent = ""; slot.appendChild(h("h3", { class: "plot-title", text: title }));
      var ul = h("ul", { class: "sn-sents rv-quotes" });
      (ex.neg || []).forEach(function (s) { ul.appendChild(h("li", { class: "rv-neg" }, [h("em", { text: (label || "Complaint") + " " }), s])); });
      (ex.pos || []).forEach(function (s) { ul.appendChild(h("li", { class: "rv-pos" }, [h("em", { text: "Praise " }), s])); });
      if (!ul.children.length) ul.appendChild(h("li", { text: "No sentence here met the bar for showing: short, confident, and agreed on by both scorers." }));
      slot.appendChild(ul); if (note) slot.appendChild(h("p", { class: "fig-text muted", text: note }));
    }
    var worst = 0; R.sample.forEach(function (d) { var p = score(d.t); worst = Math.max(worst, Math.abs(p[0] - d.p[0]), Math.abs(p[1] - d.p[1])); });
    root.appendChild(h("div", { class: "stats" }, [K.stat("Real reviews", num(R.n), "one online clothing retailer, " + num(R.products) + " products"), K.stat("Do not recommend", num(R.not_rec, 1) + "%", "of the customers who wrote one"),
      K.stat("Biggest single cause", top[0].a, "goes with " + num(top[0].lost_share, 0) + "% of them"), K.stat("Spotting an unhappy review", num(base.auc, 2), "AUC on " + num(R.split.test_products) + " products the model never saw"),
      K.stat("Browser check", worst < 0.01 ? "Agrees" : "Differs", "with the lab on " + R.sample.length + " reviews, to within " + worst.toFixed(4))]));

    /* ---- 1. what to fix first ---- */
    var s1 = K.fig(root, "The question: what is costing the most recommendations?", "A retailer's customers left " + num(R.n) + " reviews, and " + num(R.not_rec, 0) + "% of them do not recommend what they bought. Each review was split into sentences, each sentence was scored and tagged with what it talks about, and a regression asked which complaints go with not recommending once the others are held fixed. Select a bar or a point to read what customers said.");
    var dept = "All", pickA = top[0].a, deptSeg = K.seg("Department", Object.keys(A.slices).map(function (d) { return { id: d, label: d === "All" ? "All departments" : d }; }), dept, function (v) { dept = v; draw1(); });
    s1.appendChild(h("div", { class: "controls" }, [deptSeg]));
    var g1 = h("div", { class: "plot-grid" }); s1.appendChild(g1);
    var bLost = viz(g1, "", 400), bMap = viz(g1, "How often it is complained about, against how much it hurts", 400), q1 = h("div", { class: "rv-ex", "aria-live": "polite" }); s1.appendChild(q1);
    function draw1() {
      var S = A.slices[dept], rows = S.rows.slice().sort(function (a, b) { return a.lost - b.lost; }), odds = {}; A.odds.forEach(function (o) { odds[o.a] = o; });
      bLost._t.textContent = "Non-recommendations that go with a complaint about each aspect, " + (dept === "All" ? "all departments" : dept) + " (" + num(S.n) + " reviews, " + num(S.not_rec, 0) + "% not recommending)";
      K.plot(bLost, [{ type: "bar", orientation: "h", y: rows.map(function (r) { return r.a; }), x: rows.map(function (r) { return r.lost; }), marker: { color: rows.map(function (r) { return r.a === pickA ? GOLD_HI : GOLD; }) },
        text: rows.map(function (r) { return num(r.lost, 0) + "  (" + num(r.lost_share, 0) + "%)"; }), textposition: "outside", textfont: { color: ICE, size: 12 }, cliponaxis: false,
        customdata: rows.map(function (r) { return [num(r.neg, 1), r.rec_neg === null ? "n/a" : num(r.rec_neg, 0), num(r.rec_else, 0), num(r.n_neg)]; }),
        hovertemplate: "%{y}<br>A complaint in %{customdata[0]}% of reviews (%{customdata[3]})<br>Recommend: %{customdata[1]}% with the complaint, %{customdata[2]}% without<br>Non-recommendations that go with it: %{x:.0f}<extra></extra>" }],
        { showlegend: false, hovermode: "closest", xaxis: K.axis({ title: { text: "Reviews not recommending, holding other complaints fixed" }, range: [0, Math.max.apply(null, rows.map(function (r) { return r.lost; })) * 1.3 + 1] }), yaxis: K.axis({ type: "category" }), margin: { l: 150, r: 16, t: 30 } });
      K.plot(bMap, [{ type: "scatter", mode: "markers+text", x: S.rows.map(function (r) { return r.neg; }), y: S.rows.map(function (r) { return odds[r.a].neg; }), text: S.rows.map(function (r) { return r.a; }), textposition: S.rows.map(function (r, i) { var near = S.rows.filter(function (z, j) { return j < i && Math.abs(z.neg - r.neg) < 4.5 && Math.abs(odds[z.a].neg - odds[r.a].neg) < 0.3; }).length; return near % 2 ? "bottom center" : "top center"; }), textfont: { size: 11, color: ICE }, cliponaxis: false,
        marker: { size: S.rows.map(function (r) { return 10 + Math.sqrt(Math.max(r.lost, 0) / Math.max(1, S.rows.reduce(function (a, z) { return Math.max(a, z.lost); }, 1))) * 26; }), color: S.rows.map(function (r) { return r.a === pickA ? GOLD_HI : GOLD; }), line: { color: "#04050b", width: 2 } },
        error_y: { type: "data", symmetric: false, array: S.rows.map(function (r) { return odds[r.a].neg_hi - odds[r.a].neg; }), arrayminus: S.rows.map(function (r) { return odds[r.a].neg - odds[r.a].neg_lo; }), color: "rgba(228,232,255,0.45)", thickness: 1, width: 0 },
        customdata: S.rows.map(function (r) { return [odds[r.a].neg_lo, odds[r.a].neg_hi]; }), hovertemplate: "%{text}<br>A complaint in %{x:.1f}% of reviews<br>Odds of not recommending multiplied by %{y:.2f} (%{customdata[0]:.2f} to %{customdata[1]:.2f})<extra></extra>" }],
        { showlegend: false, hovermode: "closest", xaxis: K.axis({ title: { text: "Reviews with a complaint about it, %" }, rangemode: "tozero" }), yaxis: K.axis({ title: { text: "Odds of not recommending, times" }, range: [0.9, 3.5] }), margin: { r: 24, t: 30 },
          shapes: [{ type: "line", xref: "paper", x0: 0, x1: 1, y0: 1, y1: 1, line: { color: "rgba(228,232,255,0.4)", width: 1, dash: "dash" } }] });
      [bLost, bMap].forEach(function (b, k) { if (b.on && !b._wired) { b._wired = true; b.on("plotly_click", function (e) { var p = e.points && e.points[0]; if (!p) return; pickA = k ? p.text : p.y; draw1(); }); } });
      var ex = R.examples[pickA][dept] || R.examples[pickA].All, row = S.rows.filter(function (r) { return r.a === pickA; })[0];
      quotes(q1, "What customers said about " + pickA.toLowerCase() + ", " + (dept === "All" ? "all departments" : dept), ex, "Words that count as " + pickA.toLowerCase() + ": " + A.words[pickA].join(", ") + ". " + num(row.neg, 1) + "% of these reviews carry a complaint about it. The sentences are drawn at random from what the pipeline tagged, so now and then one is wrong.");
    }
    draw1();
    s1.appendChild(K.table(["Aspect", "Odds of not recommending when complained about", "95% interval", "When praised", "95% interval"], A.odds.slice().sort(function (a, b) { return b.neg - a.neg; }).map(function (o) {
      return { cells: [o.a, "times " + num(o.neg, 2), num(o.neg_lo, 2) + " to " + num(o.neg_hi, 2), "times " + num(o.pos, 2), num(o.pos_lo, 2) + " to " + num(o.pos_hi, 2)] }; })));
    s1.appendChild(h("p", { class: "fig-text muted", text: "One logistic regression on all " + num(R.n) + " reviews: a complaint and a praise flag for each of the nine aspects, plus the department. These nine flags alone reach an AUC of " + num(A.driver_auc, 2) + " on the held-out products, against " + num(A.text_auc, 2) + " for the model that reads every word, so they carry most of the signal but not all of it. The bars count the non-recommendations the regression attributes to each complaint. They are associations in reviews people chose to write, not proof of cause." }));

    /* ---- 2. where ---- */
    var s2 = K.fig(root, "Where is it worst?", "The share of reviews carrying a complaint about each aspect, by product class. Select a cell to read real sentences from it.");
    var bH = viz(s2, "Reviews with a complaint, % of the class. Classes with at least 300 reviews", 470), q2 = h("div", { class: "rv-ex", "aria-live": "polite" }); s2.appendChild(q2);
    var short = A.names.map(function (a) { return a.replace(" and ", " & ").replace("Photo against reality", "Photo v reality"); });
    K.plot(bH, [{ type: "heatmap", x: short, y: A.classes.map(function (c) { return c.c; }), z: A.classes.map(function (c) { return c.neg; }), zmin: 0, zmax: 30, colorscale: [[0, "#0d1230"], [0.5, "#7d2c5b"], [1, PINK]], showscale: false, xgap: 2, ygap: 2,
      text: A.classes.map(function (c) { return c.neg.map(function (v) { return num(v, 0); }); }), texttemplate: "%{text}", textfont: { size: 11 }, customdata: A.classes.map(function (c) { return c.neg.map(function () { return [num(c.n), num(c.not_rec, 0)]; }); }),
      hovertemplate: "%{y}, %{x}: a complaint in %{z:.1f}% of reviews<br>%{customdata[0]} reviews, %{customdata[1]}% not recommending<extra></extra>" }],
      { showlegend: false, hovermode: "closest", xaxis: K.axis({ type: "category", side: "top", tickangle: -30 }), yaxis: K.axis({ type: "category", autorange: "reversed" }), margin: { l: 96, r: 10, t: 96, b: 10 } });
    function cell(c, a) { var ex = R.examples[a][c]; quotes(q2, "What customers said about " + a.toLowerCase() + " in " + c.toLowerCase(), ex || {}, ""); }
    if (bH.on) bH.on("plotly_click", function (e) { var p = e.points && e.points[0]; if (!p) return; cell(p.y, A.names[short.indexOf(p.x)]); });
    var hot = A.classes.slice().sort(function (a, b) { return b.neg[0] - a.neg[0]; })[0]; cell(hot.c, A.names[0]);

    /* ---- 3. fit direction ---- */
    var F = R.fit, s3 = K.fig(root, "Fit: which way is it wrong?", "A fit complaint is only useful if it says which way. These bars count reviews saying an item runs small or runs large, by pattern: runs small, too tight, sized up, and their opposites. Read by hand, " + F.check.small + " of " + F.check.n + " sentences flagged small and " + F.check.large + " of " + F.check.n + " flagged large were right.");
    var gapF = F.all.rec_small - F.all.rec_large, fitCost = Math.abs(gapF) < 2 ? "Either way it costs about the same: " + num(F.all.rec_large, 0) + "% of customers who found an item large recommend it and " + num(F.all.rec_small, 0) + "% of those who found it small, against " + num(F.all.rec, 0) + "% overall"
      : "Running " + (gapF > 0 ? "large" : "small") + " costs more: " + num(gapF > 0 ? F.all.rec_large : F.all.rec_small, 0) + "% of those customers recommend the item, against " + num(gapF > 0 ? F.all.rec_small : F.all.rec_large, 0) + "% the other way and " + num(F.all.rec, 0) + "% overall";
    var bF = viz(s3, "Reviews saying it runs small (left) or runs large (right), % of the class", 420), fc = F.classes.slice().sort(function (a, b) { return (a.large - a.small) - (b.large - b.small); });
    K.plot(bF, [{ type: "bar", orientation: "h", name: "Runs small", y: fc.map(function (c) { return c.c; }), x: fc.map(function (c) { return -c.small; }), marker: { color: LAMP }, customdata: fc.map(function (c) { return [c.small, c.rec_small === null ? "too few to say" : num(c.rec_small, 0) + "%", num(c.rec, 0)]; }), hovertemplate: "%{y}: %{customdata[0]:.1f}% say it runs small<br>Recommend when they do: %{customdata[1]} (class overall %{customdata[2]}%)<extra></extra>" },
      { type: "bar", orientation: "h", name: "Runs large", y: fc.map(function (c) { return c.c; }), x: fc.map(function (c) { return c.large; }), marker: { color: GOLD }, customdata: fc.map(function (c) { return [c.rec_large === null ? "too few to say" : num(c.rec_large, 0) + "%", num(c.rec, 0)]; }), hovertemplate: "%{y}: %{x:.1f}% say it runs large<br>Recommend when they do: %{customdata[0]} (class overall %{customdata[1]}%)<extra></extra>" }],
      { barmode: "relative", bargap: 0.25, hovermode: "closest", xaxis: K.axis({ title: { text: "Reviews, %" }, range: [-22, 22], tickvals: [-20, -10, 0, 10, 20], ticktext: ["20", "10", "0", "10", "20"], zeroline: true }), yaxis: K.axis({ type: "category" }), margin: { l: 96, r: 16 } });
    var sortBy = "n", pt = h("div");
    function action(p) { return p.large >= 14 && p.large >= 2 * p.small ? "Runs large: tell buyers to size down" : p.small >= 12 && p.small >= 2 * p.large ? "Runs small: tell buyers to size up" : p.worst !== "Fit and size" && p.worst_neg >= 18 ? "Sizing is fine: look at " + p.worst.toLowerCase() : "No clear sizing bias"; }
    function drawP() {
      var key = { n: function (p) { return -p.n; }, rec: function (p) { return p.rec; }, large: function (p) { return -p.large; }, small: function (p) { return -p.small; } }[sortBy];
      pt.textContent = ""; pt.appendChild(K.table(["Product", "Class", "Reviews", "Recommend", "Say it runs small", "Say it runs large", "Biggest complaint", "What to do"], F.products.slice().sort(function (a, b) { return key(a) - key(b); }).slice(0, 12).map(function (p) {
        var act = action(p); return { hot: act.indexOf("Runs") === 0, cells: ["No. " + p.id, p.cls, num(p.n), num(p.rec, 0) + "%", num(p.small, 0) + "%", num(p.large, 0) + "%", p.worst + " (" + num(p.worst_neg, 0) + "%)", act] }; })));
    }
    s3.appendChild(h("div", { class: "controls" }, [K.seg("Show the twelve", [{ id: "n", label: "Most reviewed" }, { id: "rec", label: "Least recommended" }, { id: "large", label: "Running largest" }, { id: "small", label: "Running smallest" }], sortBy, function (v) { sortBy = v; drawP(); })]));
    s3.appendChild(pt); drawP();
    s3.appendChild(h("p", { class: "fig-text muted", text: "The " + F.products.length + " products with at least 100 reviews. Product numbers are the retailer's anonymous ids. Across all reviews " + num(F.all.large, 0) + "% say an item runs large and " + num(F.all.small, 0) + "% say it runs small. " + fitCost + "." }));

    /* ---- 4. read one review ---- */
    var s4 = K.fig(root, "Read one review the way the pipeline does", "Choose a real review from the held-out products, or type your own. The page splits it into sentences, scores each, tags what each is about, and estimates whether this customer would recommend the item. Nothing you type leaves the page.");
    var sel = h("select", { class: "mx-pick", id: "rv-pick", "aria-label": "A real review" });
    R.sample.forEach(function (d, i) { sel.appendChild(h("option", { value: String(i), text: d.rating + " star" + (d.rating === 1 ? "" : "s") + ", " + d.cls + ": " + d.t.slice(0, 56) + "…" })); });
    var ta = h("textarea", { class: "sn-text", id: "rv-text", rows: "4", "aria-label": "Review text" }), out4 = h("div", { class: "sn-out", "aria-live": "polite" }), cur = null;
    s4.appendChild(h("div", { class: "controls" }, [h("label", { class: "wn-label", for: "rv-pick" }, [h("span", { text: "A real review" }), sel])])); s4.appendChild(ta); s4.appendChild(out4);
    var emo = window.Senti && window.SENTI ? window.Senti._test(window.SENTI) : null;
    function draw4() {
      var text = ta.value.trim(); out4.textContent = ""; if (!text) return;
      var r = read(text), ul = h("ul", { class: "sn-sents rv-quotes" });
      r.sents.forEach(function (s) {
        var chips = s.aspects.map(function (a) { return h("span", { class: "rv-chip", text: a }); });
        if (s.small) chips.push(h("span", { class: "rv-chip rv-dir", text: "Runs small" })); if (s.large) chips.push(h("span", { class: "rv-chip rv-dir", text: "Runs large" }));
        ul.appendChild(h("li", { class: s.neg >= R.thr_sentence ? "rv-neg" : "rv-pos" }, [h("em", { text: (s.neg >= R.thr_sentence ? "Negative " : "Positive ") + num(Math.max(s.neg, 1 - s.neg) * 100, 0) + "% " }), s.t, h("span", { class: "rv-chips" }, chips)]));
      });
      var feel = "";
      if (emo) { var e = emo.score(emo.M.e, emo.read(text).x), names = window.SENTI.emotions, fired = names.map(function (n2, j) { return [n2, e[j], emo.M.e.thr[j]]; }).filter(function (x) { return x[0] !== "neutral" && x[1] >= x[2]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 3); feel = fired.length ? fired.map(function (x) { return x[0]; }).join(", ") : "nothing strong"; }
      var truth = cur !== null && R.sample[cur].t === text ? (R.sample[cur].rec ? "The customer did recommend it" : "The customer did not recommend it") + ", " + R.sample[cur].rating + " star" + (R.sample[cur].rating === 1 ? "" : "s") : "your own text";
      out4.appendChild(h("div", { class: "stats" }, [K.stat("Would not recommend", num(r.p[0] * 100, 0) + "%", r.p[0] >= R.curve.chosen ? "above the flagging line of " + num(R.curve.chosen * 100, 0) + "%" : "below the flagging line of " + num(R.curve.chosen * 100, 0) + "%"), K.stat("What happened", truth.split(",")[0], truth.split(",").slice(1).join(",").trim()),
        K.stat("Sounds", r.p[1] >= 0.5 ? "Negative" : "Positive", num(Math.max(r.p[1], 1 - r.p[1]) * 100, 0) + "% sure, from the wording"), K.stat("Emotions", feel || "n/a", "from the Reddit-trained model below")]));
      out4.appendChild(ul);
    }
    sel.addEventListener("change", function () { cur = +sel.value; ta.value = R.sample[cur].t; draw4(); });
    ta.addEventListener("input", draw4);
    /* Opens on the first real review that is unhappy, runs to three sentences or more, and says which way the fit is wrong. */
    cur = R.sample.findIndex(function (d) { if (d.rec || d.rating > 3) return false; var r0 = read(d.t); return r0.sents.length >= 3 && r0.sents.some(function (s) { return s.small || s.large; }); }); if (cur < 0) cur = 0; sel.value = String(cur); ta.value = R.sample[cur].t; draw4();

    /* ---- 5. which model, how many labels ---- */
    var s5 = K.fig(root, "Which model, and how many labelled reviews does it take?", "The same split for every model: trained on " + num(R.split.train) + " reviews, tuned on " + num(R.split.dev) + ", and scored once on " + num(R.split.test) + " reviews of products none of them had seen. The task is spotting a review that does not recommend. AUC is the chance the model ranks an unhappy review above a happy one: 0.5 is guessing, 1 is perfect.");
    var g5 = h("div", { class: "plot-grid" }); s5.appendChild(g5);
    var bL = viz(g5, "AUC on unseen products. Whiskers are 95% intervals", 440), bB = viz(g5, "AUC against the number of labelled reviews used for training", 440);
    var KC = { floor: HAZE, rules: HAZE, classic: LAMP, baseline: GOLD_HI, embedding: AQUA, neural: VIOLET }, lad = R.ladder.slice().sort(function (a, b) { return a.auc - b.auc; });
    K.plot(bL, [{ type: "bar", orientation: "h", y: lad.map(function (z) { return z.name; }), x: lad.map(function (z) { return z.auc; }), marker: { color: lad.map(function (z) { return KC[z.kind]; }) }, text: lad.map(function (z) { return num(z.auc, 3); }), textposition: "outside", textfont: { color: ICE, size: 11 }, cliponaxis: false,
      error_x: { type: "data", symmetric: false, array: lad.map(function (z) { return z.ci[1] - z.auc; }), arrayminus: lad.map(function (z) { return z.auc - z.ci[0]; }), color: "rgba(228,232,255,0.6)", thickness: 1.2, width: 3 },
      customdata: lad.map(function (z) { return [num(z.f1, 2), num(z.precision * 100, 0), num(z.recall * 100, 0), z.seconds ? z.seconds + " s to train" : "seconds to train"]; }), hovertemplate: "%{y}<br>AUC %{x:.3f}. F1 %{customdata[0]}: %{customdata[1]}% of flags right, %{customdata[2]}% of unhappy reviews caught<br>%{customdata[3]}<extra></extra>" }],
      { showlegend: false, hovermode: "closest", xaxis: K.axis({ title: { text: "AUC" }, range: [0.45, 1.02] }), yaxis: K.axis({ type: "category", automargin: true, tickfont: { size: 11 } }), margin: { l: 250, r: 16, t: 20 } });
    var BU = R.budget, lines = [["tfidf", "Words and word pairs only", GOLD_HI, "solid"], ["vectors", "Word vectors learned from unlabelled reviews", AQUA, "dash"], ["both", "Both together", VIOLET, "dot"]];
    K.plot(bB, lines.map(function (l) { var z = BU[l[0]]; return { x: z.map(function (p) { return p.n; }), y: z.map(function (p) { return p.mean; }), mode: "lines+markers", name: l[1], line: { color: l[2], width: 2.2, dash: l[3] }, marker: { size: 7, color: l[2] },
      customdata: z.map(function (p) { return [p.lo, p.hi]; }), hovertemplate: "%{x} labelled reviews: AUC %{y:.3f} (runs from %{customdata[0]:.3f} to %{customdata[1]:.3f})<extra>" + l[1] + "</extra>" }; }),
      { xaxis: K.axis({ title: { text: "Labelled reviews, log scale" }, type: "log" }), yaxis: K.axis({ title: { text: "AUC on the test reviews" }, range: [0.7, 0.96] }), margin: { r: 16 } });
    var C = R.curve, slT = UI.slider("rv-thr", "Flag a review when its score is above", 0, C.thr.length - 1, 1, 0, function (v) { return num(C.thr[+v] * 100, 0) + "%"; }), tl5 = h("div", { class: "stats" });
    function draw5() { var i = +slT.input.value; slT.set(i); tl5.textContent = "";
      [K.stat("Reviews flagged", num(C.flagged[i], 1) + "%", "of the " + num(C.test_n) + " test reviews"), K.stat("Flags that are right", num(C.precision[i] * 100, 0) + "%", "really do not recommend"), K.stat("Unhappy reviews caught", num(C.recall[i] * 100, 0) + "%", "of the " + num(C.test_pos) + " in the test set"),
        K.stat("Line chosen on dev", num(C.chosen * 100, 0) + "%", "the best balance of the two")].forEach(function (el) { tl5.appendChild(el); }); }
    var i0 = 0, dmin = 9; C.thr.forEach(function (t, i) { if (Math.abs(t - C.chosen) < dmin) { dmin = Math.abs(t - C.chosen); i0 = i; } }); slT.input.value = i0;
    s5.appendChild(h("h3", { class: "lead-sub", text: "Where to draw the line" })); s5.appendChild(h("div", { class: "filter fan-controls" }, [slT.wrap])); s5.appendChild(tl5); slT.input.addEventListener("input", draw5); draw5();
    var NG = R.negation;
    s5.appendChild(h("h3", { class: "lead-sub", text: "Negation: what word pairs buy" }));
    s5.appendChild(K.table(["Test reviews", "Count", "Single words, AUC", "Words and word pairs, AUC", "Gain"], [["with", "With a negation (not, never, n't)"], ["without", "Without one"]].map(function (k) { var z = NG.split[k[0]]; return { cells: [k[1], num(z.n) + " (" + num(z.share, 0) + "%)", num(z.words, 3), num(z.pairs, 3), signed(z.pairs - z.words, 3)] }; })));
    s5.appendChild(h("p", { class: "fig-text", text: "A model of single words reads \"not flattering\" as one bad word and one good one. With word pairs it learns the phrase. The pairs with a negation that moved the model most: " + NG.pairs.slice(0, 10).map(function (p) { return "\"" + p.t + "\" (" + (p.w > 0 ? "against" : "for") + ")"; }).join(", ") + ". Reviews containing a negation are harder to read whichever model is used." }));

    /* ---- 6. stance ---- */
    var ST = R.stance, s6 = K.fig(root, "Sounding happy is not the same as recommending", "A star rating measures sentiment. The recommend box measures stance: for or against. They part company in the middle, and the three-star review is where a retailer learns least from the words.");
    var g6 = h("div", { class: "plot-grid" }); s6.appendChild(g6);
    var bS = viz(g6, "Reviews by star rating and whether the customer recommends", 330), bS3 = viz(g6, "Three-star reviews: share with a complaint, by whether they recommend, %", 330);
    K.plot(bS, [{ type: "bar", name: "Does not recommend", x: [1, 2, 3, 4, 5].map(function (r) { return r + (r === 1 ? " star" : " stars"); }), y: R.rating_rec.map(function (z) { return z[0]; }), marker: { color: PINK }, hovertemplate: "%{x}: %{y} do not recommend<extra></extra>" },
      { type: "bar", name: "Recommends", x: [1, 2, 3, 4, 5].map(function (r) { return r + (r === 1 ? " star" : " stars"); }), y: R.rating_rec.map(function (z) { return z[1]; }), marker: { color: AQUA }, hovertemplate: "%{x}: %{y} recommend<extra></extra>" }],
      { barmode: "stack", bargap: 0.3, xaxis: K.axis({ type: "category" }), yaxis: K.axis({ title: { text: "Reviews" } }), margin: { r: 16 } });
    var ta3 = ST.three_aspects.slice().sort(function (a, b) { return (b.no - b.yes) - (a.no - a.yes); });
    K.plot(bS3, [{ type: "bar", name: "Does not recommend", x: ta3.map(function (z) { return z.a.replace(" and ", " & ").replace("Photo against reality", "Photo v reality"); }), y: ta3.map(function (z) { return z.no; }), marker: { color: PINK }, hovertemplate: "%{x}: %{y:.0f}% of three-star non-recommenders complain about it<extra></extra>" },
      { type: "bar", name: "Recommends", x: ta3.map(function (z) { return z.a.replace(" and ", " & ").replace("Photo against reality", "Photo v reality"); }), y: ta3.map(function (z) { return z.yes; }), marker: { color: AQUA }, hovertemplate: "%{x}: %{y:.0f}% of three-star recommenders complain about it<extra></extra>" }],
      { barmode: "group", bargap: 0.25, xaxis: K.axis({ type: "category", tickangle: -30 }), yaxis: K.axis({ title: { text: "Reviews with a complaint, %" } }), margin: { r: 16, b: 90 } });
    s6.appendChild(h("div", { class: "stats" }, [K.stat("Model trained on stars", num(ST.sentiment_auc, 3), "AUC at predicting who will not recommend"), K.stat("Model trained on the recommend box", num(ST.stance_auc, 3), "AUC on the same test reviews"),
      K.stat("Among three-star reviews", num(ST.three_stance, 2), "AUC, against " + num(ST.three_sentiment, 2) + " for the stars model"), K.stat("Sound positive, do not recommend", num(ST.pos_but_no.share, 0) + "%", "of non-recommenders in the test set")]));
    var q6 = h("div", { class: "rv-ex" }); s6.appendChild(q6);
    quotes(q6, "Reviews the wording model reads as positive, from customers who did not recommend", { neg: ST.pos_but_no.ex.map(function (e) { return e.t + "  (" + e.rating + " stars)"; }) }, "Each of these likes something about the item and does not recommend it. A dashboard of average sentiment counts them as happy customers.", "Review");

    /* ---- 7. emotion ---- */
    var s7 = K.fig(root, "Disappointed, not angry", "The emotion model from the forum section below, trained on Reddit comments, applied to the reviews unchanged. It has never seen a clothing review, so read the pattern and not the decimals.");
    var bE = viz(s7, "Reviews where each emotion is detected, % of the group", 380), em = R.emotion.slice(0, 10);
    K.plot(bE, [{ type: "bar", name: "Does not recommend", x: em.map(function (z) { return z.e; }), y: em.map(function (z) { return z.no; }), marker: { color: PINK }, hovertemplate: "%{x}: %{y:.1f}% of reviews that do not recommend<extra></extra>" },
      { type: "bar", name: "Recommends", x: em.map(function (z) { return z.e; }), y: em.map(function (z) { return z.yes; }), marker: { color: AQUA }, hovertemplate: "%{x}: %{y:.1f}% of reviews that recommend<extra></extra>" }],
      { barmode: "group", bargap: 0.25, xaxis: K.axis({ type: "category" }), yaxis: K.axis({ title: { text: "Reviews, %" } }), margin: { r: 16 } });

    /* ---- 8. topics ---- */
    var TP = R.topics, s8 = K.fig(root, "What the word lists missed", "The nine aspects were written down before any result. To check them, the " + num(TP.sentences) + " most negative sentences were grouped with no lists at all: each sentence became a vector, the vectors were clustered, and each cluster is described by the words that set it apart.");
    s8.appendChild(K.table(["Share", "Words that set the cluster apart", "Closest aspect", "Match no word list", "A sentence from its centre"], TP.clusters.map(function (c) {
      return { hot: c.none >= 50, cells: [num(c.share, 0) + "%", c.terms.slice(0, 7).join(", "), c.aspect + " (" + num(c.purity, 0) + "%)", num(c.none, 0) + "%", c.ex[0] || ""] }; }), "rv-wide"));
    s8.appendChild(h("p", { class: "fig-text muted", text: "Highlighted rows are clusters where most sentences match none of the nine lists. They are the things the lists did not anticipate." }));

    /* ---- 9. methods ---- */
    var find = function (re) { return R.ladder.filter(function (z) { return re.test(z.name); })[0]; }, vad = find(/VADER/), nb = find(/^Naive/), cnn = find(/^CNN over/), lstm = find(/LSTM/), rfm = find(/forest/), b50 = BU.tfidf[0], v50 = BU.vectors[0];
    var s9 = K.fig(root, "The methods, and where each comes from", "Each step on this page, what it found here, and the work it follows.");
    s9.appendChild(K.table(["Step", "What was done here", "Result here", "Source"], [
      ["Ratings as labels", "Stars and the recommend box stand in for hand labelling, as product-review datasets do.", num(R.n) + " labelled reviews at no labelling cost", "DataRobot, Using Machine Learning for Sentiment Analysis"],
      ["TF-IDF and logistic regression", "The baseline: weight each word by how telling it is, then one linear model.", "AUC " + num(base.auc, 3), "DataRobot; Wang and Manning, Baselines and Bigrams, ACL 2012"],
      ["Word pairs", "Adds two-word phrases so negation is read as a phrase.", signed(NG.split["with"].pairs - NG.split["with"].words, 3) + " AUC on reviews with a negation", "DataRobot; Wang and Manning 2012"],
      ["Word list with rules", "A sentiment dictionary with rules for negation and emphasis. No training.", "AUC " + num(vad.auc, 3), "Hutto and Gilbert, VADER, ICWSM 2014"],
      ["Naive Bayes, SVM, random forest", "The other classical models, on the same features.", "AUC " + num(nb.auc, 3) + ", " + num(find(/SVM$/).auc, 3) + " and " + num(rfm.auc, 3), "DataRobot"],
      ["Convolutional network", "Learns word vectors and slides filters over neighbouring words.", cnn ? "AUC " + num(cnn.auc, 3) : "Not in this build", "Kim, Convolutional Neural Networks for Sentence Classification, EMNLP 2014"],
      ["LSTM with attention", "Reads the review in order, both ways, and learns which words to weigh.", lstm ? "AUC " + num(lstm.auc, 3) : "Not in this build", "DataRobot; Agarap, Statistical Analysis on E-Commerce Reviews, 2018 (this dataset)"],
      ["Learning from unlabelled text", "Word vectors from the reviews' words alone, then a small labelled set.", "With 50 labels: AUC " + num(v50.mean, 2) + " against " + num(b50.mean, 2), "Radford et al., Learning to Generate Reviews and Discovering Sentiment, 2017; Levy and Goldberg, NeurIPS 2014"],
      ["Aspect sentiment", "Scores each sentence and tags the aspect it is about.", top[0].a + " first, " + top[1].a.toLowerCase() + " second", "Hu and Liu, Mining and Summarizing Customer Reviews, KDD 2004; Pontiki et al., SemEval-2014 Task 4"],
      ["Stance", "For or against, kept apart from how positive the wording sounds.", num(ST.pos_but_no.share, 0) + "% of non-recommenders sound positive", "Mohammad et al., SemEval-2016 Task 6"],
      ["Emotion", "27 emotions past positive and negative, model trained on Reddit.", "Disappointment in " + num(R.emotion.filter(function (z) { return z.e === "disappointment"; })[0].no, 0) + "% of non-recommending reviews", "Demszky et al., GoEmotions, ACL 2020"],
      ["Topic discovery", "Embed, cluster, describe each cluster by its distinctive words.", TP.clusters.filter(function (c) { return c.none >= 50; }).length + " of " + TP.clusters.length + " clusters fall outside the lists", "Grootendorst, BERTopic, 2022"],
      ["Repeated text", "Identical reviews would point to copying or a campaign.", num(R.exact_duplicates) + " of " + num(R.n) + " reviews share text with another", "Pacheco et al., Uncovering Coordinated Networks on Social Media, ICWSM 2021"],
      ["Large language model, zero shot", "Ask a language model for aspect and sentiment directly.", "Not run: no model behind this site", "Zhang et al., Sentiment Analysis in the Era of Large Language Models, 2023"]
    ].map(function (r) { return { cells: r }; }), "decide"));

    var disp = R.emotion.filter(function (z) { return z.e === "disappointment"; })[0], ang = R.emotion.filter(function (z) { return z.e === "anger" || z.e === "annoyance"; })[0], miss = TP.clusters.filter(function (c) { return c.none >= 50; });
    var cross = BU.sizes.filter(function (n, i) { return BU.tfidf[i].mean > BU.vectors[i].mean; })[0], photo = all.rows.filter(function (r) { return r.a === "Photo against reality"; })[0], price = all.rows.filter(function (r) { return r.a === "Price and value"; })[0], op = A.odds.filter(function (o) { return o.a === "Price and value"; })[0];
    K.findings(root, "The answer, and how far to trust it", [
      "Fix fit first. A complaint about " + top[0].a.toLowerCase() + " appears in " + num(top[0].neg, 0) + "% of reviews, and " + num(top[0].rec_neg, 0) + "% of those customers recommend the item against " + num(top[0].rec_else, 0) + "% of the rest. Holding the other complaints fixed, it goes with about " + num(top[0].lost, 0) + " of the " + num(R.n * R.not_rec / 100, 0) + " non-recommendations, " + num(top[0].lost_share, 0) + "%. " + top[1].a + ", " + top[2].a.toLowerCase() + " and " + top[3].a.toLowerCase() + " follow at " + num(top[1].lost_share, 0) + "%, " + num(top[2].lost_share, 0) + "% and " + num(top[3].lost_share, 0) + "%.",
      "The fit problem has a direction. " + num(F.all.large, 0) + "% of reviews say an item runs large and " + num(F.all.small, 0) + "% say it runs small. " + fitCost + ". That is a size-guide fix, product by product, and the table names the products.",
      "The photographs are a cheap win. " + num(photo.neg, 0) + "% of reviews say the item did not match its picture or the model wearing it, which is a problem with the page and not the garment. Price is seldom mentioned, in " + num(price.neg, 0) + "% of reviews, but when a customer does complain about it the odds of not recommending rise " + num(op.neg, 1) + " times.",
      "The plain model was the best one. TF-IDF with logistic regression reached an AUC of " + num(base.auc, 3) + " on products it had never seen, against " + num(vad.auc, 3) + " for the untrained word list" + (cnn && lstm ? ", " + num(cnn.auc, 3) + " for the convolutional network and " + num(lstm.auc, 3) + " for the LSTM. With " + num(R.split.train) + " training reviews there is not enough text for a network trained from scratch to beat counting words; a pretrained transformer would be the next thing to try, and could not be downloaded where this was built." : "."),
      "Labels matter less than expected at first, then more. With only 50 labelled reviews, word vectors learned from the unlabelled reviews scored " + num(v50.mean, 2) + " against " + num(b50.mean, 2) + " for words alone. From about " + num(cross) + " labels the plain word model is ahead, and it keeps improving to " + num(BU.tfidf[BU.tfidf.length - 1].mean, 3) + ". A team starting with no labels should pretrain on its own text. A team with ratings already has the labels.",
      "The words run out at three stars. Among three-star reviews, " + num(ST.three_not_rec, 0) + "% do not recommend, and the model separates them with an AUC of only " + num(ST.three_stance, 2) + ". Across the test set " + num(ST.pos_but_no.share, 0) + "% of customers who did not recommend wrote a review that reads as positive. Ask the recommend question; do not infer it from tone.",
      "Unhappy customers here are disappointed more than angry. Disappointment is detected in " + num(disp.no, 0) + "% of non-recommending reviews against " + num(disp.yes, 0) + "% of the rest" + (ang ? ", while " + ang.e + " appears in " + num(ang.no, 0) + "%" : "") + ". They wanted to like it. That argues for exchanges and better sizing advice over apologies.",
      "The lists missed things. Grouping the negative sentences with no lists found " + miss.length + " clusters that mostly match none of them, described by words such as " + miss.slice(0, 2).map(function (c) { return c.terms.slice(0, 3).join(", "); }).join("; and ") + ". Returns and dashed expectations are outcomes, not aspects, and a second pass would add them.",
      "How far to trust it. These are associations in reviews that customers chose to write, from one retailer, published in 2018 with each review cut at about 500 characters. Sentence scores come from a model trained on whole-review ratings, checked on " + num(R.sentence_check.n) + " one-sentence reviews (AUC " + num(R.sentence_check.model, 2) + ", against " + num(R.sentence_check.vader, 2) + " for the word list). Every sentence was scored by a model that had not seen its review. The aspect lists are mine and simple.",
      "Method: lab/reviews.py. Reviews were split by product, so the test reviews are of products no model saw. Settings were chosen on the dev split and the test split was scored once. Quoted sentences are real, drawn at random from those both scorers agree on, and none that states a height, weight or bra size is shown."
    ]);
    root.appendChild(h("p", { class: "fig-text muted" }, ["Data: Women's E-Commerce Clothing Reviews, Nick Brooks, 2018, released as CC0 public domain. The publisher replaced the retailer's name in the text. Steps follow ", h("a", { class: "link", href: "https://www.datarobot.com/blog/using-machine-learning-for-sentiment-analysis-a-deep-dive/", target: "_blank", rel: "noopener", text: "Using Machine Learning for Sentiment Analysis: a Deep Dive" }), " (DataRobot) and the papers named in the table."]));
    K.enhance(root);
  }

  window.Reviews = {
    mount: function (root, then) {
      var status = h("p", { class: "muted lab-status", text: "Loading the reviews." }); root.appendChild(status);
      Promise.all([K.loadScript("data/reviews-data.js"), K.loadScript("data/sentiment-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () { if (!root.isConnected) return; root.removeChild(status); build(root); if (then) then(); })
        .catch(function (e) { status.textContent = "The reviews could not load. Reload the page to try again."; if (window.console) console.error(e); });
    },
    _test: function (R) { M = prep(R); return { score: score, read: read }; }
  };
})();
