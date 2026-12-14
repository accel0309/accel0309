/* 世界のしくみのテスト（入口のテスト W2〜W8 のうち、計算で確かめられる分） */
const assert = require('assert');
const L = require('../tomori/js/logic.js');
const W = require('../tomori/js/world.js');
W.init(require('../tomori/data/countries.json'), require('../tomori/data/party.json'));

// W3: 2026年12月から始めると、1つめの国が決まり、12か月め（2027年11月）は竜の国
const order = W.order('2026-12');
assert.strictEqual(order.length, 12);
assert.strictEqual(new Set(order).size, 12);
assert.strictEqual(order[11], 'ryu');
assert.deepStrictEqual(W.order('2026-12'), order, '同じ年月なら同じ並び');
for (let i = 0; i < 11; i++) assert.strictEqual(W.byId[order[i]].season, W.seasonOf(L.addMonths('2026-12', i)), '季節が合う ' + i);
assert.strictEqual(W.at(order, '2026-12', '2027-11').c.id, 'ryu');
assert.strictEqual(W.at(order, '2026-12', '2027-11').last, true);
assert.strictEqual(W.at(order, '2026-12', '2027-12').lap, 2);
assert.strictEqual(W.at(order, '2026-12', '2027-12').c.id, order[0]);
// どの月から始めても、12の国が1回ずつ・最後は竜の国
for (let m = 1; m <= 12; m++) {
  const s = '2027-' + (m < 10 ? '0' : '') + m, o = W.order(s);
  assert.strictEqual(new Set(o).size, 12); assert.strictEqual(o[11], 'ryu'); assert.ok(o.every(id => W.byId[id]));
}
// 仲間: 1周めは1人め、2周めは2人め
assert.strictEqual(W.compFor(W.byId.yuki, 1), 'hotaru');
assert.strictEqual(W.compFor(W.byId.yuki, 2), 'gonta');

// W4: 2026年12月は街5つ（5・7・7・7・5日）、2027年1月は街4つ
assert.deepStrictEqual(W.weeks('2026-12').map(w => w.days), [5, 7, 7, 7, 5]);
assert.deepStrictEqual(W.weeks('2027-01').map(w => w.days), [9, 7, 7, 8]);
for (let y = 2026; y <= 2030; y++) for (let m = 1; m <= 12; m++) {
  const ym = y + '-' + (m < 10 ? '0' : '') + m, wk = W.weeks(ym);
  assert.ok(wk.length === 4 || wk.length === 5, ym);
  assert.strictEqual(wk.reduce((a, w) => a + w.days, 0), L.daysInMonth(ym));
  assert.ok(wk.every(w => w.days >= 3 && w.days <= 9), ym);
}
// 週が2日以下ならとなりにまとめる。3日なら1つの街として残す
assert.deepStrictEqual(W.weeks('2027-02').map(w => w.days), [6, 7, 7, 8]);
assert.deepStrictEqual(W.weeks('2027-07').map(w => w.days), [3, 7, 7, 7, 7]);
assert.deepStrictEqual(W.weeks('2027-10').map(w => w.days), [9, 7, 7, 8]);
assert.deepStrictEqual(W.townKeys(4), ['T1', 'T2', 'T3', 'T5']);
assert.strictEqual(W.townNames(W.byId.yuki, 4)[3], '王都ほたるび');

// W5: ボスは 10・25・45・70・100・130 時間の地点
const tr = W.trail('2026-12', 130);
assert.deepStrictEqual(tr.bosses.map(b => b.pt / 60), [10, 25, 45, 70, 100, 130]);
// W6: 目標120なら HP は 9.5・14・18.5・23・27.5・27.5、地点も配り直す
const tr120 = W.trail('2026-12', 120);
assert.deepStrictEqual(tr120.hps, [9.5, 14, 18.5, 23, 27.5, 27.5]);
assert.deepStrictEqual(tr120.bosses.map(b => b.pt / 60), [9.5, 23.5, 42, 65, 92.5, 120]);
// 街の地点: 街 k は 目標×k/W。最後の街（王都）は目標の地点
assert.deepStrictEqual(tr.towns.map(t => t.pt / 60), [26, 52, 78, 104, 130]);
assert.deepStrictEqual(W.trail('2027-01', 130).towns.map(t => t.pt / 60), [32.5, 65, 97.5, 130]);
assert.deepStrictEqual(tr120.towns.map(t => t.pt / 60), [24, 48, 72, 96, 120]);
assert.ok(tr.towns.every((t, i) => !i || t.pt > tr.towns[i - 1].pt));
// 通りすぎた地点
const cr = W.crossed(tr, 0, 62 * 60);
assert.deepStrictEqual(cr.map(c => c.type + c.i), ['boss0', 'boss1', 'town0', 'boss2', 'town1']);
// 同じ地点なら 街 → ボス の順（王都と6体め）
assert.deepStrictEqual(W.crossed(tr, 7799, 7800).map(c => c.type + c.i), ['town4', 'boss5']);
assert.strictEqual(W.crossed(tr, 62 * 60, 62 * 60).length, 0);
assert.strictEqual(W.crossed(tr, 0, 7800).filter(c => c.type === 'boss').length, 6);
assert.strictEqual(W.crossed(tr, 0, 7800).filter(c => c.type === 'mark').length, 1);
assert.strictEqual(W.townsReached(tr, 62 * 60), 2);
// W7: 今週の街
assert.strictEqual(W.weekTown(tr, '2026-12-14'), 2);
assert.strictEqual(W.weekTown(tr, '2026-12-01'), 0);
assert.strictEqual(W.weekTown(tr, '2026-12-31'), 4);
assert.strictEqual(W.weekTown(tr, '2027-01-01'), -1);

// W2: 同じ周・同じ年月なら同じ地図。周や月が違えば違う地図
const c0 = W.byId[order[0]];
const m1 = W.genMap(c0, 1, '2026-12'), m2 = W.genMap(c0, 1, '2026-12');
assert.deepStrictEqual(m1, m2);
assert.notDeepStrictEqual(W.genMap(c0, 2, '2027-12').rows, m1.rows);
assert.strictEqual(m1.rows.length, W.MH); assert.ok(m1.rows.every(r => r.length === W.MW));
assert.ok(m1.road.every(n => Number.isInteger(n)), '道は1段の数の並び（入れ子にしない）');

// W8: 12の国すべて、色と地形が違い、道は門から城までつながる（川には橋）
const sigs = new Set(), tiles = new Set();
W.list.forEach((c, k) => {
  for (let lap = 1; lap <= 2; lap++) for (let n = 0; n < 6; n++) {
    const ym = L.addMonths('2026-12', k + n * 12 + (lap - 1) * 12), map = W.genMap(c, lap, ym);
    assert.deepStrictEqual(W.checkMap(map), [], c.id + ' ' + ym);
    const all = map.rows.join('');
    if (c.water === 'none') assert.ok(!all.includes('~'), c.id + ' 水なし');
    else assert.ok(all.includes('~'), c.id + ' 水あり ' + ym);
    if (c.water === 'river' || c.water === 'rivers') assert.ok(all.includes('='), c.id + ' 橋あり ' + ym);
    assert.ok(/[a-d]/.test(all), c.id + ' 木や岩がある');
    // 街・城の置き場所が取れる
    const T = 7800, trail = W.trail(ym, 130), taken = {};
    trail.towns.forEach((t, i) => { const p = W.placeBeside(map, W.roadIndex(map, t.pt, T), 2, taken, i % 2 ? 'r' : 'l'); assert.ok(p[0] >= 0 && p[0] <= map.w - 2 && p[1] >= 0); });
    assert.ok(W.roadLen(map) >= 70, c.id + ' 道の長さ ' + W.roadLen(map));
  }
  sigs.add(c.tile); tiles.add(c.feat.map(f => f[0]).join('+') + '|' + c.water);
});
assert.strictEqual(sigs.size, 12, '色が国ごとに違う');
assert.strictEqual(tiles.size, 12, '地形が国ごとに違う');
// 62時間なら道の 62/130 のところ
const idx = W.roadIndex(m1, 62 * 60, 7800);
assert.strictEqual(idx, Math.round(62 / 130 * (W.roadLen(m1) - 1)));
assert.strictEqual(W.roadIndex(m1, 99999, 7800), W.roadLen(m1) - 1);
assert.strictEqual(W.roadIndex(m1, 0, 7800), 0);
console.log('world ok', order.join(' '));
