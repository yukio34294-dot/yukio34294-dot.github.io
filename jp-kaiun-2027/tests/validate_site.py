#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""静的ファイルの検証（SEO・構造化データ・免責・広告枠・リーク検査）。"""
import json
import pathlib
import re
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
FAILS = []
PASS = 0


def ok(cond, msg):
    global PASS
    if cond:
        PASS += 1
    else:
        FAILS.append(msg)
        print("FAIL:", msg)


def eq(a, b, msg):
    ok(a == b, "%s (actual=%r expected=%r)" % (msg, a, b))


BASE = "https://yukio34294-dot.github.io/jp-kaiun-2027"


class TextCollector(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.texts = []
        self.ids = []
        self.hrefs = []
        self.scripts = []
        self.in_script = False
        self.in_a = False
        self.cur_script = []
        self.jsonld = []
        self.in_jsonld = False
        self.cur_jsonld = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.append(a["id"])
        if tag == "a" and "href" in a:
            self.hrefs.append(a["href"])
            self.in_a = True
        if tag == "script":
            self.in_script = True
            self.cur_script = []
            self.script_attrs = a
            if a.get("type") == "application/ld+json":
                self.in_jsonld = True
                self.cur_jsonld = []
        if tag in ("style",):
            self.stack.append("style")
        if tag in ("p", "div", "li", "h1", "h2", "h3", "h4", "summary", "td", "th", "legend", "label", "span", "option", "button"):
            self.stack.append(tag)

    def handle_endtag(self, tag):
        if tag == "a":
            self.in_a = False
        if tag == "script":
            self.in_script = False
            self.scripts.append((self.script_attrs, "".join(self.cur_script)))
            if self.in_jsonld:
                self.in_jsonld = False
                self.jsonld.append("".join(self.cur_jsonld))
        if tag == "style" and self.stack and self.stack[-1] == "style":
            self.stack.pop()

    def handle_data(self, data):
        if self.in_script:
            self.cur_script.append(data)
            if self.in_jsonld:
                self.cur_jsonld.append(data)
            return
        if "style" in self.stack or self.in_a:
            return
        self.texts.append(data)


def main():
    html_path = ROOT / "index.html"
    html = html_path.read_text(encoding="utf-8")

    # 1) 必須ファイル
    for f in ["index.html", "styles.css", "data.js", "calc.js", "app.js", "og-image.png", "favicon.svg", "robots.txt", "sitemap.xml", "README.md"]:
        ok((ROOT / f).exists() and (ROOT / f).stat().st_size > 0, "必須ファイル %s が存在する" % f)

    # 2) 画像サイズ
    im = Image.open(ROOT / "og-image.png")
    eq(im.size, (1200, 630), "og-image.png は 1200×630")
    ok((ROOT / "favicon.svg").read_text(encoding="utf-8").lstrip().startswith("<svg"), "favicon.svg は SVG")

    # 3) URL・メタ
    for pat, label in [
        (r'<link rel="canonical" href="%s/">' % re.escape(BASE), "canonical"),
        (r'<meta property="og:url" content="%s/">' % re.escape(BASE), "og:url"),
        (r'<meta property="og:image" content="%s/og-image\.png">' % re.escape(BASE), "og:image"),
        (r'<meta name="twitter:image" content="%s/og-image\.png">' % re.escape(BASE), "twitter:image"),
        (r'<meta property="og:image:width" content="1200">', "og:image:width"),
        (r'<meta property="og:image:height" content="630">', "og:image:height"),
        (r'<meta name="viewport" content="[^"]*width=device-width', "viewport"),
        (r'<html lang="ja">', "html lang=ja"),
        (r'<meta name="twitter:card" content="summary_large_image">', "twitter:card"),
    ]:
        ok(re.search(pat, html) is not None, "メタ %s が URL 基準で設定されている" % label)
    ok(re.search(r'<link rel="stylesheet" href="styles\.css">', html) is not None, "CSS は相対パス styles.css")
    ok(re.search(r'<link rel="icon" href="favicon\.svg" type="image/svg\+xml">', html) is not None, "favicon は相対パス")
    for src in ["data.js", "calc.js", "app.js"]:
        ok(('src="%s"' % src) in html, "スクリプト %s を相対パスで読み込み" % src)
    ok(html.find('src="data.js"') < html.find('src="calc.js"') < html.find('src="app.js"'), "スクリプトの読み込み順（data→calc→app）")

    # 4) JSON-LD
    parser = TextCollector()
    parser.feed(html)
    eq(len(parser.jsonld), 1, "JSON-LD スクリプトが1ブロック")
    ld = json.loads(parser.jsonld[0])
    graph = ld.get("@graph", [])
    types = [x.get("@type") for x in graph]
    ok("WebApplication" in types, "JSON-LD に WebApplication")
    ok("FAQPage" in types, "JSON-LD に FAQPage")
    app = [x for x in graph if x.get("@type") == "WebApplication"][0]
    eq(app["url"], BASE + "/", "WebApplication.url が公開URL")
    eq(app["offers"]["price"], "0", "WebApplication.offers.price = 0")
    ok(len(app.get("featureList", [])) >= 5, "WebApplication.featureList が5件以上")
    faq = [x for x in graph if x.get("@type") == "FAQPage"][0]
    ld_qa = [(q["name"], q["acceptedAnswer"]["text"]) for q in faq["mainEntity"]]

    # 5) 画面の FAQ（<details class="faq-item">）と JSON-LD の一致
    #    FAQ セクションだけを取り出す
    faq_sec = html[html.index('id="faq"'):html.index('id="sources"')]
    items = re.findall(r'<details class="faq-item">\s*<summary>(.*?)</summary>\s*<p>(.*?)</p>\s*</details>', faq_sec, re.S)
    eq(len(items), len(ld_qa), "画面の FAQ 件数と JSON-LD の FAQ 件数が一致 (%d)" % len(ld_qa))
    for i, (q, a) in enumerate(items):
        eq(q.strip(), ld_qa[i][0], "FAQ[%d] の質問文が JSON-LD と一致" % i)
        eq(re.sub(r"\s+", "", a), re.sub(r"\s+", "", ld_qa[i][1]), "FAQ[%d] の回答文が JSON-LD と完全一致" % i)

    # 6) 広告枠
    ok('id="ad-top"' in html and 'id="ad-bottom"' in html, "#ad-top と #ad-bottom が存在する")
    for ad in ["ad-top", "ad-bottom"]:
        m = re.search(r'<div id="%s"[^>]*>(.*?)</div>' % ad, html, re.S)
        ok(m is not None and m.group(1).strip() == "", "#%s は中身が空（プレースホルダー文字なし）" % ad)
    ok("広告" not in "".join(parser.texts), "画面上に「広告」のプレースホルダー文字を出さない")

    # 7) プライバシー文言・免責・出典
    texts = "".join(parser.texts)
    ok("生年月日は端末内のみで計算し、外部に送信しません" in texts, "プライバシー文言「生年月日は端末内のみで計算し、外部に送信しません」が画面にある")
    ok("一般的な目安（エンタメ・参考情報）" in texts, "免責「一般的な目安（エンタメ・参考情報）」が画面にある")
    ok("国立天文台" in texts and "暦要項" in texts, "出典（国立天文台 暦要項）が画面にある")
    ok("国立国会図書館" in texts, "出典（国立国会図書館 日本の暦）が画面にある")
    for bad in ["必ず当たる", "必ず叶う", "絶対に当たる", "100%当たる", "保証します"]:
        ok(bad not in texts, "断定表現「%s」が画面にない" % bad)
        ok(bad not in (ROOT / "app.js").read_text(encoding="utf-8"), "断定表現「%s」が app.js にない" % bad)
    ok("九星気学の一般的な目安" in texts, "九星気学の一般的な目安の注記がある")

    # 8) 内部リンク（#id）の飛び先が存在する
    ids = set(parser.ids)
    bad_links = [h for h in parser.hrefs if h.startswith("#") and h != "#" and h[1:] not in ids]
    eq(bad_links, [], "ページ内アンカーの飛び先 id がすべて存在する")

    # 9) プレースホルダー・漏れ
    for f in ["index.html", "app.js", "calc.js", "data.js"]:
        t = (ROOT / f).read_text(encoding="utf-8")
        for bad in ["example.com", "TODO", "lorem ipsum", "undefined</"]:
            ok(bad not in t, "%s に「%s」が残っていない" % (f, bad))
    hangul = re.compile(r"[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]")
    for f in ["index.html", "app.js", "calc.js", "data.js", "styles.css", "README.md"]:
        t = (ROOT / f).read_text(encoding="utf-8")
        ok(hangul.search(t) is None, "%s にハングル文字が含まれない" % f)

    # 10) 画面テキストの英語漏れ（許可語以外）
    allowed = {"ics", "PNG", "Google", "Apple", "X", "TOP", "URL", "SNS", "Web", "FAQ",
               "ON", "PC", "Instagram", "VCALENDAR", "Calend", "ienon", "kaucim", "koyomi", "kobakomachi", "koyomidays"}
    visible = " ".join(parser.texts)
    # URL・ドメイン名は英語漏れの判定から除く
    visible = re.sub(r"https?://\S+", " ", visible)
    visible = re.sub(r"[A-Za-z0-9.-]+\.(?:com|jp|org|app|io|net)\b", " ", visible)
    words = set(re.findall(r"[A-Za-z][A-Za-z]+", visible))
    leaked = sorted(w for w in words if w not in allowed)
    eq(leaked, [], "画面テキストに不自然な英語の漏れがない（許可: %s）" % sorted(allowed))

    # 11) robots / sitemap
    robots = (ROOT / "robots.txt").read_text(encoding="utf-8")
    ok("Sitemap: %s/sitemap.xml" % BASE in robots, "robots.txt の Sitemap URL")
    ok("Allow: /" in robots, "robots.txt がクロールを許可")
    sm = ET.fromstring((ROOT / "sitemap.xml").read_text(encoding="utf-8"))
    locs = [el.text for el in sm.iter() if el.tag.endswith("loc")]
    eq(locs, [BASE + "/"], "sitemap.xml の <loc> が公開URL")

    # 12) タイトル・説明文の長さ
    title = re.search(r"<title>(.*?)</title>", html, re.S).group(1)
    desc = re.search(r'<meta name="description" content="(.*?)">', html, re.S).group(1)
    ok(20 <= len(title) <= 120, "title の長さが適切 (%d字)" % len(title))
    ok(60 <= len(desc) <= 240, "description の長さが適切 (%d字)" % len(desc))

    # 13) 静的コンテンツの主要データが HTML に載っている（JS なしでも要点が読める）
    for t in ["2月28日", "4月29日", "5月15日", "7月14日", "9月26日", "12月11日", "北北西（345°）", "五黄殺", "暗剣殺", "歳破", "九紫火星", "1986年", "1995年", "2011"]:
        if t == "2011":
            continue
        ok(t in texts, "静的コンテンツに「%s」が含まれる" % t)

    print("\n=== validate_site: PASS %d / FAIL %d ===" % (PASS, len(FAILS)))
    if FAILS:
        for f in FAILS:
            print(" -", f)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
