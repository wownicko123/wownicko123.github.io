/*
  The desk, rebuilt (lab/team.py).

  The first swarm gave each school of chart reading one fixed rule on daily
  bars. This one gives each school a family of rules on daily and weekly bars,
  lets each analyst trade only the ideas that worked over the previous ten
  years, and passes their views through the chain of command described in
  TradingAgents (Xiao, Sun, Luo and Wang, 2024): analysts, then bull and bear
  researchers, then a trader, then a risk team, then a fund manager.

  The paper's agents are language models reading news and filings. These are
  explicit rules on prices, so the whole chain can be replayed week by week
  over 24 years. The replay below is the lab's own record of every decision.
*/
(function () {
  "use strict";
  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, PINK = "#e24d8b", AQUA = "#00a888", VIOLET = "#9887ef", GOLD = "#d9b25f", GOLD_HI = "#ffe7ae", LAMP = "#7d92ff", ICE = "#e4e8ff", HAZE = "#969fc4", live = [];
  var SHORT = { hvf: "Funnel analyst", elliott: "Elliott analyst", ict: "ICT analyst", lit: "LIT analyst", regime: "Regime analyst" };
  var ROLE = { hvf: "Hunt volatility funnels", elliott: "wave counts", ict: "sweeps and gaps", lit: "inducement", regime: "trend of the market" };

  function build(root) {
    var T = window.TEAM, me = { alive: true }, RP = T.replay, N = RP.d.length, mk = T.markets[0].id, i = N - 1, playing = false, clock = window.ReplayClock(60), step = 2, timer = null, flying = false, lastPos = null, board;
    live.push(me);
    function signed(x, d) { return (x > 0 ? "+" : x < 0 ? "-" : "") + num(Math.abs(x), d); }
    function pct(x) { return num(x * 100, 0) + "%"; }
    function viz(parent, title, hgt) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); parent.appendChild(c); b._t = c.firstChild; b._noPin = true; b._solo = true; return b; }
    var L = {}; T.ladder.forEach(function (r) { L[r.kind === "bench" ? "hold" : r.kind === "team" ? "team" : r.name] = r; });
    var hold = L.hold, team = L.team, Mth = {}; T.methods.forEach(function (m) { Mth[m.m] = m; });

    root.appendChild(h("div", { class: "stats" }, [K.stat("Ideas tested", String(T.ideas.length), "across four methods, daily and weekly"), K.stat("Scored on", T.oos + " to " + T.last.slice(0, 4), T.years + " years no choice ever saw"),
      K.stat("The desk", num(team.sharpe, 2), "Sharpe ratio, against " + num(hold.sharpe, 2) + " for buy and hold"), K.stat("Worst fall", num(team.maxdd, 0) + "%", "against " + num(hold.maxdd, 0) + "% for buy and hold"), K.stat("Return a year", signed(team.ret, 1) + "%", "against " + signed(hold.ret, 1) + "%: it is invested less")]));

    /* ---- the chain of command, replayed ---- */
    var replayArea=h("div",{class:"tm-replay-area"});root.appendChild(replayArea);
    var sel = h("select", { class: "mx-pick", id: "tm-mk", "aria-label": "Market" }); T.markets.forEach(function (m) { sel.appendChild(h("option", { value: m.id, text: m.name + " futures (" + m.code + ")" })); });
    var play = h("button", { class: "mini-btn", type: "button", text: "Play the desk" }), sl = UI.slider("tm-wk", "Week ending", 0, N - 1, 1, N - 1, function (v) { return RP.d[+v]; });
    var speedSeg = K.seg("Speed", [{ id: "1", label: "Slow" }, { id: "2", label: "Normal" }, { id: "6", label: "Fast" }], "2", function (v) { step = +v; });
    replayArea.appendChild(h("div", { class: "controls" }, [h("label", { class: "wn-label", for: "tm-mk" }, [h("span", { text: "Market" }), sel])]));
    replayArea.appendChild(h("div", { class: "filter fan-controls" }, [play, speedSeg, sl.wrap]));
    var tiles = h("div", { class: "stats" }); replayArea.appendChild(tiles);
    var holder = h("div"); replayArea.appendChild(holder);
    board = window.Orchestra.board(holder, { height: 640, logTitle: "The desk's messages, newest first",
      agents: [
        { id: "hvf", label: SHORT.hvf, role: ROLE.hvf, x: 13, y: 8, idle: "no setup" }, { id: "elliott", label: SHORT.elliott, role: ROLE.elliott, x: 38, y: 8, idle: "no setup" },
        { id: "ict", label: SHORT.ict, role: ROLE.ict, x: 62, y: 8, idle: "no setup" }, { id: "lit", label: SHORT.lit, role: ROLE.lit, x: 87, y: 8, idle: "no setup" },
        { id: "regime", label: SHORT.regime, role: ROLE.regime, x: 13, y: 30, idle: "watching" },
        { id: "bull", label: "Bull researcher", role: "builds the case for", x: 44, y: 30, idle: "listening" }, { id: "bear", label: "Bear researcher", role: "builds the case against", x: 75, y: 30, idle: "listening" },
        { id: "trader", label: "Trader", role: "turns the balance into a target", x: 50, y: 51, hub: true, idle: "flat" },
        { id: "ra", label: "Risk: aggressive", role: "adds size when calm", x: 16, y: 72, idle: "x1.0" }, { id: "rn", label: "Risk: neutral", role: "sizes to normal volatility", x: 50, y: 72, idle: "x1.0" }, { id: "rc", label: "Risk: cautious", role: "halves in a drawdown", x: 84, y: 72, idle: "x1.0" },
        { id: "mgr", label: "Fund manager", role: "approves and trades", x: 50, y: 92, idle: "flat" }
      ],
      links: [].concat.apply([], T.analysts.map(function (a) { return [[a, "bull"], [a, "bear"]]; })).concat([["bull", "trader"], ["bear", "trader"], ["trader", "ra"], ["trader", "rn"], ["trader", "rc"], ["ra", "mgr"], ["rn", "mgr"], ["rc", "mgr"]])
    });
    var bEq = viz(replayArea, "", 380);

    function say(a, v) { return a === "regime" ? (v > 0 ? "trend up: long" : v < 0 ? "trend down: out" : "no view") : Math.abs(v) < 0.05 ? "no setup" : pct(Math.abs(v)) + " of its ideas " + (v > 0 ? "long" : "short"); }
    function statuses() {
      var D = RP.markets[mk];
      T.analysts.forEach(function (a) { var v = D.sig[a][i] / 20; board.status(a, say(a, v), null); });
      board.status("bull", "case for " + num(D.bull[i], 1), null); board.status("bear", "case against " + num(D.bear[i], 1), null);
      board.status("trader", D.target[i] > 0.05 ? "wants " + pct(D.target[i]) + " long" : "wants to be flat", null);
      ["ra", "rn", "rc"].forEach(function (id, j) { board.status(id, "x" + num(D.risk[i][j], 2), null); });
      board.status("mgr", D.pos[i] > 0.05 ? "holds " + pct(D.pos[i]) : "flat", null);
    }
    function frame(animate) {
      var D = RP.markets[mk], date = RP.d[i], mid = D.risk[i].slice().sort(function (a, b) { return a - b; })[1], pos = D.pos[i];
      statuses();
      if (lastPos === null || Math.abs(pos - lastPos) >= 0.25) {                    // a real change of position: file the paperwork
        var strong = T.analysts.map(function (a) { return [a, D.sig[a][i] / 20, RP.w[a][i] / 20]; }).filter(function (x) { return Math.abs(x[1]) >= 0.05; }).sort(function (a, b) { return Math.abs(b[1] * b[2]) - Math.abs(a[1] * a[2]); }).slice(0, 2);
        var msgs = strong.map(function (x) { return [x[0], x[1] > 0 ? "bull" : "bear", say(x[0], x[1]) + ", credibility " + num(x[2], 1)]; });
        msgs.push(["bull", "trader", "The case for is worth " + num(D.bull[i], 1) + " analysts"], ["bear", "trader", "The case against is worth " + num(D.bear[i], 1)], ["trader", "rn", D.target[i] > 0.05 ? "Target " + pct(D.target[i]) + " long" : "Target: flat"],
          ["rn", "mgr", "Aggressive x" + num(D.risk[i][0], 2) + ", neutral x" + num(D.risk[i][1], 2) + ", cautious x" + num(D.risk[i][2], 2) + ". Middle view: x" + num(mid, 2)]);
        var show = animate && !flying && lastPos !== null; if (show) flying = true;
        var chain = Promise.resolve(); msgs.forEach(function (m, j) { chain = chain.then(function () { return board.send(m[0], m[1], m[2], j === msgs.length - 1 && pos < (lastPos || 0) ? "alert" : "info", date, !show); }); });
        chain.then(function () { board.note("mgr", null, pos > 0.05 ? "Approved. The desk holds " + pct(pos) + " of a position." : "Approved. The desk is flat.", "info", date); if (show) flying = false; statuses(); });
        lastPos = pos;
      }
      tiles.textContent = "";
      [K.stat("Week ending", date, (i + 1) + " of " + N), K.stat("For v against", num(D.bull[i], 1) + " v " + num(D.bear[i], 1), "the researchers' two cases"), K.stat("Trader wants", D.target[i] > 0.05 ? pct(D.target[i]) : "Flat", "before the risk team"),
        K.stat("Risk team", "x" + num(mid, 2), "the middle of three views"), K.stat("Desk holds", pos > 0.05 ? pct(pos) : "Flat", "of one position"), K.stat("Desk, buy and hold", num(D.team[i], 0) + " v " + num(D.hold[i], 0), "growth of 100 since " + T.oos)].forEach(function (el) { tiles.appendChild(el); });
      var x = RP.d.slice(0, i + 1), nm = T.markets.filter(function (m) { return m.id === mk; })[0].name, lo = Math.min(Math.min.apply(null, D.team), Math.min.apply(null, D.hold)), hi = Math.max(Math.max.apply(null, D.team), Math.max.apply(null, D.hold));
      bEq._t.textContent = "Growth of 100 on " + nm + " futures: the desk against buy and hold. The shaded band is how much the desk holds";
      K.plot(bEq, [{ x: x, y: D.pos.slice(0, i + 1), yaxis: "y2", mode: "lines", name: "Position held", line: { color: "rgba(125,146,255,0.0)", width: 0, shape: "hv" }, fill: "tozeroy", fillcolor: "rgba(125,146,255,0.16)", hovertemplate: "%{y:.0%} held<extra></extra>" },
        { x: x, y: D.hold.slice(0, i + 1), mode: "lines", name: "Buy and hold", line: { color: PINK, width: 1.8 }, hovertemplate: "%{y:.0f}<extra>Buy and hold</extra>" },
        { x: x, y: D.team.slice(0, i + 1), mode: "lines", name: "The desk", line: { color: GOLD_HI, width: 2.6 }, hovertemplate: "%{y:.0f}<extra>The desk</extra>" }],
        { uirevision: mk, xaxis: K.axis({ type: "date", range: [RP.d[0], RP.d[N - 1]] }), yaxis: K.axis({ title: { text: "Growth of 100" }, type: "log", range: [Math.log10(lo * 0.92), Math.log10(hi * 1.08)] }),
          yaxis2: { overlaying: "y", side: "right", range: [0, 4], showgrid: false, showticklabels: false, zeroline: false, fixedrange: true }, margin: { r: 16 } });
    }
    function stop() { playing = false; play.textContent = "Play the desk"; if (timer) { clearTimeout(timer); timer = null; } }
    function tick() { if (!me.alive || !root.isConnected || !playing) return; if (i >= N - 1) { stop(); return; } i = Math.min(N - 1, i + Math.max(step, Math.round(clock.step(N, 1) * step / 2))); sl.input.value = i; sl.set(i); frame(true); timer = setTimeout(tick, 110); }
    play.addEventListener("click", function () { if (playing) { stop(); return; } playing = true; play.textContent = "Pause"; clock.reset(); if (i >= N - 1) { i = 0; lastPos = null; board.clear(); } tick(); });
    sl.input.addEventListener("input", function () { stop(); i = +sl.input.value; sl.set(i); lastPos = null; frame(false); });
    sel.addEventListener("change", function () { stop(); mk = sel.value; lastPos = null; board.clear(); frame(false); });
    frame(false);
    board.setVisibilityElements([tiles,bEq]);
    if(window.DemoPlayback)window.DemoPlayback.bind(holder,play,root,{visibilityElements:[tiles,bEq],onStart:function(){board.setPaused(false);},onPause:function(){board.setPaused(true);}});
    root.appendChild(h("p", { class: "fig-text muted", text: "Each week the analysts file a position. The researchers add up the case for and the case against, counting an analyst for more when following it has paid over the last two years. The trader takes the difference, capped at one full position and never short. Three risk officers each scale that for how stormy the market is, the manager takes the middle view, and trades only when the change is at least a tenth of a position. Messages are logged when the position moves by a quarter or more." }));

    /* ---- many drawings of one idea ---- */
    var s2 = K.fig(root, "Many drawings of the same idea, on higher timeframes", "Each method is a way of seeing, not one rule. A funnel can have two legs or three, be drawn from small swings or large ones, on daily bars or weekly, entered on the first high or the last. All of them were written down, " + T.ideas.length + " in total, and every one was tested. The first swarm traded one drawing of each, on daily bars.");
    var g2 = h("div", { class: "plot-grid" }); s2.appendChild(g2);
    var bTF = viz(g2, "Sharpe ratio of each method's ideas by timeframe, " + T.oos + " on. The grey bar is what the same ideas score on random walks with the markets' drift", 400), bOne = viz(g2, "One drawing, every idea, or the ideas that worked: Sharpe ratio of each analyst alone", 400);
    var rowsTF = [], bandX = [], bandY = [];
    T.methods.forEach(function (m) { ["D", "W"].forEach(function (tf) { var z = m[tf], lab = m.name.replace("Hunt volatility funnel", "Funnel") + ", " + (tf === "D" ? "daily" : "weekly"); rowsTF.push({ lab: lab, z: z, tf: tf }); bandX.push(z.placebo.drift.lo, z.placebo.drift.hi, null); bandY.push(lab, lab, null); }); });
    rowsTF.reverse();
    K.plot(bTF, [{ x: bandX, y: bandY, mode: "lines", name: "Random walks, 5th to 95th percentile", line: { color: "rgba(150,159,196,0.38)", width: 12 }, hoverinfo: "skip" },
      { x: rowsTF.map(function (r) { return r.z.sharpe; }), y: rowsTF.map(function (r) { return r.lab; }), mode: "markers", name: "On the real markets", marker: { size: 13, color: rowsTF.map(function (r) { return r.tf === "W" ? GOLD_HI : LAMP; }), line: { color: "#04050b", width: 2 } },
        customdata: rowsTF.map(function (r) { return [r.z.ideas, r.z.trades, signed(r.z.mean, 2), num(r.z.hit, 0), r.z.positive, signed(r.z.placebo.drift.lo, 2), signed(r.z.placebo.drift.hi, 2), num(r.z.days, 0)]; }),
        hovertemplate: "%{y}: Sharpe %{x:.2f}<br>%{customdata[0]} ideas, %{customdata[1]} trades, held %{customdata[7]} days on average<br>Average trade %{customdata[2]}%, %{customdata[3]}% won, %{customdata[4]} ideas made money<br>Random walks with drift: %{customdata[5]} to %{customdata[6]}<extra></extra>" }],
      { hovermode: "closest", xaxis: K.axis({ title: { text: "Sharpe ratio, all the method's ideas held together" }, zeroline: true, range: [-0.5, 0.6] }), yaxis: K.axis({ type: "category", automargin: true }), margin: { l: 130, r: 16 } });
    var mn = T.methods.map(function (m) { return m.name.replace("Hunt volatility funnel", "Funnel"); });
    K.plot(bOne, [["one", "One fixed drawing, daily", HAZE], ["all", "Every idea, equal weight", LAMP], ["sel", "The ideas that worked", GOLD_HI]].map(function (k) { return { type: "bar", name: k[1], x: mn, y: T.methods.map(function (m) { return m[k[0]].sharpe; }), marker: { color: k[2] },
      customdata: T.methods.map(function (m) { return [signed(m[k[0]].ret, 2), num(m[k[0]].maxdd, 0), num(m[k[0]].active, 0)]; }), hovertemplate: "%{x}, " + k[1].toLowerCase() + ": Sharpe %{y:.2f}<br>%{customdata[0]}% a year, worst fall %{customdata[1]}%, in a trade %{customdata[2]}% of days<extra></extra>" }; }),
      { barmode: "group", bargap: 0.25, xaxis: K.axis({ type: "category" }), yaxis: K.axis({ title: { text: "Sharpe ratio, " + T.oos + " on" }, zeroline: true }), margin: { r: 16 } });
    var method = "hvf", mSeg = K.seg("Method", T.methods.map(function (m) { return { id: m.m, label: m.name }; }), method, function (v) { method = v; draw2(); });
    s2.appendChild(h("div", { class: "controls" }, [mSeg]));
    var bSc = viz(s2, "", 440), tb2 = h("div"); s2.appendChild(tb2);
    function draw2() {
      var m = Mth[method], ids = T.ideas.filter(function (v) { return v.m === method && v.n1 >= 8 && v.n2 >= 8; }), lim = 0; ids.forEach(function (v) { lim = Math.max(lim, Math.abs(v.t1), Math.abs(v.t2)); }); lim = Math.ceil(lim + 0.4);
      bSc._t.textContent = m.name + ": did the ideas that worked before " + T.half + " keep working after it? One point an idea; larger points were chosen in more years. Rank correlation " + (m.persist === null ? "n/a" : signed(m.persist, 2));
      K.plot(bSc, [["D", "Daily bars", LAMP], ["W", "Weekly bars", GOLD_HI]].map(function (k) { var q = ids.filter(function (v) { return v.tf === k[0]; }); return { x: q.map(function (v) { return v.t1; }), y: q.map(function (v) { return v.t2; }), mode: "markers", name: k[1], text: q.map(function (v) { return v.label + (v.fixed ? " (the first swarm's drawing)" : ""); }),
        marker: { size: q.map(function (v) { return 8 + v.picked * 0.9; }), color: k[2], opacity: 0.82, symbol: q.map(function (v) { return v.fixed ? "diamond" : "circle"; }), line: { color: q.map(function (v) { return v.fixed ? ICE : "#04050b"; }), width: q.map(function (v) { return v.fixed ? 2.5 : 1; }) } },
        customdata: q.map(function (v) { return [v.n, signed(v.mean, 2), num(v.hit, 0), v.picked]; }), hovertemplate: "%{text}<br>t statistic of its trades: %{x:.2f} before, %{y:.2f} after<br>%{customdata[0]} trades, average %{customdata[1]}%, %{customdata[2]}% won. Chosen in %{customdata[3]} of " + T.years + " years<extra></extra>" }; }),
        { hovermode: "closest", xaxis: K.axis({ title: { text: "t statistic of the idea's trades, " + T.first.slice(0, 4) + " to " + (T.half - 1) }, range: [-lim, lim], zeroline: true }), yaxis: K.axis({ title: { text: "t statistic, " + T.half + " to " + T.last.slice(0, 4) }, range: [-lim, lim], zeroline: true }), margin: { r: 16 },
          shapes: [{ type: "line", x0: -lim, x1: lim, y0: -lim, y1: lim, line: { color: "rgba(228,232,255,0.25)", width: 1, dash: "dot" } }] });
      tb2.textContent = "";
      tb2.appendChild(K.table(["The ideas this analyst chose most often", "Years chosen", "Trades", "Average trade", "Won", "t before " + T.half, "t after"], T.ideas.filter(function (v) { return v.m === method; }).sort(function (a, b) { return b.picked - a.picked || b.t - a.t; }).slice(0, 8).map(function (v) {
        return { hot: v.tf === "W", cells: [v.label.charAt(0).toUpperCase() + v.label.slice(1), v.picked + " of " + T.years, num(v.n), signed(v.mean, 2) + "%", num(v.hit, 0) + "%", signed(v.t1, 2), signed(v.t2, 2)] }; }), "rv-wide"));
      tb2.appendChild(h("p", { class: "fig-text muted", text: "Highlighted rows are weekly drawings. The diamond on the chart is the single drawing the first swarm traded. A t statistic beyond about 2 is the usual bar for more than chance, and with " + m.ideas + " drawings tried a few will clear it by luck, which is why the horizontal axis is not enough on its own: the question is whether a point is also high on the vertical one." }));
    }
    draw2();

    /* ---- does the chain earn its keep ---- */
    var s3 = K.fig(root, "Does the chain of command earn its keep?", "The same analysts, with pieces of the organisation removed one at a time. Every line covers the same days, " + T.oos + " to " + T.last.slice(0, 4) + ", an equal share in each of the four markets, after costs.");
    var g3 = h("div", { class: "plot-grid" }); s3.appendChild(g3);
    var bLad = viz(g3, "Sharpe ratio. Buy and hold is the pink bar", 460), bCv = viz(g3, "Growth of 100", 460), lad = T.ladder.slice().reverse();
    K.plot(bLad, [{ type: "bar", orientation: "h", y: lad.map(function (r) { return r.name.split(":")[0]; }), x: lad.map(function (r) { return r.sharpe; }), marker: { color: lad.map(function (r) { return r.kind === "bench" ? PINK : r.kind === "team" ? GOLD_HI : r.kind === "old" ? HAZE : LAMP; }) },
      text: lad.map(function (r) { return num(r.sharpe, 2); }), textposition: "outside", textfont: { color: ICE, size: 11 }, cliponaxis: false, customdata: lad.map(function (r) { return [signed(r.ret, 1), num(r.maxdd, 0), r.boot ? signed(r.boot.lo, 2) + " to " + signed(r.boot.hi, 2) : "n/a", r.name]; }),
      hovertemplate: "%{customdata[3]}<br>Sharpe %{x:.2f}, %{customdata[0]}% a year, worst fall %{customdata[1]}%<br>95% interval on its edge over buy and hold: %{customdata[2]}<extra></extra>" }],
      { showlegend: false, hovermode: "closest", xaxis: K.axis({ title: { text: "Sharpe ratio" }, range: [0, 0.95] }), yaxis: K.axis({ type: "category", automargin: true, tickfont: { size: 10.5 } }), margin: { l: 250, r: 16, t: 16 } });
    var CC = { bench: [PINK, 2, "solid"], single: [AQUA, 1.6, "dash"], old: [HAZE, 1.6, "dot"], mid: [LAMP, 1.6, "dashdot"], team: [GOLD_HI, 2.8, "solid"] };
    K.plot(bCv, T.curves.lines.map(function (l) { var c = CC[l.kind], nm = l.name.split(":")[0].replace(", no chain of command", ""); return { x: T.curves.d, y: l.y, mode: "lines", name: nm, line: { color: c[0], width: c[1], dash: c[2] }, hovertemplate: "%{y:.0f}<extra>" + nm + "</extra>" }; }),
      { xaxis: K.axis({ type: "date" }), yaxis: K.axis({ title: { text: "Growth of 100" }, type: "log" }), margin: { r: 16 } });
    s3.appendChild(K.table(["Version of the desk", "Return a year", "Sharpe ratio", "Edge over buy and hold", "95% interval", "Worst fall", "Result"], T.ladder.map(function (r) {
      return { hot: r.kind === "team", cells: [r.name, signed(r.ret, 1) + "%", num(r.sharpe, 2), r.boot ? signed(r.sharpe - hold.sharpe, 2) : "", r.boot ? signed(r.boot.lo, 2) + " to " + signed(r.boot.hi, 2) : "", num(r.maxdd, 0) + "%", r.kind === "bench" ? "The benchmark" : r.beat_sharpe && r.beat_total ? "Beats buy and hold" : r.beat_sharpe ? "Beats it for the risk taken, not on return" : "Does not"] }; }), "rv-wide"));
    s3.appendChild(K.table(["Market", "Desk: return a year", "Sharpe", "Worst fall", "Buy and hold: return", "Sharpe", "Worst fall", "Desk invested"], T.by_market.map(function (m) {
      return { hot: m.team.sharpe > m.hold.sharpe, cells: [m.name + " (" + m.code + ")", signed(m.team.ret, 1) + "%", num(m.team.sharpe, 2), num(m.team.maxdd, 0) + "%", signed(m.hold.ret, 1) + "%", num(m.hold.sharpe, 2), num(m.hold.maxdd, 0) + "%", num(m.invested, 0) + "% of days"] }; })));

    var hv = Mth.hvf, el = Mth.elliott, ic = Mth.ict, li = Mth.lit, noRisk = L["Full chain without the risk team"], eq = L["Full chain, every analyst trusted equally"], sh = L["Full chain, allowed to go short"], avg = L["Pattern analysts, every idea averaged, no chain of command"], pick = L["Pattern analysts, the ideas that worked, no chain of command"], old = L["Pattern analysts, one fixed drawing each, daily, no chain of command"];
    var out = function (z) { return z.sharpe > z.placebo.drift.hi ? "above" : z.sharpe >= z.placebo.drift.lo ? "inside" : "below"; };
    K.findings(root, "What the rebuilt desk shows", [
      "The timeframe was the mistake. On daily bars the four methods made next to nothing or lost money from " + T.oos + " to " + T.last.slice(0, 4) + ": Sharpe ratios of " + [hv, el, ic, li].map(function (m) { return signed(m.D.sharpe, 2); }).join(", ") + " for funnels, Elliott, ICT and LIT. On weekly bars all four did: " + [hv, el, ic, li].map(function (m) { return signed(m.W.sharpe, 2); }).join(", ") + ". A weekly funnel trade averaged " + signed(hv.W.mean, 1) + "% and won " + num(hv.W.hit, 0) + "% of the time; a daily one averaged " + signed(hv.D.mean, 1) + "% and won " + num(hv.D.hit, 0) + "%.",
      "How much of that is the pattern and how much is simply being in a rising market? The same ideas were run on 20 sets of random walks with each market's own drift and volatility, which have no patterns in them. Weekly funnels score " + out(hv.W) + " that range (" + signed(hv.W.placebo.drift.lo, 2) + " to " + signed(hv.W.placebo.drift.hi, 2) + "), weekly Elliott " + out(el.W) + " it, weekly ICT " + out(ic.W) + " and weekly LIT " + out(li.W) + ". Furthest above its range is " + [["the funnel", hv], ["Elliott wave", el], ["ICT", ic], ["LIT", li]].sort(function (x, y) { return (y[1].W.sharpe - y[1].W.placebo.drift.hi) - (x[1].W.sharpe - x[1].W.placebo.drift.hi); })[0][0] + ", which has the clearest case for being more than exposure. To March 2024 that was the funnel, whose lead has since shrunk to almost nothing.",
      "One drawing was not a fair test of a method. The single daily rule each analyst used in the first swarm scored " + [hv, el, ic, li].map(function (m) { return signed(m.one.sharpe, 2); }).join(", ") + ". Holding every drawing of the same method scored " + [hv, el, ic, li].map(function (m) { return signed(m.all.sharpe, 2); }).join(", ") + ", and trading only those that had worked over the previous ten years " + [hv, el, ic, li].map(function (m) { return signed(m.sel.sharpe, 2); }).join(", ") + ".",
      "Past results carried forward for some methods and not others. Funnel drawings that worked before " + T.half + " tended to work after it (rank correlation " + signed(hv.persist, 2) + "), and so did Elliott's (" + signed(el.persist, 2) + "). For ICT and LIT there was no such link (" + signed(ic.persist, 2) + " and " + signed(li.persist, 2) + "), so choosing their winners is closer to guessing. Put together, the four analysts picking their own winners scored " + num(pick.sharpe, 2) + " against " + num(avg.sharpe, 2) + " for holding every idea: selection helped inside a method and did not help across them.",
      "The full desk beat buy and hold for the risk it took, and made less money. Sharpe ratio " + num(team.sharpe, 2) + " against " + num(hold.sharpe, 2) + ", worst fall " + num(team.maxdd, 0) + "% against " + num(hold.maxdd, 0) + "%, return " + signed(team.ret, 1) + "% a year against " + signed(hold.ret, 1) + "%. Scaled " + num(T.scaled.k, 1) + " times to carry buy and hold's risk it would have returned " + signed(T.scaled.ret, 1) + "% a year with a worst fall of " + num(T.scaled.maxdd, 0) + "%. The 95% interval on its Sharpe edge is " + signed(team.boot.lo, 2) + " to " + signed(team.boot.hi, 2) + ", which includes zero: " + T.years + " years is not enough to call it proven.",
      "For the risk taken it was slightly ahead on " + (T.by_market.every(function (m) { return m.team.sharpe > m.hold.sharpe; }) ? "all four markets, by a few hundredths of a Sharpe ratio each: " : T.by_market.filter(function (m) { return m.team.sharpe > m.hold.sharpe; }).length + " of the four markets: ") + T.by_market.map(function (m) { return m.name + " " + num(m.team.sharpe, 2) + " against " + num(m.hold.sharpe, 2); }).join(", ") + ". The gain on the two share indices is mostly smaller falls: " + T.by_market.slice(0, 2).map(function (m) { return num(m.team.maxdd, 0) + "% against " + num(m.hold.maxdd, 0) + "%"; }).join(" and ") + ".",
      "What each layer of the organisation did. The risk team earned its place: without it the Sharpe ratio is " + num(noRisk.sharpe, 2) + " and the worst fall " + num(noRisk.maxdd, 0) + "%. Weighting analysts by their recent record did not: trusting them equally scored " + num(eq.sharpe, 2) + ". Letting the desk go short cost it, at " + num(sh.sharpe, 2) + ". And the first swarm's design, one daily drawing per method with no chain, scored " + num(old.sharpe, 2) + ".",
      "A placebo caught an error in this test. Before any result was believed, all " + T.ideas.length + " ideas were run on random walks with no drift, where nothing can work. The first run scored there. The cause was that setups were taken in the order they formed and not the order they triggered, which let a later trade block an earlier one, a quiet use of the future. It is fixed, and every method now centres on zero on random walks.",
      "How this differs from TradingAgents. That framework's agents are language models that read news, filings and social media, debate in prose, and were tested on three shares over a few months of 2024. Nothing here is a language model and there is no news. The chain of command is the same, each step is an explicit rule on prices, and the test is four futures over " + T.years + " years.",
      "Limits. Bars are built from daily closes, so a week's high is its highest close and stops are filled at the close. " + T.ideas.length + " ideas is a lot of chances to be lucky, which is what the yearly selection and the placebo are there to control. Weekly trades are long more often than short and last months, so some of what they earn is the market's own rise. Method: lab/team.py. A backtest on historical data, not investment advice."
    ]);
    root.appendChild(h("p", { class: "fig-text muted" }, ["The chain of command follows ", h("a", { class: "link", href: "https://tradingagents-ai.github.io/", target: "_blank", rel: "noopener", text: "TradingAgents: Multi-Agents LLM Financial Trading Framework" }), " (Xiao, Sun, Luo and Wang, 2024). On testing chart patterns as explicit rules: Lo, Mamaysky and Wang, Foundations of Technical Analysis, Journal of Finance, 2000. On the danger of trying many rules: Sullivan, Timmermann and White, Data-Snooping, Technical Trading Rule Performance, and the Bootstrap, Journal of Finance, 1999."]));
    K.enhance(root);
    me.stop = function () { stop(); board.destroy(); };
  }

  window.Team = {
    mount: function (root) {
      var status = h("p", { class: "muted lab-status", text: "Loading the desk." }); root.appendChild(status);
      Promise.all([K.loadScript("data/team-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () { if (!root.isConnected) return; root.removeChild(status); build(root); })
        .catch(function (e) { status.textContent = "The desk could not load. Reload the page to try again."; if (window.console) console.error(e); });
    },
    cleanup: function () { live.forEach(function (m) { m.alive = false; if (m.stop) m.stop(); }); live = []; }
  };
})();
