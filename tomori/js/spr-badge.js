/* 称号バッジの中の絵（16×16、まわり1ドット以上あける。紺の地にのせるので輪郭なし）。parts/titles 2章の絵の名前どおり。
   同じ形の色ちがいは、色の入れ替えで作る。 */
(function () {
  'use strict';
  var PX = (typeof window !== 'undefined' ? window : globalThis).PX, G = PX.G;
  function board(rows, map) { var g = new G(16, 16); g.put((16 - rows[0].length) >> 1, (16 - rows.length) >> 1, rows, map); return g; }
  function put(id, g) { PX.def({ id: 'bp_' + id, w: 16, h: 16, foot: false, face: null, frames: [g] }); }
  function ic(id, rows, map) { put(id, board(rows, map)); }

  var BOOT = ['...TTTT...', '...TttT...', '...Tttx...', '...Tttx...', '...Tttx...', '..TTttx...', '.TTtttttx.', 'TTttttttTx', 'TttttttttX', 'XXXXXXXXXX'];
  ic('boot1', BOOT);
  ic('boot2', BOOT.slice(0, 5).concat(['..TTYYx...'], BOOT.slice(6)), { T: 't', t: 'x', x: 'X', X: '1' });
  ic('sprout', ['....E...EE..', '...ELE.ELLE.', '...ELLEELLE.', '....EEeLLE..', '.....eEEE...', '.....e......', '.....e......', '....xex.....', '...xtttx....', '..xtTtttx...']);
  ic('hourglass', ['.yYYYYYYy.', '..wWWWWw..', '..wVVVVw..', '...wVVw...', '....wYw...', '....wYw...', '...wWYw...', '..wWYYYw..', '..wYYYYw..', '.yYYYYYYy.']);
  ic('signpost', ['.....x......', '.TTTTTTTT...', '.TttttttTT..', '.TTTTTTTT...', '.....x......', '..tttttttt..', '.ttxxxxxxt..', '..tttttttt..', '.....x......', '.....x......', '....EEeE....']);
  var COMPASS = ['...yYYYy..', '..YwWWWwY.', '.YwWWRWWwY', '.YWWWRWWWY', '.YWWWRWWWY', '.YWWWwWWWY', '.YWWWwWWWY', '.YwWWwWWwY', '..YwWWWwY.', '...yYYYy..'];
  ic('compass_gold', COMPASS);
  ic('compass_blue', COMPASS, { Y: 'B', y: 'b' });
  ic('star1', ['.....Y.....', '.....Y.....', '....YVY....', 'YYYYVVVYYYY', '.YYVVVVVYY.', '..YVVVVVY..', '..YVVYVVY..', '.YVVY.YVVY.', '.YYY...YYY.']);
  ic('star3', ['....Y.......', '...YVY......', '..YYVYY.....', '...YYY...Y..', '...Y.Y..YVY.', '.Y......YYY.', 'YVY.....Y.Y.', 'YYY.........', 'Y.Y.........']);
  var SWORD = ['.........wW.', '........wWw.', '.......wWw..', '......wWw...', '.....wWw....', '.y..wWw.....', '.yywWw......', '..yyw.......', '.xyyy.......', 'xx..yy......', 'x...........'];
  ic('sword1', SWORD);
  (function () { var a = board(SWORD), b = board(SWORD, { w: 'g', W: 'w' }).flip(); b.blit(a, 0, 0); put('sword2', b); })();   // 交差した2本の剣
  ic('stairs', ['.........WWW', '.........www', '......WWWggg', '......wwwggg', '...WWWgggggg', '...wwwgggggg', 'WWWggggggggg', 'wwwggggggggg', 'GGGGGGGGGGGG']);
  var SHIELD = ['.bBBBBBBBb', '.BCCBBBBBb', '.BCBBBBBBb', '.BBBBYBBBb', '.BBBYYYBBb', '.BBBBYBBBb', '.bBBBBBBbb', '..bBBBBbb.', '...bBBbb..', '....bb....'];
  ic('shield_blue', SHIELD);
  ic('shield_white', SHIELD, { B: 'W', C: 'W', b: 'w' });
  ic('shield_crown', ['..Y..Y..Y..', '..YYYVYYY..', '..yyyyyyy..', '.bBBBBBBBb.', '.BCCBBBBBb.', '.BCBBYBBBb.', '.BBBYYYBBb.', '.bBBBYBBbb.', '..bBBBBbb..', '...bBBbb...', '....bb.....']);
  ic('crown', ['.Y...Y...Y.', '.Y..YVY..Y.', '.YY.YVY.YY.', '.YVYYVYYVY.', '.YVVVVVVVY.', '.YVRVBVRVY.', '.YVVVVVVVY.', '.yyyyyyyyy.']);
  ic('imp', ['.P.......P.', '.PP.....PP.', '.pPPPPPPPp.', '.PPPPPPPPP.', '.PWWPPPWWP.', '.PW0PPPW0P.', '.PPPPPPPPP.', '.PP0W0W0PP.', '..pPPPPPp..', '...pp.pp...']);
  ic('wall', ['gg.gg.gg.gg', 'ggggggggggg', 'wwwGwwwwGww', 'GGGGGGGGGGG', 'wGwwww0wwGw', 'GGGGG0GGGGG', 'wwwG0wwwGww', 'GGGGGGGGGGG', 'wGwwwwGwwGw']);
  ic('shadowdragon', ['..v.....v...', '.vv....vv...', '.vpvvvvpv...', '.vppppppvv..', 'vpYYppppppv.', 'vpY0pppppppv', 'vppppppp0ppv', '.vppppppppv.', '..vvWvWvvv..', '....v.v.....']);
  ic('scroll', ['.aaaaaaaaa.', 'aWWWWWWWWWf', '.afffffffa.', '.aWWWWWWWa.', '.aWxxxxxWa.', '.aWWWWWWWa.', '.aWxxxxWWa.', '.aWWWWWWWa.', 'aWWWWWWWWWf', '.afffffffa.']);
  var FLAG = ['.xRRRRRR..', '.xRRFRRRRR', '.xRRRRRRRR', '.xRRRRRRr.', '.xrrrrr...', '.x........', '.x........', '.x........', '.x........', 'xxx.......'];
  ic('flag1', FLAG);
  ic('flagbig', FLAG.slice(0, 1).concat(['.xYYVYYYYY', '.xYVVVYYYY', '.xYYVYYYy.', '.xyyyyy...'], FLAG.slice(5)));
  ic('flag3', ['.xRR.......', '.xRRR..xEE.', '.xRR...xEEE', '.x..xBBxEE.', '.x..xBBBx..', '.x..xBB.x..', '.x..x...x..', '.x..x...x..', 'xxxxxxxxxx.']);
  ic('snowflake', ['.....i.....', '...i.i.i...', '....iii....', '.i...i...i.', '..i.ici.i..', 'iiiiiciiiii', '..i.ici.i..', '.i...i...i.', '....iii....', '...i.i.i...', '.....i.....']);
  ic('lantern', ['...zzz...', '..zyyyz..', '.yyyyyyy.', '.yVVYVVy.', '.yVYVYVy.', '.yVVVVVy.', '.yVYVYVy.', '.yyyyyyy.', '..zzzzz..']);
  ic('leaf', ['.......EEE', '.....EELLE', '....ELLLEE', '...ELLELE.', '..ELLELLE.', '..ELELLE..', '..EELLE...', '.eEEEE....', '.e........', 'e.........']);
  ic('flower', ['....MMM....', '...MMmMM...', '.MMMMMMMMM.', 'MMmMYYMmMM.', 'MMMYYYYMMM.', '.MMMYYMMM..', '..MMMMMMM..', '..MMm.mMM..', '...M.e.M...', '.....e.....', '....Ee.....']);
  ic('windmill', ['W.........W', '.W.......W.', '..W.....W..', '...W...W...', '....WxW....', '.....x.....', '....WxW....', '...W.T.W...', '..W.TTT.W..', '.W..TtT..W.', 'W...TtT...W', '...TTtTT...']);
  ic('drop', ['....C....', '....C....', '...CBC...', '...CBB...', '..CBBBB..', '.CCBBBBB.', '.CBBBBBb.', '.CWBBBBb.', '.CBBBBbb.', '..BBBbb..', '...bbb...']);
  ic('palm', ['..EE..EEE..', '.EeeEEeeeE.', 'E.eEeEeE.E.', '...EetE....', '..E.tt.E...', '....tT.....', '....tT.....', '.....tT....', '.....tT....', 'aaaaattaaaa', '.aaaaaaaaa.']);
  var MOON = ['....YYYY...', '..YYYV.....', '.YYVV......', '.YVV.......', 'YYVV.......', 'YYVV.......', 'YYVVV......', '.YYVVV....Y', '.YYYVVVVYYY', '..YYYYYYYY.', '....YYYY...'];
  ic('moon_gold', MOON);
  ic('moon_purple', MOON, { Y: 'P', V: 'A' });
  ic('fullmoon', ['...VVVVV...', '..VVVVVVV..', '.VVVYVVVVV.', '.VVYYVVVVV.', 'VVVVVVVYVVV', 'VVVVVVVVVVV', 'VVVVVVVVYVV', '.VVYVVVVVV.', '.VVVVVVVVV.', '..VVVVVVV..', '...VVVVV...']);
  ic('wheat', ['...Y...', '..YVY..', '.Y.Y.Y.', '.VYVYV.', '.Y.Y.Y.', '.VYVYV.', '.Y.y.Y.', '..Yyy..', '...y...', '...y...', '..yy...']);
  ic('key', ['..YYYY..', '.YY..YY.', '.Y....Y.', '.YY..YY.', '..YYYY..', '....YY..', '....Yy..', '....YYYY', '....Yy..', '....YYY.', '....Yy..']);
  ic('flame', ['....R.....', '...RR.....', '...RRR..R.', '..RROR.RR.', '.RROORRRR.', '.ROOYORRR.', 'RROYYOORR.', 'RROYVYORR.', 'RROYVYOR..', '.RROYOR...', '..RRRR....']);
  ic('house', ['....RR.....', '...RRRR.x..', '..RRrRRRx..', '.RRrrrRRR..', 'RRrrrrrRRR.', '.aaaaaaaa..', '.aaYYaata..', '.aaYYaata..', '.aaaaatta..', '.ffffftff..']);
  ic('pennant', ['x..........x', 'xRRRxBBBxEEx', '.RRR.BBB.EE.', '..R...B...E.', '............', 'x..........x', 'xYYYxMMMxCCx', '.YYY.MMM.CC.', '..Y...M...C.']);
  var MAP = ['.aaa.aaa.aa.', 'aaaafaaafaaa', 'aEEafaBBfaaa', 'aEaafaaBfaRa', 'aaaafxaafaaa', 'aaxxfaaafxaa', 'axaafaaaxfaa', 'aaaafEEafaaa', 'aaa.aaaa.aaa'];
  ic('map', MAP);
  ic('map_night', MAP, { a: '6', f: '5', E: 'J', B: 'C', x: 'V', R: 'Y' });
  ic('owl', ['.t.......t.', '.tt.....tt.', '.ttttttttt.', '.tWWWtWWWt.', '.tW0WtW0Wt.', '.tWWWyWWWt.', '.tttyyyttt.', '.tTtTtTtTt.', '.tTtTtTtTt.', '..ttttttt..', '..y.y.y.y..']);
  ic('sunrise', ['.....Y.....', '.Y...Y...Y.', '..Y.....Y..', '....YYY....', '...YVVVY...', 'Y.YVVVVVY.Y', '..YVVVVVY..', 'BBBBBBBBBBB', 'bbCbbbbCbbb', 'bbbbbCbbbbb']);
  ic('pack', ['....xxxx...', '...x....x..', '..TTTTTTTT.', '.TTtttttTTt', '.TtYYYYYtTt', '.TtYtttYtTt', '.TtttttttTt', '.TtTTTTTtTt', '.TtTyyTTtTt', '.TtTTTTTtTt', '..tttttttt.']);
  ic('hands', ['.EE.......BB.', '.EEE.....BBB.', '..SSS...SSS..', '...SSSSSSS...', '...SSsSsSS...', '....SSsSS....', '.....SSS.....', '......Y......', '.....YVY.....', '......Y......']);
  ic('sun', ['.....Y.....', '.Y...Y...Y.', '..Y.....Y..', '....VVV....', '...VVVVV...', 'YY.VVVVV.YY', '...VVVVV...', '....VVV....', '..Y.....Y..', '.Y...Y...Y.', '.....Y.....']);
  ic('potion', ['...xxx...', '...wWw...', '...wWw...', '..wWWWw..', '.wWWWWWw.', 'wMMMMMMMw', 'wMmMMMMMw', 'wMMMMmMMw', 'wMMMMMMMw', '.wwwwwww.']);
  ic('herbs', ['..E....E....', '.ELE..ELE...', '.EeE..EeE.E.', '..e.EE.e.ELE', '..e.ELEe.EeE', '..e.Eee...e.', '...eeee..e..', '....Ree.e...', '....RRee....', '.....e......']);
  ic('onsen', ['..W..W..W..', '.W..W..W...', '..W..W..W..', '.W..W..W...', '...........', 'gCCCCCCCCCg', 'gCcCCCCcCCg', '.gCCCCCCCg.', '..ggggggg..']);
  var CHEST = ['.yyyyyyyyyy.', 'yTTTTTTTTTTy', 'yTTTTTTTTTTy', 'yyyyyYYyyyyy', 'yttttYVtttty', 'yttttYYtttty', 'ytttttttttty', 'yyyyyyyyyyyy'];
  ic('chest', CHEST);
  ic('chest_old', CHEST, { y: 'G', Y: 'g', V: 'w', T: 't', t: 'x' });
  (function () { var g = new G(16, 16); g.put(4, 2, CHEST.map(function (r) { return r.slice(0, 10); }), { y: 'z', T: 't', t: 'x', Y: 'y', V: 'Y' }); g.rect(2, 6, 12, 8, '3'); g.put(2, 6, CHEST); put('chest2', g); })();   // 宝箱が2つ
  ic('chest_open', ['.yTTTTTTTTy.', '.yyyyyyyyyy.', '..V.Y.V.Y...', '.YVYVYVYVYV.', 'yyyyyYYyyyyy', 'yttttYVtttty', 'yttttYYtttty', 'ytttttttttty', 'yyyyyyyyyyyy']);
  ic('loupe', ['...wwww....', '..wCCCCw...', '.wCCWCCCw..', '.wCWCCCCw..', '.wCCCCCCw..', '.wCCCCCCw..', '..wCCCCw...', '...wwwwx...', '.......xx..', '........xx.', '.........xx']);
  ic('egg', ['...aaaa...', '..aWWaaa..', '.aWWaaaaa.', '.aWaaJaaa.', 'aaaaaaaaaa', 'aaJaaaaaJa', 'aaaaaaaaaf', 'aaaaJaaaff', '.aaaaaaff.', '..affff...']);
  ic('dragon_small', ['..h.....h..', '.jj....jj..', '.jJjjjjJj..', '.jjjjjjjjj.', 'jjW0jjjW0jj', 'jjjjjjjjjjj', 'jjjaaaaajjj', '.jjaa0aajj.', '..hjjjjjh..']);
  ic('dragon_wing', ['........hh.', '......hhjM.', '....hhjjMM.', '...hjjMMMj.', '..hjjMMMjM.', '.hjjMMjjMM.', '.hjMMjjMMj.', 'hjjMjjMMj..', 'hjj.hjMj...', 'hj...hj....', 'h....h.....']);
  ic('heart', ['.RR...RR.', 'RFFR.RRRR', 'RFRRRRRRR', 'RRRRRRRRR', 'RRRRRRRRR', '.RRRRRRR.', '..RRRRR..', '...RRR...', '....R....']);
  ic('book', ['bbbbbbbbb.', 'bBBBBBBBbW', 'bBBYYYBBbW', 'bBBYBYBBbW', 'bBBYYYBBbW', 'bBBBBBBBbW', 'bBBBBBBBbW', 'bBBBBBBBbW', 'bbbbbbbbbW', '.WWWWWWWWW']);
  ic('book_open', ['.WWWW..WWWW.', 'WWWWWWWWWWWW', 'WxxxxWWxxxxW', 'WWWWWWWWWWWW', 'WxxxxWWxxxxW', 'WWWWWWWWWWWW', 'WxxxWWWWxxxW', 'wWWWWwwWWWWw', '.wwww..wwww.']);
  ic('books', ['.RRRRRRRR..', '.RrrrrrWR..', '.RRRRRRRR..', 'BBBBBBBBB..', 'BWbbbbbbB..', 'BBBBBBBBB..', '.EEEEEEEEE.', '.EeeeeeeWE.', '.EEEEEEEEE.']);
  ic('shard1', ['....V....', '...VVY...', '...VYY...', '..VVYYY..', '..VYYYy..', '.VVYYYyy.', '.VYYYYyy.', '..YYYyy..', '...Yyy...', '....y....']);
  ic('shard3', ['..V.....C..', '.VY....CB..', '.VYy...CBb.', '.YYy...BBb.', '..y..M..b..', '....MMm....', '....Mmm....', '...MMmm....', '....mm.....']);
  ic('head1', ['...tttt...', '..tttttt..', '..tSSSSt..', '..S0SS0S..', '..SSSSSS..', '...SkkS...', '.EEEEEEEE.', 'EEEeEEeEEE', 'EEEeEEeEEE']);
  ic('head3', ['....ttt....', '....SSS....', '.xx.SSS.OO.', '.SS.BBB.SS.', '.SS.BBB.SS.', 'EEEEBBBRRRR', 'EEEEBBBRRRR']);
  ic('quill', ['.........WW', '.......WWWw', '......WWWw.', '.....WWWw..', '....WWWw...', '...wWWw....', '...xww.....', '..x........', '.x.........', '1..........']);
  ic('ledger', ['xxxxxxxxx', 'xWWWWWWWx', 'xWggggWWx', 'xWWWWWWWx', 'xWggggEWx', 'xWWWWEEWx', 'xWgEgEWWx', 'xWWWEWWWx', 'xWWWWWWWx', 'xxxxxxxxx']);
  ic('question', ['..YYYYY..', '.YY...YY.', '.YY...YY.', '......YY.', '.....YY..', '....YY...', '....YY...', '.........', '....YY...', '....YY...']);
  ic('calendar', ['.x.....x..', 'RRRRRRRRRR', 'RRRRRRRRRR', 'WWWWWWWWWW', 'WgWgWgWgWW', 'WWWWWWWWWW', 'WgWgWRWgWW', 'WWWWWWWWWW', 'WgWgWgWWWW', 'wwwwwwwwww']);
  ic('cake', ['....V.....', '....O.....', '....W.....', '.MMMMMMMM.', '.MWMMWMMW.', '.WWWWWWWW.', 'aaaaaaaaaa', 'aRaaRaaRaa', 'aaaaaaaaaa', 'ffffffffff']);
  ic('note', ['...WWWWWW', '...WWWWWW', '...W....W', '...W....W', '...W....W', '...W....W', '.WWW..WWW', 'WWWW.WWWW', 'WWW..WWW.']);
  ic('card', ['yyyyyyyyyyyy', 'yaaaaaaaaaay', 'yattaxxxxxay', 'yaSSaaaaaaay', 'yaEEaxxxxaay', 'yaaaaaaaaaay', 'yaYaxxxxxxay', 'yaaaaaaaaaay', 'yyyyyyyyyyyy']);
})();
