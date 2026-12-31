/*
  Interactive demo panels for the project pages.
  Every number here is synthetic. The demos show the kind of thinking behind
  each project, not real figures.

  Demos.mount(type, container, project)  builds a demo
  Demos.cleanup()                        removes observers when the page changes
*/
(function () {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";
  var observers = [];
  var tipEl = null;

  /* ---------- small helpers ---------- */
  function h(tag, attrs, kids) {
    var e = document.createElement(tag), k;
    for (k in attrs || {}) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "class") e.className = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function s(tag, attrs, text) {
    var e = document.createElementNS(NS, tag), k;
    for (k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function num(n, d) {
    return n.toLocaleString("en-GB", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) { return Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.283185 * r()); }
  function ticks(min, max, want) {
    var span = max - min || 1, step = Math.pow(10, Math.floor(Math.log10(span / want)));
    var err = span / want / step;
    if (err >= 7.5) step *= 10; else if (err >= 3.5) step *= 5; else if (err >= 1.5) step *= 2;
    var lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step, out = [];
    for (var v = lo; v <= hi + step * 0.5; v += step) out.push(Math.round(v / step) * step);
    return out;
  }
  function scale(d0, d1, r0, r1) { return function (v) { return r0 + ((v - d0) / (d1 - d0)) * (r1 - r0); }; }
  function linePath(pts) { return pts.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" "); }

  /* one tooltip element for the whole site */
  function tip() { return tipEl || (tipEl = document.getElementById("tip")); }
  function showTip(x, y, title, rows) {
    var t = tip();
    if (!t) return;
    t.textContent = "";
    t.appendChild(h("div", { class: "tip-title", text: title }));
    rows.forEach(function (r) {
      var row = h("div", { class: "tip-row" });
      if (r.color) {
        var key = h("span", { class: r.box ? "key-box" : "key-line" });
        key.style.background = r.color;
        if (r.opacity) key.style.opacity = r.opacity;
        row.appendChild(key);
      }
      row.appendChild(h("span", { text: r.label }));
      row.appendChild(h("b", { text: r.value }));
      t.appendChild(row);
    });
    t.classList.add("on");
    var w = t.offsetWidth, hh = t.offsetHeight;
    var left = x + 16, top = y - hh - 12;
    if (left + w > window.innerWidth - 8) left = x - w - 16;
    if (left < 8) left = 8;
    if (top < 8) top = y + 18;
    t.style.transform = "translate(" + Math.round(left) + "px," + Math.round(top) + "px)";
  }
  function hideTip() { var t = tip(); if (t) t.classList.remove("on"); }

  function tableView(headers, rows) {
    var thead = h("thead", {}, [h("tr", {}, headers.map(function (x) { return h("th", { scope: "col", text: x }); }))]);
    var tbody = h("tbody", {}, rows.map(function (r) { return h("tr", {}, r.map(function (c) { return h("td", { text: c }); })); }));
    return h("details", { class: "table" }, [
      h("summary", { text: "Show the numbers as a table" }),
      h("div", { class: "table-scroll" }, [h("table", {}, [thead, tbody])])
    ]);
  }
  function slider(id, label, min, max, step, value, fmtOut) {
    var out = h("output", { for: id, text: fmtOut(value) });
    var input = h("input", { type: "range", id: id, min: min, max: max, step: step, value: value });
    var wrap = h("div", { class: "ctrl" }, [h("label", { for: id }, [h("span", { text: label }), out]), input]);
    if (window.TimelinePlayer && window.TimelinePlayer.isTimeline(label, fmtOut, value)) {
      input.dataset.timelineRange = "true";
      Promise.resolve().then(function () { if (input.isConnected) window.TimelinePlayer.bindRange(input, { container: wrap, label: label, format: fmtOut, runsInference: id === "dp-origin" }); });
    }
    var newest = null;
    function addLatest(v) {
      if (newest || id === "or-month" || id === "fan-date" || !/^\d{4}-\d\d/.test(String(fmtOut(v) || ""))) return;
      input.step = 1; newest = h("button", { class: "mini-btn ghost sl-latest", type: "button", text: "Latest" });
      newest.addEventListener("click", function () { input.value = input.max; input.dispatchEvent(new Event("input", { bubbles: true })); });
      wrap.appendChild(newest);
    }
    addLatest(value);
    return { wrap: wrap, input: input, set: function (v) { out.textContent = fmtOut(v); addLatest(v); } };
  }
  window.ReplayClock = function (seconds) {
    var last = 0;
    return { reset: function () { last = 0; }, step: function (total, least) { var now = performance.now(), gap = last ? Math.min(now - last, 3000) : 0; last = now; return Math.max(least, total * gap / (seconds * 1000)); } };
  };
  function legend(items) {
    return h("div", { class: "legend" }, items.map(function (it) {
      var key = h("span", { class: it.box ? "key-box" : "key-line" });
      key.style.background = it.color;
      if (it.opacity) key.style.opacity = it.opacity;
      return h("span", {}, [key, h("span", { text: it.label })]);
    }));
  }
  /* redraw a chart whenever its container changes width */
  function responsive(box, draw) {
    var last = 0;
    function run() { var w = Math.round(box.clientWidth); if (w && w !== last) { last = w; draw(w); } }
    if (window.ResizeObserver) { var ro = new ResizeObserver(run); ro.observe(box); observers.push(ro); }
    run();
    return function () { last = 0; run(); };
  }
  function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  var C = { s1: "#7d92ff", s2: "#bd933c", surface: "#0a0e1d", grid: "#171d36", axis: "#2f3759", ink: "#e4e8ff", ink2: "#969fc4" };

  /* crosshair + tooltip + keyboard for an x-indexed chart */
  function crosshair(svg, o) {
    var lineEl = s("line", { y1: o.top, y2: o.bottom, stroke: C.axis, "stroke-width": 1, visibility: "hidden" });
    var dots = s("g", { visibility: "hidden" });
    svg.appendChild(lineEl); svg.appendChild(dots);
    var hit = s("rect", { x: o.left, y: o.top, width: Math.max(0, o.right - o.left), height: o.bottom - o.top, fill: "transparent" });
    svg.appendChild(hit);
    var cur = -1;
    function at(i, clientX, clientY) {
      i = Math.max(0, Math.min(o.count - 1, i));
      cur = i;
      var x = o.x(i);
      lineEl.setAttribute("x1", x); lineEl.setAttribute("x2", x); lineEl.setAttribute("visibility", "visible");
      dots.textContent = "";
      var info = o.read(i);
      info.points.forEach(function (p) {
        dots.appendChild(s("circle", { cx: x, cy: p.y, r: 4.5, fill: p.color, stroke: C.surface, "stroke-width": 2 }));
      });
      dots.setAttribute("visibility", "visible");
      var box = svg.getBoundingClientRect();
      var px = clientX != null ? clientX : box.left + (x / o.width) * box.width;
      var py = clientY != null ? clientY : box.top + (info.points[0] ? info.points[0].y : o.top);
      showTip(px, py, info.title, info.rows);
    }
    function off() { cur = -1; lineEl.setAttribute("visibility", "hidden"); dots.setAttribute("visibility", "hidden"); hideTip(); }
    hit.addEventListener("pointermove", function (e) {
      var box = svg.getBoundingClientRect();
      var x = ((e.clientX - box.left) / box.width) * o.width;
      at(Math.round(o.invert(x)), e.clientX, e.clientY);
    });
    hit.addEventListener("pointerleave", off);
    svg.setAttribute("tabindex", "0");
    svg.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        at((cur < 0 ? (e.key === "ArrowRight" ? 0 : o.count - 1) : cur + (e.key === "ArrowRight" ? 1 : -1)));
      } else if (e.key === "Escape") off();
    });
    svg.addEventListener("focus", function () { if (cur < 0) at(o.start != null ? o.start : o.count - 1); });
    svg.addEventListener("blur", off);
  }

  function axes(svg, o) {
    o.yTicks.forEach(function (v) {
      var y = o.y(v);
      svg.appendChild(s("line", { x1: o.left, x2: o.right, y1: y, y2: y, stroke: C.grid, "stroke-width": 1 }));
      svg.appendChild(s("text", { x: o.left - 8, y: y + 4, "text-anchor": "end" }, o.yFmt ? o.yFmt(v) : num(v)));
    });
    svg.appendChild(s("line", { x1: o.left, x2: o.right, y1: o.bottom, y2: o.bottom, stroke: C.axis, "stroke-width": 1 }));
    o.xTicks.forEach(function (t) {
      svg.appendChild(s("text", { x: t.x, y: o.bottom + 18, "text-anchor": t.anchor || "middle" }, t.label));
    });
  }

  /* ---------- 1. forecast fan chart ---------- */
  function forecast(root) {
    var HIST = 36, MAXH = 18, seed = 11, horizon = 12, data;
    function build() {
      var r = rng(seed), y = [], f = [], noise = 0;
      var slope = 0.3 + r() * 0.55, amp = 4 + r() * 5, phase = r() * 6.283, sigma = 1.5 + r() * 1.3;
      for (var t = 0; t < HIST; t++) {
        noise = 0.55 * noise + gauss(r) * sigma;
        y.push(100 + slope * t + amp * Math.sin((6.283 * t) / 12 + phase) + noise);
      }
      for (var k = 1; k <= MAXH; k++) {
        var t2 = HIST - 1 + k;
        var mid = 100 + slope * t2 + amp * Math.sin((6.283 * t2) / 12 + phase) + noise * Math.pow(0.55, k);
        var sd = sigma * Math.sqrt(k) * 0.9 + 0.6;
        f.push({ mid: mid, lo50: mid - 0.674 * sd, hi50: mid + 0.674 * sd, lo90: mid - 1.645 * sd, hi90: mid + 1.645 * sd });
      }
      data = { y: y, f: f };
    }
    build();

    var sl = slider("fc-h", "Forecast horizon", 3, MAXH, 1, horizon, function (v) { return v + " months"; });
    var again = h("button", { class: "mini-btn", type: "button", text: "Generate a new series" });
    var box = h("div", { class: "viz" });
    var tableSlot = h("div");
    root.appendChild(h("div", { class: "controls" }, [sl.wrap, again]));
    root.appendChild(box);
    root.appendChild(legend([
      { label: "Actual", color: C.s1 },
      { label: "Forecast", color: C.s2 },
      { label: "Likely range, 50%", color: C.s2, box: true, opacity: 0.45 },
      { label: "Wider range, 90%", color: C.s2, box: true, opacity: 0.2 }
    ]));
    root.appendChild(tableSlot);

    function draw(W) {
      var H = W < 520 ? 270 : 330, L = 44, R = W - 58, T = 26, B = H - 32;
      var n = HIST + horizon, f = data.f.slice(0, horizon);
      var all = data.y.concat(f.map(function (d) { return d.lo90; }), f.map(function (d) { return d.hi90; }));
      var yt = ticks(Math.min.apply(null, all), Math.max.apply(null, all), 4);
      var x = scale(0, n - 1, L, R), y = scale(yt[0], yt[yt.length - 1], B, T);
      var svg = s("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "img",
        "aria-label": "Line chart of three years of synthetic monthly values followed by a " + horizon + " month forecast with 50% and 90% ranges that widen over time. Use the left and right arrow keys to read values." });
      var xt = [];
      for (var m = 0; m < n; m += 12) xt.push({ x: x(m), label: "Year " + (m / 12 + 1), anchor: m === 0 ? "start" : "middle" });
      axes(svg, { left: L, right: R, bottom: B, y: y, yTicks: yt, xTicks: xt });

      var fx = function (k) { return x(HIST + k); };
      var last = [x(HIST - 1), y(data.y[HIST - 1])];
      function band(lo, hi, op) {
        var up = [last].concat(f.map(function (d, k) { return [fx(k), y(d[hi])]; }));
        var dn = f.map(function (d, k) { return [fx(k), y(d[lo])]; }).reverse();
        svg.appendChild(s("path", { d: linePath(up.concat(dn)) + " Z", fill: C.s2, "fill-opacity": op }));
      }
      band("lo90", "hi90", 0.13);
      band("lo50", "hi50", 0.16);
      // where the forecast starts
      svg.appendChild(s("line", { x1: last[0], x2: last[0], y1: T - 6, y2: B, stroke: C.ink2, "stroke-width": 1.5, "stroke-dasharray": "6 4" }));
      svg.appendChild(s("text", { x: last[0] + 6, y: T - 10, "text-anchor": last[0] > W * 0.6 ? "end" : "start", dx: last[0] > W * 0.6 ? -12 : 0 }, "Forecast starts"));
      svg.appendChild(s("path", { d: linePath(data.y.map(function (v, i) { return [x(i), y(v)]; })), fill: "none", stroke: C.s1, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
      svg.appendChild(s("path", { d: linePath([last].concat(f.map(function (d, k) { return [fx(k), y(d.mid)]; }))), fill: "none", stroke: C.s2, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
      var end = f[f.length - 1];
      svg.appendChild(s("circle", { cx: fx(horizon - 1), cy: y(end.mid), r: 5, fill: C.s2, stroke: C.surface, "stroke-width": 2 }));
      svg.appendChild(s("text", { x: fx(horizon - 1) + 10, y: y(end.mid) + 4, class: "lbl" }, num(end.mid, 1)));

      crosshair(svg, {
        width: W, left: L, right: R, top: T, bottom: B, count: n, x: x,
        invert: function (px) { return ((px - L) / (R - L)) * (n - 1); },
        read: function (i) {
          if (i < HIST) return { title: "Month " + (i + 1), points: [{ y: y(data.y[i]), color: C.s1 }], rows: [{ label: "Actual", value: num(data.y[i], 1), color: C.s1 }] };
          var d = f[i - HIST];
          return { title: "Month " + (i + 1) + ", forecast", points: [{ y: y(d.mid), color: C.s2 }], rows: [
            { label: "Forecast", value: num(d.mid, 1), color: C.s2 },
            { label: "50% range", value: num(d.lo50, 1) + " to " + num(d.hi50, 1), color: C.s2, box: true, opacity: 0.45 },
            { label: "90% range", value: num(d.lo90, 1) + " to " + num(d.hi90, 1), color: C.s2, box: true, opacity: 0.2 }
          ] };
        }
      });
      box.textContent = ""; box.appendChild(svg);

      var rows = data.y.map(function (v, i) { return ["Month " + (i + 1), num(v, 1), "", "", ""]; })
        .concat(f.map(function (d, k) { return ["Month " + (HIST + k + 1), "", num(d.mid, 1), num(d.lo50, 1) + " to " + num(d.hi50, 1), num(d.lo90, 1) + " to " + num(d.hi90, 1)]; }));
      var open = tableSlot.firstChild && tableSlot.firstChild.open;
      tableSlot.textContent = "";
      var tv = tableView(["Month", "Actual", "Forecast", "50% range", "90% range"], rows);
      tv.open = !!open;
      tableSlot.appendChild(tv);
    }
    var redraw = responsive(box, draw);
    sl.input.addEventListener("input", function () { horizon = +sl.input.value; sl.set(horizon); redraw(); });
    again.addEventListener("click", function () { seed += 7; build(); redraw(); });
  }

  /* ---------- 2. scenario model ---------- */
  function scenario(root) {
    var BASE = { g: 4, a: 2, p: -2 }, v = { g: 6, a: 3, p: -3 }, YEARS = 5;
    function run(o) {
      var out = [100], f = (1 + o.g / 100) * (1 + o.a / 100) * (1 + o.p / 100);
      for (var t = 1; t <= YEARS; t++) out.push(out[t - 1] * f);
      return out;
    }
    var pct = function (x) { return (x > 0 ? "+" : "") + num(x, 1) + "%"; };
    var sg = slider("sc-g", "Market growth per year", 0, 12, 0.5, v.g, pct);
    var sa = slider("sc-a", "Adoption gain per year", 0, 8, 0.5, v.a, pct);
    var sp = slider("sc-p", "Price change per year", -10, 5, 0.5, v.p, pct);
    var stats = h("div", { class: "stats" });
    var box = h("div", { class: "viz" });
    var tableSlot = h("div");
    root.appendChild(h("div", { class: "controls" }, [sg.wrap, sa.wrap, sp.wrap]));
    root.appendChild(stats);
    root.appendChild(box);
    root.appendChild(legend([{ label: "Your scenario", color: C.s2 }, { label: "Baseline (4% growth, 2% adoption, 2% price fall)", color: C.s1 }]));
    root.appendChild(tableSlot);

    function stat(label, value, sub) {
      return h("div", { class: "stat" }, [h("div", { class: "stat-label", text: label }), h("div", { class: "stat-value", text: value }), sub ? h("div", { class: "stat-sub", text: sub }) : null]);
    }
    function draw(W) {
      var a = run(BASE), b = run(v);
      var H = W < 520 ? 250 : 300, L = 44, R = W - 52, T = 18, B = H - 32;
      var yt = ticks(Math.min.apply(null, a.concat(b)), Math.max.apply(null, a.concat(b)), 4);
      var x = scale(0, YEARS, L, R), y = scale(yt[0], yt[yt.length - 1], B, T);
      var svg = s("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "img",
        "aria-label": "Line chart comparing a revenue index over five years for the baseline and for your scenario. Both start at 100. Use the left and right arrow keys to read values." });
      var xt = [];
      for (var t = 0; t <= YEARS; t++) xt.push({ x: x(t), label: t === 0 ? "Now" : "Year " + t, anchor: t === 0 ? "start" : "middle" });
      axes(svg, { left: L, right: R, bottom: B, y: y, yTicks: yt, xTicks: xt });
      [[a, C.s1], [b, C.s2]].forEach(function (pair) {
        svg.appendChild(s("path", { d: linePath(pair[0].map(function (val, i) { return [x(i), y(val)]; })), fill: "none", stroke: pair[1], "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
        svg.appendChild(s("circle", { cx: x(YEARS), cy: y(pair[0][YEARS]), r: 5, fill: pair[1], stroke: C.surface, "stroke-width": 2 }));
      });
      svg.appendChild(s("text", { x: x(YEARS) + 10, y: y(b[YEARS]) + 4, class: "lbl" }, num(b[YEARS])));
      crosshair(svg, {
        width: W, left: L, right: R, top: T, bottom: B, count: YEARS + 1, x: x,
        invert: function (px) { return ((px - L) / (R - L)) * YEARS; },
        read: function (i) {
          return { title: i === 0 ? "Now" : "Year " + i, points: [{ y: y(b[i]), color: C.s2 }, { y: y(a[i]), color: C.s1 }], rows: [
            { label: "Your scenario", value: num(b[i], 1), color: C.s2 }, { label: "Baseline", value: num(a[i], 1), color: C.s1 }] };
        }
      });
      box.textContent = ""; box.appendChild(svg);

      var gap = b[YEARS] - a[YEARS];
      stats.textContent = "";
      stats.appendChild(stat("Year 5, your scenario", num(b[YEARS]), "index, now = 100"));
      stats.appendChild(stat("Year 5, baseline", num(a[YEARS]), "index, now = 100"));
      stats.appendChild(stat("Difference", (gap >= 0 ? "+" : "") + num(gap), (gap >= 0 ? "+" : "") + num((gap / a[YEARS]) * 100, 1) + "% against baseline"));

      var open = tableSlot.firstChild && tableSlot.firstChild.open;
      tableSlot.textContent = "";
      var tv = tableView(["Year", "Baseline", "Your scenario"], a.map(function (val, i) { return [i === 0 ? "Now" : "Year " + i, num(val, 1), num(b[i], 1)]; }));
      tv.open = !!open;
      tableSlot.appendChild(tv);
    }
    var redraw = responsive(box, draw);
    [[sg, "g"], [sa, "a"], [sp, "p"]].forEach(function (pair) {
      pair[0].input.addEventListener("input", function () { v[pair[1]] = +pair[0].input.value; pair[0].set(v[pair[1]]); redraw(); });
    });
  }

  /* ---------- 3. price and profit ---------- */
  function optimiser(root) {
    var COST = 6, P0 = 10, Q0 = 1000, PMIN = 6, PMAX = 20, price = 9, el = 2.4;
    function units(p) { return Q0 * Math.pow(p / P0, -el); }
    function profit(p) { return (p - COST) * units(p); }
    var sp = slider("op-p", "Your price", 6.5, 20, 0.1, price, function (x) { return num(x, 2); });
    var se = slider("op-e", "Price sensitivity of demand", 1.5, 4, 0.1, el, function (x) { return num(x, 1); });
    var stats = h("div", { class: "stats" });
    var box = h("div", { class: "viz" });
    var tableSlot = h("div");
    root.appendChild(h("div", { class: "controls" }, [sp.wrap, se.wrap]));
    root.appendChild(stats);
    root.appendChild(box);
    root.appendChild(legend([{ label: "Gross profit at each price (unit cost 6.00)", color: C.s1 }, { label: "Your price", color: C.s2, box: true }]));
    root.appendChild(tableSlot);

    function stat(label, value, sub) {
      return h("div", { class: "stat" }, [h("div", { class: "stat-label", text: label }), h("div", { class: "stat-value", text: value }), sub ? h("div", { class: "stat-sub", text: sub }) : null]);
    }
    function draw(W) {
      var best = Math.min(PMAX, (COST * el) / (el - 1)), peak = profit(best);
      var N = 140, pts = [];
      for (var i = 0; i <= N; i++) { var p = PMIN + ((PMAX - PMIN) * i) / N; pts.push([p, profit(p)]); }
      var H = W < 520 ? 260 : 310, L = 52, R = W - 20, T = 30, B = H - 44;
      var yt = ticks(0, peak * 1.08, 4);
      var x = scale(PMIN, PMAX, L, R), y = scale(0, yt[yt.length - 1], B, T);
      var svg = s("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "img",
        "aria-label": "Curve of gross profit against price. Profit rises from zero at cost, peaks at a price of " + num(best, 2) + " and then falls as demand drops. Use the left and right arrow keys to read values." });
      var xt = [];
      for (var q = 6; q <= 20; q += W < 520 ? 4 : 2) xt.push({ x: x(q), label: num(q) });
      axes(svg, { left: L, right: R, bottom: B, y: y, yTicks: yt, xTicks: xt });
      svg.appendChild(s("text", { x: (L + R) / 2, y: H - 6, "text-anchor": "middle" }, "Price per unit"));
      var line = pts.map(function (d) { return [x(d[0]), y(d[1])]; });
      svg.appendChild(s("path", { d: linePath(line) + " L" + R + " " + B + " L" + L + " " + B + " Z", fill: C.s1, "fill-opacity": 0.1 }));
      svg.appendChild(s("path", { d: linePath(line), fill: "none", stroke: C.s1, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
      // reference: where profit peaks
      var bx = x(best), right = bx > (L + R) / 2;
      svg.appendChild(s("line", { x1: bx, x2: bx, y1: T - 8, y2: B, stroke: C.ink2, "stroke-width": 1.5, "stroke-dasharray": "6 4" }));
      svg.appendChild(s("text", { x: bx + (right ? -6 : 6), y: T - 12, "text-anchor": right ? "end" : "start" }, "Profit peaks at " + num(best, 2)));
      svg.appendChild(s("circle", { cx: x(price), cy: y(profit(price)), r: 6, fill: C.s2, stroke: C.surface, "stroke-width": 2 }));

      crosshair(svg, {
        width: W, left: L, right: R, top: T, bottom: B, count: N + 1, x: function (i2) { return line[i2][0]; },
        start: Math.round(((price - PMIN) / (PMAX - PMIN)) * N),
        invert: function (px) { return ((px - L) / (R - L)) * N; },
        read: function (i2) {
          var p2 = pts[i2][0];
          return { title: "Price " + num(p2, 2), points: [{ y: line[i2][1], color: C.s1 }], rows: [
            { label: "Gross profit", value: num(pts[i2][1]), color: C.s1 }, { label: "Units sold", value: num(units(p2)) }] };
        }
      });
      box.textContent = ""; box.appendChild(svg);

      var now = profit(price), short = (1 - now / peak) * 100;
      stats.textContent = "";
      stats.appendChild(stat("Margin per unit", num(price - COST, 2), num(((price - COST) / price) * 100) + "% of price"));
      stats.appendChild(stat("Units sold", num(units(price))));
      stats.appendChild(stat("Gross profit", num(now)));
      stats.appendChild(stat("Against the peak", short < 0.05 ? "At the peak" : "-" + num(short, 1) + "%", "peak is " + num(peak) + " at " + num(best, 2)));

      var rows = [];
      for (var pr = 7; pr <= 20; pr++) rows.push([num(pr, 2), num(units(pr)), num(profit(pr))]);
      var open = tableSlot.firstChild && tableSlot.firstChild.open;
      tableSlot.textContent = "";
      var tv = tableView(["Price", "Units sold", "Gross profit"], rows);
      tv.open = !!open;
      tableSlot.appendChild(tv);
    }
    var redraw = responsive(box, draw);
    sp.input.addEventListener("input", function () { price = +sp.input.value; sp.set(price); redraw(); });
    se.input.addEventListener("input", function () { el = +se.input.value; se.set(el); redraw(); });
  }

  /* ---------- 4. balanced scorecard ---------- */
  function scorecard(root) {
    var QUARTERS = ["Q1", "Q2", "Q3", "Q4"], sel = 3, r = rng(42);
    var groups = [
      { name: "Financial", kpis: [
        { name: "Revenue against plan", unit: "%", target: 100, up: true, base: 97, drift: 0.7, sd: 1.6, d: 1 },
        { name: "Cost against budget", unit: "%", target: 100, up: false, base: 104, drift: -0.5, sd: 1.5, d: 1 } ] },
      { name: "Customer", kpis: [
        { name: "Customer satisfaction", unit: " / 10", target: 8.5, up: true, base: 8.0, drift: 0.07, sd: 0.15, d: 1 },
        { name: "On-time delivery", unit: "%", target: 95, up: true, base: 90, drift: 0.5, sd: 1.8, d: 1 } ] },
      { name: "Internal process", kpis: [
        { name: "Cycle time", unit: " days", target: 12, up: false, base: 15.5, drift: -0.45, sd: 0.6, d: 1 },
        { name: "Right first time", unit: "%", target: 97, up: true, base: 93.5, drift: 0.2, sd: 1.1, d: 1 } ] },
      { name: "Learning and growth", kpis: [
        { name: "Training per person", unit: " hours", target: 10, up: true, base: 7, drift: 0.45, sd: 0.7, d: 1 },
        { name: "Engagement score", unit: "%", target: 75, up: true, base: 71, drift: 0.2, sd: 1.6, d: 0 } ] }
    ];
    groups.forEach(function (g) { g.kpis.forEach(function (k) { k.vals = []; for (var i = 0; i < 8; i++) k.vals.push(k.base + k.drift * i + gauss(r) * k.sd); }); });

    var ICON = {
      good: '<svg viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6.2" fill="#0aac23"/><path d="M4 7.2l2.1 2.1L10 5.2" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      warn: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1.2l6.2 11.3H.8z" fill="#fbb315"/><path d="M7 5.2v3.6M7 10.6v.2" stroke="#0b0b0b" stroke-width="1.5" stroke-linecap="round"/></svg>',
      crit: '<svg viewBox="0 0 14 14" aria-hidden="true"><rect x="1" y="1" width="12" height="12" rx="2" fill="#dc3c3d"/><path d="M4.4 4.4l5.2 5.2M9.6 4.4L4.4 9.6" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></svg>'
    };
    function status(k, v) {
      var gapPct = ((k.up ? k.target - v : v - k.target) / k.target) * 100;
      if (gapPct <= 1) return ["good", "On track"];
      if (gapPct <= 6) return ["warn", "Watch"];
      return ["crit", "Off track"];
    }
    var seg = h("div", { class: "seg", role: "group", "aria-label": "Quarter" });
    var grid = h("div", { class: "score" });
    root.appendChild(h("div", { class: "controls" }, [seg]));
    root.appendChild(grid);

    function render() {
      seg.textContent = "";
      QUARTERS.forEach(function (q, i) {
        var b = h("button", { type: "button", "aria-pressed": String(i === sel), text: q });
        b.addEventListener("click", function () { sel = i; render(); });
        seg.appendChild(b);
      });
      grid.textContent = "";
      groups.forEach(function (g) {
        var cell = h("div", { class: "score-q" }, [h("h3", { text: g.name })]);
        g.kpis.forEach(function (k) {
          var idx = 4 + sel, v = k.vals[idx], st = status(k, v);
          var lo = Math.min.apply(null, k.vals), hi = Math.max.apply(null, k.vals);
          var x = scale(0, 7, 5, 91), y = scale(lo, hi, 30, 6);
          var svg = s("svg", { viewBox: "0 0 96 36", role: "img", "aria-label": k.name + ", last eight quarters" });
          svg.appendChild(s("path", { d: linePath(k.vals.map(function (val, i) { return [x(i), y(val)]; })), fill: "none", stroke: C.s1, "stroke-opacity": 0.55, "stroke-width": 1.5, "stroke-linejoin": "round", "stroke-linecap": "round" }));
          svg.appendChild(s("circle", { cx: x(idx), cy: y(v), r: 4, fill: C.s1, stroke: C.surface, "stroke-width": 2 }));
          var badge = h("span", { class: "status" });
          var ic = h("i"); ic.innerHTML = ICON[st[0]];
          badge.appendChild(ic); badge.appendChild(h("span", { text: st[1] + ", target " + num(k.target, k.target % 1 ? 1 : 0) + (k.unit === " / 10" ? "" : k.unit) }));
          var row = h("div", { class: "kpi" }, [
            h("div", { class: "kpi-name", text: k.name }),
            h("div", { class: "kpi-val", text: num(v, k.d) + k.unit }),
            badge
          ]);
          row.appendChild(svg);
          cell.appendChild(row);
        });
        grid.appendChild(cell);
      });
    }
    render();
  }

  /* ---------- 5. flow diagram ---------- */
  function flow(root, project) {
    var stages = (project.flow && project.flow.stages) || [], sel = 0;
    var row = h("div", { class: "flow", role: "group", "aria-label": "Stages" });
    var detail = h("div", { class: "flow-detail", "aria-live": "polite" });
    var box = h("div", { class: "viz" }, [row, detail]);
    root.appendChild(box);
    var buttons = stages.map(function (st, i) {
      var b = h("button", { class: "flow-step", type: "button", "aria-pressed": String(i === sel), style: "--i:" + i }, [h("span", { class: "dot" }), h("span", { text: st.label })]);
      function pick() { sel = i; paint(); }
      b.addEventListener("click", pick);
      b.addEventListener("pointerenter", pick);
      b.addEventListener("focus", pick);
      row.appendChild(b);
      return b;
    });
    function paint() {
      buttons.forEach(function (b, i) { b.setAttribute("aria-pressed", String(i === sel)); });
      detail.textContent = "";
      detail.appendChild(h("h3", { text: (sel + 1) + " of " + stages.length + ": " + stages[sel].label }));
      detail.appendChild(h("p", { text: stages[sel].detail }));
    }
    paint();
    responsive(row, function () {
      if (buttons.length > 1) row.style.setProperty("--run", Math.max(40, buttons[1].offsetLeft - buttons[0].offsetLeft - 22) + "px");
    });
  }

  function orchestra(root) {
    var a = h("div"), b = h("div", { class: "lab patterns" });
    root.appendChild(a); root.appendChild(b);
    window.Orchestra.assistant(a);
    window.Patterns.mount(b);
  }
  function econ(root) { window.Econ.mount(root); }
  function forecast2(root) { window.Biz.forecast(root); }
  function pricing(root) { window.Biz.pricing(root); }
  function pipes(root) { window.Pipes.mount(root); }
  var types = { forecast: forecast, scenario: scenario, optimiser: optimiser, scorecard: scorecard, flow: flow, orchestra: orchestra, econ: econ, pipes: pipes, forecast2: forecast2, pricing: pricing };

  /* shared with lab.js and app.js */
  window.UI = { h: h, s: s, num: num, slider: slider, legend: legend, tableView: tableView, responsive: responsive, flow: flow, C: C };

  window.Demos = {
    mount: function (type, container, project) { if (types[type]) types[type](container, project || {}); },
    cleanup: function () {
      observers.forEach(function (o) { o.disconnect(); });
      observers = [];
      hideTip();
    }
  };
})();
