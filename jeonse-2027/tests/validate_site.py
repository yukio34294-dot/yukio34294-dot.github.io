#!/usr/bin/env python3
"""정적 사이트 구조·SEO·JSON-LD 검증 스크립트."""
import json
import pathlib
import re
import sys
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parent.parent
HTML_PATH = ROOT / "index.html"
APP_PATH = ROOT / "app.js"
CSS_PATH = ROOT / "styles.css"

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}

errors = []
warnings = []


class TagChecker(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.ids = []
        self.scripts = {"application/ld+json": [], "src": []}
        self._in_ld = False
        self._ld_buf = []
        self.faq_items = []
        self._in_faq = False
        self._faq_buf = []
        self._faq_depth = 0
        self.local_resources = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag not in VOID:
            self.stack.append((tag, attrs.get("id")))
        if "id" in attrs:
            self.ids.append(attrs["id"])
        if tag == "script":
            t = attrs.get("type")
            if t == "application/ld+json":
                self._in_ld = True
                self._ld_buf = []
            elif attrs.get("src"):
                self.scripts["src"].append(attrs["src"])
        if tag == "link" and attrs.get("href"):
            self.local_resources.append(attrs["href"])
        if tag == "details" and "faq-item" in (attrs.get("class") or ""):
            self._in_faq = True
            self._faq_buf = []

    def handle_endtag(self, tag):
        if tag == "script" and self._in_ld:
            self._in_ld = False
            self.scripts["application/ld+json"].append("".join(self._ld_buf))
        if tag == "details" and self._in_faq:
            self._in_faq = False
            self.faq_items.append("".join(self._faq_buf))
        if tag in VOID:
            return
        if not self.stack:
            errors.append(f"닫는 태그 </{tag}>에 대응하는 여는 태그가 없습니다.")
            return
        open_tag, open_id = self.stack.pop()
        if open_tag != tag:
            errors.append(f"태그 불일치: <{open_tag}{' id=' + open_id if open_id else ''}> … </{tag}>")
            # 복구 시도
            while self.stack and self.stack[-1][0] != tag:
                self.stack.pop()
            if self.stack:
                self.stack.pop()

    def handle_data(self, data):
        if self._in_ld:
            self._ld_buf.append(data)
        if self._in_faq:
            self._faq_buf.append(data)


def norm(text: str) -> str:
    text = re.sub(r"<[^>]+>", "", text)
    text = text.replace("‘", "'").replace("’", "'").replace("“", '"').replace("”", '"')
    text = re.sub(r"\s+", " ", text).strip()
    return text


def main() -> int:
    html = HTML_PATH.read_text(encoding="utf-8")
    checker = TagChecker()
    checker.feed(html)
    checker.close()

    if checker.stack:
        errors.append("닫히지 않은 태그: " + ", ".join(f"<{t}>" for t, _ in checker.stack))

    # 중복 id
    seen = set()
    for i in checker.ids:
        if i in seen:
            errors.append(f"중복 id: {i}")
        seen.add(i)

    # 필수 id / app.js 참조 id
    app = APP_PATH.read_text(encoding="utf-8")
    referenced = set(re.findall(r"\$\('([^']+)'\)", app))
    referenced |= set(re.findall(r"getElementById\('([^']+)'\)", app))
    for i in sorted(referenced):
        if i not in seen:
            errors.append(f"app.js가 참조하는 id가 HTML에 없습니다: {i}")

    # 인라인 이벤트 핸들러 금지(간단 점검)
    if re.search(r"\son(click|change|input|load)=", html):
        warnings.append("인라인 이벤트 핸들러가 있습니다.")

    # 로컬 리소스 존재 여부
    for href in checker.local_resources:
        if href.startswith("http"):
            warnings.append(f"외부 링크 리소스: {href}")
        elif not (ROOT / href).exists():
            errors.append(f"로컬 리소스 없음: {href}")
    for src in checker.scripts["src"]:
        # GA4 측정 태그(gtag.js)만 외부 스크립트로 허용
        if src.startswith("https://www.googletagmanager.com/gtag/js?"):
            continue
        if not (ROOT / src).exists():
            errors.append(f"스크립트 파일 없음: {src}")

    # JSON-LD
    ld_docs = []
    for raw in checker.scripts["application/ld+json"]:
        try:
            ld_docs.append(json.loads(raw))
        except Exception as exc:  # noqa: BLE001
            errors.append(f"JSON-LD 파싱 실패: {exc}")

    types = [d.get("@type") for d in ld_docs]
    for required in ("WebApplication", "FAQPage"):
        if required not in types:
            errors.append(f"JSON-LD {required} 누락")

    faq_doc = next((d for d in ld_docs if d.get("@type") == "FAQPage"), None)
    visible_faq = [norm(x) for x in checker.faq_items]
    if faq_doc:
        ld_faq = []
        for q in faq_doc.get("mainEntity", []):
            ld_faq.append(norm(q["name"] + " " + q["acceptedAnswer"]["text"]))
        if len(ld_faq) != len(visible_faq):
            errors.append(f"FAQ 개수 불일치: JSON-LD {len(ld_faq)}개 vs 화면 {len(visible_faq)}개")
        for idx, (a, b) in enumerate(zip(ld_faq, visible_faq)):
            if a != b:
                errors.append(f"FAQ {idx + 1} 문구가 JSON-LD와 화면이 다릅니다.")
                # 어디서 다른지 간단히 표시
                for k in range(min(len(a), len(b))):
                    if a[k] != b[k]:
                        warnings.append(f"  FAQ {idx + 1} 첫 차이: LD='{a[max(0, k - 30):k + 40]}' / 화면='{b[max(0, k - 30):k + 40]}'")
                        break

    # 메타 태그
    for needed in ['<meta name="description"', '<meta property="og:title"', '<meta property="og:description"',
                   '<meta property="og:type"', '<meta property="og:image"', '<link rel="canonical"',
                   '<meta name="viewport"']:
        if needed not in html:
            errors.append(f"필수 메타 누락: {needed}")
    title = re.search(r"<title>(.*?)</title>", html, re.S)
    desc = re.search(r'<meta name="description" content="(.*?)">', html, re.S)
    if title:
        print(f"title ({len(title.group(1))}자): {title.group(1)}")
    if desc:
        print(f"description ({len(desc.group(1))}자)")
        if len(desc.group(1)) > 160:
            warnings.append("meta description가 160자를 넘습니다.")

    # CSS 중괄호 균형
    css = CSS_PATH.read_text(encoding="utf-8")
    if css.count("{") != css.count("}"):
        errors.append(f"CSS 중괄호 불균형: {{ {css.count('{')} / }} {css.count('}')}")

    # robots / sitemap
    for name in ("robots.txt", "sitemap.xml", "og-image.png", "assets/favicon.svg"):
        if not (ROOT / name).exists():
            errors.append(f"파일 누락: {name}")

    print(f"HTML id {len(seen)}개, FAQ {len(visible_faq)}개, JSON-LD {len(ld_docs)}개, 로컬 리소스 {len(checker.local_resources)}개")
    for w in warnings:
        print("  ⚠", w)
    if errors:
        for e in errors:
            print("  ✗", e)
        print(f"검증 실패: {len(errors)}건")
        return 1
    print("정적 사이트 검증 통과 ✓")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
