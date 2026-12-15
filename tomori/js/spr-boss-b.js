/* ボス（役4 かたい中ボス・役5 まほう使い・役6 影の竜）と地図の印（parts/bosses 2・5・6章）。左向き、足元は y=h−3。
   元の形（r4_golem / r4_armor / r4_shell / r4_tree / r5_robe / r6_dragon / r6_great）＝部品を重ねる関数。国ごとに部品と色を選ぶ。
   絵は「ぬった所」だけを作り、外側の輪郭 0 は最後にまとめて付ける。コマ: 0 待機 / 1 待機2 / 2 hit / 3 calm（影が抜けた目） */
(function () {
  'use strict';
  var PX = (typeof window !== 'undefined' ? window : globalThis).PX, G = PX.G;

  /* ---------- 道具 ---------- */
  // 内側の線に使う、その素材の暗い色
  var DK = { W: 'g', w: 'G', g: 'G', G: '1', S: 'k', s: 'k', k: 'x', T: 'x', t: 'x', x: 'X', X: '1', F: 'r', R: 'r', r: 'q', q: '1', V: 'y', Y: 'y', y: 'z', z: 'x', O: 'o', o: 'x',
    L: 'e', E: 'D', e: 'D', D: 'd', d: '1', J: 'h', j: 'h', h: 'd', C: 'b', B: 'b', b: 'u', u: '1', A: 'p', P: 'p', p: 'v', v: '1', M: 'm', m: 'r', i: 'c', c: 'g', a: 'f', f: 't', 6: '4', 5: '3', 4: '3', 3: '2' };
  var EY = [], LT = [];                                                          // 作っているコマの「目の四角」と「光の点（輪郭を付けない）」
  function nb(n, m) { return new G(n, m || n); }
  function disc(g, cx, cy, r, k) {
    for (var y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (var x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r + 0.25) g.px(x, y, k);
    return g;
  }
  // 太さの変わる管（首・尾・角・枝・つる）。r0→r1 は半径
  function tube(g, pts, r0, r1, k) {
    var len = [], tot = 0, acc = 0, i, s;
    for (i = 0; i + 1 < pts.length; i++) { len.push(Math.sqrt(Math.pow(pts[i + 1][0] - pts[i][0], 2) + Math.pow(pts[i + 1][1] - pts[i][1], 2))); tot += len[i]; }
    for (i = 0; i + 1 < pts.length; i++) {
      var n = Math.max(1, Math.ceil(len[i] * 2));
      for (s = 0; s <= n; s++) disc(g, pts[i][0] + (pts[i + 1][0] - pts[i][0]) * s / n, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * s / n, r0 + (r1 - r0) * (acc + len[i] * s / n) / (tot || 1), k);
      acc += len[i];
    }
    return g;
  }
  // 通る点をなめらかにつなぐ
  function bend(pts, n) {
    var out = [], i, s;
    n = n || 6;
    for (i = 0; i + 1 < pts.length; i++) {
      var a = pts[i - 1] || pts[i], b = pts[i], c = pts[i + 1], d = pts[i + 2] || c;
      for (s = 0; s < n; s++) {
        var t = s / n, t2 = t * t, t3 = t2 * t;
        out.push([0.5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (3 * b[0] - a[0] - 3 * c[0] + d[0]) * t3),
          0.5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * t3)]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
  function path(g, pts, k) { for (var i = 0; i + 1 < pts.length; i++) g.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], k); return g; }
  // 2ドットの太さの折れ線（細い脚）。k2 は影の側
  function limb(g, pts, k, k2) { path(g.clone ? g : g, pts.map(function (p) { return [p[0] + 1, p[1]]; }), k2 || k); return path(g, pts, k); }
  // 光と影（光は左上）: 中の色 c[1] のうち、右・下が空いていれば影 c[2]、左・上が空いていれば光 c[0]（lf＝細い物は光を先に）
  function tone(g, c, lw, sw, lf) {
    var src = g.a.slice(), w = g.w, h = g.h, x, y, i;
    function open(x, y) { return x < 0 || y < 0 || x >= w || y >= h || src[y * w + x] === '.'; }
    lw = lw == null ? 1 : lw; sw = sw == null ? 1 : sw;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      if (src[y * w + x] !== c.charAt(1)) continue;
      var sh = false, li = false;
      for (i = 1; i <= sw; i++) if (open(x + i, y) || open(x, y + i)) sh = true;
      for (i = 1; i <= lw; i++) if (open(x - i, y) || open(x, y - i)) li = true;
      if (lf ? li : !sh && li) g.a[y * w + x] = c.charAt(0); else if (sh) g.a[y * w + x] = c.charAt(2);
    }
    return g;
  }
  // 部品を重ねる。重なったふちは、下の素材の暗い色の線にする（内側に 0 は使わない）
  function over(base, p, dk) {
    dk = dk || DK;
    for (var y = 0; y < p.h; y++) for (var x = 0; x < p.w; x++) {
      if (p.get(x, y) !== '.') continue;
      if (p.get(x - 1, y) === '.' && p.get(x + 1, y) === '.' && p.get(x, y - 1) === '.' && p.get(x, y + 1) === '.') continue;
      var c = dk[base.get(x, y)];
      if (c) base.px(x, y, c);
    }
    return base.blit(p, 0, 0);
  }
  // みぞ: 線の上を、いまの色の暗い色にする
  function groove(g, pts) {
    var t = nb(g.w, g.h), i; path(t, pts, '0');
    for (i = 0; i < t.a.length; i++) if (t.a[i] === '0' && DK[g.a[i]]) g.a[i] = DK[g.a[i]];
    return g;
  }
  // 暗い体のふち光: keys の色のうち、左が空いているマス・上が空いているマス（右の角は除く）を k（6 か 5）に
  function rim(g, keys, k) {
    var src = g.a.slice(), w = g.w, x, y;
    for (y = 0; y < g.h; y++) for (x = 0; x < w; x++)
      if (keys.indexOf(src[y * w + x]) >= 0 && (x === 0 || src[y * w + x - 1] === '.' || ((y === 0 || src[(y - 1) * w + x] === '.') && x + 1 < w && src[y * w + x + 1] !== '.'))) g.a[y * w + x] = k || '6';
    return g;
  }
  // 影の印の目: ふち P の四角の中に A。位置を覚えておく
  function eye(g, x, y, w, h) {
    w = w || 3; h = h || 3;
    var cx = x + ((w - 1) >> 1), cy = y + ((h - 1) >> 1);
    g.rect(x, y, w, h, 'P').px(cx, cy, 'A');
    if (w > 3) g.px(cx + 1, cy, 'A');
    if (h > 3) g.px(cx, cy + 1, 'A');
    if (w > 3 && h > 3) g.px(cx + 1, cy + 1, 'A');
    EY.push([x, y, w, h, cx, cy]);
    return g;
  }
  function light(x, y, k) { LT.push([x, y, k]); }
  function sink(g, y) { return g.clone().move(0, 0, g.w, y, 0, 1); }              // y 行目から上を1ドット下げる（体が沈む）
  function hop(g, n) { return g.clone().move(0, n, g.w, g.h - n, 0, -n); }        // n ドット浮く
  // ひび: 絵のある所にだけ線を引く
  function crack(g, k, lines) {
    var t = nb(g.w, g.h), i;
    lines.forEach(function (l) { for (i = 0; i + 3 < l.length; i += 2) t.line(l[i], l[i + 1], l[i + 2], l[i + 3], k); });
    for (i = 0; i < t.a.length; i++) if (t.a[i] !== '.' && g.a[i] !== '.' && g.a[i] !== 'A' && g.a[i] !== 'P') g.a[i] = k;
    return g;
  }
  // 四角い塊: 左・上のふちが光、右・下のふちが影。角は1ドット落とす
  function block(g, x, y, w, h, c) {
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      if ((i === 0 || i === w - 1) && (j === 0 || j === h - 1)) continue;
      g.px(x + i, y + j, i === w - 1 || j === h - 1 ? c.charAt(2) : i === 0 || j === 0 ? c.charAt(0) : c.charAt(1));
    }
    return g;
  }
  function cut(g, n) { return g.erase(0, n - 3, g.w, 3); }                         // 足元の線より下を切る

  /* ---------- 登録: 3コマ（0 待機・1 待機2・2 hit）＋ calm（待機のまま目だけ普通） ---------- */
  function fin(g) { var o = g.clone().outline('0'); LT.forEach(function (l) { o.px(l[0], l[1], l[2]); }); return o; }
  function calm(f0, eyes) { var o = f0.clone(); eyes.forEach(function (e) { o.rect(e[0], e[1], e[2], e[3], '0').px(e[0], e[1], 'W'); }); return o; }
  function boss(id, n, build, air) {
    var fr = [], eyes = [];
    [0, 1, 2].forEach(function (f) { EY = []; LT = []; var g = fin(build(f)); if (!f) eyes = EY; fr.push(g); });
    fr.push(calm(fr[0], eyes));
    var s = { id: 'boss_' + id, w: n, h: n, face: 'left', eyes: eyes.map(function (e) { return [e[4], e[5]]; }), frames: fr,
      anims: { idle: { frames: [0, 1], ms: 500 }, hit: { frames: [2], ms: 300, once: true }, calm: { frames: [3], ms: 1000 } } };
    if (air) s.air = air;
    return PX.def(s);
  }

  /* ---------- 役4 中ボス（かたい）48×48 ----------
     コマ: 1＝胸や核の光が1段明るい（glow＝[入れ替え, 四角]）/ 2＝体が1ドット沈み、ひびの線（crack＝[色, 線…]） */
  function r4(o, draw) {
    return function (f) {
      var g = nb(48); draw(g, o.c, f);
      if (o.rim) rim(g, o.rim, '6');
      if (f === 1 && o.glow) g.swap(o.glow[0], o.glow[1]);
      if (f === 2) { g = sink(g, 41); crack(g, o.crack[0], o.crack.slice(1)); }
      return g;
    };
  }

  /* r4_golem 積み石: 脚 → 腕 → 胴 → 頭 の順に積む */
  var FISH = ['..BB...B.', '.BBBB.BB.', 'BbBBBBB..', '.BBBB.BB.', '..BB...B.'];
  var GEAR = ['....Y....', '.Y.YYY.Y.', '..YYYYY..', '.YYYxYYy.', 'YYYxxxYyy', '.YYYxYyy.', '..YYyyy..', '.Y.yyy.y.', '....y....'];
  // 風車の羽: 軸 (hx,hy) から (dx,dy) へ。帆は (ox,oy) の側に3ドット
  function sail(g, hx, hy, dx, dy, ox, oy, c, n) {
    for (var t = 1; t <= n; t++) {
      var x = hx + dx * t, y = hy + dy * t;
      if (t > 2) for (var o = 1; o <= 3; o++) g.px(x + ox * o, y + oy * o, t % 3 === 0 || o === 3 ? c.charAt(1) : c.charAt(0));
      g.px(x, y, c.charAt(2));
    }
  }
  // 石積みの壁
  function bricks(g, x, y, w, h, c) {
    block(g, x, y, w, h, c);
    for (var j = 1; j < h - 1; j++) for (var i = 1; i < w - 1; i++) {
      var r = Math.floor(j / 4);
      if (j % 4 === 3 || (i + (r % 2 ? 3 : 0)) % 7 === 6) g.px(x + i, y + j, c.charAt(2));
      else if (j % 4 === 0 && (i + r * 3) % 5 < 2) g.px(x + i, y + j, c.charAt(0));
    }
    return g;
  }
  // とがった結晶: 全体は暗い面 c[1]、光の当たる面 lit は c[0]、つやの線 c[2]
  function shard(g, pts, lit, c, gloss) {
    var b = nb(48).poly(pts, c.charAt(1)), l = nb(48).poly(lit, c.charAt(0)), i;
    for (i = 0; i < b.a.length; i++) if (b.a[i] !== '.' && l.a[i] !== '.') b.a[i] = c.charAt(0);
    rim(b, c.charAt(0) + c.charAt(1), '6');
    (gloss || []).forEach(function (q) { b.line(q[0], q[1], q[2], q[3], c.charAt(2)); });
    return over(g, cut(b, 48));
  }
  var GOLEM = {
    // 氷の四角い塊を積む。つなぎ目 joint、胴の氷の中に小魚
    ice: function (g, c) {
      var b = c.body, j = c.joint;
      g.rect(17, 15, 8, 1, j).rect(9, 19, 1, 5, j).rect(36, 19, 1, 5, j).rect(4, 27, 4, 1, j).rect(38, 27, 4, 1, j).rect(15, 28, 16, 1, j).rect(14, 36, 18, 1, j);
      block(g, 12, 37, 9, 8, b); block(g, 24, 37, 9, 8, b);
      block(g, 3, 17, 6, 10, b); block(g, 2, 28, 8, 9, b);
      block(g, 37, 17, 6, 10, b); block(g, 36, 28, 8, 9, b);
      block(g, 13, 29, 20, 7, b); block(g, 10, 16, 26, 12, b);
      block(g, 13, 4, 14, 11, b);
      g.put(11, 28, [b.charAt(0), b.charAt(1)]).put(34, 28, [b.charAt(0), b.charAt(0), b.charAt(1)]);                 // つらら
      g.put(21, 1, ['....i', '.i..ic', '.ic.ic'], { i: b.charAt(0), c: b.charAt(1) });                                 // 頭の氷のとげ
      g.line(12, 23, 15, 20, b.charAt(0)).line(29, 25, 33, 21, b.charAt(0)).line(31, 26, 33, 24, b.charAt(0)).line(4, 33, 6, 31, b.charAt(0)).line(14, 42, 16, 40, b.charAt(0)).line(38, 33, 40, 31, b.charAt(0)).line(23, 7, 24, 6, b.charAt(0));
      g.put(17, 19, FISH, { B: c.fish, b: DK[c.fish] });
      eye(g, 15, 8, 2, 3); eye(g, 20, 8, 3, 3);
      g.px(16, 12, j).rect(17, 13, 4, 1, j).px(21, 12, j);
    },
    // 木と鉄の箱。背中に止まった風車の羽、胸に歯車
    box: function (g, c) {
      var w = c.body, m = c.iron.charAt(0) + c.iron, d = c.iron.charAt(1);
      sail(g, 37, 14, 1, -1, -1, 0, w, 9); sail(g, 37, 14, 1, 1, 0, -1, w, 9); sail(g, 37, 14, -1, -1, 0, 1, w, 8);
      disc(g, 37, 14, 1.5, m.charAt(0)).px(37, 14, d);
      block(g, 13, 36, 8, 6, m); block(g, 25, 36, 8, 6, m); block(g, 11, 41, 10, 4, w); block(g, 23, 41, 10, 4, w);       // 脚と足
      block(g, 14, 29, 18, 7, m); g.px(17, 32, d).px(21, 32, d).px(25, 32, d).px(29, 32, d);                             // 腰（鉄）
      g.rect(9, 20, 1, 4, d).rect(36, 20, 1, 4, d);
      block(g, 3, 18, 6, 9, w); g.rect(3, 27, 6, 1, d); block(g, 2, 28, 8, 8, w); g.rect(3, 31, 6, 1, m.charAt(0));      // 前の腕
      block(g, 37, 18, 6, 9, w); g.rect(37, 27, 6, 1, d); block(g, 36, 28, 8, 8, w); g.rect(37, 31, 6, 1, m.charAt(0));  // 後ろの腕
      block(g, 10, 16, 26, 13, w);                                                                                     // 胸の箱
      g.rect(11, 16, 24, 1, m.charAt(0)).rect(11, 17, 24, 1, d).rect(11, 27, 24, 1, m.charAt(0)).rect(11, 28, 24, 1, d);
      g.rect(15, 18, 1, 9, w.charAt(2)).rect(30, 18, 1, 9, w.charAt(2)).px(12, 17, w.charAt(0)).px(33, 17, w.charAt(0));
      g.put(18, 18, GEAR, { Y: c.gear.charAt(0), y: c.gear.charAt(1), x: w.charAt(2) });
      g.rect(18, 14, 8, 2, d);
      block(g, 13, 4, 14, 10, w); g.rect(13, 7, 14, 1, m.charAt(0)).rect(13, 8, 14, 3, d).rect(19, 2, 2, 2, m.charAt(0)).px(20, 3, d);
      eye(g, 15, 8, 2, 2); eye(g, 20, 8, 3, 2);
      g.rect(16, 12, 6, 1, w.charAt(2));
    },
    // 体が大きな丸い鏡の石像。鏡には何も映っていない
    mirror: function (g, c) {
      var s = c.body, m = c.mirror, b, x, y;
      block(g, 12, 40, 10, 5, s); block(g, 25, 40, 10, 5, s); g.rect(17, 38, 13, 3, s.charAt(1));                        // 足と台
      block(g, 4, 20, 6, 12, s); block(g, 37, 20, 6, 12, s);                                                           // 腕
      b = nb(48).ell(23, 26, 13, 13, s.charAt(1)); tone(b, s, 2, 2); over(g, b);                                       // 枠
      g.ell(23, 26, 10.6, 10.6, s.charAt(2)).ell(23, 26, 9.6, 9.6, m.charAt(0));
      for (y = 15; y < 38; y++) for (x = 12; x < 35; x++) if (g.get(x, y) === m.charAt(0) && (Math.pow(x - 25, 2) + Math.pow(y - 28, 2) > 86 || x + y === 52 || x + y === 55 || x + y === 56)) g.px(x, y, m.charAt(1));
      g.rect(9, 27, 3, 4, s.charAt(0)).rect(9, 31, 3, 1, s.charAt(2)).rect(35, 27, 3, 4, s.charAt(1)).rect(35, 31, 3, 1, s.charAt(2));  // 枠をつかむ手
      g.px(14, 17, s.charAt(2)).px(32, 17, s.charAt(2)).px(14, 35, s.charAt(2)).px(32, 35, s.charAt(2));
      b = nb(48).ell(22.5, 9, 6, 5.5, s.charAt(1)); tone(b, s, 1, 1);                                                  // 頭
      b.put(20, 1, ['w...w', 'ww.ww', '.www.'], { w: s.charAt(0) });                                                   // 三日月の飾り
      over(g, b);
      eye(g, 18, 7, 2, 3); eye(g, 22, 7, 3, 3);
      g.rect(19, 12, 4, 1, s.charAt(2));
    },
    // 城壁の石と小さな門。胸が鉄格子の門、肩につたと紅葉
    wall: function (g, c) {
      var s = c.body, d = c.gate, l = c.leaf, x, y;
      bricks(g, 12, 37, 9, 8, s); bricks(g, 25, 37, 9, 8, s);
      bricks(g, 3, 18, 6, 9, s); g.rect(4, 27, 4, 1, s.charAt(2)); bricks(g, 2, 28, 8, 9, s);
      bricks(g, 38, 18, 6, 9, s); g.rect(39, 27, 4, 1, s.charAt(2)); bricks(g, 37, 28, 8, 9, s);
      g.rect(9, 20, 1, 4, s.charAt(2)).rect(37, 20, 1, 4, s.charAt(2));
      bricks(g, 10, 17, 27, 20, s);
      g.rect(10, 14, 3, 3, s.charAt(1)).rect(10, 14, 3, 1, s.charAt(0)).rect(14, 15, 2, 2, s.charAt(1)).rect(31, 14, 3, 3, s.charAt(1)).rect(31, 14, 3, 1, s.charAt(0)).rect(35, 16, 2, 1, s.charAt(1));   // 肩ののこぎり壁（右はくずれ）
      g.erase(35, 17, 2, 2).px(35, 18, s.charAt(2)).px(34, 17, s.charAt(2));
      g.rect(18, 16, 8, 1, s.charAt(2));
      bricks(g, 16, 5, 12, 11, s);                                                                                     // 頭（小さな塔）
      g.rect(16, 3, 3, 2, s.charAt(1)).rect(21, 3, 3, 2, s.charAt(1)).rect(25, 3, 3, 2, s.charAt(1)).rect(16, 3, 3, 1, s.charAt(0)).rect(21, 3, 3, 1, s.charAt(0)).rect(25, 3, 2, 1, s.charAt(0));
      g.rect(17, 8, 10, 4, '1'); eye(g, 18, 9, 2, 2); eye(g, 22, 9, 3, 2);
      for (y = 24; y <= 36; y++) for (x = 18; x <= 28; x++) {                                                          // 胸の門（鉄格子）
        var in0 = y === 24 ? x >= 20 && x <= 26 : y === 25 ? x >= 19 && x <= 27 : true;
        if (!in0) continue;
        var edge = x === 18 || x === 28 || y === 24 || (y === 25 && (x === 19 || x === 27)) || (y === 26 && (x === 18 || x === 28));
        g.px(x, y, edge ? d.charAt(0) : (x % 2 === 1 || y === 29 || y === 33) ? d.charAt(0) : d.charAt(1));
      }
      g.px(19, 25, d.charAt(0)).px(27, 25, d.charAt(0));
      [[31, 13], [33, 12], [35, 14], [34, 17], [36, 19], [35, 22], [36, 25], [10, 12], [8, 15], [12, 13], [9, 18]].forEach(function (p, i) {   // つた・紅葉
        g.rect(p[0], p[1], 2, 2, i % 3 === 1 ? l.charAt(1) : l.charAt(0)).px(p[0] + 1, p[1] + 1, l.charAt(1));
      });
    },
    // とがった結晶を組む。胸に溶岩の核
    crystal: function (g, c) {
      var k = c.body, q = c.core;
      shard(g, [[14, 34], [22, 37], [21, 44], [12, 44]], [[14, 34], [18, 36], [17, 44], [12, 44]], k);
      shard(g, [[25, 37], [33, 33], [35, 44], [26, 44]], [[25, 37], [29, 35], [30, 44], [26, 44]], k);
      shard(g, [[3, 27], [9, 27], [10, 36], [6, 41], [2, 35]], [[3, 27], [6, 27], [6, 41], [2, 35]], k, [[4, 30, 4, 34]]);
      shard(g, [[38, 28], [44, 26], [45, 35], [42, 41], [38, 35]], [[38, 28], [41, 27], [42, 41], [38, 35]], k, [[40, 30, 40, 34]]);
      shard(g, [[5, 25], [3, 10], [10, 17], [13, 22], [9, 27]], [[5, 25], [3, 10], [7, 18], [8, 27]], k, [[5, 15, 5, 20]]);
      shard(g, [[34, 21], [42, 8], [44, 22], [39, 27]], [[34, 21], [42, 8], [41, 20], [38, 26]], k, [[39, 15, 37, 19]]);
      shard(g, [[11, 21], [22, 15], [34, 19], [37, 30], [26, 39], [13, 34]], [[11, 21], [22, 15], [34, 19], [25, 28], [13, 34]], k, [[14, 23, 18, 19], [15, 26, 16, 25], [28, 21, 31, 20]]);
      g.line(25, 28, 26, 38, k.charAt(0)).line(25, 28, 36, 30, k.charAt(0)).line(28, 31, 30, 34, k.charAt(2));
      g.put(22, 23, ['..O..', '.OYO.', 'OYYYO', 'OYYYO', 'OYYYO', '.OYO.', '..O..'], { Y: q.charAt(0), O: q.charAt(1) });
      shard(g, [[16, 15], [17, 6], [22, 1], [27, 7], [28, 15], [22, 18]], [[16, 15], [17, 6], [22, 1], [23, 9], [22, 18]], k, [[19, 5, 21, 3]]);
      eye(g, 18, 10, 2, 3); eye(g, 23, 10, 3, 3);
    }
  };
  function r4_golem(o) { return r4(o, GOLEM[o.kind]); }

  boss('snow_4', 48, r4_golem({ kind: 'ice', c: { body: 'icC', joint: 'g', fish: 'B' }, glow: [{ B: 'C', b: 'B' }, [15, 18, 13, 7]], crack: ['g', [31, 17, 29, 20, 31, 22, 28, 25], [24, 5, 22, 7, 23, 9]] }));
  boss('wind_4', 48, r4_golem({ kind: 'box', c: { body: 'Ttx', iron: 'gG', gear: 'Yy' }, glow: [{ Y: 'V', y: 'Y' }, [18, 18, 9, 9]], crack: ['x', [32, 18, 30, 21, 32, 23, 29, 26], [24, 4, 22, 6]] }));
  boss('moon_4', 48, r4_golem({ kind: 'mirror', c: { body: 'wgG', mirror: '43' }, glow: [{ 4: '5', 3: '4' }, [12, 15, 23, 23]], crack: ['G', [24, 25, 19, 20, 17, 21], [24, 25, 29, 22, 31, 19], [24, 25, 26, 30, 24, 34]] }));
  boss('castle_4', 48, r4_golem({ kind: 'wall', c: { body: 'gG1', gate: 'xX', leaf: 'Oo' }, glow: [{ x: 't', X: 'x' }, [18, 24, 11, 13]], crack: ['1', [33, 18, 31, 21, 33, 24, 30, 27], [12, 25, 14, 28, 12, 31]] }));
  boss('dragon_4', 48, r4_golem({ kind: 'crystal', c: { body: 'v1A', core: 'YO' }, glow: [{ Y: 'V', O: 'Y' }, [22, 23, 5, 7]], crack: ['O', [24, 23, 22, 20, 23, 18], [27, 27, 30, 29, 31, 32], [22, 29, 19, 31]] }));

  /* r4_armor 鎧: 頭（かぶと）・胴・腕・脚＋前の腕に盾 */
  var ARMOR = {
    // さびた全身鎧。かぶとが消えたランタンの形（中が暗い）、丸い盾
    plate: function (g, c) {
      var a = c.body, s = c.shield, L = a.charAt(0), M = a.charAt(1), S = a.charAt(2), b;
      block(g, 32, 23, 5, 7, a); block(g, 32, 30, 6, 6, a);                                                            // 後ろの腕
      block(g, 15, 36, 6, 9, a); block(g, 24, 36, 6, 9, a);                                                            // 脚
      g.rect(13, 43, 2, 2, M).px(13, 43, L).rect(22, 43, 2, 2, M).px(22, 43, L).rect(16, 36, 4, 1, L).rect(25, 36, 4, 1, L);
      block(g, 13, 32, 19, 4, a); g.rect(19, 33, 1, 3, S).rect(25, 33, 1, 3, S);                                       // 腰の板
      block(g, 14, 19, 17, 13, a); g.rect(15, 29, 15, 2, S).rect(21, 29, 2, 2, L).rect(20, 21, 1, 7, M);                // 胴
      g.px(17, 23, S).px(26, 22, S).px(24, 26, S).px(16, 27, S).px(28, 25, L).px(34, 26, S).px(18, 39, S).px(27, 41, S);  // さび
      b = nb(48); disc(b, 13, 21, 3.5, M); disc(b, 31, 21, 3.5, M); tone(b, a, 1, 1); over(g, b);                      // 肩
      b = nb(48); disc(b, 9, 28, 7, s.charAt(1)); disc(b, 9, 28, 6, s.charAt(0)); disc(b, 9, 28, 1.6, s.charAt(1));    // 丸い盾
      b.px(8, 27, s.charAt(0)).px(5, 24, s.charAt(1)).px(13, 24, s.charAt(1)).px(5, 32, s.charAt(1)).px(13, 32, s.charAt(1));
      over(g, b);
      g.put(15, 1, [                                                                                                   // ランタンのかぶと
        '......LM......',
        '.....L..M.....',
        '.....L..M.....',
        '....LLLMMM....',
        '..LLLLMMMMMS..',
        'LLLLMMMMMMMMSS',
        '.LMMMMMMMMMMS.',
        '.L1111111111S.',
        '.L1111111111S.',
        '.L1111111111S.',
        '.L1111111111S.',
        '.L1111111111S.',
        '.L1111111111S.',
        '.L1111111111S.',
        '.LMMMMMMMMMSS.',
        'LLMMMMMMMMMMSS',
        '..SSSSSSSSSS..',
        '...SSSSSSSS...'], { L: L, M: M, S: S, 1: c.inside });
      g.rect(20, 8, 1, 7, M);
      eye(g, 17, 10, 2, 3); eye(g, 22, 10, 3, 3);
    },
    // 頭が大かぼちゃ（くり抜いた目）、つるの体、木の盾
    vine: function (g, c) {
      var k = c.body, v = c.vine.charAt(0) + c.vine, e = v.charAt(0), D = v.charAt(2), s = c.shield, b = nb(48);
      tube(b, [[20, 33], [18, 39], [17, 43]], 1.8, 1.8, e); tube(b, [[25, 33], [27, 39], [28, 43]], 1.8, 1.8, e);      // 脚（つる）
      b.rect(13, 43, 6, 2, e).rect(27, 43, 6, 2, e);
      tube(b, [[26, 23], [31, 25], [34, 30], [33, 35]], 1.6, 1.6, e); b.put(31, 35, ['.ee..', 'eeeee', '.eee.', '..e..']);   // 後ろの腕と葉の手
      tube(b, [[19, 23], [14, 26], [11, 29]], 1.6, 1.6, e);
      tube(b, [[19, 22], [21, 27], [19, 33]], 2, 2, e); tube(b, [[25, 22], [23, 27], [26, 33]], 2, 2, e); tube(b, [[22, 21], [22, 33]], 2, 2, e);
      tone(cut(b, 48), v, 0, 1);
      b.line(18, 24, 26, 27, D).line(18, 28, 26, 31, D).px(36, 27, e).px(37, 26, e).px(37, 25, D).px(15, 40, e).px(14, 39, D);
      over(g, b);
      g.put(3, 21, [                                                                                                   // 木の盾
        '.TTTTTTTTT.',
        'TTTtTTTtTTt',
        'TTTtTTTtTTt',
        'ttttttttttt',
        'TTTtTTTtTTt',
        'TTTtTTTtTTt',
        'TTTtTTTtTTt',
        'TTTtTTTtTTt',
        'TTTtTTTtTTt',
        'TTTtTTTtTTt',
        'ttttttttttt',
        'TTTtTTTtTTt',
        '.TTtTTTtTt.',
        '..TtTTTtt..',
        '...ttttt...'], { T: s.charAt(0), t: s.charAt(1) });
      b = nb(48).ell(22, 12, 11, 8.5, k.charAt(1));                                                                    // かぼちゃの頭
      var hi = nb(48).ell(20.5, 11, 10, 7.5, 'L'), i;
      for (i = 0; i < b.a.length; i++) if (b.a[i] !== '.' && hi.a[i] !== '.') b.a[i] = k.charAt(0);
      tone(b, k, 0, 1);
      hi = b.clone(); groove(hi, bend([[17, 4], [14, 12], [17, 20]])); groove(hi, [[22, 4], [22, 20]]); groove(hi, bend([[27, 4], [30, 12], [27, 20]]));
      for (i = 0; i < b.a.length; i++) if (b.a[i] === k.charAt(0)) b.a[i] = hi.a[i];
      b.put(21, 1, ['.eD.e.', 'eD..De', 'eD.eD.'], { e: e, D: D });                                                    // へたと巻きひげ
      b.put(13, 8, ['...x.', '..xxx', '.xxxx', 'xxxxx'], { x: k.charAt(2) }).put(22, 8, ['..xx..', '.xxxx.', 'xxxxxx', 'xxxxxx'], { x: k.charAt(2) });
      b.put(14, 14, ['x..............x', '.xxx.xxx.xxx.xx.', '..xxxx.xxx.xxx..', '....xxxxxxxx....'], { x: k.charAt(2) });
      over(g, b);
      eye(g, 15, 10, 2, 2); eye(g, 24, 10, 2, 2);
    }
  };
  function r4_armor(o) { return r4(o, ARMOR[o.kind]); }

  boss('lamp_4', 48, r4_armor({ kind: 'plate', c: { body: 'Oox', inside: '1', shield: 'tx' }, glow: [{ 1: 'v' }, [16, 8, 11, 7]], crack: ['x', [27, 20, 25, 23, 27, 25, 24, 28], [10, 22, 8, 26, 10, 28]] }));
  boss('harvest_4', 48, r4_armor({ kind: 'vine', c: { body: 'Oox', vine: 'eD', shield: 'Tt' }, glow: [{ x: 'o' }, [14, 14, 14, 4]], crack: ['x', [26, 4, 24, 7, 26, 9], [8, 22, 6, 26, 8, 29, 6, 32]] }));

  /* r4_shell 殻もの: カブトムシ・カニ・カメ・サソリ（形は1体ずつ） */
  var CLAW_L = ['...ooo....', '..ooooo...', '.oo..oooo.', 'oo....ooox', '.......oox', 'oo....ooxx', '.oo..oooxx', '..oooooxx.', '...oxxxx..'];
  var CLAW_S = ['..ooo...', '.oooooo.', 'oo..ooox', '.....oox', 'oo..ooxx', '.ooooxx.', '..oxxx..'];
  var SHELL = {
    // カブトムシ: 大きな角、殻に花の模様（色が抜けている）
    beetle: function (g, c) {
      var k = c.body, L = k.charAt(0), M = k.charAt(1), h = c.horn.charAt(0) + c.horn, b, hi, i;
      [[[14, 38], [10, 41], [9, 44]], [[24, 39], [22, 42], [20, 44]], [[35, 38], [39, 41], [41, 44]]].forEach(function (l) { limb(g, l, L, M); });
      g.px(8, 44, L).px(19, 44, L).px(43, 44, M);
      b = nb(48).ell(30, 28, 13.5, 11, M); hi = nb(48).ell(27, 25, 10, 7, L);                                          // 殻（左上が光）
      for (i = 0; i < b.a.length; i++) if (b.a[i] !== '.' && hi.a[i] !== '.') b.a[i] = L;
      over(g, b);
      path(g, bend([[19, 34], [30, 37], [42, 32]]), L);
      g.put(24, 21, ['....ggg....', '....ggg....', '.gg..g..gg.', 'gggg...gggg', '.ggg.g.ggg.', '...g...g...', '..ggg.ggg..', '..ggg.ggg..', '...g...g...'], { g: c.mark });
      b = nb(48).ell(15, 31, 6, 7, M); hi = nb(48).ell(13, 28, 4, 4, L);                                               // 胸
      for (i = 0; i < b.a.length; i++) if (b.a[i] !== '.' && hi.a[i] !== '.') b.a[i] = L;
      over(g, b, { 1: L, G: M });
      tube(g, [[13, 25], [10, 21]], 1, 0.8, h.charAt(2));
      b = nb(48).ell(8, 35, 4.5, 4.5, M); tone(b, k + M, 1, 0); over(g, b, { 1: L, G: M });                           // 頭
      b = nb(48); tube(b, bend([[7, 32], [4, 26], [5, 19], [9, 14]]), 1.6, 1.2, h.charAt(1)); tube(b, [[9, 14], [6, 10]], 1, 0.8, h.charAt(1)); tube(b, [[9, 14], [13, 11]], 1, 0.8, h.charAt(1));
      tone(b, h, 0, 1); over(g, b);                                                                                    // 大きな角
      eye(g, 5, 34, 3, 3);
    },
    // カニ: 片方だけ大きな鉄のはさみ、棒の上の目
    crab: function (g, c) {
      var s = c.body, k = c.claw, R = s.charAt(1), r = s.charAt(2), b;
      [[[16, 34], [11, 36], [9, 44]], [[18, 36], [14, 39], [13, 44]], [[21, 38], [19, 41], [18, 44]], [[38, 34], [43, 36], [45, 44]], [[36, 36], [40, 39], [41, 44]], [[33, 38], [35, 41], [36, 44]]].forEach(function (l) {
        limb(g, [l[0], l[1]], R, R); limb(g, [l[1], l[2]], R, r);
      });
      limb(g, [[38, 29], [42, 25]], R, r);                                                                             // 後ろの小さなはさみ
      g.put(40, 18, ['.RR..R.', 'RRR.RRr', 'RRRRRRr', '.RRRRr.', '..Rrr..'], { R: R, r: r });
      b = nb(48); tube(b, [[16, 30], [10, 27], [8, 20]], 1.8, 1.8, R); tone(b, s, 0, 1); over(g, b);
      g.rect(21, 18, 2, 6, R).rect(22, 19, 1, 5, r).rect(31, 18, 2, 6, R).rect(32, 19, 1, 5, r);                       // 目の棒
      b = nb(48).ell(27, 31, 13, 7.5, R); tone(b, s, 2, 2);
      b.px(20, 27, s.charAt(0)).px(32, 26, s.charAt(0)).px(35, 29, s.charAt(0)).px(24, 30, r).px(30, 31, r).rect(24, 35, 7, 1, r).px(23, 34, r).px(31, 34, r);
      over(g, b);
      block(g, 19, 12, 5, 6, R + R + r); block(g, 29, 12, 5, 6, R + R + r);
      eye(g, 20, 13, 3, 3); eye(g, 30, 13, 3, 3);
      g.put(1, 5, [                                                                                                    // 鉄のはさみ
        '...gg........',
        '..ggG........',
        '.gggG....g...',
        '.ggGG...ggG..',
        '.ggGG..gggG..',
        '.gggG..ggGG..',
        '..ggGG.ggGG1.',
        '..gggGgggGG1.',
        '..ggggggGGG1.',
        '.ggggggGGGG11',
        '.gggggGGGGG11',
        '.ggwgGGGGGG11',
        '..gggGGGGG111',
        '..ggGGGGGG11.',
        '...GGGGGG11..',
        '....GGG111...'], { g: k.charAt(0), G: k.charAt(1), 1: k.charAt(2), w: 'w' });
    },
    // カメ: 甲羅に貝とサンゴがびっしり
    turtle: function (g, c) {
      var s = c.body, k = c.skin, m = c.coral.charAt(0) + c.coral, b, a;
      b = nb(48); tube(b, [[37, 34], [37, 42]], 3.2, 3.2, k.charAt(1)); tube(b, [[16, 34], [15, 42]], 3.2, 3.2, k.charAt(1)); b.poly([[43, 32], [46, 35], [42, 35]], k.charAt(1));
      tube(b, [[15, 31], [9, 28]], 2.6, 2.6, k.charAt(1)); b.ell(7, 27, 4.5, 4, k.charAt(1)); b.px(2, 28, k.charAt(1));
      tone(cut(b, 48), k, 1, 1); b.px(13, 44, k.charAt(2)).px(16, 44, k.charAt(2)).px(35, 44, k.charAt(2)).px(38, 44, k.charAt(2)).rect(3, 30, 4, 1, k.charAt(2));
      over(g, b);
      b = nb(48); tube(b, [[27, 20], [27, 11]], 1.2, 1, m.charAt(1)); tube(b, [[27, 14], [23, 7]], 1, 0.8, m.charAt(1)); tube(b, [[27, 12], [31, 5]], 1, 0.8, m.charAt(1)); tube(b, [[29, 9], [34, 9]], 0.8, 0.8, m.charAt(1));   // サンゴ
      tube(b, [[37, 23], [39, 15]], 1.1, 0.8, m.charAt(1)); tube(b, [[38, 18], [35, 13]], 0.8, 0.8, m.charAt(1)); tube(b, [[38, 19], [42, 14]], 0.8, 0.8, m.charAt(1));
      tone(b, m, 0, 1); over(g, b);
      b = nb(48).ell(28, 33, 15, 15, s.charAt(1)); b.erase(0, 34, 48, 14); tone(b, s, 2, 2);                           // 甲羅
      a = nb(48); path(a, bend([[18, 33], [20, 26], [28, 23], [36, 26], [38, 33]]), '0');
      [[20, 26, 16, 22], [28, 23, 28, 18], [36, 26, 40, 22], [23, 24, 21, 19], [33, 24, 35, 19], [24, 24, 24, 33], [32, 24, 32, 33]].forEach(function (l) { a.line(l[0], l[1], l[2], l[3], '0'); });
      for (var i = 0; i < a.a.length; i++) if (a.a[i] === '0' && b.a[i] !== '.') b.a[i] = s.charAt(2);
      b.rect(13, 33, 31, 3, s.charAt(0)).rect(13, 35, 31, 1, s.charAt(1)).erase(13, 35, 1, 1).erase(43, 35, 1, 1);
      for (i = 16; i < 43; i += 4) b.px(i, 34, s.charAt(2));
      over(g, b);
      g.put(18, 26, ['.W.', 'WWW', 'WwW']).put(33, 27, ['WW.', 'WwW']).put(26, 28, ['WW', 'Ww']).put(39, 30, ['W.', 'WW']).put(22, 20, ['WW']);   // 貝
      eye(g, 4, 25, 3, 3);
    },
    // サソリ: しま模様の砂岩の殻、大きなはさみ2つ、背中にそり上がった尾の針
    scorpion: function (g, c) {
      var s = c.body, q = c.claw, n = c.sting, b;
      [17, 22, 27, 32].forEach(function (x, i) { var d = i * 2 - 3; limb(g, [[x, 37], [x + d, 41], [x + d + (d < 0 ? -1 : 1), 44]], s.charAt(1), s.charAt(2)); });   // 脚
      function ball(x, y, rx, ry, stripe) {
        b = nb(48).ell(x, y, rx, ry, s.charAt(1)); tone(b, s, 1, 1);
        if (stripe) for (var j = 0; j < 48; j++) if (b.get(Math.round(x - 1), j) !== '.') b.px(Math.round(x - 1), j, c.stripe);
        over(g, b);
      }
      [[38, 30, 3.2], [42, 25, 3], [43, 19, 2.8], [40, 13.5, 2.6], [35, 10.5, 2.4], [30.5, 10.5, 2.4]].forEach(function (t, i) { ball(t[0], t[1], t[2], t[2], i < 5); });   // 尾
      g.put(25, 11, ['..g', '.gG', 'gG.', 'g..', 'G..'], { g: n.charAt(0), G: n.charAt(1) });                          // 針
      limb(g, [[13, 32], [10, 27]], q.charAt(0), q.charAt(1)); g.put(3, 19, CLAW_S, { o: q.charAt(0), x: q.charAt(1) });   // 奥のはさみ
      [[34, 33], [29, 33.5], [24, 34], [19, 34.5]].forEach(function (t) { ball(t[0], t[1], 4.5, 5, true); });          // 胴
      ball(14, 35, 4.5, 4.5);
      tube(g, [[12, 39], [9, 39]], 1.5, 1.5, q.charAt(0)); g.put(1, 34, CLAW_L, { o: q.charAt(0), x: q.charAt(1) });   // 手前のはさみ
      eye(g, 11, 33, 2, 2);
    }
  };
  function r4_shell(o) { return r4(o, SHELL[o.kind]); }

  boss('flower_4', 48, r4_shell({ kind: 'beetle', c: { body: 'G1', mark: 'g', horn: 'wg' }, rim: '1G', glow: [{ g: 'w' }, [23, 20, 13, 11]], crack: ['g', [36, 19, 34, 22, 36, 24, 33, 27], [20, 28, 22, 31]] }));
  boss('water_4', 48, r4_shell({ kind: 'crab', c: { body: 'FRr', claw: 'gG1' }, glow: [{ R: 'F' }, [18, 25, 12, 4]], crack: ['r', [30, 24, 28, 27, 30, 29, 27, 32], [6, 15, 5, 18, 7, 20]] }));
  boss('star_4', 48, r4_shell({ kind: 'turtle', c: { body: 'xX1', skin: 'Ttx', coral: 'Mm' }, glow: [{ w: 'W', m: 'M' }, [14, 4, 30, 28]], crack: ['1', [34, 19, 32, 22, 34, 25, 31, 28], [20, 21, 22, 24]] }));
  boss('sand_4', 48, r4_shell({ kind: 'scorpion', c: { body: 'ftx', stripe: 'a', claw: 'ox', sting: 'gG' }, glow: [{ g: 'w', G: 'g' }, [24, 10, 4, 6]], crack: ['x', [30, 29, 28, 32, 30, 34, 28, 37], [21, 30, 22, 33]] }));

  /* r4_tree 歩く古木: 幹のうろが顔、枝の腕、根の足、頭に葉 */
  function r4_tree(o) {
    return r4(o, function (g, c) {
      var t = c.body, l = c.leaf, b;
      b = nb(48); tube(b, [[17, 37], [11, 42], [7, 44]], 3, 1.6, t.charAt(1)); tube(b, [[31, 37], [36, 42], [41, 44]], 3, 1.6, t.charAt(1)); tube(b, [[24, 38], [23, 44]], 3, 2.5, t.charAt(1));   // 根の足
      tube(b, bend([[17, 23], [10, 25], [5, 31]]), 2.2, 1.2, t.charAt(1)); b.line(5, 31, 2, 33, t.charAt(1)).line(5, 31, 4, 35, t.charAt(1)).line(5, 31, 7, 35, t.charAt(1));                 // 枝の腕
      tube(b, bend([[31, 23], [38, 20], [42, 13]]), 2.2, 1.2, t.charAt(1)); b.line(42, 13, 45, 10, t.charAt(1)).line(42, 13, 40, 9, t.charAt(1));
      b.poly([[16, 15], [32, 15], [31, 26], [33, 38], [15, 38], [17, 26]], t.charAt(1));                                // 幹
      tone(cut(b, 48), t, 2, 1, true);
      [[21, 33, 21, 36], [27, 16, 27, 19], [29, 30, 29, 34], [19, 16, 19, 18], [25, 35, 25, 37]].forEach(function (q) { b.line(q[0], q[1], q[2], q[3], t.charAt(2)); });
      b.ell(23, 25, 6, 5, c.hollow).rect(19, 20, 9, 1, t.charAt(2)).rect(18, 21, 11, 1, t.charAt(2)).rect(21, 32, 5, 1, t.charAt(2));   // うろ
      over(g, b);
      b = nb(48);
      [[24, 9, 12, 7], [14, 12, 6, 5], [34, 12, 6, 5], [20, 5, 6, 4], [29, 5, 6, 4], [43, 8, 3, 2.5], [9, 24, 2.5, 2]].forEach(function (e) { b.ell(e[0], e[1], e[2], e[3], l.charAt(1)); });   // 葉
      tone(b, l, 2, 2);
      [[15, 8], [22, 6], [30, 9], [19, 12], [26, 13], [34, 10], [12, 13]].forEach(function (p) { b.px(p[0], p[1], l.charAt(0)).px(p[0] + 1, p[1] + 1, l.charAt(2)); });
      over(g, b);
      eye(g, 19, 23, 2, 3); eye(g, 24, 23, 3, 3);
    });
  }
  boss('forest_4', 48, r4_tree({ c: { body: 'xX1', leaf: 'eDd', hollow: 'v' }, glow: [{ v: 'p' }, [17, 20, 13, 11]], crack: ['1', [29, 17, 27, 20, 29, 22], [20, 31, 18, 34, 20, 36]] }));

  /* ---------- 役5 まほう使い（r5_robe）48×48 ----------
     長いローブ（足は見えない）＋頭（帽子）＋持ち物＋前のそで。コマ: 1＝体ごと1ドット浮き、杖の先の光がゆれる / 2＝帽子がずれ、杖が傾く */
  // 行ごとに横へずらして傾ける（py 行目が支点）
  function skew(b, py, k) {
    var o = nb(b.w, b.h), x, y, c;
    for (y = 0; y < b.h; y++) for (x = 0; x < b.w; x++) { c = b.get(x, y); if (c !== '.') o.px(x + Math.round((py - y) * k), y, c); }
    return o;
  }
  function mass(pts, c) { return tone(cut(nb(48).poly(pts, c.charAt(1)), 48), c, 2, 2); }
  function lines(b, k, list) { list.forEach(function (q) { b.line(q[0], q[1], q[2], q[3], k); }); return b; }
  function rows3(c, more) { var m = { L: c.charAt(0), M: c.charAt(1), S: c.charAt(2) }; Object.keys(more || {}).forEach(function (k) { m[k] = more[k]; }); return m; }
  var STD = [[17, 22], [29, 22], [32, 30], [36, 44], [11, 44], [15, 30]], FOLD = [[20, 32, 18, 43], [27, 30, 30, 43], [24, 35, 24, 43]];
  var ROBE = {
    std: function (c) { return lines(mass(STD, c.robe), c.robe.charAt(2), FOLD); },
    wide: function (c) { return lines(mass([[17, 22], [29, 22], [34, 30], [40, 44], [8, 44], [13, 30]], c.robe), c.robe.charAt(2), [[19, 32, 15, 43], [28, 30, 33, 43], [24, 34, 24, 43], [21, 38, 20, 43]]); },
    // 燕尾服: すそが2本の尾に分かれる。白いシャツの胸と蝶ネクタイ
    tail: function (c) {
      var b = mass([[17, 22], [29, 22], [31, 30], [34, 44], [27, 44], [25, 38], [23, 44], [12, 44], [15, 30]], c.robe);
      b.put(17, 22, ['WWWW', '1WWW', '.WWW', '.WW.', '.WW.', '.W..'], { 1: c.robe.charAt(2) }).px(19, 23, c.robe.charAt(2)).px(18, 25, 'w').px(18, 27, 'w');
      return lines(b, c.robe.charAt(2), [[28, 30, 30, 42], [19, 33, 17, 43]]);
    },
    // コート: まっすぐなすそ、前の合わせとボタン
    coat: function (c) {
      var b = mass([[16, 22], [30, 22], [32, 30], [34, 44], [13, 44], [14, 30]], c.robe);
      lines(b, c.robe.charAt(2), [[19, 24, 18, 43], [28, 30, 30, 43]]);
      return b.px(20, 27, c.trim).px(20, 31, c.trim).px(20, 35, c.trim).px(20, 39, c.trim).rect(15, 32, 3, 1, c.robe.charAt(2)).rect(26, 33, 4, 1, c.robe.charAt(2));
    },
    // 葉のマント: すそがぎざぎざ、葉の重なり
    leaf: function (c) {
      var b = mass(STD, c.robe), x, y;
      for (x = 10; x < 38; x++) b.erase(x, 45 - [0, 1, 2, 1][x % 4], 1, 3);
      for (y = 27; y < 44; y += 5) for (x = 12 + (y % 2) * 2; x < 36; x += 4) if (b.get(x, y) === c.robe.charAt(1) && b.get(x - 1, y - 1) === c.robe.charAt(1)) b.px(x, y, c.robe.charAt(2)).px(x - 1, y - 1, c.robe.charAt(2)).px(x + 1, y - 1, c.robe.charAt(2)).px(x, y - 2, c.robe.charAt(0));
      return b;
    },
    // すそがゆれる（コマごとに波がずれる）
    wave: function (c, f) {
      var b = lines(mass(STD, c.robe), c.robe.charAt(2), FOLD), x;
      for (x = 10; x < 38; x++) b.erase(x, 45 - [0, 0, 1, 2, 1, 0][(x + (f === 1 ? 3 : 0)) % 6], 1, 3);
      return b;
    }
  };
  var HAT_WITCH = [
    '.................LL....',
    '................LLM....',
    '...............LLMM....',
    '.............LLMMM.....',
    '............LLLMMM.....',
    '...........LLLMMMM.....',
    '..........LLLMMMMMS....',
    '.........LLLMMMMMMS....',
    '........IIIIIIIIIII....',
    '..LLLLLLLLLMMMMMMMMMSS.',
    'LLLLLMMMMMMMMMMMMMSSSSS'];
  var HAT_RAIN = [
    '.........LLLLLL..........',
    '.......LLLLMMMMMM........',
    '......LLLMMMMMMMMS.......',
    '......LLMMMMMMMMMS.......',
    '......IIIIIIIIIIII.......',
    '.....LLMMMMMMMMMMSS......',
    '..LLLLLMMMMMMMMMMMMMSS...',
    'LLLLMMMMMMMMMMMMMMMMMMSSS',
    'L......................SS'];
  var HAT_BRIM = [
    '........LLLLLLLLL........',
    '.......LLMMMMMMMMS.......',
    '.......LMMMMMMMMMS.......',
    '.......LMMMMMMMMMS.......',
    '.......LMMMMMMMMMS.......',
    '.......IIIIIIIIIII.......',
    '..LLLLLLMMMMMMMMMMSSSS...',
    'LLLLLMMMMMMMMMMMMMMMSSSSS',
    '.LLMMMMMMMMMMMMMMMMMMSSS.'];
  var HAT_TOP = [
    '..MMMMMMMMMMMMM..',
    '...MMMMMMMMMMM...',
    '...MMMMMMMMMMM...',
    '...MMMMMMMMMMM...',
    '...MMMMMMMMMMM...',
    '...IIIIIIIIIII...',
    '...IIIIIIIIIII...',
    '...MMMMMMMMMMM...',
    'MMMMMMMMMMMMMMMMM',
    '.MMMMMMMMMMMMMMM.'];
  var MITRE = [
    '.....LM.....',
    '....LLMM....',
    '...LLLMMM...',
    '..LLLLMMMM..',
    '..LLLIMMMM..',
    '.LLLIIIMMMM.',
    '.LLLLIMMMMM.',
    'LLLLLLMMMMMM',
    'IIIIIIIIIIII'];
  var MASK_DEER = [
    '.....LLLLLL...',
    '...LLLLLLLLS..',
    '..LLLLLLLLLLS.',
    '..LLLLLLLLLLS.',
    '..LLLLLLLLLLS.',
    '..LLLLLLLLLLS.',
    '.LLLLLLLLLLLS.',
    '.LLLLLLLLLLS..',
    'LLLLLLLLLSS...',
    'LLSLLLLLSS....',
    '.LLLLLSSS.....',
    '..SSSSS.......'];
  var VEIL = [
    '.ILILILILILIL.',
    '.LLLLLLLLLLLS.',
    '.LLLLLLLLLLLS.',
    '.LLLLLLLLLLLS.',
    '.LLLLLLLLLLLS.',
    '.LLLLLLLLLLSS.',
    '.I.I.I.I.I.I..'];
  var HAIRCAP = [
    '...........MM.',
    '....LLLLLLMMM.',
    '..LLLLLLLLLM..',
    '.LLLLLLLLLLMM.',
    '.LLLLLLLLLMMM.',
    'IIIIIIIIIIIIII',
    'LL.........MMM',
    'L..........MMM',
    '...........MMM',
    '...........MMM',
    '...........MM.',
    '..........MMM.',
    '..........MM..'];
  function face(g, sk, mouth) {
    var b = nb(48).ell(21.5, 16, 5.5, 5.2, sk.charAt(0)); tone(b, sk.charAt(0) + sk, 0, 1);
    if (mouth !== false) b.rect(19, 19, 2, 1, DK[sk.charAt(1)]);
    return over(g, b);
  }
  function eyes2(g, x, y) { eye(g, x, y, 2, 3); return eye(g, x + 4, y, 3, 3); }
  // 頭: d＝帽子のずれ（hit のコマ）
  var HEAD = {
    // とんがり帽子（つらら付き）と長い髪
    witch: function (g, c, d) {
      var h = c.hair, b = nb(48);
      tube(b, [[26, 14], [29, 22], [29, 31]], 3, 2, h.charAt(1)); tone(b, h, 1, 1); over(g, b);
      face(g, c.skin); eyes2(g, 18, 15);
      g.rect(16, 13, 1, 6, h.charAt(0)).rect(17, 13, 3, 1, h.charAt(0));
      g.put(11 + d[0], 2 + d[1], HAT_WITCH, rows3(c.hat, { I: h.charAt(0) }));
      g.put(12 + d[0], 13 + d[1], ['i.i', 'c..'], { i: h.charAt(0), c: h.charAt(1) }).put(31 + d[0], 13 + d[1], ['i.i', 'i..', 'c..'], { i: h.charAt(0), c: h.charAt(1) });
    },
    // 深いフード（顔は暗がり）。tall＝先のとがった長いフード
    hood: function (g, c, d, tall) {
      var r = c.robe, b = nb(48), x = d[0], y = d[1];
      b.ell(22 + x, 15 + y, 8, 8, r.charAt(1));
      if (tall) { b.poly([[16 + x, 10 + y], [23 + x, 2 + y], [28 + x, 3 + y], [30 + x, 12 + y]], r.charAt(1)); tube(b, [[27 + x, 4 + y], [32 + x, 8 + y], [34 + x, 17 + y]], 2, 1, r.charAt(1)); }
      else b.poly([[25 + x, 8 + y], [32 + x, 6 + y], [34 + x, 10 + y], [30 + x, 14 + y]], r.charAt(1));
      tone(b, r, 2, 2);
      if (c.trim) b.ell(20 + x, 16.5 + y, 5.6, 6, c.trim);
      b.ell(20 + x, 16.5 + y, 4.6, 5, c.inside);
      over(g, b);
      eyes2(g, 17 + x, 15 + y);
    },
    hood2: function (g, c, d) { HEAD.hood(g, c, d, true); },
    // シカの角の仮面
    antler: function (g, c, d) {
      var r = c.robe, m = c.mask, b = nb(48), x = d[0], y = d[1];
      b.ell(23, 15.5, 7.5, 7.5, r.charAt(1)); tone(b, r, 2, 2); over(g, b);
      limb(g, [[18 + x, 10 + y], [16 + x, 6 + y], [14 + x, 3 + y]], m.charAt(0), m.charAt(1)); limb(g, [[24 + x, 10 + y], [27 + x, 6 + y], [29 + x, 3 + y]], m.charAt(0), m.charAt(1));
      lines(g, m.charAt(0), [[16 + x, 6 + y, 13 + x, 6 + y], [15 + x, 5 + y, 18 + x, 2 + y], [27 + x, 6 + y, 31 + x, 6 + y], [28 + x, 5 + y, 25 + x, 2 + y]]);
      g.put(14 + x, 10 + y, MASK_DEER, { L: m.charAt(0), S: m.charAt(1) });
      eyes2(g, 17 + x, 14 + y);
    },
    // シルクハットとひげ
    tophat: function (g, c, d) {
      g.rect(26, 12, 3, 7, c.hair);
      face(g, c.skin, false); eyes2(g, 18, 15);
      g.put(16, 19, ['1.....', '.11.11', '...1..'], { 1: c.robe.charAt(2) });
      g.put(14 + d[0], 2 + d[1], HAT_TOP, { M: c.hat, I: c.robe.charAt(1) });
    },
    // 帽子なし: 髪とはちまき
    hair: function (g, c, d) {
      face(g, c.skin); eyes2(g, 18, 15);
      g.put(15, 8, HAIRCAP, rows3(c.hair, { I: c.scarf.charAt(0) }));
      g.put(28 + d[0], 14 + d[1], ['Y.', 'Yy', '.Y', '.y'], { Y: c.scarf.charAt(0), y: c.scarf.charAt(1) });
    },
    // つばの広い帽子と長い髪
    rainhat: function (g, c, d) {
      var h = c.hair, b = nb(48);
      tube(b, [[27, 14], [29, 22], [29, 29]], 2.6, 2, h.charAt(1)); tone(b, h, 1, 1); over(g, b);
      face(g, c.skin); eyes2(g, 18, 15);
      g.rect(15, 13, 2, 9, h.charAt(1)).rect(15, 13, 1, 9, h.charAt(0)).rect(17, 13, 4, 1, h.charAt(1));
      g.put(11 + d[0], 4 + d[1], HAT_RAIN, rows3(c.hat + '1', { I: c.rain }));
    },
    // 頭の布と、顔の下半分のベール
    veil: function (g, c, d) {
      var r = c.robe, v = c.veil, b = nb(48);
      b.ell(22 + d[0], 14.5 + d[1], 7.5, 7.5, r.charAt(1)); b.rect(27 + d[0], 15 + d[1], 4, 10, r.charAt(1)); tone(b, r, 2, 2); over(g, b);
      face(g, c.skin, false); eyes2(g, 18, 13);
      g.rect(17 + d[0], 11 + d[1], 10, 1, c.gem).px(20 + d[0], 12 + d[1], c.ball.charAt(0)).px(20 + d[0], 11 + d[1], c.ball.charAt(0));
      g.put(15, 17, VEIL, { L: v.charAt(0), S: v.charAt(1), I: c.gem });
    },
    // ターバン
    turban: function (g, c, d) {
      var t = c.hat, b = nb(48), x = d[0], y = d[1];
      face(g, c.skin); eyes2(g, 18, 15);
      b.ell(22 + x, 9 + y, 8, 5.5, t.charAt(0)); b.rect(28 + x, 13 + y, 3, 8, t.charAt(0)); tone(b, t.charAt(0) + t, 0, 1);
      lines(b, t.charAt(1), [[15 + x, 11 + y, 22 + x, 5 + y], [18 + x, 13 + y, 27 + x, 6 + y], [23 + x, 14 + y, 29 + x, 10 + y], [29 + x, 15 + y, 29 + x, 19 + y]]);
      b.put(16 + x, 9 + y, ['.Y.', 'YVY', '.Y.'], { Y: c.lamp.charAt(0), V: 'V' });
      over(g, b);
    },
    // 顔の半分に仮面、長い髪
    mask: function (g, c, d) {
      var h = c.hair, m = c.mask, b = nb(48);
      tube(b, [[25, 12], [30, 21], [30, 33]], 3.5, 2, h.charAt(1)); b.ell(22, 13.5, 7, 6.5, h.charAt(1)); tone(b, h, 2, 1); over(g, b);
      face(g, c.skin); eye(g, 18, 15, 2, 3);
      g.rect(17, 11, 10, 2, h.charAt(1)).rect(17, 11, 4, 1, h.charAt(0)).px(21, 13, h.charAt(1)).rect(16, 13, 1, 4, h.charAt(1));
      g.put(22 + d[0], 13 + d[1], ['LLLLLS', 'LLLLLS', 'LLLLLS', 'LLLLLS', 'LLLLLS', '.LLLLS', '..LLS.'], { L: m.charAt(0), S: m.charAt(1) });
      if (d[0] || d[1]) g.rect(22 + d[0], 15 + d[1], 3, 3, 'P'); else eye(g, 22, 15, 3, 3);
    },
    // つばの広い帽子を深くかぶる。高いえり
    merchant: function (g, c, d) {
      var sk = c.skin;
      face(g, sk, false); g.rect(17, 12, 10, 2, sk.charAt(1)); eyes2(g, 18, 15);
      g.put(15, 19, ['LLLLLLLLLLMMS.', '.LLLLLMMMMMMSS', '..LLLMMMMMMSS.'], rows3(c.robe));
      g.put(10 + d[0], 3 + d[1], HAT_BRIM, rows3(c.hat.charAt(0) + c.hat, { I: c.hat.charAt(1) }));
    },
    // 背の高い司祭の帽子
    mitre: function (g, c, d) {
      face(g, c.skin); eyes2(g, 18, 15);
      g.put(27 + d[0], 11 + d[1], ['LM', 'LM', 'LM', 'LM', 'LM', 'LM', 'II'], rows3(c.robe, { I: c.trim }));
      g.put(16 + d[0], 2 + d[1], MITRE, rows3(c.robe, { I: c.trim }));
    }
  };
  var SHEET = ['WWWW.', 'WWWWW', 'WwwwW', 'WWWWW', 'WwwwW', '.WWWW'];
  // 持ち物（杖など）: f＝コマ。光の点は f=0・1 だけ
  var ITEM = {
    // 雪の結晶の杖
    snow: function (b, c, f) {
      var s = c.staff;
      b.rect(8, 10, 1, 35, s.charAt(2));
      b.put(5, 3, ['...W...', '.W.W.W.', '..WWW..', 'WWWIWWW', '..WWW..', '.W.W.W.', '...W...'], { W: s.charAt(0), I: f === 1 ? s.charAt(0) : s.charAt(1) });
      if (f === 0) { light(12, 2, s.charAt(1)); light(4, 10, s.charAt(1)); }
      if (f === 1) { light(4, 2, s.charAt(0)); light(12, 10, s.charAt(0)); light(13, 6, s.charAt(1)); }
    },
    // ろうがたれた燭台の杖。口元に細い煙
    candle: function (b, c, f) {
      var w = c.wax, m = c.trim;
      b.rect(7, 14, 1, 31, m).rect(8, 14, 1, 31, DK[m]);
      b.put(2, 4, ['......1.....', '.....af.....', '.....af.....', '..1..af..1..', '.aa..af..aa.', '.af..af..af.', '.af.aaf..af.', 'aaf..af..aaf', '.yyyyyyyyyy.', '..z..yz..z..'], { a: w.charAt(0), f: w.charAt(1), y: m, z: DK[m], 1: '1' });
      b.px(7, 15, w.charAt(0)).px(7, 16, w.charAt(0));
      if (f === 0) { light(8, 3, 'y'); [[15, 21], [14, 20], [14, 19], [13, 18], [13, 16]].forEach(function (p, i) { light(p[0], p[1], i > 2 ? 'G' : 'g'); }); }
      if (f === 1) { light(8, 3, 'O'); light(8, 2, 'y'); [[15, 21], [15, 20], [14, 19], [14, 17], [13, 15]].forEach(function (p, i) { light(p[0], p[1], i > 2 ? 'G' : 'g'); }); }
    },
    // ほたるを閉じこめたびん
    jar: function (b, c, f) {
      b.put(4, 22, ['..gggg..', '.gggggg.', '.wwwwww.', 'w111111w', 'w111111w', 'w111111w', 'w111111w', 'w111111w', '.wwwwww.']);
      (f === 1 ? [[7, 25], [9, 27], [6, 29]] : [[6, 26], [9, 28], [8, 25]]).forEach(function (p) { b.px(p[0], p[1], c.glow); });
      if (f === 1) { light(3, 24, c.glow); light(12, 29, c.glow); }
    },
    // 白い指揮棒と、舞う白紙の楽譜
    baton: function (b, c, f) {
      var k = f === 1 ? 1 : 0;
      b.line(11, 27, 3, 17, 'W');
      b.put(2, 4 + k, SHEET).put(39, 12 - k, SHEET).put(38, 27 + k, SHEET);
      if (f === 1) { light(2, 15, 'W'); light(4, 15, 'W'); light(2, 17, 'W'); }
    },
    // 大きな羽のうちわ
    fan: function (b, c, f) {
      var w = c.fan;
      [[2, 24], [2, 17], [5, 11], [10, 9], [14, 12]].forEach(function (t) { var q = nb(48); tube(q, [[10, 26], t], 1.1, 1.9, w.charAt(0)); tone(q, w.charAt(0) + w, 0, 1); over(b, q); });
      b.rect(10, 26, 2, 6, c.scarf.charAt(1)).px(10, 26, c.scarf.charAt(0));
      if (f === 1) { light(1, 14, 'W'); light(7, 7, 'W'); light(13, 8, 'W'); }
    },
    // さかさまの傘の杖。傘から雨
    umbrella: function (b, c, f) {
      b.rect(8, 11, 1, 34, c.hat.charAt(1));
      b.put(1, 2, ['.......SS......', '.......S.S.....', 'L...L..S..L...L', 'LL.LLL.S.LLL.MM', 'LLLLLLLLLMMMMMM', '.LLLLLLMMMMMMS.', '..LLLLMMMMMSS..', '...LLLMMMMSS...', '.....LMMSS.....'], rows3(c.canopy));
      lines(b, c.canopy.charAt(2), [[3, 6, 6, 9], [12, 6, 10, 9]]);
      if (f < 2) [[2, 10], [2, 11], [4, 13], [4, 14], [6, 12], [6, 13], [11, 14], [11, 15], [13, 17], [13, 18], [3, 18], [5, 21]].forEach(function (p) { light(p[0], p[1] + f * 2, c.rain); });
    },
    // 雲の入った水晶玉
    ball: function (b, c, f) {
      var k = f === 1 ? 1 : 0;
      b.rect(5, 33, 7, 2, c.veil.charAt(1)).rect(6, 33, 5, 1, c.veil.charAt(0));
      disc(b, 8, 28, 5, c.ball.charAt(0)); tone(b, c.ball.charAt(0) + c.ball.charAt(0) + 'B', 0, 1);
      b.put(5 + k, 27, ['.ww..', 'wwww.', '.wwww'], { w: c.ball.charAt(1) }).put(8 - k, 30, ['.ww', 'www'], { w: c.ball.charAt(1) }).px(6, 25, 'W').px(5 + k, 26, 'W');
      if (f === 1) { light(8, 21, 'W'); light(14, 25, c.ball.charAt(0)); }
    },
    // 魔法のランプ（口からかげろう）
    lamp: function (b, c, f) {
      b.put(2, 23, ['......Y.....', '.....YYY....', 'Y...YYYYY..y', 'YY.YYYYYYYy.y', '.YYYYYYYYYyy', '..YYYYYYYyy.', '....yyyy....', '...yyyyyy...'], { Y: c.lamp.charAt(0), y: c.lamp.charAt(1) });
      if (f < 2) (f ? [[2, 23], [1, 21], [2, 19], [3, 17], [2, 15]] : [[1, 23], [2, 21], [1, 19], [2, 17], [3, 15]]).forEach(function (p, i) { light(p[0], p[1], i > 2 ? 'h' : 'J'); });
    },
    // 手鏡
    mirror: function (b, c, f) {
      var m = c.mask;
      disc(b, 7, 24, 4.2, m.charAt(1)); disc(b, 7, 24, 3, c.glass); b.rect(7, 29, 2, 5, m.charAt(1)).px(7, 29, m.charAt(0));
      if (f === 1) b.line(6, 26, 9, 23, 'W'); else b.line(5, 25, 7, 23, 'W');
      b.px(4, 21, m.charAt(0)).px(5, 20, m.charAt(0)).px(6, 20, m.charAt(0));
      if (f === 1) { light(2, 19, 'W'); light(12, 20, c.glass); }
    },
    // てんびん（コマごとに傾きが入れ替わる）
    scale: function (b, c, f) {
      var Y = c.scale, y = DK[Y], t = f === 1 ? -1 : 1;
      b.rect(8, 15, 1, 11, Y).px(8, 14, y).px(7, 13, y).px(9, 13, y).px(8, 12, y);
      b.line(3, 18 + t, 13, 18 - t, Y);
      [[3, 18 + t], [13, 18 - t]].forEach(function (p) { b.rect(p[0], p[1] + 1, 1, 3, y).rect(p[0] - 2, p[1] + 4, 5, 1, Y).rect(p[0] - 1, p[1] + 5, 3, 1, y); });
      if (f === 1) light(8, 10, 'V');
    },
    // 開いた古い本（文字が浮く）
    book: function (b, c, f) {
      var k = f === 1 ? 1 : 0;
      b.put(1, 24, ['.aaaa...aaaa.', 'xaaaaa.aaaaax', 'xaTTaaxaTTTax', 'xaaaaaxaaaaax', 'xaTTTaxaTTaax', 'xaaaaaxaaaaax', 'xxaaaaxaaaaxx', '.xxxxxxxxxxx.'], { a: c.book.charAt(0), T: c.book.charAt(1), x: c.book.charAt(2) });
      if (f < 2) [[4, 21, '11.1'], [9, 18, '1.11'], [6, 14, '.111'], [11, 12, '11.1'], [3, 10, '1..1']].forEach(function (p, i) {
        var y = p[1] - k * (1 + i % 2);
        if (p[2].charAt(0) === '1') light(p[0], y, c.glyph); if (p[2].charAt(1) === '1') light(p[0] + 1, y, c.glyph); if (p[2].charAt(2) === '1') light(p[0], y + 1, c.glyph); if (p[2].charAt(3) === '1') light(p[0] + 1, y + 1, i > 2 ? 'P' : c.glyph);
      });
    },
    // 大きな影の杖（三日月の先に影の玉）
    orb: function (b, c, f) {
      var p = c.staff, d = DK[p];
      b.rect(8, 11, 1, 34, p).rect(9, 11, 1, 34, d);
      b.put(3, 2, ['.p.......p.', 'pp.......dd', 'pp..vvv..pd', 'pp.vvAvv.pd', 'ppp.vvv.ppd', '.ppp...ppd.', '..pppppdd..', '...ppddd...', '....pdd....'], { p: p, d: d, v: d, A: f === 1 ? 'W' : 'A' });
      if (f === 0) { light(8, 3, 'P'); }
      if (f === 1) { light(8, 2, 'A'); light(6, 3, 'P'); light(10, 3, 'P'); }
    }
  };
  // 背中の物
  var BACK = {
    // からっぽの袋
    sack: function (g, c) {
      var b = nb(48); tube(b, [[29, 22], [35, 26], [37, 33]], 2, 3.6, c.sack.charAt(1)); tone(b, c.sack.charAt(0) + c.sack, 1, 1);
      lines(b, c.sack.charAt(1), [[35, 28, 36, 33], [38, 31, 39, 35]]).px(31, 22, c.sack.charAt(1));
      over(g, b);
    },
    // 長いマフラー（止まって垂れている）
    scarf: function (g, c, f) {
      var s = c.scarf, k = f === 2 ? 1 : 0;
      g.rect(29, 22, 3, 14 - k, s.charAt(0)).rect(31, 22, 1, 14 - k, s.charAt(1)).rect(29, 36 - k, 1, 2, s.charAt(0)).rect(31, 36 - k, 1, 2, s.charAt(1));
    }
  };
  function r5_robe(o) {
    return function (f) {
      var g = nb(48), c = o.c, d = f === 2 ? (o.slip || [2, 1]) : [0, 0], h = o.hand, b, it;
      if (o.back) BACK[o.back](g, c, f);
      over(g, ROBE[o.robe || 'std'](c, f));
      if (c.hem) for (b = 10; b < 40; b++) { if (g.get(b, 44) !== '.') g.px(b, 44, c.hem); if (g.get(b, 43) !== '.' && g.get(b, 44) === '.') g.px(b, 43, c.hem); }
      if (o.front) o.front(g, c, f);
      HEAD[o.head](g, c, d);
      it = nb(48); ITEM[o.item](it, c, f);
      if (f === 2) { LT = []; b = nb(48).blit(skew(it, h[1] + 2, -0.08), 1, 0); it = b; }
      over(g, cut(it, 48));
      b = nb(48); tube(b, [[19, 25], [h[0] + 3, h[1] + 1]], 2.6, 2, c.robe.charAt(1)); tone(b, c.robe, 1, 1); over(g, b);      // 前のそでと手
      g.rect(h[0], h[1], 2, 2, c.skin.charAt(0)).rect(h[0], h[1] + 2, 2, 1, c.skin.charAt(1));
      if (o.rim) rim(g, o.rim, '6');
      if (f === 1) { g = hop(g, 1); LT.forEach(function (l) { l[1]--; }); }
      return g;
    };
  }

  boss('snow_5', 48, r5_robe({ head: 'witch', item: 'snow', hand: [8, 27], c: { robe: 'Bbu', hat: 'bu1', staff: 'Wic', skin: 'Ss', hair: 'icg', hem: 'i' } }), [1]);
  boss('lamp_5', 48, r5_robe({ head: 'hood', item: 'candle', hand: [7, 27], rim: '543', c: { robe: '543', trim: 'y', hem: 'y', wax: 'af', inside: '2', skin: 'gG' } }), [1]);
  boss('forest_5', 48, r5_robe({ robe: 'leaf', head: 'antler', item: 'jar', hand: [10, 29], rim: 'Dd1', c: { robe: 'Dd1', mask: 'wg', glow: 'L', skin: 'wg' } }), [1]);
  boss('flower_5', 48, r5_robe({ robe: 'tail', head: 'tophat', item: 'baton', hand: [11, 27], rim: '1', c: { robe: '541', hat: '1', skin: 'Ss', hair: 'g' } }), [1]);
  boss('wind_5', 48, r5_robe({ back: 'scarf', head: 'hair', item: 'fan', hand: [10, 28], slip: [0, 2],
    front: function (g, c) { g.rect(16, 22, 14, 2, c.scarf.charAt(0)).rect(16, 23, 14, 1, c.scarf.charAt(1)).rect(16, 24, 3, 15, c.scarf.charAt(0)).rect(18, 24, 1, 15, c.scarf.charAt(1)).px(16, 39, c.scarf.charAt(0)).px(18, 39, c.scarf.charAt(1)); },
    c: { robe: 'CBb', scarf: 'Yy', fan: 'Ww', skin: 'Ss', hair: 'Wwg' } }), [1]);
  boss('water_5', 48, r5_robe({ head: 'rainhat', item: 'umbrella', hand: [8, 27], c: { robe: 'jh1', hat: 'bu', canopy: 'Bbu', rain: 'C', skin: 'Ss', hair: 'CBb' } }), [1]);
  boss('star_5', 48, r5_robe({ head: 'veil', item: 'ball', hand: [10, 32], rim: 'pv1', c: { robe: 'pv1', veil: 'wg', ball: 'Cw', gem: 'C', skin: 'Ss' } }), [1]);
  boss('sand_5', 48, r5_robe({ robe: 'wave', head: 'turban', item: 'lamp', hand: [8, 31], c: { robe: 'jh1', hat: 'Ww', lamp: 'Yy', skin: 'sk' } }), [1]);
  boss('moon_5', 48, r5_robe({ head: 'mask', item: 'mirror', hand: [8, 32], slip: [1, 2], c: { robe: 'APp', mask: 'Ww', glass: 'C', skin: 'Ss', hair: 'pv1' } }), [1]);
  boss('harvest_5', 48, r5_robe({ robe: 'coat', back: 'sack', head: 'merchant', item: 'scale', hand: [8, 24], rim: 'xX1q', c: { robe: 'xX1', hat: 'q1', scale: 'Y', trim: 'y', sack: 'af', skin: 'sk' } }), [1]);
  boss('castle_5', 48, r5_robe({ robe: 'wide', head: 'hood2', item: 'book', hand: [9, 31], rim: 'pv1', c: { robe: 'pv1', book: 'aTx', glyph: 'A', inside: '1', skin: 'gG' } }), [1]);
  boss('dragon_5', 48, r5_robe({ head: 'mitre', item: 'orb', hand: [8, 27], rim: 'v1',
    front: function (g, c) { for (var i = 0; i < 6; i++) g.px(21, 25 + i * 3, c.trim).px(25, 25 + i * 3, c.trim).px(21, 26 + i * 3, DK[c.trim]).px(25, 26 + i * 3, DK[c.trim]); g.rect(23, 24, 1, 20, c.robe.charAt(0)); },
    c: { robe: 'v11', trim: 'y', staff: 'p', skin: 'gG' } }), [1]);

  /* ---------- 役6 影の竜（r6_dragon 64×64）と大ボス（r6_great 96×96） ----------
     体は影の紫 p v 1、おなか P（しま p）、胸に奪った灯 V Y。角・翼・尾・模様が国で変わる。
     コマ: 1＝翼が2ドット上がり、胸の灯がゆらぐ / 2＝翼で顔をかばう */
  // 翼の中の座標（つけ根が 0,0、上が −y）→ 絵の座標。flip＝左右を返す、rot＝回す
  function mkT(rx, ry, s, flip, rot) {
    var c = Math.cos(rot || 0), sn = Math.sin(rot || 0);
    function T(p) { var x = p[0] * s, y = p[1] * s, xr = x * c - y * sn, yr = x * sn + y * c; return [rx + (flip ? -xr : xr), ry + yr]; }
    T.s = s;
    return T;
  }
  function dark(c) { return c.charAt(1) + c.charAt(2) + c.charAt(2); }
  // ふち取り: 外に面したマスのうち、つけ根 r から far より遠い所を k に
  function edge(g, k, r, far) {
    var src = g.a.slice(), w = g.w, x, y;
    function open(x, y) { return x < 0 || y < 0 || x >= w || y >= g.h || src[y * w + x] === '.'; }
    for (y = 0; y < g.h; y++) for (x = 0; x < w; x++)
      if (src[y * w + x] !== '.' && (open(x - 1, y) || open(x + 1, y) || open(x, y - 1) || open(x, y + 1)) && Math.pow(x - r[0], 2) + Math.pow(y - r[1], 2) >= far * far) g.a[y * w + x] = k;
    return g;
  }
  // 細長い面（葉・花びら）: つけ根 → 先 tip、幅 wid、いちばん太い所 peak（0〜1）
  function blade(n, T, tip, wid, peak, k) {
    var len = Math.sqrt(tip[0] * tip[0] + tip[1] * tip[1]), ux = tip[0] / len, uy = tip[1] / len, a = Math.log(0.5) / Math.log(peak), A = [], B = [], t, w;
    for (t = 0; t <= 1.0001; t += 0.1) { w = wid * Math.sin(Math.PI * Math.pow(t, a)); A.push(T([tip[0] * t - uy * w, tip[1] * t + ux * w])); B.unshift(T([tip[0] * t + uy * w, tip[1] * t - ux * w])); }
    return nb(n).poly(A.concat(B), k);
  }
  var MT = [[3, -31], [18, -32], [24, -18]], MD = [[10, -24], [21, -23], [13, -8]];
  var WING = {
    // 膜の翼: つけ根から指の骨、あいだに膜。面ごとに 光→中→影（alt＝交互）。点・ふち・穴・ぬい目を足せる
    membrane: function (n, T, c, o) {
      var tips = o.tips || MT, dips = o.dips || MD, g = nb(n), r = T([0, 0]), N = tips.length, i, q, a;
      for (i = N - 1; i >= 0; i--) {
        q = [r, T(tips[i]), T(dips[i])]; if (tips[i + 1]) q.push(T(tips[i + 1]));
        g.poly(q, c.charAt(o.alt ? i % 2 : Math.min(2, Math.floor(i * 3 / N))));
      }
      if (o.veins) dips.forEach(function (d) { a = T([d[0] * 0.85, d[1] * 0.85]); g.line(r[0], r[1], a[0], a[1], o.veins); });
      (o.seams || []).forEach(function (m) { var p0 = T([m[0], m[1]]), p1 = T([m[2], m[3]]), t = nb(n).line(p0[0], p0[1], p1[0], p1[1], '0'); for (i = 0; i < t.a.length; i++) if (t.a[i] === '0' && g.a[i] !== '.') g.a[i] = o.seam; });
      tips.forEach(function (t) { a = T(t); g.line(r[0], r[1], a[0], a[1], o.bone || 'v'); });
      if (o.edge) edge(g, o.edge, r, 7 * T.s);
      (o.dots || []).forEach(function (d, j) {
        a = T(d); a = [Math.round(a[0]), Math.round(a[1])];
        if (g.get(a[0], a[1]) === '.') return;
        g.px(a[0], a[1], o.dot);
        if (o.big && j % 3 === 0) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (e) { if (g.get(a[0] + e[0], a[1] + e[1]) !== '.') g.px(a[0] + e[0], a[1] + e[1], o.big); });
      });
      (o.holes || []).forEach(function (d) { a = T(d); a = [Math.round(a[0]), Math.round(a[1])]; g.erase(a[0], a[1] - 1, 2, 1).erase(a[0] - 1, a[1], 3, 1).erase(a[0] - 1, a[1] + 1, 2, 1); });
      if (o.wrim) rim(g, c, o.wrim);
      return g;
    },
    // 大きな葉の形の翼（葉脈）
    leaf: function (n, T, c, o) {
      var g = nb(n), r = T([0, 0]);
      (o.leaves || [[[23, -10], 5], [[18, -31], 8.5]]).forEach(function (l) {
        var tip = l[0], q = blade(n, T, tip, l[1], 0.45, c.charAt(1)), hi = blade(n, T, tip, l[1], 0.45, 'L'), a = T(tip), i, t, m, e;
        var len = Math.sqrt(tip[0] * tip[0] + tip[1] * tip[1]), ux = tip[0] / len, uy = tip[1] / len;
        for (i = 0; i < q.a.length; i++) if (q.a[i] !== '.') {                                       // 葉脈より上（左）の半分は光
          var x = i % n, y = Math.floor(i / n);
          if ((x - r[0]) * (a[1] - r[1]) - (y - r[1]) * (a[0] - r[0]) > 0) q.a[i] = c.charAt(0);
        }
        tone(q, c, 0, 1);
        for (t = 0.2; t < 0.9; t += 0.17) {
          m = T([tip[0] * t, tip[1] * t]);
          e = T([tip[0] * (t + 0.16) - uy * l[1] * 0.8, tip[1] * (t + 0.16) + ux * l[1] * 0.8]); hi = nb(n).line(m[0], m[1], e[0], e[1], '0');
          e = T([tip[0] * (t + 0.16) + uy * l[1] * 0.8, tip[1] * (t + 0.16) - ux * l[1] * 0.8]); hi.line(m[0], m[1], e[0], e[1], '0');
          for (i = 0; i < q.a.length; i++) if (hi.a[i] === '0' && q.a[i] !== '.') q.a[i] = o.vein;
        }
        q.line(r[0], r[1], a[0], a[1], o.vein);
        over(g, q);
      });
      return g;
    },
    // 花びらを重ねた翼（外のふちだけ色）
    petal: function (n, T, c, o) {
      var g = nb(n), r = T([0, 0]);
      (o.tips || [[22, -7], [21, -19], [13, -29], [3, -30]]).forEach(function (tip) {
        var q = blade(n, T, tip, 6.5, 0.68, c.charAt(0)), a = T(tip);
        tone(q, c.charAt(0) + c, 0, 1);
        edge(q, o.edge, r, Math.sqrt(Math.pow(a[0] - r[0], 2) + Math.pow(a[1] - r[1], 2)) * 0.62);
        q.line(r[0], r[1], (r[0] + a[0]) / 2, (r[1] + a[1]) / 2, c.charAt(1));
        over(g, q);
      });
      return g;
    },
    // 鳥の羽根の翼: 腕の骨から風切り羽が並ぶ。つけ根側は影
    feather: function (n, T, c, o) {
      var g = nb(n), s = T.s, arm = bend([[0, 0], [3, -10], [8, -19], [14, -24]], 8), N = 8, i, a, q, ang, len, dk = { w: 'g', c: 'g', g: 'G', p: 'v', W: 'w' };
      dk[c.charAt(0)] = c.charAt(2); dk[c.charAt(1)] = c.charAt(2);
      for (i = 0; i < N; i++) {
        a = arm[Math.round((i + 0.5) / N * (arm.length - 1))]; ang = 0.2 - 0.95 * i / (N - 1); len = 12 + 2 * Math.sin(Math.PI * i / (N - 1));
        q = nb(n); tube(q, [T(a), T([a[0] + Math.cos(ang) * len, a[1] + Math.sin(ang) * len])], 2 * s, 1.4 * s, i < 2 ? o.shade : c.charAt(1)); tone(q, (i < 2 ? o.shade + o.shade : c.charAt(1) + c.charAt(1)) + c.charAt(2), 0, 1); over(g, q, dk);
      }
      for (i = 1; i < N; i++) {
        a = arm[Math.round((i + 0.5) / N * (arm.length - 1))]; ang = 0.3 - 0.95 * i / (N - 1);
        q = nb(n); tube(q, [T(a), T([a[0] + Math.cos(ang) * 6, a[1] + Math.sin(ang) * 6])], 1.8 * s, 1.5 * s, c.charAt(0)); over(g, q, dk);
      }
      q = nb(n); tube(q, arm.map(T), 1.8 * s, 1 * s, c.charAt(0)); over(g, q, dk);
      return g;
    }
  };
  // 麦の穂: 茎 → ふくらんだ穂（つぶの切れこみ）→ 先のひげ
  function ear(g, x0, y0, x1, y1, c) {
    var q = nb(g.w), dx = x1 - x0, dy = y1 - y0, i, x, y;
    g.line(x0, y0, x0 + dx * 0.4, y0 + dy * 0.4, c.charAt(1));
    tube(q, [[x0 + dx * 0.35, y0 + dy * 0.35], [x1, y1]], 1.7, 1, c.charAt(0)); tone(q, c.charAt(0) + c, 0, 1);
    for (i = 0; i < 4; i++) { x = Math.round(x0 + dx * (0.45 + 0.15 * i)) + (i % 2 ? 1 : -1); y = Math.round(y0 + dy * (0.45 + 0.15 * i)); if (q.get(x, y) !== '.') q.px(x, y, c.charAt(1)); }
    over(g, q);
    g.px(Math.round(x1 + dx * 0.12), Math.round(y1 + dy * 0.12) - 1, c.charAt(0)).px(Math.round(x1 + dx * 0.2), Math.round(y1 + dy * 0.2) - 2, c.charAt(1));
    return g;
  }
  function spike(g, a, b, r, c) { var q = nb(g.w); tube(q, [a, b], r, 0.5, c.charAt(0)); tone(q, c.charAt(0) + c, 0, 1); return over(g, q); }
  function curve(g, pts, r0, r1, c) { var q = nb(g.w); tube(q, bend(pts), r0, r1, c.charAt(0)); tone(q, c.charAt(0) + c, 0, 1); return over(g, q); }
  // 角（頭のうしろ上から）。c＝光・影
  var HORN = {
    ice: function (g, c) { spike(g, [17, 16], [24, 3], 1.8, c); spike(g, [21, 17], [32, 8], 1.6, c); },                       // まっすぐな氷の角
    dish: function (g, c) {                                                                                                  // 先に消えた火皿
      curve(g, [[17, 16], [18, 10], [23, 6]], 1.5, 1, c); curve(g, [[21, 17], [25, 13], [30, 11]], 1.5, 1, c);
      [[21, 3], [28, 8]].forEach(function (d) { g.put(d[0], d[1], ['y...y', 'y111z', '.zzz.'], { y: c.charAt(0), z: c.charAt(1) }); });
    },
    branch: function (g, c) {                                                                                                // 枝分かれした木の角
      limb(g, [[17, 16], [18, 9], [21, 3]], c.charAt(0), c.charAt(1)); limb(g, [[21, 17], [26, 12], [31, 6]], c.charAt(0), c.charAt(1));
      lines(g, c.charAt(0), [[18, 11, 14, 7], [14, 7, 14, 5], [19, 7, 24, 5], [26, 12, 30, 13], [28, 9, 27, 4]]);
    },
    bud: function (g, c) {                                                                                                   // 花のつぼみ
      [[17, 16, 19, 10, 20, 6], [21, 17, 27, 13, 29, 10]].forEach(function (h) {
        var q = nb(g.w); tube(q, [[h[0], h[1]], [h[2], h[3]]], 1.1, 0.9, c.charAt(1)); q.ell(h[4], h[5], 2.6, 3.4, c.charAt(0)); tone(q, c.charAt(0) + c, 0, 1);
        q.px(h[4], h[5] - 4, c.charAt(0)).line(h[4], h[5] - 2, h[4] + 1, h[5] + 2, c.charAt(1)); over(g, q);
      });
    },
    plume: function (g, c) {                                                                                                 // 後ろへ流れる羽根
      [[[18, 15], [26, 10], [36, 9]], [[20, 18], [28, 16], [36, 18]]].forEach(function (h) {
        var q = nb(g.w); tube(q, [h[0], h[1]], 1, 2.3, c.charAt(0)); tube(q, [h[1], h[2]], 2.3, 0.5, c.charAt(0)); tone(q, c.charAt(0) + c, 0, 1);
        q.line(h[0][0], h[0][1], h[1][0], h[1][1], c.charAt(1)).line(h[1][0], h[1][1], h[2][0], h[2][1], c.charAt(1)); over(g, q);
      });
    },
    fin: function (g, c) {                                                                                                   // ヒレ
      var q = nb(g.w).poly([[14, 16], [18, 4], [21, 9], [25, 5], [26, 11], [31, 10], [28, 18], [21, 18]], c.charAt(0));
      tone(q, c.charAt(0) + c, 0, 1); lines(q, c.charAt(1), [[17, 15, 18, 5], [21, 16, 25, 6], [24, 17, 30, 10]]); over(g, q);
    },
    star: function (g, c) {                                                                                                  // 先が星
      [[17, 16, 19, 10, 20, 6], [21, 17, 26, 14, 29, 11]].forEach(function (h) {
        limb(g, [[h[0], h[1]], [h[2], h[3]], [h[4], h[5]]], c.charAt(1), DK[c.charAt(1)]);
        g.put(h[4] - 2, h[5] - 3, ['..Y..', '.YYY.', 'YYVYY', '.YYY.', '.Y.Y.'], { Y: c.charAt(1), V: c.charAt(0) });
      });
    },
    blade: function (g, c) {                                                                                                 // 反った刀
      [[[17, 16], [16, 9], [20, 4], [27, 3]], [[21, 17], [24, 12], [29, 9], [35, 10]]].forEach(function (h) {
        var q = nb(g.w), m = bend(h), k = Math.floor(m.length / 2); tube(q, m.slice(0, k + 1), 1, 2.2, c.charAt(0)); tube(q, m.slice(k), 2.2, 0.4, c.charAt(0)); tone(q, c.charAt(0) + c, 0, 1); over(g, q);
      });
    },
    crescent: function (g, c) {                                                                                              // 三日月
      var q = nb(g.w), e = nb(g.w), i; disc(q, 20, 9, 6.5, c.charAt(0)); disc(e, 21.5, 6, 5.6, '0');
      for (i = 0; i < q.a.length; i++) if (e.a[i] !== '.') q.a[i] = '.';
      tone(q, c.charAt(0) + c, 0, 1); over(g, q);
    },
    wheat: function (g, c) {                                                                                                 // 実った麦の穂
      [[17, 16, 20, 4], [21, 17, 30, 9]].forEach(function (h) { ear(g, h[0], h[1], h[2], h[3], c); });
    },
    crown: function (g, c) {                                                                                                 // 王冠のようにぐるりと並ぶ角
      [[10, 16, 3], [13, 14, 5], [16, 13, 6], [19, 14, 5], [22, 16, 4]].forEach(function (s) {
        g.rect(s[0], s[1] - s[2], 2, s[2] + 3, c.charAt(0)).rect(s[0] + 1, s[1] - s[2] + 1, 1, s[2] + 2, c.charAt(1)).px(s[0], s[1] - s[2] - 1, c.charAt(0));
      });
    }
  };
  // 尾の先（E＝尾の先の点）
  var TAILTIP = {
    wick: function (g, E, c) { g.px(E[0], E[1] - 2, 'x').px(E[0] + 1, E[1] - 3, 'x').px(E[0] + 1, E[1] - 4, 'x').px(E[0], E[1] - 5, c.horn.charAt(0)); },             // ろうそくの芯
    anchor: function (g, E) { g.put(E[0] - 3, E[1] - 8, ['..ppp..', '.ppppp.', 'pp.p.pp', 'p..p..p', '...p...', '..ppp..', '...p...', '...p...']); },                 // 錨
    sheaf: function (g, E, c) {                                                                                                                                       // 麦の束
      [[2, -11], [-2, -12], [-6, -9]].forEach(function (d) {
        var q = nb(g.w), m = [E[0] + d[0] * 0.55, E[1] + d[1] * 0.55];
        g.line(E[0], E[1] - 1, m[0], m[1], c.horn.charAt(1));
        tube(q, [m, [E[0] + d[0], E[1] + d[1]]], 1.3, 0.8, c.horn.charAt(0)); tone(q, c.horn.charAt(0) + c.horn, 0, 1); over(g, q);
      });
      g.rect(E[0] - 1, E[1] - 3, 3, 2, 'o').px(E[0] + 1, E[1] - 2, 'x');
    }
  };
  function onBody(g, x, y, k) { var c = g.get(x, y); if (c === 'v' || c === 'p' || c === '1') g.px(x, y, k); }
  // 体の模様・首の物
  var MARK = {
    frost: function (g, c) { [[31, 39], [39, 41], [45, 47], [24, 31]].forEach(function (p, i) { onBody(g, p[0], p[1], c.mark); if (i < 2) { onBody(g, p[0] - 1, p[1] - 1, c.mark); onBody(g, p[0] + 1, p[1] + 1, c.mark); onBody(g, p[0] + 1, p[1] - 1, c.mark); onBody(g, p[0] - 1, p[1] + 1, c.mark); } }); },
    moss: function (g, c) { for (var x = 22, y; x < 47; x++) { for (y = 24; y < 50 && g.get(x, y) === '.'; y++); if (y < 50) { onBody(g, x, y, c.mark); if (x % 3) onBody(g, x, y + 1, c.mark); if (x % 5 === 0) onBody(g, x, y + 2, c.mark); } } },
    scale: function (g) { for (var y = 38, x; y < 53; y += 3) for (x = 27 + (y % 2) * 2; x < 47; x += 4) if (g.get(x, y) === 'v' && g.get(x + 2, y) === 'v') g.px(x, y, 'p').px(x + 1, y + 1, 'p').px(x + 2, y, 'p'); },
    sand: function (g, c) { for (var x = 26; x < 48; x++) { onBody(g, x, Math.round(41 + 1.6 * Math.sin(x / 2.2)), c.mark); if (x > 30 && x < 46) onBody(g, x, Math.round(47 + 1.6 * Math.sin(x / 2.2 + 2)), c.mark); } },
    moon: function (g, c) { g.px(17, 15, c.mark).px(18, 16, c.mark).px(18, 17, c.mark).px(17, 18, c.mark); },
    chain: function (g, c) { lines(g, c.mark, [[16, 32, 24, 28], [16, 33, 24, 29]]); g.put(14, 34, ['.g', 'g.', 'g.', '.g', '.G', 'g.'], { g: c.mark, G: DK[c.mark] }); }
  };
  var FLAME = [['.Y.', 'YVY', 'YVY', '.Y.'], ['Y..', 'YVY', 'VVY', '.Y.']];
  var VORTEX = [['..Y....', '.YVY...', '.YVVY..', 'YVVVY..', '.YVYVY.', '..YVVY.', '.YVVY..', '..YVY..', '...Y...'], ['...Y...', '..YVY..', '.YVVY..', '.YVYVY.', 'YVVVVY.', '.YVVY..', '..YVVY.', '..YVY..', '..Y....']];
  // 大ボスの6枚の翼: 回す角度・長さ・奥か・名残りの色（氷・葉・星・夕焼け・花・水）
  var GW = [
    { rot: -1.15, len: 0.74, far: 1, edge: 'c', dot: 'c', dots: [[8, -20], [12, -26], [16, -19], [18, -13]] },
    { rot: -0.7, len: 0.88, far: 1, edge: 'e', veins: 'e' },
    { rot: -0.3, len: 0.93, far: 1, edge: 'y', dot: 'Y', dots: [[9, -22], [14, -27], [17, -21], [21, -16], [13, -15]] },
    { rot: 0.05, len: 1, edge: 'O' },
    { rot: 0.45, len: 0.8, edge: 'm' },
    { rot: 0.85, len: 0.66, edge: 'C', dot: 'C', dots: [[9, -18], [14, -24], [18, -18], [20, -12]] }];
  var RIP = [[9, -17], [19, -18], [10, -6]], HOLE = [[11, -22], [18, -25], [16, -14]];                                        // 裂けた翼: 深い切れこみと穴
  function gwing(w, ph) { return { c: w.far ? '111' : 'v11', bone: w.far ? 'v' : 'p', edge: w.edge, dot: w.dot, dots: w.dots, veins: w.veins, dips: ph > 1 ? RIP : null, holes: ph > 1 ? HOLE : null }; }
  var MIST = [[8, 40], [12, 44], [16, 50], [10, 56], [47, 30], [50, 26], [56, 40], [60, 44], [52, 60], [58, 58], [4, 48], [26, 8], [30, 4], [44, 6], [20, 56], [62, 30], [6, 34], [48, 56], [36, 2], [14, 60], [55, 22], [2, 58]];
  function r6(o) {
    var S = o.S || 1, n = Math.round(64 * S), oy = o.oy || 0, k = o.body || 'pv1', M = k.charAt(1), F = o.slim ? 0.8 : 1, c = o.c || {}, B = o.belly || 'Pp';
    function P(x, y) { return [x * S, y * S + oy]; }
    function Q(a) { return a.map(function (p) { return P(p[0], p[1]); }); }
    function R(g, x, y, w, h, key) { return g.rect(Math.round(x * S), Math.round(y * S + oy), Math.round(w * S), Math.round(h * S), key); }
    function wing(spec, rx, ry, s, flip, rot, far) { var p = P(rx, ry); return WING[spec.kind || 'membrane'](n, mkT(p[0], p[1], s * S, flip, rot), far ? dark(spec.c) : spec.c, spec); }
    var TAIL = o.tail || [[42, 49], [48, 56], [55, 57], [60, 52], [59, 46]];
    return function (f, ph) {
      var g = nb(n), up = f === 1 ? -2 : 0, b, q, i, x, y, d = Math.round(3 * S), es = S > 1 ? 4 : 3;
      ph = ph || 1;
      // 奥の翼
      if (o.great) GW.forEach(function (w, j) { if (w.far && !(ph > 1 && j === 0)) over(g, wing(gwing(w, ph), 37, 37 + up, w.len, false, w.rot)); });
      else g.blit(wing(o.wing, 34, 36 + up, 0.9, false, -0.2, true), 0, 0);
      // 奥の脚
      b = nb(n); tube(b, Q([[32, 47], [31, 53], [30, 58]]), 2.3 * S, 2 * S, k.charAt(2)); R(b, 27, 58, 6, 3, k.charAt(2));
      tube(b, Q([[45, 50], [46, 55], [45, 58]]), 2.6 * S, 2.2 * S, k.charAt(2)); R(b, 42, 58, 6, 3, k.charAt(2));
      over(g, cut(b, n));
      // 角
      b = nb(n);
      if (o.great) {
        curve(b, Q([[12, 15], [10, 10], [12, 5]]), 1.6 * S, 0.6, c.horn);
        if (ph === 3) {                                                                                                // 3段階目: 真ん中の角が折れる
          q = nb(n); tube(q, Q([[17, 14], [17, 8]]), 2.2 * S, 1.9 * S, c.horn.charAt(0));
          for (x = 0; x < n; x++) for (y = 0; y < Math.round(9.5 * S + oy) + (x % 4 < 2 ? 2 : 0) - Math.round((x - 24) * 0.6); y++) q.erase(x, y, 1, 1);
          tone(q, c.horn.charAt(0) + c.horn, 0, 1); over(b, q);
        }
        else curve(b, Q([[17, 14], [17, 6], [20, 1]]), 2.2 * S, 0.6, c.horn);
        curve(b, Q([[21, 15], [26, 11], [31, 6]]), 1.8 * S, 0.6, c.horn);
      } else HORN[o.horn](b, c.horn);
      over(g, b);
      // 尾・胴・首・頭
      b = nb(n);
      tube(b, bend(Q(TAIL)), 4.2 * S * F, 1.1 * S, M);
      b.ell(35 * S, 44 * S + oy, 11 * S, 8.5 * S * F, M);
      tube(b, bend(Q([[28, 40], [22, 33], [19, 26], [18, 21]])), 5.5 * S * F, 4.2 * S * F, M);
      b.ell(16.5 * S, 19 * S + oy, 6.5 * S, 5.5 * S, M).poly(Q([[12, 14], [3, 19], [2, 23], [4, 25], [13, 25]]), M).poly(Q([[6, 25], [16, 24], [17, 27], [8, 28]]), M);
      b.poly(Q([[19, 21], [25, 19], [22, 24]]), M).poly(Q([[18, 24], [24, 24], [20, 27]]), M);                          // ほおのとげ
      tone(cut(b, n), k, Math.round(2 * S), 2);
      if (o.great) for (y = 30; y < 90; y += 4) for (x = 28 + (y % 8 ? 3 : 0); x < 92; x += 6) if (b.get(x - 1, y) === M && b.get(x + 3, y) === M && b.get(x, y - 2) === M && b.get(x + 1, y + 2) === M) b.px(x, y, k.charAt(0)).px(x + 1, y + 1, k.charAt(0)).px(x + 2, y, k.charAt(0));   // うろこ
      q = b.clone();                                                                                                   // おなか（下と左前に面した帯）としま
      for (y = Math.round(25 * S + oy); y < Math.round(54 * S + oy); y++) for (x = Math.round(5 * S); x < Math.round(42 * S); x++) {
        if (q.get(x, y) === '.' || !(q.get(x - d, y + d) === '.' || q.get(x, y + d) === '.' || (q.get(x - d, y) === '.' && y > 27 * S + oy))) continue;
        b.px(x, y, (x < 27 * S ? y : x) % 3 === 0 ? B.charAt(1) : B.charAt(0));
      }
      disc(q = nb(n), 25.5 * S, 40.5 * S + oy, 3.2 * S, B.charAt(0));
      for (i = 0; i < q.a.length; i++) if (q.a[i] !== '.' && b.a[i] !== '.') b.a[i] = B.charAt(0);
      over(g, b);
      // 手前の脚
      q = nb(n); q.ell(40 * S, 49 * S + oy, 6 * S * F, 6.5 * S * F, M); tube(q, Q([[40, 53], [37, 58]]), 3 * S * F, 2.6 * S * F, M); R(q, 31, 58, 9, 3, M); tone(cut(q, n), k, 2, 1); over(g, q);
      q = nb(n); tube(q, Q([[28, 45], [26, 52], [24, 58]]), 2.8 * S * F, 2.3 * S * F, M); R(q, 20, 58, 7, 3, M); tone(cut(q, n), k, 2, 1); over(g, q);
      [31, 33, 35, 20, 22, 24].forEach(function (x) { R(g, x, 60, 1, 1, B.charAt(0)); });
      // 顔: 口・鼻・きば・目
      q = Q([[3, 25], [14, 25]]); g.line(q[0][0], q[0][1], q[1][0], q[1][1], k.charAt(2));
      R(g, 4, 21, 1, 1, k.charAt(2)); R(g, 5, 26, 1, 1, 'W'); R(g, 8, 26, 1, 1, 'W');
      q = Q([[9, 16], [14, 14.6]]); g.line(q[0][0], q[0][1], q[1][0], q[1][1], k.charAt(2));
      q = P(11, 16); eye(g, Math.round(q[0]), Math.round(q[1]), es, es);
      if (o.great) { q = P(15.5, 14.5); eye(g, Math.round(q[0]), Math.round(q[1]), 3, 3); q = P(8.2, 18); eye(g, Math.round(q[0]), Math.round(q[1]), 3, 3); }
      // 胸の灯
      q = P(24, 39);
      if (o.great) {
        g.put(Math.round(q[0]) - 2, Math.round(q[1]) - 3, VORTEX[f === 1 ? 1 : 0]);
        if (ph === 3) { g.swap({ Y: 'V' }, [Math.round(q[0]) - 2, Math.round(q[1]) - 3, 7, 9]); [[-4, -5], [-6, 0], [-5, 5], [5, -6], [7, 1], [5, 7], [0, -8], [1, 9]].forEach(function (r, j) { for (i = 1; i <= 3; i++) if ((i + j + (f === 1 ? 1 : 0)) % 3) light(Math.round(q[0] + 1 + r[0] * (0.6 + i * 0.4)), Math.round(q[1] + 1 + r[1] * (0.6 + i * 0.4)), i < 3 ? 'V' : 'Y'); }); }
      } else g.put(Math.round(q[0]), Math.round(q[1]), FLAME[f === 1 ? 1 : 0]);
      // 模様・尾の先
      (o.marks || []).forEach(function (m) { MARK[m](g, c); });
      if (o.tip) TAILTIP[o.tip](g, TAIL[TAIL.length - 1], c);
      // 手前の翼（hit では前へ返して顔をかばう）
      if (o.great) GW.forEach(function (w, j) {
        if (w.far || (ph > 1 && j === 5)) return;
        over(g, f === 2 && j === 3 ? wing(gwing(w, ph), 29, 41, 0.9, true, 0.1) : wing(gwing(w, ph), 37, 37 + up, w.len, false, w.rot));
      });
      else over(g, f === 2 ? wing(o.wing, 30, 40, 1, true, 0) : wing(o.wing, 38, 37 + up, 1, false, 0));
      rim(cut(g, n), k, '6');
      if (ph > 1 && f < 2) MIST.forEach(function (m, j) { q = P(m[0], m[1]); light(Math.round(q[0]) + (j % 3) - 1, Math.round(q[1]) - (f === 1 ? 2 : 0), j % 4 === 0 ? 'p' : 'v'); light(Math.round(q[0]) + (j % 3), Math.round(q[1]) - (f === 1 ? 2 : 0) + 1, 'v'); if (ph > 2 || j % 2) light(Math.round(q[0]) + (j % 3) - 1, Math.round(q[1]) - (f === 1 ? 2 : 0) + 1, 'v'); });
      return g;
    };
  }
  function r6_dragon(o) { return r6(o); }

  boss('snow_6', 64, r6_dragon({ horn: 'ice', marks: ['frost'], c: { horn: 'ic', mark: 'w' },
    wing: { c: 'cgG', bone: 'G', dot: 'W', dots: [[7, -22], [10, -27], [14, -20], [17, -26], [20, -19], [12, -13], [18, -13], [22, -22]], tips: [[3, -31], [17, -32], [24, -20]], dips: [[9, -22], [20, -22], [14, -8]] } }));
  boss('lamp_6', 64, r6_dragon({ horn: 'dish', tip: 'wick', c: { horn: 'yz' },
    wing: { c: '432', bone: 'p', wrim: '5', dot: 'y', dots: [[8, -22], [13, -27], [16, -19], [20, -24], [21, -15], [12, -12]] } }));
  boss('forest_6', 64, r6_dragon({ horn: 'branch', marks: ['moss'], c: { horn: 'tx', mark: 'E' }, wing: { kind: 'leaf', c: 'Dd1', vein: 'e' } }));
  boss('flower_6', 64, r6_dragon({ horn: 'bud', c: { horn: 'Mm' }, wing: { kind: 'petal', c: 'gG', edge: 'm' } }));
  boss('wind_6', 64, r6_dragon({ horn: 'plume', slim: 1, tail: [[43, 48], [49, 55], [55, 57], [59, 53], [59, 46], [56, 41]], c: { horn: 'Ww' }, wing: { kind: 'feather', c: 'wcg', shade: 'p' } }));
  boss('water_6', 64, r6_dragon({ horn: 'fin', marks: ['scale'], c: { horn: 'Jj' },
    wing: { c: 'hbu', alt: 1, bone: 'u', dot: 'C', dots: [[6, -20], [11, -26], [15, -19], [19, -22], [21, -13], [13, -11]], tips: [[1, -29], [10, -33], [18, -29], [23, -20], [24, -9]], dips: [[5, -25], [13, -25], [19, -20], [21, -12], [12, -4]] } }));
  boss('star_6', 64, r6_dragon({ horn: 'star', tip: 'anchor', c: { horn: 'VY' },
    wing: { c: '321', bone: 'p', wrim: '5', dot: 'Y', big: 'Y', dots: [[7, -23], [11, -27], [15, -24], [19, -27], [17, -18], [21, -20], [13, -14], [20, -12]], tips: [[2, -30], [12, -33], [21, -28], [24, -16]], dips: [[7, -27], [17, -27], [23, -21], [13, -7]] } }));
  boss('sand_6', 64, r6_dragon({ horn: 'blade', marks: ['sand'], c: { horn: 'wg', mark: 'a' },
    wing: { c: 'ftx', bone: 'x', seam: 'x', seams: [[4, -14, 20, -10], [6, -22, 22, -18]], holes: [[9, -17], [17, -22], [18, -13]], tips: [[3, -30], [10, -27], [18, -31], [23, -21], [20, -12]], dips: [[7, -23], [13, -22], [20, -23], [19, -15], [11, -6]] } }));
  boss('moon_6', 64, r6_dragon({ horn: 'crescent', marks: ['moon'], c: { horn: 'Ww', mark: 'V' },
    wing: { c: 'pvv', bone: '1', edge: 'w', tips: [[4, -32], [19, -31], [24, -17]], dips: [[12, -26], [22, -23], [15, -10]] } }));
  boss('harvest_6', 64, r6_dragon({ horn: 'wheat', tip: 'sheaf', c: { horn: 'af' }, wing: { c: 'oox', bone: 'x', edge: 'Y', dips: [[11, -27], [22, -25], [14, -9]] } }));
  boss('castle_6', 64, r6_dragon({ horn: 'crown', marks: ['chain'], c: { horn: 'yz', mark: 'g' }, wing: { c: 'oxX', bone: 'X', holes: [[9, -21], [16, -26], [19, -17], [13, -13]] } }));

  /* 年の終わりの大ボス「灯喰いの大影竜」（r6_great 96×96）: 全身が影 v 1、角3本（真ん中が高い）、翼6枚（名残りの色の細い線）、目3つ、胸の割れ目に灯の渦。
     3段階: 0〜3＝ふつう / 4・5＝翼が裂けて4枚・もやが濃い / 6・7＝角が1本折れ、胸から金の光 */
  var great = r6({ S: 1.5, oy: 2, great: 1, body: 'v11', belly: 'pv', c: { horn: 'pv' } });
  var gd = boss('dragon_6', 96, great);
  [[0, 2], [1, 2], [0, 3], [1, 3]].forEach(function (a) { EY = []; LT = []; gd.frames.push(fin(great(a[0], a[1])).rows()); });
  gd.anims.idle2 = { frames: [4, 5], ms: 500 };
  gd.anims.idle3 = { frames: [6, 7], ms: 500 };
  gd.homeCrop = [0, 8, 64, 64];

  /* ---------- 地図の印（16×16・2コマ。国の色は swap: g＝体の色、w＝明るい所。目は A） ---------- */
  function mapMark(n, rows) {
    var g = nb(16).put(0, 0, rows).outline('0');
    return PX.def({ id: 'map_boss' + n, w: 16, h: 16, face: 'left', frames: [g, hop(g, 1)], anims: { idle: { frames: [0, 1], ms: 500 } }, air: [1] });
  }
  mapMark(4, [                                                                   // かたい中ボス: 四角い積み石
    '................',
    '................',
    '.....wwwww......',
    '.....AgAgG......',
    '.....wgggG......',
    '..wwwwwwwwwwww..',
    '..wgGwggggGwgG..',
    '..wgGwggggGwgG..',
    '..wgGwggggGwgG..',
    '..GGGwggggGGGG..',
    '.....wgGwgG.....',
    '....wwgGwwgG....',
    '....wggGwggG....']);
  mapMark(5, [                                                                   // まほう使い: とんがり帽子とローブと杖
    '................',
    '................',
    '.........gg.....',
    '..w.....gggG....',
    '.wAw...ggggG....',
    '..w..gggggggGG..',
    '..w....AwAw.....',
    '..w....wwww.....',
    '..wwwggggggG....',
    '..w...gggggG....',
    '..w..ggggggGG...',
    '..w..ggwgggGG...',
    '..w.gggwggggGG..']);
  mapMark(6, [                                                                   // 影の竜: 翼を広げた紫の竜（翼が国の色）
    '................',
    '................',
    '........g...g...',
    '.......gw..gw...',
    '....p..gwg.gwg..',
    '..ppp..gwwggwg..',
    '.pAppp.gwwwwg...',
    '.pppppv.gggg....',
    '...Ppvvvvvv.....',
    '....Ppvvvvvv..p.',
    '....Ppvvvvvvvvp.',
    '....pv.vpv.vvv..',
    '...ppv..ppv.....']);
})();
