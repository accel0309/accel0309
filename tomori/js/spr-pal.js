/* 仲間24人（32×32・右向き・足元 y=29・コマは idle0 / idle1 / joy）。parts/party 4章の見た目の表のとおり。
   人は「共通の体（主人公と同じ体つき）＋ 髪 ＋ 帽子 ＋ 服の色 ＋ 持ち物」で作る。人でない5人と幽霊の騎士は別に描く。
   背丈は主人公の見習いを26として、足りない分は体の行を抜いて頭を下げる。絵は輪郭なしで重ねて、最後に外側だけ 0 で囲む。
   役の文字: H K N＝上着の光・中・影 / Q U＝えり / Z n＝ベルト / 7 8＝ズボン / 9 I＝くつ / T t x＝髪（色は人ごとに入れ替える） */
(function () {
  'use strict';
  var PX = (typeof window !== 'undefined' ? window : globalThis).PX, G = PX.G;

  var FACE = ['sSSSSSSSS', 'sSS.SSS.S', 'sSS.SSS.S', 'sSSSSSSSS', '.sSSSSSS.', '..sSSSSS.', '...ssss..'];           // 置く所 (11,9)。目・ほっぺ・口はあとで
  var SKULL = [[10, 16], [8, 18], [7, 19], [6, 19], [6, 19], [6, 19], [6, 10], [6, 10], [6, 10], [7, 10], [8, 11], [10, 12]];   // y=3〜14
  var HAIR = {
    short: ['.....ttttttt...', '...ttTTttttttt.', '..ttTTTTtTTtttt', '.tttttttttttttx', '.tTtttttttttttx', 'ttTttttxtttxttx', 'ttttttx.x..x..x', 'tttttx.........', '.ttttx.........', '.ttttx.........', '.xttx..........', '..xx...........'],
    bob: ['.....ttttttt...', '...ttTTttttttt.', '..ttTTTTtTTtttt', '.tttttttttttttx', '.tTtttttttttttx', 'ttTttttxttttxtx', 'ttttttx.xx..x.x', 'tttttx.........', 'tttttx.........', 'tttttx.........', 'tTtttx.........', '.xtttx.........', '..xxx..........'],
    flat: ['.....ttttttt...', '...ttttttttttt.', '..ttTTTTTTttttx', '.ttTttttttttttx', '.tttttttttttttx', 'tttttttttttxxxx', 'tttttx.........', 'tttttx.........', '.ttttx.........', '.xttx..........', '..xx...........'],
    spiky: ['...t...t..t....', '..tt..tTt.tt.t.', '..tTt.tTttTttt.', '.ttTTtTTtTTtttt', '.tttttttttttttx', '.tTtttttttttttx', 'ttTttttxtttxttx', 'ttttttx.x..x..x', 'tttttx.........', '.ttttx.........', '.xttx..........', '..xx...........'],
    side: ['.......xtttx...', '.....xttttttx..', '....xtttttttx..', '....ttx........', '...ttx.........', '...tx..........', '...tx..........', '....x..........']      // 帽子の下からのぞく後ろ髪（置く所は同じ）
  };
  var BODY = ['...QQQQQQU.', '.KKHHKKNHK.', 'KNKHKKKNHK.', 'KNKHKKKKNK.', 'KNNHKKKKNN.', 'SsZZZZZnZZ.', '..KHKKKKNN.', '..778.778..', '..778.778..', '..888.888..', '..9II.99I..', '..9II.99I..', '..9III999I.'];   // y=16〜28、置く所 x=8
  var ROBE = ['.KKHKKKKNN.', '.KHHKKKKNN.', '.KHKKKKKNNK', 'KKHKKKKKNNK', 'KKHKKKKKKNN', 'KHHKKKKKKNN', 'KHKKKNKKKNN'];                 // 長い服（y=22〜28 を置きかえる）
  var SKIRT = ['.KKHKKKKNN.', '.KHHKKKKNNK', 'KKHKKKKKNNK'];                                                                           // ひざ丈（y=22〜24 を置きかえる）
  var CUT = [8, 3, 7, 2, 10], ADD = [3, 8];

  function map3(a, keys) { var m = {}; keys.split('').forEach(function (k, i) { if (a[i]) m[k] = a[i]; }); return m; }
  function mix() { var m = {}; for (var i = 0; i < arguments.length; i++) { var o = arguments[i]; if (o) Object.keys(o).forEach(function (k) { m[k] = o[k]; }); } return m; }

  // 前の腕。手の位置 [x, y] を返す
  function arm(g, pose, sy, c, sk, len) {
    var K = c[1], N = c[2] || c[1], S1 = sk.S, S2 = sk.s, i;
    if (pose === 'none') return [18, sy + 3];
    if (pose === 'fwd') { g.hline(17, sy + 2, 4, K).hline(17, sy + 3, 4, N).px(21, sy + 2, S1).px(22, sy + 2, S1).px(21, sy + 3, S1).px(22, sy + 3, S2); return [22, sy + 2]; }
    if (pose === 'up') { for (i = 0; i < 4; i++) g.px(17 + i, sy + 1 - i, K).px(18 + i, sy + 1 - i, N).px(17 + i, sy + 2 - i, N); g.px(21, sy - 3, S1).px(22, sy - 3, S2).px(21, sy - 4, S1).px(22, sy - 4, S1); return [22, sy - 4]; }
    if (pose === 'hip') { g.px(17, sy + 1, N).px(18, sy + 1, K).px(19, sy + 2, K).px(18, sy + 2, N).px(18, sy + 3, K).px(17, sy + 3, S1).px(17, sy + 4, S2); return [17, sy + 4]; }
    if (pose === 'chest') { g.px(17, sy + 1, K).px(17, sy + 2, N).px(16, sy + 2, K).px(15, sy + 3, S1).px(16, sy + 3, S2); return [15, sy + 3]; }
    for (i = 1; i <= len; i++) g.px(17, sy + i, N).px(18, sy + i, K);
    g.px(17, sy + len + 1, S1).px(18, sy + len + 1, S2);
    return [18, sy + len + 1];
  }
  // 目と口。e: open / shut（にっこり） / wink / line / sleepy / none
  function eyes(g, dy, e, o) {
    var y = 10 + dy, k = o.eye || '0';
    function open(x) { g.px(x, y, k).px(x, y + 1, k); }
    function shut(x) { g.px(x, y + 1, '0').px(x + 1, y + 1, '0'); }                                       // とじた目は短い横線
    if (e === 'none') return;
    if (e === 'shut') { shut(14); shut(18); }
    else if (e === 'wink') { open(14); shut(18); }
    else if (e === 'line') { g.hline(13, y + 1, 3, '0').hline(17, y + 1, 3, '0'); g.px(13, y + 2, o.sk.S).px(18, y + 2, o.sk.S); }
    else if (e === 'sleepy') { g.px(14, y + 1, k).px(18, y + 1, k).hline(13, y, 3, o.sk.s).hline(17, y, 3, o.sk.s); }
    else { open(14); open(18); }
  }

  // 人を1コマ描く。o＝見た目、f＝0 ふつう / 1 息 / 2 よろこび
  function person(o, f) {
    var g = new G(32, 32), d = 26 - o.h, i;
    var rows = BODY.slice();
    function low(r) { return r.replace(/H/g, '<').replace(/K/g, '=').replace(/N/g, '>'); }                 // 下の服は別の役の文字にして、色を分ける
    if (o.robe) rows = rows.slice(0, 6).concat(ROBE.map(low)); else if (o.skirt) rows = rows.slice(0, 6).concat(SKIRT.map(low), rows.slice(9));
    if (d > 0) CUT.slice(0, d).sort(function (a, b) { return b - a; }).forEach(function (k) { rows.splice(k, 1); });
    if (d < 0) ADD.slice(0, -d).sort(function (a, b) { return b - a; }).forEach(function (k) { rows.splice(k, 0, rows[k]); });
    var up = f === 2 && o.jump ? o.jump : 0, bob = f === 1 && !o.float ? 1 : 0;
    var by = 29 - rows.length - up - (o.float && f === 1 ? 1 : 0), sy = by + 1, dy = by - 16 + bob;
    var sk = o.sk = map3(o.skin || ['S', 's', 'k'], 'Ssk'), top = o.top, joy = f === 2;
    var m = mix(sk, map3(top, 'HKN'), map3(o.collar || [top[0], top[2] || top[1]], 'QU'), map3(o.belt || ['x', 'Y'], 'Zn'), map3(o.legs || ['G', '1'], '78'), map3(o.boots || ['x', 'X'], '9I'));
    var c = { f: f, joy: joy, dy: dy, by: by, sy: sy, d: d, g: g };
    if (o.back) o.back(g, c);
    g.put(8, by, rows, mix(m, map3(o.robe ? (o.robe === true ? top : o.robe) : o.skirt || top, '<=>')));
    if (o.wear) o.wear(g, c);
    // 頭
    SKULL.forEach(function (r, k) { for (var x = r[0]; x <= r[1]; x++) g.px(x, 3 + k + dy, x < 9 ? sk.s : sk.S); });
    g.put(11, 9 + dy, FACE, sk);
    if (o.cheek !== false) g.px(13, 12 + dy, 'M').px(18, 12 + dy, 'M');
    var e = joy ? (o.joyEyes || 'shut') : (f === 1 && o.eyes1) || o.eyes || 'open';
    eyes(g, dy, e, o);
    var mouth = joy ? (o.joyMouth || 'smile') : o.mouth || 'dot';
    if (mouth === 'dot') g.px(16, 13 + dy, sk.k);
    else if (mouth === 'smile') g.px(15, 13 + dy, sk.k).px(16, 13 + dy, sk.k);
    else if (mouth === 'grin') g.px(14, 13 + dy, sk.k).px(15, 13 + dy, 'W').px(16, 13 + dy, 'W').px(17, 13 + dy, 'W').px(18, 13 + dy, sk.k);
    else if (mouth === 'o') g.px(16, 13 + dy, '0').px(16, 14 + dy, sk.k);
    if (o.hair) g.put(5, 3 + dy, HAIR[o.hair], map3(o.hairC, 'Ttx'));
    if (o.hat) o.hat(g, c);
    c.hand = arm(g, (joy ? o.joyArm : o.arm) || 'down', sy, o.sleeve || top, sk, Math.max(1, 3 - Math.min(2, Math.max(0, d - 1))));
    if (o.front) o.front(g, c);
    g.outline('0');
    if (o.fx) o.fx(g, c);
    return g;
  }
  function def(id, head, fr) { PX.def({ id: 'pal_' + id, w: 32, h: 32, face: 'right', head: head, air: fr.air, foot: fr.foot, anims: { idle: { frames: [0, 1], ms: 500 }, joy: { frames: [2], ms: 600 } }, frames: fr.frames }); }
  function human(id, o) { def(id, [4, Math.max(0, 26 - o.h + 1)], { frames: [person(o, 0), person(o, 1), person(o, 2)], air: o.jump ? [2] : null }); }
  function beast(id, head, fn, air) { def(id, head, { frames: [0, 1, 2].map(function (f) { var g = new G(32, 32); fn(g, f); g.outline('0'); if (fn.fx) fn.fx(g, f); return g; }), air: air }); }
  // よく使う小物
  function stick(g, x, y0, y1, k) { g.vline(x, y0, y1 - y0 + 1, k); }
  function note(g, x, y, k) { g.px(x, y, k).px(x, y + 1, k).px(x, y + 2, k).px(x - 1, y + 2, k).px(x + 1, y, k); }
  function spark(g, x, y, k) { g.px(x, y, k).px(x - 1, y, k).px(x + 1, y, k).px(x, y - 1, k).px(x, y + 1, k); }

  /* ================= 雪 ================= */
  human('snow_a', { h: 24, top: ['E', 'e', 'D'], skirt: ['E', 'e', 'D'], legs: ['x', 'X'], boots: ['x', 'X'], hair: 'bob', hairC: ['T', 't', 'x'], arm: 'fwd', joyArm: 'chest',
    back: function (g, c) { var w = c.f === 1 ? 1 : 0; g.rect(7, c.sy, 2, 8, 'R').vline(8, c.sy + 1, 7, 'r').px(7 - w, c.sy + 8, 'R').px(8 - w, c.sy + 8, 'r'); },                // マフラーのすそ（後ろに垂れる）
    hat: function (g, c) { g.put(5, 1 + c.dy, ['......ii.......', '.....iiic......', '.....iiiiiic...', '...iiiiiiiiiic.', '..iiiiiiiiiiicc', '.iiiiiiiiiiiicc', '.cicicicicicicc']); },
    wear: function (g, c) { g.hline(11, c.by - 1, 8, 'R').hline(11, c.by, 8, 'R').px(18, c.by, 'r').px(11, c.by, 'r'); g.line(16, c.sy, 11, c.sy + 4, 'x'); g.rect(8, c.sy + 4, 4, 4, 'T').hline(8, c.sy + 4, 4, 'x').px(11, c.sy + 7, 'x'); },
    front: function (g, c) { var h = c.hand, x = c.joy ? h[0] - 1 : h[0], y = h[1] - 3; g.px(x, y, 'x').px(x, y + 1, 'C').px(x, y + 2, 'B').px(x + 1, y + 1, 'W').px(x + 1, y + 2, 'B'); } });
  human('snow_b', { h: 24, top: ['b', 'u', '1'], legs: ['x', 'X'], boots: ['X', '1'], cheek: false, arm: 'fwd', joyArm: 'up', joyEyes: 'wink', mouth: 'none', joyMouth: 'none',
    hat: function (g, c) { g.put(5, 2 + c.dy, ['.....TTTTTTT...', '...TTtTTtTTtTt.', '..TtTTtTTtTTtTt', '.tTTtTTtTTtTTtx', '.TtTTtTTtTTtTtx', '.xtxtxtxtxtxtxx']); g.put(6, 8 + c.dy, ['wwww', 'wwww', 'wWww', '.ww.']);
      g.hline(13, 9 + c.dy, 3, 'W').hline(17, 9 + c.dy, 3, 'W'); },                                                                    // 白いまゆ
    front: function (g, c) { var y = 12 + c.dy, w = c.f === 1 ? 1 : 0, h = c.hand;
      g.put(12, y, ['.WWWWWWW', 'WWWWWWWW', 'wWWWWWWW', 'wWWWWWWw', '.wWWWWWw', '.wWWWWw.', '..wWWw..']); g.px(15 + w, y + 7, 'W').px(16 + w, y + 7, 'w');   // 胸までのひげ
      g.rect(9, c.sy + 4, 3, 2, 'T').px(10, c.sy + 6, 'x');                                                                          // 腰の木づち
      g.vline(h[0], h[1] - 4, 4, 'x').rect(h[0], h[1] - 7, 2, 3, 'w').px(h[0] + 1, h[1] - 7, 'W'); } });                              // 大きなのみ（よろこびは高く上げる）

  /* ================= 灯火 ================= */
  human('lamp_a', { h: 21, top: ['a', 'f', 'T'], legs: ['x', 'X'], hair: 'short', hairC: ['T', 't', 'x'], arm: 'fwd', joyArm: 'up',
    hat: function (g, c) { g.put(4, c.dy - 3, ['............oo...', '...........OOo...', '..........OOOo...', '........OOOOo....', '.......OOOOOo....', '......OOOOOOOo...', '....OOOOOOOOOOo..', '..oOOOOOOOOOOOOo.', 'ooooooooooooooooo']); },
    wear: function (g, c) { g.rect(12, c.sy, 5, 5, 'T').vline(16, c.sy, 5, 'x').px(13, c.sy + 2, '1').px(15, c.sy + 4, '1'); },
    front: function (g, c) { var h = c.hand, x = c.joy ? h[0] - 1 : h[0] + 1, y = c.joy ? h[1] - 6 : Math.min(h[1] - 1, 22), v = c.f === 1 ? 'Y' : 'V';
      g.px(x + 2, y, 'z'); g.rect(x, y + 1, 5, 5, 'y').rect(x + 1, y + 2, 3, 3, c.f === 1 ? 'O' : 'Y').px(x + 2, y + 3 - (c.f === 1 ? 1 : 0), v).hline(x, y + 5, 5, 'z'); } });
  human('lamp_b', { h: 26, top: ['a', 'f', 'T'], skin: ['s', 'k', 'x'], legs: ['G', '1'], hair: 'short', hairC: ['O', 'o', 'x'], cheek: false, arm: 'chest', joyArm: 'hip', joyEyes: 'open', joyMouth: 'grin',
    back: function (g, c) { if (c.joy) return; var w = c.f === 1 ? 1 : 0; g.line(17, c.sy + 2, 6, 6 + c.dy, 'T').line(17, c.sy + 3, 6, 7 + c.dy, 'x'); g.rect(1, 1 + c.dy + w, 8, 6, 'T').rect(1, 5 + c.dy + w, 8, 2, 'x').vline(1, 1 + c.dy + w, 6, 'g').vline(8, 1 + c.dy + w, 6, 'G'); },
    hat: function (g, c) { g.rect(6, 5 + c.dy, 14, 3, 'B').hline(6, 7 + c.dy, 14, 'b').rect(4, 7 + c.dy, 2, 3, 'B').px(4, 9 + c.dy, 'b'); },
    wear: function (g, c) { g.rect(12, c.sy + 1, 5, 5, 't').vline(16, c.sy + 1, 5, 'x'); },
    front: function (g, c) { if (!c.joy) { g.line(15, c.sy + 2, 10, c.sy - 2, 'T'); return; } g.rect(22, 22, 8, 6, 'T').rect(22, 26, 8, 2, 'x').vline(22, 22, 6, 'g').vline(29, 22, 6, 'G'); g.rect(25, 12, 2, 10, 'T').vline(26, 12, 10, 'x'); } });

  /* ================= 森 ================= */
  human('forest_a', { h: 25, top: ['e', 'D', 'd'], legs: ['x', 'X'], boots: ['x', 'X'], arm: 'down', joyArm: 'fwd', joyEyes: 'wink', joyMouth: 'dot',
    back: function (g, c) { g.rect(6, c.sy, 4, 9, 'D').vline(6, c.sy, 9, 'd').px(7, c.sy + 9, 'D').px(9, c.sy + 9, 'D'); if (!c.joy) { g.line(4, 6 + c.dy, 3, 14 + c.dy, 'T').line(3, 14 + c.dy, 5, 24, 'T').line(5, 24, 9, 27, 'x'); g.line(5, 6 + c.dy, 9, 27, 'w'); } },
    hat: function (g, c) { g.put(4, 1 + c.dy, ['..dd............', '..dDDDDDDDDD....', '.dDDDDDDDDDDDD..', '.dDDDDDDDDDDDDD.', 'dDDDDDDDDDDDDDDd', 'dDDDDDDDDDDDDDDd', 'dDDDDDddddddddd.', 'dDDDDd..........', 'dDDDDd..........', 'dDDDDd..........', 'dDDDDd..........', '.dDDDd..........', '..ddd...........']);
      g.hline(11, 8 + c.dy, 9, 'k').hline(11, 9 + c.dy, 9, 's');                                                                     // フードの影
      var w = c.f === 1 ? 1 : 0; g.put(10, 8 + c.dy, ['LL', 'LE', 'LE', 'LE', 'E.']); g.px(10 - w, 7 + c.dy, 'L').px(9 - w, 6 + c.dy, 'L'); },   // こぼれる髪と葉の飾り
    front: function (g, c) { if (!c.joy) return; var h = c.hand; g.line(h[0] + 1, h[1] - 8, h[0] + 3, h[1] - 3, 'T').line(h[0] + 3, h[1] - 3, h[0] + 3, h[1] + 3, 'T').line(h[0] + 3, h[1] + 3, h[0] + 1, h[1] + 8, 'x'); g.line(h[0] + 1, h[1] - 8, h[0] + 1, h[1] + 8, 'w'); } });
  var noko = function (g, f) {                                                                                                       // きのこ族（かさは茶色の平たい形）
    var u = f === 1 ? 1 : 0, j = f === 2 ? 1 : 0, cy = 13 - u - j;
    g.put(3, cy, ['........TTTTTTTTT.........', '.....TTTTTTTTTTTTTTT......', '..TTTTTTtTTTTTTtTTTTTTT...', '.TTtTTTTTTTTTTTTTTTTtTTt..', 'tTTTTTTTtTTTTTTTTTTTTTTtx.', 'tttttttttttttttttttttttxx.', '.xaaaaaaaaaaaaaaaaaaaaax..']);
    g.put(6, cy - 1, ['...LL......EL.....', '..LEEL...LEEEL..LE']); g.px(4, cy + 4, 'E').px(5, cy + 5, 'E').px(24, cy + 4, 'E').px(26, cy + 5, 'E');   // かさの上とふちの苔
    g.rect(10, 20, 12, 7, 'a').vline(10, 20, 7, 'f').hline(10, 26, 12, 'f').px(10, 20, '.').px(21, 26, '.');
    g.px(16, 22, '0').px(16, 23, '0').px(20, 22, '0').px(20, 23, '0');
    g.hline(14, 21, 4, 'W').px(13, 22, 'W').px(13, 23, 'w').hline(19, 21, 3, 'W').px(22, 22, 'W').px(22, 23, 'w');                    // 白い長いまゆ
    g.put(15, 24, ['WWWWWW', '.wWWw.', '..ww..']);
    g.rect(12, 27, 3, 2, 'f').rect(17, 27, 3, 2, 'f');
    var sx = 25, top = f === 2 ? 4 : 8;                                                                                              // 背より長い曲がった杖
    g.vline(sx, top + 2, 27 - top - (f === 2 ? 6 : 0), 't').px(sx - 1, top + 1, 't').px(sx - 2, top, 't').px(sx - 3, top, 'x').px(sx - 4, top + 1, 'x').px(sx - 4, top + 2, 'x');
    g.px(sx - 1, f === 2 ? 20 : 23, 'f').px(sx - 2, f === 2 ? 21 : 23, 'f');
  };
  beast('forest_b', [8, 11], noko);

  /* ================= 花 ================= */
  human('flower_a', { h: 26, top: ['R', 'r', 'q'], collar: ['W', 'w'], legs: ['x', 'X'], boots: ['X', '1'], hair: 'short', hairC: ['T', 't', 'x'], arm: 'hip', joyArm: 'fwd', jump: 0,
    back: function (g, c) { if (c.joy) return; g.ell(6, c.sy + 5, 3, 4, 'T').px(5, c.sy + 4, 'x').px(6, c.sy + 5, 'x').vline(8, c.sy + 3, 5, 'x'); g.line(8, c.sy + 2, 20, c.sy - 5, 'x').line(9, c.sy + 2, 21, c.sy - 5, 'T'); g.px(21, c.sy - 6, 'x').px(22, c.sy - 6, 'x'); },
    hat: function (g, c) { var w = c.f === 1 ? 1 : 0; g.put(2, 2 + c.dy, ['........rrrrrrr.......', '.......rrrrrrrrrq.....', '......rrRRrrrrrrrq....', '......rRRrrrrrrrrq....', '.qqrrrrrrrrrrrrrrrrrq.', 'qrrrrrrrrrrrrrrrrrrrrq']);
      g.line(7, 5 + c.dy, 3 - w, c.dy, 'Y').line(6, 5 + c.dy, 2 - w, 1 + c.dy, 'y').px(4 - w, c.dy - 1, 'Y'); },                       // 後ろにぴょんと立つ羽根
    front: function (g, c) { if (!c.joy) return; var h = c.hand; g.ell(h[0] - 1, h[1] + 3, 3, 3, 'T').px(h[0] - 1, h[1] + 3, 'x').line(h[0] + 1, h[1], h[0] + 6, h[1] - 5, 'x'); },
    fx: function (g, c) { if (c.joy) { note(g, 26, 4, 'W'); note(g, 29, 9, 'W'); } } });
  human('flower_b', { h: 23, top: ['L', 'E', 'e'], skirt: ['L', 'E', 'e'], legs: ['S', 's'], boots: ['x', 'X'], hair: 'bob', hairC: ['M', 'M', 'm'], arm: 'chest', joyArm: 'fwd',
    hat: function (g, c) { g.put(6, 3 + c.dy, ['....Y.W.m.Y...', '..mYWmYWmYWmY.', '.W..........W.']); },                                // 花の冠
    wear: function (g, c) { g.rect(12, c.sy + 1, 5, 7, 'W').vline(16, c.sy + 1, 7, 'w'); g.put(8, c.sy + 4, ['wG', 'wG', 'G.', 'G.']); },   // エプロンと腰のはさみ
    front: function (g, c) { var h = c.hand, x = c.joy ? h[0] - 1 : h[0] - 3, y = h[1] - 1; g.rect(x, y, 4, 4, 'g').vline(x + 3, y, 4, 'G').px(x + 4, y, 'g').px(x + 5, y - 1, 'g').px(x + 6, y - 1, 'G').px(x - 1, y + 1, 'G'); },
    fx: function (g, c) { var h = c.hand; if (c.joy) g.px(h[0] + 6, h[1], 'C').px(h[0] + 7, h[1] + 3, 'C').px(h[0] + 5, h[1] + 5, 'C'); else if (c.f === 1) g.px(h[0] + 4, h[1] + 1, 'C'); } });

  /* ================= 風 ================= */
  human('wind_a', { h: 24, top: ['T', 't', 'x'], collar: ['W', 'w'], legs: ['b', 'u'], boots: ['x', 'X'], hair: 'short', hairC: ['a', 'a', 'f'], arm: 'fwd', joyArm: 'up', jump: 2,
    back: function (g, c) { var w = c.f === 1 ? 1 : 0, y = 5 + c.dy - (c.joy ? 2 : 0);
      g.put(1 - w, y, ['...aa.', '.aaaaa', 'aaaaf.', 'aaff..', '.af...', '..f...']);                                                    // 高いポニーテール
      g.put(4 - w, c.by - 1 - (c.joy ? 2 : 0), ['CCCC.', '.CBBC', '..BB.']); },                                                        // なびくスカーフ
    wear: function (g, c) { g.hline(11, c.by, 7, 'C').px(17, c.by, 'B'); },
    front: function (g, c) { var h = c.hand, x = h[0] + 1; if (c.joy) { stick(g, x, 3, 27 - 6, 'x'); g.put(x - 1, 0, ['.w.', '.w.', 'www', '.w.']); } else { stick(g, x, 4, 28, 'x'); g.put(x - 1, 1, ['.w.', '.w.', 'www', '.w.']); } } });
  human('wind_b', { h: 21, top: ['B', 'b', 'u'], legs: ['t', 'x'], boots: ['x', 'X'], hair: 'spiky', hairC: ['O', 'O', 'o'], arm: 'hip', joyArm: 'up', joyEyes: 'none', joyMouth: 'grin',
    back: function (g, c) { var w = c.f === 1 ? 1 : 0; if (c.joy) { g.poly([[4, 2], [28, 4], [16, 16]], 'W'); g.line(4, 2, 16, 16, 'x').line(28, 4, 16, 16, 'w').line(16, 3, 16, 16, 'x'); return; }
      var b = Math.min(27, c.sy + 6); g.poly([[3 - w, 6 + c.dy], [9, b], [2, b - 2]], 'W'); g.line(3 - w, 6 + c.dy, 9, b, 'x').line(2, b - 2, 9, b, 'w'); },   // たたんだ三角の凧
    hat: function (g, c) { var y = (c.joy ? 9 : 6) + c.dy; g.hline(7, y + 1, 13, 'z'); g.put(12, y, ['yyy.yyy', 'yCy.yCy', 'yyy.yyy']); g.px(15, y + 1, 'y'); },      // ゴーグル（joy で目に下ろす）
    wear: function (g, c) { g.put(9, c.sy + 3, ['g', 'g', 'G']); } });

  /* ================= 水 ================= */
  var ruu = function (g, f) {                                                                                                        // カワウソ族の船頭（細長い体と平たい笠）
    var t = f === 1 ? 1 : 0, j = f === 2;
    if (!j) { g.line(3, 7, 27, 23, 'T').line(3, 8, 27, 24, 'x'); g.put(0, 3, ['.TT..', 'TTTT.', 'TTxTT', '.TxxT', '..xx.']); }                 // 肩にかついだ長い櫂
    g.put(2, 21 - t, ['.tt.......', 'tttt......', 'xtttt.....', '.xtttttt..', '..xxtttttt', '....xxxxxt']);                              // 太いしっぽ
    if (j) g.px(1, 20, 't').px(2, 20, 't');
    g.rect(11, 19, 8, 8, 't').vline(11, 19, 8, 'x').rect(14, 21, 5, 6, 'a').vline(18, 22, 5, 'f');                                     // 体・おなか
    g.rect(11, 19, 8, 4, 'u').vline(11, 19, 4, '1').hline(11, 22, 8, '1').rect(15, 20, 3, 3, 'a');                                     // 上着
    g.rect(11, 27, 3, 2, 't').px(13, 28, 'x').rect(16, 27, 3, 2, 't').px(18, 28, 'x');
    g.rect(11, 13, 9, 6, 't').vline(11, 13, 6, 'x').rect(17, 15, 5, 4, 'a').hline(17, 18, 5, 'f').px(22, 16, '0').px(21, 16, 'a').px(16, 15, '0').px(20, 14, '0');   // 頭・口のまわり・鼻・点の目
    g.px(11, 12, 't').px(12, 12, 'x');
    g.put(6, 9, ['.......aaaaa........', '....aaaaaaaaaaf.....', '.aaaaaaaaaaaaaaaaff.', 'afffffffffffffffffff']);                        // 平たい笠
    if (j) { g.vline(23, 3, 25, 'T').vline(24, 3, 25, 'x'); g.put(21, 0, ['.TTTx.', 'TTTTxx', 'TTTTxx', '.TTxx.']); g.px(22, 20, 't').px(22, 21, 't'); }
    else { g.px(19, 22, 't').px(20, 21, 't'); }
  };
  beast('water_a', [7, 8], ruu);
  human('water_b', { h: 26, top: ['j', 'h', 'd'], robe: true, collar: ['b', 'u'], hair: 'flat', hairC: ['1', 'X', '1'], cheek: false, arm: 'fwd', joyArm: 'up', joyEyes: 'open',
    back: function (g, c) { g.put(5, c.by - 2, ['.jjj', 'jjhh', 'jhhd', '.hd.']); },                                                    // 背中に下ろしたフード
    hat: function (g, c) { var y = 9 + c.dy, s = c.f === 1; g.hline(13, y, 3, 'w').hline(13, y + 3, 3, 'w').px(12, y + 1, 'w').px(12, y + 2, 'w').px(16, y + 1, 'w').hline(17, y, 3, 'w').hline(17, y + 3, 3, 'w'); if (s) g.px(15, y + 1, 'W'); },   // まるいめがね
    wear: function (g, c) { g.vline(13, c.sy, 11, 'b').vline(14, c.sy + 1, 4, 'u'); g.put(9, c.sy + 4, ['.y.', 'y.y', 'YYY', 'Y.Y', 'y.y']); },                    // 前あきと腰の鍵束
    front: function (g, c) { var h = c.hand; if (c.joy) { g.put(h[0] - 1, h[1] - 5, ['.Y.', 'Y.Y', '.Y.', '.Y.', '.YY']); g.rect(13, c.sy + 2, 3, 3, 'Y').px(14, c.sy + 3, 'V'); } else stick(g, h[0] + 1, 2, 28, 'x'); } });

  /* ================= 星 ================= */
  human('star_a', { h: 28, top: ['W', 'W', 'w'], skin: ['s', 'k', 'x'], legs: ['u', '1'], boots: ['x', 'X'], belt: ['x', 'y'], hair: 'short', hairC: ['x', 'X', '1'], cheek: false, arm: 'none', joyArm: 'up', joyEyes: 'open', joyMouth: 'grin', mouth: 'none',
    back: function (g, c) { g.rect(5, c.sy, 4, 6, 'W').vline(5, c.sy, 6, 'w').hline(5, c.sy + 1, 4, 'b').hline(5, c.sy + 3, 4, 'b').rect(5, c.sy + 6, 3, 2, 's'); },   // 広い肩と太い後ろの腕
    hat: function (g, c) { g.rect(6, 5 + c.dy, 14, 2, 'R').hline(6, 6 + c.dy, 14, 'r').put(3, 6 + c.dy, ['RR.', '.Rr', '..r']); },
    wear: function (g, c) { for (var y = c.sy + 1; y < c.sy + 5; y += 2) g.hline(9, y, 9, 'b'); g.rect(18, c.sy, 2, 5, 'W').vline(19, c.sy, 5, 'w').hline(18, c.sy + 1, 2, 'b').hline(18, c.sy + 3, 2, 'b'); },
    front: function (g, c) { var y = 12 + c.dy; g.put(11, y, ['XxxxxxxxX', 'XxxxxxxxX', '.XxxxxxX.', '..XxxxX..']); if (c.joy) g.hline(14, y, 4, 'W');                 // もじゃもじゃひげ
      var cx = c.joy ? 23 : 20, cy = c.joy ? 22 : c.sy + 5; g.ell(cx, cy, 6, 6, 'g'); g.ell(cx, cy, 4, 4, 'w'); g.ell(cx + 1, cy + 1, 4, 4, 'g'); g.vline(cx, cy - 3, 6, 'Y').hline(cx - 2, cy - 2, 5, 'Y').px(cx - 3, cy + 1, 'y').px(cx + 3, cy + 1, 'y').hline(cx - 2, cy + 2, 5, 'y').px(cx, cy - 4, 'Y');   // 錨の紋の丸い大盾
      if (!c.joy) g.rect(cx - 2, cy + 6, 0, 0, 'g'); } });
  human('star_b', { h: 23, top: ['W', 'w', 'g'], skirt: ['b', 'u', '1'], legs: ['S', 's'], boots: ['u', '1'], hair: 'bob', hairC: ['b', 'u', '1'], arm: 'chest', joyArm: 'up', joyEyes: 'open', jump: 1,
    back: function (g, c) { g.rect(6, 13 + c.dy, 4, 9, 'u').vline(6, 13 + c.dy, 9, '1'); if (!c.joy) { g.line(4, c.sy - 9, 19, c.sy + 1, 'y').line(4, c.sy - 8, 19, c.sy + 2, 'z'); g.rect(2, c.sy - 11, 3, 3, 'y').px(4, c.sy - 9, 'z'); } },   // 長い髪と、肩にかついだ望遠鏡
    hat: function (g, c) { g.px(9, 7 + c.dy, 'V').px(8, 7 + c.dy, 'Y').px(9, 6 + c.dy, 'Y'); },
    wear: function (g, c) { var s = c.f === 1; g.put(8, c.by, ['...vvvvvvv.', '.vvvpvvvvpv', 'vvpvvvvpvvv', 'vpvvvvvvvpp']); g.px(s ? 16 : 11, c.by + 2, 'V').px(s ? 10 : 15, c.by + 1, 'V'); },   // 星のケープ
    front: function (g, c) { if (!c.joy) return; var h = c.hand; g.line(h[0] - 2, h[1] + 2, h[0] + 5, h[1] - 6, 'y').line(h[0] - 1, h[1] + 2, h[0] + 6, h[1] - 6, 'z'); },
    fx: function (g, c) { if (c.joy) spark(g, 29, 3, 'V'); } });

  /* ================= 砂 ================= */
  human('sand_a', { h: 26, top: ['f', 'x', 'X'], skin: ['x', 'X', '1'], belt: ['R', 'r'], legs: ['f', 'x'], boots: ['x', 'X'], cheek: false, eye: 'Y', mouth: 'none', joyMouth: 'none', arm: 'down', joyArm: 'up', joyEyes: 'line',
    back: function (g, c) { g.rect(6, c.sy + 1, 3, 4, 'B').px(7, c.sy, 'b').vline(6, c.sy + 1, 4, 'b'); if (c.joy) g.line(8, c.sy, 3, c.sy - 9, 'w').line(9, c.sy, 4, c.sy - 9, 'G'); else g.line(7, c.sy + 6, 4, c.sy + 9, 'w').line(4, c.sy + 9, 4, c.sy + 11, 'G'); },   // 水筒と後ろの刀
    hat: function (g, c) { var w = c.f === 1 ? 1 : 0; g.put(5, 2 + c.dy, ['.....aaaaaaa...', '...aaaafaaaaaa.', '..aafaaaaafaaaf', '.aaaaafaaaaaaff', '.afaaaaaafaaaff', '.aaaafaaaaaafff', 'faaaaaffffffff.']);
      g.put(10, 12 + c.dy, ['.fffffffff', 'ffaffffafT', '.fffafffTT', '..fTfffTT.']); g.px(12 - w, 16 + c.dy, 'f').px(13 - w, 16 + c.dy, 'T'); g.rect(6, 9 + c.dy, 5, 5, 'a').vline(6, 9 + c.dy, 5, 'f'); },   // ターバンと口もとの布
    front: function (g, c) { var h = c.hand; if (c.joy) { g.line(h[0], h[1], h[0] - 9, h[1] - 8, 'w').line(h[0] + 1, h[1], h[0] - 8, h[1] - 8, 'G'); } else { g.line(16, c.sy + 6, 20, c.sy + 9, 'w').line(20, c.sy + 9, 21, c.sy + 11, 'G').px(15, c.sy + 5, 'y'); } } });
  var jiji = function (g, f) {                                                                                                       // 砂トカゲ族の地図屋（細身で砂色寄り）
    var t = f === 1 ? 1 : 0, j = f === 2;
    g.put(2 - t, j ? 13 : 17, j ? ['..EE', '.EEe', '.Ee.', '.Ee.', '.EE.', '.EEe', '..EE', '..EEe', '...EEe', '...EEE', '....EEEE'] : ['.EEE...', 'EEeEE..', 'Ee.eE..', 'EE..E..', '.EE.EE.', '..e.EEE', '....eEEE', '.....eeE']);   // 巻きしっぽ
    g.rect(11, 18, 7, 9, 'E').vline(11, 18, 9, 'e').rect(14, 19, 4, 8, 'a').vline(17, 20, 7, 'f');
    g.rect(11, 18, 3, 6, 'o').vline(11, 18, 6, 'x').px(14, 18, 'o').px(14, 19, 'o');                                                    // ベスト
    g.px(10, 24, 'x').px(10, 25, 'T').px(10, 26, 'T');                                                                                  // 腰の筆
    g.rect(11, 27, 3, 2, 'E').px(13, 28, 'e').rect(15, 27, 3, 2, 'E').px(17, 28, 'e');
    g.put(9, 10, ['...EEEEEE.....', '.EEEEEEEEEE...', 'EEEEEEEEEEEEE.', 'EEEEEEEEEEEEEE', 'eEEEEEEEEEEEEE', 'eEEEEEEaaaaaaf', '.eEEEEaaaaaff.', '..eeeEafff....']);   // 頭（鼻先は右）
    g.rect(15, 11, 4, 4, 'Y').rect(16, 12, 2, 2, '0').px(15, 11, 'V').px(22, 13, '0');                                                  // 大きな目・鼻
    g.put(10, 9, ['.yyy.yyy.', 'zyCyzyCyz']);                                                                                          // 頭のゴーグル
    var y = j ? 6 : 18, x = j ? 17 : 19;                                                                                               // 両手で広げた巻物
    g.rect(x, y, 9, 6, 'W').vline(x, y, 6, 'w').vline(x + 8, y, 6, 'w').hline(x + 2, y + 1, 4, 'f').px(x + 3, y + 3, 'R').hline(x + 4, y + 4, 3, 'f').px(x + 2, y + 3, 'f');
    if (j) { g.vline(19, 12, 6, 'E').vline(24, 12, 6, 'E'); } else { g.px(18, 20, 'E').px(18, 21, 'E'); }
  };
  beast('sand_b', [9, 8], jiji);

  /* ================= 月 ================= */
  human('moon_a', { h: 26, top: ['u', 'u', '1'], robe: true, hair: 'spiky', hairC: ['W', 'w', 'g'], cheek: false, eyes: 'open', eyes1: 'sleepy', arm: 'fwd', joyArm: 'fwd', joyEyes: 'line', joyMouth: 'o',
    wear: function (g, c) { g.px(11, c.sy + 3, 'V').px(15, c.sy + 7, 'V').px(12, c.sy + 9, 'V').px(16, c.sy + 2, 'Y'); },
    front: function (g, c) { var h = c.hand, x = h[0] + 1, lit = c.f > 0; stick(g, x, 5, 28, 'x'); g.put(x - 2, 0, ['.YY..', 'YY...', 'Y....', 'YY..Y', '.YYY.'], lit ? { Y: 'V' } : null);          // 三日月の杖
      if (c.joy) { g.px(9, c.sy + 4, '.').px(8, c.sy + 4, '.'); g.px(8, c.sy - 1, 'S').px(7, c.sy - 3, 'S').px(9, c.sy - 3, 'S').px(8, c.sy - 2, 'S').px(8, c.sy, 'u').px(8, c.sy + 1, 'u'); } },       // ピース
    fx: function (g, c) { if (c.joy) spark(g, c.hand[0] + 3, 2, 'W'); } });
  var mochi = function (g, f) {                                                                                                      // 月うさぎ族の手紙屋（帽子は紺、目は赤い点）
    var t = f === 1, j = f === 2, u = j ? 2 : 0;
    g.put(11, 3 - u + (j ? 0 : 0), t ? ['.....WW.', '....WMW.', '.WW.WMW.', 'WMW.WMW.', 'WMW.WMW.', 'WMW.WMW.', 'WMW.WMW.', 'WWW.WWW.', '.WW.WW..'] : ['.WW.....', 'WMW..WW.', 'WMW.WMW.', 'WMW.WMW.', 'WMW.WMW.', 'WMW.WMW.', 'WMW.WMW.', 'WWW.WWW.', '.WW.WW..']);   // 長い耳
    g.put(9, 14 - u, ['...WWWWWWWW..', '.WWWWWWWWWWW.', 'WWWWWWWWWWWWW', 'wWWWWWWWWWWWW', 'wWWWWWWWWWWWW', '.wWWWWWWWWWw.', '..wwWWWWWww..']);
    g.px(18, 17 - u, 'R').px(21, 18 - u, 'k').px(17, 18 - u, 'M');
    g.put(9, 12 - u, ['...bbbbbbb...', '..bbbbbbbbu..', '.uuuuuuuuuuyyy']);                                                               // 帽子（つばは黄色）
    g.rect(11, 21 - u, 9, 6, 'W').vline(11, 21 - u, 6, 'w').hline(11, 26 - u, 9, 'w');
    g.rect(12, 27 - u, 3, 2, 'W').px(14, 28 - u, 'w').rect(16, 27 - u, 3, 2, 'W').px(18, 28 - u, 'w');
    g.line(19, 20 - u, 10, 23 - u, 'x'); g.rect(7, 22 - u, 7, 5, 'T').hline(7, 22 - u, 7, 'x').vline(7, 22 - u, 5, 'x').px(10, 24 - u, 'Y');   // 斜めがけの郵便かばん
    if (j) { g.rect(20, 19 - u, 6, 4, 'W').hline(20, 19 - u, 6, 'w').px(23, 21 - u, 'R').px(19, 21 - u, 'W').px(19, 22 - u, 'W'); }
    else { g.rect(9, 19, 4, 3, 'W').px(11, 20, 'R').px(20, 23, 'W').px(20, 24, 'W'); }
  };
  beast('moon_b', [8, 9], mochi, [2]);

  /* ================= 実り ================= */
  human('harvest_a', { h: 22, top: ['E', 'e', 'D'], skirt: ['x', 'X', '1'], legs: ['S', 's'], boots: ['x', 'X'], hair: 'short', hairC: ['T', 't', 'x'], arm: 'hip', joyArm: 'chest', joyEyes: 'wink',
    back: function (g, c) { var y = c.dy + 2; g.rect(1, y + 2, 8, 16, 'T').vline(1, y + 2, 16, 'x'); for (var k = y + 3; k < y + 18; k += 3) g.hline(1, k, 8, 'x'); g.px(2, y + 1, 'R').px(3, y, 'R').px(3, y + 1, 'R').px(4, y + 1, 'F').px(6, y + 1, 'R').px(7, y, 'R').px(7, y + 1, 'r').px(5, y, 'E');   // 背負いかごとりんご
      g.put(3, 11 + c.dy, ['.tt.', 'tttt', 'ttxt', '.tx.', '.tx.']); g.px(5, 10 + c.dy, 'R'); },                                          // 二つ結び
    wear: function (g, c) { var s = c.f === 1 ? 1 : 0; g.rect(12, c.sy + 2, 5, 6, 'Y').vline(16, c.sy + 2, 6, 'y'); g.line(12, c.by, 12, c.sy + 1, 'x').line(16, c.by, 16, c.sy + 1, 'x'); g.rect(11, c.sy + 1, 7, 3, 'x').px(12 + s, c.sy + 2, c.joy ? 'V' : 'y').px(14, c.sy + 2, c.joy ? 'V' : 'y').px(16, c.sy + 2, 'y'); } });   // エプロンと、首から下げたそろばん
  human('harvest_b', { h: 21, top: ['b', 'u', '1'], skirt: ['b', 'u', '1'], legs: ['x', 'X'], boots: ['x', 'X'], arm: 'fwd', joyArm: 'fwd', joyEyes: 'line',
    hat: function (g, c) { g.put(4, 2 + c.dy, ['......RRRRRRR...', '....RRRWRRRRRR..', '...RRRRRRRWRRRr.', '..RWRRRRRRRRRRr.', '..RRRRRWRRRRRrr.', '.rRRRRr.........', 'rRRWRr..........', '.rRRr...........', '..rr............']);
      g.put(11, 7 + c.dy, ['wwWwwWww.']); g.px(5, 13 + c.dy, 'R').px(6, 14 + c.dy, 'r'); },                                              // 三角ずきんと白い前髪
    wear: function (g, c) { g.rect(12, c.sy, 5, 7, 'W').vline(16, c.sy, 7, 'w'); },
    front: function (g, c) { var h = c.hand, x = h[0] - 2, y = Math.min(h[1] + 1, 25), s = c.f === 1;
      if (c.joy) { g.rect(h[0] + 1, h[1] - 2, 3, 3, 'R').px(h[0] + 1, h[1] - 2, 'F').px(h[0] + 2, h[1] - 3, 'x'); x -= 5; }
      g.line(x + 1, y - 2, x + 5, y - 2, 'x').px(x, y - 1, 'x').px(x + 6, y - 1, 'x'); g.rect(x, y, 7, 4, 'T').hline(x, y + 3, 7, 'x').vline(x + 6, y, 4, 'x').px(x + 1, y - 1, 'R').px(x + 2, y - 1, s ? 'W' : 'F').px(x + 4, y - 1, 'R').px(x + 5, y - 1, 'r'); } });

  /* ================= 古城 ================= */
  var vald = function (g, f) {                                                                                                       // 古城の亡霊騎士（顔は見えず目だけ光る。すそは市松ですける）
    var u = f === 1 ? 1 : 0, j = f === 2, y0 = 2 - u, x, y;
    g.put(3, 14 - u, ['...uuuu', '..uuuuu', '.uuuuu1', '.uuuu11', 'uuuuu1.', 'uuuu11.', 'uuuu1..', 'uuu11..', 'u.u1.u.', 'u...1..']);       // ぼろぼろのマント
    g.put(8, 15 - u, ['..wwwwwwww.', '.wWwwwwwgww', 'wwWwwCwwgww', 'wwwwwwwwggw', 'gwwwwwwwgg.', '.gGGGGGGG..', '.wWwwwwwgg.', '.wWwwwwwgg.', '.wwwwwwwgg.', '.wwwwwwggg.']);   // 鎧
    for (y = 25 - u; y <= 28 - u; y++) for (x = 9; x <= 17; x++) if ((x + y) % 2 === 0) g.px(x, y, y > 26 - u ? 'g' : 'w'); else g.px(x, y, '.');
    g.put(5, y0 + 1, ['......1111.....', '....wwwwwwww...', '...wWWwwwwwwg..', '..wWWwwwwwwwgg.', '..wWwwwwwwwwgg.', '..wwww1111111g.', '..www11111111g.', '..www11111111g.', '..wwww111111gg.', '..gwwwwwwwwwgg.', '...gwwwwwwwgg..', '....ggggggg....']);   // 兜
    g.put(8, y0 - 1, ['..uu....', '.uuuu1..', 'uu1uuu1.']);                                                                             // とさか
    if (!(f === 1)) g.px(14, y0 + 8, 'C').px(18, y0 + 8, 'C');                                                                         // 光る目（息のコマでまたたく）
    g.px(8, 17 - u, 'C').px(18, 16 - u, 'C').px(9, 24 - u, 'C');                                                                        // 幽霊の光
    if (j) { g.rect(19, 15, 2, 3, 'w'); g.vline(21, 2, 14, 'W').vline(22, 3, 13, 'w').hline(19, 16, 5, 'g').px(21, 17, 'G').px(21, 18, 'G'); }
    else { g.rect(19, 17 - u, 2, 3, 'w').px(20, 19 - u, 'g'); g.hline(20, 17, 5, 'g').vline(22, 14, 3, 'G').vline(22, 18, 11, 'W').vline(23, 18, 10, 'w'); }   // 地面に突き立てた剣
  };
  vald.fx = function (g, f) { if (f !== 1) return; };
  def('castle_a', [4, 1], { frames: [0, 1, 2].map(function (f) { var g = new G(32, 32); vald(g, f); g.outline('0'); return g; }), air: [1] });
  var crois = function (g, f) {                                                                                                      // ねこにされた城の料理長（黒ねこ。光 6 を左上のふちに線で）
    var t = f === 1 ? 1 : 0, j = f === 2, hat = j ? 1 : 0;
    g.put(2, 16, t ? ['.6.....', '611....', '.61....', '.61....', '.611...', '..6111.', '...1111', '....111'] : ['..6....', '.61....', '.61....', '.61....', '.611...', '..6111.', '...1111', '....111']);   // しっぽ（先が上）
    g.rect(11, 19, 8, 8, '1').vline(11, 19, 8, '6').rect(13, 20, 5, 7, 'W').vline(17, 20, 7, 'w');                                      // 体とエプロン
    g.rect(11, 27, 3, 2, '1').px(11, 27, '6').rect(15, 27, 3, 2, '1');
    g.put(9, 10, ['.66.......11.', '6111666661111', '6111111111111', '6111111111111', '6111111111111', '6111111111111', '.61111111111.', '..111111111..']);   // 頭
    g.px(15, 13, 'Y').px(15, 14, 'Y').px(19, 13, 'Y').px(19, 14, 'Y').px(21, 15, 'M').px(17, 16, 'G').px(18, 16, 'G');
    if (j) { g.hline(14, 14, 3, '1').hline(18, 14, 3, '1').px(15, 13, 'Y').px(19, 13, 'Y'); }
    g.hline(11, 18, 8, 'R').px(12, 19, 'R').px(12, 20, 'r');                                                                             // スカーフ
    g.put(10, 2 - hat, ['..WWWWWWWW..', '.WWWWWWWWWw.', 'WWWWWWWWWWww', 'WWWWWWWWWWww', '.WWWWWWWWww.', '..WWWWWWww..', '..WWWWWWww..', '..WwWwWwww..'].concat(hat ? ['..WWWWWWww..'] : []));   // 高いコック帽
    var x = 23, y = j ? 4 : 9;                                                                                                         // 大きなおたま
    g.vline(x, y + 3, j ? 14 : 12, 'g').put(x - 2, y, ['GgggG', 'GgggG', '.GGG.']);
    g.px(19, 21, '1').px(20, 21, '1').px(21, j ? 19 : 21, '1').px(22, j ? 18 : 21, '1');
  };
  beast('castle_b', [8, 6], crois);

  /* ================= 竜 ================= */
  human('dragon_a', { h: 22, top: ['o', 'x', 'X'], collar: ['a', 'f'], skin: ['s', 'k', 'x'], legs: ['x', 'X'], boots: ['X', '1'], hair: 'short', hairC: ['X', 'X', '0'], arm: 'chest', joyArm: 'chest', joyMouth: 'dot',
    back: function (g, c) { var w = c.f === 1 ? 1 : 0, u = c.joy ? 3 : 0; g.line(6, 7 + c.dy, 1 - w, 9 + c.dy - u, 'R').line(6, 8 + c.dy, 2 - w, 13 + c.dy - u * 2, 'r'); },   // なびくはちまきのすそ
    hat: function (g, c) { g.rect(6, 6 + c.dy, 14, 2, 'R').hline(6, 7 + c.dy, 14, 'r'); },
    wear: function (g, c) { g.vline(12, c.sy, 5, 'a').vline(16, c.sy, 5, 'f').hline(10, c.sy + 5, 8, 'a'); },                            // 毛皮のふち
    front: function (g, c) { var h = c.hand; if (c.joy) g.hline(15, 14 + c.dy, 9, 'W').hline(16, 15 + c.dy, 8, 'w'); else g.line(h[0] - 2, h[1] + 1, h[0] + 6, h[1] - 2, 'W').px(h[0] + 6, h[1] - 1, 'w'); },   // 白い骨の横笛
    fx: function (g, c) { if (c.joy) { note(g, 27, 6, 'W'); g.px(25, 11, 'O').px(29, 13, 'O'); } } });
  human('dragon_b', { h: 27, top: ['x', 'X', '1'], sleeve: ['s', 's', 'k'], skin: ['s', 'k', 'x'], legs: ['x', 'X'], boots: ['X', '1'], hair: 'short', hairC: ['O', 'O', 'o'], cheek: false, arm: 'chest', joyArm: 'up', joyEyes: 'open', joyMouth: 'grin',
    back: function (g, c) { g.rect(6, c.sy, 3, 6, 's').vline(6, c.sy, 6, 'k').px(7, c.sy + 3, '1'); if (c.joy) return; var w = c.f === 1 ? 1 : 0; g.line(17, c.sy + 2, 6, 5 + c.dy, 'x').line(17, c.sy + 3, 6, 6 + c.dy, 'X'); g.rect(0, c.dy + w, 9, 6, 'G').rect(0, 4 + c.dy + w, 9, 2, '1').vline(0, c.dy + w, 6, 'g'); },   // 太い腕と、肩の鉄づち
    hat: function (g, c) { g.put(10, c.dy, ['..OOO..', '.OOOOo.', '.OOOoo.']); g.hline(7, 6 + c.dy, 13, 'z'); g.put(12, 5 + c.dy, ['yyy.yyy', 'yCy.yCy', 'yyy.yyy']); g.px(15, 6 + c.dy, 'y'); },   // 頭の上でまとめた髪と額のゴーグル
    wear: function (g, c) { g.rect(11, c.sy + 1, 6, 6, 'T').vline(16, c.sy + 1, 6, 't').px(9, c.sy + 5, 'G').px(9, c.sy + 6, 'G').px(9, c.sy + 7, 'g'); },   // 革エプロンと腰の火ばさみ
    front: function (g, c) { if (!c.joy) { g.line(15, c.sy + 2, 10, c.sy - 2, 'x'); return; } var h = c.hand; g.vline(h[0], h[1] - 6, 6, 'x'); g.rect(h[0] - 4, h[1] - 12, 9, 6, 'G').rect(h[0] - 4, h[1] - 8, 9, 2, '1').vline(h[0] - 4, h[1] - 12, 6, 'g'); },
    fx: function (g, c) { if (c.joy) { g.px(29, 4, 'Y').px(30, 9, 'O').px(27, 1, 'Y'); } } });
  // 物語の人（治める人・住人）も同じ体から作る
  PX.palKit = { person: person, spark: spark, note: note, HAIR: HAIR };
})();
