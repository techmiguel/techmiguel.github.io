"""Reference data for the Stillpoint lab, produced by the Stillpoint repository itself.

For each scene the lab offers, this script

1. writes the scene, as the Python reference defines it, to assets/stillpoint/scenes.json
   (the page and tools/test_stillpoint_lab.mjs simulate exactly these);
2. runs ml/radarref/sim.py on it, with the counter-based noise of
   assets/js/stillpoint-sim.js instead of numpy's generator, and records the CRC-32
   of every ADC frame;
3. runs the Python reference chain on those frames (Pipeline + int8 classifier
   through TFLite's reference kernels + fail-safe decision), as ml/compare_app.py does;
4. runs the same frames through the firmware built for the PC
   (firmware/tests/replay_app.c, gcc) and records its outputs and contract records;
5. writes all of it to tools/stillpoint/reference.json.

tools/test_stillpoint_lab.mjs then simulates the scenes in JavaScript, runs them
through assets/stillpoint/chain.wasm and compares against this file.

Usage: python tools/stillpoint/export_reference.py [--repo ../stillpoint]
Needs the repository's requirements (numpy, scipy, pyyaml, tensorflow) and gcc.
"""
from __future__ import annotations

import argparse
import json
import struct
import subprocess
import sys
import tempfile
import zlib
from collections import defaultdict
from pathlib import Path

import numpy as np

SITE = Path(__file__).resolve().parents[2]


def fmix32(h):
    h = np.atleast_1d(np.asarray(h, dtype=np.uint32))
    h = h ^ (h >> np.uint32(16))
    h = h * np.uint32(0x85EBCA6B)
    h = h ^ (h >> np.uint32(13))
    h = h * np.uint32(0xC2B2AE35)
    return h ^ (h >> np.uint32(16))


def lab_noise(seed: int, frame: int, std: float, shape) -> np.ndarray:
    """Same numbers as noiseFrame() in assets/js/stillpoint-sim.js."""
    n = int(np.prod(shape))
    base = fmix32(fmix32(np.uint32(seed)) ^ np.uint32(frame))
    i = np.arange(n, dtype=np.uint32)
    u1 = (fmix32(base ^ (np.uint32(2) * i)).astype(np.float64) + 0.5) / 4294967296.0
    u2 = (fmix32(base ^ (np.uint32(2) * i + np.uint32(1))).astype(np.float64) + 0.5) / 4294967296.0
    return (std * np.sqrt(-2 * np.log(u1)) * np.cos(2 * np.pi * u2)).reshape(shape)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=str(SITE.parent / "stillpoint"))
    args = ap.parse_args()
    repo = Path(args.repo).resolve()
    sys.path.insert(0, str(repo / "ml"))
    sys.path.insert(0, str(repo / "tools"))

    import build_host
    from eval_events import ROOM, ROOMS, SUBJ, SUBJECTS, scenes as event_scenes
    from radarref import adcfile, scenarios
    from radarref import contract as ct
    from radarref.classifier import Classifier, Inference
    from radarref.config import Room
    from radarref.pipeline import Pipeline
    from radarref.sim import Person, Scene, Simulator

    class LabNoise:
        """Stands in for numpy's generator inside Simulator.frame()."""
        def __init__(self, seed):
            self.seed, self.frame = seed, 0

        def normal(self, loc, std, shape):
            return loc + lab_noise(self.seed, self.frame, std, shape)

    # ---- the scenes, as the reference defines them ---------------------------
    scenes = []
    rp = ROOMS[ROOM]
    for i, (name, (keys, falls)) in enumerate(event_scenes().items()):
        room = Room(mount_h=rp["mount_h"])
        person = Person(keys, fall_times=falls, **SUBJECTS[SUBJ])
        scenes.append((name, Scene(room=room, people=[person], clutter=rp["clutter"], seed=99 + i), 30.0,
                       f"ml/eval_events.py: {name}, test subject {SUBJ}, test room {ROOM}"))
    for name in ("occlusion", "fan_empty", "mirror"):
        sc, dur, _ = scenarios.ALL[name]()
        scenes.append((name, sc, dur, f"ml/radarref/scenarios.py: {name}()"))

    def person_json(p):
        return {"keys": [list(k) for k in p.keys], "height": p.height, "breath_hz": p.breath_hz,
                "breath_amp": p.breath_amp, "rcs": p.rcs, "transition_s": p.transition_s,
                "fall_times": list(p.fall_times)}

    def scene_json(name, sc, dur, src):
        r = sc.room
        return {"name": name, "source": src, "duration_s": dur, "seed": sc.seed, "noise_std": sc.noise_std,
                "room": {"mount_h": r.mount_h, "x_min": r.x_min, "x_max": r.x_max, "y_min": r.y_min,
                         "y_max": r.y_max, "exits": [list(b) for b in r.exits],
                         "exclusions": [list(b) for b in r.exclusions]},
                "people": [person_json(p) for p in sc.people],
                "fans": [{"x": f.x, "y": f.y, "z": f.z, "radius": f.radius, "rps": f.rps, "rcs": f.rcs} for f in sc.fans],
                "clutter": [list(c) for c in sc.clutter], "mirror_wall_x": sc.mirror_wall_x}

    commit = subprocess.run(["git", "-C", str(repo), "rev-parse", "--short", "HEAD"],
                            capture_output=True, text=True, check=True).stdout.strip()
    out_scenes = {"stillpoint_commit": commit, "scenes": [scene_json(*s) for s in scenes]}
    (SITE / "assets" / "stillpoint").mkdir(parents=True, exist_ok=True)
    (SITE / "assets" / "stillpoint" / "scenes.json").write_text(json.dumps(out_scenes, indent=1) + "\n")

    # ---- run them --------------------------------------------------------------
    exe = build_host.build("replay_app")
    clf = Classifier(repo / "ml" / "artifacts" / "synth_v1")
    c = ct.load()
    ref = {"stillpoint_commit": commit, "scenes": {}}

    for name, sc, dur, _ in scenes:
        sim = Simulator(sc)
        sim.rng = LabNoise(sc.seed)
        n = int(round(dur * 10))
        adc = []
        for i in range(n):
            sim.rng.frame = i
            adc.append(sim.frame(i / 10))
        crc = [zlib.crc32(np.round(a * 2047).astype("<i2").tobytes()) for a in adc]

        # Python reference chain
        pipe, inf = Pipeline(sc.room, sim.cfg), Inference(clf)
        py = []
        for i, a in enumerate(adc):
            o = pipe.step(i / 10, a)
            res = inf.step(o)
            ppl = []
            for tid, st, _ in o.tracks:
                if st == 4:
                    continue
                r = res.get(tid)
                ppl.append([tid, int(r[1]), int(r[3]), 1] if r else [tid, 0, 0, 0])
            py.append([o.count, sorted(ppl)])

        # firmware built for the PC
        with tempfile.TemporaryDirectory() as d:
            f, rec = Path(d) / "s.rfad", Path(d) / "r.bin"
            adcfile.write(f, sc.room, adc)
            r = subprocess.run([str(exe), "-r", str(rec), str(f)], capture_output=True, text=True, check=True)
            raw = rec.read_bytes()
        cc = []
        for line in r.stdout.splitlines():
            p = line.split()
            if p[0] == "F":
                cc.append([int(p[2]), []])
            else:
                cc[-1][1].append([int(p[1]), int(p[2]), int(p[3]), int(p[4])])
        for fr in cc:
            fr[1].sort()
        # contract records, grouped by frame id, as one CRC-32 per frame
        by_frame = defaultdict(bytes)
        for k in range(len(raw) // c.record_size):
            b = raw[k * c.record_size:(k + 1) * c.record_size]
            fid = struct.unpack_from("<I", b, 4)[0]
            by_frame[fid] += b
        rec_crc = [zlib.crc32(by_frame.get(i + 1, b"")) for i in range(n)]

        ref["scenes"][name] = {"frames": n, "adc_crc32": crc, "python": py, "c_pc": cc, "records_crc32": rec_crc}
        same = sum(a == b for a, b in zip(py, cc))
        print(f"{name:10s} {n:4d} frames   Python == C (PC) on {same}/{n} frames   {len(raw) // c.record_size} records")

    (SITE / "tools" / "stillpoint" / "reference.json").write_text(json.dumps(ref, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
