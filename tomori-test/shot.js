// 画面の写真をとる（自分で見て確かめる用）。使い方: node shot.js <出力フォルダ> [幅] [高さ]
const { chromium } = require('playwright'); const srv = require('./serve.js'); const path = require('path');
const ME = srv.ME, out = process.argv[2], W = +(process.argv[3] || 360), H = +(process.argv[4] || 640);
const ev = (id, title, s, e, more) => Object.assign({ id, summary: title, start: { dateTime: s + ':00+09:00' }, end: { dateTime: e + ':00+09:00' } }, more || {});
const EV = [ev('d1', '出勤', '2026-12-01T10:00', '2026-12-01T18:00'), ev('d2', '夜勤', '2026-12-02T17:00', '2026-12-03T10:00'), ev('d3', '夜勤', '2026-12-05T17:00', '2026-12-06T10:00'),
  ev('d4', ME + '｜外部訪問', '2026-12-08T18:30', '2026-12-08T20:30'), ev('k1', '訪問看護', '2026-12-09T10:00', '2026-12-09T11:00', { recurringEventId: 'kango' }),
  ev('d8', '出勤', '2026-12-10T10:00', '2026-12-10T18:00'), ev('d9', '出勤', '2026-12-11T14:00', '2026-12-11T22:00'), ev('d10', '夜勤', '2026-12-12T17:00', '2026-12-13T10:00'),
  ev('d5', '出勤', '2026-12-15T14:00', '2026-12-15T18:30'), ev('d5b', ME + '｜外部訪問', '2026-12-15T18:30', '2026-12-15T20:30'), ev('d5c', '出勤', '2026-12-15T20:30', '2026-12-15T22:00'),
  ev('w17', '出勤', '2026-12-17T14:00', '2026-12-17T22:00'), ev('d6', '夜勤', '2026-12-19T17:00', '2026-12-20T10:00'), ev('w24', '有休', '2026-12-24T14:00', '2026-12-24T22:00'),
  { id: 'a1', summary: '休み', start: { date: '2026-12-28' }, end: { date: '2026-12-29' } }, ev('d7', ME + '｜外部訪問', '2026-12-28T18:30', '2026-12-28T20:30')];
(async () => {
  const server = await srv.start(), browser = await chromium.launch(), c = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DSF || (W === 360 ? 3 : 2.625)) }), p = await c.newPage();
  await p.addInitScript('window.__opt=' + JSON.stringify({ now: Date.parse('2026-12-14T09:00:00+09:00'), events: EV }) + ';window.__nofx=' + (process.env.FX ? 'false' : 'true') + ';' + srv.MOCK);
  await p.goto(server.url); await p.waitForSelector('[data-act=start]'); await p.waitForTimeout(400);
  const snap = async n => { await p.waitForTimeout(250); await p.screenshot({ path: path.join(out, n + '-' + W + '.png'), scale: process.env.REAL ? 'device' : 'css' }); };   // REAL=1 で実ピクセルのまま撮る（にじみを見る用）
  await snap('0start'); await p.click('[data-act=start]');
  await p.waitForFunction(() => S.boot === 'ready' && S.calState.state === 'ok' && S.progress.lastOpenedAt); await snap('1home');
  await p.evaluate(() => { document.getElementById('main').scrollTop = 9999; }); await snap('2home-low');
  await p.click('[data-tab=quests]'); await snap('3quests');
  await p.click('[data-act=day][data-date="2026-12-15"]'); await snap('4day');
  await p.click('[data-act=add]'); await p.click('[data-act=addkind][data-kind=night]'); await snap('5add');
  await p.click('[data-act=sheetclose]'); await p.click('[data-act=back]'); await p.waitForSelector('#tabs:not([hidden])');
  await p.click('[data-tab=home]'); await p.click('[data-act=check]'); await snap('6check');
  await p.click('[data-act=gear]'); await snap('7gear');
  if (process.env.MORE) await require(process.env.MORE)(p, snap);
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
