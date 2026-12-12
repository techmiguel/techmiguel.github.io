/*
 * spin.js — 360° en video, arriba y abajo.
 *
 * El giro es un WebM/MP4 renderizado por KiCad a 24 fps (tools/render_spin.py),
 * así que es continuo de verdad. Click pausa o reanuda; el botón cambia de
 * cara; arrastrar mueve el tiempo del video como si fuera un carrusel.
 *
 * Los videos sólo se descargan cuando la figura se acerca a la pantalla.
 */
(function (root) {
  'use strict';

  var RATE = 0.7;   // una vuelta cada ~5,7 s
  // con "reducir movimiento" la placa empieza quieta: un click la hace girar
  var reduceMotion = !!(root.matchMedia &&
    root.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function attach(fig) {
    var video = fig.querySelector('video');
    if (!video) return;
    var base = fig.dataset.dir;
    var side = fig.dataset.side || 'top';
    var btn = fig.querySelector('.js-spin-side');
    var state = fig.querySelector('.js-spin-state');

    var dragging = false, lastX = 0, moved = 0;

    function src(s) {
      return base + '-' + s + '.webm';
    }

    function setSide(s) {
      if (s === side) return;
      loaded = true;
      var t = video.currentTime || 0;
      var wasPaused = video.paused;
      side = s;
      fig.dataset.side = s;
      video.querySelectorAll('source').forEach(function (el) { el.remove(); });
      var webm = document.createElement('source');
      webm.src = src(s);
      webm.type = 'video/webm';
      video.appendChild(webm);
      var mp4 = document.createElement('source');
      mp4.src = base + '-' + s + '.mp4';
      mp4.type = 'video/mp4';
      video.appendChild(mp4);
      video.load();
      video.addEventListener('loadedmetadata', function once() {
        video.removeEventListener('loadedmetadata', once);
        if (t) video.currentTime = t % (video.duration || 4);
        if (!wasPaused) video.play();
        paintSide(s);
      });
    }

    function paintSide(s) {
      if (btn) btn.textContent = s === 'top' ? '↓ see the back' : '↑ see the front';
      fig.classList.toggle('is-bottom', s === 'bottom');
    }

    function syncState() {
      var paused = video.paused;
      fig.classList.toggle('is-paused', paused);
      if (state) state.textContent = paused ? 'paused — click to spin' : 'click to pause';
    }

    video.addEventListener('click', function () {
      if (moved > 6) { moved = 0; return; }   // fue un arrastre, no un click
      if (video.paused) video.play(); else video.pause();
    });
    video.addEventListener('play', function () { video.playbackRate = RATE; syncState(); });
    video.addEventListener('pause', syncState);

    if (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        setSide(side === 'top' ? 'bottom' : 'top');
      });
    }

    // arrastrar = mover el tiempo del video
    video.addEventListener('pointerdown', function (e) {
      dragging = true;
      moved = 0;
      lastX = e.clientX;
      video.setPointerCapture(e.pointerId);
      fig.classList.add('is-grabbing');
    });
    video.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - lastX;
      lastX = e.clientX;
      moved += Math.abs(dx);
      var dur = video.duration || 4;
      video.currentTime = (video.currentTime - (dx / video.clientWidth) * dur + dur) % dur;
    });
    function release(e) {
      if (!dragging) return;
      dragging = false;
      fig.classList.remove('is-grabbing');
      try { video.releasePointerCapture(e.pointerId); } catch (err) { }
    }
    video.addEventListener('pointerup', release);
    video.addEventListener('pointercancel', release);

    // descarga diferida: nada de 2 MB al abrir la página
    var loaded = false;
    function load() {
      if (loaded) return;
      loaded = true;
      var webm = document.createElement('source');
      webm.src = src(side);
      webm.type = 'video/webm';
      video.appendChild(webm);
      var mp4 = document.createElement('source');
      mp4.src = base + '-' + side + '.mp4';
      mp4.type = 'video/mp4';
      video.appendChild(mp4);
      if (reduceMotion) video.preload = 'auto';
      video.load();
      video.playbackRate = RATE;
      if (reduceMotion) { syncState(); return; }
      var p = video.play();
      if (p && p.catch) p.catch(function () { syncState(); });
    }

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { io.disconnect(); load(); } });
      }, { rootMargin: '300px' });
      io.observe(fig);
    } else {
      load();
    }

    paintSide(side);
    syncState();
    video.addEventListener('loadeddata', function () { fig.classList.add('is-ready'); });
    video.addEventListener('canplay', function () { fig.classList.add('is-ready'); });
  }

  function boot() {
    var figs = document.querySelectorAll('.spin[data-dir]');
    [].forEach.call(figs, function (f) {
      if (!f.dataset.booted) { f.dataset.booted = '1'; attach(f); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  root.SpinView = { boot: boot };
})(window);
