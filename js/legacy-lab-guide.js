/* Keep the original evidence-rich experiments visible beside the research additions. */
(function () {
  "use strict";
  var ITEMS = [
    { id: "bakeoff", label: "Compare the historical forecasts", evidence: "Recorded model runs", title: "Does complexity beat the baseline?", text: "The original walk-forward model test, including naive and ARIMA baselines, neural networks, repeated seeds and the periods where forecasts struggle.", action: "Open the historical model test" },
    { id: "diffusion", label: "Inspect uncertainty", evidence: "Trained model + held-out tests", title: "Watch noise become a forecast", text: "Replay the trained conditional diffusion model, inspect its forecast paths, and compare promised interval coverage with what happened on held-out dates.", action: "Open forecast diffusion" },
    { id: "attention", label: "Look inside a model", evidence: "Internal weights + observations", title: "Which past months get attention?", text: "Inspect the forecasting transformer's internal weights alongside the input history. Attention is a diagnostic view; its weights alone do not establish causal importance.", action: "Open the attention lab" },
    { id: "sentiment", label: "Read the evidence", evidence: "Real reviews + live inference", title: "What costs a retailer recommendations?", text: "Select a complaint, product class or fitted effect and read the real sentences behind it. Compare models on held-out products, then try your own review locally.", action: "Open the customer-review study" },
    { id: "vision", label: "Challenge a trained network", evidence: "Original MNIST models retained", title: "Draw, rotate and break the classifier", text: "The original MNIST lab remains below the new digit studio: draw a digit, inspect feature maps and errors, and compare training with and without distortions.", action: "Open the vision studios" },
    { id: "mixed", label: "Learn from limited data", evidence: "Public data + held-out forecasts", title: "When should a model borrow strength?", text: "Compare pooled, individual and mixed-effects forecasts as each person's available history changes. Then inspect distribution fits and the observations in their tails.", action: "Open distributions and mixed models" }
  ];
  function node(tag, attrs, parent) { var e = document.createElement(tag); Object.keys(attrs || {}).forEach(function (key) { if (key === "text") e.textContent = attrs[key]; else e.setAttribute(key, attrs[key]); }); if (parent) parent.appendChild(e); return e; }
  function build(root) {
    if (!root) return;
    root.classList.add("legacy-guide"); root.textContent = "";
    if (!document.querySelector('link[href="css/legacy-lab-guide.css"]')) node("link", { rel: "stylesheet", href: "css/legacy-lab-guide.css" }, document.head);
    node("p", { class: "legacy-guide-kicker", text: "The original experiments, still worth exploring" }, root);
    node("h2", { class: "section-title", text: "Follow the evidence behind the models" }, root);
    node("p", { class: "legacy-guide-intro", text: "Keep the baselines, inspect the errors and read the observations behind each result. These existing experiments sit alongside the new research explorers, with their original data and model outputs preserved." }, root);
    var grid = node("div", { class: "legacy-guide-grid" }, root), known = window.SITE && window.SITE.projects;
    ITEMS.forEach(function (item) {
      if (known && !known.some(function (p) { return p.id === item.id; })) return;
      var card = node("a", { class: "legacy-guide-card", href: "#project-" + item.id }, grid);
      node("span", { class: "legacy-guide-label", text: item.label }, card);
      node("h3", { text: item.title }, card);
      node("p", { text: item.text }, card);
      node("span", { class: "legacy-guide-evidence", text: item.evidence }, card);
      node("span", { class: "legacy-guide-action", text: item.action + " →" }, card);
    });
    var more = node("nav", { class: "legacy-guide-more", "aria-label": "More original experiments" }, root);
    [["project-pipelines", "Run the data pipeline"], ["project-rag", "Test retrieval methods"], ["ops", "Explore MLOps and monitoring"]].forEach(function (entry) { node("a", { href: "#" + entry[0], text: entry[1] + " →" }, more); });
    return root;
  }
  window.LegacyLabGuide = { build: build, items: ITEMS };
})();
