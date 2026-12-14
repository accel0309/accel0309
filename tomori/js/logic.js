/* 本体の計算（画面を持たない）。仕様 01 の C章（種類の判定）・D章（時間の計算）。
   日付・曜日はすべて日本時間で決める。時刻は「壁の時刻」YYYY-MM-DDTHH:MM、長さは分で持つ。 */
(function (root) {
  'use strict';
  var T = root.T || (typeof require === 'function' ? require('./time.js') : null);
  var L = {}, pad = T.pad;
  L.pad = pad;

  /* ---------- 日付と時刻 ---------- */
  L.msToWall = T.msToWall; L.isoToWall = T.isoToWall; L.dow = T.dow; L.addDays = T.addDays;
  L.wallToMin = function (w) {
    return Date.UTC(+w.slice(0, 4), +w.slice(5, 7) - 1, +w.slice(8, 10), +(w.slice(11, 13) || 0), +(w.slice(14, 16) || 0)) / 60000;
  };
  L.minToWall = function (m) {
    var d = new Date(m * 60000);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
  };
  L.wallToIso = function (w) { return w.slice(0, 16) + ':00+09:00'; };
  L.daysInMonth = function (ym) { return new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate(); };
  L.lastDay = function (ym) { return ym + '-' + pad(L.daysInMonth(ym)); };
  L.addMonths = function (ym, n) {
    var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n;
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    return y + '-' + pad(m + 1);
  };
  L.monthDiff = function (a, b) { return (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)); };
  L.WD = ['日', '月', '火', '水', '木', '金', '土'];
  L.fmtDate = function (date) { return (+date.slice(5, 7)) + '/' + (+date.slice(8, 10)) + '（' + L.WD[L.dow(date)] + '）'; };
  L.fmtTime = function (w) { return w ? w.slice(11, 16) : ''; };
  // 14:00〜22:00 ／ 17:00〜翌10:00
  L.fmtRange = function (s, e) {
    if (!s || !e) return '終日';
    return L.fmtTime(s) + '〜' + (e.slice(0, 10) > s.slice(0, 10) ? '翌' : '') + L.fmtTime(e);
  };
  // 時間は小数でなく「12時間15分」。0分の時は「12時間」
  L.hm = function (min) { min = Math.max(0, Math.round(min)); return { h: Math.floor(min / 60), m: min % 60 }; };
  L.fmtHM = function (min) { var x = L.hm(min); return x.h + '時間' + (x.m ? x.m + '分' : ''); };
  L.yen = function (n) { return Math.round(n).toLocaleString('ja-JP'); };
  L.roundYen = function (n) { return Math.round(n / 100) * 100; };   // 「約」は100円単位

  /* ---------- C-1 どの予定を使うか ---------- */
  function norm(t) { return String(t == null ? '' : t).replace(/\|/g, '｜').replace(/\(/g, '（').replace(/\)/g, '）').trim(); }
  L.normTitle = norm;
  // 自分の予定＝タイトルが「<名前>｜」で始まる、または「｜」が無い。頭の「（なし）」は外して見る
  L.isMine = function (title, me) {
    var t = norm(title).replace(/^（なし）\s*/, '');
    return t.indexOf(me + '｜') === 0 || t.indexOf('｜') < 0;
  };

  /* ---------- C-3 種類の判定（上から最初に当たった1つ） ---------- */
  L.classify = function (title, me) {
    var t = norm(title), mine = t.replace(/^（なし）\s*/, '').indexOf(me + '｜') === 0;
    if (t.indexOf('（なし）') >= 0) return 'cancel';
    if (t.indexOf('有休') >= 0) return 'leave';
    if (t.indexOf('休み') >= 0) return 'off';
    if (t.indexOf('外部') >= 0 || (mine && t.indexOf('訪問') >= 0)) return 'ext';
    if (t.indexOf('夜勤') >= 0) return 'night';
    if (t.indexOf('出勤') >= 0 || t.indexOf('GH勤務') >= 0 || t.indexOf('同行') >= 0 || mine) return 'gh';
    return 'unknown';
  };
  L.isWork = function (kind) { return kind === 'gh' || kind === 'ext' || kind === 'night'; };
  L.isRest = function (kind) { return kind === 'off' || kind === 'leave'; };
  // 数える枠: 土曜に始まる夜勤だけ 'sat'（夜のクエスト）。ほかの夜勤は gh と同じ
  L.bucket = function (kind, date) { return kind === 'night' ? (L.dow(date) === 6 ? 'sat' : 'gh') : kind; };

  /* ---------- カレンダーの1件 → 控えの形（B-3）。自分の予定でなければ null ---------- */
  L.normEvent = function (raw, me) {
    if (!raw || raw.id == null || raw.status === 'cancelled') return null;
    var et = raw.eventType ? String(raw.eventType).toLowerCase() : 'default';
    if (et !== 'default') return null;                           // 勤務場所・不在などの特別な予定は使わない
    var title = String(raw.summary == null ? '' : raw.summary);
    if (!L.isMine(title, me)) return null;
    var st = raw.start || {}, en = raw.end || {}, ev = {
      id: String(raw.id), recurringEventId: raw.recurringEventId ? String(raw.recurringEventId) : null,
      title: title, colorId: raw.colorId != null && raw.colorId !== '' ? String(raw.colorId) : null,
      allDay: false, start: null, end: null, updated: raw.updated || null
    };
    if (st.date && !st.dateTime) {
      ev.allDay = true; ev.start = String(st.date).slice(0, 10);
      ev.end = en.date ? String(en.date).slice(0, 10) : L.addDays(ev.start, 1);
      if (ev.end <= ev.start) ev.end = L.addDays(ev.start, 1);
    } else {
      var s = st.dateTime && T.isoToWall(st.dateTime), e = en.dateTime && T.isoToWall(en.dateTime);
      if (!s || !e || e <= s) return null;
      ev.start = L.wallToIso(s); ev.end = L.wallToIso(e);
    }
    return ev;
  };
  L.isIgnored = function (ev, ignore) {
    if (!ignore) return false;
    if (ev.recurringEventId) return !!(ignore.series && ignore.series[ev.recurringEventId]);
    return !!(ignore.titles && ignore.titles[norm(ev.title)]);
  };
  // その月の控えに入れる予定: 始まりの日（日本時間）がその月のもの。終日はその月にかかるもの。同じ id は1回
  L.eventsForMonth = function (ym, list, ignore) {
    var first = ym + '-01', next = L.addMonths(ym, 1) + '-01', seen = {}, out = [];
    (list || []).forEach(function (ev) {
      if (!ev || seen[ev.id] || L.isIgnored(ev, ignore)) return;
      if (ev.allDay) { if (!(ev.start < next && ev.end > first)) return; }
      else if (ev.start.slice(0, 7) !== ym) return;
      seen[ev.id] = 1; out.push(ev);
    });
    out.sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : a.id < b.id ? -1 : 1; });
    return out;
  };

  /* ---------- C-4・C-6 予定とアプリの記録（edits）を合わせて、その月の「行」にする ----------
     行: { key, id, date, title, allDay, s, e, kind, calKind, edited, source, write, mismatch, gone, rid } */
  function wallOf(iso) { return iso ? (iso.length <= 10 ? null : T.isoToWall(iso)) : null; }
  L.buildEntries = function (ym, calDoc, edits, me) {
    var out = [], used = {}, first = ym + '-01', last = L.lastDay(ym);
    edits = edits || {};
    function fromEdit(en, ed) {
      var a = ed.actual || {};
      en.edited = true; en.kind = a.kind || en.kind; en.source = ed.source || 'calendar';
      en.write = (ed.write && ed.write.state) || 'none'; en.mismatch = !!ed.mismatch;
      if (a.start && a.end) { en.s = wallOf(a.start); en.e = wallOf(a.end); }
    }
    ((calDoc && calDoc.events) || []).forEach(function (ev) {
      var calKind = L.classify(ev.title, me);
      if (ev.allDay) {
        for (var d = ev.start < first ? first : ev.start; d < ev.end && d <= last; d = L.addDays(d, 1)) {
          var k = ev.id + '@' + d, en = { key: k, id: ev.id, date: d, title: ev.title, allDay: true, s: null, e: null,
            kind: calKind, calKind: calKind, edited: false, source: 'calendar', write: 'none', mismatch: false, gone: false, rid: ev.recurringEventId, colorId: ev.colorId };
          if (edits[k]) { fromEdit(en, edits[k]); used[k] = 1; }
          out.push(en);
        }
        return;
      }
      var s = wallOf(ev.start), e = wallOf(ev.end), en2 = { key: ev.id, id: ev.id, date: s.slice(0, 10), title: ev.title, allDay: false, s: s, e: e,
        kind: calKind, calKind: calKind, edited: false, source: 'calendar', write: 'none', mismatch: false, gone: false, rid: ev.recurringEventId, colorId: ev.colorId };
      if (edits[ev.id]) { fromEdit(en2, edits[ev.id]); used[ev.id] = 1; }
      out.push(en2);
    });
    // カレンダーに無い記録: まだ書けていない「足した予定」は数える。それ以外は「カレンダーから消えました」（数えない）
    Object.keys(edits).forEach(function (k) {
      if (used[k]) return;
      var ed = edits[k], a = ed.actual || {}, o = ed.original || {}, st = (ed.write && ed.write.state) || 'none';
      var waiting = ed.source === 'added' && (st === 'pending' || st === 'failed');
      var s = wallOf(a.start || o.start), e = wallOf(a.end || o.end);
      out.push({ key: k, id: k, date: ed.date, title: o.title || '', allDay: !s, s: s, e: e, kind: a.kind || 'unknown', calKind: null,
        edited: true, source: ed.source || 'calendar', write: st, mismatch: false, gone: !waiting, rid: null, colorId: o.colorId || null });
    });
    out.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
      return (a.s || '') < (b.s || '') ? -1 : (a.s || '') > (b.s || '') ? 1 : a.key < b.key ? -1 : 1;
    });
    return out;
  };

  /* ---------- C-5 「？ 確かめて」 ----------
     アプリで変えていない勤務が、終日の休み・有休のある日に残っている／時間のある休み・有休と重なる → その勤務は「？」
     種類が分からない予定（unknown）→ 「？」 */
  function overlap(a, b) { return a.s < b.e && b.s < a.e; }
  L.flagDay = function (list) {
    var restAll = list.some(function (x) { return x.allDay && !x.gone && L.isRest(x.kind); });
    var restTimed = list.filter(function (x) { return !x.allDay && !x.gone && L.isRest(x.kind) && x.s && x.e; });
    list.forEach(function (x) {
      x.q = null;
      if (x.gone) return;
      if (x.kind === 'unknown') { x.q = 'unknown'; return; }
      if (x.edited || x.allDay || !L.isWork(x.kind)) return;
      if (restAll || restTimed.some(function (r) { return overlap(r, x); })) x.q = 'rest';
    });
    return list;
  };

  /* ---------- D-1・D-2・D-3 1日の計算 ---------- */
  function unionLen(iv) {
    if (!iv.length) return 0;
    iv = iv.slice().sort(function (a, b) { return a[0] - b[0]; });
    var len = 0, s = iv[0][0], e = iv[0][1];
    for (var i = 1; i < iv.length; i++) {
      if (iv[i][0] <= e) e = Math.max(e, iv[i][1]);
      else { len += e - s; s = iv[i][0]; e = iv[i][1]; }
    }
    return len + e - s;
  }
  // list: その日の行（flagDay 済み）。nowW: 今の壁の時刻
  L.dayCalc = function (date, list, settings, nowW) {
    var now = L.wallToMin(nowW), gh = [], ghDone = [], ext = [], extDone = [], ghLeft = 0;
    var r = { date: date, frameMin: 0, doneMin: 0, ghMin: 0, extMin: 0, extDoneMin: 0, brk: 0, brkDone: false,
      satMin: 0, satDoneMin: 0, satCount: 0, satDoneCount: 0, work: false, workDone: false, leave: false, q: 0, fail: 0, mismatch: 0, gone: 0 };
    list.forEach(function (x) {
      if (x.gone) { r.gone++; return; }
      if (x.q) r.q++;
      if (x.write === 'failed' || x.write === 'pending') r.fail++;
      if (x.mismatch) r.mismatch++;
      if (x.kind === 'leave') r.leave = true;
      if (x.q || x.allDay || !x.s || !x.e) return;
      var kind = x.kind;
      if (kind === 'leave') { if (settings.leaveHours !== 'planned') return; kind = 'gh'; }   // D-3: 元の予定の時間ぶん gh に入れる
      else if (!L.isWork(kind)) return;
      else r.work = true;
      var b = L.bucket(kind, date), iv = [L.wallToMin(x.s), L.wallToMin(x.e)], done = iv[1] <= now;
      x.done = done; x.bucket = b; x.min = iv[1] - iv[0];
      if (done && x.kind !== 'leave') r.workDone = true;
      if (b === 'sat') { r.satMin += x.min; r.satCount++; if (done) { r.satDoneMin += x.min; r.satDoneCount++; } }
      else if (b === 'gh') { gh.push(iv); if (done) ghDone.push(iv); else ghLeft++; }
      else { ext.push(iv); if (done) extDone.push(iv); }
    });
    var g = unionLen(gh), all = unionLen(gh.concat(ext)), gd = unionLen(ghDone), alld = unionLen(ghDone.concat(extDone));
    r.brk = settings.breakRule !== 'none' && g >= 480 ? 60 : 0;      // D-2: その日の gh 合計が8時間以上で1時間
    r.brkDone = r.brk > 0 && gh.length > 0 && ghLeft === 0;          // 引くのは、その日の gh の最後の1本が済みになった時
    r.ghMin = g - r.brk; r.extMin = all - g; r.extDoneMin = alld - gd;
    r.frameMin = all - r.brk;
    r.doneMin = alld - (r.brkDone ? r.brk : 0);
    return r;
  };

  /* ---------- D-4・D-5・D-10 月の数字 ---------- */
  L.computeMonth = function (ym, calDoc, edits, settings, me, nowW) {
    var entries = L.buildEntries(ym, calDoc, edits, me), byDate = {}, days = {};
    entries.forEach(function (x) { (byDate[x.date] || (byDate[x.date] = [])).push(x); });
    var m = { ym: ym, entries: entries, days: days, dates: Object.keys(byDate).sort(),
      doneMin: 0, planMin: 0, extDoneMin: 0, satDoneMin: 0, satDoneCount: 0, satMin: 0, satCount: 0,
      workdays: 0, workdaysWithLeave: 0, leaveDates: [], qDates: [], failCount: 0, mismatchCount: 0, goneCount: 0 };
    m.dates.forEach(function (d) {
      var list = L.flagDay(byDate[d]), r = L.dayCalc(d, list, settings, nowW);
      r.list = list; days[d] = r;
      m.doneMin += r.doneMin; m.planMin += r.frameMin; m.extDoneMin += r.extDoneMin;
      m.satDoneMin += r.satDoneMin; m.satDoneCount += r.satDoneCount; m.satMin += r.satMin; m.satCount += r.satCount;
      if (r.workDone) m.workdays++;
      if (r.workDone || (r.leave && d <= nowW.slice(0, 10))) m.workdaysWithLeave++;      // 有休の日も入れる数え方（D-10）
      if (r.leave) m.leaveDates.push(d);
      if (r.q) m.qDates.push(d);
      m.failCount += r.fail; m.mismatchCount += r.mismatch; m.goneCount += r.gone;
    });
    return m;
  };
  // ホームの3つの数字。target は時間
  L.monthNumbers = function (m, target) {
    var T60 = Math.round(target * 60), done = m ? m.doneMin : 0, plan = m ? m.planMin : 0;
    return { doneMin: done, planMin: plan, targetMin: T60, remainMin: Math.max(0, T60 - done),
      shortMin: Math.max(0, T60 - plan), reach: plan >= T60, overMin: Math.max(0, done - T60) };
  };
  // 次のクエスト（いま最中ならそれ）。months: 月の計算の並び
  L.nextQuest = function (months, nowW) {
    var best = null;
    months.forEach(function (m) {
      if (!m) return;
      m.entries.forEach(function (x) {
        if (x.gone || x.q || x.allDay || !L.isWork(x.kind) || !x.e || x.e <= nowW) return;
        if (!best || x.s < best.s) best = x;
      });
    });
    return best ? { key: best.key, date: best.date, s: best.s, e: best.e, title: best.title, kind: best.kind, now: best.s <= nowW } : null;
  };

  /* ---------- D-6 経験値・レベル・職業・ペット ---------- */
  L.xpMin = function (comps, startedMonth, curYm) {
    var sum = 0;
    Object.keys(comps || {}).forEach(function (ym) { if (ym >= startedMonth && ym <= curYm && comps[ym]) sum += comps[ym].doneMin; });
    return sum;
  };
  L.levelOf = function (xpMin) { return 1 + Math.floor(xpMin / 300); };
  L.toNextLevel = function (xpMin) { return 300 - (xpMin % 300); };
  L.JOBS = [
    { id: 'minarai', lv: 1, name: '見習い' }, { id: 'senshi', lv: 26, name: '戦士' }, { id: 'kenshi', lv: 78, name: '剣士' },
    { id: 'kishi', lv: 156, name: '騎士' }, { id: 'seikishi', lv: 234, name: '聖騎士' }, { id: 'yusha', lv: 312, name: '勇者' }
  ];
  L.jobIdx = function (lv) { var k = 0; L.JOBS.forEach(function (j, i) { if (lv >= j.lv) k = i; }); return k; };
  L.PETS = [
    { h: 0, form: 'たまご', name: 'コロン' }, { h: 50, form: 'ちびドラ', name: 'ピコ' }, { h: 200, form: '子ドラ', name: 'ピコル' },
    { h: 500, form: '若ドラ', name: 'ピコラス' }, { h: 1000, form: '成竜', name: 'ピコラード' }
  ];
  L.petIdx = function (xpMin) { var k = 0; L.PETS.forEach(function (p, i) { if (xpMin >= p.h * 60) k = i; }); return k; };

  /* ---------- D-7 ボス（配り方はボスの章 3） ---------- */
  L.BOSS_RATIO = [10, 15, 20, 25, 30, 30];
  // 目標 T 時間を0.5時間きざみで6体に配る。切り捨て → 端数の大きい順（同じなら後ろ）に0.5ずつ → 最低0.5
  L.bossHp = function (target, ratio) {
    ratio = ratio && ratio.length === 6 ? ratio : L.BOSS_RATIO;
    var A = ratio.reduce(function (a, b) { return a + b; }, 0), U = Math.round(target * 2), u = [], frac = [], i, sum = 0;
    for (i = 0; i < 6; i++) { var x = U * ratio[i] / A; u[i] = Math.floor(x + 1e-9); frac[i] = x - u[i]; sum += u[i]; }
    var order = [0, 1, 2, 3, 4, 5].sort(function (a, b) { return Math.abs(frac[b] - frac[a]) > 1e-9 ? frac[b] - frac[a] : b - a; });
    for (i = 0; sum < U; i = (i + 1) % 6) { u[order[i]]++; sum++; }
    for (i = 0; i < 6; i++) if (u[i] < 1) {                           // 最低1つ。いちばん多いボスから1つもらう
      var big = 0; for (var j = 1; j < 6; j++) if (u[j] >= u[big]) big = j;
      if (u[big] > 1) { u[big]--; u[i]++; }
    }
    return u.map(function (n) { return n / 2; });
  };
  L.bossPoints = function (hps) { var acc = 0; return hps.map(function (h) { acc += h; return acc; }); };
  // のこりHP（分）と、今戦っているボス（地点がまだ済みを超えている最初の1体）。全部倒したら cur=6
  L.bossState = function (hps, doneMin) {
    var acc = 0, left = [], cur = 6;
    hps.forEach(function (h, i) {
      var from = acc * 60; acc += h; var to = acc * 60;
      left[i] = Math.round(Math.max(0, Math.min(to - from, to - doneMin)));
      if (cur === 6 && to > doneMin + 1e-9) cur = i;
    });
    return { left: left, cur: cur, dead: cur, overMin: Math.max(0, Math.round(doneMin - acc * 60)) };
  };

  /* ---------- D-8 ゴールド（残業の見込み） ---------- */
  L.otMin = function (m, settings) {
    if (!m) return 0;
    var ot = m.satDoneMin;
    if (settings.overtimeScope === 'satNightPlusOver') ot += Math.max(0, m.doneMin - Math.round(settings.targetHours * 60));
    return ot;
  };
  L.goldYen = function (otMin, rate) { return rate ? L.roundYen(otMin / 60 * rate) : null; };

  /* ---------- D-9 回復ポーション（有給の残り） ---------- */
  // leaveDates: 有休のあった日（全部の月）。cutoff の次の日から today までを数える。同じ日は1日
  L.potionLeft = function (leaveRemain, cutoff, leaveDates, today) {
    if (leaveRemain == null || !cutoff) return null;
    var seen = {}, n = 0;
    (leaveDates || []).forEach(function (d) { if (d > cutoff && d <= today && !seen[d]) { seen[d] = 1; n++; } });
    return { left: leaveRemain - n, used: n, days: Object.keys(seen).sort() };
  };

  /* ---------- 骨組み3章 週（街の数）。日曜はじまり。最初・最後の週が2日以下ならとなりにまとめる ---------- */
  L.weeks = function (ym) {
    var n = L.daysInMonth(ym), len = 7 - L.dow(ym + '-01'), segs = [], d = 1;
    while (d <= n) { var to = Math.min(n, d + len - 1); segs.push([d, to]); d = to + 1; len = 7; }
    if (segs.length > 1 && segs[0][1] - segs[0][0] + 1 <= 2) { segs[1][0] = segs[0][0]; segs.shift(); }
    var last = segs[segs.length - 1];
    if (segs.length > 1 && last[1] - last[0] + 1 <= 2) { segs[segs.length - 2][1] = last[1]; segs.pop(); }
    return segs.map(function (s) { return { from: s[0], to: s[1], days: s[1] - s[0] + 1 }; });
  };

  /* ---------- E-2 カレンダーに書く中身 ---------- */
  L.workTitle = function (kind, me) { return kind === 'ext' ? me + '｜外部訪問' : kind === 'night' ? '夜勤' : '出勤'; };
  L.WORK_COLOR = { gh: '10', night: '10', ext: '2' };
  L.REST_COLOR = '8';
  /* ed: アプリの記録の1件、ev: カレンダーの今の予定（これから作る時は null）。
     戻り値 { title, colorId, s, e }（カレンダーをこうしたい）。書かない時は null（終日の予定など） */
  L.wantFor = function (ed, ev, me) {
    var o = ed.original || {}, a = ed.actual || {};
    if (o.allDay) return null;
    var os = wallOf(o.start), oe = wallOf(o.end);
    if (ed.restore) return { title: o.title, colorId: o.colorId || null, s: os, e: oe };            // 予定に戻す
    if (ed.source === 'added' && !ev) return { title: L.workTitle(a.kind, me), colorId: L.WORK_COLOR[a.kind] || '10', s: wallOf(a.start), e: wallOf(a.end) };
    if (L.isRest(a.kind)) return { title: a.kind === 'off' ? '休み' : '有休', colorId: L.REST_COLOR, s: os, e: oe };   // 時刻は元の予定のまま
    if (!L.isWork(a.kind)) return null;
    var ok = L.classify(o.title, me), s = wallOf(a.start) || os, e = wallOf(a.end) || oe;
    if (ok === 'unknown' || ok === a.kind) return { title: o.title, colorId: o.colorId || null, s: s, e: e };   // 時刻だけ。タイトル・色はそのまま
    return { title: L.workTitle(a.kind, me), colorId: L.WORK_COLOR[a.kind], s: s, e: e };                       // 休み → 勤務
  };
  L.sameAsCal = function (want, ev) {
    return want.title === ev.title && L.wallToIso(want.s) === ev.start && L.wallToIso(want.e) === ev.end && (want.colorId || null) === (ev.colorId || null);
  };

  /* ---------- C-6 読み直した予定と、アプリの記録を結び付ける ----------
     ・消えた予定は、同じ日・同じ種類で、始まりが元の時刻に一番近い予定に結び付け直す
     ・カレンダー側が、アプリが最後に書いた中身と違っていたら mismatch（「カレンダーと違うで」）
     edits を書き換えたら true */
  L.reconcile = function (ym, events, edits, me) {
    var byId = {}, changed = false;
    events.forEach(function (ev) { byId[ev.id] = ev; });
    Object.keys(edits).forEach(function (k) {
      var ed = edits[k], st = (ed.write && ed.write.state) || 'none', ev = byId[k];
      if (k.indexOf('@') >= 0) return;
      if (!ev) {
        if (ed.source === 'added' && !ed.calendarAfterWrite) return;                // まだカレンダーに作っていない
        var base = ed.calendarAfterWrite || ed.original || {};
        if (!base.start || base.start.length <= 10) return;
        var want = L.classify(base.title, me), t0 = L.wallToMin(wallOf(base.start)), best = null, gap = Infinity;
        events.forEach(function (c) {
          if (c.allDay || edits[c.id] || c.start.slice(0, 10) !== ed.date || L.classify(c.title, me) !== want) return;
          var g = Math.abs(L.wallToMin(wallOf(c.start)) - t0);
          if (g < gap) { gap = g; best = c; }
        });
        if (!best) return;
        delete edits[k]; edits[best.id] = ed; ev = best; changed = true;
      }
      if (st === 'pending' || st === 'failed') return;
      var b = ed.calendarAfterWrite || ed.original;
      if (!b || !b.start || b.start.length <= 10) return;
      var mm = ev.title !== b.title || ev.start !== b.start || ev.end !== b.end;
      if (!!ed.mismatch !== mm) { ed.mismatch = mm; changed = true; }
    });
    return changed;
  };

  /* ---------- F 給料明細（宝箱） ---------- */
  // 言い換え表（称号・明細の章 4）。元の名前は 空白・「・」・「非課税」を外した形で当てる。表に無ければ元の名前だけ
  var PAY_WORDS = {
    '基本給': '報酬の金貨', '処遇改善手当': '支援の加護', '普通残業': '夜の戦利品', '役職手当': '隊長の勲章', '食事手当': '兵糧代', '通勤手当': '旅の路銀',
    '健康保険': '治療院の会費', '厚生年金': '長旅の積み立て', '雇用保険': 'ギルドの備え', '子ども子育て支援金': '若き芽の支援金', '所得税': '王国の税', '住民税': '町の税',
    '差引支給額': '持ち帰りの金貨', '出勤日数': 'クエストの日数', '有給残日数': '回復ポーションの残り',
    '支給合計': '宝の合計', '控除合計': '納めた分の合計', '課税合計': '税のかかる宝', '休日出勤手当': '休日の特別クエスト', '深夜手当': '月夜の手当', '賞与': '特別な宝箱',
    '年末調整': '年の終わりの精算', '介護保険': '長寿の会の会費', '欠勤控除': 'お休みの差し引き', '有給取得日数': '使ったポーション', '締日': '冒険の区切り', '支給日': '宝箱の届く日'
  };
  L.payKey = function (name) { return String(name == null ? '' : name).replace(/[\s　・･·]/g, '').replace(/非課税/g, '').replace(/[（(][^（()）]*[）)]$/, ''); };
  L.payWord = function (name) { var k = L.payKey(name); return Object.prototype.hasOwnProperty.call(PAY_WORDS, k) ? PAY_WORDS[k] : null; };
  L.OT_KEY = '普通残業';
  function numOrNull(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var t = String(v).replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(/[−ー―△▲]/g, '-').replace(/[^\d.\-]/g, '');
    var n = Number(t);
    return /\d/.test(t) && isFinite(n) ? n : null;
  }
  L.num = numOrNull;
  function ymdOrNull(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && +v.slice(5, 7) >= 1 && +v.slice(5, 7) <= 12 && +v.slice(8, 10) >= 1 && +v.slice(8, 10) <= L.daysInMonth(v.slice(0, 7)) ? v : null; }
  function ymOrNull(v) { return typeof v === 'string' && /^\d{4}-\d{2}/.test(v) && +v.slice(5, 7) >= 1 && +v.slice(5, 7) <= 12 ? v.slice(0, 7) : null; }
  function slipRows(a) {
    return (Array.isArray(a) ? a : []).map(function (x) { return { name: String((x && x.name) == null ? '' : x.name).trim().slice(0, 30), amount: numOrNull(x && x.amount) }; })
      .filter(function (x) { return x.name || x.amount != null; }).slice(0, 40);
  }
  // 読み取り結果・入力した形を、B-6 の形にそろえる（読めない欄は null のまま）
  L.slipNorm = function (d) {
    d = d && typeof d === 'object' ? d : {};
    return { payMonth: ymOrNull(d.payMonth), payDate: ymdOrNull(d.payDate), cutoff: ymdOrNull(d.cutoff), workdays: numOrNull(d.workdays), leaveRemain: numOrNull(d.leaveRemain),
      pay: slipRows(d.pay), deduct: slipRows(d.deduct), payTotal: numOrNull(d.payTotal), deductTotal: numOrNull(d.deductTotal), net: numOrNull(d.net) };
  };
  // 2回に分けて読んだ時に合わせる（同じ名前・同じ金額の行は1回）
  L.slipMerge = function (a, b) {
    var out = {}, k;
    ['payMonth', 'payDate', 'cutoff', 'workdays', 'leaveRemain', 'payTotal', 'deductTotal', 'net'].forEach(function (f) { out[f] = a[f] != null ? a[f] : b[f]; });
    ['pay', 'deduct'].forEach(function (g) {
      var seen = {}; out[g] = [];
      a[g].concat(b[g]).forEach(function (x) { k = L.payKey(x.name) + '/' + x.amount; if (!seen[k]) { seen[k] = 1; out[g].push(x); } });
    });
    return out;
  };
  L.slipWorkMonth = function (payMonth, cutoff) { return cutoff ? cutoff.slice(0, 7) : L.addMonths(payMonth, -1); };     // 対象月＝締日の月。無ければ前の月
  L.slipCutoff = function (payMonth, cutoff) { return cutoff || L.lastDay(L.addMonths(payMonth, -1)); };
  function sumRows(a) { var t = 0; (a || []).forEach(function (x) { t += x.amount || 0; }); return t; }
  L.sumRows = sumRows;
  // F-3 足し算のチェック。合わない行だけ返す（diff＝足し算 − 明細の数字）
  L.slipSums = function (s) {
    var bad = [], p = sumRows(s.pay), d = sumRows(s.deduct);
    if (s.payTotal != null && p !== s.payTotal) bad.push({ what: 'pay', label: '支給の合計', calc: p, slip: s.payTotal, diff: p - s.payTotal });
    if (s.deductTotal != null && d !== s.deductTotal) bad.push({ what: 'deduct', label: '控除の合計', calc: d, slip: s.deductTotal, diff: d - s.deductTotal });
    var pt = s.payTotal != null ? s.payTotal : p, dt = s.deductTotal != null ? s.deductTotal : d;
    if (s.net != null && pt - dt !== s.net) bad.push({ what: 'net', label: '差引支給額', calc: pt - dt, slip: s.net, diff: pt - dt - s.net });
    return bad;
  };
  // 保存する形（B-6）。空の合計は足し算で埋める
  L.slipDoc = function (s, photos, savedAt, readBy) {
    var rows = function (a) { return a.filter(function (x) { return x.name && x.amount != null; }).map(function (x) { return { name: x.name, amount: x.amount }; }); };
    var pay = rows(s.pay), ded = rows(s.deduct), pt = s.payTotal != null ? s.payTotal : sumRows(pay), dt = s.deductTotal != null ? s.deductTotal : sumRows(ded);
    return { payMonth: s.payMonth, workMonth: L.slipWorkMonth(s.payMonth, s.cutoff), payDate: s.payDate || null, cutoff: L.slipCutoff(s.payMonth, s.cutoff),
      workdays: s.workdays, leaveRemain: s.leaveRemain, pay: pay, deduct: ded, payTotal: pt, deductTotal: dt, net: s.net != null ? s.net : pt - dt,
      photos: (photos || []).slice(0, 2), savedAt: savedAt, readBy: readBy || 'ai' };
  };
  L.slipOt = function (s) { var t = null; (s.pay || []).forEach(function (x) { if (L.payKey(x.name) === L.OT_KEY && x.amount != null) t = (t || 0) + x.amount; }); return t; };

  // F-4-1 出勤日数。m＝対象月の計算（無ければ null）、rule＝settings.workdayRule
  L.checkWorkdays = function (slipDays, m, rule) {
    if (slipDays == null) return { state: 'none', why: 'noslip' };
    if (!m) return { state: 'none', why: 'norecord' };
    var a = m.workdays, b = m.workdaysWithLeave, out = { slip: slipDays, without: a, withLeave: b, learn: null };
    if (rule === 'withLeave' || rule === 'withoutLeave') { out.mine = rule === 'withLeave' ? b : a; out.state = out.mine === slipDays ? 'ok' : 'ng'; return out; }
    if (a === slipDays) { out.mine = a; out.state = 'ok'; if (b !== slipDays) out.learn = 'withoutLeave'; return out; }
    if (b === slipDays) { out.mine = b; out.state = 'ok'; out.learn = 'withLeave'; return out; }
    out.mine = a; out.state = 'ng'; out.both = a !== b;
    return out;
  };
  // F-4-2 前の給与の月との差。変わった項目（増えた・減った・無くなった・新しい）と手取りの差
  L.slipDiff = function (cur, prev) {
    if (!prev) return null;
    var items = [];
    [['pay', '支給'], ['deduct', '控除']].forEach(function (g) {
      var was = {}, order = [];
      (prev[g[0]] || []).forEach(function (x) { var k = L.payKey(x.name); if (was[k] == null) order.push(k); was[k] = { name: x.name, a: (was[k] ? was[k].a : 0) + (x.amount || 0) }; });
      var now = {}, order2 = [];
      (cur[g[0]] || []).forEach(function (x) { var k = L.payKey(x.name); if (now[k] == null) order2.push(k); now[k] = { name: x.name, a: (now[k] ? now[k].a : 0) + (x.amount || 0) }; });
      order2.forEach(function (k) { var b = was[k] ? was[k].a : 0; if (now[k].a !== b) items.push({ group: g[0], name: now[k].name, diff: now[k].a - b, isNew: !was[k] }); });
      order.forEach(function (k) { if (!now[k] && was[k].a) items.push({ group: g[0], name: was[k].name, diff: -was[k].a, gone: true }); });
    });
    return { net: (cur.net || 0) - (prev.net || 0), items: items };
  };
  // F-5 残業単価。list＝[{ym(対象月), amount(普通残業), otMin(残業時間・分), confirmed, skip}]。確認済みの月の単価の平均
  L.rateOf = function (list, exceptYm) {
    var each = {}, sum = 0, n = 0;
    (list || []).forEach(function (x) {
      if (x.ym === exceptYm || !x.confirmed || x.skip || !(x.amount > 0) || !(x.otMin > 0)) return;
      each[x.ym] = x.amount / (x.otMin / 60); sum += each[x.ym]; n++;
    });
    return { rate: n ? sum / n : null, n: n, each: each };
  };
  // F-4-3 残業のチェック。その月を除いた確認済みの月の平均単価で予測し、1割以上ずれたら知らせる
  L.checkOt = function (ym, list) {
    var me = null;
    (list || []).forEach(function (x) { if (x.ym === ym) me = x; });
    if (!me) return { state: 'none' };
    var amount = me.amount || 0, other = L.rateOf(list, ym), out = { amount: amount, otMin: me.otMin, rate: other.rate, confirmed: !!me.confirmed, skip: !!me.skip };
    if (amount > 0 && !(me.otMin > 0)) { out.state = 'ng'; out.kind = 'nohours'; return out; }       // 単価に使わない
    out.myRate = amount > 0 ? amount / (me.otMin / 60) : null;
    out.outlier = !!(out.myRate && other.rate && Math.abs(out.myRate - other.rate) / other.rate >= 0.3);   // 3割以上外れたら「数え方が合ってないかも」
    if (!other.rate) { out.state = amount > 0 ? (me.confirmed && !me.skip ? 'learn' : 'needconfirm') : 'zero'; return out; }
    out.pred = L.roundYen(me.otMin / 60 * other.rate);
    out.diff = amount - out.pred;
    var base = Math.max(me.otMin / 60 * other.rate, 1);
    if (!amount && !out.pred) out.state = 'zero';
    else if (Math.abs(amount - me.otMin / 60 * other.rate) / base >= 0.1) { out.state = 'ng'; out.kind = 'diff'; out.about = L.roundYen(Math.abs(out.diff)); out.more = out.diff > 0; }
    else out.state = 'ok';
    return out;
  };
  // F-6 もらえる日。基本は対象月の翌月の末日。前の明細で末日が土日の時の支給日（前にずれる・後ろにずれる）が分かれば同じようにする
  L.payDay = function (workMonth, slips) {
    var pm = L.addMonths(workMonth, 1), base = L.lastDay(pm), rule = null, fixed = null, days = {}, n = 0;
    (slips || []).forEach(function (s) {
      if (!s || !s.payDate) return;
      var end = L.lastDay(s.payDate.slice(0, 7)), w = L.dow(end), off = +s.payDate.slice(8, 10) - +end.slice(8, 10);
      n++; days[+s.payDate.slice(8, 10)] = 1;
      if (w === 0 || w === 6) { if (off < 0) rule = 'before'; else if (off === 0 && !rule) rule = 'same'; }
      else if (off < 0) fixed = +s.payDate.slice(8, 10);
    });
    if (fixed && n >= 2 && Object.keys(days).length === 1 && fixed <= L.daysInMonth(pm)) base = pm + '-' + pad(fixed);     // いつも同じ日（月末でない）に出ている
    var w2 = L.dow(base);
    if (w2 === 0 || w2 === 6) {
      if (!rule) return { date: null, text: (+pm.slice(5, 7)) + '月末ごろ' };
      if (rule === 'before') base = L.addDays(base, w2 === 6 ? -1 : -2);
    } else if (!n) return { date: null, text: (+pm.slice(5, 7)) + '月末ごろ' };
    return { date: base, text: (+base.slice(5, 7)) + '月' + (+base.slice(8, 10)) + '日（' + L.WD[L.dow(base)] + '）ごろ' };
  };

  root.L = L;
  if (typeof module !== 'undefined' && module.exports) module.exports = L;
})(typeof window !== 'undefined' ? window : globalThis);
