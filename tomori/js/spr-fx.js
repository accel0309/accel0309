/* 演出だけで使う絵14個（parts/effects 5章の見た目指定のとおり）。色はパレットのキーだけ。
   光は W V i C とドットの点滅で出す（半透明・ぼかしは使わない）。 */
(function () {
  'use strict';
  var PX = (typeof window !== 'undefined' ? window : globalThis).PX, G = PX.G;
  function def(id, w, h, frames, anims, more) {
    var s = { id: id, w: w, h: h, foot: false, face: null, frames: frames, anims: anims || { idle: { frames: [0], ms: 500 } } };
    if (more) Object.keys(more).forEach(function (k) { s[k] = more[k]; });
    return PX.def(s);
  }
  function rows(w, h, r, map) { return new G(w, h).put(0, 0, r, map); }
  function tube(g, pts, r, k) {                                         // 太い線（点をつないで丸を並べる）
    for (var i = 0; i + 1 < pts.length; i++) {
      var a = pts[i], b = pts[i + 1], n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) || 1;
      for (var j = 0; j <= n; j++) g.ell(a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n, r, r, k);
    }
    return g;
  }

  /* ---------- 金貨（8×8・回転4コマ） ---------- */
  var c0 = ['..zzzz..', '.zVVYYz.', 'zVYVYYyz', 'zVVVVYyz', 'zYYVYYyz', 'zYYYYyyz', '.zyyyyz.', '..zzzz..'];
  var c1 = ['...zz...', '..zVYz..', '..zVYz..', '..zVYz..', '..zYyz..', '..zYyz..', '..zyyz..', '...zz...'];
  var c2 = ['...zz...', '...Vy...', '...Vy...', '...Vy...', '...Yy...', '...Yy...', '...Yy...', '...zz...'];
  def('spr_coin', 8, 8, [rows(8, 8, c0), rows(8, 8, c1), rows(8, 8, c2), rows(8, 8, c1).flip()], { idle: { frames: [0], ms: 500 }, spin: { frames: [0, 1, 2, 3], ms: 80 } });

  /* ---------- 斬りの線（32×32・左下→右上の三日月・4コマ） ---------- */
  function slash(f) {
    var g = new G(32, 32), i, t, x, y, w;
    var a = f === 0 ? [0, 0.35] : f === 3 ? [0.55, 1] : [0, 1], n = 60;
    for (i = 0; i <= n; i++) {
      t = a[0] + (a[1] - a[0]) * i / n;
      x = 3 + 26 * t - 7 * Math.sin(Math.PI * t); y = 29 - 26 * t - 7 * Math.sin(Math.PI * t);      // 左上へふくらむ弧
      w = f === 1 ? 1 + 2.2 * Math.sin(Math.PI * t) : f === 2 ? 0.6 + 0.9 * Math.sin(Math.PI * t) : 0.8;
      if (f === 3 && i % 6 > 1) continue;                                                              // 消えかけは点だけ
      g.ell(x, y, w / 2, w / 2, t > 0.85 ? 'C' : 'i');
      if (f < 3) g.px(x, y, t > 0.9 ? 'C' : 'W');
    }
    return g;
  }
  def('spr_slash', 32, 32, [slash(0), slash(1), slash(2), slash(3)], { idle: { frames: [3], ms: 500 }, cut: { frames: [0, 1, 2, 3], ms: 60, once: true } });

  /* ---------- 撃破の星はじけ（48×48・6コマ。煙は描かない） ---------- */
  function burst(f) {
    var g = new G(48, 48), dirs = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]], cx = 23.5, cy = 23.5;
    if (f === 0) g.rect(22, 22, 4, 4, 'W');
    if (f === 1) { g.rect(21, 16, 6, 16, 'V').rect(16, 21, 16, 6, 'V').rect(22, 18, 4, 12, 'W').rect(18, 22, 12, 4, 'W'); }
    if (f === 2) dirs.forEach(function (d, i) { g.line(cx + d[0] * 4, cy + d[1] * 4, cx + d[0] * 17, cy + d[1] * 17, i % 2 ? 'V' : 'W'); g.line(cx + d[0] * 4 + 1, cy + d[1] * 4, cx + d[0] * 17 + 1, cy + d[1] * 17, i % 2 ? 'Y' : 'V'); });
    if (f === 3) dirs.forEach(function (d, i) { g.rect(Math.round(cx + d[0] * 17) - 1, Math.round(cy + d[1] * 17) - 1, 3, 3, i % 2 ? 'V' : 'W'); g.px(cx + d[0] * 11, cy + d[1] * 11, 'Y'); });
    if (f === 4) dirs.forEach(function (d, i) { g.rect(Math.round(cx + d[0] * 21), Math.round(cy + d[1] * 21), 2, 2, i % 2 ? 'Y' : 'V'); });
    if (f === 5) dirs.forEach(function (d, i) { if (i % 2 === 0) g.px(cx + d[0] * 23, cy + d[1] * 23, 'Y'); });      // 消えぎわの点だけ
    return g;
  }
  def('spr_burst', 48, 48, [0, 1, 2, 3, 4, 5].map(burst), { idle: { frames: [5], ms: 500 }, pop: { frames: [0, 1, 2, 3, 4, 5], ms: 80, once: true } });

  /* ---------- レベルアップの光の柱（48×48・足元から上へ・6コマ） ---------- */
  function pillar(f) {
    var g = new G(48, 48), top = [36, 24, 12, 0, 0, 48][f], y, w, x0;
    if (f === 5) return g.px(24, 6, 'V').px(20, 18, 'Y').px(28, 30, 'Y');                             // 消えぎわの点だけ
    for (y = top; y < 48; y++) {
      w = y >= 36 ? 20 : y >= 24 ? 16 : y >= 12 ? 12 : 8;                                              // 段々に細くなる
      if (f === 4) w = Math.max(2, w - 8);
      x0 = 24 - w / 2;
      g.hline(x0, y, w, 'V').px(x0, y, 'Y').px(x0 + w - 1, y, 'Y');
      if (w > 6) g.hline(x0 + Math.floor(w / 2) - 2, y, 4, 'W');
      if ((y + f) % 4 === 0 && w > 4) g.px(x0 + 2, y, 'W').px(x0 + w - 3, y, 'W');
    }
    return g;
  }
  def('spr_lvup', 48, 48, [0, 1, 2, 3, 4, 5].map(pillar), { idle: { frames: [5], ms: 500 }, rise: { frames: [0, 1, 2, 3, 4, 5], ms: 100, once: true } });

  /* ---------- 進化・職業の光の輪（48×48・角ばった輪・8コマ） ---------- */
  function ring(g, r, phase, k1, k2) {
    var i, x, y, n = r * 8, t;
    for (i = 0; i < n; i++) {
      t = i / n * 4;                                                                                   // ひし形のふちを一周
      var s = Math.floor(t), u = t - s;
      x = [r * (1 - u), -r * u, -r * (1 - u), r * u][s]; y = [-r * u, -r * (1 - u), r * u, r * (1 - u)][s];
      if (phase < 0 || (Math.floor(i / 4) + phase) % 3 !== 0) g.px(24 + x, 24 + y, (Math.floor(i / 4) + Math.max(0, phase)) % 2 ? k1 : k2);
    }
  }
  function glow(f) {
    var g = new G(48, 48);
    if (f === 0) { ring(g, 8, -1, 'W', 'i'); }
    else if (f <= 4) { ring(g, 21, f - 1, 'W', 'i'); ring(g, 18, f, 'i', 'C'); ring(g, 14, f + 1, 'C', 'i'); }
    else if (f === 5) { g.poly([[24, 6], [42, 24], [24, 42], [6, 24]], 'W'); ring(g, 21, -1, 'i', 'i'); }
    else if (f === 6) { ring(g, 22, 0, 'i', 'C'); }
    else g.px(24, 2, 'i').px(46, 24, 'i').px(24, 46, 'i').px(2, 24, 'i');                                // 消えぎわの点だけ
    return g;
  }
  def('spr_glow', 48, 48, [0, 1, 2, 3, 4, 5, 6, 7].map(glow), { idle: { frames: [7], ms: 500 }, wrap: { frames: [0, 1, 2, 3, 4], ms: 80, once: true }, turn: { frames: [1, 2, 3, 4], ms: 80 }, flash: { frames: [5, 6, 7], ms: 80, once: true } });

  /* ---------- キラキラ（8×8・4コマ） ---------- */
  var sp = [['........', '........', '........', '...WW...', '...WW...', '........', '........', '........'],
    ['........', '........', '...W....', '..WVW...', '...W....', '........', '........', '........'],
    ['...W....', '...W....', '...W....', 'WWWVWWW.', '...W....', '...W....', '...W....', '........'],
    ['........', '........', '........', '...W....', '........', '........', '........', '........']];
  def('spr_spark', 8, 8, sp.map(function (r) { return rows(8, 8, r); }), { idle: { frames: [0, 1, 2, 3], ms: 120 }, once: { frames: [0, 1, 2, 3], ms: 80, once: true } });

  /* ---------- 称号の巻物（32×32・上下に木の軸・4コマ） ---------- */
  function scroll(f) {
    var g = new G(32, 32), h = [0, 8, 16, 24][f], y0 = 15 - h / 2;
    function rod(y) { g.rect(3, y, 26, 3, 'T').hline(3, y + 2, 26, 'x').rect(2, y, 2, 3, 'x').rect(28, y, 2, 3, 'x').px(4, y, 't').px(27, y, 't'); }
    if (h) { g.rect(5, y0 + 2, 22, h, 'w').vline(5, y0 + 2, h, 'g').vline(26, y0 + 2, h, 'g'); for (var y = y0 + 5; y < y0 + h; y += 4) g.hline(9, y, 14, 'g'); }
    rod(y0 - 1); rod(y0 + h + 1);
    if (!h) g.vline(15, 11, 9, 'R').vline(16, 11, 9, 'R').px(14, 20, 'R').px(17, 20, 'R');         // 巻いた時のひも
    else g.px(15, y0 + h + 4, 'R').px(16, y0 + h + 4, 'R').px(15, y0 + h + 5, 'R');
    return g.outline('0');
  }
  def('spr_title', 32, 32, [0, 1, 2, 3].map(scroll), { idle: { frames: [3], ms: 500 }, open: { frames: [0, 1, 2, 3], ms: 100, once: true } });

  /* ---------- 大きな宝箱（48×48・正面・揺れ2＋開く4） ---------- */
  function chest(open, dx) {
    var g = new G(48, 48), lidH = 12, by = 26, ly = [by - lidH, by - lidH - 2, by - lidH - 6, by - lidH - 9][open];
    // 箱
    g.rect(7, by, 34, 17, 'T').rect(7, by + 13, 34, 4, 'x').vline(7, by, 17, 't').vline(40, by, 17, 'x');
    for (var x = 13; x < 40; x += 7) g.vline(x, by + 1, 15, 't');
    g.rect(6, by, 36, 3, 'Y').hline(6, by + 2, 36, 'y').rect(6, by + 14, 36, 3, 'Y').hline(6, by + 16, 36, 'y');
    g.rect(10, by, 3, 17, 'Y').vline(12, by, 17, 'y').rect(35, by, 3, 17, 'Y').vline(37, by, 17, 'y');
    if (open) {                                                                                        // 中（開いた分だけ見える）
      g.rect(8, ly + lidH, 32, by - ly - lidH, open === 3 ? 'W' : '1');
      if (open === 3) { g.rect(12, ly + lidH - 8, 24, 8, 'V').rect(16, ly + lidH - 14, 16, 6, 'W').rect(20, 0, 8, ly + lidH - 14, 'V').rect(22, 0, 4, ly + lidH - 14, 'W'); }
      if (open === 2) g.hline(10, by - 1, 28, 'V');
    }
    // ふた
    var lh = open === 3 ? 5 : lidH;
    g.rect(7, ly, 34, lh, 'T').hline(8, ly, 32, 't').rect(6, ly + lh - 3, 36, 3, 'Y').hline(6, ly + lh - 1, 36, 'y');
    g.rect(7, ly, 34, 2, 'Y').hline(7, ly, 34, 'V').rect(10, ly, 3, lh, 'Y').rect(35, ly, 3, lh, 'Y');
    if (open < 3) { g.rect(21, by - 3 - (by - lidH - ly), 6, 7, 'V').rect(22, by - 2 - (by - lidH - ly), 4, 5, 'Y').rect(23, by - (by - lidH - ly), 2, 2, '0'); }   // 錠前
    g.outline('0');
    if (dx) { var m = new G(48, 48); m.blit(g, dx, 0); return m; }
    return g;
  }
  def('spr_chest', 48, 48, [chest(0, 0), chest(0, 1), chest(1, 0), chest(2, 0), chest(3, 0)], { idle: { frames: [0], ms: 500 }, shake: { frames: [0, 1], ms: 150 }, open: { frames: [0, 2, 3, 4], ms: 120, once: true } });

  /* ---------- 灯のかけら（16×16・回転4コマ。うっすら版は色の入れ替えで） ---------- */
  function shard(w) {
    var g = new G(16, 16), y, hw, cx = 8;
    for (y = 1; y <= 14; y++) {
      hw = (y <= 7 ? (y - 1) / 6 : (14 - y) / 7) * w / 2;
      for (var x = Math.round(cx - hw); x < Math.round(cx + hw) || x === Math.round(cx - hw); x++) g.px(x, y, x < cx - hw / 3 ? 'i' : x < cx + hw / 3 ? 'c' : 'C');
    }
    if (w >= 6) g.px(7, 8, 'V').px(8, 8, 'O').px(7, 9, 'O').px(8, 7, 'V').px(7, 6, 'W');           // 中の小さな火
    else g.px(7, 8, 'V').px(7, 7, 'W');
    return g.outline('0');
  }
  def('spr_shard', 16, 16, [shard(9), shard(6), shard(2), shard(6).flip()], { idle: { frames: [0], ms: 500 }, spin: { frames: [0, 1, 2, 3], ms: 120 } },
    { swaps: { dim: { i: '5', c: '4', C: '4', V: '5', O: '4', W: '5' } } });

  /* ---------- 封筒（32×32・3コマ） ---------- */
  function letter(f) {
    var g = new G(32, 32);
    if (f === 2) { g.rect(7, 4, 18, 16, 'W').vline(24, 4, 16, 'w'); for (var y = 7; y < 16; y += 3) g.hline(10, y, 12, 'g'); }   // 便箋
    g.rect(4, 12, 24, 16, 'w').rect(4, 26, 24, 2, 'g').vline(27, 12, 16, 'g');
    g.line(4, 27, 13, 19, 'g').line(27, 27, 18, 19, 'g');
    if (f < 2) { g.poly([[4, 12], [27, 12], [16, 21], [15, 21]], 'w'); g.line(4, 12, 15, 21, 'g').line(27, 12, 16, 21, 'g'); }
    else g.line(4, 12, 15, 18, 'g').line(27, 12, 16, 18, 'g');
    if (f === 0) g.ell(15.5, 20.5, 2.5, 2.5, 'R').px(15, 20, 'F').px(17, 22, 'r').px(16, 22, 'r');
    if (f === 1) g.ell(24.5, 7.5, 2.5, 2.5, 'R').px(24, 7, 'F').px(26, 9, 'r');                      // 封ろうがぽんと外れる
    return g.outline('0');
  }
  def('spr_letter', 32, 32, [letter(0), letter(1), letter(2)], { idle: { frames: [0], ms: 500 }, open: { frames: [0, 1, 2], ms: 200, once: true } });

  /* ---------- 小さな宿屋（48×48・窓が暗い／明るい） ---------- */
  function inn(day) {
    var g = new G(48, 48), y;
    for (y = 0; y < 16; y++) g.hline(23 - y - 2, 8 + y, (y + 2) * 2 + 2, y % 4 === 3 ? 'q' : 'r');                        // 三角屋根
    g.hline(5, 24, 38, 'q');
    g.rect(9, 25, 30, 20, 'T').vline(9, 25, 20, 't').vline(38, 25, 20, 'x').rect(9, 43, 30, 2, 'x');
    for (y = 29; y < 43; y += 5) g.hline(10, y, 28, 't');
    g.rect(14, 29, 9, 9, 'x').rect(15, 30, 7, 7, day ? 'V' : '5').vline(18, 30, 7, 'x').hline(15, 33, 7, 'x');             // 窓
    if (day) g.px(16, 31, 'W').px(20, 31, 'W'); else g.px(16, 31, '6');
    g.rect(27, 32, 8, 13, 'x').rect(28, 33, 6, 12, 't').px(32, 39, 'Y');                                                    // 戸
    g.rect(40, 27, 1, 8, 'x').rect(40, 27, 6, 1, 'x').rect(41, 29, 6, 5, 'a').rect(42, 30, 4, 3, 'f').px(43, 31, 'x').px(44, 31, 'x');   // 看板
    g.rect(30, 6, 4, 8, 't').hline(29, 5, 6, 'x');                                                                           // えんとつ
    return g.outline('0');
  }
  def('spr_inn', 48, 48, [inn(false), inn(true)], { idle: { frames: [0], ms: 500 } });

  /* ---------- 「！」（8×8） ---------- */
  var bang = ['..000...', '..0Y0...', '..0Y0...', '..0Y0...', '..0Y0...', '..000...', '..0Y0...', '..000...'];
  def('spr_bang', 8, 8, [rows(8, 8, bang)]);

  /* ---------- たまごのひび（16×16・たまごの上に重ねる・線だけ・3コマ） ---------- */
  function crack(f) {
    var g = new G(16, 16);
    g.line(8, 5, 7, 7, '0').px(8, 8, '0');
    if (f >= 1) g.line(8, 8, 6, 10, '0').line(6, 10, 8, 12, '0');
    if (f >= 2) g.line(7, 7, 4, 7, '0').line(8, 8, 11, 9, '0').px(11, 10, '0').px(4, 8, '0');
    return g;
  }
  def('spr_egg_crack', 16, 16, [crack(0), crack(1), crack(2)]);

  /* ---------- 古い竜（64×64・左向き。体を丸めて眠る → 目を開けて首を上げる） ---------- */
  function old(f) {
    var g = new G(64, 64), awake = f === 1, i;
    // しっぽ（体の後ろから前へ、足元を巻く）
    tube(g, [[52, 46], [58, 52], [54, 58], [40, 60], [24, 59], [14, 57]], 2.5, 'g');
    tube(g, [[52, 46], [58, 52], [54, 58], [40, 60], [24, 59]], 1.5, 'w');
    g.px(12, 56, 'w').px(11, 55, 'w').px(10, 55, 'g');
    // 体
    g.ell(37, 44, 19, 12, 'w').ell(35, 40, 15, 7, 'W');
    for (i = 0; i < 9; i++) g.px(22 + i * 3 + (i % 2), 52 - (i % 3), 'g');
    g.ell(37, 54, 15, 2.5, 'g');
    // たたんだ翼（膜にだけ J を少し）
    g.poly([[30, 34], [52, 27], [57, 38], [44, 45], [33, 41]], 'w');
    g.line(30, 34, 52, 27, 'W').line(52, 27, 57, 38, 'g').line(57, 38, 44, 45, 'g');
    g.line(34, 36, 54, 33, 'J').line(36, 39, 52, 38, 'J').line(40, 42, 48, 42, 'J');
    // 首と頭
    var neck = awake ? [[22, 42], [17, 34], [14, 26], [12, 20]] : [[21, 46], [15, 49], [10, 52]];
    tube(g, neck, 4, 'w'); tube(g, neck.map(function (p) { return [p[0] - 1, p[1] - 1]; }), 2, 'W');
    var hx = awake ? 10 : 8, hy = awake ? 16 : 53;
    g.ell(hx, hy, 5.5, 4, 'w').ell(hx - 1, hy - 1, 4, 2.5, 'W').ell(hx - 5, hy + 1, 3, 2.5, 'w').px(hx - 7, hy + 1, 'g').px(hx - 7, hy, 'g');   // 口先は左へ
    g.line(hx + 3, hy - 3, hx + 8, hy - 7, 'V').line(hx + 4, hy - 2, hx + 9, hy - 5, 'Y').px(hx + 9, hy - 8, 'V');                               // 角
    for (i = 0; i < 4; i++) g.px(neck[neck.length - 1][0] + 4 + i * 2, neck[neck.length - 1][1] + 2 + i * (awake ? 5 : 1), 'Y');                // うろこの光
    [[28, 37], [36, 35], [44, 36], [50, 42], [31, 44]].forEach(function (p, k) { g.px(p[0], p[1], k % 2 ? 'Y' : 'V'); });
    g.outline('0');
    if (awake) g.px(hx - 2, hy - 1, 'V').px(hx - 1, hy - 1, 'Y').px(hx - 2, hy, '0');                  // 開いた目
    else g.hline(hx - 3, hy - 1, 3, '0');                                                              // 閉じた目
    return g;
  }
  def('spr_old_dragon', 64, 64, [old(0), old(1)], { idle: { frames: [0], ms: 500 }, wake: { frames: [0, 1], ms: 600, once: true } }, { face: 'left' });
})();
