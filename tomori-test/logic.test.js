// 本体の計算の確かめ（仕様 01 の J章のうち、計算だけで分かるもの）。見本はすべて作りもの
const assert = require('assert');
const L = require('../tomori/js/logic.js');
const ME = 'じぶん', SET = { targetHours: 130, breakRule: 'gh8h1h', leaveHours: 'zero', overtimeScope: 'satNight' };
let seq = 0;
// 日本時間の壁の時刻で予定を作る（コネクタが返す形）
const ev = (title, s, e, more) => Object.assign({ id: 'e' + (++seq), summary: title, start: { dateTime: s + ':00+09:00' }, end: { dateTime: e + ':00+09:00' } }, more || {});
const allDay = (title, s, e, more) => Object.assign({ id: 'e' + (++seq), summary: title, start: { date: s }, end: { date: e } }, more || {});
const cal = (ym, raws, ignore) => ({ events: L.eventsForMonth(ym, raws.map(r => L.normEvent(r, ME)).filter(Boolean), ignore) });
const month = (ym, raws, now, opt) => L.computeMonth(ym, cal(ym, raws, opt && opt.ignore), (opt && opt.edits) || {}, Object.assign({}, SET, opt && opt.set), ME, now);
const H = h => Math.round(h * 60);

// --- 種類の判定（C-3 の表） ---
[['出勤', 'gh'], ['夜勤', 'night'], [ME + '｜GH勤務', 'gh'], [ME + '｜外部訪問', 'ext'], [ME + '｜外部支援', 'ext'], ['外部支援（訪問ヘルパー）', 'ext'],
 [ME + '｜通院同行（病院）', 'gh'], [ME + '｜夜勤', 'night'], ['休み', 'off'], [ME + '｜休み', 'off'], ['有休', 'leave'], [ME + '｜有休', 'leave'],
 ['（なし）' + ME + '｜GH勤務', 'cancel'], ['訪問看護', 'unknown'], ['（なし）' + ME + '｜休み', 'cancel'], [ME + '|訪問', 'ext'], [ME + '｜会議', 'gh'], ['(なし)出勤', 'cancel']
].forEach(([t, k]) => assert.strictEqual(L.classify(t, ME), k, t));
// 自分の予定だけ（C-1）。#8: ほかの人の予定は、中に名前があっても使わない
assert.strictEqual(L.isMine('社長｜夜勤（代勤：' + ME + '）', ME), false);
assert.strictEqual(L.normEvent(ev('社長｜夜勤（代勤：' + ME + '）', '2026-12-16T17:00', '2026-12-17T10:00'), ME), null);
assert.strictEqual(L.normEvent(ev('べつの人｜GH勤務', '2026-12-16T10:00', '2026-12-16T18:00'), ME), null);
assert.strictEqual(L.isMine('出勤', ME), true);
assert.strictEqual(L.isMine('（なし）' + ME + '｜GH勤務', ME), true);
assert.strictEqual(L.isMine('（なし）べつの人｜GH勤務', ME), false);
// 説明欄は控えに入れない
const withDesc = L.normEvent(Object.assign(ev('出勤', '2026-12-16T10:00', '2026-12-16T18:00'), { description: 'ひみつ', colorId: '10', recurringEventId: 'r1', updated: 'u' }), ME);
assert.deepStrictEqual(Object.keys(withDesc).sort(), ['allDay', 'colorId', 'end', 'id', 'recurringEventId', 'start', 'title', 'updated']);
assert.strictEqual(withDesc.start, '2026-12-16T10:00:00+09:00');
assert.strictEqual(L.normEvent({ id: 'x', summary: '出勤', status: 'cancelled', start: { dateTime: '2026-12-16T10:00:00+09:00' }, end: { dateTime: '2026-12-16T18:00:00+09:00' } }, ME), null);

const END = '2027-12-31T23:59';   // ぜんぶ済みになる「今」
// #1 土曜夜勤: 夜のクエスト 17時間・1回。130時間の枠は増えない
let m = month('2026-12', [ev('夜勤', '2026-12-19T17:00', '2026-12-20T10:00')], END);
assert.strictEqual(m.satDoneMin, H(17)); assert.strictEqual(m.satDoneCount, 1); assert.strictEqual(m.doneMin, 0); assert.strictEqual(m.planMin, 0);
assert.strictEqual(m.workdays, 1);
// #2 金曜の夜勤: gh として 17時間 − 休憩1時間 ＝ 16時間。12/18 の分
m = month('2026-12', [ev('夜勤', '2026-12-18T17:00', '2026-12-19T10:00')], END);
assert.strictEqual(m.doneMin, H(16)); assert.strictEqual(m.satDoneMin, 0); assert.deepStrictEqual(m.dates, ['2026-12-18']);
// #3 朝5時の出勤は、その日の勤務（前の日にならない）。時刻が UTC で届いても同じ
m = month('2026-12', [{ id: 'z3', summary: '出勤', start: { dateTime: '2026-12-22T20:00:00Z' }, end: { dateTime: '2026-12-23T01:00:00Z' } }], END);
assert.deepStrictEqual(m.dates, ['2026-12-23']); assert.strictEqual(m.doneMin, H(5));
// #4 終日の「休み」12/25〜28（end 12/29）: 4日が休み。12/29 は普通の日
m = month('2026-12', [allDay('休み', '2026-12-25', '2026-12-29')], END);
assert.deepStrictEqual(m.dates, ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28']);
assert.ok(m.entries.every(x => x.kind === 'off' && x.allDay)); assert.strictEqual(m.doneMin, 0);
// #5（計算の所だけ）終日の休みの日に外部訪問が残っている → 「？」。数えない。「勤務した」の記録があれば2時間
const v5 = ev(ME + '｜外部訪問', '2026-12-28T18:30', '2026-12-28T20:30');
m = month('2026-12', [allDay('休み', '2026-12-28', '2026-12-29'), v5], END);
assert.deepStrictEqual(m.qDates, ['2026-12-28']); assert.strictEqual(m.doneMin, 0); assert.strictEqual(m.workdays, 0);
m = month('2026-12', [allDay('休み', '2026-12-28', '2026-12-29'), v5], END, { edits: { [v5.id]: { date: '2026-12-28', actual: { kind: 'ext', start: '2026-12-28T18:30:00+09:00', end: '2026-12-28T20:30:00+09:00' }, source: 'calendar', write: { state: 'none' } } } });
assert.deepStrictEqual(m.qDates, []); assert.strictEqual(m.doneMin, H(2)); assert.strictEqual(m.extDoneMin, H(2));
// #6 同じ日に3本: 130時間の枠 8時間、休憩なし（GHは6時間）、勤務日1日
m = month('2027-01', [ev('出勤', '2027-01-04T14:00', '2027-01-04T18:30'), ev(ME + '｜外部訪問', '2027-01-04T18:30', '2027-01-04T20:30'), ev('出勤', '2027-01-04T20:30', '2027-01-04T22:00')], END);
assert.strictEqual(m.doneMin, H(8)); assert.strictEqual(m.days['2027-01-04'].brk, 0); assert.strictEqual(m.workdays, 1); assert.strictEqual(m.extDoneMin, H(2));
// #7 10:00〜18:00 は 7時間（8時間 − 休憩1時間）
m = month('2026-12', [ev('出勤', '2026-12-16T10:00', '2026-12-16T18:00')], END);
assert.strictEqual(m.doneMin, H(7));
// 6時間（14:00〜18:30＋20:30〜22:00）は引かない。休憩なしの設定なら8時間のまま
m = month('2026-12', [ev('出勤', '2026-12-16T14:00', '2026-12-16T18:30'), ev('出勤', '2026-12-16T20:30', '2026-12-16T22:00')], END);
assert.strictEqual(m.doneMin, H(6));
m = month('2026-12', [ev('出勤', '2026-12-16T10:00', '2026-12-16T18:00')], END, { set: { breakRule: 'none' } });
assert.strictEqual(m.doneMin, H(8));
// #9 取り消しは数えない
m = month('2026-12', [ev('（なし）' + ME + '｜GH勤務', '2026-12-16T10:00', '2026-12-16T18:00')], END);
assert.strictEqual(m.doneMin, 0); assert.strictEqual(m.entries[0].kind, 'cancel'); assert.deepStrictEqual(m.qDates, []);
// #10
m = month('2026-12', [ev('外部支援（訪問ヘルパー）', '2026-12-16T10:00', '2026-12-16T12:00'), ev(ME + '｜通院同行（病院）', '2026-12-17T10:00', '2026-12-17T12:00')], END);
assert.deepStrictEqual(m.entries.map(x => x.kind), ['ext', 'gh']); assert.strictEqual(m.doneMin, H(4)); assert.strictEqual(m.extDoneMin, H(2));
// #11 毎週くり返しの「訪問看護」: 「？」に出る。「自分の予定ではない」で消え、次の週の分も出ない
const w1 = ev('訪問看護', '2026-12-08T10:00', '2026-12-08T11:00', { recurringEventId: 'kango' }), w2 = ev('訪問看護', '2026-12-15T10:00', '2026-12-15T11:00', { recurringEventId: 'kango' });
m = month('2026-12', [w1, w2], END);
assert.deepStrictEqual(m.qDates, ['2026-12-08', '2026-12-15']); assert.strictEqual(m.doneMin, 0);
m = month('2026-12', [w1, w2], END, { ignore: { series: { kango: true }, titles: {} } });
assert.strictEqual(m.entries.length, 0); assert.deepStrictEqual(m.qDates, []);
// くり返しでない予定はタイトルで覚える
m = month('2026-12', [ev('町内会', '2026-12-08T10:00', '2026-12-08T11:00'), ev('出勤', '2026-12-08T14:00', '2026-12-08T16:00')], END, { ignore: { series: {}, titles: { '町内会': true } } });
assert.strictEqual(m.entries.length, 1); assert.strictEqual(m.doneMin, H(2));
// unknown を「勤務（GH）」と選んだ記録があれば数える
m = month('2026-12', [w1], END, { edits: { [w1.id]: { date: '2026-12-08', actual: { kind: 'gh', start: '2026-12-08T10:00:00+09:00', end: '2026-12-08T11:00:00+09:00' }, source: 'calendar', write: { state: 'none' } } } });
assert.strictEqual(m.doneMin, H(1)); assert.deepStrictEqual(m.qDates, []);

// #31 出勤 14:00〜22:00 の中に通院同行 19:30〜20:30: 重なりは1回。8時間 − 休憩1時間 ＝ 7時間
m = month('2026-12', [ev('出勤', '2026-12-16T14:00', '2026-12-16T22:00'), ev(ME + '｜通院同行（病院）', '2026-12-16T19:30', '2026-12-16T20:30')], END);
assert.strictEqual(m.doneMin, H(7));
// 外部支援が出勤と重なる: 重なった分は gh。外部（青）は重ならない分だけ
m = month('2026-12', [ev('出勤', '2026-12-16T14:00', '2026-12-16T18:00'), ev(ME + '｜外部訪問', '2026-12-16T17:00', '2026-12-16T19:00')], END);
assert.strictEqual(m.doneMin, H(5)); assert.strictEqual(m.extDoneMin, H(1));

// 休憩を引く時: その日の gh の最後の1本が済みになった時。それまでは予定分から引く
const split = [ev('出勤', '2026-12-16T09:00', '2026-12-16T13:00'), ev('出勤', '2026-12-16T14:00', '2026-12-16T18:00')];
m = month('2026-12', split, '2026-12-16T13:30');
assert.strictEqual(m.doneMin, H(4)); assert.strictEqual(m.planMin, H(7));
m = month('2026-12', split, '2026-12-16T18:00');           // ちょうど終わりの時刻は「済み」
assert.strictEqual(m.doneMin, H(7)); assert.strictEqual(m.planMin, H(7));
m = month('2026-12', split, '2026-12-16T08:00');
assert.strictEqual(m.doneMin, 0); assert.strictEqual(m.planMin, H(7));
let n = L.monthNumbers(m, 130);
assert.strictEqual(n.remainMin, H(130)); assert.strictEqual(n.shortMin, H(123)); assert.strictEqual(n.reach, false);

// 有休: 0時間（初期）。「元の予定の時間」の設定なら gh として入る。終日の有休は0時間
const lv = [ev('有休', '2026-12-16T10:00', '2026-12-16T18:00'), allDay(ME + '｜有休', '2026-12-17', '2026-12-18')];
m = month('2026-12', lv, END);
assert.strictEqual(m.doneMin, 0); assert.deepStrictEqual(m.leaveDates, ['2026-12-16', '2026-12-17']); assert.strictEqual(m.workdays, 0);
m = month('2026-12', lv, END, { set: { leaveHours: 'planned' } });
assert.strictEqual(m.doneMin, H(7)); assert.strictEqual(m.workdays, 0);
// 時間のある休みと重なる勤務は「？」。重ならない勤務はそのまま数える
m = month('2026-12', [ev('休み', '2026-12-16T10:00', '2026-12-16T18:00'), ev('出勤', '2026-12-16T12:00', '2026-12-16T14:00'), ev('出勤', '2026-12-16T19:00', '2026-12-16T21:00')], END);
assert.deepStrictEqual(m.qDates, ['2026-12-16']); assert.strictEqual(m.doneMin, H(2));

// 端のケース（I章）: 月末をまたぐ夜勤は始まった日の月。12/31 22:00 開始は12月
const jul = [ev('夜勤', '2027-07-31T17:00', '2027-08-01T10:00')];
assert.strictEqual(month('2027-07', jul, END).satDoneMin, H(17)); assert.strictEqual(month('2027-08', jul, END).entries.length, 0);
const dec31 = [ev('出勤', '2026-12-31T22:00', '2027-01-01T06:00')];
assert.strictEqual(month('2026-12', dec31, END).doneMin, H(7)); assert.strictEqual(month('2027-01', dec31, END).doneMin, 0);
// 月をまたぐ終日の休みは、それぞれの月の日だけ
const span = [allDay('休み', '2026-12-30', '2027-01-03')];
assert.deepStrictEqual(month('2026-12', span, END).dates, ['2026-12-30', '2026-12-31']);
assert.deepStrictEqual(month('2027-01', span, END).dates, ['2027-01-01', '2027-01-02']);
// 予定が1本も無い月は0
m = month('2027-03', [], END); assert.strictEqual(m.doneMin, 0); assert.strictEqual(L.monthNumbers(m, 130).remainMin, H(130));

// アプリの記録（edits）がある予定は、記録が正。読み直しで上書きしない
const fix = ev('出勤', '2026-12-17T14:00', '2026-12-17T22:00');
m = month('2026-12', [fix], END, { edits: { [fix.id]: { date: '2026-12-17', actual: { kind: 'gh', start: '2026-12-17T14:00:00+09:00', end: '2026-12-17T20:00:00+09:00' }, source: 'calendar', write: { state: 'ok' } } } });
assert.strictEqual(m.doneMin, H(6)); assert.strictEqual(m.entries[0].edited, true);
// 行かなかった（off）にした勤務は数えない。時刻は元のまま持つ
m = month('2026-12', [fix], END, { edits: { [fix.id]: { date: '2026-12-17', actual: { kind: 'off' }, source: 'calendar', write: { state: 'ok' } } } });
assert.strictEqual(m.doneMin, 0); assert.strictEqual(m.entries[0].s, '2026-12-17T14:00');
// まだカレンダーに書けていない「足した予定」は数える。書けた後で消えた予定は数えない
m = month('2026-12', [], END, { edits: { 'add-1': { date: '2026-12-17', original: {}, actual: { kind: 'gh', start: '2026-12-17T10:00:00+09:00', end: '2026-12-17T12:00:00+09:00' }, source: 'added', write: { state: 'failed' } } } });
assert.strictEqual(m.doneMin, H(2)); assert.strictEqual(m.failCount, 1);
m = month('2026-12', [], END, { edits: { gone1: { date: '2026-12-17', original: { title: '出勤', start: '2026-12-17T10:00:00+09:00', end: '2026-12-17T12:00:00+09:00' }, actual: { kind: 'gh', start: '2026-12-17T10:00:00+09:00', end: '2026-12-17T12:00:00+09:00' }, source: 'calendar', write: { state: 'ok' } } } });
assert.strictEqual(m.doneMin, 0); assert.strictEqual(m.goneCount, 1);

// #16 済み132時間 → Lv27・戦士。「次のレベルまで あと3時間」
assert.strictEqual(L.levelOf(H(132)), 27); assert.strictEqual(L.JOBS[L.jobIdx(27)].name, '戦士'); assert.strictEqual(L.fmtHM(L.toNextLevel(H(132))), '3時間');
assert.strictEqual(L.levelOf(0), 1); assert.strictEqual(L.levelOf(H(4.99)), 1); assert.strictEqual(L.levelOf(H(5)), 2);
assert.deepStrictEqual([1, 25, 26, 78, 156, 234, 312, 999].map(lv => L.JOBS[L.jobIdx(lv)].id), ['minarai', 'minarai', 'senshi', 'kenshi', 'kishi', 'seikishi', 'yusha', 'yusha']);
assert.deepStrictEqual([0, 49.9, 50, 200, 500, 1000].map(h => L.PETS[L.petIdx(H(h))].name), ['コロン', 'コロン', 'ピコ', 'ピコル', 'ピコラス', 'ピコラード']);
assert.strictEqual(L.xpMin({ '2026-11': { doneMin: 600 }, '2026-12': { doneMin: 120 }, '2027-01': { doneMin: 60 }, '2027-02': { doneMin: 999 } }, '2026-12', '2027-01'), 180);
// #17 132時間を120時間に直す → 6体目の HP は残り10時間
let b = L.bossState(L.bossHp(130), H(120));
assert.strictEqual(b.cur, 5); assert.strictEqual(b.left[5], H(10)); assert.deepStrictEqual(b.left.slice(0, 5), [0, 0, 0, 0, 0]);
b = L.bossState(L.bossHp(130), H(62));
assert.strictEqual(b.cur, 3); assert.strictEqual(b.left[3], H(8)); assert.strictEqual(b.left[4], H(30));
b = L.bossState(L.bossHp(130), H(10)); assert.strictEqual(b.cur, 1);      // ちょうど地点なら倒した
b = L.bossState(L.bossHp(130), H(138)); assert.strictEqual(b.cur, 6); assert.strictEqual(b.overMin, H(8));
// #18 ボスのHP: 130 → 10・15・20・25・30・30。120・100・140 はボスの章の例のとおり
assert.deepStrictEqual(L.bossHp(130), [10, 15, 20, 25, 30, 30]);
assert.deepStrictEqual(L.bossPoints(L.bossHp(130)), [10, 25, 45, 70, 100, 130]);
assert.deepStrictEqual(L.bossHp(120), [9.5, 14, 18.5, 23, 27.5, 27.5]);
assert.deepStrictEqual(L.bossHp(100), [7.5, 11.5, 15.5, 19.5, 23, 23]);
assert.deepStrictEqual(L.bossHp(140), [10.5, 16, 21.5, 27, 32.5, 32.5]);
for (let t = 60; t <= 200; t += 5) { const hp = L.bossHp(t); assert.strictEqual(hp.reduce((a, c) => a + c, 0), t); assert.ok(hp.every(h => h >= 0.5 && h * 2 === Math.floor(h * 2))); }
assert.strictEqual(L.bossHp(130, [1, 1, 1, 1, 1, 100]).reduce((a, c) => a + c, 0), 130);
// #19 2026年12月は街5つ（5・7・7・7・5日）、2027年1月は街4つ（9・7・7・8日）
assert.deepStrictEqual(L.weeks('2026-12').map(w => w.days), [5, 7, 7, 7, 5]);
assert.deepStrictEqual(L.weeks('2027-01').map(w => w.days), [9, 7, 7, 8]);
assert.deepStrictEqual(L.weeks('2027-02').map(w => w.days), [6, 7, 7, 8]);
for (let y = 2026; y <= 2031; y++) for (let mo = 1; mo <= 12; mo++) { const wk = L.weeks(y + '-' + L.pad(mo)); assert.ok(wk.length === 4 || wk.length === 5); assert.strictEqual(wk.reduce((a, w) => a + w.days, 0), L.daysInMonth(y + '-' + L.pad(mo))); }

// ゴールド・ポーション・次のクエスト・言い方
m = month('2026-12', [ev('夜勤', '2026-12-19T17:00', '2026-12-20T10:00'), ev('出勤', '2026-12-16T10:00', '2026-12-16T18:00')], END);
assert.strictEqual(L.otMin(m, SET), H(17)); assert.strictEqual(L.goldYen(H(17), 1271), 21600); assert.strictEqual(L.goldYen(H(17), null), null);
assert.strictEqual(L.otMin(Object.assign({}, m, { doneMin: H(133) }), Object.assign({}, SET, { overtimeScope: 'satNightPlusOver' })), H(20));
assert.deepStrictEqual(L.potionLeft(8, '2026-10-31', ['2026-10-30', '2026-11-05', '2026-11-05', '2026-12-08', '2026-12-20'], '2026-12-14'), { left: 6, used: 2, days: ['2026-11-05', '2026-12-08'] });
assert.strictEqual(L.potionLeft(null, null, [], '2026-12-14'), null);
m = month('2026-12', [ev('出勤', '2026-12-15T14:00', '2026-12-15T22:00'), ev('夜勤', '2026-12-19T17:00', '2026-12-20T10:00'), allDay('休み', '2026-12-14', '2026-12-15')], '2026-12-14T09:00');
let q = L.nextQuest([m], '2026-12-14T09:00'); assert.strictEqual(q.date, '2026-12-15'); assert.strictEqual(q.now, false);
q = L.nextQuest([m], '2026-12-15T15:00'); assert.strictEqual(q.now, true); assert.strictEqual(q.e, '2026-12-15T22:00');
q = L.nextQuest([m], '2026-12-15T22:00'); assert.strictEqual(q.date, '2026-12-19');
assert.strictEqual(L.nextQuest([m], '2026-12-21T00:00'), null);
assert.strictEqual(L.fmtHM(735), '12時間15分'); assert.strictEqual(L.fmtHM(720), '12時間'); assert.strictEqual(L.fmtHM(0), '0時間');
assert.strictEqual(L.fmtDate('2026-12-15'), '12/15（火）'); assert.strictEqual(L.fmtRange('2026-12-19T17:00', '2026-12-20T10:00'), '17:00〜翌10:00');
assert.strictEqual(L.fmtRange('2026-12-15T14:00', '2026-12-15T22:00'), '14:00〜22:00');
// #29 端末の時間帯が日本でなくても、日付・曜日・土曜の判定は変わらない（このファイルを TZ を変えて回す）
assert.strictEqual(L.dow('2026-12-19'), 6); assert.strictEqual(L.bucket('night', '2026-12-19'), 'sat'); assert.strictEqual(L.bucket('night', '2026-12-18'), 'gh');
assert.strictEqual(L.msToWall(Date.UTC(2026, 11, 18, 15, 30)), '2026-12-19T00:30');

// ===== 宝箱（給料明細）。金額はぜんぶ作りもの =====
// 言い換え表: 空白・「・」・「非課税」を外して当てる。表に無ければ null
assert.strictEqual(L.payWord('基本給'), '報酬の金貨'); assert.strictEqual(L.payWord('非課税通勤手当'), '旅の路銀'); assert.strictEqual(L.payWord('通勤手当'), '旅の路銀');
assert.strictEqual(L.payWord('子ども・子育て支援金'), '若き芽の支援金'); assert.strictEqual(L.payWord('普通 残業'), '夜の戦利品'); assert.strictEqual(L.payWord('なぞの手当'), null);
assert.strictEqual(L.payWord('年末調整（還付）'), '年の終わりの精算'); assert.strictEqual(L.payWord('toString'), null);
// 読み取った形をそろえる（金額は数字だけ。読めない欄は null）
let slip = L.slipNorm({ payMonth: '2026-11', payDate: '2026-11-30', cutoff: '2026-10-31', workdays: '20', leaveRemain: 9, pay: [{ name: '基本給', amount: '200,000' }, { name: '普通残業', amount: 30000 }, { name: '', amount: null }],
  deduct: [{ name: '健康保険', amount: 10000 }, { name: '所得税', amount: null }], payTotal: 230000, deductTotal: null, net: '２２００００円' });
assert.strictEqual(slip.pay.length, 2); assert.strictEqual(slip.pay[0].amount, 200000); assert.strictEqual(slip.deduct[1].amount, null); assert.strictEqual(slip.net, 220000); assert.strictEqual(slip.workdays, 20);
assert.strictEqual(L.slipNorm({ payMonth: '2026-13', payDate: '2026-02-30' }).payMonth, null); assert.strictEqual(L.slipNorm({ payDate: '2026-02-30' }).payDate, null); assert.deepStrictEqual(L.slipNorm(null).pay, []);
assert.strictEqual(L.num('-1,234'), -1234); assert.strictEqual(L.num('△500'), -500); assert.strictEqual(L.num(''), null); assert.strictEqual(L.num('abc'), null);
// #20 「11月分」締日 10/31 → 対象月は10月。締日が無ければ前の月（の末日）
assert.strictEqual(L.slipWorkMonth('2026-11', '2026-10-31'), '2026-10'); assert.strictEqual(L.slipWorkMonth('2026-11', null), '2026-10'); assert.strictEqual(L.slipWorkMonth('2026-11', '2026-11-15'), '2026-11');
assert.strictEqual(L.slipCutoff('2026-11', null), '2026-10-31'); assert.strictEqual(L.slipCutoff('2027-03', null), '2027-02-28');
let doc = L.slipDoc(slip, ['a1', 'a2', 'a3'], 'T', 'ai');
assert.strictEqual(doc.workMonth, '2026-10'); assert.strictEqual(doc.cutoff, '2026-10-31'); assert.strictEqual(doc.deductTotal, 10000); assert.strictEqual(doc.deduct.length, 1); assert.deepStrictEqual(doc.photos, ['a1', 'a2']);
assert.deepStrictEqual(Object.keys(doc).sort(), ['cutoff', 'deduct', 'deductTotal', 'leaveRemain', 'net', 'pay', 'payDate', 'payMonth', 'payTotal', 'photos', 'readBy', 'savedAt', 'workMonth', 'workdays']);
// 10月の勤務日数と比べる（D-10: 1日に何本あっても1日。夜勤は始まった日で1日）
const OCT = [ev('出勤', '2026-10-05T10:00', '2026-10-05T18:00'), ev('出勤', '2026-10-06T14:00', '2026-10-06T18:30'), ev(ME + '｜外部訪問', '2026-10-06T18:30', '2026-10-06T20:30'),
  ev('夜勤', '2026-10-10T17:00', '2026-10-11T10:00'), ev('夜勤', '2026-10-17T17:00', '2026-10-18T10:00'), ev('有休', '2026-10-20T10:00', '2026-10-20T18:00'), ev('有休', '2026-10-20T19:00', '2026-10-20T20:00'), allDay('休み', '2026-10-21', '2026-10-22')];
const mOct = month('2026-10', OCT, '2026-12-14T09:00');
assert.strictEqual(mOct.workdays, 4); assert.strictEqual(mOct.workdaysWithLeave, 5); assert.strictEqual(mOct.satDoneMin, H(34));
assert.deepStrictEqual(L.checkWorkdays(4, mOct, null), { slip: 4, without: 4, withLeave: 5, learn: 'withoutLeave', mine: 4, state: 'ok' });
assert.strictEqual(L.checkWorkdays(5, mOct, null).learn, 'withLeave'); assert.strictEqual(L.checkWorkdays(5, mOct, null).state, 'ok');
let cw = L.checkWorkdays(7, mOct, null); assert.strictEqual(cw.state, 'ng'); assert.strictEqual(cw.both, true); assert.strictEqual(cw.learn, null);
assert.strictEqual(L.checkWorkdays(5, mOct, 'withoutLeave').state, 'ng'); assert.strictEqual(L.checkWorkdays(5, mOct, 'withLeave').state, 'ok');
assert.strictEqual(L.checkWorkdays(null, mOct, null).state, 'none'); assert.strictEqual(L.checkWorkdays(4, null, null).why, 'norecord');
// #21 足し算が合わない読み取り → 合わない行が出る（保存はできる）
assert.deepStrictEqual(L.slipSums({ pay: [{ name: 'a', amount: 200000 }, { name: 'b', amount: 30000 }], deduct: [{ name: 'c', amount: 10000 }], payTotal: 230000, deductTotal: 10000, net: 220000 }), []);
let bad = L.slipSums({ pay: [{ name: 'a', amount: 200000 }, { name: 'b', amount: 29000 }], deduct: [{ name: 'c', amount: 10000 }], payTotal: 230000, deductTotal: 10000, net: 219000 });
assert.deepStrictEqual(bad.map(x => [x.what, x.diff]), [['pay', -1000], ['net', 1000]]);
assert.deepStrictEqual(L.slipSums({ pay: [{ name: 'a', amount: 1 }], deduct: [], payTotal: null, deductTotal: null, net: null }), []);
// 2回に分けて読んだ時: 同じ行は1回
let mg = L.slipMerge(L.slipNorm({ payMonth: '2026-11', pay: [{ name: '基本給', amount: 1 }], deduct: [] }), L.slipNorm({ payMonth: null, net: 5, pay: [{ name: '基本給', amount: 1 }, { name: '食事手当', amount: 2 }], deduct: [{ name: '所得税', amount: 3 }] }));
assert.strictEqual(mg.payMonth, '2026-11'); assert.strictEqual(mg.net, 5); assert.strictEqual(mg.pay.length, 2); assert.strictEqual(mg.deduct.length, 1);
// #22 最初の1枚 → 比べる明細がまだ無い（null）。2枚目からは変わった項目と手取りの差
assert.strictEqual(L.slipDiff(doc, null), null);
let df = L.slipDiff({ pay: [{ name: '基本給', amount: 200000 }, { name: '普通残業', amount: 33000 }, { name: '賞与', amount: 5000 }], deduct: [{ name: '所得税', amount: 4000 }], net: 234000 },
  { pay: [{ name: '基本給', amount: 200000 }, { name: '普通残業', amount: 30000 }, { name: '食事手当', amount: 2000 }], deduct: [{ name: '所得税', amount: 3800 }], net: 228200 });
assert.strictEqual(df.net, 5800);
assert.deepStrictEqual(df.items.map(x => [x.name, x.diff]), [['普通残業', 3000], ['賞与', 5000], ['食事手当', -2000], ['所得税', 200]]);
// 残業単価: 確認済みの月だけ・その月を除いた平均。#23 残業0時間の月に普通残業あり → 単価に使わず「残業時間が見つからない」
assert.strictEqual(L.slipOt(doc), 30000); assert.strictEqual(L.slipOt({ pay: [{ name: '基本給', amount: 1 }] }), null);
const RL = [{ ym: '2026-09', amount: 20000, otMin: H(17), confirmed: true }, { ym: '2026-10', amount: 40000, otMin: H(34), confirmed: true }, { ym: '2026-11', amount: 30000, otMin: 0, confirmed: true }, { ym: '2026-08', amount: 99999, otMin: H(17), confirmed: false }];
let rt = L.rateOf(RL); assert.strictEqual(rt.n, 2); assert.ok(Math.abs(rt.rate - 20000 / 17) < 1e-9); assert.strictEqual(L.rateOf([]).rate, null);
assert.strictEqual(L.rateOf(RL, '2026-09').n, 1);
let co = L.checkOt('2026-11', RL); assert.strictEqual(co.state, 'ng'); assert.strictEqual(co.kind, 'nohours');
co = L.checkOt('2026-10', RL); assert.strictEqual(co.state, 'ok'); assert.strictEqual(co.pred, 40000); assert.strictEqual(co.outlier, false);
co = L.checkOt('2026-10', [RL[0], Object.assign({}, RL[1], { amount: 44100 })]); assert.strictEqual(co.state, 'ng'); assert.strictEqual(co.kind, 'diff'); assert.strictEqual(co.about, 4100); assert.strictEqual(co.more, true);
co = L.checkOt('2026-10', [RL[0], Object.assign({}, RL[1], { amount: 36500 })]); assert.strictEqual(co.state, 'ok');             // 1割未満はそのまま
co = L.checkOt('2026-10', [RL[0], Object.assign({}, RL[1], { amount: 20000 })]); assert.strictEqual(co.more, false); assert.strictEqual(co.about, 20000); assert.strictEqual(co.outlier, true);   // 3割以上外れたら「数え方が合ってないかも」
co = L.checkOt('2026-10', [RL[1]]); assert.strictEqual(co.state, 'learn');                                                       // 単価がまだ無い → この明細で覚える
co = L.checkOt('2026-10', [Object.assign({}, RL[1], { confirmed: false })]); assert.strictEqual(co.state, 'needconfirm');
co = L.checkOt('2026-10', [RL[0], { ym: '2026-10', amount: null, otMin: 0, confirmed: true }]); assert.strictEqual(co.state, 'zero');
co = L.checkOt('2026-10', [RL[0], { ym: '2026-10', amount: null, otMin: H(17), confirmed: true }]); assert.strictEqual(co.kind, 'diff'); assert.strictEqual(co.more, false);
assert.strictEqual(L.rateOf([RL[0], Object.assign({}, RL[1], { skip: true })]).n, 1);
// もらえる日（F-6）: 基本は翌月の末日。前の明細が、末日が土日の時に前の金曜に出ていたら同じようにする
assert.deepStrictEqual(L.payDay('2026-12', []), { date: null, text: '1月末ごろ' });
assert.deepStrictEqual(L.payDay('2026-11', [{ payDate: '2026-11-30' }]), { date: '2026-12-31', text: '12月31日（木）ごろ' });
assert.deepStrictEqual(L.payDay('2026-12', [{ payDate: '2026-11-30' }]), { date: null, text: '1月末ごろ' });                    // 1/31 は日曜。ずれ方がまだ分からない
assert.deepStrictEqual(L.payDay('2026-12', [{ payDate: '2026-10-30' }, { payDate: '2026-11-30' }]), { date: '2027-01-29', text: '1月29日（金）ごろ' });   // 10/31(土) → 10/30(金) に出ていた
assert.deepStrictEqual(L.payDay('2026-12', [{ payDate: '2026-09-25' }, { payDate: '2026-11-25' }]), { date: '2027-01-25', text: '1月25日（月）ごろ' });
// #24 有休の予定が同じ日に2本 → ポーションは1本だけ減る
assert.deepStrictEqual(mOct.leaveDates, ['2026-10-20']);
assert.strictEqual(L.potionLeft(9, '2026-09-30', mOct.leaveDates, '2026-12-14').left, 8);

console.log('logic ok  TZ=' + (process.env.TZ || '(none)'));
