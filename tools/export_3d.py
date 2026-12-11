# =============================================================================
# export_3d.py — STEP → GLB para el visor de la web.
#
# Dos estilos:
#   --style pcb     placa de KiCad: sólo las hojas del árbol (evita el compuesto
#                   duplicado) y un material por tipo de footprint. Las hojas
#                   se agrupan por material en FreeCAD, así el GLB acaba con
#                   ~6 primitivas en vez de 90.
#   --style case    conjunto mecánico: cada sólido es una pieza, opaca.
#
# Uso:
#   python tools/export_3d.py --step board.step --out assets/3d/x.glb --style pcb
#
# Requiere FreeCAD (freecadcmd) para mallar. No necesita kicad-cli aquí: el
# STEP de la placa se genera antes con
#   kicad-cli pcb export step --subst-models --force -o board.step board.kicad_pcb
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

# Material por tipo de footprint. El orden importa: gana el primer prefijo que
# aparezca en el nombre del objeto.
MATERIALS = [
    ("board",   ["_PCB", "PCB_", "board"],                      [0.09, 0.30, 0.19, 1.0]),
    ("relay",   ["RELAY", "Relay"],                             [0.11, 0.12, 0.14, 1.0]),
    ("terminal", ["TerminalBlock", "Connector", "JST", "PinHeader", "USB"],
                                                                [0.52, 0.54, 0.58, 1.0]),
    ("led",     ["LED"],                                        [0.88, 0.89, 0.85, 1.0]),
    ("diode",   ["D_SMA", "D_SOD", "D_", "Fuse", "Fiducial"],   [0.16, 0.16, 0.17, 1.0]),
    ("passive", ["R_", "C_", "L_", "Ferrite"],                  [0.55, 0.50, 0.42, 1.0]),
    ("ic",      ["SOT", "SOIC", "QFN", "TSSOP", "U_", "IC", "Q_", "SOP"],
                                                                [0.13, 0.13, 0.15, 1.0]),
    ("switch",  ["SW-", "SW_", "Button"],                        [0.20, 0.20, 0.22, 1.0]),
    ("other",   [],                                              [0.38, 0.40, 0.44, 1.0]),
]

MACRO = r'''
import FreeCAD, Import, Mesh, MeshPart, os, json, re

src, outdir, style = {src!r}, {outdir!r}, {style!r}
MATS = {mats!r}

doc = FreeCAD.newDocument("d")
Import.insert(src, doc.Name)
objs = [o for o in doc.Objects if hasattr(o, "Shape") and o.Shape.Faces and o.Shape.Volume > 0]

def classify(label):
    for key, prefixes, _c in MATS:
        for p in prefixes:
            if p.lower() in label.lower():
                return key
    return "other"

def mesh_of(o, defl):
    # o.Shape está en coordenadas locales: hay que aplicar el placement del
    # objeto o las piezas aparecen despiezadas por la escena.
    m = MeshPart.meshFromShape(Shape=o.Shape, LinearDeflection=defl,
                               AngularDeflection=0.55, Relative=False)
    try:
        m.transform(o.getGlobalPlacement().toMatrix())
    except Exception:
        pass
    return m

groups = {{}}
info = []
if style == "pcb":
    # sólo hojas: el STEP de KiCad trae un compuesto con todo y las piezas sueltas
    leaves = [o for o in objs if not o.OutList]
    for o in leaves:
        key = classify(o.Label)
        m = mesh_of(o, 0.20 if key == "board" else 0.35)
        if m.CountFacets == 0:
            continue
        groups.setdefault(key, Mesh.Mesh()).addMesh(m)
    for key, m in groups.items():
        path = os.path.join(outdir, key + ".stl")
        m.write(path)
        info.append({{"file": key + ".stl", "material": key, "tris": m.CountFacets}})
else:
    i = 0
    for o in objs:
        m = mesh_of(o, 0.30)
        if m.CountFacets == 0:
            continue
        path = os.path.join(outdir, "part%.2d.stl" % i)
        m.write(path)
        info.append({{"file": os.path.basename(path), "material": "case", "tris": m.CountFacets}})
        i += 1

json.dump({{"parts": info, "style": style}}, open(os.path.join(outdir, "parts.json"), "w"))
print("PARTES", len(info), sum(p["tris"] for p in info))
'''


def read_stl(path):
    data = open(path, "rb").read()
    if len(data) < 84:
        return []
    n = struct.unpack_from("<I", data, 80)[0]
    tris = []
    off = 84
    for _ in range(n):
        v = struct.unpack_from("<12f", data, off)
        tris.append((v[3:6], v[6:9], v[9:12]))
        off += 50
    return tris


def build_mesh(path):
    tris = read_stl(path)
    index, pos, nor, idx, acc = {}, [], [], [], []
    for a, b, c in tris:
        u = [b[i] - a[i] for i in range(3)]
        v = [c[i] - a[i] for i in range(3)]
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
        ln = (n[0] ** 2 + n[1] ** 2 + n[2] ** 2) ** 0.5
        if ln == 0:
            n = [0.0, 0.0, 1.0]
        else:
            n = [n[0] / ln, n[1] / ln, n[2] / ln]
        for p in (a, b, c):
            key = (round(p[0], 3), round(p[1], 3), round(p[2], 3))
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
    return pos, nor, idx


def write_glb(meshes, out_path, name):
    bin_blob = bytearray()
    views, accessors = [], []

    def add_view(data, target=None):
        while len(bin_blob) % 4:
            bin_blob.append(0)
        off = len(bin_blob)
        bin_blob.extend(data)
        v = {"buffer": 0, "byteOffset": off, "byteLength": len(data)}
        if target:
            v["target"] = target
        views.append(v)
        return len(views) - 1

    all_pos = []
    for m in meshes:
        all_pos.extend(m["pos"])
    cx = sum(p[0] for p in all_pos) / len(all_pos)
    cy = sum(p[1] for p in all_pos) / len(all_pos)
    cz = sum(p[2] for p in all_pos) / len(all_pos)

    prims, mats = [], []
    for m in meshes:
        pos = [(p[0] - cx, p[1] - cy, p[2] - cz) for p in m["pos"]]
        flat = [c for v in pos for c in v]
        vp = add_view(struct.pack("<%df" % len(flat), *flat), 34962)
        accessors.append({"bufferView": vp, "componentType": 5126, "count": len(pos), "type": "VEC3",
                          "min": [min(v[i] for v in pos) for i in range(3)],
                          "max": [max(v[i] for v in pos) for i in range(3)]})
        a_pos = len(accessors) - 1

        nflat = [c for v in m["nor"] for c in v]
        vn = add_view(struct.pack("<%df" % len(nflat), *nflat), 34962)
        accessors.append({"bufferView": vn, "componentType": 5126, "count": len(m["nor"]), "type": "VEC3"})
        a_nor = len(accessors) - 1

        if len(pos) < 65536:
            data = struct.pack("<%dH" % len(m["idx"]), *m["idx"])
            ct = 5123
        else:
            data = struct.pack("<%dI" % len(m["idx"]), *m["idx"])
            ct = 5125
        vi = add_view(data, 34963)
        accessors.append({"bufferView": vi, "componentType": ct, "count": len(m["idx"]), "type": "SCALAR"})
        a_idx = len(accessors) - 1

        mats.append({
            "name": m["material"],
            "pbrMetallicRoughness": {
                "baseColorFactor": m["color"],
                "metallicFactor": 0.25 if m["material"] in ("terminal", "diode") else 0.05,
                "roughnessFactor": 0.55 if m["material"] in ("terminal", "relay") else 0.72
            }
        })
        prims.append({"attributes": {"POSITION": a_pos, "NORMAL": a_nor}, "indices": a_idx,
                      "material": len(mats) - 1})

    js = {
        "asset": {"version": "2.0", "generator": "export_3d.py"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": name}],
        "meshes": [{"primitives": prims, "name": name}],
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
    ap.add_argument("--style", choices=["pcb", "case"], default="pcb")
    args = ap.parse_args()

    if not os.path.isfile(FREECAD):
        print(f"no encuentro FreeCAD en {FREECAD}")
        return 1

    tmp = tempfile.mkdtemp(prefix="glb_")
    macro = os.path.join(tmp, "mesh.py")
    with open(macro, "w", encoding="utf-8") as fh:
        fh.write(MACRO.format(src=os.path.abspath(args.step), outdir=tmp,
                              style=args.style, mats=MATERIALS))

    print(f"[1/3] mallando con FreeCAD ({args.style})")
    r = subprocess.run([FREECAD, macro], capture_output=True, text=True)
    pf = os.path.join(tmp, "parts.json")
    if not os.path.isfile(pf):
        print(r.stdout[-1500:], r.stderr[-1500:])
        return 1
    parts = json.load(open(pf))["parts"]
    print(f"      {len(parts)} grupos · {sum(p['tris'] for p in parts)} triángulos")

    colors = {k: c for k, _p, c in MATERIALS}
    meshes = []
    for p in parts:
        pos, nor, idx = build_mesh(os.path.join(tmp, p["file"]))
        if not pos:
            continue
        color = colors.get(p["material"], [0.5, 0.5, 0.5, 1.0])
        if args.style == "case":
            color = [0.44, 0.46, 0.50, 1.0]
        meshes.append({"pos": pos, "nor": nor, "idx": idx, "material": p["material"], "color": color})
        print(f"      {p['material']:9s} {len(pos):6d} verts  {p['tris']:6d} tris")

    total = write_glb(meshes, args.out, args.name)
    print(f"[3/3] {args.out} · {total/1048576:.2f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
