/* 土台: データの読み書き・カレンダーとのやりとり・集計 */
(function (root) {
  'use strict';
  var L = root.L;
  var A = root.A = { acts: {} };
  var CFG = root.QCFG || {};
  var CAL_ID = CFG.calId || '';      // 読むカレンダー（config.js に書く）
  var SERVER = 'Google Calendar';
  var MIN_YM = '2026-10';           // カレンダーはここから読める
  A.MIN_YM = MIN_YM;

  var S = A.S = {
    caps: {}, col: null, st: null, months: {}, pays: {}, comp: {}, fetched: {},
    now: L.msToWall(Date.now()), boot: 'loading', ro: false, slow: false,
    cal: { state: 'idle' }, saveErr: null, saveFail: {},
    tab: 'home', qYm: null, modals: [], chest: { mode: 'list' }, map: { lap: null, sel: null }, busy: {}
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  A.clone = clone;
  A.curYm = function () { return S.now.slice(0, 7); };
  A.today = function () { return S.now.slice(0, 10); };

  function defaultSettings() {
    return { target: 130, breakRule: 'gh8', leaveCount: 'zero', otScope: 'sat', bosses: clone(L.BOSSES), bgm: false, sfx: false };
  }
  function defaultState() {
    return { v: 1, startYm: S.now.slice(0, 7), startDate: S.now.slice(0, 10), settings: defaultSettings(), attMode: null,
      titleMap: {}, sums: {}, verified: {}, hw: { lv: 1, pet: 0, titles: {} }, equip: null, seen: null, recap: {}, flags: {} };
  }
  function normalize(st) {
    var d = defaultState();
    Object.keys(d).forEach(function (k) { if (st[k] == null && k !== 'seen' && k !== 'equip' && k !== 'attMode') st[k] = d[k]; });
    var ds = defaultSettings();
    Object.keys(ds).forEach(function (k) { if (st.settings[k] == null) st.settings[k] = ds[k]; });
    if (!Array.isArray(st.settings.bosses) || st.settings.bosses.length !== L.BOSSES.length) st.settings.bosses = clone(L.BOSSES);
    if (!st.hw.titles) st.hw.titles = {};
    if (st.seen === undefined) st.seen = null;
    return st;
  }

  /* ---------- 保存（1つの文書につき1回ずつ） ---------- */
  var slots = {};
  function saveDoc(id, getter) {
    if (!S.col || S.ro) return;
    var slot = slots[id] || (slots[id] = { busy: false, dirty: false });
    slot.get = getter;
    if (slot.busy) { slot.dirty = true; return; }
    slot.busy = true;
    (function run(retried) {
      slot.dirty = false;
      var data, p;
      try {
        data = slot.get();
        p = data == null ? S.col.doc(id).delete() : S.col.doc(id).set(clone(data));
      } catch (e) { p = Promise.reject(e); }
      p.then(function () {
        if (S.saveFail[id]) { delete S.saveFail[id]; if (!Object.keys(S.saveFail).length) { S.saveErr = null; A.renderBanner(); } }
        return false;
      }, function (e) {
        var code = (e && e.code) || 'unavailable';
        if (code === 'unavailable' && !retried) return sleep(700 + Math.random() * 900).then(function () { return true; });
        S.saveErr = code; S.saveFail[id] = slot.get; A.renderBanner();
        return false;
      }).then(function (again) {
        if (again) run(true);
        else if (slot.dirty) run(false);
        else slot.busy = false;
      });
    })(false);
  }
  var stTimer = null;
  A.saveState = function () {
    if (stTimer) return;
    stTimer = setTimeout(function () { stTimer = null; saveDoc('state', function () { return S.st; }); }, 500);
  };
  A.saveMonth = function (ym) { saveDoc('m-' + ym, function () { return S.months[ym] || null; }); };
  A.savePay = function (ym) { saveDoc('p-' + ym, function () { return S.pays[ym] || null; }); };
  A.retrySaves = function () {
    var f = S.saveFail; S.saveFail = {}; S.saveErr = null;
    Object.keys(f).forEach(function (id) { saveDoc(id, f[id]); });
    A.renderBanner();
  };

  function loadAll() {
    return new Promise(function (resolve) {
      var done = false, unsub = null;
      var timer = setTimeout(function () { if (!done) { S.slow = true; A.renderBanner(); } }, 10000);
      function finish(kind) {
        if (done) return;
        done = true; clearTimeout(timer); S.slow = false;
        if (unsub) { try { unsub(); } catch (e) {} }
        resolve(kind);
      }
      try {
        unsub = S.col.onSnapshot(function (snap) {
          if (done) return;
          var st = null, months = {}, pays = {};
          (snap.docs || []).forEach(function (d) {
            var data = d.data && d.data();
            if (!data) return;
            data = clone(data);
            if (d.id === 'state') st = data;
            else if (d.id.indexOf('m-') === 0) months[d.id.slice(2)] = data;
            else if (d.id.indexOf('p-') === 0) pays[d.id.slice(2)] = data;
          });
          S.st = st ? normalize(st) : null; S.months = months; S.pays = pays;
          if (snap.metadata && snap.metadata.fromCache) {      // まだ確かめられていない控え。見るだけ
            if (S.st) { S.ro = true; S.boot = 'ready'; A.recomputeAll(); A.renderAll(); }
          } else finish('ok');
        }, function (err) { S.dbErr = (err && err.code) || 'unavailable'; finish('error'); });
        if (done && unsub) { try { unsub(); } catch (e) {} }
      } catch (e) { finish('error'); }
    });
  }

  /* ---------- 集計 ---------- */
  A.bossesFor = function (target) {
    var set = S.st.settings;
    return (target == null || target === set.target) ? set.bosses : L.scaleBosses(set.bosses, target);
  };
  A.recompute = function (ym) {
    var m = S.months[ym];
    if (!m) { delete S.comp[ym]; return null; }
    if (!m.events) m.events = {}; if (!m.edits) m.edits = {}; if (!m.decisions) m.decisions = {};
    var res = L.computeMonth(m, S.months[L.addMonths(ym, -1)] || null, S.st.settings, S.st.titleMap, S.now);
    S.comp[ym] = res;
    if (ym <= A.curYm()) {
      var sum = L.summarize(res, S.st.settings), old = S.st.sums[ym];
      if (old && ym < A.curYm() && old.t != null) { sum.t = old.t; sum.c = sum.d >= old.t * 60; }   // 過ぎた月はその時の目標のまま
      if (JSON.stringify(old) !== JSON.stringify(sum)) { S.st.sums[ym] = sum; A.saveState(); }
    }
    return res;
  };
  A.recomputeAll = function () { Object.keys(S.months).sort().forEach(A.recompute); };
  A.progress = function () {
    var st = S.st, cur = A.curYm(), t = L.totals(st.sums, st.startYm, cur);
    var lvReal = L.levelOf(t.min), lv = Math.max(lvReal, st.hw.lv || 1);
    var into = Math.max(0, Math.min(300, t.min - (lv - 1) * 300));
    return { t: t, lvReal: lvReal, lv: lv, job: L.jobIdx(lv), pet: Math.max(L.petIdx(t.min), st.hw.pet || 0),
      toNext: L.toNextLevel(t.min, lv), frac: into / 300, idx: Math.max(0, L.monthDiff(st.startYm, cur)) };
  };
  A.rate = function () { return L.rateInfo(S.pays, S.st.sums, S.st.verified, S.st.settings.otScope); };
  A.gold = function () {
    var ri = A.rate(), cur = A.curYm(), sum = S.st.sums[cur] || {}, set = S.st.settings, T = set.target * 60;
    var doneMin = L.otMin(sum, set.otScope) || 0;
    var planMin = doneMin + (sum.sp || 0);
    if (set.otScope === 'satOver') planMin += Math.max(0, (sum.d || 0) + (sum.p || 0) - T) - Math.max(0, (sum.d || 0) - T);
    var state = !Object.keys(S.pays).length ? 'noslip' : (ri.rate == null ? 'norate' : 'ok');
    return { state: state, rate: ri.rate, doneMin: doneMin, planMin: planMin,
      done: ri.rate == null ? null : L.roundYen(doneMin / 60 * ri.rate),
      plan: ri.rate == null ? null : L.roundYen(planMin / 60 * ri.rate),
      guess: L.payDayGuess(S.pays, L.addMonths(cur, 1)), notes: ri.notes };
  };
  A.potions = function () {
    var ls = L.latestSlip(S.pays);
    if (!ls) return null;
    var from = L.addDays(ls.close, 1), to = A.today(), used = 0, missing = false, ym = from.slice(0, 7), cur = A.curYm();
    for (; ym <= cur; ym = L.addMonths(ym, 1)) {
      var c = S.comp[ym];
      if (!c) { if (ym >= MIN_YM) missing = true; continue; }
      c.leaveDates.forEach(function (d) { if (d >= from && d <= to) used++; });
    }
    return { left: ls.slip.leaveLeft - used, used: used, base: ls.slip.leaveLeft, from: from, missing: missing };
  };
  A.titleStats = function () {
    var p = A.progress(), t = p.t, st = S.st, maxBoss = 0;
    Object.keys(st.sums).forEach(function (ym) {
      if (ym < st.startYm) return;
      var s = st.sums[ym], bs = L.bossState(A.bossesFor(s.t), s.d || 0);
      if (bs.defeated > maxBoss) maxBoss = bs.defeated;
    });
    return { min: t.min, any: t.any, lv: p.lv, satN: t.satN, extN: t.extN, early: t.early, long8: t.long8,
      payN: Object.keys(S.pays).length, allOk: !!st.flags.allOk, predOk: !!st.flags.predOk, idx: p.idx,
      cleared: t.cleared, consec: t.consec, months: t.months, leave: t.leave, maxMonth: t.maxMonth,
      target: st.settings.target, boss: maxBoss };
  };
  A.awardTitles = function () {
    var stats = A.titleStats(), got = [];
    L.TITLES.forEach(function (T) {
      if (!S.st.hw.titles[T.id] && T.ok(stats)) { S.st.hw.titles[T.id] = A.today(); got.push(T); }
    });
    if (got.length) A.saveState();
    return got;
  };

  // 前に見せたところから増えた分を演出にする。減ったとき・quiet のときは静かに合わせるだけ
  A.settle = function (opt) {
    opt = opt || {};
    if (S.boot !== 'ready' || S.ro) { A.renderAll(); return; }
    if (S.modals.length && !opt.quiet) { A.renderAll(); return; }     // 何か開いている間は演出を出さない（閉じたときに出す）
    var st = S.st, cur = A.curYm(), set = st.settings, p = A.progress(), c = S.comp[cur];
    var md = c ? c.done130 : 0, ot = L.otMin(st.sums[cur], set.otScope) || 0, seen = st.seen, scenes = [];
    var bosses = set.bosses, skin = p.idx % 12, lvBefore = st.hw.lv || 1, petBefore = st.hw.pet || 0;
    var first = !seen;
    if (first && !S.months[cur]) { A.renderAll(); return; }      // 今月の予定を読めてから旅立つ
    if (!first && !opt.quiet) {
      var gain = p.t.min - seen.tot, yms = [];
      for (var y = (seen.ym && seen.ym >= st.startYm && seen.ym <= cur) ? seen.ym : cur; y <= cur; y = L.addMonths(y, 1)) yms.push(y);
      yms = yms.slice(-2);                       // 長く開けなかったときも、直近の2か月ぶんだけ
      if (gain > 0) {
        scenes.push({ type: 'exp', gain: gain, job: L.jobIdx(lvBefore), lv: lvBefore,
          from: Math.max(0, Math.min(1, (seen.tot - (lvBefore - 1) * 300) / 300)), to: p.lvReal > lvBefore ? 1 : p.frac });
        yms.forEach(function (ym) {
          var sm = st.sums[ym];
          if (!sm && ym !== cur) return;
          var bl = ym === cur ? bosses : A.bossesFor(sm.t), sk = ((L.monthDiff(st.startYm, ym) % 12) + 12) % 12;
          var before = ym === seen.ym ? seen.md : 0, after = ym === cur ? md : (sm.d || 0);
          if (after <= before) return;
          var b0 = L.bossState(bl, before), b1 = L.bossState(bl, after);
          for (var i = b0.idx; i <= Math.min(b1.idx, bl.length - 1); i++) {
            var hp = bl[i].hp * 60, from = i === b0.idx ? b0.left : hp, to = i < b1.idx ? 0 : b1.left;
            scenes.push({ type: 'boss', idx: i, skin: sk, name: L.TOWN_SKIN[sk] + bl[i].name, hp: hp, from: from, to: to, dead: i < b1.idx,
              next: (i < b1.idx && i + 1 < bl.length) ? L.TOWN_SKIN[sk] + bl[i + 1].name : null });
          }
          if (b1.idx >= bl.length && b0.idx < bl.length) scenes.push({ type: 'clear', mo: +ym.slice(5, 7), town: L.TOWNS[sk] });
        });
        if (p.lvReal > lvBefore) {
          scenes.push({ type: 'level', from: lvBefore, to: p.lvReal, job: L.jobIdx(p.lvReal) });
          if (L.jobIdx(p.lvReal) > L.jobIdx(lvBefore)) scenes.push({ type: 'job', job: L.jobIdx(p.lvReal) });
        }
      }
      var rate = A.rate().rate, otGain = 0;
      yms.forEach(function (ym) {
        var after = ym === cur ? ot : (L.otMin(st.sums[ym], set.otScope) || 0), before = ym === seen.ym ? (seen.ot || 0) : 0;
        if (after > before) otGain += after - before;
      });
      if (rate && otGain > 0) scenes.push({ type: 'coin', yen: L.roundYen(otGain / 60 * rate), min: otGain });
    }
    st.hw.lv = Math.max(lvBefore, p.lvReal);
    st.hw.pet = Math.max(petBefore, L.petIdx(p.t.min));
    var titles = A.awardTitles();
    if (first) {
      var bs = L.bossState(bosses, md);
      scenes = [{ type: 'start', min: p.t.min, lv: st.hw.lv, job: L.jobIdx(st.hw.lv), beaten: bs.defeated, town: L.TOWNS[0],
        from: st.startYm, titles: titles.length }];
    } else if (!opt.quiet) {
      titles.forEach(function (T) { scenes.push({ type: 'title', name: T.name, how: T.how }); });
      if (st.hw.pet > petBefore) scenes.push({ type: 'pet', from: petBefore, to: st.hw.pet });
    }
    var ns = { ym: cur, tot: p.t.min, md: md, ot: ot };
    if (JSON.stringify(seen) !== JSON.stringify(ns)) { st.seen = ns; A.saveState(); }
    A.renderAll();
    // 新しい月に初めて開いたら、前の月のふりかえりを1回だけ
    var prev = L.addMonths(cur, -1), recap = null;
    if (!first && prev >= st.startYm && st.sums[prev] && !st.recap[prev]) { st.recap[prev] = true; A.saveState(); recap = prev; }
    if (scenes.length || recap) A.playScenes(scenes, function () { if (recap) A.openModal('recap', { ym: recap }); });
  };

  /* ---------- カレンダーを読む ---------- */
  function payloadOf(res) {
    var p = res && res.payload;
    if (p == null && res && res.structuredContent) p = res.structuredContent;
    if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = null; } }
    return p;
  }
  function callRead(mcp, input) {
    return mcp.callTool(SERVER, 'list_events', input, { cache: false }).catch(function (e) {
      if (e && e.retryable) {
        return sleep(Math.min(e.retryAfterMs || 0, 8000) + 500 + Math.random() * 700).then(function () {
          return mcp.callTool(SERVER, 'list_events', input, { cache: false });
        });
      }
      throw e;
    });
  }
  async function listRange(mcp, start, end, depth) {
    var out = [], token = null, guard = 0;
    do {
      var input = { calendarId: CAL_ID, startTime: start, endTime: end, timeZone: 'Asia/Tokyo', orderBy: 'startTime', pageSize: 250 };
      if (token) input.pageToken = token;
      var res;
      try { res = await callRead(mcp, input); }
      catch (e) {
        if (e && e.code === 'response_too_large' && depth < 5) {     // 大きすぎたら期間を半分にして読み直す
          var a = L.wallToMin(start.slice(0, 16)), b = L.wallToMin(end.slice(0, 16)), mid = Math.floor((a + b) / 120) * 60;
          if (mid <= a || mid >= b) throw e;
          var midW = L.minToWall(mid) + ':00';
          var p1 = await listRange(mcp, start, midW, depth + 1), p2 = await listRange(mcp, midW, end, depth + 1);
          return p1.concat(p2);
        }
        throw e;
      }
      var p = payloadOf(res);
      if (!p || !Array.isArray(p.events)) throw { code: 'tool_error', message: 'unreadable list' };
      out = out.concat(p.events);
      token = p.nextPageToken || null;
    } while (token && ++guard < 20);
    return out;
  }
  async function fetchMonth(ym) {
    var mcp = S.caps.mcp, n = L.daysInMonth(ym), cuts = [1, 9, 17, 25], ranges = [];
    cuts.forEach(function (d, i) {
      var end = i === cuts.length - 1 ? L.addMonths(ym, 1) + '-01' : ym + '-' + L.pad(cuts[i + 1]);
      if (d <= n) ranges.push([ym + '-' + L.pad(d) + 'T00:00:00', end + 'T00:00:00']);
    });
    var first = await listRange(mcp, ranges[0][0], ranges[0][1], 0);     // 最初の1回（許可を聞かれるのはここ）
    var rest = await Promise.all(ranges.slice(1).map(function (r) { return listRange(mcp, r[0], r[1], 0); }));
    return rest.reduce(function (a, b) { return a.concat(b); }, first);
  }
  function isFinal(ym) { return S.now >= L.addMonths(ym, 1) + '-02T12:00'; }

  // 消えた・作り直された予定を、同じ日・同じ種類の予定と結び付け直す
  function relink(m) {
    var changed = false, tm = S.st.titleMap;
    Object.keys(m.edits).forEach(function (key) {
      if (key.indexOf('@') >= 0 || m.events[key]) return;
      var ed = m.edits[key], base = (ed.orig && ed.orig.s) || ed.s;
      if (!base) return;
      var date = base.slice(0, 10), want = null, title = null;
      if (ed.added && ed.sync !== 'ok') {
        if (!ed.op || !ed.op.want) return;
        title = ed.op.want.title;                    // 作ったつもりの予定がもうあるなら、それと結ぶ
      } else want = ed.orig ? L.classify(ed.orig.title, date, tm) : L.classify((ed.cal && ed.cal.title) || '', date, tm);
      var best = null, bestGap = Infinity, t0 = L.wallToMin(base);
      Object.keys(m.events).forEach(function (id) {
        var ev = m.events[id];
        if (ev.allDay || m.edits[id] || ev.s.slice(0, 10) !== date) return;
        if (title != null) { if (ev.title !== title || ev.s !== ed.op.want.s || ev.e !== ed.op.want.e) return; }
        else if (L.classify(ev.title, date, tm) !== want) return;
        var gap = Math.abs(L.wallToMin(ev.s) - t0);
        if (gap < bestGap) { best = id; bestGap = gap; }
      });
      if (best) {
        delete m.edits[key];
        if (title != null) { delete ed.op; ed.sync = 'ok'; ed.cal = { title: m.events[best].title, s: m.events[best].s, e: m.events[best].e }; }
        m.edits[best] = ed; changed = true;
      }
    });
    return changed;
  }

  var syncing = {};
  A.syncMonth = function (ym) {
    if (syncing[ym]) return syncing[ym];
    syncing[ym] = (async function () {
      if (!CAL_ID) { S.cal = { state: 'error', code: 'no_config', ym: ym }; A.renderBanner(); return false; }   // 設定が無いときは、どのカレンダーも読まない
      if (!S.caps.mcp) { S.cal = { state: 'error', code: 'capability_disabled', ym: ym }; A.renderBanner(); return false; }
      S.cal = { state: 'loading', ym: ym }; A.renderBanner();
      var raw;
      try { raw = await fetchMonth(ym); }
      catch (e) { S.cal = { state: 'error', code: (e && e.code) || 'upstream_error', ym: ym }; A.renderBanner(); return false; }
      var m = S.months[ym] || (S.months[ym] = { ym: ym, events: {}, edits: {}, decisions: {} });
      if (!m.edits) m.edits = {}; if (!m.decisions) m.decisions = {};
      var before = JSON.stringify(m);
      m.events = L.eventsForMonth(ym, raw.map(L.normEvent));
      relink(m);
      if (isFinal(ym)) m.final = true;
      S.fetched[ym] = Date.now();
      if (JSON.stringify(m) !== before) A.saveMonth(ym);
      S.cal = { state: 'ok', ym: ym, at: Date.now() };
      A.recompute(ym);
      if (S.months[L.addMonths(ym, 1)]) A.recompute(L.addMonths(ym, 1));
      A.renderBanner();
      return true;
    })();
    syncing[ym].then(function () { delete syncing[ym]; }, function () { delete syncing[ym]; });
    return syncing[ym];
  };
  A.syncOpen = async function () {
    var cur = A.curYm(), list = [cur], prev = L.addMonths(cur, -1);
    function need(ym) { return ym >= MIN_YM && !(S.months[ym] && S.months[ym].final); }
    function add(ym) { if (list.indexOf(ym) < 0) list.push(ym); }
    if (need(prev)) add(prev);
    var ls = L.latestSlip(S.pays);                    // 有給の残りを数えるのに要る月
    if (ls) for (var y = L.addDays(ls.close, 1).slice(0, 7); y < cur; y = L.addMonths(y, 1)) if (need(y)) add(y);
    Object.keys(S.pays).forEach(function (ym) { if (!S.months[ym] && ym >= MIN_YM && ym <= cur) add(ym); });
    for (var i = 0; i < list.length; i++) { if (!(await A.syncMonth(list[i]))) return false; }
    return true;
  };

  /* ---------- カレンダーへ書き戻す ---------- */
  var chain = Promise.resolve();
  function queue(ym, key) { chain = chain.then(function () { return runOp(ym, key); }).catch(function () {}); return chain; }
  async function runOp(ym, key) {
    var m = S.months[ym]; if (!m) return;
    var ed = m.edits[key]; if (!ed || !ed.op) return;
    var mcp = S.caps.mcp, op = ed.op, want = op.want;
    try {
      if (!mcp || !CAL_ID) throw { code: 'capability_disabled' };
      if (op.type === 'create') {
        var res = await mcp.callTool(SERVER, 'create_event', { calendarId: CAL_ID, summary: want.title,
          startTime: want.s + ':00', endTime: want.e + ':00', timeZone: 'Asia/Tokyo', colorId: want.color,
          notificationLevel: 'NONE', useDefaultReminders: false });
        var p = payloadOf(res);
        if (!p || p.id == null) throw { code: 'tool_error' };
        var ev = { id: String(p.id), rid: null, title: want.title, color: want.color, allDay: false, s: want.s, e: want.e };
        delete m.edits[key]; delete ed.op;
        ed.sync = 'ok'; ed.cal = { title: ev.title, s: ev.s, e: ev.e };
        m.edits[ev.id] = ed; m.events[ev.id] = ev;
      } else {
        var cur = m.events[key];
        if (!cur) throw { code: 'gone' };
        var input = { calendarId: CAL_ID, eventId: key, notificationLevel: 'NONE' }, n = 0;
        if (want.title !== cur.title) { input.summary = want.title; n++; }
        if (want.s !== cur.s || want.e !== cur.e) { input.startTime = want.s + ':00'; input.endTime = want.e + ':00'; input.timeZone = 'Asia/Tokyo'; n++; }
        if ((want.color || null) !== (cur.color || null)) { input.colorId = want.color || '0'; n++; }
        if (n) await mcp.callTool(SERVER, 'update_event', input);
        cur.title = want.title; cur.s = want.s; cur.e = want.e; cur.color = want.color || null;
        delete ed.op; ed.sync = 'ok'; ed.cal = { title: cur.title, s: cur.s, e: cur.e };
        if (op.drop) delete m.edits[key];
      }
    } catch (e) { ed.sync = 'fail'; ed.err = (e && e.code) || 'upstream_error'; }
    A.saveMonth(ym);
    A.afterEdit(ym);
  }
  function push(ym, key, want, drop) {
    var m = S.months[ym], ed = m.edits[key], ev = m.events[key];
    ed.t = Date.now();
    if (!ev) ed.op = { type: 'create', want: want };
    else {
      var same = want.title === ev.title && want.s === ev.s && want.e === ev.e && (want.color || null) === (ev.color || null);
      if (same) {
        delete ed.op; ed.sync = 'ok'; ed.cal = { title: ev.title, s: ev.s, e: ev.e };
        if (drop) delete m.edits[key];
        A.saveMonth(ym);
        return;
      }
      ed.op = { type: 'update', want: want, drop: !!drop };
    }
    ed.sync = 'pend';
    A.saveMonth(ym);
    queue(ym, key);
  }
  A.afterEdit = function (ym) {
    A.recompute(ym);
    var nx = L.addMonths(ym, 1);
    if (S.months[nx]) A.recompute(nx);
    if (S.modals.length) A.renderAll(); else A.settle();     // 直している最中は演出を出さない（閉じてから）
  };

  function ctx(date, key) {
    if (S.ro) { A.toast('今は直されへん（保存先に届いてへん）'); return null; }
    var ym = date.slice(0, 7), m = S.months[ym] || (S.months[ym] = { ym: ym, events: {}, edits: {}, decisions: {} });
    var c = S.comp[ym] || A.recompute(ym), it = null;
    if (key && c) c.items.forEach(function (x) { if (x.key === key) it = x; });
    return { ym: ym, m: m, it: it };
  }
  function ensureEdit(m, it) {
    var ed = m.edits[it.key];
    if (!ed) {
      var ev = m.events[it.id];
      ed = m.edits[it.key] = { st: it.status, k: null, s: ev.s, e: ev.e, sync: 'ok',
        orig: { title: ev.title, s: ev.s, e: ev.e, color: ev.color || null }, cal: { title: ev.title, s: ev.s, e: ev.e } };
    }
    delete ed.rv;
    return ed;
  }
  // 時刻を直す
  A.actTime = function (date, key, s, e) {
    var x = ctx(date, key); if (!x || !x.it || x.it.allDay || x.it.orphan) return;
    if (x.it.pending) {
      var pe = x.m.edits[key]; pe.s = s; pe.e = e;
      if (pe.op) { pe.op.want.s = s; pe.op.want.e = e; }
      A.saveMonth(x.ym); A.afterEdit(x.ym); return;
    }
    var ed = ensureEdit(x.m, x.it), ev = x.m.events[key];
    ed.st = 'work'; ed.s = s; ed.e = e;
    push(x.ym, key, { title: ev.title, color: ev.color || null, s: s, e: e });
    A.afterEdit(x.ym);
  };
  // 行かなかった（off）／有休にした（leave）／休みと有休の切り替え
  function rest(x, key, kind) {
    var it = x.it, m = x.m;
    if (it.allDay) {                                   // 終日の予定はアプリの中だけで覚える
      if (it.calKind === kind) delete m.edits[key]; else m.edits[key] = { st: kind, local: true, sync: 'ok' };
      A.saveMonth(x.ym); return;
    }
    if (it.pending) { delete m.edits[key]; A.saveMonth(x.ym); return; }   // まだ作っていない予定は取りやめる
    var ed = ensureEdit(m, it), o = ed.orig || { s: ed.s, e: ed.e };
    ed.st = kind; ed.s = o.s; ed.e = o.e;
    push(x.ym, key, { title: kind === 'leave' ? '有休' : '休み', color: L.REST_COLOR, s: ed.s, e: ed.e });
  }
  A.actRest = function (date, key, kind) {
    var x = ctx(date, key); if (!x || !x.it || x.it.orphan) return;
    rest(x, key, kind);
    A.afterEdit(x.ym);
  };
  // この日は休んだ／有休
  A.actDay = function (date, kind) {
    var x = ctx(date); if (!x) return;
    var c = S.comp[x.ym], list = (c && c.days[date]) ? c.days[date].items.slice() : [];
    list.forEach(function (it) {
      if (it.allDay || it.orphan || it.status !== 'work') return;
      rest({ ym: x.ym, m: x.m, it: it }, it.key, kind);
    });
    x.m.decisions[date] = 'rested';
    A.saveMonth(x.ym); A.afterEdit(x.ym);
  };
  A.actDecide = function (date, v) {
    if (v !== 'worked') return A.actDay(date, 'off');
    var x = ctx(date); if (!x) return;
    x.m.decisions[date] = 'worked';
    A.saveMonth(x.ym); A.afterEdit(x.ym);
  };
  // 予定を1本足す
  A.actAdd = function (date, k, s, e) {
    var x = ctx(date); if (!x) return;
    var key = 'new-' + Date.now().toString(36);
    x.m.edits[key] = { st: 'work', k: k, s: s, e: e, orig: null, added: true, sync: 'pend' };
    push(x.ym, key, { title: L.KIND_TITLE[k], color: L.KIND_COLOR[k], s: s, e: e });
    A.afterEdit(x.ym);
  };
  // 出勤した（休み・有休 → 勤務）
  A.actAttend = function (date, key, k, s, e) {
    var x = ctx(date, key); if (!x || !x.it || x.it.orphan) return;
    if (x.it.allDay) {
      x.m.edits[key] = { st: 'void', local: true, sync: 'ok' };
      A.saveMonth(x.ym);
      return A.actAdd(date, k, s, e);
    }
    var ed = ensureEdit(x.m, x.it);
    ed.st = 'work'; ed.k = k; ed.s = s; ed.e = e;
    push(x.ym, key, { title: L.KIND_TITLE[k], color: L.KIND_COLOR[k], s: s, e: e });
    A.afterEdit(x.ym);
  };
  // 予定に戻す
  A.actRevert = function (date, key) {
    var x = ctx(date, key); if (!x || !x.it) return;
    var ed = x.m.edits[key]; if (!ed) return;
    if (x.it.allDay || ed.local || !ed.orig) { delete x.m.edits[key]; A.saveMonth(x.ym); }
    else { ed.rv = true; push(x.ym, key, { title: ed.orig.title, color: ed.orig.color || null, s: ed.orig.s, e: ed.orig.e }, true); }
    if (x.m.decisions[date] === 'rested') { delete x.m.decisions[date]; A.saveMonth(x.ym); }
    A.afterEdit(x.ym);
  };
  A.actKeepApp = function (date, key) {
    var x = ctx(date, key); if (!x) return;
    var ed = x.m.edits[key], ev = x.m.events[key]; if (!ed || !ev) return;
    ed.cal = { title: ev.title, s: ev.s, e: ev.e };
    A.saveMonth(x.ym); A.afterEdit(x.ym);
  };
  A.actForget = function (date, key) {
    var x = ctx(date, key); if (!x) return;
    delete x.m.edits[key];
    A.saveMonth(x.ym); A.afterEdit(x.ym);
  };
  A.actRetry = async function (date, key) {
    var x = ctx(date, key); if (!x) return;
    var ed = x.m.edits[key]; if (!ed || !ed.op) return;
    ed.sync = 'pend'; A.renderAll();
    if (ed.op.type === 'create') {                    // 前の書き込みが届いていたかもしれないので、先に読み直す
      await A.syncMonth(x.ym);
      if (!x.m.edits[key]) { A.afterEdit(x.ym); return; }
    }
    queue(x.ym, key);
  };
  A.actClassify = function (title, v) {
    if (S.ro) return;
    S.st.titleMap[title] = v; A.saveState();
    A.recomputeAll(); A.settle();
  };
  A.setVerified = function (ym, on) {
    if (S.ro) return;
    if (on) S.st.verified[ym] = true; else delete S.st.verified[ym];
    A.saveState(); A.settle({ quiet: true });
  };

  /* ---------- 起動 ---------- */
  A.boot = async function () {
    A.renderAll();
    var c = root.claude;
    if (!c || typeof c.use !== 'function') { S.boot = 'nohost'; S.ro = true; S.st = defaultState(); A.renderAll(); return; }
    var names = ['db', 'user', 'mcp', 'sample', 'assets'];
    var slowT = setTimeout(function () { S.slow = true; A.renderBanner(); }, 10000);
    var got = await Promise.all(names.map(function (n) {
      try { return Promise.resolve(c.use(n)).catch(function () { return null; }); } catch (e) { return Promise.resolve(null); }
    }));
    clearTimeout(slowT); S.slow = false;
    names.forEach(function (n, i) { S.caps[n] = got[i] || null; });
    var uid = null;
    if (S.caps.user) { try { uid = await S.caps.user.id(); } catch (e) { uid = null; } }
    if (S.caps.db && uid) { try { S.col = S.caps.db.collection('data/users/' + uid); } catch (e) { S.col = null; } }
    var fresh = false;
    if (S.col) {
      var r = await loadAll();
      if (r === 'ok') { S.ro = false; if (!S.st) { S.st = defaultState(); fresh = true; } }
      else { S.ro = true; S.col = null; if (!S.st) S.st = defaultState(); }
    } else { S.ro = true; S.noStore = true; S.st = defaultState(); }
    normalize(S.st);
    root.AU.want(S.st.settings.bgm, S.st.settings.sfx);
    S.now = L.msToWall(Date.now());
    S.boot = 'ready';
    A.recomputeAll();
    A.renderAll();
    if (fresh) A.saveState();
    await A.syncOpen();
    A.settle();
    S.lastSync = Date.now();
  };
  A.refresh = async function (force) {
    if (S.boot !== 'ready') return;
    S.now = L.msToWall(Date.now());
    if (force || !S.lastSync || Date.now() - S.lastSync > 10 * 60000) {
      S.lastSync = Date.now();
      if (force) { var q = S.tab === 'quest' && S.qYm ? S.qYm : null; if (q && q !== A.curYm()) await A.syncMonth(q); }
      await A.syncOpen();
    }
    A.recomputeAll();
    if (!S.modals.length) A.settle(); else A.renderAll();
  };
  setInterval(function () {
    var w = L.msToWall(Date.now());
    if (w === S.now || S.boot !== 'ready') return;
    S.now = w;
    if (document.hidden || S.modals.length || !S.st) return;
    A.recomputeAll(); A.settle();
  }, 30000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) A.refresh(false); });
})(window);
