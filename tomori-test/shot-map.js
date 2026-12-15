// ちずタブの写真（shot.js の MORE= で使う）: ちずを開いて、上・コマのあたり・カードを撮る
module.exports = async (p, snap) => {
  for (let i = 0; i < 3 && await p.evaluate(() => document.getElementById('tabs').hidden); i++) { await p.click('[data-act=back]'); await p.waitForTimeout(400); }
  await p.click('[data-tab=map]');
  await p.waitForSelector('#mapbox', { timeout: 20000 }); await p.waitForTimeout(700);
  await snap('8map');
  await p.evaluate(() => { document.getElementById('mapscroll').scrollTop = 0; }); await snap('8map-top');
  await p.evaluate(() => { const s = document.getElementById('mapscroll'); s.scrollTop = s.scrollHeight; }); await snap('8map-bottom');
  const b = await p.$('.mo[data-kind=boss][data-i="2"]'); if (b) { await b.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(200); await b.click({ force: true }); await snap('9card-boss'); await p.click('[data-act=sheetclose]'); }
  const t = await p.$('.mo[data-kind=town][data-i="0"]'); if (t) { await t.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(200); await t.click({ force: true }); await snap('9card-town'); await p.click('[data-act=sheetclose]'); }
  await p.click('[data-act=maptab][data-t=world]'); await p.waitForSelector('#mapbox[data-kind=world]', { timeout: 20000 }); await p.waitForTimeout(500); await snap('9world');
  await p.evaluate(() => { document.getElementById('mapscroll').scrollTop = 0; }); await snap('9world-top');
  await p.click('.mo[data-act=country][data-k="0"]', { force: true }); await snap('9country'); await p.click('[data-act=sheetclose]');
  await p.click('[data-tab=home]'); await snap('9home');
};
