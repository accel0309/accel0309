/* 宝箱: 給料明細の読み取り・確かめ・保存 */
(function (root) {
  'use strict';
  var L = root.L, SP = root.SP, A = root.A, S = A.S, esc = A.esc, $ = A.$, acts = A.acts;
  var yen = L.yen;
  function mo(ym) { return +ym.slice(5, 7); }

  var PROMPT = [
    'これは日本の給与明細の写真です。同じ1枚の明細を、上から下（または左から右）へ順に、少し重ねながら帯に分けて拡大した画像のことがあります。重なって写っている行は1回だけ数えてください。',
    '書いてある内容を読み取り、次のキーを持つJSONオブジェクトだけを返してください。説明の文は書かないでください。',
    '- pay_year: 「○年○月分給与」の年（西暦の数字。和暦は西暦に直す）',
    '- pay_month: 「○年○月分給与」の月（1〜12の数字）',
    '- pay_date: 支給日（"YYYY-MM-DD" の文字。書いていなければ null）',
    '- closing_date: 締日（"YYYY-MM-DD" の文字。書いていなければ null）',
    '- work_days: 出勤日数（数字。書いていなければ null）',
    '- paid_leave_left: 有給（有休）の残日数（数字。書いていなければ null）',
    '- earnings: 支給の項目の配列。1つずつ {"name": 明細に書いてある名前のまま, "amount": 金額}。金額が0や空の項目と、合計の行は入れない',
    '- deductions: 控除の項目の配列。形は earnings と同じ。合計の行は入れない',
    '- earnings_total: 支給合計（総支給額）',
    '- deductions_total: 控除合計',
    '- net_pay: 差引支給額（手取り）',
    '決まり: 金額は円の整数（カンマや「円」は付けない）。読めない数字は推測せず null にする。氏名・会社名・住所・社員番号は出力に入れない。'
  ].join('\n');

  function num(v) {
    if (v == null || v === '') return null;
    var n = typeof v === 'number' ? v : Number(String(v).replace(/[^\d.\-]/g, ''));
    return isFinite(n) ? n : null;
  }
  function dateStr(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; }
  function rows(a) {
    return (Array.isArray(a) ? a : []).map(function (x) {
      return { n: String((x && x.name) || '').trim().slice(0, 30), a: num(x && x.amount) };
    }).filter(function (x) { return x.n && x.a != null && x.a !== 0; }).slice(0, 30);
  }
  function blankDraft() {
    var cur = A.curYm();
    return { payY: +cur.slice(0, 4), payM: mo(cur), payDate: '', closeDate: '', workDays: null, leaveLeft: null,
      earn: [{ n: '基本給', a: null }], ded: [{ n: '健康保険', a: null }], earnTotal: null, dedTotal: null, net: null, photos: [], editYm: null };
  }
  function fromAI(d) {
    var dr = blankDraft();
    d = d && typeof d === 'object' ? d : {};
    var y = num(d.pay_year), m = num(d.pay_month);
    if (y >= 2000 && y <= 2100) dr.payY = y;
    if (m >= 1 && m <= 12) dr.payM = m;
    dr.payDate = dateStr(d.pay_date); dr.closeDate = dateStr(d.closing_date);
    dr.workDays = num(d.work_days); dr.leaveLeft = num(d.paid_leave_left);
    dr.earn = rows(d.earnings); dr.ded = rows(d.deductions);
    dr.earnTotal = num(d.earnings_total); dr.dedTotal = num(d.deductions_total); dr.net = num(d.net_pay);
    return dr;
  }
  function fromSlip(s) {
    return { payY: +s.payYm.slice(0, 4), payM: mo(s.payYm), payDate: s.payDate || '', closeDate: s.closeDate || '',
      workDays: s.workDays, leaveLeft: s.leaveLeft, earn: A.clone(s.earn || []), ded: A.clone(s.ded || []),
      earnTotal: s.earnTotal, dedTotal: s.dedTotal, net: s.net, photos: (s.photos || []).slice(), editYm: s.ym };
  }

  /* ---------- 写真 ---------- */
  function toBlob(canvas) { return new Promise(function (r) { canvas.toBlob(function (b) { r(b); }, 'image/jpeg', 0.92); }); }
  // 小さい字が潰れないよう、1枚を長い辺で2〜4つの帯に分けて送る（送れる枚数に余裕があるとき）。帯は少し重ねる
  async function makeTiles(files, maxCount) {
    var per = Math.min(4, Math.floor(maxCount / files.length));
    if (per < 2 || typeof createImageBitmap !== 'function') return files.slice(0, maxCount);
    var out = [];
    for (var i = 0; i < files.length; i++) {
      try {
        var bmp = await createImageBitmap(files[i]), w = bmp.width, h = bmp.height, tall = h >= w, long = tall ? h : w;
        var n = w * h < 1500000 ? 1 : Math.min(per, w * h < 4000000 ? 2 : 4);
        if (n === 1) { out.push(files[i]); continue; }
        var len = Math.ceil(long / n * 1.12), step = (long - len) / (n - 1);
        for (var k = 0; k < n; k++) {
          var c = document.createElement('canvas'), off = Math.round(step * k);
          c.width = tall ? w : len; c.height = tall ? len : h;
          c.getContext('2d').drawImage(bmp, tall ? 0 : -off, tall ? -off : 0);
          var b = await toBlob(c);
          if (!b) throw new Error('blob');
          out.push(b);
        }
      } catch (e) { out.push(files[i]); }
    }
    return out.slice(0, maxCount);
  }
  var READ_MSG = {
    not_granted: 'Claudeに読み取りを頼む許可が無いで。手で入れることはできる。',
    sampling_disabled: 'このアカウントでは読み取りが使われへん。手で入れてな。',
    not_declared: '読み取りが使われへん。手で入れてな。',
    capability_disabled: 'この画面では読み取りが使われへん。手で入れてな。',
    capability_removed: 'この画面では読み取りが使われへん。手で入れてな。',
    images_unavailable: 'この画面では写真を送られへん。手で入れてな。',
    image_rejected: 'この写真は読めへんかった。別の写真（JPEGかPNG）を選んでな。',
    rate_limited: '今は混んでるみたい。少し待ってからもう一度。',
    session_expired: 'サインインし直してから、もう一度やってな。',
    refused: '読み取れへんかった。写真を変えるか、手で入れてな。',
    empty_completion: '読み取れへんかった。もう一度やるか、手で入れてな。',
    invalid_json: '読み取った内容がうまく形にならへんかった。もう一度やってな。',
    cancelled: ''
  };
  function freeUrls() { (S.chest.urls || []).forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} }); }
  function setFiles(files) {
    freeUrls();
    S.chest = { mode: files.length ? 'picked' : 'list', files: files, urls: files.map(function (f) { return URL.createObjectURL(f); }) };
    A.renderAll();
  }
  function onPick(input) {
    var got = Array.prototype.filter.call(input.files || [], function (f) { return /^image\//.test(f.type) || !f.type; });
    input.value = '';
    if (!got.length) return;
    var base = S.chest.mode === 'picked' ? S.chest.files : [];
    if (base.length + got.length > 2) A.toast('写真は2枚までやで');
    setFiles(base.concat(got).slice(0, 2));
  }
  $('pick').addEventListener('change', function () { onPick(this); });
  var cam = document.createElement('input');
  cam.type = 'file'; cam.accept = 'image/*'; cam.setAttribute('capture', 'environment'); cam.hidden = true; cam.id = 'pickcam';
  document.body.appendChild(cam);
  cam.addEventListener('change', function () { onPick(this); });

  async function readSlip() {
    var files = S.chest.files || [], sample = S.caps.sample, ctl = new AbortController();
    S.chest.mode = 'reading'; S.chest.ctl = ctl; S.chest.err = null;
    A.renderAll();
    try {
      if (!sample) throw { code: 'capability_disabled' };
      var lim = await sample.limits().catch(function () { return null; });
      if (!lim || !lim.images) throw { code: 'images_unavailable' };
      var tiles = await makeTiles(files, lim.images.maxCount || 1);
      if (ctl.signal.aborted) throw { code: 'cancelled' };
      var data = await sample.json(PROMPT, { images: tiles, cache: false, signal: ctl.signal });
      var dr = fromAI(data);
      S.chest.mode = 'picked';
      A.renderAll();
      A.openModal('slipEdit', { draft: dr, fresh: true });
    } catch (e) {
      var code = (e && e.code) || 'upstream_error';
      if (code === 'cancelled') { S.chest.mode = 'picked'; A.renderAll(); return; }
      S.chest.mode = 'error';
      S.chest.err = READ_MSG[code] != null ? READ_MSG[code] : '読み取りの途中で切れてしもた。もう一度やってな。';
      A.renderAll();
    }
  }

  /* ---------- チェック ---------- */
  A.checksFor = function (ym) {
    var slip = S.pays[ym], c = S.comp[ym], st = S.st, scope = st.settings.otScope, a = null, b = null;
    if (c) {
      var set = {};
      c.workDates.forEach(function (d) { set[d] = 1; });
      a = c.workDates.length;
      c.leaveDates.forEach(function (d) { set[d] = 1; });
      b = Object.keys(set).length;
    }
    var others = {};
    Object.keys(S.pays).forEach(function (k) { if (k !== ym) others[k] = S.pays[k]; });
    var otMin = slip.otMin != null ? slip.otMin : (st.sums[ym] ? L.otMin(st.sums[ym], scope) : null);
    return L.payChecks(slip, { daysNoLeave: a, daysWithLeave: b, attMode: st.attMode, prev: S.pays[L.addMonths(ym, -1)] || null,
      otMin: otMin, rateOthers: L.rateInfo(others, st.sums, st.verified, scope).rate });
  };
  function slipTitle(s) { return s.payYm.slice(0, 4) + '年' + mo(s.payYm) + '月分給与'; }

  /* ---------- 宝箱のタブ ---------- */
  A.chestHtml = function () {
    var ch = S.chest, st = S.st, h = '';
    h += '<section class="box"><div class="row">' + SP.img(ch.mode === 'reading' ? 'chest' : 'chest', 56, ch.mode === 'reading' ? 'shake' : '') + '<div class="grow"><h2>宝箱を開ける</h2><div class="cap">給料明細の写真を入れると、数字を読み取るで</div></div></div>';
    if (ch.mode === 'reading') {
      h += '<div><span class="spin"></span>読み取り中…（5〜60秒くらい）</div><button type="button" class="btn" data-act="readstop">やめる</button>';
    } else if (ch.mode === 'picked' || ch.mode === 'error') {
      h += '<div class="thumbs">' + ch.urls.map(function (u, i) { return '<button type="button" data-act="zoom" data-src="' + esc(u) + '" aria-label="写真' + (i + 1) + 'を大きく見る"><img src="' + esc(u) + '" alt=""></button>'; }).join('') + '</div>';
      if (ch.mode === 'error') h += '<div class="gold">' + esc(ch.err) + '</div>';
      h += '<button type="button" class="btn main block" data-act="read"' + (S.ro ? ' disabled' : '') + '>' + (ch.mode === 'error' ? 'もう一度読み取る' : 'この写真を読み取る') + '</button>';
      if (ch.files.length < 2) h += '<div class="two"><button type="button" class="btn small" data-act="pick">もう1枚選ぶ</button><button type="button" class="btn small" data-act="pickcam">もう1枚撮る</button></div>';
      h += '<div class="two"><button type="button" class="btn small" data-act="manual"' + (S.ro ? ' disabled' : '') + '>手で入れる</button><button type="button" class="btn small" data-act="pickclear">やめる</button></div>';
    } else {
      h += '<div class="two"><button type="button" class="btn main" data-act="pick">写真を選ぶ</button><button type="button" class="btn" data-act="pickcam">カメラで撮る</button></div>' +
        '<div class="cap">2枚まで。小さい字が読みにくいときは、上半分・下半分に分けて撮ってな。撮影が出ないときは、先に撮ってから「写真を選ぶ」で。</div>' +
        '<button type="button" class="link" data-act="manual"' + (S.ro ? ' disabled' : '') + '>写真なしで、手で入れる</button>';
    }
    h += '</section>';

    var po = A.potions();
    h += '<section class="box"><div class="row">' + SP.img('potion', 40) + '<div class="grow"><h3>回復ポーション（有給）の残り</h3>' +
      (po ? '<div><span class="mid num">' + po.left + '</span>本</div><div class="cap num">最新の明細 ' + po.base + '本 −（' + L.fmtDate(po.from) + ' から今日までの有休 ' + po.used + '日）' + (po.missing ? '・読めてない月あり' : '') + '</div>' : '<div>宝箱を開けると分かる</div>') + '</div></div></section>';

    var g = A.gold();
    if (g.state === 'ok') h += '<section class="box"><h3>残業の単価（逆算）</h3><div class="num gold">約' + yen(L.roundYen(g.rate)) + '円 / 時間</div><div class="cap">確認済みの月の「普通残業 ÷ 残業時間」の平均</div></section>';

    var yms = Object.keys(S.pays).sort().reverse();
    h += '<h2 style="margin:0;font-size:16px;font-weight:400;color:var(--frame)">開けた宝箱</h2>';
    if (!yms.length) h += '<div class="cap">まだ無いで。明細を1枚入れると、給料のチェックと残業の予測が出るで。</div>';
    h += '<div class="days">';
    yms.forEach(function (ym) {
      var s = S.pays[ym], chk = A.checksFor(ym);
      h += '<button type="button" class="day' + (chk.anyNg ? ' flag' : '') + '" data-act="slip" data-ym="' + ym + '">' + SP.img('chestOpen', 40) +
        '<span class="its"><span>' + slipTitle(s) + '</span><span class="cap">' + mo(ym) + '月の冒険ぶん' + (ym < st.startYm ? '（旅立ちの前）' : '') + '</span>' +
        '<span class="cap ' + (chk.allOk ? 'ok' : chk.anyNg ? 'ng' : '') + '">' + (chk.allOk ? 'ぜんぶ合ってるで！' : chk.anyNg ? '確かめるところがあるで' : 'まだ比べられないものがある') + '</span></span>' +
        '<span class="hrs num gold">' + (s.net != null ? yen(s.net) + '円' : '') + '</span></button>';
    });
    return h + '</div>';
  };

  /* ---------- 確認画面（直せる） ---------- */
  function numIn(df, v, label, extra) {
    return '<div class="field"><label for="d-' + df + '">' + label + '</label><input type="number" inputmode="decimal" id="d-' + df + '" data-df="' + df + '" value="' + (v == null ? '' : v) + '"' + (extra || '') + '></div>';
  }
  function rowsHtml(grp, list, label) {
    var h = '<div class="box"><h3>' + label + '</h3>';
    list.forEach(function (x, i) {
      var f = L.fantasyName(x.n);
      h += '<div class="irow"><input type="text" maxlength="30" id="d-' + grp + i + 'n" data-df="' + grp + '" data-i="' + i + '" data-p="n" aria-label="' + label + (i + 1) + 'の名前" value="' + esc(x.n) + '">' +
        '<input type="number" inputmode="numeric" id="d-' + grp + i + 'a" data-df="' + grp + '" data-i="' + i + '" data-p="a" aria-label="' + label + (i + 1) + 'の金額" value="' + (x.a == null ? '' : x.a) + '">' +
        '<button type="button" class="btn small" data-act="rowdel" data-grp="' + grp + '" data-i="' + i + '" aria-label="この行を消す">×</button></div>' +
        (f ? '<div class="cap">' + f + '（' + esc(x.n) + '）</div>' : '');
    });
    return h + '<button type="button" class="btn small" data-act="rowadd" data-grp="' + grp + '">行を足す</button></div>';
  }
  A.modalHtml.slipEdit = function (d) {
    var dr = d.draft, h = '<div class="sheet full">' + A.head(d.fresh ? '読み取り結果を確かめる' : '明細の数字を直す');
    var urls = d.fresh && S.chest.urls ? S.chest.urls : (dr.photos || []).map(function (id) { return '/_blob/' + id; });
    if (urls.length) h += '<div class="thumbs">' + urls.map(function (u, i) { return '<button type="button" data-act="zoom" data-src="' + esc(u) + '" aria-label="写真' + (i + 1) + 'を大きく見る"><img src="' + esc(u) + '" alt=""></button>'; }).join('') + '</div>';
    h += '<div class="cap">' + (d.fresh ? '写真とくらべて、違うところは直してな。保存すると宝箱が開くで。' : '直したら保存してな。') + '</div>';
    h += '<div class="two">' + numIn('payY', dr.payY, '何年') + numIn('payM', dr.payM, '何月分の給与', ' min="1" max="12"') + '</div>';
    h += '<div class="two"><div class="field"><label for="d-payDate">支給日</label><input type="date" id="d-payDate" data-df="payDate" value="' + esc(dr.payDate) + '"></div>' +
      '<div class="field"><label for="d-closeDate">締日</label><input type="date" id="d-closeDate" data-df="closeDate" value="' + esc(dr.closeDate) + '"></div></div>';
    h += '<div class="cap">締日が空のときは、給与の月の前の月の末日として扱うで（例: 11月分給与 → 10月の勤務）</div>';
    h += '<div class="two">' + numIn('workDays', dr.workDays, 'クエストの日数（出勤日数）') + numIn('leaveLeft', dr.leaveLeft, 'ポーションの残り（有給残日数）', ' step="0.5"') + '</div>';
    h += rowsHtml('earn', dr.earn, '支給') + numIn('earnTotal', dr.earnTotal, '支給合計');
    h += rowsHtml('ded', dr.ded, '控除') + numIn('dedTotal', dr.dedTotal, '控除合計');
    h += numIn('net', dr.net, '持ち帰りの金貨（差引支給額）');
    if (d.msg) h += '<div class="gold">' + esc(d.msg) + '</div>';
    h += '<button type="button" class="btn main block" data-act="slipsave"' + (S.busy.slip ? ' disabled' : '') + '>' + (S.busy.slip ? '保存中…' : d.fresh ? '保存して宝箱を開ける' : '保存する') + '</button>';
    return h + '</div>';
  };
  function draftOf() { var m = A.topModal(); return m && m.type === 'slipEdit' ? m.data : null; }
  document.addEventListener('input', function (e) {
    var el = e.target, df = el && el.getAttribute && el.getAttribute('data-df'), d = draftOf();
    if (!df || !d) return;
    var dr = d.draft;
    if (df === 'earn' || df === 'ded') {
      var row = dr[df][+el.getAttribute('data-i')]; if (!row) return;
      if (el.getAttribute('data-p') === 'n') row.n = el.value.slice(0, 30); else row.a = num(el.value);
    } else if (df === 'payDate' || df === 'closeDate') dr[df] = dateStr(el.value);
    else dr[df] = num(el.value);
  });
  acts.rowadd = function (el) { var d = draftOf(); if (!d) return; d.draft[el.getAttribute('data-grp')].push({ n: '', a: null }); A.renderModal(); };
  acts.rowdel = function (el) { var d = draftOf(); if (!d) return; d.draft[el.getAttribute('data-grp')].splice(+el.getAttribute('data-i'), 1); A.renderModal(); };

  async function saveSlip(overwrite) {
    var d = draftOf(); if (!d || S.busy.slip) return;
    if (S.ro) { A.toast('今は保存できへん'); return; }
    var dr = d.draft;
    if (!(dr.payY >= 2000 && dr.payY <= 2100) || !(dr.payM >= 1 && dr.payM <= 12)) { d.msg = '何年・何月分の給与かを入れてな'; A.renderModal(); return; }
    if (dr.net == null) { d.msg = '差引支給額（手取り）を入れてな'; A.renderModal(); return; }
    var payYm = dr.payY + '-' + L.pad(dr.payM);
    var close = dr.closeDate || L.lastDay(L.addMonths(payYm, -1)), ym = close.slice(0, 7);
    if (S.pays[ym] && dr.editYm !== ym && !overwrite) {
      A.confirm(mo(ym) + '月の冒険ぶんの明細（' + slipTitle(S.pays[ym]) + '）はもう入ってるで。上書きする？', '上書きする', function () { saveSlip(true); });
      return;
    }
    S.busy.slip = true; d.msg = ''; A.renderModal();
    var old = S.pays[ym] || (dr.editYm ? S.pays[dr.editYm] : null), ids = (dr.photos || []).slice(), note = '';
    var files = d.fresh ? (S.chest.files || []) : [];
    if (files.length) {
      ids = [];
      if (S.caps.assets) {
        for (var i = 0; i < files.length; i++) {
          try { var r = await S.caps.assets.upload(files[i], files[i].type ? undefined : { type: 'image/jpeg' }); ids.push(r.id); }
          catch (e) { note = '写真は保存できへんかった（数字は保存したで）'; }
        }
      } else note = '写真は保存できへんかった（数字は保存したで）';
    }
    var clean = function (list) { return list.filter(function (x) { return x.n && x.a != null; }).map(function (x) { return { n: x.n, a: x.a }; }); };
    var slip = { ym: ym, payYm: payYm, payDate: dr.payDate || '', closeDate: close, workDays: dr.workDays, leaveLeft: dr.leaveLeft,
      earn: clean(dr.earn), ded: clean(dr.ded), earnTotal: dr.earnTotal, dedTotal: dr.dedTotal, net: dr.net, photos: ids,
      otMin: old && old.otMin != null ? old.otMin : null, at: Date.now() };
    var isNew = !S.pays[ym] && !dr.editYm;
    if (old && files.length && S.caps.assets) (old.photos || []).forEach(function (id) { S.caps.assets.delete(id).catch(function () {}); });
    if (dr.editYm && dr.editYm !== ym) { delete S.pays[dr.editYm]; A.savePay(dr.editYm); }
    S.pays[ym] = slip; A.savePay(ym);
    if (!S.months[ym] && ym >= A.MIN_YM && ym <= A.curYm()) await A.syncMonth(ym);   // その月の記録をさかのぼって読む
    await A.syncOpen();
    A.recomputeAll();
    var chk = A.checksFor(ym);
    if (chk.learn && !S.st.attMode) S.st.attMode = chk.learn;
    if (chk.allOk) S.st.flags.allOk = true;
    if (chk.ot.st === 'ok') S.st.flags.predOk = true;
    A.saveState();
    S.busy.slip = false;
    if (d.fresh) { freeUrls(); S.chest = { mode: 'list' }; }
    S.modals = [];
    var titles = A.awardTitles(), scenes = [];
    if (isNew || d.fresh) scenes.push({ type: 'chest', net: slip.net, label: slipTitle(slip) });
    titles.forEach(function (T) { scenes.push({ type: 'title', name: T.name, how: T.how }); });
    A.renderAll();
    A.playScenes(scenes, function () { A.openModal('slip', { ym: ym }); if (note) A.toast(note); });
  }
  acts.slipsave = function () { saveSlip(false); };

  /* ---------- 明細の中身 ---------- */
  function kv(k, v, cls) { return '<div class="kv"><span>' + k + '</span><span class="v num ' + (cls || '') + '">' + v + '</span></div>'; }
  function itemsHtml(list) {
    return list.map(function (x) {
      var f = L.fantasyName(x.n);
      return kv(f ? f + '<small>（' + esc(x.n) + '）</small>' : esc(x.n), yen(x.a) + '円');
    }).join('');
  }
  function sign(n) { return (n > 0 ? '+' : n < 0 ? '−' : '±') + yen(Math.abs(n)); }
  function checksHtml(ym, chk) {
    var h = '<div class="box"><h3>給料は合ってる？</h3>';
    if (chk.allOk) h += '<div class="mid ok">ぜんぶ合ってるで！</div>';
    else if (!chk.anyNg) h += '<div class="ok">ズレは見つからんかったで（まだ比べられないものがある）</div>';
    var d = chk.days;
    h += '<div><span class="tag ' + (d.st === 'ok' ? 'gh' : d.st === 'ng' ? 'q' : 'off') + '">1 日数</span> ';
    if (d.st === 'na') h += '比べられへん（' + (S.comp[ym] ? '明細に出勤日数が無い' : 'アプリにその月の記録が無い') + '）';
    else if (d.st === 'ok') h += '明細 ' + d.slip + '日・アプリ ' + d.app + '日。合ってる';
    else h += '<span class="ng">明細 ' + d.slip + '日・アプリ ' + d.a + '日（有休も入れると ' + d.b + '日）。ずれてるで。クエスト記録で' + mo(ym) + '月を確かめてな</span>';
    h += '</div>';
    var p = chk.prev;
    h += '<div><span class="tag ' + (p.st === 'ok' ? 'gh' : p.st === 'ng' ? 'q' : 'off') + '">2 前の月</span> ';
    if (p.st === 'na') h += '比べる明細がまだ無いよ';
    else {
      h += p.st === 'ok' ? '基本給と手当は前の月と同じ' : '<span class="ng">基本給か手当が前の月から変わってるで</span>';
      if (p.netDiff != null) h += '。手取りの差 ' + sign(p.netDiff) + '円';
      if (p.diffs.length) h += '<div class="cap">' + p.diffs.map(function (x) {
        return esc(x.n) + ' ' + (x.from == null ? '（新しい）' : yen(x.from)) + ' → ' + (x.to == null ? '（無し）' : yen(x.to));
      }).join('<br>') + '</div>';
    }
    h += '</div>';
    var o = chk.ot;
    h += '<div><span class="tag ' + (o.st === 'ok' ? 'gh' : o.st === 'ng' ? 'q' : 'off') + '">3 残業</span> ';
    if (o.zero) h += '<span class="ng">この月は残業時間が見つからないよ（普通残業 ' + yen(o.real) + '円）</span>';
    else if (o.st === 'na') h += '予測に使える単価がまだ無いで（ほかの月の明細と「確認済み」が要る）';
    else if (o.st === 'ok') h += '予測どおり（予測 約' + yen(L.roundYen(o.pred)) + '円・明細 ' + yen(o.real) + '円）';
    else h += '<span class="ng">予測より約' + yen(L.roundYen(Math.abs(o.diff))) + '円' + (o.diff > 0 ? '多い' : '少ない') + '（予測 約' + yen(L.roundYen(o.pred)) + '円・明細 ' + yen(o.real) + '円）</span>';
    h += '</div>';
    if (chk.sums.length) h += '<div class="ng">読み取りか明細の数字を確かめてね:<br>' + chk.sums.map(function (x) { return x.what + '（足し算 ' + yen(x.calc) + '円・明細 ' + yen(x.slip) + '円）'; }).join('<br>') + '</div>';
    return h + '</div>';
  }
  A.modalHtml.slip = function (d) {
    var ym = d.ym, s = S.pays[ym], st = S.st;
    if (!s) return '<div class="sheet">' + A.head('明細') + '<div class="cap">この明細はもう無いで</div></div>';
    var chk = A.checksFor(ym), ri = A.rate(), scope = st.settings.otScope;
    var h = '<div class="sheet full">' + A.head(slipTitle(s));
    h += '<div class="cap">' + mo(ym) + '月の冒険ぶん' + (ym < st.startYm ? '（旅立ちの前。地図やレベルには入らへん）' : '') + '</div>';
    h += '<div class="box center">' + '<div class="row" style="justify-content:center">' + SP.img('chestOpen', 64) + '</div><div class="cap">持ち帰りの金貨（差引支給額）</div><div class="big num gold">' + (s.net != null ? yen(s.net) : '—') + '<span class="mid">円</span></div></div>';
    h += '<div class="box">' + kv('支給日', s.payDate ? L.fmtDate(s.payDate) : '—') + kv('締日', L.fmtDate(s.closeDate)) +
      kv('クエストの日数<small>（出勤日数）</small>', s.workDays != null ? s.workDays + '日' : '—') +
      kv('回復ポーションの残り<small>（有給残日数）</small>', s.leaveLeft != null ? s.leaveLeft + '日' : '—') + '</div>';
    h += '<div class="box"><h3>支給</h3>' + itemsHtml(s.earn) + kv('支給合計', s.earnTotal != null ? yen(s.earnTotal) + '円' : '—', 'gold') + '</div>';
    h += '<div class="box"><h3>控除</h3>' + itemsHtml(s.ded) + kv('控除合計', s.dedTotal != null ? yen(s.dedTotal) + '円' : '—') + '</div>';
    h += checksHtml(ym, chk);

    var appMin = st.sums[ym] ? L.otMin(st.sums[ym], scope) : null, useMin = s.otMin != null ? s.otMin : appMin, amt = L.otAmount(s), note = ri.notes[ym];
    h += '<div class="box"><h3>残業の単価（この月）</h3>' +
      kv('夜の戦利品<small>（普通残業）</small>', amt != null ? yen(amt) + '円' : '—') +
      kv('アプリの記録の残業時間', appMin != null ? L.fmtH(appMin) + '時間' : '記録なし') +
      (s.otMin != null ? kv('手で入れた残業時間', L.fmtH(s.otMin) + '時間', 'gold') : '') +
      (amt && useMin ? kv('この月の単価', '約' + yen(L.roundYen(amt / (useMin / 60))) + '円/時間') : '');
    if (note === 'zero') h += '<div class="ng">この月は残業時間が見つからないよ（単価には使わへん）</div>';
    if (note === 'odd') h += '<div class="ng">数え方が合ってないかも（ほかの月の単価と大きく違う）</div>';
    if (note === 'nodata') h += '<div class="cap">この月の記録がアプリに無い。下に残業時間を手で入れられるで</div>';
    if (note === 'unverified') h += '<div class="cap">この月を「確認済み」にすると、単価に使うで</div>';
    h += '<label class="check" for="sv"><input type="checkbox" id="sv" data-act="slipverify" data-ym="' + ym + '"' + (st.verified[ym] ? ' checked' : '') + '>' + mo(ym) + '月の記録は確認済み</label>';
    h += '<div class="field"><label for="otm">残業時間を手で入れる（時間。空にするとアプリの記録を使う）</label><div class="row"><input type="number" id="otm" inputmode="decimal" min="0" step="0.5" style="width:120px" value="' + (s.otMin != null ? L.hours(s.otMin) : '') + '"><button type="button" class="btn small" data-act="otsave" data-ym="' + ym + '">入れる</button></div></div>';
    if (ri.rate != null) h += kv('いまの単価（平均）', '約' + yen(L.roundYen(ri.rate)) + '円/時間', 'gold') + '<div class="cap">' + ri.used.length + 'か月ぶんの平均</div>';
    h += '</div>';
    if ((s.photos || []).length) h += '<div class="box"><h3>写真</h3><div class="thumbs">' + s.photos.map(function (id, i) {
      var u = '/_blob/' + encodeURIComponent(id);
      return '<button type="button" data-act="zoom" data-src="' + u + '" aria-label="写真' + (i + 1) + 'を大きく見る"><img src="' + u + '" alt="" loading="lazy"></button>';
    }).join('') + '</div></div>';
    h += '<div class="two"><button type="button" class="btn" data-act="slipedit" data-ym="' + ym + '">数字を直す</button><button type="button" class="btn warn" data-act="slipdel" data-ym="' + ym + '">この明細を消す</button></div>';
    return h + '</div>';
  };
  A.modalHtml.zoom = function (d) {
    return '<div class="sheet full">' + A.head('写真') + '<div class="two"><button type="button" class="btn" data-act="zoomout">小さく</button><button type="button" class="btn" data-act="zoomin">大きく</button></div>' +
      '<div class="zoom"><img src="' + esc(d.src) + '" alt="給料明細の写真" style="width:' + (d.z || 1) * 100 + '%"></div><div class="cap">指でなぞって動かせるで</div></div>';
  };

  acts.pick = function () { $('pick').click(); };
  acts.pickcam = function () { cam.click(); };
  acts.pickclear = function () { setFiles([]); };
  acts.read = function () { readSlip(); };
  acts.readstop = function () { if (S.chest.ctl) S.chest.ctl.abort(); };
  acts.manual = function () { A.openModal('slipEdit', { draft: blankDraft(), fresh: S.chest.mode === 'picked' || S.chest.mode === 'error' }); };
  acts.slip = function (el) { A.openModal('slip', { ym: el.getAttribute('data-ym') }); };
  acts.slipedit = function (el) { var s = S.pays[el.getAttribute('data-ym')]; if (s) A.openModal('slipEdit', { draft: fromSlip(s), fresh: false }); };
  acts.slipdel = function (el) {
    var ym = el.getAttribute('data-ym'), s = S.pays[ym]; if (!s || S.ro) return;
    A.confirm(slipTitle(s) + ' の明細を消す？（写真も消えるで）', '消す', function () {
      if (S.caps.assets) (s.photos || []).forEach(function (id) { S.caps.assets.delete(id).catch(function () {}); });
      delete S.pays[ym]; A.savePay(ym);
      S.modals = []; A.settle({ quiet: true });
    });
  };
  acts.zoom = function (el) { A.openModal('zoom', { src: el.getAttribute('data-src'), z: 1 }); };
  acts.zoomin = function () { var m = A.topModal(); m.data.z = Math.min(4, (m.data.z || 1) + 0.5); A.renderModal(); };
  acts.zoomout = function () { var m = A.topModal(); m.data.z = Math.max(1, (m.data.z || 1) - 0.5); A.renderModal(); };
  acts.otsave = function (el) {
    var ym = el.getAttribute('data-ym'), s = S.pays[ym]; if (!s || S.ro) return;
    var v = num($('otm').value);
    s.otMin = v == null || v < 0 ? null : Math.round(v * 60);
    A.savePay(ym); A.renderAll();
    A.toast(s.otMin == null ? 'アプリの記録を使うで' : '残業時間を入れたで');
  };
  A.onChange = function (el, act) {
    if (act !== 'slipverify') return false;
    A.setVerified(el.getAttribute('data-ym'), el.checked);
    return true;
  };
})(window);
