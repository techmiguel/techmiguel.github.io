/* Stillpoint: what the sensor is designed to report, seen from the ceiling.
   A scripted 38 s scene in a 4 x 4 m room, drawn in the browser. Not recorded data:
   the timings follow the design (entry counted within 1 s, a fall confirmed after
   4 s still on the floor, cleared after 5 s up, the room empties ~2 s after the door). */
(function () {
  "use strict";
  var root = document.querySelector(".sp-room");
  if (!root) return;
  var cv = root.querySelector("canvas");
  var ctx = cv.getContext("2d");
  var btn = root.querySelector(".js-sp-play");
  var clock = root.querySelector(".js-sp-clock");
  var out = {};
  root.querySelectorAll("[data-out]").forEach(function (el) { out[el.getAttribute("data-out")] = el; });

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var css = getComputedStyle(document.documentElement);
  function tok(n, d) { return (css.getPropertyValue(n) || d).trim(); }
  var C = {
    acc: tok("--accent", "#00e5ff"), acc2: tok("--accent2", "#ff2a6d"),
    text: tok("--text", "#d4d7dd"), muted: tok("--muted", "#7a808c"), line: tok("--line", "#1f232b"),
    mono: tok("--mono", "monospace")
  };

  var LOOP = 38, EXT = 3.0;             // seconds per loop; metres shown each side of the sensor
  var SOFA = { x: -1.45, y: 0.55 }, BED = { x: 1.12, y: 1.25 };
  var FAN = { x: 0.6, y: -1.3 };
  // walker key frames: t, x, y
  var K = [[0, -1.1, -2.6], [1.2, -1.1, -1.75], [4.0, -0.35, -0.85], [6.5, -0.78, 0.3],
           [9.0, -0.35, 1.35], [10.3, 0.1, 0.35], [11.6, 1.4, 0.25], [13.0, 1.55, -0.4],
           [23.0, 1.55, -0.4], [28.2, 1.55, -0.4], [30.0, 0.2, -0.75], [31.8, -0.6, -1.35], [33.2, -1.1, -1.8], [34.6, -1.1, -2.6], [LOOP, -1.1, -2.6]];
  var FALL_AT = 13.0, DOWN_AT = 13.6, CONFIRM_AT = 17.6, UP_AT = 23.0, CLEAR_AT = 28.0;
  var IN_AT = 1.2, COUNTED_AT = 1.9, OUT_AT = 33.6, EMPTY_AT = 35.6;

  function walker(t) {
    for (var i = 1; i < K.length; i++) {
      if (t <= K[i][0]) {
        var a = K[i - 1], b = K[i], f = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
        return { x: a[1] + (b[1] - a[1]) * f, y: a[2] + (b[2] - a[2]) * f, moving: b[1] !== a[1] || b[2] !== a[2] };
      }
    }
    return { x: K[0][1], y: K[0][2], moving: false };
  }
  function state(t) {
    var w = walker(t);
    var inside = t >= IN_AT && t < OUT_AT;
    var posture = !inside ? "" : t >= FALL_AT && t < DOWN_AT ? "falling" : t >= DOWN_AT && t < UP_AT ? "on the floor" : w.moving ? "walking" : "standing";
    var fall = t >= DOWN_AT && t < CONFIRM_AT ? "suspected" : t >= CONFIRM_AT && t < CLEAR_AT ? "confirmed" : "none";
    // the seated person is hidden when the walker passes between them and the sensor
    var occl = false;
    if (inside) {
      var L = Math.hypot(SOFA.x, SOFA.y), ux = SOFA.x / L, uy = SOFA.y / L;
      var along = w.x * ux + w.y * uy, across = Math.abs(w.x * uy - w.y * ux);
      occl = along > 0.15 && along < L - 0.25 && across < 0.32;
    }
    var counted = t >= COUNTED_AT && t < EMPTY_AT;
    var ghost = inside && w.moving && t < FALL_AT && w.x > 1.15 && w.y > -1.2 && w.y < 0.5;
    return { t: t, w: w, inside: inside, posture: posture, fall: fall, occl: occl, people: counted ? 3 : 2, ghost: ghost };
  }

  var W = 400, dpr = 1, scale = 1;
  function size() {
    var r = cv.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(240, Math.round(r.width));
    cv.width = W * dpr; cv.height = W * dpr;
    scale = W / (2 * EXT);
  }
  function P(x, y) { return [W / 2 + x * scale, W / 2 - y * scale]; }
  function alpha(hex, a) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return hex;
    var n = parseInt(m[1], 16);
    return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }
  function label(txt, x, y, col, align) {
    ctx.font = Math.round(Math.max(10, W / 40)) + "px " + C.mono;
    ctx.textAlign = align || "left";
    ctx.fillStyle = col;
    ctx.fillText(txt, x, y);
  }

  function draw(s) {
    var t = s.t, u = scale, fs = Math.max(10, W / 40);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, W);

    // range rings around the sensor, as a radar would see the room
    ctx.lineWidth = 1;
    for (var r = 1; r <= 3; r++) {
      ctx.strokeStyle = alpha(C.acc, r === 3 ? 0.08 : 0.12);
      ctx.beginPath(); ctx.arc(W / 2, W / 2, r * u, 0, 2 * Math.PI); ctx.stroke();
    }
    // scale bar under the room
    var sb1 = P(1, -2.45), sb2 = P(2, -2.45);
    ctx.strokeStyle = C.muted; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(sb1[0], sb1[1] - 4); ctx.lineTo(sb1[0], sb1[1]); ctx.lineTo(sb2[0], sb2[1]); ctx.lineTo(sb2[0], sb2[1] - 4); ctx.stroke();
    label("1 m", (sb1[0] + sb2[0]) / 2, sb1[1] - 6, C.muted, "center");

    // room: 4 x 4 m, door on the south wall, mirror on the east wall
    var a = P(-2, 2), b = P(2, -2);
    ctx.strokeStyle = alpha(C.text, 0.55); ctx.lineWidth = 2;
    ctx.beginPath();
    var d1 = P(-1.5, -2), d2 = P(-0.7, -2);
    ctx.moveTo(d1[0], d1[1]); ctx.lineTo(a[0], b[1]); ctx.lineTo(a[0], a[1]); ctx.lineTo(b[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(d2[0], d2[1]);
    ctx.stroke();
    label("door", (d1[0] + d2[0]) / 2, d1[1] + fs * 1.3, C.muted, "center");
    var m1 = P(2, -1.2), m2 = P(2, 0.5);
    ctx.strokeStyle = alpha(C.acc, 0.7); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(m1[0] + 2, m1[1]); ctx.lineTo(m2[0] + 2, m2[1]); ctx.stroke();
    label("mirror", m1[0] + 8, m1[1] + fs * 1.2, C.muted);

    // furniture: sofa and bed (the bed is a configured zone)
    ctx.lineWidth = 1;
    var s1 = P(-1.95, 1.25), s2 = P(-1.05, -0.15);
    ctx.strokeStyle = alpha(C.muted, 0.7); ctx.strokeRect(s1[0], s1[1], s2[0] - s1[0], s2[1] - s1[1]);
    label("sofa", s1[0] + 4, s1[1] - 6, C.muted);
    var z1 = P(0.35, 1.95), z2 = P(1.95, 0.6);
    ctx.setLineDash([4, 4]); ctx.strokeStyle = alpha(C.acc, 0.45);
    ctx.strokeRect(z1[0], z1[1], z2[0] - z1[0], z2[1] - z1[1]); ctx.setLineDash([]);
    label("zone: bed", z1[0] + 5, z1[1] + fs * 1.3, alpha(C.acc, 0.85));

    // ceiling fan: moves, has no breathing, learned as an interferer
    var f = P(FAN.x, FAN.y), fr = 0.32 * u;
    ctx.strokeStyle = alpha(C.muted, 0.9); ctx.lineWidth = 2;
    for (var k = 0; k < 3; k++) {
      var an = t * 7 + k * 2.094;
      ctx.beginPath(); ctx.moveTo(f[0], f[1]); ctx.lineTo(f[0] + Math.cos(an) * fr, f[1] + Math.sin(an) * fr); ctx.stroke();
    }
    ctx.setLineDash([2, 4]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(f[0], f[1], fr + 6, 0, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]);
    label("fan: ignored", f[0], f[1] + fr + fs * 1.5, C.muted, "center");

    // the sensor on the ceiling
    ctx.fillStyle = C.acc; ctx.fillRect(W / 2 - 4, W / 2 - 4, 8, 8);
    ctx.strokeStyle = alpha(C.acc, 0.5); ctx.strokeRect(W / 2 - 8, W / 2 - 8, 16, 16);

    // still people: found by the movement of their chest
    person(SOFA, s.occl ? "occluded, kept" : "sitting, breathing", s.occl, 0);
    person(BED, "lying, breathing", false, 1.7);

    // the walker, with the trail a tracker keeps
    if (s.inside) {
      for (var j = 12; j >= 1; j--) {
        var tt = t - j * 0.25;
        if (tt < IN_AT || (tt > FALL_AT && t < UP_AT + 1)) continue;
        var q = walker(tt), qp = P(q.x, q.y);
        ctx.fillStyle = alpha(C.acc, 0.35 * (1 - j / 13));
        ctx.beginPath(); ctx.arc(qp[0], qp[1], 2.2, 0, 2 * Math.PI); ctx.fill();
      }
      var wp = P(s.w.x, s.w.y), down = s.posture === "on the floor" || s.posture === "falling";
      var col = s.fall === "none" ? C.acc : C.acc2;
      if (s.fall !== "none") {
        var pr = ((t * 1.4) % 1);
        ctx.strokeStyle = alpha(C.acc2, 0.7 * (1 - pr)); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(wp[0], wp[1], 10 + pr * 26, 0, 2 * Math.PI); ctx.stroke();
      }
      ctx.fillStyle = col;
      if (down) { ctx.beginPath(); ctx.ellipse(wp[0], wp[1], 13, 6, -0.5, 0, 2 * Math.PI); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(wp[0], wp[1], 7, 0, 2 * Math.PI); ctx.fill(); }
      var tag = s.fall === "confirmed" ? "FALL confirmed" : s.fall === "suspected" ? "fall suspected" : s.posture;
      var east = s.w.x > 0.8;
      label(tag, wp[0] + (east ? 14 : 16), wp[1] - (east ? 22 : 10), s.fall === "none" ? C.text : C.acc2, east ? "right" : "left");
      if (s.ghost) {
        var gp = P(4 - s.w.x, s.w.y);
        ctx.setLineDash([3, 3]); ctx.strokeStyle = alpha(C.muted, 0.9); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(gp[0], gp[1], 7, 0, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(gp[0] - 6, gp[1] - 6); ctx.lineTo(gp[0] + 6, gp[1] + 6);
        ctx.moveTo(gp[0] + 6, gp[1] - 6); ctx.lineTo(gp[0] - 6, gp[1] + 6); ctx.stroke();
        label("ghost", gp[0], gp[1] - 13, C.muted, "center");
      }
    }

    function person(p, txt, hidden, phase) {
      var c = P(p.x, p.y);
      var br = ((t + phase) % 4) / 4;              // ~15 breaths a minute
      ctx.strokeStyle = alpha(hidden ? C.muted : C.acc, 0.55 * (1 - br)); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(c[0], c[1], 8 + br * 18, 0, 2 * Math.PI); ctx.stroke();
      if (hidden) { ctx.setLineDash([3, 3]); ctx.strokeStyle = C.acc; ctx.beginPath(); ctx.arc(c[0], c[1], 7, 0, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]); }
      else { ctx.fillStyle = C.acc; ctx.beginPath(); ctx.arc(c[0], c[1], 7, 0, 2 * Math.PI); ctx.fill(); }
      var ly = p.x < 0 ? P(0, -0.15)[1] + fs * 1.4 : c[1] + 30;
      label(txt, c[0], ly, hidden ? C.acc : C.text, "center");
    }
  }

  function report(s) {
    clock.textContent = "t = " + s.t.toFixed(1).padStart(4, "\u2007") + " s";
    set("occ", "occupied");
    set("count", String(s.people));
    set("bed", "occupied");
    set("fall", s.fall === "none" ? "false" : s.fall === "confirmed" ? "TRUE" : "false", s.fall === "confirmed" ? "is-alarm" : "");
    set("fallstate", s.fall, s.fall === "none" ? "" : "is-alarm");
  }
  function set(k, v, cls) {
    var el = out[k]; if (!el) return;
    if (el.textContent !== v) el.textContent = v;
    el.className = cls || "";
  }

  var playing = !reduce, t0 = null, tPaused = reduce ? 19.0 : 0, visible = true, raf = 0;
  function frame(now) {
    raf = 0;
    if (t0 === null) t0 = now - tPaused * 1000;
    var t = ((now - t0) / 1000) % LOOP;
    tPaused = t;
    var s = state(t); draw(s); report(s);
    if (playing && visible) raf = requestAnimationFrame(frame);
  }
  function still() { var s = state(tPaused); draw(s); report(s); }
  function start() { if (!raf && playing && visible) { t0 = null; raf = requestAnimationFrame(frame); } }

  btn.addEventListener("click", function () {
    playing = !playing;
    btn.textContent = playing ? "pause" : "play";
    btn.setAttribute("aria-pressed", String(!playing));
    if (playing) start(); else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  });
  btn.textContent = playing ? "pause" : "play";
  btn.setAttribute("aria-pressed", String(!playing));

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (e) {
      visible = e[0].isIntersecting;
      if (visible) start(); else if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }).observe(cv);
  }
  document.addEventListener("visibilitychange", function () { visible = !document.hidden; if (visible) start(); });
  window.addEventListener("resize", function () { size(); if (!raf) still(); });
  size(); still(); start();
})();
