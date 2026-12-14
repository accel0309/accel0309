/* ドット絵の土台: 文字の行列 → キャンバス（にじまない整数倍）。色は data/palette.json の1文字=1色 */
(function (root) {
  'use strict';
  var PX = { pal: {}, S: 1, dot: 1, DW: 216, spr: root.SPR || (root.SPR = {}) };
  var rgbCache = {};
  PX.setPal = function (colors) { PX.pal = colors || {}; rgbCache = {}; urlCache = {}; };
  function rgb(hex) {
    var c = rgbCache[hex];
    if (!c) c = rgbCache[hex] = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
    return c;
  }
  // tint: { c: '#101a3c', a: 0.45 } で夜の色に寄せる
  PX.color = function (ch, swap, tint) {
    if (ch === '.' || ch === ' ') return null;
    if (swap && swap[ch]) ch = swap[ch];
    var hex = ch.charAt(0) === '#' ? ch : PX.pal[ch];
    if (!hex) return null;
    if (!tint) return hex;
    var a = rgb(hex), b = rgb(tint.c), t = tint.a;
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')';
  };
  PX.rows = function (name) { return typeof name === 'string' ? PX.spr[name] : name; };
  PX.size = function (name) { var r = PX.rows(name); return r ? [r[0].length, r.length] : [0, 0]; };
  // x・y・s は実ピクセル（整数）。flip で左右を返す
  PX.draw = function (ctx, name, x, y, s, swap, tint, flip) {
    var rows = PX.rows(name);
    if (!rows) return;
    for (var j = 0; j < rows.length; j++) {
      var row = rows[j], w = row.length, i = 0;
      while (i < w) {
        var ch = row.charAt(flip ? w - 1 - i : i), n = 1;
        while (i + n < w && row.charAt(flip ? w - 1 - i - n : i + n) === ch) n++;
        var col = PX.color(ch, swap, tint);
        if (col) { ctx.fillStyle = col; ctx.fillRect(x + i * s, y + j * s, n * s, s); }
        i += n;
      }
    }
  };
  // 画面の幅から、1ドット＝何実ピクセルかを決める（設計の幅は216ドット）
  PX.calc = function () {
    var dpr = root.devicePixelRatio || 1, w = (root.innerWidth || 360);
    PX.dpr = dpr;
    PX.S = Math.max(1, Math.floor(w * dpr / PX.DW + 0.001));
    PX.dot = PX.S / dpr;
    var st = document.documentElement.style;
    st.setProperty('--dot', PX.dot + 'px');
    st.setProperty('--gw', (PX.DW * PX.dot) + 'px');
    return PX.S;
  };
  function parseSwap(str) {
    if (!str) return null;
    var o = {};
    str.split(',').forEach(function (p) { var kv = p.split('='); if (kv.length === 2) o[kv[0]] = kv[1]; });
    return o;
  }
  PX.swapStr = function (o) { return o ? Object.keys(o).map(function (k) { return k + '=' + o[k]; }).join(',') : ''; };
  // HTML に置くドット絵。k はドットの倍率（1ドット＝S×k 実ピクセル）
  PX.tag = function (name, k, swap, cls, night) {
    return '<canvas class="px' + (cls ? ' ' + cls : '') + '" data-spr="' + name + '" data-k="' + (k || 1) + '"' +
      (swap ? ' data-sw="' + (typeof swap === 'string' ? swap : PX.swapStr(swap)) + '"' : '') + (night ? ' data-night="1"' : '') + ' aria-hidden="true"></canvas>';
  };
  PX.NIGHT = { c: '#101a3c', a: 0.42 };
  PX.EMPTY = ['................', '................', '................', '................', '................', '................', '................', '................', '................', '................', '................', '................', '................', '................', '................', '................'];
  PX.paintOne = function (cv) {
    var name = cv.getAttribute('data-spr'), rows = PX.spr[name] || PX.EMPTY;
    var k = +cv.getAttribute('data-k') || 1, s = PX.S * k, w = rows[0].length * s, h = rows.length * s;
    cv.width = w; cv.height = h;
    cv.style.width = (w / PX.dpr) + 'px'; cv.style.height = (h / PX.dpr) + 'px';
    var ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    PX.draw(ctx, rows, 0, 0, s, parseSwap(cv.getAttribute('data-sw')), cv.getAttribute('data-night') ? PX.NIGHT : null);
    cv.setAttribute('data-done', PX.S + '');
  };
  PX.paint = function (el) {
    var list = (el || document).querySelectorAll('canvas.px[data-spr]');
    for (var i = 0; i < list.length; i++) if (list[i].getAttribute('data-done') !== PX.S + '') PX.paintOne(list[i]);
  };
  // 窓の枠（9分割）などに使う、等倍の絵のURL
  var urlCache = {};
  PX.url = function (name, swap) {
    var key = name + '|' + PX.swapStr(swap);
    if (urlCache[key]) return urlCache[key];
    var rows = PX.spr[name];
    if (!rows || !root.document) return '';
    var cv = document.createElement('canvas');
    cv.width = rows[0].length; cv.height = rows.length;
    PX.draw(cv.getContext('2d'), rows, 0, 0, 1, swap);
    return (urlCache[key] = cv.toDataURL());
  };
  // 絵の行列が正しいか（幅がそろっているか・知らない文字が無いか）
  PX.check = function (name, slots) {
    var rows = PX.spr[name], bad = [];
    if (!rows || !rows.length) return ['無い'];
    var w = rows[0].length;
    rows.forEach(function (r, j) {
      if (r.length !== w) bad.push((j + 1) + '行めの幅が ' + r.length + '（' + w + ' のはず）');
      for (var i = 0; i < r.length; i++) { var ch = r.charAt(i); if (ch !== '.' && !PX.pal[ch] && (slots || 'PQRSTUVWXYZ').indexOf(ch) < 0) bad.push((j + 1) + '行めに知らない文字 ' + ch); }
    });
    return bad;
  };
  root.PX = PX;
  if (typeof module !== 'undefined' && module.exports) module.exports = PX;
})(typeof window !== 'undefined' ? window : globalThis);
