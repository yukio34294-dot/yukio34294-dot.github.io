#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Playwright (headless Chromium) による実画面の E2E 検証。

- 375px / 390px / 768px / 1024px / 1280px で横方向オーバーフロー 0
- 生年月日入力 → プロフィール（本命星・月命星・天中殺・厄年・吉方位）表示
- 用途タブ10種の切替・月フィルター・除外フィルター
- .ics ダウンロード（内容・VEVENT数・CRLF・75オクテット折り返し）
- 共有カード PNG（1080×1350）の生成・ダウンロード
- URL ハッシュのラウンドトリップ（再読み込みで同じ結果）
- 画面に韓国語（ハングル）の漏れがないこと
- 広告枠 #ad-top / #ad-bottom が空（プレースホルダー文字なし）で高さがあること
- スクリーンショットを tests/screenshots/ に保存
"""
import http.server
import json
import os
import pathlib
import socketserver
import struct
import sys
import base64
import threading
import urllib.parse

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
SHOTS = HERE / "screenshots"
SHOTS.mkdir(exist_ok=True)

os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", "/workspace/tmp/pw-browsers")
os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/tmp/chromelibs/usr/lib/x86_64-linux-gnu:" + os.environ.get("LD_LIBRARY_PATH", ""))

from playwright.sync_api import sync_playwright  # noqa: E402


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass


def start_server():
    def handler(*args, **kwargs):
        return QuietHandler(*args, directory=str(ROOT), **kwargs)

    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def png_size(data: bytes):
    assert data[:8] == b"\x89PNG\r\n\x1a\n", "not a PNG"
    w, h = struct.unpack(">II", data[16:24])
    return w, h


def check(cond, msg, results, fails):
    if cond:
        results.append("OK   " + msg)
    else:
        fails.append("FAIL " + msg)
        results.append("FAIL " + msg)


def main():
    httpd, port = start_server()
    base = "http://127.0.0.1:%d/index.html" % port
    results, fails = [], []
    console_errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])
        ctx = browser.new_context(viewport={"width": 375, "height": 800}, device_scale_factor=2, accept_downloads=True)
        page = ctx.new_page()
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: console_errors.append("pageerror: " + str(e)))
        page.goto(base, wait_until="load")
        page.wait_for_timeout(300)

        # 1) 初期表示
        check("2027年" in page.title(), "title に 2027年 が含まれる", results, fails)
        check(page.locator("#top5 .top-card").count() == 5, "生年月日未入力でも総合 TOP5 が5件表示される", results, fails)
        check(page.locator("#ad-top").inner_text().strip() == "" and page.locator("#ad-bottom").inner_text().strip() == "",
              "広告枠 #ad-top/#ad-bottom に表示テキストがない（空）", results, fails)
        ad_h = page.evaluate("() => ({top: document.getElementById('ad-top').getBoundingClientRect().height, bottom: document.getElementById('ad-bottom').getBoundingClientRect().height})")
        check(ad_h["top"] >= 40 and ad_h["bottom"] >= 40, "広告枠に高さが確保されている (top=%s, bottom=%s)" % (ad_h["top"], ad_h["bottom"]), results, fails)

        # 2) 各幅でオーバーフロー 0
        overflow = {}
        for w in [375, 390, 768, 1024, 1280]:
            page.set_viewport_size({"width": w, "height": 900})
            page.wait_for_timeout(150)
            sw = page.evaluate("() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)")
            cw = page.evaluate("() => document.documentElement.clientWidth")
            overflow[w] = (sw, cw)
            check(sw <= cw + 1, "幅 %dpx で横オーバーフローなし (scrollWidth=%d, clientWidth=%d)" % (w, sw, cw), results, fails)

        # 3) 生年月日入力（1990-05-15 男性）
        page.set_viewport_size({"width": 375, "height": 800})
        page.select_option("#birth-year", "1990")
        page.select_option("#birth-month", "5")
        page.select_option("#birth-day", "15")
        page.check('input[name="gender"][value="m"]', force=True)
        page.click("#btn-submit")
        page.wait_for_timeout(400)
        prof_text = page.locator("#profile").inner_text()
        check("一白水星" in prof_text, "本命星 一白水星 が表示される", results, fails)
        check("五黄土星" in prof_text, "月命星 五黄土星 が表示される", results, fails)
        check("戌亥天中殺" in prof_text, "天中殺 戌亥天中殺 が表示される", results, fails)
        check("東・南西" in prof_text, "吉方位 東・南西 が表示される", results, fails)
        check(page.locator("#profile").is_visible(), "プロフィールパネルが表示される", results, fails)
        top1 = page.locator("#top5 .top-card").first.inner_text()
        check("12月11日" in top1 and "82" in top1, "1990-05-15 男性・総合 TOP1 が 12月11日（82点）", results, fails)
        page.screenshot(path=str(SHOTS / "mobile_375_top.png"), full_page=False)
        page.screenshot(path=str(SHOTS / "mobile_375_full.png"), full_page=True)

        # 4) 用途タブ 10種
        tabs = page.locator("#purpose-tabs .p-tab")
        check(tabs.count() == 10, "用途タブが10種ある", results, fails)
        tab_report = {}
        for i in range(10):
            t = tabs.nth(i)
            pid = t.get_attribute("data-purpose")
            t.click()
            page.wait_for_timeout(120)
            cnt = page.locator("#top5 .top-card").count()
            title = page.locator("#result-title").inner_text()
            tab_report[pid] = (cnt, title)
            check(cnt == 5, "タブ %s: TOP5 が5件 (%s)" % (pid, title), results, fails)
        # 引っ越しタブで三隣亡除外が自動ON
        page.locator('#purpose-tabs .p-tab[data-purpose="hikkoshi"]').click()
        page.wait_for_timeout(150)
        check(page.locator("#ex-s").is_checked(), "引っ越しタブで三隣亡除外が自動ONになる", results, fails)
        check(page.locator("#houi-panel").is_visible(), "引っ越しタブで方位パネルが表示される", results, fails)
        houi_text = page.locator("#houi-panel").inner_text()
        check("五黄殺" in houi_text and "暗剣殺" in houi_text and "歳破" in houi_text, "方位パネルに五黄殺・暗剣殺・歳破", results, fails)
        top1h = page.locator("#top5 .top-card").first.inner_text()
        check("吉方位" in top1h and "避けたい方位" in top1h, "引っ越し TOP カードに方位コメントがある", results, fails)
        page.screenshot(path=str(SHOTS / "mobile_375_hikkoshi.png"), full_page=False)

        # 5) 月フィルター（7月）
        page.select_option("#month-select", "7")
        page.wait_for_timeout(200)
        t7 = page.locator("#result-title").inner_text()
        check("7月" in t7, "月フィルターで 7月 のタイトルになる (%s)" % t7, results, fails)
        dates7 = page.evaluate("() => window.__kaiun.getResult().top5.map(x => x.date)")
        check(len(dates7) > 0 and all(d.startswith("2027-07") for d in dates7), "7月 TOP5 がすべて 2027-07 の日付", results, fails)
        # 月チップで「すべて」に戻す
        page.locator('#month-chips .m-chip[data-month="0"]').click()
        page.wait_for_timeout(200)
        check(page.locator("#month-select").input_value() == "0", "月チップで「すべて」に戻る", results, fails)

        # 6) 除外切替：不成就日を外すと 9/26 が候補に入る
        page.locator('#purpose-tabs .p-tab[data-purpose="sougou"]').click()
        page.wait_for_timeout(150)
        rec_before = page.evaluate("() => window.__kaiun.getResult().recommended")
        check("2027-09-26" not in rec_before, "不成就日除外ONでは 9/26 がおすすめに含まれない", results, fails)
        exc_before = page.evaluate("() => window.__kaiun.getResult().excludedCount")
        page.uncheck("#ex-f", force=True)
        page.wait_for_timeout(200)
        rec_after = page.evaluate("() => window.__kaiun.getResult().recommended")
        exc_after = page.evaluate("() => window.__kaiun.getResult().excludedCount")
        check("2027-09-26" in rec_after, "不成就日除外をOFFにすると 9/26 がおすすめに含まれる", results, fails)
        check(exc_after == 0 and exc_before == 48, "不成就日除外OFFで除外日数が48→0になる (before=%d, after=%d)" % (exc_before, exc_after), results, fails)
        check("9月26日" in page.locator("#recommended-list").inner_text(), "おすすめ一覧に 9月26日 が表示される", results, fails)
        check("不成就日" in page.locator("#recommended-list").inner_text(), "9/26 に不成就日の注意タグが付いて表示される", results, fails)
        page.check("#ex-f", force=True)
        page.wait_for_timeout(200)
        exc_text = page.locator("#excluded-list").text_content() or ""
        check("9月26日" in exc_text and "不成就日" in exc_text, "不成就日除外ONに戻すと 9/26 が「除外された日と理由」に不成就日として出る", results, fails)
        # 仏滅除外
        page.check("#ex-b", force=True)
        page.wait_for_timeout(200)
        rec_b = page.evaluate("() => window.__kaiun.getResult().recommended")
        check("2027-07-14" not in rec_b, "仏滅除外ONで 7/14（仏滅）がおすすめから外れる", results, fails)
        page.uncheck("#ex-b", force=True)
        page.wait_for_timeout(150)

        # 7) .ics ダウンロード
        page.locator('#purpose-tabs .p-tab[data-purpose="hikkoshi"]').click()
        page.wait_for_timeout(150)
        ics_expected = page.evaluate("() => window.__kaiun.getResult().recommended.length")
        with page.expect_download() as dl:
            page.click("#btn-ics")
        dl = dl.value
        fname = dl.suggested_filename
        path = dl.path()
        raw = pathlib.Path(path).read_bytes()
        ics = raw.decode("utf-8")
        check(fname == "kaiun-2027_hikkoshi_all.ics", ".ics ファイル名 (%s)" % fname, results, fails)
        check(ics.startswith("BEGIN:VCALENDAR\r\n") and ics.rstrip().endswith("END:VCALENDAR"), ".ics が VCALENDAR で始まり END:VCALENDAR で終わる", results, fails)
        check("VERSION:2.0" in ics and "BEGIN:VEVENT" in ics and "DTSTART;VALUE=DATE:2027" in ics, ".ics に VERSION:2.0 / VEVENT / 終日 DTSTART", results, fails)
        n_ev = ics.count("BEGIN:VEVENT")
        check(n_ev == ics_expected and n_ev > 10, ".ics VEVENT 数 %d == おすすめ日数 %d" % (n_ev, ics_expected), results, fails)
        lines = ics.split("\r\n")
        check(max(len(l.encode("utf-8")) for l in lines) <= 75, ".ics 全行が75オクテット以下（折り返し済み）", results, fails)
        check("\n" not in ics.replace("\r\n", ""), ".ics の改行がすべて CRLF", results, fails)
        uids = [l for l in lines if l.startswith("UID:")]
        check(len(uids) == len(set(uids)), ".ics UID が一意", results, fails)
        check("SUMMARY:【開運日】引っ越し" in ics.replace("\r\n ", ""), ".ics の SUMMARY に用途名「引っ越し」", results, fails)
        # 保存（レポート用）
        (HERE / "sample_hikkoshi_2027.ics").write_bytes(raw)

        # 8) 共有カード PNG 1080×1350
        with page.expect_download() as dl2:
            page.click("#btn-card")
        dl2 = dl2.value
        card_path = dl2.path()
        card_bytes = pathlib.Path(card_path).read_bytes()
        w, h = png_size(card_bytes)
        check((w, h) == (1080, 1350), "共有カード PNG が 1080×1350 (%dx%d)" % (w, h), results, fails)
        check(dl2.suggested_filename.startswith("kaiun-2027-card_hikkoshi"), "共有カードのファイル名 (%s)" % dl2.suggested_filename, results, fails)
        (SHOTS / "share_card_hikkoshi.png").write_bytes(card_bytes)
        check(page.locator("#card-preview-wrap").is_visible(), "カードプレビューが表示される", results, fails)
        page.wait_for_timeout(200)

        # 9) URL ハッシュのラウンドトリップ
        page.select_option("#month-select", "5")
        page.wait_for_timeout(150)
        href = page.url
        check("b=19900515" in href and "g=m" in href and "p=hikkoshi" in href and "mo=5" in href, "URL ハッシュに状態が入る (%s)" % href.split("#")[-1], results, fails)
        state_before = page.evaluate("() => window.__kaiun.getState()")
        res_before = page.evaluate("() => window.__kaiun.getResult()")
        page2 = ctx.new_page()
        page2.goto(href, wait_until="load")
        page2.wait_for_timeout(300)
        state_after = page2.evaluate("() => window.__kaiun.getState()")
        res_after = page2.evaluate("() => window.__kaiun.getResult()")
        check(json.dumps(state_before, sort_keys=True) == json.dumps(state_after, sort_keys=True), "ハッシュ経由で状態が完全に復元される", results, fails)
        check(json.dumps(res_before["top5"], sort_keys=True) == json.dumps(res_after["top5"], sort_keys=True), "ハッシュ経由で TOP5 が同一", results, fails)
        check(page2.locator("#birth-year").input_value() == "1990" and page2.locator("#birth-month").input_value() == "5" and page2.locator("#birth-day").input_value() == "15",
              "ハッシュ経由でフォームの生年月日が復元される", results, fails)
        page2.close()

        # 9b) 同じタブで hashchange（共有URLを貼り付けたとき）にも追従する
        page.evaluate("() => { location.hash = '#b=19950515&g=f&p=saifu&mo=0&ex=f'; }")
        page.wait_for_timeout(350)
        st_hc = page.evaluate("() => window.__kaiun.getState()")
        check(st_hc["birth"] == "1995-05-15" and st_hc["gender"] == "f" and st_hc["purpose"] == "saifu", "hashchange で状態が切り替わる (%s)" % st_hc, results, fails)
        check("1995" in page.locator("#profile").inner_text(), "hashchange 後にプロフィールが更新される", results, fails)
        # ページ内アンカー（#faq）に変わっても状態を壊さない
        page.evaluate("() => { location.hash = '#faq'; }")
        page.wait_for_timeout(250)
        st_anchor = page.evaluate("() => window.__kaiun.getState()")
        check(st_anchor["birth"] == "1995-05-15" and st_anchor["purpose"] == "saifu", "ページ内アンカー #faq への移動で状態が壊れない", results, fails)
        # 元の状態に戻す
        page.evaluate("() => { location.hash = '#b=19900515&g=m&p=hikkoshi&mo=0&ex=fs'; }")
        page.wait_for_timeout(350)

        # 10) 韓国語（ハングル）の漏れチェック（画面表示テキスト）
        hangul = page.evaluate("""() => {
          const re = /[\\uAC00-\\uD7A3\\u1100-\\u11FF\\u3130-\\u318F]/;
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          const bad = [];
          let n;
          while ((n = walker.nextNode())) { if (re.test(n.nodeValue)) bad.push(n.nodeValue.trim().slice(0, 40)); }
          return bad;
        }""")
        check(len(hangul) == 0, "画面テキストにハングル文字の漏れなし (%s)" % (hangul[:3],), results, fails)

        # 11) デスクトップ表示とスクリーンショット
        page.set_viewport_size({"width": 1280, "height": 900})
        page.wait_for_timeout(200)
        sw = page.evaluate("() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)")
        check(sw <= 1281, "1280px で横オーバーフローなし (scrollWidth=%d)" % sw, results, fails)
        page.screenshot(path=str(SHOTS / "desktop_1280_hikkoshi.png"), full_page=True)
        page.locator('#purpose-tabs .p-tab[data-purpose="sougou"]').click()
        page.wait_for_timeout(150)
        page.screenshot(path=str(SHOTS / "desktop_1280_sougou.png"), full_page=True)
        # 375px の総合も撮り直し
        page.set_viewport_size({"width": 375, "height": 800})
        page.wait_for_timeout(200)
        page.screenshot(path=str(SHOTS / "mobile_375_sougou.png"), full_page=True)

        # 12) 除外リスト（<details>）を開いてスクリーンショット
        page.select_option("#month-select", "0")
        page.wait_for_timeout(150)
        page.evaluate("() => { document.getElementById('excluded-details').open = true; }")
        page.wait_for_timeout(120)
        exc_rows = page.locator("#excluded-list .exc-row").count()
        check(exc_rows > 0, "除外された日と理由の一覧が表示される (%d件)" % exc_rows, results, fails)

        # コンソールエラー
        check(len(console_errors) == 0, "コンソールエラーなし (%s)" % (console_errors[:2],), results, fails)

        browser.close()
    httpd.shutdown()

    print("\n".join(results))
    print("\n--- SUMMARY ---")
    print("window overflow:", overflow)
    print("tab_report:", tab_report)
    print("PASS %d / FAIL %d" % (len(results) - len(fails), len(fails)))
    if fails:
        print("\n".join(fails))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
