// 宝箱（給料明細）を本当に動かして確かめる（段階3）。カレンダーも db も読み取りも作りもの。金額・予定はすべて架空
const assert = require('assert');
const { chromium } = require('playwright');
const srv = require('./serve.js');
const ME = srv.ME;
const at = w => Date.parse(w + ':00+09:00');
const ev = (id, title, s, e, more) => Object.assign({ id, summary: title, start: { dateTime: s + ':00+09:00' }, end: { dateTime: e + ':00+09:00' }, description: 'ひみつのメモ' }, more || {});
const EVENTS = () => [
  // 10月: 勤務の日 4日（有休を入れると5日）、土曜夜勤 34時間
  ev('o1', '出勤', '2026-10-05T10:00', '2026-10-05T18:00'), ev('o2', '出勤', '2026-10-06T14:00', '2026-10-06T18:30'), ev('o3', ME + '｜外部訪問', '2026-10-06T18:30', '2026-10-06T20:30'),
  ev('o4', '夜勤', '2026-10-10T17:00', '2026-10-11T10:00'), ev('o5', '夜勤', '2026-10-17T17:00', '2026-10-18T10:00'), ev('o6', '有休', '2026-10-20T10:00', '2026-10-20T18:00'),
  // 11月: 勤務の日 2日、土曜夜勤 17時間、有休が同じ日に2本
  ev('n1', '夜勤', '2026-11-07T17:00', '2026-11-08T10:00'), ev('n2', '出勤', '2026-11-09T10:00', '2026-11-09T18:00'),
  ev('n3', '有休', '2026-11-12T10:00', '2026-11-12T14:00'), ev('n4', '有休', '2026-11-12T14:00', '2026-11-12T18:00'),
  // 12月: 土曜夜勤 17時間が済み
  ev('d1', '出勤', '2026-12-01T10:00', '2026-12-01T18:00'), ev('d3', '夜勤', '2026-12-05T17:00', '2026-12-06T10:00'), ev('d6', '夜勤', '2026-12-19T17:00', '2026-12-20T10:00')
];
const NOW = at('2026-12-14T09:00');
const DED = [{ name: '健康保険', amount: 10000 }, { name: '厚生年金', amount: 18000 }, { name: '雇用保険', amount: 1200 }, { name: '所得税', amount: 4000 }];
const NOV = { payMonth: '2026-11', payDate: '2026-11-30', cutoff: '2026-10-31', workdays: 4, leaveRemain: 9,
  pay: [{ name: '基本給', amount: 200000 }, { name: '処遇改善手当', amount: 10000 }, { name: '普通残業', amount: 34000 }, { name: '非課税通勤手当', amount: 5000 }, { name: 'なぞの手当', amount: 0 }],
  deduct: DED.concat([{ name: '住民税', amount: null }]), payTotal: 249000, deductTotal: 41200, net: 207800 };
const DEC = { payMonth: '2026-12', payDate: '2026-12-31', cutoff: '2026-11-30', workdays: 2, leaveRemain: 8,
  pay: [{ name: '基本給', amount: 200000 }, { name: '処遇改善手当', amount: 10000 }, { name: '普通残業', amount: 19000 }, { name: '非課税通勤手当', amount: 5000 }],
  deduct: DED.concat([{ name: '住民税', amount: 8000 }]), payTotal: 234000, deductTotal: 41200, net: 192800 };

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
  const idle = page => page.waitForFunction(() => S.calState.state !== 'loading', null, { timeout: 8000 });
  const db = page => page.evaluate(() => JSON.parse(localStorage.getItem('mockdb') || '{}'));
  const text = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : null; }, sel || '#main');
  const tap = (page, sel) => page.click(sel);
  const first = async (c, opt) => { const p = await open(c, Object.assign({ now: NOW, events: EVENTS() }, opt)); await p.waitForSelector('[data-act=start]'); await tap(p, '[data-act=start]'); await ready(p); return p; };
  const pick = async (p, i, file) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), tap(p, '[data-act=pick][data-i="' + i + '"]')]); await fc.setFiles(file || { name: 'meisai.png', mimeType: 'image/png', buffer: srv.PNG }); };
  const reply = (p, r, more) => p.evaluate(([r, more]) => { window.__opt.sampleReply = r; Object.assign(window.__opt, { sampleFail: null }, more || {}); }, [r, more]);
  const fill = async (p, sel, v) => { await p.fill(sel, String(v)); };
  const layout = p => p.evaluate(() => {
    const small = [], low = [];
    document.querySelectorAll('#app *').forEach(el => {
      if (!el.offsetParent) return;
      const own = Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim());
      if (own && parseFloat(getComputedStyle(el).fontSize) < 16) small.push(el.outerHTML.slice(0, 80));
      if ((el.tagName === 'BUTTON' || el.tagName === 'SELECT' || el.tagName === 'INPUT') && el.type !== 'checkbox' && el.getBoundingClientRect().height < 44 && !el.classList.contains('pname')) low.push(el.outerHTML.slice(0, 80));
    });
    return { small, low, over: document.documentElement.scrollWidth > innerWidth };
  });
  const OKL = { small: [], low: [], over: false };

  // ---- 明細が無い間: ゴールドは「明細を1枚入れると予測が出ます」、ポーションは「宝箱を開けると分かる」 ----
  let c = await ctx(360, 640), p = await first(c, { sampleReply: NOV });
  let t = await text(p);
  assert.ok(t.includes('明細を1枚入れると予測が出ます') && t.includes('宝箱を開けると分かる'));
  await tap(p, '[data-tab=chest]');
  t = await text(p);
  assert.ok(t.includes('まだ宝箱がないで') && t.includes('明細の写真を入れる'));
  assert.deepStrictEqual(await layout(p), OKL);

  // ---- 写真を選ぶ: JPEG/PNG だけ。1枚入れたら「読み取る」が押せる ----
  await tap(p, '[data-act=pnew]');
  assert.strictEqual(await p.isDisabled('[data-act=pread]'), true);
  await pick(p, 0, { name: 'meisai.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF') });
  assert.ok((await text(p)).includes('写真（JPEGかPNG）にしてな'));
  assert.strictEqual(await p.isDisabled('[data-act=pread]'), true);
  await pick(p, 0);
  await p.waitForSelector('.slot img');
  assert.strictEqual(await p.isDisabled('[data-act=pread]'), false);
  assert.deepStrictEqual(await layout(p), OKL);

  // ---- 読み取り → 確かめる画面。#21 足し算が合わない → 合わない行が出る。読めなかった欄は空でオレンジ ----
  await tap(p, '[data-act=pread]');
  await p.waitForSelector('[data-act=psave]');
  let sm = await p.evaluate(() => window.__sample);
  assert.strictEqual(sm.length, 1); assert.strictEqual(sm[0].n, 3);                      // 1枚の時は 全体＋2つに分けた拡大
  assert.ok(sm[0].prompt.includes('"payMonth"') && sm[0].prompt.includes('"deduct"') && sm[0].prompt.includes('null'));
  assert.ok(!sm[0].prompt.includes(ME) && !sm[0].prompt.includes('訪問'));               // 予定の中身は渡さない
  assert.strictEqual(sm[0].cache, undefined);
  assert.strictEqual(await p.evaluate(() => window.__up), 1);                             // 写真は1枚だけ置いた
  t = await text(p);
  assert.ok(t.includes('控除の合計が合わへん（差 8,000円）。読み取りか明細の数字を確かめてね'), t);
  assert.ok(!t.includes('支給の合計が合わへん') && t.includes('読めへんかったで'));
  assert.ok(t.includes('報酬の金貨') && t.includes('旅の路銀') && t.includes('なぞの手当'));
  assert.strictEqual(await p.inputValue('select[data-pf=payMonth]'), '2026-11');
  assert.strictEqual(await p.inputValue('input[data-pf=payDate]'), '2026-11-30');
  assert.strictEqual(await p.evaluate(() => document.querySelector('input[data-pg=deduct][data-pi="4"][data-pk=amount]').classList.contains('bad')), true);
  assert.deepStrictEqual(await layout(p), OKL);
  assert.strictEqual(Object.keys(await db(p)).filter(k => k.startsWith('payslip')).length, 0);   // 保存するまでは何も入らない
  // 戻ろうとしたら聞く
  await tap(p, '[data-act=back]');
  assert.ok((await text(p, '#dialog')).includes('保存せんと戻る？'));
  await tap(p, '[data-act=dno]');
  // 住民税を入れると合計がぴったり
  await fill(p, 'input[data-pg=deduct][data-pi="4"][data-pk=amount]', '8000');
  assert.ok((await text(p, '#sumband')).includes('✓ 合計はぴったりやで'));
  await tap(p, '[data-act=prowdel][data-pg=pay][data-pi="4"]');                           // 0円の「なぞの手当」は消す
  // ---- 保存 → 宝箱が開く（保存の後だけ）→ 明細の詳細。#20 「11月分」締日10/31 → 対象月は10月 ----
  await tap(p, '[data-act=psave]');
  await p.waitForSelector('#show:not([hidden])'); await p.evaluate(() => A.fxFinish());
  t = await text(p, '#show');
  assert.ok(t.includes('宝箱が開いた！') && t.includes('207,800円') && t.includes('持ち帰りの金貨'));
  await tap(p, '[data-act=shownext]');
  await idle(p); await p.waitForFunction(() => S.cal['2026-10'] && S.cal['2026-11']);
  assert.strictEqual(await text(p, '#top h1'), '11月分給与（10月のはたらき）');
  let d = await db(p), s = d['payslip-2026-11'];
  assert.deepStrictEqual(Object.keys(s).sort(), ['cutoff', 'deduct', 'deductTotal', 'leaveRemain', 'net', 'pay', 'payDate', 'payMonth', 'payTotal', 'photos', 'readBy', 'savedAt', 'workMonth', 'workdays']);
  assert.strictEqual(s.workMonth, '2026-10'); assert.strictEqual(s.cutoff, '2026-10-31'); assert.deepStrictEqual(s.photos, ['asset1']); assert.strictEqual(s.readBy, 'ai');
  assert.strictEqual(s.pay.length, 4); assert.strictEqual(s.deduct[4].amount, 8000); assert.strictEqual(s.net, 207800);
  assert.ok(d['cal-2026-10'] && d['cal-2026-11']);                                         // 明細の月と、ポーションを数える月のカレンダーを読んだ
  assert.strictEqual(d.settings.workdayRule, 'withoutLeave');                              // 最初の明細で合った方（有休を入れない）を覚えた
  t = await text(p);
  assert.ok(t.includes('クエストの日数 4日＝出勤日数 4日'), t);                           // 10月の勤務日数と比べる
  assert.ok(t.includes('比べる明細がまだ無いよ'));                                         // #22 最初の1枚
  assert.ok(t.includes('単価はまだ無いで') && t.includes('ぜんぶ合ってるで'));
  assert.ok(t.includes('報酬の金貨（基本給）') && t.includes('200,000円') && t.includes('旅の路銀（非課税通勤手当）') && t.includes('持ち帰りの金貨（差引支給額）') && t.includes('207,800円'));
  assert.ok(t.includes('旅立ちの前') && t.replace(/\n/g, ' ').includes('10月の残業時間 アプリの記録 34時間'));
  assert.deepStrictEqual(await layout(p), OKL);
  // 「確認済み」にすると、この明細で単価を覚える（34,000円 ÷ 34時間）
  await p.check('input[data-act=pconf]');
  assert.ok((await text(p)).includes('この明細で単価を覚えたよ'));
  assert.strictEqual((await db(p))['month-2026-10'].confirmed, true);
  assert.strictEqual(await p.evaluate(() => A.payRate()), 1000);
  // 写真を見る → とじる
  await tap(p, '[data-act=pzoom]'); await p.waitForSelector('#zimg');
  assert.strictEqual(await p.evaluate(() => getComputedStyle(document.getElementById('top')).display), 'none');
  await tap(p, '.zbar [data-act=back]'); await p.waitForSelector('#chk');
  // 一覧とホーム: ポーション 9 −（11/12 の有休。同じ日に2本でも1日）＝ 8本（#24）。ゴールドは 12月の土曜夜勤 17時間 × 1,000円
  await tap(p, '[data-act=back]'); await p.waitForSelector('.chests');
  t = await text(p);
  assert.ok(t.includes('残り8本') && t.includes('11月分の明細（有給残9日）から 1日使ったで'), t);
  assert.ok(t.includes('11月分給与（10月のはたらき）') && t.includes('持ち帰り 207,800円') && t.includes('✓ぜんぶ合ってるで'));
  assert.ok(t.includes('1月分給与（12月のはたらき）') && t.includes('まだ。1月末ごろ') && t.includes('12月分給与（11月のはたらき）') && t.includes('まだ。12月31日（木）ごろ'));
  assert.deepStrictEqual(await layout(p), OKL);
  await tap(p, '[data-tab=home]');
  t = await text(p);
  assert.ok(t.includes('約17,000円') && t.includes('1月末ごろ もらえる見込み') && t.includes('残り8本'), t);
  assert.strictEqual((await db(p)).progress.seen.goldYen, 17000);

  // ---- 2枚目（12月分・写真2枚）。前の月との差と、残業の予測（17時間 × 1,000円 ＝ 17,000円。明細は 19,000円 → 約2,000円多い） ----
  await reply(p, DEC);
  await tap(p, '[data-tab=chest]'); await tap(p, '.chest[data-pm="2026-12"]');
  await pick(p, 0); await pick(p, 1);
  await p.waitForFunction(() => document.querySelectorAll('.slot img').length === 2);
  await tap(p, '[data-act=pread]'); await p.waitForSelector('[data-act=psave]');
  sm = await p.evaluate(() => window.__sample);
  assert.strictEqual(sm.length, 2); assert.strictEqual(sm[1].n, 2); assert.ok(sm[1].prompt.includes('上半分と下半分'));
  assert.ok((await text(p, '#sumband')).includes('✓ 合計はぴったりやで'));
  await tap(p, '[data-act=psave]'); await p.waitForSelector('#show:not([hidden])'); await p.evaluate(() => A.fxFinish()); await tap(p, '[data-act=shownext]');
  t = await text(p);
  assert.ok(t.includes('1つズレてるで') && t.includes('夜の戦利品 予測より約2,000円多い'), t);
  assert.ok(t.includes('先月と比べて 手取り −15,000円') && t.includes('夜の戦利品（普通残業） −15,000円'));
  assert.ok(t.includes('クエストの日数 2日＝出勤日数 2日') && t.includes('旅立ちの前'));        // 11月のはたらきは、12月の旅立ちより前
  d = await db(p);
  assert.deepStrictEqual(d['payslip-2026-12'].photos, ['asset2', 'asset3']);
  await tap(p, '[data-act=back]'); await p.waitForSelector('.chests');
  t = await text(p);
  assert.ok(t.includes('！1つズレ') && t.includes('残り8本') && t.includes('12月分の明細（有給残8日）から まだ使ってへんで'), t);
  assert.ok(!t.includes('12月分給与（11月のはたらき）\nまだ'));
  // 同じ月をもう一度入れる → 「上書きする？」。もう一回読む時は前の答えを使わない
  await tap(p, '[data-act=pnew]'); await pick(p, 0); await tap(p, '[data-act=pread]'); await p.waitForSelector('[data-act=psave]');
  await tap(p, '[data-act=psave]');
  assert.ok((await text(p, '#dialog')).includes('12月分はもうあるで。上書きする？'));
  await tap(p, '[data-act=dno]');
  assert.deepStrictEqual((await db(p))['payslip-2026-12'].photos, ['asset2', 'asset3']);
  await tap(p, '[data-act=back]'); await tap(p, '[data-act=dyes]');                          // 保存せんと戻る
  await p.waitForSelector('[data-act=pread]');
  await tap(p, '[data-act=pread]'); await p.waitForSelector('[data-act=psave]');
  sm = await p.evaluate(() => window.__sample);
  assert.strictEqual(sm[sm.length - 1].cache, false);
  await tap(p, '[data-act=psave]'); await tap(p, '[data-act=dyes]');                         // 上書きする
  await p.waitForSelector('#show:not([hidden])'); await p.evaluate(() => A.fxFinish()); await tap(p, '[data-act=shownext]');
  d = await db(p);
  assert.deepStrictEqual(d['payslip-2026-12'].photos, ['asset4']);
  assert.deepStrictEqual(await p.evaluate(() => window.__del), ['asset2', 'asset3']);        // 使わなくなった写真は片づける

  // ---- 読み取りの失敗（種類ごとの言葉）と、自分で入れる。#23 残業0時間の月に普通残業 → 「残業時間が見つからないよ」 ----
  await tap(p, '[data-act=back]'); await p.waitForSelector('.chests');
  await tap(p, '[data-act=pnew]'); await pick(p, 0);
  await reply(p, null, { sampleFail: 'rate_limited' });
  await tap(p, '[data-act=pread]'); await p.waitForSelector('[data-act=plater]');
  assert.ok((await text(p)).includes('いま混んでて読まれへんかった。少しあとでもう一回してな'));
  await reply(p, null, { sampleFail: 'invalid_json' });
  await p.evaluate(() => { S.pay.err = null; A.renderAll(); });
  await tap(p, '[data-act=pread]'); await p.waitForSelector('[data-act=pmanual]');
  assert.ok((await text(p)).includes('うまく読み取れへんかったで'));
  assert.deepStrictEqual(await layout(p), OKL);
  await tap(p, '[data-act=pmanual]'); await p.waitForSelector('[data-act=psave]');
  await p.selectOption('select[data-pf=payMonth]', '2026-10');
  await fill(p, 'input[data-pg=pay][data-pi="0"][data-pk=amount]', '100000');
  await tap(p, '[data-act=prowadd][data-pg=pay]');
  await fill(p, 'input[data-pg=pay][data-pi="1"][data-pk=name]', '普通残業');
  assert.strictEqual(await p.evaluate(() => document.querySelector('input[data-pg=pay][data-pi="1"][data-pk=name]').parentNode.querySelector('.fan').textContent), '夜の戦利品');
  await fill(p, 'input[data-pg=pay][data-pi="1"][data-pk=amount]', '5000');
  assert.ok((await text(p, '#sumband')).includes('合計の欄が空やで'));
  await tap(p, '[data-act=psave]'); await p.waitForSelector('#show:not([hidden])'); await p.evaluate(() => A.fxFinish()); await tap(p, '[data-act=shownext]');
  d = await db(p); s = d['payslip-2026-10'];
  assert.strictEqual(s.workMonth, '2026-09'); assert.strictEqual(s.cutoff, '2026-09-30'); assert.strictEqual(s.payTotal, 105000); assert.strictEqual(s.net, 105000); assert.strictEqual(s.readBy, 'manual');
  assert.deepStrictEqual(s.deduct, []); assert.strictEqual(s.photos.length, 1);
  t = await text(p);
  assert.ok(t.includes('この月は残業時間が見つからないよ') && t.includes('旅立ちの前') && t.includes('出勤日数が入ってへんから'), t);
  assert.strictEqual(await p.evaluate(() => A.payRate()), 1000);                             // 単価には使わない
  // 残業時間を手で入れると、その月も比べられる（5,000円 ÷ 5時間）
  await fill(p, 'input[data-act=pmanot]', '5'); await p.dispatchEvent('input[data-act=pmanot]', 'change');
  await p.waitForFunction(() => document.getElementById('main').innerText.includes('予測どおり'));
  assert.strictEqual((await db(p))['month-2026-09'].manualOvertimeHours, 5);
  // 数字を直す（何月分かを直すと、前のキーは消える）→ 消す
  await tap(p, '[data-act=pedit]'); await p.waitForSelector('[data-act=psave]');
  assert.strictEqual(await text(p, '[data-act=psave]'), '保存する');
  await p.selectOption('select[data-pf=payMonth]', '2026-09');
  await tap(p, '[data-act=psave]');
  await p.waitForFunction(() => document.getElementById('top').innerText.includes('9月分給与（8月のはたらき）'));
  d = await db(p);
  assert.ok(d['payslip-2026-09'] && !d['payslip-2026-10']); assert.strictEqual(d['payslip-2026-09'].workMonth, '2026-08');
  assert.strictEqual(await p.evaluate(() => S.stack.length), 1);
  await tap(p, '[data-act=pedit]'); await tap(p, '[data-act=pdelete]');
  assert.ok((await text(p, '#dialog')).includes('9月分の明細を消す？'));
  await tap(p, '[data-act=dyes]'); await p.waitForSelector('.chests');
  d = await db(p);
  assert.ok(!d['payslip-2026-09']); assert.strictEqual(Object.keys(d).filter(k => k.startsWith('payslip')).length, 2);
  // 開き直しても同じ（db から戻る）
  await p.reload(); await ready(p);
  await tap(p, '[data-tab=chest]');
  t = await text(p);
  assert.ok(t.includes('残り8本') && t.includes('12月分給与（11月のはたらき）') && t.includes('11月分給与（10月のはたらき）'));
  await c.close();

  // ---- 写真が送れない（E）・読み取りが使えない（F1）・途中でやめる ----
  c = await ctx(); p = await first(c, { sampleReply: NOV, upFail: 1, sampleDelay: 600 });
  await tap(p, '[data-tab=chest]'); await tap(p, '[data-act=pnew]'); await pick(p, 0);
  await tap(p, '[data-act=pread]'); await p.waitForSelector('[data-act=pclear]');
  assert.ok((await text(p)).includes('写真を送れへんかった'));
  await tap(p, '.win.warn [data-act=pread]');                                                // もう一回 → 今度は置けて、読み取りが始まる
  await p.waitForFunction(() => S.pay.mode === 'reading' && S.pay.step === 'read');
  assert.ok((await text(p)).includes('宝箱を しらべている…') && (await text(p)).includes('5〜60秒くらいかかるで'));
  await tap(p, '[data-act=pcancel]');
  await p.waitForSelector('[data-act=pread]');
  await p.waitForTimeout(800);
  assert.strictEqual(await p.evaluate(() => S.stack.length), 1);                             // やめたら、確かめる画面には進まない
  await tap(p, '[data-act=back]'); await p.waitForSelector('[data-act=pnew]');
  assert.deepStrictEqual(await p.evaluate(() => window.__del), ['asset1']);                  // 使わなかった写真は片づける
  assert.strictEqual(Object.keys(await db(p)).filter(k => k.startsWith('payslip')).length, 0);
  await c.close();
  c = await ctx(); p = await first(c, { noImages: true });
  await tap(p, '[data-tab=chest]'); await tap(p, '[data-act=pnew]'); await pick(p, 0);
  await tap(p, '[data-act=pread]'); await p.waitForSelector('[data-act=pmanual]');
  assert.ok((await text(p)).includes('写真の読み取りは使えへんから、数字を自分で入れてな'));
  assert.strictEqual(await p.$('[data-act=pread]'), null);                                   // 読み取りのボタンは隠す
  await c.close();

  assert.deepStrictEqual(errors, []);
  await browser.close(); server.close();
  console.log('pay e2e ok');
})().catch(e => { console.error(e); process.exit(1); });
