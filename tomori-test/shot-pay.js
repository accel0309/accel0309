// shot.js のつづき: 宝箱の画面をとる。使い方: MORE=./shot-pay.js node shot.js <出力フォルダ> [幅] [高さ]。金額は作りもの
const srv = require('./serve.js');
const R = { payMonth: '2026-11', payDate: '2026-11-30', cutoff: '2026-10-31', workdays: 20, leaveRemain: 9,
  pay: [{ name: '基本給', amount: 200000 }, { name: '処遇改善手当', amount: 10000 }, { name: '普通残業', amount: 34000 }, { name: '役職手当', amount: 5000 }, { name: '食事手当', amount: 3000 }, { name: '非課税通勤手当', amount: 5000 }],
  deduct: [{ name: '健康保険', amount: 10000 }, { name: '厚生年金', amount: 18000 }, { name: '雇用保険', amount: 1200 }, { name: '子ども子育て支援金', amount: 300 }, { name: '所得税', amount: 4000 }, { name: '住民税', amount: null }],
  payTotal: 257000, deductTotal: 41500, net: 215500 };
module.exports = async (p, snap) => {
  await p.click('[data-act=back]'); await p.waitForTimeout(400); await p.click('[data-act=back]'); await p.waitForSelector('#tabs:not([hidden])');
  await p.evaluate(r => { window.__opt.sampleReply = r; }, R);
  await p.click('[data-tab=chest]'); await snap('8chest-empty');
  await p.click('[data-act=pnew]'); await snap('9photo');
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act=pick][data-i="0"]')]);
  await fc.setFiles({ name: 'm.png', mimeType: 'image/png', buffer: srv.PNG });
  await p.waitForSelector('.slot img'); await snap('10photo-picked');
  await p.evaluate(() => { window.__opt.sampleDelay = 700; });
  await p.click('[data-act=pread]'); await p.waitForFunction(() => S.pay.step === 'read'); await snap('11reading');
  await p.waitForSelector('[data-act=psave]'); await snap('12confirm');
  await p.evaluate(() => { document.getElementById('main').scrollTop = 520; }); await snap('13confirm-mid');
  await p.evaluate(() => { document.getElementById('main').scrollTop = 9999; }); await snap('14confirm-low');
  await p.fill('input[data-pg=deduct][data-pi="5"][data-pk=amount]', '8000');
  await p.click('[data-act=psave]'); await p.waitForSelector('#show:not([hidden])'); await p.evaluate(() => A.fxFinish()); await snap('15open');
  await p.click('[data-act=shownext]'); await p.waitForFunction(() => S.calState.state !== 'loading'); await p.check('input[data-act=pconf]'); await snap('16slip');
  await p.evaluate(() => { document.getElementById('main').scrollTop = 9999; }); await snap('17slip-low');
  await p.click('[data-act=back]'); await p.waitForSelector('.chests'); await snap('18chest');
  await p.click('[data-tab=home]'); await p.evaluate(() => { document.getElementById('main').scrollTop = 9999; }); await snap('19home-gold');
};
