/* 2027 KBO 우리 팀 예상 라인업 & 선발 로테이션 카드 빌더 — UI + Canvas 카드 렌더러
 * 의존: data.js (window.KBO_DATA), core.js (window.KboCore)
 */
(function () {
  'use strict';

  var DATA = window.KBO_DATA;
  var Core = window.KboCore;
  var SITE = {
    name: '2027 KBO 라인업 빌더',
    domain: 'yukio34294-dot.github.io/kbo-2027', // 배포 도메인: GitHub Pages
    watermark: 'yukio34294-dot.github.io/kbo-2027'
  };

  var POS_NAMES = DATA.meta.posNames;
  var FONT_STACK = "'Pretendard','Noto Sans KR','Noto Sans CJK KR','Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif";
  var CARD_W = 1080, CARD_H = 1350;

  var state = null;
  var customPool = {}; // teamId -> {batters:[], pitchers:[]} 세션 내 직접 추가 선수
  var pickerCtx = null; // {kind:'lineup'|'rotation'|'closer'|'setup', index}
  var pickerReturnFocus = null;
  var toastTimer = null;

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function teamOf(id) { return DATA.teams[id || state.team]; }
  function customOf(id) {
    if (!customPool[id]) customPool[id] = { batters: [], pitchers: [] };
    return customPool[id];
  }
  function poolBatters(id) {
    var tid = id || state.team;
    return DATA.teams[tid].pool.batters.concat(customOf(tid).batters);
  }
  function poolPitchers(id) {
    var tid = id || state.team;
    return DATA.teams[tid].pool.pitchers.concat(customOf(tid).pitchers);
  }
  function findEntry(name, kind) {
    var list = kind === 'B' ? poolBatters() : poolPitchers();
    for (var i = 0; i < list.length; i++) if (list[i].name === name) return list[i];
    return null;
  }

  function handClass(hand) {
    if (hand === '좌타' || hand === '좌투') return 'hand-left';
    if (hand === '우타' || hand === '우투' || hand === '우언') return 'hand-right';
    if (hand === '양타') return 'hand-both';
    return 'hand-none';
  }

  // ── 토스트 ─────────────────────────────────────────────────────────────────
  function showToast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    t.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.classList.remove('show');
      toastTimer = setTimeout(function () { t.hidden = true; }, 260);
    }, 2400);
  }

  // ── 렌더: 테마·구단 선택·배너 ───────────────────────────────────────────────
  function applyTheme(team) {
    var c = team.colors;
    var root = document.documentElement.style;
    root.setProperty('--team-primary', c.primary);
    root.setProperty('--team-dark', c.dark);
    root.setProperty('--team-accent', c.accent);
    root.setProperty('--team-on-primary', c.onPrimary);
    root.setProperty('--team-on-accent', c.onAccent);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', c.primary);
  }

  function renderTeamPicker() {
    var box = $('team-picker');
    if (!box) return;
    var html = DATA.meta.teamOrder.map(function (id) {
      var t = DATA.teams[id];
      var on = id === state.team;
      return '<button type="button" class="team-chip' + (on ? ' is-active' : '') + '" data-action="team" data-team="' + id + '"' +
        ' style="--chip:' + t.colors.primary + ';--chip-ink:' + t.colors.onPrimary + '" aria-pressed="' + (on ? 'true' : 'false') + '"' +
        ' aria-label="' + esc(t.name) + ' 선택">' +
        '<span class="chip-dot" aria-hidden="true"></span><span class="chip-short">' + esc(t.short) + '</span></button>';
    }).join('');
    box.innerHTML = html;
  }

  function renderBanner() {
    var t = teamOf();
    $('team-name').textContent = t.name;
    $('team-result').textContent = t.result;
    $('team-note').textContent = '2027 예상 라인업 · ' + t.preset.comment;
    var moves = $('team-moves');
    if (moves) {
      moves.innerHTML = t.moves.map(function (m) {
        return '<li class="move move-' + m.type + '"><span class="move-tag">' + esc(moveTypeLabel(m.type)) + '</span>' +
          '<span class="move-body"><strong>' + esc(m.title) + '</strong> ' + esc(m.detail) + '</span></li>';
      }).join('');
    }
  }
  function moveTypeLabel(type) {
    return { 'in': '영입', 'out': '이탈', 'keep': '잔류', 'etc': '기타' }[type] || '이동';
  }

  // ── 렌더: 그라운드 ──────────────────────────────────────────────────────────
  // 컨테이너 기준 % 위치 (360×300 비율의 그라운드 위)
  var FIELD_SPOTS = {
    'LF': { x: 3, y: 24 }, 'CF': { x: 50, y: 10 }, 'RF': { x: 97, y: 24 },
    '3B': { x: 19, y: 59 }, 'SS': { x: 31, y: 43 }, '2B': { x: 69, y: 43 }, '1B': { x: 81, y: 59 },
    'C': { x: 50, y: 90 }
  };

  function renderField() {
    var t = teamOf();
    var layer = $('field-markers');
    if (!layer) return;
    var html = '';
    state.lineup.forEach(function (p, i) {
      var spot = FIELD_SPOTS[p.pos];
      if (!spot) return;
      html += '<button type="button" class="field-marker" data-action="pick-lineup" data-index="' + i + '" data-pos="' + p.pos + '"' +
        ' style="left:' + spot.x + '%;top:' + spot.y + '%;"' +
        ' aria-label="' + (i + 1) + '번 타자 ' + esc(p.name) + ' (' + esc(POS_NAMES[p.pos]) + ') 변경">' +
        '<span class="fm-order">' + (i + 1) + '</span>' +
        '<span class="fm-name">' + esc(p.name) + '</span>' +
        '<span class="fm-pos">' + p.pos + '</span></button>';
    });
    layer.innerHTML = html;
    var dhIndex = -1;
    for (var i = 0; i < 9; i++) if (state.lineup[i].pos === 'DH') dhIndex = i;
    var dh = $('field-dh');
    if (dh && dhIndex >= 0) {
      var p = state.lineup[dhIndex];
      dh.innerHTML = '<span class="dh-tag">DH</span><span class="fm-order">' + (dhIndex + 1) + '</span>' +
        '<span class="fm-name">' + esc(p.name) + '</span>';
      dh.setAttribute('data-index', dhIndex);
      dh.setAttribute('aria-label', '지명타자 ' + (dhIndex + 1) + '번 ' + p.name + ' 변경');
    }
    // 2026 결과 캡션
    var cap = $('field-caption');
    if (cap) cap.textContent = t.result;
  }

  // ── 렌더: 타순 ──────────────────────────────────────────────────────────────
  function posOptions(selected) {
    return Core.POSITIONS.map(function (p) {
      return '<option value="' + p + '"' + (p === selected ? ' selected' : '') + '>' + p + '</option>';
    }).join('');
  }

  function renderLineup() {
    var box = $('lineup-list');
    if (!box) return;
    box.innerHTML = state.lineup.map(function (p, i) {
      var upDis = i === 0 ? ' disabled' : '';
      var downDis = i === 8 ? ' disabled' : '';
      return '<li class="slot-row lineup-row" data-index="' + i + '" data-pos="' + p.pos + '">' +
        '<span class="order" aria-hidden="true">' + (i + 1) + '</span>' +
        '<button type="button" class="player-btn" data-action="pick-lineup" data-index="' + i + '" aria-label="' + (i + 1) + '번 타자 선수 변경: ' + esc(p.name) + '">' +
        '<span class="player-name">' + esc(p.name) + '</span>' +
        '<span class="hand-badge ' + handClass(p.hand) + '">' + esc(p.hand) + '</span>' +
        '</button>' +
        '<select class="pos-select" data-index="' + i + '" aria-label="' + (i + 1) + '번 타자 포지션">' + posOptions(p.pos) + '</select>' +
        '<span class="move-btns">' +
        '<button type="button" class="icon-btn btn-up" data-action="up" data-index="' + i + '" aria-label="' + (i + 1) + '번 타자 위로 이동"' + upDis + '>▲</button>' +
        '<button type="button" class="icon-btn btn-down" data-action="down" data-index="' + i + '" aria-label="' + (i + 1) + '번 타자 아래로 이동"' + downDis + '>▼</button>' +
        '</span></li>';
    }).join('');
  }

  // ── 렌더: 투수진 ────────────────────────────────────────────────────────────
  function pitcherRow(kind, index, label, p, extra) {
    var roleCls = kind === 'rotation' ? 'role-sp' : kind === 'closer' ? 'role-closer' : 'role-setup';
    var btns = '';
    if (kind === 'rotation') {
      var upDis = index === 0 ? ' disabled' : '';
      var downDis = index === 4 ? ' disabled' : '';
      btns = '<span class="move-btns">' +
        '<button type="button" class="icon-btn btn-up" data-action="pit-up" data-index="' + index + '" aria-label="' + label + ' 위로 이동"' + upDis + '>▲</button>' +
        '<button type="button" class="icon-btn btn-down" data-action="pit-down" data-index="' + index + '" aria-label="' + label + ' 아래로 이동"' + downDis + '>▼</button></span>';
    }
    return '<li class="slot-row pitcher-row ' + roleCls + '" data-kind="' + kind + '" data-index="' + index + '">' +
      '<span class="role-tag">' + esc(label) + '</span>' +
      '<button type="button" class="player-btn" data-action="pick-' + kind + '" data-index="' + index + '" aria-label="' + esc(label) + ' 선수 변경: ' + esc(p.name) + '">' +
      '<span class="player-name">' + esc(p.name) + '</span>' +
      '<span class="hand-badge ' + handClass(p.hand) + '">' + esc(p.hand) + '</span>' +
      '</button>' + btns + (extra || '') + '</li>';
  }

  function renderPitchers() {
    var box = $('pitcher-list');
    if (!box) return;
    var html = '';
    state.rotation.forEach(function (p, i) {
      html += pitcherRow('rotation', i, i + 1 + '선발', p);
    });
    html += pitcherRow('closer', 0, '마무리', state.closer);
    state.setup.forEach(function (p, i) {
      html += pitcherRow('setup', i, '필승조 ' + (i + 1), p);
    });
    box.innerHTML = html;
  }

  // ── 렌더: 코멘트·미리보기·URL ───────────────────────────────────────────────
  function renderComment(skipInput) {
    var input = $('comment-input');
    if (input && !skipInput && input.value !== state.comment) input.value = state.comment;
    var cnt = $('comment-count');
    if (cnt) cnt.textContent = state.comment.length + ' / ' + Core.MAX_COMMENT;
  }

  function renderAll(opts) {
    opts = opts || {};
    var t = teamOf();
    applyTheme(t);
    renderTeamPicker();
    renderBanner();
    renderField();
    renderLineup();
    renderPitchers();
    renderComment(opts.skipInput);
    drawCard($('card-canvas'), state, t);
    var dl = $('btn-download');
    if (dl) dl.setAttribute('download', '2027-KBO-' + state.team + '-lineup.png');
    syncHash();
  }

  function syncHash() {
    try {
      var url = Core.shareUrl(window.location.href, state);
      if (window.location.href !== url) window.history.replaceState(null, '', url);
    } catch (e) {
      try { window.location.hash = 'p=' + Core.encodeState(state); } catch (e2) { /* 무시 */ }
    }
  }

  // ── 카드(Canvas) 렌더링 ─────────────────────────────────────────────────────
  function hexToRgb(hex) {
    var h = String(hex || '#000').replace('#', '');
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
  }
  function rgba(hex, a) { var c = hexToRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function mixHex(a, b, t) {
    var A = hexToRgb(a), B = hexToRgb(b);
    return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' + Math.round(A[1] + (B[1] - A[1]) * t) + ',' + Math.round(A[2] + (B[2] - A[2]) * t) + ')';
  }
  function font(weight, size) { return weight + ' ' + size + 'px ' + FONT_STACK; }

  function roundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.arcTo(x + w, y, x + w, y + rr, rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
    ctx.lineTo(x + rr, y + h);
    ctx.arcTo(x, y + h, x, y + h - rr, rr);
    ctx.lineTo(x, y + rr);
    ctx.arcTo(x, y, x + rr, y, rr);
    ctx.closePath();
  }

  // 글자를 maxW 안에 맞도록 줄이고, 그래도 넘치면 말줄임.
  function fitText(ctx, text, maxW, weight, size, minSize, align) {
    var s = size;
    ctx.font = font(weight, s);
    while (ctx.measureText(text).width > maxW && s > minSize) {
      s -= 1;
      ctx.font = font(weight, s);
    }
    var out = text;
    if (ctx.measureText(out).width > maxW) {
      while (out.length > 1 && ctx.measureText(out + '…').width > maxW) out = out.slice(0, -1);
      out = out + '…';
    }
    return { text: out, size: s, align: align || 'left' };
  }

  function drawCard(canvas, st, team) {
    if (!canvas || !canvas.getContext) return;
    var W = CARD_W, H = CARD_H, M = 56;
    var ctx = canvas.getContext('2d');
    var C = team.colors;

    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.textBaseline = 'middle';

    // 1) 배경 그라데이션 + 장식
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, C.dark);
    g.addColorStop(0.5, mixHex(C.dark, C.primary, 0.5));
    g.addColorStop(1, C.primary);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    var glow = ctx.createRadialGradient(W * 0.85, H * 0.06, 20, W * 0.85, H * 0.06, 640);
    glow.addColorStop(0, 'rgba(255,255,255,0.16)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 26;
    for (var d = -H; d < W; d += 96) {
      ctx.beginPath();
      ctx.moveTo(d, 0);
      ctx.lineTo(d + H, H);
      ctx.stroke();
    }
    ctx.restore();

    // 상단 액센트 바
    ctx.fillStyle = C.accent;
    ctx.fillRect(0, 0, W, 14);

    // 2) 헤더
    ctx.textAlign = 'left';
    ctx.fillStyle = C.accent;
    ctx.font = font(700, 25);
    ctx.fillText('2027 KBO · 우리 팀 예상 라인업', M, 70);

    // 팀 배지(우상단)
    ctx.font = font(800, 30);
    var badgeText = team.short;
    var bw = Math.max(96, ctx.measureText(badgeText).width + 52);
    roundRect(ctx, W - M - bw, 42, bw, 52, 26);
    ctx.fillStyle = C.accent;
    ctx.fill();
    ctx.fillStyle = C.onAccent;
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, W - M - bw / 2, 70);

    // 타이틀
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = font(800, 68);
    ctx.fillText('2027 예상 라인업', M, 142);

    ctx.font = font(500, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    var sub = fitText(ctx, team.name + '  ·  ' + team.result, W - 2 * M, 500, 24, 17, 'left');
    ctx.font = font(500, sub.size);
    ctx.fillText(sub.text, M, 194);

    ctx.strokeStyle = 'rgba(255,255,255,0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(M, 218);
    ctx.lineTo(W - M, 218);
    ctx.stroke();

    // 3) 그라운드
    var home = { x: 540, y: 500 }, b1 = { x: 656, y: 398 }, b2 = { x: 540, y: 296 }, b3 = { x: 424, y: 398 };
    // 외야 파울 라인 + 펜스
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(home.x, home.y);
    ctx.lineTo(140, 344);
    ctx.quadraticCurveTo(540, 132, 940, 344);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.075)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.26)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // 내야 다이아몬드
    ctx.beginPath();
    ctx.moveTo(home.x, home.y);
    ctx.lineTo(b1.x, b1.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.lineTo(b3.x, b3.y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // 마운드
    ctx.beginPath();
    ctx.arc(540, 404, 14, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.fill();
    // 베이스
    function baseSq(p) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.fillRect(-8, -8, 16, 16);
      ctx.restore();
    }
    baseSq(b1); baseSq(b2); baseSq(b3);
    // 홈 플레이트
    ctx.beginPath();
    ctx.moveTo(home.x - 11, home.y - 4);
    ctx.lineTo(home.x + 11, home.y - 4);
    ctx.lineTo(home.x + 11, home.y + 6);
    ctx.lineTo(home.x, home.y + 15);
    ctx.lineTo(home.x - 11, home.y + 6);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    // 수비 위치 마커
    var spots = {
      'LF': [182, 300], 'CF': [540, 246], 'RF': [898, 300],
      '3B': [322, 420], 'SS': [430, 336], '2B': [650, 336], '1B': [758, 420],
      'C': [540, 566]
    };
    var dhEntry = null;
    for (var i = 0; i < st.lineup.length; i++) {
      var p = st.lineup[i];
      if (p.pos === 'DH') { dhEntry = { p: p, order: i + 1 }; continue; }
      var s = spots[p.pos];
      if (!s) continue;
      drawMarker(ctx, s[0], s[1], i + 1, p.name, C);
    }
    if (dhEntry) drawDhPill(ctx, 64, 520, dhEntry.order, dhEntry.p.name, C);

    // 4) 타순
    ctx.textAlign = 'left';
    ctx.fillStyle = C.accent;
    ctx.font = font(700, 24);
    ctx.fillText('타순', M, 622);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = font(500, 20);
    ctx.textAlign = 'right';
    ctx.fillText('포지션 · 선수 · 타석', W - M, 622);
    ctx.textAlign = 'left';

    var rowStart = 662, pitch = 35.5;
    st.lineup.forEach(function (b, idx) {
      var cy = rowStart + idx * pitch;
      // 순번 원
      ctx.beginPath();
      ctx.arc(M + 17, cy, 16, 0, Math.PI * 2);
      ctx.fillStyle = C.accent;
      ctx.fill();
      ctx.fillStyle = C.onAccent;
      ctx.font = font(800, 21);
      ctx.textAlign = 'center';
      ctx.fillText(String(idx + 1), M + 17, cy + 1);
      // 포지션
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.76)';
      ctx.font = font(500, 23);
      ctx.fillText(POS_NAMES[b.pos] || b.pos, M + 48, cy + 1);
      // 이름
      ctx.fillStyle = '#FFFFFF';
      var nameFit = fitText(ctx, b.name, 600, 700, 28, 18, 'left');
      ctx.font = font(700, nameFit.size);
      ctx.fillText(nameFit.text, M + 160, cy + 1);
      // 타석 손
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,255,255,0.74)';
      ctx.font = font(500, 22);
      ctx.fillText(b.hand, W - M, cy + 1);
      ctx.textAlign = 'left';
      // 구분선
      if (idx < 8) {
        ctx.strokeStyle = 'rgba(255,255,255,0.11)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(M, cy + pitch / 2);
        ctx.lineTo(W - M, cy + pitch / 2);
        ctx.stroke();
      }
    });

    // 5) 선발 로테이션 · 불펜
    ctx.fillStyle = C.accent;
    ctx.font = font(700, 24);
    ctx.fillText('선발 로테이션 · 불펜', M, 996);

    var chipsTop = 1016, chipH = 58, gap = 12, colW = (W - 2 * M - 4 * gap) / 5;
    st.rotation.forEach(function (r, idx) {
      drawPitcherChip(ctx, M + idx * (colW + gap), chipsTop, colW, chipH, (idx + 1) + '선발', r.name, r.hand, C);
    });
    var bpTop = chipsTop + chipH + 12;
    var bpW = (W - 2 * M - 2 * gap) / 3;
    drawPitcherChip(ctx, M, bpTop, bpW, chipH, '마무리', st.closer.name, st.closer.hand, C);
    st.setup.forEach(function (s2, idx) {
      drawPitcherChip(ctx, M + (idx + 1) * (bpW + gap), bpTop, bpW, chipH, '필승조 ' + (idx + 1), s2.name, s2.hand, C);
    });

    // 6) 한줄 코멘트
    if (st.comment && st.comment.trim()) {
      var boxY = 1172, boxH = 84;
      roundRect(ctx, M, boxY, W - 2 * M, boxH, 18);
      ctx.fillStyle = 'rgba(0,0,0,0.30)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      roundRect(ctx, M + 18, boxY + 20, 8, boxH - 40, 4);
      ctx.fillStyle = C.accent;
      ctx.fill();
      ctx.fillStyle = C.accent;
      ctx.font = font(800, 44);
      ctx.textAlign = 'left';
      ctx.fillText('“', M + 40, boxY + boxH / 2 - 8);
      ctx.fillStyle = '#FFFFFF';
      var cf = fitText(ctx, st.comment, W - 2 * M - 130, 700, 30, 19, 'left');
      ctx.font = font(700, cf.size);
      ctx.fillText(cf.text, M + 78, boxY + boxH / 2 + 2);
    }

    // 7) 푸터(워터마크)
    ctx.strokeStyle = 'rgba(255,255,255,0.20)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(M, 1286);
    ctx.lineTo(W - M, 1286);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = font(600, 20);
    var wm = fitText(ctx, '2027 KBO 우리 팀 예상 라인업 빌더 · 나도 짜서 공유해 보세요', W - 2 * M - 210, 600, 20, 15, 'left');
    ctx.font = font(600, wm.size);
    ctx.fillText(wm.text, M, 1318);
    ctx.textAlign = 'right';
    ctx.fillStyle = C.accent;
    ctx.font = font(800, 22);
    ctx.fillText(SITE.watermark, W - M, 1318);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  function drawMarker(ctx, cx, cy, order, name, C) {
    var maxNameW = 176;
    var fit = fitText(ctx, name, maxNameW, 700, 24, 15, 'left');
    var tw = ctx.measureText(fit.text).width;
    var w = 14 + 32 + 9 + tw + 16;
    var h = 46;
    var x = cx - w / 2, y = cy - h / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.38)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    roundRect(ctx, x, y, w, h, 23);
    ctx.fillStyle = 'rgba(10,12,20,0.88)';
    ctx.fill();
    ctx.restore();
    roundRect(ctx, x, y, w, h, 23);
    ctx.strokeStyle = C.accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 14 + 16, cy, 16, 0, Math.PI * 2);
    ctx.fillStyle = C.accent;
    ctx.fill();
    ctx.fillStyle = C.onAccent;
    ctx.font = font(800, 21);
    ctx.textAlign = 'center';
    ctx.fillText(String(order), x + 14 + 16, cy + 1);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = font(700, fit.size);
    ctx.textAlign = 'left';
    ctx.fillText(fit.text, x + 14 + 32 + 9, cy + 1);
  }

  function drawDhPill(ctx, x, y, order, name, C) {
    var label = '지명타자';
    ctx.font = font(800, 19);
    var lw = ctx.measureText(label).width;
    var fit = fitText(ctx, name, 170, 700, 22, 14, 'left');
    var tw = ctx.measureText(fit.text).width;
    var h = 42;
    var circleX = x + 16 + lw + 10 + 13;
    var w = 16 + lw + 10 + 26 + 8 + tw + 16;
    roundRect(ctx, x, y, w, h, 21);
    ctx.fillStyle = 'rgba(10,12,20,0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = C.accent;
    ctx.font = font(800, 19);
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 16, y + h / 2 + 1);
    ctx.beginPath();
    ctx.arc(circleX, y + h / 2, 14, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fill();
    ctx.fillStyle = C.dark;
    ctx.font = font(800, 18);
    ctx.textAlign = 'center';
    ctx.fillText(String(order), circleX, y + h / 2 + 1);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = font(700, fit.size);
    ctx.textAlign = 'left';
    ctx.fillText(fit.text, circleX + 13 + 8, y + h / 2 + 1);
    ctx.textAlign = 'left';
  }

  function drawPitcherChip(ctx, x, y, w, h, role, name, hand, C) {
    roundRect(ctx, x, y, w, h, 14);
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // 역할(왼쪽 위) · 손(오른쪽 위)
    ctx.fillStyle = C.accent;
    ctx.font = font(700, 15);
    ctx.textAlign = 'left';
    ctx.fillText(role, x + 14, y + 16);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = font(500, 15);
    ctx.fillText(hand, x + w - 14, y + 16);
    // 이름
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    var fit = fitText(ctx, name, w - 28, 700, 23, 13, 'left');
    ctx.font = font(700, fit.size);
    ctx.fillText(fit.text, x + 14, y + h - 19);
  }

  // ── 선수 선택 모달 ──────────────────────────────────────────────────────────
  function slotLabel(ctx) {
    if (!ctx) return '선수 선택';
    if (ctx.kind === 'lineup') return ctx.index + 1 + '번 타자 · ' + POS_NAMES[state.lineup[ctx.index].pos];
    if (ctx.kind === 'rotation') return ctx.index + 1 + '선발';
    if (ctx.kind === 'closer') return '마무리';
    return '필승조 ' + (ctx.index + 1);
  }

  function openPicker(kind, index) {
    pickerCtx = { kind: kind, index: index };
    var modal = $('picker');
    if (!modal) return;
    $('picker-title').textContent = slotLabel(pickerCtx) + ' — 선수 선택';
    renderPickerList();
    // 직접 추가 폼 기본값 맞추기
    var isPit = kind !== 'lineup';
    var kindSel = $('custom-kind');
    if (kindSel) {
      kindSel.value = isPit ? 'P' : 'B';
      syncCustomForm();
    }
    modal.hidden = false;
    document.body.classList.add('modal-open');
    var first = modal.querySelector('.picker-item');
    if (first) first.focus(); else { var ci = $('custom-name'); if (ci) ci.focus(); }
  }

  function closePicker() {
    var modal = $('picker');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove('modal-open');
    pickerCtx = null;
    if (pickerReturnFocus && pickerReturnFocus.focus) {
      try { pickerReturnFocus.focus(); } catch (e) { /* ignore */ }
    }
    pickerReturnFocus = null;
  }

  function renderPickerList() {
    var list = $('picker-list');
    if (!list || !pickerCtx) return;
    var isBat = pickerCtx.kind === 'lineup';
    var items = isBat ? poolBatters() : poolPitchers();
    var cur = isBat ? state.lineup[pickerCtx.index] : Core.pitcherAt(state, pickerCtx.kind, pickerCtx.index);
    var html = items.map(function (it) {
      var usedBat = isBat ? Core.playerInLineup(state, it.name) : -1;
      var usedPit = isBat ? null : Core.playerInPitchers(state, it.name);
      var isCur = cur && cur.name === it.name;
      var where = '';
      if (isCur) where = '현재 자리';
      else if (isBat && usedBat >= 0) where = usedBat + 1 + '번 타자에 배치됨';
      else if (!isBat && usedPit) {
        where = usedPit.type === 'rotation' ? (usedPit.index + 1) + '선발에 배치됨' : usedPit.type === 'closer' ? '마무리에 배치됨' : '필승조 ' + (usedPit.index + 1) + '에 배치됨';
      }
      var posHtml = isBat ? '<span class="pos-badge">' + esc(it.pos) + '</span>' : '';
      return '<button type="button" class="picker-item' + (isCur ? ' is-current' : '') + '" data-action="pick" data-name="' + esc(it.name) + '"' +
        (it.pos ? ' data-pos="' + esc(it.pos) + '"' : '') + ' data-hand="' + esc(it.hand) + '">' +
        '<span class="pi-main">' + posHtml + '<strong>' + esc(it.name) + '</strong>' +
        '<span class="hand-badge ' + handClass(it.hand) + '">' + esc(it.hand) + '</span>' +
        (where ? '<span class="pi-where">' + esc(where) + '</span>' : '') + '</span>' +
        '<span class="pi-sub">' + esc(it.stat || '') + (it.note ? ' · ' + esc(it.note) : '') + '</span>' +
        '</button>';
    }).join('');
    list.innerHTML = html;
    var hint = $('picker-hint');
    if (hint) hint.textContent = isBat ? '로스터 풀 ' + items.length + '명 — 누르면 이 타순에 배치됩니다.' : '투수 풀 ' + items.length + '명 — 누르면 이 자리에 배치됩니다.';
  }

  // ── 직접 선수 추가 폼 ───────────────────────────────────────────────────────
  function syncCustomForm() {
    var kind = $('custom-kind') ? $('custom-kind').value : 'B';
    var posSel = $('custom-pos');
    var handSel = $('custom-hand');
    if (!posSel || !handSel) return;
    posSel.hidden = kind !== 'B';
    posSel.disabled = kind !== 'B';
    var hands = kind === 'B' ? Core.BAT_HANDS : Core.PIT_HANDS;
    var cur = handSel.value;
    handSel.innerHTML = hands.map(function (h) {
      return '<option value="' + h + '">' + (kind === 'B' ? '타석 ' : '투구 ') + h + '</option>';
    }).join('');
    if (hands.indexOf(cur) >= 0) handSel.value = cur;
  }

  function addCustomPlayer(fd) {
    var name = (fd.get('name') || '').trim().slice(0, Core.MAX_NAME);
    var kind = fd.get('kind') === 'P' ? 'P' : 'B';
    var pos = kind === 'B' ? (fd.get('pos') || 'C') : null;
    var hand = fd.get('hand') || (kind === 'B' ? '우타' : '우투');
    if (!name) { showToast('선수 이름을 입력해 주세요.'); return false; }
    if (kind === 'B' && Core.POSITIONS.indexOf(pos) < 0) pos = 'C';
    if (kind === 'B' && Core.BAT_HANDS.indexOf(hand) < 0) hand = '우타';
    if (kind === 'P' && Core.PIT_HANDS.indexOf(hand) < 0) hand = '우투';
    var pool = customOf(state.team);
    var arr = kind === 'B' ? pool.batters : pool.pitchers;
    var existing = null;
    var all = kind === 'B' ? poolBatters() : poolPitchers();
    for (var i = 0; i < all.length; i++) if (all[i].name === name) existing = all[i];
    if (!existing) {
      var item = kind === 'B'
        ? { name: name, pos: pos, hand: hand, stat: '직접 추가', note: '내가 추가한 선수' }
        : { name: name, hand: hand, stat: '직접 추가', note: '내가 추가한 선수' };
      arr.unshift(item);
      existing = item;
    }
    // 현재 열린 슬롯(모달)이 있으면 바로 배치
    if (pickerCtx) {
      var fits = (pickerCtx.kind === 'lineup') === (kind === 'B');
      if (fits) {
        if (kind === 'B') Core.assignLineupPlayer(state, pickerCtx.index, existing);
        else Core.assignPitcher(state, pickerCtx.kind, pickerCtx.index, existing);
        closePicker();
        renderAll();
        showToast('“' + name + '” 추가 후 배치했습니다.');
        return true;
      }
    }
    renderAll();
    showToast('“' + name + '” 선수를 로스터 풀에 추가했습니다.');
    return true;
  }

  // ── 링크 복사 / 다운로드 / 초기화 ───────────────────────────────────────────
  function buildShareUrl() { return Core.shareUrl(window.location.href, state); }

  function copyShareLink() {
    var url = buildShareUrl();
    function done(ok) {
      showToast(ok ? '공유 링크를 복사했습니다. 열면 같은 라인업이 복원됩니다.' : '주소창의 링크를 복사해 주세요: ' + url);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(url).then(function () { done(true); return true; }, function () {
        return legacyCopy(url).then ? legacyCopy(url).then(done) : done(legacyCopy(url));
      });
    }
    var ok = legacyCopy(url);
    done(ok);
    return ok;
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function downloadCard() {
    var canvas = $('card-canvas');
    if (!canvas) return;
    var filename = '2027-KBO-' + state.team + '-lineup.png';
    function saveBlob(blob) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 1500);
    }
    if (canvas.toBlob) {
      canvas.toBlob(function (blob) {
        if (blob) saveBlob(blob);
        else { var a = document.createElement('a'); a.href = canvas.toDataURL('image/png'); a.download = filename; a.click(); }
      }, 'image/png');
    } else {
      var a2 = document.createElement('a');
      a2.href = canvas.toDataURL('image/png');
      a2.download = filename;
      a2.click();
    }
    showToast('카드 이미지(PNG 1080×1350)를 저장합니다.');
  }

  function resetState() {
    state = Core.stateFromTeam(teamOf());
    renderAll();
    showToast('이 구단의 기본 예상 라인업으로 되돌렸습니다.');
  }

  function setTeam(id) {
    if (!DATA.teams[id]) return;
    state = Core.stateFromTeam(DATA.teams[id]);
    renderAll();
  }

  // ── 이벤트 ─────────────────────────────────────────────────────────────────
  function onClick(e) {
    var target = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!target) return;
    var action = target.getAttribute('data-action');
    var index = parseInt(target.getAttribute('data-index'), 10);
    if (action === 'team') {
      var id = target.getAttribute('data-team');
      if (id && id !== state.team) setTeam(id);
      return;
    }
    if (action === 'pick-lineup' || action === 'pick-rotation' || action === 'pick-closer' || action === 'pick-setup') {
      pickerReturnFocus = target;
      openPicker(action.slice(5), isNaN(index) ? 0 : index);
      return;
    }
    if (action === 'up' || action === 'down') {
      Core.moveLineup(state, index, action === 'up' ? -1 : 1);
      renderAll();
      focusSlot('.lineup-row', index + (action === 'up' ? -1 : 1), action === 'up' ? '.btn-up' : '.btn-down');
      return;
    }
    if (action === 'pit-up' || action === 'pit-down') {
      Core.moveItem(state.rotation, index, index + (action === 'pit-up' ? -1 : 1));
      renderAll();
      focusSlot('.pitcher-row[data-kind="rotation"]', index + (action === 'pit-up' ? -1 : 1), action === 'pit-up' ? '.btn-up' : '.btn-down');
      return;
    }
    if (action === 'pick') {
      var entry = findEntry(target.getAttribute('data-name'), pickerCtx && pickerCtx.kind !== 'lineup' ? 'P' : 'B');
      if (!entry) {
        // 직접 추가한 타자/투수가 아니어도 이름·손으로 구성
        entry = { name: target.getAttribute('data-name'), hand: target.getAttribute('data-hand') || '미정', pos: target.getAttribute('data-pos') || 'C' };
      }
      if (pickerCtx) {
        if (pickerCtx.kind === 'lineup') Core.assignLineupPlayer(state, pickerCtx.index, entry);
        else Core.assignPitcher(state, pickerCtx.kind, pickerCtx.index, entry);
        var nm = entry.name;
        closePicker();
        renderAll();
        showToast('“' + nm + '” 배치 완료');
      }
      return;
    }
    if (action === 'close-picker') { closePicker(); return; }
  }

  function focusSlot(selector, index, btnSel) {
    var rows = document.querySelectorAll(selector);
    if (!rows || !rows[index]) return;
    var btn = rows[index].querySelector(btnSel);
    if (btn && !btn.disabled) btn.focus();
  }

  function onChange(e) {
    var t = e.target;
    if (t && t.classList && t.classList.contains('pos-select')) {
      var idx = parseInt(t.getAttribute('data-index'), 10);
      Core.setLineupPos(state, idx, t.value);
      renderAll();
      var sel = document.querySelector('.pos-select[data-index="' + idx + '"]');
      if (sel) sel.focus();
      return;
    }
    if (t && t.id === 'custom-kind') { syncCustomForm(); return; }
  }

  function onInput(e) {
    if (e.target && e.target.id === 'comment-input') {
      Core.setComment(state, e.target.value);
      if (e.target.value.length > Core.MAX_COMMENT) e.target.value = state.comment;
      renderComment(true);
      drawCard($('card-canvas'), state, teamOf());
      syncHash();
    }
  }

  function onSubmit(e) {
    if (e.target && e.target.id === 'custom-form') {
      e.preventDefault();
      var fd = new FormData(e.target);
      if (addCustomPlayer(fd)) {
        var ci = $('custom-name');
        if (ci) ci.value = '';
      }
    }
  }

  function onKey(e) {
    if (e.key === 'Escape' && pickerCtx) closePicker();
  }

  // ── 초기화 ─────────────────────────────────────────────────────────────────
  function initFromLocation() {
    var fromHash = null;
    try { fromHash = Core.stateFromHash(window.location.hash); } catch (e) { fromHash = null; }
    if (fromHash && DATA.teams[fromHash.team]) {
      state = fromHash;
      return true;
    }
    var hasHash = /#.*[?&]?p=/.test(window.location.hash || '') || (window.location.hash || '').indexOf('#p=') === 0;
    state = Core.stateFromTeam(DATA.teams[DATA.meta.teamOrder[0]]);
    return hasHash ? 'invalid' : false;
  }

  function init() {
    if (!DATA || !Core) return;
    var loaded = initFromLocation();
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('input', onInput);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('keydown', onKey);
    var closeBtn = $('picker-close');
    if (closeBtn) closeBtn.addEventListener('click', closePicker);

    var dl = $('btn-download');
    if (dl) dl.addEventListener('click', downloadCard);
    var cp = $('btn-copy');
    if (cp) cp.addEventListener('click', copyShareLink);
    var rs = $('btn-reset');
    if (rs) rs.addEventListener('click', resetState);
    var pc = $('btn-preset-comment');
    if (pc) pc.addEventListener('click', function () {
      Core.setComment(state, teamOf().preset.comment);
      renderComment(false);
      drawCard($('card-canvas'), state, teamOf());
      syncHash();
      showToast('추천 코멘트를 넣었습니다.');
    });
    var redraw = $('btn-redraw');
    if (redraw) redraw.addEventListener('click', function () { drawCard($('card-canvas'), state, teamOf()); });

    var kindSel = $('custom-kind');
    if (kindSel) {
      var posSel = $('custom-pos');
      if (posSel) posSel.innerHTML = Core.POSITIONS.map(function (p) { return '<option value="' + p + '">' + p + ' · ' + POS_NAMES[p] + '</option>'; }).join('');
      syncCustomForm();
    }

    window.addEventListener('hashchange', function () {
      var s = Core.stateFromHash(window.location.hash);
      if (s && DATA.teams[s.team] && Core.encodeState(s) !== Core.encodeState(state)) {
        state = s;
        renderAll();
        showToast('공유 링크의 라인업을 불러왔습니다.');
      }
    });

    renderAll();
    if (loaded === 'invalid') showToast('공유 링크가 올바르지 않아 기본 라인업으로 열었습니다.');
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { drawCard($('card-canvas'), state, teamOf()); });
    }
  }

  window.KboApp = {
    getState: function () { return Core.cloneState(state); },
    getTeam: function () { return teamOf(); },
    setTeam: setTeam,
    resetState: resetState,
    renderAll: renderAll,
    renderCard: function () { drawCard($('card-canvas'), state, teamOf()); return $('card-canvas').toDataURL('image/png'); },
    downloadCard: downloadCard,
    buildShareUrl: buildShareUrl,
    copyShareLink: copyShareLink,
    openPicker: openPicker,
    closePicker: closePicker,
    addCustomPlayer: function (fields) {
      var fd = new FormData();
      Object.keys(fields || {}).forEach(function (k) { fd.append(k, fields[k]); });
      return addCustomPlayer(fd);
    },
    encode: function () { return Core.encodeState(state); },
    core: Core,
    data: DATA,
    site: SITE
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
