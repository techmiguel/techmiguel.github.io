"""Build corpus.json: the material the review page gives Claude when it writes.

Only what is in the repo: project pages (the _drafts rewrite wins over _projects when
both exist), lab pages, corrections, the voice guide and the published posts.

Usage: python build_corpus.py   ->  review/corpus.json
"""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).parent / "corpus.json"

def body(p):
    t = p.read_text(encoding="utf-8")
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", t, re.S)
    fm, b = (m.group(1), m.group(2)) if m else ("", t)
    b = re.sub(r"\{%.*?%\}", "", b)            # liquid includes
    b = re.sub(r"<[^>]+>", "", b)              # html
    b = re.sub(r"\n{3,}", "\n\n", b).strip()
    meta = dict(l.split(": ", 1) for l in fm.splitlines() if ": " in l)
    return meta, b

def unq(s): return (s or "").strip().strip('"')

sources, paths = [], []
projects = {p.stem: p for p in sorted((ROOT / "_projects").glob("*.md"))}
for stem, p in projects.items():
    d = ROOT / "_drafts" / f"{stem}.md"
    meta, b = body(d if d.exists() else p)
    _, pb = body(p)
    title = unq(meta.get("title") or stem)
    sources.append({"name": f"Project: {title}", "path": f"/projects/{stem}/",
                    "repo": unq(body(p)[0].get("repo")), "text": b if d.exists() else pb})
    paths.append(f"/projects/{stem}/")

for extra in ["tester18650", "pi-loop-saturated-mosfet"]:
    p = ROOT / "_drafts" / f"{extra}.md"
    if p.exists():
        meta, b = body(p)
        sources.append({"name": f"Unpublished draft: {unq(meta.get('title'))}", "path": "", "text": b})

for p in sorted((ROOT / "lab").glob("*.md")):
    if p.stem == "index": continue
    meta, b = body(p)
    sources.append({"name": f"Lab: {unq(meta.get('title'))}", "path": f"/lab/{p.stem}/", "text": b})
    paths.append(f"/lab/{p.stem}/")

c = ROOT / "_drafts" / "CORRECCIONES.md"
if c.exists():
    sources.append({"name": "Corrections (what the site says vs what the repos say)", "path": "", "text": c.read_text(encoding="utf-8")})

published = []
for p in sorted((ROOT / "_posts").glob("*.md")):
    meta, _ = body(p)
    slug = re.sub(r"^\d{4}-\d{2}-\d{2}-", "", p.stem)
    url = f"/blog/{p.stem[:4]}/{slug}/"
    published.append({"title": unq(meta.get("title")), "description": unq(meta.get("description")),
                      "date": p.stem[:10], "url": url})
    paths.append(url)

corpus = {
    "voice": (ROOT / "tools/weekly-post/STYLE.md").read_text(encoding="utf-8"),
    "sources": sources,
    "published": published,
    "paths": paths,
}
OUT.write_text(json.dumps(corpus, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"{OUT.name}: {len(sources)} sources, {len(published)} posts, {OUT.stat().st_size} bytes")
