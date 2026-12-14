/* 段階0: 器だけのページ。Claude の中で使う機能がこの端末で動くかを確かめて、結果を自分の保存場所に残す */
(function (root) {
  'use strict';
  var T = root.T, SND = root.SND;
  var CFG = root.QCFG || {};
  var CAL_ID = CFG.calId || '';                 // 読むカレンダー（config.js に書く）
  var ME = CFG.me ? String(CFG.me) + '｜' : ''; // カレンダーで自分の予定を見分ける文字
  var SERVER = 'Google Calendar';
  var DOC = 'stage0';

  var S = {
    host: true, boot: 'start', caps: {}, col: null, prev: null,
    rows: { store: { st: 'wait' }, cal: { st: 'wait' }, read: { st: 'wait' }, asset: { st: 'wait' } },
    ans: { sfx: null, bgm: null, pick: null, cam: null },
    photo: null, gear: false, saved: null, saveErr: null, opens: 0
  };
  var ROWS = [
    ['store', '保存の場所'],
    ['cal', 'カレンダー'],
    ['read', '写真の読み取り'],
    ['asset', '写真の置き場所']
  ];
  var MSG = {
    needs_reauth: 'Googleカレンダーのつなぎ直しが要るで（claude.ai の設定 → コネクタ）。',
    server_not_connected: 'Googleカレンダーがつながってへん（claude.ai の設定 → コネクタ）。',
    selection_required: 'Googleカレンダーが2つ以上あるみたい。出てくる画面で1つ選んでな。',
    not_in_manifest: 'このページに、それを使う許可がまだ無いで。',
    approval_required: '許可がまだやで。聞かれたら「許可」を押してな。',
    consent_required: '許可がまだやで。聞かれたら「許可」を押してな。',
    not_granted: '許可されへんかった。もう一度やって「許可」を押してな。',
    blocked_by_policy: 'この操作は、今は使われへん。',
    capability_disabled: 'この画面では使われへん（Claude の中で開き直してな）。',
    capability_removed: 'この画面では使われへん。',
    no_config: '読むカレンダーが決まってへん。',
    response_too_large: '返事が大きすぎた。',
    server_unavailable: '届かへんかった。少し待ってからもう一度。',
    tool_error: 'うまく読めへんかった。',
    images_unavailable: 'この画面では写真を送られへん。',
    image_rejected: '絵を受け取ってもらえへんかった。',
    rate_limited: '今は混んでるみたい。少し待ってからもう一度。',
    session_expired: 'サインインし直してから、もう一度やってな。',
    sampling_disabled: 'このアカウントでは読み取りが使われへん。',
    refused: '読み取ってもらえへんかった。',
    empty_completion: '返事が空やった。もう一度やってな。',
    invalid_json: '返事がうまく形にならへんかった。もう一度やってな。',
    timeout: '時間がかかりすぎた。もう一度やってな。',
    no_store: '保存の場所につながれへんかった。'
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function codeOf(e) { return (e && e.code) || 'upstream_error'; }
  function say(code) { return MSG[code] || 'うまくいかへんかった（' + code + '）。'; }
  function withTimeout(p, ms) {
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej({ code: 'timeout' }); }, ms); })]);
  }

  /* ---------- 見た目 ---------- */
  var MARK = { wait: '・', run: '…', ok: '○', ng: '×' };
  function rowHtml(key, name) {
    var r = S.rows[key], h = '<li class="row ' + r.st + '"><span class="mark" aria-hidden="true">' + MARK[r.st] + '</span><div class="rb"><b>' + name + '</b>';
    h += '<span class="msg">' + esc(r.msg || (r.st === 'run' ? '確かめ中…' : r.st === 'wait' ? 'まだ' : '')) + '</span>';
    if (key === 'asset' && r.st === 'ok' && r.res && r.res.id) h += '<img class="proof" alt="確かめ用の絵" src="/_blob/' + esc(r.res.id) + '">';
    if (r.st === 'ng') h += '<button class="btn" data-act="retry" data-k="' + key + '">もう一度</button>';
    return h + '</div></li>';
  }
  function yn(key, yes, no) {
    var v = S.ans[key];
    return '<div class="yn" role="group">' +
      '<button class="btn' + (v === 'yes' ? ' on' : '') + '" data-act="ans" data-k="' + key + '" data-v="yes" aria-pressed="' + (v === 'yes') + '">' + yes + '</button>' +
      '<button class="btn' + (v === 'no' ? ' on no' : '') + '" data-act="ans" data-k="' + key + '" data-v="no" aria-pressed="' + (v === 'no') + '">' + no + '</button></div>';
  }
  function render() {
    var h = '';
    if (!S.host) {
      h += '<section class="box warn"><p>この画面は Claude の中で開くと動くで。</p></section>';
    } else {
      h += '<section class="box"><h2>じゅんび中の画面やで</h2>' +
        '<p>冒険の画面はこれから作る。先に、このスマホで動くかを確かめさせてな。</p>' +
        '<ol class="todo"><li>「使ってええか」と聞かれたら<b>「許可」</b>を押す（カレンダーと読み取りで、2回くらい出る）</li>' +
        '<li>右上の歯車で<b>音をオン</b>にして、鳴ったか教える</li>' +
        '<li>下の<b>「写真をえらぶ」</b>で、選べたか教える</li></ol></section>';
      h += '<section class="box"><h2>つながりの確かめ</h2><ul class="rows">' + ROWS.map(function (x) { return rowHtml(x[0], x[1]); }).join('') + '</ul>';
      if (S.boot === 'caps') h += '<p class="dim">つなぎ中… 1分くらいかかることがあるで。</p>';
      h += '</section>';
      var st = SND.state();
      h += '<section class="box"><h2>音</h2>';
      if (!SND.available()) h += '<p class="dim">この端末では音が出ないかも。</p>';
      h += '<p>右上の歯車 <span class="gold">⚙</span> で音をオンにしてな。今は 効果音 <b>' + (st.sfx ? 'オン' : 'オフ') + '</b>・BGM <b>' + (st.bgm ? 'オン' : 'オフ') + '</b></p>' +
        '<button class="btn wide" data-act="beep"' + (st.sfx ? '' : ' disabled') + '>効果音をためしに鳴らす</button>' +
        '<p class="q">効果音は？</p>' + yn('sfx', '鳴った', '鳴らへん') +
        '<p class="q">BGM（音楽）は？</p>' + yn('bgm', '鳴った', '鳴らへん') + '</section>';
      h += '<section class="box"><h2>写真</h2><p>写真を1枚えらんでみてな。<span class="dim">ここで選んだ写真は、このスマホの中で見せるだけ。どこにも送らへん。</span></p>' +
        '<div class="two"><button class="btn" data-act="pick">写真をえらぶ</button><button class="btn" data-act="cam">カメラでとる</button></div>';
      if (S.photo) h += '<figure class="shot"><img alt="えらんだ写真" src="' + esc(S.photo.url) + '"><figcaption>' + esc(S.photo.w + '×' + S.photo.h + '・' + S.photo.kb + 'KB') + '</figcaption></figure>';
      h += '<p class="q">写真はえらべた？</p>' + yn('pick', 'えらべた', 'えらべへん') +
        '<p class="q">カメラは出た？</p>' + yn('cam', '出た', '出えへん') + '</section>';
      h += '<p class="foot" role="status">' + (S.saveErr ? '結果を保存でけへんかった（' + esc(say(S.saveErr)) + '）' : S.saved ? '結果は保存したで（' + esc(S.saved.slice(11)) + '）。Claude Code の会話に「見たで」と書いてな。' : '結果は自動で保存されるで。') + '</p>';
    }
    $('main').innerHTML = h;
    var g = $('gear');
    g.hidden = !S.gear;
    if (S.gear) {
      var s2 = SND.state();
      $('gearbody').innerHTML = (SND.available() ? '' : '<p class="dim">この端末では音が出ないかも。</p>') +
        '<button class="btn wide sw' + (s2.sfx ? ' on' : '') + '" data-act="snd" data-k="sfx" aria-pressed="' + s2.sfx + '">効果音　' + (s2.sfx ? 'オン' : 'オフ') + '</button>' +
        '<button class="btn wide sw' + (s2.bgm ? ' on' : '') + '" data-act="snd" data-k="bgm" aria-pressed="' + s2.bgm + '">BGM（音楽）　' + (s2.bgm ? 'オン' : 'オフ') + '</button>' +
        '<p class="dim">音は最初はオフ。オンにしたら、そのタップから鳴り始めるで。</p>';
    }
  }

  /* ---------- 保存 ---------- */
  var chain = Promise.resolve();
  function result() {
    var st = SND.state();
    return {
      v: 1, at: T.nowWall(), opens: S.opens,
      tz: (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return ''; } })(),
      w: root.innerWidth, h: root.innerHeight, dpr: root.devicePixelRatio || 1,
      ua: String(navigator.userAgent || '').slice(0, 200),
      caps: { db: !!S.caps.db, user: !!S.caps.user, mcp: !!S.caps.mcp, sample: !!S.caps.sample, assets: !!S.caps.assets },
      cal: S.rows.cal.res || null, read: S.rows.read.res || null, asset: S.rows.asset.res || null,
      ans: S.ans, snd: { avail: SND.available(), sfx: st.sfx, bgm: st.bgm, running: st.running },
      photo: S.photo ? { type: S.photo.type, kb: S.photo.kb, w: S.photo.w, h: S.photo.h, via: S.photo.via } : null
    };
  }
  function save() {
    if (!S.col || S.rows.store.st !== 'ok') return chain;
    var data = result();
    chain = chain.then(function () { return S.col.doc(DOC).set(data); })
      .then(function () { S.saved = data.at; S.saveErr = null; render(); })
      .catch(function (e) { S.saveErr = codeOf(e); render(); });
    return chain;
  }

  /* ---------- 確かめ ---------- */
  function setRow(key, st, msg, res) { S.rows[key] = { st: st, msg: msg || '', res: res || null }; render(); }

  // 保存の場所: キャッシュでない読みが返るまで待つ（それまでは書かない）
  function checkStore() {
    setRow('store', 'run');
    return new Promise(function (resolve) {
      var done = false, unsub = null;
      function finish(ok, code) {
        if (done) return; done = true;
        if (unsub) { try { unsub(); } catch (e) {} }
        if (ok) setRow('store', 'ok', 'つながった'); else setRow('store', 'ng', say(code));
        resolve(ok);
      }
      if (!S.col) return finish(false, 'no_store');
      setTimeout(function () { finish(false, 'timeout'); }, 40000);
      try {
        unsub = S.col.onSnapshot(function (snap) {
          if (done || (snap.metadata && snap.metadata.fromCache)) return;
          (snap.docs || []).forEach(function (d) { if (d.id === DOC) { var x = d.data && d.data(); if (x) S.prev = JSON.parse(JSON.stringify(x)); } });
          finish(true);
        }, function (err) { finish(false, codeOf(err)); });
        if (done && unsub) { try { unsub(); } catch (e) {} }
      } catch (e) { finish(false, codeOf(e)); }
    });
  }

  function payloadOf(res) {
    var p = res && res.payload;
    if (p == null && res && res.structuredContent) p = res.structuredContent;
    if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = null; } }
    return p;
  }
  // カレンダー: 今日から8日ぶんを読むだけ（書かない）。数だけ覚える
  async function checkCal() {
    setRow('cal', 'run');
    try {
      if (!CAL_ID) throw { code: 'no_config' };
      var mcp = S.caps.mcp;
      if (!mcp) throw { code: 'capability_disabled' };
      var today = T.dateOf(T.nowWall());
      var input = { calendarId: CAL_ID, startTime: today + 'T00:00:00', endTime: T.addDays(today, 8) + 'T00:00:00', timeZone: 'Asia/Tokyo', orderBy: 'startTime', pageSize: 250 };
      var t0 = Date.now(), res;
      try { res = await mcp.callTool(SERVER, 'list_events', input, { cache: false }); }
      catch (e) {
        if (!(e && e.retryable)) throw e;
        await sleep(Math.min(e.retryAfterMs || 0, 8000) + 800);
        res = await mcp.callTool(SERVER, 'list_events', input, { cache: false });
      }
      var p = payloadOf(res);
      if (!p || !Array.isArray(p.events)) throw { code: 'tool_error' };
      var mine = p.events.filter(function (e) { var t = String(e.summary || ''); return (ME && t.indexOf(ME) === 0) || t.indexOf('｜') < 0; });
      var days = {};
      mine.forEach(function (e) { var s = e.start || {}; var d = s.dateTime ? T.dateOf(T.isoToWall(s.dateTime)) : s.date; if (d) days[d] = 1; });
      setRow('cal', 'ok', '読めた（これから8日間の自分の予定 ' + mine.length + '本）',
        { ok: true, n: p.events.length, mine: mine.length, days: Object.keys(days).length, more: !!p.nextPageToken, ms: Date.now() - t0 });
    } catch (e) { setRow('cal', 'ng', say(codeOf(e)), { ok: false, code: codeOf(e) }); }
  }

  // 確かめ用の絵（文字と数字だけ。自分で描く）
  var WORD = 'TOMORI', NUM = 4827;
  function testImage() {
    return new Promise(function (resolve, reject) {
      try {
        var c = document.createElement('canvas'); c.width = 480; c.height = 200;
        var x = c.getContext('2d');
        x.fillStyle = '#ffffff'; x.fillRect(0, 0, 480, 200);
        x.fillStyle = '#111111'; x.textBaseline = 'middle'; x.textAlign = 'center';
        x.font = 'bold 64px sans-serif'; x.fillText(WORD, 240, 66);
        x.font = 'bold 56px sans-serif'; x.fillText(String(NUM), 240, 144);
        c.toBlob(function (b) { if (b) resolve(b); else reject({ code: 'image_rejected' }); }, 'image/png');
      } catch (e) { reject({ code: 'image_rejected' }); }
    });
  }
  var PROMPT = 'この画像には、英単語が1つと、数字が1つ書いてあります。それを読み取って、次の形の JSON だけを返してください。' +
    '{"word": "英単語（大文字のまま）", "number": 数字}。読めないところは null にしてください。';
  // 写真の読み取り: 絵を付けて頼み、JSON で返るか・一度に何枚送れるか
  async function checkRead() {
    setRow('read', 'run', '確かめ中…（5〜60秒）');
    try {
      var sample = S.caps.sample;
      if (!sample) throw { code: 'capability_disabled' };
      var lim = await sample.limits();
      var max = lim && lim.images ? lim.images.maxCount : 0;
      if (!max) throw { code: 'images_unavailable' };
      var blob = await testImage(), t0 = Date.now();
      var data = await sample.json(PROMPT, { images: [blob], cache: false });
      var word = data && data.word != null ? String(data.word) : null, num = data && data.number != null ? Number(data.number) : null;
      var match = !!word && word.toUpperCase() === WORD && num === NUM;
      setRow('read', 'ok', (match ? '読めた（' + word + ' ' + num + '）' : '返事は来たけど、読みが違った（' + word + ' ' + num + '）') + '・一度に送れる写真 ' + max + '枚',
        { ok: true, match: match, max: max, word: word, number: num, ms: Date.now() - t0 });
    } catch (e) { setRow('read', 'ng', say(codeOf(e)), { ok: false, code: codeOf(e) }); }
  }

  function imgLoads(src) {
    return new Promise(function (resolve) {
      var im = new Image();
      im.onload = function () { resolve(true); }; im.onerror = function () { resolve(false); };
      im.src = src;
    });
  }
  // 写真の置き場所: 確かめ用の絵を1枚だけ置き、表示できるか（前に置いた絵があれば、置き直さない）
  async function checkAsset() {
    setRow('asset', 'run');
    try {
      var assets = S.caps.assets;
      if (!assets) throw { code: 'capability_disabled' };
      var id = S.prev && S.prev.asset && S.prev.asset.id;
      if (id && !(await imgLoads('/_blob/' + id))) id = null;
      var fresh = false;
      if (!id) { var r = await assets.upload(await testImage()); id = r && r.id; fresh = true; }
      if (!id) throw { code: 'tool_error' };
      var shown = await imgLoads('/_blob/' + id);
      setRow('asset', shown ? 'ok' : 'ng', shown ? '置けた（下の絵が出ていればOK）' : '置けたけど、表示でけへんかった', { ok: shown, id: id, fresh: fresh });
    } catch (e) { setRow('asset', 'ng', say(codeOf(e)), { ok: false, code: codeOf(e) }); }
  }

  var RUN = { store: checkStore, cal: checkCal, read: checkRead, asset: checkAsset };
  async function runAll() {
    var ok = await checkStore();
    if (ok && S.prev) {
      S.opens = (S.prev.opens || 0);
      if (S.prev.ans) ['sfx', 'bgm', 'pick', 'cam'].forEach(function (k) { if (S.prev.ans[k]) S.ans[k] = S.prev.ans[k]; });
    }
    S.opens += 1;
    await checkCal(); save();
    await checkRead(); save();
    await checkAsset(); save();
  }

  /* ---------- 写真えらび ---------- */
  function onPicked(input, via) {
    var f = input.files && input.files[0];
    input.value = '';
    if (!f) return;
    if (S.photo) { try { URL.revokeObjectURL(S.photo.url); } catch (e) {} }
    var url = URL.createObjectURL(f), im = new Image();
    function done(w, h) {
      S.photo = { url: url, type: f.type || '', kb: Math.round(f.size / 1024), w: w, h: h, via: via };
      if (!S.ans.pick) S.ans.pick = 'yes';
      render(); save();
    }
    im.onload = function () { done(im.naturalWidth, im.naturalHeight); };
    im.onerror = function () { done(0, 0); };
    im.src = url;
  }

  /* ---------- タップ ---------- */
  function prefs() { try { return JSON.parse(localStorage.getItem('tomori.snd') || '{}') || {}; } catch (e) { return {}; } }
  function keepPrefs() { try { var s = SND.state(); localStorage.setItem('tomori.snd', JSON.stringify({ sfx: s.sfx, bgm: s.bgm })); } catch (e) {} }
  function setGear(open) {
    S.gear = open;
    try {
      if (open && location.hash !== '#gear') history.pushState(null, '', '#gear');
      if (!open && location.hash === '#gear') history.replaceState(null, '', location.pathname + location.search);
    } catch (e) {}
    render();
    if (open) { var b = $('gearclose'); if (b) b.focus(); }
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-act]');
    if (!b || b.disabled) return;
    var act = b.getAttribute('data-act'), k = b.getAttribute('data-k');
    if (act === 'gear') setGear(true);
    else if (act === 'gearclose') setGear(false);
    else if (act === 'snd') { SND.set(k, !SND.state()[k]); keepPrefs(); render(); save(); }
    else if (act === 'beep') { SND.sfx('ok'); }
    else if (act === 'ans') { S.ans[k] = S.ans[k] === b.getAttribute('data-v') ? null : b.getAttribute('data-v'); SND.sfx('tap'); render(); save(); }
    else if (act === 'pick') { $('pick').click(); }
    else if (act === 'cam') { $('cam').click(); }
    else if (act === 'retry' && RUN[k]) { Promise.resolve(RUN[k]()).then(function () { save(); }); }
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && S.gear) setGear(false); });
  root.addEventListener('popstate', function () { var open = location.hash === '#gear'; if (open !== S.gear) { S.gear = open; render(); } });
  // 前に音をオンにしていたら、開いて最初のタップから鳴り始める
  document.addEventListener('pointerdown', function first() { document.removeEventListener('pointerdown', first, true); SND.unlock(); }, true);

  /* ---------- 起動 ---------- */
  async function boot() {
    var p = prefs();
    SND.want(p.sfx, p.bgm);
    $('pick').addEventListener('change', function () { onPicked(this, 'pick'); });
    $('cam').addEventListener('change', function () { onPicked(this, 'cam'); if (!S.ans.cam) { S.ans.cam = 'yes'; render(); save(); } });
    var c = root.claude;
    if (!c || typeof c.use !== 'function') { S.host = false; render(); return; }
    S.boot = 'caps'; render();
    var names = ['db', 'user', 'mcp', 'sample', 'assets'];
    var got = await Promise.all(names.map(function (n) {
      try { return Promise.resolve(c.use(n)).catch(function () { return null; }); } catch (e) { return Promise.resolve(null); }
    }));
    names.forEach(function (n, i) { S.caps[n] = got[i] || null; });
    var uid = null;
    if (S.caps.user) { try { uid = await withTimeout(S.caps.user.id(), 30000); } catch (e) { uid = null; } }
    if (S.caps.db && uid) { try { S.col = S.caps.db.collection('data/users/' + uid); } catch (e) { S.col = null; } }
    S.boot = 'ready'; render();
    await runAll();
  }
  root.STAGE0 = { S: S, boot: boot };
})(window);
