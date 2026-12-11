/*
 * loadpilot-config.js — construye las configuraciones de relé con las
 * plantillas de lib/core/Templates.h.
 *
 * Los valores por defecto vienen de assets/loadpilot/config.json, que genera
 * tools/export_loadpilot.py compilando el C++ (el campo "params" de cada relé
 * son los argumentos con los que se llamó a la plantilla). El test
 * tools/test_loadpilot_rules.mjs comprueba que estas funciones reproducen
 * exactamente esos JSON: si la plantilla del firmware cambia, falla.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LoadPilotConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VAR = { Grid: 0, Soc: 1, BatteryV: 2, PvW: 3, PvSurplusW: 4, LoadW: 5, TimeOfDay: 6, Alarm: 7 };
  var OP = { Lt: 0, Gt: 1, Is: 2, InWindow: 3 };

  function grid(present, holdS) {
    return { var: VAR.Grid, op: OP.Is, value: present ? 1 : 0, value2: 0, holdS: holdS === undefined ? 30 : holdS };
  }
  function socBelow(pct, hyst, holdS) {
    return { var: VAR.Soc, op: OP.Lt, value: pct, value2: hyst, holdS: holdS === undefined ? 60 : holdS };
  }
  function socAbove(pct, hyst, holdS) {
    return { var: VAR.Soc, op: OP.Gt, value: pct, value2: hyst, holdS: holdS === undefined ? 60 : holdS };
  }
  function act(type, onS, offS) { return { type: type, onS: onS || 0, offS: offS || 0 }; }

  /** Templates.h :: essentialRationing (con offFirst = false, sin horario). */
  function essentialRationing(p) {
    var normal = act('cycle', p.normalOn, p.normalOff);
    var austere = act('cycle', p.austereOn, p.austereOff);
    return {
      kind: 'freezer', name: 'Freezer', essential: true, nominalW: 0,
      minOnS: 0, minOffS: p.minOffS,
      params: p,
      'default': normal,
      rules: [
        { action: act('on'), conditions: [grid(true)] },
        { action: austere, conditions: [grid(false), socBelow(p.socLowPct, p.hystPct)] },
        { action: normal, conditions: [grid(false)] }
      ]
    };
  }

  /** Templates.h :: solarSurplus */
  function solarSurplus(p) {
    return {
      kind: 'pump', name: 'Pump', essential: false, nominalW: p.nominalW,
      minOnS: p.minOnS, minOffS: 0,
      params: p,
      'default': act('off'),
      rules: [{
        action: act('on'),
        conditions: [
          { var: VAR.PvSurplusW, op: OP.Gt, value: p.surplusW, value2: 200, holdS: 120 },
          socAbove(p.socMinPct, 5)
        ]
      }]
    };
  }

  /** Templates.h :: gridOnly */
  function gridOnly(p) {
    return {
      kind: 'ac', name: 'AC', essential: false, nominalW: 0,
      minOnS: 0, minOffS: 0,
      params: p || {},
      'default': act('off'),
      rules: [{ action: act('on'), conditions: [grid(true)] }]
    };
  }

  /** Los tres relés de la demo, a partir de los parámetros editables. */
  function build(params) {
    return [
      essentialRationing(params.freezer),
      solarSurplus(params.pump),
      gridOnly(params.ac)
    ];
  }

  /** Parámetros por defecto leídos del JSON que exporta el C++. */
  function defaultsFrom(config) {
    var out = { freezer: null, pump: null, ac: {} };
    config.relays.forEach(function (r) {
      if (r.kind === 'freezer') out.freezer = r.params;
      if (r.kind === 'pump') out.pump = r.params;
    });
    return out;
  }

  return {
    build: build, defaultsFrom: defaultsFrom,
    essentialRationing: essentialRationing, solarSurplus: solarSurplus, gridOnly: gridOnly
  };
});
