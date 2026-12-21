# 2027 KBO 우리 팀 예상 라인업 & 선발 로테이션 카드 빌더

기준일 **2026-12-21** (2026~2027 KBO 스토브리그 공식 발표·KBO 공시 보도 반영)

KBO 야구팬이 응원 팀을 고르고 2027시즌 **예상 라인업(1~9번·포지션)** 과 **1~5선발·마무리·필승조**를 편집해, 인스타그램·X·디시·펨코·오픈채팅에 바로 올릴 수 있는 **1080×1350 세로 카드 이미지(PNG)** 로 저장하고 **URL 링크**로 공유하는 백엔드 없는 정적 웹앱입니다.

## 주요 기능

| 기능 | 내용 |
| --- | --- |
| 10개 구단 선택 · 팀 컬러 테마 | KIA·삼성·LG·두산·KT·SSG·롯데·한화·NC·키움. 구단을 누르면 대표 컬러 테마와 2026-12-21 기준 기본 예상 라인업·로테이션이 자동 로드됩니다. |
| 타순 편집 (1~9번) | 로스터 풀에서 클릭/선택 교체(이미 배치된 선수는 서로 스왑), ▲▼ 위/아래 이동, C/1B/2B/3B/SS/LF/CF/RF/DH 포지션 변경(중복 선택 시 두 자리 스왑), 좌타/우타/양타 배지 표시. |
| 투수진 편집 | 1~5선발(▲▼ 순서 변경) + 마무리 + 필승조 2명. 좌투/우투/우언(잠수함) 배지 표시. |
| 직접 선수 추가 | 모달 하단의 ‘직접 선수 추가’ 폼에서 이름·구분(타자/투수)·포지션·손(좌/우/양)을 지정해 로스터 풀에 넣고 선택한 자리에 바로 배치. FA·트레이드·외국인 영입 가정에 사용. |
| 외국인 미확정 자리 솔직 표기 | KT(외인 투수 1), 한화(외인 타자 1), 두산(외인 투수·타자 각 1), NC(외인 투수 1)는 `외국인 투수(영입 예정)`처럼 미정(`미정`)으로 표시하며, 클릭해 실제 선수로 바꿀 수 있습니다. |
| 그라운드 시각화 | 야구장 다이아몬드 위 8개 수비 위치 마커 + DH 칩이 타순/포지션 변경에 실시간 반영. 마커를 눌러도 선수 교체 가능. |
| 2027 한 줄 코멘트 | 최대 60자. 구단별 추천 코멘트 버튼 제공. |
| 카드 이미지 (Canvas → PNG) | 1080×1350 세로 카드. 구단 컬러 그라데이션 배경, “2027 예상 라인업” 타이틀, 그라운드 포지션 배치, 1~9번 타순, 1~5선발·마무리·필승조, 한 줄 코멘트, 하단 사이트 워터마크. |
| URL 공유 (백엔드 없음) | 라인업·로테이션·코멘트를 JSON → UTF-8 → Base64URL 로 `#p=…` 해시에 넣습니다. ‘링크 복사’ 후 열면 동일 라인업이 복원됩니다(서버 저장 없음, 기본 라인업 기준 약 700자). |
| SEO · 광고 여백 | 메타/OG/Twitter, `WebApplication`·`FAQPage` JSON-LD, 구단별 스토브리그 정리(본문), FAQ, `og-image.png`, `assets/favicon.svg`, `robots.txt`, `sitemap.xml`. `#ad-top`/`#ad-bottom` 은 보이는 플레이스홀더 없이 빈 여백만 둡니다. |

## 파일 구성

| 파일 | 설명 |
| --- | --- |
| `index.html` | 정적 본문. `research/index.template.html` + `data.js` 로 `research/render_static.py` 가 생성(구단 안내·FAQ·FAQ JSON-LD 자동 일치). |
| `styles.css` | 모바일 우선 반응형(375px~1280px 가로 오버플로 0). 구단 테마는 CSS 변수로 적용. |
| `data.js` | 10개 구단 2027 예상 로스터 데이터(프리셋·로스터 풀·스토브리그 이동·구단 컬러). `research/build_data.py` 자동 생성. |
| `core.js` | 순수 로직(UTF-8·Base64URL 코덱, 상태 검증, 타순/투수 배치·이동·스왑). 브라우저와 QuickJS 테스트 공용. |
| `app.js` | UI 렌더링, 선수 선택 모달, 직접 추가 폼, Canvas 카드 렌더러, PNG 다운로드, 링크 복사, URL 해시 동기화. |
| `og-image.png` | Open Graph 대표 이미지(1200×630). `assets/make_og.py` 로 재생성. |
| `assets/favicon.svg` | 파비콘. |
| `robots.txt`, `sitemap.xml` | 검색 엔진용(배포 시 `example.com` 교체). |
| `research/` | 수집·가공 스크립트와 원자료(`raw_kbo_dashboard.json`), 출처 정리(`sources.md`), HTML 생성 템플릿. |
| `tests/` | 단위 테스트(`run_tests.py`, `unit.test.js`), 정적 검증(`validate_site.py`), 브라우저 UI·Canvas 테스트(`ui_smoke_test.py`), 전체 실행(`run_all.py`). |
| `output/` | 테스트·검증 과정에서 실제로 렌더링한 카드 PNG(10개 구단)와 모바일/데스크톱 스크린샷. |

## 데이터 기준과 출처 (2026-12-21)

- **2026 시즌 선수 기록·포지션·투타**: `kbo-dashboard.co.kr` 구단/선수 페이지를 2026-12-21 수집(`research/scrape_kbo_dashboard.py` → `research/raw_kbo_dashboard.json`). 2026 정규시즌 출전 선수(타석 50·투구 20이닝·등판 20경기 이상) 기준.
- **2026~2027 스토브리그**: `kbonote.com` 스토브리그 데이터 허브(2026-12-21 12:00 기준), `kbo-dashboard.co.kr/stove-league/teams`, 각 구단 공식 발표·KBO 공시 보도(연합뉴스·스포츠조선·OSEN·스포티비뉴스·마이데일리 등). 상세 이동 목록은 `research/sources.md` 와 `index.html` 의 구단별 정리 참고.
- **반영한 주요 이동**: 구자욱(삼성→SSG, 8년 308억), 홍창기(LG→KIA, 4년 100억), 김호령(KIA→키움, 4년 55억), 배정대(KT→두산, 사인 앤드 트레이드, 12.21), 김기연·천현재(두산→KT), 정철원↔임지열(롯데↔키움 트레이드, 11.20), 보상선수 박시후(SSG→삼성)·박민(KIA→LG), 외국인·아시아쿼터 재계약/영입/결별(네일·올러·카스트로·시라카와, 후라도·디아즈·마타·오러클린, 오스틴·톨허스트·벡·케네디, 수아레즈·타카다, 힐리어드·대니엘·소프, 아빌라·리차드슨·하인즈·이와시타, 레이예스·로드리게스·비슬리·이이무라, 왓슨·숄튼스·왕옌청, 알렉산더·줄리엔·토다, 알칸타라·데이비슨·히우라·후쿠타니), 김광현 복귀, 김명신·박성웅·김민식 영입, 정해영·한재승·윤도현의 상무 입대(12.7, KIA 이탈) 등.
- **미확정 사항**: 12.21 기준 미계약 FA 8명(박동원·박치국·최재훈·김민혁·오윤석·김민수·한승혁·권희동)은 풀에 두되 `FA 협상 중` 메모를 붙였고, 외국인 잔여 자리는 `(영입 예정)` 플레이스홀더로 표시했습니다. 두산 외국인 투수·타자는 스펜서 비벤스·타일러 록클리어가 유력하나 공식 발표 전이라 이름 대신 플레이스홀더를 유지했습니다.

## 로컬에서 열기·배포하기

정적 파일만으로 동작합니다. `index.html` 을 브라우저로 열거나 정적 호스팅(GitHub Pages, Cloudflare Pages, S3 등)에 폴더째 올리면 됩니다.

배포 전에 교체할 항목:

1. **도메인**: `index.html` 의 `canonical`·`og:url`·`og:image`·`twitter:image`·WebApplication JSON-LD `url`, `robots.txt` 의 `Sitemap`, `sitemap.xml` 의 `loc`, `app.js` 의 `SITE.domain`/`SITE.watermark` 에 있는 `example.com` 을 실제 도메인으로 바꿉니다(도메인 변경 후 `python3 research/render_static.py` 로 `index.html` 재생성).
2. **애드센스**: `index.html` 의 빈 `#ad-top`·`#ad-bottom` 컨테이너 안에 광고 코드를 넣습니다(현재는 보이는 플레이스홀더 없이 여백만 유지).
3. **로스터 갱신**: 스토브리그가 더 진행되면 `research/build_data.py` 의 `CUSTOM`/`TEAMS` 설정을 고치고 `python3 research/build_data.py && python3 research/render_static.py` 로 데이터와 본문을 함께 갱신합니다.

## 테스트 실행

```bash
cd web_kbo_lineup_2027
python3 tests/run_tests.py        # 단위 테스트(데이터 무결성·URL 코덱·편집 로직) — QuickJS
python3 tests/validate_site.py    # HTML/CSS/JSON-LD/SEO/데이터 일치 정적 검증
python3 tests/ui_smoke_test.py    # 실제 브라우저(Chromium) DOM/UI + Canvas PNG 렌더 + 다운로드/공유 테스트
python3 tests/run_all.py          # 위 3개를 차례로 실행하고 요약
```

- `ui_smoke_test.py` 는 Playwright + Chromium 이 필요합니다. 이 작업 환경에서는 `PLAYWRIGHT_BROWSERS_PATH=/workspace/tmp/pw-browsers` 와 `LD_LIBRARY_PATH=/workspace/tmp/chromelibs/usr/lib/x86_64-linux-gnu` 를 스크립트가 자동으로 잡습니다. 브라우저가 없으면 그 사실을 출력하고 건너뜁니다(정적 대체 검증은 `run_tests.py`·`validate_site.py` 가 담당).
- 브라우저 테스트는 `output/verification/` 에 10개 구단 카드 PNG 와 모바일(375px)·데스크톱(1280px) 스크린샷을 저장합니다.

## 검증 범위와 한계

- 이 환경에는 Node.js 가 없어 `core.js`·`data.js` 는 QuickJS(Python 바인딩)에서 그대로 실행해 검증했습니다. `app.js` 는 구문 검사 + 실제 Chromium 실행으로 검증합니다.
- 카드 이미지·링크 공유·다운로드는 실제 Chromium(Playwright)에서 렌더링해 확인했습니다(해당 환경은 headless Chromium + Noto Sans CJK KR 폰트).
- 화면 글꼴은 `Pretendard → Noto Sans KR → Apple SD Gothic Neo → Malgun Gothic` 순으로 기기에 설치된 한글 글꼴을 사용합니다.
- 데이터는 팬 재미용 예상 정보이며 공식 로스터·계약과 100% 일치하지 않을 수 있습니다.
