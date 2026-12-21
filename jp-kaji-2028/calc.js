/*
 * 家事支援サービス・ベビーシッター税額控除シミュレーター — 計算ロジック
 *
 * 根拠（2026-12-21 確認）:
 *  - 自由民主党・日本維新の会「令和9年度税制改正大綱」（2026年12月18日）
 *      第1の2(2)①「家事支援サービス・ベビーシッター税制の創設」（11頁）
 *      第2の1 3(1)〔新設〕(1)「特定家事支援サービス利用料等を支払った場合の所得税額の特別控除の創設」（36〜39頁）
 *    https://storage.jimin.jp/pdf/news/policy/214884_1.pdf
 *  - こども家庭庁「令和9年度税制改正要望事項」（家事支援サービスやベビーシッター等の利用に要する費用に係る税制上の所要の措置）
 *    https://www.mof.go.jp/tax_policy/tax_reform/outline/fy2027/request/cfa/09y_cfa_k_04.pdf
 *  - 国税庁「令和8年度税制改正による所得税の基礎控除の引上げ等について」
 *    https://www.nta.go.jp/users/gensen/2026kiso/
 *  - 国税庁 タックスアンサー No.2260「所得税の税率」
 *    https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/2260.htm
 *
 * 単位:
 *  - 入力金額（housekeepingPaidMan / sitterPaidMan / subsidyMan / incomeTaxMan）は「万円」。
 *  - 計算はすべて「円」（整数）で行い、結果も円で返す。
 *  - ES5 互換（dukpy などの古い JS エンジンからも実行可能）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.KajiCreditCalc = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CONST = {
    START_YEAR: 2028,
    END_YEAR: 2032,
    START_DATE: '2028-01-01',
    END_DATE: '2032-12-31',
    PERIOD_TEXT: '令和10年1月1日〜令和14年12月31日',
    PERIOD_TEXT_JA: '2028年1月1日〜2032年12月31日',
    CAP_YEN: 500000,             // 家事支援＋ベビーシッター合計の年間上限（50万円）
    RATE: 0.20,                  // 控除割合（20%）
    MAX_CREDIT_YEN: 100000,      // 年間の控除上限（10万円）
    YEARS: [2028, 2029, 2030, 2031, 2032],
    REIWA: { '2028': '令和10年', '2029': '令和11年', '2030': '令和12年', '2031': '令和13年', '2032': '令和14年' },
    SITTER_AGE_LIMIT: 13,            // ベビーシッター: 年齢13歳未満
    HOUSEKEEPING_AGE_LIMIT: 19,      // 家事支援: 年齢19歳未満
    // 簡易目安（年収→所得税の額）に使う令和10年分（2028年）の所得控除額。
    // 令和8年度税制改正後の給与所得控除（最低69万円・上限195万円）と基礎控除（令和10年分以後）による。
    BASIC_DEDUCTION_LOW: 990000,       // 合計所得金額 132万円以下
    BASIC_DEDUCTION_STD: 620000,       // 合計所得金額 132万円超 2,350万円以下
    BASIC_DEDUCTION_LOW_LIMIT: 1320000,
    BASIC_DEDUCTION_LIMIT: 23500000,
    SALARY_DEDUCTION_MIN: 690000,
    SALARY_DEDUCTION_MAX: 1950000
  };

  // 所得税の速算表（円）。課税所得 × 税率 − 控除額（国税庁 No.2260）。
  var INCOME_TAX_BRACKETS = [
    { upTo: 1949000, rate: 0.05, deduct: 0 },
    { upTo: 3299000, rate: 0.10, deduct: 97500 },
    { upTo: 6949000, rate: 0.20, deduct: 427500 },
    { upTo: 8999000, rate: 0.30, deduct: 636000 },
    { upTo: 17999000, rate: 0.33, deduct: 1536000 },
    { upTo: 39999000, rate: 0.40, deduct: 2796000 },
    { upTo: Infinity, rate: 0.45, deduct: 4796000 }
  ];

  function toNumber(value) {
    if (value === null || value === undefined || value === '') { return NaN; }
    var n = typeof value === 'number' ? value : Number(value);
    return isFinite(n) ? n : NaN;
  }

  function toYen(man) {
    var n = toNumber(man);
    if (isNaN(n) || n < 0) { return 0; }
    return Math.round(n * 10000);
  }

  function formatYen(yen) {
    var n = Math.round(Number(yen) || 0);
    var sign = n < 0 ? '-' : '';
    var s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return sign + s + '円';
  }

  function formatPercent(rate) {
    var p = Math.round(rate * 1000) / 10;
    return p + '%';
  }

  /* ---------- 支払い時期 ---------- */

  function evalPeriod(key) {
    if (key === 'before') {
      return {
        key: 'before', inPeriod: false,
        label: '2027年（令和9年）以前の支払い',
        short: '対象期間前',
        reason: '2027年以前の支払いは対象外です（対象は2028年1月1日以後の支払い）'
      };
    }
    if (key === 'after') {
      return {
        key: 'after', inPeriod: false,
        label: '2033年（令和15年）以後の支払い',
        short: '対象期間後',
        reason: '2033年以後の支払いは大綱上の対象期間外です（対象は2032年12月31日までの支払い）'
      };
    }
    return {
      key: 'target', inPeriod: true,
      label: '2028年〜2032年の支払い',
      short: '対象期間内',
      reason: ''
    };
  }

  /* ---------- 家族・利用場所・事業者 ---------- */

  function evalFamily(input) {
    var same = input.sameLivelihood !== false; // 生計を一にする（既定: true）
    var under13 = !!input.hasChildUnder13;
    var teen = !!input.hasChild13to18;
    var care = !!input.hasCareRelative;
    var careLiving = input.careLiving === 'separate' || input.careLiving === 'facility' ? input.careLiving : 'cohabiting';
    var disability = !!input.hasDisabilityRelative;
    var disabilityLiving = input.disabilityLiving === 'separate' || input.disabilityLiving === 'facility' ? input.disabilityLiving : 'cohabiting';

    var parts = [];
    if (same && under13) { parts.push('同居する13歳未満の子（ベビーシッター・家事支援の対象）'); }
    if (same && teen) { parts.push('同居する13歳以上19歳未満の子（家事支援の対象）'); }
    if (same && care && careLiving === 'cohabiting') { parts.push('同居する要介護・要支援の認定を受けた親族'); }
    if (same && care && careLiving === 'separate') { parts.push('別居する要介護・要支援の認定を受けた親族（介護保険施設等に入所していない）'); }
    if (same && disability && disabilityLiving === 'cohabiting') { parts.push('同居する障害のある親族（障害者・障害福祉サービス受給者証）'); }
    if (same && disability && disabilityLiving === 'separate') { parts.push('別居する障害のある親族（施設等に入所していない）'); }

    var excludedParts = [];
    if (same && care && careLiving === 'facility') { excludedParts.push('要介護・要支援の親族が介護保険施設等に入所中（別居）'); }
    if (same && disability && disabilityLiving === 'facility') { excludedParts.push('障害のある親族が施設等に入所中（別居）'); }

    var housekeeping = same && (
      under13 || teen ||
      (care && careLiving !== 'facility') ||
      (disability && disabilityLiving !== 'facility')
    );
    var sitter = same && under13;

    var housekeepingDetail = parts.join('／');
    var housekeepingReason = '';
    if (!same) {
      housekeepingReason = '生計を一にする親族でない場合は対象外です';
    } else if (!housekeeping) {
      housekeepingReason = excludedParts.length
        ? '該当する親族がいますが、別居で介護保険施設等に入所中のため対象外です'
        : '家事支援サービスの対象となる親族の要件を満たしていません（同居する19歳未満の子、要介護・要支援の認定を受けた親族、障害のある親族など）';
    }

    var sitterDetail = '';
    var sitterReason = '';
    if (same && under13) {
      sitterDetail = '同居する13歳未満の子（生計を一にする親族）がいる';
    } else if (!same) {
      sitterReason = '生計を一にする親族でない場合は対象外です';
    } else {
      sitterReason = '生計を一にする13歳未満の親族で、本人または配偶者と同居している人がいません';
    }

    return {
      sameLivelihood: same,
      hasChildUnder13: under13,
      hasChild13to18: teen,
      hasCareRelative: care,
      careLiving: careLiving,
      hasDisabilityRelative: disability,
      disabilityLiving: disabilityLiving,
      housekeeping: housekeeping,
      housekeepingDetail: housekeepingDetail,
      housekeepingReason: housekeepingReason,
      sitter: sitter,
      sitterDetail: sitterDetail,
      sitterReason: sitterReason,
      excludedParts: excludedParts
    };
  }

  function normalizeProvider(value) {
    if (value === 'yes' || value === 'no') { return value; }
    return 'unknown';
  }

  function evalService(period, familyOk, familyReason, placeHome, notSpecial, provider) {
    var fails = [];
    if (!period.inPeriod) { fails.push(period.reason); }
    if (!familyOk) { fails.push(familyReason || '対象となる親族の要件を満たしていません'); }
    if (!placeHome) { fails.push('利用場所が本人または配偶者の自宅ではありません（自宅以外での利用は対象外）'); }
    if (!notSpecial) { fails.push('配偶者など特別の関係にある者が提供するサービスは対象外です'); }
    if (provider === 'no') { fails.push('一定の基準に適合する事業者等が提供するサービスが対象です'); }
    if (fails.length) {
      return { status: 'not_eligible', eligible: false, conditional: false, reasons: fails };
    }
    if (provider === 'unknown') {
      return {
        status: 'conditional', eligible: true, conditional: true,
        reasons: ['事業者の基準（今後創設される事業者認定・国家資格等）は大綱段階では未確定です。基準に適合する事業者の場合に対象となります。']
      };
    }
    return { status: 'ok', eligible: true, conditional: false, reasons: [] };
  }

  function evaluateEligibility(input) {
    input = input || {};
    var period = evalPeriod(input.period);
    var family = evalFamily(input);
    var placeHome = input.placeHome !== false;
    var notSpecial = input.notSpecialRelation !== false;
    var provider = normalizeProvider(input.providerQualified);

    var hk = evalService(period, family.housekeeping, family.housekeepingReason, placeHome, notSpecial, provider);
    var st = evalService(period, family.sitter, family.sitterReason, placeHome, notSpecial, provider);

    var services = {
      housekeeping: {
        key: 'housekeeping', name: '家事支援サービス',
        status: hk.status, eligible: hk.eligible, conditional: hk.conditional, reasons: hk.reasons
      },
      sitter: {
        key: 'sitter', name: 'ベビーシッター',
        status: st.status, eligible: st.eligible, conditional: st.conditional, reasons: st.reasons
      }
    };

    var overall = evalOverall(period, services);
    return { period: period, family: family, provider: provider, placeHome: placeHome, notSpecialRelation: notSpecial, services: services, overall: overall };
  }

  function evalOverall(period, services) {
    var hk = services.housekeeping;
    var st = services.sitter;
    if (!period.inPeriod) {
      return { status: 'out_of_period', label: '支払い時期が対象期間外です', pillClass: 'pill-danger', detail: period.reason };
    }
    var count = (hk.eligible ? 1 : 0) + (st.eligible ? 1 : 0);
    if (count === 0) {
      return { status: 'not_eligible', label: '対象要件を満たしていません', pillClass: 'pill-danger', detail: '赤字の項目を確認してください。' };
    }
    if (count === 2) {
      if (hk.conditional || st.conditional) {
        return {
          status: 'conditional', label: '対象となる可能性があります（事業者基準は未確定）', pillClass: 'pill-warn',
          detail: '家事支援サービス・ベビーシッターともに要件を満たしますが、対象事業者の基準は大綱段階では未確定です。'
        };
      }
      return {
        status: 'eligible', label: '対象です（家事支援・ベビーシッター）', pillClass: 'pill-success',
        detail: '家事支援サービス・ベビーシッターともに要件を満たします。'
      };
    }
    var only = hk.eligible ? hk : st;
    var onlyName = hk.eligible ? '家事支援サービス' : 'ベビーシッター';
    if (only.conditional) {
      return {
        status: 'partial', label: onlyName + 'のみ対象（事業者基準は未確定）', pillClass: 'pill-warn',
        detail: onlyName + 'のみ要件を満たします（対象事業者の基準は大綱段階では未確定です）。'
      };
    }
    return { status: 'partial', label: onlyName + 'のみ対象', pillClass: 'pill-warn', detail: onlyName + 'のみ要件を満たします。' };
  }

  /* ---------- 金額計算 ---------- */

  function calcAmounts(input, services) {
    input = input || {};
    var hkEligible = !!(services && services.housekeeping && services.housekeeping.eligible);
    var stEligible = !!(services && services.sitter && services.sitter.eligible);

    var hkPaidInputYen = toYen(input.housekeepingPaidMan);
    var stPaidInputYen = toYen(input.sitterPaidMan);
    var subsidyInputYen = toYen(input.subsidyMan);

    var hkPaidYen = hkEligible ? hkPaidInputYen : 0;
    var stPaidYen = stEligible ? stPaidInputYen : 0;
    var excludedHousekeepingYen = hkEligible ? 0 : hkPaidInputYen;
    var excludedSitterYen = stEligible ? 0 : stPaidInputYen;

    // 補助金等はまず家事支援利用料から差し引いて按分する。
    // 大綱の上限は「家事支援＋ベビーシッター合わせて年50万円」なので、
    // 合計の控除対象利用料は補助金等の配分方法によらず min(合計 − 補助金等, 50万円) で同じになる。
    var subsidyToHk = Math.min(subsidyInputYen, hkPaidYen);
    var subsidyToSt = Math.min(subsidyInputYen - subsidyToHk, stPaidYen);
    var subsidyUsedYen = subsidyToHk + subsidyToSt;
    var subsidyUnusedYen = subsidyInputYen - subsidyUsedYen;

    var hkAfterYen = hkPaidYen - subsidyToHk;
    var stAfterYen = stPaidYen - subsidyToSt;
    var netUsageYen = hkAfterYen + stAfterYen;

    // 家事支援: 50万円が上限
    var hkCountedYen = Math.min(hkAfterYen, CONST.CAP_YEN);
    // ベビーシッター: 上限は「50万円 − その年に支払った特定家事支援サービス利用料の額」（大綱 ②）
    var sitterCapYen = Math.max(0, CONST.CAP_YEN - hkAfterYen);
    var stCountedYen = Math.min(stAfterYen, sitterCapYen);
    var countedUsageYen = hkCountedYen + stCountedYen;
    if (countedUsageYen > CONST.CAP_YEN) { countedUsageYen = CONST.CAP_YEN; }

    var rawCreditYen = Math.round(countedUsageYen * CONST.RATE);

    var taxProvided = input.incomeTaxMan !== '' && input.incomeTaxMan !== null && input.incomeTaxMan !== undefined && !isNaN(toNumber(input.incomeTaxMan));
    var incomeTaxYen = taxProvided ? Math.max(0, toYen(input.incomeTaxMan)) : null;
    var appliedCreditYen = rawCreditYen;
    var cappedByTax = false;
    var unusedCreditYen = 0;
    if (incomeTaxYen !== null && rawCreditYen > incomeTaxYen) {
      appliedCreditYen = incomeTaxYen;
      unusedCreditYen = rawCreditYen - incomeTaxYen;
      cappedByTax = true;
    }

    return {
      housekeepingPaidYen: hkPaidYen,
      sitterPaidYen: stPaidYen,
      excludedHousekeepingYen: excludedHousekeepingYen,
      excludedSitterYen: excludedSitterYen,
      subsidyYen: subsidyInputYen,
      subsidyToHousekeepingYen: subsidyToHk,
      subsidyToSitterYen: subsidyToSt,
      subsidyUsedYen: subsidyUsedYen,
      subsidyUnusedYen: subsidyUnusedYen,
      housekeepingAfterSubsidyYen: hkAfterYen,
      sitterAfterSubsidyYen: stAfterYen,
      netUsageYen: netUsageYen,
      housekeepingCountedYen: hkCountedYen,
      sitterCapYen: sitterCapYen,
      sitterCountedYen: stCountedYen,
      countedUsageYen: countedUsageYen,
      remainingCapYen: CONST.CAP_YEN - countedUsageYen,
      rawCreditYen: rawCreditYen,
      incomeTaxProvided: taxProvided,
      incomeTaxYen: incomeTaxYen,
      appliedCreditYen: appliedCreditYen,
      cappedByTax: cappedByTax,
      unusedCreditYen: unusedCreditYen,
      maxCreditYen: CONST.MAX_CREDIT_YEN
    };
  }

  /* ---------- 5年間（2028〜2032）のシミュレーション ---------- */

  function calcFiveYear(amounts, period) {
    var years = [];
    var cum = 0;
    for (var i = 0; i < CONST.YEARS.length; i++) {
      var y = CONST.YEARS[i];
      cum += amounts.appliedCreditYen;
      years.push({
        year: y,
        reiwa: CONST.REIWA[String(y)],
        countedUsageYen: amounts.countedUsageYen,
        rawCreditYen: amounts.rawCreditYen,
        appliedCreditYen: amounts.appliedCreditYen,
        cappedByTax: amounts.cappedByTax,
        cumulativeYen: cum
      });
    }
    var maxTotalYen = CONST.MAX_CREDIT_YEN * CONST.YEARS.length;
    var totalAppliedYen = amounts.appliedCreditYen * CONST.YEARS.length;
    var totalRawYen = amounts.rawCreditYen * CONST.YEARS.length;
    return {
      years: years,
      totalAppliedYen: totalAppliedYen,
      totalRawYen: totalRawYen,
      maxTotalYen: maxTotalYen,
      percentOfMax: maxTotalYen > 0 ? Math.round((totalAppliedYen / maxTotalYen) * 1000) / 10 : 0,
      inPeriod: !!(period && period.inPeriod)
    };
  }

  /* ---------- 要件チェック ---------- */

  function buildChecks(input, eligibility, amounts) {
    var period = eligibility.period;
    var fam = eligibility.family;
    var services = eligibility.services;
    var provider = eligibility.provider;
    var checks = [];

    // 1. 支払い時期
    checks.push({
      key: 'period', label: '支払い時期',
      status: period.inPeriod ? 'pass' : 'fail',
      detail: period.inPeriod
        ? '2028年1月1日〜2032年12月31日（令和10年1月1日〜令和14年12月31日）の支払い'
        : period.reason
    });

    // 2. 生計を一にする親族
    checks.push({
      key: 'livelihood', label: '生計を一にする親族',
      status: fam.sameLivelihood ? 'pass' : 'fail',
      detail: fam.sameLivelihood ? '対象となる親族と生計を一にしている' : '生計を一にする親族でない場合は対象外です'
    });

    // 3. 家事支援サービスの対象親族
    checks.push({
      key: 'housekeepingRelative', label: '対象となる親族（家事支援サービス）',
      status: fam.housekeeping ? 'pass' : 'fail',
      detail: fam.housekeeping ? fam.housekeepingDetail : fam.housekeepingReason
    });

    // 4. ベビーシッターの対象親族
    checks.push({
      key: 'sitterRelative', label: '対象となる親族（ベビーシッター）',
      status: fam.sitter ? 'pass' : 'fail',
      detail: fam.sitter ? fam.sitterDetail : fam.sitterReason
    });

    // 5. 利用場所
    checks.push({
      key: 'place', label: 'サービスの利用場所',
      status: eligibility.placeHome ? 'pass' : 'fail',
      detail: eligibility.placeHome
        ? '本人または配偶者の自宅（ベビーシッターは子の居宅）で利用'
        : '本人または配偶者の自宅以外での利用は対象外です'
    });

    // 6. 提供者との関係（特別の関係）
    checks.push({
      key: 'special', label: 'サービス提供者との関係',
      status: eligibility.notSpecialRelation ? 'pass' : 'fail',
      detail: eligibility.notSpecialRelation
        ? '配偶者など特別の関係にある者が提供するサービスではない'
        : '配偶者など特別の関係にある者が提供するサービスは対象外です'
    });

    // 7. 事業者の基準
    var provStatus = provider === 'yes' ? 'pass' : (provider === 'no' ? 'fail' : 'warn');
    var provDetail = provider === 'yes'
      ? '一定の基準に適合する事業者等（基準は今後創設）'
      : provider === 'no'
        ? '一定の基準に適合する事業者等が提供するサービスが対象です'
        : '事業者の基準（事業者認定・国家資格等）は大綱段階では未確定です（今後創設）';
    checks.push({ key: 'provider', label: 'サービス事業者の基準', status: provStatus, detail: provDetail });

    // 8. 所得税の額による上限
    if (amounts.cappedByTax) {
      checks.push({
        key: 'taxCap', label: '所得税の額による上限', status: 'warn',
        detail: '算出した税額控除額 ' + formatYen(amounts.rawCreditYen) + ' がその年分の所得税の額を超えるため、控除できる金額は所得税の額までです（超えた分の取扱いは未確定）'
      });
    } else if (amounts.incomeTaxProvided) {
      checks.push({
        key: 'taxCap', label: '所得税の額による上限', status: 'pass',
        detail: 'その年分の所得税の額（' + formatYen(amounts.incomeTaxYen) + '）の範囲内に収まっています'
      });
    } else {
      checks.push({
        key: 'taxCap', label: '所得税の額による上限', status: 'info',
        detail: '所得税の額が未入力のため、上限を適用せずに計算しています'
      });
    }

    // 対象外サービスの利用料が入力されている場合の注意
    if (amounts.excludedHousekeepingYen > 0 && !services.housekeeping.eligible) {
      checks.push({
        key: 'excludedHousekeeping', label: '家事支援サービスの利用料', status: 'info',
        detail: '要件を満たしていないため、家事支援サービスの利用料 ' + formatYen(amounts.excludedHousekeepingYen) + ' は計算に含めていません'
      });
    }
    if (amounts.excludedSitterYen > 0 && !services.sitter.eligible) {
      checks.push({
        key: 'excludedSitter', label: 'ベビーシッターの利用料', status: 'info',
        detail: '要件を満たしていないため、ベビーシッターの利用料 ' + formatYen(amounts.excludedSitterYen) + ' は計算に含めていません'
      });
    }

    return checks;
  }

  /* ---------- まとめて評価 ---------- */

  function evaluate(input) {
    input = input || {};
    var eligibility = evaluateEligibility(input);
    var amounts = calcAmounts(input, eligibility.services);
    var fiveYear = calcFiveYear(amounts, eligibility.period);
    var checks = buildChecks(input, eligibility, amounts);

    return {
      period: eligibility.period,
      family: eligibility.family,
      provider: eligibility.provider,
      services: eligibility.services,
      overall: eligibility.overall,
      amounts: amounts,
      fiveYear: fiveYear,
      checks: checks
    };
  }

  /* ---------- 年収→所得税の額（簡易目安） ---------- */

  // 令和10年分（2028年）の給与所得控除（令和8年度税制改正後）。
  function salaryDeductionYen(incomeYen) {
    if (incomeYen <= 0) { return 0; }
    if (incomeYen <= 2200000) { return Math.max(Math.round(incomeYen * 0.3) + 80000, CONST.SALARY_DEDUCTION_MIN); }
    if (incomeYen <= 3600000) { return Math.round(incomeYen * 0.3) + 80000; }
    if (incomeYen <= 6600000) { return Math.round(incomeYen * 0.2) + 440000; }
    if (incomeYen <= 8500000) { return Math.round(incomeYen * 0.1) + 1100000; }
    return CONST.SALARY_DEDUCTION_MAX;
  }

  // 給与収入だけの単身世帯を想定した、所得税の額（税額控除前・復興特別所得税別）の簡易目安。
  // 社会保険料控除・扶養控除・配偶者控除などは一切考慮しないため、実際の所得税額より多めに出る。
  function estimateIncomeTax(annualIncomeMan) {
    var incomeYen = toYen(annualIncomeMan);
    var salaryDeduction = salaryDeductionYen(incomeYen);
    var salaryIncome = Math.max(0, incomeYen - salaryDeduction);

    var basicDeduction;
    if (salaryIncome <= CONST.BASIC_DEDUCTION_LOW_LIMIT) {
      basicDeduction = CONST.BASIC_DEDUCTION_LOW;      // 99万円（合計所得132万円以下・令和10年分以後）
    } else if (salaryIncome <= CONST.BASIC_DEDUCTION_LIMIT) {
      basicDeduction = CONST.BASIC_DEDUCTION_STD;      // 62万円
    } else {
      return {
        ok: false, reason: 'high_income',
        incomeYen: incomeYen, salaryDeductionYen: salaryDeduction, salaryIncomeYen: salaryIncome, taxYen: 0
      };
    }

    var taxable = Math.max(0, salaryIncome - basicDeduction);
    taxable = Math.floor(taxable / 1000) * 1000; // 課税所得は1,000円未満切捨て

    var bracket = INCOME_TAX_BRACKETS[INCOME_TAX_BRACKETS.length - 1];
    for (var i = 0; i < INCOME_TAX_BRACKETS.length; i++) {
      if (taxable <= INCOME_TAX_BRACKETS[i].upTo) { bracket = INCOME_TAX_BRACKETS[i]; break; }
    }

    var tax = taxable * bracket.rate - bracket.deduct;
    if (tax < 0) { tax = 0; }
    tax = Math.floor(tax / 100) * 100; // 概算（100円未満切捨て）

    return {
      ok: true,
      incomeYen: incomeYen,
      salaryDeductionYen: salaryDeduction,
      salaryIncomeYen: salaryIncome,
      basicDeductionYen: basicDeduction,
      taxableIncomeYen: taxable,
      rate: bracket.rate,
      deductionYen: bracket.deduct,
      taxYen: tax,
      taxMan: Math.round(tax) / 10000
    };
  }

  return {
    CONST: CONST,
    INCOME_TAX_BRACKETS: INCOME_TAX_BRACKETS,
    toYen: toYen,
    formatYen: formatYen,
    formatPercent: formatPercent,
    evalPeriod: evalPeriod,
    evalFamily: evalFamily,
    evaluateEligibility: evaluateEligibility,
    calcAmounts: calcAmounts,
    calcFiveYear: calcFiveYear,
    evaluate: evaluate,
    salaryDeductionYen: salaryDeductionYen,
    estimateIncomeTax: estimateIncomeTax
  };
});
