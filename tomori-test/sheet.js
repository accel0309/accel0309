// ドット絵を並べた写真をとる（自分で見て確かめる用）。使い方: node sheet.js <出力.png> <idの頭（例 hero_,pet_）> [倍率]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const out = process.argv[2], pre = (process.argv[3] || '').split(',').filter(Boolean), K = +(process.argv[4] || 6);
const dir = path.join(__dirname, '..', 'tomori', 'js');
const src = ['pixel.js'].concat(fs.readdirSync(dir).filter(f => /^spr-.*\.js$/.test(f)).sort()).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n;\n');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  await p.setContent('<body style="margin:0;background:#0c1024"><canvas id="c"></canvas></body>');
  await p.addScriptTag({ content: src });
  const size = await p.evaluate(([pre, K]) => {
    const ids = Object.keys(PX.spr).filter(id => !pre.length || pre.some(x => id.indexOf(x) === 0));
    const c = document.getElementById('c'), pad = 6, lab = 14;
    let W = 0, H = 0;
    ids.forEach(id => { const s = PX.spr[id]; W = Math.max(W, s.frames.length * (s.w * K + pad) + pad); H += s.h * K + lab + pad; });
    c.width = W; c.height = H + pad;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#0c1024'; x.fillRect(0, 0, c.width, c.height);
    let y = pad;
    ids.forEach(id => {
      const s = PX.spr[id];
      x.fillStyle = '#c6c8d9'; x.font = '12px monospace'; x.fillText(id + '  ' + s.w + '×' + s.h + '  ' + Object.keys(s.anims).map(k => k + ':' + s.anims[k].frames.join('')).join(' '), pad, y + 10);
      y += lab;
      s.frames.forEach((_, f) => {
        const px = pad + f * (s.w * K + pad);
        x.fillStyle = '#141a3a'; x.fillRect(px, y, s.w * K, s.h * K);
        x.fillStyle = '#2b9a4a'; x.fillRect(px, y + (s.footY != null ? s.footY + 1 : s.h - 2) * K, s.w * K, 1);      // 緑の線＝足元
        x.drawImage(PX.frame(id, f), px, y, s.w * K, s.h * K);
      });
      y += s.h * K + pad;
    });
    return [c.width, c.height];
  }, [pre, K]);
  await p.setViewportSize({ width: Math.max(200, size[0]), height: Math.max(100, size[1]) });
  await (await p.$('#c')).screenshot({ path: out });
  await b.close();
  console.log(out, size.join('×'));
})().catch(e => { console.error(e); process.exit(1); });
