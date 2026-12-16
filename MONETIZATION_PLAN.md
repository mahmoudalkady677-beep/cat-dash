# MeowRun: ads + purchases, prepared but OFF

Branch `ads-iap-prep`. Nothing here is live. Everything sits behind flags in `js/monetization.js`
(`ADS_ENABLED`, `IAP_ENABLED`, both `false`). The Play build 1.0 is untouched.

## What is already coded
- Rewarded ad button on the results screen (+100 coins, one per run). Hidden while ads are off.
- Full-screen ad between runs: never before run 3, then every 4th run, at least 150 s apart.
- Ads never show to players under 13 or with no age answer (uses the existing age gate), nor after "Remove Ads".
- Coin packs (500 / 1500 / 4000) and "Remove Ads", through a "GET COINS" button and the `CatDashPay` bridge.
- Google TEST ad unit IDs only. Browser dry run: open the game with `?mockads=1`.
- Tested in a browser: flags off = nothing appears; the age, no-ads and pack logic works.

## NOT tested (needs the Android shell on the laptop)
Real AdMob ads, real Play Billing, and the plugins themselves.

## Activation checklist (when the owner says "go")
1. After the game is published to production, not before.
2. AdMob: create the account and the app, make 2 ad units (rewarded, interstitial), paste the IDs into `ADMOB_IDS`, set `TEST_MODE: false`.
3. Android project (Capacitor): add an AdMob plugin and a Play Billing plugin, add the AdMob app ID to `AndroidManifest.xml`, and make the billing plugin set `window.CatDashPay(item, onOk, onFail)`.
4. Play Console > In-app products: create `coins_small`, `coins_medium`, `coins_large`, `remove_ads`, with prices. Needs a payments profile and a merchant account.
5. Play Console answers to change: Ads = Yes, data safety (advertising ID, purchase history), target age (ads need 13+ or a families-approved setup), Advertising ID declaration = Yes.
6. `privacy.html` on this branch is ALREADY rewritten (AdMob, advertising ID, purchases, no ads under 13). Do not merge it to main before the ads are live; set the "Last updated" date on release day.
7. Flip the two flags, raise versionCode (2), build a new AAB, upload, send for review.
8. Note: the CLAUDE-style rule that purchases must not be real-money in the store build stays off until step 3-4 are done (`ENABLE_DIRECT_CASH_PURCHASE` in `game.js` is a separate older flag and remains false).
