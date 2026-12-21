#!/usr/bin/env python3
"""전세대출 2027 계산기 단위 테스트 실행기.

이 환경에는 Node.js가 없어, QuickJS(Python 바인딩)로 브라우저에서 쓰는 calc.js를
그대로 읽어 실행합니다. calc.js와 tests/calc.test.js를 수정 없이 검증합니다.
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
CALC = ROOT / "calc.js"
TEST = ROOT / "tests" / "calc.test.js"


def main() -> int:
    ctx = quickjs.Context()
    ctx.eval(CALC.read_text(encoding="utf-8"))
    ctx.eval(TEST.read_text(encoding="utf-8"))
    raw = ctx.eval("runTests()")
    summary = json.loads(raw)
    passed = summary["passed"]
    failed = summary["failed"]
    print(f"전세대출 2027 계산기 단위 테스트: {passed}개 통과, {failed}개 실패")
    if failed:
        for item in summary["failures"]:
            print("  ✗", item)
        return 1
    print("모든 테스트 통과 ✓")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
