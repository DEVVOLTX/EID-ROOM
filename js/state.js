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
    identity: 'eidroom.identity',
    rooms: 'eidroom.rooms',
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

    /* هوية واحدة (كود استرجاع واحد + مفتاح واحد) لكل غرف صاحبها */
    identity: function () { return lsJson(KEYS.identity, null); },
    setIdentity: function (rec) { lsSet(KEYS.identity, JSON.stringify(rec)); },

    myRooms: function () { return lsJson(KEYS.rooms, []); },
    rememberRoom: function (code, title, pass, key, hash) {
      var list = S.myRooms();
      var prev = list.filter(function (r) { return r.code === code; })[0] || {};
      list = list.filter(function (r) { return r.code !== code; });
      list.unshift({
        code: code,
        title: title || prev.title || 'غرفة العيد',
        pass: pass || prev.pass || null,
        key: key || prev.key || null,
        hash: hash || prev.hash || null,
        t: Date.now()
      });
      lsSet(KEYS.rooms, JSON.stringify(list.slice(0, 30)));
    },

    roomRecord: function (code) {
      return S.myRooms().filter(function (x) { return x.code === code; })[0] || null;
    },

    roomPass: function (code) {
      var r = S.myRooms().filter(function (x) { return x.code === code; })[0];
      return r ? r.pass : null;
    },
    forgetRoom: function (code) {
      lsSet(KEYS.rooms, JSON.stringify(S.myRooms().filter(function (r) { return r.code !== code; })));
    },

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
          var owned = S.roomRecord(code);
          S.isOwner = !!(owned || (owner && owner.code === code));
          if (S.isOwner) {
            S.key = (owned && owned.key) ? owned.key : owner.key;
            S.hash = (owned && owned.hash) ? owned.hash : owner.hash;
            S.rec = (owner && owner.rec) || (S.identity() && S.identity().rec) || null;
            S.rememberRoom(code, S.data.title || 'غرفة العيد', (owned && owned.pass) || null, S.key, S.hash);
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
    createOnline: async function (wanted) {
      if (!Net || !Net.has) return { ok: false, error: 'offline' };
      if (wanted && !Net.codeOk(wanted)) return { ok: false, error: 'bad_code' };

      var ident = S.identity();
      var rec = (ident && ident.rec) ? ident.rec : Net.newRecovery();
      var recHash = Net.recoveryHash(rec);
      var key = (ident && ident.key) ? ident.key : Net.newKey();
      var h = Net.hashKey(key);
      var i, code;

      for (i = 0; i < 4; i++) {
        code = wanted ? String(wanted).trim().toUpperCase() : Net.newCode();
        var r = await Net.create(code, h, S.data);
        if (r.ok && r.data === true) {
          S.online = true;
          S.missing = false;
          S.code = code;
          S.key = key;
          S.hash = h;
          S.rec = rec;
          S.setIdentity({ rec: rec, key: key, hash: h });
          S.setOwnerRecord({ code: code, key: key, hash: h, oid: S.data.oid, rec: rec });
          await Net.claimRoom(code, h, recHash);
          var pass = Net.newPass();
          var pr = await Net.setDeletePass(code, h, Net.passHash(pass));
          /* لو السيرفر مااخدش الباسورد، منخزّنهوش محليًا عشان يتحاول تاني من شاشة المشاركة */
          S.rememberRoom(code, S.data.title || 'غرفة العيد', (pr.ok && pr.data === true) ? pass : '', h, h);
          lsSet(KEYS.mine, S.data.oid);
          lsSet(KEYS.room(S.data.oid), JSON.stringify(S.data));
          return { ok: true, code: code, rec: rec };
        }
        if (r.ok && r.data === false) {
          if (wanted) return { ok: false, error: 'taken' };   /* الكود اللي اختاره محجوز */
          continue;                                            /* كود عشوائي اتكرر، جرّب غيره */
        }
        return { ok: false, error: r.error };
      }
      return { ok: false, error: 'collision' };
    },

    /* ---------- حذف الغرفة (اللي فاتحة بس) ---------- */
    deleteRoom: async function (pass) {
      if (!S.isOwner) return { ok: false, error: 'not_owner' };
      if (!S.online || !S.code || !S.hash) return { ok: false, error: 'offline' };
      var code = S.code;
      if (!pass) return { ok: false, error: 'pass_required' };
      var r = await Net.deleteRoom(code, S.hash, Net.passHash(pass));
      if (!r.ok) return { ok: false, error: r.error || 'error' };
      if (r.data !== true) return { ok: false, error: 'wrong_pass' };

      if (Net.rt) Net.rt.close();
      S.forgetRoom(code);
      var ident = S.identity();
      if (ident) S.setIdentity(ident);
      var owner = S.ownerRecord();
      if (owner && owner.code === code) { try { localStorage.removeItem(KEYS.owner); } catch (e) {} }

      S.online = false;
      S.missing = false;
      S.code = null; S.key = null; S.hash = null;
      S.serverGifts = [];
      S.wall = [];
      S.stats = { visits: 0, gifts: 0, unopened: 0 };
      S.data = blankRoom();
      S.isOwner = true;
      lsSet(KEYS.mine, S.data.oid);
      S.save();
      S.emit('deleted', code);
      return { ok: true, code: code };
    },

    /* --- إعادة تحميل الغرفة من السيرفر (زائر) --- */
    reloadRoom: async function () {
      if (!S.online || !S.code) return false;
      var r = await Net.fetchRoom(S.code);
      if (r.ok && !r.room) { S.emit('gone', S.code); return false; }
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

    /* كلمة سر الحذف: بتتعمل مرة وتظهر لصاحب الغرفة في شاشة المشاركة */
    ensureDeletePass: async function () {
      if (!S.isOwner) return { ok: false, error: 'not_owner' };
      if (!S.online || !S.code || !S.hash) return { ok: false, error: 'offline' };
      var have = S.roomPass(S.code);
      if (have) return { ok: true, pass: have };
      var pass = Net.newPass();
      var r = await Net.setDeletePass(S.code, S.hash, Net.passHash(pass));
      if (!r.ok) return { ok: false, error: r.error || 'error' };
      if (r.data !== true) return { ok: false, error: 'no_owner' };
      S.rememberRoom(S.code, S.data.title || 'غرفة العيد', pass, S.key, S.hash);
      S.emit('pass', pass);
      return { ok: true, pass: pass };
    },

    /* --- كود الاسترجاع --- */
    makeRecovery: async function () {
      if (!S.isOwner) return { ok: false, error: 'not_owner' };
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
      var recHash = Net.recoveryHash(recCode);
      var key = Net.newKey();
      var h = Net.hashKey(key);

      /* الأول: الهوية كلها (كود واحد لكل الغرف) */
      var all = await Net.recoverOwner(recHash, h);
      if (all.ok && all.data && Array.isArray(all.data.rooms) && all.data.rooms.length) {
        S.setIdentity({ rec: String(recCode || '').toUpperCase().trim(), key: key, hash: h });
        all.data.rooms.forEach(function (c) { S.rememberRoom(c, ''); });
        code = String(all.data.rooms[0]).toUpperCase();
      } else {
        if (!code) return { ok: false, error: 'bad_code' };
        var one = await Net.recoverRoom(code, recHash, h);
        if (!one.ok || one.data !== true) return { ok: false, error: one.error || 'wrong_recovery' };
        S.setIdentity({ rec: String(recCode || '').toUpperCase().trim(), key: key, hash: h });
      }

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
      S.rememberRoom(code, S.data.title || 'غرفة العيد', S.roomPass(code), h, h);
      lsSet(KEYS.mine, S.data.oid);
      lsSet(KEYS.room(S.data.oid), JSON.stringify(S.data));
      S.emit('room', room.room);
      return { ok: true, code: code, rooms: S.myRooms().map(function (r) { return r.code; }) };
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
