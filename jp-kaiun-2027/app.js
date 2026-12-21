/*
 * 2027年 あなただけの開運日・吉方位フィルター — 画面（DOM）制御
 */
(function () {
  'use strict';

  var DATA = window.KAIUN_DATA;
  var C = window.KaiunCalc;
  if (!DATA || !C) return;

  var state = {
    birth: null,
    gender: 'n',
    purpose: 'sougou',
    month: 0,
    ex: C.defaultExclusions('sougou')
  };
  var profile = null;
  var lastResult = null;
  var CARD_URL = 'https://yukio34294-dot.github.io/jp-kaiun-2027/';

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function eraLabel(y) {
    if (y >= 2019) return '令和' + (y - 2018) + '年';
    if (y === 1989) return '平成元年';
    if (y >= 1989) return '平成' + (y - 1988) + '年';
    if (y === 1926) return '昭和元年';
    return '昭和' + (y - 1925) + '年';
  }

  function daysInMonth(y, m) {
    if (!y || !m) return 31;
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }

  // ------------------------------------------------------------ セレクト初期化
  function initSelects() {
    var ys = $('birth-year'), ms = $('birth-month'), ds = $('birth-day');
    var html = '<option value="">----</option>';
    for (var y = 1920; y <= 2027; y++) html += '<option value="' + y + '">' + y + '年（' + eraLabel(y) + '）</option>';
    ys.innerHTML = html;
    html = '<option value="">--</option>';
    for (var m = 1; m <= 12; m++) html += '<option value="' + m + '">' + m + '月</option>';
    ms.innerHTML = html;
    updateDayOptions();
    ys.addEventListener('change', function () { updateDayOptions(); });
    ms.addEventListener('change', function () { updateDayOptions(); });
  }

  function updateDayOptions() {
    var y = parseInt($('birth-year').value, 10) || 0;
    var m = parseInt($('birth-month').value, 10) || 0;
    var ds = $('birth-day');
    var cur = ds.value;
    var n = daysInMonth(y, m);
    var html = '<option value="">--</option>';
    for (var d = 1; d <= n; d++) html += '<option value="' + d + '">' + d + '日</option>';
    ds.innerHTML = html;
    if (cur && parseInt(cur, 10) <= n) ds.value = cur;
  }

  function syncFormFromState() {
    if (state.birth) {
      var p = state.birth.split('-');
      $('birth-year').value = String(parseInt(p[0], 10));
      $('birth-month').value = String(parseInt(p[1], 10));
      updateDayOptions();
      $('birth-day').value = String(parseInt(p[2], 10));
    } else {
      $('birth-year').value = '';
      $('birth-month').value = '';
      updateDayOptions();
      $('birth-day').value = '';
    }
    var radios = document.querySelectorAll('input[name="gender"]');
    for (var i = 0; i < radios.length; i++) radios[i].checked = (radios[i].value === state.gender);
  }

  // ------------------------------------------------------------ 状態 → 画面
  function syncControls() {
    var tabs = document.querySelectorAll('#purpose-tabs .p-tab');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-purpose') === state.purpose;
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
      tabs[i].tabIndex = on ? 0 : -1;
    }
    var map = { f: 'ex-f', s: 'ex-s', b: 'ex-b', k: 'ex-k', j: 'ex-j', t: 'ex-t' };
    for (var k in map) {
      var el = $(map[k]);
      if (el) el.checked = !!state.ex[k];
    }
    var ext = $('ex-t');
    ext.disabled = !profile;
    var wrap = ext.closest ? ext.closest('.chk') : null;
    if (wrap) wrap.classList.toggle('disabled', !profile);
    $('month-select').value = String(state.month || 0);
  }

  function syncHash() {
    var h = C.encodeState(state);
    try {
      if (window.history && history.replaceState) history.replaceState(null, '', location.pathname + location.search + h);
      else location.hash = h;
    } catch (e) { /* file:// などで失敗しても計算は続行 */ }
  }

  function updateXLink() {
    var purpose = C.getPurpose(state.purpose);
    var text = '2027年の「' + purpose.label + '」ベスト開運日をチェック｜一粒万倍日・天赦日×九星気学';
    var url = location.href;
    $('link-x').href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url);
  }

  function renderAll(scrollTo) {
    if (!state.birth) state.ex.t = false;
    profile = state.birth ? C.calcProfile(DATA, state.birth, state.gender) : null;
    if (state.birth && !profile) {
      state.birth = null;
    }
    renderProfile();
    renderPurposeInfo();
    syncControls();
    renderHoui();
    var res = C.analyze(DATA, profile, state.purpose, state.ex, state.month);
    lastResult = res;
    renderResults(res);
    syncHash();
    updateXLink();
    if (scrollTo) {
      var el = $(scrollTo);
      if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // ------------------------------------------------------------ プロフィール
  function renderProfile() {
    var section = $('profile');
    if (!profile) { section.hidden = true; return; }
    section.hidden = false;
    var p = profile;
    var t = p.tenchu;
    var yakuText = '該当なし';
    var yakuSub = '数え年 ' + p.age + '歳（元日区切り）';
    if (p.yaku) {
      yakuText = p.yaku.level + (p.yaku.daieki ? '（大厄）' : '');
      yakuSub = '数え年 ' + p.yaku.age + '歳（元日区切り）';
    }
    var nextTchu = [];
    for (var i = 0; i < t.years.length; i++) if (t.years[i] >= 2028) nextTchu.push(t.years[i]);
    var periodText = t.period2026_2027.length ? (t.period2026_2027.join('・') + '年が天中殺期間') : ('次の天中殺は ' + nextTchu.slice(0, 2).join('・') + '年');

    var items = [
      { k: '本命星', v: p.honmeiName, s: '九星の年：' + p.kyuseiYear + '年（立春区切り）' },
      { k: '月命星', v: p.getsumeiName, s: '生まれ月（節入り）：' + p.setsuMonth },
      { k: '天中殺（空亡）', v: t.name, s: '空亡：' + t.zhiNames.join('・') + '／' + periodText },
      { k: '厄年', v: yakuText, s: yakuSub + '・' + p.genderLabel },
      { k: '2027年の位置', v: p.palace2027, s: p.theme2027 },
      { k: '吉方位（2027年）', v: (p.kihouFinalNames.length ? p.kihouFinalNames.join('・') : '年盤の吉方位なし'), s: p.happo ? '八方塞がりの年（流派により扱いが分かれます）' : '本命星と相生の星が回る方位' },
      { k: '避けたい方位（2027年）', v: p.kyouList.map(function (x) { return x.name; }).join('・'), s: p.kyouList.map(function (x) { return x.name + '：' + x.reason; }).join(' ／ '), wide: true },
      { k: '恵方', v: '北北西（345°）', s: '2027年（丁未）の歳徳神の方角' }
    ];
    var html = '';
    for (var j = 0; j < items.length; j++) {
      var it = items[j];
      html += '<div class="pf-item' + (it.wide ? ' wide' : '') + '"><span class="pf-k">' + esc(it.k) + '</span><span class="pf-v">' + esc(it.v) + '</span><span class="pf-s">' + esc(it.s) + '</span></div>';
    }
    $('profile-grid').innerHTML = html;

    var badges = [];
    if (p.happo) badges.push('<span class="pf-badge warn">八方塞がり（九紫火星 中宮）</span>');
    if (t.in2027) badges.push('<span class="pf-badge warn">2027年は天中殺の年</span>');
    if (p.yaku) badges.push('<span class="pf-badge warn">' + (p.yaku.daieki ? '大厄' : p.yaku.level) + '（数え' + p.yaku.age + '歳）</span>');
    if (p.kihouFinalNames.length) badges.push('<span class="pf-badge good">吉方位：' + esc(p.kihouFinalNames.join('・')) + '</span>');
    badges.push('<span class="pf-badge info">' + esc(t.name) + '</span>');
    if (p.risshunBoundary) badges.push('<span class="pf-badge info">立春当日生まれ</span>');
    $('profile-badges').innerHTML = badges.join('');

    var notes = [];
    if (t.in2027) {
      notes.push('あなたは<strong>' + esc(t.name) + '</strong>。2026年・2027年が天中殺期間（天中殺の年）にあたります。大きな決断や新規の挑戦は慎重に、とされる期間です。次の天中殺は ' + esc(nextTchu.slice(0, 2).join('・')) + '年です。');
    } else {
      notes.push('あなたは<strong>' + esc(t.name) + '</strong>（空亡：' + esc(t.zhiNames.join('・')) + '）。2027年は天中殺の年ではありません。次の天中殺は ' + esc(nextTchu.slice(0, 2).join('・')) + '年です。');
    }
    if (p.yaku) {
      var yn = '数え年（元日区切り）では <strong>' + esc(p.yaku.level) + '（数え' + p.yaku.age + '歳' + (p.yaku.daieki ? '・大厄' : '') + '）</strong>にあたります。';
      if (p.altDiffers && p.altYaku) yn += '立春（2月4日ごろ）で区切る神社では、' + esc(p.altYaku.level + '（数え' + p.altYaku.age + '歳）') + 'として扱われます（1月1日〜立春前生まれのため）。';
      else if (p.altDiffers) yn += '立春で区切る神社では、1月1日〜立春前生まれのため前年扱いとなり、厄年が1年ずれる場合があります。';
      notes.push(yn);
    } else if (p.altDiffers && p.altYaku) {
      notes.push('立春（2月4日ごろ）で区切る神社では、1月1日〜立春前生まれのため <strong>' + esc(p.altYaku.level + '（数え' + p.altYaku.age + '歳）') + '</strong> として扱われます。');
    }
    if (p.happo) notes.push('2027年は九紫火星が中宮に入る<strong>八方塞がり</strong>の年です。新しく大きく動くより、足元を整える年に向くとされます。');
    if (p.risshunBoundary) notes.push('立春当日（' + esc(p.risshun) + '）生まれです。出生時刻が立春の時刻より前の場合は前年の本命星になります。');
    notes.push('吉方位は「本命星と相生の星が回る方位から年盤の凶方位を除く」一般的な目安です。比和（同じ五行）を含める流派や、八方塞がりの年は年盤の吉方位を取らない流派もあります。');
    $('profile-note').innerHTML = notes.map(function (x) { return '<p>' + x + '</p>'; }).join('');
  }

  // ------------------------------------------------------------ 用途・フィルター
  function renderPurposeInfo() {
    var purpose = C.getPurpose(state.purpose);
    $('purpose-advice').textContent = purpose.advice;
    $('houi-panel').hidden = !purpose.houi;
  }

  function setsuRanges() {
    // 2027年の節月（カレンダー順: 丑月(1/1〜2/3) → 寅月 → … → 子月(12/7〜12/31)）
    var order = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    var names = { 12: '丑月', 1: '寅月', 2: '卯月', 3: '辰月', 4: '巳月', 5: '午月', 6: '未月', 7: '申月', 8: '酉月', 9: '戌月', 10: '亥月', 11: '子月' };
    var out = [];
    for (var i = 0; i < order.length; i++) {
      var s = order[i];
      var from = null, to = null;
      for (var d = 0; d < DATA.days.length; d++) {
        if (DATA.days[d].s === s) {
          if (!from) from = DATA.days[d].date;
          to = DATA.days[d].date;
        }
      }
      out.push({ s: s, name: names[s], from: from, to: to });
    }
    return out;
  }

  function mdJP(iso) {
    var p = C.parseISO(iso);
    return p.m + '/' + p.d;
  }

  function renderHoui() {
    var purpose = C.getPurpose(state.purpose);
    var el = $('houi-body');
    if (!purpose.houi) { el.innerHTML = ''; return; }
    var ranges = setsuRanges();
    var html = '<div class="houi-summary">';
    html += '<div class="houi-card"><h4>2027年の共通凶方位（年盤）</h4><div class="big">五黄殺：北／暗剣殺：南／歳破：北東</div><div class="small">年盤は立春（2月4日）〜翌年立春前まで。太歳は南西（未の方角）で、動土を慎むとされます。</div></div>';
    if (profile) {
      html += '<div class="houi-card good"><h4>あなたの吉方位（2027年・' + esc(profile.honmeiName) + '）</h4><div class="big">' + esc(profile.kihouFinalNames.length ? profile.kihouFinalNames.join('・') : '年盤の吉方位なし（八方塞がり）') + '</div><div class="small">' + (profile.happo ? '2027年は八方塞がり。年盤の吉方位を取らない流派もあります。' : '本命星と相生の星が回る方位から年盤の凶方位を除いたもの。') + '</div></div>';
      html += '<div class="houi-card bad"><h4>あなたが避けたい方位（2027年）</h4><div class="big">' + esc(profile.kyouList.map(function (x) { return x.name; }).join('・')) + '</div><ul class="houi-list">' + profile.kyouList.map(function (x) { return '<li>' + esc(x.name) + '：' + esc(x.reason) + '</li>'; }).join('') + '</ul></div>';
    } else {
      html += '<div class="houi-card"><h4>あなたの吉方位（2027年）</h4><div class="big">生年月日を入力すると表示されます</div><div class="small">本命星ごとに吉方位・本命殺・本命的殺が変わります。</div></div>';
      html += '<div class="houi-card bad"><h4>共通の避けたい方位</h4><div class="big">北（五黄殺）・南（暗剣殺）・北東（歳破）</div><div class="small">どの本命星にも共通の2027年の凶方位です。</div></div>';
    }
    html += '<div class="houi-card"><h4>2027年の恵方</h4><div class="big">北北西（345°）</div><div class="small">歳徳神のいる方角。毎年変わります。</div></div>';
    html += '</div>';

    html += '<h4 class="sub-title" style="margin-top:14px">月盤の凶方位と吉方位（2027年・節入りごと）</h4>';
    html += '<div class="table-scroll"><table class="houi-table"><thead><tr><th>節月</th><th>期間（2027年）</th><th>月盤 中宮</th><th>月盤 五黄殺</th><th>月盤 暗剣殺</th>' + (profile ? '<th>月盤の吉方位（' + esc(profile.honmeiName) + '）</th>' : '') + '</tr></thead><tbody>';
    for (var i = 0; i < ranges.length; i++) {
      var r = ranges[i];
      var mk = C.monthKyouInfo(r.s);
      var kih = profile ? C.monthKihou(profile.honmei, r.s) : null;
      html += '<tr><td>' + esc(r.name) + '</td><td>' + mdJP(r.from) + '〜' + mdJP(r.to) + '</td><td>' + C.KYUSEI_NAME[C.MONTH_CENTER_2027[r.s]] + '</td>' +
        '<td' + (mk.gokyo ? ' class="bad-cell"' : '') + '>' + (mk.gokyo ? esc(mk.gokyoName) : 'なし（中宮）') + '</td>' +
        '<td' + (mk.anken ? ' class="bad-cell"' : '') + '>' + (mk.anken ? esc(mk.ankenName) : 'なし') + '</td>' +
        (profile ? '<td>' + esc(kih.length ? kih.map(function (d) { return C.DIR_NAME[d]; }).join('・') : 'なし') + '</td>' : '') + '</tr>';
    }
    html += '</tbody></table></div>';
    html += '<p class="houi-note">※ 月盤は節入りで切り替わります（例：立春 2月4日〜啓蟄 3月5日は寅月）。月盤の五黄殺・暗剣殺は、その月の移動で特に避けたいとされる方位です。年盤と月盤を重ねて、どちらでも吉となる月・方位を選ぶとよいとされます。方位の吉凶は流派により異なる一般的な目安です。</p>';
    el.innerHTML = html;
  }

  // ------------------------------------------------------------ 結果描画
  function youbiClass(dow) { return dow === 0 ? ' youbi-sun' : (dow === 6 ? ' youbi-sat' : ''); }

  function dateJP(iso) {
    var p = C.parseISO(iso);
    return (p.m) + '月' + (p.d) + '日';
  }

  function tagHtml(b, purpose) {
    if (b.good) return '<span class="tag good">' + esc(b.label) + '</span>';
    if (b.relevant) return '<span class="tag bad">' + esc(b.label) + '</span>';
    return '<span class="tag muted" title="この用途では減点対象外の参考暦注">' + esc(b.label) + '</span>';
  }

  function badgeListHtml(item, purpose, includeRokuyo) {
    var out = [];
    var wR = purpose.rokuyo[item.rokuyo] || 0;
    if (includeRokuyo) {
      if (wR > 0) out.push('<span class="tag rokuyo">六曜・' + esc(item.rokuyo) + '</span>');
      else if (wR < 0) out.push('<span class="tag bad">六曜・' + esc(item.rokuyo) + '</span>');
      else out.push('<span class="tag muted">六曜・' + esc(item.rokuyo) + '</span>');
    }
    for (var i = 0; i < item.badges.length; i++) {
      var b = item.badges[i];
      if (b.key === 'tchu_year' || b.key === 'yaku') continue; // 年単位の注意はカード下にまとめる
      out.push(tagHtml(b, purpose));
    }
    return out.join('');
  }

  function renderResults(res) {
    var purpose = res.purpose;
    var monthLabel = state.month ? (state.month + '月') : '2027年';
    $('result-title').textContent = purpose.label + '｜' + monthLabel + 'のベスト開運日';
    $('result-lead').textContent = purpose.lead + (profile ? '' : '（生年月日未入力のため、全年共通の暦注のみで算出しています）');
    $('result-counts').textContent = 'おすすめ ' + res.counts.recommended + '日 ／ 除外 ' + res.counts.excluded + '日 ／ 候補 ' + res.counts.candidates + '日（' + (state.month ? state.month + '月' : '1〜12月') + '・' + (profile ? profile.honmeiName : '生年月日未入力') + '）';

    // ---- TOP5
    var top = $('top5');
    if (!res.top5.length) {
      top.innerHTML = '<li class="empty-note">この条件では該当する日がありません。月の絞り込みや除外フィルターを変えてみてください。</li>';
    } else {
      var html = '';
      for (var i = 0; i < res.top5.length; i++) {
        var it = res.top5[i];
        var rank = i + 1;
        var sub = [];
        sub.push(it.gz + 'の日');
        sub.push('六曜 ' + it.rokuyo);
        sub.push('旧暦 ' + it.lm + '月' + it.ld + '日');
        if (it.holiday) sub.push('祝日：' + it.holiday);
        if (it.setsuiri) sub.push(it.setsuiri + 'の節入り');
        var comment = '';
        for (var c = 0; c < it.comment.length; c++) comment += '<p>' + esc(it.comment[c]) + '</p>';
        if (it.minus.length) {
          comment += '<span class="minus-line">減点：' + it.minus.map(function (m) { return esc(m.label) + ' ' + (m.pts > 0 ? '+' : '') + m.pts; }).join(' ／ ') + '</span>';
        }
        html += '<li class="top-card rank' + rank + '">' +
          '<div class="rank-badge" aria-label="第' + rank + '位"><span class="rank-num">' + rank + '</span><span class="rank-word">位</span></div>' +
          '<div class="top-main">' +
          '<p class="top-date">' + dateJP(it.date) + '（<span class="' + youbiClass(it.dow) + '">' + it.dowLabel + '</span>）</p>' +
          '<p class="top-sub">' + esc(sub.join('・')) + '</p>' +
          '<div class="top-meta">' + badgeListHtml(it, purpose, true) + '</div>' +
          '</div>' +
          '<div class="score-box"><span class="score-num">' + it.score + '</span><span class="score-unit">スコア/100</span></div>' +
          '<div class="top-comment">' + comment + '</div>' +
          '</li>';
      }
      top.innerHTML = html;
    }

    // ---- 月別チップ
    var totalRec = 0;
    for (var m = 0; m < 12; m++) totalRec += res.byMonth[m];
    var chips = '<button type="button" class="m-chip" data-month="0" aria-pressed="' + (state.month === 0 ? 'true' : 'false') + '"><span class="m-label">すべて</span><span class="m-count">' + totalRec + '<small>日</small></span></button>';
    for (var mm = 1; mm <= 12; mm++) {
      chips += '<button type="button" class="m-chip" data-month="' + mm + '" aria-pressed="' + (state.month === mm ? 'true' : 'false') + '"><span class="m-label">' + mm + '月</span><span class="m-count">' + res.byMonth[mm - 1] + '<small>日</small></span></button>';
    }
    $('month-chips').innerHTML = chips;

    // ---- おすすめ一覧
    var listEl = $('recommended-list');
    $('recommended-subnote').textContent = '（スコア' + purpose.threshold + '以上・' + (state.month ? state.month + '月' : '1〜12月') + '：' + res.recommended.length + '日）';
    if (!res.recommended.length) {
      listEl.innerHTML = '<p class="empty-note">この条件でおすすめできる日はありません。月の絞り込みを変えるか、除外フィルターを外してみてください。</p>';
    } else {
      var lh = '';
      var curMonth = -1;
      var cntMonth = 0;
      // 月見出しのカウント用
      var monthCounts = {};
      for (var r = 0; r < res.recommended.length; r++) {
        var mo = parseInt(res.recommended[r].date.slice(5, 7), 10);
        monthCounts[mo] = (monthCounts[mo] || 0) + 1;
      }
      for (var k = 0; k < res.recommended.length; k++) {
        var d = res.recommended[k];
        var mo2 = parseInt(d.date.slice(5, 7), 10);
        if (mo2 !== curMonth) {
          curMonth = mo2;
          lh += '<div class="rec-month-head">' + mo2 + '月のおすすめ（' + monthCounts[mo2] + '日）</div>';
        }
        lh += '<div class="rec-row">' +
          '<div class="rec-date">' + dateJP(d.date) + '<span class="rd-dow' + youbiClass(d.dow) + '">（' + d.dowLabel + '）</span></div>' +
          '<div class="rec-tags">' + badgeListHtml(d, purpose, true) + '</div>' +
          '<div class="rec-score">' + d.score + '<small>点</small></div>' +
          '</div>';
      }
      listEl.innerHTML = lh;
    }

    // ---- 除外された日
    $('excluded-summary').textContent = '除外された日と理由（' + res.excluded.length + '日）';
    var exEl = $('excluded-list');
    if (!res.excluded.length) {
      exEl.innerHTML = '<p class="empty-note">この条件で除外された日はありません。</p>';
    } else {
      var eh = '';
      for (var e = 0; e < res.excluded.length; e++) {
        var x = res.excluded[e];
        var reasons = x.exReasons.map(function (rr) {
          return '<span class="tag excl">除外：' + esc(rr.label) + '</span><span class="tag muted">フィルター：' + esc(C.EX_LABEL[rr.key]) + '</span>';
        }).join('');
        var goods = [];
        for (var g = 0; g < x.badges.length; g++) if (x.badges[g].good) goods.push(x.badges[g].label);
        var meta = 'スコア ' + x.score + '／六曜 ' + x.rokuyo + '／' + x.gz + 'の日' + (goods.length ? '／吉日：' + goods.join('・') : '');
        eh += '<div class="exc-row">' +
          '<div class="exc-date">' + dateJP(x.date) + '（<span class="' + youbiClass(x.dow) + '">' + x.dowLabel + '</span>）</div>' +
          '<div><div class="exc-reason">' + reasons + '</div><p class="exc-meta">' + esc(meta) + '</p></div>' +
          '</div>';
      }
      exEl.innerHTML = eh;
    }
  }

  // ------------------------------------------------------------ ダウンロード
  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1500);
  }

  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._tm);
    toast._tm = setTimeout(function () { t.hidden = true; }, 3200);
  }

  function icsFilename() {
    var pur = C.getPurpose(state.purpose);
    return 'kaiun-2027_' + pur.id + (state.month ? ('_' + pad2(state.month) + 'gatsu') : '_all') + '.ics';
  }

  function onIcs() {
    if (!lastResult || !lastResult.recommended.length) {
      toast('この条件では保存できるおすすめ日がありません。');
      return;
    }
    var ics = C.buildICS(DATA, profile, state.purpose, state.ex, state.month);
    var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    downloadBlob(blob, icsFilename());
    toast('おすすめ ' + lastResult.recommended.length + '日を .ics ファイルに保存しました。');
  }

  // ---- 共有カード（1080×1350）
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function fitText(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    var t = text;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1);
    return t + '…';
  }
  var CARD_FONT = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Yu Gothic","YuGothic","Meiryo","Noto Sans CJK JP","IPAGothic",sans-serif';

  function drawCard(res, prof, purpose) {
    var W = 1080, H = 1350;
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');

    // 背景
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#101838');
    g.addColorStop(0.55, '#1b2856');
    g.addColorStop(1, '#0e1633');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // 金色の放射
    var rg = ctx.createRadialGradient(880, 60, 10, 880, 60, 520);
    rg.addColorStop(0, 'rgba(216,174,82,0.32)');
    rg.addColorStop(1, 'rgba(216,174,82,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, 640);
    // 装飾の輪
    ctx.strokeStyle = 'rgba(216,174,82,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(1040, -20, 210, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(1040, -20, 165, 0, Math.PI * 2); ctx.stroke();
    // 枠
    ctx.strokeStyle = 'rgba(216,174,82,0.55)';
    ctx.lineWidth = 3;
    roundRect(ctx, 26, 26, W - 52, H - 52, 26);
    ctx.stroke();

    // ヘッダー
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#d8ae52';
    ctx.font = '700 27px ' + CARD_FONT;
    ctx.textAlign = 'left';
    ctx.fillText('令和9年・丁未｜九紫火星 中宮｜恵方 北北西（345°）', 70, 100);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 46px ' + CARD_FONT;
    ctx.fillText('2027年 あなただけの', 70, 172);
    ctx.font = '700 76px ' + CARD_FONT;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('ベスト開運日 TOP 5', 70, 262);
    // 金の下線
    ctx.fillStyle = '#d8ae52';
    ctx.fillRect(70, 284, 520, 5);

    // 用途ピル
    var purText = '用途：' + purpose.label + (state.month ? '（' + state.month + '月）' : '');
    ctx.font = '700 28px ' + CARD_FONT;
    var pw = ctx.measureText(purText).width + 44;
    var px = W - 70 - pw, py = 92, ph = 52;
    ctx.fillStyle = '#d8ae52';
    roundRect(ctx, px, py, pw, ph, 26); ctx.fill();
    ctx.fillStyle = '#1a1f36';
    ctx.textAlign = 'center';
    ctx.fillText(purText, px + pw / 2, py + 36);
    ctx.textAlign = 'left';

    // プロフィール行
    ctx.font = '700 26px ' + CARD_FONT;
    var profLine;
    if (prof) {
      profLine = '本命 ' + prof.honmeiName + ' ／ 月命 ' + prof.getsumeiName + ' ／ ' + prof.tenchu.name + ' ／ 厄年 ' + (prof.yaku ? (prof.yaku.daieki ? '大厄' : prof.yaku.level) : '該当なし');
    } else {
      profLine = '生年月日を入力すると、本命星・月命星・天中殺・厄年・吉方位が入ります';
    }
    ctx.fillStyle = '#cfd6f2';
    ctx.fillText(fitText(ctx, profLine, W - 140), 70, 336);

    // TOP5 行
    var rows = res.top5;
    var y0 = 372, rh = 128, gap = 14;
    for (var i = 0; i < 5; i++) {
      var y = y0 + i * (rh + gap);
      var it = rows[i];
      ctx.fillStyle = i === 0 ? 'rgba(216,174,82,0.16)' : 'rgba(255,255,255,0.07)';
      roundRect(ctx, 70, y, W - 140, rh, 20); ctx.fill();
      ctx.lineWidth = i === 0 ? 3 : 1.5;
      ctx.strokeStyle = i === 0 ? 'rgba(216,174,82,0.95)' : 'rgba(255,255,255,0.16)';
      roundRect(ctx, 70, y, W - 140, rh, 20); ctx.stroke();

      // 順位の丸
      var cx = 134, cy = y + rh / 2 + 2;
      ctx.beginPath(); ctx.arc(cx, cy, 38, 0, Math.PI * 2);
      if (i === 0) {
        var gg = ctx.createLinearGradient(cx - 38, cy - 38, cx + 38, cy + 38);
        gg.addColorStop(0, '#e6c069'); gg.addColorStop(1, '#b8892b');
        ctx.fillStyle = gg;
      } else {
        ctx.fillStyle = '#2b3a74';
      }
      ctx.fill();
      ctx.strokeStyle = i === 0 ? '#8a651c' : 'rgba(216,174,82,0.55)';
      ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = i === 0 ? '#231a05' : '#ffe6a6';
      ctx.font = '700 40px ' + CARD_FONT;
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), cx, cy + 15);

      ctx.textAlign = 'left';
      if (!it) {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.font = '700 30px ' + CARD_FONT;
        ctx.fillText('—', 196, y + 74);
        continue;
      }
      // 日付
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 42px ' + CARD_FONT;
      ctx.fillText(dateJP(it.date) + '（' + it.dowLabel + '）', 196, y + 56);
      // 吉日
      var good = [];
      for (var b = 0; b < it.badges.length; b++) if (it.badges[b].good) good.push(it.badges[b].label);
      var tagText = good.length ? good.join('・') : ('六曜 ' + it.rokuyo);
      if (!good.length) tagText = '六曜 ' + it.rokuyo + '・' + it.gz + 'の日';
      ctx.fillStyle = '#ffe6a6';
      ctx.font = '700 27px ' + CARD_FONT;
      ctx.fillText(fitText(ctx, tagText, 610), 196, y + 101);
      // スコア
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffe6a6';
      ctx.font = '700 56px ' + CARD_FONT;
      ctx.fillText(String(it.score), W - 118, y + 74);
      ctx.fillStyle = '#b9c0dd';
      ctx.font = '700 20px ' + CARD_FONT;
      ctx.fillText('スコア/100', W - 118, y + 104);
      ctx.textAlign = 'left';
    }

    // 吉方位ボックス
    var boxY = 1104, boxH = 118;
    ctx.fillStyle = 'rgba(216,174,82,0.13)';
    roundRect(ctx, 70, boxY, W - 140, boxH, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(216,174,82,0.7)';
    ctx.lineWidth = 2;
    roundRect(ctx, 70, boxY, W - 140, boxH, 18); ctx.stroke();
    if (prof) {
      var kihou = prof.kihouFinalNames.length ? prof.kihouFinalNames.join('・') : 'なし（八方塞がり）';
      var kyo = prof.kyouList.map(function (x) { return x.name; }).join('・');
      ctx.fillStyle = '#ffe6a6';
      ctx.font = '700 32px ' + CARD_FONT;
      ctx.fillText(fitText(ctx, '吉方位：' + kihou, W - 180), 94, boxY + 44);
      ctx.fillStyle = '#dfe3f5';
      ctx.font = '500 25px ' + CARD_FONT;
      ctx.fillText(fitText(ctx, '避けたい方位：' + kyo + '　｜　恵方：北北西（345°）', W - 180), 94, boxY + 84);
    } else {
      ctx.fillStyle = '#ffe6a6';
      ctx.font = '700 30px ' + CARD_FONT;
      ctx.fillText('吉方位：生年月日を入力すると表示（2027年 九紫火星 中宮）', 94, boxY + 44);
      ctx.fillStyle = '#dfe3f5';
      ctx.font = '500 25px ' + CARD_FONT;
      ctx.fillText('共通の避けたい方位：北（五黄殺）・南（暗剣殺）・北東（歳破）／ 恵方：北北西（345°）', 94, boxY + 84);
    }

    // フッター（ウォーターマーク）
    ctx.fillStyle = '#d8ae52';
    ctx.font = '700 26px ' + CARD_FONT;
    ctx.fillText(CARD_URL, 70, 1252);
    ctx.fillStyle = '#cfd6f2';
    ctx.font = '700 22px ' + CARD_FONT;
    ctx.fillText('2027年 あなただけの開運日・吉方位フィルター', 70, 1284);
    ctx.fillStyle = '#8f96b5';
    ctx.font = '500 18px ' + CARD_FONT;
    ctx.fillText('暦注・九星気学の一般的な目安（エンタメ・参考情報）／生年月日は端末内のみで計算', 70, 1310);

    return canvas;
  }

  function onCard() {
    if (!lastResult) return;
    var canvas = drawCard(lastResult, profile, lastResult.purpose);
    var pur = lastResult.purpose;
    var fname = 'kaiun-2027-card_' + pur.id + (state.month ? ('_' + pad2(state.month) + 'gatsu') : '') + '.png';
    var preview = $('card-preview');
    var url = '';
    try { url = canvas.toDataURL('image/png'); } catch (e) { url = ''; }
    if (url) {
      preview.src = url;
      $('card-preview-wrap').hidden = false;
    }
    if (canvas.toBlob) {
      canvas.toBlob(function (blob) {
        if (blob) {
          downloadBlob(blob, fname);
          toast('共有カード画像（1080×1350）を保存しました。');
        }
      }, 'image/png');
    }
  }

  function onCopyUrl() {
    var url = location.href;
    function done() { toast('共有URLをコピーしました。'); }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        done();
      } catch (e) {
        toast('この環境では自動コピーができません。アドレスバーのURLをコピーしてください。');
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, fallback);
    } else {
      fallback();
    }
  }

  // ------------------------------------------------------------ イベント
  function onToggleEx(key, checked) {
    state.ex[key] = !!checked;
    renderAll();
  }

  function bindEvents() {
    $('birth-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var y = parseInt($('birth-year').value, 10);
      var m = parseInt($('birth-month').value, 10);
      var d = parseInt($('birth-day').value, 10);
      var err = $('form-error');
      var any = $('birth-year').value || $('birth-month').value || $('birth-day').value;
      if (!any) {
        state.birth = null;
        err.hidden = true;
      } else if (!y || !m || !d) {
        err.textContent = '生年月日は年・月・日をすべて選んでください。';
        err.hidden = false;
        return;
      } else {
        var g = document.querySelector('input[name="gender"]:checked');
        var gender = g ? g.value : 'n';
        var iso = y + '-' + pad2(m) + '-' + pad2(d);
        var pp = C.parseISO(iso);
        if (!pp || pp.y !== y || pp.m !== m || pp.d !== d) {
          err.textContent = '正しい日付を選んでください。';
          err.hidden = false;
          return;
        }
        if (y < 1920 || y > 2027) {
          err.textContent = '1920年〜2027年生まれに対応しています。';
          err.hidden = false;
          return;
        }
        err.hidden = true;
        state.birth = iso;
        state.gender = gender;
      }
      renderAll(state.birth ? 'profile' : 'results');
    });

    $('btn-clear').addEventListener('click', function () {
      state.birth = null;
      state.gender = 'n';
      $('form-error').hidden = true;
      syncFormFromState();
      renderAll();
      toast('入力をクリアしました。');
    });

    var tabs = document.querySelectorAll('#purpose-tabs .p-tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function () {
        var id = this.getAttribute('data-purpose');
        state.purpose = id;
        var pur = C.getPurpose(id);
        state.ex.s = !!pur.sanrinAuto; // 三隣亡は引っ越し・納車で自動ON
        renderAll();
      });
    }
    // タブのキーボード移動（左右）
    $('purpose-tabs').addEventListener('keydown', function (ev) {
      if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
      var list = [];
      var all = document.querySelectorAll('#purpose-tabs .p-tab');
      for (var k = 0; k < all.length; k++) list.push(all[k]);
      var cur = -1;
      for (var k2 = 0; k2 < list.length; k2++) if (list[k2].getAttribute('aria-selected') === 'true') cur = k2;
      if (cur < 0) return;
      var next = (cur + (ev.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length;
      list[next].click();
      list[next].focus();
      ev.preventDefault();
    });

    $('month-select').addEventListener('change', function () {
      state.month = parseInt(this.value, 10) || 0;
      renderAll();
    });
    $('month-chips').addEventListener('click', function (ev) {
      var el = ev.target;
      while (el && el !== this && !(el.getAttribute && el.getAttribute('data-month') !== null)) el = el.parentNode;
      if (!el || el === this) return;
      state.month = parseInt(el.getAttribute('data-month'), 10) || 0;
      $('month-select').value = String(state.month);
      renderAll();
    });
    var exMap = { 'ex-f': 'f', 'ex-s': 's', 'ex-b': 'b', 'ex-k': 'k', 'ex-j': 'j', 'ex-t': 't' };
    Object.keys(exMap).forEach(function (id) {
      $(id).addEventListener('change', function () {
        onToggleEx(exMap[id], this.checked);
      });
    });

    $('btn-ics').addEventListener('click', onIcs);
    $('btn-card').addEventListener('click', onCard);
    $('btn-url').addEventListener('click', onCopyUrl);
  }

  // ------------------------------------------------------------ 起動
  function applyHashToState(hash) {
    var parsed = C.parseHash(hash);
    if (!parsed) return false;
    state.birth = parsed.birth;
    state.gender = parsed.gender;
    state.purpose = parsed.purpose;
    state.month = parsed.month;
    state.ex = parsed.ex || C.defaultExclusions(parsed.purpose);
    if (state.birth && !C.calcProfile(DATA, state.birth, state.gender)) state.birth = null;
    syncFormFromState();
    renderAll();
    return true;
  }

  function boot() {
    initSelects();
    var parsed = C.parseHash(location.hash);
    if (parsed) {
      state.birth = parsed.birth;
      state.gender = parsed.gender;
      state.purpose = parsed.purpose;
      state.month = parsed.month;
      state.ex = parsed.ex;
    }
    if (!state.ex) state.ex = C.defaultExclusions(state.purpose);
    // 存在しない生年月日がハッシュにあった場合は無視
    if (state.birth && !C.calcProfile(DATA, state.birth, state.gender)) state.birth = null;
    syncFormFromState();
    bindEvents();
    renderAll();
    window.addEventListener('hashchange', function () {
      var h = location.hash;
      if (h === C.encodeState(state)) return; // 自分の replaceState は hashchange を起こさないが念のため
      applyHashToState(h);
    });
  }

  // テスト用フック
  window.__kaiun = {
    getState: function () { return JSON.parse(JSON.stringify(state)); },
    getProfile: function () { return profile; },
    getResult: function () {
      if (!lastResult) return null;
      return {
        purpose: lastResult.purpose.id, month: lastResult.month,
        top5: lastResult.top5.map(function (x) { return { date: x.date, score: x.score, excluded: x.excluded }; }),
        recommended: lastResult.recommended.map(function (x) { return x.date; }),
        excludedCount: lastResult.excluded.length,
        counts: lastResult.counts
      };
    },
    buildICS: function () { return C.buildICS(DATA, profile, state.purpose, state.ex, state.month); },
    drawCard: function () { return drawCard(lastResult, profile, lastResult.purpose); },
    icsFilename: icsFilename
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
