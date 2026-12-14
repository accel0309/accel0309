/* ドット絵の土台（pixel/仕様_ドット絵の決まり）: 文字の行列 → キャンバス。色は共通パレットの1文字＝1色、「.」は透明。
   1ドット＝floor(実ピクセルの幅 ÷ 216) 実ピクセル。拡大は必ず整数倍で、にじませない */
(function (root) {
  'use strict';
  var PX = { DW: 216, n: 1, dot: 1, dpr: 1, spr: {} };
  PX.pal = { '0': '#1b1e34', '1': '#2b2d4a', '2': '#0c1024', '3': '#141a3a', '4': '#20295a', '5': '#33407e', '6': '#5465a8', 'W': '#f6f2e6', 'w': '#c6c8d9', 'g': '#8b8fae', 'G': '#575b7d',
    'S': '#ffd9b3', 's': '#f0ae84', 'k': '#c3735a', 'T': '#d39a5b', 't': '#9a5d33', 'x': '#633922', 'X': '#3d2219', 'F': '#ff7a6b', 'R': '#e03c3c', 'r': '#9b2338', 'q': '#5a1630',
    'V': '#fff1a3', 'Y': '#ffd34e', 'y': '#e09a1f', 'z': '#9c5f13', 'O': '#ff9a3c', 'o': '#c85a1e', 'L': '#b8f27a', 'E': '#5fcf55', 'e': '#2b9a4a', 'D': '#17603f', 'd': '#0f3b30',
    'J': '#8ff2d6', 'j': '#3fc7aa', 'h': '#1e8a85', 'C': '#9be0ff', 'B': '#4fa3f7', 'b': '#2e62c9', 'u': '#20398a', 'A': '#d6a8ff', 'P': '#a56ae8', 'p': '#6c3fb5', 'v': '#3e2475',
    'M': '#ffb3cf', 'm': '#ef6f9f', 'i': '#eef8ff', 'c': '#b9d6f0', 'a': '#f7dc9c', 'f': '#d9b06a' };

  /* ---------- 絵を描くための小さな道具（1マス＝1文字の板） ---------- */
  function G(w, h, fill) {
    if (!(this instanceof G)) return new G(w, h, fill);
    this.w = w; this.h = h; this.a = [];
    for (var i = 0; i < w * h; i++) this.a.push(fill || '.');
  }
  G.from = function (rows) { var g = new G(rows[0].length, rows.length); rows.forEach(function (r, y) { for (var x = 0; x < g.w; x++) g.a[y * g.w + x] = r.charAt(x) || '.'; }); return g; };
  G.prototype.get = function (x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? '.' : this.a[y * this.w + x]; };
  G.prototype.px = function (x, y, k) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h && k) this.a[y * this.w + x] = k; return this; };
  G.prototype.rect = function (x, y, w, h, k) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) this.px(x + i, y + j, k); return this; };
  G.prototype.hline = function (x, y, w, k) { return this.rect(x, y, w, 1, k); };
  G.prototype.vline = function (x, y, h, k) { return this.rect(x, y, 1, h, k); };
  // だ円（中心と半径。半径は 0.5 きざみでよい）
  G.prototype.ell = function (cx, cy, rx, ry, k) {
    for (var y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (var x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      var dx = (x - cx) / (rx + 0.01), dy = (y - cy) / (ry + 0.01);
      if (dx * dx + dy * dy <= 1) this.px(x, y, k);
    }
    return this;
  };
  G.prototype.line = function (x0, y0, x1, y1, k) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
    for (;;) { this.px(x0, y0, k); if (x0 === x1 && y0 === y1) break; var e2 = 2 * err; if (e2 > -dy) { err -= dy; x0 += sx; } if (e2 < dx) { err += dx; y0 += sy; } }
    return this;
  };
  // 多角形をぬる（点の並び [[x,y],…]）
  G.prototype.poly = function (pts, k) {
    var ys = pts.map(function (p) { return p[1]; }), y0 = Math.floor(Math.min.apply(null, ys)), y1 = Math.ceil(Math.max.apply(null, ys));
    for (var y = y0; y <= y1; y++) {
      var xs = [];
      for (var i = 0; i < pts.length; i++) {
        var a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      xs.sort(function (p, q) { return p - q; });
      for (var j = 0; j + 1 < xs.length; j += 2) for (var x = Math.round(xs[j]); x <= Math.round(xs[j + 1]); x++) this.px(x, y, k);
    }
    for (var n = 0; n < pts.length; n++) { var c = pts[n], d = pts[(n + 1) % pts.length]; this.line(c[0], c[1], d[0], d[1], k); }
    return this;
  };
  // 文字の行で置く（「.」と空白は置かない）。map で文字を別の色へ
  G.prototype.put = function (x, y, rows, map) {
    for (var j = 0; j < rows.length; j++) for (var i = 0; i < rows[j].length; i++) {
      var c = rows[j].charAt(i);
      if (c !== '.' && c !== ' ') this.px(x + i, y + j, map && map[c] ? map[c] : c);
    }
    return this;
  };
  // 別の板を重ねる（透明は重ねない）
  G.prototype.blit = function (g, x, y) { for (var j = 0; j < g.h; j++) for (var i = 0; i < g.w; i++) { var c = g.a[j * g.w + i]; if (c !== '.') this.px(x + i, y + j, c); } return this; };
  // 色の入れ替え（{元:先}）。only を渡すと、その四角の中だけ
  G.prototype.swap = function (map, only) {
    for (var y = 0; y < this.h; y++) for (var x = 0; x < this.w; x++) {
      if (only && (x < only[0] || y < only[1] || x >= only[0] + only[2] || y >= only[1] + only[3])) continue;
      var c = this.a[y * this.w + x]; if (map[c]) this.a[y * this.w + x] = map[c];
    }
    return this;
  };
  // 輪郭: 透明のマスのうち、上下左右に絵があるマスを k（ふつう 0）でぬる
  G.prototype.outline = function (k) {
    var add = [], x, y;
    for (y = 0; y < this.h; y++) for (x = 0; x < this.w; x++) {
      if (this.get(x, y) !== '.') continue;
      if (this.get(x - 1, y) !== '.' || this.get(x + 1, y) !== '.' || this.get(x, y - 1) !== '.' || this.get(x, y + 1) !== '.') add.push(y * this.w + x);
    }
    for (var i = 0; i < add.length; i++) this.a[add[i]] = k || '0';
    return this;
  };
  // 絵のふち（内側）のうち、右・下に面したマスを影の色へ、左・上に面したマスを光の色へ（{中:[光,影]}）
  G.prototype.shade = function (map) {
    var src = this.a.slice(), w = this.w, self = this;
    function at(x, y) { return x < 0 || y < 0 || x >= w || y >= self.h ? '.' : src[y * w + x]; }
    for (var y = 0; y < this.h; y++) for (var x = 0; x < w; x++) {
      var c = at(x, y), m = map[c];
      if (!m) continue;
      var open = function (dx, dy) { var n = at(x + dx, y + dy); return n === '.' || n === '0'; };
      if (m[1] && (open(1, 0) || open(0, 1))) this.a[y * w + x] = m[1];
      else if (m[0] && (open(-1, 0) || open(0, -1))) this.a[y * w + x] = m[0];
    }
    return this;
  };
  G.prototype.clone = function () { var g = new G(this.w, this.h); g.a = this.a.slice(); return g; };
  // 四角の中だけずらす（動きのコマ作りに使う）。空いた所は透明
  G.prototype.move = function (x, y, w, h, dx, dy) {
    var part = new G(w, h), i, j;
    for (j = 0; j < h; j++) for (i = 0; i < w; i++) part.a[j * w + i] = this.get(x + i, y + j);
    return this.erase(x, y, w, h).blit(part, x + dx, y + dy);
  };
  G.prototype.erase = function (x, y, w, h) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (x + i >= 0 && y + j >= 0 && x + i < this.w && y + j < this.h) this.a[(y + j) * this.w + x + i] = '.'; return this; };
  G.prototype.flip = function () { var g = new G(this.w, this.h); for (var y = 0; y < this.h; y++) for (var x = 0; x < this.w; x++) g.a[y * this.w + x] = this.a[y * this.w + this.w - 1 - x]; return g; };
  G.prototype.rows = function () { var out = []; for (var y = 0; y < this.h; y++) out.push(this.a.slice(y * this.w, (y + 1) * this.w).join('')); return out; };
  PX.G = G;

  /* ---------- 絵の登録 ---------- */
  // {id, w, h, frames:[行の配列…], anims:{idle:{frames:[0,1], ms:500}}, anchor, swaps, face:'right'|'left'|null, foot:false で足元の確かめを外す}
  PX.def = function (s) {
    s.frames = s.frames.map(function (f) { return f && f.rows ? f.rows() : f; });
    if (!s.w) s.w = s.frames[0][0].length;
    if (!s.h) s.h = s.frames[0].length;
    if (!s.anchor) s.anchor = [s.w / 2, s.h - 3];
    if (!s.anims) s.anims = { idle: { frames: [0], ms: 500 } };
    PX.spr[s.id] = s;
    return s;
  };
  PX.get = function (id) { return PX.spr[id] || null; };
  // 決まりの確かめ（作ったら自分でチェック）: パレット外の色・行の長さ・足元の線（h−3）
  PX.check = function (s) {
    var bad = [];
    s.frames.forEach(function (rows, f) {
      if (rows.length !== s.h) bad.push(s.id + '#' + f + ': 高さ ' + rows.length + ' ≠ ' + s.h);
      var last = -1;
      rows.forEach(function (r, y) {
        if (r.length !== s.w) bad.push(s.id + '#' + f + ': ' + y + '行目の幅 ' + r.length + ' ≠ ' + s.w);
        for (var x = 0; x < r.length; x++) { var c = r.charAt(x); if (c !== '.') { last = y; if (!PX.pal[c]) bad.push(s.id + '#' + f + ': パレットに無い文字「' + c + '」'); } }
      });
      if (last < 0) bad.push(s.id + '#' + f + ': 何も描いていない');
      var foot = s.footY != null ? s.footY : s.h - 3;                       // 足元の線。air＝跳ねているコマ（確かめない）
      if (s.foot !== false && last >= 0 && (!s.air || s.air.indexOf(f) < 0) && last !== foot) bad.push(s.id + '#' + f + ': 足元が y=' + last + '（決まりは ' + foot + '）');
    });
    Object.keys(s.anims).forEach(function (k) { s.anims[k].frames.forEach(function (f) { if (!s.frames[f]) bad.push(s.id + ': 動き ' + k + ' のコマ ' + f + ' が無い'); }); });
    return bad;
  };

  /* ---------- 描く ---------- */
  var cache = {};
  function swapKey(sw) { return sw ? Object.keys(sw).sort().map(function (k) { return k + sw[k]; }).join('') : ''; }
  // 1コマを、1ドット＝1ピクセルのキャンバスにしておく（最初の1回だけ描く）
  PX.frame = function (id, f, swap, flip) {
    var s = PX.spr[id];
    if (!s || !s.frames[f]) return null;
    var key = id + '/' + f + '/' + swapKey(swap) + (flip ? '/f' : ''), c = cache[key];
    if (c) return c;
    c = document.createElement('canvas'); c.width = s.w; c.height = s.h;
    var ctx = c.getContext('2d'), rows = s.frames[f];
    for (var y = 0; y < s.h; y++) for (var x = 0; x < s.w; x++) {
      var ch = rows[y].charAt(flip ? s.w - 1 - x : x);
      if (ch === '.') continue;
      if (swap && swap[ch]) ch = swap[ch];
      var hex = PX.pal[ch];
      if (hex) { ctx.fillStyle = hex; ctx.fillRect(x, y, 1, 1); }
    }
    cache[key] = c;
    return c;
  };
  // 仕様の名前の関数。x・y は絵の左上（ドット）。ctx 側で整数倍に拡大しておく
  PX.drawSprite = function (ctx, sprite, frame, x, y, swap, flip) {
    var c = PX.frame(typeof sprite === 'string' ? sprite : sprite.id, frame, swap, flip);
    if (c) { ctx.imageSmoothingEnabled = false; ctx.drawImage(c, Math.round(x), Math.round(y)); }
  };
  // 画面の幅から、1ドット＝何実ピクセルかを決める（設計の幅は216ドット）
  PX.calc = function (cssWidth) {
    var dpr = root.devicePixelRatio || 1;
    var w = cssWidth || (document.getElementById('app') ? document.getElementById('app').getBoundingClientRect().width : root.innerWidth) || 360;
    var n = Math.max(1, Math.floor((w * dpr + 1.5) / PX.DW)), changed = n !== PX.n || dpr !== PX.dpr;
    PX.n = n; PX.dpr = dpr; PX.dot = n / dpr;
    var st = document.documentElement.style;
    st.setProperty('--d', PX.dot + 'px');
    st.setProperty('--gw', (PX.DW * PX.dot) + 'px');
    return changed;
  };
  function parseSwap(str) { if (!str) return null; var o = {}; str.split(',').forEach(function (p) { if (p.length >= 2) o[p.charAt(0)] = p.charAt(1); }); return o; }
  PX.swapStr = function (o) { return o ? Object.keys(o).map(function (k) { return k + o[k]; }).join(',') : ''; };
  // HTML に置くドット絵。opt: {k:倍率, anim:'idle', frame:n, swap:{}, flip:true, cls:'', label:''}
  PX.tag = function (id, opt) {
    opt = opt || {};
    var s = PX.spr[id];
    if (!s) return '';
    var k = opt.k || 1, d = PX.dot || 2;
    return '<canvas class="px' + (opt.cls ? ' ' + opt.cls : '') + '" data-spr="' + id + '" data-k="' + k + '" style="width:' + (s.w * k * d) + 'px;height:' + (s.h * k * d) + 'px"' +
      (opt.anim ? ' data-anim="' + opt.anim + '"' : '') + (opt.frame != null ? ' data-f="' + opt.frame + '"' : '') +
      (opt.swap ? ' data-sw="' + PX.swapStr(opt.swap) + '"' : '') + (opt.flip ? ' data-flip="1"' : '') +
      (opt.label ? ' role="img" aria-label="' + opt.label + '"' : ' aria-hidden="true"') + '></canvas>';
  };
  function paint(cv, f) {
    var id = cv.dataset.spr, s = PX.spr[id];
    if (!s) return;
    var k = +cv.dataset.k || 1, m = PX.n * k, src = PX.frame(id, f, parseSwap(cv.dataset.sw), cv.dataset.flip === '1');
    if (cv.width !== s.w * m || cv.height !== s.h * m) { cv.width = s.w * m; cv.height = s.h * m; cv.style.width = (s.w * k * PX.dot) + 'px'; cv.style.height = (s.h * k * PX.dot) + 'px'; }
    var ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (src) ctx.drawImage(src, 0, 0, s.w * m, s.h * m);
    cv.dataset.cur = f;
  }
  function frameOf(cv, t) {
    var s = PX.spr[cv.dataset.spr];
    if (!s) return 0;
    if (cv.dataset.f != null) return +cv.dataset.f;
    var a = s.anims[cv.dataset.anim || 'idle'] || s.anims.idle;
    if (!a) return 0;
    if (PX.still) return a.frames[a.once ? a.frames.length - 1 : 0];
    if (a.once && cv.dataset.t0 == null) cv.dataset.t0 = t;                       // 1回きりの動きは、置いた時から始める
    var i = Math.floor((t - (+cv.dataset.t0 || 0)) / a.ms);
    if (a.once || cv.dataset.once === '1') i = Math.min(i, a.frames.length - 1); else i %= a.frames.length;
    return a.frames[i];
  }
  /* ---------- バー（130時間＝高さ10ドット・ボスHP 6・経験値 4。色の意味は決まりの1章） ---------- */
  // <canvas class="pxbar" data-bar="adv|hp|xp" data-done="0〜1" data-plan="0〜1" data-ticks="0.08,0.19,…" data-dead="2">
  var BAR = { adv: { h: 10, c: ['L', 'E', 'e'] }, hp: { h: 6, c: ['F', 'R', 'r'], empty: 'q' }, xp: { h: 4, c: ['W', 'W', 'w'] } };
  function paintBar(cv) {
    var kind = BAR[cv.dataset.bar] || BAR.adv, n = PX.n, box = cv.parentNode.getBoundingClientRect().width;
    var w = Math.max(8, Math.floor((box + 0.01) / PX.dot)), ticks = cv.dataset.ticks ? cv.dataset.ticks.split(',').map(Number) : null, h = kind.h + (ticks ? 9 : 0);
    if (cv.width !== w * n || cv.height !== h * n) { cv.width = w * n; cv.height = h * n; cv.style.width = (w * PX.dot) + 'px'; cv.style.height = (h * PX.dot) + 'px'; }
    var ctx = cv.getContext('2d'), P = PX.pal;
    function r(x, y, ww, hh, k) { if (ww > 0 && hh > 0) { ctx.fillStyle = P[k]; ctx.fillRect(x * n, y * n, ww * n, hh * n); } }
    ctx.clearRect(0, 0, cv.width, cv.height);
    var inner = w - 2, done = Math.round(Math.max(0, Math.min(1, +cv.dataset.done || 0)) * inner), plan = Math.round(Math.max(0, Math.min(1, +cv.dataset.plan || 0)) * inner), ih = kind.h - 2;
    if ((+cv.dataset.done || 0) > 0 && done === 0) done = 1;                       // 少しでも進んでいたら1ドットは出す
    r(1, 0, w - 2, 1, '0'); r(1, kind.h - 1, w - 2, 1, '0'); r(0, 1, 1, ih, '0'); r(w - 1, 1, 1, ih, '0');
    r(1, 1, inner, ih, kind.empty || '4');
    for (var x = done; x < plan; x++) for (var y = 0; y < ih; y++) if ((x + y) % 2 === 0) r(1 + x, 1 + y, 1, 1, 'e');   // これからの予定＝ e と 4 の市松
    r(1, 1, done, ih, kind.c[1]); r(1, 1, done, 1, kind.c[0]); r(1, ih, done, 1, kind.c[2]);
    if (ticks) {                                                                   // ボス6体の位置の印（倒したボスは薄く＋チェック）
      var dead = +cv.dataset.dead || 0;
      ticks.forEach(function (t, i) {
        var tx = Math.max(0, Math.min(w - 7, Math.round(1 + t * inner) - 6)), ty = kind.h + 1;
        r(tx, ty, 7, 7, '0'); r(tx + 1, ty + 1, 5, 5, i < dead ? 'G' : 'R');
        if (i < dead) { r(tx + 1, ty + 4, 1, 1, 'L'); r(tx + 2, ty + 5, 1, 1, 'L'); r(tx + 3, ty + 4, 1, 1, 'L'); r(tx + 4, ty + 3, 1, 1, 'L'); r(tx + 5, ty + 2, 1, 1, 'L'); }
        else { r(tx + 1, ty + 1, 4, 1, 'F'); r(tx + 1, ty + 1, 1, 4, 'F'); r(tx + 2, ty + 3, 1, 1, '0'); r(tx + 4, ty + 3, 1, 1, '0'); }
        r(tx + 6, ty - 2, 1, 2, i < dead ? 'G' : 'W');                              // バーの上の位置を指す線
      });
    }
  }
  // 夜空の星（背景）。くり返しが目立たないよう、大きさのちがう2枚（64×64 と 89×71ドット）を重ねる
  var STARS = [{ w: 64, h: 64, bg: '2', pts: [[5, 9, 'w'], [41, 17, '6'], [14, 31, '6'], [51, 38, 'W'], [27, 58, '6']] },
    { w: 89, h: 71, pts: [[11, 4, '6'], [70, 12, 'w'], [33, 27, '5'], [58, 44, '6'], [82, 55, 'W'], [20, 63, 'w'], [47, 66, '5']] }];
  PX.starsUrl = function (i) {
    var n = PX.n, t = STARS[i || 0], c = document.createElement('canvas'), ctx;
    c.width = t.w * n; c.height = t.h * n; ctx = c.getContext('2d');
    if (t.bg) { ctx.fillStyle = PX.pal[t.bg]; ctx.fillRect(0, 0, c.width, c.height); }
    t.pts.forEach(function (p) { ctx.fillStyle = PX.pal[p[2]]; ctx.fillRect(p[0] * n, p[1] * n, n, n); });
    return c.toDataURL('image/png');
  };
  // root の中の絵とバーを描く（画面を書き直すたびに呼ぶ）
  // onlyNew＝まだ描いていないものだけ（画面の一部が書き換わった時用）
  PX.mount = function (el, onlyNew) {
    var t = Date.now(), list = (el || document).querySelectorAll('canvas.px'), i;
    for (i = 0; i < list.length; i++) if (!onlyNew || list[i].dataset.cur == null) paint(list[i], frameOf(list[i], t));
    list = (el || document).querySelectorAll('canvas.pxbar');
    for (i = 0; i < list.length; i++) if (!onlyNew || list[i].dataset.ok == null) { paintBar(list[i]); list[i].dataset.ok = '1'; }
  };
  // 動きを1回だけ見せる（タップの反応など）。終わったら idle に戻す
  PX.play = function (cv, anim, times, done) {
    var s = PX.spr[cv.dataset.spr], a = s && s.anims[anim];
    if (!a || PX.still) { if (done) done(); return; }
    cv.dataset.anim = anim; cv.dataset.t0 = Date.now();
    setTimeout(function () { if (cv.dataset.anim === anim) { cv.dataset.anim = 'idle'; delete cv.dataset.t0; } if (done) done(); }, a.ms * a.frames.length * (times || 1));
  };
  var timer = null;
  PX.start = function () {
    if (timer) return;
    timer = setInterval(function () {
      if (document.hidden) return;
      var t = Date.now(), list = document.querySelectorAll('canvas.px');
      for (var i = 0; i < list.length; i++) { var f = frameOf(list[i], t); if (String(f) !== list[i].dataset.cur) paint(list[i], f); }
    }, 50);
    // 画面のどこかが書き換わったら、新しく置かれた絵をすぐ描く（描き忘れを作らない）
    if (root.MutationObserver) new MutationObserver(function () { PX.mount(document, true); }).observe(document.body, { childList: true, subtree: true });
  };

  /* ---------- 窓・ボタンの枠（8×8 の9分割。外から 輪郭0 → 金の線 → 5 → 中） ---------- */
  // line＝金の線の色、fill＝中の色、gem＝角のひし形の色（無ければ飾りなし）
  PX.frameRows = function (line, fill, gem, inner) {
    var g = new G(24, 24, fill);
    [0, 1, 2].forEach(function (i) { var k = [ '0', line, inner || '5' ][i]; g.rect(i, i, 24 - 2 * i, 1, k).rect(i, 23 - i, 24 - 2 * i, 1, k).rect(i, i, 1, 24 - 2 * i, k).rect(23 - i, i, 1, 24 - 2 * i, k); });
    g.a[0] = g.a[23] = g.a[23 * 24] = g.a[24 * 24 - 1] = '.';              // 角を1ドット落とす
    if (gem) [[3, 3], [20, 3], [3, 20], [20, 20]].forEach(function (p) { g.px(p[0], p[1] - 1, gem).px(p[0] - 1, p[1], gem).px(p[0], p[1], 'V').px(p[0] + 1, p[1], gem).px(p[0], p[1] + 1, gem); });
    return g.rows();
  };
  var urlCache = {};
  // 9分割の絵を、いまの1ドットの大きさ（実ピクセル）に合わせた画像にする（CSS の border-image 用）
  PX.frameUrl = function (name, rows) {
    var key = name + '/' + PX.n;
    if (urlCache[key]) return urlCache[key];
    var c = document.createElement('canvas'), n = PX.n, ctx;
    c.width = 24 * n; c.height = 24 * n; ctx = c.getContext('2d');
    for (var y = 0; y < 24; y++) for (var x = 0; x < 24; x++) { var ch = rows[y].charAt(x); if (ch !== '.' && PX.pal[ch]) { ctx.fillStyle = PX.pal[ch]; ctx.fillRect(x * n, y * n, n, n); } }
    return (urlCache[key] = c.toDataURL('image/png'));
  };
  PX.FRAMES = {
    win: ['y', '3', 'Y'], warn: ['O', '3', 'O'], gold: ['Y', '3', 'V'], btn: ['y', '4', null], on: ['y', '5', null], main: ['z', 'Y', null, 'V'], ghost: ['5', '3', null, '3'], off: ['g', '4', null, '4'],
    gh: ['e', '3', null], ext: ['B', '3', null], sat: ['P', '3', null], rest: ['G', '3', null]
  };
  // 枠の画像を CSS の変数に入れる（--f-win など）。1ドットの大きさが変わったら作り直す
  PX.applyFrames = function () {
    var st = document.documentElement.style;
    Object.keys(PX.FRAMES).forEach(function (k) {
      var f = PX.FRAMES[k];
      st.setProperty('--f-' + k, 'url(' + PX.frameUrl(k, PX.frameRows(f[0], f[1], f[2], f[3])) + ')');
    });
    st.setProperty('--s6', String(6 * PX.n)); st.setProperty('--s4', String(4 * PX.n));
    st.setProperty('--stars', 'url(' + PX.starsUrl(1) + ') 0 0 / ' + (89 * PX.dot) + 'px ' + (71 * PX.dot) + 'px, url(' + PX.starsUrl(0) + ') 0 0 / ' + (64 * PX.dot) + 'px ' + (64 * PX.dot) + 'px');
  };

  root.PX = PX;
  if (typeof module !== 'undefined' && module.exports) module.exports = PX;
})(typeof window !== 'undefined' ? window : globalThis);
