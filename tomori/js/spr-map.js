/* 地図の目印（parts/map 8-5）。街・城・門・名所は 16×16（城は 24×24）、小旗・ランタン・足あとは 8×8。
   ぬった所だけを書き、外側の輪郭 0 は最後に付ける。地図の物は足元の線の決まりの外（foot:false） */
(function () {
  'use strict';
  var PX = (typeof window !== 'undefined' ? window : globalThis).PX, G = PX.G;
  function art(w, h, rows, x, y) { return new G(w, h).put(x || 0, y || 0, rows).outline('0'); }
  function def(id, w, h, frames, anims) { return PX.def({ id: id, w: w, h: h, foot: false, face: null, frames: frames, anims: anims || { idle: { frames: [0], ms: 500 } } }); }

  /* ---------- 街: 家2軒（三角屋根 R、壁 W、窓 Y、戸 t）。屋根は国の色に入れ替える ---------- */
  def('map_town', 16, 16, [art(16, 16, [
    '....R...........',
    '...RRR..........',
    '..RRRRR....R....',
    '.RRRRRRR..RRR...',
    '.rrrrrrr.RRRRR..',
    '..WWWWw.RRRRRRR.',
    '..WYWWw.rrrrrrr.',
    '..WYWWw..WWWWw..',
    '..WWWtw..WYWYw..',
    '..WWWtw..WWWWw..',
    '..wwwtw..WtWWw..',
    '.........wtwww..'], 0, 2)]);

  /* ---------- 王都の城（24×24）: 左右に塔、真ん中に門、旗2本。旗は2コマ ---------- */
  var CASTLE = [
    '........................',
    '........................',
    '....0...............0...',
    '....0...............0...',
    '...bb...............bb..',
    '..bbbu.............bbbu.',
    '.bbbbuu...........bbbbuu',
    '..wwgG.............wwgG.',
    '..wYgG....b.b.b....wYgG.',
    '..wwgG...bbbbbbu...wwgG.',
    '..wwgG..bbbbbbbuu..wwgG.',
    '..wwgGwwwwwwwwggggGwwgG.',
    '..wwgGwYwwwwwwggYgGwwgG.',
    '..wYgGwwww11wwgggwGwYgG.',
    '..wwgGwww1111wgggwGwwgG.',
    '..wwgGwww1xx1wgggwGwwgG.',
    '..wwgGwww1xx1wgggwGwwgG.',
    '..GGGGGGG1xx1GGGGGGGGGG.'];
  function castle(f) {
    var g = new G(24, 24).put(0, 2, CASTLE);
    var flag = f ? ['RR.', '.RR'] : ['RRR', 'RR.'];
    g.put(5, 4, flag); g.put(21, 4, f ? ['RR', '.R'] : ['RR', 'RR']);
    return g.outline('0');
  }
  def('map_castle', 24, 24, [castle(0), castle(1)], { idle: { frames: [0, 1], ms: 500 } });
  // ワールドマップの王都の印（16×16。城を小さくした形）
  function capital(f) {
    var g = new G(16, 16).put(0, 2, [
      '.......0........',
      '.......0........',
      '......bbb.......',
      '.....bbbbu......',
      '..b...wgG...b...',
      '.bbu..wYG..bbu..',
      '.wgG.wwggG.wgG..',
      '.wgGwwwwgggwgG..',
      '.wYGwww1wggwYG..',
      '.wgGww111ggwgG..',
      '.wgGww1x1ggwgG..',
      '.GGGGG1x1GGGGG..']);
    g.put(8, 2, f ? ['RR', '.R'] : ['RR', 'RR']);
    return g.outline('0');
  }
  def('map_capital', 16, 16, [capital(0), capital(1)], { idle: { frames: [0, 1], ms: 500 } });

  /* ---------- 国境の門: 石のアーチ（中は抜け） ---------- */
  def('map_gate', 16, 16, [art(16, 16, [
    '....wwwwwwww....',
    '...wwgggggggG...',
    '..wwgg....ggGG..',
    '..wwg......gGG..',
    '..wwg......gGG..',
    '..wYg......gYG..',
    '..wwg......gGG..',
    '..wwg......gGG..',
    '..wwg......gGG..',
    '.wwwgg....ggGGG.',
    '.GGGGG....GGGGG.'], 0, 3)]);

  /* ---------- 名所: 洞くつ・塔・遺跡・自然 ---------- */
  def('map_lm_cave', 16, 16, [art(16, 16, [
    '.....wwww.......',
    '...wwggggg......',
    '..wggggggggG....',
    '.wggg1111gggG...',
    '.wgg111111ggGG..',
    'wggg111111gggG..',
    'wggg11Y111gggGG.',
    'wggg111111ggGGG.',
    'GGGG111111GGGGG.'], 0, 5)]);
  def('map_lm_tower', 16, 16, [art(16, 16, [
    '.......Y........',
    '......RRR.......',
    '.....RRRRr......',
    '......wgG.......',
    '......wYG.......',
    '......wgG.......',
    '......wgG.......',
    '......wYG.......',
    '......wgG.......',
    '.....wwgGG......',
    '.....wwgGG......',
    '....GGGGGGG.....'], 0, 2)]);
  def('map_lm_ruin', 16, 16, [art(16, 16, [
    '..ww............',
    '..wgG......ww...',
    '..wgG......wgG..',
    '..wgG......wgG..',
    '..wgG.......gG..',
    '..wgG......wgG..',
    '..wgG..gG..wgG..',
    '.wwgGGwggG.wgGG.',
    '.GGGGGGGGGGGGGG.'], 0, 5)]);
  function nature(f) {
    return art(16, 16, [
      f ? '.......V........' : '................',
      f ? '.....V.Y.V......' : '.......V........',
      '......YYY.......',
      '.....YYVYY......',
      '.....YVVYy......',
      '......YYy.......',
      '.....wwggG......',
      '....wwgggGG.....',
      '....GGGGGGG.....'], 0, 5);
  }
  def('map_lm_nature', 16, 16, [nature(0), nature(1)], { idle: { frames: [0, 1], ms: 500 } });

  /* ---------- 小さい印（8×8） ---------- */
  // 今週の目安の小旗（金）。棒は 0
  def('map_flag_week', 8, 8, [
    new G(8, 8).put(0, 0, ['.0YYY...', '.0YYYY..', '.0YYY...', '.0......', '.0......', '.0......', '.0......', '000.....']),
    new G(8, 8).put(0, 0, ['.0YY....', '.0YYYY..', '.0YYYY..', '.0......', '.0......', '.0......', '.0......', '000.....'])], { idle: { frames: [0, 1], ms: 500 } });
  // 倒した印の小旗（白地に金の星）
  def('map_mark_done', 8, 8, [
    new G(8, 8).put(0, 0, ['.00000..', '.0WWWW0.', '.0WYYW0.', '.0WWWW0.', '.00000..', '.0......', '.0......', '000.....']),
    new G(8, 8).put(0, 0, ['.0000...', '.0WWW00.', '.0WYYW0.', '.0WWWW0.', '.00000..', '.0......', '.0......', '000.....'])], { idle: { frames: [0, 1], ms: 500 } });
  // ランタン柱: 0＝消えている、1・2＝ともっている
  function lamp(a, b) { return new G(8, 8).put(0, 0, ['..000...', '.0' + a + b + a + '0..', '.0' + b + a + b + '0..', '..000...', '...0....', '...0....', '...0....', '..000...']); }
  def('map_lamp', 8, 8, [lamp('g', 'G'), lamp('Y', 'V'), lamp('V', 'Y')], { idle: { frames: [0], ms: 500 }, on: { frames: [1, 2], ms: 500 } });
  // 足あと（雪の国）
  def('map_footprint', 8, 8, [new G(8, 8).put(0, 0, ['........', '..c.....', '..c.....', '........', '.....c..', '.....c..', '........', '........'])]);
  // 風車（回っている時の2コマ。止まっている絵は地形のタイル）
  var TL = (typeof window !== 'undefined' ? window : globalThis).TL;
  if (TL) def('map_windmill', 8, 8, [new G(8, 8).put(0, 0, TL.obj.windmill.r), new G(8, 8).put(0, 0, TL.obj.windmill2.r)], { idle: { frames: [0], ms: 500 }, spin: { frames: [0, 1], ms: 150 } });
})();
