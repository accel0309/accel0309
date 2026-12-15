// 使い方: node tomori-icon/mkicon.js
//  → tomori-icon-A.png（竜が大きい・768px） tomori-icon-B.png（まわりに余白・1152px） ../tomori/title.png（題名の画面用・夜空なし） preview.png（丸く切った見え方）
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const DIR = __dirname, PIX = path.join(__dirname, '../tomori/js/pixel.js');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  p.on('pageerror', e => console.log('ERR', String(e.stack || e).slice(0, 600)));
  await p.setContent('<!DOCTYPE html><html><body style="margin:0;background:#444"></body></html>');
  await p.addScriptTag({ path: PIX }); await p.addScriptTag({ path: path.join(DIR, 'draw.js') });
  const out = await p.evaluate(() => {
    const G = PX.G, pal = PX.pal;
    function png(g, scale) {
      const c = document.createElement('canvas'); c.width = g.w * scale; c.height = g.h * scale; const x = c.getContext('2d');
      for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) { const k = g.a[j * g.w + i]; if (k === '.') continue; x.fillStyle = pal[k] || '#f0f'; x.fillRect(i * scale, j * scale, scale, scale); }
      return c.toDataURL('image/png');
    }
    return { a: png(ICON.compose(G, 96), 8), b: png(ICON.compose(G, 144), 8), t: png(ICON.compose(G, 96, { clear: true }), 4) };
  });
  const save = (n, u) => fs.writeFileSync(path.join(DIR, n), Buffer.from(u.split(',')[1], 'base64'));
  save('tomori-icon-A.png', out.a); save('tomori-icon-B.png', out.b); save('../tomori/title.png', out.t);
  const img = n => 'data:image/png;base64,' + fs.readFileSync(path.join(DIR, n)).toString('base64');
  await p.setContent('<body style="margin:10px;background:#3a3f4a;display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap">' +
    '<img src="' + img('tomori-icon-A.png') + '" style="width:768px;image-rendering:pixelated">' +
    '<div style="display:flex;flex-direction:column;gap:14px">' +
    '<img src="' + img('tomori-icon-A.png') + '" style="width:288px;border-radius:50%;image-rendering:pixelated">' +
    '<img src="' + img('tomori-icon-B.png') + '" style="width:288px;border-radius:28%;image-rendering:pixelated">' +
    '<div style="display:flex;gap:10px;align-items:center"><img src="' + img('tomori-icon-A.png') + '" style="width:64px;border-radius:50%"><img src="' + img('tomori-icon-A.png') + '" style="width:48px;border-radius:50%">' +
    '<img src="' + img('tomori-icon-B.png') + '" style="width:64px;border-radius:50%"><div style="background:#0c1024;padding:6px"><img src="' + img('../tomori/title.png') + '" style="width:96px;image-rendering:pixelated"></div></div></div></body>');
  await p.waitForTimeout(200); await p.screenshot({ path: path.join(DIR, 'preview.png') });
  await b.close(); console.log('ok');
})();
