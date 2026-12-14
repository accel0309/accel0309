// 日本時間の判定（端末の時間帯を変えても同じ答えになること）
const assert = require('assert');
const T = require('../tomori/js/time.js');
// 朝5:00（日本時間）の予定は、UTC では前の日の 20:00。日付が前の日にならないこと
assert.strictEqual(T.isoToWall('2026-12-22T20:00:00Z'), '2026-12-23T05:00');
assert.strictEqual(T.isoToWall('2026-12-23T05:00:00+09:00'), '2026-12-23T05:00');
assert.strictEqual(T.isoToWall('2026-12-22T12:00:00-08:00'), '2026-12-23T05:00');
assert.strictEqual(T.dateOf(T.isoToWall('2026-12-22T20:00:00Z')), '2026-12-23');
assert.strictEqual(T.dow('2026-12-23'), 3);            // 水曜
assert.strictEqual(T.dow('2026-12-05'), 6);            // 土曜
// 月末・年末をまたぐ
assert.strictEqual(T.isoToWall('2026-12-31T15:30:00Z'), '2027-01-01T00:30');
assert.strictEqual(T.addDays('2026-12-31', 1), '2027-01-01');
assert.strictEqual(T.addDays('2027-03-01', -1), '2027-02-28');
// 行って戻る
assert.strictEqual(T.msToWall(T.wallToMs('2026-12-23T05:00')), '2026-12-23T05:00');
assert.strictEqual(T.wallToMs('2026-12-23T05:00'), Date.parse('2026-12-22T20:00:00Z'));
console.log('time ok  TZ=' + (process.env.TZ || '(none)'));
