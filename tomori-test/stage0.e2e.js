// 段階0のページを 360px と 412px で開いて、動きと見た目を確かめる
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), assert = require('assert');
const { start, MOCK } = require('./serve.js');
const OUT = process.env.SHOTS || path.join(require('os').tmpdir(), 'tomori-shots');
fs.mkdirSync(OUT, { recursive: true });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
async function open(browser, srv, w, opt) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1, locale: 'ja-JP', timezoneId: (opt && opt.tz) || 'Asia/Tokyo' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await page.clock.install({ time: new Date('2026-12-14T18:00:00+09:00') });
  await page.addInitScript({ content: 'window.__opt = ' + JSON.stringify(opt || {}) + ';' + MOCK });
  await page.goto(srv.url);
  return { ctx, page, errs };
}
const rows = page => page.evaluate(() => Object.fromEntries(Object.entries(STAGE0.S.rows).map(([k, v]) => [k, v.st + ' ' + v.msg])));
const settle = async page => { for (let i = 0; i < 40; i++) { await page.clock.runFor(100); if (await page.evaluate(() => window.STAGE0 && Object.values(STAGE0.S.rows).every(r => r.st === 'ok' || r.st === 'ng') && !!(STAGE0.S.saved || STAGE0.S.saveErr || !STAGE0.S.host))) break; } await page.clock.runFor(200); };
(async () => {
  const srv = await start();
  const browser = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1' } } : {});
  let bad = 0;
  for (const w of [360, 412]) {
    const { ctx, page, errs } = await open(browser, srv, w);
    await settle(page);
    const r = await rows(page);
    console.log(w, JSON.stringify(r));
    assert.ok(Object.values(r).every(s => s.startsWith('ok')), 'all rows ok');
    assert.strictEqual(r.cal, 'ok 読めた（これから8日間の自分の予定 4本）');
    const call = (await page.evaluate(() => window.__calls))[0];
    assert.deepStrictEqual(call, { server: 'Google Calendar', tool: 'list_events', input: { calendarId: 'test@group.calendar.google.com', startTime: '2026-12-14T00:00:00', endTime: '2026-12-22T00:00:00', timeZone: 'Asia/Tokyo', orderBy: 'startTime', pageSize: 250 } });
    const smp = await page.evaluate(() => window.__sample);
    assert.strictEqual(smp.n, 1); assert.strictEqual(smp.type, 'image/png'); assert.ok(smp.size > 500);
    assert.strictEqual(await page.evaluate(() => window.__path), 'data/users/u1');
    // 歯車 → 音
    await page.click('[data-act="gear"]'); await page.clock.runFor(100);
    await page.screenshot({ path: path.join(OUT, 's0-' + w + '-gear.png') });
    await page.click('[data-act="snd"][data-k="sfx"]'); await page.click('[data-act="snd"][data-k="bgm"]'); await page.clock.runFor(300);
    assert.deepStrictEqual(await page.evaluate(() => { const s = SND.state(); return [s.sfx, s.bgm]; }), [true, true]);
    await page.click('[data-act="gearclose"]'); await page.clock.runFor(100);
    assert.strictEqual(await page.evaluate(() => document.getElementById('gear').hidden), true);
    await page.click('[data-act="ans"][data-k="sfx"][data-v="yes"]'); await page.click('[data-act="ans"][data-k="bgm"][data-v="no"]');
    // 写真
    await page.setInputFiles('#pick', { name: 'p.png', mimeType: 'image/png', buffer: PNG }); await page.clock.runFor(300);
    await page.click('[data-act="ans"][data-k="cam"][data-v="no"]'); await page.clock.runFor(300);
    const doc = await page.evaluate(() => JSON.parse(localStorage.getItem('mockdb')).stage0);
    assert.deepStrictEqual(doc.ans, { sfx: 'yes', bgm: 'no', pick: 'yes', cam: 'no' });
    // 自分の予定4本は 12/15・12/16・12/18（終日）・12/19（朝5:00。UTCでは前の日）の4日ぶん
    assert.deepStrictEqual([doc.cal.ok, doc.cal.n, doc.cal.mine, doc.cal.days, doc.read.match, doc.read.max, doc.asset.ok, doc.opens, doc.photo.w], [true, 5, 4, 4, true, 4, true, 1, 1]);
    assert.ok(!JSON.stringify(doc).includes('じぶん'), 'no titles in saved result');
    // 見た目: 横にはみ出さない・押す所は44px以上
    const over = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 0.5 && getComputedStyle(e).display !== 'none').map(e => e.tagName + '.' + e.className).slice(0, 5));
    const small = await page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && (b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 44)).map(b => b.textContent.trim()));
    const fonts = await page.evaluate(() => [...document.querySelectorAll('p, li, b, span, button, figcaption')].filter(e => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 14).length);
    console.log(w, 'overflow', over, 'small', small, 'tiny text', fonts);
    assert.strictEqual(over.length + small.length + fonts, 0);
    await page.setViewportSize({ width: w, height: 2000 }); await page.clock.runFor(100);
    await page.screenshot({ path: path.join(OUT, 's0-' + w + '.png') });
    // 開き直す: 答えが残り、絵は置き直さない
    await page.reload(); await settle(page);
    const again = await page.evaluate(() => [STAGE0.S.ans.sfx, STAGE0.S.ans.cam, STAGE0.S.opens, window.__up || 0, STAGE0.S.rows.asset.res.fresh]);
    assert.deepStrictEqual(again, ['yes', 'no', 2, 0, false]);
    if (errs.length) { bad++; console.log('ERRORS', errs); }
    await ctx.close();
  }
  { // カレンダーの許可がまだ → もう一度で通る
    const { ctx, page, errs } = await open(browser, srv, 360, { calFail: 1, badRead: true });
    await settle(page);
    let r = await rows(page); console.log('fail', JSON.stringify(r));
    assert.ok(r.cal.startsWith('ng 許可がまだ')); assert.ok(r.read.startsWith('ok 返事は来たけど'));
    await page.screenshot({ path: path.join(OUT, 's0-360-fail.png'), fullPage: true });
    await page.click('[data-act="retry"][data-k="cal"]'); await page.clock.runFor(500);
    r = await rows(page); assert.ok(r.cal.startsWith('ok'));
    assert.strictEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('mockdb')).stage0.cal.ok), true);
    if (errs.length) { bad++; console.log('ERRORS', errs); }
    await ctx.close();
  }
  { // 写真が送れない・Claude の外で開いた・端末の時間帯が違う
    let o = await open(browser, srv, 360, { noImages: true }); await settle(o.page);
    assert.ok((await rows(o.page)).read.startsWith('ng この画面では写真を送られへん')); await o.ctx.close();
    o = await open(browser, srv, 360, { nohost: true }); await settle(o.page);
    assert.ok((await o.page.textContent('#main')).includes('Claude の中で開くと動くで')); await o.ctx.close();
    o = await open(browser, srv, 360, { tz: 'America/Los_Angeles' }); await settle(o.page);
    assert.strictEqual((await o.page.evaluate(() => window.__calls))[0].input.startTime, '2026-12-14T00:00:00'); await o.ctx.close();
  }
  await browser.close(); srv.close();
  console.log(bad ? 'FAILED' : 'stage0 e2e ok');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
