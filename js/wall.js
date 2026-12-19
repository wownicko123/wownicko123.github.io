/*
  The analytics wall: a slow-moving layer of dashboard panels behind the pages.

  It is decoration. The charts are generated on the spot and stand for the kind
  of work the site is about: forecasts, error bars, heat grids, node fields,
  logs and gauges. It moves with the scroll and the cursor at its own depth,
  so it reads as sitting between the video and the page.

  Drawn at a modest frame rate and skipped entirely while it is invisible.
*/
(function () {
  "use strict";

  var GOLD = "217,178,95", COPPER = "214,150,118", BLUE = "125,146,255", ICE = "228,232,255";
  var TYPES = ["line", "field", "bars", "log", "heat", "gauge", "equity", "ring", "line", "steps", "field", "bars"];
  var TITLES = { line: "forecast", field: "signal field", bars: "error by fold", log: "run log", heat: "correlation", gauge: "drift monitor", equity: "equity", ring: "attention", steps: "pipeline" };
  var LOGS = ["walk-forward fold complete", "refit arima, order unchanged", "optuna trial recorded", "drift monitor: stable", "served model matches training", "retrieved top 3 passages",
    "allocator reweighted", "risk inside limits", "diffusion: 200 paths sampled", "attention weights exported", "ci: tests passed", "data check: schema ok", "baseline beaten out of sample",
    "ensemble averaged", "seed 2 of 3 finished", "leader unchanged", "var: impulse responses ready", "calibration: 91% coverage"];

  function rnd(seed) { var a = seed >>> 0; return function () { a = (a + 0x6d2b79f5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function wave(i, t, s) { return 0.5 + 0.25 * Math.sin(i * 0.37 + t * 0.5 + s) + 0.15 * Math.sin(i * 0.11 - t * 0.31 + s * 2.1) + 0.1 * Math.sin(i * 0.83 + t * 0.9 + s * 0.7); }

  function Wall(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.par = { x: 0, y: 0, scroll: 0 };
    this.alpha = 0;
    this.reduced = false;
    this.last = 0;
    this.t = 0;
    this.panels = [];
    this.resize();
  }

  Wall.prototype.resize = function () {
    var w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.w = w; this.h = h;
    this.canvas.width = w; this.canvas.height = h;       // one device pixel per CSS pixel is plenty for a backdrop
    var cols = w > 1500 ? 5 : w > 1100 ? 4 : w > 700 ? 3 : 2, gap = 14, rowH = Math.round(Math.max(150, Math.min(210, h / 4.2)));
    var colW = (w - gap * (cols + 1)) / cols, rows = Math.ceil((h * 1.9) / (rowH + gap));
    this.wallH = rows * (rowH + gap);
    this.panels = [];
    var r = rnd(42), k = 0;
    for (var row = 0; row < rows; row++) {
      for (var c = 0; c < cols;) {
        var span = (c < cols - 1 && r() < 0.28) ? 2 : 1;
        var type = TYPES[k % TYPES.length];
        var p = { x: gap + c * (colW + gap), y: row * (rowH + gap), w: colW * span + gap * (span - 1), h: rowH, type: type, seed: r() * 100, depth: 0.85 + r() * 0.3, no: k + 1 };
        if (type === "field") {
          p.pts = [];
          var blobs = 3 + Math.floor(r() * 2), centres = [];
          for (var b = 0; b < blobs; b++) centres.push([0.15 + r() * 0.7, 0.25 + r() * 0.55, 0.06 + r() * 0.1]);
          for (var i = 0; i < 150; i++) {
            var ce = centres[Math.floor(r() * blobs)], a = r() * 6.283, d = Math.sqrt(-2 * Math.log(r() + 1e-6)) * ce[2];
            p.pts.push([ce[0] + Math.cos(a) * d * 1.4, ce[1] + Math.sin(a) * d, r() * 6.283]);
          }
          p.links = [];
          for (var j = 0; j < 46; j++) p.links.push([Math.floor(r() * 150), Math.floor(r() * 150)]);
        }
        if (type === "equity") { p.path = [0]; for (var q = 1; q < 120; q++) p.path.push(p.path[q - 1] + (r() - 0.46)); }
        this.panels.push(p);
        c += span; k++;
      }
    }
    this.draw();
  };

  Wall.prototype.setParallax = function (x, y, scroll) { this.par.x = x; this.par.y = y; this.par.scroll = scroll; };
  Wall.prototype.setAlpha = function (a) { this.alpha = a; };
  Wall.prototype.setReduced = function (r) { this.reduced = r; this.draw(); };

  Wall.prototype.frame = function (now) {
    if (this.alpha < 0.02) return;                 // invisible: do nothing
    if (now - this.last < 48) return;              // about 20 frames a second
    if (!this.reduced) this.t += Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.draw();
  };

  Wall.prototype.draw = function () {
    var x = this.ctx, t = this.t, P = this.par, self = this;
    x.clearRect(0, 0, this.w, this.h);
    x.lineJoin = "round";
    this.panels.forEach(function (p) {
      var oy = ((p.y - P.scroll * 0.22 * p.depth - P.y * 18 * p.depth) % self.wallH + self.wallH) % self.wallH;
      if (oy > self.h) oy -= self.wallH;
      if (oy + p.h < 0 || oy > self.h) return;
      var ox = p.x - P.x * 26 * p.depth;
      self.panel(p, ox, oy, t);
    });
  };

  Wall.prototype.panel = function (p, X, Y, t) {
    var x = this.ctx, w = p.w, h = p.h, s = p.seed, i, pad = 12, top = 30;
    // frame and header
    x.fillStyle = "rgba(8,10,20,0.55)"; x.fillRect(X, Y, w, h);
    x.strokeStyle = "rgba(" + GOLD + ",0.26)"; x.lineWidth = 1; x.strokeRect(X + 0.5, Y + 0.5, w - 1, h - 1);
    x.fillStyle = "rgba(" + GOLD + ",0.8)"; x.fillRect(X + pad, Y + 11, 16, 10);
    x.fillStyle = "rgba(8,10,20,0.9)"; x.font = "600 8px system-ui, sans-serif"; x.textBaseline = "middle"; x.textAlign = "center";
    x.fillText((p.no < 10 ? "0" : "") + p.no, X + pad + 8, Y + 16.5);
    x.textAlign = "left"; x.fillStyle = "rgba(" + ICE + ",0.62)"; x.font = "500 10px system-ui, sans-serif";
    x.fillText(TITLES[p.type], X + pad + 24, Y + 16.5);
    x.textAlign = "right"; x.fillStyle = "rgba(" + GOLD + ",0.6)"; x.fillText(Math.sin(t * 0.6 + s) > -0.6 ? "live" : "ready", X + w - pad, Y + 16.5);
    x.textAlign = "left";
    var ix = X + pad, iy = Y + top, iw = w - 2 * pad, ih = h - top - pad;

    if (p.type === "line") {
      var n = 54, split = Math.floor(n * 0.72);
      x.strokeStyle = "rgba(" + BLUE + ",0.75)"; x.lineWidth = 1.4; x.beginPath();
      for (i = 0; i <= split; i++) { var v = wave(i, t, s); x[i ? "lineTo" : "moveTo"](ix + (iw * i) / n, iy + ih * (1 - v)); }
      x.stroke();
      var v0 = wave(split, t, s), sx = ix + (iw * split) / n, sy = iy + ih * (1 - v0);
      x.fillStyle = "rgba(" + GOLD + ",0.14)"; x.beginPath(); x.moveTo(sx, sy); x.lineTo(ix + iw, iy + ih * (1 - v0) - ih * 0.34); x.lineTo(ix + iw, iy + ih * (1 - v0) + ih * 0.26); x.closePath(); x.fill();
      x.strokeStyle = "rgba(" + GOLD + ",0.85)"; x.beginPath(); x.moveTo(sx, sy);
      for (i = split + 1; i <= n; i++) x.lineTo(ix + (iw * i) / n, iy + ih * (1 - (v0 + (wave(i, t, s) - v0) * 0.4)) - (i - split) * 0.25);
      x.stroke();
      x.fillStyle = "rgba(" + GOLD + ",0.95)"; x.beginPath(); x.arc(sx, sy, 2.4, 0, 6.283); x.fill();
    } else if (p.type === "bars") {
      var nb = Math.max(10, Math.floor(iw / 14)), bw = iw / nb, hot = Math.floor((t * 0.8 + s) % nb);
      for (i = 0; i < nb; i++) {
        var bh = ih * (0.15 + 0.8 * Math.abs(Math.sin(i * 1.7 + s) * 0.6 + Math.sin(t * 0.4 + i * 0.5 + s) * 0.4));
        x.fillStyle = i === hot ? "rgba(" + GOLD + ",0.85)" : "rgba(" + COPPER + ",0.5)";
        x.fillRect(ix + i * bw + 1.5, iy + ih - bh, bw - 3, bh);
      }
    } else if (p.type === "heat") {
      var cols = Math.max(6, Math.floor(iw / 20)), rows = Math.max(3, Math.floor(ih / 20)), cw = iw / cols, ch = ih / rows;
      for (var rr = 0; rr < rows; rr++) for (i = 0; i < cols; i++) {
        var a = 0.5 + 0.5 * Math.sin(i * 0.9 + rr * 1.3 + t * 0.35 + s);
        x.fillStyle = "rgba(" + (a > 0.5 ? COPPER : BLUE) + "," + (0.08 + 0.5 * Math.abs(a - 0.5) * 2).toFixed(3) + ")";
        x.fillRect(ix + i * cw + 1, iy + rr * ch + 1, cw - 2, ch - 2);
      }
    } else if (p.type === "log") {
      var lines = Math.max(3, Math.floor(ih / 17)), base = Math.floor(t / 1.7 + s);
      x.font = "400 10.5px ui-monospace, Menlo, Consolas, monospace";
      for (i = 0; i < lines; i++) {
        var last = i === lines - 1, ly = iy + 8 + i * 17;
        x.fillStyle = "rgba(" + GOLD + "," + (last ? 0.95 : 0.5) + ")"; x.fillText(last ? ">" : "+", ix, ly);
        x.fillStyle = "rgba(" + ICE + "," + (last ? 0.8 : 0.42) + ")";
        var txt = LOGS[(base + i) % LOGS.length];
        x.fillText(txt + (last && Math.floor(t * 2) % 2 ? " _" : ""), ix + 14, ly);
      }
    } else if (p.type === "field") {
      x.strokeStyle = "rgba(" + GOLD + ",0.16)"; x.lineWidth = 0.6; x.beginPath();
      p.links.forEach(function (l) { var a2 = p.pts[l[0]], b2 = p.pts[l[1]]; x.moveTo(ix + a2[0] * iw, iy + a2[1] * ih); x.lineTo(ix + b2[0] * iw, iy + b2[1] * ih); });
      x.stroke();
      p.pts.forEach(function (pt) {
        var px = ix + pt[0] * iw, py = iy + pt[1] * ih;
        if (px < ix || px > ix + iw || py < iy || py > iy + ih) return;
        x.fillStyle = "rgba(" + GOLD + "," + (0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.3 + pt[2]))).toFixed(3) + ")";
        x.fillRect(px - 0.9, py - 0.9, 1.8, 1.8);
      });
      var l0 = p.links[Math.floor(t * 0.7 + s) % p.links.length], f = (t * 0.7 + s) % 1, a3 = p.pts[l0[0]], b3 = p.pts[l0[1]];
      x.fillStyle = "rgba(255,236,190,0.95)"; x.beginPath(); x.arc(ix + (a3[0] + (b3[0] - a3[0]) * f) * iw, iy + (a3[1] + (b3[1] - a3[1]) * f) * ih, 2, 0, 6.283); x.fill();
    } else if (p.type === "gauge" || p.type === "ring") {
      var cx = ix + iw / 2, cy = iy + ih * 0.56, R = Math.min(iw, ih) * 0.42;
      if (p.type === "gauge") {
        var val = 0.5 + 0.4 * Math.sin(t * 0.25 + s);
        x.lineWidth = 5; x.strokeStyle = "rgba(" + BLUE + ",0.22)"; x.beginPath(); x.arc(cx, cy, R, Math.PI * 0.8, Math.PI * 2.2); x.stroke();
        x.strokeStyle = "rgba(" + GOLD + ",0.85)"; x.beginPath(); x.arc(cx, cy, R, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * val)); x.stroke();
        x.fillStyle = "rgba(" + ICE + ",0.75)"; x.font = "600 15px system-ui, sans-serif"; x.textAlign = "center"; x.fillText((val * 0.3).toFixed(2), cx, cy); x.textAlign = "left";
      } else {
        var spokes = 56;
        for (i = 0; i < spokes; i++) {
          var ang = (i / spokes) * 6.283, len = R * (0.35 + 0.6 * wave(i, t, s)), on = i === Math.floor((t * 4 + s) % spokes);
          x.strokeStyle = on ? "rgba(255,236,190,0.95)" : "rgba(" + GOLD + ",0.5)"; x.lineWidth = on ? 2 : 1.2;
          x.beginPath(); x.moveTo(cx + Math.cos(ang) * R * 0.3, cy + Math.sin(ang) * R * 0.3); x.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len); x.stroke();
        }
      }
    } else if (p.type === "equity") {
      var upto = 20 + Math.floor((t * 6 + s * 3) % 100), lo = Infinity, hi = -Infinity;
      for (i = 0; i <= upto; i++) { lo = Math.min(lo, p.path[i]); hi = Math.max(hi, p.path[i]); }
      x.beginPath();
      for (i = 0; i <= upto; i++) x[i ? "lineTo" : "moveTo"](ix + (iw * i) / 119, iy + ih * (1 - (p.path[i] - lo) / (hi - lo || 1)) * 0.9 + ih * 0.05);
      x.strokeStyle = "rgba(" + GOLD + ",0.85)"; x.lineWidth = 1.4; x.stroke();
      x.lineTo(ix + (iw * upto) / 119, iy + ih); x.lineTo(ix, iy + ih); x.closePath(); x.fillStyle = "rgba(" + GOLD + ",0.1)"; x.fill();
    } else if (p.type === "steps") {
      var names = ["capture", "validate", "train", "review", "release", "watch"], rowsN = Math.min(names.length, Math.floor(ih / 20)), done = Math.floor((t * 0.35 + s) % (rowsN + 1));
      x.font = "400 10.5px ui-monospace, Menlo, Consolas, monospace";
      for (i = 0; i < rowsN; i++) {
        var yy = iy + 8 + i * 20;
        x.strokeStyle = "rgba(" + GOLD + ",0.6)"; x.lineWidth = 1; x.strokeRect(ix + 0.5, yy - 5.5, 10, 10);
        if (i < done) { x.fillStyle = "rgba(" + GOLD + ",0.85)"; x.fillRect(ix + 2.5, yy - 3.5, 6, 6); }
        x.fillStyle = "rgba(" + ICE + "," + (i === done ? 0.85 : 0.45) + ")"; x.fillText(names[i], ix + 18, yy);
        if (i === done) { x.fillStyle = "rgba(" + COPPER + ",0.6)"; x.fillRect(ix + 90, yy - 2, (iw - 96) * ((t * 0.35 + s) % 1), 4); }
      }
    }
  };

  window.Wall = Wall;
})();
