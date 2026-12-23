/* Splash fade-out and service worker registration (kept out of the page so the CSP can forbid inline scripts). */
(function () {
  var t0 = Date.now(), sp = document.getElementById('splash'), done = false;
  function hide() { if (done || !sp) return; if (window.__spHoldUntil && Date.now() < window.__spHoldUntil && Date.now() - t0 < 22000) { setTimeout(hide, Math.min(250, window.__spHoldUntil - Date.now() + 20)); return; } done = true; sp.className += ' gone'; setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 700); }
  function ready() { setTimeout(hide, Math.max(0, (window.__spHoldUntil ? 0 : 1600) - (Date.now() - t0))); }
  if (document.readyState === 'complete') ready(); else window.addEventListener('load', ready);
  setTimeout(hide, 24000);
})();
// offline + "Add to Home Screen" support (skipped inside portal iframes / file://)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && window.top === window.self) {
  (function (reg) { if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg); })(function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
}
