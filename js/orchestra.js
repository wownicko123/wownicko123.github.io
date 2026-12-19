/*
  Agent orchestration board.

  Orchestra.board(container, { agents, links, height })
      draws responsive cards and connections, with a message log below.
      board.send(from, to, text, kind) animates a message between two agents.

  Orchestra.assistant(container)
      a local simulation for the AI systems page. One orchestrator routes a
      task to specialists and a checker. A simulated change request stops
      at the human gate; no approval or external action is performed. The routing is a set of rules, not a
      language model. The specialists' tools are real and run in the browser
      on this site's lab data: a keyword retriever, an LSTM, a results table.
*/
(function () {
  "use strict";

  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit;

  var boards = new Set();
  function board(container, cfg) {
    var speed = 1, alive = true, visible = false, manualPaused = !!cfg.paused;
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (cfg.paused == null && reduced.matches) manualPaused = true;
    var jobs = [], frame = null, lastTime = 0, byId = {}, resizeObserver, observer;
    var stage = h("div", { class: "orch-stage", role: "group", "aria-label": cfg.diagramLabel || "Workflow roles and message connections" });
    var visibilityTargets = [stage], visibilityState = new Map();
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "orch-links"); svg.setAttribute("aria-hidden", "true");
    stage.appendChild(svg);
    cfg.agents.forEach(function (a) {
      byId[a.id] = a;
      a.say = h("em", { class: "orch-say", text: a.idle || "idle" });
      a.el = h("div", { class: "orch-node" + (a.hub ? " hub" : "") + (a.human ? " human" : ""), "data-agent": a.id }, [
        h("span", { class: "orch-head" }, [h("i", { class: "orch-dot" }), h("b", { text: a.label })]),
        h("small", { text: a.role }), a.say
      ]);
      stage.appendChild(a.el);
    });
    var edges = cfg.links.map(function (l) {
      var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("vector-effect", "non-scaling-stroke"); svg.appendChild(path);
      return { from: byId[l[0]], to: byId[l[1]], el: path };
    });
    var list = h("ol", { class: "orch-list" });
    var log = h("div", { class: "orch-log" }, [h("h3", { text: cfg.logTitle || "Message bus" }), list]);
    var shell = h("div", { class: "orch" }, [h("div", { class: "orch-scroll" }, [stage]), log]);
    container.appendChild(shell);
    function layout() {
      if (!alive) return;
      var w = stage.clientWidth;
      if (!w) return;
      var narrow = w < 650, pad = 20, cardW = narrow ? Math.max(130, w - 76) : 170;
      shell.classList.toggle("orch-narrow", narrow);
      cfg.agents.forEach(function (a) { a.el.style.width = cardW + "px"; });
      var rows = [];
      if (narrow) {
        cfg.agents.forEach(function (a) { rows.push([a]); });
      } else {
        cfg.agents.slice().sort(function(a,b){return a.y-b.y || a.x-b.x;}).forEach(function(a){
          var row=rows[rows.length-1];
          if(!row || Math.abs(a.y-row[0].y)>8) rows.push([a]); else row.push(a);
        });
        var maxCols=Math.max(1,Math.floor((w-2*pad+18)/(cardW+18))),split=[];
        rows.forEach(function(row){row.sort(function(a,b){return a.x-b.x;});for(var k=0;k<row.length;k+=maxCols)split.push(row.slice(k,k+maxCols));});rows=split;
      }
      var top=pad;
      rows.forEach(function(row){
        var rh=Math.max.apply(null,row.map(function(a){return a.el.offsetHeight;}));
        var centers=row.map(function(a){return narrow?(w-36)/2:pad+cardW/2+(a.x/100)*(w-2*pad-cardW);});
        for(var i=1;i<centers.length;i++)centers[i]=Math.max(centers[i],centers[i-1]+cardW+18);
        var excess=centers[centers.length-1]+cardW/2+pad-w;
        if(excess>0)centers=centers.map(function(x){return x-excess;});
        row.forEach(function(a,i){a.px=centers[i];a.py=top+rh/2;a.el.style.left=a.px+"px";a.el.style.top=a.py+"px";});
        top+=rh+(narrow?26:28);
      });
      stage.style.height=(top+pad-24)+"px";
      svg.setAttribute("viewBox","0 0 "+w+" "+(top+pad-24));
      edges.forEach(function(e,i){
        var a=e.from,b=e.to;
        if(narrow){var x1=a.px+a.el.offsetWidth/2,x2=b.px+b.el.offsetWidth/2,lane=w-12-(i%4)*6;e.el.setAttribute("d","M"+x1+","+a.py+" H"+lane+" V"+b.py+" H"+x2);}
        else e.el.setAttribute("d","M"+a.px+","+a.py+" L"+b.px+","+b.py);
      });
    }
    function active() { return alive && visible && !document.hidden && !manualPaused; }
    function refreshVisibility() {
      var width = window.innerWidth || document.documentElement.clientWidth, height = window.innerHeight || document.documentElement.clientHeight;
      visibilityTargets.forEach(function (target) {
        var r = target.getBoundingClientRect();
        visibilityState.set(target, target.isConnected && r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < height && r.right > 0 && r.left < width);
      });
      visible = visibilityTargets.some(function (target) { return target.isConnected && visibilityState.get(target); }); sync();
    }
    function setVisibilityElements(elements) {
      if (!alive) return;
      if (observer) visibilityTargets.forEach(function (target) { observer.unobserve(target); });
      visibilityTargets = [stage]; visibilityState.clear();
      (elements || []).forEach(function (target) { if (target && target.nodeType === 1 && visibilityTargets.indexOf(target) < 0) visibilityTargets.push(target); });
      // The timeline and the message queue share one set of visible output panels.
      // Otherwise offscreen message packets can block a chart's awaited next step.
      refreshVisibility();
      if (observer) visibilityTargets.forEach(function (target) { observer.observe(target); });
    }
    function sync() {
      if (!alive) return;
      var playing=active();shell.classList.toggle("orch-paused",!playing);
      shell.dataset.playback=playing?"playing":manualPaused?"paused":document.hidden?"hidden":"offscreen";
      if (!playing && frame!=null) { cancelAnimationFrame(frame); frame=null; lastTime=0; }
      if (playing && jobs.length && frame==null) { lastTime=0; frame=requestAnimationFrame(tick); }
      if(cfg.onPlaybackChange)cfg.onPlaybackChange({playing:playing,visible:visible,paused:manualPaused,hidden:document.hidden});
    }
    function tick(now) {
      frame=null;if(!alive)return;
      if(!stage.isConnected){destroy();return;}
      if(!active())return;
      var delta=lastTime?Math.max(0,now-lastTime):0;lastTime=now;
      jobs.slice().forEach(function(job){
        if(jobs.indexOf(job)<0)return;
        if(!job.started){job.started=true;if(job.start)job.start();}
        job.elapsed+=delta*speed;var p=job.duration?Math.min(1,job.elapsed/job.duration):1;
        if(job.update)job.update(p);
        if(p>=1){jobs.splice(jobs.indexOf(job),1);if(job.finish)job.finish();job.resolve(true);}
      });
      if(jobs.length && active())frame=requestAnimationFrame(tick);else lastTime=0;
    }
    function job(ms,start,update,finish) {
      if(!alive)return Promise.resolve(false);
      return new Promise(function(resolve){jobs.push({duration:ms,elapsed:0,started:false,start:start,update:update,finish:finish,resolve:resolve});sync();});
    }
    function wait(ms) { return job(ms); }
    function note(from,to,text,kind,stamp) {
      if(!alive || !byId[from])return;
      var li=h("li",{class:"k-"+(kind||"info")},[
        h("span",{class:"orch-who",text:(stamp?stamp+"  ":"")+byId[from].label+(to?" → "+byId[to].label:"")}),
        h("span",{class:"orch-what",text:text})]);
      list.insertBefore(li,list.firstChild);while(list.children.length>60)list.removeChild(list.lastChild);
    }
    function status(id,text,state) {
      if(!alive || !byId[id])return;var a=byId[id];
      if(text!=null)a.say.textContent=text;
      a.el.classList.remove("busy","alert","wait","flash");if(state)a.el.classList.add(state);
      layout();
    }
    function send(from,to,text,kind,stamp,quiet) {
      if(!alive || !byId[from] || !byId[to])return Promise.resolve(false);
      var a=byId[from],b=byId[to],dot;
      if(quiet){note(from,to,text,kind,stamp);status(to,text,null);return Promise.resolve(true);}
      return job(760,function(){
        note(from,to,text,kind,stamp);a.el.classList.add("busy");
        dot=h("i",{class:"orch-packet k-"+(kind||"info")});dot.style.transition="none";dot.hidden=reduced.matches;stage.appendChild(dot);
      },function(p){
        if(!dot)return;var ease=p*p*(3-2*p),x=a.px+(b.px-a.px)*ease,y=a.py+(b.py-a.py)*ease;
        if(shell.classList.contains("orch-narrow")){
          var ax=a.px+a.el.offsetWidth/2,bx=b.px+b.el.offsetWidth/2,lane=stage.clientWidth-18;
          if(p<.18){x=ax+(lane-ax)*p/.18;y=a.py;}else if(p>.82){x=lane+(bx-lane)*(p-.82)/.18;y=b.py;}else{x=lane;y=a.py+(b.py-a.py)*(p-.18)/.64;}
        }
        dot.style.left=x+"px";dot.style.top=y+"px";
      },function(){if(dot&&dot.parentNode)dot.parentNode.removeChild(dot);a.el.classList.remove("busy");status(to,text,kind==="alert"?"alert":kind==="human"?"wait":null);});
    }
    function cancel() {
      if(frame!=null)cancelAnimationFrame(frame);frame=null;lastTime=0;
      var pending=jobs.splice(0);pending.forEach(function(j){j.resolve(false);});
      stage.querySelectorAll(".orch-packet").forEach(function(n){n.remove();});
      cfg.agents.forEach(function(a){a.el.classList.remove("busy","flash");});
    }
    function destroy() {
      if(!alive)return;alive=false;cancel();
      if(observer)observer.disconnect();if(resizeObserver)resizeObserver.disconnect();
      document.removeEventListener("visibilitychange",refreshVisibility);
      if(reduced.removeEventListener)reduced.removeEventListener("change",onMotion);
      window.removeEventListener("resize",layout);window.removeEventListener("scroll",refreshVisibility);window.removeEventListener("resize",refreshVisibility);boards.delete(api);
    }
    function onMotion(){if(reduced.matches)manualPaused=true;sync();}
    var api={send:send,status:status,note:note,wait:wait,stage:stage,log:log,
      setSpeed:function(s){speed=Math.max(.1,Number(s)||1);},
      setPaused:function(value){manualPaused=!!value;sync();},
      setVisibilityElements:setVisibilityElements,
      isPaused:function(){return manualPaused;},isActive:active,
      clear:function(){if(!alive)return;list.textContent="";cfg.agents.forEach(function(a){status(a.id,a.idle||"idle",null);});},
      cancel:cancel,destroy:destroy};
    boards.add(api);
    if(window.ResizeObserver){resizeObserver=new ResizeObserver(layout);resizeObserver.observe(stage);cfg.agents.forEach(function(a){resizeObserver.observe(a.el);});}else window.addEventListener("resize",layout);
    if(window.IntersectionObserver){observer=new IntersectionObserver(function(entries){
      entries.forEach(function(e){if(visibilityTargets.indexOf(e.target)>=0)visibilityState.set(e.target,e.isIntersecting);});
      visible=visibilityTargets.some(function(target){return target.isConnected&&visibilityState.get(target);});sync();
    },{threshold:0});}else{window.addEventListener("scroll",refreshVisibility,{passive:true});window.addEventListener("resize",refreshVisibility);}
    setVisibilityElements(cfg.visibilityElements || []);
    document.addEventListener("visibilitychange",refreshVisibility);if(reduced.addEventListener)reduced.addEventListener("change",onMotion);
    layout();sync();return api;
  }

  /* ---------- AI systems page: three local, scripted demonstrations ---------- */
  function assistant(root) {
    var token={},generation=0,selectedTask=0,stopped=false;
    var paused=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    assistant.current=token;
    var loading=h("p",{class:"muted lab-status",text:"Loading the local demonstration."});root.appendChild(loading);
    Promise.all([K.loadScript("data/lab-data.js"),K.loadScript("js/tiny-lstm.js")]).then(function(){
      if(assistant.current!==token||!root.isConnected)return;loading.remove();build();
    }).catch(function(){if(root.isConnected&&assistant.current===token)loading.textContent="The local demonstration could not load. Reload this page to try again.";});
    function build(){
      var L=window.LAB,tasks=[
        {id:"choose",label:"Which forecasting model should go into service?"},
        {id:"forecast",label:"Forecast the next 12 months and say how sure we are"},
        {id:"retrain",label:"Retrain the model on the latest data"}
      ];
      root.appendChild(h("p",{class:"fig-text",text:"Give the system a task and watch who does what."}));
      root.appendChild(h("p",{class:"orch-simulation",text:"LOCAL SIMULATION · The three examples cycle while this diagram is visible. Messages are scripted; evidence and forecast calculations use this site’s saved lab data. Nothing is sent, retrained, queued or deployed."}));
      var buttons=tasks.map(function(t,i){var b=h("button",{class:"idea",type:"button",text:t.label,"aria-pressed":String(i===0)});b.addEventListener("click",function(){start(i);});return b;});
      root.appendChild(h("div",{class:"rag-ideas orch-scenarios","aria-label":"Workflow scenario"},buttons));
      var play=h("button",{class:"mini-btn",type:"button",text:paused?"Play":"Pause","aria-pressed":String(!paused)}),replay=h("button",{class:"mini-btn ghost",type:"button",text:"Replay scenario"});
      var state=h("span",{class:"orch-playback-state",role:"status","aria-live":"polite"});
      root.appendChild(h("div",{class:"orch-controls"},[play,replay,state]));
      var answer=h("div",{class:"orch-answer"});
      var B=board(root,{
        paused:paused,height:430,logTitle:"Every message, newest first",
        onPlaybackChange:function(s){paused=s.paused;play.textContent=paused?"Play":"Pause";play.setAttribute("aria-pressed",String(!paused));state.textContent="Scenario "+(selectedTask+1)+" / 3 · "+(paused?"Paused by you — Play to continue":s.hidden?"Paused while browser tab is hidden":s.visible?"Playing · cycles automatically":"Paused while diagram is offscreen");},
        agents:[
          {id:"you",label:"You",role:"asks the question",x:9,y:50,human:true,idle:"waiting for a task"},
          {id:"orch",label:"Orchestrator",role:"plans and routes",x:34,y:50,hub:true},
          {id:"ret",label:"Retriever",role:"finds the evidence",x:64,y:13},
          {id:"ana",label:"Analyst",role:"reads the results",x:64,y:38},
          {id:"fc",label:"Forecaster",role:"runs the local model",x:64,y:62},
          {id:"chk",label:"Checker",role:"verifies before release",x:64,y:87},
          {id:"appr",label:"Approver",role:"a person signs off changes",x:91,y:50,human:true,idle:"not needed for reading"}
        ],links:[["you","orch"],["orch","ret"],["orch","ana"],["orch","fc"],["orch","chk"],["orch","appr"]]
      });
      root.appendChild(answer);
      function reply(text,lines){answer.textContent="";answer.appendChild(h("h3",{text:"Scenario result"}));answer.appendChild(h("p",{text:text}));if(lines&&lines.length)answer.appendChild(h("ul",{class:"findings"},lines.map(function(t){return h("li",{text:t});})));}
      function script(id){
        var messages=[["you","orch",tasks[selectedTask].label,"human"]],result,lines=[];
        if(id==="choose"){
          var ranked=L.models.filter(function(m){return m.id!=="ensemble";}).slice().sort(function(a,b){return a.rmse-b.rmse;}),best=ranked[0],naive=L.models[0];
          var hit=K.retrieve("which model had the lowest test error",1).hits[0],evidence=hit?hit.doc.title:"the stored model comparison";
          var re=Math.sqrt(best.by_h.reduce(function(s,v){return s+v*v;},0)/best.by_h.length),ok=Math.abs(re-best.rmse)<.01;
          messages.push(["orch","ret","Find the lab’s model-accuracy evidence."],["ret","orch","Retrieved: "+evidence+"."],["orch","ana","Compare the lowest test error with the naive forecast."],["ana","orch",best.label+": "+num(best.rmse,2)+"%; naive: "+num(naive.rmse,2)+"%; p = "+num(best.p_vs_naive,2)+"."],["orch","chk","Recompute the error from the saved horizon results."],["chk","orch","Recomputed "+num(re,2)+"%. "+(ok?"Matches the stored result.":"Does not match the reported result."),ok?"info":"alert"],["orch","you","Evidence and caveat returned. No model is deployed.","human"]);
          result=best.label+" has the lowest saved test error: "+num(best.rmse,2)+"%, against "+num(naive.rmse,2)+"% for the naive forecast.";
          lines=["This historical comparison covers 1990–2004; it is not a live deployment recommendation.",best.p_vs_naive<.05?"The stored test reports a statistically significant margin (p = "+num(best.p_vs_naive,3)+").":"The stored margin is not statistically significant (p = "+num(best.p_vs_naive,2)+").","The checker recomputed "+num(re,2)+"% from the saved horizon errors."];
        }else if(id==="forecast"){
          var k=30,o=L.origins[k],date=K.monthName(L.dates[o]),fc=window.TinyLSTM.levels(L.deploy,L.index.slice(0,o+1)),q=L.diffusion.quantiles[k],lo=q[0][11],hi=q[4][11],actual=L.index[o+12],inside=actual>=lo&&actual<=hi;
          messages.push(["orch","fc","Compute the saved LSTM’s forecast from "+date+"."],["fc","orch","Index "+num(L.index[o],1)+" at the cutoff; "+num(fc[11],1)+" forecast twelve months later."],["orch","ana","Read the saved diffusion model’s forecast range."],["ana","orch","Nine in ten sampled futures end between "+num(lo,1)+" and "+num(hi,1)+"."],["orch","chk","Compare this historical forecast with the observed outcome."],["chk","orch","Actual "+num(actual,1)+": "+(inside?"inside":"outside")+" the range.",inside?"info":"alert"],["orch","you","Forecast, uncertainty and the later outcome returned.","human"]);
          result="From "+date+", the local LSTM predicts index "+num(fc[11],1)+" twelve months ahead.";
          lines=["The separate saved diffusion model gives a 90% sampled range of "+num(lo,1)+"–"+num(hi,1)+".","The observed outcome was "+num(actual,1)+", "+(inside?"inside":"outside")+" the range.","This replays a historical calculation. It does not retrieve current data or call a remote model."];
        }else{
          messages.push(["orch","chk","Review whether a retraining request needs human approval."],["chk","orch","The saved model’s training ends at "+K.monthName(L.dates[L.split.val_end])+". Age is a review trigger, not proof a replacement will improve it."],["orch","appr","Human decision required: authorise a retraining experiment with validation and rollback criteria.","human"],["appr","orch","Simulation stops at the approval gate. No approval is assumed.","human"],["orch","you","Request prepared. Nothing has been queued, trained or deployed.","human"]);
          result="The simulated workflow stops at a human approval gate.";
          lines=["The request would specify training data, a validation period, acceptance criteria and a rollback plan.","Automatic cycling demonstrates the handoff. It never approves the request or changes a model."];
        }
        return {messages:messages,result:result,lines:lines};
      }
      function valid(n){return !stopped&&assistant.current===token&&root.isConnected&&generation===n;}
      async function start(index){
        var n=++generation;selectedTask=index;B.cancel();B.clear();buttons.forEach(function(b,i){b.setAttribute("aria-pressed",String(i===index));});B.setPaused(paused);
        reply(paused?"Scenario selected. Press Play to follow the messages.":"Following the request through the workflow.",[]);
        if(!await B.wait(500)||!valid(n))return;
        try{
          var flow=script(tasks[index].id);
          for(var i=0;i<flow.messages.length;i++){
            if(!valid(n))return;var m=flow.messages[i];
            if(!await B.send(m[0],m[1],m[2],m[3]||"info","step "+(i+1))||!valid(n))return;
            if(!await B.wait(500)||!valid(n))return;
          }
          B.status("orch",tasks[index].id==="retrain"?"stopped at human gate":"answer returned",null);reply(flow.result,flow.lines);
          if(await B.wait(4200)&&valid(n))start((index+1)%tasks.length);
        }catch(e){if(valid(n)){paused=true;B.setPaused(true);reply("The local scenario could not complete. Replay it to try again.",["No external action was attempted."]);}}
      }
      play.addEventListener("click",function(){paused=!paused;B.setPaused(paused);});
      replay.addEventListener("click",function(){start(selectedTask);});
      assistant.stop=function(){stopped=true;generation++;B.destroy();};
      start(0);
    }
  }

  window.Orchestra = { board: board, assistant: assistant, cleanup: function () { assistant.current = null; if (assistant.stop) { assistant.stop(); assistant.stop = null; } Array.from(boards).forEach(function(b){b.destroy();}); } };
})();
