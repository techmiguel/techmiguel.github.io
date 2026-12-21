/* Stillpoint lab worker: simulator + firmware, off the main thread.
 *
 * Recorded scenes (the ones tools/test_stillpoint_lab.mjs checks against the
 * repository) are computed ahead, as fast as the tab allows, and streamed to the
 * page so it can play and scrub them. The free room is computed one frame at a
 * time, as the page asks, so what you do in it reaches the radar on the next frame. */
/* global importScripts, StillpointSim, StillpointChain */
'use strict';

var Sim, Chain, chain = null, sim = null, scene = null, gen = 0, frameIdx = 0, live = false;
var RD_LO = -24, RD_HI = 16;

function now() { return (self.performance || Date).now(); }

function load(msg) {
  importScripts(msg.sim, msg.chainJs);
  Sim = StillpointSim;
  Chain = StillpointChain.Chain;
  return Promise.all([
    fetch(msg.wasm).then(function (r) { return Chain.load(r); }),
    fetch(msg.scenes).then(function (r) { return r.json(); }),
    fetch(msg.build).then(function (r) { return r.json(); })
  ]).then(function (v) {
    chain = v[0];
    postMessage({ type: 'ready', scenes: v[1], build: v[2] });
  });
}

function inside(room, x, y) { return x >= room.x_min && x <= room.x_max && y >= room.y_min && y <= room.y_max; }

function step() {
  var t = frameIdx / 10;
  var t0 = now();
  var adc = sim.frame(frameIdx);
  var t1 = now();
  var o = chain.frame(adc, frameIdx * 100);
  var t2 = now();
  var P = chain.rangeDoppler(), kmax = chain.kMax, rd = new Uint8Array(32 * (kmax + 1));
  for (var c = 0; c < 32; c++) {
    for (var k = 0; k <= kmax; k++) {
      var d = 10 * Math.log10(P[c * 64 + k] + 1e-12);
      var v = (d - RD_LO) / (RD_HI - RD_LO);
      rd[c * (kmax + 1) + k] = Math.round(255 * (v < 0 ? 0 : v > 1 ? 1 : v));
    }
  }
  var truth = sim.truth(t).map(function (p) { p.inside = inside(scene.room, p.x, p.y); return p; });
  var f = {
    i: frameIdx, t: t, simMs: t1 - t0, chainMs: t2 - t1,
    count: o.count, occupied: o.occupied, fallAlarm: o.fallAlarm, uncertain: o.uncertain, worstFall: o.worstFall,
    zones: o.zones, dets: o.dets, tracks: o.tracks, learned: o.learned, rd: rd, kmax: kmax,
    records: chain.records(), truth: truth,
    fan: sim.fans.length > 0, mirror: sim.mirror
  };
  frameIdx++;
  return f;
}

function startScene(sc, isLive) {
  scene = sc;
  live = isLive;
  sim = new Sim.Simulator(sc);
  chain.start(sc.room, sc.zones || []);
  frameIdx = 0;
  gen++;
}

function runAhead(myGen, total) {
  if (myGen !== gen) return;
  var batch = [], t0 = now();
  while (frameIdx < total && now() - t0 < 40) batch.push(step());
  if (myGen !== gen) return;
  postMessage({ type: 'frames', gen: myGen, frames: batch, done: frameIdx >= total });
  if (frameIdx < total) setTimeout(function () { runAhead(myGen, total); }, 0);
}

/* ---- the free room: actions change the people's key frames from now on -------- */
function current(p, t) {
  var s = p.state(t);
  return { x: s[0], y: s[1], posture: s[5] > 0.5 ? s[4] : s[3] };
}
function cutAt(p, t) {
  var c = current(p, t);
  p.keys = p.keys.filter(function (k) { return k[0] < t; });
  p.keys.push([t, c.x, c.y, c.posture]);
  return c;
}
function act(a) {
  var t = frameIdx / 10, p = sim.people[a.who | 0];
  if (a.what === 'fan') { sim.fans = sim.fans.length ? [] : [{ x: -1.2, y: 0.8, z: 1.1, radius: 0.18, rps: 4.0, rcs: 0.6 }]; return; }
  if (a.what === 'mirror') { sim.mirror = sim.mirror === null ? 2.0 : null; return; }
  if (a.what === 'add') {
    if (sim.people.length >= 3) return;
    var y0 = [0.3, -0.3, 0][sim.people.length];
    sim.people.push(new Sim.Person({
      keys: [[t, 2.6, y0, 'standing'], [t + 2.4, 0.9 - 0.6 * sim.people.length, -0.9 + 0.9 * sim.people.length, 'standing']],
      height: [1.75, 1.64, 1.84][sim.people.length], breath_hz: [0.25, 0.35, 0.21][sim.people.length], rcs: 1.0
    }));
    return;
  }
  if (!p) return;
  var c = cutAt(p, t), tt = t;
  function up() {
    if (c.posture !== 'standing') { tt += 1.5; p.keys.push([tt, c.x, c.y, 'standing', 1.5]); }
  }
  if (a.what === 'walk' || a.what === 'leave') {
    up();
    var x = a.what === 'leave' ? 2.7 : a.x, y = a.what === 'leave' ? 0 : a.y;
    if (a.what === 'leave' && c.x < 1.5) { // through the door
      var dd = Math.hypot(1.5 - c.x, 0 - c.y);
      tt += dd / 0.9;
      p.keys.push([tt, 1.5, 0, 'standing']);
      c = { x: 1.5, y: 0 };
    }
    var d = Math.hypot(x - c.x, y - c.y);
    if (d > 0.02) { tt += d / 0.9; p.keys.push([tt, x, y, 'standing']); }
  } else if (a.what === 'stand') {
    up();
  } else if (a.what === 'sit') {
    if (c.posture === 'sitting') return;
    up();
    p.keys.push([tt + 1.2, c.x, c.y, 'sitting', 1.2]);
  } else if (a.what === 'lie') {
    if (c.posture === 'lying') return;
    up();
    p.keys.push([tt + 1.5, c.x, c.y, 'sitting', 1.5]);
    p.keys.push([tt + 3.5, c.x, c.y, 'lying', 2.0]);
  } else if (a.what === 'fall') {
    if (c.posture === 'lying') return;
    up();
    p.fall_times.push(tt + 0.1);
    p.keys.push([tt + 0.8, c.x, c.y, 'lying', 0.8]);
  }
}

self.onmessage = function (e) {
  var m = e.data;
  try {
    if (m.cmd === 'load') {
      load(m).catch(function (err) { postMessage({ type: 'error', message: String(err && err.message || err) }); });
    } else if (m.cmd === 'scene') {
      startScene(m.scene, false);
      runAhead(gen, Math.round(m.scene.duration_s * 10));
    } else if (m.cmd === 'live') {
      startScene(m.scene, true);
      postMessage({ type: 'frames', gen: gen, frames: [step()], done: false });
    } else if (m.cmd === 'tick' && live && m.gen === gen) {
      var out = [];
      for (var i = 0; i < (m.n || 1); i++) out.push(step());
      postMessage({ type: 'frames', gen: gen, frames: out, done: false });
    } else if (m.cmd === 'act' && live && m.gen === gen) {
      act(m.action);
    }
  } catch (err) {
    postMessage({ type: 'error', message: String(err && err.message || err) });
  }
};
