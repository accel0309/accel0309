// 月替わりの流れの写真（自分で見て確かめる用）。使い方: node shot-flow.js <出力フォルダ> [幅] [高さ]
const { chromium } = require('playwright'); const srv = require('./serve.js'); const path = require('path');
const out = process.argv[2], W = +(process.argv[3] || 360), H = +(process.argv[4] || 640);
const pad = n => String(n).padStart(2, '0'), at = s => Date.parse(s + ':00+09:00');
function work(ym, hours) { const o = [], y = +ym.slice(0, 4), m = +ym.slice(5, 7); let left = hours;
  for (let d = 1; d <= 31 && left > 0; d++) { const dt = new Date(Date.UTC(y, m - 1, d)); if (dt.getUTCMonth() !== m - 1) break; const wd = dt.getUTCDay(); if (wd === 0 || wd === 6) continue;
    const h = Math.min(8, left), day = ym + '-' + pad(d); o.push({ id: 'w' + ym + d, summary: '出勤', start: { dateTime: day + 'T10:00:00+09:00' }, end: { dateTime: day + 'T' + pad(10 + (h === 8 ? 9 : h)) + ':00:00+09:00' } }); left -= h; }
  return o; }
(async () => {
  const server = await srv.start(), browser = await chromium.launch(), c = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: W === 360 ? 3 : 2.625 });
  const errs = [];
  async function open(now, events, nofx) { const p = await c.newPage(); p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 300)));
    await p.addInitScript('window.__opt=' + JSON.stringify({ now: at(now), events: events || [] }) + ';window.__nofx=' + !!nofx + ';' + srv.MOCK); await p.goto(server.url);
    if (await p.waitForSelector('[data-act=start]', { timeout: 1500 }).catch(() => null)) await p.click('[data-act=start]');
    await p.waitForFunction(() => window.S && S.boot === 'ready' && S.calState.state === 'ok' && S.progress && S.progress.lastOpenedAt && S.tale && S.tale.state === 'ready' && !S.opening, null, { timeout: 20000 }); await p.waitForTimeout(500); return p; }
  let n = 0; const snap = async (p, name) => { await p.waitForTimeout(250); await p.screenshot({ path: path.join(out, pad(++n) + name + '-' + W + '.png'), scale: 'css' }); };
  async function flip(p, name, max) { for (let i = 0; i < (max || 30); i++) { if (!(await p.evaluate(() => !!S.show))) { await p.waitForTimeout(700); if (!(await p.evaluate(() => !!S.show))) break; } await snap(p, name + i); await p.click('[data-act=shownext]'); await p.waitForTimeout(80); } }
  let p = await open('2026-12-14T09:00', work('2026-12', 128).concat(work('2027-01', 140)));
  await flip(p, 'a-first'); await snap(p, 'a-home'); await p.close();
  p = await open('2027-01-01T09:00'); await flip(p, 'b-miss'); await snap(p, 'b-home'); await p.close();
  p = await open('2027-01-27T09:00'); await flip(p, 'c-join'); await snap(p, 'c-home');
  await p.evaluate(() => { document.getElementById('main').scrollTop = 9999; }); await snap(p, 'c-home-low');
  await p.click('[data-act=hero]'); await snap(p, 'c-card'); await p.evaluate(() => { const m = document.getElementById('main'); m.scrollTop = m.scrollHeight; }); await snap(p, 'c-card-low');
  await p.click('[data-act=partysel]'); await snap(p, 'c-party');
  await browser.close(); server.close();
  if (errs.length) console.log('エラー:\n ' + errs.join('\n '));
  console.log('ok ' + n + '枚');
})().catch(e => { console.error(e); process.exit(1); });
