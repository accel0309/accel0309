/* 画面: ぼうけん（ホーム）・クエスト記録・日ごとの直し・設定 */
(function (root) {
  'use strict';
  var L = root.L, W = root.W, PX = root.PX, SND = root.SND, TT = root.TT, A = root.A, S = A.S;
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pct(x) { return (Math.max(0, Math.min(1, x || 0)) * 100).toFixed(1) + '%'; }
  var fmtH = L.fmtH;
  A.esc = esc; A.pct = pct; A.$ = $;

  var TABS = [['home', 'ぼうけん', 'i_home'], ['quest', 'クエスト', 'i_quest'], ['chest', '宝箱', 'i_chest'], ['map', 'ちず', 'i_map'], ['book', '本', 'i_book']];
  var TTL = { home: '灯竜トモリと十二の灯', quest: 'クエスト記録', chest: '宝箱', map: 'ちず', book: '物語の本' };
  var KIND = { gh: ['gh', 'GH'], ext: ['ext', '遠征'], sat: ['sat', '夜'] };

  /* ---------- 上と下 ---------- */
  function renderTop() {
    $('ttl').textContent = TTL[S.tab] || TTL.home;
    if (!$('gear').firstChild) $('gear').innerHTML = PX.tag('i_gear', 1);
    TABS.forEach(function (x) {
      var b = $('tab-' + x[0]);
      if (!b.firstChild) b.innerHTML = PX.tag(x[2], 1) + '<span>' + x[1] + '</span>';
      if (x[0] === S.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }
  var CAL_MSG = {
    needs_reauth: 'Googleカレンダーのつなぎ直しが要るで（claude.ai の設定 → コネクタ）。',
    server_not_connected: 'Googleカレンダーがつながってへん（claude.ai の設定 → コネクタ で確かめてな）。',
    selection_required: 'Googleカレンダーが2つ以上あるみたい。出てくる画面で1つ選んでな。',
    not_in_manifest: 'このアプリにカレンダーを使う許可がまだ無いで。',
    approval_required: 'カレンダーを使う許可がまだやで。',
    consent_required: 'カレンダーを使う許可がまだやで。',
    not_granted: 'このアプリにカレンダーを使う許可がまだ無いで。',
    blocked_by_policy: 'カレンダーのこの操作は、今は使われへん。',
    capability_disabled: 'この画面からはカレンダーにつながれへん。Claudeアプリの中で開き直してな。',
    no_config: '読むカレンダーが決まってへん（config.js が無い）。',
    response_too_large: '予定が多すぎて一度に読めへんかった。',
    server_unavailable: 'カレンダーに届かへんかった。少し待ってからもう一度。',
    tool_error: 'カレンダーから読めへんかった。'
  };
  A.renderBanner = function () {
    var rows = [];
    if (S.boot === 'nohost') rows.push('この画面は Claude の中で開くと動くで。');
    if (S.slow) rows.push('<span class="spin"></span>データにまだ届かへん…つながったら自動で続くで。');
    if (S.boot === 'ready' && S.ro) rows.push(S.noStore ? '保存先が使われへんから、今は見るだけやで（直したことは残らへん）。' : '保存先を確かめてるところ。今は見るだけやで。');
    if (S.data.state === 'error') rows.push('<span class="grow">絵と物語のデータを読めへんかった（数字は見られるで）。</span><button type="button" class="btn small" data-act="redata">もう一度読む</button>');
    if (S.cal.state === 'loading') rows.push('<span class="spin"></span>' + (+S.cal.ym.slice(5, 7)) + '月のカレンダーを読み込み中…');
    if (S.cal.state === 'error') rows.push('<span class="grow">' + (CAL_MSG[S.cal.code] || 'カレンダーを読めへんかった。') + '</span><button type="button" class="btn small" data-act="resync">もう一度読む</button>');
    if (S.saveErr) rows.push('<span class="grow">' + (S.saveErr === 'quota_exceeded' ? '保存できる量がいっぱいで、保存できへんかった。' : '保存できへんかった。') + '</span><button type="button" class="btn small" data-act="resave">もう一度保存</button>');
    $('banner').innerHTML = rows.map(function (r) { return '<div class="brow">' + r + '</div>'; }).join('');
  };
  var framed = false;
  function frames() {           // 窓の枠の絵が読めたら、絵の枠に替える
    if (framed || !PX.spr.f_win || !Object.keys(PX.pal).length) return;
    var st = document.documentElement.style;
    ['win', 'paper', 'gold'].forEach(function (n) { if (PX.spr['f_' + n]) st.setProperty('--f-' + n, 'url(' + PX.url('f_' + n) + ')'); });
    document.documentElement.classList.add('pxon');
    framed = true;
  }
  A.renderAll = function () {
    frames();
    renderTop(); A.renderBanner();
    var main = $('main'), top = main.scrollTop, world = A.worldOk() && S.boot !== 'loading';
    var html = S.boot === 'loading' ? loadingHtml() : S.tab === 'quest' ? questHtml() : S.tab === 'chest' ? A.chestHtml() :
      S.tab === 'map' ? (world ? A.mapHtml() : waitHtml()) : S.tab === 'book' ? (world ? A.bookHtml() : waitHtml()) : homeHtml();
    main.className = S.tab === 'map' && world ? 'mapmode' : '';
    main.innerHTML = html;
    main.scrollTop = top;
    if (S.tab === 'map' && world) A.mapPaint();
    A.renderModal();
    PX.paint(document);
    document.documentElement.classList.toggle('still', A.still());
    A.syncTune();
  };
  // 動きを減らす（端末の設定か、このアプリの設定）
  A.still = function () {
    var os = false;
    try { os = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    return !!(os || (S.st && S.st.settings.reduce));
  };
  function loadingHtml() {
    return '<section class="box center"><div class="row" style="justify-content:center">' + PX.tag('i_bookbig', 2) + '</div><div><span class="spin"></span>冒険の書を ひらいています…</div><div class="cap">カレンダーと記録を読み込んでるで</div></section>';
  }
  function waitHtml() {
    return '<section class="box center"><div>' + (S.data.state === 'error' ? '絵と物語のデータを読めへんかった' : '<span class="spin"></span>じゅんび中…') + '</div>' +
      (S.data.state === 'error' ? '<button type="button" class="btn" data-act="redata">もう一度読む</button>' : '') + '</section>';
  }
  var toastT = null;
  A.toast = function (msg) {
    var el = $('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); el.style.cssText = 'position:fixed;left:16px;right:16px;bottom:76px;z-index:30;background:#f6eed8;color:#060818;padding:10px 12px;border:3px solid #8c7648;text-align:center'; document.body.appendChild(el); }
    el.textContent = msg; el.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { el.hidden = true; }, 3200);
  };

  /* ---------- ぼうけん（ホーム） ---------- */
  function homeHtml() {
    var st = S.st, cur = A.curYm(), c = S.comp[cur], set = st.settings, T = set.target * 60, mo = +cur.slice(5, 7);
    var done = c ? c.done130 : 0, plan = c ? c.plan130 : 0, end = done + plan, scale = Math.max(T, end, 1);
    var remain = T - done, gap = T - end, p = A.progress(), world = A.worldOk(), at = world ? A.at(cur) : null, cty = at && at.c, h = '';

    if (cty) {
      var sh = st.shards[cty.id];
      h += '<section class="box tight"><div class="country">' + PX.tag(sh && sh.lit ? 'i_shard' : 'i_shard0', 1) +
        '<div class="grow"><div class="cap">' + mo + '月の国' + (at.lap >= 2 ? ' <span class="badge night">' + at.lap + '周め・夜</span>' : '') + '</div><div class="nm">' + esc(cty.name) + '</div></div>' +
        '<button type="button" class="btn small" data-act="tab" data-tab="map">ちずを見る</button></div></section>';
    }
    h += '<section class="box"><h2>' + mo + '月の道のり（目標 ' + set.target + '時間）</h2>';
    h += '<div class="bar" role="img" aria-label="働いた ' + fmtH(done) + '時間、予定を入れて ' + fmtH(end) + '時間、目標 ' + set.target + '時間">' +
      '<i class="plan" style="width:' + pct(end / scale) + '"></i><i class="done" style="width:' + pct(done / scale) + '"></i>' +
      (end > T ? '<i class="goal" style="left:' + pct(T / scale) + '"></i>' : '') + '</div>';
    h += '<div class="legend"><span><b style="background:var(--green)"></b>働いた分</span><span><b style="background:var(--green2)"></b>これからの予定</span></div>';
    h += '<div class="stat"><span>働いた</span><span class="num"><b class="n36 green">' + fmtH(done) + '</b>時間 / ' + set.target + '時間</span></div>';
    if (!c) h += '<div class="cap">カレンダーをまだ読めてへん。読めたら数字が入るで。</div>';
    else {
      if (remain > 0) h += '<div class="stat"><span>' + set.target + '時間まで あと</span><span class="num"><b class="n36">' + fmtH(remain) + '</b>時間</span></div>';
      else h += '<div class="mid gold">' + set.target + '時間に届いた！ おかわり ＋' + fmtH(-remain) + '時間</div>';
      h += '<div class="stat"><span>予定どおりなら月末</span><span class="num"><b class="n32">' + fmtH(end) + '</b>時間</span></div>';
      if (remain > 0) h += '<div class="right">予定どおりなら ' + (gap > 0 ? '<span class="gold">あと' + fmtH(gap) + '時間ぶん 予定が要る</span>' : '<span class="green">届く</span>') + '</div>';
    }
    h += '</section>';

    var sat = c ? c.sat : [0, 0], satN = c ? c.satN : [0, 0];
    h += '<section class="two"><div class="box tight"><div class="green">今月の冒険</div><div class="cap">GH勤務＋外部支援</div><div class="num"><span class="mid">' + fmtH(done) + '</span>時間</div><div class="cap">目標 ' + set.target + '時間</div></div>' +
      '<div class="box tight"><div class="purple">夜のクエスト</div><div class="cap">土曜夜勤（別の枠）</div><div class="num"><span class="mid">' + fmtH(sat[0]) + '</span>時間・' + satN[0] + '回</div><div class="cap">予定 ' + fmtH(sat[1]) + '時間・' + satN[1] + '回</div></div></section>';

    // いま向き合っている影（ボス）
    if (cty) {
      var hps = A.trailFor(cur).hps, bs = L.bossState(hps, done);
      if (bs.idx < hps.length) {
        var b = cty.bosses[bs.idx];
        h += '<section class="box"><div class="row">' + PX.tag(b.spr, bs.idx === 5 ? 2 : 3, b.sw, 'float') + '<div class="grow" style="display:flex;flex-direction:column;gap:4px">' +
          '<div class="cap">いま向き合っている影（' + (bs.idx + 1) + '/' + hps.length + '体め）</div><div>' + esc(b.name) + '</div>' +
          '<div class="bar hp" role="img" aria-label="影の強さ のこり ' + fmtH(bs.left) + '時間"><i class="done" style="width:' + pct(bs.left / bs.hp) + '"></i></div>' +
          '<div class="cap num">HP のこり ' + fmtH(bs.left) + ' / ' + fmtH(bs.hp) + '（時間）</div></div></div></section>';
      } else {
        h += '<section class="box"><div class="row">' + PX.tag('i_shard', 2, null, 'glow') + '<div class="grow"><div class="gold">' + esc(cty.light) + 'が ともった！</div><div class="cap">このあと歩いた分も、経験値になるで</div></div></div></section>';
      }
    }

    // 冒険者とペット
    var job = L.JOBS[p.job], pet = L.PETS[p.pet], eq = st.equip && st.hw.titles[st.equip] ? TT.byId(st.equip) : null;
    h += '<section class="box"><div class="row top"><div class="heroRow">' +
      '<button type="button" class="heroBtn" data-act="card" aria-label="冒険者カードをひらく">' + PX.tag('h_' + p.job, 3) + '</button>' +
      '<button type="button" class="petBtn" data-act="pet" aria-label="' + esc(pet.name) + 'にさわる" id="petBtn">' + PX.tag('p_' + p.pet, p.pet === 4 ? 2 : 2) + '</button></div>' +
      '<div class="grow" style="display:flex;flex-direction:column;gap:4px"><div><span class="mid num">Lv ' + p.lv + '</span> ' + job.name + '</div>' +
      (eq ? '<div class="cap gold">称号「' + esc(eq.name) + '」</div>' : '') +
      '<div class="cap">相棒: ' + pet.stage + '「' + pet.name + '」<span id="petSay"></span></div></div></div>' +
      '<div class="cap">経験値（5時間でレベルが1つ上がる）</div><div class="bar exp" role="img" aria-label="次のレベルまで あと' + fmtH(p.toNext) + '時間"><i class="done" style="width:' + pct(p.frac) + '"></i></div>' +
      '<div class="cap num">次のレベルまで あと' + fmtH(p.toNext) + '時間</div></section>';

    // ゴールドの袋
    var g = A.gold();
    h += '<section class="box"><div class="row">' + PX.tag('i_bag', 2) + '<div class="grow"><h3>ゴールドの袋（残業の見込み）</h3>';
    if (g.state === 'ok') {
      h += '<div class="gold"><span class="mid num">約' + L.yen(g.plan) + '</span>円</div>' +
        '<div class="cap num">いまの済み分 約' + L.yen(g.done) + '円・予定どおりなら 約' + L.yen(g.plan) + '円</div>' +
        '<div class="cap">もらえる日の見込み: ' + esc(g.guess.text) + '</div>';
    } else if (g.state === 'noslip') h += '<div>明細を1枚入れると予測が出ます</div>';
    else h += '<div>明細の月の記録を確かめて「確認済み」にすると予測が出るで</div>';
    h += '</div></div></section>';

    // 回復ポーション
    var po = A.potions();
    h += '<section class="box"><div class="row">' + PX.tag('i_potion', 2) + '<div class="grow"><h3>回復ポーション（有給）</h3>';
    if (po) h += '<div><span class="cap">残り</span> <span class="mid num">' + po.left + '</span>本</div><div class="cap num">最新の明細では ' + po.base + '本。そのあと ' + po.used + '日使った' + (po.missing ? '（読めてない月あり）' : '') + '</div>';
    else h += '<div>宝箱を開けると分かる</div>';
    h += '</div></div></section>';

    // 次のクエスト
    var nx = c && c.next;
    h += '<section class="box"><h3>次のクエスト</h3>';
    if (nx) h += '<div class="row wrap">' + kindTag(nx) + '<span>' + L.fmtDate(nx.date) + ' ' + L.fmtRange(nx.s, nx.e) + '</span></div><div class="cap">' + esc(nx.title) + '</div>';
    else h += '<div class="cap">今月の予定はもう無いで</div>';
    h += '</section>';

    var flags = c ? c.qDates.length + c.unknown.length + c.conflicts + c.orphans + c.fails : 0;
    if (flags) h += '<button type="button" class="btn goldb block" data-act="tab" data-tab="quest">？ 確かめて が ' + flags + '件あるで（クエスト記録へ）</button>';
    if (world) {
      var got = Object.keys(st.hw.titles).length, mates = Object.keys(st.party).length;
      h += '<div class="grid2"><button type="button" class="btn tile" data-act="card">' + PX.tag('i_card', 1) + '<span>冒険者カード</span></button>' +
        '<button type="button" class="btn tile" data-act="party">' + PX.tag('i_star', 1) + '<span>仲間 ' + mates + '/' + W.party.length + '</span></button>' +
        '<button type="button" class="btn tile" data-act="titles">' + PX.tag('i_medal', 1) + '<span>称号 ' + got + '/' + TT.list.length + '</span></button>' +
        '<button type="button" class="btn tile" data-act="world">' + PX.tag('i_map', 1) + '<span>ワールドマップ</span></button></div>';
    }
    h += '<button type="button" class="btn block" data-act="resync">カレンダーを読み直す</button>';
    if (S.cal.state === 'ok') h += '<div class="cap center">カレンダー: ' + L.msToWall(S.cal.at).slice(11) + ' に読み込み</div>';
    return h;
  }
  function kindTag(it) {
    var k = KIND[it.kind] || KIND.gh;
    return '<span class="tag ' + k[0] + '">' + k[1] + '</span>';
  }
  A.kindTag = kindTag;

  /* ---------- クエスト記録 ---------- */
  function visible(it) { return it.status !== 'notmine'; }
  function stateTags(it) {
    var t = '';
    if (it.orphan) t += ' <span class="tag q">カレンダーから消えました</span>';
    if (it.conflict) t += ' <span class="tag q">カレンダーと違うで</span>';
    if (it.q || it.u) t += ' <span class="tag q">？ 確かめて</span>';
    if (it.sync === 'fail') t += ' <span class="tag q">カレンダーは直せませんでした</span>';
    if (it.sync === 'pend') t += ' <span class="dim">書き込み中…</span>';
    if (it.moved) t += ' <span class="dim">（次の月で数える）</span>';
    if (it.carry) t += ' <span class="dim">（前の月から）</span>';
    return t;
  }
  function itemLine(it) {
    var h = '<span class="it">';
    if (it.status === 'work') {
      h += kindTag(it) + '<span>';
      if (it.plan && it.plan.s && (it.plan.s !== it.s || it.plan.e !== it.e)) h += '<span class="was">' + L.fmtRange(it.plan.s, it.plan.e) + '</span> → ';
      h += L.fmtRange(it.s, it.e) + '</span>';
      if (!it.q && !it.u && !it.orphan) h += it.done ? '<span class="ok">済み</span>' : '<span class="dim">予定</span>';
    } else if (it.status === 'leave') h += '<span class="tag leave">有休</span><span class="dim">' + (it.allDay ? '終日' : L.fmtRange(it.s, it.e)) + '</span>';
    else if (it.status === 'off') h += '<span class="tag off">休み</span><span class="dim">' + (it.allDay ? '終日' : L.fmtRange(it.s, it.e)) + '</span>';
    else if (it.status === 'void') h += '<span class="tag off">取り消し</span><span class="dim was">' + esc(it.title) + '</span>';
    else h += '<span>' + esc(it.title) + ' ' + (it.allDay ? '終日' : L.fmtRange(it.s, it.e)) + '</span>';
    return h + stateTags(it) + '</span>';
  }
  function questHtml() {
    var st = S.st, cur = A.curYm(), ym = S.qYm || cur, c = S.comp[ym], today = A.today();
    var lo = st.startYm < A.MIN_YM ? st.startYm : A.MIN_YM, hi = L.addMonths(cur, 1), h = '';
    h += '<div class="mnav"><button type="button" class="btn small" data-act="qmonth" data-d="-1"' + (ym <= lo ? ' disabled' : '') + ' aria-label="前の月">◀ 前</button>' +
      '<div class="mid">' + ym.slice(0, 4) + '年' + (+ym.slice(5, 7)) + '月</div>' +
      '<button type="button" class="btn small" data-act="qmonth" data-d="1"' + (ym >= hi ? ' disabled' : '') + ' aria-label="次の月">次 ▶</button></div>';
    if (ym < st.startYm) h += '<div class="cap center">旅立ちの前の月（レベル・影・地図には入らへん）</div>';
    if (!S.months[ym]) {
      h += '<section class="box center"><div>この月はまだ読み込んでへん</div>' + (ym >= A.MIN_YM ? '<button type="button" class="btn main" data-act="loadmonth">カレンダーから読む</button>' : '<div class="cap">カレンダーは2026年10月から読めるで</div>') + '</section>';
      return h;
    }
    var T = (st.sums[ym] && st.sums[ym].t) || st.settings.target;
    h += '<section class="two"><div class="box"><div class="cap green">冒険（' + T + '時間）</div><div class="num"><span class="mid">' + fmtH(c.done130) + '</span>時間</div><div class="cap num">予定 あと' + fmtH(c.plan130) + '時間</div></div>' +
      '<div class="box"><div class="cap purple">夜のクエスト</div><div class="num"><span class="mid">' + fmtH(c.sat[0]) + '</span>時間・' + c.satN[0] + '回</div><div class="cap num">予定 あと' + fmtH(c.sat[1]) + '時間</div></div></section>';
    if (ym < cur) h += '<label class="check box paper" style="flex-direction:row" for="verify"><input type="checkbox" id="verify" data-act="verify"' + (st.verified[ym] ? ' checked' : '') + '><span>この月の記録は確認済み<br><span class="cap">実際と合ってると確かめた月だけ、残業の単価に使うで</span></span></label>';
    var dates = Object.keys(c.days).filter(function (d) { return c.days[d].items.some(visible); }).sort();
    if (!dates.length) h += '<div class="cap center">この月の予定は無いで</div>';
    h += '<div class="days">';
    dates.forEach(function (d) {
      var D = c.days[d], its = D.items.filter(visible);
      var flag = its.some(function (x) { return x.q || x.u || x.conflict || x.orphan || x.sync === 'fail'; });
      var hrs = D.net[0] + D.net[1], sat = D.sat[0] + D.sat[1], ht = '';
      if (hrs > 0) ht += '<span class="green">' + fmtH(hrs) + '</span>';
      if (sat > 0) ht += (ht ? '<br>' : '') + '<span class="purple">夜' + fmtH(sat) + '</span>';
      h += '<button type="button" class="day' + (d === today ? ' today' : '') + (flag ? ' flag' : '') + '" data-act="day" data-date="' + d + '">' +
        '<span class="dt num">' + (+d.slice(5, 7)) + '/' + (+d.slice(8, 10)) + '<br><span class="wd">' + L.WD[L.dow(d)] + (d === today ? '・今日' : '') + '</span></span>' +
        '<span class="its">' + its.map(itemLine).join('') + '</span><span class="hrs num">' + ht + '</span></button>';
    });
    h += '</div>';
    h += '<div class="two"><button type="button" class="btn" data-act="addday">予定の無い日に1本足す</button><button type="button" class="btn" data-act="resync">カレンダーを読み直す</button></div>';
    h += '<div class="cap">日をタップすると、その日の予定を1本ずつ直せるで。数字は時間（休憩を引いたあと）。直すとカレンダーの自分の予定もすぐ書き換わる。</div>';
    return h;
  }

  /* ---------- 重ねて出す画面 ---------- */
  A.openModal = function (type, data) { S.modals.push({ type: type, data: data || {} }); A.renderModal(); var el = $('modal').querySelector('.sheet'); if (el) el.scrollTop = 0; A.syncTune(); };
  A.closeModal = function () { S.modals.pop(); A.renderModal(); if (!S.modals.length) { if (S.boot === 'ready' && S.st) A.settle(); else A.renderAll(); } else A.syncTune(); };
  A.topModal = function () { return S.modals[S.modals.length - 1] || null; };
  A.modalHtml = {};
  A.renderModal = function () {
    var el = $('modal'), m = A.topModal();
    if (!m) { el.hidden = true; el.innerHTML = ''; return; }
    var old = el.querySelector('.sheet'), top = old && el.getAttribute('data-type') === m.type ? old.scrollTop : 0;
    var fn = A.modalHtml[m.type];
    el.innerHTML = fn ? fn(m.data) : '';
    el.setAttribute('data-type', m.type);
    el.hidden = false;
    var sh = el.querySelector('.sheet'); if (sh) sh.scrollTop = top;
    if (m.type === 'zoom' && A.zoomReady) A.zoomReady();
    if (m.type === 'world' && A.worldPaint) A.worldPaint();
    PX.paint(el);
  };
  function head(title) {
    return '<div class="shead"><h2>' + title + '</h2><button type="button" class="btn small" data-act="close">とじる</button></div>';
  }
  A.head = head;
  A.modalHtml.confirm = function (d) {
    return '<div class="sheet"><div class="box"><div>' + esc(d.msg) + '</div><div class="two"><button type="button" class="btn warn" data-act="yes">' + esc(d.yes || 'はい') + '</button><button type="button" class="btn" data-act="close">' + esc(d.no || 'やめる') + '</button></div></div></div>';
  };
  A.confirm = function (msg, yes, fn) { A.openModal('confirm', { msg: msg, yes: yes, fn: fn }); };

  /* ---------- 日ごとの直し ---------- */
  var HOURS = [], MINS = [];
  for (var i = 0; i < 24; i++) HOURS.push(L.pad(i));
  for (var j = 0; j < 60; j += 5) MINS.push(L.pad(j));
  function sel(f, list, val, id, label) {
    var opts = list.slice();
    if (opts.indexOf(val) < 0) { opts.push(val); opts.sort(); }
    return '<select id="' + id + '-' + f + '" data-f="' + f + '" aria-label="' + label + '">' + opts.map(function (o) {
      return '<option value="' + o + '"' + (o === val ? ' selected' : '') + '>' + o + '</option>';
    }).join('') + '</select>';
  }
  function timeSel(id, s, e, date) {
    var next = e.slice(0, 10) > date;
    return '<div class="times"><span class="lab">始まり</span>' + sel('sh', HOURS, s.slice(11, 13), id, '始まりの時') + '<span>:</span>' + sel('sm', MINS, s.slice(14, 16), id, '始まりの分') + '</div>' +
      '<div class="times"><span class="lab">終わり</span>' + sel('eh', HOURS, e.slice(11, 13), id, '終わりの時') + '<span>:</span>' + sel('em', MINS, e.slice(14, 16), id, '終わりの分') +
      '<label class="check" for="' + id + '-nx"><input type="checkbox" id="' + id + '-nx" data-f="nx"' + (next ? ' checked' : '') + '>翌日</label></div>';
  }
  function readTimes(card, date) {
    function g(f) { return card.querySelector('[data-f="' + f + '"]'); }
    var s = date + 'T' + g('sh').value + ':' + g('sm').value;
    var e = (g('nx').checked ? L.addDays(date, 1) : date) + 'T' + g('eh').value + ':' + g('em').value;
    if (e <= s) e = L.addDays(date, 1) + 'T' + e.slice(11);
    return { s: s, e: e };
  }
  var KDEF = { gh: ['14:00', '22:00', 0], ext: ['18:30', '20:30', 0], night: ['17:00', '10:00', 1] };
  function formHtml(id, date, f) {
    var k = f.k || 'gh', d = KDEF[k];
    var s = f.s || (date + 'T' + d[0]), e = f.e || ((d[2] ? L.addDays(date, 1) : date) + 'T' + d[1]);
    return '<div class="field"><label for="' + id + '-k">種類</label><select id="' + id + '-k" data-f="k" data-act="formkind">' +
      [['gh', 'GH勤務'], ['ext', '外部支援（遠征）'], ['night', '夜勤（土曜なら夜のクエスト）']].map(function (o) {
        return '<option value="' + o[0] + '"' + (o[0] === k ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></div>' + timeSel(id, s, e, date) +
      '<div class="two"><button type="button" class="btn main" data-act="formsave">保存</button><button type="button" class="btn" data-act="formcancel">やめる</button></div>';
  }
  function itemCard(it, n, d) {
    var id = 'c' + n, pend = it.sync === 'pend', dis = pend ? ' disabled' : '', form = d.form && d.form.key === it.key ? d.form : null;
    var h = '<div class="box" data-card="1" data-key="' + esc(it.key) + '">';
    var label = it.status === 'work' ? kindTag(it) : it.status === 'leave' ? '<span class="tag leave">有休</span>' : it.status === 'off' ? '<span class="tag off">休み</span>' : it.status === 'void' ? '<span class="tag off">取り消し</span>' : '<span class="tag q">？</span>';
    h += '<div class="row wrap">' + label + '<span class="grow">' + esc(it.title || '（名前なし）') + '</span>' + (it.status === 'work' && !it.q && !it.u && !it.orphan ? (it.done ? '<span class="ok">済み</span>' : '<span class="dim">予定</span>') : '') + '</div>';
    if (it.carry) {          // 前の月から続く夜勤（終わった日の月で数える設定のとき）
      return h + '<div class="cap">前の月（' + L.fmtDate(it.from) + '）から続く勤務 ' + L.fmtRange(it.s, it.e) + '。この月で ' + fmtH(it.min || 0) + '時間ぶん数えてるで。直すのは始まった日から。</div></div>';
    }
    if (it.plan && it.plan.s) {
      var changed = it.status !== 'work' || it.plan.s !== it.s || it.plan.e !== it.e || it.plan.title !== it.title;
      h += '<div class="cap">予定: ' + esc(it.plan.title) + ' ' + L.fmtRange(it.plan.s, it.plan.e) + '</div>';
      if (it.edited && changed) h += '<div>実際: ' + (it.status === 'work' ? L.fmtRange(it.s, it.e) + '（' + fmtH(it.min || 0) + '時間ぶん数える）' : it.status === 'leave' ? '有休にした' : it.status === 'off' ? '行かなかった（休み）' : '') + '</div>';
    } else if (it.allDay) h += '<div class="cap">終日の予定（カレンダーは書き換えへん）</div>';
    else if (it.added) h += '<div class="cap">アプリで足した予定 ' + L.fmtRange(it.s, it.e) + '</div>';
    if (it.moved) h += '<div class="cap">月をまたぐ勤務。設定により、終わった日の月（次の月）で数えるで。</div>';

    if (it.orphan) {
      h += '<div class="gold">カレンダーから消えました（今は数えてへん）</div><button type="button" class="btn warn" data-act="forget">このアプリの記録も消す</button></div>';
      return h;
    }
    if (it.conflict) {
      var ev = S.months[it.date.slice(0, 7)].events[it.id];
      h += '<div class="gold">カレンダーと違うで: カレンダーは「' + esc(ev.title) + ' ' + L.fmtRange(ev.s, ev.e) + '」</div>' +
        '<div class="two"><button type="button" class="btn" data-act="keepapp">アプリの記録のまま</button><button type="button" class="btn" data-act="forget">カレンダーに合わせる</button></div>';
    }
    if (it.sync === 'fail') h += '<div class="gold">カレンダーは直せませんでした（アプリの記録は残ってるで）</div><button type="button" class="btn goldb" data-act="retry">もう一度カレンダーに書く</button>';
    if (pend) h += '<div class="cap"><span class="spin"></span>カレンダーに書き込み中…</div>';
    if (it.u) {
      h += '<div>この予定は勤務？</div><div class="row wrap"><button type="button" class="btn small" data-act="classify" data-v="gh">GH勤務</button><button type="button" class="btn small" data-act="classify" data-v="ext">外部支援</button><button type="button" class="btn small" data-act="classify" data-v="none">自分の予定ではない</button></div><div class="cap">選ぶと、同じ名前の予定は次からも同じに数えるで</div></div>';
      return h;
    }
    if (form) { h += formHtml(id, it.date, form) + '</div>'; return h; }
    if (it.status === 'work' && !it.allDay) {
      h += timeSel(id, it.s, it.e, it.date);
      h += '<button type="button" class="btn main" data-act="savetime"' + dis + '>この時刻で保存</button>';
      h += '<div class="row wrap"><button type="button" class="btn small" data-act="rest" data-v="off"' + dis + '>行かなかった</button><button type="button" class="btn small" data-act="rest" data-v="leave"' + dis + '>有休にした</button>' +
        (it.edited && it.plan && !it.pending ? '<button type="button" class="btn small" data-act="revert"' + dis + '>予定に戻す</button>' : '') +
        (it.pending ? '<button type="button" class="btn small warn" data-act="forget">この予定を消す</button>' : '') +
        (it.added && !it.pending && !it.rid ? '<button type="button" class="btn small warn" data-act="rmadded"' + dis + '>足した予定を消す</button>' : '') + '</div>';
    } else if (it.status === 'off' || it.status === 'leave') {
      h += '<div class="row wrap"><button type="button" class="btn small" data-act="rest" data-v="' + (it.status === 'off' ? 'leave' : 'off') + '"' + dis + '>' + (it.status === 'off' ? '有休に切り替え' : '休みに切り替え') + '</button>' +
        '<button type="button" class="btn small" data-act="attend"' + dis + '>出勤した</button>' +
        (it.edited ? '<button type="button" class="btn small" data-act="revert"' + dis + '>予定に戻す</button>' : '') + '</div>';
    } else if (it.status === 'void' && it.edited) {
      h += '<div class="cap">出勤に変えた日</div><button type="button" class="btn small" data-act="revert">予定に戻す</button>';
    }
    return h + '</div>';
  }
  A.modalHtml.day = function (d) {
    var date = d.date, ym = date.slice(0, 7), c = S.comp[ym], D = c && c.days[date], its = D ? D.items.filter(visible) : [];
    var h = '<div class="sheet">' + head(L.fmtDate(date) + ' のクエスト');
    if (S.ro) h += '<div class="cap gold">今は見るだけ（直されへん）</div>';
    if (D && D.q) h += '<div class="box paper"><div class="gold">休みの予定と勤務が重なってるで。この日はどっち？</div><div class="two"><button type="button" class="btn main" data-act="decide" data-v="worked">勤務した</button><button type="button" class="btn" data-act="decide" data-v="rested">休んだ</button></div><div class="cap">決めるまで、この日の勤務は数えへん</div></div>';
    if (!its.length) h += '<div class="cap">この日の予定は無いで</div>';
    its.forEach(function (it, n) { h += itemCard(it, n, d); });
    if (D && D.brk) h += '<div class="cap">この日は休憩 ' + D.brk + '分を引いて数えてるで</div>';
    var hasWork = its.some(function (x) { return x.status === 'work' && !x.allDay && !x.orphan && !x.carry; });
    if (hasWork) h += '<div class="two"><button type="button" class="btn" data-act="dayrest" data-v="off">この日は休んだ</button><button type="button" class="btn" data-act="dayrest" data-v="leave">この日は有休</button></div>';
    if (d.form && d.form.key === '+') h += '<div class="box" data-card="1" data-key="+"><h3>この日に1本足す</h3>' + formHtml('add', date, d.form) + '</div>';
    else h += '<button type="button" class="btn block" data-act="addform">この日に1本足す</button>';
    return h + '</div>';
  };
  A.modalHtml.pickday = function (d) {
    var ym = d.ym, n = L.daysInMonth(ym), opts = '';
    for (var k = 1; k <= n; k++) { var dt = ym + '-' + L.pad(k); opts += '<option value="' + dt + '"' + (dt === A.today() ? ' selected' : '') + '>' + L.fmtDate(dt) + '</option>'; }
    return '<div class="sheet">' + head('どの日に足す？') + '<div class="field"><label for="pd">日</label><select id="pd">' + opts + '</select></div><button type="button" class="btn main" data-act="pickdayok">この日をひらく</button></div>';
  };

  /* ---------- 設定（歯車） ---------- */
  A.modalHtml.settings = function () {
    var set = S.st.settings, st = S.st;
    function opt(v, cur, label) { return '<option value="' + v + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + label + '</option>'; }
    function chk(id, on, label, cap) { return '<label class="check" for="' + id + '"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><span>' + label + (cap ? '<br><span class="cap">' + cap + '</span>' : '') + '</span></label>'; }
    var h = '<div class="sheet">' + head('設定');
    h += '<div class="field"><label for="s-target">月の目標時間</label><input type="number" id="s-target" min="1" max="400" step="1" inputmode="numeric" value="' + set.target + '"><span class="cap">変えると、6体の影のHPも同じ割合で配り直すで</span></div>';
    h += '<div class="box"><h3>まだ決まっていない会社の決まり</h3><div class="cap">分かったら、ここで切り替えてな</div>';
    h += '<div class="field"><label for="s-break">休憩の引き方（GH勤務の1日の合計で見る）</label><select id="s-break">' + opt('gh8', set.breakRule, '8時間以上なら1時間引く') + opt('law', set.breakRule, '6時間超で45分・8時間超で1時間引く') + opt('none', set.breakRule, '引かない') + '</select></div>';
    h += '<div class="field"><label for="s-ot">残業に数える範囲</label><select id="s-ot">' + opt('sat', set.otScope, '土曜夜勤の時間だけ') + opt('satOver', set.otScope, '土曜夜勤＋目標を超えた分') + '</select></div>';
    h += '<div class="field"><label for="s-nap">土曜夜勤の休憩・仮眠</label><select id="s-nap">' + [0, 30, 60, 90, 120, 180, 240, 300, 360].map(function (m) { return opt(m, set.satNap, m ? '1回につき ' + fmtH(m) + '時間引く' : '引かない'); }).join('') + '</select></div>';
    h += '<div class="field"><label for="s-leave">有給の日の数え方</label><select id="s-leave">' + opt('zero', set.leaveCount, '目標の時間に入れない（0時間）') + opt('sched', set.leaveCount, 'その日の予定の時間ぶん入れる') + '</select></div>';
    h += '<div class="field"><label for="s-cross">月末をまたぐ夜勤</label><select id="s-cross">' + opt('start', set.crossMonth, '始まった日の月で数える') + opt('end', set.crossMonth, '終わった日の月で数える') + '</select></div>';
    h += '<div class="field"><label for="s-att">明細の出勤日数とくらべる数え方</label><select id="s-att">' + opt('', st.attMode || '', '自動（最初の明細で合った方を覚える）') + opt('noLeave', st.attMode || '', '有休の日は入れない') + opt('withLeave', st.attMode || '', '有休の日も入れる') + '</select></div>';
    h += chk('s-more', set.moreNames, '明細の項目の言い換えを増やす', '表に無い項目にも、冒険ふうの名前の案を付ける') + '</div>';
    h += '<div class="box"><h3>音と動き</h3>';
    if (SND.available()) h += chk('s-bgm', set.bgm, 'BGM（ピコピコ音楽）') + chk('s-sfx', set.sfx, '効果音');
    else h += '<div class="cap">この画面では音が使われへん</div>';
    h += chk('s-reduce', set.reduce, '動きを減らす', '演出を、動かない「今回のまとめ」1枚にする') + '</div>';
    h += '<div class="box"><h3>物語</h3>' + chk('s-ai', set.aiStory, '物語をAIで磨く', '本で話を読むとき「言い回しを磨く」ボタンが出る') + '</div>';
    h += '<button type="button" class="btn main block" data-act="setsave">保存する</button>';
    h += '<div class="cap">冒険を始めた日: ' + L.fmtDate(st.startDate) + '</div>';
    return h + '</div>';
  };
  function saveSettings() {
    if (S.ro) { A.toast('今は保存できへん'); return; }
    var set = S.st.settings, target = Math.round(+$('s-target').value);
    if (!(target >= 1 && target <= 400)) { A.toast('目標時間は1〜400で入れてな'); return; }
    set.target = target;
    set.breakRule = $('s-break').value; set.leaveCount = $('s-leave').value; set.otScope = $('s-ot').value;
    set.satNap = +$('s-nap').value || 0; set.crossMonth = $('s-cross').value;
    set.moreNames = $('s-more').checked; set.aiStory = $('s-ai').checked; set.reduce = $('s-reduce').checked;
    S.st.attMode = $('s-att').value || null;
    if ($('s-bgm')) {
      var sfxWas = set.sfx;
      set.bgm = $('s-bgm').checked; set.sfx = $('s-sfx').checked;
      SND.want(set.sfx, set.bgm); SND.set('bgm', set.bgm); SND.set('sfx', set.sfx);
      if (set.sfx && !sfxWas) SND.sfx('ok');
    }
    A.saveState();
    A.recomputeAll();
    S.modals = [];
    A.settle({ quiet: true });
    A.toast('設定を保存したで');
  }

  /* ---------- ボタン ---------- */
  function cardOf(el) { var c = el.closest('[data-card]'); return c ? { el: c, key: c.getAttribute('data-key') } : null; }
  function dayData() { var m = A.topModal(); return m && m.type === 'day' ? m.data : null; }
  var acts = A.acts;
  acts.tab = function (el) {
    S.tab = el.getAttribute('data-tab');
    if (S.tab === 'quest' && !S.qYm) S.qYm = A.curYm();
    $('main').scrollTop = 0; A.renderAll();
    try { localStorage.setItem('tomori-tab', S.tab); } catch (e) {}
    if (S.tab === 'map' && A.mapEnter) A.mapEnter();
  };
  acts.settings = function () { A.openModal('settings'); };
  acts.close = function () { A.closeModal(); };
  acts.yes = function () { var m = A.topModal(); S.modals.pop(); A.renderModal(); if (m && m.data.fn) m.data.fn(); };
  acts.resync = function () { A.refresh(true); };
  acts.resave = function () { A.retrySaves(); };
  acts.redata = function () { A.reloadData(); };
  acts.qmonth = function (el) { S.qYm = L.addMonths(S.qYm || A.curYm(), +el.getAttribute('data-d')); $('main').scrollTop = 0; A.renderAll(); };
  acts.loadmonth = async function () { var ym = S.qYm; await A.syncMonth(ym); A.recomputeAll(); A.settle({ quiet: true }); };
  acts.day = function (el) { A.openModal('day', { date: el.getAttribute('data-date'), form: null }); };
  acts.addday = function () { A.openModal('pickday', { ym: S.qYm || A.curYm() }); };
  acts.pickdayok = function () { var d = $('pd').value; S.modals.pop(); A.openModal('day', { date: d, form: { key: '+', k: 'gh' } }); };
  acts.verify = function (el) { A.setVerified(S.qYm || A.curYm(), el.checked); };
  acts.savetime = function (el) { var d = dayData(), c = cardOf(el); if (!d || !c) return; var t = readTimes(c.el, d.date); A.actTime(d.date, c.key, t.s, t.e); A.toast('保存したで'); };
  acts.rest = function (el) { var d = dayData(), c = cardOf(el); if (!d || !c) return; A.actRest(d.date, c.key, el.getAttribute('data-v')); };
  acts.revert = function (el) { var d = dayData(), c = cardOf(el); if (!d || !c) return; A.actRevert(d.date, c.key); };
  acts.forget = function (el) { var d = dayData(), c = cardOf(el); if (!d || !c) return; A.actForget(d.date, c.key); };
  acts.rmadded = function (el) {
    var d = dayData(), c = cardOf(el); if (!d || !c) return;
    A.confirm('この足した予定を、カレンダーからも消す？', '消す', function () { A.actRemoveAdded(d.date, c.key); });
  };
  acts.keepapp = function (el) { var d = dayData(), c = cardOf(el); if (!d || !c) return; A.actKeepApp(d.date, c.key); };
  acts.retry = function (el) { var d = dayData(), c = cardOf(el); if (!d || !c) return; A.actRetry(d.date, c.key); };
  acts.classify = function (el) {
    var d = dayData(), c = cardOf(el); if (!d || !c) return;
    var comp = S.comp[d.date.slice(0, 7)], it = null;
    comp.items.forEach(function (x) { if (x.key === c.key) it = x; });
    if (it) A.actClassify(it.title, el.getAttribute('data-v'));
  };
  acts.decide = function (el) { var d = dayData(); if (d) A.actDecide(d.date, el.getAttribute('data-v')); };
  acts.dayrest = function (el) { var d = dayData(); if (d) A.actDay(d.date, el.getAttribute('data-v')); };
  acts.addform = function () { var d = dayData(); if (!d) return; d.form = { key: '+', k: 'gh' }; A.renderModal(); };
  acts.attend = function (el) {
    var d = dayData(), c = cardOf(el); if (!d || !c) return;
    var comp = S.comp[d.date.slice(0, 7)], it = null;
    comp.items.forEach(function (x) { if (x.key === c.key) it = x; });
    var k = it && it.plan && L.classify(it.plan.title, d.date, S.st.titleMap) === 'ext' ? 'ext' : (it && !it.allDay && L.dow(d.date) === 6 && it.s.slice(11, 13) >= '16') ? 'night' : 'gh';
    d.form = { key: c.key, k: k, s: it && !it.allDay ? it.s : null, e: it && !it.allDay ? it.e : null };
    A.renderModal();
  };
  acts.formcancel = function () { var d = dayData(); if (!d) return; d.form = null; A.renderModal(); };
  acts.formsave = function (el) {
    var d = dayData(), c = cardOf(el); if (!d || !c || !d.form) return;
    var t = readTimes(c.el, d.date), k = c.el.querySelector('[data-f="k"]').value, key = d.form.key;
    d.form = null;
    if (key === '+') A.actAdd(d.date, k, t.s, t.e); else A.actAttend(d.date, key, k, t.s, t.e);
    A.toast('保存したで');
  };
  acts.setsave = saveSettings;
  acts.pet = function () {
    var p = A.progress(), el = $('petBtn'), say = $('petSay');
    if (el) { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); }
    var words = [['コトッ', '…ゆれた', 'ぽわっ'], ['ピィ！', 'ピ？', 'ピピッ'], ['ピコッ！', 'くるる', 'ピィー'], ['ガウ', 'ぐるる…', 'ピコ！'], ['グオォ', 'ふしゅー', 'ガオ！']][p.pet];
    if (say) say.textContent = ' ＜ ' + words[Math.floor(Math.random() * words.length)];
    SND.sfx('tap');
  };

  document.addEventListener('click', function (e) {
    SND.unlock();
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el || el.disabled) return;
    if (el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type !== 'button')) return;   // 入力は change で受ける
    var fn = acts[el.getAttribute('data-act')];
    if (fn) fn(el, e);
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || !el.getAttribute) return;
    var act = el.getAttribute('data-act');
    if (act === 'verify') acts.verify(el);
    else if (act === 'formkind') {             // 種類を変えたら、よくある時刻に入れ直す
      var d = dayData(); if (d && d.form) { d.form.k = el.value; d.form.s = null; d.form.e = null; A.renderModal(); }
    } else if (A.onChange && A.onChange(el, act)) { /* 宝箱の入力 */ }
    else if (el.getAttribute('data-f') && el.closest('[data-card]')) {   // 終わりが始まり以前なら自動で翌日
      var card = el.closest('[data-card]'), g = function (f) { return card.querySelector('[data-f="' + f + '"]'); };
      if (g('sh') && g('eh')) {
        var s = g('sh').value + ':' + g('sm').value, en = g('eh').value + ':' + g('em').value;
        if (en <= s) g('nx').checked = true;
        else if (el.getAttribute('data-f') !== 'nx' && g('nx').checked) g('nx').checked = false;   // 24時間を超える勤務にはしない
      }
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.modals.length && !S.fx) A.closeModal(); });
  var rsT = null;
  root.addEventListener('resize', function () {
    clearTimeout(rsT);
    rsT = setTimeout(function () { var was = PX.S; PX.calc(); if (PX.S !== was) A.renderAll(); }, 150);
  });
  try { var t0 = localStorage.getItem('tomori-tab'); if (t0 && TABS.some(function (x) { return x[0] === t0; })) { S.tab = t0; if (t0 === 'quest') S.qYm = A.curYm(); } } catch (e) {}
})(window);
