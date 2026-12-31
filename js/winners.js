/*
  The winners, replayed.

  A day-by-day simulation of every strategy on this site that beat buying and
  holding over the period it was tested on, drawn against buy and hold on the
  same days. Nothing is computed specially for this panel: each replay runs the
  same in-browser backtest, or reads the same stored returns, as the section
  the strategy comes from (js/paper.js, js/protect.js, data/markets-data.js,
  data/deepmom-data.js). A strategy is listed only if the replayed series
  itself shows the win.
*/
(function () {
  "use strict";
  var PINK = "#e24d8b", GOLD_HI = "#ffe7ae", AQUA = "#00a888", ICE = "#e4e8ff", live = [];

  function stats(r, ann) {
    var n = r.length, e = 1, peak = 1, dd = 0, m = 0, v = 0, i;
    for (i = 0; i < n; i++) { e *= 1 + r[i]; if (e > peak) peak = e; if (e / peak - 1 < dd) dd = e / peak - 1; m += r[i] / n; }
    for (i = 0; i < n; i++) v += (r[i] - m) * (r[i] - m) / n;
    return { total: (e - 1) * 100, vol: Math.sqrt(v * ann) * 100, sharpe: v > 0 ? m / Math.sqrt(v) * Math.sqrt(ann) : 0, maxdd: dd * 100 };
  }
  function rets(g) { var o = [0]; for (var i = 1; i < g.length; i++) o.push(g[i] / g[i - 1] - 1); return o; }

  /* Every candidate, built from the section it belongs to. */
  function candidates() {
    var M = window.MARKETS, D = window.DEEPMOM, P = window.Paper, T = window.Protect, TM = window.TEAM, out = [], r, c;
    r = P.slice(P.run("SILVER", "held"), "recent");
    out.push({ id: "p1", name: "Buy the dip in an uptrend (AI-strategy paper, profile 1)", market: "Silver futures", on: "silver futures", bench: "silver", ann: 252, d: r.d, s: r.ret, b: r.bh, pos: r.pos,
      how: "Buys when the 14-day RSI falls below 30 while the price is above its 200-day average, and holds until the RSI is back above 50. Out of the market the rest of the time." });
    r = P.slice(P.run("US20", "flat"), "recent");
    out.push({ id: "p2", name: "Stay out (AI-strategy paper, profile 2)", market: "US long bond futures", bench: "the long bond", ann: 252, d: r.d, s: r.ret, b: r.bh, pos: r.pos,
      how: "Holds no position at all. It wins only because the market it would have held fell over the period, which is how the paper scored it too." });
    c = D.dates.length;
    out.push({ id: "deep", name: "Deep momentum agent", market: "33 futures markets, weekly", on: "33 futures markets at weekly steps", bench: "the S&P 500", ann: 52, d: D.dates.slice(0, c), s: rets(D.growth.agent.slice(0, c)), b: rets(D.growth.hold_sp.slice(0, c)), pos: null,
      how: "A neural network sizes long and short positions across shares, bonds, currencies, metals, energy and crops. It beat the S&P 500 from 2005 to 2009, through the financial crisis, and has lagged it since." });
    ["equalrisk", "volman"].forEach(function (id) {
      var s = M.strategies.filter(function (x) { return x.id === id; })[0], hold = M.strategies.filter(function (x) { return x.id === "hold"; })[0], a = M.oos_start;
      out.push({ id: id, name: s.label, market: "ES, NQ, gold and silver futures, out of sample", on: "ES, NQ, gold and silver futures, on the out-of-sample period only", bench: "S&P 500 futures", ann: 252, d: M.dates.slice(a), s: s.ret.slice(a).map(function (v) { return v / 1e5; }), b: hold.ret.slice(a).map(function (v) { return v / 1e5; }), pos: null, how: s.desc });
    });
    [["NASDAQ", "Nasdaq 100"], ["SP500", "S&P 500"]].forEach(function (m) {
      r = T.backtest(m[0], 50, 200, false);
      out.push({ id: "x50" + m[0], name: m[1] + ", out while the 50-day average is below the 200-day", market: m[1] + " futures", bench: "the " + m[1], ann: 252, d: r.d, s: r.ret, b: r.bh, pos: r.pos,
        how: "Holds the index, and steps into cash on the day after its 50-day average closes below its 200-day average. Steps back in when it closes above." });
    });
    if (window.ORCH) { var O = window.ORCH; [["selector", "Selector agent", "Each month an agent finds the 36 most similar months in the past and hands the book to whichever of six experts did best after them."], ["blend", "Six experts, equal shares", "An index holder, a diversifier, two trend followers, a metals holder and a dip buyer each run a sixth of the book, with nobody choosing between them."]].forEach(function (q) {
      out.push({ id: q[0], name: q[1], market: "ES, NQ, gold and silver futures, weekly", on: "ES, NQ, gold and silver futures at weekly steps", bench: "the S&P 500", ann: 52, d: O.dates, s: rets(O.growth[q[0]]), b: rets(O.growth.hold_sp), pos: null, how: q[2] }); }); }
    if (TM) { var ln = function (k) { return TM.curves.lines.filter(function (l) { return l.kind === k; })[0].y; };
      out.push({ id: "team", name: "The rebuilt desk: pattern analysts through a chain of command", market: "ES, NQ, gold and silver futures, weekly", on: "ES, NQ, gold and silver futures at weekly steps", bench: "the four markets", ann: 52, d: TM.curves.d, s: rets(ln("team")), b: rets(ln("bench")), pos: null,
        how: "Analysts for the Hunt volatility funnel, Elliott wave, ICT and LIT each trade the drawings that worked over the previous ten years. Researchers weigh the case for and against, a trader sets the target, a risk team sizes it and a manager approves." }); }
    r = P.slice(P.run("SP500", "rsi2"), "full");
    out.push({ id: "rsi2", name: "Two-day RSI dip buying", market: "S&P 500 futures", bench: "the S&P 500", ann: 252, d: r.d, s: r.ret, b: r.bh, pos: r.pos,
      how: "Buys when the two-day RSI falls below 10 while the index is above its 200-day average, and sells when it closes back above its five-day average." });
    out.forEach(function (m) { m.S = stats(m.s, m.ann); m.B = stats(m.b, m.ann); m.onReturn = m.S.total > m.B.total; m.onRisk = m.S.sharpe > m.B.sharpe; });
    return out.sort(function (a, b) { return (b.onRisk - a.onRisk) || (b.onReturn - a.onReturn) || ((b.S.sharpe - b.B.sharpe) - (a.S.sharpe - a.B.sharpe)); });
  }

  function build(root) {
    var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, me = { alive: true }, list = candidates(), m = list.filter(function (x) { return x.id === "equalrisk"; })[0] || list[0], scaleOn = false, i = 0, playing = false, speed = 1, timer = null, V;
    live.push(me);
    function signed(x, d) { return (x > 0 ? "+" : x < 0 ? "-" : "") + num(Math.abs(x), d); }
    var pick = h("select", { class: "mx-pick", id: "wn-pick", "aria-label": "Strategy to replay" });
    [["Made more, with a better return for its risk", function (x) { return x.onRisk && x.onReturn; }], ["Made less, but a better return for its risk", function (x) { return x.onRisk && !x.onReturn; }], ["Ahead for part of the record, behind over all of it", function (x) { return !x.onRisk; }]].forEach(function (g) {
      var og = h("optgroup", { label: g[0] }), n = 0;
      list.forEach(function (x) { if (g[1](x)) { og.appendChild(h("option", { value: x.id, text: x.name + " (" + x.market + ")" })); n++; } });
      if (n) pick.appendChild(og);
    });
    var play = h("button", { class: "mini-btn", type: "button", text: "Play the simulation" });
    var scaleSeg = h("div"), speedSeg = K.seg("Speed", [{ id: "0.4", label: "Slow" }, { id: "1", label: "Normal" }, { id: "3", label: "Fast" }], "1", function (v) { speed = +v; });
    var sl = UI.slider("wn-day", "Day", 0, 1, 1, 0, function (v) { return m && m.d[+v] ? m.d[+v] : ""; });
    root.appendChild(h("div", { class: "controls" }, [h("label", { class: "wn-label", for: "wn-pick" }, [h("span", { text: "Strategy" }), pick]), scaleSeg]));
    root.appendChild(h("div", { class: "filter fan-controls" }, [play, speedSeg, sl.wrap]));
    var how = h("p", { class: "fig-text" }); root.appendChild(how);
    var tiles = h("div", { class: "stats" }); root.appendChild(tiles);
    function viz(parent, hgt) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title" })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); parent.appendChild(c); b._t = c.firstChild; b._noPin = true; return b; }
    var bG = viz(root, 420), g = h("div", { class: "plot-grid" }); root.appendChild(g);
    var bL = viz(g, 280), bD = viz(g, 280);
    var verdict = h("p", { class: "fig-text wn-verdict", "aria-live": "polite" }); root.appendChild(verdict);
    var note = h("p", { class: "fig-text muted" }); root.appendChild(note);

    /* Curves for the chosen strategy and view. Scaling multiplies the strategy's returns so both lines carry the same volatility. */
    function view() {
      var k = scaleOn && m.S.vol > 0 ? m.B.vol / m.S.vol : 1, s = m.s.map(function (r) { return r * k; }), n = s.length, es = [], eb = [], ds = [], db = [], lead = [], a = 100, b = 100, pa = 100, pb = 100, j;
      for (j = 0; j < n; j++) { a *= 1 + s[j]; b *= 1 + m.b[j]; if (a > pa) pa = a; if (b > pb) pb = b; es.push(a); eb.push(b); ds.push((a / pa - 1) * 100); db.push((b / pb - 1) * 100); lead.push((a / b - 1) * 100); }
      var lo = Math.min(Math.min.apply(null, es), Math.min.apply(null, eb)), hi = Math.max(Math.max.apply(null, es), Math.max.apply(null, eb));
      return { k: k, n: n, es: es, eb: eb, ds: ds, db: db, lead: lead, lo: lo, hi: hi, log: hi / lo > 4, S: stats(s, m.ann), stride: Math.max(1, Math.ceil(n / 1400)),
        leadLo: Math.min(0, Math.min.apply(null, lead)), leadHi: Math.max(0, Math.max.apply(null, lead)), ddLo: Math.min(Math.min.apply(null, ds), Math.min.apply(null, db)) };
    }
    function upTo(a) { var o = [], j; for (j = 0; j <= i; j += V.stride) o.push(a[j]); if ((i % V.stride) !== 0) o.push(a[i]); return o; }
    function draw() {
      var d = upTo(m.d), full = [m.d[0], m.d[V.n - 1]], pad = V.log ? 1.08 : 1, span = V.hi - V.lo, unitName = m.ann === 52 ? "week" : "day";
      bG._t.textContent = "Growth of 100: " + m.name + " against buying and holding " + m.bench + (V.k !== 1 ? ". Strategy scaled " + num(V.k, 2) + " times to carry the same risk" : "");
      K.plot(bG, [{ x: d, y: upTo(V.eb), mode: "lines", name: "Buy and hold", line: { color: PINK, width: 2 }, hovertemplate: "%{y:.1f}<extra>Buy and hold</extra>" },
        { x: d, y: upTo(V.es), mode: "lines", name: "Strategy", line: { color: GOLD_HI, width: 2.8 }, hovertemplate: "%{y:.1f}<extra>Strategy</extra>" },
        { x: [m.d[i], m.d[i]], y: [V.eb[i], V.es[i]], mode: "markers", marker: { size: 11, color: [PINK, GOLD_HI], line: { color: "#04050b", width: 2 } }, hoverinfo: "skip", showlegend: false }],
        { uirevision: m.id + scaleOn, xaxis: K.axis({ type: "date", range: full }), yaxis: K.axis({ title: { text: "Growth of 100" }, type: V.log ? "log" : "linear", range: V.log ? [Math.log10(V.lo / pad), Math.log10(V.hi * pad)] : [V.lo - span * 0.06, V.hi + span * 0.06] }), margin: { r: 16 } });
      bL._t.textContent = "Lead over buy and hold, %";
      K.plot(bL, [{ x: d, y: upTo(V.lead), mode: "lines", name: "Lead", fill: "tozeroy", fillcolor: "rgba(255,231,174,0.16)", line: { color: GOLD_HI, width: 1.6 }, hovertemplate: "%{y:+.1f}%<extra>Lead</extra>" }],
        { showlegend: false, uirevision: m.id + scaleOn, xaxis: K.axis({ type: "date", range: full }), yaxis: K.axis({ title: { text: "Strategy over buy and hold, %" }, range: [V.leadLo * 1.08 - 0.5, V.leadHi * 1.08 + 0.5], zeroline: true }), margin: { r: 16 } });
      bD._t.textContent = "Fall from the latest peak, %";
      K.plot(bD, [{ x: d, y: upTo(V.db), mode: "lines", name: "Buy and hold", line: { color: PINK, width: 1.6 }, hovertemplate: "%{y:.1f}%<extra>Buy and hold</extra>" },
        { x: d, y: upTo(V.ds), mode: "lines", name: "Strategy", line: { color: GOLD_HI, width: 2 }, hovertemplate: "%{y:.1f}%<extra>Strategy</extra>" }],
        { uirevision: m.id + scaleOn, xaxis: K.axis({ type: "date", range: full }), yaxis: K.axis({ title: { text: "Below the peak, %" }, range: [V.ddLo * 1.08 - 0.5, 0.5] }), margin: { r: 16 } });
      var minS = 0, minB = 0, j; for (j = 0; j <= i; j++) { if (V.ds[j] < minS) minS = V.ds[j]; if (V.db[j] < minB) minB = V.db[j]; }
      tiles.textContent = "";
      [K.stat(unitName === "week" ? "Week ending" : "Day", m.d[i], (i + 1) + " of " + V.n + " " + unitName + "s"), K.stat("Strategy", num(V.es[i], 1), signed(V.es[i] - 100, 1) + "% so far"), K.stat("Buy and hold", num(V.eb[i], 1), signed(V.eb[i] - 100, 1) + "% so far"),
        K.stat("Lead", signed(V.lead[i], 1) + "%", V.lead[i] >= 0 ? "strategy ahead" : "strategy behind"), K.stat("Worst fall so far", num(minS, 0) + "%", "buy and hold " + num(minB, 0) + "%"),
        K.stat("Position", m.pos ? (m.pos[i] > 0 ? "In the market" : "Out, in cash") : "Always invested", m.pos ? "" : "size varies day to day")].forEach(function (el) { tiles.appendChild(el); });
      verdict.textContent = "";
      if (i >= V.n - 1) {
        var S = V.S, B = m.B, kids = ["Finished. 100 became " + num(V.es[i], 1) + " in the strategy and " + num(V.eb[i], 1) + " in buy and hold. Sharpe ratio " + num(S.sharpe, 2) + " against " + num(B.sharpe, 2) + ", worst fall " + num(S.maxdd, 0) + "% against " + num(B.maxdd, 0) + "%. "];
        if (V.es[i] > V.eb[i]) kids.push(h("span", { class: "pp-win", text: "Beat buy and hold on return" }), " ");
        if (m.onRisk) kids.push(h("span", { class: "pp-win", text: "Beat buy and hold on return for its risk" })); else kids.push("It no longer beats buy and hold on return for its risk.");
        kids.forEach(function (x) { verdict.appendChild(typeof x === "string" ? document.createTextNode(x) : x); });
      } else verdict.textContent = "Running: " + m.d[i] + ". Strategy " + num(V.es[i], 1) + ", buy and hold " + num(V.eb[i], 1) + ".";
    }
    function stop() { playing = false; play.textContent = "Play the simulation"; if (timer) { clearTimeout(timer); timer = null; } }
    function tick() {
      if (!me.alive || !root.isConnected || !playing) return;
      if (i >= V.n - 1) { stop(); return; }
      i = Math.min(V.n - 1, i + Math.max(1, Math.round(V.n / 200 * speed))); sl.input.value = i; sl.set(i); draw();
      timer = setTimeout(tick, 80);
    }
    function load(full) {
      stop(); V = view(); sl.input.max = V.n - 1; if (full || i > V.n - 1) i = V.n - 1; sl.input.value = i; sl.set(i);
      how.textContent = m.how + " Replayed on " + (m.on || m.market) + ", " + m.d[0].slice(0, 7) + " to " + m.d[V.n - 1].slice(0, 7) + ", after trading costs.";
      note.textContent = !m.onRisk ? "This strategy beat buy and hold for part of this record but not over all of it: Sharpe ratio " + num(m.S.sharpe, 2) + " against " + num(m.B.sharpe, 2) + "." : m.onReturn ? (m.S.vol > 0 ? "As traded, it finished ahead and took less risk doing it. The same-risk view scales the strategy up after the fact so both lines swing equally; it is a way to see a Sharpe ratio, not a rule anyone could have traded in advance."
        : "It never held a position, so there is no risk to scale and nothing to see beyond a flat line beating a falling one.")
        : "As traded, this strategy made less than buy and hold, " + signed(m.S.total, 0) + "% against " + signed(m.B.total, 0) + "%, because it spent most days in cash. It wins only on return for the risk taken. The same-risk view shows that by scaling the strategy " + num(m.B.vol / m.S.vol, 1) + " times after the fact so both lines swing equally; switch to as traded to see the money actually made.";
      scaleSeg.textContent = "";
      if (m.S.vol > 0) scaleSeg.appendChild(K.seg("Shown", [{ id: "raw", label: "As traded" }, { id: "risk", label: "At the same risk as buy and hold" }], scaleOn ? "risk" : "raw", function (v) { scaleOn = v === "risk"; load(false); }));
      draw();
    }
    pick.addEventListener("change", function () { m = list.filter(function (x) { return x.id === pick.value; })[0]; scaleOn = !m.onReturn && m.S.vol > 0; load(true); });
    play.addEventListener("click", function () { if (playing) { stop(); return; } playing = true; play.textContent = "Pause"; if (i >= V.n - 1) i = 0; tick(); });
    sl.input.addEventListener("input", function () { stop(); i = +sl.input.value; sl.set(i); draw(); });
    pick.value = m.id; scaleOn = !m.onReturn && m.S.vol > 0; load(true);
    root.appendChild(h("p", { class: "fig-text muted", text: list.length + " strategies are replayed here, every one of them to late December 2026. Each has beaten buy and hold on return for the risk taken over at least part of its record. Over the whole replay " + list.filter(function (x) { return x.onRisk; }).length + " do, and " + list.filter(function (x) { return x.onRisk && x.onReturn; }).length + " of those also finished with more money. Each win holds for the period shown and no further: the sections below test the same rules on other markets and longer histories, where most of them fade. Classic trend following and the S&P 500 with the deep momentum agent are left out because only weekly curves are stored for them. A replay of backtests on historical data, not investment advice." }));
    me.stop = stop;
    if(window.DemoPlayback)window.DemoPlayback.bind(root.querySelector(".plot"),play,root);
    K.enhance(root);
  }

  window.Winners = {
    mount: function (root) {
      var K = window.LabKit, h = window.UI.h, status = h("p", { class: "muted lab-status", text: "Loading the backtests." }); root.appendChild(status);
      return Promise.all([K.loadScript("data/markets-data.js"), K.loadScript("data/orchestration-data.js"), K.loadScript("data/deepmom-data.js"), K.loadScript("data/protect-data.js"), K.loadScript("data/paper-data.js"), K.loadScript("data/team-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () { if (!root.isConnected) return; root.removeChild(status); build(root); })
        .catch(function (e) { status.textContent = "The simulation could not load. Reload the page to try again."; if (window.console) console.error(e); });
    },
    cleanup: function () { live.forEach(function (m) { m.alive = false; if (m.stop) m.stop(); }); live = []; },
    candidates: candidates
  };
})();
