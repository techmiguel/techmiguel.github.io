/* Stillpoint lab: FMCW scene simulator.
 *
 * A line-by-line port of ml/radarref/sim.py from github.com/techmiguel/stillpoint,
 * the simulator the firmware is tested against. Each person is five point
 * scatterers whose geometry follows the posture; the chest moves with breathing;
 * the IF signal of each of the 3 receivers is a sum of real cosines, quantized
 * to 12 bits like the BGT60TR13C's ADC.
 *
 * One change from sim.py: the noise. sim.py draws it from numpy's generator,
 * which a browser cannot reproduce, so here (and in tools/stillpoint/export_reference.py,
 * which runs sim.py with the same noise) it comes from a counter-based hash:
 * frame f of a scene always gets the same noise, in Python and in the page.
 * tools/test_stillpoint_lab.mjs checks that every frame of every scene is
 * identical to sim.py's, sample by sample (by CRC). */
(function (root) {
  'use strict';

  var C0 = 299792458.0;
  var CFG = {
    f_start: 60.0e9, bandwidth: 1.25e9, n_samples: 128, fs: 2.0e6,
    n_chirps: 32, t_chirp: 350e-6, frame_rate: 10, n_rx: 3
  };
  CFG.f_center = CFG.f_start + CFG.bandwidth / 2;
  CFG.wavelength = C0 / CFG.f_center;
  CFG.ramp = CFG.n_samples / CFG.fs;
  CFG.slope = CFG.bandwidth / CFG.ramp;
  var D = CFG.wavelength / 2;
  var RX = [[0, 0], [D, 0], [0, D]];          // L-shaped antennas at lambda/2
  var N_ADC = CFG.n_rx * CFG.n_chirps * CFG.n_samples;

  // (offset along the heading [m], height [m], RCS weight, is_chest)
  var POSTURES = {
    standing: [[0.00, 1.65, .5, 0], [0.00, 1.30, 1., 1], [0.00, 0.95, .8, 0], [0.05, 0.50, .5, 0], [0.05, 0.10, .3, 0]],
    sitting: [[0.00, 1.25, .5, 0], [0.00, 0.95, 1., 1], [0.10, 0.50, .8, 0], [0.45, 0.50, .5, 0], [0.50, 0.10, .3, 0]],
    lying: [[-0.80, 0.15, .5, 0], [-0.40, 0.22, 1., 1], [0.00, 0.18, .8, 0], [0.45, 0.12, .5, 0], [0.80, 0.10, .3, 0]],
    lying_bed: [[-0.80, 0.65, .5, 0], [-0.40, 0.72, 1., 1], [0.00, 0.68, .8, 0], [0.45, 0.62, .5, 0], [0.80, 0.60, .3, 0]]
  };
  var SWING = [0, 0, 0, 1, -1];

  function clip01(a) { return a < 0 ? 0 : (a > 1 ? 1 : a); }

  /* ---- people ------------------------------------------------------------ */
  function Person(o) {
    this.keys = o.keys;                         // [t, x, y, posture, transition?]
    this.height = o.height != null ? o.height : 1.75;
    this.breath_hz = o.breath_hz != null ? o.breath_hz : 0.25;
    this.breath_amp = o.breath_amp != null ? o.breath_amp : 0.003;
    this.rcs = o.rcs != null ? o.rcs : 1.0;
    this.transition_s = o.transition_s != null ? o.transition_s : 1.5;
    this.fall_times = o.fall_times || [];
  }

  // sim.py Person.state: (x, y, heading, posture a, posture b, blend, speed)
  Person.prototype.state = function (t) {
    var ks = this.keys, i0, i1;
    if (t <= ks[0][0]) { i0 = i1 = 0; }
    else if (t >= ks[ks.length - 1][0]) { i0 = i1 = ks.length - 1; }
    else {
      i0 = 0;
      for (var j = 0; j < ks.length; j++) { if (ks[j][0] <= t) i0 = j; }
      i1 = Math.min(i0 + 1, ks.length - 1);
    }
    var k0 = ks[i0], k1 = ks[i1];
    var same = i0 === i1;
    var span = Math.max(k1[0] - k0[0], 1e-9);
    var a = clip01((t - k0[0]) / span);
    var x = k0[1] + a * (k1[1] - k0[1]);
    var y = k0[2] + a * (k1[2] - k0[2]);
    var heading = same ? 0.0 : Math.atan2(k1[2] - k0[2], k1[1] - k0[1]);
    var tp = k1[0] - t;
    var trans = k1.length > 4 ? k1[4] : this.transition_s;
    var pa, pb, b;
    if (k0[3] === k1[3] || tp > trans) { pa = k0[3]; pb = k0[3]; b = 0.0; }
    else { pa = k0[3]; pb = k1[3]; b = 1 - tp / trans; }
    var dist = Math.hypot(k1[1] - k0[1], k1[2] - k0[2]);
    var moving = dist > 1e-3 && !same;
    var speed = moving ? dist / span : 0.0;
    return [x, y, heading, pa, pb, b, speed];
  };

  Person.prototype.label = function (t) {
    for (var i = 0; i < this.fall_times.length; i++) {
      if (this.fall_times[i] <= t && t < this.fall_times[i] + 3.0) return 'fall';
    }
    var s = this.state(t);
    var p = s[5] > 0.5 ? s[4] : s[3];
    return p.indexOf('lying') === 0 ? 'lying' : p;
  };

  // Positions of the 5 scatterers at time t, written into pts[off..off+15)
  Person.prototype.scatterers = function (t, pts, off) {
    var s = this.height / 1.75;
    var st = this.state(t);
    var x = st[0], y = st[1], h = st[2], A = POSTURES[st[3]], B = POSTURES[st[4]], b = st[5], speed = st[6];
    var ch = Math.cos(h), sh = Math.sin(h);
    var sw = speed > 0.05 ? 0.15 * Math.sin(2 * Math.PI * 1.8 * t) : 0;
    var br = this.breath_amp * Math.sin(2 * Math.PI * this.breath_hz * t);
    for (var k = 0; k < 5; k++) {
      var g0 = (1 - b) * A[k][0] + b * B[k][0];
      var g1 = (1 - b) * A[k][1] + b * B[k][1];
      var g3 = (1 - b) * A[k][3] + b * B[k][3];
      var px = x + g0 * ch, py = y + g0 * sh, pz = g1 * s;
      if (speed > 0.05) { px += sw * SWING[k] * ch; py += sw * SWING[k] * sh; }
      if (g3 > 0) pz += br;
      pts[off + 3 * k] = px; pts[off + 3 * k + 1] = py; pts[off + 3 * k + 2] = pz;
    }
  };

  Person.prototype.weights = function () {
    var g = POSTURES.standing, w = [];
    for (var k = 0; k < 5; k++) w.push(g[k][2] * this.rcs);
    return w;
  };

  /* ---- noise: counter-based, identical in Python ------------------------- */
  function fmix32(h) {
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return h >>> 0;
  }
  function noiseFrame(seed, frame, std, out) {
    var base = fmix32(fmix32(seed >>> 0) ^ (frame >>> 0));
    for (var i = 0; i < out.length; i++) {
      var u1 = (fmix32(base ^ (2 * i)) + 0.5) / 4294967296;
      var u2 = (fmix32(base ^ (2 * i + 1)) + 0.5) / 4294967296;
      out[i] = std * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    }
    return out;
  }

  function roundHalfEven(v) {
    var r = Math.round(v);
    if (Math.abs(v % 1) === 0.5 && r % 2 !== 0) r -= 1;
    return r;
  }

  /* ---- simulator --------------------------------------------------------- */
  function Simulator(scene) {
    this.scene = scene;
    this.people = (scene.people || []).map(function (p) { return p instanceof Person ? p : new Person(p); });
    this.fans = scene.fans || [];
    this.clutter = scene.clutter || [];
    this.mirror = scene.mirror_wall_x != null ? scene.mirror_wall_x : null;
    this.noise_std = scene.noise_std != null ? scene.noise_std : 2e-3;
    this.seed = scene.seed || 0;
    this.mount_h = scene.room.mount_h;
    this.noise = new Float64Array(N_ADC);
    this.acc = new Float64Array(N_ADC);
    this.adc = new Int16Array(N_ADC);
    this.ncos = new Float64Array(CFG.n_samples);
  }

  // Scatterers of every object for the 32 chirp times: returns {P: Float64Array(M*K*3), W: [], K}
  Simulator.prototype.gather = function (tc) {
    var M = tc.length, people = this.people, np = people.length, mirror = this.mirror;
    var per = [];
    for (var i = 0; i < np; i++) {
      var P = new Float64Array(M * 15);
      for (var m = 0; m < M; m++) people[i].scatterers(tc[m], P, m * 15);
      per.push(P);
    }
    var sx = 0, sy = 0, sz = this.mount_h;
    var groups = [];        // [positions (M*n*3), weights[]]
    for (i = 0; i < np; i++) {
      var Pi = per[i], att = [1, 1, 1, 1, 1];
      // shadowing: another person closer and in the line of sight attenuates (first chirp)
      for (var j = 0; j < np; j++) {
        if (i === j) continue;
        var Q = per[j];
        for (var k = 0; k < 5; k++) {
          var ux = Pi[3 * k] - sx, uy = Pi[3 * k + 1] - sy, uz = Pi[3 * k + 2] - sz;
          var r = Math.hypot(ux, uy, uz);
          ux /= r; uy /= r; uz /= r;
          for (var q = 0; q < 5; q++) {
            var vx = Q[3 * q] - sx, vy = Q[3 * q + 1] - sy, vz = Q[3 * q + 2] - sz;
            var rv = Math.hypot(vx, vy, vz);
            var cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
            if (rv < r - 0.3 && Math.hypot(cx, cy, cz) < 0.35) att[k] = 0.15;
          }
        }
      }
      var w = people[i].weights();
      var wi = w.map(function (v, k) { return v * att[k]; });
      groups.push([Pi, wi, 5]);
      if (mirror !== null) {  // mirror image (double path)
        var Mm = new Float64Array(Pi);
        for (var e = 0; e < Mm.length; e += 3) Mm[e] = 2 * mirror - Mm[e];
        groups.push([Mm, wi.map(function (v) { return v * 0.35; }), 5]);
      }
    }
    for (i = 0; i < this.fans.length; i++) {
      var f = this.fans[i], radius = f.radius != null ? f.radius : 0.18, rps = f.rps != null ? f.rps : 4.0;
      var fz = f.z != null ? f.z : 1.1, rcs = f.rcs != null ? f.rcs : 0.6;
      var F = new Float64Array(M * 9);
      for (m = 0; m < M; m++) {
        for (var bl = 0; bl < 3; bl++) {
          var ang = 2 * Math.PI * rps * tc[m] + [0, 2.094, 4.189][bl];
          F[m * 9 + 3 * bl] = f.x + radius * Math.cos(ang);
          F[m * 9 + 3 * bl + 1] = f.y;
          F[m * 9 + 3 * bl + 2] = fz + radius * Math.sin(ang);
        }
      }
      groups.push([F, [rcs / 3, rcs / 3, rcs / 3], 3]);
    }
    for (i = 0; i < this.clutter.length; i++) {
      var c = this.clutter[i], C = new Float64Array(M * 3);
      for (m = 0; m < M; m++) { C[3 * m] = c[0]; C[3 * m + 1] = c[1]; C[3 * m + 2] = c[2]; }
      groups.push([C, [c[3]], 1]);
    }
    return groups;
  };

  // ADC samples [rx][chirp][sample] as 12-bit counts (int16, ±2047)
  Simulator.prototype.frame = function (frameIdx) {
    var t0 = frameIdx / CFG.frame_rate;
    var M = CFG.n_chirps, NS = CFG.n_samples, tc = new Array(M);
    for (var m = 0; m < M; m++) tc[m] = t0 + m * CFG.t_chirp;
    var groups = this.gather(tc);
    var acc = this.acc;
    acc.fill(0);
    var w2pi = 2 * Math.PI, sz = this.mount_h;
    for (var g = 0; g < groups.length; g++) {
      var P = groups[g][0], W = groups[g][1], n = groups[g][2];
      for (m = 0; m < M; m++) {
        for (var k = 0; k < n; k++) {
          var o = (m * n + k) * 3;
          var dx = P[o], dy = P[o + 1], dz = P[o + 2] - sz;
          var R = Math.sqrt(dx * dx + dy * dy + dz * dz);
          var ux = dx / R, uy = dy / R, uz = dz / R;
          var gain = Math.pow(clip01(-uz), 1.5);   // approx. cos^1.5 pattern towards the floor
          var Rm = Math.max(R, 0.3);
          var amp = 0.15 * Math.sqrt(W[k]) * gain / (Rm * Rm);
          if (amp === 0) continue;
          var f_if = 2 * CFG.slope * R / C0;
          var ph_r = 4 * Math.PI * CFG.f_start * R / C0;
          var step = w2pi * f_if / CFG.fs;
          for (var rx = 0; rx < 3; rx++) {
            var ph = ph_r + w2pi * (ux * RX[rx][0] + uy * RX[rx][1]) / CFG.wavelength;
            var base = (rx * M + m) * NS;
            for (var s = 0; s < NS; s++) acc[base + s] += amp * Math.cos(step * s + ph);
          }
        }
      }
    }
    noiseFrame(this.seed, frameIdx, this.noise_std, this.noise);
    var adc = this.adc;
    for (var i = 0; i < N_ADC; i++) {
      var v = acc[i] + this.noise[i];
      v = v < -1 ? -1 : (v > 1 ? 1 : v);
      adc[i] = roundHalfEven(v * 2047);
    }
    return adc;
  };

  Simulator.prototype.truth = function (t) {
    return this.people.map(function (p) {
      var s = p.state(t);
      return { x: s[0], y: s[1], heading: s[2], posture: s[5] > 0.5 ? s[4] : s[3], label: p.label(t), blend: s[5] };
    });
  };

  // CRC-32 (IEEE) of the int16 samples, little-endian: the frame fingerprint the test compares
  var CRC_T = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(i16) {
    var b = new Uint8Array(i16.buffer, i16.byteOffset, i16.byteLength), c = 0xffffffff;
    for (var i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  var api = { CFG: CFG, POSTURES: POSTURES, Person: Person, Simulator: Simulator, fmix32: fmix32, noiseFrame: noiseFrame, crc32: crc32, N_ADC: N_ADC };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StillpointSim = api;
})(this);
