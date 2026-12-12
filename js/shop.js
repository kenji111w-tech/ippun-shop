/* ② 1分ショップ */
(function () {
  'use strict';
  var HM = window.HM, $ = HM.$;

  /* ---------- 仮決めの数字（ここだけ変えれば 調整できる） ---------- */
  var C = {
    TIME: 60,                    // 1プレイの秒数
    ITEMS: [                     // 出てくる順（序盤は 前の6つ、中盤 8つ、終盤 9つ）
      { id: 'apple', e: '🍎', name: 'りんご', price: 120, cat: 'fruit' },
      { id: 'banana', e: '🍌', name: 'バナナ', price: 100, cat: 'fruit' },
      { id: 'bread', e: '🍞', name: 'パン', price: 150, cat: 'food' },
      { id: 'milk', e: '🥛', name: 'ぎゅうにゅう', price: 180, cat: 'drink' },
      { id: 'onigiri', e: '🍙', name: 'おにぎり', price: 130, cat: 'food' },
      { id: 'carrot', e: '🥕', name: 'にんじん', price: 90, cat: 'veg' },
      { id: 'orange', e: '🍊', name: 'みかん', price: 80, cat: 'fruit' },
      { id: 'juice', e: '🧃', name: 'ジュース', price: 120, cat: 'drink' },
      { id: 'grape', e: '🍇', name: 'ぶどう', price: 300, cat: 'fruit' }
    ],
    CATS: { fruit: 'くだもの', drink: 'のみもの' },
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
    BULK_CHANCE: 0.1,            // まとめ買い：5〜6こ、まち時間 ×1.3、ボーナス 200円
    BULK_MIN: 5, BULK_MAX: 6, BULK_WAIT: 1.3, BULK_BONUS: 200,
    TIP_RATE: 0.3,               // チップ = 商品代 × 0.3 × のこり時間の わりあい（10円きざみ）
    STREAK_FROM: 3,              // 3人つづけて せいかいから はんじょう ボーナス
    STREAK_STEP: 30, STREAK_MAX: 150,  // 3人目 +30円、4人目 +60円 … 150円まで
    BAG_MAX: 8,
    NEXT_DELAY: 0.7,             // つぎの お客さんまで（びょう）
    MOOD: [0.6, 0.3],            // ゲージが 6わり いじょう にこにこ、3わり いじょう ふつう、それより下 イライラ
    RANKS: [                     // ランク（売上）
      { min: 0, name: '屋台', id: 'yatai' },
      { min: 3000, name: '商店', id: 'shoten' },
      { min: 6000, name: 'スーパー', id: 'super' },
      { min: 10000, name: 'デパート', id: 'dept' }
    ]
  };
  var ITEM = {};
  C.ITEMS.forEach(function (it) { ITEM[it.id] = it; });

  var LOOKS = [
    { skin: '#f6d2b0', hair: '#3b2a20', style: 0 }, { skin: '#eac09a', hair: '#8a5a2b', style: 1 },
    { skin: '#f3cfa8', hair: '#222', style: 2 }, { skin: '#d9a47a', hair: '#6b4a8a', style: 1 },
    { skin: '#f6d2b0', hair: '#b0b0b0', style: 3 }, { skin: '#e8b98e', hair: '#c4471a', style: 0 }
  ];
  function yen(v) { return Number(v).toLocaleString('ja-JP'); }
  function rankOf(v) { var r = C.RANKS[0]; C.RANKS.forEach(function (x) { if (v >= x.min) r = x; }); return r; }

  var G = HM.shell({
    id: 'shop', no: '②', title: '1分ショップ', unit: '円', fmt: yen,
    catch: 'ちゅうもんどおりに ふくろへ。1分で いくら うれるかな',
    hero: heroSVG(),
    tutorial: tutorial,
    onStart: start,
    badgeOK: function (id, rec) {
      switch (id) {
        case 'first': return rec.served >= 1;
        case 'shoten': return rec.score >= 3000;
        case 'super': return rec.score >= 6000;
        case 'dept': return rec.score >= 10000;
        case 'streak10': return rec.streak >= 10;
        case 'nomiss': return rec.served >= 8 && rec.wrong === 0 && rec.left === 0;
        case 'rush3': return rec.rush >= 3;
        case 'matome': return rec.bulk >= 1;
      }
      return false;
    }
  });
  HM.sound.setBgm({ bpm: 132, vol: 0.022, chords: [[261.63, 329.63, 392.0], [220.0, 277.18, 329.63], [293.66, 369.99, 440.0], [196.0, 246.94, 293.66]], pattern: [0, 1, 2, 1, 0, 2, 1, 2] });

  function heroSVG() {
    return '<svg viewBox="0 0 300 150" aria-hidden="true">' +
      '<rect width="300" height="150" rx="14" fill="#fbe7c6"/>' +
      [0, 1, 2, 3, 4, 5].map(function (i) { return '<rect x="' + (10 + i * 46.6) + '" y="8" width="46.6" height="30" fill="' + (i % 2 ? '#fffdf6' : '#d9480f') + '"/>'; }).join('') +
      '<rect x="10" y="8" width="280" height="30" fill="none" stroke="#2b1d14" stroke-width="3"/>' +
      '<rect x="10" y="112" width="280" height="30" fill="#a0643a" stroke="#2b1d14" stroke-width="3"/>' +
      faceSVG(0, 2).replace('<svg ', '<svg x="22" y="44" width="70" height="70" ') +
      '<rect x="104" y="50" width="176" height="52" rx="12" fill="#fff" stroke="#2b1d14" stroke-width="3"/>' +
      '<text x="118" y="73" font-size="17" font-weight="800" fill="#23263a">🍎 りんご ×2</text>' +
      '<text x="118" y="95" font-size="17" font-weight="800" fill="#23263a">🍞 パン ×1</text></svg>';
  }

  /* お客さんの顔（mood 0=にこにこ 1=ふつう 2=イライラ） */
  function faceSVG(mood, look) {
    var L = LOOKS[look % LOOKS.length];
    var s = '<svg viewBox="0 0 100 100" class="face-svg" aria-hidden="true">';
    s += '<circle cx="50" cy="54" r="38" fill="' + L.skin + '" stroke="#2b1d14" stroke-width="3"/>';
    if (L.style === 0) s += '<path d="M14 50 C14 14 86 14 86 50 C78 34 60 28 50 30 C38 28 22 34 14 50Z" fill="' + L.hair + '" stroke="#2b1d14" stroke-width="3"/>';
    if (L.style === 1) s += '<path d="M12 60 C8 14 92 14 88 60 L82 44 C70 30 30 30 18 44Z" fill="' + L.hair + '" stroke="#2b1d14" stroke-width="3"/>';
    if (L.style === 2) s += '<path d="M16 46 C20 18 80 18 84 46 L74 34 L62 40 L50 30 L38 40 L26 34Z" fill="' + L.hair + '" stroke="#2b1d14" stroke-width="3"/>';
    if (L.style === 3) s += '<circle cx="50" cy="16" r="10" fill="' + L.hair + '" stroke="#2b1d14" stroke-width="3"/><path d="M16 48 C18 20 82 20 84 48 C70 36 30 36 16 48Z" fill="' + L.hair + '" stroke="#2b1d14" stroke-width="3"/>';
    if (mood === 0) {
      s += '<path d="M30 56 q6 -8 12 0 M58 56 q6 -8 12 0" fill="none" stroke="#2b1d14" stroke-width="4" stroke-linecap="round"/>';
      s += '<path d="M34 70 q16 16 32 0" fill="#fff" stroke="#2b1d14" stroke-width="4" stroke-linejoin="round"/>';
      s += '<circle cx="26" cy="68" r="5" fill="#f08a8a" opacity=".6"/><circle cx="74" cy="68" r="5" fill="#f08a8a" opacity=".6"/>';
    } else if (mood === 1) {
      s += '<circle cx="36" cy="56" r="4.5" fill="#2b1d14"/><circle cx="64" cy="56" r="4.5" fill="#2b1d14"/>';
      s += '<path d="M38 74 h24" stroke="#2b1d14" stroke-width="4" stroke-linecap="round"/>';
    } else {
      s += '<path d="M27 46 l14 6 M73 46 l-14 6" stroke="#2b1d14" stroke-width="4" stroke-linecap="round"/>';
      s += '<circle cx="36" cy="58" r="4" fill="#2b1d14"/><circle cx="64" cy="58" r="4" fill="#2b1d14"/>';
      s += '<path d="M36 78 q14 -12 28 0" fill="none" stroke="#2b1d14" stroke-width="4" stroke-linecap="round"/>';
      s += '<path d="M78 18 l4 8 l8 -4 l-4 8 l8 4 l-8 4 l4 8 l-8 -4 l-4 8 l-4 -8" fill="#d9480f" stroke="#2b1d14" stroke-width="2"/>';
    }
    return s + '</svg>';
  }
  var MOOD_TEXT = ['にこにこ', 'ふつう', 'イライラ'];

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
      var fruits = pool.filter(function (it) { return it.cat === 'fruit'; });
      var drinks = pool.filter(function (it) { return it.cat === 'drink'; });
      var useDrink = drinks.length >= 2 && rnd() < 0.3;
      var catN = 2;
      if (useDrink) lines.push({ type: 'cat', cat: 'drink', except: null, n: catN });
      else lines.push({ type: 'cat', cat: 'fruit', except: pick(fruits).id, n: catN });
      var cat = useDrink ? 'drink' : 'fruit';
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
    if (l.type === 'item') return ITEM[l.id].name + ' ×' + l.n;
    return (l.except ? ITEM[l.except].name + ' いがいの ' : '') + C.CATS[l.cat] + (l.except ? '' : ' なんでも') + ' ' + l.n + 'こ';
  }
  function lineHTML(l) {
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
      if (have < l.n) { short.push(ITEM[l.id].name + 'が ' + (l.n - have) + 'こ たりない'); cnt[l.id] = 0; }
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
      if (need > 0) short.push((l.except ? ITEM[l.except].name + ' いがいの ' : '') + C.CATS[l.cat] + 'が ' + need + 'こ たりない');
    });
    C.ITEMS.forEach(function (it) {
      var n = cnt[it.id] || 0;
      if (!n) return;
      if (exceptOf[it.id]) extra.push(it.name + 'は いらない（' + it.name + ' いがい）');
      else if (ordered[it.id]) extra.push(it.name + 'が ' + n + 'こ おおい');
      else extra.push(it.name + 'は たのまれていない');
    });
    var all = extra.concat(short);
    return all.length ? all.slice(0, 2).join('／') : null;
  }

  function start() {
    S = {
      t: 0, sales: 0, served: 0, wrong: 0, left: 0, streak: 0, maxStreak: 0, rush: 0, bulk: 0, tips: 0, bonus: 0,
      cust: null, bag: [], gap: 0.2, over: false, alive: true, look: Math.floor(Math.random() * 6), log: []
    };
    renderShelf();
    renderBag();
    $('#order').innerHTML = '';
    $('#face').innerHTML = '';
    $('#mood').textContent = '';
    $('#ctag').hidden = true;
    $('#streak').hidden = true;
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
        '<span class="ie">' + it.e + '</span><span class="in">' + HM.esc(it.name) + '</span><span class="ip">' + it.price + '円</span></button>';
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
    toastPop('しなものが ふえた！', 'info');
  }

  function renderBag() {
    var el = $('#bag-items');
    if (!S.bag.length) { el.innerHTML = '<span class="bag-empty">しなものを タップして いれる</span>'; return; }
    el.innerHTML = S.bag.map(function (id, i) {
      return '<button class="chip" data-i="' + i + '" aria-label="' + ITEM[id].name + 'を もどす"><span>' + ITEM[id].e + '</span><small>' + HM.esc(ITEM[id].name) + '</small></button>';
    }).join('');
  }

  function newCustomer() {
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
    S.cust = { type: type, lines: lines, wait: wait, left: wait, mood: -1, look: S.look, twist: lines.some(function (l) { return l.type === 'cat'; }) };
    S.bag = [];
    renderBag();
    $('#order').innerHTML = lines.map(lineHTML).join('');
    var tag = $('#ctag');
    tag.hidden = type === 'normal' && !S.cust.twist;
    tag.className = 'tag ' + type;
    tag.textContent = type === 'rush' ? '⚡ いそぎ（チップ 2ばい）' : type === 'bulk' ? '🛍 まとめ買い（+' + C.BULK_BONUS + '円）' : 'よく 読んでね';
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

  function paintStreak() {
    var s = $('#streak');
    if (S.streak >= 2) { s.hidden = false; s.textContent = S.streak + 'れんぞく！'; } else s.hidden = true;
  }

  /* ---------- そうさ ---------- */
  function addItem(id) {
    if (!S || S.over || !S.cust) return;
    if (S.bag.length >= C.BAG_MAX) { toastPop('ふくろが いっぱい', 'info', 800); return; }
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
    if (!S.bag.length) { toastPop('ふくろが からっぽ だよ', 'info', 900); return; }
    var c = S.cust;
    var why = checkBag(c.lines, S.bag);
    if (why) {
      S.wrong++; S.streak = 0;
      S.log.push({ ok: false, why: why });
      HM.sound.play('wrong');
      HM.vibrate([40, 40, 40]);
      c.mood = 2; $('#face').innerHTML = faceSVG(2, c.look); $('#mood').textContent = 'おこった'; $('#mood').className = 'mood m2';
      toastPop('<b>ちがうよ！</b><span id="why">' + HM.esc(why) + '</span>', 'bad', 1700);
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
    var total = goods + tip + bonus;
    S.sales += total; S.tips += tip; S.bonus += bonus;
    S.log.push({ ok: true, goods: goods, tip: tip, bonus: bonus });
    HM.sound.play('register');
    if (bonus) setTimeout(function () { HM.sound.play('bonus'); }, 260);
    HM.vibrate(12);
    $('#sales').textContent = yen(S.sales);
    $('#face').innerHTML = faceSVG(0, c.look); $('#mood').textContent = 'ありがとう！'; $('#mood').className = 'mood m0';
    floatAt($('#counter'), '+' + yen(total) + '円', 'plus');
    var detail = '商品 ' + yen(goods) + '円' + (tip ? '＋チップ ' + yen(tip) + '円' : '') + (bonus ? '＋' + (c.type === 'bulk' ? 'まとめ買い・' : '') + (S.streak >= C.STREAK_FROM ? 'はんじょう ' : '') + 'ボーナス ' + yen(bonus) + '円' : '');
    toastPop('<b>まいど！</b><span>' + HM.esc(detail) + '</span>', 'good', 1100);
    leaveCustomer();
    paintStreak();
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
    if (S && S.over) finish(true); // へいてんの あとに やめた：記録・スタンプは のこす（けっかは 出さない）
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
        S.log.push({ ok: false, why: 'まちきれずに かえった' });
        HM.sound.play('leave');
        toastPop('<b>まちきれずに かえっちゃった…</b>', 'bad', 1200);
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
    toastPop('<b>へいてん！</b>', 'info', 900);
    var mine = S;
    finishT = setTimeout(function () { if (S === mine) finish(); }, 900);
  }
  var finishT = 0;

  function rankSVG(id) {
    var s = '<svg viewBox="0 0 120 90" class="rank-svg" aria-hidden="true"><rect x="0" y="80" width="120" height="10" fill="#a0643a"/>';
    if (id === 'yatai') s += '<rect x="30" y="50" width="60" height="30" fill="#c98a4b" stroke="#2b1d14" stroke-width="3"/><path d="M24 50 L60 26 L96 50Z" fill="#d9480f" stroke="#2b1d14" stroke-width="3"/>';
    if (id === 'shoten') s += '<rect x="22" y="36" width="76" height="44" fill="#fffdf6" stroke="#2b1d14" stroke-width="3"/><rect x="18" y="26" width="84" height="12" fill="#2f6fb3" stroke="#2b1d14" stroke-width="3"/><rect x="50" y="56" width="20" height="24" fill="#a0643a" stroke="#2b1d14" stroke-width="2"/>';
    if (id === 'super') s += '<rect x="8" y="30" width="104" height="50" fill="#fffdf6" stroke="#2b1d14" stroke-width="3"/><rect x="8" y="22" width="104" height="12" fill="#2e7d5b" stroke="#2b1d14" stroke-width="3"/><rect x="16" y="44" width="36" height="22" fill="#bfe3f5" stroke="#2b1d14" stroke-width="2"/><rect x="68" y="44" width="36" height="36" fill="#bfe3f5" stroke="#2b1d14" stroke-width="2"/>';
    if (id === 'dept') {
      s += '<rect x="28" y="6" width="64" height="74" fill="#fffdf6" stroke="#2b1d14" stroke-width="3"/>';
      for (var r = 0; r < 5; r++) for (var c = 0; c < 3; c++) s += '<rect x="' + (36 + c * 18) + '" y="' + (12 + r * 12) + '" width="12" height="7" fill="#f2b632"/>';
      s += '<path d="M52 2 h16 v4 h-16z" fill="#d9480f"/>';
    }
    return s + '</svg>';
  }

  function finish(silent) {
    if (S.recorded) return;
    S.recorded = true;
    var rank = rankOf(S.sales), idx = C.RANKS.indexOf(rank), next = C.RANKS[idx + 1];
    var rec = { score: S.sales, served: S.served, wrong: S.wrong, left: S.left, streak: S.maxStreak, rush: S.rush, bulk: S.bulk, rank: rank.id };
    if (silent !== true) HM.sound.play('end');
    var steps = C.RANKS.map(function (r, i) {
      return '<li class="' + (i <= idx ? 'on' : '') + (i === idx ? ' me' : '') + '">' + (i <= idx ? '✓ ' : '') + HM.esc(r.name) + '</li>';
    }).join('');
    var extra = '<div class="panel rank-panel" id="rank-panel" data-rank="' + rank.id + '"><h3>きょうの お店</h3>' +
      '<div class="rank-main">' + rankSVG(rank.id) + '<div><b id="rank-name">' + HM.esc(rank.name) + '</b><small>' +
      (next ? 'つぎの「' + HM.esc(next.name) + '」まで あと ' + yen(next.min - S.sales) + '円' : 'いちばん 上の ランク！') + '</small></div></div>' +
      '<ol class="rank-steps">' + steps + '</ol></div>';
    var mistakes = S.log.filter(function (l) { return !l.ok && l.why !== 'まちきれずに かえった'; }).slice(-3);
    if (mistakes.length) {
      extra += '<div class="panel"><h3>まちがえた ところ</h3><ul class="miss-list">' + mistakes.map(function (m) { return '<li>' + HM.esc(m.why) + '</li>'; }).join('') + '</ul></div>';
    }
    G.finish({
      rec: rec, silent: silent === true,
      subHTML: '<div class="sub-m">お店の ランク：<b>' + HM.esc(rank.name) + '</b></div>',
      extraHTML: extra,
      stats: [[S.served + '<small>人</small>', 'おかいけい', 'res-served'], [S.maxStreak + '<small>れん</small>', 'れんぞく', 'res-streak'], [(S.wrong + S.left) + '<small>人</small>', 'ざんねん', 'res-miss']],
      shareLines: ['🏪 ' + yen(S.sales) + '円 うりあげ → ランク「' + rank.name + '」', '🧾 ' + S.served + '人に おかいけい' + (S.maxStreak >= 3 ? '・' + S.maxStreak + 'れんぞく' : '')]
    });
  }

  /* ---------- お手本 ---------- */
  function tutorial(G2, stage) {
    stage.innerHTML = '<div class="tut-shop">' +
      '<div class="ts-top">' + faceSVG(0, 1) + '<div class="ts-bubble"><b>🍎 りんご ×2</b></div></div>' +
      '<div class="ts-bag" id="ts-bag"><small>ふくろ</small><span id="ts-items"></span></div>' +
      '<div class="ts-shelf"><button class="item" id="ts-apple" tabindex="-1"><span class="ie">🍎</span><span class="in">りんご</span></button>' +
      '<button class="item" id="ts-bread" tabindex="-1"><span class="ie">🍞</span><span class="in">パン</span></button>' +
      '<button class="item" tabindex="-1"><span class="ie">🥛</span><span class="in">ぎゅうにゅう</span></button></div>' +
      '<button class="btn primary" id="ts-pay" tabindex="-1">お会計</button></div>';
    var hand = G2.tutHand();
    var items = $('#ts-items');
    G2.tutCap('お客さんの <em>ちゅうもん</em>を 見て…');
    G2.tutAt(900, function () { G2.tutCap('しなものを <em>タップ</em>して ふくろへ'); G2.handTo(hand, $('#ts-apple')); });
    G2.tutAt(1700, function () { G2.tap(hand); HM.sound.play('item', 1); items.textContent = '🍎'; });
    G2.tutAt(2300, function () { G2.handTo(hand, $('#ts-bread')); });
    G2.tutAt(3000, function () { G2.tap(hand); HM.sound.play('item', 2); items.textContent = '🍎🍞'; });
    G2.tutAt(3500, function () { G2.tutCap('まちがえたら <em>ふくろを タップ</em>で 1つ もどす'); G2.handTo(hand, $('#ts-bag')); });
    G2.tutAt(4300, function () { G2.tap(hand); HM.sound.play('undo'); items.textContent = '🍎'; });
    G2.tutAt(4900, function () { G2.handTo(hand, $('#ts-apple')); });
    G2.tutAt(5500, function () { G2.tap(hand); HM.sound.play('item', 2); items.textContent = '🍎🍎'; });
    G2.tutAt(6000, function () { G2.tutCap('<em>お会計</em>！ 早いほど チップが ふえる'); G2.handTo(hand, $('#ts-pay')); });
    G2.tutAt(6800, function () { G2.tap(hand); HM.sound.play('register'); items.textContent = '＋240円 チップ＋80円'; });
    G2.tutAt(7800, function () {
      G2.tutCap('お客さんの ゲージが なくなると かえっちゃう。<em>60びょう</em>で いくら うれるかな？');
      G2.tutDone();
    });
  }

  /* ---------- テスト用の窓口（遊びには使わない） ---------- */
  window.__shop = {
    C: C,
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
