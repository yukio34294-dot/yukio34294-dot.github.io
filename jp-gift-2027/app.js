/*
 * 住宅取得等資金の贈与税 非課税シミュレーター — 画面ロジック
 * 計算そのものは calc.js（GiftTaxCalc）に置いている。
 */
(function () {
  'use strict';

  var Calc = window.GiftTaxCalc;
  if (!Calc) { return; }

  var state = { year: '2027' };

  function $(id) { return document.getElementById(id); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function round1(v) { return Math.round(v * 10) / 10; }
  function round2(v) { return Math.round(v * 100) / 100; }

  function fmtNum(v) {
    if (!isFinite(v)) { return '—'; }
    var r = round2(v);
    return r.toLocaleString('ja-JP', { maximumFractionDigits: 2 });
  }

  // 万円表記（0.1万円=1,000円単位に四捨五入）
  function fmtMan(v) {
    if (!isFinite(v)) { return '—'; }
    var r = round1(v);
    return r.toLocaleString('ja-JP', { maximumFractionDigits: 1 }) + '万円';
  }

  function fmtManPlain(v) {
    if (!isFinite(v)) { return '—'; }
    return round1(v).toLocaleString('ja-JP', { maximumFractionDigits: 1 });
  }

  // 円表記（万円 × 10,000 を四捨五入）
  function fmtYen(v) {
    if (!isFinite(v)) { return '—'; }
    var yen = Math.round(v * 10000);
    return yen.toLocaleString('ja-JP') + '円';
  }

  function fmtPct(rate) {
    var p = Math.round(rate * 1000) / 10;
    return p.toLocaleString('ja-JP') + '%';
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
    var spouseEl = $('spouse');
    var spouse = spouseEl ? spouseEl.value : 'under40';
    return {
      year: state.year,
      giftAmount: $('giftAmount').value,
      age: $('age').value,
      totalIncome: $('totalIncome').value,
      propertyType: selectedRadio('propertyType', 'new'),
      quality: selectedRadio('quality', 'quality'),
      floorArea: $('floorArea').value,
      hasSpouse: spouse !== 'none',
      spouseUnder40: spouse === 'under40',
      childUnder18Cohabiting: $('childUnder18').checked,
      method: selectedRadio('method', 'annual_special'),
      isLineal: $('reqLineal').checked,
      japanResidence: $('reqJapan').checked,
      usesAllFunds: $('reqFunds').checked,
      livesInHouse: $('reqLive').checked,
      noPriorUse: $('reqPrior').checked,
      ownsAndLives: $('reqOwn').checked,
      usedNonTaxable: $('usedNonTaxable').value || 0
    };
  }

  /* ---------- 表示 ---------- */

  function syncOptionStyles() {
    $$('.option').forEach(function (label) {
      var input = label.querySelector('input');
      if (input) { label.classList.toggle('is-checked', input.checked); }
    });
  }

  function renderPeriod() {
    $$('.period-btn').forEach(function (btn) {
      var active = btn.getAttribute('data-year') === state.year;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function renderSpecialBadge(input, r) {
    var el = $('special-status');
    if (!el) { return; }
    var reasons = r.info.specialReasons || [];
    var isSpecial = r.info.isSpecial;
    var prefix = r.year === '2026' ? '（参考・2026年は特定受贈者の区分なし）' : '';
    if (isSpecial) {
      el.className = 'special-status is-on';
      el.textContent = '特定受贈者に該当します' + (reasons.length ? '（' + reasons.join('／') + '）' : '') + prefix;
    } else {
      el.className = 'special-status is-off';
      el.textContent = '特定受贈者に該当しません' + prefix;
    }
  }

  function renderMain(input, r) {
    var info = r.info;
    var sel = r.selected;
    var yearLabel = r.year === '2026' ? '2026年贈与（現行法）' : '2027年以降贈与（令和9年度与党大綱案）';
    $('result-period').textContent = yearLabel;

    var pill = $('result-pill');
    var pillText;
    var pillClass = 'pill';
    if (!info.eligible) {
      pillText = '非課税の要件を満たしていません';
      pillClass += ' pill-danger';
    } else if (info.expandedApplied) {
      pillText = '特定受贈者・拡充枠を適用';
      pillClass += ' pill-success';
    } else if (r.year === '2027' && info.isSpecial) {
      pillText = '特定受贈者（50㎡未満のため拡充枠外）';
      pillClass += ' pill-warn';
    } else if (r.year === '2027') {
      pillText = '現行相当の限度額（大綱に記載なし）';
      pillClass += ' pill-neutral';
    } else {
      pillText = '現行法の限度額';
      pillClass += ' pill-neutral';
    }
    pill.textContent = pillText;
    pill.className = pillClass;

    $('tax-value').textContent = fmtMan(sel.tax);
    $('tax-yen').textContent = fmtYen(sel.tax);

    $('limit-value').textContent = fmtMan(info.limit);
    $('non-taxable-value').textContent = fmtMan(sel.nonTaxable);
    $('taxable-value').textContent = fmtMan(sel.afterNonTaxable);

    // 限度額の理由
    var reason;
    if (!info.eligible) {
      reason = '要件未達のため非課税の特例は適用されません（非課税限度額 0万円）。';
    } else if (info.expandedApplied) {
      reason = info.label + ' ／ 特定受贈者・床面積50㎡以上 → 令和9年度大綱の拡充枠';
    } else if (r.year === '2027' && info.isSpecial) {
      reason = info.label + ' ／ 特定受贈者だが床面積50㎡未満 → 拡充枠は適用されず現行相当';
    } else if (r.year === '2027') {
      reason = info.label + ' ／ 特定受贈者に該当しないため現行相当（大綱に引上げの記載なし）';
    } else {
      reason = info.label + ' ／ 現行法（省エネ等住宅1,000万円・その他500万円）';
    }
    $('limit-reason').textContent = reason;

    // 内訳テーブル
    var rows = [];
    rows.push(['贈与を受ける金額', fmtMan(sel.giftAmount)]);
    rows.push(['非課税限度額', fmtMan(info.limit)]);
    rows.push(['非課税適用額', '−' + fmtMan(sel.nonTaxable)]);
    rows.push(['課税対象額（非課税適用後）', fmtMan(sel.afterNonTaxable)]);
    rows.push(['基礎控除（暦年・相続時精算共通）', '−' + fmtMan(sel.basicDeduction)]);
    if (sel.method === 'settlement') {
      rows.push(['特別控除（相続時精算課税）', '−' + fmtMan(sel.specialDeduction)]);
    }
    rows.push(['課税価格', fmtMan(sel.taxable)]);
    if (sel.method === 'settlement') {
      rows.push(['税率', '一律 ' + fmtPct(sel.rate)]);
    } else if (sel.taxable > 0) {
      rows.push(['適用税率（' + (sel.rateType === 'special' ? '特例税率' : '一般税率') + '）', fmtPct(sel.rate) + '（控除額 ' + fmtMan(sel.deduction) + '）']);
    } else {
      rows.push(['適用税率', (sel.rateType === 'special' ? '特例税率' : '一般税率') + '（課税価格0円のため税額0円）']);
    }

    var html = '';
    rows.forEach(function (row) {
      html += '<tr><th scope="row">' + esc(row[0]) + '</th><td>' + esc(row[1]) + '</td></tr>';
    });
    html += '<tr class="is-total"><th scope="row">推定贈与税額（目安）</th><td>' + esc(fmtMan(sel.tax)) + '<span class="yen-sub">（' + esc(fmtYen(sel.tax)) + '）</span></td></tr>';
    $('breakdown-body').innerHTML = html;

    // 注意書き
    var notes = [];
    if (!info.eligible) {
      notes.push('赤色の✕が付いた要件を満たしていないため、住宅取得等資金の非課税は適用されません。贈与額全額が課税対象の計算になります。');
    }
    if (r.year === '2027') {
      notes.push('2027年（令和9年）分は2026年12月18日公表の与党税制改正大綱に基づく試算であり、国会での法律成立前の内容です。');
    }
    if (r.fallbackToGeneral) {
      notes.push(r.fallbackReason === 'settlement_age'
        ? '受贈者が18歳未満のため、相続時精算課税は選択できません（暦年課税・一般税率で計算しています）。'
        : '受贈者が18歳未満のため、暦年課税の特例税率は適用できません（一般税率で計算しています）。');
    }
    if (info.eligible && info.used > 0) {
      notes.push('既に非課税の適用を受けた金額 ' + fmtMan(info.used) + ' を限度額から控除した残額で計算しています。');
    }
    var noteEl = $('result-note');
    noteEl.innerHTML = notes.map(function (n) { return '<span>' + esc(n) + '</span>'; }).join('');
    noteEl.hidden = notes.length === 0;
    noteEl.classList.toggle('is-danger', !info.eligible);
  }

  function renderComparison(r) {
    var c = r.comparison;
    function fill(prefix, summary) {
      $(prefix + '-limit').textContent = fmtMan(summary.limit);
      $(prefix + '-tax').textContent = fmtMan(summary.result.tax);
      var box = $(prefix + '-box');
      box.classList.toggle('is-selected', summary.year === r.year);
    }
    fill('cmp-2026', c.y2026);
    fill('cmp-2027', c.y2027);
    $('cmp-2026-year').textContent = '2026年贈与（現行法）';
    $('cmp-2027-year').textContent = '2027年贈与（与党大綱案）';

    var diff = $('compare-diff');
    var savings = c.savings;
    if (savings > 0.004) {
      diff.innerHTML = '2027年贈与のほうが推定贈与税額が <strong>' + esc(fmtMan(savings)) + '</strong>（' + esc(fmtYen(savings)) + '）少ない見込みです。';
      diff.className = 'compare-diff is-better';
    } else if (savings < -0.004) {
      diff.innerHTML = '2026年贈与のほうが推定贈与税額が <strong>' + esc(fmtMan(-savings)) + '</strong> 少ない見込みです。';
      diff.className = 'compare-diff is-worse';
    } else {
      diff.textContent = 'この条件では、2026年贈与と2027年贈与で推定贈与税額に差はありません。';
      diff.className = 'compare-diff';
    }
  }

  function renderMethods(r) {
    var m = r.methods;
    var selectedKey = r.fallbackToGeneral ? 'annualGeneral' : r.selectedKey;
    var cols = [
      { key: 'annualSpecial', label: '暦年課税<br><small>特例税率</small>', res: m.annualSpecial },
      { key: 'annualGeneral', label: '暦年課税<br><small>一般税率</small>', res: m.annualGeneral },
      { key: 'settlement', label: '相続時精算課税<br><small>特別控除2,500万円</small>', res: m.settlement }
    ];

    var head = '<tr><th scope="col">項目</th>';
    cols.forEach(function (col) {
      head += '<th scope="col" class="' + (col.key === selectedKey ? 'is-selected' : '') + '">' + col.label + '</th>';
    });
    head += '</tr>';
    $('methods-head').innerHTML = head;

    var rowDefs = [
      ['非課税適用額', function (x) { return fmtMan(x.nonTaxable); }],
      ['基礎控除', function (x) { return '−' + fmtMan(x.basicDeduction); }],
      ['特別控除', function (x) { return x.method === 'settlement' ? '−' + fmtMan(x.specialDeduction) : '—'; }],
      ['課税価格', function (x) { return fmtMan(x.taxable); }],
      ['税率', function (x) { return x.method === 'settlement' ? '一律' + fmtPct(x.rate) : (x.taxable > 0 ? fmtPct(x.rate) : (x.rateType === 'special' ? '特例' : '一般')); }],
      ['推定贈与税額', function (x) { return fmtMan(x.tax); }]
    ];

    var body = '';
    rowDefs.forEach(function (def) {
      var isTotal = def[0] === '推定贈与税額';
      body += '<tr' + (isTotal ? ' class="is-total"' : '') + '><th scope="row">' + def[0] + '</th>';
      cols.forEach(function (col) {
        var cls = col.key === selectedKey ? 'is-selected' : '';
        body += '<td class="' + cls + '">' + esc(def[1](col.res)) + '</td>';
      });
      body += '</tr>';
    });
    $('methods-body').innerHTML = body;

    var t = $('methods-summary');
    t.textContent = 'この条件での推定贈与税額：暦年課税（特例税率）' + fmtMan(m.annualSpecial.tax) +
      ' ／ 暦年課税（一般税率）' + fmtMan(m.annualGeneral.tax) +
      ' ／ 相続時精算課税' + fmtMan(m.settlement.tax) + '。';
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
    $('bar-tax').textContent = fmtMan(r.selected.tax);
    $('bar-limit').textContent = '非課税限度額 ' + fmtMan(r.info.limit);
  }

  function render() {
    var input = readInput();
    var r = Calc.evaluate(input);
    renderPeriod();
    syncOptionStyles();
    renderSpecialBadge(input, r);
    renderMain(input, r);
    renderComparison(r);
    renderMethods(r);
    renderChecklist(r);
    renderMobileBar(r);
  }

  /* ---------- 初期化 ---------- */

  function setGift(value) {
    $('giftAmount').value = value;
    render();
    $('giftAmount').focus();
  }

  function resetForm() {
    $('calc-form').reset();
    state.year = '2027';
    // チェックボックス類は reset() で初期状態（checked属性どおり）に戻る
    render();
  }

  function init() {
    renderPeriod();

    $$('.period-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.year = btn.getAttribute('data-year') === '2026' ? '2026' : '2027';
        render();
      });
    });

    $('calc-form').addEventListener('input', function (e) {
      if (e.target && e.target.name === 'year') { return; }
      render();
    });
    $('calc-form').addEventListener('change', render);

    $$('.chip[data-gift]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        setGift(chip.getAttribute('data-gift'));
      });
    });

    var resetBtn = $('reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', resetForm);
    }

    // 数値入力の負の値を補正
    $$('input[type="number"]', $('calc-form')).forEach(function (el) {
      el.addEventListener('blur', function () {
        if (el.value !== '' && Number(el.value) < 0) { el.value = 0; render(); }
      });
    });

    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
