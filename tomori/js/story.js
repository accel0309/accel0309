/* 物語・仲間・灯のかけら・称号の「決まり」だけ（画面なし。骨組み4〜6章、本体 G章、parts/story・party・titles）。
   ここは計算だけで、db にもカレンダーにも触らない。node のテストからもそのまま読める。 */
(function (root) {
  'use strict';
  var SY = {};
  var EPS = 0.0001;

  /* ---------- 話の並び ---------- */
  SY.townEp = function (k, W) { return k === W ? 'TW' : 'T' + k; };              // k: 1〜W（最後の街＝王都）
  // その月の「時間の地点」を早い順に（同じ時間は T → B）。m: {townH:[時間…], bossPts:[時間…]}
  SY.points = function (m) {
    var W = m.townH.length, out = [];
    m.townH.forEach(function (h, i) { out.push({ h: h, id: SY.townEp(i + 1, W), o: 0, k: i }); });
    m.bossPts.forEach(function (h, i) { out.push({ h: h, id: 'B' + (i + 1), o: 1, k: i }); });
    out.sort(function (a, b) { return a.h - b.h || a.o - b.o || a.k - b.k; });
    return out;
  };
  // 物語の本に並べる順: P → 地点の順 → E（か E_miss）→ L（12か月目は END）
  SY.bookOrder = function (m, opened) {
    var out = ['P'].concat(SY.points(m).map(function (x) { return x.id; }));
    out.push(opened && opened.indexOf('E') < 0 && opened.indexOf('E_miss') >= 0 ? 'E_miss' : 'E');
    if (opened && opened.indexOf('E') >= 0 && opened.indexOf('E_miss') >= 0) out.splice(out.length - 1, 0, 'E_miss');    // あとから届いた月は両方読める
    out.push(m.slot === 11 ? 'END' : 'L');
    return out;
  };
  SY.isT = function (id) { return /^T(\d|W)$/.test(id); };
  SY.isB = function (id) { return /^B\d$/.test(id); };

  /* ---------- 仲間の選び方（parts/party 1-1） ---------- */
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  SY.hash = hash;
  // lap: 周の番号、prev: 1周目に同じ国で会った仲間の id（2周目だけ使う）
  SY.pickCompanion = function (countryId, lap, ym, prev) {
    if (lap === 2 && prev) return countryId + (prev.slice(-1) === 'a' ? '_b' : '_a');
    return countryId + (hash('party|' + lap + '|' + ym) % 2 ? '_b' : '_a');
  };

  /* ---------- 進める（開いた話・仲間・かけらを決める）----------
     p: progress（書きかえる）
     months: 使い始めた月から今月まで、古い順。
       {ym, lap, slot(0〜11), countryId, companion, townH[], bossPts[], doneMin, target, closed(今月より前), clear(締めた時に届いていた)}
     o: {first: 初めて開いた日, petStage, job, payCount}
     返すもの: 起きたことの列（古い順）。初めて開いた日は [{t:'depart'}] だけ */
  SY.advance = function (p, months, o) {
    var out = [], f = p.flags || (p.flags = {});
    if (!p.story) p.story = {};
    if (!p.shards) p.shards = {};
    if (!p.party) p.party = [];
    if (!f.okawari) f.okawari = {};
    if (!f.memory) f.memory = {};
    var byYm = {}; months.forEach(function (m) { byYm[m.ym] = m; });

    function list(k) { return p.story[k] || (p.story[k] = []); }
    function has(k, id) { return (p.story[k] || []).indexOf(id) >= 0; }
    function open(k, id, more) {
      if (has(k, id)) return false;
      list(k).push(id);
      var e = { t: 'ep', ym: k, id: id }; if (more) Object.keys(more).forEach(function (x) { e[x] = more[x]; });
      out.push(e);
      return true;
    }
    function member(id) { for (var i = 0; i < p.party.length; i++) if (p.party[i].id === id) return p.party[i]; return null; }
    function waiting(lap) {
      return p.party.filter(function (c) { return c.state === 'waiting' && (lap == null || (byYm[c.month] && byYm[c.month].lap === lap)); })
        .sort(function (a, b) { return a.month < b.month ? -1 : a.month > b.month ? 1 : 0; });
    }
    // 待っていた仲間が合流: かけらが光り、その月に開かなかった T・B が「あの国の思い出」で開く
    function rejoin(c, at, via, quiet) {
      var m = byYm[c.month], mem = [];
      c.state = 'joined'; c.joined = at;
      if (p.shards[c.month] !== 'lit') p.shards[c.month] = 'lit';
      if (m) SY.points(m).forEach(function (x) { if (!has(m.ym, x.id)) { list(m.ym).push(x.id); mem.push(x.id); } });
      if (mem.length) f.memory[c.month] = (f.memory[c.month] || []).concat(mem);
      if (!quiet) {
        list('x').push('okawari:' + c.id);
        out.push({ t: 'rejoin', id: c.id, ym: c.month, at: at, via: via, mem: mem });
      }
      return mem;
    }

    var blocked = false;                     // 前の月がまだ締まっていない間は、次の月の話を出さない（E_miss → L → ふりかえり → 新しい国 の順を守る）
    months.forEach(function (m, mi) {
      if (blocked) return;
      if (mi < months.length - 1 && !m.closed) blocked = true;
      var ym = m.ym, pts = SY.points(m), tMin = Math.round(m.target * 60);
      // P（初めての月は、その前に START）
      if (mi === 0 && !has('x', 'START')) { list('x').push('START'); out.push({ t: 'ep', ym: 'x', id: 'START' }); }
      open(ym, 'P');
      // 街とボス
      pts.forEach(function (x) {
        if (m.doneMin + EPS < Math.round(x.h * 60)) return;
        if (!open(ym, x.id)) return;
        if (x.id === 'T1' && m.companion && !member(m.companion)) p.party.push({ id: m.companion, month: ym, state: 'met' });
      });
      // 6体目を倒した（目標に届いた）: E → 仲間 → 待っていた仲間 → L
      var clear = m.doneMin + EPS >= tMin || !!m.clear;
      if (clear && !has(ym, 'E')) {
        var late = has(ym, 'E_miss');
        open(ym, 'E', late ? { late: true } : null);
        p.shards[ym] = 'lit';
        var c = m.companion ? member(m.companion) : null;
        if (m.companion && !c) { c = { id: m.companion, month: ym, state: 'met' }; p.party.push(c); }
        if (c && c.state !== 'joined') { c.state = 'joined'; c.joined = ym; out.push({ t: 'join', id: c.id, ym: ym, late: late }); }
        if (m.slot === 11) {                                                       // 竜の国: その周の待っている仲間が全員、うっすらのかけらも全部
          var all = waiting(m.lap), rest = all.slice(3);
          all.slice(0, 3).forEach(function (w) { rejoin(w, ym, 'dragon'); });
          if (rest.length) {
            var mems = rest.map(function (w) { return { id: w.id, ym: w.month, mem: rejoin(w, ym, 'dragon', true) }; });
            list('x').push('okawari_many:' + ym);
            out.push({ t: 'rejoin_many', at: ym, who: mems });
          }
          months.forEach(function (n) { if (n.lap === m.lap && p.shards[n.ym] === 'dim') p.shards[n.ym] = 'lit'; });
        } else {
          var w1 = waiting()[0];
          if (w1) rejoin(w1, ym, 'clear');
        }
        if (m.slot !== 11) open(ym, 'L');
      }
      // おかわり: 目標を超えた10時間ごとに、待っている仲間が1人（その月の分は持ち越さない）
      if (clear) {
        var steps = Math.floor((m.doneMin + EPS - tMin) / 600), used = f.okawari[ym] || 0;
        while (used < steps) {
          used++;
          var w2 = waiting()[0];
          if (w2) rejoin(w2, ym, 'okawari');
        }
        if (used !== (f.okawari[ym] || 0)) f.okawari[ym] = used;
      }
      // 月が終わった: 届かなかったら E_miss（仲間は待つ・かけらはうっすら）→ L → ふりかえり →（12か月目なら END）
      if (m.closed) {
        if (!clear && !has(ym, 'E_miss')) {
          open(ym, 'E_miss');
          if (p.shards[ym] !== 'lit') p.shards[ym] = 'dim';
          var cw = m.companion ? member(m.companion) : null;
          if (m.companion && !cw) { cw = { id: m.companion, month: ym, state: 'met' }; p.party.push(cw); }
          if (cw && cw.state !== 'joined') { cw.state = 'waiting'; out.push({ t: 'wait', id: cw.id, ym: ym }); }
          if (m.slot !== 11) open(ym, 'L');
        }
        if (!p.reviewShown) p.reviewShown = {};
        if (!p.reviewShown[ym]) { p.reviewShown[ym] = true; out.push({ t: 'recap', ym: ym }); }
        if (m.slot === 11) open(ym, 'END');
      }
    });

    // おまけ（ペット進化・転職・給料日）
    var sx = f.sx || (f.sx = { pet: 0, job: 0, pay: 0 }), n;
    for (n = sx.pet + 1; n <= (o.petStage || 0); n++) { if (list('x').indexOf('pet_' + n) < 0) list('x').push('pet_' + n); out.push({ t: 'ep', ym: 'x', id: 'pet_' + n }); }
    for (n = sx.job + 1; n <= (o.job || 0); n++) { if (list('x').indexOf('job_' + n) < 0) list('x').push('job_' + n); out.push({ t: 'ep', ym: 'x', id: 'job_' + n }); }
    for (n = sx.pay + 1; n <= (o.payCount || 0); n++) { var pid = 'payday_' + ((n - 1) % 12 + 1); if (list('x').indexOf(pid) < 0) list('x').push(pid); out.push({ t: 'ep', ym: 'x', id: pid, n: n }); }
    sx.pet = Math.max(sx.pet, o.petStage || 0); sx.job = Math.max(sx.job, o.job || 0); sx.pay = Math.max(sx.pay, o.payCount || 0);

    if (o.first) return [{ t: 'depart', n: out.filter(function (e) { return e.t === 'ep'; }).length }];
    return out;
  };

  /* ---------- 数える ---------- */
  // 光っているかけら（同じ国は1つ）。months: [{ym, countryId}]
  SY.shardBright = function (p, months) {
    var seen = {}, n = 0;
    months.forEach(function (m) { if (p.shards && p.shards[m.ym] === 'lit' && !seen[m.countryId]) { seen[m.countryId] = 1; n++; } });
    return n;
  };
  // {かけらの数}: その周で、その月までに手に入れた数（うっすらも数える。E では今月の分を足す）
  SY.shardCount = function (p, months, ym, plusThis) {
    var me = null, n = 0;
    months.forEach(function (m) { if (m.ym === ym) me = m; });
    if (!me) return 0;
    months.forEach(function (m) { if (m.lap === me.lap && m.ym <= ym && ((p.shards && p.shards[m.ym]) || (m.ym === ym && plusThis))) n++; });
    return n;
  };
  SY.allies = function (p) { var s = {}; (p.party || []).forEach(function (c) { if (c.state === 'joined') s[c.id] = 1; }); return Object.keys(s).length; };

  /* ---------- 差し込み（parts/story 2章） ---------- */
  SY.strip = function (s) { return String(s == null ? '' : s).replace(/[（(][^）)]*[）)]/g, ''); };       // カッコの部分を外す
  // v: {冒険者, ペット, 国名, …}。無い値は決まりの言葉にする
  SY.fill = function (text, v) {
    var d = { '冒険者': '冒険者', '住人': '宿のおかみ', '名物': '焼き菓子', '仲間': '旅の仲間' };
    var s = String(text);
    if (!v['仲間の肩書き']) s = s.replace(/\{仲間の肩書き\}の/g, '');
    return s.replace(/\{([^{}]{1,12})\}/g, function (all, k) {
      var x = v[k];
      if (x == null || x === '') x = d[k];
      return x == null || x === '' ? '' : String(x);
    });
  };
  // 1話ぶんの段落。ep: story.json の1話、egg: たまごの間か、head: 先頭に足す段（2周目の様子）
  SY.paras = function (ep, v, egg, head) {
    var out = (ep.text || []).map(function (t, i) {
      var alt = egg && ep.egg_alt && ep.egg_alt[String(i)];
      return SY.fill(alt || t, v);
    });
    if (head) out.unshift(SY.fill(head, v));
    return out.filter(function (t) { return t !== ''; });
  };

  /* ---------- 称号（parts/titles 1章）。式は全部「数字 ≥ しきい値」 ---------- */
  // defs: [{id, key, min}]、num: 数字の表（country_cleared は {id: 回数}）、have: もう持っている {id: 日付}
  SY.titleNew = function (defs, num, have) {
    return defs.filter(function (d) {
      if (have && have[d.id]) return false;
      var k = d.key, v;
      if (k.indexOf('country_cleared.') === 0) v = (num.country_cleared || {})[k.slice(16)] || 0;
      else v = num[k];
      if (v === true) v = 1;
      return (+v || 0) >= d.min;
    }).map(function (d) { return d.id; });
  };
  // 続けてクリアした月数の最長。flags: 古い順の [true/false]
  SY.streak = function (flags) { var best = 0, cur = 0; flags.forEach(function (c) { cur = c ? cur + 1 : 0; if (cur > best) best = cur; }); return best; };

  if (typeof module !== 'undefined' && module.exports) module.exports = SY;
  root.SY = SY;
})(typeof window !== 'undefined' ? window : globalThis);
