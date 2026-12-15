// BGM・効果音の決まりのテスト（parts/sound 9章の1、演出の章の音の名前）
const assert = require('assert');
const SND = require('../tomori/js/sound.js');
const errs = SND.check();
assert.deepStrictEqual(errs, [], '楽譜の小節が合わない:\n' + errs.join('\n'));
const songs = SND.songs();
assert.strictEqual(songs.length, 20);
// 長さの目安（仕様の表）: 秒
const SEC = { bgm_snow: 51, bgm_lamp: 40, bgm_forest: 33, bgm_flower: 21, bgm_wind: 32, bgm_water: 53, bgm_star: 34, bgm_sand: 38, bgm_moon: 48, bgm_harvest: 34, bgm_castle: 36, bgm_dragon: 27,
  bgm_dragon_awake: 38, bgm_home: 40, bgm_chest: 34, bgm_boss: 26, bgm_review: 48, bgm_depart: 16, bgm_world: 33, jg_ending: 40 };
songs.forEach(id => { const i = SND.info(id); assert.ok(Math.abs(i.sec - SEC[id]) < 1.5, id + ' の長さ ' + i.sec); assert.ok(i.notes > 50, id); });
assert.ok(SND.info('bgm_lamp', { clear: true }).sec < SND.info('bgm_lamp').sec);         // クリア後はテンポが上がる
assert.ok(SND.info('bgm_snow', { night: true }).sec > SND.info('bgm_snow').sec);         // 夜アレンジはゆっくり
// 演出が呼ぶ音の名前が全部ある
const need = ['se_coin', 'se_levelup', 'se_defeat', 'se_chest_open', 'se_title', 'se_hit', 'se_boss', 'se_town', 'se_page', 'se_potion', 'se_evolve', 'se_chest_shake', 'se_bar', 'se_step', 'se_open', 'se_tap', 'jg_clear', 'jg_join'];
need.forEach(id => assert.ok(SND.seNames().includes(id), id));
// 音の機能が無い所（このテスト）でも止まらない。最初はオフ
assert.strictEqual(SND.se('se_coin'), false);
SND.play('bgm_home'); SND.set('bgm', true); SND.play(null);
const st = SND.state();
assert.strictEqual(st.running, false); assert.strictEqual(st.blocked, true);
assert.deepStrictEqual(st.vol, { bgm: 6, se: 8 });
console.log('sound ok（' + songs.length + '曲、効果音 ' + SND.seNames().length + '個）');
