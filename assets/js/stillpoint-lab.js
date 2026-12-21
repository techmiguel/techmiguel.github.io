/* Stillpoint lab: the page.
 *
 * Everything the firmware reports here (detections, tracks, network probabilities,
 * fall decisions, the range-Doppler map, the 66-byte records, the Matter outputs)
 * is read from assets/stillpoint/chain.wasm, the firmware's own C compiled to
 * WebAssembly, running in a worker (stillpoint-worker.js) on frames from the
 * simulator port (stillpoint-sim.js). This file only draws it and sends what you
 * do in the free room to the simulator. */
(function () {
  'use strict';
  var root = document.getElementById('stillpoint-lab');
  if (!root) return;

  function $(s) { return root.querySelector(s); }
  var el = {
    status: $('.js-sl-status'), statusText: $('.js-sl-status-text'), scenes: $('.js-sl-scenes'), brief: $('.js-sl-brief'),
    room: $('.js-sl-room'), live: $('.js-sl-live'), who: $('.js-sl-who'), matter: $('.js-sl-matter'), people: $('.js-sl-people'),
    play: $('.js-sl-play'), restart: $('.js-sl-restart'), speed: $('.js-sl-speed'), clock: $('.js-sl-clock'),
    tl: $('.js-sl-timeline'), scrub: $('.js-sl-scrub'), log: $('.js-sl-log'), rd: $('.js-sl-rd'),
    rec: $('.js-sl-rec'), recWho: $('.js-sl-recwho'), recFields: $('.js-sl-recfields'), stats: $('.js-sl-stats')
  };
  var M = {};
  el.matter.querySelectorAll('[data-m]').forEach(function (d) { M[d.getAttribute('data-m')] = d; });

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var css = getComputedStyle(document.documentElement);
  function tok(n, d) { return (css.getPropertyValue(n) || d).trim() || d; }
  var C = {
    acc: tok('--accent', '#00e5ff'), acc2: tok('--accent2', '#ff2a6d'), text: tok('--text', '#d4d7dd'),
    muted: tok('--muted', '#7a808c'), line: tok('--line', '#1f232b'), mono: tok('--mono', 'monospace'),
    green: '#a8e6a1', amber: '#ffc857', violet: '#b48cff', blue: '#6ea8ff'
  };
  var POSTURE = ['uncertain', 'standing', 'sitting', 'lying'];
  var POSTURE_C = ['#4a505c', C.acc, C.blue, C.violet];
  var FALL = ['none', 'suspected', 'confirmed', 'uncertain'];
  var FALL_C = [null, C.amber, C.acc2, C.acc2];
  var STATE = ['tentative', 'moving', 'still', 'occluded', 'interferer'];
  var LETTERS = 'ABC';
  var SCALE = [1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 100, 100, 1, 100, 100, 1000, 100, 1000, 1, 10, 1, 1000];
  var FIELD = ['x', 'y', 'z_centroid', 'z_max', 'z_min', 'z_std', 'xy_extent', 'vx', 'vy', 'vz', 'vr_mean', 'vr_std',
    'e_approach_db', 'e_recede_db', 'n_points', 'power_db', 'micro_db', 'breath_hz', 'breath_snr_db', 'range', 'state',
    'still_s', 'occluded', 'quality'];

  var META = {
    free: { label: 'your room', brief: 'Your room: tap the floor to walk there, then sit, lie down or fall. Add people, a fan or a mirror and see what the firmware makes of them.' },
    fall: { label: 'a fall', brief: 'A person and a room the model never saw in training. Walks in, falls at 5.0 s and stays on the floor.' },
    bed: { label: 'into bed', brief: 'Same person, same room: sits on the bed and lies down. Lying, but 0.7 m up, so it must not be a fall.', bed: [-0.55, 1.35, -0.85, 0.05] },
    crouch: { label: 'a crouch', brief: 'Crouches to pick something up, stands again and walks away: the movement most often mistaken for a fall.' },
    occlusion: { label: 'hidden', brief: 'B sits perfectly still. A walks in, stands between B and the sensor for 12 s, then leaves.', chair: [0.7, 0.0], letters: 'BA' },
    fan_empty: { label: 'a fan', brief: 'Nobody in the room, only a fan turning four times a second.' },
    mirror: { label: 'a mirror', brief: 'One person walks next to a mirrored wardrobe on the right wall, which sends back a second, fainter person.' }
  };
  var ORDER = ['free', 'fall', 'bed', 'crouch', 'occlusion', 'fan_empty', 'mirror'];
  var FREE = {
    name: 'free', duration_s: 0, seed: 7, noise_std: 2e-3,
    room: { mount_h: 2.6, x_min: -2, x_max: 2, y_min: -2, y_max: 2, exits: [[1.6, 2.0, -0.5, 0.5]], exclusions: [] },
    people: [{ keys: [[0, 2.6, 0.2, 'standing'], [2.6, 0.4, 0.6, 'standing']], height: 1.75, breath_hz: 0.25, rcs: 1.0 }],
    fans: [], clutter: [[-1.5, 1.2, 0.75, 4.0], [1.2, -1.4, 0.45, 3.0], [0, 0, 0, 2.0]], mirror_wall_x: null
  };

  /* ---- state ------------------------------------------------------------------ */
  var worker = null, scenes = {}, build = null, sc = null, meta = null, isLive = false, gen = 0;
  var frames = [], total = 0, done = false, cur = 0, playing = false, speed = 1, pending = false, lastReq = 0;
  var events = [], prev = null, selected = 0, selTrack = null, visible = true, started = false, liveTarget = null;
  var LIVE_KEEP = 600;

  function setStatus(text, cls) {
    el.status.className = 'ww-status js-sl-status' + (cls ? ' ' + cls : '');
    el.statusText.textContent = text;
  }

  /* ---- canvases ------------------------------------------------------------------ */
  var dpr = 1, RW = 300, TW = 300, TH = 120, DW = 300, DH = 150;
  function fit() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    RW = Math.max(240, Math.round(el.room.getBoundingClientRect().width));
    el.room.width = RW * dpr; el.room.height = RW * dpr; el.room.style.height = RW + 'px';
    TW = Math.max(240, Math.round(el.tl.getBoundingClientRect().width));
    TH = TW < 520 ? 104 : 118;
    el.tl.width = TW * dpr; el.tl.height = TH * dpr; el.tl.style.height = TH + 'px';
    DW = Math.max(200, Math.round(el.rd.getBoundingClientRect().width));
    DH = Math.round(Math.min(190, Math.max(140, DW * 0.48)));
    el.rd.width = DW * dpr; el.rd.height = DH * dpr; el.rd.style.height = DH + 'px';
    draw(true);
  }
  function rgba(hex, a) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return hex;
    var n = parseInt(m[1], 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* ---- room view --------------------------------------------------------------- */
  var EXT = 2.45;
  function RP(x, y) { var s = RW / (2 * EXT); return [RW / 2 + x * s, RW / 2 - y * s]; }
  function RS(m) { return m * RW / (2 * EXT); }
  function fromScreen(px, py) { var s = RW / (2 * EXT); return [(px - RW / 2) / s, (RW / 2 - py) / s]; }
  function font(px) { return Math.round(px) + 'px ' + C.mono; }

  function drawRoom(f, tNow) {
    var g = el.room.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, RW, RW);
    if (!sc) return;
    var room = sc.room, fs = Math.max(9, RW / 46);
    // grid
    g.strokeStyle = 'rgba(255,255,255,.035)'; g.lineWidth = 1;
    for (var v = -2.5; v <= 2.51; v += 0.5) {
      var a = RP(v, -EXT), b = RP(v, EXT), c = RP(-EXT, v), d = RP(EXT, v);
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.moveTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.stroke();
    }
    // exits, walls
    var p0 = RP(room.x_min, room.y_max), p1 = RP(room.x_max, room.y_min);
    g.fillStyle = 'rgba(255,255,255,.018)'; g.fillRect(p0[0], p0[1], p1[0] - p0[0], p1[1] - p0[1]);
    g.strokeStyle = 'rgba(212,215,221,.32)'; g.lineWidth = 2;
    g.beginPath();
    var doors = (room.exits || []).filter(function (e) { return e[1] >= room.x_max - 1e-6; });
    var wx = p1[0];
    g.moveTo(wx, p0[1]);
    doors.forEach(function (e) { var q = RP(room.x_max, e[3]), r = RP(room.x_max, e[2]); g.lineTo(wx, q[1]); g.moveTo(wx, r[1]); });
    g.lineTo(wx, p1[1]); g.lineTo(p0[0], p1[1]); g.lineTo(p0[0], p0[1]); g.lineTo(wx, p0[1]);
    g.stroke();
    (room.exits || []).forEach(function (e) {
      var q0 = RP(e[0] - 0.3, e[3] + 0.3), q1 = RP(e[1] + 0.3, e[2] - 0.3);
      g.fillStyle = 'rgba(0,229,255,.035)'; g.fillRect(q0[0], q0[1], q1[0] - q0[0], q1[1] - q0[1]);
      var dm = RP(room.x_max, (e[2] + e[3]) / 2);
      g.font = font(fs * 0.9); g.fillStyle = C.muted; g.textAlign = 'left';
      g.fillText('door', dm[0] + 5, dm[1] + fs * 0.35);
    });
    // furniture
    if (meta.bed) { var bb = meta.bed, b0 = RP(bb[0], bb[3]), b1 = RP(bb[1], bb[2]); g.strokeStyle = 'rgba(212,215,221,.18)'; g.lineWidth = 1; g.strokeRect(b0[0], b0[1], b1[0] - b0[0], b1[1] - b0[1]); g.font = font(fs * 0.9); g.fillStyle = C.muted; g.textAlign = 'left'; g.fillText('bed, 0.6 m high', b0[0] + 4, b1[1] - 5); }
    if (meta.chair) { var ch = RP(meta.chair[0] + 0.25, meta.chair[1]); g.strokeStyle = 'rgba(212,215,221,.18)'; g.strokeRect(ch[0] - RS(0.3), ch[1] - RS(0.3), RS(0.6), RS(0.6)); }
    (sc.clutter || []).forEach(function (cl) {
      if (Math.hypot(cl[0], cl[1]) < 0.05) return;
      var q = RP(cl[0], cl[1]); g.fillStyle = 'rgba(212,215,221,.16)'; g.fillRect(q[0] - RS(0.12), q[1] - RS(0.12), RS(0.24), RS(0.24));
    });
    // mirror
    var mirror = f ? f.mirror : sc.mirror_wall_x;
    if (mirror != null) {
      var m0 = RP(mirror, room.y_max), m1 = RP(mirror, room.y_min);
      g.strokeStyle = rgba(C.blue, 0.75); g.lineWidth = 4;
      g.beginPath(); g.moveTo(m0[0] - 2, m0[1] + RS(0.4)); g.lineTo(m1[0] - 2, m1[1] - RS(0.4)); g.stroke();
      g.font = font(fs * 0.9); g.fillStyle = C.blue; g.textAlign = 'right'; g.fillText('mirror', m0[0] - 8, m0[1] + RS(0.4) + fs);
    }
    // fan
    var fans = f ? (f.fan ? (sc.fans && sc.fans.length ? sc.fans : [{ x: -1.2, y: 0.8, rps: 4 }]) : []) : (sc.fans || []);
    fans.forEach(function (fn) {
      var q = RP(fn.x, fn.y), ang = reduce ? 0 : 2 * Math.PI * (fn.rps || 4) * tNow * 0.25;
      g.strokeStyle = 'rgba(212,215,221,.55)'; g.lineWidth = 2;
      for (var k = 0; k < 3; k++) {
        var aa = ang + k * 2.094;
        g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] + Math.cos(aa) * RS(0.18), q[1] + Math.sin(aa) * RS(0.18)); g.stroke();
      }
      g.font = font(fs * 0.9); g.fillStyle = C.muted; g.textAlign = 'center'; g.fillText('fan', q[0], q[1] + RS(0.18) + fs * 1.1);
    });
    // learned interference zones
    if (f) f.learned.forEach(function (b) {
      var q0 = RP(b[0], b[3]), q1 = RP(b[1], b[2]);
      g.save(); g.beginPath(); g.rect(q0[0], q0[1], q1[0] - q0[0], q1[1] - q0[1]); g.clip();
      g.strokeStyle = 'rgba(122,128,140,.35)'; g.lineWidth = 1;
      for (var s = -RW; s < RW; s += 6) { g.beginPath(); g.moveTo(q0[0] + s, q0[1]); g.lineTo(q0[0] + s + (q1[1] - q0[1]), q1[1]); g.stroke(); }
      g.restore();
      g.strokeStyle = 'rgba(122,128,140,.6)'; g.strokeRect(q0[0], q0[1], q1[0] - q0[0], q1[1] - q0[1]);
    });
    // sensor
    var sp = RP(0, 0);
    g.strokeStyle = rgba(C.acc, 0.5); g.lineWidth = 1; g.strokeRect(sp[0] - 4, sp[1] - 4, 8, 8);
    g.font = font(fs * 0.85); g.fillStyle = rgba(C.acc, 0.5); g.textAlign = 'center';
    g.fillText('sensor, ' + room.mount_h.toFixed(1) + ' m up', sp[0], RP(0, room.y_min)[1] - 6);
    g.strokeStyle = rgba(C.acc, 0.12); g.setLineDash([2, 4]); g.beginPath(); g.moveTo(sp[0], sp[1] + 6); g.lineTo(sp[0], RP(0, room.y_min)[1] - 6 - fs); g.stroke(); g.setLineDash([]);
    if (!f) return;

    // the people, as the simulator moves them (truth)
    f.truth.forEach(function (p, i) {
      drawBody(g, p, false, (meta.letters || LETTERS)[i], fs);
      if (mirror != null && p.x < mirror) drawBody(g, { x: 2 * mirror - p.x, y: p.y, heading: Math.PI - p.heading, posture: p.posture }, true, '', fs);
    });
    if (isLive && liveTarget && tNow - liveTarget.t < 1.2) {
      var lt = RP(liveTarget.x, liveTarget.y), rr = RS(0.12) + RS(0.2) * (tNow - liveTarget.t);
      g.strokeStyle = rgba(C.acc, Math.max(0, 1 - (tNow - liveTarget.t))); g.lineWidth = 1.5;
      g.beginPath(); g.arc(lt[0], lt[1], rr, 0, 7); g.stroke();
    }
    // detections, as the DSP hands them to the tracker
    f.dets.forEach(function (d) {
      var q = RP(d.x, d.y);
      if (d.micro) {
        g.strokeStyle = rgba(C.green, 0.9); g.lineWidth = 1.5;
        g.beginPath(); g.arc(q[0], q[1], 5, 0, 7); g.stroke();
      } else {
        var a = Math.max(0.25, Math.min(1, (d.power + 10) / 40));
        g.fillStyle = rgba(C.acc, a); g.beginPath(); g.arc(q[0], q[1], 2.2, 0, 7); g.fill();
      }
    });
    // tracks
    var placed = [];
    f.tracks.forEach(function (t) {
      var q = RP(t.x, t.y), r = RS(0.34), col = C.acc, dash = [];
      if (!t.confirmed) { col = C.muted; dash = [2, 3]; }
      else if (t.state === 4) col = C.muted;
      else if (t.state === 3) { dash = [5, 4]; }
      else if (t.hasBreath && t.state === 2) col = C.green;
      var fall = t.published ? t.fall : 0;
      if (fall) {
        var pulse = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(tNow * 6);
        g.fillStyle = rgba(FALL_C[fall], fall === 1 ? 0.12 : 0.12 + 0.15 * pulse);
        g.beginPath(); g.arc(q[0], q[1], r * 1.5, 0, 7); g.fill();
        col = FALL_C[fall];
        if (fall === 3) dash = [4, 3];
      }
      g.setLineDash(dash); g.strokeStyle = col; g.lineWidth = t.id === selTrack ? 2.5 : 1.6;
      g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.stroke(); g.setLineDash([]);
      if (t.state === 4) { g.beginPath(); g.moveTo(q[0] - r * 0.6, q[1] - r * 0.6); g.lineTo(q[0] + r * 0.6, q[1] + r * 0.6); g.moveTo(q[0] + r * 0.6, q[1] - r * 0.6); g.lineTo(q[0] - r * 0.6, q[1] + r * 0.6); g.stroke(); }
      if (t.confirmed && (Math.abs(t.vx) + Math.abs(t.vy)) > 0.15) {
        g.strokeStyle = rgba(col, 0.7); g.lineWidth = 1;
        g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] + RS(t.vx * 0.6), q[1] - RS(t.vy * 0.6)); g.stroke();
      }
      g.font = font(fs); g.textAlign = 'left'; g.fillStyle = col;
      var lab = '#' + t.id + ' ' + (!t.confirmed ? 'tentative' : t.state === 4 ? 'interferer' : t.state === 3 ? 'hidden, kept' : (t.published ? POSTURE[t.posture] : STATE[t.state]));
      if (fall) lab += ' · fall ' + FALL[fall];
      var lw = g.measureText(lab).width, lx = q[0] + r + 4, ly = q[1] - r * 0.4;
      if (lx + lw > RW - 2) {
        if (q[0] - r - 4 - lw >= 2) { g.textAlign = 'right'; lx = q[0] - r - 4; }
        else { g.textAlign = 'left'; lx = Math.max(2, Math.min(RW - 2 - lw, q[0] - lw / 2)); ly = q[1] - r - 6; }
      }
      var x0 = g.textAlign === 'right' ? lx - lw : lx;
      for (var tries = 0; tries < 6 && placed.some(function (b) { return x0 < b[0] + b[2] && b[0] < x0 + lw && Math.abs(b[1] - ly) < fs * 1.15; }); tries++) ly += fs * 1.2;
      placed.push([x0, ly, lw]);
      g.fillText(lab, lx, ly);
    });
  }

  function drawBody(g, p, ghost, letter, fs) {
    var q = RP(p.x, p.y), col = ghost ? 'rgba(110,168,255,.28)' : 'rgba(212,215,221,.42)';
    g.save(); g.translate(q[0], q[1]); g.rotate(-(p.heading || 0));
    g.fillStyle = ghost ? 'rgba(110,168,255,.06)' : 'rgba(212,215,221,.07)'; g.strokeStyle = col; g.lineWidth = 1.2;
    if (ghost) g.setLineDash([3, 3]);
    g.beginPath();
    if (p.posture.indexOf('lying') === 0) {
      var L = RS(0.85), w = RS(0.17);
      g.moveTo(-L, -w); g.lineTo(L, -w); g.arc(L, 0, w, -Math.PI / 2, Math.PI / 2); g.lineTo(-L, w); g.arc(-L, 0, w, Math.PI / 2, 3 * Math.PI / 2);
      g.fill(); g.stroke(); g.beginPath(); g.arc(-L, 0, RS(0.11), 0, 7); g.stroke();
    } else if (p.posture === 'sitting') {
      g.arc(0, 0, RS(0.2), 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.rect(RS(0.12), -RS(0.15), RS(0.42), RS(0.3)); g.stroke();
    } else {
      g.arc(0, 0, RS(0.22), 0, 7); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 0, RS(0.1), 0, 7); g.stroke();
    }
    g.restore();
    if (letter) {
      g.font = font(fs * 0.95); g.fillStyle = 'rgba(212,215,221,.6)'; g.textAlign = 'center';
      g.fillText(letter + (p.label === 'fall' ? ' falling' : ''), q[0], q[1] + RS(0.34) + fs * 1.15);
    }
  }

  /* ---- range-Doppler ----------------------------------------------------------- */
  var LUT = (function () {
    var lut = [], stops = [[0, [10, 11, 14]], [0.35, [8, 60, 80]], [0.65, [0, 229, 255]], [1, [240, 252, 255]]];
    for (var i = 0; i < 256; i++) {
      var v = i / 255, s = 0;
      while (s < stops.length - 2 && v > stops[s + 1][0]) s++;
      var a = stops[s], b = stops[s + 1], f = (v - a[0]) / (b[0] - a[0]);
      lut.push([0, 1, 2].map(function (k) { return Math.round(a[1][k] + (b[1][k] - a[1][k]) * f); }));
    }
    return lut;
  })();
  var rdOff = document.createElement('canvas');
  function drawRD(f) {
    var g = el.rd.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, DW, DH);
    if (!f) return;
    var K = f.kmax + 1, L = 30, B = 18, T = 4, R = 6, w = DW - L - R, h = DH - B - T;
    rdOff.width = K; rdOff.height = 32;
    var octx = rdOff.getContext('2d'), img = octx.createImageData(K, 32);
    for (var c = 0; c < 32; c++) {
      for (var k = 0; k < K; k++) {
        var v = f.rd[c * K + k], o = ((31 - c) * K + k) * 4, col = LUT[v];
        img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    g.imageSmoothingEnabled = false;
    g.drawImage(rdOff, L, T, w, h);
    var cw = w / K, chh = h / 32, rr = 0.11992, vres = 0.21857;
    // zero-Doppler row
    var zy = T + (31 - 16) * chh;
    g.fillStyle = 'rgba(10,11,14,.55)'; g.fillRect(L, zy, w, chh);
    g.strokeStyle = 'rgba(168,230,161,.35)'; g.lineWidth = 1; g.strokeRect(L + 0.5, zy + 0.5, w - 1, chh - 1);
    // detections
    f.dets.forEach(function (d) {
      if (d.micro) {
        var x = L + (d.r / rr + 0.5) * cw;
        g.strokeStyle = C.green; g.beginPath(); g.arc(x, zy + chh / 2, 4, 0, 7); g.stroke();
      } else {
        var xx = L + (d.r / rr + 0.5) * cw, yy = T + (31 - (Math.round(d.vr / vres) + 16) + 0.5) * chh;
        g.strokeStyle = C.acc2; g.lineWidth = 1.2; g.beginPath(); g.arc(xx, yy, 3.5, 0, 7); g.stroke();
      }
    });
    // axes
    g.font = font(9.5); g.fillStyle = C.muted; g.textAlign = 'center';
    for (var m = 0; m <= 4; m++) { var x = L + (m / rr + 0.5) * cw; if (x < L + w) { g.fillText(m + (m === 4 ? ' m' : ''), x, DH - 5); g.fillRect(x, T + h, 1, 3); } }
    g.textAlign = 'right';
    [-3, 0, 3].forEach(function (vv) { var y = T + (31 - (vv / vres + 16) + 0.5) * chh; g.fillText((vv > 0 ? '+' : '') + vv, L - 5, y + 3); });
    g.save(); g.translate(9, T + h / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.fillText('m/s', 0, 0); g.restore();
  }

  /* ---- timeline ------------------------------------------------------------------- */
  function drawTL() {
    var g = el.tl.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, TW, TH);
    if (!frames.length && !total) return;
    var L = 56, R = 6, w = TW - L - R, fs = 9.5;
    var n0, n1;
    if (isLive) { n1 = Math.max(frames.length ? frames[frames.length - 1].i + 1 : 0, 300); n0 = n1 - 300; } else { n0 = 0; n1 = total; }
    function X(i) { return L + (i - n0) / (n1 - n0) * w; }
    var yP = 6, hP = TH * 0.42, yF = yP + hP + 8, hF = 10, yQ = yF + hF + 6, hQ = 10, yT = yQ + hQ + 3;
    g.font = font(fs); g.fillStyle = C.muted; g.textAlign = 'right';
    g.fillText('people', L - 8, yP + hP / 2 + 3);
    g.fillText('fall', L - 8, yF + hF - 1);
    g.fillText('posture', L - 8, yQ + hQ - 1);
    g.fillStyle = 'rgba(255,255,255,.03)'; g.fillRect(L, yP, w, hP);
    g.strokeStyle = 'rgba(255,255,255,.05)';
    for (var c = 1; c <= 3; c++) { var y = yP + hP - c / 3.4 * hP; g.beginPath(); g.moveTo(L, y); g.lineTo(L + w, y); g.stroke(); }
    if (!isLive && !done && frames.length < total) {
      g.fillStyle = 'rgba(255,255,255,.025)'; g.fillRect(X(frames.length), yP, L + w - X(frames.length), yQ + hQ - yP);
    }
    var base = isLive ? (frames.length ? frames[0].i : 0) : 0;
    function Y(v) { return yP + hP - Math.min(v, 3.3) / 3.4 * hP; }
    function stepLine(get, col, lw, dash) {
      g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash || []); g.beginPath();
      var first = true;
      for (var j = 0; j < frames.length; j++) {
        var fr = frames[j]; if (fr.i < n0) continue;
        var x = X(fr.i), y = Y(get(fr));
        if (first) { g.moveTo(x, y); first = false; } else g.lineTo(x, y);
        g.lineTo(X(fr.i + 1), y);
      }
      g.stroke(); g.setLineDash([]);
    }
    stepLine(function (fr) { return fr.truth.filter(function (p) { return p.inside; }).length; }, 'rgba(212,215,221,.45)', 3);
    stepLine(function (fr) { return fr.count; }, C.acc, 1.3);
    for (var j = 0; j < frames.length; j++) {
      var fr = frames[j]; if (fr.i < n0) continue;
      var x0 = X(fr.i), x1 = X(fr.i + 1) + 0.5;
      if (fr.worstFall) { g.fillStyle = rgba(FALL_C[fr.worstFall], fr.worstFall === 3 ? 0.5 : 0.9); g.fillRect(x0, yF, x1 - x0, hF); }
      var p = firstPerson(fr);
      if (p) { g.fillStyle = POSTURE_C[p.posture]; g.globalAlpha = p.posture ? 0.85 : 0.6; g.fillRect(x0, yQ, x1 - x0, hQ); g.globalAlpha = 1; }
      var tp = fr.truth[0];
      if (tp && tp.inside) {
        var lab = tp.label, ci = lab === 'fall' ? -1 : POSTURE.indexOf(lab);
        g.fillStyle = ci < 0 ? C.acc2 : rgba(POSTURE_C[ci], 0.5); g.fillRect(x0, yT, x1 - x0, 2);
      }
    }
    g.strokeStyle = 'rgba(255,255,255,.06)'; g.strokeRect(L + 0.5, yF + 0.5, w - 1, hF - 1); g.strokeRect(L + 0.5, yQ + 0.5, w - 1, hQ - 1);
    // seconds
    g.fillStyle = C.muted; g.textAlign = 'center'; g.font = font(fs);
    var span = (n1 - n0) / 10, stepS = span > 45 ? 10 : 5;
    for (var s = Math.ceil(n0 / 10 / stepS) * stepS; s <= n1 / 10; s += stepS) { var xs = X(s * 10); if (xs > L + 8 && xs < L + w - 8) g.fillText(s + ' s', xs, TH - 2); }
    // playhead
    var f = currentFrame();
    if (f) { var xp = X(f.i + 0.5); g.fillStyle = C.text; g.fillRect(xp - 0.5, yP - 2, 1.2, yT + 4 - yP); }
    void base;
  }
  function firstPerson(fr) {
    var best = null;
    fr.tracks.forEach(function (t) { if (t.published && (!best || t.id === selTrack || (best.id !== selTrack && t.id < best.id))) best = t; });
    return best;
  }

  /* ---- side panel, record, log ---------------------------------------------------- */
  function setDD(k, txt, cls) { var d = M[k]; if (d.textContent !== txt) d.textContent = txt; d.className = cls || ''; }
  function drawPanel(f) {
    if (!f) return;
    setDD('occ', f.occupied ? 'occupied' : 'unoccupied', f.occupied ? 'is-on' : '');
    setDD('count', String(f.count));
    setDD('alarm', f.fallAlarm ? 'true' : 'false', f.fallAlarm ? 'is-alarm' : '');
    setDD('unc', f.uncertain ? 'true' : 'false', f.uncertain ? 'is-warn' : '');
    setDD('fall', FALL[f.worstFall], f.worstFall === 1 ? 'is-warn' : f.worstFall ? 'is-alarm' : '');
    var ppl = f.tracks.filter(function (t) { return t.published; });
    if (selTrack == null || !ppl.some(function (t) { return t.id === selTrack; })) selTrack = ppl.length ? ppl[0].id : null;
    var html = '';
    ppl.slice(0, 3).forEach(function (t) {
      var fallCls = t.fall ? ' is-fall-' + t.fall : '';
      var probs = t.hasResult ? t.probs : [0, 0, 0, 0];
      var bars = ['stand', 'sit', 'lie', 'fall'].map(function (n, k) {
        return '<span class="sl-bar' + (k === 3 ? ' is-fallbar' : '') + '"><b>' + n + '</b><i style="width:' + (100 * probs[k]).toFixed(0) + '%"></i><em>' + (t.hasResult ? probs[k].toFixed(2) : '—') + '</em></span>';
      }).join('');
      var dec = '';
      if (t.fall === 1) {
        var el2 = Math.max(0, f.t * 1000 - t.tSuspMs) / 1000;
        dec = '<span class="sl-dec">confirms after 4 s on the floor and still: ' + Math.min(el2, 4).toFixed(1) + ' / 4.0 s · z ' + t.z.toFixed(2) + ' m ' + (t.z < 0.55 ? '✓' : '✗') + '</span>';
      } else if (t.fall === 2 || t.fall === 3) {
        dec = '<span class="sl-dec">' + (t.fall === 2 ? 'confirmed' : 'could not be verified, so reported') + ' · clears after 5 s up</span>';
      }
      var steps = [1, 2, 3].map(function (k) { return '<span class="sl-step' + (t.fall === k ? ' is-on' : '') + '">' + FALL[k] + '</span>'; }).join('<span class="sl-arrow">›</span>');
      html += '<li class="sl-card' + (t.id === selTrack ? ' is-sel' : '') + fallCls + '" data-id="' + t.id + '">' +
        '<p class="sl-card-head"><button type="button" class="sl-id" data-id="' + t.id + '" aria-pressed="' + (t.id === selTrack) + '" title="Show this track\'s record">#' + t.id + '</button><span class="sl-post" style="color:' + POSTURE_C[t.posture] + '">' + POSTURE[t.posture] + '</span>' +
        (!t.evaluated ? '<span class="sl-conf">window ' + t.window + '/20</span>' : t.posture ? '<span class="sl-conf">' + t.conf.toFixed(2) + '</span>' : '') +
        '<span class="sl-z">z ' + t.z.toFixed(2) + ' m</span></p>' +
        '<div class="sl-bars">' + bars + '</div>' +
        '<p class="sl-fallrow"><span class="sl-mini">fall</span>' + (t.fall ? steps : '<span class="sl-step">none</span>') + '</p>' + dec +
        '<p class="sl-mini sl-breath">' + (t.state === 3 ? (t.occluded ? 'hidden behind someone: kept, not dropped' : 'kept as hidden; no detections of its own this frame') : t.hasBreath ? 'breathing ' + t.breathHz.toFixed(2) + ' Hz, ' + t.breathSnr.toFixed(0) + ' dB over the noise' : t.breathHz > 0 ? 'breathing candidate ' + t.breathHz.toFixed(2) + ' Hz, ' + t.breathSnr.toFixed(0) + ' dB (needs 15)' : 'no breathing seen yet') + '</p>' +
        '</li>';
    });
    if (!ppl.length) html = '<li class="sl-empty">Nobody reported.' + (f.tracks.some(function (t) { return t.state === 4; }) ? ' The moving thing in the room was learned as an interferer.' : '') + '</li>';
    if (el.people.innerHTML !== html) el.people.innerHTML = html;
    drawRecord(f);
  }
  function crc16(b, n) {
    var crc = 0xffff;
    for (var i = 0; i < n; i++) { crc ^= b[i] << 8; for (var k = 0; k < 8; k++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff; }
    return crc;
  }
  function drawRecord(f) {
    var r = f.records.filter(function (x) { return x.id === selTrack; })[0] || f.records[0];
    if (!r) { el.recWho.textContent = 'no track this frame'; el.rec.innerHTML = ''; el.recFields.innerHTML = ''; return; }
    var b = r.bytes, hex = '';
    for (var i = 0; i < b.length; i++) {
      var cls = i < 4 ? 'h' : i < 12 ? 't' : i < 16 ? 'h' : i < 64 ? ((i - 16) >> 1) % 2 ? 'f2' : 'f' : 'c';
      hex += '<span class="sl-b sl-b-' + cls + '">' + (b[i] < 16 ? '0' : '') + b[i].toString(16) + '</span>';
    }
    el.recWho.textContent = 'track #' + r.id + ', frame ' + (b[4] | (b[5] << 8) | (b[6] << 16) | (b[7] << 24));
    el.rec.innerHTML = hex;
    function q(k) { var v = b[16 + 2 * k] | (b[17 + 2 * k] << 8); if (v & 0x8000) v -= 0x10000; return v / SCALE[k]; }
    var crcOk = crc16(b, 64) === (b[64] | (b[65] << 8));
    var rows = [['z centroid', q(2).toFixed(3) + ' m'], ['vz', q(9).toFixed(3) + ' m/s'], ['points', q(14).toFixed(0)], ['still for', q(21).toFixed(1) + ' s'],
      ['breathing', q(17) ? q(17).toFixed(3) + ' Hz' : '—'], ['quality', q(23).toFixed(3)], ['track state', STATE[q(20)] || q(20)], ['occluded flag', q(22) ? 'yes' : 'no'],
      ['CRC-16', '0x' + (b[64] | (b[65] << 8)).toString(16).padStart(4, '0') + (crcOk ? ' ✓' : ' ✗')]];
    el.recFields.innerHTML = rows.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('');
  }

  function addEvents(fr) {
    var tr = {};
    fr.tracks.forEach(function (t) { tr[t.id] = t; });
    function ev(txt, cls) { events.push({ i: fr.i, t: fr.t, text: txt, cls: cls || '' }); }
    var p = prev ? prev.tr : {};
    fr.truth.forEach(function (t, k) {
      var was = prev && prev.truth[k];
      if (t.label === 'fall' && (!was || was.label !== 'fall')) ev((meta.letters || LETTERS)[k] + ' starts to fall (simulator)', 'is-truth');
    });
    Object.keys(tr).forEach(function (id) {
      var a = p[id], b = tr[id];
      if (b.published && (!a || !a.published)) ev('#' + id + ' reported: someone is there');
      if (a && a.published && b.published && a.posture !== b.posture && b.posture) ev('#' + id + ' ' + POSTURE[b.posture] + (b.evaluated ? ' (' + b.conf.toFixed(2) + ')' : ''));
      if (b.confirmed && b.state === 3 && (!a || a.state !== 3)) ev('#' + id + ' hidden behind someone: kept', 'is-info');
      if (b.confirmed && b.state === 4 && (!a || a.state !== 4)) ev('#' + id + ' learned as an interferer: not counted', 'is-info');
      if (b.hasBreath && a && !a.hasBreath && b.published) ev('#' + id + ' breathing found, ' + b.breathHz.toFixed(2) + ' Hz', 'is-ok');
      var fa = a && a.published ? a.fall : 0, fb = b.published ? b.fall : 0;
      if (fa !== fb) {
        if (fb === 1) ev('#' + id + ' fall suspected', 'is-warn');
        else if (fb === 2) ev('#' + id + ' fall confirmed → fall alert', 'is-alarm');
        else if (fb === 3) ev('#' + id + ' fall uncertain → fall alert', 'is-alarm');
        else ev('#' + id + ' fall cleared');
      }
    });
    Object.keys(p).forEach(function (id) { if (p[id].published && (!tr[id] || !tr[id].published)) ev('#' + id + ' no longer reported'); });
    prev = { tr: tr, truth: fr.truth };
  }
  var logKey = '';
  function drawLog(f) {
    if (!f) return;
    var shown = events.filter(function (e) { return e.i <= f.i; }).slice(-6).reverse();
    var key = shown.map(function (e) { return e.i + e.text; }).join('|');
    if (key === logKey) return;
    logKey = key;
    el.log.innerHTML = shown.length ? shown.map(function (e) {
      return '<li class="' + e.cls + '"><button type="button" data-i="' + e.i + '"' + (isLive ? ' disabled' : '') + '><span>' + e.t.toFixed(1) + ' s</span>' + e.text + '</button></li>';
    }).join('') : '<li class="is-empty"><span>—</span>nothing reported yet</li>';
  }

  function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }); return s[s.length >> 1]; }
  function drawStats(f) {
    if (!f) return;
    var recent = frames.slice(Math.max(0, frames.indexOf(f) - 50), frames.indexOf(f) + 1);
    var ms = function (k) { return median(recent.map(function (x) { return x[k]; })).toFixed(1); };
    el.stats.textContent = 'frame ' + (f.i + 1) + (isLive ? '' : ' / ' + total) + ' · per frame in this tab: simulator ' + ms('simMs') + ' ms, firmware ' + ms('chainMs') + ' ms' +
      (build ? ' · stillpoint ' + build.stillpoint_commit + ', ' + Math.round(build.wasm_bytes / 1000) + ' KB of WebAssembly' : '');
    el.clock.textContent = f.t.toFixed(1) + ' s' + (isLive ? '' : ' / ' + (total / 10).toFixed(1) + ' s');
  }

  /* ---- playback ----------------------------------------------------------------------- */
  function currentFrame() {
    if (!frames.length) return null;
    if (isLive) return frames[frames.length - 1];
    return frames[Math.max(0, Math.min(frames.length - 1, Math.floor(cur)))];
  }
  var lastDrawn = null, lastT = 0;
  function draw(force) {
    var f = currentFrame(), now = performance.now() / 1000;
    drawRoom(f, now);
    if (f !== lastDrawn || force) {
      drawPanel(f); drawRD(f); drawTL(); drawLog(f); drawStats(f);
      if (!isLive && f) el.scrub.value = String(f.i);
      lastDrawn = f;
    }
  }
  function loop(ts) {
    var t = ts / 1000, dt = Math.min(0.25, t - (lastT || t));
    lastT = t;
    if (playing && visible) {
      if (isLive) {
        if (!pending && ts - lastReq >= 100 / speed) {
          pending = true; lastReq = ts;
          worker.postMessage({ cmd: 'tick', gen: gen, n: 1 });
        }
      } else if (frames.length) {
        cur = Math.min(cur + dt * 10 * speed, frames.length - 0.001);
        if (done && cur >= total - 0.01) { playing = false; setPlay(); }
      }
    }
    draw(false);
    requestAnimationFrame(loop);
  }
  function setPlay() {
    el.play.textContent = playing ? '❚❚ pause' : (!isLive && done && cur >= total - 1 ? '▶ again' : '▶ play');
    el.play.setAttribute('aria-pressed', String(playing));
  }

  function choose(name) {
    gen++;
    frames = []; events = []; prev = null; cur = 0; done = false; pending = false; selTrack = null; logKey = ''; lastDrawn = null; liveTarget = null;
    isLive = name === 'free';
    sc = isLive ? JSON.parse(JSON.stringify(FREE)) : scenes[name];
    meta = META[name] || { label: name, brief: '' };
    total = isLive ? 0 : Math.round(sc.duration_s * 10);
    el.scrub.max = String(Math.max(0, total - 1)); el.scrub.value = '0'; el.scrub.disabled = isLive; el.scrub.hidden = isLive;
    el.live.hidden = !isLive;
    root.classList.toggle('is-live', isLive);
    el.brief.textContent = meta.brief + (isLive ? '' : ' (' + sc.duration_s.toFixed(0) + ' s; scene from ' + sc.source.split(':')[0] + ')');
    el.scenes.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-scene') === name)); });
    el.restart.textContent = isLive ? '↺ reset room' : '↺ restart';
    selected = 0;
    renderWho();
    root.querySelectorAll('[data-act="fan"],[data-act="mirror"]').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    if (isLive && build) setStatus('firmware ' + build.stillpoint_commit + ' · live, one frame at a time');
    worker.postMessage({ cmd: isLive ? 'live' : 'scene', scene: sc });
    playing = started && !reduce ? true : playing;
    setPlay();
    draw(true);
  }
  function renderWho() {
    if (!isLive) return;
    var n = sc.people.length, h = '';
    for (var i = 0; i < n; i++) h += '<button type="button" class="ww-btn sl-chip" data-who="' + i + '" aria-pressed="' + (i === selected) + '">' + LETTERS[i] + '</button>';
    el.who.innerHTML = '<span class="sl-mini">person</span>' + h;
  }

  /* ---- input ------------------------------------------------------------------------- */
  function act(what, extra) {
    if (!isLive) return;
    var a = { what: what, who: selected };
    if (extra) Object.keys(extra).forEach(function (k) { a[k] = extra[k]; });
    worker.postMessage({ cmd: 'act', gen: gen, action: a });
    if (what === 'add' && sc.people.length < 3) {
      sc.people.push({}); selected = sc.people.length - 1; renderWho();
    }
    if (!playing) { playing = true; setPlay(); }
  }
  el.live.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-who')) { selected = +b.getAttribute('data-who'); renderWho(); return; }
    var w = b.getAttribute('data-act');
    if (w === 'fan' || w === 'mirror') b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
    act(w);
  });
  el.room.addEventListener('pointerdown', function (e) {
    if (!isLive || !frames.length) return;
    var r = el.room.getBoundingClientRect(), p = fromScreen(e.clientX - r.left, e.clientY - r.top);
    var f = currentFrame(), hit = -1, best = 0.45;
    f.truth.forEach(function (t, i) { var d = Math.hypot(t.x - p[0], t.y - p[1]); if (d < best) { best = d; hit = i; } });
    if (hit >= 0) { selected = hit; renderWho(); return; }
    var x = Math.max(sc.room.x_min + 0.15, Math.min(sc.room.x_max - 0.15, p[0])), y = Math.max(sc.room.y_min + 0.15, Math.min(sc.room.y_max - 0.15, p[1]));
    liveTarget = { x: x, y: y, t: performance.now() / 1000 };
    act('walk', { x: x, y: y });
  });
  el.room.addEventListener('keydown', function (e) {
    if (!isLive || !frames.length) return;
    var dir = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, 0.5], ArrowDown: [0, -0.5] }[e.key];
    if (!dir) return;
    e.preventDefault();
    var t = currentFrame().truth[selected];
    if (!t) return;
    var x = Math.max(sc.room.x_min + 0.15, Math.min(sc.room.x_max - 0.15, t.x + dir[0])), y = Math.max(sc.room.y_min + 0.15, Math.min(sc.room.y_max - 0.15, t.y + dir[1]));
    liveTarget = { x: x, y: y, t: performance.now() / 1000 };
    act('walk', { x: x, y: y });
  });
  el.people.addEventListener('click', function (e) { var li = e.target.closest('[data-id]'); if (li) { selTrack = +li.getAttribute('data-id'); draw(true); } });
  el.play.addEventListener('click', function () {
    if (!isLive && done && cur >= total - 1) cur = 0;
    playing = !playing; setPlay();
  });
  el.restart.addEventListener('click', function () {
    var name = isLive ? 'free' : sc.name;
    if (!isLive && frames.length) { cur = 0; playing = true; setPlay(); draw(true); return; }
    choose(name); playing = true; setPlay();
  });
  el.speed.addEventListener('click', function () {
    speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
    el.speed.textContent = 'speed ' + speed + '×';
  });
  el.scrub.addEventListener('input', function () {
    if (isLive) return;
    cur = Math.min(+el.scrub.value, Math.max(0, frames.length - 1));
    draw(true);
  });
  function seekFromTimeline(e) {
    if (isLive || !total) return;
    var r = el.tl.getBoundingClientRect(), x = e.clientX - r.left, L = 56, w = TW - L - 6;
    if (x < L) return;
    cur = Math.max(0, Math.min(frames.length - 1, Math.round((x - L) / w * total)));
    draw(true);
  }
  var dragging = false;
  el.tl.addEventListener('pointerdown', function (e) { dragging = true; el.tl.setPointerCapture(e.pointerId); seekFromTimeline(e); });
  el.tl.addEventListener('pointermove', function (e) { if (dragging) seekFromTimeline(e); });
  el.tl.addEventListener('pointerup', function () { dragging = false; });
  el.log.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-i]');
    if (b && !isLive) { cur = Math.min(+b.getAttribute('data-i'), frames.length - 1); draw(true); }
  });

  /* ---- start ------------------------------------------------------------------------- */
  if (!window.Worker || !window.WebAssembly) { setStatus('this browser cannot run WebAssembly in a worker', 'is-error'); return; }
  try {
    worker = new Worker(root.getAttribute('data-worker'));
  } catch (err) { setStatus('could not start the worker', 'is-error'); return; }
  worker.onmessage = function (e) {
    var m = e.data;
    if (m.type === 'ready') {
      build = m.build;
      m.scenes.scenes.forEach(function (s) { scenes[s.name] = s; });
      el.scenes.innerHTML = ORDER.filter(function (n) { return n === 'free' || scenes[n]; }).map(function (n) {
        return '<button type="button" class="ww-clip" data-scene="' + n + '" aria-pressed="false">' + META[n].label + '</button>';
      }).join('');
      [el.play, el.restart, el.speed].forEach(function (b) { b.disabled = false; });
      setStatus('firmware ' + build.stillpoint_commit + ' running as WebAssembly');
      choose('fall');
    } else if (m.type === 'frames') {
      if (m.gen !== gen) return;
      m.frames.forEach(function (fr) { addEvents(fr); frames.push(fr); });
      if (isLive) {
        pending = false;
        if (frames.length > LIVE_KEEP) { frames.splice(0, frames.length - LIVE_KEEP); events = events.filter(function (ev) { return ev.i >= frames[0].i; }); }
      }
      if (m.done) done = true;
      if (!isLive) setStatus(done ? 'firmware ' + build.stillpoint_commit + ' · ' + total + ' frames' : 'running the firmware ' + frames.length + ' / ' + total);
      if (frames.length === 1 || isLive) draw(true);
    } else if (m.type === 'error') {
      setStatus('error: ' + m.message, 'is-error');
    }
  };
  worker.onerror = function () { setStatus('the worker stopped', 'is-error'); };
  el.scenes.addEventListener('click', function (e) { var b = e.target.closest('[data-scene]'); if (b) choose(b.getAttribute('data-scene')); });
  worker.postMessage({ cmd: 'load', sim: new URL(root.getAttribute('data-sim'), location.href).href, chainJs: new URL(root.getAttribute('data-chain'), location.href).href,
    wasm: new URL(root.getAttribute('data-wasm'), location.href).href, scenes: new URL(root.getAttribute('data-scenes'), location.href).href, build: new URL(root.getAttribute('data-build'), location.href).href });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible && !started) { started = true; if (!reduce) { playing = true; setPlay(); } }
    }, { threshold: 0.25 }).observe(root);
  } else { started = true; }
  if (window.ResizeObserver) new ResizeObserver(function () { fit(); }).observe(root); else window.addEventListener('resize', fit);
  fit();
  requestAnimationFrame(loop);
})();
