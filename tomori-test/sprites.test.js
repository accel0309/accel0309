// ドット絵の決まりの確かめ（pixel/仕様 7章「作ったら自分でチェック」）: パレット外の色がない・行の長さ＝幅・足元の線＝h−3・コマ数
const assert = require('assert'), fs = require('fs'), path = require('path');
const PX = require('../tomori/js/pixel.js');
globalThis.PX = PX;
const dir = path.join(__dirname, '..', 'tomori', 'js');
fs.readdirSync(dir).filter(f => /^spr-.*\.js$/.test(f)).sort().forEach(f => require(path.join(dir, f)));
const ids = Object.keys(PX.spr);
let bad = [];
ids.forEach(id => { bad = bad.concat(PX.check(PX.spr[id])); });
assert.deepStrictEqual(bad, []);
const need = (id, w, h, n) => { const s = PX.spr[id]; assert.ok(s, id + ' が無い'); assert.strictEqual(s.w, w, id + ' の幅'); assert.strictEqual(s.h, h, id + ' の高さ'); if (n) assert.strictEqual(s.frames.length, n, id + ' のコマ数'); return s; };
// 板の道具
const g = new PX.G(5, 5).rect(1, 1, 3, 3, 'E').outline('0');
assert.deepStrictEqual(g.rows(), ['.000.', '0EEE0', '0EEE0', '0EEE0', '.000.']);
assert.deepStrictEqual(g.clone().move(1, 1, 3, 3, 1, 0).rows()[1], '0.EEE');
assert.deepStrictEqual(new PX.G(3, 1).put(0, 0, ['E.e']).flip().rows(), ['e.E']);
// 窓の枠: 外から 輪郭0 → 金の線y → 5 → 中3、角にひし形
const fr = PX.frameRows('y', '3', 'Y');
assert.strictEqual(fr.length, 24); assert.strictEqual(fr[0].slice(0, 6), '.00000'); assert.strictEqual(fr[1].slice(0, 6), '0yyyyy'); assert.strictEqual(fr[2].slice(0, 6), '0y5Y55'); assert.strictEqual(fr[2].slice(8, 14), '555555'); assert.strictEqual(fr[12].slice(0, 6), '0y5333'); assert.strictEqual(fr[3].charAt(3), 'V');
if (PX.spr.hero_minarai) {
  // 冒険者: 6職業・32×32・11コマ（idle2 / walk4 / attack3 / victory2）
  ['minarai', 'senshi', 'kenshi', 'kishi', 'seikishi', 'yusha'].forEach(j => {
    const s = need('hero_' + j, 32, 32, 11);
    assert.deepStrictEqual(s.anims.idle, { frames: [0, 1], ms: 500 }); assert.deepStrictEqual(s.anims.walk, { frames: [2, 3, 4, 5], ms: 150 });
    assert.deepStrictEqual(s.anims.attack.frames, [6, 7, 8]); assert.strictEqual(s.anims.attack.ms, 80); assert.deepStrictEqual(s.anims.victory, { frames: [9, 10], ms: 250 });
    const t = need('token_' + j, 16, 16, 2); assert.strictEqual(t.anims.walk.ms, 150);
  });
}
if (PX.spr.pet_koron) {
  // ペット: 5段階・16/24/24/32/48・4コマ（idle2 / react2）
  [['koron', 16], ['pico', 24], ['picol', 24], ['picolas', 32], ['picolard', 48]].forEach(([id, n]) => {
    const s = need('pet_' + id, n, n, 4); assert.deepStrictEqual(s.anims.idle, { frames: [0, 1], ms: 500 }); assert.deepStrictEqual(s.anims.react, { frames: [2, 3], ms: 150 });
  });
}
console.log('sprites ok（' + ids.length + '個）');
