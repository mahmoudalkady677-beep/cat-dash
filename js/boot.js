/* Splash fade-out and service worker registration (kept out of the page so the CSP can forbid inline scripts). */
(function () {
  var t0 = Date.now(), sp = document.getElementById('splash'), done = false;
  function hide(force) { if (done || !sp) return; if (!window.__gameUp) { setTimeout(hide, 250, force); return; }      // not up yet: look again (a slow phone used to be left on this screen for ever)
   
    if (force !== 1 && window.__gameBusy && Date.now() - t0 < 12000) { setTimeout(hide, 60); return; } if (window.__spHoldUntil && Date.now() < window.__spHoldUntil && Date.now() - t0 < 22000) { setTimeout(hide, Math.min(250, window.__spHoldUntil - Date.now() + 20)); return; } done = true;
    if (window.__sp) window.__sp(100);
    var w = window.__spQuick ? 160 : 380;                                                        // the bar, its paw and the number run to the end together, then the scene fades
    setTimeout(function () { sp.className += ' gone'; setTimeout(function () { if (!sp) return; if (window.__unflip) sp.querySelectorAll('.flip').forEach(window.__unflip); if (sp.parentNode) sp.parentNode.removeChild(sp); sp = null; }, window.__spQuick ? 600 : 750); }, w); }
  function ready() { setTimeout(hide, Math.max(0, (window.__spHoldUntil ? 0 : 1600) - (Date.now() - t0))); }
  if (window.__spHoldUntil || document.readyState === 'complete') ready(); else window.addEventListener('load', ready);
  setTimeout(function () { hide(1); }, 24000);
})();
// offline + "Add to Home Screen" support, saved once the street has arrived so it never slows the first opening (skipped inside portal iframes / file://)
if ('serviceWorker' in navigator && !/MeowRunApp/.test(navigator.userAgent) && (location.protocol === 'https:' || location.hostname === 'localhost') && window.top === window.self) {
  /* Saved in two parts: first what the game needs to open and to be played, then the rest (the other heroes, their voices, the album), a little at a time.
     Whatever was cut off goes on from where it stopped: after a while, when the internet is back, and on coming back to the game. */
  var n = 0, at = 0, all = false, part = 'fill', begun = false, asked = false, kept = false, sw = navigator.serviceWorker;
  function save() {
    var want = window.__enVoices ? 'fill-en' : 'fill'; if (want !== part) { part = want; all = false; at = 0; }      // switched to English: its voices are saved too
    if (all || Date.now() - at < 4000) return; at = Date.now();
    sw.register('sw.js').then(function (r) { if (r.active) { r.active.postMessage(part); if (!asked) { asked = true; return r.update(); } } }).catch(function () {});
    try { if (!kept && navigator.storage && navigator.storage.persist && !/firefox/i.test(navigator.userAgent)) { kept = true; navigator.storage.persist().catch(function () {}); } } catch (e) {}      // ask the phone not to throw the saved game away when it runs short of space
  }
  sw.addEventListener('message', function (e) { if (e.data === (part === 'fill' ? 'full' : 'full-en')) all = true; });
  sw.addEventListener('controllerchange', function () { all = false; at = 0; save(); });
  setInterval(function () { if (begun) save(); }, 20000);
  window.addEventListener('online', function () { if (begun) save(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && begun) save(); });
  (function (reg) { if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg); })(function () { (function go() { if (document.getElementById('splash')) { setTimeout(go, 500); return; } if (!window.__streetGot && ++n < 600) { setTimeout(go, 500); return; } begun = true; save(); })(); });
}
