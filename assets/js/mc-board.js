(function () {
  document.querySelectorAll('.mcb').forEach(function (fig) {
    var blocks = JSON.parse(fig.getAttribute('data-blocks'));
    var parts = fig.querySelectorAll('.p');
    var buttons = fig.querySelectorAll('.mcb-legend button');
    var faces = fig.querySelectorAll('.mcb-faces button');
    var k = fig.querySelector('.mcb-k');
    var t = fig.querySelector('.mcb-t');
    var d = fig.querySelector('.mcb-d');

    function mark(block, ref) {
      fig.classList.add('has-sel');
      parts.forEach(function (p) {
        p.classList.toggle('in', p.getAttribute('data-b') === block);
        p.classList.toggle('on', p.getAttribute('data-r') === ref);
      });
      buttons.forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-b') === block ? 'true' : 'false');
      });
    }

    function showPart(p) {
      var b = p.getAttribute('data-b');
      var pn = p.getAttribute('data-pn');
      mark(b, p.getAttribute('data-r'));
      k.textContent = blocks[b][0] + ' · ' + p.getAttribute('data-r');
      t.textContent = p.getAttribute('data-t') + (pn ? ' (' + pn + ')' : '');
      d.textContent = p.getAttribute('data-d') || blocks[b][1];
    }

    function showBlock(b) {
      mark(b, null);
      var all = fig.querySelectorAll('.p[data-b="' + b + '"]');
      var face = fig.getAttribute('data-face');
      var here = face ? fig.querySelectorAll('.p[data-b="' + b + '"][data-f="' + face + '"]').length : all.length;
      k.textContent = all.length + ' parts' + (face && here !== all.length ? ' · ' + here + ' on this side' : '');
      t.textContent = blocks[b][0];
      d.textContent = blocks[b][1];
    }

    fig.querySelector('svg').addEventListener('click', function (e) {
      var p = e.target.closest('.p');
      if (p) showPart(p);
    });
    buttons.forEach(function (b) {
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () { showBlock(b.getAttribute('data-b')); });
    });
    faces.forEach(function (b) {
      b.addEventListener('click', function () {
        fig.setAttribute('data-face', b.getAttribute('data-face'));
        faces.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        var sel = fig.querySelector('.mcb-legend button[aria-pressed="true"]');
        if (sel) showBlock(sel.getAttribute('data-b'));
      });
    });
  });
})();
