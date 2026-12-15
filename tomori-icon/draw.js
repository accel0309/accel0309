// アイコン用の竜（灯竜）。64×64 ドット。右向きの横顔。色は共通パレットの1文字
window.drawDragon = function (G, extra) {
  var g = new G(64, 64 + (extra || 0)), i, t, T0 = extra ? -0.55 : 0;
  function onlyOn(x, y, k) { if (g.get(x, y) !== '.') g.px(x, y, k); }
  function bez(t, a, b, c) { var u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; }
  var P0 = [22, 68], P1 = [17, 46], P2 = [31, 31];
  function rad(t) { return 11.5 - 4 * t; }

  /* ---- たてがみ（首の後ろのとげ。先に描いて首の下に入れる） ---- */
  [[-0.42, 9], [-0.24, 9], [-0.04, 9], [0.18, 9], [0.4, 9], [0.62, 8], [0.84, 7]].forEach(function (s) {
    var p = bez(s[0], P0, P1, P2), q = bez(Math.min(1, s[0] + 0.05), P0, P1, P2), dx = q[0] - p[0], dy = q[1] - p[1], L = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = dy / L, ny = -dx / L;                                                     // 進む向きの左（背中側）
    if (nx > 0) { nx = -nx; ny = -ny; }
    var r = rad(s[0]), bx = p[0] + nx * (r - 2), by = p[1] + ny * (r - 2), tipx = bx + nx * s[1] - dx / L * 1, tipy = by + ny * s[1] - dy / L * 5;
    g.poly([[bx - dx / L * 4, by - dy / L * 4], [bx + dx / L * 4, by + dy / L * 4], [tipx, tipy]], 'j');
    g.line(bx + dx / L * 3, by + dy / L * 3, tipx, tipy, 'J');
    g.line(bx - dx / L * 4, by - dy / L * 4, tipx, tipy, 'h');
  });

  /* ---- 首（太い曲線） ---- */
  for (i = 0; i <= 120; i++) { t = T0 + (1 - T0) * i / 120; var p = bez(t, P0, P1, P2); g.ell(p[0], p[1], rad(t), rad(t), 'w'); }
  for (i = 0; i <= 120; i++) { t = T0 + (1 - T0) * i / 120; var p2 = bez(t, P0, P1, P2); g.ell(p2[0] + 1.5, p2[1] - 0.5, rad(t) - 2, rad(t) - 2, 'W'); }
  // のどの板（前側）
  for (i = 0; i <= 120; i++) {
    t = T0 + (1 - T0) * i / 120; var p3 = bez(t, P0, P1, P2), r3 = rad(t), cx = p3[0] + r3 * 0.55, cy = p3[1] + 1, x, y;
    for (y = Math.floor(cy - r3 * 0.5); y <= Math.ceil(cy + r3 * 0.5); y++) for (x = Math.floor(cx - r3 * 0.42); x <= Math.ceil(cx + r3 * 0.48); x++) {
      var ddx = (x - cx) / (r3 * 0.45), ddy = (y - cy) / (r3 * 0.5);
      if (ddx * ddx + ddy * ddy <= 1) onlyOn(x, y, 'a');
    }
  }
  for (var yy = 0; yy < g.h; yy++) for (var xx = 0; xx < 64; xx++) if (g.get(xx, yy) === 'a' && (yy + Math.floor(xx / 3)) % 4 === 0) g.px(xx, yy, 'f');

  /* ---- つの（後ろへ流れる2本。金） ---- */
  g.poly([[33, 15], [39, 13], [33, 7], [26, 3], [29, 9]], 'y');                           // 奥のつの
  g.line(38, 12, 27, 3, 'z');
  g.poly([[25, 20], [32, 15], [24, 9], [14, 6], [19, 13]], 'Y');                          // 手前のつの
  g.line(31, 15, 15, 6, 'V'); g.line(30, 15, 16, 6, 'V');
  g.line(25, 20, 19, 13, 'y'); g.line(19, 13, 14, 6, 'y'); g.line(24, 19, 18, 12, 'y');
  g.px(22, 12, 'y'); g.px(26, 15, 'y'); g.px(27, 16, 'y');                                // つのの節

  /* ---- ひれ（ほおの後ろ。青緑） ---- */
  g.poly([[30, 24], [24, 20], [17, 21], [20, 25], [15, 29], [22, 30], [19, 35], [28, 32]], 'j');
  g.line(29, 25, 18, 21, 'J'); g.line(29, 27, 16, 29, 'J'); g.line(29, 29, 20, 34, 'J');
  g.line(24, 20, 17, 21, 'h'); g.line(15, 29, 22, 30, 'h'); g.line(19, 35, 28, 32, 'h');

  /* ---- 頭 ---- */
  g.poly([[27, 26], [29, 19], [34, 15], [41, 14], [46, 16], [50, 19], [55, 21], [59, 24], [60, 27], [58, 30], [51, 31], [45, 31], [42, 33], [40, 38], [32, 37], [27, 32]], 'W');
  // 下あご
  g.poly([[42, 33], [50, 33], [55, 34], [56, 36], [52, 38], [46, 40], [41, 40], [39, 38]], 'w');
  g.line(46, 40, 41, 40, 'g'); g.line(52, 38, 46, 40, 'g'); g.line(56, 36, 52, 38, 'g');
  // 口の中
  g.line(44, 32, 57, 32, 'q'); g.line(45, 31, 51, 31, 'q'); g.px(43, 33, 'q'); g.px(57, 31, 'q');
  g.px(47, 31, 'i'); g.px(47, 32, 'i'); g.px(50, 31, 'i'); g.px(53, 31, 'i'); g.px(53, 32, 'i'); g.px(56, 31, 'i');   // 上のきば
  g.px(49, 32, 'i'); g.px(55, 32, 'i'); g.px(51, 32, 'c');                                // 下のきば
  // 光と影
  g.line(34, 15, 41, 14, 'i'); g.line(41, 14, 46, 16, 'i'); g.line(46, 16, 50, 19, 'i'); g.line(50, 19, 55, 21, 'i'); g.line(55, 21, 59, 24, 'i');
  g.line(28, 31, 32, 36, 'w'); g.line(32, 36, 40, 37, 'w'); g.line(29, 30, 33, 35, 'w'); g.line(33, 35, 40, 36, 'w');
  g.line(45, 30, 57, 30, 'w'); g.line(52, 29, 58, 29, 'w');
  g.px(57, 25, 'G'); g.px(58, 26, 'G');                                                   // 鼻のあな
  g.line(52, 23, 56, 25, 'w');                                                            // 鼻すじの影
  // まゆ（太く、前へ下がる）と目（金色に光る）
  g.line(37, 17, 48, 21, '0'); g.line(37, 18, 48, 22, 'G'); g.line(36, 17, 40, 17, 'G'); g.line(38, 16, 43, 18, 'g');
  g.put(40, 20, [
    '.0YV0....',
    '.0YVVY0..',
    '..0OYVY0.',
    '...00OO0.',
    '.....00..']);
  g.px(43, 21, '0'); g.px(44, 22, '0');                                                   // たてに細いひとみ
  g.line(41, 25, 46, 26, 'w'); g.px(48, 24, 'w'); g.px(39, 22, 'w'); g.px(39, 23, 'w');
  // ひたいの石
  g.px(36, 18, 'J'); g.px(37, 18, 'j'); g.px(36, 19, 'j'); g.px(35, 18, 'j'); g.px(36, 17, 'j');
  // ほおのうろこ
  g.px(35, 27, 'w'); g.px(37, 29, 'w'); g.px(34, 30, 'w'); g.px(38, 26, 'w'); g.px(36, 32, 'c'); g.px(33, 28, 'c');
  // あごのとげ（青緑）
  g.poly([[41, 40], [45, 40], [42, 45]], 'j'); g.line(44, 40, 42, 44, 'J'); g.px(41, 41, 'h');
  g.poly([[46, 40], [49, 39], [48, 43]], 'j'); g.px(48, 40, 'J');
  // 鼻先の小さなつの
  g.poly([[54, 21], [57, 22], [58, 18]], 'Y'); g.px(58, 18, 'V'); g.px(57, 20, 'V'); g.px(55, 21, 'y');
  return g;
};
// 灯（竜の前にうかぶ火）
window.drawFlame = function (G) {
  var f = new G(13, 17);
  f.put(0, 0, [
    '......O......',
    '......O......',
    '.....OO......',
    '.....OYO.....',
    '....OYYO.....',
    '....OYYYO....',
    '...OYYVYO....',
    '...OYVVYYO...',
    '..OYYVVVYO...',
    '..OYVVWVYYO..',
    '.OYYVWWVVYO..',
    '.OYVVWWWVYO..',
    '.OYVVWWWVYO..',
    '.OYYVVWVVYO..',
    '..OYYVVVYO...',
    '...OYYYYO....',
    '....OOOO.....']);
  return f;
};
// 背景（夜空・後ろの光・十二の灯）。n＝1辺のドット数、(cx,cy)＝竜の絵の中心、fl＝灯の中心
window.drawBg = function (G, n, cx, cy, fl) {
  var b = new G(n, n, '2'), x, y, i;
  function rnd(s) { var v = Math.sin(s * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
  for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
    var d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)), dit = ((x + y) % 2) * 1.2 + ((x * 3 + y * 5) % 4) * 0.4;
    var k = d + dit < 13 ? '5' : d + dit < 21 ? '4' : d + dit < 29 ? '3' : '2';
    b.px(x, y, k);
  }
  if (fl) for (y = 0; y < n; y++) for (x = 0; x < n; x++) {                                // 灯のまわりのあたたかい光
    var e = Math.sqrt((x - fl[0]) * (x - fl[0]) + (y - fl[1]) * (y - fl[1])) + ((x + y) % 2) * 1.5;
    if (e < 8) b.px(x, y, 'z'); else if (e < 11) b.px(x, y, 'x');
  }
  for (i = 0; i < n * n / 70; i++) { x = Math.floor(rnd(i * 2 + 1) * n); y = Math.floor(rnd(i * 2 + 2) * n); if (b.get(x, y) === '2' || b.get(x, y) === '3') b.px(x, y, i % 5 === 0 ? 'w' : '6'); }
  for (i = 0; i < 12; i++) {                                                             // 十二の灯
    var an = Math.PI * 2 * i / 12 - Math.PI / 2 + 0.26, lx = Math.round(cx + Math.cos(an) * 28), ly = Math.round(cy + Math.sin(an) * 28);
    b.px(lx - 1, ly, 'y'); b.px(lx + 1, ly, 'y'); b.px(lx, ly - 1, 'y'); b.px(lx, ly + 1, 'y'); b.px(lx, ly, 'V');
  }
  return b;
};
