"""Render a draft post as an HTML email with Publicar / Pedir cambios buttons.

Usage: python draft_email.py _drafts/<slug>.md <week> <branch> <address>
"""
import html, re, sys, urllib.parse
from pathlib import Path
import markdown  # pip install markdown

path, week, branch, addr = Path(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4]
raw = path.read_text(encoding="utf-8")
fm, body = re.match(r"^---\n(.*?)\n---\n(.*)$", raw, re.S).groups()
meta = dict(l.split(": ", 1) for l in fm.splitlines() if ": " in l)
title, desc, tags = meta.get("title", ""), meta.get("description", ""), meta.get("tags", "")
words = len(re.findall(r"\b\w+\b", body))
site = "https://techmiguel.github.io"
body = re.sub(r"\]\((/[^)]*)\)", rf"]({site}\1)", body)  # absolute internal links
content = markdown.markdown(body, extensions=["tables"])
content = (content.replace("<table>", '<table style="border-collapse:collapse;font-size:13px;margin:10px 0">')
           .replace("<th>", '<th style="border-bottom:2px solid #ccc;text-align:left;padding:4px 10px">')
           .replace("<td>", '<td style="border-bottom:1px solid #eee;padding:4px 10px">')
           .replace("<h2>", '<h2 style="font-size:18px;margin:22px 0 6px">'))

def btn(label, subject, text, color):
    href = f"mailto:{addr}?" + urllib.parse.urlencode({"subject": subject, "body": text}, quote_via=urllib.parse.quote)
    return (f'<a href="{html.escape(href)}" style="display:inline-block;background:{color};color:#fff;text-decoration:none;'
            f'padding:10px 18px;border-radius:6px;font-weight:600;font-size:14px;margin-right:8px">{label}</a>')

buttons = (btn("Publicar", f"[Blog semanal {week}] Publica", f"Rama: {branch}\nBorrador: {path.as_posix()}\n", "#16a765")
           + btn("Pedir cambios", f"[Blog semanal {week}] Cambios", f"Rama: {branch}\nBorrador: {path.as_posix()}\n\nCambios:\n", "#a46a21"))
print(f"""<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:640px;margin:auto;color:#111">
<p style="color:#444;font-size:14px">Borrador listo ({words} palabras). Rama <code>{html.escape(branch)}</code>, archivo <code>{html.escape(path.as_posix())}</code>.</p>
<div style="background:#f5f7fa;border-radius:8px;padding:12px 16px;font-size:13px;color:#333">
<b>SEO</b> · title ({len(title)} car.): {html.escape(title)}<br>
description ({len(desc)} car.): {html.escape(desc)}<br>tags: {html.escape(tags)}</div>
<p style="margin:16px 0">{buttons}</p>
<hr style="border:none;border-top:1px solid #ddd">
<h1 style="font-size:24px;margin:18px 0 8px">{html.escape(title)}</h1>
<div style="font-size:15px;line-height:1.55">{content}</div>
<hr style="border:none;border-top:1px solid #ddd">
<p style="margin:16px 0">{buttons}</p>
<p style="color:#888;font-size:12px">Publicar abre un PR hacia main; al fusionarlo se publica en la web.</p>
</div>""")
