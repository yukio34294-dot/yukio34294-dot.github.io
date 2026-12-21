/*
 * 전세대출 2027 계산기 단위 테스트
 * 실행: python3 tests/run_tests.py  (QuickJS로 이 파일과 calc.js를 그대로 실행)
 */
(function () {
  'use strict';

  var C = (typeof JeonseCalc !== 'undefined') ? JeonseCalc : (typeof require === 'function' ? require('../calc.js') : null);
  var passed = 0;
  var failed = 0;
  var failures = [];
  var EOK = 100000000;
  var MAN = 10000;

  function record(ok, name, detail) {
    if (ok) passed++;
    else {
      failed++;
      failures.push(name + (detail ? ' — ' + detail : ''));
    }
  }

  function eq(actual, expected, name) {
    record(actual === expected, name, 'expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
  }

  function approx(actual, expected, eps, name) {
    var ok = typeof actual === 'number' && Math.abs(actual - expected) <= eps;
    record(ok, name, 'expected ~' + expected + ' (±' + eps + '), got ' + actual);
  }

  function ok(value, name) {
    record(!!value, name, 'expected truthy, got ' + JSON.stringify(value));
  }

  function baseInput(overrides) {
    var input = {
      deposit: 3 * EOK,
      desiredLoan: 2 * EOK,
      region: 'capital',
      household: 'one',
      ownedType: 'apt',
      ownedRegion: 'capital',
      residence: 'lived',
      tenant: 'other',
      purpose: 'new',
      timing: '2027',
      exceptions: [],
      income1: 0,
      income2: 0,
      income3: 0,
      ratePct: 4.0,
      existingAnnual: 0
    };
    if (overrides) {
      for (var k in overrides) {
        if (Object.prototype.hasOwnProperty.call(overrides, k)) input[k] = overrides[k];
      }
    }
    return input;
  }

  function setPath(obj, path, value) {
    var parts = path.split('.');
    var cur = obj;
    for (var i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]]) cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }

  function getByPath(obj, path) {
    var parts = path.split('.');
    var cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur === null || cur === undefined) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  function findInst(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function runTests() {
    /* ---------- 1. 보증비율 표 ---------- */
    eq(C.getGuaranteeRatio('2026', 'capital', 'none'), 0.80, '2026 수도권 무주택 80%');
    eq(C.getGuaranteeRatio('2026', 'other', 'none'), 0.90, '2026 그 외 무주택 90%');
    eq(C.getGuaranteeRatio('2026', 'capital', 'one'), 0.80, '2026 수도권 1주택 80%');
    eq(C.getGuaranteeRatio('2026', 'other', 'one'), 0.90, '2026 그 외 1주택 90%');
    eq(C.getGuaranteeRatio('2027', 'capital', 'none'), 0.80, '2027 수도권 무주택 80% 유지');
    eq(C.getGuaranteeRatio('2027', 'other', 'none'), 0.90, '2027 그 외 무주택 90% 유지');
    eq(C.getGuaranteeRatio('2027', 'capital', 'one'), 0.70, '2027 수도권 1주택 70%');
    eq(C.getGuaranteeRatio('2027', 'other', 'one'), 0.80, '2027 그 외 1주택 80%');
    eq(C.getGuaranteeRatio('2026', 'capital', 'multi'), null, '2026 다주택 보증 제한(null)');
    eq(C.getGuaranteeRatio('2027', 'other', 'multi'), null, '2027 다주택 보증 제한(null)');

    /* ---------- 2. 보증금액 / 은행 미보증 금액 ---------- */
    var s80 = C.calcGuaranteeSplit(2 * EOK, 0.80);
    eq(s80.guarantee, 160000000, '대출 2억·80% 보증금액 1.6억');
    eq(s80.bank, 40000000, '대출 2억·80% 은행 몫 4,000만');
    var s70 = C.calcGuaranteeSplit(2 * EOK, 0.70);
    eq(s70.guarantee, 140000000, '대출 2억·70% 보증금액 1.4억');
    eq(s70.bank, 60000000, '대출 2억·70% 은행 몫 6,000만');
    var s90 = C.calcGuaranteeSplit(2 * EOK, 0.90);
    eq(s90.guarantee, 180000000, '대출 2억·90% 보증금액 1.8억');
    eq(s90.bank, 20000000, '대출 2억·90% 은행 몫 2,000만');
    eq(C.calcGuaranteeSplit(2 * EOK, null), null, '보증 제한 시 split null');

    /* ---------- 3. 비거주 1주택자 요건 ---------- */
    ok(C.getRestriction(baseInput({ residence: 'never' })).isCandidate, '비거주 1주택(아파트·수도권·타인·거주이력 없음) 제한 대상');
    ok(!C.getRestriction(baseInput({ residence: 'never', tenant: 'family' })).isCandidate, '직계존비속 임대는 제외');
    ok(!C.getRestriction(baseInput({ residence: 'lived' })).isCandidate, '과거 실거주 이력 있으면 제외');
    ok(!C.getRestriction(baseInput({ residence: 'living' })).isCandidate, '현재 거주 중이면 제외');
    ok(!C.getRestriction(baseInput({ residence: 'never', ownedType: 'nonapt' })).isCandidate, '비아파트 보유는 제외');
    ok(!C.getRestriction(baseInput({ residence: 'never', ownedRegion: 'other' })).isCandidate, '보유주택이 그 외 지역이면 제외');
    ok(!C.getRestriction(baseInput({ residence: 'never', household: 'none' })).isCandidate, '무주택은 제외');
    ok(!C.getRestriction(baseInput({ residence: 'never', household: 'multi' })).isCandidate, '다주택은 별도 제한(비거주 1주택 아님)');

    /* ---------- 4. 예외 사유 ---------- */
    var exNewLegal = C.evaluateExceptions(baseInput({ exceptions: ['legal'], purpose: 'new' }));
    ok(exNewLegal.allowedForPurpose, '법적의무 실거주 예정 — 신규 허용');
    var exNewCommittee = C.evaluateExceptions(baseInput({ exceptions: ['committee'], purpose: 'new' }));
    ok(exNewCommittee.allowedForPurpose, '여신심사위원회 인정 — 신규 허용');
    var exNewNonreturn = C.evaluateExceptions(baseInput({ exceptions: ['nonreturn'], purpose: 'new' }));
    ok(!exNewNonreturn.allowedForPurpose, '보증금 미반환 — 신규는 불허');
    var exRenewNonreturn = C.evaluateExceptions(baseInput({ exceptions: ['nonreturn'], purpose: 'renewal' }));
    ok(exRenewNonreturn.allowedForPurpose, '보증금 미반환 — 만기연장은 허용');
    var exRenewEviction = C.evaluateExceptions(baseInput({ exceptions: ['eviction'], purpose: 'renewal' }));
    ok(exRenewEviction.allowedForPurpose, '퇴거 일정 조정 — 만기연장 허용');
    var exNone = C.evaluateExceptions(baseInput({ exceptions: [], purpose: 'renewal' }));
    ok(!exNone.allowedForPurpose, '예외 없으면 만기연장도 불허');

    /* ---------- 5. DSR 소득 산정 ---------- */
    var inc2026 = C.getRecognizedIncome({ year: '2026', income1: 84 * MAN * 100, income2: 60 * MAN * 100, income3: 60 * MAN * 100 });
    eq(inc2026.income, 84000000, '2026 현행 근로소득은 최근 1년 그대로(8,400만)');
    eq(inc2026.method, 'recent1', '2026 산정 방식 recent1');

    var inc20 = C.getRecognizedIncome({ year: '2027', income1: 60 * MAN * 100, income2: 50 * MAN * 100 });
    eq(inc20.income, 60000000, '정확히 20.0% 상승은 최근 1년(6,000만)');
    eq(inc20.method, 'recent1', '20.0% 경계 → recent1');

    var inc22 = C.getRecognizedIncome({ year: '2027', income1: 61 * MAN * 100, income2: 50 * MAN * 100 });
    eq(inc22.income, 55500000, '22% 상승 → 2개년 평균 5,550만');
    eq(inc22.method, 'avg2', '22% 경계 → avg2');

    var inc30 = C.getRecognizedIncome({ year: '2027', income1: 78 * MAN * 100, income2: 60 * MAN * 100, income3: 50 * MAN * 100 });
    eq(inc30.income, 69000000, '정확히 30.0% 상승은 2개년 평균(6,900만)');
    eq(inc30.method, 'avg2', '30.0% 경계 → avg2');

    var inc33 = C.getRecognizedIncome({ year: '2027', income1: 80 * MAN * 100, income2: 60 * MAN * 100, income3: 58 * MAN * 100 });
    eq(inc33.income, 66000000, '33.3% 상승 → 2·3개년 평균 중 작은 6,600만');
    eq(inc33.method, 'min23', '33.3% → min23');
    eq(inc33.fscAugustIncome, 66000000, '8·13 안 3개년 평균 6,600만');

    var inc40 = C.getRecognizedIncome({ year: '2027', income1: 84 * MAN * 100, income2: 60 * MAN * 100, income3: 60 * MAN * 100 });
    eq(inc40.income, 68000000, '40% 상승 → 2·3개년 평균 중 작은 6,800만');
    eq(inc40.method, 'min23', '40% → min23');

    var inc60 = C.getRecognizedIncome({ year: '2027', income1: 80 * MAN * 100, income2: 50 * MAN * 100, income3: 70 * MAN * 100 });
    eq(inc60.income, 65000000, '2개년 평균이 3개년 평균보다 작으면 2개년 평균(6,500만)');
    approx(inc60.fscAugustIncome, 200000000 / 3, 1, '8·13 안 3개년 평균 약 6,666.7만');

    var incDown = C.getRecognizedIncome({ year: '2027', income1: 48 * MAN * 100, income2: 60 * MAN * 100 });
    eq(incDown.income, 48000000, '소득 감소 시 최근 1년(4,800만)');
    eq(incDown.method, 'recent1', '감소 → recent1');

    var incNoPrior = C.getRecognizedIncome({ year: '2027', income1: 60 * MAN * 100, income2: 0 });
    eq(incNoPrior.income, 60000000, '직전 연도 미입력 시 최근 1년');
    eq(incNoPrior.note, 'priorYearMissing', '직전 연도 미입력 note');

    var incNoIncome = C.getRecognizedIncome({ year: '2027', income1: 0 });
    ok(!incNoIncome.valid, '소득 미입력 시 invalid');

    /* ---------- 6. DSR 계산 ---------- */
    ok(C.dsrApplies({ household: 'one', region: 'capital' }), '1주택 수도권 → 전세대출 DSR 적용');
    ok(!C.dsrApplies({ household: 'none', region: 'capital' }), '무주택 수도권 → DSR 미적용');
    ok(!C.dsrApplies({ household: 'one', region: 'other' }), '1주택 그 외 → DSR 미적용');

    var dsr1 = C.calcDsr({ income: 50 * MAN * 100, loan: 2 * EOK, ratePct: 3.7, existingAnnual: 0 });
    approx(dsr1.interest, 7400000, 1, '대출 2억·3.7% 연 이자 740만');
    approx(dsr1.dsr, 0.148, 1e-9, '소득 5,000만·이자 740만 → DSR 14.8%');
    approx(dsr1.remaining, 0.252, 1e-9, 'DSR 40%까지 여력 25.2%p');
    approx(dsr1.maxLoan, 20000000 / 0.037, 1, 'DSR 40% 기준 최대 대출 약 5.405억');

    var dsr2 = C.calcDsr({ income: 50 * MAN * 100, loan: 2 * EOK, ratePct: 3.7, existingAnnual: 500 * MAN });
    approx(dsr2.dsr, 0.248, 1e-9, '기존 원리금 500만 포함 DSR 24.8%');
    approx(dsr2.maxLoan, 15000000 / 0.037, 1, '기존 부채 반영 최대 대출 약 4.054억');

    var dsrExact = C.calcDsr({ income: 20 * MAN * 100, loan: 2 * EOK, ratePct: 4.0, existingAnnual: 0 });
    approx(dsrExact.dsr, 0.4, 1e-9, 'DSR 정확히 40%');
    ok(!dsrExact.exceeds, 'DSR 정확히 40%는 초과 아님');

    var dsrOver = C.calcDsr({ income: 19 * MAN * 100, loan: 2 * EOK, ratePct: 4.0, existingAnnual: 0 });
    ok(dsrOver.exceeds, 'DSR 40% 초과 판정');

    /* ---------- 7. HF 한도 (경계값) ---------- */
    var hfOneCap26 = C.calcHf({ deposit: 3 * EOK, region: 'capital', household: 'one', ratio: 0.80, year: '2026' });
    eq(hfOneCap26.maxLoan, 2 * EOK, 'HF 1주택 수도권 2026 최대 대출 2억');
    eq(hfOneCap26.guaranteeAtMax, 160000000, 'HF 1주택 수도권 2026 보증금액 1.6억');
    eq(hfOneCap26.binding, 'subject', 'HF 1주택 수도권 2026 — 보증과목별 한도(1.8억) 적용');

    var hfOneCap27 = C.calcHf({ deposit: 3 * EOK, region: 'capital', household: 'one', ratio: 0.70, year: '2027' });
    eq(hfOneCap27.maxLoan, 2 * EOK, 'HF 1주택 수도권 2027 정책상한 2억 유지');
    eq(hfOneCap27.guaranteeAtMax, 140000000, 'HF 1주택 수도권 2027 보증금액 1.4억');
    eq(hfOneCap27.binding, 'policyCap', 'HF 1주택 수도권 2027 — 정책상한(2억) 적용');
    approx(hfOneCap27.rawLoan, 160000000 / 0.7, 1e-6, 'HF 1주택 수도권 2027 산식상 대출 2.2857억(정책상한 전)');

    var hfOneOther26 = C.calcHf({ deposit: 3 * EOK, region: 'other', household: 'one', ratio: 0.90, year: '2026' });
    eq(hfOneOther26.maxLoan, Math.floor(200000000 / 0.9), 'HF 1주택 그 외 2026 최대 대출 약 2.222억');
    eq(hfOneOther26.guaranteeAtMax, 200000000, 'HF 1주택 그 외 2026 보증금액 2억');

    var hfOneOther27 = C.calcHf({ deposit: 3 * EOK, region: 'other', household: 'one', ratio: 0.80, year: '2027' });
    eq(hfOneOther27.maxLoan, 250000000, 'HF 1주택 그 외 2027 산식상 최대 대출 2.5억');
    eq(hfOneOther27.guaranteeAtMax, 200000000, 'HF 1주택 그 외 2027 보증금액 2억');

    var hfNoneCap26 = C.calcHf({ deposit: 3 * EOK, region: 'capital', household: 'none', ratio: 0.80, year: '2026' });
    eq(hfNoneCap26.maxLoan, Math.floor((2.4 * EOK * 8 / 9) / 0.8), 'HF 무주택 수도권 보증금 3억 최대 대출 2.6667억');
    eq(hfNoneCap26.binding, 'deposit80', 'HF 무주택 수도권 보증금 3억 — 보증금 80% 한도');

    var hfNoneCap27 = C.calcHf({ deposit: 3 * EOK, region: 'capital', household: 'none', ratio: 0.80, year: '2027' });
    eq(hfNoneCap27.maxLoan, hfNoneCap26.maxLoan, 'HF 무주택 수도권 2027 한도 변동 없음');

    var hfNone5 = C.calcHf({ deposit: 5 * EOK, region: 'capital', household: 'none', ratio: 0.80, year: '2027' });
    eq(hfNone5.maxLoan, Math.floor((4 * EOK * 8 / 9) / 0.8), 'HF 무주택 수도권 보증금 5억 최대 대출 4.4444억');
    eq(hfNone5.binding, 'deposit80', 'HF 무주택 수도권 보증금 5억 — 보증금 80% = 과목별 4억 동시 충족');

    var hfNone7 = C.calcHf({ deposit: 7 * EOK, region: 'capital', household: 'none', ratio: 0.80, year: '2027' });
    eq(hfNone7.maxLoan, hfNone5.maxLoan, 'HF 무주택 수도권 보증금 7억도 4.4444억 상한');
    eq(hfNone7.binding, 'subject', 'HF 무주택 수도권 보증금 7억 — 보증과목별 4억 상한');

    var hfNoneOther = C.calcHf({ deposit: 4 * EOK, region: 'other', household: 'none', ratio: 0.90, year: '2026' });
    eq(hfNoneOther.maxLoan, Math.floor((3.2 * EOK) / 0.9), 'HF 무주택 그 외 보증금 4억 최대 대출 약 3.5556억');

    var hfMulti = C.calcHf({ deposit: 3 * EOK, region: 'capital', household: 'multi', ratio: null, year: '2027' });
    ok(!hfMulti.eligible, 'HF 다주택 보증 불가');
    eq(hfMulti.reason, 'multi', 'HF 다주택 사유 multi');

    /* ---------- 8. HUG 한도 (경계값) ---------- */
    var hugOneCap26 = C.calcHug({ deposit: 3 * EOK, region: 'capital', household: 'one', ratio: 0.80, year: '2026' });
    eq(hugOneCap26.maxLoan, 2 * EOK, 'HUG 1주택 수도권 2026 대출 2억 상한');
    eq(hugOneCap26.guaranteeAtMax, 160000000, 'HUG 1주택 수도권 2026 보증 1.6억');

    var hugOneCap27 = C.calcHug({ deposit: 3 * EOK, region: 'capital', household: 'one', ratio: 0.70, year: '2027' });
    eq(hugOneCap27.maxLoan, 2 * EOK, 'HUG 1주택 수도권 2027 대출 2억 상한 유지');
    eq(hugOneCap27.guaranteeAtMax, 140000000, 'HUG 1주택 수도권 2027 보증 1.4억');

    var hugOneOther26 = C.calcHug({ deposit: 3 * EOK, region: 'other', household: 'one', ratio: 0.90, year: '2026' });
    eq(hugOneOther26.maxLoan, 2 * EOK, 'HUG 1주택 그 외 2026 대출 2억 상한');
    eq(hugOneOther26.guaranteeAtMax, 180000000, 'HUG 1주택 그 외 2026 보증 1.8억');

    var hugOneOther27 = C.calcHug({ deposit: 3 * EOK, region: 'other', household: 'one', ratio: 0.80, year: '2027' });
    eq(hugOneOther27.maxLoan, 2 * EOK, 'HUG 1주택 그 외 2027 대출 2억 상한');
    eq(hugOneOther27.guaranteeAtMax, 160000000, 'HUG 1주택 그 외 2027 보증 1.6억');

    var hugNone6 = C.calcHug({ deposit: 6 * EOK, region: 'capital', household: 'none', ratio: 0.80, year: '2027' });
    eq(hugNone6.maxLoan, 4 * EOK, 'HUG 무주택 수도권 보증금 6억 — 수도권 상한 4억');
    eq(hugNone6.guaranteeAtMax, 320000000, 'HUG 무주택 수도권 보증금 6억 — 보증 3.2억');
    eq(hugNone6.binding, 'regionalCap', 'HUG 무주택 수도권 6억 — 지역 상한');

    var hugNoneOther = C.calcHug({ deposit: 4 * EOK, region: 'other', household: 'none', ratio: 0.90, year: '2026' });
    eq(hugNoneOther.maxLoan, 320000000, 'HUG 무주택 그 외 보증금 4억 — 3.2억 상한');
    eq(hugNoneOther.guaranteeAtMax, 288000000, 'HUG 무주택 그 외 보증금 4억 — 보증 2.88억');

    var hugIncomeCap = C.calcHug({ deposit: 5 * EOK, region: 'capital', household: 'none', ratio: 0.80, year: '2026', income: 20 * MAN * 100, ratePct: 4.0 });
    eq(hugIncomeCap.maxLoan, 200000000, 'HUG 소득 2,000만·금리 4% → 이자 40% 한도 2억');
    eq(hugIncomeCap.binding, 'incomeCap', 'HUG — 이자 40% 한도 적용');

    /* ---------- 9. SGI 참고 한도 ---------- */
    var sgiOneCap27 = C.calcSgi({ deposit: 3 * EOK, region: 'capital', household: 'one', ratio: 0.70, year: '2027' });
    eq(sgiOneCap27.maxLoan, 2 * EOK, 'SGI 참고 1주택 수도권 2억');
    eq(sgiOneCap27.guaranteeAtMax, 140000000, 'SGI 참고 1주택 수도권 2027 보증 1.4억');

    var sgiOneOther = C.calcSgi({ deposit: 5 * EOK, region: 'other', household: 'one', ratio: 0.80, year: '2027' });
    eq(sgiOneOther.maxLoan, 3 * EOK, 'SGI 참고 1주택 그 외 최고 3억');
    eq(sgiOneOther.binding, 'oneCap', 'SGI 참고 1주택 그 외 — 3억 상한');

    var sgiNone4 = C.calcSgi({ deposit: 4 * EOK, region: 'capital', household: 'none', ratio: 0.80, year: '2027' });
    eq(sgiNone4.maxLoan, 320000000, 'SGI 참고 무주택 보증금 4억 → 3.2억');

    var sgiNone7 = C.calcSgi({ deposit: 7 * EOK, region: 'capital', household: 'none', ratio: 0.80, year: '2027' });
    eq(sgiNone7.maxLoan, 5 * EOK, 'SGI 참고 무주택 보증금 7억 → 최고 5억');
    eq(sgiNone7.binding, 'productCap', 'SGI 참고 — 상품 최고 5억 상한');

    /* ---------- 10. analyze 종합 시나리오 ---------- */
    var aDefault = C.analyze(baseInput());
    eq(aDefault.ratio26, 0.80, '기본: 2026 비율 80%');
    eq(aDefault.ratio27, 0.70, '기본: 2027 비율 70%');
    ok(!aDefault.blocked27, '기본(과거 실거주): 2027 제한 대상 아님');
    eq(aDefault.split26.guarantee, 160000000, '기본: 2026 보증 1.6억');
    eq(aDefault.split27.guarantee, 140000000, '기본: 2027 보증 1.4억');
    eq(aDefault.split27.bank, 60000000, '기본: 2027 은행 몫 6,000만');
    eq(aDefault.maxOfficial27, 2 * EOK, '기본: HF·HUG 공식 최대 2억');
    eq(aDefault.suggestedLoan, 2 * EOK, '기본: 추천 최대 참고한도 2억');
    eq(findInst(aDefault.institutions['2027'], 'hf').binding, 'policyCap', '기본: HF 2027 정책상한');
    eq(findInst(aDefault.institutions['2027'], 'hug').guaranteeAtMax, 140000000, '기본: HUG 2027 보증 1.4억');

    var aRestricted = C.analyze(baseInput({ residence: 'never' }));
    ok(aRestricted.blocked27, '비거주 1주택 3요건 충족 → 2027 제한');
    eq(aRestricted.ratio27Effective, null, '제한 시 2027 적용 비율 null');
    eq(aRestricted.split27, null, '제한 시 2027 보증 split null');
    eq(aRestricted.suggestedLoan, 0, '제한 시 추천 대출 0');
    ok(!findInst(aRestricted.institutions['2027'], 'hf').eligible, '제한 시 HF 2027 보증 불가');
    eq(findInst(aRestricted.institutions['2027'], 'hf').reason, 'restricted', '제한 사유 restricted');
    eq(aRestricted.split26.guarantee, 160000000, '제한 대상이어도 2026 기준 보증 1.6억은 표시');

    var aLegal = C.analyze(baseInput({ residence: 'never', exceptions: ['legal'], purpose: 'new' }));
    ok(!aLegal.blocked27, '법적의무 예외(신규) → 2027 허용');
    eq(aLegal.ratio27Effective, 0.70, '예외 허용 시 2027 비율 70%');
    ok(findInst(aLegal.institutions['2027'], 'hf').eligible, '예외 허용 시 HF 2027 보증 가능');

    var aNonreturnNew = C.analyze(baseInput({ residence: 'never', exceptions: ['nonreturn'], purpose: 'new' }));
    ok(aNonreturnNew.blocked27, '보증금 미반환 예외 + 신규 → 제한 유지');
    var aNonreturnRenew = C.analyze(baseInput({ residence: 'never', exceptions: ['nonreturn'], purpose: 'renewal' }));
    ok(!aNonreturnRenew.blocked27, '보증금 미반환 예외 + 만기연장 → 허용');

    var aBefore = C.analyze(baseInput({ residence: 'never', timing: '2026' }));
    eq(aBefore.yearApplied, '2026', '2026.12.31 이전 적용 시점');
    eq(aBefore.ratioApplied, 0.80, '2026.12.31 이전 → 1주택 수도권 80%');
    eq(aBefore.splitApplied.guarantee, 160000000, '2026.12.31 이전 → 보증 1.6억');
    eq(aBefore.suggestedLoan, 2 * EOK, '2026.12.31 이전 → 최대 2억');

    var aMulti = C.analyze(baseInput({ household: 'multi' }));
    ok(!aMulti.blocked27, '다주택은 비거주 1주택 제한 대상 아님');
    eq(aMulti.ratio27, null, '다주택 2027 비율 null');
    eq(aMulti.suggestedLoan, 0, '다주택 추천 대출 0');
    ok(aMulti.warnings.indexOf('multiHousehold') !== -1, '다주택 경고 포함');
    ok(!findInst(aMulti.institutions['2027'], 'hug').eligible, '다주택 HUG 보증 불가');

    var aNone = C.analyze(baseInput({ household: 'none', deposit: 3 * EOK }));
    eq(aNone.ratio26, aNone.ratio27, '무주택은 2026·2027 비율 동일');
    eq(aNone.split26.guarantee, aNone.split27.guarantee, '무주택은 2026·2027 보증금액 동일');
    eq(aNone.maxOfficial27, Math.floor((2.4 * EOK * 8 / 9) / 0.8), '무주택 수도권 보증금 3억 → HF 2.6667억');
    eq(aNone.suggestedLoan, aNone.maxOfficial27, '무주택 추천 한도 = HF 2.6667억');

    var aNoneOther = C.analyze(baseInput({ household: 'none', region: 'other', deposit: 3 * EOK }));
    eq(aNoneOther.ratio27, 0.90, '무주택 그 외 2027 90%');
    eq(aNoneOther.split27.guarantee, 180000000, '무주택 그 외 대출 2억 → 보증 1.8억');

    var aIncome = C.analyze(baseInput({ income1: 84 * MAN * 100, income2: 60 * MAN * 100, income3: 60 * MAN * 100, ratePct: 4.0 }));
    eq(aIncome.income26.income, 84000000, 'DSR 시나리오: 2026 인정소득 8,400만');
    eq(aIncome.income27.income, 68000000, 'DSR 시나리오: 2027 인정소득 6,800만');
    approx(aIncome.dsr26.dsr, 8000000 / 84000000, 1e-9, 'DSR 시나리오: 2026 DSR 9.52%');
    approx(aIncome.dsr27.dsr, 8000000 / 68000000, 1e-9, 'DSR 시나리오: 2027 DSR 11.76%');
    ok(aIncome.dsrTarget, '1주택 수도권 → DSR 대상');
    eq(aIncome.suggestedLoan, 2 * EOK, '소득 충분 시 추천 한도 2억 유지');

    var aDsrCap = C.analyze(baseInput({ income1: 19 * MAN * 100, ratePct: 4.0 }));
    approx(aDsrCap.dsr27.dsr, 0.4210526, 1e-6, '소득 1,900만·대출 2억 → DSR 42.1%');
    eq(aDsrCap.suggestedLoan, Math.floor(19 * MAN * 100 * 0.4 / 0.04), 'DSR 40% 한도(1.9억)로 추천 한도 축소');

    var aWarning = C.analyze(baseInput({ deposit: 8 * EOK, desiredLoan: 8 * EOK }));
    ok(aWarning.warnings.indexOf('depositOverProductCap') !== -1, '보증금 8억 → 보증금 상한 경고');
    ok(aWarning.warnings.indexOf('loanOverDeposit') === -1, '대출 = 보증금은 초과 경고 아님');
    var aWarning2 = C.analyze(baseInput({ deposit: 2 * EOK, desiredLoan: 3 * EOK }));
    ok(aWarning2.warnings.indexOf('loanOverDeposit') !== -1, '대출 > 보증금 경고');

    return JSON.stringify({ passed: passed, failed: failed, failures: failures });
  }

  if (typeof globalThis !== 'undefined') {
    globalThis.runTests = runTests;
  } else {
    this.runTests = runTests;
  }
})();
