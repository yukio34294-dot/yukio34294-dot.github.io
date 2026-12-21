#!/usr/bin/env python3
"""app.js UI 렌더링 스모크 테스트.

브라우저 자동화 도구가 없는 환경이라, QuickJS 위에 최소 DOM 스텁을 올려
calc.js + app.js 를 실제로 실행하고 여러 입력 시나리오의 렌더 결과를 확인합니다.
"""
import json
import pathlib
import sys

try:
    import quickjs
except ImportError:  # pragma: no cover
    print("quickjs가 필요합니다: pip install quickjs", file=sys.stderr)
    raise SystemExit(2)

ROOT = pathlib.Path(__file__).resolve().parent.parent

STUB = r"""
var __elements = {};
var __seg = {
  region: 'capital', household: 'one', ownedType: 'apt', ownedRegion: 'capital',
  tenant: 'other', purpose: 'new', timing: '2027'
};
var __residence = 'lived';
var __exceptions = [];

function makeEl(id, value) {
  return {
    id: id,
    value: value === undefined ? '' : String(value),
    innerHTML: '',
    textContent: '',
    open: true,
    checked: false,
    listeners: {},
    attrs: {},
    classList: { toggle: function (name, on) { this['__' + name] = !!on; }, add: function () {}, remove: function () {} },
    setAttribute: function (k, v) { this.attrs[k] = v; },
    removeAttribute: function (k) { delete this.attrs[k]; },
    getAttribute: function (k) { return this.attrs[k]; },
    addEventListener: function (type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    querySelector: function () { return null; },
    querySelectorAll: function () { return []; },
    focus: function () {},
    scrollIntoView: function () {}
  };
}

var __defaults = {
  deposit: '30000', loan: '20000', 'deposit-range': '30000', 'loan-range': '20000',
  income1: '', income2: '', income3: '', ratePct: '4.0', existingAnnual: '0',
  dday: '', 'mini-summary': '', results: '', 'deposit-hint': '', 'loan-hint': '',
  'one-home-fields': '', 'timeline-2026': '', 'timeline-2027': '', 'loan-max-btn': '최대 참고한도로 맞추기',
  'income-panel': ''
};

function initEls() {
  for (var k in __defaults) __elements[k] = makeEl(k, __defaults[k]);
  __elements['deposit-range'].min = '5000'; __elements['deposit-range'].max = '100000';
  __elements['loan-range'].min = '0'; __elements['loan-range'].max = '100000';
}

function resetEls() {
  for (var k in __defaults) {
    __elements[k].value = String(__defaults[k]);
    __elements[k].innerHTML = '';
    __elements[k].textContent = '';
    __elements[k].attrs = {};
  }
}

var document = {
  readyState: 'complete',
  getElementById: function (id) { return __elements[id] || null; },
  querySelector: function (sel) {
    var m = sel.match(/^\.segmented\[data-field="([^"]+)"\]$/);
    if (m) {
      var field = m[1];
      return {
        querySelector: function (inner) {
          if (inner === '.seg-btn.is-active') {
            return { getAttribute: function (a) { return a === 'data-value' ? __seg[field] : null; } };
          }
          return null;
        },
        querySelectorAll: function () { return []; }
      };
    }
    if (sel === 'input[name="residence"]:checked') {
      return { value: __residence };
    }
    var m2 = sel.match(/^input\[data-exc="([^"]+)"\]$/);
    if (m2) return null;
    return null;
  },
  querySelectorAll: function (sel) {
    if (sel === 'input[data-exc]:checked') {
      return __exceptions.map(function (code) {
        return { getAttribute: function (a) { return a === 'data-exc' ? code : null; } };
      });
    }
    return [];
  },
  addEventListener: function () {}
};
var window = globalThis;
window.location = { hash: '' };
initEls();

function fire(id, type) {
  var el = __elements[id];
  if (!el) throw new Error('no element ' + id);
  var list = el.listeners[type] || [];
  if (!list.length) throw new Error('no listener on ' + id + ':' + type);
  for (var i = 0; i < list.length; i++) list[i]({ target: el });
}

function resetForm() {
  resetEls();
  __seg = { region: 'capital', household: 'one', ownedType: 'apt', ownedRegion: 'capital', tenant: 'other', purpose: 'new', timing: '2027' };
  __residence = 'lived';
  __exceptions = [];
  fire('deposit', 'input');
}

function setField(id, value) { __elements[id].value = String(value); }
function renderWithSeg(changes) {
  for (var k in changes) __seg[k] = changes[k];
  fire('deposit', 'input');
}
"""

CHECKS_JS = r"""
var results = [];
var initialDday = __elements['dday'].textContent;
function expectText(id, needle, label) {
  var el = __elements[id];
  var ok = el && (el.innerHTML.indexOf(needle) !== -1 || el.textContent.indexOf(needle) !== -1);
  results.push({ ok: ok, label: label, needle: needle });
}
function expectNotText(id, needle, label) {
  var el = __elements[id];
  var ok = el && el.innerHTML.indexOf(needle) === -1 && el.textContent.indexOf(needle) === -1;
  results.push({ ok: ok, label: label, needle: 'NOT ' + needle });
}

/* 1) 기본: 1주택 수도권, 과거 실거주, 2027 */
resetForm();
expectText('results', '70%', '기본-70%');
expectText('results', '1억 4,000만 원', '기본-2027 보증 1.4억');
expectText('results', '6,000만 원', '기본-2027 은행 몫 6,000만');
expectText('results', '2026년 vs 2027년 비교', '기본-비교 카드');
expectText('results', '보증비율 70%는 대출한도 70%가 아닙니다', '기본-핵심 설명');
expectText('results', 'HF 한국주택금융공사', '기본-HF 표');
expectText('results', 'HUG 주택도시보증공사', '기본-HUG 표');
expectText('results', 'SGI 서울보증', '기본-SGI 표');
expectText('results', '비거주 1주택자 보증 제한 체크', '기본-제한 체크 카드');
expectText('results', '비거주 1주택자 보증 제한 대상 아님', '기본-제한 대상 아님');
expectText('mini-summary', '1억 4,000만 원', '기본-미니 요약');
expectText('results', '2027년 (예정)', '기본-DSR 규칙표');

/* 2) 비거주 1주택 3요건 충족 → 제한 */
resetForm();
__residence = 'never';
fire('deposit', 'input');
expectText('results', '비거주 1주택자 · 2027.1.1부터 신규·만기연장 원칙 제한', '제한-경고 배너');
expectText('results', '세 요건 모두 해당 — 2027.1.1부터 신규 취급·만기연장 원칙 금지', '제한-판정');
expectText('results', '예외 사유 체크리스트', '제한-예외 체크리스트');
expectText('results', '보증 제한', '제한-표시');
expectText('mini-summary', '보증 제한', '제한-미니');

/* 3) 예외 legal + 신규 → 허용 */
__exceptions = ['legal'];
fire('deposit', 'input');
expectText('results', '비거주 1주택자 제한 대상이지만 예외 사유 해당', '예외-허용 배너');
expectText('results', '신규 취급·만기연장 허용 가능', '예외-판정');
expectText('results', '70%', '예외-70% 적용');

/* 4) 예외 nonreturn + 신규 → 신규 불허, 만기연장은 허용 */
__exceptions = ['nonreturn'];
fire('deposit', 'input');
expectText('results', '선택한 예외 사유는 만기연장만 허용되므로 신규 취급은 예외에 해당하지 않습니다', '예외-신규불허 안내');
__seg.purpose = 'renewal';
fire('deposit', 'input');
expectText('results', '선택한 예외 사유로 만기연장이 허용될 수 있습니다', '예외-만기연장 허용');

/* 5) 2026.12.31 이전 기준 */
resetForm();
renderWithSeg({ timing: '2026' });
expectText('results', '2026.12.31 이전 계약·접수 기준으로 계산했습니다', '2026-경과조치 배너');
expectText('mini-summary', '2026.12.31 이전 · 종전 기준', '2026-미니 기준');
expectText('mini-summary', '80%', '2026-미니 80%');
expectText('results', '비거주 1주택자 보증 제한 대상 아님', '2026-거주이력 있음 제한 아님');

/* 6) 다주택 */
resetForm();
renderWithSeg({ household: 'multi' });
expectText('results', '다주택자 · 보증 제한 대상', '다주택-배너');
expectText('results', '보증 제한', '다주택-보증 제한');
expectText('mini-summary', '보증 제한', '다주택-미니');
expectNotText('results', '비거주 1주택자 보증 제한 체크', '다주택-제한 카드 숨김');

/* 7) 무주택 */
renderWithSeg({ household: 'none' });
expectText('results', '무주택자는 보증비율이 2026년과 2027년이 같아', '무주택-변동 없음 안내');
expectText('results', '2억 6,667만 원', '무주택-HF 2.6667억');
expectText('results', '비율이 같습니다(수도권·규제지역 80%, 그 외 90%)', '무주택-설명');

/* 8) 1주택 그 외 지역 */
renderWithSeg({ household: 'one', region: 'other' });
expectText('results', '2억 5,000만 원', '1주택 그 외-HF 2027 2.5억');
expectText('results', '90% → 80%', '1주택 그 외-비율 변화');

/* 9) 1주택 수도권: 아파트·수도권 보유, 직계존비속 임대 → 제한 아님 */
resetForm();
renderWithSeg({ tenant: 'family' });
expectText('results', '비거주 1주택자 보증 제한 대상 아님', '가족임대-제한 아님');
expectText('results', '직계존비속에게 임대', '가족임대-사유');
renderWithSeg({ tenant: 'other', ownedType: 'nonapt' });
expectText('results', '비거주 1주택자 보증 제한 대상 아님', '비아파트-제한 아님');

/* 10) 소득·DSR: 8400 / 6000 / 6000 → 2027 6800만 */
resetForm();
setField('income1', 8400); setField('income2', 6000); setField('income3', 6000); setField('ratePct', 4.0);
fire('income1', 'input');
expectText('results', '6,800만 원', 'DSR-2027 인정소득 6,800만');
expectText('results', '소득상승률 +40.0%', 'DSR-상승률');
expectText('results', '9.5%', 'DSR-2026 9.5%');
expectText('results', '11.8%', 'DSR-2027 11.8%');
expectText('results', '+2.2%p', 'DSR-변화 +2.2%p');

/* 11) DSR 40% 초과 */
setField('income1', 1900); setField('income2', 0); setField('income3', 0);
fire('income1', 'input');
expectText('results', 'DSR 40% 초과', 'DSR-초과 배너');
expectText('results', '42.1%', 'DSR-42.1%');

/* 12) 경고: 보증금 상한 초과, 대출 > 보증금 */
resetForm();
setField('deposit', 80000); setField('loan', 80000);
fire('deposit', 'input');
expectText('results', '전세보증금 상한 초과', '경고-보증금 상한');
setField('deposit', 20000); setField('loan', 30000);
fire('deposit', 'input');
expectText('results', '희망 대출금액이 전세보증금을 초과합니다', '경고-대출 초과');

/* 13) "최대 참고한도로 맞추기" 버튼 */
resetForm();
fire('loan-max-btn', 'click');
var loanVal = __elements['loan'].value;
results.push({ ok: loanVal === '20000', label: '최대버튼-1주택 수도권 2억', needle: loanVal });
renderWithSeg({ region: 'other' });
fire('loan-max-btn', 'click');
results.push({ ok: __elements['loan'].value === '25000', label: '최대버튼-1주택 그 외 2.5억', needle: __elements['loan'].value });

/* 14) 금리 0 또는 보증금 0이어도 오류 없이 렌더 */
resetForm();
setField('income1', 6000); setField('ratePct', 0);
fire('ratePct', 'input');
expectText('results', '인정 연소득', '금리 0-소득표 렌더');
expectNotText('results', '예상 DSR', '금리 0-DSR 추정 생략');
resetForm();
setField('deposit', 0); setField('loan', 0);
fire('deposit', 'input');
expectText('mini-summary', '0원', '보증금 0-렌더');

/* 15) 타임라인 선택 강조 */
resetForm();
results.push({ ok: __elements['timeline-2027'].classList['__is-selected'] === true && __elements['timeline-2026'].classList['__is-selected'] === false, label: '타임라인 2027 강조', needle: 'timeline-2027' });
renderWithSeg({ timing: '2026' });
results.push({ ok: __elements['timeline-2026'].classList['__is-selected'] === true && __elements['timeline-2027'].classList['__is-selected'] === false, label: '타임라인 2026 강조', needle: 'timeline-2026' });

/* 16) D-day 텍스트 */
results.push({ ok: /D-\d+|시행 중/.test(initialDday), label: 'D-day 텍스트', needle: initialDday });

var failed = results.filter(function (r) { return !r.ok; });
JSON.stringify({ total: results.length, failed: failed, dday: initialDday });
"""


def main() -> int:
    ctx = quickjs.Context()
    ctx.eval(STUB)
    ctx.eval((ROOT / "calc.js").read_text(encoding="utf-8"))
    ctx.eval((ROOT / "app.js").read_text(encoding="utf-8"))
    raw = ctx.eval(CHECKS_JS)
    summary = json.loads(raw)
    total = summary["total"]
    failed = summary["failed"]
    print(f"UI 스모크 테스트: {total - len(failed)}/{total} 통과 (D-day: {summary['dday']})")
    if failed:
        for f in failed:
            print(f"  ✗ {f['label']} — 찾는 문구: {f['needle']!r}")
        return 1
    print("모든 UI 스모크 테스트 통과 ✓")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
