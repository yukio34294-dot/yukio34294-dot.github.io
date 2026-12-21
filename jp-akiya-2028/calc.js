/*
 * 相続空き家 3,000万円特別控除（2028年改正対応）判定＆売却税シミュレーター — 計算ロジック
 *
 * 根拠:
 *  - 自由民主党・日本維新の会「令和9年度税制改正大綱」（2026年12月18日）33〜34頁（PDF 37〜38ページ）
 *    https://storage.jimin.jp/pdf/news/policy/214884_1.pdf
 *  - 国税庁 タックスアンサー No.3306「被相続人の居住用財産（空き家）を売ったときの特例」
 *    https://www.nta.go.jp/taxes/shiraberu/taxanswer/joto/3306.htm
 *  - 国税庁 タックスアンサー No.3208「長期譲渡所得の税額の計算」
 *    https://www.nta.go.jp/taxes/shiraberu/taxanswer/joto/3208.htm
 *  - 国土交通省「空き家の発生を抑制するための特例措置」
 *    https://www.mlit.go.jp/jutakukentiku/house/jutakukentiku_house_tk2_000030.html
 *
 * 単位: 金額はすべて「万円」。
 * ES5 互換（ブラウザ・Node・dukpy/duktape のいずれでも実行可能）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AkiyaCalc = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CONST = {
    // 長期譲渡所得（所有期間5年超）: 所得税15% + 復興特別所得税（所得税額×2.1%）+ 住民税5% = 20.315%
    INCOME_TAX_RATE: 0.15,
    RECONSTRUCTION_TAX_RATE: 0.021,
    RESIDENT_TAX_RATE: 0.05,
    LONG_TERM_RATE: 0.20315,
    SHORT_TERM_RATE: 0.3963,

    ESTIMATED_COST_RATE: 0.05,   // 概算取得費：譲渡価額の5%（国税庁 No.3208）
    SALE_PRICE_LIMIT: 10000,     // 売却代金1億円以下（万円）

    PROGRAM_START: '2016-04-01',    // 現行制度の対象期間の始まり（平成28年4月1日）
    CURRENT_EXPIRY: '2027-12-31',   // 現行法の適用期限（令和9年12月31日・国税庁 No.3306）
    REFORM_DATE: '2028-01-01',      // 大綱改正の適用開始（令和10年1月1日以後の譲渡）
    EXTENDED_EXPIRY: '2031-12-31',  // 4年延長後の適用期限（令和13年12月31日）

    OLD_BUILD_END: '1981-05-31',    // 現行の建築時期要件（昭和56年5月31日以前）
    NEW_BUILD_END: '2001-12-31',    // 大綱で拡大する建築時期の上限（平成13年12月31日以前）

    HEIRS3_CAP_FROM: '2024-01-01',  // 相続人3人以上の上限2,000万円は令和6年1月1日以後の譲渡から
    HEIRS3_CAP: 2000,

    DEDUCTION: {
      oldCurrent: 3000,       // 昭和56年5月31日以前・現行法（期限年も3,000万円）
      oldReform: 3000,        // 昭和56年5月31日以前・2028年以降（期限年の前）
      oldReformFinal: 2000,   // 昭和56年5月31日以前・2028年以降の期限年（大綱②：現行3,000万円→2,000万円）
      newReform: 2000,        // 昭和56年6月1日〜平成13年12月31日・2028年以降（大綱①）
      newReformFinal: 1500    // 同・期限年（大綱①）
    },

    BUILD_LABELS: {
      old: '昭和56年5月31日以前',
      new: '昭和56年6月1日〜平成13年12月31日',
      after2002: '平成14年1月1日以後'
    },

    // 早見表の行列（年は暦年ベース。1月1日相続の特例は別途注記）
    INHERIT_YEARS: [2024, 2025, 2026, 2027, 2028, 2029],
    SALE_YEARS: [2027, 2028, 2029, 2030, 2031]
  };

  /* ---------- 日付ユーティリティ ---------- */

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function isDateStr(s) {
    return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  }

  function daysInMonth(y, m) {
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }

  function parseDate(s) {
    if (!isDateStr(s)) { return null; }
    var y = parseInt(s.slice(0, 4), 10);
    var m = parseInt(s.slice(5, 7), 10);
    var d = parseInt(s.slice(8, 10), 10);
    if (m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) { return null; }
    return { y: y, m: m, d: d };
  }

  function toStr(y, m, d) { return y + '-' + pad2(m) + '-' + pad2(d); }

  function addDaysStr(s, n) {
    var p = parseDate(s);
    if (!p) { return null; }
    var dt = new Date(Date.UTC(p.y, p.m - 1, p.d + n));
    return toStr(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }

  function addYearsClampedStr(s, n) {
    var p = parseDate(s);
    if (!p) { return null; }
    var y = p.y + n;
    var d = Math.min(p.d, daysInMonth(y, p.m));
    return toStr(y, p.m, d);
  }

  /*
   * 「相続の開始があった日から3年を経過する日」（租税特別措置法35条3項）.
   * 相続開始日を起算日に含めるため、3年後の応当日の前日が「3年を経過する日」になる
   * （国税庁の取扱い・税理士実務）。
   *   例: 2023-05-01 → 2026-04-30（期限は2026-12-31）
   *       2023-01-01 → 2025-12-31（期限は2025-12-31＝1年前倒し）
   *       2022-12-31 → 2025-12-30（期限は2025-12-31）
   *       2024-02-29 → 2027-02-27（期限は2027-12-31）
   */
  function threeYearDay(deathStr) {
    if (!parseDate(deathStr)) { return null; }
    var anniversary = addYearsClampedStr(deathStr, 3);
    return addDaysStr(anniversary, -1);
  }

  function deadlineYearOf(deathStr) {
    var d = threeYearDay(deathStr);
    return d ? parseInt(d.slice(0, 4), 10) : null;
  }

  function isJan1(deathStr) {
    var p = parseDate(deathStr);
    return !!p && p.m === 1 && p.d === 1;
  }

  function yearOf(dateStr) {
    return isDateStr(dateStr) ? parseInt(dateStr.slice(0, 4), 10) : null;
  }

  /* ---------- 数値ユーティリティ ---------- */

  function num(v) {
    var n = typeof v === 'number' ? v : parseFloat(v);
    return isFinite(n) ? n : 0;
  }

  function roundTo(v, digits) {
    var f = Math.pow(10, digits || 0);
    return Math.round(v * f) / f;
  }

  function comma(n) {
    var s = String(Math.round(n));
    var neg = s.charAt(0) === '-';
    if (neg) { s = s.slice(1); }
    var out = '';
    for (var i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 === 0) { out += ','; }
      out += s.charAt(i);
    }
    return (neg ? '-' : '') + out;
  }

  /* ---------- 控除額の判定 ---------- */

  /*
   * 特別控除額を判定する（建築時期・相続開始日・譲渡日・相続人の数のみを見る）。
   * 居住状況・相続後の利用・区分所有・1億円以下・売却相手などは evaluate() の要件チェック側で扱う。
   *
   * 返却値 status:
   *   eligible           … 控除の対象（amount 万円）
   *   invalid            … 日付・区分の入力不備
   *   before_death       … 譲渡日が相続開始日以前
   *   before_program     … 2016-04-01 より前の譲渡
   *   after_program      … 2031-12-31 より後の譲渡（延長後の適用期限切れ）
   *   after_deadline     … 相続開始日から3年を経過する日の属する年の12月31日を過ぎている
   *   build_out_of_scope … 平成14年1月1日以後の建築（大綱でも対象外）
   *   new_before_reform  … 昭和56年6月1日〜平成13年12月31日の建築だが、2027年中の譲渡（大綱の拡大前）
   */
  function deductionDetail(input) {
    var out = {
      status: 'invalid', amount: 0, base: 0,
      deadlineYear: null, deadline: null, threeYearDay: null,
      isFinalYear: false, isReform: false,
      cappedByHeirs: false, heirs3Unknown: false
    };
    input = input || {};
    var death = input.deathDate;
    var sale = input.saleDate;
    var bp = input.buildPeriod;
    var heirs3 = input.heirs === '3plus' || input.heirs === true;

    if (!parseDate(death) || !parseDate(sale)) { return out; }
    if (bp !== 'old' && bp !== 'new' && bp !== 'after2002') { return out; }

    var dY = deadlineYearOf(death);
    out.deadlineYear = dY;
    out.deadline = dY + '-12-31';
    out.threeYearDay = threeYearDay(death);

    if (sale <= death) { out.status = 'before_death'; return out; }
    if (sale < CONST.PROGRAM_START) { out.status = 'before_program'; return out; }
    if (sale > CONST.EXTENDED_EXPIRY) { out.status = 'after_program'; return out; }
    if (sale > out.deadline) { out.status = 'after_deadline'; return out; }

    out.isFinalYear = (sale >= (dY + '-01-01') && sale <= (dY + '-12-31'));
    out.isReform = (sale >= CONST.REFORM_DATE);

    if (bp === 'after2002') { out.status = 'build_out_of_scope'; return out; }
    if (bp === 'new' && !out.isReform) { out.status = 'new_before_reform'; return out; }

    var base;
    if (bp === 'old') {
      base = !out.isReform
        ? CONST.DEDUCTION.oldCurrent
        : (out.isFinalYear ? CONST.DEDUCTION.oldReformFinal : CONST.DEDUCTION.oldReform);
    } else {
      base = out.isFinalYear ? CONST.DEDUCTION.newReformFinal : CONST.DEDUCTION.newReform;
    }
    out.base = base;
    var amount = base;

    if (heirs3 && sale >= CONST.HEIRS3_CAP_FROM) {
      if (bp === 'old') {
        if (amount > CONST.HEIRS3_CAP) {
          amount = CONST.HEIRS3_CAP;
          out.cappedByHeirs = true;
        }
      } else {
        // 新たに対象となる家屋の「相続人3人以上」の控除額は大綱に記載がない。
        // 数値は大綱に書かれた2,000万円／1,500万円のまま試算し、画面で未確定と明示する。
        out.heirs3Unknown = true;
      }
    }

    out.amount = amount;
    out.status = 'eligible';
    return out;
  }

  /* ---------- 税額計算（長期譲渡所得） ---------- */

  function computeTax(price, acqCost, transferCost, deduction) {
    var p = Math.max(0, num(price));
    var a = Math.max(0, num(acqCost));
    var c = Math.max(0, num(transferCost));
    var d = Math.max(0, num(deduction));
    var gain = p - a - c;
    var positiveGain = Math.max(0, gain);
    var deductionApplied = Math.min(d, positiveGain);  // 特別控除は譲渡所得の金額が上限
    var taxable = Math.max(0, gain - d);
    var incomeTax = taxable * CONST.INCOME_TAX_RATE;
    var reconstructionTax = incomeTax * CONST.RECONSTRUCTION_TAX_RATE;
    var residentTax = taxable * CONST.RESIDENT_TAX_RATE;
    var totalTax = incomeTax + reconstructionTax + residentTax;
    var net = p - c - totalTax;  // 実手取り目安（売却代金 − 譲渡費用 − 税額）

    return {
      price: p, acqCost: a, transferCost: c,
      gain: gain, positiveGain: positiveGain,
      deduction: d, deductionApplied: deductionApplied,
      taxable: taxable,
      incomeTax: incomeTax, reconstructionTax: reconstructionTax, residentTax: residentTax,
      totalTax: totalTax, effectiveRate: CONST.LONG_TERM_RATE,
      net: net
    };
  }

  /* ---------- 入力の正規化 ---------- */

  function normalizeInput(input) {
    input = input || {};
    var bp = input.buildPeriod;
    if (bp !== 'old' && bp !== 'new' && bp !== 'after2002') { bp = 'new'; }
    var heirs = input.heirs === '3plus' ? '3plus' : '1_2';
    var deceasedUse = 'alone';
    if (input.deceasedUse === 'facility') { deceasedUse = 'facility'; }
    else if (input.deceasedUse === 'other') { deceasedUse = 'other'; }

    return {
      buildPeriod: bp,
      deathDate: typeof input.deathDate === 'string' ? input.deathDate : '',
      saleDate: typeof input.saleDate === 'string' ? input.saleDate : '',
      heirs: heirs,
      deceasedUse: deceasedUse,
      afterUse: input.afterUse === 'used' ? 'used' : 'vacant',
      ownership: input.ownership === 'condo' ? 'condo' : 'single',
      salePrice: Math.max(0, num(input.salePrice)),
      acquisitionCost: Math.max(0, num(input.acquisitionCost)),
      useEstimatedCost: !!input.useEstimatedCost,
      transferCost: Math.max(0, num(input.transferCost)),
      holdingCost: Math.max(0, num(input.holdingCost)),
      seismicOk: input.seismicOk !== false && input.seismicOk !== 'false',
      unrelatedBuyer: input.unrelatedBuyer !== false && input.unrelatedBuyer !== 'false',
      noOtherSpecial: input.noOtherSpecial !== false && input.noOtherSpecial !== 'false',
      noPriorUse: input.noPriorUse !== false && input.noPriorUse !== 'false'
    };
  }

  /* ---------- 要件チェック ---------- */

  function buildChecks(inp, dd, acq) {
    var checks = [];
    var sale = inp.saleDate;
    var death = inp.deathDate;
    var saleOk = !!parseDate(sale);
    var deathOk = !!parseDate(death);

    if (!deathOk || !saleOk) {
      checks.push({
        key: 'date', label: '日付の入力', status: 'fail',
        detail: '相続開始日と譲渡（引渡し）予定日を正しく入力してください。'
      });
      return checks;
    }

    var saleYear = yearOf(sale);
    var isReform = sale >= CONST.REFORM_DATE;
    var dY = dd.deadlineYear;

    if (sale <= death) {
      checks.push({
        key: 'date', label: '譲渡予定日', status: 'fail',
        detail: '譲渡（引渡し）予定日が相続開始日より前になっています。日付を確認してください。'
      });
    }

    /* 1. 建築時期 */
    if (inp.buildPeriod === 'old') {
      checks.push({
        key: 'build', label: '建築時期', status: 'pass',
        detail: '昭和56年5月31日以前の家屋 → 現行制度の対象（令和10年1月1日以後の譲渡は、期限年の控除額が2,000万円に変わります＝大綱②）'
      });
    } else if (inp.buildPeriod === 'new') {
      if (isReform) {
        checks.push({
          key: 'build', label: '建築時期', status: 'pass',
          detail: '昭和56年6月1日〜平成13年12月31日の家屋 → 令和10年1月1日以後の譲渡から対象（大綱①の拡大）'
        });
      } else {
        checks.push({
          key: 'build', label: '建築時期', status: 'fail',
          detail: '昭和56年6月1日〜平成13年12月31日の家屋が対象になるのは令和10年1月1日以後の譲渡からです（2027年中の譲渡は現行法では対象外）'
        });
      }
    } else {
      checks.push({
        key: 'build', label: '建築時期', status: 'fail',
        detail: '平成14年1月1日以後の建築 → 大綱でも対象外（平成13年12月31日以前の建築が要件）'
      });
    }

    /* 2. 相続開始日からの期限（3年を経過する日の属する年の12月31日） */
    var deadlineOk = sale <= dd.deadline;
    checks.push({
      key: 'deadline', label: '相続開始日からの期限（3年を経過する日の属する年の12月31日）',
      status: deadlineOk ? 'pass' : 'fail',
      detail: '相続開始日 ' + death.replace(/-/g, '/') + ' → 3年を経過する日 ' + dd.threeYearDay.replace(/-/g, '/') +
        ' → 期限 ' + dY + '年12月31日。' + (deadlineOk
          ? '譲渡予定日（' + sale.replace(/-/g, '/') + '）は期限内です。'
          : '譲渡予定日（' + sale.replace(/-/g, '/') + '）は期限を過ぎています。')
    });

    /* 3. 制度の適用期限 */
    if (sale < CONST.PROGRAM_START) {
      checks.push({
        key: 'program', label: '制度の適用期限', status: 'fail',
        detail: 'この特例の対象は平成28年4月1日以後の譲渡です。'
      });
    } else if (sale <= CONST.CURRENT_EXPIRY) {
      checks.push({
        key: 'program', label: '制度の適用期限', status: 'pass',
        detail: '現行法の適用期限内（令和9年12月31日までの譲渡）です。'
      });
    } else if (sale <= CONST.EXTENDED_EXPIRY) {
      checks.push({
        key: 'program', label: '制度の適用期限', status: 'pass',
        detail: '大綱による4年延長後の適用期限内（令和13年12月31日までの譲渡）です。'
      });
    } else {
      checks.push({
        key: 'program', label: '制度の適用期限', status: 'fail',
        detail: '大綱で4年延長された適用期限（令和13年12月31日）を過ぎています。'
      });
    }

    /* 4. 期限年（控除額が下がる年）の譲渡かどうか */
    if (dd.status === 'eligible') {
      if (dd.isFinalYear && dd.isReform) {
        var normal = inp.buildPeriod === 'old' ? CONST.DEDUCTION.oldReform : CONST.DEDUCTION.newReform;
        checks.push({
          key: 'finalYear', label: '期限年（控除額が下がる年）の譲渡か',
          status: 'warn',
          detail: dY + '年は相続開始日から3年を経過する日の属する年（期限年）です。控除額は' + comma(dd.amount) +
            '万円（期限年の前は' + comma(normal) + '万円）に下がります。'
        });
      } else if (dd.isFinalYear && !dd.isReform) {
        checks.push({
          key: 'finalYear', label: '期限年（控除額が下がる年）の譲渡か',
          status: 'pass',
          detail: dY + '年は期限年ですが、令和9年12月31日までの現行法では控除額は減額されません（' + comma(dd.amount) + '万円）。'
        });
      } else {
        checks.push({
          key: 'finalYear', label: '期限年（控除額が下がる年）の譲渡か',
          status: 'pass',
          detail: dY + '年（期限年）より前の譲渡のため、' + (dd.isReform ? '控除額は減額されません（' : '現行法の控除額（') + comma(dd.amount) + '万円）。'
        });
      }
    } else if (dd.status === 'new_before_reform') {
      checks.push({
        key: 'finalYear', label: '期限年（控除額が下がる年）の譲渡か',
        status: 'info',
        detail: '令和10年1月1日以後の譲渡から判定されます（期限年は' + dY + '年）。'
      });
    }

    /* 5. 相続人の数 */
    if (inp.heirs === '3plus') {
      if (inp.buildPeriod === 'old') {
        checks.push({
          key: 'heirs', label: '相続人の数', status: 'warn',
          detail: '家屋・敷地を相続した相続人が3人以上のため、控除額の上限は2,000万円です（令和6年1月1日以後の譲渡・国税庁 No.3306）。'
        });
      } else if (inp.buildPeriod === 'new') {
        checks.push({
          key: 'heirs', label: '相続人の数', status: 'warn',
          detail: '相続人が3人以上の場合の控除額の取扱いは、大綱に記載がありません（現行の3人以上2,000万円上限との関係は不明）。本試算は大綱に記載された' +
            comma(CONST.DEDUCTION.newReform) + '万円／期限年' + comma(CONST.DEDUCTION.newReformFinal) + '万円で計算しています。'
        });
      } else {
        checks.push({
          key: 'heirs', label: '相続人の数', status: 'info',
          detail: '相続人が3人以上の場合は現行の上限2,000万円があります（家屋自体が対象外のため、この入力では判定されません）。'
        });
      }
    } else {
      checks.push({
        key: 'heirs', label: '相続人の数', status: 'pass',
        detail: '1〜2人 → 相続人の数による上限の制限はありません。'
      });
    }

    /* 6. 被相続人の居住状況 */
    if (inp.deceasedUse === 'alone') {
      checks.push({
        key: 'deceasedUse', label: '被相続人の居住状況', status: 'pass',
        detail: '相続の開始の直前まで、被相続人がその家に一人で住んでいた（被相続人以外の居住者なし）。'
      });
    } else if (inp.deceasedUse === 'facility') {
      checks.push({
        key: 'deceasedUse', label: '被相続人の居住状況', status: 'warn',
        detail: '老人ホーム等に入所していた場合（従前居住用家屋）は、一定要件を満たせば対象となり得ます（国税庁 No.3307）。入所の事情・家財の保管状況などをご確認ください。'
      });
    } else {
      checks.push({
        key: 'deceasedUse', label: '被相続人の居住状況', status: 'fail',
        detail: '相続の開始の直前に被相続人が居住しておらず、他の人が住んでいた場合は対象外です。'
      });
    }

    /* 7. 相続後の利用 */
    if (inp.afterUse === 'vacant') {
      checks.push({
        key: 'afterUse', label: '相続後の利用', status: 'pass',
        detail: '相続の時から譲渡の時まで、事業の用・貸付けの用・居住の用に供していない（空き家のまま）。'
      });
    } else {
      checks.push({
        key: 'afterUse', label: '相続後の利用', status: 'fail',
        detail: '相続後に貸したり住んだり事業に使ったりすると対象外です。2028年まで待つ間に人に貸すと、この特例は使えなくなります。'
      });
    }

    /* 8. 区分所有 */
    if (inp.ownership === 'single') {
      checks.push({
        key: 'ownership', label: '建物の区分所有', status: 'pass',
        detail: '区分所有建物登記がされていない建物（一戸建て等）。'
      });
    } else {
      checks.push({
        key: 'ownership', label: '建物の区分所有', status: 'fail',
        detail: '区分所有建物登記がされている建物（分譲マンション等）は対象外です（大綱でも変更なし）。'
      });
    }

    /* 9. 売却代金1億円以下 */
    if (inp.salePrice <= CONST.SALE_PRICE_LIMIT) {
      checks.push({
        key: 'price', label: '売却代金1億円以下', status: 'pass',
        detail: '譲渡価額 ' + comma(inp.salePrice) + '万円 → 1億円（10,000万円）以下です。'
      });
    } else {
      checks.push({
        key: 'price', label: '売却代金1億円以下', status: 'fail',
        detail: '譲渡価額が1億円を超えています。他の相続人との分割売却分も含めた合計で判定します（国税庁 No.3306）。'
      });
    }

    /* 10. 売却相手 */
    if (inp.unrelatedBuyer) {
      checks.push({
        key: 'buyer', label: '売却相手', status: 'pass',
        detail: '親子・夫婦・生計を一にする親族など「特別の関係がある人」への売却ではない。'
      });
    } else {
      checks.push({
        key: 'buyer', label: '売却相手', status: 'fail',
        detail: '親子・夫婦・内縁関係・生計を一にする親族など「特別の関係がある人」への売却は対象外です。'
      });
    }

    /* 11. 他の特例との関係 */
    if (inp.noOtherSpecial) {
      checks.push({
        key: 'otherSpecial', label: '他の特例の適用', status: 'pass',
        detail: '相続財産を譲渡した場合の取得費の特例（取得費加算）など、他の特例を適用していない。'
      });
    } else {
      checks.push({
        key: 'otherSpecial', label: '他の特例の適用', status: 'fail',
        detail: '取得費加算の特例など他の特例を適用している場合は、この特例と重ねて使えません（いずれかを選択）。'
      });
    }

    /* 12. 同一被相続人での未適用 */
    if (inp.noPriorUse) {
      checks.push({
        key: 'priorUse', label: '同一被相続人での未適用', status: 'pass',
        detail: '同一の被相続人から相続した家屋・敷地について、この特例をまだ適用していない。'
      });
    } else {
      checks.push({
        key: 'priorUse', label: '同一被相続人での未適用', status: 'fail',
        detail: '同一の被相続人から相続または遺贈により取得した家屋・敷地について、この特例を適用済みの場合は使えません。'
      });
    }

    /* 13. 耐震基準 */
    if (inp.buildPeriod === 'old') {
      if (inp.seismicOk) {
        checks.push({
          key: 'seismic', label: '耐震基準', status: 'pass',
          detail: '昭和56年5月31日以前の家屋 → 譲渡の時に一定の耐震基準を満たす（または譲渡日の属する年の翌年2月15日までに耐震改修・取壊しを行う）。'
        });
      } else {
        checks.push({
          key: 'seismic', label: '耐震基準', status: 'fail',
          detail: '耐震基準を満たさない場合は対象外です（譲渡日の属する年の翌年2月15日までに耐震改修・取壊しを行う場合は対象）。'
        });
      }
    } else if (inp.buildPeriod === 'new') {
      if (isReform) {
        checks.push({
          key: 'seismic', label: '耐震基準', status: 'pass',
          detail: '昭和56年6月1日〜平成13年12月31日の家屋 → 譲渡の時点で耐震基準に適合することの要件の判定は不要です（大綱①）。'
        });
      } else {
        checks.push({
          key: 'seismic', label: '耐震基準', status: 'info',
          detail: '令和10年1月1日以後の譲渡では、耐震基準適合の判定が不要になります（大綱①）。'
        });
      }
    } else {
      checks.push({
        key: 'seismic', label: '耐震基準', status: 'info',
        detail: '家屋自体が対象外のため、耐震基準の判定はありません。'
      });
    }

    /* 14. 1月1日に相続が開始された場合 */
    if (isJan1(death)) {
      checks.push({
        key: 'jan1', label: '1月1日に相続が開始された場合', status: 'info',
        detail: '相続開始日を起算日に含めるため、3年を経過する日は前年の12月31日になります。期限年は' + dY + '年（期限は' + dY + '年12月31日）です。'
      });
    }

    /* 15. 申告・書類 */
    checks.push({
      key: 'filing', label: '申告・必要書類', status: 'info',
      detail: '市区町村長の「被相続人居住用家屋等確認書」、登記事項証明書、耐震基準適合証明書（昭和56年5月31日以前の家屋）、売買契約書の写しなどを添えて、譲渡の年の翌年2月1日〜3月15日に確定申告が必要です。'
    });

    /* 16. 取得費の選択 */
    if (inp.useEstimatedCost) {
      checks.push({
        key: 'acquisition', label: '取得費', status: 'info',
        detail: '取得費が不明のため、譲渡価額の5％（概算取得費）' + comma(roundTo(acq, 1)) + '万円で計算しています（国税庁 No.3208）。'
      });
    }

    return checks;
  }

  /* ---------- 控除額の理由・おすすめの言い回し ---------- */

  function deductionReasonText(inp, dd, eligible, failedChecks) {
    if (dd.status === 'invalid') { return '日付の入力が正しくありません。'; }
    if (dd.status === 'before_death') { return '譲渡予定日が相続開始日より前のため、判定できません。'; }

    if (dd.status === 'eligible' && eligible) {
      var s;
      var capNote = dd.cappedByHeirs ? '（相続人3人以上のため上限2,000万円）' : '';
      if (inp.buildPeriod === 'old') {
        if (!dd.isReform) {
          s = '昭和56年5月31日以前の家屋 × 現行法（令和9年12月31日までの譲渡） → ' + comma(dd.amount) + '万円' + capNote;
        } else if (dd.isFinalYear) {
          s = '昭和56年5月31日以前の家屋 × 期限年（' + dd.deadlineYear + '年）の譲渡 → ' + comma(dd.amount) + '万円（大綱②：現行3,000万円から減額）';
        } else {
          s = '昭和56年5月31日以前の家屋 × 令和10年1月1日以後の譲渡（期限年の前） → ' + comma(dd.amount) + '万円' + capNote;
        }
      } else if (inp.buildPeriod === 'new') {
        if (dd.isFinalYear) {
          s = '昭和56年6月1日〜平成13年12月31日の家屋 × 期限年（' + dd.deadlineYear + '年）の譲渡 → ' + comma(dd.amount) + '万円（大綱①：耐震判定不要）';
        } else {
          s = '昭和56年6月1日〜平成13年12月31日の家屋 × 令和10年1月1日以後の譲渡 → ' + comma(dd.amount) + '万円（大綱①：耐震判定不要）';
        }
      } else {
        s = '平成14年1月1日以後の家屋 → 対象外';
      }
      if (dd.heirs3Unknown) {
        s += ' ／ 相続人3人以上の控除額は大綱に記載なし（2,000万円・1,500万円のまま試算）';
      }
      return s;
    }

    switch (dd.status) {
      case 'after_deadline':
        return '相続開始日から3年を経過する日の属する年の12月31日（' + dd.deadlineYear + '年12月31日）を過ぎているため対象外です。';
      case 'after_program':
        return '制度の適用期限（' + CONST.EXTENDED_EXPIRY.replace(/-/g, '/') + '・大綱で4年延長後）を過ぎているため対象外です。';
      case 'before_program':
        return '制度の対象期間（2016年4月1日以後の譲渡）より前のため対象外です。';
      case 'new_before_reform':
        return '昭和56年6月1日〜平成13年12月31日の家屋は、令和10年1月1日以後の譲渡から対象です（2027年中は現行法では対象外）。';
      case 'build_out_of_scope':
        return '平成14年1月1日以後の建築のため対象外です（大綱でも平成13年12月31日以前が要件）。';
      default:
        break;
    }
    if (failedChecks && failedChecks.length) {
      return '要件を満たしていないため対象外です（' + failedChecks[0].label + '）。';
    }
    return '特別控除は適用されません。';
  }

  /* ---------- シナリオ（2027年に売る／2028年に売る／期限年に売る） ---------- */

  function makeScenario(key, year, inp, acq, title, subtitle) {
    var death = inp.deathDate;
    var saleDate = year + '-06-15';
    var exists = true;
    var existsReason = '';

    if (!parseDate(death)) {
      exists = false;
      existsReason = 'invalid';
    } else if (death >= (year + '-12-31')) {
      exists = false;
      existsReason = 'before_inheritance';
    } else if (saleDate <= death) {
      saleDate = addDaysStr(death, 1);
    }

    var dd = deductionDetail({ buildPeriod: inp.buildPeriod, deathDate: death, saleDate: saleDate, heirs: inp.heirs });
    var holding = (key === 'y2027') ? 0 : Math.max(0, inp.holdingCost) * Math.max(0, year - 2027);
    var amount = (dd.status === 'eligible') ? dd.amount : 0;
    var tax = computeTax(inp.salePrice, acq, inp.transferCost, amount);

    return {
      key: key, year: year, title: title, subtitle: subtitle,
      exists: exists, existsReason: existsReason,
      saleDate: exists ? saleDate : null,
      existsForDeduction: exists && dd.status === 'eligible',
      deductionStatus: dd.status,
      deduction: amount,
      deductionBase: dd.base,
      isFinalYear: dd.isFinalYear,
      isReform: dd.isReform,
      cappedByHeirs: dd.cappedByHeirs,
      heirs3Unknown: dd.heirs3Unknown,
      tax: tax,
      holdingCost: holding,
      yearsWaited: Math.max(0, year - 2027),
      net: tax.net - holding
    };
  }

  /* ---------- 損益分岐（待って得になる値下がり率） ---------- */

  /*
   * 2027年に売る場合の手取り netA と、2028年以降の最有利シナリオの手取り
   *   net1(P) = P − 譲渡費用 − 税(P, 控除D1) − 待機中の維持費H1
   * が等しくなる売却価格 P* を求める。税は max(0, P − 取得費 − 譲渡費用 − D1) に比例する区分線形。
   * 概算取得費（5%）を使う場合は取得費も P に比例する。
   */
  function breakEvenCore(inp, acq, scenarioA, best2028) {
    if (!scenarioA || !scenarioA.exists) { return { available: false, reason: 'no2027' }; }
    if (!best2028 || !best2028.exists) { return { available: false, reason: 'no2028' }; }
    var P0 = inp.salePrice;
    if (!(P0 > 0)) { return { available: false, reason: 'no_price' }; }

    var r = CONST.LONG_TERM_RATE;
    var rate = inp.useEstimatedCost ? CONST.ESTIMATED_COST_RATE : 0;
    var acqFixed = inp.useEstimatedCost ? 0 : acq;
    var C = inp.transferCost;
    var D1 = best2028.deduction;
    var H1 = best2028.holdingCost;
    var netA = scenarioA.tax.net;

    var boundary = (acqFixed + C + D1) / (1 - rate);  // 課税所得が0になる売却価格
    var pHat;
    if (netA + C + H1 <= boundary) {
      pHat = netA + C + H1;
    } else {
      pHat = (netA + C + H1 - r * (acqFixed + C + D1)) / (1 - r * (1 - rate));
    }
    if (pHat < 0) { pHat = 0; }

    var drop = P0 - pHat;
    var dropRate = drop / P0 * 100;
    var direction = 'even';
    if (Math.abs(drop) >= 0.05) { direction = drop > 0 ? 'drop' : 'rise'; }

    return {
      available: true,
      scenarioKey: best2028.key,
      scenarioYear: best2028.year,
      deduction: D1,
      holdingCost: H1,
      yearsWaited: best2028.yearsWaited,
      price: pHat,
      drop: drop,
      dropRate: dropRate,
      direction: direction,
      zeroTaxBoundary: boundary
    };
  }

  /* ---------- メイン評価 ---------- */

  function evaluate(input) {
    var inp = normalizeInput(input);
    var dd = deductionDetail(inp);
    var acq = inp.useEstimatedCost
      ? roundTo(inp.salePrice * CONST.ESTIMATED_COST_RATE, 4)
      : inp.acquisitionCost;

    var checks = buildChecks(inp, dd, acq);
    var failedChecks = [];
    var i;
    for (i = 0; i < checks.length; i++) {
      if (checks[i].status === 'fail') { failedChecks.push(checks[i]); }
    }
    var eligible = (dd.status === 'eligible') && failedChecks.length === 0;
    var deduction = eligible ? dd.amount : 0;
    var tax = computeTax(inp.salePrice, acq, inp.transferCost, deduction);

    // シナリオ
    var dY = dd.deadlineYear;
    var sc2027 = makeScenario('y2027', 2027, inp, acq, '2027年に売る', '現行法（令和9年12月31日まで）');

    var sc2028 = null;
    if (dY !== null && dY >= 2029) {
      sc2028 = makeScenario('y2028', 2028, inp, acq, '2028年に売る', '大綱改正後・控除が減る前');
    }

    var scFinal = null;
    if (dY !== null && dY >= 2028) {
      scFinal = makeScenario('final', dY, inp, acq, '期限年に売る（' + dY + '年）', '控除額が下がる年');
    }

    var candidates2028 = [];
    if (sc2028 && sc2028.exists) { candidates2028.push(sc2028); }
    if (scFinal && scFinal.exists) { candidates2028.push(scFinal); }
    var best2028 = null;
    for (i = 0; i < candidates2028.length; i++) {
      if (!best2028 || candidates2028[i].net > best2028.net + 0.0001) {
        best2028 = candidates2028[i];
      }
    }

    var breakEven = breakEvenCore(inp, acq, sc2027, best2028);

    // 未確定・注意事項
    var unknowns = [];
    var warnings = [];
    if (dd.heirs3Unknown && dd.status === 'eligible') {
      unknowns.push({
        key: 'heirs3',
        text: '相続人が3人以上の場合の控除額の取扱いは、令和9年度大綱に記載がありません（現行の3人以上2,000万円上限との関係は不明）。本試算は大綱に記載された2,000万円／期限年1,500万円で計算しています。'
      });
    }
    if (inp.buildPeriod === 'new' && inp.heirs === '3plus') {
      // 対象外の年でも未確定事項として伝える
      var already = false;
      for (i = 0; i < unknowns.length; i++) { if (unknowns[i].key === 'heirs3') { already = true; } }
      if (!already) {
        unknowns.push({
          key: 'heirs3',
          text: '相続人が3人以上の場合の控除額の取扱いは、令和9年度大綱に記載がありません（現行の3人以上2,000万円上限との関係は不明）。'
        });
      }
    }
    if (inp.deceasedUse === 'facility') {
      warnings.push('老人ホーム等に入所していた場合は「従前居住用家屋」として、一定要件で対象となり得ます（国税庁 No.3307）。');
    }
    if (isJan1(inp.deathDate)) {
      warnings.push('1月1日に相続が開始された場合は、3年を経過する日が前年の12月31日となるため、期限・期限年が1年前倒しになります（期限：' + (dd.deadline || '—') + '）。');
    }
    if (dY !== null) {
      if (dY === 2028) {
        warnings.push('期限年は2028年です。改正後に控除を使えるのは2028年の1年間だけです（2029年以降は期限切れ、2027年は改正前のため新たな対象は対象外）。');
      } else if (dY === 2027) {
        warnings.push('期限は2027年12月31日です。2028年以降まで待つと期限切れになります。');
      } else if (dY < 2027) {
        warnings.push('期限（' + dY + '年12月31日）は2027年より前に到来するため、2028年を待ってもこの特例は使えません。');
      }
    }
    if (inp.buildPeriod === 'new' && inp.salePrice > 0) {
      warnings.push('大綱は、新たに対象となる昭和56年6月1日以後の家屋を取り壊して土地だけを売る場合について個別の記載がありません。解体の契約は法律や国の案内で扱いが分かってから決めるのが安全です。');
    }

    var reason = deductionReasonText(inp, dd, eligible, failedChecks);

    var firstFailLabel = failedChecks.length ? failedChecks[0].label : null;

    return {
      input: inp,
      dates: {
        deathDate: inp.deathDate,
        saleDate: inp.saleDate,
        deathYear: yearOf(inp.deathDate),
        saleYear: yearOf(inp.saleDate),
        deadlineYear: dY,
        deadline: dd.deadline,
        threeYearDay: dd.threeYearDay,
        isJan1Death: isJan1(inp.deathDate),
        isFinalYearSale: dd.isFinalYear,
        isReformSale: dd.isReform
      },
      buildLabel: CONST.BUILD_LABELS[inp.buildPeriod] || '',
      deductionStatus: dd.status,
      deductionBase: dd.base,
      deduction: deduction,
      deductionReason: reason,
      eligible: eligible,
      firstFailLabel: firstFailLabel,
      failedCount: failedChecks.length,
      cappedByHeirs: dd.cappedByHeirs,
      heirs3Unknown: dd.heirs3Unknown,
      acquisition: { cost: acq, estimated: inp.useEstimatedCost },
      tax: tax,
      checks: checks,
      unknowns: unknowns,
      warnings: warnings,
      scenarios: { y2027: sc2027, y2028: sc2028, final: scFinal },
      best2028Key: best2028 ? best2028.key : null,
      best2028: best2028,
      breakEven: breakEven
    };
  }

  /* ---------- 早見表（相続年×売却年）用 ---------- */

  /*
   * 早見表のマス目（万円）。相続開始日はその年の6月15日、売却日は売却年の6月15日と仮定した代表値。
   * 1月1日に相続が開始された場合の1年前倒しは注記で扱う。
   */
  function matrixDeduction(buildPeriod, inheritYear, saleYear) {
    if (saleYear < inheritYear) { return { amount: 0, status: 'before_death', isFinalYear: false }; }
    // 同じ年（相続した年に売却）は相続開始日より後の日付を使う
    var death = inheritYear + '-06-15';
    var sale = (saleYear === inheritYear) ? (saleYear + '-12-15') : (saleYear + '-06-15');
    var dd = deductionDetail({
      buildPeriod: buildPeriod,
      deathDate: death,
      saleDate: sale,
      heirs: '1_2'
    });
    return {
      amount: dd.status === 'eligible' ? dd.amount : 0,
      status: dd.status,
      isFinalYear: dd.isFinalYear,
      isReform: dd.isReform,
      base: dd.base,
      deadlineYear: dd.deadlineYear
    };
  }

  return {
    CONST: CONST,
    parseDate: parseDate,
    threeYearDay: threeYearDay,
    deadlineYearOf: deadlineYearOf,
    isJan1: isJan1,
    deductionDetail: deductionDetail,
    computeTax: computeTax,
    evaluate: evaluate,
    matrixDeduction: matrixDeduction,
    breakEvenCore: breakEvenCore,
    comma: comma,
    roundTo: roundTo
  };
});
