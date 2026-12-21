#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
相続空き家 3,000万円特別控除（2028年改正対応）シミュレーター — calc.js のユニットテスト

calc.js（ブラウザで実際に動くロジックそのもの）を dukpy（Python から使える JavaScript エンジン）で
実行して検証する。

実行方法:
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

for candidate in (os.environ.get("DUKPY_PATH"), "/workspace/tmp/pyjs2", "/workspace/tmp/pyjs"):
    if candidate and os.path.isdir(candidate) and candidate not in sys.path:
        sys.path.insert(0, candidate)
import dukpy  # noqa: E402

INTERP = dukpy.JSInterpreter()
with open(CALC_JS, encoding="utf-8") as f:
    INTERP.evaljs(f.read())


def call(expr):
    raw = INTERP.evaljs("JSON.stringify(" + expr + ")")
    return json.loads(raw) if raw is not None else None


def evaluate(**kw):
    base = DEFAULT_INPUT.copy()
    base.update(kw)
    return call("AkiyaCalc.evaluate(%s)" % json.dumps(base))


def deduction(**kw):
    return call("AkiyaCalc.deductionDetail(%s)" % json.dumps(kw))


def compute_tax(price, acq, cost, ded):
    return call("AkiyaCalc.computeTax(%s,%s,%s,%s)" % (price, acq, cost, ded))


DEFAULT_INPUT = {
    "buildPeriod": "new",
    "deathDate": "2026-05-15",
    "saleDate": "2028-06-30",
    "heirs": "1_2",
    "deceasedUse": "alone",
    "afterUse": "vacant",
    "ownership": "single",
    "salePrice": 3000,
    "acquisitionCost": 700,
    "useEstimatedCost": False,
    "transferCost": 100,
    "holdingCost": 0,
    "seismicOk": True,
    "unrelatedBuyer": True,
    "noOtherSpecial": True,
    "noPriorUse": True,
}


def close(a, b, tol=1e-6):
    return abs(a - b) <= tol


class TestDates(unittest.TestCase):
    def test_three_year_day(self):
        # 相続開始日を起算日に含め、3年後の応当日の前日が「3年を経過する日」
        cases = {
            "2023-05-01": "2026-04-30",
            "2023-01-01": "2025-12-31",   # 1月1日相続は1年前倒し
            "2022-12-31": "2025-12-30",
            "2025-01-01": "2027-12-31",
            "2026-05-15": "2029-05-14",
            "2024-02-29": "2027-02-27",
            "2027-12-31": "2030-12-30",
        }
        for death, expected in cases.items():
            got = call("AkiyaCalc.threeYearDay('%s')" % death)
            self.assertEqual(got, expected, death)

    def test_deadline_year(self):
        self.assertEqual(call("AkiyaCalc.deadlineYearOf('2023-05-01')"), 2026)
        self.assertEqual(call("AkiyaCalc.deadlineYearOf('2023-01-01')"), 2025)
        self.assertEqual(call("AkiyaCalc.deadlineYearOf('2022-12-31')"), 2025)
        self.assertEqual(call("AkiyaCalc.deadlineYearOf('2025-01-01')"), 2027)
        self.assertEqual(call("AkiyaCalc.deadlineYearOf('2025-06-15')"), 2028)
        self.assertEqual(call("AkiyaCalc.deadlineYearOf('2026-05-15')"), 2029)
        self.assertEqual(call("AkiyaCalc.deadlineYearOf('2029-06-15')"), 2032)

    def test_invalid_dates(self):
        self.assertIn(call("AkiyaCalc.threeYearDay('2026-02-30')"), (None,))
        self.assertIn(call("AkiyaCalc.threeYearDay('')"), (None,))
        self.assertEqual(call("AkiyaCalc.isJan1('2025-01-01')"), True)
        self.assertEqual(call("AkiyaCalc.isJan1('2025-01-02')"), False)


class TestDeduction(unittest.TestCase):
    def test_old_current_2027(self):
        # 昭和56年5月31日以前・2024年相続（期限2027-12-31）・2027年譲渡 → 現行法3,000万円（期限年でも同額）
        d = deduction(buildPeriod="old", deathDate="2024-06-15", saleDate="2027-06-30", heirs="1_2")
        self.assertEqual(d["status"], "eligible")
        self.assertEqual(d["amount"], 3000)
        self.assertFalse(d["isReform"])
        self.assertEqual(d["deadline"], "2027-12-31")

    def test_old_reform_2028_normal(self):
        d = deduction(buildPeriod="old", deathDate="2026-05-15", saleDate="2028-06-30", heirs="1_2")
        self.assertEqual(d["status"], "eligible")
        self.assertEqual(d["amount"], 3000)
        self.assertFalse(d["isFinalYear"])

    def test_old_reform_final_year_2028(self):
        # 大綱②：2025年相続（期限2028）→ 2028年は期限年・2,000万円
        d = deduction(buildPeriod="old", deathDate="2025-06-15", saleDate="2028-06-30", heirs="1_2")
        self.assertEqual(d["status"], "eligible")
        self.assertEqual(d["amount"], 2000)
        self.assertTrue(d["isFinalYear"])
        self.assertTrue(d["isReform"])

    def test_new_before_reform(self):
        d = deduction(buildPeriod="new", deathDate="2026-05-15", saleDate="2027-06-30", heirs="1_2")
        self.assertEqual(d["status"], "new_before_reform")
        self.assertEqual(d["amount"], 0)

    def test_new_reform_2028(self):
        d = deduction(buildPeriod="new", deathDate="2026-05-15", saleDate="2028-06-30", heirs="1_2")
        self.assertEqual(d["status"], "eligible")
        self.assertEqual(d["amount"], 2000)
        self.assertFalse(d["isFinalYear"])

    def test_new_reform_final_year(self):
        # 2026年相続（期限2029）→ 2029年は期限年・1,500万円
        d = deduction(buildPeriod="new", deathDate="2026-05-15", saleDate="2029-12-31", heirs="1_2")
        self.assertEqual(d["status"], "eligible")
        self.assertEqual(d["amount"], 1500)
        self.assertTrue(d["isFinalYear"])

    def test_after2002_out_of_scope(self):
        d = deduction(buildPeriod="after2002", deathDate="2026-05-15", saleDate="2028-06-30", heirs="1_2")
        self.assertEqual(d["status"], "build_out_of_scope")
        self.assertEqual(d["amount"], 0)

    def test_deadline_boundaries(self):
        # 2026-05-15相続 → 期限 2029-12-31
        d = deduction(buildPeriod="new", deathDate="2026-05-15", saleDate="2029-12-31", heirs="1_2")
        self.assertEqual(d["status"], "eligible")
        d = deduction(buildPeriod="new", deathDate="2026-05-15", saleDate="2030-01-01", heirs="1_2")
        self.assertEqual(d["status"], "after_deadline")
        self.assertEqual(d["amount"], 0)

    def test_program_window_boundaries(self):
        d = deduction(buildPeriod="new", deathDate="2025-06-15", saleDate="2027-12-31", heirs="1_2")
        self.assertEqual(d["status"], "new_before_reform")
        d = deduction(buildPeriod="new", deathDate="2025-06-15", saleDate="2028-01-01", heirs="1_2")
        self.assertEqual(d["status"], "eligible")
        self.assertEqual(d["amount"], 1500)  # 2028-01-01は期限年（2028）
        # 制度期限 2031-12-31
        d = deduction(buildPeriod="new", deathDate="2028-06-15", saleDate="2031-12-31", heirs="1_2")
        self.assertEqual(d["status"], "eligible")
        d = deduction(buildPeriod="new", deathDate="2028-06-15", saleDate="2032-01-01", heirs="1_2")
        self.assertEqual(d["status"], "after_program")
        self.assertEqual(d["amount"], 0)

    def test_before_death(self):
        d = deduction(buildPeriod="new", deathDate="2028-06-30", saleDate="2028-06-30", heirs="1_2")
        self.assertEqual(d["status"], "before_death")
        self.assertEqual(d["amount"], 0)

    def test_heirs3_old_capped(self):
        d = deduction(buildPeriod="old", deathDate="2026-05-15", saleDate="2028-06-30", heirs="3plus")
        self.assertEqual(d["status"], "eligible")
        self.assertEqual(d["amount"], 2000)
        self.assertTrue(d["cappedByHeirs"])
        # 期限年はもともと2,000万円なので上限と同じ
        d = deduction(buildPeriod="old", deathDate="2025-06-15", saleDate="2028-06-30", heirs="3plus")
        self.assertEqual(d["amount"], 2000)
        self.assertTrue(d["isFinalYear"])

    def test_heirs3_new_flagged_unknown(self):
        d = deduction(buildPeriod="new", deathDate="2026-05-15", saleDate="2028-06-30", heirs="3plus")
        self.assertEqual(d["status"], "eligible")
        self.assertEqual(d["amount"], 2000)
        self.assertTrue(d["heirs3Unknown"])
        self.assertFalse(d["cappedByHeirs"])
        d = deduction(buildPeriod="new", deathDate="2026-05-15", saleDate="2029-06-30", heirs="3plus")
        self.assertEqual(d["amount"], 1500)
        self.assertTrue(d["heirs3Unknown"])

    def test_jan1_death_one_year_earlier(self):
        # 2025年1月1日相続 → 期限は2027-12-31 → 2028年以降の拡大は使えない
        d = deduction(buildPeriod="new", deathDate="2025-01-01", saleDate="2028-06-30", heirs="1_2")
        self.assertEqual(d["status"], "after_deadline")
        self.assertEqual(d["deadline"], "2027-12-31")
        d = deduction(buildPeriod="old", deathDate="2025-01-01", saleDate="2027-06-30", heirs="1_2")
        self.assertEqual(d["status"], "eligible")
        self.assertEqual(d["amount"], 3000)   # 現行法は期限年でも3,000万円
        self.assertTrue(d["isFinalYear"])
        self.assertFalse(d["isReform"])


class TestTax(unittest.TestCase):
    def test_article_example_no_deduction(self):
        # 売却3,000万円・取得費等800万円 → 売却益2,200万円・控除なし → 約447万円
        t = compute_tax(3000, 700, 100, 0)
        self.assertTrue(close(t["gain"], 2200))
        self.assertTrue(close(t["taxable"], 2200))
        self.assertTrue(close(t["totalTax"], 2200 * 0.20315, 1e-9))
        self.assertAlmostEqual(t["totalTax"], 446.93, places=2)
        self.assertAlmostEqual(t["net"], 2453.07, places=2)

    def test_article_example_2000(self):
        t = compute_tax(3000, 700, 100, 2000)
        self.assertTrue(close(t["taxable"], 200))
        self.assertAlmostEqual(t["totalTax"], 40.63, places=2)
        self.assertAlmostEqual(t["net"], 2859.37, places=2)

    def test_article_example_1500(self):
        t = compute_tax(3000, 700, 100, 1500)
        self.assertTrue(close(t["taxable"], 700))
        self.assertAlmostEqual(t["totalTax"], 142.205, places=3)
        self.assertAlmostEqual(t["net"], 2757.795, places=3)

    def test_tax_breakdown(self):
        t = compute_tax(5000, 1000, 200, 1000)
        taxable = 2800
        self.assertAlmostEqual(t["taxable"], taxable)
        self.assertAlmostEqual(t["incomeTax"], taxable * 0.15)
        self.assertAlmostEqual(t["reconstructionTax"], taxable * 0.15 * 0.021)
        self.assertAlmostEqual(t["residentTax"], taxable * 0.05)
        self.assertAlmostEqual(t["totalTax"], taxable * 0.20315)

    def test_deduction_capped_by_gain(self):
        t = compute_tax(1000, 300, 100, 2000)
        self.assertEqual(t["taxable"], 0)
        self.assertEqual(t["totalTax"], 0)
        self.assertAlmostEqual(t["deductionApplied"], 600)  # 控除は譲渡所得が上限
        self.assertAlmostEqual(t["net"], 900)              # 1000 − 100 − 0

    def test_loss(self):
        t = compute_tax(1000, 950, 200, 2000)
        self.assertTrue(t["gain"] < 0)
        self.assertEqual(t["taxable"], 0)
        self.assertEqual(t["totalTax"], 0)
        self.assertAlmostEqual(t["net"], 800)

    def test_estimated_cost_is_5pct(self):
        r = evaluate(useEstimatedCost=True, acquisitionCost=700)
        self.assertAlmostEqual(r["acquisition"]["cost"], 150)
        self.assertTrue(r["acquisition"]["estimated"])
        self.assertAlmostEqual(r["tax"]["taxable"], 3000 - 150 - 100 - 2000)
        self.assertAlmostEqual(r["tax"]["totalTax"], 750 * 0.20315, places=6)


class TestEvaluateDefault(unittest.TestCase):
    def setUp(self):
        self.r = evaluate()

    def test_main_result(self):
        r = self.r
        self.assertTrue(r["eligible"])
        self.assertEqual(r["deduction"], 2000)
        self.assertEqual(r["deductionStatus"], "eligible")
        self.assertAlmostEqual(r["tax"]["taxable"], 200)
        self.assertAlmostEqual(r["tax"]["totalTax"], 40.63, places=2)
        self.assertAlmostEqual(r["tax"]["net"], 2859.37, places=2)
        self.assertEqual(r["dates"]["deadlineYear"], 2029)
        self.assertEqual(r["dates"]["deadline"], "2029-12-31")
        self.assertIn("2,000万円", r["deductionReason"])
        self.assertIn("昭和56年6月1日", r["deductionReason"])

    def test_scenarios(self):
        s = self.r["scenarios"]
        self.assertTrue(s["y2027"]["exists"])
        self.assertEqual(s["y2027"]["deduction"], 0)
        self.assertAlmostEqual(s["y2027"]["tax"]["totalTax"], 446.93, places=2)
        self.assertTrue(s["y2028"]["exists"])
        self.assertEqual(s["y2028"]["deduction"], 2000)
        self.assertTrue(s["final"]["exists"])
        self.assertEqual(s["final"]["year"], 2029)
        self.assertEqual(s["final"]["deduction"], 1500)
        self.assertAlmostEqual(s["final"]["tax"]["totalTax"], 142.205, places=3)
        self.assertEqual(self.r["best2028Key"], "y2028")

    def test_break_even_matches_article(self):
        # 記事の例：2,000万円控除 → 損益分岐の売値 約2,553万円・値下がり約447万円（約15%）
        be = self.r["breakEven"]
        self.assertTrue(be["available"])
        self.assertEqual(be["scenarioKey"], "y2028")
        self.assertAlmostEqual(be["price"], 2553.07, places=2)
        self.assertAlmostEqual(be["drop"], 446.93, places=2)
        self.assertAlmostEqual(be["dropRate"], 446.93 / 3000 * 100, places=4)
        self.assertEqual(be["direction"], "drop")
        self.assertAlmostEqual(be["dropRate"], 14.8977, places=3)

    def test_checks_all_pass(self):
        fails = [c for c in self.r["checks"] if c["status"] == "fail"]
        self.assertEqual(fails, [])
        keys = [c["key"] for c in self.r["checks"]]
        for k in ("build", "deadline", "program", "finalYear", "heirs", "deceasedUse", "afterUse",
                  "ownership", "price", "buyer", "otherSpecial", "priorUse", "seismic", "filing"):
            self.assertIn(k, keys)
        self.assertEqual(self.r["unknowns"], [])

    def test_warnings_include_unstated_demolition(self):
        joined = " ".join(self.r["warnings"])
        self.assertIn("取り壊して土地だけを売る場合", joined)
        self.assertIn("記載がありません", joined)

    def test_final_year_under_current_law_not_reduced(self):
        # 2024年相続（期限2027年）の昭和56年5月31日以前の家屋は、期限年でも現行法のため減額されない
        r = evaluate(buildPeriod="old", deathDate="2024-06-15", saleDate="2027-06-30")
        self.assertEqual(r["deduction"], 3000)
        fy = [c for c in r["checks"] if c["key"] == "finalYear"][0]
        self.assertEqual(fy["status"], "pass")
        self.assertIn("減額されません", fy["detail"])
        self.assertIn("3,000万円", fy["detail"])


class TestComparisonLogic(unittest.TestCase):
    def test_new_2025_inheritance_1500_break_even(self):
        # 2025年相続・2028年だけが期限年1,500万円 → 損益分岐は約2,618万円・約12.7%
        r = evaluate(buildPeriod="new", deathDate="2025-06-15", saleDate="2027-06-30")
        self.assertEqual(r["deduction"], 0)  # 2027年は対象外
        self.assertIsNone(r["scenarios"]["y2028"])
        self.assertEqual(r["scenarios"]["final"]["deduction"], 1500)
        self.assertEqual(r["best2028Key"], "final")
        be = r["breakEven"]
        self.assertTrue(be["available"])
        self.assertEqual(be["scenarioKey"], "final")
        self.assertAlmostEqual(be["price"], 2617.588, places=2)
        self.assertAlmostEqual(be["drop"], 382.412, places=2)
        self.assertAlmostEqual(be["dropRate"], 12.7471, places=3)
        self.assertEqual(be["direction"], "drop")

    def test_old_2025_inheritance_waiting_is_worse(self):
        # 昭和56年5月31日以前・2025年相続：2027年3,000万円 vs 2028年（期限年）2,000万円 → 待つと不利
        r = evaluate(buildPeriod="old", deathDate="2025-06-15", saleDate="2027-06-30")
        self.assertEqual(r["deduction"], 3000)
        self.assertIsNone(r["scenarios"]["y2028"])
        self.assertEqual(r["scenarios"]["final"]["deduction"], 2000)
        self.assertEqual(r["best2028Key"], "final")
        delta = r["best2028"]["net"] - r["scenarios"]["y2027"]["net"]
        self.assertAlmostEqual(delta, -40.63, places=2)
        be = r["breakEven"]
        self.assertTrue(be["available"])
        self.assertEqual(be["direction"], "rise")
        self.assertAlmostEqual(be["drop"], -50.99, places=1)
        self.assertAlmostEqual(be["price"], 3050.99, places=1)

    def test_old_2024_inheritance_no_2028_option(self):
        # 2024年相続 → 期限2027-12-31。2028年以降の控除はなし
        r = evaluate(buildPeriod="old", deathDate="2024-06-15", saleDate="2027-06-30")
        self.assertEqual(r["deduction"], 3000)
        self.assertIsNone(r["scenarios"]["y2028"])
        self.assertIsNone(r["scenarios"]["final"])
        self.assertIsNone(r["best2028Key"])
        self.assertFalse(r["breakEven"]["available"])
        self.assertEqual(r["breakEven"]["reason"], "no2028")

    def test_deadline_passed(self):
        r = evaluate(buildPeriod="old", deathDate="2023-05-01", saleDate="2027-06-30")
        self.assertEqual(r["deduction"], 0)
        self.assertFalse(r["eligible"])
        self.assertEqual(r["deductionStatus"], "after_deadline")
        self.assertFalse(r["breakEven"]["available"])
        self.assertEqual(r["scenarios"]["y2027"]["deduction"], 0)

    def test_jan1_2025_death_ineligible(self):
        r = evaluate(buildPeriod="new", deathDate="2025-01-01", saleDate="2028-06-30")
        self.assertEqual(r["deduction"], 0)
        self.assertEqual(r["deductionStatus"], "after_deadline")
        self.assertIsNone(r["scenarios"]["y2028"])
        self.assertIsNone(r["scenarios"]["final"])
        self.assertTrue(r["dates"]["isJan1Death"])
        self.assertTrue(any(w.startswith("1月1日") for w in r["warnings"]))
        self.assertIn("jan1", [c["key"] for c in r["checks"]])

    def test_holding_cost_effect(self):
        r0 = evaluate()
        r1 = evaluate(holdingCost=20)
        self.assertAlmostEqual(r1["scenarios"]["y2028"]["holdingCost"], 20)
        self.assertAlmostEqual(r1["scenarios"]["final"]["holdingCost"], 40)
        self.assertAlmostEqual(r1["scenarios"]["y2027"]["holdingCost"], 0)
        self.assertAlmostEqual(r1["best2028"]["net"], r0["best2028"]["net"] - 20)
        # 損益分岐：P* = 2553.07 + 20 = 2573.07 → 値下がり 426.93万円
        be = r1["breakEven"]
        self.assertAlmostEqual(be["price"], 2573.07, places=2)
        self.assertAlmostEqual(be["drop"], 426.93, places=2)
        self.assertAlmostEqual(be["dropRate"], 426.93 / 3000 * 100, places=3)

    def test_old_2026_inheritance_best_is_2027_or_2028(self):
        # 昭和56年5月31日以前・2026年相続（期限2029）：2027年3,000 / 2028年3,000 / 2029年（期限年）2,000
        r = evaluate(buildPeriod="old", deathDate="2026-05-15", saleDate="2027-06-30")
        self.assertEqual(r["scenarios"]["y2027"]["deduction"], 3000)
        self.assertEqual(r["scenarios"]["y2028"]["deduction"], 3000)
        self.assertEqual(r["scenarios"]["final"]["deduction"], 2000)
        self.assertEqual(r["best2028Key"], "y2028")
        # 控除が同じなので待つ利得は0、維持費0なら損益分岐は値下がり0%
        self.assertEqual(r["breakEven"]["direction"], "even")
        self.assertAlmostEqual(r["breakEven"]["drop"], 0, places=4)

    def test_new_2027_inheritance(self):
        # 2027年相続（期限2030）：2028年2,000 / 2029年2,000 / 2030年（期限年）1,500
        r = evaluate(buildPeriod="new", deathDate="2027-06-15", saleDate="2028-06-30")
        self.assertEqual(r["scenarios"]["y2028"]["deduction"], 2000)
        self.assertEqual(r["scenarios"]["final"]["year"], 2030)
        self.assertEqual(r["scenarios"]["final"]["deduction"], 1500)
        self.assertEqual(r["best2028Key"], "y2028")

    def test_inheritance_2029_program_expiry(self):
        # 2029年相続（期限年2032）→ 2027・2028年は相続前、期限年の2032年は制度期限（2031-12-31）後
        r = evaluate(buildPeriod="new", deathDate="2029-06-15", saleDate="2031-06-30")
        self.assertFalse(r["scenarios"]["y2027"]["exists"])
        self.assertFalse(r["scenarios"]["y2028"]["exists"])
        self.assertTrue(r["scenarios"]["final"]["exists"])
        self.assertEqual(r["scenarios"]["final"]["year"], 2032)
        self.assertEqual(r["scenarios"]["final"]["deduction"], 0)
        self.assertEqual(r["scenarios"]["final"]["deductionStatus"], "after_program")
        self.assertEqual(r["deduction"], 2000)  # 2031年は期限年の前なので2,000万円
        self.assertFalse(r["breakEven"]["available"])

    def test_scenario_adjusts_sale_date_after_death(self):
        # 2028年9月に相続 → 「2028年に売る」は相続後の日付に調整される
        r = evaluate(buildPeriod="new", deathDate="2028-09-01", saleDate="2028-12-01")
        self.assertFalse(r["scenarios"]["y2027"]["exists"])
        self.assertTrue(r["scenarios"]["y2028"]["exists"])
        self.assertGreater(r["scenarios"]["y2028"]["saleDate"], "2028-09-01")
        self.assertEqual(r["scenarios"]["y2028"]["deduction"], 2000)

    def test_deadline_warnings_by_inheritance_year(self):
        # 2025年相続（期限年2028）→ 2028年の1年間だけの警告
        r = evaluate(buildPeriod="new", deathDate="2025-06-15", saleDate="2028-06-30")
        self.assertTrue(any("2028年の1年間だけ" in w for w in r["warnings"]), r["warnings"])
        # 2024年相続（期限2027）→ 2028年を待つと期限切れの警告
        r = evaluate(buildPeriod="old", deathDate="2024-06-15", saleDate="2027-06-30")
        self.assertTrue(any("2028年以降まで待つと期限切れ" in w for w in r["warnings"]), r["warnings"])
        # 2023年相続（期限2026）→ 2028年を待っても使えない警告
        r = evaluate(buildPeriod="old", deathDate="2023-06-15", saleDate="2027-06-30")
        self.assertTrue(any("2028年を待ってもこの特例は使えません" in w for w in r["warnings"]), r["warnings"])
        self.assertEqual(r["deductionStatus"], "after_deadline")


class TestRequirements(unittest.TestCase):
    def test_price_over_1oku(self):
        r = evaluate(salePrice=10001)
        self.assertFalse(r["eligible"])
        self.assertEqual(r["deduction"], 0)
        self.assertEqual(r["firstFailLabel"], "売却代金1億円以下")
        r = evaluate(salePrice=10000)
        self.assertTrue(r["eligible"])

    def test_condo(self):
        r = evaluate(ownership="condo")
        self.assertFalse(r["eligible"])
        self.assertEqual(r["deduction"], 0)

    def test_used_after_inheritance(self):
        r = evaluate(afterUse="used")
        self.assertFalse(r["eligible"])
        self.assertEqual(r["deduction"], 0)

    def test_deceased_not_living(self):
        r = evaluate(deceasedUse="other")
        self.assertFalse(r["eligible"])
        self.assertEqual(r["deduction"], 0)

    def test_facility_is_conditional(self):
        r = evaluate(deceasedUse="facility")
        self.assertTrue(r["eligible"])
        self.assertEqual(r["deduction"], 2000)
        self.assertEqual([c["status"] for c in r["checks"] if c["key"] == "deceasedUse"], ["warn"])

    def test_seismic_only_old(self):
        r = evaluate(buildPeriod="old", seismicOk=False)
        self.assertFalse(r["eligible"])
        self.assertEqual(r["deduction"], 0)
        r = evaluate(buildPeriod="new", seismicOk=False)
        self.assertTrue(r["eligible"])
        self.assertEqual(r["deduction"], 2000)

    def test_other_requirements(self):
        for key in ("unrelatedBuyer", "noOtherSpecial", "noPriorUse"):
            r = evaluate(**{key: False})
            self.assertFalse(r["eligible"], key)
            self.assertEqual(r["deduction"], 0, key)

    def test_after2002(self):
        r = evaluate(buildPeriod="after2002")
        self.assertFalse(r["eligible"])
        self.assertEqual(r["deductionStatus"], "build_out_of_scope")
        self.assertIn("平成14年1月1日以後", r["deductionReason"])

    def test_heirs3_new_unknown_warning(self):
        r = evaluate(heirs="3plus")
        self.assertTrue(r["eligible"])
        self.assertEqual(r["deduction"], 2000)
        self.assertTrue(r["heirs3Unknown"])
        self.assertEqual(len(r["unknowns"]), 1)
        self.assertEqual(r["unknowns"][0]["key"], "heirs3")
        self.assertIn("相続人が3人以上", r["unknowns"][0]["text"])
        self.assertIn("大綱に記載", r["deductionReason"])

    def test_heirs3_old_cap_in_result(self):
        r = evaluate(buildPeriod="old", deathDate="2026-05-15", saleDate="2028-06-30", heirs="3plus")
        self.assertTrue(r["eligible"])
        self.assertEqual(r["deduction"], 2000)
        self.assertTrue(r["cappedByHeirs"])
        self.assertIn("上限2,000万円", r["deductionReason"])

    def test_sale_before_death(self):
        r = evaluate(deathDate="2028-06-30", saleDate="2028-06-30")
        self.assertFalse(r["eligible"])
        self.assertEqual(r["deduction"], 0)
        self.assertEqual(r["deductionStatus"], "before_death")

    def test_invalid_dates(self):
        r = evaluate(deathDate="", saleDate="")
        self.assertFalse(r["eligible"])
        self.assertEqual(r["deduction"], 0)
        self.assertEqual(r["checks"][0]["status"], "fail")


class TestMatrix(unittest.TestCase):
    """早見表（相続年×売却年）の期待値。index.html の表とも突き合わせる。"""

    EXPECT = {
        "new": {
            2024: {2027: 0, 2028: 0, 2029: 0, 2030: 0, 2031: 0},
            2025: {2027: 0, 2028: 1500, 2029: 0, 2030: 0, 2031: 0},
            2026: {2027: 0, 2028: 2000, 2029: 1500, 2030: 0, 2031: 0},
            2027: {2027: 0, 2028: 2000, 2029: 2000, 2030: 1500, 2031: 0},
            2028: {2027: 0, 2028: 2000, 2029: 2000, 2030: 2000, 2031: 1500},
            2029: {2027: 0, 2028: 0, 2029: 2000, 2030: 2000, 2031: 2000},
        },
        "old": {
            2024: {2027: 3000, 2028: 0, 2029: 0, 2030: 0, 2031: 0},
            2025: {2027: 3000, 2028: 2000, 2029: 0, 2030: 0, 2031: 0},
            2026: {2027: 3000, 2028: 3000, 2029: 2000, 2030: 0, 2031: 0},
            2027: {2027: 3000, 2028: 3000, 2029: 3000, 2030: 2000, 2031: 0},
            2028: {2027: 0, 2028: 3000, 2029: 3000, 2030: 3000, 2031: 2000},
            2029: {2027: 0, 2028: 0, 2029: 3000, 2030: 3000, 2031: 3000},
        },
    }

    def test_matrix_matches(self):
        for bp, rows in self.EXPECT.items():
            for iy, cols in rows.items():
                for sy, expected in cols.items():
                    got = call("AkiyaCalc.matrixDeduction('%s', %d, %d)" % (bp, iy, sy))
                    self.assertEqual(got["amount"], expected,
                                     "%s inherit=%d sale=%d (status=%s)" % (bp, iy, sy, got["status"]))

    def test_matrix_final_flags(self):
        # 期限年にあたるセルのみ isFinalYear=True（2029年相続の2031年など制度期限後の年はFalse）
        self.assertTrue(call("AkiyaCalc.matrixDeduction('new', 2026, 2029)")["isFinalYear"])
        self.assertFalse(call("AkiyaCalc.matrixDeduction('new', 2029, 2031)")["isFinalYear"])
        # 2024年相続の2027年は期限年だが現行法（isReform=False）なので減額なし
        d = call("AkiyaCalc.matrixDeduction('old', 2024, 2027)")
        self.assertTrue(d["isFinalYear"])
        self.assertFalse(d["isReform"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
