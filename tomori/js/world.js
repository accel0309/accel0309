/* 世界を作る計算（parts/countries・parts/map・parts/bosses）。画面も db も触らない。
   乱数は必ず「種の文字列」から作り、Math.random() は使わない。同じ種なら何度作っても1マスも変わらない */
(function (root) {
  'use strict';
  var WG = { W: 27, H: 48, V: 1 }, W = 27, H = 48, N = W * H;

  /* ---------- 乱数（xmur3 → mulberry32） ---------- */
  function xmur3(str) {
    for (var i = 0, h = 1779033703 ^ str.length; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    return function () { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
  }
  function mulberry32(a) { return function () { var t = a += 0x6D2B79F5; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function seedInt(s) { return xmur3(s)(); }
  function rng(s) { var r = mulberry32(seedInt(s)); r.int = function (a, b) { return a + Math.floor(r() * (b - a + 1)); }; r.pick = function (arr) { return arr[Math.floor(r() * arr.length)]; }; return r; }
  function shuffle(arr, r) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  WG.rng = rng; WG.seedInt = seedInt; WG.shuffle = shuffle;

  /* ---------- 値ノイズ（4段重ね）。足し算・かけ算だけで作る（端末で結果が変わらないように） ---------- */
  function hash2(seed, x, y) { var h = seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
  function vnoise(seed, x, y) {
    var x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = hash2(seed, x0, y0), b = hash2(seed, x0 + 1, y0), c = hash2(seed, x0, y0 + 1), d = hash2(seed, x0 + 1, y0 + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fbm(seed, x, y, cell) { var s = 0, amp = 1, tot = 0, f = 1 / cell; for (var o = 0; o < 4; o++) { s += amp * vnoise((seed + o * 1013) | 0, x * f, y * f); tot += amp; amp *= 0.5; f *= 2; } return s / tot; }

  /* ---------- タイル（番号は保存に使う。並びを変えない） ---------- */
  var NAMES = ['sea', 'lake', 'river', 'ice', 'swamp', 'lava', 'cloud', 'grass', 'snow', 'sand', 'flower', 'field', 'stone', 'forest', 'conifer', 'orchard', 'palm', 'big_tree', 'mushroom', 'dead_tree',
    'hill', 'mountain', 'peak', 'volcano', 'rock', 'crystal', 'windmill', 'dune', 'hedge', 'cactus', 'ruin', 'road', 'bridge', 'chasm'];
  var T = {}; NAMES.forEach(function (n, i) { T[n] = i; });
  var COST = [24, 22, 7, 9, 4, 90, 18, 1, 1.2, 1.4, 1.1, 1.3, 1.3, 2.6, 2.6, 2, 2, 6, 2.5, 2, 2.5, 11, 40, 80, 6, 3, 6, 2, 3, 2, 4, 1, 1, 20];
  function isWater(t) { return t <= 6 || t === 33; }
  WG.T = T; WG.NAMES = NAMES; WG.isWater = isWater;
  // 国の地形キーごとの決まり（parts/map 3章）
  var KEYS = {
    snow: { ground: 'snow', hills: 4, peak: true }, hills_road: { ground: 'grass', hills: 14, sea: true }, deep_forest: { ground: 'grass', hills: 4, riverRoad: true },
    flower_hills: { ground: 'grass', hills: 10 }, grassland: { ground: 'grass', hills: 6 }, waterland: { ground: 'grass', hills: 4 }, coast: { ground: 'grass', hills: 4, sea: true },
    desert: { ground: 'sand', hills: 4 }, moon_lake: { ground: 'grass', hills: 5 }, valley_farm: { ground: 'grass', hills: 6, riverRoad: true }, wasteland: { ground: 'grass', hills: 6 },
    dragon_peaks: { ground: 'stone', hills: 4, peak: true }
  };
  function idx(x, y) { return y * W + x; }
  function inside(x, y) { return x >= 0 && y >= 0 && x < W && y < H; }
  var DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];                                    // 上・右・下・左（道のつながり 1・2・4・8）
  function bump(d, r) { var t = 1 - d / r; return t <= 0 ? 0 : t * t * (3 - 2 * t); }
  function dist(x, y, cx, cy) { return Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)); }
  // 並べかえ（同じ値の時はマスの番号順。端末で順番が変わらないように）
  function ranked(cells, val, desc) { return cells.slice().sort(function (a, b) { var d = desc ? val[b] - val[a] : val[a] - val[b]; return d || a - b; }); }

  /* ---------- 5章 地形 ---------- */
  function terrain(cd, seed) {
    var key = cd.terrain_key, K = KEYS[key], wt = cd.terrain.weights, GROUND = T[K.ground];
    var sE = seedInt(seed + '|E'), sM = seedInt(seed + '|M'), sA = seedInt(seed + '|A'), r = rng(seed + '|terrain');
    var E = new Float64Array(N), M = new Float64Array(N), A = new Float64Array(N), base = new Int8Array(N), obj = new Int8Array(N), i, x, y, k;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) { i = idx(x, y); E[i] = fbm(sE, x, y, 9); M[i] = fbm(sM, x, y, 6); A[i] = fbm(sA, x, y, 5); base[i] = GROUND; obj[i] = -1; }
    function cnt(pct) { return Math.round(N * (pct || 0) / 100); }
    function each(f) { for (var yy = 0; yy < H; yy++) for (var xx = 0; xx < W; xx++) f(xx, yy, idx(xx, yy)); }
    function free(j) { return !isWater(base[j]) && obj[j] < 0; }
    function disc(cx, cy, rad, f) { for (var yy = Math.floor(cy - rad); yy <= cy + rad; yy++) for (var xx = Math.floor(cx - rad); xx <= cx + rad; xx++) if (inside(xx, yy) && dist(xx, yy, cx, cy) <= rad) f(xx, yy, idx(xx, yy)); }
    var pre = [], spots = [], wall = null, bigs = [];                              // pre＝先に引く川（[マス…]）

    // 2. 形づけ
    if (key === 'snow') { var c1 = [13 + r() * 4 - 2, 24 + r() * 6 - 3]; each(function (x, y, i) { E[i] += 0.28 * (1 - y / (H - 1)) - 0.75 * bump(dist(x, y, c1[0], c1[1]), 8.5); }); }
    else if (key === 'hills_road') { var cxh = r() < 0.5 ? 0 : W - 1; each(function (x, y, i) { E[i] -= 0.9 * bump(dist(x, y * 0.9, cxh, 0), 19); }); }
    else if (key === 'deep_forest' || key === 'valley_farm') {
      if (key === 'valley_farm') each(function (x, y, i) { var d = Math.abs(x - 13) / 13; E[i] += 0.55 * d * d; });
      var rx = key === 'valley_farm' ? r.int(11, 15) : r.int(8, 18), line = [], drift = 0;
      for (y = 0; y < H; y++) {                                                    // 上の端から下の端まで、ゆらゆら1本
        line.push(idx(rx, y));
        if (y % 2 === 1) { drift += r.int(-1, 1); drift = Math.max(-1, Math.min(1, drift)); var lo = key === 'valley_farm' ? 9 : 5, hi = key === 'valley_farm' ? 17 : 21, nx = Math.max(lo, Math.min(hi, rx + drift)); if (nx !== rx) { rx = nx; line.push(idx(rx, y)); } }
      }
      pre.push(line);
    }
    else if (key === 'waterland') { for (k = 0; k < 2; k++) { var lx = r.int(5, 21), ly = k === 0 ? r.int(8, 18) : r.int(28, 38); (function (lx, ly) { each(function (x, y, i) { E[i] -= 0.7 * bump(dist(x, y, lx, ly), 7.5); }); })(lx, ly); } }
    else if (key === 'coast') {
      var isl = [], n = r.int(5, 6), side = r() < 0.5 ? 1 : -1;
      for (k = 0; k < n; k++) { isl.push([13 + side * r.int(2, 7), 37 - Math.round((k + 0.5) * 27 / n) + r.int(-1, 1), 2.6 + r() * 1.2]); side = -side; }
      each(function (x, y, i) {
        var band = y < 10 ? 0.8 - 0.05 * y : y > H - 11 ? 0.8 - 0.05 * (H - 1 - y) : 0, v = E[i] * 0.3 + band;       // 上と下だけ陸、間は海
        for (var q = 0; q < isl.length; q++) v += 0.75 * bump(dist(x, y, isl[q][0], isl[q][1]), isl[q][2] + 1.4);
        E[i] = v;
      });
    }
    else if (key === 'desert') { var cy0 = r.int(16, 30), sl = (r() - 0.5) * 0.5; each(function (x, y, i) { var d = Math.abs(y - (cy0 + (x - 13) * sl + 2.5 * (vnoise(sE + 77, x / 5, 0) - 0.5))); E[i] += 0.5 * bump(d, 2.2); }); }
    else if (key === 'moon_lake') { var c2 = [13 + r() * 3 - 1.5, 24 + r() * 5 - 2.5]; each(function (x, y, i) { E[i] -= 0.8 * bump(dist(x, y, c2[0], c2[1]), 10); }); }
    else if (key === 'wasteland') { wall = []; var wy = r.int(20, 28); for (x = 0; x < W; x++) { if (x % 3 === 1) wy = Math.max(18, Math.min(30, wy + r.int(-1, 1))); if (r() >= 0.2) wall.push(idx(x, wy)); } }
    else if (key === 'dragon_peaks') each(function (x, y, i) { E[i] += 0.7 * (1 - y / (H - 1)); });

    // 3. 水（E の低い順）。花の国の池・砂の国のオアシスは 6 で作る
    var all = []; for (i = 0; i < N; i++) all.push(i);
    var waterPct = key === 'desert' || key === 'flower_hills' ? 0 : (wt.sea || 0) + (wt.lake || 0), low = ranked(all, E, false);
    for (k = 0; k < cnt(waterPct); k++) base[low[k]] = T.lake;
    if (K.sea) {                                                                   // 地図の縁からたどれる水＝海
      var q = [], seen = new Uint8Array(N);
      each(function (x, y, i) { if ((x === 0 || y === 0 || x === W - 1 || y === H - 1) && base[i] === T.lake) { q.push(i); seen[i] = 1; } });
      while (q.length) { i = q.pop(); base[i] = T.sea; for (k = 0; k < 4; k++) { x = i % W + DIR[k][0]; y = Math.floor(i / W) + DIR[k][1]; if (inside(x, y) && !seen[idx(x, y)] && base[idx(x, y)] === T.lake) { seen[idx(x, y)] = 1; q.push(idx(x, y)); } } }
    }
    if (key === 'snow') for (i = 0; i < N; i++) if (base[i] === T.lake) base[i] = T.ice;
    if (key === 'dragon_peaks') {                                                  // 下半分の帯の低い所を雲海に
      var bandCells = []; each(function (x, y, i) { if (y >= 26 && y <= 38) bandCells.push(i); });
      ranked(bandCells, E, false).slice(0, Math.round(bandCells.length * 0.42)).forEach(function (j) { base[j] = T.cloud; });
    }
    if (key === 'grassland') {                                                     // 大地の裂け目1本（端から端まで。道は吊り橋で渡る）
      var gy = r.int(18, 30);
      for (x = 0; x < W; x++) { if (x % 2 === 1) { var ny = Math.max(16, Math.min(32, gy + r.int(-1, 1))); if (ny !== gy) { base[idx(x, gy)] = T.chasm; gy = ny; } } base[idx(x, gy)] = T.chasm; }
    }

    // 4. 山・岩・丘（陸の、E の高い順）
    var land = all.filter(function (j) { return !isWater(base[j]); }), high = ranked(land, E, true), nM = cnt(wt.mountain), nR = cnt(wt.rock), nH = cnt(K.hills), p = 0;
    for (k = 0; k < nM && p < high.length; k++, p++) obj[high[p]] = K.peak && k < Math.round(nM * 0.35) ? T.peak : T.mountain;
    for (k = 0; k < nR && p < high.length; k++, p++) obj[high[p]] = T.rock;
    for (k = 0; k < nH && p < high.length; k++, p++) obj[high[p]] = T.hill;
    var volc = [];
    if (key === 'dragon_peaks') {                                                  // 雪の峰から3つを火の山に（はなして置く）
      var peaks = shuffle(all.filter(function (j) { return obj[j] === T.peak && Math.floor(j / W) > 5; }), r);
      peaks.forEach(function (j) { if (volc.length < 3 && volc.every(function (v) { return dist(j % W, Math.floor(j / W), v % W, Math.floor(v / W)) >= 7; })) { volc.push(j); obj[j] = T.volcano; } });
    }

    // 5. 川（先に引く1本 → 運河 → 山や丘から低い方へ）
    var RIVER = key === 'snow' ? T.ice : T.river, nRv = cnt(wt.river), made = 0;
    function wet(j, t) { if (!isWater(base[j])) { base[j] = t; obj[j] = -1; made++; return true; } return false; }
    pre.forEach(function (line) { line.forEach(function (j) { wet(j, RIVER); }); });
    if (key === 'waterland') {
      var canal = Math.round(nRv * 0.45), horiz = r() < 0.5, used = [], guard = 0;
      while (made < canal - 10 && guard++ < 12) {                                  // まっすぐな運河を、横・縦と交互に
        var at = -1;
        for (var tr2 = 0; tr2 < 20 && at < 0; tr2++) { var cv = horiz ? r.int(6, H - 7) : r.int(4, W - 5); if (!used.some(function (u) { return u[0] === horiz && Math.abs(u[1] - cv) < 6; })) at = cv; }
        if (at >= 0) { used.push([horiz, at]); for (k = 0; k < (horiz ? W : H); k++) wet(horiz ? idx(k, at) : idx(at, k), T.river); }
        horiz = !horiz;
      }
    }
    function flow(src, t, maxLen, stopAtWater) {
      var cur = src, been = {}, len = 0; been[cur] = 1;
      while (len < maxLen) {
        var best = -1, bx = cur % W, by = Math.floor(cur / W);
        for (var d = 0; d < 4; d++) {
          var xx = bx + DIR[d][0], yy = by + DIR[d][1]; if (!inside(xx, yy)) return len;
          var j = idx(xx, yy), touch = 0; if (been[j]) continue;
          for (var e = 0; e < 4; e++) { var x2 = xx + DIR[e][0], y2 = yy + DIR[e][1]; if (inside(x2, y2) && been[idx(x2, y2)] && idx(x2, y2) !== cur) touch++; }
          if (touch) continue;                                                     // 自分の流れのとなりには戻らない（川がかたまりにならず、線になる）
          if (best < 0 || E[j] < E[best] || (E[j] === E[best] && j < best)) best = j;
        }
        if (best < 0) return len;
        been[best] = 1; cur = best;
        if (isWater(base[cur]) && base[cur] !== T.cloud) { if (stopAtWater) return len; continue; }
        if (base[cur] === T.cloud) return len;
        base[cur] = t; obj[cur] = -1; made++; len++;
        if (t !== T.lava && made >= nRv) return len;
      }
      return len;
    }
    var srcs = shuffle(all.filter(function (j) { return obj[j] === T.mountain || obj[j] === T.peak || obj[j] === T.hill; }), r);
    for (k = 0; k < 16 && made < nRv && k < srcs.length; k++) flow(srcs[k], RIVER, 60, true);
    if (key === 'dragon_peaks') { var keepMade = made; volc.forEach(function (v) { flow(v, T.lava, 30, true); }); made = keepMade; }

    // 6. 池（花の国）・オアシス（砂の国。まわりにヤシ）
    if (key === 'flower_hills' || key === 'desert') {
      var per = cnt(wt.lake) / 3, rad = Math.sqrt(per / 3.14159), tries = 0;
      while (spots.length < 3 && tries++ < 200) {
        var ox = r.int(4, W - 5), oy = r.int(7 + spots.length * 11, 14 + spots.length * 11);
        if (obj[idx(ox, oy)] === T.mountain || obj[idx(ox, oy)] === T.peak) continue;
        spots.push([ox, oy, rad]);
      }
      spots.forEach(function (s) {
        disc(s[0], s[1], s[2], function (x, y, j) { base[j] = T.lake; obj[j] = -1; });
        if (key === 'desert') disc(s[0], s[1], s[2] + 1.8, function (x, y, j) { if (!isWater(base[j]) && obj[j] !== T.mountain && r() < 0.55) { obj[j] = T.palm; } });
      });
    }

    // 水が足りない時は、湖（海）のふちの低い陸から水にして、割合を合わせる
    var wantWater = cnt((wt.sea || 0) + (wt.lake || 0) + (wt.river || 0)), nowWater = 0, guardW = 0;
    for (i = 0; i < N; i++) if (base[i] === T.sea || base[i] === T.lake || base[i] === T.river || base[i] === T.ice) nowWater++;
    while (nowWater < wantWater - cnt(1) && guardW++ < 400) {
      var bestW = -1, typeW = 0;
      for (i = 0; i < N; i++) {
        if (isWater(base[i]) || obj[i] === T.palm) continue;
        var tw = -1; for (k = 0; k < 4; k++) { x = i % W + DIR[k][0]; y = Math.floor(i / W) + DIR[k][1]; if (inside(x, y)) { var bb = base[idx(x, y)]; if (bb === T.sea) tw = T.sea; else if ((bb === T.lake || bb === T.ice) && tw < 0) tw = bb; } }
        if (tw >= 0 && (bestW < 0 || E[i] < E[bestW])) { bestW = i; typeW = tw; }
      }
      if (bestW < 0) break;
      base[bestW] = typeW; obj[bestW] = -1; nowWater++;
    }

    // 川や溶岩でへった山を、次に高い陸に足して、山の割合を戻す
    var mNow = 0; for (i = 0; i < N; i++) if (obj[i] === T.mountain || obj[i] === T.peak || obj[i] === T.volcano) mNow++;
    if (mNow < nM) ranked(all.filter(function (j) { return !isWater(base[j]) && obj[j] !== T.mountain && obj[j] !== T.peak && obj[j] !== T.volcano && obj[j] !== T.palm; }), E, true).slice(0, nM - mNow).forEach(function (j) { obj[j] = T.mountain; });

    // 7. 木（しめり気 M の高い順。どの木かは A の順で割合どおり）
    var treePct = (wt.forest || 0) + (wt.conifer || 0) + (wt.orchard || 0), trees = ranked(all.filter(free), M, true).slice(0, cnt(treePct));
    if (treePct) {
      var byA = ranked(trees, A, true), f1 = Math.round(trees.length * (wt.forest || 0) / treePct), f2 = Math.round(trees.length * (wt.conifer || 0) / treePct);
      byA.forEach(function (j, n) { obj[j] = n < f1 ? T.forest : n < f1 + f2 ? T.conifer : T.orchard; });
    }
    if (key === 'deep_forest') {                                                   // 巨木（2×2）を3〜4本
      var want = r.int(3, 4), tr = 0;
      while (bigs.length < want && tr++ < 400) {
        var bx = r.int(2, W - 4), by = r.int(6, H - 8), ok = true;
        for (k = 0; k < 4; k++) if (obj[idx(bx + k % 2, by + (k >> 1))] !== T.forest) ok = false;
        if (ok && bigs.every(function (b) { return Math.abs(b[0] - bx) > 3 || Math.abs(b[1] - by) > 3; })) { bigs.push([bx, by]); for (k = 0; k < 4; k++) obj[idx(bx + k % 2, by + (k >> 1))] = T.big_tree; }
      }
    }

    // 8. 地面（A の高い順に特別な地面。湿地だけは E の低い順＝水のそば）
    if (wt.swamp) ranked(all.filter(free), E, false).slice(0, cnt(wt.swamp)).forEach(function (j) { base[j] = T.swamp; });
    if (key === 'coast') each(function (x, y, j) {                                 // 海ぞいの陸は砂浜
      if (isWater(base[j])) return;
      for (var d = 0; d < 4; d++) { var xx = x + DIR[d][0], yy = y + DIR[d][1]; if (inside(xx, yy) && base[idx(xx, yy)] === T.sea) { base[j] = T.sand; if (obj[j] === T.forest) obj[j] = -1; return; } }
    });
    var restA = ranked(all.filter(function (j) { return free(j) && base[j] === GROUND; }), A, true), at2 = 0;
    ['flower', 'field', 'crystal', 'ruin', 'sand', 'snow', 'grass'].forEach(function (name) {
      if (!wt[name] || name === K.ground) return;
      var n = cnt(wt[name]);
      if (name === 'ruin' && wall) n -= wall.length;
      if (name === 'sand' && key === 'coast') n -= all.filter(function (j) { return base[j] === T.sand; }).length;
      if (name === 'snow' && key === 'dragon_peaks') { ranked(all.filter(function (j) { return free(j) && base[j] === GROUND; }), E, true).slice(0, n).forEach(function (j) { base[j] = T.snow; }); return; }
      for (k = 0; k < n && at2 < restA.length; at2++) { var j = restA[at2]; if (base[j] !== GROUND || obj[j] >= 0) continue; if (name === 'crystal' || name === 'ruin') obj[j] = T[name]; else base[j] = T[name]; k++; }
    });
    if (wall) wall.forEach(function (j) { if (!isWater(base[j])) obj[j] = T.ruin; });

    // 9. 飾り（割合に入れない）
    function sprinkle(t, pct, okBase) { var c = shuffle(all.filter(function (j) { return free(j) && (okBase == null || base[j] === okBase); }), r); c.slice(0, cnt(pct)).forEach(function (j) { obj[j] = t; }); }
    if (key === 'grassland') sprinkle(T.windmill, 2, T.grass);
    if (key === 'flower_hills') sprinkle(T.hedge, 2);
    if (key === 'deep_forest') sprinkle(T.mushroom, 3);
    if (key === 'desert') { sprinkle(T.cactus, 2, T.sand); sprinkle(T.dune, 14, T.sand); }
    if (key === 'wasteland') sprinkle(T.dead_tree, 2, T.grass);

    // 10. 確かめ（水・山・森の割合が weights ±5ポイント。溶岩は数えない）
    var c = { water: 0, mountain: 0, forest: 0 };
    for (i = 0; i < N; i++) {
      if (base[i] === T.sea || base[i] === T.lake || base[i] === T.river || base[i] === T.ice) c.water++;
      if (obj[i] === T.mountain || obj[i] === T.peak || obj[i] === T.volcano) c.mountain++;
      if (obj[i] === T.forest || obj[i] === T.conifer || obj[i] === T.orchard || obj[i] === T.big_tree) c.forest++;
    }
    var wantW = (wt.sea || 0) + (wt.lake || 0) + (wt.river || 0), okAll = Math.abs(c.water * 100 / N - wantW) <= 5 && Math.abs(c.mountain * 100 / N - (wt.mountain || 0)) <= 5 && Math.abs(c.forest * 100 / N - treePct) <= 5;
    return { base: base, obj: obj, E: E, M: M, ok: okAll, key: key, K: K, bigs: bigs, mWant: nM, treeWant: cnt(treePct), treeKind: (wt.conifer || 0) > (wt.forest || 0) ? T.conifer : (wt.orchard || 0) > (wt.forest || 0) ? T.orchard : T.forest };
  }

  /* ---------- 6章 道（A*。水も山も「重いけど通れる」ので必ずつながる） ---------- */
  function tileAt(t, j) { return t.obj[j] >= 0 ? t.obj[j] : t.base[j]; }
  function astar(t, from, to, onRoad, nearRiver) {
    var g = new Float64Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), open = [from], inOpen = new Uint8Array(N), closed = new Uint8Array(N), tx = to % W, ty = Math.floor(to / W);
    g[from] = 0; inOpen[from] = 1;
    function hOf(j) { return 0.5 * (Math.abs(j % W - tx) + Math.abs(Math.floor(j / W) - ty)); }
    while (open.length) {
      var bi = 0, bf = Infinity, n;
      for (n = 0; n < open.length; n++) { var f = g[open[n]] + hOf(open[n]); if (f < bf || (f === bf && open[n] < open[bi])) { bf = f; bi = n; } }
      var cur = open[bi]; open[bi] = open[open.length - 1]; open.pop(); inOpen[cur] = 0; closed[cur] = 1;
      if (cur === to) break;
      var cx = cur % W, cy = Math.floor(cur / W);
      for (var d = 0; d < 4; d++) {
        var x = cx + DIR[d][0], y = cy + DIR[d][1];
        if (!inside(x, y)) continue;
        var j = idx(x, y);
        if (closed[j]) continue;
        var w = COST[tileAt(t, j)];
        if (nearRiver && nearRiver[j] && !isWater(t.base[j])) w *= 0.5;
        if (onRoad[j] === 1) w += 200; else if (onRoad[j] === 2) w += 12; else if (onRoad[j] === 3) w += 30;
        if (x === 0 || y === 0 || x === W - 1 || y === H - 1) w += 4;
        if (g[cur] + w < g[j]) { g[j] = g[cur] + w; came[j] = cur; if (!inOpen[j]) { inOpen[j] = 1; open.push(j); } }
      }
    }
    if (came[to] < 0 && to !== from) return null;
    var path = [], c = to; while (c !== from) { path.push(c); c = came[c]; } path.push(from); return path.reverse();
  }
  function cheapNear(t, x, y) {                                                    // 通りやすい陸（重さ4未満）に寄せる
    for (var rad = 0; rad <= 8; rad++) for (var dy = -rad; dy <= rad; dy++) for (var dx = -rad; dx <= rad; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
      var xx = x + dx, yy = y + dy;
      if (xx >= 2 && xx <= W - 3 && yy >= 4 && yy <= H - 5 && COST[tileAt(t, idx(xx, yy))] < 4) return idx(xx, yy);
    }
    return idx(x, y);
  }
  function road(t, seed) {
    var r = rng(seed + '|road'), GROUND = T[t.K.ground], k, x, y;
    function pickX(y) {
      var cheap = [], landC = [], any = [];
      for (var x = 4; x <= W - 5; x++) { var j = idx(x, y); any.push(x); if (!isWater(t.base[j])) { landC.push(x); if (COST[tileAt(t, j)] < 4) cheap.push(x); } }
      return r.pick(cheap.length ? cheap : landC.length ? landC : any);
    }
    var gate = idx(pickX(H - 2), H - 2), castle = idx(pickX(2), 2);
    [gate, castle].forEach(function (c) {                                          // 門と城のまわり3×3は地面。城は横の影の竜の所（左右3マス先）も地面にする
      var wide = c === castle ? 4 : 1;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -wide; dx <= wide; dx++) { var xx = c % W + dx, yy = Math.floor(c / W) + dy; if (inside(xx, yy)) { var j = idx(xx, yy); if (isWater(t.base[j])) t.base[j] = GROUND; if (Math.abs(dx) <= 1 || t.obj[j] === T.mountain || t.obj[j] === T.peak || t.obj[j] === T.volcano) t.obj[j] = -1; } }
    });
    var nWay = t.key === 'dragon_peaks' ? r.int(7, 8) : r.int(4, 6), left = r() < 0.5, pts = [gate];
    for (k = 1; k <= nWay; k++) {
      y = Math.round((H - 2) - k * (H - 4) / (nWay + 1) + (r() * 3 - 1.5)); x = left ? r.int(3, 9) : r.int(W - 10, W - 4); left = !left;
      pts.push(cheapNear(t, x, Math.max(4, Math.min(H - 5, y))));
    }
    pts.push(castle);
    var nearRiver = null;
    if (t.K.riverRoad) { nearRiver = new Uint8Array(N); for (var i = 0; i < N; i++) if (t.base[i] === T.river) for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) if (inside(i % W + dx, Math.floor(i / W) + dy)) nearRiver[idx(i % W + dx, Math.floor(i / W) + dy)] = 1; }
    var onRoad = new Uint8Array(N), path = [gate];
    for (k = 1; k < pts.length; k++) {
      var seg = astar(t, pts[k - 1], pts[k], onRoad, nearRiver);
      if (!seg) return null;
      for (var n = 1; n < seg.length; n++) path.push(seg[n]);
      path.forEach(function (j) { onRoad[j] = 1; for (var d = 0; d < 4; d++) { var xx = j % W + DIR[d][0], yy = Math.floor(j / W) + DIR[d][1]; if (inside(xx, yy) && !onRoad[idx(xx, yy)]) onRoad[idx(xx, yy)] = 2; } });
    }
    for (var a = 0; a < path.length; a++) { var last = path.lastIndexOf(path[a]); if (last > a) path.splice(a + 1, last - a); }   // 輪っかを切る
    for (a = 1; a < path.length; a++) { var d0 = Math.abs(path[a] % W - path[a - 1] % W) + Math.abs(Math.floor(path[a] / W) - Math.floor(path[a - 1] / W)); if (d0 !== 1) return null; }
    return path;
  }

  /* ---------- 7章 街・ボス・名所の置き方 ---------- */
  function roadIndexOf(hours, target, L) { return Math.max(0, Math.min(L - 1, Math.round(hours / target * (L - 1)))); }
  WG.roadIndexOf = roadIndexOf;
  // 道の横に置く（道の向きに直角。side: -1＝左、1＝右）。置けない時は距離3・4、それでもだめなら反対側、最後は近い所
  function beside(m, ri, side, taken, dists) {
    var road = m.road, L = road.length, a = road[Math.max(0, ri - 1)], b = road[Math.min(L - 1, ri + 1)], c = road[ri], dx = b[0] - a[0], dy = b[1] - a[1];
    if (Math.abs(dx) >= Math.abs(dy)) { dx = dx >= 0 ? 1 : -1; dy = 0; } else { dy = dy > 0 ? 1 : -1; dx = 0; }
    if (dx === 0 && dy === 0) dy = -1;
    var px = dy * -side, py = dx * side;                                           // 上へ進む時（dy=-1）の左は x が小さい方
    function ok(x, y, loose) {
      if (x < 1 || y < 1 || x > W - 2 || y > H - 2) return false;
      if (isWater(m._base[idx(x, y)]) || m._road[idx(x, y)]) return false;
      if (!loose) for (var yy = y - 1; yy <= y + 1; yy++) for (var xx = x - 1; xx <= x + 1; xx++) if (m._road[idx(xx, yy)]) return false;
      return taken.every(function (q) { return Math.max(Math.abs(q[0] - x), Math.abs(q[1] - y)) >= 2; });
    }
    var s, d, x, y, loose, rad, xx, yy;
    for (s = 0; s < 2; s++) for (d = 0; d < dists.length; d++) { x = c[0] + px * dists[d] * (s ? -1 : 1); y = c[1] + py * dists[d] * (s ? -1 : 1); if (ok(x, y)) return [x, y]; }
    // 海の上の橋などで横に陸が無い時: 近い陸をさがす。それでも無ければ、道のすぐ横も使う
    for (loose = 0; loose < 2; loose++) for (rad = 2; rad <= (loose ? 47 : 6); rad++) for (yy = c[1] - rad; yy <= c[1] + rad; yy++) for (xx = c[0] - rad; xx <= c[0] + rad; xx++) if (Math.max(Math.abs(xx - c[0]), Math.abs(yy - c[1])) === rad && ok(xx, yy, !!loose)) return [xx, yy];
    return [Math.max(1, Math.min(W - 2, c[0] + px * 2)), Math.max(1, Math.min(H - 2, c[1] + py * 2))];
  }
  function hide(m, k, v) { Object.defineProperty(m, k, { value: v, enumerable: false, writable: true, configurable: true }); }
  function unpack(m) {                                                             // 保存した文字から、計算用の並びを作る（保存はしない）
    if (m._base) return m;
    var b = new Int8Array(N), t = new Int8Array(N), rd = new Int16Array(N), i;
    for (i = 0; i < N; i++) { b[i] = parseInt(m.base.charAt(i), 36); t[i] = parseInt(m.tiles.charAt(i), 36); }
    for (i = 0; i < m.road.length; i++) rd[idx(m.road[i][0], m.road[i][1])] = i + 1;
    hide(m, '_base', b); hide(m, '_tiles', t); hide(m, '_road', rd);               // _road＝道の番号＋1（道でないマスは0）
    return m;
  }
  WG.unpack = unpack;
  // ボス6体の地点（時間）から、道の番号と置き場所を決める。目標を変えた時もこれで配り直す
  WG.placeBosses = function (m, points) {
    unpack(m);
    var L = m.road.length, taken = m.towns.map(function (t) { return [t.x, t.y]; }).concat(m.landmarks.map(function (l) { return [l.x, l.y]; })), out = [];
    taken.push(m.road[0]);
    var cas = m.road[L - 1];
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) taken.push([cas[0] + dx, cas[1] + dy]);       // 城は3×3マス
    points.forEach(function (h, n) {
      var ri = roadIndexOf(h, points[points.length - 1], L), pos;
      if (n === points.length - 1) {                                                // 影の竜は城の横
        var cand = [[cas[0] - 3, cas[1]], [cas[0] + 3, cas[1]], [cas[0] - 3, cas[1] + 1], [cas[0] + 3, cas[1] + 1], [cas[0] - 3, cas[1] + 2], [cas[0] + 3, cas[1] + 2]];
        pos = cand.filter(function (c) { return c[0] >= 1 && c[0] <= W - 2 && !isWater(m._base[idx(c[0], c[1])]) && !m._road[idx(c[0], c[1])] && taken.every(function (q) { return Math.max(Math.abs(q[0] - c[0]), Math.abs(q[1] - c[1])) >= 2; }); })[0] ||
          beside(m, L - 1, 1, taken, [3, 4]);
      } else pos = beside(m, ri, n % 2 === 0 ? -1 : 1, taken, [2, 3, 4]);
      taken.push(pos);
      out.push({ n: n + 1, hours: h, roadIndex: ri, x: pos[0], y: pos[1] });
    });
    return out;
  };
  WG.townHours = function (target, W_) { var out = []; for (var k = 1; k <= W_; k++) out.push(Math.round(target * k / W_ * 100) / 100); return out; };

  /* ---------- 1か月マップを作る（10章の形で返す） ---------- */
  // o: { lap, ym, country（countries.json の1件）, targetHours, weeks（[{from,to}]）, bossPoints（[10,25,…,130]）, towns（名前 W-1 件）, capital（名前）, landmarks（[{name,kind}] 並べかえ済み） }
  WG.monthMap = function (o) {
    var seed0 = 'hm1|lap' + o.lap + '|' + o.ym, cd = o.country, t = null, path = null, retry = 0, lastGood = null;
    for (retry = 0; retry <= 8; retry++) {
      var seed = retry ? seed0 + '|retry' + retry : seed0;
      t = terrain(cd, seed);
      path = road(t, seed);
      if (path) lastGood = { t: t, path: path, retry: retry, seed: seed };
      if (path && t.ok && path.length >= 70 && path.length <= 190) break;
    }
    if (!lastGood) throw new Error('map');
    if (retry > 8) { t = lastGood.t; path = lastGood.path; retry = lastGood.retry; }
    var seedUsed = retry ? seed0 + '|retry' + retry : seed0, r = rng(seedUsed + '|place'), L = path.length, Wn = o.weeks.length, i, k;
    var mask = new Uint8Array(N), onPath = new Int16Array(N);
    path.forEach(function (j, n) {
      onPath[j] = n + 1;
      t.obj[j] = isWater(t.base[j]) ? T.bridge : T.road;
      [path[n - 1], path[n + 1]].forEach(function (q) { if (q == null) return; var dx = q % W - j % W, dy = Math.floor(q / W) - Math.floor(j / W); mask[j] |= dy === -1 ? 1 : dx === 1 ? 2 : dy === 1 ? 4 : 8; });
    });
    t.bigs.forEach(function (b) {                                                  // 道で欠けた巨木は、ふつうの木に戻す
      var cells = [idx(b[0], b[1]), idx(b[0] + 1, b[1]), idx(b[0], b[1] + 1), idx(b[0] + 1, b[1] + 1)];
      if (cells.some(function (j) { return t.obj[j] !== T.big_tree; })) cells.forEach(function (j) { if (t.obj[j] === T.big_tree) t.obj[j] = T.forest; });
    });
    var road2 = path.map(function (j) { return [j % W, Math.floor(j / W)]; });
    var m = { v: WG.V, kind: 'month', seed: seed0, retry: retry, lap: o.lap, ym: o.ym, countryId: cd.id, terrainKey: cd.terrain_key, targetHours: o.targetHours, w: W, h: H, road: road2,
      weeks: o.weeks.map(function (w) { return { from: w.from, to: w.to }; }), towns: [], bosses: [], landmarks: [], lamps: [] };
    hide(m, '_base', t.base); hide(m, '_road', onPath);
    // 街（道の上。最後が王都＝道の終わり）
    var hours = WG.townHours(o.targetHours, Wn), taken = [road2[0]];
    for (k = 1; k <= Wn; k++) {
      var ri = k === Wn ? L - 1 : Math.round(k / Wn * (L - 1));
      if (k < Wn) for (var sh = 0; sh <= 12; sh++) {                                // 門やほかの街に近すぎたら、道の上で少しずらす
        var tryRi = ri + (sh % 2 ? (sh + 1) / 2 : -sh / 2);
        if (tryRi > 2 && tryRi < L - 4 && taken.every(function (q) { return Math.max(Math.abs(q[0] - road2[tryRi][0]), Math.abs(q[1] - road2[tryRi][1])) >= 2; }) && Math.max(Math.abs(road2[L - 1][0] - road2[tryRi][0]), Math.abs(road2[L - 1][1] - road2[tryRi][1])) >= 3) { ri = tryRi; break; }
      }
      m.towns.push({ week: k, hours: hours[k - 1], roadIndex: ri, x: road2[ri][0], y: road2[ri][1], capital: k === Wn, name: k === Wn ? o.capital : o.towns[k - 1] });
      taken.push(road2[ri]);
    }
    var cas = road2[L - 1]; for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) taken.push([cas[0] + dx, cas[1] + dy]);
    // ボスの場所を先に取っておく（名所とぶつからないように）
    var bossAt = o.bossPoints.map(function (h) { return road2[roadIndexOf(h, o.targetHours, L)]; });
    // 名所（週の区間ごとに0〜2か所。1か月で6か所まで。竜の国は祭壇を王都の4マス手前に必ず）
    var lms = o.landmarks.slice(), altar = null;
    if (cd.id === 'dragon') { for (i = 0; i < lms.length; i++) if (lms[i].name.indexOf('祭壇') >= 0) { altar = lms.splice(i, 1)[0]; break; } if (!altar) altar = { name: '十二の灯の祭壇', kind: 'nature' }; }
    function clearAt(p) { var j = idx(p[0], p[1]); if (t.obj[j] >= 0 && t.obj[j] !== T.road && t.obj[j] !== T.bridge) t.obj[j] = -1; }
    function nearBoss(p) { return bossAt.some(function (b) { return Math.max(Math.abs(b[0] - p[0]), Math.abs(b[1] - p[1])) <= 3; }); }
    var bounds = [0].concat(m.towns.map(function (tw) { return tw.roadIndex; })), side = r() < 0.5 ? 1 : -1;
    for (k = 0; k < Wn && m.landmarks.length < (altar ? 5 : 6) && lms.length; k++) {
      var cntL = r.int(0, 2), from = bounds[k], to = bounds[k + 1];
      for (i = 1; i <= cntL && lms.length && m.landmarks.length < (altar ? 5 : 6); i++) {
        var li = Math.round(from + (to - from) * i / (cntL + 1));
        if (li <= from + 1 || li >= to - 1) continue;
        var pos = beside(m, li, side, taken, [2, 3]); side = -side;
        if (nearBoss(pos) || isWater(t.base[idx(pos[0], pos[1])])) continue;
        var lm = lms.shift(); taken.push(pos); clearAt(pos);
        m.landmarks.push({ afterWeek: k, roadIndex: li, x: pos[0], y: pos[1], kind: lm.kind, name: lm.name });
      }
    }
    if (altar) { var ai = Math.max(1, L - 5), ap = beside(m, ai, side, taken, [2, 3]); taken.push(ap); clearAt(ap); m.landmarks.push({ afterWeek: Wn - 1, roadIndex: ai, x: ap[0], y: ap[1], kind: altar.kind, name: altar.name }); }
    m.landmarks.sort(function (a, b) { return a.roadIndex - b.roadIndex; });
    // ランタン柱（灯火の国。8マスごと、道の横1マス）
    if (cd.id === 'lamp') for (i = 4; i < L - 3; i += 8) {
      var a = road2[i - 1], b = road2[i + 1], c = road2[i], vx = b[0] - a[0], vy = b[1] - a[1], cands = Math.abs(vx) >= Math.abs(vy) ? [[c[0], c[1] - 1], [c[0], c[1] + 1]] : [[c[0] - 1, c[1]], [c[0] + 1, c[1]]];
      var lp = cands.filter(function (q) { return inside(q[0], q[1]) && !onPath[idx(q[0], q[1])] && !isWater(t.base[idx(q[0], q[1])]) && taken.every(function (z) { return z[0] !== q[0] || z[1] !== q[1]; }); })[0];
      if (lp) { clearAt(lp); m.lamps.push({ roadIndex: i, x: lp[0], y: lp[1] }); }
    }
    // 道や目印でへった山と木を足して、割合を戻す（山＝次に高い所、木＝空いた地面のしめり気の高い順）
    var treesNow = 0, mNow = 0, GROUND = T[t.K.ground];
    for (i = 0; i < N; i++) { if (t.obj[i] === T.forest || t.obj[i] === T.conifer || t.obj[i] === T.orchard || t.obj[i] === T.big_tree) treesNow++; if (t.obj[i] === T.mountain || t.obj[i] === T.peak || t.obj[i] === T.volcano) mNow++; }
    function clearOf(i) { return taken.every(function (q) { return Math.max(Math.abs(q[0] - i % W), Math.abs(q[1] - Math.floor(i / W))) >= 2; }) && !nearBoss([i % W, Math.floor(i / W)]); }
    if (mNow < t.mWant) {
      var mc = []; for (i = 0; i < N; i++) if (!isWater(t.base[i]) && (t.obj[i] < 0 || t.obj[i] === T.rock || t.obj[i] === T.hill) && clearOf(i)) mc.push(i);
      ranked(mc, t.E, true).slice(0, t.mWant - mNow).forEach(function (j) { t.obj[j] = T.mountain; });
    }
    if (treesNow < t.treeWant) {
      var freeCells = []; for (i = 0; i < N; i++) if (t.obj[i] < 0 && t.base[i] === GROUND && clearOf(i)) freeCells.push(i);
      ranked(freeCells, t.M, true).slice(0, t.treeWant - treesNow).forEach(function (j) { t.obj[j] = t.treeKind; });
    }
    // 街・門・城のマスの木や岩をどける → 文字にして保存の形へ
    m.towns.forEach(function (tw) { if (!tw.capital) for (var dy = 0; dy >= -1; dy--) for (var dx = -1; dx <= 1; dx++) { var p = [tw.x + dx, tw.y + dy]; if (inside(p[0], p[1])) { var j = idx(p[0], p[1]), o2 = t.obj[j]; if (o2 === T.mountain || o2 === T.peak || o2 === T.volcano || o2 === T.big_tree) t.obj[j] = -1; } } });
    t.bigs.forEach(function (b) { var cells = [idx(b[0], b[1]), idx(b[0] + 1, b[1]), idx(b[0], b[1] + 1), idx(b[0] + 1, b[1] + 1)]; if (cells.some(function (j) { return t.obj[j] !== T.big_tree; })) cells.forEach(function (j) { if (t.obj[j] === T.big_tree) t.obj[j] = T.forest; }); });
    var sb = '', st = '', sm = '';
    for (i = 0; i < N; i++) { sb += t.base[i].toString(36); st += (t.obj[i] >= 0 ? t.obj[i] : t.base[i]).toString(36); sm += mask[i].toString(16); }
    m.base = sb; m.tiles = st; m.roadMask = sm;
    m.bosses = WG.placeBosses(m, o.bossPoints);
    m.bosses.forEach(function (b) {                                                // ボスのマスの木・岩もどける（保存の文字を直す）
      var j = idx(b.x, b.y), cur = parseInt(m.tiles.charAt(j), 36);
      if (cur !== T.road && cur !== T.bridge && cur !== t.base[j]) m.tiles = m.tiles.slice(0, j) + t.base[j].toString(36) + m.tiles.slice(j + 1);
    });
    delete m._base; delete m._road;
    return m;
  };

  /* ---------- 時間 → 道の位置（小数の間は前後のマスの真ん中を直線でつなぐ） ---------- */
  WG.pos = function (m, hours, target) {
    var L = m.road.length, f = Math.max(0, Math.min(1, target > 0 ? hours / target : 0)) * (L - 1), i = Math.min(L - 2, Math.floor(f)), t = L > 1 ? f - i : 0, a = m.road[i], b = m.road[Math.min(L - 1, i + 1)];
    return { f: f, x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t };
  };
  // 各マスの「いちばん近い道の番号」（道から3マス以内だけ。ほかは -1）。読み込んだ時に1回だけ計算する
  WG.nearRoad = function (m) {
    var out = new Int16Array(N).fill(-1), best = new Float64Array(N).fill(99);
    m.road.forEach(function (p, n) {
      for (var dy = -3; dy <= 3; dy++) for (var dx = -3; dx <= 3; dx++) { var x = p[0] + dx, y = p[1] + dy; if (!inside(x, y)) continue; var d = dx * dx + dy * dy, j = idx(x, y); if (d < best[j]) { best[j] = d; out[j] = n; } }
    });
    return out;
  };

  /* ---------- 9章 ワールドマップ（周ごとに1枚。12の国を1枚に並べる） ---------- */
  // o: { lap, startYm, order（国id 12個）, by（id → countries.json の1件） }
  WG.worldMap = function (o) {
    var seed = 'hm1|world|lap' + o.lap + '|' + o.startYm, r = rng(seed + '|caps'), si = seedInt(seed), k, x, y, j, i, dx, dy;
    // 王都: 3列×4段を蛇行（下の段は左→右、次の段は右→左…）。マスの真ん中から少しゆらす。12か月目は一番上の段の端
    var caps = [];
    for (k = 0; k < 12; k++) {
      var row = Math.floor(k / 3), col = row % 2 === 0 ? k % 3 : 2 - k % 3;
      x = Math.round(4 + col * 9 + (r() * 3 - 1.5)); y = Math.round(41.5 - row * 12 + (r() * 5 - 2.5));
      caps.push([Math.max(3, Math.min(W - 4, x)), Math.max(4, Math.min(H - 5, y))]);
    }
    // 国の形: ノイズでゆがめた位置から一番近い王都（縦は0.85倍で比べる）。縁から4マスは海寄り
    var region = new Int8Array(N), sea = new Uint8Array(N);
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      j = idx(x, y);
      var wx = x + (fbm(si + 11, x, y, 6) - 0.5) * 7, wy = y + (fbm(si + 23, x, y, 6) - 0.5) * 7, best = 1e9;
      for (k = 0; k < 12; k++) { var d = (wx - caps[k][0]) * (wx - caps[k][0]) + (wy - caps[k][1]) * (wy - caps[k][1]) * 0.7225; if (d < best) { best = d; region[j] = k; } }
      sea[j] = Math.min(x, y, W - 1 - x, H - 1 - y) + (fbm(si + 37, x, y, 5) - 0.5) * 6 < 2 ? 1 : 0;
    }
    caps.forEach(function (c, k) { for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { j = idx(c[0] + dx, c[1] + dy); sea[j] = 0; region[j] = k; } });
    // 国の中: その国の地形を作って、領分だけ切り抜く（巨木は森に、海は湖に）。王都のまわり3×3は地面
    var base = new Int8Array(N), obj = new Int8Array(N).fill(-1);
    for (k = 0; k < 12; k++) {
      var t = terrain(o.by[o.order[k]], seed + '|c' + (k + 1)), ground = T[t.K.ground];
      for (j = 0; j < N; j++) {
        if (region[j] !== k) continue;
        if (sea[j]) { base[j] = T.sea; continue; }
        base[j] = t.base[j] === T.sea ? T.lake : t.base[j];
        obj[j] = t.obj[j] === T.big_tree ? T.forest : t.obj[j];
      }
      for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { j = idx(caps[k][0] + dx, caps[k][1] + dy); base[j] = ground; obj[j] = -1; }
    }
    // 旅の道: 王都1→2→…→12 を A* でつなぐ（もう道のマスは+30）。水の上は橋
    var tt = { base: base, obj: obj }, onRoad = new Uint8Array(N), path = [idx(caps[0][0], caps[0][1])], mask = new Uint8Array(N);
    for (k = 1; k < 12; k++) {
      var seg = astar(tt, idx(caps[k - 1][0], caps[k - 1][1]), idx(caps[k][0], caps[k][1]), onRoad, null);
      for (i = 1; i < seg.length; i++) path.push(seg[i]);
      seg.forEach(function (c) { onRoad[c] = 3; });
    }
    for (i = 1; i < path.length; i++) {
      var a = path[i - 1], b = path[i];
      for (var dd = 0; dd < 4; dd++) if (b === a + DIR[dd][0] + DIR[dd][1] * W) { mask[a] |= 1 << dd; mask[b] |= 1 << ((dd + 2) % 4); }
    }
    path.forEach(function (c) { obj[c] = isWater(base[c]) ? T.bridge : T.road; });
    var sb = '', st = '', sm = '', sr = '';
    for (j = 0; j < N; j++) { sb += base[j].toString(36); st += (obj[j] >= 0 ? obj[j] : base[j]).toString(36); sm += mask[j].toString(16); sr += region[j].toString(36); }
    return { v: 1, kind: 'world', seed: seed, lap: o.lap, w: W, h: H, base: sb, tiles: st, roadMask: sm, road: path.map(function (c) { return [c % W, Math.floor(c / W)]; }), order: o.order.slice(), region: sr, capitals: caps };
  };

  /* ---------- 国の並び（parts/countries）。12か月目は必ず dragon。1〜11か月目は季節の重みつきで重複なし ---------- */
  // list＝countries.json の countries、startYm＝使い始めた月、fixed＝設定「固定」、done＝その周でもう作った月の国（並べ直しの時）
  WG.order = function (list, lap, startYm, fixed, done) {
    done = (done || []).slice(0, 11);
    var rest = list.filter(function (c) { return c.id !== 'dragon' && done.indexOf(c.id) < 0; }).sort(function (a, b) { return a.no - b.no; }), out = done.slice();
    var r = rng('hm1|order|lap' + lap + '|' + startYm + (done.length ? '|from' + done.length : ''));
    var m0 = +startYm.slice(5, 7) - 1 + (lap - 1) * 12;
    while (out.length < 11 && rest.length) {
      var pickAt = 0;
      if (!fixed) {
        var month = (m0 + out.length) % 12 + 1, ws = rest.map(function (c) { return c.season_pref.like.indexOf(month) >= 0 ? 2 : c.season_pref.dislike.indexOf(month) >= 0 ? 0.5 : 1; });
        var sum = ws.reduce(function (a, b) { return a + b; }, 0), v = r() * sum;
        for (pickAt = 0; pickAt < ws.length - 1; pickAt++) { v -= ws[pickAt]; if (v < 0) break; }
      }
      out.push(rest.splice(pickAt, 1)[0].id);
    }
    out.push('dragon');
    return out;
  };
  // その月の異名・王都名・街・名所を選ぶ（種は hm1|cpick|lap<周>|<年-月>）
  WG.pick = function (cd, lap, ym, weeks, firstEver) {
    var r = rng('hm1|cpick|lap' + lap + '|' + ym), ep = r.pick(cd.epithets), cap = r.pick(cd.capital.names), towns = shuffle(cd.towns.map(function (t, i) { return i; }), r), lms = shuffle(cd.landmarks.map(function (l, i) { return i; }), r);
    return {
      name: cd.id === 'dragon' ? '竜の国アルドラ' : ep + cd.core_name,
      capital: cd.id === 'snow' && firstEver ? 'はじまりの雪村' : cap,
      towns: towns.slice(0, Math.max(0, weeks - 1)), landmarks: lms
    };
  };

  root.WG = WG;
  if (typeof module !== 'undefined' && module.exports) module.exports = WG;
})(typeof window !== 'undefined' ? window : globalThis);
