/* 演出（parts/effects）と、音のつなぎ（parts/sound）。
   「前に見た数字 seen」と今の数字の差から場面の列を作り、1つずつ見せる。
   場面＝{ html, dur, auto, tap, steps:[[ms, fn(body, fin)]], se:[[ms, id]], bgm, items, read, seen(s), line, btn }。
   HTML に付ける時間の印: data-at（出す）data-out（消す）data-type（文字送り）data-cnt（数字）data-grow（バー）data-play（絵の動き）data-setf・data-add＋data-t。
   「動きを減らす」の時は、どの場面も最後の状態を1枚で出す（時間の印は全部その場で済ませる）。 */
(function () {
  'use strict';
  var A = window.A, S = window.S, SY = window.SY, PX = window.PX, SND = window.SND || null, TL = window.TL, WG = window.WG, TA = A.tale, esc = A.esc;
  if (!PX || !TA || !SY) return;
  function $(id) { return document.getElementById(id); }
  function q(el, sel) { return Array.prototype.slice.call(el.querySelectorAll(sel)); }
  function tag(id, o) { return PX.get(id) ? PX.tag(id, o) : ''; }
  function dd(n) { return 'calc(' + n + ' * var(--d))'; }
  function hm(h) { return L.fmtHM(Math.round(h * 60)); }
  function h4(min) { return Math.round(min / 60 * 10000) / 10000; }
  function fmt(kind, v) { return kind === 'hm' ? L.fmtHM(Math.round(v)) : kind === 'yen' ? L.yen(Math.round(v)) : String(Math.round(v)); }
  function para(html, cls, at, more) { return '<p' + (cls ? ' class="' + cls + '"' : '') + (at != null ? ' data-at="' + at + '"' : '') + (more || '') + '>' + html + '</p>'; }
  function typed(text, cls, at) { return para(esc(text), cls, at, ' data-type="30"'); }
  function h2(html, cls, at) { return '<h2 class="' + (cls || 'c-gold') + '"' + (at != null ? ' data-at="' + at + '"' : '') + '>' + html + '</h2>'; }
  function cnt(a, b, ms, f, t) { return '<span data-cnt="' + a + '|' + b + '|' + ms + '|' + f + '"' + (t != null ? ' data-t="' + t + '"' : '') + '>' + fmt(f, b) + '</span>'; }
  function ease(x) { return 1 - (1 - x) * (1 - x); }
  function dayDiff(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
  function flags() { var pr = S.progress; return pr.flags || (pr.flags = {}); }
  function heroId() { return A.heroSpr ? A.heroSpr(A.numbers().job) : null; }
  function setSpr(cv, id) { cv.dataset.spr = id; delete cv.dataset.cur; }

  /* ================= 音 ================= */
  A.se = function (id, o) { return SND ? SND.se(id === 'pet' ? 'se_pet' : id, o) : false; };
  function songOf(ym) {
    var w = S.world[ym];
    if (!w) return { id: 'bgm_home' };
    var cur = ym === A.curYm(), clear = cur ? A.numbers().boss.cur >= 6 : !!((flags().closed || {})[ym] || {}).clear, night = w.lap >= 2;
    if (w.countryId === 'dragon' && clear) return { id: 'bgm_dragon_awake', night: night };
    return { id: 'bgm_' + w.countryId, clear: clear, night: night };
  }
  var lastSong = null;
  A.music = function () {
    if (!SND) return;
    var sh = S.show, sc = sh && sh.pages[sh.i], v = A.top(), o;
    if (S.boot !== 'ready' || !S.profile || !S.progress) o = { id: 'bgm_home' };
    else if (sc && sc.bgm) o = sc.bgmDone && sc.bgm.then ? sc.bgm.then : typeof sc.bgm === 'string' ? { id: sc.bgm } : sc.bgm;
    else if (!sc && v && (v.v === 'gear' || v.v === 'gearboss')) return;               // 歯車: 前の画面の曲のまま
    else if (S.tab === 'quests') o = { id: 'bgm_home' };
    else if (S.tab === 'chest') o = { id: 'bgm_chest' };
    else if (S.tab === 'map' && S.mapTab === 'world') o = { id: 'bgm_world', night: A.lapOf(A.curYm()) >= 2 };
    else o = songOf(S.tab === 'map' && S.mapYm && S.world[S.mapYm] ? S.mapYm : A.curYm());
    var opt = { clear: o.clear, night: o.night, onEnd: o.onEnd };
    if (lastSong === 'bgm_boss' && o.id !== 'bgm_boss') opt.fadeOut = 0.8;               // ボス戦の後は 0.8 秒で元の曲へ
    lastSong = o.id;
    SND.play(o.id, opt);
  };
  A.onSetting = function (k) {
    if (SND && (k === 'bgm' || k === 'se')) { SND.set(k, !!S.settings[k]); A.music(); }
  };
  A.volHtml = function (kind) {
    if (!SND) return '';
    var st = SND.state(), v = st.vol[kind], on = !!S.settings[kind], name = kind === 'bgm' ? 'BGM' : '効果音';
    var h = '<div class="vol"><button class="btn" data-act="vol" data-k="' + kind + '" data-d="-1" aria-label="' + name + 'の音量を下げる"' + (v <= 0 ? ' disabled' : '') + '>−</button>' +
      '<span class="volnum" aria-label="' + name + 'の音量">音量 ' + v + '</span>' +
      '<button class="btn" data-act="vol" data-k="' + kind + '" data-d="1" aria-label="' + name + 'の音量を上げる"' + (v >= 10 ? ' disabled' : '') + '>＋</button></div>';
    if (on && st.blocked) h += '<p class="sub">この画面では音が出ないみたい</p>';
    return h;
  };
  if (SND) SND.onChange(function () { var v = A.top(); if (v && v.v === 'gear') A.renderAll(); });
  A.on('after', function () {
    if (!SND) return;
    if (S.boot === 'ready' || S.boot === 'start') { var st = SND.state(); if (st.bgm !== !!S.settings.bgm || st.se !== !!S.settings.se) SND.want(S.settings.bgm, S.settings.se); }
    A.music();
  });
  setInterval(function () { if (document.querySelector('.reading .bighop') && !document.hidden && !A.still()) A.se('se_chest_shake'); }, 3000);   // 宝箱の読み取り中: 3秒ごとに大きく跳ねる音

  /* ================= その月の数字と seen ================= */
  function bossKey(ym, i) { var w = S.world[ym]; return (w && w.bosses && w.bosses[i] && w.bosses[i].id) || ('boss_' + (i + 1)); }
  function monthInfo(ym) {
    var m = S.comp[ym] || A.recompute(ym), t = A.targetOf(ym), hps = L.bossHp(t, S.settings.bossRatio), st = L.bossState(hps, m.doneMin), set = {};
    Object.keys(S.settings).forEach(function (k) { set[k] = S.settings[k]; }); set.targetHours = t;
    var ot = L.otMin(m, set), rate = A.rate();
    return { ym: ym, m: m, target: t, hps: hps, left: st.left.map(h4), dead: st.dead, ids: hps.map(function (x, i) { return bossKey(ym, i); }),
      doneH: h4(m.doneMin), nightH: h4(m.satDoneMin), goldH: h4(ot), goldYen: L.goldYen(ot, rate) || 0, rate: rate };
  }
  A.monthSeen = monthInfo;
  function toMonth(s, ym) {                                                           // 見た月を進める（月ごとの数字は0から持ち直す）
    if (s.month === ym) return;
    var M = monthInfo(ym);
    s.month = ym; s.monthDoneH = 0; s.nightH = 0; s.goldH = 0; s.goldYen = 0; s.mapPosH = 0; s.episodes = []; s.bossHp = {};
    M.ids.forEach(function (id, i) { s.bossHp[id] = M.hps[i]; });
  }
  function syncTo(s, now) {                                                           // 全部を今の数字に（下げない物は大きい方）
    var lv = Math.max(s.level || 1, now.level), pet = Math.max(s.petStage || 0, now.petStage), map = s.month === now.month ? Math.min(s.mapPosH || 0, now.monthDoneH) : 0;
    Object.keys(now).forEach(function (k) { s[k] = JSON.parse(JSON.stringify(now[k])); });
    s.level = lv; s.job = L.JOBS[L.jobIdx(lv)].id; s.petStage = pet; s.mapPosH = map;
  }
  // 数字が変わるたびに呼ぶ。下がった物は演出なしで合わせる。増えた分は残して、次に見せる
  A.seenFix = function () {
    var pr = S.progress, s = pr.seen, now = A.nowSeen();
    if (!s) { pr.seen = now; return; }
    if (window.__nofx) { now.mapPosH = now.monthDoneH; pr.seen = now; return; }       // テスト用: 演出なし
    if (S.quiet) { syncTo(s, now); return; }                                          // 設定を変えた時: 演出なし
    var okShape = typeof s.month === 'string' && /^\d{4}-\d{2}$/.test(s.month) && s.month <= now.month &&
      ['monthDoneH', 'totalDoneH', 'level', 'nightH', 'goldH'].every(function (k) { return typeof s[k] === 'number' && isFinite(s[k]); }) &&
      ['episodes', 'companions', 'potionDays', 'titles'].every(function (k) { return Array.isArray(s[k]); });
    if (!okShape) { now.mapPosH = Math.min(typeof s.mapPosH === 'number' && s.month === now.month ? s.mapPosH : 0, now.monthDoneH); pr.seen = now; return; }   // 前の版の形・こわれた形: 演出なしで今に合わせる
    if (typeof s.goldYen !== 'number') s.goldYen = 0;
    if (typeof s.petStage !== 'number') s.petStage = now.petStage;
    var M = monthInfo(s.month);
    if (M.doneH < s.monthDoneH) s.monthDoneH = M.doneH;
    if (M.nightH < s.nightH) s.nightH = M.nightH;
    if (M.goldH <= s.goldH) { s.goldH = M.goldH; s.goldYen = M.goldYen; }             // 時間が増えていないのに額だけ変わった（単価が分かった等）は演出にしない
    if (!s.bossHp) s.bossHp = {};
    M.ids.forEach(function (id, i) { if (s.bossHp[id] == null || M.left[i] > s.bossHp[id]) s.bossHp[id] = M.left[i]; });
    Object.keys(s.bossHp).forEach(function (id) { if (M.ids.indexOf(id) < 0) delete s.bossHp[id]; });
    if ((s.mapPosH || 0) > s.monthDoneH) s.mapPosH = s.monthDoneH;
    if (now.totalDoneH < s.totalDoneH) s.totalDoneH = now.totalDoneH;
    s.potionDays = (s.potionDays || []).filter(function (x) { return now.potionDays.indexOf(x) >= 0; });
  };

  /* ================= 場面を動かす仕組み ================= */
  var run = null;
  function showEl() {
    var el = $('show');
    if (!el) { el = document.createElement('div'); el.id = 'show'; el.hidden = true; document.body.appendChild(el); }
    return el;
  }
  function bar(cv) { delete cv.dataset.ok; PX.mount(cv.parentNode, true); }
  function playSpr(cv, anim, fin) {
    var s = PX.get(cv.dataset.spr), a = s && s.anims[anim];
    if (!a) return;
    if ((fin || A.still()) && a.once) { cv.dataset.f = a.frames[a.frames.length - 1]; return; }
    delete cv.dataset.f; cv.dataset.anim = anim; cv.dataset.t0 = Date.now();
  }
  function stop() { if (run) { clearInterval(run.tm); clearTimeout(run.auto); run = null; } }
  // root の中の時間の印を集めて動かす。onNext＝最後の状態から「次へ」
  function play(root, sc, onNext) {
    stop();
    var r = run = { sc: sc, root: root, t0: Date.now(), ev: [], an: [], fin: false, next: onNext };
    function ev(t, fn) { r.ev.push({ t: t, fn: fn }); }
    function an(t, dur, fn) { r.an.push({ t: t, dur: Math.max(1, dur), fn: fn }); }
    function when(n) { return +(n.dataset.t || n.dataset.at || 0); }
    q(root, '[data-at]').forEach(function (n) { n.classList.add('fxpre'); ev(+n.dataset.at, function () { n.classList.remove('fxpre'); n.classList.add(n.dataset.in || 'fxin'); }); });
    q(root, '[data-out]').forEach(function (n) { ev(+n.dataset.out, function () { n.classList.add('fxgone'); }); });
    q(root, '[data-type]').forEach(function (n) {
      var full = n.textContent, sp = +n.dataset.type || 30;
      an(when(n), full.length * sp, function (x) { var k = Math.round(full.length * x); n.innerHTML = esc(full.slice(0, k)) + (k < full.length ? '<span class="hid">' + esc(full.slice(k)) + '</span>' : ''); });
    });
    q(root, '[data-cnt]').forEach(function (n) { var a = n.dataset.cnt.split('|'); an(when(n), +a[2], function (x) { n.textContent = fmt(a[3], +a[0] + (+a[1] - +a[0]) * (x >= 1 ? 1 : ease(x))); }); });
    q(root, '[data-grow]').forEach(function (n) { var a = n.dataset.grow.split('|'), from = +n.dataset.done || 0; an(when(n), +a[1], function (x) { n.dataset.done = from + (+a[0] - from) * ease(x); bar(n); }); });
    q(root, '[data-play]').forEach(function (n) { ev(when(n), function (fin) { playSpr(n, n.dataset.play, fin); }); });
    q(root, '[data-setf]').forEach(function (n) { ev(when(n), function () { n.dataset.f = n.dataset.setf; }); });
    q(root, '[data-add]').forEach(function (n) { ev(when(n), function () { n.classList.add(n.dataset.add); }); });
    (sc.steps || []).forEach(function (s) { if (s[2]) an(s[0], s[2], function (x) { s[1](root, x); }); else ev(s[0], function (fin) { s[1](root, fin); }); });
    (sc.se || []).forEach(function (s) { ev(s[0], function (fin) { if (!fin) A.se(s[1], s[2]); }); });
    r.ev.sort(function (a, b) { return a.t - b.t; });
    r.an.forEach(function (x) { x.fn(0); });
    if (SND) SND.fxBegin();
    if (A.still() || !sc.dur) { if (A.still() && sc.se && sc.se.length) A.se(sc.se[sc.se.length - 1][1]); finish(false, true); return; }
    r.tm = setInterval(tick, 33);
    tick();
  }
  function advance(r, t, fin) {
    while (r.ev.length && r.ev[0].t <= t) r.ev.shift().fn(fin);
    r.an = r.an.filter(function (x) { if (t < x.t) return true; var k = Math.min(1, (t - x.t) / x.dur); x.fn(k); return k < 1; });
  }
  function tick() {
    var r = run;
    if (!r || r.fin) return;
    if (!document.body.contains(r.root)) { stop(); return; }
    var t = Date.now() - r.t0;
    advance(r, t, false);
    if (t >= r.sc.dur) finish(false);
  }
  function finish(byTap, quiet) {
    var r = run;
    if (!r || r.fin) return;
    r.fin = true; clearInterval(r.tm);
    if (byTap && SND) SND.fxCancel();
    advance(r, Infinity, true);
    r.root.classList.add('fin');
    PX.mount(r.root);
    if (r.sc.auto && !quiet && !A.still()) r.auto = setTimeout(function () { if (run === r && r.next) r.next(); }, 1200);
  }
  function press(isButton) {                                                           // タップ＝最後の状態へ。もう1回＝次へ
    var r = run;
    if (!r) return;
    if (!r.fin) { finish(true); return; }
    if ((isButton || r.sc.tap) && r.next) r.next();
  }

  /* ---------- 「起きたこと」の列（#show） ---------- */
  function render() {
    stop();
    var el = showEl(), sh = S.show;
    if (!sh) { el.hidden = true; el.innerHTML = ''; A.music(); return; }
    var sc = sh.pages[sh.i], last = sh.i === sh.pages.length - 1;
    el.hidden = false;
    el.innerHTML = '<div class="showbox' + (sc.cls ? ' ' + sc.cls : '') + '" data-act="showtap">' + (sh.head && !sc.nohead ? '<p class="showhead">' + esc(sh.head) + '</p>' : '') +
      (!last && sh.skip ? '<button class="btn ghost skip" data-act="showskip">まとめて ≫</button>' : '') +
      '<div class="showbody' + (sc.turn ? ' turn' : '') + '"><div class="scn">' + sc.html + '</div></div><div class="btns one"><button class="btn main" data-act="shownext">' + (sc.btn || (last ? 'とじる' : 'つぎへ')) + '</button></div></div>';
    el.querySelector('.showbody').scrollTop = 0;
    PX.mount(el);
    A.music();
    if (sc.turn && !A.still()) A.se('se_page');
    play(el.querySelector('.showbox'), sc, next);
  }
  function consume(sc) {
    var pr = S.progress, f = pr && pr.flags;
    if (!f || S.ro || sc.used) return;
    sc.used = true;
    (sc.read || []).forEach(function (r) { if (!TA.isRead(r[0], r[1])) TA.readList(r[0]).push(r[1]); });
    if (sc.items && sc.items.length && f.pending) f.pending = f.pending.filter(function (e) { return sc.items.indexOf(e) < 0; });
    if (sc.seen && pr.seen) sc.seen(pr.seen);
    if (sc.head && S.show) S.show.head = sc.head;
    A.save('progress');
  }
  function next() {
    var sh = S.show;
    if (!sh) return;
    consume(sh.pages[sh.i]);
    if (sh.i >= sh.pages.length - 1) end(); else { sh.i++; render(); }
  }
  function end() {
    var home = S.show && S.show.home;
    stop(); S.show = null; render(); S.newStory = A.unread() > 0;
    if (home && S.tab !== 'home') { S.tab = 'home'; try { localStorage.setItem('tomori-tab', 'home'); } catch (e) {} }   // 「今回のまとめ」を閉じたらホームの1画面目
    if (A.titleSoon) A.titleSoon();
    A.renderAll();
    if (home) { var m = $('main'); if (m) m.scrollTop = 0; try { window.scrollTo(0, 0); } catch (e2) {} }
    setTimeout(A.showStart, 0);
  }
  A.showPages = function (pages, skip) {
    if (!pages || !pages.length) return;
    pages.forEach(function (pg) { if (/^<div class="recap"/.test(pg.html)) { pg.tap = true; pg.turn = true; pg.bgm = 'bgm_review'; } });
    S.show = { pages: pages, i: 0, skip: !!skip }; render();
  };
  A.showStart = function () {
    var pr = S.progress, f = pr && pr.flags;
    if (S.gate || S.show || S.walk || S.opening || S.ro || S.boot !== 'ready' || !f || !pr.seen || A.top() || S.sheet) return;
    if (window.__nofx) { if (f.pending && f.pending.length) { f.pending = []; A.save('progress'); } return; }
    var D = S.tale;
    if (D.state !== 'ready') { if (D.state !== 'error') A.loadTale(); return; }
    if (!TA.months()) return;                                                        // 地図がまだ（できたらまた呼ばれる）
    var pages = build();
    S.welcomed = true;                                                                 // 「おかえり」は開いた時の1回だけ
    if (!pages.length) return;
    S.show = { pages: pages, i: 0, skip: true, home: !followUp }; render();
  };
  A.on('after', function () { if (!S.show && S.boot === 'ready' && !A.top() && S.progress && S.progress.seen) setTimeout(A.showStart, 0); });
  A.on('act', function (act, b) {
    var sh = S.show;
    switch (act) {
      case 'showtap': case 'shownext': if (sh) press(act === 'shownext'); return true;
      case 'showskip':
        if (!sh) return true;
        stop(); if (SND) SND.fxCancel();
        while (sh.i < sh.pages.length - 1) { consume(sh.pages[sh.i]); sh.i++; }
        render();
        return true;
      case 'townnext': press(true); return true;
      case 'vol': if (SND) { SND.vol(b.dataset.k, SND.vol(b.dataset.k) + (+b.dataset.d)); A.renderAll(); if (b.dataset.k === 'se') A.se('se_save'); } return true;
    }
    return false;
  });

  /* ================= 場面を作る ================= */
  function scene(o) { o.auto = o.auto !== false && !!o.dur; if (o.tap == null) o.tap = o.auto; return o; }
  function page(pg, o) { if (!pg) return null; pg.auto = false; pg.tap = false; pg.keep = true; Object.keys(o || {}).forEach(function (k) { pg[k] = o[k]; }); return pg; }
  function stage(inner, h, cls) { return '<div class="stage' + (cls ? ' ' + cls : '') + '" style="height:' + dd(h) + '">' + inner + '</div>'; }
  function at(x, y, html, cls, more) { return '<i class="sp' + (cls ? ' ' + cls : '') + '" style="left:' + dd(x) + ';bottom:' + dd(y) + '"' + (more || '') + '>' + html + '</i>'; }
  var SW = 192;                                                                        // 舞台の幅（ドット）

  // おかえり
  function welcomeScene() {
    var prev = S.prevOpen ? T.isoToWall(S.prevOpen) : null;
    if (!prev) return null;
    var days = Math.max(0, dayDiff(prev.slice(0, 10), A.today())), n = 0, min = 0, sat = 0;
    Object.keys(S.comp).forEach(function (ym) {
      var c = S.comp[ym];
      (c.dates || []).forEach(function (dt) { c.days[dt].list.forEach(function (x) { if (!x.gone && !x.q && x.done && L.isWork(x.kind) && x.e > prev) { n++; min += x.min || 0; if (x.kind === 'night' && L.dow(x.date) === 6) sat++; } }); });
    });
    var h = '<div class="win welcome">' + h2('おかえり！') + (days ? typed('前回から ' + days + '日', '', 300) : '') +
      (n ? typed('クエスト ' + n + '本 クリア（' + L.fmtHM(min) + '）', '', 600) : '') + (sat ? typed('夜のクエスト ' + sat + '本', 'c-purple', 900) : '') + '</div>';
    return scene({ id: 'welcome', html: h, dur: 1500, se: [[0, 'se_open']], head: 'おかえり！', nohead: true, free: true });
  }
  // 経験値（今月の冒険バーと経験値バー）
  function xpScene(M, h0, x0, x1, deadOld) {
    var T60 = M.target * 60, tgt = L.fmtHM(T60), a = h0 * 60, b = M.doneH * 60, pts = L.bossPoints(M.hps), over = b >= T60;
    var lv0 = L.levelOf(x0 * 60), lv1 = L.levelOf(x1 * 60), k = lv1 - lv0, xd = Math.min(1400, 800 + 200 * k);
    var h = h2('今月の冒険（' + tgt + '）', 'c-green') + '<p><span class="n32 c-green">' + cnt(a, b, 1000, 'hm', 0) + '</span> / ' + tgt + '</p>' +
      '<div class="barbox"><canvas class="pxbar" data-bar="adv" data-done="' + Math.min(1, a / T60) + '" data-grow="' + Math.min(1, b / T60) + '|1000" data-t="0" data-ticks="' +
      pts.map(function (x) { return Math.min(1, x * 60 / T60); }).join(',') + '" data-dead="' + deadOld + '"></canvas></div>' +
      para('経験値', 'sub') + '<div class="barbox"><canvas class="pxbar xpbar" data-bar="xp" data-done="' + ((x0 * 60 % 300) / 300) + '"></canvas></div>' +
      para(b - T60 >= 1 ? 'おかわり ＋' + L.fmtHM(b - T60) : over ? '目標に とどいた！' : tgt + 'まで あと' + L.fmtHM(T60 - b), over ? 'c-gold' : '', 1200);
    return scene({ id: 'xp', html: h, dur: 1400, se: [[0, 'se_bar', { dur: 1 }]],
      steps: [[200, function (root, x) { var cv = root.querySelector('.xpbar'), v = (x0 + (x1 - x0) * ease(x)) * 60; cv.dataset.done = x >= 1 ? ((x1 * 60 % 300) / 300) : ((v % 300) / 300); bar(cv); }, xd]],
      line: '今月の冒険 ＋' + hm(M.doneH - h0) });
  }
  // ボス戦の舞台（ダメージ・撃破・国クリアの前半で使う）
  function bossSpr(ym, i) { return PX.get('boss_' + A.bossId(ym, i)); }
  function bossTag(ym, i, o) { var w = S.world[ym]; if (w && w.lap >= 2 && TL) o.swap = TL.NIGHT; return tag('boss_' + A.bossId(ym, i), o); }
  function phase(r) { return r > 2 / 3 ? 0 : r > 1 / 3 ? 1 : 2; }
  function mist(cv, w, h, cut) {                                                       // 影のもや（紫の粒）。cut＝下から消えた割合
    var n = PX.n, c, i;
    cv.width = w * n; cv.height = h * n; cv.style.width = (w * PX.dot) + 'px'; cv.style.height = (h * PX.dot) + 'px';
    c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); c.fillStyle = PX.pal.v;
    for (i = 0; i < 44; i++) {
      var an = i * 2.399, rf = 0.78 + ((i * 37) % 23) / 100, x = Math.round(w / 2 + Math.cos(an) * (w / 2 - 2) * rf), y = Math.round(h / 2 + Math.sin(an) * (h / 2 - 2) * rf);
      if (y < h * (1 - cut)) c.fillRect(x * n, y * n, 2 * n, 2 * n);
    }
  }
  function fight(ym, i, o, nw, opt) {
    opt = opt || {};
    var M = monthInfo(ym), spr = bossSpr(ym, i), great = !!spr && spr.w > 64, k = great ? 1 : 2, bw = (spr ? spr.w : 32) * k, bh = (spr ? spr.h : 32) * k, hw = 32 * k;
    var full = M.hps[i] || 1, first = o >= full - 1e-6, dead = nw <= 1e-6, name = A.bossName(ym, i), info = (window.BOSS || {})[A.bossId(ym, i)] || {}, hero = heroId();
    var H = Math.max(bh, hw) + 10, bx = SW - bw, hx = Math.max(0, bx - hw + 8 * k), ph0 = great ? phase(o / full) : 0, ph1 = great ? phase(nw / full) : 0, pa = ['idle', 'idle2', 'idle3'];
    var st = '';
    st += at(bx, 0, bossTag(ym, i, { k: k, anim: pa[ph0] }) + '<canvas class="mistcv"></canvas>', 'fboss' + (first ? ' rise' : ''));
    if (hero) st += at(hx, 0, PX.tag(hero, { k: k, anim: 'idle' }), 'fhero');
    st += at(bx + bw / 2 - 16 * k, bh / 2 - 16 * k, tag('spr_slash', { k: k, frame: 0 }), 'fslash', ' data-at="600" data-out="840" data-in="on"');
    if (dead) st += at(bx + bw / 2 - 4 * k, 0, tag('map_mark_done', { k: k, anim: 'idle' }), 'fflag', ' data-at="1800" data-in="on"');
    var h = '';                                                                        // 初めて会う時のひとことは舞台の上に出す（消えても下の行が動かない）
    if (first) h += h2(esc(name) + ' が あらわれた！', 'c-red msg', 0).replace('<h2', '<h2 data-out="1100"') + (info.meet ? para('「' + esc(info.meet) + '」', 'bubble msg', 150, ' data-out="1100"') : '');
    h += stage(st, H, 'fightst') + para(esc(name), 'bname') +
      '<div class="barbox hpbox"><canvas class="pxbar" data-bar="hp" data-done="' + (o / full) + '" data-grow="' + (nw / full) + '|600" data-t="1000"></canvas></div>';
    h += para(hm(o - nw) + ' のダメージ！', 'c-red dmg', 800);
    if (!dead) h += para('のこり <span class="c-red">' + hm(nw) + '</span> / ' + hm(full), '', 1000);
    var steps = [], se = [], flashes = opt.flashes || 1, j;
    function bcv(root) { return root.querySelector('.fboss canvas.px'); }
    function hcv(root) { return root.querySelector('.fhero canvas.px'); }
    function setF(root, f) { var c = bcv(root); if (!c) return; if (f == null) delete c.dataset.f; else c.dataset.f = f; }
    if (first) se.push([0, 'se_boss']);
    se.push([600, 'se_hit']);
    steps.push([600, function (root, fin) { var c = hcv(root), s = root.querySelector('.fslash canvas'); if (c && !fin) { playSpr(c, 'attack'); root.querySelector('.fhero').classList.add('lunge'); } if (s && !fin) playSpr(s, 'cut'); }]);
    steps.push([800, function (root, fin) { if (!fin) { setF(root, 2); root.querySelector('.fboss').classList.add('shakex'); } }]);
    steps.push([880, function (root) { setF(root, null); }]);
    steps.push([960, function (root, fin) { if (!fin) setF(root, 2); }]);
    steps.push([1040, function (root) { setF(root, null); var c = hcv(root); if (c) { delete c.dataset.f; c.dataset.anim = 'idle'; } }]);
    var dur = 1800;
    if (great && ph1 !== ph0 && !dead) {                                               // 大ボス: HPが3分の2・3分の1を切ったら姿が変わる
      h += '<i class="flash" data-at="1500" data-out="1580" data-in="on"></i>' + ((info.phase || [])[ph1 - 1] ? typed('「' + info.phase[ph1 - 1] + '」', 'bubble', 1600) : '');
      steps.push([1580, function (root) { var c = bcv(root); if (c) { delete c.dataset.f; c.dataset.anim = pa[ph1]; } }]);
      se.push([1500, 'se_boss']); dur = 2800;
    }
    if (dead) {
      for (j = 0; j < flashes; j++) h += '<i class="flash" data-at="' + (1000 + j * 160) + '" data-out="' + (1080 + j * 160) + '" data-in="on"></i>';
      se.push([1000, 'se_defeat']);
      [1100, 1260, 1420].forEach(function (t) { steps.push([t, function (root) { setF(root, 3); }]); steps.push([t + 80, function (root, fin) { if (!fin && t < 1400) setF(root, 0); }]); });
      steps.push([1100, function (root, x) { var c = root.querySelector('.mistcv'); if (c) mist(c, bw, bh, x >= 1 ? 1 : Math.floor(x * 6) / 6); }, 600]);
      steps.push([1800, function (root, fin) { var c = hcv(root); if (c) { delete c.dataset.f; c.dataset.anim = 'victory'; } }]);
      h += h2(esc(name) + ' を たおした！', 'c-gold', 1100) + (info.defeat ? typed(info.defeat, 'bubble', 1300) : '');
      dur = 2200;
    }
    return { html: h, steps: steps, se: se, dur: dur, name: name, dead: dead, hp: nw };
  }
  function hitScene(ym, i, o, nw) {
    var f = fight(ym, i, o, nw), id = bossKey(ym, i);
    return scene({ id: 'hit', html: f.html, steps: f.steps, se: f.se, dur: f.dur, bgm: 'bgm_boss', seen: function (s) { toMonth(s, ym); s.bossHp[id] = nw; }, line: esc(f.name) + ' に ' + hm(o - nw) + 'のダメージ' });
  }
  function opened(ym, eps, t) {                                                        // 「物語『○○』がひらいた」の札
    if (!eps.length) return '';
    return para(eps.length === 1 ? '物語『' + esc(TA.epTitle(ym, eps[0].id)) + '』がひらいた' : '物語が ' + eps.length + '話 ひらいた', 'sub', t);
  }
  function defeatScene(ym, i, o, eps) {
    var f = fight(ym, i, o, 0), id = bossKey(ym, i);
    f.se.push([1800, 'se_page']);
    return scene({ id: 'defeat', html: f.html + opened(ym, eps, 1800), steps: f.steps, se: f.se, dur: f.dur, bgm: 'bgm_boss', items: eps,
      seen: function (s) { toMonth(s, ym); s.bossHp[id] = 0; }, line: esc(f.name) + ' を たおした' });
  }
  function multiScene(ym, list, eps) {                                                  // 連続撃破（1体600ms）
    var hero = heroId(), n = list.length, st = '', steps = [], se = [], names = list.map(function (x) { return A.bossName(ym, x.i); }), H = 138;
    list.forEach(function (x, j) {
      var spr = bossSpr(ym, x.i), k = spr && spr.w > 64 ? 1 : 2, bw = (spr ? spr.w : 32) * k, t0 = j * 600, lastOne = j === n - 1;
      st += at(SW - bw, 0, bossTag(ym, x.i, { k: k, anim: 'idle' }), 'fboss b' + j, ' data-at="' + t0 + '" data-in="on"' + (lastOne ? '' : ' data-out="' + (t0 + 600) + '"'));
      steps.push([t0 + 250, function (root) { var c = root.querySelector('.b' + j + ' canvas'); if (c) c.dataset.f = 3; }]);
      steps.push([t0, function (root) { root.querySelector('.mname').textContent = names[j]; }]);
      se.push([t0 + 250, 'se_defeat']);
    });
    if (hero) st += at(12, 0, PX.tag(hero, { k: 2, anim: 'idle' }), 'fhero');
    for (var j = 0; j < n; j++) st += '<i class="flash" data-at="' + (j * 600 + 250) + '" data-out="' + (j * 600 + 330) + '" data-in="on"></i>' +
      at(SW - 96, 24, tag('spr_slash', { k: 2, frame: 0 }), 'fslash s' + j, ' data-at="' + (j * 600 + 150) + '" data-out="' + (j * 600 + 400) + '" data-in="on"');
    list.forEach(function (x, j) { steps.push([j * 600 + 150, function (root, fin) { var c = root.querySelector('.s' + j + ' canvas'), hc = root.querySelector('.fhero canvas'); if (!fin && c) playSpr(c, 'cut'); if (!fin && hc) playSpr(hc, 'attack'); }]); });
    steps.push([n * 600, function (root) { var hc = root.querySelector('.fhero canvas'); if (hc) { delete hc.dataset.f; hc.dataset.anim = 'victory'; } root.querySelector('.mname').textContent = names.join('・'); }]);
    var h = stage(st, H, 'fightst') + para('', 'bname mname') + h2('連続撃破！ ' + n + '体 たおした！', 'c-gold', n * 600) + opened(ym, eps, n * 600);
    var ids = list.map(function (x) { return bossKey(ym, x.i); });
    return scene({ id: 'multi', html: h, steps: steps, se: se, dur: n * 600 + 1000, bgm: 'bgm_boss', items: eps, seen: function (s) { toMonth(s, ym); ids.forEach(function (id) { s.bossHp[id] = 0; }); }, line: 'ボスを ' + n + '体 たおした' });
  }
  // 紙ふぶき（1ドットの粒を40個）
  function confetti(cv, x) {
    var n = PX.n, w = Math.floor(cv.parentNode.clientWidth / PX.dot), h = Math.floor(cv.parentNode.clientHeight / PX.dot), c, i, fr = Math.floor(x * 25);
    if (cv.width !== w * n) { cv.width = w * n; cv.height = h * n; cv.style.width = (w * PX.dot) + 'px'; cv.style.height = (h * PX.dot) + 'px'; }
    c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height);
    if (x <= 0 || x >= 1) return;
    for (i = 0; i < 40; i++) { c.fillStyle = PX.pal['YVW'.charAt(i % 3)]; c.fillRect(((i * 53 + 7) % w) * n, (((i * 29) % h) + fr * (1 + i % 3) * 2) % h * n, n, n); }
  }
  // 国クリア（E）。o＝6体目の前のHP（無ければ戦いの場面は省く）
  function clearScene(ym, e, o, eps) {
    var w = S.world[ym], dragon = A.slotOf(ym) === 11, M = monthInfo(ym), f = o != null ? fight(ym, 5, o, 0, { flashes: 3 }) : null, T0 = f ? 1800 : 0, id6 = bossKey(ym, 5);
    var line = TA.rulerLine(ym), rid = w.countryId + (w.countryId === 'castle' ? '_ruler_a_king' : '_ruler_a'), steps = f ? f.steps.slice() : [], se = f ? f.se.slice() : [];
    var h = f ? '<div class="part1">' + f.html + '</div>' : '';
    h += '<div class="part2' + (f ? ' fxoff' : '') + '">' + (e.late ? para('あとから届いた！', 'c-green', T0) : '') + para(esc(A.bossName(ym, 5)) + ' を たおした！', '', T0);
    h += stage(at(SW / 2 - 16, 4, tag('spr_shard', { k: 2, anim: 'spin' }), 'shard', ' data-at="' + T0 + '" data-in="dropin"'), 44) + h2((dragon ? '竜灯' : '灯のかけら') + ' を とりもどした！', 'c-gold', T0 + 200);
    h += dragon ? stage(at(SW / 2 - 32, 0, tag('spr_old_dragon', { k: 1, frame: 0 }), '', ' data-at="' + (T0 + 1200) + '"'), 68)
      : stage(at(SW / 2 - 16, 0, tag('map_capital', { k: 2, anim: 'idle' }), '', ' data-at="' + (T0 + 1200) + '"') + at(SW / 2 + 12, 26, tag('map_flag_week', { k: 2, anim: 'idle' }), '', ' data-at="' + (T0 + 1400) + '" data-in="flagup"'), 52);
    h += h2(esc(w.name) + ' クリア！', 'c-white', T0 + 1200);
    if (line) h += '<div class="trow say" data-at="' + (T0 + 2000) + '">' + tag(rid, { k: 2, anim: 'idle' }) + '<p class="bubble" data-type="30" data-t="' + (T0 + 2000) + '">' + esc(line) + '</p></div>';
    h += para('今月 ' + hm(M.doneH) + ' たっせい！', 'c-green', T0 + 3000) + para('物語『' + esc(TA.epTitle(ym, 'E')) + '』がひらいた', 'sub', T0 + 3000) + '</div><canvas class="confetti"></canvas>';
    if (f) steps.push([T0, function (root) { root.querySelector('.part1').classList.add('fxoff'); root.querySelector('.part2').classList.remove('fxoff'); PX.mount(root); }]);
    ['2', '3', '4'].forEach(function (k, j) { steps.push([T0 + j * 200, function (root, fin) { root.style.background = PX.pal[fin ? '4' : k]; }]); });
    if (dragon) steps.push([T0 + 1600, function (root, fin) { var c = root.querySelector('canvas[data-spr="spr_old_dragon"]'); if (c) playSpr(c, 'wake', fin); }]);
    steps.push([T0 + 3000, function (root, x) { var c = root.querySelector('.confetti'); if (c) confetti(c, x); }, 1700]);
    se.push([T0, 'jg_clear']);
    var sc = scene({ id: 'clear', html: h, steps: steps, se: se, dur: T0 + 4700, bgm: f ? 'bgm_boss' : null, items: [e].concat(eps || []),
      seen: function (s) { toMonth(s, ym); s.bossHp[id6] = 0; }, line: esc(w.name) + ' クリア！' });
    if (f) steps.push([T0, function () { sc.bgm = null; A.music(); }]);
    return sc;
  }
  // 仲間が加わる・おいつく
  function joinScene(e, re) {
    var c = A.pal(e.id), hero = heroId();
    if (!c) return null;
    var st = (hero ? at(SW / 2 - 60, 0, PX.tag(hero, { k: 2, anim: 'idle' })) : '') + at(SW / 2 + 4, 0, A.palTag(e.id, { k: 2, anim: 'idle' }), 'pal walkin');
    var h = stage(st, 70) + h2(re ? '手紙をくれた ' + esc(c.name) + ' が<br>おいついた！' : esc(SY.strip(c.title)) + 'の ' + esc(c.name) + ' が<br>仲間になった！', 'c-gold', 1200) +
      typed('「' + A.sayFill(re ? c.rejoin || '' : c.join || '') + '」', 'bubble', 2000);
    var w = re ? S.world[e.ym] : null;
    if (w) h += '<div class="trow say" data-at="2600">' + tag('spr_shard', { k: 1, anim: 'spin' }) + '<p class="c-gold">' + esc(w.name) + 'の灯のかけらが光った</p></div>';
    if (re && e.mem && e.mem.length) h += para('あの国の思い出が ' + e.mem.length + '話 ひらいた', 'sub', 2600);
    h += para(TA.joined().length > 3 ? '冒険者カードに入った' : 'ホームの仲間の列に ならんだ', 'sub', 3000);
    return scene({ id: 'join', html: h, dur: 3500, se: [[0, 'se_step'], [330, 'se_step'], [660, 'se_step'], [1200, 'jg_join']], items: [e],
      steps: [[1000, function (root, fin) { var p = root.querySelector('.pal'); p.classList.remove('walkin'); if (!fin) p.classList.add('hop1'); var cv = p.querySelector('canvas'); if (cv && PX.get(cv.dataset.spr) && PX.get(cv.dataset.spr).anims.joy) cv.dataset.anim = 'joy'; }]],
      line: esc(c.name) + (re ? ' が おいついた' : ' が 仲間になった') });
  }
  // 手紙（L）
  function letterScene(ym, e) {
    var ep = A.episode(ym, 'L'), nx = TA.nextCountry(ym);
    if (!ep) return null;
    var t = 700, h = stage(at(SW / 2 - 32, 0, tag('spr_letter', { k: 2, frame: 0 }), '', ' data-in="on"'), 68, 'letterst') +
      '<article class="paper" data-at="700">' + '<p class="psub">' + (nx ? esc(nx.name) + 'からの手紙' : '手紙') + '</p>' + (ep.title ? '<h2>' + esc(ep.title) + '</h2>' : '');
    ep.paras.forEach(function (x) { h += '<p data-type="30" data-t="' + t + '">' + esc(x) + '</p>'; t += x.length * 30 + 200; });
    h += '</article>';
    return scene({ id: 'letter', html: h, dur: t, auto: false, tap: false, keep: true, btn: '次の国へ', read: [[ym, 'L']], items: [e], se: [[400, 'se_page']],
      steps: [[0, function (root, fin) { var c = root.querySelector('.letterst canvas'); if (c) playSpr(c, 'open', fin); }], [700, function (root) { root.querySelector('.letterst').classList.add('fxoff'); }]], line: '次の国から手紙が届いた' });
  }
  // レベルアップ
  function levelScene(a, b) {
    var hero = heroId(), k = b - a, ms = Math.min(1500, 120 * k), n = A.numbers();
    var st = at(SW / 2 - 48, 0, tag('spr_lvup', { k: 2, frame: 0 }), 'pillar') + (hero ? at(SW / 2 - 32, 0, PX.tag(hero, { k: 2, anim: 'idle' })) : '');
    var letters = 'LEVEL UP!'.split('').map(function (c, i) { return '<b style="animation-delay:' + (i * 50) + 'ms">' + (c === ' ' ? '&nbsp;' : c) + '</b>'; }).join('');
    var h = stage(st, 100) + '<h2 class="c-gold lvtxt" data-at="300" data-in="on">' + letters + '</h2>' +
      '<p class="n32 c-gold" data-at="800">Lv' + a + ' → Lv' + cnt(a, b, ms, 'n', 800) + '</p>' + para('次のレベルまで あと' + L.fmtHM(n.toNext), 'sub', 800 + ms + 200);
    return scene({ id: 'level', html: h, dur: Math.min(3500, 2000 + 120 * k), se: [[0, 'se_levelup']],
      steps: [[0, function (root, fin) { var c = root.querySelector('.pillar canvas'); if (c) { playSpr(c, 'rise', fin); } }], [700, function (root) { root.querySelector('.pillar').classList.add('fxgone'); }]],
      seen: function (s) { s.level = Math.max(s.level || 1, b); }, line: 'Lv' + a + ' → Lv' + b });
  }
  // 姿が入れ替わる（職業・ペット進化で使う）: 白い影のまま前の姿と新しい姿を4回
  function morph(sel, a, b, t0) {
    var out = [], ts = [0, 300, 500, 620, 700];
    ts.forEach(function (t, j) { out.push([t0 + t, function (root) { var c = root.querySelector(sel + ' canvas'); if (c) setSpr(c, j % 2 ? a : b); }]); });
    return out;
  }
  function sparks(x, y, t) { return [[-14, 30], [40, 44], [58, 10]].map(function (o, j) { return at(x + o[0], y + o[1], tag('spr_spark', { k: 2, anim: 'idle' }), '', ' data-at="' + (t + j * 80) + '" data-in="on"'); }).join(''); }
  function jobScene(a, b) {
    var ja = L.JOBS[a], jb = L.JOBS[b], ia = 'hero_' + ja.id, ib = 'hero_' + jb.id;
    if (!PX.get(ia) || !PX.get(ib)) return null;
    var st = at(SW / 2 - 32, 0, PX.tag(ia, { k: 2, anim: 'idle' }), 'mf sil') + sparks(SW / 2 - 32, 0, 2000) + '<i class="flash" data-at="2000" data-out="2100" data-in="on"></i>';
    var h = stage(st, 76) + para('おや…？', '', 0, ' data-out="2000"') + h2(esc(A.heroName()) + ' は<br>' + jb.name + ' になった！', 'c-gold', 2000);
    var steps = morph('.mf', ia, ib, 800);
    steps.push([2000, function (root) { var m = root.querySelector('.mf'); m.classList.remove('sil'); var c = m.querySelector('canvas'); setSpr(c, ib); c.dataset.anim = 'victory'; }]);
    return scene({ id: 'job', html: h, dur: 2800, steps: steps, se: [[800, 'se_evolve'], [2000, 'jg_join']], seen: function (s) { s.level = Math.max(s.level || 1, jb.lv); s.job = jb.id; }, line: jb.name + ' になった' });
  }
  function petScene(a, b) {
    var pa = L.PETS[a], pb = L.PETS[b], ia = A.petSpr(a, 0), ib = A.petSpr(b, 1e9), egg = a === 0;
    if (!ia || !ib) return null;
    var sa = PX.get(ia), sb = PX.get(ib), k = sb.w > 32 ? 1 : 2, x = SW / 2 - sb.w * k / 2;
    var st = at(SW / 2 - sa.w * k / 2, 0, PX.tag(ia, { k: k, anim: 'idle' }), 'mf hop2') + (egg ? at(SW / 2 - 16, 0, tag('spr_egg_crack', { k: 2, frame: 0 }), 'crack', ' data-at="1000" data-in="on" data-out="2200"') : '') +
      sparks(x, 0, 2400) + '<i class="flash" data-at="2200" data-out="2320" data-in="on"></i>';
    var h = stage(st, Math.max(sa.h, sb.h) * k + 14) + para('おや？ ' + pa.name + ' の ようすが…', '', 0, ' data-out="2400"') +
      h2(pa.name + ' は<br>' + pb.form + '『' + pb.name + '』に なった！', 'c-gold', 2400) + (A.petVoice ? para('「' + esc(A.petVoice(b)) + '」', 'bubble', 3200) : '');
    var steps = [];
    if (egg) [1300, 1600].forEach(function (t, j) { steps.push([t, function (root) { var c = root.querySelector('.crack canvas'); if (c) c.dataset.f = j + 1; }]); });
    else { steps.push([1000, function (root) { root.querySelector('.mf').classList.add('sil'); }]); steps = steps.concat(morph('.mf', ia, ib, 1000)); }
    steps.push([2200, function (root) { var m = root.querySelector('.mf'); m.classList.remove('sil'); m.classList.remove('hop2'); m.style.left = dd(x); var c = m.querySelector('canvas'); setSpr(c, ib); c.dataset.anim = 'idle'; }]);
    return scene({ id: 'pet', html: h, dur: 3600, steps: steps, se: [[1000, 'se_evolve'], [2400, 'jg_join']], seen: function (s) { s.petStage = Math.max(s.petStage || 0, b); }, line: pb.form + '『' + pb.name + '』に なった' });
  }
  // コイン
  function coinScene(ym, yen, hours, M) {
    var known = M.rate != null, st = '', i;
    for (i = 0; i < 12; i++) st += '<i class="sp coin" style="left:' + dd(SW / 2 - 8) + ';bottom:' + dd(30) + ';--cx:' + ((i - 5.5) * 13) + ';--cy:' + (34 + (i * 7) % 22) + ';animation-delay:' + (i * 40) + 'ms">' + tag('spr_coin', { k: 2, anim: 'spin' }) + '</i>';
    st += at(SW / 2 - 16, 0, tag('ic_bag', { k: 2 }), 'bag', ' data-add="pop" data-t="1600"');
    var h = stage(st, 96);
    if (known) h += para('夜のクエストの報酬', '', 600) + '<p class="n32 c-gold" data-at="600">約' + cnt(0, yen, 800, 'yen', 600) + '円 ゲット！</p>' +
      para('ゴールドの袋 約' + L.yen(M.goldYen) + '円（' + esc(A.payWhen ? A.payWhen(ym) : '') + '）', 'sub', 1600);
    else h += h2('夜のクエスト ' + hm(hours) + ' たまった！', 'c-purple', 600) + para('宝箱を開けると 約何円か分かるよ', 'sub', 1600);
    return scene({ id: 'coin', html: h, dur: 2400, se: [0, 120, 240, 500, 620, 740, 860].map(function (t) { return [t, 'se_coin']; }),
      line: known ? '夜のクエスト 約' + L.yen(yen) + '円' : '夜のクエスト ' + hm(hours) });
  }
  // 回復ポーション
  function potionScene(n, days) {
    var pot = A.potion ? A.potion() : null;
    var st = at(SW / 2 - 16, 50, tag('ic_potion', { k: 2 }), 'turnin') + at(SW / 2 - 24, 0, tag('spr_inn', { k: 1, frame: 0 }), 'inn', ' data-at="800"') +
      '<i class="sp zzz" style="left:' + dd(SW / 2 + 28) + ';bottom:' + dd(34) + '" data-at="900" data-out="1800">Zzz</i>' + at(SW / 2 + 22, 36, tag('spr_spark', { k: 2, anim: 'idle' }), '', ' data-at="1800" data-in="on"');
    var h = stage(st, 86) + para('回復ポーションを ' + n + '本 つかった', '', 0) + para('冒険者は 宿でぐっすり休んだ', '', 800) +
      para(pot ? '元気いっぱい！ のこり <span class="c-red">' + pot.left + '</span>本' : 'のこりは 宝箱を開けると分かる', 'c-green', 1800);
    return scene({ id: 'potion', html: h, dur: 2600, se: [[0, 'se_potion']], steps: [[1800, function (root) { var c = root.querySelector('.inn canvas'); if (c) c.dataset.f = 1; }]],
      seen: function (s) { s.potionDays = days.slice(); }, line: '回復ポーションを ' + n + '本 つかった' });
  }
  // 称号
  function titleScene(ids, items) {
    var n = ids.length, h = stage(at(SW / 2 - 32, 0, tag('spr_title', { k: 2, frame: 0 })), 66, 'titlest') + h2('称号を手に入れた！', 'c-gold', 0);
    ids.slice(0, 3).forEach(function (id, j) {
      var t = TT.by[id];
      if (t) h += '<div class="trow" data-at="' + (500 + j * 400) + '">' + (A.badgeTag ? A.badgeTag(id, 2) : '') + '<div><p class="c-gold">' + esc(t.name) + '</p><p class="sub">' + esc(t.line) + '</p></div></div>';
    });
    if (n > 3) h += para('ほか ' + (n - 3) + '個', '', 1500);
    h += para('冒険者カードでつけかえられるよ', 'sub', n > 3 ? 2000 : 1700);
    return scene({ id: 'title', html: h, dur: n > 3 ? 2500 : 2000, se: [[0, 'se_title']], items: items, steps: [[0, function (root, fin) { var c = root.querySelector('.titlest canvas'); if (c) playSpr(c, 'open', fin); }]],
      seen: function (s) { ids.forEach(function (id) { if (s.titles.indexOf(id) < 0) s.titles.push(id); }); },
      line: '称号 ' + ids.slice(0, 3).map(function (id) { return '「' + esc(TT.by[id] ? TT.by[id].name : '') + '」'; }).join('') + (n > 3 ? ' ほか' + (n - 3) + '個' : '') });
  }
  // 新しい国に入る（P）。short＝旅立ちの後（ワールドマップの点線は省く）
  function enterScene(ym, e, short) {
    var w = S.world[ym];
    if (!w) return null;
    var T0 = short ? 0 : 1200, job = L.JOBS[A.numbers().job].id, night = w.lap >= 2 && A.slotOf(ym) === 0, h = '', i;
    if (!short) h += '<div class="part1">' + stage(at(20, 4, tag('map_capital', { k: 2, frame: 0 })) + '<i class="sp dots2" style="left:' + dd(56) + ';bottom:' + dd(18) + '"></i>' +
      at(SW - 52, 4, tag('map_capital', { k: 2, anim: 'idle' })) + at(SW - 84, 20, tag('token_' + job, { k: 2, anim: 'walk' }), 'walkx'), 60) + para(night ? '地図が、夜の色に変わった' : '次の国へ…', 'sub') + '</div><i class="wipe" data-at="1200" data-out="1620" data-in="wipeon"></i>';
    h += '<div class="part2' + (short ? '' : ' fxoff') + '">' + para('第' + A.monthNo(ym) + '章', 'sub', T0) + h2(esc(w.name), 'c-gold big', T0) + typed(w.trouble || '', '', T0 + 1200);
    var marks = '';
    for (i = 0; i < 6; i++) marks += '<span class="rboss dead" data-at="' + (T0 + 2400 + i * 150) + '">' + (tag('map_boss' + (i + 1), { k: 2, frame: 0 }) || (i + 1)) + '</span>';
    h += '<div class="rbosses">' + marks + '</div>' + para('今月は ' + L.fmtHM(A.targetOf(ym) * 60) + 'で ' + (A.slotOf(ym) === 11 ? esc(A.bossName(ym, 5)) : '影の竜') + ' まで', '', T0 + 2400) +
      para('物語『' + esc(TA.epTitle(ym, 'P')) + '』がひらいた', 'sub', T0 + 3300) + '</div>';
    var steps = short ? [] : [[1400, function (root) { root.querySelector('.part1').classList.add('fxoff'); root.querySelector('.part2').classList.remove('fxoff'); PX.mount(root); }]];
    return scene({ id: 'enter', html: h, dur: T0 + 3600, steps: steps, se: (short ? [] : [[0, 'se_step'], [400, 'se_step'], [800, 'se_step']]).concat([[T0, 'jg_join']]), bgm: songOf(ym), items: e ? [e] : [],
      seen: function (s) { toMonth(s, ym); }, line: '第' + A.monthNo(ym) + '章 ' + esc(w.name) });
  }
  // 旅立ち（初めて開いた日だけ）
  function departScene(e) {
    var n = A.numbers(), ym = n.ym, hero = heroId(), egg = A.petSpr ? A.petSpr(0, 0) : null, job = L.JOBS[n.job].id, st = '', i;
    for (i = 0; i < 12; i++) st += '<i class="sp" style="left:' + dd(8 + (i * 67) % (SW - 24)) + ';bottom:' + dd(12 + (i * 41) % 60) + '" data-at="' + (i * 100) + '" data-in="on" data-out="2000">' + tag('spr_spark', { k: 1, anim: 'idle' }) + '</i>';
    st += (hero ? '<i class="sp dhero" style="left:' + dd(SW / 2 - 70) + ';bottom:0" data-at="2000" data-in="walkr">' + PX.tag(hero, { k: 2, anim: 'walk' }) + '</i>' : '') +
      (egg ? '<i class="sp degg" style="left:' + dd(SW / 2 + 8) + ';bottom:0" data-at="2000" data-in="on">' + PX.tag(egg, { k: 2, anim: 'idle' }) + '</i>' : '');
    var h = h2('旅立ち') + '<div class="part1">' + stage(st, 80) + '</div><div class="part2 fxoff">' + stage('<i class="sp road"></i>' + at(SW - 40, 6, tag('token_' + job, { k: 2, anim: 'walk' }), 'walkx2'), 44) + '</div>' +
      typed('竜の国で、古い竜が弱っている夢を見た…', '', 0) + para('光るたまごを ひろった！', 'c-gold', 2900) + para(L.PETS[0].form + '『' + L.PETS[0].name + '』', 'c-gold', 3200);
    h += '<div>' +
      para((+ym.slice(5, 7)) + '月1日から ' + L.fmtHM(n.m.doneMin) + 'ぶん 旅をしてきた', '', 4000) + '<div data-at="5500">' + (n.boss.dead ? para('たおしたボス ' + n.boss.dead + '体') : '') +
      (e.titles && e.titles.length ? para('称号 ' + e.titles.slice(0, 3).map(function (id) { return '「' + esc(TT.by[id].name) + '」'; }).join('') + (e.titles.length > 3 ? ' ほか' + (e.titles.length - 3) + '個' : '')) : '') +
      h2('Lv' + n.lv + ' から 冒険が はじまる！') + (e.n ? para('物語が ' + e.n + '話 ひらいた（ちず → 物語 で読めるで）', 'sub') : '') + '</div></div>';
    return scene({ id: 'depart', html: h, dur: 7000, bgm: 'bgm_depart', se: [[2000, 'se_evolve'], [4000, 'se_step'], [4300, 'se_step'], [4600, 'se_step'], [5500, 'jg_clear']],
      steps: [[2900, function (root) { var c = root.querySelector('.dhero canvas'), g = root.querySelector('.degg'); if (c) c.dataset.anim = 'idle'; if (g) g.classList.add('hop1'); }],
        [4000, function (root) { root.querySelector('.part1').classList.add('fxoff'); root.querySelector('.part2').classList.remove('fxoff'); PX.mount(root); }]] });
  }
  // 年末エンディング
  function yearRecord(ym) {
    var a = A.lapStart(A.lapOf(ym)), r = { days: 0, min: 0, boss: 0, clear: 0, sat: 0 };
    for (var k = 0, m = a; k < 12; k++, m = L.addMonths(m, 1)) {
      var c = S.comp[m] || (S.cal[m] ? A.recompute(m) : null);
      if (!c) continue;
      var M = monthInfo(m);
      r.min += c.doneMin; r.boss += M.dead; if (M.dead >= 6) r.clear++; r.sat += c.satDoneCount || 0;
      (c.dates || []).forEach(function (dt) { if (c.days[dt].list.some(function (x) { return !x.gone && !x.q && x.done && L.isWork(x.kind); })) r.days++; });
    }
    return r;
  }
  function endingScene(ym) {
    var pr = S.progress, a = A.lapStart(A.lapOf(ym)), r = yearRecord(ym), st = '', i, ep = A.episode(ym, 'END'), line = '', hero = heroId(), n = A.numbers(), sh = PX.get('spr_shard');
    if (ep) ep.paras.forEach(function (x) { if (!line && x.charAt(0) === '「') line = x; });
    for (i = 0; i < 12; i++) {
      var m = L.addMonths(a, i), lit = pr.shards[m] === 'lit', an = Math.PI * 2 * i / 12 - Math.PI / 2;
      st += '<i class="sp sh" style="left:' + dd(Math.round(SW / 2 - 8 + Math.cos(an) * 56)) + ';bottom:' + dd(Math.round(52 - Math.sin(an) * 44 - 8)) + '" data-at="' + (3000 + i * 400) + '" data-in="on" data-out="9000">' +
        tag('spr_shard', lit || !sh || !sh.swaps ? { k: 1, anim: 'spin' } : { k: 1, frame: 0, swap: sh.swaps.dim }) + '</i>';
    }
    st += at(SW / 2 - 32, 20, tag('spr_old_dragon', { k: 1, frame: 0 }), 'od');
    var h = '<div class="part1">' + h2('竜の国', 'c-gold big', 0) + stage(st, 112) + para('古い竜が、目を覚ました', 'c-gold', 9000) + (line ? typed(line, 'bubble', 12000) : '') + '</div>';
    var rec = [['冒険した日', r.days + '日'], ['歩いた時間', L.fmtHM(r.min)], ['たおしたボス', r.boss + '体'], ['クリアした国', r.clear + 'か国'], ['仲間', TA.joined().length + '人'], ['称号', (A.titleCount ? A.titleCount() : 0) + '個'], ['夜のクエスト', r.sat + '回']];
    h += '<div class="part2 fxoff">' + h2('1年の記録', 'c-gold', 16000) + rec.map(function (x, j) { return '<div class="kv" data-at="' + (16500 + j * 1800) + '"><span>' + x[0] + '</span><span class="v">' + x[1] + '</span></div>'; }).join('');
    var row = (hero ? PX.tag(hero, { k: 1, anim: 'idle' }) : '') + (A.petSpr && A.petSpr(n.pet, n.xpMin) ? PX.tag(A.petSpr(n.pet, n.xpMin), { k: 1, anim: 'idle' }) : '') + (A.shownParty ? A.shownParty().map(function (id) { return A.palTag(id, { k: 1, anim: 'idle' }); }).join('') : '');
    h += '<div class="palbox lineup" data-at="30000" data-in="hop1">' + row + '</div>' + h2('2周目<br>『目覚めた竜と、夜の国々』へ', 'c-white', 34000) + '</div>';
    var sc = scene({ id: 'ending', html: h, dur: 36000, auto: false, tap: false, keep: true, bgm: { id: 'jg_ending', then: { id: 'bgm_world', night: true } }, se: [[34000, 'jg_join']],
      steps: [[9000, function (root, fin) { var c = root.querySelector('.od canvas'); if (c) playSpr(c, 'wake', fin); }],
        [16000, function (root) { root.querySelector('.part1').classList.add('fxoff'); root.querySelector('.part2').classList.remove('fxoff'); PX.mount(root); }]], line: '1年の旅が ひと区切りついた' });
    sc.bgm.onEnd = function () { sc.bgmDone = true; A.music(); };
    return sc;
  }
  function summaryScene(lines, more, now, rest) {
    var h = h2('今回のまとめ') + lines.slice(0, 10).map(function (l) { return para(l); }).join('') + (lines.length > 10 ? para('ほか ' + (lines.length - 10) + 'つ', 'sub') : '');
    if (more) h += para('物語が ' + more + '話 ひらいた（ちず → 物語 で読めるで）', 'sub');
    return { id: 'summary', html: h, auto: false, tap: false, btn: 'とじる', items: rest, seen: function (s) { syncTo(s, now); }, sum: true };
  }

  /* ================= 列を作る（seen と今の差 ＋ たまっている「起きたこと」） ================= */
  var followUp = false;
  function build() {
    var pr = S.progress, f = flags(), pend = (f.pending || []).slice(), now = A.nowSeen(), cur = now.month, s = JSON.parse(JSON.stringify(pr.seen)), still = A.still();
    var out = [], used = [], rest = [], more = 0, flushed = {}, coin = { yen: 0, h: 0, M: null, ym: null }, titleIds = [], titleItems = [];
    function push(sc) { if (!sc) return false; out.push(sc); if (sc.seen) sc.seen(s); (sc.items || []).forEach(function (e) { used.push(e); }); return true; }
    function take(e) { used.push(e); }
    var dep = pend.filter(function (e) { return e.t === 'depart'; })[0];
    if (dep) {                                                                         // 旅立ち: ほかの演出は全部この中にまとめる
      var a = still ? page(TA.departPage(dep)) : departScene(dep), b = still ? page(TA.enterPage(cur)) : enterScene(cur, null, true);
      out = [a, b].filter(Boolean);
      out[out.length - 1].items = pend; out[out.length - 1].seen = function (x) { syncTo(x, now); };
      return out;
    }
    function numeric(ym) {
      if (flushed[ym] || ym < s.month) return;
      flushed[ym] = 1;
      var M = monthInfo(ym), same = s.month === ym, h0 = same ? s.monthDoneH : 0, total0 = s.totalDoneH, dH = M.doneH - h0, i;
      var total1 = ym === cur ? now.totalDoneH : Math.min(now.totalDoneH, total0 + Math.max(0, dH));
      var oldHp = M.ids.map(function (id, i) { return same && s.bossHp && s.bossHp[id] != null ? s.bossHp[id] : M.hps[i]; }), deadOld = oldHp.filter(function (x) { return x <= 1e-6; }).length;
      if (dH > 1e-6 || total1 - total0 > 1e-6) {
        var sc = xpScene(M, h0, total0, total1, deadOld);
        sc.seen = function (x) { toMonth(x, ym); x.monthDoneH = Math.max(x.monthDoneH, M.doneH); x.totalDoneH = Math.max(x.totalDoneH, total1); };
        push(sc);
      }
      var defs = [], hit = null, eE = pend.filter(function (e) { return e.t === 'ep' && e.ym === ym && e.id === 'E'; })[0];
      for (i = 0; i < 6; i++) if (M.left[i] < oldHp[i] - 1e-6) { if (M.left[i] <= 1e-6) defs.push({ i: i, o: oldHp[i] }); else hit = { i: i, o: oldHp[i], n: M.left[i] }; }
      function epsOf(list) { return pend.filter(function (e) { return e.t === 'ep' && e.ym === ym && used.indexOf(e) < 0 && list.some(function (x) { return e.id === 'B' + (x.i + 1); }); }); }
      var six = defs.filter(function (x) { return x.i === 5; })[0], five = defs.filter(function (x) { return x.i < 5 || !eE; });
      if (defs.length >= 3) { push(multiScene(ym, defs, epsOf(defs))); if (six && eE) push(clearScene(ym, eE, null, [])); }
      else { five.forEach(function (x) { push(defeatScene(ym, x.i, x.o, epsOf([x]))); }); if (six && eE) push(clearScene(ym, eE, six.o, epsOf([six]))); }
      if (hit) push(hitScene(ym, hit.i, hit.o, hit.n));
      var g0 = same ? s.goldH : 0, n0 = same ? s.nightH : 0;
      if (M.goldH > g0 + 1e-6 || (M.rate == null && M.nightH > n0 + 1e-6)) {
        coin.yen += M.goldH > 0 ? Math.round(M.goldYen * (M.goldH - g0) / M.goldH) : 0; coin.h += M.rate == null ? Math.max(M.goldH - g0, M.nightH - n0) : M.goldH - g0; coin.M = M; coin.ym = ym;
      }
      (function (M) { coin.fix = (function (prev) { return function (x) { if (prev) prev(x); if (x.month === M.ym) { x.nightH = M.nightH; x.goldH = M.goldH; x.goldYen = M.goldYen; } }; })(coin.fix); })(M);
    }
    function upTo(ym) { for (var m = s.month; m < ym; m = L.addMonths(m, 1)) numeric(m); }
    pend.forEach(function (e) {
      if (used.indexOf(e) >= 0) return;
      if (e.t === 'titles') { (e.ids || []).forEach(function (id) { if (titleIds.indexOf(id) < 0 && TT.by[id]) titleIds.push(id); }); titleItems.push(e); take(e); return; }
      if (e.t === 'ep') {
        if (e.ym === 'x') { more++; return; }
        if (e.id === 'P') { upTo(e.ym); if (!push(still ? null : enterScene(e.ym, e))) rest.push(e); return; }
        upTo(e.ym); numeric(e.ym);
        if (used.indexOf(e) >= 0) return;
        if (e.id === 'E') { if (!push(still ? null : clearScene(e.ym, e, null, []))) rest.push(e); return; }
        if (e.id === 'L') { push(still ? page(TA.letterPage(e.ym), { items: [e], line: '次の国から手紙が届いた' }) : letterScene(e.ym, e)); return; }
        if (e.id === 'E_miss') { push(page(TA.storyPage(e.ym, e.id), { items: [e] })); return; }
        if (e.id === 'END') { if (!still) push(endingScene(e.ym)); push(page(TA.storyPage(e.ym, e.id), { items: [e] })); return; }
        more++; return;
      }
      if (e.t === 'join') { upTo(e.ym || cur); numeric(e.ym || cur); if (!push(still ? null : joinScene(e))) rest.push(e); return; }
      if (e.t === 'rejoin') { upTo(cur); numeric(cur); if (!push(still ? null : joinScene(e, true))) rest.push(e); return; }
      if (e.t === 'rejoin_many') { upTo(cur); numeric(cur); push(page(TA.manyPage(e), { items: [e], auto: false })); return; }
      if (e.t === 'wait') { push(page(TA.waitPage(e), { items: [e] })); return; }
      if (e.t === 'recap') {
        upTo(e.ym); numeric(e.ym);
        var pgs = A.recapPages ? A.recapPages(e.ym, true) : [];
        pgs.forEach(function (pg, j) { push(page(pg, { tap: true, turn: true, bgm: 'bgm_review', items: j === pgs.length - 1 ? [e] : [] })); });
        if (!pgs.length) rest.push(e);
        return;
      }
    });
    upTo(cur); numeric(cur);
    // 累計の物: レベル → 職業 → ペット → コイン → ポーション → 称号
    if (now.level > s.level) { var l0 = s.level, j0 = L.jobIdx(l0), j1 = L.jobIdx(now.level); push(levelScene(l0, now.level)); if (j1 > j0) push(jobScene(j0, j1)); }
    if (now.petStage > (s.petStage || 0)) push(petScene(s.petStage || 0, now.petStage));
    if (coin.M && (coin.M.rate == null ? coin.h > 1e-6 : coin.yen >= 100)) { var cs = coinScene(coin.ym, coin.yen, coin.h, coin.M); cs.seen = coin.fix; push(cs); }
    var newDays = now.potionDays.filter(function (x) { return (s.potionDays || []).indexOf(x) < 0; });
    if (newDays.length) push(potionScene(newDays.length, now.potionDays));
    if (titleIds.length) push(titleScene(titleIds, titleItems));
    pend.forEach(function (e) { if (used.indexOf(e) < 0 && rest.indexOf(e) < 0) rest.push(e); });
    if (!out.length && !rest.length) { if (pr.seen.month < cur) { syncTo(pr.seen, now); A.save('progress'); } return []; }
    followUp = !!S.welcomed && out.length === 1 && out[0].id === 'title' && !rest.length && !more;
    if (followUp && !still) {                                                          // 読んで取れた称号: その場で1枚だけ（まとめは付けない・画面も動かさない）
      var only = out[0], o2 = only.seen;
      only.auto = false; only.seen = function (x) { if (o2) o2(x); syncTo(x, now); };
      return [only];
    }
    // 8つまで（読み物は数えない）。あふれた分と、動きを減らす時の分は「今回のまとめ」の行に
    var lines = [], shown = [], nAuto = 0;
    out.forEach(function (sc) {
      if (sc.line) lines.push(sc.line);
      if (sc.keep) { shown.push(sc); return; }
      if (still || nAuto >= 8) { rest = rest.concat(sc.items || []); return; }
      nAuto++; shown.push(sc);
    });
    rest.forEach(function (e) { var l = e.t === 'ep' && (e.ym === 'x' || SY.isT(e.id) || SY.isB(e.id)) ? '' : TA.lineOf(e); if (l && lines.indexOf(l) < 0) lines.push(l); });
    if (!lines.length && !more && !shown.length) { rest.forEach(take); f.pending = (f.pending || []).filter(function (e) { return rest.indexOf(e) < 0; }); syncTo(pr.seen, now); A.save('progress'); return []; }
    if (lines.length || more) shown.push(summaryScene(lines, more, now, rest));
    else { var lastSc = shown[shown.length - 1], old = lastSc.seen; lastSc.items = (lastSc.items || []).concat(rest); lastSc.seen = function (x) { if (old) old(x); syncTo(x, now); }; }
    if (!still && !S.welcomed && shown.some(function (sc) { return !sc.sum; })) { var wl = welcomeScene(); if (wl) shown.unshift(wl); }
    return shown;
  }
  A.fxBuild = build;
  A.fxFinish = function () { if (run && !run.fin) finish(true); return !!run; };   // 確かめ用: 今の場面を最後の状態にする

  /* ================= ちず: コマが歩く・街に着く ================= */
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function resTag(text, cid) {
    var t = text || '', id = /子|少年|少女|坊|娘/.test(t) ? 'res_child' : /老|じい|ばあ|長老|翁/.test(t) ? 'res_elder' : /職人|鍛冶|大工|漁師|農|木こり|番|守|飼い/.test(t) ? 'res_worker' :
      /旅|商人|行商|案内/.test(t) ? 'res_traveler' : /僧|魔|学者|占|司祭|賢|巫|詩人|語り/.test(t) ? 'res_robe' : /小人|妖精/.test(t) ? 'res_small' : (SY.hash('res|' + t) % 2 ? 'res_man' : 'res_woman');
    return tag(id, { k: 2, anim: 'idle', swap: (PX.RES_SWAP || {})[cid] });
  }
  function townCard(ym, st, list, many) {                                               // list＝街の番号。many＝まとめて1枚
    var w = st.w, W = st.m.towns.length, h, eps = (S.progress.story[ym] || []), se = [[0, 'se_town']];
    if (many) h = h2('旅のとちゅうで ' + list.length + 'つの街を通った') + para(list.map(function (k) { return esc(st.m.towns[k].name); }).join('・')) + para('物語が ' + list.length + '話 ひらいた', 'sub', 600);
    else {
      var k = list[0], t = w.towns[k] || {}, mt = st.m.towns[k], id = SY.townEp(k + 1, W), open = eps.indexOf(id) >= 0 && S.tale.state === 'ready';
      h = '<div class="trow">' + resTag(t.resident, w.countryId) + '<div>' + h2(esc(mt.name) + ' に ついた！') + (t.specialty ? para('名物: ' + esc(t.specialty), 'sub') : '') + '</div></div>' +
        (t.resident ? para(esc(SY.strip(t.resident)), 'sub', 900) : '') + (t.legend ? typed(t.legend, 'bubble', 900) : '') + (open ? para('物語『' + esc(TA.epTitle(ym, id)) + '』がひらいた', 'sub', 2300) : '');
      if (open) se.push([2300, 'se_page']);
    }
    return scene({ id: 'town', html: h, dur: many ? 1500 : 2700, se: se });
  }
  function showCard(sc) {
    return new Promise(function (done) {
      var main = $('main'), el = document.createElement('div');
      el.className = 'towncard'; el.id = 'towncard'; el.dataset.act = 'townnext';
      el.innerHTML = '<div class="win gold">' + sc.html + '<div class="btns one"><button class="btn main" data-act="townnext">つぎへ</button></div></div>';
      main.appendChild(el); PX.mount(el);
      play(el, sc, function () { stop(); if (el.parentNode) el.remove(); done(); });
    });
  }
  function walkStart() {
    var box = $('mapbox'), pr = S.progress, s = pr && pr.seen;
    if (S.gate || S.walk || S.show || !box || box.dataset.kind === 'world' || S.ro || !s || A.top() || S.sheet || S.tab !== 'map' || S.mapTab !== 'land' || S.boot !== 'ready' || !A.mapState || !WG) return;
    var ym = box.dataset.ym;
    if (ym !== A.curYm() || s.month !== ym) return;
    var st = A.mapState(ym), to = Math.min(st.done, st.target), from = Math.min(s.mapPosH || 0, to), token = box.querySelector('.ms.token'), sc = $('mapscroll');
    function done() { s.mapPosH = h4(st.doneMin); A.save('progress'); }
    if (to - from < 0.01 || !token) { if ((s.mapPosH || 0) < h4(st.doneMin) - 1e-6 && st.done >= st.target) done(); return; }
    var towns = [];
    st.m.towns.forEach(function (t, k) { if (t.hours > from + 1e-6 && t.hours <= to + 1e-6) towns.push(k); });
    if (window.__nofx) { done(); return; }
    if (A.still()) {                                                                    // 動きを減らす: コマは今の位置。街は一覧で
      done();
      if (towns.length) { S.walk = {}; showCard(scene({ html: h2('ひらいた話') + towns.map(function (k) { return para(esc(st.m.towns[k].name) + ' に ついた'); }).join('') })).then(function () { S.walk = null; }); }
      return;
    }
    var cap = towns.filter(function (k) { return st.m.towns[k].capital; }), plain = towns.filter(function (k) { return !st.m.towns[k].capital; });   // 3つまで1つずつ、4つ目からは1枚。王都は1つで出す
    var singles = plain.slice(0, 3).concat(cap), restT = plain.slice(3), marks = singles.map(function (k) { return { h: st.m.towns[k].hours, list: [k] }; });
    if (restT.length) marks.push({ h: st.m.towns[restT[restT.length - 1]].hours, list: restT, many: true });
    marks.sort(function (a, b) { return a.h - b.h; });
    function pos(h) { var p = WG.pos(st.m, h, st.target); return { x: Math.round(p.x * 8) - 4, y: Math.round(p.y * 8) - 9 }; }
    var len = 0, prev = pos(from), i, cv = token.querySelector('canvas'), walk = S.walk = {};
    for (i = 1; i <= 40; i++) { var c = pos(from + (to - from) * i / 40); len += Math.abs(c.x - prev.x) + Math.abs(c.y - prev.y); prev = c; }
    var total = Math.max(800, Math.min(3000, len * PX.dot / 96 * 1000)), rate = total / (to - from);
    function place(h) { var p = pos(h); token.style.left = (p.x * PX.dot) + 'px'; token.style.top = (p.y * PX.dot) + 'px'; sc.scrollTop = Math.max(0, (p.y + 9) * PX.dot - sc.clientHeight * 0.3); }   // 街カードが下から出るので、コマは上寄りに
    function alive() { return S.walk === walk && document.body.contains(token) && !A.top() && S.tab === 'map'; }
    function go(h0, h1) {
      return new Promise(function (res) {
        var t0 = Date.now(), ms = Math.max(1, (h1 - h0) * rate), step = 0, tm = setInterval(function () {
          if (!alive()) { clearInterval(tm); res(false); return; }
          var x = Math.min(1, (Date.now() - t0) / ms);
          place(h0 + (h1 - h0) * x);
          if (Math.floor((Date.now() - t0) / 300) > step) { step++; A.se('se_step'); }
          if (x >= 1) { clearInterval(tm); res(true); }
        }, 50);
      });
    }
    (async function () {
      place(from);
      if (cv) { delete cv.dataset.f; cv.dataset.anim = 'walk'; }
      await sleep(350);
      var h0 = from, ok = alive();
      for (i = 0; i < marks.length && ok; i++) {
        ok = await go(h0, marks[i].h); h0 = marks[i].h;
        if (!ok) break;
        var t = st.m.towns[marks[i].list[marks[i].list.length - 1]], bang = document.createElement('i');
        bang.className = 'ms bang'; bang.style.left = dd(t.x * 8); bang.style.top = dd(t.y * 8 - 12); bang.innerHTML = tag('spr_bang', { k: 1 }); box.appendChild(bang); PX.mount(bang);
        await sleep(250);
        if (cv) cv.dataset.f = 0;
        await showCard(townCard(ym, st, marks[i].list, marks[i].many));
        if (bang.parentNode) bang.remove();
        ok = alive();
        if (ok && cv) { delete cv.dataset.f; cv.dataset.anim = 'walk'; }
      }
      if (ok) ok = await go(h0, to);
      if (cv && document.body.contains(cv)) cv.dataset.f = 0;
      done();
      if (S.walk === walk) S.walk = null;
      if (!ok) { var tc = $('towncard'); if (tc) tc.remove(); }
    })();
  }
  A.on('after', function () { setTimeout(walkStart, 30); });

  /* ================= 宝箱が開く（明細を保存した後） ================= */
  A.fxChestOpen = function (doc) {
    var c = A.payChecks ? A.payChecks(doc) : { sums: [], ng: 0, wd: {}, ot: {} }, mo = function (ym) { return +ym.slice(5, 7); }, yen = function (v) { return L.yen(v) + '円'; };
    function name(x) { var w = L.payWord ? L.payWord(x) : ''; return w ? esc(w) + '<span class="sub">（' + esc(x) + '）</span>' : esc(x); }
    var rows = [], t = 2400, st = '', i;
    rows.push('<h3 class="sec" data-at="' + t + '">もらったもの（支給）</h3>');
    (doc.pay || []).forEach(function (x) { rows.push('<div class="kv" data-at="' + t + '"><span>' + name(x.name) + '</span><span class="v">' + yen(x.amount) + '</span></div>'); t += 120; });
    rows.push('<h3 class="sec" data-at="' + t + '">引かれたもの（控除）</h3>');
    (doc.deduct || []).forEach(function (x) { rows.push('<div class="kv" data-at="' + t + '"><span>' + name(x.name) + '</span><span class="v">' + yen(x.amount) + '</span></div>'); t += 120; });
    for (i = 0; i < 10; i++) st += '<i class="sp rain" style="left:' + dd(10 + (i * 37) % (SW - 30)) + ';bottom:' + dd(0) + ';animation-delay:' + (1600 + i * 160) + 'ms">' + tag('spr_coin', { k: 2, anim: 'spin' }) + '</i>';
    st += at(SW / 2 - 48, 0, tag('spr_lvup', { k: 2, frame: 0 }), 'pillar pre2') + at(SW / 2 - 48, 0, tag('spr_chest', { k: 2, frame: 0 }), 'fxchest squash');
    var res = c.sums && c.sums.length ? para('読み取りか明細の数字を、あとで確かめてな', 'c-orange', t + 300) : c.ng ? para('ちがう所が ' + c.ng + 'つ あったで', 'c-orange', t + 300) +
      (c.wd && c.wd.state === 'ng' ? para('クエストの日数と 出勤日数が ちがう', 'sub', t + 300) : '') + (c.ot && c.ot.state === 'ng' ? para('夜の戦利品が 予測とちがう', 'sub', t + 300) : '') + para('くわしくは このあとの画面で見られるで', 'sub', t + 300)
      : h2('✓ ぜんぶ合ってるで！', 'c-green', t + 300);
    var h = stage(st, 104, 'chestst') + h2('宝箱が開いた！', 'c-gold', 200) + para('持ち帰りの金貨（差引支給額）', 'sub', 600) + '<p class="n48 c-gold" data-at="600" data-in="drop">' + yen(doc.net) + '</p>' +
      para(mo(doc.payMonth) + '月分の宝箱（' + mo(doc.workMonth) + '月の冒険）', '', 1600) + '<div class="chestrows">' + rows.join('') + '</div>' + res;
    var se = [[200, 'se_chest_open'], [600, 'jg_clear'], [1600, 'se_coin'], [1800, 'se_coin'], [2000, 'se_coin']];
    if (!c.ng && !(c.sums && c.sums.length)) se.push([t + 300, 'se_title']);
    A.showPages([scene({ id: 'chest', html: h, dur: Math.max(4000, Math.min(7000, t + 900)), auto: false, tap: false, btn: 'つぎへ', bgm: 'bgm_chest', se: se, cls: 'chestfx',
      steps: [[200, function (root, fin) { var cv = root.querySelector('.fxchest canvas'), p = root.querySelector('.pillar'), pc = p.querySelector('canvas'); playSpr(cv, 'open', fin); if (!fin) { p.classList.remove('pre2'); playSpr(pc, 'rise'); } }],
        [600, function (root, fin) { root.querySelector('.pillar').classList.add('fxgone'); if (!fin) root.classList.add('quake'); }]] })]);
  };
})();
