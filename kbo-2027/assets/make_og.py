#!/usr/bin/env python3
"""og-image.png (1200×630) 생성 스크립트 — Python + Pillow."""
import pathlib
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "og-image.png"
FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf"
W, H = 1200, 630

ROAD = {"KIA": "#EA0029", "삼성": "#074CA1", "LG": "#C30452", "두산": "#1C2E6B", "KT": "#EB1C24",
        "SSG": "#CE0E2D", "롯데": "#002955", "한화": "#F15A00", "NC": "#315288", "키움": "#7A0C1E"}

def font(size):
    return ImageFont.truetype(FONT, size)

def bold(draw, xy, text, size, fill, anchor="la", stroke=1):
    draw.text(xy, text, font=font(size), fill=fill, anchor=anchor, stroke_width=stroke, stroke_fill=fill)

def mix(c1, c2, t):
    a = tuple(int(c1[i:i+2], 16) for i in (1, 3, 5)); b = tuple(int(c2[i:i+2], 16) for i in (1, 3, 5))
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def main():
    img = Image.new("RGB", (W, H), "#0d1220")
    px = img.load()
    # 대각선 그라데이션 (남색 → 딥레드)
    for y in range(H):
        for x in range(0, W, 2):
            t = (x / W * 0.55 + y / H * 0.45)
            c = mix("#0d1220", "#b30023", t)
            px[x, y] = c
            if x + 1 < W: px[x + 1, y] = c
    d = ImageDraw.Draw(img, "RGBA")
    # 장식: 야구장 다이아몬드
    d.polygon([(980, 520), (1130, 380), (980, 240), (830, 380)], outline=(255, 255, 255, 60), width=4)
    d.ellipse([930, 330, 1030, 430], outline=(255, 255, 255, 50), width=4)
    d.arc([700, 120, 1330, 760], 200, 340, fill=(255, 255, 255, 55), width=5)
    d.rectangle([0, 0, W, 12], fill="#FFD200")
    # 텍스트
    d.rounded_rectangle([56, 46, 320, 92], radius=23, fill=(255, 255, 255, 36))
    bold(d, (76, 58), "2026.12.21 스토브리그 기준", 22, "#FFE27A", stroke=0)
    bold(d, (56, 120), "2027 KBO", 46, "#FFD200")
    bold(d, (56, 178), "우리 팀 예상 라인업", 74, "#FFFFFF", stroke=2)
    bold(d, (56, 264), "& 선발 로테이션 카드 빌더", 54, "#FFFFFF", stroke=1)
    bold(d, (56, 350), "10개 구단 최신 로스터로 라인업을 짜고, 1080×1350 카드 PNG로 저장·공유", 25, "#EBDCE3", stroke=0)
    # 구단 컬러 칩
    x = 56
    for name, color in ROAD.items():
        w = 92
        d.rounded_rectangle([x, 420, x + w, 470], radius=14, fill=color)
        bold(d, (x + w / 2, 445), name, 22, "#FFFFFF", anchor="mm", stroke=0)
        x += w + 10
    bold(d, (56, 520), "타순 1~9번 · 5선발 · 마무리 · 필승조 · 그라운드 배치 · 링크 공유", 24, "#FFFFFF", stroke=0)
    bold(d, (56, 566), "yukio34294-dot.github.io/kbo-2027", 22, "#FFD200", stroke=1)
    d.line([(56, 600), (W - 56, 600)], fill=(255, 255, 255, 60), width=2)
    bold(d, (1144, 566), "2027 KBO 라인업 빌더", 22, "#FFFFFF", anchor="ra", stroke=0)
    img.save(OUT, "PNG", optimize=True)
    print("og-image.png 저장:", OUT, img.size)

if __name__ == "__main__":
    main()
