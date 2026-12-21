/*
 * 住宅取得等資金の贈与税 非課税シミュレーター — 計算ロジック
 *
 * 根拠:
 *  - 国税庁 タックスアンサー No.4508「直系尊属から住宅取得等資金の贈与を受けた場合の非課税」
 *    https://www.nta.go.jp/taxes/shiraberu/taxanswer/sozoku/4508.htm
 *  - 令和9年度税制改正大綱（自由民主党・日本維新の会 2026年12月18日）53〜56頁
 *    https://storage.jimin.jp/pdf/news/policy/214884_1.pdf
 *  - 国税庁 No.4408「贈与税の計算と税率（暦年課税）」
 *  - 国税庁 No.4103「相続時精算課税の選択」
 *  - 国税庁 No.4503「住宅取得等資金の贈与を受けた場合の相続時精算課税選択の特例」
 *
 * 単位: 金額はすべて「万円」。税率適用の課税価格も万円。
 * ES5 互換（Node なし環境のテスト用に js2py からも実行可能）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GiftTaxCalc = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CONST = {
    BASIC_DEDUCTION: 110,              // 暦年課税・相続時精算課税 共通の基礎控除（万円）
    SETTLEMENT_SPECIAL_DEDUCTION: 2500, // 相続時精算課税の特別控除（万円）
    SETTLEMENT_RATE: 0.20,              // 相続時精算課税の税率（一律20%）
    MIN_AGE: 18,                        // 受贈者の年齢要件（贈与年の1月1日時点）
    AREA_MIN: 40,                       // 床面積の下限（㎡）
    AREA_MAX: 240,                      // 床面積の上限（㎡）
    SMALL_AREA_MIN: 40,                 // 所得要件が1,000万円以下になる床面積の範囲（下限含む）
    SMALL_AREA_MAX: 50,                 // 同（上限含まず）
    EXPANDED_AREA_MIN: 50,              // 令和9年度大綱 特定受贈者の拡充枠の床面積要件（㎡）
    INCOME_LIMIT: 2000,                 // 合計所得金額の上限（万円）
    INCOME_LIMIT_SMALL: 1000,           // 床面積40㎡以上50㎡未満の合計所得金額の上限（万円）
    SPECIAL_RECIPIENT_AGE: 40,          // 「40歳未満」の境界
    CHILD_AGE: 18                       // 「18歳未満の同居する子」の境界
  };

  // 贈与税の速算表（万円）。課税価格（基礎控除後）×税率 − 控除額。
  var RATE_TABLES = {
    // 特例贈与財産用（受贈者が贈与年の1月1日で18歳以上、贈与者が直系尊属）
    special: [
      { upTo: 200, rate: 0.10, deduct: 0 },
      { upTo: 400, rate: 0.15, deduct: 10 },
      { upTo: 600, rate: 0.20, deduct: 30 },
      { upTo: 1000, rate: 0.30, deduct: 90 },
      { upTo: 1500, rate: 0.40, deduct: 190 },
      { upTo: 3000, rate: 0.45, deduct: 265 },
      { upTo: 4500, rate: 0.50, deduct: 415 },
      { upTo: Infinity, rate: 0.55, deduct: 640 }
    ],
    // 一般贈与財産用（上記以外）
    general: [
      { upTo: 200, rate: 0.10, deduct: 0 },
      { upTo: 300, rate: 0.15, deduct: 10 },
      { upTo: 400, rate: 0.20, deduct: 25 },
      { upTo: 600, rate: 0.30, deduct: 65 },
      { upTo: 1000, rate: 0.40, deduct: 125 },
      { upTo: 1500, rate: 0.45, deduct: 175 },
      { upTo: 3000, rate: 0.50, deduct: 250 },
      { upTo: Infinity, rate: 0.55, deduct: 400 }
    ]
  };

  // 非課税限度額（万円）。key は「取得区分:性能」
  //   取得区分 new = 新築・建築後使用されたことのない住宅の取得
  //            existing = 既存住宅の取得または増改築等
  //   性能     quality = 良質な住宅用家屋（現行法の「省エネ等住宅」）
  //            general = 一般の住宅用家屋（省エネ等住宅以外）
  var LIMITS = {
    // 現行法: 令和6年1月1日〜令和8年12月31日の贈与（国税庁 No.4508）
    '2026': {
      base: {
        'new:quality': 1000,
        'new:general': 500,
        'existing:quality': 1000,
        'existing:general': 500
      },
      special: null
    },
    // 令和9年度与党税制改正大綱（2027年1月1日以後の贈与に適用）
    //   特定受贈者（40歳未満で配偶者あり／40歳以上で40歳未満の配偶者あり／18歳未満の同居する子あり）
    //   かつ床面積50㎡以上の場合の限度額。
    //   特定受贈者に当たらない場合・床面積50㎡未満の場合は、大綱に引上げの記載がないため
    //   現行どおり（base）が続くものとして試算する（法案で要確認）。
    '2027': {
      base: {
        'new:quality': 1000,
        'new:general': 500,
        'existing:quality': 1000,
        'existing:general': 500
      },
      special: {
        'new:quality': 1500,
        'new:general': 700,
        'existing:quality': 1200,
        'existing:general': 700
      }
    }
  };

  var LABELS = {
    'new:quality': '新築・未使用の住宅 × 良質な住宅（省エネ等住宅）',
    'new:general': '新築・未使用の住宅 × 一般の住宅',
    'existing:quality': '既存住宅の取得・増改築等 × 良質な住宅（省エネ等住宅）',
    'existing:general': '既存住宅の取得・増改築等 × 一般の住宅'
  };

  function toNumber(value) {
    if (value === null || value === undefined || value === '') { return NaN; }
    var n = typeof value === 'number' ? value : Number(value);
    return isFinite(n) ? n : NaN;
  }

  function numOr(value, fallback) {
    var n = toNumber(value);
    return isNaN(n) ? fallback : n;
  }

  function normalizeYear(year) {
    return String(year) === '2026' ? '2026' : '2027';
  }

  function normalizePropertyType(propertyType) {
    return String(propertyType) === 'new' ? 'new' : 'existing';
  }

  function normalizeQuality(quality) {
    return String(quality) === 'general' ? 'general' : 'quality';
  }

  function limitKey(input) {
    return normalizePropertyType(input.propertyType) + ':' + normalizeQuality(input.quality);
  }

  // 令和9年度大綱の「特定受贈者」に該当するか
  function isSpecialRecipient(input) {
    var age = numOr(input.age, -1);
    var hasSpouse = !!input.hasSpouse;
    var spouseUnder40 = !!input.spouseUnder40;
    var childUnder18 = !!input.childUnder18Cohabiting;
    if (hasSpouse && age >= 0 && age < CONST.SPECIAL_RECIPIENT_AGE) { return true; }
    if (hasSpouse && age >= CONST.SPECIAL_RECIPIENT_AGE && spouseUnder40) { return true; }
    if (childUnder18) { return true; }
    return false;
  }

  // 特定受贈者の該当理由（該当しない場合は空配列）
  function specialRecipientReasons(input) {
    var reasons = [];
    var age = numOr(input.age, -1);
    var hasSpouse = !!input.hasSpouse;
    if (hasSpouse && age >= 0 && age < CONST.SPECIAL_RECIPIENT_AGE) {
      reasons.push('40歳未満で配偶者がいる');
    } else if (hasSpouse && age >= CONST.SPECIAL_RECIPIENT_AGE && input.spouseUnder40) {
      reasons.push('40歳以上で配偶者が40歳未満');
    }
    if (input.childUnder18Cohabiting) {
      reasons.push('18歳未満の同居する子がいる');
    }
    return reasons;
  }

  // 合計所得金額の上限（万円）。床面積40㎡以上50㎡未満なら1,000万円、それ以外は2,000万円。
  function incomeLimitForArea(area) {
    if (area >= CONST.SMALL_AREA_MIN && area < CONST.SMALL_AREA_MAX) {
      return CONST.INCOME_LIMIT_SMALL;
    }
    return CONST.INCOME_LIMIT;
  }

  function pickBracket(taxable, table) {
    for (var i = 0; i < table.length; i++) {
      if (taxable <= table[i].upTo) { return table[i]; }
    }
    return table[table.length - 1];
  }

  // 暦年課税: 贈与額 − 非課税限度額 → 基礎控除110万円 → 速算表
  function calcAnnual(giftAmount, limit, rateType) {
    var gift = Math.max(0, numOr(giftAmount, 0));
    var lim = Math.max(0, numOr(limit, 0));
    var table = RATE_TABLES[rateType === 'general' ? 'general' : 'special'];

    var nonTaxable = Math.min(gift, lim);
    var afterNonTaxable = Math.max(0, gift - lim);
    var basicDeduction = Math.min(CONST.BASIC_DEDUCTION, afterNonTaxable);
    var taxable = Math.max(0, afterNonTaxable - basicDeduction);

    var bracket = pickBracket(taxable, table);
    var tax = taxable > 0 ? Math.max(0, taxable * bracket.rate - bracket.deduct) : 0;

    return {
      method: 'annual',
      rateType: rateType === 'general' ? 'general' : 'special',
      giftAmount: gift,
      limit: lim,
      nonTaxable: nonTaxable,
      afterNonTaxable: afterNonTaxable,
      basicDeduction: basicDeduction,
      specialDeduction: 0,
      taxable: taxable,
      rate: taxable > 0 ? bracket.rate : 0,
      deduction: taxable > 0 ? bracket.deduct : 0,
      tax: tax
    };
  }

  // 相続時精算課税: 贈与額 − 非課税限度額 → 基礎控除110万円 → 特別控除2,500万円 → 一律20%
  function calcSettlement(giftAmount, limit) {
    var gift = Math.max(0, numOr(giftAmount, 0));
    var lim = Math.max(0, numOr(limit, 0));

    var nonTaxable = Math.min(gift, lim);
    var afterNonTaxable = Math.max(0, gift - lim);
    var basicDeduction = Math.min(CONST.BASIC_DEDUCTION, afterNonTaxable);
    var afterBasic = Math.max(0, afterNonTaxable - basicDeduction);
    var specialDeduction = Math.min(CONST.SETTLEMENT_SPECIAL_DEDUCTION, afterBasic);
    var taxable = Math.max(0, afterBasic - specialDeduction);
    var tax = taxable * CONST.SETTLEMENT_RATE;

    return {
      method: 'settlement',
      rateType: 'flat20',
      giftAmount: gift,
      limit: lim,
      nonTaxable: nonTaxable,
      afterNonTaxable: afterNonTaxable,
      basicDeduction: basicDeduction,
      specialDeduction: specialDeduction,
      taxable: taxable,
      rate: CONST.SETTLEMENT_RATE,
      deduction: 0,
      tax: tax
    };
  }

  function methodKeyFromInput(method) {
    if (method === 'settlement') { return 'settlement'; }
    if (method === 'annual_general') { return 'annualGeneral'; }
    return 'annualSpecial';
  }

  function taxForMethod(methodKey, gift, limit, age) {
    if (methodKey === 'settlement') {
      // 相続時精算課税は受贈者18歳以上が要件。18歳未満は暦年課税（一般税率）で計算。
      if (age >= CONST.MIN_AGE) { return calcSettlement(gift, limit); }
      return calcAnnual(gift, limit, 'general');
    }
    if (methodKey === 'annualGeneral') { return calcAnnual(gift, limit, 'general'); }
    // 特例税率は18歳以上の直系尊属からの贈与が要件。18歳未満なら一般税率にフォールバック。
    if (age >= CONST.MIN_AGE) { return calcAnnual(gift, limit, 'special'); }
    return calcAnnual(gift, limit, 'general');
  }

  // 1つの贈与年についての非課税限度額と要件評価
  function evaluateYear(input, year) {
    var y = normalizeYear(year);
    var key = limitKey(input);
    var gift = Math.max(0, numOr(input.giftAmount, 0));
    var age = numOr(input.age, NaN);
    var income = numOr(input.totalIncome, NaN);
    var area = numOr(input.floorArea, NaN);
    var used = Math.max(0, numOr(input.usedNonTaxable, 0));

    var ageOk = !isNaN(age) && age >= CONST.MIN_AGE;
    var areaOk = !isNaN(area) && area >= CONST.AREA_MIN && area <= CONST.AREA_MAX;
    var incomeLimit = incomeLimitForArea(isNaN(area) ? 0 : area);
    var incomeOk = !isNaN(income) && income <= incomeLimit;

    // その他の要件（画面のチェックボックス。未指定は満たすものとする）
    var linealOk = input.isLineal !== false;
    var japanOk = input.japanResidence !== false;
    var fundsOk = input.usesAllFunds !== false;
    var liveOk = input.livesInHouse !== false;
    var priorOk = input.noPriorUse !== false;
    var ownOk = input.ownsAndLives !== false;

    var eligible = ageOk && areaOk && incomeOk && linealOk && japanOk && fundsOk && liveOk && priorOk && ownOk;

    var isSpecial = isSpecialRecipient(input);
    var baseLimit = LIMITS[y].base[key];
    var specialLimit = LIMITS[y].special ? LIMITS[y].special[key] : baseLimit;
    var expandedApplied = eligible && y === '2027' && isSpecial && !isNaN(area) && area >= CONST.EXPANDED_AREA_MIN;
    var limitRaw = expandedApplied ? specialLimit : baseLimit;
    var limit = eligible ? Math.max(0, limitRaw - used) : 0;

    return {
      year: y,
      key: key,
      label: LABELS[key],
      giftAmount: gift,
      age: age,
      income: income,
      area: area,
      used: used,
      ageOk: ageOk,
      areaOk: areaOk,
      incomeOk: incomeOk,
      incomeLimit: incomeLimit,
      linealOk: linealOk,
      japanOk: japanOk,
      fundsOk: fundsOk,
      liveOk: liveOk,
      priorOk: priorOk,
      ownOk: ownOk,
      eligible: eligible,
      isSpecial: isSpecial,
      specialReasons: specialRecipientReasons(input),
      expandedApplied: expandedApplied,
      baseLimit: baseLimit,
      specialLimit: specialLimit,
      limitRaw: limitRaw,
      limit: limit
    };
  }

  function buildChecks(input, info) {
    var checks = [];
    var y = info.year;
    var age = info.age;
    var area = info.area;
    var income = info.income;

    checks.push({
      id: 'age',
      label: '受贈者の年齢（贈与を受けた年の1月1日時点で18歳以上）',
      status: info.ageOk ? 'pass' : 'fail',
      detail: isNaN(age) ? '年齢が入力されていません。' : (age + '歳' + (info.ageOk ? '（18歳以上）' : '（18歳未満は対象外）'))
    });

    checks.push({
      id: 'income',
      label: '受贈者の合計所得金額',
      status: info.incomeOk ? 'pass' : 'fail',
      detail: isNaN(income)
        ? '合計所得金額が入力されていません。'
        : ('合計所得金額 ' + formatNumber(income) + '万円 ／ 上限 ' + formatNumber(info.incomeLimit) + '万円' +
          (info.incomeLimit === CONST.INCOME_LIMIT_SMALL ? '（床面積40㎡以上50㎡未満のため1,000万円以下）' : '（2,000万円以下）'))
    });

    checks.push({
      id: 'area',
      label: '床面積（登記簿上の床面積・マンションは専有部分）',
      status: info.areaOk ? 'pass' : 'fail',
      detail: isNaN(area)
        ? '床面積が入力されていません。'
        : (formatNumber(area) + '㎡（40㎡以上240㎡以下）' + (info.areaOk ? '' : '（範囲外のため対象外）'))
    });

    checks.push({
      id: 'lineal',
      label: '贈与者は父母・祖父母などの直系尊属である',
      status: info.linealOk ? 'pass' : 'fail',
      detail: info.linealOk ? '直系尊属からの贈与' : '配偶者の父母などは、養子縁組をしていない限り直系尊属に該当しません。'
    });

    checks.push({
      id: 'japan',
      label: '受贈者は贈与を受けた時に日本国内に住所を有している',
      status: info.japanOk ? 'pass' : 'fail',
      detail: info.japanOk ? '国内住所あり' : '一定の例外を除き、国内に住所がないと適用できません。'
    });

    checks.push({
      id: 'funds',
      label: '贈与額の全額を、翌年3月15日までに住宅の新築・取得・増改築等の対価に充てる',
      status: info.fundsOk ? 'pass' : 'fail',
      detail: info.fundsOk ? '期限内に全額を充当' : '住宅ローン返済や不動産そのものの贈与には使えません。'
    });

    checks.push({
      id: 'live',
      label: '翌年3月15日までにその住宅に居住する（同日後遅滞なく居住することが確実に見込まれる場合を含む）',
      status: info.liveOk ? 'pass' : 'fail',
      detail: info.liveOk ? '居住要件を満たす' : '翌年12月31日までに居住しない場合は、原則として適用できません。'
    });

    checks.push({
      id: 'prior',
      label: '平成21年分〜令和5年分の贈与税の申告で、この特例の適用を受けたことがない',
      status: info.priorOk ? 'pass' : 'fail',
      detail: info.priorOk ? '過去の適用なし' : '過去に適用を受けている場合は、原則として再度適用できません。'
    });

    checks.push({
      id: 'own',
      label: '受贈者が住宅を所有（共有持分を含む）し、床面積の2分の1以上が自己の居住用である',
      status: info.ownOk ? 'pass' : 'fail',
      detail: info.ownOk ? '所有・居住要件を満たす' : '受贈者名義の住宅でない場合などは対象外です。'
    });

    if (y === '2027') {
      var reasons = info.specialReasons;
      checks.push({
        id: 'special',
        label: '特定受贈者（子育て世帯・若年夫婦）に該当する',
        status: info.isSpecial ? 'pass' : 'info',
        detail: info.isSpecial
          ? ('該当：' + reasons.join('／'))
          : '特定受贈者に該当しないため、拡充枠（最大1,500万円）は適用されず、現行相当の限度額で試算しています。'
      });
      var area50 = !isNaN(area) && area >= CONST.EXPANDED_AREA_MIN;
      checks.push({
        id: 'area50',
        label: '床面積50㎡以上（2027年拡充枠の要件）',
        status: !info.isSpecial ? 'info' : (area50 ? 'pass' : 'warn'),
        detail: !info.isSpecial
          ? '特定受贈者ではないため、50㎡以上要件は関係ありません。'
          : (area50
            ? (formatNumber(area) + '㎡（50㎡以上）')
            : (formatNumber(area) + '㎡（50㎡未満）のため、拡充枠は適用されず現行相当の限度額になります。'))
      });
    } else {
      checks.push({
        id: 'special',
        label: '特定受贈者（子育て世帯・若年夫婦）による限度額引上げ',
        status: 'info',
        detail: '2026年（現行法）は特定受贈者による区分はありません（省エネ等住宅1,000万円／その他500万円）。'
      });
    }

    if (info.used > 0) {
      checks.push({
        id: 'used',
        label: '既に非課税の適用を受けた金額の控除',
        status: 'info',
        detail: ('既存の非課税適用額 ' + formatNumber(info.used) + '万円を限度額から控除しています（控除後の限度額 ' + formatNumber(info.limit) + '万円）。')
      });
    }

    return checks;
  }

  function formatNumber(n) {
    if (!isFinite(n)) { return '—'; }
    var rounded = Math.round(n * 100) / 100;
    var parts = String(rounded).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  // 総合評価
  function evaluate(input) {
    input = input || {};
    var year = normalizeYear(input.year);
    var methodKey = methodKeyFromInput(input.method);

    var info = evaluateYear(input, year);
    var checks = buildChecks(input, info);

    var gift = info.giftAmount;
    var limit = info.limit;
    var age = info.age;

    var annualSpecial = calcAnnual(gift, limit, 'special');
    var annualGeneral = calcAnnual(gift, limit, 'general');
    var settlement = calcSettlement(gift, limit);

    var methods = {
      annualSpecial: annualSpecial,
      annualGeneral: annualGeneral,
      settlement: settlement
    };

    // 選択された課税方式
    var selected;
    var selectedKey = methodKey;
    var fallbackToGeneral = false;
    var fallbackReason = null;
    if (selectedKey === 'settlement') {
      if (age >= CONST.MIN_AGE) {
        selected = settlement;
      } else {
        // 相続時精算課税は受贈者18歳以上が要件。18歳未満は暦年課税（一般税率）で計算。
        selected = annualGeneral;
        fallbackToGeneral = true;
        fallbackReason = 'settlement_age';
      }
    } else if (selectedKey === 'annualGeneral') {
      selected = annualGeneral;
    } else if (!(age >= CONST.MIN_AGE)) {
      selected = annualGeneral;
      fallbackToGeneral = true;
      fallbackReason = 'special_age';
    } else {
      selected = annualSpecial;
    }

    // 2026年 vs 2027年 比較（同じ入力・同じ課税方式で計算）
    function yearSummary(y) {
      var inf = evaluateYear(input, y);
      var res = taxForMethod(methodKey, inf.giftAmount, inf.limit, inf.age);
      return {
        year: y,
        limit: inf.limit,
        limitRaw: inf.limitRaw,
        baseLimit: inf.baseLimit,
        specialLimit: inf.specialLimit,
        expandedApplied: inf.expandedApplied,
        eligible: inf.eligible,
        result: res
      };
    }
    var summary2026 = yearSummary('2026');
    var summary2027 = yearSummary('2027');

    var selectedYearSummary = year === '2026' ? summary2026 : summary2027;

    return {
      input: input,
      year: year,
      methodKey: methodKey,
      selectedKey: selectedKey,
      selected: selected,
      fallbackToGeneral: fallbackToGeneral,
      fallbackReason: fallbackReason,
      info: info,
      checks: checks,
      methods: methods,
      comparison: {
        y2026: summary2026,
        y2027: summary2027,
        savings: summary2026.result.tax - summary2027.result.tax
      },
      selectedYearSummary: selectedYearSummary,
      constants: CONST,
      rateTables: RATE_TABLES,
      limits: LIMITS
    };
  }

  return {
    CONST: CONST,
    RATE_TABLES: RATE_TABLES,
    LIMITS: LIMITS,
    LABELS: LABELS,
    evaluate: evaluate,
    evaluateYear: evaluateYear,
    calcAnnual: calcAnnual,
    calcSettlement: calcSettlement,
    isSpecialRecipient: isSpecialRecipient,
    specialRecipientReasons: specialRecipientReasons,
    incomeLimitForArea: incomeLimitForArea,
    formatNumber: formatNumber
  };
});
