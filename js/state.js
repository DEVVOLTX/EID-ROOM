/* ============================================================
   eid-room · state.js
   الحالة، الحفظ، لينك المشاركة، الهدايا (سيرفر أو محلي)، الموسيقى.
   ============================================================ */
(function (global) {
  'use strict';

  /* أول يوم رمضان 1448 — الاتنين 8 فبراير 2027 (توقيت القاهرة) */
  var RAMADAN = new Date('2027-02-08T00:00:00+02:00');
  var Net = global.EidNet;

  var KEYS = {
    mine: 'eidroom.mine',
    owner: 'eidroom.owner',
    room: function (oid) { return 'eidroom.room.' + oid; },
    presents: function (oid) { return 'eidroom.presents.' + oid; },
    visits: function (oid) { return 'eidroom.visits.' + oid; }
  };

  /* ---------- أدوات ترميز ---------- */
  function b64urlFromBytes(bytes) {
    var s = '', chunk = 0x8000, i;
    for (i = 0; i < bytes.length; i += chunk) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function bytesFromB64url(str) {
    var s = String(str).replace(/-/g, '+').replace(/_/g, '/');
    var pad = s + '====='.slice(0, (4 - s.length % 4) % 4);
    var bin = atob(pad), out = new Uint8Array(bin.length), i;
    for (i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function deflate(bytes) {
    var cs = new CompressionStream('deflate-raw');
    var stream = new Blob([bytes]).stream().pipeThrough(cs);
    var buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }
  async function inflate(bytes) {
    var ds = new DecompressionStream('deflate-raw');
    var stream = new Blob([bytes]).stream().pipeThrough(ds);
    var buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }

  async function pack(obj) {
    var bytes = new TextEncoder().encode(JSON.stringify(obj));
    if (global.CompressionStream) {
      try { return 'z' + b64urlFromBytes(await deflate(bytes)); } catch (e) { /* fallback */ }
    }
    return 'r' + b64urlFromBytes(bytes);
  }
  async function unpack(str) {
    var tag = str.charAt(0), body = str.slice(1), bytes = bytesFromB64url(body);
    if (tag === 'z') bytes = await inflate(bytes);
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  function uid(n) {
    var s = '', abc = 'abcdefghijkmnpqrstuvwxyz23456789', i;
    for (i = 0; i < (n || 10); i++) s += abc.charAt(Math.floor(Math.random() * abc.length));
    return s;
  }
  function hashStr(s) {
    var h = 5381, i;
    for (i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  /* ---------- تخزين آمن ---------- */
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function lsJson(k, dflt) {
    var raw = lsGet(k);
    if (!raw) return dflt;
    try { return JSON.parse(raw); } catch (e) { return dflt; }
  }

  /* ---------- IndexedDB لملف الموسيقى ---------- */
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (resolve) {
      try {
        var req = indexedDB.open('eidroom', 1);
        req.onupgradeneeded = function () {
          var d = req.result;
          if (!d.objectStoreNames.contains('audio')) d.createObjectStore('audio');
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
    return dbp;
  }
  async function putAudio(key, blob) {
    var d = await db();
    if (!d) return false;
    return new Promise(function (resolve) {
      try {
        var tx = d.transaction('audio', 'readwrite');
        tx.objectStore('audio').put(blob, key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      } catch (e) { resolve(false); }
    });
  }
  async function getAudio(key) {
    var d = await db();
    if (!d) return null;
    return new Promise(function (resolve) {
      try {
        var tx = d.transaction('audio', 'readonly');
        var rq = tx.objectStore('audio').get(key);
        rq.onsuccess = function () { resolve(rq.result || null); };
        rq.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
  }

  /* ---------- الحالة ---------- */
  function blankRoom() {
    return {
      v: 1,
      oid: uid(10),
      title: 'غرفة العيد',
      locked: false,
      char: { sex: 'girl', region: 'delta', clothes: '#1f5d4c', trim: '#d8a63c', head: 'scarf', skin: '#e6b98f' },
      items: [],
      music: null,
      t: Date.now()
    };
  }

  var S = {
    RAMADAN: RAMADAN,
    data: null,
    isOwner: true,
    dirty: false,
    listeners: [],

    /* --- وضع السيرفر --- */
    online: false,        /* الغرفة موجودة على Supabase */
    missing: false,       /* اللينك فيه كود لغرفة مش موجودة */
    netFail: false,       /* السيرفر مردّش */
    code: null,
    key: null,
    hash: null,
    giftsOpen: true,
    stats: { visits: 0, gifts: 0, unopened: 0 },
    serverGifts: [],
    wall: [],
    rec: null,            /* كود الاسترجاع (نص صريح، على الجهاز بس) */
    pushTimer: null,

    on: function (fn) { S.listeners.push(fn); },
    emit: function (what, arg) { S.listeners.forEach(function (f) { try { f(what, arg); } catch (e) { console.error(e); } }); },

    ownerRecord: function () { return lsJson(KEYS.owner, null); },
    setOwnerRecord: function (rec) { lsSet(KEYS.owner, JSON.stringify(rec)); },

    /* --- التحميل الأول --- */
    init: async function () {
      var hash = location.hash.replace(/^#/, '');
      var parts = hash ? hash.split('&') : [];
      var roomPayload = null, giftPayload = null, codePayload = null, i, kv;
      for (i = 0; i < parts.length; i++) {
        kv = parts[i].split('=');
        if (kv[0] === 'r') roomPayload = kv.slice(1).join('=');
        if (kv[0] === 'g') giftPayload = kv.slice(1).join('=');
        if (kv[0] === 'c') codePayload = decodeURIComponent(kv.slice(1).join('='));
      }

      var mineOid = lsGet(KEYS.mine);
      var owner = S.ownerRecord();
      var incomingGift = null;

      S.online = false;
      S.missing = false;
      S.netFail = false;
      S.code = null; S.key = null; S.hash = null;
      S.serverGifts = [];
      S.stats = { visits: 0, gifts: 0, unopened: 0 };
      if (Net && Net.rt) Net.rt.close();

      /* 1) غرفة على السيرفر بالكود */
      if (codePayload && Net && Net.has) {
        var code = String(codePayload).toUpperCase();
        var res = await Net.fetchRoom(code);
        if (res.ok && res.room) {
          S.online = true;
          S.code = code;
          S.data = res.room.state;
          S.giftsOpen = res.room.giftsOpen;
          S.isOwner = !!(owner && owner.code === code);
          if (S.isOwner) {
            S.key = owner.key;
            S.hash = owner.hash;
            S.rec = owner.rec || null;
            /* لو النسخة المحلية أحدث من السيرفر، ارفعها */
            var local = lsJson(KEYS.room(S.data.oid), null);
            if (local && (local.t || 0) > res.room.updatedMs) {
              S.data = local;
              S.push();
            } else {
              S.data.t = res.room.updatedMs || Date.now();
              lsSet(KEYS.room(S.data.oid), JSON.stringify(S.data));
            }
          } else {
            S.data.t = res.room.updatedMs || Date.now();
          }
        } else if (res.ok && !res.room) {
          S.missing = true;
        } else {
          S.netFail = true;
          if (res.error === 'noroom' || res.error === 'nofn') S.missing = true;
        }
      }

      /* 2) لينك غرفة قديم (الحالة كلها في اللينك) */
      if (!S.data && roomPayload) {
        try {
          var decoded = await unpack(decodeURIComponent(roomPayload));
          S.data = decoded;
          S.isOwner = (mineOid === decoded.oid);
        } catch (e) {
          S.data = null;
        }
      }

      /* 3) هدية قديمة في اللينك */
      if (giftPayload) {
        try {
          var raw = JSON.parse(new TextDecoder().decode(bytesFromB64url(decodeURIComponent(giftPayload))));
          incomingGift = raw;
        } catch (e) { incomingGift = null; }
      }

      /* 4) غرفتي المحفوظة على الجهاز */
      if (!S.data) {
        /* صاحب غرفة على السيرفر فتح اللينك العادي (من غير كود) → نرجّعه لغرفته */
        if (owner && owner.code && owner.oid && owner.oid === mineOid && Net && Net.has) {
          var r3 = await Net.fetchRoom(owner.code);
          if (r3.ok && r3.room) {
            S.online = true;
            S.code = owner.code;
            S.key = owner.key;
            S.hash = owner.hash;
            S.rec = owner.rec || null;
            S.data = r3.room.state;
            S.giftsOpen = r3.room.giftsOpen;
            S.isOwner = true;
            S.data.t = r3.room.updatedMs || Date.now();
            lsSet(KEYS.room(S.data.oid), JSON.stringify(S.data));
          }
        }
        if (!S.data && mineOid) {
          var saved = lsJson(KEYS.room(mineOid), null);
          if (saved) { S.data = saved; S.isOwner = true; }
        }
        if (!S.data) {
          S.data = blankRoom();
          S.isOwner = true;
          lsSet(KEYS.mine, S.data.oid);
        }
      }

      if (S.isOwner) lsSet(KEYS.mine, S.data.oid);

      /* زيارات: محلي + سيرفر */
      S.bumpVisits();
      if (S.online && !S.isOwner) {
        /* الزائر بيسجّل زيارته وخلاص — مفيش عدادات راجعة له */
        Net.visit(S.code).then(function () { S.emit('stats'); });
      }
      if (S.online && S.isOwner) S.refreshStats();

      return { gift: incomingGift };
    },

    /* --- الزيارات المحلية (وضع من غير سيرفر) --- */
    bumpVisits: function () {
      var k = KEYS.visits(S.data.oid);
      var key = 'eidroom.session.' + S.data.oid;
      var n = parseInt(lsGet(k) || '0', 10) || 0;
      var seen = false;
      try { seen = sessionStorage.getItem(key) === '1'; } catch (e) { seen = false; }
      if (!seen) {
        n += 1;
        lsSet(k, String(n));
        try { sessionStorage.setItem(key, '1'); } catch (e) { /* ignore */ }
      }
      S._visits = n;
    },
    visits: function () {
      if (S.online) return S.stats.visits || 0;
      var n = parseInt(lsGet(KEYS.visits(S.data.oid)) || '0', 10) || 0;
      return n || S._visits || 0;
    },

    /* --- تعديل --- */
    adoptCopy: function () {
      var copy = JSON.parse(JSON.stringify(S.data));
      copy.oid = uid(10);
      copy.t = Date.now();
      if (Net && Net.rt) Net.rt.close();
      S.online = false; S.code = null; S.key = null; S.hash = null;
      S.serverGifts = [];
      S.stats = { visits: 0, gifts: 0, unopened: 0 };
      S.data = copy;
      S.isOwner = true;
      lsSet(KEYS.mine, copy.oid);
      S.save();
    },

    save: function () {
      if (!S.isOwner) return false;
      S.data.t = Date.now();
      var ok = lsSet(KEYS.room(S.data.oid), JSON.stringify(S.data));
      if (ok) lsSet(KEYS.mine, S.data.oid);
      if (S.online && S.code && S.hash) S.pushSoon();
      return ok;
    },

    /* --- الرفع للسيرفر (مجمّع، مش مع كل حركة) --- */
    pushSoon: function () {
      if (S.pushTimer) clearTimeout(S.pushTimer);
      S.pushTimer = setTimeout(function () { S.pushTimer = null; S.push(); }, 1200);
    },

    push: function () {
      if (!S.online || !S.code || !S.hash) return Promise.resolve({ ok: false, error: 'offline' });
      return Net.saveRoom(S.code, S.hash, S.data, !!S.data.locked, S.giftsOpen).then(function (r) {
        if (r.ok) {
          S.lastSave = Date.now();
          if (Net.rt) Net.rt.send('room', { t: S.data.t });
          S.emit('saved', r);
        } else {
          S.emit('savefail', r.error);
        }
        return r;
      });
    },

    /* --- إنشاء الغرفة على السيرفر --- */
    createOnline: async function () {
      if (!Net || !Net.has) return { ok: false, error: 'offline' };
      var i;
      for (i = 0; i < 4; i++) {
        var code = Net.newCode();
        var key = Net.newKey();
        var h = Net.hashKey(key);
        var r = await Net.create(code, h, S.data);
        if (r.ok && r.data === true) {
          S.online = true;
          S.missing = false;
          S.code = code;
          S.key = key;
          S.hash = h;
          var rec = Net.newRecovery();
          var recHash = Net.recoveryHash(rec);
          var recOk = await Net.setRecovery(code, h, recHash);
          S.rec = recOk.ok ? rec : null;
          S.setOwnerRecord({ code: code, key: key, hash: h, oid: S.data.oid, rec: S.rec });
          lsSet(KEYS.mine, S.data.oid);
          lsSet(KEYS.room(S.data.oid), JSON.stringify(S.data));
          return { ok: true, code: code, rec: S.rec };
        }
        if (r.ok && r.data === false) continue; /* الكود محجوز، جرّب غيره */
        return { ok: false, error: r.error };
      }
      return { ok: false, error: 'collision' };
    },

    /* --- إعادة تحميل الغرفة من السيرفر (زائر) --- */
    reloadRoom: async function () {
      if (!S.online || !S.code) return false;
      var r = await Net.fetchRoom(S.code);
      if (!r.ok || !r.room) return false;
      if ((r.room.updatedMs || 0) <= (S.data.t || 0) && S.isOwner) return false;
      S.data = r.room.state;
      S.giftsOpen = r.room.giftsOpen;
      S.data.t = r.room.updatedMs || Date.now();
      S.emit('room', r.room);
      return true;
    },

    /* --- لينك المشاركة --- */
    roomURL: async function () {
      var base = location.href.split('#')[0];
      if (S.online && S.code) return base + '#c=' + S.code;
      var payload = await pack(S.data);
      return base + '#r=' + encodeURIComponent(payload);
    },

    giftURL: async function (gift) {
      var base = await S.roomURL();
      var payload = b64urlFromBytes(new TextEncoder().encode(JSON.stringify(gift)));
      return base + '&g=' + encodeURIComponent(payload);
    },

    /* --- الهدايا --- */
    giftList: function () { return S.online ? S.serverGifts : S.presents(); },

    loadGifts: async function () {
      if (!S.online || !S.isOwner) return S.serverGifts;
      var r = await Net.readGifts(S.code, S.hash);
      if (r.ok && Array.isArray(r.data)) {
        S.serverGifts = r.data.map(function (g) {
          return { id: g.id, n: g.name, m: g.msg, g: g.kind, t: g.t ? new Date(g.t).getTime() : Date.now(), opened: !!g.opened };
        });
        S.stats.gifts = S.serverGifts.length;
        S.stats.unopened = S.serverGifts.filter(function (x) { return !x.opened; }).length;
        S.emit('gifts');
      }
      return S.serverGifts;
    },

    refreshStats: async function () {
      if (!S.online || !S.isOwner) return null;
      var r = await Net.stats(S.code, S.hash);
      if (r.ok && r.data) {
        S.stats = {
          visits: r.data.visits || 0,
          gifts: r.data.gifts || 0,
          unopened: r.data.unopened || 0
        };
        if (typeof r.data.gifts_open === 'boolean') S.giftsOpen = r.data.gifts_open;
        S.emit('stats');
      }
      return S.stats;
    },

    sendGift: async function (gift) {
      if (S.online) {
        var r = await Net.sendGift(S.code, gift);
        if (r.ok) {
          /* إشارة فاضية: مفيش اسم ولا رسالة ولا حتى رقم الهدية — صاحب الغرفة هو اللي بيسحب المحتوى بمفتاحه */
          if (Net.rt) Net.rt.send('gift', { t: Date.now() });
          return { ok: true, id: r.data && r.data.id };
        }
        return { ok: false, error: r.error };
      }
      var added = S.addPresent(gift);
      return { ok: added, error: added ? null : 'duplicate', local: true };
    },

    /* --- الهدايا المحلية (وضع من غير سيرفر) --- */
    presents: function () {
      return lsJson(KEYS.presents(S.data.oid), []);
    },
    addPresent: function (g) {
      var list = S.presents();
      var id = g.id || hashStr((g.n || '') + '|' + (g.m || '') + '|' + (g.g || '') + '|' + (g.t || ''));
      var exists = list.some(function (x) { return x.id === id; });
      if (exists) return false;
      list.push({ id: id, n: g.n || 'صاحب', m: g.m || '', g: g.g || 'present', t: g.t || Date.now(), opened: false });
      lsSet(KEYS.presents(S.data.oid), JSON.stringify(list));
      return true;
    },

    markOpened: async function (id) {
      if (S.online && S.isOwner) {
        await Net.openGift(S.code, S.hash, id);
        S.serverGifts.forEach(function (x) { if (String(x.id) === String(id)) x.opened = true; });
        S.stats.unopened = S.serverGifts.filter(function (x) { return !x.opened; }).length;
        return true;
      }
      var list = S.presents();
      list.forEach(function (x) { if (String(x.id) === String(id)) x.opened = true; });
      lsSet(KEYS.presents(S.data.oid), JSON.stringify(list));
      return true;
    },

    deleteGift: async function (id) {
      if (S.online && S.isOwner) {
        var r = await Net.deleteGift(S.code, S.hash, id);
        if (r.ok) {
          S.serverGifts = S.serverGifts.filter(function (x) { return String(x.id) !== String(id); });
          S.stats.gifts = S.serverGifts.length;
          S.stats.unopened = S.serverGifts.filter(function (x) { return !x.opened; }).length;
          S.emit('gifts');
          return true;
        }
        return false;
      }
      var list = S.presents().filter(function (x) { return String(x.id) !== String(id); });
      lsSet(KEYS.presents(S.data.oid), JSON.stringify(list));
      return true;
    },

    setGiftsOpen: async function (open) {
      S.giftsOpen = !!open;
      if (S.online && S.isOwner) return S.push();
      return { ok: true };
    },

    sealed: function () { return Date.now() < RAMADAN.getTime(); },
    countdown: function () {
      var ms = RAMADAN.getTime() - Date.now();
      if (ms <= 0) return null;
      var s = Math.floor(ms / 1000);
      return {
        d: Math.floor(s / 86400),
        h: Math.floor(s % 86400 / 3600),
        m: Math.floor(s % 3600 / 60),
        s: s % 60,
        ms: ms
      };
    },

    /* --- كود الاسترجاع --- */
    makeRecovery: async function () {
      if (!S.online || !S.code || !S.hash) return { ok: false, error: 'offline' };
      var rec = Net.newRecovery();
      var r = await Net.setRecovery(S.code, S.hash, Net.recoveryHash(rec));
      if (!r.ok || r.data !== true) return { ok: false, error: r.error || 'error' };
      S.rec = rec;
      var owner = S.ownerRecord() || {};
      owner.code = S.code; owner.key = S.key; owner.hash = S.hash; owner.oid = S.data.oid; owner.rec = rec;
      S.setOwnerRecord(owner);
      return { ok: true, rec: rec };
    },

    /* استرجاع غرفة على جهاز جديد: مفتاح جديد يحل محل القديم بعد التحقق من كود الاسترجاع */
    recover: async function (roomCode, recCode) {
      if (!Net || !Net.has) return { ok: false, error: 'offline' };
      var code = String(roomCode || '').toUpperCase().trim();
      if (!code) return { ok: false, error: 'bad_code' };
      var recHash = Net.recoveryHash(recCode);
      var key = Net.newKey();
      var h = Net.hashKey(key);
      var r = await Net.recoverRoom(code, recHash, h);
      if (!r.ok || r.data !== true) return { ok: false, error: r.error || 'wrong_recovery' };

      var room = await Net.fetchRoom(code);
      if (!room.ok || !room.room) return { ok: false, error: 'noroom' };

      S.online = true;
      S.code = code;
      S.key = key;
      S.hash = h;
      S.rec = String(recCode || '').toUpperCase().trim();
      S.data = room.room.state;
      S.data.t = room.room.updatedMs || Date.now();
      S.giftsOpen = room.room.giftsOpen;
      S.isOwner = true;
      S.setOwnerRecord({ code: code, key: key, hash: h, oid: S.data.oid, rec: S.rec });
      lsSet(KEYS.mine, S.data.oid);
      lsSet(KEYS.room(S.data.oid), JSON.stringify(S.data));
      S.emit('room', room.room);
      return { ok: true, code: code };
    },

    /* --- حائط التهنئة --- */
    loadWall: async function () {
      if (!S.online) return { ok: false, error: 'offline', list: [] };
      var r = await Net.readWall(S.code);
      if (r.ok && Array.isArray(r.data)) {
        S.wall = r.data.map(function (w) {
          return { id: w.id, n: w.name, m: w.msg, t: w.t ? new Date(w.t).getTime() : Date.now() };
        });
        return { ok: true, list: S.wall };
      }
      return { ok: false, error: r.error, list: S.wall };
    },

    postWall: async function (name, msg) {
      if (!S.online) return { ok: false, error: 'offline' };
      var r = await Net.postWall(S.code, name, msg);
      if (!r.ok) return { ok: false, error: r.error };
      if (Net.rt) Net.rt.send('wall', { t: Date.now() });
      await S.loadWall();
      return { ok: true };
    },

    deleteWall: async function (id) {
      if (!S.online || !S.isOwner) return false;
      var r = await Net.deleteWall(S.code, S.hash, id);
      if (r.ok) {
        S.wall = S.wall.filter(function (w) { return String(w.id) !== String(id); });
        S.emit('wall');
        return true;
      }
      return false;
    },

    /* --- الموسيقى --- */
    putAudio: putAudio,
    getAudio: getAudio,
    audioKey: function (file) { return 'a' + hashStr(file.name + '|' + file.size + '|' + (file.lastModified || 0)); }
  };

  global.EidState = S;
})(window);
