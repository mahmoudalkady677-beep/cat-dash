/* Splash fade-out and service worker registration (kept out of the page so the CSP can forbid inline scripts). */
(function () {
  var t0 = Date.now(), sp = document.getElementById('splash'), done = false;
  function hide(force) { if (done || !sp) return; if (!window.__gameUp) { setTimeout(hide, 250, force); return; }      // not up yet: look again (a slow phone used to be left on this screen for ever)
   
    if (force !== 1 && window.__gameBusy && Date.now() - t0 < 12000) { setTimeout(hide, 60); return; } if (window.__spHoldUntil && Date.now() < window.__spHoldUntil && Date.now() - t0 < 22000) { setTimeout(hide, Math.min(250, window.__spHoldUntil - Date.now() + 20)); return; } done = true;
    if (window.__sp) window.__sp(100);
    var w = 380;                                                         // the bar, its paw and the number run to the end together, then the scene fades
    setTimeout(function () { sp.className += ' gone'; setTimeout(function () { if (window.__unflip) sp.querySelectorAll('.flip').forEach(window.__unflip); if (sp.parentNode) sp.parentNode.removeChild(sp); sp = null; }, 750); }, w); }
  function ready() { setTimeout(hide, Math.max(0, (window.__spHoldUntil ? 0 : 1600) - (Date.now() - t0))); }
  if (document.readyState === 'complete') ready(); else window.addEventListener('load', ready);
  setTimeout(function () { hide(1); }, 24000);
})();
// offline + "Add to Home Screen" support, saved only after the game has opened so it never slows the first opening (skipped inside portal iframes / file://)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && window.top === window.self) {
  (function (reg) { if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg); })(function () { (function go() { if (document.getElementById('splash')) { setTimeout(go, 500); return; } setTimeout(function () { navigator.serviceWorker.register('sw.js').then(function (r) { return r.update(); }).catch(function () {}); }, 1500); })(); });
}
