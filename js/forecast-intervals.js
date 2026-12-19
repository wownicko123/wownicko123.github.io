/* Predictive uncertainty for saved, aligned walk-forward forecasts.
   Native ARIMA bands come from lab/diffusion.py. Other bands use only earlier
   same-horizon errors whose outcomes have resolved at the selected origin.
   Temporal dependence prevents a distribution-free coverage guarantee. */
(function () {
  'use strict';
  var MIN_SAMPLES = 20;
  function finitePositive(x) { return Number.isFinite(x) && x > 0; }
  function hasNative(L, model, k) {
    var band = L.diffusion && L.diffusion.arima_band, row = model && model.fc && model.fc[k];
    if (!band || model.id !== 'arima' || !row || row.length !== L.h) return false;
    return ['mean', 'lo', 'hi'].every(function (key) { return Array.isArray(band[key]) && band[key].length === L.origins.length && Array.isArray(band[key][k]) && band[key][k].length === L.h; }) && row.every(function (v, h) {
      return finitePositive(v) && finitePositive(band.lo[k][h]) && finitePositive(band.hi[k][h]) && Math.abs(v - band.mean[k][h]) < 1e-8 && band.lo[k][h] <= v && band.hi[k][h] >= v;
    });
  }
  function compute(L, model, k, level) {
    level = Number(level);if ([0.8, 0.9, 0.95].indexOf(level) < 0) level = 0.9;
    var origin = L.origins[k], native = level === 0.9 && hasNative(L, model, k), row = model.fc[k] || [];
    var result = {modelId:model.id, method:native ? 'native-arima' : 'historical-errors', level:level, originIndex:k, origin:origin, originDate:L.dates[origin], minSamples:MIN_SAMPLES, available:0, points:[]};
    for (var h = 1; h <= L.h; h++) {
      var prediction = row[h - 1], point = {horizon:h, prediction:prediction, lower:null, upper:null, count:0, rank:null, radius:null, firstForecastDate:null, lastForecastDate:null, lastOutcomeDate:null, reason:null};
      if (native) {
        point.lower = L.diffusion.arima_band.lo[k][h - 1];point.upper = L.diffusion.arima_band.hi[k][h - 1];point.count = null;
      } else {
        var errors = [];
        L.origins.forEach(function (pastOrigin, j) {
          // No current-origin error and no not-yet-observed target can enter.
          if (pastOrigin >= origin || pastOrigin + h > origin) return;
          var previous = model.fc[j] && model.fc[j][h - 1], actual = L.index[pastOrigin + h];
          if (!finitePositive(previous) || !finitePositive(actual)) return;
          errors.push(Math.abs(Math.log(actual / previous)));
          if (point.firstForecastDate === null || L.dates[pastOrigin] < point.firstForecastDate) point.firstForecastDate = L.dates[pastOrigin];
          if (point.lastForecastDate === null || L.dates[pastOrigin] > point.lastForecastDate) point.lastForecastDate = L.dates[pastOrigin];
          if (point.lastOutcomeDate === null || L.dates[pastOrigin + h] > point.lastOutcomeDate) point.lastOutcomeDate = L.dates[pastOrigin + h];
        });
        point.count = errors.length;point.rank = Math.ceil((errors.length + 1) * level - 1e-12);
        if (!finitePositive(prediction)) point.reason = 'No valid point forecast';
        else if (errors.length < MIN_SAMPLES) point.reason = 'Need at least ' + MIN_SAMPLES + ' resolved errors at this horizon';
        else if (point.rank > errors.length) point.reason = 'Too few errors for the selected target level';
        else { errors.sort(function(a,b){return a-b;});point.radius = errors[point.rank - 1];point.lower = prediction * Math.exp(-point.radius);point.upper = prediction * Math.exp(point.radius); }
      }
      if (point.lower !== null && point.upper !== null) result.available++;
      result.points.push(point);
    }
    return result;
  }
  function describe(result, label) {
    if (result.method === 'native-arima') return label + ': saved 90% model prediction interval, computed by ARIMA on the log-index scale and transformed back to index units. Its saved forecast centres match the displayed line. The fit/update uses observations through ' + result.originDate + '; there is no empirical calibration pool. Coverage relies on the model’s assumptions. This is a pointwise interval for a future observation, not a confidence interval for the mean or a joint 12-month guarantee.';
    var counts = result.points.map(function(p){return p.count;}), lo = Math.min.apply(null, counts), hi = Math.max.apply(null, counts), range = lo === hi ? String(lo) : lo + '–' + hi;
    return label + ': ' + Math.round(result.level * 100) + '% target historical-error prediction range. At ' + result.originDate + ', ' + range + ' earlier resolved errors are available per horizon; ' + result.available + ' / ' + result.points.length + ' horizons have at least ' + MIN_SAMPLES + ' errors. Each horizon uses its own absolute log errors and the ceil((n + 1) × target) ranked error, transformed back around that model’s point forecast. No outcome after this origin enters calibration. Overlapping time-series errors, model refits and shifts mean target coverage is not guaranteed; this is not native model uncertainty or a joint path interval.';
  }
  function rgba(hex) { var s = String(hex).replace('#','');return /^[0-9a-f]{6}$/i.test(s) ? 'rgba(' + parseInt(s.slice(0,2),16) + ',' + parseInt(s.slice(2,4),16) + ',' + parseInt(s.slice(4,6),16) + ',0.18)' : 'rgba(125,146,255,0.18)'; }
  function traces(L, result, color, label) {
    if (!result.available) return [];
    var x = result.points.map(function(p){return L.dates[result.origin + p.horizon];}), group = 'forecast-interval-' + result.modelId;
    var details = result.points.map(function(p){return [p.lower,p.upper,p.count === null ? 'Native ARIMA distribution' : p.count + ' earlier resolved errors'];});
    return [{uid:group+'-lower',meta:{intervalBoundary:true},legendgroup:group,x:x,y:result.points.map(function(p){return p.lower;}),type:'scatter',mode:'lines',line:{color:color,width:0},connectgaps:false,showlegend:false,hoverinfo:'skip',name:'Lower bound'},
      {uid:group+'-upper',meta:{intervalBoundary:true},legendgroup:group,x:x,y:result.points.map(function(p){return p.upper;}),type:'scatter',mode:'lines',line:{color:color,width:0},fill:'tonexty',fillcolor:rgba(color),connectgaps:false,name:label+' '+Math.round(result.level*100)+'% '+(result.method==='native-arima'?'prediction interval':'historical-error range'),customdata:details,hovertemplate:'%{x}<br>Range %{customdata[0]:.2f}–%{customdata[1]:.2f}<br>%{customdata[2]}<extra>'+label+'</extra>'}];
  }
  function tableRows(result) {
    function number(x) { return Number.isFinite(x) ? x.toFixed(2) : 'Unavailable'; }
    return result.points.map(function(p){return [String(p.horizon),p.count === null ? 'Model distribution' : String(p.count),number(p.prediction),number(p.lower),number(p.upper),p.radius === null ? '—' : (p.radius*100).toFixed(2),p.count === null ? 'Not calibrated' : p.lastOutcomeDate || 'None yet'];});
  }
  window.ForecastIntervals = {compute:compute,hasNative:hasNative,describe:describe,traces:traces,tableRows:tableRows,headers:['Months ahead','Resolved errors','Point forecast','Lower','Upper','Radius (log %)','Latest calibration outcome']};
}());
