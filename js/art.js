/* ============================================================
   eid-room · art.js
   كل الأصول هنا SVG مرسومة من الصفر — مفيش أي صورة خارجية.
   ============================================================ */
(function (global) {
  'use strict';

  /* ---------- أدوات ---------- */
  function box(w, h, inner, cls) {
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="100%" ' +
      'preserveAspectRatio="xMidYMid meet" class="' + (cls || 'art') + '" xmlns="http://www.w3.org/2000/svg">' +
      inner + '</svg>';
  }
  function rep(n, fn) { var s = '', i; for (i = 0; i < n; i++) s += fn(i); return s; }

  var INK = '#3a3226';

  /* ---------- سعف النخيل ---------- */
  function frond(bx, by, deg, len, fill, droop) {
    droop = droop || 0;
    var r = deg * Math.PI / 180;
    var tx = bx + Math.cos(r) * len, ty = by + Math.sin(r) * len + droop;
    var cx = bx + Math.cos(r) * len * 0.45, cy = by + Math.sin(r) * len * 0.45 - len * 0.2;
    var w = len * 0.2;
    var px = Math.cos(r + Math.PI / 2) * w, py = Math.sin(r + Math.PI / 2) * w;
    return '<path d="M' + bx + ' ' + by + ' Q' + (cx + px).toFixed(1) + ' ' + (cy + py).toFixed(1) + ' ' +
      tx.toFixed(1) + ' ' + ty.toFixed(1) + ' Q' + (cx - px).toFixed(1) + ' ' + (cy - py).toFixed(1) + ' ' +
      bx + ' ' + by + 'Z" fill="' + fill + '"/>' +
      '<path d="M' + bx + ' ' + by + ' Q' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + tx.toFixed(1) + ' ' +
      ty.toFixed(1) + '" stroke="rgba(15,40,25,.22)" stroke-width="1.2" fill="none"/>';
  }

  function palmArt() {
    var out = '<ellipse cx="94" cy="312" rx="62" ry="11" fill="#6b4a22" opacity=".17"/>';
    out += '<path d="M86 314 C78 268 82 214 92 166" stroke="#8b5e34" stroke-width="31" fill="none" stroke-linecap="round"/>';
    out += '<path d="M86 314 C78 268 82 214 92 166" stroke="#a57442" stroke-width="14" fill="none" stroke-linecap="round" opacity=".45"/>';
    for (var i = 0; i < 11; i++) {
      var y = 300 - i * 12.6, dx = i * 0.6;
      out += '<path d="M' + (75 + dx).toFixed(1) + ' ' + y.toFixed(1) + ' q16 5 30 -1" stroke="#6b4a22" stroke-width="2.4" fill="none" opacity=".4"/>';
    }
    var top = { x: 93, y: 160 };
    var specs = [
      [184, 78, 16], [200, 96, 14], [216, 108, 12], [232, 116, 8],
      [248, 120, 4], [264, 120, 4], [280, 116, 8], [296, 108, 12],
      [312, 96, 14], [328, 78, 16]
    ];
    specs.forEach(function (sp, k) {
      out += frond(top.x, top.y, sp[0], sp[1], k % 2 ? '#2c6d51' : '#1f5d4c', sp[2]);
    });
    out += frond(top.x, top.y, 162, 84, '#2c6d51', 34);
    out += frond(top.x, top.y, 18, 84, '#245f47', 34);
    out += frond(top.x, top.y, 150, 62, '#1f5d4c', 40);
    out += frond(top.x, top.y, 30, 62, '#2c6d51', 40);
    for (var d = 0; d < 6; d++) {
      out += '<circle cx="' + (84 + (d % 3) * 10) + '" cy="' + (178 + Math.floor(d / 3) * 10) + '" r="4.6" fill="' +
        (d % 2 ? '#b8621f' : '#cd7a2a') + '"/>';
    }
    return out;
  }

  /* ---------- حيوانات ---------- */
  function sheepArt() {
    return '<ellipse cx="66" cy="100" rx="40" ry="7" fill="#6b4a22" opacity=".16"/>' +
      '<rect x="50" y="82" width="8" height="18" rx="3.4" fill="#3a332c"/>' +
      '<rect x="74" y="82" width="8" height="18" rx="3.4" fill="#3a332c"/>' +
      '<rect x="60" y="84" width="7" height="16" rx="3" fill="#514840"/>' +
      '<rect x="84" y="84" width="7" height="16" rx="3" fill="#514840"/>' +
      '<ellipse cx="70" cy="60" rx="34" ry="25" fill="#f8f4ea" stroke="#e6dcc7" stroke-width="1.6"/>' +
      '<circle cx="52" cy="42" r="13" fill="#fbf8f0"/>' +
      '<circle cx="72" cy="36" r="14" fill="#fdfbf5"/>' +
      '<circle cx="90" cy="44" r="12" fill="#fbf8f0"/>' +
      '<circle cx="98" cy="62" r="11" fill="#f8f4ea"/>' +
      '<circle cx="42" cy="60" r="11" fill="#f8f4ea"/>' +
      '<path d="M30 34 q-10 -10 -2 -15 q8 3 9 11z" fill="#2f2a26"/>' +
      '<ellipse cx="24" cy="52" rx="15" ry="12.5" fill="#2f2a26"/>' +
      '<path d="M14 62 q6 5 12 2" stroke="#1d1916" stroke-width="2" fill="none"/>' +
      '<circle cx="19" cy="48" r="2.6" fill="#fff"/>' +
      '<circle cx="31" cy="56" r="2" fill="#c9a26a"/>' +
      '<path d="M40 70 q13 6 24 0" stroke="#b23b32" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      '<path d="M40 70 q-8 7 -13 4" stroke="#b23b32" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<path d="M96 72 q12 3 10 14" stroke="#e6dcc7" stroke-width="4" fill="none" stroke-linecap="round"/>';
  }

  function camelArt() {
    return '<ellipse cx="96" cy="142" rx="58" ry="9" fill="#6b4a22" opacity=".16"/>' +
      '<rect x="66" y="104" width="9" height="38" rx="4" fill="#b8813f"/>' +
      '<rect x="86" y="106" width="9" height="36" rx="4" fill="#c68f4b"/>' +
      '<rect x="118" y="104" width="9" height="38" rx="4" fill="#b8813f"/>' +
      '<rect x="136" y="106" width="9" height="36" rx="4" fill="#c68f4b"/>' +
      '<ellipse cx="104" cy="88" rx="46" ry="25" fill="#c98f4e"/>' +
      '<path d="M80 72 q22 -40 46 -4" fill="#c98f4e"/>' +
      '<path d="M104 88 q-30 -6 -46 -24" stroke="#c98f4e" stroke-width="17" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="52" cy="56" rx="17" ry="12" fill="#c98f4e" transform="rotate(-16 52 56)"/>' +
      '<path d="M38 50 q-7 -6 -1 -10 q6 3 5 8z" fill="#b8813f"/>' +
      '<circle cx="50" cy="52" r="2.6" fill="#2f2a26"/>' +
      '<path d="M62 62 q6 4 10 2" stroke="#8a5a2b" stroke-width="2" fill="none"/>' +
      '<path d="M150 92 q12 6 8 18" stroke="#b8813f" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<path d="M74 76 q28 -8 52 -2 l4 14 q-30 8 -60 2z" fill="#1f5d4c"/>' +
      '<path d="M76 84 q26 -6 48 -1" stroke="#d8a63c" stroke-width="3" fill="none"/>' +
      '<path d="M84 76 q18 -10 32 0" stroke="#b23b32" stroke-width="4" fill="none"/>';
  }

  function doveArt() {
    return '<ellipse cx="46" cy="74" rx="26" ry="5" fill="#6b4a22" opacity=".15"/>' +
      '<ellipse cx="48" cy="52" rx="26" ry="19" fill="#fbf8f1" stroke="#e3dbc9" stroke-width="1.6"/>' +
      '<path d="M34 48 q18 -22 34 -6 q-16 16 -34 6z" fill="#eee7d8" stroke="#ddd4c0" stroke-width="1.4"/>' +
      '<circle cx="27" cy="36" r="11" fill="#fdfbf5" stroke="#e3dbc9" stroke-width="1.4"/>' +
      '<path d="M17 35 l-8 3 8 3z" fill="#d98a3c"/>' +
      '<circle cx="25" cy="34" r="2" fill="#3a3326"/>' +
      '<path d="M42 66 l-2 8 M52 66 l0 8" stroke="#d98a3c" stroke-width="2.4"/>' +
      '<path d="M70 52 q10 4 6 12" stroke="#ddd4c0" stroke-width="2" fill="none"/>';
  }

  function catArt() {
    return '<ellipse cx="52" cy="104" rx="26" ry="6" fill="#6b4a22" opacity=".15"/>' +
      '<path d="M52 104 q-24 -4 -22 -30 q2 -22 24 -22 q22 0 24 22 q2 26 -26 30z" fill="#d8b48c"/>' +
      '<path d="M44 100 q-8 -22 0 -34 q8 -10 18 -2 q8 8 4 24 q-2 10 -6 12z" fill="#f0dcc0"/>' +
      '<circle cx="52" cy="42" r="18" fill="#d8b48c"/>' +
      '<path d="M38 30 l-3 -14 13 8z" fill="#d8b48c"/><path d="M66 30 l3 -14 -13 8z" fill="#d8b48c"/>' +
      '<circle cx="45" cy="41" r="2.4" fill="#3a3326"/><circle cx="59" cy="41" r="2.4" fill="#3a3326"/>' +
      '<path d="M50 48 q2 2 4 0" stroke="#b3714a" stroke-width="1.8" fill="none"/>' +
      '<path d="M74 100 q14 -6 10 -26" stroke="#d8b48c" stroke-width="7" fill="none" stroke-linecap="round"/>';
  }

  /* ---------- سجاد (بيترسم على مستوى الأرضية) ---------- */
  function rugBigArt() {
    var pal = ['#1f5d4c', '#2b6ba8', '#d8a63c', '#b23b32', '#f4e8cc'];
    var mot = '';
    var gx, gy, i = 0;
    for (gy = 0; gy < 3; gy++) {
      for (gx = 0; gx < 4; gx++) {
        var cx = 46 + gx * 40, cy = 44 + gy * 40;
        mot += '<rect x="' + (cx - 13) + '" y="' + (cy - 13) + '" width="26" height="26" fill="' + pal[i % pal.length] + '"/>';
        mot += '<rect x="' + (cx - 7) + '" y="' + (cy - 7) + '" width="14" height="14" fill="' + pal[(i + 2) % pal.length] + '"/>';
        mot += '<rect x="' + (cx - 3) + '" y="' + (cy - 3) + '" width="6" height="6" fill="' + pal[(i + 4) % pal.length] + '"/>';
        i++;
      }
    }
    var fringe = rep(16, function (k) { return '<path d="M' + (10 + k * 12) + ' 158 v9" stroke="#e8c87a" stroke-width="2"/>'; });
    return '<rect x="2" y="2" width="196" height="156" rx="5" fill="#8f2b26"/>' +
      '<rect x="9" y="9" width="182" height="142" fill="none" stroke="#e8c87a" stroke-width="4"/>' +
      '<rect x="15" y="15" width="170" height="130" fill="none" stroke="#f2e6c8" stroke-width="1.6" opacity=".8"/>' +
      mot + fringe;
  }

  function rugSmallArt() {
    var rows = rep(6, function (i) {
      return '<path d="M24 ' + (16 + i * 22) + ' l12 -10 12 10 12 -10 12 10 12 -10 12 10 12 -10 12 10 12 -10 12 10" ' +
        'fill="none" stroke="' + (i % 2 ? '#d8a63c' : '#2b6ba8') + '" stroke-width="4"/>';
    });
    return '<rect x="2" y="2" width="196" height="136" rx="4" fill="#1f4f6b"/>' +
      '<rect x="10" y="10" width="180" height="120" fill="none" stroke="#e8c87a" stroke-width="3"/>' +
      '<rect x="18" y="18" width="164" height="104" fill="#2b6ba8" opacity=".55"/>' +
      rows;
  }

  function kilimArt() {
    var stripes = rep(7, function (i) {
      var y = 12 + i * 24;
      return '<rect x="6" y="' + y + '" width="168" height="14" fill="' + (i % 2 ? '#b23b32' : '#d8a63c') + '" opacity=".85"/>';
    });
    var tri = rep(9, function (i) {
      return '<path d="M' + (10 + i * 20) + ' 168 l10 -16 10 16z" fill="' + (i % 2 ? '#1f5d4c' : '#f2e6c8') + '"/>';
    });
    return '<rect x="2" y="2" width="176" height="176" rx="4" fill="#f2e6c8" stroke="#8a6a3a" stroke-width="3"/>' +
      stripes + tri +
      '<rect x="6" y="150" width="168" height="10" fill="#1f5d4c" opacity=".8"/>';
  }

  function cushionArt() {
    return '<ellipse cx="60" cy="58" rx="52" ry="30" fill="#1f5d4c"/>' +
      '<ellipse cx="60" cy="52" rx="46" ry="26" fill="#2f7a63"/>' +
      '<path d="M22 52 q38 -16 76 0" stroke="#d8a63c" stroke-width="3" fill="none"/>' +
      '<path d="M30 60 q30 14 60 0" stroke="#d8a63c" stroke-width="2" fill="none" opacity=".7"/>' +
      '<circle cx="60" cy="52" r="6" fill="#d8a63c"/>';
  }

  /* ---------- فوانيس ---------- */
  function glowDefs(id, color) {
    return '<radialGradient id="' + id + '"><stop offset="0" stop-color="' + color + '" stop-opacity=".55"/>' +
      '<stop offset="1" stop-color="' + color + '" stop-opacity="0"/></radialGradient>';
  }

  function lanternArt(tall) {
    var h = tall ? 200 : 130, w = tall ? 100 : 72;
    var cy = tall ? 96 : 62;
    var s = tall ? 1 : 0.66;
    var g = 'gl' + (tall ? 'A' : 'B');
    return '<defs>' + glowDefs(g, '#ffcf6b') + '</defs>' +
      '<ellipse cx="' + (w / 2) + '" cy="' + (h - 4) + '" rx="' + (w * 0.34) + '" ry="6" fill="#6b4a22" opacity=".16"/>' +
      '<circle cx="' + (w / 2) + '" cy="' + cy + '" r="' + (46 * s) + '" fill="url(#' + g + ')"/>' +
      '<g transform="translate(' + (w / 2) + ',' + cy + ') scale(' + s + ')">' +
      '<path d="M0 -62 q-4 0 -4 6 v6" stroke="#8a6a2a" stroke-width="3" fill="none"/>' +
      '<path d="M-22 -50 q22 -18 44 0" fill="#c9962f"/>' +
      '<path d="M-18 -48 h36 l4 10 h-44z" fill="#e0b04a"/>' +
      '<path d="M-26 -36 h52 l-4 56 h-44z" fill="#d8a63c"/>' +
      '<path d="M-20 -32 h40 l-3 48 h-34z" fill="#ffe6a8"/>' +
      '<path d="M-20 -32 h40 l-3 48 h-34z" fill="#ffcf6b" opacity=".75"/>' +
      '<path d="M-20 -32 v48 M0 -32 v48 M20 -32 v48" stroke="#b8862b" stroke-width="2.4" opacity=".8"/>' +
      '<path d="M-26 20 h52 l-6 12 h-40z" fill="#c9962f"/>' +
      '<path d="M-14 32 h28 l-4 8 h-20z" fill="#8a6a2a"/>' +
      '<path d="M0 40 v8" stroke="#8a6a2a" stroke-width="3"/>' +
      '</g>';
  }

  function lanternHangArt() {
    return '<defs>' + glowDefs('glC', '#ffcf6b') + '</defs>' +
      '<path d="M36 0 v44" stroke="#8a6a2a" stroke-width="2.4"/>' +
      '<circle cx="36" cy="96" r="40" fill="url(#glC)"/>' +
      '<g transform="translate(36,86) scale(.62)">' +
      '<path d="M-22 -50 q22 -18 44 0" fill="#c9962f"/>' +
      '<path d="M-18 -48 h36 l4 10 h-44z" fill="#e0b04a"/>' +
      '<path d="M-26 -36 h52 l-4 56 h-44z" fill="#d8a63c"/>' +
      '<path d="M-20 -32 h40 l-3 48 h-34z" fill="#ffcf6b" opacity=".85"/>' +
      '<path d="M-20 -32 v48 M0 -32 v48 M20 -32 v48" stroke="#b8862b" stroke-width="2.4" opacity=".8"/>' +
      '<path d="M-26 20 h52 l-6 12 h-40z" fill="#c9962f"/>' +
      '<path d="M-14 32 h28 l-4 8 h-20z" fill="#8a6a2a"/>' +
      '</g>';
  }

  function lanternFloorArt() {
    return '<defs>' + glowDefs('glD', '#ffcf6b') + '</defs>' +
      '<ellipse cx="34" cy="196" rx="26" ry="6" fill="#6b4a22" opacity=".16"/>' +
      '<path d="M34 196 v-24" stroke="#8a6a2a" stroke-width="5"/>' +
      '<path d="M14 172 h40 l-4 -8 h-32z" fill="#c9962f"/>' +
      '<circle cx="34" cy="120" r="34" fill="url(#glD)"/>' +
      '<g transform="translate(34,124) scale(.55)">' +
      '<path d="M-26 -36 h52 l-4 56 h-44z" fill="#d8a63c"/>' +
      '<path d="M-20 -32 h40 l-3 48 h-34z" fill="#ffd98a"/>' +
      '<path d="M-20 -32 v48 M20 -32 v48" stroke="#b8862b" stroke-width="2.4"/>' +
      '<path d="M-26 -36 h52" stroke="#b8862b" stroke-width="3"/>' +
      '<path d="M0 -36 v-10" stroke="#8a6a2a" stroke-width="3"/>' +
      '</g>';
  }

  /* ---------- إضاءة ---------- */
  function qpt(A, C, B, t) {
    var mt = 1 - t;
    return {
      x: mt * mt * A.x + 2 * mt * t * C.x + t * t * B.x,
      y: mt * mt * A.y + 2 * mt * t * C.y + t * t * B.y
    };
  }
  function wallSegs(sag) {
    return [
      { A: { x: 494, y: 14 }, C: { x: 250, y: 190 + sag }, B: { x: 10, y: 248 } },
      { A: { x: 506, y: 14 }, C: { x: 750, y: 190 + sag }, B: { x: 990, y: 248 } }
    ];
  }

  function lightsStringArt() {
    var out = '';
    wallSegs(26).forEach(function (sg) {
      out += '<path d="M' + sg.A.x + ' ' + sg.A.y + ' Q' + sg.C.x + ' ' + sg.C.y + ' ' + sg.B.x + ' ' + sg.B.y +
        '" stroke="#e7dcc0" stroke-width="2.4" fill="none"/>';
      for (var i = 1; i < 11; i++) {
        var p = qpt(sg.A, sg.C, sg.B, i / 11);
        if (i % 2) {
          out += '<circle cx="' + p.x.toFixed(1) + '" cy="' + (p.y + 12).toFixed(1) + '" r="15" fill="#ffdf9a" opacity=".25"/>';
        }
        out += '<path d="M' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ' v6" stroke="#d9c9a3" stroke-width="1.4"/>';
        out += '<circle cx="' + p.x.toFixed(1) + '" cy="' + (p.y + 11).toFixed(1) + '" r="5" fill="#ffe9b0"/>';
        out += '<circle cx="' + p.x.toFixed(1) + '" cy="' + (p.y + 10).toFixed(1) + '" r="2.2" fill="#fffdf2"/>';
      }
    });
    return out;
  }

  function buntingArt() {
    var cols = ['#1f5d4c', '#d8a63c', '#b23b32', '#2b6ba8', '#2f7a63'];
    var out = '';
    wallSegs(30).forEach(function (sg, si) {
      out += '<path d="M' + sg.A.x + ' ' + sg.A.y + ' Q' + sg.C.x + ' ' + sg.C.y + ' ' + sg.B.x + ' ' + sg.B.y +
        '" stroke="#cbb88e" stroke-width="2" fill="none"/>';
      for (var i = 0; i < 7; i++) {
        var p0 = qpt(sg.A, sg.C, sg.B, i / 7), p1 = qpt(sg.A, sg.C, sg.B, (i + 1) / 7);
        out += '<path d="M' + p0.x.toFixed(1) + ' ' + p0.y.toFixed(1) + ' L' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) +
          ' L' + ((p0.x + p1.x) / 2).toFixed(1) + ' ' + ((p0.y + p1.y) / 2 + 34).toFixed(1) + 'Z" fill="' +
          cols[(i + si * 2) % cols.length] + '"/>';
      }
    });
    return out;
  }

  function crescentArt() {
    return '<defs>' + glowDefs('glE', '#ffe6a8') + '</defs>' +
      '<circle cx="46" cy="46" r="44" fill="url(#glE)"/>' +
      '<path d="M58 12 a34 34 0 1 0 0 68 a28 28 0 1 1 0 -68z" fill="#ffe9b0"/>' +
      '<path d="M58 12 a34 34 0 1 0 0 68 a28 28 0 1 1 0 -68z" fill="#fff6d8" opacity=".6"/>' +
      '<circle cx="80" cy="24" r="3" fill="#fff6d8"/><circle cx="88" cy="40" r="2" fill="#fff6d8"/>' +
      '<circle cx="76" cy="8" r="2" fill="#fff6d8"/>';
  }

  function starsArt() {
    var st = '';
    [[24, 0], [50, 30], [76, 8]].forEach(function (p, i) {
      var len = 40 + i * 16;
      st += '<path d="M' + p[0] + ' ' + p[1] + ' v' + len + '" stroke="#cbb88e" stroke-width="1.6"/>' +
        '<path d="M' + p[0] + ' ' + (p[1] + len) + ' l0 -13 12 8 -12 8 0 -8 -12 8 12 -8z" fill="#ffe9b0"/>' +
        '<circle cx="' + p[0] + '" cy="' + (p[1] + len) + '" r="14" fill="#ffe9b0" opacity=".18"/>';
    });
    return st;
  }

  function buntingArt() {
    var flags = '';
    var cols = ['#1f5d4c', '#d8a63c', '#b23b32', '#2b6ba8', '#2f7a63'];
    var pts = [];
    var i;
    for (i = 0; i <= 22; i++) {
      var t = i / 22;
      pts.push([10 + t * 980, 96 - Math.sin(t * Math.PI) * 40]);
    }
    for (i = 0; i < 22; i++) {
      var p = pts[i], q = pts[i + 1];
      flags += '<path d="M' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ' L' + q[0].toFixed(1) + ' ' + q[1].toFixed(1) +
        ' L' + ((p[0] + q[0]) / 2).toFixed(1) + ' ' + (((p[1] + q[1]) / 2) + 34).toFixed(1) + 'Z" fill="' +
        cols[i % cols.length] + '"/>';
    }
    var d = 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' L');
    return '<path d="' + d + '" stroke="#cbb88e" stroke-width="2" fill="none"/>' + flags;
  }

  /* ---------- حاجات العيد ---------- */
  function signArt() {
    return '<rect x="4" y="4" width="162" height="92" rx="8" fill="#8a5a2b"/>' +
      '<rect x="9" y="9" width="152" height="82" rx="5" fill="#1f5d4c"/>' +
      '<rect x="9" y="9" width="152" height="82" rx="5" fill="none" stroke="#d8a63c" stroke-width="2.5"/>' +
      '<text x="85" y="52" text-anchor="middle" font-family="Cairo, Noto Kufi Arabic, sans-serif" font-size="30" font-weight="700" fill="#f6e7c4">عيد مبارك</text>' +
      '<text x="85" y="76" text-anchor="middle" font-family="Cairo, sans-serif" font-size="13" fill="#d8a63c" letter-spacing="2">EID MUBARAK</text>';
  }

  function balloonsArt() {
    var b = '';
    var cols = ['#d8a63c', '#b23b32', '#1f5d4c', '#2b6ba8', '#c96a8a'];
    [[20, 34, 15], [52, 22, 17], [84, 30, 14], [36, 62, 13], [68, 58, 16]].forEach(function (p, i) {
      b += '<path d="M' + p[0] + ' ' + (p[1] + p[2]) + ' q4 30 0 62" stroke="#cbb88e" stroke-width="1.4" fill="none"/>' +
        '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="' + p[2] + '" ry="' + (p[2] * 1.2) + '" fill="' + cols[i] + '"/>' +
        '<ellipse cx="' + (p[0] - p[2] * 0.3) + '" cy="' + (p[1] - p[2] * 0.4) + '" rx="' + (p[2] * 0.26) + '" ry="' + (p[2] * 0.34) + '" fill="#fff" opacity=".35"/>';
    });
    return b;
  }

  function plateArt(kind) {
    var items = '';
    if (kind === 'kahk') {
      items = rep(5, function (i) {
        var cx = 24 + (i % 3) * 26, cy = 30 + Math.floor(i / 3) * 14;
        return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="13" ry="9" fill="#d8a63c"/>' +
          '<ellipse cx="' + cx + '" cy="' + (cy - 2) + '" rx="13" ry="8" fill="#e6bd6b"/>' +
          '<circle cx="' + cx + '" cy="' + (cy - 4) + '" r="7" fill="#fffdf4" opacity=".85"/>' +
          '<circle cx="' + (cx + 4) + '" cy="' + (cy - 1) + '" r="1.6" fill="#8a5a2b"/>';
      });
    } else if (kind === 'dates') {
      items = rep(6, function (i) {
        var cx = 22 + (i % 3) * 26, cy = 28 + Math.floor(i / 3) * 15;
        return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="10" ry="7" fill="#6b3a1f"/>' +
          '<ellipse cx="' + (cx - 3) + '" cy="' + (cy - 2) + '" rx="5" ry="3" fill="#8a4d28" opacity=".8"/>';
      });
    } else {
      items = rep(9, function (i) {
        var cx = 18 + (i % 3) * 24, cy = 26 + Math.floor(i / 3) * 12;
        return '<circle cx="' + cx + '" cy="' + cy + '" r="6" fill="' + (i % 2 ? '#c9922f' : '#a5732a') + '"/>' +
          '<circle cx="' + (cx - 2) + '" cy="' + (cy - 2) + '" r="2.2" fill="#e0b46a" opacity=".7"/>';
      });
    }
    return '<ellipse cx="60" cy="56" rx="56" ry="14" fill="#6b4a22" opacity=".16"/>' +
      '<ellipse cx="60" cy="50" rx="52" ry="16" fill="#c9962f"/>' +
      '<ellipse cx="60" cy="47" rx="52" ry="16" fill="#e0b04a"/>' +
      '<ellipse cx="60" cy="45" rx="44" ry="12" fill="#f2e6c8"/>' + items +
      '<path d="M6 47 q54 16 108 0" stroke="#c9962f" stroke-width="2" fill="none" opacity=".6"/>';
  }

  function presentArt() {
    return '<ellipse cx="45" cy="88" rx="34" ry="7" fill="#6b4a22" opacity=".16"/>' +
      '<rect x="10" y="34" width="70" height="52" rx="4" fill="#b23b32"/>' +
      '<rect x="6" y="24" width="78" height="16" rx="4" fill="#c9483c"/>' +
      '<rect x="40" y="24" width="10" height="62" fill="#d8a63c"/>' +
      '<path d="M45 24 q-16 -18 -24 -6 q-4 8 24 6z" fill="#e6bd6b"/>' +
      '<path d="M45 24 q16 -18 24 -6 q4 8 -24 6z" fill="#d8a63c"/>' +
      '<circle cx="45" cy="24" r="4.5" fill="#b8862b"/>' +
      '<path d="M12 40 h66" stroke="#8f2c25" stroke-width="1.5" opacity=".5"/>';
  }

  function potArt() {
    return '<ellipse cx="45" cy="104" rx="30" ry="6" fill="#6b4a22" opacity=".16"/>' +
      '<path d="M22 62 h46 l-6 40 h-34z" fill="#b06a3f"/>' +
      '<path d="M22 62 h46 l-1.5 8 h-43z" fill="#c98253"/>' +
      '<path d="M45 62 q-22 -18 -30 -34 q18 2 30 22z" fill="#1f5d4c"/>' +
      '<path d="M45 62 q22 -20 32 -36 q-20 4 -32 24z" fill="#2c6d51"/>' +
      '<path d="M45 62 q-4 -26 6 -44 q10 18 2 44z" fill="#245f47"/>' +
      '<path d="M26 88 h38" stroke="#8f4f2c" stroke-width="2" opacity=".5"/>';
  }

  function letterWallArt() {
    return '<rect x="6" y="8" width="88" height="62" rx="4" fill="#fdf7e6" stroke="#d9c9a3" stroke-width="2"/>' +
      '<path d="M6 10 L50 44 L94 10" stroke="#d9c9a3" stroke-width="2" fill="none"/>' +
      '<circle cx="50" cy="44" r="9" fill="#b23b32"/>' +
      '<circle cx="50" cy="44" r="5" fill="#8f2c25"/>' +
      '<path d="M50 6 v-4" stroke="#cbb88e" stroke-width="2"/>';
  }

  function letterTreeArt() {
    return '<path d="M34 0 v18" stroke="#cbb88e" stroke-width="1.8"/>' +
      '<rect x="6" y="18" width="58" height="44" rx="3" fill="#fdf7e6" stroke="#d9c9a3" stroke-width="2" transform="rotate(-4 35 40)"/>' +
      '<path d="M14 32 h42 M14 40 h36 M14 48 h24" stroke="#c9b891" stroke-width="2" transform="rotate(-4 35 40)"/>' +
      '<path d="M48 58 q6 4 0 8 q-6 -4 0 -8z" fill="#b23b32"/>';
  }

  function datesNoteArt() {
    return plateArt('dates') +
      '<g transform="translate(58,4) rotate(6)">' +
      '<rect x="0" y="0" width="44" height="30" rx="3" fill="#fdf7e6" stroke="#d9c9a3" stroke-width="1.6"/>' +
      '<path d="M6 10 h32 M6 17 h26 M6 24 h18" stroke="#c9b891" stroke-width="1.8"/></g>';
  }

  /* ---------- الشخصية ---------- */
  function kidArt(c) {
    var clothes = c.clothes || '#1f5d4c';
    var trim = c.trim || '#d8a63c';
    var skin = c.skin || '#e6b98f';
    var head = c.head || 'scarf';
    var girl = c.sex !== 'boy';
    var motif = '';
    if (c.region === 'saidi') {
      motif = rep(4, function (i) { return '<path d="M' + (38 + i * 11) + ' 150 l5 -8 5 8z" fill="' + trim + '"/>'; });
    } else if (c.region === 'nubian') {
      motif = rep(4, function (i) { return '<circle cx="' + (40 + i * 10) + '" cy="150" r="3.4" fill="' + trim + '"/>'; });
    } else if (c.region === 'sinai') {
      motif = rep(3, function (i) { return '<path d="M' + (40 + i * 13) + ' 154 l6 -10 6 10z" fill="' + trim + '"/>'; });
    } else if (c.region === 'delta') {
      motif = rep(3, function (i) { return '<path d="M' + (40 + i * 13) + ' 150 v8" stroke="' + trim + '" stroke-width="2.4"/>'; });
    } else {
      motif = rep(3, function (i) { return '<rect x="' + (40 + i * 13) + '" y="148" width="7" height="7" fill="' + trim + '" transform="rotate(45 43 151)"/>'; });
    }
    var headwear = '';
    if (head === 'scarf') {
      headwear = '<path d="M42 26 q-16 4 -16 22 q0 16 4 26 q14 6 20 -2 q-10 -22 -2 -46z" fill="#fbf6ea"/>' +
        '<path d="M42 26 q-15 6 -15 24 q0 14 3 22 q6 3 11 0 q-9 -24 -3 -46z" fill="' + trim + '" opacity=".55"/>' +
        '<path d="M42 24 q18 -12 36 2 q4 10 0 18 q-18 -8 -36 -2z" fill="#fdf9ef"/>' +
        '<path d="M42 24 q18 -12 36 2 q-18 -6 -36 -2z" fill="' + trim + '" opacity=".45"/>' +
        '<path d="M40 30 q20 -8 38 2" stroke="' + trim + '" stroke-width="2.4" fill="none"/>';
    } else if (head === 'turban') {
      headwear = '<path d="M40 26 q20 -18 40 0 q-4 10 -20 10 q-16 0 -20 -10z" fill="#fdf7e6"/>' +
        '<path d="M40 26 q20 -14 40 0" stroke="' + trim + '" stroke-width="3" fill="none"/>' +
        '<path d="M40 28 q-6 6 -4 12" stroke="#fdf7e6" stroke-width="5" fill="none"/>';
    } else {
      headwear = '<path d="M42 26 q18 -14 36 0 q-2 -14 -18 -14 q-16 0 -18 14z" fill="#3a2a1c"/>';
    }
    return '<ellipse cx="60" cy="182" rx="30" ry="6" fill="#6b4a22" opacity=".18"/>' +
      '<rect x="48" y="160" width="8" height="18" rx="3" fill="#4a3b2a"/>' +
      '<rect x="64" y="160" width="8" height="18" rx="3" fill="#4a3b2a"/>' +
      '<path d="M42 74 q18 -10 36 0 l' + (girl ? '8' : '6') + ' 88 q-26 8 -52 0z" fill="' + clothes + '"/>' +
      '<path d="M42 74 q18 -10 36 0 l2 12 q-20 8 -40 0z" fill="' + trim + '" opacity=".9"/>' +
      '<path d="M60 86 v76" stroke="' + trim + '" stroke-width="3"/>' +
      '<path d="M46 74 q14 6 28 0" stroke="' + trim + '" stroke-width="2" fill="none"/>' +
      motif +
      '<path d="M36 78 q-10 18 -6 40" stroke="' + clothes + '" stroke-width="11" fill="none" stroke-linecap="round"/>' +
      '<path d="M84 78 q10 18 6 40" stroke="' + clothes + '" stroke-width="11" fill="none" stroke-linecap="round"/>' +
      '<circle cx="30" cy="120" r="6" fill="' + skin + '"/>' +
      '<circle cx="90" cy="120" r="6" fill="' + skin + '"/>' +
      '<circle cx="60" cy="48" r="23" fill="' + skin + '"/>' +
      '<path d="M42 44 q18 -12 36 0 q-2 -20 -18 -20 q-16 0 -18 20z" fill="#3a2a1c"/>' +
      '<circle cx="51" cy="50" r="2.6" fill="#3a2a1c"/><circle cx="69" cy="50" r="2.6" fill="#3a2a1c"/>' +
      '<path d="M55 60 q5 4 10 0" stroke="#b3714a" stroke-width="2" fill="none" stroke-linecap="round"/>' +
      headwear;
  }

  /* ---------- كتالوج العناصر ---------- */
  var ITEMS = {
    'palm-big': {
      cat: 'nakhlah', name: 'نخلة كبيرة', kind: 'floor', w: 190, h: 330, def: [0.5, 0.46],
      svg: function () { return palmArt(); }
    },
    'palm-small': {
      cat: 'nakhlah', name: 'نخلة صغيرة', kind: 'floor', w: 110, h: 190, def: [0.78, 0.6],
      svg: function () { return palmArt(); }
    },
    'fronds': {
      cat: 'nakhlah', name: 'جريد على الأرض', kind: 'flat', aw: 0.34, bw: 0.24, def: [0.62, 0.34],
      svg: function () {
        return rep(4, function (i) {
          return '<g transform="translate(' + (50 + i * 26) + ',' + (60 + (i % 2) * 34) + ') rotate(' + (i * 24 - 20) + ')">' +
            '<path d="M0 0 q26 -12 52 0 q-26 12 -52 0z" fill="' + (i % 2 ? '#2c6d51' : '#1f5d4c') + '"/>' +
            '<path d="M0 0 h52" stroke="#173f31" stroke-width="1.4"/></g>';
        });
      }
    },
    'palm-pot': {
      cat: 'nakhlah', name: 'نخلة في حوض', kind: 'floor', w: 120, h: 200, def: [0.22, 0.4],
      svg: function () {
        return '<path d="M36 196 h48 l-8 -30 h-32z" fill="#b06a3f"/>' +
          '<path d="M36 196 h48 l-2 -8 h-44z" fill="#c98253"/>' +
          '<g transform="translate(0,-8) scale(0.62) translate(24,0)">' + palmArt() + '</g>';
      }
    },

    'sheep': {
      cat: 'animals', name: 'خروف العيد', kind: 'floor', w: 122, h: 108, def: [0.68, 0.72],
      svg: sheepArt
    },
    'camel': {
      cat: 'animals', name: 'جمل', kind: 'floor', w: 160, h: 138, def: [0.26, 0.32],
      svg: camelArt
    },
    'dove': {
      cat: 'animals', name: 'حمامة', kind: 'floor', w: 90, h: 80, def: [0.62, 0.32],
      svg: doveArt
    },
    'cat': {
      cat: 'animals', name: 'قطة', kind: 'floor', w: 100, h: 110, def: [0.2, 0.62],
      svg: catArt
    },

    'rug-big': {
      cat: 'rugs', name: 'سجادة كبيرة', kind: 'flat', aw: 0.62, bw: 0.52, def: [0.5, 0.52],
      svg: rugBigArt
    },
    'rug-runner': {
      cat: 'rugs', name: 'سجادة صغيرة', kind: 'flat', aw: 0.56, bw: 0.24, def: [0.5, 0.28],
      svg: rugSmallArt
    },
    'kilim': {
      cat: 'rugs', name: 'كليم ملوّن', kind: 'flat', aw: 0.44, bw: 0.42, def: [0.3, 0.7],
      svg: kilimArt
    },
    'cushion': {
      cat: 'rugs', name: 'تكية قعدة', kind: 'floor', w: 110, h: 90, def: [0.24, 0.28],
      svg: cushionArt
    },

    'lantern-big': {
      cat: 'lanterns', name: 'فانوس كبير', kind: 'floor', w: 100, h: 200, def: [0.16, 0.5],
      svg: function () { return lanternArt(true); }
    },
    'lantern-small': {
      cat: 'lanterns', name: 'فانوس صغير', kind: 'floor', w: 72, h: 130, def: [0.78, 0.62],
      svg: function () { return lanternArt(false); }
    },
    'lantern-hang': {
      cat: 'lanterns', name: 'فانوس معلّق', kind: 'wall', w: 72, h: 150, def: ['R', 0.45, 0.62],
      svg: lanternHangArt
    },
    'lantern-stand': {
      cat: 'lanterns', name: 'فانوس أرضي', kind: 'floor', w: 68, h: 200, def: [0.82, 0.4],
      svg: lanternFloorArt
    },

    'lights': {
      cat: 'lights', name: 'سلسلة أنوار', kind: 'overlay', def: null,
      svg: lightsStringArt
    },
    'crescent': {
      cat: 'lights', name: 'هلال مضيء', kind: 'wall', w: 92, h: 92, def: ['L', 0.22, 0.5],
      svg: crescentArt
    },
    'stars': {
      cat: 'lights', name: 'نجوم معلّقة', kind: 'wall', w: 100, h: 150, def: ['R', 0.72, 0.6],
      svg: starsArt
    },

    'bunting': {
      cat: 'eid', name: 'زينة ملوّنة', kind: 'overlay', def: null,
      svg: buntingArt
    },
    'sign': {
      cat: 'eid', name: 'لوحة «عيد مبارك»', kind: 'wall', w: 170, h: 100, def: ['L', 0.52, 0.5],
      svg: signArt
    },
    'balloons': {
      cat: 'eid', name: 'بالونات', kind: 'wall', w: 110, h: 170, def: ['R', 0.2, 0.42],
      svg: balloonsArt
    },
    'kahk': {
      cat: 'eid', name: 'طبق كحك', kind: 'floor', w: 120, h: 70, def: [0.36, 0.82],
      svg: function () { return plateArt('kahk'); }
    },
    'dates': {
      cat: 'eid', name: 'طبق بلح', kind: 'floor', w: 120, h: 70, def: [0.66, 0.84],
      svg: function () { return plateArt('dates'); }
    },
    'yameesh': {
      cat: 'eid', name: 'ياميش', kind: 'floor', w: 120, h: 70, def: [0.8, 0.8],
      svg: function () { return plateArt('yameesh'); }
    },
    'present': {
      cat: 'eid', name: 'علبة هدية', kind: 'floor', w: 90, h: 90, def: [0.72, 0.56],
      svg: presentArt
    },
    'pot': {
      cat: 'eid', name: 'أصيص زرع', kind: 'floor', w: 90, h: 110, def: [0.2, 0.82],
      svg: potArt
    },
    'letter-wall': {
      cat: 'eid', name: 'رسالة على الحيطة', kind: 'wall', w: 100, h: 76, def: ['R', 0.62, 0.5],
      svg: letterWallArt
    },
    'letter-tree': {
      cat: 'eid', name: 'رسالة على النخلة', kind: 'floor', w: 70, h: 70, def: [0.5, 0.5],
      svg: letterTreeArt
    },
    'dates-note': {
      cat: 'eid', name: 'بلح ومعاه ورقة', kind: 'floor', w: 120, h: 80, def: [0.44, 0.66],
      svg: datesNoteArt
    }
  };

  var CATS = [
    { id: 'nakhlah', name: 'نخلة' },
    { id: 'animals', name: 'حيوانات' },
    { id: 'rugs', name: 'سجاد' },
    { id: 'lanterns', name: 'فوانيس' },
    { id: 'lights', name: 'إضاءة' },
    { id: 'eid', name: 'حاجات العيد' }
  ];

  var CAT_ICON = {
    nakhlah: '<svg viewBox="0 0 32 32"><path d="M16 29V16" stroke="#8b5e34" stroke-width="3.4" stroke-linecap="round"/><path d="M16 17C10 8 3 9 1 12c5 1 9 4 15 5zm0 0c6-9 13-8 15-5-5 1-9 4-15 5zm0-2c0-7 4-11 8-12-3 5-3 9-8 12zm0 0c0-7-4-11-8-12 3 5 3 9 8 12z" fill="#1f5d4c"/></svg>',
    animals: '<svg viewBox="0 0 32 32"><circle cx="13" cy="14" r="7" fill="#faf7ef" stroke="#ddd4c0" stroke-width="1.4"/><circle cx="21" cy="13" r="7" fill="#fdfbf4" stroke="#ddd4c0" stroke-width="1.4"/><circle cx="17" cy="19" r="6" fill="#f6f2e6" stroke="#ddd4c0" stroke-width="1.4"/><ellipse cx="8" cy="20" rx="4.6" ry="4" fill="#2f2a26"/><path d="M12 26v4M20 26v4" stroke="#3a332c" stroke-width="2.4"/></svg>',
    rugs: '<svg viewBox="0 0 32 32"><rect x="3" y="7" width="26" height="18" rx="2" fill="#7b1f1c"/><rect x="6" y="10" width="20" height="12" fill="none" stroke="#e8c87a" stroke-width="1.6"/><path d="M16 12l4 4-4 4-4-4z" fill="#2b6ba8"/></svg>',
    lanterns: '<svg viewBox="0 0 32 32"><path d="M16 3v4" stroke="#8a6a2a" stroke-width="2"/><path d="M10 8h12l-2 4H12z" fill="#c9962f"/><path d="M11 12h10l-1 12H12z" fill="#e0b04a"/><path d="M14 14h4v8h-4z" fill="#ffe6a8"/><path d="M12 24h8l-1 3h-6z" fill="#8a6a2a"/></svg>',
    lights: '<svg viewBox="0 0 32 32"><path d="M4 8q12 12 24 0" stroke="#cbb88e" stroke-width="1.6" fill="none"/><circle cx="8" cy="13" r="3" fill="#ffe9b0"/><circle cx="16" cy="17" r="3" fill="#ffe9b0"/><circle cx="24" cy="13" r="3" fill="#ffe9b0"/></svg>',
    eid: '<svg viewBox="0 0 32 32"><rect x="5" y="12" width="22" height="16" rx="2" fill="#b23b32"/><rect x="4" y="8" width="24" height="6" rx="2" fill="#c9483c"/><rect x="14" y="8" width="4" height="20" fill="#d8a63c"/><path d="M16 8q-6-6-8-2 0 3 8 2zm0 0q6-6 8-2 0 3-8 2z" fill="#d8a63c"/></svg>'
  };

  global.EidArt = {
    ITEMS: ITEMS,
    CATS: CATS,
    CAT_ICON: CAT_ICON,
    box: box,
    kid: kidArt
  };
})(window);
