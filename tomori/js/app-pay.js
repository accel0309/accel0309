/* 宝箱（給料明細）: 写真を選ぶ → 読み取り → 確かめる → 保存 → 明細の詳細。計算は logic.js の F章 */
(function () {
  'use strict';
  var A = window.A, S = window.S, L = window.L, ST = window.ST, esc = A.esc;
  function $(id) { return document.getElementById(id); }
  function mo(ym) { return +ym.slice(5, 7); }
  function yen(n) { return L.yen(n) + '円'; }
  function sign(n) { return (n > 0 ? '＋' : n < 0 ? '−' : '±') + L.yen(Math.abs(n)) + '円'; }
  function top() { return S.stack.length ? S.stack[S.stack.length - 1] : null; }
  function slipTitle(s) { return mo(s.payMonth) + '月分給与（' + mo(s.workMonth) + '月のはたらき）'; }

  var P = S.pay = { files: [null, null], urls: [null, null], small: [null, null], ids: [null, null], mode: 'pick', err: null, note: '', slot: 0, draft: null, hint: null, again: false };

  /* ---------- 数字（単価・ポーション・もらえる日） ---------- */
  function slips() { return Object.keys(S.payslip).sort().reverse().map(function (k) { return S.payslip[k]; }).filter(function (s) { return s && s.payMonth; }); }
  A.slips = slips;
  function monthDoc(ym) { return S.month[ym] || null; }
  function hasRecord(ym) { return !!S.cal[ym]; }
  // その月の残業時間（分）。手で入れた時間があればそれ。記録が無ければ null
  function otMinOf(ym) {
    var d = monthDoc(ym);
    if (d && d.manualOvertimeHours != null) return Math.round(d.manualOvertimeHours * 60);
    if (!hasRecord(ym)) return null;
    var m = S.comp[ym] || A.recompute(ym), set = {};
    Object.keys(S.settings).forEach(function (k) { set[k] = S.settings[k]; });
    set.targetHours = A.targetOf(ym);
    return L.otMin(m, set);
  }
  function rateList() {
    var seen = {}, out = [];
    slips().forEach(function (s) {
      if (seen[s.workMonth]) return;
      seen[s.workMonth] = 1;
      var d = monthDoc(s.workMonth);
      out.push({ ym: s.workMonth, amount: L.slipOt(s), otMin: otMinOf(s.workMonth) || 0, confirmed: !!(d && d.confirmed), skip: !!(d && d.rateSkip) });
    });
    return out;
  }
  A.payRate = function () { return L.rateOf(rateList()).rate; };
  A.potion = function () {
    var list = slips(), s = null;
    for (var i = 0; i < list.length && !s; i++) if (list[i].leaveRemain != null) s = list[i];
    if (!s) return null;
    var p = L.potionLeft(s.leaveRemain, s.cutoff, A.allLeaveDates(), A.today());
    if (p) { p.from = s.payMonth; p.remain = s.leaveRemain; }
    return p;
  };
  A.payWhen = function (ym) { return L.payDay(ym, slips()).text; };
  A.goldHint = function () { return slips().length ? 'クエスト記録で、明細の月を「確認済み」にすると予測が出るで' : '明細を1枚入れると予測が出ます'; };
  function checks(s) {
    var c = { sums: L.slipSums(s), wd: L.checkWorkdays(s.workdays, hasRecord(s.workMonth) ? (S.comp[s.workMonth] || A.recompute(s.workMonth)) : null, S.settings.workdayRule),
      diff: L.slipDiff(s, S.payslip[L.addMonths(s.payMonth, -1)] || null), ot: L.checkOt(s.workMonth, rateList()) };
    c.ng = (c.wd.state === 'ng' ? 1 : 0) + (c.ot.state === 'ng' ? 1 : 0);
    return c;
  }
  A.payChecks = checks;
  // 明細の月と、ポーションを数える月（締日の次の日〜今月）のカレンダーを、まだ読んでいなければ読む
  A.syncMore = async function () {
    var need = {}, cur = A.curYm(), list = slips(), ym;
    list.forEach(function (s) { need[s.workMonth] = 1; });
    for (var i = 0; i < list.length; i++) if (list[i].leaveRemain != null && list[i].cutoff) {
      for (ym = L.addDays(list[i].cutoff, 1).slice(0, 7); ym < cur; ym = L.addMonths(ym, 1)) need[ym] = 1;
      break;
    }
    var yms = Object.keys(need).sort();
    for (var j = 0; j < yms.length; j++) if (yms[j] >= A.MIN_YM && yms[j] < cur && !S.cal[yms[j]]) { if (!(await A.syncMonth(yms[j]))) return false; }
    learnRule();
    return true;
  };
  // 出勤日数の数え方（有休を入れる・入れない）: 古い明細から見て、最初に合った方を覚える（D-10）
  function learnRule() {
    if (S.settings.workdayRule != null || S.ro) return;
    var list = slips().reverse();
    for (var i = 0; i < list.length; i++) { var c = checks(list[i]); if (c.wd.learn) { A.setSetting('workdayRule', c.wd.learn); return; } }
  }
  function setMonth(ym, k, v) { var d = S.month[ym] || (S.month[ym] = ST.newMonth()); d[k] = v; A.save('month-' + ym); }

  /* ---------- 写真 ---------- */
  function toBlob(c, q) { return new Promise(function (r) { c.toBlob(function (b) { r(b); }, 'image/jpeg', q || 0.9); }); }
  // 送る前に小さくする（長い辺 max px）。向きもここで直る。できなければ元のまま
  async function shrink(file, max, crop) {
    try {
      var bmp = await createImageBitmap(file), w = bmp.width, h = bmp.height, sx = 0, sy = 0, sw = w, sh = h;
      if (crop) { if (h >= w) { sy = Math.round(h * crop[0]); sh = Math.round(h * (crop[1] - crop[0])); } else { sx = Math.round(w * crop[0]); sw = Math.round(w * (crop[1] - crop[0])); } }
      var k = Math.min(1, max / Math.max(sw, sh));
      if (k === 1 && !crop && file.size < 3000000 && /jpeg|png/.test(file.type)) return file;
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
      c.getContext('2d').drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
      var b = await toBlob(c);
      return b || file;
    } catch (e) { return file; }
  }
  function freeSlot(i, del) {
    if (P.urls[i]) { try { URL.revokeObjectURL(P.urls[i]); } catch (e) {} }
    if (del && P.ids[i] && S.caps.assets && S.caps.assets.delete) { try { S.caps.assets.delete(P.ids[i]).catch(function () {}); } catch (e) {} }
    P.files[i] = P.urls[i] = P.small[i] = P.ids[i] = null;
  }
  // 写真の画面をはじめの形に戻す。del＝置いたまま使わなかった写真を片づける
  function resetPhotos(del) { freeSlot(0, del); freeSlot(1, del); P.mode = 'pick'; P.err = null; P.note = ''; P.again = false; P.draft = null; clearTimeout(P.slowT); }
  $('pick').addEventListener('change', function () {
    var f = this.files && this.files[0], i = P.slot;
    this.value = '';
    if (!f) return;
    if (!/^image\/(jpeg|png)$/.test(f.type) && !/\.(jpe?g|png)$/i.test(f.name || '')) { P.note = '写真（JPEGかPNG）にしてな'; A.renderAll(); return; }
    freeSlot(i, true);
    P.files[i] = f; P.urls[i] = URL.createObjectURL(f); P.note = ''; P.err = null; P.again = false;
    A.renderAll();
  });

  /* ---------- 読み取り（F-2） ---------- */
  var SHAPE = [
    '書いてある内容を読み取り、次の形の JSON オブジェクトだけを返してください（説明の文は書かない）。',
    '{',
    ' "payMonth": "YYYY-MM"（「○年○月分給与」の年と月。和暦は西暦に直す）,',
    ' "payDate": "YYYY-MM-DD"（支給日）,',
    ' "cutoff": "YYYY-MM-DD"（締日）,',
    ' "workdays": 数字（出勤日数）,',
    ' "leaveRemain": 数字（有給の残日数）,',
    ' "pay": [ { "name": "項目名", "amount": 数字 } ]（支給の項目。上から順に。合計の行は入れない）,',
    ' "deduct": [ { "name": "項目名", "amount": 数字 } ]（控除の項目。上から順に。合計の行は入れない）,',
    ' "payTotal": 数字（支給合計）,',
    ' "deductTotal": 数字（控除合計）,',
    ' "net": 数字（差引支給額）',
    '}',
    '決まり: 金額は円の数字だけ（カンマや「円」は付けない）。項目名は明細に書いてある通りに。金額が空か0の項目は入れない。',
    '読めない欄・書いていない欄は、推測せず null。氏名・会社名・住所・社員番号は出力に入れない。'
  ].join('\n');
  var HEAD = {
    one: 'これは日本の給与明細の写真です。',
    bands: 'これは日本の給与明細の写真です。1枚目は明細の全体、2枚目と3枚目は同じ明細を2つに分けて拡大したものです。重なって写っている行は1回だけ数えてください。',
    two: 'これは日本の給与明細の写真です。同じ1枚の明細を、上半分と下半分に分けて撮った2枚です。両方に写っている行は1回だけ数えてください。',
    part: 'これは日本の給与明細の写真です。明細の一部だけが写っていることがあります。写っていない欄は null に、写っていない項目は入れないでください。'
  };
  function errType(code) {
    if (/not_granted|disabled|not_declared|unavailable|removed|denied|consent/.test(code)) return 'F1';
    if (/rate_limit|overload|busy|quota|capacity/.test(code)) return 'F2';
    return 'F3';
  }
  function canRead() { return !!S.caps.sample && P.noRead !== true; }
  function nowIso() { return L.wallToIso(L.msToWall(A.clockMs())); }
  function armSlow() { clearTimeout(P.slowT); P.slow = false; P.slowT = setTimeout(function () { if (P.mode === 'reading') { P.slow = true; A.renderAll(); } }, 120000); }
  async function go(manual) {
    if (P.mode === 'reading') return;
    var ctl = { aborted: false, ac: typeof AbortController === 'function' ? new AbortController() : null };
    P.ctl = ctl; P.mode = 'reading'; P.step = 'up'; P.err = null; P.note = '';
    armSlow(); A.renderAll();
    var idx = [0, 1].filter(function (i) { return P.files[i]; });
    try {
      // 1. 写真を置く（assets）。置けなければ、ここで止める
      for (var a = 0; a < idx.length; a++) {
        var i = idx[a], f = P.files[i];
        if (!P.small[i]) { var sm = await shrink(f, 2400); if (P.files[i] !== f) return; P.small[i] = sm; }
        if (!P.ids[i] && S.caps.assets) {
          var id = null;
          try { var r = await S.caps.assets.upload(P.small[i]); id = r && r.id; } catch (e) { id = null; }
          if (P.files[i] !== f) { if (id) dropPhotos([id]); return; }               // 待っている間に写真を替えた
          P.ids[i] = id;
          if (!id) { if (ctl !== P.ctl) return; clearTimeout(P.slowT); P.mode = 'pick'; P.err = { type: 'E' }; A.renderAll(); return; }
        }
        if (ctl.aborted || ctl !== P.ctl) return;
      }
      if (manual) { clearTimeout(P.slowT); P.mode = 'pick'; openConfirm(blank(), 'manual', true); return; }
      // 2. 読み取り（AIは読むだけ。判定はページの計算でする）
      P.step = 'read'; A.renderAll();
      var sample = S.caps.sample;
      if (!sample) throw { code: 'not_granted' };
      var lim = await sample.limits().catch(function () { return null; });
      if (!lim || !lim.images) throw { code: 'images_unavailable' };
      var max = lim.images.maxCount || 1, opt = function (imgs) { var o = { images: imgs }; if (P.again) o.cache = false; if (ctl.ac) o.signal = ctl.ac.signal; return o; }, data;
      if (idx.length <= max) {
        var imgs = idx.map(function (k) { return P.small[k]; }), head = idx.length === 2 ? HEAD.two : HEAD.one;
        if (idx.length === 1 && max >= 3) {                       // 1枚だけの時は、全体と、2つに分けて拡大したものを送る（小さい字のため）
          var b1 = await shrink(P.files[idx[0]], 2000, [0, 0.56]), b2 = await shrink(P.files[idx[0]], 2000, [0.44, 1]);
          if (b1 !== P.files[idx[0]] && b2 !== P.files[idx[0]]) { imgs = [P.small[idx[0]], b1, b2]; head = HEAD.bands; }
        }
        data = L.slipNorm(await sample.json(head + '\n' + SHAPE, opt(imgs)));
      } else {                                                    // 1回に1枚しか送れない時は、1枚ずつ読んで合わせる
        data = L.slipNorm(await sample.json(HEAD.part + '\n' + SHAPE, opt([P.small[idx[0]]])));
        if (ctl.aborted) return;
        data = L.slipMerge(data, L.slipNorm(await sample.json(HEAD.part + '\n' + SHAPE, opt([P.small[idx[1]]]))));
      }
      if (ctl.aborted || ctl !== P.ctl) return;
      if (!data.pay.length && !data.deduct.length && data.net == null && data.payTotal == null) throw { code: 'bad_shape' };
      clearTimeout(P.slowT); P.mode = 'pick'; P.again = true;
      openConfirm(fromRead(data), 'ai', true);
    } catch (e) {
      if (ctl.aborted || ctl !== P.ctl) return;
      var code = String((e && e.code) || 'error');
      clearTimeout(P.slowT); P.mode = 'pick'; P.again = true;
      if (code !== 'cancelled' && code !== 'aborted') { P.err = { type: errType(code) }; if (P.err.type === 'F1') P.noRead = true; }
      A.renderAll();
    }
  }
  function cancelRead() {
    if (P.mode !== 'reading') return;
    var c = P.ctl;
    if (c) { c.aborted = true; try { if (c.ac) c.ac.abort(); } catch (e) {} }
    P.ctl = null; clearTimeout(P.slowT); P.mode = 'pick'; P.again = true;
    A.renderAll();
  }

  /* ---------- 確かめる画面の下書き ---------- */
  function blank() {
    return { payMonth: P.hint || A.curYm(), payDate: null, cutoff: null, workdays: null, leaveRemain: null,
      pay: [{ name: '基本給', amount: null }], deduct: [{ name: '健康保険', amount: null }], payTotal: null, deductTotal: null, net: null, miss: {} };
  }
  function fromRead(d) {
    var miss = {};
    ['payMonth', 'payDate', 'cutoff', 'workdays', 'leaveRemain', 'payTotal', 'deductTotal', 'net'].forEach(function (k) { if (d[k] == null) miss[k] = 1; });
    d.pay.concat(d.deduct).forEach(function (x) { if (x.amount == null) x.miss = 1; });
    d.miss = miss;
    return d;
  }
  function openConfirm(d, readBy, fresh) {
    d.readBy = readBy; d.fresh = !!fresh; d.dirty = false; d.editOf = d.editOf || null;
    d.photos = fresh ? [0, 1].map(function (i) { return P.ids[i]; }).filter(Boolean) : (d.photos || []);
    P.draft = d;
    A.push({ v: 'confirm' });
  }
  function editSlip(s) {
    var d = L.slipNorm(s);
    d.miss = {}; d.editOf = s.payMonth; d.photos = (s.photos || []).slice();
    openConfirm(d, s.readBy || 'ai', false);
  }
  function monthOptions(sel) {
    var cur = A.curYm(), h = sel ? '' : '<option value="" selected>選んでな</option>', seen = false;
    for (var i = 1; i >= -24; i--) { var ym = L.addMonths(cur, i); if (ym === sel) seen = true; h += '<option value="' + ym + '"' + (ym === sel ? ' selected' : '') + '>' + (+ym.slice(0, 4)) + '年' + mo(ym) + '月</option>'; }
    if (sel && !seen) h += '<option value="' + esc(sel) + '" selected>' + (+sel.slice(0, 4)) + '年' + mo(sel) + '月</option>';
    return h;
  }
  function missNote(on) { return on ? '<p class="c-orange miss">読めへんかったで</p>' : ''; }
  function numIn(attrs, v, miss, label) {
    return '<input type="text" inputmode="numeric" autocomplete="off" class="num' + (miss ? ' bad' : '') + '" ' + attrs + ' value="' + (v == null ? '' : v) + '" aria-label="' + label + '">';
  }
  function frow(label, word, body, miss) { return '<div class="frow"><span class="lb">' + label + (word ? '<span class="sub"> ' + word + '</span>' : '') + '</span><span class="in">' + body + '</span></div>' + missNote(miss); }
  function wd(date) { return date ? '（' + L.WD[L.dow(date)] + '）' : ''; }
  function rowsHtml(g, list) {
    var h = '';
    list.forEach(function (x, i) {
      var at = 'data-pg="' + g + '" data-pi="' + i + '"', w = L.payWord(x.name);
      h += '<div class="prow"><div class="pn">' +
        (x.edit ? '<input type="text" ' + at + ' data-pk="name" value="' + esc(x.name) + '" placeholder="項目の名前" maxlength="30" aria-label="項目の名前">' :
          '<button class="pname" data-act="prename" ' + at + '>' + esc(x.name || '（名前なし）') + '</button>') +
        '<span class="sub fan">' + (w ? esc(w) : '') + '</span></div>' +
        numIn(at + ' data-pk="amount"', x.amount, x.miss, esc(x.name) + 'の金額') + '<span>円</span>' +
        '<button class="x" data-act="prowdel" ' + at + ' aria-label="' + esc(x.name) + 'を消す">×</button></div>' + missNote(x.miss);
    });
    return h + '<div class="btns one"><button class="btn ghost" data-act="prowadd" data-pg="' + g + '">＋項目を足す</button></div>';
  }
  function sumBand(d) {
    var bad = L.slipSums(d);
    if (bad.length) return bad.map(function (x) { return '<p class="sumb ng">' + x.label + 'が合わへん（差 ' + yen(Math.abs(x.diff)) + '）。読み取りか明細の数字を確かめてね</p>'; }).join('');
    if (d.payTotal == null || d.deductTotal == null || d.net == null) return '<p class="sumb none">合計の欄が空やで（空のままなら足し算で入れとく）</p>';
    return '<p class="sumb ok">✓ 合計はぴったりやで</p>';
  }
  function vConfirm() {
    var d = P.draft, h = '';
    if (!d) return '';
    if (d.photos.length || (d.fresh && (P.urls[0] || P.urls[1]))) h += '<div class="btns one" style="margin:0 0 8px"><button class="btn" data-act="pzoom">写真を見る</button></div>';
    h += '<p class="sub">紙の明細と見比べて、違う所は直してな</p>';
    h += '<h3 class="sec">基本</h3>';
    h += frow('何月分の給与', '', '<select data-pf="payMonth" class="' + (d.payMonth ? '' : 'bad') + '" aria-label="何月分の給与">' + monthOptions(d.payMonth) + '</select>分', d.miss.payMonth);
    h += frow('支給日', '', '<input type="date" data-pf="payDate" class="' + (d.miss.payDate ? 'bad' : '') + '" value="' + (d.payDate || '') + '" aria-label="支給日"><span class="wd">' + wd(d.payDate) + '</span>', d.miss.payDate);
    h += frow('締日', '', '<input type="date" data-pf="cutoff" class="' + (d.miss.cutoff ? 'bad' : '') + '" value="' + (d.cutoff || '') + '" aria-label="締日"><span class="wd">' + wd(d.cutoff) + '</span>', d.miss.cutoff);
    if (!d.cutoff && d.payMonth) h += '<p class="sub">締日が空なら、前の月の末日（' + L.fmtDate(L.slipCutoff(d.payMonth, null)) + '）にするで</p>';
    h += frow('出勤日数', '', numIn('data-pf="workdays"', d.workdays, d.miss.workdays, '出勤日数') + '日', d.miss.workdays);
    h += frow('有給残日数', '', numIn('data-pf="leaveRemain"', d.leaveRemain, d.miss.leaveRemain, '有給残日数') + '日', d.miss.leaveRemain);
    h += '<h3 class="sec">支給</h3>' + rowsHtml('pay', d.pay);
    h += '<h3 class="sec">控除</h3>' + rowsHtml('deduct', d.deduct);
    h += '<h3 class="sec">合計</h3>';
    h += frow('支給合計', '', numIn('data-pf="payTotal"', d.payTotal, d.miss.payTotal, '支給合計') + '円', d.miss.payTotal);
    h += frow('控除合計', '', numIn('data-pf="deductTotal"', d.deductTotal, d.miss.deductTotal, '控除合計') + '円', d.miss.deductTotal);
    h += frow('差引支給額', '', numIn('data-pf="net"', d.net, d.miss.net, '差引支給額') + '円', d.miss.net);
    h += '<div id="sumband">' + sumBand(d) + '</div>';
    if (d.editOf) h += '<div class="btns one" style="margin-top:24px"><button class="btn ghost" data-act="pdelete">この明細を消す</button></div>';
    return h;
  }
  document.addEventListener('input', function (ev) {
    var b = ev.target, d = P.draft;
    if (!d || !b || !b.dataset || top() == null || top().v !== 'confirm') return;
    if (b.dataset.pk) {
      var x = d[b.dataset.pg] && d[b.dataset.pg][+b.dataset.pi];
      if (!x) return;
      if (b.dataset.pk === 'name') { x.name = b.value.trim().slice(0, 30); var f = b.parentNode.querySelector('.fan'); if (f) f.textContent = L.payWord(x.name) || ''; }
      else { x.amount = L.num(b.value); x.miss = 0; b.classList.remove('bad'); }
    } else if (b.dataset.pf && b.type === 'text') {
      d[b.dataset.pf] = L.num(b.value); d.miss[b.dataset.pf] = 0; b.classList.remove('bad');
    } else return;
    d.dirty = true;
    var sb = $('sumband'); if (sb) sb.innerHTML = sumBand(d);
  });
  document.addEventListener('change', function (ev) {
    var b = ev.target, d = P.draft, f = b && b.dataset && b.dataset.pf;
    if (!d || !f || b.type === 'text' || !top() || top().v !== 'confirm') return;
    if (f === 'payMonth' && b.value && d.payMonth && d.cutoff === L.slipCutoff(d.payMonth, null)) d.cutoff = L.slipCutoff(b.value, null);   // 締日が前の月の末日なら、月と一緒に動かす
    d[f] = b.value || null; d.miss[f] = 0; d.dirty = true;
    A.renderAll();
  });

  /* ---------- 保存 ---------- */
  function dropPhotos(ids) { var as = S.caps.assets; if (as && as.delete) ids.forEach(function (id) { try { as.delete(id).catch(function () {}); } catch (e) {} }); }
  function save(force) {
    var d = P.draft;
    if (!d || P.saving) return;
    if (!d.payMonth) { A.toast('何月分の給与か、選んでな'); return; }
    var key = d.payMonth, old = S.payslip[key] || null;
    if (old && d.editOf !== key && !force) { A.ask(mo(key) + '月分はもうあるで。上書きする？', '上書きする', 'やめる', function () { save(true); }); return; }
    var doc = L.slipDoc(d, d.photos, nowIso(), d.readBy), first = !slips().length, fresh = d.fresh, was = d.editOf && d.editOf !== key ? S.payslip[d.editOf] : null;
    S.payslip[key] = doc; A.save('payslip-' + key);
    if (was) { delete S.payslip[d.editOf]; A.save('payslip-' + d.editOf); }          // 何月分かを直した時は、前のキーを消す
    var gone = [];
    [old, was].forEach(function (o) { if (o) (o.photos || []).forEach(function (id) { if (doc.photos.indexOf(id) < 0) gone.push(id); }); });
    dropPhotos(gone);                                                                   // 使わなくなった写真を片づける
    if (fresh) { P.ids = [null, null]; }
    learnRule();
    P.draft = null;
    A.settle();
    // 画面: 確かめる画面（と写真の画面）を閉じて、明細の詳細へ
    var n = fresh ? 2 : 1, slipTop = !fresh && S.stack.length >= 2 && S.stack[S.stack.length - 2].v === 'slip';
    S.stack.splice(S.stack.length - n, n);
    if (slipTop) { S.stack[S.stack.length - 1] = { v: 'slip', id: key }; A.dropHistory(1); }
    else { S.stack.push({ v: 'slip', id: key }); A.dropHistory(n - 1); }
    if (fresh) resetPhotos(false);
    S.tab = 'chest';
    A.renderAll();
    if (fresh) (A.fxChestOpen || chestOpen)(doc, first);
    else A.toast('保存したで');
    A.syncMore().then(function () { A.settle(); A.renderAll(); });
  }
  function remove(key) {
    var s = S.payslip[key];
    if (!s) return;
    delete S.payslip[key]; A.save('payslip-' + key);
    dropPhotos(s.photos || []);
    P.draft = null;
    S.stack = []; A.dropHistory(2);
    A.settle(); A.renderAll(); A.toast('消したで');
  }
  // 宝箱が開く（保存の後だけ）。絵と動きは演出の段階で差し替える
  function chestOpen(doc) {
    var el = $('fx');
    el.innerHTML = '<div class="fxbox" role="dialog" aria-modal="true"><div class="chestbig">' + A.ic('ic_chest', { k: 4, anim: 'open' }) + '</div><p>宝箱が開いた！</p><p class="sub">持ち帰りの金貨（差引支給額）</p>' +
      '<p class="n48 c-gold">' + yen(doc.net) + '</p><button class="btn main" data-act="fxnext">つぎへ</button></div>';
    el.hidden = false;
  }

  /* ---------- 宝箱の一覧 ---------- */
  function sec(t) { return '<h3 class="sec">' + t + '</h3>'; }
  function potionWin() {
    var p = A.potion();
    if (!p) return '<section class="win"><h2>回復ポーション</h2><p>宝箱を開けると分かる</p></section>';
    return '<section class="win"><h2>回復ポーション</h2><p class="icrow">' + A.ic('ic_potion', { k: 2 }) + '<span>残り<span class="n32 c-red">' + p.left + '</span>本</span></p>' +
      '<p class="sub">' + mo(p.from) + '月分の明細（有給残' + p.remain + '日）から ' + (p.used ? p.used + '日使ったで' : 'まだ使ってへんで') + '</p></section>';
  }
  A.chestHtml = function () {
    var list = slips(), cur = A.curYm(), h = '';
    if (!list.length) {
      return '<div class="empty"><div class="chestbig">' + A.ic('ic_chest', { k: 4, frame: 0 }) + '</div><p>まだ宝箱がないで。<br>給料明細の写真を入れてみてな</p>' +
        '<button class="btn main" data-act="pnew">＋ 明細の写真を入れる</button></div>';
    }
    h += potionWin();
    h += '<button class="btn main wide" data-act="pnew">＋ 明細の写真を入れる</button>';
    h += sec('宝箱の一覧') + '<ul class="chests">';
    [L.addMonths(cur, 1), cur].forEach(function (pm) {                                  // まだ届いていない宝箱
      if (S.payslip[pm]) return;
      var wm = L.addMonths(pm, -1);
      h += '<li><button class="chest" data-act="pnew" data-pm="' + pm + '">' + A.ic('ic_chest_wait') + '<span class="ct"><b>' + mo(pm) + '月分給与（' + mo(wm) + '月のはたらき）</b>' +
        '<span class="sub">まだ。' + esc(L.payDay(wm, list).text) + '</span></span></button></li>';
    });
    list.forEach(function (s) {
      var c = checks(s);
      h += '<li><button class="chest" data-act="pslip" data-id="' + s.payMonth + '">' + A.ic('ic_chest', { frame: 3 }) + '<span class="ct"><b>' + slipTitle(s) + '</b>' +
        (s.workMonth < A.started() ? '<span class="tag">旅立ちの前</span>' : '') +
        '<span>持ち帰り ' + yen(s.net) + ' ' + (c.sums.length ? '<span class="c-orange">！数字を確かめてね</span>' : c.ng ? '<span class="c-orange">！' + c.ng + 'つズレ</span>' : '<span class="c-green">✓ぜんぶ合ってるで</span>') + '</span></span></button></li>';
    });
    return h + '</ul>';
  };

  /* ---------- 写真を選ぶ・読み取り中 ---------- */
  function vPhoto() {
    var h = '';
    if (P.mode === 'reading') {
      h += '<div class="reading"><div class="chestbig">' + (PX.get('spr_chest') ? '<span class="bighop">' + A.ic('spr_chest', { k: 2, anim: 'shake' }) + '</span>' : A.ic('ic_chest', { k: 4, frame: 0, cls: 'shake' })) + '</div>';
      if (P.slow) h += '<p>時間がかかってるで</p><div class="btns"><button class="btn ghost" data-act="pcancel">やめる</button><button class="btn" data-act="pwait">もう少し待つ</button></div>';
      else h += '<p class="mapwait">' + (P.step === 'up' ? '写真を送ってるで' : '宝箱を しらべている') + '<span class="dots">…</span></p><p class="sub">5〜60秒くらいかかるで</p>';
      return h + '</div>';
    }
    h += '<p>明細の写真（2枚まで）</p><div class="two slots">';
    ['上半分', '下半分'].forEach(function (name, i) {
      h += '<div class="slot"><p class="sub">' + name + '</p>';
      if (P.urls[i]) h += '<img src="' + esc(P.urls[i]) + '" alt="' + name + 'の写真"><button class="btn ghost" data-act="pdrop" data-i="' + i + '">× 外す</button>';
      else h += '<button class="btn" data-act="pick" data-i="' + i + '">写真を選ぶ</button>';
      h += '</div>';
    });
    h += '</div>';
    if (P.note) h += '<p class="c-orange">' + esc(P.note) + '</p>';
    h += '<p class="sub">字が小さい時は、上と下に分けて撮ってな</p>';
    var e = P.err && P.err.type;
    if (e === 'E') h += '<div class="win warn"><p>写真を送れへんかった</p><div class="btns"><button class="btn" data-act="pclear">別の写真</button><button class="btn" data-act="pread">もう一回</button></div></div>';
    else if (!canRead()) h += '<div class="win warn"><p>写真の読み取りは使えへんから、数字を自分で入れてな</p><div class="btns one"><button class="btn main" data-act="pmanual">自分で入れる</button></div></div>';
    else if (e === 'F2') h += '<div class="win warn"><p>いま混んでて読まれへんかった。少しあとでもう一回してな</p><div class="btns"><button class="btn" data-act="plater">あとで</button><button class="btn" data-act="pmanual">自分で入れる</button></div></div>';
    else if (e === 'F3') h += '<div class="win warn"><p>うまく読み取れへんかったで</p><div class="btns"><button class="btn" data-act="pread">もう一回</button><button class="btn" data-act="pmanual">自分で入れる</button></div></div>';
    return h;
  }

  /* ---------- 明細の詳細 ---------- */
  function line(mark, text, cls) { return '<p class="ck' + (cls ? ' ' + cls : '') + '"><span class="mk">' + mark + '</span><span>' + text + '</span></p>'; }
  function itemName(name) { var w = L.payWord(name); return w ? esc(w) + '<span class="sub">（' + esc(name) + '）</span>' : esc(name); }
  function kv(k, v, cls) { return '<div class="kv"><span>' + k + '</span><span class="v ' + (cls || '') + '">' + v + '</span></div>'; }
  function days(n) { return (Math.round(n * 10) / 10) + '日'; }
  function vSlip(v) {
    var s = S.payslip[v.id], h = '';
    if (!s) return '<p class="empty">この明細は見つからへんかった</p>';
    var c = checks(s), wm = s.workMonth, md = monthDoc(wm), o = c.ot, ot = otMinOf(wm);
    h += '<section class="win gold" id="chk"><h2>給料は合ってる？' + (wm < A.started() ? '<span class="grow"></span><span class="tag">旅立ちの前</span>' : '') + '</h2>';
    if (c.sums.length) h += '<p class="c-orange">読み取りか明細の数字を確かめてね</p>' + c.sums.map(function (x) { return '<p class="sub">　' + x.label + ': 足し算 ' + yen(x.calc) + '・明細 ' + yen(x.slip) + '</p>'; }).join('');
    h += c.ng ? '<p class="c-orange">！ ' + c.ng + 'つズレてるで</p>' : '<p class="c-green">✓ ぜんぶ合ってるで！</p>';
    if (c.ng) h += md && md.diffChecked ? '<p class="sub">写真と見比べて確かめた ✓</p>' : '<div class="btns one"><button class="btn ghost" data-act="pdiffok">写真と見比べて確かめた</button></div>';
    // 1. 出勤日数
    var w = c.wd;
    if (w.state === 'ok') h += line('✓', 'クエストの日数 ' + days(w.mine) + '＝出勤日数 ' + days(w.slip));
    else if (w.state === 'ng') h += line('！', 'クエストの日数 ' + days(w.mine) + ' ≠ 出勤日数 ' + days(w.slip), 'ng') + (w.both ? '<p class="sub">　有休の日も入れると ' + days(w.withLeave) + '</p>' : '');
    else h += line('', w.why === 'norecord' ? mo(wm) + '月のクエスト記録が無いから、日数は比べられへん' : '出勤日数が入ってへんから、比べられへん', 'none');
    // 2. 前の月との差
    if (!c.diff) h += line('', '比べる明細がまだ無いよ', 'none');
    else {
      h += line('✓', '先月と比べて 手取り ' + sign(c.diff.net));
      c.diff.items.forEach(function (x) { h += '<p class="sub">　' + itemName(x.name) + ' ' + sign(x.diff) + (x.isNew ? '（新しい）' : x.gone ? '（無くなった）' : '') + '</p>'; });
    }
    // 3. 残業
    if (o.state === 'ok') h += line('✓', '夜の戦利品 予測どおり（予測 約' + yen(o.pred) + '）');
    else if (o.state === 'ng' && o.kind === 'diff') h += line('！', '夜の戦利品 予測より約' + yen(o.about) + (o.more ? '多い' : '少ない'), 'ng');
    else if (o.state === 'ng') h += line('！', 'この月は残業時間が見つからないよ', 'ng');
    else if (o.state === 'learn') h += line('✓', 'この明細で単価を覚えたよ');
    else if (o.state === 'needconfirm') h += line('', '単価はまだ無いで。下の「確認済み」に印を付けたら、この明細で覚えるで', 'none');
    else h += line('', 'この月は夜の戦利品（普通残業）なし', 'none');
    if (o.outlier || o.skip) h += (o.outlier ? line('！', '数え方が合ってないかも', 'ng') : '') + '<div class="row"><span class="grow">この月を単価に</span><span class="toggle"><button data-act="pskip" data-v="0" aria-pressed="' + !o.skip + '">使う</button><button data-act="pskip" data-v="1" aria-pressed="' + !!o.skip + '">使わない</button></span></div>';
    h += '<p class="sub">単価に使うのは、クエスト記録で「確認済み」にした月だけやで</p>';
    h += '<label class="chk"><input type="checkbox" data-act="pconf"' + (md && md.confirmed ? ' checked' : '') + '>' + mo(wm) + '月の記録は確認済み</label>';
    h += '<div class="frow"><span class="lb">' + mo(wm) + '月の残業時間<br><span class="sub">' + (md && md.manualOvertimeHours != null ? '手で入れた' : ot == null ? '記録なし' : 'アプリの記録 ' + L.fmtHM(ot)) + '</span></span>' +
      '<span class="in"><input type="text" inputmode="decimal" class="num" data-act="pmanot" value="' + (md && md.manualOvertimeHours != null ? md.manualOvertimeHours : '') + '" placeholder="手で入れる" aria-label="残業時間を手で入れる">時間</span></div>';
    h += '</section>';
    // 手取り
    h += '<section class="win"><p>持ち帰りの金貨<span class="sub">（差引支給額）</span></p><p class="n32 c-gold">' + yen(s.net) + '</p>';
    if (s.leaveRemain != null) h += kv('回復ポーションの残り<span class="sub">（有給残日数）</span>', days(s.leaveRemain));
    if (s.workdays != null) h += kv('クエストの日数<span class="sub">（出勤日数）</span>', days(s.workdays));
    if (s.payDate) h += kv('宝箱の届く日<span class="sub">（支給日）</span>', L.fmtDate(s.payDate));
    h += kv('冒険の区切り<span class="sub">（締日）</span>', L.fmtDate(s.cutoff)) + '</section>';
    h += sec('もらったもの（支給）') + '<section class="win">' + s.pay.map(function (x) { return kv(itemName(x.name), yen(x.amount)); }).join('') + kv('宝の合計<span class="sub">（支給合計）</span>', yen(s.payTotal), 'c-gold') + '</section>';
    h += sec('引かれたもの（控除）') + '<section class="win">' + s.deduct.map(function (x) { return kv(itemName(x.name), yen(x.amount)); }).join('') + kv('納めた分の合計<span class="sub">（控除合計）</span>', yen(s.deductTotal), 'c-gold') + '</section>';
    h += '<div class="btns">' + ((s.photos || []).length ? '<button class="btn" data-act="pzoom">写真を見る</button>' : '<span></span>') + '<button class="btn" data-act="pedit">数字を直す</button></div>';
    return h;
  }

  /* ---------- 写真の拡大（2本指で拡大・ドラッグで移動） ---------- */
  var Z = { s: 1, x: 0, y: 0, pts: {}, last: 0 };
  function vZoom(v) {
    var h = '<div class="zoom" id="zoom"><img id="zimg" src="' + esc(v.srcs[v.i]) + '" alt="明細の写真" draggable="false"></div><div class="zbar">';
    if (v.srcs.length > 1) h += '<span class="toggle">' + ['上半分', '下半分'].map(function (n, i) { return '<button data-act="zsel" data-i="' + i + '" aria-pressed="' + (v.i === i) + '">' + n + '</button>'; }).join('') + '</span>';
    return h + '<span class="grow"></span><button class="btn" data-act="back" aria-label="とじる">×</button></div>';
  }
  function zApply() { var im = $('zimg'); if (im) im.style.transform = 'translate(' + Z.x + 'px,' + Z.y + 'px) scale(' + Z.s + ')'; }
  function zPts() { return Object.keys(Z.pts).map(function (k) { return Z.pts[k]; }); }
  function zDown(ev) {
    if (!ev.target.closest || !ev.target.closest('#zoom')) return;
    Z.pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
    var now = Date.now();
    if (zPts().length === 1) { if (now - Z.last < 300) { Z.s = Z.s > 1 ? 1 : 2.5; Z.x = Z.y = 0; zApply(); } Z.last = now; }
  }
  function zMove(ev) {
    var p = Z.pts[ev.pointerId];
    if (!p) return;
    var a = zPts(), d0 = a.length === 2 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0, dx = ev.clientX - p.x, dy = ev.clientY - p.y;
    p.x = ev.clientX; p.y = ev.clientY;
    if (a.length === 2) { var d1 = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); if (d0 > 0) Z.s = Math.min(6, Math.max(1, Z.s * d1 / d0)); Z.x += dx / 2; Z.y += dy / 2; }
    else if (Z.s > 1) { Z.x += dx; Z.y += dy; }
    if (Z.s === 1) Z.x = Z.y = 0;
    zApply();
  }
  function zUp(ev) { delete Z.pts[ev.pointerId]; }
  document.addEventListener('pointerdown', zDown); document.addEventListener('pointermove', zMove);
  document.addEventListener('pointerup', zUp); document.addEventListener('pointercancel', zUp);
  function openZoom() {
    var v = top(), srcs = [];
    if (v && v.v === 'slip' && S.payslip[v.id]) srcs = (S.payslip[v.id].photos || []).map(function (id) { return '/_blob/' + id; });
    else if (P.draft && P.draft.fresh) srcs = [0, 1].map(function (i) { return P.urls[i]; }).filter(Boolean);
    else if (P.draft) srcs = P.draft.photos.map(function (id) { return '/_blob/' + id; });
    if (!srcs.length) return;
    Z.s = 1; Z.x = Z.y = 0; Z.pts = {};
    A.push({ v: 'zoom', srcs: srcs, i: 0 });
  }

  /* ---------- 画面のつなぎ ---------- */
  A.viewHtml = function (v) { return v.v === 'photo' ? vPhoto() : v.v === 'confirm' ? vConfirm() : v.v === 'slip' ? vSlip(v) : v.v === 'zoom' ? vZoom(v) : ''; };
  A.viewTitle = function (v) {
    if (v.v === 'photo') return P.mode === 'reading' ? '読み取り中' : '写真を選ぶ';
    if (v.v === 'confirm') return '読み取り結果を確かめる';
    if (v.v === 'slip') return S.payslip[v.id] ? slipTitle(S.payslip[v.id]) : '明細';
    return '';
  };
  A.footHtml = function (v) {
    if (v.v === 'photo') {
      if (P.mode === 'reading') return P.slow ? '' : '<button class="btn ghost wide" data-act="pcancel">やめる</button>';
      if (!canRead() || (P.err && P.err.type !== 'E' && P.err.type)) return '';
      return '<button class="btn main wide" data-act="pread"' + (P.files[0] || P.files[1] ? '' : ' disabled') + '>読み取る</button>';
    }
    if (v.v === 'confirm' && P.draft) return '<button class="btn main wide" data-act="psave">' + (P.draft.fresh ? '保存して宝箱を開ける' : '保存する') + '</button>';
    return '';
  };
  A.afterRender = function () { var v = top(); $('app').classList.toggle('full', !!v && v.v === 'zoom'); };
  A.leaveNeeded = function (v) { return (v.v === 'confirm' && !!P.draft && (P.draft.fresh || P.draft.dirty)) || (v.v === 'photo' && P.mode === 'reading'); };
  A.leave = function (v, goBack) {
    if (v.v === 'photo' && P.mode === 'reading') { cancelRead(); return true; }
    if (v.v === 'confirm' && P.draft && (P.draft.fresh || P.draft.dirty)) {
      A.ask('保存せんと戻る？ 入れた数字は消えるで', '戻る', 'やめる', function () { P.draft = null; P.again = true; goBack(); });
      return true;
    }
    return false;
  };
  A.onPop = function (v) {
    if (v.v === 'photo') resetPhotos(true);
    if (v.v === 'confirm') P.draft = null;
  };
  A.onAct = function (act, b) {
    var v = top(), d = P.draft, x;
    switch (act) {
      case 'pnew': resetPhotos(true); P.hint = b.dataset.pm || null; A.push({ v: 'photo' }); return true;
      case 'pick': P.slot = +b.dataset.i; $('pick').click(); return true;
      case 'pdrop': freeSlot(+b.dataset.i, true); P.err = null; A.renderAll(); return true;
      case 'pclear': freeSlot(0, true); freeSlot(1, true); P.err = null; A.renderAll(); return true;
      case 'pread': go(false); return true;
      case 'pmanual': go(true); return true;
      case 'plater': A.back(true); return true;
      case 'pcancel': cancelRead(); return true;
      case 'pwait': armSlow(); A.renderAll(); return true;
      case 'prowadd': if (d) { d[b.dataset.pg].push({ name: '', amount: null, edit: true }); d.dirty = true; A.renderAll(); } return true;
      case 'prowdel': if (d) { d[b.dataset.pg].splice(+b.dataset.pi, 1); d.dirty = true; A.renderAll(); } return true;
      case 'prename': if (d) { x = d[b.dataset.pg][+b.dataset.pi]; if (x) { x.edit = true; A.renderAll(); var el = document.querySelector('input[data-pg="' + b.dataset.pg + '"][data-pi="' + b.dataset.pi + '"][data-pk="name"]'); if (el) el.focus(); } } return true;
      case 'psave': save(false); return true;
      case 'pdelete': if (d && d.editOf) { x = d.editOf; A.ask(mo(x) + '月分の明細を消す？ 写真も消えるで', '消す', 'やめる', function () { remove(x); }); } return true;
      case 'pslip': A.push({ v: 'slip', id: b.dataset.id }); return true;
      case 'pedit': if (v && v.v === 'slip' && S.payslip[v.id]) editSlip(S.payslip[v.id]); return true;
      case 'pzoom': openZoom(); return true;
      case 'zsel': if (v && v.v === 'zoom') { v.i = +b.dataset.i; Z.s = 1; Z.x = Z.y = 0; A.renderAll(); } return true;
      case 'pdiffok': if (v && v.v === 'slip' && S.payslip[v.id]) { setMonth(S.payslip[v.id].workMonth, 'diffChecked', true); A.settle(); A.renderAll(); } return true;
      case 'pskip': if (v && v.v === 'slip' && S.payslip[v.id]) { setMonth(S.payslip[v.id].workMonth, 'rateSkip', b.dataset.v === '1'); A.settle(); A.renderAll(); } return true;
      case 'fxnext': $('fx').hidden = true; $('fx').innerHTML = ''; return true;
    }
    return false;
  };
  A.onChange = function (act, b) {
    var v = top(), s = v && v.v === 'slip' ? S.payslip[v.id] : null;
    if (act === 'pconf' && s) { A.setConfirmed(s.workMonth, b.checked); A.settle(); A.renderAll(); A.toast(b.checked ? '確認済みにしたで' : '印を外したで'); return true; }
    if (act === 'pmanot' && s) {
      var n = L.num(b.value);
      setMonth(s.workMonth, 'manualOvertimeHours', n != null && n >= 0 && n <= 400 ? n : null);
      A.settle(); A.renderAll(); return true;
    }
    return false;
  };
})();
