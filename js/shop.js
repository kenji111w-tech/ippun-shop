/* 1分酒場（1分ショップ）：注文どおりに お盆へ のせて 提供する、60秒の 居酒屋 */
(function () {
  'use strict';
  var HM = window.HM, $ = HM.$;

  /* ---------- 仮決めの数字（ここだけ変えれば 調整できる） ---------- */
  var C = {
    TIME: 60,                    // 1プレイの秒数
    ITEMS: [                     // 出てくる順（序盤は 前の6つ、中盤 8つ、終盤 9つ）。mk は 色に たよらない 略字
      { id: 'beer', e: '🍺', name: '生ビール', price: 580, cat: 'drink', u: '杯', mk: '生' },
      { id: 'edamame', e: '🫛', name: '枝豆', price: 380, cat: 'food', u: '皿', mk: '枝' },
      { id: 'karaage', e: '🍗', name: '唐揚げ', price: 620, cat: 'food', u: '皿', mk: '唐' },
      { id: 'yakitori', e: '🍢', name: '焼き鳥', price: 180, cat: 'kushi', u: '本', mk: '串' },
      { id: 'highball', e: '🥃', name: 'ハイボール', price: 480, cat: 'drink', u: '杯', mk: 'ハ' },
      { id: 'oolong', e: '🍵', name: 'ウーロン茶', price: 320, cat: 'drink', u: '杯', mk: '茶' },
      { id: 'sashimi', e: '🐟', name: '刺身盛り', price: 1280, cat: 'food', u: '皿', mk: '刺' },
      { id: 'tsukune', e: '🍡', name: 'つくね', price: 220, cat: 'kushi', u: '本', mk: 'つ' },
      { id: 'sake', e: '🍶', name: '日本酒', price: 680, cat: 'drink', u: '合', mk: '酒' }
    ],
    CATS: { drink: 'ドリンク', kushi: '串もの' },
    CAT_U: { drink: '杯', kushi: '本' },
    PARTY_MIN: 2, PARTY_MAX: 4,  // 「人数分」の 人数
    PHASES: [                    // 時間（経過びょう）ごとの むずかしさ
      { from: 0, kinds: 6, min: 1, max: 2, twist: 0, wait: 1.0 },     // 序盤：1〜2こ
      { from: 20, kinds: 8, min: 3, max: 4, twist: 0, wait: 0.95 },   // 中盤：3〜4こ・しゅるい ふえる
      { from: 40, kinds: 9, min: 3, max: 4, twist: 0.45, wait: 0.9 }  // 終盤：ひねった ちゅうもん
    ],
    WAIT_BASE: 6,                // まち時間 = 6びょう + 1こ 1.6びょう
    WAIT_PER: 1.6,
    SPECIAL_FROM: 8,             // 8びょう すぎから 特別な お客さん
    RUSH_CHANCE: 0.14,           // いそぎ：まち時間 ×0.6、チップ ×2
    RUSH_WAIT: 0.6, RUSH_TIP: 2,
    BULK_CHANCE: 0.1,            // 団体：5〜6こ、まち時間 ×1.3、ボーナス 1,000円
    BULK_MIN: 5, BULK_MAX: 6, BULK_WAIT: 1.3, BULK_BONUS: 1000,
    TIP_RATE: 0.3,               // チップ = 商品代 × 0.3 × のこり時間の わりあい（10円きざみ）
    STREAK_FROM: 3,              // 3人つづけて せいかいから はんじょう ボーナス
    STREAK_STEP: 100, STREAK_MAX: 500, // 3組目 +100円、4組目 +200円 … 500円まで
    BAG_MAX: 8,
    NEXT_DELAY: 0.7,             // つぎの お客さんまで（びょう）
    MOOD: [0.6, 0.3],            // ゲージが 6わり いじょう にこにこ、3わり いじょう ふつう、それより下 イライラ
    RANKS: [                     // 店の格（売上）。★の数でも示す。区切りは tools/sim_rank.py の 自動操作で 決めた：
      { min: 0, name: '屋台', id: 'yatai', star: 1 },             // 初めての人の 中央値が 大衆酒場の 区切りの 前後
      { min: 13000, name: '大衆酒場', id: 'shoten', star: 2 },
      { min: 24000, name: '人気店', id: 'super', star: 3 },       // 慣れた人は ほぼ 人気店、よい回で 名店
      { min: 34000, name: '名店', id: 'dept', star: 4 },
      { min: 52000, name: '行列のできる店', id: 'legend', star: 5 } // 上手な人の 上位2割ほどが やっと届く
    ]
  };
  var ITEM = {};
  C.ITEMS.forEach(function (it) { ITEM[it.id] = it; });

  var LOOKS = [ // 常連の顔ぶれ（スーツ・作業着・ジャケット…）
    { skin: '#d9b48f', hair: '#1d1a18', style: 0, suit: '#2b3442', tie: '#8a2b2b' }, { skin: '#c99d76', hair: '#4a3a2c', style: 1, suit: '#5b4a33', tie: null },
    { skin: '#dcb995', hair: '#9a9a9a', style: 2, suit: '#1f2a24', tie: '#2f5d8a' }, { skin: '#b98a66', hair: '#141414', style: 3, suit: '#3d2b2b', tie: null },
    { skin: '#e0bf9c', hair: '#6e6e6e', style: 4, suit: '#26303d', tie: '#b08a2e' }, { skin: '#c7a07c', hair: '#2a2420', style: 0, suit: '#4a4f57', tie: null }
  ];
  function yen(v) { return Number(v).toLocaleString('ja-JP'); }
  function rankOf(v) { var r = C.RANKS[0]; C.RANKS.forEach(function (x) { if (v >= x.min) r = x; }); return r; }

  var G = HM.shell({
    id: 'shop', tag: 'ONE MINUTE IZAKAYA', title: '1分酒場', unit: '円', fmt: yen,
    catch: '注文を正確にさばいて、60秒で売上を積み上げる',
    kyuTut: '注文をよく見て、お盆にのせて提供を',
    kyuResult: '本日もおつかれさまでした。いい商いでした',
    kyuBest: '自己ベスト更新。繁盛していますね',
    startLabel: '開店',
    recordsExtra: recordsExtra,
    hero: heroSVG(),
    tutorial: tutorial,
    onStart: start,
    daily: { key: 'ippun-shop.daily', seed: 'ippun-shop' },
    badgeOK: function (id, rec) {
      switch (id) {
        case 'first': return rec.served >= 1;
        case 'shoten': case 'super': case 'dept': case 'legend':
          return rec.score >= C.RANKS.filter(function (r) { return r.id === id; })[0].min;
        case 'streak10': return rec.streak >= 10;
        case 'nomiss': return rec.served >= 10 && rec.wrong === 0 && rec.left === 0;
        case 'party': return rec.party >= 3;
        case 'speed': return rec.served >= 10 && rec.avgT > 0 && rec.avgT <= 3.9;
        case 'plays10': return HM.store.totalPlays('shop') >= 10;
        case 'rush3': return rec.rush >= 3;
        case 'matome': return rec.bulk >= 1;
      }
      return false;
    }
  });
  HM.sound.setBgm({ bpm: 116, vol: 0.02, chords: [[220.0, 261.63, 329.63], [196.0, 246.94, 293.66], [174.61, 220.0, 261.63], [164.81, 207.65, 246.94]], pattern: [0, 2, 1, 2, 0, 1, 2, 1] });

  function recordsExtra() {
    var st = function (k) { return HM.store.stat('shop', k); };
    var row = function (a, b, u) { return '<tr><th>' + a + '</th><td>' + b + (u ? '<small>' + u + '</small>' : '') + '</td></tr>'; };
    var served = st('served'), miss = st('wrong') + st('left');
    return '<div class="panel" id="shop-stats"><h3>通算の統計</h3><table class="stat-table">' +
      row('営業回数', HM.store.totalPlays('shop'), '回') +
      row('通算売上', yen(st('sales')), '円') +
      row('通算提供', yen(served), '組') +
      row('正確率', served + st('wrong') ? Math.round(served / (served + st('wrong')) * 1000) / 10 : '—', served + st('wrong') ? '%' : '') +
      row('帰られた客', yen(st('left')), '組') +
      row('最高客単価（1回の平均）', st('bestUnit') ? yen(st('bestUnit')) : '—', st('bestUnit') ? '円' : '') +
      row('最速の平均提供時間', st('bestAvgT') ? (st('bestAvgT') / 10).toFixed(1) : '—', st('bestAvgT') ? '秒' : '') +
      row('最高連続', st('maxStreak'), '組') +
      row('通算チップ', yen(st('tips')), '円') +
      '</table></div>' + (miss < 0 ? '' : '');
  }

  function heroSVG() {
    var s = '<svg viewBox="0 0 300 160" aria-hidden="true"><defs><radialGradient id="lg" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb35c"/><stop offset="1" stop-color="#c2411d"/></radialGradient></defs>' +
      '<rect width="300" height="160" fill="#140f0d"/><rect y="118" width="300" height="42" fill="#3b2618"/><rect y="118" width="300" height="4" fill="#5a3a24"/>';
    for (var i = 0; i < 5; i++) s += '<rect x="' + (14 + i * 56) + '" y="0" width="52" height="52" fill="#1c2733"/><text x="' + (40 + i * 56) + '" y="36" font-size="22" fill="#e9e2d0" text-anchor="middle" font-family="serif">' + '酒肴炭焼'.charAt(i % 4) + '</text>';
    s += '<g transform="translate(250 70)"><path d="M0 -26 v-8" stroke="#333" stroke-width="2"/><ellipse rx="18" ry="24" fill="url(#lg)"/><path d="M-18 -8 h36 M-18 8 h36" stroke="#7a2410" stroke-width="1.5"/><text y="6" font-size="14" text-anchor="middle" fill="#2a0c05" font-family="serif" font-weight="700">酒</text></g>' +
      faceSVG(0, 0).replace('<svg ', '<svg x="14" y="58" width="64" height="64" ') +
      '<rect x="88" y="64" width="140" height="48" rx="8" fill="#f3ead8"/><text x="100" y="84" font-size="14" font-weight="800" fill="#1d1a16">生ビール ×2</text><text x="100" y="104" font-size="14" font-weight="800" fill="#1d1a16">唐揚げ ×1</text>' +
      '<text x="200" y="146" font-size="18" font-weight="800" fill="#f2c14e" text-anchor="end" font-family="sans-serif">¥48,720</text></svg>';
    return s;
  }

  /* お客さんの顔（mood 0=にこにこ 1=ふつう 2=イライラ） */
  function faceSVG(mood, look) {
    var L = LOOKS[look % LOOKS.length], k = '#1a1512';
    var s = '<svg viewBox="0 0 100 100" class="face-svg" aria-hidden="true">';
    // 肩・スーツ
    s += '<path d="M8 100 C10 78 30 72 50 72 C70 72 90 78 92 100Z" fill="' + L.suit + '"/>';
    s += '<path d="M40 73 L50 90 L60 73Z" fill="#e9e4da"/>';
    if (L.tie) s += '<path d="M47 76 L53 76 L55 96 L50 100 L45 96Z" fill="' + L.tie + '"/>';
    s += '<rect x="42" y="60" width="16" height="14" fill="' + L.skin + '"/>';
    s += '<ellipse cx="50" cy="44" rx="25" ry="28" fill="' + L.skin + '"/>';
    if (L.style === 0) s += '<path d="M24 40 C22 14 78 12 76 40 C72 26 60 22 48 24 C36 24 28 30 24 40Z" fill="' + L.hair + '"/>';
    if (L.style === 1) s += '<path d="M25 36 C25 18 75 16 75 36 L70 30 C60 24 40 24 30 30Z" fill="' + L.hair + '"/><path d="M34 62 Q50 74 66 62 Q64 70 50 72 Q36 70 34 62Z" fill="' + L.hair + '"/>';
    if (L.style === 2) s += '<path d="M24 42 C22 28 28 20 36 18 C30 26 30 32 30 40Z M76 42 C78 28 72 20 64 18 C70 26 70 32 70 40Z" fill="' + L.hair + '"/>';
    if (L.style === 3) s += '<path d="M24 38 C24 16 76 14 76 38 C70 30 60 28 50 30 C40 28 30 30 24 38Z" fill="' + L.hair + '"/><rect x="31" y="40" width="15" height="9" rx="2" fill="none" stroke="' + k + '" stroke-width="2"/><rect x="54" y="40" width="15" height="9" rx="2" fill="none" stroke="' + k + '" stroke-width="2"/><path d="M46 44 h8" stroke="' + k + '" stroke-width="2"/>';
    if (L.style === 4) s += '<path d="M25 34 C30 16 70 16 75 34 C66 26 34 26 25 34Z" fill="' + L.hair + '"/>';
    if (mood === 0) {
      s += '<path d="M33 46 q5 -5 10 0 M57 46 q5 -5 10 0" fill="none" stroke="' + k + '" stroke-width="2.6" stroke-linecap="round"/>';
      s += '<path d="M40 58 q10 8 20 0" fill="none" stroke="' + k + '" stroke-width="2.6" stroke-linecap="round"/>';
    } else if (mood === 1) {
      s += '<path d="M34 46 h8 M58 46 h8" stroke="' + k + '" stroke-width="2.8" stroke-linecap="round"/>';
      s += '<path d="M42 60 h16" stroke="' + k + '" stroke-width="2.6" stroke-linecap="round"/>';
    } else {
      s += '<path d="M32 38 l11 4 M68 38 l-11 4" stroke="' + k + '" stroke-width="2.8" stroke-linecap="round"/>';
      s += '<path d="M34 47 h8 M58 47 h8" stroke="' + k + '" stroke-width="2.8" stroke-linecap="round"/>';
      s += '<path d="M41 62 q9 -6 18 0" fill="none" stroke="' + k + '" stroke-width="2.6" stroke-linecap="round"/>';
      s += '<path d="M80 14 v14 M80 34 v3" stroke="#ff6f5e" stroke-width="4" stroke-linecap="round"/>';
    }
    return s + '</svg>';
  }
  var MOOD_TEXT = ['上機嫌', '普通', '不機嫌'];

  /* ---------- 状態 ---------- */
  var S = null, raf = 0, lastT = 0, rnd = Math.random;

  function phaseAt(t) { var p = C.PHASES[0]; C.PHASES.forEach(function (x) { if (t >= x.from) p = x; }); return p; }
  function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
  function randInt(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ちゅうもんを つくる。lines: [{type:'item',id,n}|{type:'cat',cat,except,n}] */
  function makeOrder(ph, type, forceTwist) {
    var pool = C.ITEMS.slice(0, ph.kinds);
    var pieces = type === 'bulk' ? randInt(C.BULK_MIN, C.BULK_MAX) : randInt(ph.min, ph.max);
    var lines = [];
    var twist = forceTwist || (type !== 'bulk' && rnd() < ph.twist);
    if (twist) {
      var drinks = pool.filter(function (it) { return it.cat === 'drink'; });
      var kushis = pool.filter(function (it) { return it.cat === 'kushi'; });
      var foods = pool.filter(function (it) { return it.cat === 'food'; });
      var r = rnd();
      // ① 人数分：「生ビール 人数分（3名）」＋つまみ1つ
      if (r < 0.34) {
        var ppl = randInt(C.PARTY_MIN, C.PARTY_MAX), dk = pick(drinks);
        lines.push({ type: 'item', id: dk.id, n: ppl, party: ppl });
        lines.push({ type: 'item', id: pick(foods.concat(kushis)).id, n: 1 });
        return lines;
      }
      // ② 串もの どれでも（焼き鳥・つくね）
      var useKushi = kushis.length >= 2 && r < 0.62;
      var catN = 2;
      if (useKushi) lines.push({ type: 'cat', cat: 'kushi', except: null, n: catN });
      else lines.push({ type: 'cat', cat: 'drink', except: pick(drinks).id, n: catN }); // ③ ○○以外の ドリンク
      var cat = useKushi ? 'kushi' : 'drink';
      var rest = Math.max(0, pieces - catN);
      if (rest > 0) {
        var others = pool.filter(function (it) { return it.cat !== cat; });
        var it2 = pick(others);
        lines.unshift({ type: 'item', id: it2.id, n: rest });
      }
      return lines;
    }
    var kinds = Math.min(pieces, type === 'bulk' ? randInt(3, 4) : randInt(1, Math.min(3, pieces)));
    var chosen = shuffle(pool.slice()).slice(0, kinds);
    var counts = chosen.map(function () { return 1; });
    for (var k = kinds; k < pieces; k++) counts[Math.floor(rnd() * kinds)]++;
    chosen.forEach(function (it, i) { lines.push({ type: 'item', id: it.id, n: counts[i] }); });
    return lines;
  }
  function orderPieces(lines) { return lines.reduce(function (a, l) { return a + l.n; }, 0); }
  function lineText(l) {
    if (l.type === 'item') return ITEM[l.id].name + (l.party ? ' 人数分' : ' ×' + l.n);
    return (l.except ? ITEM[l.except].name + '以外の' : '') + C.CATS[l.cat] + (l.except ? '' : '（どれでも）') + ' ' + l.n + C.CAT_U[l.cat];
  }
  function lineHTML(l) {
    if (l.type === 'item' && l.party) return '<li class="ol-twist ol-party" data-item="' + l.id + '"><span class="oe">' + ITEM[l.id].e + '</span><span class="on">' + HM.esc(ITEM[l.id].name) + ' 人数分</span></li>';
    if (l.type === 'item') return '<li class="ol-item" data-item="' + l.id + '"><span class="oe">' + ITEM[l.id].e + '</span><span class="on">' + HM.esc(ITEM[l.id].name) + '</span><b>×' + l.n + '</b></li>';
    return '<li class="ol-twist"><span class="oe">？</span><span class="on">' + HM.esc(lineText(l)) + '</span></li>';
  }

  /* 会計の しらべ。ok なら null、ちがえば 理由の文（2つまで） */
  function checkBag(lines, bag) {
    var cnt = {};
    bag.forEach(function (id) { cnt[id] = (cnt[id] || 0) + 1; });
    var short = [], extra = [];
    var ordered = {};
    lines.forEach(function (l) {
      if (l.type !== 'item') return;
      ordered[l.id] = true;
      var have = cnt[l.id] || 0;
      if (have < l.n) { short.push(ITEM[l.id].name + 'が' + (l.n - have) + ITEM[l.id].u + '足りない'); cnt[l.id] = 0; }
      else cnt[l.id] = have - l.n;
    });
    var exceptOf = {};
    lines.forEach(function (l) {
      if (l.type !== 'cat') return;
      if (l.except) exceptOf[l.except] = l;
      var need = l.n;
      C.ITEMS.forEach(function (it) {
        if (it.cat !== l.cat || it.id === l.except || !cnt[it.id]) return;
        var take = Math.min(need, cnt[it.id]);
        cnt[it.id] -= take; need -= take;
        ordered[it.id] = true;
      });
      if (need > 0) short.push((l.except ? ITEM[l.except].name + '以外の' : '') + C.CATS[l.cat] + 'が' + need + C.CAT_U[l.cat] + '足りない');
    });
    C.ITEMS.forEach(function (it) {
      var n = cnt[it.id] || 0;
      if (!n) return;
      if (exceptOf[it.id]) extra.push(it.name + 'は不要（' + it.name + '以外）');
      else if (ordered[it.id]) extra.push(it.name + 'が' + n + it.u + '多い');
      else extra.push(it.name + 'は注文にない');
    });
    var all = extra.concat(short);
    return all.length ? all.slice(0, 2).join('／') : null;
  }

  function start() {
    rnd = G.daily ? G.daily.rng : Math.random; // 今日の1回は 日付で 決まる 乱数（客と 注文の 並びが みんな 同じ）
    S = {
      t: 0, sales: 0, served: 0, wrong: 0, left: 0, streak: 0, maxStreak: 0, rush: 0, bulk: 0, tips: 0, bonus: 0, party: 0, serveT: 0, goods: 0,
      cust: null, bag: [], gap: 0.2, over: false, alive: true, look: Math.floor(rnd() * 6), log: []
    };
    renderShelf();
    renderBag();
    $('#order').innerHTML = '';
    $('#face').innerHTML = '';
    $('#mood').textContent = '';
    $('#ctag').hidden = true;
    $('#streak').hidden = true; $('#streak').classList.remove('mile');
    $('#cust-say').hidden = true; $('#streak-burst').hidden = true;
    $('#pop').hidden = true;
    $('#sales').textContent = '0';
    G.show('scr-play');
    HM.sound.bgmStart();
    lastT = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function renderShelf() {
    var n = phaseAt(S ? S.t : 0).kinds;
    var h = '';
    C.ITEMS.forEach(function (it, i) {
      var on = i < n;
      h += '<button class="item" data-id="' + it.id + '"' + (on ? '' : ' hidden') + ' aria-label="' + it.name + ' ' + it.price + '円">' +
        '<span class="ie">' + it.e + '</span><span class="in">' + HM.esc(it.name) + '</span><span class="ip">¥' + yen(it.price) + '</span></button>';
    });
    $('#shelf').innerHTML = h;
    $('#shelf').setAttribute('data-n', n);
  }
  function syncShelf() {
    var n = phaseAt(S.t).kinds;
    if (+$('#shelf').getAttribute('data-n') === n) return;
    $('#shelf').setAttribute('data-n', n);
    C.ITEMS.forEach(function (it, i) {
      var b = $('#shelf [data-id="' + it.id + '"]');
      if (i < n && b.hidden) { b.hidden = false; b.classList.add('new'); }
    });
    toastPop('品書きが増えた', 'info');
  }

  function renderBag() {
    var el = $('#bag-items');
    if (!S.bag.length) { el.innerHTML = '<span class="bag-empty">品書きをタップしてお盆へ</span>'; return; }
    el.innerHTML = S.bag.map(function (id, i) {
      return '<button class="chip" data-i="' + i + '" aria-label="' + ITEM[id].name + 'を戻す"><span>' + ITEM[id].e + '</span><small>' + HM.esc(ITEM[id].name) + '</small></button>';
    }).join('');
  }

  function newCustomer() {
    hideBurst(); // 前のお祝いが 残っていたら 消してから 注文を出す
    var ph = phaseAt(S.t);
    var type = 'normal';
    if (S.t >= C.SPECIAL_FROM && S.t < C.TIME - 6) {
      var r = rnd();
      if (r < C.RUSH_CHANCE) type = 'rush';
      else if (r < C.RUSH_CHANCE + C.BULK_CHANCE) type = 'bulk';
    }
    var lines = makeOrder(ph, type);
    setCustomer(type, lines);
  }
  function setCustomer(type, lines) {
    var ph = phaseAt(S.t);
    var wait = (C.WAIT_BASE + C.WAIT_PER * orderPieces(lines)) * ph.wait;
    if (type === 'rush') wait *= C.RUSH_WAIT;
    if (type === 'bulk') wait *= C.BULK_WAIT;
    S.look = (S.look + 1 + Math.floor(rnd() * 4)) % LOOKS.length;
    var party = 0;
    lines.forEach(function (l) { if (l.party) party = l.party; });
    S.cust = { type: type, lines: lines, wait: wait, left: wait, mood: -1, look: S.look, party: party, at: S.t, twist: lines.some(function (l) { return l.type === 'cat' || l.party; }) };
    S.bag = [];
    renderBag();
    $('#order').innerHTML = lines.map(lineHTML).join('');
    var tag = $('#ctag');
    tag.hidden = type === 'normal' && !S.cust.twist;
    tag.className = 'tag ' + type;
    tag.textContent = type === 'rush' ? '急ぎ（チップ2倍）' : type === 'bulk' ? '団体（+' + yen(C.BULK_BONUS) + '円）' : party ? party + '名様' : '注文に注意';
    $('#counter').classList.remove('leave', 'enter');
    void $('#counter').offsetWidth;
    $('#counter').classList.add('enter');
    $('#counter').setAttribute('data-type', type);
    HM.sound.play('door');
    paintMood();
  }

  function paintMood() {
    var c = S.cust;
    var r = Math.max(0, c.left / c.wait);
    var mood = r >= C.MOOD[0] ? 0 : r >= C.MOOD[1] ? 1 : 2;
    $('#wfill').style.transform = 'scaleX(' + r.toFixed(3) + ')';
    $('#wait').className = 'wait m' + mood;
    if (mood !== c.mood) {
      c.mood = mood;
      $('#face').innerHTML = faceSVG(mood, c.look);
      $('#mood').textContent = MOOD_TEXT[mood];
      $('#mood').className = 'mood m' + mood;
    }
  }

  var popT = 0;
  function toastPop(html, cls, ms) {
    var p = $('#pop');
    p.innerHTML = html;
    p.className = 'msg-pop ' + (cls || '');
    p.hidden = false;
    clearTimeout(popT);
    popT = setTimeout(function () { p.hidden = true; }, ms || 1300);
  }
  function floatAt(el, text, cls) {
    var f = document.createElement('div');
    f.className = 'float ' + cls;
    f.textContent = text;
    var r = el.getBoundingClientRect(), pr = $('#scr-play').getBoundingClientRect();
    f.style.top = (r.top - pr.top + r.height / 2 - 20) + 'px';
    $('#scr-play').appendChild(f);
    setTimeout(function () { f.remove(); }, 1000);
  }

  function leaveCustomer() {
    S.cust = null;
    S.gap = C.NEXT_DELAY;
    $('#counter').classList.remove('enter');
    $('#counter').classList.add('leave');
  }

  function paintStreak(mile) {
    var s = $('#streak');
    if (S.streak >= 2) { s.hidden = false; s.textContent = S.streak + '組連続'; } else s.hidden = true;
    s.classList.remove('mile');
    if (mile) { void s.offsetWidth; s.classList.add('mile'); }
  }

  /* ---------- 手ざわり：お客さんの ひとこと・顔の うごき・連続の お祝い（表示と音だけ。売上・ルール・記録は そのまま） ----------
   * ひとことは 人数で 順に えらぶ（乱数を つかわない＝今日の1回の 客の並びを 変えない） */
  var SAY = {
    fast: ['うまい！', '早いね！', 'いい店だ', 'また来るよ'],
    ok: ['ありがとう', 'ごちそうさま', 'うん、これこれ'],
    slow: ['ふう、やっと…', '待ったよ'],
    wrong: ['頼んでないぞ！', '違うよ…', 'ちょっと！'],
    left: ['もう帰る！', '遅いよ…']
  };
  var FEEL = { MILES: [3, 5, 10] };
  function isMile(n) { return FEEL.MILES.indexOf(n) >= 0 || (n > 10 && n % 10 === 0); }
  var sayT = 0;
  function custSay(text, kind) {
    var b = $('#cust-say');
    b.textContent = text;
    b.className = 'cust-say';
    b.hidden = false;
    void b.offsetWidth;
    b.className = 'cust-say on ' + kind;
    clearTimeout(sayT); sayT = setTimeout(function () { b.hidden = true; }, 1100);
    var f = $('#face');
    f.classList.remove('hop', 'fume'); void f.offsetWidth; f.classList.add(kind === 'good' ? 'hop' : 'fume');
  }
  var BURST_MS = Math.min(1000, Math.round(C.NEXT_DELAY * 1000) - 60);
  function hideBurst() { var b = $('#streak-burst'); clearTimeout(b.__t); b.hidden = true; b.className = 'streak-burst'; }
  function streakBurst(n) {
    var b = $('#streak-burst');
    b.innerHTML = '<b>' + n + '組連続！</b><span>' + (n >= 10 ? '大繁盛' : n >= 5 ? '繁盛中' : 'いい調子') + '</span>';
    b.className = 'streak-burst'; b.hidden = false; void b.offsetWidth;
    b.className = 'streak-burst on' + (n >= 10 ? ' gold' : '');
    // つぎの お客さん（NEXT_DELAY 0.7秒後）の 注文に かからないよう、その前に 消す（CSS の .64s と同じ）
    clearTimeout(b.__t); b.__t = setTimeout(hideBurst, BURST_MS);
    setTimeout(function () { HM.sound.play('streak', n); }, 420);
  }

  /* ---------- そうさ ---------- */
  function addItem(id) {
    if (!S || S.over || !S.cust) return;
    if (S.bag.length >= C.BAG_MAX) { toastPop('お盆がいっぱい', 'info', 800); return; }
    S.bag.push(id);
    HM.sound.play('item', S.bag.length);
    HM.vibrate(6);
    renderBag();
  }
  function removeAt(i) {
    if (!S || S.over || !S.bag.length) return;
    if (i === undefined || i < 0 || i >= S.bag.length) i = S.bag.length - 1;
    S.bag.splice(i, 1);
    HM.sound.play('undo');
    renderBag();
  }
  function checkout() {
    if (!S || S.over || !S.cust) return;
    if (!S.bag.length) { toastPop('お盆が空です', 'info', 900); return; }
    var c = S.cust;
    var why = checkBag(c.lines, S.bag);
    if (why) {
      S.wrong++; S.streak = 0;
      S.log.push({ ok: false, why: why });
      HM.sound.play('wrong');
      HM.vibrate([40, 40, 40]);
      c.mood = 2; $('#face').innerHTML = faceSVG(2, c.look); $('#mood').textContent = '注文と違う'; $('#mood').className = 'mood m2';
      custSay(SAY.wrong[(S.wrong - 1) % SAY.wrong.length], 'bad');
      toastPop('<b>注文違い</b><span id="why">' + HM.esc(why) + '</span>', 'bad', 1700);
      $('#counter').classList.add('shake');
      setTimeout(function () { $('#counter').classList.remove('shake'); }, 400);
      leaveCustomer();
      S.gap = 1.2;
      paintStreak();
      return;
    }
    var goods = S.bag.reduce(function (a, id) { return a + ITEM[id].price; }, 0);
    var tip = Math.round(goods * C.TIP_RATE * Math.max(0, c.left / c.wait) * (c.type === 'rush' ? C.RUSH_TIP : 1) / 10) * 10;
    S.streak++; S.served++;
    S.maxStreak = Math.max(S.maxStreak, S.streak);
    var bonus = 0;
    if (S.streak >= C.STREAK_FROM) bonus += Math.min(C.STREAK_MAX, (S.streak - C.STREAK_FROM + 1) * C.STREAK_STEP);
    if (c.type === 'bulk') { bonus += C.BULK_BONUS; S.bulk++; }
    if (c.type === 'rush') S.rush++;
    if (c.party) S.party++;
    S.serveT += S.t - c.at; S.goods += goods;
    var total = goods + tip + bonus;
    S.sales += total; S.tips += tip; S.bonus += bonus;
    S.log.push({ ok: true, goods: goods, tip: tip, bonus: bonus });
    HM.sound.play('register');
    if (bonus) setTimeout(function () { HM.sound.play('bonus'); }, 260);
    HM.vibrate(12);
    $('#sales').textContent = yen(S.sales);
    $('#face').innerHTML = faceSVG(0, c.look); $('#mood').textContent = 'ごちそうさま'; $('#mood').className = 'mood m0';
    var rr = Math.max(0, c.left / c.wait), lines = rr >= C.MOOD[0] ? SAY.fast : rr >= C.MOOD[1] ? SAY.ok : SAY.slow;
    custSay(lines[(S.served - 1) % lines.length], 'good');
    HM.sound.play('happy');
    if (isMile(S.streak)) streakBurst(S.streak);
    floatAt($('#counter'), '+' + yen(total) + '円', 'plus');
    var detail = '品代 ' + yen(goods) + '円' + (tip ? '＋チップ ' + yen(tip) + '円' : '') + (bonus ? '＋' + (c.type === 'bulk' ? '団体・' : '') + (S.streak >= C.STREAK_FROM ? '連続' : '') + 'ボーナス ' + yen(bonus) + '円' : '');
    toastPop('<b>毎度あり</b><span>' + HM.esc(detail) + '</span>', 'good', 1100);
    leaveCustomer();
    paintStreak(isMile(S.streak));
  }

  $('#shelf').addEventListener('click', function (e) {
    var b = e.target.closest('.item');
    if (b) addItem(b.getAttribute('data-id'));
  });
  $('#bag').addEventListener('click', function (e) {
    var chip = e.target.closest('.chip');
    removeAt(chip ? +chip.getAttribute('data-i') : undefined);
  });
  $('#checkout').addEventListener('click', checkout);
  $('#quit').addEventListener('click', function () {
    clearTimeout(finishT);
    if (S && S.over) finish(true); // 閉店の あとに 中断：記録・スタンプは のこす（結果は 出さない）
    if (S) S.alive = false;
    cancelAnimationFrame(raf);
    HM.sound.bgmStop();
    G.paintReady();
    G.show('scr-ready');
  });

  /* ---------- ループ ---------- */
  function loop(now) {
    if (!S || !S.alive) return;
    var dt = Math.min(0.1, Math.max(0, (now - lastT) / 1000));
    lastT = now;
    tick(dt);
    if (!S.alive) return;
    raf = requestAnimationFrame(loop);
  }
  function tick(dt) {
    S.t += dt;
    var rest = Math.max(0, C.TIME - S.t);
    $('#sec').textContent = Math.ceil(rest);
    $('#tfill').style.transform = 'scaleX(' + (rest / C.TIME).toFixed(4) + ')';
    $('#tbar').classList.toggle('low', rest <= 10);
    if (rest <= 0) { endGame(); return; }
    syncShelf();
    if (S.cust) {
      S.cust.left -= dt;
      if (S.cust.left <= 0) {
        S.left++; S.streak = 0;
        S.log.push({ ok: false, why: '待ちきれずに帰った' });
        HM.sound.play('leave');
        $('#face').innerHTML = faceSVG(2, S.cust.look); $('#mood').textContent = MOOD_TEXT[2]; $('#mood').className = 'mood m2';
        custSay(SAY.left[(S.left - 1) % SAY.left.length], 'bad');
        toastPop('<b>待ちきれずに帰られた</b>', 'bad', 1200);
        leaveCustomer();
        paintStreak();
      } else paintMood();
    } else {
      S.gap -= dt;
      if (S.gap <= 0) newCustomer();
    }
  }

  function endGame() {
    S.over = true; S.alive = false;
    cancelAnimationFrame(raf);
    HM.sound.bgmStop();
    toastPop('<b>閉店</b>', 'info', 900);
    var mine = S;
    finishT = setTimeout(function () { if (S === mine) finish(); }, 900);
  }
  var finishT = 0;

  function rankSVG(star) { // 提灯の 数で 店の格（色に たよらない）
    var s = '<svg viewBox="0 0 150 60" class="rank-svg" aria-hidden="true"><path d="M0 8 Q75 22 150 8" fill="none" stroke="#5a4a3a" stroke-width="1.5"/>';
    for (var i = 0; i < 5; i++) {
      var x = 15 + i * 30, y = 14 + Math.sin((i / 4) * Math.PI) * 6, on = i < star;
      s += '<g transform="translate(' + x + ' ' + (y + 18) + ')"><ellipse rx="11" ry="15" fill="' + (on ? '#e0612b' : 'none') + '" stroke="' + (on ? '#f2a15c' : '#4a525d') + '" stroke-width="1.5"' + (on ? '' : ' stroke-dasharray="3 2"') + '/>' +
        (on ? '<path d="M-11 -5 h22 M-11 5 h22" stroke="#7a2410" stroke-width="1"/>' : '') + '</g>';
    }
    return s + '</svg>';
  }

  function finish(silent) {
    if (S.recorded) return;
    S.recorded = true;
    var rank = rankOf(S.sales), idx = C.RANKS.indexOf(rank), next = C.RANKS[idx + 1];
    var avgT = S.served ? Math.round(S.serveT / S.served * 10) / 10 : 0;
    var unit = S.served ? Math.round(S.goods / S.served) : 0;
    var acc = S.served + S.wrong ? Math.round(S.served / (S.served + S.wrong) * 100) : 0;
    var rec = { score: S.sales, served: S.served, wrong: S.wrong, left: S.left, streak: S.maxStreak, rush: S.rush, bulk: S.bulk, party: S.party, rank: rank.id, avgT: avgT, unit: unit, acc: acc };
    if (silent !== true) HM.sound.play('end');
    HM.store.addStat('shop', 'sales', S.sales);
    HM.store.addStat('shop', 'served', S.served);
    HM.store.addStat('shop', 'wrong', S.wrong);
    HM.store.addStat('shop', 'left', S.left);
    HM.store.addStat('shop', 'tips', S.tips);
    HM.store.maxStat('shop', 'maxStreak', S.maxStreak);
    if (S.served >= 5) HM.store.maxStat('shop', 'bestUnit', unit);
    if (S.served >= 5) { var cur = HM.store.stat('shop', 'bestAvgT'); if (!cur || avgT * 10 < cur) HM.store.setExtra('shop', 'bestAvgT', Math.round(avgT * 10)); }
    var steps = C.RANKS.map(function (r, i) {
      return '<li class="' + (i <= idx ? 'on' : '') + (i === idx ? ' me' : '') + '">' + (i <= idx ? '✓ ' : '') + HM.esc(r.name) + '</li>';
    }).join('');
    var extra = '<div class="panel rank-panel" id="rank-panel" data-rank="' + rank.id + '"><h3>今日の店の格</h3>' +
      '<div class="rank-main">' + rankSVG(rank.star) + '<div><b id="rank-name">' + HM.esc(rank.name) + '</b><small>' +
      (next ? '次の「' + HM.esc(next.name) + '」まで あと ' + yen(next.min - S.sales) + '円' : '最上位の格') + '</small></div></div>' +
      '<ol class="rank-steps">' + steps + '</ol></div>';
    extra += '<div class="panel"><h3>売上の内訳</h3><table class="stat-table" id="breakdown">' +
      '<tr><th>品代</th><td>' + yen(S.goods) + '<small>円</small></td></tr>' +
      '<tr><th>チップ</th><td>' + yen(S.tips) + '<small>円</small></td></tr>' +
      '<tr><th>ボーナス（連続・団体）</th><td>' + yen(S.bonus) + '<small>円</small></td></tr>' +
      '<tr><th>客単価（品代）</th><td>' + yen(unit) + '<small>円</small></td></tr>' +
      '<tr><th>平均提供時間</th><td>' + (S.served ? avgT.toFixed(1) : '—') + '<small>秒</small></td></tr>' +
      '<tr><th>正確率</th><td>' + acc + '<small>%</small></td></tr></table></div>';
    var mistakes = S.log.filter(function (l) { return !l.ok && l.why !== '待ちきれずに帰った'; }).slice(-3);
    if (mistakes.length) {
      extra += '<div class="panel"><h3>間違えたところ</h3><ul class="miss-list">' + mistakes.map(function (m) { return '<li>' + HM.esc(m.why) + '</li>'; }).join('') + '</ul></div>';
    }
    G.finish({
      rec: rec, silent: silent === true,
      subHTML: '<div class="sub-m">店の格：<b>' + HM.esc(rank.name) + '</b> ' + '★★★★★'.slice(0, rank.star) + '☆☆☆☆☆'.slice(0, 5 - rank.star) + '</div>',
      extraHTML: extra,
      stats: [[S.served + '<small>組</small>', '提供', 'res-served'], [S.maxStreak + '<small>組</small>', '最高連続', 'res-streak'], [(S.wrong + S.left) + '<small>組</small>', 'ミス', 'res-miss']],
      cardStars: rank.star, cardStarMax: 5,
      cardLines: ['店の格「' + rank.name + '」', S.served + '組に提供・客単価 ' + yen(unit) + '円', '平均 ' + avgT.toFixed(1) + '秒' + (S.maxStreak >= 3 ? '・' + S.maxStreak + '組連続' : '')],
      shareLines: ['売上 ' + yen(S.sales) + '円 → 店の格「' + rank.name + '」' + '★★★★★'.slice(0, rank.star), S.served + '組に提供・客単価 ' + yen(unit) + '円・平均 ' + avgT.toFixed(1) + '秒' + (S.maxStreak >= 3 ? '・' + S.maxStreak + '組連続' : '')]
    });
  }

  /* ---------- お手本 ---------- */
  function tutorial(G2, stage) {
    stage.innerHTML = '<div class="tut-shop">' +
      '<div class="ts-top">' + faceSVG(0, 1) + '<div class="ts-bubble"><b>🍺 生ビール ×2</b></div></div>' +
      '<div class="ts-bag" id="ts-bag"><small>お盆</small><span id="ts-items"></span></div>' +
      '<div class="ts-shelf"><button class="item" id="ts-apple" tabindex="-1"><span class="ie">🍺</span><span class="in">生ビール</span></button>' +
      '<button class="item" id="ts-bread" tabindex="-1"><span class="ie">🍗</span><span class="in">唐揚げ</span></button>' +
      '<button class="item" tabindex="-1"><span class="ie">🍢</span><span class="in">焼き鳥</span></button></div>' +
      '<button class="btn primary" id="ts-pay" tabindex="-1">提供する</button></div>';
    var hand = G2.tutHand();
    var items = $('#ts-items');
    G2.tutCap('客の<em>注文</em>を読み…');
    G2.tutAt(900, function () { G2.tutCap('品書きを<em>タップ</em>してお盆へ'); G2.handTo(hand, $('#ts-apple')); });
    G2.tutAt(1700, function () { G2.tap(hand); HM.sound.play('item', 1); items.textContent = '🍺'; });
    G2.tutAt(2300, function () { G2.handTo(hand, $('#ts-bread')); });
    G2.tutAt(3000, function () { G2.tap(hand); HM.sound.play('item', 2); items.textContent = '🍺🍗'; });
    G2.tutAt(3500, function () { G2.tutCap('間違えたら<em>お盆をタップ</em>で1つ戻す'); G2.handTo(hand, $('#ts-bag')); });
    G2.tutAt(4300, function () { G2.tap(hand); HM.sound.play('undo'); items.textContent = '🍺'; });
    G2.tutAt(4900, function () { G2.handTo(hand, $('#ts-apple')); });
    G2.tutAt(5500, function () { G2.tap(hand); HM.sound.play('item', 2); items.textContent = '🍺🍺'; });
    G2.tutAt(6000, function () { G2.tutCap('<em>提供</em>。早いほどチップが増える'); G2.handTo(hand, $('#ts-pay')); });
    G2.tutAt(6800, function () { G2.tap(hand); HM.sound.play('register'); items.textContent = '＋1,160円 チップ＋340円'; });
    G2.tutAt(7800, function () {
      G2.tutCap('「人数分」「○○以外のドリンク」など終盤は注文がひねる。<em>60秒</em>でいくら売れるか');
      G2.tutDone();
    });
  }

  /* ---------- テスト用の窓口（遊びには使わない） ---------- */
  window.__shop = {
    C: C, G: G,
    state: function () {
      if (!S) return null;
      return { t: S.t, sales: S.sales, served: S.served, wrong: S.wrong, left: S.left, streak: S.streak, maxStreak: S.maxStreak, bag: S.bag.slice(),
        cust: S.cust ? { type: S.cust.type, lines: S.cust.lines, wait: S.cust.wait, left: S.cust.left, mood: S.cust.mood, twist: S.cust.twist } : null,
        over: S.over, kinds: phaseAt(S.t).kinds };
    },
    /* 正しい中身（ちゅうもんを みたす いちばん かんたんな 入れ方） */
    answer: function () {
      if (!S || !S.cust) return [];
      var out = [];
      S.cust.lines.forEach(function (l) {
        if (l.type === 'item') for (var i = 0; i < l.n; i++) out.push(l.id);
        else {
          var c = C.ITEMS.filter(function (it, k) { return it.cat === l.cat && it.id !== l.except && k < phaseAt(S.t).kinds; });
          for (var j = 0; j < l.n; j++) out.push(c[j % c.length].id);
        }
      });
      return out;
    },
    check: checkBag,
    makeOrder: function (t, type, twist) { return makeOrder(phaseAt(t), type || 'normal', twist); },
    setTime: function (t) { if (S) S.t = t; },
    setCustomer: function (type, lines) { if (S) setCustomer(type, lines); },
    hold: function (on) { if (S) { if (on) { S.alive = false; cancelAnimationFrame(raf); } else { S.alive = true; lastT = performance.now(); raf = requestAnimationFrame(loop); } } },
    tick: function (dt) { if (S) tick(dt); },
    faceSVG: faceSVG,
    rankOf: rankOf
  };

  G.firstTutorial();
})();
