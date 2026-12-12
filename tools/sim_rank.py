"""店の格の区切りを決めるための 自動操作シミュレーション: python3 tools/sim_rank.py [回数]
本物の ゲーム（js/shop.js）を ブラウザで 動かし、時間は __shop.tick で 進める（1回 60秒を 一瞬で）。
人の 遊び方を 3段階で まねる（読む時間・1タップの 間・押しまちがい・気づいて 戻す・ひねった注文の 読みちがい）。
結果：段階ごとの 売上の 分布（中央値・四分位）と、今の 区切りで どの格に なったかの 割合。"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "tests"))
from playwright.sync_api import sync_playwright  # noqa: E402
import helpers  # noqa: E402

helpers.KEY = "ippun-shop.v2"
QUIET = {"tutorial": {"shop": True}, "settings": {"se": False, "bgm": False}}

# 人の モデル（秒）。read：注文を 読む＝ 基本＋1行ごと＋ひねり。tap：1タップの 間（反応）。
# err：1タップの 押しまちがい率、notice：気づいて 戻す 率、misread：ひねった注文を 読みちがえる 率
PROFILES = {
    "初めて": {"read": [1.2, 0.5, 1.5], "tap": [0.6, 1.2], "err": 0.08, "notice": 0.5, "misread": 0.2},
    "慣れた": {"read": [0.7, 0.3, 0.8], "tap": [0.4, 0.7], "err": 0.04, "notice": 0.6, "misread": 0.08},
    "上手": {"read": [0.4, 0.2, 0.4], "tap": [0.25, 0.4], "err": 0.02, "notice": 0.7, "misread": 0.03},
}

# 乱数を 固定（?seed=… で ゲームの 注文も ボットも 同じ 乱数に。ページの スクリプトより 先に 入れる）
SEED = r"""(function(){ var m = /[?&]seed=(\d+)/.exec(location.search); if (!m) return;
  var s = (+m[1]) >>> 0 || 1;
  Math.random = function(){ s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; })();"""

BOT = r"""
(function(P){
  var R = Math.random, U = function(a){ return a[0] + R() * (a[1] - a[0]); };
  __shop.hold(true);
  var cur = null, plan = [], timer = 0, phase = '';
  function vis(){ return Array.prototype.filter.call(document.querySelectorAll('#shelf .item'), function(b){ return !b.hidden; }).map(function(b){ return b.getAttribute('data-id'); }); }
  function other(id){ var v = vis().filter(function(x){ return x !== id; }); return v[Math.floor(R() * v.length)]; }
  function tap(id){ document.querySelector('#shelf [data-id="' + id + '"]').click(); }
  for (var step = 0; step < 1400; step++) {
    var st = __shop.state();
    if (!st || st.over) break;
    var c = st.cust;
    if (!c) { cur = null; } else if (c.lines !== cur) {
      cur = c.lines; phase = 'read';
      var ans = __shop.answer();
      if (c.twist && R() < P.misread) { var k = Math.floor(R() * ans.length); ans[k] = other(ans[k]); }
      plan = ans;
      timer = P.read[0] + P.read[1] * c.lines.length + (c.twist ? P.read[2] : 0);
      timer *= 0.8 + R() * 0.4;
    } else {
      timer -= 0.05;
      if (timer <= 0) {
        if (phase === 'read') { phase = 'tap'; timer = 0; }
        if (phase === 'tap') {
          if (plan.length) {
            var id = plan[0];
            if (R() < P.err) { tap(other(id)); if (R() < P.notice) phase = 'undo'; else plan.shift(); }
            else { tap(id); plan.shift(); }
            timer = U(P.tap);
          } else { document.querySelector('#checkout').click(); phase = 'done'; timer = 99; }
        } else if (phase === 'undo') { document.querySelector('#bag').click(); phase = 'tap'; timer = U(P.tap); }
      }
    }
    __shop.tick(0.05);
  }
  var e = __shop.state();
  return { sales: e.sales, served: e.served, wrong: e.wrong, left: e.left };
})
"""


def simulate(br, base, n):
    res = {}
    ctx = br.new_context(viewport={"width": 390, "height": 844})
    ctx.add_init_script("localStorage.setItem(%s,%s)" % (json.dumps(helpers.KEY), json.dumps(json.dumps(QUIET))))
    ctx.add_init_script(SEED)
    pg = ctx.new_page()
    for name, P in PROFILES.items():
        res[name] = []
        for i in range(n):
            pg.goto(base + "ippun-shop/?seed=%d" % (1000 + i * 7919))
            pg.click("#start")
            pg.wait_for_function("__shop.state() && __shop.state().t > 0")
            res[name].append(pg.evaluate(BOT + "(%s)" % json.dumps(P)))
    ranks = pg.evaluate("__shop.C.RANKS")
    ctx.close()
    return res, ranks


def run(n=40, out=print, browser=None, base=None):
    """browser・base を わたすと それを つかう（テストから）。なければ 自分で 起動する"""
    if browser is not None:
        res, ranks = simulate(browser, base, n)
    else:
        srv, base = helpers.start_server()
        with sync_playwright() as p:
            br = p.chromium.launch()
            res, ranks = simulate(br, base, n)
            br.close()
        srv.shutdown()
    rows = {}
    for name, rs in res.items():
        v = sorted(r["sales"] for r in rs)
        q = lambda f: v[min(len(v) - 1, int(f * len(v)))]
        dist = {}
        for x in v:
            nm = [r for r in ranks if x >= r["min"]][-1]["name"]
            dist[nm] = dist.get(nm, 0) + 1
        rows[name] = {"min": v[0], "q25": q(0.25), "med": q(0.5), "q75": q(0.75), "max": v[-1],
                      "served": sum(r["served"] for r in rs) / len(rs), "wrong": sum(r["wrong"] for r in rs) / len(rs),
                      "left": sum(r["left"] for r in rs) / len(rs), "rank": dist}
        out("%s: 売上 最小 %d / 25%% %d / 中央 %d / 75%% %d / 最大 %d ・提供 %.1f 組・間違い %.1f・帰られ %.1f ・格 %s" % (
            name, rows[name]["min"], rows[name]["q25"], rows[name]["med"], rows[name]["q75"], rows[name]["max"],
            rows[name]["served"], rows[name]["wrong"], rows[name]["left"], dist))
    return rows


if __name__ == "__main__":
    run(int(sys.argv[1]) if len(sys.argv) > 1 else 40)
