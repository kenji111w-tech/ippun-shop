/* 1分酒場の 絵（KYUPPO WORKS 設定書 v1・大人＝ダーク）：お客さん 6人・品書き 9品・店主キュッポ・タイトルの 店の 絵。
   ルール：輪郭は こげ茶 #5A3E2B（大きさの 2.6%）・黒（#000）は 使わない・ツヤは 左上の 白だ円（45%）・光は 左上から。
   絵文字は 使わない（端末で 形が 変わるため）。すべて SVG の 文字で 返す（外の ファイルなし） */
(function () {
  'use strict';
  var L = '#5A3E2B', INK = '#3A2630', BLUSH = '#F08C8C';
  function gloss(x, y, rx, ry, op) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="#fff" opacity="' + (op || 0.45) + '" transform="rotate(-36 ' + x + ' ' + y + ')"/>'; }
  function st(w) { return ' stroke="' + L + '" stroke-width="' + (w || 2.6) + '" stroke-linejoin="round" stroke-linecap="round"'; }
  function ln(d, w, c) { return '<path d="' + d + '" fill="none" stroke="' + (c || INK) + '" stroke-width="' + (w || 2.6) + '" stroke-linecap="round" stroke-linejoin="round"/>'; }

  /* ---------------- お客さん（常連 6人）：名前と 性格 ----------------
     0 課長の 田中さん（まじめ・メガネ・紺の スーツに 赤い ネクタイ）
     1 親方の 源さん（大工・ねじり はちまき・太い まゆ・ひげの そりあと）
     2 ご隠居（白い 口ひげ・てっぺんは つるり・抹茶色の 羽織）
     3 先輩の 美咲さん（ボブの 髪・金の 耳かざり・ワイン色の ブラウス）
     4 バンドマンの ジン（長い 髪を うしろで 結ぶ・あごひげ・黒い 革の 上着）
     5 社長（オールバックの 銀髪・ふっくら・金の ネクタイ・ベージュの スーツ） */
  var CAST = [
    { name: '課長', skin: '#F2C9A0', hair: '#2E2A33', suit: '#2C3A5A', shirt: '#EEF0F2', tie: '#B23A3A', kind: 'kacho' },
    { name: '親方', skin: '#D9A070', hair: '#3B2A20', suit: '#8C6A3E', shirt: '#E8DCC4', tie: null, kind: 'oyakata' },
    { name: 'ご隠居', skin: '#EFC8A2', hair: '#DADADA', suit: '#5E7A4A', shirt: '#F3EBDD', tie: null, kind: 'inkyo' },
    { name: '先輩', skin: '#F6D2B2', hair: '#5A3428', suit: '#A8324A', shirt: '#F3EBDD', tie: null, kind: 'senpai' },
    { name: 'バンドマン', skin: '#E3B48A', hair: '#2B2430', suit: '#3A3440', shirt: '#C9B8A0', tie: null, kind: 'band' },
    { name: '社長', skin: '#F0C49C', hair: '#B9BCC4', suit: '#CDB894', shirt: '#F7F3EA', tie: '#E9B949', kind: 'shacho' }
  ];
  // mood：0 にこにこ（待っている）・1 ふつう・2 イライラ／'served' よろこぶ・'wrong' おこる・'leave' ぷいっと 帰る
  function face(mood, look) {
    var P = CAST[((look % CAST.length) + CAST.length) % CAST.length], k = P.kind;
    var m = mood === 0 ? 'happy' : mood === 1 ? 'normal' : mood === 2 ? 'annoyed' : mood;
    var s = '<svg viewBox="0 0 100 100" class="face-svg" aria-hidden="true" data-mood="' + m + '" data-look="' + k + '">';
    // 体（肩・服）
    var wide = k === 'shacho' ? 6 : 0;
    s += '<path d="M' + (6 - wide) + ' 101 C' + (8 - wide) + ' 80 28 71 50 71 C72 71 ' + (92 + wide) + ' 80 ' + (94 + wide) + ' 101Z" fill="' + P.suit + '"' + st() + '/>';
    if (k === 'kacho' || k === 'shacho') {
      s += '<path d="M39 72 L50 92 L61 72Z" fill="' + P.shirt + '"' + st(2) + '/>';
      s += '<path d="M46.5 76 L53.5 76 L55.5 95 L50 100 L44.5 95Z" fill="' + P.tie + '"' + st(1.8) + '/>';
      s += '<path d="M39 72 L32 84 L44 82Z M61 72 L68 84 L56 82Z" fill="' + P.suit + '"' + st(1.8) + '/>';
    } else if (k === 'oyakata') {
      s += '<path d="M38 72 L50 98 L62 72" fill="' + P.shirt + '"' + st(2) + '/><path d="M30 86 h10 M60 86 h10" stroke="#6E5230" stroke-width="2.2" stroke-linecap="round"/>';
    } else if (k === 'inkyo') {
      s += '<path d="M40 72 L54 100 M60 72 L46 100" fill="none"' + st(2.2) + '/><path d="M40 72 L50 88 L60 72Z" fill="' + P.shirt + '"' + st(1.8) + '/>';
    } else if (k === 'senpai') {
      s += '<path d="M40 72 Q50 84 60 72" fill="' + P.shirt + '"' + st(1.8) + '/>';
    } else if (k === 'band') {
      s += '<path d="M40 72 L50 86 L60 72Z" fill="' + P.shirt + '"' + st(1.8) + '/><path d="M40 72 L33 92 M60 72 L67 92" fill="none" stroke="#5B5462" stroke-width="2.4"/><circle cx="31" cy="90" r="1.8" fill="#C9C2B4"/>';
    }
    s += gloss(24, 84, 7, 3, 0.18);
    // うしろの 髪（先輩・バンドマン）
    if (k === 'senpai') s += '<path d="M24 46 C20 20 80 20 76 46 L78 66 Q70 70 66 62 L34 62 Q30 70 22 66Z" fill="' + P.hair + '"' + st() + '/>';
    if (k === 'band') s += '<path d="M25 44 C22 22 78 22 75 44 L76 60 Q72 66 68 60 L32 60 Q28 66 24 60Z" fill="' + P.hair + '"' + st() + '/>';
    // 首・耳・顔
    s += '<path d="M42 60 h16 v14 q-8 4 -16 0Z" fill="' + P.skin + '"' + st(2) + '/>';
    var red = (m === 'wrong' || m === 'leave') ? 1 : 0;
    s += '<ellipse cx="25.5" cy="47" rx="4.5" ry="6" fill="' + P.skin + '"' + st(2) + '/><ellipse cx="74.5" cy="47" rx="4.5" ry="6" fill="' + P.skin + '"' + st(2) + '/>';
    var jaw = k === 'shacho' ? '<path d="M27 46 C27 22 73 22 73 46 C73 64 64 73 50 73 C36 73 27 64 27 46Z"' : '<ellipse cx="50" cy="45" rx="23.5" ry="26"';
    s += jaw + ' fill="' + P.skin + '"' + st() + '/>';
    if (red) s += (k === 'shacho' ? '<path d="M27 46 C27 22 73 22 73 46 C73 64 64 73 50 73 C36 73 27 64 27 46Z"' : '<ellipse cx="50" cy="45" rx="23.5" ry="26"') + ' fill="#E8392E" opacity=".16"/>';
    if (k === 'oyakata') s += '<path d="M32 58 Q50 76 68 58 Q66 70 50 72 Q34 70 32 58Z" fill="#7A5A44" opacity=".28"/>';
    // 前髪・頭
    if (k === 'kacho') s += '<path d="M26 42 C23 16 77 14 74 40 C70 30 62 25 52 26 C44 26 40 30 36 28 C32 32 28 36 26 42Z" fill="' + P.hair + '"' + st() + '/>';
    if (k === 'oyakata') {
      s += '<path d="M27 38 C27 18 73 18 73 38 C66 32 34 32 27 38Z" fill="' + P.hair + '"' + st() + '/>';
      s += '<path d="M25 34 Q50 26 75 34 L75 40 Q50 32 25 40Z" fill="#F3EBDD"' + st(2) + '/><path d="M33 31 l5 7 M43 28.5 l5 7 M53 28.5 l5 7 M63 30 l5 7" stroke="#2F6FB0" stroke-width="2.2"/>';
      s += '<path d="M74 35 q8 -4 9 3 q-6 0 -9 1Z" fill="#F3EBDD"' + st(1.6) + '/>';
    }
    if (k === 'inkyo') s += '<path d="M24 50 C22 36 28 30 31 30 C30 38 31 44 32 50Z M76 50 C78 36 72 30 69 30 C70 38 69 44 68 50Z" fill="' + P.hair + '"' + st(2) + '/>';
    if (k === 'senpai') s += '<path d="M26 44 C24 20 76 20 74 44 C68 36 62 30 54 30 C50 36 40 40 30 40 Z" fill="' + P.hair + '"' + st() + '/><circle cx="26" cy="56" r="2.6" fill="#E9B949"' + st(1.2) + '/><circle cx="74" cy="56" r="2.6" fill="#E9B949"' + st(1.2) + '/>';
    if (k === 'band') s += '<path d="M26 44 C24 18 76 18 74 44 C72 32 60 26 50 32 C40 26 28 32 26 44Z" fill="' + P.hair + '"' + st() + '/>';
    if (k === 'shacho') s += '<path d="M27 40 C26 18 74 18 73 40 C70 30 64 26 50 26 C36 26 30 30 27 40Z" fill="' + P.hair + '"' + st() + '/><path d="M36 26 q14 -6 28 0 M38 30 q12 -5 24 0" fill="none" stroke="#8E929C" stroke-width="1.4"/>';
    // ツヤ（左上）
    s += k === 'inkyo' ? gloss(38, 27, 7, 3.6, 0.6) : gloss(37, 31, 4.5, 2.2, 0.22);
    // 目・まゆ・口（表情）
    var ex = [40, 60], ey = 46;
    var brow = k === 'oyakata' ? 3.6 : k === 'senpai' ? 1.8 : 2.4, bc = k === 'inkyo' ? '#BDBDBD' : P.hair === '#B9BCC4' ? '#8E929C' : INK;
    var blush = m === 'served' ? 0.7 : m === 'happy' ? 0.45 : 0;
    if (blush) s += '<ellipse cx="33" cy="55" rx="5" ry="3" fill="' + BLUSH + '" opacity="' + blush + '"/><ellipse cx="67" cy="55" rx="5" ry="3" fill="' + BLUSH + '" opacity="' + blush + '"/>';
    if (m === 'happy' || m === 'served') {
      ex.forEach(function (x) { s += ln('M' + (x - 5) + ' ' + (ey + 1) + ' Q' + x + ' ' + (ey - 5) + ' ' + (x + 5) + ' ' + (ey + 1), 2.8); });
      ex.forEach(function (x, i) { var d = i ? 1 : -1; s += ln('M' + (x - 5) + ' ' + (ey - 9) + ' Q' + x + ' ' + (ey - 12) + ' ' + (x + 5) + ' ' + (ey - 9), brow, bc); });
    } else if (m === 'normal') {
      ex.forEach(function (x) { s += '<ellipse cx="' + x + '" cy="' + ey + '" rx="2.7" ry="3.3" fill="' + INK + '"/><circle cx="' + (x - 0.9) + '" cy="' + (ey - 1.2) + '" r="1" fill="#fff"/>'; });
      ex.forEach(function (x) { s += ln('M' + (x - 5) + ' ' + (ey - 8) + ' L' + (x + 5) + ' ' + (ey - 8.5), brow, bc); });
    } else if (m === 'annoyed') {
      ex.forEach(function (x) { s += '<path d="M' + (x - 4) + ' ' + (ey - 0.5) + ' h8 a4 3.6 0 0 1 -8 0Z" fill="' + INK + '"/>'; });
      ex.forEach(function (x, i) { var d = i ? -1 : 1; s += ln('M' + (x - 6 * d) + ' ' + (ey - 10) + ' L' + (x + 4 * d) + ' ' + (ey - 6), brow, bc); });
      s += '<path d="M66 26 l3 -3 m-1.5 6 l5 -1.5 m-6.5 -2.5 l1.5 -5" stroke="#E8392E" stroke-width="2.2" stroke-linecap="round"/>';
    } else if (m === 'wrong') {
      ex.forEach(function (x) { s += '<circle cx="' + x + '" cy="' + (ey + 0.5) + '" r="2.2" fill="' + INK + '"/>'; });
      ex.forEach(function (x, i) { var d = i ? -1 : 1; s += ln('M' + (x - 7 * d) + ' ' + (ey - 12) + ' L' + (x + 5 * d) + ' ' + (ey - 6), brow + 0.6, bc); });
      s += '<path d="M76 12 q6 4 4 10 q6 -2 10 2 M80 10 q2 -6 8 -6" fill="none" stroke="#E8392E" stroke-width="2.6" stroke-linecap="round"/>';
    } else if (m === 'leave') {
      ex.forEach(function (x) { s += ln('M' + (x - 5) + ' ' + (ey - 1) + ' Q' + x + ' ' + (ey + 3) + ' ' + (x + 5) + ' ' + (ey - 1), 2.8); });
      ex.forEach(function (x, i) { var d = i ? -1 : 1; s += ln('M' + (x - 6 * d) + ' ' + (ey - 11) + ' L' + (x + 4 * d) + ' ' + (ey - 7), brow, bc); });
      s += '<g fill="#F3EBDD" opacity=".85"' + st(1.4) + '><ellipse cx="84" cy="28" rx="6" ry="4"/><ellipse cx="90" cy="20" rx="4" ry="3"/></g>';
    }
    // 鼻
    s += ln('M50 ' + (ey + 3) + ' q-2 4 1 5', 1.8, '#B07850');
    // 口ひげ・あごひげ（ご隠居・バンドマン）
    var my = 60;
    if (k === 'inkyo') s += '<path d="M38 57 Q44 53 50 56 Q56 53 62 57 Q60 61 54 59 Q50 61 46 59 Q40 61 38 57Z" fill="#F3F3F3"' + st(1.6) + '/>';
    if (k === 'band') s += '<path d="M43 66 Q50 74 57 66 Q55 71 50 72 Q45 71 43 66Z" fill="' + P.hair + '"' + st(1.4) + '/>';
    if (k === 'inkyo') my = 63;
    // 口
    if (m === 'happy') s += ln('M43 ' + my + ' Q50 ' + (my + 6) + ' 57 ' + my, 2.6);
    else if (m === 'normal') s += ln('M45 ' + (my + 1) + ' Q50 ' + (my + 2.5) + ' 55 ' + (my + 1), 2.4);
    else if (m === 'served') s += '<path d="M41 ' + (my - 1) + ' Q50 ' + (my - 1) + ' 59 ' + (my - 1) + ' Q57 ' + (my + 9) + ' 50 ' + (my + 9) + ' Q43 ' + (my + 9) + ' 41 ' + (my - 1) + 'Z" fill="#B8404E" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/><path d="M45 ' + (my + 5) + ' Q50 ' + (my + 2) + ' 55 ' + (my + 5) + ' Q50 ' + (my + 9) + ' 45 ' + (my + 5) + 'Z" fill="#FF9AAE"/>';
    else if (m === 'annoyed') s += ln('M43 ' + (my + 2) + ' q3.5 -3 7 0 q3.5 3 7 0', 2.4);
    else if (m === 'wrong') s += '<rect x="44" y="' + (my - 2) + '" width="12" height="8" rx="4" fill="#B8404E" stroke="' + INK + '" stroke-width="2.2"/>';
    else if (m === 'leave') s += ln('M45 ' + (my + 2) + ' Q50 ' + (my - 2) + ' 55 ' + (my + 2), 2.4);
    // メガネ（課長）— 目の 上に
    if (k === 'kacho') s += '<g fill="#fff" fill-opacity=".14" stroke="' + INK + '" stroke-width="1.8"><rect x="32" y="40" width="16" height="11" rx="4"/><rect x="52" y="40" width="16" height="11" rx="4"/></g><path d="M48 45 h4 M32 44 l-6 -1 M68 44 l6 -1" stroke="' + INK + '" stroke-width="1.6"/><path d="M34 42 l4 4" stroke="#fff" stroke-width="1.4" opacity=".7"/>';
    // ひげの そりあと（親方）
    if (k === 'oyakata') s += '<g fill="#5A3E2B" opacity=".35"><circle cx="40" cy="66" r=".8"/><circle cx="44" cy="68" r=".8"/><circle cx="56" cy="68" r=".8"/><circle cx="60" cy="66" r=".8"/><circle cx="50" cy="69" r=".8"/></g>';
    return s + '</svg>';
  }

  /* ---------------- 品書き 9品（48 の 箱・左上から 光） ---------------- */
  var G = function (x, y, rx, ry) { return gloss(x, y, rx, ry, 0.5); };
  var IC = {
    beer: '<rect x="11" y="13" width="22" height="28" rx="4" fill="#F0B43C"' + st(1.4) + '/><path d="M33 19 h4 a5 5 0 0 1 5 5 v6 a5 5 0 0 1 -5 5 h-4" fill="none"' + st(2.6) + '/><path d="M33 19 h4 a5 5 0 0 1 5 5 v6 a5 5 0 0 1 -5 5 h-4" fill="none" stroke="#F3EBDD" stroke-width="1" opacity=".4"/>' +
      '<path d="M9 15 q2 -8 9 -6 q4 -5 10 -1 q7 -3 8 5 q1 4 -3 4 h-21 q-4 0 -3 -2Z" fill="#FFF8E8"' + st(1.4) + '/><circle cx="18" cy="27" r="1.2" fill="#fff" opacity=".7"/><circle cx="24" cy="33" r="1" fill="#fff" opacity=".7"/><circle cx="21" cy="22" r=".8" fill="#fff" opacity=".7"/>' + G(15, 22, 2, 5),
    edamame: '<ellipse cx="24" cy="36" rx="19" ry="6" fill="#E9E2D4"' + st(1.4) + '/><g' + st(1.3) + '><path d="M10 30 q6 -14 18 -12 q-2 6 -8 9 q-5 3 -10 3Z" fill="#6DB24A"/><path d="M18 33 q10 -14 22 -8 q-4 6 -10 7 q-7 2 -12 1Z" fill="#7CC25A"/><path d="M14 26 q4 -12 14 -14 q0 6 -5 10 q-4 3 -9 4Z" fill="#5EA03E"/></g><g fill="#A8DA84"><circle cx="18" cy="24" r="1.6"/><circle cx="22" cy="21.5" r="1.6"/><circle cx="28" cy="28" r="1.6"/><circle cx="33" cy="27" r="1.6"/></g>' + G(16, 22, 3, 1.4),
    karaage: '<ellipse cx="24" cy="37" rx="19" ry="6" fill="#E9E2D4"' + st(1.4) + '/><path d="M8 34 q6 -10 14 -4 q-6 6 -14 4Z" fill="#7CC25A"' + st(1.1) + '/><g' + st(1.4) + '><path d="M12 30 q-2 -9 6 -11 q7 -2 9 5 q2 8 -6 9 q-7 1 -9 -3Z" fill="#C97A2C"/><path d="M24 31 q-1 -10 8 -11 q8 0 8 7 q0 7 -8 7 q-7 0 -8 -3Z" fill="#D88A34"/><path d="M17 22 q0 -9 8 -9 q7 1 6 8 q-1 6 -8 6 q-6 -1 -6 -5Z" fill="#E09A3E"/></g><path d="M34 33 l6 -6 a6 6 0 0 1 2 8Z" fill="#F5E04A"' + st(1.1) + '/>' + G(21, 17, 3, 1.6) + G(29, 24, 2.5, 1.3),
    yakitori: '<path d="M6 42 L42 8" stroke="#D9B98A" stroke-width="2.4" stroke-linecap="round"/><path d="M6 42 L42 8" stroke="' + L + '" stroke-width=".8" opacity=".5"/><g' + st(1.4) + '><rect x="10" y="26" width="11" height="9" rx="3" fill="#A8582A" transform="rotate(-43 15 30)"/><rect x="18" y="18" width="11" height="9" rx="3" fill="#B8662E" transform="rotate(-43 23 22)"/><path d="M22 20 l6 -4 l4 4 l-5 5Z" fill="#7CC25A" opacity="0"/><rect x="26" y="10" width="11" height="9" rx="3" fill="#A8582A" transform="rotate(-43 31 14)"/></g><path d="M13 31 l3 -3 M21 23 l3 -3 M29 15 l3 -3" stroke="#5A2E14" stroke-width="1.3" opacity=".6"/>' + G(14, 27, 2.4, 1.2) + G(22, 19, 2.4, 1.2) + G(30, 11, 2.4, 1.2),
    highball: '<path d="M13 9 h22 l-2 32 a3 3 0 0 1 -3 3 h-12 a3 3 0 0 1 -3 -3Z" fill="#F3EBDD" fill-opacity=".25"' + st(1.4) + '/><path d="M14.4 17 h19.2 l-1.5 23.5 a2.5 2.5 0 0 1 -2.5 2.5 h-11.2 a2.5 2.5 0 0 1 -2.5 -2.5Z" fill="#E7A83C" opacity=".9"/><g fill="#fff" fill-opacity=".55" stroke="#fff" stroke-opacity=".8" stroke-width=".9"><rect x="16.5" y="19" width="8" height="8" rx="1.5" transform="rotate(12 20 23)"/><rect x="23" y="26" width="8" height="8" rx="1.5" transform="rotate(-10 27 30)"/></g><circle cx="20" cy="37" r="1" fill="#fff" opacity=".8"/><circle cx="27" cy="39" r=".8" fill="#fff" opacity=".8"/><path d="M31 17 L39 6" stroke="#3FB8A8" stroke-width="2" stroke-linecap="round"/><path d="M30 14 a5 5 0 0 1 9 -1" fill="#F5E04A"' + st(1.1) + '/>' + G(16, 14, 1.6, 4),
    oolong: '<path d="M13 9 h22 l-2 32 a3 3 0 0 1 -3 3 h-12 a3 3 0 0 1 -3 -3Z" fill="#F3EBDD" fill-opacity=".25"' + st(1.4) + '/><path d="M14.2 14 h19.6 l-1.6 26.5 a2.5 2.5 0 0 1 -2.5 2.5 h-11.2 a2.5 2.5 0 0 1 -2.5 -2.5Z" fill="#8A4A22"/><g fill="#fff" fill-opacity=".45" stroke="#fff" stroke-opacity=".7" stroke-width=".9"><rect x="17" y="16" width="8" height="8" rx="1.5" transform="rotate(14 21 20)"/><rect x="24" y="20" width="7" height="7" rx="1.5" transform="rotate(-12 27 23)"/></g>' + G(16, 16, 1.6, 4),
    sashimi: '<ellipse cx="24" cy="36" rx="20" ry="7" fill="#2F4A8A"' + st(1.4) + '/><ellipse cx="24" cy="35" rx="15" ry="4.5" fill="#E9E2D4" opacity=".9"/><path d="M8 32 q4 -8 12 -6 q-4 6 -12 6Z" fill="#4F9E55"' + st(1) + '/><g' + st(1.2) + '><path d="M14 33 q2 -10 10 -12 q2 5 -2 10 q-3 3 -8 2Z" fill="#E8565A"/><path d="M20 34 q3 -11 11 -12 q2 6 -2 10 q-3 3 -9 2Z" fill="#F0666A"/><path d="M27 34 q3 -10 11 -10 q1 6 -3 9 q-3 2 -8 1Z" fill="#F3EBDD"/></g><path d="M18 30 l4 -5 M25 30 l4 -5" stroke="#fff" stroke-width="1" opacity=".55"/><circle cx="37" cy="36" r="2.3" fill="#9DCE5C"' + st(1) + '/>' + G(20, 26, 2.5, 1.2),
    tsukune: '<path d="M8 44 L40 6" stroke="#D9B98A" stroke-width="2.4" stroke-linecap="round"/><g' + st(1.4) + '><circle cx="16" cy="34" r="6.2" fill="#9A5228"/><circle cx="23.5" cy="25" r="6.2" fill="#A85C2C"/><circle cx="31" cy="16" r="6.2" fill="#9A5228"/></g><path d="M12 34 q4 3 8 -1 M19.5 25 q4 3 8 -1 M27 16 q4 3 8 -1" fill="none" stroke="#E9B949" stroke-width="1.4" opacity=".7"/>' + G(14, 31, 2.2, 1.4) + G(21.5, 22, 2.2, 1.4) + G(29, 13, 2.2, 1.4),
    sake: '<path d="M14 8 h8 v4 q8 6 8 16 q0 13 -12 13 q-12 0 -12 -13 q0 -10 8 -16Z" fill="#F3EBDD"' + st(1.4) + '/><path d="M10 26 h16" stroke="#2F4A8A" stroke-width="3"/><path d="M28 34 h12 l-1.5 7 a2 2 0 0 1 -2 1.6 h-5 a2 2 0 0 1 -2 -1.6Z" fill="#F3EBDD"' + st(1.4) + '/><ellipse cx="34" cy="34.5" rx="5" ry="1.2" fill="#E9D9A8"/><circle cx="34" cy="38.5" r="1.6" fill="none" stroke="#2F4A8A" stroke-width="1.2"/>' + G(12, 18, 1.8, 4.5)
  };
  function icon(id, cls) {
    return '<svg viewBox="0 0 48 48" class="' + (cls || 'ico-item') + '" aria-hidden="true">' + (IC[id] || '') + '</svg>';
  }

  /* ---------------- 店主キュッポ（共通リグ＋ちょうネクタイ） ---------------- */
  function kyuppo(faceName, size) {
    if (!window.KyuppoRig) return '';
    var s = window.KyuppoRig.svg(faceName || 'normal', { size: size || 120 });
    var tie = '<g stroke="' + L + '" stroke-width="2.4" stroke-linejoin="round"><path d="M60 110 L47 104 L47 116Z M60 110 L73 104 L73 116Z" fill="#A8324A"/><circle cx="60" cy="110" r="3.4" fill="#C8455E"/></g>';
    return s.replace(/<\/g><\/svg>$/, tie + '</g></svg>');
  }
  function kyuppoURI(faceName) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(kyuppo(faceName, 120)); }
  function kyuppoImg(faceName, cls) {   // <img> で 入れる（リグの 番号「1」が innerText に まざらないように）
    if (!window.KyuppoRig) return '';
    return '<img class="' + (cls || 'kyu-master') + '" alt="" src="' + kyuppoURI(faceName) + '">';
  }

  /* ---------------- タイトルの 店の 絵（300×160） ---------------- */
  function hero() {
    var s = '<svg viewBox="0 0 300 160" aria-hidden="true"><defs>' +
      '<radialGradient id="hl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFD58A"/><stop offset=".55" stop-color="#E9893C"/><stop offset="1" stop-color="#A8324A"/></radialGradient>' +
      '<radialGradient id="hg" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#E9B949" stop-opacity=".45"/><stop offset="1" stop-color="#E9B949" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="hw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A2236"/><stop offset="1" stop-color="#1A1524"/></linearGradient>' +
      '<linearGradient id="hc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8A5A34"/><stop offset="1" stop-color="#4A2E1C"/></linearGradient></defs>' +
      '<rect width="300" height="160" fill="url(#hw)"/>';
    // うしろの たな と びん
    s += '<rect x="96" y="40" width="200" height="4" fill="#5A3E2B"/><rect x="96" y="76" width="200" height="4" fill="#5A3E2B"/>';
    var cols = ['#3FB8A8', '#A8324A', '#E9B949', '#6DB24A', '#C97A2C', '#8E7CC3', '#F3EBDD'];
    for (var i = 0; i < 11; i++) {
      var x = 104 + i * 18, h = 20 + (i * 7) % 11, c = cols[i % cols.length];
      s += '<g opacity=".85"><rect x="' + x + '" y="' + (40 - h) + '" width="10" height="' + h + '" rx="3" fill="' + c + '" stroke="' + L + '" stroke-width="1.2"/><rect x="' + (x + 3) + '" y="' + (40 - h - 6) + '" width="4" height="7" fill="' + c + '" stroke="' + L + '" stroke-width="1"/><rect x="' + (x + 1.5) + '" y="' + (40 - h + 8) + '" width="7" height="6" fill="#F3EBDD" opacity=".7"/><rect x="' + (x + 2) + '" y="' + (40 - h + 2) + '" width="1.6" height="' + (h - 6) + '" fill="#fff" opacity=".4"/></g>';
      if (i % 2 === 0 && i < 10) s += '<g opacity=".7"><path d="M' + (x + 4) + ' 64 h12 l-2 12 h-8Z" fill="#F3EBDD" fill-opacity=".25" stroke="#F3EBDD" stroke-opacity=".5" stroke-width="1"/></g>';
    }
    // のれん（上）
    s += '<rect x="0" y="0" width="92" height="6" fill="#5A3E2B"/>';
    for (var n = 0; n < 4; n++) s += '<path d="M' + (2 + n * 22.5) + ' 6 h21 v30 q-10.5 4 -21 0Z" fill="#2C3A5A" stroke="' + L + '" stroke-width="1.2"/><text x="' + (12.5 + n * 22.5) + '" y="27" font-size="14" fill="#F3EBDD" text-anchor="middle" font-family="serif" font-weight="700">' + '酒肴炭焼'.charAt(n) + '</text>';
    // ちょうちん
    s += '<circle cx="104" cy="56" r="36" fill="url(#hg)"/><path d="M104 0 v34" stroke="' + L + '" stroke-width="1.6"/><g transform="translate(104 54) scale(.82)"><rect x="-10" y="-22" width="20" height="5" rx="2" fill="#3A2630"/><rect x="-10" y="17" width="20" height="5" rx="2" fill="#3A2630"/><ellipse rx="17" ry="20" fill="url(#hl)" stroke="' + L + '" stroke-width="1.6"/><path d="M-16 -8 h32 M-17 0 h34 M-16 8 h32" stroke="#8A2A20" stroke-width="1" opacity=".5"/><text y="6" font-size="15" text-anchor="middle" fill="#3A1408" font-family="serif" font-weight="700">酒</text>' + gloss(-8, -9, 4, 2.4, 0.4) + '</g>';
    // 店主 キュッポ（カウンターの 向こう）
    s += '<g transform="translate(166 40)"><image href="' + kyuppoURI('happy') + '" width="88" height="83"/></g>';
    s += '<g transform="translate(244 86) rotate(-12)"><path d="M0 0 h14 l-2 20 h-10Z" fill="#F3EBDD" fill-opacity=".35" stroke="#F3EBDD" stroke-width="1.2"/><path d="M-2 4 q10 6 18 -2" fill="none" stroke="#F3EBDD" stroke-width="3" opacity=".9"/></g>';
    // カウンター（手前）
    s += '<rect x="0" y="118" width="300" height="42" fill="url(#hc)"/><rect x="0" y="116" width="300" height="5" fill="#B88A4A" stroke="' + L + '" stroke-width="1"/><rect x="0" y="116" width="300" height="1.5" fill="#E9B949" opacity=".7"/>';
    for (var w = 0; w < 6; w++) s += '<path d="M' + (w * 55 + 8) + ' 132 q20 -3 40 0" stroke="#3A2416" stroke-width="1" fill="none" opacity=".5"/>';
    // お客さん（左に すわる）
    s += '<g transform="translate(8 54)">' + face(0, 0).replace('<svg ', '<svg width="70" height="70" ') + '</g>';
    // 注文の 紙
    s += '<g transform="translate(78 84) rotate(-3)"><rect width="86" height="30" rx="5" fill="#F3EBDD" stroke="' + L + '" stroke-width="1.4"/><g transform="translate(5 2) scale(.26)">' + IC.beer + '</g><text x="22" y="13.5" font-size="9.5" font-weight="800" fill="#3A2630">生ビール ×2</text><g transform="translate(4 14) scale(.28)">' + IC.karaage + '</g><text x="22" y="25.5" font-size="9.5" font-weight="800" fill="#3A2630">唐揚げ ×1</text></g>';
    // カウンターの 上の グラスと 皿
    s += '<g transform="translate(262 96) scale(.46)">' + IC.sake + '</g><g transform="translate(160 98) scale(.42)">' + IC.beer + '</g>';
    s += '<text x="292" y="150" font-size="15" font-weight="900" fill="#E9B949" text-anchor="end" font-family="sans-serif" letter-spacing=".04em">¥48,720</text></svg>';
    return s;
  }

  window.ShopArt = { CAST: CAST, face: face, icon: icon, kyuppo: kyuppo, kyuppoImg: kyuppoImg, kyuppoURI: kyuppoURI, hero: hero };
})();
