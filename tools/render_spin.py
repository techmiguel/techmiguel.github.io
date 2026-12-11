# =============================================================================
# render_spin.py — video 360° de una PCB, arriba y abajo, con el raytracer de
# KiCad.
#
# Renderiza N ángulos con `kicad-cli pcb render` y los codifica con ffmpeg en
# WebM (VP9 con alfa, fondo transparente) y MP4 (H.264, fondo negro) por cara.
#
# Uso:
#   python tools/render_spin.py --pcb board.kicad_pcb --slug smartrele
#          [--frames 96] [--fps 24] [--width 760] [--height 520]
#
# Salida: assets/3d/spin/<slug>-top.webm|mp4 y <slug>-bottom.webm|mp4
# =============================================================================

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
KICAD = r"C:\Program Files\KiCad\10.0\bin\kicad-cli.exe"
FFMPEG = shutil.which("ffmpeg") or r"C:\ffmpeg\bin\ffmpeg.exe"


def render_side(pcb, side, frames, width, height, zoom, elev, out_dir):
    tmp = tempfile.mkdtemp(prefix="spin_")
    step = 360.0 / frames
    for i in range(frames):
        z = i * step
        png = os.path.join(tmp, "f%03d.png" % i)
        cmd = [KICAD, "pcb", "render",
               "--output", png,
               "--width", str(width), "--height", str(height),
               "--quality", "basic",
               "--floor", "--perspective", "--background", "transparent",
               "--zoom", str(zoom),
               "--side", side,
               "--rotate", "%.1f,0,%.1f" % (elev, z),
               os.path.abspath(pcb)]
        r = subprocess.run(cmd, capture_output=True, text=True)
        if not os.path.isfile(png):
            print(f"  {side} {i}: fallo\n{r.stdout[-300:]}{r.stderr[-300:]}")
            return None
        if i % 12 == 0:
            print(f"  {side} {i:03d}/{frames}", flush=True)

    webm = os.path.join(out_dir, f"{os.path.basename(out_dir)}-{side}.webm")
    mp4 = os.path.join(out_dir, f"{os.path.basename(out_dir)}-{side}.mp4")

    common = [FFMPEG, "-y", "-framerate", "24", "-i", os.path.join(tmp, "f%03d.png")]
    # VP9 con canal alfa: el fondo de la página se ve por detrás
    subprocess.run(common + ["-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p",
                             "-crf", "36", "-b:v", "0", "-row-mt", "1",
                             "-an", webm], check=False,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    # H.264 por si el navegador no soporta VP9 alfa (Safari): fondo negro
    subprocess.run(common + ["-c:v", "libx264", "-pix_fmt", "yuv420p",
                             "-crf", "23", "-preset", "slow", "-movflags", "+faststart",
                             "-an", mp4], check=False,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    shutil.rmtree(tmp, ignore_errors=True)

    sizes = {os.path.basename(p): round(os.path.getsize(p) / 1024) for p in (webm, mp4) if os.path.isfile(p)}
    print(f"  {side}: {sizes}")
    return sizes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pcb", required=True)
    ap.add_argument("--slug", required=True)
    ap.add_argument("--frames", type=int, default=96)
    ap.add_argument("--width", type=int, default=760)
    ap.add_argument("--height", type=int, default=520)
    ap.add_argument("--zoom", type=float, default=0.78)
    ap.add_argument("--elev", type=float, default=-22.0)
    ap.add_argument("--sides", default="top,bottom")
    args = ap.parse_args()

    for exe in (KICAD, FFMPEG):
        if not os.path.isfile(exe):
            print(f"falta {exe}")
            return 1

    out_dir = os.path.join(SITE, "assets", "3d", "spin", args.slug)
    os.makedirs(out_dir, exist_ok=True)

    for side in args.sides.split(","):
        print(f"{args.slug} · {side}")
        render_side(args.pcb, side, args.frames, args.width, args.height,
                    args.zoom, args.elev, out_dir)

    with open(os.path.join(out_dir, "spin.json"), "w", newline="\n") as fh:
        json.dump({"frames": args.frames, "fps": 24, "seconds": args.frames / 24.0,
                   "width": args.width, "height": args.height}, fh, indent=1)
        fh.write("\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
