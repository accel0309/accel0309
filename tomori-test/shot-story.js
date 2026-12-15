// 物語の本・読む画面・冒険者カード・称号の本の写真（shot.js の MORE= で使う）
module.exports = async (p, snap) => {
  const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  for (let i = 0; i < 3 && await p.evaluate(() => document.getElementById('tabs').hidden); i++) { await p.click('[data-act=back]'); await p.waitForTimeout(400); }
  const tryClick = async (sel, name) => { const e = await p.$(sel); if (!e) { console.log('  無い: ' + sel); return false; } await e.click({ force: true }); await p.waitForTimeout(300); if (name) await snap(name); return true; };
  await p.click('[data-tab=map]'); await p.waitForSelector('#mapbox', { timeout: 20000 });
  await p.waitForFunction(() => S.tale && S.tale.state === 'ready', null, { timeout: 20000 }).catch(() => console.log('  物語が読めてない: ' + 'state'));
  await tryClick('[data-act=maptab][data-t=book]', 'a1book');
  await p.evaluate(() => { const m = document.getElementById('main'); if (m) m.scrollTop = 9999; const s = document.querySelector('.book'); if (s) s.scrollIntoView(false); }); await snap('a2book-low');
  await tryClick('.chap[data-act=bookch][data-k="2026-12"]', 'a2book-open');
  if (await tryClick('.ep[data-act=read]', 'a3read')) {
    await p.evaluate(() => { const m = document.getElementById('main'); m.scrollTop = m.scrollHeight; }); await snap('a4read-end');
    await tryClick('[data-act=back]');
  }
  await p.click('[data-tab=home]'); await p.waitForTimeout(300); await snap('b0home');
  if (await tryClick('[data-act=hero]', 'b1card')) {
    await p.evaluate(() => { const m = document.getElementById('main'); m.scrollTop = m.scrollHeight; }); await snap('b2card-low');
    if (await tryClick('[data-act=titles]', 'c1titles')) {
      await p.evaluate(() => { const m = document.getElementById('main'); m.scrollTop = 600; }); await snap('c2titles-mid');
      await tryClick('[data-act=titleinfo]', 'c3title');
      await tryClick('[data-act=sheetclose]');
      await tryClick('[data-act=back]');
    }
    await tryClick('[data-act=back]');
  }
  await tryClick('[data-act=partysel]', 'd1party'); await tryClick('[data-act=sheetclose]');
  console.log('  状態: ' + JSON.stringify(await p.evaluate(() => ({ tale: S.tale && S.tale.state, story: Object.keys(S.progress.story || {}).map(k => k + ':' + Object.keys(S.progress.story[k]).join('/')), party: S.progress.party, pending: ((S.progress.flags || {}).pending || []).length, titles: Object.keys(S.progress.titles || {}).length }))).slice(0, 900));
  if (errs.length) console.log('  エラー:\n   ' + errs.join('\n   '));
};
