/*
 * 전세대출 2027 계산기 — 순수 계산 로직
 * 기준일: 2026-12-21
 *
 * 모든 금액은 '원' 단위의 숫자로 다룹니다. (화면에서는 만원 단위로 변환)
 * 이 파일은 브라우저(window.JeonseCalc)와 Node(module.exports)에서 모두 쓸 수 있습니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.JeonseCalc = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var EOK = 100000000;
  var POLICY = {
    updatedAt: '2026-12-21',
    effectiveDate: '2027-01-01',
    dsrIncomeEstimateDate: '2027-01-25',
    ratios: {
      '2026': {
        capital: { none: 0.80, one: 0.80, multi: null },
        other: { none: 0.90, one: 0.90, multi: null }
      },
      '2027': {
        capital: { none: 0.80, one: 0.70, multi: null },
        other: { none: 0.90, one: 0.80, multi: null }
      }
    },
    caps: {
      oneHomeCapitalLoanCap: 2 * EOK,       /* 2025-09-08 1주택자 수도권·규제지역 대출한도 일원화(3사 공통) */
      hfSubjectCapNone: 4 * EOK,             /* HF 보증과목별 한도 — 무주택 */
      hfSubjectCapOneCapital: 1.8 * EOK,     /* HF 보증과목별 한도 — 1주택자 수도권·규제지역 */
      hfSubjectCapOneOther: 2 * EOK,         /* HF 보증과목별 한도 — 1주택자 그 외 */
      hfDepositRatio: 0.80,                  /* HF 소요자금별 한도: 임차보증금 × 80% */
      hfCapitalFactor: 8 / 9,                /* HF 수도권·규제지역은 산출결과의 8/9만 인정 */
      hugDepositRatio: 0.80,                 /* HUG 전세대출보증: 전세보증금의 80% */
      hugRegionalCapCapitalNone: 4 * EOK,    /* HUG 수도권 상한(일반) */
      hugRegionalCapOtherNone: 3.2 * EOK,    /* HUG 그 외 지역 상한(일반) */
      hugOneHomeCap: 2 * EOK,                /* HUG 1주택자 상한(지역 무관) */
      hugIncomeInterestRatio: 0.40,          /* HUG: 연간 인정소득 대비 이자비용 40% 이내 */
      sgiRefMax: 5 * EOK,                    /* 참고: KB국민은행 SGI 보증 상품 최고 5억 원 */
      sgiRefOneOther: 3 * EOK,               /* 참고: KB국민은행 SGI 보증 상품 1주택 최고 3억 원 */
      depositCapCapital: 7 * EOK,            /* HF·HUG 일반 임차보증금 상한(수도권) */
      depositCapOther: 5 * EOK,              /* HF·HUG 일반 임차보증금 상한(그 외) */
      dsrCapBank: 0.40,                      /* 은행권 DSR 40% */
      dsrCapNonBank: 0.50                    /* 2금융권 DSR 50% */
    }
  };

  var EXCEPTIONS = [
    {
      code: 'legal',
      label: '법적 의무에 따라 실거주가 예정된 경우(예: 토지거래허가구역 내 세입자가 있는 주택 매수 등)',
      scope: 'both',
      scopeLabel: '신규취급·만기연장 허용'
    },
    {
      code: 'succession',
      label: '임대차계약 승계 조건부로 매수했으나 승계한 임대차계약이 종료되지 않아 실거주하지 못하는 경우',
      scope: 'renewal',
      scopeLabel: '승계한 임대차계약 종료일까지 만기연장 허용'
    },
    {
      code: 'nonreturn',
      label: '임대인의 보증금 미반환 등으로 전세대출 상환에 어려움이 있는 경우(내용증명·반환보증 이행청구·임차권 등기명령·소송·경매 등 증빙)',
      scope: 'renewal',
      scopeLabel: '만기연장 허용'
    },
    {
      code: 'eviction',
      label: '임대차계약 종료에 따라 퇴거할 예정이나 일정 조정 과정에서 연장이 필요한 경우',
      scope: 'renewalShort',
      scopeLabel: '단기 만기연장 허용(예: 6개월 내)'
    },
    {
      code: 'committee',
      label: '그 밖에 비거주 사유의 불가피성이 명백하다고 금융회사 여신심사위원회가 인정하는 경우',
      scope: 'both',
      scopeLabel: '신규취급·만기연장 허용'
    }
  ];

  function num(value) {
    var n = Number(value);
    if (!isFinite(n) || n < 0) return 0;
    return n;
  }

  function normalizeYear(year) {
    return String(year) === '2026' ? '2026' : '2027';
  }

  function normalizeHousehold(household) {
    if (household === 'none' || household === 'multi') return household;
    return 'one';
  }

  function normalizeRegion(region) {
    return region === 'other' ? 'other' : 'capital';
  }

  /* 연도·지역·주택 수별 보증비율. 다주택자는 보증 제한 대상이라 null */
  function getGuaranteeRatio(year, region, household) {
    var y = normalizeYear(year);
    var r = normalizeRegion(region);
    var h = normalizeHousehold(household);
    var value = POLICY.ratios[y][r][h];
    return value === undefined ? null : value;
  }

  /* 대출금액 → 보증기관 책임(보증금액) / 은행 미보증(리스크) 금액 */
  function calcGuaranteeSplit(loan, ratio) {
    if (ratio === null || ratio === undefined || !isFinite(ratio)) return null;
    var amount = num(loan);
    var guarantee = Math.floor(amount * ratio);
    return {
      loan: amount,
      ratio: ratio,
      guarantee: guarantee,
      bank: amount - guarantee
    };
  }

  /*
   * 비거주 1주택자 보증 제한 요건(3가지를 모두 충족해야 해당)
   * ① 수도권·규제지역 내 아파트를 보유한 1주택자(부부 합산)
   * ② 해당 주택을 임대차 중(본인·배우자의 직계존비속에게 임대한 경우 제외)
   * ③ 본인과 배우자 모두 해당 주택에 실거주한 적 없음
   */
  function getRestriction(input) {
    var household = normalizeHousehold(input.household);
    var ownedType = input.ownedType === 'nonapt' ? 'nonapt' : 'apt';
    var ownedRegion = normalizeRegion(input.ownedRegion);
    var residence = (input.residence === 'living' || input.residence === 'lived') ? input.residence : 'never';
    var tenant = input.tenant === 'family' ? 'family' : 'other';

    var cond1 = household === 'one' && ownedType === 'apt' && ownedRegion === 'capital';
    var cond2 = tenant === 'other';
    var cond3 = residence === 'never';

    var reasons = [];
    if (household !== 'one') reasons.push('household');
    else {
      if (ownedType !== 'apt') reasons.push('ownedType');
      if (ownedRegion !== 'capital') reasons.push('ownedRegion');
    }
    if (!cond2) reasons.push('familyTenant');
    if (!cond3) reasons.push('livedBefore');

    return {
      isCandidate: cond1 && cond2 && cond3,
      cond1: cond1,
      cond2: cond2,
      cond3: cond3,
      reasons: reasons,
      ownedType: ownedType,
      ownedRegion: ownedRegion,
      residence: residence,
      tenant: tenant
    };
  }

  /* 예외 사유 선택 결과. 신규취급은 legal·committee만, 만기연장은 다섯 가지 모두 허용 */
  function evaluateExceptions(input) {
    var raw = Array.isArray(input.exceptions) ? input.exceptions : [];
    var selected = [];
    for (var i = 0; i < EXCEPTIONS.length; i++) {
      if (raw.indexOf(EXCEPTIONS[i].code) !== -1) selected.push(EXCEPTIONS[i].code);
    }
    var allowsNew = selected.indexOf('legal') !== -1 || selected.indexOf('committee') !== -1;
    var allowsRenewal = selected.length > 0;
    var purpose = input.purpose === 'renewal' ? 'renewal' : 'new';
    var allowedForPurpose = purpose === 'new' ? allowsNew : allowsRenewal;
    return {
      selected: selected,
      allowsNew: allowsNew,
      allowsRenewal: allowsRenewal,
      allowedForPurpose: allowedForPurpose,
      purpose: purpose
    };
  }

  /*
   * DSR 소득 산정
   * 2026년(현행): 근로소득은 최근 1개년. (근로소득 외는 2년 변동률 20% 초과 시 2개년 평균)
   * 2027년(예정): 원칙 최근 1개년.
   *   직전 연도 대비 소득상승률 20% 초과 ~ 30% 이하 → 최근 2개년 평균
   *   30% 초과 → 금융위 8·13 안은 최근 3개년 평균, 금감원 12·11 사전예고안은 2개년·3개년 평균 중 작은 금액
   *   소득이 감소하거나 20% 이하 증가 → 최근 1개년
   */
  function getRecognizedIncome(opts) {
    var i1 = num(opts.income1);
    var i2 = num(opts.income2);
    var i3 = num(opts.income3);
    var year = normalizeYear(opts.year);
    var eps = 1e-12;

    if (i1 <= 0) {
      return {
        income: 0,
        growth: null,
        method: 'none',
        valid: false,
        avg2: null,
        avg3: null,
        fscAugustIncome: null
      };
    }

    if (year === '2026') {
      return {
        income: i1,
        growth: i2 > 0 ? (i1 - i2) / i2 : null,
        method: 'recent1',
        valid: true,
        avg2: null,
        avg3: null,
        fscAugustIncome: null
      };
    }

    if (i2 <= 0) {
      return {
        income: i1,
        growth: null,
        method: 'recent1',
        valid: true,
        avg2: null,
        avg3: null,
        fscAugustIncome: null,
        note: 'priorYearMissing'
      };
    }

    var growth = (i1 - i2) / i2;
    var avg2 = (i1 + i2) / 2;

    if (growth > 0.30 + eps) {
      if (i3 > 0) {
        var avg3 = (i1 + i2 + i3) / 3;
        return {
          income: Math.min(avg2, avg3),
          growth: growth,
          method: 'min23',
          valid: true,
          avg2: avg2,
          avg3: avg3,
          fscAugustIncome: avg3
        };
      }
      return {
        income: avg2,
        growth: growth,
        method: 'avg2',
        valid: true,
        avg2: avg2,
        avg3: null,
        fscAugustIncome: null,
        note: 'twoYearsOnly'
      };
    }

    if (growth > 0.20 + eps) {
      return {
        income: avg2,
        growth: growth,
        method: 'avg2',
        valid: true,
        avg2: avg2,
        avg3: null,
        fscAugustIncome: null
      };
    }

    return {
      income: i1,
      growth: growth,
      method: 'recent1',
      valid: true,
      avg2: null,
      avg3: null,
      fscAugustIncome: null
    };
  }

  /* 1주택자가 수도권·규제지역에서 전세대출을 받을 때만 전세대출 이자상환분 DSR 반영(2025-10-29~) */
  function dsrApplies(input) {
    return normalizeHousehold(input.household) === 'one' && normalizeRegion(input.region) === 'capital';
  }

  /* 전세대출은 원금이 아니라 이자상환분만 DSR에 반영 */
  function calcDsr(opts) {
    var income = num(opts.income);
    var loan = num(opts.loan);
    var rate = num(opts.ratePct) / 100;
    var existing = num(opts.existingAnnual);
    if (income <= 0 || rate <= 0) return null;
    var interest = loan * rate;
    var total = existing + interest;
    var dsr = total / income;
    var cap = POLICY.caps.dsrCapBank;
    var maxLoan = Math.max(0, (income * cap - existing) / rate);
    return {
      income: income,
      loan: loan,
      ratePct: num(opts.ratePct),
      interest: interest,
      existingAnnual: existing,
      total: total,
      dsr: dsr,
      cap: cap,
      exceeds: dsr > cap + 1e-12,
      remaining: cap - dsr,
      maxLoan: maxLoan
    };
  }

  /*
   * HF 일반전세자금보증
   * 보증한도 = min(① 보증과목별, ② 임차보증금×80%, ③ 상환능력별) × (수도권·규제지역 8/9)
   *  ① 무주택 4억 원, 1주택 수도권·규제지역 1.8억 원 / 그 외 2억 원
   * 대출금액 ≈ 보증한도 ÷ 보증비율. 1주택자 수도권·규제지역은 정책상 대출한도 2억 원 적용.
   * ③ 상환능력별 한도는 소득·부채 심사이므로 이 계산기에서는 '소득 충분' 가정.
   */
  function calcHf(opts) {
    var household = normalizeHousehold(opts.household);
    var region = normalizeRegion(opts.region);
    if (household === 'multi') {
      return { id: 'hf', eligible: false, reason: 'multi', ratio: null, maxLoan: null, guaranteeAtMax: null, bankAtMax: null };
    }
    if (opts.ratio === null || opts.ratio === undefined) {
      return { id: 'hf', eligible: false, reason: 'restricted', ratio: null, maxLoan: null, guaranteeAtMax: null, bankAtMax: null };
    }
    var deposit = num(opts.deposit);
    var subjectCap = household === 'one'
      ? (region === 'capital' ? POLICY.caps.hfSubjectCapOneCapital : POLICY.caps.hfSubjectCapOneOther)
      : POLICY.caps.hfSubjectCapNone;
    var depositCap = deposit * POLICY.caps.hfDepositRatio;
    var guaranteeLimit = Math.min(subjectCap, depositCap);
    var binding = depositCap <= subjectCap ? 'deposit80' : 'subject';
    if (region === 'capital') {
      guaranteeLimit = guaranteeLimit * POLICY.caps.hfCapitalFactor;
    }
    var rawLoan = guaranteeLimit / opts.ratio;
    var maxLoan = rawLoan;
    if (household === 'one' && region === 'capital' && maxLoan > POLICY.caps.oneHomeCapitalLoanCap) {
      maxLoan = POLICY.caps.oneHomeCapitalLoanCap;
      binding = 'policyCap';
    }
    maxLoan = Math.floor(maxLoan);
    var guaranteeAtMax = Math.min(Math.floor(guaranteeLimit), Math.round(maxLoan * opts.ratio));
    return {
      id: 'hf',
      eligible: true,
      ratio: opts.ratio,
      subjectCap: subjectCap,
      depositCap: depositCap,
      guaranteeLimit: guaranteeLimit,
      rawLoan: rawLoan,
      maxLoan: maxLoan,
      guaranteeAtMax: guaranteeAtMax,
      bankAtMax: maxLoan - guaranteeAtMax,
      binding: binding
    };
  }

  /*
   * HUG 전세안심보증(옛 전세금안심대출보증)
   * 대출 기준액 = min(① 전세보증금의 80%, ② 수도권 4억·그 외 3.2억 [1주택자는 2억], ③ 이자비용 ≤ 연간 인정소득×40%)
   * 보증금액 = 대출 기준액 × 보증비율
   * 전세반환보증 요건(주택가격×90% − 선순위채권 등)은 시세를 입력받지 않아 반영하지 않음.
   */
  function calcHug(opts) {
    var household = normalizeHousehold(opts.household);
    var region = normalizeRegion(opts.region);
    if (household === 'multi') {
      return { id: 'hug', eligible: false, reason: 'multi', ratio: null, maxLoan: null, guaranteeAtMax: null, bankAtMax: null };
    }
    if (opts.ratio === null || opts.ratio === undefined) {
      return { id: 'hug', eligible: false, reason: 'restricted', ratio: null, maxLoan: null, guaranteeAtMax: null, bankAtMax: null };
    }
    var deposit = num(opts.deposit);
    var depositCap = deposit * POLICY.caps.hugDepositRatio;
    var regionalCap = household === 'one'
      ? POLICY.caps.hugOneHomeCap
      : (region === 'capital' ? POLICY.caps.hugRegionalCapCapitalNone : POLICY.caps.hugRegionalCapOtherNone);
    var incomeCap = Infinity;
    if (num(opts.income) > 0 && num(opts.ratePct) > 0) {
      incomeCap = num(opts.income) * POLICY.caps.hugIncomeInterestRatio / (num(opts.ratePct) / 100);
    }
    var maxLoan = Math.min(depositCap, regionalCap, incomeCap);
    var binding = 'deposit80';
    if (regionalCap <= depositCap && regionalCap <= incomeCap) binding = 'regionalCap';
    else if (incomeCap < depositCap && incomeCap < regionalCap) binding = 'incomeCap';
    maxLoan = Math.floor(maxLoan);
    var guaranteeAtMax = Math.round(maxLoan * opts.ratio);
    return {
      id: 'hug',
      eligible: true,
      ratio: opts.ratio,
      depositCap: depositCap,
      regionalCap: regionalCap,
      incomeCap: isFinite(incomeCap) ? incomeCap : null,
      maxLoan: maxLoan,
      guaranteeAtMax: guaranteeAtMax,
      bankAtMax: maxLoan - guaranteeAtMax,
      binding: binding
    };
  }

  /*
   * SGI서울보증 — 기관 자체 한도 공시를 확인하지 못해 '참고값'
   * KB국민은행 플러스 전세자금대출(서울보증보험 보증) 상품 안내 기준:
   *   최고 5억 원, 임차보증금의 80% 이내, 1주택자 최고 3억 원,
   *   2025.9.8 이후 1주택자 수도권·규제지역 최대 2억 원.
   * 선순위 설정최고액과 대출금 합계가 시세의 80% 이내 조건은 반영하지 않음.
   */
  function calcSgi(opts) {
    var household = normalizeHousehold(opts.household);
    var region = normalizeRegion(opts.region);
    if (household === 'multi') {
      return { id: 'sgi', eligible: false, reason: 'multi', ratio: null, maxLoan: null, guaranteeAtMax: null, bankAtMax: null };
    }
    if (opts.ratio === null || opts.ratio === undefined) {
      return { id: 'sgi', eligible: false, reason: 'restricted', ratio: null, maxLoan: null, guaranteeAtMax: null, bankAtMax: null };
    }
    var deposit = num(opts.deposit);
    var depositCap = deposit * 0.80;
    var productCap = POLICY.caps.sgiRefMax;
    var oneCap = household === 'one'
      ? (region === 'capital' ? POLICY.caps.oneHomeCapitalLoanCap : POLICY.caps.sgiRefOneOther)
      : Infinity;
    var maxLoan = Math.min(depositCap, productCap, oneCap);
    var binding = 'deposit80';
    if (productCap <= depositCap && productCap <= oneCap) binding = 'productCap';
    else if (oneCap < depositCap && oneCap < productCap) binding = 'oneCap';
    maxLoan = Math.floor(maxLoan);
    var guaranteeAtMax = Math.round(maxLoan * opts.ratio);
    return {
      id: 'sgi',
      eligible: true,
      reference: true,
      ratio: opts.ratio,
      depositCap: depositCap,
      productCap: productCap,
      oneCap: isFinite(oneCap) ? oneCap : null,
      maxLoan: maxLoan,
      guaranteeAtMax: guaranteeAtMax,
      bankAtMax: maxLoan - guaranteeAtMax,
      binding: binding
    };
  }

  function maxOfficial(institutions) {
    var max = 0;
    for (var i = 0; i < institutions.length; i++) {
      var item = institutions[i];
      if (item.eligible && (item.id === 'hf' || item.id === 'hug') && item.maxLoan > max) {
        max = item.maxLoan;
      }
    }
    return max;
  }

  function analyze(input) {
    var state = {
      deposit: num(input.deposit),
      desiredLoan: num(input.desiredLoan),
      region: normalizeRegion(input.region),
      household: normalizeHousehold(input.household),
      ownedType: input.ownedType === 'nonapt' ? 'nonapt' : 'apt',
      ownedRegion: normalizeRegion(input.ownedRegion),
      residence: (input.residence === 'living' || input.residence === 'lived') ? input.residence : 'never',
      tenant: input.tenant === 'family' ? 'family' : 'other',
      purpose: input.purpose === 'renewal' ? 'renewal' : 'new',
      timing: input.timing === '2026' ? '2026' : '2027',
      exceptions: Array.isArray(input.exceptions) ? input.exceptions.slice() : [],
      income1: num(input.income1),
      income2: num(input.income2),
      income3: num(input.income3),
      ratePct: num(input.ratePct),
      existingAnnual: num(input.existingAnnual)
    };

    var yearApplied = state.timing;
    var ratio26 = getGuaranteeRatio('2026', state.region, state.household);
    var ratio27 = getGuaranteeRatio('2027', state.region, state.household);
    var restriction = getRestriction(state);
    var exceptionResult = evaluateExceptions(state);
    var blocked27 = state.household === 'one' && restriction.isCandidate && !exceptionResult.allowedForPurpose;
    var ratio27Effective = blocked27 ? null : ratio27;
    var ratioApplied = yearApplied === '2026' ? ratio26 : ratio27Effective;

    var split26 = ratio26 === null ? null : calcGuaranteeSplit(state.desiredLoan, ratio26);
    var split27 = ratio27Effective === null ? null : calcGuaranteeSplit(state.desiredLoan, ratio27Effective);
    var splitApplied = ratioApplied === null ? null : calcGuaranteeSplit(state.desiredLoan, ratioApplied);

    var income26 = getRecognizedIncome({ year: '2026', income1: state.income1, income2: state.income2, income3: state.income3 });
    var income27 = getRecognizedIncome({ year: '2027', income1: state.income1, income2: state.income2, income3: state.income3 });
    var dsrTarget = dsrApplies(state);
    var dsr26 = income26.valid ? calcDsr({ income: income26.income, loan: state.desiredLoan, ratePct: state.ratePct, existingAnnual: state.existingAnnual }) : null;
    var dsr27 = income27.valid ? calcDsr({ income: income27.income, loan: state.desiredLoan, ratePct: state.ratePct, existingAnnual: state.existingAnnual }) : null;

    var inst26 = [calcHf({ deposit: state.deposit, region: state.region, household: state.household, ratio: ratio26 }), calcHug({ deposit: state.deposit, region: state.region, household: state.household, ratio: ratio26, income: state.income1, ratePct: state.ratePct }), calcSgi({ deposit: state.deposit, region: state.region, household: state.household, ratio: ratio26 })];
    var inst27 = [calcHf({ deposit: state.deposit, region: state.region, household: state.household, ratio: ratio27Effective }), calcHug({ deposit: state.deposit, region: state.region, household: state.household, ratio: ratio27Effective, income: income27.valid ? income27.income : 0, ratePct: state.ratePct }), calcSgi({ deposit: state.deposit, region: state.region, household: state.household, ratio: ratio27Effective })];

    var maxOfficial26 = maxOfficial(inst26);
    var maxOfficial27 = maxOfficial(inst27);

    var warnings = [];
    var depositCap = state.region === 'capital' ? POLICY.caps.depositCapCapital : POLICY.caps.depositCapOther;
    if (state.deposit > depositCap) warnings.push('depositOverProductCap');
    if (state.desiredLoan > state.deposit) warnings.push('loanOverDeposit');
    if (state.household === 'multi') warnings.push('multiHousehold');
    if (state.household === 'one' && restriction.isCandidate) warnings.push(blocked27 ? 'nonResidentRestricted' : 'nonResidentException');

    var suggestedBase = yearApplied === '2026' ? maxOfficial26 : maxOfficial27;
    var suggestedDsr = yearApplied === '2026' ? dsr26 : dsr27;
    var suggestedLoan = suggestedBase;
    if (dsrTarget && suggestedDsr && suggestedDsr.income > 0) {
      suggestedLoan = Math.min(suggestedBase, suggestedDsr.maxLoan);
    }
    if (yearApplied === '2027' && blocked27) suggestedLoan = 0;
    suggestedLoan = Math.max(0, Math.floor(suggestedLoan));

    return {
      state: state,
      policy: POLICY,
      exceptions: EXCEPTIONS,
      yearApplied: yearApplied,
      ratio26: ratio26,
      ratio27: ratio27,
      ratio27Effective: ratio27Effective,
      ratioApplied: ratioApplied,
      regardlessRatios: {
        '2026': ratio26,
        '2027': ratio27
      },
      restriction: restriction,
      exceptionResult: exceptionResult,
      blocked27: blocked27,
      split26: split26,
      split27: split27,
      splitApplied: splitApplied,
      institutions: { '2026': inst26, '2027': inst27 },
      maxOfficial26: maxOfficial26,
      maxOfficial27: maxOfficial27,
      suggestedLoan: suggestedLoan,
      dsrTarget: dsrTarget,
      income26: income26,
      income27: income27,
      dsr26: dsr26,
      dsr27: dsr27,
      warnings: warnings,
      depositCap: depositCap
    };
  }

  return {
    POLICY: POLICY,
    EXCEPTIONS: EXCEPTIONS,
    EOK: EOK,
    getGuaranteeRatio: getGuaranteeRatio,
    calcGuaranteeSplit: calcGuaranteeSplit,
    getRestriction: getRestriction,
    evaluateExceptions: evaluateExceptions,
    getRecognizedIncome: getRecognizedIncome,
    dsrApplies: dsrApplies,
    calcDsr: calcDsr,
    calcHf: calcHf,
    calcHug: calcHug,
    calcSgi: calcSgi,
    analyze: analyze
  };
});
