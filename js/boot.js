/* Splash fade-out and service worker registration (kept out of the page so the CSP can forbid inline scripts). */
(function () {
  var t0 = Date.now(), sp = document.getElementById('splash'), done = false;
  function hide(force) { if (done || !sp || !window.__gameUp) return;      // (the game did not start: splash.js tries again, the loading scene stays)
    if (force !== 1 && window.__gameBusy && Date.now() - t0 < 12000) { setTimeout(hide, 60); return; } if (window.__spHoldUntil && Date.now() < window.__spHoldUntil && Date.now() - t0 < 22000) { setTimeout(hide, Math.min(250, window.__spHoldUntil - Date.now() + 20)); return; } done = true;
    var w = 0;                                                         // the bar, its paw and the number run to the end together, then the scene fades
    try { ['#spPct i', '.s-bar u i', '.s-bar b', '.s-bg'].forEach(function (q) { var el = sp.querySelector(q), an = el && el.getAnimations && el.getAnimations()[0]; if (!an) return; var left = an.effect.getComputedTiming().endTime - an.currentTime; if (left > 20) { an.playbackRate = Math.max(1, left / 350); w = 380; } }); } catch (e) {}
    setTimeout(function () { sp.className += ' gone'; setTimeout(function () { if (window.__unflip) sp.querySelectorAll('.flip').forEach(window.__unflip); if (sp.parentNode) sp.parentNode.removeChild(sp); sp = null; }, 750); }, w); }
  function ready() { setTimeout(hide, Math.max(0, (window.__spHoldUntil ? 0 : 1600) - (Date.now() - t0))); }
  if (document.readyState === 'complete') ready(); else window.addEventListener('load', ready);
  setTimeout(function () { hide(1); }, 24000);
})();
// offline + "Add to Home Screen" support, saved only after the game has opened so it never slows the first opening (skipped inside portal iframes / file://)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && window.top === window.self) {
  (function (reg) { if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg); })(function () { (function go() { if (document.getElementById('splash')) { setTimeout(go, 500); return; } setTimeout(function () { navigator.serviceWorker.register('sw.js').catch(function () {}); }, 1500); })(); });
}
