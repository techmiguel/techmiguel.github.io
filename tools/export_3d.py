# =============================================================================
# export_3d.py — convierte un STEP de KiCad/FreeCAD en un GLB que gira en la web.
#
# 1. freecadcmd importa el STEP, malla cada sólido y escribe un STL por pieza.
# 2. Este script suelda vértices, calcula normales suaves y arma el GLB
#    (glTF 2.0 binario) con un material por pieza: verde para la PCB, gris
#    para la carcasa.
#
# Uso:
#   python tools/export_3d.py --step <ensamblaje.step> --out <salida.glb>
# =============================================================================

from __future__ import annotations

import argparse
import json
import os
import struct
import subprocess
import sys
import tempfile

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
FREECAD = r"C:\Program Files\FreeCAD 1.1\bin\freecadcmd.exe"

MACRO = r'''
import FreeCAD, Import, Mesh, MeshPart, os, json
src, outdir = {src!r}, {outdir!r}
doc = FreeCAD.newDocument("d")
Import.insert(src, doc.Name)
parts = []
i = 0
for o in doc.Objects:
    if not (hasattr(o, "Shape") and o.Shape.Faces):
        continue
    if o.Shape.Volume <= 0:
        continue
    bb = o.Shape.BoundBox
    m = MeshPart.meshFromShape(Shape=o.Shape, LinearDeflection=0.30,
                               AngularDeflection=0.55, Relative=False)
    if m.CountFacets == 0:
        continue
    path = os.path.join(outdir, "part%.2d.stl" % i)
    m.write(path)
    parts.append({{"file": os.path.basename(path),
                  "name": o.Label,
                  "size": [bb.XLength, bb.YLength, bb.ZLength],
                  "volume": o.Shape.Volume,
                  "tris": m.CountFacets}})
    i += 1
json.dump(parts, open(os.path.join(outdir, "parts.json"), "w"))
print("PARTES", len(parts), sum(p["tris"] for p in parts))
'''


def read_stl(path):
    data = open(path, "rb").read()
    if len(data) < 84:
        raise ValueError("STL vacío")
    n = struct.unpack_from("<I", data, 80)[0]
    tris = []
    off = 84
    for _ in range(n):
        vals = struct.unpack_from("<12f", data, off)
        tris.append((vals[3:6], vals[6:9], vals[9:12]))
        off += 50
    return tris


def build_part(path, color):
    """Suelda vértices, promedia normales y devuelve (pos, nor, idx)."""
    tris = read_stl(path)
    index = {}
    pos, nor, idx = [], [], []
    acc = []
    for tri in tris:
        a, b, c = tri
        u = [b[i] - a[i] for i in range(3)]
        v = [c[i] - a[i] for i in range(3)]
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
        ln = (n[0] ** 2 + n[1] ** 2 + n[2] ** 2) ** 0.5
        if ln == 0:
            n = [0.0, 0.0, 1.0]
        else:
            n = [n[0] / ln, n[1] / ln, n[2] / ln]
        for p in (a, b, c):
            key = (round(p[0], 4), round(p[1], 4), round(p[2], 4))
            i = index.get(key)
            if i is None:
                i = len(pos)
                index[key] = i
                pos.append(key)
                acc.append([0.0, 0.0, 0.0])
            idx.append(i)
            acc[i][0] += n[0]
            acc[i][1] += n[1]
            acc[i][2] += n[2]
    for a in acc:
        ln = (a[0] ** 2 + a[1] ** 2 + a[2] ** 2) ** 0.5 or 1.0
        nor.append((a[0] / ln, a[1] / ln, a[2] / ln))
    return pos, nor, idx, color


def write_glb(parts, out_path, name):
    """parts: lista de dicts {pos, nor, idx, color, name}."""
    bin_blob = bytearray()
    views, accessors, meshes = [], [], []

    def add_view(data_bytes, target=None):
        while len(bin_blob) % 4:
            bin_blob.append(0)
        off = len(bin_blob)
        bin_blob.extend(data_bytes)
        v = {"buffer": 0, "byteOffset": off, "byteLength": len(data_bytes)}
        if target:
            v["target"] = target
        views.append(v)
        return len(views) - 1

    prims = []
    for p in parts:
        pos = p["pos"]
        # centrar en el origen
        cx = sum(v[0] for v in pos) / len(pos)
        cy = sum(v[1] for v in pos) / len(pos)
        cz = sum(v[2] for v in pos) / len(pos)
        pos = [(v[0] - cx, v[1] - cy, v[2] - cz) for v in pos]

        flat = [c for v in pos for c in v]
        vpos = add_view(struct.pack("<%df" % len(flat), *flat), 34962)
        accessors.append({"bufferView": vpos, "componentType": 5126, "count": len(pos), "type": "VEC3",
                          "min": [min(v[i] for v in pos) for i in range(3)],
                          "max": [max(v[i] for v in pos) for i in range(3)]})
        a_pos = len(accessors) - 1

        nflat = [c for v in p["nor"] for c in v]
        vnor = add_view(struct.pack("<%df" % len(nflat), *nflat), 34962)
        accessors.append({"bufferView": vnor, "componentType": 5126, "count": len(p["nor"]), "type": "VEC3"})
        a_nor = len(accessors) - 1

        if len(pos) < 65536:
            idx = struct.pack("<%dH" % len(p["idx"]), *p["idx"])
            ctype = 5123
        else:
            idx = struct.pack("<%dI" % len(p["idx"]), *p["idx"])
            ctype = 5125
        vidx = add_view(idx, 34963)
        accessors.append({"bufferView": vidx, "componentType": ctype, "count": len(p["idx"]), "type": "SCALAR"})
        a_idx = len(accessors) - 1

        prims.append({"attributes": {"POSITION": a_pos, "NORMAL": a_nor},
                      "indices": a_idx, "material": None, "_color": p["color"]})

    mats = []
    for i, p in enumerate(prims):
        c = p.pop("_color")
        mats.append({
            "pbrMetallicRoughness": {
                "baseColorFactor": c,
                "metallicFactor": 0.15,
                "roughnessFactor": 0.75
            },
            "name": "mat%d" % i
        })
        p["material"] = i

    meshes.append({"primitives": prims, "name": name})

    js = {
        "asset": {"version": "2.0", "generator": "export_3d.py"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": name}],
        "meshes": meshes,
        "materials": mats,
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": len(bin_blob)}]
    }
    jb = json.dumps(js, separators=(",", ":")).encode("utf-8")
    while len(jb) % 4:
        jb += b" "
    while len(bin_blob) % 4:
        bin_blob.append(0)

    total = 12 + 8 + len(jb) + 8 + len(bin_blob)
    with open(out_path, "wb") as f:
        f.write(b"glTF" + struct.pack("<II", 2, total))
        f.write(struct.pack("<I", len(jb)) + b"JSON" + jb)
        f.write(struct.pack("<I", len(bin_blob)) + b"BIN\0" + bytes(bin_blob))
    return total


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--step", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--name", default="assembly")
    args = ap.parse_args()

    if not os.path.isfile(FREECAD):
        print(f"no encuentro FreeCAD en {FREECAD}")
        return 1

    tmp = tempfile.mkdtemp(prefix="glb_")
    macro = os.path.join(tmp, "mesh.py")
    with open(macro, "w", encoding="utf-8") as fh:
        fh.write(MACRO.format(src=os.path.abspath(args.step), outdir=tmp))

    print("[1/3] mallando con FreeCAD")
    r = subprocess.run([FREECAD, macro], capture_output=True, text=True)
    parts_file = os.path.join(tmp, "parts.json")
    if not os.path.isfile(parts_file):
        print(r.stdout[-2000:], r.stderr[-2000:])
        return 1
    parts = json.load(open(parts_file))
    print(f"      {len(parts)} piezas · {sum(p['tris'] for p in parts)} triángulos")

    print("[2/3] soldando y generando el GLB")
    built = []
    for p in parts:
        # pieza plana y grande = PCB (verde); el resto, carcasa gris
        sx, sy, sz = p["size"]
        thin = min(sx, sy, sz)
        is_pcb = thin < 8 and max(sx, sy) > 40
        color = [0.10, 0.45, 0.26, 1.0] if is_pcb else [0.70, 0.72, 0.76, 0.30]
        pos, nor, idx, col = build_part(os.path.join(tmp, p["file"]), color)
        built.append({"pos": pos, "nor": nor, "idx": idx, "color": col, "name": p["name"]})
        print(f"      {p['name'][:28]:28s} {len(pos):6d} verts  {'PCB' if is_pcb else 'case'}")

    total = write_glb(built, args.out, args.name)
    print(f"[3/3] {args.out} · {total/1048576:.2f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
