/* A real, small conditional diffusion model. Weights: lab/digit_diffusion.py.
   No framework, network inference service, or browser eval is required. */
(function () {
  "use strict";
  var alive = 0, destroyCurrent = null;
  function h(tag, attrs, children) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === "text") e.textContent = attrs[k]; else if (k === "class") e.className = attrs[k]; else e.setAttribute(k, attrs[k]); });
    (children || []).forEach(function (x) { e.appendChild(x); }); return e;
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6d2b79f5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function normal(r) { return Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r()); }
  function dense(x, layer) {
    return layer.w.map(function (row, j) { var s = layer.b[j]; for (var i = 0; i < row.length; i++) s += row[i] * x[i]; return s; });
  }
  function silu(x) { return x / (1 + Math.exp(-x)); }
  function randomHead(outputs) {
    var r = rng(772);
    return { w: Array.from({ length: outputs }, function () { return Array.from({ length: 96 }, function () { return normal(r) * .08; }); }), b: Array(outputs).fill(0) };
  }
  var randomImage = randomHead(64), randomClass = randomHead(10);
  function forward(input, model, other, config, image) {
    var hidden = dense(input, model.input).map(silu), features = hidden.slice();
    if (config.block !== "bypass") {
      var block = config.block === "swap" ? other.block : model.block;
      var update = dense(hidden, block).map(silu);
      features = hidden.map(function (v, i) { return config.block === "zero" ? 0 : v + .5 * update[i]; });
    }
    var head = config.head === "random" ? (image ? randomImage : randomClass) : model.head;
    var output = dense(features, head);
    return { output: image ? output.map(Math.tanh) : output, hidden: hidden, features: features };
  }
  function embedding(t) {
    var z = t / 100, out = [z];
    [1, 2, 4, 8].forEach(function (k) { out.push(Math.sin(z * Math.PI * k), Math.cos(z * Math.PI * k)); }); return out;
  }
  function denoise(x, t, digit, data, config) {
    var label = Array(10).fill(0); label[digit] = 1;
    return forward(x.concat(label, embedding(t)), data.denoiser, data.classifier, config, true);
  }
  // DDPM posterior q(x[t-1] | x[t], predicted x[0]); alpha stores cumulative products.
  function reverseStep(x, clean, t, noise, alpha) {
    var a = alpha[t], prev = alpha[t - 1], beta = 1 - a / prev;
    var c0 = Math.sqrt(prev) * beta / (1 - a);
    var ct = Math.sqrt(1 - beta) * (1 - prev) / (1 - a);
    var sd = t > 1 ? Math.sqrt(beta * (1 - prev) / (1 - a)) : 0;
    return x.map(function (v, i) { return c0 * clean[i] + ct * v + sd * noise[i]; });
  }
  function softmax(logits) { var max = Math.max.apply(null, logits), p = logits.map(function (v) { return Math.exp(v - max); }); var sum = p.reduce(function (a, b) { return a + b; }, 0); return p.map(function (v) { return v / sum; }); }
  function sample(data, digit, seed, config) {
    var r = rng(seed), x = Array.from({ length: 64 }, function () { return normal(r); }), frames = [x.slice()];
    for (var t = 100; t > 0; t--) { var clean = denoise(x, t, digit, data, config).output; var noise = Array.from({ length: 64 }, function () { return normal(r); }); x = reverseStep(x, clean, t, noise, data.alpha); frames.push(x.slice()); }
    return frames;
  }
  function verify(data) {
    var error = 0;
    ["denoiser", "classifier"].forEach(function (name) {
      data.checks[name].input.forEach(function (input, k) {
        var out = forward(input, data[name], data[name === "denoiser" ? "classifier" : "denoiser"], { block: "trained", head: "trained" }, name === "denoiser").output;
        out.forEach(function (v, j) { error = Math.max(error, Math.abs(v - data.checks[name].output[k][j])); });
      });
    }); return error;
  }
  function paint(canvas, values) {
    var ctx = canvas.getContext("2d"), w = canvas.width / 8;
    values.forEach(function (v, i) { var k = Math.round(Math.max(0, Math.min(1, (v + 1) / 2)) * 255); ctx.fillStyle = "rgb(" + k + "," + k + "," + k + ")"; ctx.fillRect(i % 8 * w, Math.floor(i / 8) * w, w, w); });
  }
  function field(label, control) { return h("label", { class: "dl-field" }, [h("span", { text: label }), control]); }
  function select(options, value, label) { var s = h("select", { "aria-label": label }); options.forEach(function (o) { s.appendChild(h("option", { value: o[0], text: o[1] })); }); s.value = value; return s; }
  function canvas(label, size) { return h("canvas", { width: size || 256, height: size || 256, role: "img", "aria-label": label, class: "dl-image" }); }
  function figure(title, description) { return h("section", { class: "dl-section" }, [h("h2", { text: title }), h("p", { class: "dl-intro", text: description })]); }
  function buildLoaded(root, data, mine) {
    root.classList.add("digit-lab");
    var generation = 0, trajectories = null, initial = { block: "trained", head: "trained" };
    var playing = false, computing = false, pendingAuto = false, replayTimer = null, computeFrame = null, auto = null, replayStep = 100, nextAutoDigit = 0, replaySpeed = 20;
    var top = figure("From noise to a digit. From a drawing to a decision.", "Run two small, trained neural networks here. One creates 8 × 8 handwritten digits through 100 reverse-diffusion steps; the other recognises your drawing. Change a layer and compare the actual outputs.");
    top.appendChild(h("div", { class: "dl-badges" }, [h("span", { text: "Real pretrained inference" }), h("span", { text: "Runs locally" }), h("span", { text: "Tiny 8 × 8 teaching models" })]));
    top.appendChild(h("p", { class: "dl-note", text: "These are original small models trained for this site on the UCI optical digits dataset, not the research models below. Their low-resolution outputs make the arithmetic fast enough to inspect. Drawings stay in your browser." }));
    root.appendChild(top);

    var section = figure("01 / Generate: watch noise become structure", "Choose a digit and seed. Both panels start with the same noise and receive the same random perturbations. Changing the network therefore isolates the effect of your edit.");
    var digit = select(Array.from({ length: 10 }, function (_, i) { return [String(i), String(i)]; }), "3", "Digit to generate");
    var seed = h("input", { type: "number", min: "0", max: "4294967295", step: "1", value: "41", "aria-label": "Noise seed" });
    var block = select([["trained", "Trained residual block"], ["bypass", "Bypass block (identity)"], ["swap", "Swap in classifier block"], ["zero", "Zero the hidden features"]], "trained", "Generator hidden block");
    var head = select([["trained", "Trained 64-pixel head"], ["random", "Untrained 64-pixel head"]], "trained", "Generator output head");
    var run = h("button", { type: "button", class: "dl-button", text: "Generate from noise" });
    var variation = h("button", { type: "button", class: "dl-button dl-secondary", text: "Next seed" });
    section.appendChild(h("div", { class: "dl-controls" }, [field("Requested digit", digit), field("Noise seed", seed), field("Hidden layer", block), field("Output head", head), run, variation]));
    var graph = h("div", { class: "dl-network", role: "img", "aria-label": "Editable generator architecture" });
    section.appendChild(graph);
    var baseCanvas = canvas("Generated digit using the trained baseline network"), editCanvas = canvas("Generated digit using the edited network"), cleanCanvas = canvas("Edited network estimate of the clean image at the selected step");
    section.appendChild(h("div", { class: "dl-triptych" }, [
      h("div", { class: "dl-cell" }, [h("h3", { text: "Trained network" }), baseCanvas, h("p", { text: "Reference · same seed" })]),
      h("div", { class: "dl-cell" }, [h("h3", { text: "Your edited network" }), editCanvas, h("p", { text: "Actual sampled state xₜ" })]),
      h("div", { class: "dl-cell" }, [h("h3", { text: "What it thinks is underneath" }), cleanCanvas, h("p", { text: "Predicted clean image x₀" })])
    ]));
    var progress = h("input", { type: "range", min: "0", max: "100", value: "0", step: "1", "aria-label": "Reverse diffusion steps completed" });
    var stepText = h("output", { text: "0 / 100 steps" }), status = h("p", { class: "dl-result", "aria-live": "polite", text: "Ready to generate." });
    section.appendChild(h("div", { class: "dl-progress" }, [h("span", { text: "Noise" }), progress, h("span", { text: "Image" }), stepText]));
    var play = h("button", { type: "button", class: "dl-button", "data-digit-action": "play", "aria-pressed": "false", text: "Play diffusion" });
    var restart = h("button", { type: "button", class: "dl-button dl-secondary", "data-digit-action": "restart", text: "Restart replay" });
    var step = h("button", { type: "button", class: "dl-button dl-secondary", "data-digit-action": "step", text: "Step forward" });
    var speed = select([["10", "10 steps / sec"], ["20", "20 steps / sec"], ["40", "40 steps / sec"]], "20", "Diffusion replay speed");
    var playback = h("div", { class: "dl-controls", "data-digit-replay": "true", role: "group", "aria-label": "Computed diffusion replay" }, [play, restart, step, field("Replay speed", speed)]);
    var playbackStatus = h("p", { class: "dl-small", "data-digit-playback-status": "true", role: "status", "aria-live": "polite" });
    section.appendChild(playback); section.appendChild(playbackStatus);
    section.appendChild(h("p", { class: "dl-small", text: "Replay reads the 101 computed states of one sample. Auto replay cycles requested digits 0–9 while visible, keeping the chosen seed and network settings. Editing the digit, seed or network, scrubbing or drawing pauses that cycle; Play replays the current request. No weights are retrained." }));
    section.appendChild(status);
    var strip = h("div", { class: "dl-filmstrip" }); section.appendChild(strip);
    section.appendChild(h("p", { class: "dl-note", text: "At high noise, the model can only suggest a rough class shape. As the noise falls, it adds strokes. This is a learned DDPM posterior sampler, not an animation that fades noise into a stored image. Small models can still make malformed or ambiguous digits." }));
    root.appendChild(section);

    var recognise = figure("02 / Recognise: edit the network that reads your drawing", "Draw a single digit with a pointer or finger, or choose a held-out test image. Compare the trained classifier with a changed 96-wide residual block or output head. No retraining happens when you edit.");
    var recBlock = select([["trained", "Trained classifier block"], ["bypass", "Bypass block (identity)"], ["swap", "Swap in denoiser block"], ["zero", "Zero the hidden features"]], "trained", "Recognition hidden block");
    var recHead = select([["trained", "Trained 10-class head"], ["random", "Untrained 10-class head"]], "trained", "Recognition output head");
    var clear = h("button", { type: "button", class: "dl-button dl-secondary", text: "Clear drawing" });
    var useGenerated = h("button", { type: "button", class: "dl-button dl-secondary", text: "Read generated image" });
    recognise.appendChild(h("div", { class: "dl-controls" }, [field("Hidden layer", recBlock), field("Output head", recHead), clear, useGenerated]));
    var pad = canvas("Drawing pad: draw a digit here, or use the keyboard-accessible test-image buttons below"), seen = canvas("8 by 8 pixel input received by the classifier", 128), bars = h("div", { class: "dl-bars" });
    pad.classList.add("dl-pad"); pad.style.touchAction = "none";
    var recResult = h("p", { class: "dl-result", "aria-live": "polite" }), features = h("canvas", { width: "384", height: "48", role: "img", "aria-label": "96 hidden activations from the edited classifier", class: "dl-features" });
    recognise.appendChild(h("div", { class: "dl-rec-grid" }, [h("div", { class: "dl-cell" }, [h("h3", { text: "Draw a digit" }), pad]), h("div", { class: "dl-cell" }, [h("h3", { text: "The 64 input pixels" }), seen, h("p", { text: "Centred and scaled to fit" })]), h("div", { class: "dl-cell dl-bar-cell" }, [h("h3", { text: "Trained vs edited probabilities" }), bars])]));
    recognise.appendChild(recResult); recognise.appendChild(h("p", { class: "dl-small", text: "The edited network’s hidden features: each tile is one of 96 activations." })); recognise.appendChild(features);
    var gallery = h("div", { class: "dl-gallery" }); recognise.appendChild(h("p", { class: "dl-small", text: "Keyboard alternative: load a held-out test digit." })); recognise.appendChild(gallery);
    recognise.appendChild(h("p", { class: "dl-note", text: "Softmax scores are not calibrated certainty. A blank input is rejected here; a doodle or unfamiliar writing can still receive an overconfident answer. The model was tested on dataset images, not visitors’ drawings. The generated-image check uses a model trained on the same source data, so it is not independent evidence of image quality." })); root.appendChild(recognise);

    var codeSec = figure("03 / The code changes with the network", "The controls change the arithmetic that runs above. These are shape-compatible interventions: both hidden blocks are 96 → 96. Matching dimensions makes a swap executable; it does not make the learned features interchangeable.");
    var codeMode = select([["generate", "Generator code"], ["recognise", "Classifier code"]], "generate", "Code example to show");
    var code = h("code"), details = h("details", { class: "dl-code" }, [h("summary", { text: "Inspect the executed JavaScript" }), h("pre", {}, [code])]);
    codeSec.appendChild(codeMode); codeSec.appendChild(details);
    codeSec.appendChild(h("div", { class: "dl-links" }, [h("a", { href: "data/digit-diffusion-data.js", download: "digit-diffusion-data.js", text: "Download trained weights + parity fixtures" }), h("a", { href: "#project-vision-frontier", text: "Compare modern vision model families →" })]));
    codeSec.appendChild(h("p", { class: "dl-note", text: "A recognition head emits 10 class logits; a generation head emits 64 pixel estimates. They need different inputs and different training objectives. This studio loads the appropriate trained network for each task. Swapping a random head or another task’s block is an ablation, not a newly trained model. For a real replacement: match tensor shapes, train on the intended objective, then re-evaluate on untouched data." })); root.appendChild(codeSec);

    var evidence = figure("04 / What this experiment actually tells us", "The value is understanding the intervention, then choosing the test that matters to the application.");
    var parity = verify(data);
    evidence.appendChild(h("div", { class: "dl-evidence" }, [
      h("div", {}, [h("strong", { text: data.trainingCount.toLocaleString() }), h("span", { text: "training images" })]),
      h("div", {}, [h("strong", { text: data.testCount.toLocaleString() }), h("span", { text: "held-out test images" })]),
      h("div", {}, [h("strong", { text: (100 * data.classifierAccuracy).toFixed(1) + "%" }), h("span", { text: "trained classifier accuracy" })]),
      h("div", {}, [h("strong", { text: parity < .0001 ? "< 0.0001" : parity.toExponential(2) }), h("span", { text: "max JS / PyTorch output difference" })])
    ]));
    evidence.appendChild(h("div", { class: "dl-conclusions" }, [
      h("article", {}, [h("h3", { text: "Recognition → route work" }), h("p", { text: "For document intake or visual inspection, classification can route likely cases and send uncertain ones for review. Evaluate false accepts, false rejects, subgroup performance and review cost on real camera or scan data. This digit score cannot establish production readiness." })]),
      h("article", {}, [h("h3", { text: "Generation → explore variation" }), h("p", { text: "A conditional generator can explore candidate designs or produce training hypotheses. Synthetic examples need their own quality, diversity and leakage checks; more generated data is not automatically more useful data." })]),
      h("article", {}, [h("h3", { text: "Layer edits → diagnose dependence" }), h("p", { text: "Bypassing a block tests how much this particular trained network depends on it. A poor swap does not prove the architecture is poor. Feature distributions and training objectives differ; train a replacement fairly before choosing a smaller production model." })])
    ]));
    var source = h("p", { class: "dl-small" }); source.appendChild(document.createTextNode("Data: UCI optical digits via ")); source.appendChild(h("a", { href: "https://scikit-learn.org/stable/modules/generated/sklearn.datasets.load_digits.html", target: "_blank", rel: "noopener", text: "scikit-learn load_digits" })); source.appendChild(document.createTextNode(". Split: stratified 80/20, seed 41. Denoiser: " + data.trainingSteps.toLocaleString() + " AdamW updates; x₀ reconstruction MSE; cosine noise schedule; 100 stochastic reverse steps using the ")); source.appendChild(h("a", { href: "https://arxiv.org/abs/2006.11239", target: "_blank", rel: "noopener", text: "DDPM posterior sampling principle" })); source.appendChild(document.createTextNode(". This is a small x₀-predicting adaptation, not the original paper’s architecture or training recipe. The classifier accuracy applies only to the unchanged classifier. Rebuild with lab/digit_diffusion.py (versions recorded in the weights file).")); evidence.appendChild(source);
    root.appendChild(evidence);

    function config() { return { block: block.value, head: head.value }; }
    function network() {
      graph.textContent = "";
      ["64 noisy pixels + digit + time", "Dense 83 → 96 · SiLU", block.options[block.selectedIndex].text, head.options[head.selectedIndex].text, "DDPM reverse step"].forEach(function (text, i) { graph.appendChild(h("span", { class: i === 2 || i === 3 ? "dl-node edited" : "dl-node", text: text })); });
    }
    function showCode() {
      var gen = codeMode.value === "generate", cfg = gen ? config() : { block: recBlock.value, head: recHead.value };
      var header = "// These functions are the same functions executed by this page.\n// Weights are in window.DIGIT_STUDIO (download link below).\nconst config = " + JSON.stringify(cfg, null, 2) + ";\n";
      var core = dense.toString() + "\n\n" + silu.toString() + "\n\n" + randomHead.toString() + "\n\n" + rng.toString() + "\n\n" + normal.toString() + "\n\nconst randomImage = randomHead(64), randomClass = randomHead(10);\n\n" + forward.toString();
      code.textContent = header + core + (gen ? "\n\n" + embedding.toString() + "\n\n" + denoise.toString() + "\n\n" + reverseStep.toString() + "\n\n" + sample.toString() + "\n\nconst frames = sample(DIGIT_STUDIO, " + digit.value + ", " + seed.value + ", config);\n// frames[100] is the final generated image, values -1..1." : "\n\n" + softmax.toString() + "\n\n// pixels: 64 centred image values in [-1, 1].\nconst logits = forward(pixels, DIGIT_STUDIO.classifier,\n  DIGIT_STUDIO.denoiser, config, false).output;\nconst probabilities = softmax(logits);");
    }
    function showStep(n) {
      if (!trajectories) return;
      replayStep = Math.max(0, Math.min(100, n)); n = replayStep;
      progress.value = String(n); stepText.textContent = n + " / 100 steps · noise time t=" + (100 - n);
      progress.setAttribute("aria-valuetext", n + " of 100 reverse-diffusion steps completed");
      paint(baseCanvas, trajectories.base[n]); paint(editCanvas, trajectories.edit[n]);
      var clean = n === 100 ? trajectories.edit[n] : denoise(trajectories.edit[n], 100 - n, trajectories.digit, data, trajectories.config).output;
      paint(cleanCanvas, clean);
      step.disabled = computing || n === 100;
    }
    function replayState() {
      play.textContent = playing ? "Pause diffusion" : "Play diffusion"; play.setAttribute("aria-pressed", String(playing));
      play.disabled = computing || !trajectories; restart.disabled = computing || !trajectories; step.disabled = computing || !trajectories || replayStep === 100;
      playback.dataset.playing = String(playing); playback.dataset.position = String(replayStep);
      playbackStatus.textContent = computing ? "Computing actual sampled states…" : playing ? "Playing computed reverse-diffusion states for digit " + trajectories.digit + "." : "Paused" + (trajectories ? " at step " + replayStep + " for digit " + trajectories.digit : "") + ". Auto replay is coordinated with the other visible charts.";
    }
    function pauseReplay() {
      playing = false; clearTimeout(replayTimer); replayTimer = null;
      if (pendingAuto) { generation++; cancelAnimationFrame(computeFrame); computeFrame = null; pendingAuto = false; computing = false; run.disabled = false; variation.disabled = false; }
      replayState();
    }
    function manualPause() {
      if (auto) auto.userPause();
      if (computing) { generation++; cancelAnimationFrame(computeFrame); computeFrame = null; computing = false; pendingAuto = false; run.disabled = false; variation.disabled = false; status.textContent = "Generation paused before completion. Generate again to compute this request."; }
      pauseReplay();
    }
    function replayTick() {
      if (!playing || mine !== alive || !root.isConnected || document.hidden || (auto && !auto.canRun())) { pauseReplay(); return; }
      showStep(Math.min(100, replayStep + 1)); playback.dataset.position = String(replayStep);
      if (replayStep === 100) { pauseReplay(); if (auto) auto.completed(); }
      else replayTimer = setTimeout(replayTick, 1000 / replaySpeed);
    }
    function startReplay(manual) {
      if (!trajectories || computing || mine !== alive || !root.isConnected) return;
      if (manual && auto) auto.userPlay();
      clearTimeout(replayTimer); if (replayStep === 100) showStep(0); playing = true; replayState(); replayTimer = setTimeout(replayTick, 1000 / replaySpeed);
    }
    function startAutomatic() {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || computing || playing || mine !== alive) return;
      if (trajectories && replayStep < 100) { startReplay(false); return; }
      digit.value = String(nextAutoDigit); generate({ automatic: true, play: true });
    }
    function renderStrip() {
      strip.textContent = "";
      [0, 25, 50, 75, 100].forEach(function (n) { var cv = canvas("Generated state after " + n + " reverse steps", 80), b = h("button", { type: "button", "aria-label": "Inspect step " + n }, [cv, h("span", { text: "Step " + n })]); paint(cv, trajectories.edit[n]); b.addEventListener("click", function () { manualPause(); generation++; run.disabled = false; variation.disabled = false; showStep(n); replayState(); }); strip.appendChild(b); });
    }
    function generate(options) {
      options = options || {};
      if (!options.automatic && !options.initial) manualPause(); else pauseReplay();
      var raw = Number(seed.value); seed.value = String(Number.isFinite(raw) ? Math.max(0, Math.min(4294967295, Math.round(raw))) : 41);
      var job = ++generation, value = +digit.value, cfg = config();
      computing = true; pendingAuto = !!options.automatic; replayState();
      run.disabled = true; variation.disabled = true; status.textContent = "Computing the two reverse-diffusion trajectories…"; network(); showCode();
      computeFrame = requestAnimationFrame(function () {
        if (mine !== alive || !root.isConnected || job !== generation) return;
        var ref = sample(data, value, +seed.value, initial), edited = cfg.block === "trained" && cfg.head === "trained" ? ref : sample(data, value, +seed.value, cfg);
        computing = false; pendingAuto = false; computeFrame = null;
        trajectories = { base: ref, edit: edited, digit: value, config: cfg }; renderStrip();
        if (options.automatic) nextAutoDigit = (value + 1) % 10;
        run.disabled = false; variation.disabled = false;
        var mae = ref[100].reduce(function (sum, v, i) { return sum + Math.abs(v - edited[100][i]) / 2; }, 0) / 64;
        status.textContent = "Generated digit request " + value + ", seed " + seed.value + ". Mean pixel difference from the trained baseline: " + (mae * 100).toFixed(1) + "% of the grayscale range. Scrub the steps to inspect how it formed.";
        showStep(100); replayState();
        if (options.play && (!auto || auto.canRun())) startReplay(false);
      });
    }
    progress.addEventListener("input", function () { manualPause(); generation++; run.disabled = false; variation.disabled = false; showStep(+progress.value); replayState(); });
    play.addEventListener("click", function () { if (playing) manualPause(); else startReplay(true); });
    restart.addEventListener("click", function () { manualPause(); showStep(0); replayState(); });
    step.addEventListener("click", function () { manualPause(); showStep(Math.min(100, replayStep + 1)); replayState(); });
    speed.addEventListener("change", function () { replaySpeed = +speed.value; if (playing) { clearTimeout(replayTimer); replayTimer = setTimeout(replayTick, 1000 / replaySpeed); } });
    run.addEventListener("click", function () { generate(); }); variation.addEventListener("click", function () { seed.value = String((+seed.value + 1) >>> 0); generate(); });
    [digit, block, head].forEach(function (el) { el.addEventListener("change", function () { generate(); }); }); seed.addEventListener("input", manualPause); seed.addEventListener("change", function () { generate(); }); codeMode.addEventListener("change", function () { manualPause(); showCode(); });

    var pixels = Array(64).fill(-1), drawing = false, last = null, ctx = pad.getContext("2d", { willReadFrequently: true }), tiny = document.createElement("canvas"); tiny.width = tiny.height = 8;
    var tx = tiny.getContext("2d", { willReadFrequently: true }), barRows = [];
    for (var j = 0; j < 10; j++) { var a = h("i", { class: "baseline" }), b = h("i", { class: "edited" }), text = h("span", { class: "dl-prob" }); var row = h("div", { class: "dl-bar-row" }, [h("b", { text: String(j) }), h("div", { class: "dl-tracks" }, [a, b]), text]); barRows.push({ a: a, b: b, text: text }); bars.appendChild(row); }
    function read() {
      paint(seen, pixels);
      var base = forward(pixels, data.classifier, data.denoiser, initial, false), edited = forward(pixels, data.classifier, data.denoiser, { block: recBlock.value, head: recHead.value }, false);
      var pa = softmax(base.output), pb = softmax(edited.output), ia = pa.indexOf(Math.max.apply(null, pa)), ib = pb.indexOf(Math.max.apply(null, pb));
      var ink = pixels.reduce(function (a, v) { return a + (v + 1) / 2; }, 0), blank = ink < .3;
      barRows.forEach(function (row, i) { row.a.style.width = (blank ? 0 : 100 * pa[i]) + "%"; row.b.style.width = (blank ? 0 : 100 * pb[i]) + "%"; row.text.textContent = blank ? "—" : (100 * pa[i]).toFixed(0) + " / " + (100 * pb[i]).toFixed(0) + "%"; });
      recResult.textContent = blank ? "Draw a digit or choose a test image. Blank inputs are rejected." : "Trained network: " + ia + " (" + (100 * pa[ia]).toFixed(1) + "%). Edited network: " + ib + " (" + (100 * pb[ib]).toFixed(1) + "%). Blue = trained; gold = edited.";
      var fx = features.getContext("2d"), max = Math.max(1e-6, Math.max.apply(null, edited.features.map(Math.abs)));
      edited.features.forEach(function (v, i) { var s = Math.abs(v) / max; fx.fillStyle = "rgba(" + (v >= 0 ? "217,178,95," : "125,146,255,") + (.08 + .92 * s) + ")"; fx.clearRect((i % 32) * 12, Math.floor(i / 32) * 16, 12, 16); fx.fillRect((i % 32) * 12, Math.floor(i / 32) * 16, 10, 14); });
      showCode();
    }
    function setPixels(p) { pixels = p.slice(); paint(pad, pixels); read(); }
    function clearPad() { pixels.fill(-1); ctx.fillStyle = "black"; ctx.fillRect(0, 0, 256, 256); read(); }
    function getPixels() {
      var dat = ctx.getImageData(0, 0, 256, 256).data, minX = 256, maxX = -1, minY = 256, maxY = -1;
      for (var y = 0; y < 256; y += 2) for (var x = 0; x < 256; x += 2) if (dat[(y * 256 + x) * 4] > 40) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
      if (maxX < 0) { pixels.fill(-1); return; }
      var w = maxX - minX + 2, hh = maxY - minY + 2, scale = Math.min(6 / w, 8 / hh), dw = w * scale, dh = hh * scale;
      tx.fillStyle = "black"; tx.fillRect(0, 0, 8, 8); tx.imageSmoothingEnabled = true; tx.imageSmoothingQuality = "high"; tx.drawImage(pad, minX, minY, w, hh, (8 - dw) / 2, (8 - dh) / 2, dw, dh);
      var small = tx.getImageData(0, 0, 8, 8).data; pixels = Array.from({ length: 64 }, function (_, i) { return small[i * 4] / 127.5 - 1; });
    }
    function point(e) { var b = pad.getBoundingClientRect(); return [(e.clientX - b.left) * 256 / b.width, (e.clientY - b.top) * 256 / b.height]; }
    function stroke(p) { ctx.strokeStyle = "white"; ctx.lineWidth = 24; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); last = p; getPixels(); read(); }
    pad.addEventListener("pointerdown", function (e) { manualPause(); e.preventDefault(); drawing = true; last = point(e); pad.setPointerCapture(e.pointerId); stroke([last[0] + .1, last[1] + .1]); });
    pad.addEventListener("pointermove", function (e) { if (drawing) stroke(point(e)); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (event) { pad.addEventListener(event, function () { drawing = false; }); });
    clear.addEventListener("click", function () { manualPause(); clearPad(); }); useGenerated.addEventListener("click", function () { manualPause(); if (trajectories) { setPixels(trajectories.edit[100]); recResult.textContent += " Input: generated image; this is not an independent quality test." } });
    [recBlock, recHead].forEach(function (el) { el.addEventListener("change", function () { manualPause(); read(); }); });
    data.gallery.filter(function (_, i) { return i % 4 === 0; }).forEach(function (item) { var cv = canvas("Held-out digit " + item.label, 48), p = item.pixels.map(function (v) { return v / 8 - 1; }), b = h("button", { type: "button", "aria-label": "Load held-out digit " + item.label }, [cv, h("span", { text: String(item.label) })]); paint(cv, p); b.addEventListener("click", function () { manualPause(); setPixels(p); }); gallery.appendChild(b); });
    destroyCurrent = function () { generation++; cancelAnimationFrame(computeFrame); computing = false; pendingAuto = false; pauseReplay(); if (auto) { auto.dispose(); auto = null; } };
    network(); setPixels(data.gallery[12].pixels.map(function (v) { return v / 8 - 1; })); generate({ initial: true });
    if (window.TimelinePlayer && window.TimelinePlayer.bindAuto) auto = window.TimelinePlayer.bindAuto({ element: section, controls: playback, label: "Automatically replay diffusion and cycle digit requests", start: startAutomatic, pause: pauseReplay, isPlaying: function () { return playing || computing; }, repeatDelay: 1500 });
    return { generate: generate, verify: parity, cleanup: destroyCurrent };
  }
  window.DigitLab = {
    build: function (root) {
      if (destroyCurrent) { destroyCurrent(); destroyCurrent = null; }
      var mine = ++alive, status = h("p", { class: "dl-note", text: "Loading the two small trained networks…" }); root.appendChild(status);
      var promise = window.DIGIT_STUDIO ? Promise.resolve() : window.LabKit.loadScript("data/digit-diffusion-data.js");
      return promise.then(function () { if (!root.isConnected || mine !== alive) return; status.remove(); return buildLoaded(root, window.DIGIT_STUDIO, mine); }).catch(function (err) { status.textContent = "The digit model could not load. Reload the page to retry."; throw err; });
    },
    cleanup: function () { alive++; if (destroyCurrent) { destroyCurrent(); destroyCurrent = null; } },
    core: { dense: dense, forward: forward, denoise: denoise, sample: sample, reverseStep: reverseStep, softmax: softmax, verify: verify }
  };
})();
