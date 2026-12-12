"""② 1分ショップの通しテスト（Playwright / python）
使い方:  python3 tests/test_shop.py [--no-shots] [名前の一部]
top・tsumiage-tower と同じ親フォルダに並べて置くこと（共通の記録・スタンプを確かめるため）。"""
import json
import sys
import time

from playwright.sync_api import sync_playwright
from helpers import (BROKEN, NO_STORAGE, check, new_page, no_overflow, pwa_checks,
                     shot, start_server, stored)
import helpers

R = "ippun-shop/"
QUIET = {"tutorial": {"shop": True}, "settings": {"se": False, "bgm": False}}


def st(pg):
    return pg.evaluate("__shop.state()")


def wait_cust(pg):
    pg.wait_for_function("__shop.state() && __shop.state().cust && !__shop.state().over", timeout=5000)


def put(pg, ids):
    for i in ids:
        pg.click('#shelf [data-id="%s"]' % i)


def serve(pg):
    wait_cust(pg)
    ans = pg.evaluate("__shop.answer()")
    put(pg, ans)
    before = st(pg)["sales"]
    pg.click("#checkout")
    return st(pg)["sales"] - before, ans


def test_first_play(browser, base):
    print("[1] お手本 → 序盤の注文 → 会計（商品代＋チップ・繁盛ボーナス）→ 間違い → 結果")
    ctx, pg = new_page(browser, base)
    pg.goto(base + R)
    check("最初の1回は お手本が出る", pg.is_visible("#tut"))
    pg.wait_for_selector("#tut-actions:not([hidden])", timeout=15000)
    pg.click("#tut-start")
    check("お手本を見たことを保存", stored(pg)["tutorial"].get("shop") is True)
    wait_cust(pg)
    s = st(pg)
    C = pg.evaluate("__shop.C")
    check("序盤：棚は 6しゅるい", pg.locator("#shelf .item:not([hidden])").count() == 6 and s["kinds"] == 6)
    pieces = sum(l["n"] for l in s["cust"]["lines"])
    check("序盤の注文は 1〜2こ", 1 <= pieces <= 2, s["cust"]["lines"])
    names = pg.inner_text("#shelf")
    check("商品は 絵文字＋名前＋ねだん", "りんご" in names and "🍎" in names and "120円" in names)
    check("お客さんの顔・表情の文字・待ち時間ゲージ", pg.locator("#face svg").count() == 1 and pg.inner_text("#mood") == "にこにこ" and pg.is_visible("#wait"))
    # 袋に入れる・戻す
    put(pg, ["bread", "milk", "bread"])
    check("袋に入る", st(pg)["bag"] == ["bread", "milk", "bread"] and pg.locator("#bag .chip").count() == 3)
    pg.click("#bag .bag-label")
    check("袋をタップで 1つ（さいごの）戻す", st(pg)["bag"] == ["bread", "milk"])
    pg.click('#bag .chip[data-i="0"]')
    check("袋の中の しなものを タップで それを戻す", st(pg)["bag"] == ["milk"])
    pg.click("#bag .bag-label");
    check("からっぽに なる", st(pg)["bag"] == [])
    pg.click("#checkout")
    check("からっぽの お会計は 何も起きない", st(pg)["sales"] == 0 and st(pg)["wrong"] == 0 and "からっぽ" in pg.inner_text("#pop"))
    # 正しい会計：商品代＋チップ
    lines = st(pg)["cust"]["lines"]
    goods = sum(next(it["price"] for it in C["ITEMS"] if it["id"] == l["id"]) * l["n"] for l in lines)
    gain, _ = serve(pg)
    check("正しい会計＝商品代＋早さのチップ", gain > goods and gain <= goods + round(goods * C["TIP_RATE"] / 10) * 10 + 10, (gain, goods))
    check("売上の表示", pg.inner_text("#sales").replace(",", "") == str(gain))
    gain2, _ = serve(pg)
    pg.wait_for_timeout(100)
    check("2れんぞく 表示", pg.inner_text("#streak") == "2れんぞく！")
    wait_cust(pg)
    lines = st(pg)["cust"]["lines"]
    goods3 = sum(next(it["price"] for it in C["ITEMS"] if it["id"] == l["id"]) * l["n"] for l in lines)
    gain3, _ = serve(pg)
    check("3人 れんぞくで はんじょう ボーナス（+%d円）" % C["STREAK_STEP"], gain3 >= goods3 + C["STREAK_STEP"] and "はんじょう" in pg.inner_text("#pop"), (gain3, goods3, pg.inner_text("#pop")))
    # 表情とゲージ
    wait_cust(pg)
    pg.evaluate("__shop.hold(true)")
    w = st(pg)["cust"]["wait"]
    pg.evaluate("__shop.tick(%f)" % (w * 0.45))
    check("待ち時間が へると ふつう の顔", pg.inner_text("#mood") == "ふつう" and "m1" in pg.get_attribute("#wait", "class"))
    pg.evaluate("__shop.tick(%f)" % (w * 0.3))
    check("もっと へると イライラ の顔（もようつきの ゲージ）", pg.inner_text("#mood") == "イライラ" and "m2" in pg.get_attribute("#wait", "class"))
    pg.wait_for_timeout(1400)
    shot(pg, "shop-play-irritated.png")
    pg.evaluate("__shop.tick(%f)" % (w * 0.3))
    s = st(pg)
    check("時間切れで かえる（れんぞく リセット）", s["left"] == 1 and s["cust"] is None and s["streak"] == 0 and "かえっちゃった" in pg.inner_text("#pop"))
    pg.evaluate("__shop.hold(false)")
    # 間違い：理由を表示
    wait_cust(pg)
    pg.evaluate("__shop.hold(true)")
    pg.evaluate("__shop.setCustomer('normal', [{type:'item', id:'apple', n:2}, {type:'item', id:'bread', n:1}])")
    pg.wait_for_timeout(1400)
    pg.evaluate("__shop.tick(%f)" % (st(pg)["cust"]["wait"] * 0.5))
    put(pg, ["apple"])
    shot(pg, "shop-play.png")
    pg.click("#bag .bag-label")
    put(pg, ["apple", "bread", "bread"])
    pg.click("#checkout")
    why = pg.inner_text("#why")
    check("間違いの理由（パンが 1こ おおい／りんごが 1こ たりない）", why == "パンが 1こ おおい／りんごが 1こ たりない", why)
    check("間違いは 売上なし・お客さんは おこって かえる", st(pg)["wrong"] == 1 and st(pg)["sales"] == gain + gain2 + gain3 and pg.inner_text("#mood") == "おこった")
    pg.wait_for_timeout(150)
    shot(pg, "shop-wrong.png")
    pg.evaluate("__shop.hold(false)")
    # 終わり
    pg.evaluate("__shop.setTime(59.5)")
    pg.wait_for_selector("#scr-result:not([hidden])", timeout=5000)
    pg.wait_for_timeout(550)  # 結果が出た直後の タップは むし（連打よけ）
    total = gain + gain2 + gain3
    check("60秒で おわり → 結果", pg.inner_text("#res-num").replace(",", "").startswith(str(total)), pg.inner_text("#res-num"))
    check("ランク：屋台（3,000円 未満）", pg.inner_text("#rank-name") == "屋台" and "商店" in pg.inner_text("#rank-panel"))
    check("まちがえた ところ の ふりかえり", "パンが 1こ おおい" in pg.inner_text("#scr-result"))
    d = stored(pg)
    m = d["games"]["shop"]["modes"]["normal"]
    check("記録（ベスト・前回・日ごと）が hima.v1 に", m["best"] == total and m["last"]["served"] == 3 and m["last"]["wrong"] == 1 and m["last"]["left"] == 1)
    check("スタンプ（共通の形式）", "shop" in d["stamps"].get(pg.evaluate("HM.today()"), []))
    check("バッジ：はじめての おかいけい", list(d["badges"]["shop"].keys()) == ["first"], d["badges"])
    text = pg.inner_text("#share-text")
    check("共有文（売上・ランク・人数・URL）", "うりあげ" in text and "ランク「屋台」" in text and "3人に おかいけい" in text and "/ippun-shop/" in text, text)
    pg.click("#again")
    check("もう一回で すぐ はじまる", pg.is_visible("#scr-play") and pg.is_hidden("#tut") and st(pg)["sales"] == 0)
    pg.click("#quit")
    check("やめると はじめの画面", pg.is_visible("#scr-ready") and stored(pg)["games"]["shop"]["modes"]["normal"]["plays"] == 1)
    pg.goto(base + "choi-asobi/")
    card = pg.inner_text('a[data-game="shop"]')
    check("トップに②のベスト・バッジ", ("ベスト " + "{:,}".format(total) + "円") in card and "バッジ 1/8" in card, card)
    ctx.close()


def test_difficulty(browser, base):
    print("[2] むずかしさ（序盤・中盤・終盤）・ひねった注文・特別なお客さん")
    ctx, pg = new_page(browser, base, storage=json.dumps(QUIET))
    pg.goto(base + R)
    pg.click("#start")
    wait_cust(pg)
    stats = pg.evaluate("""(function(){
      function samp(t){ var a=[]; for (var i=0;i<300;i++) a.push(__shop.makeOrder(t)); return a; }
      function pcs(o){ return o.reduce(function(s,l){return s+l.n;},0); }
      var e=samp(5), m=samp(25), l=samp(50);
      var ids=function(a){ var s={}; a.forEach(function(o){ o.forEach(function(x){ if(x.id) s[x.id]=1; }); }); return Object.keys(s).length; };
      return { eMin: Math.min.apply(null,e.map(pcs)), eMax: Math.max.apply(null,e.map(pcs)),
               mMin: Math.min.apply(null,m.map(pcs)), mMax: Math.max.apply(null,m.map(pcs)),
               eKinds: ids(e), mKinds: ids(m), lKinds: ids(l),
               eTwist: e.filter(function(o){return o.some(function(x){return x.type==='cat';});}).length,
               mTwist: m.filter(function(o){return o.some(function(x){return x.type==='cat';});}).length,
               lTwist: l.filter(function(o){return o.some(function(x){return x.type==='cat';});}).length,
               lMin: Math.min.apply(null,l.map(pcs)), lMax: Math.max.apply(null,l.map(pcs)),
               bulk: Math.min.apply(null, [1,2,3,4,5].map(function(){ return pcs(__shop.makeOrder(30,'bulk')); })) };
    })()""")
    check("序盤 1〜2こ・6しゅるい・ひねりなし", stats["eMin"] == 1 and stats["eMax"] == 2 and stats["eKinds"] <= 6 and stats["eTwist"] == 0, stats)
    check("中盤 3〜4こ・8しゅるい", stats["mMin"] == 3 and stats["mMax"] == 4 and stats["mKinds"] == 8 and stats["mTwist"] == 0, stats)
    check("終盤 ひねった注文が まざる（3〜4こ）", 60 < stats["lTwist"] < 240 and stats["lMin"] >= 3 and stats["lMax"] <= 4, stats)
    check("まとめ買いは 5こ いじょう", stats["bulk"] >= 5, stats)
    pg.evaluate("__shop.setTime(25)")
    pg.wait_for_timeout(200)
    check("中盤で 棚が 8しゅるいに ふえる", pg.locator("#shelf .item:not([hidden])").count() == 8)
    pg.evaluate("__shop.setTime(42)")
    pg.wait_for_timeout(200)
    check("終盤で 棚が 9しゅるい", pg.locator("#shelf .item:not([hidden])").count() == 9)
    # ひねった注文の 判定
    ck = pg.evaluate("""(function(){
      var o=[{type:'item',id:'bread',n:1},{type:'cat',cat:'fruit',except:'apple',n:2}];
      return [__shop.check(o,['bread','banana','grape']), __shop.check(o,['bread','apple','banana']), __shop.check(o,['bread','banana']),
              __shop.check([{type:'cat',cat:'drink',except:null,n:2}],['milk','juice']), __shop.check([{type:'cat',cat:'drink',except:null,n:2}],['milk','bread'])];
    })()""")
    check("ひねった注文：りんご いがいの くだもの 2こ（正しい）", ck[0] is None, ck)
    check("ひねった注文：りんごを 入れると 理由つきで ちがう", ck[1] == "りんごは いらない（りんご いがい）／りんご いがいの くだものが 1こ たりない", ck[1])
    check("ひねった注文：たりない", ck[2] == "りんご いがいの くだものが 1こ たりない", ck[2])
    check("のみもの なんでも 2こ", ck[3] is None and ck[4] == "パンは たのまれていない／のみものが 1こ たりない", ck)
    pg.evaluate("__shop.hold(true)")
    pg.evaluate("__shop.setCustomer('normal', [{type:'item',id:'bread',n:1},{type:'cat',cat:'fruit',except:'apple',n:2}])")
    order = pg.inner_text("#order")
    check("ひねった注文の 文（やさしい言い方）", "りんご いがいの くだもの 2こ" in order and pg.inner_text("#ctag") == "よく 読んでね", order)
    pg.wait_for_timeout(400)
    shot(pg, "shop-play-twist.png")
    # 特別なお客さん：いそぎ
    lines = "[{type:'item',id:'apple',n:1},{type:'item',id:'milk',n:1},{type:'item',id:'bread',n:1}]"
    C = pg.evaluate("__shop.C")
    pg.evaluate("__shop.setCustomer('normal', %s)" % lines)
    wn = st(pg)["cust"]["wait"]
    pg.evaluate("__shop.setCustomer('rush', %s)" % lines)
    s = st(pg)
    check("いそぎの お客さん：ゲージ 0.6ばい・しるし", abs(s["cust"]["wait"] - wn * 0.6) < 0.01 and "いそぎ" in pg.inner_text("#ctag"), (wn, s["cust"]["wait"]))
    put(pg, ["apple", "milk", "bread"])
    b = st(pg)["sales"]
    pg.click("#checkout")
    g = st(pg)["sales"] - b
    goods = 120 + 180 + 150
    check("いそぎは チップ 2ばい", g >= goods + round(goods * C["TIP_RATE"] * 2 * 0.95 / 10) * 10 - 10, g)
    pg.evaluate("__shop.setCustomer('bulk', [{type:'item',id:'apple',n:3},{type:'item',id:'banana',n:2}])")
    check("まとめ買いの しるし", "まとめ買い" in pg.inner_text("#ctag"))
    put(pg, ["apple", "apple", "apple", "banana", "banana"])
    b = st(pg)["sales"]
    pg.click("#checkout")
    g = st(pg)["sales"] - b
    check("まとめ買いは ボーナス +200円", g >= 560 + 200 and "まとめ買い" in pg.inner_text("#pop"), g)
    pg.evaluate("__shop.hold(false)")
    ctx.close()


def test_rank_and_badges(browser, base):
    print("[3] ランク4段階・たくさん売る・バッジ")
    ctx, pg = new_page(browser, base, storage=json.dumps(QUIET))
    pg.goto(base + R)
    ranks = pg.evaluate("[0, 2999, 3000, 5999, 6000, 9999, 10000, 50000].map(function(v){ return __shop.rankOf(v).name; })")
    check("ランク：屋台→商店→スーパー→デパート", ranks == ["屋台", "屋台", "商店", "商店", "スーパー", "スーパー", "デパート", "デパート"], ranks)
    pg.click("#start")
    n = 0
    t0 = time.time()
    while n < 40 and time.time() - t0 < 50:
        if st(pg)["over"]:
            break
        try:
            serve(pg)
            n += 1
        except Exception:
            break
        if n == 12:
            pg.evaluate("__shop.setTime(Math.max(__shop.state().t, 30))")
    pg.evaluate("__shop.setTime(59.9)")
    pg.wait_for_selector("#scr-result:not([hidden])", timeout=5000)
    pg.wait_for_timeout(550)  # 結果が出た直後の タップは むし（連打よけ）
    d = stored(pg)
    m = d["games"]["shop"]["modes"]["normal"]["last"]
    rank = pg.inner_text("#rank-name")
    exp = pg.evaluate("__shop.rankOf(%d).name" % m["score"])
    check("たくさん 売ると 上の ランク（%s・%d円・%d人）" % (rank, m["score"], m["served"]), rank == exp and rank != "屋台", m)
    b = d["badges"]["shop"]
    check("バッジ：はんじょう10れん・まちがいゼロ・商店", all(k in b for k in ("first", "shoten", "streak10", "nomiss")), b)
    pg.wait_for_timeout(300)
    shot(pg, "shop-result.png")
    pg.evaluate("document.querySelector('#rank-panel').scrollIntoView()")
    shot(pg, "shop-result-full.png", full=True)
    ctx.close()


def test_broken_storage(browser, base):
    print("[4] localStorage が空・壊れている・使えない")
    cases = dict(BROKEN)
    cases["空"] = None
    for name, raw in cases.items():
        ctx, pg = new_page(browser, base, storage=raw)
        pg.goto(base + R)
        if pg.is_visible("#tut"):
            pg.click("#tut-skip")
        pg.click("#start")
        g, _ = serve(pg)
        pg.evaluate("__shop.setTime(59.9)")
        pg.wait_for_selector("#scr-result:not([hidden])", timeout=5000)
        pg.wait_for_timeout(550)  # 結果が出た直後の タップは むし（連打よけ）
        check("記録が %s でも 遊べて 保存できる" % name, stored(pg)["games"]["shop"]["modes"]["normal"]["best"] == g)
        ctx.close()
    ctx, pg = new_page(browser, base, init=NO_STORAGE)
    pg.goto(base + R)
    pg.click("#tut-skip")
    pg.click("#start")
    serve(pg)
    pg.evaluate("__shop.setTime(59.9)")
    pg.wait_for_selector("#scr-result:not([hidden])", timeout=5000)
    pg.wait_for_timeout(550)  # 結果が出た直後の タップは むし（連打よけ）
    check("localStorage が使えなくても 遊べる", pg.is_visible("#rank-name"))
    ctx.close()


def test_widths(browser, base):
    print("[5] 幅 320 / 390 / 430：はみ出さない・ボタンが 画面に おさまる")
    for w, h in ((320, 568), (390, 844), (430, 932)):
        ctx, pg = new_page(browser, base, width=w, height=h, storage=json.dumps(QUIET))
        pg.goto(base + R)
        ok_ready = no_overflow(pg)
        pg.click("#start")
        pg.evaluate("__shop.setTime(45)")
        wait_cust(pg)
        pg.evaluate("__shop.hold(true)")
        pg.evaluate("__shop.setCustomer('bulk', [{type:'item',id:'apple',n:2},{type:'item',id:'milk',n:2},{type:'cat',cat:'fruit',except:'apple',n:2}])")
        put(pg, ["apple"] * 8)
        boxes = pg.evaluate("""Array.from(document.querySelectorAll('#shelf .item:not([hidden]), #checkout, #quit, #bag')).map(function(e){ var r=e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, r.height]; })""")
        inside = all(b[0] >= 0 and b[2] <= w + 0.5 and b[1] >= 0 and b[3] <= h + 0.5 for b in boxes)
        big = all(b[4] >= 40 for b in boxes)
        ok_play = no_overflow(pg) and inside and big
        if w == 320:
            shot(pg, "shop-play-320.png")
        pg.evaluate("__shop.hold(false)")
        pg.evaluate("__shop.setTime(59.9)")
        pg.wait_for_selector("#scr-result:not([hidden])", timeout=5000)
        pg.wait_for_timeout(550)  # 結果が出た直後の タップは むし（連打よけ）
        ok_res = no_overflow(pg)
        check("幅 %d：はじめ・プレイ（棚・お会計が 画面内・高さ40px以上）・結果" % w, ok_ready and ok_play and ok_res, (ok_ready, ok_play, ok_res, boxes))
        ctx.close()


def test_settings_pwa(browser, base):
    print("[6] 設定・振動・ホーム画面用")
    ctx, pg = new_page(browser, base, storage=json.dumps({"tutorial": {"shop": True}}),
                      init="window.__vib=[]; navigator.vibrate=function(p){ window.__vib.push(p); return true; };")
    pg.goto(base + R)
    pg.click("#start")
    wait_cust(pg)
    check("BGM が鳴る", pg.evaluate("HM.sound.isBgmPlaying()"))
    serve(pg)
    check("振動（対応端末）", pg.evaluate("window.__vib.length") >= 1)
    pg.click("#quit")
    pg.click("#open-settings")
    pg.click('[data-setting="cvd"]')
    check("色の見分けサポート：保存・html.cvd", stored(pg)["settings"]["cvd"] is True and pg.evaluate("document.documentElement.classList.contains('cvd')"))
    pg.click("#settings [data-close]")
    pwa_checks(pg, R)
    check("トップへの リンク（../choi-asobi/）", pg.get_attribute("#home-link", "href") == "../choi-asobi/")
    ctx.close()


def test_quit_at_close_and_landscape(browser, base):
    print("[7] へいてん 直後の やめる・すぐ もう一回・横向き")
    ctx, pg = new_page(browser, base, storage=json.dumps(QUIET))
    pg.goto(base + R)
    pg.click("#start")
    serve(pg)
    sales = st(pg)["sales"]
    pg.evaluate("__shop.setTime(59.95)")
    pg.wait_for_function("__shop.state().over")
    pg.click("#quit")                    # 「へいてん！」の あいだに やめる
    pg.click("#start")                   # すぐ もう一回
    pg.wait_for_timeout(1300)
    d = stored(pg)["games"]["shop"]["modes"]["normal"]
    check("へいてん 直後に やめても 結果画面は 出ない・新しい プレイは つづく", pg.is_visible("#scr-play") and not st(pg)["over"], st(pg))
    check("やめる前の 売上は 1回だけ 記録", d["plays"] == 1 and d["best"] == sales, d)
    ctx.close()
    # 横向き（844×390）：たなの 9こ ぜんぶが 見えて おせる（お会計に かくれない）
    ctx, pg = new_page(browser, base, width=844, height=390, storage=json.dumps(QUIET))
    pg.goto(base + R)
    pg.click("#start")
    pg.evaluate("__shop.setTime(45)")
    pg.wait_for_timeout(300)
    vis = pg.evaluate("""[...document.querySelectorAll('#shelf .item')].map(b => { const r = b.getBoundingClientRect();
        const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && b.contains(e) && r.bottom <= innerHeight; })""")
    co = pg.evaluate("document.querySelector('#checkout').getBoundingClientRect().bottom <= innerHeight")
    check("横向き：たな 9こ・お会計が 画面に おさまる", len(vis) == 9 and all(vis) and co, vis)
    ctx.close()


def main():
    srv, base = start_server()
    t0 = time.time()
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    tests = [test_first_play, test_difficulty, test_rank_and_badges, test_broken_storage, test_widths, test_settings_pwa, test_quit_at_close_and_landscape]
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for t in tests:
            if only and not any(o in t.__name__ for o in only):
                continue
            t(browser, base)
        browser.close()
    srv.shutdown()
    sys.exit(helpers.summary(t0))


if __name__ == "__main__":
    main()
