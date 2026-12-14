// 世界を作る計算のテスト（parts/map 13章・入口6章 W2〜W8）。国のデータは読み込むだけで、名前や文は見本に書かない
const assert = require('assert'), path = require('path');
globalThis.window = undefined;
const L = require('../tomori/js/logic.js'), WG = require('../tomori/js/world.js');
const DATA = require('../tomori/data/countries.json'), LIST = DATA.countries, BY = {}; LIST.forEach(c => { BY[c.id] = c; });
const T = WG.T, W = 27, H = 48, N = W * H;
function make(id, lap, ym, target) {
  const cd = BY[id], weeks = L.weeks(ym), pk = WG.pick(cd, lap, ym, weeks.length, false), hps = L.bossHp(target || 130, [10, 15, 20, 25, 30, 30]);
  return WG.monthMap({ lap, ym, country: cd, targetHours: target || 130, weeks, bossPoints: L.bossPoints(hps), towns: pk.towns.map(i => cd.towns[i].name), capital: pk.capital, landmarks: pk.landmarks.map(i => cd.landmarks[i]) });
}
const far = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

// ---- 乱数: 同じ種なら同じ、ちがう種ならちがう ----
{ const a = WG.rng('hm1|lap1|2026-12'), b = WG.rng('hm1|lap1|2026-12'), c = WG.rng('hm1|lap1|2027-01'); const x = [a(), a(), a()], y = [b(), b(), b()], z = [c(), c(), c()]; assert.deepStrictEqual(x, y); assert.notDeepStrictEqual(x, z); x.forEach(v => assert.ok(v >= 0 && v < 1)); }

// ---- W3 国の並び: 12個・重複なし・12か月目は dragon。同じ種なら同じ。固定は no の順 ----
{
  const o1 = WG.order(LIST, 1, '2026-12', false), o1b = WG.order(LIST, 1, '2026-12', false), o2 = WG.order(LIST, 2, '2026-12', false), fx = WG.order(LIST, 1, '2026-12', true);
  assert.deepStrictEqual(o1, o1b); assert.strictEqual(o1.length, 12); assert.strictEqual(new Set(o1).size, 12); assert.strictEqual(o1[11], 'dragon'); assert.strictEqual(o2[11], 'dragon');
  assert.notDeepStrictEqual(o1, o2);
  assert.deepStrictEqual(fx, LIST.slice().sort((a, b) => a.no - b.no).map(c => c.id));
  // 周の途中で並べ直す: もう作った月はそのまま、残りから。固定に変えたら残りが no の順
  const re = WG.order(LIST, 1, '2026-12', true, o1.slice(0, 3)); assert.deepStrictEqual(re.slice(0, 3), o1.slice(0, 3)); assert.strictEqual(new Set(re).size, 12); assert.strictEqual(re[11], 'dragon');
  const tail = re.slice(3, 11).map(id => BY[id].no); assert.deepStrictEqual(tail, tail.slice().sort((a, b) => a - b));
  // 季節の重み: 好きな月には出やすい（たくさんの種で数える）
  let like = 0, dis = 0, n = 0;
  for (let y = 2000; y < 2400; y++) { const o = WG.order(LIST, 1, y + '-12', false); n++; if (o[0] === 'snow') like++; if (o[6] === 'snow') dis++; }   // 12月=好き、6月=苦手
  assert.ok(like > dis * 2, '好きな月に出やすい ' + like + ' / ' + dis);
}

// ---- 名前の選び方: 同じ種なら同じ。街は W−1 件で重複なし。竜の国は名前が固定 ----
{
  const cd = BY.snow, a = WG.pick(cd, 1, '2026-12', 5, false), b = WG.pick(cd, 1, '2026-12', 5, false), c = WG.pick(cd, 1, '2026-12', 5, true);
  assert.deepStrictEqual(a, b); assert.strictEqual(a.towns.length, 4); assert.strictEqual(new Set(a.towns).size, 4); assert.strictEqual(a.landmarks.length, cd.landmarks.length);
  assert.ok(cd.epithets.some(e => a.name === e + cd.core_name)); assert.ok(cd.capital.names.includes(a.capital)); assert.strictEqual(c.capital, 'はじまりの雪村');
  assert.strictEqual(WG.pick(BY.dragon, 1, '2027-11', 4, false).name, '竜の国アルドラ');
}

// ---- W2 同じ周・同じ年月なら1文字も変わらない ----
{ const a = make('snow', 1, '2026-12'), b = make('snow', 1, '2026-12'); assert.strictEqual(JSON.stringify(a), JSON.stringify(b)); assert.notStrictEqual(a.base, make('snow', 2, '2026-12').base); }

// ---- W4 週と街: 2026年12月＝5つ（5・7・7・7・5日）、2027年1月・2月＝4つ ----
assert.deepStrictEqual(L.weeks('2026-12').map(w => w.days), [5, 7, 7, 7, 5]); assert.strictEqual(L.weeks('2027-01').length, 4); assert.strictEqual(L.weeks('2027-02').length, 4);

// ---- 13章-2・W8: 12か国×24か月を全部作って確かめる ----
const stats = {}; let retries = 0, made = 0, farBoss = 0;
for (let k = 0; k < 24; k++) {
  const ym = L.addMonths('2026-12', k), lap = k < 12 ? 1 : 2, weeks = L.weeks(ym);
  LIST.forEach(cd => {
    const m = make(cd.id, lap, ym), id = cd.id + ' ' + ym, Ln = m.road.length; made++; retries += m.retry;
    assert.strictEqual(m.base.length, N); assert.strictEqual(m.tiles.length, N); assert.strictEqual(m.roadMask.length, N); assert.ok(/^[0-9a-x]+$/.test(m.base + m.tiles) && /^[0-9a-f]+$/.test(m.roadMask), id);
    assert.ok(JSON.stringify(m).length < 40000, id + ' 保存の大きさ ' + JSON.stringify(m).length);
    // 道: 門（下から2行目）から城（上から3行目）まで、となり合うマスだけ・同じマスは1回
    assert.strictEqual(m.road[0][1], H - 2, id); assert.strictEqual(m.road[Ln - 1][1], 2, id);
    const seen = new Set();
    m.road.forEach((p, i) => {
      const j = p[1] * W + p[0]; assert.ok(!seen.has(j), id + ' 同じマスを2回'); seen.add(j);
      if (i) assert.strictEqual(Math.abs(p[0] - m.road[i - 1][0]) + Math.abs(p[1] - m.road[i - 1][1]), 1, id + ' 道がとぎれた');
      const base = parseInt(m.base[j], 36), tile = parseInt(m.tiles[j], 36);
      assert.strictEqual(tile, WG.isWater(base) ? T.bridge : T.road, id + ' 水の上は橋');
      let mask = 0; [m.road[i - 1], m.road[i + 1]].forEach(q => { if (q) mask |= q[1] < p[1] ? 1 : q[0] > p[0] ? 2 : q[1] > p[1] ? 4 : 8; });
      assert.strictEqual(parseInt(m.roadMask[j], 16), mask, id + ' 道のつながり');
    });
    for (let j = 0; j < N; j++) { const t = parseInt(m.tiles[j], 36); if (!seen.has(j)) { assert.ok(t !== T.road && t !== T.bridge, id); assert.strictEqual(m.roadMask[j], '0'); } }
    if (m.retry < 8) assert.ok(Ln >= 70 && Ln <= 190, id + ' 道の長さ ' + Ln);
    // 街: W 個、最後が王都＝道の最後。時間は目標×k/W
    assert.strictEqual(m.towns.length, weeks.length, id); const cap = m.towns[m.towns.length - 1];
    assert.ok(cap.capital && cap.roadIndex === Ln - 1 && cap.hours === 130, id); assert.strictEqual(new Set(m.towns.map(t => t.name)).size, m.towns.length, id);
    m.towns.forEach((t, i) => { assert.deepStrictEqual([t.x, t.y], m.road[t.roadIndex]); assert.ok(Math.abs(t.hours - 130 * (i + 1) / weeks.length) < 0.01); if (i) assert.ok(t.roadIndex > m.towns[i - 1].roadIndex); });
    // ボス6体: 地点の時間と道の番号、置き場所は水の上でなく、道の上でもない
    assert.deepStrictEqual(m.bosses.map(b => b.hours), [10, 25, 45, 70, 100, 130], id);
    m.bosses.forEach(b => { assert.strictEqual(b.roadIndex, Math.round(b.hours / 130 * (Ln - 1))); const j = b.y * W + b.x; assert.ok(!WG.isWater(parseInt(m.base[j], 36)), id + ' ボスが水の上'); assert.ok(!seen.has(j), id + ' ボスが道の上'); assert.ok(b.x >= 1 && b.x <= W - 2 && b.y >= 1 && b.y <= H - 2); });
    assert.ok(far([m.bosses[5].x, m.bosses[5].y], m.road[Ln - 1]) <= 4, id + ' 影の竜は城の横');
    m.bosses.slice(0, 5).forEach(b => { const d = far([b.x, b.y], m.road[b.roadIndex]); assert.ok(d >= 2 && d <= 12, id + ' ボスは道の横 ' + d); if (d > 4) farBoss++; });   // 海の上の橋の所は、いちばん近い陸へ
    // 名所: 6か所まで・重複なし・水の上でない。竜の国には祭壇
    assert.ok(m.landmarks.length <= 6, id); assert.strictEqual(new Set(m.landmarks.map(l => l.name)).size, m.landmarks.length);
    m.landmarks.forEach(l => { assert.ok(!WG.isWater(parseInt(m.base[l.y * W + l.x], 36)), id + ' 名所が水の上'); assert.ok(['cave', 'tower', 'ruin', 'nature'].includes(l.kind)); });
    if (cd.id === 'dragon') { const al = m.landmarks.filter(l => l.name.includes('祭壇')); assert.strictEqual(al.length, 1, id); assert.ok(Ln - 1 - al[0].roadIndex <= 5, id + ' 祭壇は王都の手前'); }
    // 置いた物どうしは中心が2マス以上はなれる
    const marks = [[m.road[0], '門'], ...m.towns.map(t => [[t.x, t.y], '街']), ...m.bosses.map(b => [[b.x, b.y], 'ボス' + b.n]), ...m.landmarks.map(l => [[l.x, l.y], '名所'])];
    for (let a = 0; a < marks.length; a++) for (let b = a + 1; b < marks.length; b++) assert.ok(far(marks[a][0], marks[b][0]) >= 2, id + ' 近すぎ ' + marks[a][1] + '・' + marks[b][1] + ' ' + JSON.stringify([marks[a][0], marks[b][0]]));
    if (cd.id === 'lamp') { assert.ok(m.lamps.length >= 6, id + ' ランタン ' + m.lamps.length); m.lamps.forEach(l => assert.ok(!seen.has(l.y * W + l.x))); } else assert.strictEqual(m.lamps.length, 0);
    // 割合: 水・山・森が weights ±5ポイント
    const c = { water: 0, mountain: 0, forest: 0 }, wt = cd.terrain.weights;
    for (let j = 0; j < N; j++) { const b = parseInt(m.base[j], 36), t = parseInt(m.tiles[j], 36); if ([T.sea, T.lake, T.river, T.ice].includes(b)) c.water++; if ([T.mountain, T.peak, T.volcano].includes(t)) c.mountain++; if ([T.forest, T.conifer, T.orchard, T.big_tree].includes(t)) c.forest++; }
    const pct = k => Math.round(c[k] * 1000 / N) / 10, want = { water: (wt.sea || 0) + (wt.lake || 0) + (wt.river || 0), mountain: wt.mountain || 0, forest: (wt.forest || 0) + (wt.conifer || 0) + (wt.orchard || 0) };
    const s = stats[cd.id] = stats[cd.id] || { n: 0, water: 0, mountain: 0, forest: 0, len: [999, 0], want, bridges: 0, lm: 0 };
    s.n++; ['water', 'mountain', 'forest'].forEach(k2 => { s[k2] += pct(k2); if (m.retry < 8) assert.ok(Math.abs(pct(k2) - want[k2]) <= 5, id + ' ' + k2 + ' ' + pct(k2) + ' / ' + want[k2]); });
    s.len = [Math.min(s.len[0], Ln), Math.max(s.len[1], Ln)]; s.bridges += [...m.tiles].filter(ch => parseInt(ch, 36) === T.bridge).length; s.lm += m.landmarks.length;
    // 13章-3 時間 → 位置: 0時間＝門、目標＝城、時間が増えると前にしか進まない
    assert.deepStrictEqual([WG.pos(m, 0, 130).x, WG.pos(m, 0, 130).y], m.road[0]); assert.deepStrictEqual([WG.pos(m, 130, 130).x, WG.pos(m, 130, 130).y], m.road[Ln - 1]); assert.deepStrictEqual([WG.pos(m, 999, 130).x, WG.pos(m, 999, 130).y], m.road[Ln - 1]);
    let prev = -1; for (let h = 0; h <= 130; h += 0.25) { const f = WG.pos(m, h, 130).f; assert.ok(f >= prev); prev = f; }
    m.bosses.forEach(b => assert.ok(Math.abs(WG.pos(m, b.hours, 130).f - b.roadIndex) <= 0.5));
  });
}
// ---- W6 目標を120にすると、ボスの地点も配り直し（地形・道・街の場所はそのまま） ----
{
  const m = make('forest', 1, '2027-02'), pts = L.bossPoints(L.bossHp(120, [10, 15, 20, 25, 30, 30])), b2 = WG.placeBosses(JSON.parse(JSON.stringify(m)), pts);
  assert.deepStrictEqual(pts, [9.5, 23.5, 42, 65, 92.5, 120]); assert.deepStrictEqual(b2.map(b => b.hours), pts);
  b2.forEach(b => assert.strictEqual(b.roadIndex, Math.round(b.hours / 120 * (m.road.length - 1))));
  assert.deepStrictEqual(WG.placeBosses(JSON.parse(JSON.stringify(m)), [10, 25, 45, 70, 100, 130]), m.bosses);      // 保存した物から置き直しても同じ
  assert.deepStrictEqual(WG.townHours(120, 4), [30, 60, 90, 120]);
}
if (process.env.STATS) Object.keys(stats).forEach(id => { const s = stats[id], a = k => (s[k] / s.n).toFixed(1); console.log(id.padEnd(8), '水', a('water') + '/' + s.want.water, '山', a('mountain') + '/' + s.want.mountain, '森', a('forest') + '/' + s.want.forest, '道', s.len.join('〜'), '橋', (s.bridges / s.n).toFixed(0), '名所', (s.lm / s.n).toFixed(1)); });
console.log('world ok（地図 ' + made + ' 枚、作り直し ' + retries + ' 回、道から遠いボス ' + farBoss + ' 体）');
