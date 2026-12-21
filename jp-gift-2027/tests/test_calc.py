#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
住宅取得等資金の贈与税 非課税シミュレーター — calc.js のユニットテスト

calc.js（ブラウザで実際に動くロジックそのもの）を dukpy（Python から使える JavaScript エンジン）で
実行して検証する。

実行方法:
    pip install dukpy
    python3 tests/test_calc.py

（この環境では /workspace/tmp/pyjs2 に dukpy を導入済み。無ければ自動でそのパスも探す）
"""
import json
import math
import os
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CALC_JS = os.path.join(ROOT, "calc.js")

# dukpy の探索（環境依存のインストール先を含む）
for candidate in (os.environ.get("DUKPY_PATH"), "/workspace/tmp/pyjs2", "/workspace/tmp/pyjs"):
    if candidate and os.path.isdir(candidate) and candidate not in sys.path:
        sys.path.insert(0, candidate)
import dukpy  # noqa: E402

HARNESS_JS = r"""
function __evalStr(jsonStr) {
  var input = JSON.parse(jsonStr);
  return JSON.stringify(GiftTaxCalc.evaluate(input));
}
function __calcAnnual(gift, limit, rateType) {
  return JSON.stringify(GiftTaxCalc.calcAnnual(gift, limit, rateType));
}
function __calcSettlement(gift, limit) {
  return JSON.stringify(GiftTaxCalc.calcSettlement(gift, limit));
}
function __isSpecial(jsonStr) {
  return GiftTaxCalc.isSpecialRecipient(JSON.parse(jsonStr)) ? 'true' : 'false';
}
function __limits() {
  return JSON.stringify(GiftTaxCalc.LIMITS);
}
"""

DEFAULT_INPUT = {
    "year": "2027",
    "giftAmount": 1000,
    "age": 32,
    "totalIncome": 500,
    "propertyType": "new",     # new | existing | extend
    "quality": "quality",      # quality（良質＝省エネ等住宅） | general（一般）
    "floorArea": 70,
    "hasSpouse": True,
    "spouseUnder40": True,
    "childUnder18Cohabiting": False,
    "method": "annual_special",  # annual_special | annual_general | settlement
    "isLineal": True,
    "japanResidence": True,
    "usesAllFunds": True,
    "livesInHouse": True,
    "noPriorUse": True,
    "ownsAndLives": True,
    "usedNonTaxable": 0,
}


class CalcTestBase(unittest.TestCase):
    interpreter = None

    @classmethod
    def setUpClass(cls):
        with open(CALC_JS, encoding="utf-8") as f:
            code = f.read()
        cls.interpreter = dukpy.JSInterpreter()
        cls.interpreter.evaljs(code + "\n" + HARNESS_JS)

    def js(self, expr):
        """dukpy の JSInterpreter に式を渡して評価する（状態は interpreter 内で保持される）。"""
        return self.interpreter.evaljs(expr)

    def ev(self, **overrides):
        inp = dict(DEFAULT_INPUT)
        inp.update(overrides)
        payload = json.dumps(inp, ensure_ascii=False)
        out = self.js("__evalStr(" + json.dumps(payload, ensure_ascii=False) + ")")
        return json.loads(out)

    def assertClose(self, actual, expected, tol=1e-6, msg=None):
        self.assertTrue(
            math.isclose(actual, expected, abs_tol=tol),
            msg or f"expected {expected}, got {actual}",
        )


class TestLimits2026(CalcTestBase):
    """現行法（令和6年1月1日〜令和8年12月31日贈与）の非課税限度額"""

    def test_current_limits(self):
        expected = {
            ("new", "quality"): 1000,
            ("new", "general"): 500,
            ("existing", "quality"): 1000,
            ("existing", "general"): 500,
            ("extend", "quality"): 1000,
            ("extend", "general"): 500,
        }
        for (ptype, quality), limit in expected.items():
            with self.subTest(propertyType=ptype, quality=quality):
                r = self.ev(year="2026", propertyType=ptype, quality=quality)
                self.assertTrue(r["info"]["eligible"])
                self.assertEqual(r["info"]["limit"], limit)
                self.assertFalse(r["info"]["expandedApplied"])
                # 2026年は特定受贈者区分なし → 2027年と違う結果にならないことの確認は別テスト

    def test_2026_ignores_special_recipient_expansion(self):
        r = self.ev(year="2026", age=32, hasSpouse=True, spouseUnder40=True, floorArea=70)
        self.assertEqual(r["info"]["limit"], 1000)

    def test_2026_boundary_gift_1000_quality(self):
        r = self.ev(year="2026", giftAmount=1000, quality="quality")
        s = r["selected"]
        self.assertEqual(s["nonTaxable"], 1000)
        self.assertEqual(s["afterNonTaxable"], 0)
        self.assertEqual(s["basicDeduction"], 0)
        self.assertEqual(s["taxable"], 0)
        self.assertClose(s["tax"], 0)

    def test_2026_excess_1500_quality_special_rate(self):
        r = self.ev(year="2026", giftAmount=1500, quality="quality", method="annual_special")
        s = r["selected"]
        self.assertEqual(s["nonTaxable"], 1000)
        self.assertEqual(s["afterNonTaxable"], 500)
        self.assertEqual(s["basicDeduction"], 110)
        self.assertEqual(s["taxable"], 390)
        self.assertClose(s["rate"], 0.15)
        self.assertClose(s["tax"], 48.5)   # 390 × 15% − 10万円

    def test_2026_excess_1500_quality_general_rate(self):
        r = self.ev(year="2026", giftAmount=1500, quality="quality", method="annual_general")
        s = r["selected"]
        self.assertClose(s["tax"], 53.0)   # 390 × 20% − 25万円

    def test_2026_general_500_boundary(self):
        r0 = self.ev(year="2026", giftAmount=500, quality="general")
        self.assertEqual(r0["info"]["limit"], 500)
        self.assertClose(r0["selected"]["tax"], 0)
        # 500万円（非課税）＋110万円（基礎控除）まで非課税
        r1 = self.ev(year="2026", giftAmount=610, quality="general")
        self.assertEqual(r1["selected"]["taxable"], 0)
        self.assertClose(r1["selected"]["tax"], 0)
        r2 = self.ev(year="2026", giftAmount=620, quality="general")
        self.assertEqual(r2["selected"]["taxable"], 10)
        self.assertClose(r2["selected"]["tax"], 1.0)

    def test_2026_used_non_taxable_amount_is_deducted(self):
        r = self.ev(year="2026", giftAmount=1000, quality="quality", usedNonTaxable=300)
        self.assertEqual(r["info"]["limitRaw"], 1000)
        self.assertEqual(r["info"]["limit"], 700)
        self.assertEqual(r["selected"]["nonTaxable"], 700)
        self.assertEqual(r["selected"]["taxable"], 190)   # 1000 − 700 − 110
        self.assertClose(r["selected"]["tax"], 19.0)       # 190 × 10%

        r2 = self.ev(year="2026", giftAmount=1200, quality="quality", usedNonTaxable=1200)
        self.assertEqual(r2["info"]["limit"], 0)
        self.assertEqual(r2["selected"]["nonTaxable"], 0)


class TestLimits2027(CalcTestBase):
    """令和9年度与党税制改正大綱（2027年1月1日以後贈与）の非課税限度額"""

    def test_2027_special_recipient_limits_50sqm_or_more(self):
        expected = {
            ("new", "quality"): 1500,
            ("new", "general"): 700,
            ("existing", "quality"): 1200,
            ("existing", "general"): 700,
            ("extend", "quality"): 1200,
            ("extend", "general"): 700,
        }
        for (ptype, quality), limit in expected.items():
            with self.subTest(propertyType=ptype, quality=quality):
                r = self.ev(year="2027", propertyType=ptype, quality=quality, age=32,
                            hasSpouse=True, spouseUnder40=True, floorArea=70)
                self.assertTrue(r["info"]["eligible"])
                self.assertTrue(r["info"]["expandedApplied"])
                self.assertEqual(r["info"]["limit"], limit)

    def test_2027_area_50_boundary(self):
        r50 = self.ev(year="2027", floorArea=50, quality="quality")
        self.assertEqual(r50["info"]["limit"], 1500)
        self.assertTrue(r50["info"]["expandedApplied"])
        r4999 = self.ev(year="2027", floorArea=49.99, quality="quality")
        self.assertEqual(r4999["info"]["limit"], 1000)
        self.assertFalse(r4999["info"]["expandedApplied"])
        # 40㎡以上50㎡未満は合計所得金額1,000万円以下
        r_income_over = self.ev(year="2027", floorArea=45, quality="quality", totalIncome=1500)
        self.assertFalse(r_income_over["info"]["eligible"])
        self.assertEqual(r_income_over["info"]["limit"], 0)
        r_income_ok = self.ev(year="2027", floorArea=45, quality="quality", totalIncome=1000)
        self.assertTrue(r_income_ok["info"]["eligible"])
        self.assertEqual(r_income_ok["info"]["limit"], 1000)

    def test_2027_non_special_keeps_current_limits(self):
        # 45歳・配偶者45歳・子なし → 特定受贈者に該当しない
        for (ptype, quality), limit in {
            ("new", "quality"): 1000,
            ("new", "general"): 500,
            ("existing", "quality"): 1000,
            ("existing", "general"): 500,
        }.items():
            with self.subTest(propertyType=ptype, quality=quality):
                r = self.ev(year="2027", propertyType=ptype, quality=quality, age=45,
                            hasSpouse=True, spouseUnder40=False, childUnder18Cohabiting=False)
                self.assertFalse(r["info"]["isSpecial"])
                self.assertFalse(r["info"]["expandedApplied"])
                self.assertEqual(r["info"]["limit"], limit)

    def test_2027_expanded_non_taxable_and_excess(self):
        r0 = self.ev(year="2027", giftAmount=1500)
        self.assertEqual(r0["selected"]["nonTaxable"], 1500)
        self.assertClose(r0["selected"]["tax"], 0)

        r1 = self.ev(year="2027", giftAmount=2000)
        s = r1["selected"]
        self.assertEqual(s["nonTaxable"], 1500)
        self.assertEqual(s["afterNonTaxable"], 500)
        self.assertEqual(s["taxable"], 390)
        self.assertClose(s["tax"], 48.5)

        r2 = self.ev(year="2027", giftAmount=2000, method="annual_general")
        self.assertClose(r2["selected"]["tax"], 53.0)

    def test_2027_general_new_700(self):
        r0 = self.ev(year="2027", giftAmount=700, quality="general")
        self.assertEqual(r0["info"]["limit"], 700)
        self.assertClose(r0["selected"]["tax"], 0)
        r1 = self.ev(year="2027", giftAmount=810, quality="general")
        self.assertEqual(r1["selected"]["taxable"], 0)
        r2 = self.ev(year="2027", giftAmount=1000, quality="general")
        # 1000 − 700 − 110 = 190 → 190 × 10% = 19
        self.assertEqual(r2["selected"]["taxable"], 190)
        self.assertClose(r2["selected"]["tax"], 19.0)

    def test_2027_existing_quality_1200(self):
        r0 = self.ev(year="2027", giftAmount=1200, propertyType="existing", quality="quality")
        self.assertEqual(r0["info"]["limit"], 1200)
        self.assertClose(r0["selected"]["tax"], 0)
        r1 = self.ev(year="2027", giftAmount=1500, propertyType="existing", quality="quality")
        # 1500 − 1200 − 110 = 190 → 19
        self.assertEqual(r1["selected"]["taxable"], 190)
        self.assertClose(r1["selected"]["tax"], 19.0)
        r2 = self.ev(year="2027", giftAmount=1500, propertyType="extend", quality="quality")
        self.assertEqual(r2["info"]["limit"], 1200)


class TestSpecialRecipient(CalcTestBase):
    """特定受贈者の判定"""

    def is_special(self, **overrides):
        inp = dict(DEFAULT_INPUT)
        inp.update(overrides)
        payload = json.dumps(inp, ensure_ascii=False)
        return self.js("__isSpecial(" + json.dumps(payload, ensure_ascii=False) + ")") == "true"

    def test_under_40_with_spouse(self):
        self.assertTrue(self.is_special(age=25, hasSpouse=True, spouseUnder40=False))
        self.assertFalse(self.is_special(age=25, hasSpouse=False))

    def test_40_or_older_with_spouse_under_40(self):
        self.assertTrue(self.is_special(age=40, hasSpouse=True, spouseUnder40=True))
        self.assertFalse(self.is_special(age=40, hasSpouse=True, spouseUnder40=False))

    def test_child_under_18_cohabiting(self):
        self.assertTrue(self.is_special(age=50, hasSpouse=False, spouseUnder40=False,
                                        childUnder18Cohabiting=True))
        self.assertFalse(self.is_special(age=50, hasSpouse=True, spouseUnder40=False,
                                         childUnder18Cohabiting=False))


class TestEligibility(CalcTestBase):
    """受贈者・住宅の要件チェック"""

    def test_age_under_18(self):
        r = self.ev(year="2027", giftAmount=300, age=17, method="annual_special", floorArea=70)
        self.assertFalse(r["info"]["eligible"])
        self.assertEqual(r["info"]["limit"], 0)
        self.assertTrue(r["fallbackToGeneral"])
        self.assertEqual(r["selected"]["taxable"], 190)
        self.assertClose(r["selected"]["tax"], 19.0)  # 一般税率 10%
        age_check = [c for c in r["checks"] if c["id"] == "age"][0]
        self.assertEqual(age_check["status"], "fail")

    def test_age_18_boundary(self):
        r = self.ev(year="2027", age=18, hasSpouse=False, childUnder18Cohabiting=False)
        self.assertTrue(r["info"]["eligible"])
        self.assertEqual(r["info"]["limit"], 1000)

    def test_age_under_18_cannot_select_settlement(self):
        r = self.ev(year="2027", giftAmount=310, age=17, method="settlement")
        self.assertFalse(r["info"]["eligible"])
        self.assertTrue(r["fallbackToGeneral"])
        self.assertEqual(r["fallbackReason"], "settlement_age")
        self.assertEqual(r["selected"]["method"], "annual")
        self.assertEqual(r["selected"]["rateType"], "general")
        self.assertEqual(r["selected"]["taxable"], 200)
        self.assertClose(r["selected"]["tax"], 20.0)

    def test_income_boundaries(self):
        # 床面積50㎡以上 → 2,000万円以下
        self.assertTrue(self.ev(year="2027", floorArea=70, totalIncome=2000)["info"]["eligible"])
        self.assertFalse(self.ev(year="2027", floorArea=70, totalIncome=2000.1)["info"]["eligible"])
        self.assertFalse(self.ev(year="2027", floorArea=50, totalIncome=2000.1)["info"]["eligible"])
        # 床面積40㎡以上50㎡未満 → 1,000万円以下
        self.assertTrue(self.ev(year="2027", floorArea=40, totalIncome=1000)["info"]["eligible"])
        self.assertFalse(self.ev(year="2027", floorArea=40, totalIncome=1000.1)["info"]["eligible"])
        self.assertFalse(self.ev(year="2027", floorArea=49.99, totalIncome=1001)["info"]["eligible"])

    def test_area_boundaries(self):
        self.assertFalse(self.ev(year="2027", floorArea=39.99)["info"]["eligible"])
        self.assertTrue(self.ev(year="2027", floorArea=40)["info"]["eligible"])
        self.assertTrue(self.ev(year="2027", floorArea=240)["info"]["eligible"])
        self.assertFalse(self.ev(year="2027", floorArea=240.01)["info"]["eligible"])

    def test_other_requirements(self):
        for flag in ("isLineal", "japanResidence", "usesAllFunds", "livesInHouse", "noPriorUse", "ownsAndLives"):
            with self.subTest(flag=flag):
                r = self.ev(year="2027", **{flag: False})
                self.assertFalse(r["info"]["eligible"])
                self.assertEqual(r["info"]["limit"], 0)
                item = [c for c in r["checks"] if c["status"] == "fail"]
                self.assertGreaterEqual(len(item), 1)


class TestTaxCalc(CalcTestBase):
    """暦年課税（特例税率・一般税率）と相続時精算課税の計算"""

    def test_settlement_2026(self):
        # 省エネ等住宅 1,000万円: 非課税1,000 + 基礎控除110 + 特別控除2,500 = 3,610万円まで税額0
        r0 = self.ev(year="2026", giftAmount=3610, quality="quality", method="settlement")
        self.assertEqual(r0["selected"]["nonTaxable"], 1000)
        self.assertEqual(r0["selected"]["basicDeduction"], 110)
        self.assertEqual(r0["selected"]["specialDeduction"], 2500)
        self.assertClose(r0["selected"]["tax"], 0)
        # 3,710 → 100 × 20% = 20
        r1 = self.ev(year="2026", giftAmount=3710, quality="quality", method="settlement")
        self.assertEqual(r1["selected"]["taxable"], 100)
        self.assertClose(r1["selected"]["tax"], 20.0)
        # 4,000 → 4000 − 1000 − 110 − 2500 = 390 → 78
        r2 = self.ev(year="2026", giftAmount=4000, quality="quality", method="settlement")
        self.assertEqual(r2["selected"]["taxable"], 390)
        self.assertClose(r2["selected"]["tax"], 78.0)
        # 一般 500万円: 3,110万円まで0、3,210 → 20
        r3 = self.ev(year="2026", giftAmount=3110, quality="general", method="settlement")
        self.assertClose(r3["selected"]["tax"], 0)
        r4 = self.ev(year="2026", giftAmount=3210, quality="general", method="settlement")
        self.assertClose(r4["selected"]["tax"], 20.0)

    def test_settlement_2027_expanded(self):
        # 特定受贈者 1,500万円: 1500 + 110 + 2500 = 4,110万円まで0
        r0 = self.ev(year="2027", giftAmount=4110, method="settlement")
        self.assertEqual(r0["selected"]["nonTaxable"], 1500)
        self.assertClose(r0["selected"]["tax"], 0)
        r1 = self.ev(year="2027", giftAmount=4210, method="settlement")
        self.assertEqual(r1["selected"]["taxable"], 100)
        self.assertClose(r1["selected"]["tax"], 20.0)

    def test_settlement_equivalence_after_non_taxable(self):
        # 非課税適用後の残額が110万円以下なら、暦年課税でも相続時精算課税でも0
        r = self.ev(year="2027", giftAmount=1500 + 110, method="settlement")
        self.assertClose(r["selected"]["tax"], 0)
        r2 = self.ev(year="2027", giftAmount=1500 + 110, method="annual_special")
        self.assertClose(r2["selected"]["tax"], 0)

    def test_annual_special_rate_table(self):
        cases = [
            (310, 200, 20.0),       # 10%
            (510, 400, 50.0),       # 400 × 15% − 10
            (710, 600, 90.0),       # 600 × 20% − 30
            (1110, 1000, 210.0),    # 1000 × 30% − 90
            (1610, 1500, 410.0),    # 1500 × 40% − 190
            (3110, 3000, 1085.0),   # 3000 × 45% − 265
            (4610, 4500, 1835.0),   # 4500 × 50% − 415
            (5000, 4890, 2049.5),   # 4890 × 55% − 640
        ]
        for gift, taxable, tax in cases:
            with self.subTest(gift=gift):
                out = json.loads(self.js("__calcAnnual(%s, %s, %s)" % (json.dumps(gift), json.dumps(0), json.dumps("special"))))
                self.assertEqual(out["taxable"], taxable)
                self.assertClose(out["tax"], tax)

    def test_annual_general_rate_table(self):
        cases = [
            (310, 200, 20.0),
            (410, 300, 35.0),       # 300 × 15% − 10
            (510, 400, 55.0),       # 400 × 20% − 25
            (710, 600, 115.0),      # 600 × 30% − 65
            (1110, 1000, 275.0),    # 1000 × 40% − 125
            (1610, 1500, 500.0),    # 1500 × 45% − 175
            (3110, 3000, 1250.0),   # 3000 × 50% − 250
            (3510, 3400, 1470.0),   # 3400 × 55% − 400
        ]
        for gift, taxable, tax in cases:
            with self.subTest(gift=gift):
                out = json.loads(self.js("__calcAnnual(%s, %s, %s)" % (json.dumps(gift), json.dumps(0), json.dumps("general"))))
                self.assertEqual(out["taxable"], taxable)
                self.assertClose(out["tax"], tax)

    def test_zero_and_negative_handling(self):
        r = self.ev(year="2027", giftAmount=0)
        self.assertClose(r["selected"]["tax"], 0)
        self.assertEqual(r["selected"]["nonTaxable"], 0)


class TestComparison(CalcTestBase):
    """2026年 vs 2027年、暦年課税 vs 相続時精算課税の比較"""

    def test_2026_vs_2027_special_recipient(self):
        r = self.ev(year="2027", giftAmount=2000, age=32, hasSpouse=True,
                    spouseUnder40=True, floorArea=70, quality="quality")
        c = r["comparison"]
        self.assertEqual(c["y2026"]["limit"], 1000)
        self.assertClose(c["y2026"]["result"]["tax"], 177.0)   # 890 × 30% − 90
        self.assertEqual(c["y2027"]["limit"], 1500)
        self.assertClose(c["y2027"]["result"]["tax"], 48.5)    # 390 × 15% − 10
        self.assertClose(c["savings"], 128.5)

    def test_2026_vs_2027_gift_1200(self):
        r = self.ev(year="2027", giftAmount=1200, age=32, floorArea=70, quality="quality")
        c = r["comparison"]
        self.assertClose(c["y2026"]["result"]["tax"], 9.0)     # 1200 − 1000 − 110 = 90 → 9
        self.assertClose(c["y2027"]["result"]["tax"], 0)
        self.assertClose(c["savings"], 9.0)

    def test_2026_vs_2027_no_difference_for_non_special(self):
        r = self.ev(year="2027", giftAmount=2000, age=45, hasSpouse=True,
                    spouseUnder40=False, childUnder18Cohabiting=False, floorArea=70)
        c = r["comparison"]
        self.assertEqual(c["y2026"]["limit"], 1000)
        self.assertEqual(c["y2027"]["limit"], 1000)
        self.assertClose(c["savings"], 0)

    def test_comparison_with_settlement(self):
        r = self.ev(year="2027", giftAmount=4000, method="settlement")
        c = r["comparison"]
        self.assertClose(c["y2026"]["result"]["tax"], 78.0)
        self.assertClose(c["y2027"]["result"]["tax"], 0)
        self.assertClose(c["savings"], 78.0)

    def test_methods_are_all_computed(self):
        r = self.ev(year="2027", giftAmount=2000, method="annual_special")
        m = r["methods"]
        self.assertClose(m["annualSpecial"]["tax"], 48.5)
        self.assertClose(m["annualGeneral"]["tax"], 53.0)
        self.assertClose(m["settlement"]["tax"], 0)
        self.assertEqual(r["selectedKey"], "annualSpecial")


class TestLimitsTable(CalcTestBase):
    """大綱・現行法の限度額表そのものの確認"""

    def test_limits_table(self):
        limits = json.loads(self.js("__limits()"))
        self.assertEqual(limits["2026"]["base"]["new:quality"], 1000)
        self.assertEqual(limits["2026"]["base"]["new:general"], 500)
        self.assertEqual(limits["2026"]["base"]["existing:quality"], 1000)
        self.assertEqual(limits["2026"]["base"]["existing:general"], 500)
        self.assertIsNone(limits["2026"]["special"])
        self.assertEqual(limits["2027"]["special"]["new:quality"], 1500)
        self.assertEqual(limits["2027"]["special"]["new:general"], 700)
        self.assertEqual(limits["2027"]["special"]["existing:quality"], 1200)
        self.assertEqual(limits["2027"]["special"]["existing:general"], 700)


if __name__ == "__main__":
    unittest.main(verbosity=2)
