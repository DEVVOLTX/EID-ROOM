/* ============================================================
   eid-room · ui.js
   الواجهة: الأقسام، العناصر، المودالات، الهدايا، الموسيقى، الشخصية.
   ============================================================ */
(function (global) {
  'use strict';

  var ART = global.EidArt.ITEMS;
  var CATS = global.EidArt.CATS;
  var S = global.EidState;
  var Room = global.EidRoom;
  var Net = global.EidNet;
  var $ = function (id) { return document.getElementById(id); };
  var itemSeq = 1;
  var MUSIC_MAX = 3 * 1024 * 1024;   /* 3 ميجا — مناسب للفري تير */


  var ICON = {
    lock: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2.4"/><path d="M8.2 10V7.4a3.8 3.8 0 0 1 7.6 0V10" class="stroke"/></svg>',
    lockBig: '<svg class="ico big" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2.4"/><path d="M8.2 10V7.4a3.8 3.8 0 0 1 7.6 0V10" class="stroke"/></svg>',
    gift: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11h18v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><rect x="2" y="7" width="20" height="4" rx="1"/></svg>'
  };

  var GIFT_KINDS = [
    { id: 'present', name: 'علبة هدية' },
    { id: 'dates', name: 'طبق بلح' },
    { id: 'kahk', name: 'طبق كحك' },
    { id: 'letter-wall', name: 'رسالة' },
    { id: 'lantern-big', name: 'فانوس' },
    { id: 'pot', name: 'زرعة' }
  ];

  var REGIONS = [
    { id: 'delta', name: 'الدلتا', clothes: '#1f5d4c', trim: '#d8a63c' },
    { id: 'saidi', name: 'الصعيد', clothes: '#2b3a55', trim: '#e0c070' },
    { id: 'alex', name: 'إسكندرية', clothes: '#1b4f72', trim: '#f2e6c8' },
    { id: 'sinai', name: 'سيناء', clothes: '#6b2f4a', trim: '#e0b04a' },
    { id: 'nubian', name: 'النوبة', clothes: '#2f6f8f', trim: '#e07a3c' },
    { id: 'cairo', name: 'القاهرة', clothes: '#5a3a6b', trim: '#d8a63c' }
  ];

  var SWATCHES = ['#1f5d4c', '#2f7a63', '#d8a63c', '#f2e6c8', '#8b5e34', '#c9922f',
    '#e8a0a8', '#c9483c', '#b23b32', '#e07a3c', '#f0c33c', '#8fd0c0',
    '#2f8f8a', '#4a8fd0', '#2b4c7e', '#1b2a4a', '#a98fd0', '#6b3f9e',
    '#fdfaf2', '#2a2622', '#e6b98f', '#7b4b2a'];

  var UI = {
    cat: 'nakhlah',
    audio: null,
    audioSrc: null,
    toastTimer: null,
    savedTimer: null,

    init: function () {
      UI.buildCats();
      UI.buildPills();
      UI.bind();
      UI.refreshChrome();
    },

    /* ---------- الأقسام ---------- */
    buildCats: function () {
      var nav = $('cats');
      nav.innerHTML = CATS.map(function (c) {
        return '<button class="cat" data-cat="' + c.id + '" aria-pressed="false">' +
          '<span class="cat-ico">' + global.EidArt.CAT_ICON[c.id] + '</span>' +
          '<span class="cat-name">' + c.name + '</span></button>';
      }).join('');
      nav.querySelectorAll('.cat').forEach(function (b) {
        b.addEventListener('click', function () { UI.setCat(b.dataset.cat); });
      });
      UI.setCat('nakhlah');
    },

    setCat: function (id) {
      UI.cat = id;
      document.querySelectorAll('.cat').forEach(function (b) {
        b.classList.toggle('on', b.dataset.cat === id);
        b.setAttribute('aria-pressed', b.dataset.cat === id ? 'true' : 'false');
      });
      var meta = CATS.filter(function (c) { return c.id === id; })[0];
      $('panelTitle').textContent = meta ? meta.name : '';
      UI.buildPills();
    },

    buildPills: function () {
      var wrap = $('pills');
      var keys = Object.keys(ART).filter(function (k) { return ART[k].cat === UI.cat; });
      var counts = {};
      (S.data.items || []).forEach(function (it) { counts[it.k] = (counts[it.k] || 0) + 1; });
      wrap.innerHTML = keys.map(function (k) {
        var n = counts[k] || 0;
        return '<button class="pill' + (n ? ' on' : '') + '" data-k="' + k + '">' +
          (n ? '<span class="tick">✓</span> ' : '') + ART[k].name +
          (n > 1 ? ' <span class="cnt">' + n + '</span>' : '') + '</button>';
      }).join('');
      wrap.querySelectorAll('.pill').forEach(function (b) {
        b.addEventListener('click', function () { UI.tapItem(b.dataset.k); });
      });
    },

    /* ---------- إضافة / حذف ---------- */
    tapItem: function (k) {
      if (S.data.locked) { UI.toast('الغرفة مقفولة — افتحها الأول'); return; }
      UI.ensureOwnCopy();
      var meta = ART[k];
      if (meta.kind === 'overlay') {
        var existing = S.data.items.filter(function (it) { return it.k === k; })[0];
        if (existing) { UI.removeItem(existing.id); return; }
      }
      UI.addItem(k);
    },

    addItem: function (k, opts) {
      opts = opts || {};
      var meta = ART[k];
      if (!meta) return null;
      var it = { id: 'i' + (itemSeq++) + Math.random().toString(36).slice(2, 5), k: k, s: opts.s || 1, f: 1 };
      if (meta.kind === 'overlay') {
        it.p = ['o'];
      } else if (meta.kind === 'flat' || meta.kind === 'floor') {
        var d = meta.def || [0.5, 0.5];
        it.p = ['f', clamp(d[0] + (Math.random() - 0.5) * 0.06, 0.05, 0.95), clamp(d[1] + (Math.random() - 0.5) * 0.06, 0.05, 0.95)];
      } else {
        var w = meta.def || ['L', 0.5, 0.6];
        it.p = [w[0], clamp(w[1] + (Math.random() - 0.5) * 0.04, 0.06, 0.94), clamp(w[2] + (Math.random() - 0.5) * 0.04, 0.1, 0.92)];
      }
      if (opts.p) it.p = opts.p;
      if (opts.c) it.c = opts.c;
      if (opts.note) it.note = opts.note;
      S.data.items.push(it);
      UI.commit('add', it.id);
      return it;
    },

    removeItem: function (id) {
      S.data.items = S.data.items.filter(function (it) { return it.id !== id; });
      UI.commit('del', null);
    },

    ensureOwnCopy: function () {
      if (!S.isOwner) {
        S.adoptCopy();
        S.isOwner = true;
        UI.toast('دي نسختك من الغرفة — تعديلك محفوظ عندك');
        UI.refreshChrome();
      }
    },

    commit: function (why, selectId) {
      S.save();
      Room.render(S.data);
      UI.buildPills();
      if (selectId) Room.select(selectId);
      UI.saved();
      UI.refreshChrome();
    },

    /* ---------- الشريط العلوي ---------- */
    refreshChrome: function () {
      var st = S.data;
      $('roomTitle').textContent = st.title || 'غرفة العيد';
      document.title = (st.title || 'غرفة العيد') + ' · Eid Room';
      $('statVisitors').textContent = S.visits();
      var presents = S.giftList();
      $('statGifts').textContent = presents.length;
      $('statUnopened').textContent = presents.filter(function (g) { return !g.opened; }).length;
      $('presentsCount').textContent = presents.length;
      var rl = $('roomsLink');
      if (rl) {
        var mine = S.myRooms();
        rl.hidden = mine.length < 1;
        rl.textContent = 'غرفي (' + mine.length + ')';
      }
      var wc = $('wallCount');
      if (wc) wc.textContent = S.online ? S.wall.length : 0;
      var chip = $('roomCodeChip');
      if (chip) {
        chip.hidden = !(S.online && S.isOwner);
        chip.textContent = S.code ? 'كود ' + S.code : '';
      }
      var share = $('shareBtn');
      if (share) share.textContent = (S.online && S.isOwner) ? 'مشاركة اللينك' : 'شارك الغرفة';
      $('lockBtn').textContent = st.locked ? 'افتح الغرفة' : 'اقفل الغرفة';
      $('lockBtn').hidden = !S.isOwner;
      $('lockBadge').hidden = !st.locked;
      $('newRoomBtn').hidden = S.isOwner;
      Room.setEditable(!st.locked);
      $('pills').classList.toggle('disabled', !!st.locked);
      UI.updateMusicChip();
      UI.tick();
    },

    saved: function () {
      var b = $('savedBadge');
      b.classList.add('show');
      clearTimeout(UI.savedTimer);
      UI.savedTimer = setTimeout(function () { b.classList.remove('show'); }, 1600);
    },

    tick: function () {
      var c = S.countdown();
      var el = $('countdown');
      if (!c) { el.textContent = 'الهدايا مفتوحة النهاردة'; return; }
      var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
      el.textContent = 'الهدايا تفتح بعد ' + c.d + ' يوم · ' + pad(c.h) + ':' + pad(c.m) + ':' + pad(c.s);
    },

    /* ---------- المودال ---------- */
    openModal: function (html, cls) {
      var box = $('modalBox');
      box.className = 'modal' + (cls ? ' ' + cls : '');
      box.innerHTML = html;
      $('modal').hidden = false;
      document.body.classList.add('modal-open');
      var first = box.querySelector('input,textarea,button');
      if (first) setTimeout(function () { try { first.focus(); } catch (e) {} }, 60);
      box.querySelectorAll('[data-close]').forEach(function (b) {
        b.addEventListener('click', UI.closeModal);
      });
      return box;
    },
    closeModal: function () {
      $('modal').hidden = true;
      document.body.classList.remove('modal-open');
      $('modalBox').innerHTML = '';
      UI.wallOpen = false;
    },

    toast: function (msg) {
      var w = $('toastWrap');
      var t = document.createElement('div');
      t.className = 'toast';
      t.textContent = msg;
      w.appendChild(t);
      setTimeout(function () { t.classList.add('out'); }, 2400);
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3000);
    },

    /* ---------- الأزرار ---------- */
    bind: function () {
      $('shareBtn').addEventListener('click', UI.openShare);
      $('roomCodeChip').addEventListener('click', async function () {
        if (!S.online || !S.code) return;
        var u = await S.roomURL();
        copyText(u).then(function (ok) { UI.toast(ok ? 'لينك الغرفة اتنسخ ✓' : 'الكود: ' + S.code); });
      });
      $('lockBtn').addEventListener('click', function () {
        if (!S.isOwner) { UI.ensureOwnCopy(); }
        S.data.locked = !S.data.locked;
        UI.commit('lock', null);
        UI.toast(S.data.locked ? 'الغرفة اتقفلت' : 'الغرفة اتفتحت');
      });
      $('editTitleBtn').addEventListener('click', UI.openTitle);
      $('sendGiftBtn').addEventListener('click', UI.openGiftForm);
      $('presentsBtn').addEventListener('click', UI.openPresents);
      $('musicBtn').addEventListener('click', UI.openMusic);
      $('wallBtn').addEventListener('click', UI.openWall);
      $('recoverLink').addEventListener('click', UI.openRecover);
      $('roomsLink').addEventListener('click', UI.openRooms);
      $('charBtn').addEventListener('click', UI.openChar);
      $('newRoomBtn').addEventListener('click', UI.newOwnRoom);
      $('zoomIn').addEventListener('click', function () { Room.setZoom(Room.zoom + 0.2); });
      $('zoomOut').addEventListener('click', function () { Room.setZoom(Room.zoom - 0.2); });
      $('musicChip').addEventListener('click', UI.toggleMusic);
      /* إغلاق المودال بالتفويض: أي مودال بيتعاد رسمه بيفضل زرار «تمام» شغال */
      $('modal').addEventListener('click', function (e) {
        if (e.target.closest('[data-close]') || e.target === $('modal')) UI.closeModal();
      });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') UI.closeModal(); });

      /* شريط الاختيار */
      $('selBar').addEventListener('click', function (e) {
        var btn = e.target.closest('button[data-act]');
        if (!btn) return;
        var it = Room.itemById(Room.selected);
        if (!it) return;
        var act = btn.dataset.act;
        if (act === 'bigger') it.s = Math.min(2.2, (it.s || 1) * 1.15);
        if (act === 'smaller') it.s = Math.max(0.45, (it.s || 1) / 1.15);
        if (act === 'flip') it.f = (it.f === -1 ? 1 : -1);
        if (act === 'front') it.zo = (it.zo || 0) + 3;
        if (act === 'dup') {
          var copy = JSON.parse(JSON.stringify(it));
          copy.id = 'i' + (itemSeq++) + Math.random().toString(36).slice(2, 5);
          if (copy.p[0] === 'f') { copy.p[1] = Math.min(0.96, copy.p[1] + 0.08); copy.p[2] = Math.min(0.96, copy.p[2] + 0.05); }
          S.data.items.push(copy);
          UI.commit('dup', copy.id);
          return;
        }
        if (act === 'del') { UI.removeItem(it.id); return; }
        Room.refreshOne(it);
        S.save();
        UI.saved();
        UI.selBar();
      });

      Room.onSelect = function (id) { UI.selBar(); };
      Room.onChange = function () { S.save(); UI.saved(); };

      /* النقر على عنصر رسالة يفتحها */
      $('itemsLayer').addEventListener('click', function (e) {
        var el = e.target.closest('.item');
        if (!el) return;
        var it = Room.itemById(el.dataset.id);
        if (!it) return;
        if ((it.k === 'letter-wall' || it.k === 'letter-tree' || it.k === 'dates-note') && !S.data.locked) {
          if (Date.now() - (it._moved || 0) > 400) UI.openLetter(it);
        }
      });

      setInterval(UI.tick, 1000);
    },

    selBar: function () {
      var bar = $('selBar');
      var it = Room.selected ? Room.itemById(Room.selected) : null;
      if (!it || S.data.locked) { bar.hidden = true; return; }
      var meta = ART[it.k];
      $('selName').textContent = meta ? meta.name : 'شخصية';
      bar.hidden = false;
    },

    /* ---------- اسم الغرفة ---------- */
    openTitle: function () {
      if (!S.isOwner) UI.ensureOwnCopy();
      var box = UI.openModal(
        '<h3>اسم الغرفة</h3>' +
        '<label class="field"><span>مثلاً: غرفة عيد عمرو</span>' +
        '<input id="titleInput" maxlength="40" value="' + esc(S.data.title || '') + '"></label>' +
        '<div class="row"><button class="btn btn-gold" id="titleSave">احفظ</button>' +
        '<button class="btn btn-ghost" data-close>إلغاء</button></div>');
      box.querySelector('#titleSave').addEventListener('click', function () {
        var v = box.querySelector('#titleInput').value.trim() || 'غرفة العيد';
        S.data.title = v;
        UI.commit('title', null);
        UI.closeModal();
      });
    },

    /* ---------- مشاركة ---------- */
    openShare: async function () {
      var box = UI.openModal('<h3>مشاركة الغرفة</h3><p class="muted">بنجهّز اللينك…</p>');

      if (S.online && S.code) { UI.shareResult(box, S.code); return; }

      if (!Net || !Net.has) { await UI.shareLocal(box); return; }

      /* الكود بيتكتب قبل الرفع — ينفع كود من اختياره زي AMR */
      box.innerHTML =
        '<h3>ارفع الغرفة على السيرفر</h3>' +
        '<p class="muted">اختار كود لغرفتك — ده اللي بيتحط في اللينك وينفع تكتبه لأصحابك.</p>' +
        '<label class="field"><span>كود الغرفة</span><input id="newCode" dir="ltr" maxlength="24" value="' + esc(Net.newCode()) + '"></label>' +
        '<p class="muted small">حروف إنجليزي وأرقام و - _ · من 3 لـ 24 · الكود القصير سهل التخمين (اللي يخمّنه يشوف الغرفة، مش الهدايا).</p>' +
        '<div class="row"><button class="btn btn-gold" id="mkRoom">ارفع الغرفة</button>' +
        '<button class="btn btn-ghost" data-close>إلغاء</button></div>';

      box.querySelector('#mkRoom').addEventListener('click', async function () {
        var btn = box.querySelector('#mkRoom');
        var want = box.querySelector('#newCode').value.trim().toUpperCase();
        if (!Net.codeOk(want)) { UI.toast('الكود لازم 3-24 حرف إنجليزي/رقم/-/_ وبعيد عن الكلمات المحجوزة'); return; }
        btn.disabled = true;
        btn.textContent = 'بيرفع…';
        var r = await S.createOnline(want);
        if (!r.ok) {
          btn.disabled = false;
          btn.textContent = 'ارفع الغرفة';
          UI.toast(r.error === 'taken' ? 'الكود ده محجوز — جرّب غيره' : shareErr(r.error));
          return;
        }
        UI.shareResult(box, r.code);
        if (window.EidStartLive) window.EidStartLive();
        UI.refreshChrome();
        UI.toast('الغرفة بقت على السيرفر ✓');
      });
    },

    shareResult: async function (box, code) {
      var url = await S.roomURL();
      box.innerHTML =
        '<h3>الغرفة على السيرفر ✓</h3>' +
        '<p class="muted">ابعت اللينك لأي حد. يفتحه من موبايله، يشوف الغرفة زي ما هي، ويبعتلك هدية توصل عندك في نفس اللحظة — من غير حساب ولا تحميل.</p>' +
        '<div class="code-row"><span class="code-label">كود الغرفة</span><span class="code-badge" id="roomCode">' + esc(code) + '</span>' +
        '<button class="btn btn-soft tiny" id="copyCode">انسخ الكود</button></div>' +
        '<div class="link-row"><input id="shareInput" readonly value="' + esc(url) + '"><button class="btn btn-gold" id="copyShare">انسخ</button></div>' +
        '<p class="muted small">أي تعديل في التزيين بيتحفظ على السيرفر، واللي فاتح الغرفة بيشوفه.</p>' +
        '<div class="rec-box" id="passBox"><span class="rec-label">كلمة سر الحذف</span><span class="muted small">بنجهّز…</span></div>' +
        '<p class="muted small">كلمة سر الحذف مطلوبة لو حبيت تمسح الغرفة. متشاركهاش مع حد — دي ليك انت بس.</p>' +
        (S.rec
          ? '<div class="rec-box" id="recBox"><span class="rec-label">كود استرجاع الغرفة</span>' +
            '<code class="rec-code">' + esc(S.rec) + '</code>' +
            '<button class="btn btn-soft tiny" id="copyRec">انسخ</button></div>' +
            '<p class="muted small">احفظه في مكان آمن. لو مسحت بيانات المتصفح أو غيّرت الموبايل، الكود ده بيرجّعلك غرفتك وهداياك.</p>'
          : '<div class="rec-box" id="recBox"><span class="rec-label">كود استرجاع الغرفة</span>' +
            '<button class="btn btn-soft tiny" id="makeRec">اعمل كود استرجاع</button></div>' +
            '<p class="muted small">من غيره، لو ضاع المتصفح تضيع الغرفة.</p>') +
        '<div class="row"><button class="btn btn-ghost danger" id="delRoom">حذف الغرفة</button>' +
        '<button class="btn btn-ghost" data-close>تمام</button></div>';
      box.querySelector('#delRoom').addEventListener('click', function () { UI.confirmDelete(code); });

      if (S.isOwner) {
        S.ensureDeletePass().then(function (r) {
          var pb = box.querySelector('#passBox');
          if (!pb) return;
          if (!r || !r.ok || !r.pass) {
            pb.innerHTML = '<span class="rec-label">كلمة سر الحذف</span><span class="muted small">' + esc(passErr(r && r.error)) + '</span>';
            return;
          }
          var pass = r.pass;
          pb.innerHTML = '<span class="rec-label">كلمة سر الحذف</span>' +
            '<code class="rec-code">' + esc(pass) + '</code>' +
            '<button class="btn btn-soft tiny" id="copyPass">انسخ</button>';
          pb.querySelector('#copyPass').addEventListener('click', function () {
            copyText(pass).then(function (ok) { UI.toast(ok ? 'كلمة السر اتنسخت ✓' : 'كلمة السر: ' + pass); });
          });
        }).catch(function () {
          var pb = box.querySelector('#passBox');
          if (pb) pb.innerHTML = '<span class="rec-label">كلمة سر الحذف</span><span class="muted small">مش قادر أجيبها دلوقتي — جرّب تاني</span>';
        });
      } else {
        var pb0 = box.querySelector('#passBox');
        if (pb0) pb0.innerHTML = '<span class="rec-label">كلمة سر الحذف</span><span class="muted small">لصاحب الغرفة بس</span>';
      }
      var input = box.querySelector('#shareInput');
      box.querySelector('#copyShare').addEventListener('click', function () {
        input.select();
        copyText(url).then(function (ok) { UI.toast(ok ? 'اللينك اتنسخ ✓' : 'انسخه بإيدك من الخانة'); });
      });
      box.querySelector('#copyCode').addEventListener('click', function () {
        copyText(code).then(function (ok) { UI.toast(ok ? 'الكود اتنسخ ✓' : 'الكود: ' + code); });
      });
      var copyRec = box.querySelector('#copyRec');
      if (copyRec) copyRec.addEventListener('click', function () {
        copyText(S.rec).then(function (ok) { UI.toast(ok ? 'كود الاسترجاع اتنسخ ✓' : 'انسخه بإيدك'); });
      });
      var makeRec = box.querySelector('#makeRec');
      if (makeRec) makeRec.addEventListener('click', async function () {
        makeRec.disabled = true;
        makeRec.textContent = 'بيعمل…';
        var r = await S.makeRecovery();
        if (!r.ok) {
          makeRec.disabled = false;
          makeRec.textContent = 'اعمل كود استرجاع';
          UI.toast(recMakeErr(r.error));
          return;
        }
        UI.shareResult(box, code);
        UI.toast('كود الاسترجاع جاهز — احفظه ✓');
      });
    },

    shareLocal: async function (box) {
      var url = await S.roomURL();
      box.innerHTML =
        '<h3>مشاركة الغرفة</h3>' +
        '<p class="muted">اللينك فيه الغرفة كلها — من غير سيرفر ولا حساب. أي حد يفتحه يشوفها زي ما هي.</p>' +
        '<div class="link-row"><input id="shareInput" readonly value="' + esc(url) + '">' +
        '<button class="btn btn-gold" id="copyShare">انسخ</button></div>' +
        '<p class="muted small">طول اللينك ' + url.length + ' حرف.</p>' +
        '<div class="row"><button class="btn btn-ghost danger" id="delRoom">حذف الغرفة</button>' +
        '<button class="btn btn-ghost" data-close>تمام</button></div>';
      box.querySelector('#delRoom').addEventListener('click', function () { UI.confirmDelete(code); });
      var input = box.querySelector('#shareInput');
      box.querySelector('#copyShare').addEventListener('click', function () {
        input.select();
        copyText(url).then(function (ok) { UI.toast(ok ? 'اللينك اتنسخ ✓' : 'انسخه بإيدك من الخانة'); });
      });
    },

    /* ---------- الهدية ---------- */
    openGiftForm: function () {
      var gifts = GIFT_KINDS.map(function (g, i) {
        var m = ART[g.id];
        var vb = '0 0 ' + (m.w || 120) + ' ' + (m.h || 120);
        return '<button class="gift-opt' + (i === 0 ? ' on' : '') + '" data-g="' + g.id + '" title="' + g.name + '">' +
          '<span class="gift-ico"><svg viewBox="' + vb + '" width="100%" height="100%" ' +
          'xmlns="http://www.w3.org/2000/svg">' + m.svg() + '</svg></span><span>' + g.name + '</span></button>';
      }).join('');
      var online = !!S.online;
      var box = UI.openModal(
        '<h3>هدية لـ ' + esc(S.data.title || 'صاحب الغرفة') + '</h3>' +
        '<p class="muted">' + (online
          ? 'الهدية بتروح لصاحب الغرفة على طول، وتظهر على شاشته في نفس اللحظة. مش محتاج حساب.'
          : 'الهدية بتوصل لما صاحب الغرفة يفتح لينك الهدية.') + '</p>' +
        '<label class="field"><span>اسمك أو لقبك</span><input id="gName" maxlength="40" placeholder="مثلاً: محمد"></label>' +
        '<label class="field"><span>رسالتك</span><textarea id="gMsg" maxlength="400" rows="4" placeholder="اكتب حاجة حلوة…"></textarea></label>' +
        '<p class="field-label">اختار هديتك</p>' +
        '<div class="gift-grid">' + gifts + '</div>' +
        '<p class="sealed-note">' + ICON.lock + ' الرسالة متقفلة لحد أول يوم رمضان — ' + ramadanText() + '</p>' +
        '<div class="row"><button class="btn btn-gold" id="gNext">' + (online ? 'ابعت الهدية' : 'اعمل لينك الهدية') + '</button>' +
        '<button class="btn btn-ghost" data-close>إلغاء</button></div>');
      var chosen = 'present';
      box.querySelectorAll('.gift-opt').forEach(function (b) {
        b.addEventListener('click', function () {
          box.querySelectorAll('.gift-opt').forEach(function (x) { x.classList.remove('on'); });
          b.classList.add('on');
          chosen = b.dataset.g;
        });
      });
      box.querySelector('#gNext').addEventListener('click', async function () {
        var btn = box.querySelector('#gNext');
        var n = box.querySelector('#gName').value.trim();
        var m = box.querySelector('#gMsg').value.trim();
        if (!n) { UI.toast('اكتب اسمك الأول'); return; }
        if (!m) { UI.toast('اكتب رسالة صغيرة'); return; }
        var gift = { n: n, m: m, g: chosen, t: Date.now() };
        var giftName = (GIFT_KINDS.filter(function (g) { return g.id === chosen; })[0] || {}).name || '';

        if (online) {
          btn.disabled = true;
          btn.textContent = 'بيبعت…';
          var r = await S.sendGift(gift);
          if (!r.ok) {
            btn.disabled = false;
            btn.textContent = 'ابعت الهدية';
            UI.toast(giftError(r.error));
            return;
          }
          var gm = ART[chosen];
          var gArt = gm ? '<svg viewBox="0 0 ' + (gm.w || 120) + ' ' + (gm.h || 120) +
            '" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">' + gm.svg() + '</svg>' : ICON.gift;
          box.innerHTML =
            '<h3>هديتك وصلت ✓</h3>' +
            '<p class="muted">وصلت لـ <b>' + esc(S.data.title || 'صاحب الغرفة') + '</b> دلوقتي، والرسالة متقفلة لحد أول يوم رمضان.</p>' +
            '<div class="sent-card"><span class="sent-ico">' + gArt + '</span>' +
            '<div><b>' + esc(giftName) + '</b><br><span class="muted small">من ' + esc(n) + '</span></div></div>' +
            '<div class="row"><button class="btn btn-ghost" data-close>تمام</button></div>';
          return;
        }

        var url = await S.giftURL(gift);
        box.innerHTML =
          '<h3>لينك الهدية جاهز</h3>' +
          '<p class="muted">ابعت اللينك ده لصاحب الغرفة. لما يفتحه هديتك هتتحفظ في «هداياي» عنده، والرسالة تفضل مقفولة لحد رمضان.</p>' +
          '<div class="link-row"><input id="giftInput" readonly value="' + esc(url) + '">' +
          '<button class="btn btn-gold" id="copyGift">انسخ</button></div>' +
          '<p class="muted small">الهدية: ' + esc(giftName) + ' · من: ' + esc(n) + '</p>' +
          '<div class="row"><button class="btn btn-ghost" data-close>تمام</button></div>';
        var inp = box.querySelector('#giftInput');
        box.querySelector('#copyGift').addEventListener('click', function () {
          inp.select();
          copyText(url).then(function (ok) { UI.toast(ok ? 'لينك الهدية اتنسخ ✓' : 'انسخه بإيدك من الخانة'); });
        });
      });
    },

    /* ---------- هداياي ---------- */
    openPresents: async function () {
      var box = UI.openModal('<h3>هداياي</h3><p class="muted">بنجيب الهدايا…</p>');
      var list = S.giftList();
      if (S.online && S.isOwner) {
        await S.loadGifts();
        await S.refreshStats();
        list = S.serverGifts;
      }
      UI.renderPresents(box, list);
      UI.refreshChrome();
    },

    renderPresents: function (box, list) {
      var sealed = S.sealed();
      var mine = S.online && S.isOwner;
      var body;
      if (!list.length) {
        body = '<p class="empty">' + (mine
          ? 'لسه مفيش هدايا. ابعت لينك الغرفة للناس، وأول ما حد يبعت هدية هتلاقيها هنا على طول.'
          : 'لسه مفيش هدايا. لما حد يفتح لينك هدية، هتلاقيها هنا.') + '</p>';
      } else {
        body = '<ul class="presents">' + list.slice().map(function (g) {
          var gk = GIFT_KINDS.filter(function (x) { return x.id === g.g; })[0];
          var gm = ART[g.g];
          var ico = gm ? '<span class="p-ico"><svg viewBox="0 0 ' + (gm.w || 120) + ' ' + (gm.h || 120) +
            '" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">' + gm.svg() + '</svg></span>'
            : '<span class="p-ico">' + ICON.gift + '</span>';
          var opened = g.opened || !sealed;
          return '<li class="' + (opened ? 'open' : 'sealed') + '">' + ico +
            '<div class="p-main"><b>' + esc(g.n) + '</b>' +
            '<span class="p-meta">' + esc(gk ? gk.name : 'هدية') + ' · ' + fmtDate(g.t) + '</span>' +
            (opened
              ? '<p class="p-msg">' + esc(g.m) + '</p>'
              : '<p class="p-locked">' + ICON.lock + ' الرسالة متقفلة — تفتح بعد ' + (S.countdown() ? S.countdown().d + ' يوم' : 'قليل') + '</p>') +
            '</div>' +
            (opened && !g.opened ? '<button class="btn btn-soft tiny" data-open="' + g.id + '">افتحها</button>' : '') +
            (mine ? '<button class="btn btn-ghost tiny danger" data-del="' + g.id + '">احذف</button>' : '') +
            '</li>';
        }).join('') + '</ul>';
      }
      var toggle = '';
      if (mine) {
        toggle = '<button class="btn btn-soft" id="giftsToggle">' +
          (S.giftsOpen ? 'اقفل استقبال الهدايا' : 'افتح استقبال الهدايا') + '</button>';
      }
      box.innerHTML =
        '<h3>هداياي (' + list.length + ')</h3>' +
        '<p class="muted">' + (sealed ? 'كل الهدايا مقفولة لحد أول يوم رمضان.' : 'رمضان جانا — الهدايا مفتوحة.') +
        (mine && !S.giftsOpen ? ' · استقبال الهدايا مقفول دلوقتي.' : '') + '</p>' +
        body +
        '<div class="row">' + toggle + '<button class="btn btn-ghost" data-close>تمام</button></div>';

      box.querySelectorAll('[data-open]').forEach(function (b) {
        b.addEventListener('click', async function () {
          await S.markOpened(b.dataset.open);
          UI.openPresents();
        });
      });
      box.querySelectorAll('[data-del]').forEach(function (b) {
        b.addEventListener('click', async function () {
          if (b.dataset.armed !== '1') {
            b.dataset.armed = '1';
            b.textContent = 'متأكد؟';
            return;
          }
          b.disabled = true;
          var ok = await S.deleteGift(b.dataset.del);
          UI.toast(ok ? 'الهدية اتحذفت' : 'مش قادر أحذفها دلوقتي');
          UI.openPresents();
        });
      });
      var tg = box.querySelector('#giftsToggle');
      if (tg) tg.addEventListener('click', async function () {
        await S.setGiftsOpen(!S.giftsOpen);
        UI.toast(S.giftsOpen ? 'استقبال الهدايا مفتوح' : 'استقبال الهدايا مقفول');
        UI.openPresents();
      });
    },

    /* ---------- هدية وصلت لحظيًا ---------- */
    incomingGiftLive: function (fresh) {
      var g = fresh[0];
      var gk = GIFT_KINDS.filter(function (x) { return x.id === g.g; })[0];
      var gm = ART[g.g];
      var art = gm ? '<svg viewBox="0 0 ' + (gm.w || 120) + ' ' + (gm.h || 120) +
        '" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">' + gm.svg() + '</svg>'
        : ICON.gift;
      var box = UI.openModal(
        '<h3>وصلتك هدية</h3>' +
        '<p class="muted">من <b>' + esc(g.n) + '</b>' + (gk ? ' · ' + esc(gk.name) : '') + ' — دلوقتي حالًا</p>' +
        '<div class="live-gift">' + art + '</div>' +
        '<div class="sealed-card"><span class="big-lock">' + ICON.lockBig + '</span>' +
        '<p>الرسالة متقفلة لحد أول يوم رمضان</p>' +
        '<p class="count">' + ramadanText() + '</p></div>' +
        (fresh.length > 1 ? '<p class="muted small">ووصلت كمان ' + (fresh.length - 1) + ' هدية.</p>' : '') +
        '<div class="row"><button class="btn btn-gold" id="seePresents">شوف هداياي</button>' +
        '<button class="btn btn-ghost" data-close>تمام</button></div>', 'live');
      box.querySelector('#seePresents').addEventListener('click', UI.openPresents);
    },

    chime: function () {
      try {
        var AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return;
        UI.ac = UI.ac || new AC();
        var t = UI.ac.currentTime;
        [880, 1174, 1568].forEach(function (f, i) {
          var o = UI.ac.createOscillator(), g = UI.ac.createGain();
          o.type = 'sine';
          o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, t + i * 0.14);
          g.gain.exponentialRampToValueAtTime(0.16, t + i * 0.14 + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.14 + 0.42);
          o.connect(g); g.connect(UI.ac.destination);
          o.start(t + i * 0.14); o.stop(t + i * 0.14 + 0.45);
        });
      } catch (e) { /* الصوت مش أساسي */ }
    },

    /* ---------- حائط التهنئة ---------- */
    wallOpen: false,

    openWall: async function () {
      var box = UI.openModal('<h3>حائط التهنئة</h3><p class="muted">بنجيب التهنئات…</p>');
      if (!S.online) {
        box.innerHTML = '<h3>حائط التهنئة</h3>' +
          '<p class="muted">الحائط بيشتغل لما الغرفة تكون على السيرفر. جرّب تاني بعد ما تشارك الغرفة.</p>' +
          '<div class="row"><button class="btn btn-ghost" data-close>تمام</button></div>';
        return;
      }
      UI.wallOpen = true;
      await S.loadWall();
      if (!UI.wallOpen) return;
      UI.renderWall(box);
    },

    refreshWall: function () {
      if (!UI.wallOpen) return;
      S.loadWall().then(function () { if (UI.wallOpen) UI.renderWall($('modalBox')); });
    },

    renderWall: function (box) {
      var list = S.wall || [];
      var items = list.length ? list.map(function (w) {
        return '<li>' +
          '<div class="w-main"><b>' + esc(w.n) + '</b>' +
          '<span class="w-meta">' + fmtDate(w.t) + '</span>' +
          '<p>' + esc(w.m) + '</p></div>' +
          (S.isOwner ? '<button class="btn btn-ghost tiny danger" data-wdel="' + w.id + '">احذف</button>' : '') +
          '</li>';
      }).join('') : '<p class="empty">لسه مفيش تهنئات — كن أول واحد يكتب.</p>';

      box.innerHTML =
        '<h3>حائط التهنئة (' + list.length + ')</h3>' +
        '<p class="muted">التهنئات دي بيشوفها كل اللي فاتح الغرفة. الهدايا لسه خاصة لصاحب الغرفة لوحده.</p>' +
        '<ul class="wall">' + items + '</ul>' +
        '<div class="wall-form">' +
        '<label class="field"><span>اسمك</span><input id="wName" maxlength="40" placeholder="مثلاً: سارة"></label>' +
        '<label class="field"><span>تهنئتك</span><textarea id="wMsg" maxlength="160" rows="3" placeholder="كل سنة وانتم طيبين…"></textarea></label>' +
        '<button class="btn btn-gold wide" id="wSend">انشر التهنئة</button>' +
        '</div>' +
        '<div class="row"><button class="btn btn-ghost" data-close>تمام</button></div>';

      var send = box.querySelector('#wSend');
      send.addEventListener('click', async function () {
        var n = box.querySelector('#wName').value.trim();
        var m = box.querySelector('#wMsg').value.trim();
        if (!n) { UI.toast('اكتب اسمك'); return; }
        if (!m) { UI.toast('اكتب تهنئتك'); return; }
        send.disabled = true;
        send.textContent = 'بينشر…';
        var r = await S.postWall(n, m);
        if (!r.ok) {
          send.disabled = false;
          send.textContent = 'انشر التهنئة';
          UI.toast(wallErr(r.error));
          return;
        }
        UI.toast('تهنئتك اتنشرت ✓');
        UI.renderWall(box);
      });

      box.querySelectorAll('[data-wdel]').forEach(function (b) {
        b.addEventListener('click', async function () {
          if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'متأكد؟'; return; }
          b.disabled = true;
          var ok = await S.deleteWall(b.dataset.wdel);
          UI.toast(ok ? 'التهنئة اتحذفت' : 'مش قادر أحذفها دلوقتي');
          UI.renderWall(box);
        });
      });
    },

    /* ---------- استرجاع غرفة ---------- */
    openRecover: function () {
      var box = UI.openModal(
        '<h3>استرجاع غرفة</h3>' +
        '<p class="muted">لو مسحت بيانات المتصفح أو غيّرت موبايلك، اكتب كود الغرفة وكود الاسترجاع وهترجع غرفتك وهداياك زي ما هي.</p>' +
        '<label class="field"><span>كود الغرفة (لو الكود مش بيسترجع كل غرفك)</span><input id="recRoom" maxlength="24" dir="ltr" placeholder="AMR" value="' + esc(S.code || '') + '"></label>' +
        '<label class="field"><span>كود الاسترجاع</span><input id="recCode" maxlength="24" dir="ltr" placeholder="EID-XXXX-XXXX-XXXX-XXXX"></label>' +
        '<div class="row"><button class="btn btn-gold" id="recGo">استرجع</button>' +
        '<button class="btn btn-ghost" data-close>إلغاء</button></div>');
      box.querySelector('#recGo').addEventListener('click', async function () {
        var btn = box.querySelector('#recGo');
        var c = box.querySelector('#recRoom').value.trim();
        var r = box.querySelector('#recCode').value.trim();
        if (!r) { UI.toast('اكتب كود الاسترجاع'); return; }
        btn.disabled = true;
        btn.textContent = 'بيدوّر…';
        var res = await S.recover(c, r);
        if (!res.ok) {
          btn.disabled = false;
          btn.textContent = 'استرجع';
          UI.toast(recoverErr(res.error));
          return;
        }
        UI.closeModal();
        Room.render(S.data);
        UI.buildPills();
        UI.ownerMode();
        UI.refreshChrome();
        try { history.replaceState(null, '', location.pathname + location.search + '#c=' + res.code); } catch (e) {}
        if (window.EidStartLive) window.EidStartLive();
        UI.toast('رجعت غرفتك ✓ — هداياك كلها هنا');
      });
    },

    /* ---------- حذف الغرفة ---------- */
    confirmDelete: function (code) {
      if (!S.isOwner) { UI.toast('الغرفة دي مش غرفتك'); return; }
      var box = UI.openModal(
        '<h3>حذف الغرفة</h3>' +
        '<p class="muted">هتمسح غرفة <b>' + esc(code) + '</b> وكل هداياها وتهنئاتها وزوارها. اللي معاه اللينك مش هيلاقيها، ومفيش رجوع.</p>' +
        '<p class="muted small">غرفك التانية مش هتتأثر.</p>' +
        '<label class="field"><span>كلمة سر الحذف</span>' +
        '<input id="delPass" dir="ltr" maxlength="12" inputmode="numeric" autocomplete="off" placeholder="123456"></label>' +
        '<p class="muted small">لو نسيتها، هتلاقيها في شاشة «مشاركة اللينك».</p>' +
        '<div class="row"><button class="btn btn-gold danger" id="delYes">امسحها نهائي</button>' +
        '<button class="btn btn-ghost" data-close>إلغاء</button></div>');
      box.querySelector('#delYes').addEventListener('click', async function () {
        var b = box.querySelector('#delYes');
        var pass = box.querySelector('#delPass').value.trim();
        if (!pass) { UI.toast('اكتب كلمة سر الحذف'); return; }
        b.disabled = true;
        b.textContent = 'بيمسح…';
        var r = await S.deleteRoom(pass);
        if (!r.ok) {
          b.disabled = false;
          b.textContent = 'امسحها نهائي';
          UI.toast(r.error === 'wrong_pass' ? 'كلمة السر غلط'
            : r.error === 'not_owner' ? 'الغرفة دي مش غرفتك'
            : r.error === 'nofn' ? 'السيرفر مش لاقي دالة الحذف — نفّذ بلوك SQL الأول'
            : 'مش قادر أمسحها دلوقتي — جرّب تاني');
          return;
        }
        UI.closeModal();
        UI.ownerMode();
        Room.render(S.data);
        UI.buildPills();
        UI.refreshChrome();
        try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
        UI.toast('الغرفة اتمسحت — اتعملتلك غرفة جديدة فاضية');
      });
    },

    /* ---------- غرفي ---------- */
    openRooms: function () {
      var list = S.myRooms();
      var items = list.length ? '<ul class="wall">' + list.map(function (r) {
        return '<li><div class="w-main"><b>' + esc(r.code) + '</b>' +
          '<span class="w-meta">' + esc(r.title || 'غرفة العيد') + '</span></div>' +
          '<button class="btn btn-soft tiny" data-open-room="' + esc(r.code) + '">افتح</button></li>';
      }).join('') + '</ul>' : '<p class="empty">لسه مفيش غرف على السيرفر.</p>';
      var box = UI.openModal(
        '<h3>غرفي (' + list.length + ')</h3>' +
        '<p class="muted">كل غرفة ليها لينك وكود لوحدها. كود الاسترجاع واحد لكل غرفك.</p>' +
        items +
        '<div class="row"><button class="btn btn-ghost" data-close>تمام</button></div>');
      box.querySelectorAll('[data-open-room]').forEach(function (b) {
        b.addEventListener('click', function () {
          UI.closeModal();
          location.hash = 'c=' + b.dataset.openRoom;
        });
      });
    },

    /* ---------- وضع الزائر / المالك ---------- */
    liveStatus: function (st) {
      var p = $('livePill');
      if (!p) return;
      p.hidden = st !== 'live';
      p.classList.toggle('on', st === 'live');
    },

    guestMode: function () {
      document.body.classList.add('guest');
      var bar = $('guestBar');
      if (!bar) return;
      bar.hidden = false;
      $('guestRoomName').textContent = S.data.title || 'غرفة العيد';
      $('guestGiftBtn').onclick = UI.openGiftForm;
      $('guestWallBtn').onclick = UI.openWall;
      $('guestOwnBtn').onclick = function () { UI.newOwnRoom(); };
      UI.refreshChrome();
    },

    ownerMode: function () {
      document.body.classList.remove('guest');
      var bar = $('guestBar');
      if (bar) bar.hidden = true;
    },

    missingRoom: function () {
      var box = UI.openModal(
        '<h3>الغرفة مش موجودة</h3>' +
        '<p class="muted">الكود اللي في اللينك مش لغرفة موجودة على السيرفر — يا إما صاحبها مسحها، يا إما اللينك قديم أو ناقص.</p>' +
        '<div class="row"><button class="btn btn-gold" id="mkOwn">اعمل غرفتك</button>' +
        '<button class="btn btn-ghost" data-close>تمام</button></div>');
      box.querySelector('#mkOwn').addEventListener('click', function () { UI.newOwnRoom(); });
    },

    newOwnRoom: function () {
      var blank = S.data || {};
      if (Net && Net.rt) Net.rt.close();
      S.online = false; S.code = null; S.key = null; S.hash = null;
      S.serverGifts = [];
      S.stats = { visits: 0, gifts: 0, unopened: 0 };
      S.data = {
        v: 1, oid: 'n' + Math.random().toString(36).slice(2, 10), title: 'غرفة العيد', locked: false,
        char: blank.char, items: [], music: null, t: Date.now()
      };
      S.isOwner = true;
      try { localStorage.setItem('eidroom.mine', S.data.oid); } catch (e) {}
      S.save();
      UI.closeModal();
      UI.ownerMode();
      Room.render(S.data);
      UI.buildPills();
      UI.refreshChrome();
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      UI.toast('غرفة جديدة — ابدأ زيّن');
    },

    incomingGift: function (g) {
      var added = S.addPresent(g);
      UI.refreshChrome();
      var gk = GIFT_KINDS.filter(function (x) { return x.id === g.g; })[0];
      var box = UI.openModal(
        '<h3>وصلتك هدية</h3>' +
        '<p class="muted">من <b>' + esc(g.n || 'حد بيحبك') + '</b>' + (gk ? ' · ' + esc(gk.name) : '') + '</p>' +
        '<div class="sealed-card"><span class="big-lock">' + ICON.lockBig + '</span>' +
        '<p>الرسالة متقفلة لحد أول يوم رمضان</p>' +
        '<p class="count">' + ramadanText() + '</p></div>' +
        (added ? '' : '<p class="muted small">الهدية دي كانت محفوظة عندك بالفعل.</p>') +
        '<div class="row"><button class="btn btn-gold" id="seePresents">شوف هداياي</button>' +
        '<button class="btn btn-ghost" data-close>تمام</button></div>');
      box.querySelector('#seePresents').addEventListener('click', UI.openPresents);
    },

    /* ---------- رسالة على الحيطة/الشجرة ---------- */
    openLetter: function (it) {
      if (!S.isOwner) { UI.toast('دي غرفة حد تاني — اعمل غرفتك وعدّل براحتك'); return; }
      var box = UI.openModal(
        '<h3>رسالة صغيرة</h3>' +
        '<p class="muted">بتتكتب على الورقة اللي في الغرفة، وأي حد يفتح الغرفة يقراها.</p>' +
        '<label class="field"><textarea id="letterTxt" maxlength="160" rows="3" placeholder="كلمة حلوة…">' + esc(it.note || '') + '</textarea></label>' +
        '<div class="row"><button class="btn btn-gold" id="letterSave">احفظ</button>' +
        '<button class="btn btn-ghost" data-close>إلغاء</button></div>');
      box.querySelector('#letterSave').addEventListener('click', function () {
        it.note = box.querySelector('#letterTxt').value.trim();
        S.save();
        UI.saved();
        UI.closeModal();
        UI.toast('الرسالة اتحفظت ✓');
      });
    },

    /* ---------- الشخصية ---------- */
    openChar: function () {
      var c = S.data.char;
      var box = UI.openModal(
        '<h3>اختار وزيّن</h3>' +
        '<div class="char-preview" id="charPrev"></div>' +
        '<div class="quick-decor">' +
        '<button data-add="present">هدية</button>' +
        '<button data-add="dates-note">🌴 بلح ومعاه ورقة</button>' +
        '<button data-add="letter-wall">✉️ رسالة على الحيطة</button>' +
        '<button data-add="letter-tree">💌 رسالة على النخلة</button>' +
        '</div>' +
        '<p class="field-label">ولد ولا بنت</p>' +
        '<div class="seg" id="sexSeg"><button data-sex="girl">بنت</button><button data-sex="boy">ولد</button></div>' +
        '<p class="field-label">المنطقة</p>' +
        '<div class="regions" id="regionBox">' + REGIONS.map(function (r) {
          return '<button data-region="' + r.id + '">' + r.name + '</button>';
        }).join('') + '</div>' +
        '<p class="field-label">لون الجلباب</p>' +
        '<div class="swatches" id="swClothes">' + SWATCHES.map(function (s) {
          return '<button data-c="' + s + '" style="--c:' + s + '"></button>';
        }).join('') + '</div>' +
        '<p class="field-label">لون الطرزة</p>' +
        '<div class="swatches" id="swTrim">' + SWATCHES.map(function (s) {
          return '<button data-c="' + s + '" style="--c:' + s + '"></button>';
        }).join('') + '</div>' +
        '<p class="field-label">على الراس</p>' +
        '<div class="seg" id="headSeg"><button data-head="scarf">طرحة</button><button data-head="turban">عمامة</button><button data-head="none">بدون</button></div>' +
        '<div class="row"><button class="btn btn-gold" id="charAdd">حطها في الغرفة</button>' +
        '<button class="btn btn-ghost" data-close>تمام</button></div>');

      function paint() {
        box.querySelector('#charPrev').innerHTML = '<div class="prev-floor"></div>' +
          '<div class="prev-kid"><svg viewBox="0 0 120 190" width="100%" height="100%" ' +
          'xmlns="http://www.w3.org/2000/svg">' + global.EidArt.kid(c) + '</svg></div>';
        box.querySelectorAll('#sexSeg button').forEach(function (b) { b.classList.toggle('on', b.dataset.sex === c.sex); });
        box.querySelectorAll('#regionBox button').forEach(function (b) { b.classList.toggle('on', b.dataset.region === c.region); });
        box.querySelectorAll('#headSeg button').forEach(function (b) { b.classList.toggle('on', b.dataset.head === c.head); });
        box.querySelectorAll('#swClothes button').forEach(function (b) { b.classList.toggle('on', b.dataset.c === c.clothes); });
        box.querySelectorAll('#swTrim button').forEach(function (b) { b.classList.toggle('on', b.dataset.c === c.trim); });
      }
      box.querySelectorAll('#sexSeg button').forEach(function (b) {
        b.addEventListener('click', function () { c.sex = b.dataset.sex; paint(); });
      });
      box.querySelectorAll('#headSeg button').forEach(function (b) {
        b.addEventListener('click', function () { c.head = b.dataset.head; paint(); });
      });
      box.querySelectorAll('#regionBox button').forEach(function (b) {
        b.addEventListener('click', function () {
          var r = REGIONS.filter(function (x) { return x.id === b.dataset.region; })[0];
          c.region = r.id; c.clothes = r.clothes; c.trim = r.trim; paint();
        });
      });
      box.querySelectorAll('#swClothes button').forEach(function (b) {
        b.addEventListener('click', function () { c.clothes = b.dataset.c; paint(); });
      });
      box.querySelectorAll('#swTrim button').forEach(function (b) {
        b.addEventListener('click', function () { c.trim = b.dataset.c; paint(); });
      });
      box.querySelectorAll('[data-add]').forEach(function (b) {
        b.addEventListener('click', function () {
          UI.closeModal();
          UI.tapItem(b.dataset.add);
        });
      });
      box.querySelector('#charAdd').addEventListener('click', function () {
        UI.ensureOwnCopy();
        var kid = { id: 'k' + (itemSeq++) + Math.random().toString(36).slice(2, 5), k: 'kid', p: ['f', 0.4, 0.68], s: 1, f: 1, c: JSON.parse(JSON.stringify(c)) };
        S.data.items.push(kid);
        S.save();
        Room.render(S.data);
        UI.buildPills();
        UI.saved();
        UI.refreshChrome();
        Room.select(kid.id);
        UI.closeModal();
        UI.toast('الشخصية نزلت الغرفة');
      });
      paint();
    },

    /* ---------- الموسيقى ---------- */
    updateMusicChip: function () {
      var chip = $('musicChip');
      var m = S.data.music;
      /* ملف محلي على جهاز صاحب الغرفة = الزائر مش هيقدر يشغّله، فمنوريلوش زرار ميت */
      var playable = !!m && (m.kind !== 'local' || S.isOwner);
      chip.hidden = !playable;
      if (playable) $('musicLabel').textContent = m.name || 'موسيقى الغرفة';
    },

    openMusic: function () {
      var m = S.data.music;
      var box = UI.openModal(
        '<h3>موسيقى الغرفة</h3>' +
        '<p class="muted">اختار ملف صوت من جهازك — بنرفعه على السيرفر، وأي حد يفتح الغرفة يسمعه.</p>' +
        '<p class="muted small">' +
        (S.online ? 'حد أقصى 3 ميجا للملف (mp3 / m4a / ogg / wav). أكبر من كده: حط لينك مباشر لملف صوت.' : 'مفيش سيرفر دلوقتي، فالملف هيتخزن على جهازك بس.') +
        '</p>' +
        '<label class="file-pick"><input type="file" id="musFile" accept="audio/*,video/*"><span>اختار ملف</span></label>' +
        '<div class="url-or"><span>أو</span></div>' +
        '<label class="field"><span>لينك ملف صوت (mp3/ogg/wav)</span>' +
        '<input id="musUrl" dir="ltr" placeholder="https://…" value="' + esc(m && m.kind === 'url' ? m.url : '') + '"></label>' +
        '<div class="row"><button class="btn btn-ghost" id="musListen">▶ استمع</button>' +
        '<button class="btn btn-gold" id="musSave">احفظ في الغرفة</button>' +
        (m ? '<button class="btn btn-ghost danger" id="musDel">شيل الموسيقى</button>' : '') +
        '<button class="btn btn-ghost" data-close>إغلاق</button></div>' +
        '<p class="muted small" id="musState">' + (m ? 'الحالي: ' + esc(m.name || '') : 'مفيش موسيقى لسه') + '</p>');

      var picked = null;
      box.querySelector('#musFile').addEventListener('change', function (e) {
        picked = e.target.files && e.target.files[0];
        if (picked) box.querySelector('#musState').textContent = 'اختارت: ' + picked.name;
      });
      box.querySelector('#musListen').addEventListener('click', function () {
        var src = null;
        if (picked) src = URL.createObjectURL(picked);
        else if (box.querySelector('#musUrl').value.trim()) src = box.querySelector('#musUrl').value.trim();
        if (!src) { UI.toast('اختار ملف أو حط لينك'); return; }
        var a = new Audio(src);
        a.play().then(function () { UI.toast('بيشتغل ▶'); }).catch(function () { UI.toast('مش قادر يشغّل ده'); });
      });
      box.querySelector('#musSave').addEventListener('click', async function () {
        var url = box.querySelector('#musUrl').value.trim();
        var btn = box.querySelector('#musSave');

        if (picked) {
          var baseName = picked.name.replace(/\.[^.]+$/, '');
          if (S.online && S.isOwner) {
            if (picked.size > MUSIC_MAX) {
              UI.toast('الملف ' + (picked.size / 1048576).toFixed(1) + ' ميجا — الحد 3 ميجا. جرّب لينك مباشر.');
              return;
            }
            if (picked.type && picked.type.indexOf('audio/') !== 0) {
              UI.toast('اختار ملف صوت (mp3 / m4a / ogg / wav)');
              return;
            }
            btn.disabled = true;
            btn.textContent = 'بيرفع…';
            var up = await Net.uploadMusic(S.code, picked);
            btn.disabled = false;
            btn.textContent = 'احفظ في الغرفة';
            if (up.ok) {
              S.data.music = { kind: 'url', url: up.url, name: baseName, size: picked.size, t: Date.now() };
              UI.ensureOwnCopy();
              S.save();
              await S.push();
              UI.saved();
              UI.updateMusicChip();
              UI.closeModal();
              UI.toast('الموسيقى اترفعت — أي حد يفتح الغرفة هيسمعها ✓');
              return;
            }
            if (up.error === 'nobucket') {
              UI.toast('مساحة الموسيقى لسه مش متعملة — نفّذ بلوك Storage في Supabase');
            } else if (up.error === 'toobig') {
              UI.toast('السيرفر رفض الملف: أكبر من الحد المسموح');
            } else if (up.error === 'badtype') {
              UI.toast('نوع الملف مش مسموح — mp3 / m4a / ogg / wav');
            } else {
              UI.toast('مش قادر يرفع الملف دلوقتي — هيتخزن على جهازك بس');
            }
          }
          /* احتياطي: على الجهاز (الزائر مش هيسمعه) */
          var key = S.audioKey(picked);
          var okLocal = await S.putAudio(key, picked);
          if (!okLocal) { UI.toast('مش قادر يخزن الملف — جرّب لينك'); return; }
          S.data.music = { kind: 'local', key: key, name: baseName };
        } else if (url) {
          S.data.music = { kind: 'url', url: url, name: 'موسيقى من لينك' };
        } else { UI.toast('مفيش حاجة تتحفظ'); return; }
        UI.ensureOwnCopy();
        S.save();
        UI.saved();
        UI.updateMusicChip();
        UI.closeModal();
        UI.toast(S.online && S.data.music.kind === 'url' ? 'الموسيقى اتحفظت في الغرفة ✓' : 'الموسيقى اتحفظت على جهازك — الزوار مش هيسمعوها');
      });
      var del = box.querySelector('#musDel');
      if (del) del.addEventListener('click', function () {
        S.data.music = null;
        S.save();
        UI.saved();
        UI.updateMusicChip();
        UI.stopMusic();
        UI.closeModal();
      });
    },

    toggleMusic: async function () {
      if (UI.audio && !UI.audio.paused) { UI.audio.pause(); $('musicChip').classList.remove('playing'); return; }
      var m = S.data.music;
      if (!m) return;
      if (!UI.audio) {
        var src = m.kind === 'url' ? m.url : null;
        if (m.kind === 'local') {
          var blob = await S.getAudio(m.key);
          if (!blob) { UI.toast('ملف الموسيقى مش موجود على الجهاز ده'); return; }
          src = URL.createObjectURL(blob);
        }
        UI.audio = new Audio(src);
        UI.audio.loop = true;
      }
      UI.audio.play().then(function () {
        $('musicChip').classList.add('playing');
      }).catch(function () {
        UI.toast('المتصفح منع التشغيل — دوس تاني');
      });
    },
    stopMusic: function () {
      if (UI.audio) { UI.audio.pause(); UI.audio = null; }
      $('musicChip').classList.remove('playing');
    }
  };

  /* ---------- مساعدات ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function giftError(code) {
    switch (code) {
      case 'rate': return 'استنى شوية — بعتّ هدايا كتير في وقت قصير';
      case 'closed': return 'صاحب الغرفة قافل استقبال الهدايا دلوقتي';
      case 'full': return 'الغرفة وصلت للحد الأقصى من الهدايا';
      case 'noroom': return 'الغرفة مش موجودة — اتأكد من اللينك';
      case 'offline': case 'timeout': return 'مش قادر أوصل للسيرفر — اتأكد من النت وجرّب تاني';
      case 'long': return 'الاسم أو الرسالة طويلة أوي';
      case 'name': return 'اكتب اسمك الأول';
      case 'msg': return 'اكتب رسالة صغيرة';
      default: return 'مش عارف أبعت دلوقتي — جرّب تاني';
    }
  }
  function wallErr(code) {
    switch (code) {
      case 'rate': return 'استنى شوية — نشرت تهنئات كتير في وقت قصير';
      case 'full': case 'wall_full': return 'الحائط مليان — صاحب الغرفة لازم يمسح تهنئات';
      case 'name': return 'اكتب اسمك';
      case 'msg': return 'اكتب تهنئتك';
      case 'long': return 'الاسم أو التهنئة طويلة أوي';
      case 'offline': case 'timeout': return 'مش قادر أوصل للسيرفر — جرّب تاني';
      default: return 'مش عارف أنشر دلوقتي — جرّب تاني';
    }
  }
  function recoverErr(code) {
    switch (code) {
      case 'wrong': case 'wrong_recovery': return 'كود الاسترجاع مش مظبوط';
      case 'noroom': case 'no_room': return 'مفيش غرفة بالكود ده';
      case 'bad_code': return 'اكتب كود الغرفة';
      case 'offline': case 'timeout': return 'مش قادر أوصل للسيرفر — جرّب تاني';
      case 'nofn': return 'السيرفر مش لاقي الدوال — نفّذ بلوك SQL الجديد الأول';
      default: return 'مش قادر أسترجع دلوقتي — جرّب تاني';
    }
  }
  function passErr(code) {
    switch (code) {
      case 'not_owner': return 'لصاحب الغرفة بس';
      case 'nofn': return 'محتاجة بلوك SQL بتاع كلمة السر يتنفّذ الأول';
      case 'no_owner': return 'مش متاحة — الغرفة دي مش متأكد إنها بتاعتك على السيرفر';
      case 'offline': case 'timeout': case 'network': return 'مش قادر أوصل للسيرفر — جرّب تاني';
      default: return 'مش متاحة دلوقتي — جرّب تاني';
    }
  }
  function recMakeErr(code) {
    switch (code) {
      case 'not_owner': return 'الاسترجاع لصاحب الغرفة بس';
      case 'nofn': return 'السيرفر مش لاقي دالة كود الاسترجاع — نفّذ بلوك SQL الجديد الأول';
      case 'offline': case 'timeout': case 'network': return 'مش قادر أوصل للسيرفر — جرّب تاني';
      default: return 'مش قادر أعمل الكود دلوقتي — جرّب تاني';
    }
  }
  function shareErr(code) {
    switch (code) {
      case 'offline': case 'timeout': return 'مفيش اتصال بالسيرفر دلوقتي.';
      case 'forbidden': return 'السيرفر رفض العملية — الجداول والدوال لازم تتعمل الأول من Supabase.';
      case 'nofn': return 'السيرفر مش لاقي دوال الغرفة — يا إما ملف SQL لسه ما اتنفّذش، يا إما المشروع اللي في js/config.js مش هو اللي نفّذت فيه الـ SQL.';
      default: return 'حصلت مشكلة وأنا برفع الغرفة.';
    }
  }
  function ramadanText() {
    return 'الاتنين 8 فبراير 2027 · 12:00 بالليل';
  }
  function fmtDate(ts) {
    try {
      return new Date(ts).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
    } catch (e) { return ''; }
  }
  function copyText(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(txt).then(function () { return true; }).catch(function () { return legacyCopy(txt); });
    }
    return Promise.resolve(legacyCopy(txt));
  }
  function legacyCopy(txt) {
    try {
      var ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  UI.esc = esc;
  global.EidUI = UI;
})(window);
