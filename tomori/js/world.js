/* 世界: 国の並び・週と街・道の地点・地図づくり（同じ種なら同じ地図）。画面には触らない */
(function (root) {
  'use strict';
  var L = root.L || require('./logic.js');
  var W = { MW: 27, MH: 56, list: [], byId: {}, party: [], pById: {}, king: null };

  W.init = function (countries, party) {
    W.list = (countries && countries.list) || [];
    W.byId = {}; W.list.forEach(function (c) { W.byId[c.id] = c; });
    W.king = countries && countries.world ? countries.world.king : null;
    W.party = (party && party.list) || [];
    W.pById = {}; W.party.forEach(function (p) { W.pById[p.id] = p; });
  };

  /* ---------- 種から決まる乱数 ---------- */
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  W.hash = hash; W.rng = rng;

  /* ---------- 国の並び: 季節に合わせ、12か月めはいつも竜の国 ---------- */
  function seasonOf(ym) { var m = +ym.slice(5, 7); return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn'; }
  W.seasonOf = seasonOf;
  W.order = function (startYm) {
    var R = rng(hash('order|' + startYm)), pools = { winter: [], spring: [], summer: [], autumn: [] }, last = null;
    W.list.forEach(function (c) { if (c.season === 'final') last = c.id; else pools[c.season].push(c.id); });
    Object.keys(pools).forEach(function (k) {       // 季節の中の順は、使い始めた年月から決まる
      var a = pools[k];
      for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    });
    var out = [], i;
    for (i = 0; i < 11; i++) { var p = pools[seasonOf(L.addMonths(startYm, i))]; out.push(p.length ? p.shift() : null); }
    var rest = pools.winter.concat(pools.spring, pools.summer, pools.autumn);
    for (i = 0; i < 11; i++) if (!out[i]) out[i] = rest.shift();
    out.push(last);
    return out;
  };
  // その月は何周めの何番め・どの国か
  W.at = function (order, startYm, ym) {
    var idx = Math.max(0, L.monthDiff(startYm, ym)), pos = idx % 12;
    return { idx: idx, lap: Math.floor(idx / 12) + 1, pos: pos, c: W.byId[order[pos]] || W.list[pos] || null, last: pos === 11 };
  };
  // その国でその周に出会う仲間（1周めは1人め、2周めは2人め）
  W.compFor = function (c, lap) { return c && c.comp ? (c.comp[lap - 1] || null) : null; };

  /* ---------- 週と街 ---------- */
  // 週は日曜はじまり。月の最初・最後の半端な週は、4日以上なら1つの街、3日以下はとなりの週にまとめる
  W.weeks = function (ym) {
    var n = L.daysInMonth(ym), len = 7 - L.dow(ym + '-01'), segs = [], d = 1;
    while (d <= n) { var to = Math.min(n, d + len - 1); segs.push([d, to]); d = to + 1; len = 7; }
    if (segs.length > 1 && segs[0][1] - segs[0][0] + 1 <= 3) { segs[1][0] = segs[0][0]; segs.shift(); }
    var last = segs[segs.length - 1];
    if (segs.length > 1 && last[1] - last[0] + 1 <= 3) { segs[segs.length - 2][1] = last[1]; segs.pop(); }
    return segs.map(function (s) { return { from: s[0], to: s[1], days: s[1] - s[0] + 1 }; });
  };
  // 街が4つの月は、4つめの話（T4）を王都の話といっしょに開く
  W.townKeys = function (n) { return n >= 5 ? ['T1', 'T2', 'T3', 'T4', 'T5'] : ['T1', 'T2', 'T3', 'T5']; };
  W.townNames = function (c, n) { return n >= 5 ? c.towns.slice(0, 5) : [c.towns[0], c.towns[1], c.towns[2], c.towns[4]]; };

  /* ---------- 道の上の地点（分） ---------- */
  // 街: その週の終わりまでに予定どおりなら着く地点。王都は95%、城（かげの竜）は100%
  W.trail = function (ym, targetH) {
    var T = Math.round(targetH * 60), wk = W.weeks(ym), n = L.daysInMonth(ym), hps = L.bossHp(targetH), acc = 0;
    var towns = wk.map(function (w, i) {
      return { i: i, pt: i === wk.length - 1 ? Math.round(T * 0.95) : Math.round(T * w.to / n), from: w.from, to: w.to, days: w.days };
    });
    var bosses = hps.map(function (h, i) { acc += h; return { i: i, hp: Math.round(h * 60), pt: Math.round(acc * 60) }; });
    var mark = Math.round(T * 0.5);
    towns.forEach(function (t) { if (Math.abs(t.pt - mark) < T * 0.04) mark = Math.round(T * 0.56); });
    return { ym: ym, T: T, towns: towns, bosses: bosses, mark: mark, hps: hps, keys: W.townKeys(wk.length) };
  };
  // before より先・after までに通りすぎた地点を、道の順に返す
  W.crossed = function (trail, before, after) {
    var out = [];
    trail.towns.forEach(function (t) { if (t.pt > before && t.pt <= after) out.push({ type: 'town', i: t.i, pt: t.pt }); });
    if (trail.mark > before && trail.mark <= after) out.push({ type: 'mark', i: 0, pt: trail.mark });
    trail.bosses.forEach(function (b) { if (b.pt > before && b.pt <= after) out.push({ type: 'boss', i: b.i, pt: b.pt }); });
    var rank = { town: 0, mark: 1, boss: 2 };
    out.sort(function (a, b) { return a.pt - b.pt || rank[a.type] - rank[b.type] || a.i - b.i; });
    return out;
  };
  W.townsReached = function (trail, min) { var n = 0; trail.towns.forEach(function (t) { if (min >= t.pt) n++; }); return n; };
  // 今日が入っている週の街（今週の目安）
  W.weekTown = function (trail, date) {
    if (date.slice(0, 7) !== trail.ym) return -1;
    var d = +date.slice(8, 10), k = -1;
    trail.towns.forEach(function (t) { if (d >= t.from && d <= t.to) k = t.i; });
    return k;
  };

  /* ---------- 地図づくり ---------- */
  // 地面 . , ;  道 #  水 ~  橋 =  ものa〜（国の feat の順）
  W.genMap = function (c, lap, ym) {
    var w = W.MW, h = W.MH, R = rng(hash('map|' + lap + '|' + ym + '|' + c.id)), x, y, i;
    var g = [];
    for (y = 0; y < h; y++) { g.push([]); for (x = 0; x < w; x++) { var r = R(); g[y].push(r < 0.8 ? '.' : r < 0.91 ? ',' : ';'); } }
    var water = c.water || 'none', sea = water === 'sea' ? (R() < 0.5 ? 'l' : 'r') : null;
    var xmin = sea === 'l' ? 9 : 4, xmax = sea === 'r' ? w - 10 : w - 5;
    function ri(a, b) { return a + Math.floor(R() * (b - a + 1)); }

    // 道: 下の門から上の城へ。たてに数マス進んで、よこに曲がる
    var road = [], turns = [];
    x = ri(xmin + 3, xmax - 3); y = h - 4;
    road.push(x, y);
    while (y > 9) {
      var up = ri(4, 7);
      if (y - up < 8) up = y - 7;
      for (i = 0; i < up; i++) { y--; road.push(x, y); }
      if (y <= 7) break;
      var nx = x, guard = 0;
      while (Math.abs(nx - x) < 4 && guard++ < 30) nx = ri(xmin, xmax);
      if (Math.abs(nx - x) < 4) nx = x < (xmin + xmax) / 2 ? xmax : xmin;
      turns.push(y);
      var step = nx > x ? 1 : -1;
      while (x !== nx) { x += step; road.push(x, y); }
    }
    while (y > 6) { y--; road.push(x, y); }
    var onRoad = {};
    for (i = 0; i < road.length; i += 2) { onRoad[road[i] + ',' + road[i + 1]] = 1; g[road[i + 1]][road[i]] = '#'; }
    function roadXAt(yy) { for (var k = 0; k < road.length; k += 2) if (road[k + 1] === yy) return road[k]; return -1; }
    function near(xx, yy, d) {
      for (var dy = -d; dy <= d; dy++) for (var dx = -d; dx <= d; dx++) if (onRoad[(xx + dx) + ',' + (yy + dy)]) return true;
      return false;
    }
    function put(xx, yy, ch) { if (xx >= 0 && xx < w && yy >= 0 && yy < h && !onRoad[xx + ',' + yy]) g[yy][xx] = ch; }

    // 海: 片がわの端。岸はでこぼこ
    if (sea) {
      var edge = 4;
      for (y = 0; y < h; y++) {
        edge = Math.max(3, Math.min(6, edge + ri(-1, 1)));
        for (x = 0; x < edge; x++) put(sea === 'l' ? x : w - 1 - x, y, '~');
      }
    }
    // 川: 道がまっすぐ上へ進むところを横切る。そこに橋をかける
    var nRiver = water === 'river' ? 1 : water === 'rivers' ? 2 : 0, usedRows = [];
    for (var rv = 0; rv < nRiver; rv++) {
      var cand = [];
      for (y = 12; y < h - 10; y++) {
        var ok = true;
        turns.forEach(function (t) { if (Math.abs(t - y) < 2) ok = false; });
        usedRows.forEach(function (u) { if (Math.abs(u - y) < 8) ok = false; });
        if (ok && roadXAt(y) >= 0) cand.push(y);
      }
      if (!cand.length) break;
      var yr = cand[Math.floor(R() * cand.length)], rx = roadXAt(yr), off = 0, prev = 0;
      usedRows.push(yr);
      for (x = 0; x < w; x++) {
        if (Math.abs(x - rx) <= 2) off = 0;
        else if (R() < 0.35) off = Math.max(-1, Math.min(1, off + (R() < 0.5 ? -1 : 1)));
        var a = Math.min(prev, off), b = Math.max(prev, off);
        for (var o = a; o <= b; o++) if (x !== rx || o === 0) { if (x === rx) g[yr][x] = '='; else put(x, yr + o, '~'); }
        prev = off;
      }
    }
    // 湖・池・泉: 道から離れたところ
    function blob(rx2, ry2, tries) {
      for (var t = 0; t < tries; t++) {
        var cx = ri(rx2 + 1, w - rx2 - 2), cy = ri(ry2 + 8, h - ry2 - 8), bad = false, xx, yy;
        for (yy = cy - ry2 - 1; yy <= cy + ry2 + 1 && !bad; yy++) for (xx = cx - rx2 - 1; xx <= cx + rx2 + 1; xx++) {
          if (onRoad[xx + ',' + yy] || (g[yy] && g[yy][xx] === '~')) { bad = true; break; }
        }
        if (bad) continue;
        for (yy = cy - ry2; yy <= cy + ry2; yy++) for (xx = cx - rx2; xx <= cx + rx2; xx++) {
          var dx = (xx - cx) / (rx2 + 0.4), dy = (yy - cy) / (ry2 + 0.4);
          if (dx * dx + dy * dy <= 1) put(xx, yy, '~');
        }
        return true;
      }
      return false;
    }
    if (water === 'lake') { if (!blob(4, 3, 80)) blob(3, 2, 80); blob(2, 1, 40); }
    if (water === 'ponds') for (i = 0; i < 6; i++) blob(ri(1, 2), 1, 40);
    if (water === 'oasis') blob(2, 1, 80);

    // 木・岩など: 道のすぐ横はあけておく
    var feats = c.feat || [];
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var ch = g[y][x];
      if (ch === '#' || ch === '~' || ch === '=') { R(); continue; }
      var roll = R();
      if (near(x, y, 1)) continue;
      var accu = 0;
      for (i = 0; i < feats.length; i++) { accu += feats[i][1]; if (roll < accu) { g[y][x] = String.fromCharCode(97 + i); break; } }
    }
    return { v: 1, c: c.id, lap: lap, ym: ym, w: w, h: h, rows: g.map(function (r) { return r.join(''); }), road: road, sea: sea };
  };
  W.roadLen = function (map) { return map.road.length / 2; };
  // 道のり（分）→ 道の何マスめか
  W.roadIndex = function (map, min, T) {
    var n = W.roadLen(map), f = T > 0 ? Math.max(0, Math.min(1, min / T)) : 0;
    return Math.round(f * (n - 1));
  };
  W.roadCell = function (map, idx) { return [map.road[idx * 2], map.road[idx * 2 + 1]]; };
  // 道の横に size×size マスの建物を置く場所（左上のマス）。水・道・ほかの建物をさける
  W.placeBeside = function (map, idx, size, taken, prefer) {
    var c = W.roadCell(map, idx), best = null;
    var sides = prefer === 'r' ? [1, -1] : [-1, 1];
    function free(x0, y0) {
      for (var yy = y0; yy < y0 + size; yy++) for (var xx = x0; xx < x0 + size; xx++) {
        if (xx < 0 || xx >= map.w || yy < 0 || yy >= map.h) return false;
        var ch = map.rows[yy].charAt(xx);
        if (ch === '#' || ch === '=' || ch === '~') return false;
        if (taken && taken[xx + ',' + yy]) return false;
      }
      return true;
    }
    for (var d = 1; d <= 3 && !best; d++) for (var s = 0; s < 2 && !best; s++) for (var dy = 0; dy >= -2 && !best; dy--) {
      var x0 = sides[s] < 0 ? c[0] - d - size + 1 : c[0] + d, y0 = c[1] - size + 1 + (dy === 0 ? 0 : dy === -1 ? 1 : -1);
      if (free(x0, y0)) best = [x0, y0];
    }
    if (!best) best = [Math.max(0, Math.min(map.w - size, c[0] - size)), Math.max(0, c[1] - size + 1)];
    if (taken) for (var yy = best[1]; yy < best[1] + size; yy++) for (var xx = best[0]; xx < best[0] + size; xx++) taken[xx + ',' + yy] = 1;
    return best;
  };
  // 門から城まで道がつながっているか（川には橋があるか）
  W.checkMap = function (map) {
    var n = W.roadLen(map), bad = [];
    for (var i = 0; i < n; i++) {
      var c = W.roadCell(map, i), ch = map.rows[c[1]].charAt(c[0]);
      if (ch !== '#' && ch !== '=') bad.push('道の上に ' + ch + '（' + c + '）');
      if (i) { var p = W.roadCell(map, i - 1); if (Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1]) !== 1) bad.push('道がとぎれた（' + i + '）'); }
    }
    var a = W.roadCell(map, 0), z = W.roadCell(map, n - 1);
    if (a[1] < map.h - 6) bad.push('門が下に無い');
    if (z[1] > 7) bad.push('城が上に無い');
    return bad;
  };

  root.W = W;
  if (typeof module !== 'undefined' && module.exports) module.exports = W;
})(typeof window !== 'undefined' ? window : globalThis);
