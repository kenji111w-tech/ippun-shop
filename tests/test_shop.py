"""1分酒場（1分ショップ）の通しテスト（Playwright / python）
使い方:  python3 tests/test_shop.py [--no-shots] [名前の一部]"""
import json
import sys
import time

from playwright.sync_api import sync_playwright
from helpers import (BROKEN, NO_STORAGE, check, new_page, no_overflow, pwa_checks,
                     shot, start_server, stored, common_checks)
import helpers
helpers.KEY = "ippun-shop.v2"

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
    check("序盤：品書きは 6種類", pg.locator("#shelf .item:not([hidden])").count() == 6 and s["kinds"] == 6)
    pieces = sum(l["n"] for l in s["cust"]["lines"])
    check("序盤の注文は 1〜2こ", 1 <= pieces <= 2, s["cust"]["lines"])
    names = pg.inner_text("#shelf")
    check("品書きは 絵（SVG・絵文字なし）＋名前＋値段", "生ビール" in names and "¥580" in names and "🍺" not in names
          and pg.locator("#shelf .item .ie svg").count() == 9)
    check("客の顔・表情の文字・待ち時間ゲージ", pg.locator("#face svg").count() == 1 and pg.inner_text("#mood") == "上機嫌" and pg.is_visible("#wait"))
    # お盆に のせる・戻す
    put(pg, ["karaage", "highball", "karaage"])
    check("お盆にのる", st(pg)["bag"] == ["karaage", "highball", "karaage"] and pg.locator("#bag .chip").count() == 3)
    pg.click("#bag .bag-label")
    check("お盆をタップで 1つ（最後の）戻す", st(pg)["bag"] == ["karaage", "highball"])
    pg.click('#bag .chip[data-i="0"]')
    check("お盆の品をタップで それを戻す", st(pg)["bag"] == ["highball"])
    pg.click("#bag .bag-label");
    check("からっぽに なる", st(pg)["bag"] == [])
    pg.click("#checkout")
    check("空のお盆で提供しても 何も起きない", st(pg)["sales"] == 0 and st(pg)["wrong"] == 0 and "空" in pg.inner_text("#pop"))
    # 正しい会計：商品代＋チップ
    lines = st(pg)["cust"]["lines"]
    goods = sum(next(it["price"] for it in C["ITEMS"] if it["id"] == l["id"]) * l["n"] for l in lines)
    gain, _ = serve(pg)
    check("正しい提供＝品代＋早さのチップ", gain > goods and gain <= goods + round(goods * C["TIP_RATE"] / 10) * 10 + 10, (gain, goods))
    check("売上の表示", pg.inner_text("#sales").replace(",", "") == str(gain))
    gain2, _ = serve(pg)
    pg.wait_for_timeout(100)
    check("2組連続 表示", pg.inner_text("#streak") == "2組連続")
    wait_cust(pg)
    lines = st(pg)["cust"]["lines"]
    goods3 = sum(next(it["price"] for it in C["ITEMS"] if it["id"] == l["id"]) * l["n"] for l in lines)
    gain3, _ = serve(pg)
    check("3組連続で 連続ボーナス（+%d円）" % C["STREAK_STEP"], gain3 >= goods3 + C["STREAK_STEP"] and "連続ボーナス" in pg.inner_text("#pop"), (gain3, goods3, pg.inner_text("#pop")))
    # 表情とゲージ
    wait_cust(pg)
    pg.evaluate("__shop.hold(true)")
    w = st(pg)["cust"]["wait"]
    pg.evaluate("__shop.tick(%f)" % (w * 0.45))
    check("待ち時間が減ると 普通の顔", pg.inner_text("#mood") == "普通" and "m1" in pg.get_attribute("#wait", "class"))
    pg.evaluate("__shop.tick(%f)" % (w * 0.3))
    check("もっと減ると 不機嫌の顔（模様つきのゲージ）", pg.inner_text("#mood") == "不機嫌" and "m2" in pg.get_attribute("#wait", "class"))
    pg.wait_for_timeout(1400)
    shot(pg, "shop-play-irritated.png")
    pg.evaluate("__shop.tick(%f)" % (w * 0.3))
    s = st(pg)
    check("時間切れで帰られる（連続リセット）", s["left"] == 1 and s["cust"] is None and s["streak"] == 0 and "帰られた" in pg.inner_text("#pop"))
    pg.evaluate("__shop.hold(false)")
    # 間違い：理由を表示
    wait_cust(pg)
    pg.evaluate("__shop.hold(true)")
    pg.evaluate("__shop.setCustomer('normal', [{type:'item', id:'beer', n:2}, {type:'item', id:'karaage', n:1}])")
    pg.wait_for_timeout(1400)
    pg.evaluate("__shop.tick(%f)" % (st(pg)["cust"]["wait"] * 0.5))
    put(pg, ["beer"])
    shot(pg, "shop-play.png")
    pg.click("#bag .bag-label")
    put(pg, ["beer", "karaage", "karaage"])
    pg.click("#checkout")
    why = pg.inner_text("#why")
    check("間違いの理由（唐揚げが1皿多い／生ビールが1杯足りない）", why == "唐揚げが1皿多い／生ビールが1杯足りない", why)
    check("間違いは 売上なし・客は帰る", st(pg)["wrong"] == 1 and st(pg)["sales"] == gain + gain2 + gain3 and pg.inner_text("#mood") == "注文と違う")
    pg.wait_for_timeout(150)
    shot(pg, "shop-wrong.png")
    pg.evaluate("__shop.hold(false)")
    # 終わり
    pg.evaluate("__shop.setTime(59.5)")
    pg.wait_for_selector("#scr-result:not([hidden])", timeout=5000)
    pg.wait_for_timeout(550)  # 結果が出た直後の タップは むし（連打よけ）
    total = gain + gain2 + gain3
    check("60秒で おわり → 結果", pg.inner_text("#res-num").replace(",", "").startswith(str(total)), pg.inner_text("#res-num"))
    check("店の格：屋台（13,000円 未満）", pg.inner_text("#rank-name") == "屋台" and "大衆酒場" in pg.inner_text("#rank-panel"))
    check("間違えたところの振り返り", "唐揚げが1皿多い" in pg.inner_text("#scr-result"))
    bd = pg.inner_text("#breakdown")
    check("売上の内訳（品代・チップ・ボーナス・客単価・平均提供時間・正確率 75%）", "品代" in bd and "客単価" in bd and "平均提供時間" in bd and "75%" in bd.replace("\t", "").replace("\n", ""), bd)
    d = stored(pg)
    m = d["games"]["shop"]["modes"]["normal"]
    check("記録（ベスト・前回・日ごと）が ippun-shop.v2 に", m["best"] == total and m["last"]["served"] == 3 and m["last"]["wrong"] == 1 and m["last"]["left"] == 1)
    check("スタンプ", "shop" in d["stamps"].get(pg.evaluate("HM.today()"), []))
    check("実績：開店", list(d["badges"]["shop"].keys()) == ["first"], d["badges"])
    text = pg.inner_text("#share-text")
    check("共有文（売上・店の格・組数・客単価・URL）", "売上" in text and "店の格「屋台」" in text and "3組に提供" in text and "客単価" in text and "/ippun-shop/" in text, text)
    pg.click("#again")
    check("もう一回で すぐ はじまる", pg.is_visible("#scr-play") and pg.is_hidden("#tut") and st(pg)["sales"] == 0)
    pg.click("#quit")
    check("中断するとタイトル画面", pg.is_visible("#scr-ready") and stored(pg)["games"]["shop"]["modes"]["normal"]["plays"] == 1)
    check("タイトル画面にベスト・実績", ("{:,}".format(total)) in pg.inner_text("#best-label") and pg.inner_text("#badge-mini") == "1/12")
    pg.click("#open-records")
    sst = pg.inner_text("#shop-stats").replace("\t", "").replace("\n", "")
    check("記録：通算の統計（営業1回・提供3組・正確率75%・帰られた1組）", "営業回数1回" in sst and "通算提供3組" in sst and "正確率75%" in sst and "帰られた客1組" in sst, sst)
    pg.click("#records [data-close]")
    common_checks(pg, "1分酒場")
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
               eTwist: e.filter(function(o){return o.some(function(x){return x.type==='cat'||x.party;});}).length,
               mTwist: m.filter(function(o){return o.some(function(x){return x.type==='cat'||x.party;});}).length,
               lTwist: l.filter(function(o){return o.some(function(x){return x.type==='cat'||x.party;});}).length,
               lParty: l.filter(function(o){return o.some(function(x){return x.party;});}).length,
               lMin: Math.min.apply(null,l.map(pcs)), lMax: Math.max.apply(null,l.map(pcs)),
               bulk: Math.min.apply(null, [1,2,3,4,5].map(function(){ return pcs(__shop.makeOrder(30,'bulk')); })) };
    })()""")
    check("序盤 1〜2品・6種類・ひねりなし", stats["eMin"] == 1 and stats["eMax"] == 2 and stats["eKinds"] <= 6 and stats["eTwist"] == 0, stats)
    check("中盤 3〜4品・8種類", stats["mMin"] == 3 and stats["mMax"] == 4 and stats["mKinds"] == 8 and stats["mTwist"] == 0, stats)
    check("終盤 ひねった注文（人数分を含む）が まざる（3〜5品）", 60 < stats["lTwist"] < 240 and stats["lParty"] > 10 and stats["lMin"] >= 3 and stats["lMax"] <= 5, stats)
    check("団体は 5品以上", stats["bulk"] >= 5, stats)
    pg.evaluate("__shop.setTime(25)")
    pg.wait_for_timeout(200)
    check("中盤で 品書きが 8種類に増える", pg.locator("#shelf .item:not([hidden])").count() == 8)
    pg.evaluate("__shop.setTime(42)")
    pg.wait_for_timeout(200)
    check("終盤で 品書きが 9種類", pg.locator("#shelf .item:not([hidden])").count() == 9)
    # ひねった注文の 判定
    ck = pg.evaluate("""(function(){
      var o=[{type:'item',id:'karaage',n:1},{type:'cat',cat:'drink',except:'beer',n:2}];
      return [__shop.check(o,['karaage','oolong','sake']), __shop.check(o,['karaage','beer','oolong']), __shop.check(o,['karaage','oolong']),
              __shop.check([{type:'cat',cat:'kushi',except:null,n:2}],['yakitori','tsukune']), __shop.check([{type:'cat',cat:'kushi',except:null,n:2}],['yakitori','karaage']),
              __shop.check([{type:'item',id:'beer',n:3,party:3},{type:'item',id:'edamame',n:1}],['beer','beer','edamame'])];
    })()""")
    check("ひねった注文：生ビール以外のドリンク 2杯（正しい）", ck[0] is None, ck)
    check("ひねった注文：生ビールを入れると 理由つきで違う", ck[1] == "生ビールは不要（生ビール以外）／生ビール以外のドリンクが1杯足りない", ck[1])
    check("ひねった注文：足りない", ck[2] == "生ビール以外のドリンクが1杯足りない", ck[2])
    check("串もの（どれでも）2本", ck[3] is None and ck[4] == "唐揚げは注文にない／串ものが1本足りない", ck)
    check("人数分（3名）：2杯だと足りない", ck[5] == "生ビールが1杯足りない", ck[5])
    pg.evaluate("__shop.hold(true)")
    pg.evaluate("__shop.setCustomer('normal', [{type:'item',id:'karaage',n:1},{type:'cat',cat:'drink',except:'beer',n:2}])")
    order = pg.inner_text("#order")
    check("ひねった注文の文", "生ビール以外のドリンク 2杯" in order and pg.inner_text("#ctag") == "注文に注意", order)
    pg.evaluate("__shop.setCustomer('normal', [{type:'item',id:'highball',n:3,party:3},{type:'item',id:'edamame',n:1}])")
    check("人数分の注文（3名様）", "ハイボール 人数分" in pg.inner_text("#order") and pg.inner_text("#ctag") == "3名様", pg.inner_text("#order"))
    pg.wait_for_timeout(400)
    shot(pg, "shop-play-twist.png")
    put(pg, ["highball"] * 3 + ["edamame"])
    pg.click("#checkout")
    check("人数分を正しく提供", st(pg)["served"] == 1)
    # 特別なお客さん：いそぎ
    lines = "[{type:'item',id:'beer',n:1},{type:'item',id:'highball',n:1},{type:'item',id:'karaage',n:1}]"
    C = pg.evaluate("__shop.C")
    pg.evaluate("__shop.setCustomer('normal', %s)" % lines)
    wn = st(pg)["cust"]["wait"]
    pg.evaluate("__shop.setCustomer('rush', %s)" % lines)
    s = st(pg)
    check("急ぎの客：ゲージ 0.6倍・しるし", abs(s["cust"]["wait"] - wn * 0.6) < 0.01 and "急ぎ" in pg.inner_text("#ctag"), (wn, s["cust"]["wait"]))
    put(pg, ["beer", "highball", "karaage"])
    b = st(pg)["sales"]
    pg.click("#checkout")
    g = st(pg)["sales"] - b
    goods = 580 + 480 + 620
    check("急ぎは チップ 2倍", g >= goods + round(goods * C["TIP_RATE"] * 2 * 0.95 / 10) * 10 - 10, g)
    pg.evaluate("__shop.setCustomer('bulk', [{type:'item',id:'beer',n:3},{type:'item',id:'oolong',n:2}])")
    check("団体のしるし", "団体" in pg.inner_text("#ctag"))
    put(pg, ["beer", "beer", "beer", "oolong", "oolong"])
    b = st(pg)["sales"]
    pg.click("#checkout")
    g = st(pg)["sales"] - b
    check("団体は ボーナス +1,000円", g >= 2380 + 1000 and "団体" in pg.inner_text("#pop"), g)
    pg.evaluate("__shop.hold(false)")
    ctx.close()


def test_rank_and_badges(browser, base):
    print("[3] 店の格5段階・たくさん売る・実績")
    ctx, pg = new_page(browser, base, storage=json.dumps(QUIET))
    pg.goto(base + R)
    ranks = pg.evaluate("[0, 12999, 13000, 23999, 24000, 33999, 34000, 51999, 52000, 99999].map(function(v){ return __shop.rankOf(v).name; })")
    check("店の格：屋台→大衆酒場→人気店→名店→行列のできる店", ranks == ["屋台", "屋台", "大衆酒場", "大衆酒場", "人気店", "人気店", "名店", "名店", "行列のできる店", "行列のできる店"], ranks)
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
    check("たくさん売ると 上の格（%s・%d円・%d組）" % (rank, m["score"], m["served"]), rank == exp and rank != "屋台", m)
    b = d["badges"]["shop"]
    check("実績：10組連続・ミスゼロ・大衆酒場・平均3秒台", all(k in b for k in ("first", "shoten", "streak10", "nomiss", "speed")), b)
    want = [k for k, mn in (("shoten", 13000), ("super", 24000), ("dept", 34000), ("legend", 52000)) if m["score"] >= mn]
    check("店の格の実績は 区切り（C.RANKS）どおり（%d円 → %s）" % (m["score"], want), all(k in b for k in want) and not any(k in b for k in ("shoten", "super", "dept", "legend") if k not in want), b)
    check("実績の説明も 新しい区切り（13,000・24,000・34,000・52,000円）", all(x in open(helpers.REPO + "/js/games.js", encoding="utf-8").read() for x in ("13,000円", "24,000円", "34,000円", "52,000円")))
    pg.wait_for_timeout(300)
    shot(pg, "shop-result.png")
    pg.evaluate("document.querySelector('#rank-panel').scrollIntoView()")
    shot(pg, "shop-result-full.png", full=True)
    ctx.close()


def test_rank_sim(browser, base):
    print("[3b] 店の格の区切り：人の遊び方を まねた 自動操作（tools/sim_rank.py・乱数固定）")
    sys.path.insert(0, helpers.REPO + "/tools")
    import sim_rank
    rows = sim_rank.run(12, out=lambda s: print("    " + s), browser=browser, base=base)
    a, b, c = rows["初めて"], rows["慣れた"], rows["上手"]
    check("初めての人：中央値が「大衆酒場」（13,000円）の 前後（9,000〜19,000円）", 9000 <= a["med"] <= 19000, a)
    check("慣れた人：中央値が 人気店（24,000〜33,999円）・よい回は 名店にも", 24000 <= b["med"] < 34000 and b["max"] >= 34000, b)
    check("上手な人：中央値は 名店・上位だけが 行列のできる店（52,000円）に 届く", 34000 <= c["med"] < 52000 and c["max"] >= 52000 and c["q25"] < 52000, c)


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
        pg.evaluate("__shop.setCustomer('bulk', [{type:'item',id:'beer',n:2},{type:'item',id:'highball',n:2},{type:'cat',cat:'drink',except:'beer',n:2}])")
        put(pg, ["beer"] * 8)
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
    check("トップへのリンクがない", pg.locator("#home-link").count() == 0)
    ctx.close()


def test_quit_at_close_and_landscape(browser, base):
    print("[7] 閉店直後の中断・すぐもう一回・横向き")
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
    check("閉店直後に中断しても 結果画面は出ない・新しいプレイは続く", pg.is_visible("#scr-play") and not st(pg)["over"], st(pg))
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


def test_migrate(browser, base):
    print("[8] hima.v1 からの引き継ぎ・タイトル画面の写真")
    today = "2026-12-12"
    legacy = {"v": 1, "settings": {"se": False, "bgm": False}, "tutorial": {"shop": True},
              "games": {"shop": {"modes": {"normal": {"best": 7400, "last": {"score": 5200, "d": today, "served": 9}, "plays": 3, "daily": {today: 7400}}}},
                        "tower": {"modes": {"normal": {"best": 40}}}},
              "stamps": {today: ["tower", "shop"], "2026-12-10": ["tower"]}, "badges": {"shop": {"first": today, "shoten": today}, "tower": {"t10": today}}}
    ctx, pg = new_page(browser, base, legacy=json.dumps(legacy))
    pg.goto(base + R)
    check("引き継ぎ：遊び方は出ない・ベスト 7,400円・前回 5,200円・3回", pg.is_hidden("#tut") and "7,400" in pg.inner_text("#best-label") and "5,200" in pg.inner_text("#last-label") and "3回" in pg.inner_text("#plays-label"))
    d = stored(pg)
    check("引き継ぎ：このゲームの分だけ", list(d["games"].keys()) == ["shop"] and set(d["badges"]["shop"].keys()) == {"first", "shoten"} and "tower" not in d["badges"]
          and d["stamps"] == {today: ["shop"]} and d["from"] == "hima.v1", d)
    check("hima.v1 は残す", stored(pg, "hima.v1")["games"]["tower"]["modes"]["normal"]["best"] == 40)
    shot(pg, "shop-start.png")
    ctx.close()


def main():
    srv, base = start_server()
    t0 = time.time()
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    tests = [test_first_play, test_difficulty, test_rank_and_badges, test_rank_sim, test_broken_storage, test_widths, test_settings_pwa, test_quit_at_close_and_landscape, test_migrate]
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
