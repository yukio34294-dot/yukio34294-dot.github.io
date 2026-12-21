/*
 * 2027年 あなただけの開運日・吉方位フィルター — 計算ロジック（純粋関数）
 *
 * 根拠・出典:
 *  - 国立天文台 暦計算室「令和9年(2027) 暦要項」（二十四節気・雑節・朔弦望・国民の祝日）
 *    https://eco.mtk.nao.ac.jp/koyomi/yoko/2027/
 *  - 国立国会図書館「日本の暦」暦注（一粒万倍日・不成就日・三隣亡・天赦日・大明日・母倉日 など）
 *    https://www.ndl.go.jp/koyomi/chapter3/s4.html ほか
 *  - 九星気学の一般的な決まり（本命星・月命星・天中殺・年盤/月盤・吉方位）
 *  - 厄年：神社本庁「厄祓い」等の一般的な表（数え年）
 *
 * このモジュールは DOM に依存しません（ブラウザでは window.KaiunCalc、
 * テストでは quickjs から読み込んで実行します）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.KaiunCalc = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var YEAR = 2027;

  var KYUSEI_NAME = {
    1: '一白水星', 2: '二黒土星', 3: '三碧木星', 4: '四緑木星', 5: '五黄土星',
    6: '六白金星', 7: '七赤金星', 8: '八白土星', 9: '九紫火星'
  };
  var KYUSEI_SHORT = {
    1: '一白', 2: '二黒', 3: '三碧', 4: '四緑', 5: '五黄',
    6: '六白', 7: '七赤', 8: '八白', 9: '九紫'
  };
  var KYUSEI_ELEM = { 1: '水', 2: '土', 3: '木', 4: '木', 5: '土', 6: '金', 7: '金', 8: '土', 9: '火' };
  var KYUSEI_PALACE_2027 = {
    1: '乾宮（北西）', 2: '兌宮（西）', 3: '艮宮（北東）', 4: '離宮（南）', 5: '坎宮（北）',
    6: '坤宮（南西）', 7: '震宮（東）', 8: '巽宮（南東）', 9: '中宮'
  };
  var KYUSEI_YEAR_THEME_2027 = {
    1: '充実', 2: '収穫', 3: '変化（歳破）', 4: '向社会性（暗剣殺）', 5: '停滞（五黄殺）',
    6: '準備', 7: '発展', 8: '最盛', 9: '八方塞がり・見直し'
  };

  var DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  var DIR_NAME = { N: '北', NE: '北東', E: '東', SE: '南東', S: '南', SW: '南西', W: '西', NW: '北西' };
  var OPP = { N: 'S', NE: 'SW', E: 'W', SE: 'NW', S: 'N', SW: 'NE', W: 'E', NW: 'SE' };
  // 五黄中宮の定位盤
  var BASE_PAN = { N: 1, SW: 2, E: 3, SE: 4, C: 5, NW: 6, W: 7, NE: 8, S: 9 };

  // 2027年（九紫火星 中宮）年盤
  var YEAR_CENTER = 9;
  // 2027年の節月ごとの月盤 中宮（1=寅月 … 11=子月, 12=丑月=2027年1月分は2026年の年盤から）
  var MONTH_CENTER_2027 = { 12: 6, 1: 5, 2: 4, 3: 3, 4: 2, 5: 1, 6: 9, 7: 8, 8: 7, 9: 6, 10: 5, 11: 4 };

  // 2027年の共通凶方位
  var YEAR_GOKYO = 'N';   // 五黄殺（北・五黄土星）
  var YEAR_ANKEN = 'S';   // 暗剣殺（南・五黄殺の反対）
  var YEAR_SAIHA = 'NE';  // 歳破（北東・未年の反対＝丑）
  var YEAR_TAISAI = 'SW'; // 太歳（南西・未の方角）参考
  var EHOU_DEG = 345;     // 恵方（北北西・345度）

  // 本命星別・2027年年盤の吉方位（相生の星が回る方位から年盤の凶方位を除いたもの）
  var HONMEI_KIHOU_2027 = {
    1: ['E', 'SW'],
    2: ['SW'],
    3: ['NW'],
    4: ['NW'],
    5: ['E', 'SW'],
    6: ['SE', 'W', 'NW'],
    7: ['SE', 'NW'],
    8: ['E', 'SW'],
    9: ['SE', 'W']
  };

  // 九星の五行関係（相生）
  function isSosho(a, b) {
    var ea = KYUSEI_ELEM[a], eb = KYUSEI_ELEM[b];
    return (ea === '木' && eb === '火') || (ea === '火' && eb === '土') || (ea === '土' && eb === '金') ||
      (ea === '金' && eb === '水') || (ea === '水' && eb === '木');
  }

  // ---------------------------------------------------------------- 暦注ラベル
  var TAG = {
    tensha: { label: '天赦日', good: true },
    ichiryu: { label: '一粒万倍日', good: true },
    daimyo: { label: '大明日', good: true },
    bosou: { label: '母倉日', good: true },
    tora: { label: '寅の日', good: true },
    mi: { label: '巳の日', good: true },
    kibi: { label: '己巳の日', good: true },
    koushi: { label: '甲子の日', good: true },
    kamiyoshi: { label: '神吉日', good: true },
    fujo: { label: '不成就日', good: false },
    sanrin: { label: '三隣亡', good: false },
    jushi: { label: '受死日', good: false },
    jisshi: { label: '十死日', good: false }
  };
  var TAG_ORDER = ['tensha', 'ichiryu', 'daimyo', 'bosou', 'tora', 'mi', 'kibi', 'koushi', 'kamiyoshi',
    'fujo', 'sanrin', 'jushi', 'jisshi'];
  var BAD_TAGS = { fujo: true, sanrin: true, jushi: true, jisshi: true };

  var DOW_JP = ['日', '月', '火', '水', '木', '金', '土'];
  var JUUNISHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var TENCHU_NAME = { 0: '戌亥天中殺', 1: '申酉天中殺', 2: '午未天中殺', 3: '辰巳天中殺', 4: '寅卯天中殺', 5: '子丑天中殺' };
  var TENCHU_ZHI = { 0: [10, 11], 1: [8, 9], 2: [6, 7], 3: [4, 5], 4: [2, 3], 5: [0, 1] };

  // 厄年（数え年・一般的な神社本庁などの表）
  var YAKU = {
    m: { zen: [24, 41, 60], hon: [25, 42, 61], go: [26, 43, 62], daieki: [42] },
    f: { zen: [18, 32, 36, 60], hon: [19, 33, 37, 61], go: [20, 34, 38, 62], daieki: [33] }
  };
  // 2027年の厄年 生まれ年（元日区切り・数え年）
  var YAKU_2027 = {
    m: {
      zen: [{ y: 2004, age: 24 }, { y: 1987, age: 41 }, { y: 1968, age: 60 }],
      hon: [{ y: 2003, age: 25 }, { y: 1986, age: 42, daieki: true }, { y: 1967, age: 61 }],
      go: [{ y: 2002, age: 26 }, { y: 1985, age: 43 }, { y: 1966, age: 62 }]
    },
    f: {
      zen: [{ y: 2010, age: 18 }, { y: 1996, age: 32 }, { y: 1992, age: 36 }, { y: 1968, age: 60 }],
      hon: [{ y: 2009, age: 19 }, { y: 1995, age: 33, daieki: true }, { y: 1991, age: 37 }, { y: 1967, age: 61 }],
      go: [{ y: 2008, age: 20 }, { y: 1994, age: 34 }, { y: 1990, age: 38 }, { y: 1966, age: 62 }]
    }
  };

  // ---------------------------------------------------------------- 用途（10種）
  var PURPOSES = [
    {
      id: 'hikkoshi', label: '引っ越し', icon: '📦', houi: true, sanrinAuto: true, threshold: 50,
      lead: '引っ越しに良い日と、2027年の方位の目安',
      advice: '「一粒万倍日」「天赦日」「大明日（移転に良い）」が重なる日が候補。三隣亡・不成就日は避けるのが一般的です。',
      w: { tensha: 40, ichiryu: 24, daimyo: 14, bosou: 8, tora: 6, mi: 6, kibi: 4, koushi: 2, kamiyoshi: 4, fujo: -35, sanrin: -35, jushi: -16, jisshi: -8 },
      rokuyo: { '大安': 12, '友引': 6, '先勝': 3, '先負': 0, '仏滅': -10, '赤口': -6 },
      tchu: -10, tchuYear: -5, yaku: -4
    },
    {
      id: 'nyuseki', label: '入籍・結婚', icon: '💍', houi: false, sanrinAuto: false, threshold: 50,
      lead: '入籍・結婚式に良い日',
      advice: '「大安」「友引」に「天赦日」「一粒万倍日」「母倉日（婚姻に大吉）」が重なる日が候補。仏滅・赤口・十死日は避けるのが一般的です。',
      w: { tensha: 40, ichiryu: 20, daimyo: 14, bosou: 16, tora: 2, mi: 4, kibi: 2, koushi: 2, kamiyoshi: 4, fujo: -35, sanrin: 0, jushi: -16, jisshi: -12 },
      rokuyo: { '大安': 18, '友引': 12, '先勝': 4, '先負': 0, '仏滅': -20, '赤口': -12 },
      tchu: -10, tchuYear: -4, yaku: -4
    },
    {
      id: 'saifu', label: '財布新調・使い始め', icon: '👛', houi: false, sanrinAuto: false, threshold: 50,
      lead: '財布の新調・おろしに良い日',
      advice: '「一粒万倍日」に「巳の日」「寅の日（金運）」が重なる日が候補。不成就日は避けるのが一般的です。',
      w: { tensha: 38, ichiryu: 28, daimyo: 8, bosou: 4, tora: 14, mi: 14, kibi: 14, koushi: 6, kamiyoshi: 2, fujo: -35, sanrin: 0, jushi: -14, jisshi: -8 },
      rokuyo: { '大安': 10, '友引': 4, '先勝': 4, '先負': 0, '仏滅': -10, '赤口': -6 },
      tchu: -8, tchuYear: -2, yaku: -2
    },
    {
      id: 'kouza', label: '口座開設・資産運用', icon: '🏦', houi: false, sanrinAuto: false, threshold: 50,
      lead: '口座開設・資産運用のスタートに良い日',
      advice: '「一粒万倍日」「巳の日」「己巳の日（金運に良いとされる）」が重なる日が候補。不成就日は避けるのが一般的です。',
      w: { tensha: 38, ichiryu: 24, daimyo: 8, bosou: 4, tora: 14, mi: 12, kibi: 18, koushi: 8, kamiyoshi: 2, fujo: -35, sanrin: 0, jushi: -14, jisshi: -8 },
      rokuyo: { '大安': 12, '友引': 4, '先勝': 4, '先負': 0, '仏滅': -10, '赤口': -8 },
      tchu: -8, tchuYear: -2, yaku: -2
    },
    {
      id: 'nosha', label: '納車', icon: '🚗', houi: false, sanrinAuto: true, threshold: 50,
      lead: '納車に良い日',
      advice: '「大安」「友引」に「一粒万倍日」「天赦日」「巳の日・寅の日」が重なる日が候補。三隣亡・仏滅・赤口は避けるのが一般的です。',
      w: { tensha: 40, ichiryu: 22, daimyo: 10, bosou: 6, tora: 8, mi: 8, kibi: 6, koushi: 2, kamiyoshi: 4, fujo: -35, sanrin: -35, jushi: -16, jisshi: -8 },
      rokuyo: { '大安': 16, '友引': 10, '先勝': 4, '先負': 0, '仏滅': -14, '赤口': -10 },
      tchu: -10, tchuYear: -3, yaku: -2
    },
    {
      id: 'kaigyou', label: '開業・独立', icon: '🏪', houi: false, sanrinAuto: false, threshold: 50,
      lead: '開業・独立に良い日',
      advice: '「天赦日」「一粒万倍日」「大明日」「母倉日」が重なる日が候補。不成就日・仏滅は避けるのが一般的です。',
      w: { tensha: 40, ichiryu: 24, daimyo: 16, bosou: 10, tora: 8, mi: 8, kibi: 10, koushi: 6, kamiyoshi: 4, fujo: -35, sanrin: 0, jushi: -16, jisshi: -10 },
      rokuyo: { '大安': 12, '友引': 4, '先勝': 6, '先負': 0, '仏滅': -14, '赤口': -8 },
      tchu: -10, tchuYear: -5, yaku: -4
    },
    {
      id: 'takarakuji', label: '宝くじ', icon: '🎫', houi: false, sanrinAuto: false, threshold: 50,
      lead: '宝くじ購入に良い日',
      advice: '「一粒万倍日」「天赦日」「己巳の日」「寅の日・巳の日」が重なる日が候補。午前中が吉とされる「先勝」も相性が良いとされます。',
      w: { tensha: 40, ichiryu: 24, daimyo: 8, bosou: 4, tora: 16, mi: 14, kibi: 22, koushi: 8, kamiyoshi: 2, fujo: -35, sanrin: 0, jushi: -14, jisshi: -8 },
      rokuyo: { '大安': 12, '友引': 4, '先勝': 5, '先負': 0, '仏滅': -14, '赤口': -10 },
      tchu: -8, tchuYear: -2, yaku: -2
    },
    {
      id: 'ryokou', label: '旅行', icon: '🧳', houi: true, sanrinAuto: false, threshold: 50,
      lead: '旅行・おでかけに良い日と吉方位',
      advice: '「大安」「一粒万倍日」「寅の日（旅立ちに良い）」「大明日」が重なる日が候補。行き先の方角が吉方位だとさらによいとされます。',
      w: { tensha: 32, ichiryu: 18, daimyo: 12, bosou: 6, tora: 12, mi: 8, kibi: 4, koushi: 4, kamiyoshi: 4, fujo: -35, sanrin: 0, jushi: -18, jisshi: -12 },
      rokuyo: { '大安': 14, '友引': 8, '先勝': 6, '先負': 0, '仏滅': -12, '赤口': -10 },
      tchu: -10, tchuYear: -3, yaku: -2
    },
    {
      id: 'jinja', label: '神社参拝', icon: '⛩️', houi: false, sanrinAuto: false, threshold: 50,
      lead: '神社参拝に良い日',
      advice: '「天赦日」「大安」「先勝（午前中が吉）」「神吉日」が重なる日が候補。一粒万倍日や巳の日も縁起が良いとされます。',
      w: { tensha: 36, ichiryu: 14, daimyo: 8, bosou: 6, tora: 10, mi: 10, kibi: 6, koushi: 6, kamiyoshi: 18, fujo: -32, sanrin: 0, jushi: -14, jisshi: -10 },
      rokuyo: { '大安': 14, '友引': 8, '先勝': 10, '先負': 0, '仏滅': -14, '赤口': -10 },
      tchu: -8, tchuYear: -2, yaku: -2
    },
    {
      id: 'sougou', label: '総合', icon: '🔮', houi: false, sanrinAuto: false, threshold: 50,
      lead: '2027年の総合ランキング',
      advice: '「天赦日」「一粒万倍日」をはじめ、大明日・母倉日・寅の日・巳の日などの吉日が多く重なる日を上位に表示します。',
      w: { tensha: 40, ichiryu: 22, daimyo: 12, bosou: 8, tora: 6, mi: 6, kibi: 10, koushi: 6, kamiyoshi: 4, fujo: -32, sanrin: 0, jushi: -14, jisshi: -8 },
      rokuyo: { '大安': 12, '友引': 5, '先勝': 4, '先負': 0, '仏滅': -10, '赤口': -6 },
      tchu: -8, tchuYear: -3, yaku: -2
    }
  ];

  function getPurpose(id) {
    for (var i = 0; i < PURPOSES.length; i++) if (PURPOSES[i].id === id) return PURPOSES[i];
    return PURPOSES[PURPOSES.length - 1];
  }

  var EX_KEYS = ['f', 's', 'b', 'k', 'j', 't'];
  var EX_LABEL = {
    f: '不成就日を除外', s: '三隣亡を除外', b: '仏滅を除外',
    k: '赤口を除外', j: '受死日・十死日を除外', t: '天中殺の日を除外'
  };
  var EX_FLAG = { f: 'fujo', s: 'sanrin', b: 'butsumetsu', k: 'shakko', j: 'jushi', t: 'tchu' };

  function defaultExclusions(purposeId) {
    var p = getPurpose(purposeId);
    return { f: true, s: !!p.sanrinAuto, b: false, k: false, j: false, t: false };
  }

  // ---------------------------------------------------------------- 九星気学
  function panStars(center) {
    var out = { C: center };
    var shift = center - 5;
    for (var i = 0; i < DIRS.length; i++) {
      var k = DIRS[i];
      out[k] = (((BASE_PAN[k] - 1 + shift) % 9) + 9) % 9 + 1;
    }
    return out;
  }

  function monthPan(setsuIdx) {
    return panStars(MONTH_CENTER_2027[setsuIdx]);
  }

  function gokyoAnkenOfPan(pan) {
    var g = null;
    for (var i = 0; i < DIRS.length; i++) if (pan[DIRS[i]] === 5) g = DIRS[i];
    return { gokyo: g, anken: g ? OPP[g] : null };
  }

  // 本命星（立春区切り）
  function honmeiNumber(kyuseiYear) {
    var r = kyuseiYear % 9;
    var n = (11 - r) % 9;
    return n === 0 ? 9 : n;
  }

  function yearGanzhiIndex(kyuseiYear) {
    return (((kyuseiYear - 1984) % 60) + 60) % 60;
  }

  function parseISO(s) {
    if (typeof s !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return { y: y, m: mo, d: d };
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function isoOf(y, m, d) { return y + '-' + pad2(m) + '-' + pad2(d); }

  // data.risshun[y] = 'YYYY-MM-DD'（立春の日付）
  function risshunDate(data, y) {
    var s = data.risshun[String(y)];
    if (!s) return null;
    return s;
  }

  function getsumeiNumber(honmei, m) {
    var base;
    var g = honmei % 3;
    if (g === 1) base = 19;        // 一白・四緑・七赤
    else if (g === 2) base = 13;   // 二黒・五黄・八白
    else base = 16;                // 三碧・六白・九紫
    var v = base - m;
    while (v <= 0) v += 9;
    while (v > 9) v -= 9;
    return v;
  }

  // 生年月日の節月（月命星用の月番号 m: 2=寅月 … 12=子月, 13=丑月）
  function setsuMonthOfBirth(data, birth) {
    var tbl = data.setsuTable[String(birth.y)];
    if (!tbl) return null;
    var mmdd = birth.m * 100 + birth.d;
    var a = function (i) { return parseInt(tbl[i], 10); };
    // tbl: [大雪(前年), 小寒, 立春, 啓蟄, 清明, 立夏, 芒種, 小暑, 立秋, 白露, 寒露, 立冬, 大雪]
    if (mmdd < a(1)) return { m: 12, name: '子月', index: 11 };        // 1/1〜小寒前（前年大雪〜）
    if (mmdd < a(2)) return { m: 13, name: '丑月', index: 12 };        // 小寒〜立春前
    for (var i = 2; i <= 12; i++) {
      if (i === 12 || mmdd < a(i + 1)) {
        return { m: i, name: ['', '', '寅月', '卯月', '辰月', '巳月', '午月', '未月', '申月', '酉月', '戌月', '亥月', '子月'][i], index: i - 1 };
      }
    }
    return null;
  }

  // 天中殺（生年干支の旬空）
  function tenchusatsuOf(kyuseiYear) {
    var idx = yearGanzhiIndex(kyuseiYear);
    var xun = Math.floor(idx / 10);
    var zhi = TENCHU_ZHI[xun];
    var years = [];
    for (var y = 2020; y <= 2045; y++) {
      var b = (((y - 1984) % 60) + 60) % 60 % 12;
      if (b === zhi[0] || b === zhi[1]) years.push(y);
    }
    var in2027 = years.indexOf(2027) >= 0;
    var period = [];
    for (var k = 0; k < years.length; k++) {
      if (years[k] === 2027 || years[k] + 1 === 2027) period.push(years[k]);
    }
    return {
      name: TENCHU_NAME[xun], xun: xun, zhi: zhi,
      zhiNames: [JUUNISHI[zhi[0]], JUUNISHI[zhi[1]]],
      years: years, in2027: in2027, period2026_2027: period
    };
  }

  // 厄年
  function yakuLevel(age, gender) {
    if (gender !== 'm' && gender !== 'f') return null;
    var t = YAKU[gender];
    if (t.hon.indexOf(age) >= 0) return { level: '本厄', daieki: t.daieki.indexOf(age) >= 0, age: age };
    if (t.zen.indexOf(age) >= 0) return { level: '前厄', daieki: false, age: age };
    if (t.go.indexOf(age) >= 0) return { level: '後厄', daieki: false, age: age };
    return null;
  }

  // ---------------------------------------------------------------- プロフィール
  function calcProfile(data, birthISO, gender) {
    var b = parseISO(birthISO);
    if (!b || b.y < 1920 || b.y > 2027) return null;
    var g = (gender === 'm' || gender === 'f') ? gender : 'n';
    var rs = risshunDate(data, b.y);
    var bISO = isoOf(b.y, b.m, b.d);
    var kyuseiYear = bISO < rs ? b.y - 1 : b.y;
    var honmei = honmeiNumber(kyuseiYear);
    var setsu = setsuMonthOfBirth(data, b);
    var getsumei = getsumeiNumber(honmei, setsu.m);
    var tenchu = tenchusatsuOf(kyuseiYear);
    var age = YEAR - b.y + 1; // 数え年（元日区切り）
    var yaku = yakuLevel(age, g);
    // 立春区切り（1/1〜立春前生まれは前年扱い）
    var rsMMDD = parseInt(rs.slice(5, 7), 10) * 100 + parseInt(rs.slice(8, 10), 10);
    var mmdd = b.m * 100 + b.d;
    var altAge = mmdd < rsMMDD ? age + 1 : age;
    var altYaku = yakuLevel(altAge, g);
    var altDiffers = !!((yaku && yaku.level) !== (altYaku && altYaku.level)) || ((yaku && yaku.level) && (altYaku && altYaku.level) && yaku.level !== altYaku.level);
    var happo = honmei === YEAR_CENTER;

    var kihou = HONMEI_KIHOU_2027[honmei].slice();
    var yearPan = panStars(YEAR_CENTER);
    var honmeiSatsu = null;
    for (var i = 0; i < DIRS.length; i++) if (yearPan[DIRS[i]] === honmei) honmeiSatsu = DIRS[i];
    var honmeiTeki = honmeiSatsu ? OPP[honmeiSatsu] : null;

    var kyouSet = {};
    kyouSet[YEAR_GOKYO] = '五黄殺';
    kyouSet[YEAR_ANKEN] = '暗剣殺';
    kyouSet[YEAR_SAIHA] = '歳破';
    if (honmeiSatsu) kyouSet[honmeiSatsu] = (kyouSet[honmeiSatsu] ? kyouSet[honmeiSatsu] + '・' : '') + '本命殺';
    if (honmeiTeki) kyouSet[honmeiTeki] = (kyouSet[honmeiTeki] ? kyouSet[honmeiTeki] + '・' : '') + '本命的殺';

    // 吉方位のうち共通凶方位を除いた実質の吉方位
    var kihouFinal = [];
    for (var j = 0; j < kihou.length; j++) if (!kyouSet[kihou[j]]) kihouFinal.push(kihou[j]);

    var kyouList = [];
    for (var d = 0; d < DIRS.length; d++) {
      if (kyouSet[DIRS[d]]) kyouList.push({ dir: DIRS[d], name: DIR_NAME[DIRS[d]], reason: kyouSet[DIRS[d]] });
    }

    return {
      birth: bISO,
      birthY: b.y, birthM: b.m, birthD: b.d,
      gender: g, genderLabel: g === 'm' ? '男性' : (g === 'f' ? '女性' : '未回答'),
      kyuseiYear: kyuseiYear,
      risshun: rs,
      risshunBoundaryNote: bISO === rs,
      honmei: honmei, honmeiName: KYUSEI_NAME[honmei],
      getsumei: getsumei, getsumeiName: KYUSEI_NAME[getsumei],
      setsuMonth: setsu.name, setsuMonthM: setsu.m,
      tenchu: tenchu,
      age: age, yaku: yaku, altAge: altAge, altYaku: altYaku, altDiffers: altDiffers,
      happo: happo,
      palace2027: KYUSEI_PALACE_2027[honmei],
      theme2027: KYUSEI_YEAR_THEME_2027[honmei],
      kihou: kihou, kihouFinal: kihouFinal,
      kihouNames: kihou.map(function (x) { return DIR_NAME[x]; }),
      kihouFinalNames: kihouFinal.map(function (x) { return DIR_NAME[x]; }),
      kyouList: kyouList
    };
  }

  // 2027年の共通情報（方位など）
  function yearInfo() {
    var yp = panStars(YEAR_CENTER);
    var mp = {};
    for (var s = 1; s <= 12; s++) { var p = monthPan(s); var g = gokyoAnkenOfPan(p); mp[s] = { center: MONTH_CENTER_2027[s], pan: p, gokyo: g.gokyo, anken: g.anken }; }
    return {
      center: YEAR_CENTER, pan: yp,
      gokyo: YEAR_GOKYO, anken: YEAR_ANKEN, saiha: YEAR_SAIHA, taisai: YEAR_TAISAI,
      ehouDeg: EHOU_DEG, ehouName: '北北西（345°）',
      monthPan: mp
    };
  }

  // 月盤も含めた「その月に避けたい方位」
  function monthKyouInfo(setsuIdx) {
    var g = gokyoAnkenOfPan(monthPan(setsuIdx));
    return {
      gokyo: g.gokyo, gokyoName: g.gokyo ? DIR_NAME[g.gokyo] : null,
      anken: g.anken, ankenName: g.anken ? DIR_NAME[g.anken] : null
    };
  }

  // 本命星から見た、その月の月盤の吉方位（相生の星が回り、五黄殺・暗剣殺でない方位）
  function monthKihou(honmei, setsuIdx) {
    var pan = monthPan(setsuIdx);
    var g = gokyoAnkenOfPan(pan);
    var out = [];
    for (var i = 0; i < DIRS.length; i++) {
      var d = DIRS[i];
      if (d === g.gokyo || d === g.anken) continue;
      if (isSosho(honmei, pan[d]) || isSosho(pan[d], honmei) || pan[d] === honmei) out.push(d);
    }
    return out;
  }

  // ---------------------------------------------------------------- スコアリング
  function has(arr, v) { return arr.indexOf(v) >= 0; }

  function zhiOfDay(day) {
    // day.gz は文字列「甲子」など。十二支は2文字目
    var idx = JUUNISHI.indexOf(day.gz.charAt(1));
    return idx >= 0 ? idx : 0;
  }

  function evaluateDay(data, day, profile, purpose, ex) {
    var w = purpose.w;
    var plus = [], minus = [], bad = [];
    var score = 20;
    var i, f, wv;
    for (i = 0; i < TAG_ORDER.length; i++) {
      f = TAG_ORDER[i];
      if (has(day.f, f)) {
        wv = w[f] || 0;
        if (wv > 0) { plus.push({ key: f, label: TAG[f].label, pts: wv }); score += wv; }
        else if (wv < 0) { minus.push({ key: f, label: TAG[f].label, pts: wv }); score += wv; }
      }
    }
    var rw = purpose.rokuyo[day.rokuyo] || 0;
    if (rw > 0) { plus.push({ key: 'rokuyo', label: '六曜・' + day.rokuyo, pts: rw }); score += rw; }
    else if (rw < 0) { minus.push({ key: 'rokuyo', label: '六曜・' + day.rokuyo, pts: rw }); score += rw; }

    var zhi = zhiOfDay(day);
    var tchuDay = false;
    if (profile) {
      if (has(profile.tenchu.zhi, zhi)) {
        tchuDay = true;
        minus.push({ key: 'tchu_day', label: '天中殺の日（' + JUUNISHI[zhi] + '）', pts: purpose.tchu });
        score += purpose.tchu;
      }
      if (profile.tenchu.in2027) {
        minus.push({ key: 'tchu_year', label: '天中殺の年（2027年）', pts: purpose.tchuYear });
        score += purpose.tchuYear;
      }
      if (profile.yaku && profile.yaku.level === '本厄') {
        minus.push({ key: 'yaku', label: '本厄の年（数え' + profile.yaku.age + '歳）', pts: purpose.yaku });
        score += purpose.yaku;
      }
    }
    if (score < 0) score = 0;
    if (score > 100) score = 100;
    score = Math.round(score);

    // 除外判定
    var exReasons = [];
    if (ex.f && has(day.f, 'fujo')) exReasons.push({ key: 'f', label: '不成就日', flag: 'fujo' });
    if (ex.s && has(day.f, 'sanrin')) exReasons.push({ key: 's', label: '三隣亡', flag: 'sanrin' });
    if (ex.b && day.rokuyo === '仏滅') exReasons.push({ key: 'b', label: '仏滅', flag: 'butsumetsu' });
    if (ex.k && day.rokuyo === '赤口') exReasons.push({ key: 'k', label: '赤口', flag: 'shakko' });
    if (ex.j && (has(day.f, 'jushi') || has(day.f, 'jisshi'))) {
      var nm = [];
      if (has(day.f, 'jushi')) nm.push('受死日');
      if (has(day.f, 'jisshi')) nm.push('十死日');
      exReasons.push({ key: 'j', label: nm.join('・'), flag: 'jushi' });
    }
    if (ex.t && tchuDay) exReasons.push({ key: 't', label: '天中殺の日', flag: 'tchu' });

    // 表示バッジ（relevant=false はその用途では減点対象外の参考タグ）
    var badges = [];
    for (i = 0; i < TAG_ORDER.length; i++) {
      f = TAG_ORDER[i];
      if (has(day.f, f)) badges.push({ key: f, label: TAG[f].label, good: !BAD_TAGS[f], relevant: (w[f] || 0) !== 0 });
    }
    if (tchuDay) badges.push({ key: 'tchu_day', label: '天中殺の日', good: false, relevant: purpose.tchu !== 0 });
    if (profile && profile.tenchu.in2027) badges.push({ key: 'tchu_year', label: '天中殺の年', good: false, relevant: purpose.tchuYear !== 0 });
    if (profile && profile.yaku && profile.yaku.level) badges.push({ key: 'yaku', label: (profile.yaku.daieki ? '大厄' : profile.yaku.level) + '（数え' + profile.yaku.age + '歳）', good: false, relevant: purpose.yaku !== 0 });

    return {
      date: day.date, dow: day.dow, dowLabel: DOW_JP[day.dow], gz: day.gz, rokuyo: day.rokuyo,
      lm: day.lm, ld: day.ld, setsu: day.s, flags: day.f.slice(),
      setsuiri: day.n && day.n.setsuiri ? day.n.setsuiri : null,
      holiday: day.h || null,
      score: score, excluded: exReasons.length > 0, exReasons: exReasons,
      plus: plus, minus: minus, badges: badges, tchuDay: tchuDay, zhi: zhi
    };
  }

  function badgeSummary(item) {
    var out = [];
    for (var i = 0; i < item.badges.length; i++) if (item.badges[i].good) out.push(item.badges[i].label);
    return out;
  }

  function buildComment(item, purpose, profile, data) {
    var good = badgeSummary(item);
    var lines = [];
    if (good.length >= 1) {
      lines.push(good.join('・') + (item.rokuyo === '大安' || item.rokuyo === '友引' || item.rokuyo === '先勝' ? '・' + item.rokuyo : '') + 'が重なる日です。');
    } else {
      lines.push('六曜は' + item.rokuyo + '、目立った吉日の重なりは少ない日です。');
    }
    if (purpose.houi && profile) {
      var mk = monthKyouInfo(item.setsu);
      var mpart = '';
      if (mk.gokyo) mpart = '月盤：五黄殺 ' + mk.gokyoName + '・暗剣殺 ' + mk.ankenName;
      else mpart = '月盤：五黄殺・暗剣殺なし（五黄が中宮）';
      var kyoShort = profile.kyouList.map(function (x) { return x.name; }).join('・');
      var kyoReasons = [];
      for (var q = 0; q < profile.kyouList.length; q++) {
        var pr = profile.kyouList[q].reason.split('・');
        for (var z = 0; z < pr.length; z++) if (!has(kyoReasons, pr[z])) kyoReasons.push(pr[z]);
      }
      lines.push('吉方位：' + (profile.kihouFinalNames.length ? profile.kihouFinalNames.join('・') : '年盤の吉方位なし（八方塞がり）') +
        ' ／ 避けたい方位：' + kyoShort + '（' + kyoReasons.join('・') + '）。' + mpart + '。');
      if (profile.happo) lines.push('2027年は八方塞がり（九紫火星中宮）の年。大きな引っ越しは控えめにし、方位除けを検討するのも一案とされます。');
    } else if (purpose.houi && !profile) {
      lines.push('共通の避けたい方位：北（五黄殺）・南（暗剣殺）・北東（歳破）。生年月日を入力すると、本命星ごとの吉方位も表示します。');
    }
    if (item.setsuiri) lines.push('この日は' + item.setsuiri + 'の節入り日です。');
    return lines;
  }

  function sukuyoLabel(day) {
    return day.rokuyo;
  }

  // 全件評価 + ランキング
  function analyze(data, profile, purposeId, exclusions, month) {
    var purpose = getPurpose(purposeId);
    var ex = exclusions || defaultExclusions(purpose.id);
    var items = [];
    var days = data.days;
    for (var i = 0; i < days.length; i++) {
      var day = days[i];
      var it = evaluateDay(data, day, profile, purpose, ex);
      it.purpose = purpose.id;
      it.comment = buildComment(it, purpose, profile, data);
      items.push(it);
    }
    var inMonth = function (it) { return !month || parseInt(it.date.slice(5, 7), 10) === month; };
    var pool = items.filter(function (it) { return inMonth(it) && !it.excluded; });
    var excludedPool = items.filter(function (it) { return inMonth(it) && it.excluded; });
    var sorted = pool.slice().sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0);
    });
    var recommended = pool.filter(function (it) { return it.score >= purpose.threshold; }).sort(function (a, b) {
      return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0);
    });
    var byMonth = [];
    for (var m = 1; m <= 12; m++) {
      var cnt = 0;
      for (var k = 0; k < items.length; k++) {
        if (parseInt(items[k].date.slice(5, 7), 10) === m && !items[k].excluded && items[k].score >= purpose.threshold) cnt++;
      }
      byMonth.push(cnt);
    }
    return {
      purpose: purpose, month: month || 0, exclusions: ex, items: items,
      top5: sorted.slice(0, 5),
      recommended: recommended,
      excluded: excludedPool,
      byMonth: byMonth,
      counts: { total: items.length, recommended: recommended.length, excluded: excludedPool.length, candidates: pool.length }
    };
  }

  // ---------------------------------------------------------------- ICS
  function icsEscape(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  // RFC 5545: 75オクテット超は CRLF + 空白 で折り返す（UTF-8のバイト数で数える）
  function foldLine(line) {
    var out = [];
    var cur = '';
    var curBytes = 0;
    var maxFirst = 75;
    var first = true;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      // サロゲートペア対応
      var code = line.charCodeAt(i);
      if (code >= 0xD800 && code <= 0xDBFF && i + 1 < line.length) { ch += line.charAt(i + 1); i++; }
      var bytes = utf8Len(ch);
      var limit = first ? maxFirst : 74; // 継続行は先頭の空白1バイト分を差し引く
      if (curBytes + bytes > limit) {
        out.push(cur);
        cur = ' ' + ch;
        curBytes = 1 + bytes;
        first = false;
      } else {
        cur += ch;
        curBytes += bytes;
      }
    }
    out.push(cur);
    return out.join('\r\n');
  }
  function utf8Len(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) n += 1;
      else if (c < 0x800) n += 2;
      else if (c >= 0xD800 && c <= 0xDBFF) { n += 4; i++; }
      else n += 3;
    }
    return n;
  }
  function addDaysISO(iso, n) {
    var p = parseISO(iso);
    var dt = new Date(Date.UTC(p.y, p.m - 1, p.d + n));
    return dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1) + '-' + pad2(dt.getUTCDate());
  }

  function buildICS(data, profile, purposeId, exclusions, month, options) {
    var res = analyze(data, profile, purposeId, exclusions, month);
    var purpose = res.purpose;
    var lines = [];
    lines.push('BEGIN:VCALENDAR');
    lines.push('VERSION:2.0');
    lines.push('PRODID:-//jp-kaiun-2027//Kaiun Filter 2027//JA');
    lines.push('CALSCALE:GREGORIAN');
    lines.push('METHOD:PUBLISH');
    lines.push('X-WR-CALNAME:' + icsEscape('2027年 開運日（' + purpose.label + '）'));
    lines.push('X-WR-TIMEZONE:Asia/Tokyo');
    for (var i = 0; i < res.recommended.length; i++) {
      var it = res.recommended[i];
      var ymd = it.date.replace(/-/g, '');
      var nextYmd = addDaysISO(it.date, 1).replace(/-/g, '');
      var good = badgeSummary(it);
      var title = '【開運日】' + purpose.label + '：' + (good.length ? good.join('・') : it.rokuyo);
      var desc = it.date + '（' + it.dowLabel + '）' + it.gz + 'の日・六曜' + it.rokuyo +
        '／スコア' + it.score + '／' + (good.length ? good.join('・') : '吉日の重なり少') + '\r\n' +
        it.comment.join(' ') + '\r\n' +
        '※暦注・九星気学の一般的な目安（エンタメ・参考情報）です。';
      lines.push('BEGIN:VEVENT');
      lines.push('UID:kaiun-2027-' + ymd + '-' + purpose.id + '@yukio34294-dot.github.io');
      lines.push('DTSTAMP:20270101T000000Z');
      lines.push('DTSTART;VALUE=DATE:' + ymd);
      lines.push('DTEND;VALUE=DATE:' + nextYmd);
      lines.push('SUMMARY:' + icsEscape(title));
      lines.push('DESCRIPTION:' + icsEscape(desc));
      lines.push('TRANSP:TRANSPARENT');
      lines.push('END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    var out = [];
    for (var j = 0; j < lines.length; j++) out.push(foldLine(lines[j]));
    return out.join('\r\n') + '\r\n';
  }

  // ---------------------------------------------------------------- URL ハッシュ
  function exToCode(ex) {
    var s = '';
    for (var i = 0; i < EX_KEYS.length; i++) if (ex && ex[EX_KEYS[i]]) s += EX_KEYS[i];
    return s;
  }
  function exFromCode(code) {
    var ex = { f: false, s: false, b: false, k: false, j: false, t: false };
    for (var i = 0; i < EX_KEYS.length; i++) if (code.indexOf(EX_KEYS[i]) >= 0) ex[EX_KEYS[i]] = true;
    return ex;
  }

  function encodeState(st) {
    var parts = [];
    if (st && st.birth) parts.push('b=' + String(st.birth).replace(/-/g, ''));
    parts.push('g=' + ((st && (st.gender === 'm' || st.gender === 'f')) ? st.gender : 'n'));
    parts.push('p=' + ((st && getPurpose(st.purpose).id) || 'sougou'));
    parts.push('mo=' + (st && st.month ? (st.month | 0) : 0));
    parts.push('ex=' + exToCode(st && st.ex ? st.ex : defaultExclusions((st && st.purpose) || 'sougou')));
    return '#' + parts.join('&');
  }

  function parseHash(hash) {
    if (!hash) return null;
    var h = String(hash);
    if (h.charAt(0) === '#') h = h.slice(1);
    if (!h) return null;
    var kv = {};
    var recognized = 0;
    var seg = h.split('&');
    for (var i = 0; i < seg.length; i++) {
      var p = seg[i].split('=');
      if (p.length !== 2) continue;
      kv[p[0]] = decodeURIComponent(p[1]);
      if (p[0] === 'b' || p[0] === 'g' || p[0] === 'p' || p[0] === 'mo' || p[0] === 'ex') recognized++;
    }
    if (recognized === 0) return null; // ページ内アンカー（#tool など）は状態ハッシュではない
    var st = { birth: null, gender: 'n', purpose: 'sougou', month: 0, ex: null };
    if (kv.b && /^\d{8}$/.test(kv.b)) {
      var y = +kv.b.slice(0, 4), m = +kv.b.slice(4, 6), d = +kv.b.slice(6, 8);
      var iso = y + '-' + pad2(m) + '-' + pad2(d);
      var pp = parseISO(iso);
      if (pp && pp.y >= 1920 && pp.y <= 2027) st.birth = iso;
    }
    if (kv.g === 'm' || kv.g === 'f' || kv.g === 'n') st.gender = kv.g;
    if (kv.p) {
      for (var k = 0; k < PURPOSES.length; k++) if (PURPOSES[k].id === kv.p) st.purpose = kv.p;
    }
    if (kv.mo && /^\d{1,2}$/.test(kv.mo)) {
      var mo = +kv.mo;
      if (mo >= 0 && mo <= 12) st.month = mo;
    }
    if (typeof kv.ex === 'string') st.ex = exFromCode(kv.ex);
    else st.ex = defaultExclusions(st.purpose);
    return st;
  }

  // ---------------------------------------------------------------- export
  return {
    YEAR: YEAR,
    KYUSEI_NAME: KYUSEI_NAME, KYUSEI_SHORT: KYUSEI_SHORT, KYUSEI_ELEM: KYUSEI_ELEM,
    KYUSEI_PALACE_2027: KYUSEI_PALACE_2027, KYUSEI_YEAR_THEME_2027: KYUSEI_YEAR_THEME_2027,
    DIRS: DIRS, DIR_NAME: DIR_NAME, OPP: OPP,
    YEAR_CENTER: YEAR_CENTER, MONTH_CENTER_2027: MONTH_CENTER_2027,
    YEAR_GOKYO: YEAR_GOKYO, YEAR_ANKEN: YEAR_ANKEN, YEAR_SAIHA: YEAR_SAIHA, YEAR_TAISAI: YEAR_TAISAI,
    EHOU_DEG: EHOU_DEG, HONMEI_KIHOU_2027: HONMEI_KIHOU_2027,
    TAG: TAG, TAG_ORDER: TAG_ORDER, DOW_JP: DOW_JP, JUUNISHI: JUUNISHI,
    TENCHU_NAME: TENCHU_NAME, TENCHU_ZHI: TENCHU_ZHI, YAKU: YAKU, YAKU_2027: YAKU_2027,
    PURPOSES: PURPOSES, getPurpose: getPurpose,
    EX_KEYS: EX_KEYS, EX_LABEL: EX_LABEL, EX_FLAG: EX_FLAG,
    defaultExclusions: defaultExclusions,
    panStars: panStars, monthPan: monthPan, gokyoAnkenOfPan: gokyoAnkenOfPan,
    honmeiNumber: honmeiNumber, getsumeiNumber: getsumeiNumber, yearGanzhiIndex: yearGanzhiIndex,
    setsuMonthOfBirth: setsuMonthOfBirth, tenchusatsuOf: tenchusatsuOf, yakuLevel: yakuLevel,
    calcProfile: calcProfile, yearInfo: yearInfo, monthKyouInfo: monthKyouInfo, monthKihou: monthKihou,
    evaluateDay: evaluateDay, analyze: analyze, buildComment: buildComment, badgeSummary: badgeSummary,
    buildICS: buildICS, icsEscape: icsEscape, foldLine: foldLine, utf8Len: utf8Len, addDaysISO: addDaysISO,
    encodeState: encodeState, parseHash: parseHash, exToCode: exToCode, exFromCode: exFromCode,
    zhiOfDay: zhiOfDay, parseISO: parseISO, isoOf: isoOf
  };
});
