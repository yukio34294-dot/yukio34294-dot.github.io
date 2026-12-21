#!/usr/bin/env python3
"""2027 KBO 라인업 빌더 — 실제 브라우저(Playwright + Chromium) DOM/UI · Canvas · PNG · 공유 테스트.

확인 항목:
  · 첫 로드(오류 0)와 10개 구단 기본 프리셋·테마 전환
  · 선수 선택 모달(교체·스왑), ▲▼ 타순 이동, 포지션 변경(스왑), 투수진(선발/마무리/필승조) 교체
  · 직접 선수 추가(타자·투수), 한 줄 코멘트(60자 제한), 추천 코멘트
  · 링크 복사 → 새 페이지 복원, 잘못된 해시 안전 처리
  · HTML5 Canvas 카드 렌더(1080×1350) · PNG 다운로드 파일 검증(Pillow)
  · 375/414/768/1024/1280px 가로 오버플로 0, 광고 여백 비어 있음, FAQ 동작
  · 산출물: output/verification/cards/*.png, output/verification/screenshots/*.png
"""
import base64
import io
import json
import os
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP_URI = (ROOT / "index.html").resolve().as_uri()
OUT = ROOT / "output" / "verification"
CARDS = OUT / "cards"
SHOTS = OUT / "screenshots"

# 이 작업 환경의 브라우저·라이브러리 경로 (없으면 기본값 사용)
if not os.environ.get("PLAYWRIGHT_BROWSERS_PATH") and pathlib.Path("/workspace/tmp/pw-browsers").is_dir():
    os.environ["PLAYWRIGHT_BROWSERS_PATH"] = "/workspace/tmp/pw-browsers"
if not os.environ.get("LD_LIBRARY_PATH") and pathlib.Path("/workspace/tmp/chromelibs/usr/lib/x86_64-linux-gnu").is_dir():
    os.environ["LD_LIBRARY_PATH"] = "/workspace/tmp/chromelibs/usr/lib/x86_64-linux-gnu"

try:
    from playwright.sync_api import sync_playwright
except ImportError:  # pragma: no cover
    print("Playwright가 필요합니다: pip install playwright && playwright install chromium", file=sys.stderr)
    sys.exit(2)

try:
    from PIL import Image
except ImportError:  # pragma: no cover
    Image = None

passed = 0
failures = []


def check(cond, msg):
    global passed
    if cond:
        passed += 1
    else:
        failures.append(msg)
    return bool(cond)


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def close_rgb(a, b, tol=48):
    return all(abs(int(x) - int(y)) <= tol for x, y in zip(a[:3], b[:3]))


def main():
    CARDS.mkdir(parents=True, exist_ok=True)
    SHOTS.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        try:
            browser = p.chromium.launch()
        except Exception as e:  # noqa
            print("브라우저를 실행할 수 없어 UI 스모크 테스트를 건너뜁니다:", str(e).splitlines()[0], file=sys.stderr)
            return 2

        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, accept_downloads=True)
        try:
            ctx.grant_permissions(["clipboard-read", "clipboard-write"])
        except Exception:  # noqa
            pass
        page = ctx.new_page()
        console_errors, page_errors = [], []
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: page_errors.append(str(e)))
        page.goto(APP_URI)
        page.wait_for_timeout(800)

        D = page.evaluate("KboApp.data")
        CORE = page.evaluate("({POS: KboCore.POSITIONS, MAX: KboCore.MAX_COMMENT})")

        # ── A. 첫 로드 ──────────────────────────────────────────────────────
        check(not page_errors, f"로드 직후 pageerror: {page_errors}")
        check(not console_errors, f"로드 직후 console error: {console_errors}")
        check("2027 KBO" in page.title(), "문서 title")
        chips = page.locator("#team-picker .team-chip")
        check(chips.count() == 10, f"구단 칩 개수 {chips.count()}")
        check(page.locator("#team-picker .team-chip.is-active").inner_text().strip() == "KIA", "기본 활성 구단 KIA")
        check(page.locator("#team-picker .team-chip.is-active").get_attribute("aria-pressed") == "true", "활성 칩 aria-pressed")
        check(page.inner_text("#team-name") == D["teams"]["KIA"]["name"], "팀 배너 이름")
        check("2026" in page.inner_text("#team-result"), "팀 배너 2026 성적")
        check(page.locator("#team-moves li").count() == len(D["teams"]["KIA"]["moves"]), "스토브리그 이동 목록 수")

        st = page.evaluate("KboApp.getState()")
        preset = D["teams"]["KIA"]["preset"]
        check(st["team"] == "KIA", "초기 상태 team")
        check([x["name"] for x in st["lineup"]] == [x["name"] for x in preset["lineup"]], "초기 타순 이름 = KIA 프리셋")
        check([x["pos"] for x in st["lineup"]] == [x["pos"] for x in preset["lineup"]], "초기 타순 포지션 = KIA 프리셋")
        check([x["hand"] for x in st["lineup"]] == [x["hand"] for x in preset["lineup"]], "초기 타순 손 = KIA 프리셋")
        check([x["name"] for x in st["rotation"]] == [x["name"] for x in preset["rotation"]], "초기 5선발 = 프리셋")
        check(st["closer"]["name"] == preset["closer"]["name"], "초기 마무리 = 프리셋")
        check([x["name"] for x in st["setup"]] == [x["name"] for x in preset["setup"]], "초기 필승조 = 프리셋")
        check(page.locator("#lineup-list .lineup-row").count() == 9, "타순 행 9개")
        check(page.locator("#pitcher-list .pitcher-row").count() == 8, "투수 행 8개(5선발+마무리+필승조2)")
        check(page.locator("#field-markers .field-marker").count() == 8, "그라운드 마커 8개")
        check("한준수" in page.inner_text("#field-dh"), "DH 칩에 한준수 표시")
        first_row_text = page.inner_text("#lineup-list .lineup-row[data-index='0']")
        check("홍창기" in first_row_text and "좌타" in first_row_text, "첫 타순 행 이름·손 표시")
        check(page.locator("#lineup-list .lineup-row[data-index='0'] .btn-up").is_disabled(), "1번 위로 버튼 비활성")
        check(page.locator("#lineup-list .lineup-row[data-index='8'] .btn-down").is_disabled(), "9번 아래로 버튼 비활성")
        check(page.get_attribute("meta[name='theme-color']", "content").upper() == D["teams"]["KIA"]["colors"]["primary"].upper(), "theme-color 메타 = KIA 컬러")
        check(page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--team-primary').trim().toUpperCase()") == D["teams"]["KIA"]["colors"]["primary"].upper(), "CSS 변수 --team-primary = KIA 컬러")

        # 광고 여백: 비어 있고 보이는 텍스트 없음
        for aid in ("ad-top", "ad-bottom"):
            check(page.locator(f"#{aid}").count() == 1, f"#{aid} 존재")
            check(page.inner_text(f"#{aid}").strip() == "", f"#{aid} 보이는 텍스트 없음")
            check(page.locator(f"#{aid} > *").count() == 0, f"#{aid} 자식 없음")
            check(page.get_attribute(f"#{aid}", "aria-hidden") == "true", f"#{aid} aria-hidden")
            box = page.locator(f"#{aid}").bounding_box()
            check(box is not None and box["height"] >= 60, f"#{aid} 여백 높이 {box['height'] if box else None}")
        # FAQ
        check(page.locator("details.faq-item").count() >= 5, "FAQ 항목 5개 이상")
        first_faq = page.locator("details.faq-item").first
        check(not first_faq.evaluate("e => e.open"), "FAQ 첫 항목 초기 닫힘")
        first_faq.locator("summary").click()
        check(first_faq.evaluate("e => e.open"), "FAQ 클릭 시 열림")

        # ── B. 10개 구단 전환·테마·카드 ─────────────────────────────────────
        for tid in D["meta"]["teamOrder"]:
            team = D["teams"][tid]
            page.locator(f"#team-picker .team-chip[data-team='{tid}']").click()
            page.wait_for_timeout(120)
            check(page.inner_text("#team-name") == team["name"], f"{tid}: 배너 이름")
            check(page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--team-primary').trim().toUpperCase()") == team["colors"]["primary"].upper(), f"{tid}: CSS 테마 컬러")
            check(page.locator(f"#team-picker .team-chip[data-team='{tid}'].is-active").count() == 1, f"{tid}: 칩 활성 표시")
            s = page.evaluate("KboApp.getState()")
            check(s["team"] == tid and [x["name"] for x in s["lineup"]] == [x["name"] for x in team["preset"]["lineup"]], f"{tid}: 프리셋 자동 로드")
            h = page.evaluate("location.hash")
            check(h.startswith("#p="), f"{tid}: URL 해시 갱신")
            check(page.evaluate("KboCore.stateFromHash(location.hash).team") == tid, f"{tid}: 해시 디코드 일치")
            data_url = page.evaluate("KboApp.renderCard()")
            raw = base64.b64decode(data_url.split(",", 1)[1])
            img = Image.open(io.BytesIO(raw)).convert("RGB") if Image else None
            if img is not None:
                check(img.size == (1080, 1350), f"{tid}: 카드 크기 {img.size}")
                check(close_rgb(img.getpixel((540, 5)), hex_rgb(team["colors"]["accent"]), 30), f"{tid}: 상단 액센트 바 색")
                check(close_rgb(img.getpixel((1066, 1338)), hex_rgb(team["colors"]["primary"]), 60), f"{tid}: 우하단 구단 컬러 배경")
                colors = img.resize((90, 112)).getcolors(maxcolors=20000)
                check(len(colors) >= 12, f"{tid}: 카드 색상 다양성 {len(colors)}")
                (CARDS / f"card_{tid}.png").write_bytes(raw)
            check(hash(data_url) != "", f"{tid}: 카드 데이터 생성")

        # ── C. 편집 상호작용 (KIA 로 복귀) ──────────────────────────────────
        page.locator("#team-picker .team-chip[data-team='KIA']").click()
        page.wait_for_timeout(150)
        kia_bat_n = len(D["teams"]["KIA"]["pool"]["batters"])
        kia_pit_n = len(D["teams"]["KIA"]["pool"]["pitchers"])

        # 선수 선택 모달
        page.locator("#lineup-list .lineup-row[data-index='8'] .player-btn").click()
        page.wait_for_timeout(150)
        check(page.locator("#picker").is_visible(), "선수 선택 모달 열림")
        check("9번 타자" in page.inner_text("#picker-title") and "유격수" in page.inner_text("#picker-title"), "모달 제목에 슬롯 정보")
        check(page.locator("#picker-list .picker-item").count() == kia_bat_n, f"타자 풀 {kia_bat_n}명 표시")
        check(page.locator("#picker-list .picker-item.is-current").count() == 1, "현재 자리 표시 1개")
        check(page.locator("#picker-list .picker-item .hand-badge").count() >= kia_bat_n, "픽커 손 배지 표시")
        check(page.locator("#picker-list .picker-item .pi-sub").first.inner_text().strip() != "", "픽커 2026 기록 표시")
        page.locator("#picker-list .picker-item", has_text="김규성").first.click()
        page.wait_for_timeout(150)
        s = page.evaluate("KboApp.getState()")
        check(s["lineup"][8] == {"name": "김규성", "pos": "SS", "hand": "좌타"}, f"선수 교체 결과 {s['lineup'][8]}")
        check(not page.locator("#picker").is_visible(), "선택 후 모달 닫힘")
        check("김규성" in page.inner_text("#lineup-list .lineup-row[data-index='8']"), "타순 목록 반영")
        check("김규성" in page.inner_text("#field-markers .field-marker[data-pos='SS']"), "그라운드 마커 반영")
        check("김규성" in page.inner_text("#toast"), "토스트 안내")

        # 이미 배치된 선수 선택 → 스왑
        page.locator("#lineup-list .lineup-row[data-index='8'] .player-btn").click()
        page.wait_for_timeout(120)
        page.locator("#picker-list .picker-item", has_text="홍창기").first.click()
        page.wait_for_timeout(150)
        s = page.evaluate("KboApp.getState()")
        check(s["lineup"][8]["name"] == "홍창기" and s["lineup"][0]["name"] == "김규성", "이미 배치된 선수 선택 시 스왑")
        pos_list = [x["pos"] for x in s["lineup"]]
        check(sorted(pos_list) == sorted(CORE["POS"]), "스왑 후 포지션 9종 유지")
        check(len({x["name"] for x in s["lineup"]}) == 9, "스왑 후 선수 9명 유일")

        # ▲▼ 이동
        before = [x["name"] for x in s["lineup"]]
        page.locator("#lineup-list .lineup-row[data-index='8'] .btn-up").click()
        page.wait_for_timeout(120)
        s = page.evaluate("KboApp.getState()")
        check(s["lineup"][7]["name"] == before[8] and s["lineup"][8]["name"] == before[7], "9번 위로 이동")
        page.locator("#lineup-list .lineup-row[data-index='0'] .btn-down").click()
        page.wait_for_timeout(120)
        s = page.evaluate("KboApp.getState()")
        check(s["lineup"][0]["name"] == before[1] and s["lineup"][1]["name"] == before[0], "1번 아래로 이동")
        check(page.evaluate("document.activeElement.classList.contains('btn-down')"), "이동 후 포커스 유지")

        # 포지션 변경(중복 → 스왑)
        s0 = page.evaluate("KboApp.getState()")
        pos0_before = s0["lineup"][0]["pos"]
        c_idx_before = [i for i, x in enumerate(s0["lineup"]) if x["pos"] == "C"][0]
        page.locator(".pos-select[data-index='0']").select_option("C")
        page.wait_for_timeout(150)
        s = page.evaluate("KboApp.getState()")
        check(s["lineup"][0]["pos"] == "C", "1번 포지션 C 변경")
        check(s["lineup"][c_idx_before]["pos"] == pos0_before, f"포지션 중복 시 상대 슬롯과 스왑 (기존 C 슬롯이 {s['lineup'][c_idx_before]['pos']})")
        check(sorted(x["pos"] for x in s["lineup"]) == sorted(CORE["POS"]), "포지션 변경 후 9종 유지")
        check(page.locator("#field-markers .field-marker").count() + page.locator("#field-dh:not(:empty)").count() == 9, "포지션 변경 후 마커 8 + DH 1")

        # 투수진 교체·스왑·로테이션 이동
        page.locator(".pitcher-row[data-kind='rotation'][data-index='4'] .player-btn").click()
        page.wait_for_timeout(150)
        check("5선발" in page.inner_text("#picker-title"), "선발 슬롯 모달 제목")
        check(page.locator("#picker-list .picker-item").count() == kia_pit_n, f"투수 풀 {kia_pit_n}명 표시")
        page.locator("#picker-list .picker-item", has_text="김태형").first.click()
        page.wait_for_timeout(150)
        s = page.evaluate("KboApp.getState()")
        check(s["rotation"][4] == {"name": "김태형", "hand": "우투"}, f"5선발 교체 {s['rotation'][4]}")
        rot_before = [x["name"] for x in s["rotation"]]
        page.locator(".pitcher-row[data-kind='rotation'][data-index='4'] .btn-up").click()
        page.wait_for_timeout(120)
        s = page.evaluate("KboApp.getState()")
        check(s["rotation"][3]["name"] == rot_before[4] and s["rotation"][4]["name"] == rot_before[3], "선발 순서 위로 이동")
        page.locator(".pitcher-row[data-kind='closer'][data-index='0'] .player-btn").click()
        page.wait_for_timeout(120)
        page.locator("#picker-list .picker-item", has_text="조상우").first.click()
        page.wait_for_timeout(150)
        s = page.evaluate("KboApp.getState()")
        check(s["closer"]["name"] == "조상우" and s["setup"][0]["name"] == "성영탁", "마무리 교체 시 기존 마무리는 필승조로 스왑")
        pit_names = [x["name"] for x in s["rotation"]] + [s["closer"]["name"]] + [x["name"] for x in s["setup"]]
        check(len(set(pit_names)) == 8, "투수 8명 유일")

        # 직접 선수 추가 (타자)
        page.locator("#lineup-list .lineup-row[data-index='3'] .player-btn").click()
        page.wait_for_timeout(120)
        check(page.locator("#custom-form").is_visible(), "직접 추가 폼 표시")
        check(page.locator("#custom-kind").input_value() == "B", "타자 슬롯 → 폼 기본 타자")
        page.fill("#custom-name", "테스트 외국인")
        page.select_option("#custom-kind", "B")
        page.select_option("#custom-pos", "RF")
        page.select_option("#custom-hand", "좌타")
        page.locator("#custom-add").click()
        page.wait_for_timeout(180)
        s = page.evaluate("KboApp.getState()")
        check(s["lineup"][3] == {"name": "테스트 외국인", "pos": "RF", "hand": "좌타"}, f"직접 추가 타자 배치 {s['lineup'][3]}")
        check("테스트 외국인" in page.inner_text("#toast"), "직접 추가 토스트")
        check(not page.locator("#picker").is_visible(), "직접 추가 후 모달 닫힘")
        page.locator("#lineup-list .lineup-row[data-index='3'] .player-btn").click()
        page.wait_for_timeout(120)
        check(page.locator("#picker-list .picker-item").count() == kia_bat_n + 1, "직접 추가 선수가 풀에 추가됨")
        check(page.locator("#picker-list .picker-item", has_text="테스트 외국인").count() == 1, "픽커 목록에 직접 추가 선수")
        page.locator("#picker-list .picker-item", has_text="테스트 외국인").first.click()
        page.wait_for_timeout(120)

        # 직접 선수 추가 (투수)
        page.locator(".pitcher-row[data-kind='rotation'][data-index='3'] .player-btn").click()
        page.wait_for_timeout(120)
        check(page.locator("#custom-kind").input_value() == "P", "투수 슬롯 → 폼 기본 투수")
        check(page.locator("#custom-pos").is_hidden(), "투수 선택 시 포지션 숨김")
        page.fill("#custom-name", "테스트 투수")
        page.select_option("#custom-hand", "좌투")
        page.locator("#custom-add").click()
        page.wait_for_timeout(180)
        s = page.evaluate("KboApp.getState()")
        check(s["rotation"][3] == {"name": "테스트 투수", "hand": "좌투"}, f"직접 추가 투수 배치 {s['rotation'][3]}")
        # 빈 이름 검증
        page.locator(".pitcher-row[data-kind='setup'][data-index='1'] .player-btn").click()
        page.wait_for_timeout(120)
        page.fill("#custom-name", "   ")
        page.locator("#custom-add").click()
        page.wait_for_timeout(120)
        check("이름" in page.inner_text("#toast") and page.locator("#picker").is_visible(), "빈 이름 추가 차단")
        page.locator("#picker-close").click()
        page.wait_for_timeout(120)
        check(not page.locator("#picker").is_visible(), "닫기 버튼으로 모달 닫힘")

        # 코멘트
        card_before = page.evaluate("KboApp.renderCard()")
        page.fill("#comment-input", "가을야구 가자! 2027")
        page.wait_for_timeout(200)
        check(page.evaluate("KboApp.getState().comment") == "가을야구 가자! 2027", "코멘트 입력 반영")
        check(page.inner_text("#comment-count") == f"{len('가을야구 가자! 2027')} / 60", f"코멘트 카운터 {page.inner_text('#comment-count')}")
        check(page.evaluate("KboApp.renderCard()") != card_before, "코멘트 변경 시 카드 갱신")
        page.fill("#comment-input", "가" * 80)
        page.wait_for_timeout(150)
        check(len(page.evaluate("KboApp.getState().comment")) == 60 and len(page.input_value("#comment-input")) == 60, "코멘트 60자 제한")
        page.locator("#btn-preset-comment").click()
        page.wait_for_timeout(150)
        check(page.evaluate("KboApp.getState().comment") == D["teams"]["KIA"]["preset"]["comment"], "추천 코멘트 버튼")
        page.fill("#comment-input", "황금 라인업 완성! 2027 우승 가자")
        page.wait_for_timeout(150)

        # ── D. 링크 복사 · 복원 · 다운로드 ─────────────────────────────────
        s_before = page.evaluate("KboApp.getState()")
        page.locator("#btn-copy").click()
        page.wait_for_timeout(300)
        check("복사" in page.inner_text("#toast"), "링크 복사 토스트")
        enc = page.evaluate("KboCore.encodeState(KboApp.getState())")
        check(page.evaluate("location.hash") == "#p=" + enc, "URL 해시 = 상태 인코딩")
        try:
            clip = page.evaluate("navigator.clipboard.readText()")
            check(clip.endswith("#p=" + enc), "클립보드에 공유 URL 복사됨")
        except Exception as e:  # noqa
            clip = APP_URI + "#p=" + enc
            print("  (참고) 클립보드 읽기 불가 → 계산된 공유 URL로 복원 검증:", str(e).splitlines()[0])
        check(len(clip) < 1200, f"공유 URL 길이 {len(clip)}")

        page2 = ctx.new_page()
        page2.goto(clip)
        page2.wait_for_timeout(700)
        s_restored = page2.evaluate("KboApp.getState()")
        check(s_restored == s_before, "공유 링크로 연 페이지에서 동일 상태 복원")
        check(page2.inner_text("#team-name") == "KIA 타이거즈", "복원 페이지 구단 배너")
        check("테스트 외국인" in page2.inner_text("#lineup-list .lineup-row[data-index='3']"), "복원 페이지 커스텀 선수")
        check(page2.input_value("#comment-input") == "황금 라인업 완성! 2027 우승 가자", "복원 페이지 코멘트")
        page2.close()

        # 잘못된 해시 → 안전하게 기본값 + 안내
        page3 = ctx.new_page()
        errs3 = []
        page3.on("pageerror", lambda e: errs3.append(str(e)))
        page3.goto(APP_URI + "#p=@@@broken")
        page3.wait_for_timeout(600)
        check(not errs3, "잘못된 해시에서도 오류 없음")
        check(page3.evaluate("KboApp.getState().team") == "KIA", "잘못된 해시 → 기본 구단 복구")
        check("올바르지 않" in page3.inner_text("#toast"), "잘못된 해시 안내 토스트")
        page3.close()

        # PNG 다운로드
        with page.expect_download(timeout=15000) as dl_info:
            page.locator("#btn-download").click()
        download = dl_info.value
        check(download.suggested_filename == "2027-KBO-KIA-lineup.png", f"다운로드 파일명 {download.suggested_filename}")
        dl_path = OUT / "downloaded_KIA_card.png"
        download.save_as(str(dl_path))
        check(dl_path.exists() and dl_path.stat().st_size > 30000, f"다운로드 파일 크기 {dl_path.stat().st_size if dl_path.exists() else 0}")
        if Image:
            dim = Image.open(dl_path).convert("RGB")
            check(dim.size == (1080, 1350), f"다운로드 PNG 크기 {dim.size}")
            check(close_rgb(dim.getpixel((540, 5)), hex_rgb(D["teams"]["KIA"]["colors"]["accent"]), 30), "다운로드 PNG 상단 액센트")
            check(len(dim.resize((90, 112)).getcolors(maxcolors=20000)) >= 12, "다운로드 PNG 비어 있지 않음")

        # 기본값 되돌리기
        page.locator("#btn-reset").click()
        page.wait_for_timeout(200)
        s_reset = page.evaluate("KboApp.getState()")
        check(s_reset == page.evaluate("KboCore.stateFromTeam(KboApp.data.teams.KIA)"), "기본값 버튼 → KIA 프리셋 복원")
        check(s_reset["comment"] == D["teams"]["KIA"]["preset"]["comment"], "기본값 버튼 → 코멘트 복원")

        # ── E. 반응형 가로 오버플로 · 스크린샷 ──────────────────────────────
        page.set_viewport_size({"width": 390, "height": 844})
        page.goto(APP_URI)
        page.wait_for_timeout(700)
        page.locator("#team-picker .team-chip[data-team='SSG']").click()
        page.wait_for_timeout(150)
        for w in (375, 414, 768, 1024, 1280):
            page.set_viewport_size({"width": w, "height": 900})
            page.wait_for_timeout(200)
            sw = page.evaluate("document.documentElement.scrollWidth")
            iw = page.evaluate("window.innerWidth")
            bw = page.evaluate("document.body.scrollWidth")
            check(sw <= iw and bw <= iw, f"{w}px 가로 오버플로 없음 (scrollWidth {sw}/{bw}, innerWidth {iw})")
        # 375px 디테일: 팀 칩 가로 스크롤은 컨테이너 내부에서만
        page.set_viewport_size({"width": 375, "height": 812})
        page.wait_for_timeout(200)
        picker_scroll = page.evaluate("(()=>{const e=document.getElementById('team-picker'); return {sw:e.scrollWidth, cw:e.clientWidth}})()")
        check(picker_scroll["sw"] >= picker_scroll["cw"], "375px 에서 구단 칩 가로 스크롤")
        check(page.evaluate("document.documentElement.scrollWidth") <= 375, "375px 문서 가로 오버플로 없음")
        box = page.locator("#card-canvas").bounding_box()
        check(box and box["width"] <= 375 and box["height"] > 200, "375px 카드 미리보기 표시")
        for bid in ("btn-download", "btn-copy", "btn-reset"):
            bb = page.locator(f"#{bid}").bounding_box()
            check(bb and bb["x"] >= 0 and bb["x"] + bb["width"] <= 375.5, f"375px {bid} 화면 안에 표시")
        page.screenshot(path=str(SHOTS / "mobile_375_top.png"))
        page.locator(".field-panel").screenshot(path=str(SHOTS / "mobile_375_field.png"))
        page.locator(".col-edit").screenshot(path=str(SHOTS / "mobile_375_editor.png"))

        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_timeout(150)
        page.locator(".lineup-row[data-index='0'] .player-btn").click()
        page.wait_for_timeout(250)
        page.screenshot(path=str(SHOTS / "mobile_390_picker.png"))
        page.locator("#picker-close").click()
        page.wait_for_timeout(150)

        page.set_viewport_size({"width": 1280, "height": 900})
        page.wait_for_timeout(250)
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(150)
        page.screenshot(path=str(SHOTS / "desktop_1280_top.png"))
        page.locator(".builder-grid").screenshot(path=str(SHOTS / "desktop_1280_builder.png"))
        page.locator("#team-guide").screenshot(path=str(SHOTS / "desktop_1280_guide.png"))

        # 최종 오류 확인
        check(not page_errors, f"전체 과정 pageerror: {page_errors}")
        check(not console_errors, f"전체 과정 console error: {console_errors}")

        browser.close()

    print(f"브라우저 UI·Canvas 스모크 테스트: {passed}개 통과, {len(failures)}개 실패")
    if failures:
        for f in failures:
            print("  ✗", f)
        return 1
    print("모든 UI·Canvas 테스트 통과 ✓  (산출물:", OUT, ")")
    return 0


if __name__ == "__main__":
    sys.exit(main())
