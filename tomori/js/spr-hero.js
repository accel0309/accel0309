/* 冒険者（6職業・32×32・11コマ）と地図のコマ（16×16・2コマ）。parts/hero の仕様 3章のとおり。
   共通の体（hero_base）＋ 職業ごとの色の入れ替え ＋ 小物（頭・武器・盾・マント）で作る。右向き、足の裏は y=29（コマは y=13）。
   絵は輪郭なしで重ねていき、最後に外側だけ 0 で囲む（内側の線は素材の一番暗い色） */
(function () {
  'use strict';
  var PX = (typeof window !== 'undefined' ? window : globalThis).PX, G = PX.G;

  /* ---------- 共通の体 hero_base ----------
     役の文字（職業の表で本当の色に直す）: H K N＝服の光・中・影 / Q U＝えり / Z n＝ベルト・留め金 / 7 8＝ズボン / 9 I＝ブーツ */
  var FACE = [                 // 顔（はだ）。置く所 (5,3)
    '...............',
    '...............',
    '...............',
    '...............',
    '...............',
    '...............',
    '.......ssssssss',
    '......sSS0SSS0S',
    '......sSS0SSS0S',
    '......sSMSSSSMS',
    '.......sSSSkSS.',
    '........sSSSSS.',
    '.........ssss..'];
  var HAIR = [                 // 後ろへふくらむ短い髪。置く所 (5,3)
    '.....ttttttt...',
    '...ttTTttttttt.',
    '..ttTTTTtTTtttt',
    '.tttttttttttttx',
    '.tTtttttttttttx',
    'ttTttttxtttxttx',
    'ttttttx.x..x..x',
    'tttttx.........',
    '.ttttx.........',
    '.ttttx.........',
    '.xttx..........',
    '..xx...........',
    '...............'];
  var TORSO = [                // えり・胴・ベルト・すそ。置く所 (8,16)
    '...QQQQQQU.',
    '..KHHKKKKN.',
    '..KHKKKKKN.',
    '..KHKKKKNN.',
    '..NHKKKKNN.',
    '..ZZZZZnZZ.',
    '..KHKKKKNN.'];
  var BACKARM = ['.K', 'KN', 'KN', 'KN', 'Ss'];                        // 後ろの腕。置く所 (8,17)
  // 前の腕（武器を持つ）: 置く所・絵・手の位置（武器のにぎり）・武器の向き
  var ARM = {
    idle: { at: [15, 17], hand: [19, 20], dir: 'ur', rows: ['NHK..', 'NHKK.', '.NKSS', '..NSs'] },
    hold: { at: [15, 17], hand: [23, 20], dir: 'v', rows: ['NHK......', 'NHKK.....', '.NKKKKKSS', '..NNNNNSs'] },
    fwd: { at: [15, 17], hand: [20, 17], dir: 'r', rows: ['NHHHSS', 'NKKKSs', '.NN...'] },
    down: { at: [16, 17], hand: [20, 20], dir: 'dr', rows: ['NHK..', 'NHKK.', '.NKSS', '..NSs'] },
    up: { at: [16, 12], hand: [21, 12], dir: 'u', rows: ['.....SS', '.....Ss', '....NHK', '...NHK.', '..NHK..', 'NHKK...', 'NKK....'] },
    back: { at: [16, 9], hand: [24, 9], dir: 'ub', rows: ['........SS', '........Ss', '......NHK.', '.....NHK..', '....NHK...', '...NHK....', '..NHK.....', '.NHK......', 'NHK.......', 'NK........'] }
  };
  // 脚（7＝手前の脚、8＝奥の脚と影）。置く所 (6,22)。1行目は腰（体が上がった時だけ見える）
  var LEGS = {
    stand: [
      '....8888777.....',
      '....778.778.....',
      '....778.778.....',
      '....888.888.....',
      '....9II.99I.....',
      '....9II.99I.....',
      '....9III999I....'],
    stepA: [                   // 前の脚を前、後ろの脚を後ろ
      '....8888777.....',
      '....788.7778....',
      '...788...778....',
      '...888...888....',
      '..9II.....99I...',
      '.9II......99I...',
      '.9II......999I..'],
    passA: [                   // すれちがい（前の脚が少し上がる）
      '....8887777.....',
      '.....788777.....',
      '.....7887778....',
      '.....888.888....',
      '.....9II.99I....',
      '.....9II.999I...',
      '.....9III.......'],
    stepB: [                   // 逆（後ろの脚が前、前の脚が後ろ）
      '....7777888.....',
      '....778.7888....',
      '...778...788....',
      '...888...888....',
      '..99I.....9II...',
      '.99I......9II...',
      '.99I......9III..'],
    passB: [                   // すれちがい（後ろの脚が上がる）
      '....8888777.....',
      '....778.777.....',
      '....778.778.....',
      '....888.888.....',
      '....9II.99I.....',
      '....9III99I.....',
      '........999I....'],
    lunge: [                   // 1歩ふみこむ
      '.....8888777....',
      '....788..7778...',
      '...788....7778..',
      '..888......888..',
      '.9II.......99I..',
      '9II........99I..',
      '9II........999I.']
  };

  /* ---------- 職業ごとの小物 ---------- */
  var HELM = [                 // かぶと（顔は出す、ほお当てつき。Y＝ひたいの帯）。髪の代わりに置く (5,3)
    '.....wwwwgg....',
    '...wwwwwwgggg..',
    '..wwwwwwggggggg',
    '.wwwwwwgggggggG',
    '.wwwwwggggggggG',
    '.wwwggYYYYYYYYY',
    '.wwgggG........',
    '.wwgggG........',
    '.wgggggG.......',
    '.wggggggG......',
    '.GGGGGgG.......',
    '.......G.......',
    '...............'];
  var PLUME = ['..BBBBBB.', '.BBbbb...', 'BBb......', 'Bb.......', 'b........'];        // 飾り羽 (4,2)
  var BAND = { band: ['rRRRRRRRRRRRRRr'], hang: ['...r', '..Rr', '.RR.', '.R..'], fly: ['RR..', '.RRr', 'RRr.'] };   // はちまき (5,8)。結び目とはし: 垂れる (1,8)／なびく (1,7)
  var TAIL = ['.ttb', 'tTtb', 'ttx.', '.x..'];                           // 結んだ髪 (2,10)
  var CIRCLET = ['yYYYYYYOYYy', '.......O...'];                            // サークレット (9,7)
  var SCARF = { hang: { at: [7, 15], rows: ['...W', '..WW', '.WW.', '.Ww.', 'Ww..'] }, fly: { at: [3, 16], rows: ['WWwWWWWW', 'W..wwWWW'] } };   // スカーフのはし
  var SHIELD = ['@@@@@', '@bYu@', '@YYY@', '@bYu@', '@bYu@', '.@Y@.', '..@..'];   // 盾 5×7。置く所 (5,17)
  var CAPE = {
    hang: { at: [4, 17], rows: [
      '....@@@@@.',
      '...@@#@@@@',
      '...@@#@@@@',
      '..@@@#@@@@',
      '..@@#@@#@@',
      '..@@#@@#@@',
      '.@@@#@@#@@',
      '.@@#@@@#@@',
      '.@##@@##@.'] },
    fly: { at: [0, 17], rows: [
      '.......@@@@@@.',
      '.....@@@@@@@@.',
      '...@@@@#@@@@@@',
      '..@@@##@@@#@@@',
      '.@@@#@@@@#@@@@',
      '.@##@@@##@@@@@',
      '..@.@@#@@@@@@@',
      '.....#@@@.@@@@'] },
    bigHang: { at: [3, 16], rows: [
      '......@@@..',
      '.....@@@@@.',
      '....@@#@@@@',
      '....@@#@@@@',
      '...@@@#@@@@',
      '...@@#@@#@@',
      '..@@@#@@#@@',
      '..@@#@@@#@@',
      '.@@@#@@@#@@',
      '.@@#@@@#@@@',
      '@@@#@@##@@.',
      '@##@@##@@..'] },
    bigFly: { at: [0, 16], rows: [
      '.......@@@@@@.',
      '.....@@@@@@@@.',
      '...@@@@#@@@@@@',
      '.@@@@##@@@#@@@',
      '.@@@#@@@@#@@@@',
      '.@##@@@##@@@@@',
      '.#@@@@#@@@@@@@',
      '.@@@##@@@@@@@@',
      '..@#@@@#@.@@@@',
      '...@@.@@...@@.'] }
  };

  var JOBS = {
    minarai: { map: { H: 'E', K: 'e', N: 'D', Q: 'a', U: 'f', Z: 'x', n: 'Y', 7: 'G', 8: '1', 9: 'x', I: 'X' }, staff: 1 },
    senshi: { map: { H: 'T', K: 't', N: 'x', Q: 'R', U: 'r', Z: 'X', n: 'X', 7: 'G', 8: '1', 9: 'x', I: 'X' }, band: 1,
      sword: { len: 5, blade: ['w', 'g'], guard: 'z', hilt: 'x' } },
    kenshi: { map: { H: 'C', K: 'B', N: 'b', Q: 'W', U: 'w', Z: 'u', n: 'u', 7: 'G', 8: '1', 9: 'x', I: 'X' }, tail: 1, scarf: 1,
      sword: { len: 9, thin: 1, blade: ['W', 'g'], guard: 'Y', hilt: 'u' } },
    kishi: { map: { H: 'w', K: 'g', N: 'G', Q: 'g', U: 'G', Z: '1', n: '1', 7: 'G', 8: '1', 9: 'G', I: '1' }, helm: { Y: 'G' },
      shield: { '@': 'w' }, sword: { len: 7, wide: 1, blade: ['W', 'g'], guard: 'Y', hilt: '1' } },
    seikishi: { map: { H: 'i', K: 'W', N: 'w', Q: 'Y', U: 'y', Z: 'y', n: 'Y', 7: 'w', 8: 'g', 9: 'Y', I: 'y' }, helm: { w: 'i', g: 'W', G: 'w' }, plume: 1, trim: 1,
      shield: { '@': 'Y', b: 'W', u: 'w', Y: 'b' }, cape: ['hang', 'fly', { '@': 'b', '#': 'u' }], sword: { len: 8, blade: ['i', 'c'], glow: 'C', guard: 'Y', hilt: 'b' } },
    yusha: { map: { H: 'b', K: 'u', N: '1', Q: 'Y', U: 'y', Z: 'Y', n: 'V', 7: 'W', 8: 'w', 9: 't', I: 'x' }, circlet: 1, trim: 1,
      cape: ['bigHang', 'bigFly', { '@': 'R', '#': 'r' }], sword: { len: 8, blade: ['Y', 'y'], aura: 'V', guard: 'y', hilt: 'X' } }
  };

  // 剣: にぎり (hx,hy) から向き dir へ。柄 → つば → 刃（光の側と影の側の2本）
  var DIR = { ur: [1, -1, 1, 0, 1, 1], u: [0, -1, 1, 0, 1, 0], r: [1, 0, 0, 1, 0, 1], dr: [1, 1, 0, 1, 1, -1], ub: [-0.5, -1, 1, 0, 1, 0] };
  var MAXLEN = { ur: 9, u: 9, r: 8, dr: 7, ub: 7 };
  function sword(g, s, hx, hy, dir) {
    var d = DIR[dir], len = Math.min(s.len, MAXLEN[dir] - (s.aura ? 1 : 0)), t, cells = [];
    if ((dir === 'u' || dir === 'ub') && (s.wide || s.glow || s.aura)) hx++;          // 3本の刃は頭にくっつかないよう1ドット前へ
    function P(t, side) { return [hx + Math.round(d[0] * t) + (side || 0) * d[2], hy + Math.round(d[1] * t) + (side || 0) * d[3]]; }
    for (t = 2; t <= len + 1; t++) {
      cells.push([P(t), s.blade[0]]);
      if (t <= len) { if (t <= (len >> 1) + 1 || !(s.thin || s.aura)) cells.push([P(t, 1), s.blade[1]]); else if (s.aura) cells.push([P(t, 1), s.aura]); }
      if (t < len && (s.wide || s.glow || s.aura)) cells.push([P(t, -1), s.wide ? s.blade[0] : s.glow || s.aura]);
    }
    if (s.aura) cells.push([P(len + 2), s.aura]);
    cells.forEach(function (c) { g.px(c[0][0], c[0][1], c[1]); });
    var q = P(1);
    g.px(q[0], q[1], s.guard).px(q[0] + d[4], q[1] + d[5], s.guard);
    if (dir !== 'dr') g.px(q[0] - d[4], q[1] - d[5], s.guard);
    if (d[4] === 1 && d[5] === 0) g.px(q[0] + 2, q[1], s.guard);
    if (d[4] === 0) g.px(q[0], q[1] + 2, s.guard);
    q = P(0); g.px(q[0], q[1], s.hilt); q = P(-1); if (dir !== 'ub') g.px(q[0], q[1], s.hilt);
    return P(len + 1);
  }
  // 木の杖: 先（丸い方）(x,y) から長さ len。縦（下へ）か、横 h（後ろへ）
  function staff(g, x, y, len, h) {
    for (var i = 1; i < len; i++) g.px(h ? x - i : x, h ? y : y + i, i % 7 === 5 ? 'x' : i < len * 0.6 ? 'T' : 't');
    if (h) g.px(x, y + 1, 'T').px(x - 1, y + 2, 't'); else g.px(x + 1, y, 'T').px(x + 2, y + 1, 't');      // 先のくるり
  }

  /* ---------- 11コマ（3-3 の並び）: 脚 / 体のずれ bx,by / 前の腕と ax / マントがなびく fly ---------- */
  var POSE = [
    { leg: 'stand', arm: 'idle' },                               // 0 idle0
    { leg: 'stand', arm: 'idle', by: 1 },                        // 1 idle1 息
    { leg: 'stepA', arm: 'idle', ax: -1, fly: 1, walk: 1 },      // 2 walk0
    { leg: 'passA', arm: 'idle', by: -1, walk: 1 },              // 3 walk1
    { leg: 'stepB', arm: 'idle', ax: 1, fly: 1, walk: 1 },       // 4 walk2
    { leg: 'passB', arm: 'idle', by: -1, walk: 1 },              // 5 walk3
    { leg: 'stand', arm: 'back', bx: -1, jab: ['idle', 0, 3] },  // 6 attack0 構え（jab＝見習いの杖の突き: 腕・ax・先の出かた）
    { leg: 'lunge', arm: 'fwd', bx: 1, jab: ['fwd', 0, 7] },     // 7 attack1 振り下ろし
    { leg: 'lunge', arm: 'down', bx: 1, jab: ['fwd', 1, 8] },    // 8 attack2 振り切り
    { leg: 'stand', arm: 'up', spark: 1 },                       // 9 victory0
    { leg: 'stand', arm: 'up', by: -1, fly: 1 }                  // 10 victory1
  ];

  function heroFrame(job, p) {
    var J = JOBS[job], m = J.map, g = new G(32, 32), bx = p.bx || 0, by = p.by || 0, jab = J.staff && p.jab, ax = bx + (jab ? jab[1] : p.ax || 0) + (J.staff && p.walk ? 1 : 0), arm, hx, hy, tip, c;
    function put(x, y, rows, map) { g.put(x + bx, y + by, rows, map); }
    // マント・スカーフのはし（いちばん後ろ）
    if (J.cape) { c = CAPE[J.cape[p.fly ? 1 : 0]]; put(c.at[0], c.at[1], c.rows, J.cape[2]); }
    g.put(6, 22, LEGS[p.leg], m);
    put(8, 17, BACKARM, m);
    if (J.scarf) { c = SCARF[p.fly ? 'fly' : 'hang']; put(c.at[0], c.at[1], c.rows); }
    if (J.shield) put(5, 17, SHIELD, J.shield);
    put(8, 16, TORSO, m);
    if (J.trim) put(15, 17, ['Y', 'Y', 'Y', 'Y']);
    put(5, 3, FACE);
    if (J.helm) put(5, 3, HELM, J.helm); else put(5, 3, HAIR);
    if (J.plume) put(4, 2, PLUME);
    if (J.band) { put(5, 7, BAND.band); put(1, p.fly ? 6 : 7, p.fly ? BAND.fly : BAND.hang); }
    if (J.tail) put(2, 9, TAIL);
    if (J.circlet) put(9, 7, CIRCLET);
    // 前の腕と武器
    arm = ARM[jab ? jab[0] : J.staff && p.arm === 'idle' ? 'hold' : p.arm];
    hx = arm.hand[0] + ax; hy = arm.hand[1] + by;
    if (J.sword) tip = sword(g, J.sword, hx, hy, arm.dir);
    else if (jab) staff(g, hx + jab[2], hy + (jab[0] === 'fwd' ? 1 : -1), 19, 1);
    else if (arm.dir === 'v') staff(g, hx, 7, 22);
    else { staff(g, hx, hy - 9, 19); tip = [hx, hy - 9]; }
    g.put(arm.at[0] + ax, arm.at[1] + by, arm.rows, m);
    if (p.spark && tip) g.px(tip[0], tip[1], 'W').px(tip[0], tip[1] - 1, 'V').px(tip[0] - 1, tip[1], 'V').px(tip[0] + 1, tip[1], 'V').px(tip[0], tip[1] + 1, 'V');
    return g.outline('0');
  }

  /* ---------- 地図のコマ（16×16・2頭身。武器は描かず、職業の目印だけ）。置く所はどれも (2,2) から ---------- */
  var T_FACE = ['', '', '', '.....ssssss', '....sS0SS0S', '....sS0SS0S', '.....sSSSS.'];
  var T_HAIR = ['...ttttt...', '..tTTttttt.', '.ttTttttttx', 'ttttx..x..x', 'tttx.......', '.ttx.......', '.xx........'];
  var T_HELM = ['...wwwgg...', '..wwwwgggg.', '.wwwwgggggG', '.wwwgYYYYYY', '.wwgG......', '.wggG......', '.GGG.......'];
  var T_BODY = ['...HKQQQN..', '..sHKKKKNs.'];                             // (2,9)
  var T_LEGS = [['....7878...', '...9I..9I..'], ['....7878...', '....9I9I...']];   // (2,11) 脚を開く／そろえる
  var T_CAPE = ['..@', '.@@', '@@#', '@##'];                                // (2,9)
  function tokenFrame(job, n) {
    var J = JOBS[job], g = new G(16, 16), y = n ? 1 : 2;                    // walk1 は1ドット上
    if (J.cape) g.put(2, y + 7, T_CAPE, J.cape[2]);
    g.put(2, y + 7, T_BODY, J.map).put(2, y + 9, T_LEGS[n], J.map).put(2, y, T_FACE);
    if (J.helm) g.put(2, y, T_HELM, J.helm); else g.put(2, y, T_HAIR);
    if (J.scarf) g.put(2, y + 7, n ? ['WWWWWWWWw'] : ['.WWWWWWWw', 'w']);
    if (J.plume) g.put(1, y, ['..BB', '.Bb.', 'Bb..', 'b...']);
    if (J.band) g.put(1, y + 2, ['.rRRRRRRRRRr', n ? 'RR' : 'R.', n ? '..' : 'R.']);
    if (J.circlet) g.put(6, y + 2, ['yYYYOYY']);
    return g.outline('0');
  }

  Object.keys(JOBS).forEach(function (job) {
    PX.def({ id: 'hero_' + job, w: 32, h: 32, face: 'right',
      anims: { idle: { frames: [0, 1], ms: 500 }, walk: { frames: [2, 3, 4, 5], ms: 150 }, attack: { frames: [6, 7, 8], ms: 80, once: true }, victory: { frames: [9, 10], ms: 250 } },
      frames: POSE.map(function (p) { return heroFrame(job, p); }) });
    PX.def({ id: 'token_' + job, w: 16, h: 16, face: 'right', air: [1], anims: { walk: { frames: [0, 1], ms: 150 } }, frames: [tokenFrame(job, 0), tokenFrame(job, 1)] });
  });
})();
