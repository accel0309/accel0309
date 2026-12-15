/* 称号・冒険者カード・パーティを選ぶ・月のふりかえり（parts/titles、ui 8章）。称号の表は data-titles.js。
   カードに円の金額・職場・本名は載せない。 */
(function () {
  'use strict';
  var A = window.A, S = window.S, SY = window.SY, TT = window.TT, PX = window.PX;
  if (!SY || !TT || !PX) return;
  var G = PX.G, esc = A.esc;
  function top() { return S.stack.length ? S.stack[S.stack.length - 1] : null; }
  function flags() { var p = S.progress; return p.flags || (p.flags = {}); }

  // 紙の窓と、職業ごとのカードの枠（木・銅・銀・金・白金・金＋虹）
  PX.FRAMES.paper = ['t', 'a', null, 'f'];
  [['t', null], ['o', 'O'], ['w', 'W'], ['Y', 'V'], ['V', 'W'], ['Y', 'F']].forEach(function (c, i) { PX.FRAMES['card' + i] = [c[0], '3', c[1]]; });

  /* ---------- 判定に使う数字（parts/titles 1章） ---------- */
  function dayDiff(a, b) { return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86400000); }
  A.metrics = function (ms) {
    ms = ms || A.taleMonths() || [];
    var p = S.progress, f = flags(), today = A.today(), n = A.numbers(), mem = f.memory || {};
    var num = { country_cleared: {}, quests_done: 0, night_count: 0, exp_count: 0, early_count: 0, potion_used: 0, potion_months: 0, week_flag_reached: 0,
      boss_role1: 0, boss_role4: 0, boss_role6: 0, boss_total: 0, months_cleared: 0, town_arrived: 0, months_confirmed: 0, edit_saved: 0 };
    var clears = [];
    ms.forEach(function (m) {
      var c = S.comp[m.ym], opened = (p.story[m.ym] || []).filter(function (id) { return (mem[m.ym] || []).indexOf(id) < 0; });
      opened.forEach(function (id) {
        if (SY.isT(id)) num.town_arrived++;
        if (SY.isB(id)) { num.boss_total++; if (id === 'B1') num.boss_role1++; if (id === 'B4') num.boss_role4++; if (id === 'B6') num.boss_role6++; }
      });
      var clear = opened.indexOf('E') >= 0;
      clears.push(clear);
      if (clear) { num.months_cleared++; num.country_cleared[m.countryId] = (num.country_cleared[m.countryId] || 0) + 1; }
      if (S.month[m.ym] && S.month[m.ym].confirmed) num.months_confirmed++;
      num.edit_saved += Object.keys(S.edits[m.ym] || {}).length;
      if (!c) return;
      var leave = 0, cum = 0, byDay = {};
      c.dates.forEach(function (d) {
        var r = c.days[d];
        cum += r.doneMin; byDay[d] = cum;
        if (r.leave && d <= today) leave++;
        r.list.forEach(function (x) {
          if (x.gone || x.q || !x.done || !L.isWork(x.kind)) return;
          num.quests_done++;
          if (x.bucket === 'sat') num.night_count++;
          else if (x.kind === 'ext') num.exp_count++;
          if (x.kind !== 'night' && x.s) { var hh = +x.s.slice(11, 13); if (hh >= 4 && hh < 7) num.early_count++; }
        });
      });
      num.potion_used += leave; if (leave) num.potion_months++;
      var weeks = L.weeks(m.ym), W = weeks.length;
      weeks.forEach(function (wk, i) {
        var end = m.ym + '-' + L.pad(wk.to), got = 0;
        if (end >= today) return;                                              // その週がまだ終わっていない
        c.dates.forEach(function (d) { if (d <= end) got = byDay[d]; });
        if (got >= Math.round(m.target * 60 * (i + 1) / W)) num.week_flag_reached++;
      });
    });
    num.streak_cleared = SY.streak(clears);
    num.hours_total = n.xpMin / 60; num.level = Math.max(n.lvNow, p.maxLevel || 1);
    num.world_country = ms.length;
    num.pet_stage = Math.max(n.pet, p.petStage || 0); num.pet_taps = f.petTaps || 0;
    var slips = A.slips ? A.slips() : [];
    num.chest_count = slips.length; num.chest_pre = 0; num.chest_all_ok = 0; num.chest_diff_checked = 0;
    slips.forEach(function (s) {
      if (s.workMonth < A.started()) num.chest_pre++;
      var c = A.payChecks ? A.payChecks(s) : null;
      if (c && !c.ng && !c.sums.length) num.chest_all_ok++;
      if (c && c.ng && S.month[s.workMonth] && S.month[s.workMonth].diffChecked) num.chest_diff_checked++;
    });
    num.story_read = A.readCount();
    num.chapter_done = ms.filter(function (m) { var r = (p.storyRead || {})[m.ym] || []; return r.indexOf('L') >= 0 || r.indexOf('END') >= 0; }).length;
    num.shard_bright = SY.shardBright(p, ms); num.allies = SY.allies(p);
    num.question_solved = Object.keys(f.qDays || {}).length;
    num.days_since_start = f.firstDay ? Math.max(0, dayDiff(f.firstDay, today)) : 0;
    num.flag_bgm_on = !!f.bgmOn; num.flag_title_set = !!f.titleSet;
    return num;
  };
  // 新しく満たした称号に「取った日」を付ける。返すのは新しい id
  A.titleSettle = function (ms) {
    var p = S.progress, got = SY.titleNew(TT.list, A.metrics(ms), p.titles || (p.titles = {})), day = A.today();
    got.forEach(function (id) { p.titles[id] = day; });
    if (!p.wornTitle && p.titles.h_first) p.wornTitle = 'h_first';
    return got;
  };
  // 読んだ・なでた・付けかえた など、数字の計算の外で条件が変わった時
  var soon = null;
  A.titleSoon = function () {
    if (soon || S.ro || !S.progress) return;
    soon = setTimeout(function () {
      soon = null;
      if (S.ro || !S.progress || !flags().adv) return;
      var ms = A.taleMonths();
      if (!ms) return;
      var got = A.titleSettle(ms), f = flags();
      if (!got.length) return;
      f.pending = (f.pending || []).concat([{ t: 'titles', ids: got }]);
      S.progress.seen = A.nowSeen();
      A.save('progress');
      if (!top()) A.showStart();
    }, 400);
  };
  A.wornTitle = function () { var p = S.progress, t = p && p.wornTitle && TT.by[p.wornTitle]; return t && p.titles[t.id] ? t.name : null; };
  A.titleCount = function () { return Object.keys((S.progress && S.progress.titles) || {}).filter(function (id) { return TT.by[id]; }).length; };

  // ペットをなでた回数・「？」を解いた日（称号の数字）
  A.onPetTap = function () {
    if (S.ro || !S.progress) return;
    var f = flags(); f.petTaps = (f.petTaps || 0) + 1;
    if (f.petTaps % 10 === 0 || f.petTaps === 50) { A.save('progress'); A.titleSoon(); }
  };
  ['answerWorked', 'answerKind'].forEach(function (k) {
    var orig = A[k];
    if (!orig) return;
    A[k] = function (ym, x) {
      var r = orig.apply(A, arguments);
      if (!S.ro && S.progress && x && x.date) { var f = flags(); (f.qDays || (f.qDays = {}))[x.date] = 1; A.save('progress'); }
      return r;
    };
  });

  /* ---------- バッジ（24×24。種類で枠の形、ランクで下の宝石） ---------- */
  var SHAPES = {
    round: function (g) { g.ell(11.5, 10, 9.5, 9, 'K'); },
    spike: function (g) { g.ell(11.5, 10, 8, 7.5, 'K').poly([[2, 1], [7, 3], [4, 6]], 'K').poly([[21, 1], [16, 3], [19, 6]], 'K').poly([[2, 19], [7, 17], [4, 14]], 'K').poly([[21, 19], [16, 17], [19, 14]], 'K'); },
    shield: function (g) { g.poly([[2, 1], [21, 1], [21, 11], [16, 17], [12, 19], [11, 19], [7, 17], [2, 11]], 'K'); },
    square: function (g) { g.rect(2, 1, 20, 19, 'K').erase(2, 1, 1, 1).erase(21, 1, 1, 1).erase(2, 19, 1, 1).erase(21, 19, 1, 1); },
    octa: function (g) { g.poly([[7, 1], [16, 1], [21, 6], [21, 14], [16, 19], [7, 19], [2, 14], [2, 6]], 'K'); },
    diamond: function (g) { g.poly([[11, 0], [12, 0], [22, 10], [12, 20], [11, 20], [1, 10]], 'K'); },
    sun: function (g) { g.ell(11.5, 11.5, 9, 8, 'K').rect(11, 0, 2, 3, 'K').rect(5, 1, 2, 2, 'K').rect(17, 1, 2, 2, 'K'); },
    coin: function (g) { g.poly([[5, 1], [18, 1], [21, 4], [21, 16], [18, 19], [5, 19], [2, 16], [2, 4]], 'K'); },
    drop: function (g) { g.ell(11.5, 12, 8, 7.5, 'K').poly([[11, 0], [12, 0], [18, 9], [5, 9]], 'K'); },
    book: function (g) { g.rect(2, 1, 20, 19, 'K'); },
    plain: function (g) { g.rect(2, 1, 20, 19, 'K'); }
  };
  function frameG(shape, rim) {
    var g = new G(24, 24), a, w = 24, x, y;
    (SHAPES[shape] || SHAPES.plain)(g);
    a = g.a.slice();
    function inside(px, py) { return px >= 0 && py >= 0 && px < w && py < w && a[py * w + px] !== '.'; }
    for (y = 0; y < 24; y++) for (x = 0; x < 24; x++) {
      if (a[y * w + x] === '.') continue;
      var lt = !inside(x - 1, y) || !inside(x, y - 1) || !inside(x - 2, y) || !inside(x, y - 2) || !inside(x - 1, y - 1);
      var rb = !inside(x + 1, y) || !inside(x, y + 1) || !inside(x + 2, y) || !inside(x, y + 2) || !inside(x + 1, y + 1);
      g.a[y * w + x] = lt && rb ? rim.charAt(1) : lt ? rim.charAt(0) : rb ? rim.charAt(2) : '3';
    }
    if (shape === 'book') g.rect(4, 3, 2, 15, rim.charAt(2));                 // 本の背
    return g.outline('0');
  }
  function rimOf(t) {
    var k = null; TT.kinds.forEach(function (x) { if (x.id === t.kind) k = x; });
    if (k.rim) return { shape: k.shape, rim: k.rim };
    var cd = S.data && S.data.by ? S.data.by[t.key.slice(16)] : null, c = cd && cd.colors;         // 国の称号: その国の色
    return { shape: k.shape, rim: c ? c.light[0] + c.main[0] + c.dark[0] : 'wgG' };
  }
  function badgeSpr(id, got) {
    var t = TT.by[id];
    if (!t) return null;
    var r = rimOf(t), sid = 'tb_' + id + (got ? '' : '_no') + '_' + r.rim;
    if (PX.get(sid)) return sid;
    var g = frameG(r.shape, r.rim), art = PX.get('bp_' + t.art), gem = TT.GEM[t.rank], frames = [];
    if (art) g.put(4, 2, art.frames[0]);
    if (!got) for (var i = 0; i < g.a.length; i++) if (g.a[i] !== '.') g.a[i] = '5';
    (t.rank === 'r' ? gem.split('') : [gem.charAt(0)]).forEach(function (c, i) {
      var f = g.clone(), dark = t.rank === 'r' ? c : gem.charAt(1);
      f.rect(10, 20, 3, 3, dark).px(11, 20, c).px(10, 21, c).px(11, 21, 'W');
      f.rect(9, 20, 1, 3, '0').rect(13, 20, 1, 3, '0').rect(10, 23, 3, 1, '0').rect(10, 19, 3, 1, '0');
      frames.push(f);
    });
    PX.def({ id: sid, w: 24, h: 24, foot: false, face: null, frames: frames, anims: t.rank === 'r' ? { idle: { frames: [0, 1, 2, 3, 4], ms: 500 } } : { idle: { frames: [0], ms: 500 } } });
    return sid;
  }
  A.badgeTag = function (id, k, forceGot) {
    var p = S.progress, got = forceGot != null ? forceGot : !!(p && p.titles && p.titles[id]), sid = badgeSpr(id, got), t = TT.by[id];
    if (!sid) return '';
    return PX.tag(sid, t.rank === 'r' && !A.still() ? { k: k || 1, anim: 'idle', cls: 'badge' } : { k: k || 1, frame: t.rank === 'r' ? 1 : 0, cls: 'badge' });
  };

  /* ---------- 称号の本（scr_titles） ---------- */
  function fmtDay(d) { return d ? L.fmtDate(d) : ''; }
  A.on('title', function (v) { return v.v === 'titles' ? '称号' : v.v === 'card' ? '冒険者カード' : ''; });
  function vTitles(v) {
    var p = S.progress, h = '<p class="band">称号 ' + A.titleCount() + ' / ' + TT.list.length + (v.pick ? '　カードにつける称号を選んでな' : '') + '</p>';
    TT.kinds.forEach(function (k) {
      var list = TT.list.filter(function (t) { return t.kind === k.id; }), have = list.filter(function (t) { return p.titles[t.id]; }).length;
      h += '<h3 class="thead"><span>─ ' + k.name + ' ─</span><span class="sub">' + have + '/' + list.length + '</span></h3>';
      list.forEach(function (t) {
        var got = p.titles[t.id];
        h += '<button class="trow2' + (got ? '' : ' off') + '" data-act="titleinfo" data-id="' + t.id + '">' + A.badgeTag(t.id, 1) +
          '<span class="grow">' + (got ? esc(t.name) : '？？？') + (p.wornTitle === t.id ? '<span class="tag fix">カード</span>' : '') + '</span>' +
          '<span class="sub">' + (got ? fmtDay(got) : TT.RANK[t.rank]) + '</span></button>';
      });
    });
    return h;
  }
  function sheetTitle(sh) {
    var p = S.progress, t = TT.by[sh.id], got = t && p.titles[t.id];
    if (!t) return '';
    var deco = flags().deco || [], on = deco.indexOf(t.id) >= 0;
    var h = '<div class="palbox">' + A.badgeTag(t.id, 2) + '</div><h2 class="c-gold center">' + (got ? esc(t.name) : '？？？') + '</h2><p class="sub center">' + TT.RANK[t.rank] + (got ? '　' + fmtDay(got) : '') + '</p>';
    h += got ? '<p>' + esc(t.line) + '</p>' : '<p>ヒント: ' + esc(t.hint) + '</p>';
    h += '<div class="btns one">';
    if (got) h += '<button class="btn main" data-act="titlewear" data-id="' + t.id + '"' + (p.wornTitle === t.id ? ' disabled' : '') + '>' + (p.wornTitle === t.id ? 'カードにつけてるで' : 'カードにつける') + '</button>' +
      '<button class="btn" data-act="titledeco" data-id="' + t.id + '"' + (!on && deco.length >= 3 ? ' disabled' : '') + '>' + (on ? '飾りから外す' : deco.length >= 3 ? '飾りは3つまで' : 'カードの飾りにする') + '</button>';
    return h + '<button class="btn ghost" data-act="sheetclose">とじる</button></div>';
  }

  /* ---------- 冒険者カード（scr_card。216×384ドットの縦長1枚） ---------- */
  var ORDER = ['snow', 'lamp', 'forest', 'flower', 'wind', 'water', 'star', 'sand', 'moon', 'harvest', 'castle', 'dragon'];
  function palState(id) { var e = A.member(id); return e ? e.state : 'none'; }
  function faceTag(id) { return '<canvas class="face" data-face="' + id + '" data-st="' + palState(id) + '" aria-hidden="true"></canvas>'; }
  function rec(label, val, cls) { return '<div class="rec"><span class="sub">' + label + '</span><span class="' + (cls || 'c-gold') + '">' + val + '</span></div>'; }
  function vCard() {
    var p = S.progress, n = A.numbers(), num = A.metrics(), job = L.JOBS[n.job], pet = L.PETS[n.pet], w = S.world[n.ym], f = flags();
    var hero = A.heroSpr ? A.heroSpr(n.job) : null, petS = A.petSpr ? A.petSpr(n.pet, n.xpMin) : null, pals = A.shownParty();
    var col = w && w.colors ? w.colors : { main: '5', dark: '4', light: '6' }, lap2 = w && w.lap >= 2;
    var worn = p.wornTitle && p.titles[p.wornTitle] ? TT.by[p.wornTitle] : null, deco = (f.deco || []).filter(function (id) { return p.titles[id]; });
    var h = '<div class="card card' + n.job + (lap2 ? ' lap2' : '') + '" id="card"><div class="plate">冒険者カード</div>';
    h += '<div class="scene" style="--c1:' + PX.pal[col.main] + ';--c2:' + PX.pal[col.dark] + ';--c3:' + PX.pal[col.light] + '"><div class="who">' +
      pals.map(function (id) { return A.palTag(id, { k: 1, anim: 'idle' }); }).join('') +
      (hero ? PX.tag(hero, { k: 2, anim: 'idle' }) : '') + (petS ? PX.tag(petS, { k: n.pet === 4 ? 1 : 2, anim: 'idle' }) : '') + '</div></div>';
    h += '<div class="cname"><span class="grow">' + esc(A.heroName()) + '<span class="sub">　' + job.name + '</span></span><span class="n32 c-gold">Lv' + n.lv + '</span></div>';
    h += '<button class="ctitle rank-' + (worn ? worn.rank : 'c') + '" data-act="titles" data-pick="1">' + (worn ? A.badgeTag(worn.id, 1) + '<span class="grow">' + esc(worn.name) + '</span>' : '<span class="grow sub">称号はまだ無いで</span>') + '<span class="sub">▶</span></button>';
    h += '<div class="barbox"><canvas class="pxbar" data-bar="xp" data-done="' + ((300 - n.toNext) / 300) + '" role="img" aria-label="経験値"></canvas></div><p class="sub">次のレベルまで あと' + L.fmtHM(n.toNext) + '</p>';
    h += '<div class="recs">' + rec('冒険の時間', L.fmtHM(n.xpMin)) + rec('クリアした月', num.months_cleared) +
      rec('<i class="mark sat"></i>夜のクエスト', num.night_count + '回', 'c-purple') + rec('<i class="mark ext"></i>遠征クエスト', num.exp_count + '本', 'c-blue') +
      rec('倒したボス', num.boss_total + '体') + rec('使ったポーション', num.potion_used + '本') +
      rec('称号', A.titleCount() + '/' + TT.list.length) + rec('灯のかけら', num.shard_bright + '/12') + '</div>';
    h += '<p class="cpet">' + esc(pet.name) + '<span class="sub">（' + esc(pet.form) + '）</span></p>';
    h += '<button class="cpals" data-act="partysel"><span class="row"><span class="grow">なかま ' + num.allies + '/24</span><span class="sub">▶</span></span><span class="faces">' +
      ORDER.map(function (c) { return faceTag(c + '_a'); }).join('') + ORDER.map(function (c) { return faceTag(c + '_b'); }).join('') + '</span></button>';
    h += '<button class="cdeco" data-act="titles" data-pick="1">' + (deco.length ? deco.map(function (id) { return A.badgeTag(id, 1); }).join('') : '<span class="sub">飾りバッジ（称号の本で3つまで選べる）</span>') + '</button>';
    var fd = f.firstDay;
    h += '<p class="sub cfoot">' + (fd ? '冒険を始めた日 ' + fd.slice(0, 4) + '年' + (+fd.slice(5, 7)) + '月' + (+fd.slice(8, 10)) + '日（' + L.WD[L.dow(fd)] + '）<br>' : '') +
      'いまは ' + A.monthNo(n.ym) + 'か国目' + (w ? '・' + esc(w.name) : '') + '</p></div>';
    return h;
  }
  // なかまの顔（絵の頭の所を 16×16 で切り出す。まだの仲間は影だけ、待っている仲間は影＋手紙）
  function paintFaces(el) {
    var list = el.querySelectorAll('canvas.face'), n = PX.n, d = PX.dot;
    for (var i = 0; i < list.length; i++) {
      var cv = list[i], id = cv.dataset.face, st = cv.dataset.st, s = PX.get('pal_' + id), x = cv.getContext('2d');
      cv.width = 16 * n; cv.height = 16 * n; cv.style.width = cv.style.height = (16 * d) + 'px';
      x.imageSmoothingEnabled = false; x.clearRect(0, 0, cv.width, cv.height);
      if (s) {
        var hd = s.head || [8, 2];
        x.drawImage(PX.frame('pal_' + id, 0), hd[0], hd[1], 16, 16, 0, 0, 16 * n, 16 * n);
        if (st !== 'joined') { x.globalCompositeOperation = 'source-in'; x.fillStyle = PX.pal['5']; x.fillRect(0, 0, cv.width, cv.height); x.globalCompositeOperation = 'source-over'; }
      } else { x.fillStyle = PX.pal[st === 'joined' ? '6' : '5']; x.fillRect(4 * n, 3 * n, 8 * n, 8 * n); x.fillRect(3 * n, 11 * n, 10 * n, 5 * n); }
      if (st === 'waiting') {                                                  // 手紙の小さな印（8×8）
        x.fillStyle = PX.pal['0']; x.fillRect(8 * n, 9 * n, 8 * n, 7 * n);
        x.fillStyle = PX.pal.W; x.fillRect(9 * n, 10 * n, 6 * n, 5 * n);
        x.fillStyle = PX.pal.R; x.fillRect(11 * n, 12 * n, 2 * n, 2 * n);
      }
    }
  }
  A.on('after', function (el) { var v = top(); if (v && v.v === 'card') paintFaces(document); });

  /* ---------- パーティを選ぶ（scr_party） ---------- */
  function sheetParty() {
    var p = S.progress, shown = A.shownParty(), list = (p.party || []).slice().sort(function (a, b) { return a.month < b.month ? -1 : a.month > b.month ? 1 : 0; });
    var h = '<h2 class="c-gold">パーティを選ぶ</h2><p class="sub">ホームに並ぶのは3人まで</p>';
    if (!list.length) h += '<p class="empty">まだ仲間はいないで。街で出会って、国をクリアすると加わるで</p>';
    list.forEach(function (e) {
      var c = A.pal(e.id), w = S.world[e.month], on = shown.indexOf(e.id) >= 0;
      if (!c) return;
      if (e.state === 'joined') h += '<button class="prow" data-act="partytog" data-id="' + e.id + '" aria-pressed="' + on + '">' + A.palTag(e.id, { k: 1, anim: 'idle' }) + '<span class="grow">' + esc(c.name) + '<br><span class="sub">' + esc(w ? w.name : '') + '</span></span><span class="ck2">' + (on ? '✓' : '') + '</span></button>';
      else h += '<div class="prow off">' + A.palTag(e.id, { k: 1, frame: 0, cls: 'dim' }) + '<span class="grow">' + (e.state === 'waiting' ? esc(c.name) : '？？？') + '<br><span class="sub">' + esc(w ? w.name : '') + (e.state === 'waiting' ? '' : 'で会った') + '</span></span><span class="sub">' + (e.state === 'waiting' ? '待っている' : '') + '</span></div>';
    });
    return h + '<div class="btns one"><button class="btn ghost" data-act="sheetclose">とじる</button></div>';
  }
  A.on('sheet', function (sh) { return sh.v === 'title' ? sheetTitle(sh) : sh.v === 'party' ? sheetParty() : ''; });
  A.on('view', function (v) { return v.v === 'card' ? vCard() : v.v === 'titles' ? vTitles(v) : ''; });
  A.on('foot', function (v) {
    if (v.v !== 'card') return '';
    return '<div class="btns two"><button class="btn ghost" data-act="back">とじる</button><button class="btn" data-act="titles">称号の本</button></div>';
  });
  A.openCard = function () { if (S.progress) A.push({ v: 'card' }); };

  /* ---------- 月のふりかえり（parts/titles 5章。9つの段を1ページずつ） ---------- */
  var OPEN = {
    clear: ['{国名}の灯が戻った！ {王}が城の前で手をふっている。', '影の竜はもういない。{王都}に、ひさしぶりの明かりがともった。', '{困りごと}——その悩みは、もう昔ばなし。{国名}の人たちが笑っている。'],
    miss: ['{国名}の旅は、ここでひと区切り。灯のかけらは、うっすら光っている。', '影の竜は城の奥で眠ったまま。また光らせる日がくるよ。', '{王都}の手前で月が変わった。道のりは、ちゃんと地図に残っている。']
  };
  var PETLINE = ['{ペット}、きょうもいっしょやで！', 'つぎの国、どんなとこやろな。', 'ゆっくり休んで、また歩こ。'];
  function isClear(ym) { return ((S.progress.story || {})[ym] || []).indexOf('E') >= 0; }
  function openIdx(ym) {                                                        // 同じ文が2か月続かないように
    var i = SY.hash('recap|' + ym) % 3, prev = L.addMonths(ym, -1);
    if (prev >= A.started() && isClear(prev) === isClear(ym) && openIdx(prev) === i) i = (i + 1) % 3;
    return i;
  }
  A.recapData = function (ym) {
    var p = S.progress, w = S.world[ym], c = S.comp[ym], cl = (p.flags.closed || {})[ym], t = A.targetOf(ym), slot = A.slotOf(ym);
    if (!w) return null;
    var doneMin = c ? c.doneMin : (cl ? cl.doneMin : 0), clear = isClear(ym), pts = w.map.bosses.map(function (b) { return b.hours; });
    var dead = pts.filter(function (h) { return doneMin >= Math.round(h * 60); }).length;
    var st = S.tale.story, ch = st ? st.chapters[w.countryId] : null, comp = A.pal(A.companionOf(ym)), e = comp ? A.member(comp.id) : null;
    var v = { '国名': w.name, '王': ch ? ch.defaults['王'] : '', '困りごと': w.trouble || '', '王都': w.capital, 'ペット': L.PETS[0].name };
    var first = SY.fill(OPEN[clear ? 'clear' : 'miss'][openIdx(ym)], v) + (ym === A.started() ? SY.fill('{ペット}のたまごを拾った日から、冒険が始まった。', v) : '');
    var before = L.xpMin(S.comp, A.started(), L.addMonths(ym, -1)), after = L.xpMin(S.comp, A.started(), ym);
    if (ym === A.started()) before = 0;
    var lvA = L.levelOf(before), lvB = L.levelOf(after), jobA = L.jobIdx(lvA), jobB = L.jobIdx(lvB);
    var ext = 0, leave = 0;
    if (c) c.dates.forEach(function (d) { var r = c.days[d]; if (r.leave) leave++; r.list.forEach(function (x) { if (!x.gone && !x.q && x.done && x.kind === 'ext') ext++; }); });
    var set = {}; Object.keys(S.settings).forEach(function (k) { set[k] = S.settings[k]; }); set.targetHours = t;
    var ot = c ? L.otMin(c, set) : 0, rate = A.rate ? A.rate() : null;
    var titles = Object.keys(p.titles || {}).filter(function (id) { return TT.by[id] && String(p.titles[id]).slice(0, 7) === ym; });
    var slip = null; (A.slips ? A.slips() : []).forEach(function (s) { if (s.workMonth === ym && !slip) slip = s; });
    var joinedHere = e && e.state === 'joined' && (e.joined || e.month) === ym;
    var petNow = A.numbers().pet, last;
    if (joinedHere && comp.scene && comp.scene.review) last = { who: comp.name, text: A.sayFill(comp.scene.review) };
    else last = { who: L.PETS[petNow].name, text: petNow === 0 ? '（たまごが、ころんとゆれた）' : SY.fill(PETLINE[SY.hash('pet|' + ym) % 3], { 'ペット': L.PETS[petNow].name }) };
    return { ym: ym, no: A.monthNo(ym), name: w.name, first: first, doneMin: doneMin, target: t, clear: clear, rest: Math.max(0, Math.round(t * 60) - doneMin), dragon: slot === 11, dead: dead,
      lvA: lvA, lvB: lvB, job: jobA !== jobB ? L.JOBS[jobB].name : null, satCount: c ? c.satDoneCount : 0, satMin: c ? c.satDoneMin : 0, gold: L.goldYen(ot, rate), ext: ext, extMin: c ? c.extDoneMin : 0,
      titles: titles, shard: p.shards[ym] || null, comp: comp, compState: e ? e.state : null, joinedHere: joinedHere, leave: leave, slip: slip, last: last };
  };
  A.recapPages = function (ym, auto) {
    var d = A.recapData(ym);
    if (!d) return [];
    var head = '<p class="sub">第' + d.no + '章　' + esc(d.name) + '　ふりかえり</p><p class="sub">' + A.ymText(ym) + '</p>', pages = [];
    function page(h) { pages.push({ html: '<div class="recap">' + head + h + '</div>' }); }
    page('<p class="rfirst">' + esc(d.first) + '</p>');
    page('<h2 class="c-green">今月の冒険</h2><p>働いた ' + L.fmtHM(d.doneMin) + ' ／ 目標 ' + L.fmtHM(d.target * 60) + '</p>' +
      (d.clear ? '<p class="n32 c-gold">クリア！</p>' : '<p>' + (d.dragon ? '大影竜' : '影の竜') + 'まで あと' + L.fmtHM(d.rest) + '</p>'));
    var marks = '';
    for (var i = 0; i < 6; i++) marks += '<span class="rboss' + (i < d.dead ? ' dead' : '') + '">' + (PX.get('map_boss' + (i + 1)) ? PX.tag('map_boss' + (i + 1), { k: 2, frame: 0 }) : (i + 1)) + (i < d.dead ? '<i>✓</i>' : '') + '</span>';
    page('<h2 class="c-red">倒したモンスター</h2><div class="rbosses">' + marks + '</div><p>' + d.dead + '体 倒した</p>');
    if (d.lvB > d.lvA) page('<h2>レベル</h2><p class="n32">Lv' + d.lvA + ' → Lv' + d.lvB + '<span class="sub">（＋' + (d.lvB - d.lvA) + '）</span></p>' + (d.job ? '<p class="c-gold">' + esc(d.job) + 'になった！</p>' : ''));
    if (d.satCount || d.ext) page('<h2>夜のクエストと遠征</h2>' +
      (d.satCount ? '<p class="c-purple">夜のクエスト ' + d.satCount + '回・' + L.fmtHM(d.satMin) + '</p>' + (d.gold ? '<p>ゴールド 約' + L.yen(d.gold) + '円（見込み）</p>' : '') : '') +
      (d.ext ? '<p class="c-blue">遠征クエスト ' + d.ext + '本・' + L.fmtHM(d.extMin) + '</p>' : ''));
    var got = '';
    if (d.titles.length) got += '<div class="rbadges">' + d.titles.map(function (id) { return A.badgeTag(id, 1, true); }).join('') + '</div><p>称号 ' + d.titles.length + '個</p>';
    if (d.shard) got += '<p>' + (d.dragon ? '竜灯' : '灯のかけら') + '（' + (d.shard === 'lit' ? '光っている' : 'うっすら') + '）</p>';
    if (d.comp && d.joinedHere) got += '<p>' + esc(d.comp.name) + ' が仲間になった</p>';
    else if (d.comp && d.compState === 'waiting') got += '<p>' + esc(d.comp.name) + 'は手紙を残して待っている</p>';
    if (got) page('<h2 class="c-gold">手に入れた</h2>' + got);
    if (d.leave) page('<h2>回復ポーション</h2><p>ポーションを ' + d.leave + '本 使った。しっかり休めたね</p>');
    var chest = '<h2 class="c-gold">宝箱</h2>';
    if (d.slip) { var c = A.payChecks ? A.payChecks(d.slip) : null; chest += '<p>持ち帰りの金貨（差引支給額） ' + L.yen(d.slip.net) + '円</p>' + (c ? '<p>' + (c.ng ? '給料は合ってる？ ' + c.ng + 'つズレてるで' : '給料は合ってる？ ぜんぶ合ってるで！') + '</p>' : ''); }
    else chest += '<p>この月の宝箱は ' + esc(A.payWhen ? A.payWhen(ym) : '') + ' 届くよ</p>';
    page(chest);
    page('<p class="sub">' + esc(d.last.who) + '</p><p class="bubble">' + (d.last.text.charAt(0) === '（' ? esc(d.last.text) : '「' + esc(d.last.text) + '」') + '</p>');
    pages[pages.length - 1].btn = auto ? (d.dragon ? 'エンディングへ' : '次の国へ') : 'とじる';
    return pages;
  };

  /* ---------- 押した時 ---------- */
  A.on('act', function (act, b) {
    var p = S.progress, f, id = b.dataset.id;
    switch (act) {
      case 'titles': if (p) { var v = top(); if (v && v.v === 'titles') return true; A.push({ v: 'titles', pick: b.dataset.pick === '1' }); } return true;
      case 'titleinfo': S.sheet = { v: 'title', id: id }; A.renderAll(); return true;
      case 'titlewear':
        if (p && p.titles[id] && !S.ro) { p.wornTitle = id; f = flags(); f.titleSet = true; A.save('progress'); S.sheet = null; A.toast('カードにつけたで'); A.titleSoon(); A.renderAll(); }
        return true;
      case 'titledeco':
        if (p && p.titles[id] && !S.ro) { f = flags(); var d = f.deco || (f.deco = []), i = d.indexOf(id); if (i >= 0) d.splice(i, 1); else if (d.length < 3) d.push(id); A.save('progress'); A.renderAll(); }
        return true;
      case 'partysel': S.sheet = { v: 'party' }; A.renderAll(); return true;
      case 'partytog':
        if (p && !S.ro) {
          var cur = A.shownParty(), k = cur.indexOf(id);
          if (k >= 0) cur.splice(k, 1); else if (cur.length < 3) cur.push(id); else { A.toast('3人までやで'); return true; }
          p.partyShown = cur; A.save('progress'); A.renderAll();
        }
        return true;
    }
    return false;
  });
})();
