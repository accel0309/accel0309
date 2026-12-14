/* 音。ブラウザの音の機能でその場で作る（音のファイルは使わない）。最初はオフ。
   段階0では「鳴るかどうか」を確かめるための短い音だけ。曲は後の段階で入れ替える */
(function (root) {
  'use strict';
  var AC = root.AudioContext || root.webkitAudioContext;
  var ctx = null, master = null, timer = null, step = 0, nextT = 0, dead = !AC;
  var on = { sfx: false, bgm: false };
  var SND = {};

  function ensure() {
    if (dead) return null;
    if (!ctx) {
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
      } catch (e) { dead = true; return null; }
    }
    if (ctx.state === 'suspended' && ctx.resume) {
      try { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    }
    return ctx;
  }
  function tone(freq, t0, dur, type, vol) {
    if (!freq || !ctx) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol || 0.1, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function hz(n) { return 440 * Math.pow(2, (n - 69) / 12); }     // 音の番号 → 高さ

  // 効果音（確かめ用）
  var SFX = {
    tap: [[76, 0, 0.05]],
    ok: [[72, 0, 0.08], [76, 0.08, 0.08], [79, 0.16, 0.2]]
  };
  SND.sfx = function (name) {
    if (!on.sfx || !ensure()) return false;
    var t = ctx.currentTime + 0.01;
    (SFX[name] || SFX.tap).forEach(function (n) { tone(hz(n[0]), t + n[1], n[2], 'square', 0.09); });
    return true;
  };

  // 確かめ用の短いくり返し（8拍）。メロディと低い音の2本
  var MEL = [62, 0, 65, 69, 67, 0, 65, 62, 60, 0, 62, 65, 64, 0, 60, 57];
  var BAS = [38, 0, 0, 0, 43, 0, 0, 0, 36, 0, 0, 0, 33, 0, 0, 0];
  var BEAT = 0.2;
  function schedule() {
    if (!ctx || !on.bgm) return;
    while (nextT < ctx.currentTime + 0.4) {
      var i = step % MEL.length;
      if (MEL[i]) tone(hz(MEL[i]), nextT, BEAT * 0.9, 'square', 0.045);
      if (BAS[i]) tone(hz(BAS[i]), nextT, BEAT * 3.2, 'triangle', 0.09);
      nextT += BEAT; step++;
    }
  }
  function startBgm() {
    if (timer || !ensure()) return;
    nextT = ctx.currentTime + 0.06;
    schedule();
    timer = setInterval(schedule, 120);
  }
  function stopBgm() { if (timer) { clearInterval(timer); timer = null; } }

  SND.available = function () { return !dead; };
  SND.state = function () { return { sfx: on.sfx, bgm: on.bgm, running: !!(ctx && ctx.state === 'running') }; };
  // タップの中から呼ぶ（音はタップの中でしか鳴らし始められない）
  SND.set = function (kind, value) {
    on[kind] = !!value;
    if (kind === 'bgm') { if (on.bgm) startBgm(); else stopBgm(); }
    if (kind === 'sfx' && on.sfx) SND.sfx('ok');
  };
  // 前に開いたときの好みを入れておく。鳴り始めるのは最初のタップから
  SND.want = function (sfx, bgm) { on.sfx = !!sfx; on.bgm = !!bgm; };
  SND.unlock = function () { if ((on.sfx || on.bgm) && ensure() && on.bgm) startBgm(); };

  // 画面が隠れたら止め、戻ったら続き
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', function () {
      if (!ctx) return;
      if (document.hidden) { stopBgm(); try { ctx.suspend(); } catch (e) {} }
      else if (on.bgm || on.sfx) { ensure(); if (on.bgm) startBgm(); }
    });
  }
  root.SND = SND;
})(window);
