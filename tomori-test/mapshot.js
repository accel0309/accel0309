// 地形の絵を並べた写真をとる（自分で見て確かめる用）。使い方: node mapshot.js <出力.png> <国id,国id,…> [年月] [倍率] [周]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const out = process.argv[2], ids = (process.argv[3] || 'snow').split(','), ym = process.argv[4] || '2026-12', K = +(process.argv[5] || 2), lap = +(process.argv[6] || 1);
const dir = path.join(__dirname, '..', 'tomori');
const src = ['js/pixel.js', 'js/time.js', 'js/logic.js', 'js/world.js', 'js/tiles.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n;\n');
const data = fs.readFileSync(path.join(dir, 'data', 'countries.json'), 'utf8');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.error(String(e)));
  await p.setContent('<body style="margin:0;background:#0c1024"><canvas id="c"></canvas></body>');
  await p.addScriptTag({ content: src });
  const size = await p.evaluate(([data, ids, ym, K, lap]) => {
    const list = JSON.parse(data).countries, c = document.getElementById('c'); c.width = ids.length * (216 * K + 8) + 8; c.height = 384 * K + 16;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#0c1024'; x.fillRect(0, 0, c.width, c.height);
    ids.forEach((id, n) => {
      const cd = list.find(q => q.id === id), weeks = L.weeks(ym), pk = WG.pick(cd, lap, ym, weeks.length, false);
      const m = WG.monthMap({ lap, ym, country: cd, targetHours: 130, weeks, bossPoints: [10, 25, 45, 70, 100, 130], towns: pk.towns.map(i => cd.towns[i].name), capital: pk.capital, landmarks: pk.landmarks.map(i => cd.landmarks[i]) });
      const img = TL.render(m, cd.terrain_key, { night: lap >= 2, gray: id === 'flower', dry: id === 'harvest' });
      x.drawImage(img[0], 8 + n * (216 * K + 8), 8, 216 * K, 384 * K);
    });
    return [c.width, c.height];
  }, [data, ids, ym, K, lap]);
  await p.setViewportSize({ width: size[0], height: size[1] });
  await p.locator('#c').screenshot({ path: out });
  await b.close(); console.log(out, size.join('×'));
})().catch(e => { console.error(e); process.exit(1); });
