#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
相続空き家 3,000万円特別控除（2028年改正対応）シミュレーター — 静的ファイルの検証
（SEO・メタタグ・GA4・構造化データ・内部リンク・早見表と calc.js の一致・簡体字混入 など）
"""
import json
import os
import pathlib
import re
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
FAILS = []
PASS = 0

for candidate in (os.environ.get("DUKPY_PATH"), "/workspace/tmp/pyjs2", "/workspace/tmp/pyjs"):
    if candidate and os.path.isdir(candidate) and candidate not in sys.path:
        sys.path.insert(0, candidate)
import dukpy  # noqa: E402

BASE = "https://yukio34294-dot.github.io/jp-akiya-2028/"
GIFT_URL = "https://yukio34294-dot.github.io/jp-gift-2027/"
NAVER = "375f9519626988cdb8a08de8fa53bc2d565f07ec"
GA4 = "G-ZM87JR21ND"


def ok(cond, msg):
    global PASS
    if cond:
        PASS += 1
    else:
        FAILS.append(msg)
        print("FAIL:", msg)


def eq(a, b, msg):
    ok(a == b, "%s (actual=%r expected=%r)" % (msg, a, b))


class Collector(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = []
        self.hrefs = []
        self.metas = {}
        self.links = []
        self.scripts = []        # (attrs, text)
        self.in_script = False
        self.cur_attrs = None
        self.cur_text = []
        self.faq = []            # [{'summary':..., 'p':...}]
        self.in_summary = False
        self.summary_buf = []
        self.in_faq_p = False
        self.p_buf = []
        self.in_faq = 0
        self.matrix_cells = []   # dict(attrs, classes, text)
        self.in_td = False
        self.td_attrs = None
        self.td_text = []
        self.text_parts = []
        self.in_style_or_script = False
        self.cur_script_is_js = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.append(a["id"])
        if tag == "a" and "href" in a:
            self.hrefs.append(a["href"])
        if tag == "meta":
            key = a.get("name") or a.get("property") or a.get("http-equiv")
            if key:
                self.metas[key] = a.get("content", "")
        if tag == "link":
            self.links.append(a)
        if tag == "script":
            self.in_script = True
            self.cur_attrs = a
            self.cur_text = []
            self.in_style_or_script = a.get("type") != "application/ld+json"
        if tag == "style":
            self.in_style_or_script = True
        cls = a.get("class", "")
        if tag == "details" and "faq-item" in cls:
            self.faq.append({"summary": "", "p": ""})
            self.in_faq = len(self.faq)
        if tag == "summary" and self.in_faq:
            self.in_summary = True
            self.summary_buf = []
        if tag == "p" and self.in_faq:
            self.in_faq_p = True
            self.p_buf = []
        if tag == "td" and "data-build" in a:
            self.in_td = True
            self.td_attrs = a
            self.td_text = []

    def handle_endtag(self, tag):
        if tag == "script":
            self.in_script = False
            self.scripts.append((self.cur_attrs or {}, "".join(self.cur_text)))
            self.in_style_or_script = False
        if tag == "style":
            self.in_style_or_script = False
        if tag == "summary" and self.in_summary:
            self.in_summary = False
            if self.faq:
                self.faq[-1]["summary"] = "".join(self.summary_buf).strip()
        if tag == "p" and self.in_faq_p:
            self.in_faq_p = False
            if self.faq and not self.faq[-1]["p"]:
                self.faq[-1]["p"] = "".join(self.p_buf).strip()
        if tag == "details" and self.in_faq:
            self.in_faq -= 1
        if tag == "td" and self.in_td:
            self.in_td = False
            self.matrix_cells.append({
                "attrs": self.td_attrs,
                "classes": (self.td_attrs.get("class") or "").split(),
                "text": "".join(self.td_text).strip(),
            })

    def handle_data(self, data):
        if self.in_script:
            self.cur_text.append(data)
        if self.in_summary:
            self.summary_buf.append(data)
        if self.in_faq_p:
            self.p_buf.append(data)
        if self.in_td:
            self.td_text.append(data)
        if not self.in_style_or_script:
            self.text_parts.append(data)


def norm(s):
    return re.sub(r"\s+", "", s or "")


def main():
    # ---------- 必須ファイル ----------
    required = ["index.html", "styles.css", "calc.js", "app.js", "favicon.svg",
                "robots.txt", "sitemap.xml", "og-image.png", "README.md",
                "tools/og_card.html", "tools/make_og.py",
                "tests/test_calc.py", "tests/validate_site.py", "tests/e2e_check.py", "tests/run_tests.py"]
    for f in required:
        ok((ROOT / f).is_file(), "必須ファイルが存在する: %s" % f)

    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "styles.css").read_text(encoding="utf-8")
    appjs = (ROOT / "app.js").read_text(encoding="utf-8")
    calcjs = (ROOT / "calc.js").read_text(encoding="utf-8")

    c = Collector()
    c.feed(html)

    # ---------- head メタ ----------
    eq(c.metas.get("naver-site-verification"), NAVER, "naver-site-verification が指定値と一致")
    ok('<meta name="naver-site-verification" content="%s" />' % NAVER in html,
       "naver-site-verification のタグ形式が一致")
    ok("https://www.googletagmanager.com/gtag/js?id=%s" % GA4 in html, "GA4 の gtag.js スニペットがある")
    ok("gtag('config', '%s')" % GA4 in html, "GA4 の config 設定がある")
    ok("gtag('js', new Date())" in html, "GA4 の初期化がある")

    eq(c.metas.get("robots"), "index, follow", "robots meta")
    ok(c.metas.get("viewport", "").startswith("width=device-width"), "viewport meta")
    ok("theme-color" in c.metas, "theme-color")
    ok("format-detection" in c.metas, "format-detection")
    title = re.search(r"<title>(.*?)</title>", html, re.S)
    ok(title and "2028" in title.group(1) and "相続空き家" in title.group(1), "title に相続空き家・2028 を含む")
    ok(30 <= len(c.metas.get("description", "")) <= 210, "description の長さが適切 (%d)" % len(c.metas.get("description", "")))
    ok("2028" in c.metas.get("description", "") and "2001" in c.metas.get("description", ""), "description に 2028・2001 を含む")

    canon = [l for l in c.links if l.get("rel") == "canonical"]
    eq(len(canon), 1, "canonical が1つ")
    eq(canon[0].get("href"), BASE, "canonical の URL")
    eq(c.metas.get("og:url"), BASE, "og:url の URL")
    eq(c.metas.get("og:image"), BASE + "og-image.png", "og:image の URL")
    eq(c.metas.get("twitter:image"), BASE + "og-image.png", "twitter:image の URL")
    eq(c.metas.get("og:type"), "website", "og:type")
    eq(c.metas.get("og:locale"), "ja_JP", "og:locale")
    eq(c.metas.get("twitter:card"), "summary_large_image", "twitter:card")
    for prop in ("og:title", "og:description", "og:site_name", "og:image:alt", "og:image:width", "og:image:height", "twitter:title", "twitter:description"):
        ok(prop in c.metas and len(c.metas[prop]) > 0, "meta %s が存在" % prop)
    eq(c.metas.get("og:image:width"), "1200", "og:image:width")
    eq(c.metas.get("og:image:height"), "630", "og:image:height")
    ok("example.com" not in html, "プレースホルダー example.com が残っていない")
    ok("TODO" not in html, "TODO コメントが残っていない")

    ok(c.metas.get("og:site_name", "") and "相続空き家" in c.metas.get("og:site_name", ""), "og:site_name")

    # ---------- OG画像 ----------
    im = Image.open(ROOT / "og-image.png")
    eq(im.size, (1200, 630), "og-image.png のサイズが 1200x630")

    # ---------- favicon・CSS・JS ----------
    fav = [l for l in c.links if l.get("rel") == "icon"]
    ok(fav and fav[0].get("href") == "favicon.svg", "favicon.svg を参照")
    csslinks = [l for l in c.links if l.get("rel") == "stylesheet"]
    ok(len(csslinks) == 1 and csslinks[0].get("href") == "styles.css", "styles.css だけを参照 (外部CSSなし)")
    srcs = [a.get("src", "") for a, _ in c.scripts if a.get("src")]
    ok("calc.js" in srcs and "app.js" in srcs, "calc.js と app.js を読み込む")
    ext_srcs = [s for s in srcs if s.startswith("http")]
    ok(len(ext_srcs) == 1 and "googletagmanager.com" in ext_srcs[0], "外部スクリプトは GA4 のみ: %r" % ext_srcs)
    ok("http://" not in html.replace("http://www.w3.org/2000/svg", ""), "http:// の混在なし")
    ok("family=" not in html, "外部フォント読み込みなし")

    # ---------- 構造化データ ----------
    jsonlds = [txt for a, txt in c.scripts if a.get("type") == "application/ld+json"]
    eq(len(jsonlds), 1, "JSON-LD が1ブロック")
    ld = json.loads(jsonlds[0])
    graph = ld.get("@graph", [])
    app_nodes = [n for n in graph if n.get("@type") == "WebApplication"]
    faq_nodes = [n for n in graph if n.get("@type") == "FAQPage"]
    eq(len(app_nodes), 1, "JSON-LD WebApplication")
    eq(len(faq_nodes), 1, "JSON-LD FAQPage")
    app = app_nodes[0]
    eq(app.get("url"), BASE, "JSON-LD url")
    ok(app.get("inLanguage") == "ja" and app.get("isAccessibleForFree") is True, "JSON-LD 言語・無料")
    ok(len(app.get("featureList", [])) >= 5, "JSON-LD featureList 5項目以上")
    eq(app.get("dateModified"), "2026-12-21", "JSON-LD dateModified")

    # FAQ の JSON-LD と画面の一致
    visible_faq = [f for f in c.faq if f["summary"]]
    ok(len(visible_faq) >= 8, "FAQ 項目が8つ以上 (%d)" % len(visible_faq))
    ld_faq = faq_nodes[0].get("mainEntity", [])
    eq(len(ld_faq), len(visible_faq), "FAQ の JSON-LD 件数と画面の件数が一致")
    for i, q in enumerate(ld_faq):
        if i < len(visible_faq):
            eq(norm(q.get("name", "")), norm(visible_faq[i]["summary"]), "FAQ %d の質問文が一致" % (i + 1))
            eq(norm(q.get("acceptedAnswer", {}).get("text", "")), norm(visible_faq[i]["p"]), "FAQ %d の回答文が一致" % (i + 1))

    # ---------- 内部リンク・アンカー ----------
    ids = set(c.ids)
    ok(len(c.ids) == len(ids), "id が重複していない")
    anchors = [h for h in c.hrefs if h.startswith("#")]
    for a in anchors:
        ok(a[1:] in ids, "アンカー先が存在: %s" % a)
    ok("#calculator" in anchors and "#table" in anchors and "#requirements" in anchors and "#faq" in anchors and "#sources" in anchors,
       "ナビのアンカーが揃っている")
    # ページ内の相対リンク（画像・スクリプト以外）が実在ファイルを指す
    for l in c.links:
        href = l.get("href", "")
        if href and not href.startswith("http") and not href.startswith("#") and not href.startswith("data:"):
            ok((ROOT / href).exists(), "link 先ファイルが存在: %s" % href)
    for a, _ in c.scripts:
        src = a.get("src", "")
        if src and not src.startswith("http"):
            ok((ROOT / src).exists(), "script ファイルが存在: %s" % src)

    # 外部リンクの根拠
    for url in ("https://storage.jimin.jp/pdf/news/policy/214884_1.pdf",
                "https://www.nta.go.jp/taxes/shiraberu/taxanswer/joto/3306.htm",
                "https://www.nta.go.jp/taxes/shiraberu/taxanswer/joto/3208.htm",
                "https://www.mlit.go.jp/jutakukentiku/house/jutakukentiku_house_tk2_000030.html",
                "https://m-assets.com/lp/inheritance/blog/akiya-tokubetsu-kojo-2001nen-kenchiku-2028",
                GIFT_URL):
        ok(url in c.hrefs, "リンクが存在: %s" % url)
    ok("jp-gift-2027" in html and "関連ツール" in html, "関連ツールに jp-gift-2027 への相互リンクがある")

    # ---------- app.js が参照する id が HTML に存在する ----------
    ref_ids = set(re.findall(r"\$\('([A-Za-z0-9_\-]+)'\)", appjs))
    ref_ids |= set(re.findall(r"getElementById\('([A-Za-z0-9_\-]+)'\)", appjs))
    missing = sorted(i for i in ref_ids if i not in ids)
    eq(missing, [], "app.js が参照する id がすべて HTML に存在する")
    ok(len(ref_ids) >= 30, "app.js の参照 id 数 (%d)" % len(ref_ids))

    # app.js の DOM id 接頭辞（prefix + '-xxx'）も確認
    for prefix in ("cmp-2027", "cmp-2028", "cmp-final"):
        for suffix in ("box", "title", "ded", "tax", "net", "tag"):
            ok("%s-%s" % (prefix, suffix) in ids, "比較ボックスの id: %s-%s" % (prefix, suffix))

    # ---------- 早見表と calc.js の一致 ----------
    interp = dukpy.JSInterpreter()
    interp.evaljs(calcjs)
    cells = [x for x in c.matrix_cells if "data-build" in x["attrs"]]
    ok(len(cells) == 60, "早見表のデータセル数が60（6行×5列×2表）: %d" % len(cells))
    reduced_expected = 0
    for cell in cells:
        at = cell["attrs"]
        bp, iy, sy = at["data-build"], int(at["data-inherit"]), int(at["data-sale"])
        res = json.loads(interp.evaljs("JSON.stringify(AkiyaCalc.matrixDeduction('%s', %d, %d))" % (bp, iy, sy)))
        text = re.sub(r"<[^>]*>", "", cell["text"])
        text = text.split("(")[0].strip()
        if text in ("—", "-", ""):
            shown = 0
        else:
            m = re.match(r"([\d,]+)", text)
            shown = int(m.group(1).replace(",", "")) if m else -1
        eq(shown, res["amount"], "早見表 %s %d年相続→%d年売却" % (bp, iy, sy))
        if res["amount"] == 0:
            ok("cell-off" in cell["classes"], "早見表 %s %d→%d は cell-off" % (bp, iy, sy))
        elif res["status"] == "eligible" and res["isFinalYear"] and res["isReform"] and res["amount"] < (3000 if bp == "old" else 2000):
            reduced_expected += 1
            ok("cell-reduced" in cell["classes"], "早見表 %s %d→%d は cell-reduced" % (bp, iy, sy))
        else:
            ok("cell-ok" in cell["classes"], "早見表 %s %d→%d は cell-ok" % (bp, iy, sy))
    eq(reduced_expected, 8, "期限年（減額）セル数 = 8（新4＋旧4）")

    # ---------- 主要な文言・免責・大綱未記載の明示 ----------
    body_text = norm("".join(c.text_parts))
    for word in ("令和9年度与党税制改正大綱", "法律成立前", "免責", "大綱に記載がありません", "相続人3人以上",
                 "取り壊して土地だけを売る場合", "被相続人居住用家屋等確認書", "20.315%", "概算取得費", "損益分岐"):
        ok(word in body_text, "本文に「%s」が含まれる" % word)
    ok("以後" in html and "以后" not in html, "簡体字「以后」の混入なし")
    # 簡体字だけに使われる文字が日本語本文に混入していないか（「個」は日本語でも使うため除外）
    for s in ["以后", "约", "们", "这", "说", "卖", "买", "贵", "问题", "时候", "时间"]:
        ok(s not in html, "簡体字「%s」の混入なし (index.html)" % s)
        ok(s not in appjs and s not in calcjs, "簡体字「%s」の混入なし (js)" % s)
    ok("2026-12-21" in html, "最終更新日 2026-12-21")

    # ---------- robots.txt / sitemap.xml ----------
    robots = (ROOT / "robots.txt").read_text(encoding="utf-8")
    ok("Sitemap: %ssitemap.xml" % BASE in robots, "robots.txt の Sitemap URL")
    ok("Allow: /" in robots, "robots.txt Allow")
    tree = ET.parse(ROOT / "sitemap.xml")
    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    locs = [e.text for e in tree.getroot().findall("s:url/s:loc", ns)]
    eq(locs, [BASE], "sitemap.xml の loc")
    ok("2026-12-21" in (ROOT / "sitemap.xml").read_text(encoding="utf-8"), "sitemap lastmod")

    # ---------- CSS の基本整合 ----------
    ok("--navy-900" in css and "--accent-600" in css, "CSS パレット定義")
    for cls in (".compare-grid.cols-3", ".breakeven-box", ".matrix-table", ".compare-tag", ".related-tools"):
        ok(cls in css, "CSS に %s がある" % cls)
    ok("@media (max-width: 760px)" in css and "@media (max-width: 600px)" in css, "レスポンシブのメディアクエリ")
    ok(css.count("{") == css.count("}"), "CSS の波括弧が釣り合っている (%d/%d)" % (css.count("{"), css.count("}")))

    # ---------- 結果 ----------
    print()
    if FAILS:
        print("NG %d 件 / PASS %d 件" % (len(FAILS), PASS))
        for f in FAILS:
            print(" -", f)
        return 1
    print("静的検証 すべて合格（%d チェック）" % PASS)
    return 0


if __name__ == "__main__":
    sys.exit(main())
