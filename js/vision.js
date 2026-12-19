/*
  Computer vision: a convolutional network that reads handwritten digits,
  running in the browser.

  The weights come from lab/vision.py, which trains the network on MNIST with
  Keras. The forward pass below is the same arithmetic written out by hand:
      conv 3x3 (8) -> max pool -> conv 3x3 (16) -> max pool -> dense 32 -> dense 10
  On load it is checked against outputs Keras produced for the same images.

  Everything on the page is computed live from whatever is on the drawing pad:
  the class probabilities, the feature maps, the occlusion map (which pixels the
  answer depends on) and the sweep over rotations and shifts.
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors;
  var N = 28, PAD = 280;

  function floats(b64) { var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Float32Array(u.buffer); }
  function bytes(b64) { var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function load(w) { var m = {}; ["conv1", "conv2", "dense1", "out"].forEach(function (k) { m[k] = { w: floats(w[k].w), b: floats(w[k].b) }; }); return m; }

  /* The network. x: 784 values in 0..1. Returns probabilities and the two layers of feature maps. */
  function forward(x, m) {
    var a1 = new Float32Array(26 * 26 * 8), p1 = new Float32Array(13 * 13 * 8), a2 = new Float32Array(11 * 11 * 16), p2 = new Float32Array(400);
    var W = m.conv1.w, B = m.conv1.b, y, xx, k, dy, dx, c, s, i, j;
    for (y = 0; y < 26; y++) for (xx = 0; xx < 26; xx++) for (k = 0; k < 8; k++) {
      s = B[k];
      for (dy = 0; dy < 3; dy++) for (dx = 0; dx < 3; dx++) s += x[(y + dy) * 28 + xx + dx] * W[(dy * 3 + dx) * 8 + k];
      a1[(y * 26 + xx) * 8 + k] = s > 0 ? s : 0;
    }
    for (y = 0; y < 13; y++) for (xx = 0; xx < 13; xx++) for (k = 0; k < 8; k++) {
      i = (2 * y * 26 + 2 * xx) * 8 + k;
      p1[(y * 13 + xx) * 8 + k] = Math.max(a1[i], a1[i + 8], a1[i + 208], a1[i + 216]);
    }
    W = m.conv2.w; B = m.conv2.b;
    for (y = 0; y < 11; y++) for (xx = 0; xx < 11; xx++) for (k = 0; k < 16; k++) {
      s = B[k];
      for (dy = 0; dy < 3; dy++) for (dx = 0; dx < 3; dx++) { i = ((y + dy) * 13 + xx + dx) * 8; j = (dy * 3 + dx) * 128 + k; for (c = 0; c < 8; c++) s += p1[i + c] * W[j + c * 16]; }
      a2[(y * 11 + xx) * 16 + k] = s > 0 ? s : 0;
    }
    for (y = 0; y < 5; y++) for (xx = 0; xx < 5; xx++) for (k = 0; k < 16; k++) {
      i = (2 * y * 11 + 2 * xx) * 16 + k;
      p2[(y * 5 + xx) * 16 + k] = Math.max(a2[i], a2[i + 16], a2[i + 176], a2[i + 192]);
    }
    var d = new Float32Array(32); W = m.dense1.w; B = m.dense1.b;
    for (j = 0; j < 32; j++) { s = B[j]; for (i = 0; i < 400; i++) s += p2[i] * W[i * 32 + j]; d[j] = s > 0 ? s : 0; }
    var o = new Float32Array(10), mx = -1e9, sum = 0; W = m.out.w; B = m.out.b;
    for (j = 0; j < 10; j++) { s = B[j]; for (i = 0; i < 32; i++) s += d[i] * W[i * 10 + j]; o[j] = s; if (s > mx) mx = s; }
    for (j = 0; j < 10; j++) { o[j] = Math.exp(o[j] - mx); sum += o[j]; }
    for (j = 0; j < 10; j++) o[j] /= sum;
    return { p: o, a1: a1, a2: a2 };
  }
  function top(p) { var b = 0; for (var i = 1; i < 10; i++) if (p[i] > p[b]) b = i; return b; }

  function build(root) {
    var V = window.VISION, M = { plain: load(V.models.plain.weights), augmented: load(V.models.augmented.weights) };
    var kind = "plain", base = new Float32Array(784), angle = 0, shift = 0, sweepBy = "rotation", showHeat = true, drawing = false, last = null, dirty = false, heat = null;
    var gal = bytes(V.gallery.images), mis = bytes(V.mistakes.images);

    // check the hand-written forward pass against Keras
    var chk = bytes(V.check.images), worst = 0;
    ["plain", "augmented"].forEach(function (kd) {
      V.check[kd].forEach(function (want, r) {
        var x = new Float32Array(784); for (var i = 0; i < 784; i++) x[i] = chk[r * 784 + i] / 255;
        var got = forward(x, M[kd]).p; for (var j = 0; j < 10; j++) worst = Math.max(worst, Math.abs(got[j] - want[j]));
      });
    });

    /* ---------- 1. the pad ---------- */
    var s1 = K.fig(root, "Draw a digit", "Draw any digit from 0 to 9 in the square. The network reads it as you draw. Nothing leaves your browser: the trained network is running on this page.");
    var pad = h("canvas", { class: "cv-pad", width: PAD, height: PAD, role: "img", "aria-label": "Drawing pad. Draw a digit with the mouse or a finger." });
    var seen = h("canvas", { class: "cv-seen", width: N, height: N, role: "img", "aria-label": "The 28 by 28 pixel image the network receives" });
    var clear = h("button", { class: "mini-btn", type: "button", text: "Clear" });
    var heatBtn = h("button", { class: "mini-btn ghost", type: "button", text: "Hide what mattered", "aria-pressed": "true" });
    var verdict = h("p", { class: "cv-verdict", text: "Draw a digit, or pick one below." });
    var bars = h("div", { class: "cv-bars" }), barEls = [];
    for (var d0 = 0; d0 < 10; d0++) { var fill = h("i"), val = h("span", { class: "cv-val", text: "" }); barEls.push({ fill: fill, val: val, row: h("div", { class: "cv-bar" }, [h("b", { text: String(d0) }), h("span", { class: "cv-track" }, [fill]), val]) }); bars.appendChild(barEls[d0].row); }
    var modelSeg = K.seg("Network", [{ id: "plain", label: "Trained on the images as they are" }, { id: "augmented", label: "Trained with augmentation" }], kind, function (id) { kind = id; update(true); drawSweep(); });
    s1.appendChild(h("div", { class: "controls" }, [modelSeg]));
    s1.appendChild(h("div", { class: "cv-grid" }, [
      h("div", { class: "viz cv-cell" }, [h("h3", { class: "plot-title", text: "Your drawing" }), pad, h("div", { class: "rag-row cv-actions" }, [clear])]),
      h("div", { class: "viz cv-cell" }, [h("h3", { class: "plot-title", text: "What the network sees: 28 by 28 pixels" }), seen, h("div", { class: "rag-row cv-actions" }, [heatBtn]), h("p", { class: "plot-cap", text: "Gold marks the pixels the answer depends on most, found by covering each patch in turn and watching the confidence fall." })]),
      h("div", { class: "viz cv-cell" }, [h("h3", { class: "plot-title", text: "What it thinks" }), verdict, bars])
    ]));
    var strip = h("div", { class: "cv-strip" });
    s1.appendChild(h("p", { class: "fig-text", text: "Or pick a real test image the network has never trained on:" }));
    s1.appendChild(strip);
    function thumb(buf, r, title) {
      var c = h("canvas", { width: N, height: N }), b = h("button", { type: "button", class: "cv-thumb", title: title, "aria-label": title }, [c]);
      var x = c.getContext("2d"), im = x.createImageData(N, N);
      for (var i = 0; i < 784; i++) { var v = buf[r * 784 + i]; im.data[i * 4] = 228 * v / 255; im.data[i * 4 + 1] = 232 * v / 255; im.data[i * 4 + 2] = 255 * v / 255; im.data[i * 4 + 3] = 255; }
      x.putImageData(im, 0, 0);
      b.addEventListener("click", function () { for (var q = 0; q < 784; q++) base[q] = buf[r * 784 + q] / 255; toPad(); update(true); drawSweep(); s1.scrollIntoView({ behavior: "smooth", block: "start" }); });
      return b;
    }
    for (var g0 = 0; g0 < 10; g0++) for (var g1 = 0; g1 < 3; g1++) strip.appendChild(thumb(gal, g0 * 12 + g1, "Test image of a " + g0));

    var px = pad.getContext("2d"), sx = seen.getContext("2d"), work = document.createElement("canvas"); work.width = N; work.height = N;
    var wx = work.getContext("2d", { willReadFrequently: true });
    function wipe() { px.fillStyle = "#05070f"; px.fillRect(0, 0, PAD, PAD); }
    function toPad() {           // show a 28x28 image on the pad
      var im = wx.createImageData(N, N); for (var i = 0; i < 784; i++) { var v = Math.round(base[i] * 255); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
      wx.putImageData(im, 0, 0); wipe(); px.imageSmoothingEnabled = true; px.drawImage(work, 0, 0, PAD, PAD);
    }
    function fromPad() {         // the way MNIST was prepared: fit the ink in 20x20, centre it by its centre of mass
      var src = px.getImageData(0, 0, PAD, PAD).data, x0 = PAD, y0 = PAD, x1 = -1, y1 = -1, x, y;
      for (y = 0; y < PAD; y += 2) for (x = 0; x < PAD; x += 2) if (src[(y * PAD + x) * 4] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      base.fill(0);
      if (x1 < 0) return false;
      var w = x1 - x0 + 2, hh = y1 - y0 + 2, sc = 20 / Math.max(w, hh), dw = w * sc, dh = hh * sc;
      function place(ox, oy) { wx.fillStyle = "#000"; wx.fillRect(0, 0, N, N); wx.imageSmoothingEnabled = true; wx.imageSmoothingQuality = "high"; wx.drawImage(pad, x0, y0, w, hh, ox, oy, dw, dh); return wx.getImageData(0, 0, N, N).data; }
      var dat = place((N - dw) / 2, (N - dh) / 2), m = 0, cx = 0, cy = 0;
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) { var v = dat[(y * N + x) * 4]; m += v; cx += v * x; cy += v * y; }
      if (m > 0) dat = place((N - dw) / 2 + (13.5 - cx / m), (N - dh) / 2 + (13.5 - cy / m));
      for (var i = 0; i < 784; i++) base[i] = dat[i * 4] / 255;
      return true;
    }
    function moved() {           // the base image after the rotation and shift sliders
      if (!angle && !shift) return base;
      return warp(base, angle, shift);
    }
    var wa = document.createElement("canvas"), wb = document.createElement("canvas"); wa.width = wb.width = N; wa.height = wb.height = N;
    var wax = wa.getContext("2d"), wbx = wb.getContext("2d", { willReadFrequently: true });
    function warp(img, ang, dx) {
      var im = wax.createImageData(N, N); for (var i = 0; i < 784; i++) { var v = Math.round(img[i] * 255); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
      wax.putImageData(im, 0, 0);
      wbx.setTransform(1, 0, 0, 1, 0, 0); wbx.fillStyle = "#000"; wbx.fillRect(0, 0, N, N);
      wbx.translate(14 + dx, 14); wbx.rotate(-ang * Math.PI / 180); wbx.translate(-14, -14); wbx.imageSmoothingEnabled = true; wbx.drawImage(wa, 0, 0);
      var dat = wbx.getImageData(0, 0, N, N).data, out = new Float32Array(784); for (i = 0; i < 784; i++) out[i] = dat[i * 4] / 255;
      return out;
    }
    function occlusion(x, m, cls, p0) {
      var acc = new Float32Array(784), cnt = new Float32Array(784), P = 6, yy, xx, a, b;
      for (yy = 0; yy <= N - P; yy += 2) for (xx = 0; xx <= N - P; xx += 2) {
        var ink = 0, z = x.slice(); for (a = 0; a < P; a++) for (b = 0; b < P; b++) { ink += z[(yy + a) * N + xx + b]; z[(yy + a) * N + xx + b] = 0; }
        if (ink < 0.5) continue;
        var drop = Math.max(0, p0 - forward(z, m).p[cls]);
        for (a = 0; a < P; a++) for (b = 0; b < P; b++) { acc[(yy + a) * N + xx + b] += drop; cnt[(yy + a) * N + xx + b]++; }
      }
      var mx = 0; for (var i = 0; i < 784; i++) { acc[i] = cnt[i] ? acc[i] / cnt[i] : 0; if (acc[i] > mx) mx = acc[i]; }
      if (mx > 0) for (i = 0; i < 784; i++) acc[i] /= mx;
      return acc;
    }
    var maps1 = [], maps2 = [];
    function paintMap(cv, src, size, ch, k) {
      var x = cv.getContext("2d"), im = x.createImageData(size, size), mx = 1e-6, i;
      for (i = 0; i < size * size; i++) if (src[i * ch + k] > mx) mx = src[i * ch + k];
      for (i = 0; i < size * size; i++) { var v = src[i * ch + k] / mx; im.data[i * 4] = 20 + 235 * v; im.data[i * 4 + 1] = 24 + 190 * v; im.data[i * 4 + 2] = 48 + 70 * v; im.data[i * 4 + 3] = 255; }
      x.putImageData(im, 0, 0);
    }
    function update(full) {
      var x = moved(), ink = 0, i; for (i = 0; i < 784; i++) ink += x[i];
      var r = forward(x, M[kind]), t = top(r.p);
      if (full && ink > 4) heat = occlusion(x, M[kind], t, r.p[t]); else if (ink <= 4) heat = null;
      var im = sx.createImageData(N, N);
      for (i = 0; i < 784; i++) {
        var v = x[i], g = showHeat && heat ? heat[i] : 0;
        im.data[i * 4] = Math.min(255, 228 * v * (1 - 0.55 * g) + 255 * g * 0.85); im.data[i * 4 + 1] = Math.min(255, 232 * v * (1 - 0.55 * g) + 190 * g * 0.85); im.data[i * 4 + 2] = Math.min(255, 255 * v * (1 - 0.8 * g) + 40 * g); im.data[i * 4 + 3] = 255;
      }
      sx.putImageData(im, 0, 0);
      for (i = 0; i < 10; i++) { barEls[i].fill.style.width = (ink > 4 ? 100 * r.p[i] : 0) + "%"; barEls[i].val.textContent = ink > 4 ? num(100 * r.p[i], r.p[i] > 0.1 ? 0 : 1) + "%" : ""; barEls[i].row.classList.toggle("top", ink > 4 && i === t); }
      var second = 0; for (i = 0; i < 10; i++) if (i !== t && (second === t || r.p[i] > r.p[second])) second = i;
      verdict.textContent = ink <= 4 ? "Draw a digit, or pick one below." : "It reads this as a " + t + ", with " + num(100 * r.p[t], 0) + "% confidence." + (r.p[t] < 0.8 ? " Its second guess is " + second + " (" + num(100 * r.p[second], 0) + "%)." : "");
      for (i = 0; i < 8; i++) paintMap(maps1[i], r.a1, 26, 8, i);
      for (i = 0; i < 16; i++) paintMap(maps2[i], r.a2, 11, 16, i);
      return { p: r.p, top: t, ink: ink };
    }

    function at(e) { var r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * PAD / r.width, (e.clientY - r.top) * PAD / r.height]; }
    function stroke(a, b) { px.strokeStyle = "#ffffff"; px.lineWidth = 22; px.lineCap = "round"; px.lineJoin = "round"; px.beginPath(); px.moveTo(a[0], a[1]); px.lineTo(b[0], b[1]); px.stroke(); }
    pad.addEventListener("pointerdown", function (e) { e.preventDefault(); drawing = true; last = at(e); stroke(last, [last[0] + 0.1, last[1] + 0.1]); pad.setPointerCapture(e.pointerId); dirty = true; });
    pad.addEventListener("pointermove", function (e) { if (!drawing) return; var p = at(e); stroke(last, p); last = p; dirty = true; });
    function lift() { if (!drawing) return; drawing = false; fromPad(); angle = 0; shift = 0; sync(); update(true); drawSweep(); }
    pad.addEventListener("pointerup", lift); pad.addEventListener("pointercancel", lift);
    (function tick() { if (!pad.isConnected) return; if (dirty && drawing) { dirty = false; fromPad(); update(false); } requestAnimationFrame(tick); })();
    clear.addEventListener("click", function () { wipe(); base.fill(0); heat = null; angle = 0; shift = 0; sync(); update(true); drawSweep(); });
    heatBtn.addEventListener("click", function () { showHeat = !showHeat; heatBtn.textContent = showHeat ? "Hide what mattered" : "Show what mattered"; heatBtn.setAttribute("aria-pressed", String(showHeat)); update(false); });

    /* ---------- 2. inside the network ---------- */
    var s2 = K.fig(root, "Inside the network", "A convolutional network does not look at the whole image at once. Its first layer slides eight small 3 by 3 filters across the picture, and each lights up where it finds its own pattern: an edge at one angle, the end of a stroke. The second layer combines those into sixteen detectors of larger shapes. These maps redraw as you draw.");
    var row1 = h("div", { class: "cv-maps m1" }), row2 = h("div", { class: "cv-maps m2" });
    for (var k1 = 0; k1 < 8; k1++) { var c1 = h("canvas", { width: 26, height: 26, title: "First layer, filter " + (k1 + 1) }); maps1.push(c1); row1.appendChild(c1); }
    for (var k2 = 0; k2 < 16; k2++) { var c2 = h("canvas", { width: 11, height: 11, title: "Second layer, filter " + (k2 + 1) }); maps2.push(c2); row2.appendChild(c2); }
    s2.appendChild(h("div", { class: "viz cv-inside" }, [h("h3", { class: "plot-title", text: "First layer: 8 filters, each map 26 by 26" }), row1, h("h3", { class: "plot-title", text: "Second layer: 16 filters, each map 11 by 11" }), row2]));

    /* ---------- 3. robustness ---------- */
    var s3 = K.fig(root, "Turn it and shift it", "Both networks score the same on clean test images. Now move the digit. The sliders act on whatever is on the pad, and the charts show how confidence and accuracy hold up. The second network saw rotated, shifted and resized copies during training. The first did not.");
    var aSl = UI.slider("cv-angle", "Rotate", -45, 45, 1, 0, function (v) { return (v > 0 ? "+" : "") + v + "\u00b0"; });
    var sSl = UI.slider("cv-shift", "Shift sideways", -6, 6, 1, 0, function (v) { return (v > 0 ? "+" : "") + v + " px"; });
    function sync() { aSl.input.value = angle; aSl.set(angle); sSl.input.value = shift; sSl.set(shift); }
    aSl.input.addEventListener("input", function () { angle = +aSl.input.value; aSl.set(angle); update(true); if (sweepBy !== "rotation") sweepSeg.querySelectorAll("button")[0].click(); else marker(); });
    sSl.input.addEventListener("input", function () { shift = +sSl.input.value; sSl.set(shift); update(true); if (sweepBy !== "shift") sweepSeg.querySelectorAll("button")[1].click(); else marker(); });
    var sweepSeg = K.seg("Chart", [{ id: "rotation", label: "Rotation" }, { id: "shift", label: "Shift" }], sweepBy, function (id) { sweepBy = id; drawSweep(); });
    s3.appendChild(h("div", { class: "controls" }, [aSl.wrap, sSl.wrap, sweepSeg]));
    var g3 = h("div", { class: "plot-grid" }); s3.appendChild(g3);
    function cell(grid, title, hgt) { var t = h("h3", { class: "plot-title", text: title }), c = h("div", { class: "viz" }, [t]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); grid.appendChild(c); b._title = t; return b; }
    var b3a = cell(g3, "Your digit: confidence in the right answer", 320), b3b = cell(g3, "All 10,000 test digits: accuracy", 320);
    var note3 = h("p", { class: "fig-text" }); s3.appendChild(note3);
    var COL = { plain: C.BLUE, augmented: C.GOLD }, LBL = { plain: "Trained on the images as they are", augmented: "Trained with augmentation" };
    function marker() {
      if (!window.Plotly) return;
      var v = sweepBy === "rotation" ? angle : shift, sh = [{ type: "line", x0: v, x1: v, yref: "paper", y0: 0, y1: 1, line: { color: C.ICE, width: 1.5, dash: "dash" } }];
      [b3a, b3b].forEach(function (b) { if (b.classList.contains("js-plotly-plot")) window.Plotly.relayout(b, { shapes: sh }); });
    }
    function drawSweep() {
      var rot = sweepBy === "rotation", xs = rot ? V.angles : V.shifts, unit = rot ? "\u00b0" : " px", v = rot ? angle : shift;
      var ink = 0; for (var i = 0; i < 784; i++) ink += base[i];
      var cls = top(forward(base, M.augmented).p);
      var live = ["plain", "augmented"].map(function (kd) {
        return { x: xs, y: xs.map(function (a) { return ink > 4 ? 100 * forward(rot ? warp(base, a, 0) : warp(base, 0, a), M[kd]).p[cls] : null; }), mode: "lines+markers", name: LBL[kd], line: { color: COL[kd], width: 2.5 }, marker: { size: 5 }, hovertemplate: "%{x}" + unit + ": %{y:.0f}%<extra>" + LBL[kd] + "</extra>" };
      });
      var sh = [{ type: "line", x0: v, x1: v, yref: "paper", y0: 0, y1: 1, line: { color: C.ICE, width: 1.5, dash: "dash" } }];
      b3a._title.textContent = ink > 4 ? "Your digit: confidence that it is a " + cls : "Your digit: draw one to see this chart";
      K.plot(b3a, live, { hovermode: "x unified", shapes: sh, xaxis: K.axis({ title: { text: rot ? "Rotation, degrees" : "Shift, pixels" }, zeroline: false }), yaxis: K.axis({ range: [0, 104], ticksuffix: "%" }) });
      K.plot(b3b, ["plain", "augmented"].map(function (kd) {
        return { x: xs, y: V.models[kd][rot ? "rotation" : "shift"].map(function (a) { return 100 * a; }), mode: "lines+markers", name: LBL[kd], line: { color: COL[kd], width: 2.5 }, marker: { size: 5 }, hovertemplate: "%{x}" + unit + ": %{y:.1f}%<extra>" + LBL[kd] + "</extra>" };
      }), { hovermode: "x unified", shapes: sh, xaxis: K.axis({ title: { text: rot ? "Rotation, degrees" : "Shift, pixels" }, zeroline: false }), yaxis: K.axis({ range: [0, 104], ticksuffix: "%" }) });
      var P = V.models.plain, A = V.models.augmented, i30 = V.angles.indexOf(30), i4 = V.shifts.indexOf(4);
      note3.textContent = "On the untouched test set the two networks are level: " + num(100 * P.test_acc, 1) + "% and " + num(100 * A.test_acc, 1) + "%. Turn every test digit by 30 degrees and the first falls to " + num(100 * P.rotation[i30], 0) + "% while the second holds " + num(100 * A.rotation[i30], 0) +
        "%. Shift them 4 pixels sideways and it is " + num(100 * P.shift[i4], 0) + "% against " + num(100 * A.shift[i4], 0) + "%. A clean test score says nothing about this, and a hand-drawn digit is rarely as tidy as the test set.";
    }

    /* ---------- 4. mistakes ---------- */
    var cm = V.models.plain.confusion, off = cm.map(function (r, i) { return r.map(function (v, j) { return i === j ? null : v; }); });
    var s4 = K.fig(root, "Where it goes wrong", "Rows are the digit that was written, columns are what the first network read. The diagonal, where it was right, is left blank so the errors stand out. Click a square to see the actual images behind that number, then click an image to load it into the pad.");
    var g4 = h("div", { class: "plot-grid" }); s4.appendChild(g4);
    var b4 = cell(g4, "Errors on 10,000 test images", 400), galCell = h("div", { class: "viz cv-wrong" }), galTitle = h("h3", { class: "plot-title" }), galBox = h("div", { class: "cv-strip" });
    galCell.appendChild(galTitle); galCell.appendChild(galBox); g4.appendChild(galCell);
    b4._noPin = true;
    function showMistakes(t, p) {
      galBox.textContent = ""; var n = 0;
      V.mistakes.labels.forEach(function (lab, r) {
        if ((t == null || lab === t) && (p == null || V.mistakes.predicted[r] === p)) { n++; galBox.appendChild(thumb(mis, r, "Written as " + lab + ", read as " + V.mistakes.predicted[r] + " with " + num(100 * V.mistakes.confidence[r], 0) + "% confidence")); }
      });
      galTitle.textContent = t == null ? "All " + n + " test images it got wrong" : n + " image" + (n === 1 ? "" : "s") + " of a " + t + " read as " + p;
    }
    var digits = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"], mxo = Math.max.apply(null, [].concat.apply([], off).filter(function (v) { return v != null; }));
    K.plot(b4, [{ type: "heatmap", x: digits, y: digits, z: off, xgap: 2, ygap: 2, zmin: 0, zmax: mxo, colorscale: [[0, "#12183a"], [0.4, "#5b72e0"], [1, "#ffe7ae"]], showscale: false, hoverongaps: false, hovertemplate: "Written %{y}, read as %{x}: %{z} images<extra></extra>" }],
      { hovermode: "closest", xaxis: K.axis({ type: "category", title: { text: "Read as" }, gridcolor: "rgba(0,0,0,0)", side: "top" }), yaxis: K.axis({ type: "category", title: { text: "Written" }, autorange: "reversed", gridcolor: "rgba(0,0,0,0)" }), margin: { t: 50, l: 50, r: 10, b: 10 },
        annotations: [].concat.apply([], off.map(function (r, i) { return r.map(function (v, j) { return v ? { x: j, y: i, text: String(v), showarrow: false, font: { size: 11, color: v > mxo * 0.55 ? "#0a0e1d" : "#e4e8ff" } } : null; }).filter(Boolean); })) });
    b4.on("plotly_click", function (ev) { var pt = ev.points && ev.points[0]; if (pt && pt.z != null && pt.z > 0) showMistakes(+pt.y, +pt.x); });
    var showAll = h("button", { class: "mini-btn ghost", type: "button", text: "Show every mistake" }); showAll.addEventListener("click", function () { showMistakes(null, null); });
    s4.appendChild(h("div", { class: "rag-row" }, [showAll]));
    showMistakes(null, null);
    var pairs = []; off.forEach(function (r, i) { r.forEach(function (v, j) { if (v) pairs.push([v, i, j]); }); }); pairs.sort(function (a, b) { return b[0] - a[0]; });

    /* ---------- 5. training ---------- */
    var s5 = K.fig(root, "Training", "Accuracy on 6,000 held-out training images after each pass through the data. The augmented network learns more slowly, because every pass shows it a freshly distorted copy and it never sees the same image twice.");
    var b5 = K.box(s5, 300);
    K.plot(b5, ["plain", "augmented"].map(function (kd) { var H = V.models[kd].history; return { x: H.map(function (e) { return e.epoch; }), y: H.map(function (e) { return 100 * e.val_acc; }), mode: "lines+markers", name: LBL[kd], line: { color: COL[kd], width: 2.5 }, marker: { size: 6 }, hovertemplate: "Pass %{x}: %{y:.2f}%<extra>" + LBL[kd] + "</extra>" }; }),
      { xaxis: K.axis({ title: { text: "Passes through the training data" }, dtick: 1 }), yaxis: K.axis({ ticksuffix: "%", title: { text: "Validation accuracy" } }) });

    K.findings(root, "What this shows", [
      "A network with " + num(V.models.plain.params) + " weights, small enough to ship inside a web page, reads " + num(100 * V.models.plain.test_acc, 1) + "% of 10,000 unseen test digits correctly. It made " + V.models.plain.errors + " mistakes.",
      "Its most common confusions are a " + pairs[0][1] + " read as " + pairs[0][2] + " (" + pairs[0][0] + " times) and a " + pairs[1][1] + " read as " + pairs[1][2] + " (" + pairs[1][0] + "). Look at the images: several would fool a person.",
      "The test score hides fragility. Augmentation costs nothing in clean accuracy and is worth " + num(100 * (V.models.augmented.rotation[V.angles.indexOf(30)] - V.models.plain.rotation[V.angles.indexOf(30)]), 0) + " points at a 30 degree turn. For any model that will meet messier inputs than its test set, that is the number to ask for.",
      "The occlusion map is the simplest form of explanation: cover part of the input and see whether the answer changes. It needs no access to the model's internals, so it works on any model.",
      "The arithmetic on this page was checked against Keras on load: the largest difference in any probability was " + (worst < 1e-4 ? "under 0.0001" : num(worst, 4)) + ".",
      "Data: MNIST, " + num(V.n_train) + " training, " + num(V.n_val) + " validation and " + num(V.n_test) + " test images. Code: lab/vision.py and js/vision.js."
    ]);

    // start with a real test digit on the pad
    wipe(); for (var q = 0; q < 784; q++) base[q] = gal[(7 * 12) * 784 + q] / 255;
    toPad(); update(true); drawSweep();
    K.enhance(root);
  }

  window.Vision = {
    build: function (root) {
      var status = h("p", { class: "muted lab-status", text: "Loading the network." });
      root.appendChild(status);
      K.loadScript("data/vision-data.js").then(function () { if (!root.isConnected) return; root.removeChild(status); build(root); })
        .catch(function () { status.textContent = "The network could not load. Reload the page to try again."; });
    },
    forward: forward, load: load
  };
})();
