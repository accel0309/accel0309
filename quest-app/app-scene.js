/* 演出・地図・冒険者カード・称号・ふりかえり */
(function (root) {
  'use strict';
  var L = root.L, SP = root.SP, AU = root.AU, A = root.A, S = A.S, esc = A.esc, $ = A.$, acts = A.acts, pct = A.pct;
  var fmtH = L.fmtH, yen = L.yen;
  function mo(ym) { return +ym.slice(5, 7); }
  function calm() { try { return root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }

  /* ---------- 演出 ---------- */
  var Q = { list: [], i: 0, done: [], timers: [], on: false };
  function later(fn, ms) { Q.timers.push(setTimeout(fn, calm() ? 0 : ms)); }
  function clearTimers() { Q.timers.forEach(clearTimeout); Q.timers = []; }
  function line(t, cls) { return '<div class="line ' + (cls || '') + '">' + t + '</div>'; }

  var SCENE = {
    start: function (sc) {
      var h = '<div class="row" style="align-items:flex-end">' + SP.img('hero:' + sc.job, 96, 'hop') + SP.img('pet:0', 56, 'rise') + '</div>' +
        '<div class="big gold pop">冒険の はじまり！</div>' + line('ここは「' + esc(sc.town) + '」');
      if (sc.min > 0) h += line(mo(sc.from) + '月1日から きょうまでの <span class="num">' + fmtH(sc.min) + '</span>時間ぶんは、もう入れておいたで', 'cap') +
        line('<span class="num">Lv ' + sc.lv + '</span> ' + L.JOBS[sc.job].name + (sc.beaten ? '・たおしたボス ' + sc.beaten + '体' : ''));
      else h += line('<span class="num">Lv 1</span> 見習い から スタート');
      return h + line('たまごの「コロン」を あずかった！', 'cap');
    },
    exp: function (sc) {
      return SP.img('hero:' + sc.job, 96, 'hop') + '<div class="big num pop">＋' + fmtH(sc.gain) + '<span class="mid">時間</span></div>' + line('経験値が ふえた！') +
        '<div class="bar exp" style="width:100%"><i class="done" id="scbar" style="width:' + pct(sc.from) + '"></i></div><div class="cap num">Lv ' + sc.lv + '</div>';
    },
    boss: function (sc) {
      return '<div id="scboss">' + SP.img('boss:' + sc.idx + ':' + sc.skin, 112, 'hit') + '</div><div class="line">' + esc(sc.name) + '</div>' +
        '<div class="bar hp" style="width:100%"><i class="done" id="scbar" style="width:' + pct(sc.from / sc.hp) + '"></i></div>' +
        '<div class="mid num red">' + fmtH(sc.from - sc.to) + '時間の ダメージ！</div>' +
        '<div id="scdead" style="visibility:hidden">' + (sc.dead ? '<div class="big gold">たおした！</div>' + (sc.next ? '<div class="cap">つぎの相手は ' + esc(sc.next) + '</div>' : '') : '<div class="cap num">HP のこり ' + fmtH(sc.to) + '時間</div>') + '</div>';
    },
    clear: function (sc) {
      return SP.img('flag', 96, 'pop') + '<div class="big gold pop">' + sc.mo + '月 クリア！</div>' + line('ボスを 全部倒した！') + line('「' + esc(sc.town) + '」に 旗が立った', 'cap');
    },
    level: function (sc) {
      return SP.img('hero:' + sc.job, 96, 'hop') + '<div class="line gold">レベルアップ！</div><div class="big num pop">Lv ' + sc.from + ' → ' + sc.to + '</div>';
    },
    job: function (sc) {
      return SP.img('hero:' + sc.job, 112, 'pop') + '<div class="line">あたらしい職業</div><div class="big gold pop">' + L.JOBS[sc.job].name + '</div>' + line('に なった！');
    },
    coin: function (sc) {
      return SP.img('coin', 96, 'pop') + '<div class="big gold num pop">約' + yen(sc.yen) + '円</div><div class="line gold">ゲット！</div>' + line('残業 <span class="num">' + fmtH(sc.min) + '</span>時間ぶんの見込み', 'cap');
    },
    title: function (sc) {
      return SP.img('star', 96, 'pop') + '<div class="line">称号を 手に入れた！</div><div class="big gold pop" style="font-size:28px">「' + esc(sc.name) + '」</div>' + line(esc(sc.how), 'cap');
    },
    pet: function (sc) {
      var a = L.PETS[sc.from], b = L.PETS[sc.to];
      return SP.img('pet:' + sc.to, 112, 'pop') + line('「' + a.name + '」が 育った！') + '<div class="big gold pop" style="font-size:28px">' + b.stage + '「' + b.name + '」</div>';
    },
    chest: function (sc) {
      return SP.img('chestOpen', 112, 'pop') + line(esc(sc.label)) + '<div class="cap">持ち帰りの金貨（差引支給額）</div>' +
        '<div class="big gold num pop" style="font-size:44px">' + (sc.net != null ? yen(sc.net) : '—') + '<span class="mid">円</span></div>';
    }
  };
  var SOUND = { start: 'level', exp: 'tap', clear: 'title', level: 'level', job: 'level', coin: 'coin', title: 'title', pet: 'level', chest: 'chest' };

  function show() {
    clearTimers();
    var el = $('scene'), sc = Q.list[Q.i];
    if (!sc) { finish(); return; }
    var body = (SCENE[sc.type] || function () { return ''; })(sc), last = Q.i === Q.list.length - 1;
    el.innerHTML = '<div class="stage" role="dialog" aria-modal="true" aria-label="できごと" tabindex="-1" id="stage">' + body +
      '<div class="hint">' + (last ? 'タップで とじる' : 'タップで つぎへ') + '（' + (Q.i + 1) + '/' + Q.list.length + '）</div></div>' +
      (last ? '' : '<button type="button" class="btn small skip" data-act="sceneskip">ぜんぶ とばす</button>');
    el.hidden = false;
    try { $('stage').focus({ preventScroll: true }); } catch (e) {}
    if (SOUND[sc.type]) AU.sfx(SOUND[sc.type]);
    if (sc.type === 'exp') later(function () { var b = $('scbar'); if (b) b.style.width = pct(sc.to); }, 80);
    if (sc.type === 'boss') {
      AU.sfx('tap');
      later(function () { var b = $('scbar'); if (b) b.style.width = pct(sc.to / sc.hp); }, 80);
      later(function () {
        var d = $('scdead'), bx = $('scboss');
        if (d) d.style.visibility = 'visible';
        if (sc.dead) { if (bx && bx.firstChild) bx.firstChild.className = 'px fall'; AU.sfx('defeat'); }
      }, 800);
    }
  }
  function finish() {
    clearTimers();
    var el = $('scene'); el.hidden = true; el.innerHTML = '';
    var fns = Q.done; Q.list = []; Q.i = 0; Q.done = []; Q.on = false;
    fns.forEach(function (f) { try { f(); } catch (e) {} });
  }
  function next() { if (!Q.on) return; Q.i++; if (Q.i >= Q.list.length) finish(); else show(); }
  A.playScenes = function (list, done) {
    list = list || [];
    if (!list.length && !Q.on) { if (done) done(); return; }
    Q.list = Q.list.concat(list);
    if (done) Q.done.push(done);
    if (!Q.on) { Q.on = true; Q.i = 0; show(); }
  };
  $('scene').addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-act="sceneskip"]')) return;
    next();
  });
  acts.sceneskip = function () { finish(); };
  document.addEventListener('keydown', function (e) {
    if (!Q.on) return;
    if (e.key === 'Escape') { e.stopPropagation(); finish(); }
    else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); next(); }
  }, true);

  /* ---------- 地図 ---------- */
  var MW = 160, MH = 208;
  var POS = [[28, 180], [80, 188], [132, 178], [136, 132], [82, 124], [28, 134], [24, 86], [78, 78], [132, 86], [136, 38], [84, 30], [30, 34]];
  // [地面, 飾りの色, 建物の形, 屋根の色]
  var ART = [
    ['#dfe9f5', '#a9c3e0', 'house', '#7fa3cf'], ['#7a6240', '#f5c542', 'house', '#b4533c'], ['#3f8a4a', '#2c6a38', 'tree', '#7fdc8f'],
    ['#7cc56a', '#ff9ec4', 'house', '#e87fa8'], ['#9bd56a', '#f4ecd8', 'mill', '#b4533c'], ['#3f78b5', '#9fd0ff', 'tower', '#5fb0ff'],
    ['#2f7a8a', '#f5c542', 'house', '#3f5fa8'], ['#dcb86a', '#b4833c', 'castle', '#b4533c'], ['#4a68a8', '#cfe0ff', 'house', '#6b5a9a'],
    ['#b9a23f', '#e8884f', 'tent', '#e8584f'], ['#9a6a35', '#e8884f', 'castle', '#8a8a99'], ['#6a6577', '#e8584f', 'peak', '#f4ecd8']
  ];
  var ICON = {
    house: ['.....r.....', '....rrr....', '...rrrrr...', '..rrrrrrr..', '.rrrrrrrrr.', '..wwwwwww..', '..wlwwdww..', '..wwwwdww..', '..wwwwdww..'],
    tree: ['....rrr....', '...rrrrr...', '..rrrrrrr..', '..rrrrrrr..', '...rrrrr...', '..rrrrrrr..', '.rrrrrrrrr.', '....ddd....', '....ddd....'],
    mill: ['.w.......w.', '..w.....w..', '...w...w...', '....rrr....', '...wrrrw...', '..w.www.w..', '.w..wlw..w.', '....wdw....', '...wwdww...'],
    tower: ['.....r.....', '....rrr....', '...rrrrr...', '....www....', '....wlw....', '..r.www.r..', '.rrrwwwrrr.', '.wwwwdwwww.', '.wlwwdwwlw.'],
    castle: ['.w.w.w.w.w.', '.wwwwwwwww.', '..wwwwwww..', '..wlwwwlw..', '..wwwwwww..', '.rwwwwwwwr.', '.wwwwdwwww.', '.wwwddwwww.', '.wwwddwwww.'],
    tent: ['.....w.....', '.....r.....', '....rrr....', '...rwrwr...', '..rrwrwrr..', '.rrwrrrwrr.', '.rwwrdrwwr.', '..w.ddd.w..', '..w.ddd.w..'],
    peak: ['.....r.....', '....rrr....', '....www....', '...wwwww...', '...wwdww...', '..wwwwwww..', '.wwwlwwwww.', 'wwwwwwwwwww', 'wwwwwwwwwww']
  };
  function hash(x, y) { var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }
  function lapNow() { return Math.floor(A.progress().idx / 12); }
  function lapShown() { var n = lapNow(); return S.map.lap == null ? n : Math.max(0, Math.min(n, S.map.lap)); }
  function townInfo(i, lap) {
    var st = S.st, p = A.progress(), gi = lap * 12 + i, ym = L.addMonths(st.startYm, gi), s = st.sums[ym];
    return { i: i, gi: gi, ym: ym, state: gi < p.idx ? 'past' : gi === p.idx ? 'now' : 'future', clear: !!(s && s.c) && gi <= p.idx, sum: s };
  }
  A.mapHtml = function () {
    var st = S.st, lap = lapShown(), n = lapNow(), h = '';
    h += '<section class="box"><h2>冒険の地図' + (lap > 0 ? '（' + (lap + 1) + '周目・夜）' : '') + '</h2><div class="cap">' + mo(st.startYm) + '月に「はじまりの雪村」から出発。月が変わると次の町へ進むで。町をタップで、その月のふりかえり。</div>';
    if (n > 0) {
      h += '<div class="row wrap">';
      for (var k = 0; k <= n; k++) h += '<button type="button" class="btn small' + (k === lap ? ' goldb' : '') + '" data-act="maplap" data-lap="' + k + '"' + (k === lap ? ' aria-current="true"' : '') + '>' + (k + 1) + '周目</button>';
      h += '</div>';
    }
    h += '</section><div class="mapwrap" id="mapwrap"><canvas id="mapc" width="' + MW + '" height="' + MH + '" role="img" aria-label="12の町がならぶ地図。くわしくは下の一覧"></canvas>';
    var infos = [];
    for (var i = 0; i < 12; i++) {
      var t = townInfo(i, lap); infos.push(t);
      h += '<button type="button" data-act="town" data-i="' + i + '" style="left:' + (POS[i][0] / MW * 100).toFixed(2) + '%;top:' + (POS[i][1] / MH * 100).toFixed(2) + '%" aria-label="' + (i + 1) + 'ばんめ ' + L.TOWNS[i] + '"><span class="tn' + (t.state === 'now' ? ' now' : '') + '">' + (i + 1) + '</span></button>';
    }
    h += '</div><div class="legend"><span>' + SP.img('flag', 16) + '</span><span>旗 = 目標に届いた町</span><span>冒険者 = いまいる町</span></div><div class="days">';
    infos.forEach(function (t) {
      var lab = t.state === 'now' ? '<span class="gold">いまここ</span>' : t.state === 'future' ? '<span class="dim">まだ先</span>' : (t.clear ? '<span class="ok">クリア</span>' : '<span class="dim">とおった</span>');
      h += '<button type="button" class="day' + (t.state === 'now' ? ' today' : '') + '" data-act="town" data-i="' + t.i + '"><span class="dt num">' + (t.i + 1) + '<br><span class="wd">' + mo(t.ym) + '月</span></span>' +
        '<span class="its"><span>' + L.TOWNS[t.i] + '</span><span class="cap">' + (t.sum && t.state !== 'future' ? '働いた ' + fmtH(t.sum.d || 0) + '時間' : t.ym.slice(0, 4) + '年' + mo(t.ym) + '月') + '</span></span>' +
        '<span class="hrs">' + (t.clear ? SP.img('flag', 24) : '') + lab + '</span></button>';
    });
    h += '</div>';
    var before = {};
    Object.keys(S.pays).concat(Object.keys(S.months)).forEach(function (ym) { if (ym < st.startYm) before[ym] = 1; });
    var bl = Object.keys(before).sort();
    if (bl.length) h += '<div class="cap">旅立ちの前: ' + bl.map(function (ym) { return mo(ym) + '月'; }).join('・') + '（地図の外。クエスト記録と宝箱で見られるで）</div>';
    return h;
  };
  A.mapPaint = function () {
    var cv = $('mapc'), wrap = $('mapwrap');
    if (!cv || !cv.getContext) return;
    var avail = wrap.parentNode.clientWidth - 32 - 6, scale = Math.max(1, Math.floor(avail / MW));
    wrap.style.width = (MW * scale + 6) + 'px'; wrap.style.margin = '0 auto';
    var ctx = cv.getContext('2d'), lap = lapShown(), night = lap % 2 === 1, p = A.progress();
    var NAVY = '#0b1030', FOG = '#232a5c';
    function C(c) { return night ? SP.mix(c, NAVY, 0.5) : c; }
    function px(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
    // 道の点
    var road = [];
    for (var i = 0; i < 11; i++) {
      var a = POS[i], b = POS[i + 1], d = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])), n = Math.round(d / 6);
      for (var k = 1; k < n; k++) road.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, i]);
    }
    var infos = []; for (var t = 0; t < 12; t++) infos.push(townInfo(t, lap));
    // 海と陸（2マスずつ）
    for (var y = 0; y < MH; y += 2) for (var x = 0; x < MW; x += 2) {
      var best = -1, bd = 1e9, rd = 1e9;
      for (var j = 0; j < 12; j++) { var dx = x - POS[j][0], dy = y - POS[j][1], dd = Math.sqrt(dx * dx + dy * dy); if (dd < bd) { bd = dd; best = j; } }
      for (var r = 0; r < road.length; r++) { var ex = x - road[r][0], ey = y - road[r][1], ed = Math.sqrt(ex * ex + ey * ey); if (ed < rd) rd = ed; }
      var nz = hash(x, y), land = bd < 23 + nz * 5 || rd < 11 + nz * 4, col;
      if (!land) {
        col = C(nz > 0.93 ? '#3f6fb5' : '#1d3f86');
        if (bd < 27 + nz * 5 || rd < 14 + nz * 4) col = C('#2c58a8');
      } else {
        var inTown = bd < 17 + nz * 6, art = ART[best];
        col = inTown ? (nz > 0.8 ? art[1] : art[0]) : (nz > 0.85 ? '#35703f' : '#4a8f52');
        if (bd > 21 + nz * 5 && rd > 9 + nz * 4) col = '#d9c98f';
        col = C(col);
        if (inTown && infos[best].state === 'future') col = SP.mix(col, FOG, 0.3);
      }
      px(x, y, 2, 2, col);
    }
    if (night) {
      for (var s = 0; s < 60; s++) { var sx = Math.floor(hash(s, 7) * MW), sy = Math.floor(hash(s, 13) * MH); if (hash(sx, sy) > 0.3) px(sx, sy, 1, 1, s % 5 ? '#cfd6ff' : '#fff2a8'); }
      px(140, 6, 8, 8, '#fff2a8'); px(138, 8, 2, 4, '#fff2a8'); px(148, 8, 2, 4, '#fff2a8'); px(144, 6, 4, 4, C('#1d3f86'));
    }
    road.forEach(function (q) {
      var seen = infos[q[2] + 1].state !== 'future';
      px(Math.round(q[0] / 2) * 2, Math.round(q[1] / 2) * 2, 2, 2, night ? (seen ? '#f4ecd8' : '#8a90c0') : (seen ? '#5a3d1e' : '#7d6a4a'));
    });
    // 町（地面と同じ2マスの粗さで描く）
    infos.forEach(function (ti) {
      var art = ART[ti.i], rows = ICON[art[2]], ox = POS[ti.i][0] - 11, oy = POS[ti.i][1] - 12, fut = ti.state === 'future';
      var pal = { r: art[3], w: art[2] === 'tree' ? '#2c6a38' : art[2] === 'peak' ? '#8a8597' : '#f4ecd8', d: '#5a4028', l: '#f5c542' };
      if (art[2] === 'castle') pal.w = ti.i === 7 ? '#e9cf8f' : '#b9b9c8';
      for (var yy = 0; yy < rows.length; yy++) for (var xx = 0; xx < 11; xx++) {
        var ch = rows[yy].charAt(xx);
        if (ch === '.') continue;
        var c = pal[ch];
        if (ch !== 'l') c = C(c);
        if (fut) c = SP.mix(c, FOG, 0.25);
        px(ox + xx * 2, oy + yy * 2, 2, 2, c);
      }
      if (ti.clear) {       // 旗
        var fx = POS[ti.i][0] + 10, fy = POS[ti.i][1] - 20;
        px(fx, fy, 2, 18, '#f4ecd8'); px(fx + 2, fy, 8, 6, '#e8584f'); px(fx + 2, fy + 2, 6, 2, '#ff8a7f'); px(fx - 2, fy + 18, 6, 2, '#120c26');
      }
    });
    if (lap === lapNow()) { var me = POS[p.idx % 12]; SP.paint(ctx, 'hero:' + p.job, me[0] - 28, me[1] - 8, 1); }
  };
  acts.maplap = function (el) { S.map.lap = +el.getAttribute('data-lap'); A.renderAll(); };
  acts.town = function (el) {
    var t = townInfo(+el.getAttribute('data-i'), lapShown());
    if (t.state === 'future') { A.toast((t.gi + 1) + 'か月めの「' + L.TOWNS[t.i] + '」。まだ先の町やで'); return; }
    A.openModal('recap', { ym: t.ym });
  };

  /* ---------- ふりかえり ---------- */
  A.modalHtml.recap = function (d) {
    var ym = d.ym, st = S.st, s = st.sums[ym], gi = L.monthDiff(st.startYm, ym), ti = ((gi % 12) + 12) % 12, cur = ym === A.curYm();
    var h = '<div class="sheet full">' + A.head(mo(ym) + '月のふりかえり');
    h += '<div class="cap">' + (gi + 1) + 'か月め・' + L.TOWNS[ti] + (gi >= 12 ? '（' + (Math.floor(gi / 12) + 1) + '周目）' : '') + (cur ? '・まだ冒険の途中やで' : '') + '</div>';
    if (!s) return h + '<div class="box">この月の記録は まだ読めてへん。クエスト記録で ' + mo(ym) + '月をひらくと読み込むで。</div></div>';
    var bosses = A.bossesFor(s.t), bs = L.bossState(bosses, s.d || 0), T = (s.t || st.settings.target) * 60;
    h += '<div class="box"><h3>倒したモンスター</h3>';
    if (bs.defeated) {
      h += '<div class="row wrap">' + bosses.slice(0, bs.defeated).map(function (b, i) { return SP.img('boss:' + i + ':' + ti, 40); }).join('') + '</div>' +
        '<div class="cap">' + bosses.slice(0, bs.defeated).map(function (b) { return esc(L.TOWN_SKIN[ti] + b.name); }).join('、') + '（' + bs.defeated + '体）</div>';
    } else h += '<div class="cap">まだ 0体</div>';
    var lastName = bosses.length ? bosses[bosses.length - 1].name : 'ボス';
    if (s.c) h += '<div class="mid gold">' + (s.t || st.settings.target) + '時間 クリア！' + (s.d > T ? '<span class="cap"> おかわり ＋' + fmtH(s.d - T) + '時間</span>' : '') + '</div>';
    else h += '<div>' + esc(lastName) + 'まで あと <span class="mid num">' + fmtH(T - (s.d || 0)) + '</span>時間' + (cur ? '' : 'やった') + '</div>';
    h += '</div>';
    var endMin = L.totals(st.sums, st.startYm, ym).min, lvEnd = L.levelOf(endMin), lvStart = L.levelOf(endMin - (s.d || 0));
    h += '<div class="two"><div class="box tight"><div class="green">働いた</div><div class="num"><span class="mid">' + fmtH(s.d || 0) + '</span>時間</div><div class="cap">クエスト ' + (s.wd || 0) + '日</div></div>' +
      '<div class="box tight"><div>上がったレベル</div><div class="num"><span class="mid">＋' + (lvEnd - lvStart) + '</span></div><div class="cap num">Lv ' + lvStart + ' → ' + lvEnd + '</div></div></div>';
    var rate = A.rate().rate, om = L.otMin(s, st.settings.otScope) || 0;
    h += '<div class="two"><div class="box tight"><div class="purple">夜のクエスト</div><div class="cap">土曜夜勤</div><div class="num"><span class="mid">' + fmtH(s.s || 0) + '</span>時間・' + (s.sn || 0) + '回</div>' +
      '<div class="cap gold">' + (rate ? 'ゴールド 約' + yen(L.roundYen(om / 60 * rate)) + '円' : Object.keys(S.pays).length ? 'ゴールドは 単価が決まると出るで' : 'ゴールドは 明細を入れると出るで') + '</div></div>' +
      '<div class="box tight"><div class="blue">遠征クエスト</div><div class="cap">外部支援</div><div class="num"><span class="mid">' + (s.en || 0) + '</span>回</div></div></div>';
    var got = L.TITLES.filter(function (T2) { var at = st.hw.titles[T2.id]; return typeof at === 'string' && at.slice(0, 7) === ym; });
    h += '<div class="box"><h3>もらった称号</h3>' + (got.length ? got.map(function (T2) { return '<div class="row">' + SP.img('star', 20) + '<span>' + esc(T2.name) + '</span></div>'; }).join('') : '<div class="cap">この月は なし</div>') + '</div>';
    h += '<div class="box"><div class="row">' + SP.img('potion', 32) + '<div class="grow">使ったポーション（有休） <span class="mid num">' + (s.lv || 0) + '</span>本</div></div></div>';
    var slip = S.pays[ym];
    if (slip) h += '<div class="box"><div class="row">' + SP.img('chestOpen', 40) + '<div class="grow"><div class="cap">持ち帰りの金貨（差引支給額）</div><div class="gold num"><span class="mid">' + (slip.net != null ? yen(slip.net) : '—') + '</span>円</div></div></div>' +
      '<button type="button" class="btn small" data-act="slip" data-ym="' + ym + '">この月の宝箱を見る</button></div>';
    else h += '<div class="cap">この月の明細は まだ入ってへん（宝箱から入れられるで）</div>';
    return h + '</div>';
  };

  /* ---------- 冒険者カード ---------- */
  function kv(k, v) { return '<div class="kv"><span>' + k + '</span><span class="v num">' + v + '</span></div>'; }
  A.modalHtml.card = function () {
    var st = S.st, p = A.progress(), t = p.t, job = L.JOBS[p.job], pet = L.PETS[p.pet];
    var eq = st.equip && st.hw.titles[st.equip] ? L.titleById(st.equip) : null;
    var mine = L.TITLES.filter(function (T) { return st.hw.titles[T.id]; });
    var sd = st.startDate || (st.startYm + '-01');
    var h = '<div class="sheet full">' + A.head('冒険者カード');
    h += '<div class="card"><div class="center cap">冒険者カード</div><div class="who">' + SP.img('hero:' + p.job, 112) + SP.img('pet:' + p.pet, 64) + '</div>' +
      '<div class="center"><span class="big num">Lv ' + p.lv + '</span></div><div class="center mid">' + job.name + '</div>' +
      '<div class="center gold">' + (eq ? '称号「' + esc(eq.name) + '」' : '<span class="dim">称号は まだつけてへん</span>') + '</div>' +
      kv('累計の勤務時間', fmtH(t.min) + '時間') + kv('クリアした月', t.cleared + 'か月') + kv('夜のクエスト', t.satN + '回') + kv('遠征クエスト', t.extN + '回') +
      kv('相棒', pet.stage + '「' + pet.name + '」') + kv('冒険を始めた日', sd.slice(0, 4) + '年' + (+sd.slice(5, 7)) + '月' + (+sd.slice(8, 10)) + '日') + '</div>';
    h += '<div class="field"><label for="eq">つける称号（集めた中から1つ）</label><select id="eq" data-act="equip"' + (S.ro ? ' disabled' : '') + '><option value="">つけない</option>' +
      mine.map(function (T) { return '<option value="' + T.id + '"' + (eq && eq.id === T.id ? ' selected' : '') + '>' + esc(T.name) + '</option>'; }).join('') + '</select></div>';
    h += '<div class="two"><button type="button" class="btn" data-act="titles">称号の一覧</button><button type="button" class="btn" data-act="close">とじる</button></div>';
    return h + '<div class="cap center">スクリーンショットで保存できるで</div></div>';
  };
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || el.id !== 'eq' || S.ro) return;
    S.st.equip = el.value || null;
    A.saveState(); A.renderAll();
  });
  A.modalHtml.titles = function () {
    var st = S.st, got = Object.keys(st.hw.titles).length;
    var h = '<div class="sheet full">' + A.head('称号 ' + got + '/' + L.TITLES.length);
    L.TITLE_CATS.forEach(function (cat) {
      var list = L.TITLES.filter(function (T) { return T.cat === cat; });
      var n = list.filter(function (T) { return st.hw.titles[T.id]; }).length;
      h += '<div class="box"><h3>' + cat + '（' + n + '/' + list.length + '）</h3>';
      list.forEach(function (T) {
        var at = st.hw.titles[T.id];
        if (at) h += '<div class="row top">' + SP.img('star', 24) + '<div class="grow"><div class="gold">' + esc(T.name) + (st.equip === T.id ? ' <span class="tag gh">つけてる</span>' : '') + '</div><div class="cap">' + esc(T.how) + (typeof at === 'string' ? '・' + L.fmtDate(at) : '') + '</div></div></div>';
        else h += '<div class="row top"><span class="lock" aria-hidden="true"></span><div class="grow"><div class="dim">？？？</div><div class="cap">ヒント: ' + esc(T.how) + '</div></div></div>';
      });
      h += '</div>';
    });
    return h + '</div>';
  };
  acts.card = function () { A.openModal('card'); };
  acts.titles = function () { A.openModal('titles'); };
})(window);
