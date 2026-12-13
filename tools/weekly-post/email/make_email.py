"""Build the weekly topics email (HTML) from a proposals file.

Usage: python make_email.py proposals/2026-W50.md you@example.com > out.html
Each "## N. Title" section becomes a card with an "Aceptar" mailto button whose
subject is "[Blog semanal <week>] Acepto tema N" — the pickup task searches for it.
"""
import html, re, sys, urllib.parse
from pathlib import Path

src, addr = Path(sys.argv[1]), sys.argv[2]
week = src.stem  # e.g. 2026-W50
text = src.read_text(encoding="utf-8")
header = text.split("\n## ", 1)[0]
reco = re.search(r"\*\*Recomendado: (\d+)\.\*\*\s*(.*)", header)
sections = re.findall(r"^## (\d+)\. (.+?)\n(.*?)(?=^## |\Z)", text, re.S | re.M)

def md(s):
    s = html.escape(s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    s = re.sub(r"\*(.+?)\*", r"<i>\1</i>", s)
    return re.sub(r"`(.+?)`", r"<code>\1</code>", s)

def button(n, title, label, color):
    subject = f"[Blog semanal {week}] Acepto tema {n}"
    body = f"Acepto el tema {n}: {title}\n\nNotas (opcional):\n"
    href = f"mailto:{addr}?" + urllib.parse.urlencode({"subject": subject, "body": body}, quote_via=urllib.parse.quote)
    return (f'<a href="{html.escape(href)}" style="display:inline-block;background:{color};color:#fff;'
            f'text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:600;font-size:14px">{label}</a>')

cards = []
for n, title, body in sections:
    items = "".join(f"<li style='margin:4px 0'>{md(l[2:].strip())}</li>" for l in body.strip().splitlines() if l.startswith("- "))
    is_reco = reco and reco.group(1) == n
    badge = ' <span style="background:#16a765;color:#fff;font-size:11px;padding:2px 8px;border-radius:10px;vertical-align:middle">recomendado</span>' if is_reco else ""
    cards.append(f"""
<div style="border:1px solid {'#16a765' if is_reco else '#ddd'};border-radius:8px;padding:16px 18px;margin:14px 0">
  <div style="font-size:16px;font-weight:700;color:#111">{n}. {md(title)}{badge}</div>
  <ul style="padding-left:18px;margin:10px 0 14px;color:#333;font-size:14px;line-height:1.45">{items}</ul>
  {button(n, title, f"Aceptar tema {n}", "#16a765" if is_reco else "#1c4587")}
</div>""")

other = (f"mailto:{addr}?" + urllib.parse.urlencode(
    {"subject": f"[Blog semanal {week}] Tema propio", "body": "Mi tema:\n\nPor qué / material:\n"}, quote_via=urllib.parse.quote))
print(f"""<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:620px;margin:auto;color:#111">
<h2 style="margin:0 0 6px">Blog semanal · {week}</h2>
<p style="color:#444;font-size:14px;margin:0 0 6px">Elige un tema. El botón abre una respuesta ya escrita: solo dale a <b>Enviar</b>. Recojo tu elección, escribo el borrador y te lo mando para revisión. No publico nada sin tu "publica".</p>
{f'<p style="font-size:14px;color:#076239;margin:6px 0"><b>Recomendación ({reco.group(1)}):</b> {md(reco.group(2))}</p>' if reco else ''}
{''.join(cards)}
<p style="font-size:14px;margin-top:18px"><a href="{html.escape(other)}" style="color:#1c4587">¿Otro tema? Propón el tuyo</a></p>
<p style="color:#888;font-size:12px;margin-top:24px">Generado por la rutina de tools/weekly-post en techmiguel.github.io.</p>
</div>""")
