/* 전세대출 2027 계산기 — UI 렌더링 */
(function () {
  'use strict';

  var C = window.JeonseCalc;
  if (!C) return;

  var lastResult = null;

  function $(id) { return document.getElementById(id); }
  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  /* ---------- 숫자·금액 포맷 ---------- */
  function comma(n) {
    var s = String(Math.round(Number(n) || 0));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatWon(won) {
    var n = Math.round(Number(won) || 0);
    if (!isFinite(n) || n === 0) return '0원';
    var neg = n < 0;
    n = Math.abs(n);
    var eok = Math.floor(n / 100000000);
    var man = Math.round((n % 100000000) / 10000);
    if (man === 10000) { eok += 1; man = 0; }
    var parts = [];
    if (eok > 0) parts.push(comma(eok) + '억');
    if (man > 0) parts.push(comma(man) + '만');
    if (!parts.length) parts.push('0');
    return (neg ? '-' : '') + parts.join(' ') + ' 원';
  }

  function formatDeltaWon(delta) {
    var n = Math.round(Number(delta) || 0);
    if (n === 0) return '변동 없음';
    return (n > 0 ? '+' : '-') + formatWon(Math.abs(n));
  }

  function formatPct(ratio, digits) {
    if (ratio === null || ratio === undefined || !isFinite(ratio)) return '—';
    var d = (typeof digits === 'number') ? digits : 0;
    return (ratio * 100).toFixed(d) + '%';
  }

  function formatGrowth(growth) {
    if (growth === null || growth === undefined || !isFinite(growth)) return '—';
    var p = growth * 100;
    return (p >= 0 ? '+' : '') + p.toFixed(1) + '%';
  }

  function formatMan(man) {
    return comma(man) + '만 원';
  }

  /* ---------- 폼 읽기 ---------- */
  function getSeg(field) {
    var wrap = document.querySelector('.segmented[data-field="' + field + '"]');
    if (!wrap) return null;
    var active = wrap.querySelector('.seg-btn.is-active');
    return active ? active.getAttribute('data-value') : null;
  }

  function parseNum(value) {
    var n = parseFloat(String(value === null || value === undefined ? '' : value).replace(/,/g, ''));
    return (isFinite(n) && n >= 0) ? n : 0;
  }

  function readForm() {
    var v = function (id) { var el = $(id); return el ? el.value : ''; };
    var resEl = document.querySelector('input[name="residence"]:checked');
    return {
      depositMan: parseNum(v('deposit')),
      loanMan: parseNum(v('loan')),
      region: getSeg('region') || 'capital',
      household: getSeg('household') || 'one',
      ownedType: getSeg('ownedType') || 'apt',
      ownedRegion: getSeg('ownedRegion') || 'capital',
      residence: resEl ? resEl.value : 'lived',
      tenant: getSeg('tenant') || 'other',
      purpose: getSeg('purpose') || 'new',
      timing: getSeg('timing') || '2027',
      exceptions: all('input[data-exc]:checked').map(function (el) { return el.getAttribute('data-exc'); }),
      income1Man: parseNum(v('income1')),
      income2Man: parseNum(v('income2')),
      income3Man: parseNum(v('income3')),
      ratePct: parseNum(v('ratePct')),
      existingMan: parseNum(v('existingAnnual'))
    };
  }

  function toCalcInput(f) {
    return {
      deposit: Math.round(f.depositMan * 10000),
      desiredLoan: Math.round(f.loanMan * 10000),
      region: f.region,
      household: f.household,
      ownedType: f.ownedType,
      ownedRegion: f.ownedRegion,
      residence: f.residence,
      tenant: f.tenant,
      purpose: f.purpose,
      timing: f.timing,
      exceptions: f.exceptions,
      income1: Math.round(f.income1Man * 10000),
      income2: Math.round(f.income2Man * 10000),
      income3: Math.round(f.income3Man * 10000),
      ratePct: f.ratePct,
      existingAnnual: Math.round(f.existingMan * 10000)
    };
  }

  function syncRange(inputId, rangeId, value) {
    var range = $(rangeId);
    if (!range) return;
    var min = Number(range.min) || 0;
    var max = Number(range.max) || 100000;
    range.value = String(Math.min(max, Math.max(min, value)));
  }

  /* ---------- 공통 조각 ---------- */
  var BINDING_LABEL = {
    deposit80: '보증금의 80% 한도',
    subject: '보증과목별 한도',
    policyCap: '정책상한 2억 원',
    regionalCap: '지역 상한',
    incomeCap: '소득 대비 이자 40%',
    productCap: '상품 최고한도',
    oneCap: '1주택 상한'
  };

  var METHOD_LABEL = {
    recent1: '최근 1개년',
    avg2: '최근 2개년 평균',
    min23: '2·3개년 평균 중 작은 금액',
    avg3: '최근 3개년 평균',
    none: '—'
  };

  function alertBox(type, title, body) {
    var icon = type === 'danger' ? '!' : type === 'warn' ? '!' : type === 'success' ? '✓' : 'i';
    var role = type === 'danger' ? 'alert' : 'status';
    return '<div class="alert alert-' + type + '" role="' + role + '">' +
      '<span class="alert-icon" aria-hidden="true">' + icon + '</span>' +
      '<div class="alert-body"><strong>' + escapeHtml(title) + '</strong><p>' + escapeHtml(body) + '</p></div>' +
      '</div>';
  }

  function cardHead(title, badgeText, badgeClass) {
    var badge = badgeText ? '<span class="badge ' + (badgeClass || 'badge-soft') + '">' + escapeHtml(badgeText) + '</span>' : '';
    return '<header class="card-head"><h2>' + escapeHtml(title) + '</h2>' + badge + '</header>';
  }

  /* ---------- D-day ---------- */
  function renderDday() {
    var el = $('dday');
    if (!el) return;
    var now = new Date();
    var target = new Date('2027-01-01T00:00:00+09:00');
    var diff = target.getTime() - now.getTime();
    if (diff <= 0) {
      el.textContent = '2027 기준 시행 중';
      return;
    }
    var days = Math.ceil(diff / 86400000);
    el.textContent = '2027.1.1까지 D-' + days;
  }

  /* ---------- 입력 카드 하단 요약 ---------- */
  function renderMini(r) {
    var el = $('mini-summary');
    if (!el) return;
    var s = r.state;
    var is2026 = r.yearApplied === '2026';
    var basis = is2026 ? '2026.12.31 이전 · 종전 기준' : '2027.1.1 이후 · 변경 기준';
    var ratioText, split = r.splitApplied;
    var alertText = '';

    if (s.household === 'multi') {
      ratioText = '보증 제한';
    } else if (!is2026 && r.blocked27) {
      ratioText = '보증 제한';
    } else {
      ratioText = formatPct(r.ratioApplied);
    }

    var guaranteeText = split ? formatWon(split.guarantee) : '—';
    var bankText = split ? formatWon(split.bank) : '—';

    if (r.split26 && r.split27) {
      var d = r.split27.guarantee - r.split26.guarantee;
      alertText = d === 0 ? '2026년 대비 보증금액 변동 없음' : '2026년 대비 보증금액 ' + formatDeltaWon(d);
    } else if (s.household === 'multi') {
      alertText = '다주택자 공적 보증 제한 대상';
    } else if (r.blocked27 && !is2026) {
      alertText = '비거주 1주택자 보증 제한 대상';
    }

    el.innerHTML =
      '<div class="mini-head">' +
        '<span class="mini-basis">' + escapeHtml(basis) + '</span>' +
        '<span class="mini-note">희망 대출 ' + escapeHtml(formatWon(s.desiredLoan)) + ' 기준</span>' +
      '</div>' +
      '<div class="mini-grid">' +
        '<div class="mini-cell"><span class="mini-label">적용 보증비율</span><strong class="mini-value">' + escapeHtml(ratioText) + '</strong></div>' +
        '<div class="mini-cell"><span class="mini-label">보증기관 책임</span><strong class="mini-value">' + escapeHtml(guaranteeText) + '</strong></div>' +
        '<div class="mini-cell"><span class="mini-label">은행 미보증</span><strong class="mini-value">' + escapeHtml(bankText) + '</strong></div>' +
      '</div>' +
      (alertText ? '<p class="mini-delta">' + escapeHtml(alertText) + '</p>' : '');
  }

  /* ---------- 경고 배너 ---------- */
  function renderAlerts(r) {
    var s = r.state;
    var html = '';

    if (s.timing === '2026') {
      html += alertBox('info', '2026.12.31 이전 계약·접수 기준으로 계산했습니다', '임대차계약 체결 + 계약금 납부 증명 또는 금융회사 전산상 대출 신청 접수 완료(또는 2026.12.31까지 만기 도래) 등 경과조치 요건을 충족한 경우 종전 기준이 적용됩니다. 요건을 충족하지 못하면 2027.1.1부터 새 기준이 적용됩니다.');
    }

    if (s.household === 'multi') {
      html += alertBox('danger', '다주택자 · 보증 제한 대상', '부부 합산 2주택 이상은 기존부터 HF·HUG·SGI 공적 전세대출 보증 제한 대상입니다. 1주택자 보증비율 표는 적용되지 않습니다.');
    }

    if (s.household === 'one' && r.restriction.isCandidate) {
      if (s.timing === '2027' && r.blocked27) {
        var extra = '';
        if (r.exceptionResult.selected.length > 0 && !r.exceptionResult.allowsNew && s.purpose === 'new') {
          extra = ' 선택한 예외 사유는 만기연장만 허용되므로 신규 취급은 예외에 해당하지 않습니다.';
        }
        html += alertBox('danger', '비거주 1주택자 · 2027.1.1부터 신규·만기연장 원칙 제한', '수도권·규제지역 아파트 보유 · 임대 중 · 부부 모두 실거주 이력 없음 — 세 요건을 모두 충족했습니다.' + extra + ' 아래 예외 체크리스트에서 해당 사유를 확인하세요.');
      } else if (s.timing === '2027' && !r.blocked27) {
        html += alertBox('success', '비거주 1주택자 제한 대상이지만 예외 사유 해당', '선택한 예외 사유로 ' + (s.purpose === 'new' ? '신규 취급·만기연장' : '만기연장') + '이 허용될 수 있습니다. 인정 여부는 거래 은행·보증기관 심사에 따르며, 2027년 보증비율 ' + formatPct(r.ratio27Effective) + '가 적용됩니다.');
      }
    }

    if (s.household === 'one' && s.timing === '2027' && !r.restriction.isCandidate && r.ratio27 !== null) {
      html += alertBox('info', '1주택자 보증비율 인하 적용', (s.region === 'capital' ? '수도권·규제지역 80% → 70%' : '그 외 지역 90% → 80%') + '로 보증비율이 10%p 내려갑니다. 같은 대출에서 보증기관 책임은 줄고 은행 자기 부담은 늘어납니다.');
    }

    if (s.deposit > r.depositCap) {
      html += alertBox('warn', '전세보증금 상한 초과', 'HF·HUG 일반전세자금보증 임차보증금 상한(' + (s.region === 'capital' ? '수도권 7억 원' : '그 외 5억 원') + ')을 넘습니다. 아래 한도는 참고값이며 실제 보증 대상 여부는 은행·보증기관에서 확인하세요.');
    }

    if (s.desiredLoan > s.deposit && s.deposit > 0) {
      html += alertBox('warn', '희망 대출금액이 전세보증금을 초과합니다', '대출금액이 전세보증금보다 큽니다. 입력값을 확인하세요.');
    }

    if (r.dsrTarget && r.dsr27 && r.dsr27.exceeds) {
      if (r.dsr26 && !r.dsr26.exceeds) {
        html += alertBox('warn', '2027년 DSR 소득산정 변경으로 40% 초과', '2026년 기준 DSR은 ' + formatPct(r.dsr26.dsr, 1) + '였지만, 2027년 인정소득을 ' + formatWon(r.income27.income) + '으로 낮춰 잡으면서 DSR이 ' + formatPct(r.dsr27.dsr, 1) + '로 올라 은행권 상한 40%를 넘습니다.');
      } else {
        html += alertBox('warn', 'DSR 40% 초과', '희망 대출금액 기준 전세대출 이자상환분을 포함한 2027년 예상 DSR이 ' + formatPct(r.dsr27.dsr, 1) + '로 은행권 상한 40%를 초과합니다. 대출 한도가 줄거나 거절될 수 있습니다.');
      }
    }

    return html ? '<div class="alert-stack">' + html + '</div>' : '';
  }

  /* ---------- 상단 지표 카드 ---------- */
  function renderStats(r) {
    var s = r.state;
    var is2026 = s.timing === '2026';
    var basis = is2026 ? '2026.12.31 이전 · 종전 기준' : '2027.1.1 이후 · 변경 기준';
    var ratioText = '—';
    if (s.household === 'multi' || (!is2026 && r.blocked27)) ratioText = '제한';
    else ratioText = formatPct(r.ratioApplied);

    var split = r.splitApplied;
    var guaranteeText = split ? formatWon(split.guarantee) : '—';
    var bankText = split ? formatWon(split.bank) : '—';

    var deltaText = '—';
    if (r.split26 && r.split27) {
      var d = r.split27.guarantee - r.split26.guarantee;
      deltaText = d === 0 ? '변동 없음' : formatDeltaWon(d);
    } else if (s.household === 'multi') {
      deltaText = '보증 제한';
    } else if (r.blocked27) {
      deltaText = '보증 제한';
    }

    return '<div class="stat-grid">' +
      '<div class="stat-card stat-card-primary">' +
        '<span class="stat-label">적용 보증비율</span>' +
        '<strong class="stat-value">' + escapeHtml(ratioText) + '</strong>' +
        '<span class="stat-sub">' + escapeHtml(basis) + '</span>' +
      '</div>' +
      '<div class="stat-card">' +
        '<span class="stat-label">보증기관 책임(보증금액)</span>' +
        '<strong class="stat-value">' + escapeHtml(guaranteeText) + '</strong>' +
        '<span class="stat-sub">희망 대출 ' + escapeHtml(formatWon(s.desiredLoan)) + ' 기준</span>' +
      '</div>' +
      '<div class="stat-card">' +
        '<span class="stat-label">은행 미보증 금액</span>' +
        '<strong class="stat-value">' + escapeHtml(bankText) + '</strong>' +
        '<span class="stat-sub">은행이 보증 없이 부담하는 몫</span>' +
      '</div>' +
      '<div class="stat-card">' +
        '<span class="stat-label">2027년 보증금액 변화</span>' +
        '<strong class="stat-value stat-value-sm">' + escapeHtml(deltaText) + '</strong>' +
        '<span class="stat-sub">2026년 대비</span>' +
      '</div>' +
    '</div>';
  }

  /* ---------- 2026 vs 2027 비교 ---------- */
  function renderCompare(r) {
    var s = r.state;
    var applied26 = s.timing === '2026';
    var applied27 = s.timing === '2027';

    var ratio26Text = s.household === 'multi' ? '<span class="cell-muted">보증 제한</span>' : '<strong>' + formatPct(r.ratio26) + '</strong>';
    var ratio27Text;
    if (s.household === 'multi') ratio27Text = '<span class="cell-muted">보증 제한</span>';
    else if (r.blocked27) ratio27Text = '<span class="cell-danger">보증 제한</span><small class="cell-sub">신규·만기연장 원칙 금지</small>';
    else ratio27Text = '<strong>' + formatPct(r.ratio27Effective) + '</strong>';

    var ratioDelta = '—';
    if (r.ratio26 !== null && r.ratio27Effective !== null) {
      var dP = Math.round((r.ratio27Effective - r.ratio26) * 1000) / 10;
      ratioDelta = dP === 0 ? '변동 없음' : (dP > 0 ? '+' : '') + dP + '%p';
    } else if (r.blocked27) {
      ratioDelta = '보증 제한';
    }

    var g26 = r.split26 ? formatWon(r.split26.guarantee) : '<span class="cell-muted">—</span>';
    var g27 = r.split27 ? formatWon(r.split27.guarantee) : (r.blocked27 ? '<span class="cell-danger">보증 제한</span>' : '<span class="cell-muted">—</span>');
    var gDelta = (r.split26 && r.split27) ? formatDeltaWon(r.split27.guarantee - r.split26.guarantee) : (r.blocked27 ? '보증 제한' : '—');

    var b26 = r.split26 ? formatWon(r.split26.bank) : '<span class="cell-muted">—</span>';
    var b27 = r.split27 ? formatWon(r.split27.bank) : (r.blocked27 ? '<span class="cell-danger">보증 없음</span>' : '<span class="cell-muted">—</span>');
    var bDelta = (r.split26 && r.split27) ? formatDeltaWon(r.split27.bank - r.split26.bank) : '—';

    var m26 = r.maxOfficial26 > 0 ? formatWon(r.maxOfficial26) : '<span class="cell-muted">—</span>';
    var m27 = r.maxOfficial27 > 0 ? formatWon(r.maxOfficial27) : (r.blocked27 || s.household === 'multi' ? '<span class="cell-danger">보증 제한</span>' : '<span class="cell-muted">—</span>');
    var mDelta = (r.maxOfficial26 > 0 && r.maxOfficial27 > 0) ? formatDeltaWon(r.maxOfficial27 - r.maxOfficial26) : '—';

    var note = '';
    if (s.household === 'none') note = '무주택자는 보증비율이 2026년과 2027년이 같아 보증금액·은행 몫도 변동이 없습니다.';
    else if (s.household === 'one' && r.blocked27) note = '2027년은 비거주 1주택자 보증 제한 대상입니다. 예외 사유에 해당하면 2027년 보증비율 ' + formatPct(r.ratio27) + '가 적용됩니다.';
    else if (s.household === 'one') note = '같은 대출금액이라도 보증비율이 ' + formatPct(r.ratio26) + '에서 ' + formatPct(r.ratio27) + '로 내려가면 보증기관 책임은 줄고 은행 미보증 금액은 늘어납니다.';
    else note = '다주택자는 기존부터 공적 전세대출 보증 제한 대상입니다.';

    return '<section class="card result-card" id="compare-card">' +
      cardHead('2026년 vs 2027년 비교', '희망 대출금액 기준', 'badge-soft') +
      '<div class="table-wrap">' +
        '<table class="data-table compare-table">' +
          '<caption class="sr-only">2026년과 2027년의 보증비율, 보증금액, 은행 미보증 금액, 참고 최대 대출한도 비교</caption>' +
          '<thead><tr>' +
            '<th scope="col">구분</th>' +
            '<th scope="col"' + (applied26 ? ' class="col-applied"' : '') + '>2026년 (현행)' + (applied26 ? ' <span class="col-tag">적용</span>' : '') + '</th>' +
            '<th scope="col"' + (applied27 ? ' class="col-applied"' : '') + '>2027.1.1 이후' + (applied27 ? ' <span class="col-tag">적용</span>' : '') + '</th>' +
            '<th scope="col">변화</th>' +
          '</tr></thead>' +
          '<tbody>' +
            '<tr><th scope="row">보증비율</th><td data-label="2026년">' + ratio26Text + '</td><td data-label="2027년">' + ratio27Text + '</td><td data-label="변화">' + escapeHtml(ratioDelta) + '</td></tr>' +
            '<tr><th scope="row">보증기관 책임(보증금액)</th><td data-label="2026년">' + g26 + '</td><td data-label="2027년">' + g27 + '</td><td data-label="변화">' + escapeHtml(gDelta) + '</td></tr>' +
            '<tr><th scope="row">은행 미보증(리스크) 금액</th><td data-label="2026년">' + b26 + '</td><td data-label="2027년">' + b27 + '</td><td data-label="변화">' + escapeHtml(bDelta) + '</td></tr>' +
            '<tr><th scope="row">참고 최대 대출한도<span class="row-sub">HF·HUG 공식 산식</span></th><td data-label="2026년">' + m26 + '</td><td data-label="2027년">' + m27 + '</td><td data-label="변화">' + escapeHtml(mDelta) + '</td></tr>' +
          '</tbody>' +
        '</table>' +
      '</div>' +
      '<p class="table-hint-mobile">표를 좌우로 스크롤할 수 있습니다.</p>' +
      '<p class="footnote">' + escapeHtml(note) + ' 참고 최대 대출한도는 소득 충분·기존 보증잔액 0·일반 가구(신혼부부·청년 특례 미적용)·은행 자체 심사 미반영 가정입니다.</p>' +
    '</section>';
  }

  /* ---------- 보증비율 설명 + 막대 ---------- */
  function renderRatioExplainer(r) {
    var s = r.state;
    if (s.household === 'multi') {
      return '<section class="card result-card explain-card">' +
        cardHead('보증비율 70%는 대출한도 70%가 아닙니다', null, null) +
        '<p>다주택자(부부 합산 2주택 이상)는 기존부터 공적 전세대출 보증 제한 대상이므로 보증비율을 적용하지 않습니다.</p>' +
        '<ul class="bullet-list">' +
          '<li>보증비율은 <strong>대출금 가운데 보증기관이 은행에 대해 책임지는 몫</strong>의 비율입니다. 대출 한도를 정하는 비율이 아닙니다.</li>' +
          '<li>실제 한도는 임차보증금의 80% 한도, 보증기관별 보증한도, 소득·DSR 심사로 정해집니다.</li>' +
        '</ul>' +
      '</section>';
    }

    var ratio26 = r.ratio26;
    var ratio27 = r.ratio27Effective;
    var split26 = r.split26;
    var split27 = r.split27;

    function bar(yearLabel, ratio, split) {
      if (ratio === null) {
        return '<div class="bar-row">' +
          '<div class="bar-top"><span class="bar-year">' + yearLabel + '</span><span class="bar-ratio">보증 제한</span></div>' +
          '<div class="stack-bar stack-bar-empty" role="img" aria-label="' + yearLabel + ' 보증기관 보증 없음"><span class="seg seg-none" style="width:100%"></span></div>' +
          '<div class="bar-legend"><span class="legend-item"><i class="dot dot-none"></i>보증기관 보증 <strong>없음</strong> — 신규·만기연장 원칙 금지</span></div>' +
        '</div>';
      }
      var gPct = Math.round(ratio * 1000) / 10;
      var bPct = Math.round((1 - ratio) * 1000) / 10;
      var gWon = split ? split.guarantee : 0;
      var bWon = split ? split.bank : 0;
      return '<div class="bar-row">' +
        '<div class="bar-top"><span class="bar-year">' + yearLabel + '</span><span class="bar-ratio">보증비율 ' + formatPct(ratio) + '</span></div>' +
        '<div class="stack-bar" role="img" aria-label="' + yearLabel + ' 보증기관 책임 ' + formatWon(gWon) + ', 은행 미보증 ' + formatWon(bWon) + '">' +
          '<span class="seg seg-guarantee" style="width:' + gPct + '%"></span>' +
          '<span class="seg seg-bank" style="width:' + bPct + '%"></span>' +
        '</div>' +
        '<div class="bar-legend">' +
          '<span class="legend-item"><i class="dot dot-guarantee"></i>보증기관 책임 <strong>' + formatWon(gWon) + '</strong> (' + gPct + '%)</span>' +
          '<span class="legend-item"><i class="dot dot-bank"></i>은행 미보증 <strong>' + formatWon(bWon) + '</strong> (' + bPct + '%)</span>' +
        '</div>' +
      '</div>';
    }

    var bullets;
    if (s.household === 'none') {
      bullets = '<li>무주택자는 2026년과 2027년 보증비율이 같습니다(수도권·규제지역 80%, 그 외 90%). 보증비율 인하는 1주택자에게만 적용됩니다.</li>' +
        '<li>보증비율은 <strong>대출금 가운데 보증기관이 은행에 대해 책임지는 몫</strong>의 비율이며, 대출 한도를 정하는 비율이 아닙니다. 실제 한도는 보증금의 80% 한도, 기관별 보증한도, 소득·DSR 심사로 정해집니다.</li>';
    } else if (r.blocked27) {
      bullets = '<li>2027년에는 비거주 1주택자 보증 제한으로 보증 자체가 원칙적으로 막힙니다. 예외 사유에 해당하면 2027년 보증비율 ' + formatPct(r.ratio27) + '가 적용되어, 같은 대출에서 보증기관 책임이 줄고 은행 자기 부담이 늘어납니다.</li>' +
        '<li>보증비율 70%는 <strong>대출한도 70%</strong>가 아닙니다. 대출한도는 보증금의 80% 한도, 기관별 보증한도(1주택자 수도권·규제지역 정책상 상한 2억 원 등), 소득·DSR 심사로 정해집니다.</li>';
    } else {
      bullets = '<li>희망 대출 ' + formatWon(s.desiredLoan) + ' 기준: 보증기관 책임은 <strong>' + formatWon(split26 ? split26.guarantee : 0) + ' → ' + formatWon(split27 ? split27.guarantee : 0) + '</strong>, 은행이 보증 없이 떠안는 몫은 <strong>' + formatWon(split26 ? split26.bank : 0) + ' → ' + formatWon(split27 ? split27.bank : 0) + '</strong>으로 변합니다.</li>' +
        '<li>대출 원금 ' + formatWon(s.desiredLoan) + '이(가) ' + formatWon(split27 ? split27.guarantee : 0) + '으로 줄어드는 것이 아닙니다. 실제 한도는 <strong>보증금의 80% 한도, 기관별 보증한도, 소득·DSR 심사</strong>로 정해집니다.</li>' +
        '<li>보증기관이 책임지는 몫이 줄면 은행의 자기 부담이 커져 <strong>여신심사가 강화되거나 금리·한도 조건이 달라질 수 있습니다</strong>. 금융위원회 6·27 대책도 보증비율 인하의 목적을 ‘여신심사 강화 유도’로 밝혔습니다.</li>';
    }

    return '<section class="card result-card explain-card">' +
      cardHead('보증비율 70%는 대출한도 70%가 아닙니다', '핵심', 'badge-brand') +
      '<p class="explain-lead">보증비율은 <strong>대출금 가운데 보증기관이 은행에 대해 책임지는 몫</strong>의 비율입니다. 대출 한도를 정하는 비율이 아닙니다.</p>' +
      '<div class="bar-compare">' +
        bar('2026년 (현행)', ratio26, split26) +
        bar('2027년 (1.1 이후)', ratio27, split27) +
      '</div>' +
      '<ul class="bullet-list">' + bullets + '</ul>' +
    '</section>';
  }

  /* ---------- 기관별 한도 ---------- */
  function renderInstitutions(r) {
    var s = r.state;
    var defs = [
      { id: 'hf', name: 'HF 한국주택금융공사', product: '일반전세자금보증' },
      { id: 'hug', name: 'HUG 주택도시보증공사', product: '전세안심보증' },
      { id: 'sgi', name: 'SGI 서울보증', product: '은행 상품별 상이 · 참고값' }
    ];

    function findInst(list, id) {
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return null;
    }

    function cell(inst) {
      if (!inst || !inst.eligible) {
        var reason = !inst ? '확인 필요' : (inst.reason === 'multi' ? '다주택 보증 제한' : (inst.reason === 'restricted' ? '비거주 1주택 보증 제한' : '보증 제한'));
        return '<div class="inst-cell inst-cell-off"><span class="ratio-pill ratio-pill-off">—</span><strong class="cell-danger">' + reason + '</strong><span class="cell-sub">보증 불가</span></div>';
      }
      var bind = BINDING_LABEL[inst.binding] || '';
      return '<div class="inst-cell">' +
        '<div class="inst-line"><span class="ratio-pill">' + formatPct(inst.ratio) + '</span>' + (inst.reference ? '<span class="tag tag-ref">참고</span>' : '') + '</div>' +
        '<strong class="inst-loan">' + formatWon(inst.maxLoan) + '</strong>' +
        '<span class="inst-guarantee">보증 ' + formatWon(inst.guaranteeAtMax) + '</span>' +
        '<span class="cell-sub">기준: ' + escapeHtml(bind) + '</span>' +
      '</div>';
    }

    var rows = defs.map(function (d) {
      var i26 = findInst(r.institutions['2026'], d.id);
      var i27 = findInst(r.institutions['2027'], d.id);
      return '<tr>' +
        '<th scope="row"><span class="inst-name">' + escapeHtml(d.name) + '</span><span class="inst-sub">' + escapeHtml(d.product) + '</span></th>' +
        '<td data-label="2026년">' + cell(i26) + '</td>' +
        '<td data-label="2027년">' + cell(i27) + '</td>' +
      '</tr>';
    }).join('');

    var capNote = '';
    if (s.household === 'one' && s.region === 'capital') {
      capNote = '<div class="cap-strip"><strong>정책상 대출한도 상한</strong> 1주택자 수도권·규제지역 <strong>최대 2억 원</strong> <span class="hint">(2025.9.8~, HF·HUG·SGI 공통 · 보유주택 소재지 무관)</span></div>';
    } else if (s.household === 'one' && s.region === 'other') {
      capNote = '<div class="cap-strip"><strong>1주택자 그 외 지역</strong> 수도권·규제지역 2억 원 일원화는 적용되지 않습니다. HUG는 지역 무관 1주택자 2억 원 상한이 적용됩니다.</div>';
    }

    return '<section class="card result-card" id="institutions-card">' +
      cardHead('기관별 참고 한도 비교', '소득 충분 · 기존 보증잔액 0 가정', 'badge-soft') +
      capNote +
      '<div class="table-wrap">' +
        '<table class="data-table inst-table">' +
          '<caption class="sr-only">HF, HUG, SGI의 2026년과 2027년 참고 보증비율, 최대 대출한도, 보증금액 비교</caption>' +
          '<thead><tr>' +
            '<th scope="col">기관</th>' +
            '<th scope="col"' + (s.timing === '2026' ? ' class="col-applied"' : '') + '>2026년<span class="th-sub">비율 · 참고 대출 · 보증</span></th>' +
            '<th scope="col"' + (s.timing === '2027' ? ' class="col-applied"' : '') + '>2027년<span class="th-sub">비율 · 참고 대출 · 보증</span></th>' +
          '</tr></thead>' +
          '<tbody>' + rows + '</tbody>' +
        '</table>' +
      '</div>' +
      '<p class="table-hint-mobile">표를 좌우로 스크롤할 수 있습니다.</p>' +
      '<ul class="footnotes">' +
        '<li><strong>HF</strong>: 보증한도 = min(보증과목별 한도, 임차보증금×80%, 상환능력별 한도) × (수도권·규제지역 8/9). 1주택자 보증과목별 한도는 수도권·규제지역 1억 8,000만 원, 그 외 2억 원. 대출금액은 보증한도 ÷ 보증비율. 1주택자 수도권·규제지역은 정책상 대출한도 2억 원이 적용됩니다.</li>' +
        '<li><strong>HUG</strong>: min(전세보증금의 80%, 수도권 4억·그 외 3억 2,000만 원, 이자비용 ≤ 연간 인정소득×40%) × 보증비율. 1주택자는 지역 무관 2억 원 상한. 전세보증금 반환보증 요건(주택가격×90%−선순위채권 등)은 별도로 충족해야 합니다.</li>' +
        '<li><strong>SGI</strong>: 기관 자체 한도 공시를 확인하지 못했습니다. KB국민은행 ‘KB 플러스 전세자금대출’(서울보증보험 보증) 상품 안내의 참고값(최고 5억 원, 보증금의 80% 이내, 1주택 최고 3억 원, 2025.9.8 이후 수도권·규제지역 1주택 2억 원)이며, 실제 한도는 은행·SGI 심사에 따라 다릅니다.</li>' +
        '<li>HF 1주택자 그 외 지역의 2027년 수치는 공시된 보증과목별 한도(2억 원)를 그대로 두고 보증비율 80%를 적용한 산식상 값입니다. 2027년 시행분 세부 내규(보증과목별 한도·적용 기준일)는 공개 전이므로 거래 은행·보증기관 확인이 필요합니다.</li>' +
        '<li>모든 금액은 소득·DSR·은행 자체 심사, 기존 보증잔액, 선순위채권 등을 반영하지 않은 참고 상한입니다.</li>' +
      '</ul>' +
    '</section>';
  }

  /* ---------- DSR 카드 ---------- */
  function ruleTable() {
    return '<div class="table-wrap">' +
      '<table class="data-table rule-table">' +
        '<caption class="sr-only">2026년 현행과 2027년 DSR 소득산정 기준 비교</caption>' +
        '<thead><tr><th scope="col">구분</th><th scope="col">2026년 (현행)</th><th scope="col">2027년 (예정)</th></tr></thead>' +
        '<tbody>' +
          '<tr><th scope="row">근로소득</th><td data-label="2026년">최근 1개년</td><td data-label="2027년">모든 소득에 동일 기준 적용</td></tr>' +
          '<tr><th scope="row">20% 초과 상승</th><td data-label="2026년">근로소득 외만 2개년 평균</td><td data-label="2027년">최근 2개년 평균</td></tr>' +
          '<tr><th scope="row">30% 초과 상승</th><td data-label="2026년">—</td><td data-label="2027년">금융위 8·13: 최근 3개년 평균<br>금감원 12·11 예고안: 2·3개년 평균 중 작은 값</td></tr>' +
          '<tr><th scope="row">소득 감소</th><td data-label="2026년">—</td><td data-label="2027년">최근 1개년(보수적 심사)</td></tr>' +
          '<tr><th scope="row">시행 시기</th><td data-label="2026년">—</td><td data-label="2027년">금융위 2027년 1월(카드뉴스 1.1) · 금감원 예고안 2027.1.25 예정</td></tr>' +
        '</tbody>' +
      '</table>' +
    '</div>';
  }

  function renderDsr(r) {
    var s = r.state;
    var target = r.dsrTarget;
    var html = '<section class="card result-card" id="dsr-card">';
    html += cardHead('DSR · 소득 산정', target ? '전세대출 이자상환분 반영 대상' : '현행 전세대출 DSR 미적용', target ? 'badge-brand' : 'badge-soft');
    html += '<div class="dsr-status ' + (target ? 'dsr-on' : 'dsr-off') + '">' +
      (target
        ? '<strong>1주택자 · 수도권·규제지역</strong> — 2025.10.29부터 전세대출 <strong>이자상환분</strong>이 DSR에 반영됩니다(원금 미반영).'
        : '<strong>현행 기준 전세대출 DSR 미적용</strong> — 무주택자 또는 그 외 지역입니다. 향후 단계적 확대 방안이 검토되고 있습니다. 아래 DSR 수치는 참고용입니다.') +
      '</div>';

    if (!r.income26.valid) {
      html += '<p class="empty-note">왼쪽 <strong>소득·DSR 계산</strong>에 최근 1~3년 연소득을 입력하면 2026년과 2027년의 인정소득 변화, 예상 DSR, DSR 기준 최대 대출을 계산합니다.</p>';
      html += '<p class="empty-note empty-note-sub">그래도 2027년 기준은 알아두세요. 소득이 직전 연도보다 20%를 넘게 오르면 최근 2개년 평균, 30%를 넘게 오르면 2·3개년 평균 중 작은 금액(금감원 12·11 예고안)을 인정소득으로 씁니다. 전세대출 이자상환분은 2025년 10월 29일부터 1주택자 수도권·규제지역 전세대출에 반영되고 있습니다.</p>';
      html += ruleTable();
      html += '<p class="footnote">은행권 DSR 40%, 2금융권 50%. 정책대출(버팀목 등)은 전세대출 DSR 제외. 2027년 소득산정 기준은 금융위 8·13 대책과 금감원 12·11 사전예고안(확정 전) 기준입니다.</p>';
      html += '</section>';
      return html;
    }

    var inc26 = r.income26;
    var inc27 = r.income27;
    var growthText = inc27.growth === null ? '직전 연도 소득 미입력' : '소득상승률 ' + formatGrowth(inc27.growth) + ' (직전 연도 대비)';
    var method27 = METHOD_LABEL[inc27.method] || '—';
    var fscNote = '';
    if (inc27.method === 'min23' && inc27.fscAugustIncome !== null && Math.abs(inc27.fscAugustIncome - inc27.income) > 1) {
      fscNote = ' · 금융위 8·13 안(3개년 평균) ' + formatWon(inc27.fscAugustIncome);
    } else if (inc27.note === 'priorYearMissing') {
      fscNote = ' · 직전 연도 소득을 입력하면 평균 기준이 적용됩니다';
    } else if (inc27.note === 'twoYearsOnly') {
      fscNote = ' · 2년 전 소득 미입력';
    }

    var cap26 = inc26.income * 0.40;
    var cap27 = inc27.income * 0.40;
    var capDelta = cap27 - cap26;

    html += '<div class="table-wrap">' +
      '<table class="data-table income-table">' +
        '<caption class="sr-only">2026년과 2027년 DSR 인정소득 비교</caption>' +
        '<thead><tr><th scope="col">구분</th><th scope="col">2026년 (현행)</th><th scope="col">2027년 (예정)</th></tr></thead>' +
        '<tbody>' +
          '<tr><th scope="row">인정 연소득</th><td data-label="2026년"><strong>' + formatWon(inc26.income) + '</strong></td><td data-label="2027년"><strong>' + formatWon(inc27.income) + '</strong><small class="cell-sub">' + escapeHtml(growthText) + '</small></td></tr>' +
          '<tr><th scope="row">산정 방식</th><td data-label="2026년">' + METHOD_LABEL[inc26.method] + '</td><td data-label="2027년">' + escapeHtml(method27) + (fscNote ? '<small class="cell-sub">' + escapeHtml(fscNote) + '</small>' : '') + '</td></tr>' +
          '<tr><th scope="row">연간 원리금 상환 여력<span class="row-sub">DSR 40% 기준</span></th><td data-label="2026년">' + formatWon(cap26) + '</td><td data-label="2027년">' + formatWon(cap27) + (capDelta !== 0 ? '<small class="cell-sub">' + formatDeltaWon(capDelta) + '</small>' : '') + '</td></tr>' +
        '</tbody>' +
      '</table>' +
    '</div>';

    if (r.dsr27) {
      var d26 = r.dsr26;
      var d27 = r.dsr27;
      var dsrDelta = (d27.dsr - d26.dsr) * 100;
      var meter26 = Math.min(100, Math.max(0, (d26.dsr / 0.40) * 100));
      var meter27 = Math.min(100, Math.max(0, (d27.dsr / 0.40) * 100));

      html += '<div class="dsr-estimate">' +
        '<p class="dsr-estimate-title">예상 DSR <span class="hint">희망 대출 ' + formatWon(s.desiredLoan) + ' · 금리 가정 ' + escapeHtml(String(s.ratePct)) + '% · 기존 대출 연간 원리금 ' + formatWon(s.existingAnnual) + '</span></p>' +
        '<div class="dsr-meters">' +
          '<div class="dsr-meter-row">' +
            '<div class="dsr-meter-top"><span>2026년 (인정소득 ' + formatWon(inc26.income) + ')</span><strong>' + formatPct(d26.dsr, 1) + '</strong></div>' +
            '<div class="dsr-meter" role="img" aria-label="2026년 예상 DSR ' + formatPct(d26.dsr, 1) + ', 상한 40%"><span style="width:' + meter26 + '%"></span></div>' +
          '</div>' +
          '<div class="dsr-meter-row">' +
            '<div class="dsr-meter-top"><span>2027년 (인정소득 ' + formatWon(inc27.income) + ')</span><strong class="' + (d27.exceeds ? 'text-danger' : '') + '">' + formatPct(d27.dsr, 1) + '</strong></div>' +
            '<div class="dsr-meter ' + (d27.exceeds ? 'dsr-meter-over' : '') + '" role="img" aria-label="2027년 예상 DSR ' + formatPct(d27.dsr, 1) + ', 상한 40%"><span style="width:' + meter27 + '%"></span></div>' +
          '</div>' +
        '</div>' +
        '<div class="dsr-facts">' +
          '<div><span>연간 이자상환분</span><strong>' + formatWon(d27.interest) + '</strong></div>' +
          '<div><span>DSR 변화</span><strong>' + (dsrDelta === 0 ? '변동 없음' : (dsrDelta > 0 ? '+' : '') + dsrDelta.toFixed(1) + '%p') + '</strong></div>' +
          '<div><span>DSR 40%까지 여유 (2027년)</span><strong class="' + (d27.remaining < 0 ? 'text-danger' : '') + '">' + (d27.remaining >= 0 ? formatPct(d27.remaining, 1) : '초과 ' + formatPct(Math.abs(d27.remaining), 1)) + '</strong></div>' +
          '<div><span>DSR 기준 최대 대출 (2026 → 2027)</span><strong>' + formatWon(d26.maxLoan) + ' → ' + formatWon(d27.maxLoan) + '</strong></div>' +
        '</div>' +
        (target
          ? '<p class="footnote">전세대출 DSR은 원금이 아니라 이자상환분만 반영하므로, DSR만 보면 위 최대 대출까지 가능하지만 실제로는 기관별 한도·정책상 상한·은행 심사가 먼저 적용됩니다. 은행권 DSR 상한은 40%(2금융권 50%)입니다.</p>'
          : '<p class="footnote">현행 기준 전세대출 DSR이 적용되지 않는 대상(무주택자·그 외 지역)이므로, 위 DSR은 참고용입니다. 다른 대출 심사나 향후 확대 적용 시에는 이 수치가 의미를 가질 수 있습니다.</p>') +
      '</div>';
    }

    html += ruleTable();
    html += '<p class="footnote">전세대출 DSR은 2025.10.29부터 1주택자(보유주택 소재지 무관)가 수도권·규제지역에서 받는 전세대출의 이자상환분에 적용됩니다. 2027년 소득산정 기준은 금융위 8·13 대책(2027년 1월 시행)과 금감원 12·11 사전예고안(2027.1.25 시행 예정, 의견수렴 2026.12.31까지) 기준이며 확정 전입니다.</p>';
    html += '</section>';
    return html;
  }

  /* ---------- 비거주 1주택자 제한 체크 ---------- */
  function renderRestriction(r) {
    var s = r.state;
    if (s.household !== 'one') return '';

    var res = r.restriction;
    var cond1Desc = (res.ownedType === 'apt' ? '아파트' : '비아파트') + ' · ' + (res.ownedRegion === 'capital' ? '수도권·규제지역' : '그 외 지역');
    var cond2Desc = res.tenant === 'family' ? '직계존비속에게 임대 — 제외' : '타인에게 임대 중';
    var cond3Desc = res.residence === 'never' ? '부부 모두 실거주 이력 없음' : (res.residence === 'living' ? '현재 거주 중 — 제외' : '과거 거주한 적 있음 — 제외');

    function condItem(ok, num, title, desc) {
      return '<li class="check-item ' + (ok ? 'is-yes' : 'is-no') + '">' +
        '<span class="check-icon" aria-hidden="true">' + (ok ? '✓' : '✗') + '</span>' +
        '<div class="check-body"><strong>' + num + ' ' + escapeHtml(title) + '</strong><span>' + escapeHtml(desc) + '</span></div>' +
      '</li>';
    }

    var verdict;
    if (res.isCandidate) {
      if (s.timing === '2026') {
        verdict = '<div class="verdict verdict-info"><strong>세 요건 모두 해당 — 다만 2026.12.31 이전 계약·접수(경과조치) 기준으로는 제한 없음</strong><p>2027.1.1 이후 신규 취급·만기연장은 원칙적으로 제한됩니다. 경과조치 요건(계약금 납부 증명 또는 전산 접수 완료 등)을 충족했는지 은행에서 확인하세요.</p></div>';
      } else if (r.blocked27) {
        verdict = '<div class="verdict verdict-danger"><strong>세 요건 모두 해당 — 2027.1.1부터 신규 취급·만기연장 원칙 금지</strong><p>아래 예외 사유에 해당하면 허용될 수 있습니다. 인정 여부는 금융회사 여신심사위원회·보증기관 심사에 따릅니다.</p></div>';
      } else {
        var scopeText = s.purpose === 'new' ? '신규 취급·만기연장' : '만기연장';
        verdict = '<div class="verdict verdict-success"><strong>세 요건 해당 — 선택한 예외 사유로 ' + scopeText + ' 허용 가능</strong><p>인정 여부는 거래 은행·보증기관 심사에 따르며, 2027년 보증비율 ' + formatPct(r.ratio27Effective) + '가 적용됩니다.</p></div>';
      }
    } else {
      var reasons = [];
      if (res.ownedType !== 'apt') reasons.push('비아파트(빌라·오피스텔 등) 보유');
      if (res.ownedRegion !== 'capital') reasons.push('보유주택이 수도권·규제지역 밖');
      if (res.tenant === 'family') reasons.push('직계존비속에게 임대');
      if (res.residence !== 'never') reasons.push('실거주 이력 있음(금융위 FAQ: 하루라도 실거주하면 제외)');
      verdict = '<div class="verdict verdict-info"><strong>비거주 1주택자 보증 제한 대상 아님</strong><p>사유: ' + escapeHtml(reasons.join(' · ') || '세 요건 중 하나 이상 미충족') + '. 다만 보증비율 인하(1주택자 70%·80%)는 주택 유형·거주 여부와 관계없이 적용됩니다.</p></div>';
    }

    var excBlock = '';
    if (res.isCandidate) {
      var items = C.EXCEPTIONS.map(function (ex) {
        var checked = r.exceptionResult.selected.indexOf(ex.code) !== -1 ? ' checked' : '';
        return '<label class="exc-item">' +
          '<input type="checkbox" data-exc="' + ex.code + '"' + checked + '>' +
          '<span class="exc-text"><strong>' + escapeHtml(ex.label) + '</strong><small>허용 범위: ' + escapeHtml(ex.scopeLabel) + '</small></span>' +
        '</label>';
      }).join('');
      excBlock = '<div class="exc-block">' +
        '<p class="exc-title">예외 사유 체크리스트 <span class="hint">해당 항목을 체크하면 결과에 반영됩니다</span></p>' +
        '<div class="exc-list">' + items + '</div>' +
        '<p class="hint">신규 취급은 ‘법적 의무에 따라 실거주가 예정된 경우’와 ‘금융회사 여신심사위원회가 인정하는 경우’만 허용되고, 나머지는 만기연장만 허용됩니다.</p>' +
        '<details class="mini-details">' +
          '<summary>규제예외 주택(보유주택이어도 제한 대상에서 빠지는 경우)</summary>' +
          '<ul class="mini-list">' +
            '<li>매도계약이 이미 체결된 주택(지자체 토지거래허가 신청 접수 포함)</li>' +
            '<li>어린이집, 준공 후 미분양 주택 최초 매입(조특법 특례 확인), 민간건설임대주택</li>' +
            '<li>상속·채권보전을 위한 경매참가 등 불가피한 취득</li>' +
            '<li>행안부장관 고시 인구감소(관심)지역 주택(취득 시 기준시가 비수도권 9억·그 외 4억 원 이하 등)</li>' +
            '<li>문화재, 그 밖에 이에 준하는 경우(금융회사 여신심사위원회)</li>' +
            '<li>보증기관 내규상 주택 수 산정 제외 주택(20㎡ 이하 등)</li>' +
          '</ul>' +
        '</details>' +
      '</div>';
    }

    return '<section class="card result-card restrict-card" id="restriction-card">' +
      cardHead('비거주 1주택자 보증 제한 체크', '2027.1.1 시행', 'badge-soft') +
      '<p class="restrict-lead">아래 세 요건에 <strong>모두</strong> 해당해야 ‘투기적 목적의 비거주 1주택자’로서 전세대출 보증 신규 취급·만기연장이 원칙적으로 제한됩니다.</p>' +
      '<ul class="check-list">' +
        condItem(res.cond1, '①', '수도권·규제지역 아파트를 보유한 1주택자(부부 합산)', cond1Desc) +
        condItem(res.cond2, '②', '해당 주택을 임대차 중 (직계존비속 임대는 제외)', cond2Desc) +
        condItem(res.cond3, '③', '본인과 배우자 모두 해당 주택에 실거주한 적 없음', cond3Desc) +
      '</ul>' +
      verdict +
      excBlock +
      '<p class="footnote">직장 이동·자녀 교육·부모 봉양 등 사정으로 비거주하게 된 경우라도 보유 주택에 하루라도 실거주한 이력이 있으면 규제 대상에서 제외됩니다(금융위 FAQ). 금융회사 여신심사위원회는 불가피한 비거주 사유를 탄력적으로 인정할 수 있습니다.</p>' +
    '</section>';
  }

  /* ---------- 타임라인 강조 ---------- */
  function highlightTimeline(timing) {
    var t26 = $('timeline-2026');
    var t27 = $('timeline-2027');
    if (t26) t26.classList.toggle('is-selected', timing === '2026');
    if (t27) t27.classList.toggle('is-selected', timing === '2027');
  }

  /* ---------- 결과 전체 렌더 ---------- */
  function renderResults(r) {
    var container = $('results');
    if (!container) return;
    container.innerHTML =
      renderAlerts(r) +
      renderStats(r) +
      renderCompare(r) +
      renderRatioExplainer(r) +
      renderInstitutions(r) +
      renderDsr(r) +
      renderRestriction(r);
  }

  /* ---------- 업데이트 ---------- */
  function update() {
    var form = readForm();
    syncRange('deposit', 'deposit-range', form.depositMan);
    syncRange('loan', 'loan-range', form.loanMan);

    var result = C.analyze(toCalcInput(form));
    lastResult = result;

    var depositHint = $('deposit-hint');
    if (depositHint) {
      depositHint.textContent = '= ' + formatWon(result.state.deposit) + (result.state.deposit >= 10000 ? ' (' + comma(Math.round(result.state.deposit / 10000)) + '만원)' : '');
    }
    var loanHint = $('loan-hint');
    if (loanHint) {
      var ratioToDeposit = result.state.deposit > 0 ? ((result.state.desiredLoan / result.state.deposit) * 100).toFixed(1) : '0.0';
      loanHint.textContent = '= ' + formatWon(result.state.desiredLoan) + ' · 보증금의 ' + ratioToDeposit + '%';
    }

    var oneHome = $('one-home-fields');
    if (oneHome) {
      if (result.state.household === 'one') oneHome.removeAttribute('hidden');
      else oneHome.setAttribute('hidden', '');
    }

    highlightTimeline(result.state.timing);
    renderMini(result);
    renderResults(result);
  }

  /* ---------- 이벤트 ---------- */
  function setSeg(field, value) {
    var wrap = document.querySelector('.segmented[data-field="' + field + '"]');
    if (!wrap) return;
    all('.seg-btn', wrap).forEach(function (btn) {
      var on = btn.getAttribute('data-value') === value;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function setNumber(id, value) {
    var el = $(id);
    if (el) el.value = String(value);
  }

  function bindEvents() {
    /* 숫자 입력 ↔ 슬라이더 */
    [['deposit', 'deposit-range'], ['loan', 'loan-range']].forEach(function (pair) {
      var input = $(pair[0]);
      var range = $(pair[1]);
      if (input) input.addEventListener('input', update);
      if (range) range.addEventListener('input', function () {
        var target = $(pair[0]);
        if (target) target.value = range.value;
        update();
      });
    });

    ['income1', 'income2', 'income3', 'ratePct', 'existingAnnual'].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener('input', update);
    });

    /* 빠른 선택: 보증금 */
    all('[data-deposit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setNumber('deposit', btn.getAttribute('data-deposit'));
        update();
      });
    });

    /* 빠른 선택: 대출금액 */
    all('[data-loan]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setNumber('loan', btn.getAttribute('data-loan'));
        update();
      });
    });
    all('[data-loan-ratio]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var ratio = parseFloat(btn.getAttribute('data-loan-ratio')) || 0.8;
        var deposit = parseNum($('deposit') ? $('deposit').value : 0);
        setNumber('loan', Math.round(deposit * ratio));
        update();
      });
    });

    /* 최대 참고한도로 맞추기 */
    var maxBtn = $('loan-max-btn');
    if (maxBtn) {
      maxBtn.addEventListener('click', function () {
        var form = readForm();
        var result = C.analyze(toCalcInput(form));
        var suggested = Math.floor(result.suggestedLoan / 10000);
        setNumber('loan', suggested);
        update();
        if (suggested === 0) {
          maxBtn.textContent = '참고한도 없음(보증 제한)';
          setTimeout(function () { maxBtn.textContent = '최대 참고한도로 맞추기'; }, 1600);
        }
      });
    }

    /* 세그먼트 버튼 */
    all('.segmented').forEach(function (wrap) {
      var field = wrap.getAttribute('data-field');
      all('.seg-btn', wrap).forEach(function (btn) {
        btn.addEventListener('click', function () {
          setSeg(field, btn.getAttribute('data-value'));
          update();
        });
      });
    });

    /* 거주 여부 라디오 */
    all('input[name="residence"]').forEach(function (radio) {
      radio.addEventListener('change', update);
    });

    /* 예외 체크박스(결과 영역은 다시 렌더되므로 이벤트 위임) */
    var results = $('results');
    if (results) {
      results.addEventListener('change', function (ev) {
        var target = ev.target;
        if (!target || !target.getAttribute) return;
        var code = target.getAttribute('data-exc');
        if (!code) return;
        update();
        var again = document.querySelector('input[data-exc="' + code + '"]');
        if (again) again.focus();
      });
    }

    /* 소득 패널: 숫자 입력 시 details 열림 유지 */
    var incomePanel = $('income-panel');
    if (incomePanel) {
      incomePanel.addEventListener('toggle', function () {
        if (incomePanel.open) update();
      });
    }
  }

  function init() {
    bindEvents();
    renderDday();
    update();
    /* 해시로 들어온 경우 해당 섹션으로 스크롤 */
    if (window.location.hash) {
      var target = document.querySelector(window.location.hash);
      if (target) target.scrollIntoView();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
