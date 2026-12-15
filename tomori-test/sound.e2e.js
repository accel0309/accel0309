// 音を出さずに録って確かめる（parts/sound 9章の2）: 全曲30秒と全部の効果音が、無音でなく、最大音量が1を超えない
const { chromium } = require('playwright');
const path = require('path'), assert = require('assert');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<!DOCTYPE html><html><body></body></html>');
  await page.addScriptTag({ path: path.join(__dirname, '../tomori/js/data-songs.js') });
  await page.addScriptTag({ path: path.join(__dirname, '../tomori/js/sound.js') });
  const out = await page.evaluate(async () => {
    const res = [];
    for (const id of SND.songs()) {
      for (const v of [{}, { clear: true }, { night: true }]) {
        if (v.clear && !['bgm_snow', 'bgm_lamp', 'bgm_forest', 'bgm_flower', 'bgm_wind', 'bgm_water', 'bgm_star', 'bgm_sand', 'bgm_moon', 'bgm_harvest', 'bgm_castle'].includes(id)) continue;
        if (v.night && !/^bgm_(snow|flower|forest|wind|dragon|world)$/.test(id)) continue;
        const m = await SND.render(id, 30, v);
        res.push([id + (v.clear ? '+c' : '') + (v.night ? '+n' : ''), +m.peak.toFixed(3), +m.rms.toFixed(4)]);
      }
    }
    for (const id of SND.seNames()) { const m = await SND.renderSe(id); res.push([id, +m.peak.toFixed(3), +m.rms.toFixed(4)]); }
    return res;
  });
  if (process.env.SHOW) out.forEach(r => console.log(r.join('\t')));
  out.forEach(([id, peak, rms]) => { assert.ok(peak <= 1, id + ' が大きすぎる ' + peak); assert.ok(peak > 0.02 && rms > 0.0005, id + ' が無音 ' + peak + ' / ' + rms); });
  await browser.close();
  console.log('sound e2e ok（' + out.length + '本を録って測った）');
})().catch(e => { console.error(e); process.exit(1); });
