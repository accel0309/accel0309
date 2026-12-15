/* 世界のデータ（国の並び・その月の国と地図）を作って db に置く。作り方の計算は world.js、画面は app-map.js。
   一度作った月は作り直さない（保存した物を読むだけ）。読み込みが済むまでは何も書かない */
(function () {
  'use strict';
  var A = window.A, S = window.S, WG = window.WG, BOSS = window.BOSS || {};
  if (!WG) return;
  var D = S.data = { countries: null, by: {}, state: 'idle', loading: null };

  /* ---------- データ（相対パスで読み込む。中身はコードに書かない） ---------- */
  A.getJson = function (name) { return fetch('data/' + name + '.json').then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); }); };
  A.loadCountries = function () {
    if (D.countries) return Promise.resolve(true);
    if (D.loading) return D.loading;
    D.state = 'loading';
    return (D.loading = A.getJson('countries').then(function (j) {
      D.countries = j.countries; D.by = {}; j.countries.forEach(function (c) { D.by[c.id] = c; });
      D.state = 'ok'; D.loading = null; return true;
    }, function () { D.state = 'error'; D.loading = null; return false; }));
  };

  /* ---------- 何か月目・何周目 ---------- */
  A.monthNo = function (ym) { return L.monthDiff(A.started(), ym) + 1; };            // 1〜（使い始めた月が1か月目）
  A.lapOf = function (ym) { return Math.floor((A.monthNo(ym) - 1) / 12) + 1; };
  A.slotOf = function (ym) { return (A.monthNo(ym) - 1) % 12; };                      // 0〜11（11＝竜の国）
  A.lapStart = function (lap) { return L.addMonths(A.started(), (lap - 1) * 12); };
  A.bossPts = function (ym) { return L.bossPoints(L.bossHp(A.targetOf(ym), S.settings.bossRatio)); };

  function makeLoop(lap) {
    var fixed = S.settings.countryOrder === 'fixed';
    S.loop[lap] = { v: 1, lap: lap, startedMonth: A.started(), mode: fixed ? 'fixed' : 'random', order: WG.order(D.countries, lap, A.started(), fixed, []), worldMap: null };
    A.save(ST.key.loop(lap));
    return S.loop[lap];
  }
  function makeMonth(ym) {
    var no = A.monthNo(ym), lap = A.lapOf(ym), slot = A.slotOf(ym), loop = S.loop[lap] || makeLoop(lap), id = loop.order[slot], cd = D.by[id];
    var weeks = L.weeks(ym), pk = WG.pick(cd, lap, ym, weeks.length, lap === 1 && slot === 0), target = A.targetOf(ym);
    var towns = pk.towns.map(function (i) { return cd.towns[i]; }), lms = pk.landmarks.map(function (i) { return cd.landmarks[i]; });
    var map = WG.monthMap({ lap: lap, ym: ym, country: cd, targetHours: target, weeks: weeks, bossPoints: A.bossPts(ym), towns: towns.map(function (t) { return t.name; }), capital: pk.capital, landmarks: lms });
    var used = {}; map.landmarks.forEach(function (l) { used[l.name] = 1; });
    var bosses = []; for (var i = 1; i <= 6; i++) bosses.push({ id: id + '_' + i, name: (BOSS[id + '_' + i] || {}).name || (i + '体目のボス') });
    S.world[ym] = {
      v: 1, ym: ym, lap: lap, no: no, countryId: id, name: pk.name, capital: pk.capital, ruler: cd.rulers[0], trouble: cd.troubles[0],
      colors: { main: cd.colors.main[0], sub: cd.colors.sub[0], accent: cd.colors.accent[0], dark: cd.colors.dark[0], light: cd.colors.light[0], shard: cd.shard.color[0] },
      towns: towns.map(function (t) { return { name: t.name, specialty: t.specialty, resident: t.resident, legend: t.legend }; }),
      landmarks: lms.filter(function (l) { return used[l.name]; }).map(function (l) { return { name: l.name, kind: l.kind, note: l.note }; }),
      bosses: bosses, bossNames: {}, map: map, createdAt: L.wallToIso(S.now)
    };
    A.save(ST.key.world(ym));
    return S.world[ym];
  }

  /* ---------- 無い月を作る（使い始めた月〜今月）。作っている間は S.worldBusy ---------- */
  var busy = null;
  A.ensureWorld = function () {
    if (S.ro || S.boot !== 'ready' || !S.progress || !S.profile) return Promise.resolve(false);
    if (busy) return busy;
    var cur = A.curYm(), need = [];
    for (var ym = A.started(); ym <= cur; ym = L.addMonths(ym, 1)) if (!S.world[ym]) need.push(ym);
    var lapNow = A.lapOf(cur), noWorld = !S.loop[lapNow] || !S.loop[lapNow].worldMap;
    if (!need.length && !noWorld) return Promise.resolve(false);
    S.worldBusy = true;
    busy = A.loadCountries().then(function (ok) {
      if (!ok) return false;
      return need.reduce(function (p, ym) {
        return p.then(function () { return new Promise(function (done) { setTimeout(function () { try { if (!S.ro && !S.world[ym]) makeMonth(ym); } catch (e) { S.worldErr = true; if (window.console) console.error('world', e); } done(); }, 0); }); });
      }, Promise.resolve()).then(function () {
        return new Promise(function (done) { setTimeout(function () {             // その周のワールドマップ（まだ無い時・国の順番を変えた時）
          try { var lp = S.loop[lapNow]; if (!S.ro && lp && !lp.worldMap) { lp.worldMap = WG.worldMap({ lap: lapNow, startYm: A.started(), order: lp.order, by: D.by }); A.save(ST.key.loop(lapNow)); } } catch (e) { S.worldErr = true; if (window.console) console.error('worldmap', e); }
          done(true);
        }, 0); });
      });
    }).then(function (made) {
      busy = null; S.worldBusy = false;
      if (made) { if (A.onWorld) A.onWorld(need); A.settle(); A.renderAll(); }
      else if (D.state === 'error') A.renderAll();
      return made;
    });
    return busy;
  };
  A.on('after', function () {
    var lp = S.loop[S.boot === 'ready' && S.profile ? A.lapOf(A.curYm()) : 0];
    if (S.boot === 'ready' && !S.ro && S.profile && !busy && D.state !== 'error' && !S.worldErr && (!S.world[A.curYm()] || !lp || !lp.worldMap)) A.ensureWorld();
    else if (S.boot === 'ready' && !D.countries && !D.loading && D.state !== 'error') A.loadCountries().then(function (ok) { if (ok) A.renderAll(); });
  });
  A.retryWorld = function () { D.state = 'idle'; S.worldErr = false; A.renderAll(); };

  /* ---------- 目標やHPの割合を変えた時: 今月のボスの地点と街の時間だけ配り直す（地形・道・街の場所はそのまま） ---------- */
  A.refitWorld = function (ym) {
    var w = S.world[ym];
    if (!w || !w.map || S.ro) return;
    var target = A.targetOf(ym), pts = A.bossPts(ym), before = JSON.stringify([w.map.targetHours, w.map.bosses]);
    w.map.targetHours = target;
    w.map.bosses = WG.placeBosses(w.map, pts);
    WG.townHours(target, w.map.towns.length).forEach(function (h, i) { w.map.towns[i].hours = h; });
    if (JSON.stringify([w.map.targetHours, w.map.bosses]) !== before) A.save(ST.key.world(ym));
  };
  /* ---------- 「国の順番」を変えた時: まだ作っていない月だけ、その周でまだ出ていない国から並べ直す ---------- */
  A.reorder = function () {
    if (S.ro || !D.countries) return;
    var lap = A.lapOf(A.curYm()), loop = S.loop[lap], fixed = S.settings.countryOrder === 'fixed';
    if (!loop || loop.mode === (fixed ? 'fixed' : 'random')) return;
    var done = [], ym = A.lapStart(lap);
    for (var k = 0; k < 11; k++, ym = L.addMonths(ym, 1)) { if (S.world[ym]) done.push(S.world[ym].countryId); else break; }
    loop.order = WG.order(D.countries, lap, A.started(), fixed, done); loop.mode = fixed ? 'fixed' : 'random'; loop.worldMap = null;
    A.save(ST.key.loop(lap));
  };
  var setSetting = A.setSetting;
  A.setSetting = function (k, v) {
    setSetting(k, v);
    if (k === 'targetHours' || k === 'bossRatio') A.refitWorld(A.curYm());
    if (k === 'countryOrder') A.reorder();
  };

  /* ---------- ボスの名前（その月だけ変えられる。2周目は頭に「宵の」） ---------- */
  A.bossId = function (ym, i) { var w = S.world[ym]; return w && w.bosses[i] ? w.bosses[i].id : null; };
  A.bossBaseName = function (ym, i) { var w = S.world[ym]; if (!w || !w.bosses[i]) return (i + 1) + '体目のボス'; return (w.lap >= 2 ? '宵の' : '') + w.bosses[i].name; };
  A.bossName = function (ym, i) { var w = S.world[ym], own = w && w.bossNames && w.bossNames[i]; return own || A.bossBaseName(ym, i); };
  A.bossNamesHtml = function (ym) {
    var w = S.world[ym];
    if (!w) return '';
    var h = '<section class="win"><h2>今月のボスの名前</h2><p class="sub">空にすると元の名前に戻るで</p>';
    for (var i = 0; i < 6; i++) h += '<div class="timeline"><span class="lb">' + (i + 1) + '体目</span><input type="text" class="grow" style="flex:1;min-width:0" maxlength="20" data-act="bossname" data-i="' + i + '" value="' + A.esc((w.bossNames && w.bossNames[i]) || '') + '" placeholder="' + A.esc(A.bossBaseName(ym, i)) + '" aria-label="' + (i + 1) + '体目の名前"></div>';
    return h + '</section>';
  };
  A.on('change', function (act, b) {
    if (act !== 'bossname') return false;
    var w = S.world[A.curYm()];
    if (!w || S.ro) return true;
    var v = String(b.value || '').trim().slice(0, 20), i = +b.dataset.i;
    if (!w.bossNames) w.bossNames = {};
    if (v) w.bossNames[i] = v; else delete w.bossNames[i];
    A.save(ST.key.world(w.ym)); A.toast('変えたで');
    return true;
  });
})();
