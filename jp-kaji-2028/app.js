/*
 * 家事支援サービス・ベビーシッター税額控除シミュレーター — 画面ロジック
 * 計算そのものは calc.js（KajiCreditCalc）に置いている。
 */
(function () {
  'use strict';

  var Calc = window.KajiCreditCalc;
  if (!Calc) { return; }

  var state = { period: 'target' };

  function $(id) { return document.getElementById(id); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function fmtMan(yen) {
    if (!isFinite(yen)) { return '—'; }
    var v = Math.round(yen) / 10000;
    return v.toLocaleString('ja-JP', { maximumFractionDigits: 2 }) + '万円';
  }

  function fmtYen(yen) {
    if (!isFinite(yen)) { return '—'; }
    return Calc.formatYen(yen);
  }

  function fmtPct(rate) {
    var p = Math.round(rate * 1000) / 10;
    return p.toLocaleString('ja-JP') + '%';
  }

  function fmtNum(v) {
    var n = Number(v);
    if (!isFinite(n)) { return '—'; }
    return n.toLocaleString('ja-JP', { maximumFractionDigits: 2 });
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function selectedRadio(name, fallback) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : fallback;
  }

  function readInput() {
    return {
      period: state.period,
      sameLivelihood: $('sameLivelihood').checked,
      hasChildUnder13: $('hasChildUnder13').checked,
      hasChild13to18: $('hasChild13to18').checked,
      hasCareRelative: $('hasCareRelative').checked,
      careLiving: $('careLiving').value,
      hasDisabilityRelative: $('hasDisabilityRelative').checked,
      disabilityLiving: $('disabilityLiving').value,
      placeHome: $('placeHome').checked,
      notSpecialRelation: $('notSpecialRelation').checked,
      providerQualified: selectedRadio('providerQualified', 'unknown'),
      housekeepingPaidMan: $('housekeepingPaid').value,
      sitterPaidMan: $('sitterPaid').value,
      subsidyMan: $('subsidy').value,
      incomeTaxMan: $('incomeTax').value
    };
  }

  /* ---------- 表示 ---------- */

  function renderPeriodToggle() {
    $$('.period-btn').forEach(function (btn) {
      var active = btn.getAttribute('data-period') === state.period;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function syncOptionStyles() {
    $$('.option').forEach(function (label) {
      var input = label.querySelector('input');
      if (input) { label.classList.toggle('is-checked', input.checked); }
    });
  }

  function syncRelativeRows() {
    [['care-row', 'hasCareRelative', 'careLiving'], ['disability-row', 'hasDisabilityRelative', 'disabilityLiving']].forEach(function (def) {
      var row = $(def[0]);
      var cb = $(def[1]);
      var sel = $(def[2]);
      if (!row || !cb || !sel) { return; }
      row.classList.toggle('is-inactive', !cb.checked);
    });
  }

  function renderFlow(r) {
    var pill = $('result-pill');
    pill.textContent = r.overall.label;
    pill.className = 'pill ' + r.overall.pillClass;

    $('result-period').textContent = r.period.inPeriod
      ? r.period.label + '（令和10年1月1日〜令和14年12月31日）'
      : r.period.label + '（' + r.period.short + '）';

    $('limit-reason').textContent = r.overall.detail;

    var a = r.amounts;
    var items = [
      { key: 'housekeeping', name: '家事支援サービス', svc: r.services.housekeeping, paid: a.housekeepingPaidYen, excluded: a.excludedHousekeepingYen, counted: a.housekeepingCountedYen },
      { key: 'sitter', name: 'ベビーシッター', svc: r.services.sitter, paid: a.sitterPaidYen, excluded: a.excludedSitterYen, counted: a.sitterCountedYen }
    ];

    var html = '';
    items.forEach(function (it) {
      var svc = it.svc;
      var cls = svc.status === 'ok' ? 'is-ok' : (svc.status === 'conditional' ? 'is-conditional' : 'is-ng');
      var badge = svc.status === 'ok' ? '対象' : (svc.status === 'conditional' ? '対象（条件付き）' : '対象外');
      var reasonHtml = '';
      if (svc.reasons && svc.reasons.length) {
        reasonHtml = svc.reasons.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('');
      } else {
        reasonHtml = '<span>家族・利用場所などの要件を満たしています。</span>';
      }
      var amountLine;
      if (svc.eligible) {
        amountLine = '対象分の年間利用料 ' + esc(fmtMan(it.paid)) + ' → 控除対象 ' + esc(fmtMan(it.counted));
      } else if (it.excluded > 0) {
        amountLine = '入力された年間利用料 ' + esc(fmtMan(it.excluded)) + ' は対象外のため計算に含めていません';
      } else {
        amountLine = '対象となる利用料はありません';
      }
      html += '<div class="service-status ' + cls + '">' +
        '<div class="service-status-head">' +
        '<span class="service-status-name">' + esc(it.name) + '</span>' +
        '<span class="service-status-badge">' + esc(badge) + '</span>' +
        '</div>' +
        '<div class="service-status-reason">' + reasonHtml + '</div>' +
        '<p class="service-status-amount">' + amountLine + '</p>' +
        '</div>';
    });
    $('flow-services').innerHTML = html;
  }

  function renderMain(r) {
    var a = r.amounts;

    $('credit-value').textContent = fmtMan(a.appliedCreditYen);
    $('credit-yen').textContent = fmtYen(a.appliedCreditYen);
    $('counted-value').textContent = fmtMan(a.countedUsageYen);
    $('raw-credit-value').textContent = fmtMan(a.rawCreditYen);
    $('income-tax-value').textContent = a.incomeTaxProvided ? fmtMan(a.incomeTaxYen) : '上限なし';

    var summary = '家事支援 ' + fmtMan(a.housekeepingPaidYen) +
      ' ＋ ベビーシッター ' + fmtMan(a.sitterPaidYen) +
      ' − 補助金等 ' + fmtMan(a.subsidyUsedYen) +
      ' ＝ ' + fmtMan(a.netUsageYen) +
      ' → 控除対象利用料 ' + fmtMan(a.countedUsageYen) +
      ' × 20% ＝ ' + fmtYen(a.rawCreditYen);
    $('calc-summary').textContent = summary;

    // 内訳テーブル
    var rows = [];
    var hkLabel = '家事支援サービスの年間利用料（対象分）';
    if (a.excludedHousekeepingYen > 0) {
      hkLabel += ' ※対象外 ' + fmtMan(a.excludedHousekeepingYen) + ' を除く';
    }
    rows.push([hkLabel, fmtMan(a.housekeepingPaidYen)]);

    var stLabel = 'ベビーシッターの年間利用料（対象分）';
    if (a.excludedSitterYen > 0) {
      stLabel += ' ※対象外 ' + fmtMan(a.excludedSitterYen) + ' を除く';
    }
    rows.push([stLabel, fmtMan(a.sitterPaidYen)]);

    var subsidyText = a.subsidyUsedYen > 0 ? '−' + fmtMan(a.subsidyUsedYen) : '0万円';
    if (a.subsidyUnusedYen > 0) {
      subsidyText += '（対象利用料を超える ' + fmtMan(a.subsidyUnusedYen) + ' は使わない）';
    }
    rows.push(['補助金・割引券等の額', subsidyText]);
    rows.push(['補助金等控除後の利用料', fmtMan(a.netUsageYen)]);
    rows.push(['控除対象利用料（年間上限 50万円）', fmtMan(a.countedUsageYen)]);
    rows.push(['　うち家事支援サービス分（上限 50万円）', fmtMan(a.housekeepingCountedYen)]);
    rows.push(['　うちベビーシッター分（上限 50万円 − 家事支援利用料 ＝ ' + fmtMan(a.sitterCapYen) + '）', fmtMan(a.sitterCountedYen)]);
    rows.push(['税額控除額（控除対象利用料 × 20%）', fmtMan(a.rawCreditYen)]);
    rows.push(['その年分の所得税の額', a.incomeTaxProvided ? fmtMan(a.incomeTaxYen) : '未入力（上限なし）']);
    if (a.cappedByTax) {
      rows.push(['所得税の額を超えるため控除しきれない額', fmtYen(a.unusedCreditYen)]);
    }

    var html = '';
    rows.forEach(function (row) {
      html += '<tr><th scope="row">' + esc(row[0]) + '</th><td>' + esc(row[1]) + '</td></tr>';
    });
    html += '<tr class="is-total"><th scope="row">適用される税額控除額（目安）</th><td>' + esc(fmtMan(a.appliedCreditYen)) +
      '<span class="yen-sub">（' + esc(fmtYen(a.appliedCreditYen)) + '）</span></td></tr>';
    $('breakdown-body').innerHTML = html;

    // 注意書き
    var notes = [];
    var isDanger = false;
    if (!r.period.inPeriod) {
      isDanger = true;
      notes.push(r.period.reason + '。対象期間（2028年1月1日〜2032年12月31日）に支払う場合の目安は、支払い時期を「2028〜2032年」に切り替えてご確認ください。');
    }
    if (a.excludedHousekeepingYen > 0 || a.excludedSitterYen > 0) {
      notes.push('要件を満たしていないサービス（' + [a.excludedHousekeepingYen > 0 ? '家事支援サービス' : '', a.excludedSitterYen > 0 ? 'ベビーシッター' : ''].filter(Boolean).join('・') + '）の利用料は計算に含めていません。');
    }
    if (a.incomeTaxProvided === false) {
      notes.push('所得税の額が未入力のため、上限を適用せずに計算しています。');
    }
    if (a.cappedByTax) {
      notes.push('その年分の所得税の額（' + fmtYen(a.incomeTaxYen) + '）を超える ' + fmtYen(a.unusedCreditYen) + ' は控除できません。控除しきれない部分の取扱い（翌年への繰越・給付など）は大綱に記載がなく未確定です。');
    }
    if (a.subsidyYen > 0 && a.subsidyUnusedYen > 0) {
      notes.push('補助金・割引券等の額のうち ' + fmtYen(a.subsidyUnusedYen) + ' は、対象となる利用料を超えるため計算に使っていません（対象外のサービスの利用料に係る補助金等は含めずに入力してください）。');
    }
    if (a.netUsageYen > Calc.CONST.CAP_YEN) {
      notes.push('補助金等控除後の利用料のうち、年間上限50万円を超える ' + fmtMan(a.netUsageYen - Calc.CONST.CAP_YEN) + ' は控除の対象外です。');
    }
    if (r.overall.status === 'conditional' || r.overall.status === 'partial') {
      notes.push('サービス事業者の基準（事業者認定・国家資格等）は大綱段階では未確定です。対象事業者であることが確認できた場合の金額としてご利用ください。');
    }
    if (r.overall.status === 'not_eligible') {
      isDanger = true;
    }

    var noteEl = $('result-note');
    noteEl.innerHTML = notes.map(function (n) { return '<span>' + esc(n) + '</span>'; }).join('');
    noteEl.hidden = notes.length === 0;
    noteEl.classList.toggle('is-danger', isDanger);
  }

  function renderFiveYear(r) {
    var fy = r.fiveYear;
    var html = '';
    fy.years.forEach(function (y) {
      html += '<tr>' +
        '<th scope="row">' + esc(y.year + '年') + '<br><small>' + esc(y.reiwa) + '</small></th>' +
        '<td>' + esc(fmtMan(y.countedUsageYen)) + '</td>' +
        '<td>' + esc(fmtMan(y.rawCreditYen)) + '</td>' +
        '<td' + (y.cappedByTax ? ' class="is-capped"' : '') + '>' + esc(fmtMan(y.appliedCreditYen)) + '</td>' +
        '<td>' + esc(fmtMan(y.cumulativeYen)) + '</td>' +
        '</tr>';
    });
    $('fiveyear-body').innerHTML = html;

    $('fiveyear-total').textContent = '5年間の合計：' + fmtMan(fy.totalAppliedYen) +
      '（最大 ' + fmtMan(fy.maxTotalYen) + ' の ' + fy.percentOfMax + '%）';

    var pct = Math.max(0, Math.min(100, fy.percentOfMax));
    $('fiveyear-bar').style.width = pct + '%';

    var notes = [];
    if (!fy.inPeriod) {
      notes.push('支払い時期が対象期間外のため、5年間の試算は0円です。2028年〜2032年に支払う場合の目安は、支払い時期を「2028〜2032年」に切り替えてご確認ください。');
    } else if (fy.totalAppliedYen === 0) {
      notes.push('控除対象となる利用料がないため、5年間の税額控除は0円です。');
    } else if (r.amounts.cappedByTax) {
      notes.push('所得税の額による上限があるため、年間の控除額は ' + fmtMan(r.amounts.appliedCreditYen) + ' に制限されています。控除しきれない部分の取扱い（翌年への繰越・給付など）は大綱に記載がなく未確定です。');
    } else {
      notes.push('2028年〜2032年の各年に同じ利用料・同じ所得税の額で支払ったと仮定した単純計算です。年ごとに利用額が変わる場合は、毎年このシミュレーターで計算して合計してください。');
    }
    $('fiveyear-note').textContent = notes.join(' ');
  }

  function renderChecklist(r) {
    var icon = { pass: '✓', fail: '✕', warn: '!', info: '–' };
    var html = '';
    r.checks.forEach(function (chk) {
      html += '<li class="check-item is-' + chk.status + '">' +
        '<span class="check-icon" aria-hidden="true">' + icon[chk.status] + '</span>' +
        '<span class="check-text"><span class="check-label">' + esc(chk.label) + '</span>' +
        '<span class="check-detail">' + esc(chk.detail) + '</span></span></li>';
    });
    $('checklist').innerHTML = html;
  }

  function renderMobileBar(r) {
    $('bar-credit').textContent = fmtMan(r.amounts.appliedCreditYen);
    $('bar-sub').textContent = '控除対象利用料 ' + fmtMan(r.amounts.countedUsageYen);
  }

  function render() {
    var input = readInput();
    var r = Calc.evaluate(input);
    renderPeriodToggle();
    syncOptionStyles();
    syncRelativeRows();
    renderFlow(r);
    renderMain(r);
    renderFiveYear(r);
    renderChecklist(r);
    renderMobileBar(r);
  }

  /* ---------- 年収からの簡易目安 ---------- */

  function runIncomeEstimate() {
    var noteEl = $('income-estimate-note');
    var raw = $('annualIncome').value;
    var est = Calc.estimateIncomeTax(raw);
    if (!est.ok) {
      if (est.reason === 'high_income') {
        noteEl.textContent = '合計所得金額が2,350万円を超える年収は簡易計算の対象外です。所得税の額を直接入力してください。';
      } else {
        noteEl.textContent = '年収（給与収入）を入力してください。';
      }
      noteEl.className = 'helper-note is-warn';
      return;
    }
    var taxMan = Math.round(est.taxYen) / 10000;
    $('incomeTax').value = String(Math.round(taxMan * 100) / 100);
    var rateText = est.taxYen > 0 ? '（税率 ' + fmtPct(est.rate) + '）' : '（課税所得0円のため税額0円）';
    noteEl.textContent = '年収 ' + fmtNum(raw) + '万円 → 給与所得控除 ' + fmtMan(est.salaryDeductionYen) +
      ' → 給与所得 ' + fmtMan(est.salaryIncomeYen) +
      ' → 基礎控除 ' + fmtMan(est.basicDeductionYen) +
      ' → 課税所得 ' + fmtMan(est.taxableIncomeYen) +
      ' → 所得税の額（目安）' + fmtYen(est.taxYen) + rateText + 'を「その年分の所得税の額」に入力しました。';
    noteEl.className = 'helper-note is-ok';
    render();
  }

  /* ---------- 証憑チェックリスト ---------- */

  function updateEvidenceProgress() {
    var all = $$('.evidence-check');
    var done = all.filter(function (el) { return el.checked; }).length;
    var el = $('evidence-progress');
    if (el) { el.textContent = 'チェック済み：' + done + ' / ' + all.length + ' 項目'; }
  }

  /* ---------- 初期化 ---------- */

  function resetForm() {
    $('calc-form').reset();
    state.period = 'target';
    var note = $('income-estimate-note');
    if (note) {
      note.textContent = '年収（給与収入）を入れてボタンを押すと、上の「その年分の所得税の額」に目安を入力します。';
      note.className = 'helper-note';
    }
    render();
  }

  function init() {
    renderPeriodToggle();

    $$('.period-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = btn.getAttribute('data-period');
        state.period = (p === 'before' || p === 'after') ? p : 'target';
        render();
      });
    });

    $('calc-form').addEventListener('input', function (e) {
      if (e.target && e.target.id === 'annualIncome') { return; }
      render();
    });
    $('calc-form').addEventListener('change', function (e) {
      if (e.target && e.target.id === 'annualIncome') { return; }
      render();
    });

    $$('.chip[data-field]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var field = chip.getAttribute('data-field');
        var input = $(field);
        if (!input) { return; }
        input.value = chip.getAttribute('data-value');
        render();
      });
    });

    var resetBtn = $('reset-btn');
    if (resetBtn) { resetBtn.addEventListener('click', resetForm); }

    var estimateBtn = $('income-estimate-btn');
    if (estimateBtn) { estimateBtn.addEventListener('click', runIncomeEstimate); }

    // 数値入力の負の値を補正
    $$('input[type="number"]', $('calc-form')).forEach(function (el) {
      el.addEventListener('blur', function () {
        if (el.value !== '' && Number(el.value) < 0) { el.value = 0; render(); }
      });
    });

    // 証憑チェックリスト
    $$('.evidence-check').forEach(function (el) {
      el.addEventListener('change', updateEvidenceProgress);
    });
    updateEvidenceProgress();

    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
