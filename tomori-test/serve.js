// テスト用の小さなサーバーと、Claude の中の機能の代わり（見本は作り物だけ。本当の名前・予定は使わない）
const http = require('http'), fs = require('fs'), path = require('path');
const APP = path.join(__dirname, '..', 'tomori');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png' };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
exports.CAL = 'test-cal@group.calendar.google.com';
exports.ME = 'じぶん';
const CONFIG = "window.QCFG = { calId: '" + exports.CAL + "', me: '" + exports.ME + "' };";
exports.PNG = PNG;
exports.start = () => new Promise(resolve => {
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    if (u.startsWith('/_blob/')) { res.writeHead(200, { 'content-type': 'image/png' }); return res.end(PNG); }
    if (u === '/config.js') { res.writeHead(200, { 'content-type': TYPES['.js'] }); return res.end(CONFIG); }
    const f = path.join(APP, u === '/' ? 'index.html' : u);
    if (!f.startsWith(APP) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  srv.listen(0, '127.0.0.1', () => resolve({ url: 'http://127.0.0.1:' + srv.address().port + '/', close: () => srv.close() }));
});
/* ページより先に入れる。window.__opt:
   now(ミリ秒) / events(カレンダーの中身。最初の1回だけ入れる) / dbSlow(サーバーから読めない) / calFail(読みの失敗回数) calCode
   writeFail(書きの失敗回数) / page(1回に返す件数) / sampleReply / sampleFail / sampleDelay / noImages / upFail(写真を置く失敗回数) */
exports.MOCK = `
(function () {
  var opt = window.__opt || {};
  if (typeof opt.now === 'number') window.__now = opt.now;
  var store = JSON.parse(localStorage.getItem('mockdb') || '{}');
  var cal = JSON.parse(localStorage.getItem('mockcal') || 'null');
  if (!cal) { cal = { seq: 0, events: opt.events || [] }; }
  window.__calls = JSON.parse(sessionStorage.getItem('mockcalls') || '[]');
  function keep() { localStorage.setItem('mockdb', JSON.stringify(store)); localStorage.setItem('mockcal', JSON.stringify(cal)); sessionStorage.setItem('mockcalls', JSON.stringify(window.__calls)); }
  keep();
  function snap(fromCache) { return { metadata: { fromCache: !!fromCache }, docs: Object.keys(store).map(function (id) { return { id: id, exists: true, data: function () { return JSON.parse(JSON.stringify(store[id])); } }; }) }; }
  var db = { collection: function (p) { window.__path = p; return {
    onSnapshot: function (next, err) { var live = true; setTimeout(function () { if (live) next(snap(true)); }, 5); if (!opt.dbSlow) setTimeout(function () { if (live) next(snap(false)); }, 30); return function () { live = false; }; },
    doc: function (id) { return {
      set: function (d) { if (opt.dbFail) return Promise.reject({ code: 'permission-denied' }); if (id.indexOf('/') >= 0) return Promise.reject({ code: 'invalid-argument' }); store[id] = JSON.parse(JSON.stringify(d)); keep(); return Promise.resolve(); },
      delete: function () { delete store[id]; keep(); return Promise.resolve(); } }; } }; } };
  function ms(x) { return x.dateTime ? Date.parse(x.dateTime) : Date.parse(x.date + 'T00:00:00+09:00'); }
  function wallMs(w) { return Date.parse(w + '+09:00'); }
  var calFails = opt.calFail || 0, writeFails = opt.writeFail || 0;
  var mcp = { callTool: function (server, tool, input, o) {
    window.__calls.push({ server: server, tool: tool, input: JSON.parse(JSON.stringify(input)) }); keep();
    return new Promise(function (resolve, reject) { setTimeout(function () {
      if (server !== 'Google Calendar' || input.calendarId !== '${exports.CAL}') return reject({ code: 'tool_error', message: 'wrong calendar' });
      if (tool === 'list_events') {
        if (calFails > 0) { calFails--; return reject({ code: opt.calCode || 'upstream_error' }); }
        if (!input.startTime || !input.endTime || input.timeZone !== 'Asia/Tokyo') return reject({ code: 'tool_error', message: 'no range' });
        var a = wallMs(input.startTime), b = wallMs(input.endTime);
        var hit = cal.events.filter(function (e) { return ms(e.start) < b && ms(e.end) > a; }).sort(function (x, y) { return ms(x.start) - ms(y.start); });
        var size = Math.min(opt.page || 250, input.pageSize || 250), from = input.pageToken ? +input.pageToken : 0, part = hit.slice(from, from + size);
        return resolve({ payload: { events: JSON.parse(JSON.stringify(part)), nextPageToken: from + size < hit.length ? String(from + size) : undefined } });
      }
      if (input.notificationLevel !== 'NONE') window.__notified = (window.__notified || 0) + 1;
      if (writeFails > 0) { writeFails--; return reject({ code: 'upstream_error' }); }
      var ev = null;
      if (tool === 'create_event') {
        cal.nid = (cal.nid || 0) + 1; ev = { id: 'new' + cal.nid, summary: input.summary, start: { dateTime: input.startTime + '+09:00' }, end: { dateTime: input.endTime + '+09:00' }, updated: 'n' + cal.nid };
        if (input.colorId) ev.colorId = input.colorId;
        cal.events.push(ev); keep(); return resolve({ payload: JSON.parse(JSON.stringify(ev)) });
      }
      cal.events.forEach(function (e) { if (e.id === input.eventId) ev = e; });
      if (!ev) return reject({ code: 'tool_error', message: 'not found' });
      if (tool === 'update_event') {
        if (input.summary != null) ev.summary = input.summary;
        if (input.startTime) ev.start = { dateTime: input.startTime + '+09:00' };
        if (input.endTime) ev.end = { dateTime: input.endTime + '+09:00' };
        if (input.colorId != null) { if (input.colorId === '0') delete ev.colorId; else ev.colorId = input.colorId; }
        ev.updated = 'u' + (++cal.seq); keep(); return resolve({ payload: JSON.parse(JSON.stringify(ev)) });
      }
      if (tool === 'delete_event') { cal.events = cal.events.filter(function (e) { return e.id !== input.eventId; }); keep(); return resolve({ payload: {} }); }
      reject({ code: 'tool_error' });
    }, 8); });
  } };
  var sample = { limits: function () { return Promise.resolve({ images: opt.noImages ? null : { maxCount: 4 } }); },
    json: function (prompt, o) { window.__sample = (window.__sample || []); window.__sample.push({ prompt: prompt, n: ((o && o.images) || []).length, cache: o && o.cache });
      return new Promise(function (r, rej) {
        if (o && o.signal) o.signal.addEventListener('abort', function () { rej({ code: 'cancelled' }); });
        setTimeout(function () { if (opt.sampleFail) return rej({ code: opt.sampleFail }); r(JSON.parse(JSON.stringify(opt.sampleReply || {}))); }, opt.sampleDelay || 30); }); } };
  var assets = { upload: function (b) { if (opt.upFail > 0) { opt.upFail--; return Promise.reject({ code: 'upload_failed' }); } window.__up = (window.__up || 0) + 1; return Promise.resolve({ id: 'asset' + window.__up, url: '/_blob/asset' + window.__up }); },
    delete: function (id) { (window.__del = window.__del || []).push(id); return Promise.resolve(); } };
  var user = { id: function () { return Promise.resolve('u1'); } };
  var caps = { db: db, user: user, mcp: mcp, sample: sample, assets: assets };
  window.__cal = function () { return cal; };
  window.__calSet = function (fn) { fn(cal); keep(); };
  if (!opt.nohost) window.claude = { use: function (n) { return new Promise(function (r) { setTimeout(function () { r(caps[n] || null); }, 5); }); } };
})();`;
