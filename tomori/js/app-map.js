/* ちずタブ（scr_map・scr_mapcard）。地形の絵は tiles.js、作る計算は world.js、国と地図のデータは app-world.js。
   重ね方（下から）: 地形 → 仕掛け・歩いた道・HPバー → 街・城・門・名所 → ボスの印 → 小旗 → コマ → 名前の札 → 押せる所 */
(function () {
  'use strict';
  var A = window.A, S = window.S, PX = window.PX, WG = window.WG, TL = window.TL, esc = A.esc;
  if (!WG || !TL) return;
  var cache = {}, lastKey = null, keepTop = 0, tick = 0;
  S.mapTab = S.mapTab || 'land';

  function mapYm() { return S.mapYm && S.world[S.mapYm] ? S.mapYm : A.curYm(); }
  function comp(ym) { return S.comp[ym] || A.recompute(ym); }
  function ordinal(k, W) { return k >= W - 1 ? '王都' : (k + 1) + 'つ目の街'; }
  // その月の「いま」（どこまで歩いたか・どのボスと戦っているか・今週の目安）
  function state(ym) {
    var w = S.world[ym], m = WG.unpack(w.map), cur = ym === A.curYm(), target = m.targetHours, doneMin = comp(ym).doneMin, done = doneMin / 60;
    var pts = m.bosses.map(function (b) { return b.hours; }), hps = pts.map(function (p, i) { return p - (i ? pts[i - 1] : 0); }), boss = L.bossState(hps, doneMin);
    var pos = WG.pos(m, Math.min(done, target), target), weeks = L.weeks(ym), day = cur ? +A.today().slice(8) : 99, wk = weeks.length - 1;
    weeks.forEach(function (x, i) { if (day >= x.from && day <= x.to) wk = i; });
    return { w: w, m: m, cur: cur, target: target, done: done, doneMin: doneMin, ratio: target > 0 ? Math.min(1, done / target) : 0, hps: hps, pts: pts, boss: boss, pos: pos, at: Math.floor(pos.f + 1e-6), wk: wk, weeks: weeks, night: w.lap >= 2,
      key: cacheOf(ym).cd ? cacheOf(ym).cd.terrain_key : m.terrainKey };
  }
  function cacheOf(ym) {
    var c = cache[ym];
    if (!c) { var w = S.world[ym]; c = cache[ym] = { cd: S.data.by[w.countryId] || null, near: WG.nearRoad(w.map), bg: null }; }
    return c;
  }
  A.mapForget = function (ym) { if (ym) delete cache[ym]; else cache = {}; };
  A.mapState = state;

  /* ---------- 画面 ---------- */
  function seg() {
    var t = [['land', 'この国'], ['world', 'ワールド'], ['book', '物語']];
    return '<div class="seg3" role="tablist">' + t.map(function (x) {
      return '<button class="btn' + (S.mapTab === x[0] ? ' main' : '') + '" role="tab" aria-selected="' + (S.mapTab === x[0]) + '" data-act="maptab" data-t="' + x[0] + '">' + x[1] + (x[0] === 'book' && S.newStory ? '<i class="dot"></i>' : '') + '</button>';
    }).join('') + '</div>';
  }
  A.on('map', function () {
    var h = '<div class="mapv">' + seg(), ym = mapYm();
    if (S.mapTab === 'world') return h + (A.fire('worldmap') || '<p class="empty">ワールドマップは、いま作ってるところやで</p>') + '</div>';
    if (S.mapTab === 'book') return h + (A.fire('book') || '<p class="empty">物語の本は、いま作ってるところやで</p>') + '</div>';
    if (!S.world[ym] || !S.data.countries) {
      if (S.data.state === 'error' || S.worldErr) return h + '<div class="empty"><p>地図のもとが読み込めへんかった</p><button class="btn" data-act="mapretry">もう一回</button></div></div>';
      if (S.ro) return h + '<p class="empty">いまは見るだけやから、新しい地図は描かれへんで</p></div>';
      return h + '<p class="empty mapwait">地図を描いてるで<span class="dots">…</span></p></div>';
    }
    return h + land(ym) + '</div>';
  });
  var nightNow = false;
  function nsw(sw) {                                                                  // 2周目: 目印にも夜の色（コマは変えない）
    var o = {}; Object.keys(TL.NIGHT).forEach(function (k) { o[k] = TL.NIGHT[k]; });
    if (sw) Object.keys(sw).forEach(function (k) { o[k] = TL.NIGHT[sw[k]] || sw[k]; });
    return o;
  }
  function sprAt(id, x, y, opt, cls) {                                                // x・y は絵の左上（ドット）
    opt = opt || {};
    if (nightNow && cls !== 'token') opt.swap = nsw(opt.swap);
    var t = PX.tag(id, opt);
    return t ? '<i class="ms' + (cls ? ' ' + cls : '') + '" style="left:calc(' + x + ' * var(--d));top:calc(' + y + ' * var(--d))">' + t + '</i>' : '';
  }
  function hit(kind, i, cx, cy, label) {
    return '<button class="mo" data-act="mapobj" data-kind="' + kind + '" data-i="' + i + '" style="left:calc(' + cx + ' * var(--d) - 22px);top:calc(' + cy + ' * var(--d) - 22px)" aria-label="' + esc(label) + '"></button>';
  }
  function tag(text, cx, cy, cls) {                                                   // 名前の札。端に寄った物は札も寄せる
    var side = cx < 70 ? 'l' : cx > 146 ? 'r' : 'c';
    return '<span class="maptag ' + side + (cls ? ' ' + cls : '') + '" style="' + (side === 'l' ? 'left:4px' : side === 'r' ? 'right:4px' : 'left:calc(' + cx + ' * var(--d))') + ';top:calc(' + cy + ' * var(--d))">' + esc(text) + '</span>';
  }
  function townName(st, k) { var t = st.m.towns[k]; return st.w.countryId === 'castle' && t.roadIndex > st.at ? '？？？' : t.name; }   // 古城の国: 着くまで名前は「？？？」
  function land(ym) {
    var st = state(ym), w = st.w, m = st.m, L_ = m.road.length, h = '', spr = '', hits = '', tags = '', i;
    var gate = m.road[0], cas = m.road[L_ - 1], W_ = m.towns.length, nextK = -1;
    nightNow = st.night;
    for (i = 0; i < W_; i++) if (m.towns[i].roadIndex > st.at && nextK < 0) nextK = i;
    h += '<p class="maphead"><b>' + esc(w.name) + '</b>　' + (st.cur ? '第' + (st.wk + 1) + '週' : ym.slice(0, 4) + '年' + (+ym.slice(5)) + '月') + '</p>';
    if (!st.cur) h += '<div class="maprow"><button class="btn" data-act="mapnow">今月の地図にもどる</button></div>';
    h += '<div class="mapscroll" id="mapscroll"><div class="mapbox" id="mapbox" data-ym="' + ym + '" data-ck="' + ym + '"><canvas id="mapbg" class="maplayer" aria-hidden="true"></canvas><canvas id="mapfx" class="maplayer" aria-hidden="true"></canvas>';
    // 門・城・街・名所
    spr += sprAt('map_gate', gate[0] * 8 - 4, gate[1] * 8 - 4); hits += hit('gate', 0, gate[0] * 8 + 4, gate[1] * 8 + 4, '国境の門');
    spr += sprAt('map_castle', cas[0] * 8 - 8, cas[1] * 8 - 8, { anim: 'idle' }); hits += hit('town', W_ - 1, cas[0] * 8 + 4, cas[1] * 8 + 4, '王都 ' + townName(st, W_ - 1));
    tags += tag('王都 ' + townName(st, W_ - 1), cas[0] * 8 + 4, cas[1] * 8 + 18);
    var roof = { R: w.colors.accent === 'R' ? 'O' : w.colors.accent || 'R', r: w.colors.dark || 'r' };
    m.towns.forEach(function (t, k) {
      if (t.capital) return;
      var sw = { R: roof.R, r: roof.r };
      if (w.countryId === 'snow' && t.roadIndex > st.at) sw.Y = 'G';                   // 雪の国: 着いた街だけ窓に灯
      spr += sprAt('map_town', t.x * 8 - 4, t.y * 8 - 4, { swap: sw });
      hits += hit('town', k, t.x * 8 + 4, t.y * 8 + 4, townName(st, k));
      if (k === nextK) tags += tag(townName(st, k), t.x * 8 + 4, t.y * 8 + 14);
    });
    m.landmarks.forEach(function (l, k) {
      var id = 'map_lm_' + l.kind; if (!PX.get(id)) id = 'map_lm_nature';
      spr += sprAt(id, l.x * 8 - 4, l.y * 8 - 4, { anim: 'idle' }); hits += hit('lm', k, l.x * 8 + 4, l.y * 8 + 4, l.name);
    });
    // 国の仕掛けのうち、動く物（ランタン・風車）
    if (w.countryId === 'lamp') m.lamps.forEach(function (l) { spr += sprAt('map_lamp', l.x * 8, l.y * 8, l.roadIndex <= st.at ? { anim: 'on' } : { frame: 0 }); });
    if (w.countryId === 'wind') spinning(st, ym).forEach(function (j) { spr += sprAt('map_windmill', (j % WG.W) * 8, Math.floor(j / WG.W) * 8, { anim: 'spin' }); });
    // ボスの印（倒したボスは灰色＋小旗、今のボスは上下にゆれる、先のボスは止まったまま）
    m.bosses.forEach(function (b, k) {
      var id = 'map_boss' + (k + 1), dead = k < st.boss.cur, now = k === st.boss.cur, x = b.x * 8 - 4, y = b.y * 8 - 4;
      var sw = dead ? { A: '0', P: 'G' } : { w: w.colors.sub || 'w', g: w.colors.main === 'i' ? 'c' : w.colors.main || 'g' };
      spr += PX.get(id) ? sprAt(id, x, y, { swap: sw, anim: now ? 'idle' : null, frame: now ? null : 0 }) : '<i class="ms mapnum' + (dead ? ' dead' : '') + '" style="left:calc(' + x + ' * var(--d));top:calc(' + y + ' * var(--d))">' + (k + 1) + '</i>';
      if (dead) spr += sprAt('map_mark_done', x + 10, y + 8, { anim: 'idle' });
      if (now) tags += '<span class="maptag hp ' + (b.x > 15 ? 'r2' : 'l2') + '" style="' + (b.x > 15 ? 'right:calc(' + (216 - x + 2) + ' * var(--d))' : 'left:calc(' + (x + 18) + ' * var(--d))') + ';top:calc(' + (y - 8) + ' * var(--d))">のこり ' + L.fmtHM(st.boss.left[k]) + '</span>';
      hits += hit('boss', k, b.x * 8 + 4, b.y * 8 + 4, A.bossName(ym, k));
    });
    // 今週の目安の小旗
    var goal = m.towns[Math.min(st.wk, W_ - 1)];
    if (st.cur) spr += sprAt('map_flag_week', goal.x * 8 + (goal.capital ? 10 : 8), goal.y * 8 - (goal.capital ? 12 : 8), { anim: 'idle' });
    // コマ（今月だけ）
    if (st.cur) {
      var job = L.JOBS[A.numbers().job].id, px = Math.round(st.pos.x * 8) - 4, py = Math.round(st.pos.y * 8) - 9;
      spr += sprAt('token_' + job, px, py, { frame: 0 }, 'token'); hits += hit('me', 0, px + 8, py + 8, '冒険者');
    }
    if (w.countryId === 'moon') h += '<canvas id="mapsky" class="mapsky" data-kind="moon" aria-hidden="true"></canvas>';
    h += spr + tags + hits + '</div>';
    if (w.countryId === 'dragon') h += '<span class="mapmeter">高さ ' + Math.round((46 - st.pos.y) / 44 * 300) * 10 + 'm</span>';
    h += '</div>';
    // 下の帯
    var left = goal.hours - st.done;
    h += '<p class="mapband">' + (!st.cur ? 'この月は ' + L.fmtHM(st.doneMin) + ' 歩いた' : st.boss.cur >= 6 && st.done >= st.target ? '王都に着いた！ おつかれさま' :
      left > 0 ? '今週の目安（' + ordinal(Math.min(st.wk, W_ - 1), W_) + '）まで あと' + L.fmtHM(Math.round(left * 60)) : '目安より ' + L.fmtHM(Math.round(-left * 60)) + ' 先に進んでるで') + '</p>';
    return h;
  }
  // 回っている風車（風の国。近い道の番号 ≤ 今の位置）
  function spinning(st, ym) {
    var near = cacheOf(ym).near, out = [], T = WG.T;
    for (var j = 0; j < WG.W * WG.H; j++) if (st.m._tiles[j] === T.windmill && near[j] >= 0 && near[j] <= st.at) out.push(j);
    return out;
  }

  /* ---------- 描く（地形は1回だけ作る。重ね絵は開くたび） ---------- */
  function blit(cv, src) {
    var n = PX.n, w = WG.W * 8, h = WG.H * 8;
    if (cv.width !== w * n || cv.height !== h * n) { cv.width = w * n; cv.height = h * n; }
    var c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.clearRect(0, 0, cv.width, cv.height); c.drawImage(src, 0, 0, w * n, h * n);
  }
  function drawFx(ym) {
    var st = state(ym), m = st.m, w = st.w, id = w.countryId, key = st.key, near = cacheOf(ym).near, T = WG.T, W = WG.W, H = WG.H, N = W * H;
    var cv = document.createElement('canvas'); cv.width = W * 8; cv.height = H * 8;
    var p = new TL.Painter(cv.getContext('2d'), st.night), i, j, x, y, at = st.at, base = m._base, tiles = m._tiles, road = m._road;
    function byRoad(j) { var x = j % W, y = Math.floor(j / W); for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && road[yy * W + xx]) return true; } return false; }
    function ground(j) { var nm = WG.NAMES[base[j]]; p.put(TL.base[nm].v[TL.hash(j % W, Math.floor(j / W), 0) % 2], (j % W) * 8, Math.floor(j / W) * 8, TL.col(nm, key, TL.base[nm].c)); }
    // 国の仕掛け（7-5）
    for (j = 0; j < N; j++) {
      x = (j % W) * 8; y = Math.floor(j / W) * 8;
      var t = tiles[j], on = near[j] >= 0 && near[j] <= at;
      if (id === 'forest' && t === T.forest && on && byRoad(j)) p.put(TL.obj.forest.r, x, y, 'LEW');                                  // 新芽
      if (id === 'flower' && base[j] === T.flower && (near[j] >= 0 ? on : Math.floor(j / W) >= H - st.ratio * H)) {                        // 花に色がもどる
        p.put(TL.base.flower.v[TL.hash(j % W, Math.floor(j / W), 0) % 2], x, y, TL.col('flower', key, 'EeL'));
        if (t !== base[j] && TL.obj[WG.NAMES[t]] && t !== T.road && t !== T.bridge) p.put(TL.obj[WG.NAMES[t]].r, x, y, TL.obj[WG.NAMES[t]].ground ? TL.col('grass', key, 'EeL') : TL.col(WG.NAMES[t], key, TL.obj[WG.NAMES[t]].c));
      }
      if (id === 'wind' && t === T.windmill && on) ground(j);                                                                           // 回る風車は上に絵を置くので、止まった絵を消す
      if (id === 'water' && base[j] === T.swamp && t === base[j] && on && byRoad(j)) p.put(TL.base.grass.v[0], x, y, TL.col('grass', key, 'EeL'));   // 水がひく
      if (id === 'harvest' && base[j] === T.field && t === base[j]) {                                                                   // 畑が育つ（種→芽→青い穂→金）
        var stg = near[j] >= 0 ? (at < near[j] ? 0 : at - near[j] < 8 ? 1 : at - near[j] < 20 ? 2 : 3) : Math.min(3, Math.floor(st.ratio * 3.01));
        if (stg) p.put(TL.base.field.v[TL.hash(j % W, Math.floor(j / W), 0) % 2], x, y, ['txT', 'txE', 'EeL', 'yza'][stg]);
      }
    }
    if (id === 'sand') oasis(m, st.ratio).forEach(function (j) { p.put(TL.base.sand.v[1], (j % W) * 8, Math.floor(j / W) * 8, TL.col('sand', key, 'afW')); });   // オアシスの水が広がる（まだの所は砂）
    // 歩いた道（明るい色）と金の点、雪の国の足あと、竜の国の灯
    var lights = Object.keys((S.progress && S.progress.shards) || {}).sort().map(function (k) { var d = S.world[k]; return d && d.colors ? d.colors.shard : null; }).filter(Boolean);
    for (i = 0; i <= at && i < m.road.length; i++) {
      x = m.road[i][0]; y = m.road[i][1]; j = y * W + x;
      if (tiles[j] === T.road || tiles[j] === T.bridge) p.put(TL.roadRows(parseInt(m.roadMask.charAt(j), 16), tiles[j] === T.bridge, TL.hash(x, y, 1)), x * 8, y * 8, TL.col('road', key, 'Tta'));
      if (id === 'snow' && i % 2 === 1) p.put(PX.get('map_footprint').frames[0], x * 8, y * 8);
      if (i % 2 === 0) { p.dot(x * 8 + 3, y * 8 + 4, 'Y'); p.dot(x * 8 + 4, y * 8 + 4, 'y'); }
      if (id === 'dragon' && i % 6 === 3) { var lc = lights.length ? lights[Math.floor(i / 6) % lights.length] : 'Y'; p.dot(x * 8 + 1, y * 8 + 1, 'V'); p.dot(x * 8 + 2, y * 8 + 1, lc); p.dot(x * 8 + 1, y * 8 + 2, lc); }
    }
    // 空の重ね絵（雨・星）
    if (id === 'water') for (i = 0; i < Math.round(70 * (1 - st.ratio)); i++) { var hh = TL.hash(i, 77, 5); x = hh % 214; y = (hh >>> 8) % 380; p.dot(x + 1, y, 'C'); p.dot(x, y + 1, 'C'); p.dot(x, y + 2, 'c'); }
    if (id === 'star') for (i = 0; i < Math.round(48 * st.ratio); i++) { hh = TL.hash(i, 31, 9); x = hh % 216; y = (hh >>> 8) % 384; p.dot(x, y, i % 5 ? 'V' : 'W'); }
    // ボスのHPバー（幅16・高さ3）と、今のボスの金の点線の枠
    var q = new TL.Painter(cv.getContext('2d'), false);
    m.bosses.forEach(function (b, k) {
      if (k < st.boss.cur) return;
      var bx = b.x * 8 - 4, by = b.y * 8 - 9, full = st.hps[k] * 60, fill = Math.max(st.boss.left[k] > 0 ? 1 : 0, Math.round(16 * st.boss.left[k] / full));
      for (var e = -1; e <= 16; e++) { q.dot(bx + e, by - 1, '0'); q.dot(bx + e, by + 3, '0'); }
      for (e = 0; e < 3; e++) { q.dot(bx - 1, by + e, '0'); q.dot(bx + 16, by + e, '0'); }
      for (e = 0; e < 16; e++) { q.dot(bx + e, by, e < fill ? 'F' : 'q'); q.dot(bx + e, by + 1, e < fill ? 'R' : 'q'); q.dot(bx + e, by + 2, e < fill ? 'R' : 'q'); }
      if (k === st.boss.cur) for (e = 0; e < 24; e += 2) { q.dot(bx - 4 + e, by + 5, 'Y'); q.dot(bx - 4 + e + 1, by + 28, 'Y'); q.dot(bx - 4, by + 5 + e + 1, 'Y'); q.dot(bx + 19, by + 5 + e, 'Y'); }
    });
    return cv;
  }
  // オアシス（砂の国の lake）のうち、まだ水が来ていないマス。池ごとに、真ん中から 0.6〜1倍の半径まで水
  function oasis(m, ratio) {
    var W = WG.W, H = WG.H, N = W * H, seen = new Uint8Array(N), out = [], T = WG.T;
    for (var s = 0; s < N; s++) {
      if (seen[s] || m._base[s] !== T.lake) continue;
      var cells = [], st = [s]; seen[s] = 1;
      while (st.length) { var j = st.pop(); cells.push(j); [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(function (d) { var x = j % W + d[0], y = Math.floor(j / W) + d[1], k = y * W + x; if (x >= 0 && y >= 0 && x < W && y < H && !seen[k] && m._base[k] === T.lake) { seen[k] = 1; st.push(k); } }); }
      var cx = 0, cy = 0, far = 0; cells.forEach(function (j) { cx += j % W; cy += Math.floor(j / W); }); cx /= cells.length; cy /= cells.length;
      var dist = cells.map(function (j) { var d = Math.sqrt(Math.pow(j % W - cx, 2) + Math.pow(Math.floor(j / W) - cy, 2)); if (d > far) far = d; return d; });
      cells.forEach(function (j, n) { if (dist[n] > (0.6 + 0.4 * ratio) * far + 0.01 && m._tiles[j] === m._base[j]) out.push(j); });
    }
    return out;
  }
  function moon(cv, ratio) {                                                           // 月の国: 空の月が満ちる（16×16）
    var n = PX.n; cv.width = cv.height = 16 * n; cv.style.width = cv.style.height = (16 * PX.dot) + 'px';
    var c = cv.getContext('2d'), R = 6.5;
    for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
      var dx = x - 7.5, dy = y - 7.5, d = Math.sqrt(dx * dx + dy * dy);
      if (d > R + 1) continue;
      var edge = d > R, half = Math.sqrt(Math.max(0, R * R - dy * dy)), lit = dx > half * (1 - 2 * ratio);     // 右から満ちる
      c.fillStyle = PX.pal[edge ? '0' : lit ? (dx < -1 && dy > 1 ? 'Y' : 'V') : '4']; c.fillRect(x * n, y * n, n, n);
    }
  }
  function mount() {
    var box = document.getElementById('mapbox'), main = document.getElementById('main');
    main.classList.toggle('mapmode', !A.top() && S.tab === 'map' && S.boot === 'ready');
    if (!box) { lastKey = null; return; }
    if (box.dataset.kind === 'world') { mountWorld(box); return; }
    var ym = box.dataset.ym, c = cacheOf(ym), st = state(ym), sc = document.getElementById('mapscroll');
    var gk = [st.key, st.night, st.w.countryId].join('/');
    if (!c.bg || c.gk !== gk) { c.bg = TL.render(st.m, st.key, { night: st.night, gray: st.w.countryId === 'flower', dry: st.w.countryId === 'harvest' }); c.gk = gk; }
    box.style.marginLeft = Math.max(0, Math.floor((sc.clientWidth - 216 * PX.dot) / 2 * PX.dpr) / PX.dpr) + 'px';
    blit(document.getElementById('mapbg'), c.bg[A.still() ? 0 : tick % 2]);
    blit(document.getElementById('mapfx'), drawFx(ym));
    var sky = document.getElementById('mapsky'); if (sky) moon(sky, st.ratio);
    var key = ym + '/' + S.mapTab;
    if (lastKey !== key) {                                                             // 開いた時: コマ（今月でなければ門）が真ん中に来る所まで動かす
      var y = (st.cur ? st.pos.y : st.m.road[0][1]) * 8 * PX.dot;
      sc.scrollTop = Math.max(0, y - sc.clientHeight / 2); lastKey = key;
    } else sc.scrollTop = keepTop;
    keepTop = sc.scrollTop;
    sc.onscroll = function () { keepTop = sc.scrollTop; };
  }
  A.on('after', function () { mount(); });
  setInterval(function () {                                                            // 水・雲のゆれ（600ms）。動きを減らす時は止める
    var bg = document.getElementById('mapbg'), box = document.getElementById('mapbox');
    if (!bg || !box || A.still() || document.hidden) return;
    var c = cache[box.dataset.ck]; if (!c || !c.bg) return;
    tick++; blit(bg, c.bg[tick % 2]);
  }, 600);

  /* ---------- ワールドマップ（scr_world・scr_country） ---------- */
  function lapShown() { var cur = A.lapOf(A.curYm()); return S.mapLap && S.loop[S.mapLap] && S.loop[S.mapLap].worldMap ? S.mapLap : cur; }
  // その周の k 番目（0〜11）の国の今（まだ行っていない国は名前を出さない。12か月目だけ竜の国と分かる）
  function slot(lap, k) {
    var ym = L.addMonths(A.lapStart(lap), k), w = S.world[ym] || null, target = w ? w.map.targetHours : 0, done = w ? comp(ym).doneMin / 60 : 0;
    return { k: k, ym: ym, w: w, cur: ym === A.curYm(), past: ym < A.curYm(), clear: !!w && target > 0 && done >= target,
      name: w ? w.name : k === 11 ? '竜の国' : '？？？', short: w ? w.name.slice(w.name.lastIndexOf('国') + 1) : k === 11 ? '竜の国' : '？？？' };
  }
  A.on('worldmap', function () {
    var lap = lapShown(), loop = S.loop[lap], wm = loop && loop.worldMap, h = '', spr = '', tags = '', hits = '';
    if (!wm || !S.data.countries) return S.data.state === 'error' || S.worldErr ? '<div class="empty"><p>地図のもとが読み込めへんかった</p><button class="btn" data-act="mapretry">もう一回</button></div>' : '<p class="empty mapwait">地図を描いてるで<span class="dots">…</span></p>';
    var laps = Object.keys(S.loop).map(Number).filter(function (l) { return S.loop[l] && S.loop[l].worldMap; }).sort(function (a, b) { return a - b; });
    h += '<p class="maphead"><b>' + lap + '周目</b>　十二の国</p>';
    if (laps.length > 1) h += '<div class="maprow">' + laps.map(function (l) { return '<button class="btn' + (l === lap ? ' main' : '') + '" data-act="maplap" data-lap="' + l + '">' + l + '周目</button>'; }).join('') + '</div>';
    h += '<div class="mapscroll" id="mapscroll"><div class="mapbox" id="mapbox" data-kind="world" data-lap="' + lap + '" data-ck="W' + lap + '" data-act="worldtap"><canvas id="mapbg" class="maplayer" aria-hidden="true"></canvas><canvas id="mapfx" class="maplayer" aria-hidden="true"></canvas>';
    nightNow = lap >= 2;
    var job = L.JOBS[A.numbers().job].id;
    wm.capitals.forEach(function (c, k) {
      var s = slot(lap, k), x = c[0] * 8 - 4, y = c[1] * 8 - 4;
      spr += sprAt('map_capital', x, y, s.w ? { anim: 'idle' } : { frame: 0, swap: { R: 'g', b: 'G', u: '1', Y: 'G', w: 'g', g: 'G', G: '1' } });
      if (s.clear) spr += sprAt('map_flag_week', x + 13, y - 5, { anim: 'idle' });
      if (s.cur) spr += sprAt('token_' + job, x, y - 13, { frame: 0 }, 'token');
      tags += tag(String.fromCharCode(0x2460 + k) + s.short, c[0] * 8 + 4, c[1] * 8 + 14, s.cur ? 'now' : s.w ? '' : 'dim');
      hits += '<button class="mo" data-act="country" data-k="' + k + '" style="left:calc(' + (c[0] * 8 + 4) + ' * var(--d) - 22px);top:calc(' + (c[1] * 8 + 4) + ' * var(--d) - 22px)" aria-label="' + (k + 1) + 'か月目 ' + esc(s.name) + '"></button>';
    });
    h += spr + tags + hits + '</div></div>';
    var before = L.monthDiff(A.MIN_YM, A.started());
    h += before > 0 ? '<div class="mapband"><button class="btn wide" data-act="tab" data-tab="chest">旅立ちの前（' + list(before) + '）の宝箱</button></div>' : '<p class="mapband">国を押すと、その国のことが見られるで</p>';
    function list(n) { var out = []; for (var i = 0; i < n && i < 3; i++) out.push((+L.addMonths(A.MIN_YM, i).slice(5)) + '月'); return out.join('・'); }
    return h;
  });
  function drawWorldFx(lap) {
    var wm = S.loop[lap].worldMap, W = WG.W, H = WG.H, N = W * H, cv = document.createElement('canvas'); cv.width = W * 8; cv.height = H * 8;
    var p = new TL.Painter(cv.getContext('2d'), lap >= 2), q = new TL.Painter(cv.getContext('2d'), false), keys = wm.order.map(function (id) { return (S.data.by[id] || {}).terrain_key; }), i, j, x, y;
    var reg = function (j) { return parseInt(wm.region.charAt(j), 36); }, base = function (j) { return parseInt(wm.base.charAt(j), 36); }, tile = function (j) { return parseInt(wm.tiles.charAt(j), 36); };
    var slots = wm.capitals.map(function (c, k) { return slot(lap, k); }), curK = -1;
    slots.forEach(function (s) { if (s.w) curK = Math.max(curK, s.k); });
    // 歩いた道（今いる国の王都まで）
    var capAt = wm.capitals[Math.max(0, curK)], end = -1;
    for (i = 0; i < wm.road.length; i++) if (wm.road[i][0] === capAt[0] && wm.road[i][1] === capAt[1]) { end = i; if (curK <= 0) break; }
    for (i = 0; curK > 0 && i <= end; i++) {
      x = wm.road[i][0]; y = wm.road[i][1]; j = y * W + x;
      p.put(TL.roadRows(parseInt(wm.roadMask.charAt(j), 16), tile(j) === WG.T.bridge, TL.hash(x, y, 1)), x * 8, y * 8, TL.col('road', keys[reg(j)], 'Tta'));
      if (i % 2 === 0) { p.dot(x * 8 + 3, y * 8 + 4, 'Y'); p.dot(x * 8 + 4, y * 8 + 4, 'y'); }
    }
    for (j = 0; j < N; j++) {
      x = (j % W) * 8; y = Math.floor(j / W) * 8;
      var k = reg(j), land = !WG.isWater(base(j)) || base(j) !== WG.T.sea;
      if (base(j) === WG.T.sea) { if (lap >= 2 && TL.hash(j % W, Math.floor(j / W), 3) % 7 === 0) q.dot(x + TL.hash(j, 1, 4) % 8, y + TL.hash(j, 2, 4) % 8, 'V'); continue; }    // 2周目: 海に星
      if (!slots[k].w) for (var yy = 0; yy < 8; yy++) for (var xx = (yy + y / 8 * 0) % 2; xx < 8; xx += 2) q.dot(x + xx, y + yy, '6');                                     // まだ行っていない国＝市松の霧
      // 国境（陸どうしで国が変わる辺に、輪郭 0 の点線）
      if (land && j % W < W - 1 && base(j + 1) !== WG.T.sea && reg(j + 1) !== k) for (yy = 0; yy < 8; yy += 2) q.dot(x + 7, y + yy, '0');
      if (land && j + W < N && base(j + W) !== WG.T.sea && reg(j + W) !== k) for (xx = 0; xx < 8; xx += 2) q.dot(x + xx, y + 7, '0');
    }
    // 届かなかった国＝うっすら光るかけら（王都の左上に小さなひし形）
    slots.forEach(function (s) {
      if (!s.w || s.clear || s.cur || !s.past) return;
      var c = wm.capitals[s.k], col = s.w.colors.shard || 'W', sx = c[0] * 8 - 6, sy = c[1] * 8 - 6;
      q.dot(sx + 1, sy, col); q.dot(sx, sy + 1, col); q.dot(sx + 1, sy + 1, 'W'); q.dot(sx + 2, sy + 1, col); q.dot(sx + 1, sy + 2, col);
    });
    return cv;
  }
  function mountWorld(box) {
    var lap = +box.dataset.lap, wm = S.loop[lap].worldMap, ck = 'W' + lap, c = cache[ck] || (cache[ck] = {}), sc = document.getElementById('mapscroll');
    var gk = wm.seed + '/' + wm.order.join(',');
    if (!c.bg || c.gk !== gk) { c.bg = TL.render(wm, null, { night: lap >= 2, region: wm.region, keys: wm.order.map(function (id) { return (S.data.by[id] || {}).terrain_key; }) }); c.gk = gk; }
    box.style.marginLeft = Math.max(0, Math.floor((sc.clientWidth - 216 * PX.dot) / 2 * PX.dpr) / PX.dpr) + 'px';
    blit(document.getElementById('mapbg'), c.bg[A.still() ? 0 : tick % 2]);
    blit(document.getElementById('mapfx'), drawWorldFx(lap));
    var key = ck + '/world';
    if (lastKey !== key) {                                                             // 開いた時: 今の国の王都が真ん中
      var k = Math.max(0, Math.min(11, A.lapOf(A.curYm()) === lap ? A.slotOf(A.curYm()) : 0));
      sc.scrollTop = Math.max(0, wm.capitals[k][1] * 8 * PX.dot - sc.clientHeight / 2); lastKey = key;
    } else sc.scrollTop = keepTop;
    keepTop = sc.scrollTop;
    sc.onscroll = function () { keepTop = sc.scrollTop; };
  }

  /* ---------- 押した時・カード ---------- */
  A.on('act', function (act, b, ev) {
    if (act === 'maptab') { S.mapTab = b.dataset.t; if (S.mapTab !== 'land') S.mapYm = null; A.renderAll(); return true; }
    if (act === 'mapretry') { A.retryWorld(); return true; }
    if (act === 'mapnow') { S.mapYm = null; S.mapTab = 'land'; S.sheet = null; A.renderAll(); return true; }
    if (act === 'maplap') { S.mapLap = +b.dataset.lap; A.renderAll(); return true; }
    if (act === 'mapmonth') { S.mapYm = b.dataset.ym; S.mapTab = 'land'; S.sheet = null; A.renderAll(); return true; }
    if (act === 'country') { S.sheet = { v: 'country', lap: lapShown(), k: +b.dataset.k }; A.renderAll(); return true; }
    if (act === 'worldtap') {                                                          // 押したマスの国のシートを開く
      var r0 = b.getBoundingClientRect(), wm = S.loop[lapShown()].worldMap, cx = Math.floor((ev.clientX - r0.left) / (8 * PX.dot)), cy = Math.floor((ev.clientY - r0.top) / (8 * PX.dot));
      if (cx < 0 || cy < 0 || cx >= WG.W || cy >= WG.H || wm.base.charAt(cy * WG.W + cx) === '0') return true;
      S.sheet = { v: 'country', lap: lapShown(), k: parseInt(wm.region.charAt(cy * WG.W + cx), 36) }; A.renderAll(); return true;
    }
    if (act !== 'mapobj') return false;
    var pick = b;
    if (ev && (ev.clientX || ev.clientY)) {                                            // 重なった時は、押した所に近い方
      var best = 1e9; document.querySelectorAll('#mapbox .mo').forEach(function (el) { var r = el.getBoundingClientRect(), d = Math.pow(r.left + r.width / 2 - ev.clientX, 2) + Math.pow(r.top + r.height / 2 - ev.clientY, 2); if (d < best) { best = d; pick = el; } });
    }
    if (pick.dataset.kind === 'me' && A.openCard) { A.openCard(); return true; }
    S.sheet = { v: 'mapcard', kind: pick.dataset.kind, i: +pick.dataset.i, ym: mapYm() };
    A.renderAll();
    return true;
  });
  function defeatedOn(ym, pointH) {                                                    // そのボスを倒した日（済みの時間が地点に届いた日）
    var m = comp(ym), acc = 0, out = null;
    m.dates.forEach(function (d) { if (out) return; acc += m.days[d].doneMin || 0; if (acc >= pointH * 60 - 1e-6) out = d; });
    return out;
  }
  A.on('sheet', function (sh) {
    if (sh.v !== 'country') return '';
    var s = slot(sh.lap, sh.k), cd = s.w ? S.data.by[s.w.countryId] : null, h = '<h2 class="big">' + esc(s.name) + '</h2><p class="sub">' + (sh.lap > 1 ? sh.lap + '周目の' : '') + (sh.k + 1) + 'か月目（' + s.ym.slice(0, 4) + '年' + (+s.ym.slice(5)) + '月）</p>';
    if (!s.w) return h + '<p>まだ行ってない国やで</p><div class="btns one"><button class="btn" data-act="sheetclose">とじる</button></div>';
    h += s.cur ? '<p class="c-gold">今ここを旅してる</p>' : s.clear ? '<p class="c-gold">' + PX.tag('map_flag_week', { frame: 0 }) + ' クリア！' + (cd ? ' 「' + esc(cd.shard.name) + '」を手に入れた' : '') + '</p>' : '<p class="sub">灯のかけらは、うっすら光っている</p>';
    h += '<div class="btns one"><button class="btn main" data-act="mapmonth" data-ym="' + s.ym + '">この月の地図</button></div>' + (A.fire('countrylinks', s.ym) || '');
    return h + '<div class="btns one"><button class="btn" data-act="sheetclose">とじる</button></div>';
  });
  A.on('sheet', function (sh) {
    if (sh.v !== 'mapcard') return '';
    var ym = sh.ym, st = state(ym), w = st.w, m = st.m, h = '', close = '<div class="btns one"><button class="btn" data-act="sheetclose">とじる</button></div>';
    if (sh.kind === 'town') {
      var t = m.towns[sh.i], info = w.towns[sh.i], here = t.roadIndex <= st.at, name = townName(st, sh.i);
      h += '<h2 class="big">' + esc((t.capital ? '王都 ' : '') + name) + '</h2>';
      if (t.capital) h += '<p>' + esc(w.ruler) + 'が治める都</p><p class="sub">' + (st.boss.cur >= 6 ? 'この国に灯がもどった' : esc(w.trouble)) + '</p>';
      else if (info && (here || w.countryId !== 'castle')) h += '<p><span class="sub">名物</span>　' + esc(info.specialty) + '</p><p><span class="sub">住んでいる人</span>　' + esc(info.resident) + '</p><p class="legend">' + esc(info.legend) + '</p>';
      else h += '<p class="sub">みんな、この街の名前を忘れている</p>';
      h += '<p class="sub">' + L.fmtHM(Math.round(t.hours * 60)) + 'の所' + (here ? '（着いた）' : '') + '</p>';
      h += A.fire('townstory', ym, sh.i, here) || (here ? '' : '<p class="sub">ここに着いたら話がひらくで</p>');
    } else if (sh.kind === 'lm') {
      var l = m.landmarks[sh.i], note = (w.landmarks.filter(function (x) { return x.name === l.name; })[0] || {}).note;
      h += '<h2 class="big">' + esc(l.name) + '</h2>' + (note ? '<p>' + esc(note) + '</p>' : '');
    } else if (sh.kind === 'boss') {
      var k = sh.i, b = m.bosses[k], dead = k < st.boss.cur, hp = st.hps[k] * 60, info2 = (window.BOSS || {})[A.bossId(ym, k)] || {}, from = k ? st.pts[k - 1] : 0;
      var art = A.bossArt ? A.bossArt(ym, k, dead) : '';
      h += '<div class="bossbox"><div class="bossart' + (art ? '' : ' none') + '">' + (art || (k + 1)) + '</div><div style="flex:1;min-width:0"><h2>' + esc(A.bossName(ym, k)) + '</h2>' +
        '<p>のこり <span class="c-red">' + L.fmtHM(st.boss.left[k]) + '</span> / ' + L.fmtHM(hp) + '</p><p class="sub">' + L.fmtHM(from * 60).replace('時間', '') + '〜' + L.fmtHM(b.hours * 60) + 'の所</p></div></div>';
      if (dead) { var dd = defeatedOn(ym, b.hours); h += '<p class="c-gold">倒した' + (dd ? '（' + (+dd.slice(5, 7)) + '月' + (+dd.slice(8)) + '日）' : '') + '</p>' + (info2.defeat ? '<p class="legend">' + esc(info2.defeat) + '</p>' : ''); }
      else if (info2.meet && k <= st.boss.cur) h += '<p class="legend">' + esc(info2.meet) + '</p>';
      else h += '<p class="sub">まだ先にいる</p>';
      h += A.fire('bossstory', ym, k, dead) || '';
    } else if (sh.kind === 'gate') {
      h += '<h2 class="big">国境の門</h2><p>' + esc(w.name) + 'の旅は、ここから始まった</p>';
    } else if (sh.kind === 'me') {
      h += '<h2 class="big">冒険者</h2><p>' + L.fmtHM(st.doneMin) + ' 歩いた（目標 ' + L.fmtHM(st.target * 60) + '）</p>';
    }
    return h + close;
  });

  /* ---------- ホームの「今のボス」の絵（1倍。64×64の枠に足元をそろえる。大ボスは頭のあたりを切り出す） ---------- */
  A.bossArt = function (ym, k, calm) {
    var id = 'boss_' + A.bossId(ym, k), s = PX.get(id), w = S.world[ym];
    if (!s) return '';
    var opt = calm ? { frame: 3 } : { anim: 'idle' };
    if (w && w.lap >= 2) opt.swap = TL.NIGHT;
    if (s.homeCrop) return '<i class="crop" style="left:calc(' + (-s.homeCrop[0]) + ' * var(--d));top:calc(' + (-s.homeCrop[1]) + ' * var(--d))">' + PX.tag(id, opt) + '</i>';
    return '<i class="feet" style="left:calc(' + ((64 - s.w) / 2) + ' * var(--d));top:calc(' + (64 - s.h) + ' * var(--d))">' + PX.tag(id, opt) + '</i>';
  };
  A.on('bossart', function (n, i) { return S.world[n.ym] ? A.bossArt(n.ym, Math.min(i, 5), i >= 6) : ''; });
})();
