/* 物語の本・仲間・「起きたこと」の列（骨組み4〜6章、本体 G章、parts/story・party）。
   決まりの計算は story.js、本文は data/story.json・data/party.json（ページの外から読む。コードには書かない）。
   ここで出すのは「動きなしの見せ方」（動きは演出の段階で足す）。 */
(function () {
  'use strict';
  var A = window.A, S = window.S, SY = window.SY, PX = window.PX, WG = window.WG;
  if (!SY) return;
  var esc = A.esc;
  var D = S.tale = { story: null, pals: null, pby: {}, state: 'idle', loading: null };
  function $(id) { return document.getElementById(id); }
  function top() { return S.stack.length ? S.stack[S.stack.length - 1] : null; }
  function flags() { var p = S.progress; return p.flags || (p.flags = {}); }

  /* ---------- データ ---------- */
  A.loadTale = function () {
    if (D.state === 'ready') return Promise.resolve(true);
    if (D.loading) return D.loading;
    D.state = 'loading';
    return (D.loading = Promise.all([A.getJson('story'), A.getJson('party'), A.loadCountries()]).then(function (r) {
      if (!r[2]) throw new Error('countries');
      D.story = r[0]; D.pals = r[1].companions; D.pby = {}; D.pals.forEach(function (c) { D.pby[c.id] = c; });
      D.state = 'ready'; D.loading = null;
      A.settle(); A.renderAll(); A.showStart();
      return true;
    }, function () { D.state = 'error'; D.loading = null; A.renderAll(); return false; }));
  };
  A.pal = function (id) { return D.pby[id] || null; };
  A.heroName = function () { var s = String(S.settings.heroName || '').trim(); return s || '冒険者'; };

  /* ---------- その月の仲間（選んだら変えない） ---------- */
  function companionOf(ym) {
    var w = S.world[ym];
    if (!w) return null;
    if (w.companion) return w.companion;
    var prev = null;
    if (w.lap === 2) Object.keys(S.world).forEach(function (k) { var o = S.world[k]; if (o.lap === 1 && o.countryId === w.countryId && o.companion) prev = o.companion; });
    w.companion = SY.pickCompanion(w.countryId, w.lap, ym, prev);
    if (!S.ro) A.save(ST.key.world(ym));
    return w.companion;
  }
  A.companionOf = companionOf;
  function member(id) { var l = (S.progress && S.progress.party) || []; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  A.member = member;

  /* ---------- 使い始めた月〜今月の「月の数字」。世界がまだ無い月があれば null ---------- */
  function months() {
    var p = S.progress, cur = A.curYm(), out = [], cl = (p.flags && p.flags.closed) || {};
    for (var ym = A.started(); ym <= cur; ym = L.addMonths(ym, 1)) {
      var w = S.world[ym];
      if (!w || !w.map) return null;
      var c = S.comp[ym], k = cl[ym], t = A.targetOf(ym);
      out.push({ ym: ym, lap: w.lap, slot: A.slotOf(ym), countryId: w.countryId, companion: companionOf(ym),
        townH: w.map.towns.map(function (x) { return x.hours; }), bossPts: w.map.bosses.map(function (x) { return x.hours; }),
        doneMin: c ? c.doneMin : (k ? k.doneMin : 0), target: t, closed: ym < cur && !!k, clear: !!(k && k.clear) });
    }
    return out;
  }
  A.taleMonths = months;

  /* ---------- 開いた時・数字が変わった時: 話・仲間・かけら・称号を進める ---------- */
  A.settleMore = function (n) {
    var p = S.progress, f = flags(), ms = months();
    if (ms) {
      var first = !f.adv;
      var out = SY.advance(p, ms, { first: first, petStage: p.petStage || 0, job: L.jobIdx(p.maxLevel || 1), payCount: A.slips ? A.slips().length : 0 });
      f.adv = true;
      if (!f.firstDay) f.firstDay = (S.profile && S.profile.startedAt ? S.profile.startedAt.slice(0, 10) : A.today());
      out.forEach(function (e) { if (e.t === 'rejoin_many') { (f.many || (f.many = {}))[e.at] = e.who.map(function (x) { return x.ym; }); } });
      if (S.settings.bgm) f.bgmOn = true;
      var got = A.titleSettle ? A.titleSettle(ms) : [];
      if (got.length) { if (first) out[0].titles = got; else out.push({ t: 'titles', ids: got }); }
      if (out.length) f.pending = (f.pending || []).concat(out);
    }
    p.seen = A.nowSeen();
    S.newStory = A.unread() > 0;
    if (ms && f.pending && f.pending.length) setTimeout(A.showStart, 0);
  };
  A.onWorld = function () { if (D.state === 'idle') A.loadTale(); };

  /* ---------- 話の中身 ---------- */
  function nextCountry(ym) {
    var slot = A.slotOf(ym), lap = A.lapOf(ym), loop = S.loop[lap];
    if (slot >= 11 || !loop) return null;
    var id = loop.order[slot + 1], nym = L.addMonths(ym, 1), w = S.world[nym], cd = S.data.by[id];
    return { id: id, ym: nym, name: w ? w.name : (cd ? WG.pick(cd, lap, nym, L.weeks(nym).length, false).name : '') };
  }
  function epData(ym, id) {
    var st = D.story;
    if (!st) return null;
    if (ym === 'x') return id === 'START' ? st.start : (st.extras[id.split(':')[0]] || null);
    var w = S.world[ym];
    if (!w) return null;
    if (id === 'L') { var nx = nextCountry(ym); return nx && st.chapters[nx.id] ? st.chapters[nx.id].episodes.invite : null; }
    var ch = st.chapters[w.countryId];
    return ch ? (ch.episodes[id] || null) : null;
  }
  function vals(ym, id) {
    var n = A.numbers(), p = S.progress, st = D.story, v = { '冒険者': A.heroName(), 'ペット': L.PETS[n.pet].name };
    if (ym === 'x') {
      var w0 = S.world[A.curYm()], arg = id.split(':')[1];
      v['国名'] = w0 ? w0.name : '';
      if (id.indexOf('okawari:') === 0) { var c0 = D.pby[arg], e0 = member(arg); v['仲間'] = c0 ? c0.name : ''; if (e0 && S.world[e0.month]) v['国名'] = S.world[e0.month].name; }
      if (id.indexOf('okawari_many:') === 0) v['国名の並び'] = (((p.flags || {}).many || {})[arg] || []).map(function (k) { return S.world[k] ? S.world[k].name : ''; }).filter(Boolean).join('、');
      return v;
    }
    var w = S.world[ym], ch = st.chapters[w.countryId] || { defaults: {} }, comp = D.pby[companionOf(ym)], nx = nextCountry(ym);
    v['国名'] = w.name; v['王'] = ch.defaults['王'] || ''; v['王都'] = w.capital;
    if (comp) { v['仲間'] = comp.name; v['仲間の肩書き'] = SY.strip(comp.title); }
    v['次の国'] = nx ? nx.name : '';
    v['かけらの数'] = SY.shardCount(p, months() || [], ym, id === 'E');
    if (id === 'L' && nx) { v['国名'] = nx.name; v['王'] = (st.chapters[nx.id] || { defaults: {} }).defaults['王'] || ''; }
    if (SY.isT(id)) {
      var cap = id === 'TW', t = cap ? null : w.towns[+id.slice(1) - 1];
      v['街名'] = cap ? w.capital : (t ? t.name : '');
      if (t) { v['住人'] = SY.strip(t.resident); v['名物'] = t.specialty; }
    }
    if (SY.isB(id)) v['ボス名'] = A.bossName(ym, +id.slice(1) - 1);
    return v;
  }
  // 1話ぶん {title, paras[]}。読めない時は null
  A.episode = function (ym, id) {
    var ep = epData(ym, id);
    if (!ep) return null;
    var w = ym === 'x' ? null : S.world[ym], cd = w ? S.data.by[w.countryId] : null;
    var head = id === 'P' && w && w.lap >= 2 && cd && cd.second_round ? cd.second_round : null;
    var v = vals(ym, id);
    return { title: SY.fill(ep.title || '', v), paras: SY.paras(ep, v, A.numbers().pet === 0, head) };
  };
  function epTitle(ym, id) { var ep = epData(ym, id); return ep && ep.title ? SY.fill(ep.title, vals(ym, id)) : ''; }
  // E の本文のうち、治める人の会話の段落（{王} が出た段か、そのすぐ後の「」の段）
  function rulerLine(ym) {
    var ep = epData(ym, 'E'), w = S.world[ym];
    if (!ep || !w) return '';
    var raw = ep.text || [], v = vals(ym, 'E');
    for (var i = 0; i < raw.length; i++) {
      if (raw[i].indexOf('{王}') < 0) continue;
      if (raw[i].indexOf('「') >= 0) return SY.fill(raw[i], v);
      for (var j = i + 1; j < raw.length && j <= i + 2; j++) if (raw[j].charAt(0) === '「') return SY.fill(raw[j], v);
    }
    return '';
  }

  /* ---------- 読んだ印 ---------- */
  function readList(k) { var p = S.progress; if (!p.storyRead) p.storyRead = {}; return p.storyRead[k] || (p.storyRead[k] = []); }
  function isRead(k, id) { var p = S.progress; return !!(p && p.storyRead && p.storyRead[k] && p.storyRead[k].indexOf(id) >= 0); }
  A.markRead = function (k, id) {
    if (S.ro || !S.progress || isRead(k, id)) return;
    readList(k).push(id);
    S.newStory = A.unread() > 0;
    A.save('progress');
    if (A.titleSoon) A.titleSoon();
  };
  A.unread = function () {
    var p = S.progress, n = 0;
    if (!p || !p.story) return 0;
    Object.keys(p.story).forEach(function (k) { p.story[k].forEach(function (id) { if (!isRead(k, id)) n++; }); });
    return n;
  };
  A.readCount = function () { var p = S.progress, n = 0; Object.keys((p && p.storyRead) || {}).forEach(function (k) { n += p.storyRead[k].length; }); return n; };

  /* ---------- 物語の本（ちず → 物語） ---------- */
  function monthInfo(ym) { var ms = months() || []; for (var i = 0; i < ms.length; i++) if (ms[i].ym === ym) return ms[i]; return null; }
  function tagOf(id) {
    if (id === 'P') return '序'; if (id === 'TW') return '王都'; if (SY.isT(id)) return '街' + id.slice(1); if (SY.isB(id)) return 'ボス' + id.slice(1);
    if (id === 'E' || id === 'E_miss') return '結び'; if (id === 'L') return '手紙'; if (id === 'END') return '結び';
    return '';
  }
  function hintOf(ym, id) {
    if (id === 'TW') return '王都に着いたら';
    if (SY.isT(id)) return id.slice(1) + 'つ目の街に着いたら';
    if (SY.isB(id)) return esc(A.bossName(ym, +id.slice(1) - 1)) + 'を倒したら';
    if (id === 'E') return '影の竜を倒したら';
    if (id === 'L') return 'この国の旅がひと区切りついたら';
    if (id === 'END') return '1年の旅が終わったら';
    return '';
  }
  function xTag(id) { return id === 'START' ? '序' : id.indexOf('pet_') === 0 ? 'ペット' : id.indexOf('job_') === 0 ? '職業' : id.indexOf('payday_') === 0 ? '給料日' : '合流'; }
  function chapRow(key, label, a, b, fresh) {
    var on = S.bookCh === key;
    return '<button class="chap' + (on ? ' on' : '') + '" data-act="bookch" data-k="' + key + '" aria-expanded="' + on + '"><span class="grow">' + label + '</span>' +
      (fresh ? '<span class="tag new">NEW</span>' : '') + '<span class="cnt">' + a + (b ? '/' + b : '') + '話</span></button>';
  }
  function epRow(k, id, opened, mem) {
    if (!opened) return '<div class="ep off"><span class="tag">' + (k === 'x' ? xTag(id) : tagOf(id)) + '</span><span class="grow">？？？<span class="sub">　' + hintOf(k, id) + '</span></span></div>';
    return '<button class="ep" data-act="read" data-k="' + k + '" data-id="' + esc(id) + '"><span class="tag">' + (k === 'x' ? xTag(id) : tagOf(id)) + '</span><span class="grow">' + esc(epTitle(k, id) || '物語') +
      (mem ? '<span class="sub">　あの国の思い出</span>' : '') + '</span>' + (isRead(k, id) ? '' : '<span class="tag new">NEW</span>') + '</button>';
  }
  A.on('book', function () {
    var p = S.progress, h = '';
    if (!p || S.ro) return '<p class="empty">この画面は見るだけやから、物語は開かれへん</p>';
    if (D.state === 'error') return '<div class="empty"><p>物語が読み込めへんかった</p><div class="btns one"><button class="btn" data-act="taleretry">もう一回</button></div></div>';
    if (D.state !== 'ready') { A.loadTale(); return '<p class="empty mapwait">本を開いてるで<span class="dots"></span></p>'; }
    var ms = months();
    if (!ms) return '<p class="empty mapwait">地図を描いてるで<span class="dots"></span></p>';
    var x = p.story.x || [], unreadX = function (f) { return x.filter(f).some(function (id) { return !isRead('x', id); }); };
    var isStart = function (id) { return id === 'START'; }, isExtra = function (id) { return id !== 'START'; };
    h += '<div class="book">';
    h += chapRow('x0', '序章　旅立ち', x.filter(isStart).length, 1, unreadX(isStart));
    if (S.bookCh === 'x0') h += '<div class="eps">' + epRow('x', 'START', x.indexOf('START') >= 0) + '</div>';
    ms.forEach(function (m) {
      var w = S.world[m.ym], opened = p.story[m.ym] || [], order = SY.bookOrder(m, opened), mem = (p.flags.memory || {})[m.ym] || [];
      var fresh = opened.some(function (id) { return !isRead(m.ym, id); });
      h += chapRow(m.ym, '第' + A.monthNo(m.ym) + '章　' + esc(w.name), order.filter(function (id) { return opened.indexOf(id) >= 0; }).length, order.length, fresh);
      if (S.bookCh === m.ym) h += '<div class="eps">' + order.map(function (id) { return epRow(m.ym, id, opened.indexOf(id) >= 0, mem.indexOf(id) >= 0); }).join('') + '</div>';
    });
    var ex = x.filter(isExtra);
    if (ex.length) {
      h += chapRow('x1', 'おまけ', ex.length, 0, unreadX(isExtra));
      if (S.bookCh === 'x1') h += '<div class="eps">' + ex.map(function (id) { return epRow('x', id, true); }).join('') + '</div>';
    }
    return h + '</div>';
  });

  /* ---------- 話を読む ---------- */
  function readOrder(k) {
    var p = S.progress;
    if (k === 'x') return (p.story.x || []).slice();
    var m = monthInfo(k), opened = p.story[k] || [];
    return m ? SY.bookOrder(m, opened).filter(function (id) { return opened.indexOf(id) >= 0; }) : opened.slice();
  }
  function paper(title, paras, sub) {
    return '<article class="paper">' + (sub ? '<p class="psub">' + sub + '</p>' : '') + (title ? '<h2>' + esc(title) + '</h2>' : '') +
      paras.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '</article>';
  }
  A.on('title', function (v) { return v.v === 'read' ? '物語' : ''; });
  A.on('view', function (v) {
    if (v.v !== 'read') return '';
    if (D.state !== 'ready') { A.loadTale(); return '<p class="empty">本を開いてるで…</p>'; }
    var ep = A.episode(v.k, v.id);
    if (!ep) return '<p class="empty">この話は、まだ読まれへん</p>';
    var w = v.k === 'x' ? null : S.world[v.k], mem = w && ((S.progress.flags.memory || {})[v.k] || []).indexOf(v.id) >= 0;
    return paper(ep.title, ep.paras, (w ? '第' + A.monthNo(v.k) + '章　' + esc(w.name) : v.id === 'START' ? '序章' : 'おまけ') + (mem ? '　あの国の思い出' : '')) + '<div id="readend"></div>';
  });
  A.on('foot', function (v) {
    if (v.v !== 'read') return '';
    var o = readOrder(v.k), i = o.indexOf(v.id);
    return '<div class="btns two"><button class="btn" data-act="readgo" data-d="-1"' + (i > 0 ? '' : ' disabled') + '>◀ 前の話</button>' +
      '<button class="btn" data-act="readgo" data-d="1"' + (i >= 0 && i < o.length - 1 ? '' : ' disabled') + '>次の話 ▶</button></div>';
  });
  // 最後まで見えたら「読んだ」
  function checkRead() {
    var v = top(), el = $('main'), end = $('readend');
    if (!v || v.v !== 'read' || !el || !end) return;
    if (end.getBoundingClientRect().top <= el.getBoundingClientRect().bottom + 4) A.markRead(v.k, v.id);
  }
  A.on('after', function () { if (top() && top().v === 'read') setTimeout(checkRead, 0); });
  document.addEventListener('scroll', function () { checkRead(); }, true);

  /* ---------- ホームの仲間（後ろの列・1倍。3人まで） ---------- */
  function joined() { return ((S.progress && S.progress.party) || []).filter(function (c) { return c.state === 'joined'; }); }
  A.shownParty = function () {
    var p = S.progress, j = joined(), ids = j.map(function (c) { return c.id; });
    var pick = (p.partyShown || []).filter(function (id) { return ids.indexOf(id) >= 0; });
    if (!pick.length) pick = j.slice().sort(function (a, b) { return (a.joined || a.month) < (b.joined || b.month) ? -1 : (a.joined || a.month) > (b.joined || b.month) ? 1 : 0; }).slice(-3).map(function (c) { return c.id; });
    return pick.slice(0, 3);
  };
  A.palTag = function (id, opt) {
    var sid = 'pal_' + id, c = D.pby[id];
    if (PX && PX.get(sid)) return PX.tag(sid, opt || { k: 1, anim: 'idle', cls: 'body' });
    return '<span class="palph" aria-hidden="true">' + esc(c ? c.name.charAt(0) : '？') + '</span>';
  };
  A.on('pals', function () {
    if (D.state !== 'ready') return '';
    var ids = A.shownParty();
    if (!ids.length) return '';
    return '<div class="back">' + ids.map(function (id) {
      var c = D.pby[id];
      return '<button class="pc pal" data-act="pal" data-id="' + id + '" aria-label="仲間「' + esc(c ? c.name : '') + '」">' + A.palTag(id) + '</button>';
    }).join('') + '</div>';
  });
  var lastLine = {}, tapAt = {};
  function palTap(b) {
    var id = b.dataset.id, c = D.pby[id], now = Date.now();
    if (!c) return;
    if (now - (tapAt[id] || 0) < 2500 && b.querySelector('.say')) { tapAt[id] = 0; S.sheet = { v: 'pal', who: id }; A.renderAll(); return; }
    tapAt[id] = now;
    var lines = (c.tap || []).filter(function (t) { return t !== lastLine[id]; }), line = lines[Math.floor(Math.random() * lines.length)] || c.kuchi || '';
    lastLine[id] = line;
    var old = b.parentNode.parentNode.querySelectorAll('.say'), i;
    for (i = 0; i < old.length; i++) old[i].remove();
    var say = document.createElement('span'); say.className = 'say long'; say.textContent = sayFill(line); b.appendChild(say);
    var cv = b.querySelector('canvas.body');
    if (cv && PX.get('pal_' + id) && PX.get('pal_' + id).anims.joy && !A.still()) PX.play(cv, 'joy', 1);
    setTimeout(function () { if (say.parentNode) say.remove(); }, 2500);
  }
  // 仲間のせりふの差し込み（{ペット} と {街名} だけ）
  function sayFill(t) {
    var n = A.numbers(), w = S.world[n.ym], town = '';
    if (w && w.map) { w.map.towns.forEach(function (x) { if (n.m.doneMin >= x.hours * 60) town = x.name; }); if (!town) town = w.map.towns[0] ? w.map.towns[0].name : ''; }
    return SY.fill(t, { 'ペット': L.PETS[n.pet].name, '街名': town });
  }
  A.sayFill = sayFill;
  function ymText(ym) { return ym ? ym.slice(0, 4) + '年' + (+ym.slice(5, 7)) + '月' : ''; }
  A.ymText = ymText;
  A.on('sheet', function (sh) {
    if (sh.v !== 'pal' || sh.who === 'pet') return '';
    var c = D.pby[sh.who], e = member(sh.who);
    if (!c || !e) return '<p class="empty">まだ会ってない仲間やで</p><div class="btns one"><button class="btn ghost" data-act="sheetclose">とじる</button></div>';
    var w = S.world[e.month], known = e.state !== 'met';
    var h = '<h2 class="c-gold">' + (known ? esc(c.name) : '？？？') + '</h2><div class="palbox' + (e.state === 'joined' ? '' : ' dim') + '">' + A.palTag(c.id, { k: 2, anim: 'idle' }) + '</div>';
    if (known) h += '<p>' + esc(SY.strip(c.title)) + '</p>';
    h += '<p class="sub">' + (w ? esc(w.name) + 'で会った' : '') + (e.state === 'joined' ? '　' + ymText(e.joined || e.month) + 'に加わった' : e.state === 'waiting' ? '　手紙を残して待っている' : '') + '</p>';
    if (e.state === 'joined') h += '<p>「' + esc(sayFill(c.kuchi || '')) + '」</p>';
    if (e.state === 'waiting') h += '<p class="letter">' + esc(sayFill(c.miss || '')) + '</p>';
    return h + '<div class="btns one"><button class="btn ghost" data-act="sheetclose">とじる</button></div>';
  });

  /* ---------- 地図のカードから話へ ---------- */
  function storyLink(ym, id) {
    var p = S.progress, open = p && p.story && (p.story[ym] || []).indexOf(id) >= 0;
    if (!open || D.state !== 'ready') return '';
    return '<div class="btns one"><button class="btn" data-act="read" data-k="' + ym + '" data-id="' + id + '">物語『' + esc(epTitle(ym, id)) + '』を読む' + (isRead(ym, id) ? '' : '<span class="tag new">NEW</span>') + '</button></div>';
  }
  A.on('townstory', function (ym, i) { var w = S.world[ym]; return w && w.map ? storyLink(ym, SY.townEp(i + 1, w.map.towns.length)) : ''; });
  A.on('bossstory', function (ym, k) { return storyLink(ym, 'B' + (k + 1)); });
  A.on('countrylinks', function (ym) {
    var p = S.progress, h = '';
    if (!p || S.ro) return '';
    if (p.reviewShown && p.reviewShown[ym] && A.recapPages) h += '<div class="btns one"><button class="btn" data-act="recap" data-ym="' + ym + '">ふりかえり</button></div>';
    return h + '<div class="btns one"><button class="btn" data-act="bookof" data-ym="' + ym + '">物語</button></div>';
  });

  /* ---------- 「起きたこと」を順に見せる（動きなしの版）。pages: [{html, btn, items, read}] ---------- */
  function showEl() {
    var el = $('show');
    if (!el) { el = document.createElement('div'); el.id = 'show'; el.hidden = true; document.body.appendChild(el); }
    return el;
  }
  function renderShow() {
    var el = showEl(), sh = S.show;
    if (!sh) { el.hidden = true; el.innerHTML = ''; return; }
    var pg = sh.pages[sh.i], last = sh.i === sh.pages.length - 1;
    el.hidden = false;
    el.innerHTML = '<div class="showbox">' + (!last && sh.skip ? '<button class="btn ghost skip" data-act="showskip">まとめて ≫</button>' : '') +
      '<div class="showbody">' + pg.html + '</div><div class="btns one"><button class="btn main" data-act="shownext">' + (pg.btn || (last ? 'とじる' : 'つぎへ')) + '</button></div></div>';
    el.querySelector('.showbody').scrollTop = 0;
    if (PX) PX.mount(el);
  }
  function consume(pg) {
    var p = S.progress, f = p && p.flags;
    if (!f || S.ro) return;
    (pg.read || []).forEach(function (r) { if (!isRead(r[0], r[1])) readList(r[0]).push(r[1]); });
    if (pg.items && pg.items.length && f.pending) f.pending = f.pending.filter(function (e) { return pg.items.indexOf(e) < 0; });
    A.save('progress');
  }
  A.showPages = function (pages, skip) { if (!pages || !pages.length) return; S.show = { pages: pages, i: 0, skip: !!skip }; renderShow(); };
  function showEnd() { S.show = null; renderShow(); S.newStory = A.unread() > 0; if (A.titleSoon) A.titleSoon(); A.renderAll(); setTimeout(A.showStart, 0); }   // 見ている間に増えた分があれば続けて出す
  A.showStart = function () {
    var p = S.progress, f = p && p.flags;
    if (S.show || S.opening || S.ro || S.boot !== 'ready' || !f || !f.pending || !f.pending.length) return;
    if (window.__nofx) { f.pending = []; A.save('progress'); return; }
    if (D.state !== 'ready') { if (D.state !== 'error') A.loadTale(); return; }
    var pages = buildPages(f.pending);
    if (!pages.length) { f.pending = []; A.save('progress'); return; }
    S.show = { pages: pages, i: 0, skip: true };
    renderShow();
  };

  function h2(t, cls) { return '<h2 class="' + (cls || 'c-gold') + '">' + t + '</h2>'; }
  function para(t, cls) { return '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + t + '</p>'; }
  function palName(id) { var c = D.pby[id]; return c ? c.name : '仲間'; }
  function bubble(t) { return t ? '<p class="bubble">「' + esc(t) + '」</p>' : ''; }
  function sprBox(html) { return '<div class="palbox">' + html + '</div>'; }

  function departPage(e) {
    var n = A.numbers(), ym = n.ym, hero = A.heroSpr ? A.heroSpr(n.job) : null, egg = A.petSpr ? A.petSpr(0, 0) : null;      // 拾った時はたまご（今の姿はホームで見える）
    var h = h2('旅立ち') + para('竜の国で、古い竜が弱っている夢を見た…');
    h += sprBox((hero ? PX.tag(hero, { k: 2, anim: 'idle' }) : '') + (egg ? PX.tag(egg, { k: 2, anim: 'idle' }) : ''));
    h += para('光るたまごを ひろった！') + para(L.PETS[0].form + '『' + L.PETS[0].name + '』', 'c-gold');
    h += para((+ym.slice(5, 7)) + '月1日から ' + L.fmtHM(n.m.doneMin) + 'ぶん 旅をしてきた');
    if (n.boss.dead) h += para('たおしたボス ' + n.boss.dead + '体');
    if (e.titles && e.titles.length) h += para('称号 ' + e.titles.slice(0, 3).map(function (id) { return '「' + esc(TT.by[id].name) + '」'; }).join('') + (e.titles.length > 3 ? ' ほか' + (e.titles.length - 3) + '個' : ''));
    h += para('Lv' + n.lv + ' から 冒険が はじまる！', 'c-gold');
    if (e.n) h += para('物語が ' + e.n + '話 ひらいた（ちず → 物語 で読めるで）', 'sub');
    return { html: h };
  }
  function enterPage(ym) {
    var w = S.world[ym];
    if (!w) return null;
    var h = para('第' + A.monthNo(ym) + '章', 'sub') + h2(esc(w.name));
    if (w.lap >= 2 && A.slotOf(ym) === 0) h += para('地図が、夜の色に変わった');
    h += para(esc(w.trouble || ''));
    h += para('今月は ' + L.fmtHM(A.targetOf(ym) * 60) + 'で ' + (A.slotOf(ym) === 11 ? esc(A.bossName(ym, 5)) : '影の竜') + ' まで');
    h += para('物語『' + esc(epTitle(ym, 'P')) + '』がひらいた', 'sub');
    return { html: h };
  }
  function clearPage(e) {
    var w = S.world[e.ym], dragon = A.slotOf(e.ym) === 11, ms = months() || [], m = null;
    ms.forEach(function (x) { if (x.ym === e.ym) m = x; });
    var h = (e.late ? para('あとから届いた！', 'c-green') : '') + h2(esc(A.bossName(e.ym, 5)) + ' を たおした！');
    h += para((dragon ? '竜灯' : '灯のかけら') + ' を とりもどした！', 'c-gold');
    h += para(esc(w.name) + ' クリア！');
    var line = rulerLine(e.ym);
    if (line) h += '<p class="bubble">' + esc(line) + '</p>';
    if (m) h += para('今月 ' + L.fmtHM(Math.min(m.doneMin, 1e9)) + ' たっせい！', 'c-green');
    h += para('物語『' + esc(epTitle(e.ym, 'E')) + '』がひらいた', 'sub');
    return { html: h };
  }
  function storyPage(k, id) {
    var ep = A.episode(k, id), w = k === 'x' ? null : S.world[k];
    if (!ep) return null;
    return { html: paper(ep.title, ep.paras, w ? '第' + A.monthNo(k) + '章　' + esc(w.name) : ''), read: [[k, id]] };
  }
  function letterPage(ym) {
    var ep = A.episode(ym, 'L'), nx = nextCountry(ym);
    if (!ep) return null;
    return { html: paper(ep.title, ep.paras, nx ? esc(nx.name) + 'からの手紙' : '手紙'), btn: '次の国へ', read: [[ym, 'L']] };
  }
  function joinPage(e) {
    var c = D.pby[e.id];
    if (!c) return null;
    var h = sprBox(A.palTag(e.id, { k: 2, anim: 'joy' })) + h2(esc(SY.strip(c.title)) + 'の ' + esc(c.name) + ' が<br>仲間になった！') + bubble(sayFill(c.join || ''));
    if (joined().length > 3) h += para('冒険者カードに入った', 'sub');
    return { html: h };
  }
  function waitPage(e) {
    var c = D.pby[e.id];
    if (!c) return null;
    return { html: h2(esc(c.name) + ' からの手紙') + '<p class="letter">' + esc(sayFill(c.miss || '')) + '</p>' + para(esc(c.name) + 'は、手紙を残して待っている', 'sub') };
  }
  function rejoinPage(e) {
    var c = D.pby[e.id], w = S.world[e.ym], ep = A.episode('x', 'okawari:' + e.id);
    if (!c) return null;
    var h = (ep ? paper(ep.title, ep.paras) : '') + sprBox(A.palTag(e.id, { k: 2, anim: 'joy' })) + h2('手紙をくれた ' + esc(c.name) + ' が<br>おいついた！') + bubble(sayFill(c.rejoin || ''));
    if (w) h += para(esc(w.name) + 'の灯のかけらが光った', 'c-gold');
    if (e.mem && e.mem.length) h += para('あの国の思い出が ' + e.mem.length + '話 ひらいた', 'sub');
    return { html: h, read: [['x', 'okawari:' + e.id]] };
  }
  function manyPage(e) {
    var ep = A.episode('x', 'okawari_many:' + e.at);
    var h = (ep ? paper(ep.title, ep.paras) : '') + h2('待っていた仲間 ' + e.who.length + '人 が おいついた！') + para(e.who.map(function (x) { return esc(palName(x.id)); }).join('・'));
    return { html: h, read: [['x', 'okawari_many:' + e.at]] };
  }
  function titlesPage(e) {
    var ids = e.ids || [], h = h2('称号を手に入れた！');
    ids.slice(0, 3).forEach(function (id) { var t = TT.by[id]; if (t) h += '<div class="trow">' + (A.badgeTag ? A.badgeTag(id, 2) : '') + '<div><p class="c-gold">' + esc(t.name) + '</p><p class="sub">' + esc(t.line) + '</p></div></div>'; });
    if (ids.length > 3) h += para('ほか ' + (ids.length - 3) + '個');
    return { html: h + para('冒険者カードでつけかえられるよ', 'sub') };
  }
  function lineOf(e) {
    var w = e.ym && e.ym !== 'x' ? S.world[e.ym] : null;
    if (e.t === 'ep') {
      if (e.ym === 'x') return '物語『' + esc(epTitle('x', e.id)) + '』がひらいた';
      if (SY.isT(e.id)) { var v = vals(e.ym, e.id); return esc(v['街名']) + ' に ついた'; }
      if (SY.isB(e.id)) return esc(A.bossName(e.ym, +e.id.slice(1) - 1)) + ' を たおした';
      if (e.id === 'P') return '第' + A.monthNo(e.ym) + '章 ' + esc(w ? w.name : '');
      if (e.id === 'E') return esc(w ? w.name : '') + ' クリア！';
      if (e.id === 'L') return '次の国から手紙が届いた';
      return '';
    }
    if (e.t === 'join') return esc(palName(e.id)) + ' が 仲間になった';
    if (e.t === 'rejoin') return esc(palName(e.id)) + ' が おいついた';
    if (e.t === 'rejoin_many') return '待っていた仲間 ' + e.who.length + '人 が おいついた';
    if (e.t === 'wait') return esc(palName(e.id)) + ' は手紙を残して待っている';
    if (e.t === 'titles') return '称号 ' + (e.ids || []).slice(0, 3).map(function (id) { return '「' + esc(TT.by[id] ? TT.by[id].name : '') + '」'; }).join('') + ((e.ids || []).length > 3 ? ' ほか' + ((e.ids || []).length - 3) + '個' : '');
    return '';
  }
  function buildPages(pend) {
    var pages = [], rest = [], lines = [], opened = 0;
    pend.forEach(function (e) {
      var pg = null;
      if (e.t === 'depart') pg = [departPage(e), enterPage(A.curYm())];
      else if (e.t === 'ep') {
        if (e.ym !== 'x' && e.id === 'P') pg = [enterPage(e.ym)];
        else if (e.id === 'E') pg = [clearPage(e)];
        else if (e.id === 'E_miss' || e.id === 'END') pg = [storyPage(e.ym, e.id)];
        else if (e.id === 'L') pg = [letterPage(e.ym)];
        else opened++;
      } else if (e.t === 'join') pg = [joinPage(e)];
      else if (e.t === 'wait') pg = [waitPage(e)];
      else if (e.t === 'rejoin') pg = [rejoinPage(e)];
      else if (e.t === 'rejoin_many') pg = [manyPage(e)];
      else if (e.t === 'recap') pg = A.recapPages ? A.recapPages(e.ym, true) : null;
      else if (e.t === 'titles') pg = [titlesPage(e)];
      var l = e.t === 'depart' || e.t === 'recap' ? '' : lineOf(e);
      if (l) lines.push(l);
      pg = (pg || []).filter(Boolean);
      if (!pg.length) { rest.push(e); return; }
      pg[pg.length - 1].items = [e];
      pages = pages.concat(pg);
    });
    var only = pend.length === 1 && pend[0].t === 'depart';
    if (!only && (lines.length || rest.length)) {
      var h = h2('今回のまとめ') + lines.slice(0, 8).map(function (l) { return para(l); }).join('') + (lines.length > 8 ? para('ほか ' + (lines.length - 8) + 'つ', 'sub') : '');
      if (opened) h += para('物語が ' + opened + '話 ひらいた（ちず → 物語 で読めるで）', 'sub');
      pages.push({ html: h, items: rest, btn: 'とじる', sum: true });
    }
    return pages;
  }
  A.buildPages = buildPages;

  /* ---------- 押した時 ---------- */
  A.on('act', function (act, b) {
    var sh = S.show, v = top();
    switch (act) {
      case 'shownext':
        if (!sh) return true;
        consume(sh.pages[sh.i]);
        if (sh.i >= sh.pages.length - 1) showEnd(); else { sh.i++; renderShow(); }
        return true;
      case 'showskip':
        if (!sh) return true;
        while (sh.i < sh.pages.length - 1) { consume(sh.pages[sh.i]); sh.i++; }
        renderShow();
        return true;
      case 'bookch': S.bookCh = S.bookCh === b.dataset.k ? null : b.dataset.k; A.renderAll(); return true;
      case 'read': S.sheet = null; A.push({ v: 'read', k: b.dataset.k, id: b.dataset.id }); return true;
      case 'readgo':
        if (v && v.v === 'read') { var o = readOrder(v.k), i = o.indexOf(v.id) + (+b.dataset.d); if (i >= 0 && i < o.length) { v.id = o[i]; A.renderAll(); var m = $('main'); if (m) m.scrollTop = 0; } }
        return true;
      case 'bookof': S.sheet = null; S.tab = 'map'; S.mapTab = 'book'; S.bookCh = b.dataset.ym; A.renderAll(); return true;
      case 'recap': if (A.recapPages) { S.sheet = null; A.renderAll(); A.showPages(A.recapPages(b.dataset.ym, false)); } return true;
      case 'taleretry': D.state = 'idle'; A.loadTale(); A.renderAll(); return true;
      case 'pal': palTap(b); return true;
    }
    return false;
  });
  A.on('change', function (act, b) {
    if (act !== 'heroname') return false;
    A.setSetting('heroName', String(b.value || '').trim().slice(0, 12));
    A.renderAll(); A.toast('変えたで');
    return true;
  });
  A.on('gearname', function () {
    return '<div class="set"><span class="lb">冒険者の呼び名</span><input type="text" maxlength="12" data-act="heroname" value="' + esc(S.settings.heroName || '') + '" placeholder="冒険者" aria-label="冒険者の呼び名"></div>';
  });

  // 立ち上がったら、物語と仲間のデータを後ろで読む
  var booted = false;
  A.on('after', function () {
    if (booted || S.boot !== 'ready' || S.ro || !S.profile || !S.progress) return;
    booted = true;
    setTimeout(A.loadTale, 0);
  });
})();
