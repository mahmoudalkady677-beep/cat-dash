/* MeowRun UI translation layer.
   The game code writes its screens in English; this layer shows them in Arabic (the default) by rewriting text nodes,
   remembering each node's English original so the EN/AR toggle can flip back and forth at any time. */
(function () {
  'use strict';
  var AR = {
    /* start */
    'STREET ESCAPE': 'هروب الشوارع', 'BEST': 'الأفضل', 'TUNA COINS': 'العملات', 'PLAY': 'العب', 'HOME': 'الرئيسية', 'SHARE': 'مشاركة', 'BEST SCORE': 'أعلى نتيجة', 'SHOP': 'المتجر', 'NEW': 'جديد', 'MISSIONS': 'المهام',
    'TAP TO RUN': 'اضغط عشان تجري', 'TAP TO SKIP ▶▶': 'اضغط للتخطي ◀◀',
    /* pause */
    'PAUSED': 'إيقاف مؤقت', 'MISSIONS · SCORE': 'المهام · النقاط', 'RESUME': 'كمّل', 'MUSIC: ON': 'الموسيقى: شغّالة', 'MUSIC: OFF': 'الموسيقى: مقفولة', 'QUIT TO MENU': 'الخروج للقائمة',
    /* over */
    'BUSTED!': 'اتمسكت!', 'GAME OVER': 'انتهت اللعبة', 'RESULTS': 'النتيجة', 'TAP TO CONTINUE': 'اضغط للمتابعة', 'SCORE': 'النتيجة', 'COINS': 'العملات', 'Confirm': 'تأكيد', 'PRIVACY POLICY': 'سياسة الخصوصية', 'TERMS OF USE': 'شروط الاستخدام', 'SETTINGS': 'الإعدادات', 'REPLAY TUTORIAL': 'إعادة الشرح', 'HOVER-SCOOTER': 'سكوتر الطيران', 'TUNA COINS EARNED': 'عملات التونة اللي جمعتها', 'PLAY AGAIN': 'العب مجدداً', '➤ CHALLENGE A FRIEND': 'تحدّى صاحبك ➤', 'CHALLENGE A FRIEND': 'تحدّى صاحبك', 'MENU': 'القائمة',
    'LIKED HIM?': 'عجبك؟',
    /* shop */
    '‹ BACK': 'رجوع ›', 'BACK': 'رجوع', '▶ TRY FREE RUN': 'جرّب جولة مجانية ▶', 'TAP TO SAY HI · DRAG TO SPIN': 'اضغط عشان يسلّم · اسحب عشان يلف',
    'CHARACTERS': 'الشخصيات', 'CATS': 'القطط', 'UPGRADES': 'الترقيات', 'COMMON': 'عادي', 'RARE': 'نادر', 'EPIC': 'ملحمي', 'LEGENDARY': 'أسطوري',
    'EQUIPPED': 'مُجهَّز', 'SELECT': 'اختيار', 'CONFIRM?': 'تأكيد؟', 'MAXED': 'أقصى مستوى', 'POWER-UPS': 'الدعمات', 'Longer power-ups, level by level.': 'دعمات أطول مع كل مستوى.',
    'MAGNET': 'المغناطيس', '2X SCORE': 'سكور ×2', '2X SCORE!': 'سكور ×2!', 'SHIELD': 'الدرع', 'SUPER SNEAKERS': 'الحذاء السريع', 'MEOW': 'مياو',
    /* leaderboard */
    'LEADERBOARD': 'المتصدرين', 'GIFT': 'هدية', 'ALBUM': 'الألبوم', 'DAILY GIFT': 'هدية كل يوم', 'PHOTO ALBUM': 'ألبوم مصر', 'WORLD': 'العالم', 'MY RUNS': 'جولاتي',
    /* missions */
    'SCORE MULTIPLIER': 'مضاعف النقاط', 'NEXT': 'التالي', 'Finish all 3 to raise your score multiplier forever.': 'خلّص التلاتة وارفع مضاعف نقاطك للأبد.',
    'or': 'أو', 'coins': 'عملة',
    'Cancel': 'إلغاء',
    /* banner + toasts */
    'MISSIONS COMPLETE!': 'المهام خلصت!', 'MISSION DONE!': 'المهمة خلصت!', 'GO GO GO!': 'يلا يلا يلا!', 'DOGS SCARED!': 'الكلاب خافت!', 'MEOW!': 'مياو!', 'MEEEOW!': 'مياااو!', 'MROWW!': 'مرررياو!',
    'SHIELD!': 'درع!', 'SHIELD GONE': 'الدرع خلص', 'MAGNET!': 'مغناطيس!', 'SUPER SNEAKERS!': 'حذاء سريع!',
    'UNLOCKED!': 'اتفتح!', 'CHALLENGE COPIED!': 'اتنسخ التحدي!',
    'ACCIDENT AHEAD!': 'حادثة قدّامك!', 'AMBULANCE AHEAD!': 'إسعاف قدّامك!', 'FIRE AHEAD!': 'حريق قدّامك!', 'POLICE CHECKPOINT!': 'كمين شرطة!',
    'NEW RECORD!': 'رقم قياسي جديد!', 'MOST COINS': 'أكتر عملات', 'MOST COINS IN ONE RUN': 'أكتر عملات في جولة واحدة', 'HOVER-SCOOTER!': 'سكوتر الطيران!', 'M-E-O-W BONUS!': 'مكافأة M-E-O-W!',
    /* cats + heroes */
    'Default Tabby': 'القطة البلدي', 'Cute Grey Kitten': 'قطة رمادي صغيرة', 'Sleek Black Alley Cat': 'قطة الحارة السودا', 'Playful Ginger Cat': 'قطة برتقالي شقية', 'Royal White Persian': 'شيرازي أبيض ملكي', 'Legendary Ninja Cat': 'قطة النينجا الأسطورية',
    'Warm & friendly street cat': 'قطة شوارع ودودة وطيبة', 'Soft, cute and curious': 'ناعمة ولذيذة وفضولية', 'Deep, cool and sneaky': 'هادية وكول وشاطرة في التسلل', 'Energetic and playful': 'نشيطة ولعوبة', 'Fluffy royal cat, golden collar': 'قطة ملكية مكرفسة بطوق دهبي', 'Red headband & ninja aura': 'رباط راس أحمر وهالة نينجا',
    'Street Adventurer': 'مغامر الشوارع', 'Pop & Skate Star': 'نجمة البوب والسكيت', 'Temple Explorer': 'مستكشف المعابد', 'Acrobatic Ninja': 'نينجا بهلوانية', 'Cosmic Heroine': 'بطلة الفضاء', 'Golden Guardian': 'الحارس الدهبي',
    'Spiky hair & hoodie vest': 'شعر شائك وجاكيت بقلنسوة', 'Pigtails & glowing skates': 'ضفيرتين وسكيت منوّر', 'Explorer hat, vest & scarf': 'قبعة مستكشف وصدرية وكوفية', 'Ninja headband & scarf': 'رباط نينجا وكوفية', 'Glowing visor & hero cape': 'نظارة منوّرة وعباية بطلة', 'Gold armour, cape & aura': 'درع دهبي وعباية وهالة',
    '+10% score · 5s start magnet': '+10% نقاط · مغناطيس 5 ثواني في البداية', '+15% power-up time · 8s start high-jump': '+15% وقت الدعمات · قفزة عالية 8 ثواني في البداية', '+15% coins earned · wider MEOW': '+15% عملات · مواء أوسع', 'Free Shield every run · Shield lasts longer': 'درع مجاني كل جولة · الدرع أطول', '+25% magnet · 2x coin chance · 2x score at start': '+25% مغناطيس · فرصة عملة ×2 · نقاط ×2 في البداية', 'LEVEL': 'المستوى', '+10% score': '+10% نقاط', '+15% score': '+15% نقاط', '+10% coins earned': '+10% عملات أكتر', '+15% coins earned': '+15% عملات أكتر', '+15% power-up time': '+15% وقت الدعمات', 'Free Shield every run': 'درع مجاني كل جولة', '+25% magnet · 2x coin chance': '+25% مغناطيس · فرصة عملة ×2'
  };
  var NAMES = { Oliver: 'أوليفر', Cleo: 'كليو', Bagio: 'باجيو', Simba: 'سيمبا', Dotty: 'دوتي', Ryu: 'ريو', Dash: 'داش', Aria: 'آريا', Finn: 'فين', Maya: 'مايا', Nova: 'نوفا', Atlas: 'أطلس' };
  var NAMES_UP = {}; Object.keys(NAMES).forEach(function (k) { NAMES_UP[k.toUpperCase()] = NAMES[k]; AR[k] = NAMES[k]; });
  function nm(s) { return NAMES_UP[s] || NAMES[s] || s; }
  var RX = [
    [/^Collect (\d+) coins in one run$/, function (m) { return 'اجمع ' + m[1] + ' عملة في جولة واحدة'; }],
    [/^Jump (\d+) times$/, function (m) { return 'اقفز ' + m[1] + ' مرة'; }],
    [/^Slide (\d+) times$/, function (m) { return 'انزلق ' + m[1] + ' مرة'; }],
    [/^Get (\d+) whisker near-misses$/, function (m) { return 'نجّي بالشعرة ' + m[1] + ' مرة'; }],
    [/^Collect (\d+) power-ups$/, function (m) { return 'اجمع ' + m[1] + ' دعمات'; }],
    [/^Score (\d+) in one run$/, function (m) { return 'حقق ' + m[1] + ' نقطة في جولة واحدة'; }],
    [/^SCORE x(\d+)$/, function (m) { return 'النقاط ×' + m[1]; }],
    [/^WHISKER x(\d+)( {2}COINS x(\d+))?$/, function (m) { return 'بالشعرة \u00D7' + m[1] + (m[3] ? '  عملات \u00D7' + m[3] : ''); }],
    [/^WHISKER x(\d+)!$/, function (m) { return 'بالشعرة ×' + m[1] + '!'; }],
    [/^FREE TRIAL: (.+)$/, function (m) { return 'تجربة مجانية: ' + nm(m[1]); }],
    [/^LIKED (.+)\?$/, function (m) { return 'عجبك ' + nm(m[1]) + '؟'; }],
    [/^(.+) UNLOCKED!$/, function (m) { return 'اتفتح ' + nm(m[1]) + '!'; }],
    [/^NEED ([\d,]+) COINS$/, function (m) { return 'محتاج ' + m[1] + ' عملة'; }],
    [/^(.+) LV (\d+)!$/, function (m) { return (AR[m[1]] || m[1]) + ' مستوى ' + m[2] + '!'; }],
    [/^COPY THIS: (.+)$/, function (m) { return 'انسخ ده: ' + m[1]; }],
    [/^LV (\d+) \/ (\d+)$/, function (m) { return 'مستوى \u2066' + m[1] + ' / ' + m[2] + '\u2069'; }],
    [/^Reach (\d+)% · (\d+) start charges?$/, function (m) { return 'يوصل ' + m[1] + '% · ' + m[2] + ' شحنة بداية'; }],
    [/^([\d.]+)s duration$/, function (m) { return 'المدة ' + m[1] + ' ث'; }],
    [/^(\d+)s$/, function (m) { return m[1] + ' ث'; }],
    [/^★ (.+?)( {2}· {2}المستوى \d+\/5)$/, function (m) { return '★ ' + tr(m[1]) + m[2]; }],
    [/^★ (.+)$/, function (m) { return '★ ' + tr(m[1]); }],
    [/^→ (.+)$/, function (m) { return '← ' + tr(m[1]); }],
    [/^← (.+)$/, function (m) { return '← ' + tr(m[1]); }]
  ];
  var lang = 'ar', NUM = /^[\d\s.,x×%+\-\/:]*$/;
  /* A new player gets Arabic if the phone lists Arabic or is in Egypt, English otherwise. A player who has played before keeps what he had. */
  var sv = null; try { sv = JSON.parse(localStorage.getItem('catdash.v1') || 'null'); } catch (e) {}
  if (sv) { if (sv.lang === 'en') lang = 'en'; }
  else try {
    var list = [].concat(navigator.languages && navigator.languages.length ? navigator.languages : navigator.language || []);
    var egypt = false; try { egypt = Intl.DateTimeFormat().resolvedOptions().timeZone === 'Africa/Cairo'; } catch (e) {}
    if (list.length && !egypt && !list.some(function (l) { return /^ar\b/i.test(l); })) lang = 'en';
  } catch (e) {}
  window.__lang = lang;

  function tr(core) {
    if (AR.hasOwnProperty(core)) return AR[core];
    for (var i = 0; i < RX.length; i++) { var m = RX[i][0].exec(core); if (m) return RX[i][1](m); }
    return core;
  }
  function xnode(n) {
    var v = n.nodeValue;
    if (n.__ar !== undefined && n.__ar === v) return;                    // our own write
    if (!v || NUM.test(v)) { n.__en = undefined; return; }
    n.__en = v;
    if (lang !== 'ar') return;
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(v), a = tr(m[2]);
    if (a !== m[2]) { var out = m[1] + a + m[3]; n.__ar = out; n.nodeValue = out; }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { xnode(root); return; }
    if (root.nodeType !== 1 || root.tagName === 'SCRIPT' || root.tagName === 'STYLE') return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) xnode(n);
    if (lang === 'ar') relabel(root);
  }
  var LABELS = { 'Sound': 'الصوت', 'Sound on/off': 'الصوت', 'Pause': 'إيقاف مؤقت', 'Switch to English': 'English', 'Previous': 'السابق', 'Next': 'التالي' };
  function relabel(root) {
    var els = root.querySelectorAll ? root.querySelectorAll('[aria-label]') : [];
    for (var i = 0; i < els.length; i++) { var l = els[i].getAttribute('aria-label'); if (LABELS[l]) els[i].setAttribute('aria-label', LABELS[l]); }
  }
  function retranslateAll() {
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      if (n.__en === undefined) continue;
      if (lang === 'ar') {
        var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(n.__en), a = tr(m[2]);
        if (a !== m[2]) { var out = m[1] + a + m[3]; n.__ar = out; n.nodeValue = out; } else if (n.nodeValue !== n.__en) { n.__ar = n.__en; n.nodeValue = n.__en; }
      } else if (n.nodeValue !== n.__en) { n.__ar = n.__en; n.nodeValue = n.__en; }
    }
  }
  var obs = new MutationObserver(function (list) {
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (r.type === 'characterData') xnode(r.target);
      else for (var j = 0; j < r.addedNodes.length; j++) walk(r.addedNodes[j]);
    }
  });
  function apply() {
    var h = document.documentElement; h.lang = lang; h.dir = lang === 'ar' ? 'rtl' : 'ltr'; h.setAttribute('data-lang', lang);
    if (document.body) { walk(document.body); retranslateAll(); }
  }
  window.I18N = {
    get lang() { return lang; },
    set: function (l) { lang = l === 'en' ? 'en' : 'ar'; apply(); },
    t: tr,
    L: function (ar, en) { return lang === 'en' ? en : ar; }
  };
  function boot() { apply(); obs.observe(document.body, { childList: true, subtree: true, characterData: true }); }
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();

/* The Android app hands the game its ad channel once, when the page has finished loading. The game's own code may still be on its way then,
   so the channel is caught here, by the first script of the page, and kept for it. */
window.addEventListener('message', function (e) {
  var p = e.ports && e.ports[0];
  // Chrome names the app as android-app://<the game's host>/<the app's package>.
  var app = 'android-app://' + location.hostname + '/com.alkady.meowrun';
  if (!p || e.source || !(e.origin === location.origin || !e.origin || e.origin === app || e.origin === app + '/')) return;
  window.__adPort = p; if (window.__adHook) window.__adHook(p);
});
