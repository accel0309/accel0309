/* 物語の人: 治める人13人（<国>_ruler_a ＋ 眠る老王）と、街の住人の型8種類（res_…）。
   parts/party「物語の人の見た目」の表のとおり。32×32・左向き・足元 y=29・idle 2コマ（500ms）。
   仲間と同じ体の型（spr-pal.js の person）で右向きに描いてから、左右を返す。
   住人は元の色（服 E/e/D・差し色 R/r・頭の物 T/t）で描き、国ごとの色は置く時に入れ替える（PX.RES_SWAP）。 */
(function () {
  'use strict';
  var PX = (typeof window !== 'undefined' ? window : globalThis).PX, G = PX.G, K = PX.palKit;
  if (!K) return;
  var person = K.person;
  function def(id, frames, more) {
    var s = { id: id, w: 32, h: 32, face: 'left', frames: frames, anims: { idle: { frames: [0, 1], ms: 500 } } };
    if (more) Object.keys(more).forEach(function (k) { s[k] = more[k]; });
    PX.def(s);
  }
  function one(id, o, more) { def(id, [person(o, 0).flip(), person(o, 1).flip()], more); }
  function beard(g, x, y, rows, a, b) { g.put(x, y, rows, { W: a, w: b }); }
  var LONG = ['.WWWWWWW', 'WWWWWWWW', 'wWWWWWWW', 'wWWWWWWw', '.wWWWWWw', '.wWWWWw.', '..wWWw..'];     // 胸までのひげ
  var CHIN = ['WWWWWWW', '.WWWWW.', '..www..'];                                                             // あごひげ

  /* ================= 治める人 ================= */
  // 雪: 雪狼を連れた若い女王
  one('snow_ruler_a', { h: 25, top: ['C', 'B', 'u'], robe: ['C', 'B', 'u'], collar: ['i', 'c'], hair: 'bob', hairC: ['W', 'w', 'g'], arm: 'down',
    back: function (g, c) { g.rect(6, c.sy - 1, 4, 11, 'i').vline(6, c.sy - 1, 11, 'c').rect(5, 10 + c.dy, 3, 8, 'w').vline(5, 10 + c.dy, 8, 'g'); },          // マントと長い髪
    hat: function (g, c) { g.put(11, c.dy, ['i.i.i.i', 'iCiCiCi', 'CCCCCCC']); },
    front: function (g, c) {                                                                                  // 足もとの小さな雪狼
      var t = c.f === 1 ? 1 : 0;
      g.rect(22, 23, 7, 4, 'W').hline(22, 26, 7, 'w').rect(27, 20, 4, 4, 'W').px(27, 19, 'W').px(30, 19, 'w').px(31, 22, 'w').px(30, 23, 'c').px(29, 21, 'B');
      g.vline(23, 27, 2, 'w').vline(28, 27, 2, 'w').px(21, 22 - t, 'W').px(21, 23 - t, 'W').px(20, 21 - t, 'c');
    } });
  // 灯火: 灯台守の長老
  one('lamp_ruler_a', { h: 24, top: ['b', 'u', '1'], robe: ['b', 'u', '1'], cheek: false, mouth: 'none', arm: 'fwd',
    hat: function (g, c) { g.rect(7, 4 + c.dy, 12, 3, 'u').hline(6, 6 + c.dy, 16, '1'); },
    front: function (g, c) {
      var h = c.hand, v = c.f === 1 ? 'Y' : 'V';
      beard(g, 12, 12 + c.dy, LONG, 'w', 'g');
      g.vline(h[0], h[1] - 13, 13, 'x').vline(h[0], h[1] + 2, 28 - h[1] - 2, 'x').hline(h[0], h[1] - 13, 4, 'x');                                              // 杖の先にランタン
      g.px(h[0] + 3, h[1] - 12, 'z').rect(h[0] + 1, h[1] - 11, 5, 5, 'y').rect(h[0] + 2, h[1] - 10, 3, 3, 'Y').px(h[0] + 3, h[1] - 9, v).hline(h[0] + 1, h[1] - 6, 5, 'z');
    } });
  // 森: 木の精と話せる族長
  one('forest_ruler_a', { h: 26, top: ['D', 'd', 'd'], robe: ['D', 'd', 'd'], cheek: false, mouth: 'none', arm: 'fwd',
    hat: function (g, c) { g.put(6, 2 + c.dy, ['..L.L.L.L.L.L.', '.LELELELELELE.', 'EEEEEEEEEEEEEE']); },
    wear: function (g, c) { g.px(7, 28, 'd').px(6, 28, 'd').px(19, 28, 'd').px(20, 28, 'D').px(7, 27, 'd').px(19, 27, 'd'); },                                   // 根っこのように広がるすそ
    front: function (g, c) {
      var h = c.hand, y;
      beard(g, 12, 12 + c.dy, LONG.slice(0, 5), 'W', 'w');
      for (y = h[1] - 12; y <= 28; y++) g.px(h[0] + (y % 4 < 2 ? 0 : 1), y, y % 3 ? 't' : 'x');                                                                 // ねじれた木の杖
      g.px(h[0] - 1, h[1] - 12, 't').px(h[0] + 2, h[1] - 13, 't');
    },
    fx: function (g, c) { var h = c.hand, a = c.f === 1 ? 1 : 0; g.px(h[0] + 3, h[1] - 10 - a, 'L').px(h[0] - 2, h[1] - 14 + a, 'L').px(h[0] + 4, h[1] - 3 + a, 'L'); } });
  // 花: 楽団の団長でもある陽気な王
  one('flower_ruler_a', { h: 25, top: ['M', 'm', 'm'], legs: ['W', 'w'], boots: ['x', 'X'], hair: 'short', hairC: ['t', 't', 'x'], mouth: 'none', arm: 'up',
    hat: function (g, c) { g.put(12, c.dy, ['Y.Y.Y', 'YYYYY', 'yyyyy']); },
    wear: function (g, c) { g.rect(18, c.sy + 2, 2, 4, 'M').px(19, c.sy + 5, 'm').px(14, c.sy + 1, 'Y').px(14, c.sy + 3, 'Y'); },                                // 丸いおなかと金ボタン
    front: function (g, c) { var h = c.hand, a = c.f === 1 ? 1 : 0; g.hline(13, 13 + c.dy, 6, 't').px(12, 13 + c.dy, 'x').px(19, 13 + c.dy, 'x'); g.line(h[0], h[1] - 1 - a, h[0] + 4, h[1] - 5 - a, 'W'); } });
  // 風: 風読みの姉弟（姉は風見鶏の杖、弟は凧糸を引く）
  (function () {
    function frame(f) {
      var sis = person({ h: 26, top: ['C', 'B', 'u'], skirt: ['C', 'B', 'u'], collar: ['W', 'w'], legs: ['S', 's'], hair: 'bob', hairC: ['a', 'f', 'x'], arm: 'fwd',
        front: function (g, c) { var h = c.hand; g.vline(h[0], 3, h[1] - 3, 'x').vline(h[0], h[1] + 2, 28 - h[1] - 2, 'x'); g.hline(h[0] - 2, 2, 5, 'Y').px(h[0] + 2, 1, 'Y').px(h[0] + 2, 3, 'Y').px(h[0], 1, 'Y'); } }, f);
      var bro = person({ h: 20, top: ['L', 'E', 'e'], legs: ['x', 'X'], hair: 'spiky', hairC: ['a', 'f', 'x'], arm: 'up',
        front: function (g, c) { var h = c.hand, a = f === 1 ? 1 : 0; g.line(h[0], h[1] - 1, h[0] - 2 + a, 6, 'w'); g.put(h[0] - 4 + a, 1, ['..W..', '.WRW.', 'WRRRW', '.WRW.', '..W..']); } }, f);
      return new G(32, 32).blit(bro, 9, 0).blit(sis, -5, 0).flip();
    }
    def('wind_ruler_a', [frame(0), frame(1)]);
  })();
  // 水: 水路を守る女王
  one('water_ruler_a', { h: 26, top: ['b', 'u', '1'], robe: ['b', 'u', '1'], hair: 'flat', hairC: ['X', 'X', '1'], eyes: 'sleepy', eyes1: 'sleepy', arm: 'chest',
    back: function (g, c) { var y, a = c.f === 1 ? 1 : 0; for (y = 5 + c.dy; y <= 28; y++) g.hline(y > 26 ? 3 - a : 4, y, 5, 'J').px(8, y, 'j'); g.hline(3 - a, 28, 6, 'h'); },   // 頭から足もとまでのヴェール
    hat: function (g, c) { g.put(5, 2 + c.dy, ['....JJJJJJJJ...', '..JJJjJJJJJJJ..', '.JJj...........']); g.put(12, Math.max(0, c.dy - 1), ['.C.', 'CBC', 'CCC']); } });
  // 星: 元船乗りの王（海賊の形にはしない）
  one('star_ruler_a', { h: 27, top: ['B', 'b', 'u'], legs: ['u', '1'], boots: ['x', 'X'], cheek: false, mouth: 'none', arm: 'hip',
    hat: function (g, c) { g.rect(7, 4 + c.dy, 12, 3, 'u').hline(4, 7 + c.dy, 18, '1').put(11, 1 + c.dy, ['Y.Y.Y', 'YYYYY', 'yyyyy']); },
    wear: function (g, c) { var a = c.f === 1 ? 1 : 0; g.line(10, c.sy, 16, c.sy + 5, 'a').line(11, c.sy, 17, c.sy + 5, 'f').vline(9, c.sy + 4, 3 + a, 'a').px(14, c.sy + 1, 'Y').px(13, c.sy + 4, 'Y'); },
    front: function (g, c) { beard(g, 12, 13 + c.dy, CHIN, 'W', 'w'); } });
  // 砂: 砦の女将軍
  one('sand_ruler_a', { h: 27, top: ['f', 'x', 'X'], skin: ['x', 'X', '1'], belt: ['R', 'r'], legs: ['f', 'x'], boots: ['x', 'X'], cheek: false, arm: 'fwd',
    back: function (g, c) { var a = c.f === 1 ? 1 : 0; g.rect(6, c.sy, 4, 12, 'R').vline(6, c.sy, 12, 'r').px(5 - a, c.sy + 11, 'R').px(5 - a, c.sy + 12, 'r'); },              // 赤いマント
    hat: function (g, c) { g.put(6, 2 + c.dy, ['....YYYYYYY...', '..YYYYYYYYYYY.', '.YYYYYYYYYYYYy', '.YYyyyyyyyyyyy', '.Yy...........', '.Yy...........']); g.vline(12, Math.max(0, c.dy - 1), 3, 'R').px(11, c.dy, 'R').px(13, Math.max(0, c.dy - 1), 'R').px(10, c.dy + 1, 'r'); },
    wear: function (g, c) { g.rect(8, c.sy, 4, 2, 'y').hline(8, c.sy + 1, 4, 'z'); },
    front: function (g, c) { var h = c.hand; g.vline(h[0], 3, h[1] - 3, 'x').vline(h[0], h[1] + 2, 28 - h[1] - 2, 'x').px(h[0], 0, 'w').px(h[0], 1, 'w').px(h[0], 2, 'w').px(h[0] - 1, 2, 'w').px(h[0] + 1, 2, 'w'); } });
  // 月: 月詠みの巫女
  one('moon_ruler_a', { h: 26, top: ['W', 'w', 'g'], robe: ['W', 'w', 'g'], collar: ['A', 'P'], hair: 'bob', hairC: ['w', 'g', 'G'], eye: 'p', arm: 'chest',
    wear: function (g, c) { g.hline(8, 27, 11, 'A').px(13, c.sy + 4, 'A').px(14, c.sy + 5, 'A'); g.rect(13, c.sy + 2, 4, 2, 'w').hline(13, c.sy + 4, 3, 'g'); },                  // 長い袖を胸の前で重ねる
    hat: function (g, c) { var k = c.f === 1 ? 'V' : 'Y'; g.put(8, 2 + c.dy, ['.VV', 'V..', 'V..', '.VV'], { V: k }); g.px(9, 2 + c.dy, 'V'); } });
  // 実り: 市場の商人組合の長
  one('harvest_ruler_a', { h: 26, top: ['W', 'w', 'g'], legs: ['x', 'X'], boots: ['X', '1'], hair: 'short', hairC: ['t', 't', 'x'], arm: 'chest',
    hat: function (g, c) { var a = c.f === 1 ? 1 : 0; g.rect(8, 2 + c.dy, 10, 3, 'a').hline(8, 4 + c.dy, 10, 'x').hline(3, 5 + c.dy, 20, 'a').hline(3, 6 + c.dy, 20, 'f'); if (a) g.px(3, 7 + c.dy, 'f').px(22, 7 + c.dy, 'f'); },
    wear: function (g, c) { g.rect(9, c.sy, 4, 5, 'o').rect(15, c.sy, 3, 5, 'o').vline(9, c.sy, 5, 'x').rect(18, c.sy + 2, 1, 3, 'o'); g.px(13, c.sy + 1, 'Y').px(14, c.sy + 2, 'Y').px(13, c.sy + 3, 'Y'); },   // ベストと金の鎖
    front: function (g, c) { g.rect(12, c.sy + 3, 5, 6, 'R').vline(16, c.sy + 3, 6, 'r').vline(12, c.sy + 3, 6, 'W'); } });                                                     // 分厚い帳簿
  // 古城: 城を守る執事
  one('castle_ruler_a', { h: 27, top: ['6', '1', '1'], collar: ['W', 'w'], legs: ['1', '1'], boots: ['X', '1'], belt: ['1', '6'], hair: 'short', hairC: ['w', 'g', 'G'], cheek: false, arm: 'fwd',
    back: function (g, c) { g.rect(8, c.sy + 6, 2, 6, '1').vline(8, c.sy + 6, 6, '6'); },                                                                                         // 燕尾服のすそ
    wear: function (g, c) { g.rect(13, c.sy + 1, 3, 4, 'p').vline(15, c.sy + 1, 4, 'v').px(14, c.sy, 'W').hline(9, c.sy, 3, '6'); },
    front: function (g, c) {
      var h = c.hand, a = c.f === 1 ? 1 : 0;
      g.px(17, 10 + c.dy, 'Y').px(19, 10 + c.dy, 'Y').px(18, 9 + c.dy, 'Y').px(18, 12 + c.dy, 'Y').px(19, 13 + c.dy, 'Y');                                                       // 片めがね
      g.rect(h[0] - 1, h[1], 2, 2, 'W'); g.px(h[0] + a, h[1] + 2, 'y').rect(h[0] - 1 + a, h[1] + 3, 3, 2, 'Y').px(h[0] + a, h[1] + 5, 'y');                                     // 白い手袋と小さな鐘
    } });
  // 古城: 眠り続ける老王（玉座でうたた寝）
  one('castle_ruler_a_king', { h: 20, top: ['p', 'v', 'v'], robe: ['p', 'v', 'v'], collar: ['W', 'w'], eyes: 'line', eyes1: 'line', mouth: 'none', arm: 'none',
    back: function (g) { g.rect(4, 5, 20, 24, 'o').rect(6, 7, 16, 13, 'R').vline(4, 5, 24, 'x').vline(23, 5, 24, 'x').hline(4, 5, 20, 'x').rect(2, 20, 3, 2, 'o').rect(23, 20, 3, 2, 'o').px(4, 4, 'Y').px(23, 4, 'Y'); },
    hat: function (g, c) { g.put(8, c.dy - 2, ['Y.Y.....', 'YYY.Y.Y.', 'yYYYYYYY', '..yyRyYy', '......yy']); },                                                                 // 少しずれた大きな冠
    wear: function (g, c) { g.hline(8, 27, 11, 'W').hline(8, 28, 11, 'w'); },
    front: function (g, c) { var y; for (y = 13 + c.dy; y <= 28; y++) { var w = y < 17 + c.dy ? 7 : y < 24 ? 5 : 3, x = 16 - Math.floor(w / 2); g.hline(x, y, w, 'W').px(x + w - 1, y, 'w'); } } });   // 床までの白ひげ
  // 竜: 竜守りの大ばば
  one('dragon_ruler_a', { h: 21, top: ['x', 'X', '1'], robe: ['x', 'X', '1'], hair: 'bob', hairC: ['W', 'w', 'g'], eyes: 'line', eyes1: 'line', arm: 'fwd',
    hat: function (g, c) { g.hline(6, 6 + c.dy, 13, 'R').px(5, 7 + c.dy, 'R').px(5, 8 + c.dy, 'r'); },                                                                             // 赤いはちまき（山の民のしるし）
    wear: function (g, c) { g.rect(8, c.sy - 1, 11, 4, 'O').hline(8, c.sy + 2, 11, 'o').px(10, c.sy, 'y').px(13, c.sy + 1, 'y').px(16, c.sy, 'y').px(11, c.sy + 2, 'y').px(15, c.sy + 2, 'y'); },   // うろこ模様のショール
    front: function (g, c) { var h = c.hand, a = c.f === 1 ? 1 : 0, t = h[1] - 9 - a; g.vline(h[0], t, 28 - a - t, 'W').px(h[0] - 1, t, 'w').px(h[0] + 1, t, 'w').px(h[0] - 1, t + 1, 'W').px(h[0] + 1, t + 1, 'W'); } });   // 骨の杖

  /* ================= 住人の型 ================= */
  var CAP = ['.....TTTTTTT...', '...TTTTTTTTTTT.', '..TTTTTTTTTTTTt', '.ttttttttttttttt'];                                                                               // 頭の物（ふつうの帽子）
  one('res_man', { h: 26, top: ['E', 'e', 'D'], collar: ['R', 'r'], legs: ['x', 'X'], boots: ['X', '1'], hair: 'short', hairC: ['x', 'X', '1'], arm: 'down',
    hat: function (g, c) { g.put(5, 2 + c.dy, CAP); } });
  one('res_woman', { h: 25, top: ['E', 'e', 'D'], robe: ['E', 'e', 'D'], collar: ['R', 'r'], hair: 'bob', hairC: ['t', 'x', 'X'], arm: 'chest',
    hat: function (g, c) { g.hline(6, 5 + c.dy, 13, 'T').hline(6, 6 + c.dy, 13, 't'); },                                                                                         // 髪をまとめる布
    wear: function (g, c) { g.rect(11, c.sy + 4, 6, 7, 'W').vline(16, c.sy + 4, 7, 'w').hline(11, c.sy + 4, 6, 'w'); } });                                                        // エプロン
  one('res_child', { h: 20, top: ['E', 'e', 'e'], collar: ['R', 'r'], legs: ['S', 's'], boots: ['x', 'X'], hair: 'spiky', hairC: ['a', 'f', 'x'], arm: 'up', joyArm: 'up',
    hat: function (g, c) { g.put(5, 3 + c.dy, CAP.slice(1)); } }, { air: [1] });
  one('res_elder', { h: 23, top: ['E', 'e', 'D'], robe: ['E', 'e', 'D'], hair: 'bob', hairC: ['W', 'w', 'g'], eyes: 'line', eyes1: 'line', arm: 'fwd',
    hat: function (g, c) { g.hline(6, 5 + c.dy, 13, 'T').hline(6, 6 + c.dy, 13, 't'); },
    front: function (g, c) { var h = c.hand, a = c.f === 1 ? 1 : 0; g.vline(h[0] + a, h[1] - 2, 28 - h[1] + 2, 'x').hline(h[0] - 1 + a, h[1] - 3, 3, 'x'); } });
  one('res_worker', { h: 28, top: ['E', 'e', 'D'], sleeve: ['S', 'S', 's'], belt: ['R', 'r'], legs: ['x', 'X'], boots: ['X', '1'], hair: 'short', hairC: ['X', 'X', '1'], cheek: false, arm: 'chest',
    hat: function (g, c) { g.hline(6, 6 + c.dy, 13, 'T').hline(6, 7 + c.dy, 13, 't'); },
    wear: function (g, c) { g.rect(7, c.sy, 2, 3, 'e').rect(19, c.sy, 1, 3, 'E'); },                                                                                                 // 広い肩
    front: function (g, c) { var a = c.f === 1 ? 1 : 0; g.line(15, c.sy + 3, 8, c.sy - 6 + a, 'x'); g.rect(4, c.sy - 9 + a, 7, 3, 'g').hline(4, c.sy - 7 + a, 7, 'G').px(4, c.sy - 6 + a, 'g'); } });   // 肩の道具
  one('res_robe', { h: 26, top: ['E', 'e', 'D'], robe: ['E', 'e', 'D'], collar: ['Y', 'y'], hair: 'flat', hairC: ['t', 'x', 'X'], arm: 'chest',
    back: function (g, c) { g.rect(6, c.sy - 1, 3, 5, 'e').vline(6, c.sy - 1, 5, 'D'); },                                                                                         // 下ろしたフード
    wear: function (g, c) { var a = c.f === 1 ? 1 : 0; g.hline(8 - a, 28, 11, 'Y').px(13, c.sy + 6, 'y').px(13, c.sy + 8, 'y'); } });
  one('res_traveler', { h: 25, top: ['E', 'e', 'D'], robe: ['E', 'e', 'D'], belt: ['R', 'r'], skin: ['s', 'k', 'x'], cheek: false, arm: 'down',
    back: function (g, c) { var a = c.f === 1 ? 1 : 0; g.rect(3, c.sy + a, 6, 8, 'T').vline(3, c.sy + a, 8, 't').hline(3, c.sy + 7 + a, 6, 'x').hline(4, c.sy + 3 + a, 4, 'x'); },   // 背中の荷物
    hat: function (g, c) { g.put(5, 2 + c.dy, ['.....EEEEEEE...', '...EEEEEEEEEEE.', '..EEEEEEEEEEEEe', '.EEEEEEEeeeeeee', '.EEEe..........', 'EEEe...........', 'EEe............', 'eDe............', '.eD............']); g.hline(10, c.sy - 1, 9, 'e'); } });
  // 小さな住人（小人・カエル・フクロウなど）。頭と体がほぼ同じ大きさ
  (function () {
    function small(f) {
      var g = new G(32, 32), s = f === 1 ? 1 : 0;
      g.ell(15.5, 20 + s, 5.5, 5 - s / 2, 'T').ell(14.5, 19 + s, 4, 3, 'T').hline(11, 23, 10, 't');                                                                               // 頭（どんぐり帽）
      g.rect(10, 15 + s, 12, 3, 't').hline(11, 14 + s, 10, 't').px(16, 13 + s, 'x').px(16, 12 + s, 'x');
      g.rect(11, 18 + s, 10, 5 - s, 'S').px(13, 20 + s, 'Y').px(18, 20 + s, 'Y').px(13, 21 + s, '0').px(18, 21 + s, '0').px(15, 22, 's').px(16, 22, 's');                        // 顔（目は Y）
      g.rect(11, 24, 10, 4, 'E').hline(11, 27, 10, 'e').vline(20, 24, 4, 'D').hline(11, 24, 10, 'R').px(10, 25, 'S').px(21, 25, 'S');                                              // 体と短い手
      g.rect(12, 28, 3, 1, 'x').rect(17, 28, 3, 1, 'x');
      return g.outline('0').flip();
    }
    def('res_small', [small(0), small(1)]);
  })();

  // 国ごとの色の入れ替え（服 E/e/D・差し色 R/r・頭の物 T/t）
  PX.RES_SWAP = {
    snow: { E: 'i', e: 'c', D: 'g', R: 'R', r: 'r', T: 'W', t: 'w' }, lamp: { E: 'O', e: 'o', D: 'x', R: 'Y', r: 'y', T: 'u', t: '1' },
    forest: { E: 'e', e: 'D', D: 'd', R: 'L', r: 'E', T: 'T', t: 't' }, flower: { E: 'M', e: 'm', D: 'r', R: 'Y', r: 'y', T: 'L', t: 'E' },
    wind: { E: 'C', e: 'B', D: 'b', R: 'L', r: 'E', T: 'W', t: 'w' }, water: { E: 'j', e: 'h', D: 'u', R: 'C', r: 'B', T: 'Y', t: 'y' },
    star: { E: 'b', e: 'u', D: '1', R: 'W', r: 'w', T: 'W', t: 'w' }, sand: { E: 'a', e: 'f', D: 'x', R: 'R', r: 'r', T: 'a', t: 'f' },
    moon: { E: 'A', e: 'P', D: 'p', R: 'w', r: 'g', T: 'w', t: 'g' }, harvest: { E: 'a', e: 'f', D: 't', R: 'R', r: 'r', T: 'Y', t: 'y' },
    castle: { E: 'o', e: 'x', D: 'X', R: 'p', r: 'v', T: 'g', t: 'G' }, dragon: { E: 'x', e: 'X', D: '1', R: 'O', r: 'o', T: 'R', t: 'r' }
  };
})();
