/*
  Macro dashboard: money, the yield curve, jobs, prices, debt and gold.

  Data: data/macro-data.js, written by lab/macro_dashboard.py from the St. Louis
  Fed's FRED-MD and FRED-QD research panels, a public gold series and Robert
  Shiller's S&P 500 series. Year-on-year rates are worked out here; everything
  that needs a model or a test is computed in the Python script.
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors;
  var PINK = "#e24d8b", AQUA = "#00a888", VIOLET = "#9887ef";
  var token = 0;

  function signed(x, d) { return (x > 0 ? "+" : x < 0 ? "-" : "") + num(Math.abs(x), d); }
  function yoy(a, n) { return a.map(function (v, i) { return i < n || v == null || a[i - n] == null ? null : 100 * (v / a[i - n] - 1); }); }
  function last(a) { for (var i = a.length - 1; i >= 0; i--) if (a[i] != null) return a[i]; return null; }

  function build(root) {
    var M = window.MACRO, S = M.s, D = M.dates.map(function (d) { return d + "-01"; }), N = D.length;
    var QD = M.q.dates.map(function (q) { return q.slice(0, 4) + "-" + ("0" + (3 * (+q.slice(5)) - 2)).slice(-2) + "-01"; });
    var m2g = yoy(S.m2, 12), cpig = yoy(S.cpi, 12), pceg = yoy(S.pce, 12), ppig = yoy(S.ppi, 12), jobs = yoy(S.payrolls, 12);
    var spread = S.gs10.map(function (v, i) { return v == null || S.tb3[i] == null ? null : +(v - S.tb3[i]).toFixed(2); });
    var real10 = S.gs10.map(function (v, i) { return cpig[i] == null ? null : v - cpig[i]; });
    var starts = [{ id: "1960-01", label: "1960" }, { id: "1990-01", label: "1990" }, { id: "2008-01", label: "2008" }, { id: "2019-01", label: "2019" }];
    var from = "1990-01", a = M.dates.indexOf(from);

    root.setAttribute("data-link", "page");
    var curveExplorer = h("section", { class: "research-anchor", "aria-label": "Interactive Treasury maturity and spread explorer" });
    root.appendChild(curveExplorer);
    if (window.YieldExplorer) window.YieldExplorer.build(curveExplorer);
    root.appendChild(h("div", { class: "filter" }, [K.seg("Show from", starts, from, function (id) { from = id; a = M.dates.indexOf(id); draw(); })]));
    var tiles = h("div", { class: "stats" }, [
      K.stat("Money supply (M2)", signed(last(m2g), 1) + "%", "year on year, " + K.monthName(M.asof)),
      K.stat("Yield curve", signed(last(spread), 2) + " pts", "10-year minus 3-month"),
      K.stat("Unemployment", num(last(S.unrate), 1) + "%", "payrolls " + signed(last(jobs), 1) + "% on the year"),
      K.stat("Consumer prices", signed(last(cpig), 1) + "%", "CPI, year on year"),
      K.stat("Producer prices", signed(last(ppig), 1) + "%", "PPI finished goods, year on year"),
      K.stat("Gold", "$" + num(last(S.gold), 0), "monthly average, per ounce")
    ]);
    root.appendChild(tiles);

    function cell(grid, title, height) {
      var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" });
      b.style.height = K.scaled(height || 330) + "px"; c.appendChild(b); grid.appendChild(c);
      return b;
    }
    function grid(sec, cls) { var g = h("div", { class: "plot-grid " + (cls || "") }); sec.appendChild(g); return g; }
    function shade() {
      return M.rec.filter(function (r) { return r[1] >= a; }).map(function (r) {
        return { type: "rect", xref: "x", yref: "paper", x0: D[Math.max(r[0], a)], x1: D[r[1]], y0: 0, y1: 1, fillcolor: "rgba(228,232,255,0.08)", line: { width: 0 }, layer: "below" };
      });
    }
    function line(name, y, color, extra) {
      var t = { x: D.slice(a), y: y.slice(a), mode: "lines", name: name, line: { color: color, width: 2 }, hovertemplate: "%{y:.2f}<extra>" + name + "</extra>" };
      for (var k in extra || {}) t[k] = extra[k];
      return t;
    }
    var zero = { type: "line", xref: "paper", x0: 0, x1: 1, y0: 0, y1: 0, line: { color: C.HAZE, width: 1 } };

    // ---- 1. money
    var s1 = K.fig(root, "Money and prices", "M2 is the broad money supply: cash, deposits and money-market funds. When it grows much faster than the economy, prices tend to follow, with a long delay. Shaded bands are US recessions.");
    var g1 = grid(s1, "wide-left"), b1a = cell(g1, "Money growth and inflation, % year on year"), b1b = cell(g1, "How far money leads prices");
    var note1 = h("p", { class: "fig-text" }); s1.appendChild(note1);

    // ---- 2. yield curve
    var s2 = K.fig(root, "The yield curve and its inversions", "Normally a 10-year loan to the government pays more than a 3-month one. When short rates rise above long rates the curve is inverted: markets expect rates to fall, which usually means they expect trouble.");
    var g2 = grid(s2), b2a = cell(g2, "10-year and 3-month Treasury rates, %"), b2b = cell(g2, "The spread, percentage points. Below zero is inverted");
    var invSlot = h("div"); s2.appendChild(invSlot);
    var s2m = K.fig(root, "Turning the curve into a probability", "A logistic regression of \u201crecession within 12 months\u201d on the spread alone, the classic Estrella and Mishkin model. Each month's probability comes from a model fitted only on outcomes already known at that date.");
    var b2c = K.box(s2m, 340);
    var modelTiles = h("div", { class: "stats" }); s2m.appendChild(modelTiles);
    var note2 = h("p", { class: "fig-text" }); s2m.appendChild(note2);

    // ---- 3. jobs
    var s3 = K.fig(root, "Jobs", "Payroll growth shows the pace of hiring. The Sahm rule turns the unemployment rate into a recession signal: the 3-month average rising half a point above its low of the past year.");
    var g3 = grid(s3), b3a = cell(g3, "Payroll employment, % year on year, and unemployment rate, %"), b3b = cell(g3, "Sahm rule indicator, percentage points");
    var note3 = h("p", { class: "fig-text" }); s3.appendChild(note3);

    // ---- 4. prices
    var s4 = K.fig(root, "Consumer and producer prices", "CPI is what households pay, PCE is the Federal Reserve's preferred measure, and PPI is what producers receive for finished goods. Producer prices swing harder and are often read as an early signal.");
    var g4 = grid(s4, "wide-left"), b4a = cell(g4, "Inflation three ways, % year on year"), b4b = cell(g4, "Does PPI lead CPI?");
    var note4 = h("p", { class: "fig-text" }); s4.appendChild(note4);

    // ---- 5. debt cycle
    var s5 = K.fig(root, "The debt cycle", "Ray Dalio's template in Big Debt Crises: debt grows faster than income for decades until servicing it becomes the constraint. The way out is some mix of spending cuts, restructuring, redistribution and money creation, and it goes well when nominal growth is held above nominal interest rates, so debt burdens shrink without a slump.");
    var g5 = grid(s5), b5a = cell(g5, "Debt against income, %"), b5b = cell(g5, "Nominal growth minus the 10-year yield, points");
    var note5 = h("p", { class: "fig-text" }); s5.appendChild(note5);

    // ---- 6. debasement
    var s6 = K.fig(root, "Debasement and gold", "Luke Gromen's argument, as I read it: US deficits are structural, foreign central banks stopped adding to their Treasury holdings about a decade ago and have bought gold instead, so the likely exit is low real rates and money creation. If that is right, gold should outrun both the money supply and long-dated Treasuries. These charts test that against the record.");
    var g6 = grid(s6), b6a = cell(g6, "Growth of 100 since the start of the window, log scale"), b6b = cell(g6, "Gold measured against money and against bonds, start = 100");
    var b6c = K.box(s6, 300);
    var note6 = h("p", { class: "fig-text" }); s6.appendChild(note6);

    // ---- 7. calendar
    var s7 = K.fig(root, "What is due next", "Scheduled US releases, live from TradingView. The series above are monthly and end in " + K.monthName(M.asof) + ".");
    var cal = h("div", { class: "tv-slot" }); s7.appendChild(cal);
    if (window.Markets && window.Markets.tv) window.Markets.tv(cal, "embed-widget-events.js", { colorTheme: "dark", isTransparent: true, width: "100%", height: 460, locale: "en", importanceFilter: "0,1", countryFilter: "us" }, 460);

    function draw() {
      var sh = shade();
      K.plot(b1a, [line("M2 money supply", m2g, C.GOLD), line("Consumer prices (CPI)", cpig, C.BLUE)], { shapes: sh.concat([zero]), yaxis: K.axis({ ticksuffix: "%" }) });
      var L = M.lead.money, pk = L.all.indexOf(Math.max.apply(null, L.all)), pk2 = L.since2000.indexOf(Math.max.apply(null, L.since2000));
      K.plot(b1b, [
        { type: "bar", x: L.lags, y: L.all, name: "1960 to " + M.asof.slice(0, 4), marker: { color: C.BLUE }, hovertemplate: "M2 growth %{x} months earlier: %{y:.2f}<extra></extra>" },
        { type: "bar", x: L.lags, y: L.since2000, name: "Since 2000", marker: { color: C.GOLD }, hovertemplate: "M2 growth %{x} months earlier: %{y:.2f}<extra></extra>" }
      ], { barmode: "group", bargap: 0.25, hovermode: "closest", xaxis: K.axis({ title: { text: "Months that money growth leads inflation" }, dtick: 6 }), yaxis: K.axis({ title: { text: "Correlation" } }) });
      note1.textContent = "Inflation today lines up best with money growth " + L.lags[pk] + " months earlier over the whole record (correlation " + num(L.all[pk], 2) + "), and " + L.lags[pk2] +
        " months earlier since 2000 (" + num(L.since2000[pk2], 2) + "). The 2020 surge in M2, to a peak of " + num(Math.max.apply(null, m2g.filter(function (v) { return v != null; })), 0) +
        "% on the year, was followed by the highest inflation in forty years. Money is now growing at " + num(last(m2g), 1) + "%.";

      var inv = M.inversions.filter(function (e) { return M.dates.indexOf(e.end) >= a; }).map(function (e) {
        return { type: "rect", xref: "x", yref: "paper", x0: e.start + "-01", x1: e.end + "-01", y0: 0, y1: 1, fillcolor: "rgba(226,77,139,0.13)", line: { width: 0 }, layer: "below" };
      });
      K.plot(b2a, [line("10-year", S.gs10, C.BLUE), line("3-month", S.tb3, C.GOLD)], { shapes: sh, yaxis: K.axis({ ticksuffix: "%" }) });
      K.plot(b2b, [line("10-year minus 3-month", spread, C.ICE, { fill: "tozeroy", fillcolor: "rgba(125,146,255,0.16)" })], { shapes: sh.concat(inv, [zero]) });
      invSlot.textContent = "";
      invSlot.appendChild(K.table(["Inverted from", "Until", "Months inverted", "Deepest", "Recession began", "Months of warning"], M.inversions.map(function (e) {
        return { hot: !e.recession, cells: [K.monthName(e.start + "-01"), K.monthName(e.end + "-01"), String(e.months), num(e.low, 2) + " pts", e.recession ? K.monthName(e.recession + "-01") : "None within three years", e.lead == null ? "" : String(e.lead)] };
      })));

      var P = M.model, pa = Math.max(a, P.start);
      K.plot(b2c, [{ x: D.slice(pa), y: P.prob.slice(pa).map(function (v) { return v == null ? null : 100 * v; }), mode: "lines", name: "Probability of recession within 12 months", line: { color: C.GOLD, width: 2 }, fill: "tozeroy", fillcolor: "rgba(189,147,60,0.14)", hovertemplate: "%{y:.0f}%<extra></extra>" }],
        { shapes: sh.filter(function (r) { return r.x1 >= D[pa]; }).concat([{ type: "line", xref: "paper", x0: 0, x1: 1, y0: 30, y1: 30, line: { color: C.HAZE, width: 1, dash: "dash" } }]),
          yaxis: K.axis({ ticksuffix: "%", range: [0, 100] }), showlegend: false,
          annotations: [{ xref: "paper", x: 0, y: 30, xanchor: "left", yanchor: "bottom", showarrow: false, text: "30% alert line", font: { color: C.HAZE, size: 11 } }] });
      var c30 = P.cuts[1];
      modelTiles.textContent = "";
      modelTiles.appendChild(K.stat("Latest reading", num(100 * last(P.prob), 0) + "%", "with the spread at " + signed(last(spread), 2)));
      modelTiles.appendChild(K.stat("Ranking skill (AUC)", num(P.auc, 2), "0.5 is a coin toss, 1 is perfect"));
      modelTiles.appendChild(K.stat("When it said 30% or more", num(100 * c30.precision, 0) + "% right", c30.flagged + " months flagged"));
      modelTiles.appendChild(K.stat("Recession months caught", num(100 * c30.recall, 0) + "%", "at the 30% line"));
      modelTiles.appendChild(K.stat("Base rate", num(100 * P.positives, 0) + "%", "of months had a recession ahead"));
      var hit = M.inversions.filter(function (e) { return e.recession; }), leads = hit.map(function (e) { return e.lead; });
      note2.textContent = "Of " + M.inversions.length + " inversions since 1959, " + hit.length + " were followed by a recession within three years, after " + Math.min.apply(null, leads) + " to " + Math.max.apply(null, leads) +
        " months. Two were not: 1966, and the inversion of 2022 to 2024, the longest in the record at " + M.inversions[M.inversions.length - 1].months + " months, with no recession dated since. The 1990 recession arrived without this measure inverting at all. " +
        "Scored out of sample over " + P.n + " months from 1980, the model ranks risk better than chance (AUC " + num(P.auc, 2) + ") but is far from sufficient on its own. Only about one month in five is a positive, so accuracy would flatter it: precision and recall are the honest scores.";

      K.plot(b3a, [line("Payrolls, % year on year", jobs, C.BLUE), line("Unemployment rate, %", S.unrate, C.GOLD)], { shapes: sh.concat([zero]), yaxis: K.axis({ range: a < M.dates.indexOf("2019-01") ? [-8, 12] : [-14, 16] }) });
      K.plot(b3b, [line("Sahm rule", S.sahm, C.ICE, { fill: "tozeroy", fillcolor: "rgba(125,146,255,0.16)" })], {
        shapes: sh.concat([{ type: "line", xref: "paper", x0: 0, x1: 1, y0: 0.5, y1: 0.5, line: { color: PINK, width: 1.5, dash: "dash" } }]), yaxis: K.axis({ range: [-0.3, a < M.dates.indexOf("2019-01") ? 4 : 10] }),
        annotations: [{ xref: "paper", x: 0, y: 0.5, xanchor: "left", yanchor: "bottom", showarrow: false, text: "0.5: the trigger", font: { color: PINK, size: 11 } }] });
      var real = M.sahm_hits.filter(function (x) { return Math.abs(x.months_after_start) <= 8; }), late = M.sahm_hits.filter(function (x) { return Math.abs(x.months_after_start) > 8; });
      note3.textContent = "The rule has triggered " + M.sahm_hits.length + " times since 1960. " + real.length + " came within eight months of a recession's start, typically " +
        num(real.reduce(function (s, x) { return s + x.months_after_start; }, 0) / real.length, 0) + " months after it began: it confirms early, it does not predict. " + late.length + " were false alarms, in " +
        late.map(function (x) { return K.monthName(x.date + "-01"); }).join(" and ") + ". Payrolls are now growing " + num(last(jobs), 1) + "% on the year with unemployment at " + num(last(S.unrate), 1) + "%.";

      K.plot(b4a, [line("PPI, finished goods", ppig, PINK), line("CPI", cpig, C.BLUE), line("PCE", pceg, C.GOLD)], { shapes: sh.concat([zero]), yaxis: K.axis({ ticksuffix: "%" }) });
      var LP = M.lead.ppi, top = LP.all.indexOf(Math.max.apply(null, LP.all));
      K.plot(b4b, [{ type: "bar", x: LP.lags, y: LP.all, marker: { color: LP.lags.map(function (l, i) { return i === top ? C.GOLD : C.BLUE; }) }, hovertemplate: "PPI %{x} months earlier: %{y:.2f}<extra></extra>" }],
        { hovermode: "closest", showlegend: false, xaxis: K.axis({ title: { text: "Months that PPI leads CPI (negative: CPI leads)" }, dtick: 3 }), yaxis: K.axis({ title: { text: "Correlation" }, range: [0.4, 0.95] }) });
      note4.textContent = "Less than its reputation suggests. The correlation between the two peaks when PPI is " + (LP.lags[top] === 0 ? "not shifted at all" : "shifted by " + LP.lags[top] + " month" + (LP.lags[top] === 1 ? "" : "s")) +
        " (" + num(LP.all[top], 2) + "). They move together, PPI simply moves further. Latest: CPI " + num(last(cpig), 1) + "%, PCE " + num(last(pceg), 1) + "%, PPI " + num(last(ppig), 1) + "%.";

      var qa = 0; while (qa < QD.length && QD[qa] < D[a]) qa++;
      function ql(name, y, color) { return { x: QD.slice(qa), y: y.slice(qa), mode: "lines", name: name, line: { color: color, width: 2 }, connectgaps: true, hovertemplate: "%{y:.1f}<extra>" + name + "</extra>" }; }
      K.plot(b5a, [ql("Federal debt, % of GDP", M.q.debt, C.GOLD), ql("Household liabilities, % of disposable income", M.q.household, C.BLUE)], { shapes: sh, yaxis: K.axis({ ticksuffix: "%" }) });
      K.plot(b5b, [{ type: "bar", x: QD.slice(qa), y: M.q.gap.slice(qa), name: "Growth minus yield", marker: { color: M.q.gap.slice(qa).map(function (v) { return v >= 0 ? AQUA : PINK; }) }, hovertemplate: "%{y:+.1f} pts<extra></extra>" }],
        { shapes: sh, showlegend: false, bargap: 0, yaxis: K.axis({ range: [-12, 14] }) });
      var gapNow = last(M.q.gap), debtNow = last(M.q.debt), hhNow = last(M.q.household), hhMax = Math.max.apply(null, M.q.household.filter(function (v) { return v != null; }));
      var g10 = M.q.gap.slice(-40).filter(function (v) { return v > 0; }).length;
      note5.textContent = "Household debt peaked at " + num(hhMax, 0) + "% of income in 2007 and has since fallen to " + num(hhNow, 0) + "%. The debt did not vanish, it moved: federal debt has gone from " + num(M.q.debt[M.q.dates.indexOf("2007Q4")], 0) + "% of GDP to " + num(debtNow, 0) +
        "% over the same years. Green bars are quarters when the economy grew faster than the government's borrowing cost, the condition under which a debt burden can shrink quietly. That held in " + g10 + " of the last 40 quarters, and the gap is now " + signed(gapNow, 1) + " points.";

      function rebased(y, base) { var b0 = y[base]; return y.slice(base).map(function (v) { return v == null ? null : 100 * v / b0; }); }
      var base = a; while (S.gold[base] == null || S.sp500[base] == null) base++;
      function gl(name, y, color) { return { x: D.slice(base), y: rebased(y, base), mode: "lines", name: name, line: { color: color, width: 2 }, hovertemplate: "%{y:,.0f}<extra>" + name + "</extra>" }; }
      K.plot(b6a, [gl("Gold", S.gold, C.GOLD), gl("S&P 500, price only", S.sp500, C.BLUE), gl("10-year Treasury, total return", S.bonds, AQUA), gl("M2 money supply", S.m2, PINK), gl("Consumer prices", S.cpi, VIOLET)],
        { shapes: sh, yaxis: K.axis({ type: "log", dtick: 0.30103, tickformat: ",.0f" }) });
      var gm = S.gold.map(function (v, i) { return v == null ? null : v / S.m2[i]; }), gb = S.gold.map(function (v, i) { return v == null ? null : v / S.bonds[i]; });
      K.plot(b6b, [gl("Gold divided by M2", gm, C.GOLD), gl("Gold divided by the Treasury index", gb, C.BLUE)],
        { shapes: sh.concat([{ type: "line", xref: "paper", x0: 0, x1: 1, y0: 100, y1: 100, line: { color: C.HAZE, width: 1 } }]), yaxis: K.axis({ type: "log", dtick: 0.30103, tickformat: ",.0f" }) });
      K.plot(b6c, [line("Real 10-year yield (yield minus CPI inflation)", real10, C.ICE, { fill: "tozeroy", fillcolor: "rgba(125,146,255,0.14)" })], { shapes: sh.concat([zero]), showlegend: false, yaxis: K.axis({ ticksuffix: "%", title: { text: "Real 10-year yield" } }) });
      var i71 = M.dates.indexOf("1971-08"), e = N - 1, x = function (s) { return last(s) / s[i71]; };
      var i20 = M.dates.indexOf("2020-01"), gb20 = (gb[e] / gb[i20] - 1) * 100, gm20 = (gm[e] / gm[i20] - 1) * 100;
      var neg = real10.slice(i20).filter(function (v) { return v != null && v < 0; }).length;
      note6.textContent = "Since the dollar's link to gold ended in August 1971, the money supply has grown " + num(x(S.m2), 0) + "-fold, consumer prices " + num(x(S.cpi), 1) + "-fold and gold " + num(x(S.gold), 0) +
        "-fold. Since January 2020 gold has gained " + num(gm20, 0) + "% against the money supply and " + num(gb20, 0) + "% against a 10-year Treasury held with its coupons reinvested, and the real 10-year yield was negative in " + neg + " of those " + (N - i20) +
        " months. That is the pattern the debasement thesis predicts. It is also one episode: from 1980 to 2000 the same ratio fell for twenty years while real yields were high. The Treasury index is rebuilt from yields, so treat it as a close approximation.";
    }
    draw();
    K.enhance(root);

    var hits = M.inversions.filter(function (e) { return e.recession; });
    K.findings(root, "What the data says", [
      "Money growth leads inflation by one and a half to two years. It is the slowest signal here and one of the more reliable.",
      hits.length + " of " + M.inversions.length + " yield-curve inversions since 1959 were followed by a recession. The most recent, and longest, has not been.",
      "A recession model built on the curve alone has real but modest skill out of sample (AUC " + num(M.model.auc, 2) + "). It belongs in a dashboard, not in charge.",
      "The Sahm rule confirms a recession a few months in. Its 2024 trigger was a false alarm.",
      "Producer prices do not lead consumer prices by any useful margin in this record. They amplify the same move.",
      "Debt has moved from households to the government since 2008, and growth has mostly stayed above borrowing costs, which is what has kept it manageable.",
      "Sources: FRED-MD and FRED-QD (St. Louis Fed research panels), a public monthly gold series, Robert Shiller's S&P 500 data, NBER recession dates. Code: lab/prepare_macro.py and lab/macro_dashboard.py."
    ]);
  }

  window.Macro = {
    mount: function (root) {
      var mine = ++token, status = h("p", { class: "muted lab-status", text: "Loading the charts." });
      root.appendChild(status);
      Promise.all([K.loadScript("data/macro-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () {
        if (mine !== token || !root.isConnected) return;
        root.removeChild(status);
        build(root);
      }).catch(function () { status.textContent = "The charts could not load. They need an internet connection to fetch the Plotly library. Reload the page to try again."; });
    }
  };
})();
