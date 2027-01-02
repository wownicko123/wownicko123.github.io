/*
  Background and sound for the paper pages.

  The main site draws every view inside one page, and its shell (js/app.js) also
  runs the background. Paper pages are separate files, so this is the same video,
  network, wall and music without the views. It shares the visitor's sound choice
  with the rest of the site.
*/
(function () {
  "use strict";
  var root = document.documentElement, video = document.getElementById("bgVideo");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var net = new window.Network(document.getElementById("net")), wall = new window.Wall(document.getElementById("wall"));
  var par = { tx: 0, ty: 0, x: 0, y: 0, scroll: window.scrollY || 0, ss: 0, dim: -1 };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") return;
    par.tx = e.clientX / window.innerWidth - 0.5; par.ty = e.clientY / window.innerHeight - 0.5;
    net.setPointer(e.clientX, e.clientY, true);
  }, { passive: true });
  document.addEventListener("pointerleave", function () { net.setPointer(0, 0, false); });
  window.addEventListener("blur", function () { net.setPointer(0, 0, false); });
  window.addEventListener("pointerdown", function (e) { net.pulse(e.clientX, e.clientY, 1); }, { passive: true });
  window.addEventListener("scroll", function () { par.scroll = window.scrollY || 0; }, { passive: true });
  window.addEventListener("resize", function () { net.resize(); wall.resize(); });

  function frame(now) {
    var still = reduce.matches;
    par.x += ((still ? 0 : par.tx) - par.x) * 0.06;
    par.y += ((still ? 0 : par.ty) - par.y) * 0.06;
    par.ss += (par.scroll - par.ss) * (still ? 1 : 0.14);
    var maxX = window.innerWidth * 0.062, maxY = window.innerHeight * 0.08;
    var vx = clamp(-par.x * 0.9 * maxX, -maxX, maxX), vy = clamp((-par.y * 0.5 + 0.45 - Math.min(par.ss / 2200, 1) * 0.95) * maxY, -maxY, maxY);
    video.style.transform = "translate3d(" + vx.toFixed(2) + "px," + vy.toFixed(2) + "px,0)";
    var dim = clamp(0.62 + Math.min(par.ss / 700, 1) * 0.2, 0, 0.82);
    if (Math.abs(dim - par.dim) > 0.004) { par.dim = dim; root.style.setProperty("--dim", dim.toFixed(3)); }
    wall.setParallax(par.x, par.y, par.ss); wall.setAlpha(0.5); wall.frame(now);
    net.setParallax(par.x, par.y, par.ss); net.setEnergy(sound.level(now)); net.frame(now);
    window.requestAnimationFrame(frame);
  }
  function applyMotion() {
    net.setReduced(reduce.matches); wall.setReduced(reduce.matches);
    if (reduce.matches || document.hidden || (navigator.connection && navigator.connection.saveData)) { try { video.pause(); } catch (e) {} }
    else { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
  }
  if (reduce.addEventListener) reduce.addEventListener("change", applyMotion);
  document.addEventListener("visibilitychange", applyMotion);

  /* ---------- sound: same tracks, button and remembered choice as the main page ---------- */
  var sound = (function () {
    var btn = document.getElementById("soundBtn"), label = document.getElementById("soundLabel");
    var KEY = "ng-sound", LIVE = "ng-sound-playing", ME = Math.random().toString(36).slice(2);
    var queue = ["/assets/music.mp3", "/assets/music-2.mp3", "/assets/music-3.mp3"], FALLBACK = "/assets/ambient.mp3", at = 0, fellBack = false;
    var audio = null, ctx = null, analyser = null, bins = null, on = false, chose = false, level = 0, slow = 0, lastBeat = 0, fade = null;
    var GESTURES = ["pointerup", "touchend", "click", "keydown"];

    function show(pressed, text, title) { btn.setAttribute("aria-pressed", String(pressed)); label.textContent = text; btn.title = title; }
    function wanted() { try { return window.localStorage.getItem(KEY) !== "off"; } catch (e) { return true; } }
    function remember(v) { try { if (v) window.localStorage.removeItem(KEY); else window.localStorage.setItem(KEY, "off"); } catch (e) {} }
    function announce() { try { window.localStorage.setItem(LIVE, ME + ":" + Date.now()); } catch (e) {} }
    function start(refused) {
      var p = audio.play();
      if (p && p.catch) p.catch(function (e) { if (e && e.name === "NotAllowedError") { on = false; show(false, "Sound off", "Play background music"); if (refused) refused(); } });
    }
    function load(i) { at = i; audio.src = queue[at]; if (on) start(); }
    function missing() {
      queue.splice(at, 1);
      if (!queue.length) { if (fellBack) { on = false; show(false, "No music file", "No music file was found"); return; } fellBack = true; queue = [FALLBACK]; }
      load(at % queue.length);
    }
    function ensure() {
      if (audio) return;
      audio = new Audio(queue[at]);
      audio.addEventListener("error", missing);
      audio.addEventListener("ended", function () { if (queue.length === 1) { audio.currentTime = 0; start(); } else load((at + 1) % queue.length); });
    }
    function fadeTo(target, done) {
      clearInterval(fade);
      fade = setInterval(function () {
        var v = audio.volume + (target > audio.volume ? 0.05 : -0.05);
        if ((target > audio.volume && v >= target) || (target <= audio.volume && v <= target)) { audio.volume = target; clearInterval(fade); if (done) done(); }
        else audio.volume = clamp(v, 0, 1);
      }, 40);
    }
    function wire() {
      if (ctx || !/^https?:$/.test(window.location.protocol)) return;
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        analyser = ctx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = 0.75;
        ctx.createMediaElementSource(audio).connect(analyser); analyser.connect(ctx.destination);
        bins = new Uint8Array(analyser.frequencyBinCount);
      } catch (e) { analyser = null; }
    }
    function turnOff(title) { on = false; show(false, "Sound off", title || "Play background music"); fadeTo(0, function () { audio.pause(); }); }
    function turnOn(refused) {
      ensure(); wire(); if (ctx && ctx.state === "suspended") ctx.resume();
      audio.volume = 0; on = true; show(true, "Sound on", "Pause background music"); start(refused); fadeTo(0.7); announce();
    }
    window.addEventListener("storage", function (e) {
      if (!on) return;
      if (e.key === LIVE && e.newValue && e.newValue.indexOf(ME + ":") !== 0) turnOff("Music is playing in another tab. Press to play it here instead");
      if (e.key === KEY && e.newValue === "off") turnOff();
    });
    window.addEventListener("pagehide", function () { if (audio) audio.pause(); });
    window.addEventListener("pageshow", function (e) { if (e.persisted && on) { if (wanted()) { start(); announce(); } else turnOff(); } });
    function arm() { GESTURES.forEach(function (g) { window.addEventListener(g, onGesture, true); }); }
    function disarm() { GESTURES.forEach(function (g) { window.removeEventListener(g, onGesture, true); }); }
    function onGesture(e) {
      if (e.target && btn.contains(e.target)) return;
      disarm(); if (chose) return;
      if (on) { wire(); if (ctx && ctx.state === "suspended") ctx.resume(); return; }
      turnOn(arm);
    }
    btn.addEventListener("click", function () { chose = true; disarm(); if (on) { remember(false); turnOff(); } else { remember(true); turnOn(); } });
    if (wanted()) {
      ensure(); audio.volume = 0;
      var p = audio.play();
      if (p && p.then) p.then(function () {
        if (chose) { if (!on) audio.pause(); return; }
        if (on) return;
        on = true; show(true, "Sound on", "Pause background music"); fadeTo(0.7); announce();
      }).catch(function () {});
      btn.title = "Music starts with your first click, tap or key press"; arm();
    }
    return { level: function (now) {
      if (!on || !analyser) { level *= 0.94; return level; }
      analyser.getByteFrequencyData(bins);
      var bass = 0; for (var i = 1; i < 8; i++) bass += bins[i]; bass /= 7 * 255;
      level += (bass - level) * 0.3; slow += (bass - slow) * 0.03;
      if (bass > slow * 1.22 && bass > 0.42 && now - lastBeat > 420 && !reduce.matches) { lastBeat = now; net.pulse(Math.random() * window.innerWidth, Math.random() * window.innerHeight, 0.55); }
      return level * 0.9;
    } };
  })();

  // The menu scrolls sideways on narrow screens: bring the current item into view.
  var nav = document.querySelector(".nav"), here = nav && nav.querySelector("[aria-current]");
  if (here) nav.scrollLeft += here.getBoundingClientRect().right - nav.getBoundingClientRect().right + 40;

  applyMotion();
  window.requestAnimationFrame(frame);
})();
