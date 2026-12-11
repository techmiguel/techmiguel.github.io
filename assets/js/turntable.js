/*
 * turntable.js — 360° fotorrealista construido con cuadros renderizados por el
 * raytracer de KiCad (tools/render_turntable.py).
 *
 * Arrastrar gira; si nadie lo toca, gira solo. Los cuadros se precargan en
 * segundo plano y se pintan en un canvas, así el cambio no parpadea.
 */
(function (root) {
  'use strict';

  function attach(fig) {
    var canvas = fig.querySelector('canvas');
    if (!canvas) return;
    var dir = fig.dataset.dir;
    var count = parseInt(fig.dataset.count || '16', 10);
    var srcW = parseInt(fig.dataset.w || '900', 10);
    var srcH = parseInt(fig.dataset.h || '620', 10);

    var ctx = canvas.getContext('2d');
    var frames = new Array(count);
    var loaded = 0;
    var index = 0;
    var dragging = false, lastX = 0, velocity = 0, lastTs = 0, idleAt = 0;
    var auto = !matchMedia('(prefers-reduced-motion: reduce)').matches;

    function load(i) {
      if (frames[i]) return;
      var img = new Image();
      img.decoding = 'async';
      img.onload = function () {
        frames[i] = img;
        loaded++;
        if (i === 0 || i === index) paint();
      };
      img.src = dir + '/frame-' + String(i).padStart(2, '0') + '.webp';
    }

    function paint() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = canvas.clientWidth || fig.clientWidth;
      var h = Math.round(w * srcH / srcW);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.height = h + 'px';
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      var img = frames[index];
      if (img) {
        ctx.drawImage(img, 0, 0, w, h);
        fig.classList.add('is-ready');
      }
    }

    function step(dir_) {
      index = (index + dir_ + count) % count;
      if (!frames[index]) load(index);
      paint();
    }

    function loop(ts) {
      var dt = lastTs ? Math.min(64, ts - lastTs) : 16;
      lastTs = ts;
      if (!dragging) {
        if (Math.abs(velocity) > 0.02) {
          var delta = velocity * dt / 16;
          var whole = delta > 0 ? Math.floor(delta) : Math.ceil(delta);
          if (whole) { step(whole); velocity *= 0.92; }
        } else if (auto && ts - idleAt > 2200) {
          if (ts - (loop._last || 0) > 260) { step(1); loop._last = ts; }
        }
      }
      requestAnimationFrame(loop);
    }

    canvas.addEventListener('pointerdown', function (e) {
      dragging = true;
      lastX = e.clientX;
      velocity = 0;
      canvas.setPointerCapture(e.pointerId);
      fig.classList.add('is-grabbing');
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - lastX;
      lastX = e.clientX;
      var perFrame = canvas.clientWidth / count * 0.55;
      velocity = dx / perFrame;
      if (Math.abs(velocity) >= 0.5) {
        var n = Math.round(velocity);
        step(n);
        velocity -= n;
      }
    });
    function release() {
      dragging = false;
      idleAt = performance.now();
      fig.classList.remove('is-grabbing');
    }
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', function () { if (dragging) release(); });

    // precarga: primero el cuadro actual, después el resto en orden
    load(0);
    var k = 1;
    var timer = setInterval(function () {
      if (k >= count) { clearInterval(timer); return; }
      load(k++);
      if (loaded === count) clearInterval(timer);
    }, 60);

    var ro = window.ResizeObserver ? new ResizeObserver(function () { paint(); }) : null;
    if (ro) ro.observe(canvas);
    window.addEventListener('resize', paint);
    requestAnimationFrame(loop);
  }

  function boot() {
    var figs = document.querySelectorAll('.tt[data-dir]');
    [].forEach.call(figs, function (f) { if (!f.dataset.booted) { f.dataset.booted = '1'; attach(f); } });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  root.Turntable = { boot: boot };
})(window);
