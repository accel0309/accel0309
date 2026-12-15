/* アプリの中身（画面の描き方は app-ui.js）: 立ち上げ・データの読み書き・カレンダーの読み込みと書き戻し・毎月の計算 */
(function () {
  'use strict';
  var A = window.A = {}, CFG = window.QCFG || {};
  var S = window.S = {
    caps: {}, col: null, uid: null, boot: 'loading', ro: true, now: T.msToWall(typeof window.__now === 'number' ? window.__now : Date.now()),
    profile: null, settings: ST.settings(null), progress: null, ignore: { series: {}, titles: {} },
    cal: {}, edits: {}, month: {}, payslip: {}, world: {}, loop: {},
    comp: {}, synced: {}, calState: { state: 'idle' }, saveFail: {}, startErr: null, tab: 'home', stack: [], qYm: null, toast: null, closed: {}
  };
  var ME = String(CFG.me || ''), SERVER = 'Google Calendar';
  A.ME = ME; A.MIN_YM = '2026-10';
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function clone(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  A.clone = clone;
  A.clockMs = function () { return typeof window.__now === 'number' ? window.__now : Date.now(); };
  A.curYm = function () { return S.now.slice(0, 7); };
  A.today = function () { return S.now.slice(0, 10); };
  A.calId = function () { return (S.profile && S.profile.calendarId) || CFG.calId || null; };
  A.started = function () { return (S.profile && S.profile.startedMonth) || A.curYm(); };

  /* ---------- 保存（1つの文書につき1回ずつ。読み込みが済むまでは書かない） ---------- */
  var slots = {};
  function docFor(key) {
    var k = ST.parse(key);
    if (!k) return undefined;
    if (k.kind === 'profile') return S.profile;
    if (k.kind === 'settings') return S.settings;
    if (k.kind === 'progress') return S.progress;
    if (k.kind === 'ignore') return S.ignore;
    if (k.kind === 'loop') return S.loop[k.n] || null;
    var d = S[k.kind][k.ym];
    if (k.kind === 'edits' && d && !Object.keys(d).length) return null;       // 空になった記録は文書ごと消す
    return d || null;
  }
  A.save = function (key) {
    if (!S.col || S.ro) return;
    var slot = slots[key] || (slots[key] = { busy: false, dirty: false });
    if (slot.busy) { slot.dirty = true; return; }
    slot.busy = true;
    (function run(retried) {
      slot.dirty = false;
      var data = docFor(key);
      (data === undefined ? Promise.resolve() : ST.put(S.col, key, data)).then(function () {
        if (S.saveFail[key]) { delete S.saveFail[key]; A.renderBanner(); }
        return false;
      }, function (e) {
        var code = (e && e.code) || 'unavailable';
        if (code === 'unavailable' && !retried) return sleep(700 + Math.random() * 900).then(function () { return true; });
        S.saveFail[key] = code; A.renderBanner();
        return false;
      }).then(function (again) {
        if (again) run(true); else if (slot.dirty) run(false); else slot.busy = false;
      });
    })(false);
  };
  A.retrySaves = function () { var f = Object.keys(S.saveFail); S.saveFail = {}; f.forEach(A.save); A.renderBanner(); };

  function loadDocs(docs) {
    S.profile = null; S.progress = null; S.cal = {}; S.edits = {}; S.month = {}; S.payslip = {}; S.world = {}; S.loop = {};
    S.settings = ST.settings(docs.settings || null);
    S.ignore = { series: {}, titles: {} };
    Object.keys(docs).forEach(function (id) {
      var k = ST.parse(id), d = docs[id];
      if (!k) return;
      if (k.kind === 'profile') S.profile = d;
      else if (k.kind === 'progress') S.progress = A.normProgress(d);
      else if (k.kind === 'ignore') S.ignore = { series: d.series || {}, titles: d.titles || {} };
      else if (k.kind === 'loop') S.loop[k.n] = d;
      else if (k.kind !== 'settings') S[k.kind][k.ym] = d;
    });
  }
  // B-7 progress の形（足りない所は足す）
  A.normProgress = function (p) {
    p = p || {};
    var d = { seen: null, maxLevel: 1, petStage: 0, titles: {}, wornTitle: null, story: {}, storyRead: {}, shards: {}, party: [], partyShown: [], reviewShown: {}, lastOpenedAt: null, flags: {} };
    Object.keys(d).forEach(function (k) { if (p[k] === undefined || (p[k] === null && d[k] !== null)) p[k] = d[k]; });
    return p;
  };

  /* ---------- 計算 ---------- */
  A.recompute = function (ym) {
    S.comp[ym] = L.computeMonth(ym, S.cal[ym] || null, S.edits[ym] || null, S.settings, ME, S.now);
    return S.comp[ym];
  };
  A.recomputeAll = function () {
    var ks = {}; S.comp = {};
    Object.keys(S.cal).concat(Object.keys(S.edits)).forEach(function (ym) { ks[ym] = 1; });
    ks[A.curYm()] = 1;
    Object.keys(ks).forEach(A.recompute);
  };
  // その月の目標（時間）。締めた月はその時の目標のまま
  A.targetOf = function (ym) {
    var c = S.closed[ym] || (S.progress && S.progress.flags && S.progress.flags.closed && S.progress.flags.closed[ym]);
    return c && c.t ? c.t : S.settings.targetHours;
  };
  A.rate = function () { return A.payRate ? A.payRate() : null; };            // 残業の単価（宝箱の章で入れる）
  A.allLeaveDates = function () {
    var out = [];
    Object.keys(S.comp).forEach(function (ym) { out = out.concat(S.comp[ym].leaveDates); });
    return out.sort();
  };
  // ホームに出す今の数字
  A.numbers = function () {
    var cur = A.curYm(), m = S.comp[cur] || A.recompute(cur), target = A.targetOf(cur), p = S.progress || {};
    var n = L.monthNumbers(m, target), hps = L.bossHp(target, S.settings.bossRatio), boss = L.bossState(hps, m.doneMin);
    var xp = L.xpMin(S.comp, A.started(), cur), lvNow = L.levelOf(xp), lv = Math.max(lvNow, p.maxLevel || 1);
    var pet = Math.max(L.petIdx(xp), p.petStage || 0), ot = L.otMin(m, S.settings), rate = A.rate();
    var next = S.comp[L.addMonths(cur, 1)] || null, q = 0;
    Object.keys(S.comp).forEach(function (ym) { if (ym >= A.MIN_YM) q += S.comp[ym].qDates.length; });
    return { ym: cur, m: m, n: n, target: target, hps: hps, pts: L.bossPoints(hps), boss: boss, xpMin: xp, lvNow: lvNow, lv: lv,
      job: L.jobIdx(lv), pet: pet, toNext: L.toNextLevel(xp), otMin: ot, rate: rate, gold: L.goldYen(ot, rate),
      next: L.nextQuest([m, next], S.now), qCount: q, potion: A.potion ? A.potion() : null };
  };
  A.qList = function () {           // 「？確かめて」の一覧（古い日から）
    var out = [];
    Object.keys(S.comp).sort().forEach(function (ym) {
      if (ym < A.MIN_YM) return;
      S.comp[ym].qDates.forEach(function (d) { S.comp[ym].days[d].list.forEach(function (x) { if (x.q) out.push({ ym: ym, date: d, x: x, list: S.comp[ym].days[d].list }); }); });
    });
    return out;
  };
  A.failList = function () {
    var out = [];
    Object.keys(S.edits).forEach(function (ym) {
      Object.keys(S.edits[ym]).forEach(function (k) { var st = S.edits[ym][k].write && S.edits[ym][k].write.state; if (st === 'failed' || st === 'pending') out.push({ ym: ym, key: k }); });
    });
    return out;
  };

  /* ---------- 前回見た数字 seen（形は演出の章 1-1）と、下がらない記録 ---------- */
  function h4(min) { return Math.round(min / 60 * 10000) / 10000; }
  A.nowSeen = function () {
    var n = A.numbers(), p = S.progress || {}, old = p.seen || {}, bossHp = {}, w = S.world[n.ym];
    n.boss.left.forEach(function (left, i) { bossHp[(w && w.bosses && w.bosses[i] && w.bosses[i].id) || ('boss_' + (i + 1))] = h4(left); });
    var pot = n.potion;
    return { month: n.ym, monthDoneH: h4(n.m.doneMin), totalDoneH: h4(n.xpMin), level: n.lvNow, job: L.JOBS[L.jobIdx(n.lvNow)].id, bossHp: bossHp,
      episodes: ((p.story && p.story[n.ym]) || []).slice(), companions: (p.party || []).filter(function (c) { return c.state === 'joined'; }).map(function (c) { return c.id; }),
      petStage: L.petIdx(n.xpMin), nightH: h4(n.m.satDoneMin), goldH: h4(n.otMin), goldYen: n.gold || 0,
      potionDays: pot ? pot.days : [], titles: Object.keys(p.titles || {}), mapPosH: old.month === n.ym ? (old.mapPosH || 0) : 0 };
  };
  // 開いた時・数字が変わった時: 下がらない記録を上げ、seen を今の数字にする（演出は演出の章で足す）
  A.settle = function () {
    if (S.ro || !S.progress) return;
    var p = S.progress, before = JSON.stringify(p), n = A.numbers();
    p.maxLevel = Math.max(p.maxLevel || 1, n.lvNow);
    p.petStage = Math.max(p.petStage || 0, L.petIdx(n.xpMin));
    if (A.settleMore) A.settleMore(n); else if (A.seenFix) A.seenFix(); else p.seen = A.nowSeen();
    if (JSON.stringify(p) !== before) A.save('progress');
  };
  // G-1 前の月を締める（1回だけ）。届いたかどうかと、その時の目標を覚える
  A.closeMonths = function () {
    var p = S.progress, cur = A.curYm(), changed = false;
    if (!p || S.ro) return;
    if (!p.flags.closed) p.flags.closed = {};
    for (var ym = A.started(); ym < cur; ym = L.addMonths(ym, 1)) {
      if (p.flags.closed[ym]) continue;
      var m = S.comp[ym] || A.recompute(ym), t = S.settings.targetHours;
      p.flags.closed[ym] = { t: t, clear: m.doneMin >= t * 60, doneMin: m.doneMin };
      if (!p.shards[ym]) p.shards[ym] = m.doneMin >= t * 60 ? 'lit' : 'dim';
      if (A.onClose) A.onClose(ym, p.flags.closed[ym]);
      changed = true;
    }
    if (changed) A.save('progress');
  };

  /* ---------- カレンダーを読む（C章）: GHシフトだけ・期間を決めて・続きがある限りめくる ---------- */
  function payloadOf(res) {
    var p = res && res.payload;
    if (p == null && res && res.structuredContent) p = res.structuredContent;
    if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = null; } }
    return p;
  }
  function callRead(input) {
    var mcp = S.caps.mcp;
    return mcp.callTool(SERVER, 'list_events', input, { cache: false }).catch(function (e) {
      if (e && e.retryable) return sleep(Math.min(e.retryAfterMs || 0, 8000) + 500 + Math.random() * 700).then(function () { return mcp.callTool(SERVER, 'list_events', input, { cache: false }); });
      throw e;
    });
  }
  async function listRange(start, end, depth) {
    var out = [], token = null, guard = 0;
    do {
      var input = { calendarId: A.calId(), startTime: start, endTime: end, timeZone: 'Asia/Tokyo', orderBy: 'startTime', pageSize: 250 };
      if (token) input.pageToken = token;
      var res;
      try { res = await callRead(input); }
      catch (e) {
        if (e && e.code === 'response_too_large' && depth < 5) {       // 大きすぎたら期間を半分にして読み直す
          var a = L.wallToMin(start.slice(0, 16)), b = L.wallToMin(end.slice(0, 16)), mid = Math.floor((a + b) / 120) * 60;
          if (mid <= a || mid >= b) throw e;
          var midW = L.minToWall(mid) + ':00';
          return (await listRange(start, midW, depth + 1)).concat(await listRange(midW, end, depth + 1));
        }
        throw e;
      }
      var p = payloadOf(res);
      if (!p || !Array.isArray(p.events)) throw { code: 'tool_error' };
      out = out.concat(p.events);
      token = p.nextPageToken || null;
    } while (token && ++guard < 40);
    return out;
  }
  async function fetchMonth(ym) {
    var n = L.daysInMonth(ym), cuts = [1, 9, 17, 25], ranges = [];
    cuts.forEach(function (d, i) {
      var end = i === cuts.length - 1 ? L.addMonths(ym, 1) + '-01' : ym + '-' + L.pad(cuts[i + 1]);
      if (d <= n) ranges.push([ym + '-' + L.pad(d) + 'T00:00:00', end + 'T00:00:00']);
    });
    var first = await listRange(ranges[0][0], ranges[0][1], 0);         // 最初の1回（許可を聞かれるのはここ）
    var rest = await Promise.all(ranges.slice(1).map(function (r) { return listRange(r[0], r[1], 0); }));
    return rest.reduce(function (a, b) { return a.concat(b); }, first);
  }
  var syncing = {};
  A.syncMonth = function (ym) {
    if (syncing[ym]) return syncing[ym];
    syncing[ym] = (async function () {
      if (!A.calId() || !ME) { S.calState = { state: 'error', code: 'no_config' }; A.renderBanner(); return false; }   // 設定が無い時は、どのカレンダーも読まない
      if (!S.caps.mcp) { S.calState = { state: 'error', code: 'capability_disabled' }; A.renderBanner(); return false; }
      S.calState = { state: 'loading', ym: ym, at: S.calState.at }; A.renderBanner();
      var raw;
      try { raw = await fetchMonth(ym); }
      catch (e) { S.calState = { state: 'error', code: (e && e.code) || 'upstream_error', at: S.calState.at }; A.renderBanner(); return false; }
      var list = [];
      raw.forEach(function (r) { var ev = L.normEvent(r, ME); if (ev) list.push(ev); });   // 自分の予定だけ。説明欄は持たない
      var doc = { readAt: L.wallToIso(T.msToWall(A.clockMs())), events: L.eventsForMonth(ym, list, S.ignore) };
      var old = S.cal[ym];
      S.cal[ym] = doc;
      if (!S.edits[ym]) S.edits[ym] = {};
      var rec = L.reconcile(ym, doc.events, S.edits[ym], ME);
      if (!old || JSON.stringify(old.events) !== JSON.stringify(doc.events) || !old.readAt || old.readAt.slice(0, 13) !== doc.readAt.slice(0, 13)) A.save('cal-' + ym);
      if (rec) A.save('edits-' + ym);
      S.calState = { state: 'ok', at: S.now }; S.synced[ym] = true;
      A.recompute(ym);
      A.renderBanner();
      return true;
    })();
    syncing[ym].then(function () { delete syncing[ym]; }, function () { delete syncing[ym]; });
    return syncing[ym];
  };
  // 開いた時: 新しい月なら、先に「前に開いた月〜先月」を読み直してから前の月を締める。そのあと今月と来月
  A.openSync = async function () {
    S.opening = (S.opening || 0) + 1;                                   // 読み終わるまで「起きたこと」は出さない（1回にまとめて、順番どおりに出すため）
    try { return await openSync(); } finally { S.opening--; if (!S.opening && A.showStart) A.showStart(); }
  };
  async function openSync() {
    var cur = A.curYm(), p = S.progress, last = p && p.lastOpenedAt ? p.lastOpenedAt.slice(0, 7) : cur, past = [], ok = true, ym;
    if (p && p.lastOpenedAt) S.prevOpen = p.lastOpenedAt;               // 「おかえり」に出す、前に開いた時
    if (last < cur) for (ym = last < A.MIN_YM ? A.MIN_YM : last; ym < cur; ym = L.addMonths(ym, 1)) past.push(ym);
    for (var i = 0; i < past.length && ok; i++) ok = await A.syncMonth(past[i]);
    if (ok) A.closeMonths();                                            // 読み直せた時だけ締める（読めなければ次に開いた時）
    var ok2 = await A.syncMonth(cur);
    if (ok2) await A.syncMonth(L.addMonths(cur, 1));
    if (A.syncMore && ok2) await A.syncMore();
    if (ok && ok2 && p && !S.ro) {
      A.settle();
      p.lastOpenedAt = L.wallToIso(S.now); A.save('progress');
    }
    return ok && ok2;
  }

  /* ---------- カレンダーへ書き戻す（E-2）: 自分の予定だけ・その1回分だけ・通知なし・説明欄はさわらない ---------- */
  function calEvent(ym, id) { var evs = (S.cal[ym] && S.cal[ym].events) || []; for (var i = 0; i < evs.length; i++) if (evs[i].id === id) return evs[i]; return null; }
  A.calEvent = calEvent;
  async function writeOne(ym, key) {
    var eds = S.edits[ym], ed = eds && eds[key];
    if (!ed) return true;
    var mcp = S.caps.mcp, calId = A.calId(), w = ed.write || (ed.write = { state: 'pending', tries: 0, lastError: null });
    w.tries = (w.tries || 0) + 1;
    try {
      if (!mcp || !calId) throw { code: 'capability_disabled' };
      var ev = calEvent(ym, key);
      if (ed.op === 'delete') {                        // このアプリで足した予定だけ消せる
        if (ed.source !== 'added') throw { code: 'not_allowed' };
        if (ev) await mcp.callTool(SERVER, 'delete_event', { calendarId: calId, eventId: key, notificationLevel: 'NONE' });
        if (ev) S.cal[ym].events = S.cal[ym].events.filter(function (x) { return x.id !== key; });
        delete eds[key];
      } else if (ed.source === 'added' && !ev) {       // 1本足す
        var want = L.wantFor(ed, null, ME);
        var res = await mcp.callTool(SERVER, 'create_event', { calendarId: calId, summary: want.title, startTime: want.s + ':00', endTime: want.e + ':00',
          timeZone: 'Asia/Tokyo', colorId: want.colorId, notificationLevel: 'NONE', useDefaultReminders: true });
        var p = payloadOf(res);
        if (!p || p.id == null) throw { code: 'tool_error' };
        var nev = { id: String(p.id), recurringEventId: null, title: want.title, colorId: want.colorId, allDay: false,
          start: L.wallToIso(want.s), end: L.wallToIso(want.e), updated: p.updated || null };
        delete eds[key];
        ed.original = { title: nev.title, colorId: nev.colorId, start: nev.start, end: nev.end, allDay: false };
        ed.calendarAfterWrite = { title: nev.title, start: nev.start, end: nev.end, updated: nev.updated };
        ed.write = { state: 'ok', tries: w.tries, lastError: null };
        eds[nev.id] = ed;
        if (!S.cal[ym]) S.cal[ym] = { readAt: null, events: [] };
        S.cal[ym].events.push(nev);
      } else {
        if (!ev) throw { code: 'gone' };
        var want2 = L.wantFor(ed, ev, ME);
        if (want2) {
          var input = { calendarId: calId, eventId: key, notificationLevel: 'NONE' }, n = 0;
          if (want2.title !== ev.title) { input.summary = want2.title; n++; }
          if (L.wallToIso(want2.s) !== ev.start || L.wallToIso(want2.e) !== ev.end) { input.startTime = want2.s + ':00'; input.endTime = want2.e + ':00'; input.timeZone = 'Asia/Tokyo'; n++; }
          if ((want2.colorId || null) !== (ev.colorId || null)) { input.colorId = want2.colorId || '0'; n++; }   // 0＝色なしに戻す
          if (n) {
            var r2 = payloadOf(await mcp.callTool(SERVER, 'update_event', input));
            ev.title = want2.title; ev.start = L.wallToIso(want2.s); ev.end = L.wallToIso(want2.e); ev.colorId = want2.colorId || null;
            if (r2 && r2.updated) ev.updated = r2.updated;
          }
          ed.calendarAfterWrite = { title: ev.title, start: ev.start, end: ev.end, updated: ev.updated || null };
        }
        ed.write = { state: want2 ? 'ok' : 'none', tries: w.tries, lastError: null };
        ed.mismatch = false;
        if (ed.restore) delete eds[key];               // 予定に戻す: カレンダーが戻ったら記録を消す
      }
      A.save('cal-' + ym); A.save('edits-' + ym);
      return true;
    } catch (e) {
      ed.write = { state: 'failed', tries: w.tries, lastError: (e && e.code) || 'upstream_error' };
      A.save('edits-' + ym);
      return false;
    }
  }
  var chain = Promise.resolve();
  // keys を1本ずつ順に書く。onStep(済んだ数, 全部の数)
  A.flush = function (ym, keys, onStep) {
    var run = chain.then(async function () {
      var ok = 0;
      for (var i = 0; i < keys.length; i++) {
        if (onStep) onStep(i, keys.length);
        if (await writeOne(ym, keys[i])) ok++;
      }
      A.recompute(ym);
      return { ok: ok, fail: keys.length - ok };
    });
    chain = run.catch(function () {});
    return run;
  };
  A.retryWrites = async function () {
    var list = A.failList(), by = {}, fail = 0;
    list.forEach(function (x) { (by[x.ym] || (by[x.ym] = [])).push(x.key); });
    var yms = Object.keys(by).sort();
    for (var i = 0; i < yms.length; i++) fail += (await A.flush(yms[i], by[yms[i]])).fail;
    A.settle(); A.renderAll();
    return fail;
  };

  /* ---------- 1日ぶんの保存（E-1）。rows は日の画面の下書き ---------- */
  // row: { key, isNew, kind, s, e, restore, del, noWrite }。戻り値: カレンダーに書く key の並び
  A.applyDay = function (date, rows) {
    var ym = date.slice(0, 7), eds = S.edits[ym] || (S.edits[ym] = {}), keys = [];
    rows.forEach(function (r) {
      var ed = eds[r.key], ev = calEvent(ym, r.key.split('@')[0]);
      if (r.del) {
        if (!ed || r.isNew) { delete eds[r.key]; return; }
        if (!ev) { delete eds[r.key]; return; }                    // まだカレンダーに書けていなかった分は記録だけ消す
        ed.op = 'delete'; ed.write = { state: 'pending', tries: 0, lastError: null }; keys.push(r.key); return;
      }
      if (r.restore) {
        if (!ed) return;
        if (ed.source === 'added') return;
        var o = ed.original || {};
        if (o.allDay || !ev || (ev.title === o.title && ev.start === o.start && ev.end === o.end && (ev.colorId || null) === (o.colorId || null))) { delete eds[r.key]; return; }
        ed.restore = true; ed.actual = { kind: L.classify(o.title, ME), start: o.start, end: o.end };
        ed.write = { state: 'pending', tries: 0, lastError: null }; keys.push(r.key); return;
      }
      if (!r.changed && !r.isNew) return;
      if (!ed) {
        ed = eds[r.key] = { date: date, original: null, actual: null, source: r.isNew ? 'added' : 'calendar', calendarAfterWrite: null, write: null, mismatch: false };
        if (r.isNew) ed.original = { title: '', colorId: null, start: null, end: null, allDay: false };
        else if (ev) ed.original = { title: ev.title, colorId: ev.colorId || null, start: ev.allDay ? r.key.split('@')[1] : ev.start, end: ev.allDay ? r.key.split('@')[1] : ev.end, allDay: !!ev.allDay };
        else ed.original = { title: r.title || '', colorId: null, start: null, end: null, allDay: false };
      }
      delete ed.restore; delete ed.op;
      ed.actual = L.isWork(r.kind) || (r.s && r.e && r.keepTime) ? { kind: r.kind, start: L.wallToIso(r.s), end: L.wallToIso(r.e) } : { kind: r.kind };
      var want = ev && !ev.allDay ? L.wantFor(ed, ev, ME) : null;
      var needs = !r.noWrite && ((ed.source === 'added' && !ev) || !!(want && !L.sameAsCal(want, ev)));
      ed.write = needs ? { state: 'pending', tries: 0, lastError: null } : { state: ed.calendarAfterWrite ? 'ok' : 'none', tries: 0, lastError: null };
      if (!needs && ev && !ev.allDay && ed.calendarAfterWrite) ed.calendarAfterWrite = { title: ev.title, start: ev.start, end: ev.end, updated: ev.updated || null };
      ed.mismatch = false;
      if (needs) keys.push(r.key);
    });
    A.save('edits-' + ym);
    A.recompute(ym);
    return keys;
  };
  // 「？」の答え・「カレンダーと違うで」の答え（どちらもカレンダーは触らない）
  A.answerWorked = function (ym, x) {
    A.applyDay(x.date, [{ key: x.key, kind: x.kind, s: x.s, e: x.e, changed: true, noWrite: true }]);
    A.settle();
  };
  A.answerKind = function (ym, x, kind) {
    A.applyDay(x.date, [{ key: x.key, kind: kind, s: x.s, e: x.e, changed: true, noWrite: true }]);
    A.settle();
  };
  A.keepApp = function (ym, key) {
    var ed = S.edits[ym] && S.edits[ym][key], ev = calEvent(ym, key);
    if (!ed || !ev) return;
    ed.calendarAfterWrite = { title: ev.title, start: ev.start, end: ev.end, updated: ev.updated || null };
    ed.mismatch = false; A.save('edits-' + ym); A.recompute(ym);
  };
  A.followCal = function (ym, key) {
    if (S.edits[ym]) { delete S.edits[ym][key]; A.save('edits-' + ym); A.recompute(ym); A.settle(); }
  };
  // 「自分の予定ではない」: くり返しは元の予定の id で、そうでなければタイトルで覚える
  A.ignoreEvent = function (x) {
    if (x.rid) S.ignore.series[x.rid] = x.title || true; else S.ignore.titles[L.normTitle(x.title)] = true;
    A.save('ignore');
    Object.keys(S.cal).forEach(function (ym) {
      var doc = S.cal[ym], n = doc.events.length;
      doc.events = doc.events.filter(function (ev) { return !L.isIgnored(ev, S.ignore); });
      if (doc.events.length !== n) { A.save('cal-' + ym); A.recompute(ym); }
    });
    A.settle();
  };
  A.unignore = function (type, id) {
    delete S.ignore[type][id]; A.save('ignore');
    return A.refresh();
  };
  A.setConfirmed = function (ym, on) {
    var d = S.month[ym] || (S.month[ym] = ST.newMonth());
    d.confirmed = !!on; A.save('month-' + ym);
  };
  A.setSetting = function (k, v) {
    S.settings[k] = v; S.settings = ST.settings(S.settings);
    A.save('settings'); A.recomputeAll(); S.quiet = true; try { A.settle(); } finally { S.quiet = false; }   // 設定を変えたら全部計算し直す（演出なし）
  };

  /* ---------- 立ち上げ ---------- */
  function use(name) { try { return window.claude.use(name).then(function (c) { return c || null; }, function () { return null; }); } catch (e) { return Promise.resolve(null); } }
  A.boot = async function () {
    S.boot = 'loading'; S.startErr = null; S.now = T.msToWall(A.clockMs()); A.renderAll();
    if (!window.claude || !window.claude.use) { S.boot = 'nohost'; A.renderAll(); return; }
    var names = ['db', 'user', 'mcp', 'sample', 'assets'], got = await Promise.all(names.map(use));
    names.forEach(function (n, i) { S.caps[n] = got[i]; });
    var uid = null;
    if (S.caps.user) { try { uid = await S.caps.user.id(); } catch (e) { uid = null; } }
    if (S.caps.db && uid) { try { S.col = S.caps.db.collection('data/users/' + uid); } catch (e) { S.col = null; } }
    if (!S.col) { S.boot = 'unreadable'; A.renderAll(); return; }
    var res = await ST.open(S.col, { onCache: function (docs) {       // 手元の控えは見るだけ（これを見て書かない）
      if (!docs.profile) return;
      loadDocs(docs); S.ro = true; S.boot = 'ready'; A.recomputeAll(); A.renderAll();
    } });
    if (res.state !== 'ok') {                                          // 読み込めへんかった。何も書かない
      if (S.boot !== 'ready') S.boot = 'unreadable';
      S.dbSlow = true; A.renderAll(); return;
    }
    S.dbSlow = false;
    loadDocs(res.docs); S.ro = false;
    if (res.docs.stage0) { try { S.col.doc('stage0').delete().catch(function () {}); } catch (e) {} }   // じゅんびの時の控えは片づける
    var missing = ST.missing(res);
    if (missing.indexOf('profile') >= 0) { S.boot = 'start'; A.recomputeAll(); A.renderAll(); return; }   // 初めて: 「カレンダーを読む」を押してから作る
    if (missing.indexOf('settings') >= 0) A.save('settings');
    if (!S.progress) { S.progress = A.normProgress(null); S.progress.flags.depart = true; A.save('progress'); }
    S.boot = 'ready'; A.recomputeAll(); A.renderAll();
    await A.afterReady();
  };
  A.afterReady = async function () {
    await A.openSync();
    A.renderAll();
    if (A.failList().length && !S.autoRetried) { S.autoRetried = true; await A.retryWrites(); }   // 開いた時に1回だけ自動でやり直す
  };
  // はじめに →「カレンダーを読む」
  A.start = async function () {
    if (S.boot !== 'start' || S.starting) return;
    S.starting = true; S.startErr = null; A.renderAll();
    var cur = A.curYm(), ok = await A.syncMonth(cur);
    if (ok) await A.syncMonth(L.addMonths(cur, 1));
    S.starting = false;
    if (!ok) { S.startErr = S.calState.code || 'error'; A.renderAll(); return; }
    var nowIso = L.wallToIso(S.now);
    S.profile = ST.newProfile(nowIso, CFG.calId);
    S.progress = A.normProgress(null);
    S.progress.lastOpenedAt = nowIso;
    S.boot = 'ready';
    ['profile', 'settings'].forEach(A.save);
    A.recomputeAll();
    A.settle(); A.save('progress');               // その月の1日から今までの分は、最初から seen に入れる
    if (A.onStart) A.onStart();
    A.renderAll();
  };
  A.refresh = async function () {                 // 「カレンダーをもう一度読む」
    var cur = A.curYm(), ok = await A.syncMonth(cur);
    if (ok) await A.syncMonth(L.addMonths(cur, 1));
    if (ok && S.qYm && S.qYm !== cur && S.qYm !== L.addMonths(cur, 1)) await A.syncMonth(S.qYm);
    A.settle(); A.renderAll();
    return ok;
  };
  // 時計: 30秒ごとに「今」を進め、済みになった予定があれば数え直す
  A.tick = function () {
    var w = T.msToWall(A.clockMs());
    if (w === S.now) return;
    var oldYm = A.curYm();
    S.now = w;
    if (S.boot !== 'ready') return;
    if (A.curYm() !== oldYm) { A.recomputeAll(); A.openSync().then(A.renderAll); return; }
    var before = S.comp[oldYm] ? S.comp[oldYm].doneMin + ':' + S.comp[oldYm].satDoneMin : '';
    A.recompute(oldYm);
    if (S.comp[oldYm].doneMin + ':' + S.comp[oldYm].satDoneMin !== before) { A.settle(); A.renderAll(); }
  };
})();
