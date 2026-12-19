/* Chronological scatter replay. The descriptive fit uses the revealed prefix only. */
(function(){
 'use strict';
 function fit(x,y){var n=x.length;if(n<3)return null;var mx=x.reduce(function(a,b){return a+b;},0)/n,my=y.reduce(function(a,b){return a+b;},0)/n,xx=0,xy=0,yy=0;for(var i=0;i<n;i++){var dx=x[i]-mx,dy=y[i]-my;xx+=dx*dx;xy+=dx*dy;yy+=dy*dy;}if(xx<1e-12)return null;return {slope:xy/xx,intercept:my-xy/xx*mx,r2:yy>1e-12?xy*xy/(xx*yy):null,n:n};}
 function build(root,data){
  var K=window.LabKit,h=window.UI.h,C=K.colors,n=data.x.length,index=n-1;
  var controls=h('div',{class:'controls'}),range=h('input',{type:'range',min:0,max:n-1,step:1,value:index,id:'okun-quarter','aria-label':'Quarter revealed'}),date=h('output',{for:'okun-quarter'});
  controls.appendChild(h('label',{class:'ctrl',for:'okun-quarter'},[h('span',{text:'Reveal through quarter'}),range,date]));root.appendChild(controls);
  var modes=h('select',{'aria-label':'Okun plot history mode'});[['all','All revealed quarters'],['trail','Most recent 20 quarters']].forEach(function(v){modes.appendChild(h('option',{value:v[0],text:v[1]}));});controls.appendChild(h('label',{class:'ctrl'},[h('span',{text:'Points shown'}),modes]));
  var chart=K.box(root,400),metrics=h('div',{class:'stats'}),note=h('p',{class:'fig-text'});root.appendChild(metrics);root.appendChild(note);
  root.appendChild(h('p',{class:'fig-text muted',text:'The gold fit is recalculated using only the quarters revealed so far. This is a descriptive historical association, not a causal estimate or an out-of-sample forecast. The bundled historical values are not real-time data vintages. Axis limits use the complete sample so the view stays still.'}));
  var xmin=Math.min.apply(null,data.x),xmax=Math.max.apply(null,data.x),ymin=Math.min.apply(null,data.y),ymax=Math.max.apply(null,data.y),xp=(xmax-xmin)*.06,yp=(ymax-ymin)*.08;
  function render(){
   var count=index+1,x=data.x.slice(0,count),y=data.y.slice(0,count),reg=fit(x,y),start=modes.value==='trail'?Math.max(0,index-19):0;
   date.textContent=data.quarters[index]+' · '+count+' / '+n;root.dataset.okunQuarter=data.quarters[index];root.dataset.okunCount=count;
   var traces=[{x:x.slice(start),y:y.slice(start),text:data.quarters.slice(start,count),mode:'markers',name:'Revealed quarter',marker:{color:C.BLUE,size:8,opacity:.7},hovertemplate:'%{text}<br>GDP growth %{x:.2f}%<br>Unemployment change %{y:+.2f} pp<extra></extra>'}];
   if(reg)traces.push({x:[xmin,xmax],y:[reg.intercept+reg.slope*xmin,reg.intercept+reg.slope*xmax],mode:'lines',name:'Fit through '+data.quarters[index],line:{color:C.GOLD,width:2},hoverinfo:'skip'});
   traces.push({x:[data.x[index]],y:[data.y[index]],text:[data.quarters[index]],mode:'markers',name:'Current quarter',marker:{color:C.ICE,size:15,symbol:'diamond',line:{color:C.GOLD,width:2}},hovertemplate:'%{text}<br>Growth %{x:.2f}%<br>Unemployment %{y:+.2f} pp<extra></extra>'});
   K.plot(chart,traces,{hovermode:'closest',uirevision:'okun-fixed',xaxis:K.axis({title:{text:'Real GDP growth over four quarters, %'},range:[xmin-xp,xmax+xp],autorange:false,zeroline:true}),yaxis:K.axis({title:{text:'Unemployment change, percentage points'},range:[ymin-yp,ymax+yp],autorange:false,zeroline:true})});
   metrics.textContent='';[['Quarter',data.quarters[index]],['GDP growth',data.x[index].toFixed(2)+'%'],['Unemployment change',(data.y[index]>=0?'+':'')+data.y[index].toFixed(2)+' pp'],['Slope so far',reg?reg.slope.toFixed(3):'Need 3 quarters'],['R² so far',reg&&reg.r2!==null?(100*reg.r2).toFixed(1)+'%':'—']].forEach(function(v){metrics.appendChild(K.stat(v[0],v[1],''));});
   note.textContent=reg?'Across '+count+' revealed quarters, a 1 percentage-point increase in GDP growth is associated with '+Math.abs(reg.slope).toFixed(3)+' percentage points '+(reg.slope<0?'lower':'higher')+' unemployment change. '+(modes.value==='trail'?'The visible trail shows 20 quarters; the fit still uses all '+count+'.':'Both points and fit use the same revealed prefix.'):'Reveal at least three quarters with different growth values to fit a line.';
  }
  range.addEventListener('input',function(){index=Number(range.value);render();});modes.addEventListener('change',render);render();
  if(window.TimelinePlayer){var player=window.TimelinePlayer.bindRange(range,{container:controls,observeElement:chart,label:'Quarter revealed',format:function(v){return data.quarters[v];},note:'Reveals quarterly observations in order and refits the descriptive line using the revealed prefix only. No unrevealed point enters the fit.'});if(player)player.root.querySelector('.tp-note').textContent='Reveals quarterly observations in order and refits the descriptive line using the revealed prefix only. No unrevealed point enters the fit.';}
 }
 window.OkunReplay={build:build,fit:fit};
}());
