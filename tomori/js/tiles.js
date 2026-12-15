/* 地図のタイルの絵（parts/map 8章）。1マス＝8×8ドット。7＝中 8＝影 9＝光（色は国ごとに入れ替える）。ほかの文字はパレットの色そのまま。
   地面と水は輪郭なし、物（木・山…）だけ輪郭 0。ここは絵と色の表だけで、地図に並べるのは render */
(function (root) {
  'use strict';
  var TL = {}, PX = root.PX, WG = root.WG;
  var FLAT = ['77777777', '77777777', '77777777', '77777777', '77777777', '77777777', '77777777', '77777777'];
  var DOTS = [                                                                       // 草の点3つ＋光1つ（2通り。半分のマスは点なし）
    ['77777777', '77877777', '77777797', '77777777', '78777777', '77777877', '77777777', '77777777'],
    ['77777777', '77777787', '77977777', '77777777', '77777777', '77787777', '77777778', '77777777']];
  /* ---------- 下地（中・影・光） ---------- */
  TL.base = {
    sea: { c: 'buC', v: [['77777777', '77777777', '77997777', '77777777', '77777777', '77777777', '77777777', '77777777'], ['77777777', '77777777', '77777777', '77777777', '77777777', '77777997', '77777777', '77777777']], water: 1 },
    lake: { c: 'BbC', like: 'sea', water: 1 },
    river: { c: 'BbC', like: 'sea', water: 1 },
    ice: { c: 'cgi', v: [['77777777', '77777977', '77779777', '77797777', '77777777', '77777777', '77777777', '77777777'], FLAT], edge: '8' },
    swamp: { c: 'hDj', v: [['77777777', '77977777', '77777777', '77777787', '77777777', '77797777', '77777777', '77777777'], ['77777777', '77777797', '77777777', '78777777', '77777777', '77777977', '77777777', '77777777']] },
    lava: { c: 'OoV', v: [['77777777', '77977777', '77777777', '77777797', '77777777', '77797777', '77777777', '77777777'], ['77777777', '77777777', '79777777', '77777777', '77777977', '77777777', '77977777', '77777777']], water: 1, edge: '8' },
    cloud: { c: 'CBW', v: [['77777777', '7WW77777', 'WWWW7777', 'iiii7WW7', '7777WWWW', '7777iiii', '77777777', '77777777'], ['77777777', '77777777', '777WW777', '77WWWW77', '77iiii77', '77777777', 'W77777WW', 'i77777ii']], water: 1 },
    grass: { c: 'EeL', v: DOTS, ground: 1 },
    snow: { c: 'icW', v: DOTS, ground: 1 },
    sand: { c: 'afW', v: DOTS, ground: 1 },
    flower: { c: 'EeL', v: [['77M77777', '77777Y77', '7A777777', '7777W777', '77777777', '7m777777', '77777M77', '77777777'], ['77777777', '7Y7777m7', '7777A777', '77777777', '77M77777', '777777W7', '777Y7777', '77777777']], ground: 1, all: 1 },
    field: { c: 'yza', v: [['77777777', '88888888', '77777777', '77797777', '88888888', '77777777', '77777797', '88888888'], ['77777777', '88888888', '79777777', '77777777', '88888888', '77777977', '77777777', '88888888']], ground: 1, all: 1 },
    stone: { c: 'gGw', v: DOTS, ground: 1 },
    chasm: { c: '10G', v: [['77777777', '77877777', '77877777', '77787777', '77777777', '77777877', '77777877', '77777777'], FLAT], edge: '9' }
  };
  /* ---------- 物（輪郭 0） ---------- */
  var MOUNT = ['...00...', '..0980..', '.099780.', '.097780.', '09977880', '09777780', '00000000', '........'];
  TL.obj = {
    forest: { c: 'eDL', r: ['..0000..', '.097770.', '09777780', '07777880', '07778880', '.088880.', '..0tt0..', '...00...'] },
    conifer: { c: 'Dde', r: ['...00...', '..0970..', '..0780..', '.097780.', '.077880.', '09777880', '000tt000', '...00...'] },
    orchard: { c: 'eDL', r: ['..0000..', '.097770.', '097R7780', '07777R80', '07R78880', '.088880.', '..0tt0..', '...00...'] },
    grape: { c: 'eDL', r: ['..0000..', '.097770.', '097P7780', '07777P80', '07P78880', '.088880.', '..0tt0..', '...00...'] },
    palm: { c: 'eDE', r: ['.00..00.', '09700790', '.077770.', '0700t070', '.0.0t00.', '..0t0...', '..0t0...', '...0....'] },
    mushroom: { r: ['........', '..0000..', '.0RWRR0.', '0RRRRWR0', '000aa000', '..0Wa0..', '..0Wa0..', '...00...'] },
    glowshroom: { r: ['........', '..0000..', '.0JWJJ0.', '0JJjJWJ0', '000aa000', '..0Wa0..', '..0Wa0..', '...00...'] },
    dead_tree: { r: ['........', '.0..0...', '0x00x00.', '.0x0x0x0', '..0xxx0.', '...0x0..', '..0xx0..', '...00...'] },
    hill: { ground: 1, r: ['........', '........', '..9999..', '.977778.', '97777788', '88888888', '........', '........'] },      // 丘は輪郭なし（地面の色のこぶ。目立たせない）
    mountain: { c: 'txT', r: MOUNT },
    peak: { c: 'txT', r: ['...00...', '..0WW0..', '.0WWi80.', '.0W7780.', '09977880', '09777780', '00000000', '........'] },
    volcano: { c: 'txT', r: ['..0VO0..', '..0OO0..', '.09O780.', '.097780.', '09977880', '09777780', '00000000', '........'] },
    rock: { c: 'gGw', r: ['........', '........', '..0000..', '.099770.', '09777880', '07788880', '.000000.', '........'] },
    crystal: { c: 'APW', r: ['..0.....', '.090.0..', '.078090.', '09780780', '07780780', '07887780', '.000000.', '........'] },
    windmill: { r: ['t.....t.', '.t.0.t..', '..0R0...', '.0RtR0..', '..tWt...', '.t0Wg0t.', '..0Wg0..', '..0000..'] },
    windmill2: { r: ['...t....', '...t0...', '..0t0...', 'tttttt..', '..0tg0..', '..0tg0..', '..0Wg0..', '..0000..'] },
    dune: { c: 'afW', r: ['........', '..999...', '.8...88.', '........', '.....999', '.999.8..', '8...8...', '........'] },
    hedge: { c: 'eDL', r: ['........', '........', '.000000.', '09977780', '07777880', '08888880', '.000000.', '........'] },
    cactus: { c: 'eDE', r: ['...0....', '..090...', '.00700..', '0707070.', '0777780.', '.00700..', '..070...', '...0....'] },
    ruin: { c: 'gGw', r: ['........', '.00.....', '0970.00.', '07800970', '07800780', '07877880', '00000000', '........'] }
  };
  // 巨木（16×16。2×2マスで1本）
  TL.big = { c: 'eDL', r: [
    '.....000000.....', '...0099777700...', '..099777777780..', '.09777777777880.', '.09777977778880.', '0977777777878880', '0777777777788880', '0777877778888880',
    '.07888778888880.', '.08888888888800.', '..0088000088000.', '....000tx000....', '.....0ttx0......', '....0tttxx0.....', '...0t00tx0x0....', '....0..00.0.....'] };
  /* ---------- 国の色（8-3）。[中, 影, 光] ---------- */
  TL.SWAP = {
    snow: { road: 'cgW', mountain: 'gGw' },
    hills_road: { grass: 'eDE', road: 'gGw', forest: 'OoV', sea: 'uv6' },
    deep_forest: { grass: 'eDE', forest: 'EeL', road: 'txT' },
    flower_hills: {},
    grassland: { grass: 'LEW', rock: 'fta', road: 'fta' },
    waterland: { lake: 'jhJ', river: 'jhJ', road: 'gGw' },
    coast: { sea: 'buB' },
    desert: { mountain: 'oxO', rock: 'oxO', lake: 'jhJ', road: 'fxa' },
    moon_lake: { grass: 'pvP', forest: 'wgW', lake: 'v4A', road: 'wgW', petals: 'Y' },
    valley_farm: { forest: 'EeL' },
    wasteland: { grass: 'fta', forest: 'OoV', road: 'gGw' },
    dragon_peaks: { mountain: 'G1g', stone: 'G1g', rock: '10G', road: 'gGw' }
  };
  var SAME = { flower: 'grass', peak: 'mountain', volcano: 'mountain', orchard: 'forest', grape: 'forest', bridge: 'road' };   // 表に無い時に合わせる相手
  TL.NIGHT = { E: 'e', e: 'D', L: 'E', i: 'c', c: 'g', W: 'w', w: 'g', g: 'G', a: 'f', f: 't', T: 't', t: 'x', B: 'b', b: 'u', C: 'B', y: 'z' };   // 2周目（8-4）
  var DARK = { T: 't', t: 'x', a: 'T', c: 'g', g: 'G', W: 'c', w: 'g', f: 't', x: 'X', G: '1' };                              // まだ歩いていない道（少し暗く）
  var GRAY = { M: 'g', Y: 'w', A: 'g', W: 'w', m: 'G' };                                                                     // 色の抜けた花（花の国）
  TL.col = function (name, key, dflt) { var sw = TL.SWAP[key] || {}; return sw[name] || (SAME[name] && sw[SAME[name]]) || dflt; };
  function hash(x, y, s) { var h = Math.imul(x + 11, 374761393) ^ Math.imul(y + 7, 668265263) ^ (s || 0); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0); }
  TL.hash = hash;

  /* ---------- 1マスを描く道具。put(ctx, 行, 左上x, 左上y, 色3つ, 入れ替え) ---------- */
  function Painter(ctx, night) {
    this.ctx = ctx; this.night = night;
  }
  Painter.prototype.dot = function (x, y, ch) {
    if (this.night && TL.NIGHT[ch]) ch = TL.NIGHT[ch];
    var hex = PX.pal[ch]; if (!hex) return;
    this.ctx.fillStyle = hex; this.ctx.fillRect(x, y, 1, 1);
  };
  Painter.prototype.put = function (rows, ox, oy, c, map) {
    for (var y = 0; y < rows.length; y++) for (var x = 0, r = rows[y]; x < r.length; x++) {
      var ch = r.charAt(x);
      if (ch === '.') continue;
      if (c && ch >= '7' && ch <= '9') ch = c.charAt(+ch - 7);
      if (map && map[ch]) ch = map[ch];
      this.dot(ox + x, oy + y, ch);
    }
  };
  TL.Painter = Painter;
  // 道・橋（つながる向きへ太さ4ドットの帯。mask: 上1 右2 下4 左8）
  TL.roadRows = function (mask, bridge, seed) {
    var g = [], x, y;
    for (y = 0; y < 8; y++) { g.push([]); for (x = 0; x < 8; x++) g[y].push('.'); }
    function band(x, y) { var cx = x >= 2 && x <= 5, cy = y >= 2 && y <= 5; return (cx && cy) || (cx && y < 2 && (mask & 1)) || (cx && y > 5 && (mask & 4)) || (cy && x > 5 && (mask & 2)) || (cy && x < 2 && (mask & 8)); }
    var vert = (mask & 5) && !(mask & 10), horiz = (mask & 10) && !(mask & 5);
    for (y = 0; y < 8; y++) for (x = 0; x < 8; x++) {
      if (!band(x, y)) continue;
      var edge = !bandIn(x - 1, y) || !bandIn(x + 1, y) || !bandIn(x, y - 1) || !bandIn(x, y + 1);
      g[y][x] = edge ? (bridge ? 'x' : '8') : bridge ? ((vert ? y : horiz ? x : x + y) % 2 ? '8' : '7') : '7';
    }
    function bandIn(x, y) { return x < 0 || y < 0 || x > 7 || y > 7 ? true : band(x, y); }
    if (!bridge && seed % 3 === 0) g[3 + (seed >>> 3) % 2][3 + (seed >>> 5) % 2] = '9';           // 光の小石
    return g.map(function (r) { return r.join(''); });
  };

  /* ---------- 地形の画像を作る（1ドット＝1ピクセル、216×384）。水のアニメ用に2枚 ---------- */
  // m＝保存した地図（base・tiles・roadMask）、key＝terrain_key、opt: { night, region（ワールド用: マスごとの国の番号の文字）, keys（国の番号→terrain_key）, gray（花を灰色に）, dry（field を種の色に） }
  TL.render = function (m, key, opt) {
    opt = opt || {};
    var W = WG.W, H = WG.H, T = WG.T, N = W * H, b = new Int8Array(N), t = new Int8Array(N), i, x, y, f;
    for (i = 0; i < N; i++) { b[i] = parseInt(m.base.charAt(i), 36); t[i] = parseInt(m.tiles.charAt(i), 36); }
    function keyAt(j) { return opt.region ? opt.keys[parseInt(opt.region.charAt(j), 36)] : key; }
    function at(a, x, y) { return x < 0 || y < 0 || x >= W || y >= H ? -1 : a[y * W + x]; }
    function land(x, y) { var v = at(b, x, y); return v >= 0 && !WG.isWater(v); }
    var out = [];
    for (f = 0; f < 2; f++) {
      var cv = document.createElement('canvas'); cv.width = W * 8; cv.height = H * 8;
      var p = new Painter(cv.getContext('2d'), opt.night), used = new Uint8Array(N);
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) {                               // ① 下地
        var j = y * W + x, name = WG.NAMES[b[j]], def = TL.base[name], k = keyAt(j), src = def.like ? TL.base[def.like] : def, c = TL.col(name, k, def.c), h = hash(x, y, 0), rows;
        if (name === 'sea' && !near(x, y, 1)) { p.put(FLAT, x * 8, y * 8, c.charAt(1) + c.charAt(1) + c.charAt(0)); if (h % 5 === 0) p.dot(x * 8 + 2 + (h >>> 4) % 4 + f * 2 % 4, y * 8 + 3, c.charAt(0)); continue; }
        if (def.water) {                                                              // 波・雲は2コマでずれる。波のあるマスは半分
          rows = name === 'cloud' ? src.v[(h + f) % 2] : (h % 2 ? shift(src.v[(h >>> 1) % 2], f * 2) : FLAT);
        } else rows = def.all ? src.v[h % 2] : (h % 4 < 2 ? src.v[h % 2] : FLAT);
        var map = null;
        if (name === 'flower') { var pet = (TL.SWAP[k] || {}).petals; map = opt.gray ? GRAY : pet ? { M: pet, A: pet, W: pet, m: pet } : null; }
        if (name === 'field' && opt.dry) c = 'txT';
        p.put(rows, x * 8, y * 8, c, map);
        if (def.water || def.edge) for (var d = 0; d < 4; d++) {                      // 水ぎわの線（水は光、氷・溶岩は影、裂け目はふち）
          var nx = x + [0, 1, 0, -1][d], ny = y + [-1, 0, 1, 0][d], nb = at(b, nx, ny);
          if (nb < 0 || nb === b[j] || (def.water && !def.edge && WG.isWater(nb))) continue;
          var ch = c.charAt(def.edge ? +def.edge - 7 : 2);
          for (var e = 0; e < 8; e++) p.dot(x * 8 + (d === 1 ? 7 : d === 3 ? 0 : e), y * 8 + (d === 0 ? 0 : d === 2 ? 7 : e), ch);
        }
      }
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) {                               // ② 物
        j = y * W + x; var o = t[j];
        if (o === b[j] || used[j]) continue;
        name = WG.NAMES[o]; k = keyAt(j); h = hash(x, y, 1);
        if (name === 'road' || name === 'bridge') { var mk = parseInt(m.roadMask.charAt(j), 16); p.put(TL.roadRows(mk, name === 'bridge', h), x * 8, y * 8, TL.col('road', k, 'Tta'), opt.walked ? null : DARK); continue; }
        if (name === 'big_tree') {
          if (at(t, x + 1, y) === o && at(t, x, y + 1) === o && at(t, x + 1, y + 1) === o && !used[j + 1] && !used[j + W] && !used[j + W + 1]) { used[j + 1] = used[j + W] = used[j + W + 1] = 1; p.put(TL.big.r, x * 8, y * 8, TL.col('forest', k, TL.big.c)); continue; }
          name = 'forest';
        }
        if (name === 'orchard' && k === 'valley_farm' && h % 3 === 0) name = 'grape';
        if (name === 'mushroom' && k === 'deep_forest') name = 'glowshroom';
        var od = TL.obj[name];
        if (!od) continue;
        c = od.ground ? TL.col(WG.NAMES[b[j]], k, TL.base[WG.NAMES[b[j]]].c) : TL.col(name, k, od.c);
        if (name === 'conifer' && b[j] === T.snow) c = c.charAt(0) + c.charAt(1) + 'W';   // 雪の上の針葉樹は左のふちが白い
        p.put(od.r, x * 8, y * 8, c);
      }
      out.push(cv);
    }
    function near(x, y, r) { for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) if (land(x + dx, y + dy)) return true; return false; }
    function shift(rows, n) { return n ? rows.map(function (r) { return r.slice(8 - n) + r.slice(0, 8 - n); }) : rows; }
    return out;
  };
  root.TL = TL;
})(typeof window !== 'undefined' ? window : globalThis);
