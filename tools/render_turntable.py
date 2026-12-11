# =============================================================================
# render_turntable.py — 360° fotorrealista de una PCB con el raytracer de KiCad.
#
# Renderiza N ángulos con `kicad-cli pcb render`, los convierte a WebP y los
# deja en assets/3d/turn/<slug>/frame-NN.webp, más un frames.json con el
# manifiesto. El visor (assets/js/turntable.js) los gira arrastrando.
#
# Uso:
#   python tools/render_turntable.py --pcb board.kicad_pcb --slug smartrele
#          [--frames 16] [--width 900] [--height 620] [--elev -22] [--zoom 0.78]
# =============================================================================

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile

from PIL import Image

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
KICAD = r"C:\Program Files\KiCad\10.0\bin\kicad-cli.exe"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pcb", required=True)
    ap.add_argument("--slug", required=True)
    ap.add_argument("--frames", type=int, default=16)
    ap.add_argument("--width", type=int, default=900)
    ap.add_argument("--height", type=int, default=620)
    ap.add_argument("--elev", type=float, default=-22.0)
    ap.add_argument("--zoom", type=float, default=0.78, help="margen alrededor de la placa")
    ap.add_argument("--quality", default="high")
    ap.add_argument("--webp-quality", type=int, default=82)
    args = ap.parse_args()

    if not os.path.isfile(KICAD):
        print(f"no encuentro kicad-cli en {KICAD}")
        return 1

    out_dir = os.path.join(SITE, "assets", "3d", "turn", args.slug)
    os.makedirs(out_dir, exist_ok=True)
    tmp = tempfile.mkdtemp(prefix="tt_")

    step = 360.0 / args.frames
    total_kb = 0
    for i in range(args.frames):
        z = -step / 2 + i * step
        png = os.path.join(tmp, "f%02d.png" % i)
        cmd = [KICAD, "pcb", "render",
               "--output", png,
               "--width", str(args.width), "--height", str(args.height),
               "--quality", args.quality,
               "--floor", "--perspective", "--background", "transparent",
               "--zoom", str(args.zoom),
               "--rotate", "%.1f,0,%.1f" % (args.elev, z),
               os.path.abspath(args.pcb)]
        r = subprocess.run(cmd, capture_output=True, text=True)
        if not os.path.isfile(png):
            print(f"  cuadro {i}: fallo\n{r.stdout[-400:]}{r.stderr[-400:]}")
            return 1
        webp = os.path.join(out_dir, "frame-%02d.webp" % i)
        Image.open(png).save(webp, "WEBP", quality=args.webp_quality, method=6)
        kb = os.path.getsize(webp) / 1024
        total_kb += kb
        print(f"  {i:02d}/{args.frames}  z={z:6.1f}  {kb:5.0f} KB", flush=True)

    with open(os.path.join(out_dir, "frames.json"), "w", newline="\n") as fh:
        json.dump({"count": args.frames, "width": args.width,
                   "height": args.height, "step": step}, fh, indent=1)
        fh.write("\n")

    print(f"{args.slug}: {args.frames} cuadros · {total_kb/1024:.2f} MB")
    shutil.rmtree(tmp, ignore_errors=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
