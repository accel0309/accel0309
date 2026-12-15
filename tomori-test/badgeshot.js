// 称号バッジ83個を並べた写真（自分で見て確かめる用）。使い方: node badgeshot.js <出力.png>
const { chromium } = require('playwright'); const srv = require('./serve.js');
(async () => {
  const server = await srv.start(), b = await chromium.launch(), c = await b.newContext({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 1 }), p = await c.newPage();
  await p.addInitScript('window.__opt=' + JSON.stringify({ now: Date.parse('2026-12-14T09:00:00+09:00'), events: [] }) + ';window.__nofx=true;' + srv.MOCK);
  await p.goto(server.url); await p.click('[data-act=start]');
  await p.waitForFunction(() => window.S && S.boot === 'ready' && S.tale && S.tale.state === 'ready' && S.data && S.data.by, null, { timeout: 20000 });
  await p.evaluate(() => {
    const d = document.createElement('div'); d.id = 'bs'; d.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#141a3a;display:grid;grid-template-columns:repeat(10,88px);gap:2px;padding:6px;align-content:start';
    d.innerHTML = TT.list.map(t => '<div style="width:88px;height:88px;overflow:hidden">' + A.badgeTag(t.id, 2, true) + '</div>').join('') + TT.list.slice(0, 7).map(t => '<div style="width:88px;height:88px;overflow:hidden">' + A.badgeTag(t.id, 2, false) + '</div>').join('');
    document.body.appendChild(d); PX.mount(d);
  });
  await p.waitForTimeout(400); await (await p.$('#bs')).screenshot({ path: process.argv[2] });
  await b.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
