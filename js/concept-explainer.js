/* Contextual, computed teaching examples. Never rewrites page HTML or chart labels. */
(function () {
  "use strict";
  var observer = null, watchedRoot = null, enhancedRoots = [], debounce = null, dialog = null, returnFocus = null, current = null;
  var BLUE = "#91b1ff", GOLD = "#e8c87e", GREEN = "#78d1b8", PINK = "#ed91ae";
  var ignore = 'svg,canvas,pre,code,button,a,input,select,textarea,label,table,.plot,.js-plotly-plot,.ce-dialog,.ce-term-links,[data-concept-ignore],[role="status"],[aria-live],.tp-player,.stats,.yc-stats,.dl-result';
  function f(v, n) { return Number.isFinite(v) ? v.toFixed(n === undefined ? 2 : n) : "undefined"; }
  function sign(v, n) { return (v > 0 ? "+" : "") + f(v, n); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function e(tag, attrs, parent) { var node = document.createElement(tag); Object.keys(attrs || {}).forEach(function (k) { if (k === "text") node.textContent = attrs[k]; else node.setAttribute(k, attrs[k]); }); if (parent) parent.appendChild(node); return node; }
  function softmax(xs) { var max = Math.max.apply(null, xs), exp = xs.map(function (x) { return Math.exp(x - max); }), sum = exp.reduce(function (a, b) { return a + b; }, 0); return exp.map(function (v) { return v / sum; }); }
  function slider(key, label, min, max, step, value, suffix) { return { key: key, label: label, min: min, max: max, step: step, value: value, suffix: suffix || "" }; }
  var concepts = {
    attention: {
      title: "Attention", match: /\battention\b/i,
      definition: "Attention mixes information from several inputs. A query is compared with keys; softmax turns their compatibility scores into weights that sum to one. Those weights combine the values into an output.",
      task: "Make token B a better match, or change the value it carries. Compare weights with the resulting output.",
      controls: [slider("score", "Token B compatibility score", -2, 4, .1, 1.5), slider("value", "Value carried by token B", 0, 20, .5, 9)],
      limitation: "This is one synthetic attention head with three scalar values. Real transformers have vector values and many heads. A large attention weight is not proof of causal importance; test interventions and the rest of the model as well.",
      source: ["Vaswani et al. · Attention Is All You Need", "https://arxiv.org/abs/1706.03762"],
      compute: function (s) {
        var scores = [.4, s.score, -.2], weights = softmax(scores), values = [2, s.value, 6], out = weights.reduce(function (sum, w, i) { return sum + w * values[i]; }, 0);
        return { summary: "Token B receives " + f(weights[1] * 100, 1) + "% of the weight. The weighted output is " + f(out, 3) + ".", formula: "weights = softmax(scores); output = Σ weight × value. In scaled dot-product attention, scores = QKᵀ / √dₖ.",
          visual: { type: "bars", labels: ["Token A", "Token B", "Token C"], values: weights.map(function (w) { return w * 100; }), unit: "% weight", selected: 1 },
          headers: ["Input", "Score", "Weight", "Value", "Contribution"], rows: values.map(function (v, i) { return ["Token " + "ABC"[i], f(scores[i], 1), f(weights[i], 4), f(v, 1), f(weights[i] * v, 4)]; }), metrics: { sum: weights.reduce(function (a, b) { return a + b; }, 0), output: out } };
      }
    },
    bm25: {
      title: "BM25", match: /\bbm25\b/i,
      definition: "BM25 ranks passages using matching words. Rare words receive more weight, repeated matches have diminishing returns, and passage length is compared with the corpus average.",
      task: "Change repetition, passage length and how many passages contain the term. Watch the same formula produce a different score.",
      controls: [slider("count", "Occurrences in this passage (f)", 1, 12, 1, 3), slider("length", "Passage length (L), terms", 20, 200, 5, 60), slider("df", "Passages containing the term (df)", 1, 100, 1, 10)],
      limitation: "This is one query term in a synthetic 100-passage corpus, with average length 60. Scores rank passages within a query; they are not probabilities and should not be compared as confidence across different queries. Word matching can miss paraphrases.",
      source: ["Manning, Raghavan & Schütze · BM25", "https://nlp.stanford.edu/IR-book/html/htmledition/okapi-bm25-a-non-binary-model-1.html"],
      sourceExtra: ["Apache Lucene · the positive IDF variant used here", "https://lucene.apache.org/core/9_12_1/core/org/apache/lucene/search/similarities/BM25Similarity.html"],
      compute: function (s) {
        var idf = Math.log(1 + (100 - s.df + .5) / (s.df + .5)), lengthTerm = 1.5 * (.25 + .75 * s.length / 60);
        function score(count) { return idf * count * 2.5 / (count + lengthTerm); }
        return { summary: "The term contributes " + f(score(s.count), 4) + " BM25 points. IDF is " + f(idf, 3) + "; the length adjustment is " + f(lengthTerm, 3) + ".", formula: "IDF = ln(1 + (N − df + 0.5)/(df + 0.5)); score = IDF × 2.5f / [f + 1.5(0.25 + 0.75L/avgL)]. Here N=100, avgL=60, k₁=1.5, b=0.75.",
          visual: { type: "line", labels: Array.from({ length: 12 }, function (_, i) { return String(i + 1); }), values: Array.from({ length: 12 }, function (_, i) { return score(i + 1); }), unit: "BM25 score", xLabel: "Occurrences of the same term", selected: s.count - 1 },
          headers: ["Quantity", "Value"], rows: [["Term frequency f", s.count], ["Document frequency df / N", s.df + " / 100"], ["Length L / average L", s.length + " / 60"], ["Saturated term multiplier", f(2.5 * s.count / (s.count + lengthTerm), 4)]], metrics: { score: score(s.count), idf: idf } };
      }
    },
    confidence: {
      title: "Confidence and calibration", short: "Confidence", match: /\b(?:confidence|softmax)\b/i,
      definition: "A confidence score describes what a model reports, not automatically how often it is right. Some scores are softmax probabilities; other tasks use different scales. Calibration asks whether stated probabilities agree with observed correctness over comparable cases.",
      task: "Change the temperature of three synthetic logits. Compare the reported top probability with a labelled group of 100 example cases.",
      controls: [slider("margin", "Class A logit", 0, 5, .1, 2), slider("temperature", "Softmax temperature", .5, 3, .1, 1), slider("correct", "Correct in 100 similar cases", 0, 100, 1, 65)],
      limitation: "The 100-case outcome here is illustrative. Moving this slider does not calibrate a real model. Temperature must be fitted on suitable held-out calibration data and checked on fresh data; a softmax maximum can still be high on unfamiliar or malformed inputs.",
      source: ["Guo et al. · On Calibration of Modern Neural Networks", "https://proceedings.mlr.press/v70/guo17a.html"],
      compute: function (s) {
        var p = softmax([s.margin, 0, -.5].map(function (v) { return v / s.temperature; })), gap = p[0] * 100 - s.correct;
        return { summary: "Class A reports " + f(p[0] * 100, 1) + "%; the illustrative group's accuracy is " + s.correct + "%. Their gap is " + sign(gap, 1) + " percentage points.", formula: "p(class i) = exp(logitᵢ / T) / Σ exp(logitⱼ / T). Higher T softens probabilities without changing their ranking.",
          visual: { type: "bars", labels: ["Class A", "Class B", "Class C", "Group accuracy"], values: p.map(function (x) { return x * 100; }).concat([s.correct]), unit: "%", selected: 0 },
          headers: ["Quantity", "Value"], rows: [["Logits", s.margin + ", 0, −0.5"], ["Temperature", f(s.temperature, 1)], ["Illustrative observations", s.correct + " correct / 100"], ["Reported minus observed", sign(gap, 1) + " pp"]], metrics: { probabilities: p, gap: gap } };
      }
    },
    inversion: {
      title: "Yield-curve inversion", short: "Inversion", match: /\b(?:inversion(?:s)?|inverted|yield curve|yield-curve)\b/i,
      definition: "A yield spread is the longer-maturity yield minus the shorter-maturity yield. The pair is inverted when that spread is negative. One basis point is 0.01 percentage points.",
      task: "Set two illustrative Treasury yields. Cross zero and see the spread change sign.",
      controls: [slider("short", "Illustrative 3-month yield", 0, 8, .05, 4.8, "%"), slider("long", "Illustrative 10-year yield", 0, 8, .05, 4.2, "%")],
      limitation: "These sliders are synthetic rates, not market observations. An inversion is a descriptive signal for a chosen pair, not a guaranteed recession or bond return. Expectations, risk premia and other influences can affect the curve; the same long-minus-short convention must be used throughout.",
      source: ["New York Fed · yield-curve research FAQ", "https://www.newyorkfed.org/medialibrary/media/research/capital_markets/ycfaq.pdf#page=2"],
      compute: function (s) { var bp = (s.long - s.short) * 100; return { summary: "10y − 3m = " + sign(bp, 1) + " bp: " + (bp < -1e-8 ? "inverted" : bp > 1e-8 ? "upward sloping" : "flat") + ".", formula: "Spread in bp = (long yield % − short yield %) × 100 = (" + f(s.long) + " − " + f(s.short) + ") × 100.",
        visual: { type: "line", labels: ["3 months", "10 years"], values: [s.short, s.long], unit: "Yield %", xLabel: "Two selected maturities; intervening rates are not modelled", selected: 1 }, headers: ["Quantity", "Value"], rows: [["Short maturity", f(s.short) + "%"], ["Long maturity", f(s.long) + "%"], ["Long minus short", sign(s.long - s.short) + " percentage points"], ["Same spread", sign(bp, 1) + " basis points"]], metrics: { spread: bp, inverted: bp < -1e-8 } }; }
    },
    tfidf: {
      title: "TF-IDF and cosine", short: "TF-IDF", match: /\btf[\s-]?idf\b/i,
      definition: "Term frequency (TF) counts appearances in a passage. Inverse document frequency (IDF) downweights terms found in many passages. Cosine compares the directions of weighted vectors after dividing by their lengths.",
      task: "Change how rare the query word is and how much unrelated weighted text the passage carries.",
      controls: [slider("tf", "Query-word occurrences", 1, 10, 1, 2), slider("df", "Passages containing the word", 1, 100, 1, 20), slider("other", "Other weighted text (vector coordinate)", 0, 10, .25, 3)],
      limitation: "This is a synthetic two-coordinate example with N=100, not the site's complete corpus. TF-IDF needs lexical overlap; synonyms can have none. The site's evaluator omits the constant query norm from its ranking score; rankings for that query are unchanged, but that raw score is not itself bounded by one.",
      source: ["Manning, Raghavan & Schütze · queries as vectors", "https://nlp.stanford.edu/IR-book/html/htmledition/queries-as-vectors-1.html"],
      compute: function (s) { var idf = Math.log(100 / s.df), weight = s.tf * idf, norm = Math.sqrt(weight * weight + s.other * s.other), cosine = idf > 0 && norm > 0 ? weight / norm : null; return {
        summary: "IDF = " + f(idf, 3) + "; passage match weight = " + f(weight, 3) + ". " + (cosine === null ? "The query has zero weight, so cosine is undefined." : "Cosine similarity = " + f(cosine, 4) + "."), formula: "IDF = ln(N/df); query q=[IDF,0]; passage d=[TF×IDF,other]; cosine=(q·d)/(‖q‖‖d‖).",
        visual: { type: "bars", labels: ["Query weight", "Passage match", "Passage other"], values: [idf, weight, s.other], unit: "Weighted coordinate", selected: 1 }, headers: ["Quantity", "Value"], rows: [["IDF = ln(100/df)", f(idf, 5)], ["Passage vector", "[" + f(weight, 3) + ", " + f(s.other, 3) + "]"], ["Passage norm", f(norm, 4)], ["Cosine", cosine === null ? "Undefined: zero query vector" : f(cosine, 5)]], metrics: { cosine: cosine, idf: idf } }; }
    },
    topk: {
      title: "Top k and hit rate", short: "Top k", match: /\btop[ -]?(?:k|[135])\b|\bhit rate\b/i,
      definition: "Top k is the maximum number of highest-ranked passages returned. A retrieval hit means at least one of them is labelled relevant. Hit rate divides the number of hit queries by the number of evaluated answerable queries.",
      task: "Increase k for five example queries whose first relevant passages are ranked 1, 2, 4, absent and 6.",
      controls: [slider("k", "Maximum passages returned (k)", 1, 6, 1, 3)],
      limitation: "These five rankings are invented for explanation. A retrieval hit does not measure whether a generated answer is correct or supported. More context can increase cost and distraction. A retriever may return fewer than k passages when too few have a positive score.",
      source: ["Manning, Raghavan & Schütze · ranked retrieval", "https://nlp.stanford.edu/IR-book/html/htmledition/queries-as-vectors-1.html"],
      compute: function (s) { var ranks = [1, 2, 4, null, 6], hit = ranks.filter(function (r) { return r !== null && r <= s.k; }).length; return {
        summary: "At top " + s.k + ", " + hit + " of 5 example queries are hits: " + f(hit / 5 * 100, 0) + "%. A query with no retrieved relevant passage remains a miss.", formula: "Hit rate@k = count(queries with first relevant rank ≤ k) / count(answerable evaluated queries).",
        visual: { type: "line", labels: ["1", "2", "3", "4", "5", "6"], values: [20, 40, 40, 60, 60, 80], unit: "Hit rate %", xLabel: "k · passages returned", selected: s.k - 1 }, headers: ["Example query", "First relevant rank", "Result at this k"], rows: ranks.map(function (r, i) { return ["Q" + (i + 1), r === null ? "Not retrieved" : r, r !== null && r <= s.k ? "Hit" : "Miss"]; }), metrics: { hits: hit, rate: hit / 5 } }; }
    },
    sharpe: {
      title: "Sharpe ratio", short: "Sharpe", match: /\bsharpe\b/i,
      definition: "The Sharpe ratio divides average excess return by the standard deviation of those excess returns over the same period. It summarizes reward relative to variability, rather than measuring the size of a worst loss.",
      task: "Change assumed monthly excess-return moments and a fixed monthly cost. Compare the resulting gross and net ratios.",
      controls: [slider("mean", "Mean monthly excess return", -.5, 2, .05, .8, "%"), slider("sd", "Monthly standard deviation", .5, 8, .1, 3, "%"), slider("cost", "Fixed monthly cost", 0, 100, 5, 10, " bp")],
      limitation: "This calculation uses synthetic assumptions, not investment evidence. Multiplying a monthly ratio by √12 assumes the relevant monthly returns are uncorrelated and comparable; serial dependence can invalidate it. Historical Sharpe is uncertain and does not promise future returns. Variable costs may also change volatility.",
      source: ["William F. Sharpe · The Sharpe Ratio", "https://web.stanford.edu/~wfsharpe/art/sr/sr.htm"],
      compute: function (s) { var net = s.mean - s.cost / 100, grossSR = s.mean / s.sd, netSR = net / s.sd; return { summary: "Fixed costs reduce monthly mean excess return from " + f(s.mean) + "% to " + f(net) + "%. Illustrative annualized Sharpe changes from " + f(grossSR * Math.sqrt(12)) + " to " + f(netSR * Math.sqrt(12)) + ".", formula: "Monthly Sharpe = mean(excess returns) / SD(excess returns). Under the stated independence assumption: annualized ≈ monthly × √12. Here cost in percentage points = bp / 100.",
        visual: { type: "bars", labels: ["Gross monthly", "Net monthly", "Gross annualized", "Net annualized"], values: [grossSR, netSR, grossSR * Math.sqrt(12), netSR * Math.sqrt(12)], unit: "Ratio", selected: 3 }, headers: ["Quantity", "Value"], rows: [["Gross monthly mean", f(s.mean) + "% above the benchmark/cash return"], ["Fixed monthly cost", s.cost + " bp = " + f(s.cost / 100) + " pp"], ["Net monthly mean", f(net) + "%"], ["Monthly standard deviation", f(s.sd) + "%"]], metrics: { gross: grossSR, net: netSR } }; }
    },
    drawdown: {
      title: "Drawdown", match: /\bdrawdown\b|\bpeak.to.trough\b/i,
      definition: "Drawdown measures how far a value is below its previous running peak. Maximum drawdown is the deepest such decline within the observed path. It depends on the sequence of returns, not just their average.",
      task: "Apply a loss after a peak of 120, then a recovery return from the lower base. Notice why equal loss and gain percentages do not cancel.",
      controls: [slider("loss", "Fall from the peak", 0, 60, 1, 25, "%"), slider("recovery", "Gain after the fall", 0, 80, 1, 20, "%")],
      limitation: "This five-point synthetic path is an arithmetic illustration. Real drawdown depends on sampling frequency, valuation conventions, fees and the full path. The worst historical decline is not a ceiling on future losses.",
      source: ["CFA Institute · peak-to-trough drawdown methodology", "https://www.cfainstitute.org/sites/default/files/-/media/documents/book/rf-publication/2009/rf-v2009-n5-18-pdf.pdf#page=167"],
      compute: function (s) { var trough = 120 * (1 - s.loss / 100), path = [100, 110, 120, trough, trough * (1 + s.recovery / 100)], peak = 0, peaks = [], dd = path.map(function (v) { peak = Math.max(peak, v); peaks.push(peak); return (v / peak - 1) * 100; }), needed = (120 / trough - 1) * 100; return {
        summary: "Maximum drawdown is " + f(Math.min.apply(null, dd), 1) + "%. After the chosen recovery the value is " + f(path[4], 1) + ". Recovering the original loss requires a " + f(needed, 1) + "% gain from the trough.", formula: "Drawdownₜ = (valueₜ / running peakₜ − 1) × 100%. Required recovery gain = 1/(1 − loss) − 1.",
        visual: { type: "line", labels: ["Start", "Rise", "Peak", "Fall", "Recover"], values: path, second: peaks, unit: "Indexed value", xLabel: "Gold: value · blue dashed: running peak", selected: 3 }, headers: ["Step", "Value", "Running peak", "Drawdown"], rows: path.map(function (v, i) { return [i, f(v, 2), f(peaks[i], 2), f(dd[i], 1) + "%"]; }), metrics: { max: Math.min.apply(null, dd), needed: needed, path: path } }; }
    },
    interval: {
      title: "Forecast intervals and uncertainty", short: "Forecast intervals", match: /\b(?:forecast|prediction|confidence)\s+(?:interval|band)|\buncertainty\b|\bconformal\b/i,
      definition: "A prediction interval gives a range for a future observation. Its nominal coverage describes the target frequency of covering outcomes under the method's assumptions. It differs from a confidence interval for an estimated mean or parameter.",
      task: "Change a synthetic forecast, assumed error scale and nominal coverage. Count how many of 20 fixed illustrative outcomes fall inside the resulting interval.",
      controls: [slider("forecast", "Point forecast", 80, 120, 1, 100), slider("sigma", "Assumed forecast-error standard deviation", 2, 20, 1, 8), { key: "coverage", label: "Nominal normal interval", value: 90, options: [[80, "80%"], [90, "90%"], [95, "95%"]] }],
      limitation: "This is a normal-error interval with synthetic observations; no model is fitted and no coverage guarantee is established. Wider intervals are easier to cover but less precise. Bias, changing conditions, dependence and non-normal tails can defeat nominal coverage; evaluate the method on appropriate held-out forecasts.",
      source: ["Hyndman & Athanasopoulos · prediction intervals", "https://otexts.com/fpp3/toolbox.html#distributional-forecasts-and-prediction-intervals"],
      compute: function (s) { var z = { 80: 1.2815515655, 90: 1.644853627, 95: 1.959963985 }[s.coverage], lo = s.forecast - z * s.sigma, hi = s.forecast + z * s.sigma, obs = [86, 91, 93, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 106, 108, 110, 113, 116, 122, 130], covered = obs.filter(function (v) { return v >= lo && v <= hi; }).length; return {
        summary: "The " + s.coverage + "% nominal interval is [" + f(lo, 1) + ", " + f(hi, 1) + "]. It covers " + covered + "/20 illustrative outcomes (" + f(covered / 20 * 100, 0) + "%), with width " + f(hi - lo, 1) + ".", formula: "Normal-error prediction interval = point forecast ± z × assumed forecast-error SD. Here z = " + f(z, 4) + ". Nominal coverage and observed coverage are different quantities.",
        visual: { type: "interval", lo: lo, hi: hi, centre: s.forecast, values: obs, unit: "Outcome value" }, headers: ["Quantity", "Value"], rows: [["Lower / upper endpoint", f(lo, 3) + " / " + f(hi, 3)], ["Interval width", f(hi - lo, 3)], ["Nominal coverage", s.coverage + "%"], ["Observed in this synthetic set", covered + " / 20 = " + f(covered * 5, 0) + "%"]], metrics: { lower: lo, upper: hi, covered: covered } }; }
    }
  };
  function defaults(id) { var state = {}; concepts[id].controls.forEach(function (c) { state[c.key] = c.value; }); return state; }
  function calculate(id, input) { if (!concepts[id]) throw new Error("Unknown concept"); return concepts[id].compute(Object.assign(defaults(id), input || {})); }
  function style() { if (!document.querySelector('link[href="css/concept-explainer.css"]')) e("link", { rel: "stylesheet", href: "css/concept-explainer.css" }, document.head); }
  function chart(visual, summary) {
    var w = 640, h = 270, left = 58, right = 608, top = 25, bottom = 210, values = visual.values || [], extra = visual.second || [];
    var min = Math.min.apply(null, [0].concat(values, extra)), max = Math.max.apply(null, [1].concat(values, extra));
    if (visual.type === "line" && Math.min.apply(null, values) > 20) min = Math.min.apply(null, values.concat(extra)) * .88;
    var pad = Math.max((max - min) * .12, .05); max += pad; if (min < 0) min -= pad;
    function y(v) { return bottom - (v - min) / (max - min) * (bottom - top); }
    function x(i) { return left + i / Math.max(1, values.length - 1) * (right - left); }
    var out = '<svg viewBox="0 0 640 270" role="img" aria-label="' + esc(summary) + '">';
    if (visual.type === "interval") {
      var lo = Math.min(65, visual.lo - 5), hi = Math.max(145, visual.hi + 5), sx = function (v) { return left + (v - lo) / (hi - lo) * (right - left); };
      out += '<rect x="' + sx(visual.lo) + '" y="45" width="' + (sx(visual.hi) - sx(visual.lo)) + '" height="145" fill="rgba(145,177,255,.15)" stroke="' + BLUE + '"/><line x1="' + sx(visual.centre) + '" x2="' + sx(visual.centre) + '" y1="35" y2="200" stroke="' + GOLD + '" stroke-width="2"/>';
      values.forEach(function (v, i) { out += '<circle cx="' + sx(v) + '" cy="' + (75 + i % 4 * 27) + '" r="6" fill="' + (v >= visual.lo && v <= visual.hi ? GREEN : PINK) + '"><title>Outcome ' + v + '</title></circle>'; });
      for (var t = 0; t <= 4; t++) { var v = lo + (hi - lo) * t / 4; out += '<text x="' + sx(v) + '" y="228" text-anchor="middle">' + f(v, 0) + '</text>'; }
      return out + '<text x="320" y="255" text-anchor="middle">Band: prediction interval · green: inside · pink: outside</text></svg>';
    }
    for (var i = 0; i <= 4; i++) { var v = min + (max - min) * i / 4; out += '<line x1="58" x2="608" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#2f3b54"/><text x="48" y="' + (y(v) + 4) + '" text-anchor="end">' + f(v, max > 20 ? 0 : 2) + '</text>'; }
    out += '<text x="58" y="15">' + esc(visual.unit) + '</text>';
    if (min < 0) out += '<line x1="58" x2="608" y1="' + y(0) + '" y2="' + y(0) + '" stroke="#b2c1db"/>';
    if (visual.type === "bars") {
      var step = (right - left) / values.length;
      values.forEach(function (v, i) { var xx = left + i * step + step * .2, width = step * .6; out += '<rect x="' + xx + '" y="' + Math.min(y(v), y(0)) + '" width="' + width + '" height="' + Math.max(1, Math.abs(y(v) - y(0))) + '" fill="' + (i === visual.selected ? GOLD : BLUE) + '"/><text x="' + (xx + width / 2) + '" y="' + (v >= 0 ? y(v) - 8 : y(v) + 15) + '" text-anchor="middle">' + f(v, max > 20 ? 1 : 3) + '</text><text x="' + (xx + width / 2) + '" y="239" text-anchor="middle">' + esc(visual.labels[i]) + '</text>'; });
    } else {
      if (extra.length) out += '<polyline points="' + extra.map(function (v, i) { return x(i) + ',' + y(v); }).join(' ') + '" fill="none" stroke="' + BLUE + '" stroke-width="2" stroke-dasharray="5 4"/>';
      out += '<polyline points="' + values.map(function (v, i) { return x(i) + ',' + y(v); }).join(' ') + '" fill="none" stroke="' + GOLD + '" stroke-width="2.5"/>';
      values.forEach(function (v, i) { out += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="' + (i === visual.selected ? 6 : 3) + '" fill="' + (i === visual.selected ? GOLD : BLUE) + '"><title>' + esc(visual.labels[i]) + ': ' + f(v, 3) + '</title></circle><text x="' + x(i) + '" y="234" text-anchor="' + (i === 0 ? "start" : i === values.length - 1 ? "end" : "middle") + '">' + esc(visual.labels[i]) + '</text>'; });
      out += '<text x="333" y="260" text-anchor="middle">' + esc(visual.xLabel || "") + '</text>';
    }
    return out + '</svg>';
  }
  function close() {
    if (!dialog) return;
    if (dialog.open && typeof dialog.close === "function") dialog.close(); else dialog.removeAttribute("open");
    current = null;
    if (returnFocus && returnFocus.isConnected && returnFocus.focus) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  }
  function ensureDialog() {
    style(); if (dialog) return;
    dialog = e("dialog", { class: "ce-dialog", "aria-labelledby": "ce-title", "aria-describedby": "ce-definition" }, document.body);
    dialog.addEventListener("cancel", function (event) { event.preventDefault(); close(); });
    dialog.addEventListener("click", function (event) { if (event.target !== dialog) return; var r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close(); });
    dialog.addEventListener("keydown", function (event) {
      if (event.key === "Escape") { event.preventDefault(); close(); return; }
      if (event.key !== "Tab") return;
      var focusable = Array.from(dialog.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),a[href],[tabindex="0"]')).filter(function (n) { return n.getClientRects().length; }), first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
  }
  function open(id, trigger) {
    if (!concepts[id]) return false;
    ensureDialog(); if (!dialog.open) returnFocus = trigger || document.activeElement;
    current = id; var concept = concepts[id], state = defaults(id);
    dialog.innerHTML = '<header class="ce-header"><div><p>Explore a concept · computed teaching example</p><h2 id="ce-title">' + esc(concept.title) + '</h2></div><button type="button" class="ce-close" aria-label="Close concept explanation">Close ×</button></header>' +
      '<div class="ce-body"><p id="ce-definition" class="ce-definition">' + esc(concept.definition) + '</p><p class="ce-task">' + esc(concept.task) + '</p><div class="ce-workbench"><div class="ce-controls"></div><div class="ce-results"><p class="ce-summary" role="status" aria-live="polite"></p><div class="ce-chart"></div></div></div><code class="ce-formula"></code><details class="ce-numbers"><summary>Inspect the calculated numbers</summary><div class="ce-table-scroll" tabindex="0" role="region" aria-label="Calculated example numbers"></div></details><p class="ce-limitation"><strong>What this does and does not show.</strong> ' + esc(concept.limitation) + '</p><p class="ce-source">Primary reference: <a href="' + esc(concept.source[1]) + '" target="_blank" rel="noopener">' + esc(concept.source[0]) + '</a>' + (concept.sourceExtra ? ' · <a href="' + esc(concept.sourceExtra[1]) + '" target="_blank" rel="noopener">' + esc(concept.sourceExtra[0]) + '</a>' : '') + '</p><p class="ce-footnote">All values in this explorer are public definitions or synthetic examples. Moving a slider changes this example; it does not change the model or historical results on the page.</p></div>';
    dialog.dataset.concept = id; dialog.querySelector(".ce-close").onclick = close;
    var controls = dialog.querySelector(".ce-controls"), outputs = {};
    concept.controls.forEach(function (control) {
      var label = e("label", {}, controls), heading = e("span", { text: control.label }, label), input;
      if (control.options) { input = e("select", { "aria-label": control.label, "data-concept-control": control.key }, label); control.options.forEach(function (option) { e("option", { value: option[0], text: option[1] }, input); }); input.value = String(control.value); }
      else { outputs[control.key] = e("output", {}, heading); input = e("input", { type: "range", min: control.min, max: control.max, step: control.step, value: control.value, "aria-label": control.label, "data-concept-control": control.key }, label); }
      input.addEventListener("input", function () { var v = Number(this.value); if (!Number.isFinite(v)) return; state[control.key] = control.options ? v : Math.max(control.min, Math.min(control.max, v)); render(); });
    });
    function render() {
      if (current !== id) return;
      var result = calculate(id, state);
      concept.controls.forEach(function (c) { if (outputs[c.key]) outputs[c.key].textContent = f(state[c.key], c.step < 1 ? c.step < .1 ? 2 : 1 : 0) + c.suffix; });
      dialog.querySelector(".ce-summary").textContent = result.summary; dialog.querySelector(".ce-formula").textContent = result.formula; dialog.querySelector(".ce-chart").innerHTML = chart(result.visual, result.summary);
      dialog.querySelector(".ce-table-scroll").innerHTML = '<table><thead><tr>' + result.headers.map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join("") + '</tr></thead><tbody>' + result.rows.map(function (r) { return '<tr>' + r.map(function (v, i) { return '<' + (i ? 'td' : 'th scope="row"') + '>' + esc(v) + '</' + (i ? 'td' : 'th') + '>'; }).join("") + '</tr>'; }).join("") + '</tbody></table>';
    }
    render(); if (!dialog.open) { if (dialog.showModal) dialog.showModal(); else { dialog.setAttribute("open", ""); dialog.setAttribute("role", "dialog"); dialog.setAttribute("aria-modal", "true"); } }
    dialog.querySelector(".ce-close").focus(); return true;
  }
  function eligible(node) {
    if (!node || node.closest(ignore) || node.closest('details:not([open]),[hidden],[aria-hidden="true"]')) return false;
    var text = node.textContent.trim(); return text.length >= 3 && text.length <= 1500;
  }
  function enhance(root) {
    root = root || document.querySelector("main"); if (!root || !root.querySelectorAll) return 0;
    if (enhancedRoots.indexOf(root) < 0) enhancedRoots.push(root);
    var candidates = Array.from(root.querySelectorAll("h1,h2,h3,h4,p,figcaption")), added = 0;
    candidates = candidates.filter(eligible); candidates.sort(function (a, b) { return (/^H/.test(a.tagName) ? 0 : 1) - (/^H/.test(b.tagName) ? 0 : 1); });
    Object.keys(concepts).forEach(function (id) {
      if (root.querySelector('.ce-trigger[data-concept="' + id + '"]')) return;
      var concept = concepts[id], target = candidates.find(function (node) {
        var text = node.textContent;
        if (!concept.match.test(text)) return false;
        if (id === "confidence" && /\bconfidence\s+(?:interval|band|range)/i.test(text) && !/\b(?:softmax|classifier|classification)/i.test(text)) return false;
        if (id === "topk" && !/\b(?:retriev|passage|hit rate|top[ -]?k)/i.test(text)) return false;
        var tray = node.nextElementSibling; return !tray || !tray.classList.contains("ce-term-links") || tray.children.length < 2;
      });
      if (!target) return;
      var tray = target.nextElementSibling;
      if (!tray || !tray.classList.contains("ce-term-links")) { tray = e("span", { class: "ce-term-links", "data-concept-ignore": "true" }); target.insertAdjacentElement("afterend", tray); }
      var button = e("button", { type: "button", class: "ce-trigger", "data-concept": id, "aria-haspopup": "dialog", "aria-label": "Explore " + concept.title, text: "Explore " + (concept.short || concept.title) + " ↗" }, tray);
      button.addEventListener("click", function () { open(id, button); }); added++;
    });
    if (added) style(); return added;
  }
  function observe(root) {
    if (observer) observer.disconnect(); clearTimeout(debounce); watchedRoot = root || document.querySelector("main"); if (!watchedRoot) return;
    enhance(watchedRoot);
    observer = new MutationObserver(function (mutations) {
      var useful = mutations.some(function (m) {
        var target = m.target.nodeType === 1 ? m.target : m.target.parentElement; if (!target || target.closest(ignore)) return false;
        return m.type === "characterData" || Array.from(m.addedNodes).some(function (n) { return n.nodeType === 1 && !n.matches(".ce-term-links,.ce-dialog,svg,canvas,script,style") || n.nodeType === 3 && n.textContent.trim(); });
      });
      if (!useful) return; clearTimeout(debounce); debounce = setTimeout(function () { if (watchedRoot && watchedRoot.isConnected) enhance(watchedRoot); }, 220);
    });
    observer.observe(watchedRoot, { subtree: true, childList: true, characterData: true });
    return cleanup;
  }
  function cleanup() {
    if (observer) observer.disconnect(); observer = null; clearTimeout(debounce); debounce = null; close();
    if (dialog) dialog.remove(); dialog = null; current = null;
    enhancedRoots.forEach(function (root) { root.querySelectorAll(".ce-term-links").forEach(function (node) { node.remove(); }); }); enhancedRoots = []; watchedRoot = null;
  }
  window.ConceptExplainer = { enhance: enhance, observe: observe, open: open, close: close, cleanup: cleanup, calculate: calculate, terms: concepts };
})();
