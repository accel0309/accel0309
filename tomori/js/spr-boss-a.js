/* ボス（parts/bosses 5章）のうち 役1 小ボス・役2 けもの・役3 大型 の 12国×3体＝36体 と、地図の印 map_boss1〜3。
   元の形（r1_imp / r2_beast / r2_low / r2_fish / r3_giant）＋ 国ごとの部品（頭・耳・帽子・角・しっぽ・持ち物）＋ 色の指定で作る。
   左向き、足元は y=h−3。絵は「ぬった所」だけを書き、外側の輪郭 0 は最後にまとめて付ける。
   コマ: 0 待機 / 1 待機（息）/ 2 hit / 3 calm（影が抜けた目。0 から eyes を使って作る） */
(function () {
  'use strict';
  var PX = (typeof window !== 'undefined' ? window : globalThis).PX, G = PX.G;

  /* ---------- 道具 ----------
     部品の文字: K＝その素材の中間の色（tone が ふち を I＝ふちの光 / H＝光 / N＝影 に分ける）、Q U Z＝2つ目の素材（服）の 光・中・影、
     @＝目の中心（A でぬり、位置を eyes に入れる）。ほかの文字はパレットの色そのまま */
  function B(rows) {                                                             // 行 → 板（行の長さは不ぞろいでよい）
    var w = 0; rows.forEach(function (r) { if (r.length > w) w = r.length; });
    return new G(w, rows.length).put(0, 0, rows);
  }
  // 光は左上: K のうち 右・下のふち（下は sd ドット）を N、左・上のふちを I、その内側 ld ドットまでを H にする
  function tone(g, ld, sd) {
    var s = g.a.slice(), w = g.w, h = g.h, x, y, d, c, k;
    ld = ld || 1; sd = sd == null ? 1 : sd;
    function em(x, y) { return x < 0 || y < 0 || x >= w || y >= h || s[y * w + x] === '.'; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      k = s[y * w + x];
      if (k !== 'K' && k !== 'U') continue;
      c = k;
      if (em(x + 1, y)) c = 'N';
      for (d = 1; d <= sd; d++) if (em(x, y + d)) c = 'N';
      if (c === k) {
        if (em(x - 1, y) || em(x, y - 1)) c = 'I';
        else for (d = 2; d <= ld; d++) if (em(x, y - d) || em(x - d, y)) { c = 'H'; break; }
      }
      g.a[y * w + x] = k === 'K' ? c : c === 'N' ? 'Z' : c === 'U' ? 'U' : 'Q';
    }
    return g;
  }
  function T(rows, ld, sd) { return tone(B(rows), ld, sd); }
  // 色: 'cgG'＝光・中・影（2文字なら 中・影）。rim＝暗い体の左上のふち光
  function col(s, rim) {
    if (typeof s !== 'string') return s;
    var h = s.charAt(0), k = s.length > 2 ? s.charAt(1) : h, n = s.charAt(s.length - 1);
    return { I: rim || h, H: h, K: k, N: n };
  }
  function col2(s) { var c = col(s); return { Q: c.H, U: c.K, Z: c.N }; }
  function merge(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }
  function stamp(g, p, x, y, map, eyes) {
    for (var j = 0; j < p.h; j++) for (var i = 0; i < p.w; i++) {
      var c = p.a[j * p.w + i];
      if (c === '.') continue;
      if (c === '@') { g.px(x + i, y + j, 'A'); if (eyes) eyes.push([x + i, y + j]); } else g.px(x + i, y + j, map && map[c] ? map[c] : c);
    }
    return g;
  }
  // 目のかたまり（中心から続く A・P）
  function eyeCells(g, e) {
    var out = [], seen = {}, q = [[e[0], e[1]]], p, k, c;
    while (q.length) {
      p = q.pop(); k = p[0] + ',' + p[1];
      if (seen[k] || Math.abs(p[0] - e[0]) > 3 || Math.abs(p[1] - e[1]) > 3) continue;
      seen[k] = 1; c = g.get(p[0], p[1]);
      if (c !== 'A' && c !== 'P') continue;
      out.push(p); q.push([p[0] + 1, p[1]], [p[0] - 1, p[1]], [p[0], p[1] + 1], [p[0], p[1] - 1]);
    }
    return out;
  }
  // 目をつぶる: かたまりを肌の色でうめて、中心の行に線
  function shut(g, e, skin, line) {
    var cells = eyeCells(g, e), x0 = e[0], x1 = e[0];
    cells.forEach(function (p) { g.px(p[0], p[1], skin); if (p[1] === e[1]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); } });
    for (var x = x0; x <= x1; x++) g.px(x, e[1], line || '0');
    return g;
  }
  // calm: 影の目（A・P）を ふつうの目（0＋光 W）に
  function calm(g0, eyes) {
    var g = g0.clone();
    eyes.forEach(function (e) {
      var cells = eyeCells(g, e), hi = null;
      cells.forEach(function (p) { g.px(p[0], p[1], '0'); if ((p[0] !== e[0] || p[1] !== e[1]) && (!hi || p[1] < hi[1] || (p[1] === hi[1] && p[0] < hi[0]))) hi = p; });
      if (hi) g.px(hi[0], hi[1], 'W');
    });
    return g;
  }
  function anims() { return { idle: { frames: [0, 1], ms: 500 }, hit: { frames: [2], ms: 300, once: true }, calm: { frames: [3], ms: 1000 } }; }
  // 1体ぶん: 元の形の関数 base(o, コマ) を 3回呼び、輪郭を付けて登録
  function boss(id, w, h, base, o) {
    var f = [0, 1, 2].map(function (p) { return base(o, p); }), g0 = f[0].g.outline('0');
    return PX.def({ id: 'boss_' + id, w: w, h: h, face: 'left', eyes: f[0].eyes, anims: anims(),
      frames: [g0, f[1].g.outline('0'), f[2].g.outline('0'), calm(g0, f[0].eyes)] });
  }
  // 部品の並び [[板, x, y, 色, 'ground'（地面に付く物。息で沈めない）]…] を置く
  function parts(g, list, m, dx, dy, eyes) {
    (list || []).forEach(function (p) { stamp(g, p[0], p[1] + dx, p[2] + (p[4] === 'ground' ? 0 : dy), p[3] ? col(p[3]) : m, eyes); });
  }

  /* ================= 役1 小ボス r1_imp（32×32）: 2頭身の小さな二足。頭が体の半分、片手に小物 =================
     o: skin・rim＝肌 / cloth＝服 / head・hx・hy＝頭の付け替え / arm＝手前の腕の形 / slim＝細い体 / legs:false＝足なし /
        back＝背中の物 / mid＝胴に付く物 / hold＝手に持つ物 / front＝頭に付く物 / droop＝息で1ドット下がる先っぽ [x,y,w,h]。x は体の左はし（ox）から */
  var IMP_HEAD = [               // 16×13。置く所 (7,7)。鼻が左に1ドット
    '......KKKKKK....',
    '....KKKKKKKKKK..',
    '...KKKKKKKKKKKK.',
    '..KKKKKKKKKKKKKK',
    '..KKKKKKKKKKKKKK',
    '.KKKKKKKKKKKKKKK',
    '.KKPPKKKPPKKKKKK',
    '.KK@PKKK@PKKKKKK',
    '.KKPPKKKPPKKKKKK',
    'KKKKKKKKKKKKKKKK',
    '.KKKNNNNKKKKKKK.',
    '...KKKKKKKKKKK..',
    '.....KKKKKKKK...'];
  var IMP = {
    head: T(IMP_HEAD, 2, 1),
    torso: B([                   // 置く所 (11,19)
      '..UUUUUU..',
      '.QUUUUUUZ.',
      'QQUUUUUUZZ',
      'QUUUUUUUZZ',
      'QUUUUUUZZZ',
      'UUUUUUZZZZ',
      '.ZZZZZZZZ.']),
    slim: B([                    // 細い体。置く所 (12,19)
      '..UUUU..',
      '.QUUUUZ.',
      '.QUUUUZ.',
      '.QUUUZZ.',
      '.QUUUZZ.',
      '.UUUZZZ.',
      '..ZZZZ..']),
    legL: B(['.IKKN', '.IKKN', 'IKKKN']),          // 手前の足 (10,26)
    legR: B(['.KKNN', '.KKNN', 'KKKNN']),          // 奥の足 (15,26)
    armB: B(['KN.', 'KKN', '.KN', '.NN']),         // 奥の腕 (20,21)
    arm: {
      low: { at: [6, 21], g: B(['....IK', '...IKN', '..IKN.', 'IKKN..', 'KKN...']) },
      fwd: { at: [4, 20], g: B(['IKK.....', 'KKKKIKKK', '.NNKKKKN', '....NNN.']) },
      up: { at: [5, 17], g: B(['IK.....', 'KKK....', '.NKK...', '..NKK..', '...NKKN', '.....NN']) },
      hug: { at: [8, 21], g: B(['..IK', '.IKN', 'KKKN', 'NN..']) }
    },
    earS: B(['..IK', 'IKKN', 'KNN.', '.N..'])     // ふつうの耳 (21,12)
  };
  function r1_imp(o, pose) {
    var g = new G(32, 32), eyes = [], ox = o.ox == null ? 2 : o.ox, by = pose === 1 ? 1 : 0, bx = pose === 2 ? 1 : 0;
    var skin = col(o.skin, o.rim), m = merge(skin, o.cloth ? col2(o.cloth) : { Q: skin.H, U: skin.K, Z: skin.N });
    var x = ox + bx, a = IMP.arm[o.arm || 'low'];
    parts(g, o.back, m, x, by);
    stamp(g, IMP.armB, x + 20, 21 + by, m);
    if (o.legs !== false) {
      stamp(g, IMP.legR, ox + (o.slim ? 14 : 15), 26, m);
      stamp(g, IMP.legL, ox + (o.slim ? 11 : 10), 26 - (pose === 2 ? 2 : 0), m);
    }
    stamp(g, o.slim ? IMP.slim : IMP.torso, x + (o.slim ? 12 : 11), 19 + by, m);
    parts(g, o.mid, m, x, by);
    stamp(g, o.head || IMP.head, x + (o.hx == null ? 7 : o.hx), (o.hy == null ? 7 : o.hy) + by, m, eyes);
    parts(g, o.hold, m, x, by);
    stamp(g, a.g, x + a.at[0], a.at[1] + by, m);
    parts(g, o.front, m, x, by);
    if (pose === 1) (o.droop || []).forEach(function (r) { g.move(x + r[0], r[1] + 1, r[2], r[3], 0, 1); });   // 耳・帽子の先が1ドット下がる
    if (pose === 2) eyes.forEach(function (e) { shut(g, e, o.lidSkin || skin.K, o.lid); });
    return { g: g, eyes: eyes };
  }
  function rep(row, n) { var a = []; while (n-- > 0) a.push(row); return a; }       // 同じ行を n 回（棒など）

  /* --- snow_1 雪帽子のゴブリン: 長いとがり耳・毛糸の帽子（先に雪玉）・つららのこん棒 --- */
  var CAP_KNIT = B([
    '........IKKKN......',
    '......IKKKKKKKN....',
    '....IIKKKKKKKKKKN..',
    '...IKKKKKKKKKKKKKN.',
    '..IKKKKKKKKKKN.NNN.',
    '..IKKKKKKKKKKKN....',
    '.IKKKKKKKKKKKKKN...',
    '.NNNNNNNNNNNNNNN...',
    'IIIIIIIIIIIIIIIN...']);
  var POMPOM = B(['.WW.', 'WWWw', 'WWww', '.ww.']);
  var EAR_LONG = B(['......IK', '...IIKKN', 'IIKKNNN.', 'IKNNN...', 'KKN.....', '.N......']);
  var CLUB_ICE = B(['.ii..', 'iiic.', 'iiicc', 'iiicc', 'iiicc', 'iiicc', '.iicc', '.iicc', '.iic.', '.iic.'].concat(rep('..ic.', 7), ['...c.']));
  var FANG1 = B(['W']);
  boss('snow_1', 32, 32, r1_imp, { skin: 'cgG', arm: 'fwd',
    hold: [[CLUB_ICE, 2, 6]],
    front: [[FANG1, 11, 18], [EAR_LONG, 19, 11], [CAP_KNIT, 8, 2, 'FRr'], [POMPOM, 24, 5]], droop: [[24, 5, 4, 4]] });

  /* --- lamp_1 火消し小鬼: 小さな角・火を消す円すいの帽子・長い火消し棒 --- */
  var HAT_CONE = B([
    '......II.......',
    '......IN.......',
    '.....IKKN......',
    '.....IKKN......',
    '....IKKKKN.....',
    '....IKKKKN.....',
    '...IKKKKKKN....',
    '..IKKKKKKKKN...',
    '.IKKKKKKKKKKN..',
    'IIIIIIIIIIIIIN.']);
  var HORN_SL = B(['w.', 'ww', '.g']), HORN_SR = B(['..w', '.wg', 'wwg', 'wg.']);
  var SNUFFER = B(['..ggg', '.gG.g', '.gG.g', 'gGG1g', 'gGG1G'].concat(rep('....g', 20), ['....G']));
  boss('lamp_1', 32, 32, r1_imp, { skin: 'Bbu', cloth: 'tx', arm: 'fwd',
    hold: [[SNUFFER, 1, 3, null, 'ground']],
    front: [[IMP.earS, 21, 12], [HORN_SL, 7, 8], [HORN_SR, 22, 7], [HAT_CONE, 9, 1, 'gG1']], droop: [[14, 1, 5, 3]] });

  /* --- forest_1 どんぐり小鬼: どんぐりの帽子（かさ）・葉っぱのマント・小枝の杖 --- */
  var CAP_ACORN = B([
    '........x........',
    '........xx.......',
    '......IKKKKN.....',
    '....IIKKKKKKKN...',
    '...IKKNKKNKKNKN..',
    '..IKKKKKKKKKKKKN.',
    '..IKNKKNKKNKKNKN.',
    '.IKKKKKKKKKKKKKKN',
    '.IKKNKKNKKNKKNKKN',
    '..NNNNNNNNNNNNNN.']);
  var CAPE_LEAF = B([
    '.IKKKK.....',
    'IKKKKKKK...',
    'IKKKNKKKK..',
    'IKKKKNKKKK.',
    'IKKKKKNKKKN',
    '.IKKKKKNKKN',
    '.IKKKKKKNKN',
    '..IKKKKKKNN',
    '...IKKKKKKN',
    '.....NNNNN.']);
  var EAR_LEAF = B(['.IKK.', 'IKNKK', '.KKNN', '..NN.']);
  var STAFF_TWIG = B(['.E...', 'EEt..', '.et.t', '..tt.'].concat(rep('..t..', 9), ['..x..'], rep('..t..', 11)));
  boss('forest_1', 32, 32, r1_imp, { skin: 'eDd', arm: 'fwd',
    back: [[CAPE_LEAF, 16, 18, 'Ee']],
    hold: [[STAFF_TWIG, 3, 4, null, 'ground']],
    front: [[EAR_LEAF, 21, 12, 'Ee'], [CAP_ACORN, 8, 1, 'Ttx']], droop: [[23, 12, 3, 4]] });

  /* --- flower_1 色ぬすみの小妖精: 細い体・背に羽・色を吸う小さなつぼ（中が桃と黄） --- */
  var ANTENNA = B(['.w.....w..', '..g.....g.', '..g....g..', '...g...g..', '...g..g...']);
  var WING_FAIRY = B([
    '......IIK.',
    '....IKKKKN',
    '...IKKNKKN',
    '..IKKNKKN.',
    '..IKNKKN..',
    '.IKNKKN...',
    '.IKKKN....',
    'IKKNN.....',
    'KNN.......']);
  var WING_FAIRY2 = B(['KKKKK...', '.KKKKKK.', '..KKKKKN', '....NNN.']);
  var POT = B(['..MY...', '.MYM...', '..YM...', '.gggg..', 'gMYMYg.', '.GGGG..', 'GGgGGG1', 'GgGGGG1', 'GgGGGG1', '.GGGG1.']);
  boss('flower_1', 32, 32, r1_imp, { skin: 'wgG', arm: 'fwd', slim: true, ox: 1,
    back: [[WING_FAIRY, 19, 8, 'Aw'], [WING_FAIRY2, 20, 20, 'Aw']],
    front: [[IMP.earS, 21, 12], [ANTENNA, 11, 2], [POT, 2, 15]], droop: [[11, 2, 10, 2]] });

  /* --- wind_1 つむじ小鬼: 足の代わりに小さなつむじ風・頭に羽根飾り --- */
  var WHIRL = B([
    '..WWWWWWWWWW..',
    '.WWWwwwwwWWWWc',
    'WWwwcccWWWWWwc',
    '.cWWWWWWwwwwc.',
    '...wwcccWWWwc.',
    '....WWWWwwcc..',
    '......Wwc.....']);
  var FEATHER = B(['...YY.', '..YYYy', '..YYy.', '.YYy..', '.Yy...', 'Yy....', 'y.....']);
  boss('wind_1', 32, 32, r1_imp, { skin: 'jh', arm: 'fwd', legs: false,
    mid: [[WHIRL, 9, 22, null, 'ground']],
    front: [[IMP.earS, 21, 12], [FEATHER, 16, 1]], droop: [[18, 1, 4, 3]] });

  /* --- water_1 雨ガエルの兵隊長: カエルの頭・葉っぱのかさ・小さな槍 --- */
  var HEAD_FROG = T([
    '..KKKK.....KKKK..',
    '.KPPKKK...KPPKKK.',
    '.K@PKKKKKKK@PKKK.',
    'KKKKKKKKKKKKKKKKK',
    'KKKKKKKKKKKKKKKKK',
    'KNNNNNNNNNNNNKKKK',
    '.KLLLLLLLLLLKKKKK',
    '.KLLLLLLLLLKKKKK.',
    '..KKLLLLLLKKKKK..',
    '....KKKKKKKKK....']);
  var BELLY = B(['.LLLL.', 'LLLLLL', 'LLLLLL', 'LLLLL.', '.LLL..']);
  var UMB_LEAF = B([
    '......IIIIKKKKKK.....',
    '...IIKKKKKKKNKKKKKK..',
    '.IKKKKKKNNNNKKKKKKKN.',
    'IKKKNNNNKKKKKKKKKKKKN',
    '.NNNKKKKKKKKKKKKKNNN.',
    '....NNNNNNNNNNNNN....']);
  var SPEAR = B(['.w.', '.w.', 'wwg', 'wwg'].concat(rep('.t.', 16)));
  boss('water_1', 32, 32, r1_imp, { skin: 'EeD', arm: 'fwd', head: HEAD_FROG, hx: 6, hy: 10,
    back: [[B(rep('D', 15)), 23, 8]],
    mid: [[BELLY, 11, 20]],
    hold: [[SPEAR, 3, 9, null, 'ground']],
    front: [[UMB_LEAF, 7, 2, 'eD']], droop: [[7, 5, 4, 3], [24, 5, 4, 3]] });

  /* --- star_1 星くず泥棒: 頭にバンダナ・星くずの袋をかつぐ（口から星がこぼれる） --- */
  var BANDANA = B([
    '......IKKKKKN......',
    '....IKKKKKKKKKN....',
    '...IKKKKKKKKKKKN...',
    '..IKKKKKKKKKKKKKN.K',
    '..NNNNNNNNNNNNNNNKN',
    '................NKN']);
  var SACK = T([
    '.KK.......',
    'KKKK......',
    '.NN.......',
    '.KKKKKK...',
    'KKKKKKKKK.',
    'KKKKKKKKKK',
    'KKKKKKKKKK',
    'KKKKKKKKKK',
    'KKKKKKKKKK',
    'KKKKKKKKKK',
    'KKKKKKKKKK',
    'KKKKKKKKKK',
    '.KKKKKKKK.'], 2, 2);
  var STAR = B(['.Y.', 'YVY', '.Y.']);
  boss('star_1', 32, 32, r1_imp, { skin: 'Bb', arm: 'fwd', ox: 1,
    back: [[SACK, 19, 13, 'Tt'], [STAR, 24, 12], [STAR, 26, 8]],
    hold: [[STAR, 3, 19]],
    front: [[IMP.earS, 21, 12], [BANDANA, 8, 6, '54']], droop: [[24, 9, 3, 3]] });

  /* --- sand_1 砂ほりモグラ小僧: モグラの頭・ゴーグル・小さなシャベル・大きな手 --- */
  var HEAD_MOLE = T([
    '........KKKKKKK...',
    '......KKKKKKKKKK..',
    '.....KKKKKKKKKKKK.',
    '....KKKKKKKKKKKKK.',
    '....KKKKKKKKKKKKKK',
    '...KKPPKKKPPKKKKKK',
    '..KKK@PKKK@PKKKKKK',
    '.KKKKKKKKKKKKKKKKK',
    'MMKKKKKKKKKKKKKKKK',
    'MmKKKKKKKKKKKKKKK.',
    '..KKWKKKKKKKKKKK..',
    '....KKKKKKKKKK....']);
  var GOGGLES = B(['.BBBB.BBBB....', 'BBCCBBBCCBBBBB', '.BBBB.BBBB....']);
  var SHOVEL = B(['.ggg.'].concat(rep('..g..', 12), ['.ggG.', 'gggGG', 'gggGG', 'gggGG', 'gggGG', '.ggG.', '..G..']));
  var PAW = B(['.MMM', 'MMMm', 'MMMm', '.Mm.']);
  boss('sand_1', 32, 32, r1_imp, { skin: 'xX', arm: 'fwd', head: HEAD_MOLE, hx: 5, hy: 8, ox: 3,
    hold: [[SHOVEL, 3, 9, null, 'ground']],
    front: [[GOGGLES, 9, 10], [PAW, 3, 19]] });

  /* --- moon_1 夜ふかしコウモリ小僧: 大きなコウモリ耳・背に小さなコウモリの羽・牙 --- */
  var EAR_BATL = B(['.I....', '.IK...', 'IKKK..', 'IKNKK.', 'IKNNKK', 'IKNNKK', '.KKNKK', '..KKKK']);
  var EAR_BATR = B(['....IN', '...IKN', '..IKNN', '.IKNKN', 'IKNNKN', 'IKNNKN', 'IKKNKN', '.KKKKN']);
  var WING_BAT = B([
    '....II.',
    '..IIKKI',
    'IIKKHKK',
    'KKKHKKH',
    'KKHKKHK',
    'KKNKKNK',
    'KN.KN.K',
    'N..N...']);
  var FANGS = B(['W...W']);
  boss('moon_1', 32, 32, r1_imp, { skin: '654',
    back: [[WING_BAT, 21, 13, { I: '6', H: '5', K: '3', N: '2' }], [WING_BAT.flip(), 0, 13, { I: '6', H: '5', K: '3', N: '2' }]],
    front: [[FANGS, 11, 18], [EAR_BATL, 8, 1], [EAR_BATR, 17, 1]], droop: [[8, 1, 6, 3], [17, 1, 6, 3]] });

  /* --- harvest_1 りんご泥棒のリス小僧: リスの頭・体より大きなしっぽ・りんごをかかえる --- */
  var HEAD_SQ = T([
    '...K.......K....',
    '..KKK.....KKK...',
    '..KKKKKKKKKKKK..',
    '.KKKKKKKKKKKKKK.',
    '.KKKKKKKKKKKKKKK',
    'KKKKKKKKKKKKKKKK',
    'KKPPKKKPPKKKKKKK',
    'KK@PKKK@PKKKKKKK',
    'KKPPKKKPPKKKKKKK',
    'xKKKKKKKKKKKKKKK',
    '.aaaWWaaaKKKKKK.',
    '..aaaaaaKKKKKK..',
    '....KKKKKKKK....'], 2, 1);
  var TAIL_SQ = T([
    '...KKKKK...',
    '..KKKKKKKK.',
    '.KKKKKKKKKK',
    '.KKKKKKKKKK',
    'KKKK..KKKKK',
    'KKK....KKKK',
    '.KK....KKKK',
    '.......KKKK',
    '......KKKKK',
    '......KKKKK',
    '.....KKKKKK',
    '.....KKKKKK',
    '....KKKKKKK',
    '....KKKKKKK',
    '....KKKKKK.',
    '...KKKKKKK.',
    '...KKKKKKK.',
    '...KKKKKK..',
    '..KKKKKKK..',
    '..KKKKKK...',
    '.KKKKKK....',
    '.KKKKK.....',
    'KKKKK......',
    'KKKK.......'], 2, 2);
  var APPLE = B(['...xe.', '.RRxRR', 'RRRRRr', 'RRRRRr', 'RRRRrr', '.RRrr.']);
  boss('harvest_1', 32, 32, r1_imp, { skin: 'Oox', arm: 'hug', ox: -1, head: HEAD_SQ, hx: 7, hy: 7,
    back: [[TAIL_SQ, 20, 3, 'af']],
    front: [[APPLE, 5, 19]], droop: [[20, 3, 11, 4]] });

  /* --- castle_1 いたずらガーゴイル: 石像。小さな角と羽・とがったしっぽ・ひびに苔 --- */
  var HORNS_G = B(['.I..........I.', '.IK........IKN', '..KK......IKN.', '..KKN.....KKN.']);
  var TAIL_G = B(['......I..', '.....IKN.', '....IKKKN', '......K..', '......K..', '.....KN..', '..KKKKN..', 'KKNN.....']);
  var CRACK = B(['1....', '.1...', '.1D..', '..1..', '..D1.']);
  boss('castle_1', 32, 32, r1_imp, { skin: 'gG1', cloth: 'gG', head: T(IMP_HEAD, 5, 1), lid: '1',
    back: [[WING_BAT, 21, 10], [TAIL_G, 19, 18]],
    front: [[FANG1, 11, 18], [IMP.earS, 21, 12], [HORNS_G, 9, 4], [CRACK, 17, 9], [B(['1.', 'D1', '.1']), 14, 21]], droop: [[25, 10, 3, 3]] });

  /* --- dragon_1 火の粉の小鬼: 髪が炎・ほっぺにすす --- */
  var FLAME = B([
    '..........o.......',
    '.....o...oO.......',
    '.....oO..OOo..o...',
    '..o..OOo.OOOo.Oo..',
    '..Oo.OYOoOYOO.OOo.',
    '.oOOoOYYOOYYOoOOo.',
    '.oOYOOYYYOYYYOOYOo',
    '.OOYYOYYYYYYYYOYOo',
    '.OYYYYYYYYYYYYYYOo',
    '..OYYYVYYYYVYYYOo.']);
  var SOOT = B(['11....11', '.1.....1']);
  boss('dragon_1', 32, 32, r1_imp, { skin: 'G1', rim: '6', arm: 'fwd',
    front: [[IMP.earS, 21, 12], [SOOT, 9, 16], [FLAME, 7, 1]], droop: [[7, 1, 18, 3]] });

  /* ================= 役2 けもの（48×32）: 横向きの4本足、頭が左 =================
     o: fur・rim＝毛の色 / ld＝光の深さ / body:[板,x,y]・legY（この行から下が足。奥の足を影の色で足す）・far（奥の足のずれ）/ tail:[板,x,y,色]・swing:[dx,dy] /
        back＝背中の物 / rise:[x0,x1,y]（息で1ドット上がる背中）/ head:[板,x,y]・face＝頭に付く物 / ears・earsB（奥）と earsHit・earsHitB（伏せた耳）/ under＝地面の物 */
  function farLegs(g, b, legY, dx, m) {
    for (var j = legY - b[2]; j < b[0].h; j++) for (var i = 0; i < b[0].w; i++) if (b[0].a[j * b[0].w + i] !== '.') g.px(b[1] + i + dx, b[2] + j - 1, m.N);
  }
  function rise(g, x0, x1, y) {                                                  // x0〜x1 の列だけ、y 行から上を1ドット上げる
    for (var x = x0; x <= x1; x++) for (var j = 0; j < y; j++) g.a[j * g.w + x] = g.a[(j + 1) * g.w + x];
    return g;
  }
  function quad(o, pose) {
    var g = new G(48, 32), eyes = [], m = col(o.fur, o.rim), hit = pose === 2, hy = hit ? (o.nod == null ? 2 : o.nod) : 0, hx = hit ? (o.nodx || 0) : 0;
    var b = o.body, t = o.tail, sw = pose === 1 ? (o.swing || [0, -1]) : [0, 0], ld = o.ld || 2;
    parts(g, o.under, m, 0, 0);
    if (o.far) farLegs(g, b, o.legY, o.far, m);
    if (t) stamp(g, t[0], t[1] + sw[0], t[2] + sw[1], t[3] ? col(t[3]) : m);
    stamp(g, tone(b[0].clone(), ld, o.sd == null ? 2 : o.sd), b[1], b[2], m);
    parts(g, o.back, m, 0, 0);
    if (pose === 1 && o.rise) rise(g, o.rise[0], o.rise[1], o.rise[2]);
    parts(g, hit ? o.earsHitB : o.earsB, m, hx, hy);
    stamp(g, tone(o.head[0].clone(), ld, 1), o.head[1] + hx, o.head[2] + hy, m, eyes);
    parts(g, o.face, m, hx, hy);
    parts(g, hit ? o.earsHit : o.ears, m, hx, hy);
    parts(g, o.front, m, 0, 0);
    return { g: g, eyes: eyes };
  }
  function r2_beast(o, pose) { return quad(o, pose); }                           // 4本足・ふつう
  function r2_low(o, pose) { return quad(merge({ nod: 1, swing: [0, 1] }, o), pose); }   // 低く長い

  var BODY = {
    canine: B([                  // オオカミ・犬。置く所 (10,9)
      '...KKKKKK.......................',
      '..KKKKKKKKKKKKKKKKKKKKKKKK......',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKKK....',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKKKK...',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKK..',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKK..',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK.',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK.',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKKKKKK.',
      '..KKKKKKKKKKKKKKKKKK.KKKKKKKKKK.',
      '...KKKKKKKKKKKKK......KKKKKKKKK.',
      '....KKKKKK.............KKKKKKK..',
      '....KKKKK...............KKKKKK..',
      '.....KKKK................KKKKK..',
      '.....KKKK.................KKKK..',
      '.....KKKK.................KKK...',
      '.....KKKK................KKK....',
      '.....KKKK................KKK....',
      '....KKKKK...............KKKK....',
      '....KKKKK...............KKKK....']),
    fox: B([                     // 細い体。置く所 (13,13)
      '...KKKKK...................',
      '..KKKKKKKKKKKKKKKKKKKK.....',
      '.KKKKKKKKKKKKKKKKKKKKKKK...',
      'KKKKKKKKKKKKKKKKKKKKKKKKK..',
      'KKKKKKKKKKKKKKKKKKKKKKKKKK.',
      'KKKKKKKKKKKKKKKKKKKKKKKKKK.',
      '.KKKKKKKKKKKKKKKKKKKKKKKKK.',
      '..KKKKKKKKKKKKKK..KKKKKKKK.',
      '...KKKKKK..........KKKKKK..',
      '...KKKK.............KKKKK..',
      '....KKK..............KKKK..',
      '....KKK...............KKK..',
      '....KKK..............KKK...',
      '....KKK..............KKK...',
      '...KKKK.............KKKK...',
      '...KKKK.............KKKK...']),
    hoof: B([                    // ヤギ。置く所 (12,10)
      '...KKKKKKKKKKKKKKKKKKKKK....',
      '..KKKKKKKKKKKKKKKKKKKKKKKK..',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKK.',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKK.',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKK.',
      '..KKKKKKKKKKKKKKKKKKKKKKKKK.',
      '...KKKK.K.K.K.K.K.K...KKKKK.',
      '...KKK.................KKK..',
      '...KKK.................KKK..',
      '...KKK.................KKK..',
      '...KKK.................KKK..',
      '...KKK.................KKK..',
      '...KKK.................KKK..',
      '...GGG.................GGG..',
      '..GGGG................GGGG..']),
    deer: B([                    // 細い脚。置く所 (13,12)
      '....KKKKKKKKKKKKKKKKKKK.....',
      '..KKKKKKKKKKKKKKKKKKKKKKKK..',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKK.',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKKK',
      '..KKKKKKKKKKKKKKKKKKKKKKKKKK',
      '...KKKKKKKKKKK.....KKKKKKKK.',
      '...KKKK..............KKKKKK.',
      '...KKK................KKKKK.',
      '....KK.................KKKK.',
      '....KK..................KKK.',
      '....KK..................KK..',
      '....KK..................KK..',
      '....KK..................KK..',
      '...KKK.................KKK..']),
    stout: B([                   // イノシシ・水牛。置く所 (8,8)
      '......KKKKKKKKKK.................',
      '....KKKKKKKKKKKKKKKKKK...........',
      '...KKKKKKKKKKKKKKKKKKKKKKK.......',
      '..KKKKKKKKKKKKKKKKKKKKKKKKKK.....',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKKKK....',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKKKKK...',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKK...',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK..',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK..',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK..',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK..',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK..',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKKKKKK..',
      '..KKKKKKKKKKKKKKKKKKKKKKKKKKKK...',
      '...KKKKKKKKKKKKKKKKKKKKKKKKKK....',
      '....KKKKK...............KKKKK....',
      '....KKKK.................KKKK....',
      '....KKKK.................KKKK....',
      '....KKKK.................KKKK....',
      '...NNNNN...............NNNNN.....',
      '...NNNNN...............NNNNN.....']),
    rabbit: B([                  // 置く所 (11,9)
      '..........KKKKKKKKKK...........',
      '.......KKKKKKKKKKKKKKKK........',
      '.....KKKKKKKKKKKKKKKKKKKK......',
      '...KKKKKKKKKKKKKKKKKKKKKKKK....',
      '..KKKKKKKKKKKKKKKKKKKKKKKKKK...',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKKKK..',
      '.KKKKKKKKKKKKKKKKKKNNNNKKKKKK..',
      'KKKKKKKKKKKKKKKKKNNKKKKNNKKKKK.',
      'KKKKKKKKKKKKKKKKNKKKKKKKKKKKKK.',
      'KKKKKKKKKKKKKKKNKKKKKKKKKKKKKK.',
      'KKKKKKKKKKKKKKKNKKKKKKKKKKKKKK.',
      '.KKKKKKKKKKKKKNKKKKKKKKKKKKKKK.',
      '.KKKKKKKKKKKKKNKKKKKKKKKKKKKKK.',
      '..KKKKKKKKKKKKNKKKKKKKKKKKKKKK.',
      '..KKKKK.KKKKKKNKKKKKKKKKKKKKK..',
      '..KKKK...KKKKNKKKKKKKKKKKKKKK..',
      '..KKKK.....KKNKKKKKKKKKKKKKK...',
      '..KKKK......NKKKKKKKKKKKKK.....',
      '.KKKKK...KKKKKKKKKKKKKKKKK.....',
      '.KKKKK...KKKKKKKKKKKKKKKK......']),
    rat: B([                     // ぽってり。置く所 (9,9)
      '............KKKKKKKKKKK.........',
      '.........KKKKKKKKKKKKKKKK.......',
      '.......KKKKKKKKKKKKKKKKKKKK.....',
      '.....KKKKKKKKKKKKKKKKKKKKKKK....',
      '....KKKKKKKKKKKKKKKKKKKKKKKKK...',
      '...KKKKKKKKKKKKKKKKKKKKKKKKKKK..',
      '..KKKKKKKKKKKKKKKKKKKKKKKKKKKKK.',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKKKKKK.',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKKKKKK.',
      '..KKKKKKKKKKKKKKKKKKKKKKKKKKKK..',
      '...KKKKKKKKKKKKKKKKKKKKKKKKKK...',
      '....MMMM.............MMMMM......',
      '...MMMMm............MMMMMm......']),
    panther: B([                 // 低く構える。置く所 (8,11)
      '.......KKKKKK.....................',
      '.....KKKKKKKKKK.........KKKKKK....',
      '....KKKKKKKKKKKKKKKKKKKKKKKKKKKK..',
      '...KKKKKKKKKKKKKKKKKKKKKKKKKKKKKK.',
      '..KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK.',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      '.KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      '..KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      '...KKKKKKKKKKKKKKKKKKKKKKKKKKKKKK.',
      '....KKKKKKK.KKKKKKKKK.KKKKKKKKKK..',
      '....KKKKKK.............KKKKKKKK...',
      '...KKKKKK...............KKKKKKK...',
      '...KKKKK.................KKKKKK...',
      '..KKKKK...................KKKKK...',
      '..KKKK....................KKKK....',
      '.KKKKK..................KKKKKK....',
      '.KKKKK..................KKKKKK....']),
    lizard: B([                  // トカゲ（しっぽまで）。置く所 (10,15)
      '..................................KK',
      '.................................KKK',
      '.........KKKKKKKKKK.............KKK.',
      '.....KKKKKKKKKKKKKKKKKK........KKK..',
      '...KKKKKKKKKKKKKKKKKKKKKKK....KKKK..',
      '..KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK...',
      '..KKKKKKKKKKKKKKKKKKKKKKKKKKKKKK....',
      '..KKKKKKKKKKKKKKKKKKKKKKKKKKKK......',
      '...KKKKKKKKKKKKKKKKKKKKKKK..........',
      '....KKKKKKKKKKKKKKKKKKK.............',
      '....KKKK.........KKKK...............',
      '...KKKK.........KKKK................',
      '.KKKKK........KKKKK.................',
      '.KKKKK........KKKKK.................'])
  };

  /* --- snow_2 凍て牙のオオカミ: 背中に氷のトゲ3本・太いしっぽ・牙 --- */
  var HEAD_WOLF = B([
    '.........KKKK..',
    '.......KKKKKKK.',
    '.....KKKPPKKKKK',
    '...KKKKK@PKKKKK',
    'GKKKKKKKKKKKKKK',
    'KKKKKKKKKKKKKKK',
    '.NWNNWNNKKKKKKK',
    '..KKKKKKKKKKKK.',
    '....KKKKKKKKK..']);
  var EAR_WOLF = B(['..I..', '.IKN.', '.IKN.', 'IKGKN', 'IKGKN', 'IKKKN']), EAR_BACK = B(['IIKK...', 'KKGGKKN', '.NNNNN.']);
  var TAIL_THICK = T(['KKK.......', 'KKKKK.....', '.KKKKKK...', '..KKKKKK..', '...KKKKKK.', '....KKKKKK', '.....KKKKK', '......KKKK', '.......KK.'], 2, 1);
  var SPIKE_ICE = B(['.i.', '.ic', 'iic', 'iic', 'iic']);
  boss('snow_2', 48, 32, r2_beast, { fur: 'Wwg', body: [BODY.canine, 10, 9], legY: 20, far: 3, rise: [17, 36, 12],
    tail: [TAIL_THICK, 36, 10], back: [[SPIKE_ICE, 18, 5], [SPIKE_ICE, 24, 5], [SPIKE_ICE, 30, 5]],
    head: [HEAD_WOLF, 2, 6], earsB: [[EAR_WOLF, 9, 2]], ears: [[EAR_WOLF, 12, 1]], earsHit: [[EAR_BACK, 12, 4]] });

  /* --- lamp_2 夕闇の黒ヒョウ: 低く構える・長いしっぽ・背に琥珀の斑点・ひげ --- */
  var HEAD_PANTHER = B([
    '.......KKKKKKK.',
    '.....KKKKKKKKKK',
    '....KKKKKKKKKKK',
    '...KKKPPKKKKKKK',
    '..KKKK@PKKKKKKK',
    '.KKKKKKKKKKKKKK',
    'GKKwKKKKKKKKKKK',
    'KKKKwKKKKKKKKKK',
    '.NNNNWNKKKKKKK.',
    '...KKKKKKKKKK..']);
  var EAR_ROUND = B(['.IH.', 'IHKN', 'IKKN']);
  var TAIL_LONG = B(['......III.', '.....IK.KN', '.....I..KN', '........KN', '.......IKN', '......IKN.', '.....IKN..', '....IKN...', '...IKN....', '.IIKN.....', 'IKKN......', 'KN........']);
  var SPOTS = B(['yy...yy....yy....yy..', '...........y.....y...', '..yy....yy....yy.....', '..y..........y.......', '......yy........yy...']);
  boss('lamp_2', 48, 32, r2_low, { fur: '543', rim: '6', ld: 3, sd: 1, body: [BODY.panther, 8, 11], legY: 22, far: 3, rise: [20, 31, 14],
    tail: [TAIL_LONG, 36, 3], back: [[SPOTS, 15, 14]],
    head: [HEAD_PANTHER, 1, 11], earsB: [[EAR_ROUND, 8, 9]], ears: [[EAR_ROUND, 12, 9]], earsHit: [[B(['IHKK', '.NNN']), 12, 10]] });

  /* --- forest_2 苔むしイノシシ: ずんぐり・牙・背中に苔と草 --- */
  var HEAD_BOAR = B([
    '........KKKKKKK',
    '......KKKKKKKKK',
    '....KKKKKKKKKKK',
    '...KKKKPPKKKKKK',
    '..KKKKK@PKKKKKK',
    '.KKKKKKKKKKKKKK',
    'KKWKKKKKKKKKKKK',
    'NKKWKKKKKKKKKKK',
    'NKKWKKKKKKKKKK.',
    '.KKKKKKKKKKKK..',
    '..KKKKKKKKKK...']);
  var MOSS = T([
    '....K.....K........K.....',
    '...KK..K..KK...K...KK....',
    '..KKKKKKKKKKKKKKKKKKKKK..',
    '.KKKKKKKKKKKKKKKKKKKKKKKK.',
    'KKKKKKKKKKKKKKKKKKKKKKKKKK',
    'K.KKK.KK.KKKK.KKK.KK.KKK.K']);
  var TAIL_CURL = B(['.IN', 'I.K', '..K', '.KN', 'KN.']);
  boss('forest_2', 48, 32, r2_beast, { fur: 'txX', body: [BODY.stout, 8, 8], legY: 23, far: 3, rise: [16, 34, 12],
    tail: [TAIL_CURL, 38, 11], back: [[MOSS, 11, 5, 'EeD']],
    head: [HEAD_BOAR, 1, 12], ears: [[B(['.IN', 'IKN', 'KKN']), 11, 9]], earsHit: [[B(['IKK', '.NN']), 12, 11]] });

  /* --- flower_2 いばら角ウサギ: 長い耳・頭にいばらの角・大きな後ろ足 --- */
  var HEAD_RABBIT = B([
    '...KKKKKKK..',
    '..KKKKKKKKK.',
    '.KKKPPKKKKKK',
    '.KKK@PKKKKKK',
    'KKKKPPKKKKKK',
    'GKKKKKKKKKKK',
    'KKKKKKKKKKKK',
    '.KGGKKKKKKK.',
    '..KKKKKKKK..']);
  var EAR_RABBIT = B(['.IK.', 'IKKN', 'IKKN', 'IGKN', 'IGKN', 'IGKN', 'IGKN', 'IKKN', '.KKN']);
  var EAR_RABBIT_FLAT = B(['.IIIIIIII.', 'IKGGGGGKKN', '.NNNNNNNN.']);
  var HORN_THORN = B(['.eD...', '.eDD..', 'eeDD..', '..eDD.', '..eDDe', '.eeDD.', '...eDD', '...eDD']);
  var TAIL_PUFF = T(['.KK.', 'KKKK', 'KKKK', '.KK.']);
  boss('flower_2', 48, 32, r2_beast, { fur: 'wgG', body: [BODY.rabbit, 11, 9], rise: [22, 38, 13], swing: [0, -1],
    tail: [TAIL_PUFF, 39, 19],
    head: [HEAD_RABBIT, 3, 8], face: [[HORN_THORN, 2, 1]], earsB: [[EAR_RABBIT, 8, 1]], ears: [[EAR_RABBIT, 11, 1]],
    earsHit: [[EAR_RABBIT_FLAT, 10, 6]] });

  /* --- wind_2 高原のあばれヤギ: くるっと巻いた大角・あごひげ・首に風鈴 --- */
  var HEAD_GOAT = B([
    '......KKKKKK.',
    '....KKKKKKKKK',
    '...KKPPKKKKKK',
    '..KKK@PKKKKKK',
    '.KKKKKKKKKKKK',
    'GKKKKKKKKKKKK',
    'KKKKKKKKKKKK.',
    '.GGGKKKKKKKK.',
    '..KKKKKKKKK..',
    '..KKK.KKKK...',
    '..KK.........',
    '...K.........']);
  var HORN_CURL = T([
    '..KKKKK..',
    '.KKKNKKK.',
    'KKKK.KNKK',
    'KKK...KKK',
    '.K....KNK',
    '.....KKKK',
    '...KKNKK.',
    '...KKKK..']);
  var BELL = B(['.C.', 'CCB', 'CCB', '.b.']);
  boss('wind_2', 48, 32, r2_beast, { fur: 'Wwg', body: [BODY.hoof, 12, 10], legY: 20, far: 3, rise: [18, 37, 12],
    tail: [B(['.IN', 'IKN', 'KN.']), 38, 8], back: [[BELL, 12, 19]],
    head: [HEAD_GOAT, 3, 6], face: [[HORN_CURL, 9, 2, 'aft']], ears: [[B(['IKK', '.NN']), 14, 11]], earsHit: [[B(['.I', '.K', '.N']), 15, 11]] });

  /* --- water_2 雨雲の水牛: 太い体・横に大きく反った角・背中に小さな雨雲・足元に水たまり --- */
  var HEAD_BUFFALO = B([
    '......KKKKKKKKKK',
    '....KKKKKKKKKKKK',
    '...KKKKKKKKKKKKK',
    '..KKKPPKKKKKKKKK',
    '..KKK@PKKKKKKKKK',
    '.KKKKKKKKKKKKKKK',
    '.KKKKKKKKKKKKKKK',
    'KKKKKKKKKKKKKKK.',
    'GKKGKKKKKKKKKK..',
    'KKKKKKKKKKKKK...',
    '.NNNNNNKKKKK....',
    '..KKKKKKKK......']);
  var HORN_BUF = T([
    'K...............K',
    'KK.............KK',
    'KKK...........KKK',
    '.KKKK.......KKKK.',
    '..KKKKKK.KKKKKK..',
    '....KKKKKKKKK....'], 1, 1);
  var CLOUD = B([
    '....www......',
    '..wwwwwww.ww.',
    '.wwwwwwwwwwww',
    'wwwwwwwwwwwwg',
    '.ggggggggggg.',
    '..C...C...C..',
    '..C...C...C..']);
  var PUDDLE = B(['..CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC..', 'CBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB']);
  boss('water_2', 48, 32, r2_beast, { fur: '543', rim: '6', ld: 3, sd: 1, body: [BODY.stout, 8, 8], legY: 23, far: 3, rise: [18, 34, 12],
    under: [[PUDDLE, 6, 27]], tail: [B(['IN..', '.KN.', '.KN.', '.KN.', '..KN', '.KKN', '..N.']), 38, 11], back: [[CLOUD, 23, 2]],
    head: [HEAD_BUFFALO, 1, 11], face: [[HORN_BUF, 3, 6, 'wgG']], ears: [[B(['IKK', 'KKN']), 15, 13]], earsHit: [[B(['.I', 'KK', 'KN']), 16, 14]] });

  /* --- sand_2 砂ギツネ: とても大きな耳・ふさふさのしっぽ（先が砂煙） --- */
  var HEAD_FOX = B([
    '........KKKKK.',
    '......KKKKKKKK',
    '.....KKPPKKKKK',
    '...KKKK@PKKKKK',
    'XKKKKKKKKKKKKK',
    '.KKKKKKKKKKKKK',
    '...NNNKKKKKKK.',
    '......KKKKKK..']);
  var EAR_FOX = B(['..IN..', '..IKN.', '.IKsN.', '.IssKN', '.IssKN', 'IKssKN', 'IKssKN', 'IKKsKN', 'IKKKKN']);
  var TAIL_FOX = T([
    '....KKK.....',
    '...KKKKKK...',
    '..KKKKKKKK..',
    '..KKKKKKKKK.',
    '.KKKKKKKKKK.',
    '.KKKKKKKKKK.',
    'KKKKKKKKKK..',
    'KKKKKKKKK...',
    'KKKKKKKK....',
    '.KKKKKK.....',
    '..KKK.......'], 2, 2);
  var DUST = B(['.aa...', 'aaaa..', '.aa.aa', '....aa']);
  boss('sand_2', 48, 32, r2_beast, { fur: 'aft', body: [BODY.fox, 13, 13], legY: 21, far: 2, rise: [20, 36, 16],
    tail: [TAIL_FOX, 34, 8], back: [[DUST, 40, 3]],
    head: [HEAD_FOX, 3, 10], earsB: [[EAR_FOX, 8, 3]], ears: [[EAR_FOX, 12, 2]], earsHit: [[B(['IIIIIIII.', 'KKsssssKN', '.NNNNNNN.']), 12, 9]] });

  /* --- moon_2 銀角の夜ジカ: 銀の枝角に小さな水晶・細い脚 --- */
  var HEAD_DEER = B([
    '......KKKKK......',
    '....KKKKKKKK.....',
    '...KKPPKKKKKK....',
    '.KKKK@PKKKKKKK...',
    'GKKKKKKKKKKKKK...',
    'KKKKKKKKKKKKKKK..',
    '.KKKKKKKKKKKKKK..',
    '...KKK.KKKKKKKKK.',
    '.......KKKKKKKKK.',
    '........KKKKKKKKK',
    '........KKKKKKKKK',
    '.........KKKKKKKK',
    '.........KKKKKKKK']);
  var ANTLER = B([
    '.C.....C.....',
    '.W..C..W...C.',
    '.WW.W..WW..W.',
    '..WWW...WWWW.',
    '...Ww....Ww..',
    '....Ww..Ww...']);
  boss('moon_2', 48, 32, r2_beast, { fur: '543', rim: '6', ld: 3, sd: 1, body: [BODY.deer, 13, 12], legY: 21, far: 2, rise: [22, 38, 14],
    tail: [B(['IN', 'KN', 'N.']), 40, 12],
    head: [HEAD_DEER, 2, 6], face: [[ANTLER, 5, 1]], ears: [[B(['.IHK', 'IHKN', '.NN.']), 12, 6]], earsHit: [[B(['IHKK', '.NNN']), 12, 9]] });

  /* --- harvest_2 穀物食いの大ネズミ: ぽってり太い体・ほおに麦の穂・長いしっぽ --- */
  var HEAD_RAT = B([
    '......KKKKKKK.',
    '....KKKKKKKKKK',
    '...KKKPPKKKKKK',
    '..KKKK@PKKKKKK',
    '.KKKKKKKKKKKKK',
    'MKKKKKKKKKKKKK',
    '.KKWKKKKKKKKKK',
    '..KKKKKKKKKKK.',
    '....KKKKKKKK..']);
  var EAR_RAT = B(['.IKK.', 'IMMKN', 'IMMKN', '.KKN.']);
  var TAIL_RAT = B(['.....MM', '....MM.', '....M..', '....M..', '....Mm.', '.....Mm', '......M', '......M', '.....Mm', '..MMMm.', 'MMmm...']);
  var WHEAT = B(['a....', 'af...', '.afa.', '.aaf.', '..afa', '..aaf', '...f.', '....f']);
  boss('harvest_2', 48, 32, r2_beast, { fur: 'gG1', ld: 3, body: [BODY.rat, 9, 9], rise: [18, 36, 14], swing: [-1, 0],
    tail: [TAIL_RAT, 39, 16],
    head: [HEAD_RAT, 1, 15], face: [[WHEAT, 1, 13]], ears: [[EAR_RAT, 11, 12]], earsHit: [[B(['IKKK', 'KMMN', '.NN.']), 12, 14]] });

  /* --- castle_2 古城の番犬: 立った耳・とげの首輪 --- */
  var HEAD_DOG = B([
    '.......KKKKKKK.',
    '......KKKKKKKKK',
    '.....KKPPKKKKKK',
    '..KKKKK@PKKKKKK',
    'GKKKKKKKKKKKKKK',
    'KKKKKKKKKKKKKKK',
    'KKKKKKKKKKKKKKK',
    '.NNNWNNNNKKKKKK',
    '..KKKKKKKKKKKK.',
    '...KKKKKKKKKK..']);
  var EAR_DOG = B(['.I.', '.IN', 'IHN', 'IHN', 'IHN', 'IKN']);
  var COLLAR = B(['.w.', '.w.', 'gG.', 'wG.', 'gG.', 'gG.', 'wG.', 'gG.', 'gG.', 'wG.', 'gG.', '.w.']);
  boss('castle_2', 48, 32, r2_beast, { fur: '543', rim: '6', ld: 3, sd: 1, body: [BODY.canine, 10, 9], legY: 20, far: 3, rise: [20, 36, 12],
    tail: [B(['..IN', '.IKN', '.IKN', 'IKN.', 'IKN.', 'KN..']), 38, 6], back: [[COLLAR, 17, 7]],
    head: [HEAD_DOG, 2, 6], earsB: [[EAR_DOG, 10, 2]], ears: [[EAR_DOG, 13, 1]], earsHit: [[B(['IHKKK.', '.NNNNN']), 13, 5]] });

  /* --- dragon_2 溶岩サラマンダー: トカゲ・背中の割れ目が溶岩色に光る --- */
  var HEAD_LIZARD = B([
    '......KKKKKK..',
    '....KKKKKKKKK.',
    '..KKKKPPKKKKKK',
    '.KKKKK@PKKKKKK',
    'KKKKKKKKKKKKKK',
    'KKKKKKKKKKKKKK',
    '.NNNNNNNNKKKKK',
    '..KKKKKKKKKKK.']);
  var LAVA = B([
    '....O.....O......O.....',
    '...OYO...OYO....OYO....',
    '.oOYo.oOOYo.oOOOYo.oOo.',
    '..o.....o......o.......']);
  boss('dragon_2', 48, 32, r2_low, { fur: 'G1', rim: '6', sd: 1, body: [BODY.lizard, 10, 15], legY: 25, far: 3, rise: [18, 32, 19],
    back: [[LAVA, 15, 16]],
    head: [HEAD_LIZARD, 1, 16] });

  /* --- star_2 くろヒレの大ザメ（r2_fish）: 波から飛び出す大ザメ・足元に白い波 --- */
  function r2_fish(o, pose) {
    var g = new G(48, 32), eyes = [], m = col(o.fur, o.rim), dy = pose === 1 ? -1 : pose === 2 ? 2 : 0;
    if (o.tail) stamp(g, o.tail[0], o.tail[1] + (pose === 1 ? 1 : 0), o.tail[2] + dy, m);
    stamp(g, o.body[0], o.body[1], o.body[2] + dy, m, eyes);
    parts(g, o.front, m, 0, 0);
    return { g: g, eyes: eyes };
  }
  var SHARK = T([
    '............................K.................',
    '..........................KKK.................',
    '.........................KKKK.................',
    '.............KKKKKKKK...KKKKK.................',
    '.........KKKKKKKKKKKKKKKKKKKKK................',
    '......KKKKKKKKKKKKKKKKKKKKKKKKKK..............',
    '....KKKKKKKKKKKKKKKKKKKKKKKKKKKKKK............',
    '..KKKKKKKPPKKKKKKKKKKKKKKKKKKKKKKKKK..........',
    '.KKKKKKKK@PKKKK3K3K3KKKKKKKKKKKKKKKKK.........',
    'KKKKKKKKKKKKKKK3K3K3KKKKKKKKKKKKKKKKKKK.......',
    '.wwwwwwwwwwKKKK3K3K3KKKKKKKKKKKKKKKKKKKK......',
    '..1W1W1W1wwwwKKKKKKKKKKKKKKKKKKKKKKKKKKKK.....',
    '...11111111wwwwwwKKKKKKKKKKKKKKKKKKKKKKKKK....',
    '....W1W1W1wwwwwwwwwwwKKKKKKKKKKKKKKKKKKKKKK...',
    '.....wwwwwwwwwwwwwwwwwwwwKKKKKKKKKKKKKKKKKKK..',
    '.......wwwwwwwwwwwwwwwwwwwwwKKKKKKKKKKKKKKKK..',
    '..........wwwwwwwwwwwwwwwwwwwwwKKKKKKKKKKKKKK.',
    '.............wwwwwKKKKwwwwwwwwwwwKKKKKKKKKKKK.',
    '................wwKKKKKwwwwwwwwwwwwKKKKKKKKKK.',
    '..................KKKKKKwwwwwwwwwwwwwKKKKKKKK.',
    '...................KKKKK..wwwwwwwwwwwwKKKKKKK.',
    '....................KKK.....wwwwwwwwwwwKKKKKK.',
    '..............................wwwwwwwwwwKKKKK.',
    '................................wwwwwwwwwKKKK.'], 3, 1);
  var FIN_TAIL = T(['......KK', '....KKKK', '...KKKKK', '..KKKKK.', '.KKKKK..', '.KKKK...', 'KKKK....', 'KKKK....', 'KKKK....', 'KKKK....']);
  var WAVES = B([
    '.....W.......WW..........W..........WW.....',
    '...WWWW....WWWWWW....WWWWWW......WWWWWW..W.',
    '.WWWCCWWWWWWCCCCWWWWWWCCCCWWWWWWWWCCCCWWWWW',
    'WCCCCCCCWWCCCCCCCCWWCCCCCCCCWWWCCCCCCCCCWCC',
    'CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC',
    'CCCCBBBCCCCCCCBBBBCCCCCCCBBBCCCCCCBBBBCCCCC',
    'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB']);
  boss('star_2', 48, 32, r2_fish, { fur: '543', rim: '6', body: [SHARK, 1, 2], tail: [FIN_TAIL, 38, 10], front: [[WAVES, 3, 22]] });

  /* ================= 役3 大型 r3_giant（48×48）: 3頭身の大きな人型。肩幅が広く、手に大きな持ち物 =================
     o: skin・rim＝肌 / torso・legs・arm・hand＝その部位の色（無ければ肌）/ head:[板,x,y,色] / hold:true＝手前の腕を前に出して物を持つ / long:true＝長い腕 /
        back＝背負う物 / legsP＝足に付く物 / body＝胴に付く物 / item＝手に持つ物 / arms＝腕・肩に付く物 / front＝頭に付く物。x は体の左はし（ox）から */
  var GIANT = {
    head: T([                    // 16×14。置く所 (12,3)
      '.....KKKKKKK....',
      '...KKKKKKKKKKK..',
      '..KKKKKKKKKKKKK.',
      '.KKKKKKKKKKKKKK.',
      '.KKKKKKKKKKKKKKK',
      'KNNNNKKNNNNKKKKK',
      'KKPPKKKKPPKKKKKK',
      'KK@PKKKK@PKKKKKK',
      'KKPPKKKKPPKKKKKK',
      'NKKKKKKKKKKKKKKK',
      'KKWKKKKWKKKKKKKK',
      'KNNNNNNNNKKKKKKK',
      '.KKKKKKKKKKKKKK.',
      '...KKKKKKKKKK...'], 2, 2),
    torso: T([                   // 置く所 (9,16)
      '.......KKKKKKKKKKKKK.......',
      '....KKKKKKKKKKKKKKKKKKK....',
      '..KKKKKKKKKKKKKKKKKKKKKKK..',
      '.KKKKKKKKKKKKKKKKKKKKKKKKK.',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKK',
      '.KKKKKKKKKKKKKKKKKKKKKKKKK.',
      '.KKKKKKKKKKKKKKKKKKKKKKKKK.',
      '..KKKKKKKKKKKKKKKKKKKKKKK..',
      '..KKKKKKKKKKKKKKKKKKKKKKK..',
      '...KKKKKKKKKKKKKKKKKKKKK...',
      '...KKKKKKKKKKKKKKKKKKKKK...',
      '...KKKKKKKKKKKKKKKKKKKKK...',
      '...KKKKKKKKKKKKKKKKKKKKK...',
      '...KKKKKKKKKKKKKKKKKKKKK...',
      '...KKKKKKKKKKKKKKKKKKKKK...',
      '....KKKKKKKKKKKKKKKKKKK....'], 2, 2),
    leg: T([                     // 置く所 (12,33) と (23,33)
      '..KKKKKKKK',
      '..KKKKKKKK',
      '..KKKKKKKK',
      '..KKKKKKKK',
      '..KKKKKKKK',
      '..KKKKKKKK',
      '..KKKKKKK.',
      '..KKKKKKK.',
      '..KKKKKKK.',
      '.KKKKKKKK.',
      'KKKKKKKKKK',
      'KKKKKKKKKK'], 2, 2),
    armF: T([                    // 手前の腕（下げる）。置く所 (4,17)。U＝こぶし（13行目から）
      '...KKKKKK.',
      '..KKKKKKKK',
      '.KKKKKKKKK',
      '.KKKKKKKKK',
      '.KKKKKKKKK',
      '.KKKKKKKK.',
      '.KKKKKKKK.',
      '.KKKKKKK..',
      '.KKKKKKK..',
      'KKKKKKKK..',
      'KKKKKKK...',
      'KKKKKKK...',
      'KKKKKKK...',
      'UUUUUUUU..',
      'UUUUUUUU..',
      'UUUUUUUU..',
      'UUUUUUUU..',
      '.UUUUUU...'], 2, 2),
    armH: T([                    // 手前の腕（前に出して持つ）。置く所 (1,17)。こぶしは 7行目から左の5列
      '......KKKKKK.',
      '.....KKKKKKKK',
      '....KKKKKKKKK',
      '....KKKKKKKKK',
      '....KKKKKKKKK',
      '...KKKKKKKKK.',
      '..KKKKKKKKKK.',
      'UUUUUKKKKKK..',
      'UUUUUKKKKK...',
      'UUUUUKKKK....',
      'UUUUUKK......',
      '.UUU.........'], 2, 2),
    armL: T([                    // 長い腕（サル）。置く所 (3,17)
      '....KKKKKK.',
      '...KKKKKKKK',
      '..KKKKKKKKK',
      '..KKKKKKKKK',
      '..KKKKKKKKK',
      '..KKKKKKKK.',
      '..KKKKKKKK.',
      '.KKKKKKKK..',
      '.KKKKKKKK..',
      '.KKKKKKK...',
      '.KKKKKKK...',
      '.KKKKKKK...',
      '.KKKKKKK...',
      '.KKKKKKK...',
      'KKKKKKKK...',
      'KKKKKKK....',
      'KKKKKKK....',
      'KKKKKKK....',
      'KKKKKKK....',
      'KKKKKKK....',
      'KKKKKKK....',
      'KKKKKKK....',
      'UUUUUUUU...',
      'UUUUUUUU...',
      'UUUUUUUU...',
      'UUUUUUUU...',
      '.UUUUUU....'], 2, 2),
    armB: T([                    // 奥の腕。置く所 (33,17)
      '.KKKKK...',
      'KKKKKKK..',
      'KKKKKKKK.',
      'KKKKKKKK.',
      'KKKKKKKK.',
      '.KKKKKKK.',
      '.KKKKKKKK',
      '..KKKKKKK',
      '..KKKKKKK',
      '..KKKKKKK',
      '...KKKKKK',
      '...KKKKKK',
      '..KKKKKKK',
      '..UUUUUUU',
      '..UUUUUUU',
      '..UUUUUUU',
      '...UUUUU.'], 2, 2),
    armBL: T([                   // 奥の長い腕。置く所 (33,17)
      '.KKKKK...',
      'KKKKKKK..',
      'KKKKKKKK.',
      'KKKKKKKK.',
      'KKKKKKKK.',
      '.KKKKKKK.',
      '.KKKKKKKK',
      '..KKKKKKK',
      '..KKKKKKK',
      '..KKKKKKK',
      '..KKKKKKK',
      '...KKKKKK',
      '...KKKKKK',
      '...KKKKKK',
      '...KKKKKK',
      '...KKKKKK',
      '...KKKKKK',
      '...KKKKKK',
      '...KKKKKK',
      '...KKKKKK',
      '...KKKKKK',
      '..KKKKKKK',
      '..UUUUUUU',
      '..UUUUUUU',
      '..UUUUUUU',
      '..UUUUUUU',
      '...UUUUU.'], 2, 2),
    ear: B(['IK.', 'KKN', 'KKN', '.N.'])
  };
  // 板の y0〜y1 行だけを取り出す（腰布・こぶしなど。ぬり分けの文字はそのまま）。x0〜x1 を渡すとその列だけ
  function cut(p, y0, y1, x0, x1) {
    var g = new G(p.w, p.h);
    for (var y = y0; y <= y1; y++) for (var x = (x0 || 0); x <= (x1 == null ? p.w - 1 : x1); x++) g.a[y * p.w + x] = p.a[y * p.w + x];
    return g;
  }
  // 板の形のまま、step 行おきの しま を k でぬる
  function stripes(p, y0, y1, step, k) {
    var g = new G(p.w, p.h);
    for (var y = y0; y <= y1; y++) if ((y - y0) % step < step / 2) for (var x = 0; x < p.w; x++) if (p.a[y * p.w + x] !== '.') g.a[y * p.w + x] = k;
    return g;
  }
  var FIST_F = cut(GIANT.armF, 13, 17), FIST_H = cut(GIANT.armH, 7, 11, 0, 4);
  function r3_giant(o, pose) {
    var g = new G(48, 48), eyes = [], skin = col(o.skin, o.rim), sy = pose === 1 ? 1 : 0, ox = o.ox == null ? 2 : o.ox, tx = ox + (pose === 2 ? 1 : 0), hx = ox + (pose === 2 ? 2 : 0);
    var hand = o.hand ? col2(o.hand) : { Q: skin.I, U: skin.K, Z: skin.N }, m = merge(skin, hand);
    var mt = o.torso ? col(o.torso) : skin, ml = o.legs ? col(o.legs) : mt, ma = merge(o.arm ? col(o.arm) : skin, hand), h = o.head || [GIANT.head, 12, 3];
    parts(g, o.back, m, tx, sy);
    stamp(g, o.long ? GIANT.armBL : GIANT.armB, 33 + tx, 17 + sy, ma);
    stamp(g, GIANT.leg, 23 + ox, 33, ml); stamp(g, GIANT.leg, 12 + ox, 33, ml);
    parts(g, o.legsP, m, ox, 0);
    stamp(g, GIANT.torso, 9 + tx, 16, mt);
    parts(g, o.body, m, tx, 0);
    if (o.hold) { stamp(g, GIANT.armH, 1 + tx, 17 + sy, ma); parts(g, o.item, m, tx, sy); stamp(g, FIST_H, 1 + tx, 17 + sy, ma); }
    else { stamp(g, o.long ? GIANT.armL : GIANT.armF, (o.long ? 3 : 4) + tx, 17 + sy, ma); parts(g, o.item, m, tx, sy); }
    parts(g, o.arms, m, tx, sy);
    stamp(g, h[0], h[1] + hx, h[2] + sy, h[3] ? merge(m, col(h[3])) : m, eyes);
    parts(g, o.front, m, hx, sy);
    if (pose === 2 && eyes.length) shut(g, eyes[0], o.lidSkin || skin.K, o.lid);
    return { g: g, eyes: eyes };
  }

  var PECS = B(['...NNNNNNN...NNNNNNN.', '.....................', '.....................', '.....................', '.....................', '.....................', '..........N..........']);

  /* --- snow_3 ふぶき大男: 全身もこもこの毛・顔と手だけ見える・肩に雪が積もる・白い息 --- */
  var HEAD_YETI = T([
    '....K..KK.K......',
    '...KKKKKKKKKK....',
    '..KKKKKKKKKKKKK..',
    '.KKKKKKKKKKKKKKK.',
    '.KKKKKKKKKKKKKKK.',
    'KKgggggggKKKKKKKK',
    'KgggggggggKKKKKKK',
    'KgPPgggPPgKKKKKKK',
    'Kg@Pggg@PgKKKKKKK',
    'KgPPgggPPgKKKKKKK',
    'KgggggggggKKKKKKK',
    'KKgGGGGGgKKKKKKK.',
    '.KKgggggKKKKKKKK.',
    '..KKKKKKKKKKKKK..',
    '...K.KK..KK.KK...'], 2, 1);
  var FUR_MARKS = B([
    '..c.....c......c.....',
    '.c.c...c.c....c.c....',
    '.....................',
    '......c.....c.....c..',
    '.....c.c...c.c...c.c.',
    '.....................',
    '..c.....c......c.....',
    '.c.c...c.c....c.c....',
    '.....................',
    '......c.....c.....c..',
    '.....c.c...c.c...c.c.']);
  var SNOW_L = B(['..WWW..', '.WWWWW.', 'WWWWWWW', 'cWWWWWc']), BREATH = B(['.www.', 'wwwww', 'wwwww', '.www.']);
  var FUR_HEM = B(['KKKKKKKKKKKKKKKKKKKKK', 'NK.KKN.KKKN.KKN.KKKN.', '.N..N...KN...N...N...']);
  boss('snow_3', 48, 48, r3_giant, { skin: 'Wic', hand: 'gG', lidSkin: 'g',
    legsP: [[FUR_HEM, 12, 35]], body: [[FUR_MARKS, 12, 21]],
    arms: [[SNOW_L, 5, 14], [SNOW_L, 32, 14]],
    head: [HEAD_YETI, 11, 2], front: [[BREATH, 3, 9]] });

  /* --- lamp_3 街道ふさぎのトロル: 長い鼻・猫背・折れた道しるべの柱をこん棒に --- */
  var HEAD_TROLL = T([
    '.........KKKKKKK....',
    '.......KKKKKKKKKKK..',
    '......KKKKKKKKKKKKK.',
    '......KKKKKKKKKKKKKK',
    '......KNNNKKNNNKKKKK',
    '......KPPKKKPPKKKKKK',
    '.....KK@PKKK@PKKKKKK',
    '...KKKKKKKKKKKKKKKKK',
    '.KKKKKKKKKKKKKKKKKKK',
    'KKKKKK.KKKKKKKKKKKKK',
    'KKKK...KNNNNNNKKKKK.',
    '.NN....KKWKKKKKKKK..',
    '........KKKKKKKKK...'], 2, 2);
  var HUMP = T(['...KKKKKKK...', '.KKKKKKKKKKK.', 'KKKKKKKKKKKKK', 'KKKKKKKKKKKKK', 'KKKKKKKKKKKKK'], 2, 0);
  var SIGNPOST = B([
    '..TTTTTTTTT.',
    '.TTTTTTTTTTt',
    'TTTxxTxxxTTt',
    '.TTTTTTTTTt.',
    '..tttttttt..'].concat(Array(34).join('....Ttx.....,').split(',').slice(0, 32), ['....Tt......', '.....t......']));
  var HEM = B(['KKKKKKKKKKKKKKKKKKKKK', 'KK.KKK.KKKK.KKK.KKKN.', 'N...N...KN...N...N...']);
  boss('lamp_3', 48, 48, r3_giant, { skin: '654', hold: true, ox: 4,
    legsP: [[HEM, 12, 35, 'xX']], body: [[cut(GIANT.torso, 9, 18), 9, 16, 'xX'], [B(['KKK', '.KKK', '..KKK', '...KKK', '....KKK', '.....KKK', '......KKK', '.......KKK', '........KKK']), 14, 16, 'xX']],
    item: [[SIGNPOST, -2, 3]], arms: [[HUMP, 22, 12]],
    head: [HEAD_TROLL, 7, 6], front: [[GIANT.ear, 26, 12]] });

  /* --- forest_3 森のおおグマ: 頭をクマに。胸に葉の形の白い毛・肩にきのこ --- */
  var HEAD_BEAR = T([
    '..KKK.......KKK..',
    '.KKKKK.....KKKKK.',
    '.KKXKKKKKKKKKXKK.',
    '..KKKKKKKKKKKKK..',
    '.KKKKKKKKKKKKKKK.',
    '.KKKKKKKKKKKKKKK.',
    'KKKPPKKKKPPKKKKKK',
    'KKK@PKKKK@PKKKKKK',
    'KKKPPKKKKPPKKKKKK',
    'KttttttttKKKKKKKK',
    'tttXXtttttKKKKKKK',
    'tttttttttKKKKKKK.',
    '.ttXXXXttKKKKKK..',
    '...tttttKKKKK....'], 2, 2);
  var CHEST_LEAF = B(['...w...', '..www..', '.wwgww.', 'wwwgwww', 'wwwgwww', '.wwgww.', '..wgw..', '...w...']);
  var MUSHROOMS = B(['..FFF.....', '.FWFRR....', '.FFRRR.FF.', '...w..FWRR', '...w...w..']);
  boss('forest_3', 48, 48, r3_giant, { skin: 'txX',
    body: [[CHEST_LEAF, 16, 20]], arms: [[MUSHROOMS, 30, 12], [B(['w.w.w']), 5, 34], [B(['w.w.w']), 36, 33]],
    head: [HEAD_BEAR, 11, 2] });

  /* --- flower_3 いばらのオーガ: 体にいばらのつる・いばらのこん棒・しおれた花 --- */
  var VINE = B([
    '....................eD.',
    '.................e.eD..',
    '................eDeD...',
    '.............eDeDe.....',
    '..........e.eDeD.......',
    '.........eDeDe.........',
    '......eDeDeD...........',
    '...e.eDeD..............',
    '..eDeDe................',
    '.eDeD..................']);
  var CLUB_THORN = B([
    '..e.....',
    '.DDDe...',
    'eDDDD...',
    '.DDDDDe.',
    'eDDDDd..',
    '.DDDDd..',
    '.DDDDde.',
    'eDDDdd..',
    '..DDdd..',
    '..DDd.e.',
    '.eDDd...',
    '..DDd...',
    '...Dd...',
    '...Dd...',
    '...Dd...',
    '...Dd...',
    '...Dd...',
    '...Dd...',
    '...Dd...',
    '...Dd...',
    '...Dd...',
    '...Dd...',
    '...Dd...']);
  var FLOWER_WILT = B(['.ee...', 'e..e..', '...e..', '...emm', '..mmmm', '..mmm.', '...m..']);
  boss('flower_3', 48, 48, r3_giant, { skin: 'gG1', hold: true, ox: 4,
    body: [[VINE, 11, 20]], item: [[CLUB_THORN, -1, 6]],
    front: [[GIANT.ear, 27, 9], [FLOWER_WILT, 20, 1]] });

  /* --- wind_3 ひとつ目の巨人: 大きな一つ目・止まった風車の羽根をかつぐ・腰布 --- */
  var HEAD_CYCLOPS = T([
    '.....KKKKKKK....',
    '...KKKKKKKKKKK..',
    '..KKKKKKKKKKKKK.',
    '.KKKKKKKKKKKKKK.',
    '.KNNNNNNNNKKKKKK',
    'KKKKPPPPKKKKKKKK',
    'KKKPPAAPPKKKKKKK',
    'KKKPP@APPKKKKKKK',
    'KKKKPPPPKKKKKKKK',
    'KKKKKKKKKKKKKKKK',
    'KKKKKKKKKKKKKKKK',
    'KKNNNNNNNKKKKKKK',
    '.KKKKKKKKKKKKKK.',
    '...KKKKKKKKKK...'], 2, 2);
  var BLADE = B([
    'TTTTTTTTt',
    'T..T..T.t',
    'T..T..T.t',
    'TtttTtttt',
    'T..T..T.t',
    'T..T..T.t',
    'TtttTtttt',
    'T..T..T.t',
    'T..T..T.t',
    'TtttTtttt',
    'T..T..T.t',
    'T..T..T.t',
    'TtttTtttt',
    'T..T..T.t',
    'T..T..T.t',
    'TtttTtttt',
    'T..T..T.t',
    'T..T..T.t',
    'Ttttttttt',
    '...Tt....', '...Tt....', '...Tt....', '...Tt....', '...Tt....', '...Tt....', '...Tt....', '...Tt....', '...Tt....', '...Tt....', '...Tt....', '...Tt....']);
  boss('wind_3', 48, 48, r3_giant, { skin: 'aft',
    back: [[BLADE, 34, 1]], legsP: [[HEM, 12, 35, 'eD']], body: [[PECS, 11, 24], [cut(GIANT.torso, 13, 18), 9, 16, 'eD']],
    head: [HEAD_CYCLOPS, 12, 3], front: [[GIANT.ear, 27, 9]] });

  /* --- water_3 あふれ水の巨人: 体が水。中に泡と小魚・頭の上から雨 --- */
  var HEAD_WATER = T([
    '......KK........',
    '....KKKKKK..K...',
    '...KKKKKKKKKKK..',
    '..KKKKKKKKKKKKK.',
    '.KKKKKKKKKKKKKK.',
    '.KKKKKKKKKKKKKKK',
    'KKPPKKKKPPKKKKKK',
    'KK@PKKKK@PKKKKKK',
    'KKPPKKKKPPKKKKKK',
    'KKKKKKKKKKKKKKKK',
    'KKKbbbbbbKKKKKKK',
    '.KKKKKKKKKKKKKK.',
    '..KKKKKKKKKKKK..',
    '....KKKKKKKK....'], 2, 2);
  var RAIN = B(['C....C.....C', 'C....C.....C', '..C.....C...', '..C.....C...']);
  var BUBBLES = B(['.W.........', 'W.W.....W..', '.W.........', '...........', '......WW...', '......WW...', '...........', '..W......W.', '.........W.']);
  var FISH = B(['.JJ..J', 'JbJJJJ', '.JJ..J']);
  var SPLASH = B(['..W......W........W......W....', '.WCW..WWCCW..W..WWCW..WWCCW.W.', 'WCCCWWCCCCCWWCWWCCCCWWCCCCCWCW', 'CCCCCCCCCCCCCCCCCCCCCCCCCCCCCC']);
  boss('water_3', 48, 48, r3_giant, { skin: 'CBb',
    legsP: [[SPLASH, 7, 41, null, 'ground']], body: [[BUBBLES, 14, 20], [FISH, 22, 26]],
    arms: [[B(['C.C', 'C.C', '..C']), 6, 35], [B(['C.C', 'C..']), 37, 34]],
    head: [HEAD_WATER, 12, 5], front: [[RAIN, 14, 1]] });

  /* --- star_3 いかり担ぎの大男: 大きな錨を肩に・ひげ・しましまのシャツ --- */
  var BEARD = T([
    '.KK.........KKKK.',
    'KKKKKKKKKKKKKKKKK',
    'KKKKXXXXKKKKKKKKK',
    'KKKKKKKKKKKKKKKKK',
    '.KKKKKKKKKKKKKKK.',
    '.KKKKKKKKKKKKKK..',
    '..KKKKKKKKKKKK...',
    '...KKKKKKKKKK....',
    '.....KKKKKK......'], 1, 2);
  var ANCHOR = B([
    '......gggg.....',
    '....ggggggggG..',
    '..gggg.gG.gggG.',
    '.ggg...gG...ggG',
    'ggg....gG....gG',
    'gggg...gG...ggG',
    'gg.....gG.....G'].concat(Array(18).join('.......gG......,').split(',').slice(0, 16), ['....ggggggggG..', '....GGGgGGGGG..'], Array(8).join('.......gG......,').split(',').slice(0, 6), ['......gGGg.....', '.....gG..gG....', '.....gG..gG....', '......gGGG.....']));
  boss('star_3', 48, 48, r3_giant, { skin: 'sk', torso: 'WWw', legs: 'bu',
    back: [[ANCHOR, 29, 1]], body: [[stripes(GIANT.torso, 2, 18, 4, 'b'), 9, 16]],
    head: [GIANT.head, 12, 3], front: [[GIANT.ear, 27, 9], [BEARD, 11, 12, 'tx']] });

  /* --- sand_3 砂嵐の盗賊頭: ターバンと口布・大きな曲刀・腰に水がめ --- */
  var HEAD_BANDIT = T([
    '.......KKKKKK.....',
    '.....KKKKKKKKKK...',
    '...KKKNNKKKKKNKKK.',
    '..KKNNKKKKKNNKKKKK',
    '..KNKKKKKNNKKKKNKK',
    '.KKKOOKNNKKKKNNKKK',
    '.KKKOoNKKKKNNKKKKK',
    '.NNNNNNNNNNNNNKKKK',
    '..kkkkkkkkkkkkKKKK',
    '..kPPkkkkPPkkNKKK.',
    '..k@Pkkkk@PkkNKK..',
    '.ZUUUUUUUUUUUZ.KK.',
    '.UUUUUUUUUUUUZ.KK.',
    '.UUUZUUUUZUUUZ..N.',
    '..UUZUUUUZUUZ.....',
    '...UUUZUUUUZ......',
    '.....UUUZU........'], 2, 1);
  var SCIMITAR = B([
    '......ww..',
    '.....wwwg.',
    '....wwwwg.',
    '...wwwwg..',
    '..wwwwwg..',
    '..wwwwg...',
    '.wwwwwg...',
    '.wwwwg....',
    '.wwwwg....',
    '.wwwwg....',
    '.wwwwg....',
    '.wwwwg....',
    '..wwwg....',
    '..wwwg....',
    '..wwwwg...',
    '...wwwg...',
    '...wwwg...',
    '....wwg...',
    '..yyyyyy..',
    '....xx....',
    '....xx....',
    '....xx....',
    '....xx....',
    '....xx....',
    '....xx....',
    '....xx....',
    '....yy....']);
  var JAR = B(['.xxx.', '.ttx.', 'tTttx', 'tTttx', 'ttttx', '.ttx.']);
  boss('sand_3', 48, 48, r3_giant, { skin: 'Oox', hand: 'sk', hold: true, ox: 4, lidSkin: 'k',
    body: [[cut(GIANT.torso, 13, 14), 9, 16, 'af'], [JAR, 12, 31]], item: [[SCIMITAR, -2, 3]],
    head: [HEAD_BANDIT, 11, 1, { I: 'a', H: 'a', K: 'a', N: 'f', Q: 'a', U: 'a', Z: 'f' }] });

  /* --- moon_3 銀毛の大ザル: 頭をサルに。長い腕・銀の毛・首に水晶の首かざり --- */
  var HEAD_APE = T([
    '......KKKK.......',
    '....KKKKKKKK.....',
    '...KKKKKKKKKKK...',
    '..KKKKKKKKKKKKK..',
    '.KKsssssssKKKKKK.',
    '.KskkkskkksKKKKKK',
    'KKsPPsssPPsKKKKKK',
    'KKs@Psss@PsssKKKK',
    'KKssssssssssKKKKK',
    '.KssskksssssKKKK.',
    '.sssssssssssKKKK.',
    '.skkkkkkkssKKKK..',
    '..ssssssssKKKK...',
    '...KKKKKKKKKK....'], 2, 2);
  var NECKLACE = B(['C...............C', '.C.............C.', '..C...........C..', '...CC...C...CC...', '.....C.CCC.C.....', '......CCBCC......', '.......CCC.......', '........C........']);
  boss('moon_3', 48, 48, r3_giant, { skin: 'wgG', long: true, lidSkin: 's',
    body: [[NECKLACE, 14, 17]],
    head: [HEAD_APE, 11, 2] });

  /* --- harvest_3 わら束の大巨人: 体がわら。麦わら帽子・くわ・服のつぎはぎ --- */
  var HEAD_STRAW = T([
    '....KKKKKKKK....',
    '..KKKKKKKKKKKK..',
    '.KKKKKKKKKKKKKK.',
    'KKPPKKKKPPKKKKKK',
    'KK@PKKKK@PKKKKKK',
    'KKPPKKKKPPKKKKKK',
    'KKKKKKKKKKKKKKKK',
    'KKtKtKtKKKKKKKKK',
    'KKttttttKKKKKKK.',
    '.KKKKKKKKKKKKK..',
    '..K.KK.KK.KK.K..'], 2, 1);
  var HAT_STRAW = B([
    '.........IKKKKN.........',
    '........IKKKKKKN........',
    '.......IKKKKKKKKN.......',
    '......IKKNNNNNNKKN......',
    '..IIIIKKKKKKKKKKKKKKKK..',
    'IKKKKKKKKKKKKKKKKKKKKKKN',
    '.NNNNNNNNNNNNNNNNNNNNNN.']);
  var STRAW_LINES = B([
    '..f...f....f...f....f..',
    '..f...f....f...f....f..',
    '..f...t....f...t....f..',
    '......t........t.......',
    '....f.....f......f.....',
    '....f.....f......f.....',
    '....t.....f......t.....',
    '..........t............',
    '.......f......f.....f..',
    '.......f......f.....f..',
    '.......t......t........']);
  var PATCH = B(['RRRR', 'RRRr', 'RRRr', 'Rrrr']);
  var HOE = B(['ggggggtt', 'gggGGGtt', 'ggG...tt', 'gG....tt'].concat(Array(34).join('......tt,').split(',').slice(0, 33)));
  boss('harvest_3', 48, 48, r3_giant, { skin: 'aft', hold: true, ox: 4,
    legsP: [[PATCH, 26, 37], [B(['ttttttt']), 14, 41], [B(['ttttttt']), 25, 41]],
    body: [[STRAW_LINES, 11, 19], [PATCH, 15, 25], [cut(GIANT.torso, 13, 13), 9, 16, 'tx']], item: [[HOE, -3, 5]],
    head: [HEAD_STRAW, 12, 6], front: [[HAT_STRAW, 8, 1, 'Yy']] });

  /* --- castle_3 くさり番の巨人: 古いかぶと・腕に巻いたくさり・大きな鉄球 --- */
  var HELM_OLD = T([
    '........K.........',
    '......KKKKKKK.....',
    '....KKKKKKKKKKK...',
    '...KKKKKKKKKKKKK..',
    '..KKKKKKKKKKKKKKK.',
    '..KKKKKKKKKKKKKKKK',
    '.KKKKKKKKKKKKKKKKK',
    '.NNNNNNNNNNNNKKKKK',
    '......K......KKKKK',
    '......K......KKKKK',
    '......N.......KKK.'], 2, 1);
  var BALL = T(['...KKKK...', '.KKKKKKKK.', '.KKKKKKKK.', 'KKKKKKKKKK', 'KKKKKKKKKK', 'KKKKKKKKKK', 'KKKKKKKKKK', '.KKKKKKKK.', '.KKKKKKKK.', '...KKKK...'], 3, 2);
  var CHAIN_V = B(['w', 'g', 'w', 'g', 'w', 'g', 'w', 'g']);
  var CHAIN_ARM = B(['wgwgwgw', '.......', 'gwgwgwg', '.......', 'wgwgwgw']);
  boss('castle_3', 48, 48, r3_giant, { skin: 'sk', legs: 'xX', hold: true, ox: 4,
    legsP: [[HEM, 12, 35, 'xX']], body: [[PECS, 11, 24], [cut(GIANT.torso, 14, 18), 9, 16, 'xX']],
    item: [[CHAIN_V, 3, 28, null, 'ground'], [BALL, -2, 35, 'gG1', 'ground']],
    arms: [[B(['wgwgwg', '......', 'gwgwgw']), 6, 20], [CHAIN_ARM, 35, 23]],
    head: [GIANT.head, 12, 3], front: [[GIANT.ear, 27, 9], [HELM_OLD, 11, 1, 'gG']] });

  /* --- dragon_3 黒岩の大巨人: 体が黒い岩。関節から溶岩の光・頭の上に小さな雲 --- */
  var HEAD_ROCK = T([
    '......KKK.......',
    '.....KKKKK......',
    '....KKKKKKK.....',
    '...KKKKKKKKKK...',
    '..KKKKKKKKKKKK..',
    '.KKKKKKKKKKKKKK.',
    '.KKKKKKKKKKKKKKK',
    'KNNNNKKKNNNNKKKK',
    'KKPPKKKKKPPKKKKK',
    'KK@PKKKKK@PKKKKK',
    'KKKKKKKKKKKKKKKK',
    'KKKKKKKKKKKKKKKK',
    'KoOOOOOOoKKKKKKK',
    'KKKKKKKKKKKKKKK.',
    '.KKKKKKKKKKKKK..',
    '..KKKKKKKKKK....'], 2, 2);
  var CLOUD_S = B([
    '...WWW.........WWW..',
    '.WWWWWWWW...WWWWWWW.',
    'WWWWWWWWWWWWWWWWWWWw',
    '.wwWWWWWWWwwWWWWWww.',
    '...wwwwww...wwwww...']);
  var LAVA_CHEST = B(['o........', 'Oo.......', '.Oo......', '..OOo....', '....Oo...', '....oO...', '.....Oo..', '......Oo.', '.......O.']);
  boss('dragon_3', 48, 48, r3_giant, { skin: 'G1', rim: '6',
    legsP: [[B(['oOOOOOo']), 14, 39], [B(['oOOOOOo']), 25, 39]],
    body: [[LAVA_CHEST, 17, 20], [B(['oOOOOOOOOOo']), 17, 16]],
    arms: [[B(['oOOOOOo']), 5, 25], [B(['oOOOOo']), 36, 25]],
    head: [HEAD_ROCK, 12, 2], front: [[CLOUD_S, 10, 4]] });

  /* ================= 地図の印 map_boss1〜3（16×16・2コマ）: 役ごとのシルエット。灰色 w g G＋目 A（国の色は swap で）。2コマ目は1ドット上 ================= */
  function mapMark(n, rows) {
    var g = B(rows).outline('0');
    return PX.def({ id: 'map_boss' + n, w: 16, h: 16, face: 'left', frames: [g, g.clone().move(0, 1, 16, 15, 0, -1)], anims: { idle: { frames: [0, 1], ms: 500 } }, air: [1] });
  }
  mapMark(1, [                   // 小ボス: 頭の大きな小鬼
    '................',
    '................',
    '..w.......g.....',
    '..ww.....gg.....',
    '..wwwwwwwgg.....',
    '.wwwwwwwwwgg....',
    '.wAwwAwwwggg....',
    '.wwwwwwwwgg.....',
    '..wwwwwwgg......',
    '...wggggG.......',
    '..wwggggGG......',
    '...wgggGG.......',
    '...wg..gG.......',
    '................',
    '................',
    '................']);
  mapMark(2, [                   // けもの: 4本足、頭が左
    '................',
    '................',
    '................',
    '................',
    '...w.w.......g..',
    '..wwwww......g..',
    '.wAwwwwwwwwwwg..',
    '.wwwwwwwwwwwggG.',
    '..gwwwwwwwwgggG.',
    '....wggggggggGG.',
    '....wg.gG.wg.gG.',
    '....wg.gG.wg.gG.',
    '....wg.gG.wg.gG.',
    '................',
    '................',
    '................']);
  mapMark(3, [                   // 大型: 肩幅の広い人型
    '................',
    '................',
    '.....wwwwg......',
    '.....wAwAg......',
    '.....wwwgg......',
    '..wwwwwwwwggg...',
    '.wwwwwwwwwgggG..',
    '.wwgwwwwwgggGG..',
    '.wwgwwwwggggGG..',
    '.wg.wwwgggG.gG..',
    '.wg.wggggGG.gG..',
    '....wgg.gGG.....',
    '....wgg.gGG.....',
    '................',
    '................',
    '................']);
})();
