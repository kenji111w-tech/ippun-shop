/* このゲームの情報・実績（バッジ）の一覧。このゲームだけで完結する。 */
(function () {
  'use strict';
  var HM = (window.HM = window.HM || {});

  HM.TITLE = '1分酒場';
  HM.GAMES = [{ id: 'shop', no: '', title: '1分酒場', repo: 'ippun-shop', unit: '円' }];

  /* 実績。mark は色にたよらない しるし（文字） */
  HM.BADGES = {
    shop: [
      { id: 'first', mark: '1', name: '開店', desc: '注文どおりに1組提供する' },
      { id: 'shoten', mark: '衆', name: '大衆酒場', desc: '1回で売上 15,000円' },
      { id: 'super', mark: '人', name: '人気店', desc: '1回で売上 30,000円' },
      { id: 'dept', mark: '名', name: '名店', desc: '1回で売上 45,000円' },
      { id: 'legend', mark: '列', name: '行列のできる店', desc: '1回で売上 60,000円' },
      { id: 'streak10', mark: '連', name: '10組連続', desc: '10組続けて注文どおりに提供' },
      { id: 'nomiss', mark: '◎', name: 'ミスゼロ', desc: '10組以上、間違いも帰られもなし' },
      { id: 'rush3', mark: '急', name: '早業', desc: '急ぎの客を1回で3組' },
      { id: 'matome', mark: '団', name: '団体さん', desc: '団体客に注文どおり提供' },
      { id: 'party', mark: '杯', name: '人数分', desc: '「人数分」の注文を3組こなす' },
      { id: 'speed', mark: '速', name: '平均3秒台', desc: '10組以上で平均提供時間3.9秒以下' },
      { id: 'plays10', mark: '回', name: '常連', desc: '通算10回営業' }
    ]
  };
  HM.badgeTotal = function (id) {
    var n = 0;
    for (var g in HM.BADGES) if (!id || g === id) n += HM.BADGES[g].length;
    return n;
  };
  /* 定義にある実績だけ数える（古い・壊れた記録があっても数がずれない） */
  HM.badgeGot = function (id) {
    var n = 0;
    for (var g in HM.BADGES) {
      if (id && g !== id) continue;
      var got = HM.store.badges(g);
      HM.BADGES[g].forEach(function (b) { if (got[b.id]) n++; });
    }
    return n;
  };
  HM.modesOf = function (g) { return g.modes || [{ id: 'normal', label: '' }]; };
  HM.gameById = function (id) {
    for (var i = 0; i < HM.GAMES.length; i++) if (HM.GAMES[i].id === id) return HM.GAMES[i];
    return null;
  };
})();
