// 本体の計算のテスト（見本は作り物。名前は「じぶん」「べつの人」）
const assert = require('assert');
globalThis.QCFG = { me: 'じぶん' };
const L = require('../tomori/js/logic.js');
const SET = { target: 130, breakRule: 'gh8', leaveCount: 'zero', otScope: 'sat', satNap: 0, crossMonth: 'start' };
let n = 0;
const ev = (title, s, e, extra) => Object.assign({ id: 'e' + (++n), summary: title, start: { dateTime: s + ':00+09:00' }, end: { dateTime: e + ':00+09:00' } }, extra || {});
const allDay = (title, sd, ed) => ({ id: 'e' + (++n), summary: title, start: { date: sd }, end: { date: ed } });
const month = (ym, raws) => ({ ym, events: L.eventsForMonth(ym, raws.map(L.normEvent)), edits: {}, decisions: {} });
const H = m => m / 60;

// 1. 種類の判定（上から順に最初に当たった1つ）
const K = (t, d) => L.classify(t, d || '2026-12-02', {});
assert.strictEqual(K('出勤（なし）'), 'void');
assert.strictEqual(K('有休'), 'leave');
assert.strictEqual(K('休み'), 'off');
assert.strictEqual(K('じぶん｜外部訪問'), 'ext');
assert.strictEqual(K('外部支援（訪問ヘルパー）'), 'ext');
assert.strictEqual(K('訪問看護'), 'unknown');                    // 名前なしの「訪問」は数えない
assert.strictEqual(K('夜勤', '2026-12-05'), 'sat');              // 土曜に始まる夜勤
assert.strictEqual(K('じぶん｜夜勤', '2026-12-04'), 'gh');        // 土曜以外の夜勤は GH
assert.strictEqual(K('出勤'), 'gh'); assert.strictEqual(K('じぶん｜GH勤務'), 'gh'); assert.strictEqual(K('じぶん｜通院同行（午後）'), 'gh');
assert.strictEqual(K('研修'), 'unknown');
assert.strictEqual(L.classify('研修', '2026-12-02', { '研修': 'gh' }), 'gh');
assert.strictEqual(L.classify('研修', '2026-12-02', { '研修': 'none' }), 'notmine');
// 2. 自分の予定だけ
assert.strictEqual(L.isMine('じぶん｜GH勤務'), true); assert.strictEqual(L.isMine('出勤'), true);
assert.strictEqual(L.isMine('べつの人｜夜勤（代勤：じぶん）'), false);
assert.strictEqual(L.normEvent(ev('べつの人｜GH勤務', '2026-12-02T09:00', '2026-12-02T17:00')), null);
// 3. 朝5:00（UTCでは前の日）が前の日にならない
assert.strictEqual(L.normEvent({ id: 'z', summary: '出勤', start: { dateTime: '2026-12-22T20:00:00Z' }, end: { dateTime: '2026-12-23T04:00:00Z' } }).s, '2026-12-23T05:00');

// 4. 1か月の集計
const raws = [
  ev('出勤', '2026-12-01T14:00', '2026-12-01T18:30'), ev('じぶん｜外部訪問', '2026-12-01T18:30', '2026-12-01T20:30'), ev('出勤', '2026-12-01T20:30', '2026-12-01T22:00'),  // GH 6h（休憩なし）＋外部2h
  ev('出勤', '2026-12-02T14:00', '2026-12-02T22:00'),                                   // 8h → 休憩1h引いて7h
  ev('出勤', '2026-12-03T14:00', '2026-12-03T22:00'), ev('じぶん｜通院同行', '2026-12-03T15:00', '2026-12-03T16:00'),   // 重なりは二重に数えない → 7h
  ev('夜勤', '2026-12-05T17:00', '2026-12-06T10:00'),                                   // 土曜夜勤 17h（別の枠）
  ev('じぶん｜夜勤', '2026-12-08T17:00', '2026-12-09T10:00'),                           // 火曜の夜勤は GH 17h → 16h
  ev('べつの人｜GH勤務', '2026-12-09T09:00', '2026-12-09T17:00'),                        // 使わない
  ev('有休', '2026-12-10T14:00', '2026-12-10T22:00'),
  ev('休み', '2026-12-11T14:00', '2026-12-11T22:00'), ev('出勤', '2026-12-11T20:00', '2026-12-11T23:00'),   // 休みと重なる勤務 → ？
  ev('出勤', '2026-12-16T14:00', '2026-12-16T22:00'),                                   // これから（予定）
  ev('夜勤', '2026-12-19T17:00', '2026-12-20T10:00'),                                   // これからの土曜夜勤
  allDay('休み', '2026-12-25', '2026-12-29'), ev('じぶん｜外部訪問', '2026-12-28T18:30', '2026-12-28T20:30'),  // 終日の休みの日に残った勤務 → ？
  ev('研修', '2026-12-30T10:00', '2026-12-30T12:00')                                    // 知らないタイトル → ？
];
const m12 = month('2026-12', raws);
let r = L.computeMonth(m12, null, SET, {}, '2026-12-14T12:00');
assert.strictEqual(H(r.done130), 8 + 7 + 7 + 16);        // 38
assert.strictEqual(H(r.plan130), 7);
assert.deepStrictEqual(r.sat.map(H), [17, 17]); assert.deepStrictEqual(r.satN, [1, 1]);
assert.strictEqual(r.extN, 1);
assert.deepStrictEqual(r.leaveDates, ['2026-12-10']);
assert.deepStrictEqual(r.qDates, ['2026-12-11', '2026-12-28']);
assert.strictEqual(r.unknown.length, 1);
assert.deepStrictEqual(r.items.filter(i => i.allDay).map(i => i.date), ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28']);   // 12/29 は入れない
assert.strictEqual(r.days['2026-12-01'].brk, 0); assert.strictEqual(r.days['2026-12-02'].brk, 60);
assert.strictEqual(r.next.s, '2026-12-16T14:00');
// 有給の日を予定の時間ぶん入れる設定
assert.strictEqual(H(L.computeMonth(m12, null, Object.assign({}, SET, { leaveCount: 'sched' }), {}, '2026-12-14T12:00').done130), 38 + 7);
// 休憩を引かない設定
assert.strictEqual(H(L.computeMonth(m12, null, Object.assign({}, SET, { breakRule: 'none' }), {}, '2026-12-14T12:00').done130), 8 + 8 + 8 + 17);
// 土曜夜勤の仮眠を2時間引く設定
assert.deepStrictEqual(L.computeMonth(m12, null, Object.assign({}, SET, { satNap: 120 }), {}, '2026-12-14T12:00').sat.map(H), [15, 15]);
// 「？」を「勤務した」と決めたら数える
m12.decisions['2026-12-28'] = 'worked';
r = L.computeMonth(m12, null, SET, {}, '2026-12-31T23:59');
assert.strictEqual(H(r.done130), 38 + 7 + 2); assert.deepStrictEqual(r.qDates, ['2026-12-11']);

// 5. 月末をまたぐ夜勤（2027-07-31 は土曜）
const jul = month('2027-07', [ev('夜勤', '2027-07-31T17:00', '2027-08-01T10:00'), ev('じぶん｜夜勤', '2027-07-30T17:00', '2027-07-31T10:00')]);
const aug = month('2027-08', [ev('出勤', '2027-08-02T14:00', '2027-08-02T22:00')]);
let a = L.computeMonth(jul, null, SET, {}, '2027-08-10T12:00'), b = L.computeMonth(aug, jul, SET, {}, '2027-08-10T12:00');
assert.deepStrictEqual([H(a.sat[0]), H(a.done130), H(b.sat[0]), H(b.done130)], [17, 16, 0, 7]);          // 始まった日の月（最初の値）
const END = Object.assign({}, SET, { crossMonth: 'end' });
a = L.computeMonth(jul, null, END, {}, '2027-08-10T12:00'); b = L.computeMonth(aug, jul, END, {}, '2027-08-10T12:00');
assert.deepStrictEqual([H(a.sat[0]), H(a.done130), H(b.sat[0]), H(b.done130)], [0, 16, 17, 7]);           // 終わった日の月
assert.strictEqual(b.items.filter(i => i.carry).length, 1); assert.deepStrictEqual(b.satN, [1, 0]);
// 前の月から続く勤務と重なる予定は二重に数えない
const sep = month('2027-09', [ev('じぶん｜夜勤', '2027-09-30T17:00', '2027-10-01T10:00')]);
const oct = month('2027-10', [ev('出勤', '2027-10-01T09:00', '2027-10-01T13:00')]);
assert.strictEqual(H(L.computeMonth(oct, sep, SET, {}, '2027-10-05T12:00').done130), 3);

// 6. アプリで直した予定: 実際を正とし、元の予定は控える
const m2 = month('2026-12', [ev('出勤', '2026-12-02T14:00', '2026-12-02T22:00')]);
const id = Object.keys(m2.events)[0];
m2.edits[id] = { st: 'work', k: null, s: '2026-12-02T14:00', e: '2026-12-02T21:00', sync: 'ok', orig: { title: '出勤', s: '2026-12-02T14:00', e: '2026-12-02T22:00', color: null }, cal: { title: '出勤', s: '2026-12-02T14:00', e: '2026-12-02T21:00' } };
m2.events[id].e = '2026-12-02T21:00';
r = L.computeMonth(m2, null, SET, {}, '2026-12-14T12:00');
assert.strictEqual(H(r.done130), 7); assert.strictEqual(r.items[0].plan.e, '2026-12-02T22:00'); assert.strictEqual(r.conflicts, 0);
m2.events[id].e = '2026-12-02T20:00';                       // カレンダー側があとで変わった
assert.strictEqual(L.computeMonth(m2, null, SET, {}, '2026-12-14T12:00').conflicts, 1);
delete m2.events[id];                                        // カレンダーから消えた → 数えない
r = L.computeMonth(m2, null, SET, {}, '2026-12-14T12:00');
assert.deepStrictEqual([r.orphans, r.done130], [1, 0]);

// 7. レベル・ボスのHP
assert.strictEqual(L.levelOf(0), 1); assert.strictEqual(L.levelOf(130 * 60), 27); assert.strictEqual(L.jobIdx(26), 1); assert.strictEqual(L.JOBS[5].id, 'yusha');
assert.deepStrictEqual(L.bossHp(130), [10, 15, 20, 25, 30, 30]);
assert.deepStrictEqual(L.bossHp(120), [9.5, 14, 18.5, 23, 27.5, 27.5]);
assert.deepStrictEqual(L.bossPoints(L.bossHp(130)), [10, 25, 45, 70, 100, 130]);
for (let t = 40; t <= 200; t += 2.5) assert.strictEqual(L.bossHp(t).reduce((x, y) => x + y, 0), Math.round(t * 2) / 2);
assert.deepStrictEqual(L.bossState(L.bossHp(130), 62 * 60), { idx: 3, hp: 1500, left: 480, defeated: 3, over: 0 });
assert.strictEqual(L.bossState(L.bossHp(130), 140 * 60).over, 600);

// 8. 明細
const slip = { earn: [{ n: '基本給', a: 1000 }, { n: '普通残業', a: 340 }], ded: [{ n: '健康保険', a: 100 }], earnTotal: 1340, dedTotal: 100, net: 1240, workDays: 20, leaveLeft: 8, closeDate: '2026-11-30', payDate: '2026-12-25' };
assert.deepStrictEqual(L.sumCheck(slip), []);
assert.strictEqual(L.sumCheck(Object.assign({}, slip, { net: 1200 })).length, 1);
assert.strictEqual(L.fantasyName('基本給'), '報酬の金貨'); assert.strictEqual(L.fantasyName('深夜手当'), null); assert.strictEqual(L.fantasyName('深夜手当', true), '月夜の手当');
const sums = { '2026-11': { s: 34 * 60, d: 120 * 60, t: 130 } };
assert.strictEqual(L.rateInfo({ '2026-11': slip }, sums, {}, 'sat').rate, null);                     // 確認済みでない月は単価に使わない
assert.strictEqual(L.rateInfo({ '2026-11': slip }, sums, { '2026-11': true }, 'sat').rate, 10);
assert.strictEqual(L.rateInfo({ '2026-11': Object.assign({}, slip, { otMin: 17 * 60 }) }, sums, {}, 'sat').rate, 20);   // 手で入れた残業時間
let pc = L.payChecks(slip, { daysNoLeave: 20, daysWithLeave: 21, attMode: null, prev: null, otMin: 34 * 60, rateOthers: 10 });
assert.deepStrictEqual([pc.days.st, pc.learn, pc.prev.st, pc.ot.st], ['ok', 'noLeave', 'na', 'ok']);
pc = L.payChecks(slip, { daysNoLeave: 19, daysWithLeave: 19, attMode: 'noLeave', prev: Object.assign({}, slip, { earn: [{ n: '基本給', a: 900 }] }), otMin: 34 * 60, rateOthers: 15 });
assert.deepStrictEqual([pc.days.st, pc.prev.st, pc.ot.st, pc.allOk], ['ng', 'ng', 'ng', false]);
assert.strictEqual(L.latestSlip({ '2026-11': slip }).close, '2026-11-30');
assert.strictEqual(L.payDayGuess({}, '2027-01').text, '1月末ごろ');
assert.strictEqual(L.payDayGuess({ '2026-11': slip }, '2027-01').text, '1月25日（月）ごろ');
console.log('logic ok');
