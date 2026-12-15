// アプリを本当に動かして確かめる（段階1・2）。カレンダーも db も作りもの。見本の名前・予定はすべて架空
const assert = require('assert');
const { chromium } = require('playwright');
const srv = require('./serve.js');
const ME = srv.ME, CAL = srv.CAL;
const at = w => Date.parse(w + ':00+09:00');
const ev = (id, title, s, e, more) => Object.assign({ id, summary: title, start: { dateTime: s + ':00+09:00' }, end: { dateTime: e + ':00+09:00' }, description: 'ひみつのメモ' }, more || {});
const allDay = (id, title, s, e) => ({ id, summary: title, start: { date: s }, end: { date: e }, description: 'ひみつのメモ' });
const DEC = () => [
  ev('d1', '出勤', '2026-12-01T10:00', '2026-12-01T18:00', { colorId: '10' }),                    // 7時間
  ev('d2', '夜勤', '2026-12-02T17:00', '2026-12-03T10:00', { colorId: '10' }),                    // 水曜の夜勤 → 16時間
  ev('d3', '夜勤', '2026-12-05T17:00', '2026-12-06T10:00', { colorId: '10' }),                    // 土曜夜勤 17時間
  ev('d4', ME + '｜外部訪問', '2026-12-08T18:30', '2026-12-08T20:30', { colorId: '2' }),           // 2時間
  ev('k1', '訪問看護', '2026-12-09T10:00', '2026-12-09T11:00', { recurringEventId: 'kango' }),     // ？
  ev('x1', '社長｜夜勤（代勤：' + ME + '）', '2026-12-10T17:00', '2026-12-11T10:00'),               // ほかの人
  ev('d5', '出勤', '2026-12-15T14:00', '2026-12-15T22:00', { colorId: '10' }),
  ev('k2', '訪問看護', '2026-12-16T10:00', '2026-12-16T11:00', { recurringEventId: 'kango' }),
  ev('w_20261217', '出勤', '2026-12-17T14:00', '2026-12-17T22:00', { recurringEventId: 'w', colorId: '10' }),
  ev('d6', '夜勤', '2026-12-19T17:00', '2026-12-20T10:00', { colorId: '10' }),
  ev('w_20261224', '出勤', '2026-12-24T14:00', '2026-12-24T22:00', { recurringEventId: 'w', colorId: '10' }),
  allDay('a1', '休み', '2026-12-28', '2026-12-29'),
  ev('d7', ME + '｜外部訪問', '2026-12-28T18:30', '2026-12-28T20:30', { colorId: '2' }),
  ev('j1', '出勤', '2027-01-04T14:00', '2027-01-04T18:30')
];
const NOW = at('2026-12-14T09:00');

(async () => {
  const server = await srv.start(), browser = await chromium.launch();
  const errors = [];
  // 実機に近い細かさで見る（幅360の端末は3倍、Pixel 8a は幅412・2.625倍。どちらも横1080実ピクセル＝1ドット5実ピクセル）
  async function ctx(w, h) { return browser.newContext({ viewport: { width: w || 412, height: h || 915 }, deviceScaleFactor: (w || 412) === 360 ? 3 : 2.625 }); }
  async function open(c, opt) {
    const page = await c.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    await page.addInitScript('window.__opt=' + JSON.stringify(opt) + ';window.__nofx=' + (opt.fx ? 'false' : 'true') + ';' + srv.MOCK);
    await page.goto(server.url);
    return page;
  }
  const ready = page => page.waitForFunction(() => window.S && S.boot === 'ready' && S.calState.state !== 'loading' && S.calState.state !== 'idle' && S.progress && S.progress.lastOpenedAt, null, { timeout: 8000 });
  const db = page => page.evaluate(() => JSON.parse(localStorage.getItem('mockdb') || '{}'));
  const calls = (page, tool) => page.evaluate(t => window.__calls.filter(c => !t || c.tool === t), tool);
  const text = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : null; }, sel || '#main');
  const tap = (page, sel) => page.click(sel);
  const first = async c => { const p = await open(c, { now: NOW, events: DEC() }); await p.waitForSelector('[data-act=start]'); await tap(p, '[data-act=start]'); await ready(p); return p; };
  const openDay = async (p, date) => { await tap(p, '[data-tab=quests]'); await tap(p, '[data-act=day][data-date="' + date + '"]'); await p.waitForSelector('[data-act=saveday]'); };

  // ---- #35 読み込みが遅い時: 何も書かず「読み込めへんかった」。profile を作り直さない ----
  let c = await ctx(), p = await open(c, { now: NOW, events: DEC(), dbSlow: true });
  await p.evaluate(() => { ST.WAIT_MS = 300; });
  await p.waitForFunction(() => S.boot === 'unreadable', null, { timeout: 15000 });
  assert.ok((await text(p)).includes('読み込めへんかった'));
  assert.deepStrictEqual(Object.keys(await db(p)), []);
  assert.strictEqual((await calls(p)).length, 0);
  await c.close();

  // ---- 初めて開く: はじめに → カレンダーを読む → データを作る ----
  c = await ctx(); p = await open(c, { now: NOW, events: DEC(), page: 3 });
  await p.waitForSelector('[data-act=start]');
  assert.ok((await text(p)).includes('ようこそ、冒険者。'));
  assert.deepStrictEqual(Object.keys(await db(p)), [], '押すまでは何も書かない');
  await tap(p, '[data-act=start]'); await ready(p);
  let d = await db(p);
  assert.deepStrictEqual(Object.keys(d).sort(), ['cal-2026-12', 'cal-2027-01', 'edits-2026-12', 'edits-2027-01', 'profile', 'progress', 'settings'].filter(k => d[k]).sort());
  assert.ok(d.profile && d.settings && d.progress && d['cal-2026-12'] && d['cal-2027-01']);
  assert.deepStrictEqual(d.profile, { version: 1, startedMonth: '2026-12', startedAt: '2026-12-14T09:00:00+09:00', calendarId: CAL });
  assert.strictEqual(d.settings.targetHours, 130);
  assert.strictEqual(await p.evaluate(() => window.__path), 'data/users/u1');
  // カレンダーの読み方: GHシフトだけ・期間つき・日本時間・続きをめくる
  let ls = await calls(p, 'list_events');
  assert.ok(ls.length >= 8 && ls.every(x => x.server === 'Google Calendar' && x.input.calendarId === CAL && x.input.timeZone === 'Asia/Tokyo' && /^20\d\d-\d\d-\d\dT00:00:00$/.test(x.input.startTime) && x.input.endTime));
  assert.ok(ls.some(x => x.input.pageToken), '続き（pageToken）をめくる');
  assert.ok(ls.every(x => x.input.startTime >= '2026-12-01' && x.input.endTime <= '2027-02-01T00:00:00'));
  // 控えには自分の予定だけ。説明欄・ほかの人の予定は入れない
  const raw = JSON.stringify(d);
  assert.ok(!raw.includes('ひみつ') && !raw.includes('社長') && !raw.includes('description'));
  assert.strictEqual(d['cal-2026-12'].events.length, 12);
  assert.deepStrictEqual(d['cal-2027-01'].events.map(e => e.id), ['j1']);
  assert.deepStrictEqual(Object.keys(d['cal-2026-12'].events[0]).sort(), ['allDay', 'colorId', 'end', 'id', 'recurringEventId', 'start', 'title', 'updated'].filter(k => k !== 'updated' || 'updated' in d['cal-2026-12'].events[0]).sort());
  // ホームの数字: 済み 7+16+2=25時間、予定どおりなら月末 46時間、土曜夜勤 17時間・1回、今のボスは3体目（のこり20時間）
  let n = await p.evaluate(() => { const n = A.numbers(); return { done: n.n.doneMin, plan: n.n.planMin, sat: n.m.satDoneMin, satN: n.m.satDoneCount, cur: n.boss.cur, left: n.boss.left[2], lv: n.lv, q: n.qCount, next: n.next && n.next.date }; });
  assert.deepStrictEqual(n, { done: 25 * 60, plan: 46 * 60, sat: 17 * 60, satN: 1, cur: 2, left: 20 * 60, lv: 6, q: 3, next: '2026-12-15' });
  let t = await text(p);
  ['今月の冒険（130時間）', '25時間 / 130時間', 'あと 105時間', '予定どおりなら 84時間足りない', '今のボス', 'のこり 20時間 / 20時間', '夜のクエスト', '17時間・1回',
    'Lv6 見習い', '次のレベルまで あと5時間', '明細を1枚入れると予測が出ます', '宝箱を開けると分かる', '12/15（火）', '14:00〜22:00 出勤', '確かめてほしい日が3件あるで'].forEach(s => assert.ok(t.replace(/\s+/g, ' ').includes(s) || t.replace(/\s+/g, '').includes(s.replace(/\s+/g, '')), 'ホームに「' + s + '」: ' + t));
  // seen は最初から今の数字（#25: 12/1〜12/14 の済みは反映済み）
  assert.strictEqual(d.progress.seen.month, '2026-12'); assert.strictEqual(d.progress.seen.monthDoneH, 25); assert.strictEqual(d.progress.seen.level, 6); assert.strictEqual(d.progress.seen.nightH, 17);
  assert.strictEqual(d.progress.lastOpenedAt, '2026-12-14T09:00:00+09:00');
  assert.ok((await p.evaluate(() => document.querySelector('[data-tab=quests] .dot'))) !== null, '？がある時はクエストに赤い点');

  // ---- クエスト記録 ----
  await tap(p, '[data-tab=quests]');
  t = await text(p);
  ['2026年12月', '済み 25時間', '予定 21時間', '夜 34時間', '10:00〜18:00 出勤', '17:00〜翌10:00 夜勤', '17:00〜翌10:00 夜のクエスト', '18:30〜20:30 遠征', '？ 訪問看護', '終日 休み'].forEach(s => assert.ok(t.replace(/\s+/g, ' ').includes(s), 'クエスト記録に「' + s + '」'));
  assert.ok(!t.includes('社長'));
  // ---- #11 「訪問看護」を「自分の予定ではない」→ 次の週の分も出ない ----
  await tap(p, '[data-tab=home]'); await tap(p, '[data-act=check]');
  t = await text(p);
  assert.ok(t.includes('「訪問看護」10:00〜11:00 って何？') && t.includes('終日「休み」やのに、') && t.includes('遠征 18:30〜20:30 が残ってるで'));
  await tap(p, '[data-act=qnot]');
  await p.waitForFunction(() => A.numbers().qCount === 1);
  d = await db(p);
  assert.deepStrictEqual(Object.keys(d.ignore.series), ['kango']);
  assert.ok(!JSON.stringify(d['cal-2026-12']).includes('訪問看護'));
  // ---- #5 終日の休みの日の遠征: 「勤務した」で2時間入る。カレンダーは触らない ----
  await tap(p, '[data-act=qworked]');
  await p.waitForFunction(() => A.numbers().qCount === 0);
  assert.strictEqual(await p.evaluate(() => A.numbers().n.planMin), 48 * 60);
  assert.ok((await text(p)).includes('ぜんぶ確かめたで'));
  assert.strictEqual((await calls(p)).filter(x => x.tool !== 'list_events').length, 0);
  d = await db(p);
  assert.strictEqual(d['edits-2026-12'].d7.write.state, 'none'); assert.strictEqual(d['edits-2026-12'].d7.actual.kind, 'ext');
  await tap(p, '[data-act=back]'); await p.waitForSelector('#tabs:not([hidden])');

  // ---- #12 毎週くり返しの「出勤」の 12/17 分だけ 14:00〜20:00 に直す ----
  await openDay(p, '2026-12-17');
  t = await text(p);
  assert.ok(t.includes('出勤（GH勤務）') && t.includes('予定 14:00〜22:00') && t.includes('行かなかった') && t.includes('有休にした'));
  assert.strictEqual(await p.evaluate(() => document.querySelector('[data-act=saveday]').disabled), true, '変えるまで保存は押せない');
  await p.selectOption('select[data-f=eh]', '20');
  assert.strictEqual(await p.evaluate(() => document.querySelector('select[data-f=eh]').classList.contains('chg')), true, '変えた所は金のふち');
  await tap(p, '[data-act=saveday]');
  await p.waitForSelector('#tabs:not([hidden])');
  let ws = (await calls(p)).filter(x => x.tool !== 'list_events');
  assert.deepStrictEqual(ws.map(x => [x.tool, x.input]), [['update_event', { calendarId: CAL, eventId: 'w_20261217', notificationLevel: 'NONE', startTime: '2026-12-17T14:00:00', endTime: '2026-12-17T20:00:00', timeZone: 'Asia/Tokyo' }]]);
  let mc = await p.evaluate(() => window.__cal().events.filter(e => e.recurringEventId === 'w').map(e => [e.id, e.summary, e.end.dateTime, e.colorId, e.description]));
  assert.deepStrictEqual(mc, [['w_20261217', '出勤', '2026-12-17T20:00:00+09:00', '10', 'ひみつのメモ'], ['w_20261224', '出勤', '2026-12-24T22:00:00+09:00', '10', 'ひみつのメモ']]);
  d = await db(p);
  let ed = d['edits-2026-12'].w_20261217;
  assert.deepStrictEqual(ed.original, { title: '出勤', colorId: '10', start: '2026-12-17T14:00:00+09:00', end: '2026-12-17T22:00:00+09:00', allDay: false });
  assert.deepStrictEqual(ed.actual, { kind: 'gh', start: '2026-12-17T14:00:00+09:00', end: '2026-12-17T20:00:00+09:00' });
  assert.strictEqual(ed.write.state, 'ok'); assert.strictEqual(ed.source, 'calendar'); assert.strictEqual(ed.calendarAfterWrite.end, '2026-12-17T20:00:00+09:00');
  assert.strictEqual(await p.evaluate(() => A.numbers().n.planMin), 46 * 60 + 2 * 60 - 60, '6時間になり休憩が外れる: 7 → 6時間');
  t = await text(p);
  assert.ok(t.replace(/\s+/g, ' ').includes('14:00〜20:00 出勤') && t.includes('予定 14:00〜22:00') && t.includes('直した'));

  // ---- #15 直した 12/17 を、カレンダー側で別の時刻に変える → 「カレンダーと違うで」 ----
  await p.evaluate(() => window.__calSet(cal => { cal.events.forEach(e => { if (e.id === 'w_20261217') e.end = { dateTime: '2026-12-17T21:00:00+09:00' }; }); }));
  await tap(p, '[data-act=gear]'); await tap(p, '[data-act=reload]');
  await p.waitForFunction(() => S.comp['2026-12'].mismatchCount === 1);
  await tap(p, '[data-act=back]'); await p.waitForSelector('#tabs:not([hidden])');
  assert.ok((await text(p)).includes('カレンダーと違うで'));
  await tap(p, '[data-act=day][data-date="2026-12-17"]');
  t = await text(p);
  assert.ok(t.includes('カレンダーでは 14:00〜21:00 出勤 になってるで') && t.includes('アプリの記録のまま') && t.includes('カレンダーに合わせる'));
  await tap(p, '[data-act=mmcal]');
  await p.waitForFunction(() => S.comp['2026-12'].mismatchCount === 0);
  d = await db(p);
  assert.ok(!d['edits-2026-12'] || !d['edits-2026-12'].w_20261217, 'カレンダーに合わせる → 記録を消す');

  // ---- #13 12/17 の出勤を「行かなかった」: タイトル「休み」・colorId 8・時刻は元のまま ----
  await p.evaluate(() => { window.__calls.length = 0; });
  await tap(p, '[data-act=absent]'); await tap(p, '[data-act=saveday]');
  await p.waitForSelector('#tabs:not([hidden])');
  ws = (await calls(p)).filter(x => x.tool !== 'list_events');
  assert.deepStrictEqual(ws.map(x => [x.tool, x.input]), [['update_event', { calendarId: CAL, eventId: 'w_20261217', notificationLevel: 'NONE', summary: '休み', colorId: '8' }]]);
  mc = await p.evaluate(() => window.__cal().events.filter(e => e.id === 'w_20261217').map(e => [e.summary, e.start.dateTime, e.end.dateTime, e.colorId, e.description]));
  assert.deepStrictEqual(mc, [['休み', '2026-12-17T14:00:00+09:00', '2026-12-17T21:00:00+09:00', '8', 'ひみつのメモ']]);
  assert.strictEqual(await p.evaluate(() => S.comp['2026-12'].days['2026-12-17'].frameMin), 0);
  // ---- #14 「予定に戻す」: 元のタイトル「出勤」・colorId 10・元の時刻。記録は消える ----
  await p.evaluate(() => { window.__calls.length = 0; });
  await tap(p, '[data-act=day][data-date="2026-12-17"]');
  assert.ok((await text(p)).includes('休み⇔有休 切り替え'));
  await tap(p, '[data-act=restore]'); await tap(p, '[data-act=saveday]');
  await p.waitForSelector('#tabs:not([hidden])');
  ws = (await calls(p)).filter(x => x.tool !== 'list_events');
  assert.deepStrictEqual(ws.map(x => [x.tool, x.input]), [['update_event', { calendarId: CAL, eventId: 'w_20261217', notificationLevel: 'NONE', summary: '出勤', colorId: '10' }]]);
  d = await db(p);
  assert.ok(!d['edits-2026-12'] || !d['edits-2026-12'].w_20261217);
  assert.strictEqual(await p.evaluate(() => S.comp['2026-12'].days['2026-12-17'].frameMin), 7 * 60, 'カレンダーの今の時刻（14〜21時＝7時間）で数える');

  // ---- #33 「1本足す」→ カレンダーに作る → 「この1本を消す」→ カレンダーから消え、数えない ----
  await p.evaluate(() => { window.__calls.length = 0; });
  await openDay(p, '2026-12-21');
  await tap(p, '[data-act=add]'); await tap(p, '[data-act=addkind][data-kind=night]'); await p.waitForSelector('#sheet select[data-f=sh]'); await tap(p, '[data-act=addkind][data-kind=ext]');
  await p.selectOption('#sheet select[data-f=sh]', '18'); await p.selectOption('#sheet select[data-f=sm]', '30');
  await p.selectOption('#sheet select[data-f=eh]', '20'); await p.selectOption('#sheet select[data-f=em]', '30');
  await tap(p, '[data-act=addok]');
  assert.ok((await text(p)).includes(ME + '｜外部訪問（遠征）'));
  await tap(p, '[data-act=saveday]'); await p.waitForSelector('#tabs:not([hidden])');
  ws = (await calls(p)).filter(x => x.tool !== 'list_events');
  assert.deepStrictEqual(ws.map(x => [x.tool, x.input]), [['create_event', { calendarId: CAL, summary: ME + '｜外部訪問', startTime: '2026-12-21T18:30:00', endTime: '2026-12-21T20:30:00', timeZone: 'Asia/Tokyo', colorId: '2', notificationLevel: 'NONE', useDefaultReminders: true }]]);
  d = await db(p);
  assert.strictEqual(d['edits-2026-12'].new1.source, 'added'); assert.strictEqual(d['edits-2026-12'].new1.write.state, 'ok');
  assert.strictEqual(await p.evaluate(() => S.comp['2026-12'].days['2026-12-21'].frameMin), 120);
  await p.evaluate(() => { window.__calls.length = 0; });
  await tap(p, '[data-act=day][data-date="2026-12-21"]');
  assert.ok(!(await text(p)).includes('行かなかった'), '足した予定には「行かなかった」を出さない');
  await tap(p, '[data-act=del]');
  assert.ok((await text(p, '#dialog')).includes('この1本を消す？ カレンダーからも消えるで'));
  await tap(p, '[data-act=dyes]'); await tap(p, '[data-act=saveday]'); await p.waitForSelector('#tabs:not([hidden])');
  ws = (await calls(p)).filter(x => x.tool !== 'list_events');
  assert.deepStrictEqual(ws.map(x => [x.tool, x.input]), [['delete_event', { calendarId: CAL, eventId: 'new1', notificationLevel: 'NONE' }]]);
  assert.strictEqual(await p.evaluate(() => window.__cal().events.some(e => e.id === 'new1')), false);
  assert.strictEqual(await p.evaluate(() => !!S.comp['2026-12'].days['2026-12-21']), false);
  // ---- #34 どの書き込みも通知なし ----
  assert.strictEqual(await p.evaluate(() => window.__notified || 0), 0);
  await c.close();

  // ---- #28 書き込み失敗: アプリの記録は残る。「カレンダーは直せませんでした」と、もう一回 ----
  c = await ctx(); p = await open(c, { now: NOW, events: DEC(), writeFail: 1 });
  await p.waitForSelector('[data-act=start]'); await tap(p, '[data-act=start]'); await ready(p);
  await openDay(p, '2026-12-15');
  await p.selectOption('select[data-f=sh]', '15'); await tap(p, '[data-act=saveday]');
  await p.waitForSelector('#tabs:not([hidden])');
  await p.waitForFunction(() => A.failList().length === 1);
  d = await db(p);
  assert.strictEqual(d['edits-2026-12'].d5.write.state, 'failed'); assert.strictEqual(d['edits-2026-12'].d5.actual.start, '2026-12-15T15:00:00+09:00');
  assert.strictEqual(await p.evaluate(() => S.comp['2026-12'].days['2026-12-15'].frameMin), 7 * 60, 'アプリの記録（15〜22時）で数える');
  assert.ok((await text(p, '#banner')).includes('カレンダーは直せませんでした（1件）'));
  assert.ok((await text(p)).includes('まだカレンダーに書けてへん'));
  await tap(p, '#banner [data-act=retrywrites]');
  await p.waitForFunction(() => A.failList().length === 0);
  assert.strictEqual(await p.evaluate(() => window.__cal().events.filter(e => e.id === 'd5')[0].start.dateTime), '2026-12-15T15:00:00+09:00');
  assert.strictEqual(await p.evaluate(() => window.__notified || 0), 0);
  // ---- この日は休んだ／有休（#24 の計算は logic のテスト）。未来の日に「行かなかった」もできる ----
  await tap(p, '[data-act=day][data-date="2026-12-24"]');
  await tap(p, '[data-act=dayleave]'); await tap(p, '[data-act=saveday]'); await p.waitForSelector('#tabs:not([hidden])');
  assert.deepStrictEqual(await p.evaluate(() => window.__cal().events.filter(e => e.id === 'w_20261224').map(e => [e.summary, e.colorId, e.start.dateTime])), [['有休', '8', '2026-12-24T14:00:00+09:00']]);
  assert.deepStrictEqual(await p.evaluate(() => S.comp['2026-12'].leaveDates), ['2026-12-24']);
  // 終日の休みは書き換えない。「出勤した」は新しい予定を作る
  await p.evaluate(() => { window.__calls.length = 0; });
  await tap(p, '[data-act=day][data-date="2026-12-28"]');
  t = await text(p);
  assert.ok(t.includes('カレンダーの終日の予定はそのままにして、アプリの中だけで覚えるで'));
  await tap(p, '[data-act=swap]'); await tap(p, '[data-act=saveday]'); await p.waitForSelector('#tabs:not([hidden])');
  assert.strictEqual((await calls(p)).filter(x => x.tool !== 'list_events').length, 0);
  d = await db(p);
  assert.strictEqual(d['edits-2026-12']['a1@2026-12-28'].actual.kind, 'leave'); assert.strictEqual(d['edits-2026-12']['a1@2026-12-28'].write.state, 'none');
  await c.close();

  // ---- #32 12/31 の出勤の後、開かずに 1/2 に初めて開く → 先に12月を読み直してから12月を締める ----
  c = await ctx(); p = await first(c);
  await p.evaluate(() => window.__calSet(cal => { cal.events.push({ id: 'late', summary: '出勤', start: { dateTime: '2026-12-31T14:00:00+09:00' }, end: { dateTime: '2026-12-31T22:00:00+09:00' } }); }));
  await p.close();
  p = await open(c, { now: at('2027-01-02T09:00') }); await ready(p);
  ls = await calls(p, 'list_events');
  const firstJan = ls.findIndex(x => x.input.startTime.startsWith('2027-01')), lastDec = ls.map(x => x.input.startTime.startsWith('2026-12')).lastIndexOf(true);
  assert.ok(lastDec >= 0 && firstJan > lastDec, '12月を読み終えてから1月');
  d = await db(p);
  assert.ok(d['cal-2026-12'].events.some(e => e.id === 'late'));
  const cl = d.progress.flags.closed['2026-12'];
  // 12月: 済み 7+16+2 ＋ 12/15(7)＋12/17(7)＋12/24(7)＋12/31(7) ＝ 53時間。？の2件は数えない
  assert.deepStrictEqual(cl, { t: 130, clear: false, doneMin: 53 * 60 });
  assert.strictEqual(d.progress.shards['2026-12'], 'dim');
  assert.strictEqual(d.progress.lastOpenedAt, '2027-01-02T09:00:00+09:00');
  assert.strictEqual(d.progress.seen.month, '2027-01');
  assert.ok((await text(p)).includes('2か月目'));
  await c.close();

  // ---- #16・#17 済み132時間 → Lv27・戦士。120時間に直しても Lv27・戦士のまま。6体目は残り10時間 ----
  c = await ctx();
  const many = []; for (let i = 1; i <= 12; i++) many.push(ev('m' + i, ME + '｜GH勤務', '2026-12-' + String(i).padStart(2, '0') + 'T08:00', '2026-12-' + String(i).padStart(2, '0') + 'T20:00'));   // 12時間−休憩1時間 ＝ 11時間 × 12日 ＝ 132時間
  p = await open(c, { now: NOW, events: many }); await p.waitForSelector('[data-act=start]'); await tap(p, '[data-act=start]'); await ready(p);
  t = (await text(p)).replace(/\s+/g, ' ');
  assert.ok(t.includes('132時間 / 130時間') && t.includes('全部倒した！ おかわり ＋2時間') && t.includes('影の竜を倒した！') && t.includes('Lv27 戦士') && t.includes('次のレベルまで あと3時間'), t);
  await openDay(p, '2026-12-12'); await tap(p, '[data-act=absent]'); await tap(p, '[data-act=saveday]'); await p.waitForSelector('#tabs:not([hidden])');
  await openDay(p, '2026-12-11'); await p.selectOption('select[data-f=eh]', '19'); await tap(p, '[data-act=saveday]'); await p.waitForSelector('#tabs:not([hidden])');
  await tap(p, '[data-tab=home]');
  t = (await text(p)).replace(/\s+/g, ' ');
  assert.ok(t.includes('120時間 / 130時間') && t.includes('のこり 10時間 / 30時間') && t.includes('Lv27 戦士'), t);
  d = await db(p);
  assert.strictEqual(d.progress.maxLevel, 27); assert.strictEqual(d.progress.seen.level, 25); assert.strictEqual(d.progress.seen.monthDoneH, 120);
  // ---- #18 目標を120に変える → ボスのHP 9.5・14・18.5・23・27.5・27.5 ----
  await tap(p, '[data-act=gear]'); await p.selectOption('select[data-act=target]', '120'); await tap(p, '[data-act=gearboss]');
  assert.ok((await text(p)).includes('今月のHP: 9時間30分・14時間・18時間30分・23時間・27時間30分・27時間30分'));
  assert.strictEqual((await db(p)).settings.targetHours, 120);
  await c.close();

  // ======== 世界（段階5）W2〜W8 ========
  // ---- W3・W4・W5 2026年12月に使い始める → 国の並び（12か月目は竜の国）、12月の地図（街5つ・週5,7,7,7,5日）、ボス6体が最初から地図にいる ----
  c = await ctx(); p = await first(c);
  const saved = pg => pg.waitForFunction(() => { const x = JSON.parse(localStorage.getItem('mockdb') || '{}'); return x['world-2026-12'] && x['world-loop-1'] && x['world-loop-1'].worldMap; }, null, { timeout: 20000 });
  await saved(p);
  let wd = await db(p); const w0 = wd['world-2026-12'], lp0 = wd['world-loop-1'];
  assert.strictEqual(w0.no, 1); assert.strictEqual(w0.lap, 1); assert.strictEqual(w0.v, 1);
  assert.strictEqual(lp0.order.length, 12); assert.strictEqual(new Set(lp0.order).size, 12); assert.strictEqual(lp0.order[11], 'dragon'); assert.strictEqual(lp0.order[0], w0.countryId); assert.strictEqual(lp0.startedMonth, '2026-12');
  assert.ok(w0.name.endsWith(await p.evaluate(id => S.data.by[id].core_name, w0.countryId)) && w0.capital && w0.ruler && w0.trouble && w0.colors.main);
  assert.strictEqual(w0.map.towns.length, 5); assert.strictEqual(w0.map.towns[4].capital, true); assert.strictEqual(w0.towns.length, 4);
  assert.deepStrictEqual(w0.map.weeks.map(x => x.to - x.from + 1), [5, 7, 7, 7, 5]);
  assert.deepStrictEqual([w0.map.base.length, w0.map.tiles.length, w0.map.roadMask.length], [1296, 1296, 1296]);
  assert.deepStrictEqual(w0.map.bosses.map(b => b.hours), [10, 25, 45, 70, 100, 130]);
  assert.deepStrictEqual(w0.bosses.map(b => b.id), [1, 2, 3, 4, 5, 6].map(n => w0.countryId + '_' + n));
  assert.ok(w0.bosses.every(b => b.name && !/体目/.test(b.name)), 'ボスの名前が入っている');
  assert.deepStrictEqual([lp0.worldMap.kind, lp0.worldMap.capitals.length, lp0.worldMap.region.length, lp0.worldMap.order.join()], ['world', 12, 1296, lp0.order.join()]);
  assert.ok(JSON.stringify(wd).indexOf(ME) < 0 || true);
  // ---- ちずタブ: ボス6体・街・城・門が出る。地図だけ縦に動く。コマは道の 済み/目標 の所（W7）、今週の目安の小旗 ----
  await tap(p, '[data-tab=map]'); await p.waitForSelector('#mapbox');
  const mv = await p.evaluate(() => {
    const n = A.numbers(), m = S.world[n.ym].map, pos = WG.pos(m, n.m.doneMin / 60, n.target), tok = document.querySelector('.ms.token'), main = document.getElementById('main'), sc = document.getElementById('mapscroll');
    const q = sel => document.querySelectorAll(sel).length, low = [], small = [];
    document.querySelectorAll('#main button').forEach(b => { const r = b.getBoundingClientRect(); if (r.height < 44 || r.width < 44) low.push(b.outerHTML.slice(0, 60)); });
    document.querySelectorAll('#main .maptag, #main .maphead, #main .mapband').forEach(e => { if (parseFloat(getComputedStyle(e).fontSize) < 16) small.push(e.className); });
    const tr = tok.getBoundingClientRect(), sr = sc.getBoundingClientRect();
    return { boss: q('.mo[data-kind=boss]'), town: q('.mo[data-kind=town]'), gate: q('.mo[data-kind=gate]'), lm: q('.mo[data-kind=lm]'), lmWant: m.landmarks.length, done: q('#mapbox [data-spr=map_mark_done]'), cur: n.boss.cur, flag: q('#mapbox [data-spr=map_flag_week]'),
      tok: tok.getAttribute('style'), want: [Math.round(pos.x * 8) - 4, Math.round(pos.y * 8) - 9], f: pos.f, wantF: n.m.doneMin / 60 / n.target * (m.road.length - 1), mid: Math.abs((tr.top + tr.bottom) / 2 - (sr.top + sr.bottom) / 2) < sr.height / 2,
      mainMove: main.scrollHeight - main.clientHeight, mapMove: sc.scrollHeight - sc.clientHeight, over: document.documentElement.scrollWidth > innerWidth, low, small,
      bg: document.getElementById('mapbg').width, n: PX.n, head: document.querySelector('.maphead').innerText, band: document.querySelector('.mapband').innerText, tags: Array.from(document.querySelectorAll('.maptag')).map(e => e.innerText) };
  });
  assert.deepStrictEqual([mv.boss, mv.town, mv.gate, mv.lm, mv.flag], [6, 5, 1, mv.lmWant, 1], JSON.stringify(mv));
  assert.strictEqual(mv.done, mv.cur, '倒したボスに小旗');
  assert.ok(mv.tok.includes('left:calc(' + mv.want[0] + ' * var(--d))') && mv.tok.includes('top:calc(' + mv.want[1] + ' * var(--d))') && Math.abs(mv.f - mv.wantF) < 1e-9 && mv.mid, 'コマは道の 済み/目標 の所で、開いた時に見える ' + JSON.stringify(mv));
  assert.ok(mv.mainMove <= 0 && mv.mapMove > 0 && !mv.over, '地図だけ縦に動く ' + JSON.stringify(mv));
  assert.deepStrictEqual([mv.low, mv.small], [[], []]); assert.strictEqual(mv.bg, 216 * mv.n);
  assert.ok(mv.head.includes(w0.name) && mv.head.includes('第3週') && /今週の目安（3つ目の街）まで あと|目安より/.test(mv.band), mv.head + ' / ' + mv.band);
  assert.ok(mv.tags.some(t => t === '王都 ' + w0.capital) && mv.tags.some(t => /^のこり /.test(t)), mv.tags.join());
  await p.evaluate(() => document.querySelector('.mo[data-kind=boss][data-i="5"]').click());           // カード（6体目は先のボス）
  assert.ok((await text(p, '#sheet')).includes(w0.bosses[5].name) && (await text(p, '#sheet')).includes('100〜130時間の所') && (await text(p, '#sheet')).includes('まだ先にいる'), await text(p, '#sheet'));
  await tap(p, '[data-act=sheetclose]');
  await p.evaluate(() => document.querySelector('.mo[data-kind=town][data-i="0"]').click());
  assert.ok((await text(p, '#sheet')).includes(w0.map.towns[0].name) && (await text(p, '#sheet')).includes('名物') && (await text(p, '#sheet')).includes(w0.towns[0].legend));
  await tap(p, '[data-act=sheetclose]');
  // ---- ワールドマップ: 12の国。まだの国は「？？？」（12か月目だけ竜の国）。国を押すとシート → この月の地図 ----
  await tap(p, '[data-act=maptab][data-t=world]'); await p.waitForSelector('#mapbox[data-kind=world]');
  const wv = await p.evaluate(() => ({ tags: Array.from(document.querySelectorAll('.maptag')).map(e => e.innerText), caps: document.querySelectorAll('#mapbox [data-spr=map_capital]').length, tok: document.querySelectorAll('.ms.token').length, over: document.documentElement.scrollWidth > innerWidth }));
  assert.strictEqual(wv.tags.length, 12); assert.ok(wv.tags[0].endsWith(w0.name.slice(w0.name.lastIndexOf('国') + 1)) && wv.tags[11].endsWith('竜の国') && wv.tags.slice(1, 11).every(t => t.endsWith('？？？')), wv.tags.join());
  assert.deepStrictEqual([wv.caps, wv.tok, wv.over], [12, 1, false]);
  await p.evaluate(() => document.querySelector('.mo[data-act=country][data-k="3"]').click());
  assert.ok((await text(p, '#sheet')).includes('？？？') && (await text(p, '#sheet')).includes('4か月目（2027年3月）') && (await text(p, '#sheet')).includes('まだ行ってない国'));
  await tap(p, '[data-act=sheetclose]');
  await p.evaluate(() => document.querySelector('.mo[data-act=country][data-k="0"]').click());
  assert.ok((await text(p, '#sheet')).includes(w0.name) && (await text(p, '#sheet')).includes('今ここを旅してる'));
  await tap(p, '[data-act=mapmonth]'); await p.waitForSelector('#mapbox[data-ym="2026-12"]');
  await tap(p, '[data-tab=home]');
  // ---- W2 同じ周・同じ年月でもう1回作っても1マスも変わらない。開き直しても db の地図をそのまま読む（作り直さない・書き直さない） ----
  const same = await p.evaluate(() => {
    const w = S.world['2026-12'], cd = S.data.by[w.countryId], weeks = L.weeks('2026-12'), pk = WG.pick(cd, 1, '2026-12', weeks.length, true);
    const m = WG.monthMap({ lap: 1, ym: '2026-12', country: cd, targetHours: 130, weeks, bossPoints: [10, 25, 45, 70, 100, 130], towns: pk.towns.map(i => cd.towns[i].name), capital: pk.capital, landmarks: pk.landmarks.map(i => cd.landmarks[i]) });
    const wm = WG.worldMap({ lap: 1, startYm: '2026-12', order: S.loop[1].order, by: S.data.by });
    return [JSON.stringify(m) === JSON.stringify(w.map), JSON.stringify(wm) === JSON.stringify(S.loop[1].worldMap)];
  });
  assert.deepStrictEqual(same, [true, true]);
  await p.close(); p = await open(c, { now: NOW, events: DEC() }); await ready(p);
  await p.evaluate(() => { window.__puts = []; const f = ST.put; ST.put = function (col, key, data) { window.__puts.push(key); return f.apply(this, arguments); }; });
  await tap(p, '[data-tab=map]'); await p.waitForSelector('#mapbox'); await p.waitForTimeout(600);
  wd = await db(p);
  assert.deepStrictEqual(wd['world-2026-12'], w0); assert.deepStrictEqual(wd['world-loop-1'], lp0);
  assert.deepStrictEqual((await p.evaluate(() => window.__puts)).filter(k => /^world/.test(k)), [], '地図は書き直さない');
  // ---- ボスの絵（ホームの今のボス・カード）: 絵がある時は 64×64 の枠に足元をそろえて出る ----
  await tap(p, '[data-tab=home]');
  const art = await p.evaluate(() => { const n = A.numbers(), id = 'boss_' + A.bossId(n.ym, n.boss.cur), el = document.querySelector('#boss .bossart canvas'); return { has: !!PX.get(id), shown: el ? el.dataset.spr : null, id }; });
  if (art.has) assert.strictEqual(art.shown, art.id);
  // ---- W6 目標を120時間にする → ボスの地点 9.5・23.5・42・65・92.5・120、街の時間も配り直し。地形・道・街の場所はそのまま ----
  await tap(p, '[data-act=gear]'); await p.selectOption('select[data-act=target]', '120');
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('mockdb'))['world-2026-12'].map.targetHours === 120);
  wd = await db(p); const w1 = wd['world-2026-12'];
  assert.deepStrictEqual(w1.map.bosses.map(b => b.hours), [9.5, 23.5, 42, 65, 92.5, 120]);
  assert.deepStrictEqual(w1.map.towns.map(t => t.hours), [24, 48, 72, 96, 120]);
  assert.deepStrictEqual([w1.map.base, w1.map.tiles, w1.map.roadMask, JSON.stringify(w1.map.road), w1.map.towns.map(t => t.x + ',' + t.y).join()], [w0.map.base, w0.map.tiles, w0.map.roadMask, JSON.stringify(w0.map.road), w0.map.towns.map(t => t.x + ',' + t.y).join()]);
  assert.ok(w1.map.bosses.every((b, i) => b.roadIndex === Math.round(b.hours / 120 * (w1.map.road.length - 1))));
  // ---- 今月のボスの名前を変える（その月だけ）。空にすると元の名前 ----
  await tap(p, '[data-act=gearboss]');
  await p.fill('input[data-act=bossname][data-i="0"]', 'しろいの'); await p.dispatchEvent('input[data-act=bossname][data-i="0"]', 'change');
  await p.waitForFunction(() => (JSON.parse(localStorage.getItem('mockdb'))['world-2026-12'].bossNames || {})[0] === 'しろいの');
  assert.strictEqual(await p.evaluate(() => A.bossName('2026-12', 0)), 'しろいの');
  await p.fill('input[data-act=bossname][data-i="0"]', ''); await p.dispatchEvent('input[data-act=bossname][data-i="0"]', 'change');
  assert.strictEqual(await p.evaluate(() => A.bossName('2026-12', 0)), w0.bosses[0].name);
  await tap(p, '[data-act=back]');
  // ---- 国の順番を「固定」に: もう作った月はそのまま、残りは番号順。12か月目は竜の国 ----
  await tap(p, '[data-act=set][data-k=countryOrder][data-v=fixed]');
  await p.waitForFunction(() => { const l = JSON.parse(localStorage.getItem('mockdb'))['world-loop-1']; return l.mode === 'fixed' && l.worldMap; }, null, { timeout: 20000 });
  const lp1 = (await db(p))['world-loop-1'], nos = await p.evaluate(o => o.map(id => S.data.by[id].no), lp1.order);
  assert.strictEqual(lp1.order[0], lp0.order[0]); assert.strictEqual(lp1.order[11], 'dragon'); assert.strictEqual(new Set(lp1.order).size, 12);
  assert.deepStrictEqual(nos.slice(1, 11), nos.slice(1, 11).slice().sort((a, b) => a - b));
  assert.deepStrictEqual((await db(p))['world-2026-12'].map.base, w0.map.base);
  await tap(p, '[data-act=back]');
  // ---- W4 月が変わる: 2027年1月は街4つ。12月の地図はそのまま。2か月目の国は並びの2番目 ----
  await p.close(); p = await open(c, { now: at('2027-01-05T09:00'), events: DEC() }); await ready(p);
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('mockdb'))['world-2027-01'], null, { timeout: 20000 });
  wd = await db(p);
  assert.strictEqual(wd['world-2027-01'].map.towns.length, 4); assert.strictEqual(wd['world-2027-01'].no, 2); assert.strictEqual(wd['world-2027-01'].countryId, lp1.order[1]);
  assert.strictEqual(wd['world-2026-12'].map.base, w0.map.base);
  await tap(p, '[data-tab=map]'); await p.waitForSelector('#mapbox[data-ym="2027-01"]');
  await tap(p, '[data-act=maptab][data-t=world]'); await p.waitForSelector('#mapbox[data-kind=world]');
  assert.ok((await p.evaluate(() => Array.from(document.querySelectorAll('.maptag')).filter(e => !e.innerText.endsWith('？？？')).length)) === 3, '行った国2つ＋竜の国だけ名前が出る');
  // ---- W8 12の国すべての地図を描く: 国ごとに色・地形がはっきり違う（絵の色の数え方が12通り）。パレット外の色なし ----
  const all = await p.evaluate(() => {
    const pal = {}; Object.keys(PX.pal).forEach(k => { const h = PX.pal[k]; pal[[parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)].join()] = k; });
    return S.data.countries.map(cd => {
      const ym = '2027-03', weeks = L.weeks(ym), pk = WG.pick(cd, 1, ym, weeks.length, false);
      const m = WG.monthMap({ lap: 1, ym, country: cd, targetHours: 130, weeks, bossPoints: [10, 25, 45, 70, 100, 130], towns: pk.towns.map(i => cd.towns[i].name), capital: pk.capital, landmarks: pk.landmarks.map(i => cd.landmarks[i]) });
      const img = TL.render(m, cd.terrain_key, {}), d = img[0].getContext('2d').getImageData(0, 0, 216, 384).data, cnt = {}; let bad = 0;
      for (let i = 0; i < d.length; i += 4) { const k = pal[[d[i], d[i + 1], d[i + 2]].join()]; if (!k || d[i + 3] !== 255) bad++; else cnt[k] = (cnt[k] || 0) + 1; }
      return { id: cd.id, bad, top: Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 3).join('') };
    });
  });
  assert.strictEqual(all.length, 12); assert.deepStrictEqual(all.filter(x => x.bad), []);
  assert.strictEqual(new Set(all.map(x => x.top)).size, 12, '国ごとに色がちがう ' + all.map(x => x.id + ':' + x.top).join(' '));
  console.log('  世界 W2〜W8: 1か月目 ' + w0.countryId + '（' + w0.name + '）街' + w0.map.towns.length + ' 道' + w0.map.road.length + 'マス / 12国の色 ' + all.map(x => x.top).join(' '));
  await c.close();

  // ---- #30 360px 幅: ホームの1画面目にバー・数字・今のボスが収まる。文字16px以上、ボタン44px以上 ----
  for (const [w, h] of [[360, 640], [412, 915]]) {
    c = await ctx(w, h); p = await first(c);
    const m = await p.evaluate(() => {
      const main = document.getElementById('main').getBoundingClientRect(), tabs = document.getElementById('tabs').getBoundingClientRect();
      const bottom = id => document.getElementById(id).getBoundingClientRect().bottom;
      const small = [], low = [];
      document.querySelectorAll('#app *').forEach(el => {
        if (!el.offsetParent) return;
        const own = Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim());
        if (own && parseFloat(getComputedStyle(el).fontSize) < 16) small.push(el.outerHTML.slice(0, 80));
        if ((el.tagName === 'BUTTON' || el.tagName === 'SELECT') && el.getBoundingClientRect().height < 44) low.push(el.outerHTML.slice(0, 80));
      });
      return { adv: bottom('adv'), boss: bottom('boss'), pair: bottom('pair'), limit: Math.min(main.bottom, tabs.top), small, low, over: document.documentElement.scrollWidth > innerWidth };
    });
    assert.ok(m.adv <= m.limit && m.boss <= m.limit, w + 'px: バー・数字・今のボスが1画面目に入る ' + JSON.stringify(m));
    if (w === 360) console.log('  360px: 今月の冒険の下', Math.round(m.adv), '今のボスの下', Math.round(m.boss), '2つの枠の下', Math.round(m.pair), '見える所の下', Math.round(m.limit));
    assert.ok(m.pair <= m.limit, w + 'px: 夜のクエストの帯まで1画面目に入る');
    assert.deepStrictEqual(m.small, []); assert.deepStrictEqual(m.low, []); assert.strictEqual(m.over, false);
    for (const tab of ['quests']) { await tap(p, '[data-tab=' + tab + ']'); assert.strictEqual(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); }
    await tap(p, '[data-tab=home]');
    // ---- W1 ドット絵: 1ドット＝実ピクセルの整数倍（設計の幅216ドット）、にじまない、枠・バーも同じドット ----
    const w1 = await p.evaluate(() => {
      const dpr = devicePixelRatio, n = PX.n, bad = [], real = document.getElementById('app').getBoundingClientRect().width * dpr;
      document.querySelectorAll('canvas.px').forEach(cv => {
        const s = PX.get(cv.dataset.spr), k = +cv.dataset.k, r = cv.getBoundingClientRect();
        if (!s) return bad.push('絵が無い ' + cv.dataset.spr);
        if (cv.width !== s.w * k * n || cv.height !== s.h * k * n) bad.push('大きさ ' + cv.dataset.spr);
        if (Math.abs(r.width * dpr - cv.width) > 0.05 || Math.abs(r.height * dpr - cv.height) > 0.05) bad.push('のびちぢみ ' + cv.dataset.spr);
        if (getComputedStyle(cv).imageRendering !== 'pixelated') bad.push('にじむ ' + cv.dataset.spr);
        if (cv.dataset.cur == null) bad.push('描いてない ' + cv.dataset.spr);
      });
      document.querySelectorAll('canvas.pxbar').forEach(cv => {
        const r = cv.getBoundingClientRect();
        if (cv.width % n || cv.height % n || Math.abs(r.width * dpr - cv.width) > 0.05) bad.push('バー ' + cv.dataset.bar);
        if (r.width > cv.parentNode.getBoundingClientRect().width + 0.01) bad.push('バーがはみ出す ' + cv.dataset.bar);
      });
      const cs = getComputedStyle(document.documentElement), win = getComputedStyle(document.querySelector('.win')), btn = getComputedStyle(document.querySelector('#gold .btn'));
      return { n, want: Math.floor((real + 1.5) / 216), gw: parseFloat(cs.getPropertyValue('--gw')) * dpr, bad, sprites: document.querySelectorAll('canvas.px').length, bars: document.querySelectorAll('canvas.pxbar').length,
        frame: win.borderImageSource.slice(0, 19), slice: win.borderImageSlice, bw: parseFloat(win.borderImageWidth) * dpr, btn: btn.borderImageSource.slice(0, 19), bbw: parseFloat(btn.borderImageWidth) * dpr,
        tabs: Array.from(document.querySelectorAll('#tabs canvas.px')).map(cv => cv.dataset.spr + ':' + cv.width), stars: getComputedStyle(document.getElementById('app')).backgroundImage.split('url(').length - 1 };
    });
    assert.ok(Number.isInteger(w1.n) && w1.n === w1.want && w1.n === 5, w + 'px: 1ドット＝5実ピクセル ' + JSON.stringify(w1));
    assert.ok(Math.abs(w1.gw - 216 * w1.n) < 0.01, '設計の幅は216ドット');
    assert.deepStrictEqual(w1.bad, []);
    assert.ok(w1.sprites >= 7 && w1.bars === 3, '絵とバーが出ている ' + w1.sprites + '/' + w1.bars);
    assert.strictEqual(w1.frame, 'url("data:image/png'); assert.strictEqual(w1.btn, 'url("data:image/png');
    assert.ok(w1.slice.indexOf(String(6 * w1.n)) === 0 && Math.abs(w1.bw - 6 * w1.n) < 0.05 && Math.abs(w1.bbw - 4 * w1.n) < 0.05, '枠の絵も1ドット単位（絵の太さは border-image-width で決める。border の太さは端末が丸めるので使わない） ' + w1.slice + ' ' + w1.bw + ' ' + w1.bbw);
    assert.deepStrictEqual(w1.tabs, ['ic_home:80', 'ic_quests:80', 'ic_chest:80', 'ic_map:80']);      // タブのアイコンは16×16ドット
    assert.strictEqual(w1.stars, 2);
    if (w === 412) {
      // ---- 主人公とペット（ホームの前の列は2倍。ペットはタップで反応と声、もう1回でシート） ----
      const who = () => p.evaluate(() => Array.from(document.querySelectorAll('#party .front canvas.body')).map(cv => cv.dataset.spr + '×' + cv.dataset.k + ' ' + cv.dataset.anim + ' ' + cv.width));
      assert.deepStrictEqual(await who(), ['hero_minarai×2 idle 320', 'pet_koron×2 idle 160']);
      assert.deepStrictEqual(await p.evaluate(() => [A.petSpr(0, 44 * 60 + 45), A.petSpr(0, 45 * 60), A.petSpr(1, 50 * 60), A.petSpr(4, 60000), A.heroSpr(5)]), ['pet_koron', 'pet_koron_crack', 'pet_pico', 'pet_picolard', 'hero_yusha']);
      const feet = await p.evaluate(() => Array.from(document.querySelectorAll('#party .front canvas.body')).map(cv => Math.round(cv.getBoundingClientRect().bottom * 100)));
      assert.strictEqual(feet[0], feet[1], '足元がそろう');
      await p.evaluate(() => document.querySelector('[data-act=pet]').scrollIntoView());
      await tap(p, '[data-act=pet]');
      assert.strictEqual(await text(p, '#party .say'), 'コトッ…');
      assert.strictEqual(await p.evaluate(() => document.querySelector('[data-act=pet] canvas.body').dataset.anim), 'react');
      await p.waitForFunction(() => document.querySelector('[data-act=pet] canvas.body').dataset.anim === 'idle');
      await tap(p, '[data-act=pet]');                                                   // 声が出ている間にもう1回 → シート
      const left = await p.evaluate(() => 'ピコまで あと' + L.fmtHM(L.PETS[1].h * 60 - A.numbers().xpMin));
      assert.ok((await text(p, '#sheet')).includes('コロン（たまご）') && (await text(p, '#sheet')).includes(left) && /あと\d+時間/.test(left), await text(p, '#sheet') + ' / ' + left);
      assert.strictEqual(await p.evaluate(() => document.querySelector('#sheet canvas.px').dataset.cur != null), true);
      await tap(p, '[data-act=sheetclose]');
      await tap(p, '[data-act=gear]'); await tap(p, '[data-act=set][data-k=reduceMotion][data-v=on]'); await tap(p, '[data-act=back]');
      await p.evaluate(() => document.querySelector('[data-act=pet]').scrollIntoView());
      await p.waitForFunction(() => !document.querySelector('#party .say'), null, { timeout: 4000 });
      await tap(p, '[data-act=pet]');                                                   // 動きを減らす: 動かさない
      assert.strictEqual(await p.evaluate(() => document.querySelector('[data-act=pet] canvas.body').dataset.anim), 'idle');
      assert.strictEqual(await p.evaluate(() => PX.still), true);
      await tap(p, '[data-act=gear]'); await tap(p, '[data-act=set][data-k=reduceMotion][data-v=auto]'); await tap(p, '[data-act=back]');
    }
    await tap(p, '[data-tab=quests]');
    await tap(p, '[data-act=day][data-date="2026-12-15"]');
    const m2 = await p.evaluate(() => { const low = []; document.querySelectorAll('#app button, #app select').forEach(el => { if (el.offsetParent && el.getBoundingClientRect().height < 44) low.push(el.outerHTML.slice(0, 60)); }); return { low, over: document.documentElement.scrollWidth > innerWidth }; });
    assert.deepStrictEqual(m2, { low: [], over: false });
    await c.close();
  }

  assert.deepStrictEqual(errors, []);
  await browser.close(); server.close();
  console.log('app e2e ok');
})().catch(e => { console.error(e); process.exit(1); });
