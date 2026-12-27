/* ============================================================
   eid-room · room.js
   الغرفة الإيزومترك: الرسم، السحب، الزوم، الاختيار.
   ============================================================ */
(function (global) {
  'use strict';

  var ART = global.EidArt.ITEMS;
  var W = 1000, H = 900;
  var FLOOR_Y = 400, HALF = 240, WALL_H = 340;

  /* نقطة على الأرضية: a (ناحية الحيطة الشمال) و b (ناحية القدام) من 0 لـ 1 */
  function floorXY(a, b) {
    return { x: 500 * (a + b), y: FLOOR_Y + HALF + HALF * (b - a) };
  }
  function floorAB(x, y) {
    var u = x / 500, v = (y - FLOOR_Y - HALF) / HALF;
    return { a: (u - v) / 2, b: (u + v) / 2 };
  }
  function wallXY(side, u, v) {
    if (side === 'L') return { x: 500 - 500 * u, y: FLOOR_Y + HALF * u - WALL_H * v };
    return { x: 500 + 500 * u, y: FLOOR_Y + HALF * u - WALL_H * v };
  }
  function wallUV(side, x, y) {
    var u = side === 'L' ? (500 - x) / 500 : (x - 500) / 500;
    return { u: u, v: (FLOOR_Y + HALF * u - y) / WALL_H };
  }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  /* مصفوفة تحويل المستوي الأرضي (الرسم 200×160 → الغرفة) */
  function flatMatrix(it, meta) {
    var anchor = Room.anchorOf(it);
    var s = it.s || 1;
    var flip = it.f === -1 ? -1 : 1;
    var a = 500 * meta.aw / 200, b = -210 * meta.aw / 200;
    var c = 500 * meta.bw / 160, d = 210 * meta.bw / 160;
    var e = anchor.x - (a * 100 + c * 80);
    var f = anchor.y - (b * 100 + d * 80);
    return 'translate(' + anchor.x.toFixed(2) + ' ' + anchor.y.toFixed(2) + ') scale(' + (s * flip).toFixed(3) + ' ' +
      s.toFixed(3) + ') translate(' + (-anchor.x).toFixed(2) + ' ' + (-anchor.y).toFixed(2) + ') ' +
      'matrix(' + [a, b, c, d, e, f].map(function (v) { return v.toFixed(3); }).join(' ') + ')';
  }

  var Room = {
    el: null, itemsEl: null, overlayEl: null,
    zoom: 1,
    selected: null,
    editable: true,
    state: null,
    onChange: null,
    onSelect: null,

    init: function (opts) {
      Room.el = document.getElementById('room');
      Room.itemsEl = document.getElementById('itemsLayer');
      Room.overlayEl = document.getElementById('overlayLayer');
      Room.onChange = opts.onChange || function () {};
      Room.onSelect = opts.onSelect || function () {};
      Room.buildShell();
      Room.el.addEventListener('pointerdown', function (e) {
        if (e.target === Room.el || e.target.id === 'roomShell' || e.target.closest('.room-shell')) {
          if (!e.target.closest('.item')) Room.select(null);
        }
      });
    },

    buildShell: function () {
      var svg = document.getElementById('roomShell');
      svg.innerHTML =
        '<defs>' +
        '<linearGradient id="wallL" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#e0c9a6"/><stop offset="1" stop-color="#cfb28a"/></linearGradient>' +
        '<linearGradient id="wallR" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#f4e7d0"/><stop offset="1" stop-color="#e6d0b0"/></linearGradient>' +
        '<linearGradient id="shadeL" x1="0" y1="0" x2="1" y2="0">' +
        '<stop offset="0" stop-color="#8a6a3a" stop-opacity="0"/>' +
        '<stop offset="1" stop-color="#8a6a3a" stop-opacity=".18"/></linearGradient>' +
        '<linearGradient id="shadeR" x1="0" y1="0" x2="1" y2="0">' +
        '<stop offset="0" stop-color="#8a6a3a" stop-opacity=".16"/>' +
        '<stop offset="1" stop-color="#8a6a3a" stop-opacity="0"/></linearGradient>' +
        '<radialGradient id="floorG" cx="0.5" cy="0.38" r="0.72">' +
        '<stop offset="0" stop-color="#fffdf6"/><stop offset="0.55" stop-color="#fbf2dd"/>' +
        '<stop offset="1" stop-color="#eddfc1"/></radialGradient>' +
        '<radialGradient id="lamp" cx="0.5" cy="0.5" r="0.5">' +
        '<stop offset="0" stop-color="#fff3cf" stop-opacity=".9"/>' +
        '<stop offset="1" stop-color="#fff3cf" stop-opacity="0"/></radialGradient>' +
        '<linearGradient id="vign" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#6b4a22" stop-opacity="0"/><stop offset="1" stop-color="#6b4a22" stop-opacity=".14"/></linearGradient>' +
        '</defs>' +
        /* الحيطة الشمال */
        '<polygon points="500,60 0,300 0,640 500,400" fill="url(#wallL)"/>' +
        '<polygon points="500,60 0,300 0,640 500,400" fill="url(#shadeL)"/>' +
        /* الحيطة اليمين */
        '<polygon points="500,60 1000,300 1000,640 500,400" fill="url(#wallR)"/>' +
        '<polygon points="500,60 1000,300 1000,640 500,400" fill="url(#shadeR)"/>' +
        /* الوزرة */
        '<polygon points="0,640 500,400 500,388 0,628" fill="#c9ab83" opacity=".85"/>' +
        '<polygon points="500,400 1000,640 1000,628 500,388" fill="#dcc4a2" opacity=".9"/>' +
        /* الأرضية */
        '<polygon points="500,400 1000,640 500,880 0,640" fill="url(#floorG)"/>' +
        '<polygon points="500,400 1000,640 500,880 0,640" fill="url(#vign)" opacity=".45"/>' +
        '<ellipse cx="500" cy="560" rx="360" ry="180" fill="url(#lamp)" opacity=".55"/>' +
        /* خطوط */
        '<path d="M0 640 L500 400 L1000 640" fill="none" stroke="#b99a6e" stroke-width="2.4" opacity=".55"/>' +
        '<path d="M500 400 V60" stroke="#b99a6e" stroke-width="3" opacity=".35"/>' +
        '<path d="M0 640 L0 300" stroke="#b99a6e" stroke-width="1.8" opacity=".3"/>' +
        '<path d="M1000 640 L1000 300" stroke="#b99a6e" stroke-width="1.8" opacity=".3"/>' +
        '<path d="M0 300 L500 60 L1000 300" fill="none" stroke="#b99a6e" stroke-width="2" opacity=".28"/>';
    },

    anchorOf: function (it) {
      var p = it.p || ['f', 0.5, 0.5];
      if (p[0] === 'f') return floorXY(p[1], p[2]);
      return wallXY(p[0], p[1], p[2]);
    },

    metaOf: function (it) {
      if (it.k === 'kid') return { kind: 'floor', w: 108, h: 168, name: 'شخصية' };
      return ART[it.k] || null;
    },

    render: function (state) {
      Room.state = state;
      Room.itemsEl.innerHTML = '';
      Room.overlayEl.innerHTML = '';
      var w = Room.el.clientWidth || 800;
      Room.el.style.setProperty('--u', (w / W).toFixed(5));
      state.items.forEach(function (it) {
        var el = Room.buildItem(it);
        if (el) Room.itemsEl.appendChild(el);
      });
      Room.selected = null;
      Room.onSelect(null);
    },

    buildItem: function (it) {
      var meta = Room.metaOf(it);
      if (!meta) return null;
      var el = document.createElement('div');
      el.className = 'item item-' + meta.kind + (it.k === 'kid' ? ' item-kid' : '');
      el.dataset.id = it.id;
      el.dataset.kind = meta.kind;

      if (meta.kind === 'overlay') {
        el.classList.add('item-overlay');
        el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="overlay-svg" xmlns="http://www.w3.org/2000/svg">' +
          '<g class="ov-hit">' + meta.svg() + '</g></svg>';
        el.style.zIndex = '900';
        el.addEventListener('pointerdown', function (e) {
          if (!Room.editable) return;
          e.stopPropagation();
          Room.select(it.id);
        });
        return el;
      }

      if (meta.kind === 'flat') {
        el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="flat-svg" xmlns="http://www.w3.org/2000/svg">' +
          '<g class="flat-hit" transform="' + flatMatrix(it, meta) + '">' + meta.svg() + '</g></svg>';
        el.style.zIndex = String(2 + Math.round((it.zo || 0) * 2));
      } else {
        var a = Room.anchorOf(it);
        var wrap = document.createElement('div');
        wrap.className = 'item-art';
        var k = it.k === 'kid' ? 1 : 1.35;
        wrap.style.setProperty('--w', Math.round(meta.w * k));
        wrap.style.setProperty('--h', Math.round(meta.h * k));
        wrap.style.setProperty('--s', (it.s || 1));
        if (it.f === -1) wrap.style.transform = 'scaleX(-1)';
        var inner = it.k === 'kid' ? global.EidArt.kid(it.c || (Room.state && Room.state.char) || {}) : meta.svg();
        var vb = it.k === 'kid' ? '0 0 120 190' : ('0 0 ' + meta.w + ' ' + meta.h);
        wrap.innerHTML = '<svg viewBox="' + vb + '" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" ' +
          'xmlns="http://www.w3.org/2000/svg">' + inner + '</svg>';
        el.appendChild(wrap);
        el.style.left = (a.x / W * 100).toFixed(3) + '%';
        el.style.top = (a.y / H * 100).toFixed(3) + '%';
        el.style.zIndex = String(Math.round(a.y) + Math.round((it.zo || 0) * 4));
      }

      el.addEventListener('pointerdown', function (e) { Room.startDrag(e, it, el); });
      return el;
    },

    startDrag: function (e, it, el) {
      if (!Room.editable) return;
      e.stopPropagation();
      Room.select(it.id);
      if (e.button !== undefined && e.button !== 0) return;
      var rect = Room.el.getBoundingClientRect();
      var meta = Room.metaOf(it);
      var moving = false;
      var startX = e.clientX, startY = e.clientY;

      function toSvg(cx, cy) {
        return { x: (cx - rect.left) / rect.width * W, y: (cy - rect.top) / rect.height * H };
      }

      function apply() {
        var na = Room.anchorOf(it);
        if (meta.kind === 'flat') {
          var g = el.querySelector('.flat-hit');
          if (g) g.setAttribute('transform', flatMatrix(it, meta));
        } else {
          el.style.left = (na.x / W * 100).toFixed(3) + '%';
          el.style.top = (na.y / H * 100).toFixed(3) + '%';
          el.style.zIndex = String(Math.round(na.y) + Math.round((it.zo || 0) * 4));
        }
      }

      function move(ev) {
        if (!moving && Math.abs(ev.clientX - startX) + Math.abs(ev.clientY - startY) < 4) return;
        moving = true;
        var s = toSvg(ev.clientX, ev.clientY);
        var p = it.p || ['f', 0.5, 0.5];
        if (p[0] === 'f') {
          var ab = floorAB(s.x, s.y);
          it.p = ['f', clamp(ab.a, 0.02, 0.98), clamp(ab.b, 0.02, 0.98)];
        } else {
          var uv = wallUV(p[0], s.x, s.y);
          it.p = [p[0], clamp(uv.u, 0.02, 0.98), clamp(uv.v, 0.04, 0.98)];
        }
        apply();
      }
      function up() {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        document.removeEventListener('pointercancel', up);
        if (moving) { it._moved = Date.now(); Room.onChange('move'); }
      }
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
      document.addEventListener('pointercancel', up);
    },

    select: function (id) {
      Room.selected = id;
      var nodes = Room.itemsEl.querySelectorAll('.item');
      var i;
      for (i = 0; i < nodes.length; i++) {
        nodes[i].classList.toggle('selected', nodes[i].dataset.id === id);
      }
      Room.onSelect(id);
    },

    itemById: function (id) {
      var list = Room.state ? Room.state.items : [];
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return null;
    },

    refreshOne: function (it) {
      var old = Room.itemsEl.querySelector('.item[data-id="' + it.id + '"]');
      if (!old) return;
      var fresh = Room.buildItem(it);
      if (!fresh) return;
      old.replaceWith(fresh);
      if (Room.selected === it.id) fresh.classList.add('selected');
    },

    updateUnit: function () {
      var w = Room.el.clientWidth || 800;
      Room.el.style.setProperty('--u', (w / W).toFixed(5));
    },

    setZoom: function (z) {
      Room.zoom = clamp(z, 1, 2.2);
      Room.el.style.transform = 'scale(' + Room.zoom + ')';
    },

    setEditable: function (on) {
      Room.editable = !!on;
      document.getElementById('room').classList.toggle('locked', !on);
    }
  };

  global.EidRoom = Room;
})(window);
