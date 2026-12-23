"""磨き（KYUPPO WORKS 設定書 v1・大人＝ダーク）のテスト：お客さん 6人の 顔・品書きの 絵・店主キュッポ・曲・効果音・iOS の 音の もどし。
ルール・時間・点・記録は 変えていない（それは test_shop / test_feel / test_daily が 見る）。
使い方:  python3 tests/test_polish.py [--no-shots]"""
import json
import os
import sys
import time

from playwright.sync_api import sync_playwright
from helpers import check, new_page, start_server
import helpers
helpers.KEY = "ippun-shop.v2"

R = "ippun-shop/"
BRAND_RIG = "/home/claude/brand/bible/kyuppo-rig.js"
SPY = """window.__snd = []; (function wrap(){ if (!window.HM || !HM.sound) return setTimeout(wrap, 5);
  var p = HM.sound.play; HM.sound.play = function (n, a) { window.__snd.push([n, a]); return p.apply(this, arguments); }; })();"""


def wait_cust(pg):
    pg.wait_for_function("__shop.state() && __shop.state().cust && !__shop.state().over", timeout=5000)


def files():
    print("[1] ファイル（リグの 写し・曲の 大きさ・曲の 作り方）")
    rig = os.path.join(helpers.REPO, "js", "kyuppo-rig.js")
    if os.path.exists(BRAND_RIG):
        check("js/kyuppo-rig.js は 設定書の リグと 同じ", open(rig, "rb").read() == open(BRAND_RIG, "rb").read())
    for n in ("title", "play"):
        sz = os.path.getsize(os.path.join(helpers.REPO, "audio", n + ".m4a"))
        check("audio/%s.m4a は 小さい（%d KB）" % (n, sz // 1024), 300000 < sz < 500000, sz)
    check("曲の 作り方（tools/music/ippun_tracks.py）が ある", os.path.exists(os.path.join(helpers.REPO, "tools", "music", "ippun_tracks.py")))


def art(browser, base):
    print("[2] 絵：お客さん 6人 × 6つの 顔・品書き 9品・絵文字なし・黒を 使わない")
    ctx, pg = new_page(browser, base, storage=json.dumps({"tutorial": {"shop": True}, "settings": {"se": False, "bgm": False}}))
    pg.goto(base + R)
    res = pg.evaluate("""(() => { const M=[0,1,2,'served','wrong','leave'], out=[];
      for (let k=0;k<__shop.looks();k++) for (const m of M) out.push(__shop.faceSVG(m,k));
      return { n: __shop.looks(), svgs: out, looks: new Set(out.map(s=>s.match(/data-look="(\\w+)"/)[1])).size }; })()""")
    check("お客さんは 6人（顔ぶれは 6しゅ）", res["n"] == 6 and res["looks"] == 6, res["looks"])
    distinct = all(len(set(res["svgs"][k * 6:(k + 1) * 6])) == 6 for k in range(6))
    check("1人ごとに 6つの 顔が ちがう（にこにこ・ふつう・イライラ・よろこぶ・おこる・帰る）", distinct)
    check("黒（#000）を 使わない・輪郭は こげ茶 #5A3E2B", all("#000" not in s and "#5A3E2B" in s for s in res["svgs"]))
    check("タイトルの 店の 絵に 店主キュッポ（リグ）", pg.evaluate("document.querySelector('#hero svg image') && decodeURIComponent(document.querySelector('#hero svg image').getAttribute('href')).indexOf('キュッポ') >= 0"))
    pg.click("#start")
    wait_cust(pg)
    shelf = pg.inner_text("#shelf")
    check("品書きは SVG の 絵（絵文字なし）", pg.locator("#shelf .ie svg").count() == 9 and not any(ord(ch) > 0x1F000 for ch in shelf))
    check("注文の 行も SVG の 絵", pg.locator("#order .oe svg").count() >= 1 or pg.locator("#order .ol-twist").count() >= 1)
    pg.evaluate("__shop.hold(true); __shop.setCustomer('normal', [{type:'item', id:'beer', n:1}])")
    pg.click('#shelf [data-id="beer"]')
    check("お盆の 中も SVG の 絵", pg.locator("#bag .chip svg").count() == 1)
    pg.click("#checkout")
    check("出すと よろこぶ 顔（served）", pg.get_attribute("#face svg", "data-mood") == "served")
    pg.evaluate("__shop.setCustomer('normal', [{type:'item', id:'beer', n:1}])")
    pg.click('#shelf [data-id="edamame"]'); pg.click("#checkout")
    check("まちがうと おこる 顔（wrong）", pg.get_attribute("#face svg", "data-mood") == "wrong")
    pg.evaluate("__shop.setCustomer('normal', [{type:'item', id:'beer', n:1}]); __shop.tick(0.01)")
    pg.evaluate("__shop.tick(__shop.state().cust.wait * 0.75)")
    check("待ちが 少ないと イライラの 顔", pg.get_attribute("#face svg", "data-mood") == "annoyed")
    pg.evaluate("__shop.tick(__shop.state().cust.left + 0.01)")
    check("待ちきれずに 帰る 顔（leave）", pg.get_attribute("#face svg", "data-mood") == "leave")
    # 連続の お祝いに 店主キュッポ
    for i in range(3):
        pg.evaluate("__shop.setCustomer('normal', [{type:'item', id:'beer', n:1}])")
        pg.click('#shelf [data-id="beer"]'); pg.click("#checkout")
    check("3組連続の お祝いに 店主キュッポ（img・文字に まざらない）", pg.locator("#streak-burst img.kyu-burst").count() == 1 and "1" not in pg.inner_text("#streak-burst").replace("組", "").replace("3", ""))
    pg.evaluate("__shop.setTime(59.99); __shop.hold(false)")
    pg.wait_for_selector("#rank-panel", timeout=8000)
    check("結果の 店の格に 店主キュッポ", pg.locator("#rank-panel img.kyu-rank").count() == 1)
    ctx.close()
    ctx, pg = new_page(browser, base, storage=json.dumps({"tutorial": {"shop": True}, "settings": {"se": False, "bgm": False}}))
    pg.emulate_media(reduced_motion="reduce")
    pg.goto(base + R); pg.click("#start"); wait_cust(pg)
    pg.evaluate("__shop.setTime(59.99)")
    pg.wait_for_selector("#rank-panel", timeout=8000)
    check("動きを減らす：結果の キュッポは ふわふわ しない", pg.evaluate("getComputedStyle(document.querySelector('.kyu-rank')).animationName") == "none")
    ctx.close()


def sound(browser, base):
    print("[3] 曲・効果音・BGM の スイッチ・iOS の もどし")
    b2 = browser
    ctx, pg = new_page(b2, base, storage=json.dumps({"tutorial": {"shop": True}}), init=SPY)
    pg.goto(base + R)
    pg.wait_for_timeout(300)
    i = pg.evaluate("HM.sound.music()")
    check("タップの 前は 鳴らない（タイトルの 曲を 待つ）", i["want"] == "title" and not i["unlocked"] and i["playing"] is None, i)
    pg.click("#open-settings"); pg.click("#settings [data-close]")
    pg.wait_for_function("HM.sound.music().playing === 'title'", timeout=20000)
    i = pg.evaluate("HM.sound.music()")
    rg = i["regions"]["title"]
    check("タイトルの 曲（60 秒・切れ目なし ループ）", abs(rg["end"] - rg["start"] - 60.0) < 0.02 and i["loop"]["loop"], rg)
    check("BGM の 大きさは 0.15（効果音より ずっと 小さく）", abs(i["target"] - 0.15) < 1e-6, i["target"])
    pg.click("#start")
    wait_cust(pg)
    pg.wait_for_function("HM.sound.music().playing === 'play'", timeout=20000)
    i = pg.evaluate("HM.sound.music()")
    check("営業中は 酒場の ジャズ（60 秒ループ）", abs(i["regions"]["play"]["end"] - i["regions"]["play"]["start"] - 60.0) < 0.02 and HM_ok(pg), i["regions"]["play"])
    check("お客さんが 来ると ドアベル", "door" in [s[0] for s in pg.evaluate("window.__snd")])
    pg.evaluate("__shop.hold(true); __shop.setCustomer('normal', [{type:'item', id:'beer', n:1}, {type:'item', id:'edamame', n:1}])")
    pg.click('#shelf [data-id="beer"]'); pg.click('#shelf [data-id="edamame"]'); pg.click("#checkout")
    names = [s[0] for s in pg.evaluate("window.__snd")]
    check("グラスは チン（clink）・器は コトッ（item）・出すと レジ（register）", "clink" in names and "item" in names and "register" in names, names)
    check("効果音は ぜんぶ 鳴らせる（エラーなし）", pg.evaluate("""(() => { try { ['clink','item','register','door','wrong','leave','bonus','streak','happy','end','undo'].forEach(n => HM.sound.play(n, 3)); return true; } catch (e) { return String(e); } })()""") is True)
    # BGM の スイッチ（効果音は のこる）
    pg.click("#quit")
    pg.wait_for_function("HM.sound.music().want === 'title'", timeout=5000)
    check("中断で タイトルの 曲に もどる", pg.evaluate("HM.sound.music().want") == "title")
    pg.click("#open-settings"); pg.click('[data-setting="bgm"]')
    i = pg.evaluate("HM.sound.music()")
    check("BGM OFF で 曲が 止まる（効果音の 設定は そのまま）", not i["enabled"] and i["target"] == 0 and pg.evaluate("HM.store.settings().se") is True, i)
    pg.click('[data-setting="bgm"]'); pg.click("#settings [data-close]")
    check("BGM ON で もどる", pg.evaluate("HM.sound.music().enabled") is True)
    # iOS：電話などで 止まった（interrupted）あとの タップで 戻す（ここでは suspend で ためす）
    pg.evaluate("(function(){ var o = AudioContext.prototype.resume; AudioContext.prototype.resume = function(){ window.__resumed = (window.__resumed||0) + 1; return o.apply(this, arguments); }; })(); window.__resumed = 0")
    pg.evaluate("(()=>{ const ac = HM.sound.ctx && HM.sound.ctx(); if (ac) return ac.suspend(); })()")
    pg.wait_for_timeout(200)
    state0 = pg.evaluate("HM.sound.ctx().state")
    pg.mouse.click(5, 400)
    pg.wait_for_timeout(300)
    check("止まった 音は つぎの タップで もどる（suspended / interrupted）", state0 != "running" and pg.evaluate("window.__resumed") >= 1 and pg.evaluate("HM.sound.ctx().state") == "running", (state0, pg.evaluate("window.__resumed")))
    ctx.close()
    # BGM OFF で 始めた ときは 鳴らない
    ctx, pg = new_page(b2, base, storage=json.dumps({"tutorial": {"shop": True}, "settings": {"se": True, "bgm": False}}))
    pg.goto(base + R); pg.click("#start"); wait_cust(pg); pg.wait_for_timeout(800)
    i = pg.evaluate("HM.sound.music()")
    check("BGM OFF の 設定なら 営業中も 鳴らない", i["playing"] is None and not pg.evaluate("HM.sound.isBgmPlaying()"), i)
    ctx.close()


def HM_ok(pg):
    return pg.evaluate("HM.sound.isBgmPlaying()") is True


def main():
    global base_url
    t0 = time.time()
    srv, base = start_server()
    base_url = base
    files()
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        art(browser, base)
        sound(browser, base)
        browser.close()
    srv.shutdown()
    check("ページの エラー 0", not helpers.page_errors, helpers.page_errors[:3])
    sys.exit(helpers.summary(t0))


if __name__ == "__main__":
    main()
