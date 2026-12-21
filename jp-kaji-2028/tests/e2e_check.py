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
      python3 tests/e2e_check.py http://127.0.0.1:8766/index.html /workspace/tmp/web_jp_kaji_shots
"""
import os
import sys

os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", "/workspace/tmp/pw-browsers")
os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/tmp/chromelibs/usr/lib/x86_64-linux-gnu:" + os.environ.get("LD_LIBRARY_PATH", ""))

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8766/index.html"
OUT_DIR = sys.argv[2] if len(sys.argv) > 2 else "/workspace/tmp/web_jp_kaji_shots"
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
    page.wait_for_timeout(90)


def block_analytics(page):
    # テスト環境では外部の GA4 スクリプトを空の JS で代替する（ページ本体の動作確認には不要）
    page.route("https://www.googletagmanager.com/**", lambda route: route.fulfill(status=200, content_type="application/javascript", body=""))


with sync_playwright() as p:
    browser = p.chromium.launch()

    # ---------- デスクトップ ----------
    ctx = browser.new_context(viewport={"width": 1280, "height": 900}, device_scale_factor=1)
    page = ctx.new_page()
    console_errors = []
    page_errors = []
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" and "googletagmanager" not in m.text else None)
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    block_analytics(page)
    page.goto(URL, wait_until="networkidle")
    wait_render(page)

    check(not page_errors, f"JS 実行時エラーなし（pageerror: {page_errors}）")
    check(not console_errors, f"コンソールエラーなし（console: {console_errors}）")

    # メタ情報
    check(page.locator('meta[name="naver-site-verification"]').get_attribute("content") == "375f9519626988cdb8a08de8fa53bc2d565f07ec", "naver-site-verification メタタグ")
    check(page.locator('script[src="https://www.googletagmanager.com/gtag/js?id=G-ZM87JR21ND"]').count() == 1, "GA4 gtag.js スニペット")
    check(page.locator('link[rel="canonical"]').get_attribute("href") == "https://yukio34294-dot.github.io/jp-kaji-2028/", "canonical URL")
    check(page.locator('meta[property="og:url"]').get_attribute("content") == "https://yukio34294-dot.github.io/jp-kaji-2028/", "og:url")
    check(page.locator('meta[property="og:image"]').get_attribute("content") == "https://yukio34294-dot.github.io/jp-kaji-2028/og-image.png", "og:image")
    check(page.locator('a[href="https://yukio34294-dot.github.io/jp-gift-2027/"]').count() >= 1, "関連ツールに jp-gift-2027 へのリンク")

    # 初期状態（2028〜2032年・同居13歳未満の子・事業者基準わからない・家事支援20万円・シッター30万円・補助金0・所得税20万円）
    check(text_of(page, "#credit-value") == "10万円", f"初期状態の税額控除額 = 10万円（実際: {text_of(page, '#credit-value')}）")
    check(text_of(page, "#credit-yen") == "100,000円", f"円表記 = 100,000円（実際: {text_of(page, '#credit-yen')}）")
    check(text_of(page, "#counted-value") == "50万円", f"控除対象利用料 = 50万円（実際: {text_of(page, '#counted-value')}）")
    check(text_of(page, "#raw-credit-value") == "10万円", f"税額控除額（20%）= 10万円（実際: {text_of(page, '#raw-credit-value')}）")
    check(text_of(page, "#income-tax-value") == "20万円", f"所得税の額（上限）= 20万円（実際: {text_of(page, '#income-tax-value')}）")
    check("対象となる可能性があります" in text_of(page, "#result-pill"), f"初期状態のピル: {text_of(page, '#result-pill')}")
    check(text_of(page, "#result-period").startswith("2028年〜2032年の支払い"), f"期間表示: {text_of(page, '#result-period')}")
    check("要件を満たしますが" in text_of(page, "#limit-reason"), f"判定詳細: {text_of(page, '#limit-reason')[:60]}")
    check(page.locator("#flow-services .service-status.is-conditional").count() == 2, "サービス別判定: 2件とも条件付き対象")
    flow_text = text_of(page, "#flow-services")
    check("家事支援サービス" in flow_text and "ベビーシッター" in flow_text, "サービス別判定に家事支援・ベビーシッターの両方")
    breakdown_text = text_of(page, "#breakdown-body")
    check("適用される税額控除額（目安）" in breakdown_text and "100,000円" in breakdown_text, "内訳テーブルに合計 100,000円")
    check("上限 50万円 − 家事支援利用料 ＝ 30万円" in breakdown_text, "ベビーシッターの上限（50万円 − 家事支援利用料）を表示")

    check("50万円" in text_of(page, "#fiveyear-total") and "100%" in text_of(page, "#fiveyear-total"), f"5年合計表示: {text_of(page, '#fiveyear-total')}")
    check(page.locator("#fiveyear-body tr").count() == 5, "5年テーブルは5行")
    fy_first = text_of(page, "#fiveyear-body tr:first-child")
    check("2028年" in fy_first and "令和10年" in fy_first, f"5年テーブル先頭行: {fy_first[:40]}")
    check(page.locator("#checklist .check-item").count() == 8, f"要件チェックは8項目（実際: {page.locator('#checklist .check-item').count()}）")
    check(page.locator("#checklist .check-item.is-warn").count() == 1, "初期状態は事業者基準の warn が1件")

    overflow = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check(overflow <= 0, f"PC(1280px) 横オーバーフローなし（差分: {overflow}px）")
    page.screenshot(path=os.path.join(OUT_DIR, "desktop_top.png"))

    # 事業者基準「満たす」→ 対象
    page.check('input[name="providerQualified"][value="yes"]')
    wait_render(page)
    check("対象です（家事支援・ベビーシッター）" in text_of(page, "#result-pill"), f"事業者基準 yes のピル: {text_of(page, '#result-pill')}")
    check(page.locator("#flow-services .service-status.is-ok").count() == 2, "事業者基準 yes は2件とも is-ok")
    check(page.locator("#checklist .check-item.is-warn").count() == 0, "事業者基準 yes で warn なし")

    # 家事支援30万円・シッター40万円 → 合計上限50万円
    page.fill("#housekeepingPaid", "30")
    page.fill("#sitterPaid", "40")
    wait_render(page)
    check(text_of(page, "#counted-value") == "50万円", f"30+40万円 → 控除対象 50万円（実際: {text_of(page, '#counted-value')}）")
    check(text_of(page, "#credit-value") == "10万円", f"30+40万円 → 控除 10万円（実際: {text_of(page, '#credit-value')}）")
    check("上限 50万円 − 家事支援利用料 ＝ 20万円" in text_of(page, "#breakdown-body"), "30+40万円 → シッター上限 20万円を表示")
    page.screenshot(path=os.path.join(OUT_DIR, "results_desktop_30_40.png"))

    # 家事支援60万円・シッター10万円 → シッター上限0円
    page.click('.chip[data-field="housekeepingPaid"][data-value="60"]') if page.locator('.chip[data-field="housekeepingPaid"][data-value="60"]').count() else page.fill("#housekeepingPaid", "60")
    page.fill("#sitterPaid", "10")
    wait_render(page)
    check(page.input_value("#housekeepingPaid") == "60", "家事支援60万円（手入力）")
    check(text_of(page, "#counted-value") == "50万円", f"家事支援60万円+シッター10万円 → 控除対象 50万円（実際: {text_of(page, '#counted-value')}）")
    check("上限 50万円 − 家事支援利用料 ＝ 0万円" in text_of(page, "#breakdown-body"), "家事支援60万円 → シッター上限 0万円を表示")
    check(text_of(page, "#raw-credit-value") == "10万円", "家事支援60万円 → 控除 10万円")

    # チップ入力で家事支援20万円・シッター30万円に戻し、補助金10万円 → 8万円
    page.click('.chip[data-field="housekeepingPaid"][data-value="20"]')
    page.click('.chip[data-field="sitterPaid"][data-value="30"]')
    page.click('.chip[data-field="subsidy"][data-value="10"]')
    wait_render(page)
    check(text_of(page, "#counted-value") == "40万円", f"補助金10万円 → 控除対象 40万円（実際: {text_of(page, '#counted-value')}）")
    check(text_of(page, "#credit-value") == "8万円", f"補助金10万円 → 控除 8万円（実際: {text_of(page, '#credit-value')}）")
    check(text_of(page, "#credit-yen") == "80,000円", f"補助金10万円 → 80,000円（実際: {text_of(page, '#credit-yen')}）")
    check("−10万円" in text_of(page, "#breakdown-body"), "内訳に −10万円 の補助金")

    # 所得税の額 6万円 → 上限キャップ
    page.fill("#subsidy", "0")
    page.fill("#incomeTax", "6")
    wait_render(page)
    check(text_of(page, "#credit-value") == "6万円", f"所得税6万円 → 控除は上限適用後 6万円（実際: {text_of(page, '#credit-value')}）")
    check(text_of(page, "#raw-credit-value") == "10万円", "所得税6万円 → 税額控除額（20%）は 10万円のまま")
    check("控除しきれない" in text_of(page, "#result-note"), "上限キャップの注意書きを表示")
    check("40,000円" in text_of(page, "#result-note"), "控除しきれない額 40,000円 を表示")
    check("30万円" in text_of(page, "#fiveyear-total") and "60%" in text_of(page, "#fiveyear-total"), f"上限キャップ時の5年合計: {text_of(page, '#fiveyear-total')}")
    page.locator("#results").screenshot(path=os.path.join(OUT_DIR, "results_desktop_capped.png"))

    # 支払い時期を「〜2027年」に → 対象外
    page.click('.period-btn[data-period="before"]')
    wait_render(page)
    check("支払い時期が対象期間外です" in text_of(page, "#result-pill"), f"2027年以前のピル: {text_of(page, '#result-pill')}")
    check(text_of(page, "#credit-value") == "0万円", f"2027年以前 → 控除 0万円（実際: {text_of(page, '#credit-value')}）")
    check(page.locator("#result-note.is-danger").count() == 1, "対象期間外は注意書きが danger 表示")
    check(page.locator("#flow-services .service-status.is-ng").count() == 2, "対象期間外は2件とも対象外")
    check("0万円" in text_of(page, "#fiveyear-total"), f"対象期間外の5年合計: {text_of(page, '#fiveyear-total')}")
    page.locator("#results").screenshot(path=os.path.join(OUT_DIR, "results_desktop_2027_out.png"))
    page.click('.period-btn[data-period="after"]')
    wait_render(page)
    check("支払い時期が対象期間外です" in text_of(page, "#result-pill"), "2033年以後も対象期間外")
    page.click('.period-btn[data-period="target"]')
    wait_render(page)
    check("対象です（家事支援・ベビーシッター）" in text_of(page, "#result-pill"), "2028〜2032年に戻すと対象に復帰")

    # 初期化してから、13〜18歳の子のみ → 家事支援のみ対象
    page.click("#reset-btn")
    wait_render(page)
    check(page.input_value("#housekeepingPaid") == "20" and text_of(page, "#credit-value") == "10万円", "初期値に戻すでリセットされる")
    check(page.is_checked('input[name="providerQualified"][value="unknown"]'), "リセット後 providerQualified=unknown")
    check(page.locator('.period-btn[data-period="target"]').get_attribute("aria-pressed") == "true", "リセット後 2028〜2032年が選択")

    page.uncheck("#hasChildUnder13")
    page.check("#hasChild13to18")
    wait_render(page)
    check("家事支援サービスのみ対象" in text_of(page, "#result-pill"), f"13〜18歳のみのピル: {text_of(page, '#result-pill')}")
    check(text_of(page, "#credit-value") == "4万円", f"13〜18歳のみ → 家事支援20万円の20% = 4万円（実際: {text_of(page, '#credit-value')}）")
    check("計算に含めていません" in text_of(page, "#flow-services"), "対象外のシッター利用料を除外した旨を表示")
    check(page.locator("#checklist .check-item.is-fail").count() == 1, "要件チェックに fail が1件（ベビーシッターの対象親族）")
    page.locator("#results").screenshot(path=os.path.join(OUT_DIR, "results_desktop_housekeeping_only.png"))

    # 要介護親族（施設入所中 → 対象外、別居・施設未入所 → 対象）
    page.uncheck("#hasChild13to18")
    page.check("#hasCareRelative")
    wait_render(page)
    check(text_of(page, "#credit-value") == "4万円", f"要介護親族（同居）→ 家事支援のみ 4万円（実際: {text_of(page, '#credit-value')}）")
    page.select_option("#careLiving", "facility")
    wait_render(page)
    check("対象要件を満たしていません" in text_of(page, "#result-pill"), f"施設入所中は対象外のピル: {text_of(page, '#result-pill')}")
    check(text_of(page, "#credit-value") == "0万円", f"施設入所中 → 0万円（実際: {text_of(page, '#credit-value')}）")
    page.select_option("#careLiving", "separate")
    wait_render(page)
    check(text_of(page, "#credit-value") == "4万円", f"別居（施設未入所）→ 4万円（実際: {text_of(page, '#credit-value')}）")
    page.select_option("#careLiving", "cohabiting")
    page.uncheck("#hasCareRelative")
    wait_render(page)

    # 利用場所・特別関係・事業者基準の不足
    page.click("#reset-btn")
    page.uncheck("#placeHome")
    wait_render(page)
    check("対象要件を満たしていません" in text_of(page, "#result-pill"), "自宅以外 → 対象要件を満たさない")
    check(text_of(page, "#credit-value") == "0万円", "自宅以外 → 0万円")
    page.check("#placeHome")
    page.uncheck("#notSpecialRelation")
    wait_render(page)
    check(text_of(page, "#credit-value") == "0万円", "特別の関係あり → 0万円")
    page.check("#notSpecialRelation")
    page.check('input[name="providerQualified"][value="no"]')
    wait_render(page)
    check(text_of(page, "#credit-value") == "0万円", "事業者基準 no → 0万円")
    check(page.locator("#checklist .check-item.is-fail").count() >= 1, "事業者基準 no は要件チェックに fail")

    # 年収から簡易目安
    page.click("#reset-btn")
    wait_render(page)
    page.click("#income-helper summary")
    page.fill("#annualIncome", "500")
    page.click("#income-estimate-btn")
    wait_render(page)
    check(page.input_value("#incomeTax") == "19.65", f"年収500万円 → 所得税の額 19.65万円（実際: {page.input_value('#incomeTax')}）")
    check("196,500円" in text_of(page, "#income-estimate-note"), f"年収500万円の目安表示: {text_of(page, '#income-estimate-note')[:80]}")
    check(text_of(page, "#credit-value") == "10万円", "年収500万円（所得税19.65万円）→ 控除 10万円")
    page.fill("#annualIncome", "300")
    page.click("#income-estimate-btn")
    wait_render(page)
    check(page.input_value("#incomeTax") == "7", f"年収300万円 → 所得税の額 7万円（実際: {page.input_value('#incomeTax')}）")
    check(text_of(page, "#credit-value") == "7万円", f"年収300万円 → 上限7万円（実際: {text_of(page, '#credit-value')}）")
    page.fill("#annualIncome", "3000")
    page.click("#income-estimate-btn")
    wait_render(page)
    check("対象外" in text_of(page, "#income-estimate-note"), "年収3000万円は簡易計算の対象外を表示")

    # 証憑チェックリスト
    page.check("#ev1")
    page.check("#ev2")
    wait_render(page)
    check(text_of(page, "#evidence-progress") == "チェック済み：2 / 7 項目", f"証憑チェックリスト進捗: {text_of(page, '#evidence-progress')}")

    # 見出し・セクションのスクリーンショット（固定ヘッダーが重ならないよう一時的に static にする）
    page.evaluate("document.querySelector('.site-header').style.position = 'static'")
    for sel, name in (("#limits", "limits_desktop.png"), ("#requirements", "requirements_desktop.png"), ("#pending", "pending_desktop.png"), ("#faq", "faq_desktop.png")):
        page.locator(sel).scroll_into_view_if_needed()
        wait_render(page)
        page.locator(sel).screenshot(path=os.path.join(OUT_DIR, name))
    page.evaluate("document.querySelector('.site-header').style.position = ''")

    # FAQ 開閉
    page.click("#faq .faq-item:nth-of-type(2) summary")
    check(page.locator("#faq .faq-item:nth-of-type(2)").get_attribute("open") is not None, "FAQ 2番目が開く")

    page.click("#reset-btn")
    page.evaluate("window.scrollTo(0, 0)")
    wait_render(page)
    page.screenshot(path=os.path.join(OUT_DIR, "desktop_full.png"), full_page=True)
    ctx.close()

    # ---------- モバイル ----------
    ctx_m = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True)
    mp = ctx_m.new_page()
    m_errors = []
    mp.on("pageerror", lambda e: m_errors.append(str(e)))
    block_analytics(mp)
    mp.goto(URL, wait_until="networkidle")
    wait_render(mp)
    check(not m_errors, f"モバイル JS エラーなし（{m_errors}）")
    m_overflow = mp.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check(m_overflow <= 0, f"モバイル(390px) 横オーバーフローなし（差分: {m_overflow}px）")
    check(mp.locator("#mobile-bar").is_visible(), "モバイル追従バーが表示される")
    check(text_of(mp, "#bar-credit") == "10万円" and "50万円" in text_of(mp, "#bar-sub"), f"追従バー表示: {text_of(mp, '#bar-credit')} / {text_of(mp, '#bar-sub')}")
    mp.screenshot(path=os.path.join(OUT_DIR, "mobile_top.png"))
    mp.screenshot(path=os.path.join(OUT_DIR, "mobile_hero.png"))
    mp.locator("#calc-form").scroll_into_view_if_needed()
    wait_render(mp)
    mp.locator("#calc-form").screenshot(path=os.path.join(OUT_DIR, "form_mobile.png"))
    mp.locator("#results").scroll_into_view_if_needed()
    wait_render(mp)
    mp.screenshot(path=os.path.join(OUT_DIR, "results_mobile.png"))
    mp.screenshot(path=os.path.join(OUT_DIR, "mobile_full.png"), full_page=True)
    # モバイルで時期トグルを〜2027年に
    mp.locator('.period-btn[data-period="before"]').scroll_into_view_if_needed()
    mp.click('.period-btn[data-period="before"]')
    wait_render(mp)
    check(text_of(mp, "#bar-credit") == "0万円", f"モバイル追従バー更新: {text_of(mp, '#bar-credit')}")
    ctx_m.close()

    # ---------- その他の幅で横オーバーフローがないか ----------
    for w in (768, 360, 320):
        c = browser.new_context(viewport={"width": w, "height": 800}, device_scale_factor=1)
        pg = c.new_page()
        block_analytics(pg)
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
