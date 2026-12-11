/*
 * turntable.js — 360° fotorrealista con cuadros renderizados por el raytracer
 * de KiCad (tools/render_turntable.py).
 *
 * Gira siempre, despacio, y se puede arrastrar para llevarlo a la mano. La
 * posición es un float: entre dos cuadros se hace un fundido, así el giro se
 * ve continuo aunque haya 16 imágenes.
 */
(function (root) {
  'use strict';

  var REV_MS = 7000;    // una vuelta completa cada 7 s

  function attach(fig) {
    var canvas = fig.querySelector('canvas');
    if (!canvas) return;
    var dir = fig.dataset.dir;
    var count = parseInt(fig.dataset.count || '16', 10);
    var srcW = parseInt(fig.dataset.w || '900', 10);
    var srcH = parseInt(fig.dataset.h || '620', 10);
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    var ctx = canvas.getContext('2d', { alpha: true });
    var frames = new Array(count);
    var loaded = 0;
    var pos = 0;                 // posición en cuadros (float)
    var vel = reduce ? 0 : count / REV_MS;   // cuadros por ms
    var baseVel = vel;
    var dragging = false;
    var lastX = 0, lastTs = 0;

    function load(i) {
      if (frames[i]) return;
      var img = new Image();
      img.decoding = 'async';
      img.onload = function () {
        frames[i] = img;
        loaded++;
        paint();
      };
      img.src = dir + '/frame-' + String(i).padStart(2, '0') + '.webp';
    }

    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = canvas.clientWidth || fig.clientWidth;
      var h = Math.round(w * srcH / srcW);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.height = h + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      return { w: w, h: h };
    }

    function paint() {
      var d = size();
      ctx.clearRect(0, 0, d.w, d.h);
      // sin fundido: mezclar dos vistas distintas se ve como doble exposición
      var idx = ((Math.round(pos) % count) + count) % count;
      if (frames[idx]) { ctx.drawImage(frames[idx], 0, 0, d.w, d.h); fig.classList.add('is-ready'); }
    }

    function loop(ts) {
      var dt = lastTs ? Math.min(64, ts - lastTs) : 16;
      lastTs = ts;
      if (!dragging) {
        // vuelve suavemente a la velocidad de reposo (o a 0 si hay drag)
        vel += (baseVel - vel) * Math.min(1, dt / 220);
        pos += vel * dt;
      }
      paint();
      requestAnimationFrame(loop);
    }

    canvas.addEventListener('pointerdown', function (e) {
      dragging = true;
      lastX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
      fig.classList.add('is-grabbing');
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - lastX;
      lastX = e.clientX;
      var w = canvas.clientWidth || 600;
      // arrastrar el ancho completo de la figura = una vuelta
      var framesPerPx = count / w;
      pos -= dx * framesPerPx;
      vel = -dx * framesPerPx * 0.35;   // inercia, se reabsorbe en el loop
      paint();
    });

    function release(e) {
      if (!dragging) return;
      dragging = false;
      fig.classList.remove('is-grabbing');
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { }
    }
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      pos += (e.deltaY > 0 ? 1 : -1) * 2;
      paint();
    }, { passive: false });

    var ro = window.ResizeObserver ? new ResizeObserver(paint) : null;
    if (ro) ro.observe(canvas);
    window.addEventListener('resize', paint);

    // Los 36 cuadros pesan ~1.5 MB: se empiezan a pedir cuando la figura se
    // acerca a la pantalla, no al cargar la página.
    var started = false;
    function start() {
      if (started) return;
      started = true;
      load(0);
      var k = 1;
      var timer = setInterval(function () {
        if (k >= count) { clearInterval(timer); return; }
        load(k++);
      }, 40);
      requestAnimationFrame(loop);
    }

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { io.disconnect(); start(); } });
      }, { rootMargin: '300px' });
      io.observe(fig);
    } else {
      start();
    }
  }

  function boot() {
    var figs = document.querySelectorAll('.tt[data-dir]');
    [].forEach.call(figs, function (f) {
      if (!f.dataset.booted) { f.dataset.booted = '1'; attach(f); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  root.Turntable = { boot: boot };
})(window);
