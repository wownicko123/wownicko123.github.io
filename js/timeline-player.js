/* Shared, visible autoplay of existing dates and recorded forecast origins.
 * No model fitting or network requests happen in this module. */
(function () {
  "use strict";
  var players = [], active = null, uid = 0;
  function el(tag, attrs, kids) { var e = document.createElement(tag); Object.keys(attrs || {}).forEach(function (k) { if (k === "text") e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }); (kids || []).forEach(function (c) { e.appendChild(c); }); return e; }
  // Autoplay belongs to each demonstration. Inspecting one never disables the next.
  var autoRecords = [], autoCurrent = null, autoWatch = null, autoFrame = null;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  // v2 stored a global off switch after ordinary controls were edited. Retire it.
  try { window.sessionStorage.removeItem("nick-gardner-auto-replay"); } catch (e) {}
  function clearRepeat(record) { clearTimeout(record.repeatTimer); record.repeatTimer = null; }
  function pauseRecord(record) { clearRepeat(record); record.options.pause(); }
  function syncAuto(record) {
    record.checkbox.checked = record.state.enabled;
    record.label.title = record.state.enabled ? "Automatically replays this demonstration while it is visible. Pause affects only this demonstration." : "Enable automatic replay for this demonstration. Other demonstrations are unaffected.";
  }
  function measure(record) {
    var width = window.innerWidth || document.documentElement.clientWidth, height = window.innerHeight || document.documentElement.clientHeight;
    var top = Math.min(96, height * .12), available = Math.max(1, height - top), best = null;
    // A replay can drive a board and several charts. Follow whichever associated
    // surface the reader can actually see, not only the first board on the page.
    record.elements.forEach(function (element) {
      var rect = element.getBoundingClientRect();
      var visibleH = Math.max(0, Math.min(rect.bottom, height) - Math.max(rect.top, top));
      var visibleW = Math.max(0, Math.min(rect.right, width) - Math.max(rect.left, 0));
      if (!element.isConnected || rect.width <= 0 || rect.height <= 0 || !visibleW || visibleH < Math.min(60, rect.height * .15)) return;
      var ratio = visibleH / Math.max(1, Math.min(rect.height, available));
      var centre = (rect.top + rect.bottom) / 2, distance = Math.min(1, Math.abs(centre - (top + available / 2)) / available);
      var score = ratio * .65 + (1 - distance) * .35;
      if (!best || score > best.score) best = {ratio:ratio,score:score};
    });
    var controlsRect = record.options.controls.getBoundingClientRect(), controlsVisible = controlsRect.width > 0 && controlsRect.height > 0 && controlsRect.bottom > top && controlsRect.top < height;
    if (!best && !controlsVisible) record.explicitRun = false;
    record.visible = !!best || record.explicitRun && controlsVisible;
    record.ratio = best ? best.ratio : 0;
    record.score = best ? best.score : 0;
  }
  function unobserveAuto(record) { if (autoObserver) record.elements.forEach(function(element){autoObserver.unobserve(element);}); }
  function scheduleRepeat(record) {
    if (!record.state.enabled || !record.visible || document.hidden || record.disposed || autoCurrent !== record) return;
    clearRepeat(record);
    record.repeatTimer = setTimeout(function () {
      record.repeatTimer = null;
      if (record.state.enabled && record.visible && !document.hidden && record.element.isConnected && !record.disposed && autoCurrent === record) { record.options.start(); watchAuto(); }
    }, Number.isFinite(record.options.repeatDelay) ? record.options.repeatDelay : 8000);
  }
  function watchAuto() {
    clearTimeout(autoWatch); autoWatch = null;
    if (document.hidden || !autoCurrent || !autoCurrent.visible || !autoCurrent.state.enabled) return;
    autoWatch = setTimeout(function () {
      autoWatch = null;
      if (autoCurrent && !autoCurrent.options.isPlaying() && !autoCurrent.repeatTimer) scheduleRepeat(autoCurrent);
      chooseAuto();
    }, 750);
  }
  function requestChoice() {
    if (autoFrame !== null) return;
    autoFrame = window.requestAnimationFrame(function () { autoFrame = null; chooseAuto(); });
  }
  function setAuto(record, enabled, reason) {
    record.state.enabled = !!enabled;
    if (reason !== "motion") record.state.userPaused = !enabled;
    record.manualUntil = 0;record.explicitRun = !!enabled && reason === "control";
    syncAuto(record);
    if (!enabled) { pauseRecord(record); if (autoCurrent === record) autoCurrent = null; }
    else { record.manualUntil = Date.now() + 2000; autoCurrent = record; }
    requestChoice();
  }
  function chooseAuto() {
    clearTimeout(autoWatch); autoWatch = null;
    autoRecords = autoRecords.filter(function (record) {
      if (!record.element.isConnected || record.disposed) { pauseRecord(record); unobserveAuto(record); record.label.remove(); return false; }
      measure(record); return true;
    });
    autoRecords.forEach(function (record) { if (document.hidden || !record.visible || !record.state.enabled) { if (record.options.isPlaying() || record.repeatTimer) pauseRecord(record); } });
    if (document.hidden) { autoCurrent = null; return; }
    var candidates = autoRecords.filter(function (record) { return record.visible && record.state.enabled; }).sort(function (a, b) { return b.score - a.score; });
    var candidate = candidates[0], currentValid = autoCurrent && candidates.indexOf(autoCurrent) >= 0;
    // Keep similar neighbours stable, but let a chart in the reader's focus replace
    // a guide that is now only a sliver at the top of the viewport.
    if (currentValid && (autoCurrent.explicitRun || autoCurrent.manualUntil > Date.now() || !candidate || autoCurrent.score >= candidate.score - .06)) candidate = autoCurrent;
    if (!candidate) { autoCurrent = null; return; }
    autoRecords.forEach(function (record) { if (record !== candidate && (record.options.isPlaying() || record.repeatTimer)) pauseRecord(record); });
    autoCurrent = candidate;
    if (!candidate.options.isPlaying() && !candidate.repeatTimer) candidate.options.start();
    watchAuto();
  }
  var autoObserver = window.IntersectionObserver ? new IntersectionObserver(requestChoice, { threshold: [0, .15, .35, .65, 1] }) : null;
  function bindAuto(options) {
    options.start = options.start || options.play;
    options.controls = options.controls || options.element.parentNode;
    var checkbox = el("input", { type: "checkbox", "aria-label": options.label || "Auto replay" }), label = el("label", { class: "tp-auto" }, [checkbox, el("span", { text: "Auto replay" })]);
    var states = options.element._timelineAutoStates || (options.element._timelineAutoStates = {}), stateKey = options.stateKey || options.label || "default";
    var state = states[stateKey];
    if (!state) state = states[stateKey] = { enabled: options.autoplay === false ? false : !reduced.matches, userPaused: false };
    var elements = [options.element].concat(options.visibilityElements || []).filter(function(element,i,list){return element && typeof element.getBoundingClientRect === "function" && list.indexOf(element) === i;});
    var record = { options: options, element: options.element, elements: elements, state: state, checkbox: checkbox, label: label, visible: false, ratio: 0, score: 0, manualUntil: 0, explicitRun: false, repeatTimer: null, disposed: false };
    options.controls.appendChild(label); autoRecords.push(record); syncAuto(record); measure(record);
    checkbox.addEventListener("change", function () { setAuto(record, checkbox.checked, "control"); });
    if (autoObserver) record.elements.forEach(function(element){autoObserver.observe(element);});
    requestChoice();
    var handle = {
      userPause: function () { setAuto(record, false, "pause"); },
      userPlay: function () {
        record.state.enabled = true; record.state.userPaused = false; record.explicitRun = true; record.manualUntil = Date.now() + 2000; clearRepeat(record); syncAuto(record); measure(record);
        autoRecords.forEach(function (other) { if (other !== record) pauseRecord(other); }); autoCurrent = record; watchAuto();
      },
      completed: function () { scheduleRepeat(record); },
      canRun: function () { measure(record); return record.visible && !document.hidden && record.element.isConnected; },
      isAutoEnabled: function () { return record.state.enabled; },
      dispose: function () { if (record.disposed) return; record.disposed = true; pauseRecord(record); unobserveAuto(record); var at = autoRecords.indexOf(record); if (at >= 0) autoRecords.splice(at, 1); if (autoCurrent === record) { autoCurrent = null; clearTimeout(autoWatch); autoWatch = null; } label.remove(); requestChoice(); }
    };
    handle.manualPause = handle.interaction = handle.userPause; handle.destroy = handle.dispose; return handle;
  }
  reduced.addEventListener("change", function () {
    autoRecords.forEach(function (record) { if (reduced.matches) setAuto(record, false, "motion"); else if (!record.state.userPaused) setAuto(record, true, "motion"); });
  });
  document.addEventListener("visibilitychange", function () { if (document.hidden) { if(autoFrame!==null){window.cancelAnimationFrame(autoFrame);autoFrame=null;} chooseAuto(); } else requestChoice(); });
  window.addEventListener("scroll", requestChoice, { passive: true });
  window.addEventListener("resize", requestChoice, { passive: true });
  function clone(value) { if (Array.isArray(value)) return value.map(clone); if (value && typeof value === "object" && !(value instanceof Date)) { var out = {}; Object.keys(value).forEach(function (k) { out[k] = clone(value[k]); }); return out; } return value; }
  function dateString(x) { return typeof x === "string" && /^\d{4}-\d{2}(?:-\d{2})?/.test(x) && Number.isFinite(Date.parse(x)); }
  function formattedDate(x) { return dateString(x) || /\b(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4}\b/i.test(String(x)); }
  function isTimeline(label, format, value) { if (/forecast (?:origin|made in|from|date)/i.test(label)) return true; try { return formattedDate(format(value)); } catch (e) { return false; } }
  function scopeOf(node) { return node.closest(".fig") || node.closest("section") || node.parentNode; }
  function hasExisting(scope) { return !!scope && Array.prototype.some.call(scope.querySelectorAll("button"), function (b) { return !b.closest(".tp-player,.sp-player,.guided-tour,.on-tour") && /^(?:Play(?:\b|$)|Pause(?:\b|$)|Replay(?:\b|$))/.test(b.textContent.trim()); }); }
  function stopOthers(player) { if (active && active !== player) active.pause(); active = player; }
  function makePlayer(host, opts) {
    var index = opts.start || 0, playing = false, speed = 1, timer = null, disposed = false, generation = 0, auto = null;
    // a full pass takes about 25 seconds at 1x, however many dates there are; labs that run a model for each date keep one date a second
    var paced = !opts.slow && opts.count > 60, hop = paced ? Math.max(1, Math.ceil(opts.count / 250)) : 1, pace = paced ? Math.max(100, 25000 * hop / opts.count) : 1000;
    var root = el("div", { class: "tp-player", "data-player-kind": opts.kind, role: "group", "aria-label": opts.label + " playback" }), id = "timeline-time-" + (++uid);
    var play = el("button", { type: "button", class: "tp-play", text: "Play", "aria-pressed": "false" }), restart = el("button", { type: "button", text: "Restart" }), step = el("button", { type: "button", text: "Step forward" }), newest = el("button", { type: "button", text: "Latest" });
    var stamp = el("span", { class: "tp-date" }), range = opts.range || el("input", { type: "range", id: id, min: 0, max: opts.count - 1, step: 1, value: index, "aria-label": opts.label + " date" });
    var speedSelect = el("select", { "aria-label": opts.label + " playback speed" });
    [[.5, "0.5×"], [1, "1×"], [2, "2×"], [4, "4×"]].forEach(function (x) { var o = el("option", { value: x[0], text: x[1] }); o.selected = x[0] === speed; speedSelect.appendChild(o); });
    root.appendChild(el("div", { class: "tp-buttons" }, [play, restart, step, newest]));
    if (!opts.range) root.appendChild(el("label", { class: "tp-scrub", for: id }, [stamp, range])); else root.appendChild(stamp);
    root.appendChild(el("label", { class: "tp-speed" }, [el("span", { text: "Speed" }), speedSelect]));
    var note = el("p", { class: "tp-note", text: opts.note }), readout = el("p", { class: "tp-values" }), status = el("span", { class: "tp-status", role: "status", "aria-live": "polite" });
    root.appendChild(note); root.appendChild(readout); root.appendChild(status); host.appendChild(root);
    function update() {
      root.dataset.playing = String(playing); root.dataset.position = String(index); root.dataset.count = String(opts.count);
      play.textContent = playing ? "Pause" : index === opts.count - 1 ? "Replay" : "Play"; play.setAttribute("aria-pressed", String(playing)); step.disabled = index === opts.count - 1;
      stamp.textContent = opts.format(index) + " · " + (index + 1) + " / " + opts.count;
      range.value = opts.range ? opts.rangeValue(index) : index; range.setAttribute("aria-valuetext", stamp.textContent);
      var message = playing ? "Playing the recorded timeline." : index === opts.count - 1 ? "At the end of the timeline." : "Paused at " + opts.format(index) + ".";
      if (status.textContent !== message) status.textContent = message;
      if (opts.values) readout.textContent = opts.values(index);
    }
    function pause() { playing = false; generation++; clearTimeout(timer); timer = null; update(); if (active === api) active = null; }
    function schedule() { clearTimeout(timer); var mine = generation; timer = setTimeout(function () { timer = null; if (disposed || !root.isConnected || document.hidden || (auto && !auto.canRun()) || mine !== generation) { pause(); return; } advance(Math.min(opts.count - 1, index + hop), true); }, pace / speed); }
    function advance(value, automatic) {
      index = Math.max(0, Math.min(opts.count - 1, value)); var mine = generation; update();
      Promise.resolve(opts.apply(index)).then(function () { if (disposed || mine !== generation) return; if (index === opts.count - 1) { pause(); if (auto) auto.completed(); } else if (automatic && playing) schedule(); }).catch(function () { pause(); status.textContent = "Playback paused. Choose a date to try again."; });
    }
    function start(manual) { if (disposed) return; if (auto && manual) auto.userPlay(); stopOthers(api); playing = true; generation++; if (index === opts.count - 1) advance(0, true); else { update(); schedule(); } }
    function userPause() { if (auto) auto.userPause(); pause(); }
    play.addEventListener("click", function () { if (playing) userPause(); else start(true); });
    restart.addEventListener("click", function () { userPause(); advance(0, false); });
    step.addEventListener("click", function () { userPause(); advance(index + 1, false); });
    newest.addEventListener("click", function () { userPause(); advance(opts.count - 1, false); });
    if (!opts.range) range.addEventListener("input", function () { var next = Number(range.value); userPause(); advance(next, false); });
    speedSelect.addEventListener("change", function () { speed = Number(speedSelect.value); if (playing) { generation++; schedule(); } });
    var api = { root: root, pause: pause, userPause: userPause, set: function (value, external) { if (external) userPause(); index = Math.max(0, Math.min(opts.count - 1, value)); update(); }, dispose: function () { if (disposed) return; disposed = true; if (auto) auto.dispose(); pause(); root.remove(); var at = players.indexOf(api); if (at >= 0) players.splice(at, 1); }, isPlaying: function () { return playing; } };
    players.push(api); update();
    auto = bindAuto({ element: opts.observeElement || host, controls: root, label: opts.label + " auto replay", start: function () { start(false); }, pause: pause, isPlaying: function () { return playing; } });
    return api;
  }
  function bindRange(input, options) {
    options = options || {}; if (!input || !input.isConnected || input.dataset.timelineOwned === "true" || input._timelinePlayer) return input && input._timelinePlayer;
    var scope = scopeOf(input); if (hasExisting(scope)) return null;
    var low = Number(input.min), stride = Number(input.step) || 1, count = Math.floor((Number(input.max) - low) / stride) + 1;
    if (count < 2) return null;
    var writing = false, host = options.container || input.parentNode, format = options.format || String;
    input.dataset.timelineRange = "true";
    var player = makePlayer(host, { kind: "origin", observeElement: options.observeElement || (scope && scope.querySelector(".plot")) || host, label: options.label || "Forecast origin", slow: options.runsInference, range: input, rangeValue: function (i) { return low + i * stride; }, count: count, start: Math.round((Number(input.value) - low) / stride), format: function (i) { return format(low + i * stride); }, note: options.note || (options.runsInference ? "Advances the forecast date. This lab runs its already-trained browser LSTM for each date; it does not retrain the weights." : /forecast/i.test(options.label || "") ? "Moves through previously computed forecast origins. No model is trained or rerun." : "Advances the existing date selection through recorded results. It does not retrain a model."), apply: function (i) { writing = true; input.value = low + i * stride; input.dispatchEvent(new Event("input", { bubbles: true })); writing = false; var pending = scope ? Array.prototype.map.call(scope.querySelectorAll(".plot"), function (box) { return box._timelineRender || Promise.resolve(); }) : []; return Promise.all(pending); } });
    var changed = function () { if (!writing) player.set(Math.round((Number(input.value) - low) / stride), true); }; input.addEventListener("input", changed); input.addEventListener("change", changed);
    var scopeChanged = function (event) { if (!writing && event.target !== input && !player.root.contains(event.target) && player.isPlaying()) player.userPause(); };
    if (scope) ["input", "change", "click"].forEach(function (name) { scope.addEventListener(name, scopeChanged, true); });
    var oldDispose = player.dispose; player.dispose = function () { if (scope) ["input", "change", "click"].forEach(function (name) { scope.removeEventListener(name, scopeChanged, true); }); input.removeEventListener("input", changed); input.removeEventListener("change", changed); input._timelinePlayer = null; oldDispose(); }; input._timelinePlayer = player;
    return player;
  }
  // Every render for a Plotly element shares this queue, including external redraws.
  function renderPlot(box, traces, layout, config) {
    function draw() { if (box._timelineDisposed || !box.isConnected) return; return window.Plotly.react(box, traces, layout, config); }
    var prior = box._timelineRender, task;
    try { task = prior ? prior.catch(function () {}).then(draw) : Promise.resolve(draw()); } catch (e) { task = Promise.reject(e); }
    box._timelineRender = task; task.then(function () { if (box._timelineRender === task) box._timelineRender = null; }, function () { if (box._timelineRender === task) box._timelineRender = null; }); return task;
  }
  function stopPlot(box) { if (box._timelinePlayer) box._timelinePlayer.pause(); }
  function bindPlot(box, traces, layout, config) {
    if (!box || !box.isConnected) return null;
    var scope = scopeOf(box), dateTraces = traces.filter(function (t) { return t.x && t.x.length && dateString(t.x[0]) && t.y && Array.prototype.some.call(t.y, Number.isFinite) && !t.orientation; });
    if (!dateTraces.length || (scope && scope.querySelector('[data-timeline-range="true"]')) || hasExisting(scope)) { if (box._timelinePlayer) { box._timelinePlayer.dispose(); box._timelinePlayer = null; } return null; }
    if (box._timelinePlayer) box._timelinePlayer.dispose();
    var source = clone(traces), base = clone(layout), dates = [], lookup = Object.create(null), rendering = 0;
    dateTraces.forEach(function (t) { t.x.forEach(function (x) { if (dateString(x) && !lookup[x]) { lookup[x] = true; dates.push(x); } }); }); dates.sort(function (a, b) { return Date.parse(a) - Date.parse(b); }); if (dates.length < 2) return null;
    // Capture complete-series axis ranges once. Cursor movement cannot rescale them.
    Object.keys(box._fullLayout || {}).filter(function (key) { return /^[xy]axis\d*$/.test(key); }).forEach(function (key) { var axis = box._fullLayout[key]; if (axis.range) { base[key] = Object.assign({}, base[key] || {}, { range: axis.range.slice(), autorange: false }); } });
    var lines = source.filter(function (t) { return t.name && t.showlegend !== false && t.visible !== false && t.visible !== "legendonly" && t.y && t.x && dateString(t.x[0]); });
    var stamps = lines.map(function (t) { return t.x.map(Date.parse); });
    function values(i) {
      var time = Date.parse(dates[i]), shown = lines.map(function (t, k) { return [t, stamps[k]]; }).filter(function (q) { return q[0].visible !== false && q[0].visible !== "legendonly"; });
      return shown.slice(0, 6).map(function (q) {
        var t = q[0], s = q[1], lo = 0, hi = s.length - 1, at = -1;
        while (lo <= hi) { var mid = (lo + hi) >> 1; if (s[mid] <= time) { at = mid; lo = mid + 1; } else hi = mid - 1; }
        while (at >= 0 && !Number.isFinite(t.y[at])) at--;
        return t.name + ": " + (at < 0 ? "not yet recorded" : Number(t.y[at]).toLocaleString("en-GB", { maximumFractionDigits: 2 }));
      }).join(" · ") + (shown.length > 6 ? " · Hover for further series." : "");
    }
    function preserveView() {
      // Plotly mutates its live traces/layout for zoom, legend visibility and pins.
      // Replaying a cursor must retain those choices, not restore a stale snapshot.
      if (box.data) source.forEach(function (trace, i) { if (!box.data[i]) return; if (box.data[i].visible === undefined) delete trace.visible; else trace.visible = box.data[i].visible; });
      var live = box.layout || {};
      Object.keys(live).filter(function (key) { return /^[xy]axis\d*$/.test(key); }).forEach(function (key) {
        base[key] = base[key] || {};
        if (live[key].range) base[key].range = clone(live[key].range);
        if (live[key].autorange !== undefined) base[key].autorange = live[key].autorange;
      });
      if (live.annotations) base.annotations = clone(live.annotations);
      if (live.dragmode) base.dragmode = live.dragmode;
    }
    var player = makePlayer(box.parentNode, { kind: "plot", observeElement: box, label: "Time series", count: dates.length, start: dates.length - 1, format: function (i) { return dates[i]; }, values: values, note: "Recorded timeline: the cursor shows values at or before its date. Drag to zoom, click a legend or pin a point to inspect; playback pauses here and preserves those choices when resumed.", apply: function (i) {
      preserveView();
      var shapes = (base.shapes || []).concat([{ name: "timeline-cursor", type: "line", xref: "x", yref: "paper", x0: dates[i], x1: dates[i], y0: 0, y1: 1, line: { color: "#f0ce7d", width: 2, dash: "dot" } }]);
      if (!box._fullLayout || !box.isConnected || box._timelineDisposed) return;
      rendering++;                                                       // only the cursor moves, so only the cursor is redrawn
      return Promise.resolve(window.Plotly.relayout(box, { shapes: shapes })).then(function(value){rendering--;return value;},function(error){rendering--;throw error;});
    } });
    function inspectPlot(event) { if (!event || event.isTrusted) player.userPause(); }
    function restyled() { if (!rendering) { preserveView(); player.userPause(); } }
    function relayout(ev) { if (!rendering && ev && Object.keys(ev).some(function(key){return /^(?:[xy]axis\d*\.(?:range|autorange)|annotations|shapes|dragmode)/.test(key);})) { preserveView(); player.userPause(); } }
    box.addEventListener("pointerdown", inspectPlot, true);
    box.addEventListener("wheel", inspectPlot, {capture:true, passive:true});
    if (box.on) { box.on("plotly_restyle", restyled); box.on("plotly_relayout", relayout); }
    var disposePlotPlayer = player.dispose;
    player.dispose = function () {
      box.removeEventListener("pointerdown", inspectPlot, true);box.removeEventListener("wheel", inspectPlot, true);
      if (box.removeListener) { box.removeListener("plotly_restyle", restyled); box.removeListener("plotly_relayout", relayout); }
      disposePlotPlayer();
    };
    box._timelinePlayer = player; return player;
  }
  function cleanup() { players.slice().forEach(function (p) { p.dispose(); }); players = []; active = null; clearTimeout(autoWatch); autoWatch = null; if(autoFrame!==null){window.cancelAnimationFrame(autoFrame);autoFrame=null;} autoRecords.slice().forEach(function (record) { record.disposed = true; pauseRecord(record); unobserveAuto(record); record.label.remove(); }); autoRecords = []; autoCurrent = null; }
  document.addEventListener("visibilitychange", function () { if (document.hidden && active) active.pause(); });
  window.addEventListener("pagehide", cleanup);
  window.TimelinePlayer = { bindAuto: bindAuto, bindRange: bindRange, bindPlot: bindPlot, renderPlot: renderPlot, stopPlot: stopPlot, isTimeline: isTimeline, cleanup: cleanup };
})();
