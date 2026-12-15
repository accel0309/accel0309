// 使い方: node tomori-icon/mkicon.js → tomori-icon-A.png（大きく） tomori-icon-B.png（まわりに余白） preview.png（丸く切った見え方）
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const DIR = __dirname, PIX = path.join(__dirname, '../tomori/js/pixel.js');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1300, height: 840 } });
  p.on('pageerror', e => console.log('ERR', String(e.stack || e).slice(0, 400)));
  await p.setContent('<!DOCTYPE html><html><body style="margin:0;background:#444"></body></html>');
  await p.addScriptTag({ path: PIX }); await p.addScriptTag({ path: path.join(DIR, 'draw.js') });
  const out = await p.evaluate(() => {
    const G = PX.G, pal = PX.pal;
    function compose(n, withFlame) {
      const off = Math.floor((n - 64) / 2), d = drawDragon(G, off), fl = [off + 50, off + 50];
      const bg = drawBg(G, n, off + 32, off + 31, withFlame ? fl : null);
      const layer = new G(n, n); layer.blit(d, off, off); layer.outline('0');
      if (withFlame) { const f = drawFlame(G); const fg = new G(n, n); fg.blit(f, fl[0] - 6, fl[1] - 9); fg.outline('o'); layer.blit(fg, 0, 0); }
      bg.blit(layer, 0, 0);
      return bg;
    }
    function png(g, scale) {
      const c = document.createElement('canvas'); c.width = g.w * scale; c.height = g.h * scale; const x = c.getContext('2d');
      for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) { const k = g.a[j * g.w + i]; if (k === '.') continue; x.fillStyle = pal[k] || '#f0f'; x.fillRect(i * scale, j * scale, scale, scale); }
      return c.toDataURL('image/png');
    }
    function alone(scale) {                                                              // 竜だけ（背景なし）
      const d = drawDragon(G), l = new G(64, 64); l.blit(d, 0, 0); l.outline('0'); return png(l, scale);
    }
    return { a: png(compose(64, true), 8), b: png(compose(96, true), 8), c: alone(8) };
  });
  const save = (n, u) => fs.writeFileSync(path.join(DIR, n), Buffer.from(u.split(',')[1], 'base64'));
  save('tomori-icon-A.png', out.a); save('tomori-icon-B.png', out.b); save('dragon-only.png', out.c);
  const img = n => 'data:image/png;base64,' + fs.readFileSync(path.join(DIR, n)).toString('base64');
  await p.setContent('<body style="margin:10px;background:#3a3f4a;display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap">' +
    '<img src="' + img('tomori-icon-A.png') + '" style="width:512px;image-rendering:pixelated">' +
    '<img src="' + img('tomori-icon-A.png') + '" style="width:256px;border-radius:50%;image-rendering:pixelated">' +
    '<div style="width:256px;height:256px;border-radius:50%;overflow:hidden"><img src="' + img('tomori-icon-B.png') + '" style="width:384px;margin:-64px;image-rendering:pixelated"></div>' +
    '<img src="' + img('tomori-icon-B.png') + '" style="width:256px;border-radius:28%;image-rendering:pixelated">' +
    '<img src="' + img('tomori-icon-A.png') + '" style="width:64px;border-radius:50%">' + '<img src="' + img('tomori-icon-A.png') + '" style="width:48px;border-radius:50%">' +
    '</body>');
  await p.waitForTimeout(200); await p.screenshot({ path: path.join(DIR, 'preview.png') });
  await b.close(); console.log('ok');
})();
