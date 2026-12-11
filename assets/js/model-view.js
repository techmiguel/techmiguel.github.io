/*
 * model-view.js — engancha todos los <figure class="mv" data-glb="..."> de la
 * página a GlbViewer. Sin dependencias: el visor es assets/js/glb-viewer.js.
 */
(function () {
  'use strict';

  function boot() {
    var figs = document.querySelectorAll('.mv[data-glb]');
    [].forEach.call(figs, function (fig) {
      if (fig.dataset.booted) return;
      fig.dataset.booted = '1';
      var canvas = fig.querySelector('canvas');
      if (!canvas || !window.GlbViewer) return;
      window.GlbViewer.attach(canvas, fig.dataset.glb, {
        onReady: function () { fig.classList.add('is-ready'); }
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
