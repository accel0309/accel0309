// データの入れ物（仕様 01・B章）の確かめ。見本はすべて作りもの
const assert = require('assert');
const ST = require('../tomori/js/store.js');

// 手元の控え → サーバー の順に届く、作りものの入れ物
function fakeCol(script) {
  const col = { writes: [], unsubbed: 0 };
  col.onSnapshot = (cb, errCb) => {
    script.forEach(s => setTimeout(() => {
      if (s.error) return errCb({ code: s.error });
      cb({ metadata: { fromCache: !!s.cache }, docs: Object.keys(s.docs || {}).map(id => ({ id, data: () => s.docs[id] })) });
    }, s.at || 0));
    return () => { col.unsubbed++; };
  };
  col.doc = id => ({
    set: d => { col.writes.push(['set', id, d]); return Promise.resolve(); },
    delete: () => { col.writes.push(['del', id]); return Promise.resolve(); }
  });
  return col;
}

(async () => {
  // キーは1段。月つきのキーは YYYY-MM だけ
  assert.strictEqual(ST.key.cal('2026-12'), 'cal-2026-12');
  assert.strictEqual(ST.key.edits('2026-12'), 'edits-2026-12');
  assert.strictEqual(ST.key.month('2027-01'), 'month-2027-01');
  assert.strictEqual(ST.key.payslip('2026-11'), 'payslip-2026-11');
  assert.strictEqual(ST.key.world('2026-12'), 'world-2026-12');
  assert.strictEqual(ST.key.loop(2), 'world-loop-2');
  assert.throws(() => ST.key.cal('2026-13'));
  assert.throws(() => ST.key.cal('2026/12'));
  assert.throws(() => ST.key.loop(0));
  Object.values(ST.key).forEach(f => { const k = f === ST.key.loop ? f(1) : f('2026-12'); assert.strictEqual(k.indexOf('/'), -1); assert.strictEqual(ST.check(k, {}), null); });
  assert.deepStrictEqual(ST.parse('cal-2026-12'), { kind: 'cal', ym: '2026-12' });
  assert.deepStrictEqual(ST.parse('world-loop-3'), { kind: 'loop', n: 3 });
  assert.deepStrictEqual(ST.parse('world-2027-02'), { kind: 'world', ym: '2027-02' });
  assert.deepStrictEqual(ST.parse('profile'), { kind: 'profile' });
  assert.strictEqual(ST.parse('stage0'), null);
  assert.strictEqual(ST.parse('cal-2026-00'), null);

  // 書く前の確かめ: 段を増やしたキー・使えない文字・大きすぎる文書はだめ
  assert.strictEqual(ST.check('cal/2026-12', {}), 'key');
  assert.strictEqual(ST.check('メモ', {}), 'key');
  assert.strictEqual(ST.check('', {}), 'key');
  assert.strictEqual(ST.check('a-b_c.d:e@f+g', {}), null);
  assert.strictEqual(ST.bytes({ a: 'あ' }), 11);   // {"a":""} が8、あ が3
  assert.strictEqual(ST.check('cal-2026-12', { t: 'あ'.repeat(90000) }), 'size');
  assert.strictEqual(ST.check('cal-2026-12', { t: 'あ'.repeat(80000) }), null);

  // 設定の初期値（B-2）
  const d = ST.settings(null);
  assert.deepStrictEqual(d, { targetHours: 130, breakRule: 'gh8h1h', leaveHours: 'zero', overtimeScope: 'satNight', workdayRule: null,
    bgm: false, se: false, storyAI: false, countryOrder: 'random', bossRatio: [10, 15, 20, 25, 30, 30], reduceMotion: 'auto' });
  d.bossRatio[0] = 99; assert.strictEqual(ST.DEFAULTS.bossRatio[0], 10);
  // 足りない項目は初期値。おかしな値は初期値。知らない項目は残す。選んだ値はそのまま
  const s = ST.settings({ targetHours: 120, breakRule: 'none', leaveHours: 'x', bgm: 'yes', se: true, bossRatio: [1, 2, 3], extra: 1, workdayRule: 'withLeave', reduceMotion: 'on' });
  assert.strictEqual(s.targetHours, 120); assert.strictEqual(s.breakRule, 'none'); assert.strictEqual(s.leaveHours, 'zero');
  assert.strictEqual(s.bgm, false); assert.strictEqual(s.se, true); assert.deepStrictEqual(s.bossRatio, [10, 15, 20, 25, 30, 30]);
  assert.strictEqual(s.extra, 1); assert.strictEqual(s.workdayRule, 'withLeave'); assert.strictEqual(s.reduceMotion, 'on');
  assert.strictEqual(ST.settings({ targetHours: 0 }).targetHours, 130);
  assert.strictEqual(ST.settings({ targetHours: '112.5' }).targetHours, 112.5);

  // profile（B-1）と月の印（B-5）
  assert.deepStrictEqual(ST.newProfile('2026-12-14T09:00:00+09:00', 'cal-id-sample'),
    { version: 1, startedMonth: '2026-12', startedAt: '2026-12-14T09:00:00+09:00', calendarId: 'cal-id-sample' });
  assert.deepStrictEqual(ST.newMonth(), { confirmed: false, manualOvertimeHours: null });

  // 読み: 手元の控えだけでは「無い」と決めない。サーバーの読みで初めて決める
  let seenCache = 0;
  let col = fakeCol([{ at: 0, cache: true, docs: {} }, { at: 20, cache: false, docs: {} }]);
  let res = await ST.open(col, { onCache: () => seenCache++ });
  assert.strictEqual(seenCache, 1);
  assert.strictEqual(res.state, 'ok'); assert.strictEqual(res.fresh, true);
  assert.deepStrictEqual(ST.missing(res), ['profile', 'settings', 'progress']);
  assert.strictEqual(col.unsubbed, 1);

  // もうあるデータは作り直さない
  col = fakeCol([{ at: 0, cache: true, docs: {} }, { at: 10, cache: false, docs: { profile: { version: 1 }, settings: { targetHours: 120 }, progress: { v: 1 } } }]);
  res = await ST.open(col);
  assert.deepStrictEqual(ST.missing(res), []);
  assert.strictEqual(res.docs.settings.targetHours, 120);

  // 10秒（ここでは短くして）たってもサーバーから読めない時: 「読み込めへんかった」。何も書かない
  col = fakeCol([{ at: 0, cache: true, docs: {} }]);
  res = await ST.open(col, { waitMs: 40 });
  assert.strictEqual(res.state, 'slow'); assert.strictEqual(res.fresh, false);
  assert.throws(() => ST.missing(res), /not-fresh/);
  assert.strictEqual(col.writes.length, 0);
  assert.strictEqual(col.unsubbed, 1);

  // 読みの失敗も同じ（書かない）
  col = fakeCol([{ at: 0, error: 'permission-denied' }]);
  res = await ST.open(col, { waitMs: 40 });
  assert.strictEqual(res.state, 'error'); assert.strictEqual(res.code, 'permission-denied');
  assert.throws(() => ST.missing(res), /not-fresh/);
  assert.throws(() => ST.missing({ state: 'ok', docs: {} }), /not-fresh/);

  // 書く: だめなキーは入れ物に届く前に止める
  col = fakeCol([]);
  await ST.put(col, 'settings', { targetHours: 130 });
  await ST.put(col, 'cal-2026-12', null);
  await assert.rejects(ST.put(col, 'cal/2026-12', {}), e => e.code === 'bad-key');
  assert.deepStrictEqual(col.writes, [['set', 'settings', { targetHours: 130 }], ['del', 'cal-2026-12']]);

  console.log('store ok');
})().catch(e => { console.error(e); process.exit(1); });
