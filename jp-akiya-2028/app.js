/*
 * 相続空き家 3,000万円特別控除（2028年改正対応）判定＆売却税シミュレーター — 画面ロジック
 * 計算そのものは calc.js（AkiyaCalc）に置いている。
 */
(function () {
  'use strict';

  var Calc = window.AkiyaCalc;
  if (!Calc) { return; }

  function $(id) { return document.getElementById(id); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function round1(v) { return Math.round(v * 10) / 10; }
  function round2(v) { return Math.round(v * 100) / 100; }

  function fmtNum(v) {
    if (!isFinite(v)) { return '—'; }
    var r = round2(v);
    return r.toLocaleString('ja-JP', { maximumFractionDigits: 2 });
  }

  function fmtMan(v) {
    if (!isFinite(v)) { return '—'; }
    if (Math.abs(v) < 0.005) { return '0万円'; }
    var r = round1(v);
    return r.toLocaleString('ja-JP', { maximumFractionDigits: 1 }) + '万円';
  }

  function fmtYen(v) {
    if (!isFinite(v)) { return '—'; }
    var yen = Math.round(v * 10000);
    return yen.toLocaleString('ja-JP') + '円';
  }

  function fmtSignedMan(v) {
    if (!isFinite(v)) { return '—'; }
    var r = round1(v);
    return (r > 0 ? '+' : '') + r.toLocaleString('ja-JP', { maximumFractionDigits: 1 }) + '万円';
  }

  function fmtPct(p) {
    if (!isFinite(p)) { return '—'; }
    return (Math.round(p * 10) / 10).toLocaleString('ja-JP', { maximumFractionDigits: 1 }) + '%';
  }

  function fmtDateJP(s) {
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) { return '—'; }
    var y = parseInt(s.slice(0, 4), 10);
    var m = parseInt(s.slice(5, 7), 10);
    var d = parseInt(s.slice(8, 10), 10);
    return y + '年' + m + '月' + d + '日';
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
      buildPeriod: selectedRadio('buildPeriod', 'new'),
      deathDate: $('deathDate').value,
      saleDate: $('saleDate').value,
      heirs: selectedRadio('heirs', '1_2'),
      deceasedUse: selectedRadio('deceasedUse', 'alone'),
      afterUse: selectedRadio('afterUse', 'vacant'),
      ownership: selectedRadio('ownership', 'single'),
      salePrice: $('salePrice').value,
      acquisitionCost: $('acquisitionCost').value,
      useEstimatedCost: $('useEstimatedCost').checked,
      transferCost: $('transferCost').value,
      holdingCost: $('holdingCost').value,
      seismicOk: $('seismicOk').checked,
      unrelatedBuyer: $('reqUnrelated').checked,
      noOtherSpecial: $('reqNoOther').checked,
      noPriorUse: $('reqNoPrior').checked
    };
  }

  /* ---------- フォームの補助表示 ---------- */

  function syncOptionStyles() {
    $$('.option').forEach(function (label) {
      var input = label.querySelector('input');
      if (input) { label.classList.toggle('is-checked', input.checked); }
    });
  }

  function renderConditionalFields(input, r) {
    // 耐震チェックは昭和56年5月31日以前の家屋のときだけ表示
    var seismicField = $('seismic-field');
    if (seismicField) { seismicField.hidden = input.buildPeriod !== 'old'; }
    var seismicNote = $('seismic-note');
    if (seismicNote) { seismicNote.hidden = input.buildPeriod !== 'new'; }

    // 概算取得費
    var acqInput = $('acquisitionCost');
    var est = input.useEstimatedCost;
    acqInput.disabled = est;
    var estNote = $('acq-estimated-note');
    if (estNote) {
      estNote.hidden = !est;
      if (est) {
        var v = Math.max(0, parseFloat(input.salePrice) || 0) * Calc.CONST.ESTIMATED_COST_RATE;
        estNote.textContent = '概算取得費（譲渡価額の5%）：' + fmtMan(v) + 'で計算しています';
      }
    }

    // 期限年チップのラベル
    var finalLabel = $('chip-final-label');
    if (finalLabel) {
      var dY = r.dates.deadlineYear;
      finalLabel.textContent = dY ? '期限年（' + dY + '年）' : '期限年';
    }

    // 販売日チップの active 表示
    var saleYear = r.dates.saleYear;
    var dY2 = r.dates.deadlineYear;
    $$('.chip[data-sale-chip]').forEach(function (chip) {
      var kind = chip.getAttribute('data-sale-chip');
      var active = false;
      if (kind === '2027') { active = saleYear === 2027 && !(dY2 === 2027); }
      else if (kind === '2028') { active = saleYear === 2028 && dY2 !== 2028; }
      else if (kind === 'final') { active = !!dY2 && saleYear === dY2 && dY2 !== 2027; }
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  /* ---------- メイン結果 ---------- */

  function renderMain(r) {
    var tax = r.tax;
    var pill = $('result-pill');
    var pillText;
    var pillClass = 'pill';
    if (!r.eligible) {
      pillText = '特別控除の対象外';
      pillClass += ' pill-danger';
    } else if (r.heirs3Unknown) {
      pillText = '対象（相続人3人以上は大綱に記載なし）';
      pillClass += ' pill-warn';
    } else if (r.input.deceasedUse === 'facility') {
      pillText = '対象（老人ホーム等・一定要件）';
      pillClass += ' pill-warn';
    } else {
      pillText = '特別控除の対象';
      pillClass += ' pill-success';
    }
    pill.textContent = pillText;
    pill.className = pillClass;

    var period;
    if (r.dates.isReformSale) {
      period = '譲渡予定日：' + fmtDateJP(r.input.saleDate) + ' ／ 令和10年1月1日以後の譲渡（大綱改正後）';
    } else {
      period = '譲渡予定日：' + fmtDateJP(r.input.saleDate) + ' ／ 令和9年12月31日までの譲渡（現行法）';
    }
    $('result-period').textContent = period;

    $('tax-value').textContent = fmtMan(tax.totalTax);
    $('tax-yen').textContent = fmtYen(tax.totalTax);

    $('deduction-value').textContent = fmtMan(r.deduction);
    $('taxable-value').textContent = fmtMan(tax.taxable);
    $('net-value').textContent = fmtMan(tax.net);

    $('deduction-reason').textContent = r.deductionReason;

    // 内訳
    var rows = [];
    rows.push(['譲渡価額（売却代金）', fmtMan(tax.price)]);
    rows.push([
      r.acquisition.estimated ? '取得費（概算取得費・譲渡価額の5%）' : '取得費（購入代金・改良費など）',
      '−' + fmtMan(tax.acqCost)
    ]);
    rows.push(['譲渡費用（仲介手数料・測量費・解体費など）', '−' + fmtMan(tax.transferCost)]);
    rows.push([
      '譲渡所得（特別控除前）',
      tax.gain >= 0 ? fmtMan(tax.gain) : fmtMan(tax.gain) + '（譲渡損失）'
    ]);
    rows.push([
      '特別控除額（空き家の3,000万円特別控除）',
      '−' + fmtMan(tax.deductionApplied)
    ]);
    rows.push(['課税長期譲渡所得', fmtMan(tax.taxable)]);
    rows.push(['所得税（15%）', fmtMan(tax.incomeTax)]);
    rows.push(['復興特別所得税（所得税額×2.1%）', fmtMan(tax.reconstructionTax)]);
    rows.push(['住民税（5%）', fmtMan(tax.residentTax)]);

    var html = '';
    rows.forEach(function (row) {
      html += '<tr><th scope="row">' + esc(row[0]) + '</th><td>' + esc(row[1]) + '</td></tr>';
    });
    html += '<tr class="is-total"><th scope="row">推定税額（目安・長期譲渡所得20.315%）</th><td>' +
      esc(fmtMan(tax.totalTax)) + '<span class="yen-sub">（' + esc(fmtYen(tax.totalTax)) + '）</span></td></tr>';
    html += '<tr class="is-total"><th scope="row">実手取り目安（売却代金 − 譲渡費用 − 税額）</th><td>' +
      esc(fmtMan(tax.net)) + '<span class="yen-sub">（' + esc(fmtYen(tax.net)) + '）</span></td></tr>';
    $('breakdown-body').innerHTML = html;

    // 注意・未確定
    var notes = [];
    if (!r.eligible) {
      notes.push('赤色の✕が付いた要件を満たしていないため、特別控除は適用されません（控除額0万円で計算しています）。');
    }
    if (r.deduction > 0 && r.deduction > tax.positiveGain) {
      notes.push('特別控除額は譲渡所得の金額が上限です（控除しきれない部分は切り捨て）。実際に適用された控除額は' + fmtMan(tax.deductionApplied) + 'です。');
    }
    if (tax.gain < 0) {
      notes.push('譲渡所得が赤字のため税額は0円です（土地・建物の譲渡損失は原則として他の所得と通算できません）。');
    }
    if (r.input.useEstimatedCost) {
      notes.push('取得費が不明との入力のため、譲渡価額の5%（概算取得費・国税庁 No.3208）で計算しています。');
    }
    r.warnings.forEach(function (w) { notes.push(w); });
    r.unknowns.forEach(function (u) { notes.push(u.text); });
    if (r.dates.isReformSale) {
      notes.push('令和10年（2028年）1月1日以後の譲渡分は、2026年12月18日公表の令和9年度与党税制改正大綱に基づく試算であり、国会での法律成立前の内容です。');
    }
    notes.push('税率は長期譲渡所得（所有期間5年超）の所得税15%・復興特別所得税0.315%・住民税5%＝20.315%で計算しています。所有期間が5年以下の場合は短期譲渡所得（39.63%）になります。');

    var noteEl = $('result-note');
    noteEl.innerHTML = notes.map(function (n) { return '<span>' + esc(n) + '</span>'; }).join('');
    noteEl.hidden = notes.length === 0;
    noteEl.classList.toggle('is-danger', !r.eligible);
  }

  /* ---------- 2027年 vs 2028年以降 の比較 ---------- */

  function scenarioTag(sc, kind) {
    if (!sc) {
      if (kind === 'y2028') { return { text: '該当なし（期限年が2028年以前）', cls: 'is-off' }; }
      return { text: '該当なし（期限年が2027年以前）', cls: 'is-off' };
    }
    if (!sc.exists) {
      if (sc.existsReason === 'before_inheritance') {
        if (kind === 'final') {
          return { text: '相続開始前の年（該当なし）', cls: 'is-off' };
        }
        return { text: '相続開始前のため該当なし', cls: 'is-off' };
      }
      return { text: '該当なし', cls: 'is-off' };
    }
    if (sc.deduction <= 0) {
      var why = '控除の対象外';
      if (sc.deductionStatus === 'after_program') { why = '適用期限（2031年12月31日）後のため対象外'; }
      else if (sc.deductionStatus === 'after_deadline') { why = '期限切れのため対象外'; }
      else if (sc.deductionStatus === 'new_before_reform') { why = '現行法では対象外（2028年から対象）'; }
      else if (sc.deductionStatus === 'build_out_of_scope') { why = '建築時期が対象外'; }
      return { text: why, cls: 'is-off' };
    }
    var t = sc.isFinalYear && sc.isReform ? '期限年（控除減額）' : '控除あり';
    if (sc.cappedByHeirs) { t = '相続人3人以上の上限2,000万円'; }
    if (sc.heirs3Unknown) { t = '控除あり（3人以上の取扱いは大綱記載なし）'; }
    if (sc.holdingCost > 0) { t += '／維持費 −' + fmtMan(sc.holdingCost); }
    return { text: t, cls: (sc.isFinalYear && sc.isReform) ? 'is-warn' : 'is-good' };
  }

  function renderCompareBox(prefix, sc, kind, isBest, isInputYear) {
    var box = $(prefix + '-box');
    var tagEl = $(prefix + '-tag');
    if (!box) { return; }
    box.classList.toggle('is-best', !!isBest);
    box.classList.toggle('is-input', !!isInputYear && !isBest);
    box.classList.toggle('is-empty', !sc || !sc.exists);

    if (!sc || !sc.exists) {
      $(prefix + '-ded').textContent = '—';
      $(prefix + '-tax').textContent = '—';
      $(prefix + '-net').textContent = '—';
      if (sc && sc.existsReason === 'before_inheritance' && kind === 'y2027') {
        $(prefix + '-title').textContent = '2027年に売る';
      }
      var tag0 = scenarioTag(sc, kind);
      if (tagEl) { tagEl.textContent = tag0.text; tagEl.className = 'compare-tag ' + tag0.cls; }
      return;
    }

    $(prefix + '-ded').textContent = fmtMan(sc.deduction);
    $(prefix + '-tax').textContent = fmtMan(sc.tax.totalTax);
    $(prefix + '-net').textContent = fmtMan(sc.net);
    var tag = scenarioTag(sc, kind);
    if (tagEl) { tagEl.textContent = tag.text; tagEl.className = 'compare-tag ' + tag.cls; }
  }

  function renderCompare(r) {
    var sc2027 = r.scenarios.y2027;
    var sc2028 = r.scenarios.y2028;
    var scFinal = r.scenarios.final;
    var best = r.best2028;
    var dY = r.dates.deadlineYear;
    var inputYear = r.dates.saleYear;

    // 見出し
    $('cmp-2027-title').innerHTML = '2027年に売る<small>現行法・令和9年12月31日まで</small>';
    $('cmp-2028-title').innerHTML = '2028年に売る<small>大綱改正後・控除が減る前</small>';

    var finalTitle;
    if (dY) {
      finalTitle = '期限年に売る（' + dY + '年）<small>相続から3年を経過する日の属する年</small>';
    } else {
      finalTitle = '期限年に売る<small>相続開始日を入力してください</small>';
    }
    $('cmp-final-title').innerHTML = finalTitle;

    // 最も有利なもの
    var all = [];
    if (sc2027 && sc2027.exists) { all.push(sc2027); }
    if (sc2028 && sc2028.exists) { all.push(sc2028); }
    if (scFinal && scFinal.exists) { all.push(scFinal); }
    var bestKey = null;
    var bestNet = -Infinity;
    all.forEach(function (s) {
      if (s.net > bestNet + 0.0001) { bestNet = s.net; bestKey = s.key; }
    });

    renderCompareBox('cmp-2027', sc2027, 'y2027', bestKey === 'y2027', inputYear === 2027);
    renderCompareBox('cmp-2028', sc2028, 'y2028', bestKey === 'y2028', inputYear === 2028 && !(dY === 2028));
    renderCompareBox('cmp-final', scFinal, 'final', bestKey === 'final', !!dY && inputYear === dY && dY !== 2027);

    // メッセージ
    var diff = $('compare-diff');
    var msg = '';
    var cls = 'compare-diff';

    if (!dY) {
      msg = '相続開始日と譲渡予定日を入力すると、2027年に売る場合と2028年以降に売る場合を比較できます。';
    } else if (!sc2027.exists) {
      // 相続開始が2027年より後
      if (best) {
        var later = null;
        if (sc2028 && sc2028.exists && sc2028 !== best) { later = sc2028; }
        if (scFinal && scFinal.exists && scFinal !== best) { later = scFinal; }
        msg = '相続開始が2027年より後のため、2027年に売る比較はありません。もっとも手取りが多いのは「' + best.title + '」です。';
        if (later && later.net < best.net - 0.05) {
          msg += '（「' + later.title + '」は控除額が' + fmtMan(later.deduction) + 'に下がるため、' + fmtMan(best.net - later.net) + 'の差）';
        }
      } else {
        msg = '相続開始後の売却年で比較できる年がありません。日付を確認してください。';
      }
    } else if (!best) {
      if (dY < 2027) {
        msg = '相続開始日から3年を経過する日の属する年は' + dY + '年で、期限は' + dY + '年12月31日です。2027年・2028年の売却はこの特例の対象外です（期限までに売る場合は対象になり得ます。売却の値段と維持費だけで判断します）。';
      } else {
        // dY === 2027
        if (sc2027.deduction > 0) {
          msg = '期限は' + dY + '年12月31日です。2028年以降の売却は対象外のため、2027年中に売る場合の控除額（' + fmtMan(sc2027.deduction) + '）が上限になります。';
        } else {
          msg = '期限は' + dY + '年12月31日です。2028年以降の売却は対象外で、2027年中はこの家屋がまだ改正の対象外のため、この特例は使えません。';
        }
      }
    } else {
      var deltaNet = best.net - sc2027.net;
      var deltaTax = sc2027.tax.totalTax - best.tax.totalTax;
      var bestName = best.key === 'y2028'
        ? '2028年に売る場合'
        : '期限年（' + best.year + '年）に売る場合';
      if (deltaNet > 0.05) {
        msg = '2028年以降に待って' + bestName + '、2027年に売るより推定税額が約' + fmtMan(deltaTax) +
          '少なく、実手取りが約' + fmtMan(deltaNet) + '多くなる見込みです。';
        cls += ' is-better';
      } else if (deltaNet < -0.05) {
        msg = '2028年以降に待つと、同じ価格では2027年に売るより実手取りが約' + fmtMan(-deltaNet) +
          '少なくなります（控除額が下がるため）。2027年中の売却が有利です。';
        cls += ' is-worse';
      } else {
        msg = '2027年に売る場合と2028年以降に売る場合で、実手取りはほぼ同じです。';
      }

      // 期限年の注記
      if (sc2028 && sc2028.exists && scFinal && scFinal.exists) {
        if (scFinal.deduction < sc2028.deduction && scFinal.deduction > 0) {
          msg += ' 控除を最大限使うなら、控除が' + fmtMan(scFinal.deduction) + 'に下がる期限年（' + scFinal.year + '年）より前に売るのが基本です。';
        } else if (scFinal.deduction <= 0) {
          msg += ' 期限年は' + scFinal.year + '年ですが、制度の適用期限は令和13年12月31日までなので、' + scFinal.year + '年の売却は対象外です。';
        }
      }
      if (best.heirs3Unknown) {
        msg += ' ※相続人3人以上の控除額の取扱いは大綱に記載がありません。';
      }
    }

    diff.innerHTML = esc(msg);
    diff.className = cls;

    // 損益分岐
    var be = r.breakEven;
    var beBox = $('breakeven-box');
    var beText = $('breakeven-text');
    var beClass = 'breakeven-box';
    var text = '';
    if (!be.available) {
      beClass += ' is-off';
      if (!dY) {
        text = '相続開始日と譲渡予定日を入力すると、待つ場合との損益分岐を計算します。';
      } else if (be.reason === 'no2027') {
        text = '2027年に売る場合が相続開始前のため、待つ場合との損益分岐は計算できません。';
      } else if (be.reason === 'no2028') {
        text = '2028年以降の売却はこの特例の対象外のため、待つ場合との損益分岐はありません。';
      } else if (be.reason === 'no_price') {
        text = '譲渡価額を入力すると損益分岐を計算します。';
      } else {
        text = '—';
      }
    } else if (be.direction === 'drop') {
      beClass += ' is-good';
      var beLabel = be.scenarioKey === 'final'
        ? ('期限年（' + be.scenarioYear + '年）に売る')
        : (be.scenarioYear + '年に売る');
      text = '2028年以降に待って' + beLabel + '場合、売却価格が約' + fmtMan(be.drop) +
        '（' + fmtPct(be.dropRate) + '）下がると、2027年に売る場合と実手取りが同じになります（損益分岐の売却価格：約' +
        fmtMan(be.price) + '）。値下がりがこれより小さければ待つほうが有利、これより大きく下がれば2027年に売るほうが有利です。';
    } else if (be.direction === 'rise') {
      beClass += ' is-warn';
      text = '2028年以降に待つと控除額が下がる（または増えない）ため、同じ価格では2027年に売るほうが有利です。待って損にならないには、売却価格が約' +
        fmtMan(-be.drop) + '（' + fmtPct(-be.dropRate) + '）上がる必要があります。';
    } else {
      beClass += ' is-off';
      text = '待っても控除額は増えないため、値下がりも維持費もなければ手取りは同じです。値下がりや維持費があると待つほうが不利になります。';
    }

    if (be.available) {
      if (be.holdingCost > 0) {
        text += ' 待ち年数（' + be.yearsWaited + '年）×維持費（年' + fmtMan(r.input.holdingCost) + '）＝' + fmtMan(be.holdingCost) + 'を差し引いて計算しています。';
      } else {
        text += ' 待つ間の維持費（固定資産税・火災保険・管理・草刈りなど）は含んでいません。任意の「待つ間の維持費」を入力すると反映されます。';
      }
    }
    beText.textContent = text;
    beBox.className = beClass;

    // 脚注
    $('compare-footnote').textContent = '※ 2028年以降の欄は、待つ年数（2027年からその年まで）×「待つ間の維持費（年額）」を差し引いた実手取りです。' +
      '控除額・税額は令和9年度与党税制改正大綱（2026年12月18日公表）に基づく試算で、法律成立前の内容です。' +
      '相続人が3人以上の場合の新たな対象家屋の控除額は大綱に記載がないため、2,000万円／1,500万円のまま試算しています。';
  }

  /* ---------- 要件チェック ---------- */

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
    $('bar-tax').textContent = fmtMan(r.tax.totalTax);
    $('bar-ded').textContent = '特別控除 ' + fmtMan(r.deduction) + (r.eligible ? '' : '（対象外）');
  }

  /* ---------- 描画 ---------- */

  function render() {
    var input = readInput();
    var r = Calc.evaluate(input);
    syncOptionStyles();
    renderConditionalFields(input, r);
    renderMain(r);
    renderCompare(r);
    renderChecklist(r);
    renderMobileBar(r);
  }

  /* ---------- 初期化 ---------- */

  function init() {
    $('calc-form').addEventListener('input', function () {
      render();
    });
    $('calc-form').addEventListener('change', render);

    $$('.chip[data-price]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        $('salePrice').value = chip.getAttribute('data-price');
        render();
        $('salePrice').focus();
      });
    });

    $$('.chip[data-sale-chip]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var kind = chip.getAttribute('data-sale-chip');
        var death = $('deathDate').value;
        var dY = Calc.deadlineYearOf(death);
        var year = kind === 'final' ? (dY || 2028) : parseInt(kind, 10);
        $('saleDate').value = year + '-06-30';
        render();
      });
    });

    var resetBtn = $('reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        $('calc-form').reset();
        render();
      });
    }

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
