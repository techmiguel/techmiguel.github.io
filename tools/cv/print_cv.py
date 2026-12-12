"""Genera cv.pdf desde tools/cv/cv.html con el motor de impresión de Chromium."""
import os
import sys

from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(os.path.dirname(HERE))
SRC = "file:///" + os.path.join(HERE, "cv.html").replace("\\", "/")
OUT = os.path.join(SITE, "cv.pdf")


def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        pg = b.new_page()
        pg.goto(SRC, wait_until="networkidle")
        pg.pdf(path=OUT, format="A4", print_background=True,
               prefer_css_page_size=True, scale=1.0)
        b.close()
    size = os.path.getsize(OUT)
    print(f"{OUT} · {size/1024:.0f} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
