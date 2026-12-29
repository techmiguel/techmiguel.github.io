(function () {
  var fig = document.querySelector('.mcb');
  if (!fig) return;
  var blocks = JSON.parse(fig.getAttribute('data-blocks'));
  var parts = fig.querySelectorAll('rect.p');
  var buttons = fig.querySelectorAll('.mcb-legend button');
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
    var n = fig.querySelectorAll('rect.p[data-b="' + b + '"]').length;
    k.textContent = n + ' parts';
    t.textContent = blocks[b][0];
    d.textContent = blocks[b][1];
  }

  fig.querySelector('svg').addEventListener('click', function (e) {
    var p = e.target.closest('rect.p');
    if (p) showPart(p);
  });
  buttons.forEach(function (b) {
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', function () { showBlock(b.getAttribute('data-b')); });
  });
})();
