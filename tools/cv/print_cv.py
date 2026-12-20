"""Genera cv.pdf y cv-es.pdf desde tools/cv/cv.html y cv-es.html con el motor de impresión de Chromium."""
import os
import sys

from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(os.path.dirname(HERE))
# (fuente HTML, PDF de salida): CV en inglés y en español
JOBS = [("cv.html", "cv.pdf"), ("cv-es.html", "cv-es.pdf")]


def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        pg = b.new_page()
        for src, out in JOBS:
            url = "file:///" + os.path.join(HERE, src).replace("\\", "/")
            out = os.path.join(SITE, out)
            pg.goto(url, wait_until="networkidle")
            pg.pdf(path=out, format="A4", print_background=True,
                   prefer_css_page_size=True, scale=1.0)
            print(f"{out} · {os.path.getsize(out)/1024:.0f} KB")
        b.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
