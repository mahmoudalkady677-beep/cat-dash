/* MeowRun monetization layer: ads (AdMob) and in-app purchases (Google Play Billing).
   EVERYTHING HERE IS OFF. Nothing runs, shows or is bought until a flag below is flipped.
   Design notes are in MONETIZATION_PLAN.md. Ad unit IDs below are Google's public TEST IDs.
   The Android shell (Capacitor) supplies the real plugins: Capacitor.Plugins.AdMob and window.CatDashPay. */
(function () {
  'use strict';
  var CFG = {
    ADS_ENABLED: false,            // rewarded "+coins" button and the occasional between-runs ad
    IAP_ENABLED: false,            // coin packs and "remove ads"
    MIN_AGE_FOR_ADS: 13,           // under 13 (or age unknown): no ads at all
    INTERSTITIAL_EVERY: 4,         // one full-screen ad every N finished runs...
    INTERSTITIAL_FIRST_AFTER: 3,   // ...never before this many runs in total
    INTERSTITIAL_MIN_GAP_MS: 150000,
    REWARD_COINS: 100,
    TEST_MODE: true,               // Google test ad units. Set false ONLY with real AdMob IDs below.
    ADMOB_IDS: {                   // real IDs go here later (AdMob console > Apps > Ad units)
      rewarded: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX',
      interstitial: 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX'
    },
    TEST_IDS: { rewarded: 'ca-app-pub-3940256099942544/5224354917', interstitial: 'ca-app-pub-3940256099942544/1033173712' },
    PRODUCTS: [                    // Play Console > Monetize > In-app products: create the same IDs
      { id: 'coins_small', coins: 500, label: 'Small Tuna Pack' },
      { id: 'coins_medium', coins: 1500, label: 'Medium Tuna Pack' },
      { id: 'coins_large', coins: 4000, label: 'Big Tuna Pack' },
      { id: 'remove_ads', coins: 0, label: 'Remove Ads', noAds: true }
    ]
  };
  var store = { runs: 0, lastInter: 0 };
  function plug() { try { return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob || null; } catch (e) { return null; } }
  function unit(k) { return CFG.TEST_MODE ? CFG.TEST_IDS[k] : CFG.ADMOB_IDS[k]; }
  function mock() { return /[?&]mockads=1/.test(location.search); }   // browser-only dry run: ?mockads=1
  var M = {
    cfg: CFG,
    save: null,                    // set by game.js: { get: fn returning the save object, persist: fn }
    adsAllowed: function () {
      var s = M.save && M.save.get(); if (!CFG.ADS_ENABLED || !s) return false;
      if (s.noAds) return false;                                   // bought "remove ads"
      if (!(s.age >= CFG.MIN_AGE_FOR_ADS)) return false;           // children / unknown age: never
      return !!plug() || mock();
    },
    /* Rewarded ad: calls done(true) only if the player really watched it to the end. */
    showRewarded: function (done) {
      if (!M.adsAllowed()) return done(false);
      if (mock() && !plug()) return setTimeout(function () { done(true); }, 400);
      var P = plug();
      Promise.resolve(P.prepareRewardVideoAd({ adId: unit('rewarded'), isTesting: CFG.TEST_MODE }))
        .then(function () { return P.showRewardVideoAd(); })
        .then(function (r) { done(!!r); }, function () { done(false); });
    },
    /* Called once per finished run. Shows a full-screen ad only when the pacing rules allow it. */
    afterRun: function (cb) {
      store.runs++;
      var now = Date.now();
      if (!M.adsAllowed() || store.runs < CFG.INTERSTITIAL_FIRST_AFTER || store.runs % CFG.INTERSTITIAL_EVERY !== 0 || now - store.lastInter < CFG.INTERSTITIAL_MIN_GAP_MS) return cb && cb();
      store.lastInter = now;
      if (mock() && !plug()) return setTimeout(function () { cb && cb(); }, 400);
      var P = plug();
      Promise.resolve(P.prepareInterstitial({ adId: unit('interstitial'), isTesting: CFG.TEST_MODE }))
        .then(function () { return P.showInterstitial(); })
        .then(function () { cb && cb(); }, function () { cb && cb(); });
    },
    iapAllowed: function () { return CFG.IAP_ENABLED && typeof window.CatDashPay === 'function'; },
    /* Starts a Play Billing purchase through the native bridge. onOk gets the product after Google confirms. */
    buy: function (productId, onOk, onFail) {
      var p = CFG.PRODUCTS.filter(function (x) { return x.id === productId; })[0];
      if (!p || !M.iapAllowed()) return onFail && onFail();
      window.CatDashPay({ kind: 'product', id: p.id, name: p.label }, function () {
        var s = M.save.get();
        if (p.noAds) s.noAds = true; else s.coins += p.coins;
        M.save.persist(); onOk && onOk(p);
      }, function () { onFail && onFail(); });
    }
  };
  window.MeowMoney = M;
})();
