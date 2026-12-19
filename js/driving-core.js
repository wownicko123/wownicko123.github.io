/* Deterministic pedestrian-safety teaching model, not a driving safety system.
 * All detections are SIMULATED from the rendered scene. No neural network,
 * camera image inference, learned depth model, or production ADAS is used.
 * Physics: flat road, rectangular car, circular people, constant pedestrian
 * velocities, ideal friction-limited braking a = mu*g after a 160 ms actuator
 * delay. No tyre transients, weather dynamics, steering or driver model.
 * Ground-truth collision checks never consult detections, tracks or confidence.
 * Synthetic actor IDs provide known detection correspondences: association is
 * not solved here. Track velocity is a finite difference of delivered captures.
 * Metric depth/lateral positions are ideal calibrated synthetic measurements;
 * the depth toggle removes metric longitudinal estimates from the controller.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DrivingCore = api;
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this,
function buildDrivingCore() {
  'use strict';
  var DT = 0.02, DURATION = 10, G = 9.81, ACTUATOR_DELAY = 0.16;
  var CAR_WIDTH = 1.8, CAR_LENGTH = 4.2, PERSON_RADIUS = 0.28;
  var defaults = Object.freeze({ scenario: 'crossing', speedKph: 40,
    pedestrianSpeed: 1.4, startDistance: 30, latencyMs: 160, visibility: 1,
    confidenceThreshold: 0.55, friction: 0.75, autoBrake: true,
    trackingEnabled: true, depthEnabled: true });
  var presets = Object.freeze({
    crossing: Object.freeze(Object.assign({}, defaults, { label: 'Pedestrian crossing',
      description: 'A person crosses the ego lane; timely braking can prevent contact.' })),
    occluded: Object.freeze(Object.assign({}, defaults, { scenario: 'occluded', label: 'Hidden by a van',
      description: 'A parked van blocks the camera view until the pedestrian emerges.' })),
    'near-miss': Object.freeze(Object.assign({}, defaults, { scenario: 'near-miss', label: 'Person outside the lane',
      description: 'A nearby person stays outside the vehicle corridor; proximity alone is not a conflict.' }))
  });
  function clamp(v, low, high) { return Math.min(high, Math.max(low, v)); }
  function number(v, fallback, low, high) {
    v = Number(v); return Number.isFinite(v) ? clamp(v, low, high) : fallback;
  }
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  function configOf(config) {
    if (typeof config === 'string') config = { scenario: config };
    config = config || {};
    var c = Object.assign({}, defaults, config);
    c.scenario = Object.prototype.hasOwnProperty.call(presets, c.scenario) ? c.scenario : 'crossing';
    return { scenario: c.scenario, speedKph: number(c.speedKph, 40, 0, 90),
      pedestrianSpeed: number(c.pedestrianSpeed, 1.4, 0, 4),
      startDistance: number(c.startDistance, 30, 8, 65),
      latencyMs: number(c.latencyMs, 160, 0, 2500), visibility: number(c.visibility, 1, 0, 1),
      confidenceThreshold: number(c.confidenceThreshold, 0.55, 0, 1),
      friction: number(c.friction, 0.75, 0.08, 1.2), autoBrake: c.autoBrake !== false,
      trackingEnabled: c.trackingEnabled !== false, depthEnabled: c.depthEnabled !== false };
  }
  function vanFor(c) {
    return c.scenario === 'occluded' ? { id: 'van', kind: 'vehicle', label: 'Parked delivery van',
      x: -2.35, z: c.startDistance - 3, width: 1.8, length: 4.2, height: 2.45 } : null;
  }
  // Slab intersection of the camera-to-person segment with the van footprint.
  function isOccluded(cameraZ, actor, van) {
    if (!van) return false;
    var lo = 0, hi = 1, axes = [
      [0, actor.x, van.x - van.width / 2, van.x + van.width / 2],
      [cameraZ, actor.z - cameraZ, van.z - van.length / 2, van.z + van.length / 2]
    ];
    for (var i = 0; i < axes.length; i++) {
      var a = axes[i];
      if (Math.abs(a[1]) < 1e-10) { if (a[0] < a[2] || a[0] > a[3]) return false; }
      else {
        var t1 = (a[2] - a[0]) / a[1], t2 = (a[3] - a[0]) / a[1];
        lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
        if (lo > hi) return false;
      }
    }
    return hi > 0.001 && lo < 0.999;
  }
  function actorsAt(s) {
    var c = s.config, near = c.scenario === 'near-miss';
    var actors = [{ id: 'pedestrian', kind: 'pedestrian', label: near ? 'Person outside the lane' : 'Crossing pedestrian',
      x: near ? 2.7 + c.pedestrianSpeed * 0.1 * s.time : -3.6 + c.pedestrianSpeed * s.time,
      z: c.startDistance, vx: near ? c.pedestrianSpeed * 0.1 : c.pedestrianSpeed, vz: 0,
      width: PERSON_RADIUS * 2, radius: PERSON_RADIUS, height: 1.72 },
      { id: 'bystander', kind: 'pedestrian', label: 'Stationary person on the pavement', x: 4.25,
        z: c.startDistance + 5, vx: 0, vz: 0, width: PERSON_RADIUS * 2, radius: PERSON_RADIUS, height: 1.72 }];
    return actors.map(function (a) {
      var depth = a.z - s.car.z - 1.2;
      a.occluded = isOccluded(s.car.z + 1.2, a, s.van);
      a.inFrame = depth > 0.5 && depth < 85 && Math.abs(a.x / depth) < 0.77;
      a.visible = a.inFrame && !a.occluded && c.visibility > 0;
      a.visibility = a.visible ? c.visibility : 0;
      a.confidence = a.visible ? clamp((0.96 - depth * 0.0018) * c.visibility, 0, 1) : 0;
      a.depth = depth;
      return a;
    });
  }
  function addEvent(s, type, text, extra) {
    s.events.push(Object.assign({ time: s.time, type: type, text: text }, extra || {}));
  }
  function capture(s) {
    var observations = actorsAt(s).filter(function (a) { return a.visible; }).map(function (a) {
      var h = 0.86 * a.height / a.depth, w = 0.86 * a.width / a.depth;
      return { id: a.id, kind: a.kind, label: a.label,
        x: a.x, z: s.config.depthEnabled ? a.z : null,
        estimatedDepth: s.config.depthEnabled ? a.depth : null,
        observedAt: s.time, receivedAt: null, captureCarZ: s.car.z,
        confidence: a.confidence, accepted: a.confidence >= s.config.confidenceThreshold,
        bbox: { x: 0.5 + 0.86 * a.x / a.depth - w / 2,
          y: 0.57 + 0.86 * 1.35 / a.depth - h, width: w, height: h },
        source: 'Simulated scene-derived detection' };
    });
    s._pending.push({ observedAt: s.time, availableAt: s.time + s.config.latencyMs / 1000,
      detections: observations });
  }
  function receive(s) {
    while (s._pending.length && s._pending[0].availableAt <= s.time + 1e-9) {
      var batch = s._pending.shift();
      s.detections = batch.detections.map(function (d) {
        d.receivedAt = s.time;
        if (!d.accepted) return d;
        var prev = s._tracks[d.id], elapsed = prev ? d.observedAt - prev.observedAt : 0;
        var temporal = s.config.trackingEnabled && prev && elapsed > 0;
        s._tracks[d.id] = Object.assign({}, d, {
          vx: temporal ? (d.x - prev.x) / elapsed : 0,
          vz: temporal && d.z !== null && prev.z !== null ? (d.z - prev.z) / elapsed : 0,
          observations: prev ? prev.observations + 1 : 1,
          firstSeen: prev ? prev.firstSeen : d.observedAt, lastSeen: d.observedAt,
          state: temporal ? 'tracked' : 'tentative'
        });
        if (!s._seen[d.id]) {
          s._seen[d.id] = true;
          addEvent(s, 'detection', 'Accepted first simulated detection: ' + d.label,
            { actorId: d.id, observedAt: d.observedAt });
        }
        return d;
      });
    }
  }
  function tracksFor(s) {
    return Object.keys(s._tracks).map(function (id) {
      var t = s._tracks[id], age = s.time - t.observedAt;
      var sinceReceive = s.time - t.receivedAt;
      return Object.assign({}, t, { age: Math.max(0, age), lateralVelocity: t.vx,
        predictedX: t.x + t.vx * age, predictedZ: t.z === null ? null : t.z + t.vz * age,
        depth: t.z === null ? null : t.z + t.vz * age - s.car.z - 1.2,
        stale: sinceReceive > 0.55, state: sinceReceive > 0.55 ? 'stale' : t.state });
    }).filter(function (t) { return s.time - t.receivedAt < 1.2; });
  }
  function computeRisk(s) {
    var v = s.car.speed, c = s.config;
    var braking = v * v / (2 * c.friction * G);
    var reaction = v * (c.latencyMs / 1000 + ACTUATOR_DELAY);
    var required = reaction + braking + 1.5;
    var base = { ttc: null, gap: null, requiredStopDistance: required,
      reactionDistance: reaction, brakingDistance: braking, safetyMargin: 1.5,
      latencySeconds: c.latencyMs / 1000, actuatorDelay: ACTUATOR_DELAY,
      projectedConflict: false, projectedLateral: null, collisionPoint: null, actorId: null,
      status: 'clear', reason: 'No projected person–vehicle overlap.', source: 'Delayed simulated observations' };
    if (v < 0.01) { base.status = 'stopped'; base.reason = 'Vehicle is stationary.'; return base; }
    if (!c.depthEnabled) { base.status = 'unavailable'; base.reason = 'Depth disabled: no metric gap or TTC is available.'; return base; }
    var candidates = tracksFor(s).filter(function (t) { return !t.stale && t.z !== null; });
    if (!candidates.length) {
      base.status = 'unobserved'; base.reason = 'No accepted, delivered detection is available.'; return base;
    }
    var best = null, nearestGap = null;
    candidates.forEach(function (t) {
      var gap = t.predictedZ - s.car.z - CAR_LENGTH / 2 - PERSON_RADIUS;
      if (gap < -CAR_LENGTH) return;
      if (nearestGap === null || gap < nearestGap) nearestGap = Math.max(0, gap);
      var closing = v - t.vz;
      if (closing <= 0.01) return;
      var ttc = Math.max(0, gap / closing);
      // Predict the person's x during the full time the car occupies their z.
      var tExit = Math.max(ttc, (gap + CAR_LENGTH + 2 * PERSON_RADIUS) / closing);
      var atEntry = t.predictedX + t.vx * ttc, atExit = t.predictedX + t.vx * tExit;
      var corridor = CAR_WIDTH / 2 + PERSON_RADIUS + 0.12;
      var conflict = Math.min(atEntry, atExit) <= corridor && Math.max(atEntry, atExit) >= -corridor;
      if (!conflict || ttc > 8) return;
      if (!best || ttc < best.ttc) best = { ttc: ttc, gap: Math.max(0, gap), projectedLateral: atEntry,
        actorId: t.id, collisionPoint: { x: atEntry, z: t.predictedZ + t.vz * ttc, time: s.time + ttc } };
    });
    base.gap = nearestGap;
    if (best) {
      Object.assign(base, best, { projectedConflict: true });
      base.status = best.gap <= required ? 'brake' : 'watch';
      base.reason = base.status === 'brake' ? 'Projected overlap is inside reaction plus braking distance.' :
        'Projected crossing conflict; there is still distance before the braking threshold.';
      if (!c.trackingEnabled) base.reason += ' Tracking is off; lateral velocity is assumed zero.';
    }
    return base;
  }
  function checkCollision(s) {
    if (s.collision) return;
    var hit = actorsAt(s).find(function (a) {
      var dx = Math.max(0, Math.abs(a.x - s.car.x) - CAR_WIDTH / 2);
      var dz = Math.max(0, Math.abs(a.z - s.car.z) - CAR_LENGTH / 2);
      return dx * dx + dz * dz <= PERSON_RADIUS * PERSON_RADIUS;
    });
    if (hit) {
      s.collision = { time: s.time, actorId: hit.id, x: hit.x, z: hit.z, impactSpeedKph: s.car.speed * 3.6 };
      s.outcome = 'collision';
      addEvent(s, 'collision', 'Ground-truth geometry records vehicle–person contact.', copy(s.collision));
      s.car.speed = 0; s.car.braking = false;
    }
  }
  function sampleHistory(s) {
    s.history.push({ time: s.time, z: s.car.z, speed: s.car.speed, speedKph: s.car.speed * 3.6,
      braking: s.car.braking, gap: s.risk.gap, ttc: s.risk.ttc,
      requiredStopDistance: s.risk.requiredStopDistance, outcome: s.outcome,
      pedestrianX: actorsAt(s)[0].x, detections: s.detections.filter(function (d) { return d.accepted; }).length });
  }
  function create(config) {
    var c = configOf(config);
    var s = { version: 1, config: c, time: 0, duration: DURATION, tick: 0,
      car: { x: 0, z: 0, speed: c.speedKph / 3.6, width: CAR_WIDTH, length: CAR_LENGTH,
        height: 1.5, frontOffset: CAR_LENGTH / 2, braking: false, brakeDemand: false, brakeRequestedAt: null },
      van: vanFor(c), road: { laneHalfWidth: 1.75, halfWidth: 3.5, length: 100 },
      detections: [], events: [], history: [], outcome: c.speedKph === 0 ? 'stationary' : 'running',
      collision: null, _pending: [], _tracks: {}, _seen: {}, _requestedTime: 0, _lastHistoryTick: 0 };
    capture(s); receive(s); s.risk = computeRisk(s); sampleHistory(s);
    return s;
  }
  function integrate(s) {
    var beforeSpeed = s.car.speed;
    s.risk = computeRisk(s);
    if (s.config.autoBrake && s.risk.status === 'brake' && !s.car.brakeDemand && !s.collision) {
      s.car.brakeDemand = true; s.car.brakeRequestedAt = s.time;
      addEvent(s, 'brake-request', 'Controller requested braking from the delayed scene estimate.',
        { gap: s.risk.gap, requiredStopDistance: s.risk.requiredStopDistance, actorId: s.risk.actorId });
    }
    var active = s.car.brakeDemand && !s.collision && s.time - s.car.brakeRequestedAt >= ACTUATOR_DELAY - 1e-9;
    s.car.braking = active && beforeSpeed > 0;
    if (s.car.braking) {
      var a = s.config.friction * G;
      var movingTime = Math.min(DT, beforeSpeed / a);
      s.car.z += beforeSpeed * movingTime - 0.5 * a * movingTime * movingTime;
      s.car.speed = Math.max(0, beforeSpeed - a * DT);
    } else if (!s.collision) s.car.z += s.car.speed * DT;
    s.tick++; s.time = s.tick * DT;
    checkCollision(s);
    if (s.tick % 5 === 0) capture(s);
    receive(s); s.risk = computeRisk(s);
    if (!s.collision && s.outcome === 'running') {
      if (s.car.brakeDemand && s.car.speed < 0.00001) {
        s.outcome = 'avoided'; s.car.braking = false;
        addEvent(s, 'avoided', 'Vehicle stopped without ground-truth contact.');
      } else if (s.car.z - CAR_LENGTH / 2 > s.config.startDistance + PERSON_RADIUS) {
        s.outcome = 'passed'; addEvent(s, 'passed', 'Vehicle passed the pedestrian position without contact.');
      }
    }
    if (s.tick % 5 === 0 || s.outcome === 'collision' && s.history[s.history.length - 1].outcome !== 'collision') {
      sampleHistory(s); s._lastHistoryTick = s.tick;
    }
  }
  function snapshot(s) {
    var tracks = tracksFor(s);
    return { version: 1, time: s.time, duration: DURATION, config: copy(s.config),
      car: Object.assign({}, s.car, { speedKph: s.car.speed * 3.6,
        stoppingDistance: s.car.speed * s.car.speed / (2 * s.config.friction * G) }),
      actors: actorsAt(s), detections: s.detections.map(function (d) {
        return Object.assign({}, copy(d), { age: Math.max(0, s.time - d.observedAt) });
      }), tracks: s.config.trackingEnabled ? copy(tracks) : [], risk: copy(s.risk),
      outcome: s.outcome, collision: copy(s.collision), events: copy(s.events), history: copy(s.history),
      road: copy(s.road), van: copy(s.van), finished: s.time >= DURATION,
      perception: { label: 'Simulated scene-derived perception — no neural image inference',
        association: 'Known synthetic actor IDs; no visual re-identification or association model',
        depthModel: 'Ideal calibrated synthetic measurements; not learned image depth',
        velocityModel: 'Finite difference of two delivered observations; no ground-truth velocity access',
        trackingEnabled: s.config.trackingEnabled, depthEnabled: s.config.depthEnabled,
        pendingFrames: s._pending.length, deliveredAt: s.detections.length ? s.detections[0].receivedAt : null,
        sensorHz: 10, fixedStep: DT } };
  }
  function step(s, seconds) {
    seconds = number(seconds, DT, 0, DURATION);
    s._requestedTime = Math.min(DURATION, s._requestedTime + seconds);
    var targetTick = Math.min(Math.round(DURATION / DT), Math.floor((s._requestedTime + 1e-9) / DT));
    while (s.tick < targetTick) integrate(s);
    return snapshot(s);
  }
  function seek(s, seconds) {
    var fresh = create(s.config);
    Object.keys(s).forEach(function (key) { delete s[key]; });
    Object.assign(s, fresh);
    return step(s, number(seconds, 0, 0, DURATION));
  }
  function run(config, seconds) { return step(create(config), seconds === undefined ? DURATION : seconds); }
  function compare(config) {
    return { enabled: run(Object.assign({}, configOf(config), { autoBrake: true })),
      disabled: run(Object.assign({}, configOf(config), { autoBrake: false })) };
  }
  function source(config) {
    return '/* Runnable deterministic teaching model. No neural inference or external packages. */\n' +
      'const DrivingCore = (' + buildDrivingCore.toString() + ')();\n' +
      'const config = ' + JSON.stringify(configOf(config), null, 2) + ';\n' +
      'const result = DrivingCore.run(config);\n' +
      'console.log(JSON.stringify(result, null, 2));\n';
  }
  return Object.freeze({ defaults: defaults, presets: presets, create: create, step: step,
    seek: seek, snapshot: snapshot, run: run, compare: compare, source: source, getSource: source,
    constants: Object.freeze({ fixedStep: DT, duration: DURATION, gravity: G, actuatorDelay: ACTUATOR_DELAY,
      carWidth: CAR_WIDTH, carLength: CAR_LENGTH, personRadius: PERSON_RADIUS }) });
});
