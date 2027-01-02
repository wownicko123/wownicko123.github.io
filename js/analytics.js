/* Visitor counting with GoatCounter (https://www.goatcounter.com). No cookies are set.
   Put your GoatCounter code between the quotes: for https://nick.goatcounter.com it is "nick".
   While it is empty, or on any address other than the live site, nothing is loaded or sent. */
(function () {
  "use strict";
  var CODE = "wownicko123";
  var LIVE_HOST = "wownicko123.github.io";

  if (!/^[a-z0-9-]+$/i.test(CODE) || window.location.hostname !== LIVE_HOST) return;

  var last = null;
  function page() {
    var path = window.location.pathname.replace(/index\.html$/, "");
    if (path !== "/") return path.replace(/\/$/, "");      // a paper has its own page; its # only jumps within it
    var r = "";
    try { r = decodeURIComponent(window.location.hash.replace(/^#/, "")); } catch (e) {}
    return r === "" || r === "home" ? "/" : "/" + r;
  }
  function count() {
    var p = page();
    if (p === last || p === "/main" || p === "/toggle-goatcounter") return;   // the skip link and GoatCounter's own switch are not pages
    if (!window.goatcounter || !window.goatcounter.count) return;
    var first = last === null;
    last = p;
    var hit = { path: p, title: document.title };
    if (!first) hit.referrer = "";            // only the first page of a visit came from outside
    window.goatcounter.count(hit);
  }

  // The site is one HTML page whose sections change with the #hash, so each section is counted here.
  window.goatcounter = { no_onload: true };
  window.addEventListener("hashchange", function () { window.setTimeout(count, 0); });

  var s = document.createElement("script");
  s.async = true;
  s.src = "https://gc.zgo.at/count.js";
  s.setAttribute("data-goatcounter", "https://" + CODE + ".goatcounter.com/count");
  s.onload = count;
  document.head.appendChild(s);
})();
