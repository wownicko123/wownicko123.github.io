/* Mount independent, expensive labs only when the reader approaches them. */
(function () {
  'use strict';
  var pending = [];
  function mount(root, build, label) {
    if (!root) return;
    var alive = true, started = false, observer;
    var card = document.createElement('div'); card.className = 'lazy-lab';
    var text = document.createElement('p'); text.textContent = label || 'Interactive demonstration';
    var note = document.createElement('p'); note.textContent = 'Loads as you approach. You can also open it now.';
    var button = document.createElement('button'); button.type = 'button'; button.textContent = 'Load interactive demo';
    card.appendChild(text); card.appendChild(note); card.appendChild(button); root.appendChild(card);
    root.dataset.lazyState = 'waiting';
    function dispose() { alive = false; if (observer) observer.disconnect(); button.removeEventListener('click', start); }
    function start() {
      if (!alive || started || !root.isConnected) return;
      started = true; if (observer) observer.disconnect();
      var focus = document.activeElement === button;
      card.remove(); root.dataset.lazyState = 'loaded';
      if (focus) { root.tabIndex = -1; root.focus({preventScroll:true}); }
      build(root);
    }
    button.addEventListener('click', start);
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(function (entries) {
        if (entries.some(function (entry) { return entry.isIntersecting; })) start();
      }, {rootMargin:'350px 0px', threshold:0}); observer.observe(root);
    } else start();
    var entry = {root:root, start:start, dispose:dispose}; pending.push(entry);
    return entry;
  }
  function load(root) { pending.forEach(function (entry) { if (entry.root === root) entry.start(); }); }
  function cleanup() { pending.forEach(function (entry) { entry.dispose(); }); pending=[]; }
  window.LazyLabs = {mount:mount, load:load, cleanup:cleanup};
}());
