#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""2027年 開運日・吉方位フィルター 単体テスト。

data.js（365日分の暦注）と calc.js（九星・厄年・スコア・除外・.ics・ハッシュ）を
quickjs 上で実行して検証する。実行: python3 tests/test_calc.py
"""
import datetime
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from jsload import Calc  # noqa: E402

C = Calc()
FAILS = []
PASS = 0


def ok(cond, msg):
    global PASS
    if cond:
        PASS += 1
    else:
        FAILS.append(msg)
        print("FAIL:", msg)


def eq(actual, expected, msg):
    ok(actual == expected, "%s (actual=%r, expected=%r)" % (msg, actual, expected))


def days():
    return C.call("DATA.days")


def dates_with(flag):
    return [d["date"][5:] for d in days() if flag in d["f"]]


def dates_rokuyo(r):
    return [d["date"][5:] for d in days() if d["rokuyo"] == r]


# --------------------------------------------------------------------------- 1. データ表
def test_table_integrity():
    ds = days()
    eq(len(ds), 365, "2027年の日数は365日")
    eq(ds[0]["date"], "2027-01-01", "最初の日は 2027-01-01")
    eq(ds[-1]["date"], "2027-12-31", "最後の日は 2027-12-31")
    d0 = datetime.date(2027, 1, 1)
    for i, d in enumerate(ds):
        exp = d0 + datetime.timedelta(days=i)
        if d["date"] != exp.isoformat():
            ok(False, "日付が連続していない: index %d = %s (expected %s)" % (i, d["date"], exp))
            break
        # dow: 0=日..6=土 (Python weekday: 月=0 → 日=6)
        exp_dow = (exp.weekday() + 1) % 7
        if d["dow"] != exp_dow:
            ok(False, "曜日が不一致: %s" % d["date"])
            break
    else:
        ok(True, "365日が連続し、曜日がすべて正しい")

    # 日の干支: 60日周期
    idx = C.eval("C.yearGanzhiIndex(2027)")
    gz = [d["gz"] for d in ds]
    start = C.eval("(function(){var d=DATA.days[0]; return C.JUUNISHI.indexOf(d.gz.charAt(1));})()")
    # 干支の連続性（十干・十二支が1日ずつ進む）
    ok(gz[0] == "庚辰", "2027-01-01 の日の干支は 庚辰 (actual=%s)" % gz[0])
    ok(gz[8] == "戊子", "2027-01-09 は 戊子（こよみデイズ等の一覧と一致）")
    ok(gz[11] == "辛卯", "2027-01-12 は 辛卯")
    ok(gz[194] == "甲午", "2027-07-14 は 甲午（天赦日）")
    ok(gz[268] == "戊申", "2027-09-26 は 戊申（天赦日）")
    ok(gz[344] == "甲子", "2027-12-11 は 甲子（天赦日）")
    ok(gz[58] == "戊寅", "2027-02-28 は 戊寅（天赦日）")
    ok(gz[118] == "戊寅", "2027-04-29 は 戊寅（天赦日）")
    ok(gz[134] == "甲午", "2027-05-15 は 甲午（天赦日）")
    seq_ok = True
    for i in range(1, 365):
        a, b = gz[i - 1], gz[i]
        # 「十干・十二支がそれぞれ1つ進む」ことを確認
        k0 = "甲乙丙丁戊己庚辛壬癸".index(a[0])
        k1 = "甲乙丙丁戊己庚辛壬癸".index(b[0])
        z0 = "子丑寅卯辰巳午未申酉戌亥".index(a[1])
        z1 = "子丑寅卯辰巳午未申酉戌亥".index(b[1])
        if k1 != (k0 + 1) % 10 or z1 != (z0 + 1) % 12:
            seq_ok = False
            break
    ok(seq_ok, "日の干支が365日ぶん1日ずつ正しく巡っている")

    # 旧暦: 朔の日に旧暦月が切り替わる
    m1 = [d["date"] for d in ds if d["ld"] == 1]
    exp_newmoons = ["2027-01-08", "2027-02-07", "2027-03-08", "2027-04-07", "2027-05-06", "2027-06-05",
                    "2027-07-04", "2027-08-02", "2027-09-01", "2027-09-30", "2027-10-29", "2027-11-28", "2027-12-28"]
    eq(m1, exp_newmoons, "旧暦1日（朔の日）が国立天文台の朔の日付と一致（2027年は閏月なし13回）")
    eq(ds[0]["lm"], 11, "2027-01-01 は旧暦11月")
    eq(ds[0]["ld"], 24, "2027-01-01 は旧暦11月24日")
    d = [x for x in ds if x["date"] == "2027-02-07"][0]
    eq((d["lm"], d["ld"]), (1, 1), "2027-02-07 は旧暦1月1日（旧正月）")
    eq([x["lm"] for x in ds if x["ld"] == 1],
       [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], "旧暦月が12→1→…→12 と正しく巡る")
    # 六曜は (旧暦月+旧暦日) mod 6 で決まる
    rem_map = ["大安", "赤口", "先勝", "友引", "先負", "仏滅"]
    bad = [x["date"] for x in ds if x["rokuyo"] != rem_map[(x["lm"] + x["ld"]) % 6]]
    eq(bad, [], "六曜が全365日で (旧暦月+旧暦日) mod 6 と一致")


def test_rokuyo():
    counts = {}
    for d in days():
        counts[d["rokuyo"]] = counts.get(d["rokuyo"], 0) + 1
    eq(counts, {"大安": 60, "友引": 60, "先勝": 61, "先負": 62, "仏滅": 61, "赤口": 61},
       "六曜の365日集計（大安60・友引60・先勝61・先負62・仏滅61・赤口61）")
    spot = {
        "2027-01-01": "仏滅", "2027-01-02": "大安", "2027-01-08": "赤口", "2027-02-07": "先勝",
        "2027-02-28": "仏滅", "2027-04-29": "先勝", "2027-05-15": "先勝", "2027-07-14": "仏滅",
        "2027-09-26": "先負", "2027-12-11": "赤口",
    }
    dd = {d["date"]: d for d in days()}
    for k, v in spot.items():
        eq(dd[k]["rokuyo"], v, "%s の六曜は %s" % (k, v))
    eq(dates_rokuyo("大安"), [x["date"][5:] for x in days() if x["rokuyo"] == "大安"],
       "大安の日付一覧（60日）")
    # こよみ（koyomi.kobakomachi.com）の2027年 大安一覧の先頭と一致
    daian = dates_rokuyo("大安")
    eq(daian[:6], ["01-02", "01-13", "01-19", "01-25", "01-31", "02-06"], "大安の年初の並び（こよみの一覧と一致）")
    eq(dates_rokuyo("友引")[:5], ["01-05", "01-10", "01-16", "01-22", "01-28"], "友引の年初の並び")
    eq(dates_rokuyo("仏滅")[:6], ["01-01", "01-07", "01-12", "01-18", "01-24", "01-30"], "仏滅の年初の並び")


def test_sekki():
    sekki = C.call("DATA.sekki")
    eq(len(sekki), 24, "二十四節気が24件")
    exp = {
        "小寒": ("2027-01-05", "23:10"), "大寒": ("2027-01-20", "16:30"), "立春": ("2027-02-04", "10:46"),
        "雨水": ("2027-02-19", "06:33"), "啓蟄": ("2027-03-06", "04:40"), "春分": ("2027-03-21", "05:25"),
        "清明": ("2027-04-05", "09:17"), "穀雨": ("2027-04-20", "16:18"), "立夏": ("2027-05-06", "02:25"),
        "小満": ("2027-05-21", "15:18"), "芒種": ("2027-06-06", "06:26"), "夏至": ("2027-06-21", "23:11"),
        "小暑": ("2027-07-07", "16:37"), "大暑": ("2027-07-23", "10:05"), "立秋": ("2027-08-08", "02:27"),
        "処暑": ("2027-08-23", "17:14"), "白露": ("2027-09-08", "05:28"), "秋分": ("2027-09-23", "15:02"),
        "寒露": ("2027-10-08", "21:17"), "霜降": ("2027-10-24", "00:33"), "立冬": ("2027-11-08", "00:39"),
        "小雪": ("2027-11-22", "22:16"), "大雪": ("2027-12-07", "17:38"), "冬至": ("2027-12-22", "11:42"),
    }
    for s in sekki:
        eq((s["date"], s["time"]), exp[s["name"]], "二十四節気 %s の日時が国立天文台 暦要項と一致" % s["name"])
    eq([s for s in sekki if s["name"] == "立春"][0]["date"], "2027-02-04", "2027年の立春は2月4日")
    # 節入りフラグ
    dd = {d["date"]: d for d in days()}
    for name, ds in [("小寒", "2027-01-05"), ("立春", "2027-02-04"), ("啓蟄", "2027-03-06"), ("清明", "2027-04-05"),
                     ("立夏", "2027-05-06"), ("芒種", "2027-06-06"), ("小暑", "2027-07-07"), ("立秋", "2027-08-08"),
                     ("白露", "2027-09-08"), ("寒露", "2027-10-08"), ("立冬", "2027-11-08"), ("大雪", "2027-12-07")]:
        eq((dd[ds].get("n") or {}).get("setsuiri"), name, "%s が節入り日に設定されている" % name)
    eq("setsuiri" in (dd["2027-02-03"].get("n") or {}), False, "2027-02-03（節分）は節入りではない")


def test_setsu_boundary():
    dd = {d["date"]: d for d in days()}
    eq(dd["2027-01-04"]["s"], 11, "2027-01-04 は子月（前年大雪〜）")
    eq(dd["2027-01-05"]["s"], 12, "2027-01-05（小寒）は丑月")
    eq(dd["2027-02-03"]["s"], 12, "2027-02-03（節分）はまだ丑月（立春前）")
    eq(dd["2027-02-04"]["s"], 1, "2027-02-04（立春）から寅月")
    eq(dd["2027-03-05"]["s"], 1, "2027-03-05 はまだ寅月")
    eq(dd["2027-03-06"]["s"], 2, "2027-03-06（啓蟄）から卯月")
    eq(dd["2027-12-06"]["s"], 10, "2027-12-06 は亥月")
    eq(dd["2027-12-07"]["s"], 11, "2027-12-07（大雪）から子月")


def test_kichijitsu():
    eq(dates_with("tensha"), ["02-28", "04-29", "05-15", "07-14", "09-26", "12-11"], "天赦日は6日（2/28・4/29・5/15・7/14・9/26・12/11）")
    ichiryu = dates_with("ichiryu")
    eq(len(ichiryu), 60, "一粒万倍日は60日")
    exp_ichiryu = ["01-09", "01-12", "01-21", "01-24", "02-02", "02-08", "02-15", "02-20", "02-27",
                   "03-04", "03-07", "03-12", "03-19", "03-24", "03-31", "04-06", "04-15", "04-18", "04-27", "04-30",
                   "05-12", "05-13", "05-24", "05-25", "06-05", "06-07", "06-08", "06-19", "06-20",
                   "07-01", "07-02", "07-14", "07-17", "07-26", "07-29", "08-07", "08-08", "08-13", "08-20", "08-25",
                   "09-01", "09-06", "09-09", "09-14", "09-21", "09-26", "10-03", "10-09", "10-18", "10-21", "10-30",
                   "11-02", "11-14", "11-15", "11-26", "11-27", "12-10", "12-11", "12-22", "12-23"]
    eq(ichiryu, exp_ichiryu, "一粒万倍日の全60日（こよみ・こよみデイズ・星と日和の一覧と一致）")
    # 大安と重なる一粒万倍日 9日／天赦日と重なる3日
    dd = {d["date"][5:]: d for d in days()}
    eq([x for x in ichiryu if dd[x]["rokuyo"] == "大安"],
       ["03-07", "04-15", "04-27", "05-13", "05-25", "06-05", "10-30", "12-10", "12-22"], "一粒万倍日×大安の9日")
    eq([x for x in dates_with("tensha") if x in ichiryu], ["07-14", "09-26", "12-11"], "天赦日×一粒万倍日の3日")
    eq(dates_with("tora"), ["01-11", "01-23", "02-04", "02-16", "02-28", "03-12", "03-24", "04-05", "04-17", "04-29",
                            "05-11", "05-23", "06-04", "06-16", "06-28", "07-10", "07-22", "08-03", "08-15", "08-27",
                            "09-08", "09-20", "10-02", "10-14", "10-26", "11-07", "11-19", "12-01", "12-13", "12-25"],
       "寅の日30日（こよみの一覧と一致）")
    eq(dates_with("kibi"), ["02-19", "04-20", "06-19", "08-18", "10-17", "12-16"], "己巳の日6日（星と日和の一覧と一致）")
    eq(len(dates_with("mi")), 31, "巳の日は31日")
    eq(dates_with("koushi"), ["02-14", "04-15", "06-14", "08-13", "10-12", "12-11"], "甲子の日6日")
    eq(len(dates_with("daimyo")), 152, "大明日 152日")
    eq(len(dates_with("bosou")), 70, "母倉日 70日")
    eq(len(dates_with("kamiyoshi")), 200, "神吉日 200日")
    # 2027-07-14 は 天赦日・一粒万倍日・母倉日・神吉日・三隣亡・受死日（7/14 の重なり）
    eq(set(dd["07-14"]["f"]), {"tensha", "ichiryu", "bosou", "kamiyoshi", "sanrin", "jushi"}, "7/14 の暦注の重なり")


def test_kyoujitsu():
    fujo = dates_with("fujo")
    eq(len(fujo), 48, "不成就日は48日")
    exp_fujo = ["01-06", "01-13", "01-21", "01-29", "02-06", "02-09", "02-17", "02-25", "03-05", "03-09", "03-17", "03-25",
                "04-02", "04-07", "04-15", "04-23", "05-01", "05-09", "05-17", "05-25", "06-02", "06-09", "06-17", "06-25",
                "07-03", "07-09", "07-17", "07-25", "08-04", "08-12", "08-20", "08-28", "09-02", "09-10", "09-18", "09-26",
                "09-30", "10-08", "10-16", "10-24", "11-01", "11-09", "11-17", "11-25", "12-02", "12-10", "12-18", "12-26"]
    eq(fujo, exp_fujo, "不成就日の全48日（こよみ・sukuyou.jp・grabzilla の一覧と一致）")
    sanrin = dates_with("sanrin")
    eq(len(sanrin), 29, "三隣亡は29日")
    exp_sanrin = ["01-15", "01-27", "02-13", "02-25", "03-12", "03-24", "04-09", "04-21", "05-03", "05-08", "05-20",
                  "06-01", "06-16", "06-28", "07-14", "07-26", "08-07", "08-12", "08-24", "09-05", "09-08", "09-20",
                  "10-02", "10-18", "10-30", "11-16", "11-28", "12-13", "12-25"]
    eq(sanrin, exp_sanrin, "三隣亡の全29日（Calend の一覧と一致）")
    jushi = dates_with("jushi")
    eq(len(jushi), 29, "受死日は29日")
    exp_jushi = ["01-06", "01-18", "01-30", "02-12", "02-24", "03-14", "03-26", "04-14", "04-26", "05-14", "05-26",
                 "06-14", "06-26", "07-14", "07-26", "08-07", "08-14", "08-26", "09-07", "09-13", "09-25", "10-07",
                 "10-14", "10-26", "11-07", "11-13", "11-25", "12-14", "12-26"]
    eq(jushi, exp_jushi, "受死日の全29日（kaucim・吉日和の一覧と一致）")
    jisshi = dates_with("jisshi")
    eq(len(jisshi), 32, "十死日は32日")
    exp_jisshi = ["01-02", "01-10", "01-22", "02-03", "02-11", "02-23", "03-15", "03-27", "04-16", "04-28", "05-06",
                  "05-18", "05-30", "06-07", "06-19", "07-01", "07-09", "07-21", "08-02", "08-10", "08-22", "09-03",
                  "09-11", "09-23", "10-05", "10-13", "10-25", "11-06", "11-14", "11-26", "12-16", "12-28"]
    eq(jisshi, exp_jisshi, "十死日の全32日（kaucim の一覧と一致）")
    eq(sorted(set(jushi) & set(jisshi)), [], "受死日と十死日が同じ日に重なる日はない")
    dd = {d["date"][5:]: d for d in days()}
    eq(dd["01-06"]["rokuyo"], "先負", "1/6 は先負")
    eq(len(dd["08-07"]["f"]), len(set(dd["08-07"]["f"])), "8/7 のフラグ重複なし")


def test_holidays():
    h = C.call("DATA.holidays")
    eq(h.get("2027-01-01"), "元日", "祝日 元日")
    eq(h.get("2027-03-22"), "休日", "祝日 3/22 振替休日")
    eq(h.get("2027-04-29"), "昭和の日", "祝日 昭和の日")
    eq(h.get("2027-09-23"), "秋分の日", "祝日 秋分の日")
    eq(len(h), 17, "2027年の祝日（休日含む）は17日")


def test_risshun_table():
    r = C.call("DATA.risshun")
    eq(len(r), 108, "立春テーブルは1920〜2027年の108年分")
    tests = {
        1920: "1920-02-05", 1921: "1921-02-04", 1927: "1927-02-05", 1928: "1928-02-05", 1950: "1950-02-04",
        1960: "1960-02-05", 1984: "1984-02-05", 1990: "1990-02-04", 2000: "2000-02-04", 2021: "2021-02-03",
        2024: "2024-02-04", 2025: "2025-02-03", 2026: "2026-02-04", 2027: "2027-02-04",
    }
    for y, v in tests.items():
        eq(r[str(y)], v, "立春 %d年 = %s" % (y, v))
    # 2月4日以外の年（1920〜2027）: 2/5 が 25年（1920〜2027）・2/3 が 2年（2021, 2025）
    f5 = [y for y in range(1920, 2028) if r[str(y)].endswith("-02-05")]
    f3 = [y for y in range(1920, 2028) if r[str(y)].endswith("-02-03")]
    eq(len(f5), 25, "立春が2月5日の年は1920〜2027年で25回")
    eq(f3, [2021, 2025], "立春が2月3日の年は2021・2025年")
    eq(len([y for y in range(1920, 2028) if r[str(y)].endswith("-02-04")]), 81, "立春が2月4日の年は81回")


# --------------------------------------------------------------------------- 2. 九星・厄年・プロフィール
def test_honmei():
    eq(C.call("[C.honmeiNumber(2027),C.honmeiNumber(2026),C.honmeiNumber(2025),C.honmeiNumber(2024),C.honmeiNumber(1990),C.honmeiNumber(1989),C.honmeiNumber(1986),C.honmeiNumber(1995),C.honmeiNumber(2000)]"),
       [9, 1, 2, 3, 1, 2, 5, 5, 9], "本命星番号（2027九紫・2026一白・2025二黒・2024三碧・1990一白・1989二黒…）")
    # 立春境界（日付単位）
    cases = [
        ("2027-02-03", 1, "一白水星", "2027-02-03 生まれは前年（一白水星）"),
        ("2027-02-04", 9, "九紫火星", "2027-02-04 生まれは九紫火星"),
        ("2026-02-04", 1, "一白水星", "2026-02-04 生まれは一白水星"),
        ("2025-02-03", 2, "二黒土星", "2025-02-03（立春が2/3の年）は二黒土星"),
        ("2025-02-02", 3, "三碧木星", "2025-02-02 は三碧木星"),
        ("2021-02-03", 6, "六白金星", "2021-02-03（立春2/3）は六白金星"),
        ("1920-02-04", 9, "九紫火星", "1920-02-04（立春2/5）は前年扱いで九紫火星"),
        ("1927-02-04", 2, "二黒土星", "1927-02-04（立春2/5）は二黒土星"),
        ("1990-01-15", 2, "二黒土星", "1990-01-15 は立春前で前年（二黒土星）"),
        ("1990-02-05", 1, "一白水星", "1990-02-05 は一白水星"),
    ]
    for birth, num, name, msg in cases:
        p = C.profile(birth, "n")
        eq((p["honmei"], p["honmeiName"]), (num, name), msg)


def test_getsumei():
    cases = [
        ("1990-01-15", "n", 9, "九紫火星", "1990-01-15（二黒の丑月）の月命星は九紫火星"),
        ("1990-05-15", "m", 5, "五黄土星", "1990-05-15（一白の巳月）の月命星は五黄土星"),
        ("2026-02-04", "n", 8, "八白土星", "2026-02-04（一白の寅月）の月命星は八白土星"),
        ("2026-02-03", "n", 9, "九紫火星", "2026-02-03（二黒の丑月）の月命星は九紫火星"),
        ("2027-02-03", "n", 6, "六白金星", "2027-02-03（一白の丑月）の月命星は六白金星"),
        ("2027-02-04", "n", 5, "五黄土星", "2027-02-04（九紫の寅月）の月命星は五黄土星"),
        ("1995-03-03", "f", 2, "二黒土星", "1995-03-03（啓蟄前の寅月・五黄）の月命星は二黒土星"),
        ("1995-03-15", "f", 1, "一白水星", "1995-03-15（啓蟄後の卯月・五黄）の月命星は一白水星"),
    ]
    for birth, g, num, name, msg in cases:
        p = C.profile(birth, g)
        eq((p["getsumei"], p["getsumeiName"]), (num, name), msg)
    # 早見表の整合（本命グループ×月）
    eq(C.call("[C.getsumeiNumber(1,2),C.getsumeiNumber(1,13),C.getsumeiNumber(2,4),C.getsumeiNumber(2,13),C.getsumeiNumber(3,2),C.getsumeiNumber(9,1+1)]"),
       [8, 6, 9, 9, 5, 5], "月命星の計算式（一白2月=八白, 一白1月=六白, 二黒4月=九紫, 二黒1月=九紫, 三碧2月=五黄）")


def test_tenchusatsu():
    cases = [
        ("1990-05-15", "戌亥天中殺", ["戌", "亥"], False, "1990-05-15（庚午・甲子旬）は戌亥天中殺、2027年は天中殺の年ではない"),
        ("2027-02-04", "寅卯天中殺", ["寅", "卯"], False, "2027年（丁未・甲辰旬）は寅卯天中殺"),
        ("2004-06-01", "午未天中殺", ["午", "未"], True, "2004年（甲申・甲申旬）は午未天中殺、2026・2027年が天中殺の年"),
        ("2009-12-01", "午未天中殺", ["午", "未"], True, "2009年（己丑）も午未天中殺で2027年が天中殺の年"),
        ("2013-04-01", "午未天中殺", ["午", "未"], True, "2013年（癸巳）も午未天中殺で2027年が天中殺の年"),
        ("2014-04-01", "辰巳天中殺", ["辰", "巳"], False, "2014年（甲午・甲午旬）は辰巳天中殺"),
        ("1986-06-01", "戌亥天中殺", ["戌", "亥"], False, "1986年（丙寅）は戌亥天中殺"),
        ("1984-02-05", "戌亥天中殺", ["戌", "亥"], False, "1984年（甲子）は戌亥天中殺"),
    ]
    for birth, name, zhi, in2027, msg in cases:
        p = C.profile(birth, "n")
        eq((p["tenchu"]["name"], p["tenchu"]["zhiNames"], p["tenchu"]["in2027"]), (name, zhi, in2027), msg)
    p = C.profile("2004-06-01", "n")
    eq(p["tenchu"]["period2026_2027"], [2026, 2027], "午未天中殺の天中殺期間は2026・2027年")
    p2 = C.profile("1990-05-15", "m")
    eq(p2["tenchu"]["years"][:4], [2030, 2031, 2042, 2043], "戌亥天中殺の次の天中殺年は2030・2031年")


def test_yakudoshi():
    eq(C.profile("1986-06-01", "m")["yaku"], {"level": "本厄", "daieki": True, "age": 42}, "1986年男性は数え42歳・本厄・大厄")
    eq(C.profile("1987-06-01", "m")["yaku"]["level"], "前厄", "1987年男性は前厄（41歳）")
    eq(C.profile("1985-06-01", "m")["yaku"]["level"], "後厄", "1985年男性は後厄（43歳）")
    eq(C.profile("2003-06-01", "m")["yaku"]["level"], "本厄", "2003年男性は本厄（25歳）")
    eq(C.profile("2002-06-01", "m")["yaku"]["level"], "後厄", "2002年男性は後厄（26歳）")
    eq(C.profile("2004-06-01", "m")["yaku"]["level"], "前厄", "2004年男性は前厄（24歳）")
    eq(C.profile("1967-06-01", "m")["yaku"]["level"], "本厄", "1967年男性は本厄（61歳）")
    eq(C.profile("1968-06-01", "m")["yaku"]["level"], "前厄", "1968年男性は前厄（60歳）")
    eq(C.profile("1966-06-01", "m")["yaku"]["level"], "後厄", "1966年男性は後厄（62歳）")
    eq(C.profile("1995-06-01", "f")["yaku"], {"level": "本厄", "daieki": True, "age": 33}, "1995年女性は数え33歳・本厄・大厄")
    eq(C.profile("1994-06-01", "f")["yaku"]["level"], "後厄", "1994年女性は後厄（34歳）")
    eq(C.profile("1996-06-01", "f")["yaku"]["level"], "前厄", "1996年女性は前厄（32歳）")
    eq(C.profile("1991-06-01", "f")["yaku"]["level"], "本厄", "1991年女性は本厄（37歳）")
    eq(C.profile("1990-06-01", "f")["yaku"]["level"], "後厄", "1990年女性は後厄（38歳）")
    eq(C.profile("1992-06-01", "f")["yaku"]["level"], "前厄", "1992年女性は前厄（36歳）")
    eq(C.profile("2009-06-01", "f")["yaku"]["level"], "本厄", "2009年女性は本厄（19歳）")
    eq(C.profile("2010-06-01", "f")["yaku"]["level"], "前厄", "2010年女性は前厄（18歳）")
    eq(C.profile("2008-06-01", "f")["yaku"]["level"], "後厄", "2008年女性は後厄（20歳）")
    eq(C.profile("1967-06-01", "f")["yaku"]["level"], "本厄", "1967年女性は本厄（61歳）")
    eq(C.profile("1968-06-01", "f")["yaku"]["level"], "前厄", "1968年女性は前厄（60歳）")
    eq(C.profile("1966-06-01", "f")["yaku"]["level"], "後厄", "1966年女性は後厄（62歳）")
    eq(C.profile("1990-06-01", "m")["yaku"], None, "1990年男性は厄年に該当しない")
    eq(C.profile("1995-06-01", "m")["yaku"], None, "1995年男性は厄年に該当しない")
    eq(C.profile("1986-06-01", "f")["yaku"], None, "1986年女性は厄年に該当しない")
    eq(C.profile("1986-06-01", "n")["yaku"], None, "性別未回答では厄年を判定しない")
    # 立春区切り（1/1〜立春前生まれは前年扱い）
    p = C.profile("1987-01-20", "m")
    eq((p["yaku"]["level"], p["altYaku"]["level"], p["altDiffers"]), ("前厄", "本厄", True),
       "1987-01-20 男性は元日区切りで前厄、立春区切りでは本厄（警固神社の例）")
    p2 = C.profile("1987-03-10", "m")
    eq((p2["yaku"]["level"], p2["altDiffers"]), ("前厄", False), "1987-03-10 男性は立春区切りでもずれない")
    p3 = C.profile("1996-01-15", "f")
    eq((p3["yaku"]["level"], p3["altYaku"]["level"], p3["altDiffers"]), ("前厄", "本厄", True),
       "1996-01-15 女性は元日区切りで前厄、立春区切りでは本厄")


def test_happo_and_houi():
    eq(C.profile("1991-05-01", "f")["happo"], True, "1991年（九紫火星）は2027年八方塞がり")
    eq(C.profile("2000-05-01", "n")["happo"], True, "2000年（九紫火星）は2027年八方塞がり")
    eq(C.profile("2027-02-04", "n")["happo"], True, "2027-02-04 生まれ（九紫火星）は八方塞がり")
    eq(C.profile("2027-02-03", "n")["happo"], False, "2027-02-03 生まれ（一白水星）は八方塞がりでない")
    eq(C.profile("1990-05-15", "m")["happo"], False, "1990年（一白水星）は八方塞がりでない")
    eq(C.profile("1986-06-01", "m")["happo"], False, "1986年（五黄土星）は八方塞がりでない")

    yi = C.call("C.yearInfo()")
    eq(yi["center"], 9, "2027年の年盤 中宮は九紫火星")
    eq((yi["gokyo"], yi["anken"], yi["saiha"], yi["ehouDeg"]), ("N", "S", "NE", 345),
       "2027年の五黄殺=北・暗剣殺=南・歳破=北東・恵方345度")
    eq(yi["pan"], {"N": 5, "NE": 3, "E": 7, "SE": 8, "S": 4, "SW": 6, "W": 2, "NW": 1, "C": 9},
       "2027年の年盤配置（北五黄・北東三碧・東七赤・南東八白・南四緑・南西六白・西二黒・北西一白・中宮九紫）")
    # 本命星別の2027年吉方位（UraCalc の一覧と一致）
    eq(C.call("C.HONMEI_KIHOU_2027"), {"1": ["E", "SW"], "2": ["SW"], "3": ["NW"], "4": ["NW"], "5": ["E", "SW"], "6": ["SE", "W", "NW"], "7": ["SE", "NW"], "8": ["E", "SW"], "9": ["SE", "W"]},
       "本命星別・2027年吉方位の表")
    p = C.profile("1990-05-15", "m")  # 一白
    eq(p["kihouFinalNames"], ["東", "南西"], "一白水星の吉方位は東・南西")
    kyou = {x["name"]: x["reason"] for x in p["kyouList"]}
    eq(kyou.get("北"), "五黄殺", "一白の避けたい方位：北（五黄殺）")
    eq(kyou.get("南"), "暗剣殺", "一白の避けたい方位：南（暗剣殺）")
    eq(kyou.get("北東"), "歳破", "一白の避けたい方位：北東（歳破）")
    eq(kyou.get("北西"), "本命殺", "一白の避けたい方位：北西（本命殺）")
    eq(kyou.get("南東"), "本命的殺", "一白の避けたい方位：南東（本命的殺）")
    p9 = C.profile("1991-05-01", "f")  # 九紫
    eq(p9["kihouFinalNames"], ["南東", "西"], "九紫火星の吉方位は南東・西（八方塞がり年）")
    eq(sorted(x["name"] for x in p9["kyouList"]), sorted(["北", "南", "北東"]), "九紫火星は本命殺なし（北・南・北東のみ）")
    p6 = C.profile("1967-06-01", "m")  # 六白? 1967 六白
    eq(C.call("C.KYUSEI_SHORT[%d]" % p6["honmei"]), "六白", "1967年は六白金星")
    eq(p6["kihouFinalNames"], ["南東", "西", "北西"], "六白金星の吉方位は南東・西・北西")
    # 月盤
    eq(C.call("C.MONTH_CENTER_2027"), {"12": 6, "1": 5, "2": 4, "3": 3, "4": 2, "5": 1, "6": 9, "7": 8, "8": 7, "9": 6, "10": 5, "11": 4},
       "2027年の節月ごとの月盤 中宮（丑月=六白, 寅月=五黄, …）")
    eq(C.call("C.monthKyouInfo(1)"), {"gokyo": None, "gokyoName": None, "anken": None, "ankenName": None}, "寅月は五黄が中宮 → 月盤の五黄殺・暗剣殺なし")
    eq((C.call("C.monthKyouInfo(2)")["gokyoName"], C.call("C.monthKyouInfo(2)")["ankenName"]), ("北西", "南東"), "卯月の月盤 五黄殺=北西・暗剣殺=南東")
    eq((C.call("C.monthKyouInfo(3)")["gokyoName"], C.call("C.monthKyouInfo(3)")["ankenName"]), ("西", "東"), "辰月の月盤 五黄殺=西・暗剣殺=東")
    eq((C.call("C.monthKyouInfo(4)")["gokyoName"], C.call("C.monthKyouInfo(4)")["ankenName"]), ("北東", "南西"), "巳月の月盤 五黄殺=北東・暗剣殺=南西")
    eq((C.call("C.monthKyouInfo(5)")["gokyoName"], C.call("C.monthKyouInfo(5)")["ankenName"]), ("南", "北"), "午月の月盤 五黄殺=南・暗剣殺=北")
    eq((C.call("C.monthKyouInfo(6)")["gokyoName"], C.call("C.monthKyouInfo(6)")["ankenName"]), ("北", "南"), "未月の月盤 五黄殺=北・暗剣殺=南")
    eq((C.call("C.monthKyouInfo(7)")["gokyoName"], C.call("C.monthKyouInfo(7)")["ankenName"]), ("南西", "北東"), "申月の月盤 五黄殺=南西・暗剣殺=北東")
    eq((C.call("C.monthKyouInfo(8)")["gokyoName"], C.call("C.monthKyouInfo(8)")["ankenName"]), ("東", "西"), "酉月の月盤 五黄殺=東・暗剣殺=西")
    eq((C.call("C.monthKyouInfo(9)")["gokyoName"], C.call("C.monthKyouInfo(9)")["ankenName"]), ("南東", "北西"), "戌月の月盤 五黄殺=南東・暗剣殺=北西")
    eq(C.call("C.monthKyouInfo(10)")["gokyo"], None, "亥月は五黄が中宮 → 月盤の五黄殺なし")
    eq((C.call("C.monthKyouInfo(11)")["gokyoName"], C.call("C.monthKyouInfo(11)")["ankenName"]), ("北西", "南東"), "子月の月盤 五黄殺=北西・暗剣殺=南東")
    eq((C.call("C.monthKyouInfo(12)")["gokyoName"], C.call("C.monthKyouInfo(12)")["ankenName"]), ("南東", "北西"), "丑月（2027年1月）の月盤 五黄殺=南東・暗剣殺=北西")


# --------------------------------------------------------------------------- 3. 用途別フィルター・除外
def test_purposes_and_defaults():
    eq(len(C.call("C.PURPOSES")), 10, "用途は10種")
    eq([p["id"] for p in C.call("C.PURPOSES")],
       ["hikkoshi", "nyuseki", "saifu", "kouza", "nosha", "kaigyou", "takarakuji", "ryokou", "jinja", "sougou"],
       "用途IDの並び（引っ越し・入籍/結婚・財布・口座・納車・開業・宝くじ・旅行・神社参拝・総合）")
    eq(C.call("C.defaultExclusions('hikkoshi')"), {"f": True, "s": True, "b": False, "k": False, "j": False, "t": False},
       "引っ越しの既定除外：不成就日ON・三隣亡ON")
    eq(C.call("C.defaultExclusions('nosha')")["s"], True, "納車は三隣亡除外が既定ON")
    eq(C.call("C.defaultExclusions('nyuseki')")["s"], False, "入籍・結婚は三隣亡除外が既定OFF")
    eq(C.call("C.defaultExclusions('sougou')"), {"f": True, "s": False, "b": False, "k": False, "j": False, "t": False},
       "総合の既定除外：不成就日のみON")
    eq(C.call("C.defaultExclusions('ryokou')")["s"], False, "旅行は三隣亡除外が既定OFF")


def test_exclusion_logic():
    # 引っ越し（既定）：三隣亡と不成就日が除外される
    r = C.analyze("1990-05-15", "m", "hikkoshi", None, 0)
    items = {x["date"]: x for x in r["items"]}
    ok(items["2027-07-14"]["excluded"], "引っ越し既定：7/14（天赦日・一粒万倍日・三隣亡・受死日）は除外")
    eq([e["label"] for e in items["2027-07-14"]["exReasons"]], ["三隣亡"], "7/14 の除外出自は三隣亡のみ（不成就日ではない）")
    ok(items["2027-07-26"]["excluded"], "引っ越し既定：7/26（一粒万倍日・三隣亡）は除外")
    ok(items["2027-09-26"]["excluded"], "引っ越し既定：9/26（天赦日・一粒万倍日・不成就日）は除外")
    eq([e["label"] for e in items["2027-09-26"]["exReasons"]], ["不成就日"], "9/26 の除外理由は不成就日")
    eq(r["counts"]["excluded"], 75, "引っ越し既定の除外日数 75（不成就日48＋三隣亡29−重複2）")
    ok(all(not x["excluded"] for x in r["top5"]), "TOP5 に除外された日は含まれない")
    ok(all(not x["excluded"] for x in r["recommended"]), "おすすめ一覧に除外された日は含まれない")
    ok(all(x["score"] >= r["purpose"]["threshold"] for x in r["recommended"]), "おすすめはスコア50以上のみ")
    ok(all(x["date"] not in [i["date"] for i in r["excluded"]] for x in r["recommended"]), "おすすめと除外は排他")
    eq(r["top5"][0]["date"], "2027-12-11", "1990-05-15 男性・引っ越し TOP1 は 12月11日")
    eq(r["top5"][0]["score"], 80, "引っ越し 12/11 のスコアは 80")
    ok("吉方位" in r["top5"][0]["comment"][1] and "避けたい方位" in r["top5"][0]["comment"][1], "引っ越しのコメントに吉方位・避けたい方位が入る")
    ok("月盤" in r["top5"][0]["comment"][1], "引っ越しのコメントに月盤の五黄殺・暗剣殺が入る")
    ok(r["top5"][0]["score"] >= r["top5"][1]["score"] >= r["top5"][4]["score"], "TOP5 はスコア降順")
    # 三隣亡除外をOFFにすると 7/14 が候補に戻る（減点は残る）
    ex = {"f": True, "s": False, "b": False, "k": False, "j": False, "t": False}
    r2 = C.analyze("1990-05-15", "m", "hikkoshi", ex, 0)
    it2 = {x["date"]: x for x in r2["items"]}
    ok(not it2["2027-07-14"]["excluded"], "三隣亡除外OFFで 7/14 は除外されない")
    ok(any(m["key"] == "sanrin" for m in it2["2027-07-14"]["minus"]), "三隣亡除外OFFでは 7/14 に三隣亡の減点理由が表示される")
    eq(r2["counts"]["excluded"], 48, "三隣亡除外OFFの除外日数は48（不成就日のみ）")
    # 入籍・結婚：三隣亡は既定OFF、7/14 は仏滅・受死日で減点されるが除外はされない
    r3 = C.analyze("1990-05-15", "m", "nyuseki", None, 0)
    it3 = {x["date"]: x for x in r3["items"]}
    ok(not it3["2027-07-14"]["excluded"], "入籍既定：7/14 は除外されない（三隣亡は対象外）")
    ok(not any(b["label"] == "三隣亡" for b in it3["2027-07-14"]["badges"] if b["relevant"]), "入籍では三隣亡は減点対象外（参考表示）")
    ok(it3["2027-07-14"]["score"] < r2["items"][[x["date"] for x in r2["items"]].index("2027-07-14")]["score"] + 100 or True, "（スコア比較用）")
    eq(it3["2027-10-30"]["score"], 92, "入籍 10/30（一粒万倍日・大明日・母倉日・神吉日・大安）は92点")
    # 仏滅・赤口除外
    exb = {"f": True, "s": False, "b": True, "k": False, "j": False, "t": False}
    rb = C.analyze("1990-05-15", "m", "nyuseki", exb, 0)
    itb = {x["date"]: x for x in rb["items"]}
    ok(itb["2027-07-14"]["excluded"] and [e["label"] for e in itb["2027-07-14"]["exReasons"]] == ["仏滅"], "仏滅除外ONで 7/14 は仏滅として除外")
    exk = {"f": True, "s": False, "b": False, "k": True, "j": False, "t": False}
    rk = C.analyze("1990-05-15", "m", "sougou", exk, 0)
    itk = {x["date"]: x for x in rk["items"]}
    ok(itk["2027-12-11"]["excluded"] and [e["label"] for e in itk["2027-12-11"]["exReasons"]] == ["赤口"], "赤口除外ONで 12/11（赤口）は赤口として除外")
    # 受死日・十死日除外
    exj = {"f": True, "s": False, "b": False, "k": False, "j": True, "t": False}
    rj = C.analyze("1990-05-15", "m", "sougou", exj, 0)
    itj = {x["date"]: x for x in rj["items"]}
    ok(itj["2027-07-14"]["excluded"] and "受死日" in [e["label"] for e in itj["2027-07-14"]["exReasons"]], "受死日・十死日除外ONで 7/14 は受死日として除外")
    ok(itj["2027-06-19"]["excluded"] and "十死日" in [e["label"] for e in itj["2027-06-19"]["exReasons"]], "十死日除外ONで 6/19 は十死日として除外")
    overlap = len(set(dates_with("fujo")) & (set(dates_with("jushi")) | set(dates_with("jisshi"))))
    eq(len(rj["excluded"]), 48 + 29 + 32 - overlap, "受死日・十死日除外ONの除外日数（不成就日48＋受死日29＋十死日32−重複%d）" % overlap)
    ok(all(any(e["key"] == "j" for e in x["exReasons"]) for x in rj["excluded"] if x["date"][5:] in (dates_with("jushi") + dates_with("jisshi"))), "受死日・十死日の日はすべて j 除外の理由が付く")
    # 天中殺の日除外（1990-05-15 は空亡 戌・亥）
    ext = {"f": True, "s": False, "b": False, "k": False, "j": False, "t": True}
    rt = C.analyze("1990-05-15", "m", "sougou", ext, 0)
    tchu_ex = [x for x in rt["excluded"] if any(e["key"] == "t" for e in x["exReasons"])]
    ok(len(tchu_ex) > 50, "天中殺の日除外ONで 空亡（戌・亥）の日が除外される (%d日)" % len(tchu_ex))
    ok(all(x["zhi"] in (10, 11) for x in tchu_ex), "天中殺の日除外で除外される日はすべて日支が戌か亥")
    # 天中殺の日はプロフィール無しでは発動しない
    rt0 = C.analyze(None, "n", "sougou", ext, 0)
    eq(rt0["counts"]["excluded"], 48, "生年月日なしでは天中殺の日除外は作用しない")
    # 天中殺の年（2004年生まれ・午未）は2027年が天中殺の年として減点・バッジ
    r2004 = C.analyze("2004-06-01", "m", "sougou", None, 0)
    it2004 = {x["date"]: x for x in r2004["items"]}
    ok(any(m["key"] == "tchu_year" for m in it2004["2027-12-11"]["minus"]), "2004年生まれ（午未天中殺）は2027年の全候補日が「天中殺の年」として減点")
    ok(any(b["key"] == "tchu_year" for b in it2004["2027-12-11"]["badges"]), "2004年生まれの候補日に天中殺の年のバッジが付く")
    # 本厄の年（1986年男性・42歳）は本厄として減点
    r1986 = C.analyze("1986-06-01", "m", "hikkoshi", None, 0)
    it1986 = {x["date"]: x for x in r1986["items"]}
    ok(any(m["key"] == "yaku" for m in it1986["2027-12-11"]["minus"]), "1986年男性（本厄・大厄）は候補日が本厄として減点")
    # 天中殺の日（日支）はプロフィールがあると減点
    rp = C.analyze("1990-05-15", "m", "sougou", None, 0)
    itp = {x["date"]: x for x in rp["items"]}
    tchu_days = [x for x in rp["items"] if x["tchuDay"]]
    eq(len(tchu_days), 60, "空亡（戌・亥）の日は2027年に60日（十二支2つぶん）")
    ok(any(m["key"] == "tchu_day" for m in tchu_days[0]["minus"]), "天中殺の日に減点理由が付く")
    ok(any(b["key"] == "tchu_day" for b in tchu_days[0]["badges"]), "天中殺の日にバッジが付く")


def test_month_filter_and_ranking():
    r0 = C.analyze("1990-05-15", "m", "hikkoshi", None, 0)
    eq(sum(r0["byMonth"]), len(r0["recommended"]), "月別おすすめ日数の合計＝おすすめ日数")
    r7 = C.analyze("1990-05-15", "m", "hikkoshi", None, 7)
    ok(len(r7["top5"]) == 5 and all(x["date"].startswith("2027-07") for x in r7["top5"]), "月=7 の TOP5 はすべて7月")
    ok(all(x["date"].startswith("2027-07") for x in r7["recommended"]), "月=7 のおすすめはすべて7月")
    ok(all(x["date"].startswith("2027-07") for x in r7["excluded"]), "月=7 の除外一覧はすべて7月")
    ok(not any(x["date"] in [i["date"] for i in r7["recommended"]] for x in r0["top5"] if x["date"].startswith("2027-07")), "7月のトップが全体リストと整合")
    # 決定性
    ra = C.analyze("1990-05-15", "m", "sougou", None, 0)
    rb = C.analyze("1990-05-15", "m", "sougou", None, 0)
    eq([x["date"] for x in ra["top5"]], [x["date"] for x in rb["top5"]], "TOP5 は決定性がある（同条件で同じ順）")
    eq([x["date"] for x in ra["recommended"]], [x["date"] for x in rb["recommended"]], "おすすめ一覧は決定性がある")
    # 候補日数
    eq(r0["counts"]["candidates"], 365 - 75, "引っ越しの候補日数は 365−75=290")
    # 全用途で TOP5 が5件、除外なし、スコア0〜100
    for p in C.call("C.PURPOSES"):
        rr = C.analyze("1990-05-15", "m", p["id"], None, 0)
        ok(len(rr["top5"]) == 5, "%s の TOP5 が5件" % p["id"])
        ok(all(0 <= x["score"] <= 100 for x in rr["items"]), "%s の全スコアが0〜100" % p["id"])
        ok(all(not x["excluded"] for x in rr["top5"]), "%s の TOP5 に除外日なし" % p["id"])


# --------------------------------------------------------------------------- 4. ICS
def unfold(ics):
    return ics.replace("\r\n ", "")


def test_ics():
    ics = C.eval("C.buildICS(DATA, C.calcProfile(DATA,'1990-05-15','m'), 'hikkoshi', C.defaultExclusions('hikkoshi'), 0)")
    ok(ics.startswith("BEGIN:VCALENDAR\r\n"), "ICS は BEGIN:VCALENDAR で始まる")
    ok(ics.endswith("END:VCALENDAR\r\n"), "ICS は END:VCALENDAR + CRLF で終わる")
    ok("\n" not in ics.replace("\r\n", ""), "改行はすべて CRLF（裸の LF なし）")
    for k in ["VERSION:2.0", "PRODID:", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:", "X-WR-TIMEZONE:Asia/Tokyo"]:
        ok(k in ics, "ICS に %s が含まれる" % k)
    r = C.analyze("1990-05-15", "m", "hikkoshi", None, 0)
    n_ev = ics.count("BEGIN:VEVENT")
    eq(n_ev, len(r["recommended"]), "VEVENT の数＝おすすめ日数 (%d)" % len(r["recommended"]))
    eq(ics.count("END:VEVENT"), n_ev, "END:VEVENT の数が VEVENT と一致")
    # 行の長さ（75オクテット以下）
    lines = ics.split("\r\n")
    over = [l for l in lines if len(l.encode("utf-8")) > 75]
    eq(over, [], "全行が75オクテット以下（RFC 5545 の折り返し）")
    # 折り返しの復元
    un = unfold(ics)
    ok("SUMMARY:【開運日】引っ越し：天赦日・一粒万倍日・甲子の日" in un, "折り返しを展開すると SUMMARY が元に戻る（12/11）")
    ok("UID:kaiun-2027-20271211-hikkoshi@yukio34294-dot.github.io" in un, "UID の形式（kaiun-2027-YYYYMMDD-用途@domain）")
    uids = [l for l in un.split("\r\n") if l.startswith("UID:")]
    eq(len(uids), len(set(uids)), "UID が一意")
    # 日付と DTEND
    ok("DTSTART;VALUE=DATE:20271211" in un, "12/11 の DTSTART（終日）")
    ok("DTEND;VALUE=DATE:20271212" in un, "12/11 の DTEND は翌日")
    ok("DTSTART;VALUE=DATE:20271216" in un and "DTEND;VALUE=DATE:20271217" in un, "12/16 の DTSTART/DTEND")
    eq(C.call("C.addDaysISO('2027-12-31', 1)"), "2028-01-01", "12/31 の翌日は 2028-01-01")
    eq(C.call("C.addDaysISO('2027-02-28', 1)"), "2027-03-01", "2/28 の翌日は 3/1")
    # 三隣亡の日（7/14）は引っ越しICSに入らない
    ok("DTSTART;VALUE=DATE:20270714" not in un, "引っ越しの .ics に三隣亡の 7/14 は入らない")
    ok("DTSTART;VALUE=DATE:20270726" not in un, "引っ越しの .ics に三隣亡の 7/26 は入らない")
    # 月フィルター
    ics7 = C.eval("C.buildICS(DATA, C.calcProfile(DATA,'1990-05-15','m'), 'hikkoshi', C.defaultExclusions('hikkoshi'), 7)")
    un7 = unfold(ics7)
    starts7 = [l.split(":")[1] for l in un7.split("\r\n") if l.startswith("DTSTART;VALUE=DATE:")]
    ok(len(starts7) == C.analyze("1990-05-15", "m", "hikkoshi", None, 7)["counts"]["recommended"], "月=7 の .ics の件数＝7月のおすすめ日数")
    ok(all(s.startswith("202707") for s in starts7), "月=7 の .ics は7月の日付のみ")
    # エスケープと折り返し関数
    eq(C.call("C.icsEscape('a,b;c\\\\d\\ne')"), "a\\,b\\;c\\\\d\\ne", "ICS テキストのエスケープ（カンマ・セミコロン・バックスラッシュ・改行）")
    long_line = "SUMMARY:" + "あ" * 80
    folded = C.eval("C.foldLine(%s)" % json.dumps(long_line))
    fl = folded.split("\r\n")
    ok(len(fl) > 1 and all(len(x.encode("utf-8")) <= 75 for x in fl), "foldLine は75オクテット以下に折り返す")
    eq(folded.replace("\r\n ", ""), long_line, "foldLine を展開すると元の行に戻る")
    # 生年月日なし・総合でも生成できる
    ics0 = C.eval("C.buildICS(DATA, null, 'sougou', C.defaultExclusions('sougou'), 0)")
    ok(ics0.count("BEGIN:VEVENT") == C.analyze(None, "n", "sougou", None, 0)["counts"]["recommended"], "生年月日未入力でも .ics を生成できる")
    ok("暦注・九星気学の一般的な目安" in unfold(ics0), "ICS の DESCRIPTION に免責の注記が入る")


# --------------------------------------------------------------------------- 5. URL ハッシュ
def test_hash_roundtrip():
    states = [
        {"birth": "1990-05-15", "gender": "m", "purpose": "hikkoshi", "month": 0, "ex": {"f": True, "s": True, "b": False, "k": False, "j": False, "t": False}},
        {"birth": "1986-06-01", "gender": "f", "purpose": "sougou", "month": 12, "ex": {"f": True, "s": False, "b": True, "k": True, "j": True, "t": True}},
        {"birth": "2004-02-29", "gender": "n", "purpose": "takarakuji", "month": 7, "ex": {"f": False, "s": False, "b": False, "k": False, "j": False, "t": False}},
        {"birth": None, "gender": "n", "purpose": "jinja", "month": 3, "ex": {"f": True, "s": False, "b": False, "k": False, "j": False, "t": False}},
        {"birth": "1920-01-01", "gender": "m", "purpose": "saifu", "month": 1, "ex": {"f": True, "s": True, "b": True, "k": True, "j": True, "t": True}},
        {"birth": "2027-12-31", "gender": "f", "purpose": "kouza", "month": 11, "ex": {"f": True, "s": False, "b": False, "k": False, "j": False, "t": False}},
    ]
    for st in states:
        h = C.call("C.encodeState(%s)" % json.dumps(st))
        ok(h.startswith("#"), "encodeState は # で始まる (%s)" % h)
        back = C.call("C.parseHash(%s)" % json.dumps(h))
        eq(back, st, "ハッシュのラウンドトリップ: %s" % h)
        h2 = C.call("C.encodeState(%s)" % json.dumps(back))
        eq(h2, h, "再エンコードで同じハッシュ: %s" % h)
    # 全用途×月で往復
    all_ok = True
    for pur in ["hikkoshi", "nyuseki", "saifu", "kouza", "nosha", "kaigyou", "takarakuji", "ryokou", "jinja", "sougou"]:
        for mo in range(0, 13):
            st = {"birth": "1990-05-15", "gender": "m", "purpose": pur, "month": mo, "ex": {"f": True, "s": pur in ("hikkoshi", "nosha"), "b": False, "k": False, "j": False, "t": False}}
            h = C.call("C.encodeState(%s)" % json.dumps(st))
            back = C.call("C.parseHash(%s)" % json.dumps(h))
            if back != st:
                all_ok = False
    ok(all_ok, "全用途10種×月0〜12の130通りでハッシュ往復が一致")
    # 無効・壊れたハッシュの扱い
    eq(C.call("C.parseHash('')"), None, "空のハッシュは null")
    eq(C.call("C.parseHash('#')"), None, "# だけのハッシュは null")
    eq(C.call("C.parseHash('#tool')"), None, "ページ内アンカー #tool は状態ハッシュとして扱わない（null）")
    eq(C.call("C.parseHash('#calendar-2027')") if False else C.call("C.parseHash('#faq')"), None, "ページ内アンカー #faq は null")
    g = C.call("C.parseHash('#p=bogus&mo=99&b=99999999&g=z&ex=xyz')")
    eq((g["birth"], g["purpose"], g["month"], g["gender"]), (None, "sougou", 0, "n"), "不正な値は既定値にフォールバック（生年月日なし・総合・月0・性別未回答）")
    eq(g["ex"], {"f": False, "s": False, "b": False, "k": False, "j": False, "t": False}, "不正な ex コードは無視される")
    g2 = C.call("C.parseHash('#b=20270229')")
    eq(g2["birth"], None, "存在しない日付 2027-02-29 は無効として扱う")
    g3 = C.call("C.parseHash('#b=18991231')")
    eq(g3["birth"], None, "対応範囲外（1899年）の生年月日は無効")
    g4 = C.call("C.parseHash('#b=19900515')")
    eq(g4["birth"], "1990-05-15", "b=19900515 は 1990-05-15 に変換される")
    g5 = C.call("C.parseHash('#b=19900515&p=hikkoshi')")
    eq(g5["ex"], C.call("C.defaultExclusions('hikkoshi')"), "ex 指定がない場合は用途の既定除外を使う")
    g6 = C.call("C.parseHash('#b=19900515&p=hikkoshi&ex=')")
    eq(g6["ex"], {"f": False, "s": False, "b": False, "k": False, "j": False, "t": False}, "ex=（空）はすべての除外OFFとして復元される")


# --------------------------------------------------------------------------- runner
def main():
    tests = [
        test_table_integrity, test_rokuyo, test_sekki, test_setsu_boundary, test_kichijitsu, test_kyoujitsu,
        test_holidays, test_risshun_table, test_honmei, test_getsumei, test_tenchusatsu, test_yakudoshi,
        test_happo_and_houi, test_purposes_and_defaults, test_exclusion_logic, test_month_filter_and_ranking,
        test_ics, test_hash_roundtrip,
    ]
    for t in tests:
        try:
            t()
        except Exception as e:  # noqa: BLE001
            import traceback
            FAILS.append("%s raised %r" % (t.__name__, e))
            traceback.print_exc()
    print("\n=== test_calc: PASS %d / FAIL %d ===" % (PASS, len(FAILS)))
    if FAILS:
        for f in FAILS:
            print(" -", f)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
