// Paridad del motor de reglas de LoadPilot: JS contra el C++ real.
//   node tools/test_loadpilot_rules.mjs
// Las 810 decisiones de referencia las produce tools/export_loadpilot.py,
// que compila lib/core/Rules.cpp con g++ y lo ejecuta.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const site = dirname(here);

const LP = require(join(site, 'assets', 'js', 'loadpilot-rules.js'));
const Config = require(join(site, 'assets', 'js', 'loadpilot-config.js'));
const config = JSON.parse(readFileSync(join(site, 'assets', 'loadpilot', 'config.json'), 'utf8'));
const cases = JSON.parse(readFileSync(join(here, 'loadpilot_expected.json'), 'utf8'));

// 0) Las plantillas del port tienen que producir exactamente las configuraciones
//    que construyó el C++ con Templates.h.
function stable(v) {
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  }
  return typeof v === 'number' ? String(Math.round(v * 1e6) / 1e6) : JSON.stringify(v);
}
const byKind = {};
config.relays.forEach(r => { byKind[r.kind] = r; });
const built = Config.build({
  freezer: byKind.freezer.params,
  pump: byKind.pump.params,
  ac: byKind.ac.params
});
let configBad = 0;
for (const b of built) {
  const ref = byKind[b.kind];
  if (stable(b) !== stable(ref)) {
    configBad++;
    console.log(`  config distinta para ${b.kind}`);
    console.log('    JS :', stable(b).slice(0, 220));
    console.log('    C++:', stable(ref).slice(0, 220));
  } else {
    console.log(`  ${b.kind.padEnd(8)} config idéntica a Templates.h`);
  }
}
if (configBad) { console.log('PLANTILLAS DISTINTAS'); process.exit(1); }

let bad = 0;
const byRelay = {};

for (const c of cases) {
  const cfg = config.relays[c.relay];
  const e = LP.engine(cfg);
  const s = c.state;
  const state = {
    socPct: s.soc,
    minuteOfDay: s.minute,
    inv: {
      pvPowerW: s.pv,
      loadPowerW: s.load,
      batteryVoltageV: s.battV,
      batteryCurrentA: s.battA,
      gridVoltageV: s.gridV,
      gridFlag: s.gridFlag,
      alarms: s.alarms
    }
  };
  // Mismo barrido que el harness: 81 fotos de 5 s con el estado congelado.
  let d;
  for (let t = 0; t <= 80; t++) d = e.evaluate(state, s.relayOn !== 0, t * 5000);

  byRelay[cfg.kind] = byRelay[cfg.kind] || { n: 0, bad: 0 };
  byRelay[cfg.kind].n++;

  if (d.rule !== c.rule || d.type !== c.action) {
    bad++;
    byRelay[cfg.kind].bad++;
    if (bad <= 6) {
      console.log(`  fallo caso ${c.i} (${cfg.kind}): JS rule=${d.rule} action=${d.type} · C++ rule=${c.rule} action=${c.action}`);
      console.log(`    estado: ${JSON.stringify(s)}`);
    }
  }
}

for (const [kind, r] of Object.entries(byRelay)) {
  console.log(`  ${kind.padEnd(10)} ${String(r.n).padStart(4)} casos · ${r.bad} fallos`);
}
console.log(`\ntotal: ${cases.length} casos · ${bad} discrepancias`);
const ok = bad === 0;
console.log(ok ? 'PARIDAD OK' : 'PARIDAD FALLIDA');
process.exit(ok ? 0 : 1);
