/* 音（BGM・効果音）。全部ブラウザの音の機能（Web Audio）でその場で作る。音のファイルは使わない。最初はオフ。
   楽譜の書き方: 「音名:長さ」を空白で並べ、小節は | で区切る。長さは 1 2 4 8 16 32、付点 4.、3連 8t、つなぐ 2+8。
   長さを省いたら前と同じ。R＝休み。和音は C5,E5,G5:4。4分音符＝48 として数え、小節の長さが拍子と合わない曲は鳴らさない。 */
(function (root) {
  'use strict';
  var SCORES = root.SCORES || (typeof require === 'function' ? require('./data-songs.js') : {});
  var SND = {}, doc = root.document || null;

  /* ---------- 楽譜を読む ---------- */
  var PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midi(s) { var m = /^([A-G])([#b]?)(-?\d)$/.exec(s); return m ? 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) : null; }
  function hz(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  function ticks(len) {
    var t = 0;
    String(len).split('+').forEach(function (p) { var m = /^(\d+)(\.?)(t?)$/.exec(p); if (!m) { t = NaN; return; } var v = 192 / +m[1]; if (m[2]) v *= 1.5; if (m[3]) v = v * 2 / 3; t += v; });
    return t;
  }
  // 楽譜 → {notes:[{t, d, p:[音の番号], bar, first}], len, bars, errs}。bar を渡すと小節の長さも確かめる
  function parse(str, bar) {
    var out = [], errs = [], t = 0, last = 48, bars = String(str).split('|');
    bars.forEach(function (b, bi) {
      var start = t;
      b.trim().split(/\s+/).forEach(function (tok) {
        if (!tok) return;
        var a = tok.split(':'), d = a[1] != null ? ticks(a[1]) : last;
        if (!(d > 0)) { errs.push('長さ? ' + tok); d = last; }
        last = d;
        if (a[0] !== 'R') {
          var p = a[0].split(',').map(midi);
          if (p.some(function (x) { return x == null; })) errs.push('音? ' + tok); else out.push({ t: t, d: d, p: p, bar: bi, first: t === start });
        }
        t += d;
      });
      if (bar && Math.abs(t - start - bar) > 0.01) errs.push((bi + 1) + '小節目の長さが ' + (t - start) + '（' + bar + ' のはず）');
    });
    return { notes: out, len: t, bars: bars.length, errs: errs };
  }
  var QUAL = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7] };
  function pcOf(n) { return (PC[n.charAt(0)] + (n.charAt(1) === '#' ? 1 : n.charAt(1) === 'b' ? -1 : 0) + 12) % 12; }
  function chord(s) {
    var m = /^([A-G][#b]?)(maj7|m7|sus4|m|7)?(?:\/([A-G][#b]?))?$/.exec(s);
    return m ? { root: pcOf(m[1]), iv: QUAL[m[2] || ''], bass: pcOf(m[3] || m[1]) } : null;
  }
  function parseChords(str) { return String(str).split('|').map(function (b) { return b.trim().split(/\s+/).map(chord); }); }
  function swapNotes(mel, sw) {       // 音名の置きかえ（例 F→F#）を楽譜全体に
    Object.keys(sw).forEach(function (from) { mel = mel.replace(new RegExp('(^|[\\s,|])' + from + '(-?\\d)', 'g'), '$1' + sw[from] + '$2'); });
    return mel;
  }

  /* ---------- 曲の決まり ----------
     m=拍子、mel=[音色, 出方, ビブラート(セント)]、acc=[型, 音色, いちばん下の音, 音量, 何小節おき, 切り方]、
     pre=クリア前だけの変化、clear=クリア後の変化 */
  var DEF = {
    bgm_snow: { bpm: 76, m: [4, 4], mel: ['pulse12', 'bell', 0], mv: 1.2, acc: ['arp8', 'triangle', 62, 1.2], bass: 'whole', echo: 'strong', amb: 'snow', clear: { chords: 1, swap: { F: 'F#', C: 'C#' } } },
    bgm_lamp: { bpm: 96, m: [4, 4], mel: ['pulse50', 'soft', 12], mv: 0.75, acc: ['bell', 'triangle', 0, 1, 2], bass: 'walk', drum: 'march', dv: 0.3, amb: 'lamp', clear: { bpm: 104, bell: 1 } },
    bgm_forest: { bpm: 88, m: [6, 8], mel: ['triangle', 'soft', 12], mv: 1.3, acc: ['stab6', 'pulse12', 67, 1], bass: 'whole', bv: 0.6, drum: 'nut', dv: 0.7, echo: 'little', amb: 'forest', clear: { counter: 1, amb: 'forest2' } },
    bgm_flower: { bpm: 138, m: [3, 4], mel: ['pulse25', 'pluck', 0], acc: ['waltz', 'pulse12', 64, 1], bass: 'waltz', drum: 'waltz', amb: 'flower', pre: { flat: [1, 5, 9, 13] } },
    bgm_wind: { bpm: 120, m: [2, 4], mel: ['pulse12', 'soft', 0], mv: 1.2, acc: ['arp8', 'pulse25', 57, 0.6], bass: 'octave8', drum: 'rock', dv: 0.55, amb: 'wind', pre: { gap: 1 } },
    bgm_water: { bpm: 72, m: [4, 4], mel: ['pulse25', 'soft', 0], acc: ['arp8', 'triangle', 76, 1], bass: 'whole', bv: 0.8, drum: 'rain', echo: 'water', amb: 'water', clear: { chords: 1, swap: { G: 'G#', D: 'D#' }, nodrum: 1, amb: 'water2' } },
    bgm_star: { bpm: 84, m: [6, 8], mel: ['triangle', 'soft', 0], mv: 1.3, acc: ['stab6', 'pulse25', 62, 0.8], bass: 'six8', drum: 'six8', dv: 0.5, echo: 'little', amb: 'star', clear: { bpm: 108, bell: 1 } },
    bgm_sand: { bpm: 100, m: [4, 4], mel: ['pulse25', 'soft', 20], acc: ['arp8', 'pulse12', 64, 0.7], bass: 'whole', drone: 4, drum: 'drum332', dv: 0.7, echo: 'little', amb: 'sand', clear: { hi16: 1 } },
    bgm_moon: { bpm: 60, m: [3, 4], mel: ['triangle', 'bell', 0], mv: 1.4, acc: ['pad', 'triangle', 59, 0.7], bass: 'whole', echo: 'strong', amb: 'moon', pre: { spark: [0, 2] }, clear: { chords: 1, spark: [2, 4] } },
    bgm_harvest: { bpm: 112, m: [2, 4], mel: ['pulse50', 'soft', 8], mv: 0.75, acc: ['stab', 'pulse12', 62, 1], bass: 'rootfifth', drum: 'polka', amb: 'harvest', clear: { clap: 1, octave: 1 } },
    bgm_castle: { bpm: 80, m: [3, 4], mel: ['pulse25', 'pluck', 0], gate: 0.6, acc: ['arp8', 'pulse25', 55, 0.7, 0, 0.5], bass: 'whole', drum: 'tick', dv: 0.6, echo: 'little', amb: 'castle', clear: { chords: 1, swap: { Eb: 'E', Ab: 'A' }, bell: 1 } },
    bgm_dragon: { bpm: 144, m: [4, 4], mel: ['pulse50', 'soft', 12], mv: 0.8, acc: ['arp8', 'pulse25', 57, 0.8], bass: 'octave8', drum: 'march', fill: 1, echo: 'little', amb: 'dragon' },
    bgm_dragon_awake: { bpm: 100, m: [4, 4], mel: ['pulse50', 'soft', 12], mv: 0.8, acc: ['arp16', 'pulse25', 57, 0.7], bass: 'octave8', drum: 'march', fill: 1, echo: 'little' },
    bgm_home: { bpm: 96, m: [4, 4], mel: ['pulse25', 'soft', 0], acc: ['arp8', 'pulse12', 59, 1], bass: 'half', drum: 'soft' },
    bgm_chest: { bpm: 112, m: [4, 4], mel: ['pulse25', 'pluck', 0], gate: 0.6, acc: ['stab', 'pulse12', 62, 1], bass: 'root4', drum: 'soft' },
    bgm_boss: { bpm: 168, m: [4, 4], mel: ['pulse25', 'pluck', 0], mv: 1.15, acc: ['stab', 'pulse12', 57, 1], bass: 'octave8', drum: 'boss', fill: 1, loopFrom: 2 },
    bgm_review: { bpm: 80, m: [4, 4], mel: ['pulse12', 'soft', 12], mv: 1.2, acc: ['arp8', 'pulse12', 57, 0.6], bass: 'half', echo: 'yes' },
    bgm_depart: { bpm: 120, m: [4, 4], mel: ['pulse25', 'pluck', 0], acc: ['arp16', 'pulse12', 62, 0.8], bass: 'rootfifth', drum: 'march', fill: 1 },
    bgm_world: { bpm: 116, m: [4, 4], mel: ['pulse25', 'pluck', 0], acc: ['arp16', 'pulse12', 60, 0.8], bass: 'rootfifth', drum: 'march' },
    jg_ending: { bpm: 96, m: [4, 4], mel: ['pulse25', 'soft', 12], acc: ['arp8', 'pulse12', 60, 1], lastPad: 1, bass: 'half', drum: 'soft', drum2: ['march', 8], echo: 'yes', once: 1 }
  };
  // ドラムの型（16分1マス、x＝鳴らす）
  var DR = {
    march: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.' },
    rock: { kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
    boss: { kick: 'x..x..x.x..x..x.', snare: '....x.......x..x', hat: 'xxxxxxxxxxxxxxxx', hv: 0.35 },
    soft: { hat: 'x...x...x...x...' },
    rain: { kick: 'x.......x.......', hat: '.x.x.x.x.x.x.x.x', hv: 0.25 },
    desert: { kick: 'x..x....x.x.....', tom: '......x.......x.', shaker: 'x.xxx.xxx.xxx.xx' },
    waltz: { kick: 'x...........', hat: '....x...x...' },
    tick: { hat: 'x.......x...' },
    snow: { hat: '....x...x...' },
    nut: { nut: 'x..x..x..x.x' },
    polka: { kick: 'x.......', snare: '....x...' },
    drum332: { tom: 'x..x..x.x..x..x.', shaker: 'x.xxx.xxx.xxx.xx' },
    six8: { kick: 'x...........', snare: '......x.....', hat: '..x.x...x.x.' }
  };
  var ECHO = { little: [0.3, 0.2, 0.12], yes: [0.33, 0.25, 0.2], strong: [0.4, 0.3, 0.3], water: [0.42, 0.2, 0.3], night: [0.36, 0.35, 0.38] };   // [秒, くり返し, 混ぜ]
  // 環境音（BGMと一緒に、ごく小さく）。bed=[フィルター, 高さ, Q, 音量, うねりの速さ]、shots=[名前, 何秒おき(から), (まで)]
  var AMB = {
    snow: { bed: ['bandpass', 420, 0.6, 0.02, 0.11], shots: [['crunch', 6, 10]] },
    lamp: { shots: [['bells', 8, 12], ['horn', 20, 20]] },
    forest: { bed: ['highpass', 3000, 0.5, 0.008, 0.3], shots: [['bird', 5, 9]] },
    forest2: { bed: ['highpass', 3000, 0.5, 0.008, 0.3], shots: [['bird', 2.5, 5]] },
    flower: { shots: [['bee', 10, 15]] },
    wind: { bed: ['bandpass', 700, 1.2, 0.03, 0.17] },
    water: { bed: ['highpass', 5000, 0.5, 0.02, 0], shots: [['drip', 7, 12]] },
    water2: { shots: [['drip', 7, 12]] },
    star: { bed: ['lowpass', 600, 0.5, 0.045, 0.09], shots: [['gull', 10, 15]] },
    sand: { bed: ['bandpass', 900, 0.8, 0.025, 0.07], shots: [['bells', 10, 10]] },
    moon: { shots: [['owl', 15, 15], ['bugs', 2.5, 4]] },
    harvest: { shots: [['hen', 20, 20], ['thump', 3, 5], ['claps', 6, 9]] },
    castle: { shots: [['crow', 15, 15], ['rustle', 4, 7]] },
    dragon: { bed: ['lowpass', 180, 0.7, 0.05, 0.2], shots: [['crackle', 0.4, 1.6]] }
  };

  /* ---------- 楽譜 → 鳴らす音の並び ---------- */
  var cache = {};
  function build(id, v) {
    v = v || {};
    var key = id + (v.clear ? '+c' : '') + (v.night ? '+n' : '');
    if (cache[key]) return cache[key];
    var d = DEF[id], sc = SCORES[id], out = cache[key] = { id: id, key: key, errs: [], ev: [] };
    if (!d || !sc) { out.errs.push('曲が無い ' + id); return out; }
    var cl = (v.clear ? d.clear : d.pre) || {}, bar = d.m[0] * 192 / d.m[1], mel = sc.melody;
    if (cl.swap) mel = swapNotes(mel, cl.swap);
    var P = parse(mel, bar), C = parseChords(cl.chords && sc.clearChords ? sc.clearChords : sc.chords);
    out.errs = P.errs.slice();
    if (C.length !== P.bars) out.errs.push('コードの小節数 ' + C.length + '（メロディは ' + P.bars + '）');
    C.forEach(function (cs, i) { if (!cs.length || cs.length > 2 || cs.some(function (c) { return !c; })) out.errs.push((i + 1) + '小節目のコード?'); });
    if (out.errs.length) return out;

    var bpm = (cl.bpm || d.bpm) * (v.night ? 0.88 : 1), ev = out.ev, bars = P.bars, len = bars * bar, i, b, c, seed = 7 + id.length * 131;
    function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
    function add(t, dur, k, n, o) { var e = { t: t, d: dur, k: k, n: n }; if (o) Object.keys(o).forEach(function (x) { e[x] = o[x]; }); ev.push(e); }
    var rest = function (bi) { return !!cl.gap && bi % 4 >= 2; };                      // 風の国（クリア前）: 4小節ごとの後半2小節は休む
    function chordAt(bi, pos) { var cs = C[bi]; return cs[Math.min(cs.length - 1, Math.floor(pos / (bar / cs.length)))]; }
    function tones(ch, low) { return ch.iv.map(function (iv) { return low + (((ch.root + iv - low) % 12) + 12) % 12; }).sort(function (x, y) { return x - y; }); }

    // メロディ
    var wave = v.night ? 'triangle' : d.mel[0], env = v.night ? 'soft' : d.mel[1], mv = (d.mv || 1) * (v.night && d.mel[0] !== 'triangle' ? 1.3 : 1);
    P.notes.forEach(function (nt) {
      nt.p.forEach(function (n) {
        if (cl.flat && nt.first && cl.flat.indexOf(nt.bar) >= 0) n -= 1;               // 花の国（クリア前）: 調子っぱずれ
        add(nt.t, nt.d, 'mel', n, { w: wave, e: env, vib: d.mel[2] || 0, g: v.night ? 0.92 : d.gate || 0.92, v: 0.2 * mv, wet: 1 });
        if (cl.counter) add(nt.t + 24, nt.d, 'mel', n + 12, { w: 'pulse12', e: 'soft', g: 0.8, v: 0.06, wet: 1 });
        if (cl.octave) add(nt.t, nt.d, 'mel', n + 12, { w: 'pulse12', e: 'soft', g: 0.9, v: 0.07 });
      });
    });
    // 伴奏（コードから作る）
    function acc(type, w, low, vol, every, gate) {
      vol = (vol || 1) * (v.night ? 0.8 : 1);
      for (var bi = 0; bi < bars; bi++) {
        if (rest(bi)) continue;
        var t0 = bi * bar, cs = C[bi], k, tn, ty = type === 'arp8' && d.lastPad && bi === bars - 1 ? 'pad' : type;
        if (ty === 'arp16' || ty === 'arp8') {
          var step = ty === 'arp16' ? 12 : 24;
          for (k = 0; k < bar / step; k++) {
            tn = tones(chordAt(bi, k * step), low);
            var sq = ty === 'arp16' ? [tn[0], tn[1], tn[2], tn[0] + 12] : [tn[0], tn[1], tn[2], tn[0] + 12, tn[2], tn[1]];
            add(t0 + k * step, step, 'acc', sq[k % sq.length], { w: w, e: 'pluck', g: gate || 0.9, v: 0.09 * vol, wet: 1 });
          }
        } else if (ty === 'bell') {
          if (bi % (every || 1) === 0) add(t0, 96, 'acc', 84 + cs[0].root, { w: 'triangle', e: 'bell', g: 1, v: 0.1 * vol, wet: 1 });
        } else {
          var at = [], dur = 24;
          if (ty === 'stab') { for (k = 0; k < bar / 48; k++) at.push(k * 48 + 24); dur = 14; }
          else if (ty === 'waltz') at = [48, 96];
          else if (ty === 'stab6') at = [0, 72];
          else { cs.forEach(function (x, j) { at.push(j * bar / cs.length); }); dur = bar / cs.length; }
          at.forEach(function (pos) {
            tones(chordAt(bi, pos), low).forEach(function (n) { add(t0 + pos, dur, 'acc', n, { w: w, e: ty === 'pad' ? 'soft' : 'pluck', g: 0.95, v: 0.09 * vol * (ty === 'pad' ? 0.6 : 0.8) }); });
          });
        }
      }
    }
    if (d.acc && !(d.acc[0] === 'bell' && cl.bell)) acc(d.acc[0], d.acc[1], d.acc[2] || 60, d.acc[3], d.acc[4], d.acc[5]);
    if (cl.bell) acc('bell', 'triangle', 0, 1, 1);
    if (cl.hi16) acc('arp16', 'triangle', 84, 0.5);                                      // 砂の国クリア後: 水のきらめき
    var sp = cl.spark;                                                                   // 月の国: 高い粒（スケールの音）
    if (sp) for (b = 0; b < bars; b++) { var cnt = sp[0] + Math.floor(rnd() * (sp[1] - sp[0] + 1)); for (i = 0; i < cnt; i++) add(b * bar + Math.floor(rnd() * 6) * 24, 24, 'acc', [95, 97, 98, 100, 102][Math.floor(rnd() * 5)], { w: 'pulse12', e: 'bell', g: 1, v: 0.035, wet: 1 }); }
    // ベース（G2 より上）
    function bn(ch) { var pc = d.drone != null ? d.drone : ch.bass; return 43 + (((pc - 43) % 12) + 12) % 12; }
    function bo(t, dur, n, g) { add(t, dur, 'bass', n, { w: 'bass', e: 'bass', g: g || 0.95, v: 0.32 * (d.bv || 1) }); }
    for (b = 0; b < bars && d.bass; b++) {
      if (rest(b)) continue;
      var t0 = b * bar, cs = C[b], sg = bar / cs.length, q = bar / 48, ty = d.bass, r;
      if (ty === 'whole' || (ty === 'half' && cs.length === 2)) cs.forEach(function (x, j) { bo(t0 + j * sg, sg, bn(x)); });
      else if (ty === 'half') { bo(t0, bar / 2, bn(cs[0])); bo(t0 + bar / 2, bar / 2, bn(cs[0]) + 7); }
      else if (ty === 'root4' || ty === 'rootfifth') for (i = 0; i < q; i++) bo(t0 + i * 48, 48, bn(chordAt(b, i * 48)) + (ty === 'rootfifth' && i % 2 ? 7 : 0), 0.8);
      else if (ty === 'root8' || ty === 'octave8') for (i = 0; i < q * 2; i++) bo(t0 + i * 24, 24, bn(chordAt(b, i * 24)) + (ty === 'octave8' && i % 2 ? 12 : 0), 0.5);
      else if (ty === 'waltz') bo(t0, 48, bn(cs[0]));
      else if (ty === 'six8') { bo(t0, 72, bn(cs[0])); bo(t0 + 72, 72, bn(chordAt(b, 72)) + 7); }
      else if (ty === 'walk') for (i = 0; i < q; i++) {
        c = chordAt(b, i * 48); r = bn(c); var nx = bn(C[(b + 1) % bars][0]) - 1;
        bo(t0 + i * 48, 48, i % 4 === 0 ? r : i % 4 === 1 ? r + c.iv[1] : i % 4 === 2 ? r + 7 : nx < 43 ? nx + 12 : nx, 0.85);
      }
    }
    // ドラム
    function drums(name, from, to, scale) {
      var pat = DR[name], s, bi;
      if (!pat) return;
      for (s = Math.round(from * bar / 12); s < Math.round(to * bar / 12); s++) {
        bi = Math.floor(s * 12 / bar);
        if (rest(bi) || (d.fill && !v.night && (bi + 1) % 8 === 0 && s * 12 >= (bi + 1) * bar - 48)) continue;
        Object.keys(pat).forEach(function (k) { if (typeof pat[k] === 'string' && pat[k].charAt(s % pat[k].length) === 'x') add(s * 12, 12, k, 0, { v: 0.5 * scale * (k === 'hat' ? pat.hv || 0.5 : 1) }); });
      }
      if (d.fill && !v.night) for (bi = 7; bi < to; bi += 8) if (bi >= from) for (i = 0; i < 4; i++) add((bi + 1) * bar - 48 + i * 12, 12, 'snare', 0, { v: 0.5 * scale * (0.4 + 0.2 * i) });
    }
    var dv = d.dv || 1;
    if (v.night) { if (d.drum) drums(bar === 144 ? 'snow' : 'soft', 0, bars, dv * 0.8); }
    else if (d.drum && !cl.nodrum) { if (d.drum2) { drums(d.drum, 0, d.drum2[1], dv); drums(d.drum2[0], d.drum2[1], bars, dv); } else drums(d.drum, 0, bars, dv); }
    if (cl.clap && !v.night) for (b = 0; b < bars; b++) { add(b * bar + 24, 12, 'clap', 0, { v: 0.16 }); add(b * bar + 72, 12, 'clap', 0, { v: 0.16 }); }   // 収穫祭の手拍子（裏拍）

    ev.sort(function (x, y) { return x.t - y.t; });
    out.len = len; out.bars = bars; out.spt = 60 / bpm / 48; out.loopFrom = (d.loopFrom || 0) * bar; out.once = !!d.once;
    out.first = 0; while (out.first < ev.length && ev[out.first].t < out.loopFrom) out.first++;
    out.echo = v.night ? ECHO.night : ECHO[d.echo] || null;
    out.amb = AMB[cl.amb || d.amb] || null;
    out.sec = len * out.spt;
    return out;
  }
  // 全部の曲（クリア後・夜アレンジも）の小節の長さを確かめる。合わない所の一覧を返す（空なら全部OK）
  SND.check = function () {
    var errs = [];
    Object.keys(DEF).forEach(function (id) {
      [{}, { clear: true }, { night: true }, { clear: true, night: true }].forEach(function (v) { build(id, v).errs.forEach(function (e) { errs.push(id + (v.clear ? '（クリア後）' : '') + ': ' + e); }); });
    });
    Object.keys(SCORES).forEach(function (id) { if (!DEF[id]) errs.push('決まりの無い曲 ' + id); });
    return errs;
  };
  SND.songs = function () { return Object.keys(DEF); };
  SND.info = function (id, v) { var s = build(id, v); return { bars: s.bars, sec: s.sec, notes: s.ev.length, errs: s.errs }; };

  /* ---------- 鳴らす部分（本番の音も、確かめ用の録音も同じ） ---------- */
  var ENV = { pluck: [0.004, 0.12, 0.35, 0.06], soft: [0.03, 0.25, 0.7, 0.15], bell: [0.002, 0.35, 0.12, 0.12], bass: [0.005, 0.1, 0.85, 0.05] };   // 出だし・減り・のばし・消え（秒）
  function pulseWave(ctx, duty) {
    var N = 32, re = new Float32Array(N), im = new Float32Array(N);
    for (var n = 1; n < N; n++) re[n] = Math.sin(n * Math.PI * duty) / n;
    return ctx.createPeriodicWave(re, im);
  }
  function Engine(ctx) {
    var E = this, n, i;
    E.ctx = ctx; E.live = []; E.tracking = false;
    E.comp = ctx.createDynamicsCompressor();                                             // 出口のリミッター（音割れを防ぐ）
    E.comp.threshold.value = -14; E.comp.knee.value = 8; E.comp.ratio.value = 12; E.comp.attack.value = 0.003; E.comp.release.value = 0.15;
    E.out = ctx.createGain(); E.out.gain.value = 0.9; E.comp.connect(E.out); E.out.connect(ctx.destination);
    E.bgm = ctx.createGain(); E.duck = ctx.createGain(); E.bgm.connect(E.duck); E.duck.connect(E.comp);
    E.se = ctx.createGain(); E.se.connect(E.comp);
    var bim = new Float32Array([0, 1, 0.5, 0.35, 0.15, 0.08]);
    E.waves = { pulse12: pulseWave(ctx, 0.125), pulse25: pulseWave(ctx, 0.25), bass: ctx.createPeriodicWave(new Float32Array(6), bim) };
    n = Math.floor(ctx.sampleRate * 1.5); E.noise = ctx.createBuffer(1, n, ctx.sampleRate);
    var ch = E.noise.getChannelData(0), s = 22222;
    for (i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; ch[i] = s / 0x3fffffff - 1; }
    E.lfo = ctx.createOscillator(); E.lfo.frequency.value = 5.5; E.lfo.start();
  }
  Engine.prototype.keep = function (node, end) { if (this.tracking) this.live.push({ n: node, end: end }); return node; };
  Engine.prototype.wave = function (o, w) { if (w === 'triangle' || w === 'sine') o.type = w; else if (w === 'pulse50') o.type = 'square'; else o.setPeriodicWave(this.waves[w] || this.waves.pulse25); };
  // 音程のある音。dest は {dry, wet} か、つなぐ先そのもの。dur は秒
  Engine.prototype.tone = function (dest, t, dur, n, o) {
    var ctx = this.ctx, osc = ctx.createOscillator(), g = ctx.createGain(), e = ENV[o.e] || ENV.pluck, vol = o.v || 0.1;
    var hold = Math.max(dur * (o.g || 0.92), e[0] + 0.01), end = t + hold + e[3] * 2.5;
    this.wave(osc, o.w);
    osc.frequency.setValueAtTime(hz(n), t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + e[0]);
    g.gain.setTargetAtTime(vol * e[2], t + e[0], e[1] / 3);
    g.gain.setTargetAtTime(0, t + hold, e[3] / 3);
    osc.connect(g); g.connect(dest.dry || dest);
    if (o.wet && dest.wet) g.connect(dest.wet);
    if (o.vib && dur > 0.25) {                                                           // ビブラートは長い音だけ、0.15秒後から
      var lg = ctx.createGain(), lfo = this.lfo;
      lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(o.vib, t + 0.15);
      lfo.connect(lg); lg.connect(osc.detune);
      osc.onended = function () { try { lfo.disconnect(lg); } catch (x) {} };
    }
    osc.start(t); osc.stop(end);
    return this.keep(osc, end);
  };
  // 高さがすべる音
  Engine.prototype.glide = function (dest, t, w, f0, f1, dur, vol) {
    var ctx = this.ctx, osc = ctx.createOscillator(), g = ctx.createGain();
    this.wave(osc, w);
    osc.frequency.setValueAtTime(f0, t); osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.linearRampToValueAtTime(0, t + dur);
    osc.connect(g); g.connect(dest.dry || dest);
    osc.start(t); osc.stop(t + dur + 0.02);
    return this.keep(osc, t + dur);
  };
  // ノイズ（フィルターつき）
  Engine.prototype.burst = function (dest, t, type, f0, f1, dur, vol, q) {
    var ctx = this.ctx, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise; src.loop = true;
    f.type = type; f.Q.value = q || 0.7;
    f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.003); g.gain.linearRampToValueAtTime(0, t + dur);
    src.connect(f); f.connect(g); g.connect(dest.dry || dest);
    src.start(t, (t * 7.13) % 1); src.stop(t + dur + 0.02);
    return this.keep(src, t + dur);
  };
  Engine.prototype.drum = function (dest, t, k, v) {
    if (k === 'kick') this.glide(dest, t, 'sine', 150, 42, 0.12, v);
    else if (k === 'snare') { this.burst(dest, t, 'bandpass', 1900, 1900, 0.13, v * 0.7, 0.8); this.glide(dest, t, 'triangle', 190, 170, 0.08, v * 0.35); }
    else if (k === 'hat') this.burst(dest, t, 'highpass', 7000, 7000, 0.035, v * 0.35);
    else if (k === 'tom') this.glide(dest, t, 'triangle', 210, 110, 0.14, v * 0.8);
    else if (k === 'shaker') this.burst(dest, t, 'bandpass', 5200, 5200, 0.05, v * 0.25, 1.5);
    else if (k === 'nut') { this.glide(dest, t, 'triangle', 320, 250, 0.06, v * 0.5); this.burst(dest, t, 'bandpass', 2500, 2500, 0.02, v * 0.2, 2); }
    else if (k === 'clap') this.burst(dest, t, 'bandpass', 1300, 1300, 0.06, v * 0.5, 1.2);
  };
  // 環境音の1回分
  Engine.prototype.amb = function (d, t, name) {
    var E = this, k;
    switch (name) {
      case 'crunch': E.burst(d, t, 'bandpass', 1800, 1500, 0.05, 0.05, 1); E.burst(d, t + 0.09, 'bandpass', 1600, 1300, 0.06, 0.04, 1); break;
      case 'bells': E.tone(d, t, 0.2, 93, { w: 'pulse12', e: 'bell', v: 0.03, g: 1 }); E.tone(d, t + 0.22, 0.3, 98, { w: 'pulse12', e: 'bell', v: 0.03, g: 1 }); break;
      case 'horn': E.tone(d, t, 1.6, 43, { w: 'pulse50', e: 'soft', v: 0.02, g: 1 }); break;
      case 'bird': E.glide(d, t, 'triangle', 2600, 3400, 0.06, 0.04); E.glide(d, t + 0.09, 'triangle', 3400, 2500, 0.06, 0.04); E.glide(d, t + 0.2, 'triangle', 2800, 3600, 0.07, 0.035); break;
      case 'bee': E.tone(d, t, 1, 47, { w: 'triangle', e: 'soft', v: 0.035, vib: 45, g: 1 }); break;
      case 'drip': E.glide(d, t, 'triangle', 1400, 500, 0.09, 0.05); break;
      case 'gull': E.glide(d, t, 'pulse12', 1500, 2100, 0.25, 0.018); E.glide(d, t + 0.3, 'pulse12', 2100, 1700, 0.2, 0.015); break;
      case 'owl': E.tone(d, t, 0.3, 57, { w: 'triangle', e: 'soft', v: 0.045, g: 1 }); E.tone(d, t + 0.45, 0.5, 53, { w: 'triangle', e: 'soft', v: 0.045, g: 1 }); break;
      case 'bugs': for (k = 0; k < 6; k++) E.tone(d, t + k * 0.05, 0.03, 103, { w: 'pulse12', e: 'pluck', v: 0.012, g: 1 }); break;
      case 'hen': E.glide(d, t, 'pulse25', 500, 900, 0.18, 0.025); E.glide(d, t + 0.2, 'pulse25', 900, 700, 0.1, 0.02); break;
      case 'thump': E.drum(d, t, 'kick', 0.12); break;
      case 'claps': E.drum(d, t, 'clap', 0.12); E.drum(d, t + 0.25, 'clap', 0.12); break;
      case 'crow': E.glide(d, t, 'pulse50', 520, 400, 0.18, 0.02); E.glide(d, t + 0.3, 'pulse50', 480, 360, 0.2, 0.018); break;
      case 'rustle': E.burst(d, t, 'highpass', 3500, 3500, 0.25, 0.02); break;
      case 'crackle': E.burst(d, t, 'highpass', 4500, 4500, 0.02, 0.04); break;
    }
  };

  /* ---------- 1曲を鳴らす係（0.25秒先までを予約していく） ---------- */
  function Player(E, song) {
    var ctx = E.ctx, P = this;
    P.E = E; P.s = song; P.i = 0; P.base = 0; P.on = false; P.ended = false; P.seed = 4242; P.beds = [];
    P.dry = ctx.createGain(); P.dry.gain.value = 0; P.dry.connect(E.bgm);
    if (song.echo) {
      P.wet = ctx.createGain(); P.wet.gain.value = song.echo[2];
      var dl = ctx.createDelay(1), fb = ctx.createGain();
      dl.delayTime.value = song.echo[0]; fb.gain.value = song.echo[1];
      P.wet.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(P.dry);
    }
  }
  Player.prototype.rnd = function () { this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff; return this.seed / 0x7fffffff; };
  Player.prototype.start = function (t, fadeIn) {
    var P = this, ctx = P.E.ctx, a = P.s.amb, g = P.dry.gain;
    P.base = t; P.i = 0; P.on = true;
    g.setValueAtTime(0, t); g.linearRampToValueAtTime(1, t + (fadeIn || 0.3));
    if (a && a.bed) {                                                                    // ずっと鳴るノイズ（風・雨・波）
      var src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), bg = ctx.createGain();
      src.buffer = P.E.noise; src.loop = true; f.type = a.bed[0]; f.frequency.value = a.bed[1]; f.Q.value = a.bed[2]; bg.gain.value = a.bed[3];
      src.connect(f); f.connect(bg); bg.connect(P.dry);
      if (a.bed[4]) {
        var lfo = ctx.createOscillator(), lf = ctx.createGain(), lgn = ctx.createGain();
        lfo.frequency.value = a.bed[4]; lf.gain.value = a.bed[1] * 0.4; lgn.gain.value = a.bed[3] * 0.5;
        lfo.connect(lf); lf.connect(f.frequency); lfo.connect(lgn); lgn.connect(bg.gain); lfo.start(t); P.beds.push(lfo);
      }
      src.start(t); P.beds.push(src);
    }
    P.next = ((a && a.shots) || []).map(function (s) { return t + s[1] * (0.4 + 0.6 * P.rnd()); });
  };
  Player.prototype.pump = function (until) {
    var P = this, s = P.s, ev = s.ev, E = P.E, e, t;
    while (P.on) {
      if (P.i >= ev.length) {
        if (s.once) { if (P.base + s.len * s.spt < until) { P.on = false; P.ended = true; } break; }
        P.base += (s.len - s.loopFrom) * s.spt; P.i = s.first;                           // 切れ目なく頭（ボス戦は3小節目）へ
        if (P.i >= ev.length) break;
        continue;
      }
      e = ev[P.i]; t = P.base + e.t * s.spt;
      if (t >= until) break;
      if (e.k === 'mel' || e.k === 'acc' || e.k === 'bass') E.tone(P, t, e.d * s.spt, e.n, e); else E.drum(P, t, e.k, e.v);
      P.i++;
    }
    if (P.on && s.amb && s.amb.shots) s.amb.shots.forEach(function (sh, k) {
      while (P.next[k] < until) { E.amb(P, P.next[k], sh[0]); P.next[k] += sh[1] + (sh[2] - sh[1]) * P.rnd(); }
    });
  };
  Player.prototype.stop = function (t, fade) {
    var P = this, g = P.dry.gain;
    P.on = false;
    try { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade); } catch (e) {}
    P.beds.forEach(function (b) { try { b.stop(t + fade + 0.05); } catch (e) {} });
    setTimeout(function () { try { P.dry.disconnect(); } catch (e) {} }, (fade + 1.5) * 1000);
  };

  /* ---------- 効果音（名前は演出の章とそろえる。知らない名前は鳴らさない） ---------- */
  function seq(E, d, t, str, bpm, o, tr) {
    var P = parse(str), spt = 60 / bpm / 48;
    P.notes.forEach(function (nt) { nt.p.forEach(function (n) { E.tone(d, t + nt.t * spt, nt.d * spt, n + (tr || 0), o); }); });
    return P.len * spt;
  }
  function three(E, d, t, bpm, a, b, c, vol) {      // 3声のジングル
    seq(E, d, t, b, bpm, { w: 'pulse12', e: 'pluck', v: vol * 0.6 });
    seq(E, d, t, c, bpm, { w: 'bass', e: 'bass', v: vol * 1.2 });
    return seq(E, d, t, a, bpm, { w: 'pulse25', e: 'pluck', v: vol });
  }
  var SE = {
    se_coin: function (E, d, t, o) { return seq(E, d, t, 'E6:32 A6:32 E7:8', 220, { w: 'pulse25', e: 'pluck', v: 0.22 }, o.tr); },
    se_levelup: function (E, d, t) { return three(E, d, t, 190, 'D5:16 F#5 A5 D6 R A5 D6 F#6 E6:8 F#6:4.', 'A4:16 D5 F#5 A5 R F#5 A5 D6 C#6:8 D6:4.', 'D3:8 R A2 R E3 D3:4.', 0.24); },
    se_defeat: function (E, d, t) {
      E.burst(d, t, 'lowpass', 4000, 200, 0.5, 0.3); E.glide(d, t, 'pulse25', 800, 100, 0.35, 0.2);
      return 0.45 + seq(E, d, t + 0.45, 'G5:16 C6 E6 G6:8', 200, { w: 'pulse25', e: 'pluck', v: 0.24 });
    },
    se_chest_open: function (E, d, t) {
      E.glide(d, t, 'pulse50', 120, 600, 0.3, 0.12); E.burst(d, t, 'highpass', 3000, 3000, 0.3, 0.08);
      seq(E, d, t + 0.3, 'C7:32 E7 G7 C8 E8:8', 240, { w: 'pulse12', e: 'pluck', v: 0.08 });
      return 0.3 + seq(E, d, t + 0.3, 'C6:32 E6 G6 C7 E7:8', 240, { w: 'pulse25', e: 'pluck', v: 0.25 });
    },
    se_title: function (E, d, t) {
      seq(E, d, t + 0.12, 'C6:32 E6 G6 C7 E7 G7:16', 240, { w: 'triangle', e: 'pluck', v: 0.09 });
      return 0.12 + seq(E, d, t, 'C6:32 E6 G6 C7 E7 G7:16', 240, { w: 'pulse12', e: 'pluck', v: 0.18 });
    },
    se_hit: function (E, d, t) { E.burst(d, t, 'lowpass', 3000, 300, 0.18, 0.3); E.glide(d, t, 'pulse50', 400, 90, 0.12, 0.18); return 0.2; },
    se_boss: function (E, d, t) { E.glide(d, t, 'pulse25', 220, 110, 0.4, 0.22); E.glide(d, t + 0.2, 'pulse25', 155, 78, 0.4, 0.2); E.burst(d, t, 'lowpass', 400, 400, 0.5, 0.25); return 0.6; },
    se_town: function (E, d, t) {
      seq(E, d, t + 0.1, 'E6:8 C6:8 G6:4', 140, { w: 'pulse12', e: 'bell', v: 0.08, g: 1 });
      return seq(E, d, t, 'E6:8 C6:8 G6:4', 140, { w: 'triangle', e: 'bell', v: 0.22, g: 1 });
    },
    se_page: function (E, d, t) { E.burst(d, t, 'bandpass', 2000, 4000, 0.12, 0.14, 1.2); return seq(E, d, t + 0.03, 'A5:16 E6:8', 200, { w: 'triangle', e: 'pluck', v: 0.16 }) + 0.03; },
    se_potion: function (E, d, t) {
      [[400, 900], [500, 1100], [650, 1400]].forEach(function (f, i) { E.glide(d, t + i * 0.08, 'triangle', f[0], f[1], 0.07, 0.2); });
      return 0.26 + seq(E, d, t + 0.26, 'E6:32 G#6 B6:16', 200, { w: 'pulse12', e: 'pluck', v: 0.16 });
    },
    se_evolve: function (E, d, t) {
      E.tone(d, t, 0.6, 60, { w: 'triangle', e: 'soft', v: 0.12, g: 1 });
      return seq(E, d, t, 'C5:32 E5 G5 C6 E6 G6 C7 E7 G7:8', 200, { w: 'pulse12', e: 'pluck', v: 0.18 });
    },
    se_chest_shake: function (E, d, t) {
      [0, 0.08, 0.19, 0.26].forEach(function (x) { E.burst(d, t + x, 'bandpass', 900, 900, 0.04, 0.25, 3); });
      E.glide(d, t + 0.26, 'triangle', 110, 90, 0.08, 0.2); return 0.35;
    },
    se_bar: function (E, d, t, o) {
      var dur = Math.max(0.1, Math.min(1, o.dur || 1)), k;
      E.glide(d, t, 'triangle', 300, 1200, dur, 0.1);
      for (k = 0; k * 0.05 < dur; k++) E.tone(d, t + k * 0.05, 0.015, 96, { w: 'pulse12', e: 'pluck', v: 0.03, g: 1 });
      return dur;
    },
    se_step: function (E, d, t) { E.burst(d, t, 'lowpass', 800, 800, 0.04, 0.12); E.glide(d, t, 'triangle', 200, 120, 0.04, 0.1); return 0.04; },
    se_open: function (E, d, t) { return seq(E, d, t, 'G5:16 D6:16 G6:8', 180, { w: 'pulse12', e: 'soft', v: 0.15 }); },
    se_tap: function (E, d, t) { E.glide(d, t, 'pulse25', 880, 1320, 0.05, 0.15); return 0.05; },
    jg_clear: function (E, d, t) {
      E.burst(d, t, 'highpass', 5000, 5000, 0.6, 0.12);
      return three(E, d, t, 150, 'G4:8 C5:8 G5:4. F5:8 E5:8 F5:8 A5:4 G5:2.', 'E4:8 G4:8 E5:4. D5:8 C5:8 D5:8 F5:4 E5:2.', 'C3:4. R:8 C3:4 F2:8 G2:8 A2:4 G2:4 C3:4 R:4', 0.24);
    },
    jg_join: function (E, d, t) { return three(E, d, t, 160, 'G4:8 C5:8 E5:8 G5:4 E5:8 G5:8 B5:8 C6:2.', 'E4:8 G4:8 C5:8 E5:4 C5:8 E5:8 F5:8 E5:2.', 'C3:4. C3:8 C3:4 G2:4 C3:2.', 0.22); },
    se_back: function (E, d, t) { E.glide(d, t, 'pulse25', 1100, 660, 0.06, 0.12); return 0.06; },
    se_save: function (E, d, t) { return seq(E, d, t, 'C6:32 G6:16', 200, { w: 'pulse25', e: 'pluck', v: 0.15 }); },
    se_warn: function (E, d, t) { return seq(E, d, t, 'E4:16 R:32 E4:16', 200, { w: 'pulse50', e: 'pluck', v: 0.08 }); },
    se_pet: function (E, d, t) { E.glide(d, t, 'pulse25', 900, 1600, 0.06, 0.12); E.glide(d, t + 0.06, 'pulse25', 1600, 1200, 0.06, 0.12); return 0.12; }
  };
  var DUCK = { se_levelup: 1, jg_clear: 1, jg_join: 1 };
  SND.seNames = function () { return Object.keys(SE); };

  /* ---------- 本番: スイッチ・音量・最初のタップ・画面が隠れた時 ---------- */
  var AC = root.AudioContext || root.webkitAudioContext, E = null, dead = !AC, blocked = false, timer = null, checkT = null;
  var on = { bgm: false, se: false }, vol = { bgm: 6, se: 8 }, want = null, cur = null, lastSe = {}, coinN = 0, subs = [];
  try { var sv = JSON.parse(root.localStorage.getItem('tomori-vol') || 'null'); if (sv) ['bgm', 'se'].forEach(function (k) { if (sv[k] >= 0 && sv[k] <= 10) vol[k] = +sv[k]; }); } catch (e0) {}
  function curve(x) { return (x / 10) * (x / 10); }                                      // 耳の感じに合わせて2乗（5 → 0.25倍）
  function notify() { subs.forEach(function (f) { try { f(); } catch (e) {} }); }
  function applyVol() {
    if (!E) return;
    var t = E.ctx.currentTime;
    E.bgm.gain.setTargetAtTime(on.bgm ? curve(vol.bgm) : 0, t, 0.02);
    E.se.gain.setTargetAtTime(on.se ? curve(vol.se) : 0, t, 0.02);
  }
  // 音の準備。必ずタップの処理の中から呼ぶ（スマホの決まり）。鳴らせない時は静かにあきらめる
  function ensure() {
    if (dead) return null;
    if (!E) {
      try { E = new Engine(new AC()); } catch (e) { dead = true; E = null; notify(); return null; }
      E.bgm.gain.value = on.bgm ? curve(vol.bgm) : 0; E.se.gain.value = on.se ? curve(vol.se) : 0;
      timer = setInterval(tick, 25);
    }
    var ctx = E.ctx;
    if (ctx.state !== 'running' && ctx.resume && !(doc && doc.hidden)) {
      try { var p = ctx.resume(); if (p && p.then) p.then(function () { if (blocked) { blocked = false; notify(); } sync(); }, function () {}); } catch (e2) {}
    }
    if (!checkT) checkT = setTimeout(function () {
      checkT = null;
      if (doc && doc.hidden) return;
      var b = !E || E.ctx.state !== 'running';
      if (b !== blocked) { blocked = b; notify(); }
    }, 1500);
    return E;
  }
  function tick() {
    if (!E || E.ctx.state !== 'running' || !cur) return;
    cur.pump(E.ctx.currentTime + 0.25);
    if (cur.ended) { var f = cur.onEnd; cur = null; want = null; if (f) f(); }
  }
  function sync() {
    if (!E) return;
    var t = E.ctx.currentTime, w = on.bgm ? want : null;
    if (cur && (!w || cur.s.key !== w.key)) { cur.stop(t, w ? w.fadeOut || 0.5 : 0.3); cur = null; }   // 前の曲を小さくしながら
    if (w && !cur) {
      var song = build(w.id, w);
      if (song.errs.length) { if (root.console) root.console.warn('楽譜が合わない', w.id, song.errs); return; }
      cur = new Player(E, song); cur.onEnd = w.onEnd; cur.start(t + 0.06, w.fadeIn || 0.3);              // 次の曲を大きく
    }
  }
  // 流したい曲を伝える。同じ曲ならそのまま続ける。id が無ければ止める。o: {clear, night, fadeOut, fadeIn, onEnd}
  SND.play = function (id, o) {
    o = o || {};
    if (id && !DEF[id]) id = null;
    var key = id ? id + (o.clear ? '+c' : '') + (o.night ? '+n' : '') : null;
    if ((want ? want.key : null) === key) return;
    want = id ? { id: id, clear: !!o.clear, night: !!o.night, key: key, fadeOut: o.fadeOut, fadeIn: o.fadeIn, onEnd: o.onEnd } : null;
    sync();
  };
  // 効果音。準備ができる前に呼ばれた分は鳴らさない（後からまとめて鳴らさない）
  SND.se = function (id, o) {
    if (!on.se || !E || E.ctx.state !== 'running' || !SE[id]) return false;
    var now = E.ctx.currentTime, dur;
    o = o || {};
    if (lastSe[id] != null && now - lastSe[id] < 0.05) return false;                     // 同じ音は50ミリ秒以内に重ねない
    if (id === 'se_coin') { if (coinN >= 8) return false; o.tr = [0, 2, 4, 5, 7, 9, 11, 12][coinN++]; }
    lastSe[id] = now;
    E.live = E.live.filter(function (x) { return x.end > now; });
    E.tracking = true;
    try { dur = SE[id](E, E.se, now + 0.01, o); } catch (e) { dur = 0; }
    E.tracking = false;
    if (DUCK[id] && dur) {                                                               // ジングルの間はBGMを25%に、終わったら0.5秒で戻す
      E.duck.gain.cancelScheduledValues(now); E.duck.gain.setTargetAtTime(0.25, now, 0.03); E.duck.gain.setTargetAtTime(1, now + dur, 0.17);
    }
    return true;
  };
  SND.fxBegin = function () { coinN = 0; };
  // 演出を飛ばした時: その演出の残りの音を止める
  SND.fxCancel = function () {
    if (!E) return;
    var now = E.ctx.currentTime;
    E.live.forEach(function (x) { if (x.end > now) { try { x.n.stop(now + 0.02); } catch (e) {} } });
    E.live = []; coinN = 0;
    E.duck.gain.cancelScheduledValues(now); E.duck.gain.setTargetAtTime(1, now, 0.1);
  };
  // 前に開いた時の好みを入れておく（鳴り始めるのは最初のタップから）
  SND.want = function (bgm, se) { on.bgm = !!bgm; on.se = !!se; applyVol(); sync(); };
  // 歯車のスイッチ（タップの中から呼ぶ）
  SND.set = function (kind, value) {
    on[kind] = !!value;
    if (value) ensure();
    applyVol(); sync();
    if (kind === 'se' && value) setTimeout(function () { SND.se('se_save'); }, 60);
  };
  SND.vol = function (kind, v) {
    if (v != null) { vol[kind] = Math.max(0, Math.min(10, Math.round(+v) || 0)); try { root.localStorage.setItem('tomori-vol', JSON.stringify(vol)); } catch (e) {} applyVol(); }
    return vol[kind];
  };
  SND.unlock = function () { if (on.bgm || on.se) { ensure(); sync(); } };
  SND.state = function () {
    return { bgm: on.bgm, se: on.se, ready: !!E, running: !!(E && E.ctx.state === 'running'), blocked: dead || blocked, song: cur ? cur.s.key : null, want: want ? want.key : null, vol: { bgm: vol.bgm, se: vol.se } };
  };
  SND.onChange = function (f) { subs.push(f); };
  if (doc) {
    ['pointerdown', 'touchend', 'keydown'].forEach(function (n) { doc.addEventListener(n, SND.unlock, true); });   // 開いて最初のタップで鳴り始める
    doc.addEventListener('visibilitychange', function () {                               // 画面が隠れたら止め、戻ったら続きから
      if (!E) return;
      try { if (doc.hidden) E.ctx.suspend(); else if (on.bgm || on.se) E.ctx.resume(); } catch (e) {}
    });
  }

  /* ---------- 確かめ用: 音を出さずに録って、大きさを測る ---------- */
  function measure(buf) {
    var d = buf.getChannelData(0), peak = 0, sum = 0, i;
    for (i = 0; i < d.length; i++) { var a = Math.abs(d[i]); if (a > peak) peak = a; sum += a * a; }
    return { peak: peak, rms: Math.sqrt(sum / d.length), sec: buf.duration };
  }
  function offline(sec) { var OC = root.OfflineAudioContext || root.webkitOfflineAudioContext; return new Engine(new OC(1, Math.ceil(sec * 22050), 22050)); }
  SND.render = function (id, sec, o) {
    var song = build(id, o || {});
    if (song.errs.length) return Promise.reject(new Error(song.errs.join(' / ')));
    var En = offline(sec), p = new Player(En, song);
    p.start(0, 0.01); p.pump(sec);
    return En.ctx.startRendering().then(measure);
  };
  SND.renderSe = function (id) {
    if (!SE[id]) return Promise.reject(new Error('無い ' + id));
    var En = offline(4);
    SE[id](En, En.se, 0.01, {});
    return En.ctx.startRendering().then(measure);
  };

  root.SND = SND;
  if (typeof module !== 'undefined' && module.exports) module.exports = SND;
})(typeof window !== 'undefined' ? window : globalThis);
