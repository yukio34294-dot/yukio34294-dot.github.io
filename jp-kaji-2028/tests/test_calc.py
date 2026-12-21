#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
家事支援サービス・ベビーシッター税額控除シミュレーター — calc.js のユニットテスト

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

HARNESS_JS = r"""
function __evalStr(jsonStr) {
  var input = JSON.parse(jsonStr);
  return JSON.stringify(KajiCreditCalc.evaluate(input));
}
function __estimateTax(man) {
  return JSON.stringify(KajiCreditCalc.estimateIncomeTax(man));
}
function __const() {
  return JSON.stringify(KajiCreditCalc.CONST);
}
function __salaryDeduction(yen) {
  return KajiCreditCalc.salaryDeductionYen(yen);
}
"""

DEFAULT_INPUT = {
    "period": "target",
    "sameLivelihood": True,
    "hasChildUnder13": True,
    "hasChild13to18": False,
    "hasCareRelative": False,
    "careLiving": "cohabiting",
    "hasDisabilityRelative": False,
    "disabilityLiving": "cohabiting",
    "placeHome": True,
    "notSpecialRelation": True,
    "providerQualified": "unknown",   # yes | unknown | no
    "housekeepingPaidMan": 20,         # 家事支援 20万円
    "sitterPaidMan": 30,               # ベビーシッター 30万円
    "subsidyMan": 0,                   # 補助金・割引券等 0円
    "incomeTaxMan": 20,                # その年分の所得税の額 20万円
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
        return self.interpreter.evaljs(expr)

    def ev(self, **overrides):
        inp = dict(DEFAULT_INPUT)
        inp.update(overrides)
        payload = json.dumps(inp, ensure_ascii=False)
        out = self.js("__evalStr(" + json.dumps(payload, ensure_ascii=False) + ")")
        return json.loads(out)

    def estimate(self, man):
        return json.loads(self.js("__estimateTax(" + json.dumps(man) + ")"))


class TestConstants(CalcTestBase):
    def test_constants(self):
        c = json.loads(self.js("__const()"))
        self.assertEqual(c["START_YEAR"], 2028)
        self.assertEqual(c["END_YEAR"], 2032)
        self.assertEqual(c["START_DATE"], "2028-01-01")
        self.assertEqual(c["END_DATE"], "2032-12-31")
        self.assertEqual(c["CAP_YEN"], 500000)
        self.assertAlmostEqual(c["RATE"], 0.20)
        self.assertEqual(c["MAX_CREDIT_YEN"], 100000)
        self.assertEqual(c["YEARS"], [2028, 2029, 2030, 2031, 2032])
        self.assertEqual(c["SITTER_AGE_LIMIT"], 13)
        self.assertEqual(c["HOUSEKEEPING_AGE_LIMIT"], 19)


class TestPeriod(CalcTestBase):
    """支払い時期の判定（2028-01-01〜2032-12-31の5年、2027年以前は対象外）"""

    def test_target_period(self):
        r = self.ev(period="target")
        self.assertTrue(r["period"]["inPeriod"])
        self.assertEqual(r["amounts"]["countedUsageYen"], 500000)
        self.assertEqual(r["amounts"]["rawCreditYen"], 100000)
        self.assertEqual(r["amounts"]["appliedCreditYen"], 100000)

    def test_before_2028_out_of_period(self):
        r = self.ev(period="before")
        self.assertFalse(r["period"]["inPeriod"])
        self.assertEqual(r["overall"]["status"], "out_of_period")
        self.assertEqual(r["amounts"]["countedUsageYen"], 0)
        self.assertEqual(r["amounts"]["rawCreditYen"], 0)
        self.assertEqual(r["amounts"]["appliedCreditYen"], 0)
        self.assertEqual(r["services"]["housekeeping"]["status"], "not_eligible")
        self.assertEqual(r["services"]["sitter"]["status"], "not_eligible")
        self.assertEqual(r["fiveYear"]["totalAppliedYen"], 0)

    def test_after_2032_out_of_period(self):
        r = self.ev(period="after")
        self.assertFalse(r["period"]["inPeriod"])
        self.assertEqual(r["overall"]["status"], "out_of_period")
        self.assertEqual(r["amounts"]["appliedCreditYen"], 0)

    def test_missing_period_defaults_to_target(self):
        r = self.ev(period=None)
        self.assertTrue(r["period"]["inPeriod"])
        self.assertEqual(r["amounts"]["appliedCreditYen"], 100000)


class TestFamilyEligibility(CalcTestBase):
    """対象親族の要件判定"""

    def test_under13_child_makes_both_eligible(self):
        r = self.ev(hasChildUnder13=True, hasChild13to18=False, providerQualified="yes")
        self.assertTrue(r["services"]["housekeeping"]["eligible"])
        self.assertTrue(r["services"]["sitter"]["eligible"])
        self.assertEqual(r["overall"]["status"], "eligible")

    def test_13to18_child_only_housekeeping(self):
        r = self.ev(hasChildUnder13=False, hasChild13to18=True, providerQualified="yes")
        self.assertTrue(r["services"]["housekeeping"]["eligible"])
        self.assertFalse(r["services"]["sitter"]["eligible"])
        self.assertEqual(r["overall"]["status"], "partial")
        # 家事支援20万円のみ対象 → 20万円 × 20% = 4万円
        self.assertEqual(r["amounts"]["housekeepingPaidYen"], 200000)
        self.assertEqual(r["amounts"]["sitterPaidYen"], 0)
        self.assertEqual(r["amounts"]["excludedSitterYen"], 300000)
        self.assertEqual(r["amounts"]["countedUsageYen"], 200000)
        self.assertEqual(r["amounts"]["rawCreditYen"], 40000)

    def test_no_relative_not_eligible(self):
        r = self.ev(hasChildUnder13=False, hasChild13to18=False, providerQualified="yes")
        self.assertFalse(r["services"]["housekeeping"]["eligible"])
        self.assertFalse(r["services"]["sitter"]["eligible"])
        self.assertEqual(r["overall"]["status"], "not_eligible")
        self.assertEqual(r["amounts"]["appliedCreditYen"], 0)

    def test_care_cohabiting_housekeeping_only(self):
        r = self.ev(hasChildUnder13=False, hasCareRelative=True, careLiving="cohabiting", providerQualified="yes")
        self.assertTrue(r["services"]["housekeeping"]["eligible"])
        self.assertFalse(r["services"]["sitter"]["eligible"])
        self.assertIn("同居する要介護・要支援", r["family"]["housekeepingDetail"])

    def test_care_separate_not_in_facility_housekeeping(self):
        r = self.ev(hasChildUnder13=False, hasCareRelative=True, careLiving="separate", providerQualified="yes")
        self.assertTrue(r["services"]["housekeeping"]["eligible"])
        self.assertIn("別居する要介護・要支援", r["family"]["housekeepingDetail"])

    def test_care_in_facility_not_eligible(self):
        r = self.ev(hasChildUnder13=False, hasCareRelative=True, careLiving="facility", providerQualified="yes")
        self.assertFalse(r["services"]["housekeeping"]["eligible"])
        self.assertEqual(r["overall"]["status"], "not_eligible")
        self.assertIn("介護保険施設等に入所中", r["family"]["housekeepingReason"])

    def test_disability_cohabiting_housekeeping_only(self):
        r = self.ev(hasChildUnder13=False, hasDisabilityRelative=True, disabilityLiving="cohabiting", providerQualified="yes")
        self.assertTrue(r["services"]["housekeeping"]["eligible"])
        self.assertFalse(r["services"]["sitter"]["eligible"])
        self.assertIn("障害のある親族", r["family"]["housekeepingDetail"])

    def test_disability_separate_not_in_facility_housekeeping(self):
        r = self.ev(hasChildUnder13=False, hasDisabilityRelative=True, disabilityLiving="separate", providerQualified="yes")
        self.assertTrue(r["services"]["housekeeping"]["eligible"])
        self.assertIn("別居する障害のある親族", r["family"]["housekeepingDetail"])

    def test_disability_in_facility_not_eligible(self):
        r = self.ev(hasChildUnder13=False, hasDisabilityRelative=True, disabilityLiving="facility", providerQualified="yes")
        self.assertFalse(r["services"]["housekeeping"]["eligible"])
        self.assertEqual(r["overall"]["status"], "not_eligible")

    def test_care_facility_plus_under13_child_still_sitter_and_housekeeping(self):
        # 施設入所中の親族がいても、同居する13歳未満の子がいれば両方対象
        r = self.ev(hasChildUnder13=True, hasCareRelative=True, careLiving="facility", providerQualified="yes")
        self.assertTrue(r["services"]["housekeeping"]["eligible"])
        self.assertTrue(r["services"]["sitter"]["eligible"])

    def test_not_same_livelihood_none_eligible(self):
        r = self.ev(sameLivelihood=False, providerQualified="yes")
        self.assertFalse(r["services"]["housekeeping"]["eligible"])
        self.assertFalse(r["services"]["sitter"]["eligible"])
        self.assertEqual(r["overall"]["status"], "not_eligible")


class TestPlaceAndProvider(CalcTestBase):
    """利用場所・特別の関係・事業者基準"""

    def test_not_home_not_eligible(self):
        r = self.ev(placeHome=False, providerQualified="yes")
        self.assertFalse(r["services"]["housekeeping"]["eligible"])
        self.assertFalse(r["services"]["sitter"]["eligible"])
        self.assertEqual(r["overall"]["status"], "not_eligible")
        self.assertEqual(r["amounts"]["appliedCreditYen"], 0)

    def test_special_relation_not_eligible(self):
        r = self.ev(notSpecialRelation=False, providerQualified="yes")
        self.assertFalse(r["services"]["housekeeping"]["eligible"])
        self.assertFalse(r["services"]["sitter"]["eligible"])
        self.assertEqual(r["overall"]["status"], "not_eligible")

    def test_provider_no_not_eligible(self):
        r = self.ev(providerQualified="no")
        self.assertFalse(r["services"]["housekeeping"]["eligible"])
        self.assertFalse(r["services"]["sitter"]["eligible"])
        self.assertEqual(r["overall"]["status"], "not_eligible")
        self.assertEqual(r["amounts"]["rawCreditYen"], 0)

    def test_provider_unknown_is_conditional(self):
        r = self.ev(providerQualified="unknown")
        self.assertTrue(r["services"]["housekeeping"]["eligible"])
        self.assertTrue(r["services"]["housekeeping"]["conditional"])
        self.assertTrue(r["services"]["sitter"]["conditional"])
        self.assertEqual(r["services"]["housekeeping"]["status"], "conditional")
        self.assertEqual(r["overall"]["status"], "conditional")
        # 条件付きでも金額は計算する
        self.assertEqual(r["amounts"]["appliedCreditYen"], 100000)

    def test_provider_yes_is_eligible(self):
        r = self.ev(providerQualified="yes")
        self.assertEqual(r["overall"]["status"], "eligible")
        self.assertFalse(r["services"]["housekeeping"]["conditional"])

    def test_default_provider_invalid_value_falls_back_to_unknown(self):
        r = self.ev(providerQualified="something")
        self.assertEqual(r["provider"], "unknown")
        self.assertEqual(r["overall"]["status"], "conditional")


class TestAmounts(CalcTestBase):
    """家事支援＋シッターの合算上限50万円・20%・所得税額の上限"""

    def test_default_20_plus_30_equals_max_100k(self):
        r = self.ev(providerQualified="yes")
        a = r["amounts"]
        self.assertEqual(a["netUsageYen"], 500000)
        self.assertEqual(a["housekeepingCountedYen"], 200000)
        self.assertEqual(a["sitterCapYen"], 300000)
        self.assertEqual(a["sitterCountedYen"], 300000)
        self.assertEqual(a["countedUsageYen"], 500000)
        self.assertEqual(a["rawCreditYen"], 100000)
        self.assertEqual(a["appliedCreditYen"], 100000)
        self.assertFalse(a["cappedByTax"])
        self.assertEqual(a["unusedCreditYen"], 0)
        self.assertEqual(a["remainingCapYen"], 0)

    def test_30_plus_40_capped_at_50(self):
        r = self.ev(housekeepingPaidMan=30, sitterPaidMan=40)
        a = r["amounts"]
        self.assertEqual(a["netUsageYen"], 700000)
        self.assertEqual(a["housekeepingCountedYen"], 300000)
        self.assertEqual(a["sitterCapYen"], 200000)
        self.assertEqual(a["sitterCountedYen"], 200000)
        self.assertEqual(a["countedUsageYen"], 500000)
        self.assertEqual(a["rawCreditYen"], 100000)

    def test_housekeeping_60_sitter_10_sitter_cap_zero(self):
        r = self.ev(housekeepingPaidMan=60, sitterPaidMan=10)
        a = r["amounts"]
        self.assertEqual(a["housekeepingCountedYen"], 500000)
        self.assertEqual(a["sitterCapYen"], 0)
        self.assertEqual(a["sitterCountedYen"], 0)
        self.assertEqual(a["countedUsageYen"], 500000)
        self.assertEqual(a["rawCreditYen"], 100000)

    def test_housekeeping_only_20(self):
        r = self.ev(housekeepingPaidMan=20, sitterPaidMan=0)
        self.assertEqual(r["amounts"]["countedUsageYen"], 200000)
        self.assertEqual(r["amounts"]["rawCreditYen"], 40000)

    def test_sitter_only_50(self):
        r = self.ev(housekeepingPaidMan=0, sitterPaidMan=50)
        a = r["amounts"]
        self.assertEqual(a["sitterCapYen"], 500000)
        self.assertEqual(a["sitterCountedYen"], 500000)
        self.assertEqual(a["rawCreditYen"], 100000)

    def test_sitter_only_60_capped(self):
        r = self.ev(housekeepingPaidMan=0, sitterPaidMan=60)
        self.assertEqual(r["amounts"]["countedUsageYen"], 500000)
        self.assertEqual(r["amounts"]["rawCreditYen"], 100000)

    def test_20_plus_20(self):
        r = self.ev(housekeepingPaidMan=20, sitterPaidMan=20)
        self.assertEqual(r["amounts"]["countedUsageYen"], 400000)
        self.assertEqual(r["amounts"]["rawCreditYen"], 80000)

    def test_subsidy_10_deducted(self):
        r = self.ev(housekeepingPaidMan=20, sitterPaidMan=30, subsidyMan=10)
        a = r["amounts"]
        self.assertEqual(a["subsidyToHousekeepingYen"], 100000)
        self.assertEqual(a["subsidyToSitterYen"], 0)
        self.assertEqual(a["housekeepingAfterSubsidyYen"], 100000)
        self.assertEqual(a["sitterAfterSubsidyYen"], 300000)
        self.assertEqual(a["netUsageYen"], 400000)
        self.assertEqual(a["countedUsageYen"], 400000)
        self.assertEqual(a["rawCreditYen"], 80000)

    def test_subsidy_only_on_sitter_when_housekeeping_zero(self):
        r = self.ev(housekeepingPaidMan=0, sitterPaidMan=40, subsidyMan=10)
        a = r["amounts"]
        self.assertEqual(a["subsidyToHousekeepingYen"], 0)
        self.assertEqual(a["subsidyToSitterYen"], 100000)
        self.assertEqual(a["netUsageYen"], 300000)
        self.assertEqual(a["rawCreditYen"], 60000)

    def test_subsidy_exceeds_usage(self):
        r = self.ev(housekeepingPaidMan=10, sitterPaidMan=10, subsidyMan=50)
        a = r["amounts"]
        self.assertEqual(a["netUsageYen"], 0)
        self.assertEqual(a["countedUsageYen"], 0)
        self.assertEqual(a["rawCreditYen"], 0)
        self.assertEqual(a["appliedCreditYen"], 0)
        self.assertEqual(a["subsidyUsedYen"], 200000)
        self.assertEqual(a["subsidyUnusedYen"], 300000)

    def test_subsidy_5_off_housekeeping(self):
        r = self.ev(housekeepingPaidMan=20, sitterPaidMan=30, subsidyMan=5)
        a = r["amounts"]
        self.assertEqual(a["housekeepingAfterSubsidyYen"], 150000)
        self.assertEqual(a["sitterAfterSubsidyYen"], 300000)
        self.assertEqual(a["countedUsageYen"], 450000)
        self.assertEqual(a["rawCreditYen"], 90000)

    def test_subsidy_15_with_housekeeping_60(self):
        r = self.ev(housekeepingPaidMan=60, sitterPaidMan=20, subsidyMan=15)
        a = r["amounts"]
        self.assertEqual(a["housekeepingAfterSubsidyYen"], 450000)
        self.assertEqual(a["sitterAfterSubsidyYen"], 200000)
        self.assertEqual(a["housekeepingCountedYen"], 450000)
        self.assertEqual(a["sitterCapYen"], 50000)
        self.assertEqual(a["sitterCountedYen"], 50000)
        self.assertEqual(a["countedUsageYen"], 500000)
        self.assertEqual(a["rawCreditYen"], 100000)

    def test_total_counted_equals_min_of_net_and_cap(self):
        # 補助金の配分方法によらず 合計 = min(合計利用料 − 補助金, 50万円) になることの確認
        cases = [
            (30, 40, 25, 450000),
            (60, 20, 15, 500000),
            (10, 60, 20, 500000),
            (5, 5, 3, 70000),
            (55, 0, 10, 450000),
            (0, 55, 10, 450000),
        ]
        for hk, st, sub, expected in cases:
            with self.subTest(hk=hk, st=st, sub=sub):
                r = self.ev(housekeepingPaidMan=hk, sitterPaidMan=st, subsidyMan=sub)
                a = r["amounts"]
                self.assertEqual(a["countedUsageYen"], expected)
                self.assertEqual(
                    a["countedUsageYen"],
                    min(max(0, hk * 10000 + st * 10000 - sub * 10000), 500000),
                )

    def test_fractional_amount(self):
        r = self.ev(housekeepingPaidMan=12.3, sitterPaidMan=0)
        self.assertEqual(r["amounts"]["countedUsageYen"], 123000)
        self.assertEqual(r["amounts"]["rawCreditYen"], 24600)

    def test_small_amount(self):
        r = self.ev(housekeepingPaidMan=0.01, sitterPaidMan=0)
        self.assertEqual(r["amounts"]["countedUsageYen"], 100)
        self.assertEqual(r["amounts"]["rawCreditYen"], 20)

    def test_income_tax_cap(self):
        r = self.ev(incomeTaxMan=6)
        a = r["amounts"]
        self.assertTrue(a["incomeTaxProvided"])
        self.assertEqual(a["incomeTaxYen"], 60000)
        self.assertEqual(a["rawCreditYen"], 100000)
        self.assertEqual(a["appliedCreditYen"], 60000)
        self.assertTrue(a["cappedByTax"])
        self.assertEqual(a["unusedCreditYen"], 40000)

    def test_income_tax_zero(self):
        r = self.ev(incomeTaxMan=0)
        a = r["amounts"]
        self.assertEqual(a["appliedCreditYen"], 0)
        self.assertTrue(a["cappedByTax"])
        self.assertEqual(a["unusedCreditYen"], 100000)

    def test_income_tax_exactly_equal(self):
        r = self.ev(incomeTaxMan=10)
        a = r["amounts"]
        self.assertEqual(a["appliedCreditYen"], 100000)
        self.assertFalse(a["cappedByTax"])
        self.assertEqual(a["unusedCreditYen"], 0)

    def test_income_tax_blank_no_cap(self):
        for blank in ("", None):
            with self.subTest(blank=blank):
                r = self.ev(incomeTaxMan=blank)
                a = r["amounts"]
                self.assertFalse(a["incomeTaxProvided"])
                self.assertIsNone(a["incomeTaxYen"])
                self.assertEqual(a["appliedCreditYen"], 100000)
                self.assertFalse(a["cappedByTax"])

    def test_excluded_service_with_subsidy(self):
        # 13〜18歳の子のみ → シッターは対象外。補助金5万円は対象の家事支援20万円から差し引かれる
        r = self.ev(hasChildUnder13=False, hasChild13to18=True, housekeepingPaidMan=20, sitterPaidMan=30, subsidyMan=5)
        a = r["amounts"]
        self.assertEqual(a["housekeepingPaidYen"], 200000)
        self.assertEqual(a["sitterPaidYen"], 0)
        self.assertEqual(a["subsidyToHousekeepingYen"], 50000)
        self.assertEqual(a["countedUsageYen"], 150000)
        self.assertEqual(a["rawCreditYen"], 30000)

    def test_negative_inputs_treated_as_zero(self):
        r = self.ev(housekeepingPaidMan=-10, sitterPaidMan=-5, subsidyMan=-3, incomeTaxMan=-1)
        a = r["amounts"]
        self.assertEqual(a["countedUsageYen"], 0)
        self.assertEqual(a["rawCreditYen"], 0)
        self.assertEqual(a["appliedCreditYen"], 0)


class TestFiveYear(CalcTestBase):
    """5年間（2028〜2032）の節税シミュレーション"""

    def test_default_five_year_max_500k(self):
        r = self.ev(providerQualified="yes")
        fy = r["fiveYear"]
        self.assertEqual([y["year"] for y in fy["years"]], [2028, 2029, 2030, 2031, 2032])
        self.assertEqual([y["reiwa"] for y in fy["years"]],
                         ["令和10年", "令和11年", "令和12年", "令和13年", "令和14年"])
        for i, y in enumerate(fy["years"]):
            self.assertEqual(y["appliedCreditYen"], 100000)
            self.assertEqual(y["cumulativeYen"], 100000 * (i + 1))
        self.assertEqual(fy["totalAppliedYen"], 500000)
        self.assertEqual(fy["totalRawYen"], 500000)
        self.assertEqual(fy["maxTotalYen"], 500000)
        self.assertEqual(fy["percentOfMax"], 100.0)
        self.assertTrue(fy["inPeriod"])

    def test_partial_usage_five_year(self):
        r = self.ev(housekeepingPaidMan=20, sitterPaidMan=0)
        fy = r["fiveYear"]
        self.assertEqual(fy["totalAppliedYen"], 200000)
        self.assertEqual(fy["totalRawYen"], 200000)
        self.assertEqual(fy["percentOfMax"], 40.0)
        self.assertEqual(fy["years"][-1]["cumulativeYen"], 200000)

    def test_capped_by_income_tax_five_year(self):
        r = self.ev(incomeTaxMan=6)
        fy = r["fiveYear"]
        self.assertEqual(fy["totalAppliedYen"], 300000)
        self.assertEqual(fy["totalRawYen"], 500000)
        self.assertEqual(fy["percentOfMax"], 60.0)
        self.assertEqual(fy["years"][0]["cumulativeYen"], 60000)

    def test_out_of_period_five_year_zero(self):
        r = self.ev(period="before")
        fy = r["fiveYear"]
        self.assertEqual(fy["totalAppliedYen"], 0)
        self.assertEqual(fy["percentOfMax"], 0)
        self.assertFalse(fy["inPeriod"])


class TestChecks(CalcTestBase):
    """要件チェックリストの内容"""

    def _by_key(self, r):
        return {c["key"]: c for c in r["checks"]}

    def test_default_checks(self):
        r = self.ev(providerQualified="unknown")
        c = self._by_key(r)
        self.assertEqual(c["period"]["status"], "pass")
        self.assertEqual(c["livelihood"]["status"], "pass")
        self.assertEqual(c["housekeepingRelative"]["status"], "pass")
        self.assertEqual(c["sitterRelative"]["status"], "pass")
        self.assertEqual(c["place"]["status"], "pass")
        self.assertEqual(c["special"]["status"], "pass")
        self.assertEqual(c["provider"]["status"], "warn")
        self.assertIn("未確定", c["provider"]["detail"])
        self.assertEqual(c["taxCap"]["status"], "pass")

    def test_provider_yes_check(self):
        r = self.ev(providerQualified="yes")
        c = self._by_key(r)
        self.assertEqual(c["provider"]["status"], "pass")

    def test_the_before_period_check_fails(self):
        r = self.ev(period="before")
        c = self._by_key(r)
        self.assertEqual(c["period"]["status"], "fail")
        self.assertIn("2027年以前", c["period"]["detail"])

    def test_provider_no_check_fails(self):
        r = self.ev(providerQualified="no")
        c = self._by_key(r)
        self.assertEqual(c["provider"]["status"], "fail")

    def test_capped_check_warns(self):
        r = self.ev(incomeTaxMan=6)
        c = self._by_key(r)
        self.assertEqual(c["taxCap"]["status"], "warn")
        self.assertIn("100,000円", c["taxCap"]["detail"])

    def test_blank_income_tax_check_is_info(self):
        r = self.ev(incomeTaxMan="")
        c = self._by_key(r)
        self.assertEqual(c["taxCap"]["status"], "info")

    def test_excluded_service_notes(self):
        r = self.ev(hasChildUnder13=False, hasChild13to18=True, providerQualified="yes")
        c = self._by_key(r)
        self.assertEqual(c["sitterRelative"]["status"], "fail")
        self.assertEqual(c["excludedSitter"]["status"], "info")
        self.assertIn("300,000円", c["excludedSitter"]["detail"])
        self.assertNotIn("excludedHousekeeping", c)

    def test_failure_details_mention_facility(self):
        r = self.ev(hasChildUnder13=False, hasCareRelative=True, careLiving="facility", providerQualified="yes")
        c = self._by_key(r)
        self.assertEqual(c["housekeepingRelative"]["status"], "fail")
        self.assertIn("介護保険施設等", c["housekeepingRelative"]["detail"])


class TestIncomeTaxEstimate(CalcTestBase):
    """年収→所得税の額（簡易目安）"""

    def test_salary_deduction_2028_rules(self):
        # 令和10年分: 収入×30%+8万円（69万円未満は69万円）〜220万円、上限195万円
        self.assertEqual(self.js("__salaryDeduction(1800000)"), 690000)
        self.assertEqual(self.js("__salaryDeduction(2200000)"), 740000)
        self.assertEqual(self.js("__salaryDeduction(3600000)"), 1160000)
        self.assertEqual(self.js("__salaryDeduction(6600000)"), 1760000)
        self.assertEqual(self.js("__salaryDeduction(8500000)"), 1950000)
        self.assertEqual(self.js("__salaryDeduction(20000000)"), 1950000)

    def test_income_500(self):
        e = self.estimate(500)
        self.assertTrue(e["ok"])
        self.assertEqual(e["salaryDeductionYen"], 1440000)
        self.assertEqual(e["salaryIncomeYen"], 3560000)
        self.assertEqual(e["basicDeductionYen"], 620000)
        self.assertEqual(e["taxableIncomeYen"], 2940000)
        self.assertEqual(e["taxYen"], 196500)

    def test_income_300(self):
        e = self.estimate(300)
        self.assertEqual(e["salaryDeductionYen"], 980000)
        self.assertEqual(e["salaryIncomeYen"], 2020000)
        self.assertEqual(e["taxableIncomeYen"], 1400000)
        self.assertEqual(e["taxYen"], 70000)

    def test_income_200_uses_low_basic_deduction(self):
        e = self.estimate(200)
        self.assertEqual(e["salaryDeductionYen"], 690000)
        self.assertEqual(e["salaryIncomeYen"], 1310000)
        self.assertEqual(e["basicDeductionYen"], 990000)
        self.assertEqual(e["taxableIncomeYen"], 320000)
        self.assertEqual(e["taxYen"], 16000)

    def test_income_100_zero_tax(self):
        e = self.estimate(100)
        self.assertEqual(e["salaryIncomeYen"], 310000)
        self.assertEqual(e["basicDeductionYen"], 990000)
        self.assertEqual(e["taxableIncomeYen"], 0)
        self.assertEqual(e["taxYen"], 0)

    def test_income_190(self):
        e = self.estimate(190)
        self.assertEqual(e["salaryDeductionYen"], 690000)
        self.assertEqual(e["salaryIncomeYen"], 1210000)
        self.assertEqual(e["basicDeductionYen"], 990000)
        self.assertEqual(e["taxableIncomeYen"], 220000)
        self.assertEqual(e["taxYen"], 11000)

    def test_income_220(self):
        e = self.estimate(220)
        self.assertEqual(e["salaryDeductionYen"], 740000)
        self.assertEqual(e["salaryIncomeYen"], 1460000)
        self.assertEqual(e["basicDeductionYen"], 620000)
        self.assertEqual(e["taxableIncomeYen"], 840000)
        self.assertEqual(e["taxYen"], 42000)

    def test_income_600(self):
        e = self.estimate(600)
        self.assertEqual(e["salaryDeductionYen"], 1640000)
        self.assertEqual(e["salaryIncomeYen"], 4360000)
        self.assertEqual(e["taxableIncomeYen"], 3740000)
        self.assertEqual(e["taxYen"], 320500)

    def test_income_1000(self):
        e = self.estimate(1000)
        self.assertEqual(e["salaryDeductionYen"], 1950000)
        self.assertEqual(e["salaryIncomeYen"], 8050000)
        self.assertEqual(e["taxableIncomeYen"], 7430000)
        self.assertEqual(e["taxYen"], 1593000)

    def test_income_1200(self):
        e = self.estimate(1200)
        self.assertEqual(e["salaryIncomeYen"], 10050000)
        self.assertEqual(e["taxableIncomeYen"], 9430000)
        self.assertEqual(e["taxYen"], 1575900)

    def test_income_2500_upper_edge(self):
        e = self.estimate(2500)
        self.assertTrue(e["ok"])
        self.assertEqual(e["salaryIncomeYen"], 23050000)
        self.assertEqual(e["basicDeductionYen"], 620000)
        self.assertEqual(e["taxableIncomeYen"], 22430000)
        self.assertEqual(e["taxYen"], 6176000)

    def test_income_3000_out_of_simple_estimate(self):
        e = self.estimate(3000)
        self.assertFalse(e["ok"])
        self.assertEqual(e["reason"], "high_income")


class TestFormatting(CalcTestBase):
    def test_format_yen(self):
        self.assertEqual(self.js("KajiCreditCalc.formatYen(100000)"), "100,000円")
        self.assertEqual(self.js("KajiCreditCalc.formatYen(0)"), "0円")
        self.assertEqual(self.js("KajiCreditCalc.formatYen(500000)"), "500,000円")


if __name__ == "__main__":
    unittest.main(verbosity=2)
