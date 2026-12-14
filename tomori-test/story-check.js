/* 物語の JSON を確かめる: node story-check.js <file.json> <国id...> [START] [END] */
const fs = require('fs');
const file = process.argv[2], want = process.argv.slice(3);
const d = JSON.parse(fs.readFileSync(file, 'utf8')), bad = [];
const KEYS = ['P', 'P2', 'T1', 'T2', 'T3', 'T4', 'T5', 'N', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'E', 'E_miss', 'L'];
const NG = ['勤務', '残業', '給料', 'シフト', '職場', '利用者', '頑張れ', 'がんばれ', 'もっと早く', 'サボ', '怠け'];
let n = 0, chars = 0;
function ep(path, e, opt) {
  n++;
  if (!e || typeof e.t !== 'string' || !Array.isArray(e.b)) { bad.push(path + ': 形が違う'); return; }
  if (e.t.length < 3 || e.t.length > 16) bad.push(path + ': 題の長さ ' + e.t.length);
  const min = opt.long ? 4 : 3, max = opt.long ? 7 : 4;
  if (e.b.length < min || e.b.length > max) bad.push(path + ': 段落の数 ' + e.b.length);
  const all = e.b.join('');
  chars += all.length;
  e.b.forEach((s, i) => { if (typeof s !== 'string' || s.length < 20 || s.length > 95) bad.push(path + ': 段落' + (i + 1) + 'の長さ ' + (s && s.length)); });
  if (!opt.long && (all.length < 130 || all.length > 300)) bad.push(path + ': 本文の長さ ' + all.length);
  NG.forEach(w => { if ((e.t + all).includes(w)) bad.push(path + ': 使わない言葉「' + w + '」'); });
  const ph = (e.t + all).match(/\{[^}]*\}/g) || [];
  ph.forEach(x => { if (!(opt.ph || ['{pet}']).includes(x)) bad.push(path + ': 使えない差し込み ' + x); });
}
want.forEach(id => {
  if (id === 'START' || id === 'END') { ep(id, d[id], { long: id === 'END' }); return; }
  const c = d[id];
  if (!c) { bad.push(id + ': 無い'); return; }
  KEYS.forEach(k => {
    if (id === 'ryu' && k === 'L') { if (c[k]) bad.push('ryu.L は要らない'); return; }
    ep(id + '.' + k, c[k], { ph: k === 'E' || k === 'E_miss' ? ['{pet}', '{comp}'] : k === 'L' ? ['{pet}', '{next}'] : ['{pet}'] });
  });
  if (c.E && !(c.E.b.join('').includes('{comp}'))) bad.push(id + '.E: {comp} が無い');
  if (c.L && !(c.L.b.join('').includes('{next}'))) bad.push(id + '.L: {next} が無い');
});
console.log('話の数 ' + n + '・本文 ' + chars + ' 字');
if (bad.length) { console.log('直すところ ' + bad.length + ' 件:\n' + bad.join('\n')); process.exitCode = 1; } else console.log('OK');
