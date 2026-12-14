/* 音（ブラウザの音の機能で作るオリジナルのピコピコ音）。最初はオフ */
(function (root) {
  'use strict';
  var AC = root.AudioContext || root.webkitAudioContext;
  var ok = !!AC, ctx = null, master = null, timer = null, step = 0, nextT = 0;
  var on = { bgm: false, sfx: false };

  function ensure() {
    if (!ok) return null;
    if (!ctx) {
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.55;
        master.connect(ctx.destination);
      } catch (e) { ok = false; return null; }
    }
    if (ctx.state === 'suspended' && ctx.resume) { try { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
    return ctx;
  }
  function tone(freq, t0, dur, type, vol) {
    if (!freq) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol || 0.1, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  var N = { A2: 110, C3: 130.81, E2: 82.41, F2: 87.31, G2: 98, E4: 329.63, G4: 392, A4: 440, C5: 523.25, D5: 587.33,
    E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5 };
  var SFX = {
    coin: [[988, 0, 0.07], [1319, 0.07, 0.22]],
    level: [[N.C5, 0, 0.1], [N.E5, 0.1, 0.1], [N.G5, 0.2, 0.1], [N.C6, 0.3, 0.3]],
    defeat: [[330, 0, 0.09], [262, 0.09, 0.09], [196, 0.18, 0.09], [131, 0.27, 0.25]],
    chest: [[N.E5, 0, 0.08], [N.G5, 0.08, 0.08], [N.A5, 0.16, 0.08], [N.C6, 0.24, 0.08], [N.E6, 0.32, 0.4]],
    title: [[N.G4, 0, 0.12], [N.C5, 0.12, 0.12], [N.E5, 0.24, 0.12], [N.G5, 0.36, 0.35]],
    tap: [[660, 0, 0.05]]
  };
  function sfx(name) {
    if (!on.sfx || !ensure()) return;
    var t = ctx.currentTime + 0.01;
    (SFX[name] || SFX.tap).forEach(function (n) { tone(n[0], t + n[1], n[2], 'square', 0.09); });
  }
  // BGM: イ短調の5音だけで作った短いくり返し
  var LEAD = [N.A4, 0, N.C5, 0, N.E5, N.D5, N.C5, 0, N.A4, 0, N.G4, 0, N.E4, 0, N.G4, 0,
    N.A4, 0, N.C5, 0, N.D5, N.E5, N.G5, 0, N.E5, 0, N.D5, N.C5, N.A4, 0, 0, 0];
  var BASS = [N.A2, N.A2, N.F2, N.F2, N.C3, N.C3, N.G2, N.E2];
  var STEP = 0.3;
  function tick() {
    if (!ctx) return;
    while (nextT < ctx.currentTime + 0.5) {
      var i = step % LEAD.length;
      tone(LEAD[i], nextT, STEP * 0.9, 'square', 0.035);
      if (i % 4 === 0) tone(BASS[(i / 4) % BASS.length], nextT, STEP * 3.2, 'triangle', 0.07);
      nextT += STEP; step++;
    }
  }
  function bgmStart() {
    if (!ensure() || timer) return;
    nextT = ctx.currentTime + 0.1; step = 0;
    timer = setInterval(tick, 150);
    tick();
  }
  function bgmStop() { if (timer) { clearInterval(timer); timer = null; } }
  function set(kind, v) {
    on[kind] = !!v;
    if (kind === 'bgm') { if (v) bgmStart(); else bgmStop(); }
    if (kind === 'sfx' && v) sfx('coin');
  }
  // 最初のタップで音を出せるようにする（設定がオンのときだけ）
  function unlock() { if (on.bgm) bgmStart(); else if (on.sfx) ensure(); }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) bgmStop(); else if (on.bgm && ctx) bgmStart();
  });
  root.AU = { ok: function () { return ok; }, sfx: sfx, set: set, unlock: unlock, want: function (b, s) { on.bgm = !!b; on.sfx = !!s; } };
})(window);
