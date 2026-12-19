/* Connect existing local animation controls to the shared visible replay policy. */
(function () {
  'use strict';
  var bindings = [];
  function bind(element, button, scope, hooks) {
    hooks = hooks || {};
    if (!window.TimelinePlayer || !button || button._demoPlayback) return;
    var internal = false, nativePauseClick = false, live = true;
    scope = scope || element;
    element = element.querySelector(".orch-stage") || element;
    button.parentNode.querySelectorAll('input[type="range"]').forEach(function(input){input.dataset.timelineOwned="true";if(input._timelinePlayer)input._timelinePlayer.dispose();});
    function playing() { return /^\s*(?:Ⅱ\s*)?Pause\b/i.test(button.textContent); }
    function toggle() { internal = true; try { button.click(); } finally { internal = false; } }
    function pause() { if (!nativePauseClick && playing()) toggle(); if(hooks.onPause)hooks.onPause(); }
    pause();
    var controls = document.createElement('span'); controls.className = 'demo-auto-control'; button.parentNode.appendChild(controls);
    var auto = window.TimelinePlayer.bindAuto({element:element,visibilityElements:hooks.visibilityElements || [],controls:controls,label:'Automatically replay this demonstration',start:function(){if(live && !playing() && !button.disabled){if(hooks.onStart)hooks.onStart();toggle();}},pause:pause,isPlaying:playing});
    function click(event) { if(internal)return; if(playing()){nativePauseClick=true;try{auto.userPause();}finally{nativePauseClick=false;}}else{auto.userPlay();if(hooks.onStart)hooks.onStart();} }
    function inspect(event) { if(internal || !event.isTrusted || event.target===button || controls.contains(event.target))return; if(event.type==='click'){if(!event.target.closest('button,select,input'))return;var group=event.target.closest('[role="group"]');if(group && /^Speed$/i.test(group.getAttribute('aria-label')||''))return;}auto.userPause(); }
    button.addEventListener('click',click,true);
    scope.addEventListener('input',inspect,true);scope.addEventListener('change',inspect,true);scope.addEventListener('click',inspect,true);
    var api={element:element,isPlaying:playing,canRun:auto.canRun,userPause:function(){auto.userPause();pause();},dispose:function(){if(!live)return;live=false;auto.dispose();button.removeEventListener('click',click,true);scope.removeEventListener('input',inspect,true);scope.removeEventListener('change',inspect,true);scope.removeEventListener('click',inspect,true);controls.remove();button._demoPlayback=null;}};
    bindings.push(api);button._demoPlayback=api;return api;
  }
  function cleanup(){bindings.forEach(function(b){b.dispose();});bindings=[];}
  window.DemoPlayback={bind:bind,cleanup:cleanup};
}());
