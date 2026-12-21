/* 2027 KBO 예상 라인업 카드 빌더 — 순수 로직(상태 관리·URL 코덱)
 * 브라우저(window.KboCore)와 QuickJS 테스트에서 함께 사용한다.
 * 외부 라이브러리 없이 UTF-8 + Base64URL 인코딩을 직접 구현해 오프라인에서도 동작한다.
 */
(function (root) {
  'use strict';

  var POSITIONS = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'];
  var BAT_HANDS = ['좌타', '우타', '양타', '미정'];
  var PIT_HANDS = ['좌투', '우투', '우언', '미정'];
  var SLOT_TYPES = { rotation: 5, closer: 1, setup: 2 };
  var MAX_NAME = 24;
  var MAX_COMMENT = 60;
  var HASH_PREFIX = '#p=';
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

  // ── UTF-8 / Base64URL ──────────────────────────────────────────────────────
  function utf8Encode(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        var c2 = str.charCodeAt(i + 1);
        if (c2 >= 0xdc00 && c2 <= 0xdfff) {
          c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
          i++;
        }
      }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }

  function utf8Decode(bytes) {
    var out = '';
    var i = 0;
    while (i < bytes.length) {
      var b = bytes[i++];
      if (b < 0x80) out += String.fromCharCode(b);
      else if (b >= 0xc0 && b < 0xe0) {
        if (i >= bytes.length) throw new Error('truncated');
        var b1 = bytes[i++];
        out += String.fromCharCode(((b & 31) << 6) | (b1 & 63));
      } else if (b >= 0xe0 && b < 0xf0) {
        if (i + 1 >= bytes.length) throw new Error('truncated');
        var b1b = bytes[i++], b2 = bytes[i++];
        out += String.fromCharCode(((b & 15) << 12) | ((b1b & 63) << 6) | (b2 & 63));
      } else if (b >= 0xf0 && b < 0xf8) {
        if (i + 2 >= bytes.length) throw new Error('truncated');
        var x1 = bytes[i++], x2 = bytes[i++], x3 = bytes[i++];
        var cp = ((b & 7) << 18) | ((x1 & 63) << 12) | ((x2 & 63) << 6) | (x3 & 63);
        cp -= 0x10000;
        out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 1023));
      } else {
        throw new Error('bad utf8');
      }
    }
    return out;
  }

  function b64urlFromBytes(bytes) {
    var out = '';
    var i = 0;
    for (; i + 2 < bytes.length; i += 3) {
      var n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
      out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
    }
    var rem = bytes.length - i;
    if (rem === 1) {
      var a = bytes[i] << 16;
      out += B64[(a >> 18) & 63] + B64[(a >> 12) & 63];
    } else if (rem === 2) {
      var b = (bytes[i] << 16) | (bytes[i + 1] << 8);
      out += B64[(b >> 18) & 63] + B64[(b >> 12) & 63] + B64[(b >> 6) & 63];
    }
    return out;
  }

  function bytesFromB64url(str) {
    if (typeof str !== 'string' || str.length % 4 === 1) throw new Error('bad length');
    var out = [];
    var i = 0;
    while (i < str.length) {
      var chunk = str.slice(i, i + 4);
      var n = 0;
      for (var k = 0; k < 4; k++) {
        var ch = k < chunk.length ? chunk.charAt(k) : '=';
        var v;
        if (ch === '=') v = 0;
        else {
          v = B64.indexOf(ch);
          if (v < 0) throw new Error('bad char');
        }
        if (k < chunk.length && ch === '=') throw new Error('bad char');
        n = (n << 6) | v;
      }
      if (chunk.length >= 2) out.push((n >> 16) & 255);
      if (chunk.length >= 3) out.push((n >> 8) & 255);
      if (chunk.length >= 4) out.push(n & 255);
      i += 4;
    }
    return out;
  }

  // ── 상태 기본값 / 복사 ─────────────────────────────────────────────────────
  function stateFromTeam(team) {
    var p = team.preset;
    return {
      team: team.id,
      comment: p.comment,
      lineup: p.lineup.map(function (b) { return { name: b.name, pos: b.pos, hand: b.hand }; }),
      rotation: p.rotation.map(function (b) { return { name: b.name, hand: b.hand }; }),
      closer: { name: p.closer.name, hand: p.closer.hand },
      setup: p.setup.map(function (b) { return { name: b.name, hand: b.hand }; })
    };
  }

  function cloneState(s) {
    return {
      team: s.team,
      comment: s.comment,
      lineup: s.lineup.map(function (b) { return { name: b.name, pos: b.pos, hand: b.hand }; }),
      rotation: s.rotation.map(function (b) { return { name: b.name, hand: b.hand }; }),
      closer: { name: s.closer.name, hand: s.closer.hand },
      setup: s.setup.map(function (b) { return { name: b.name, hand: b.hand }; })
    };
  }

  function isString(v) { return typeof v === 'string'; }

  function cleanText(v) {
    return isString(v) ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim() : '';
  }

  function validateState(s) {
    if (!s || typeof s !== 'object') return { ok: false, error: 'state 없음' };
    if (!isString(s.team) || !/^[A-Z]{2,8}$/.test(s.team)) return { ok: false, error: '구단 코드 오류' };
    if (!isString(s.comment) || s.comment.length > MAX_COMMENT) return { ok: false, error: '코멘트 길이 오류' };
    if (!Array.isArray(s.lineup) || s.lineup.length !== 9) return { ok: false, error: '타순 9명 오류' };
    var seenPos = {}, seenBat = {};
    for (var i = 0; i < 9; i++) {
      var b = s.lineup[i];
      if (!b || !isString(b.name) || !b.name.trim() || b.name.length > MAX_NAME) return { ok: false, error: '타자 이름 오류' };
      if (POSITIONS.indexOf(b.pos) < 0) return { ok: false, error: '포지션 오류' };
      if (BAT_HANDS.indexOf(b.hand) < 0) return { ok: false, error: '타자 손 오류' };
      if (seenPos[b.pos]) return { ok: false, error: '포지션 중복' };
      if (seenBat[b.name]) return { ok: false, error: '타자 중복' };
      seenPos[b.pos] = true;
      seenBat[b.name] = true;
    }
    if (!Array.isArray(s.rotation) || s.rotation.length !== 5) return { ok: false, error: '선발 5명 오류' };
    if (!s.closer || typeof s.closer !== 'object') return { ok: false, error: '마무리 오류' };
    if (!Array.isArray(s.setup) || s.setup.length !== 2) return { ok: false, error: '필승조 2명 오류' };
    var pitchers = s.rotation.concat([s.closer]).concat(s.setup);
    var seenPit = {};
    for (var j = 0; j < pitchers.length; j++) {
      var p = pitchers[j];
      if (!p || !isString(p.name) || !p.name.trim() || p.name.length > MAX_NAME) return { ok: false, error: '투수 이름 오류' };
      if (PIT_HANDS.indexOf(p.hand) < 0) return { ok: false, error: '투수 손 오류' };
      if (seenPit[p.name]) return { ok: false, error: '투수 중복' };
      seenPit[p.name] = true;
    }
    return { ok: true, error: '' };
  }

  // ── URL 해시 인코딩 ────────────────────────────────────────────────────────
  function toPayload(s) {
    return {
      t: s.team,
      c: s.comment,
      l: s.lineup.map(function (b) { return [b.name, b.pos, b.hand]; }),
      r: s.rotation.map(function (b) { return [b.name, b.hand]; }),
      cl: [s.closer.name, s.closer.hand],
      s: s.setup.map(function (b) { return [b.name, b.hand]; })
    };
  }

  function fromPayload(o) {
    if (!o || typeof o !== 'object') return null;
    if (!Array.isArray(o.l) || !Array.isArray(o.r) || !Array.isArray(o.s) || !Array.isArray(o.cl)) return null;
    if (o.l.length !== 9 || o.r.length !== 5 || o.s.length !== 2) return null;
    var st = {
      team: o.t,
      comment: isString(o.c) ? o.c : '',
      lineup: o.l.map(function (x) { return Array.isArray(x) ? { name: x[0], pos: x[1], hand: x[2] } : x; }),
      rotation: o.r.map(function (x) { return Array.isArray(x) ? { name: x[0], hand: x[1] } : x; }),
      closer: Array.isArray(o.cl) ? { name: o.cl[0], hand: o.cl[1] } : o.cl,
      setup: o.s.map(function (x) { return Array.isArray(x) ? { name: x[0], hand: x[1] } : x; })
    };
    var v = validateState(st);
    return v.ok ? st : null;
  }

  function encodeState(state) {
    var v = validateState(state);
    if (!v.ok) throw new Error('encode: ' + v.error);
    var json = JSON.stringify(toPayload(state));
    return b64urlFromBytes(utf8Encode(json));
  }

  function decodeState(str) {
    if (!isString(str) || !str) return null;
    try {
      var json = utf8Decode(bytesFromB64url(str));
      var obj = JSON.parse(json);
      return fromPayload(obj);
    } catch (e) {
      return null;
    }
  }

  function shareUrl(baseUrl, state) {
    var base = String(baseUrl || '').split('#')[0];
    return base + HASH_PREFIX + encodeState(state);
  }

  function stateFromHash(hash) {
    if (!isString(hash)) return null;
    var h = hash.charAt(0) === '#' ? hash.slice(1) : hash;
    if (h.indexOf('p=') === 0) h = h.slice(2);
    else if (h.indexOf('lineup=') === 0) h = h.slice(7);
    else return null;
    return decodeState(decodeURIComponent(h));
  }

  // ── 편집 도우미 ────────────────────────────────────────────────────────────
  function moveItem(arr, from, to) {
    if (to < 0 || to >= arr.length || from < 0 || from >= arr.length || from === to) return false;
    var item = arr.splice(from, 1)[0];
    arr.splice(to, 0, item);
    return true;
  }

  // 타순 슬롯에 선수를 배치. 이미 다른 타순에 있는 선수면 두 슬롯을 맞바꾼다(이름 중복 방지).
  function assignLineupPlayer(state, index, entry) {
    if (index < 0 || index > 8 || !entry || !entry.name) return false;
    var hand = BAT_HANDS.indexOf(entry.hand) >= 0 ? entry.hand : '미정';
    var other = -1;
    for (var i = 0; i < 9; i++) if (i !== index && state.lineup[i].name === entry.name) other = i;
    if (other >= 0) {
      var prev = state.lineup[index];
      state.lineup[index] = { name: entry.name, pos: state.lineup[index].pos, hand: hand };
      state.lineup[other] = { name: prev.name, pos: state.lineup[other].pos, hand: prev.hand };
      return true;
    }
    state.lineup[index].name = entry.name;
    state.lineup[index].hand = hand;
    return true;
  }

  // 포지션 변경: 다른 슬롯이 이미 그 포지션이면 두 슬롯의 포지션을 맞바꾼다(9개 포지션 유일 유지).
  function setLineupPos(state, index, pos) {
    if (index < 0 || index > 8 || POSITIONS.indexOf(pos) < 0) return false;
    var cur = state.lineup[index].pos;
    if (cur === pos) return false;
    var other = -1;
    for (var i = 0; i < 9; i++) if (i !== index && state.lineup[i].pos === pos) other = i;
    state.lineup[index].pos = pos;
    if (other >= 0) state.lineup[other].pos = cur;
    return true;
  }

  function moveLineup(state, index, dir) {
    return moveItem(state.lineup, index, index + dir);
  }

  function pitcherSlots(state) {
    return {
      rotation: state.rotation,
      closer: [state.closer],
      setup: state.setup
    };
  }

  // 투수 슬롯 배치: type = 'rotation' | 'closer' | 'setup'
  function assignPitcher(state, type, index, entry) {
    if (!entry || !entry.name) return false;
    var slots = pitcherSlots(state);
    if (!slots[type] || index < 0 || index >= slots[type].length) return false;
    var hand = PIT_HANDS.indexOf(entry.hand) >= 0 ? entry.hand : '미정';
    var target = slots[type][index];
    // 다른 슬롯에 같은 선수가 있으면 맞바꾼다.
    var all = [];
    ['rotation', 'closer', 'setup'].forEach(function (t) {
      slots[t].forEach(function (p, i) { all.push({ type: t, index: i, ref: p }); });
    });
    for (var k = 0; k < all.length; k++) {
      var a = all[k];
      if (a.ref === target) continue;
      if (a.ref.name === entry.name) {
        var prev = { name: target.name, hand: target.hand };
        target.name = entry.name;
        target.hand = hand;
        a.ref.name = prev.name;
        a.ref.hand = prev.hand;
        return true;
      }
    }
    target.name = entry.name;
    target.hand = hand;
    return true;
  }

  function pitcherAt(state, type, index) {
    if (type === 'rotation') return state.rotation[index];
    if (type === 'closer') return state.closer;
    if (type === 'setup') return state.setup[index];
    return null;
  }

  function setComment(state, text) {
    state.comment = cleanText(String(text == null ? '' : text)).slice(0, MAX_COMMENT);
    return state.comment;
  }

  function playerInLineup(state, name) {
    for (var i = 0; i < 9; i++) if (state.lineup[i].name === name) return i;
    return -1;
  }

  function playerInPitchers(state, name) {
    var slots = pitcherSlots(state);
    var types = ['rotation', 'closer', 'setup'];
    for (var t = 0; t < types.length; t++) {
      var arr = slots[types[t]];
      for (var i = 0; i < arr.length; i++) if (arr[i].name === name) return { type: types[t], index: i };
    }
    return null;
  }

  var api = {
    POSITIONS: POSITIONS,
    BAT_HANDS: BAT_HANDS,
    PIT_HANDS: PIT_HANDS,
    SLOT_TYPES: SLOT_TYPES,
    MAX_NAME: MAX_NAME,
    MAX_COMMENT: MAX_COMMENT,
    HASH_PREFIX: HASH_PREFIX,
    utf8Encode: utf8Encode,
    utf8Decode: utf8Decode,
    b64urlFromBytes: b64urlFromBytes,
    bytesFromB64url: bytesFromB64url,
    stateFromTeam: stateFromTeam,
    cloneState: cloneState,
    validateState: validateState,
    encodeState: encodeState,
    decodeState: decodeState,
    shareUrl: shareUrl,
    stateFromHash: stateFromHash,
    moveItem: moveItem,
    assignLineupPlayer: assignLineupPlayer,
    setLineupPos: setLineupPos,
    moveLineup: moveLineup,
    assignPitcher: assignPitcher,
    pitcherAt: pitcherAt,
    setComment: setComment,
    playerInLineup: playerInLineup,
    playerInPitchers: playerInPitchers
  };

  root.KboCore = api;
})(typeof window !== 'undefined' ? window : this);
