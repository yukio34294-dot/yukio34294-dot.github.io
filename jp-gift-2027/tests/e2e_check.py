#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
画面（DOM）の動作確認スクリプト（任意・開発用）

Playwright の headless Chromium で index.html を開き、
・コンソールエラーがないこと
・横スクロール（オーバーフロー）が起きていないこと（PC / スマホ）
・主要な入力変更に対して期待どおりの結果が表示されること
・スクリーンショットの保存
を確認する。

使い方（例）:
    PYTHONPATH=/workspace/tmp/pw PLAYWRIGHT_BROWSERS_PATH=/workspace/tmp/pw-browsers \
      python3 tests/e2e_check.py http://127.0.0.1:8765/index.html /workspace/tmp/web_jp_gift_shots
"""
import os
import sys

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/index.html"
OUT_DIR = sys.argv[2] if len(sys.argv) > 2 else "/workspace/tmp/web_jp_gift_shots"
os.makedirs(OUT_DIR, exist_ok=True)

failures = []


def check(cond, msg):
    status = "OK " if cond else "NG "
    print(f"[{status}] {msg}")
    if not cond:
        failures.append(msg)


def text_of(page, selector):
    return page.locator(selector).inner_text().strip()


def wait_render(page):
    page.wait_for_timeout(80)


with sync_playwright() as p:
    browser = p.chromium.launch()
    # ---------- デスクトップ ----------
    ctx = browser.new_context(viewport={"width": 1280, "height": 900}, device_scale_factor=1)
    page = ctx.new_page()
    console_errors = []
    page_errors = []
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.goto(URL, wait_until="networkidle")
    wait_render(page)

    check(not page_errors, f"JS 実行時エラーなし（pageerror: {page_errors}）")
    check(not console_errors, f"コンソールエラーなし（console: {console_errors}）")

    # 初期状態（2027年・1,000万円・32歳・配偶者40歳未満・新築・良質・70㎡・暦年特例）
    check(text_of(page, "#tax-value") == "0万円", f"初期状態の推定贈与税額 = 0万円（実際: {text_of(page, '#tax-value')}）")
    check(text_of(page, "#limit-value") == "1,500万円", f"初期状態の非課税限度額 = 1,500万円（実際: {text_of(page, '#limit-value')}）")
    check("拡充枠" in text_of(page, "#result-pill"), f"初期状態のピル: {text_of(page, '#result-pill')}")
    check("特定受贈者に該当します" in text_of(page, "#special-status"), f"特定受贈者判定: {text_of(page, '#special-status')}")
    check(text_of(page, "#result-period").startswith("2027年"), f"期間表示: {text_of(page, '#result-period')}")

    # 横スクロールなし（PC）
    overflow = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check(overflow <= 0, f"PC(1280px) 横オーバーフローなし（差分: {overflow}px）")

    page.screenshot(path=os.path.join(OUT_DIR, "desktop_top.png"))

    # 2,000万円に変更
    page.click('.chip[data-gift="2000"]')
    wait_render(page)
    check(page.input_value("#giftAmount") == "2000", "チップ押下で贈与額=2000")
    check(text_of(page, "#tax-value") == "48.5万円", f"2,000万円・2027年 贈与税 = 48.5万円（実際: {text_of(page, '#tax-value')}）")
    check(text_of(page, "#cmp-2026-tax") == "177万円", f"2026年比較の税額 = 177万円（実際: {text_of(page, '#cmp-2026-tax')}）")
    check(text_of(page, "#cmp-2027-tax") == "48.5万円", f"2027年比較の税額 = 48.5万円（実際: {text_of(page, '#cmp-2027-tax')}）")
    check("128.5万円" in text_of(page, "#compare-diff"), f"軽減額表示: {text_of(page, '#compare-diff')}")
    check("485,000円" in text_of(page, "#tax-yen"), f"円換算表示: {text_of(page, '#tax-yen')}")

    # 2026年に切り替え
    page.click('.period-btn[data-year="2026"]')
    wait_render(page)
    check(text_of(page, "#limit-value") == "1,000万円", f"2026年 限度額 = 1,000万円（実際: {text_of(page, '#limit-value')}）")
    check(text_of(page, "#tax-value") == "177万円", f"2026年 贈与税 = 177万円（実際: {text_of(page, '#tax-value')}）")
    check(page.get_attribute('.period-btn[data-year="2026"]', "aria-pressed") == "true", "2026年トグル aria-pressed=true")
    check(page.get_attribute('.period-btn[data-year="2027"]', "aria-pressed") == "false", "2027年トグル aria-pressed=false")

    # 2027年に戻し、床面積45㎡（50㎡未満）→ 現行相当の限度額
    page.click('.period-btn[data-year="2027"]')
    page.fill("#floorArea", "45")
    wait_render(page)
    check(text_of(page, "#limit-value") == "1,000万円", f"2027年・45㎡ → 限度額 1,000万円（実際: {text_of(page, '#limit-value')}）")
    check("50㎡未満" in text_of(page, "#result-pill"), f"45㎡のピル: {text_of(page, '#result-pill')}")
    # 所得3,000万円 → 要件違反
    page.fill("#totalIncome", "3000")
    wait_render(page)
    check(text_of(page, "#limit-value") == "0万円", f"所得3,000万円 → 限度額 0万円（実際: {text_of(page, '#limit-value')}）")
    check("満たしていません" in text_of(page, "#result-pill"), f"要件違反ピル: {text_of(page, '#result-pill')}")
    check(page.locator("#checklist .check-item.is-fail").count() >= 1, "要件チェックに fail がある")
    check(page.locator("#result-note.is-danger").count() == 1, "注意書きが danger 表示")

    # 正常値に戻して一般の住宅・700万円（贈与額1,000万円）
    page.fill("#floorArea", "70")
    page.fill("#totalIncome", "500")
    page.fill("#giftAmount", "1000")
    page.check('input[name="quality"][value="general"]')
    wait_render(page)
    check(text_of(page, "#limit-value") == "700万円", f"2027年・特定受贈者・一般 → 700万円（実際: {text_of(page, '#limit-value')}）")
    check(text_of(page, "#tax-value") == "19万円", f"1,000万円・一般700万円 → 19万円（実際: {text_of(page, '#tax-value')}）")

    # 既存住宅・良質 → 1,200万円（贈与額2,000万円 → 108万円）
    page.check('input[name="propertyType"][value="existing"]')
    page.check('input[name="quality"][value="quality"]')
    page.fill("#giftAmount", "2000")
    wait_render(page)
    check(text_of(page, "#limit-value") == "1,200万円", f"既存・良質 → 1,200万円（実際: {text_of(page, '#limit-value')}）")
    check(text_of(page, "#tax-value") == "117万円", f"2,000万円・1,200万円 → 117万円（実際: {text_of(page, '#tax-value')}）")

    # 相続時精算課税（4,000万円・既存良質1,200万円 → 4000-1200-110-2500=190 → 38万円）
    page.check('input[name="method"][value="settlement"]')
    page.fill("#giftAmount", "4000")
    wait_render(page)
    check(text_of(page, "#tax-value") == "38万円", f"4,000万円・既存良質1,200万円・相続時精算 → 38万円（実際: {text_of(page, '#tax-value')}）")

    # 配偶者なし・子なし → 特定受贈者に非該当
    page.select_option("#spouse", "none")
    wait_render(page)
    check("該当しません" in text_of(page, "#special-status"), f"配偶者なしの判定: {text_of(page, '#special-status')}")

    # 18歳未満の子にチェック → 特定受贈者に該当
    page.check("#childUnder18")
    wait_render(page)
    check("18歳未満の同居する子" in text_of(page, "#special-status"), f"子ありの判定: {text_of(page, '#special-status')}")

    # その他の要件を外す → 限度額0
    page.uncheck("#reqJapan")
    wait_render(page)
    check(text_of(page, "#limit-value") == "0万円", f"国内住所 unchecked → 限度額 0万円（実際: {text_of(page, '#limit-value')}）")
    page.check("#reqJapan")

    # 初期化
    page.click("#reset-btn")
    wait_render(page)
    check(page.input_value("#giftAmount") == "1000" and text_of(page, "#limit-value") == "1,500万円", "初期値に戻すでリセットされる")
    check(page.is_checked('input[name="method"][value="annual_special"]'), "リセット後 method=annual_special")

    # 年齢17歳 → 非課税要件を満たさず、特例税率も使えない（一般税率で計算）
    page.fill("#age", "17")
    page.fill("#giftAmount", "310")
    page.fill("#totalIncome", "0")
    wait_render(page)
    check("満たしていません" in text_of(page, "#result-pill"), "17歳は非課税要件を満たさない表示")
    check(text_of(page, "#tax-value") == "20万円", f"17歳・310万円 → 一般税率で 20万円（実際: {text_of(page, '#tax-value')}）")

    # アコーディオン・FAQ の開閉
    page.click(".faq-item:nth-of-type(2) summary")
    check(page.locator(".faq-item:nth-of-type(2)").get_attribute("open") is not None, "FAQ 2番目が開く")

    page.screenshot(path=os.path.join(OUT_DIR, "desktop_full.png"), full_page=True)
    ctx.close()

    # ---------- モバイル ----------
    ctx_m = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True)
    mp = ctx_m.new_page()
    m_errors = []
    mp.on("pageerror", lambda e: m_errors.append(str(e)))
    mp.goto(URL, wait_until="networkidle")
    wait_render(mp)
    check(not m_errors, f"モバイル JS エラーなし（{m_errors}）")
    m_overflow = mp.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check(m_overflow <= 0, f"モバイル(390px) 横オーバーフローなし（差分: {m_overflow}px）")
    check(mp.locator("#mobile-bar").is_visible(), "モバイル追従バーが表示される")
    check(text_of(mp, "#bar-tax") == "0万円" and "1,500万円" in text_of(mp, "#bar-limit"), f"追従バー表示: {text_of(mp, '#bar-tax')} / {text_of(mp, '#bar-limit')}")
    mp.click('.chip[data-gift="2000"]')
    wait_render(mp)
    check(text_of(mp, "#bar-tax") == "48.5万円", f"モバイル追従バー更新: {text_of(mp, '#bar-tax')}")
    mp.screenshot(path=os.path.join(OUT_DIR, "mobile_top.png"))
    mp.screenshot(path=os.path.join(OUT_DIR, "mobile_full.png"), full_page=True)
    ctx_m.close()

    # ---------- その他の幅で横オーバーフローがないか ----------
    for w in (768, 360, 320):
        c = browser.new_context(viewport={"width": w, "height": 800}, device_scale_factor=1)
        pg = c.new_page()
        pg.goto(URL, wait_until="networkidle")
        wait_render(pg)
        diff = pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        check(diff <= 0, f"幅{w}px 横オーバーフローなし（差分: {diff}px）")
        c.close()

    browser.close()

print()
if failures:
    print(f"NG {len(failures)} 件:")
    for f in failures:
        print(" -", f)
    sys.exit(1)
print("すべての画面チェックに合格しました。")
