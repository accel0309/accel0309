// 演出と音を本当に動かして確かめる（段階7: 世界 W16〜W20）。カレンダーも db も読み取りも作りもの。金額・予定はすべて架空
const assert = require('assert');
const { chromium } = require('playwright');
const srv = require('./serve.js');
const at = s => Date.parse(s + ':00+09:00'), pad = n => String(n).padStart(2, '0');
const day = (id, d, h) => ({ id, summary: '出勤', start: { dateTime: d + 'T10:00:00+09:00' }, end: { dateTime: d + 'T' + pad(10 + (h || 8) + ((h || 8) >= 8 ? 1 : 0)) + ':00:00+09:00' } });
// 平日だけ n 日（1日8時間）
function work(ym, n) {
  const out = [];
  for (let d = 1; d <= 31 && out.length < n; d++) {
    const dt = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5) - 1, d));
    if (dt.getUTCMonth() !== +ym.slice(5) - 1) break;
    if (dt.getUTCDay() % 6 === 0) continue;
    out.push(day('w' + ym + d, ym + '-' + pad(d)));
  }
  return out;
}
const NIGHT = { id: 'n1', summary: '夜勤', start: { dateTime: '2026-12-12T22:00:00+09:00' }, end: { dateTime: '2026-12-13T07:00:00+09:00' } };
const LEAVE = { id: 'l1', summary: '有休', start: { dateTime: '2026-12-23T10:00:00+09:00' }, end: { dateTime: '2026-12-23T18:00:00+09:00' } };
const EV = () => work('2026-12', 16).concat([NIGHT, LEAVE]);                             // 12/22 までで 128時間
const SLIP = { payMonth: '2026-11', payDate: '2026-11-30', cutoff: '2026-10-31', workdays: 4, leaveRemain: 9,
  pay: [{ name: '基本給', amount: 200000 }, { name: '非課税通勤手当', amount: 5000 }], deduct: [{ name: '健康保険', amount: 10000 }], payTotal: 205000, deductTotal: 10000, net: 195000 };

(async () => {
  const server = await srv.start(), browser = await chromium.launch();
  const errors = [];
  const ctx = more => browser.newContext(Object.assign({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 3 }, more || {}));
  async function open(c, now, events, nofx, more) {
    const p = await c.newPage();
    p.on('pageerror', e => errors.push(String(e.stack || e)));
    p.on('console', m => { if (m.type() === 'error' && !/fonts\.g|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    await p.addInitScript('window.__opt=' + JSON.stringify(Object.assign({ now: at(now), events: events || [] }, more || {})) + ';window.__nofx=' + !!nofx + ';' + srv.MOCK);
    await p.goto(server.url);
    if (await p.waitForSelector('[data-act=start]', { timeout: 1200 }).catch(() => null)) await p.click('[data-act=start]');
    await p.waitForFunction(() => window.S && S.boot === 'ready' && S.calState.state === 'ok' && S.progress && S.progress.lastOpenedAt && S.tale && S.tale.state === 'ready', null, { timeout: 20000 });
    await p.waitForFunction(() => S.world[A.curYm()] && S.world[A.curYm()].map, null, { timeout: 20000 });
    return p;
  }
  const show = p => p.waitForFunction(() => !!S.show, null, { timeout: 8000 });
  const ids = p => p.evaluate(() => S.show ? S.show.pages.map(x => x.id || 'page') : null);
  const idx = p => p.evaluate(() => S.show ? S.show.i : -1);
  const seen = p => p.evaluate(() => JSON.parse(JSON.stringify(S.progress.seen)));
  const saved = p => p.evaluate(() => (JSON.parse(localStorage.getItem('mockdb') || '{}').progress || {}).seen);
  const text = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : null; }, sel || '#show');
  const nextPage = async p => { const i = await idx(p); await p.evaluate(() => A.fxFinish()); await p.click('[data-act=shownext]'); await p.waitForFunction(k => !S.show || S.show.i !== k, i); };
  const noShow = async p => { await p.waitForTimeout(1500); assert.strictEqual(await p.evaluate(() => !!S.show), false, '演出が出てはいけない'); };
  const snd = p => p.evaluate(() => SND.state());
  // 読んで取れた称号は、まとめの後に1枚だけ出る（まとめは付かない）
  const follow = async p => { await p.waitForTimeout(400); if (!(await p.evaluate(() => !!S.show))) return false; assert.deepStrictEqual(await ids(p), ['title']); assert.strictEqual(await p.$('[data-act=showskip]'), null); await p.evaluate(() => A.fxFinish()); await p.click('[data-act=shownext]'); await p.waitForFunction(() => !S.show); return true; };
  // 明細を1枚入れる（回復ポーションの数え始めに要る）
  async function slip(p) {
    await p.click('[data-tab=chest]'); await p.click('[data-act=pnew]');
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act=pick][data-i="0"]')]);
    await fc.setFiles({ name: 'meisai.png', mimeType: 'image/png', buffer: srv.PNG });
    await p.waitForSelector('.slot img'); await p.click('[data-act=pread]'); await p.waitForSelector('[data-act=psave]'); await p.click('[data-act=psave]');
    await p.waitForSelector('#show:not([hidden])'); await p.evaluate(() => A.fxFinish()); await p.click('[data-act=shownext]');
    await p.waitForFunction(() => !S.show && A.potion());
    await p.waitForTimeout(200);
  }

  /* ============ W16 済みが増えてから開く: 決まった順に出る・飛ばせる・1つずつ覚える ============ */
  let c = await ctx(), p = await open(c, '2026-12-09T09:00', EV(), true, { sampleReply: SLIP });   // 48時間まで見た
  await slip(p);
  let s0 = await seen(p);
  assert.strictEqual(s0.monthDoneH, 48); assert.strictEqual(s0.level, 10); assert.strictEqual(s0.petStage, 0);
  await p.close();
  p = await open(c, '2026-12-24T09:00'); await show(p);                                   // 128時間・夜のクエスト・有休1日
  // ボス2体を倒す → 次のボスにダメージ → レベル → 職業 → ペット → コイン。9つ目から（ポーション・称号）は「今回のまとめ」へ
  assert.deepStrictEqual(await ids(p), ['welcome', 'xp', 'defeat', 'defeat', 'hit', 'level', 'job', 'pet', 'coin', 'summary']);
  let st = await snd(p);
  assert.ok(st.bgm === false && st.se === false && st.running === false, '音は最初オフ');   // W19
  const sk = await p.evaluate(() => { const r = document.querySelector('[data-act=showskip]').getBoundingClientRect(); return [r.width, r.height]; });
  assert.ok(sk[0] >= 44 && sk[1] >= 44, '「まとめて」は44px以上');
  assert.ok((await text(p)).includes('おかえり！'));
  assert.strictEqual((await seen(p)).monthDoneH, 48);
  await p.waitForFunction(() => S.show && S.show.i === 1, null, { timeout: 5000 });       // 何もしなければ自動で進む（1.5秒＋1.2秒）
  // タップ＝最後の状態。もう1回＝次へ
  await p.click('#show .showbody');
  assert.strictEqual(await idx(p), 1);
  assert.ok(await p.evaluate(() => document.querySelector('#show .showbox').classList.contains('fin')));
  let t = await text(p);
  assert.ok(t.includes('今月の冒険') && t.includes('128時間') && t.includes('あと2時間'));
  assert.strictEqual((await seen(p)).monthDoneH, 48, '終わるまでは覚えない');
  await p.click('#show .showbody');
  assert.strictEqual(await idx(p), 2);
  let s1 = await seen(p);
  assert.strictEqual(s1.monthDoneH, 128); assert.strictEqual(s1.totalDoneH, 128);
  assert.strictEqual(s1.level, 10, 'レベルはまだ見ていない');
  assert.deepStrictEqual(Object.values(s1.bossHp), Object.values(s0.bossHp));
  await p.waitForFunction(() => (JSON.parse(localStorage.getItem('mockdb')).progress.seen || {}).monthDoneH === 128);   // db にも1つずつ
  t = await text(p); await p.evaluate(() => A.fxFinish()); t = await text(p);
  assert.ok(/のダメージ！/.test(t) && /を たおした！/.test(t));
  await p.click('[data-act=shownext]');
  assert.strictEqual(await idx(p), 3);
  s1 = await seen(p);
  assert.deepStrictEqual(Object.values(s1.bossHp), [0, 0, 0, 0, 30, 30]);
  await p.waitForFunction(() => Object.values(JSON.parse(localStorage.getItem('mockdb')).progress.seen.bossHp)[3] === 0);
  await p.close();
  // 途中で閉じても、次は残りから（同じ演出は二度出ない）
  p = await open(c, '2026-12-24T09:05'); await show(p);
  assert.deepStrictEqual(await ids(p), ['welcome', 'defeat', 'hit', 'level', 'job', 'pet', 'coin', 'potion', 'title', 'summary']);
  await nextPage(p); await nextPage(p);
  t = await text(p); await p.evaluate(() => A.fxFinish()); t = await text(p);
  assert.ok(/のダメージ！/.test(t) && /のこり/.test(t) && !/たおした/.test(t));
  // 「まとめて ≫」＝残りを全部覚えて「今回のまとめ」へ
  await p.click('[data-act=showskip]');
  assert.strictEqual(await idx(p), 9);
  t = await text(p);
  ['今回のまとめ', 'Lv10 → Lv26', '戦士', '夜のクエスト 9時間', '回復ポーション', '称号', 'とじる'].forEach(w => assert.ok(t.includes(w), 'まとめに「' + w + '」: ' + t));
  assert.ok(t.indexOf('Lv10') < t.indexOf('戦士') && t.indexOf('戦士') < t.indexOf('夜のクエスト') && t.indexOf('夜のクエスト') < t.indexOf('回復ポーション') && t.indexOf('回復ポーション') < t.indexOf('称号'));
  assert.strictEqual(await p.$('[data-act=showskip]'), null);
  await p.click('[data-act=shownext]');
  await p.waitForFunction(() => !S.show);
  assert.strictEqual(await p.evaluate(() => document.querySelector('#show').hidden), true);
  assert.strictEqual(await p.evaluate(() => S.tab + '/' + !!A.top()), 'home/false');
  let now = await p.evaluate(() => A.nowSeen());
  s1 = await seen(p);
  ['monthDoneH', 'totalDoneH', 'level', 'job', 'petStage', 'nightH', 'goldH', 'potionDays', 'bossHp'].forEach(k => assert.deepStrictEqual(s1[k], now[k], k));
  assert.deepStrictEqual(s1.titles.slice().sort(), now.titles.slice().sort());
  assert.deepStrictEqual(s1.potionDays, ['2026-12-23']);
  await p.close();
  p = await open(c, '2026-12-24T09:10'); await noShow(p);
  await p.close(); await c.close();

  /* ============ W16 つづき: ポーション・称号も場面で出る。1つずつ「つぎへ」 ============ */
  c = await ctx(); p = await open(c, '2026-12-17T09:00', EV(), true, { sampleReply: SLIP });   // 96時間・夜のクエストは見た
  await slip(p); await p.close();
  p = await open(c, '2026-12-24T09:00'); await show(p);
  const order = ['welcome', 'xp', 'defeat', 'hit', 'level', 'job', 'potion', 'title', 'summary'];
  assert.deepStrictEqual(await ids(p), order);
  const words = { xp: ['今月の冒険'], defeat: ['を たおした！'], hit: ['のダメージ！', 'のこり'], level: ['Lv20 → Lv26', '次のレベルまで'], job: ['戦士', 'になった！'], potion: ['ポーション', '1本'], title: ['称号を手に入れた！'], summary: ['今回のまとめ'] };
  for (let i = 0; i < order.length; i++) {
    assert.strictEqual(await idx(p), i);
    await p.evaluate(() => A.fxFinish());
    t = await text(p);
    (words[order[i]] || []).forEach(w => assert.ok(t.includes(w), order[i] + ' に「' + w + '」: ' + t));
    const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth || Array.from(document.querySelectorAll('#show .scn *')).some(e => e.getBoundingClientRect().right > innerWidth + 0.5 && !e.closest('.stage')));
    assert.strictEqual(over, false, order[i] + ' が横にはみ出している');
    if (i < order.length - 1) { await p.click('[data-act=shownext]'); await p.waitForFunction(k => S.show && S.show.i === k + 1, i); }
  }
  await p.click('[data-act=shownext]'); await p.waitForFunction(() => !S.show);
  const keep = await p.evaluate(() => { const q = S.progress; return { maxLevel: q.maxLevel, petStage: q.petStage, titles: Object.keys(q.titles).sort(), story: (q.story['2026-12'] || []).slice().sort(), lv: q.seen.level, job: q.seen.job, party: JSON.stringify(q.party) }; });
  assert.strictEqual(keep.maxLevel, 26); assert.strictEqual(keep.job, 'senshi');

  /* ============ W17 時間を後から短く直す: 演出なし。Lv・職業・ペット・称号・仲間・開いた話は下がらない ============ */
  await p.evaluate(() => { const cal = JSON.parse(localStorage.getItem('mockcal')); cal.events.forEach(e => { if (/^w2026-12(18|21|22)$/.test(e.id)) e.end.dateTime = e.start.dateTime.slice(0, 11) + '14:00:00+09:00'; }); window.__keepcal = JSON.stringify(cal); });
  const shortCal = await p.evaluate(() => window.__keepcal);
  await p.close();
  p = await c.newPage(); await p.addInitScript(cal => { localStorage.setItem('mockcal', cal); }, shortCal); await p.goto(server.url); await p.close();
  p = await open(c, '2026-12-24T09:20');
  await noShow(p);
  const low = await p.evaluate(() => { const q = S.progress; return { maxLevel: q.maxLevel, petStage: q.petStage, titles: Object.keys(q.titles).sort(), story: (q.story['2026-12'] || []).slice().sort(), lv: q.seen.level, job: q.seen.job, party: JSON.stringify(q.party), done: q.seen.monthDoneH, now: A.nowSeen().monthDoneH, nowLv: A.nowSeen().level }; });
  assert.strictEqual(low.now, 116); assert.strictEqual(low.done, 116, '数字だけ戻す'); assert.ok(low.nowLv < 26);
  assert.strictEqual(low.maxLevel, keep.maxLevel); assert.strictEqual(low.petStage, keep.petStage); assert.strictEqual(low.lv, keep.lv); assert.strictEqual(low.job, keep.job);
  assert.deepStrictEqual(low.titles, keep.titles); assert.deepStrictEqual(low.story, keep.story); assert.strictEqual(low.party, keep.party);
  t = await text(p, '#main');
  assert.ok(/Lv\s*26/.test(t) && t.includes('戦士'), 'ホームの Lv・職業は下がらない: ' + t.slice(0, 200));
  await p.close(); await c.close();

  /* ============ W18 「動きを減らす」: 動きなしの「今回のまとめ」1枚 ============ */
  c = await ctx({ reducedMotion: 'reduce' }); p = await open(c, '2026-12-17T09:00', EV(), true); await p.close();
  p = await open(c, '2026-12-24T09:00'); await show(p);
  assert.deepStrictEqual(await ids(p), ['summary']);
  t = await text(p);
  ['今回のまとめ', '今月の冒険 ＋32時間', 'を たおした', 'Lv20 → Lv26', '戦士', 'とじる'].forEach(w => assert.ok(t.includes(w), 'まとめ1枚に「' + w + '」: ' + t));
  assert.strictEqual(await p.$('#show .confetti'), null);
  assert.strictEqual(await p.evaluate(() => Array.from(document.querySelectorAll('#show *')).some(e => { const a = getComputedStyle(e).animationName; return a && a !== 'none'; })), false, '動きなし');
  await p.click('[data-act=shownext]'); await p.waitForFunction(() => !S.show);
  // ちず: コマは歩かず今の位置。通った街は一覧「ひらいた話」
  await p.click('nav [data-act=tab][data-tab=map]');
  await p.waitForSelector('#towncard');
  t = await text(p, '#towncard');
  assert.ok(t.includes('ひらいた話') && t.includes('に ついた'));
  assert.strictEqual((await seen(p)).mapPosH, 128);
  await p.click('#towncard [data-act=townnext]'); await p.waitForFunction(() => !document.querySelector('#towncard') && !S.walk);
  await p.close(); await c.close();
  // 設定で「減らす」にしても同じ
  c = await ctx(); p = await open(c, '2026-12-17T09:00', EV(), true);
  await p.click('[data-act=gear]'); await p.click('[data-act=set][data-k=reduceMotion][data-v=on]'); await p.waitForTimeout(300); await p.close();
  p = await open(c, '2026-12-24T09:00'); await show(p);
  assert.deepStrictEqual(await ids(p), ['summary']);
  await p.close(); await c.close();

  /* ============ W19 BGM・効果音 ============ */
  c = await ctx(); p = await open(c, '2026-12-17T09:00', EV(), true);
  st = await snd(p);
  assert.ok(!st.bgm && !st.se && !st.ready && !st.running && st.song === null, '最初はオフで、音の準備もしない');
  await p.click('#main');                                                                 // オフの間はタップしても鳴らない
  st = await snd(p); assert.ok(!st.running && st.song === null);
  await p.click('[data-act=gear]');
  t = await text(p, '#main');
  assert.ok(t.includes('BGM') && t.includes('効果音') && t.includes('音量 6') && t.includes('音量 8'));
  await p.click('[data-act=set][data-k=bgm][data-v=true]');                               // 歯車でオン
  await p.waitForFunction(() => SND.state().running && SND.state().song === 'bgm_snow', null, { timeout: 5000 });
  await p.click('[data-act=vol][data-k=bgm][data-d="1"]');
  assert.strictEqual((await snd(p)).vol.bgm, 7);
  assert.ok((await text(p, '#main')).includes('音量 7'));
  await p.click('[data-act=set][data-k=se][data-v=true]');
  await p.waitForFunction(() => SND.state().se === true);
  assert.ok(!(await text(p, '#main')).includes('音が出ないみたい'));
  await p.click('[data-act=back]');
  st = await snd(p); assert.strictEqual(st.song, 'bgm_snow', 'ホームは今月の国の曲');
  await p.click('nav [data-act=tab][data-tab=quests]'); await p.waitForFunction(() => SND.state().want === 'bgm_home');
  await p.click('nav [data-act=tab][data-tab=chest]'); await p.waitForFunction(() => SND.state().want === 'bgm_chest');
  await p.click('nav [data-act=tab][data-tab=map]'); await p.waitForFunction(() => SND.state().want === 'bgm_snow');
  await p.click('[data-act=maptab][data-t=world]'); await p.waitForFunction(() => SND.state().want === 'bgm_world');
  await p.click('nav [data-act=tab][data-tab=home]'); await p.waitForFunction(() => SND.state().song === 'bgm_snow', null, { timeout: 5000 });
  await p.waitForTimeout(400); await p.close();
  // 次に開いた時: 最初のタップから鳴る
  p = await open(c, '2026-12-17T09:30', null, true);
  st = await snd(p);
  assert.ok(st.bgm && st.se && !st.ready && !st.running && st.want === 'bgm_snow', 'タップまでは鳴らない');
  assert.strictEqual(st.vol.bgm, 7, '音量を覚えている');
  await p.click('header');
  await p.waitForFunction(() => SND.state().running && SND.state().song === 'bgm_snow', null, { timeout: 5000 });
  // 画面を離れたら止まり、戻ると続き
  const vis = v => p.evaluate(v => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: v ? 'hidden' : 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
  await vis(true); await p.waitForFunction(() => !SND.state().running, null, { timeout: 5000 });
  await vis(false); await p.waitForFunction(() => SND.state().running && SND.state().song === 'bgm_snow', null, { timeout: 5000 });
  // オフにしたら止まる
  await p.click('[data-act=gear]'); await p.click('[data-act=set][data-k=bgm][data-v=false]');
  await p.waitForFunction(() => SND.state().song === null && SND.state().bgm === false, null, { timeout: 5000 });
  await p.close(); await c.close();

  /* ============ W20 ちずを開かずに街を通った: 3つまで1つずつ、残りは1枚（王都は1つで） ============ */
  c = await ctx(); p = await open(c, '2026-12-03T09:00', work('2026-12', 16).concat([day('wlast', '2026-12-23', 2)]), true);   // 16時間まで見た
  assert.strictEqual((await seen(p)).mapPosH, 16);
  await p.close();
  p = await open(c, '2026-12-24T09:00'); await show(p);                                   // 130時間＝王都まで
  await p.click('[data-act=showskip]'); await p.click('[data-act=shownext]'); await p.waitForFunction(() => !S.show);
  assert.strictEqual(await follow(p), true, '物語を読んで取れた称号が1枚出る'); await noShow(p);
  const towns = await p.evaluate(() => A.mapState(A.curYm()).m.towns.map(x => ({ name: x.name, cap: !!x.capital })));
  assert.strictEqual(towns.length, 5);
  assert.strictEqual((await seen(p)).mapPosH, 16, 'ちずを開くまで位置は進めない');
  await p.click('nav [data-act=tab][data-tab=map]');
  await p.waitForFunction(() => !!S.walk);
  const pos = () => p.evaluate(() => { const k = document.querySelector('#mapbox .ms.token'); return k.style.left + ',' + k.style.top; });
  const a = await pos(); await p.waitForTimeout(400); assert.notStrictEqual(await pos(), a, 'コマが歩く');
  const cards = [];
  for (let i = 0; i < 5; i++) {
    await p.waitForSelector('#towncard', { timeout: 8000 });
    await p.evaluate(() => { document.querySelector('#towncard').click(); });              // タップ＝全部表示
    cards.push(await text(p, '#towncard'));
    await p.click('#towncard [data-act=townnext]');
    await p.waitForFunction(() => !document.querySelector('#towncard'));
  }
  for (let i = 0; i < 3; i++) assert.ok(cards[i].includes(towns[i].name + ' に ついた！') && cards[i].includes('名物') && cards[i].includes('がひらいた'), cards[i]);
  assert.ok(cards[3].includes('旅のとちゅうで 1つの街を通った') && cards[3].includes(towns[3].name), cards[3]);
  assert.ok(towns[4].cap && cards[4].includes(towns[4].name + ' に ついた！'), cards[4]);
  await p.waitForFunction(() => !S.walk, null, { timeout: 8000 });
  assert.strictEqual((await seen(p)).mapPosH, 130);
  assert.strictEqual(await p.$('#towncard'), null);
  await p.click('nav [data-act=tab][data-tab=home]'); await p.click('nav [data-act=tab][data-tab=map]');
  await p.waitForTimeout(800);
  assert.strictEqual(await p.evaluate(() => !!S.walk || !!document.querySelector('#towncard')), false, '同じ街は二度出ない');
  await p.close(); await c.close();

  /* ============ 前の版で保存した形（seen に足りない項目がある）でも、演出なしでそのまま開ける ============ */
  c = await ctx(); p = await open(c, '2026-12-17T09:00', EV(), true); await p.waitForTimeout(300);
  const oldDb = await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('mockdb')); d.progress.seen = { month: d.progress.seen.month, monthDoneH: 40, totalDoneH: 40, level: 9, job: 'minarai', bossHp: {}, petStage: 0, mapPosH: 10 }; return JSON.stringify(d); });
  await p.close();
  p = await c.newPage(); await p.addInitScript(d => { localStorage.setItem('mockdb', d); }, oldDb); await p.goto(server.url); await p.close();
  p = await open(c, '2026-12-24T09:00'); await p.waitForTimeout(1500);
  const got = (await ids(p)) || [];                                                       // 数字の演出は出さない。この回に取れた称号だけは出てよい
  assert.ok(got.every(x => ['welcome', 'title', 'summary'].includes(x)), '数字の演出が出た: ' + got);
  s1 = await seen(p);
  assert.strictEqual(s1.monthDoneH, 128); assert.strictEqual(s1.mapPosH, 10); assert.ok(Array.isArray(s1.titles) && Array.isArray(s1.episodes) && Array.isArray(s1.potionDays));
  await p.close(); await c.close();

  await browser.close(); server.close();
  assert.deepStrictEqual(errors, []);
  console.log('fx e2e ok');
})().catch(e => { console.error(e); process.exit(1); });
