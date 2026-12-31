/* Two agent-orchestration studies from 2026, tested on this site's data (lab/orchestra.py, lab/switch.py). */
(function () {
  "use strict";
  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors, PINK = "#e24d8b", AQUA = "#00a888", VIOLET = "#9887ef", ICE = "#e4e8ff", token = 0, stopNow = null;
  var EX = { index: "Index holder", diversifier: "Diversifier", trend: "Trend rider", guard: "Trend guard", metals: "Metals holder", dips: "Dip buyer" };
  var WHAT = { index: "holds the S&P 500", diversifier: "holds all four markets at equal risk", trend: "goes long or short with the 12-month move", guard: "holds each market while its 50-day average is above its 200-day", metals: "holds gold and silver", dips: "buys short dips in the two share indices" };
  var COL = { index: "#7d92ff", diversifier: "#bd933c", trend: AQUA, guard: PINK, metals: VIOLET, dips: "#ffe7ae" };
  function signed(x, d) { return (x > 0 ? "+" : x < 0 ? "-" : "") + num(Math.abs(x), d); }
  function box(parent, hgt, title) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title || "" })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); parent.appendChild(c); b._t = c.firstChild; b._noPin = true; return b; }
  function month(d) { return new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }); }

  function build(root, mine) {
    var O = window.ORCH, D = O.decisions, E = O.experts, S = O.s2, G = O.g2, i = D.length - 1, playing = false, clock = window.ReplayClock(45), timer = null;
    root.appendChild(h("p", { class: "fig-text" }, ["The agent, after ", h("a", { class: "link", href: "https://arxiv.org/abs/2608.28252", target: "_blank", rel: "noopener", text: "Asadi and Safabakhsh (August 2026)" }),
      ": at each month-end it measures the state of the market, finds the 36 most similar month-ends in the past, and hands the whole book to the expert that did best in the months that followed them. Step through its " + D.length + " decisions."]));
    var play = h("button", { class: "mini-btn", type: "button", text: "Play the decisions" }), latest = h("button", { class: "mini-btn ghost", type: "button", text: "Latest decision" });
    var sl = UI.slider("or-month", "Month-end", 0, D.length - 1, 1, i, function (v) { return D[+v] ? D[+v].d : ""; });
    root.appendChild(h("div", { class: "filter fan-controls" }, [play, latest, sl.wrap]));
    var tiles = h("div", { class: "stats" }); root.appendChild(tiles);
    var g = h("div", { class: "plot-grid" }); root.appendChild(g);
    var bS = box(g, 300), bR = box(g, 300);
    var say = h("p", { class: "fig-text", "aria-live": "polite" }); root.appendChild(say);
    var bG = box(root, 400, "Growth of 100 after costs, " + O.first.slice(0, 7) + " to " + O.last.slice(0, 7) + ", log scale"), bT = box(root, 190, "Which expert ran the book, month by month");

    var LINES = [["selector", "The selector agent", C.GOLD_HI, 2.8], ["blend", "All six experts, equal shares", AQUA, 2], ["hold_sp", "S&P 500 held", PINK, 1.8], ["hold_four", "Four markets held", "#7d92ff", 1.4], ["record", "Expert with the best record", VIOLET, 1.2]];
    function cut(d) { var a = 0; while (a < O.dates.length && O.dates[a] <= d) a++; return a; }
    function drawGrowth() {
      var n = i >= D.length - 1 ? O.dates.length : Math.max(2, cut(D[Math.min(i + 1, D.length - 1)].d));
      K.plot(bG, LINES.map(function (l) { return { x: O.dates.slice(0, n), y: O.growth[l[0]].slice(0, n), name: l[1], mode: "lines", line: { color: l[2], width: l[3] }, hovertemplate: "%{y:.0f}<extra>" + l[1] + "</extra>" }; }),
        { uirevision: "g", xaxis: K.axis({ type: "date", range: [O.dates[0], O.dates[O.dates.length - 1]] }), yaxis: K.axis({ type: "log" }), margin: { r: 14 } });
    }
    function drawStrip() {
      K.plot(bT, E.map(function (e, k) { var q = D.filter(function (d, j) { return d.k === k && j <= i; }); return { type: "scatter", mode: "markers", x: q.map(function (d) { return d.d; }), y: q.map(function () { return EX[e]; }), name: EX[e], marker: { symbol: "square", size: 7, color: COL[e] }, hovertemplate: "%{x|%b %Y}: " + EX[e] + "<extra></extra>" }; }),
        { showlegend: false, uirevision: "s", xaxis: K.axis({ type: "date", range: [O.dates[0], O.dates[O.dates.length - 1]] }), yaxis: K.axis({ categoryorder: "array", categoryarray: E.map(function (e) { return EX[e]; }).reverse(), automargin: true, range: [-0.6, E.length - 0.4] }), margin: { l: 100, r: 14, t: 6, b: 30 } });
    }
    function bars(b, vals, k, unit, title, tip) {
      b._t.textContent = title;
      K.plot(b, [{ type: "bar", orientation: "h", y: E.map(function (e) { return EX[e]; }), x: vals, marker: { color: E.map(function (_, j) { return j === k ? C.GOLD_HI : "rgba(125,146,255,.45)"; }) }, text: vals.map(function (v) { return signed(v, 2) + unit; }), textposition: "auto", insidetextfont: { color: vals.map(function (_, j) { return j === k ? "#0a0d1c" : ICE; }) }, outsidetextfont: { color: ICE }, hovertemplate: "%{y}: %{text}" + tip + "<extra></extra>" }],
        { showlegend: false, yaxis: K.axis({ autorange: "reversed", automargin: true }), xaxis: K.axis({ zeroline: true }), margin: { l: 100, r: 14, t: 8, b: 30 } });
    }
    function draw(full) {
      var d = D[i], best = d.r.indexOf(Math.max.apply(null, d.r)), last = i === D.length - 1;
      tiles.textContent = "";
      [K.stat("Decision date", d.d, (i + 1) + " of " + D.length), K.stat("Book handed to", EX[E[d.k]], WHAT[E[d.k]]), K.stat("Its next month", signed(d.r[d.k], 1) + "%", "S&P 500 " + signed(d.sp, 1) + "%"), K.stat("Best expert was", EX[E[best]], signed(d.r[best], 1) + "%")].forEach(function (x) { tiles.appendChild(x); });
      bars(bS, d.s, d.k, "", "How each expert did after similar months", ", average over spread"); bars(bR, d.r, d.k, "%", last ? "The month that followed, to " + O.last : "The month that followed", "");
      say.textContent = "At the end of " + month(d.d) + " the closest matches were " + d.n.map(function (x) { return month(x + "-15"); }).join(", ") + ". Over the 36 most similar months the " + EX[E[d.k]].toLowerCase() + " had done best, so it ran the book." + (best === d.k ? " It was also the best choice in hindsight." : "");
      if (full !== false) { drawGrowth(); drawStrip(); }
    }
    function stop() { playing = false; play.textContent = "Play the decisions"; if (timer) { clearTimeout(timer); timer = null; } }
    function set(v) { i = v; sl.input.value = v; sl.set(v); }
    function tick() { if (mine !== token || !root.isConnected || !playing) return; if (i >= D.length - 1) { stop(); draw(); return; } set(Math.min(D.length - 1, i + Math.round(clock.step(D.length, 1)))); draw(i % 3 === 0 || i === D.length - 1); timer = setTimeout(tick, 170); }
    play.addEventListener("click", function () { if (playing) { stop(); draw(); return; } playing = true; play.textContent = "Pause"; clock.reset(); if (i >= D.length - 1) set(0); tick(); });
    latest.addEventListener("click", function () { stop(); set(D.length - 1); draw(); });
    sl.input.addEventListener("input", function () { stop(); set(+sl.input.value); draw(); });
    stopNow = stop; draw();

    function row(name, s, hot, b) { return { hot: hot, cells: [name, signed(s.sharpe, 2), signed(s.ret, 1) + "%", num(s.maxdd, 0) + "%"].concat(s.per.map(function (v) { return signed(v, 2); })).concat([b]) }; }
    var HEAD = ["", "Sharpe", "Return a year", "Worst fall"].concat(O.periods).concat(["Against the S&P 500"]);
    function vs(s, b) { return s.sharpe > b.sharpe ? "Ahead" : "Behind"; }
    var sA = K.fig(root, "Study one: the selector agent", "Four markets, six experts, 2 basis points on every trade including switches. Sharpe ratio is return per unit of risk; the three period columns are Sharpe ratios too.");
    sA.appendChild(K.table(HEAD, [["selector", "The selector agent"], ["blend", "All six experts, equal shares, no selector"], ["record", "The expert with the best record so far"], ["index", "Index holder alone, 10% volatility"], ["diversifier", "Diversifier alone"], ["trend", "Trend rider alone"], ["guard", "Trend guard alone"], ["metals", "Metals holder alone"], ["dips", "Dip buyer alone"], ["hold_four", "Buy and hold, four markets"]].map(function (r) { return row(r[1], S[r[0]], S[r[0]].sharpe > S.hold_sp.sharpe, vs(S[r[0]], S.hold_sp)); }).concat([row("Buy and hold, S&P 500", S.hold_sp, false, "The benchmark")])));
    var T = O.s1, G1 = O.g1;
    var sB = K.fig(root, "Study two: a team run by a program", "");
    sB.appendChild(h("p", { class: "fig-text" }, ["After ", h("a", { class: "link", href: "https://arxiv.org/abs/2612.23566", target: "_blank", rel: "noopener", text: "TradingTeam (Zhang, Meng and Fan, December 2026)" }),
      ". Nine specialists each report a signal, a confidence and a market state for 33 futures markets. A meta agent picks the team each month, a program of fixed operators combines their views, and a reflection agent changes the program only when a replay of the last five years supports it. It did not work here."]));
    sB.appendChild(K.table(HEAD, [["team", "The orchestrated team"], ["average", "The same nine specialists, averaged"], ["no_meta", "Without the meta agent"], ["no_operators", "Without the program's operators"], ["no_reflection", "Without the reflection agent"], ["best_single", "The single most trusted specialist"], ["trend", "Classic trend following"], ["hold_all", "Buy and hold, all 33 markets"]].map(function (r) { return row(r[1], T[r[0]], T[r[0]].sharpe > T.hold_sp.sharpe, vs(T[r[0]], T.hold_sp)); }).concat([row("Buy and hold, S&P 500", T.hold_sp, false, "The benchmark")])));
    function iv(g) { return signed(g.lo, 2) + " to " + signed(g.hi, 2); }
    K.findings(root, "What the two studies say", [
      "The selector agent beat the S&P 500 for the risk it took: Sharpe ratio " + num(S.selector.sharpe, 2) + " against " + num(S.hold_sp.sharpe, 2) + ", with a worst fall of " + num(S.selector.maxdd, 0) + "% against " + num(S.hold_sp.maxdd, 0) + "%. It made less money, " + signed(S.selector.ret, 1) + "% a year against " + signed(S.hold_sp.ret, 1) + "%. The 90% interval on the difference in Sharpe ratio is " + iv(G.hold_sp) + ", which includes zero, so this is encouraging and not proven.",
      "Most of that comes from having a team, not from choosing within it. Giving all six experts equal shares scored " + num(S.blend.sharpe, 2) + ", ahead of the selector, with a worst fall of " + num(S.blend.maxdd, 0) + "%. The selector's pick ranked " + num(O.rank, 2) + " out of six on average, where chance gives 3.50.",
      "Looking for similar conditions did beat the obvious alternative. Backing whichever expert had the best record so far scored " + num(S.record.sharpe, 2) + ", and the interval on that gap, " + iv(G.record) + ", stays just above zero. The selector also beat " + num(O.r2.beat, 0) + "% of " + O.r2.n + " versions that switched at random.",
      "The programmed team failed. It scored " + num(T.team.sharpe, 2) + " against " + num(T.average.sharpe, 2) + " for the same specialists simply averaged and " + num(T.hold_sp.sharpe, 2) + " for the S&P 500. Removing any one of its parts left it no worse. Trading costs across 33 leveraged markets take much of what the specialists earn.",
      "Two studies were tried and both are shown. Each design was written down and locked before its first result, run once and not adjusted. Showing only the better one would overstate it: with two attempts the chance of one looking good by luck is higher.",
      "What this does not test: the papers' agents are language models. Those cannot be replayed fairly over past years, because the models have read what happened next. Here the agents are explicit rules, so the test covers the way they are organised and nothing else. Before any real result was looked at, both were run on returns with random signs, where they earned nothing before costs or close to it after them.",
      "Method: lab/orchestra.py and lab/switch.py. The month shown last is still running. A backtest on historical data, not investment advice."
    ]);
    K.enhance(root);
  }
  window.Orchestration = {
    mount: function (root) {
      var mine = ++token, status = h("p", { class: "muted lab-status", text: "Loading the two studies." }); root.appendChild(status);
      Promise.all([K.loadScript("data/orchestration-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () { if (mine !== token || !root.isConnected) return; root.removeChild(status); build(root, mine); })
        .catch(function (e) { status.textContent = "The studies could not load. Reload the page to try again."; if (window.console) console.error(e); });
    },
    cleanup: function () { token++; if (stopNow) { stopNow(); stopNow = null; } }
  };
})();
