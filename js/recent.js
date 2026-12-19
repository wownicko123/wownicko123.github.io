/*
  Three architectures from recent forecasting research, on the same test as the
  model comparison (lab/recent.py). The tuning and walk-forward loop is the one
  every other network on this page went through.
*/
(function () {
  "use strict";
  var UI = window.UI, h = UI.h, num = UI.num, K = window.LabKit, C = K.colors, PINK = "#e24d8b", AQUA = "#00a888", VIOLET = "#9887ef";
  var COL = { dlinear: C.GOLD_HI, nhits: AQUA, patchtst: VIOLET };
  var WHAT = {
    dlinear: "Splits the window into a smoothed trend and what is left over, and fits one plain linear layer to each. It was published as a challenge: on standard benchmarks this beat the Transformer forecasters of the time.",
    nhits: "A stack of small networks. Each looks at the input at a different sampling rate, forecasts at a different resolution, and passes on only what it could not explain. Built for long horizons at low cost.",
    patchtst: "Cuts the window into overlapping patches and treats each patch as a token for a Transformer, the way a vision model treats pieces of an image. The standard Transformer baseline in forecasting papers since."
  };
  function build(root) {
    var R = window.RECENT, L = window.LAB, all = R.ref.concat(R.new).slice().sort(function (a, b) { return a.rmse - b.rmse; }), isNew = {}; R.new.forEach(function (m) { isNew[m.id] = true; });
    var naive = R.ref.filter(function (m) { return m.id === "naive"; })[0], arima = R.ref.filter(function (m) { return m.id === "arima"; })[0], bestNew = R.new.slice().sort(function (a, b) { return a.rmse - b.rmse; })[0], oldNN = R.ref.filter(function (m) { return m.seed_rmse; }), bestOld = oldNN.slice().sort(function (a, b) { return a.rmse - b.rmse; })[0];
    var s1 = K.fig(root, "Three architectures from recent research, on the same test", "The networks above are the standard set. These three are from papers published in 2023 that changed what forecasting researchers use as baselines. Each was tuned on the same validation years and tested the same way: walking forward from 1990, refitted every year, three seeds, twelve months ahead.");
    s1.appendChild(h("dl", { class: "pat-info" }, [].concat.apply([], R.new.map(function (m) { return [h("dt", { text: m.label }), h("dd", { text: WHAT[m.id] + " (" + m.paper + ".)" })]; }))));
    var g = h("div", { class: "plot-grid" }); s1.appendChild(g);
    function cell(title, hgt) { var c = h("div", { class: "viz" }, [h("h3", { class: "plot-title", text: title })]), b = h("div", { class: "plot" }); b.style.height = K.scaled(hgt) + "px"; c.appendChild(b); g.appendChild(c); return b; }
    var bB = cell("Test error, every model. Lower is better", 380), bH = cell("Error by how far ahead the forecast looks", 380);
    K.plot(bB, [{ type: "bar", orientation: "h", y: all.map(function (m) { return m.label; }), x: all.map(function (m) { return m.rmse; }), marker: { color: all.map(function (m) { return isNew[m.id] ? COL[m.id] : m.id === "naive" ? PINK : "rgba(125,146,255,0.55)"; }) },
      text: all.map(function (m) { return num(m.rmse, 2) + "%"; }), textposition: "outside", textfont: { color: "#e4e8ff" }, cliponaxis: false, customdata: all.map(function (m) { return [m.val === null ? "n/a" : num(m.val, 2), m.seed_rmse ? num(Math.min.apply(null, m.seed_rmse), 2) + " to " + num(Math.max.apply(null, m.seed_rmse), 2) : "one fit"]; }),
      hovertemplate: "%{y}: test %{x:.2f}%<br>validation %{customdata[0]}%<br>across seeds %{customdata[1]}<extra></extra>" }],
      { showlegend: false, hovermode: "closest", xaxis: K.axis({ title: { text: "Error over 1 to 12 months, % of the index" }, range: [0, Math.min(7, all[all.length - 1].rmse * 1.12)] }), yaxis: K.axis({ autorange: "reversed" }), margin: { l: 104, r: 40, t: 16 },
        shapes: [{ type: "line", x0: naive.rmse, x1: naive.rmse, yref: "paper", y0: 0, y1: 1, line: { color: PINK, width: 1, dash: "dash" } }] });
    var hs = arima.by_h.map(function (v, i) { return i + 1; });
    function ln(m, color, dash, w) { return { x: hs, y: m.by_h, mode: "lines+markers", name: m.label, line: { color: color, width: w || 2, dash: dash || "solid" }, marker: { size: 5 }, hovertemplate: "%{x} months ahead: %{y:.2f}%<extra>" + m.label + "</extra>" }; }
    K.plot(bH, [ln(naive, PINK, "dot"), ln(arima, C.BLUE, "dash")].concat(R.new.map(function (m) { return ln(m, COL[m.id], null, 2.6); })),
      { xaxis: K.axis({ title: { text: "Months ahead" }, dtick: 1 }), yaxis: K.axis({ title: { text: "Error, % of the index" }, rangemode: "tozero" }), margin: { r: 16 } });
    s1.appendChild(K.table(["", "Test error", "Against naive", "Validation error", "Across three seeds", "Better than naive?", "Settings chosen on validation"], R.new.map(function (m) {
      return { hot: m.id === bestNew.id, cells: [m.label, num(m.rmse, 2) + "%", num((m.vs_naive - 1) * 100, 0) + "%", num(m.val, 2) + "%", num(Math.min.apply(null, m.seed_rmse), 2) + " to " + num(Math.max.apply(null, m.seed_rmse), 2), m.better ? (m.p_vs_naive < 0.05 ? "Yes, p " + num(m.p_vs_naive, 3) : "Not significantly, p " + num(m.p_vs_naive, 2)) : "No", Object.keys(m.params).map(function (k) { var v = m.params[k]; return k + " " + (typeof v === "number" && v < 1 ? v.toPrecision(2) : v); }).join(", ")] }; })));
    if (L) {
      var o = 20, chosen = 'arima', coverage = 0.9, F = window.ForecastIntervals;
      var sl = UI.slider('rc-o', 'Forecast made in', 0, L.origins.length - 1, 1, o, function(v){return L.dates[L.origins[+v]];});
      var s2 = K.fig(root, 'The forecasts themselves', 'Play through forecast dates or choose a month. All four models remain visible; the gold line and shaded range belong to the selected model. White shows what subsequently happened.');
      s2.id = 'recent-forecasts';
      var lab = L.models.filter(function(m){return m.id==='arima';})[0], comparison = [lab].concat(R.new);
      var modelSelect = h('select',{id:'rc-interval-model',class:'select','aria-label':'Model with prediction interval'});
      comparison.forEach(function(m){modelSelect.appendChild(h('option',{value:m.id,text:m.label}));});modelSelect.value=chosen;
      var levelSelect = h('select',{id:'rc-interval-level',class:'select','aria-label':'Prediction interval target coverage'});
      [80,90,95].forEach(function(v){levelSelect.appendChild(h('option',{value:v/100,text:v+'%'}));});levelSelect.value=coverage;
      var showBand = h('input',{id:'rc-show-interval',type:'checkbox',checked:'checked'});
      var options = h('div',{class:'controls',style:'display:flex;flex-wrap:wrap;align-items:end;gap:18px'},[
        h('label',{class:'ctrl-select',for:'rc-interval-model'},[h('span',{text:'Prediction interval for'}),modelSelect]),
        h('label',{class:'ctrl-select',for:'rc-interval-level'},[h('span',{text:'Target coverage'}),levelSelect]),
        h('label',{for:'rc-show-interval',style:'display:flex;align-items:center;gap:9px;min-height:44px'},[showBand,document.createTextNode('Show prediction interval')])]);
      s2.appendChild(h('div',{class:'controls'},[sl.wrap]));s2.appendChild(options);
      var levelNote=h('p',{class:'muted',style:'font-size:.8rem;line-height:1.6'});s2.appendChild(levelNote);
      var playbackHost=h('div',{class:'rc-playback'});s2.appendChild(playbackHost);
      var bF=K.box(s2,460);bF.id='recent-forecast-plot';bF._noPin=true;bF._solo=true;
      var summary=h('p',{class:'rc-interval-summary',role:'status','aria-live':'polite',style:'color:#e3c17c;font-size:.88rem;line-height:1.7'});s2.appendChild(summary);
      var details=h('details',{class:'rc-interval-details'},[h('summary',{text:'How this interval is calculated · counts and bounds'})]),method=h('p',{class:'rc-interval-method'}),tableSlot=h('div');details.appendChild(method);details.appendChild(tableSlot);
      details.appendChild(h('p',{class:'muted',text:'Data timing: these stored walk-forward forecasts use one historical data vintage. Calibration treats an observation as known at its monthly timestamp; publication delays and later data revisions are not replayed. Three-seed spread and full-test RMSE are not used to manufacture intervals. For the neural models, twenty resolved errors is a display minimum, not proof of stable coverage.'}));
      details.appendChild(h('p',{class:'muted'},[document.createTextNode('Background: '),h('a',{href:'https://otexts.com/fpp3/toolbox.html#distributional-forecasts-and-prediction-intervals',target:'_blank',rel:'noopener',text:'Forecasting: Principles and Practice'}),document.createTextNode('; '),h('a',{href:'https://arxiv.org/abs/2107.07511',target:'_blank',rel:'noopener',text:'conformal quantile ranks and assumptions'}),document.createTextNode('; '),h('a',{href:'https://arxiv.org/abs/2106.00170',target:'_blank',rel:'noopener',text:'why distribution shift needs more care'}),document.createTextNode('. This page uses descriptive historical-error ranges, not the adaptive algorithm in that paper.') ]));s2.appendChild(details);
      function chooseLevel(){var native=chosen==='arima'&&F&&F.hasNative(L,lab,o);if(native)coverage=.9;Array.prototype.forEach.call(levelSelect.options,function(option){option.disabled=native&&+option.value!==.9;});levelSelect.value=coverage;levelNote.textContent=native?'ARIMA has a saved 90% model interval. The other levels are unavailable in this export.':'Neural models have saved point forecasts. Target coverage uses only earlier, resolved errors for this same model and horizon.';}
      function draw(){
        chooseLevel();var selected=comparison.filter(function(m){return m.id===chosen;})[0],interval=F&&F.compute(L,selected,o,coverage),t=L.origins[o],a=Math.max(0,t-30),b=Math.min(L.dates.length-1,t+L.h),xs=L.dates.slice(a,b+1),fx=L.dates.slice(t,t+L.h+1),gold='#dfba68',visibility={};
        (bF.data||[]).forEach(function(trace){if(trace.uid&&trace.visible!==undefined)visibility[trace.uid]=trace.visible;});
        var traces=showBand.checked&&interval?F.traces(L,interval,gold,selected.label):[];
        traces.push({uid:'recent-actual',x:xs,y:L.index.slice(a,b+1),mode:'lines',name:'What happened',line:{color:'#f0f3ff',width:2.8},hovertemplate:'%{x}<br>%{y:.2f}<extra>Actual</extra>'});
        comparison.forEach(function(m){var hot=m.id===chosen;traces.push({uid:'recent-model-'+m.id,x:fx,y:[L.index[t]].concat(m.fc[o]),mode:'lines',name:m.label,line:{color:hot?gold:({arima:'#8a9ed6',dlinear:'#b99776',nhits:'#65a99c',patchtst:'#9e93c9'})[m.id],width:hot?3.3:1.6,dash:m.id==='arima'&&!hot?'dash':'solid'},opacity:hot?1:.72,hovertemplate:'%{x}<br>%{y:.2f}<extra>'+m.label+'</extra>'});});
        traces.forEach(function(trace){if(visibility[trace.uid]!==undefined)trace.visible=visibility[trace.uid];});
        bF._forecastInterval=interval;
        K.plot(bF,traces,{uirevision:'recent-forecast-view',paper_bgcolor:'#080f20',plot_bgcolor:'#080f20',font:{size:14,color:'#bdc8df'},xaxis:K.axis({type:'date',showgrid:false,tickfont:{size:13},rangeselector:{visible:false}}),yaxis:K.axis({title:{text:'Industrial production index',font:{size:14}},side:'right',gridcolor:'rgba(142,162,197,.11)',tickfont:{size:13},nticks:6}),margin:{l:18,r:72,t:80,b:48},legend:{font:{size:13},y:1.04},shapes:[{type:'line',x0:L.dates[t],x1:L.dates[t],yref:'paper',y0:0,y1:1,line:{color:gold,width:1.2,dash:'dot'}}],annotations:[{x:L.dates[t],y:1,yref:'paper',text:'Forecast from '+L.dates[t],showarrow:false,xanchor:'right',yanchor:'bottom',font:{color:gold,size:12}}]});
        if(interval){var final=interval.points[L.h-1];summary.textContent=selected.label+' · '+Math.round(interval.level*100)+'% '+(interval.method==='native-arima'?'model prediction interval':'target historical-error range')+' · '+(final.lower===null?'12-month range unavailable: '+final.count+' / '+interval.minSamples+' resolved errors.':('12 months ahead: '+num(final.lower,2)+'–'+num(final.upper,2)+' index points.'))+(showBand.checked?'':' Shading hidden.');method.textContent=F.describe(interval,selected.label);tableSlot.replaceChildren(K.table(F.headers,F.tableRows(interval).map(function(row){return {cells:row};})));}
        else summary.textContent='Interval tools could not load; the saved point forecasts remain available.';
      }
      sl.input.addEventListener('input',function(){o=+sl.input.value;sl.set(o);draw();});modelSelect.addEventListener('change',function(){chosen=modelSelect.value;draw();});levelSelect.addEventListener('change',function(){coverage=+levelSelect.value;draw();});showBand.addEventListener('change',draw);draw();
      var originPlayer=window.TimelinePlayer&&window.TimelinePlayer.bindRange(sl.input,{container:playbackHost,observeElement:bF,label:'Recent model forecast origin',format:function(v){return L.dates[L.origins[v]];},note:'Moves through saved forecast origins. The selected prediction interval updates using only information available at that origin; models are not retrained during replay.'});
      function inspectForecast(){if(originPlayer&&originPlayer.isPlaying())originPlayer.userPause();}bF.addEventListener('pointerdown',inspectForecast);bF.addEventListener('wheel',inspectForecast,{passive:true});
    }
    var beatNaive = R.new.filter(function (m) { return m.rmse < naive.rmse; }).length, beatArima = R.new.filter(function (m) { return m.rmse < arima.rmse; }).length, rank = all.map(function (m) { return m.id; }).indexOf(bestNew.id) + 1;
    K.findings(root, "What the recent models showed", [
      "The best of the three was " + bestNew.label + " at " + num(bestNew.rmse, 2) + "%, which ranks " + rank + " of the " + all.length + " models tested on this series. ARIMA, at " + num(arima.rmse, 2) + "%, " + (beatArima ? "was beaten by " + beatArima + " of them." : "was not beaten by any of them."),
      beatNaive + " of the 3 beat the naive forecast (" + num(naive.rmse, 2) + "%). The best of the older networks was the " + bestOld.label + " at " + num(bestOld.rmse, 2) + "%, so on this test the newer designs " + (bestNew.rmse < bestOld.rmse ? "are an improvement of " + num((1 - bestNew.rmse / bestOld.rmse) * 100, 0) + "%." : "are not an improvement."),
      "None of the three is better than the naive forecast by a margin the Diebold-Mariano test calls significant (p from " + num(Math.min.apply(null, R.new.map(function (m) { return m.p_vs_naive; })), 2) + " to " + num(Math.max.apply(null, R.new.map(function (m) { return m.p_vs_naive; })), 2) + "). The spread across seeds matters too: " + R.new.slice().sort(function (a, b) { return (Math.max.apply(null, b.seed_rmse) - Math.min.apply(null, b.seed_rmse)) - (Math.max.apply(null, a.seed_rmse) - Math.min.apply(null, a.seed_rmse)); })[0].label + " ranged from " + (function (m) { return num(Math.min.apply(null, m.seed_rmse), 2) + " to " + num(Math.max.apply(null, m.seed_rmse), 2); })(R.new.slice().sort(function (a, b) { return (Math.max.apply(null, b.seed_rmse) - Math.min.apply(null, b.seed_rmse)) - (Math.max.apply(null, a.seed_rmse) - Math.min.apply(null, a.seed_rmse)); })[0]) + " on nothing but the random start.",
      "That is a statement about this test, not about the models. Their published results come from benchmarks with many long series. One monthly series of a few hundred points is the setting where a statistical model with a handful of parameters is hardest to beat, and it is also the setting most business forecasts are made in.",
      "Pretrained foundation-model examples and saved official runs are explored separately in the forecasting research explorer. They are not ranked in this historical test: training provenance, datasets and evaluation protocols differ. Compare them under a shared protocol before treating one leaderboard as evidence of superiority.",
      "Method: lab/recent.py. Small versions written in Keras, sized for one series. Tuned with Optuna on validation forecasts from the 1980s, tested walking forward from 1990 with a refit each year, three seeds."
    ]);
    K.enhance(root);
  }
  window.Recent = { mount: function (parent) { var root = h("div", { class: "lab recent" }); parent.appendChild(root);
    Promise.all([K.loadScript("data/recent-data.js"), K.loadScript(K.PLOTLY_URL)]).then(function () { if (root.isConnected) build(root); }).catch(function () { root.appendChild(h("p", { class: "muted", text: "The recent-model results could not load." })); }); } };
})();
