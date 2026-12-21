/* 2027 KBO 라인업 빌더 — 데이터 무결성 · URL 코덱 · 편집 로직 단위 테스트 (QuickJS/브라우저 공용)
 * 실행: python3 tests/run_tests.py  (data.js, core.js 를 읽어 이 파일의 runTests() 를 호출)
 */
function runTests() {
  var D = window.KBO_DATA, C = window.KboCore;
  var passed = 0, failures = [];
  function ok(cond, name) {
    if (cond) passed++;
    else failures.push(name);
  }
  function eq(a, b, name) { ok(JSON.stringify(a) === JSON.stringify(b), name + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
  function throws(fn, name) { var t = false; try { fn(); } catch (e) { t = true; } ok(t, name); }

  // ── 1. 데이터 기본 구조 ──────────────────────────────────────────────────
  ok(!!D && !!D.meta && !!D.teams, 'KBO_DATA 로드');
  eq(D.meta.teamOrder.length, 10, '구단 10개');
  eq(Object.keys(D.teams).length, 10, 'teams 객체 10개');
  eq(D.meta.asOf, '2026-12-21', '기준일 2026-12-21');
  eq(D.meta.positions.length, 9, '포지션 9개 정의');
  var HEX = /^#[0-9A-Fa-f]{6}$/;
  var BATH = ['좌타', '우타', '양타', '미정'];
  var PITH = ['좌투', '우투', '우언', '미정'];
  var MOVE_TYPES = ['in', 'out', 'keep', 'etc'];
  var teamIds = D.meta.teamOrder;
  var expectNames = { KIA: 'KIA 타이거즈', SAMSUNG: '삼성 라이온즈', LG: 'LG 트윈스', DOOSAN: '두산 베어스', KT: 'KT 위즈', SSG: 'SSG 랜더스', LOTTE: '롯데 자이언츠', HANWHA: '한화 이글스', NC: 'NC 다이노스', KIWOOM: '키움 히어로즈' };

  teamIds.forEach(function (tid) {
    var t = D.teams[tid];
    ok(!!t, tid + ' 팀 존재');
    eq(t.id, tid, tid + ' id 일치');
    eq(t.name, expectNames[tid], tid + ' 팀 이름');
    ok(typeof t.result === 'string' && t.result.length > 4, tid + ' 2026 성적 문구');
    ok(typeof t.comment === 'string' && t.comment.length > 0 && t.comment.length <= C.MAX_COMMENT, tid + ' 추천 코멘트');
    ['primary', 'dark', 'accent', 'onPrimary', 'onAccent'].forEach(function (k) {
      ok(HEX.test(t.colors[k]), tid + ' 색상 ' + k + ' 형식');
    });
    ok(t.colors.primary !== t.colors.dark, tid + ' primary/dark 구분');

    // 스토브리그 이동
    ok(Array.isArray(t.moves) && t.moves.length >= 4, tid + ' 스토브리그 항목 4개 이상');
    t.moves.forEach(function (m, i) {
      ok(MOVE_TYPES.indexOf(m.type) >= 0, tid + ' move[' + i + '] type');
      ok(m.title && m.title.length > 1 && m.detail && m.detail.length > 3, tid + ' move[' + i + '] 제목/내용');
    });

    // 프리셋 타순
    var lu = t.preset.lineup;
    ok(Array.isArray(lu) && lu.length === 9, tid + ' 타순 9명');
    var posSeen = {}, nameSeen = {};
    lu.forEach(function (b, i) {
      ok(typeof b.name === 'string' && b.name.trim().length > 0 && b.name.length <= C.MAX_NAME, tid + ' ' + (i + 1) + '번 이름');
      ok(D.meta.positions.indexOf(b.pos) >= 0, tid + ' ' + (i + 1) + '번 포지션 코드');
      ok(!posSeen[b.pos], tid + ' 포지션 중복 없음: ' + b.pos);
      ok(!nameSeen[b.name], tid + ' 타자 이름 중복 없음: ' + b.name);
      ok(BATH.indexOf(b.hand) >= 0, tid + ' ' + (i + 1) + '번 타석 손');
      posSeen[b.pos] = true; nameSeen[b.name] = true;
    });
    D.meta.positions.forEach(function (p) { ok(!!posSeen[p], tid + ' 포지션 ' + p + ' 포함'); });

    // 프리셋 투수진
    var rot = t.preset.rotation;
    ok(Array.isArray(rot) && rot.length === 5, tid + ' 5선발 존재');
    var pitSeen = {};
    rot.concat([t.preset.closer], t.preset.setup).forEach(function (p, i) {
      ok(typeof p.name === 'string' && p.name.trim().length > 0 && p.name.length <= C.MAX_NAME, tid + ' 투수' + i + ' 이름');
      ok(PITH.indexOf(p.hand) >= 0, tid + ' 투수' + i + ' 투구 손');
      ok(!pitSeen[p.name], tid + ' 투수 이름 중복 없음: ' + p.name);
      pitSeen[p.name] = true;
    });
    ok(t.preset.setup.length === 2, tid + ' 필승조 2명');
    ok(!!t.preset.closer && !!t.preset.closer.name, tid + ' 마무리 존재');
    rot.forEach(function (p) { ok(!nameSeen[p.name], tid + ' 타자·투수 이름 겹침 없음: ' + p.name); });

    // 로스터 풀
    var pb = t.pool.batters, pp = t.pool.pitchers;
    ok(pb.length >= 14, tid + ' 타자 풀 14명 이상 (' + pb.length + ')');
    ok(pp.length >= 13, tid + ' 투수 풀 13명 이상 (' + pp.length + ')');
    var poolBat = {}, poolPit = {};
    pb.forEach(function (b) {
      ok(!poolBat[b.name], tid + ' 타자 풀 이름 중복: ' + b.name);
      ok(D.meta.positions.indexOf(b.pos) >= 0, tid + ' 풀 타자 포지션: ' + b.name);
      ok(BATH.indexOf(b.hand) >= 0, tid + ' 풀 타자 손: ' + b.name);
      ok(typeof b.stat === 'string' && b.stat.length > 0, tid + ' 풀 타자 기록: ' + b.name);
      poolBat[b.name] = b;
    });
    pp.forEach(function (p) {
      ok(!poolPit[p.name], tid + ' 투수 풀 이름 중복: ' + p.name);
      ok(PITH.indexOf(p.hand) >= 0, tid + ' 풀 투수 손: ' + p.name);
      ok(typeof p.stat === 'string' && p.stat.length > 0, tid + ' 풀 투수 기록: ' + p.name);
      poolPit[p.name] = p;
    });
    lu.forEach(function (b) {
      ok(!!poolBat[b.name], tid + ' 프리셋 타자 ' + b.name + ' 풀 포함');
      ok(poolBat[b.name] && poolBat[b.name].hand === b.hand, tid + ' 프리셋 타자 ' + b.name + ' 손 일치');
    });
    rot.concat([t.preset.closer], t.preset.setup).forEach(function (p) {
      ok(!!poolPit[p.name], tid + ' 프리셋 투수 ' + p.name + ' 풀 포함');
      ok(poolPit[p.name] && poolPit[p.name].hand === p.hand, tid + ' 프리셋 투수 ' + p.name + ' 손 일치');
    });
    Object.keys(poolBat).forEach(function (n) { ok(!poolPit[n], tid + ' 풀 타자/투수 이름 겹침 없음: ' + n); });
  });

  // ── 2. 2026-12-21 스토브리그 반영 검증 ────────────────────────────────────
  function poolNames(tid) {
    var t = D.teams[tid];
    return t.pool.batters.map(function (b) { return b.name; }).concat(t.pool.pitchers.map(function (p) { return p.name; }));
  }
  function has(tid, name) { return poolNames(tid).indexOf(name) >= 0; }
  function hand(tid, name) {
    var t = D.teams[tid], all = t.pool.batters.concat(t.pool.pitchers);
    for (var i = 0; i < all.length; i++) if (all[i].name === name) return all[i].hand;
    return null;
  }
  // 영입·이적 (새 소속에 존재)
  [['KIA', '홍창기'], ['SSG', '구자욱'], ['SSG', '리스 하인즈'], ['SSG', '라이언 리차드슨'], ['SSG', '이와시타 다이키'], ['SSG', '김명신'], ['SSG', '김광현'],
   ['KIWOOM', '김호령'], ['KIWOOM', '정철원'], ['KIWOOM', '후쿠타니 코지'], ['DOOSAN', '배정대'], ['DOOSAN', '호세 수아레즈'],
   ['KT', '김기연'], ['KT', '천현재'], ['KT', '루이스 소프'], ['KT', '박성웅'], ['LOTTE', '임지열'],
   ['SAMSUNG', '브라이언 마타'], ['SAMSUNG', '박시후'], ['LG', '트리스탄 벡'], ['LG', '박민'], ['LG', '김민식'],
   ['HANWHA', '트로이 왓슨'], ['HANWHA', '제시 숄튼스'], ['NC', '제이슨 알렉산더'], ['NC', '에드워드 줄리엔']
  ].forEach(function (x) { ok(has(x[0], x[1]), '2027 영입 반영: ' + x[0] + ' ← ' + x[1]); });
  // 이탈 (옛 소속에 없어야 함)
  [['LG', '홍창기'], ['SAMSUNG', '구자욱'], ['SAMSUNG', '페덱'], ['KIA', '김호령'], ['KIA', '박민'], ['KIA', '정해영'], ['KIA', '한재승'], ['KIA', '윤도현'],
   ['KT', '배정대'], ['KT', '로건'], ['KT', '사우어'], ['KT', '스기모토'], ['DOOSAN', '김기연'], ['DOOSAN', '천현재'], ['DOOSAN', '잭로그'], ['DOOSAN', '벤자민'],
   ['DOOSAN', '세베리노'], ['DOOSAN', '카메론'], ['SSG', '에레디아'], ['SSG', '타케다'], ['SSG', '해치'], ['SSG', '박시후'], ['LOTTE', '정철원'],
   ['KIWOOM', '임지열'], ['KIWOOM', '유토'], ['KIWOOM', '브룩스'], ['HANWHA', '화이트'], ['HANWHA', '짐머맨'], ['NC', '라일리'], ['NC', '테일러'], ['NC', '블레인'],
   ['LG', '카라스코'], ['LG', '웰스'], ['LG', '치리노스']
  ].forEach(function (x) { ok(!has(x[0], x[1]), '2027 이탈 반영(옛 소속에 없음): ' + x[0] + ' ✕ ' + x[1]); });
  // 손 표기 검증(영입 선수)
  eq(hand('DOOSAN', '호세 수아레즈'), '좌투', '호세 수아레즈 좌투');
  eq(hand('LG', '트리스탄 벡'), '우투', '트리스탄 벡 우투');
  eq(hand('SSG', '김광현'), '좌투', '김광현 좌투');
  eq(hand('KT', '박성웅'), '좌투', '박성웅 좌투');
  eq(hand('NC', '에드워드 줄리엔'), '좌타', '줄리엔 좌타');
  eq(hand('KIWOOM', '김호령'), '우타', '김호령 우타');
  eq(hand('LOTTE', '레이예스'), '양타', '레이예스 양타');

  // 미확정 외국인 자리 솔직 표기
  var placeholders = [];
  teamIds.forEach(function (tid) {
    D.teams[tid].pool.batters.concat(D.teams[tid].pool.pitchers).forEach(function (p) {
      if (/\(영입 예정\)$/.test(p.name)) placeholders.push(tid + ':' + p.name + ':' + p.hand);
    });
  });
  ok(placeholders.length >= 5, '영입 예정 플레이스홀더 5개 이상 (' + placeholders.length + ')');
  ok(placeholders.indexOf('KT:외국인 투수(영입 예정):미정') >= 0, 'KT 외국인 투수 플레이스홀더');
  ok(placeholders.indexOf('NC:외국인 투수(영입 예정):미정') >= 0, 'NC 외국인 투수 플레이스홀더');
  ok(placeholders.indexOf('DOOSAN:외국인 투수(영입 예정):미정') >= 0, '두산 외국인 투수 플레이스홀더');
  ok(placeholders.indexOf('DOOSAN:외국인 타자(영입 예정):미정') >= 0, '두산 외국인 타자 플레이스홀더');
  ok(placeholders.indexOf('HANWHA:외국인 타자(영입 예정):미정') >= 0, '한화 외국인 타자 플레이스홀더');
  eq(D.teams.DOOSAN.preset.rotation[4].name, '외국인 투수(영입 예정)', '두산 5선발 자리 표기');
  eq(D.teams.KT.preset.rotation[3].name, '외국인 투수(영입 예정)', 'KT 4선발 자리 표기');
  eq(D.teams.HANWHA.preset.lineup[6].name, '외국인 타자(영입 예정)', '한화 7번 타자 자리 표기');
  eq(D.teams.NC.preset.rotation[3].name, '외국인 투수(영입 예정)', 'NC 4선발 자리 표기');

  // FA 협상 중 표기 메모
  function noteOf(tid, name) {
    var all = D.teams[tid].pool.batters.concat(D.teams[tid].pool.pitchers);
    for (var i = 0; i < all.length; i++) if (all[i].name === name) return all[i].note || '';
    return '';
  }
  ok(noteOf('LG', '박동원').indexOf('FA') >= 0, '박동원 FA 협상 중 메모');
  ok(noteOf('KT', '김민혁').indexOf('FA') >= 0, '김민혁 FA 협상 중 메모');
  ok(noteOf('NC', '권희동').indexOf('FA') >= 0, '권희동 FA 협상 중 메모');
  ok(noteOf('HANWHA', '페라자').indexOf('협상') >= 0, '페라자 재계약 협상 메모');

  // ── 3. UTF-8 / Base64URL 코덱 ────────────────────────────────────────────
  eq(C.utf8Decode(C.utf8Encode('KBO 2027 라인업 ⚾')), 'KBO 2027 라인업 ⚾', 'UTF-8 왕복(한글·이모지)');
  eq(C.b64urlFromBytes([251, 255, 190]), '-_--', 'base64url 알파벳(-_ 사용)');
  eq(C.bytesFromB64url('-_--'), [251, 255, 190], 'base64url 디코드');
  [0, 1, 2, 3, 4, 5, 10, 57].forEach(function (n) {
    var arr = []; for (var i = 0; i < n; i++) arr.push((i * 37 + 11) % 256);
    eq(C.bytesFromB64url(C.b64urlFromBytes(arr)), arr, 'base64url 랜덤 왕복 ' + n + '바이트');
  });

  teamIds.forEach(function (tid) {
    var st = C.stateFromTeam(D.teams[tid]);
    var enc = C.encodeState(st);
    ok(/^[A-Za-z0-9_-]+$/.test(enc), tid + ' 인코딩 URL-safe');
    ok(enc.length < 1200, tid + ' 인코딩 길이 1200 미만 (' + enc.length + ')');
    var dec = C.decodeState(enc);
    eq(dec, st, tid + ' 기본 상태 라운드트립');
    eq(C.stateFromHash('#p=' + enc), st, tid + ' 해시 파싱');
    eq(C.stateFromHash('p=' + enc), st, '해시 # 없는 형태');
    var url = C.shareUrl('https://example.com/?x=1#p=old', st);
    ok(url.indexOf('https://example.com/?x=1#p=' + enc) === 0, tid + ' shareUrl 기존 해시 교체');
    eq(C.decodeState(C.encodeState(st)), st, tid + ' 재인코딩 안정');
  });

  // 사용자 입력(특수문자·HTML 조각·이모지·긴 코멘트) 라운드트립
  var custom = C.stateFromTeam(D.teams.KT);
  C.assignLineupPlayer(custom, 0, { name: '외국인 타자 "A"<b>&</b>\'⚾', hand: '양타' });
  C.assignPitcher(custom, 'rotation', 3, { name: '외국인 투수(영입 예정)', hand: '좌투' });
  C.setComment(custom, '올해는 가을야구! ⚾ '.repeat(8));
  var cenc = C.encodeState(custom), cdec = C.decodeState(cenc);
  eq(cdec, custom, '특수문자·이모지 커스텀 라운드트립');
  eq(cdec.comment.length, 60, '코멘트 60자 유지');

  // 잘못된 입력 → null
  eq(C.decodeState(''), null, '빈 문자열 디코드 null');
  eq(C.decodeState('not-valid-#$%'), null, '잘못된 문자 디코드 null');
  eq(C.decodeState('AAAA'), null, '의미 없는 페이로드 null');
  eq(C.stateFromHash('#other=1'), null, '다른 해시 null');
  var good = C.stateFromTeam(D.teams.LG);
  var goodJson = C.utf8Decode(C.bytesFromB64url(C.encodeState(good)));
  var lower = goodJson.replace('"t":"LG"', '"t":"lg"');
  ok(lower !== goodJson, '테스트용 소문자 팀 코드 변조');
  eq(C.decodeState(C.b64urlFromBytes(C.utf8Encode(lower))), null, '소문자 팀 코드 페이로드 거부');
  var dupPos = goodJson.replace('"2B"', '"3B"');
  eq(C.decodeState(C.b64urlFromBytes(C.utf8Encode(dupPos))), null, '포지션 중복 페이로드 거부');
  throws(function () { var b = C.cloneState(good); b.lineup[0].pos = b.lineup[1].pos; C.encodeState(b); }, '포지션 중복 상태 인코드 거부');
  throws(function () { var b = C.cloneState(good); b.lineup[0].name = ''; C.encodeState(b); }, '빈 이름 인코드 거부');
  throws(function () { var b = C.cloneState(good); b.comment = new Array(62).join('가'); C.encodeState(b); }, '60자 초과 코멘트 인코드 거부');
  throws(function () { var b = C.cloneState(good); b.rotation[0].name = b.rotation[1].name; C.encodeState(b); }, '투수 중복 인코드 거부');
  throws(function () { var b = C.cloneState(good); b.rotation.pop(); C.encodeState(b); }, '선발 4명 인코드 거부');
  throws(function () { var b = C.cloneState(good); b.lineup[0].hand = '우투'; C.encodeState(b); }, '타자 손에 투구 손 인코드 거부');

  // 손상된 페이로드 (정상 인코딩을 잘라낸 것)
  var e0 = C.encodeState(good);
  eq(C.decodeState(e0.slice(0, Math.floor(e0.length * 0.6))), null, '잘린 페이로드 null');
  eq(C.decodeState(e0 + 'A'), null, '뒤에 문자 추가된 페이로드 null');

  // ── 4. 상태 편집 로직 ────────────────────────────────────────────────────
  var s1 = C.stateFromTeam(D.teams.KIA);
  var s2 = C.stateFromTeam(D.teams.KIA);
  s1.lineup[0].name = '변경';
  eq(s2.lineup[0].name, '홍창기', 'stateFromTeam 깊은 복사(원본 데이터 불변)');
  eq(D.teams.KIA.preset.lineup[0].name, '홍창기', '프리셋 데이터 불변');

  // 타순 위/아래 이동
  var s = C.stateFromTeam(D.teams.KIA);
  var before0 = s.lineup[0].name, before1 = s.lineup[1].name;
  ok(C.moveLineup(s, 0, 1) === true, 'moveLineup 0→1 가능');
  eq([s.lineup[0].name, s.lineup[1].name], [before1, before0], 'moveLineup 0→1 결과');
  ok(C.moveLineup(s, 0, -1) === false, 'moveLineup 0→-1 불가');
  ok(C.moveLineup(s, 8, 1) === false, 'moveLineup 8→9 불가');
  ok(C.moveLineup(s, 8, -1) === true, 'moveLineup 8→7 가능');
  eq(s.lineup.map(function (b) { return b.pos; }).sort().join(','), C.POSITIONS.slice().sort().join(','), '이동 후에도 포지션 9종 유지');

  // 선수 교체(새 선수 / 이미 배치된 선수는 스왑)
  var s = C.stateFromTeam(D.teams.KIA);
  C.assignLineupPlayer(s, 8, { name: '김규성', hand: '좌타' });
  eq(s.lineup[8].name, '김규성', '새 선수 배치');
  eq(s.lineup[8].pos, 'SS', '선수 교체 시 슬롯 포지션 유지');
  eq(s.lineup[8].hand, '좌타', '선수 교체 시 손 반영');
  var n0 = s.lineup[0].name, n8 = s.lineup[8].name, p0 = s.lineup[0].pos, p8 = s.lineup[8].pos;
  C.assignLineupPlayer(s, 8, { name: n0, hand: '좌타' });
  eq(s.lineup[8].name, n0, '이미 배치된 선수 → 대상 슬롯으로');
  eq(s.lineup[0].name, n8, '이미 배치된 선수 → 원래 슬롯으로 스왑');
  eq([s.lineup[0].pos, s.lineup[8].pos], [p0, p8], '스왑 시 포지션 유지');
  var names = s.lineup.map(function (b) { return b.name; });
  eq(names.filter(function (x, i) { return names.indexOf(x) === i; }).length, 9, '스왑 후에도 이름 9명 유일');
  ok(C.assignLineupPlayer(s, 9, { name: 'X', hand: '우타' }) === false, '범위 밖 인덱스 거부');

  // 포지션 변경(중복이면 스왑)
  var s = C.stateFromTeam(D.teams.LG);
  eq(s.lineup[1].pos, '2B', 'LG 2번 포지션 2B');
  ok(C.setLineupPos(s, 1, 'SS') === true, 'setLineupPos 2B→SS');
  eq(s.lineup[1].pos, 'SS', '대상 슬롯 SS');
  eq(s.lineup[4].pos, '2B', '기존 SS 슬롯은 2B로 스왑');
  ok(C.setLineupPos(s, 1, 'SS') === false, '같은 포지션은 변화 없음');
  ok(C.setLineupPos(s, 1, 'XX') === false, '잘못된 포지션 거부');
  eq(s.lineup.map(function (b) { return b.pos; }).sort().join(','), C.POSITIONS.slice().sort().join(','), '포지션 변경 후 9종 유일');

  // 투수 배치 (로테이션·마무리·필승조, 중복 시 스왑)
  var s = C.stateFromTeam(D.teams.KIA);
  C.assignPitcher(s, 'rotation', 4, { name: '김태형', hand: '우투' });
  eq(s.rotation[4], { name: '김태형', hand: '우투' }, '선발 교체');
  C.assignPitcher(s, 'closer', 0, { name: '조상우', hand: '우투' });
  eq(s.closer.name, '조상우', '마무리 교체');
  eq(s.setup[0].name, '성영탁', '원래 마무리는 필승조 1로 스왑');
  eq(s.setup[0].hand, '우투', '스왑 시 손 유지');
  C.assignPitcher(s, 'setup', 1, { name: '전상현', hand: '우투' });
  eq(s.setup[1].name, '전상현', '같은 자리 재선택');
  var pitNames = s.rotation.concat([s.closer], s.setup).map(function (p) { return p.name; });
  eq(pitNames.filter(function (x, i) { return pitNames.indexOf(x) === i; }).length, 8, '투수 8명 유일');
  ok(C.assignPitcher(s, 'rotation', 5, { name: 'X', hand: '우투' }) === false, '로테이션 범위 밖 거부');
  ok(C.assignPitcher(s, 'bullpen', 0, { name: 'X', hand: '우투' }) === false, '잘못된 슬롯 타입 거부');
  eq(C.pitcherAt(s, 'rotation', 4).name, '김태형', 'pitcherAt rotation');
  eq(C.pitcherAt(s, 'closer', 0).name, '조상우', 'pitcherAt closer');
  eq(C.pitcherAt(s, 'setup', 0).name, '성영탁', 'pitcherAt setup');
  eq(C.pitcherAt(s, 'nope', 0), null, 'pitcherAt 잘못된 타입 null');
  eq(C.playerInLineup(s, '홍창기'), 0, 'playerInLineup');
  eq(C.playerInLineup(s, '없는선수'), -1, 'playerInLineup 없음');
  eq(C.playerInPitchers(s, '조상우'), { type: 'closer', index: 0 }, 'playerInPitchers closer');
  eq(C.playerInPitchers(s, '성영탁'), { type: 'setup', index: 0 }, 'playerInPitchers setup');
  eq(C.playerInPitchers(s, '홍창기'), null, 'playerInPitchers 없음');

  // 코멘트 정리·길이 제한
  var s = C.stateFromTeam(D.teams.SSG);
  eq(C.setComment(s, '  우승 가자!\n\t '), '우승 가자!', '코멘트 공백·제어문자 정리');
  eq(C.setComment(s, '가'.repeat(80)).length, 60, '코멘트 60자 제한');
  ok(C.validateState(s).ok, '정리된 상태 유효');

  // 커스텀 상태도 유효성 검사 통과
  var cs = C.stateFromTeam(D.teams.NC);
  C.assignLineupPlayer(cs, 6, { name: '새 외국인 타자', hand: '미정' });
  ok(C.validateState(cs).ok, '사용자 추가 선수 상태 유효');
  eq(C.validateState(null).ok, false, 'null 상태 거부');
  eq(C.validateState({}).ok, false, '빈 객체 거부');

  return JSON.stringify({ passed: passed, failed: failures.length, failures: failures.slice(0, 80) });
}
