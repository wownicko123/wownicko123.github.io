/* A short explanation before a lab. The numerical illustrations are computed
 * locally and are deliberately separate from any recorded model benchmark. */
(function () {
  'use strict';
  var instances = [], serial = 0;
  var STAGES = ['Problem', 'Inputs', 'Calculation', 'Decision', 'Failure check'];
  var DURATIONS = [4000, 4000, 4000, 4000, 6000];
  var NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) { if (key === 'text') node.textContent = attrs[key]; else node.setAttribute(key, attrs[key]); });
    (children || []).forEach(function (child) { node.appendChild(child); }); return node;
  }
  function svgEl(tag, attrs, parent, text) {
    var node = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    if (text != null) node.textContent = text;
    if (parent) parent.appendChild(node); return node;
  }
  function line(svg, x1, y1, x2, y2, color, dash) { return svgEl('line', { x1:x1, y1:y1, x2:x2, y2:y2, stroke:color || '#7283ab', 'stroke-width':2, 'stroke-dasharray':dash || '' }, svg); }
  function text(svg, x, y, value, cls, anchor) { return svgEl('text', {x:x,y:y,class:cls || 'gt-svg-label','text-anchor':anchor || 'start'}, svg, value); }
  function rect(svg, x, y, w, h, fill, stroke, radius) { return svgEl('rect', {x:x,y:y,width:w,height:h,rx:radius || 4,fill:fill,stroke:stroke || 'none'}, svg); }
  function path(svg, d, color, width, fill) { return svgEl('path', {d:d,stroke:color,'stroke-width':width || 3,fill:fill || 'none','stroke-linejoin':'round','stroke-linecap':'round'},svg); }
  var GOLD='#edc77e', BLUE='#8da2ff', ICE='#e8edff', MUTED='#95a3bf', RED='#f0a19b', GREEN='#9ad7bc';
  var experiments = {
    forecast:{label:'Base stock-out cost versus one surplus unit',min:1,max:9,step:1,value:4,unit:'×'},
    vision:{label:'Vehicle speed',min:10,max:60,step:5,value:30,unit:' km/h'},
    retrieval:{label:'Supported claims in the retrieved evidence',min:0,max:5,step:1,value:3,unit:' / 5'},
    trading:{label:'Base one-way trading cost',min:1,max:20,step:1,value:5,unit:' bps'},
    pipeline:{label:'Invalid rows in a batch of 1,000',min:0,max:100,step:5,value:20,unit:' rows'},
    generic:{label:'Cost of a missed case versus a false alarm',min:1,max:9,step:1,value:4,unit:'×'}
  };
  function calculate(kind, value, stress) {
    if (kind === 'forecast') {
      var demand=[80,100,140], prob=[.25,.5,.25], ratio=stress?value*2:value;
      var losses=demand.map(function(q){return demand.reduce(function(sum,d,i){return sum+prob[i]*(Math.max(0,d-q)*ratio+Math.max(0,q-d));},0);});
      var best=losses.indexOf(Math.min.apply(null,losses));
      return {demand:demand,prob:prob,losses:losses,ratio:ratio,choice:demand[best],quantile:ratio/(1+ratio),metric:demand[best]+' units',label:'Lowest expected loss among these stock levels',formula:'Cost = surplus + '+ratio+' × shortage',result:'Expected loss '+losses[best].toFixed(1)+' cost units',flag:stress?'Shortage cost doubled: the right stock level can change.':'The mean is 105 units. The cheapest action need not equal the mean.'};
    }
    if (kind === 'vision') {
      var speed=value/3.6, reaction=.8*speed, brake=speed*speed/8, distance=stress?14:22, total=reaction+brake, margin=distance-total;
      return {speed:speed,reaction:reaction,brake:brake,distance:distance,total:total,margin:margin,metric:total.toFixed(1)+' m',label:'Illustrative stopping distance',formula:'distance = 0.8v + v² / (2 × 4)',result:(margin>=0?'Remaining margin ':'Shortfall ')+Math.abs(margin).toFixed(1)+' m',flag:stress?'Occlusion reveals the obstacle 8 m later. Recheck the margin.':'0.8 s reaction and 4 m/s² deceleration are explicit toy assumptions.'};
    }
    if (kind === 'retrieval') {
      var supported=Math.max(0,value-(stress?1:0));
      return {supported:supported,missing:5-supported,tokens:supported*180,metric:supported+' / 5',label:'Claims assumed to have supporting passages',formula:supported+' passages × 180 tokens = '+(supported*180)+' context tokens',result:supported===5?'Answer all five with citations':'Answer '+supported+' supported; withhold '+(5-supported),flag:stress?'Remove one assumed source: the count drops by one. This illustration performs no text verification.':'You set the assumed supported-claim count; each toy claim has one source. This illustration performs no support verification.'};
    }
    if (kind === 'trading') {
      var fee=value*(stress?2:1), turnover=1.8, cost=fee*turnover, net=15-cost;
      return {fee:fee,turnover:turnover,cost:cost,net:net,metric:(net>0?'+':'')+net.toFixed(1)+' bps',label:'Net result of this two-trade illustration',formula:'15 gross − 1.8 turnover × '+fee+' bps cost',result:net>0?'Positive after this assumed fee':'Costs consume the assumed edge',flag:stress?'Double the fee before trusting a small apparent edge.':'Fixed synthetic gross return; this is not a trading model backtest.'};
    }
    if (kind === 'pipeline') {
      var invalid=Math.min(1000,value+(stress?20:0)), accepted=1000-invalid, halted=invalid>10;
      return {invalid:invalid,accepted:accepted,halted:halted,metric:accepted.toLocaleString()+' rows',label:'Rows that pass the illustrated schema check',formula:invalid+' / 1,000 = '+(invalid/10).toFixed(1)+'% invalid',result:halted?'Hold publication: above the 1% gate':'Publish checked rows; quarantine failures',flag:stress?'Twenty extra bad rows simulate a changed upstream schema.':'The 1% gate is an example policy, not a universal production threshold.'};
    }
    var penalty=stress?value*2:value, a=12+3*penalty, b=25+penalty;
    return {penalty:penalty,a:a,b:b,metric:Math.min(a,b)+' cost units',label:'Lower expected error cost in the illustration',formula:'A: 12 + 3 × '+penalty+'; B: 25 + 1 × '+penalty,result:(a<=b?'A':'B')+' has lower loss at this error cost',flag:stress?'Doubling the cost of a miss can reverse the preferred option.':'Two fixed error profiles, used to make the decision rule explicit.'};
  }
  function drawForecast(svg, d, stage) {
    text(svg,30,28,'Same demand forecast → a different action', 'gt-svg-heading');
    var history=[83,87,85,91,90,95,94,98,101,100], pts=history.map(function(v,i){return (30+i*17)+','+(185-(v-70)*2);});
    line(svg,28,199,210,199);path(svg,'M'+pts.join(' L'),BLUE,3);text(svg,30,225,'Observed history');
    line(svg,224,120,256,120,GOLD);path(svg,'M248 114 L256 120 L248 126',GOLD,2);
    d.demand.forEach(function(v,i){var x=280+i*65,h=d.prob[i]*220;rect(svg,x,197-h,38,h,stage>=1?BLUE:'#374766');text(svg,x+19,217,String(v),'gt-svg-label','middle');text(svg,x+19,186-h,(d.prob[i]*100)+'%','gt-svg-value','middle');});
    text(svg,278,244,'Demand scenarios · units');
    line(svg,467,120,499,120,GOLD);path(svg,'M491 114 L499 120 L491 126',GOLD,2);
    rect(svg,520,54,190,138,'#1d2944',stage>=3?GOLD:'#3a4966',12);text(svg,615,84,'Stock decision','gt-svg-label','middle');text(svg,615,130,String(d.choice),'gt-svg-big','middle');text(svg,615,162,Math.round(d.quantile*100)+'th percentile target','gt-svg-label','middle');
    text(svg,520,226,'Losses: '+d.losses.map(function(x){return x.toFixed(0);}).join(' / '));
  }
  function drawVision(svg, d, stage) {
    text(svg,30,28,'Geometry + motion → stopping margin','gt-svg-heading');
    rect(svg,28,102,682,64,'#202b42',null,8);line(svg,32,134,708,134,'#6b7892','9 10');
    var scale=9, origin=90, obstacle=origin+d.distance*scale;
    rect(svg,origin-38,113,57,33,BLUE,null,8);rect(svg,origin-21,107,23,14,ICE,null,4);svgEl('circle',{cx:origin-24,cy:150,r:7,fill:'#0e1524'},svg);svgEl('circle',{cx:origin+8,cy:150,r:7,fill:'#0e1524'},svg);
    line(svg,obstacle,80,obstacle,179,RED);svgEl('circle',{cx:obstacle,cy:70,r:10,fill:RED},svg);
    var reactionW=d.reaction*scale, brakeW=d.brake*scale;
    rect(svg,origin,190,reactionW,15,BLUE);rect(svg,origin+reactionW,190,brakeW,15,GOLD);
    text(svg,origin,231,'Reaction '+d.reaction.toFixed(1)+' m');text(svg,Math.max(275,origin+reactionW+15),231,'Braking '+d.brake.toFixed(1)+' m');
    text(svg,obstacle+15,65,d.distance+' m obstacle');text(svg,500,84,d.margin>=0?'Margin remains':'Insufficient distance','gt-svg-value');
    if(stage===4){rect(svg,origin+50,90,52,89,'#3a465e',null,3);text(svg,origin+48,80,'Occlusion');}
  }
  function drawRetrieval(svg,d,stage) {
    text(svg,30,28,'A citation must connect a claim to evidence','gt-svg-heading');
    rect(svg,28,85,142,94,'#1d2944',BLUE,10);text(svg,99,116,'Question','gt-svg-value','middle');text(svg,99,145,'Five claims','gt-svg-label','middle');
    for(var i=0;i<5;i++){var y=50+i*39,ok=i<d.supported;line(svg,172,132,276,y+13,ok?BLUE:'#35415b');rect(svg,280,y,157,28,ok?'#283957':'#192238',ok?BLUE:'#3b4761',4);text(svg,292,y+19,'Passage '+(i+1),ok?'gt-svg-label':'gt-svg-muted');line(svg,439,y+14,541,y+14,ok?GOLD:'#35415b',ok?'':'4 5');svgEl('circle',{cx:556,cy:y+14,r:12,fill:ok?GREEN:'#29344b'},svg);text(svg,578,y+19,ok?'Cited claim':'Withheld',ok?'gt-svg-label':'gt-svg-muted');}
  }
  function drawTrading(svg,d,stage) {
    text(svg,30,28,'Changing the actual position creates a cost','gt-svg-heading');
    var positions=[.2,.8,-.4], names=['Prior position','New target','Next target'];
    positions.forEach(function(v,i){var x=85+i*220;line(svg,x-40,151,x+75,151,'#63718f');rect(svg,x,Math.min(151,151-v*100),38,Math.abs(v)*100,v<0?RED:BLUE);text(svg,x+19,v>=0?139-v*100:169-v*100,(v>0?'+':'')+v.toFixed(1)+'×','gt-svg-value','middle');text(svg,x-24,232,names[i]);});
    [0.6,1.2].forEach(function(v,i){var x=190+i*220;line(svg,x,112,x+75,112,GOLD);path(svg,'M'+(x+67)+' 106 L'+(x+75)+' 112 L'+(x+67)+' 118',GOLD,2);text(svg,x+36,96,v.toFixed(1)+' turnover','gt-svg-label','middle');});
    text(svg,518,62,d.fee+' bps × 1.8','gt-svg-value');text(svg,518,85,'= '+d.cost.toFixed(1)+' bps cost');
  }
  function drawPipeline(svg,d,stage) {
    text(svg,30,28,'Quality gates decide what reaches the output','gt-svg-heading');
    var labels=[['1,000','incoming rows'],[String(d.accepted),'valid rows'],[d.halted?'HOLD':'PUBLISH','1% quality gate']];
    labels.forEach(function(pair,i){var x=30+i*239;rect(svg,x,69,189,103,'#1d2944',i===2?(d.halted?RED:GREEN):BLUE,10);text(svg,x+94,109,pair[0],i===2?'gt-svg-value':'gt-svg-big','middle');text(svg,x+94,143,pair[1],'gt-svg-label','middle');if(i<2){line(svg,x+191,117,x+235,117,GOLD);}});
    line(svg,363,173,363,209,RED);rect(svg,268,211,190,31,'#3a2937',RED,4);text(svg,363,232,d.invalid+' quarantined','gt-svg-label','middle');
  }
  function drawGeneric(svg,d,stage) {
    text(svg,30,28,'The preferred model depends on the error cost','gt-svg-heading');
    [['A',12,3,d.a],['B',25,1,d.b]].forEach(function(row,i){var x=45+i*350;rect(svg,x,61,290,164,'#1d2944',row[3]===Math.min(d.a,d.b)?GOLD:'#52627f',12);text(svg,x+20,91,'Option '+row[0],'gt-svg-heading');text(svg,x+20,124,row[1]+' false alarms + '+row[2]+' misses');rect(svg,x+20,145,row[1]*3,18,BLUE);rect(svg,x+20+row[1]*3,145,row[2]*d.penalty*3,18,RED);text(svg,x+20,199,row[3]+' total cost','gt-svg-value');});
  }
  function wrapText(svg,x,y,value,width,cls) {
    var words=String(value||'').split(/\s+/), rows=[], row='';
    words.forEach(function(word){if(row && (row+' '+word).length>width){rows.push(row);row=word;}else row+=(row?' ':'')+word;});if(row)rows.push(row);
    rows.slice(0,4).forEach(function(part,i){text(svg,x,y+i*18,part,cls,'middle');});
  }
  function drawArchitecture(svg,config,stage,narrow) {
    if(narrow){
      config.steps.forEach(function(entry,i){var y=10+i*75,active=i===stage;rect(svg,40,y,306,63,active?'#343244':'#1b2841',active?GOLD:i<stage?BLUE:'#4d5e7c',8);svgEl('circle',{cx:17,cy:y+31,r:12,fill:active?GOLD:'#2f4264'},svg);text(svg,17,y+36,String(i+1),active?'gt-svg-dark':'gt-svg-label','middle');if(i<4)line(svg,17,y+45,17,y+92,i<stage?GOLD:'#4d5e7c');text(svg,55,y+23,STAGES[i],'gt-svg-label');wrapText(svg,194,y+40,entry.metric||entry.title,36,active?'gt-svg-value':'gt-svg-label');});return;
    }
    text(svg,30,27,'Follow the information, then challenge the result','gt-svg-heading');
    config.steps.forEach(function(entry,i){
      var x=19+i*145, active=i===stage, stroke=active?GOLD:i<stage?BLUE:'#4d5e7c';
      rect(svg,x,65,126,133,active?'#343244':'#1b2841',stroke,10);
      svgEl('circle',{cx:x+63,cy:91,r:13,fill:active?GOLD:'#2f4264'},svg);text(svg,x+63,96,String(i+1),active?'gt-svg-dark':'gt-svg-label','middle');
      text(svg,x+63,127,STAGES[i],'gt-svg-small','middle');wrapText(svg,x+63,151,entry.metric || entry.title,17,active?'gt-svg-value':'gt-svg-label');
      if(i<4){line(svg,x+128,130,x+143,130,i<stage?GOLD:'#4d5e7c');path(svg,'M'+(x+138)+' 125 L'+(x+143)+' 130 L'+(x+138)+' 135',i<stage?GOLD:'#4d5e7c',2);}
    });
    path(svg,'M662 201 L662 229 L372 229 L372 204',stage===4?RED:'#4d5e7c',2);text(svg,520,249,'Failure feeds back into the design','gt-svg-small','middle');
  }
  function drawNarrow(svg,kind,d,stage) {
    if(kind==='forecast'){
      text(svg,16,24,'One forecast, three demand scenarios','gt-svg-heading');
      d.demand.forEach(function(v,i){var x=34+i*109,h=d.prob[i]*160;rect(svg,x,157-h,58,h,BLUE);text(svg,x+29,176,String(v)+' units','gt-svg-label','middle');text(svg,x+29,146-h,(d.prob[i]*100)+'%','gt-svg-value','middle');});
      line(svg,180,190,180,216,GOLD);rect(svg,30,220,300,70,'#1d2944',GOLD,10);text(svg,180,246,'Lowest-loss stock: '+d.choice+' units','gt-svg-value','middle');text(svg,180,272,Math.round(d.quantile*100)+'th percentile target','gt-svg-label','middle');return;
    }
    if(kind==='vision'){
      text(svg,16,24,'Can the vehicle stop in time?','gt-svg-heading');rect(svg,14,91,332,62,'#202b42',null,7);line(svg,18,123,342,123,'#6b7892','8 8');var origin=53,scale=5,obstacle=origin+d.distance*scale;
      rect(svg,origin-26,103,45,26,BLUE,null,5);line(svg,obstacle,70,obstacle,166,RED);text(svg,obstacle,59,d.distance+' m','gt-svg-value','middle');rect(svg,origin,181,d.reaction*scale,17,BLUE);rect(svg,origin+d.reaction*scale,181,d.brake*scale,17,GOLD);text(svg,16,229,'Reaction '+d.reaction.toFixed(1)+' m','gt-svg-label');text(svg,185,229,'Braking '+d.brake.toFixed(1)+' m','gt-svg-label');text(svg,16,270,d.margin>=0?'Remaining margin '+d.margin.toFixed(1)+' m':'Shortfall '+Math.abs(d.margin).toFixed(1)+' m','gt-svg-value');if(stage===4)rect(svg,origin+30,84,34,76,'#3a465e',null,3);return;
    }
    if(kind==='retrieval'){
      text(svg,16,24,'Five claims need five support checks','gt-svg-heading');
      for(var i=0;i<5;i++){var y=48+i*47,ok=i<d.supported;rect(svg,16,y,133,31,ok?'#283957':'#192238',ok?BLUE:'#3b4761',4);text(svg,27,y+21,'Passage '+(i+1));line(svg,152,y+15,193,y+15,ok?GOLD:'#35415b',ok?'':'4 5');svgEl('circle',{cx:210,cy:y+15,r:10,fill:ok?GREEN:'#29344b'},svg);text(svg,228,y+20,ok?'Cited claim':'Withheld',ok?'gt-svg-label':'gt-svg-muted');}return;
    }
    text(svg,16,24,'Pay for each change in actual position','gt-svg-heading');
    [['Prior',.2],['Target',.8],['Next',-.4]].forEach(function(pair,i){var x=39+i*113;line(svg,x-15,154,x+57,154,'#63718f');rect(svg,x,Math.min(154,154-pair[1]*90),35,Math.abs(pair[1])*90,pair[1]<0?RED:BLUE);text(svg,x+17,211,pair[0],'gt-svg-label','middle');text(svg,x+17,236,(pair[1]>0?'+':'')+pair[1].toFixed(1)+'×','gt-svg-value','middle');});text(svg,112,81,'0.6 →','gt-svg-value','middle');text(svg,225,81,'1.2 →','gt-svg-value','middle');text(svg,180,280,'Total turnover 1.8 × '+d.fee+' bps fee','gt-svg-label','middle');
  }
  var drawings={forecast:drawForecast,vision:drawVision,retrieval:drawRetrieval,trading:drawTrading,pipeline:drawPipeline,generic:drawGeneric};
  function build(parent, options) {
    options=options || {};
    if (!parent) return null;
    if (parent._guidedTour) parent._guidedTour.dispose();
    var id=options.id || 'generic', catalog=window.GUIDED_TOUR_CONTENT || {}, config=catalog[id] || catalog[id.replace(/^project-/,'')];
    if (!config || !Array.isArray(config.steps) || config.steps.length!==5) return null;
    var kind=drawings[config.kind]?config.kind:'generic', exampleKinds={'uncertainty-decisions':'forecast',rag:'retrieval',desk:'trading'}, exampleKind=exampleKinds[id.replace(/^project-/,'')], hasExample=!!exampleKind;
    var experiment=experiments[exampleKind || kind], value=experiment.value, stage=0, playing=false, timer=null, disposed=false, auto=null;
    var uid='guided-tour-'+(++serial), root=el('section',{class:'guided-tour','aria-labelledby':uid+'-title','data-tour-id':id,'data-kind':kind,'data-tour-duration':'22000'});
    var header=el('div',{class:'gt-header'},[el('div',{},[el('p',{class:'gt-eyebrow',text:'A 23-second guide'}),el('h2',{id:uid+'-title',text:config.title})]),el('span',{class:'gt-evidence',text:config.evidence || 'Interactive teaching illustration'})]);
    var nav=el('div',{class:'gt-stages',role:'group','aria-label':'Choose a stage of the guide'}), tabs=[];
    STAGES.forEach(function(label,i){var b=el('button',{type:'button','aria-pressed':String(i===0)},[el('span',{class:'gt-stage-number',text:String(i+1)}),el('span',{text:label})]);b.addEventListener('click',function(){manualPause();stage=i;render(true);});tabs.push(b);nav.appendChild(b);});
    var heading=el('h3'), description=el('p',{class:'gt-description'}), recorded=el('div',{class:'gt-recorded'}), stepBox=el('div',{class:'gt-step-copy'},[heading,description,recorded]);
    var svg=svgEl('svg',{viewBox:'0 0 740 260',role:'img',class:'gt-diagram','aria-label':'Computed illustration'});
    var metric=el('strong'), metricLabel=el('span'), formula=el('p',{class:'gt-formula'}), result=el('p',{class:'gt-result'}), flag=el('p',{class:'gt-flag'});
    var metrics=el('div',{class:'gt-example-readout'},[el('div',{class:'gt-example-metric'},[metric,metricLabel]),el('div',{},[formula,result])]);
    var input=el('input',{type:'range',id:uid+'-input',min:experiment.min,max:experiment.max,step:experiment.step,value:value}), inputValue=el('output',{for:uid+'-input'});
    var slider=el('div',{class:'gt-experiment'},[el('label',{for:uid+'-input',text:experiment.label}),inputValue,input]);
    var exampleCaption=el('p',{class:'gt-example-caption'}), example=el('div',{class:'gt-example'},[exampleCaption,svg,metrics,slider,flag]);
    if(!hasExample){metrics.hidden=true;slider.hidden=true;flag.hidden=true;}
    var conclusion=el('p',{class:'gt-conclusion',text:config.conclusion || ''}), limit=el('p',{class:'gt-limit',text:config.limit || ''});
    var play=el('button',{type:'button',class:'gt-play','aria-pressed':'false',text:'Play guide'}), restart=el('button',{type:'button',text:'Restart'}), progress=el('span',{class:'gt-progress'}), controls=el('div',{class:'gt-controls'},[play,restart,progress]);
    var live=el('span',{class:'gt-sr',role:'status','aria-live':'polite'});
    root.appendChild(header);root.appendChild(controls);root.appendChild(nav);root.appendChild(stepBox);root.appendChild(example);root.appendChild(conclusion);root.appendChild(limit);root.appendChild(live);parent.appendChild(root);
    if(options.labRoot){var destination=typeof options.labRoot==='string'?document.querySelector(options.labRoot):options.labRoot;if(destination){if(!destination.id)destination.id=uid+'-lab';var explore=el('a',{class:'gt-explore',href:'#'+destination.id,text:'Explore this in the lab ↓'});explore.addEventListener('click',function(event){event.preventDefault();manualPause();destination.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});if(!destination.hasAttribute('tabindex'))destination.setAttribute('tabindex','-1');destination.focus({preventScroll:true});});controls.appendChild(explore);}}
    function renderDiagram(computed) {
      var narrow=root.clientWidth<540;svg.textContent='';svg.setAttribute('viewBox',narrow?(hasExample?'0 0 360 300':'0 0 360 385'):'0 0 740 260');svg.classList.toggle('gt-narrow',narrow);
      if(hasExample){if(narrow)drawNarrow(svg,exampleKind,computed,stage);else drawings[exampleKind](svg,computed,stage);svg.setAttribute('aria-label',computed.formula+'. '+computed.result+'. '+computed.flag);}else{drawArchitecture(svg,config,stage,narrow);svg.setAttribute('aria-label',config.steps.map(function(s,i){return STAGES[i]+': '+(s.metric||s.title);}).join('. '));}
    }
    function render(manual) {
      var entry=config.steps[stage], computed=hasExample?calculate(exampleKind,value,stage===4):null;
      exampleCaption.textContent=hasExample?(stage===4?'Separate computed illustration · stress case':'Separate computed illustration · change one assumption'):'Architecture guide · follow each transformation';
      root.dataset.stage=String(stage);root.dataset.playing=String(playing);root.dataset.scenarioValue=String(value);root.dataset.exampleMetric=computed?computed.metric:'';
      tabs.forEach(function(b,i){b.setAttribute('aria-pressed',String(i===stage));b.dataset.complete=String(i<stage);});
      heading.textContent=entry.title;description.textContent=entry.text;
      recorded.textContent=entry.metric ? [entry.metric,entry.label].filter(Boolean).join(' · ') : '';recorded.hidden=!entry.metric;
      renderDiagram(computed);if(hasExample){metric.textContent=computed.metric;metricLabel.textContent=computed.label;formula.textContent=computed.formula;result.textContent=computed.result;flag.textContent=computed.flag;}
      inputValue.textContent=value+experiment.unit;input.setAttribute('aria-valuetext',value+experiment.unit);
      conclusion.hidden=stage!==4;limit.hidden=stage!==4;
      play.textContent=playing?'Pause guide':stage===4?'Replay guide':'Play guide';play.setAttribute('aria-pressed',String(playing));
      progress.textContent=(stage+1)+' / 5 · '+(playing?(stage===4?'Hold the conclusion':'Playing'):'Paused');
      if(manual)live.textContent=STAGES[stage]+'. '+entry.title;
      if(options.onStage)options.onStage(stage,{id:id,kind:kind,computed:computed,manual:!!manual});
    }
    function pause(){playing=false;clearTimeout(timer);timer=null;if(!disposed)render(false);}
    function schedule(){clearTimeout(timer);timer=setTimeout(function(){timer=null;if(disposed || !root.isConnected || document.hidden || (auto && !auto.canRun())){pause();return;}if(stage===4){pause();if(auto)auto.completed();return;}stage++;render(false);schedule();},DURATIONS[stage]);}
    function start(manual){if(disposed)return;if(manual && auto)auto.userPlay();if(stage===4)stage=0;playing=true;render(!!manual);schedule();}
    function manualPause(){if(auto)auto.userPause();pause();}
    play.addEventListener('click',function(){if(playing)manualPause();else start(true);});
    restart.addEventListener('click',function(){manualPause();stage=0;render(true);});
    input.addEventListener('input',function(){manualPause();value=Number(input.value);render(true);});
    var resize=window.ResizeObserver?new ResizeObserver(function(){if(!disposed)renderDiagram(hasExample?calculate(exampleKind,value,stage===4):null);}):null;if(resize)resize.observe(root);
    var api={root:root,pause:manualPause,play:function(){start(true);},selectStage:function(next){manualPause();stage=Math.max(0,Math.min(4,Math.floor(Number(next)||0)));render(true);},getState:function(){return{id:id,kind:kind,stage:stage,value:value,playing:playing,computed:hasExample?calculate(exampleKind,value,stage===4):null};},dispose:function(){if(disposed)return;disposed=true;clearTimeout(timer);timer=null;playing=false;if(resize)resize.disconnect();if(auto)auto.dispose();root.remove();parent._guidedTour=null;var i=instances.indexOf(api);if(i>=0)instances.splice(i,1);}};
    instances.push(api);parent._guidedTour=api;render(false);
    if(window.TimelinePlayer)auto=window.TimelinePlayer.bindAuto({element:root,controls:controls,label:'Automatically play visible guides and demonstrations',start:function(){start(false);},pause:pause,isPlaying:function(){return playing;},repeatDelay:1000});
    return api;
  }
  window.GuidedTour={build:build,cleanup:function(){instances.slice().forEach(function(instance){instance.dispose();});},calculate:calculate};
}());
