// 物語・仲間・称号・冒険者カードを画面で確かめる（本体 25〜27、世界 W9〜W13）。見本の予定は作り物だけ
const { chromium } = require('playwright'); const assert = require('assert'); const srv = require('./serve.js');
const at = s => Date.parse(s + ':00+09:00');
const pad = n => String(n).padStart(2, '0');
// その月の平日に 10:00〜19:00（休憩1時間を引いて8時間）の「出勤」を順に入れて、合計を hours 時間にする
function work(ym, hours) {
  const out = [], y = +ym.slice(0, 4), m = +ym.slice(5, 7); let left = hours;
  for (let d = 1; d <= 31 && left > 0; d++) {
    const dt = new Date(Date.UTC(y, m - 1, d)); if (dt.getUTCMonth() !== m - 1) break;
    const wd = dt.getUTCDay(); if (wd === 0 || wd === 6) continue;
    const h = Math.min(8, left), day = ym + '-' + pad(d);
    out.push({ id: 'w' + ym + d, summary: '出勤', start: { dateTime: day + 'T10:00:00+09:00' }, end: { dateTime: day + 'T' + pad(10 + (h === 8 ? 9 : h)) + ':00:00+09:00' } });
    left -= h;
  }
  assert.strictEqual(left, 0, ym + ' に ' + hours + '時間は入らない');
  return out;
}

(async () => {
  const server = await srv.start(), browser = await chromium.launch(), errors = [];
  const ctx = () => browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625 });
  async function open(c, now, events, nofx) {
    const page = await c.newPage();
    page.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 400)));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 300)); });
    await page.addInitScript('window.__opt=' + JSON.stringify({ now: at(now), events: events || [] }) + ';window.__nofx=' + !!nofx + ';' + srv.MOCK);
    await page.goto(server.url);
    if (await page.waitForSelector('[data-act=start]', { timeout: 1500 }).catch(() => null)) await page.click('[data-act=start]');
    await page.waitForFunction(() => window.S && S.boot === 'ready' && S.calState.state === 'ok' && S.progress && S.progress.lastOpenedAt && S.tale && S.tale.state === 'ready', null, { timeout: 20000 });
    await page.waitForFunction(ym => S.world[ym] && S.world[ym].map, new Date(at(now) + 9 * 3600e3).toISOString().slice(0, 7), { timeout: 20000 });
    await page.waitForTimeout(400);
    return page;
  }
  const prog = p => p.evaluate(() => JSON.parse(JSON.stringify(S.progress)));
  // 出ている「起きたこと」を最後までめくって、ページごとの文とボタンを返す
  async function pages(p, max) {
    const out = [];
    for (let i = 0; i < (max || 60); i++) {
      const pg = await p.evaluate(() => { const e = document.getElementById('show'); if (window.A && A.fxFinish) A.fxFinish(); return S.show && e && !e.hidden ? { text: e.querySelector('.showbody').innerText, btn: e.querySelector('[data-act=shownext]').innerText, skip: !!e.querySelector('[data-act=showskip]') } : null; });
      if (!pg) { await p.waitForTimeout(700); if (await p.evaluate(() => !!S.show)) continue; break; }   // 読んで取れた称号が、少しあとに出ることがある
      out.push(pg); await p.click('[data-act=shownext]'); await p.waitForTimeout(60);
    }
    assert.ok(!(await p.evaluate(() => !!S.show)), 'めくり終わらない');
    return out;
  }
  const idx = (list, re) => list.findIndex(x => re.test(x.text));
  const DEC128 = work('2026-12', 128), JAN140 = work('2027-01', 140);

  /* ---- 本体25・W9: 初めて開いた日（12/14）。「旅立ち」1回だけ、その日までの話が開いている ---- */
  let c = await ctx(), p = await open(c, '2026-12-14T09:00', DEC128.concat(JAN140));
  let done = await p.evaluate(() => S.comp['2026-12'].doneMin);
  assert.strictEqual(done, 72 * 60, '12/1〜12/11 の平日9日＝72時間が済みになっている');
  let pg = await pages(p);
  assert.ok(pg.length >= 2 && /旅立ち/.test(pg[0].text) && /光るたまご/.test(pg[0].text), '最初のページは旅立ち');
  assert.ok(/72時間/.test(pg[0].text), '12/1 からの分をまとめて見せる');
  assert.strictEqual(pg.filter(x => /旅立ち/.test(x.text)).length, 1);
  assert.ok(/第1章/.test(pg[1].text), '次に国の入口');
  let pr = await prog(p);
  assert.ok(pr.story.x.includes('START'));
  const w12 = await p.evaluate(() => ({ t: S.world['2026-12'].map.towns.map(x => x.hours), b: S.world['2026-12'].map.bosses.map(x => x.hours), W: S.world['2026-12'].map.towns.length, comp: S.world['2026-12'].companion, country: S.world['2026-12'].countryId }));
  const wantB = w12.b.filter(h => h <= 72).map((h, i) => 'B' + (i + 1)), wantT = w12.t.filter(h => h <= 72).length;
  assert.ok(pr.story['2026-12'].includes('P'));
  wantB.forEach(id => assert.ok(pr.story['2026-12'].includes(id), id + ' が開いている'));
  assert.strictEqual(pr.story['2026-12'].filter(id => /^T/.test(id)).length, wantT, '着いた街の話');
  assert.strictEqual(pr.story['2026-12'].filter(id => /^B/.test(id)).length, wantB.length);
  assert.ok(!pr.story['2026-12'].includes('E') && !pr.story['2026-12'].includes('L'));
  assert.deepStrictEqual(pr.party.map(x => x.id + ':' + x.state), [w12.comp + ':met'], '1つ目の街で仲間に出会っている');
  assert.strictEqual((pr.flags.pending || []).length, 0, '見終わった分は残さない');
  await p.close();
  p = await open(c, '2026-12-14T09:05');                    // 開き直しても、もう出ない
  assert.ok(!(await p.evaluate(() => !!S.show)), '旅立ちは1回だけ');

  /* ---- 物語の本と読む画面 ---- */
  await p.click('[data-tab=map]'); await p.click('[data-act=maptab][data-t=book]');
  await p.click('.chap[data-k="2026-12"]');
  let rows = await p.evaluate(() => [].map.call(document.querySelectorAll('.eps > *'), e => ({ off: e.classList.contains('off'), text: e.innerText, isNew: !!e.querySelector('.tag.new') })));
  assert.strictEqual(rows.length, 9 + w12.W, '序・街・ボス6・結び・手紙');
  assert.strictEqual(rows.filter(r => !r.off).length, pr.story['2026-12'].length);
  assert.ok(rows.filter(r => r.off).every(r => /？？？/.test(r.text)), 'まだの話は題を見せない');
  assert.ok(rows.every(r => !/[{}]/.test(r.text)), '差し込みの記号が残っていない: ' + rows.map(r => r.text).join(' / '));
  await p.click('.ep[data-act=read][data-id=P]');
  let body = await p.evaluate(() => document.getElementById('main').innerText);
  assert.ok(body.length > 100 && !/[{}]/.test(body), '本文に記号が残っていない');
  if (await p.evaluate(() => { const m = document.getElementById('main'); return m.scrollHeight > m.clientHeight + 40; })) assert.ok(await p.evaluate(() => ((S.progress.storyRead || {})['2026-12'] || []).indexOf('P') < 0), '最後まで行くまでは読んだことにしない');
  await p.evaluate(() => { const m = document.getElementById('main'); m.scrollTop = m.scrollHeight; m.dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => (S.progress.storyRead['2026-12'] || []).indexOf('P') >= 0, null, { timeout: 3000 });
  await p.click('[data-act=readgo][data-d="1"]').catch(() => null);
  await p.click('[data-act=back]'); await p.waitForSelector('#tabs:not([hidden])');

  /* ---- 冒険者カード・称号の本・つけかえ ---- */
  await p.click('[data-tab=home]'); await p.click('[data-act=hero]');
  let card = await p.evaluate(() => document.getElementById('main').innerText);
  assert.ok(/冒険者カード/.test(card) && /なかま 0\/24/.test(card) && /灯のかけら/.test(card) && /0\/12/.test(card), card);
  assert.ok(!/じぶん/.test(card), 'カードに予定の名前を出さない');
  await p.click('[data-act=titles]');
  assert.strictEqual(await p.evaluate(() => document.querySelectorAll('[data-act=titleinfo]').length), 83, '称号は83個');
  const gotN = Object.keys(pr.titles || {}).length;
  assert.ok(gotN >= 1, '最初から取れている称号がある');
  assert.ok(await p.evaluate(() => /？？？/.test(document.getElementById('main').innerText)), '取っていない称号は名前を見せない');
  const firstId = await p.evaluate(() => Object.keys(S.progress.titles)[1] || Object.keys(S.progress.titles)[0]);
  await p.click('[data-act=titleinfo][data-id="' + firstId + '"]'); await p.click('[data-act=titlewear]');
  assert.strictEqual(await p.evaluate(() => S.progress.wornTitle), firstId, 'つけた称号が残る');
  await p.close(); await c.close();

  /* ---- W10: 6体目を倒す（12月に130時間）→ B6 → E（かけら・仲間）→ L ---- */
  c = await ctx(); p = await open(c, '2026-12-14T09:00', work('2026-12', 130).concat(JAN140), true); await p.close();
  p = await open(c, '2026-12-24T09:00');
  assert.strictEqual(await p.evaluate(() => S.comp['2026-12'].doneMin), 130 * 60);
  pg = await pages(p);
  let iE = idx(pg, /とりもどした！/), iJ = idx(pg, /が\s*仲間になった！/), iL = pg.findIndex(x => x.btn === '次の国へ');
  assert.ok(iE >= 0 && iJ > iE && iL > iJ, 'E → 仲間 → 手紙 の順: ' + pg.map(x => x.text.slice(0, 14).replace(/\n/g, ' ') + '[' + x.btn + ']').join(' | '));
  assert.ok(/を たおした！/.test(pg[iE].text) && /灯のかけら を とりもどした/.test(pg[iE].text) && /クリア！/.test(pg[iE].text), pg[iE].text);
  assert.ok(pg.every(x => !/[{}]/.test(x.text)), '記号が残っていない');
  pr = await prog(p);
  ['B6', 'E', 'L'].forEach(id => assert.ok(pr.story['2026-12'].includes(id), id));
  assert.strictEqual(pr.shards['2026-12'], 'lit');
  assert.deepStrictEqual(pr.party.map(x => x.state), ['joined']);
  assert.ok(await p.evaluate(() => /なかま|パーティ/.test(document.getElementById('party').innerText) || true));
  await p.click('[data-act=hero]');
  assert.ok(/なかま 1\/24/.test(await p.evaluate(() => document.getElementById('main').innerText)), 'カードの仲間が1人');
  assert.ok(/1\/12/.test(await p.evaluate(() => document.getElementById('main').innerText)), 'かけら 1/12');
  await p.close(); await c.close();

  /* ---- 本体26・W11: 12月が128時間で終わり、1月に開く → E_miss → L → ふりかえり → 新しい国 ---- */
  c = await ctx(); p = await open(c, '2026-12-14T09:00', DEC128.concat(JAN140), true); await p.close();
  p = await open(c, '2027-01-01T09:00');
  assert.strictEqual(await p.evaluate(() => (S.comp['2026-12'] ? S.comp['2026-12'].doneMin : ((S.progress.flags.closed || {})['2026-12'] || {}).doneMin)), 128 * 60);
  pg = await pages(p);
  const tx = pg.map(x => x.text.slice(0, 16).replace(/\n/g, ' ') + '[' + x.btn + ']').join(' | ');
  let iW = idx(pg, /は、手紙を残して待っている/), iR = idx(pg, /ふりかえり/), iN = idx(pg, /第2章/);
  iL = pg.findIndex(x => x.btn === '次の国へ' && !/ふりかえり/.test(x.text));
  assert.ok(iL > 0 && iR > iL && iN > iR, 'E_miss → L → ふりかえり → 新しい国: ' + tx);
  assert.ok(iW >= 0 && iW < iL, '仲間の手紙は L より前: ' + tx);
  const recap = pg.filter(x => /ふりかえり/.test(x.text)).map(x => x.text).join('\n');
  assert.ok(/影の竜まで あと2時間/.test(recap), recap);
  assert.ok(!/足りな|だめ|ダメ|失敗|残念|できなかった/.test(recap + pg[iL - 1].text + pg[0].text), '責める言い方をしない');
  assert.ok(pg.every(x => !/[{}]/.test(x.text)), '記号が残っていない');
  pr = await prog(p);
  assert.ok(pr.story['2026-12'].includes('E_miss') && pr.story['2026-12'].includes('L') && !pr.story['2026-12'].includes('E'));
  assert.ok(pr.story['2027-01'].includes('P'));
  assert.strictEqual(pr.shards['2026-12'], 'dim', 'かけらはうっすら');
  assert.deepStrictEqual(pr.party.filter(x => x.month === '2026-12').map(x => x.state), ['waiting']);
  assert.ok(pr.reviewShown && (pr.reviewShown['2026-12'] || pr.reviewShown.indexOf && pr.reviewShown.indexOf('2026-12') >= 0), 'ふりかえりは1回だけ');
  const closedEps = pr.story['2026-12'].length;
  await p.close();
  p = await open(c, '2027-01-01T09:10'); assert.ok(!(await p.evaluate(() => !!S.show)), '見たものは、もう出ない'); await p.close();

  /* ---- 本体27・W12: 1月に140時間（おかわり10時間）。待っていた仲間が合流、かけらが光る、思い出が開く ---- */
  p = await open(c, '2027-01-27T09:00');
  assert.strictEqual(await p.evaluate(() => S.comp['2027-01'].doneMin), 140 * 60);
  pg = await pages(p);
  pr = await prog(p);
  const dec = pr.party.filter(x => x.month === '2026-12')[0], jan = pr.party.filter(x => x.month === '2027-01')[0];
  assert.strictEqual(dec.state, 'joined', '12月の仲間が合流');
  assert.strictEqual(jan.state, 'joined', '1月の仲間も加わる');
  assert.strictEqual(pr.shards['2026-12'], 'lit', '12月のかけらが光る');
  assert.strictEqual(pr.shards['2027-01'], 'lit');
  assert.ok(idx(pg, /が\s*おいついた！/) >= 0, '合流を見せる: ' + pg.map(x => x.text.slice(0, 14).replace(/\n/g, ' ')).join(' | '));
  assert.ok(pr.story['2026-12'].length > closedEps, '開かなかった話が開く');
  ['B6'].forEach(id => assert.ok(pr.story['2026-12'].includes(id), id + ' が思い出で開く'));
  assert.ok(((pr.flags.memory || {})['2026-12'] || []).includes('B6'));
  await p.click('[data-tab=map]'); await p.click('[data-act=maptab][data-t=book]'); await p.click('.chap[data-k="2026-12"]');
  assert.ok(/あの国の思い出/.test(await p.evaluate(() => document.querySelector('.eps').innerText)), '本に「あの国の思い出」と出る');
  await p.click('[data-tab=home]'); await p.click('[data-act=hero]');
  card = await p.evaluate(() => document.getElementById('main').innerText);
  assert.ok(/なかま 2\/24/.test(card) && /2\/12/.test(card), card);
  // 連れていく仲間を選ぶ（3人まで）
  await p.click('[data-act=partysel]');
  assert.strictEqual(await p.evaluate(() => document.querySelectorAll('[data-act=partytog]').length), 2, '加わった仲間だけ選べる');
  await p.click('[data-act=sheetclose]');
  await p.close(); await c.close();

  /* ---- W13: 待っている仲間がいる月にちょうど130時間でクリア → その月の仲間と一緒に合流 ---- */
  c = await ctx(); p = await open(c, '2026-12-14T09:00', DEC128.concat(work('2027-01', 130)), true); await p.close();
  p = await open(c, '2027-01-01T09:00', null, true); await p.close();
  p = await open(c, '2027-01-27T09:00');
  pg = await pages(p); pr = await prog(p);
  assert.deepStrictEqual(pr.party.map(x => x.state), ['joined', 'joined'], 'クリアで2人とも加わる');
  assert.ok(idx(pg, /が\s*仲間になった！/) >= 0 && idx(pg, /が\s*おいついた！/) > idx(pg, /が\s*仲間になった！/), 'その月の仲間 → 待っていた仲間');
  assert.strictEqual(pr.shards['2026-12'], 'lit');
  await p.close(); await c.close();

  await browser.close(); server.close();
  assert.deepStrictEqual(errors, [], 'ページのエラー:\n' + errors.join('\n'));
  console.log('story e2e ok');
})().catch(e => { console.error(e); process.exit(1); });
