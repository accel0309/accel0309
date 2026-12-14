/* 土台: データの読み書き・カレンダーとのやりとり・集計・旅のできごとの判定 */
(function (root) {
  'use strict';
  var L = root.L, W = root.W, PX = root.PX, SND = root.SND, TT = root.TT;
  var A = root.A = { acts: {} };
  var CFG = root.QCFG || {};
  var CAL_ID = CFG.calId || '';      // 読むカレンダー（config.js に書く）
  var SERVER = 'Google Calendar';
  var MIN_YM = '2026-10';           // カレンダーはここから読める
  A.MIN_YM = MIN_YM;

  var S = A.S = {
    caps: {}, col: null, st: null, months: {}, pays: {}, maps: {}, comp: {}, fetched: {},
    now: L.msToWall(Date.now()), boot: 'loading', ro: false, slow: false,
    cal: { state: 'idle' }, saveErr: null, saveFail: {}, data: { state: 'idle' }, story: null,
    tab: 'home', qYm: null, modals: [], chest: { mode: 'list' }, busy: {}, fx: null
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  A.clone = clone;
  A.curYm = function () { return S.now.slice(0, 7); };
  A.today = function () { return S.now.slice(0, 10); };

  function defaultSettings() {
    return { target: 130, breakRule: 'gh8', leaveCount: 'zero', otScope: 'sat', satNap: 0, crossMonth: 'start',
      moreNames: false, aiStory: false, bgm: false, sfx: false, reduce: false };
  }
  function defaultState() {
    return { v: 2, startYm: S.now.slice(0, 7), startDate: S.now.slice(0, 10), settings: defaultSettings(), attMode: null,
      titleMap: {}, sums: {}, verified: {}, hw: { lv: 1, pet: 0, titles: {} }, equip: null, seen: null, recap: {}, flags: {},
      order: null, story: {}, party: {}, wait: [], shards: {}, closed: {}, cleared: {}, okawari: {}, mapSeen: {} };
  }
  function normalize(st) {
    var d = defaultState();
    Object.keys(d).forEach(function (k) { if (st[k] == null && k !== 'seen' && k !== 'equip' && k !== 'attMode' && k !== 'order') st[k] = d[k]; });
    var ds = defaultSettings();
    Object.keys(ds).forEach(function (k) { if (st.settings[k] == null) st.settings[k] = ds[k]; });
    if (!st.hw.titles) st.hw.titles = {};
    if (!Array.isArray(st.wait)) st.wait = [];
    if (st.seen === undefined) st.seen = null;
    if (st.order === undefined) st.order = null;
    return st;
  }

  /* ---------- 絵・国・物語・曲のデータ（同じ場所のファイルを読む） ---------- */
  A.loadData = function () {
    S.data = { state: 'loading' };
    function get(path) {
      return fetch(path).then(function (r) { if (!r.ok) throw new Error(path); return r.json(); });
    }
    function twice(path) { return get(path).catch(function () { return sleep(900).then(function () { return get(path); }); }); }
    return Promise.all([twice('data/countries.json'), twice('data/party.json'), twice('data/palette.json'),
      twice('data/story.json'), twice('data/tunes.json').catch(function () { return null; })]).then(function (d) {
      W.init(d[0], d[1]); PX.setPal(d[2].colors); S.story = d[3];
      if (d[4] && SND.load) SND.load(d[4]);
      S.data = { state: 'ok' };
      return true;
    }, function () { S.data = { state: 'error' }; return false; });
  };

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
  A.saveMonth = function (ym) { saveDoc('cal-' + ym, function () { return S.months[ym] || null; }); };
  A.savePay = function (ym) { saveDoc('pay-' + ym, function () { return S.pays[ym] || null; }); };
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
          var st = null, months = {}, pays = {}, maps = {}, old = false;
          (snap.docs || []).forEach(function (d) {
            var data = d.data && d.data();
            if (!data) return;
            data = clone(data);
            if (d.id === 'state') st = data;
            else if (d.id.indexOf('cal-') === 0) months[d.id.slice(4)] = data;
            else if (d.id.indexOf('pay-') === 0) pays[d.id.slice(4)] = data;
            else if (d.id.indexOf('map-') === 0) maps[d.id] = data;
            else if (d.id === 'stage0') old = true;
          });
          S.st = st ? normalize(st) : null; S.months = months; S.pays = pays; S.maps = maps;
          if (snap.metadata && snap.metadata.fromCache) {      // まだ確かめられていない控え。見るだけ
            if (S.st) { S.ro = true; S.boot = 'ready'; A.recomputeAll(); A.renderAll(); }
          } else {
            if (old) { try { S.col.doc('stage0').delete().catch(function () {}); } catch (e) {} }   // じゅんび中の画面の控えは片づける
            finish('ok');
          }
        }, function (err) { S.dbErr = (err && err.code) || 'unavailable'; finish('error'); });
        if (done && unsub) { try { unsub(); } catch (e) {} }
      } catch (e) { finish('error'); }
    });
  }

  /* ---------- 集計 ---------- */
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

  /* ---------- 世界（国・道・地図・物語） ---------- */
  A.worldOk = function () { return S.data.state === 'ok' && !!S.st && !!W.list.length; };
  A.order = function () {
    var st = S.st;
    if (!st.order || st.order.length !== 12) st.order = W.order(st.startYm);
    return st.order;
  };
  A.at = function (ym) { return W.at(A.order(), S.st.startYm, ym); };
  A.targetOf = function (ym) { var s = S.st.sums[ym]; return (ym < A.curYm() && s && s.t != null) ? s.t : S.st.settings.target; };
  var trailCache = {};
  A.trailFor = function (ym) {
    var t = A.targetOf(ym), k = ym + '|' + t;
    return trailCache[k] || (trailCache[k] = W.trail(ym, t));
  };
  // 地図は一度つくったら保存し、次からは保存したものを使う
  A.mapFor = function (ym) {
    var at = A.at(ym);
    if (!at.c) return null;
    var id = 'map-' + at.lap + '-' + ym, m = S.maps[id];
    if (m && m.c === at.c.id && Array.isArray(m.rows) && Array.isArray(m.road)) return m;
    m = S.maps[id] = W.genMap(at.c, at.lap, ym);
    saveDoc(id, function () { return S.maps[id]; });
    return m;
  };
  var opened = [];
  function openStory(key, extra) {
    var st = S.st;
    if (st.story[key]) return false;
    var parts = key.split('.');
    if (S.story && !(parts.length === 1 ? S.story[key] : (S.story[parts[0]] || {})[parts[1]])) return false;
    var o = { d: A.today(), n: 1 };
    if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
    st.story[key] = o; opened.push(key);
    return true;
  }
  A.petName = function () { return L.PETS[A.progress().pet].name; };
  // 話の本文（{pet}・{comp}・{next} を今の名前に置きかえる）
  A.storyOf = function (key) {
    var parts = key.split('.'), raw = !S.story ? null : parts.length === 1 ? S.story[key] : (S.story[parts[0]] || {})[parts[1]];
    if (!raw) return null;
    var rec = S.st.story[key] || {}, c = parts.length > 1 ? W.byId[parts[0]] : null, order = A.order();
    var comp = (rec.w || []).map(function (id) { return W.pById[id] ? W.pById[id].name : ''; }).filter(Boolean).join('と') || '旅の仲間';
    var next = '次の国';
    if (c) { var i = order.indexOf(c.id), n = W.byId[order[(i + 1) % 12]]; if (i >= 0 && n) next = n.name; }
    var pet = A.petName();
    function rep(s) { return String(s).replace(/\{pet\}/g, pet).replace(/\{comp\}/g, comp).replace(/\{next\}/g, next); }
    return { key: key, k: parts[1] || key, c: c, t: rep(raw.t), b: raw.b.map(rep), rec: rec };
  };
  A.markRead = function (key) {
    var r = S.st.story[key];
    if (r && r.n && !S.ro) { delete r.n; A.saveState(); }
  };
  function lightShard(cid) {
    var sh = S.st.shards[cid];
    if (sh && sh.lit) return false;
    S.st.shards[cid] = { lit: true, d: A.today() };
    return true;
  }
  function joinComp(id, out) {
    var st = S.st;
    if (!id || st.party[id] || !W.pById[id]) return false;
    st.party[id] = A.today();
    st.wait = st.wait.filter(function (w) { return w.comp !== id; });
    if (out) out.push(id);
    return true;
  }
  var MEM_KEYS = ['T1', 'T2', 'T3', 'T4', 'T5', 'N', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'E'];
  // 待っていた仲間が合流: かけらがともり、その国のまだ開いていない話が「あの国の思い出」として開く
  function resolveWait(w, joined) {
    var n = 0;
    joinComp(w.comp, joined);
    S.st.wait = S.st.wait.filter(function (x) { return x !== w && x.comp !== w.comp; });
    lightShard(w.c);
    S.st.flags.rejoin = (S.st.flags.rejoin || 0) + 1;
    MEM_KEYS.forEach(function (k) { if (openStory(w.c + '.' + k, k === 'E' ? { m: 1, w: [w.comp] } : { m: 1 })) n++; });
    return n;
  }

  A.titleStats = function () {
    var p = A.progress(), t = p.t, st = S.st, cur = A.curYm(), boss = 0, towns = 0, extra = 0;
    Object.keys(st.sums).forEach(function (ym) {
      if (ym < st.startYm || ym > cur) return;
      var s = st.sums[ym], tr = A.trailFor(ym), d = s.d || 0;
      boss += L.bossState(tr.hps, d).defeated;
      towns += W.townsReached(tr, d);
      if (d - tr.T > extra) extra = d - tr.T;
    });
    var lit = 0, stories = Object.keys(st.story).length;
    Object.keys(st.shards).forEach(function (k) { if (st.shards[k].lit) lit++; });
    return { h: t.min / 60, lv: p.lv, satN: t.satN, extN: t.extN, early: t.early, long8: t.long8, leave: t.leave,
      payN: Object.keys(S.pays).length, allOk: st.flags.allOk ? 1 : 0, cleared: Object.keys(st.cleared).length, consec: t.consec,
      boss: boss, towns: towns, party: Object.keys(st.party).length, shards: lit, stories: stories, pet: p.pet, job: p.job,
      extra: extra / 60, rejoin: st.flags.rejoin || 0, lap: A.at(cur).lap, end: st.story.END ? 1 : 0 };
  };
  A.awardTitles = function () {
    var stats = A.titleStats(), got = [];
    TT.list.forEach(function (t) {
      if (!S.st.hw.titles[t.id] && TT.ok(t, stats)) { S.st.hw.titles[t.id] = A.today(); got.push(t); }
    });
    return got;
  };

  // 前に見せたところから増えた分を演出にする。減ったとき・quiet のときは静かに合わせるだけ。
  // レベル・職業・ペット・称号・仲間・開いた話は、あとで時間を短くしても下がらない
  A.settle = function (opt) {
    opt = opt || {};
    if (S.boot !== 'ready' || S.ro || !A.worldOk()) { A.renderAll(); return; }
    if ((S.modals.length || S.fx) && !opt.quiet) { A.renderAll(); return; }     // 何か開いている間は演出を出さない（閉じたときに出す）
    var st = S.st, cur = A.curYm(), set = st.settings, snap = JSON.stringify(st);
    A.order();
    var first = !st.seen;
    if (first && !S.months[cur]) { A.renderAll(); return; }      // 今月の予定を読めてから旅立つ
    var p = A.progress(), c = S.comp[cur], md = c ? c.done130 : 0, ot = L.otMin(st.sums[cur], set.otScope) || 0;
    var seen = st.seen || { ym: cur, tot: 0, md: 0, ot: 0 };
    var loud = !first && !opt.quiet, Q = [], sum = { ko: [], joins: [], titles: [] };
    var lvBefore = st.hw.lv || 1, petBefore = st.hw.pet || 0, gain = first ? 0 : Math.max(0, p.t.min - (seen.tot || 0));
    opened = [];
    function story(key, show) { if (show) Q.push({ type: 'story', key: key }); }
    if (first) openStory('START');
    if (loud && gain > 0) {
      Q.push({ type: 'exp', gain: gain, lv: lvBefore, job: L.jobIdx(lvBefore),
        from: Math.max(0, Math.min(1, ((seen.tot || 0) - (lvBefore - 1) * 300) / 300)), to: p.lvReal > lvBefore ? 1 : p.frac });
      sum.gain = gain;
    }
    // まだ月じまいをしていない月から、今月まで順に見る
    var from = cur;
    while (L.addMonths(from, -1) >= st.startYm && !st.closed[L.addMonths(from, -1)] && L.monthDiff(from, cur) < 14) from = L.addMonths(from, -1);
    if (first) from = cur;
    for (var ym = from; ym <= cur; ym = L.addMonths(ym, 1)) {
      var at = A.at(ym), cty = at.c, isCur = ym === cur;
      if (!cty) continue;
      var sm = st.sums[ym], after = isCur ? md : (sm ? sm.d || 0 : 0);
      var before = first ? 0 : ym === seen.ym ? Math.min(seen.md || 0, after) : ym > seen.ym ? 0 : after;
      var trail = A.trailFor(ym), show = loud && ym >= L.addMonths(cur, -1), i;
      if (first && ym < cur) { st.closed[ym] = true; continue; }
      story(cty.id + '.' + (at.lap >= 2 ? 'P2' : 'P'), openStory(cty.id + '.' + (at.lap >= 2 ? 'P2' : 'P')) && show);
      if (after > before || first) {
        W.crossed(trail, before, after).forEach(function (x) {      // 街と名所の話は静かに開く（本で読める）
          if (x.type === 'town') {
            openStory(cty.id + '.' + trail.keys[x.i]);
            if (trail.keys.length === 4 && x.i === 3) openStory(cty.id + '.T4');
          } else if (x.type === 'mark') openStory(cty.id + '.N');
        });
        var hps = trail.hps, b0 = L.bossState(hps, before), b1 = L.bossState(hps, after);
        for (i = b0.idx; i <= Math.min(b1.idx, hps.length - 1); i++) {
          var hp = hps[i] * 60, f = i === b0.idx ? b0.left : hp, t = i < b1.idx ? 0 : b1.left, dead = i < b1.idx;
          if (f === t) continue;
          if (show) Q.push({ type: 'dmg', c: cty.id, i: i, hp: hp, from: f, to: t, dead: dead });
          if (dead) {
            if (show) sum.ko.push(cty.bosses[i].name);
            story(cty.id + '.B' + (i + 1), openStory(cty.id + '.B' + (i + 1)) && show);
          }
        }
        // 城のかげの竜まで晴らした: 灯がともり、かけらを受け取り、仲間が加わる
        if (after >= trail.T && !st.cleared[ym]) {
          st.cleared[ym] = A.today();
          var joined = [], mem = 0, lit = lightShard(cty.id), waits = st.wait.slice();
          joinComp(W.compFor(cty, at.lap), joined);
          var own = joined.slice(0, 1);
          if (at.last) waits.forEach(function (w) { mem += resolveWait(w, joined); });       // 竜の国なら、待っていた全員
          else if (waits.length) mem += resolveWait(waits[0], joined);                         // いちばん長く待っていた1人
          var eNew = openStory(cty.id + '.E', { w: own.length ? own : joined.slice(0, 1) });
          if (show) {
            Q.push({ type: 'clear', c: cty.id, ym: ym, lit: lit });
            story(cty.id + '.E', eNew);
            if (joined.length) Q.push({ type: 'join', ids: joined });
            if (mem) Q.push({ type: 'memory', n: mem });
            sum.clear = cty.name; sum.joins = sum.joins.concat(joined);
          }
          if (!at.last) story(cty.id + '.L', openStory(cty.id + '.L') && show);
        }
        // おかわり（目標をこえた分）が、足りなかった分に届いたら、待っていた仲間が合流
        if (after > trail.T && st.wait.length) {
          var used = st.okawari[ym] || 0, extra = after - trail.T, j2 = [], mem2 = 0, wl = st.wait.slice();
          for (i = 0; i < wl.length; i++) {
            if (extra - used < wl[i].short) break;
            used += wl[i].short; mem2 += resolveWait(wl[i], j2);
          }
          st.okawari[ym] = used;
          if (j2.length && show) { Q.push({ type: 'join', ids: j2, late: true }); if (mem2) Q.push({ type: 'memory', n: mem2 }); sum.joins = sum.joins.concat(j2); }
        }
      }
      // 月じまい（月が替わってから最初に開いたとき）
      if (!isCur && !st.closed[ym] && !opt.quiet) {
        st.closed[ym] = true;
        if (!st.cleared[ym]) {
          var cid = W.compFor(cty, at.lap);
          if (cid && !st.party[cid] && !st.wait.some(function (w) { return w.comp === cid; })) {
            st.wait.push({ c: cty.id, comp: cid, ym: ym, short: Math.max(1, trail.T - after) });
          } else cid = null;
          if (!st.shards[cty.id]) st.shards[cty.id] = { lit: false };
          story(cty.id + '.E_miss', openStory(cty.id + '.E_miss', { w: cid ? [cid] : [] }) && show);
          if (!at.last) story(cty.id + '.L', openStory(cty.id + '.L') && show);
        }
        if (show && !st.recap[ym] && st.sums[ym]) { st.recap[ym] = true; Q.push({ type: 'recap', ym: ym }); }
        if (at.last) story('END', openStory('END') && show);          // 12か月めが終わったら、届いていなくても
      }
    }
    st.hw.lv = Math.max(lvBefore, p.lvReal);
    st.hw.pet = Math.max(petBefore, L.petIdx(p.t.min));
    if (loud && st.hw.lv > lvBefore) {
      Q.push({ type: 'level', from: lvBefore, to: st.hw.lv, job: L.jobIdx(st.hw.lv) }); sum.lv = [lvBefore, st.hw.lv];
      if (L.jobIdx(st.hw.lv) > L.jobIdx(lvBefore)) { Q.push({ type: 'job', from: L.jobIdx(lvBefore), job: L.jobIdx(st.hw.lv) }); sum.job = L.jobIdx(st.hw.lv); }
    }
    if (loud && st.hw.pet > petBefore) { Q.push({ type: 'pet', from: petBefore, to: st.hw.pet }); sum.pet = st.hw.pet; }
    if (loud) {
      var rate = A.rate().rate, otGain = 0;
      [seen.ym, cur].filter(function (y, k, a) { return y && a.indexOf(y) === k && y >= st.startYm && y <= cur; }).forEach(function (y) {
        var a = y === cur ? ot : (L.otMin(st.sums[y], set.otScope) || 0), b = y === seen.ym ? (seen.ot || 0) : 0;
        if (a > b) otGain += a - b;
      });
      if (rate && otGain > 0) { var yen = L.roundYen(otGain / 60 * rate); Q.push({ type: 'coin', yen: yen, min: otGain }); sum.yen = yen; }
    }
    var po = A.potions();
    if (loud && po && seen.pb === po.from && seen.po != null && po.used > seen.po) {
      Q.push({ type: 'potion', n: po.used - seen.po, left: po.left }); sum.potion = po.used - seen.po;
    }
    var titles = A.awardTitles();
    if (loud) titles.forEach(function (t) { Q.push({ type: 'title', id: t.id }); sum.titles.push(t.name); });
    var ns = { ym: cur, tot: Math.max(p.t.min, seen.tot || 0), md: seen.ym === cur ? Math.max(seen.md || 0, md) : md,
      ot: seen.ym === cur ? Math.max(seen.ot || 0, ot) : ot };
    if (po) { ns.pb = po.from; ns.po = seen.pb === po.from && seen.po != null ? Math.max(seen.po, po.used) : po.used; }
    st.seen = ns;
    if (first) {
      var bs = L.bossState(A.trailFor(cur).hps, md);
      Q = [{ type: 'start', c: A.at(cur).c.id, min: p.t.min, beaten: bs.defeated, stories: opened.length }];
    } else if (Q.length) {
      sum.stories = opened.length;
      var only = Q.every(function (q) { return q.type === 'recap'; });
      if (!only) Q.push({ type: 'sum', sum: sum });
    }
    if (JSON.stringify(st) !== snap) A.saveState();
    A.renderAll();
    if (Q.length) A.playScenes(Q);
  };
  // 地図をひらいたとき: まだ知らせていない街を知らせる（3つまでは1つずつ、残りはまとめて）
  A.mapNews = function () {
    var st = S.st, cur = A.curYm();
    if (S.ro || !A.worldOk() || !st.seen || S.boot !== 'ready') return [];
    var trail = A.trailFor(cur), c = S.comp[cur], n = W.townsReached(trail, c ? c.done130 : 0), was = st.mapSeen[cur] || 0;
    if (n <= was) return [];
    st.mapSeen[cur] = n; A.saveState();
    var at = A.at(cur), names = W.townNames(at.c, trail.towns.length), Q = [];
    for (var i = was; i < n; i++) {
      if (i - was < 3) Q.push({ type: 'town', c: at.c.id, i: i, name: names[i], key: at.c.id + '.' + trail.keys[i], cap: i === trail.towns.length - 1 });
    }
    if (n - was > 3) Q.push({ type: 'towns', names: names.slice(was + 3, n) });
    return Q;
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

  /* ---------- カレンダーへ書き戻す（自分の予定だけ・通知なし・説明欄はさわらない） ---------- */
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
      } else if (op.type === 'delete') {             // このアプリで足した予定だけ（くり返しでないもの）
        var dv = m.events[key];
        if (dv && !dv.rid && ed.added) await mcp.callTool(SERVER, 'delete_event', { calendarId: CAL_ID, eventId: key, notificationLevel: 'NONE' });
        else if (dv) throw { code: 'not_allowed' };
        delete m.events[key]; delete m.edits[key];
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
      if (it.allDay || it.orphan || it.carry || it.status !== 'work') return;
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
  // このアプリで足した予定を消す（カレンダーからも）
  A.actRemoveAdded = function (date, key) {
    var x = ctx(date, key); if (!x) return;
    var ed = x.m.edits[key], ev = x.m.events[key];
    if (!ed || !ed.added) return;
    if (!ev) { delete x.m.edits[key]; A.saveMonth(x.ym); A.afterEdit(x.ym); return; }
    if (ev.rid) return;
    ed.op = { type: 'delete' }; ed.sync = 'pend';
    A.saveMonth(x.ym); queue(x.ym, key); A.renderAll();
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

  /* ---------- 音 ---------- */
  // 今かける曲: 演出 > ひらいている画面 > タブ > 今月の国
  A.tune = function () {
    if (!A.worldOk() || !S.st) return null;
    if (S.fx && S.fx.tune) return S.fx.tune;
    var m = S.modals[S.modals.length - 1];
    if (m && m.type === 'recap') return 'recap';
    if (m && (m.type === 'world')) return 'world';
    if (m && (m.type === 'story' || m.type === 'book')) return 'book';
    if (S.tab === 'chest') return 'chest';
    if (S.tab === 'book') return 'book';
    var at = A.at(A.curYm());
    if (S.tab === 'map' && at.lap >= 2) return 'night';
    return at.c ? at.c.tune : null;
  };
  A.syncTune = function () { if (SND.play) SND.play(S.st && S.st.settings.bgm ? A.tune() : null); };

  /* ---------- 起動 ---------- */
  A.boot = async function () {
    PX.calc();
    A.renderAll();
    var dataP = A.loadData();
    var c = root.claude;
    if (!c || typeof c.use !== 'function') { await dataP; S.boot = 'nohost'; S.ro = true; S.st = defaultState(); A.renderAll(); return; }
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
    await dataP;
    SND.want(S.st.settings.sfx, S.st.settings.bgm);
    S.now = L.msToWall(Date.now());
    S.boot = 'ready';
    A.recomputeAll();
    A.renderAll();
    if (fresh) A.saveState();
    await A.syncOpen();
    A.settle();
    S.lastSync = Date.now();
  };
  A.reloadData = async function () {
    A.renderBanner();
    await A.loadData();
    if (S.boot === 'ready') { A.recomputeAll(); A.settle(); } else A.renderAll();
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
    if (!S.modals.length && !S.fx) A.settle(); else A.renderAll();
  };
  setInterval(function () {
    var w = L.msToWall(Date.now());
    if (w === S.now || S.boot !== 'ready') return;
    S.now = w;
    if (document.hidden || S.modals.length || S.fx || !S.st) return;
    A.recomputeAll(); A.settle();
  }, 30000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) A.refresh(false); });
})(window);
