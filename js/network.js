/*
  Gold node network drawn on the background canvas.

  - Nodes drift slowly and link to their neighbours.
  - The cursor acts as a node: nearby nodes lean towards it and link to it.
  - A click or tap sends a ring outwards that lights up every node it passes.
  - Small signals hop from node to node along the links.
  - Nodes sit at different depths, so they shift at different speeds as the
    page scrolls and the cursor moves.
  - If music is playing, the bass makes the network breathe.
*/
(function () {
  "use strict";

  var GOLD = "217,178,95";
  var HOT = "255,231,174";
  var MARGIN = 70;

  function Network(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.nodes = [];
    this.ripples = [];
    this.signals = [];
    this.pointer = { x: 0, y: 0, on: false };
    this.par = { x: 0, y: 0, scroll: 0 };
    this.energy = 0;
    this.reduced = false;
    this.last = 0;
    this.nextSignal = 1.2;
    this.t = 0;
    this.resize();
  }

  Network.prototype.resize = function () {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = this.canvas.clientWidth || window.innerWidth;
    var h = this.canvas.clientHeight || window.innerHeight;
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.linkDist = Math.max(120, Math.min(190, w * 0.14));
    var want = Math.round(Math.max(28, Math.min(104, (w * h) / 15500)));
    while (this.nodes.length < want) this.nodes.push(this.spawn());
    if (this.nodes.length > want) this.nodes.length = want;
    this.draw();
  };

  Network.prototype.spawn = function () {
    var z = 0.35 + Math.random() * 0.65;
    var a = Math.random() * Math.PI * 2;
    var s = (4 + Math.random() * 9) * z;
    return {
      x: Math.random() * (this.w + 2 * MARGIN) - MARGIN,
      y: Math.random() * (this.h + 2 * MARGIN) - MARGIN,
      z: z,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      bx: Math.cos(a) * s, by: Math.sin(a) * s,
      e: 0, ph: Math.random() * 6.283,
      sx: 0, sy: 0, nb: []
    };
  };

  Network.prototype.setPointer = function (x, y, on) {
    this.pointer.x = x; this.pointer.y = y; this.pointer.on = on;
    if (this.reduced) this.draw();
  };
  Network.prototype.setParallax = function (px, py, scroll) {
    this.par.x = px; this.par.y = py; this.par.scroll = scroll;
  };
  Network.prototype.setEnergy = function (e) { this.energy = e; };
  Network.prototype.setReduced = function (r) { this.reduced = r; this.draw(); };

  Network.prototype.pulse = function (x, y, strength) {
    this.ripples.push({ x: x, y: y, t: 0, s: strength == null ? 1 : strength });
    if (this.ripples.length > 6) this.ripples.shift();
    if (this.reduced) {
      // no animation: light the nearby nodes once and redraw
      for (var i = 0; i < this.nodes.length; i++) {
        var n = this.nodes[i], d = Math.hypot(n.sx - x, n.sy - y);
        n.e = d < 260 ? 1 - d / 260 : 0;
      }
      this.ripples.length = 0;
      this.draw();
    }
  };

  function wrap(v, size) {
    var span = size + 2 * MARGIN;
    return ((((v + MARGIN) % span) + span) % span) - MARGIN;
  }

  Network.prototype.place = function () {
    var p = this.par;
    for (var i = 0; i < this.nodes.length; i++) {
      var n = this.nodes[i];
      n.sx = wrap(n.x - p.x * 46 * n.z, this.w);
      n.sy = wrap(n.y - p.y * 30 * n.z - p.scroll * 0.16 * n.z, this.h);
    }
  };

  Network.prototype.step = function (dt) {
    var nodes = this.nodes, ptr = this.pointer, i, n;
    this.t += dt;
    for (i = 0; i < nodes.length; i++) {
      n = nodes[i];
      if (ptr.on) {
        var dx = ptr.x - n.sx, dy = ptr.y - n.sy, d = Math.hypot(dx, dy);
        if (d < 210 && d > 0.5) {
          // lean towards a ring around the cursor instead of collapsing onto it
          var f = ((d - 78) / 210) * 90 * n.z;
          n.vx += (dx / d) * f * dt;
          n.vy += (dy / d) * f * dt;
        }
      }
      // ease back to the node's own drift
      n.vx += (n.bx - n.vx) * Math.min(1, dt * 0.9);
      n.vy += (n.by - n.vy) * Math.min(1, dt * 0.9);
      n.x = wrap(n.x + n.vx * dt, this.w);
      n.y = wrap(n.y + n.vy * dt, this.h);
      n.e *= Math.exp(-dt * 1.9);
    }
    for (i = this.ripples.length - 1; i >= 0; i--) {
      var r = this.ripples[i];
      r.t += dt;
      var rad = r.t * 520, life = 1 - r.t / 1.7;
      if (life <= 0) { this.ripples.splice(i, 1); continue; }
      for (var j = 0; j < nodes.length; j++) {
        n = nodes[j];
        var ddx = n.sx - r.x, ddy = n.sy - r.y, dd = Math.hypot(ddx, ddy);
        if (Math.abs(dd - rad) < 30) {
          n.e = Math.max(n.e, life * r.s);
          if (dd > 1) { n.vx += (ddx / dd) * 26 * life * r.s * dt * 8; n.vy += (ddy / dd) * 26 * life * r.s * dt * 8; }
        }
      }
    }
    // signals hop along links
    this.nextSignal -= dt;
    if (this.nextSignal <= 0 && this.signals.length < 5) {
      this.nextSignal = 0.7 + Math.random() * 1.3;
      var tries = 8;
      while (tries--) {
        var a = Math.floor(Math.random() * nodes.length);
        if (nodes[a].nb.length) {
          this.signals.push({ a: a, b: nodes[a].nb[Math.floor(Math.random() * nodes[a].nb.length)], p: 0, hops: 2 + Math.floor(Math.random() * 4) });
          break;
        }
      }
    }
    for (i = this.signals.length - 1; i >= 0; i--) {
      var s = this.signals[i];
      var na = nodes[s.a], nbn = nodes[s.b];
      if (!na || !nbn) { this.signals.splice(i, 1); continue; }
      var len = Math.hypot(na.sx - nbn.sx, na.sy - nbn.sy);
      if (len > this.linkDist * 1.5) { this.signals.splice(i, 1); continue; }
      s.p += (dt * 190) / Math.max(len, 20);
      if (s.p >= 1) {
        nbn.e = Math.max(nbn.e, 0.7);
        if (--s.hops > 0 && nbn.nb.length) {
          var prev = s.a; s.a = s.b; s.p = 0;
          var pick = nbn.nb[Math.floor(Math.random() * nbn.nb.length)];
          if (pick === prev && nbn.nb.length > 1) pick = nbn.nb[(nbn.nb.indexOf(pick) + 1) % nbn.nb.length];
          s.b = pick;
        } else this.signals.splice(i, 1);
      }
    }
  };

  Network.prototype.draw = function () {
    var ctx = this.ctx, nodes = this.nodes, i, j, n, m;
    var D = this.linkDist, D2 = D * D, en = this.energy;
    this.place();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.lineCap = "round";

    for (i = 0; i < nodes.length; i++) nodes[i].nb.length = 0;

    // links
    for (i = 0; i < nodes.length; i++) {
      n = nodes[i];
      for (j = i + 1; j < nodes.length; j++) {
        m = nodes[j];
        var dx = n.sx - m.sx, dy = n.sy - m.sy, d2 = dx * dx + dy * dy;
        if (d2 > D2) continue;
        var k = 1 - Math.sqrt(d2) / D;
        n.nb.push(j); m.nb.push(i);
        var hot = Math.max(n.e, m.e);
        var a = k * (0.3 * Math.min(n.z, m.z) + 0.07 + hot * 0.5 + en * 0.14);
        ctx.strokeStyle = "rgba(" + (hot > 0.35 ? HOT : GOLD) + "," + a.toFixed(3) + ")";
        ctx.lineWidth = 0.7 + hot * 0.7;
        ctx.beginPath(); ctx.moveTo(n.sx, n.sy); ctx.lineTo(m.sx, m.sy); ctx.stroke();
      }
    }

    // cursor links
    var p = this.pointer;
    if (p.on) {
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i];
        var pd = Math.hypot(n.sx - p.x, n.sy - p.y);
        if (pd < 200) {
          var pk = 1 - pd / 200;
          ctx.strokeStyle = "rgba(" + HOT + "," + (pk * 0.5).toFixed(3) + ")";
          ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(n.sx, n.sy); ctx.stroke();
          n.e = Math.max(n.e, pk * 0.55);
        }
      }
      ctx.fillStyle = "rgba(" + HOT + ",0.9)";
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, 6.283); ctx.fill();
    }

    // nodes
    for (i = 0; i < nodes.length; i++) {
      n = nodes[i];
      var tw = this.reduced ? 0 : Math.sin(this.t * 0.9 + n.ph) * 0.12;
      var r = (0.9 + 1.7 * n.z) * (1 + n.e * 0.9 + en * 0.5 * n.z);
      var al = Math.min(1, 0.26 + 0.42 * n.z + tw + n.e * 0.5 + en * 0.2);
      if (n.e > 0.08 || en > 0.25) {
        var gr = r * (3.5 + n.e * 3);
        var g = ctx.createRadialGradient(n.sx, n.sy, 0, n.sx, n.sy, gr);
        g.addColorStop(0, "rgba(" + GOLD + "," + (0.3 * Math.max(n.e, en * 0.5)).toFixed(3) + ")");
        g.addColorStop(1, "rgba(" + GOLD + ",0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(n.sx, n.sy, gr, 0, 6.283); ctx.fill();
      }
      ctx.fillStyle = "rgba(" + (n.e > 0.4 ? HOT : GOLD) + "," + al.toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(n.sx, n.sy, r, 0, 6.283); ctx.fill();
    }

    // signals
    for (i = 0; i < this.signals.length; i++) {
      var s = this.signals[i], na = nodes[s.a], nb = nodes[s.b];
      if (!na || !nb) continue;
      var x = na.sx + (nb.sx - na.sx) * s.p, y = na.sy + (nb.sy - na.sy) * s.p;
      ctx.fillStyle = "rgba(" + HOT + ",0.95)";
      ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 6.283); ctx.fill();
      ctx.fillStyle = "rgba(" + GOLD + ",0.22)";
      ctx.beginPath(); ctx.arc(x, y, 5, 0, 6.283); ctx.fill();
    }

    // ripple rings
    for (i = 0; i < this.ripples.length; i++) {
      var rp = this.ripples[i], life = 1 - rp.t / 1.7;
      ctx.strokeStyle = "rgba(" + GOLD + "," + (0.28 * life * rp.s).toFixed(3) + ")";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.t * 520, 0, 6.283); ctx.stroke();
    }
  };

  /* Called once per animation frame by app.js */
  Network.prototype.frame = function (now) {
    var dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016;
    this.last = now;
    if (this.reduced) return;
    this.step(dt);
    this.draw();
  };

  window.Network = Network;
})();
