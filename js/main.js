/* ============================================================
   eid-room · main.js — التشغيل
   ============================================================ */
(function () {
  'use strict';

  var S = window.EidState, Room = window.EidRoom, UI = window.EidUI, Net = window.EidNet;
  var giftIds = {};       /* الهدايا اللي شوفناها */
  var firstLoad = true;
  var liveTimer = null;

  function known() { return Object.keys(giftIds); }

  function remember(list) {
    (list || []).forEach(function (g) { giftIds[String(g.id)] = 1; });
  }

  async function pullGifts(announce) {
    if (!S.online || !S.isOwner) return;
    var before = known();
    var list = await S.loadGifts();
    var fresh = (list || []).filter(function (g) { return !giftIds[String(g.id)]; });
    remember(list);
    if (announce && fresh.length) {
      UI.incomingGiftLive(fresh);
      UI.chime();
    } else if (announce && fresh.length === 0 && before.length !== (list || []).length) {
      UI.refreshChrome();
    }
    UI.refreshChrome();
  }

  function startLive() {
    if (!S.online) return;
    Net.rt.connect(S.code, {
      onGift: function () { if (S.isOwner) pullGifts(true); },
      onVisit: function () { if (S.isOwner) S.refreshStats().then(function () { UI.refreshChrome(); }); },
      onRoom: function () {
        if (S.isOwner) return;
        S.reloadRoom().then(function (changed) {
          if (!changed) return;
          Room.render(S.data);
          UI.refreshChrome();
          UI.toast('صاحب الغرفة زيّنها دلوقتي');
        });
      },
      onWall: function () {
        UI.refreshWall();
        S.loadWall().then(function () { UI.refreshChrome(); });
      },
      onStatus: function (st) { UI.liveStatus(st); }
    });

    S.loadWall().then(function () { UI.refreshChrome(); });
    if (S.isOwner) {
      S.refreshStats().then(function () { UI.refreshChrome(); });
      S.loadGifts().then(function (list) { remember(list); UI.refreshChrome(); });
    }

    /* شبكة أمان: كل 12 ثانية لو الصفحة مفتوحة (البث اللحظي بيوصل فورًا) */
    if (liveTimer) clearInterval(liveTimer);
    liveTimer = setInterval(function () {
      if (document.hidden || !S.online) return;
      if (S.isOwner) {
        pullGifts(true);
        S.refreshStats().then(function () { UI.refreshChrome(); });
      } else {
        S.reloadRoom().then(function (changed) {
          if (changed) { Room.render(S.data); UI.refreshChrome(); }
        });
      }
    }, 12000);
  }

  async function boot() {
    var res = await S.init();

    Room.init({
      onChange: function () { S.save(); UI.saved(); },
      onSelect: function () { UI.selBar(); }
    });

    UI.init();
    Room.render(S.data);
    UI.refreshChrome();

    if (S.missing) UI.missingRoom();
    else if (S.netFail) UI.toast('مفيش اتصال بالسيرفر — فتحنا نسختك المحلية');
    if (!S.isOwner && S.online) UI.guestMode();

    /* لينك هدية قديم؟ */
    if (res && res.gift) {
      UI.incomingGift(res.gift);
    }

    startLive();

    /* الغرفة اتمسحت وهو فاتحها (زائر) */
    S.on(function (what) {
      if (what !== 'gone' || !S.online) return;
      if (Net && Net.rt) Net.rt.close();
      S.online = false;
      S.missing = true;
      UI.missingRoom();
    });

    /* إعادة حساب وحدة القياس عند تغيير حجم الشاشة */
    var t = null;
    window.addEventListener('resize', function () {
      clearTimeout(t);
      t = setTimeout(function () { Room.updateUnit(); }, 120);
    });

    /* لينك جديد اتحط في نفس الصفحة (hash change) */
    window.addEventListener('hashchange', async function () {
      var r2 = await S.init();
      Room.render(S.data);
      UI.buildPills();
      UI.refreshChrome();
      giftIds = {};
      firstLoad = true;
      if (!S.isOwner && S.online) UI.guestMode(); else UI.ownerMode();
      startLive();
      if (r2 && r2.gift) UI.incomingGift(r2.gift);
    });

    /* حفظ قبل القفل */
    window.addEventListener('beforeunload', function () {
      if (S.isOwner) S.save();
      if (Net && Net.rt) Net.rt.close();
    });

    console.log('Eid room ready · online:', S.online, '· code:', S.code, '· owner:', S.isOwner);
  }

  window.EidStartLive = startLive;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
