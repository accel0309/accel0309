// テスト用の小さなサーバーと、Claude の中の機能の代わり（見本は作り物だけ。本当の名前・予定は使わない）
const http = require('http'), fs = require('fs'), path = require('path');
const APP = path.join(__dirname, '..', 'tomori');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const CONFIG = "window.QCFG = { calId: 'test@group.calendar.google.com', me: 'じぶん' };";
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
// ページより先に入れる。window.__opt で失敗の形を選べる
exports.MOCK = `
(function () {
  var opt = window.__opt || {};
  var store = JSON.parse(localStorage.getItem('mockdb') || '{}');
  window.__calls = [];
  function keep() { localStorage.setItem('mockdb', JSON.stringify(store)); }
  var listeners = [];
  function snap(fromCache) { return { metadata: { fromCache: !!fromCache }, docs: Object.keys(store).map(function (id) { return { id: id, exists: true, data: function () { return JSON.parse(JSON.stringify(store[id])); } }; }) }; }
  var db = { collection: function (p) { window.__path = p; return {
    onSnapshot: function (next, err) { listeners.push(next); setTimeout(function () { next(snap(true)); }, 5); setTimeout(function () { next(snap(false)); }, 30); return function () { listeners = listeners.filter(function (f) { return f !== next; }); }; },
    doc: function (id) { return { set: function (d) { store[id] = JSON.parse(JSON.stringify(d)); keep(); return Promise.resolve(); }, delete: function () { delete store[id]; keep(); return Promise.resolve(); } }; } }; } };
  var EV = [
    { id: 'a1', summary: 'じぶん｜外部訪問', start: { dateTime: '2026-12-15T09:30:00Z' }, end: { dateTime: '2026-12-15T11:30:00Z' } },
    { id: 'a2', summary: '出勤', start: { dateTime: '2026-12-16T05:00:00Z' }, end: { dateTime: '2026-12-16T13:00:00Z' } },
    { id: 'a3', summary: 'べつの人｜夜勤', start: { dateTime: '2026-12-16T08:00:00Z' }, end: { dateTime: '2026-12-17T01:00:00Z' } },
    { id: 'a4', summary: '休み', start: { date: '2026-12-18' }, end: { date: '2026-12-19' } },
    { id: 'a5', summary: 'じぶん｜GH勤務', start: { dateTime: '2026-12-18T20:00:00Z' }, end: { dateTime: '2026-12-19T04:00:00Z' } }
  ];
  var calFails = opt.calFail || 0;
  var mcp = { callTool: function (server, tool, input, o) {
    window.__calls.push({ server: server, tool: tool, input: JSON.parse(JSON.stringify(input)) });
    if (calFails > 0) { calFails--; return Promise.reject({ code: opt.calCode || 'approval_required' }); }
    return new Promise(function (r) { setTimeout(function () { r({ payload: { events: EV } }); }, 20); });
  } };
  var sample = { limits: function () { return Promise.resolve({ images: opt.noImages ? null : { maxCount: 4 } }); },
    json: function (prompt, o) { window.__sample = { prompt: prompt, n: (o.images || []).length, type: o.images && o.images[0] && o.images[0].type, size: o.images && o.images[0] && o.images[0].size };
      return new Promise(function (r) { setTimeout(function () { r(opt.badRead ? { word: 'TOMORl', number: 4821 } : { word: 'TOMORI', number: 4827 }); }, 30); }); } };
  var assets = { upload: function (b) { window.__up = (window.__up || 0) + 1; return Promise.resolve({ id: 'asset' + window.__up, url: '/_blob/asset' + window.__up }); }, delete: function () { return Promise.resolve(); } };
  var user = { id: function () { return Promise.resolve('u1'); } };
  var caps = { db: db, user: user, mcp: mcp, sample: sample, assets: assets };
  if (!opt.nohost) window.claude = { use: function (n) { return new Promise(function (r) { setTimeout(function () { r(caps[n] || null); }, 10); }); } };
})();`;
