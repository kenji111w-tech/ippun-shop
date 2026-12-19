"""手ざわり（お客さんの ひとこと・顔・連続の お祝い）のテスト。表示と音だけで、売上・記録・ルールは変わらない。
使い方:  python3 tests/test_feel.py [--no-shots]"""
import json
import sys
import time

from playwright.sync_api import sync_playwright
from helpers import check, new_page, no_overflow, start_server
import helpers
helpers.KEY = "ippun-shop.v2"

R = "ippun-shop/"
SPY = """window.__snd = []; (function wrap(){ if (!window.HM || !HM.sound) return setTimeout(wrap, 5);
  var p = HM.sound.play; HM.sound.play = function (n, a) { window.__snd.push([n, a]); return p.apply(this, arguments); }; })();"""


def wait_cust(pg):
    pg.wait_for_function("__shop.state() && __shop.state().cust && !__shop.state().over", timeout=5000)


def serve(pg):
    wait_cust(pg)
    for i in pg.evaluate("__shop.answer()"):
        pg.click('#shelf [data-id="%s"]' % i)
    pg.click("#checkout")


def begin(pg):
    pg.goto(base_url + R)
    pg.click("#start")
    wait_cust(pg)


def page(browser, w=390, h=844, se=True, reduced=False):
    ctx, pg = new_page(browser, base_url, width=w, height=h,
                       storage=json.dumps({"tutorial": {"shop": True}, "settings": {"se": se, "bgm": False}}), init=SPY)
    if reduced:
        pg.emulate_media(reduced_motion="reduce")
    return ctx, pg


def main():
    global base_url
    srv, base_url = start_server()
    t0 = time.time()
    with sync_playwright() as p:
        browser = p.chromium.launch()
        print("[1] 出すと お客さんが よろこぶ・連続 3/5/10 で お祝い")
        ctx, pg = page(browser)
        begin(pg)
        serve(pg)
        check("出すと ひとこと（早いと「うまい！」）・顔が はねる", pg.is_visible("#cust-say") and pg.inner_text("#cust-say") == "うまい！"
              and "good" in pg.get_attribute("#cust-say", "class") and "hop" in pg.get_attribute("#face", "class"), pg.inner_text("#cust-say"))
        check("よろこぶ音", "happy" in [s[0] for s in pg.evaluate("window.__snd")])
        serve(pg)
        check("2組目は ちがう ひとこと（早いね！）", pg.inner_text("#cust-say") == "早いね！")
        check("2組では お祝いなし", not pg.is_visible("#streak-burst"))
        pg.evaluate("window.__snd.length = 0")
        sales_before = pg.evaluate("__shop.state().sales")
        serve(pg)
        check("3組連続で お祝い（帯・連続の札が光る）", pg.is_visible("#streak-burst") and "3組連続" in pg.inner_text("#streak-burst")
              and "mile" in pg.get_attribute("#streak", "class"))
        pg.wait_for_timeout(500)
        check("お祝いの音（3）", ["streak", 3] in pg.evaluate("window.__snd"), pg.evaluate("window.__snd"))
        st = pg.evaluate("__shop.state()")
        check("売上・連続は これまでどおり（ボーナスの 計算は もとのまま）", st["streak"] == 3 and st["sales"] > sales_before)
        serve(pg)
        check("4組は お祝いなし", "mile" not in pg.get_attribute("#streak", "class"))
        serve(pg)
        check("5組連続で お祝い（繁盛中）", "5組連続" in pg.inner_text("#streak-burst") and "繁盛中" in pg.inner_text("#streak-burst"))
        print("[2] まちがい・待ちきれずで おこる")
        wait_cust(pg)
        ans = pg.evaluate("__shop.answer()")
        ids = pg.evaluate("__shop.C.ITEMS.map(i => i.id)")
        wrong = [i for i in ids if i not in ans][0]
        pg.click('#shelf [data-id="%s"]' % wrong)
        pg.click("#checkout")
        check("まちがうと「頼んでないぞ！」・顔が ぷるぷる", pg.inner_text("#cust-say") == "頼んでないぞ！" and "bad" in pg.get_attribute("#cust-say", "class")
              and "fume" in pg.get_attribute("#face", "class"))
        check("連続は 0 に（もとのまま）", pg.evaluate("__shop.state().streak") == 0 and not pg.is_visible("#streak"))
        wait_cust(pg)
        pg.evaluate("__shop.hold(true); __shop.tick(__shop.state().cust.left + 0.1)")
        check("待ちきれずに帰ると「もう帰る！」・不機嫌の顔", pg.inner_text("#cust-say") == "もう帰る！" and pg.inner_text("#mood") == "不機嫌")
        pg.evaluate("__shop.hold(false)")
        pg.wait_for_timeout(1300)
        check("ひとことは 自動で 消える", not pg.is_visible("#cust-say"))
        check("はみ出さない", no_overflow(pg))
        ctx.close()

        print("[3] 動きを減らす・音オフ・3サイズ")
        ctx, pg = page(browser, se=False, reduced=True)
        begin(pg)
        serve(pg)
        an = pg.evaluate("[getComputedStyle(document.getElementById('cust-say')).animationName, getComputedStyle(document.getElementById('face')).animationName]")
        check("動きを減らす：ひとことは 出て消えるだけ・顔は うごかない", an == ["shopFade", "none"], an)
        ctx.close()
        for w, h in ((320, 568), (375, 667), (390, 844)):
            ctx, pg = page(browser, w=w, h=h, se=False)
            begin(pg)
            for _ in range(3):
                serve(pg)
            r = pg.evaluate("""(() => { const R = id => document.getElementById(id).getBoundingClientRect();
              const say = R('cust-say'), bu = R('streak-burst'), hud = document.querySelector('.hud').getBoundingClientRect(), co = R('counter');
              const btns = [...document.querySelectorAll('#quit, #checkout')].map(e => e.getBoundingClientRect());
              const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
              return { inView: say.left >= 0 && say.right <= innerWidth && bu.left >= 0 && bu.right <= innerWidth && say.top >= hud.bottom - 2,
                noBtn: !btns.some(b => hit(b, say) || hit(b, bu)), inCounter: bu.top >= co.top && bu.bottom <= co.bottom + 12 }; })()""")
            check("%dx%d：ひとこと・お祝いが 画面の中・ボタンに 重ならない・はみ出さない" % (w, h), r["inView"] and r["noBtn"] and r["inCounter"] and no_overflow(pg), r)
            ctx.close()
        print("[4] 「N組連続！」は つぎの お客さんの 注文に かからない")
        for w, h in ((320, 568), (390, 844)):
            ctx, pg = page(browser, w=w, h=h, se=False)
            begin(pg)
            for _ in range(2):
                serve(pg)
            wait_cust(pg)
            for it in pg.evaluate("__shop.answer()"):
                pg.click('#shelf [data-id="%s"]' % it)
            pg.evaluate("""window.__ov = []; (function f(){ const b = document.getElementById('streak-burst'); const st = __shop.state(); if (!st) return;
              const o = document.getElementById('order').getBoundingClientRect(), q = b.getBoundingClientRect();
              const hit = !(o.right <= q.left || o.left >= q.right || o.bottom <= q.top || o.top >= q.bottom);
              window.__ov.push([!b.hidden && +getComputedStyle(b).opacity > 0.05, !!st.cust, hit]); if (window.__ov.length < 120) requestAnimationFrame(f); })(); 0""")
            pg.click("#checkout")
            pg.wait_for_function("window.__ov.length >= 120", timeout=5000)
            ov = pg.evaluate("window.__ov")
            shown = any(x[0] for x in ov)
            both = [i for i, x in enumerate(ov) if x[0] and x[1] and x[2]]
            check("%dx%d：お祝いは 出る・つぎの お客さんの 注文とは 同時に 出ない" % (w, h), shown and not both and any(x[1] for x in ov[60:]), (shown, both[:5]))
            ctx.close()
        browser.close()
    srv.shutdown()
    sys.exit(helpers.summary(t0))


if __name__ == "__main__":
    main()
