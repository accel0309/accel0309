/* データの入れ物（仕様 01・B章）
   保存先は data/users/<自分のid>/<キー>。キーは1段だけ。
   初めてのデータ（profile・settings・progress）は、キャッシュでない読みで「無い」と分かった時だけ書く。 */
(function (root) {
  'use strict';
  var ST = {};

  ST.KEY_OK = /^[A-Za-z0-9_.:@+-]+$/;      // 使える文字は英数字と - _ . : @ +
  ST.MAX_BYTES = 256 * 1024;               // 1文書 256KiB まで
  ST.FIRST = ['profile', 'settings', 'progress'];
  ST.WAIT_MS = 10000;

  /* ---------- キー ---------- */
  function ymOk(ym) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(ym); }
  function withYm(head) { return function (ym) { if (!ymOk(ym)) throw new Error('ym'); return head + ym; }; }
  ST.key = {
    cal: withYm('cal-'), edits: withYm('edits-'), month: withYm('month-'),
    payslip: withYm('payslip-'), world: withYm('world-'),
    loop: function (n) { if (!(n >= 1) || n !== Math.floor(n)) throw new Error('loop'); return 'world-loop-' + n; }
  };
  // キーから種類を読む。知らないキーは null（触らない）
  ST.parse = function (id) {
    var m;
    if (id === 'profile' || id === 'settings' || id === 'progress' || id === 'ignore') return { kind: id };
    if ((m = /^world-loop-(\d+)$/.exec(id))) return { kind: 'loop', n: +m[1] };
    if ((m = /^(cal|edits|month|payslip|world)-(\d{4}-\d{2})$/.exec(id)) && ymOk(m[2])) return { kind: m[1], ym: m[2] };
    return null;
  };

  /* ---------- 初期値 ---------- */
  ST.DEFAULTS = {
    targetHours: 130,
    breakRule: 'gh8h1h',            // gh8h1h=1日のGH合計8h以上で1h引く / none=引かない
    leaveHours: 'zero',             // zero=有休は0h / planned=元の予定の時間ぶん
    overtimeScope: 'satNight',      // satNight=土曜夜勤だけ / satNightPlusOver=目標を超えた分も
    workdayRule: null,              // null=まだ / withLeave / withoutLeave
    bgm: false, se: false,
    storyAI: false,
    countryOrder: 'random',         // random=季節の重みつき / fixed=国の番号の順
    bossRatio: [10, 15, 20, 25, 30, 30],
    reduceMotion: 'auto'            // auto=端末の設定に従う / on / off
  };
  var CHOICES = {
    breakRule: ['gh8h1h', 'none'], leaveHours: ['zero', 'planned'],
    overtimeScope: ['satNight', 'satNightPlusOver'], workdayRule: [null, 'withLeave', 'withoutLeave'],
    countryOrder: ['random', 'fixed'], reduceMotion: ['auto', 'on', 'off']
  };
  // 保存してある設定を読む。足りない項目・おかしな値は初期値にする。知らない項目はそのまま残す
  ST.settings = function (saved) {
    var out = {}, k, d = ST.DEFAULTS;
    for (k in (saved || {})) if (Object.prototype.hasOwnProperty.call(saved, k)) out[k] = saved[k];
    for (k in d) if (out[k] === undefined) out[k] = Array.isArray(d[k]) ? d[k].slice() : d[k];
    for (k in CHOICES) if (CHOICES[k].indexOf(out[k]) < 0) out[k] = d[k];
    ['bgm', 'se', 'storyAI'].forEach(function (b) { out[b] = out[b] === true; });
    var t = +out.targetHours;
    out.targetHours = t >= 1 && t <= 400 ? Math.round(t * 2) / 2 : d.targetHours;
    var r = out.bossRatio;
    if (!Array.isArray(r) || r.length !== 6 || !r.every(function (x) { return typeof x === 'number' && x > 0 && isFinite(x); })) out.bossRatio = d.bossRatio.slice();
    return out;
  };
  // 初めて開いた時の profile。nowIso は +09:00 つきの日時
  ST.newProfile = function (nowIso, calendarId) {
    return { version: 1, startedMonth: nowIso.slice(0, 7), startedAt: nowIso, calendarId: calendarId };
  };
  ST.newMonth = function () { return { confirmed: false, manualOvertimeHours: null }; };

  /* ---------- 書く前の確かめ ---------- */
  ST.bytes = function (data) {
    var s = JSON.stringify(data), n = 0, i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charCodeAt(i);
      if (c < 0x80) n += 1; else if (c < 0x800) n += 2;
      else if (c >= 0xd800 && c <= 0xdbff) { n += 4; i++; } else n += 3;
    }
    return n;
  };
  // null=書いてよい / 'key'=キーがだめ / 'size'=大きすぎる
  ST.check = function (key, data) {
    if (typeof key !== 'string' || !key || key.length > 200 || !ST.KEY_OK.test(key)) return 'key';
    if (data != null && ST.bytes(data) > ST.MAX_BYTES) return 'size';
    return null;
  };

  /* ---------- 読む ---------- */
  function docsOf(snap) {
    var out = {};
    (snap.docs || []).forEach(function (d) { var v = d.data && d.data(); if (v) out[d.id] = JSON.parse(JSON.stringify(v)); });
    return out;
  }
  /* 自分のデータを全部読む。
     h.onCache(docs): 手元の控えが先に届いた時（見るだけ。これを見て書いてはいけない）
     結果: { state:'ok', fresh:true, docs } … キャッシュでない読みができた
           { state:'slow' }                 … 10秒たっても読めへんかった（何も書かない）
           { state:'error', code }          … 読めなかった */
  ST.open = function (col, h) {
    h = h || {};
    return new Promise(function (resolve) {
      var done = false, unsub = null;
      function finish(res) {
        if (done) return;
        done = true; clearTimeout(timer);
        if (unsub) { try { unsub(); } catch (e) {} }
        resolve(res);
      }
      var timer = setTimeout(function () { finish({ state: 'slow', fresh: false }); }, h.waitMs || ST.WAIT_MS);
      try {
        unsub = col.onSnapshot(function (snap) {
          if (done) return;
          var docs = docsOf(snap);
          if (snap.metadata && snap.metadata.fromCache) { if (h.onCache) h.onCache(docs); return; }
          finish({ state: 'ok', fresh: true, docs: docs });
        }, function (err) { finish({ state: 'error', fresh: false, code: (err && err.code) || 'unavailable' }); });
        if (done && unsub) { try { unsub(); } catch (e) {} }
      } catch (e) { finish({ state: 'error', fresh: false, code: 'unavailable' }); }
    });
  };
  // 初めてのデータのうち、まだ無いもの。キャッシュでない読みの結果でしか答えない
  ST.missing = function (res) {
    if (!res || res.state !== 'ok' || res.fresh !== true) throw new Error('not-fresh');
    return ST.FIRST.filter(function (k) { return !res.docs[k]; });
  };

  /* ---------- 書く ---------- */
  ST.put = function (col, key, data) {
    var bad = ST.check(key, data);
    if (bad) return Promise.reject(Object.assign(new Error(bad), { code: 'bad-' + bad }));
    try { return data == null ? col.doc(key).delete() : col.doc(key).set(JSON.parse(JSON.stringify(data))); }
    catch (e) { return Promise.reject(e); }
  };

  root.ST = ST;
  if (typeof module !== 'undefined' && module.exports) module.exports = ST;
})(typeof window !== 'undefined' ? window : globalThis);
