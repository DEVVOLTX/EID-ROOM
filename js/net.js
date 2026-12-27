/* ============================================================
   eid-room · net.js
   طبقة السيرفر (Supabase): الغرفة، الزيارات، الهدايا، والبث اللحظي.
   من غير أي مكتبة خارجية — fetch للـ REST، و WebSocket خام للـ Realtime.
   ============================================================ */
(function (global) {
  'use strict';

  var CFG = global.EID_CONFIG || {};
  var HAS = !!(CFG.url && CFG.key && global.fetch);
  var BASE = String(CFG.url || '').replace(/\/+$/, '');
  var TIMEOUT = CFG.timeoutMs || 7000;
  var CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  var KEY_ABC = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';

  function rand(n, abc) {
    var out = '', i, buf;
    try {
      buf = new Uint32Array(n);
      global.crypto.getRandomValues(buf);
      for (i = 0; i < n; i++) out += abc.charAt(buf[i] % abc.length);
      return out;
    } catch (e) {
      for (i = 0; i < n; i++) out += abc.charAt(Math.floor(Math.random() * abc.length));
      return out;
    }
  }

  function hex32(n) { return ('00000000' + (n >>> 0).toString(16)).slice(-8); }

  /* بصمة المفتاح: رقمين 32-bit مخلوطين → 32 حرف hex.
     المفتاح نفسه عشوائي 160-bit، فالبصمة دي كافية للمقارنة ومش بتسرّب حاجة. */
  function hashKey(key) {
    var h1 = 0x811c9dc5, h2 = 0x9e3779b9, i, c;
    for (i = 0; i < key.length; i++) {
      c = key.charCodeAt(i);
      h1 = (h1 ^ c) >>> 0;
      h1 = (h1 * 16777619) >>> 0;
      h2 = (h2 + c * (i + 11)) >>> 0;
      h2 = ((h2 << 7) | (h2 >>> 25)) >>> 0;
      h2 = (h2 ^ (c << (i % 19))) >>> 0;
    }
    return hex32(h1) + hex32(h2) + hex32(h1 ^ h2) + hex32((h1 + h2 * 2654435761) >>> 0);
  }

  /* ---------- HTTP ---------- */
  function api(path, opts) {
    opts = opts || {};
    if (!HAS) return Promise.resolve({ ok: false, status: 0, data: null, error: 'offline' });
    var ctrl = null, timer = null;
    try { ctrl = new AbortController(); } catch (e) { ctrl = null; }
    var headers = {
      apikey: CFG.key,
      Authorization: 'Bearer ' + CFG.key,
      'Content-Type': 'application/json'
    };
    var init = { method: opts.method || 'GET', headers: headers, cache: 'no-store' };
    if (opts.body !== undefined) init.body = JSON.stringify(opts.body);
    if (ctrl) {
      init.signal = ctrl.signal;
      timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, TIMEOUT);
    }
    return fetch(BASE + path, init).then(function (r) {
      if (timer) clearTimeout(timer);
      return r.text().then(function (txt) {
        var data = null;
        if (txt) { try { data = JSON.parse(txt); } catch (e) { data = null; } }
        return { ok: r.ok, status: r.status, data: data };
      });
    }).catch(function (e) {
      if (timer) clearTimeout(timer);
      return { ok: false, status: 0, data: null, error: (e && e.name === 'AbortError') ? 'timeout' : 'network' };
    });
  }

  function errCode(res) {
    var m = '';
    if (res.data) m = String(res.data.message || res.data.error_description || res.data.msg || '');
    if (!res.status) return res.error === 'timeout' ? 'timeout' : 'offline';
    if (/rate_limited/.test(m)) return 'rate';
    if (/gifts_closed/.test(m)) return 'closed';
    if (/room_full/.test(m)) return 'full';
    if (/no_room/.test(m)) return 'noroom';
    if (/forbidden/.test(m)) return 'forbidden';
    if (/wrong_recovery/.test(m)) return 'wrong';
    if (/name_required/.test(m)) return 'name';
    if (/msg_required/.test(m)) return 'msg';
    if (/too_long/.test(m)) return 'long';
    if (/bad_code|bad_hash|bad_state/.test(m)) return 'bad';
    if (res.status === 401 || res.status === 403) return 'forbidden';
    if (res.status === 404) return 'nofn';
    return 'error';
  }

  function rpc(fn, args) {
    return api('/rest/v1/rpc/' + fn, { method: 'POST', body: args || {} }).then(function (res) {
      if (!res.ok) return { ok: false, error: errCode(res), status: res.status };
      return { ok: true, data: res.data };
    });
  }

  /* ---------- Realtime (Phoenix broadcast) ---------- */
  var RT = {
    ws: null, code: null, ref: 0, hb: null, joined: false, manual: false,
    handlers: {}, tries: 0, timer: null, topic: null,

    connect: function (code, handlers) {
      if (!HAS || !global.WebSocket || !code) return;
      RT.handlers = handlers || {};
      RT.code = String(code).toUpperCase();
      RT.topic = 'realtime:eid:' + RT.code;
      RT.manual = false;
      RT.open();
    },

    open: function () {
      var url = BASE.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' +
        encodeURIComponent(CFG.key) + '&vsn=1.0.0';
      try { RT.ws = new WebSocket(url); } catch (e) { RT.status('down'); return; }
      RT.ws.onopen = function () {
        RT.tries = 0;
        var ref = String(++RT.ref);
        RT.ws.send(JSON.stringify({
          topic: RT.topic, event: 'phx_join',
          payload: {
            config: {
              broadcast: { ack: false, self: false },
              presence: { key: '' },
              postgres_changes: [],
              private: false
            }
          },
          ref: ref, join_ref: ref
        }));
        if (RT.hb) clearInterval(RT.hb);
        RT.hb = setInterval(function () {
          if (RT.ws && RT.ws.readyState === 1) {
            RT.ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++RT.ref) }));
          }
        }, 25000);
      };
      RT.ws.onmessage = function (ev) {
        var m;
        try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.event === 'phx_reply') {
          var st = m.payload && m.payload.status;
          RT.joined = (st === 'ok');
          RT.status(RT.joined ? 'live' : 'down');
          return;
        }
        if (m.event === 'broadcast' && m.payload && m.payload.type === 'broadcast') {
          var name = m.payload.event, pl = m.payload.payload || {};
          if (name === 'gift' && RT.handlers.onGift) RT.handlers.onGift(pl);
          else if (name === 'visit' && RT.handlers.onVisit) RT.handlers.onVisit(pl);
          else if (name === 'room' && RT.handlers.onRoom) RT.handlers.onRoom(pl);
        }
      };
      RT.ws.onclose = function () {
        RT.joined = false;
        RT.status('down');
        if (!RT.manual) RT.retry();
      };
      RT.ws.onerror = function () { /* onclose بييجي بعده */ };
    },

    status: function (s) {
      RT.state = s;
      if (RT.handlers.onStatus) { try { RT.handlers.onStatus(s); } catch (e) {} }
    },

    send: function (name, payload) {
      if (!RT.ws || RT.ws.readyState !== 1 || !RT.joined) return false;
      try {
        RT.ws.send(JSON.stringify({
          topic: RT.topic, event: 'broadcast',
          payload: { type: 'broadcast', event: name, payload: payload || {} },
          ref: String(++RT.ref)
        }));
        return true;
      } catch (e) { return false; }
    },

    retry: function () {
      if (RT.timer) clearTimeout(RT.timer);
      RT.tries = Math.min(RT.tries + 1, 6);
      RT.timer = setTimeout(function () { if (!RT.manual) RT.open(); }, 1200 * RT.tries);
    },

    close: function () {
      RT.manual = true;
      if (RT.timer) { clearTimeout(RT.timer); RT.timer = null; }
      if (RT.hb) { clearInterval(RT.hb); RT.hb = null; }
      if (RT.ws) { try { RT.ws.close(); } catch (e) {} RT.ws = null; }
      RT.joined = false;
    }
  };

  /* ---------- الواجهة العامة ---------- */
  var Net = {
    has: HAS,
    base: BASE,
    rt: RT,
    hashKey: hashKey,
    newCode: function () { return rand(6, CODE_ABC); },
    newKey: function () { return rand(32, KEY_ABC); },

    visitorId: function () {
      var k = 'eidroom.vid', v = null;
      try { v = localStorage.getItem(k); } catch (e) { v = null; }
      if (!v) {
        v = rand(18, KEY_ABC);
        try { localStorage.setItem(k, v); } catch (e) {}
      }
      return v;
    },

    create: function (code, hash, state) {
      return rpc('eid_create_room', { p_code: code, p_hash: hash, p_state: state });
    },

    saveRoom: function (code, hash, state, locked, giftsOpen) {
      return rpc('eid_save_room', {
        p_code: code, p_hash: hash, p_state: state,
        p_locked: !!locked, p_gifts_open: giftsOpen !== false
      });
    },

    fetchRoom: function (code) {
      var sel = 'select=code,title,state,locked,gifts_open,updated_at';
      return api('/rest/v1/eid_rooms?code=eq.' + encodeURIComponent(String(code).toUpperCase()) +
        '&' + sel + '&limit=1').then(function (res) {
        if (!res.ok) return { ok: false, error: errCode(res) };
        var row = Array.isArray(res.data) ? res.data[0] : res.data;
        if (!row || !row.state) return { ok: true, room: null };
        var ms = 0;
        if (row.updated_at) { ms = new Date(row.updated_at).getTime() || 0; }
        return {
          ok: true,
          room: {
            state: row.state,
            title: row.title || (row.state && row.state.title) || 'غرفة العيد',
            locked: !!row.locked,
            giftsOpen: row.gifts_open !== false,
            updatedMs: ms
          }
        };
      });
    },

    visit: function (code) {
      return rpc('eid_visit', { p_code: code, p_visitor: Net.visitorId() });
    },

    stats: function (code, hash) {
      return rpc('eid_room_stats', { p_code: code, p_hash: hash });
    },

    sendGift: function (code, gift) {
      return rpc('eid_send_gift', {
        p_code: code,
        p_name: String(gift.n || '').slice(0, 40),
        p_msg: String(gift.m || '').slice(0, 400),
        p_kind: String(gift.g || 'present').slice(0, 20),
        p_visitor: Net.visitorId()
      });
    },

    readGifts: function (code, hash) {
      return rpc('eid_read_gifts', { p_code: code, p_hash: hash });
    },

    openGift: function (code, hash, id) {
      return rpc('eid_open_gift', { p_code: code, p_hash: hash, p_id: Number(id) });
    },

    deleteGift: function (code, hash, id) {
      return rpc('eid_delete_gift', { p_code: code, p_hash: hash, p_id: Number(id) });
    },

    /* ---------- كود استرجاع الغرفة ---------- */
    newRecovery: function () {
      var raw = rand(16, '23456789ABCDEFGHJKMNPQRSTUVWXYZ');
      return 'EID-' + raw.slice(0, 4) + '-' + raw.slice(4, 8) + '-' + raw.slice(8, 12) + '-' + raw.slice(12, 16);
    },

    normalizeRecovery: function (code) {
      return String(code || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    },

    recoveryHash: function (code) {
      return hashKey('eidrec:' + Net.normalizeRecovery(code));
    },

    setRecovery: function (roomCode, hash, recoveryHash) {
      return rpc('eid_set_recovery', { p_code: roomCode, p_hash: hash, p_recovery_hash: recoveryHash || null });
    },

    recoverRoom: function (roomCode, recoveryHash, newHash) {
      return rpc('eid_recover_room', {
        p_code: roomCode, p_recovery_hash: recoveryHash, p_new_hash: newHash
      });
    },

    /* ---------- حذف الغرفة / الهوية ---------- */
    deleteRoom: function (code, hash, passHash) {
      return rpc('eid_delete_room', { p_code: code, p_hash: hash, p_pass_hash: passHash });
    },

    setDeletePass: function (code, hash, passHash) {
      return rpc('eid_set_delete_pass', { p_code: code, p_hash: hash, p_pass_hash: passHash });
    },

    newPass: function () {
      var d = '';
      for (var i = 0; i < 6; i++) d += Math.floor(Math.random() * 10);
      return d;
    },

    passHash: function (pass) {
      return hashKey('eidpass:' + String(pass || '').replace(/\s+/g, ''));
    },

    claimRoom: function (code, hash, recoveryHash) {
      return rpc('eid_claim_room', { p_code: code, p_hash: hash, p_rec_hash: recoveryHash });
    },

    recoverOwner: function (recoveryHash, newHash) {
      return rpc('eid_recover_owner', { p_rec_hash: recoveryHash, p_new_hash: newHash });
    },

    codeOk: function (code) {
      var c = String(code || '').trim().toLowerCase();
      if (c.length < 3 || c.length > 24) return false;
      if (!/^[a-z0-9_-]+$/.test(c)) return false;
      if (['admin', 'api', 'support', 'help', 'www', 'app', 'eid', 'test', 'null', 'undefined', 'root', 'login'].indexOf(c) > -1) return false;
      return true;
    },

    /* ---------- حائط التهنئة ---------- */
    postWall: function (code, name, msg) {
      return rpc('eid_post_wall', {
        p_code: code,
        p_name: String(name || '').slice(0, 40),
        p_msg: String(msg || '').slice(0, 160),
        p_visitor: Net.visitorId()
      });
    },

    readWall: function (code) {
      return rpc('eid_read_wall', { p_code: code });
    },

    deleteWall: function (code, hash, id) {
      return rpc('eid_delete_wall', { p_code: code, p_hash: hash, p_id: Number(id) });
    },

    /* ---------- موسيقى الغرفة على Storage ---------- */
    musicPath: function (code) { return String(code).toUpperCase() + '/music'; },

    musicURL: function (code) {
      return BASE + '/storage/v1/object/public/eid-music/' + Net.musicPath(code) + '?v=' + Date.now();
    },

    uploadMusic: function (code, file) {
      if (!HAS) return Promise.resolve({ ok: false, error: 'offline' });
      var type = file.type || 'audio/mpeg';
      var ctrl = null, timer = null;
      try { ctrl = new AbortController(); } catch (e) { ctrl = null; }
      var init = {
        method: 'POST',
        headers: {
          apikey: CFG.key,
          Authorization: 'Bearer ' + CFG.key,
          'Content-Type': type,
          'x-upsert': 'true',
          'cache-control': 'max-age=3600'
        },
        body: file,
        cache: 'no-store'
      };
      if (ctrl) { init.signal = ctrl.signal; timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 60000); }
      return fetch(BASE + '/storage/v1/object/eid-music/' + Net.musicPath(code), init)
        .then(function (r) {
          if (timer) clearTimeout(timer);
          return r.text().then(function (txt) {
            if (r.ok) return { ok: true, url: Net.musicURL(code) };
            var m = '';
            try { m = (JSON.parse(txt) || {}).message || ''; } catch (e) { m = txt; }
            if (r.status === 404 || /bucket/i.test(m)) return { ok: false, error: 'nobucket' };
            if (r.status === 413) return { ok: false, error: 'toobig' };
            if (r.status === 415) return { ok: false, error: 'badtype' };
            if (r.status === 401 || r.status === 403) return { ok: false, error: 'denied' };
            return { ok: false, error: 'error', status: r.status, detail: String(m).slice(0, 120) };
          });
        })
        .catch(function (e) {
          if (timer) clearTimeout(timer);
          return { ok: false, error: (e && e.name === 'AbortError') ? 'timeout' : 'offline' };
        });
    },

    /* ping سريع لمعرفة إذا كان فيه نت ولا لأ */
    ping: function () {
      return api('/rest/v1/eid_rooms?select=code&limit=1').then(function (res) {
        return !!res.status && res.status !== 0;
      });
    }
  };

  global.EidNet = Net;
})(window);
