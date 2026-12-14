/* ドット絵（すべて自作）。16×16マス。H=左半分だけ書いて左右対称にする */
(function (root) {
  'use strict';
  var K = '#120c26';
  function mirror(rows) {
    return rows.map(function (r) {
      var l = (r + '........').slice(0, 8);
      return l + l.split('').reverse().join('');
    });
  }
  var BLANK = '........';
  function padRows(rows) { var out = rows.slice(); while (out.length < 16) out.push(BLANK); return out; }

  var HERO = mirror([
    '........', '.....kkk', '....khhh', '...khhhh', '...khhff', '...kfeff', '...kffff', '....kfff',
    '...kkccc', '..kscccc', '..kfkcca', '...kkbbb', '....kppp', '....kppk', '...kooo.', '...kkkk.']);
  // 職業ごとの色と持ち物（[x, y, 色記号]）
  function col(x, y0, y1, c) { var a = []; for (var y = y0; y <= y1; y++) a.push([x, y, c]); return a; }
  function row(y, x0, x1, c) { var a = []; for (var x = x0; x <= x1; x++) a.push([x, y, c]); return a; }
  var SWORD = col(14, 2, 8, 'i').concat([[13, 9, 'g'], [14, 9, 'g'], [15, 9, 'g'], [14, 10, 'w'], [14, 11, 'w'], [14, 1, 'k']]);
  var SHIELD = row(8, 0, 2, 'k').concat(row(9, 0, 2, 'i'), row(10, 0, 2, 'i'), row(11, 0, 2, 'i'), row(12, 1, 1, 'i'),
    [[1, 10, 'a'], [0, 12, 'k'], [2, 12, 'k'], [1, 13, 'k']]);
  var CAPE = [[2, 11, 'r'], [2, 12, 'r'], [2, 13, 'r'], [3, 12, 'r'], [3, 13, 'r'], [13, 11, 'r'], [13, 12, 'r'], [13, 13, 'r'], [12, 12, 'r'], [12, 13, 'r']];
  var JOBS = [
    { pal: { h: '#7a4a2a', f: '#f2c9a0', e: K, c: '#9b7b4f', s: '#b08d5e', a: '#e2d2a0', b: '#5a4028', p: '#56648f', o: '#4a3424', w: '#b98a4a' },
      ov: col(14, 4, 12, 'w') },
    { pal: { h: '#7a4a2a', f: '#f2c9a0', e: K, c: '#b4533c', s: '#c9c9d4', a: '#f5c542', b: '#4a2f22', p: '#6b5a48', o: '#3b2a20', w: '#8a5a2b', i: '#c9c9d4', r: '#e8584f' },
      ov: row(4, 4, 11, 'r').concat(col(14, 5, 12, 'w'), [[13, 4, 'i'], [14, 4, 'i'], [15, 4, 'i'], [15, 5, 'i'], [15, 6, 'i'], [13, 5, 'i']]) },
    { pal: { h: '#7a4a2a', f: '#f2c9a0', e: K, c: '#3f6fb5', s: '#2f548c', a: '#f5c542', b: '#3a2a20', p: '#2d3f66', o: '#4a3424', w: '#7a4a2a', i: '#dfe6f2', g: '#f5c542', r: '#e8584f' },
      ov: row(8, 5, 10, 'r').concat(SWORD) },
    { pal: { h: '#b9c0cf', f: '#f2c9a0', e: K, c: '#9aa3b5', s: '#c9d0de', a: '#5fb0ff', b: '#555e73', p: '#6b7488', o: '#3d4455', w: '#7a4a2a', i: '#dfe6f2', g: '#f5c542', r: '#e8584f' },
      ov: row(4, 4, 11, 'h').concat([[7, 0, 'r'], [8, 0, 'r'], [7, 1, 'r'], [8, 1, 'r']], SWORD, SHIELD) },
    { pal: { h: '#f2f2f7', f: '#f2c9a0', e: K, c: '#f2f2f7', s: '#f5c542', a: '#f5c542', b: '#c9a227', p: '#d9d9e4', o: '#c9a227', w: '#c9a227', i: '#ffffff', g: '#f5c542', r: '#5fb0ff' },
      ov: row(4, 4, 11, 'g').concat([[7, 0, 'g'], [8, 0, 'g'], [7, 1, 'g'], [8, 1, 'g']], CAPE, SWORD, SHIELD) },
    { pal: { h: '#7a4a2a', f: '#f2c9a0', e: K, c: '#3f6fb5', s: '#f5c542', a: '#f5c542', b: '#c9a227', p: '#2d3f66', o: '#8a5a2b', w: '#c9a227', i: '#ffffff', g: '#f5c542', r: '#e8584f' },
      ov: [[5, 0, 'g'], [7, 0, 'g'], [8, 0, 'g'], [10, 0, 'g']].concat(row(1, 5, 10, 'g'), CAPE, SWORD) }
  ];

  var PETS = [
    { rows: mirror(['........', '........', '........', '......kk', '.....kww', '....kwww', '....kwgw', '...kwwww',
      '...kwwwg', '...kgwww', '...kwwww', '...kwwgw', '....kwww', '.....kkk', '........', '........']),
      pal: { w: '#f4ecd8', g: '#6fd08a' } },
    { rows: mirror(['........', '........', '........', '....k...', '...kgkkk', '..kggggg', '..kgeegg', '..kgeegg',
      '..kgggng', '...kgggg', '..kkkyyy', '.kwkgyyy', '..kkgyyy', '...kgggk', '...kkkk.', '........']),
      pal: { g: '#7fdc8f', e: K, n: '#3f9a58', y: '#f4ecd8', w: '#f2a65a' } },
    { rows: mirror(['........', '...k....', '...kk...', '...kgkkk', '..kggggg', '..kgeegg', '..kgeegg', '..kgggng',
      '...kgggg', 'k..kkyyy', 'kk.kgyyy', 'kwkkgyyy', 'kwwkgyyy', '.kkkgggk', '...kkkk.', '........']),
      pal: { g: '#4fc7a0', e: K, n: '#2c8a6c', y: '#f4ecd8', w: '#f2a65a' } },
    { rows: mirror(['..k.....', '..kk....', '...kkkkk', '..kggggg', '..kgeggg', '..kggggg', '...kggnn', 'kk..kggg',
      'kwk.kkyy', 'kwwkkgyy', 'kwwwkgyy', 'kwwkkgyy', '.kk.kgyy', '....kggk', '...kkkk.', '........']),
      pal: { g: '#3fa8c7', e: '#fff2a8', n: '#1f6f8a', y: '#f4ecd8', w: '#f28a5a' } },
    { rows: mirror(['.k...k..', '.kk..kk.', '..kkkkkk', '..kggggg', 'k.kgeggg', 'kkkggggg', 'kwkkggnn', 'kwwkkggg',
      'kwwwkkyy', 'kwwwwkyy', 'kwwwkgyy', 'kwwkkgyy', 'kkk.kgyy', '...kkggk', '...kggk.', '...kkkk.']),
      pal: { g: '#2f9f6a', e: '#fff2a8', n: '#17603c', y: '#f5c542', w: '#e8584f' } }
  ];

  var BOSSES = [
    { rows: mirror(['........', '........', '.....kkk', 'k...kggg', 'kk.kgggg', 'kgkggggg', '.kggeegg', '..kggggg',
      '..kgmtmm', '...kgggg', '..kkbbbb', '.kgkbbbb', '.kgkbbbb', '..kkpppk', '...kggk.', '...kkkk.']),
      pal: { g: '#6fbf4a', e: '#fff2a8', m: '#3a1a1a', t: '#f4ecd8', b: '#8a5a2b', p: '#5a4028', w: '#b98a4a' }, body: 'g',
      ov: col(14, 6, 11, 'w').concat([[13, 4, 'w'], [14, 4, 'w'], [15, 4, 'w'], [13, 5, 'w'], [14, 5, 'w'], [15, 5, 'w'], [14, 3, 'k']]) },
    { rows: mirror(['........', '.k......', '.kk.....', '.kwk..kk', '.kwwkkww', '.kwwwwww', '..kwewww', '..kwwwww',
      '...kwwll', '...kwlln', '..kkwlll', '.kwwkwll', '.kwwwkww', '.kwwwkww', '.kllkkll', '.kkkkkkk']),
      pal: { w: '#7f8aa0', e: '#fff2a8', l: '#d9dde8', n: K }, body: 'w' },
    { rows: mirror(['........', '....kkkk', '...kgggg', '..kggggg', '..kgeegg', '..kggggg', '..kgtggg', '..kgtmmm',
      '.kkkgggg', 'kggkaaaa', 'kggkaaaa', 'kggkaaaa', '.kkkbbbb', '...kpppk', '..kgggk.', '..kkkkk.']),
      pal: { g: '#4f9a6a', e: '#e8584f', t: '#f4ecd8', m: '#3a1a1a', a: '#8a6a45', b: '#f5c542', p: '#5a4028' }, body: 'g' },
    { rows: mirror(['........', '...kkkkk', '...kssss', '...kscss', '...ksees', '...kssss', 'kkkkkkss', 'kssskscs',
      'ksssksss', 'kscskssa', 'ksssksss', 'kkkkkscs', '...kssss', '...ksssk', '..kkssk.', '..kkkkk.']),
      pal: { s: '#9a94a8', c: '#6f697d', e: '#7fe8ff', a: '#7fe8ff' }, body: 's' },
    { rows: mirror(['.....kkk', '....kppp', '...kpppp', '...kppdd', '...kpded', '...kppdd', '..kkpppp', '.kpppppp',
      '.kpppppa', '.kppkppp', '.kffkppp', '..kkpppp', '..kppppp', '.kpppppp', '.kpppppp', '.kkkkkkk']),
      pal: { p: '#6a3fa0', d: '#1f1038', e: '#fff2a8', a: '#f5c542', f: '#d9c9e8', w: '#8a5a2b', o: '#7fe8ff' }, body: 'p',
      ov: col(15, 3, 14, 'w').concat([[14, 0, 'k'], [15, 0, 'o'], [14, 1, 'o'], [15, 1, 'o'], [14, 2, 'o'], [15, 2, 'o']]) },
    { rows: mirror(['..k...k.', '..kk.kk.', '...kkkkk', 'k..krrrr', 'kk.kreer', 'kwkkrrrr', 'kwwkrrnn', 'kwwwkrtt',
      'kwwwwkrr', 'kwwwkkyy', 'kwwkkryy', 'kwk.kryy', 'kk.kkryy', '...krrry', '..krrkrr', '..kkkkkk']),
      pal: { r: '#d9483f', e: '#fff2a8', n: K, t: '#f4ecd8', y: '#f5c542', w: '#8a2f3a' }, body: 'r' }
  ];
  // 町ごとの着せ替え（体の色に混ぜる色）
  var SKIN = ['#e8f4ff', '#ffb45a', '#7fdc8f', '#ff9ac8', '#b8f0e0', '#5f9fe8', '#fff2a8', '#e8c070', '#c8d0ff', '#f0a030', '#c8603a', '#8a4a6a'];

  var ITEMS = {
    chest: { rows: mirror(['........', '........', '........', '..kkkkkk', '.kwwwwww', 'kwwwwwww', 'kwwwwwww', 'kgggggaa',
      'kkkkkkaa', 'kwwwwwaa', 'kwwwwwww', 'kwwwwwww', 'kggggggg', 'kkkkkkkk', '........', '........']),
      pal: { w: '#8a5a2b', g: '#f5c542', a: '#fff2a8' } },
    chestOpen: { rows: mirror(['..kkkkkk', '.kwwwwww', 'kwwwwwww', 'kggggggg', 'kkkkkkkk', '.kyyyyyy', '.kyhyyhy', 'kkkkkkkk',
      'kwwwwwaa', 'kwwwwwaa', 'kwwwwwww', 'kwwwwwww', 'kggggggg', 'kkkkkkkk', '........', '........']),
      pal: { w: '#8a5a2b', g: '#f5c542', a: '#fff2a8', y: '#f5c542', h: '#fff8d0' } },
    potion: { rows: mirror(['........', '........', '......kk', '......kc', '......kk', '......kl', '.....kkl', '....klll',
      '...klrrr', '...krrrr', '...krrhr', '...krrrr', '....krrr', '.....kkk', '........', '........']),
      pal: { c: '#b98a4a', l: '#dff4ff', r: '#ff7fa8', h: '#ffd0e0' } },
    coin: { rows: mirror(['........', '........', '........', '.....kkk', '...kkyyy', '..kyyyyy', '..kyydyy', '.kyyydyy',
      '.kyyydyy', '..kyydyy', '..kyyyyy', '...kkyyy', '.....kkk', '........', '........', '........']),
      pal: { y: '#f5c542', d: '#c9962a' } },
    bag: { rows: mirror(['........', '........', '.....kkk', '....kbbb', '.....kkr', '....kbbb', '...kbbbb', '..kbbbbb',
      '..kbbbby', '.kbbbbyy', '.kbbbbby', '.kbbbbbb', '..kbbbbb', '...kkkkk', '........', '........']),
      pal: { b: '#b98a4a', r: '#e8584f', y: '#f5c542' } },
    book: { rows: mirror(['........', '........', '........', '..kkkkkk', '.kbbbbbk', '.kbwwwwk', '.kbwllwk', '.kbwwwwk',
      '.kbwllwk', '.kbwwwwk', '.kbbbbbk', '..kkkkkk', '........', '........', '........', '........']),
      pal: { b: '#b4533c', w: '#f4ecd8', l: '#a89a78' } },
    scroll: { rows: mirror(['........', '........', '.kkkkkkk', 'kppppppp', '.kkkkkkk', '..kppppp', '..kpllll', '..kppppp',
      '..kpllll', '..kppppp', '..kpllpp', '.kkkkkkk', 'kppppppp', '.kkkkkkk', '........', '........']),
      pal: { p: '#f4ecd8', l: '#a89a78' } },
    gear: { rows: mirror(['........', '......kk', '..kk.kii', '.kiikkii', '.kiiiiii', '..kiiikk', '.kkiik..', 'kiiiik..',
      'kiiiik..', '.kkiik..', '..kiiikk', '.kiiiiii', '.kiikkii', '..kk.kii', '......kk', '........']),
      pal: { i: '#d8c59a' } },
    flag: { rows: ['................', '................', '....kk..........', '....kwkkkkkk....', '....kwrrrrrrk...', '....kwrrrrrk....',
      '....kwrrrrrrk...', '....kwkkkkkk....', '....kw..........', '....kw..........', '....kw..........', '....kw..........',
      '...kkwkk........', '..kggggggk......', '.kggggggggk.....', '.kkkkkkkkkk.....'],
      pal: { w: '#f4ecd8', r: '#e8584f', g: '#4fa05c' } },
    star: { rows: mirror(['........', '........', '.......k', '......ky', '......ky', '.kkkkkyy', '.kyyyyyy', '..kyyyyy',
      '...kyyyy', '...kyyyy', '..kyykyy', '..kykkky'.slice(0, 8), '..kk..kk', '........', '........', '........']),
      pal: { y: '#f5c542' } }
  };

  function mix(a, b, t) {
    function p(h, i) { return parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); }
    var out = '#';
    for (var i = 0; i < 3; i++) { var v = Math.round(p(a, i) * (1 - t) + p(b, i) * t); out += (v < 16 ? '0' : '') + v.toString(16); }
    return out;
  }

  function spec(name) {
    var parts = String(name).split(':'), kind = parts[0], n = +parts[1] || 0;
    if (kind === 'hero') { var j = JOBS[Math.max(0, Math.min(JOBS.length - 1, n))]; return { rows: HERO, pal: j.pal, ov: j.ov }; }
    if (kind === 'pet') return PETS[Math.max(0, Math.min(PETS.length - 1, n))];
    if (kind === 'boss') {
      var b = BOSSES[Math.max(0, Math.min(BOSSES.length - 1, n))];
      if (parts[2] == null || parts[2] === '') return b;
      var skin = SKIN[(+parts[2] || 0) % SKIN.length], pal = {};
      Object.keys(b.pal).forEach(function (k) { pal[k] = b.pal[k]; });
      pal[b.body] = mix(b.pal[b.body], skin, 0.42);
      return { rows: b.rows, pal: pal, ov: b.ov };
    }
    return ITEMS[kind] || ITEMS.star;
  }

  function paint(ctx, name, ox, oy, px) {
    var s = spec(name), rows = padRows(s.rows), pal = s.pal || {};
    px = px || 1;
    function dot(x, y, ch) {
      if (ch === '.' || ch === ' ') return;
      ctx.fillStyle = ch === 'k' ? K : (pal[ch] || '#ff00ff');
      ctx.fillRect(ox + x * px, oy + y * px, px, px);
    }
    for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) dot(x, y, rows[y].charAt(x));
    (s.ov || []).forEach(function (o) { dot(o[0], o[1], o[2]); });
  }

  var cache = {};
  function url(name) {
    if (cache[name]) return cache[name];
    var c = document.createElement('canvas');
    c.width = 16; c.height = 16;
    paint(c.getContext('2d'), name, 0, 0, 1);
    try { cache[name] = c.toDataURL('image/png'); } catch (e) { cache[name] = ''; }
    return cache[name];
  }
  function img(name, size, cls) {
    return '<img class="px ' + (cls || '') + '" src="' + url(name) + '" width="' + size + '" height="' + size + '" alt="">';
  }

  root.SP = { paint: paint, url: url, img: img, mix: mix, SKIN: SKIN };
})(window);
