/* Restores the old package's matched-period wins using the same replayed returns.
   No new backtest, tuning, leverage or selected sub-period is introduced here. */
(function () {
  "use strict";
  var token = 0;
  var INFO = {
    p1: { title: "AI-written dip-buying profile", market: "Silver futures", source: "gpt-4o profile, reconstructed RSI rule", caveat: "Two trades produced this result. The published rule omitted thresholds; this is the site's fixed-rule reconstruction, not the paper's original ETF test." },
    p2: { title: "AI-written stay-out profile", market: "US long bond futures", source: "gpt-4o-mini profile, no position", caveat: "No trades and no return. It finished ahead because the bond market fell. With zero volatility, Sharpe is undefined; the stored scoring code's zero is not a meaningful risk-adjusted score." },
    equalrisk: { title: "Equal risk across four markets", market: "ES, Nasdaq, gold and silver futures", source: "Out-of-sample portfolio rule", caveat: "A diversified portfolio versus S&P 500 futures. This is a different market mix, not evidence that a learned model predicts the index." },
    volman: { title: "Volatility-managed S&P 500", market: "S&P 500 futures", source: "Out-of-sample position-sizing rule", caveat: "Changes S&P 500 exposure using recent volatility. This is a sizing rule, not a trained AI model. It was ahead of buy and hold to March 2024 (Sharpe 0.38 against 0.19) and is behind on the longer record." }
  };
  function render(root, options) {
    var h=window.UI.h, candidates=window.Winners.candidates(), ids=["p1","p2","equalrisk","volman"], list=ids.map(function(id){return candidates.filter(function(m){return m.id===id;})[0];}).filter(Boolean);
    var byId={};candidates.forEach(function(m){byId[m.id]=m;});
    function number(x, digits){return Number(x).toLocaleString("en-GB",{minimumFractionDigits:digits,maximumFractionDigits:digits});}
    function percent(x){return (x>0?"+":x<0?"−":"")+number(Math.abs(x),2)+"%";}
    function sharpe(m, side){var s=m[side];return s.vol>0?number(s.sharpe,2):"Undefined";}
    function date(x){return new Date(x+"T00:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});}
    function period(m){return date(m.d[0])+" – "+date(m.d[m.d.length-1]);}
    function link(text,href){return h("a",{class:"dw-link",text:text,href:href});}
    function emit(id){root.dispatchEvent(new CustomEvent("desk-winners:select",{bubbles:true,detail:{id:id}}));if(options&&options.onSelect)options.onSelect(id);}
    root.classList.add("desk-winners");
    root.appendChild(h("div",{class:"dw-heading"},[h("span",{class:"dw-eyebrow",text:"THE EARLIER WINNERS, RERUN"}),h("h2",{text:"Which winners are still ahead of buy and hold"}),h("p",{text:"Four strategies beat buy and hold on the data to March 2024. Rerun on the longer data after trading costs, "+list.filter(function(m){return m.onRisk;}).length+" of the 4 still do on return for the risk taken. The first two are AI-written strategy profiles; the other two are portfolio rules. These are historical results, separate from the desk replay below."})]));
    var grid=h("div",{class:"dw-grid"});root.appendChild(grid);
    list.forEach(function(m){
      var info=INFO[m.id],card=h("article",{class:"dw-card","data-winner":m.id}),badge=h("span",{class:"dw-badge",text:m.onReturn?"Higher total return":"Lower total return"});
      card.appendChild(badge);card.appendChild(h("h3",{text:info.title}));card.appendChild(h("p",{class:"dw-market",text:info.market}));card.appendChild(h("p",{class:"dw-period",text:period(m)}));
      card.appendChild(h("dl",{class:"dw-metrics"},[
        h("div",{},[h("dt",{text:"Strategy return"}),h("dd",{class:"dw-value",text:percent(m.S.total)})]),
        h("div",{},[h("dt",{text:"Buy and hold"}),h("dd",{text:percent(m.B.total)})]),
        h("div",{},[h("dt",{text:"Sharpe, strategy / hold"}),h("dd",{text:sharpe(m,"S")+" / "+sharpe(m,"B")})])
      ]));
      var details=h("details",{class:"dw-details"},[h("summary",{text:"What this result means"}),h("p",{text:info.source+". "+info.caveat}),h("p",{text:"Worst fall from a peak: strategy "+percent(m.S.maxdd)+", buy and hold "+percent(m.B.maxdd)+". Benchmark: "+m.bench+"."})]);card.appendChild(details);
      if(options&&options.onSelect){var replay=h("button",{type:"button",class:"mini-btn ghost dw-replay",text:"Replay this result"});replay.addEventListener("click",function(){emit(m.id);});card.appendChild(replay);}
      grid.appendChild(card);
    });
    var team=byId.team;
    if(team)root.appendChild(h("aside",{class:"dw-risk"},[h("strong",{text:"A different result: the rebuilt desk improved return for its risk, but made less money."}),h("p",{text:period(team)+", weekly saved curves: total return "+percent(team.S.total)+" versus "+percent(team.B.total)+" for buying and holding the four markets; Sharpe "+sharpe(team,"S")+" versus "+sharpe(team,"B")+". Its displayed statistical interval includes no improvement. That is not a total-return win."})]));
    var evidence=h("details",{class:"dw-evidence"},[h("summary",{text:"Periods, limitations and the complete record"}),h("p",{text:"Each strategy and its benchmark use the same dates shown on its card. The two AI-written profiles are rerun on futures from January 2023, where the paper's window starts, to December 2026; the paper used ETFs over 2023 and 2024. The original code and full thresholds were unavailable. Those runs cannot be treated as an exact reproduction of the published test."}),h("p",{text:"The equal-risk and volatility-managed results use the site's held-out period, January 2022 to December 2026. The full markets comparison retains other periods and weaker outcomes. The deep momentum agent's crisis-period win is not presented here as a full-record win: its later record lagged the S&P 500. The trading agents page shows that complete history."}),h("p",{text:"Source continuity: the results to March 2024 were reproduced first, then the same code was run to December 2026. Numbers above come from the existing Winners.candidates() backtests; no extra leverage or volatility scaling is applied."})]);
    root.appendChild(evidence);
    root.appendChild(h("nav",{class:"dw-links","aria-label":"Full strategy evidence"},[link("Compare every strategy and replay the winners →","#markets"),link("See the trading agents' full records →","#agent")]));
  }
  function build(root, options) {
    var mine=++token,h=window.UI.h,K=window.LabKit;
    var status=h("p",{class:"muted lab-status",text:"Loading the earlier strategy results."});root.appendChild(status);
    return Promise.all(["data/markets-data.js","data/deepmom-data.js","data/protect-data.js","data/paper-data.js","data/team-data.js","js/paper.js","js/protect.js","js/winners.js"].map(function(path){return K.loadScript(path);})).then(function(){
      if(mine!==token||!root.isConnected)return;status.remove();render(root,options);
    }).catch(function(error){if(mine===token&&root.isConnected)status.textContent="The earlier results could not load. Open Markets to view the complete comparison.";if(window.console)console.error(error);});
  }
  window.DeskWinners={build:build,mount:build,cleanup:function(){token++;}};
})();
