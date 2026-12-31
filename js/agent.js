/*
  Self-improving trading agent: dashboard and replay.

  Every number comes from data/agent-data.js, written by lab/agent.py, which
  simulates the agent one day at a time on historical futures data. The
  "as of" slider cuts every chart at a date, so the page shows what the agent
  knew, believed and held at that moment.
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors;
  var AQUA = "#00a888", MAG = "#e24d8b", ANN = 252, token = 0;
  var FAM = ["#7d92ff", MAG, "#bd933c"];
  var DIVERGE = [[0, "#338ced"], [0.5, "#2c3147"], [1, "#eb6263"]];

  function mean(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return a.length ? s / a.length : 0; }
  function sd(a) { var m = mean(a), s = 0; for (var i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m); return a.length > 1 ? Math.sqrt(s / (a.length - 1)) : 0; }
  function sharpe(a) { var s = sd(a); return s ? (mean(a) / s) * Math.sqrt(ANN) : 0; }
  function growth(r) { var out = [100], v = 100; for (var i = 0; i < r.length; i++) { v *= 1 + r[i]; out.push(v); } return out; }
  function maxdd(r) { var v = 1, p = 1, m = 0; for (var i = 0; i < r.length; i++) { v *= 1 + r[i]; if (v > p) p = v; m = Math.min(m, v / p - 1); } return m * 100; }
  function signed(x, d) { return (x > 0 ? "+" : x < 0 ? "-" : "") + num(Math.abs(x), d); }

  function build(root, flowStages) {
    var A = window.AGENT, D = A.dates, N = D.length, B = A.burn;
    var ag = A.agent.map(function (v) { return v / 1e5; }), st = A.static.map(function (v) { return v / 1e5; }), es = A.es.map(function (v) { return v / 1e5; });
    var cut = N, timer = null;

    // --- replay control: one row that scopes the whole page
    var sl = UI.slider("ag-asof", "Show the agent as of", B + 60, N, 1, N, function (v) { return D[Math.min(v, N) - 1]; });
    var play = h("button", { class: "mini-btn", type: "button", text: "Replay from the start" });
    var bar = h("div", { class: "filter" }, [sl.wrap, play]);
    root.appendChild(bar);
    var tiles = h("div", { class: "stats" });
    root.appendChild(tiles);

    var s1 = K.fig(root, "The record", "Growth of 100 from the first day of trading. The agent and the static mix use the same 27 models and the same risk rules. The only difference is that the agent keeps moving capital towards the models that have been right. Triangles mark a change of leading model. Shaded spans are when the drawdown brake halved its risk.");
    var b1 = K.box(s1, 380);
    s1.appendChild(UI.legend([{ label: "Agent", color: C.GOLD }, { label: "Same models, fixed equal shares", color: C.BLUE }, { label: "Buy and hold ES", color: AQUA }]));

    var s2 = K.fig(root, "What it believes", "The share of capital the allocator gives each family of models. It starts with equal shares, watches for a year without trading, and shifts as results come in.");
    var b2 = K.box(s2, 280);
    s2.appendChild(UI.legend(A.families.map(function (f, i) { return { label: f, color: FAM[i], box: true }; })));

    var s3 = K.fig(root, "What it has learned", "The agent's current weight on each signal, blended across its models by their share of capital. Red means it expects that signal to be followed by gains, blue by losses. The models relearn these every day.");
    var b3 = K.box(s3, 290);

    var s4 = K.fig(root, "What it holds", "Position in each market as a multiple of capital. Red is long, blue is short.");
    var b4 = K.box(s4, 220);

    var s5 = K.fig(root, "Is it getting better?", "Sharpe ratio over the trailing 250 trading days. If reweighting adds skill, the gold line should sit above the blue one.");
    var b5 = K.box(s5, 280);
    s5.appendChild(UI.legend([{ label: "Agent", color: C.GOLD }, { label: "Same models, fixed equal shares", color: C.BLUE }]));

    var s6 = K.fig(root, "Where the result came from", "Year by year, and market by market. Profit by market is in percent of capital, before costs.");
    var t6 = h("div"); s6.appendChild(t6);

    var s7 = K.fig(root, "Decision log", "Every change of leading model and every use of the brake, most recent first.");
    var t7 = h("div"); s7.appendChild(t7);

    var s8 = K.fig(root, "How the loop works", "Six steps, repeated every trading day. Select one to see what it does.");
    UI.flow(s8, { flow: { stages: flowStages } });

    // --- verdict, from the full record
    var S = A.summary, yrs = (N - B) / ANN;
    var worst = A.by_year.slice().sort(function (a, b) { return a.agent.sharpe - b.agent.sharpe; })[0];
    var bestY = A.by_year.slice().sort(function (a, b) { return b.agent.sharpe - a.agent.sharpe; })[0];
    var promos = A.events.filter(function (e) { return e.type === "promote"; }).length;
    var gap = S.agent.sharpe - S.static.sharpe;
    K.findings(root, "The verdict", [
      "Over " + num(yrs, 1) + " years of simulated trading the agent returned " + signed(S.agent.ret * 100, 1) + "% a year at " + num(S.agent.vol * 100, 1) + "% volatility, a Sharpe ratio of " + signed(S.agent.sharpe, 2) + ". Holding ES returned " + signed(S.es.ret * 100, 1) + "% a year at " + num(S.es.vol * 100, 1) + "% volatility, a Sharpe ratio of " + signed(S.es.sharpe, 2) + ".",
      (Math.abs(gap) < 0.1 ? "Reweighting made no real difference: the same models in fixed equal shares scored " : gap > 0 ? "Reweighting helped: the same models in fixed equal shares scored " : "Reweighting hurt: the same models in fixed equal shares scored ") + signed(S.static.sharpe, 2) + ".",
      "Best year " + bestY.year + " (Sharpe " + signed(bestY.agent.sharpe, 2) + "), worst year " + worst.year + " (Sharpe " + signed(worst.agent.sharpe, 2) + "). In " + worst.year + " the three model families scored " + worst.families.map(function (v, i) { return A.families[i].toLowerCase() + " " + signed(v, 2); }).join(", ") + " on paper, so there was nowhere better for the allocator to move.",
      "Profit or loss each market contributed over the whole run, as a percentage of the account's capital: " + A.codes.map(function (c, i) { return c + " " + signed(A.by_market[i], 1) + "%"; }).join(", ") + ". ES is S&P 500 futures, NQ is Nasdaq-100 futures, GC is gold and SI is silver. The terms are defined at the foot of this page.",
      "The leading model changed " + promos + " times. Adapting is not the same as being right, and this run shows the difference.",
      "The design was fixed before the simulation ran and has not been tuned since. A version that looked better after adjustment on the same data would prove nothing."
    ]);

    function draw() {
      var a = B, b = cut, dates = D.slice(a, b), gx = [D[a - 1]].concat(dates);
      var ra = ag.slice(a, b), rs = st.slice(a, b), re = es.slice(a, b);
      var lead = A.champ[b - 1], fam = A.fam[b - 1], topFam = fam.indexOf(Math.max.apply(null, fam));
      tiles.textContent = "";
      tiles.appendChild(K.stat("Sharpe so far", signed(sharpe(ra), 2), "fixed mix " + signed(sharpe(rs), 2) + ", ES " + signed(sharpe(re), 2)));
      tiles.appendChild(K.stat("Return a year", signed(mean(ra) * ANN * 100, 1) + "%", "at " + num(sd(ra) * Math.sqrt(ANN) * 100, 1) + "% volatility"));
      tiles.appendChild(K.stat("Worst drawdown", num(maxdd(ra), 1) + "%", A.brake[b - 1] ? "brake on: risk halved" : "brake off"));
      tiles.appendChild(K.stat("Leading model", lead >= 0 ? A.configs[lead].split(",")[0] : "none yet", lead >= 0 ? A.configs[lead].split(", ").slice(1).join(", ") : ""));
      tiles.appendChild(K.stat("Most capital in", A.families[topFam], num(fam[topFam] * 100) + "% of the book"));

      // equity, promotions, brake spans
      var eq = growth(ra), shapes = [], run = null;
      for (var i = a; i < b; i++) {
        if (A.brake[i] && run === null) run = i;
        if ((!A.brake[i] || i === b - 1) && run !== null) { shapes.push({ type: "rect", xref: "x", yref: "paper", x0: D[run], x1: D[i], y0: 0, y1: 1, fillcolor: "rgba(235,98,99,0.10)", line: { width: 0 }, layer: "below" }); run = null; }
      }
      var px = [], py = [], pt = [];
      A.events.forEach(function (e) {
        var i2 = D.indexOf(e.date);
        if (e.type === "promote" && i2 >= a && i2 < b) { px.push(e.date); py.push(eq[i2 - a + 1]); pt.push(e.text); }
      });
      K.plot(b1, [
        { x: gx, y: growth(re), mode: "lines", name: "Buy and hold ES", line: { color: AQUA, width: 1.5 }, hovertemplate: "%{y:.0f}" },
        { x: gx, y: growth(rs), mode: "lines", name: "Fixed equal shares", line: { color: C.BLUE, width: 2 }, hovertemplate: "%{y:.0f}" },
        { x: gx, y: eq, mode: "lines", name: "Agent", line: { color: C.GOLD, width: 2.5 }, hovertemplate: "%{y:.0f}" },
        { x: px, y: py, text: pt, mode: "markers", name: "Leader change", marker: { symbol: "triangle-up", size: 10, color: C.ICE, line: { color: "#0a0e1d", width: 1.5 } }, hovertemplate: "%{text}<extra></extra>" }
      ], { yaxis: K.axis({ type: "log", title: { text: "Growth of 100, log scale" } }), xaxis: K.axis({ range: [D[a - 1], D[N - 1]] }), shapes: shapes, margin: { r: 24 } });

      // beliefs: family shares, including the year of watching
      var fd = D.slice(1, b);
      K.plot(b2, A.families.map(function (f, i) {
        return { x: fd, y: A.fam.slice(1, b).map(function (r) { return r[i] * 100; }), mode: "lines", stackgroup: "one", name: f, line: { color: FAM[i], width: 1 }, fillcolor: FAM[i] + "99", hovertemplate: "%{y:.0f}%" };
      }), {
        yaxis: K.axis({ title: { text: "Share of capital, %" }, range: [0, 100] }), xaxis: K.axis({ range: [D[1], D[N - 1]] }), margin: { t: 26 },
        shapes: [{ type: "line", xref: "x", yref: "paper", x0: D[B], x1: D[B], y0: 0, y1: 1, line: { color: C.ICE, width: 1.5, dash: "dash" } }],
        annotations: [{ x: D[B], y: 1, yref: "paper", yanchor: "bottom", xanchor: "left", showarrow: false, text: "Trading starts", font: { color: C.HAZE, size: 12 } },
          { x: D[Math.round(B / 2)], y: 1, yref: "paper", yanchor: "bottom", showarrow: false, text: "Watching", font: { color: C.HAZE, size: 12 } }]
      });

      // learned signal weights
      var cd = [], cz = A.features.map(function () { return []; }), mags = [];
      A.coef.dates.forEach(function (d, j) {
        if (d > D[b - 1]) return;
        cd.push(d);
        A.coef.rows[j].forEach(function (v, f) { cz[f].push(v); mags.push(Math.abs(v)); });
      });
      // colour limit at the 95th percentile, so one early extreme does not wash out the rest
      mags.sort(function (x, y) { return x - y; });
      var lim = mags.length ? mags[Math.floor(mags.length * 0.95)] || mags[mags.length - 1] : 1;
      var FLABEL = { bias: "Drift", mom20: "1-month trend", mom60: "3-month trend", mom250: "12-month trend", rev5: "1-week reversal", relval: "Relative value", volreg: "Volatility rising" };
      K.plot(b3, [{ type: "heatmap", x: cd, y: A.features.map(function (f) { return FLABEL[f] || f; }), z: cz, zmin: -lim, zmax: lim, colorscale: DIVERGE, ygap: 2,
        hovertemplate: "%{y}, %{x|%b %Y}: %{z:+.3f}<extra></extra>", colorbar: { tickfont: { color: C.HAZE }, outlinewidth: 0, thickness: 10, len: 0.9 } }],
        { hovermode: "closest", xaxis: K.axis({ gridcolor: "rgba(0,0,0,0)", range: [D[1], D[N - 1]] }), yaxis: K.axis({ gridcolor: "rgba(0,0,0,0)", autorange: "reversed" }), margin: { l: 118, r: 8, t: 8 } });

      // positions, one column a week
      var wd = [], wz = A.codes.map(function () { return []; }), plim = 0;
      for (var w = a; w < b; w += 5) { wd.push(D[w]); A.pos[w].forEach(function (v, m) { wz[m].push(v); plim = Math.max(plim, Math.abs(v)); }); }
      K.plot(b4, [{ type: "heatmap", x: wd, y: A.codes, z: wz, zmin: -plim, zmax: plim, colorscale: DIVERGE, ygap: 2,
        hovertemplate: "%{y}, %{x|%d %b %Y}: %{z:+.2f} times capital<extra></extra>", colorbar: { tickfont: { color: C.HAZE }, outlinewidth: 0, thickness: 10, len: 0.9 } }],
        { hovermode: "closest", xaxis: K.axis({ gridcolor: "rgba(0,0,0,0)", range: [D[a - 1], D[N - 1]] }), yaxis: K.axis({ gridcolor: "rgba(0,0,0,0)", autorange: "reversed" }), margin: { l: 44, r: 8, t: 8 } });

      // rolling skill
      var W = 250, rx = [], r1 = [], r2 = [];
      for (var j2 = a + W; j2 <= b; j2 += 5) { rx.push(D[j2 - 1]); r1.push(sharpe(ag.slice(j2 - W, j2))); r2.push(sharpe(st.slice(j2 - W, j2))); }
      K.plot(b5, [
        { x: rx, y: r2, mode: "lines", name: "Fixed equal shares", line: { color: C.BLUE, width: 2 }, hovertemplate: "%{y:+.2f}" },
        { x: rx, y: r1, mode: "lines", name: "Agent", line: { color: C.GOLD, width: 2 }, hovertemplate: "%{y:+.2f}" }
      ], { yaxis: K.axis({ title: { text: "Trailing Sharpe ratio" }, zeroline: true, zerolinecolor: C.AXIS }), xaxis: K.axis({ range: [D[a - 1], D[N - 1]] }) });

      // year table (whole run) and the log up to the cut
      t6.textContent = "";
      t6.appendChild(K.table(["Year", "Agent Sharpe", "Fixed mix Sharpe", "ES Sharpe"].concat(A.codes.map(function (c) { return c + " profit"; })), A.by_year.filter(function (y) { return y.year <= D[b - 1].slice(0, 4); }).map(function (y) {
        return { cells: [y.year, signed(y.agent.sharpe, 2), signed(y.static.sharpe, 2), signed(y.es.sharpe, 2)].concat(y.by_market.map(function (v) { return signed(v, 1) + "%"; })) };
      })));
      t7.textContent = "";
      var seen = A.events.filter(function (e) { return e.date <= D[b - 1]; }).reverse().slice(0, 14);
      t7.appendChild(K.table(["Date", "Event"], seen.map(function (e) { return { cells: [e.date, e.text] }; }), "log"));
    }
    sl.input.addEventListener("input", function () { cut = +sl.input.value; sl.set(cut); draw(); });
    play.addEventListener("click", function () {
      if (timer) { clearInterval(timer); timer = null; play.textContent = "Replay from the start"; return; }
      play.textContent = "Pause";
      cut = B + 60;
      timer = setInterval(function () {
        cut = Math.min(N, cut + 10); sl.input.value = cut; sl.set(cut); draw();
        if (cut >= N) { clearInterval(timer); timer = null; play.textContent = "Replay from the start"; }
      }, 260);
      K.addTimer(timer);
    });
    draw();
    K.enhance(root);
  }

  window.Agent = {
    mount: function (root, flowStages) {
      var mine = ++token, status = h("p", { class: "muted lab-status", text: "Loading the agent's record." });
      root.appendChild(status);
      Promise.all([K.loadScript("data/agent-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () {
        if (mine !== token || !root.isConnected) return;
        root.removeChild(status);
        build(root, flowStages);
      }).catch(function () { status.textContent = "The dashboard could not load. It needs an internet connection to fetch the Plotly library. Reload the page to try again."; });
    },
    cleanup: function () { token++; }
  };
})();

/* ---------- Deep momentum agent on 33 futures markets, from lab/deepmom.py ---------- */
(function () {
  "use strict";
  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors;
  var COL = { agent: "#bd933c", trend: "#7d92ff", hold_all: "#00a888", hold_sp: "#e24d8b", with_agent: "#9887ef" };
  var NAME = { agent: "Deep momentum agent", trend: "Classic trend following", hold_all: "Buy and hold every market", hold_sp: "Buy and hold the S&P 500", hold_sp10: "S&P 500 at 10% volatility", with_agent: "S&P 500 plus the agent, half the risk each" };
  function signed(x, d) { return (x > 0 ? "+" : x < 0 ? "-" : "") + num(Math.abs(x), d); }

  function build(root) {
    var M = window.DEEPMOM, S = M.stats, order = ["agent", "trend", "hold_all", "hold_sp", "with_agent"];
    var SPAN = Math.round((new Date(M.test_to) - new Date(M.test_from)) / 31557600000);
    var tiles = h("div", { class: "stats" }, [
      K.stat("Agent, return per unit of risk", num(S.agent.sharpe, 2), "Sharpe ratio, after costs"),
      K.stat("Buy and hold the S&P 500", num(S.hold_sp.sharpe, 2), "over the same " + SPAN + " years"),
      K.stat("Agent's worst fall", num(S.agent.maxdd, 0) + "%", "S&P 500: " + num(S.hold_sp.maxdd, 0) + "%"),
      K.stat("In 2008", signed(M.by_year.agent[M.years.indexOf(2008)], 0) + "%", "S&P 500: " + signed(M.by_year.hold_sp[M.years.indexOf(2008)], 0) + "%"),
      K.stat("S&P 500 plus the agent", num(S.with_agent.sharpe, 2), "S&P alone at the same risk: " + num(S.hold_sp10.sharpe, 2))
    ]);
    root.appendChild(tiles);

    var s1 = K.fig(root, "Nearly twenty-two years, out of sample", "Growth of 100 from " + M.test_from.slice(0, 4) + " to December " + M.test_to.slice(0, 4) + ", log scale. The network is refitted every four years on earlier data only. Everything except the plain S&P line is run at 10% volatility and pays " + num(M.settings.cost_bp) + " basis points on every trade. Click a name to hide it.");
    var b1 = K.box(s1, 420);
    K.plot(b1, order.map(function (k) { return { x: M.dates, y: M.growth[k], mode: "lines", name: NAME[k], line: { color: COL[k], width: k === "agent" ? 3 : 1.8 }, hovertemplate: "%{y:.0f}<extra>" + NAME[k] + "</extra>" }; }),
      { yaxis: K.axis({ type: "log", title: { text: "Growth of 100" }, tickvals: [50, 75, 100, 150, 200, 300, 400, 500], tickformat: ",.0f" }), margin: { r: 20 },
        shapes: [["2007-10-01", "2009-03-31"], ["2022-01-01", "2022-10-15"]].map(function (r) { return { type: "rect", xref: "x", yref: "paper", x0: r[0], x1: r[1], y0: 0, y1: 1, fillcolor: "rgba(228,232,255,0.07)", line: { width: 0 }, layer: "below" }; }),
        annotations: [{ x: "2008-06-15", y: 1, yref: "paper", yanchor: "top", showarrow: false, text: "2008 crisis", font: { color: C.HAZE, size: 11 } }, { x: "2022-06-01", y: 1, yref: "paper", yanchor: "top", showarrow: false, text: "2022", font: { color: C.HAZE, size: 11 } }] });

    var s2 = K.fig(root, "Year by year against the S&P 500", "Each pair of bars is one calendar year. The years that matter are the ones where the pink bar points down.");
    var b2 = K.box(s2, 340);
    K.plot(b2, [
      { type: "bar", x: M.years, y: M.by_year.agent, name: NAME.agent, marker: { color: COL.agent }, hovertemplate: "%{x}: %{y:+.1f}%<extra>Agent</extra>" },
      { type: "bar", x: M.years, y: M.by_year.hold_sp, name: NAME.hold_sp, marker: { color: COL.hold_sp }, hovertemplate: "%{x}: %{y:+.1f}%<extra>S&P 500</extra>" }
    ], { barmode: "group", bargap: 0.25, hovermode: "x unified", yaxis: K.axis({ ticksuffix: "%", zeroline: true, zerolinecolor: C.HAZE }), xaxis: K.axis({ dtick: 2 }) });

    var s3 = K.fig(root, "Where it wins and where it does not", "Sharpe ratio (return per unit of risk) in each five-year block; the last one runs on to December 2026. Highlighted rows are the blocks in which the agent beat buying and holding the S&P 500.");
    s3.appendChild(K.table(["Period", NAME.agent, NAME.trend, NAME.hold_all, NAME.hold_sp, "S&P plus the agent"], M.periods.map(function (p) {
      return { hot: p.agent.sharpe > p.hold_sp.sharpe, cells: [p.label, signed(p.agent.sharpe, 2), signed(p.trend.sharpe, 2), signed(p.hold_all.sharpe, 2), signed(p.hold_sp.sharpe, 2), signed(p.with_agent.sharpe, 2)] };
    }).concat([{ cells: ["Whole test"].concat(["agent", "trend", "hold_all", "hold_sp", "with_agent"].map(function (k) { return signed(S[k].sharpe, 2); })) }])));
    s3.appendChild(K.table(["", "Return a year", "Volatility", "Sharpe", "Worst fall", "100 became"], ["agent", "trend", "hold_all", "hold_sp", "hold_sp10", "with_agent"].map(function (k) {
      return { hot: k === "agent", cells: [NAME[k], signed(S[k].ret, 1) + "%", num(S[k].vol, 1) + "%", num(S[k].sharpe, 2), num(S[k].maxdd, 0) + "%", num(S[k].growth, 0)] };
    })));

    var s4 = K.fig(root, "What it held", "Share of the agent's risk in each group of markets, averaged by year. It is a diversified book, not a bet on equities.");
    var b4 = K.box(s4, 320), RS = M.risk_share, GC = ["#7d92ff", "#bd933c", "#00a888", "#e24d8b", "#9887ef", "#5b72e0", "#969fc4"];
    K.plot(b4, RS.groups.map(function (g, i) { return { x: RS.years, y: RS.values.map(function (r) { return 100 * r[i]; }), name: g, mode: "lines", stackgroup: "one", line: { width: 0.5, color: GC[i] }, fillcolor: GC[i], hovertemplate: "%{y:.0f}%<extra>" + g + "</extra>" }; }),
      { yaxis: K.axis({ ticksuffix: "%", range: [0, 100] }), xaxis: K.axis({ dtick: 2 }) });

    var won = M.periods.filter(function (p) { return p.agent.sharpe > p.hold_sp.sharpe; }).map(function (p) { return p.label; }), g = M.sharpe_gap, w = M.worst_sp_years;
    K.findings(root, "The honest answer", [
      "There are conditions in which the agent beats buy and hold, and they are the ones you would hope for. In " + (won.length ? won.join(" and ") : "no five-year block") + " it had a Sharpe ratio of " + signed(M.periods[0].agent.sharpe, 2) + " against " + signed(M.periods[0].hold_sp.sharpe, 2) +
        " for the S&P 500. In 2008 it made " + signed(M.by_year.agent[M.years.indexOf(2008)], 0) + "% while the index lost " + num(Math.abs(M.by_year.hold_sp[M.years.indexOf(2008)]), 0) + "%.",
      "Over the whole " + SPAN + " years it does not beat the S&P 500: Sharpe " + num(S.agent.sharpe, 2) + " against " + num(S.hold_sp.sharpe, 2) + ". The years since 2009 were one of the best runs equities have had, and a strategy that is sometimes short will lag a market that mostly goes up.",
      "Its largest fall was " + num(S.agent.maxdd, 0) + "%, against " + num(S.hold_sp.maxdd, 0) + "% for the index. Its daily returns have a correlation of " + num(M.corr_with_sp, 2) + " with the S&P 500, which is the property that makes it useful alongside one.",
      "Held together, half the risk in each, the S&P 500 and the agent scored a Sharpe of " + num(S.with_agent.sharpe, 2) + " with a worst fall of " + num(S.with_agent.maxdd, 0) + "%, against " + num(S.hold_sp10.sharpe, 2) + " and " + num(S.hold_sp10.maxdd, 0) + "% for the S&P 500 alone at the same risk. This comparison was added after the first results and has no settings to tune. The difference is " +
        (g.mix_vs_sp.lo > 0 ? "statistically clear" : "not statistically clear") + " (90% interval " + signed(g.mix_vs_sp.lo, 2) + " to " + signed(g.mix_vs_sp.hi, 2) + ").",
      "Against the fair like-for-like benchmark, holding every one of the 33 markets long, the agent is ahead (" + num(S.agent.sharpe, 2) + " against " + num(S.hold_all.sharpe, 2) + "), but the interval on that gap runs from " + signed(g.hold_all.lo, 2) + " to " + signed(g.hold_all.hi, 2) + ". Classic trend following, with no learning at all, did slightly better than the network (" + num(S.trend.sharpe, 2) + ").",
      "The method is a deep momentum network: an LSTM trained to maximise Sharpe ratio after costs, after Lim, Zohren and Roberts (2019). Later work from the same group (the Momentum Transformer, X-Trend, and DeePM in 2026) reports larger gains with attention models on 50 or more markets. This compact version does not reproduce those gains, and I would not claim it does.",
      "The test was fixed before any result was seen: refit schedule, costs and risk target are in lab/deepmom.py. For the 2026 update the network was trained again and one more refit, on data to the end of 2024, was added. Training is not identical from one computer to the next, so its Sharpe ratio to March 2024 comes out at 0.47 here against 0.44 on the public site. Research on historical data, not investment advice."
    ]);
  }

  window.Agent.deep = function (root) {
    var status = h("p", { class: "muted lab-status", text: "Loading the results." });
    root.appendChild(status);
    Promise.all([K.loadScript("data/deepmom-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () {
      if (!root.isConnected) return;
      root.removeChild(status); root.setAttribute("data-link", "page"); build(root); K.enhance(root);
    }).catch(function () { root.textContent = ""; root.appendChild(status); status.textContent = "The charts could not load. They need an internet connection to fetch the Plotly library. Reload the page to try again."; });
  };
})();
