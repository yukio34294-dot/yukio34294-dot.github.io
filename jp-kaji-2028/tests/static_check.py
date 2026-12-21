#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
静的な検証スクリプト（index.html / app.js / sitemap.xml / robots.txt / og-image.png）

・メタタグ（naver-site-verification / GA4 gtag.js / canonical / OGP / Twitter Card）
・JSON-LD（WebApplication / FAQPage）の構文と FAQ 件数の一致
・内部アンカーリンク（#id）と id の重複
・ローカル参照ファイルの存在
・外部リンクの target="_blank" + rel="noopener"
・app.js が参照する DOM id が index.html に存在するか
・出典 URL（令和9年度与党税制改正大綱・こども家庭庁要望・解説記事）の記載
・sitemap.xml / robots.txt の URL 整合、example.com の残存がないこと
・og-image.png のサイズ（1200×630）

使い方:
    python3 tests/static_check.py
"""
import json
import os
import re
import sys
from html.parser import HTMLParser

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BASE_URL = "https://yukio34294-dot.github.io/jp-kaji-2028/"

failures = []


def check(cond, msg):
    print(("[OK ] " if cond else "[NG ] ") + msg)
    if not cond:
        failures.append(msg)


class DomCollector(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = []
        self.anchors = []
        self.local_refs = []
        self.blank_links = []
        self.metas = {}
        self.links = []
        self.scripts = []
        self.ldjson = []
        self._in_ldjson = False
        self._ld_buf = []
        self._in_inline_script = False
        self._inline_buf = []
        self._in_title = False
        self._title_buf = []
        self.title = ""

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.append(a["id"])
        if tag == "a":
            href = a.get("href", "")
            if href.startswith("#") and len(href) > 1:
                self.anchors.append(href[1:])
            if href and not href.startswith(("#", "http://", "https://", "mailto:", "tel:")):
                self.local_refs.append(href)
            if a.get("target") == "_blank":
                self.blank_links.append((href, a.get("rel", "")))
        if tag == "link":
            self.links.append(a)
            if "href" in a and not a["href"].startswith(("http://", "https://", "#")):
                self.local_refs.append(a["href"])
        if tag == "script":
            if a.get("type") == "application/ld+json":
                self._in_ldjson = True
                self._ld_buf = []
            else:
                if "src" in a:
                    self.scripts.append(a["src"])
                    if not a["src"].startswith(("http://", "https://")):
                        self.local_refs.append(a["src"])
                else:
                    self._in_inline_script = True
                    self._inline_buf = []
        if tag == "meta":
            key = a.get("name") or a.get("property")
            if key:
                self.metas[key] = a.get("content", "")
        if tag == "title":
            self._in_title = True
            self._title_buf = []

    def handle_endtag(self, tag):
        if tag == "script":
            if self._in_ldjson:
                self.ldjson.append("".join(self._ld_buf))
                self._in_ldjson = False
            elif self._in_inline_script:
                self._inline_script = "".join(self._inline_buf)
                self._inline_buf = []
                self._in_inline_script = False
        if tag == "title":
            self._in_title = False
            self.title = "".join(self._title_buf).strip()

    def handle_data(self, data):
        if self._in_ldjson:
            self._ld_buf.append(data)
        elif self._in_inline_script:
            self._inline_buf.append(data)
        elif self._in_title:
            self._title_buf.append(data)


def main():
    html_path = os.path.join(ROOT, "index.html")
    with open(html_path, encoding="utf-8") as f:
        html = f.read()

    dom = DomCollector()
    dom.feed(html)

    # ---------- メタタグ ----------
    check(dom.metas.get("naver-site-verification") == "375f9519626988cdb8a08de8fa53bc2d565f07ec",
          "naver-site-verification メタタグ（値一致）")
    check("https://www.googletagmanager.com/gtag/js?id=G-ZM87JR21ND" in dom.scripts,
          "GA4 gtag.js スニペット（src 一致）")
    inline = "".join(dom._inline_buf) if hasattr(dom, "_inline_buf") else ""
    # インラインスクリプトは最後の1つしか残らないことがあるので、HTML 原文で確認する
    check(re.search(r"gtag\('config',\s*'G-ZM87JR21ND'\)", html) is not None,
          "GA4 gtag('config', 'G-ZM87JR21ND') の設定")
    check(dom.metas.get("robots") == "index, follow", "robots メタタグ: index, follow")
    check(dom.metas.get("theme-color") == "#0f2a4a", "theme-color メタタグ")

    canon = [l.get("href") for l in dom.links if l.get("rel") == "canonical"]
    check(canon == [BASE_URL], f"canonical = {BASE_URL}（実際: {canon}）")
    check(dom.metas.get("og:url") == BASE_URL, "og:url = 公開URL")
    check(dom.metas.get("og:image") == BASE_URL + "og-image.png", "og:image = 公開URL + og-image.png")
    check(dom.metas.get("twitter:image") == BASE_URL + "og-image.png", "twitter:image = 公開URL + og-image.png")
    check(dom.metas.get("og:image:width") == "1200" and dom.metas.get("og:image:height") == "630", "og:image 1200×630 指定")
    check(dom.metas.get("twitter:card") == "summary_large_image", "twitter:card = summary_large_image")
    check(dom.metas.get("og:type") == "website" and dom.metas.get("og:locale") == "ja_JP", "og:type / og:locale")
    check(bool(dom.metas.get("og:title")) and bool(dom.metas.get("og:description")), "og:title / og:description が設定されている")
    check("家事支援" in dom.title and "ベビーシッター" in dom.title and "2028" in dom.title, f"title: {dom.title}")
    check(len(dom.metas.get("description", "")) >= 80, f"description の長さ: {len(dom.metas.get('description', ''))}文字")
    check("2028" in dom.metas.get("description", "") and "50万円" in dom.metas.get("description", ""), "description に主要数値（2028・50万円）")
    check(not re.search(r"example\.com", html), "example.com のプレースホルダーが残っていない")

    # ---------- JSON-LD ----------
    check(len(dom.ldjson) == 1, f"JSON-LD ブロック数: {len(dom.ldjson)}")
    ld = None
    try:
        ld = json.loads(dom.ldjson[0])
        check(True, "JSON-LD が有効な JSON")
    except Exception as e:  # noqa: BLE001
        check(False, f"JSON-LD の JSON パース: {e}")
    if ld:
        graph = ld.get("@graph", [])
        types = [g.get("@type") for g in graph]
        check("WebApplication" in types, "JSON-LD: WebApplication")
        check("FAQPage" in types, "JSON-LD: FAQPage")
        app = [g for g in graph if g.get("@type") == "WebApplication"][0]
        check(app.get("url") == BASE_URL, "JSON-LD WebApplication.url")
        faq = [g for g in graph if g.get("@type") == "FAQPage"][0]
        ld_q = len(faq.get("mainEntity", []))
        visible_q = len(re.findall(r'<details class="faq-item"', html))
        check(ld_q == visible_q and ld_q >= 10, f"FAQ 件数が JSON-LD と画面で一致（{ld_q} / {visible_q}）")

    # ---------- id と アンカー ----------
    dup = sorted({i for i in dom.ids if dom.ids.count(i) > 1})
    check(not dup, f"id の重複なし（重複: {dup}）")
    missing_anchor = sorted({a for a in dom.anchors if a not in dom.ids})
    check(not missing_anchor, f"内部アンカーの参照先 id がすべて存在（欠落: {missing_anchor}）")
    check(len(dom.anchors) >= 8, f"内部アンカー数: {len(dom.anchors)}")

    # ---------- ローカル参照 ----------
    missing_local = []
    for ref in dom.local_refs:
        path = ref.split("#")[0].split("?")[0]
        if path and not os.path.exists(os.path.join(ROOT, path)):
            missing_local.append(ref)
    check(not missing_local, f"ローカル参照ファイルが存在（欠落: {missing_local}）")

    # ---------- 外部リンク ----------
    bad_blank = [h for h, rel in dom.blank_links if "noopener" not in rel]
    check(not bad_blank, f"target=_blank の外部リンクに rel=noopener（欠落: {bad_blank}）")
    check(any(h == "https://yukio34294-dot.github.io/jp-gift-2027/" for h, _ in dom.blank_links),
          "関連ツールに jp-gift-2027 へのリンク")
    for url in (
        "https://www.jimin.jp/news/policy/214884.html",
        "https://storage.jimin.jp/pdf/news/policy/214884_1.pdf",
        "https://www.mof.go.jp/tax_policy/tax_reform/outline/fy2027/request/cfa/09y_cfa_k_04.pdf",
        "https://m-assets.com/lp/online/blog/babysitter-kajishien-kojo-itsukara",
        "https://tax-radar.jp/changes/kaji-shien-zeigaku-koujo/",
    ):
        check(f'href="{url}"' in html, f"出典 URL の記載: {url}")

    # ---------- app.js が参照する id ----------
    with open(os.path.join(ROOT, "app.js"), encoding="utf-8") as f:
        app_js = f.read()
    referenced = set(re.findall(r"\$\('([A-Za-z0-9_-]+)'\)", app_js))
    referenced |= set(re.findall(r"getElementById\('([A-Za-z0-9_-]+)'\)", app_js))
    missing_ids = sorted(i for i in referenced if i not in dom.ids)
    check(not missing_ids, f"app.js の $('id') 参照先がすべて index.html に存在（欠落: {missing_ids}）")
    check(len(referenced) >= 25, f"app.js の id 参照数: {len(referenced)}")

    # data-field の参照先
    field_refs = set(re.findall(r'data-field="([A-Za-z0-9_-]+)"', html))
    missing_fields = sorted(f for f in field_refs if f not in dom.ids)
    check(not missing_fields, f"チップの data-field 参照先が存在（欠落: {missing_fields}）")

    # ラベル for / aria-controls の参照先
    for_attrs = set(re.findall(r'\bfor="([A-Za-z0-9_-]+)"', html)) | set(re.findall(r'aria-labelledby="([A-Za-z0-9_-]+)"', html))
    missing_for = sorted(x for x in for_attrs if x not in dom.ids)
    check(not missing_for, f"label for / aria-labelledby の参照先 id が存在（欠落: {missing_for}）")

    # ---------- sitemap / robots ----------
    with open(os.path.join(ROOT, "sitemap.xml"), encoding="utf-8") as f:
        sitemap = f.read()
    with open(os.path.join(ROOT, "robots.txt"), encoding="utf-8") as f:
        robots = f.read()
    check(f"<loc>{BASE_URL}</loc>" in sitemap, "sitemap.xml の <loc> が公開URL")
    check(f"Sitemap: {BASE_URL}sitemap.xml" in robots, "robots.txt の Sitemap が公開URL")
    check("example.com" not in sitemap and "example.com" not in robots, "sitemap / robots に example.com が残っていない")

    # ---------- og-image ----------
    og_path = os.path.join(ROOT, "og-image.png")
    check(os.path.exists(og_path) and os.path.getsize(og_path) > 10000, "og-image.png が存在")
    try:
        from PIL import Image  # noqa: WPS433
        im = Image.open(og_path)
        check(im.size == (1200, 630), f"og-image.png のサイズ: {im.size}")
    except Exception as e:  # noqa: BLE001
        print(f"[-- ] PIL による og-image サイズ確認をスキップ: {e}")

    # ---------- 必須文言（大綱段階の注意書き） ----------
    for phrase in (
        "大綱段階の未確定事項",
        "令和9年度与党税制改正大綱（2026年12月18日公表）",
        "法律成立前",
        "事業者認定",
        "年末調整",
        "住民税",
        "年齢の判定基準日",
        "所得税の額を超える場合の取扱い",
        "5年間",
        "確定申告書に明細書",
        "補助金等",
    ):
        check(phrase in html, f"必須文言の記載: {phrase}")

    print()
    if failures:
        print(f"NG {len(failures)} 件:")
        for f in failures:
            print(" -", f)
        sys.exit(1)
    print("すべての静的チェックに合格しました。")


if __name__ == "__main__":
    main()
