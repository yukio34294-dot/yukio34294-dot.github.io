#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""単体テストと静的検証をまとめて実行する。E2E は tests/e2e_check.py を別途実行。"""
import subprocess
import sys
import pathlib

HERE = pathlib.Path(__file__).resolve().parent


def main():
    rc = 0
    for name in ["test_calc.py", "validate_site.py"]:
        print("=" * 70)
        print("RUN", name)
        print("=" * 70)
        r = subprocess.run([sys.executable, str(HERE / name)])
        rc = rc or r.returncode
    return rc


if __name__ == "__main__":
    sys.exit(main())
