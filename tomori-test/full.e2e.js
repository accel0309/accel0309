// 全画面のスイッチと題名の画面を本当に動かして確かめる。カレンダーも db も作りもの（予定はすべて架空）
const assert = require('assert');
const { chromium } = require('playwright');
const srv = require('./serve.js');
const at = s => Date.parse(s + ':00+09:00');

(async () => {
  const server = await srv.start(), browser = await chromium.launch();
  const errors = [];
  async function open(c, more, init, fx) {
    const p = await c.newPage();
    p.on('pageerror', e => errors.push(String(e.stack || e)));
    p.on('console', m => { if (m.type() === 'error' && !/fonts\.g|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    await p.addInitScript('window.__opt=' + JSON.stringify(Object.assign({ now: at('2026-12-17T09:00'), events: [] }, more || {})) + ';window.__nofx=' + !fx + ';' + srv.MOCK + (init || ''));
    await p.goto(server.url);
    if (await p.waitForSelector('#gate:not([hidden])', { timeout: 300 }).catch(() => null)) return p;      // 題名の画面が出ている（全画面がオン）
    if (await p.waitForSelector('[data-act=start]', { timeout: 1200 }).catch(() => null)) await p.click('[data-act=start]');
    await p.waitForFunction(() => window.S && S.boot === 'ready' && S.calState.state === 'ok' && S.progress && S.progress.lastOpenedAt, null, { timeout: 20000 });
    return p;
  }
  const fs = p => p.evaluate(() => A.fullState());
  const text = p => p.evaluate(() => document.querySelector('#main').innerText);
  const ready = p => p.waitForFunction(() => window.S && S.boot === 'ready' && S.calState.state === 'ok' && S.progress && S.progress.lastOpenedAt, null, { timeout: 20000 });
  const gate = p => p.evaluate(() => { const g = document.querySelector('#gate'); return !!g && !g.hidden; });
  const pressed = (p, v) => p.evaluate(x => document.querySelector('[data-act=full][data-v="' + x + '"]').getAttribute('aria-pressed'), v);

  /* ---- 最初はオフ。さわっても全画面にならない ---- */
  let c = await browser.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 3 });
  let p = await open(c);
  let st = await fs(p);
  assert.ok(!st.want && !st.on && st.can, '最初はオフ');
  assert.strictEqual(await gate(p), false, 'オフの間は題名の画面を出さない');
  await p.click('#main');
  assert.strictEqual((await fs(p)).on, false);
  /* ---- 歯車でオン → すぐ全画面 ---- */
  await p.click('[data-act=gear]');
  assert.ok((await text(p)).includes('全画面'));
  assert.strictEqual(await pressed(p, 0), 'true');
  const box = await p.evaluate(() => [...document.querySelectorAll('[data-act=full]')].map(b => { const r = b.getBoundingClientRect(); return [r.width, r.height, parseFloat(getComputedStyle(b).fontSize)]; }));
  box.forEach(b => assert.ok(b[0] >= 44 && b[1] >= 44 && b[2] >= 16, 'ボタンは44px以上・文字は16px以上'));
  await p.click('[data-act=full][data-v="1"]');
  await p.waitForFunction(() => A.fullState().on, null, { timeout: 5000 });
  st = await fs(p);
  assert.ok(st.want && st.on && !st.bad);
  assert.strictEqual(await pressed(p, 1), 'true');
  assert.ok((await text(p)).includes('題名の画面をさわると全画面で始まる'));
  assert.strictEqual(await gate(p), false, 'オンにしたその場では出さない');
  assert.ok(!(await text(p)).includes('できないみたい'));
  assert.strictEqual(await p.evaluate(() => localStorage.getItem('tomori-full')), '1');
  assert.strictEqual(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, '横にはみ出さない');
  /* ---- 全画面をやめても（端末の「戻る」など）、次にさわると戻る ---- */
  await p.evaluate(() => document.exitFullscreen());
  await p.waitForFunction(() => !A.fullState().on);
  await p.click('[data-act=back]');
  await p.waitForFunction(() => A.fullState().on, null, { timeout: 5000 });
  assert.strictEqual(await p.evaluate(() => !A.top()), true, '押したボタンもそのまま効く');
  await p.close();
  /* ---- 次に開いた時: 題名の画面が出て、さわると全画面で始まる ---- */
  p = await open(c);
  assert.strictEqual(await gate(p), true);
  st = await fs(p);
  assert.ok(st.want && !st.on, 'さわるまでは入らない');
  let g = await p.evaluate(() => { const b = document.querySelector('.gatebtn'), r = b.getBoundingClientRect(), im = b.querySelector('img'), ir = im.getBoundingClientRect();
    return { w: r.width, h: r.height, text: b.innerText, img: im.complete && im.naturalWidth, iw: ir.width, ih: ir.height, ileft: ir.left, iright: ir.right, over: document.documentElement.scrollWidth > innerWidth,
      fonts: [...b.querySelectorAll('span')].map(e => parseFloat(getComputedStyle(e).fontSize)) }; });
  assert.ok(g.w === 360 && g.h === 740, '画面いっぱい');
  assert.ok(g.text.includes('灯竜トモリと') && g.text.includes('十二の灯') && g.text.includes('さわって はじめる'));
  assert.ok(g.img > 0 && g.iw === 288 && g.ih === 288 && g.ileft >= 0 && g.iright <= 360 && !g.over, '題名の絵が出ていて、はみ出さない');
  assert.deepStrictEqual(g.fonts, [32, 16]);
  await ready(p);                                                                         // 題名の画面の下で、読み込みは進む
  await p.click('.gatebtn');
  await p.waitForFunction(() => A.fullState().on, null, { timeout: 5000 });
  assert.strictEqual(await gate(p), false);
  assert.strictEqual(await p.evaluate(() => S.gate), false);
  /* ---- オフにすると出て、もう入らない ---- */
  await p.click('[data-act=gear]');
  await p.click('[data-act=full][data-v="0"]');
  await p.waitForFunction(() => !A.fullState().on, null, { timeout: 5000 });
  assert.strictEqual(await p.evaluate(() => localStorage.getItem('tomori-full')), '0');
  assert.ok(!(await text(p)).includes('題名の画面をさわると'));
  await p.click('[data-act=back]'); await p.click('#main');
  await p.waitForTimeout(300);
  assert.strictEqual((await fs(p)).on, false);
  await p.close(); await c.close();

  /* ---- オフにした次の回は、題名の画面も出ない ---- */
  c = await browser.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 3 });
  p = await open(c, null, ';try{localStorage.setItem("tomori-full","0")}catch(e){}');
  assert.strictEqual(await gate(p), false);
  await p.close(); await c.close();

  /* ---- 題名の画面が出ている間は、演出を始めない。さわってから始まる ---- */
  const pad = n => String(n).padStart(2, '0');
  const EV = [1, 2, 3, 4, 7, 8].map(d => ({ id: 'w' + d, summary: '出勤', start: { dateTime: '2026-12-' + pad(d) + 'T10:00:00+09:00' }, end: { dateTime: '2026-12-' + pad(d) + 'T19:00:00+09:00' } }));
  c = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625 });
  p = await open(c, { events: EV }, null, true);                                          // 1回目（全画面はオフ）: いつもどおり演出が出る
  await p.waitForFunction(() => !!S.show, null, { timeout: 8000 });
  await p.evaluate(() => localStorage.setItem('tomori-full', '1'));
  await p.close();
  p = await open(c, { now: at('2026-12-17T09:30') }, null, true);                           // 2回目: 題名の画面が先
  assert.strictEqual(await gate(p), true);
  await ready(p);
  await p.waitForFunction(() => S.tale && S.tale.state === 'ready' && S.world[A.curYm()] && S.world[A.curYm()].map, null, { timeout: 20000 });
  await p.waitForTimeout(1500);
  assert.strictEqual(await p.evaluate(() => !!S.show), false, '題名の画面の間は演出を始めない');
  await p.click('.gatebtn');
  await p.waitForFunction(() => !!S.show && A.fullState().on, null, { timeout: 8000 });
  assert.ok((await p.evaluate(() => S.show.pages.length)) >= 1, 'さわった後に演出が始まる');
  await p.close(); await c.close();

  /* ---- 断られる画面: ことわりを出して、何度も頼まない ---- */
  c = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625 });
  p = await open(c, null, ';window.__fsCalls=0;Element.prototype.requestFullscreen=function(){window.__fsCalls++;return Promise.reject(new TypeError("no"));};');
  await p.click('[data-act=gear]');
  await p.click('[data-act=full][data-v="1"]');
  await p.waitForFunction(() => A.fullState().bad);
  assert.ok((await text(p)).includes('この画面では全画面にできないみたい'));
  assert.ok((await text(p)).includes('しるし B2'), 'ブラウザで断られた時のしるし');
  assert.strictEqual(await pressed(p, 1), 'true');
  await p.click('[data-act=back]'); await p.click('#main'); await p.click('header');
  assert.strictEqual(await p.evaluate(() => window.__fsCalls), 1, '断られたら、その回はもう頼まない');
  await p.close();
  // 断られた画面では、次から題名の画面を出さず、さわっても頼まない。歯車でもう一度オンにした時だけ頼み直す
  p = await open(c, null, ';window.__fsCalls=0;Element.prototype.requestFullscreen=function(){window.__fsCalls++;return Promise.reject(new DOMException("no","NotAllowedError"));};');
  assert.strictEqual(await gate(p), false, '断られた画面では題名の画面を出さない');
  await p.click('#main'); await p.click('header');
  assert.strictEqual(await p.evaluate(() => window.__fsCalls), 0);
  await p.click('[data-act=gear]');
  assert.ok((await text(p)).includes('この画面では全画面にできないみたい'));
  await p.click('[data-act=full][data-v="1"]');
  await p.waitForFunction(() => window.__fsCalls === 1 && A.fullState().bad);
  assert.ok((await text(p)).includes('しるし B1'));
  assert.ok(!(await text(p)).includes('Claudeのアプリ'));
  await p.close(); await c.close();
  /* ---- アプリの中の画面（WebView）: Chrome で開くように案内する ---- */
  c = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625,
    userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel 8a Build/TEST; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36' });
  p = await open(c, null, ';Object.defineProperty(Document.prototype,"fullscreenEnabled",{get:function(){return false;}});');
  await p.click('[data-act=gear]');
  assert.ok(!(await text(p)).includes('できないみたい'), 'オフの間は何も言わない');
  await p.click('[data-act=full][data-v="1"]');
  await p.waitForFunction(() => A.fullState().bad);
  let tw = await text(p);
  assert.ok(tw.includes('この画面では全画面にできないみたい') && tw.includes('Claudeのアプリの中で開いてるみたい。Chromeで開くと全画面にできるで') && tw.includes('しるし W0'));
  assert.strictEqual(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, '横にはみ出さない');
  await p.close(); await c.close();
  c = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625 });
  await (await c.newPage()).close();
  /* ---- 全画面のしくみが無い画面 ---- */
  p = await open(c, null, ';try{localStorage.setItem("tomori-full","1")}catch(e){};Object.defineProperty(Document.prototype,"fullscreenEnabled",{get:function(){return false;}});');
  st = await fs(p);
  assert.ok(st.want && !st.can);
  assert.strictEqual(await gate(p), false, '全画面にできない画面では題名の画面を出さない');
  await p.click('#main');                                                                 // さわっても何も起きない（エラーも出ない）
  await p.click('[data-act=gear]');
  assert.ok((await text(p)).includes('この画面では全画面にできないみたい'));
  await p.close(); await c.close();

  assert.deepStrictEqual(errors, [], 'エラーが出ている:\n' + errors.join('\n'));
  await browser.close(); server.close();
  console.log('full e2e ok');
})().catch(e => { console.error(e); process.exit(1); });
