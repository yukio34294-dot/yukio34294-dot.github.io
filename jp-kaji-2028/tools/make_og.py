#!/usr/bin/env python3
"""og-image.png (1200x630) を tools/og_card.html から Playwright で書き出す。"""
import os
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent

os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", "/workspace/tmp/pw-browsers")
os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/tmp/chromelibs/usr/lib/x86_64-linux-gnu:" + os.environ.get("LD_LIBRARY_PATH", ""))

from playwright.sync_api import sync_playwright  # noqa: E402


def main():
    html = (HERE / "og_card.html").resolve().as_uri()
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": 1200, "height": 630}, device_scale_factor=1)
        pg.goto(html)
        pg.wait_for_timeout(300)
        pg.screenshot(path=str(ROOT / "og-image.png"), clip={"x": 0, "y": 0, "width": 1200, "height": 630})
        b.close()
    print("wrote", ROOT / "og-image.png")


if __name__ == "__main__":
    main()
