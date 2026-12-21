# -*- coding: utf-8 -*-
"""quickjs 上で data.js + calc.js を読み込み、JSON で結果をやり取りするテスト用ヘルパ。"""
import json
import pathlib
import quickjs

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA_JS = ROOT / "data.js"
CALC_JS = ROOT / "calc.js"

_PRELUDE = r"""
var window = globalThis;
var __out = [];
"""


class Calc(object):
    def __init__(self):
        self.ctx = quickjs.Context()
        self.ctx.eval("var window = globalThis;")
        self.ctx.eval(DATA_JS.read_text(encoding="utf-8"))
        self.ctx.eval(CALC_JS.read_text(encoding="utf-8"))
        self.ctx.eval("var DATA = window.KAIUN_DATA; var C = window.KaiunCalc;")

    def call(self, expr):
        """JS 式を評価して JSON として返す。"""
        code = "JSON.stringify((" + expr + "))"
        raw = self.ctx.eval(code)
        return json.loads(raw) if raw is not None else None

    def eval(self, code):
        return self.ctx.eval(code)

    def analyze(self, birth=None, gender="n", purpose="sougou", ex=None, month=0):
        birth_js = "null" if birth is None else json.dumps(birth)
        ex_js = "null" if ex is None else json.dumps(ex)
        return self.call(
            "(function(){var p=C.calcProfile(DATA,%s,%s);var ex=%s;if(!ex){ex=C.defaultExclusions(%s);}return C.analyze(DATA,p,%s,ex,%d);})()"
            % (birth_js, json.dumps(gender), ex_js, json.dumps(purpose), json.dumps(purpose), month)
        )

    def profile(self, birth, gender="n"):
        return self.call("C.calcProfile(DATA,%s,%s)" % (json.dumps(birth), json.dumps(gender)))
