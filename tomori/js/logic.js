/* 本体の計算（画面を持たない）: 予定の種類・時間の数え方・明細のチェック。日付・曜日はすべて日本時間で決める。 */
(function (root) {
  'use strict';
  var L = {};
  var T = root.T || (typeof require === 'function' ? require('./time.js') : null);
  var pad = T.pad;
  L.pad = pad;

  /* ---------- 日本時間（time.js の道具を使う） ---------- */
  // wall = 'YYYY-MM-DDTHH:MM'（日本時間の時計の読み）
  L.msToWall = T.msToWall;
  L.isoToWall = T.isoToWall;
  L.wallToMin = function (w) {
    return Date.UTC(+w.slice(0, 4), +w.slice(5, 7) - 1, +w.slice(8, 10), +w.slice(11, 13), +w.slice(14, 16)) / 60000;
  };
  L.minToWall = function (m) {
    var d = new Date(m * 60000);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) +
      'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
  };
  L.dow = T.dow;
  L.addDays = T.addDays;
  L.daysInMonth = function (ym) {
    return new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
  };
  L.lastDay = function (ym) { return ym + '-' + pad(L.daysInMonth(ym)); };
  L.addMonths = function (ym, n) {
    var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n;
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    return y + '-' + pad(m + 1);
  };
  L.monthDiff = function (a, b) {
    return (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
  };
  L.WD = ['日', '月', '火', '水', '木', '金', '土'];
  L.fmtDate = function (date) { return (+date.slice(5, 7)) + '/' + (+date.slice(8, 10)) + '（' + L.WD[L.dow(date)] + '）'; };
  L.fmtTime = function (w) { return w ? w.slice(11, 16) : ''; };
  // 例: 14:00〜22:00 / 17:00〜翌10:00
  L.fmtRange = function (s, e) {
    if (!s || !e) return '終日';
    var next = e.slice(0, 10) > s.slice(0, 10);
    return L.fmtTime(s) + '〜' + (next ? '翌' : '') + L.fmtTime(e);
  };
  L.hours = function (min) { return Math.round(min / 6) / 10; };          // 0.1時間きざみ
  L.fmtH = function (min) { var h = L.hours(min); return (h % 1 === 0) ? String(h) : h.toFixed(1); };
  L.yen = function (n) { return Math.round(n).toLocaleString('ja-JP'); };
  L.roundYen = function (n) { return Math.round(n / 100) * 100; };        // 「約」は100円単位

  /* ---------- カレンダーの予定 ---------- */
  var ME = String((root.QCFG && root.QCFG.me) || '名前') + '｜';     // カレンダーで自分の予定を見分ける文字（config.js に書く）
  function normTitle(t) { return String(t == null ? '' : t).replace(/\|/g, '｜'); }
  L.isMine = function (title) {
    var t = normTitle(title);
    return t.indexOf(ME) === 0 || t.indexOf('｜') < 0;
  };
  // コネクタの予定1件 → アプリの形（自分の予定でなければ null）
  L.normEvent = function (raw) {
    if (!raw || raw.status === 'cancelled' || raw.id == null) return null;
    if (raw.eventType && raw.eventType !== 'DEFAULT') return null;
    var title = String(raw.summary == null ? '' : raw.summary);
    if (!L.isMine(title)) return null;
    var ev = { id: String(raw.id), rid: raw.recurringEventId ? String(raw.recurringEventId) : null, title: title,
      color: (raw.colorId != null && raw.colorId !== '') ? String(raw.colorId) : null };
    var st = raw.start || {}, en = raw.end || {};
    if (st.dateTime && en.dateTime) {
      ev.allDay = false; ev.s = L.isoToWall(st.dateTime); ev.e = L.isoToWall(en.dateTime);
      if (!ev.s || !ev.e) return null;
    } else if (st.date && en.date) {
      ev.allDay = true; ev.sd = String(st.date).slice(0, 10); ev.ed = String(en.date).slice(0, 10);
    } else return null;
    return ev;
  };
  // その月の予定だけ残す（時間のある予定は始まった日の月。終日は重なる月すべて）
  L.eventsForMonth = function (ym, list) {
    var first = ym + '-01', nextFirst = L.addMonths(ym, 1) + '-01', out = {};
    list.forEach(function (ev) {
      if (!ev) return;
      if (ev.allDay) { if (ev.sd < nextFirst && ev.ed > first) out[ev.id] = ev; }
      else if (ev.s.slice(0, 7) === ym) out[ev.id] = ev;
    });
    return out;
  };
  // 種類: void（取り消し）/ leave（有休）/ off（休み）/ ext（外部支援）/ sat（土曜夜勤）/ gh / unknown / notmine
  L.classify = function (title, date, titleMap) {
    var t = normTitle(title);
    if (t.indexOf('（なし）') >= 0 || t.indexOf('(なし)') >= 0) return 'void';
    if (t.indexOf('有休') >= 0 || t.indexOf('有給') >= 0) return 'leave';
    if (t.indexOf('休み') >= 0) return 'off';
    var named = t.indexOf(ME) === 0;
    if (t.indexOf('外部') >= 0 || (named && t.indexOf('訪問') >= 0)) return 'ext';
    if (t.indexOf('夜勤') >= 0) return L.dow(date) === 6 ? 'sat' : 'gh';
    if (t.indexOf('出勤') >= 0 || t.indexOf('GH勤務') >= 0 || t.indexOf('同行') >= 0 || named) return 'gh';
    var m = titleMap && Object.prototype.hasOwnProperty.call(titleMap, title) ? titleMap[title] : null;
    if (m === 'gh' || m === 'ext') return m;
    if (m === 'none') return 'notmine';
    return 'unknown';
  };
  L.resolveKind = function (k, date) {
    if (k === 'night') return L.dow(date) === 6 ? 'sat' : 'gh';
    return (k === 'ext' || k === 'sat') ? k : 'gh';
  };
  L.KIND_TITLE = { gh: '出勤', ext: ME + '外部訪問', night: '夜勤' };
  L.KIND_COLOR = { gh: '10', ext: '2', night: '10' };
  L.REST_COLOR = '8';

  function workKind(c) { return (c === 'gh' || c === 'ext' || c === 'sat') ? c : null; }

  // 月の予定＋アプリの直し → 1本ずつの「クエスト」
  L.buildItems = function (month, titleMap) {
    var ym = month.ym, evs = month.events || {}, edits = month.edits || {}, dec = month.decisions || {};
    var first = ym + '-01', last = L.lastDay(ym), items = [];

    function make(key, ev, ed, date) {
      var ck = L.classify(ev.title, date, titleMap);
      var it = { key: key, id: ev.id, date: date, allDay: !!ev.allDay, title: ev.title, calKind: ck, color: ev.color,
        rid: ev.rid || null, s: ev.allDay ? null : ev.s, e: ev.allDay ? null : ev.e, edited: !!ed,
        plan: { title: ev.title, s: ev.allDay ? null : ev.s, e: ev.allDay ? null : ev.e } };
      if (ed) {
        var o = ed.orig || null;
        if (o) it.plan = { title: o.title, s: o.s || null, e: o.e || null };
        else if (ed.added) it.plan = null;
        var ok = o ? L.classify(o.title, date, titleMap) : ck;
        if (ed.rv && o) {                      // 「予定に戻す」の書き戻し待ち
          it.status = workKind(ok) ? 'work' : (ok === 'leave' || ok === 'off' || ok === 'void') ? ok : 'work';
          it.kind = workKind(ok) || 'gh';
          if (!ev.allDay) { it.s = o.s; it.e = o.e; }
        } else {
          it.status = ed.st;
          it.kind = ed.k ? L.resolveKind(ed.k, date) : (workKind(ok) || 'gh');
          if (!ev.allDay) { it.s = ed.s || ev.s; it.e = ed.e || ev.e; }
        }
        it.sync = ed.sync || 'ok'; it.added = !!ed.added;
        if (it.sync === 'ok' && !ev.allDay && ed.cal &&
          (ev.title !== ed.cal.title || ev.s !== ed.cal.s || ev.e !== ed.cal.e)) it.conflict = true;
      } else {
        var wk = workKind(ck);
        it.status = wk ? 'work' : ck;          // leave / off / void / unknown / notmine
        it.kind = wk || 'gh';
      }
      return it;
    }

    Object.keys(evs).forEach(function (id) {
      var ev = evs[id];
      if (ev.allDay) {
        for (var d = ev.sd < first ? first : ev.sd; d < ev.ed && d <= last; d = L.addDays(d, 1)) {
          var key = id + '@' + d;
          items.push(make(key, ev, edits[key], d));
        }
      } else if (ev.s.slice(0, 7) === ym) {
        items.push(make(id, ev, edits[id], ev.s.slice(0, 10)));
      }
    });

    // 予定が見つからない直し（作る途中の予定か、カレンダーから消えた予定）
    Object.keys(edits).forEach(function (key) {
      var ed = edits[key], at = key.indexOf('@');
      var id = at >= 0 ? key.slice(0, at) : key;
      if (evs[id]) return;
      var date = at >= 0 ? key.slice(at + 1) : (ed.s || (ed.orig && ed.orig.s) || first).slice(0, 10);
      var pending = !!ed.added && ed.sync !== 'ok';
      var o = ed.orig || null;
      var title = pending ? (L.KIND_TITLE[ed.k] || '出勤') : (o ? o.title : (ed.cal ? ed.cal.title : ''));
      var ok = o ? L.classify(o.title, date, titleMap) : 'gh';
      items.push({ key: key, id: id, date: date, allDay: at >= 0, title: title, calKind: null, color: null, rid: null,
        s: at >= 0 ? null : (ed.s || (o && o.s) || null), e: at >= 0 ? null : (ed.e || (o && o.e) || null),
        edited: true, plan: o ? { title: o.title, s: o.s || null, e: o.e || null } : null,
        status: ed.st, kind: ed.k ? L.resolveKind(ed.k, date) : (workKind(ok) || 'gh'),
        sync: ed.sync || 'ok', added: !!ed.added, orphan: !pending, pending: pending });
    });

    // 「？ 確かめて」: アプリで触っていない勤務が、休み・有休とぶつかっている日
    var byDate = {};
    items.forEach(function (it) { (byDate[it.date] || (byDate[it.date] = [])).push(it); });
    Object.keys(byDate).forEach(function (date) {
      var list = byDate[date];
      list.forEach(function (it) { if (it.status === 'unknown') it.u = true; });
      if (dec[date]) return;
      var allDayRest = list.some(function (x) { return x.allDay && !x.orphan && (x.status === 'off' || x.status === 'leave'); });
      var rests = list.filter(function (x) { return !x.allDay && !x.edited && (x.status === 'off' || x.status === 'leave'); });
      list.forEach(function (it) {
        if (it.allDay || it.edited || it.status !== 'work') return;
        if (allDayRest) { it.q = true; return; }
        var s = L.wallToMin(it.s), e = L.wallToMin(it.e);
        if (rests.some(function (r) { return L.wallToMin(r.s) < e && s < L.wallToMin(r.e); })) it.q = true;
      });
    });

    items.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
      if ((a.s || '') !== (b.s || '')) return (a.s || '') < (b.s || '') ? -1 : 1;
      return a.key < b.key ? -1 : 1;
    });
    return items;
  };

  L.breakMin = function (ghMin, rule) {
    if (rule === 'none') return 0;
    if (rule === 'law') return ghMin > 480 ? 60 : (ghMin > 360 ? 45 : 0);
    return ghMin >= 480 ? 60 : 0;            // gh8（最初の値）
  };

  function counted(it, settings) {
    if (it.allDay || it.orphan || it.q || it.u || !it.s || !it.e) return false;
    if (it.status === 'work') return true;
    return it.status === 'leave' && settings.leaveCount === 'sched';
  }

  // 月の集計。[0]=済み（終わりの時刻を過ぎた） [1]=これからの予定
  L.computeMonth = function (month, prevMonth, settings, titleMap, nowWall) {
    var items = L.buildItems(month, titleMap);
    var nowMin = L.wallToMin(nowWall);
    var days = {};
    function day(d) {
      return days[d] || (days[d] = { date: d, items: [], gh: [0, 0], ext: [0, 0], sat: [0, 0], brk: 0, net: [0, 0] });
    }
    items.forEach(function (it) { day(it.date).items.push(it); });

    // 前の月から続く勤務（月またぎの夜勤）と重なる分は数えない
    var covered = -Infinity;
    if (prevMonth) {
      var startMin = L.wallToMin(month.ym + '-01T00:00');
      L.buildItems(prevMonth, titleMap).forEach(function (p) {
        if (!counted(p, settings)) return;
        var pe = L.wallToMin(p.e);
        if (pe > startMin && pe > covered) covered = pe;
      });
    }
    var byEnd = settings.crossMonth === 'end', nap = Math.max(0, +settings.satNap || 0);
    var nextFirst = L.addMonths(month.ym, 1) + '-01';
    // 月末をまたぐ勤務を「終わった日の月」で数える設定のとき: 前の月から続く分を、この月の1日に足す
    if (byEnd && prevMonth) {
      L.buildItems(prevMonth, titleMap).forEach(function (p) {
        if (!counted(p, settings) || p.e.slice(0, 10) < month.ym + '-01' || p.s.slice(0, 7) === month.ym) return;
        var c = { key: 'carry:' + p.key, id: p.id, date: month.ym + '-01', allDay: false, title: p.title, calKind: p.calKind, color: p.color,
          rid: p.rid, s: p.s, e: p.e, edited: p.edited, plan: p.plan, status: 'work', kind: p.kind, sync: 'ok', carry: true, from: p.date };
        items.push(c); day(c.date).items.unshift(c);
      });
    }
    var list = items.filter(function (it) { return it.carry || counted(it, settings); });
    list.sort(function (a, b) { return a.s === b.s ? (a.key < b.key ? -1 : 1) : (a.s < b.s ? -1 : 1); });
    list.forEach(function (it) {
      var s = L.wallToMin(it.s), e = L.wallToMin(it.e);
      it.min = e > s ? Math.max(0, e - Math.max(s, it.carry ? -Infinity : covered)) : 0;
      if (it.kind === 'sat') it.min = Math.max(0, it.min - nap);        // 土曜夜勤の休憩・仮眠（最初は引かない）
      if (e > covered) covered = e;
      it.done = e <= nowMin;
      if (byEnd && !it.carry && it.e.slice(0, 10) >= nextFirst) { it.moved = true; it.movedMin = it.min; it.min = 0; return; }   // 次の月で数える
      var D = day(it.date), slot = it.kind === 'sat' ? D.sat : it.kind === 'ext' ? D.ext : D.gh;
      slot[it.done ? 0 : 1] += it.min;
    });

    var res = { ym: month.ym, items: items, days: days, done130: 0, plan130: 0, sat: [0, 0], satN: [0, 0], extN: 0,
      early: 0, long8: 0, leaveDates: [], offDates: [], workDates: [], qDates: [], unknown: [], conflicts: 0,
      orphans: 0, fails: 0, next: null, anyDone: false };
    Object.keys(days).sort().forEach(function (d) {
      var D = days[d], ghAll = D.gh[0] + D.gh[1];
      var bAll = L.breakMin(ghAll, settings.breakRule), bDone = L.breakMin(D.gh[0], settings.breakRule);
      D.brk = bAll;
      D.net[0] = D.gh[0] - bDone + D.ext[0];
      D.net[1] = (ghAll - bAll) - (D.gh[0] - bDone) + D.ext[1];
      res.done130 += D.net[0]; res.plan130 += D.net[1];
      res.sat[0] += D.sat[0]; res.sat[1] += D.sat[1];
      if (D.gh[0] + D.ext[0] >= 480) res.long8++;
      var leave = false, off = false, work = false, q = false;
      D.items.forEach(function (it) {
        if (it.orphan) { res.orphans++; return; }
        if (it.conflict) res.conflicts++;
        if (it.sync === 'fail') res.fails++;
        if (it.u) res.unknown.push(it);
        if (it.q) q = true;
        if (it.status === 'leave') leave = true;
        if (it.status === 'off') off = true;
        if (it.status === 'work' && !it.q && !it.u && !it.allDay && !it.moved) {
          if (!it.carry) work = true;
          if (it.done) {
            res.anyDone = true;
            if (it.kind === 'sat' && it.min > 0) res.satN[0]++;
            if (it.kind === 'ext' && it.min > 0) res.extN++;
            if (it.s.slice(11, 13) === '05') res.early++;
          } else {
            if (it.kind === 'sat' && it.min > 0) res.satN[1]++;
            if (!res.next || it.s < res.next.s) res.next = it;
          }
        }
      });
      D.leave = leave; D.off = off; D.work = work; D.q = q;
      if (leave) res.leaveDates.push(d);
      if (off) res.offDates.push(d);
      if (work) res.workDates.push(d);
      if (q) res.qDates.push(d);
    });
    return res;
  };

  // 残業に数える時間（分）
  L.otMin = function (sum, scope) {
    if (!sum) return null;
    var m = sum.s || 0;
    if (scope === 'satOver') m += Math.max(0, (sum.d || 0) - (sum.t || 130) * 60);
    return m;
  };
  // 保存用の月のまとめ
  L.summarize = function (res, settings) {
    return { d: res.done130, p: res.plan130, s: res.sat[0], sp: res.sat[1], sn: res.satN[0], en: res.extN, e5: res.early,
      l8: res.long8, lv: res.leaveDates.length, wd: res.workDates.length, t: settings.target,
      c: res.done130 >= settings.target * 60, any: res.anyDone };
  };
  // はじめた月からの合計
  L.totals = function (sums, startYm, uptoYm) {
    var t = { min: 0, satN: 0, satMin: 0, extN: 0, early: 0, long8: 0, leave: 0, cleared: 0, consec: 0, months: 0, maxMonth: 0, any: false };
    var run = 0;
    Object.keys(sums || {}).sort().forEach(function (ym) {
      if (ym < startYm || (uptoYm && ym > uptoYm)) return;
      var s = sums[ym];
      t.min += s.d || 0; t.satN += s.sn || 0; t.satMin += s.s || 0; t.extN += s.en || 0; t.early += s.e5 || 0;
      t.long8 += s.l8 || 0; t.leave += s.lv || 0;
      if ((s.d || 0) > 0 || (s.s || 0) > 0) t.months++;
      if (s.any) t.any = true;
      if ((s.d || 0) > t.maxMonth) t.maxMonth = s.d;
      if (s.c) { t.cleared++; run++; if (run > t.consec) t.consec = run; } else run = 0;
    });
    return t;
  };

  /* ---------- レベル・職業・ペット・ボスのHP ---------- */
  L.levelOf = function (min) { return Math.floor(min / 300) + 1; };          // 5時間ごとに1
  L.toNextLevel = function (min, lv) { return Math.max(0, lv * 300 - min); };  // 次のレベルまでの分
  L.JOBS = [{ id: 'minarai', lv: 1, name: '見習い' }, { id: 'senshi', lv: 26, name: '戦士' }, { id: 'kenshi', lv: 78, name: '剣士' },
    { id: 'kishi', lv: 156, name: '騎士' }, { id: 'seikishi', lv: 234, name: '聖騎士' }, { id: 'yusha', lv: 312, name: '勇者' }];
  L.jobIdx = function (lv) { var i = 0; L.JOBS.forEach(function (j, n) { if (lv >= j.lv) i = n; }); return i; };
  // ペット: 灯竜の子。姿と名前が一緒に育つ
  L.PETS = [{ h: 0, stage: '灯のたまご', name: 'トモ' }, { h: 50, stage: 'ちび灯竜', name: 'トモリ' },
    { h: 200, stage: '子灯竜', name: 'トモリン' }, { h: 500, stage: '若灯竜', name: 'トモリオ' },
    { h: 1000, stage: '灯竜', name: 'トモリオン' }];
  L.petIdx = function (min) { var i = 0; L.PETS.forEach(function (p, n) { if (min >= p.h * 60) i = n; }); return i; };
  // ボス6体のHP（時間）。10・15・20・25・30・30 の割合で目標時間を配る。
  // 0.5時間きざみに丸め、合計が目標に足りない・多い分は、端数の大きい（小さい）順に0.5ずつ直す
  L.BOSS_SHARE = [10, 15, 20, 25, 30, 30];
  L.bossHp = function (target) {
    var sum = L.BOSS_SHARE.reduce(function (a, b) { return a + b; }, 0);
    var raw = L.BOSS_SHARE.map(function (s) { return s / sum * target; });
    var hp = raw.map(function (r) { return Math.max(0.5, Math.round(r * 2) / 2); });
    var want = Math.round(target * 2) / 2, guard = 0;
    function total() { return hp.reduce(function (a, b) { return a + b; }, 0); }
    while (Math.abs(total() - want) > 1e-9 && guard++ < 50) {
      var up = total() < want, best = -1, bestGap = -Infinity;
      for (var i = 0; i < hp.length; i++) {
        var gap = up ? raw[i] - hp[i] : hp[i] - raw[i];
        if (!up && hp[i] <= 0.5) continue;
        if (gap > bestGap + 1e-9) { bestGap = gap; best = i; }
      }
      if (best < 0) break;
      hp[best] += up ? 0.5 : -0.5;
    }
    return hp;
  };
  // ボスの地点（時間の積み上げ）。130時間なら 10・25・45・70・100・130
  L.bossPoints = function (hps) { var acc = 0; return hps.map(function (h) { acc += h; return acc; }); };
  L.bossState = function (hps, doneMin) {
    var left = doneMin, i;
    for (i = 0; i < hps.length; i++) {
      var hp = hps[i] * 60;
      if (left < hp) return { idx: i, hp: hp, left: hp - left, defeated: i, over: 0 };
      left -= hp;
    }
    return { idx: hps.length, hp: 0, left: 0, defeated: hps.length, over: left };
  };

  /* ---------- 給料明細 ---------- */
  L.FANTASY = [
    ['基本給', '報酬の金貨'], ['処遇改善', '支援の加護'], ['普通残業', '夜の戦利品'], ['役職手当', '隊長の勲章'],
    ['食事手当', '兵糧代'], ['通勤', '旅の路銀'], ['健康保険', '治療院の会費'], ['厚生年金', '長旅の積み立て'],
    ['雇用保険', 'ギルドの備え'], ['子ども', '若き芽の支援金'], ['子育て', '若き芽の支援金'], ['所得税', '王国の税'], ['住民税', '町の税']
  ];
  // 表に無い項目の追加案（設定でオンにしたときだけ使う）
  L.FANTASY_MORE = [
    ['深夜', '月夜の手当'], ['休日', '祝祭日の手当'], ['資格', '免許皆伝の証'], ['住宅', '宿り木の手当'], ['家族', '家族のまもり'],
    ['扶養', '家族のまもり'], ['皆勤', '皆勤の星'], ['賞与', '王さまのほうび'], ['介護保険', '見守りの会費'], ['社会保険', '助け合いの会費'],
    ['年末調整', '年の瀬の精算'], ['積立', '旅の貯え'], ['財形', '旅の貯え'], ['組合', 'ギルドの会費'], ['食事代', '食堂の勘定'], ['寮', '宿代']
  ];
  // 言い換えた名前（無ければ null → 元の名前のまま出す）
  L.fantasyName = function (name, more) {
    var n = String(name || ''), i;
    for (i = 0; i < L.FANTASY.length; i++) if (n.indexOf(L.FANTASY[i][0]) >= 0) return L.FANTASY[i][1];
    if (more) for (i = 0; i < L.FANTASY_MORE.length; i++) if (n.indexOf(L.FANTASY_MORE[i][0]) >= 0) return L.FANTASY_MORE[i][1];
    return null;
  };
  function sumItems(list) { return (list || []).reduce(function (a, x) { return a + (+x.a || 0); }, 0); }
  L.otAmount = function (slip) {
    var hit = false, sum = 0;
    (slip.earn || []).forEach(function (x) { if (String(x.n).indexOf('残業') >= 0) { hit = true; sum += +x.a || 0; } });
    return hit ? sum : null;
  };
  // 足し算が合うか
  L.sumCheck = function (slip) {
    var out = [], e = sumItems(slip.earn), d = sumItems(slip.ded);
    if (slip.earnTotal != null && (slip.earn || []).length && e !== slip.earnTotal) out.push({ what: '支給の合計', calc: e, slip: slip.earnTotal });
    if (slip.dedTotal != null && (slip.ded || []).length && d !== slip.dedTotal) out.push({ what: '控除の合計', calc: d, slip: slip.dedTotal });
    if (slip.earnTotal != null && slip.dedTotal != null && slip.net != null && slip.earnTotal - slip.dedTotal !== slip.net)
      out.push({ what: '差引支給額', calc: slip.earnTotal - slip.dedTotal, slip: slip.net });
    return out;
  };
  // 残業の単価（円/時間）。確認済みの月（または残業時間を手で入れた月）だけ使う
  L.rateInfo = function (pays, sums, verified, scope) {
    var used = [], notes = {};
    Object.keys(pays || {}).sort().forEach(function (ym) {
      var slip = pays[ym], amt = L.otAmount(slip);
      var min = slip.otMin != null ? slip.otMin : L.otMin(sums && sums[ym], scope);
      if (amt == null || amt <= 0) { notes[ym] = 'noamt'; return; }
      if (min == null) { notes[ym] = 'nodata'; return; }
      if (min <= 0) { notes[ym] = 'zero'; return; }
      if (slip.otMin == null && !(verified && verified[ym])) { notes[ym] = 'unverified'; return; }
      used.push({ ym: ym, rate: amt / (min / 60), min: min, amt: amt });
    });
    used.forEach(function (u) {
      var others = used.filter(function (x) { return x !== u; }).map(function (x) { return x.rate; }).sort(function (a, b) { return a - b; });
      if (!others.length) return;
      var med = others.length % 2 ? others[(others.length - 1) / 2] : (others[others.length / 2 - 1] + others[others.length / 2]) / 2;
      if (Math.abs(u.rate - med) / med > 0.3) { u.odd = true; notes[u.ym] = 'odd'; }
    });
    var rate = used.length ? used.reduce(function (a, x) { return a + x.rate; }, 0) / used.length : null;
    return { rate: rate, used: used, notes: notes };
  };
  // 「給料は合ってる？」の3つ。st: 'ok' | 'ng' | 'na'（まだ比べられない）
  // ctx: {daysNoLeave, daysWithLeave, attMode, prev(前の月の明細), otMin, rateOthers}
  L.payChecks = function (slip, ctx) {
    var out = { days: { st: 'na' }, prev: { st: 'na', diffs: [] }, ot: { st: 'na' }, sums: L.sumCheck(slip), learn: null };
    if (slip.workDays != null && ctx.daysNoLeave != null) {
      var a = ctx.daysNoLeave, b = ctx.daysWithLeave, mode = ctx.attMode;
      if (!mode) {
        if (slip.workDays === a && a !== b) out.learn = 'noLeave';
        else if (slip.workDays === b && a !== b) out.learn = 'withLeave';
        mode = out.learn || (slip.workDays === b ? 'withLeave' : 'noLeave');
      }
      var app = mode === 'withLeave' ? b : a;
      out.days = { st: slip.workDays === app ? 'ok' : 'ng', slip: slip.workDays, app: app, a: a, b: b, mode: mode };
    }
    if (ctx.prev) {
      var diffs = [], seen = {};
      function cmp(now, old, grp) {
        var m = {};
        (old || []).forEach(function (x) { m[x.n] = +x.a || 0; });
        (now || []).forEach(function (x) {
          seen[grp + x.n] = 1;
          var o = Object.prototype.hasOwnProperty.call(m, x.n) ? m[x.n] : null;
          if (o === null) diffs.push({ n: x.n, grp: grp, from: null, to: +x.a || 0 });
          else if (o !== (+x.a || 0)) diffs.push({ n: x.n, grp: grp, from: o, to: +x.a || 0 });
        });
        (old || []).forEach(function (x) { if (!seen[grp + x.n]) diffs.push({ n: x.n, grp: grp, from: +x.a || 0, to: null }); });
      }
      cmp(slip.earn, ctx.prev.earn, '支給'); cmp(slip.ded, ctx.prev.ded, '控除');
      var netDiff = (slip.net != null && ctx.prev.net != null) ? slip.net - ctx.prev.net : null;
      var fixed = diffs.filter(function (d) { return d.grp === '支給' && String(d.n).indexOf('残業') < 0; });
      out.prev = { st: fixed.length ? 'ng' : 'ok', diffs: diffs, netDiff: netDiff, fixed: fixed.length };
    }
    var amt = L.otAmount(slip);
    if (ctx.rateOthers != null && ctx.otMin != null) {
      var pred = ctx.rateOthers * ctx.otMin / 60, real = amt || 0;
      var off = pred > 0 ? Math.abs(real - pred) / pred : (real > 0 ? 1 : 0);
      out.ot = { st: off >= 0.1 ? 'ng' : 'ok', pred: pred, real: real, diff: real - pred };
    } else if (amt != null && amt > 0 && ctx.otMin === 0) {
      out.ot = { st: 'ng', zero: true, real: amt };
    }
    out.allOk = out.days.st === 'ok' && out.prev.st === 'ok' && out.ot.st === 'ok' && !out.sums.length;
    out.anyNg = out.days.st === 'ng' || out.prev.st === 'ng' || out.ot.st === 'ng' || out.sums.length > 0;
    return out;
  };
  // 有給の残り = 最新の明細の残り −（締日の次の日から今日までの有休の日数）
  L.latestSlip = function (pays) {
    var best = null;
    Object.keys(pays || {}).forEach(function (ym) {
      var s = pays[ym];
      if (s.leaveLeft == null) return;
      var close = s.closeDate || L.lastDay(ym);
      if (!best || close > best.close) best = { slip: s, close: close, ym: ym };
    });
    return best;
  };
  // もらえる日の見込み（payYm = 支給される月）
  L.payDayGuess = function (pays, payYm) {
    var obs = [];
    Object.keys(pays || {}).forEach(function (ym) {
      var d = pays[ym].payDate;
      if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) obs.push(d);
    });
    var mo = +payYm.slice(5, 7), last = L.lastDay(payYm);
    function before(d) { while (L.dow(d) === 0 || L.dow(d) === 6) d = L.addDays(d, -1); return d; }
    function after(d) { while (L.dow(d) === 0 || L.dow(d) === 6) d = L.addDays(d, 1); return d; }
    function label(d) { return (+d.slice(5, 7)) + '月' + (+d.slice(8, 10)) + '日（' + L.WD[L.dow(d)] + '）ごろ'; }
    var soft = { text: mo + '月末ごろ', date: last };
    if (!obs.length) return soft;
    if (obs.every(function (d) { return d === L.lastDay(d.slice(0, 7)); })) return soft;
    if (obs.every(function (d) { return d === before(L.lastDay(d.slice(0, 7))); })) { var a = before(last); return { text: label(a), date: a }; }
    if (obs.every(function (d) { return d === after(L.lastDay(d.slice(0, 7))); })) { var b = after(last); return { text: label(b), date: b }; }
    obs.sort();
    var n = Math.min(+obs[obs.length - 1].slice(8, 10), L.daysInMonth(payYm));
    var fixed = payYm + '-' + pad(n);
    if (obs.every(function (d) { return d === before(d.slice(0, 7) + '-' + pad(Math.min(n, L.daysInMonth(d.slice(0, 7))))); })) fixed = before(fixed);
    return { text: label(fixed), date: fixed };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = L;
  root.L = L;
})(typeof window !== 'undefined' ? window : globalThis);
