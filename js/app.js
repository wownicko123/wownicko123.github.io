/*
  Page shell: routing between views, the parallax background, and sound.

  The site is one HTML file. Each "page" is a view drawn into <main>, chosen
  by the part of the address after the # (for example #about or
  #project-forecasting). The video and the network keep playing underneath
  while views change.
*/
(function () {
  "use strict";

  var S = window.SITE, UI = window.UI, h = UI.h;
  var main = document.getElementById("main");
  var root = document.documentElement;
  var video = document.getElementById("bgVideo");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var net = new window.Network(document.getElementById("net"));
  var BASE_TITLE = "Nick Gardner data science";

  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function html(markup) { var d = document.createElement("div"); d.className = "view"; d.innerHTML = markup; return d; }
  function project(id) { return S.projects.filter(function (p) { return p.id === id; })[0]; }
  function isLab(p) { return /^lab-/.test(p.demo || ""); }
  function tagList(tags) { return tags && tags.length ? '<ul class="tile-tags">' + tags.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul>' : ""; }

  /* ---------- small illustrations for the project tiles ---------- */
  var GLYPH = {
    forecast: '<path d="M4 52 24 45 44 49 64 37 84 41 104 29 124 33"/><path class="gf" opacity=".16" d="M124 33 236 2v34z"/><path class="g" d="M124 33 160 26 198 20 236 14"/>',
    scenario: '<path d="M4 56C70 52 150 44 236 34"/><path class="g" d="M4 56C70 48 150 30 236 8"/><circle class="gf" cx="236" cy="8" r="3.5"/>',
    optimiser: '<path d="M4 66C50 66 76 10 116 10s70 40 120 50"/><path stroke-dasharray="4 4" d="M116 2v66"/><circle class="gf" cx="86" cy="26" r="4.5"/>',
    scorecard: '<rect x="4" y="6" width="110" height="26"/><rect x="126" y="6" width="110" height="26"/><rect x="4" y="40" width="110" height="26"/><rect x="126" y="40" width="110" height="26"/><path class="g" d="M14 24 34 20 54 22 74 14 104 12M136 14 166 20 196 16 226 22M14 58 44 50 74 54 104 46M136 56 166 54 196 48 226 46"/>',
    flow: '<path d="M20 36H220"/><circle cx="20" cy="36" r="6"/><circle cx="70" cy="36" r="6"/><circle cx="120" cy="36" r="6"/><circle cx="170" cy="36" r="6"/><circle cx="220" cy="36" r="6"/><circle class="gf" cx="96" cy="36" r="3.5"/>',
    ai: '<path d="M30 54 80 20 130 46 176 14 214 50M80 20 130 46 110 64 30 54M130 46 214 50"/><circle class="gf" cx="30" cy="54" r="4"/><circle class="gf" cx="80" cy="20" r="4"/><circle class="gf" cx="130" cy="46" r="5"/><circle class="gf" cx="176" cy="14" r="4"/><circle class="gf" cx="214" cy="50" r="4"/><circle class="gf" cx="110" cy="64" r="3"/>',
    validation: '<path d="M4 12H110M4 30H140M4 48H170M4 66H200"/><path class="g" stroke-width="5" d="M116 12H146M146 30H176M176 48H206M206 66H236"/>',
    bakeoff: '<path d="M4 40 60 38 120 40"/><path opacity=".5" d="M120 40 236 62M120 40 236 50M120 40 236 30M120 40 236 40"/><path class="g" d="M120 40 160 32 200 22 236 16"/><circle class="gf" cx="120" cy="40" r="3.5"/>',
    tuning: '<g opacity=".7"><circle cx="20" cy="14" r="3"/><circle cx="60" cy="14" r="3"/><circle cx="100" cy="14" r="3"/><circle cx="140" cy="14" r="3"/><circle cx="180" cy="14" r="3"/><circle cx="220" cy="14" r="3"/><circle cx="20" cy="36" r="3"/><circle cx="60" cy="36" r="3"/><circle cx="100" cy="36" r="3"/><circle cx="180" cy="36" r="3"/><circle cx="220" cy="36" r="3"/><circle cx="20" cy="58" r="3"/><circle cx="60" cy="58" r="3"/><circle cx="100" cy="58" r="3"/><circle cx="140" cy="58" r="3"/><circle cx="180" cy="58" r="3"/><circle cx="220" cy="58" r="3"/></g><circle class="gf" cx="140" cy="36" r="5"/><circle class="g" cx="140" cy="36" r="11"/>',
    chips: '<path d="M4 66H236"/><path opacity=".55" d="M30 62Q125 -14 220 62"/><path d="M130 62Q175 20 220 62"/><path class="g" d="M30 62Q80 8 130 62"/><circle class="gf" cx="30" cy="62" r="3.5"/><circle class="gf" cx="130" cy="62" r="3.5"/><circle class="gf" cx="220" cy="62" r="3.5"/>',
    layoffs: '<path d="M4 66H236"/><path d="M20 66V52M44 66V46M68 66V56M92 66V32M116 66V48M140 66V54M164 66V40M188 66V18M212 66V28"/><path class="g" d="M4 34 44 24 92 42 140 20 188 46 236 36"/><circle class="gf" cx="236" cy="36" r="3.5"/>',
    macro: '<path d="M4 44H236"/><path class="gf" opacity=".16" d="M4 44C40 44 50 4 84 4s60 44 152 38v12C150 56 120 30 84 30S40 44 4 44z"/><path class="g" d="M4 44C40 44 50 16 84 16s60 36 152 30"/>',
    deploy: '<rect x="30" y="6" width="180" height="60" rx="3"/><path d="M30 20H210"/><circle cx="40" cy="13" r="2"/><circle cx="48" cy="13" r="2"/><path class="g" d="M44 54 80 46 116 50 150 36 196 30"/>',
    attention: '<path opacity=".55" d="M20 60 220 12M60 60 220 12M100 60 220 12M140 60 220 12"/><path class="g" d="M180 60 220 12"/><circle cx="20" cy="60" r="4"/><circle cx="60" cy="60" r="4"/><circle cx="100" cy="60" r="4"/><circle cx="140" cy="60" r="4"/><circle class="gf" cx="180" cy="60" r="5"/><circle class="gf" cx="220" cy="12" r="6"/>',
    diffusion: '<path opacity=".5" d="M4 40 24 18 44 52 64 26 84 48 104 30 124 44"/><path class="gf" opacity=".16" d="M124 44 236 14v44z"/><path class="g" d="M124 44C160 40 200 34 236 30"/><path opacity=".6" d="M124 44C160 46 200 50 236 52M124 44C160 34 200 24 236 18"/>',
    agent: '<circle cx="120" cy="36" r="26"/><path class="g" d="M120 10a26 26 0 0 1 22.5 13"/><path class="g" d="M146 18l-3.5 6-6-2.5"/><path d="M20 36H94M146 36H220"/><circle class="gf" cx="120" cy="36" r="5"/><circle cx="20" cy="36" r="4"/><circle cx="220" cy="36" r="4"/><path opacity=".6" d="M108 46 116 38 124 42 134 30"/>',
    classify: '<g opacity=".8"><circle cx="34" cy="20" r="3.5"/><circle cx="62" cy="34" r="3.5"/><circle cx="30" cy="48" r="3.5"/><circle cx="74" cy="14" r="3.5"/><circle cx="88" cy="42" r="3.5"/><circle cx="58" cy="58" r="3.5"/><circle cx="104" cy="22" r="3.5"/></g><path class="g" d="M104 70C112 44 150 40 152 2"/><circle class="gf" cx="176" cy="22" r="3.5"/><circle class="gf" cx="160" cy="50" r="3.5"/><circle class="gf" cx="198" cy="40" r="3.5"/><circle class="gf" cx="212" cy="16" r="3.5"/><circle class="gf" cx="190" cy="60" r="3.5"/><circle class="gf" cx="226" cy="52" r="3.5"/>',
    layers: '<rect x="14" y="12" width="26" height="48" rx="2"/><rect x="64" y="6" width="26" height="60" rx="2"/><rect class="g" x="114" y="6" width="26" height="60" rx="2"/><rect x="164" y="12" width="26" height="48" rx="2"/><path d="M40 36H64M90 36H114M140 36H164M190 36H222"/><path class="g" d="M27 12C27 -4 177 -4 177 12"/><circle class="gf" cx="226" cy="36" r="4"/>',
    causal: '<path d="M37 24 101 50M118 20 112 44M195 26 131 50M44 18H108M132 16H190"/><path class="g" d="M116 62C90 74 50 66 34 32"/><circle cx="32" cy="18" r="8"/><circle cx="120" cy="12" r="8"/><circle cx="202" cy="20" r="8"/><circle class="gf" cx="116" cy="54" r="9"/>',
    rag: '<path d="M10 14H150M10 28H130M10 56H120"/><path class="g" stroke-width="5" d="M10 42H140"/><circle class="g" cx="196" cy="34" r="18"/><path class="g" d="M209 47 228 66"/>'
  };
  function glyph(p) {
    var key = p.glyph || (p.id === "ai-systems" ? "ai" : p.demo) || "flow";
    return '<svg class="tile-glyph" viewBox="0 0 240 72" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (GLYPH[key] || GLYPH.flow) + "</svg>";
  }

  /* ---------- views ---------- */
  function rowLink(title, text, id) {
    return '<li><a class="focus-row" href="#project-' + esc(id) + '"><span class="focus-title">' + esc(title) + '</span><span class="focus-text">' + esc(text) + '</span><span class="focus-go">Open project</span></a></li>';
  }

  function viewHome() {
    var p = S.person;
    var labPicks = ["forecast-frontier", "vision", "vision-frontier"].map(project).filter(Boolean);
    var el = html(
      '<section class="hero wrap">' +
        '<div class="hero-title" id="heroTitle">' +
          '<h1 class="hero-name"><span>' + esc(p.firstName) + '</span><span>' + esc(p.lastName) + '</span></h1>' +
          '<div class="hero-mirror" aria-hidden="true"><span>' + esc(p.firstName) + '</span><span>' + esc(p.lastName) + '</span></div>' +
        '</div>' +
        '<div class="hero-copy">' +
          '<p class="hero-role">Data science, machine learning and AI leadership</p>' +
          '<p class="hero-statement">See how data becomes a decision. Reduce shortages, spot a pedestrian hazard, find reliable evidence and compare investment strategies through working examples.</p>' +
          '<div class="hero-actions"><a class="btn" href="#projects">Explore projects</a><a class="link" href="#leadership">How I lead a team</a></div>' +
        '</div>' +
        '<dl class="hero-facts">' + [{label:'Experience',value:'Working with data since 2010'},{label:'Examples',value:'Public and synthetic data'},{label:'Explore',value:'Forecasting, vision, search and markets'},{label:'Studied',value:'MSc Data Science, First Class'}].map(function (f) { return '<div><dt>' + esc(f.label) + '</dt><dd>' + esc(f.value) + '</dd></div>'; }).join("") + '</dl>' +
        '<p class="hero-hint"><span class="mouse">Move the cursor to pull the network. Click anywhere to send a signal through it.</span><span class="touch">Tap anywhere to send a signal through the network.</span></p>' +
      '</section>' +


      '<section class="band wrap">' +
        '<div class="band-head"><h2 class="section-title">Explore the lab</h2><a class="link" href="#projects">All projects</a></div>' +
        '<ul class="focus-list">' + labPicks.map(function (x) { return rowLink(x.title, x.summary, x.id); }).join("") +
          '<li><a class="focus-row" href="#macro"><span class="focus-title">Macro dashboard</span><span class="focus-text">Money supply, yield-curve inversions, jobs, CPI and PPI, debt and gold, with a recession model scored out of sample.</span><span class="focus-go">Open dashboard</span></a></li>' +
          '<li><a class="focus-row" href="#desk"><span class="focus-title">The agent desk</span><span class="focus-text">A trading desk run as a team of agents, replayed message by message, with a person asked only when it matters.</span><span class="focus-go">Open dashboard</span></a></li>' +
          '<li><a class="focus-row" href="#agent"><span class="focus-title">Trading agents against buy and hold</span><span class="focus-text">A deep momentum network on 33 futures markets and an online-learning agent on four, each tested out of sample against buying and holding.</span><span class="focus-go">Open dashboard</span></a></li>' +
          '<li><a class="focus-row" href="#markets"><span class="focus-title">Markets dashboard</span><span class="focus-text">Buy and hold with a trend filter backtested over 35 years, a swarm of pattern-reading agents, a 1,000-path forecast fan, and every strategy scored against buy and hold.</span><span class="focus-go">Open dashboard</span></a></li>' +
        '</ul>' +
      '</section>' +

      papersBand() +
      '<section class="band wrap" id="legacyLabGuide"></section>' +
      '<section class="band wrap">' + contactCard() + '</section>'
    );
    return { el: el, title: BASE_TITLE, after: function () { if(window.LegacyLabGuide)window.LegacyLabGuide.build(el.querySelector("#legacyLabGuide")); } };
  }

  function contactCard() {
    return '<div class="panel contact-card"><h2>Talk to me about forecasting, machine learning or building AI systems.</h2>' +
      '<p>The quickest way to reach me is LinkedIn. I am based in ' + esc(S.person.location) + '.</p>' +
      '<a class="btn" href="' + esc(S.person.linkedin) + '" target="_blank" rel="noopener">Message me on LinkedIn</a></div>';
  }

  function writingHtml() {
    var w = S.writing;
    if (!w) return "";
    return '<section class="band writing" aria-labelledby="writing-title"><div class="band-head"><h2 class="section-title" id="writing-title">Writing on Medium</h2><a class="link" href="' + esc(w.profile) + '" target="_blank" rel="noopener noreferrer">All my articles ↗</a></div><p class="writing-intro">' + esc(w.intro) + '</p><div class="writing-grid">' + w.articles.map(function (a) {
      return '<a class="writing-card" href="' + esc(a.url) + '" target="_blank" rel="noopener noreferrer"><span class="writing-topic">' + esc(a.topic) + '</span><h3>' + esc(a.title) + '</h3><p>' + esc(a.text) + '</p><span class="writing-date">' + esc(a.date) + ' · Read on Medium ↗</span></a>';
    }).join("") + '</div></section>';
  }
  function researchNav(p) {
    if (p.group !== "forecast" && p.group !== "vision") return "";
    var entries = p.group === "forecast" ? [["forecast-frontier", "Research explorer"], ["forecasting", "Business forecasting"], ["bakeoff", "Historical model test"], ["diffusion", "Forecast diffusion"], ["uncertainty-decisions", "Coverage + stock costs"]] : [["vision", "Draw + generate"], ["vision-frontier", "Vision research explorer"]];
    return '<nav class="research-nav" aria-label="' + (p.group === "forecast" ? 'Forecasting' : 'Computer vision') + ' projects">' + entries.map(function (entry) {
      return '<a href="#project-' + entry[0] + '"' + (p.id === entry[0] ? ' aria-current="page"' : '') + '>' + entry[1] + '</a>';
    }).join("") + '</nav>';
  }
  function viewAbout() {
    var a = S.about;
    var el = html(
      '<div class="page wrap">' +
        '<header class="page-head"><h1>About</h1><p class="lede">' + esc(a.lede) + '</p></header>' +
        '<div class="about-grid">' +
          '<div class="prose">' + a.paragraphs.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join("") +
            '<p><a class="link" href="#career">See the full career</a></p></div>' +
          '<aside class="panel side">' +
            '<div><h2 class="section-title">At a glance</h2><dl class="kv">' + a.glance.map(function (g) { return '<div><dt>' + esc(g.label) + '</dt><dd>' + esc(g.value) + '</dd></div>'; }).join("") + '</dl></div>' +
            '<div><h2 class="section-title">Languages</h2><ul class="chips chips-strong">' + a.languages.map(function (i) { return '<li>' + (S.skillNotes && S.skillNotes[i] ? '<button type="button" class="chip-btn" data-skill="' + esc(i) + '" data-group="Languages">' + esc(i) + '</button>' : esc(i)) + '</li>'; }).join("") + '</ul></div>' +
          '</aside>' +
        '</div>' +
        writingHtml() +
        '<section class="band" style="padding-bottom:0"><div class="band-head"><h2 class="section-title">Toolkit</h2></div>' +
          '<div class="skills">' + a.toolkit.map(function (g) {
            return '<div class="skill-group"><h3>' + esc(g.group) + '</h3><ul class="chips">' + g.items.map(function (i) { return '<li><button type="button" class="chip-btn" data-skill="' + esc(i) + '" data-group="' + esc(g.group) + '">' + esc(i) + '</button></li>'; }).join("") + '</ul></div>';
          }).join("") + '</div><p class="muted small skills-hint">Select any skill for what it is and a short example.</p></section>' +
      '</div>'
    );
    return { el: el, title: "About | Nick Gardner" };
  }

  function viewCareer() {
    var el = html(
      '<div class="page wrap">' +
        '<header class="page-head"><h1>Career</h1><p class="lede">From inventory analyst to managing data science, by way of finance, pricing, insurance and data engineering.</p></header>' +
        '<div class="tl">' + S.career.map(function (co) {
          return '<section class="tl-co"><div class="tl-when">' + esc(co.span) + '</div><div><h2>' + esc(co.company) + ' <span class="tl-place">' + esc(co.place) + '</span></h2>' +
            '<ol class="tl-roles">' + co.roles.map(function (r) {
              return '<li><h3>' + esc(r.title) + '</h3><p class="tl-dates">' + esc(r.dates) + '</p>' + (r.text ? '<p class="tl-text">' + esc(r.text) + '</p>' : "") + '</li>';
            }).join("") + '</ol></div></section>';
        }).join("") + '</div>' +
        '<section class="band" style="padding-bottom:0"><div class="band-head"><h2 class="section-title">Education</h2></div>' +
          '<ul class="edu">' + S.education.map(function (e) {
            return '<li><h3>' + esc(e.title) + '</h3><p class="edu-school">' + esc(e.school) + '</p><p class="edu-dates">' + esc(e.dates) + '</p>' + (e.note ? '<p class="edu-note">' + esc(e.note) + '</p>' : "") + '</li>';
          }).join("") + '</ul></section>' +
      '</div>'
    );
    return { el: el, title: "Career | Nick Gardner" };
  }

  function tile(p) {
    return '<a class="tile" href="#project-' + esc(p.id) + '">' + glyph(p) + '<h2>' + esc(p.title) + '</h2><p>' + esc(p.summary) + '</p>' + tagList(p.tags) + '</a>';
  }
  function linkTile(t) {
    /* A tile opens a page of this site by its route, or another site of mine by its address. */
    return '<a class="tile" href="' + esc(t.href || "#" + t.route) + '">' + glyph(t) + '<h2>' + esc(t.title) + '</h2><p>' + esc(t.summary) + '</p>' + tagList(t.tags) + '</a>';
  }
  function viewProjects() {
    var el = html(
      '<div class="page wrap">' +
        '<header class="page-head"><h1>Projects</h1><p class="lede">What I build and how. Each project connects a technique to a decision, with interactive comparisons, code and clear evidence labels.</p></header>' +
        S.groups.map(function (g) {
          var tiles = S.projects.filter(function (p) { return p.group === g.id; }).map(tile).concat(S.advancedLinks.filter(function (t) { return t.group === g.id; }).map(linkTile));
          return '<section class="group"><div class="band-head"><h2 class="section-title">' + esc(g.title) + '</h2><p class="muted small">' + esc(g.text) + '</p></div><div class="tiles">' + tiles.join("") + '</div></section>';
        }).join("") +
      '</div>'
    );
    return { el: el, title: "Projects | Nick Gardner" };
  }

  /* ---------- frontier research: one explained paper a day, filed by category ---------- */
  var PAPERS = window.PAPERS || { note: "", topics: [], papers: [] };
  var TOPIC_GLYPH = { retrieval: "rag", agents: "agent", "fine-tuning": "tuning", evaluation: "validation", optimisation: "optimiser", "time-series": "forecast", classification: "classify", generative: "diffusion", architectures: "layers", "data-science": "causal", all: "scorecard" };
  var ALL = { id: "all", title: "Every paper by date", text: "The full collection across all categories, newest first." };
  function paperDate(iso) { var d = iso.split("-"); return Number(d[2]) + " " + ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][d[1] - 1] + " " + d[0]; }
  function paperTopic(id) { return id === "all" ? ALL : PAPERS.topics.filter(function (t) { return t.id === id; })[0]; }
  function papersIn(id) { return PAPERS.papers.filter(function (p) { return id === "all" || p.topic === id; }); }
  function paperBy(p) { var a = p.authors || [], n = a.length; return !n ? "" : a[0] + (n === 1 ? "" : n === 2 ? " and " + a[1] : " and " + (n - 1) + " others"); }
  function paperNote() { return '<p class="paper-note"><b>AI-guided.</b> ' + esc(PAPERS.note) + '</p>'; }
  function paperRow(p) {
    return '<li><a class="focus-row" href="papers/' + esc(p.slug) + '/"><span class="focus-title">' + esc(p.title) + '</span><span class="focus-text">' + esc(p.headline) + '. <span class="paper-when">Research by ' + esc(paperBy(p)) + '<br>' + esc(paperTopic(p.topic).title) + ', ' + paperDate(p.date) + '</span></span><span class="focus-go">Open paper</span></a></li>';
  }
  function paperCard(p, showTopic) {
    return '<a class="writing-card" href="papers/' + esc(p.slug) + '/"><span class="writing-topic">' + esc(p.title) + '</span><h3>' + esc(p.headline) + '</h3><p>' + esc(p.summary) + '</p><span class="writing-date">Research by ' + esc(paperBy(p)) + '<br>' + (showTopic ? esc(paperTopic(p.topic).title) + '<br>' : "") + paperDate(p.date) + ' · ' + esc(p.minutes) + ' minutes · interactive</span></a>';
  }
  function topicTile(t) {
    var list = papersIn(t.id), n = list.length;
    return '<a class="tile' + (t.id === "all" ? " tile-wide" : "") + (n ? "" : " tile-waiting") + '" href="#papers-' + esc(t.id) + '">' + glyph({ glyph: TOPIC_GLYPH[t.id] }) + '<h2>' + esc(t.title) + '</h2><p>' + esc(t.text) + '</p>' +
      '<p class="tile-meta"><b>' + (n ? n + (n === 1 ? " paper" : " papers") : "Empty for now") + '</b>' + (n ? '<span>Latest ' + paperDate(list[0].date) + '</span>' : "") + '</p></a>';
  }
  function viewPapers() {
    var el = html(
      '<div class="page wrap">' +
        '<header class="page-head"><h1>Frontier research</h1><p class="lede">The purpose of this page is to keep up with the latest research in AI and data science. Every day it adds one new paper as an interactive page, with the maths, the code and something to try.</p>' + paperNote() + '</header>' +
        (PAPERS.papers.length ? '<section class="group"><div class="band-head"><h2 class="section-title">Latest paper</h2></div><ul class="focus-list">' + paperRow(PAPERS.papers[0]) + '</ul></section>' : "") +
        '<section class="group"><div class="band-head"><h2 class="section-title">Categories</h2><p class="muted small">Choose one to see its papers</p></div><div class="tiles">' + PAPERS.topics.concat([ALL]).map(topicTile).join("") + '</div></section>' +
      '</div>'
    );
    return { el: el, title: "Frontier research | Nick Gardner" };
  }
  function viewPaperTopic(id) {
    var t = paperTopic(id), list = papersIn(id);
    var el = html(
      '<div class="page wrap">' +
        '<a class="back" href="#papers">All categories</a>' +
        '<header class="page-head"><h1>' + esc(t.title) + '</h1><p class="lede">' + esc(t.text) + '</p>' + paperNote() + '</header>' +
        (list.length ? '<div class="writing-grid paper-grid">' + list.map(function (p) { return paperCard(p, id === "all"); }).join("") + '</div>' :
          '<p class="muted">No papers here yet. The category changes from day to day, so the first one is on its way.</p>') +
      '</div>'
    );
    return { el: el, title: t.title + " | Frontier research | Nick Gardner" };
  }
  function papersBand() {
    if (!PAPERS.papers.length) return "";
    return '<section class="band wrap"><div class="band-head"><h2 class="section-title">Frontier research</h2><a class="link" href="#papers">All categories</a></div>' +
      '<p class="paper-intro">Keeping up with the latest research in AI and data science: one new paper a day, as an interactive page.</p>' + paperNote() +
      '<ul class="focus-list">' + PAPERS.papers.slice(0, 3).map(paperRow).join("") + '</ul></section>';
  }

  function sectionsHtml(list) {
    return (list || []).map(function (sec) {
      return '<section><h2 class="section-title">' + esc(sec.heading) + '</h2>' +
        (sec.text ? '<p>' + esc(sec.text) + '</p>' : "") +
        (sec.list ? '<ul>' + sec.list.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join("") + '</ul>' : "") +
        (sec.link ? '<p><a class="link" href="#' + esc(sec.link.route) + '">' + esc(sec.link.label) + '</a></p>' : "") + '</section>';
    }).join("");
  }
  function viewProject(id) {
    var p = project(id);
    if (!p) return viewProjects();
    var i = S.projects.indexOf(p), next = S.projects[(i + 1) % S.projects.length];
    var meta = p.meta || [{ label: "Methods", value: (p.methods || []).join(", ") }];
    var lab = isLab(p);
    var el = html(
      '<article class="page wrap project">' +
        '<a class="back" href="#projects">All projects</a>' +
        '<header class="page-head"><h1>' + esc(p.title) + '</h1><p class="lede">' + esc(p.summary) + '</p></header>' +
        researchNav(p) +
        '<dl class="meta">' + meta.map(function (m) { return '<div><dt>' + esc(m.label) + '</dt><dd>' + esc(m.value) + '</dd></div>'; }).join("") + '</dl>' +
        (p.intro ? '<div class="prose intro">' + p.intro.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join("") + '</div>' : "") +
        (lab ? '<div class="lab" id="demo"></div>' :
          (p.demo ? '<section class="panel demo"><div class="demo-head"><h2 class="section-title">' + esc(p.demoTitle || "Try it") + '</h2><p class="demo-note">' + esc(p.demoNote || "Illustrative demo with synthetic data.") + '</p></div><div id="demo" class="demo-body"></div></section>' : "")) +
        '<div class="project-body">' + sectionsHtml(p.sections) + '</div>' +
        (p.code ? '<figure class="code"><figcaption>' + esc(p.code.caption) + '</figcaption><pre><code>' + esc(p.code.text) + '</code></pre></figure>' : "") +
        '<nav class="next" aria-label="Next project"><div><span>Next project</span><a href="#project-' + esc(next.id) + '">' + esc(next.title) + '</a></div><a class="link" href="#projects">All projects</a></nav>' +
      '</article>'
    );
    return {
      el: el, title: p.title + " | Nick Gardner",
      after: function () {
        var slot = el.querySelector("#demo");
        if (!slot || !p.demo) return;
        if (lab) window.Lab.mount(p.demo, slot, p);
        else window.Demos.mount(p.demo, slot, p);
      }
    };
  }

  function viewLeadership() {
    var L = S.leadership, t = L.team;
    function src(o) { return o.source ? '<span class="role-src">Source: <a href="' + esc(o.url) + '" target="_blank" rel="noopener">' + esc(o.source) + '</a></span>' : ""; }
    var el = html(
      '<div class="page wrap leadership">' +
        '<header class="page-head"><h1>Leadership</h1><p class="lede">' + esc(L.lede) + '</p></header>' +

        '<section class="lead-sec"><h2 class="section-title">' + esc(L.capabilities.heading) + '</h2><p class="lead-text">' + esc(L.capabilities.text) + '</p>' +
          '<ul class="caps">' + L.capabilities.items.map(function (c, i) {
            return '<li><button type="button" class="cap" data-cap="' + i + '" aria-pressed="false"><b>' + esc(c.title) + '</b><span>' + esc(c.text) + '</span><em>' + esc(c.roles) + '</em></button>' + src(c) + '</li>';
          }).join("") + '</ul>' +
          '<p class="muted small">Select a capability to highlight the roles that provide it.</p>' +
        '</section>' +

        '<section class="lead-sec"><h2 class="section-title">' + esc(L.chain.heading) + '</h2><p class="lead-text">' + esc(L.chain.text) + '</p><div id="chainFlow"></div></section>' +

        '<section class="lead-sec" id="rolesSec"><h2 class="section-title">' + esc(t.heading) + '</h2><p class="lead-text">' + esc(t.text) + '</p>' +
          '<dl class="roles">' + t.roles.map(function (r) {
            return '<div data-role="' + esc(r.title) + '"><dt>' + esc(r.title) + '</dt><dd>' + esc(r.text) + '</dd><dd class="role-src">Source: <a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.source) + '</a></dd></div>';
          }).join("") + '</dl><p class="muted small">' + esc(t.rolesNote) + '</p>' +
        '</section>' +

        '<section class="lead-sec"><h2 class="section-title">' + esc(L.models.heading) + '</h2><p class="lead-text">' + esc(L.models.text) + '</p>' +
          '<div class="table-wrap"><table class="data decide"><thead><tr><th scope="col">Structure</th><th scope="col">How it works</th><th scope="col">What it is good at</th><th scope="col">Where it goes wrong</th></tr></thead><tbody>' +
            L.models.table.map(function (r) { return '<tr><th scope="row">' + esc(r.model) + '</th><td>' + esc(r.how) + '</td><td>' + esc(r.good) + '</td><td>' + esc(r.risk) + '</td></tr>'; }).join("") +
          '</tbody></table></div>' +
          L.models.close.map(function (x) { return '<p class="lead-text">' + esc(x) + '</p>'; }).join("") +
          '<p class="lead-text small page-links"><a class="link" href="' + esc(L.models.source.url) + '" target="_blank" rel="noopener">' + esc(L.models.source.label) + '</a><a class="link" href="https://martinfowler.com/articles/data-mesh-principles.html" target="_blank" rel="noopener">Dehghani, Data mesh principles</a></p>' +
        '</section>' +

        '<section class="lead-sec"><h2 class="section-title">' + esc(L.setup.heading) + '</h2><p class="lead-text">' + esc(L.setup.text) + '</p>' +
          '<ol class="setup">' + L.setup.steps.map(function (st) { return '<li><div><b>' + esc(st.title) + '</b><span>' + esc(st.text) + '</span>' + src(st) + '</div></li>'; }).join("") + '</ol>' +
        '</section>' +

        '<section class="lead-sec"><h2 class="section-title">' + esc(L.flow.heading) + '</h2><p class="lead-text">' + esc(L.flow.text) + '</p><div id="leadFlow"></div>' +
          '<p class="lead-text"><a class="link" href="#ops">How the work is run once it is in production: MLOps and AI Ops</a></p></section>' +
      '</div>'
    );
    // selecting a capability lights up the roles that deliver it
    el.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest(".cap");
      if (!b) return;
      var on = b.getAttribute("aria-pressed") !== "true", names = L.capabilities.items[+b.getAttribute("data-cap")].roles.toLowerCase();
      Array.prototype.forEach.call(el.querySelectorAll(".cap"), function (x) { x.setAttribute("aria-pressed", String(on && x === b)); });
      var first = null;
      Array.prototype.forEach.call(el.querySelectorAll(".roles > div"), function (d) {
        var key = d.getAttribute("data-role").toLowerCase(), hit = on && key.split(" and ").some(function (k) { return names.indexOf(k) >= 0; });
        d.classList.toggle("hit", hit); d.classList.toggle("dim", on && !hit);
        if (hit && !first) first = d;
      });
    });
    return {
      el: el, title: "Leadership | Nick Gardner",
      after: function () {
        UI.flow(el.querySelector("#chainFlow"), { flow: { stages: L.chain.stages } });
        UI.flow(el.querySelector("#leadFlow"), { flow: { stages: L.flow.stages } });
      }
    };
  }

  function viewMarkets() {
    var el = html(
      '<div class="page wrap markets">' +
        '<header class="page-head"><h1>Markets</h1><p class="lede">The same discipline applied to liquid futures: S&amp;P 500 and Nasdaq 100 index futures, gold and silver. Correlations, return distributions, and strategies tested on data they were not tuned on.</p>' +
        '<p class="disclaimer">Every simulation now runs to late December 2026: futures to 29 December, currencies to 24 December, end of day. It is not investment advice, and past results say little about future ones.</p></header>' +
        '<p class="lead-text page-links"><a class="link" href="#macro">Macro dashboard</a><a class="link" href="#desk">The agent desk</a><a class="link" href="#agent">Trading agents against buy and hold</a></p>' +
        '<div class="lab" id="marketsRoot"></div>' +
        '<section class="lead-sec gloss-sec"><h2 class="section-title">What the terms mean</h2><div class="glossRoot"></div></section>' +
        '<section class="project-body"><section><h2 class="section-title">Method and data</h2><ul>' +
          '<li>Back-adjusted continuous futures prices from the open-source pysystemtrade project by Rob Carver. Daily returns are the change in the back-adjusted price over the previous actual contract price.</li>' +
          '<li>Correlation needs prices taken at the same moment, so to March 2024 every market is sampled at 20:00 UTC each day. The source files mix closing rows and hourly prints that do not line up across markets, which understates correlation if left uncorrected.</li>' +
          '<li>The sample starts in 2019, the first year all four markets have hourly prints on most days, and ran to March 2024, where that public data ends.</li>' +
          '<li>From 1 April 2024, ES, NQ, gold and silver are daily closes of the nearest contract, originally from Yahoo Finance and taken from public copies on GitHub. From 16 December 2026 ES and NQ follow the cash S&amp;P 500 and Nasdaq 100. Each market closes at its own settlement time, so correlations with the metals may read slightly low from then on.</li>' +
          '<li>Nearest-contract prices jump when one contract replaces the next. That gap is estimated from Treasury bill rates and removed from returns. On 2019 to March 2024, where both sources exist, the corrected returns came out up to about one percentage point a year higher than the original series.</li>' +
          '<li>Forecast fans, futures ratios and the table of latest prices use nearest-contract prices throughout, without that correction.</li>' +
          '<li>Currencies are the Federal Reserve\'s H.10 noon rates for the whole period from 2017.</li>' +
          '<li>The wider set of markets has no free futures history after March 2024, so each one is carried on with the closest public series, less the cost of cash: share indices, exchange rates, bond returns worked out from government yields, and funds that hold oil, gas, copper and grain futures. On 2019 to March 2024 their weekly moves have a correlation of 0.84 to 0.99 with the original futures. Live cattle and lean hogs have no public series and stop in March 2024.</li>' +
          '<li>The code is in lab/prepare_markets.py and lab/markets.py.</li>' +
        '</ul></section></section>' +
      '</div>'
    );
    return { el: el, title: "Markets | Nick Gardner", after: function () { window.Markets.mount(el.querySelector("#marketsRoot")); window.Glossary.mount(el.querySelector(".glossRoot")); } };
  }

  function viewOps() {
    var O = S.ops;
    function tbl(head, rows) {
      return '<div class="table-wrap"><table class="data decide"><thead><tr>' + head.map(function (x) { return '<th scope="col">' + esc(x) + '</th>'; }).join("") + '</tr></thead><tbody>' +
        rows.map(function (r) { return '<tr><th scope="row">' + esc(r[0]) + '</th>' + r.slice(1).map(function (c) { return '<td>' + esc(c) + '</td>'; }).join("") + '</tr>'; }).join("") + '</tbody></table></div>';
    }
    var el = html(
      '<div class="page wrap leadership">' +
        '<header class="page-head"><h1>MLOps and AI Ops</h1><p class="lede">' + esc(O.lede) + '</p></header>' +
        '<section class="lead-sec"><h2 class="section-title">The concepts, animated</h2><p class="lead-text">The core ideas of MLOps, each shown as the flow of work it describes. The names follow <a class="link" href="https://ml-ops.org/" target="_blank" rel="noopener">ml-ops.org</a>. The explanations and the questions are how I use them.</p><div class="lab" id="mlopsRoot"></div></section>' +
        '<section class="lead-sec"><h2 class="section-title">CRISP-ML(Q): the process as a graph</h2><p class="lead-text">The standard process model for machine learning work has six phases, and the Q is the point of it: every phase names its requirements, its risks and how quality is assured before the next one starts. It is drawn as a circle because it is one. Select a phase to read it, or walk a project round and see how often the honest answer is to go back. Phases and tasks follow <a class="link" href="https://ml-ops.org/content/crisp-ml" target="_blank" rel="noopener">ml-ops.org</a>.</p><div id="crispRoot"></div><p class="cq-note">Solid arrows are the forward path. Dashed arrows are the ways back that are open from where the project is now. The routes a project has taken turn gold going forwards and pink going back.</p></section>' +
        '<section class="lead-sec"><h2 class="section-title">The principles, each one to try</h2><p class="lead-text">The rest of the <a class="link" href="https://ml-ops.org/content/mlops-principles" target="_blank" rel="noopener">MLOps principles</a>, each as something you can change and watch respond.</p><div class="lab" id="mlops2Root"></div></section>' +
        '<section class="lead-sec"><h2 class="section-title">Three lifecycles, one system</h2><p class="lead-text">' + esc(O.intro) + '</p>' +
          O.cycles.map(function (c, i) { return '<h3 class="lead-sub">' + esc(c.heading) + '</h3><p class="lead-text muted">' + esc(c.text) + '</p><div id="cycle' + i + '"></div>'; }).join("") +
        '</section>' +
        '<section class="lead-sec"><h2 class="section-title">' + esc(O.gates.heading) + '</h2><p class="lead-text">' + esc(O.gates.text) + '</p>' +
          tbl(["", "Software asks", "Data asks", "Model asks"], O.gates.table.map(function (r) { return [r.gate, r.software, r.data, r.model]; })) + '</section>' +
        '<section class="lead-sec"><h2 class="section-title">' + esc(O.compare.heading) + '</h2><p class="lead-text">' + esc(O.compare.text) + '</p>' +
          tbl(["", "MLOps: a predictive model", "AI Ops: a language-model system"], O.compare.table.map(function (r) { return [r.row, r.ml, r.ai]; })) + '</section>' +
        '<section class="lead-sec"><h2 class="section-title">' + esc(S.aiChoices.heading) + '</h2><p class="lead-text">' + esc(S.aiChoices.text) + '</p>' +
          tbl(["Approach", "Use it when", "Watch out for"], S.aiChoices.table.map(function (r) { return [r.approach, r.when, r.watch]; })) +
          '<h3 class="lead-sub">Inside a RAG pipeline</h3><div id="ragFlow"></div>' +
          '<p class="lead-text">' + esc(S.aiChoices.close) + ' <a class="link" href="#project-rag">Try the retrieval demo</a></p></section>' +
        '<section class="lead-sec"><h2 class="section-title">' + esc(O.ladder.heading) + '</h2><p class="lead-text">' + esc(O.ladder.text) + '</p>' +
          '<ol class="ladder">' + O.ladder.steps.map(function (st) { return '<li><h3>' + esc(st.title) + '</h3><p>' + esc(st.text) + '</p></li>'; }).join("") + '</ol></section>' +
        '<section class="lead-sec"><h2 class="section-title">' + esc(O.monitor.heading) + '</h2><p class="lead-text">' + esc(O.monitor.text) + '</p><div class="lab" id="opsMonitor"></div></section>' +
        '<section class="lead-sec"><h2 class="section-title">' + esc(O.evidence.heading) + '</h2>' +
          '<ol class="review">' + O.evidence.items.map(function (it) {
            var pr = project(it.project);
            return '<li><span>' + esc(it.text) + '</span>' + (pr ? '<a class="link" href="#project-' + esc(pr.id) + '">' + esc(pr.title) + '</a>' : "") + '</li>';
          }).join("") + '</ol></section>' +
        '<section class="lead-sec"><h2 class="section-title">' + esc(S.modelReview.heading) + '</h2>' +
          '<ol class="review">' + S.modelReview.items.map(function (it) {
            var pr = it.project && project(it.project);
            return '<li><span>' + esc(it.text) + '</span>' + (pr ? '<a class="link" href="#project-' + esc(pr.id) + '">' + esc(pr.title) + '</a>' : "") + '</li>';
          }).join("") + '</ol></section>' +
      '</div>'
    );
    return {
      el: el, title: "MLOps and AI Ops | Nick Gardner",
      after: function () {
        O.cycles.forEach(function (c, i) { UI.flow(el.querySelector("#cycle" + i), { flow: { stages: c.stages } }); });
        UI.flow(el.querySelector("#ragFlow"), { flow: { stages: S.aiChoices.stages } });
        window.LazyLabs.mount(el.querySelector("#opsMonitor"), function(slot){window.Ops.mount(slot);}, "Monitor changes in a running model");
        window.MLOps.mount(el.querySelector("#mlopsRoot"));
        window.LazyLabs.mount(el.querySelector("#crispRoot"), function(slot){window.MLOps2.crisp(slot);}, "Explore the six phases of a model project");
        window.LazyLabs.mount(el.querySelector("#mlops2Root"), function(slot){window.MLOps2.principles(slot);}, "Try the MLOps principles");
      }
    };
  }

  function viewAgent() {
    var G = S.agent;
    var el = html(
      '<div class="page wrap markets">' +
        '<a class="back" href="#markets">Markets</a>' +
        '<header class="page-head"><h1>Trading agents against buy and hold</h1><p class="lede">Two learning agents, each tested out of sample against simply buying and holding. First a deep momentum network trading 33 futures markets over nearly twenty-two years, then an online-learning agent on four markets, replayed decision by decision.</p><p class="disclaimer">' + esc(G.note) + '</p></header>' +
        '<section class="lead-sec"><h2 class="section-title">A deep momentum agent on 33 markets</h2><p class="lead-text">An LSTM reads each market\'s recent trend and outputs a position between fully short and fully long. It is trained to maximise return per unit of risk after trading costs, not to forecast prices. Equities, bonds, currencies, metals, energy and agricultural futures, 2005 to December 2026. Two of the 33, cattle and hogs, stop in March 2024.</p></section>' +
        '<div class="lab" id="deepRoot"></div>' +
        '<section class="lead-sec"><h2 class="section-title">An online-learning agent on four markets</h2><p class="lead-text">' + esc(G.lede) + '</p></section>' +
        '<div class="lab" id="agentRoot"></div>' +
        '<section class="lead-sec gloss-sec"><h2 class="section-title">What the terms mean</h2><div class="glossRoot"></div></section>' +
        '<section class="project-body"><section><h2 class="section-title">How the online agent is built</h2><ul>' + G.design.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") +
          '<li>The code is in lab/agent.py. The deep momentum agent is in lab/deepmom.py.</li></ul></section></section>' +
      '</div>'
    );
    return { el: el, title: "Trading agents against buy and hold | Nick Gardner", after: function () { window.Agent.deep(el.querySelector("#deepRoot")); window.LazyLabs.mount(el.querySelector("#agentRoot"), function(slot){window.Agent.mount(slot, G.flow);}, "Replay the online-learning trading agent"); window.Glossary.mount(el.querySelector(".glossRoot")); } };
  }

  function viewDesk() {
    var G = S.desk;
    var el = html(
      '<div class="page wrap markets">' +
        '<a class="back" href="#markets">Markets</a>' +
        '<header class="page-head"><h1>The agent desk</h1><p class="lede">' + esc(G.lede) + '</p><p class="disclaimer">' + esc(G.note) + '</p></header>' +
        '<section id="deskWinnersRoot" tabindex="-1"></section><section id="deskWinnerReplay" class="lab" tabindex="-1" hidden></section>' +
        '<nav class="research-jumps" aria-label="Agent desk sections"><a href="#" data-desk-jump="deskWinnersRoot">Buy-and-hold winners</a><a href="#" data-desk-jump="deskRoot">Watch the desk</a><a href="#" data-desk-jump="deskResearchRoot">Test the new candidate</a></nav>' +
        '<div class="lab" id="deskRoot"></div>' +
        '<section id="deskResearchRoot" tabindex="-1"></section>' +
        '<section class="lead-sec gloss-sec"><h2 class="section-title">What the terms mean</h2><div class="glossRoot"></div></section>' +
        '<p class="lead-text page-links"><a class="link" href="#agent">The agent behind the desk, in full</a><a class="link" href="#project-ai-systems">The same pattern for an AI assistant</a></p>' +
      '</div>'
    );
    return { el: el, title: "The agent desk | Nick Gardner", after: function () { window.Desk.mount(el.querySelector("#deskRoot"));
      var replayReady=false,pendingWinner=null,replayRoot=el.querySelector("#deskWinnerReplay");
      function showWinner(id){pendingWinner=id;replayRoot.hidden=false;function choose(){if(!replayRoot.isConnected)return;var pick=replayRoot.querySelector("#wn-pick");if(pick){pick.value=pendingWinner;pick.dispatchEvent(new Event("change",{bubbles:true}));}replayRoot.scrollIntoView({behavior:reduce.matches?"auto":"smooth",block:"start"});replayRoot.focus({preventScroll:true});}if(!replayReady){replayReady=true;window.Winners.mount(replayRoot).then(choose);}else choose();}
      if(window.DeskWinners)window.DeskWinners.build(el.querySelector("#deskWinnersRoot"),{onSelect:showWinner});
      if(window.DeskResearch)window.LazyLabs.mount(el.querySelector("#deskResearchRoot"), function(slot){window.DeskResearch.mount(slot);}, "Compare the fixed trading candidates and costs"); el.querySelectorAll("[data-desk-jump]").forEach(function(link){link.addEventListener("click",function(event){event.preventDefault();var target=el.querySelector("#"+link.dataset.deskJump);if(target){window.LazyLabs.load(target);target.scrollIntoView({behavior:reduce.matches?"auto":"smooth",block:"start"});target.focus({preventScroll:true});}});}); window.Glossary.mount(el.querySelector(".glossRoot")); } };
  }

  function viewMacro() {
    var G = S.macro;
    var el = html(
      '<div class="page wrap markets">' +
        '<header class="page-head"><h1>Macro</h1><p class="lede">' + esc(G.lede) + '</p><p class="disclaimer">' + esc(G.note) + '</p></header>' +
        '<div class="lab" id="macroRoot"></div>' +
      '</div>'
    );
    return { el: el, title: "Macro | Nick Gardner", after: function () { window.Macro.mount(el.querySelector("#macroRoot")); } };
  }

  function viewContact() {
    var el = html('<div class="page wrap"><header class="page-head"><h1>Contact</h1></header>' + contactCard() + '</div>');
    return { el: el, title: "Contact | Nick Gardner" };
  }

  /* ---------- routing ---------- */
  var routes = { home: viewHome, about: viewAbout, career: viewCareer, projects: viewProjects, markets: viewMarkets, macro: viewMacro, desk: viewDesk, agent: viewAgent, ops: viewOps, leadership: viewLeadership, contact: viewContact, papers: viewPapers };
  var ORDER = ["home", "about", "career", "projects", "markets", "macro", "ops", "leadership", "contact", "papers"];
  var NAV_FOR = { agent: "markets", desk: "markets" };
  var WALL = { home: 0, markets: 0.5, macro: 0.5, agent: 0.5, desk: 0.45 };
  var state = { route: null };
  var heroTitle = null;

  function isTopic(r) { return r.indexOf("papers-") === 0 && !!paperTopic(r.slice(7)); }
  function known(r) { return !!routes[r] || isTopic(r) || (r.indexOf("project-") === 0 && !!project(r.slice(8))); }
  function fromHash() {
    var r = "";
    try { r = decodeURIComponent(window.location.hash.replace(/^#/, "")); } catch (e) {}
    if (r === "project-economics") r = "project-scenarios";                     // the project's earlier address
    return r;
  }
  /* The menu scrolls sideways on narrow screens: bring the current item into view. */
  function showCurrent() {
    var nav = document.querySelector(".nav"), a = nav && nav.querySelector("[aria-current]");
    if (a) nav.scrollLeft += a.getBoundingClientRect().right - nav.getBoundingClientRect().right + 40;
  }
  function go(route, first) {
    if (!known(route)) route = "home";
    if (route === state.route) return;
    state.route = route;
    if(window.LazyLabs)window.LazyLabs.cleanup();
    window.Demos.cleanup();
    window.Markets.cleanup();
    window.Agent.cleanup();
    window.Ops.cleanup();
    window.Orchestra.cleanup();
    window.Desk.cleanup();
    window.Fan.cleanup();
    window.Swarm.cleanup();
    window.Patterns.cleanup();
    window.Collapse.cleanup();
    window.Momentum.cleanup();
    window.Winners.cleanup();
    window.Team.cleanup();
    window.Disloc.cleanup();
    window.Lakehouse.cleanup();
    window.MLOps2.cleanup();
    window.Pipes.cleanup();
    window.MLOps.cleanup();
    window.Lab.cleanup();
    [window.DigitLab, window.ForecastFrontier, window.VisionFrontier, window.OfficialForecast, window.DecisionLab, window.DrivingLab, window.ForecastWalkthrough, window.DemoPlayback, window.TimelinePlayer, window.YieldExplorer, window.RetrievalWalkthrough, window.DeskResearch, window.DeskWinners, window.RealDrivingLab, window.ForecastComparison, window.ScenarioPlayer, window.GuidedTour, window.ConceptExplainer].forEach(function (module) { if (module && module.cleanup) module.cleanup(); });
    closeSkill();
    var v = routes[route] ? routes[route]() : isTopic(route) ? viewPaperTopic(route.slice(7)) : viewProject(route.slice(8));
    main.textContent = "";
    main.appendChild(v.el);
    heroTitle = v.el.querySelector("#heroTitle");
    document.title = v.title;
    var navKey = route.indexOf("project-") === 0 ? "projects" : isTopic(route) ? "papers" : (NAV_FOR[route] || route);
    Array.prototype.forEach.call(document.querySelectorAll(".nav a"), function (a) {
      if (a.getAttribute("data-route") === navKey) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    showCurrent();
    par.routeTarget = Math.max(0, ORDER.indexOf(navKey)) / (ORDER.length - 1);
    par.dimBase = route === "home" ? 0.3 : 0.62;
    par.wallBase = WALL[route] != null ? WALL[route] : 0.6;
    par.home = route === "home";
    window.scrollTo(0, 0);
    par.scroll = par.ss = 0;
    if (!first) { try { main.focus({ preventScroll: true }); } catch (e) { main.focus(); } }
    if (v.after) v.after();
    if(window.GuidedTour && route!=="home"){var demoRoot=v.el.querySelector("#demo,#marketsRoot,#deskRoot,#agentRoot,#macroRoot,#mlopsRoot,#chainFlow"),header=v.el.querySelector(".page-head");if(demoRoot&&header&&window.GUIDED_TOUR_CONTENT&&(window.GUIDED_TOUR_CONTENT[route]||window.GUIDED_TOUR_CONTENT[route.replace(/^project-/,"")])){var tour=document.createElement("section");tour.className="guided-tour-slot";(route==="project-vision-frontier"?v.el.querySelector(".real-footage-slot")||header:header).insertAdjacentElement("afterend",tour);window.GuidedTour.build(tour,{id:route,labRoot:demoRoot});}}
    if(window.ConceptExplainer)window.ConceptExplainer.observe(v.el);
  }
  window.addEventListener("hashchange", function () {
    var r = fromHash();
    if (r === "" || known(r)) go(r || "home");
  });
  // Follow in-page links directly as well, in case the address bar can't change
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    var r = a.getAttribute("href").slice(1);
    if (!known(r)) return;
    e.preventDefault();
    go(r);
    try { if (fromHash() !== r) window.location.hash = r; } catch (err) {}
  });

  /* ---------- parallax ---------- */
  var par = { tx: 0, ty: 0, x: 0, y: 0, scroll: 0, ss: 0, routeTarget: 0, r: 0, dimBase: 0.3, dim: -1, wallBase: 0, home: true };
  var wall = new window.Wall(document.getElementById("wall"));

  /* ---------- skill cards ---------- */
  var skillDialog = document.getElementById("skillDialog");
  function closeSkill() { if (skillDialog && skillDialog.open) skillDialog.close(); }
  function openSkill(name, group) {
    var n = (S.skillNotes || {})[name];
    if (!n || !skillDialog) return;
    document.getElementById("skillGroup").textContent = group || "";
    document.getElementById("skillTitle").textContent = name;
    document.getElementById("skillWhat").textContent = n.what;
    document.getElementById("skillExample").textContent = n.example;
    var see = document.getElementById("skillSee");
    see.textContent = "";
    if (n.see && known(n.see)) {
      var a = document.createElement("a");
      a.className = "link"; a.href = "#" + n.see; a.textContent = "See it used on this site";
      see.appendChild(a);
    }
    if (skillDialog.showModal) skillDialog.showModal(); else skillDialog.setAttribute("open", "");
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-skill]");
    if (b) { openSkill(b.getAttribute("data-skill"), b.getAttribute("data-group")); return; }
    if (e.target === skillDialog || (e.target.closest && e.target.closest("#skillClose"))) closeSkill();
    else if (skillDialog && skillDialog.open && e.target.closest && e.target.closest("#skillSee a")) closeSkill();
  });
  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") return;
    par.tx = e.clientX / window.innerWidth - 0.5;
    par.ty = e.clientY / window.innerHeight - 0.5;
    net.setPointer(e.clientX, e.clientY, true);
  }, { passive: true });
  document.addEventListener("pointerleave", function () { net.setPointer(0, 0, false); });
  window.addEventListener("blur", function () { net.setPointer(0, 0, false); });
  window.addEventListener("pointerdown", function (e) { net.pulse(e.clientX, e.clientY, 1); }, { passive: true });
  window.addEventListener("scroll", function () { par.scroll = window.scrollY || 0; }, { passive: true });
  window.addEventListener("resize", function () { net.resize(); wall.resize(); });

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function frame(now) {
    var still = reduce.matches;
    par.x += ((still ? 0 : par.tx) - par.x) * 0.06;
    par.y += ((still ? 0 : par.ty) - par.y) * 0.06;
    par.ss += (par.scroll - par.ss) * (still ? 1 : 0.14);
    par.r += (par.routeTarget - par.r) * (still ? 1 : 0.045);

    // the video is larger than the screen; slide it inside that slack
    var maxX = window.innerWidth * 0.062, maxY = window.innerHeight * 0.08;
    var vx = clamp((-par.x * 0.9 - (par.r - 0.5) * 1.0) * maxX, -maxX, maxX);
    var vy = clamp((-par.y * 0.5 + 0.45 - Math.min(par.ss / 2200, 1) * 0.95) * maxY, -maxY, maxY);
    video.style.transform = "translate3d(" + vx.toFixed(2) + "px," + vy.toFixed(2) + "px,0)";

    if (heroTitle) {
      heroTitle.style.transform = "translate3d(" + (par.x * 14).toFixed(2) + "px," + (par.ss * 0.24 + par.y * 8).toFixed(2) + "px,0)";
      heroTitle.style.opacity = clamp(1 - par.ss / 560, 0, 1).toFixed(3);
    }
    var dim = clamp(par.dimBase + Math.min(par.ss / 700, 1) * 0.34, 0, 0.8);
    if (Math.abs(dim - par.dim) > 0.004) { par.dim = dim; root.style.setProperty("--dim", dim.toFixed(3)); }

    // analytics wall: hidden behind the hero, fades in as the page scrolls or on inner pages
    wall.setParallax(par.x, par.y, par.ss);
    wall.setAlpha(par.home ? clamp((par.ss - 240) / 500, 0, 1) * 0.6 : par.wallBase);
    wall.frame(now);
    net.setParallax(par.x, par.y, par.ss);
    net.setEnergy(sound.level(now));
    net.frame(now);
    window.requestAnimationFrame(frame);
  }
  function applyMotion() {
    net.setReduced(reduce.matches);
    wall.setReduced(reduce.matches);
    if (reduce.matches || document.hidden || (navigator.connection && navigator.connection.saveData)) { try { video.pause(); } catch (e) {} }
    else { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
  }
  if (reduce.addEventListener) reduce.addEventListener("change", applyMotion);
  document.addEventListener("visibilitychange", applyMotion);

  /* ---------- sound ---------- */
  var sound = (function () {
    var btn = document.getElementById("soundBtn"), label = document.getElementById("soundLabel");
    var audio = null, ctx = null, analyser = null, bins = null, on = false, level = 0, slow = 0, lastBeat = 0, fade = null;

    function setState(pressed, text, title) {
      btn.setAttribute("aria-pressed", String(pressed));
      label.textContent = text;
      btn.title = title;
    }
    // A playlist. Each track plays through, then the next one starts, and the list repeats.
    // A file that is not there is dropped from the list. If none is there, the ambient
    // track that ships with the site loops instead.
    var PLAYLIST = ["assets/music.mp3", "assets/music-2.mp3", "assets/music-3.mp3"], FALLBACK = "assets/ambient.mp3", queue = PLAYLIST.slice(), at = 0, fellBack = false;
    function start(refused) {
      var p = audio.play();
      if (p && p.catch) p.catch(function (e) { if (e && e.name === "NotAllowedError") { on = false; setState(false, "Sound off", "Play background music"); if (refused) refused(); } });
    }
    function load(i) { at = i; audio.src = queue[at]; if (on) start(); }
    function missing() {
      queue.splice(at, 1);
      if (!queue.length) {
        if (fellBack) { on = false; setState(false, "No music file", "Add a track at assets/music.mp3 to turn on sound"); return; }
        fellBack = true; queue = [FALLBACK];
      }
      load(at % queue.length);
    }
    function next() { if (queue.length === 1) { audio.currentTime = 0; start(); } else load((at + 1) % queue.length); }
    function fadeTo(target, done) {
      clearInterval(fade);
      fade = setInterval(function () {
        var v = audio.volume + (target > audio.volume ? 0.05 : -0.05);
        if ((target > audio.volume && v >= target) || (target <= audio.volume && v <= target)) { audio.volume = target; clearInterval(fade); if (done) done(); }
        else audio.volume = clamp(v, 0, 1);
      }, 40);
    }
    function wire() {
      // The analyser lets the network react to the bass. It only works when the
      // page is served over http(s); opened straight from disk, plain playback is used.
      if (ctx || !/^https?:$/.test(window.location.protocol)) return;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
        var src = ctx.createMediaElementSource(audio);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.75;
        src.connect(analyser);
        analyser.connect(ctx.destination);
        bins = new Uint8Array(analyser.frequencyBinCount);
      } catch (e) { analyser = null; }
    }
    function ensure() {
      if (audio) return;
      audio = new Audio(queue[at]);
      audio.addEventListener("error", missing);
      audio.addEventListener("ended", next);
    }
    function turnOff() {
      on = false;
      setState(false, "Sound off", "Play background music");
      fadeTo(0, function () { audio.pause(); });
    }
    function turnOn(refused) {
      ensure();
      wire();
      if (ctx && ctx.state === "suspended") ctx.resume();
      audio.volume = 0;
      on = true;
      setState(true, "Sound on", "Pause background music");
      start(refused);
      fadeTo(0.7);
      announce();
    }

    // One page plays at a time. The Hire/Fire index lives on this same address and has its own
    // music, and a visitor may have both open. Whichever page starts playing says so through
    // storage, which every other open page of this site hears, and they go quiet. Switching
    // the music off anywhere switches it off everywhere, because that choice is shared too.
    var ME = Math.random().toString(36).slice(2), LIVE = "ng-sound-playing";
    function announce() { try { window.localStorage.setItem(LIVE, ME + ":" + Date.now()); } catch (e) {} }
    function giveWay() {
      if (!on) return;
      on = false;
      setState(false, "Sound off", "Music is playing in another tab. Press to play it here instead");
      fadeTo(0, function () { audio.pause(); });
    }
    window.addEventListener("storage", function (e) {
      if (e.key === LIVE && e.newValue && e.newValue.indexOf(ME + ":") !== 0) giveWay();
      if (e.key === KEY && e.newValue === "off" && on) turnOff();
    });
    // Leaving for another page stops the music; coming back with the Back button picks it up again.
    window.addEventListener("pagehide", function () { if (audio) audio.pause(); });
    window.addEventListener("pageshow", function (e) {
      if (!e.persisted || !on) return;
      if (wanted()) { start(); announce(); } else turnOff();
    });

    // The music starts by itself. Browsers only let a page make sound once the visitor has
    // touched it, so the page tries straight away and, if that is refused, starts on the first
    // click, tap or key press anywhere. The Sound button is always the visitor's own choice:
    // pressing it ends the automatic start, and switching the music off is remembered on this
    // device, so the page stays quiet on their next visit until they switch it back on.
    var chose = false, GESTURES = ["pointerup", "touchend", "click", "keydown"], KEY = "ng-sound";
    function wanted() { try { return window.localStorage.getItem(KEY) !== "off"; } catch (e) { return true; } }
    function remember(v) { try { if (v) window.localStorage.removeItem(KEY); else window.localStorage.setItem(KEY, "off"); } catch (e) {} }
    function arm() { GESTURES.forEach(function (g) { window.addEventListener(g, onGesture, true); }); }
    function disarm() { GESTURES.forEach(function (g) { window.removeEventListener(g, onGesture, true); }); }
    function onGesture(e) {
      if (e.target && btn.contains(e.target)) return;             // the Sound button speaks for itself
      disarm();
      if (chose) return;
      if (on) { wire(); if (ctx && ctx.state === "suspended") ctx.resume(); return; }   // already playing: let the network hear it
      turnOn(arm);                                                 // refused again: wait for the next touch
    }
    function autoStart() {
      if (!wanted()) return;
      ensure();
      audio.volume = 0;
      var p = audio.play();
      if (p && p.then) p.then(function () {
        if (chose) { if (!on) audio.pause(); return; }
        if (on) return;
        on = true;
        setState(true, "Sound on", "Pause background music");
        fadeTo(0.7);
        announce();
      }).catch(function () {});
      btn.title = "Music starts with your first click, tap or key press";
      arm();
    }
    btn.addEventListener("click", function () {
      chose = true;
      disarm();
      if (on) { remember(false); turnOff(); } else { remember(true); turnOn(); }
    });
    autoStart();
    return {
      level: function (now) {
        if (!on || !analyser) { level *= 0.94; return level; }
        analyser.getByteFrequencyData(bins);
        var bass = 0;
        for (var i = 1; i < 8; i++) bass += bins[i];
        bass /= 7 * 255;
        level += (bass - level) * 0.3;
        slow += (bass - slow) * 0.03;
        if (bass > slow * 1.22 && bass > 0.42 && now - lastBeat > 420 && !reduce.matches) {
          lastBeat = now;
          net.pulse(Math.random() * window.innerWidth, Math.random() * window.innerHeight, 0.55);
        }
        return level * 0.9;
      }
    };
  })();

  /* ---------- start ---------- */
  try { window.history.scrollRestoration = "manual"; } catch (e) {}
  applyMotion();
  go(fromHash() || "home", true);
  window.requestAnimationFrame(frame);
})();
