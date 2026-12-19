/* Named, reproducible parameter tours. Every scenario calls the existing lab controls. */
(function () {
  'use strict';
  var instances = [], serial = 0;
  function el(tag, attrs, children) { var node = document.createElement(tag); Object.keys(attrs || {}).forEach(function (key) { if (key === 'text') node.textContent = attrs[key]; else node.setAttribute(key, attrs[key]); }); (children || []).forEach(function (child) { node.appendChild(child); }); return node; }
  function build(host, options) {
    options = options || {};
    if (!host || !Array.isArray(options.scenarios) || !options.scenarios.length) return null;
    if (host._scenarioPlayer) host._scenarioPlayer.dispose();
    var scenarios = options.scenarios, index = 0, playing = false, timer = null, generation = 0, disposed = false, auto = null, applying = false;
    var duration = Math.max(1500, Math.min(20000, Number(options.duration) || 5000)), uid = 'scenario-tour-' + (++serial);
    var root = el('section', {class:'sp-player', 'aria-label':(options.label || 'Parameter scenarios') + ' controls', 'data-scenario-index':'0'});
    var title = el('strong', {class:'sp-title', text:options.label || 'Watch the assumptions change'}), subtitle = el('span', {class:'sp-subtitle', text:'Named examples change the real controls below.'});
    root.appendChild(el('div', {class:'sp-heading'}, [title, subtitle]));
    var play = el('button', {type:'button', class:'sp-play', 'aria-pressed':'false', text:'Play scenarios'}), previous = el('button', {type:'button', text:'Previous', 'aria-label':'Previous parameter scenario'}), next = el('button', {type:'button', text:'Next', 'aria-label':'Next parameter scenario'});
    var choice = el('select', {id:uid, 'aria-label':(options.label || 'Parameter') + ' scenario'});
    scenarios.forEach(function (scenario, i) { choice.appendChild(el('option', {value:i, text:(i + 1) + '. ' + scenario.title})); });
    var tools = el('div', {class:'sp-controls'}, [play, previous, next, el('label', {for:uid, class:'sp-choice'}, [el('span', {text:'Scenario'}), choice])]);root.appendChild(tools);
    var note = el('p', {class:'sp-note'}), status = el('p', {class:'sp-status', role:'status', 'aria-live':'polite'});root.appendChild(note);root.appendChild(status);host.appendChild(root);
    function render() {
      if (disposed) return;
      root.dataset.scenarioIndex = String(index);root.dataset.playing = String(playing);root.dataset.scenarioTitle = scenarios[index].title;
      choice.value = index;play.textContent = playing ? 'Pause scenarios' : 'Play scenarios';play.setAttribute('aria-pressed', String(playing));
      note.textContent = scenarios[index].note || '';
      status.textContent = (index + 1) + ' / ' + scenarios.length + ' · ' + (playing ? 'Playing · ' + (duration / 1000) + ' seconds per scenario' : 'Paused · adjust any control or choose another scenario');
    }
    function pause() { playing = false; generation++;clearTimeout(timer);timer = null;render(); }
    function manualPause() { if (auto) auto.userPause();pause(); }
    function applyScenario(nextIndex) {
      var mine = ++generation;index = (nextIndex + scenarios.length) % scenarios.length;render();var result;
      applying = true;
      try { result = scenarios[index].apply(); }
      catch (error) { applying = false;pause();status.textContent = 'This example could not update. The original lab controls remain available.';return Promise.resolve(false); }
      applying = false;
      return Promise.resolve(result).then(function () { return !disposed && mine === generation; }, function () { if (!disposed && mine === generation) { pause();status.textContent = 'This example could not update. The original lab controls remain available.'; }return false; });
    }
    function schedule() {
      clearTimeout(timer);var mine = generation;
      timer = setTimeout(function () {
        timer = null;if (disposed || !host.isConnected || !playing || mine !== generation || document.hidden || auto && !auto.canRun()) { pause();return; }
        applyScenario(index + 1).then(function (ok) { if (ok && playing) schedule(); });
      }, duration);
    }
    function start(manual) {
      if (disposed || !host.isConnected) return;
      if (manual && auto) auto.userPlay();playing = true;generation++;render();
      if (manual) applyScenario(index).then(function (ok) { if (ok && playing) schedule(); });else schedule();
    }
    function select(nextIndex) { manualPause();return applyScenario(Math.max(0, Math.min(scenarios.length - 1, Number(nextIndex) || 0))); }
    play.addEventListener('click', function () { if (playing) manualPause();else start(true); });
    previous.addEventListener('click', function () { manualPause();applyScenario(index - 1); });next.addEventListener('click', function () { manualPause();applyScenario(index + 1); });
    choice.addEventListener('change', function () { select(Number(choice.value)); });
    var scope = options.controlsScope || host.parentNode;
    function inspect(event) {
      if (disposed || applying || !event.isTrusted || root.contains(event.target)) return;
      if (event.type === 'click' && !event.target.closest('input,select,button,canvas,.plot')) return;
      manualPause();
    }
    if (scope) ['input','change','click'].forEach(function (name) { scope.addEventListener(name, inspect, true); });
    var api = {root:root, play:function(){start(true);}, pause:manualPause, select:select, getState:function(){return {index:index,title:scenarios[index].title,playing:playing};}, dispose:function(){
      if (disposed) return;disposed = true;generation++;clearTimeout(timer);timer = null;if (auto) auto.dispose();
      if (scope) ['input','change','click'].forEach(function(name){scope.removeEventListener(name,inspect,true);});root.remove();host._scenarioPlayer = null;
      var at = instances.indexOf(api);if (at >= 0) instances.splice(at,1);
    }};
    host._scenarioPlayer = api;instances.push(api);applyScenario(0);
    if (window.TimelinePlayer) auto = window.TimelinePlayer.bindAuto({element:options.element || host, controls:tools, label:(options.label || 'Parameter scenarios') + ' auto replay', stateKey:'scenarios:'+(options.label || 'default'), start:function(){start(false);}, pause:pause, isPlaying:function(){return playing;}});
    render();return api;
  }
  window.ScenarioPlayer = {build:build,cleanup:function(){instances.slice().forEach(function(instance){instance.dispose();});}};
}());
