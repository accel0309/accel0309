/* 絵の見本を1枚の PNG にする: node preview.js <出力.png> [名前のはじまり] [色の割り当てJSON]
   tomori/js/spr-*.js を全部読み、1ドット=8ピクセルで並べる。幅や文字のまちがいは標準出力に出す。 */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..', 'tomori');
const out = process.argv[2] || 'preview.png', prefix = process.argv[3] || '', swapArg = process.argv[4] ? JSON.parse(process.argv[4]) : null;
const DEF = { tile: { P: 'p', Q: 'o', R: 'o', S: 'N', T: 'q', U: 'w', V: 'x', W: 'y', X: 'z' }, boss: { X: 'm', Y: 'l', Z: 'd' }, comp: { P: 'A', Q: 'b', R: '4', S: '3', T: 'd' } };
(async () => {
  const pal = JSON.parse(fs.readFileSync(path.join(root, 'data/palette.json'), 'utf8')).colors;
  const files = process.env.SPR_FILE ? process.env.SPR_FILE.split(',') : fs.readdirSync(path.join(root, 'js')).filter(f => /^spr-.*\.js$/.test(f)).sort();
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 });
  await p.setContent('<body style="margin:0;background:#101a3c"><canvas id="c"></canvas></body>');
  await p.addScriptTag({ path: path.join(root, 'js/pixel.js') });
  for (const f of files) await p.addScriptTag({ path: path.join(root, 'js', f) });
  const res = await p.evaluate(({ pal, prefix, swapArg, DEF }) => {
    PX.setPal(pal);
    const names = Object.keys(SPR).filter(n => n.indexOf(prefix) === 0), K = 8, bad = [];
    const swapOf = n => swapArg || (n.indexOf('b_') === 0 ? DEF.boss : n.indexOf('c_') === 0 ? DEF.comp : DEF.tile);
    let x = 8, y = 8, rowH = 0; const pos = [], W = 1184;
    names.forEach(n => {
      const e = PX.check(n); if (e.length) bad.push(n + ': ' + e.slice(0, 3).join(' / '));
      const [w, h] = PX.size(n), cw = Math.max(w * K, 72) + 12, ch = h * K + 22;
      if (x + cw > W) { x = 8; y += rowH + 8; rowH = 0; }
      pos.push([n, x, y, w, h]); x += cw; rowH = Math.max(rowH, ch);
    });
    const c = document.getElementById('c'); c.width = 1200; c.height = y + rowH + 16;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#101a3c'; ctx.fillRect(0, 0, c.width, c.height);
    pos.forEach(([n, px, py, w, h]) => {
      ctx.fillStyle = n.indexOf('t_') === 0 ? '#101a3c' : '#3fa34d'; ctx.fillRect(px, py, w * K / 2, h * K);
      ctx.fillStyle = '#060818'; ctx.fillRect(px + w * K / 2, py, w * K / 2, h * K);
      PX.draw(ctx, n, px, py, K, swapOf(n));
      ctx.fillStyle = '#fff'; ctx.font = '11px monospace'; ctx.fillText(n + ' ' + w + 'x' + h, px, py + h * K + 14);
    });
    return { n: names.length, bad, h: c.height };
  }, { pal, prefix, swapArg, DEF });
  await p.setViewportSize({ width: 1200, height: Math.min(res.h, 8000) });
  await p.locator('#c').screenshot({ path: out });
  console.log('絵の数 ' + res.n + ' → ' + out);
  if (res.bad.length) { console.log('直すところ:\n' + res.bad.join('\n')); process.exitCode = 1; }
  await b.close();
})();
