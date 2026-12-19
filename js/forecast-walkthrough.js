/* Small, inspectable teaching calculations — never inference from paper weights.
 * Sources: official repositories/model cards and the TimeH2O paper, checked 19 Dec 2026.
 * API: build(container), selectModel(id, {scroll: false}), cleanup().
 * User model selections emit forecast-walkthrough:modelselect with detail {id}.
 */
(function () {
  "use strict";
  var host = null, refs = {}, selected = "freta", stage = 0, uid = 0;
  var STAGES = ["Inputs", "Representation", "Learning & adaptation", "Forecast", "Decision"];
  var defaults = { freta:{strength:80,shift:18}, timeh2o:{noise:8,quantile:90}, fit2mix:{drift:.4}, chronos:{promotion:25,schedule:true}, timeomni:{event:"closure",magnitude:40}, baseline:{period:4} };
  var settings = JSON.parse(JSON.stringify(defaults));
  var models = {
    freta: {
      name:"FreTA", color:"#d9b25f", kind:"An adapter around a frozen forecaster",
      question:"What if the pattern changes after the original model was trained?",
      hook:"Keep the original forecaster. Adjust small components that correct its trend and repeating patterns as new observations arrive.",
      offline:"Train a forecasting backbone on earlier data. FreTA wraps it with trend and spectral adapters; the backbone stays frozen during deployment.",
      request:"Update adapter parameters using observations that have actually arrived, including delayed feedback. Low-frequency shaping and a low-rank mixer can adjust relationships between variables.",
      cannot:"It cannot know an unannounced future regime change. A temporary spike can look like a lasting shift; delayed observations also limit how quickly adaptation can respond.",
      difference:"This toy fits a straight trend plus one sine/cosine pair to old and recent data. It blends their forecasts. It does not implement FreTA’s Legendre basis, complex spectral adapters or cross-variable mixer.",
      source:[['Official FreTA method & code','https://github.com/boshigao/FreTA'],['Research paper','https://arxiv.org/abs/2612.18035']],
      steps:[
        ["Two eras of the same signal","The input is a multivariate history and the backbone’s forecast. Recently observed outcomes supply feedback; unseen future outcomes must remain hidden.","The first 16 toy days have a small repeating wave. The next 16 have a higher level and a larger wave. Change the level shift to see why an old fit becomes stale."],
        ["Separate slow movement from repeating waves","FreTA uses a low-order polynomial basis for trend, frequency-specific calibration for cycles, and spectral mixing between variables. A frequency says how often a pattern repeats; its amplitude says how large the swing is.","Our least-squares fit separates level + slope from one eight-day wave. The amplitudes below are calculated from the fitted sine and cosine coefficients, not neural representations."],
        ["Update the correction, keep the backbone","FreTA adapts small modules around the frozen backbone using available feedback. It is a deployment update process, not another full training run.","The teaching lever blends an old fit and a recent fit. At 0% it keeps the old forecast; at 100% it uses the recent fit completely. This slider is not an official FreTA hyperparameter."],
        ["Add the learned correction","The adjusted signal passes through the frozen backbone and output adapters to produce a forecast. The original model’s strengths can be retained while correcting shifts.","The dashed path is the old fit. The gold path is the computed blend. This point-forecast sketch has no calibrated uncertainty interval."],
        ["Decide whether adaptation earns its place","Evaluate rolling forecast errors after a shift and keep a rollback option. Multiple variables can inform the correction, but this does not establish causal effects.","The capacity number is the largest forecast over the next eight days. It illustrates how a changed forecast changes a planning action; it is not a recommended stock policy."]
      ]
    },
    timeh2o: {
      name:"TimeH2O", color:"#bfa1f7", kind:"A pretrained probabilistic forecasting rule",
      question:"How does a history become a range of plausible futures?",
      hook:"Learn how histories continue across many examples, then return several quantiles for a new series.",
      offline:"Train on real series and synthetic temporal causal processes. Withheld spans teach the decoder to forecast. Train the known-future covariate adapter separately with the backbone frozen.",
      request:"Provide the new history and any available future covariates. Forecasting uses learned weights without fitting a new local model. Supported patch sizes can be ensembled.",
      cannot:"Synthetic causal training does not identify real-world causes. New dynamics or unreliable future drivers can produce miscalibrated quantiles; validate local coverage.",
      difference:"This toy uses a straight-line fit and a residual-based Normal band. TimeH2O instead predicts quantiles with a pretrained neural decoder. The toy has no causal simulator, foundation weights or trained covariate adapter.",
      source:[['TimeH2O paper · method & training','https://arxiv.org/html/2612.13597v1'],['Official model card','https://huggingface.co/h2oai/timeh2o-v1']],
      steps:[
        ["History, roles and missing values","Observed values, missingness flags and known-future covariates tell the model what information is available.","Raise observed scatter. The visible history becomes noisier; the simple teaching interval widens."],
        ["Turn small blocks into numerical tokens","TimeH2O scales values and groups them into patches. A patch is a short ordered block, not a written word.","Below, the last four observations are transformed with asinh((value − mean) / standard deviation). These are inspectable input values, not learned token embeddings."],
        ["Learn across examples before this request","The pretrained decoder learns continuation patterns and uncertainty. Its synthetic training processes include trends, cycles and relationships between series.","Our browser instead fits one line to the visible history. The comparison teaches what a quantile means, not how the foundation network computes it."],
        ["Predict quantiles at each future step","TimeH2O returns nine marginal quantiles per step. These are different probability levels, not nine competing models.","Toy Q10 to Q90 is a nominal 80% range under a Normal assumption. It is not a promise that 80% of this particular future will be inside it."],
        ["Choose a quantile for the decision","A higher quantile can support a decision where shortages cost more than excess capacity.","Switch planning level between Q50 and Q90. The forecast distribution stays the same; only the chosen capacity changes. This toy has no measured coverage guarantee."]
      ]
    },
    fit2mix: {
      name:"Fit2Mix", color:"#65c8ba", kind:"Local fits plus a small pretrained readout",
      question:"Can a handful of fitted patterns compete without a huge network?",
      hook:"Fit several simple continuations, check how they would have worked in the visible past, then combine them using a small learned readout.",
      offline:"Train a shared 2,430-parameter hierarchical readout to map reliability evidence into mixing weights. The released weights are reused across forecasting requests.",
      request:"Fit local operators on the new history. Backtest them at earlier origins, feed their error and cycle-support features into the frozen readout, then combine short and long history banks with bounded fusion.",
      cannot:"A mixture cannot invent a useful pattern missing from its operators. The released multichannel API forecasts channels independently; it does not learn cross-variable or free-text effects at request time.",
      difference:"This toy has three operators and inverse-error weights. Official Fit2Mix has a broader operator bank, a pretrained hierarchical readout and bounded dual-bank fusion. Its small shared parameter count excludes local fitting work.",
      source:[['Official Fit2Mix method & release','https://github.com/Oryxo/Fit2Mix'],['Research paper','https://arxiv.org/abs/2612.04974']],
      steps:[
        ["Give each operator the same history","A lookback window, desired horizon and seasonal-period information define the request. Local operators are fitted from these observed values.","Change the upward trend. The same repeating pattern is still present, but a simple repeat becomes increasingly stale."],
        ["Represent the future as candidate paths","Different operators extrapolate different patterns: levels, trends, cycles, phase templates and residual dynamics. The representation is a bank of trajectories and reliability features.","Our three candidates are a recent average, a straight trend, and a repeat of the last six days. They disagree about how the next eight days develop."],
        ["Replay the past before choosing weights","Backtests start inside the visible history. The readout sees error and cycle-support summaries and returns convex weights: nonnegative weights that add to one.","We replay six-day forecasts from days 18, 24 and 30, each fitted only on its prefix. A candidate gets weight proportional to 1 / (1 + its average absolute error). This substitutes for the official readout."],
        ["Mix the full trajectories","Fit2Mix combines candidate trajectories and controls the long-history bank’s influence. Its released output is a point forecast.","Our green path is the weighted sum. The dashed path uses equal weights. A small change in history can change both the fitted candidates and their weights."],
        ["Spend complexity where it improves the result","Measure accuracy alongside actual CPU latency and memory. A tiny shared readout does not remove the cost of fitting and historical replay.","The toy planning number is the peak of the mixed eight-day path. There is no probability band here; uncertainty would need a separately validated method."]
      ]
    },
    chronos: {
      name:"Chronos-2", color:"#91a5ff", kind:"A foundation model for related numerical signals",
      question:"What changes when the model can see a planned promotion?",
      hook:"Process the target, related series and available drivers together, so useful relationships can influence the forecast.",
      offline:"Pretrain a 120M-parameter encoder on real and synthetic time series. It learns temporal patterns and how information from related series and covariates can help.",
      request:"Keep weights fixed for zero-shot use. Group attention shares information within the supplied forecasting group. Past-only and known-future covariates have different availability.",
      cannot:"It cannot use future realised sales or weather that were unknown at the forecast cutoff. Correlation is not a causal promotion effect. Chronos-2 itself does not read an operational report as free text.",
      difference:"This toy uses linear regression on one related signal and a promotion flag. It has no attention or pretrained weights. The related signal’s future is extrapolated from its history, never read from a future target.",
      source:[['Amazon Chronos-2 model card','https://huggingface.co/amazon/chronos-2'],['Official Chronos source','https://github.com/amazon-science/chronos-forecasting']],
      steps:[
        ["Keep targets and drivers distinct","The target is what you forecast. A covariate is another input, such as a calendar or scheduled promotion. Related series can contribute observations too.","The target’s future is hidden. The future promotion schedule is known. The companion signal has only a visible past; the toy extrapolates it before using it."],
        ["Let related numerical contexts interact","Chronos-2 uses group attention across related series and covariates, alongside temporal processing.","The small matrix below makes the input roles visible. Regression coefficients explain this toy calculation; they are not attention weights or parameters extracted from Chronos-2."],
        ["Use pretrained weights on a new group","Zero-shot forecasting conditions on the supplied context without updating the model’s weights.","Our regression is fitted locally from 24 observed rows. The fitted promotion coefficient lets us show a transparent numerical response to changing the schedule."],
        ["Condition the numerical forecast","Chronos-2 produces multi-step quantile forecasts. Extra inputs help only when their relationship is useful.","The dashed path excludes future promotions. Turn the schedule off: the two paths coincide. This small point-forecast example does not reproduce the model’s quantiles."],
        ["Test whether the extra input helps","Compare forecasts with and without drivers using the exact information available at each historical cutoff.","The capacity difference shown here comes only from the entered promotion schedule. A real deployment needs evidence that the promotion relationship persists."]
      ]
    },
    timeomni: {
      name:"TimeOmni-o1", color:"#ec9fae", kind:"A time-series model and language model coupled both ways",
      question:"How can an event report change a numerical forecast?",
      hook:"Encode the series for a language model, combine it with context, then feed a compressed language representation back into the time-series forecaster.",
      offline:"Start from pretrained time-series and language models. Train their coupling on multimodal tasks: series-to-language compression, feedback compression and gated cross-attention. The released training setup updates the time-series model and uses LoRA for the language model.",
      request:"Encode the observed series, process it together with the text, generate a forecasting instruction, and feed language hidden states back to the time-series model. Ordinary inference does not train a new coupling for each note.",
      cannot:"A plausible explanation does not prove that an event will cause the claimed change. Reports can be stale, irrelevant or false. The inspected release provides code but not trained coupled-model weights or MMTR data.",
      difference:"This toy selects a fixed event template and applies an explicit percentage rule. No language model interprets text and no learned bidirectional adapter runs here. The wrong-sign option is an intentionally misleading note.",
      source:[['Official TimeOmni-o1 architecture & availability','https://github.com/OpenTSLab/TimeOmni-o1'],['Research paper','https://arxiv.org/abs/2611.12902']],
      steps:[
        ["Read numbers and a timestamped event","The input combines observed numerical history and accompanying text. The series and the note describe different aspects of the same forecasting problem.","Choose a closure, campaign, no note or an incorrect note. The history stays unchanged. Each template is declared before the eight-day forecast begins."],
        ["Compress the series for the language model","A sliding-window Q-Former turns time-series patch representations into a compact soft prompt. The language model reads that representation alongside text.","Our visible summary contains a fitted level, slope and eight-day wave. It illustrates compression only; it is not the model’s soft prompt."],
        ["Send language information back to the forecaster","A second Q-Former compresses language hidden states. Gated cross-attention injects that feedback into the time-series model, where numerical forecasting remains.","The toy feedback is just {start, end, effect}. It shows where context enters the numerical calculation. The actual learned interface is a tensor, not this hand-written rule."],
        ["Forecast conditionally on the context","The coupled time-series model produces quantiles conditioned on language feedback. The text pathway can change the numerical result, rather than merely describe it afterwards.","The toy only adjusts days 3–5. Switching to the wrong-sign note increases those days despite a closure. No confidence interval is claimed for this rule."],
        ["Compare the context-aware action with a fallback","Keep event timestamps and provenance, and test the numerical result with the context removed or contradicted.","The sum over event days is a simple staffing proxy. Observe how a false note changes it even though every historical observation is identical."]
      ]
    },
    baseline: {
      name:"Seasonal naive", color:"#aab4cf", kind:"A transparent reference forecast",
      question:"What if the last cycle simply repeats?",
      hook:"Copy the last observed cycle into the future. This reference helps establish whether added complexity is useful.",
      offline:"Nothing is pretrained. Choose a meaningful seasonal period for the problem.",
      request:"Read the final complete cycle and repeat it for as many future steps as needed.",
      cannot:"It cannot infer a trend, an event, a covariate effect or changing seasonal amplitude. Choosing the wrong cycle copies the wrong pattern.",
      difference:"This is the actual seasonal-naive rule applied to toy data. It remains a synthetic teaching example, not an evaluation on a real demand series.",
      source:[['Forecasting: Principles and Practice · simple methods','https://otexts.com/fpp3/simple-methods.html']],
      steps:[
        ["Choose the cycle length","The only inputs are the observed series, horizon and assumed period.","The toy contains a four-day pattern. Switch to a six-day assumption to see what copying the wrong cycle does."],
        ["Store the last complete cycle","There are no learned embeddings or hidden states. The representation is simply the final cycle of observations.","The highlighted array below is exactly what will be repeated."],
        ["No training or local optimisation","The rule needs no parameter fitting. Its useful assumption is that the same seasonal positions recur.","For future day h, use cycle[(h − 1) modulo period]."],
        ["Copy values into the horizon","Each predicted value equals an observed value at the matching position of the previous cycle.","The dashed line uses the correct four-day period. The selected line uses your period choice."],
        ["Give complexity something to beat","Compare more elaborate models with this baseline on genuinely later observations.","The toy peak is a simple planning reference. Repetition alone gives no calibrated uncertainty estimate."]
      ]
    }
  };
  function mean(a) { return a.reduce(function(s,x){return s+x;},0)/a.length; }
  function range(n,fn) { return Array.from({length:n},function(_,i){return fn(i);}); }
  function sum(a) { return a.reduce(function(s,x){return s+x;},0); }
  function fmt(x,n) { return Number(x).toLocaleString("en-GB",{maximumFractionDigits:n==null?1:n,minimumFractionDigits:n||0}); }
  function list(a) { return "["+a.map(function(v){return typeof v==="number"?fmt(v,1):v;}).join(", ")+"]"; }
  function sd(a) { var m=mean(a);return Math.sqrt(mean(a.map(function(x){return Math.pow(x-m,2);}))); }
  function dot(a,b) { return sum(a.map(function(x,i){return x*b[i];})); }
  // Small unregularised least-squares solver; all teaching designs have full rank.
  function fit(X,y) {
    var n=X[0].length,A=range(n,function(i){return range(n+1,function(j){return j===n?sum(X.map(function(r,k){return r[i]*y[k];})):sum(X.map(function(r){return r[i]*r[j];}));});});
    for(var i=0;i<n;i++){var p=i;for(var r=i+1;r<n;r++)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;var row=A[i];A[i]=A[p];A[p]=row;var d=A[i][i]||1e-10;for(var c=i;c<=n;c++)A[i][c]/=d;for(r=0;r<n;r++)if(r!==i){var k=A[r][i];for(c=i;c<=n;c++)A[r][c]-=k*A[i][c];}}
    return A.map(function(r){return r[n];});
  }
  function waveFeatures(t) { return [1,t,Math.sin(2*Math.PI*t/8),Math.cos(2*Math.PI*t/8)]; }
  function waveFit(y,start) { return fit(y.map(function(_,i){return waveFeatures((start||0)+i);}),y); }
  function wavePredict(b,start,n) { return range(n,function(i){return dot(waveFeatures(start+i),b);}); }
  function lineFit(y) { return fit(y.map(function(_,i){return [1,i];}),y); }
  function repeat(y,n,p) { return range(n,function(i){return y[y.length-p+i%p];}); }
  function fretaToy(s) {
    var y=range(32,function(t){return 100+.3*t+(t>=16?s.shift:0)+(t>=16?18:10)*Math.sin(2*Math.PI*t/8);});
    var old=waveFit(y.slice(0,16),0),recent=waveFit(y.slice(16),16),base=wavePredict(old,32,8),fresh=wavePredict(recent,32,8),a=s.strength/100;
    var pred=base.map(function(x,i){return x+a*(fresh[i]-x);});
    return {history:y,baseline:base,pred:pred,old:old,recent:recent,fresh:fresh,weights:[1-a,a],equation:fmt(base[2])+" + "+fmt(a,2)+" × ("+fmt(fresh[2])+" − "+fmt(base[2])+") = "+fmt(pred[2])+" units on day 3",metric:[['Frozen peak',Math.max.apply(null,base),'units · next 8 days'],['Adapted peak',Math.max.apply(null,pred),'units · next 8 days'],['Capacity change',Math.max.apply(null,pred)-Math.max.apply(null,base),'units · same history']],decision:Math.ceil(Math.max.apply(null,pred)),decisionLabel:"units of peak daily capacity",decisionText:"The old fit would plan for "+fmt(Math.ceil(Math.max.apply(null,base)),0)+" units. The selected correction changes that by "+fmt(Math.ceil(Math.max.apply(null,pred))-Math.ceil(Math.max.apply(null,base)),0)+" units."};
  }
  function timeh2oToy(s) {
    var pattern=[-.8,.6,-1.2,1.1,.3,-.4,1.4,-1],y=range(24,function(t){return 85+.6*t+s.noise*pattern[t%8];});
    var b=lineFit(y),pred=range(8,function(i){return b[0]+b[1]*(24+i);}),res=y.map(function(v,i){return v-b[0]-b[1]*i;}),sigma=sd(res);
    var width=range(8,function(i){return 1.2815515655*sigma*Math.sqrt(1+(i+1)/24);}),lo=pred.map(function(v,i){return v-width[i];}),hi=pred.map(function(v,i){return v+width[i];});
    var baseWidth=width[0]*(2/Math.max(s.noise,.001)),order=s.quantile===90?hi[0]:pred[0];
    return {history:y,baseline:pred.slice(),pred:pred,lower:lo,upper:hi,beta:b,sigma:sigma,scale:sd(y),location:mean(y),width:width,equation:fmt(pred[0])+" + 1.282 × "+fmt(sigma)+" × √(1 + 1/24) = "+fmt(hi[0])+" units at toy Q90",metric:[['Low-scatter range',2*baseWidth,'Q90 − Q10 · scatter = 2'],['Selected range',2*width[0],'Q90 − Q10 · day 1'],['Plan at Q'+s.quantile,order,'units · day 1']],decision:Math.ceil(order),decisionLabel:"units planned for day 1",decisionText:"Q50 is "+fmt(pred[0])+" units; Q90 is "+fmt(hi[0])+". Selecting Q90 reserves "+fmt(hi[0]-pred[0])+" extra units without changing the median forecast."};
  }
  function operators(y,n) { var b=lineFit(y.slice(-12)),level=mean(y.slice(-6));return [range(n,function(){return level;}),range(n,function(i){return b[0]+b[1]*(12+i);}),repeat(y,n,6)]; }
  function fit2mixToy(s) {
    var y=range(36,function(t){return 100+s.drift*t+12*Math.sin(2*Math.PI*t/6)+[1,-1,0,1,-1,0][t%6];}),errs=[0,0,0];
    [18,24,30].forEach(function(o){operators(y.slice(0,o),6).forEach(function(p,j){errs[j]+=mean(p.map(function(v,k){return Math.abs(v-y[o+k]);}))/3;});});
    var raw=errs.map(function(e){return 1/(1+e);}),weights=raw.map(function(w){return w/sum(raw);}),paths=operators(y,8);
    var base=range(8,function(i){return mean(paths.map(function(p){return p[i];}));}),pred=range(8,function(i){return dot(paths.map(function(p){return p[i];}),weights);});
    return {history:y,baseline:base,pred:pred,paths:paths,errors:errs,weights:weights,equation:paths.map(function(p,i){return fmt(weights[i],2)+" × "+fmt(p[0]);}).join(" + ")+" = "+fmt(pred[0])+" units on day 1",metric:[['Equal-mix day 1',base[0],'units · three candidates'],['Weighted day 1',pred[0],'units · historical reliability'],['Largest weight',100*Math.max.apply(null,weights),'% · '+['recent average','straight trend','seasonal repeat'][weights.indexOf(Math.max.apply(null,weights))]]],decision:Math.ceil(Math.max.apply(null,pred)),decisionLabel:"units of peak daily capacity",decisionText:"The mixture uses all three paths. The most reliable candidate in these small historical replays receives "+fmt(100*Math.max.apply(null,weights),0)+"% of the weight."};
  }
  function chronosToy(s) {
    var x=range(24,function(t){return 40+.6*t+4*Math.sin(2*Math.PI*t/8);}),prom=range(24,function(t){return [0,.1,0,.3,.2,0][t%6];}),y=x.map(function(v,i){return 60+.8*v+60*prom[i]+[.4,-.4,0][i%3];});
    var b=fit(x.map(function(v,i){return [1,v,prom[i]];}),y),xf=wavePredict(waveFit(x,0),24,8),pf=range(8,function(i){return i>=2&&i<5?s.promotion/100:0;});
    var base=xf.map(function(v){return b[0]+b[1]*v;}),pred=base.map(function(v,i){return v+(s.schedule?b[2]*pf[i]:0);});
    return {history:y,baseline:base,pred:pred,related:x,futureRelated:xf,pastPromo:prom,futurePromo:pf,beta:b,equation:fmt(base[3])+" + "+fmt(b[2])+" × "+fmt(s.schedule?pf[3]:0,2)+" = "+fmt(pred[3])+" units on day 4",metric:[['Without schedule',base[3],'units · day 4'],['Selected inputs',pred[3],'units · day 4'],['Schedule contribution',pred[3]-base[3],'units · same target history']],decision:Math.ceil(Math.max.apply(null,pred)),decisionLabel:"units of peak daily capacity",decisionText:"The promotion schedule changes day-4 capacity by "+fmt(pred[3]-base[3])+" units in this fitted toy relationship. Unchecking the schedule removes that contribution."};
  }
  function timeomniToy(s) {
    var y=range(24,function(t){return 100+.4*t+8*Math.sin(2*Math.PI*t/8);}),b=waveFit(y,0),base=wavePredict(b,24,8),sign=s.event==='closure'?-1:s.event==='none'?0:1,effect=sign*s.magnitude/100;
    var pred=base.map(function(v,i){return v*(i>=2&&i<5?1+effect:1);}),eventBase=sum(base.slice(2,5)),eventPred=sum(pred.slice(2,5));
    var note=s.event==='none'?'No event note is supplied.':s.event==='closure'?'Published before day 1: partial closure on days 3–5. Assume demand falls by '+s.magnitude+'%.':s.event==='campaign'?'Published before day 1: campaign on days 3–5. Assume demand rises by '+s.magnitude+'%.':'Incorrect note: a closure on days 3–5 is said to RAISE demand by '+s.magnitude+'%.';
    return {history:y,baseline:base,pred:pred,beta:b,note:note,effect:effect,equation:fmt(base[3])+" × (1 "+(effect<0?'−':'+')+" "+fmt(Math.abs(effect),2)+") = "+fmt(pred[3])+" units on day 4",metric:[['Numbers only',eventBase,'units · event days 3–5'],['With selected note',eventPred,'units · event days 3–5'],['Context contribution',eventPred-eventBase,'units · identical history']],decision:Math.ceil(eventPred),decisionLabel:"units planned across event days",decisionText:"The numerical fallback totals "+fmt(eventBase)+" units. The note changes the plan by "+fmt(eventPred-eventBase)+" units. This is the declared rule’s consequence, not evidence that its assumption is true."};
  }
  function baselineToy(s) { var y=[90,100,120,100,92,102,122,102,94,104,124,104],base=repeat(y,8,4),pred=repeat(y,8,s.period);return {history:y,baseline:base,pred:pred,cycle:y.slice(-s.period),equation:"lastCycle[(1 − 1) % "+s.period+"] = "+fmt(pred[0])+" units on day 1",metric:[['Four-day reference',base[0],'units · day 1'],['Selected cycle',pred[0],'units · day 1'],['Assumed period',s.period,'days · copied from history']],decision:Math.max.apply(null,pred),decisionLabel:"units of peak daily capacity",decisionText:"The next eight values are copied directly from the last "+s.period+" observations. A baseline gives a clear comparison before adding model complexity."}; }
  var engines={freta:fretaToy,timeh2o:timeh2oToy,fit2mix:fit2mixToy,chronos:chronosToy,timeomni:timeomniToy,baseline:baselineToy};
  function el(tag,attrs,children) { var n=document.createElement(tag);Object.keys(attrs||{}).forEach(function(k){if(k==='text')n.textContent=attrs[k];else n.setAttribute(k,attrs[k]);});(children||[]).forEach(function(c){if(c)n.appendChild(c);});return n; }
  function p(t,cls) { return el('p',{text:t,class:cls||''}); }
  function svg(tag,attrs,t) { var n=document.createElementNS('http://www.w3.org/2000/svg',tag);Object.keys(attrs||{}).forEach(function(k){n.setAttribute(k,attrs[k]);});if(t!=null)n.textContent=t;return n; }
  function button(t,fn,cls) {var b=el('button',{type:'button',text:t,class:cls||''});b.addEventListener('click',fn);return b;}
  function clear(n) { while(n.firstChild)n.removeChild(n.firstChild); }
  function arrayRow(title,values,start,masked) {var wrap=el('div',{class:'fw-array-row'},[el('span',{class:'fw-array-title',text:title})]),grid=el('div',{class:'fw-array'});values.forEach(function(v,i){grid.appendChild(el('div',{class:'fw-cell'+(masked?' fw-masked':''),text:typeof v==='number'?fmt(v):String(v)},[el('small',{text:'day '+(start+i)})]));});wrap.appendChild(grid);return wrap;}
  function kv(items) { return el('div',{class:'fw-kv'},items.map(function(r){return el('div',{},[el('span',{text:r[0]}),el('strong',{text:String(r[1])})]);})); }
  function table(head,rows) {return el('div',{class:'fw-table-wrap',tabindex:'0',role:'region','aria-label':'Numerical walkthrough values'},[el('table',{},[el('thead',{},[el('tr',{},head.map(function(x){return el('th',{scope:'col',text:x});}))]),el('tbody',{},rows.map(function(r){return el('tr',{},r.map(function(v,i){return el(i?'td':'th',{text:String(v),scope:i?'':'row'});}));}))])]);}
  function bars(names,values,suffix,max) { var m=max||Math.max.apply(null,values)||1;return el('div',{class:'fw-bars'},values.map(function(v,i){var fill=el('i',{class:'fw-fill'});fill.style.width=(100*Math.max(0,v)/m)+'%';return el('div',{class:'fw-bar'},[el('span',{text:names[i]}),el('span',{class:'fw-track'},[fill]),el('span',{text:fmt(v)+suffix})]);})); }
  function plot(d,options) {
    options=options||{};var W=620,H=270,L=42,R=16,T=25,B=36,n=d.history.length,start=Math.max(0,n-16),showFuture=!options.historyOnly;
    var all=d.history.slice(start).concat(showFuture?d.pred.concat(d.baseline,d.upper||[],d.lower||[]):[]),min=Math.min.apply(null,all)-5,max=Math.max.apply(null,all)+5,end=showFuture?n+7:n-1;
    if(options.paths)options.paths.forEach(function(a){min=Math.min(min,Math.min.apply(null,a)-5);max=Math.max(max,Math.max.apply(null,a)+5);});
    var x=function(t){return L+(t-start)/(end-start)*(W-L-R);},y=function(v){return H-B-(v-min)/(max-min)*(H-T-B);};
    var g=svg('svg',{viewBox:'0 0 '+W+' '+H,role:'img','aria-label':options.historyOnly?'Observed toy history. Future values remain hidden.':'Toy forecast: selected result and reference across eight future days. Numerical values are shown in the walkthrough.'});
    g.appendChild(svg('title',{},options.historyOnly?'Observed history only':'Synthetic teaching calculation, not an official model forecast'));
    for(var j=0;j<4;j++){var v=min+j/3*(max-min);g.appendChild(svg('line',{x1:L,y1:y(v),x2:W-R,y2:y(v),stroke:'#26334c'}));g.appendChild(svg('text',{x:L-7,y:y(v)+4,'text-anchor':'end',fill:'#a4b4d7','font-size':11},fmt(v,0)));}
    function path(a,offset,color,dash,width){var pathD=a.map(function(v,i){return(i?'L':'M')+x(offset+i).toFixed(2)+','+y(v).toFixed(2);}).join(' ');g.appendChild(svg('path',{d:pathD,fill:'none',stroke:color,'stroke-width':width||2,'stroke-dasharray':dash||'','stroke-linecap':'round','stroke-linejoin':'round'}));}
    if(showFuture){var cut=x(n-.5);g.appendChild(svg('rect',{x:cut,y:T,width:W-R-cut,height:H-T-B,fill:models[selected].color,opacity:.04}));g.appendChild(svg('line',{x1:cut,y1:T,x2:cut,y2:H-B,stroke:'#7686aa','stroke-dasharray':'4 4'}));g.appendChild(svg('text',{x:cut+5,y:15,fill:'#c5cde2','font-size':11},'future · hidden targets'));if(d.upper){var points=d.upper.map(function(v,i){return x(n+i)+','+y(v);}).concat(d.lower.map(function(v,i){return x(n+i)+','+y(v);}).reverse()).join(' ');g.appendChild(svg('polygon',{points:points,fill:models[selected].color,opacity:.19}));}path(d.baseline,n,'#a4b0cb','5 5',2);if(options.paths)options.paths.forEach(function(a,i){path(a,n,['#91a5ff','#d9b25f','#ec9fae'][i],'3 4',1.5);});path(d.pred,n,models[selected].color,'',3);}
    path(d.history.slice(start),start,'#b7c7e8','',2);g.appendChild(svg('text',{x:L,y:H-12,fill:'#a4b4d7','font-size':11},'observed history'));g.appendChild(svg('text',{x:W-R,y:H-12,'text-anchor':'end',fill:'#a4b4d7','font-size':11},showFuture?'forecast day 8':'latest observation'));return g;
  }
  function control(label,key,type,opts) {
    opts=opts||{};var id='fw-'+uid+'-'+selected+'-'+key,wrap=el('div',{class:'fw-control'}),lab=el('label',{for:id,text:label}),input;
    if(type==='select'){input=el('select',{id:id});opts.options.forEach(function(v){input.appendChild(el('option',{value:String(v[0]),text:v[1]}));});input.value=String(settings[selected][key]);}
    else if(type==='checkbox'){input=el('input',{id:id,type:'checkbox'});input.checked=settings[selected][key];lab.className='fw-check-label';lab.prepend(input);}
    else {input=el('input',{id:id,type:'range',min:opts.min,max:opts.max,step:opts.step||1,value:settings[selected][key]});var out=el('output',{for:id,text:fmt(settings[selected][key])+(opts.suffix||'')});lab.appendChild(out);input.addEventListener('input',function(){out.textContent=fmt(Number(input.value))+(opts.suffix||'');});}
    input.addEventListener(type==='range'?'input':'change',function(){settings[selected][key]=type==='checkbox'?input.checked:(key==='event'?input.value:Number(input.value));renderResults();});
    wrap.appendChild(lab);if(type!=='checkbox')wrap.appendChild(input);if(opts.hint)wrap.appendChild(el('small',{text:opts.hint}));return wrap;
  }
  function buildControls() {clear(refs.controls);var add=function(c){refs.controls.appendChild(c);};
    if(selected==='freta'){add(control('Recent level shift','shift','range',{min:0,max:30,suffix:' units'}));add(control('Use the recent fit','strength','range',{min:0,max:100,step:10,suffix:'%',hint:'0% = frozen old fit · 100% = recent fit'}));}
    if(selected==='timeh2o'){add(control('Observed scatter','noise','range',{min:2,max:16,suffix:' units'}));add(control('Planning quantile','quantile','select',{options:[[50,'Q50 · median demand'],[90,'Q90 · more shortage protection']]}));}
    if(selected==='fit2mix')add(control('Upward drift in the input','drift','range',{min:0,max:2,step:.1,suffix:' units / day',hint:'Historical replay recomputes all three weights.'}));
    if(selected==='chronos'){add(control('Planned discount on days 3–5','promotion','range',{min:0,max:40,step:5,suffix:'%'}));add(control('Supply the future promotion schedule','schedule','checkbox',{hint:'Future target values are never supplied.'}));}
    if(selected==='timeomni'){add(control('Event context','event','select',{options:[['closure','Closure · lower demand'],['campaign','Campaign · higher demand'],['none','No context · numerical fallback'],['wrong','Wrong-sign closure note']]}));add(control('Assumed event effect','magnitude','range',{min:10,max:70,step:5,suffix:'%',hint:'An explicit toy assumption, not an effect estimated by an LLM.'}));}
    if(selected==='baseline')add(control('Assumed cycle length','period','select',{options:[[4,'4 days · matches the toy pattern'],[6,'6 days · deliberately wrong period']]}));
  }
  function visualInput(d,s) {var v=refs.visual;v.appendChild(el('h4',{text:'Inspect the actual toy inputs'}));v.appendChild(arrayRow('Last eight observed target values',d.history.slice(-8),d.history.length-7));v.appendChild(arrayRow('Future target values: unavailable',range(8,function(){return '?';}),1,true));if(selected==='chronos'){v.appendChild(arrayRow('Past companion signal',d.related.slice(-8),17));v.appendChild(arrayRow('Known future discount (%)'+(s.schedule?'':' · withheld by your choice'),d.futurePromo.map(function(x){return s.schedule?x*100:'?';}),1,!s.schedule));}if(selected==='timeomni')v.appendChild(p(d.note,'fw-context'));v.appendChild(plot(d,{historyOnly:true}));v.appendChild(p('All units, dates and observations in this walkthrough are invented teaching data.','fw-plot-caption'));}
  function visualRepresentation(d,s) {var v=refs.visual;v.appendChild(el('h4',{text:'A representation makes a useful pattern easier to use'}));
    if(selected==='freta'){var amp=function(b){return Math.hypot(b[2],b[3]);};v.appendChild(kv([['Old slope',fmt(d.old[1],2)+' / day'],['Recent slope',fmt(d.recent[1],2)+' / day'],['Old level at cutoff',fmt(d.old[0]+32*d.old[1])],['Recent level at cutoff',fmt(d.recent[0]+32*d.recent[1])]]));v.appendChild(bars(['Old wave','Recent wave'],[amp(d.old),amp(d.recent)],' units',22));v.appendChild(p('One wave every eight days. Amplitude = √(sine coefficient² + cosine coefficient²). The trend and wave together reconstruct the toy signal.','fw-note'));v.appendChild(plot(d));}
    if(selected==='timeh2o'){var vals=d.history.slice(-4),z=vals.map(function(x){return Math.asinh((x-d.location)/d.scale);});v.appendChild(kv([['Mean through latest patch',fmt(d.location)],['Standard deviation',fmt(d.scale)]]));v.appendChild(el('div',{class:'fw-patches'},[el('div',{class:'fw-patch'},[el('small',{text:'Four raw observations'}),document.createTextNode(list(vals))]),el('div',{class:'fw-patch'},[el('small',{text:'Four scaled values'}),document.createTextNode(list(z))])]));v.appendChild(p('Each ordered block is projected to a learned vector in the real network. The future target patch remains masked; an observed zero would still be a visible value.','fw-note'));v.appendChild(arrayRow('Future target patch',range(8,function(){return '?';}),1,true));}
    if(selected==='fit2mix'){v.appendChild(table(['Toy operator','Next day','What it assumes'],[['Recent average',fmt(d.paths[0][0]),'Stable level'],['Straight trend',fmt(d.paths[1][0]),'Slope continues'],['Seasonal repeat',fmt(d.paths[2][0]),'Last 6 days repeat']]));v.appendChild(plot(d,{paths:d.paths}));v.appendChild(p('Candidate paths: blue = recent average; gold = trend; pink = repeat. Green = mixture.','fw-note'));}
    if(selected==='chronos'){v.appendChild(table(['Input role','Latest observed','Forecast day 4'],[['Target demand',fmt(d.history[23]),'? · hidden'],['Companion signal',fmt(d.related[23]),fmt(d.futureRelated[3])+' · extrapolated'],['Promotion',fmt(d.pastPromo[23]*100)+'%',s.schedule?fmt(d.futurePromo[3]*100)+'% · known':'? · withheld']]));v.appendChild(kv([['Toy companion coefficient',fmt(d.beta[1],2)],['Toy discount coefficient',fmt(d.beta[2],1)]]));v.appendChild(p('A discount of 0.25 means 25%, so the toy discount contribution is coefficient × 0.25. It is an association fitted in the toy history.','fw-note'));}
    if(selected==='timeomni'){v.appendChild(kv([['Toy level at forecast origin',fmt(dot(waveFeatures(24),d.beta))],['Toy slope',fmt(d.beta[1],2)+' / day'],['Repeating-wave amplitude',fmt(Math.hypot(d.beta[2],d.beta[3]))],['Series → language', 'compressed context']]));v.appendChild(p(d.note,'fw-context'));v.appendChild(el('div',{class:'fw-patch'},[el('small',{text:'Language → series · transparent toy feedback'}),document.createTextNode('{ start: 3, end: 5, effect: '+fmt(d.effect,2)+' }')]));v.appendChild(p('The real model exchanges learned vectors in both directions. This display names the information flow without pretending to show its hidden tensors.','fw-note'));}
    if(selected==='baseline'){v.appendChild(arrayRow('The stored cycle',d.cycle,d.history.length-s.period+1));v.appendChild(arrayRow('Repeated into eight forecast days',d.pred,1));v.appendChild(p('The values themselves are the representation. Nothing compresses or transforms them.','fw-note'));}
  }
  function visualLearning(d) {var v=refs.visual,m=models[selected];v.appendChild(el('div',{class:'fw-learning'},[el('article',{},[el('h4',{text:'BEFORE DEPLOYMENT · what is learned'}),p(m.offline)]),el('article',{},[el('h4',{text:'ON NEW HISTORY · what changes'}),p(m.request)])]));
    if(selected==='fit2mix'){v.appendChild(bars(['Average','Trend','Repeat'],d.weights.map(function(w){return 100*w;}),'%',100));v.appendChild(table(['Operator','Replay MAE','Toy weight'],['Average','Trend','Repeat'].map(function(name,i){return[name,fmt(d.errors[i]),fmt(100*d.weights[i])+'%'];})));}
    if(selected==='freta')v.appendChild(bars(['Old fit','Recent fit'],d.weights.map(function(w){return w*100;}),'%',100));
    if(selected==='timeh2o')v.appendChild(kv([['Toy fitted residual scatter',fmt(d.sigma)],['New foundation weights fitted here','none']]));
    if(selected==='chronos')v.appendChild(kv([['Toy intercept',fmt(d.beta[0])],['Toy promotion coefficient',fmt(d.beta[2])]]));
    if(selected==='timeomni')v.appendChild(p('Numerical history → compact language input → context processing → feedback vectors → numerical forecast. Both directions are trained parts of the official architecture.','fw-context'));
    v.appendChild(p(d.equation,'fw-formula'));
  }
  function visualForecast(d) {var v=refs.visual;v.appendChild(el('h4',{text:'The output changes because the calculation changes'}));v.appendChild(plot(d));v.appendChild(p('Pale blue = observed history · dashed = reference · '+models[selected].name+' colour = selected toy result'+(d.upper?' · shaded = toy Q10–Q90 range.':'.'),'fw-plot-caption'));v.appendChild(p(d.equation,'fw-formula'));v.appendChild(table(d.upper?['Future day','Q10','Q50','Q90']:['Future day','Reference','Selected','Difference'],range(8,function(i){return d.upper?[i+1,fmt(d.lower[i]),fmt(d.pred[i]),fmt(d.upper[i])]:[i+1,fmt(d.baseline[i]),fmt(d.pred[i]),fmt(d.pred[i]-d.baseline[i])];})));}
  function visualDecision(d) {var v=refs.visual;v.appendChild(plot(d));v.appendChild(el('div',{class:'fw-decision'},[el('strong',{text:fmt(d.decision,0)+' '+d.decisionLabel}),p(d.decisionText)]));v.appendChild(p('Planning quantities are illustrative. The walkthrough changes one input or assumption at a time so its numerical consequence is visible.','fw-note'));}
  function renderResults() {if(!host)return;var m=models[selected],s=settings[selected],d=engines[selected](s);clear(refs.measures);d.metric.forEach(function(r){refs.measures.appendChild(el('div',{class:'fw-measure'},[el('span',{text:r[0]}),el('strong',{text:fmt(r[1])}),el('small',{text:r[2]})]));});
    refs.status.textContent=m.name+'. '+d.metric.map(function(r){return r[0]+': '+fmt(r[1]);}).join('. ');
    refs.stageButtons.forEach(function(b,i){b.setAttribute('aria-pressed',String(stage===i));});
    var info=m.steps[stage];clear(refs.copy);refs.copy.appendChild(p('STEP '+(stage+1)+' / 5 · '+STAGES[stage],'fw-label'));refs.copy.appendChild(el('h4',{text:info[0]}));refs.copy.appendChild(p(info[1]));refs.copy.appendChild(p('IN THIS TOY · '+info[2],'fw-toy-copy'));
    clear(refs.visual);[visualInput,visualRepresentation,visualLearning,visualForecast,visualDecision][stage](d,s);
    refs.previous.disabled=stage===0;refs.next.disabled=stage===4;refs.stepCount.textContent='Step '+(stage+1)+' of 5 · '+STAGES[stage];
    refs.cannot.textContent=m.cannot;refs.difference.textContent=m.difference;clear(refs.sources);m.source.forEach(function(source){refs.sources.appendChild(el('a',{href:source[1],target:'_blank',rel:'noopener noreferrer',text:source[0]}));});
    refs.code.textContent='// Live teaching calculation, not an official model implementation.\n// Inputs now: '+JSON.stringify(s)+'\n\n'+engines[selected].toString()+'\n\n// Current computed readout\n// '+d.equation+'\n// Forecast: '+list(d.pred)+'\n\n// Shared numerical helpers\n'+[mean,range,sum,sd,dot,fit,waveFeatures,waveFit,wavePredict,lineFit,repeat,operators,fmt,list].map(function(fn){return fn.toString();}).join('\n\n');
  }
  function renderModel() {if(!host)return;var m=models[selected];host.style.setProperty('--fw-accent',m.color);refs.kind.textContent=m.kind;refs.title.textContent=m.name+' · follow the calculation';refs.question.textContent=m.question;refs.hook.textContent=m.hook;refs.modelButtons.forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.model===selected));});buildControls();renderResults();}
  function selectModel(id,options) {if(id==='chronos-2')id='chronos';if(id==='timeomni-o1')id='timeomni';if(!models[id])return false;selected=id;if(host){renderModel();if(options===true||(options&&options.scroll))host.scrollIntoView({behavior:window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});}return true;}
  function cleanup() {if(host&&host.parentNode)host.parentNode.removeChild(host);host=null;refs={};}
  function build(root) {
    cleanup();if(typeof root==='string')root=document.querySelector(root);if(!root)return null;uid++;stage=0;
    host=el('section',{class:'fw-root',id:'forecast-walkthrough','aria-label':'How forecasting models work: interactive walkthrough'});
    host.appendChild(el('h2',{text:'Open the black box, one step at a time'}));host.appendChild(p('Choose a model, change one meaningful input, then follow the numbers from history to a planning decision. Each step explains the research mechanism and shows a small calculation you can inspect.','fw-intro'));
    host.appendChild(p('TEACHING WALKTHROUGH · These tiny browser calculations explain ideas. They do not run the research model weights or reproduce paper accuracy. Official model executions are identified separately on this page.','fw-disclaimer'));
    var nav=el('nav',{class:'fw-models','aria-label':'Select a model walkthrough'});refs.modelButtons=[];['freta','timeh2o','fit2mix','chronos','timeomni','baseline'].forEach(function(id){var b=button(models[id].name,function(){selected=id;stage=0;renderModel();host.dispatchEvent(new CustomEvent('forecast-walkthrough:modelselect',{detail:{id:id},bubbles:true}));});b.dataset.model=id;b.setAttribute('aria-pressed',String(selected===id));refs.modelButtons.push(b);nav.appendChild(b);});host.appendChild(nav);
    var shell=el('div',{class:'fw-shell'}),head=el('div',{class:'fw-head'}),intro=el('div');refs.kind=p('','fw-label');refs.title=el('h3');refs.question=p('','fw-question');refs.hook=p('');[refs.kind,refs.title,refs.question,refs.hook].forEach(function(n){intro.appendChild(n);});refs.controls=el('div');head.appendChild(intro);head.appendChild(refs.controls);shell.appendChild(head);
    refs.measures=el('div',{class:'fw-measures','aria-label':'Before and after the selected change'});shell.appendChild(refs.measures);refs.status=el('p',{class:'fw-sr-only',role:'status','aria-live':'polite','aria-atomic':'true'});shell.appendChild(refs.status);
    var steps=el('nav',{class:'fw-steps','aria-label':'Walkthrough stages'});refs.stageButtons=[];STAGES.forEach(function(name,i){var b=button('',function(){stage=i;renderResults();},'fw-step');b.appendChild(el('span',{class:'fw-step-number',text:'0'+(i+1)}));b.appendChild(document.createTextNode(name));b.setAttribute('aria-pressed',String(stage===i));refs.stageButtons.push(b);steps.appendChild(b);});shell.appendChild(steps);
    var content=el('div',{class:'fw-content'});refs.copy=el('div',{class:'fw-copy'});refs.visual=el('div',{class:'fw-visual'});content.appendChild(refs.copy);content.appendChild(refs.visual);shell.appendChild(content);
    refs.previous=button('← Previous step',function(){if(stage>0){stage--;renderResults();}});refs.next=button('Next step →',function(){if(stage<4){stage++;renderResults();}});refs.stepCount=el('span');shell.appendChild(el('div',{class:'fw-navigation'},[refs.previous,refs.stepCount,refs.next]));
    var footer=el('div',{class:'fw-footer'});refs.cannot=el('span');refs.difference=el('span');footer.appendChild(el('p',{},[el('strong',{text:'Where it can fail. '}),refs.cannot]));footer.appendChild(el('p',{},[el('strong',{text:'What runs here. '}),refs.difference]));refs.sources=el('div',{class:'fw-sources'});footer.appendChild(refs.sources);footer.appendChild(p('Mechanisms checked against primary papers and official source/model cards on 19 December 2026.','fw-note'));
    refs.code=el('code');footer.appendChild(el('details',{},[el('summary',{text:'Inspect the toy function, current inputs and computed forecast'}),el('pre',{},[refs.code])]));shell.appendChild(footer);host.appendChild(shell);root.appendChild(host);renderModel();return host;
  }
  window.ForecastWalkthrough={build:build,cleanup:cleanup,selectModel:selectModel};
}());
