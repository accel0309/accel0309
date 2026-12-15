// 物語・仲間・かけら・称号の決まりのテスト（入口6章 W9〜W15、本体 25〜27 の「決まり」の部分）。数字は作りもの
const assert = require('assert');
const SY = require('../tomori/js/story.js'), L = require('../tomori/js/logic.js'), WG = require('../tomori/js/world.js');
const ORDER = ['snow', 'lamp', 'forest', 'flower', 'wind', 'water', 'star', 'sand', 'moon', 'harvest', 'castle', 'dragon'];
const PTS = L.bossPoints(L.bossHp(130, [10, 15, 20, 25, 30, 30]));
assert.deepStrictEqual(PTS, [10, 25, 45, 70, 100, 130]);
// 月の見本: n か月目（1〜）、済みの時間、締めたか
function mon(n, doneH, closed, more) {
  const ym = L.addMonths('2026-12', n - 1), lap = Math.floor((n - 1) / 12) + 1, slot = (n - 1) % 12, W = L.weeks(ym).length, id = ORDER[slot];
  return Object.assign({ ym, lap, slot, countryId: id, companion: id + '_a', townH: WG.townHours(130, W), bossPts: PTS, doneMin: Math.round(doneH * 60), target: 130, closed: !!closed, clear: false }, more || {});
}
const newP = () => ({ story: {}, shards: {}, party: [], reviewShown: {}, flags: {} });
const ids = out => out.map(e => e.t === 'ep' ? e.id : e.t + (e.id ? ':' + e.id : ''));
const st = (p, id) => (p.party.find(c => c.id === id) || {}).state;

// ---- 話の並び: 12月は W=5（T1〜T4・TW）、1月は W=4（T4 なし）。同じ時間は T → B ----
{
  const a = mon(1, 0), b = mon(2, 0);
  assert.strictEqual(a.townH.length, 5); assert.strictEqual(b.townH.length, 4);
  assert.deepStrictEqual(SY.points(a).map(x => x.id), ['B1', 'B2', 'T1', 'B3', 'T2', 'B4', 'T3', 'B5', 'T4', 'TW', 'B6']);
  assert.deepStrictEqual(SY.points(b).map(x => x.id), ['B1', 'B2', 'T1', 'B3', 'T2', 'B4', 'T3', 'B5', 'TW', 'B6']);
  assert.deepStrictEqual(SY.bookOrder(a, []).slice(-2), ['E', 'L']);
  assert.deepStrictEqual(SY.bookOrder(mon(12, 0), ['E_miss']).slice(-2), ['E_miss', 'END']);
}

// ---- W9・本体25 初めて開いた日（62時間）: START と P、着いた街・倒したボスの話が開いている。演出は「旅立ち」1回 ----
{
  const p = newP(), out = SY.advance(p, [mon(1, 62)], { first: true, petStage: 1, job: 0, payCount: 0 });
  assert.deepStrictEqual(out.map(e => e.t), ['depart']);
  assert.deepStrictEqual(p.story.x, ['START', 'pet_1']);
  assert.deepStrictEqual(p.story['2026-12'], ['P', 'B1', 'B2', 'T1', 'B3', 'T2']);
  assert.strictEqual(st(p, 'snow_a'), 'met');
  // 次に開いた時は、増えた分だけ
  const out2 = SY.advance(p, [mon(1, 71)], { petStage: 1, job: 0, payCount: 0 });
  assert.deepStrictEqual(ids(out2), ['B4']);
  assert.deepStrictEqual(ids(SY.advance(p, [mon(1, 71)], { petStage: 1 })), []);          // 同じ数字なら何も起きない
}

// ---- W10 6体目を倒す: TW → B6 → E（かけら・仲間）→ L ----
{
  const p = newP(); SY.advance(p, [mon(1, 120)], { first: true });
  const out = SY.advance(p, [mon(1, 130)], {});
  assert.deepStrictEqual(ids(out), ['TW', 'B6', 'E', 'join:snow_a', 'L']);
  assert.strictEqual(p.shards['2026-12'], 'lit'); assert.strictEqual(st(p, 'snow_a'), 'joined');
  assert.strictEqual(SY.allies(p), 1);
  // 時間を後から短く直しても、開いた話・仲間・かけらは下げない
  SY.advance(p, [mon(1, 90)], {});
  assert.ok(p.story['2026-12'].includes('E')); assert.strictEqual(st(p, 'snow_a'), 'joined'); assert.strictEqual(p.shards['2026-12'], 'lit');
}

// ---- W11・本体26 128時間で月が終わる: E_miss → L → ふりかえり → 新しい国の P。仲間は待っている、かけらはうっすら ----
let P11;
{
  const p = newP(); SY.advance(p, [mon(1, 128)], { first: true });
  assert.ok(!p.story['2026-12'].includes('TW'));
  const out = SY.advance(p, [mon(1, 128, true), mon(2, 0)], {});
  assert.deepStrictEqual(ids(out), ['E_miss', 'wait:snow_a', 'L', 'recap', 'P']);
  assert.strictEqual(out[4].ym, '2027-01');
  assert.strictEqual(p.shards['2026-12'], 'dim'); assert.strictEqual(st(p, 'snow_a'), 'waiting'); assert.strictEqual(SY.allies(p), 0);
  assert.strictEqual(SY.shardBright(p, [mon(1, 0), mon(2, 0)]), 0);
  assert.strictEqual(SY.shardCount(p, [mon(1, 0), mon(2, 0)], '2027-01', true), 2);      // うっすらも数える＋今月の分
  assert.deepStrictEqual(ids(SY.advance(p, [mon(1, 128, true), mon(2, 0)], {})), []);     // ふりかえりは1回だけ
  P11 = JSON.stringify(p);
}

// ---- W12・本体27 次の月に140時間（おかわり10時間）: 待っていた仲間が合流、かけらが光る、開かなかった話が「あの国の思い出」 ----
{
  // (a) 129時間 → 130時間で E。その E で待っていた仲間も合流する（W13）
  const p = JSON.parse(P11);
  SY.advance(p, [mon(1, 128, true), mon(2, 129)], {});
  const out = SY.advance(p, [mon(1, 128, true), mon(2, 131)], {});
  assert.deepStrictEqual(ids(out), ['TW', 'B6', 'E', 'join:lamp_a', 'rejoin:snow_a', 'L']);
  assert.strictEqual(out[4].via, 'clear'); assert.deepStrictEqual(out[4].mem, ['TW', 'B6']);
  assert.strictEqual(p.shards['2026-12'], 'lit'); assert.strictEqual(st(p, 'snow_a'), 'joined'); assert.strictEqual(SY.allies(p), 2);
  assert.deepStrictEqual(p.flags.memory['2026-12'], ['TW', 'B6']); assert.ok(p.story['2026-12'].includes('B6')); assert.ok(p.story.x.includes('okawari:snow_a'));
  assert.ok(!p.story['2026-12'].includes('E'));                                          // 届かなかった月の E は開かない
  // (b) 待っている仲間が2人: 1人は E で、もう1人は おかわり10時間で
  const q = JSON.parse(P11);
  SY.advance(q, [mon(1, 128, true), mon(2, 100, true), mon(3, 0)], {});
  assert.strictEqual(st(q, 'lamp_a'), 'waiting');
  const o1 = SY.advance(q, [mon(1, 128, true), mon(2, 100, true), mon(3, 139.5)], {});
  assert.deepStrictEqual(ids(o1).filter(x => /join/.test(x)), ['join:forest_a', 'rejoin:snow_a']);            // 古い順に1人だけ
  assert.strictEqual(st(q, 'lamp_a'), 'waiting');
  const o2 = SY.advance(q, [mon(1, 128, true), mon(2, 100, true), mon(3, 140)], {});
  assert.deepStrictEqual(ids(o2), ['rejoin:lamp_a']); assert.strictEqual(o2[0].via, 'okawari');
  assert.strictEqual(q.shards['2027-01'], 'lit'); assert.strictEqual(q.flags.okawari['2027-02'], 1);
  assert.deepStrictEqual(ids(SY.advance(q, [mon(1, 128, true), mon(2, 100, true), mon(3, 149)], {})), []);
  // (c) だれも待っていない時のおかわりは何も起きない（次の月に持ち越さない）
  const r = newP(); SY.advance(r, [mon(1, 150)], { first: true });
  assert.strictEqual(r.flags.okawari['2026-12'], 2);
}

// ---- あとから届いた（前の月を直して目標に届いた）: E が開き、かけらが光り、仲間が加わる ----
{
  const p = JSON.parse(P11);
  const out = SY.advance(p, [mon(1, 130, true), mon(2, 0)], {});
  assert.deepStrictEqual(ids(out), ['TW', 'B6', 'E', 'join:snow_a']);
  assert.strictEqual(out[2].late, true); assert.strictEqual(p.shards['2026-12'], 'lit'); assert.strictEqual(st(p, 'snow_a'), 'joined');
}

// ---- W13b・W14 竜の国: クリアで待っていた仲間が全員合流（3人までは1人ずつ、4人目からは1枚）、うっすらのかけらが全部光る。月が終わると END ----
{
  const p = newP(), ms = [];
  for (let n = 1; n <= 11; n++) ms.push(mon(n, n <= 5 ? 100 : 130, true));               // 1〜5か月目は届かず、6〜11か月目はクリア
  ms.push(mon(12, 0));
  SY.advance(p, ms.slice(0, 1).map(m => Object.assign({}, m, { closed: false })), { first: true });
  SY.advance(p, ms, {});
  // 6か月目のクリアで1人、7〜11か月目のクリアでもう1人ずつ合流している → 5人待ち → 6〜10か月目で5人とも合流
  assert.strictEqual(p.party.filter(c => c.state === 'waiting').length, 0);
  // もう一度: 1〜9か月目が届かず、10・11か月目だけクリア → 7人待ち
  const q = newP(), ms2 = [];
  for (let n = 1; n <= 11; n++) ms2.push(mon(n, n <= 9 ? 100 : 130, true));
  ms2.push(mon(12, 0));
  SY.advance(q, [mon(1, 100)], { first: true }); SY.advance(q, ms2, {});
  assert.strictEqual(q.party.filter(c => c.state === 'waiting').length, 7);
  ms2[11] = mon(12, 130);
  const out = SY.advance(q, ms2, {});
  const j = ids(out).filter(x => /join/.test(x));
  assert.deepStrictEqual(j, ['join:dragon_a', 'rejoin:forest_a', 'rejoin:flower_a', 'rejoin:wind_a', 'rejoin_many']);
  assert.strictEqual(out.find(e => e.t === 'rejoin_many').who.length, 4);
  assert.strictEqual(q.party.filter(c => c.state === 'waiting').length, 0); assert.strictEqual(SY.allies(q), 12);
  assert.ok(ms2.every(m => q.shards[m.ym] === 'lit')); assert.strictEqual(SY.shardBright(q, ms2), 12);
  assert.ok(!q.story[ms2[11].ym].includes('L'));                                         // 12か月目に L は無い
  assert.ok(q.story[ms2[2].ym].includes('B6') && q.flags.memory[ms2[2].ym].includes('B6'));
  // 月が終わる → ふりかえりの後に END → 13か月目（2周目）の P
  ms2[11] = mon(12, 130, true); ms2.push(mon(13, 0));
  const out2 = SY.advance(q, ms2, {});
  assert.deepStrictEqual(ids(out2), ['recap', 'END', 'P']);
  // 届かなくても END は出る。竜灯はうっすら
  const r = newP(); SY.advance(r, [mon(12, 50)], { first: true });
  const out3 = SY.advance(r, [mon(12, 50, true), mon(13, 0)], {});
  assert.deepStrictEqual(ids(out3), ['E_miss', 'wait:dragon_a', 'recap', 'END', 'P']);
  assert.strictEqual(r.shards[mon(12, 0).ym], 'dim');
}

// ---- W15 2周目の仲間は、1周目に会わなかった方。3周目からは半々 ----
{
  assert.strictEqual(SY.pickCompanion('snow', 2, '2027-12', 'snow_a'), 'snow_b');
  assert.strictEqual(SY.pickCompanion('snow', 2, '2027-12', 'snow_b'), 'snow_a');
  const a = SY.pickCompanion('snow', 1, '2026-12', null); assert.ok(a === 'snow_a' || a === 'snow_b');
  assert.strictEqual(SY.pickCompanion('snow', 1, '2026-12', null), a);
  let na = 0; for (let i = 0; i < 200; i++) if (SY.pickCompanion('lamp', 3, L.addMonths('2029-01', i), 'lamp_a') === 'lamp_a') na++;
  assert.ok(na > 60 && na < 140, '半々 ' + na);
}

// ---- おまけ: ペット進化・転職・給料日（13回目は1に戻る） ----
{
  const p = newP(); SY.advance(p, [mon(1, 10)], { first: true, petStage: 0, job: 0, payCount: 2 });
  assert.deepStrictEqual(p.story.x, ['START', 'payday_1', 'payday_2']);
  const out = SY.advance(p, [mon(1, 10)], { petStage: 2, job: 1, payCount: 3 });
  assert.deepStrictEqual(ids(out), ['pet_1', 'pet_2', 'job_1', 'payday_3']);
  const out2 = SY.advance(p, [mon(1, 10)], { petStage: 2, job: 1, payCount: 13 });
  assert.strictEqual(out2.length, 10); assert.strictEqual(out2[9].id, 'payday_1'); assert.strictEqual(p.story.x.filter(x => x === 'payday_1').length, 1);
}

// ---- 差し込み ----
{
  assert.strictEqual(SY.strip('灯り屋の弟子（火の玉使い）'), '灯り屋の弟子');
  assert.strictEqual(SY.fill('{冒険者}は{街名}で{仲間の肩書き}の{仲間}に会った。{住人}と{名物}。', { 街名: 'まちA' }), '冒険者はまちAで旅の仲間に会った。宿のおかみと焼き菓子。');
  assert.strictEqual(SY.fill('{仲間の肩書き}の{仲間}', { 仲間: 'なかまA', 仲間の肩書き: 'かたがき' }), 'かたがきのなかまA');
  const ep = { text: ['一 {ペット}', '二 {ペット}が鳴く'], egg_alt: { 1: '二 {ペット}が光る' } };
  assert.deepStrictEqual(SY.paras(ep, { ペット: 'たまご' }, true), ['一 たまご', '二 たまごが光る']);
  assert.deepStrictEqual(SY.paras(ep, { ペット: 'ぺっと' }, false, '夜の様子'), ['夜の様子', '一 ぺっと', '二 ぺっとが鳴く']);
  assert.ok(!/\{/.test(SY.fill('{かけらの数}こ {次の国}', {})));
}

// ---- 称号の式 ----
{
  const defs = [{ id: 'a', key: 'hours_total', min: 10 }, { id: 'b', key: 'country_cleared.snow', min: 1 }, { id: 'c', key: 'flag_bgm_on', min: 1 }, { id: 'd', key: 'level', min: 5 }];
  assert.deepStrictEqual(SY.titleNew(defs, { hours_total: 10, country_cleared: { snow: 1 }, flag_bgm_on: true, level: 4 }, {}), ['a', 'b', 'c']);
  assert.deepStrictEqual(SY.titleNew(defs, { hours_total: 99, level: 9 }, { a: '2026-12-01' }), ['d']);
  assert.strictEqual(SY.streak([true, true, false, true, true, true, false]), 3);
}
console.log('story ok');
