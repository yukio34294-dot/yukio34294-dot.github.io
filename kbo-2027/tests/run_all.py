#!/usr/bin/env python3
"""전체 테스트 실행기: 단위(QuickJS) → 정적 검증 → 브라우저 UI/Canvas."""
import pathlib
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
STEPS = [
    ("단위 테스트 (데이터 무결성·URL 코덱·편집 로직)", [sys.executable, str(HERE / "run_tests.py")]),
    ("정적 사이트·SEO·JSON-LD 검증", [sys.executable, str(HERE / "validate_site.py")]),
    ("브라우저 UI·Canvas·PNG 다운로드 테스트", [sys.executable, str(HERE / "ui_smoke_test.py")]),
]


def main() -> int:
    results = []
    for name, cmd in STEPS:
        print("=" * 72)
        print("▶", name)
        try:
            rc = subprocess.call(cmd, timeout=280)
        except subprocess.TimeoutExpired:
            rc = 124
        results.append((name, rc))
    print("=" * 72)
    bad = 0
    for name, rc in results:
        label = "통과" if rc == 0 else ("건너뜀(브라우저 없음)" if rc == 2 else f"실패(코드 {rc})")
        if rc != 0 and rc != 2:
            bad += 1
        print(f"  {label:<18} {name}")
    if bad:
        return 1
    print("전체 테스트 완료 ✓")
    return 0


if __name__ == "__main__":
    sys.exit(main())
