/* 絵の置き場所（主人公とペット）。絵そのものは spr-hero.js・spr-pet.js、決まりは parts/hero */
(function () {
  'use strict';
  var A = window.A, S = window.S, PX = window.PX;
  if (!PX) return;
  var PET_ID = ['koron', 'pico', 'picol', 'picolas', 'picolard'];
  var VOICE = ['コトッ…', 'ピィ！', 'ピコ！', 'クルル♪', 'グルルゥ♪'];           // タップした時の声
  var MARK = [null, 'mark_heart', 'mark_heart', 'mark_note', 'mark_spark'];        // 上に出す小さな印（たまごは無し）
  function has(id) { return !!PX.get(id); }
  A.petVoice = function (i) { return VOICE[i] || ''; };
  A.heroSpr = function (job) { var id = 'hero_' + L.JOBS[job].id; return has(id) ? id : null; };
  // たまごは、累計45時間を過ぎたら細いひびが入る（もうすぐ生まれる合図）
  A.petSpr = function (stage, xpMin) {
    var id = 'pet_' + PET_ID[stage];
    if (stage === 0 && xpMin >= 45 * 60 && has('pet_koron_crack')) id = 'pet_koron_crack';
    return has(id) ? id : null;
  };

  /* ---------- ぼうけんの書のパーティ（前の列＝冒険者とペットを2倍） ---------- */
  A.on('party', function (n) {
    var hero = A.heroSpr(n.job), pet = A.petSpr(n.pet, n.xpMin), job = L.JOBS[n.job], p = L.PETS[n.pet];
    if (!hero && !pet) return '';
    return '<div class="party">' + (A.fire('pals', n) || '') + '<div class="front">' +
      (hero ? '<button class="pc" data-act="hero" aria-label="冒険者（' + job.name + '）">' + PX.tag(hero, { k: 2, anim: 'idle', cls: 'body' }) + '</button>' : '') +
      (pet ? '<button class="pc" data-act="pet" aria-label="' + p.form + '「' + p.name + '」">' + PX.tag(pet, { k: 2, anim: 'idle', cls: 'body' }) + '</button>' : '') +
      '</div></div>';
  });

  /* ---------- ペットをタップ: 1回目はその場で反応と声、もう1回でシート ---------- */
  var tapAt = 0, busy = false;
  function petTap(b) {
    var n = A.numbers(), now = Date.now(), cv = b.querySelector('canvas.body');
    if (now - tapAt < 2500 && b.querySelector('.say')) { tapAt = 0; S.sheet = { v: 'pal', who: 'pet' }; A.renderAll(); return; }
    if (busy) return;                                                                // 連打は重ねない
    tapAt = now; busy = true;
    if (A.onPetTap) A.onPetTap();
    var old = b.querySelectorAll('.say, .pmark'), i;
    for (i = 0; i < old.length; i++) old[i].remove();
    var say = document.createElement('span'); say.className = 'say'; say.textContent = VOICE[n.pet]; b.appendChild(say);
    if (MARK[n.pet] && PX.get(MARK[n.pet])) b.insertAdjacentHTML('beforeend', PX.tag(MARK[n.pet], { k: 2, cls: 'pmark' }));
    if (A.se) A.se('pet');
    var end = function () { busy = false; };
    if (A.still()) setTimeout(end, 1000);                                            // 動きを減らす: 動かさず、印だけ1秒
    else if (cv) PX.play(cv, 'react', 2, end); else end();
    setTimeout(function () { var m = b.querySelector('.pmark'); if (m) m.remove(); }, 1000);
    setTimeout(function () { if (say.parentNode) say.remove(); }, 2500);
  }

  /* ---------- ペットのシート（絵・名前・今の姿・次の進化まで） ---------- */
  A.on('sheet', function (sh) {
    if (sh.v !== 'pal' || sh.who !== 'pet') return '';
    var n = A.numbers(), p = L.PETS[n.pet], next = L.PETS[n.pet + 1], id = A.petSpr(n.pet, n.xpMin);
    var h = '<h2 class="c-gold">' + p.name + '（' + p.form + '）</h2><div class="palbox">' + (id ? PX.tag(id, { k: n.pet === 4 ? 1 : 2, anim: 'idle' }) : '') + '</div>';
    h += '<p>灯竜の子。いっしょに歩いた時間で育つで</p>';
    if (next) h += '<p class="sub">' + next.name + 'まで あと' + L.fmtHM(Math.max(0, next.h * 60 - n.xpMin)) + '</p>';
    else h += '<p class="sub">いちばん大きな姿になったで</p>';
    return h + '<div class="btns one"><button class="btn ghost" data-act="sheetclose">とじる</button></div>';
  });

  A.on('act', function (act, b) {
    if (act === 'pet') { petTap(b); return true; }
    if (act === 'hero') { if (A.openCard) A.openCard(); return true; }
    return false;
  });
})();
