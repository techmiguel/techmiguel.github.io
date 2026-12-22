// Copies the address of every mailto: link when it is clicked and shows a
// short notice. The link still opens the mail app when there is one; when
// there is none (webmail users, a PC without a mail client), the address is
// already on the clipboard.
(function () {
  var es = (document.documentElement.lang || '').slice(0, 2) === 'es';
  var label = es ? 'Copiado: ' : 'Copied: ';
  var timer;

  function notice(text) {
    var el = document.querySelector('.copy-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'copy-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href^="mailto:"]');
    if (!a) return;
    var addr = decodeURIComponent(a.getAttribute('href').slice(7).split('?')[0]);
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(addr).then(
        function () { notice(label + addr); },
        function () { if (fallbackCopy(addr)) notice(label + addr); }
      );
    } else if (fallbackCopy(addr)) {
      notice(label + addr);
    }
  });
})();
