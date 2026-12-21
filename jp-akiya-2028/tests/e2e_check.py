#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
画面（DOM）の動作確認スクリプト

Playwright の headless Chromium で index.html を開き、
・コンソールエラーがないこと
・横スクロール（オーバーフロー）が起きていないこと（PC / スマホ）
・主要な入力変更に対して期待どおりの結果が表示されること
・スクリーンショットの保存
を確認する。

使い方（例）:
    PLAYWRIGHT_BROWSERS_PATH=/workspace/tmp/pw-browsers \
      python3 tests/e2e_check.py http://127.0.0.1:8765/index.html /workspace/tmp/web_jp_akiya_shots
"""
import os
import sys

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/index.html"
OUT_DIR = sys.argv[2] if len(sys.argv) > 2 else "/workspace/tmp/web_jp_akiya_shots"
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


def set_death(page, value):
    page.fill("#deathDate", value)
    wait_render(page)


def set_sale(page, value):
    page.fill("#saleDate", value)
    wait_render(page)


with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-sandbox"])
    # ---------- デスクトップ ----------
    ctx = browser.new_context(viewport={"width": 1280, "height": 900}, device_scale_factor=1, locale="ja-JP")
    page = ctx.new_page()
    console_errors = []
    page_errors = []
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.goto(URL, wait_until="load")
    wait_render(page)

    # GA4 の読み込みに伴うネットワーク由来のエラーは判定から除く
    def real_errors(errs):
        return [e for e in errs if "googletagmanager" not in e and "net::ERR" not in e and "Failed to load resource" not in e]

    check(not page_errors, f"JS 実行時エラーなし（pageerror: {page_errors}）")
    check(not real_errors(console_errors), f"コンソールエラーなし（console: {real_errors(console_errors)}）")

    # 初期状態（新築期間2001年以前・2026-05-15相続・2028-06-30売却・3,000万円・取得費700万円・譲渡費用100万円）
    check(text_of(page, "#tax-value") == "40.6万円", f"初期状態の推定税額 = 40.6万円（実際: {text_of(page, '#tax-value')}）")
    check(text_of(page, "#deduction-value") == "2,000万円", f"初期の特別控除額 = 2,000万円（実際: {text_of(page, '#deduction-value')}）")
    check(text_of(page, "#taxable-value") == "200万円", f"初期の課税長期譲渡所得 = 200万円（実際: {text_of(page, '#taxable-value')}）")
    check(text_of(page, "#net-value") == "2,859.4万円", f"初期の実手取り = 2,859.4万円（実際: {text_of(page, '#net-value')}）")
    check("特別控除の対象" in text_of(page, "#result-pill"), f"初期のピル: {text_of(page, '#result-pill')}")
    check("2028年6月30日" in text_of(page, "#result-period") and "大綱改正後" in text_of(page, "#result-period"),
          f"初期の期間表示: {text_of(page, '#result-period')}")
    check("2,000万円" in text_of(page, "#deduction-reason"), f"控除理由: {text_of(page, '#deduction-reason')}")
    check("耐震判定不要" in text_of(page, "#deduction-reason"), f"控除理由に耐震判定不要: {text_of(page, '#deduction-reason')}")

    # 比較3列
    check(text_of(page, "#cmp-2027-ded") == "0万円", f"2027年 控除 = 0万円（実際: {text_of(page, '#cmp-2027-ded')}）")
    check(text_of(page, "#cmp-2027-tax") == "446.9万円", f"2027年 税 = 446.9万円（実際: {text_of(page, '#cmp-2027-tax')}）")
    check(text_of(page, "#cmp-2027-net") == "2,453.1万円", f"2027年 手取り = 2,453.1万円（実際: {text_of(page, '#cmp-2027-net')}）")
    check(text_of(page, "#cmp-2028-ded") == "2,000万円", f"2028年 控除 = 2,000万円（実際: {text_of(page, '#cmp-2028-ded')}）")
    check(text_of(page, "#cmp-2028-tax") == "40.6万円", f"2028年 税 = 40.6万円（実際: {text_of(page, '#cmp-2028-tax')}）")
    check(text_of(page, "#cmp-2028-net") == "2,859.4万円", f"2028年 手取り = 2,859.4万円（実際: {text_of(page, '#cmp-2028-net')}）")
    check("2029年" in text_of(page, "#cmp-final-title"), f"期限年の見出し: {text_of(page, '#cmp-final-title')}")
    check(text_of(page, "#cmp-final-ded") == "1,500万円", f"期限年 控除 = 1,500万円（実際: {text_of(page, '#cmp-final-ded')}）")
    check(text_of(page, "#cmp-final-tax") == "142.2万円", f"期限年 税 = 142.2万円（実際: {text_of(page, '#cmp-final-tax')}）")
    check(text_of(page, "#cmp-final-net") == "2,757.8万円", f"期限年 手取り = 2,757.8万円（実際: {text_of(page, '#cmp-final-net')}）")
    check("is-best" in (page.get_attribute("#cmp-2028-box", "class") or ""), "2028年ボックスが最も有利として強調")
    diff = text_of(page, "#compare-diff")
    check("406.3万円" in diff and "2027年に売る" in diff, f"比較メッセージ（待つと有利）: {diff}")
    check("期限年（2029年）より前に売る" in diff, f"比較メッセージに期限年の注記: {diff}")
    be = text_of(page, "#breakeven-text")
    check("446.9万円" in be and "14.9%" in be and "2,553.1万円" in be, f"損益分岐の表示: {be}")
    check(page.locator("#checklist .check-item.is-fail").count() == 0, "初期状態で fail の要件チェックなし")
    check((page.get_attribute("#result-note", "class") or "") == "result-note", "初期状態の注意書きは通常表示")
    check(page.locator("#seismic-field").is_hidden(), "新築期間（new）では耐震チェック欄が非表示")

    overflow = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check(overflow <= 0, f"PC(1280px) 横オーバーフローなし（差分: {overflow}px）")
    page.screenshot(path=os.path.join(OUT_DIR, "desktop_top.png"))
    page.locator("#compare-title").scroll_into_view_if_needed()
    wait_render(page)
    page.screenshot(path=os.path.join(OUT_DIR, "desktop_compare.png"))
    page.locator("#check-title").scroll_into_view_if_needed()
    wait_render(page)
    page.screenshot(path=os.path.join(OUT_DIR, "desktop_check.png"))
    page.evaluate("window.scrollTo(0, 0)")
    wait_render(page)

    # ---- 2027年に売るチップ ----
    page.click('.chip[data-sale-chip="2027"]')
    wait_render(page)
    check(page.input_value("#saleDate") == "2027-06-30", f"2027年チップ → 譲渡日 2027-06-30（実際: {page.input_value('#saleDate')}）")
    check(text_of(page, "#tax-value") == "446.9万円", f"2027年譲渡の税 = 446.9万円（実際: {text_of(page, '#tax-value')}）")
    check(text_of(page, "#deduction-value") == "0万円", f"2027年譲渡の控除 = 0万円（実際: {text_of(page, '#deduction-value')}）")
    check("特別控除の対象外" in text_of(page, "#result-pill"), f"2027年譲渡のピル: {text_of(page, '#result-pill')}")
    check(page.locator("#result-note.is-danger").count() == 1, "対象外のとき注意書きが danger 表示")
    check(page.locator("#checklist .check-item.is-fail").count() >= 1, "2027年譲渡で要件チェックに fail あり")
    check("406.3万円" in text_of(page, "#compare-diff"), f"2027年譲渡でも比較メッセージに待つ場合の差: {text_of(page, '#compare-diff')}")
    check("is-input" in (page.get_attribute("#cmp-2027-box", "class") or ""), "2027年譲渡では2027年ボックスに入力の譲渡日マーク")
    check("is-best" in (page.get_attribute("#cmp-2028-box", "class") or ""), "最短有利の2028年ボックスは is-best のまま")

    # ---- 2028年に売るチップへ戻す ----
    page.click('.chip[data-sale-chip="2028"]')
    wait_render(page)
    check(text_of(page, "#tax-value") == "40.6万円", "2028年チップで 40.6万円 に戻る")

    # ---- 期限年に売るチップ ----
    page.click('.chip[data-sale-chip="final"]')
    wait_render(page)
    check(page.input_value("#saleDate") == "2029-06-30", f"期限年チップ → 2029-06-30（実際: {page.input_value('#saleDate')}）")
    check(text_of(page, "#tax-value") == "142.2万円", f"期限年譲渡の税 = 142.2万円（実際: {text_of(page, '#tax-value')}）")
    check(text_of(page, "#deduction-value") == "1,500万円", f"期限年譲渡の控除 = 1,500万円（実際: {text_of(page, '#deduction-value')}）")
    check("2029年6月30日" in text_of(page, "#result-period"), f"期限年の期間表示: {text_of(page, '#result-period')}")
    check(page.locator("#checklist .check-item.is-warn").count() >= 1, "期限年は要件チェックに warn がある")
    check("is-input" in (page.get_attribute("#cmp-final-box", "class") or ""), "期限年ボックスに入力の譲渡日マーク")
    page.click('.chip[data-sale-chip="2028"]')
    wait_render(page)

    # ---- 金額の変更 ----
    page.click('.chip[data-price="2000"]')
    wait_render(page)
    check(page.input_value("#salePrice") == "2000", "価額チップ 2,000万円")
    check(text_of(page, "#tax-value") == "0万円", f"2,000万円・2028年 → 税 0万円（実際: {text_of(page, '#tax-value')}）")
    check(text_of(page, "#deduction-value") == "2,000万円", f"控除 2,000万円（実際: {text_of(page, '#deduction-value')}）")
    check("上限" in text_of(page, "#result-note") or "切り捨て" in text_of(page, "#result-note"),
          f"控除が譲渡所得を上回る場合の注意: {text_of(page, '#result-note')}")
    page.click('.chip[data-price="5000"]')
    wait_render(page)
    check(text_of(page, "#tax-value") == "446.9万円", f"5,000万円・2028年 → 税 446.9万円（実際: {text_of(page, '#tax-value')}）")
    page.click('.chip[data-price="10000"]')
    wait_render(page)
    check("特別控除の対象" in text_of(page, "#result-pill"), "1億円は対象（1億円以下）")
    page.fill("#salePrice", "10001")
    wait_render(page)
    check("特別控除の対象外" in text_of(page, "#result-pill"), "1億1万円は対象外")
    page.fill("#salePrice", "3000")
    wait_render(page)

    # ---- 概算取得費 ----
    page.check("#useEstimatedCost")
    wait_render(page)
    check(page.is_disabled("#acquisitionCost"), "概算取得費チェックで取得費入力が無効化")
    check(text_of(page, "#acq-estimated-note") == "概算取得費（譲渡価額の5%）：150万円で計算しています",
          f"概算取得費の表示: {text_of(page, '#acq-estimated-note')}")
    check(text_of(page, "#tax-value") == "152.4万円", f"概算取得費の税 = 152.4万円（実際: {text_of(page, '#tax-value')}）")
    check("概算取得費" in text_of(page, "#breakdown-body"), "内訳の取得費ラベルが概算取得費")
    page.uncheck("#useEstimatedCost")
    wait_render(page)
    check(not page.is_disabled("#acquisitionCost"), "概算取得費を外すと取得費入力が有効に戻る")

    # ---- 維持費 ----
    page.fill("#holdingCost", "20")
    wait_render(page)
    check(text_of(page, "#cmp-2028-net") == "2,839.4万円", f"維持費20万円/年 → 2028年手取り 2,839.4万円（実際: {text_of(page, '#cmp-2028-net')}）")
    check(text_of(page, "#cmp-final-net") == "2,717.8万円", f"維持費20万円/年 → 期限年手取り 2,717.8万円（実際: {text_of(page, '#cmp-final-net')}）")
    check("426.9万円" in text_of(page, "#breakeven-text") and "14.2%" in text_of(page, "#breakeven-text"),
          f"維持費込みの損益分岐: {text_of(page, '#breakeven-text')}")
    page.fill("#holdingCost", "0")
    wait_render(page)

    # ---- 昭和56年5月31日以前（旧耐震） ----
    page.check('input[name="buildPeriod"][value="old"]')
    wait_render(page)
    check(page.locator("#seismic-field").is_visible(), "旧耐震では耐震チェック欄が表示")
    check(text_of(page, "#deduction-value") == "3,000万円", f"旧耐震・2028年 → 控除 3,000万円（実際: {text_of(page, '#deduction-value')}）")
    check(text_of(page, "#tax-value") == "0万円", f"旧耐震・2028年 → 税 0万円（実際: {text_of(page, '#tax-value')}）")
    page.uncheck("#seismicOk")
    wait_render(page)
    check("特別控除の対象外" in text_of(page, "#result-pill"), "耐震未達の旧耐震は対象外")
    page.check("#seismicOk")
    wait_render(page)

    # 旧耐震・2025年相続（期限2028）：2027年3,000 vs 2028年（期限年）2,000 → 2027年が有利
    set_death(page, "2025-06-15")
    set_sale(page, "2027-06-30")
    check(text_of(page, "#tax-value") == "0万円", f"旧耐震・2025年相続・2027年売却 → 税 0万円（実際: {text_of(page, '#tax-value')}）")
    check(text_of(page, "#deduction-value") == "3,000万円", f"旧耐震・2027年売却は3,000万円（実際: {text_of(page, '#deduction-value')}）")
    check(text_of(page, "#cmp-2028-ded") == "—", f"2025年相続では2028年（減額前）の欄が該当なし: {text_of(page, '#cmp-2028-ded')}")
    check("2028年" in text_of(page, "#cmp-final-title"), f"期限年の見出しが2028年: {text_of(page, '#cmp-final-title')}")
    check(text_of(page, "#cmp-final-ded") == "2,000万円", f"旧耐震・期限年（2028年）の控除 = 2,000万円（実際: {text_of(page, '#cmp-final-ded')}）")
    check("2027年中の売却が有利" in text_of(page, "#compare-diff") and "40.6万円" in text_of(page, "#compare-diff"),
          f"旧耐震2025年相続の比較メッセージ: {text_of(page, '#compare-diff')}")
    check("上がる必要" in text_of(page, "#breakeven-text"), f"待つと不利な場合の損益分岐: {text_of(page, '#breakeven-text')}")

    # ---- 新築期間（2001年以前）・2025年相続：2028年だけ1,500万円 ----
    page.check('input[name="buildPeriod"][value="new"]')
    set_sale(page, "2027-06-30")
    check("特別控除の対象外" in text_of(page, "#result-pill"), "新築期間・2025年相続・2027年売却は対象外")
    check(text_of(page, "#cmp-final-ded") == "1,500万円", f"2025年相続の期限年（2028年）控除 = 1,500万円（実際: {text_of(page, '#cmp-final-ded')}）")
    check("304.7万円" in text_of(page, "#compare-diff"), f"新築期間2025年相続の比較メッセージ: {text_of(page, '#compare-diff')}")
    check("382.4万円" in text_of(page, "#breakeven-text") and "12.7%" in text_of(page, "#breakeven-text"),
          f"1,500万円控除の損益分岐: {text_of(page, '#breakeven-text')}")

    # ---- 2024年相続：2028年以降は対象外 ----
    page.check('input[name="buildPeriod"][value="old"]')
    set_death(page, "2024-06-15")
    check(text_of(page, "#deduction-value") == "3,000万円", f"2024年相続・旧耐震・2027年売却 = 3,000万円（実際: {text_of(page, '#deduction-value')}）")
    check(text_of(page, "#cmp-2028-ded") == "—" and text_of(page, "#cmp-final-ded") == "—", "2024年相続では2028年以降の欄が該当なし")
    check("2028年以降の売却は対象外" in text_of(page, "#compare-diff"), f"2024年相続の比較メッセージ: {text_of(page, '#compare-diff')}")
    check("損益分岐はありません" in text_of(page, "#breakeven-text"), f"2024年相続の損益分岐: {text_of(page, '#breakeven-text')}")

    # ---- 1月1日相続 ----
    page.check('input[name="buildPeriod"][value="new"]')
    set_death(page, "2025-01-01")
    set_sale(page, "2028-06-30")
    check("特別控除の対象外" in text_of(page, "#result-pill"), "2025年1月1日相続は期限2027-12-31で2028年売却は対象外")
    check(any("1月1日" in el.inner_text() for el in page.locator("#checklist .check-item").all()), "1月1日相続の注記が要件チェックにある")
    check("1月1日" in text_of(page, "#result-note"), f"1月1日相続の注意書き: {text_of(page, '#result-note')}")

    # ---- 相続人3人以上（新築期間は大綱未記載の警告）----
    set_death(page, "2026-05-15")
    set_sale(page, "2028-06-30")
    page.check('input[name="heirs"][value="3plus"]')
    wait_render(page)
    check("相続人3人以上は大綱に記載なし" in text_of(page, "#result-pill"), f"3人以上のピル: {text_of(page, '#result-pill')}")
    check("相続人が3人以上の場合の控除額の取扱い" in text_of(page, "#result-note"), f"3人以上の注意書き: {text_of(page, '#result-note')}")
    check(text_of(page, "#deduction-value") == "2,000万円", f"新築期間・3人以上は2,000万円のまま試算（実際: {text_of(page, '#deduction-value')}）")

    page.check('input[name="buildPeriod"][value="old"]')
    wait_render(page)
    check(text_of(page, "#deduction-value") == "2,000万円", f"旧耐震・3人以上・2028年（3,000万円の年）は上限2,000万円（実際: {text_of(page, '#deduction-value')}）")
    check("上限2,000万円" in text_of(page, "#deduction-reason"), f"上限の理由: {text_of(page, '#deduction-reason')}")
    page.check('input[name="heirs"][value="1_2"]')
    page.check('input[name="buildPeriod"][value="new"]')
    wait_render(page)

    # ---- 居住状況・利用・区分所有 ----
    page.check('input[name="deceasedUse"][value="facility"]')
    wait_render(page)
    check("老人ホーム等" in text_of(page, "#result-pill"), f"老人ホーム等のピル: {text_of(page, '#result-pill')}")
    page.check('input[name="deceasedUse"][value="alone"]')
    page.check('input[name="afterUse"][value="used"]')
    wait_render(page)
    check("特別控除の対象外" in text_of(page, "#result-pill"), "相続後に貸した場合は対象外")
    page.check('input[name="afterUse"][value="vacant"]')
    page.check('input[name="ownership"][value="condo"]')
    wait_render(page)
    check("特別控除の対象外" in text_of(page, "#result-pill"), "区分所有建物は対象外")
    page.check('input[name="ownership"][value="single"]')
    wait_render(page)

    # ---- その他の要件チェック ----
    page.uncheck("#reqUnrelated")
    wait_render(page)
    check("特別控除の対象外" in text_of(page, "#result-pill"), "特別の関係がある人への売却は対象外")
    page.check("#reqUnrelated")
    wait_render(page)

    # ---- 初期化 ----
    page.click("#reset-btn")
    wait_render(page)
    check(page.input_value("#salePrice") == "3000" and text_of(page, "#tax-value") == "40.6万円", "初期値に戻すでリセットされる")
    check(page.input_value("#saleDate") == "2028-06-30" and page.input_value("#deathDate") == "2026-05-15", "日付も初期値に戻る")
    check(page.is_checked('input[name="buildPeriod"][value="new"]'), "リセット後 buildPeriod=new")

    # ---- 早見表の表示 ----
    check(page.locator("#matrix-new td[data-build]").count() == 30, "新築期間の早見表セル数 30")
    check(page.locator("#matrix-old td[data-build]").count() == 30, "旧耐震の早見表セル数 30")
    check("1,500" in text_of(page, "#matrix-new"), "早見表に1,500のセルがある")
    check("3,000" in text_of(page, "#matrix-old"), "早見表に3,000のセルがある")
    page.locator("#table-title").scroll_into_view_if_needed()
    wait_render(page)
    page.screenshot(path=os.path.join(OUT_DIR, "desktop_table.png"))
    page.locator("#sources-title").scroll_into_view_if_needed()
    wait_render(page)
    page.screenshot(path=os.path.join(OUT_DIR, "desktop_sources.png"))
    page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
    wait_render(page)
    page.screenshot(path=os.path.join(OUT_DIR, "desktop_footer.png"))

    # FAQ の開閉
    page.click(".faq-item:nth-of-type(2) summary")
    check(page.locator(".faq-item:nth-of-type(2)").get_attribute("open") is not None, "FAQ 2番目が開く")

    page.evaluate("window.scrollTo(0, 0)")
    wait_render(page)
    page.screenshot(path=os.path.join(OUT_DIR, "desktop_full.png"), full_page=True)
    ctx.close()

    # ---------- モバイル ----------
    ctx_m = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True, locale="ja-JP")
    mp = ctx_m.new_page()
    m_errors = []
    mp.on("pageerror", lambda e: m_errors.append(str(e)))
    mp.goto(URL, wait_until="load")
    wait_render(mp)
    check(not m_errors, f"モバイル JS エラーなし（{m_errors}）")
    m_overflow = mp.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check(m_overflow <= 0, f"モバイル(390px) 横オーバーフローなし（差分: {m_overflow}px）")
    check(mp.locator("#mobile-bar").is_visible(), "モバイル追従バーが表示される")
    check(text_of(mp, "#bar-tax") == "40.6万円" and "2,000万円" in text_of(mp, "#bar-ded"),
          f"追従バー表示: {text_of(mp, '#bar-tax')} / {text_of(mp, '#bar-ded')}")
    mp.click('.chip[data-sale-chip="2027"]')
    wait_render(mp)
    check(text_of(mp, "#bar-tax") == "446.9万円" and "対象外" in text_of(mp, "#bar-ded"),
          f"モバイル追従バー更新: {text_of(mp, '#bar-tax')} / {text_of(mp, '#bar-ded')}")
    mp.click('.chip[data-sale-chip="2028"]')
    wait_render(mp)
    mp.screenshot(path=os.path.join(OUT_DIR, "mobile_top.png"))
    mp.screenshot(path=os.path.join(OUT_DIR, "mobile_full.png"), full_page=True)
    # モバイルで比較カードまでスクロールして撮影
    mp.locator("#compare-title").scroll_into_view_if_needed()
    wait_render(mp)
    mp.screenshot(path=os.path.join(OUT_DIR, "mobile_compare.png"))
    # 早見表
    mp.locator("#table-title").scroll_into_view_if_needed()
    wait_render(mp)
    mp.screenshot(path=os.path.join(OUT_DIR, "mobile_table.png"))
    ctx_m.close()

    # ---------- その他の幅で横オーバーフローがないか ----------
    for w in (768, 360, 320):
        c = browser.new_context(viewport={"width": w, "height": 800}, device_scale_factor=1, locale="ja-JP")
        pg = c.new_page()
        pg.goto(URL, wait_until="load")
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
