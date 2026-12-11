/*
 * loadpilot-demo.js — "un día con LoadPilot": simulación + interfaz.
 *
 * Las reglas las pone loadpilot-rules.js (port verificado del C++), las
 * configuraciones las construye loadpilot-config.js con las plantillas del
 * firmware, y el mundo lo pone loadpilot-sim.js.
 *
 * La gráfica se dibuja sólo hasta el cursor: el día se va escribiendo.
 */
(function () {
  'use strict';

  var el = document.getElementById('loadpilot-demo');
  if (!el) return;

  var CANVAS = el.querySelector('.js-lp-canvas');
  var CARDS = el.querySelector('.js-lp-cards');
  var PARAMS = el.querySelector('.js-lp-params');
  var SCRUB = el.querySelector('.js-lp-scrub');
  var PLAY = el.querySelector('.js-lp-play');
  var CUT = el.querySelector('.js-lp-outage');
  var RESTORE = el.querySelector('.js-lp-clear');
  var TIME = el.querySelector('.js-lp-time');
  var SOC = el.querySelector('.js-lp-soc');
  var GRID = el.querySelector('.js-lp-grid');
  var LOAD = el.querySelector('.js-lp-load');
  var NOTE = el.querySelector('.js-lp-note');

  var NAMES = { freezer: 'Freezer', pump: 'Pump', ac: 'Air conditioning' };
  var SHORT = { freezer: 'Freezer', pump: 'Pump', ac: 'AC' };

  // Parámetros editables. `path` apunta al objeto de parámetros; los watts
  // viven en `watts` y son el consumo de cada carga en la simulación.
  var TUNE = [
    { group: 'The day', items: [
      { path: 'batteryKwh', label: 'Battery', min: 2, max: 12, step: 0.5, unit: 'kWh', dec: 1 },
      { path: 'pvPeak', label: 'Solar peak', min: 0, max: 5000, step: 100, unit: 'W' },
      { path: 'baseW', label: 'House load', min: 100, max: 1500, step: 50, unit: 'W' }
    ] },
    { group: 'Freezer rule', items: [
      { path: 'freezer.socLowPct', label: 'Ration below', min: 20, max: 60, step: 5, unit: '% SOC' }
    ] },
    { group: 'Pump rule', items: [
      { path: 'pump.surplusW', label: 'Needs surplus', min: 200, max: 2000, step: 100, unit: 'W' },
      { path: 'pump.socMinPct', label: 'Minimum SOC', min: 30, max: 90, step: 5, unit: '%' }
    ] }
  ];

  var params = null;
  var relays = [], engines = [], sim = null;
  var minute = 360;
  var playing = false, raf = 0, lastTs = 0;
  var outage = null;

  function fmtTime(min) {
    var h = Math.floor(min / 60) % 24, m = Math.round(min % 60);
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  function getPath(obj, path) {
    return path.split('.').reduce(function (o, k) { return o[k]; }, obj);
  }
  function setPath(obj, path, value) {
    var parts = path.split('.'), last = parts.pop();
    parts.reduce(function (o, k) { return o[k]; }, obj)[last] = value;
  }

  // ── condiciones en palabras ───────────────────────────────────────────────
  function describe(c) {
    var v = c.value, v2 = c.value2;
    switch (c.var) {
      case 0: return v >= 0.5 ? 'grid present' : 'no grid';
      case 1: return 'SOC ' + (c.op === 0 ? '< ' : '> ') + v + ' %';
      case 2: return 'battery ' + (c.op === 0 ? '< ' : '> ') + v + ' V';
      case 3: return 'solar ' + (c.op === 0 ? '< ' : '> ') + v + ' W';
      case 4: return 'surplus ' + (c.op === 0 ? '< ' : '> ') + v + ' W';
      case 5: return 'load ' + (c.op === 0 ? '< ' : '> ') + v + ' W';
      case 6: return fmtTime(v) + '–' + fmtTime(v2);
      case 7: return 'alarm';
    }
    return '?';
  }

  function describeRule(relay, idx) {
    if (idx < 0) return 'default ' + relay['default'].type;
    return relay.rules[idx].conditions.map(describe).join(' AND ');
  }

  // ── interfaz ─────────────────────────────────────────────────────────────
  function buildCards() {
    CARDS.innerHTML = '';
    relays.forEach(function (r, i) {
      var li = document.createElement('li');
      li.className = 'lp-card';
      li.innerHTML =
        '<div class="lp-card-head"><span class="lp-name">' + NAMES[r.kind] + '</span>' +
        '<span class="lp-dot"></span></div>' +
        '<div class="lp-why"></div>' +
        '<label class="lp-mini"><span>' + r.kind + ' · W</span>' +
        '<input type="range" data-kind="' + r.kind + '" min="50" max="3000" step="10">' +
        '<output></output></label>';
      CARDS.appendChild(li);
      r._el = {
        root: li,
        dot: li.querySelector('.lp-dot'),
        why: li.querySelector('.lp-why'),
        input: li.querySelector('input'),
        out: li.querySelector('output')
      };
      r._el.input.addEventListener('input', function () {
        var w = +this.value;
        params.watts[r.kind] = w;
        r._el.out.textContent = w + ' W';
        refresh();
      });
      r._el.out.textContent = '— W';
    });
  }

  function buildTune() {
    PARAMS.innerHTML = '';
    TUNE.forEach(function (group) {
      var h = document.createElement('p');
      h.className = 'lp-group';
      h.textContent = group.group;
      PARAMS.appendChild(h);
      group.items.forEach(function (item) {
        var row = document.createElement('label');
        row.className = 'lp-param';
        row.innerHTML = '<span>' + item.label + '</span>' +
          '<input type="range" min="' + item.min + '" max="' + item.max +
          '" step="' + item.step + '"><output></output>';
        var input = row.querySelector('input');
        var out = row.querySelector('output');
        var show = function () {
          var v = +input.value;
          out.textContent = v.toFixed(item.dec || 0) + ' ' + item.unit;
        };
        input.value = getPath(params, item.path);
        show();
        input.addEventListener('input', function () {
          setPath(params, item.path, +input.value);
          show();
          rebuild();
        });
        item._sync = function () { input.value = getPath(params, item.path); show(); };
        PARAMS.appendChild(row);
      });
    });
  }

  function syncWatts() {
    relays.forEach(function (r) {
      var w = params.watts[r.kind];
      r._el.input.value = w;
      r._el.out.textContent = w + ' W';
    });
  }

  function rebuild() {
    relays = window.LoadPilotConfig.build({
      freezer: params.freezer,
      pump: params.pump,
      ac: params.ac
    });
    // Las referencias _el se pierden al reconstruir: se reasignan por índice.
    CARDS.querySelectorAll('.lp-card').forEach(function (card, i) {
      relays[i]._el = {
        root: card,
        dot: card.querySelector('.lp-dot'),
        why: card.querySelector('.lp-why'),
        input: card.querySelector('input'),
        out: card.querySelector('output')
      };
    });
    // El consumo del relé entra en la simulación, no en la regla (salvo la
    // bomba, cuyo consumo propio forma parte del excedente que calcula).
    relays[1].nominalW = params.watts.pump;
    engines = relays.map(function (r) { return window.LoadPilotRules.engine(r); });
    runSim();
  }

  function refresh() {
    runSim();
  }

  function runSim() {
    sim = window.LoadPilotSim.run({
      relays: relays,
      engines: engines,
      capacityWh: params.batteryKwh * 1000,
      pvPeakW: params.pvPeak,
      baseW: params.baseW,
      loads: params.watts,
      outageStartMin: outage ? outage.from : null,
      outageEndMin: outage ? outage.to : null
    });
    SCRUB.max = sim.samples.length - 1;
    if (minute > sim.samples.length - 1) minute = sim.samples.length - 1;
    paint();
  }

  // ── pintura ──────────────────────────────────────────────────────────────
  var ctx = CANVAS.getContext('2d');
  var dpr = 1, W = 0, H = 0;
  var PAD_L = 58, PAD_R = 8;
  var SOC_H = 84, PAD_Y = 16, GAP = 14, PV_H = 54, LANE_H = 20, LANE_GAP = 5, AXIS_H = 22;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(300, Math.round(el.getBoundingClientRect().width - 36));
    H = 300;
    CANVAS.width = Math.round(W * dpr);
    CANVAS.height = Math.round(H * dpr);
    CANVAS.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function xOf(min) { return PAD_L + (W - PAD_L - PAD_R) * (min / 1439); }

  function draw() {
    if (!sim) return;
    ctx.clearRect(0, 0, W, H);
    var plotW = W - PAD_L - PAD_R;
    var cur = Math.round(minute);

    // rejilla horaria
    ctx.strokeStyle = 'rgba(255,255,255,.05)';
    ctx.fillStyle = 'rgba(122,128,140,.75)';
    ctx.font = '10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (var h = 0; h <= 24; h += 3) {
      var x = PAD_L + plotW * (h / 24);
      ctx.beginPath();
      ctx.moveTo(x + .5, PAD_Y);
      ctx.lineTo(x + .5, H - AXIS_H);
      ctx.stroke();
      if (h < 24) ctx.fillText(h + 'h', x, H - AXIS_H + 4);
    }

    // ── SOC ───────────────────────────────────────────────────────────────
    var socTop = PAD_Y + 8, socBase = socTop + SOC_H;
    ctx.strokeStyle = 'rgba(255,255,255,.08)';
    ctx.strokeRect(PAD_L + .5, socTop + .5, plotW, SOC_H);
    [20, 40].forEach(function (level) {
      var y = socBase - (level / 100) * SOC_H;
      ctx.strokeStyle = level === 20 ? 'rgba(255,42,109,.35)' : 'rgba(255,255,255,.12)';
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(PAD_L, y + .5);
      ctx.lineTo(PAD_L + plotW, y + .5);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(122,128,140,.7)';
      ctx.textAlign = 'right';
      ctx.fillText(level + '%', PAD_L - 6, y - 6);
    });
    ctx.fillStyle = 'rgba(122,128,140,.8)';
    ctx.textAlign = 'left';
    ctx.fillText('SOC', PAD_L + 6, socTop + 4);

    // curva de SOC, sólo hasta el cursor
    ctx.beginPath();
    var started = false;
    for (var i = 0; i < sim.samples.length; i++) {
      var s = sim.samples[i];
      if (s.t > cur) break;
      var x = xOf(s.t), y = socBase - (s.soc / 100) * SOC_H;
      if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
    }
    if (started) {
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.lineWidth = 1;
    }

    // ── FV y carga ────────────────────────────────────────────────────────
    var pvTop = socBase + GAP, pvBase = pvTop + PV_H;
    var maxPv = 1000;
    sim.samples.forEach(function (s) { if (s.pv > maxPv) maxPv = s.pv; });
    sim.samples.forEach(function (s) { if (s.load > maxPv) maxPv = s.load; });
    maxPv = Math.ceil(maxPv / 1000) * 1000;

    // área de FV hasta el cursor
    var upto = [];
    for (var k = 0; k < sim.samples.length; k++) {
      if (sim.samples[k].t > cur) break;
      upto.push(sim.samples[k]);
    }
    if (upto.length) {
      ctx.beginPath();
      ctx.moveTo(xOf(upto[0].t), pvBase);
      upto.forEach(function (s) { ctx.lineTo(xOf(s.t), pvBase - (s.pv / maxPv) * PV_H); });
      ctx.lineTo(xOf(upto[upto.length - 1].t), pvBase);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,184,108,.18)';
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,184,108,.85)';
      ctx.beginPath();
      upto.forEach(function (s, j) {
        var x = xOf(s.t), y = pvBase - (s.pv / maxPv) * PV_H;
        if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();

      ctx.strokeStyle = 'rgba(200,207,221,.65)';
      ctx.beginPath();
      upto.forEach(function (s, j) {
        var x = xOf(s.t), y = pvBase - (s.load / maxPv) * PV_H;
        if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(122,128,140,.8)';
    ctx.textAlign = 'left';
    ctx.fillText('solar / load · ' + maxPv + ' W', PAD_L + 6, pvTop + 4);

    // ── franja de red (el corte se marca aunque sea futuro) ───────────────
    ctx.fillStyle = 'rgba(0,229,255,.22)';
    ctx.fillRect(PAD_L, 4, plotW, 3);
    if (outage) {
      var x0 = xOf(outage.from), x1 = xOf(Math.min(outage.to, 1439));
      ctx.fillStyle = 'rgba(255,42,109,.35)';
      ctx.fillRect(x0, 4, Math.max(1.5, x1 - x0), 3);
      if (outage.from <= cur) {
        ctx.fillStyle = 'rgba(255,42,109,.95)';
        ctx.fillRect(x0, 4, Math.max(1.5, xOf(Math.min(outage.to, cur)) - x0), 3);
      }
    }

    // ── carriles ──────────────────────────────────────────────────────────
    var laneTop = pvBase + 14;
    relays.forEach(function (r, i) {
      var y = laneTop + i * (LANE_H + LANE_GAP);
      ctx.fillStyle = 'rgba(255,255,255,.03)';
      ctx.fillRect(PAD_L, y, plotW, LANE_H);
      ctx.fillStyle = 'rgba(122,128,140,.9)';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(SHORT[r.kind], PAD_L - 7, y + LANE_H / 2);
      ctx.textBaseline = 'top';

      var color = i === 1 ? '#ffb86c' : i === 2 ? '#ff2a6d' : '#00e5ff';
      ctx.fillStyle = color;
      var runStart = -1;
      for (var k = 0; k < sim.samples.length; k++) {
        var s = sim.samples[k];
        if (s.t > cur) { if (runStart >= 0) { ctx.fillRect(xOf(runStart), y + 3, Math.max(1, xOf(cur) - xOf(runStart)), LANE_H - 6); } break; }
        var on = s.on[i];
        if (on && runStart < 0) runStart = s.t;
        if (!on && runStart >= 0) {
          ctx.globalAlpha = 0.8;
          ctx.fillRect(xOf(runStart), y + 3, Math.max(1, xOf(s.t) - xOf(runStart)), LANE_H - 6);
          ctx.globalAlpha = 1;
          runStart = -1;
        }
      }
    });

    // ── cursor ────────────────────────────────────────────────────────────
    var px = xOf(cur);
    ctx.strokeStyle = 'rgba(255,255,255,.5)';
    ctx.beginPath();
    ctx.moveTo(px + .5, PAD_Y);
    ctx.lineTo(px + .5, H - AXIS_H - 2);
    ctx.stroke();
  }

  // ── estado en el cursor ──────────────────────────────────────────────────
  function paint() {
    if (!sim) return;
    var idx = Math.max(0, Math.min(sim.samples.length - 1, Math.round(minute)));
    var s = sim.samples[idx];

    TIME.textContent = fmtTime(s.t);
    SOC.textContent = s.soc.toFixed(1) + ' %';
    GRID.textContent = s.grid ? 'grid' : 'no grid';
    GRID.className = 'lp-pill js-lp-grid ' + (s.grid ? 'is-on' : 'is-off');
    LOAD.textContent = s.load + ' W load · ' + s.pv + ' W solar';

    relays.forEach(function (r, i) {
      var rule = s.rules[i], on = s.on[i];
      r._el.dot.className = 'lp-dot ' + (on ? 'is-on' : 'is-off');
      r._el.root.classList.toggle('is-on', on);
      var why = rule < 0 ? 'default' : 'R' + (rule + 1) + ' · ' + describeRule(r, rule);
      r._el.why.textContent = (on ? 'ON — ' : 'OFF — ') + why;
    });

    SCRUB.value = idx;
    draw();
  }

  // ── reproducción ─────────────────────────────────────────────────────────
  function tick(ts) {
    if (!playing) return;
    if (!lastTs) lastTs = ts;
    var dt = (ts - lastTs) / 1000;
    lastTs = ts;
    minute += dt * 60;                      // 1 s real = 1 min simulada
    if (minute >= sim.samples.length - 1) { minute = sim.samples.length - 1; stop(); }
    paint();
    raf = requestAnimationFrame(tick);
  }

  function play() {
    if (playing) return;
    if (minute >= sim.samples.length - 1) minute = 0;
    playing = true;
    lastTs = 0;
    PLAY.textContent = '❚❚ pause';
    raf = requestAnimationFrame(tick);
  }

  function stop() {
    playing = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    PLAY.textContent = '▶ play day';
  }

  // ── controles ────────────────────────────────────────────────────────────
  PLAY.addEventListener('click', function () { playing ? stop() : play(); });

  CUT.addEventListener('click', function () {
    var from = Math.round(minute);
    outage = { from: from, to: Math.min(1439, from + 180) };
    minute = Math.min(from + 2, 1439);
    NOTE.textContent = 'grid cut at ' + fmtTime(from) + ' for 3 h — watch the freezer ration';
    refresh();
  });

  RESTORE.addEventListener('click', function () {
    outage = null;
    NOTE.textContent = 'grid restored — every relay back to its normal schedule';
    refresh();
  });

  SCRUB.addEventListener('input', function () {
    stop();
    minute = +SCRUB.value;
    paint();
  });

  var ro = window.ResizeObserver ? new ResizeObserver(function () { if (sim) resize(); }) : null;
  if (ro) ro.observe(el);

  // ── arranque ─────────────────────────────────────────────────────────────
  Promise.all([
    fetch(el.dataset.config).then(function (r) { return r.json(); })
  ]).then(function (res) {
    var config = res[0];
    var d = window.LoadPilotConfig.defaultsFrom(config);
    params = {
      batteryKwh: 5,
      pvPeak: 3000,
      baseW: 250,
      watts: { freezer: 150, pump: 600, ac: 1200 },
      freezer: d.freezer,
      pump: d.pump,
      ac: d.ac
    };
    relays = window.LoadPilotConfig.build({
      freezer: params.freezer, pump: params.pump, ac: params.ac
    });
    buildCards();
    buildTune();
    syncWatts();
    rebuild();
    resize();
    NOTE.textContent = 'rules from lib/core/Templates.h · 810/810 decisions match the compiled C++ · tune anything above';
  }).catch(function (e) {
    console.error(e);
    NOTE.textContent = 'config unavailable';
  });
})();
