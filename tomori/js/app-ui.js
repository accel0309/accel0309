/* 画面（並びと言葉は parts/ui の紙が正）。ここは描くだけで、計算は app-core.js と logic.js */
(function () {
  'use strict';
  var A = window.A, S = window.S, ME = A.ME;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  A.esc = esc;
  function big(min, cls) { var x = L.hm(min); return '<span class="nowrap"><span class="n32 ' + cls + '">' + x.h + '</span>時間' + (x.m ? '<span class="n32 ' + cls + '">' + x.m + '</span>分' : '') + '</span>'; }
  function top() { return S.stack.length ? S.stack[S.stack.length - 1] : null; }
  function monthLabel(ym) { return (+ym.slice(0, 4)) + '年' + (+ym.slice(5, 7)) + '月'; }
  // 後から足す部品（絵・ちず・物語…）が画面に入るための口。A.on('act', fn) のように足し、最初に答えたものを使う
  var hooks = {};
  A.on = function (name, fn) { (hooks[name] = hooks[name] || []).push(fn); };
  function fire(name, a, b, c) { var l = hooks[name] || [], out; for (var i = 0; i < l.length; i++) { out = l[i](a, b, c); if (out) return out; } return null; }
  function each(name, a, b) { var out = ''; (hooks[name] || []).forEach(function (f) { out += f(a, b) || ''; }); return out; }
  A.fire = fire;
  function ic(id, opt) { return window.PX ? PX.tag(id, opt) : ''; }
  A.ic = ic;

  /* ---------- 種類の言い方と印 ---------- */
  function isSat(kind, date) { return kind === 'night' && L.dow(date) === 6; }
  function kindName(kind, date) {
    return kind === 'gh' ? '出勤' : kind === 'ext' ? '遠征' : kind === 'night' ? (isSat(kind, date) ? '夜のクエスト' : '夜勤') :
      kind === 'off' ? '休み' : kind === 'leave' ? '有休' : kind === 'cancel' ? '取り消し' : '？';
  }
  function kindLong(kind, date) { return kind === 'gh' ? 'GH勤務' : kind === 'ext' ? '遠征' : kindName(kind, date); }
  function markCls(kind, date) { return kind === 'ext' ? 'ext' : isSat(kind, date) ? 'sat' : kind === 'off' || kind === 'cancel' ? 'rest' : kind === 'leave' ? 'leave' : kind === 'unknown' ? 'q' : ''; }
  function mark(kind, date) { return '<i class="mark ' + markCls(kind, date) + '"></i>'; }
  A.kindName = kindName; A.mark = mark;

  /* ---------- 全体 ---------- */
  A.renderAll = function () {
    document.documentElement.classList.toggle('still', A.still());
    if (window.PX) PX.still = A.still();
    renderTop(); A.renderBanner(); renderMain(); renderFoot(); renderTabs(); renderSheet();
    if (window.PX) PX.mount(document, true);
  };
  A.still = function () {
    var r = S.settings.reduceMotion;
    return r === 'on' || (r !== 'off' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  };
  var TABS = [['home', 'ぼうけん', 'ぼうけんの書', 'ic_home'], ['quests', 'クエスト', 'クエスト記録', 'ic_quests'], ['chest', '宝箱', '宝箱', 'ic_chest'], ['map', 'ちず', 'ちず', 'ic_map']];
  function renderTop() {
    var v = top(), h;
    if (S.boot !== 'ready') h = '<h1>灯竜トモリと十二の灯</h1>';
    else if (v) h = '<button class="back" data-act="back" aria-label="もどる">←</button><h1>' + esc(viewTitle(v)) + '</h1>' + (v.v === 'gear' || v.v === 'gearboss' ? '' : gearBtn());
    else h = '<h1>' + TABS.filter(function (t) { return t[0] === S.tab; })[0][2] + '</h1><span class="sub">' + (+A.curYm().slice(5, 7)) + '月</span>' + gearBtn();
    $('top').innerHTML = h;
  }
  function gearBtn() { return '<button class="ic" data-act="gear" aria-label="設定（歯車）">' + (ic('ic_gear') || '⚙') + '</button>'; }
  function viewTitle(v) {
    if (v.v === 'day') return L.fmtDate(v.date) + 'のクエスト';
    if (v.v === 'check') return '確かめてほしい日';
    if (v.v === 'gear') return '設定';
    if (v.v === 'gearboss') return 'ボスのHPの割合と名前';
    return (A.viewTitle && A.viewTitle(v)) || fire('title', v) || '';
  }
  function renderTabs() {
    var el = $('tabs');
    el.hidden = S.boot !== 'ready' || !!top();
    if (el.hidden) return;
    var q = A.numbers().qCount;
    el.innerHTML = TABS.map(function (t) {
      var dot = (t[0] === 'quests' && q) || (t[0] === 'map' && S.newStory) ? '<i class="dot"></i>' : '';
      return '<button data-act="tab" data-tab="' + t[0] + '"' + (S.tab === t[0] ? ' aria-current="page"' : '') + '><span class="ti">' + ic(t[3], { frame: 0 }) + '</span><span>' + t[1] + '</span>' + dot + '</button>';
    }).join('');
  }
  function renderMain() {
    var el = $('main'), v = top(), keep = el.scrollTop, same = el.dataset.v === viewKey();
    el.innerHTML = S.boot === 'loading' ? '<p class="empty">読み込んでるで…</p>' :
      S.boot === 'nohost' ? '<p class="empty">このページは Claude の中で開いてな</p>' :
      S.boot === 'unreadable' ? '<div class="empty"><p>読み込めへんかった</p><button class="btn" data-act="reboot">もう一回</button></div>' :
      S.boot === 'start' ? vStart() :
      v ? (v.v === 'day' ? vDay() : v.v === 'check' ? vCheck() : v.v === 'gear' ? vGear() : v.v === 'gearboss' ? vGearBoss() : ((A.viewHtml && A.viewHtml(v)) || fire('view', v) || '')) :
      S.tab === 'home' ? vHome() : S.tab === 'quests' ? vQuests() : S.tab === 'chest' ? (A.chestHtml ? A.chestHtml() : vSoon('宝箱')) : (fire('map') || vSoon('ちず'));
    el.dataset.v = viewKey();
    if (same) el.scrollTop = keep;
    else if (!v && S.tab === 'quests') { var t = el.querySelector('.today'); el.scrollTop = t ? Math.max(0, t.offsetTop - el.offsetTop - 60) : 0; }
    else el.scrollTop = 0;
    if (A.afterRender) A.afterRender(el);
    fire('after', el);
  }
  function viewKey() { var v = top(); return S.boot + '/' + (v ? v.v + (v.date || v.id || '') : S.tab + (S.tab === 'quests' ? S.qYm : '')); }
  function vSoon(name) { return '<p class="empty">「' + name + '」は、いま作ってるところやで</p>'; }
  function renderFoot() {
    var v = top(), d = S.day;
    if (S.boot === 'ready' && v && v.v === 'day' && d) {
      var bad = d.rows.some(function (r) { return r.bad; });
      $('foot').innerHTML = '<button class="btn main wide" data-act="saveday"' + (d.busy || bad || !dayDirty() ? ' disabled' : '') + '>' +
        (d.busy ? 'カレンダーに書いてる…（' + d.busy.i + '/' + d.busy.n + '）' : '保存する') + '</button><p class="note">保存するとGHシフトのカレンダーも直るで</p>';
    } else $('foot').innerHTML = S.boot === 'ready' && v ? ((A.footHtml && A.footHtml(v)) || fire('foot', v) || '') : '';
  }

  /* ---------- 帯（1画面に1本。大事な順: 書き戻し失敗 > カレンダーが読めない > 保存できない） ---------- */
  var closed = {};
  A.renderBanner = function () {
    var el = $('banner'), h = '', id = '';
    if (!el) return;
    if (S.boot === 'ready') {
      var fails = A.failList().length, cs = S.calState, busy = S.day && S.day.busy;
      if (S.dbSlow) { id = 'slow'; h = ban('読み込めへんかった。前に読んだ分で出してるで', 'reboot'); }
      else if (fails && !busy) { id = 'B' + fails; h = ban('カレンダーは直せませんでした（' + fails + '件）', 'retrywrites'); }
      else if (cs.state === 'error') {
        var perm = /approval|permission|denied|consent|auth|disabled/.test(cs.code || ''), doc = S.cal[A.curYm()], at = doc && doc.readAt ? T.isoToWall(doc.readAt) : null;
        id = 'C' + cs.code;
        h = ban(cs.code === 'no_config' ? 'カレンダーの設定が入ってへんで' : perm ? 'カレンダーを読む許可が要るで' :
          'カレンダーが読めへんかった。' + (at ? '前に読んだ分（' + L.fmtDate(at.slice(0, 10)) + (+at.slice(11, 13)) + ':' + at.slice(14, 16) + '）で出してるで' : ''), 'reload');
      } else if (Object.keys(S.saveFail).length) { id = 'D'; h = ban('保存できへんかった。電波のいい所でもう一回押してな', 'retrysaves'); }
      else if (cs.state === 'loading') h = '<div class="ban load"><p>カレンダーを読んでるで…</p></div>';
    }
    if (id && closed[id]) h = '';
    el.dataset.id = id;
    el.innerHTML = h;
  };
  function ban(text, act) { return '<div class="ban"><p>' + esc(text) + '</p><button class="btn" data-act="' + act + '">もう一回</button><button class="x" data-act="banclose" aria-label="とじる">×</button></div>'; }

  /* ---------- はじめに ---------- */
  function vStart() {
    return '<div class="empty"><p class="c-white">ようこそ、冒険者。</p><p>GHシフトのカレンダーから<br>あなたのクエスト（勤務）を読むで</p>' +
      '<button class="btn main" data-act="start"' + (S.starting ? ' disabled' : '') + '>' + (S.starting ? 'カレンダーを読んでるで…' : 'カレンダーを読む') + '</button>' +
      (S.startErr ? '<p class="c-orange" style="margin-top:16px">カレンダーが読めへんと冒険が始まらへん。もう一回押してな</p>' : '') + '</div>';
  }

  /* ---------- ぼうけんの書 ---------- */
  function vHome() {
    var n = A.numbers(), m = n.m, T60 = n.n.targetMin, tgt = L.fmtHM(T60), h = '';
    var w = S.world[n.ym], nth = L.monthDiff(A.started(), n.ym) + 1;
    h += '<p class="band">' + nth + 'か月目' + (w && w.name ? ' ' + esc(w.name) : '') + '</p>';
    // 今月の冒険
    var pd = Math.min(1, n.n.doneMin / T60), pp = Math.min(1, Math.max(n.n.planMin, n.n.doneMin) / T60);
    h += '<section class="win" id="adv"><h2>今月の冒険（' + tgt + '）</h2>' +
      '<p>' + big(n.n.doneMin, 'c-green') + ' / ' + tgt + '</p>' +
      '<div class="barbox"><canvas class="pxbar" data-bar="adv" data-done="' + pd + '" data-plan="' + pp + '" data-ticks="' + n.pts.map(function (p) { return Math.min(1, p * 60 / T60); }).join(',') + '" data-dead="' + n.boss.dead +
      '" role="img" aria-label="働いた ' + L.fmtHM(n.n.doneMin) + '、予定どおりなら月末 ' + L.fmtHM(n.n.planMin) + '。ボス' + n.boss.dead + '体を倒した"></canvas></div>';
    if (n.boss.cur >= 6) h += '<p class="c-gold">全部倒した！ おかわり ＋' + L.fmtHM(n.n.overMin) + '</p>';
    else h += '<p>あと ' + big(n.n.remainMin, 'c-white') + '</p>';
    h += '<p class="sub">予定どおりなら ' + (n.n.reach ? '<span class="c-green">届くで！</span>' : L.fmtHM(n.n.shortMin) + '足りない') + '</p></section>';
    // 今のボス
    h += '<section class="win" id="boss"><h2>今のボス</h2>';
    if (n.boss.cur >= 6) h += '<div class="bossbox"><div class="bossart none">' + (fire('bossart', n, 6) || '★') + '</div><p class="c-gold">影の竜を倒した！</p></div>';
    else {
      var i = n.boss.cur, hp = n.hps[i] * 60, left = n.boss.left[i];
      var art = fire('bossart', n, i);
      h += '<div class="bossbox"><div class="bossart' + (art ? '' : ' none') + '" data-boss="' + i + '">' + (art || (i + 1)) + '</div><div class="grow" style="flex:1;min-width:0"><p>' + esc(A.bossName ? A.bossName(n.ym, i) : (i + 1) + '体目のボス') + '</p>' +
        '<div class="barbox"><canvas class="pxbar" data-bar="hp" data-done="' + (left / hp) + '" role="img" aria-label="ボスのHP"></canvas></div>' +
        '<p>のこり <span class="c-red">' + L.fmtHM(left) + '</span> / ' + L.fmtHM(hp) + '</p></div></div>';
    }
    h += '</section>';
    // 130時間の枠 と 夜のクエスト
    var satPlan = m.satCount - m.satDoneCount;
    h += '<div class="two" id="pair"><div class="win k-gh"><p><i class="mark"></i>' + tgt + 'の枠</p><p class="c-green">' + L.fmtHM(n.n.doneMin) + '</p></div>' +
      '<div class="win k-sat"><p><i class="mark sat"></i>夜のクエスト</p><p class="c-purple nowrap">' + (m.satDoneCount ? L.fmtHM(m.satDoneMin) + '・' + m.satDoneCount + '回' : '0回') +
      (satPlan && !m.satDoneCount ? '<span class="sub">（予定' + satPlan + '回）</span>' : '') + '</p></div></div>';
    // パーティ（絵はドット絵の段階で入れる）
    var job = L.JOBS[n.job], pet = L.PETS[n.pet], title = A.wornTitle ? A.wornTitle() : null;
    h += '<section class="win" id="party"><h2>パーティ</h2>' + (fire('party', n) || '') +
      '<p>Lv' + n.lv + ' ' + job.name + (title ? ' 「' + esc(title) + '」' : '') + '<span class="sub">　' + pet.form + '「' + pet.name + '」</span></p>' +
      '<div class="barbox"><canvas class="pxbar" data-bar="xp" data-done="' + ((300 - n.toNext) / 300) + '" role="img" aria-label="経験値"></canvas></div>' +
      '<p class="sub">次のレベルまで あと' + L.fmtHM(n.toNext) + '</p></section>';
    // ゴールドの袋
    h += '<section class="win gold" id="gold"><h2>ゴールドの袋（残業の見込み）</h2>';
    if (n.gold == null) h += '<p>' + (A.goldHint ? A.goldHint() : '明細を1枚入れると予測が出ます') + '</p><div class="btns one"><button class="btn" data-act="tab" data-tab="chest">宝箱へ</button></div>';
    else h += '<div class="icrow">' + ic('ic_bag', { k: 2 }) + '<div class="grow"><p><span class="n32 c-gold">約' + L.yen(n.gold) + '</span>円</p><p class="sub">' + esc(A.payWhen ? A.payWhen(n.ym) : (+L.addMonths(n.ym, 1).slice(5, 7)) + '月末ごろ') + ' もらえる見込み</p></div></div>';
    h += '</section>';
    // ポーション と 次のクエスト
    var q = n.next, pot = n.potion;
    h += '<div class="two"><div class="win"><h2>回復ポーション</h2>' + (pot ? '<p class="icrow">' + ic('ic_potion') + '<span>残り<span class="c-red">' + pot.left + '</span>本</span></p>' : '<p>宝箱を開けると分かる</p>') + '</div>' +
      '<button class="win" style="text-align:left" data-act="day" data-date="' + (q ? q.date : A.today()) + '"><h2>次のクエスト</h2>' +
      (q ? (q.now ? '<p>いまクエスト中</p><p>〜' + L.fmtTime(q.e) + '</p>' : '<p>' + L.fmtDate(q.date) + '</p><p>' + L.fmtRange(q.s, q.e) + ' ' + kindName(q.kind, q.date) + '</p>') : '<p class="sub">次の予定はまだカレンダーに無いで</p>') + '</button></div>';
    if (n.qCount) h += '<button class="win warn wide row" style="width:100%;text-align:left" data-act="check"><span class="grow">？ 確かめてほしい日が' + n.qCount + '件あるで</span><span>▶</span></button>';
    if (A.homeMore) h += A.homeMore(n);
    h += each('home', n);
    return h;
  }

  /* ---------- クエスト記録 ---------- */
  function dayTag(d, date) {
    var list = d.list, now = S.now;
    if (d.fail) return '<span class="tag q">！まだカレンダーに書けてへん</span>';
    if (d.mismatch) return '<span class="tag q">カレンダーと違うで</span>';
    if (d.gone) return '<span class="tag q">カレンダーから消えました</span>';
    if (d.q) return '<span class="tag q">？</span>';
    if (list.some(function (x) { return x.edited; })) return '<span class="tag fix">✎直した</span>';
    var work = list.filter(function (x) { return L.isWork(x.kind) && !x.allDay; });
    if (work.length) return work.every(function (x) { return x.e <= now; }) ? '<span class="tag done">済み</span>' : '<span class="tag">予定</span>';
    if (list.some(function (x) { return x.kind === 'leave'; })) return '<span class="tag leave">有休</span>';
    if (list.some(function (x) { return x.kind === 'off'; })) return '<span class="tag">休み</span>';
    return '';
  }
  function entryLine(x, ym) {
    var ed = S.edits[ym] && S.edits[ym][x.key], o = ed && ed.original, h;
    if (x.q === 'unknown') return '<p class="c-orange">？ ' + esc(x.title) + '</p>';
    h = '<p>' + mark(x.kind, x.date) + (x.allDay ? '終日' : L.fmtRange(x.s, x.e)) + ' ' + kindName(x.kind, x.date) + (x.q ? ' <span class="c-orange">？</span>' : '') + '</p>';
    if (x.edited && o && o.start && o.start.length > 10) {
      var os = T.isoToWall(o.start), oe = T.isoToWall(o.end);
      if (os !== x.s || oe !== x.e || L.classify(o.title, ME) !== x.kind) h += '<p class="dim">　予定 ' + L.fmtRange(os, oe) + '</p>';
    }
    return h;
  }
  function vQuests() {
    var cur = A.curYm(), ym = S.qYm || (S.qYm = cur), m = S.comp[ym] || A.recompute(ym), n = L.daysInMonth(ym), today = A.today(), h = '';
    var conf = S.month[ym] && S.month[ym].confirmed, before = ym < A.started();
    h += '<div class="mhead"><button class="btn" data-act="qprev"' + (ym <= A.MIN_YM ? ' disabled' : '') + ' aria-label="前の月">◀</button><h2>' + monthLabel(ym) + (conf ? ' ✓' : '') +
      (before ? '<span class="sub">（旅立ちの前）</span>' : '') + '</h2><button class="btn" data-act="qnext"' + (ym >= L.addMonths(cur, 1) ? ' disabled' : '') + ' aria-label="次の月">▶</button></div>';
    h += '<p class="msum"><span>済み ' + L.fmtHM(m.doneMin) + '</span><span>予定 ' + L.fmtHM(Math.max(0, m.planMin - m.doneMin)) + '</span><span>夜 ' + L.fmtHM(m.satMin) + '</span></p>';
    if (!S.cal[ym]) h += '<p class="empty">' + (S.calState.state === 'loading' ? 'カレンダーを読んでるで…' : 'この月はまだ読んでへんで') + '</p>';
    h += '<ul class="days">';
    for (var i = 1; i <= n; i++) {
      var date = ym + '-' + L.pad(i), d = m.days[date], dw = L.dow(date), dd = '<span class="dd' + (dw === 6 ? ' sat' : dw === 0 ? ' sun' : '') + '"><b>' + i + '</b>（' + L.WD[dw] + '）</span>';
      if (!d) { h += '<li><button class="dayrow none' + (date === today ? ' today' : '') + '" data-act="day" data-date="' + date + '">' + dd + '<span class="ee dim">—</span></button></li>'; continue; }
      h += '<li><button class="dayrow' + (date === today ? ' today' : '') + '" data-act="day" data-date="' + date + '">' + dd + '<span class="ee">' +
        d.list.map(function (x) { return entryLine(x, ym); }).join('') + '</span>' + dayTag(d, date) + '</button></li>';
    }
    h += '</ul>';
    if (ym < cur) h += '<label class="chk"><input type="checkbox" data-act="confirm"' + (conf ? ' checked' : '') + '>この月の記録は確認済み</label>';
    return h;
  }

  /* ---------- 日の詳細（直す画面） ---------- */
  function rowChanged(r) { return r.isNew || r.del || r.restore || r.kind !== r.base.kind || r.s !== r.base.s || r.e !== r.base.e; }
  function dayDirty() { return !!S.day && S.day.rows.some(rowChanged); }
  A.buildDay = function (date) {
    var ym = date.slice(0, 7), m = S.comp[ym] || A.recompute(ym), d = m.days[date], rows = [];
    (d ? d.list : []).forEach(function (x) {
      var ed = S.edits[ym] && S.edits[ym][x.key], o = ed && ed.original;
      var plan = o && o.start && o.start.length > 10 ? { s: T.isoToWall(o.start), e: T.isoToWall(o.end), kind: L.classify(o.title, ME) } : (x.s ? { s: x.s, e: x.e, kind: x.calKind || x.kind } : null);
      rows.push({ key: x.key, x: x, title: x.title, allDay: x.allDay, kind: x.kind, s: x.s, e: x.e, base: { kind: x.kind, s: x.s, e: x.e }, plan: plan,
        added: x.source === 'added', edited: x.edited, restore: false, del: false, isNew: false, next: !!x.e && x.e.slice(0, 10) > date, nextAuto: false, bad: false });
    });
    S.day = { date: date, ym: ym, rows: rows, busy: null };
  };
  function sel(i, f, val, max, step, chg) {
    var h = '<select data-act="time" data-i="' + i + '" data-f="' + f + '" aria-label="' + (f[0] === 's' ? '始まり' : '終わり') + 'の' + (f[1] === 'h' ? '時' : '分') + '"' + (chg ? ' class="chg"' : '') + '>';
    for (var v = 0; v <= max; v += step) h += '<option value="' + v + '"' + (v === val ? ' selected' : '') + '>' + (f[1] === 'm' ? L.pad(v) : v) + '</option>';
    if (val % step) h += '<option value="' + val + '" selected>' + L.pad(val) + '</option>';
    return h + '</select>';
  }
  function timeInputs(i, r) {
    var sh = +r.s.slice(11, 13), sm = +r.s.slice(14, 16), eh = +r.e.slice(11, 13), em = +r.e.slice(14, 16), b = r.plan || r.base;
    var cs = !b || !b.s || r.s.slice(11) !== b.s.slice(11), ce = !b || !b.e || r.e.slice(11) !== b.e.slice(11) || r.next !== (b.e.slice(0, 10) > b.s.slice(0, 10));
    if (r.isNew) cs = ce = false;
    return '<div class="timeline"><span class="lb">始まり</span>' + sel(i, 'sh', sh, 23, 1, cs) + '：' + sel(i, 'sm', sm, 55, 5, cs) + '</div>' +
      '<div class="timeline"><span class="lb">終わり</span>' + sel(i, 'eh', eh, 23, 1, ce) + '：' + sel(i, 'em', em, 55, 5, ce) +
      '<label class="chk"><input type="checkbox" data-act="next" data-i="' + i + '"' + (r.next ? ' checked' : '') + '>翌日</label></div>' +
      (r.next ? '<p class="sub">（翌日 ' + (+r.e.slice(11, 13)) + ':' + r.e.slice(14, 16) + ' まで）</p>' : '') +
      (r.bad ? '<p class="err">終わりが始まりより前やで</p>' : '');
  }
  function rowTag(r) {
    var x = r.x;
    if (r.isNew) return '<span class="tag fix">足した</span>';
    if (x && x.gone) return '<span class="tag q">カレンダーから消えました</span>';
    if (x && (x.write === 'failed' || x.write === 'pending')) return '<span class="tag q">！まだカレンダーに書けてへん</span>';
    if (r.edited || rowChanged(r)) return '<span class="tag fix">✎直した</span>';
    if (r.kind === 'leave') return '<span class="tag leave">有休</span>';
    if (r.kind === 'off') return '<span class="tag">休み</span>';
    if (L.isWork(r.kind) && r.e) return r.e <= S.now ? '<span class="tag done">済み</span>' : '<span class="tag">予定</span>';
    return '';
  }
  function allDaySpan(r) {
    var ev = A.calEvent(S.day.ym, r.key.split('@')[0]);
    if (!ev || L.addDays(ev.start, 1) >= ev.end) return '';
    var a = ev.start, b = L.addDays(ev.end, -1);
    return '（' + (+a.slice(5, 7)) + '/' + (+a.slice(8, 10)) + '〜' + (+b.slice(5, 7)) + '/' + (+b.slice(8, 10)) + '）';
  }
  function vDay() {
    var d = S.day, date = d.date, h = '', anyWork = false;
    var qs = d.rows.filter(function (r) { return r.x && r.x.q && !rowChanged(r); });
    qs.forEach(function (r) { h += checkWin({ ym: d.ym, date: date, x: r.x, list: d.rows.map(function (q) { return q.x; }).filter(Boolean) }); });
    d.rows.forEach(function (r, i) {
      var x = r.x, k = r.kind, cls = k === 'ext' ? 'k-ext' : isSat(k, date) ? 'k-sat' : L.isWork(k) ? 'k-gh' : 'k-rest';
      if (x && x.q === 'unknown' && !rowChanged(r)) return;
      h += '<section class="win ' + cls + '"><h2><span class="grow">' + mark(k, date) + esc(r.title || kindName(k, date)) + '（' + kindLong(k, date) + '）</span>' + rowTag(r) + '</h2>';
      if (r.del) { h += '<p class="sub">保存したら、この1本をカレンダーからも消すで</p><div class="btns one"><button class="btn ghost" data-act="undel" data-i="' + i + '">やめる</button></div></section>'; return; }
      if (x && x.gone) { h += '<p class="sub">カレンダーから消えたから、数えてへんで</p><div class="btns one"><button class="btn" data-act="gonedel" data-i="' + i + '">この記録を消す</button></div></section>'; return; }
      if (x && x.mismatch && !rowChanged(r)) {
        var ev = A.calEvent(d.ym, r.key);
        h += '<p class="c-orange">カレンダーでは ' + (ev ? L.fmtRange(T.isoToWall(ev.start), T.isoToWall(ev.end)) + ' ' + esc(ev.title) : '') + ' になってるで</p>' +
          '<div class="btns"><button class="btn" data-act="mmkeep" data-i="' + i + '">アプリの記録のまま</button><button class="btn" data-act="mmcal" data-i="' + i + '">カレンダーに合わせる</button></div>';
      }
      if (k === 'cancel') { h += '<p class="sub">取り消しの予定やから、数えてへんで</p></section>'; return; }
      if (r.allDay) {
        h += '<p>終日の' + kindName(k, date) + esc(allDaySpan(r)) + '</p><p class="sub">カレンダーの終日の予定はそのままにして、アプリの中だけで覚えるで</p>';
        if (L.isRest(k)) h += '<div class="btns"><button class="btn" data-act="swap" data-i="' + i + '">休み⇔有休 切り替え</button><button class="btn" data-act="worked" data-i="' + i + '">出勤した</button></div>';
      } else if (L.isRest(k)) {
        if (r.plan) h += '<p class="sub">予定 ' + L.fmtRange(r.plan.s, r.plan.e) + '</p>';
        h += '<div class="btns"><button class="btn" data-act="swap" data-i="' + i + '">休み⇔有休 切り替え</button><button class="btn" data-act="worked" data-i="' + i + '">出勤した</button></div>';
      } else if (L.isWork(k) || k === 'unknown') {
        anyWork = anyWork || L.isWork(k);
        if (r.plan && !r.isNew) h += '<p class="sub">予定 ' + L.fmtRange(r.plan.s, r.plan.e) + '</p>';
        h += timeInputs(i, r);
        if (r.added || r.isNew) h += '<div class="btns one"><button class="btn" data-act="del" data-i="' + i + '">この1本を消す</button></div>';
        else h += '<div class="btns"><button class="btn" data-act="absent" data-i="' + i + '">行かなかった</button><button class="btn" data-act="toleave" data-i="' + i + '">有休にした</button></div>';
      }
      if (!r.added && !r.isNew && (r.edited || rowChanged(r)) && !r.restore) h += '<div class="btns one"><button class="btn ghost" data-act="restore" data-i="' + i + '">予定に戻す</button></div>';
      h += '</section>';
    });
    if (!d.rows.length) h += '<p class="empty">この日の予定は無いで</p>';
    if (anyWork) h += '<div class="btns"><button class="btn" data-act="dayoff">この日は休んだ</button><button class="btn" data-act="dayleave">この日は有休</button></div>';
    h += '<div class="btns one"><button class="btn" data-act="add">＋ この日に1本足す</button></div>';
    return h;
  }
  function setTimes(r, date) {      // 翌日の印と終わりの日付をそろえる
    var shm = r.s.slice(11), ehm = r.e.slice(11);
    if (ehm <= shm && !r.next) { if (r.userNext === false) { r.bad = true; } else { r.next = true; r.nextAuto = true; r.bad = false; } }
    else if (ehm > shm && r.next && r.nextAuto) { r.next = false; r.nextAuto = false; r.bad = false; }
    else r.bad = ehm <= shm && !r.next;
    r.s = date + 'T' + shm; r.e = (r.next ? L.addDays(date, 1) : date) + 'T' + ehm;
    r.restore = false;
  }

  /* ---------- 1本足す・出勤した（シート） ---------- */
  function renderSheet() {
    var el = $('sheet'), sh = S.sheet;
    el.hidden = !sh;
    if (!sh) { el.innerHTML = ''; return; }
    if (sh.v !== 'add') { el.innerHTML = '<div class="body">' + ((A.sheetHtml && A.sheetHtml(sh)) || fire('sheet', sh) || '') + '</div>'; return; }
    var h = '<div class="body"><h2 class="c-gold">どのクエスト？</h2>';
    [['gh', '出勤（GH勤務）'], ['ext', '遠征（外部支援）'], ['night', '夜勤']].forEach(function (k) {
      h += '<button class="btn pick" data-act="addkind" data-kind="' + k[0] + '" aria-pressed="' + (sh.kind === k[0]) + '">' + mark(k[0], S.day.date) + k[1] + '</button>';
    });
    h += '<p class="sub">　↑ 夜勤は、土曜に始まると夜のクエストになるで</p>';
    if (sh.kind) h += timeInputs('sheet', sh.r);
    h += '<div class="btns"><button class="btn ghost" data-act="sheetclose">やめる</button><button class="btn main" data-act="addok"' + (!sh.kind || sh.r.bad ? ' disabled' : '') + '>足す</button></div></div>';
    el.innerHTML = h;
  }
  function openAdd(target) {
    var date = S.day.date, now = L.wallToMin(S.now), m5 = Math.round((now % 1440) / 5) * 5 % 1440, s = date + 'T' + L.pad(Math.floor(m5 / 60)) + ':' + L.pad(m5 % 60);
    var e = L.minToWall(L.wallToMin(s) + 60);
    var r = { s: s, e: e, next: e.slice(0, 10) > date, nextAuto: true, bad: false, isNew: true };
    S.sheet = { v: 'add', kind: null, target: target, r: r };
    renderSheet();
  }

  /* ---------- 確かめて ---------- */
  function checkWin(q) {
    var x = q.x, h = '<section class="win warn"><h2>' + L.fmtDate(q.date) + '</h2>', at = ' data-ym="' + q.ym + '" data-key="' + esc(x.key) + '"';
    if (x.q === 'unknown') {
      h += '<p>「' + esc(x.title) + '」' + (x.allDay ? '（終日）' : L.fmtRange(x.s, x.e)) + ' って何？</p>' +
        (x.allDay ? '' : '<div class="btns"><button class="btn" data-act="qgh"' + at + '>勤務（GH）</button><button class="btn" data-act="qext"' + at + '>勤務（遠征）</button></div>') +
        '<div class="btns one"><button class="btn" data-act="qnot"' + at + '>自分の予定ではない</button></div>';
    } else {
      var rest = q.list.filter(function (r) { return !r.gone && L.isRest(r.kind) && (r.allDay || (r.s < x.e && x.s < r.e)); })[0];
      h += '<p>' + (rest && rest.allDay ? '終日「' + esc(rest.title) + '」やのに、' : rest ? '「' + esc(rest.title) + '」' + L.fmtRange(rest.s, rest.e) + ' と重なって、' : '') + '<br>' +
        kindName(x.kind, x.date) + ' ' + L.fmtRange(x.s, x.e) + ' が残ってるで</p>' +
        '<div class="btns"><button class="btn" data-act="qworked"' + at + '>勤務した</button><button class="btn" data-act="qrested"' + at + '>休んだ</button></div>';
    }
    return h + '</section>';
  }
  function vCheck() {
    var list = A.qList();
    if (!list.length) return '<p class="empty">ぜんぶ確かめたで</p>';
    return list.map(checkWin).join('');
  }
  function findEntry(ym, key) { var m = S.comp[ym], out = null; if (m) m.entries.forEach(function (x) { if (x.key === key) out = x; }); return out; }

  /* ---------- 全画面（この端末だけの好み。開いて最初にさわった時に入る） ---------- */
  var FS = { want: false, bad: false, why: '', no: false };
  try { FS.want = localStorage.getItem('tomori-full') === '1'; FS.no = localStorage.getItem('tomori-full-no') === '1'; } catch (e) {}
  // アプリの中の画面（WebView）で開いているか。ここでは全画面を断られることが多い
  function inApp() { var ua = navigator.userAgent || ''; return /\bwv\)/.test(ua) || (/Android/.test(ua) && /Version\/\d/.test(ua) && /Chrome\//.test(ua)); }
  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function fsCan() {
    var el = document.documentElement;
    return !!(el.requestFullscreen || el.webkitRequestFullscreen) && document.fullscreenEnabled !== false && document.webkitFullscreenEnabled !== false;
  }
  function fsBad(b, why) {
    FS.why = b ? why || '' : '';
    if (FS.no !== b) { FS.no = b; try { localStorage.setItem('tomori-full-no', b ? '1' : '0'); } catch (e) {} }   // 断られた画面では、次から題名の画面を出さない
    if (FS.bad === b) return;
    FS.bad = b; var v = top(); if (v && v.v === 'gear') A.renderAll();
  }
  function fsEnter() {
    if (fsEl()) return;
    var el = document.documentElement, fn = el.requestFullscreen || el.webkitRequestFullscreen, p;
    function code(e) { return e && e.name === 'NotAllowedError' ? '1' : e && e.name === 'TypeError' ? '2' : '3'; }
    if (!fn || !fsCan()) { fsBad(true, '0'); return; }
    try { p = fn.call(el, { navigationUI: 'hide' }); } catch (e) { fsBad(true, code(e)); return; }
    if (p && p.then) p.then(function () { fsBad(false); }, function (e) { fsBad(true, code(e)); });
  }
  function fsExit() {
    var fn = document.exitFullscreen || document.webkitExitFullscreen, p;
    if (!fsEl() || !fn) return;
    try { p = fn.call(document); if (p && p.then) p.then(null, function () {}); } catch (e) {}
  }
  A.fullState = function () { return { want: FS.want, on: !!fsEl(), can: fsCan(), bad: FS.bad }; };
  function fullHtml() {
    var h = '<span class="toggle"><button data-act="full" data-v="1" aria-pressed="' + FS.want + '">オン</button><button data-act="full" data-v="0" aria-pressed="' + !FS.want + '">オフ</button></span>';
    if (!FS.want) return h;
    if (!(FS.bad || FS.no || !fsCan())) return h + '<p class="sub">次に開いた時から、題名の画面をさわると全画面で始まるで</p>';
    var wv = inApp();                                                                    // しるし: W＝アプリの中 B＝ブラウザ ／ 0＝しくみが無い 1＝断られた 2・3＝ほかの理由
    h += '<p class="sub">この画面では全画面にできないみたい' + (wv ? '<br>Claudeのアプリの中で開いてるみたい。Chromeで開くと全画面にできるで' : '') +
      '（しるし ' + (wv ? 'W' : 'B') + (fsCan() ? FS.why || '1' : '0') + '）</p>';
    return h;
  }
  // 題名の画面: 全画面がオンの時、開いて最初に出す。全画面は「押した時」にしか始められないので、ここを入口にする
  S.gate = FS.want && !FS.no && fsCan();
  function renderGate() {
    var el = $('gate');
    if (!el) return;
    if (!S.gate) { el.hidden = true; el.innerHTML = ''; return; }
    el.innerHTML = '<button class="gatebtn" data-act="gate"><img src="title.png" alt="" width="288" height="288">' +
      '<span class="gt">灯竜トモリと<br>十二の灯</span><span class="gs">さわって はじめる</span></button>';
    el.hidden = false;
  }
  // 最初のタップで全画面に入る（断られたら、その回はもう頼まない）
  document.addEventListener('click', function (ev) {
    if (!FS.want || FS.bad || FS.no || fsEl() || (ev.target.closest && ev.target.closest('[data-act="full"]'))) return;
    fsEnter();
  }, true);

  /* ---------- 設定 ---------- */
  function tog(key, opts) {
    var cur = S.settings[key];
    return '<span class="toggle">' + opts.map(function (o) { return '<button data-act="set" data-k="' + key + '" data-v="' + o[0] + '" aria-pressed="' + (String(cur) === String(o[0])) + '">' + o[1] + '</button>'; }).join('') + '</span>';
  }
  function setRow(label, body) { return '<div class="set"><span class="lb">' + label + '</span>' + body + '</div>'; }
  function vGear() {
    var s = S.settings, h = '', t, fails = A.failList().length;
    var opt = ''; for (t = 60; t <= 200; t += 5) opt += '<option value="' + t + '"' + (t === s.targetHours ? ' selected' : '') + '>' + t + '時間</option>';
    if (s.targetHours % 5 || s.targetHours < 60 || s.targetHours > 200) opt += '<option value="' + s.targetHours + '" selected>' + s.targetHours + '時間</option>';
    h += fire('gearname') || '';
    h += setRow('目標時間', '<select data-act="target" aria-label="目標時間">' + opt + '</select>');
    h += setRow('休憩の引き方', tog('breakRule', [['gh8h1h', '1日8時間以上なら1時間引く'], ['none', '引かない']]));
    h += setRow('有給の日の数え方', tog('leaveHours', [['zero', '0時間'], ['planned', 'その日の予定の時間ぶん']]));
    h += setRow('残業に数える範囲', tog('overtimeScope', [['satNight', '土曜夜勤だけ'], ['satNightPlusOver', s.targetHours + '時間を超えた分も']]));
    h += setRow('出勤日数の数え方（明細と比べる）', tog('workdayRule', [['null', '最初の明細で合った方'], ['withLeave', '有休も入れる'], ['withoutLeave', '入れない']]));
    h += setRow('ボスのHPの割合と名前', '<button class="btn" data-act="gearboss">開く</button>');
    h += setRow('国の順番', tog('countryOrder', [['random', 'ランダム'], ['fixed', '固定']]));
    h += setRow('BGM', tog('bgm', [['true', 'オン'], ['false', 'オフ']]) + (A.volHtml ? A.volHtml('bgm') : ''));
    h += setRow('効果音', tog('se', [['true', 'オン'], ['false', 'オフ']]) + (A.volHtml ? A.volHtml('se') : ''));
    h += setRow('動きを減らす', tog('reduceMotion', [['auto', '端末に従う'], ['on', '減らす'], ['off', '減らさない']]));
    h += setRow('全画面', fullHtml());
    h += setRow('物語をAIで磨く', tog('storyAI', [['true', 'オン'], ['false', 'オフ']]));
    var ig = [];
    Object.keys(S.ignore.series).forEach(function (id) { ig.push(['series', id, typeof S.ignore.series[id] === 'string' ? S.ignore.series[id] + '（くり返し）' : 'くり返しの予定']); });
    Object.keys(S.ignore.titles).forEach(function (id) { ig.push(['titles', id, id]); });
    h += setRow('「自分の予定ではない」にした予定', ig.length ? ig.map(function (x) {
      return '<div class="row"><span class="grow">' + esc(x[2]) + '</span><button class="btn" data-act="unignore" data-type="' + x[0] + '" data-id="' + esc(x[1]) + '">外す</button></div>';
    }).join('') : '<span class="sub">まだ無いで</span>');
    h += '<div class="btns one"><button class="btn" data-act="reload">カレンダーをもう一度読む</button>' +
      '<button class="btn" data-act="retrywrites"' + (fails ? '' : ' disabled') + '>書き戻しに失敗した予定をもう一度</button>' + (fails ? '' : '<p class="sub center">失敗した予定はないで</p>') + '</div>';
    return h;
  }
  function vGearBoss() {
    var s = S.settings, ym = A.curYm(), hps = L.bossHp(A.targetOf(ym), s.bossRatio), h = '<section class="win"><h2>HPの割合</h2>';
    s.bossRatio.forEach(function (r, i) {
      h += '<div class="timeline"><span class="lb">' + (i + 1) + '体目</span><input type="number" inputmode="numeric" min="1" max="999" data-act="ratio" data-i="' + i + '" value="' + r + '" aria-label="' + (i + 1) + '体目の割合"></div>';
    });
    h += '<p class="sub" style="margin-top:8px">今月のHP: ' + hps.map(function (x) { return L.fmtHM(x * 60); }).join('・') + '</p></section>';
    if (A.bossNamesHtml) h += A.bossNamesHtml(ym);
    return h;
  }

  /* ---------- ひとこと・小窓 ---------- */
  var toastT = null;
  A.toast = function (text) {
    var el = $('toast'); el.textContent = text; el.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { el.hidden = true; }, 2000);
  };
  A.ask = function (text, yes, no, onYes, onNo) {
    S.dialog = { onYes: onYes, onNo: onNo };
    $('dialog').innerHTML = '<div class="body" role="alertdialog" aria-modal="true"><p>' + esc(text) + '</p><div class="btns"><button class="btn ghost" data-act="dno">' + esc(no) + '</button><button class="btn main" data-act="dyes">' + esc(yes) + '</button></div></div>';
    $('dialog').hidden = false;
  };
  function closeDialog() { $('dialog').hidden = true; $('dialog').innerHTML = ''; var d = S.dialog; S.dialog = null; return d; }

  /* ---------- 画面の行き来（端末の「戻る」でも1つ戻る） ---------- */
  A.push = function (v) {
    S.stack.push(v);
    try { history.pushState({ n: S.stack.length }, '', v.v === 'gear' ? '#gear' : '#' + v.v); } catch (e) {}
    A.renderAll();
  };
  function pop() { var gone = S.stack.pop(); if (gone && A.onPop) A.onPop(gone); if (!top() || top().v !== 'day') S.day = top() && top().v === 'day' ? S.day : null; A.renderAll(); }
  // 画面の重なりを自分で減らした時に、「戻る」の履歴も同じ数だけ減らす
  A.dropHistory = function (n) { if (n > 0) { S.skipPop = (S.skipPop || 0) + 1; try { history.go(-n); } catch (e) { S.skipPop--; } } };
  A.top = top;
  A.back = function (force) {
    var v = top();
    if (!v) return;
    if (v.v === 'day' && !force && dayDirty() && !(S.day && S.day.busy)) {
      A.ask('直したところ、保存する？', '保存する', '保存しない', function () { saveDay(); }, function () { A.back(true); });
      return;
    }
    if (!force && A.leave && A.leave(v, function () { A.back(true); })) return;
    S.popping = true;
    try { history.back(); } catch (e) { S.popping = false; pop(); }
    setTimeout(function () { if (S.popping) { S.popping = false; pop(); } }, 250);
  };
  window.addEventListener('popstate', function () {
    if (S.skipPop) { S.skipPop--; return; }
    if (S.popping) { S.popping = false; pop(); return; }
    if (S.dialog) { closeDialog(); try { history.pushState({}, '', location.hash); } catch (e) {} return; }
    if (S.sheet) { S.sheet = null; renderSheet(); try { history.pushState({}, '', location.hash); } catch (e) {} return; }
    var v = top();
    if (!v) return;
    if ((v.v === 'day' && dayDirty()) || (A.leaveNeeded && A.leaveNeeded(v))) { try { history.pushState({}, '', '#' + v.v); } catch (e) {} A.back(); return; }
    pop();
  });
  A.openDay = function (date) { A.buildDay(date); A.push({ v: 'day', date: date }); };

  async function saveDay() {
    var d = S.day;
    if (!d || d.busy || d.rows.some(function (r) { return r.bad; })) return;
    var rows = d.rows.filter(rowChanged).map(function (r) {
      return { key: r.key, isNew: r.isNew, kind: r.kind, s: r.s, e: r.e, restore: r.restore, del: r.del, changed: true, title: r.title };
    });
    var keys = A.applyDay(d.date, rows), res = { fail: 0 };
    if (keys.length) {
      d.busy = { i: 1, n: keys.length }; renderFoot(); A.renderBanner();
      res = await A.flush(d.ym, keys, function (i, n) { d.busy = { i: i + 1, n: n }; renderFoot(); });
      d.busy = null;
    }
    A.settle();
    A.buildDay(d.date);
    if (!res.fail) A.toast(keys.length ? 'カレンダーも直したで' : '保存したで');
    A.back(true);
  }
  A.saveDay = saveDay;
  async function quick(ym, date, rows, okText) {          // 「？」の答えなど、その場で保存する
    var keys = A.applyDay(date, rows), res = { fail: 0 };
    if (keys.length) res = await A.flush(ym, keys);
    A.settle();
    if (S.day && S.day.date === date) A.buildDay(date);
    if (!res.fail && okText) A.toast(okText);
    A.renderAll();
  }

  /* ---------- 押した時 ---------- */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-act]');
    if (!b || b.tagName === 'SELECT' || (b.tagName === 'INPUT')) {
      if (ev.target.id === 'sheet') { S.sheet = null; renderSheet(); }
      return;
    }
    if (b.disabled) return;
    var act = b.dataset.act, d = S.day, r = d && b.dataset.i != null ? d.rows[+b.dataset.i] : null, x;
    if ((A.onAct && A.onAct(act, b, ev)) || fire('act', act, b, ev)) return;
    switch (act) {
      case 'tab': S.tab = b.dataset.tab; if (S.tab === 'quests') S.qYm = A.curYm(); try { localStorage.setItem('tomori-tab', S.tab); } catch (e) {} A.renderAll(); break;
      case 'gear': A.push({ v: 'gear' }); break;
      case 'gearboss': A.push({ v: 'gearboss' }); break;
      case 'back': A.back(); break;
      case 'reboot': A.boot(); break;
      case 'start': A.start(); break;
      case 'banclose': closed[$('banner').dataset.id] = 1; A.renderBanner(); break;
      case 'reload': A.refresh().then(function (ok) { if (ok) A.toast('カレンダーを読み直したで'); }); break;
      case 'retrysaves': A.retrySaves(); break;
      case 'retrywrites': A.retryWrites().then(function (fail) { if (!fail) A.toast('カレンダーも直したで'); }); break;
      case 'check': A.push({ v: 'check' }); break;
      case 'day': A.openDay(b.dataset.date); break;
      case 'qprev': case 'qnext':
        S.qYm = L.addMonths(S.qYm, act === 'qprev' ? -1 : 1); A.renderAll();
        if (!S.cal[S.qYm] || S.qYm >= A.curYm() || !S.synced[S.qYm]) A.syncMonth(S.qYm).then(A.renderAll);     // 前の月も、開いている間に1回は読み直す
        break;
      case 'absent': r.kind = 'off'; r.restore = false; A.renderAll(); break;
      case 'toleave': r.kind = 'leave'; r.restore = false; A.renderAll(); break;
      case 'swap': r.kind = r.kind === 'off' ? 'leave' : 'off'; r.restore = false; A.renderAll(); break;
      case 'restore': r.restore = true; if (r.plan) { r.kind = r.plan.kind; r.s = r.plan.s; r.e = r.plan.e; r.next = r.e.slice(0, 10) > d.date; } else r.kind = r.x.calKind || r.kind; r.bad = false; A.renderAll(); break;
      case 'del':
        A.ask('この1本を消す？ カレンダーからも消えるで', '消す', 'やめる', function () { if (r.isNew) d.rows.splice(d.rows.indexOf(r), 1); else r.del = true; A.renderAll(); });
        break;
      case 'undel': r.del = false; A.renderAll(); break;
      case 'gonedel': case 'mmcal': A.followCal(d.ym, r.key); A.buildDay(d.date); A.renderAll(); break;
      case 'mmkeep': A.keepApp(d.ym, r.key); A.buildDay(d.date); A.renderAll(); break;
      case 'dayoff': case 'dayleave':
        d.rows.forEach(function (q) { if (!q.allDay && !q.del && L.isWork(q.kind)) { if (q.isNew) q.gone = true; else { q.kind = act === 'dayoff' ? 'off' : 'leave'; q.restore = false; } } });
        d.rows = d.rows.filter(function (q) { return !q.gone; });
        A.renderAll(); break;
      case 'add': openAdd(null); break;
      case 'worked': openAdd(+b.dataset.i); break;
      case 'addkind': S.sheet.kind = b.dataset.kind; renderSheet(); break;
      case 'sheetclose': S.sheet = null; renderSheet(); break;
      case 'addok':
        var sh = S.sheet, t = sh.target != null ? d.rows[sh.target] : null;
        if (t && !t.allDay) { t.kind = sh.kind; t.s = sh.r.s; t.e = sh.r.e; t.next = sh.r.next; t.restore = false; }
        else d.rows.push({ key: 'add-' + A.clockMs().toString(36) + Math.floor(Math.random() * 1e6).toString(36), x: null, title: L.workTitle(sh.kind, ME), allDay: false,
          kind: sh.kind, s: sh.r.s, e: sh.r.e, base: {}, plan: null, added: true, edited: false, restore: false, del: false, isNew: true, next: sh.r.next, nextAuto: false, bad: false });
        S.sheet = null; A.renderAll(); break;
      case 'saveday': saveDay(); break;
      case 'dyes': x = closeDialog(); if (x && x.onYes) x.onYes(); break;
      case 'dno': x = closeDialog(); if (x && x.onNo) x.onNo(); break;
      case 'qworked': x = findEntry(b.dataset.ym, b.dataset.key); if (x) { A.answerWorked(b.dataset.ym, x); if (d) A.buildDay(d.date); A.renderAll(); } break;
      case 'qgh': case 'qext': x = findEntry(b.dataset.ym, b.dataset.key); if (x) { A.answerKind(b.dataset.ym, x, act === 'qgh' ? 'gh' : 'ext'); if (d) A.buildDay(d.date); A.renderAll(); } break;
      case 'qnot': x = findEntry(b.dataset.ym, b.dataset.key); if (x) { A.ignoreEvent(x); if (d) A.buildDay(d.date); A.renderAll(); A.toast('もう出さへんようにしたで'); } break;
      case 'qrested': x = findEntry(b.dataset.ym, b.dataset.key); if (x) quick(b.dataset.ym, x.date, [{ key: x.key, kind: 'off', s: x.s, e: x.e, changed: true }], 'カレンダーも直したで'); break;
      case 'set':
        var v = b.dataset.v; A.setSetting(b.dataset.k, v === 'true' ? true : v === 'false' ? false : v === 'null' ? null : v);
        if (A.onSetting) A.onSetting(b.dataset.k);
        A.renderAll(); A.toast('変えたで'); break;
      case 'gate': S.gate = false; renderGate(); A.renderAll(); break;
      case 'full':
        FS.want = b.dataset.v === '1'; FS.bad = false; FS.no = false; FS.why = '';
        try { localStorage.setItem('tomori-full-no', '0'); } catch (e) {}
        try { localStorage.setItem('tomori-full', FS.want ? '1' : '0'); } catch (e) {}
        if (FS.want) fsEnter(); else fsExit();
        A.renderAll(); A.toast('変えたで'); break;
      case 'unignore': A.unignore(b.dataset.type, b.dataset.id).then(function () { A.toast('外したで'); }); break;
    }
  });
  document.addEventListener('change', function (ev) {
    var b = ev.target.closest('[data-act]');
    if (!b) return;
    var act = b.dataset.act, d = S.day;
    if ((A.onChange && A.onChange(act, b, ev)) || fire('change', act, b, ev)) return;
    if (act === 'time' || act === 'next') {
      var r = b.dataset.i === 'sheet' ? S.sheet.r : d.rows[+b.dataset.i], date = d.date;
      if (act === 'next') { r.next = b.checked; r.nextAuto = false; r.userNext = b.checked; }
      else {
        var f = b.dataset.f, v = L.pad(+b.value);
        if (f === 'sh') r.s = r.s.slice(0, 11) + v + r.s.slice(13); else if (f === 'sm') r.s = r.s.slice(0, 14) + v;
        else if (f === 'eh') r.e = r.e.slice(0, 11) + v + r.e.slice(13); else r.e = r.e.slice(0, 14) + v;
        if (r.userNext === false) r.userNext = undefined;
      }
      setTimes(r, date);
      if (b.dataset.i === 'sheet') renderSheet(); else A.renderAll();
    } else if (act === 'confirm') { A.setConfirmed(S.qYm, b.checked); A.renderAll(); }
    else if (act === 'target') { A.setSetting('targetHours', +b.value); A.renderAll(); A.toast('変えたで'); }
    else if (act === 'ratio') {
      var arr = S.settings.bossRatio.slice(), n = Math.round(+b.value);
      if (n >= 1 && n <= 999) { arr[+b.dataset.i] = n; A.setSetting('bossRatio', arr); A.toast('変えたで'); }
      A.renderAll();
    }
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) A.tick(); });

  // 画面の幅から1ドットの大きさを決めて、枠の絵を作り直す（向きを変えた時・幅が変わった時も）
  function fit() {
    if (!window.PX) return;
    var changed = PX.calc();
    if (changed || !fit.done) { PX.applyFrames(); fit.done = true; }
    PX.mount(document);
  }
  A.init = function () {
    fit(); renderGate();
    if (window.PX) { PX.start(); window.addEventListener('resize', fit); }
    try { var t = localStorage.getItem('tomori-tab'); if (t && TABS.some(function (x) { return x[0] === t; })) S.tab = t; } catch (e) {}
    setInterval(A.tick, 30000);
    A.boot().then(function () { if (location.hash === '#gear' && S.boot === 'ready' && !top()) { S.stack.push({ v: 'gear' }); A.renderAll(); } });
  };
})();
