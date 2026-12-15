// アイコンと題名の画面に使う竜（灯竜）の絵。96×96 ドット、右向きの横顔。色は共通パレットの1文字。
// 光は左上から（白）と、右下の灯から（あたたかい色）の2つ。
window.ICON = (function () {
  var N = 96;
  function bez(t, a, b, c) { var u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; }
  function each(g, fn) { for (var y = 0; y < g.h; y++) for (var x = 0; x < g.w; x++) fn(x, y, g.a[y * g.w + x]); }
  function on(g, x, y, k) { if (x >= 0 && y >= 0 && x < g.w && y < g.h && g.a[y * g.w + x] !== '.') g.a[y * g.w + x] = k; }
  // ふちの明るさ: 光の側のふち＝hi、反対側のふち＝s2（深い影）・その内側＝s1。base の色の所だけ塗り直す
  function bevel(g, base, L, hi, s1, s2, d1, d2, dh) {
    var w = g.w, h = g.h, src = g.a.slice();
    function ins(x, y) { x = Math.round(x); y = Math.round(y); return x < 0 || y < 0 || x >= w || y >= h || src[y * w + x] !== '.'; }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      if (src[y * w + x] !== base) continue;
      var k, dl = 99, ds = 99;
      for (k = 1; k <= (dh || 1); k++) if (!ins(x + L[0] * k, y + L[1] * k)) { dl = k; break; }
      for (k = 1; k <= d1; k++) if (!ins(x - L[0] * k, y - L[1] * k)) { ds = k; break; }
      if (ds <= d2) g.a[y * w + x] = s2; else if (ds <= d1) g.a[y * w + x] = s1; else if (dl <= (dh || 1)) g.a[y * w + x] = hi;
    }
  }
  // part を dst に重ねる。重なる所だけ、part のふちに k の線を入れる（部品の境目）
  function over(dst, part, k) {
    var w = dst.w, h = dst.h, x, y, i, j, edge;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      if (part.a[y * w + x] !== '.' || dst.a[y * w + x] === '.') continue;
      edge = false;
      for (j = -1; j <= 1 && !edge; j++) for (i = -1; i <= 1; i++) { if ((i && j) || x + i < 0 || y + j < 0 || x + i >= w || y + j >= h) continue; if (part.a[(y + j) * w + x + i] !== '.') { edge = true; break; } }
      if (edge) dst.a[y * w + x] = k;
    }
    for (i = 0; i < part.a.length; i++) if (part.a[i] !== '.') dst.a[i] = part.a[i];
  }
  function cast(dst, part, dx, dy) {
    var w = dst.w, h = dst.h, x, y, map = { W: 'w', i: 'w', w: 'g', a: 'f', V: 'a', j: 'h', J: 'j' };
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var k = dst.a[y * w + x];
      if (!map[k] || part.get(x, y) !== '.') continue;
      if (part.get(x - dx, y - dy) !== '.' || part.get(x - Math.round(dx / 2), y - Math.round(dy / 2)) !== '.') dst.a[y * w + x] = map[k];
    }
  }
  function horn(G, H, a, b, c, r0, cols, rings) {
    var g = new G(N, H), i, t, p;
    for (i = 0; i <= 80; i++) { t = i / 80; p = bez(t, a, b, c); var r = r0 * (1 - t) + 0.7 * t; g.ell(p[0], p[1], r, r, cols[1]); }
    bevel(g, cols[1], [-0.3, -0.95], cols[0], cols[2], cols[3], 3, 1, 1);
    rings.forEach(function (t) {                                                         // つのの節
      var p = bez(t, a, b, c), q = bez(t + 0.02, a, b, c), dx = q[0] - p[0], dy = q[1] - p[1], L = Math.sqrt(dx * dx + dy * dy) || 1, r = r0 * (1 - t) + 0.7 * t, s;
      for (s = -r; s <= r; s += 0.5) on(g, Math.round(p[0] - dy / L * s), Math.round(p[1] + dx / L * s), cols[2]);
    });
    return g;
  }

  function dragon(G, extra) {
    var H = N + (extra || 0), T0 = extra ? -0.5 : 0, out = new G(N, H), g, i, t, p;
    var P0 = [40, 100], P1 = [25, 62], P2 = [46, 45];
    function rad(t) { return 17 - 5 * t; }

    /* ---- 奥のつの ---- */
    over(out, horn(G, H, [54, 27], [45, 9], [30, 6], 4.2, ['Y', 'y', 'z', 'z'], [0.2, 0.38, 0.56]), '0');

    /* ---- たてがみ（首の後ろのとげ。青緑） ---- */
    g = new G(N, H);
    [[-0.42, 13], [-0.26, 13], [-0.1, 13], [0.06, 13], [0.22, 13], [0.38, 12], [0.54, 11], [0.7, 10]].forEach(function (s) {
      var p = bez(s[0], P0, P1, P2), q = bez(s[0] + 0.04, P0, P1, P2), dx = q[0] - p[0], dy = q[1] - p[1], L = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = dy / L, ny = -dx / L; if (nx > 0) { nx = -nx; ny = -ny; }
      var r = rad(s[0]), bx = p[0] + nx * (r - 3), by = p[1] + ny * (r - 3), tx = bx + nx * s[1] - dx / L * 2, ty = by + ny * s[1] - dy / L * 7;
      g.poly([[bx - dx / L * 5, by - dy / L * 5], [bx + dx / L * 5, by + dy / L * 5], [tx, ty]], 'j');
      g.line(bx + dx / L * 4, by + dy / L * 4, tx, ty, 'J');
      g.line(bx - dx / L * 5, by - dy / L * 5, tx, ty, 'h'); g.line(bx - dx / L * 4, by - dy / L * 4, tx + 1, ty + 1, 'h');
    });
    over(out, g, '0');

    /* ---- 首 ---- */
    g = new G(N, H);
    for (i = 0; i <= 160; i++) { t = T0 + (1 - T0) * i / 160; p = bez(t, P0, P1, P2); g.ell(p[0], p[1], rad(t), rad(t), 'W'); }
    bevel(g, 'W', [-0.75, -0.66], 'i', 'w', 'g', 6, 3, 2);
    // うろこ（小さな弧）
    each(g, function (x, y, k) { if (k === 'W' && y % 5 === 0 && (x + (y / 5 % 2) * 3) % 6 === 0 && (x * 7 + y * 13) % 10 < 7 && g.get(x + 2, y) === 'W' && g.get(x + 1, y + 1) === 'W') { g.px(x, y, 'w'); g.px(x + 1, y + 1, 'w'); g.px(x + 2, y, 'w'); } });
    // のどの板
    var plate = new G(N, H);
    for (i = 0; i <= 160; i++) {
      t = T0 + (1 - T0) * i / 160; p = bez(t, P0, P1, P2); var q = bez(t + 0.03, P0, P1, P2), dx = q[0] - p[0], dy = q[1] - p[1], L = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / L, ny = dx / L;
      if (nx < 0) { nx = -nx; ny = -ny; }
      var r = rad(t); plate.ell(p[0] + nx * r * 0.62, p[1] + ny * r * 0.62, r * 0.42, r * 0.42, 'a');
    }
    each(plate, function (x, y, k) { if (k === 'a' && g.get(x, y) !== '.') g.px(x, y, (y + Math.floor(x / 3)) % 5 === 0 ? 'f' : (y + Math.floor(x / 3)) % 5 === 1 ? 'V' : 'a'); });
    each(plate, function (x, y, k) { if (k === 'a' && g.get(x, y) !== '.' && plate.get(x - 1, y) === '.') g.px(x, y, 'f'); });     // 板のふち
    over(out, g, '0');

    /* ---- ひれ（ほおの後ろに広がる。青緑） ---- */
    g = new G(N, H);
    g.poly([[44, 33], [25, 23], [29, 31], [18, 34], [26, 40], [19, 47], [28, 48], [26, 57], [45, 50]], 'j');
    g.line(43, 36, 25, 23, 'J'); g.line(43, 39, 18, 34, 'J'); g.line(43, 43, 19, 47, 'J'); g.line(43, 47, 26, 57, 'J');
    g.line(42, 37, 26, 25, 'J'); g.line(42, 40, 20, 35, 'J'); g.line(42, 44, 21, 47, 'J');
    bevel(g, 'j', [-0.5, -0.87], 'j', 'h', 'h', 2, 1, 1);
    over(out, g, '0');

    /* ---- 手前のつの ---- */
    over(out, horn(G, H, [46, 31], [33, 14], [16, 14], 5.2, ['V', 'Y', 'y', 'z'], [0.16, 0.32, 0.48, 0.64]), '0');

    /* ---- 口の中 ---- */
    g = new G(N, H);
    g.poly([[54, 48], [86, 45], [84, 58], [58, 52]], 'q');
    g.ell(59, 50, 4, 2, 'o'); g.ell(58, 50, 2, 1, 'O');                                   // のどの奥の火
    g.poly([[58, 50], [72, 52], [80, 56], [70, 55]], 'r');                                // 舌
    g.line(60, 50, 74, 53, 'R');
    over(out, g, '0');

    /* ---- 下あご ---- */
    g = new G(N, H);
    g.poly([[50, 49], [60, 52], [70, 55], [79, 58], [84, 57], [86, 60], [82, 64], [71, 63], [60, 60], [51, 57], [46, 53]], 'W');
    bevel(g, 'W', [-0.35, -0.94], 'i', 'w', 'g', 4, 2, 1);
    [[81, 58, 5], [75, 57, 3], [69, 55, 3], [63, 53, 2]].forEach(function (f) {              // 下のきば
      for (var j = 0; j < f[2]; j++) { var wd = Math.max(1, Math.round((f[2] - j) * 0.7)); for (var x = 0; x < wd; x++) g.px(f[0] + x - (wd >> 1), f[1] - j, j === 0 ? 'c' : 'i'); }
    });
    cast(out, g, -2, 5); over(out, g, '0');

    /* ---- 頭 ---- */
    g = new G(N, H);
    g.poly([[39, 35], [43, 28], [50, 24], [57, 23], [62, 26], [66, 30], [73, 31], [80, 33], [85, 34], [89, 37], [89, 41], [87, 45], [80, 46], [70, 47], [61, 48], [56, 50], [53, 54], [47, 56], [41, 52], [38, 44]], 'W');
    bevel(g, 'W', [-0.4, -0.92], 'i', 'w', 'g', 5, 2, 2);
    g.poly([[40, 46], [29, 47], [39, 40]], 'W'); g.line(40, 46, 29, 47, 'w'); g.line(39, 40, 30, 46, 'i');     // ほおのとげ
    g.poly([[80, 33], [85, 34], [87, 26]], 'W'); g.line(85, 34, 87, 27, 'w'); g.line(80, 33, 86, 27, 'i');     // 鼻先のつの
    // 上のきば
    [[84, 46, 6], [78, 47, 3], [73, 47, 4], [68, 48, 3], [63, 48, 2]].forEach(function (f) {
      for (var j = 0; j < f[2]; j++) { var wd = Math.max(1, Math.round((f[2] - j) * 0.7)); for (var x = 0; x < wd; x++) g.px(f[0] + x - (wd >> 1), f[1] + j, 'i'); }
    });
    // まゆ（太く、前へ下がる）
    g.line(51, 26, 66, 31, '0'); g.line(51, 27, 67, 32, '0'); g.line(52, 28, 66, 33, 'G');
    g.line(50, 25, 58, 24, 'i'); g.line(58, 24, 63, 27, 'i');
    // 目（金色に光る）
    var eye = new G(N, H);
    eye.poly([[55, 30], [60, 30], [66, 34], [64, 36], [59, 35]], 'Y');
    each(eye, function (x, y, k) { if (k === 'Y') g.px(x, y, y <= 31 ? 'V' : y >= 35 ? 'O' : 'Y'); });
    g.px(57, 31, 'W'); g.px(58, 31, 'V');
    g.line(60, 30, 62, 35, '0'); g.line(61, 31, 62, 34, '0');                             // たてに細いひとみ
    g.line(54, 29, 60, 29, '0'); g.line(54, 30, 58, 35, '0'); g.line(58, 36, 64, 37, '0'); g.line(65, 37, 67, 34, '0');
    g.line(56, 38, 63, 39, 'w'); g.line(52, 31, 53, 35, 'w');                             // 目の下・後ろの影
    // 鼻のあな・口もと
    g.px(85, 38, 'G'); g.px(86, 38, 'G'); g.px(86, 39, 'G'); g.px(84, 37, 'g');
    g.line(70, 36, 80, 38, 'w'); g.line(58, 46, 86, 43, 'w');
    g.line(56, 49, 52, 53, 'g'); g.line(57, 49, 53, 53, 'w');                             // 口の角のしわ
    // ひたいの石
    g.px(46, 31, 'j'); g.px(47, 30, 'j'); g.px(47, 31, 'J'); g.px(48, 31, 'j'); g.px(47, 32, 'h');
    // ほおのうろこ
    [[44, 38], [48, 41], [43, 44], [47, 47], [51, 44], [45, 50], [50, 38]].forEach(function (s) { if (g.get(s[0], s[1]) === 'W') { g.px(s[0], s[1], 'w'); g.px(s[0] + 1, s[1] + 1, 'w'); g.px(s[0] + 2, s[1], 'w'); } });
    cast(out, g, -2, 4); over(out, g, '0');
    return out;
  }

  // 灯（竜の前にうかぶ火）。17×25
  function flame(G) {
    var f = new G(17, 25);
    f.put(0, 0, [
      '.........O.......',
      '........OO.......',
      '........OO.......',
      '.......OYO.......',
      '.......OYYO......',
      '......OYYYO......',
      '......OYYYO..O...',
      '.....OYYVYYO.O...',
      '..O..OYYVVYO.....',
      '..O.OYYVVVYYO....',
      '....OYYVVVVYO....',
      '...OYYVVWVVYYO...',
      '...OYYVWWWVYYO...',
      '..OYYVVWWWVVYYO..',
      '..OYYVWWWWWVYYO..',
      '..OYYVWWWWWVYYO..',
      '..OYYVWWWWWVYYO..',
      '..OYYVVWWWVVYYO..',
      '..OYYYVVWVVYYYO..',
      '...OYYYVVVYYYO...',
      '...OOYYYYYYYOO...',
      '....OOYYYYYOO....',
      '.....OOOOOOO.....',
      '.................',
      '.................']);
    return f;
  }

  // 背景（夜空・後ろの光・十二の灯）。n＝1辺のドット数、(cx,cy)＝竜の絵の中心、fl＝灯の中心。clear＝夜空を塗らない（すけた絵）
  function bg(G, n, cx, cy, fl, clear) {
    var b = new G(n, n, clear ? '.' : '2'), x, y, i;
    function rnd(s) { var v = Math.sin(s * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
    if (!clear) {
      for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
        var d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)), dit = ((x + y) % 2) * 1.6 + ((x * 3 + y * 5) % 4) * 0.5;
        b.px(x, y, d + dit < 20 ? '5' : d + dit < 31 ? '4' : d + dit < 43 ? '3' : '2');
      }
      for (i = 0; i < n * n / 60; i++) { x = Math.floor(rnd(i * 2 + 1) * n); y = Math.floor(rnd(i * 2 + 2) * n); if (b.get(x, y) === '2' || b.get(x, y) === '3') b.px(x, y, i % 5 === 0 ? 'w' : '6'); }
    }
    if (fl) for (y = 0; y < n; y++) for (x = 0; x < n; x++) {                              // 灯のまわりのあたたかい光
      var e = Math.sqrt((x - fl[0]) * (x - fl[0]) + (y - fl[1]) * (y - fl[1])) + ((x + y) % 2) * 2;
      var e2 = e + ((x * 3 + y * 5) % 4) * 0.7;
      if (e2 < 8) b.px(x, y, 'o'); else if (e2 < 11.5) b.px(x, y, 'z'); else if (e2 < 15.5) b.px(x, y, 'x'); else if (e2 < 18 && (x + y) % 2 === 0 && !clear) b.px(x, y, 'X');
    }
    for (i = 0; i < 12; i++) {                                                           // 十二の灯
      var an = Math.PI * 2 * i / 12 - Math.PI / 2 + 0.26, lx = Math.round(cx + Math.cos(an) * 42), ly = Math.round(cy + Math.sin(an) * 42);
      b.px(lx, ly - 2, 'y'); b.px(lx, ly + 2, 'y'); b.px(lx - 2, ly, 'y'); b.px(lx + 2, ly, 'y');
      b.px(lx - 1, ly, 'Y'); b.px(lx + 1, ly, 'Y'); b.px(lx, ly - 1, 'Y'); b.px(lx, ly + 1, 'Y'); b.px(lx, ly, 'V');
    }
    return b;
  }

  // n＝1辺のドット数（96＝いっぱいに、144＝まわりに余白）。opt.clear＝夜空なし
  function compose(G, n, opt) {
    opt = opt || {};
    var off = Math.floor((n - N) / 2), d = dragon(G, off), fl = [off + 77, off + 80], x, y;
    var b = bg(G, n, off + 48, off + 46, fl, opt.clear);
    var layer = new G(n, n); layer.blit(d, off, off);
    // 灯のあたたかい光が当たる所（影の色だけを、あたたかい色に）
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      var k = layer.get(x, y), e = Math.sqrt((x - fl[0]) * (x - fl[0]) + (y - fl[1]) * (y - fl[1])) + ((x + y) % 2) * 3;
      if (e < 22) { if (k === 'g') layer.px(x, y, 'f'); else if (k === 'w') layer.px(x, y, 'a'); }
      else if (e < 31) { if (k === 'g') layer.px(x, y, 'f'); }
    }
    layer.outline('0');
    var f = flame(G), fg = new G(n, n); fg.blit(f, fl[0] - 8, fl[1] - 14); fg.outline('o');
    b.blit(layer, 0, 0); b.blit(fg, 0, 0);
    // 火の粉
    [[-10, -16, 'Y'], [9, -19, 'O'], [-4, -22, 'V'], [12, -9, 'Y'], [5, -25, 'y'], [-13, -6, 'O']].forEach(function (s) { if (b.get(fl[0] + s[0], fl[1] + s[1]) !== 'W') b.px(fl[0] + s[0], fl[1] + s[1], s[2]); });
    if (opt.clear) {                                                                     // 題名の画面用: 下のふちは、あみ目で少しずつ消す
      var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], F = 14;
      for (y = n - F; y < n; y++) for (x = 0; x < n; x++) if (BAYER[(y % 4) * 4 + x % 4] < (y - (n - F) + 1) / F * 16) b.a[y * n + x] = '.';
    }
    return b;
  }
  return { compose: compose, dragon: dragon, N: N };
})();
