#!/usr/bin/env python3
"""Open Graph 대표 이미지(1200x630) 생성 스크립트."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "og-image.png"
FONT_PATH = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf"


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_PATH, size=size)


def draw_text(draw, xy, text, size, fill, stroke=0, **kwargs):
    draw.text(xy, text, font=font(size), fill=fill, stroke_width=stroke, stroke_fill=fill, **kwargs)


def main() -> None:
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), "#0f2f66")
    px = img.load()
    # 대각선 그라데이션 배경
    for y in range(H):
        for x in range(W):
            t = max(0.0, min(1.0, (x / W) * 0.55 + (y / H) * 0.45))
            r = int(15 + (31 - 15) * t)
            g = int(47 + (91 - 47) * t)
            b = int(102 + (181 - 102) * t)
            px[x, y] = (r, g, b)

    draw = ImageDraw.Draw(img, "RGBA")
    # 장식 원
    draw.ellipse((880, -140, 1320, 300), fill=(255, 255, 255, 18))
    draw.ellipse((980, 330, 1380, 730), fill=(255, 209, 102, 26))
    draw.ellipse((-120, 430, 250, 800), fill=(255, 255, 255, 12))

    # 상단 배지
    draw.rounded_rectangle((72, 64, 486, 114), radius=25, fill=(255, 209, 102, 255))
    draw_text(draw, (96, 72), "2027.1.1 시행 · 금융위 8·13 대책", 24, "#1b2a41", stroke=0)

    # 제목
    draw_text(draw, (70, 148), "1주택자 전세대출", 58, "#ffffff", stroke=1)
    draw_text(draw, (70, 222), "2027 계산기", 76, "#ffffff", stroke=1)
    draw_text(draw, (72, 330), "보증비율 · 한도 · DSR 통합 계산", 36, "#dbe8ff")

    # 핵심 수치 카드
    card_y = 408
    draw.rounded_rectangle((70, card_y, 1130, card_y + 128), radius=24, fill=(255, 255, 255, 236))
    draw_text(draw, (104, card_y + 22), "1주택자 보증비율 (2027.1.1~)", 24, "#5b6b80")
    draw_text(draw, (104, card_y + 56), "수도권·규제지역  80% → 70%", 36, "#0f2f66", stroke=1)
    draw_text(draw, (660, card_y + 22), "그 외 지역", 24, "#5b6b80")
    draw_text(draw, (660, card_y + 56), "90% → 80%", 36, "#0f2f66", stroke=1)
    draw_text(draw, (104, card_y + 100), "무주택자 비율 유지 · 보증비율 70% ≠ 대출한도 70%", 22, "#17458f")

    # 하단 문구
    draw_text(draw, (72, 566), "기준일 2026.12.21 · HF·HUG·SGI 공시 및 금융위원회 자료 기준", 22, "#c9dbf7")
    draw_text(draw, (1010, 566), "정보 제공 목적", 22, "#c9dbf7")

    img.save(OUT, "PNG", optimize=True)
    print(f"saved {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
