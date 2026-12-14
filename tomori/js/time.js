/* 時刻の道具。日付・曜日はすべて日本時間（Asia/Tokyo）で決める。
   端末の時間帯に左右されないよう、「壁の時刻」の文字（YYYY-MM-DDTHH:MM）で持ち、計算は UTC の関数だけを使う */
(function (root) {
  'use strict';
  var T = {}, JST = 9 * 3600000;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  T.pad = pad;
  // 1970年からのミリ秒 → 日本時間の壁の時刻
  T.msToWall = function (ms) {
    var d = new Date(ms + JST);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
  };
  // 日本時間の壁の時刻 → ミリ秒
  T.wallToMs = function (wall) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(wall);
    if (!m) return NaN;
    return Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) - JST;
  };
  // カレンダーの時刻（Z 付き・+09:00 付き・ほかの時間帯付き）→ 日本時間の壁の時刻
  T.isoToWall = function (iso) {
    var ms = Date.parse(iso);
    return isNaN(ms) ? null : T.msToWall(ms);
  };
  T.dateOf = function (wall) { return String(wall).slice(0, 10); };
  T.ymOf = function (wall) { return String(wall).slice(0, 7); };
  // 曜日（0=日 … 6=土）
  T.dow = function (date) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
    return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay();
  };
  T.addDays = function (date, n) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + n));
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  };
  T.nowWall = function () { return T.msToWall(Date.now()); };
  if (typeof module !== 'undefined' && module.exports) module.exports = T;
  root.T = T;
})(typeof window !== 'undefined' ? window : globalThis);
