// Stillpoint lab: what runs in the page against the Stillpoint repository.
//   node tools/test_stillpoint_lab.mjs
//
// For every scene in assets/stillpoint/scenes.json:
//   1. the JavaScript simulator (assets/js/stillpoint-sim.js) must produce, frame by
//      frame, the same 12-bit ADC samples as ml/radarref/sim.py (CRC-32 per frame);
//   2. the firmware compiled to WebAssembly (assets/stillpoint/chain.wasm) must give
//      the same published outputs as the firmware compiled for the PC with gcc
//      (count, and per person: posture, fall state, evaluated) on every frame,
//      and byte-identical 66-byte contract records;
//   3. against the Python reference chain (numpy DSP + tracker, TFLite int8 model,
//      decision.py) it must give the same count and the same first alarm, and the
//      agreement on posture and fall state per person is printed, as in
//      ml/compare_app.py.
// The reference (tools/stillpoint/reference.json) is written by
// tools/stillpoint/export_reference.py from the Stillpoint repository.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const site = dirname(here);

const Sim = require(join(site, 'assets', 'js', 'stillpoint-sim.js'));
const { Chain } = require(join(site, 'assets', 'js', 'stillpoint-chain.js'));
const scenes = JSON.parse(readFileSync(join(site, 'assets', 'stillpoint', 'scenes.json'), 'utf8'));
const ref = JSON.parse(readFileSync(join(here, 'stillpoint', 'reference.json'), 'utf8'));
const build = JSON.parse(readFileSync(join(site, 'assets', 'stillpoint', 'build.json'), 'utf8'));
const wasm = readFileSync(join(site, 'assets', 'stillpoint', 'chain.wasm'));

function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}
const key = f => JSON.stringify(f);
const firstAlarm = frames => {
  const i = frames.findIndex(f => f[1].some(p => p[2] === 2 || p[2] === 3));
  return i < 0 ? null : i / 10;
};

let failed = 0;
if (build.stillpoint_commit !== ref.stillpoint_commit || scenes.stillpoint_commit !== ref.stillpoint_commit) {
  console.log(`commit mismatch: wasm ${build.stillpoint_commit}, scenes ${scenes.stillpoint_commit}, reference ${ref.stillpoint_commit}`);
  failed++;
}
console.log(`stillpoint ${ref.stillpoint_commit} · chain.wasm ${build.wasm_bytes} bytes\n`);
console.log('scene       frames  ADC = sim.py   WASM = C (PC)   records   count = Py   person = Py   alarm WASM / C / Py');

const chain = await Chain.load(wasm);
const ms = [];
for (const sc of scenes.scenes) {
  const r = ref.scenes[sc.name];
  const sim = new Sim.Simulator(sc);
  chain.start(sc.room, []);
  let adcOk = 0, outOk = 0, recOk = 0, countPy = 0, pairs = 0, pairsOk = 0;
  const mine = [];
  for (let i = 0; i < r.frames; i++) {
    const adc = sim.frame(i);
    if (Sim.crc32(adc) === r.adc_crc32[i]) adcOk++;
    const t0 = process.hrtime.bigint();
    const o = chain.frame(adc, i * 100);
    ms.push(Number(process.hrtime.bigint() - t0) / 1e6);
    const f = [o.count, o.people.map(p => [p.id, p.posture, p.fall, p.evaluated ? 1 : 0]).sort((a, b) => a[0] - b[0])];
    mine.push(f);
    if (key(f) === key(r.c_pc[i])) outOk++;
    const recs = chain.records();
    const all = new Uint8Array(recs.length * 66);
    recs.forEach((x, k) => all.set(x.bytes, k * 66));
    if (crc32(all) === r.records_crc32[i]) recOk++;
    const py = r.python[i];
    if (py[0] === o.count) countPy++;
    for (const [id, ...v] of py[1]) {
      const m = f[1].find(p => p[0] === id);
      if (m) { pairs++; if (key(m.slice(1)) === key(v)) pairsOk++; }
    }
  }
  const n = r.frames;
  const aW = firstAlarm(mine), aC = firstAlarm(r.c_pc), aP = firstAlarm(r.python);
  const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '—') + ' %';
  console.log(`${sc.name.padEnd(10)} ${String(n).padStart(6)}  ${`${adcOk}/${n}`.padStart(12)}  ${`${outOk}/${n}`.padStart(14)}  ${`${recOk}/${n}`.padStart(8)}  ${pct(countPy, n).padStart(11)}  ${pct(pairsOk, pairs).padStart(12)}   ${aW ?? '—'} / ${aC ?? '—'} / ${aP ?? '—'} s`);
  if (adcOk !== n || outOk !== n || recOk !== n || aW !== aC || aW !== aP || countPy !== n) failed++;
}
ms.sort((a, b) => a - b);
console.log(`\nWASM time per frame in node: median ${ms[ms.length >> 1].toFixed(2)} ms, p95 ${ms[Math.floor(ms.length * 0.95)].toFixed(2)} ms`);
if (failed) { console.log('DIFFERENCES'); process.exit(1); }
console.log('OK: the page runs the same samples and the same firmware as the repository');
