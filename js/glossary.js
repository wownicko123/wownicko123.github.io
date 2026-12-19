/*
  What the trading terms on this site mean, each with its source.
  Contract facts are from CME Group, the exchange that lists all four futures.
*/
(function () {
  "use strict";
  var h = window.UI.h;
  var CME = "https://www.cmegroup.com/education/courses/introduction-to-futures/about-contract-notional-value.html";
  var TERMS = [
    ["ES", "E-mini S&P 500 futures. A contract traded on CME whose value follows the S&P 500 index of large US companies. One contract is worth $50 times the index, so with the index at 5,000 it stands for $250,000 of shares.", "CME Group, E-mini S&P 500", "https://www.cmegroup.com/education/lessons/product-e-mini-s-and-p.html"],
    ["NQ", "E-mini Nasdaq-100 futures. The same idea for the Nasdaq-100 index of large technology-heavy companies. One contract is worth $20 times the index.", "CME Group, equity index notional value", "https://www.cmegroup.com/education/courses/introduction-to-equity-index-products/discover-equity-index-notional-value-and-price.html"],
    ["GC", "Gold futures, traded on COMEX. One contract is 100 troy ounces of gold, priced in US dollars per ounce.", "CME Group, contract unit and notional value", CME],
    ["SI", "Silver futures, traded on COMEX. One contract is 5,000 troy ounces of silver.", "CME Group, COMEX metals fact card", "https://www.cmegroup.com/trading/metals/files/weekly-options-fact-card.pdf"],
    ["Notional value", "What a futures position is really worth: the contract unit times the price. It is much larger than the deposit needed to hold the contract.", "CME Group, about contract notional value", CME],
    ["Of capital", "A position or a profit measured against the money in the account. \u201cES +1.1% of capital\u201d means that, over the whole run, trading ES added profit equal to 1.1% of the account. \u201cGC \u22123.0%\u201d means trading gold lost 3.0% of it. A position of 1.5 times capital means holding contracts whose notional value is one and a half times the account, which futures allow because only a deposit (margin) is paid up front.", "CME Group, the power of leverage", "https://cmegroup.com/education/courses/understanding-the-benefits-of-futures/the-power-of-leverage.html"],
    ["Long and short", "Long is a position that gains when the price rises, shown as a positive number. Short gains when the price falls, shown as a negative number."],
    ["Sharpe ratio", "Average return above cash divided by how much the return varies, put on a yearly scale. It measures return per unit of risk: 0 is no better than cash, and about 0.4 to 0.5 is what shares have paid over the long run.", "Sharpe, The Sharpe Ratio, Journal of Portfolio Management, 1994"],
    ["Worst fall", "Maximum drawdown: the largest drop from a high to a later low, in percent. It is the loss someone would have sat through at the worst moment."],
    ["Basis point", "One hundredth of one percent. A cost of 2 basis points on a $100,000 trade is $20."],
    ["In sample, out of sample", "In sample is the data a rule was designed or tuned on. Out of sample is later data it never saw. Only the second says anything about the future."],
    ["R", "Profit or loss as a multiple of the amount risked. If the stop is 20 points away, a 40-point gain is +2R and being stopped out is \u22121R."]
  ];
  window.Glossary = {
    mount: function (root) {
      if (!root) return;
      var dl = h("dl", { class: "gloss" });
      TERMS.forEach(function (t) {
        dl.appendChild(h("dt", { text: t[0] }));
        var dd = h("dd", {}, [h("span", { text: t[1] })]);
        if (t[2]) dd.appendChild(h("span", { class: "gloss-src" }, ["Source: ", t[3] ? h("a", { class: "link", href: t[3], target: "_blank", rel: "noopener", text: t[2] }) : t[2]]));
        dl.appendChild(dd);
      });
      root.appendChild(dl);
    }
  };
})();
