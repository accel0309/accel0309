/* ペットの竜（parts/hero 4章）: コロン → ピコ → ピコル → ピコラス → ピコラード。右向き、足元は y=h−3。
   体 J j h、おなか a f、角 a f、翼 M m、目 0＋W、ほお M、額の灯のしるし V Y O。
   絵は「ぬった所」だけを書き、外側の輪郭 0 は最後にまとめて付ける（二重線にならない） */
(function () {
  'use strict';
  var PX = (typeof window !== 'undefined' ? window : globalThis).PX, G = PX.G;
  var DARK = { J: 'h', j: 'h', h: 'h', a: 'f', f: 'f', M: 'm', m: 'm' };        // 素材ごとの一番暗い色（内側の線に使う）

  function board(n, x, y, rows) { return new G(n, n).put(x || 0, y || 0, rows || []); }
  // 部品を重ねる。重なったふちは、下の素材の一番暗い色の線にする（内側に 0 は使わない）
  function over(base, p, dx, dy) {
    dx = dx || 0; dy = dy || 0;
    for (var y = -1; y <= p.h; y++) for (var x = -1; x <= p.w; x++) {
      if (p.get(x, y) !== '.') continue;
      if (p.get(x - 1, y) === '.' && p.get(x + 1, y) === '.' && p.get(x, y - 1) === '.' && p.get(x, y + 1) === '.') continue;
      var c = DARK[base.get(x + dx, y + dy)];
      if (c) base.px(x + dx, y + dy, c);
    }
    return base.blit(p, dx, dy);
  }
  function fin(g) { return g.clone().outline('0'); }                             // 仕上げ: 外側に輪郭 0
  // 息: y 行目を1行ふやして、そこから上を1ドット上げる（体が1ドットふくらむ）
  function swell(g, y) { var o = g.clone().move(0, 1, g.w, y, 0, -1); for (var x = 0; x < g.w; x++) o.a[y * g.w + x] = g.get(x, y); return o; }
  function hop(g, n) { return g.clone().move(0, n, g.w, g.h - n, 0, -n); }       // n ドット跳ねる
  // 行の帯ごとに横へずらす（たまごの傾き）[[y0, y1, dx]…]
  function lean(g, bands) { var o = g.clone(); bands.forEach(function (b) { o.move(0, b[0], g.w, b[1] - b[0] + 1, b[2], 0); }); return o; }
  function pet(id, n, frames, air) {
    var s = { id: 'pet_' + id, w: n, h: n, frames: frames.map(fin), anims: { idle: { frames: [0, 1], ms: 500 }, react: { frames: [2, 3], ms: 150 } } };
    if (air) s.air = air;
    return PX.def(s);
  }

  /* ---------- コロン（たまご 12×14）: クリームに青緑の水玉、左下に灯のしるし ---------- */
  var EGG = [
    '................',
    '......aaaa......',
    '.....aaaaaa.....',
    '....ajjaaaaa....',
    '....ajhaaaaa....',
    '...aaaaaaaaaf...',
    '...jaaaaaajjf...',
    '...haaaaaajhf...',
    '...aaaaaaaaaf...',
    '...aaYaaaaaaf...',
    '...aYOYajjaff...',
    '....aYaajhff....',
    '.....afffff.....',
    '................',
    '................',
    '................'];
  var egg = G.from(EGG);
  // 跳ねるコマ: 上に余白が無いので、水玉の無い行（5・8）をぬいて 2ドットちぢめ、底を2ドット浮かせる
  function eggHop(g) { var o = new G(16, 16), y = 0; g.rows().forEach(function (r, i) { if (i !== 5 && i !== 8) o.put(0, y++, [r]); }); return o; }
  pet('koron', 16, [
    egg,
    lean(egg, [[0, 4, 1]]),
    lean(egg, [[0, 4, -2], [5, 12, -1]]).swap({ Y: 'V' }),
    eggHop(lean(egg, [[0, 4, 2], [5, 12, 1]]))
  ], [3]);
  // 累計45時間を過ぎたら、上の方に細いひび h を1本（もうすぐ生まれる合図）
  function cracked(g, list) { var o = g.clone(); list.forEach(function (p) { o.px(p[0], p[1], 'h'); }); return o; }
  var CR1 = [[8, 1], [9, 2], [8, 3], [9, 4], [10, 5]], CR2 = CR1.concat([[6, 5], [5, 6], [6, 7], [5, 8]]);
  var CR4 = CR2.concat([[10, 7], [11, 8], [10, 9], [7, 9], [8, 10], [7, 11], [9, 6]]);
  var egg1 = cracked(egg, CR1);
  pet('koron_crack', 16, [
    egg1,
    lean(egg1, [[0, 4, 1]]),
    lean(egg1, [[0, 4, -2], [5, 12, -1]]).swap({ Y: 'V' }),
    eggHop(lean(egg1, [[0, 4, 2], [5, 12, 1]]))
  ], [3]);
  // たまごがかえる時の2コマ: ひびが2本→4本
  PX.def({ id: 'pet_koron_hatch', w: 16, h: 16, frames: [fin(cracked(egg, CR2)), fin(cracked(egg, CR4))], anims: { idle: { frames: [0, 1], ms: 300 } } });

  /* ---------- ピコ（ちびドラ 24×24）: まんまるの体で座る。角なし、小さい翼、短いしっぽ ---------- */
  var PICO = [
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '..........JJJJJJ........',
    '.....MM.JJJJJJjjjj......',
    '....MMmJJJjjjjjjjjj.....',
    '.....mmJJjjjjjjjjjj.....',
    '......JJjjjW00jjW0jj....',
    '......Jjjjj000jj00jj....',
    '......Jjjjj000jj00jhj...',
    '......Jjjjj000jj00jjj...',
    '...J..jjjjMMjjhhjjMjj...',
    '...jj.jjjjjaaaaaaajh....',
    '....jjjjjjaaaaaaaafh....',
    '.....hhjjjaaaaaaaafh....',
    '.......hjjaaaaaaafh.....',
    '........jjjhffjjjh......',
    '........jjjh..jjjh......',
    '........................',
    '........................',
    '........................'];
  var pico = G.from(PICO);
  // うれしい目「^ ^」
  var picoJoy = pico.clone().rect(11, 10, 3, 4, 'j').rect(16, 10, 2, 4, 'j').put(11, 11, ['.0.', '0.0']).put(16, 11, ['.0.', '0.0']);
  pet('pico', 24, [pico, swell(pico, 16), picoJoy, hop(picoJoy, 2)], [3]);

  /* ---------- ピコル（子ドラ 24×24）: 2本足で立つ。頭が体と同じ大きさ、小さな角2本、翼 5×5、丸まるしっぽ、額に O ---------- */
  var PICOL = [
    '........................',
    '........................',
    '........................',
    '...........a....a.......',
    '...........af...af......',
    '...........JJJJJJj......',
    '..........JJJjjjOjjj....',
    '.........JJjjW00jjW0j...',
    '.........Jjjj000jj00j...',
    '.........Jjjj000jj00j...',
    '.........Jjjj000jj00jj..',
    '.........jjMMjjjhhjjMj..',
    '..........jjjjjjjjjjh...',
    '..........hhhfffff......',
    '....JJj..jjjjaaajjj.....',
    '...Jjhjj.jjjjaaaaf......',
    '...Jjhhj.jjjjaaaaf......',
    '...jjjjjjjjjjaaaaf......',
    '....hhhhhhjjjaaaf.......',
    '.........jjj..jjj.......',
    '.........jjhh.jjhh......',
    '........................',
    '........................',
    '........................'];
  var WING5 = ['.MMM.', 'MMMMm', 'MMMMm', 'M.MMm', '...mm'], WING5UP = ['M.M..', 'MMMM.', 'MMMMm', '.MMMm', '..mmm'];
  function picol(wing, wy) { return over(board(24, 4, wy, wing), G.from(PICOL)); }       // 翼は体の後ろ
  var picol0 = picol(WING5, 8);
  pet('picol', 24, [picol0, swell(picol0, 16), picol(WING5UP, 4), hop(picol(WING5.slice().reverse(), 9), 2)], [3]);

  /* ---------- ピコラス（若ドラ 32×32）: 首が伸びてすらっと立つ。翼を背中で上へ、角3ドット、額に O＋Y ---------- */
  var LAS_BODY = [                                                               // 首・胴・足・しっぽ（左上が x=1, y=12）
    '.................jjjaa..',
    '.................jjjaa..',
    '.................jjjaa..',
    '.................jjjaa..',
    '.................jjjaa..',
    '................Jjjjaaf.',
    '..............JJjjjaaaf.',
    '.............Jjjjjjaaaaf',
    '.............Jjjjjjaaaaf',
    '.............jjjjjjaaaaf',
    'j............jjjjjjaaaaf',
    'j..........Jjjjjjjjaaaaf',
    'jj......JJjjjjjjjjjaaaf.',
    'jj....Jjjjjhhhjjjjjffff.',
    'jjh.Jjjhh.....jjj..jjj..',
    '.jjjjjhh......jjjj.jjjj.',
    '..hhh.........hhhh.hhhh.'];
  var LAS_HEAD = [                                                               // 角・顔（14×13）
    '.a...a........',
    '.af..af.......',
    '..af..af......',
    '...JJJJJJj....',
    '..JJJjjYjjj...',
    '.JJjjjjOjjjj..',
    '.JjjW00jjW0j..',
    '.Jjj000jj00j..',
    '.Jjj000jj00jhj',
    '.jjj000jj00jjj',
    '.jMMjjjhhjjMj.',
    '..jjjjjjjjjh..',
    '...hhhhhhh....'];
  var LAS_ARM = ['jj...', 'jjjj.', '.jjjj', '...jj'];
  // 翼: つけ根から指（骨 h）をのばし、あいだに まく M。下に向いたふちは影 m
  function fan(n, root, tips, dips) {
    var g = new G(n, n), pts = [root], i, x, y;
    for (i = 0; i < tips.length; i++) { pts.push(tips[i]); if (dips[i]) pts.push(dips[i]); }
    g.poly(pts, 'M');
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) if (g.get(x, y) === 'M' && g.get(x, y + 1) === '.') g.px(x, y, 'm');
    tips.forEach(function (t) { g.line(root[0] + (t[0] - root[0]) * 0.3, root[1] + (t[1] - root[1]) * 0.3, t[0], t[1], 'h'); });
    return g;
  }
  function picolas(headY) {
    var g = fan(32, [14, 18], [[11, 2], [4, 3], [1, 10]], [[8, 6], [3, 8], [7, 14]]);
    over(g, board(32, 1, 12, LAS_BODY));
    over(g, board(32, 19, 18, LAS_ARM));
    return over(g, board(32, 15, headY, LAS_HEAD));
  }
  var las0 = picolas(3);
  // 口の前に光の粒（火ではない）。光なので輪郭は付けない
  var lasSpark = fin(las0).px(30, 13, 'V').px(31, 11, 'O').px(31, 15, 'V');
  PX.def({ id: 'pet_picolas', w: 32, h: 32, frames: [fin(las0), fin(swell(las0, 21)), fin(picolas(1)), lasSpark], anims: { idle: { frames: [0, 1], ms: 500 }, react: { frames: [2, 3], ms: 150 } } });

  /* ---------- ピコラード（成竜 48×48）: 体を起こして座る。翼を肩から上へ大きく広げ、しっぽが足元を回る。角4本の冠、額に金のひし形 ---------- */
  var LARD_BODY = [                                                              // 胴・もも・足・しっぽ（左上が x=8, y=21）
    '...............jjjaaaaf..............',
    '..............Jjjaaaaaaf.............',
    '.............Jjjaaaaaaaaf............',
    '............Jjjjffffffffff...........',
    '............Jjjjaaaaaaaaaaf..........',
    '...........Jjjjjaaaaaaaaaaf..........',
    '...........Jjjjjffffffffffff.........',
    '...........Jjjjjaaaaaaaaaaaf.........',
    '..........Jjjjjjaaaaaaaaaaaf.........',
    '..........Jjjjjjfffffffffffff........',
    '..........jhhhhhaaaaaaaaaaaaf........',
    '.........JJJJJJjhaaaaaaaaaaaf........',
    '........JJJJJjjjjhfffffffffff........',
    '.......JJJJjjjjjjjhaaaaaaaaaf........',
    '.......JJjjjjjjjjjjhaaaaaaaaf........',
    '.......Jjjjjjjjjjjjhfffffffff........',
    '.......Jjjjjjjjjjjjhaaaaaaaaf........',
    '...Jjjjjjjjjjjjjjjjhaaaaaaaaf........',
    '..Jjjjjjjjjjjjjjjjjhfffffffff........',
    '.JjjjjjjjjjjjjjjjjjJJJJaaaaaf.......j',
    'JjjjjjhhhhhhhhhhhhJJjjjjjfffJJj....jj',
    'JJJJJJJJJJjjjjjjhjjjjjjjjjhjjjjjj.jjh',
    'jjjjjjjjjjjjjjjjhjjjhjjhjjhjjhjjjhjj.',
    '.hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh..'];
  var LARD_HEAD = [                                                              // 角4本・顔（20×19）
    '......a.....a.......',
    '......a.....a.......',
    '......af...af.......',
    '......af...af.......',
    '.a....af...af....a..',
    '.af...JJJJJJj...af..',
    '..afJJJJJjVjjjjaf...',
    '..JJJJjjjVYVjjjjj...',
    '.JJJjjjjVYOYVjjjjj..',
    '.JJjjjjjjVYVjjjjjj..',
    '.Jjjjj00jjVjj0jjjj..',
    '.Jjjj0WW0jjj0W0jjj..',
    '.Jjjj0W00jjj000jjjj.',
    '.jjjj0000jjj000jjjhj',
    '.jjjjj00jjjjj0jjjjjj',
    '.jjMMMjjjhjjhjjMMjjj',
    '..jjjjjjjjhhjjjjjjh.',
    '...jjjjjjjjjjjjhh...',
    '.....hhhhhhhhh......'];
  var LARD_GLOW = ['...V...', '..VWV..', '.VWYWV.', 'VWYOYWV', '.VWYWV.', '..VWV..', '...V...'];   // 強く光るしるし
  var LARD_ARM = ['JJj.....', 'jjjjjj..', '.hjjjjjj', '...hhjjh'], LARD_ARM2 = ['jjj..', 'hjjjj', '..hjh'];
  function picolard(hx, hy, open) {
    var g = open ? fan(48, [33, 27], [[40, 3], [46, 6], [46, 16]], [[42, 8], [45, 12], [40, 21]])                  // 奥の翼
                 : fan(48, [33, 27], [[39, 5], [44, 8], [45, 16]], [[41, 9], [43, 13], [39, 21]]);
    g.blit(open ? fan(48, [21, 27], [[15, 2], [6, 1], [1, 9]], [[11, 6], [4, 7], [9, 20]])                          // 手前の翼
                : fan(48, [21, 27], [[16, 4], [8, 3], [3, 10]], [[12, 7], [6, 8], [10, 19]]), 0, 0);
    over(g, board(48, 8, 21, LARD_BODY));
    over(g, board(48, 21, 26, LARD_ARM)); over(g, board(48, 34, 27, LARD_ARM2));
    over(g, board(48, hx, hy, LARD_HEAD));
    return open ? g.put(hx + 7, hy + 5, LARD_GLOW) : g;
  }
  var lard0 = picolard(18, 4);
  pet('picolard', 48, [lard0, swell(lard0, 28), picolard(20, 7), picolard(18, 4, true)]);

  /* ---------- 上に出す小さな印（8×8。浮かぶので足元の線なし） ---------- */
  function mark(id, rows) { return PX.def({ id: 'mark_' + id, w: 8, h: 8, foot: false, frames: [board(8, 0, 0, rows).outline('0')] }); }
  mark('heart', [
    '........',
    '.MM.MM..',
    '.MMMMm..',
    '.MMMmm..',
    '..Mmm...',
    '...m....']);
  mark('note', [
    '........',
    '....WW..',
    '....W.W.',
    '....W...',
    '..WWW...',
    '..WWW...']);
  mark('spark', [
    '........',
    '...V....',
    '...V....',
    '.VVWVV..',
    '...V....',
    '...V....']);
})();
