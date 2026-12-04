/* Splash fade-out and service worker registration (kept out of the page so the CSP can forbid inline scripts). */
(function () {
  var t0 = Date.now(), sp = document.getElementById('splash'), done = false;
  function hide() { if (done || !sp) return; done = true; sp.className = 'gone'; setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 700); }
  var tipEl = null;
  function ready() { setTimeout(hide, Math.max(0, 1600 - (Date.now() - t0))); }
  if (document.readyState === 'complete') ready(); else window.addEventListener('load', ready);
  setTimeout(hide, 5000);
})();
// offline + "Add to Home Screen" support (skipped inside portal iframes / file://)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && window.top === window.self) {
  window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
}
