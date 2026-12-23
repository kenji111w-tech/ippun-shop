/* 効果音とBGM（Web Audio で合成。音声ファイルなし） */
(function () {
  'use strict';
  var HM = (window.HM = window.HM || {});
  var ctx = null, master = null, bgmGain = null;
  var bgmTimer = null, bgmStep = 0, bgmNext = 0, bgmWanted = false;

  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
      bgmGain = ctx.createGain();
      bgmGain.gain.value = 0.0;
      bgmGain.connect(master);
    } catch (e) { ctx = null; }
    return ctx;
  }
  // iOS はユーザー操作の中で resume が必要
  // iOS で 電話・アラームなどで 止まった（interrupted）ときも 次の タップで 戻す。消音スイッチでも 鳴るよう playback に
  function unlock() {
    var c = ensure();
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) { /* noop */ }
    if (c && c.state !== 'running' && !document.hidden) { try { c.resume(); } catch (e) { /* noop */ } }
  }
  ['pointerdown', 'touchend', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, unlock, { capture: true, passive: true });
  });

  function seOn() { return HM.store ? HM.store.settings().se : true; }
  function bgmOn() { return HM.store ? HM.store.settings().bgm : true; }

  function tone(freq, start, dur, type, vol, dest, slideTo) {
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(dest || master);
    o.start(start); o.stop(start + dur + 0.02);
  }

  /* ノイズ（ガサッ・ドスン用） */
  var noiseBuf = null;
  function noise(start, dur, vol, freq, q, dest) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      var ch = noiseBuf.getChannelData(0);
      for (var i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = 'bandpass'; f.frequency.value = freq || 1200; f.Q.value = q || 1;
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    s.connect(f); f.connect(g); g.connect(dest || master);
    s.start(start); s.stop(start + dur + 0.02);
  }
  var SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36]; // ペンタトニック
  function semi(base, k) { return base * Math.pow(2, k / 12); }

  var SE = {
    tap: function (t) { tone(520, t, 0.05, 'sine', 0.08); },
    tick: function (t) { tone(880, t, 0.08, 'sine', 0.12); },
    go: function (t) { tone(1320, t, 0.2, 'sine', 0.16); },
    /* ① タワー */
    place: function (t) { // ずれて置いた：コトン
      tone(240, t, 0.09, 'triangle', 0.22, null, 150);
      noise(t, 0.06, 0.12, 900, 2);
    },
    perfect: function (t, n) { // パーフェクト：続くほど音が上がる
      var k = SCALE[Math.min(Math.max((n || 1) - 1, 0), SCALE.length - 1)];
      var f = semi(523.25, k);
      tone(f, t, 0.22, 'triangle', 0.2);
      tone(f * 2, t + 0.01, 0.16, 'sine', 0.07);
      tone(f * 1.5, t + 0.07, 0.2, 'sine', 0.06);
    },
    grow: function (t) { // 幅が回復
      [0, 4, 7, 12].forEach(function (k, i) { tone(semi(784, k), t + i * 0.06, 0.16, 'sine', 0.1); });
    },
    cut: function (t) { noise(t, 0.12, 0.1, 2400, 0.8); },
    crash: function (t) {
      tone(140, t, 0.4, 'sine', 0.3, null, 50);
      noise(t, 0.35, 0.2, 400, 0.7);
    },
    milestone: function (t) {
      [523, 659, 784, 1047].forEach(function (f, i) { tone(f, t + i * 0.08, 0.22, 'triangle', 0.1); });
    },
    best: function (t) {
      [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, t + i * 0.07, 0.25, 'triangle', 0.11); });
      tone(392, t, 0.5, 'sine', 0.08);
    },
    /* ② ショップ（1分酒場・設定書 v1 の 4つの 家族） */
    item: function (t, n) { // ①UI：お盆に のせる（器が コトッ）
      var f = 520 + ((n || 0) % 5) * 45;
      tone(f, t, 0.06, 'sine', 0.13, null, f * 1.2);
      tone(f * 2.76, t, 0.05, 'sine', 0.025);
      noise(t, 0.03, 0.05, 2600, 2);
    },
    clink: function (t, n) { // ①UI：グラスを のせる（チン）— 少し ずれた 倍音で ガラスの 音
      var f = 2350 + ((n || 0) % 4) * 120;
      [[1, 0.07, 0.5], [2.32, 0.03, 0.35], [3.86, 0.018, 0.22], [5.4, 0.01, 0.14]].forEach(function (p) { tone(f * p[0], t, p[2], 'sine', p[1]); });
      tone(f * 1.006, t + 0.004, 0.45, 'sine', 0.03);
      noise(t, 0.015, 0.05, 6000, 3);
    },
    undo: function (t) { tone(600, t, 0.08, 'sine', 0.1, null, 380); },
    register: function (t) { // ②よい：レジ（キーの カチャ → 引き出しの ガシャ → ベルの チーン）
      noise(t, 0.025, 0.08, 3800, 4); noise(t + 0.05, 0.025, 0.07, 3400, 4);
      tone(180, t + 0.1, 0.09, 'triangle', 0.08, null, 110); noise(t + 0.1, 0.08, 0.08, 1400, 1.2);
      [[1, 0.15, 0.7], [2.76, 0.05, 0.45], [5.4, 0.02, 0.25]].forEach(function (p) { tone(2093 * p[0], t + 0.16, p[2], 'sine', p[1]); });
      tone(2637, t + 0.17, 0.4, 'sine', 0.04);
    },
    bonus: function (t) { // ②よい：上がる 3音（グラスの ような）
      [1047, 1319, 1568].forEach(function (f, i) { tone(f, t + i * 0.06, 0.2, 'triangle', 0.08); tone(f * 2.32, t + i * 0.06, 0.12, 'sine', 0.02); });
    },
    wrong: function (t) { // ③こまる：低い 1音＋ノイズ
      tone(196, t, 0.26, 'triangle', 0.14, null, 150);
      noise(t, 0.12, 0.06, 500, 1);
    },
    // ②よい：連続の お祝い（3・5・10…）：数が ふえるほど 音が ふえる（ジャズの 和音 F6/9 を 上へ）
    streak: function (t, n) { [698, 880, 1047, 1175, 1568].slice(0, n >= 10 ? 5 : n >= 5 ? 4 : 3).forEach(function (f, i) { tone(f, t + i * 0.07, 0.22, 'triangle', 0.08); tone(f * 2, t + i * 0.07, 0.1, 'sine', 0.02); }); },
    // ②よい：お客さんが よろこぶ：小さく 上がる ふた声
    happy: function (t) { tone(660, t + 0.36, 0.07, 'sine', 0.05, null, 880); tone(880, t + 0.44, 0.09, 'sine', 0.05, null, 1100); },
    leave: function (t) { // ③こまる：ため息の ように 下がる 1音＋ドアの 音
      tone(392, t, 0.34, 'triangle', 0.1, null, 220);
      noise(t + 0.18, 0.1, 0.05, 700, 1.5);
    },
    door: function (t) { // ドアベル（カラン コロン）：鐘の 倍音を 2つ
      [[1568, 0], [1245, 0.11]].forEach(function (b) {
        [[1, 0.06, 0.5], [2.41, 0.025, 0.32], [3.9, 0.012, 0.2]].forEach(function (p) { tone(b[0] * p[0], t + b[1], p[2], 'sine', p[1]); });
      });
    },
    /* 共通 */
    end: function (t) { // ④大きな ほめ：閉店の ファンファーレ（Fmaj9 を 上へ ＋ 最後に ベル）1.3 秒
      duck(1.6);
      [349, 440, 523, 659, 784].forEach(function (f, i) { tone(f, t + i * 0.09, 0.42, 'triangle', 0.1); });
      [[1, 0.09, 0.9], [2.76, 0.03, 0.6]].forEach(function (p) { tone(1047 * p[0], t + 0.5, p[2], 'sine', p[1]); });
      tone(175, t, 0.9, 'sine', 0.1);
    },
    badge: function (t) {
      duck(1.2);
      [1568, 2093, 2637, 3136].forEach(function (f, i) { tone(f, t + i * 0.07, 0.2, 'sine', 0.07); });
    },
    chime: function (t, n) { // ③ 正解：キンコン（つづくほど 少し高く）
      var b = semi(784, Math.min(n || 0, 8));
      tone(b, t, 0.18, 'sine', 0.12); tone(b * 1.26, t + 0.12, 0.3, 'sine', 0.11);
    },
    choo: function (t) { tone(660, t, 0.12, 'square', 0.035); tone(554, t + 0.13, 0.2, 'square', 0.035); }, // ③ 電車：ポッポー
    think: function (t) { tone(700, t, 0.06, 'sine', 0.06); tone(760, t + 0.18, 0.06, 'sine', 0.06); tone(820, t + 0.36, 0.06, 'sine', 0.06); },
    lose: function (t) { [523, 466, 392, 311].forEach(function (f, i) { tone(f, t + i * 0.14, 0.22, 'triangle', 0.1); }); },
    win: function (t) { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone(f, t + i * 0.08, 0.22, 'triangle', 0.1); }); },
    puni: function (t, n) { // ④ ぷにっ
      var f = 380 + ((n || 0) % 5) * 30;
      tone(f, t, 0.09, 'sine', 0.16, null, f * 1.9);
    },
    hatch: function (t) { noise(t, 0.08, 0.12, 3000, 1); [659, 784, 988, 1319].forEach(function (f, i) { tone(f, t + 0.1 + i * 0.07, 0.2, 'triangle', 0.1); }); },
    coin: function (t) { tone(988, t, 0.07, 'square', 0.05); tone(1319, t + 0.07, 0.18, 'square', 0.05); },
    yum: function (t) { tone(500, t, 0.08, 'sine', 0.12, null, 700); tone(520, t + 0.14, 0.08, 'sine', 0.12, null, 760); },
    snore: function (t) { tone(180, t, 0.5, 'sine', 0.07, null, 140); },
    stamp: function (t) {
      tone(220, t, 0.12, 'sine', 0.25, null, 110);
      tone(1568, t + 0.1, 0.25, 'sine', 0.06);
    }
  };

  /* 曲（設定書 v1）：タイトル・結果＝「のれんの 奥の 夜」、営業中＝「カウンター越しの スウィング」。
     tools/music/ippun_tracks.py で 作った オリジナル（60 秒の 切れ目なし ループ） */
  var MUS = window.KyuMusic ? window.KyuMusic.create({
    tracks: { title: { url: 'audio/title.m4a', len: 60 }, play: { url: 'audio/play.m4a', len: 60 } },
    vol: 0.15, ctx: ensure, preload: { title: ['play'] }
  }) : null;
  var musWant = 'title';
  function musFailed(name) { return !MUS || MUS.info().failed.indexOf(name) >= 0; }
  function musApply() {
    if (!MUS) return;
    MUS.setEnabled(bgmOn());
    MUS.setTrack(musWant);
  }
  var duckT = 0;
  function duck(sec) {
    if (!MUS) return;
    MUS.duck(true); clearTimeout(duckT);
    duckT = setTimeout(function () { MUS.duck(false); }, sec * 1000);
  }
  setTimeout(musApply, 0);

  HM.sound = {
    music: function () { return MUS ? MUS.info() : null; },
    ctx: function () { return ctx; },
    play: function (name, arg) {
      if (!seOn()) return;
      var c = ensure();
      if (!c || !SE[name]) return;
      try { SE[name](c.currentTime + 0.005, arg); } catch (e) { /* noop */ }
    },
    bgmStart: function () {
      bgmWanted = true;
      musWant = 'play'; musApply();
      if (!bgmOn() || !musFailed('play')) return;   // 曲が 読めないときだけ 今までの 合成の ループ
      var c = ensure();
      if (!c || bgmTimer) return;
      bgmStep = 0;
      bgmNext = c.currentTime + 0.1;
      bgmGain.gain.cancelScheduledValues(c.currentTime);
      bgmGain.gain.setValueAtTime(0.0001, c.currentTime);
      bgmGain.gain.exponentialRampToValueAtTime(1, c.currentTime + 0.6);
      bgmTimer = setInterval(schedule, 60);
      schedule();
    },
    bgmStop: function (keepWanted) {
      if (!keepWanted) { bgmWanted = false; musWant = 'title'; }
      musApply();
      if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
      if (ctx && bgmGain) {
        bgmGain.gain.cancelScheduledValues(ctx.currentTime);
        bgmGain.gain.setValueAtTime(bgmGain.gain.value || 0.0001, ctx.currentTime);
        bgmGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
      }
    },
    // 設定を変えたとき鳴っている BGM に反映
    refresh: function () {
      musApply();
      if (!bgmOn()) HM.sound.bgmStop(true);
      else if (bgmWanted && !bgmTimer && musFailed('play')) HM.sound.bgmStart();
    },
    isBgmPlaying: function () { return !!bgmTimer || (bgmWanted && bgmOn() && !musFailed('play')); },
    /* opts: { bpm, chords:[[f,f,f]…], pattern:[…], vol } */
    setBgm: function (opts) {
      if (opts.bpm) STEP = 60 / opts.bpm / 2;
      if (opts.chords) CHORDS = opts.chords;
      if (opts.pattern) PATTERN = opts.pattern;
      if (opts.vol) BGM_VOL = opts.vol;
    }
  };
  /* 軽い振動（対応端末だけ。iPhone などは何もしない） */
  HM.vibrate = function (ms) {
    if (!HM.store || !HM.store.settings().vibe) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; // まだ さわっていない ページでは ふるわせない
    if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* noop */ } }
  };
  /* BGM：控えめな短いループ（ゲームごとに HM.sound.setBgm で 速さと和音を変えられる） */
  var STEP = 60 / 112 / 2; // 8分音符
  var BGM_VOL = 0.024;
  var CHORDS = [
    [261.63, 329.63, 392.0],  // C
    [220.0, 261.63, 329.63],  // Am
    [174.61, 220.0, 261.63],  // F
    [196.0, 246.94, 293.66]   // G
  ];
  var PATTERN = [0, 1, 2, 1, 2, 1, 0, 2];
  function schedule() {
    if (!ctx) return;
    while (bgmNext < ctx.currentTime + 0.25) {
      var bar = Math.floor(bgmStep / 8) % CHORDS.length;
      var s = bgmStep % 8;
      var ch = CHORDS[bar];
      var f = ch[PATTERN[s]] * 2;
      tone(f, bgmNext, STEP * 0.9, 'triangle', BGM_VOL, bgmGain);
      if (s === 0 || s === 4) tone(ch[0] / 2, bgmNext, STEP * 3.6, 'sine', 0.05, bgmGain);
      bgmNext += STEP;
      bgmStep = (bgmStep + 1) % (8 * CHORDS.length);
    }
  }
  document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    if (document.hidden) { try { ctx.suspend(); } catch (e) { /* noop */ } }
    else if (ctx.state !== 'running') { try { ctx.resume(); } catch (e) { /* noop */ } }
  });
})();
