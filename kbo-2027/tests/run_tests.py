#!/usr/bin/env python3
"""2027 KBO 라인업 빌더 — 단위 테스트 실행기 (QuickJS).

Node.js 없이도 브라우저에서 쓰는 data.js · core.js 를 그대로 읽어 tests/unit.test.js 를 실행한다.
검증 범위: 10개 구단 로스터 데이터 무결성, 2026-12-21 스토브리그 반영, URL 해시 인코딩/디코딩 라운드트립,
편집 로직(타순 이동·선수 교체·포지션 스왑·투수 배정·코멘트 제한).
"""
import json
import pathlib
import sys

try:
    import quickjs
except ImportError:  # pragma: no cover
    print("quickjs가 필요합니다: pip install quickjs", file=sys.stderr)
    raise SystemExit(2)

ROOT = pathlib.Path(__file__).resolve().parent.parent


def main() -> int:
    ctx = quickjs.Context()
    ctx.eval("var window = this;")
    ctx.eval((ROOT / "data.js").read_text(encoding="utf-8"))
    ctx.eval((ROOT / "core.js").read_text(encoding="utf-8"))
    ctx.eval((ROOT / "tests" / "unit.test.js").read_text(encoding="utf-8"))
    summary = json.loads(ctx.eval("runTests()"))
    passed, failed = summary["passed"], summary["failed"]
    print(f"단위 테스트(data·codec·로직): {passed}개 통과, {failed}개 실패")
    if failed:
        for item in summary["failures"]:
            print("  ✗", item)
        return 1
    print("모든 단위 테스트 통과 ✓")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
