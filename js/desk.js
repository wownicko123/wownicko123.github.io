/*
  The agent desk: an animated replay of the simulated trading agent, told as a
  team. Scouts read the market, a head of desk combines their views, a risk
  officer checks the book, execution trades it, and a person is asked only
  when a rule says the moment matters.

  Nothing here is invented for show. Each message is derived from the same
  data as the agent page: daily futures returns (data/markets-data.js) and the
  agent's recorded positions and events (data/agent-data.js). The roles are a
  way of presenting that record. In the simulation itself no person was
  asked for anything.
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit;
  var NAME = { ES: "ES", NQ: "NQ", GC: "gold", SI: "silver" };
  var SIGS = [["m20", "1-month trend"], ["m60", "3-month trend"], ["m250", "12-month trend"], ["r5", "1-week reversal"]];
  var STEPS = ["Watch", "Scout", "Propose", "Check risk", "Execute", "Sign-off"];
  var token = 0, stopCurrent = null;

  function signed(x, d) { return (x > 0 ? "+" : x < 0 ? "-" : "") + num(Math.abs(x), d); }

  function build(root) {
    var mine = token, M = window.MARKETS, A = window.AGENT, D = A.dates, N = D.length, B = A.burn, codes = A.codes;
    var R = {}; codes.forEach(function (c) { R[c] = M.ret[c].map(function (v) { return v / 1e5; }); });
    var ag = A.agent.map(function (v) { return v / 1e5; });

    // --- signals, computed once from the return series
    var S = {};
    codes.forEach(function (c) {
      var r = R[c], dv = [], v = 0, a = 2 / 33, cum = [0];
      for (var i = 0; i < N; i++) { v = i === 0 ? r[i] * r[i] : (1 - a) * v + a * r[i] * r[i]; dv.push(Math.sqrt(v) || 1e-4); cum.push(cum[i] + r[i]); }
      function z(i, n) { return i + 1 < n ? 0 : Math.max(-2, Math.min(2, (cum[i + 1] - cum[i + 1 - n]) / (dv[i] * Math.sqrt(n)))); }
      S[c] = { dv: dv, m20: [], m60: [], m250: [], r5: [] };
      for (var j = 0; j < N; j++) { S[c].m20.push(z(j, 20)); S[c].m60.push(z(j, 60)); S[c].m250.push(z(j, 250)); S[c].r5.push(-z(j, 5)); }
    });
    var eq = [], peak = [], e = 100, p = 100;
    for (var i = 0; i < N; i++) { if (i >= B) e *= 1 + ag[i]; p = Math.max(p, e); eq.push(e); peak.push(p); }
    var promo = {};
    A.events.forEach(function (ev) { if (ev.type === "promote") promo[ev.date] = ev.text; });

    // --- layout
    var tiles = h("div", { class: "stats desk-tiles" });
    var playBtn = h("button", { class: "mini-btn", type: "button", text: "Pause" });
    var sl = UI.slider("dk-day", "Trading day", B + 1, N - 1, 1, B + 1, function (v) { return D[v]; });
    var speedSeg = K.seg("Speed", [{ id: 1, label: "Real time" }, { id: 3, label: "Fast" }, { id: 12, label: "Skim" }], 12, function (s) { speed = s; board.setSpeed(Math.min(s, 3)); });
    root.appendChild(h("div", { class: "filter" }, [playBtn, speedSeg, sl.wrap]));
    root.appendChild(tiles);
    var route = h("ol", { class: "desk-route" }, STEPS.map(function (s) { return h("li", { text: s }); }));
    root.appendChild(route);

    var boardBox = h("div");
    root.appendChild(boardBox);
    var board = window.Orchestra.board(boardBox, {
      height: 470, logTitle: "Message bus, newest first",
      agents: [
        { id: "watch", label: "Market watcher", role: "reads the tape", x: 12, y: 13 },
        { id: "trend", label: "Trend scout", role: "looks for persistence", x: 12, y: 38 },
        { id: "rev", label: "Reversion scout", role: "looks for overstretch", x: 12, y: 62 },
        { id: "vol", label: "Volatility watcher", role: "measures the weather", x: 12, y: 87 },
        { id: "head", label: "Head of desk", role: "weighs the views, sets the book", x: 47, y: 46, hub: true },
        { id: "risk", label: "Risk officer", role: "limits and the brake", x: 84, y: 16 },
        { id: "exec", label: "Execution", role: "trades the difference", x: 84, y: 58 },
        { id: "human", label: "Human sign-off", role: "asked only when it matters", x: 60, y: 90, human: true, idle: "not needed" }
      ],
      links: [["watch", "head"], ["trend", "head"], ["rev", "head"], ["vol", "head"], ["head", "risk"], ["head", "exec"], ["head", "human"], ["vol", "risk"]]
    });

    var grid = h("div", { class: "desk-grid" });
    root.appendChild(grid);
    function panel(title, body) { var el = h("div", { class: "viz desk-panel" }, [h("h3", { class: "plot-title", text: title }), body]); grid.appendChild(el); return el; }
    var book = h("div", { class: "desk-book" }); panel("Position book, multiples of capital", book);
    var heat = h("div", { class: "desk-heat" }); panel("Signal board", heat);
    var trace = h("canvas", { class: "desk-trace", height: "150" }); panel("Equity, growth of 100", trace);
    var queue = h("ol", { class: "desk-queue" }); panel("Sent for sign-off", queue);

    var t = B + 1, playing = !window.matchMedia("(prefers-reduced-motion: reduce)").matches, speed = 12, clock = window.ReplayClock(60), asked = 0, asks = [], busy = false, loopTimer = null;
    playBtn.textContent = playing ? "Pause" : "Play";

    function biggest(key, i) { var best = codes[0]; codes.forEach(function (c) { if (Math.abs(S[c][key][i]) > Math.abs(S[best][key][i])) best = c; }); return best; }
    function escalation(i) {
      var why = [];
      if (A.brake[i] !== A.brake[i - 1]) why.push(A.brake[i] ? "the drawdown brake has engaged" : "the drawdown brake has released");
      if (promo[D[i]]) why.push("the leading model changed");
      var turn = 0; codes.forEach(function (c, k) { turn += Math.abs(A.pos[i][k] - A.pos[i - 1][k]); });
      if (turn > 0.3) why.push("today's trades are " + num(turn * 100) + "% of capital");
      return why;
    }
    function setStep(k) { Array.prototype.forEach.call(route.children, function (li, i) { li.classList.toggle("on", i === k); li.classList.toggle("done", i < k); }); }

    function panels(i) {
      var dd = (eq[i] / peak[i] - 1) * 100, w = 20, s = 0, m = 0;
      for (var j = i - w + 1; j <= i; j++) m += ag[j] / w;
      for (var j2 = i - w + 1; j2 <= i; j2++) s += (ag[j2] - m) * (ag[j2] - m) / (w - 1);
      tiles.textContent = "";
      tiles.appendChild(K.stat("Date", D[i], "day " + (i - B) + " of " + (N - 1 - B)));
      tiles.appendChild(K.stat("Equity", num(eq[i], 1), "started at 100"));
      tiles.appendChild(K.stat("Today", signed(ag[i] * 100, 2) + "%", "after costs"));
      tiles.appendChild(K.stat("Below peak", num(dd, 1) + "%", A.brake[i] ? "brake on: risk halved" : "brake off"));
      tiles.appendChild(K.stat("Book volatility", num(Math.sqrt(s) * Math.sqrt(252) * 100, 1) + "%", "20-day, target 10%"));
      tiles.appendChild(K.stat("Sent for sign-off", num(asked), "since the start of this replay"));

      book.textContent = "";
      codes.forEach(function (c, k) {
        var v = A.pos[i][k], bar = h("span", { class: "desk-bar" }, [h("i", { class: v >= 0 ? "long" : "short" })]);
        bar.firstChild.style.width = Math.min(50, Math.abs(v) / 0.8 * 50) + "%";
        bar.firstChild.style[v >= 0 ? "left" : "right"] = "50%";
        book.appendChild(h("div", { class: "desk-row" }, [h("b", { text: c }), bar, h("span", { class: "desk-val", text: signed(v, 2) })]));
      });

      heat.textContent = "";
      heat.appendChild(h("div", { class: "desk-hrow head" }, [h("span")].concat(SIGS.map(function (sg) { return h("span", { text: sg[1] }); }))));
      codes.forEach(function (c) {
        heat.appendChild(h("div", { class: "desk-hrow" }, [h("b", { text: c })].concat(SIGS.map(function (sg) {
          var v = S[c][sg[0]][i], cell = h("span", { class: "cell", text: signed(v, 1) });
          cell.style.background = (v >= 0 ? "rgba(235,98,99," : "rgba(51,140,237,") + (0.08 + 0.42 * Math.min(1, Math.abs(v) / 2)).toFixed(3) + ")";
          return cell;
        }))));
      });

      // equity trace with sign-off markers
      var W = trace.clientWidth || 400, H = 150, x = trace.getContext("2d");
      trace.width = W; trace.height = H;
      var lo = Infinity, hi = -Infinity;
      for (var q = B; q < N; q++) { lo = Math.min(lo, eq[q]); hi = Math.max(hi, eq[q]); }
      function X(q2) { return 6 + (W - 12) * (q2 - B) / (N - 1 - B); }
      function Y(v) { return H - 10 - (H - 24) * (v - lo) / (hi - lo); }
      x.clearRect(0, 0, W, H);
      x.strokeStyle = "rgba(160,175,255,0.18)"; x.lineWidth = 1; x.beginPath(); x.moveTo(6, Y(100)); x.lineTo(W - 6, Y(100)); x.stroke();
      x.strokeStyle = "rgba(125,146,255,0.35)"; x.beginPath();
      for (var q3 = B; q3 < N; q3++) x[q3 === B ? "moveTo" : "lineTo"](X(q3), Y(eq[q3]));
      x.stroke();
      x.strokeStyle = "#d9b25f"; x.lineWidth = 2; x.beginPath();
      for (var q4 = B; q4 <= i; q4++) x[q4 === B ? "moveTo" : "lineTo"](X(q4), Y(eq[q4]));
      x.stroke();
      x.fillStyle = "#ffe7ae"; x.beginPath(); x.arc(X(i), Y(eq[i]), 3.5, 0, 6.283); x.fill();
      x.fillStyle = "#e4e8ff";
      asks.forEach(function (a) { if (a.i <= i) { x.beginPath(); x.moveTo(X(a.i), Y(eq[a.i]) - 6); x.lineTo(X(a.i) - 4, Y(eq[a.i]) - 13); x.lineTo(X(a.i) + 4, Y(eq[a.i]) - 13); x.closePath(); x.fill(); } });

      queue.textContent = "";
      var shown = asks.filter(function (a) { return a.i <= i; }).slice(-6).reverse();
      if (!shown.length) queue.appendChild(h("li", { class: "muted", text: "Nothing yet. Routine days go through without a person." }));
      shown.forEach(function (a) { queue.appendChild(h("li", {}, [h("b", { text: D[a.i] }), h("span", { text: a.text })])); });
    }

    // every moment a person would have been asked, across the whole record
    for (var d0 = B + 1; d0 < N; d0++) { var why0 = escalation(d0); if (why0.length) asks.push({ i: d0, text: why0.join("; ") }); }

    function day(i, quiet) {
      var stamp = D[i].slice(5), moves = codes.map(function (c) { return NAME[c] + " " + signed(R[c][i] * 100, 1) + "%"; }).join(", ");
      var tr = biggest("m60", i), rv = biggest("r5", i), why = escalation(i);
      var bookTxt = codes.map(function (c, k) { return c + " " + signed(A.pos[i][k], 2); }).join(", ");
      var gross = 0, trades = [];
      codes.forEach(function (c, k) { gross += Math.abs(A.pos[i][k]); var dl = A.pos[i][k] - A.pos[i - 1][k]; if (Math.abs(dl) >= 0.03) trades.push((dl > 0 ? "buy " : "sell ") + num(Math.abs(dl), 2) + " " + c); });
      var volTxt = "ES volatility " + num(S.ES.dv[i] * Math.sqrt(252) * 100) + "% a year, gold " + num(S.GC.dv[i] * Math.sqrt(252) * 100) + "%.";
      var riskTxt = A.brake[i] ? "Brake on: " + num((eq[i] / peak[i] - 1) * 100, 1) + "% below the peak. Risk held at half." : "Inside limits. Gross " + num(gross, 2) + " times capital.";
      asked = asks.filter(function (a) { return a.i <= i; }).length;

      if (quiet) {
        if (why.length) board.send("head", "human", "Sign-off requested: " + why.join("; ") + ".", "human", stamp, true);
        panels(i); setStep(why.length ? 5 : 4);
        return Promise.resolve();
      }
      setStep(0);
      return board.send("watch", "head", moves + ".", "info", stamp)
        .then(function () { setStep(1); return Promise.all([
          board.send("trend", "head", "Strongest trend: " + NAME[tr] + ", three months, " + signed(S[tr].m60[i], 1) + " (" + (S[tr].m60[i] >= 0 ? "long" : "short") + " bias).", "info", stamp),
          board.wait(160).then(function () { return board.send("rev", "head", "Most stretched: " + NAME[rv] + ", one week, " + signed(S[rv].r5[i], 1) + " (" + (S[rv].r5[i] >= 0 ? "bounce" : "fade") + " candidate).", "info", stamp); }),
          board.wait(320).then(function () { return board.send("vol", "risk", volTxt, "info", stamp); })
        ]); })
        .then(function () { setStep(2); return board.send("head", "risk", "Book for tomorrow: " + bookTxt + ".", "info", stamp); })
        .then(function () { setStep(3); return board.send("risk", "head", riskTxt, A.brake[i] ? "alert" : "info", stamp); })
        .then(function () { setStep(4); return board.send("head", "exec", trades.length ? trades.join(", ") + "." : "No trade above the minimum size.", "info", stamp); })
        .then(function () {
          panels(i);
          if (!why.length) { board.status("human", "not needed", null); return null; }
          setStep(5);
          return board.send("head", "human", "Sign-off requested: " + why.join("; ") + ".", "human", stamp);
        });
    }

    function loop() {
      clearTimeout(loopTimer); loopTimer = null;
      if (mine !== token || !root.isConnected) return;
      if (!playing || busy) return;
      busy = true;
      var quiet = speed >= 12, leap = quiet ? Math.max(2, Math.round(clock.step(N - B, 1))) : 1;
      day(t, quiet).then(function () {
        if (mine !== token || !root.isConnected) { busy = false; return; }
        sl.input.value = t; sl.set(t);
        var done = t >= N - 1, was = t; t = done ? B + 1 : Math.min(N - 1, t + leap);
        if (quiet && !done) asks.forEach(function (a) { if (a.i > was && a.i < t) board.send("head", "human", "Sign-off requested: " + a.text + ".", "human", D[a.i].slice(5), true); });
        busy = false;
        if (playing) loopTimer = setTimeout(function () { if (done) board.clear(); loop(); }, done ? 8000 : quiet ? 70 : 420 / speed);
      });
    }
    playBtn.addEventListener("click", function () { playing = !playing; playBtn.textContent = playing ? "Pause" : "Play"; if (playing) { clock.reset(); loop(); } else { clearTimeout(loopTimer); loopTimer = null; } });
    sl.input.addEventListener("input", function () { t = +sl.input.value; sl.set(t); asked = asks.filter(function (a) { return a.i <= t; }).length; panels(t); });
    panels(t);
    board.setVisibilityElements([tiles,route,book,heat,trace,queue]);
    if(window.DemoPlayback)window.DemoPlayback.bind(boardBox,playBtn,root,{visibilityElements:[tiles,route,book,heat,trace,queue],onStart:function(){board.setPaused(false);},onPause:function(){board.setPaused(true);}});
    stopCurrent = function () { playing = false; clearTimeout(loopTimer); loopTimer = null; board.destroy(); };
    loop();

    K.findings(root, "Reading the desk", [
      "Over the whole record the head of desk would have asked for sign-off on " + num(asks.length) + " of " + num(N - 1 - B) + " trading days. Everything else went through on its own.",
      "The rule is fixed and simple: ask when the drawdown brake changes state, when the leading model changes, or when one day's trades exceed 30% of capital.",
      "Each message is computed from the simulation's data for that day. The roles are a way of presenting the record: in the simulation itself the allocator did the head of desk's job and no person was asked.",
      "A news or sentiment scout and an order-flow scout would slot in beside the others. They are left out because this project has no such data, and inventing a feed would make the replay fiction."
    ]);
  }

  window.Desk = {
    mount: function (root) {
      var mine = ++token, status = h("p", { class: "muted lab-status", text: "Loading the desk." });
      root.appendChild(status);
      Promise.all([K.loadScript("data/markets-data.js"), K.loadScript("data/agent-data.js")]).then(function () {
        if (mine !== token || !root.isConnected) return;
        root.removeChild(status);
        build(root);
      }).catch(function () { status.textContent = "The desk could not load its data. Reload the page to try again."; });
    },
    cleanup: function () { token++; if (stopCurrent) { stopCurrent(); stopCurrent = null; } }
  };
})();
