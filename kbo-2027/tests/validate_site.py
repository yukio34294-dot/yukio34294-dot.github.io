#!/usr/bin/env python3
"""2027 KBO 라인업 빌더 — 정적 사이트 구조 · SEO · JSON-LD · 데이터 일치 검증 스크립트.

검증 항목:
 1. 필수 파일 존재 및 자원 링크 유효성 (외부 CDN 없이 로컬만 사용)
 2. index.html 태그 균형 · id 중복 · 필수 요소 id · 제목/메타/OG/Twitter
 3. WebApplication · FAQPage JSON-LD 구조 및 본문 FAQ 와의 일치
 4. #ad-top / #ad-bottom 이 보이는 텍스트·자식 없이 비어 있는지
 5. 구단별 스토브리그 안내 섹션이 data.js 와 일치하는지 (10개 구단 이름·이동 항목·프리셋)
 6. styles.css 중괄호 균형 · 반응형/접근성 규칙 · 광고 여백 규칙
 7. og-image.png 규격(1200×630) · favicon.svg · robots.txt · sitemap.xml
 8. data.js / core.js / app.js 구문 검사(QuickJS) 및 기준일·구단 수
"""
import json
import pathlib
import re
import struct
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors, warnings, checks = [], [], [0]


def check(cond, msg):
    checks[0] += 1
    if not cond:
        errors.append(msg)
    return bool(cond)


def warn(cond, msg):
    if not cond:
        warnings.append(msg)


VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}


class SiteParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.ids = []
        self.tags = []
        self.scripts = []          # {"src":..., "inline": bool, "type":...}
        self.links = []            # href
        self.meta = {}
        self.title = ""
        self._in_title = False
        self._in_ld = False
        self._ld_buf = []
        self.ld_json = []
        self.headings = []         # (tag, text)
        self._heading = None
        self.faq_items = []        # (summary, p)
        self._in_summary = False
        self._in_faq_p = False
        self._faq_cur = None
        self._buf = ""
        self.faq_depth = 0
        self.ad_text = {"ad-top": [], "ad-bottom": []}
        self.ad_children = {"ad-top": 0, "ad-bottom": 0}
        self._ad_stack = []
        self._ad_depth = {}
        self.guide_ids = []
        self.guide_text = {}
        self._guide_cur = None
        self._script_srcs = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags.append((tag, a))
        if tag not in VOID:
            self.stack.append(tag)
        if "id" in a:
            self.ids.append(a["id"])
            if a["id"] in self.ad_text:
                self._ad_stack.append(a["id"])
                self._ad_depth[a["id"]] = len(self.stack)
            if re.match(r"^guide-[A-Z]+$", a["id"]):
                self.guide_ids.append(a["id"])
                self._guide_cur = a["id"]
                self.guide_text[self._guide_cur] = []
        if self._ad_stack and tag not in VOID and a.get("id") not in self.ad_text:
            self.ad_children[self._ad_stack[-1]] += 1
        if tag == "meta":
            key = a.get("name") or a.get("property") or a.get("charset") and "charset"
            if a.get("charset"):
                self.meta["charset"] = a.get("charset")
            elif a.get("name"):
                self.meta["name:" + a["name"]] = a.get("content", "")
            elif a.get("property"):
                self.meta["prop:" + a["property"]] = a.get("content", "")
        if tag == "title":
            self._in_title = True
            self.title = ""
        if tag == "script":
            t = a.get("type")
            if t == "application/ld+json":
                self._in_ld = True
                self._ld_buf = []
            else:
                self.scripts.append({"src": a.get("src")})
                if a.get("src"):
                    self._script_srcs.append(a["src"])
        if tag == "link" and a.get("href"):
            self.links.append((a.get("rel", ""), a["href"]))
        if tag in ("h1", "h2", "h3"):
            self._heading = [tag, ""]
        if tag == "details" and "faq-item" in (a.get("class") or ""):
            self.faq_depth += 1
            self._faq_cur = ["", ""]
        if tag == "summary" and self.faq_depth:
            self._in_summary = True
            self._buf = ""
        if tag == "p" and self.faq_depth and self._faq_cur is not None:
            self._in_faq_p = True
            self._buf = ""

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if self.stack and self.stack[-1] == tag:
            self.stack.pop()
        else:
            # 잘못 닫힌 태그
            if tag in self.stack:
                while self.stack and self.stack[-1] != tag:
                    self.stack.pop()
                if self.stack:
                    self.stack.pop()
            errors.append(f"태그 불일치: </{tag}>")
        if self._ad_stack and len(self.stack) < self._ad_depth[self._ad_stack[-1]]:
            self._ad_stack.pop()
        if tag == "script" and self._in_ld:
            self._in_ld = False
            self.ld_json.append("".join(self._ld_buf))
        if tag == "title":
            self._in_title = False
        if tag in ("h1", "h2", "h3") and self._heading:
            self.headings.append((self._heading[0], " ".join(self._heading[1].split())))
            self._heading = None
        if tag == "summary" and self._in_summary:
            self._in_summary = False
            self._faq_cur[0] = " ".join(self._buf.split())
        if tag == "p" and self._in_faq_p:
            self._in_faq_p = False
            self._faq_cur[1] = " ".join(self._buf.split())
        if tag == "details" and self.faq_depth:
            self.faq_depth -= 1
            if self._faq_cur:
                self.faq_items.append(tuple(self._faq_cur))
                self._faq_cur = None

    def handle_data(self, data):
        if self._in_ld:
            self._ld_buf.append(data)
        if self._in_title:
            self.title += data
        if self._heading is not None:
            self._heading[1] += data
        if self._in_summary or self._in_faq_p:
            self._buf += data
        if self._ad_stack:
            self.ad_text[self._ad_stack[-1]].append(data)
        if self._guide_cur and data.strip():
            self.guide_text[self._guide_cur].append(data.strip())


def check_png(path, w, h):
    data = path.read_bytes()[:32]
    ok = data[:8] == b"\x89PNG\r\n\x1a\n"
    check(ok, f"{path.name}: PNG 시그니처 오류")
    if ok:
        pw, ph = struct.unpack(">II", data[16:24])
        check((pw, ph) == (w, h), f"{path.name}: 크기 {pw}×{ph} (기대 {w}×{h})")
    check(path.stat().st_size > 8000, f"{path.name}: 파일 크기 너무 작음")


def main():
    # ── 1. 필수 파일 ────────────────────────────────────────────────────────
    required = ["index.html", "styles.css", "data.js", "core.js", "app.js", "og-image.png", "robots.txt", "sitemap.xml", "README.md", "assets/favicon.svg"]
    for rel in required:
        check((ROOT / rel).is_file(), f"필수 파일 누락: {rel}")

    html_text = (ROOT / "index.html").read_text(encoding="utf-8")
    css_text = (ROOT / "styles.css").read_text(encoding="utf-8")
    app_text = (ROOT / "app.js").read_text(encoding="utf-8")
    core_text = (ROOT / "core.js").read_text(encoding="utf-8")
    data_text = (ROOT / "data.js").read_text(encoding="utf-8")
    robots = (ROOT / "robots.txt").read_text(encoding="utf-8")
    sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    readme = (ROOT / "README.md").read_text(encoding="utf-8")

    # ── 2. HTML 구조 ────────────────────────────────────────────────────────
    p = SiteParser()
    p.feed(html_text)
    p.close()
    check(not p.stack, f"닫히지 않은 태그: {p.stack}")
    dup = sorted({x for x in p.ids if p.ids.count(x) > 1})
    check(not dup, f"중복 id: {dup}")
    required_ids = [
        "editor", "team-picker", "team-banner", "team-name", "team-result", "team-note", "team-moves",
        "field", "field-markers", "field-dh", "field-caption", "card-canvas",
        "btn-download", "btn-copy", "btn-reset", "lineup-list", "pitcher-list",
        "comment-input", "comment-count", "btn-preset-comment",
        "ad-top", "ad-bottom", "picker", "picker-title", "picker-list", "picker-hint", "picker-close",
        "custom-form", "custom-name", "custom-kind", "custom-pos", "custom-hand", "custom-add", "toast",
        "team-guide", "faq", "notes",
    ]
    for rid in required_ids:
        check(rid in p.ids, f"필수 id 누락: #{rid}")
    check(sum(1 for t, _ in p.headings if t == "h1") == 1, "h1이 정확히 하나가 아님")
    check(any(t == "h2" for t, _ in p.headings), "h2 섹션 제목 없음")
    check(15 <= len(p.title.strip()) <= 90, f"title 길이 {len(p.title.strip())}")
    desc = p.meta.get("name:description", "")
    check(70 <= len(desc) <= 220, f"meta description 길이 {len(desc)}")
    check(p.meta.get("charset", "").lower() == "utf-8", "charset utf-8 누락")
    check("width=device-width" in p.meta.get("name:viewport", ""), "viewport 메타 누락")
    check(bool(p.meta.get("name:robots", "")), "robots 메타 누락")
    for key in ["prop:og:title", "prop:og:description", "prop:og:image", "prop:og:url", "prop:og:type", "name:twitter:card", "name:twitter:title", "name:twitter:description", "name:twitter:image"]:
        check(bool(p.meta.get(key)), f"메타 누락: {key}")
    check("og:image" in html_text and "og-image.png" in p.meta.get("prop:og:image", ""), "og:image 가 og-image.png 가 아님")
    check("width=device-width" in html_text and 'lang="ko"' in html_text, "html lang=ko 누락")

    # 자원 링크
    css_links = [h for r, h in p.links if "stylesheet" in r]
    check("styles.css" in css_links, "styles.css 링크 누락")
    icon_links = [h for r, h in p.links if "icon" in r]
    check(any("assets/favicon.svg" in h for h in icon_links), "favicon.svg 링크 누락")
    for rel, href in p.links:
        if rel in ("canonical", "preconnect", "dns-prefetch"):
            continue
        if href.startswith("http"):
            errors.append(f"로컬 페이지에 외부 link: {href}")
        elif href and not href.startswith("#"):
            check((ROOT / href.lstrip("/")).exists(), f"link 대상 파일 없음: {href}")
    ga_scripts = [s for s in p._script_srcs if s.startswith("https://www.googletagmanager.com/gtag/js?")]
    check(len(ga_scripts) <= 1, f"GA4 gtag.js가 중복 로드됨: {ga_scripts}")
    for src in p._script_srcs:
        # GA4 측정 태그(gtag.js)만 외부 스크립트로 허용
        if src in ga_scripts:
            continue
        check(not src.startswith("http"), f"외부 스크립트 사용: {src}")
        check((ROOT / src).exists(), f"스크립트 파일 없음: {src}")
    local_scripts = [s for s in p._script_srcs if s not in ga_scripts]
    check(local_scripts == ["data.js", "core.js", "app.js"], f"스크립트 로드 순서/목록: {local_scripts}")

    # 광고 영역: 비어 있고 보이는 플레이스홀더 없음
    for aid in ("ad-top", "ad-bottom"):
        check("".join(p.ad_text[aid]).strip() == "", f"#{aid} 에 텍스트가 들어 있음(보이는 플레이스홀더 금지)")
        check(p.ad_children[aid] == 0, f"#{aid} 에 자식 요소가 있음")
    ad_tags = [a for t, a in p.tags if a.get("id") in ("ad-top", "ad-bottom")]
    check(len(ad_tags) == 2 and all(a.get("aria-hidden") == "true" for a in ad_tags), "광고 영역 aria-hidden 처리")
    check("#ad-top" in css_text and "#ad-bottom" in css_text and "min-height" in css_text, "광고 영역 CSS 여백 규칙 없음")

    # ── 3. JSON-LD ──────────────────────────────────────────────────────────
    check(len(p.ld_json) == 2, f"JSON-LD 블록 수 {len(p.ld_json)} (WebApplication·FAQPage 2개 기대)")
    lds = []
    for i, raw in enumerate(p.ld_json):
        try:
            lds.append(json.loads(raw))
        except Exception as e:  # noqa
            errors.append(f"JSON-LD[{i}] 파싱 실패: {e}")
    types = [d.get("@type") for d in lds]
    check("WebApplication" in types, "WebApplication JSON-LD 없음")
    check("FAQPage" in types, "FAQPage JSON-LD 없음")
    wa = next((d for d in lds if d.get("@type") == "WebApplication"), {})
    for k in ["name", "url", "description", "applicationCategory", "operatingSystem", "inLanguage", "offers"]:
        check(bool(wa.get(k)), f"WebApplication.{k} 누락")
    check(wa.get("isAccessibleForFree") is True, "WebApplication.isAccessibleForFree")
    check(wa.get("offers", {}).get("price") == "0", "WebApplication.offers.price == 0")
    check(isinstance(wa.get("featureList"), list) and len(wa["featureList"]) >= 5, "WebApplication.featureList 5개 이상")
    check(wa.get("dateModified") == "2026-12-21", "WebApplication.dateModified 기준일")
    faq = next((d for d in lds if d.get("@type") == "FAQPage"), {})
    ents = faq.get("mainEntity", [])
    check(len(ents) >= 5, f"FAQPage 질문 수 {len(ents)}")
    visible_faq = [(q, a) for q, a in p.faq_items]
    check(len(visible_faq) == len(ents), f"FAQ 본문({len(visible_faq)}) vs JSON-LD({len(ents)}) 개수 불일치")
    for i, (ent, vis) in enumerate(zip(ents, visible_faq)):
        check(ent.get("@type") == "Question", f"FAQ[{i}] @type")
        check(ent.get("name") == vis[0], f"FAQ[{i}] 질문 불일치: {ent.get('name')!r} vs {vis[0]!r}")
        ans = ent.get("acceptedAnswer", {})
        check(ans.get("@type") == "Answer" and ans.get("text") == vis[1], f"FAQ[{i}] 답변 불일치")

    # ── 4. 데이터와 본문 일치 ───────────────────────────────────────────────
    b64 = data_text[data_text.index("{"): data_text.rindex(";")]
    data = json.loads(b64)
    check(data["meta"]["asOf"] == "2026-12-21", "data.meta.asOf")
    check(len(data["teams"]) == 10 and len(data["meta"]["teamOrder"]) == 10, "data 구단 10개")
    check(len(p.guide_ids) == 10, f"구단 안내 카드 수 {len(p.guide_ids)}")
    for tid in data["meta"]["teamOrder"]:
        t = data["teams"][tid]
        gid = "guide-" + tid
        check(gid in p.guide_text, f"구단 안내 카드 누락: {gid}")
        if gid not in p.guide_text:
            continue
        gtext = " ".join(p.guide_text[gid])
        check(t["name"] in gtext, f"{tid} 안내에 팀 이름 없음")
        check(t["result"] in gtext, f"{tid} 안내에 2026 성적 없음")
        for m in t["moves"]:
            check(m["title"] in gtext and m["detail"] in gtext, f"{tid} 스토브리그 항목이 본문에 없음: {m['title']}")
        check(t["preset"]["lineup"][0]["name"] in gtext, f"{tid} 안내에 프리셋 첫 타자 없음")
        check(t["preset"]["rotation"][0]["name"] in gtext, f"{tid} 안내에 프리셋 1선발 없음")
    # 핵심 이적 키워드가 정적 본문에 존재(SEO)
    for kw in ["구자욱", "홍창기", "김호령", "배정대", "김기연", "천현재", "호세 수아레즈", "트리스탄 벡", "김광현", "트로이 왓슨", "제시 숄튼스", "제이슨 알렉산더", "에드워드 줄리엔", "후쿠타니 코지", "브라이언 마타", "루이스 소프", "외국인 투수(영입 예정)"]:
        check(kw in html_text, f"본문에 2027 스토브리그 키워드 누락: {kw}")
    check("TODO" not in html_text and "lorem" not in html_text.lower(), "플레이스홀더 문구(TODO/lorem) 남음")

    # ── 5. CSS ──────────────────────────────────────────────────────────────
    check(css_text.count("{") == css_text.count("}"), "styles.css 중괄호 불균형")
    check(css_text.count("(") == css_text.count(")"), "styles.css 괄호 불균형")
    check("@media (min-width:" in css_text, "반응형 미디어쿼리 없음")
    check("overflow-x: hidden" in css_text, "가로 오버플로 방지 규칙 없음")
    check(":focus-visible" in css_text, "키보드 포커스 스타일 없음")
    check("prefers-reduced-motion" in css_text, "모션 최소화 규칙 없음")
    check("--team-primary" in css_text and "var(--team-primary)" in css_text, "팀 컬러 CSS 변수 미사용")
    check(".slot-row" in css_text or ".lineup-row" in css_text, "타순 행 스타일 없음")
    check(not re.search(r"@import\s+url\(\s*['\"]?https?:", css_text), "CSS 외부 @import 사용")
    check(not re.search(r"url\(\s*['\"]?https?:", css_text), "CSS 외부 url() 사용")
    check("app.js" in app_text or True, "app.js 존재")
    check("drawCard" in app_text and "getContext('2d')" in app_text, "Canvas 카드 렌더 코드 없음")
    check("KboCore" in app_text and "KBO_DATA" in app_text, "app.js 의존성 참조 없음")
    check("toBlob" in app_text and "download" in app_text, "PNG 다운로드 코드 없음")
    check("clipboard" in app_text and "shareUrl" in app_text, "링크 복사 코드 없음")
    check("1080" in app_text and "1350" in app_text, "카드 규격 1080×1350 상수 없음")
    check("2027 예상 라인업" in app_text, "카드 타이틀 문구 없음")
    check("watermark" in app_text, "워터마크 설정 없음")
    check("외국인 투수(영입 예정)" in data_text, "외국인 영입 예정 표기 없음")

    # ── 6. 정적 파일 ────────────────────────────────────────────────────────
    check_png(ROOT / "og-image.png", 1200, 630)
    svg = (ROOT / "assets/favicon.svg").read_text(encoding="utf-8")
    check(svg.lstrip().startswith("<svg") and "viewBox" in svg, "favicon.svg 형식 오류")
    check("User-agent: *" in robots and "Allow: /" in robots, "robots.txt 내용 오류")
    m = re.search(r"Sitemap:\s*(\S+)", robots)
    check(bool(m) and m.group(1).endswith("/sitemap.xml"), "robots.txt Sitemap 누락")
    try:
        tree = ET.fromstring(sitemap)
        ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        locs = [e.text for e in tree.findall(".//s:loc", ns)]
        lastmods = [e.text for e in tree.findall(".//s:lastmod", ns)]
        check(len(locs) == 1 and locs[0].rstrip("/") == "https://yukio34294-dot.github.io/kbo-2027", f"sitemap loc: {locs}")
        check(lastmods and lastmods[0] == "2026-12-21", f"sitemap lastmod: {lastmods}")
    except Exception as e:  # noqa
        errors.append(f"sitemap.xml 파싱 실패: {e}")
    check("canonical" in html_text and p.meta.get("prop:og:url") == "https://yukio34294-dot.github.io/kbo-2027/", "canonical/og:url 도메인")

    # ── 7. JS 구문 검사 (QuickJS Function 생성자: 실행하지 않고 파싱만) ──────
    try:
        import quickjs
        ctx = quickjs.Context()
        for name, src in (("data.js", data_text), ("core.js", core_text), ("app.js", app_text)):
            try:
                # Function 생성자로 파싱만 검증(실행하지 않음)
                ctx.eval("(function(src){ new Function(src); })(" + json.dumps(src) + ")")
                checks[0] += 1
            except Exception as e:  # noqa
                errors.append(f"{name} 구문 오류: {e}")
        ctx.eval("var window = this;")
        ctx.eval(data_text)
        ctx.eval(core_text)
        n_teams = ctx.eval("Object.keys(window.KBO_DATA.teams).length")
        check(n_teams == 10, f"QuickJS 로드 구단 수 {n_teams}")
    except ImportError:
        warn(False, "quickjs 없음 → JS 구문 검사 생략")

    # ── 8. README ───────────────────────────────────────────────────────────
    for kw in ["테스트", "run_tests.py", "validate_site.py", "ui_smoke_test.py", "example.com", "data.js", "research/"]:
        check(kw in readme, f"README 에 '{kw}' 안내 없음")

    # ── 결과 ────────────────────────────────────────────────────────────────
    print(f"정적 사이트 검증: {checks[0]}개 검사, 오류 {len(errors)}개, 경고 {len(warnings)}개")
    for w in warnings:
        print("  ⚠", w)
    if errors:
        for e in errors:
            print("  ✗", e)
        return 1
    print("정적 사이트·SEO·JSON-LD 검증 통과 ✓")
    return 0


if __name__ == "__main__":
    sys.exit(main())
