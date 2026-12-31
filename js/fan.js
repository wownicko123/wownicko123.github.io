/*
  The path fan: many simulated futures for one market, drawn from "now".

  Two ways of producing the paths
    Bootstrap  filtered historical simulation, run in the browser. Past days,
               each divided by the volatility of its time, are redrawn as whole
               days (so markets keep moving together) and rescaled to today's
               volatility. 1,000 paths for any date.
    TimeGrad   an autoregressive diffusion model (lab/timegrad.py). 250 paths
               sampled in Python for eight dates in the test period.

  Because whole days are drawn jointly, a cross such as EUR/GBP or NQ/ES gets a
  coherent fan from the same paths as its two legs.

  Scores shown under the chart come from the walk-forward test in
  lab/timegrad.py. Nothing here is fitted to the dates on display.
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit;
  var H = 20, HIST = 70, LAMBDA = 0.94, WINDOW = 750, N_BOOT = 1000;
  var token = 0;
  var LIST = [
    { group: "Futures", panel: "fut", id: "ES", label: "S&P 500 futures (ES)", legs: [["ES", 1]] },
    { group: "Futures", panel: "fut", id: "NQ", label: "Nasdaq 100 futures (NQ)", legs: [["NQ", 1]] },
    { group: "Futures", panel: "fut", id: "GC", label: "Gold futures (GC)", legs: [["GC", 1]] },
    { group: "Futures", panel: "fut", id: "SI", label: "Silver futures (SI)", legs: [["SI", 1]] },
    { group: "Futures", panel: "fut", id: "NQ-ES", label: "NQ / ES ratio", legs: [["NQ", 1], ["ES", -1]] },
    { group: "Futures", panel: "fut", id: "GC-SI", label: "Gold / silver ratio", legs: [["GC", 1], ["SI", -1]] },
    { group: "Currencies", panel: "fx", id: "EURUSD", label: "EUR/USD", legs: [["EUR", 1]] },
    { group: "Currencies", panel: "fx", id: "GBPUSD", label: "GBP/USD", legs: [["GBP", 1]] },
    { group: "Currencies", panel: "fx", id: "AUDUSD", label: "AUD/USD", legs: [["AUD", 1]] },
    { group: "Currencies", panel: "fx", id: "CADUSD", label: "CAD/USD", legs: [["CAD", 1]] },
    { group: "Currencies", panel: "fx", id: "CHFUSD", label: "CHF/USD", legs: [["CHF", 1]] },
    { group: "Cross pairs", panel: "fx", id: "EURGBP", label: "EUR/GBP", legs: [["EUR", 1], ["GBP", -1]] },
    { group: "Cross pairs", panel: "fx", id: "EURCHF", label: "EUR/CHF", legs: [["EUR", 1], ["CHF", -1]] },
    { group: "Cross pairs", panel: "fx", id: "AUDCAD", label: "AUD/CAD", legs: [["AUD", 1], ["CAD", -1]] },
    { group: "Cross pairs", panel: "fx", id: "GBPJPY", label: "GBP/JPY", legs: [["GBP", 1], ["JPY", -1]], bootOnly: true },
    { group: "Cross pairs", panel: "fx", id: "EURJPY", label: "EUR/JPY", legs: [["EUR", 1], ["JPY", -1]], bootOnly: true }
  ];

  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function px(v) { return v >= 1000 ? num(v, 0) : v >= 20 ? num(v, 2) : num(v, 4); }
  function quantile(sorted, q) { var p = (sorted.length - 1) * q, i = Math.floor(p), f = p - i; return sorted[i] + (sorted[Math.min(i + 1, sorted.length - 1)] - sorted[i]) * f; }

  function panels() {
    var MK = window.MARKETS, PR = window.PAIRS, out = {};
    function make(dates, P, codes) {
      var R = {}, V = {};
      codes.forEach(function (c) {
        var r = [0], v = [], cur = 0, k;
        for (k = 1; k < dates.length; k++) r.push(Math.log(P[c][k] / P[c][k - 1]));
        for (k = 1; k <= 20; k++) cur += r[k] * r[k] / 20;
        for (k = 0; k < dates.length; k++) { cur = LAMBDA * cur + (1 - LAMBDA) * r[k] * r[k]; v.push(Math.sqrt(cur)); }
        R[c] = r; V[c] = v;
      });
      return { dates: dates, P: P, R: R, V: V, codes: codes };
    }
    out.fut = make(MK.dates, PR.fut_close, ["ES", "NQ", "GC", "SI"]);
    out.fx = make(PR.fx.dates, PR.fx.px, PR.fx.codes);
    return out;
  }

  function build(root, options) {
    var mine = token, PN = panels(), F = window.FAN;
    var tgCodes = { fut: F.futures.codes, fx: F.fx.codes.map(function (c) { return c.slice(0, 3); }) };
    var tgFans = { fut: F.futures.fans, fx: F.fx.fans };
    var inst = LIST[0], model = "boot", origin = 0, seedBump = 0, reveal = true, paths = [], t0 = 0, raf = 0, playing = null, auto = true;   // auto: the page started the replay and the visitor has not yet taken over

    var sel = h("select", { id: "fan-inst", class: "select" });
    ["Futures", "Currencies", "Cross pairs"].forEach(function (g) {
      var og = h("optgroup", { label: g });
      LIST.filter(function (x) { return x.group === g; }).forEach(function (x) { og.appendChild(h("option", { value: x.id, text: x.label })); });
      sel.appendChild(og);
    });
    var modelSeg = K.seg("Model", [{ id: "boot", label: "Bootstrap, 1,000 live paths" }, { id: "tg", label: "TimeGrad diffusion, 250 paths" }], model, function (id) { setModel(id); });
    var sl = UI.slider("fan-date", "Forecast from", 0, 1, 1, 0, function (v) { return v; });
    var again = h("button", { class: "mini-btn ghost", type: "button", text: "Resample" });
    var show = h("button", { class: "mini-btn", type: "button", text: "Hide what happened" });
    var latest = h("button", { class: "mini-btn ghost", type: "button", text: "Latest forecast" });
    var play = h("button", { class: "mini-btn ghost", type: "button", text: "Play through time" });
    root.appendChild(h("div", { class: "filter fan-controls" }, [h("label", { class: "ctrl-select", for: "fan-inst" }, [h("span", { text: "Market" }), sel]), modelSeg, sl.wrap]));
    var head = h("div", { class: "fan-head" });
    var canvas = h("canvas", { class: "fan-canvas", role: "img", "aria-label": "Simulated future price paths fanning out from the forecast date" });
    var tip = h("div", { class: "fan-tip" });
    var stage = h("div", { class: "viz fan-stage" }, [head, canvas, tip]);
    root.appendChild(stage);
    root.appendChild(h("div", { class: "rag-row fan-actions" }, [show, again, play, latest]));
    var tiles = h("div", { class: "stats" }); root.appendChild(tiles);
    var scoreSlot = h("div", { class: "fan-score" }); root.appendChild(scoreSlot);

    function P() { return PN[inst.panel]; }
    function price(i) { var p = P(), v = 1; inst.legs.forEach(function (l) { v *= Math.pow(p.P[l[0]][i], l[1]); }); return v; }
    function origins() {
      var p = P();
      if (model === "tg") return tgFans[inst.panel].map(function (f) { return p.dates.indexOf(f.origin); });
      var out = [], lo = 300, k; for (k = lo; k < p.dates.length; k++) out.push(k); return out;
    }
    function simulate() {
      var p = P(), o = origins()[origin], out = [], i, k;
      if (model === "boot") {
        var rnd = rng(o * 7919 + seedBump * 104729 + inst.id.length), lo = Math.max(21, o - WINDOW + 1), n = o - lo + 1;
        for (i = 0; i < N_BOOT; i++) {
          var path = [0], c = 0;
          for (k = 0; k < H; k++) {
            var day = lo + Math.floor(rnd() * n), r = 0;
            inst.legs.forEach(function (l) { r += l[1] * p.R[l[0]][day] / p.V[l[0]][day - 1] * p.V[l[0]][o]; });
            c += r; path.push(c);
          }
          out.push(path);
        }
      } else {
        var fan = tgFans[inst.panel][origin], bin = atob(fan.paths), D = tgCodes[inst.panel].length, n2 = bin.length / (H * D);
        for (i = 0; i < n2; i++) {
          var pth = [0], cc = 0;
          for (k = 0; k < H; k++) {
            var rr = 0;
            inst.legs.forEach(function (l) {
              var d = tgCodes[inst.panel].indexOf(l[0]), b = bin.charCodeAt((i * H + k) * D + d);
              rr += l[1] * (b > 127 ? b - 256 : b) / 20 * fan.scale[d];
            });
            cc += rr; pth.push(cc);
          }
          out.push(pth);
        }
      }
      return out;
    }
    function summary() {
      var ends = paths.map(function (p) { return p[H]; }).sort(function (a, b) { return a - b; });
      var q = []; for (var k = 0; k <= H; k++) { var col = paths.map(function (p) { return p[k]; }).sort(function (a, b) { return a - b; }); q.push([quantile(col, 0.1), quantile(col, 0.5), quantile(col, 0.9)]); }
      return { ends: ends, up: ends.filter(function (v) { return v > 0; }).length / ends.length, q: q };
    }

    var S = null, geom = null;
    function redraw(animate) {
      paths = simulate(); S = summary();
      var p = P(), o = origins()[origin], now = price(o), below = Math.round((1 - S.up) * paths.length), real = null;
      if (o + H < p.dates.length) real = price(o + H);
      head.textContent = "";
      head.appendChild(h("div", { class: "fan-left" }, [
        h("span", { class: "fan-inst", text: inst.label + ", daily" }),
        h("span", { class: "fan-big", text: "T+" + H + " days" }),
        h("span", { class: "fan-sub", text: num(below, 0) + " of " + num(paths.length, 0) + " paths end below now" })
      ]));
      head.appendChild(h("div", { class: "fan-right" }, [
        h("span", { class: "fan-p up" }, [h("small", { text: "P(up)" }), h("b", { text: num(S.up, 3) })]),
        h("span", { class: "fan-p down" }, [h("small", { text: "P(down)" }), h("b", { text: num(1 - S.up, 3) })])
      ]));
      tiles.textContent = "";
      tiles.appendChild(K.stat("Now", px(now), p.dates[o]));
      tiles.appendChild(K.stat("Median path ends", px(now * Math.exp(S.q[H][1])), (S.q[H][1] >= 0 ? "+" : "") + num(100 * (Math.exp(S.q[H][1]) - 1), 2) + "%"));
      tiles.appendChild(K.stat("80% of paths end between", px(now * Math.exp(S.q[H][0])) + " and " + px(now * Math.exp(S.q[H][2])), "10th to 90th percentile"));
      if (reveal && real != null) {
        var lr = Math.log(real / now), inside = lr >= S.q[H][0] && lr <= S.q[H][2];
        tiles.appendChild(K.stat("What happened", px(real), (lr >= 0 ? "+" : "") + num(100 * (real / now - 1), 2) + "%, " + (inside ? "inside" : "outside") + " the 80% range"));
      } else tiles.appendChild(reveal ? K.stat("What happened", "not yet known", "fewer than 20 trading days have passed") : K.stat("What happened", "hidden", "press Reveal what happened"));
      t0 = animate === false ? -1e9 : performance.now();
      cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    }
    function frame(now) {
      if (mine !== token || !canvas.isConnected) return;
      var prog = Math.min(1, (now - t0) / 1100);
      draw(prog);
      if (prog < 1) raf = requestAnimationFrame(frame);
    }
    function draw(prog) {
      var dpr = Math.min(window.devicePixelRatio || 1, 2), W = canvas.clientWidth, Hh = canvas.clientHeight;
      if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(Hh * dpr); }
      var x = canvas.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, Hh);
      var p = P(), o = origins()[origin], now = price(o), k, i;
      var hist = []; for (k = Math.max(0, o - HIST); k <= o; k++) hist.push(Math.log(price(k) / now));
      var fut = []; if (reveal) for (k = o; k <= Math.min(o + H, p.dates.length - 1); k++) fut.push(Math.log(price(k) / now));
      var lo = Math.min(Math.min.apply(null, hist), quantile(S.ends, 0.005)), hi = Math.max(Math.max.apply(null, hist), quantile(S.ends, 0.995));
      if (fut.length) { lo = Math.min(lo, Math.min.apply(null, fut)); hi = Math.max(hi, Math.max.apply(null, fut)); }
      var pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
      var L = 14, Rm = 104, T = 96, B = 34, xn = L + (W - L - Rm) * 0.36;
      function X(d) { return d <= 0 ? xn + d / HIST * (xn - L) : xn + d / H * (W - Rm - xn); }
      function Y(v) { return T + (hi - v) / (hi - lo) * (Hh - T - B); }
      geom = { X: X, Y: Y, xn: xn, W: W, Rm: Rm, lo: lo, hi: hi, now: now, T: T, B: B, Hh: Hh };

      x.font = '11px "Instrument Sans", system-ui, sans-serif'; x.textBaseline = "middle";
      for (i = 0; i <= 4; i++) {
        var v = lo + (hi - lo) * i / 4, yy = Y(v);
        x.strokeStyle = "rgba(160,175,255,0.07)"; x.lineWidth = 1; x.beginPath(); x.moveTo(L, yy); x.lineTo(W - Rm, yy); x.stroke();
        x.fillStyle = "#969fc4"; x.textAlign = "left"; x.fillText(px(now * Math.exp(v)), W - Rm + 40, yy);
      }
      x.textAlign = "center"; x.textBaseline = "alphabetic";
      (W < 560 ? [[-HIST, "-" + HIST + " days"], [0, "NOW"], [10, "+10"], [20, "+20 days"]] : [[-HIST, "-" + HIST + " days"], [-HIST / 2, "-" + HIST / 2], [0, "NOW"], [5, "+5"], [10, "+10"], [15, "+15"], [20, "+20 days"]]).forEach(function (t) {
        x.textAlign = t[0] === -HIST ? "left" : t[0] === 20 ? "right" : "center"; x.fillStyle = t[0] === 0 ? "#ffe7ae" : "#969fc4"; x.fillText(t[1], X(t[0]), Hh - 12);
      });

      // the fan
      var reach = prog * H, full = Math.floor(reach), part = reach - full;
      x.lineWidth = 1;
      [false, true].forEach(function (up) {
        x.strokeStyle = up ? "rgba(214,222,255," + (paths.length > 500 ? 0.07 : 0.16) + ")" : "rgba(217,178,95," + (paths.length > 500 ? 0.09 : 0.2) + ")";
        x.beginPath();
        for (i = 0; i < paths.length; i++) {
          var pt = paths[i]; if ((pt[H] > 0) !== up) continue;
          x.moveTo(X(0), Y(0));
          for (k = 1; k <= full; k++) x.lineTo(X(k), Y(pt[k]));
          if (full < H) x.lineTo(X(reach), Y(pt[full] + (pt[full + 1] - pt[full]) * part));
        }
        x.stroke();
      });
      if (prog >= 1) {
        for (i = 0; i < paths.length; i++) { var e = paths[i][H]; x.fillStyle = e > 0 ? "rgba(214,222,255,0.5)" : "rgba(217,178,95,0.6)"; x.fillRect(X(H) + 5 + (i % 11) * 2.4, Y(e) - 0.7, 1.5, 1.5); }
        [[0, "rgba(228,232,255,0.55)", [5, 5]], [1, "#ffe7ae", []], [2, "rgba(228,232,255,0.55)", [5, 5]]].forEach(function (qq) {
          x.strokeStyle = qq[1]; x.lineWidth = qq[0] === 1 ? 2 : 1.2; x.setLineDash(qq[2]); x.beginPath();
          for (k = 0; k <= H; k++) x[k ? "lineTo" : "moveTo"](X(k), Y(S.q[k][qq[0]]));
          x.stroke();
        });
        x.setLineDash([]);
      }
      // history
      x.strokeStyle = "#e4e8ff"; x.lineWidth = 1.8; x.beginPath();
      hist.forEach(function (v2, j) { x[j ? "lineTo" : "moveTo"](X(j - hist.length + 1), Y(v2)); });
      x.stroke();
      x.strokeStyle = "rgba(255,231,174,0.5)"; x.setLineDash([4, 5]); x.lineWidth = 1; x.beginPath(); x.moveTo(xn, T - 6); x.lineTo(xn, Hh - B); x.stroke(); x.setLineDash([]);
      x.fillStyle = "#ffe7ae"; x.beginPath(); x.arc(xn, Y(0), 4, 0, 6.283); x.fill();
      var lbl = "NOW " + px(now); x.font = '600 13px "Instrument Sans", system-ui, sans-serif';
      var lw = x.measureText(lbl).width, ly = Math.max(T + 4, Math.min.apply(null, hist.slice(-18).map(Y)) - 26);
      x.fillStyle = "rgba(8,11,24,0.88)"; x.fillRect(xn - lw - 22, ly - 12, lw + 14, 22);
      x.strokeStyle = "rgba(255,231,174,0.5)"; x.lineWidth = 1; x.strokeRect(xn - lw - 22.5, ly - 12.5, lw + 14, 22);
      x.textAlign = "right"; x.textBaseline = "middle"; x.fillStyle = "#ffe7ae"; x.fillText(lbl, xn - 15, ly); x.textBaseline = "alphabetic";
      if (fut.length > 1 && prog >= 1) {
        x.strokeStyle = "#ffffff"; x.lineWidth = 2.4; x.beginPath();
        fut.forEach(function (v3, j) { x[j ? "lineTo" : "moveTo"](X(j), Y(v3)); });
        x.stroke();
        x.fillStyle = "#ffffff"; x.beginPath(); x.arc(X(fut.length - 1), Y(fut[fut.length - 1]), 4, 0, 6.283); x.fill();
      }
    }

    function setDates() {
      var os = origins(), p = P();
      origin = model === "tg" ? Math.min(origin, os.length - 1) : Math.min(Math.max(origin, 0), os.length - 1);
      sl.input.max = os.length - 1; sl.input.value = origin;
      sl.set = function (v) { sl.wrap.querySelector("output").textContent = p.dates[os[v]]; };
      sl.set(origin);
    }
    function setModel(id) {
      if (id === "tg" && inst.bootOnly) id = "boot";
      var os0 = origins()[origin], date0 = P().dates[os0];
      model = id;
      Array.prototype.forEach.call(modelSeg.querySelectorAll("button"), function (b, i) { b.setAttribute("aria-pressed", String((i === 0) === (model === "boot"))); if (i === 1) b.disabled = !!inst.bootOnly; });
      var os = origins(), best = 0;
      os.forEach(function (o, i) { if (Math.abs(o - P().dates.indexOf(date0)) < Math.abs(os[best] - P().dates.indexOf(date0))) best = i; });
      origin = best; again.disabled = model !== "boot";
      setDates(); redraw(); score();
      if (playing) { stopPlay(); startPlay(); }                                   // the two models step at different speeds
    }
    function score() {
      var d = inst.panel === "fut" ? F.futures : F.fx, j = d.names.indexOf(inst.id), el = scoreSlot;
      el.textContent = "";
      el.appendChild(h("h3", { class: "plot-title", text: "Walk-forward score: which model's fans were closer to what happened?" }));
      if (j < 0) { el.appendChild(h("p", { class: "fig-text", text: "This cross was not part of the scored test, because the yen series is only usable from 2017. The bootstrap fan is still drawn from joint history." })); return; }
      var rows = [["Random walk with today's volatility", "rw"], ["Bootstrap of past days", "boot"], ["TimeGrad diffusion", "tg"]];
      var best = rows.map(function (r) { return d.crps[r[1]][j][3]; }), bi = best.indexOf(Math.min.apply(null, best));
      el.appendChild(K.table(["Model"].concat(d.horizons.map(function (x) { return "CRPS at " + x + " day" + (x > 1 ? "s" : ""); }), ["80% range held"]), rows.map(function (r, i) {
        return { hot: i === bi, cells: [r[0]].concat(d.crps[r[1]][j].map(function (v) { return num(v, 3) + "%"; }), [num(100 * d.cover[r[1]][j][3], 0) + "% of the time"]) };
      })));
      var edge = (1 - d.crps.tg[j][3] / d.crps.boot[j][3]) * 100;
      el.appendChild(h("p", { class: "fig-text", text: d.n_origins + " forecast dates from " + d.test_from + " to " + d.test_to + ", 20 days ahead each. CRPS measures the distance between a whole fan and the outcome, in percent, lower is better. On " + inst.label +
        ", the diffusion model's 20-day score is " + num(Math.abs(edge), 0) + "% " + (edge > 0 ? "better" : "worse") + " than the bootstrap. Across the " + d.years.length + " test years it beat the bootstrap in " + d.years_won_vs_boot + ". " +
        (inst.legs.length > 1 ? "On a ratio, both joint methods beat the random walk clearly, because they know the two legs move together." : "For a single market the random walk is very hard to beat: the fan's width is the useful part, its direction is not.") }));
    }

    sel.addEventListener("change", function () { inst = LIST.filter(function (x) { return x.id === sel.value; })[0]; origin = model === "boot" ? origins().length - 1 : origin; setModel(model); });
    sl.input.addEventListener("input", function () { auto = false; stopPlay(); origin = +sl.input.value; sl.set(origin); redraw(false); });
    again.addEventListener("click", function () { seedBump++; redraw(); });
    show.addEventListener("click", function () { reveal = !reveal; show.textContent = reveal ? "Hide what happened" : "Reveal what happened"; redraw(false); });
    function stopPlay() { cancelAnimationFrame(raf); raf = 0; if (playing) { clearInterval(playing); playing = null; } play.textContent = "Play through time"; }
    function startPlay() {
      if (playing) return;
      var hold = 0;
      play.textContent = "Pause";
      var clock = window.ReplayClock(75), slow = model !== "boot";
      playing = setInterval(function () {
        if (!canvas.isConnected) { clearInterval(playing); playing = null; return; }
        var os = origins(); var ahead = slow ? 1 : Math.round(clock.step(os.length, 1)), end = origin >= os.length - 1; if (end && hold-- > 0) return; hold = slow ? 3 : 20; origin = end ? 0 : Math.min(os.length - 1, origin + ahead); sl.input.value = origin; sl.set(origin); redraw(model === "tg");
      }, model === "boot" ? 200 : 1700);
      K.addTimer(playing);
    }
    play.addEventListener("click", function () { auto = false; if (playing) stopPlay(); else startPlay(); });
    latest.addEventListener("click", function () { auto = false; if (play._demoPlayback) play._demoPlayback.userPause(); if (playing) stopPlay(); if (model !== "boot") setModel("boot"); origin = origins().length - 1; setDates(); redraw(); });
    canvas.addEventListener("mousemove", function (e) {
      if (!geom) return;
      var r = canvas.getBoundingClientRect(), mx = e.clientX - r.left, d = Math.round((mx - geom.xn) / (geom.W - geom.Rm - geom.xn) * H);
      if (d < 1 || d > H) { tip.classList.remove("on"); return; }
      var col = paths.map(function (p) { return p[d]; }), up = col.filter(function (v) { return v > 0; }).length / col.length;
      tip.textContent = "+" + d + " days: 10% " + px(geom.now * Math.exp(S.q[d][0])) + ", median " + px(geom.now * Math.exp(S.q[d][1])) + ", 90% " + px(geom.now * Math.exp(S.q[d][2])) + ", P(above now) " + num(up, 2);
      tip.style.left = Math.min(mx + 14, r.width - 330) + "px"; tip.style.top = (e.clientY - r.top + 14) + "px"; tip.classList.add("on");
    });
    canvas.addEventListener("mouseleave", function () { tip.classList.remove("on"); });
    if (window.ResizeObserver) new ResizeObserver(function () { if (canvas.isConnected && S) draw(1); }).observe(canvas);

    origin = origins().length - 1;
    setModel(options && options.model === "tg" ? "tg" : "boot");
    if(window.DemoPlayback)window.DemoPlayback.bind(canvas,play,root);

  }

  window.Fan = {
    mount: function (root, options) {
      var mine = ++token, status = h("p", { class: "muted lab-status", text: "Loading the simulator." });
      root.appendChild(status);
      Promise.all([K.loadScript("data/markets-data.js"), K.loadScript("data/pairs-data.js"), K.loadScript("data/fan-data.js")]).then(function () {
        if (mine !== token || !root.isConnected) return;
        root.removeChild(status);
        build(root, options);
      }).catch(function () { status.textContent = "The simulator could not load its data. Reload the page to try again."; });
    },
    cleanup: function () { token++; }
  };
})();
