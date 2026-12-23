"""1分酒場 磨き（設定書 v1）の 前後の 写真：
  /home/claude/polish_srv_ippun/{before,after} → shots/polish/<name>_<ver>.png ＋ contact_sheet.png（390x844）
使い方: python3 tools/polish/shots.py [before] [after]
before は 磨く前の コミットを `git archive <rev> | tar -x -C /home/claude/polish_srv_ippun/before` で 置く。after は この リポジトリへの リンク"""
import functools, http.server, socketserver, sys, threading, pathlib, json, base64
REPO = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / 'tests'))
import kyuppo_kit_pw as KIT
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont
ROOT = '/home/claude/polish_srv_ippun'
OUT = REPO / 'shots' / 'polish'; OUT.mkdir(parents=True, exist_ok=True)
VERS = sys.argv[1:] or ['before', 'after']
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
PORT = srv.server_address[1]
STORE = json.dumps({"v": 2, "settings": {"se": False, "bgm": False}, "tutorial": {"shop": True}})
def snap(pg, name, ver): pg.screenshot(path=str(OUT / ('%s_%s.png' % (name, ver))))
LINES = '[{"type":"item","id":"beer","n":2},{"type":"item","id":"karaage","n":1}]'
with sync_playwright() as p:
    b = p.chromium.launch()
    for ver in VERS:
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, locale='ja-JP', timezone_id='Asia/Tokyo')
        ctx.route(KIT.PATTERN, KIT._sync_handler)
        ctx.add_init_script("try{ if(!sessionStorage.getItem('__seed')){ localStorage.setItem('ippun-shop.v2', %s); sessionStorage.setItem('__seed','1'); } }catch(e){} Math.random=(function(){var s=7;return function(){s=(s*16807)%%2147483647;return (s-1)/2147483646;};})();" % json.dumps(STORE))
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:%d/%s/index.html' % (PORT, ver), wait_until='load')
        pg.wait_for_timeout(1500); snap(pg, '1_title', ver)
        pg.click('#start')
        pg.wait_for_function("__shop.state() && __shop.state().cust", timeout=6000)
        pg.evaluate("__shop.hold(true); __shop.setTime(12); __shop.setCustomer('normal', %s)" % LINES)
        pg.wait_for_timeout(700)
        pg.click('#shelf [data-id="beer"]'); pg.wait_for_timeout(150)
        snap(pg, '2_play', ver)
        # にこにこ → 不機嫌（待ちゲージ 少ない）
        pg.evaluate("__shop.setCustomer('rush', %s); __shop.tick(0.01)" % LINES); pg.wait_for_timeout(600)
        pg.evaluate("(()=>{ const s=__shop.state(); __shop.tick(s.cust.wait*0.55); })()"); pg.wait_for_timeout(200)
        snap(pg, '3_play_wait', ver)
        pg.evaluate("(()=>{ const s=__shop.state(); __shop.tick(s.cust.left-0.4); })()"); pg.wait_for_timeout(200)
        snap(pg, '4_play_angry', ver)
        # 提供して よろこぶ
        pg.evaluate("__shop.setCustomer('normal', %s); __shop.tick(0.01)" % LINES); pg.wait_for_timeout(600)
        for i in ['beer', 'beer', 'karaage']: pg.click('#shelf [data-id="%s"]' % i)
        pg.click('#checkout'); pg.wait_for_timeout(260)
        snap(pg, '5_serve_happy', ver)
        # 待ちきれずに 帰る
        pg.evaluate("__shop.setCustomer('normal', %s); __shop.tick(0.01)" % LINES); pg.wait_for_timeout(600)
        pg.evaluate("(()=>{ const s=__shop.state(); __shop.tick(s.cust.left+0.01); })()"); pg.wait_for_timeout(200)
        snap(pg, '6_leave', ver)
        # 結果
        pg.evaluate("__shop.setTime(59.9); __shop.hold(false)")
        pg.wait_for_function("document.getElementById('scr-result') && !document.getElementById('scr-result').hidden", timeout=8000)
        pg.wait_for_timeout(1600); snap(pg, '7_result', ver)
        if ver == 'after':
            url = pg.evaluate('''()=>{ const W=1200,H=1000; const MO=[0,1,2,'served','wrong','leave']; const cv=document.createElement('canvas'); cv.width=W; cv.height=H; const c=cv.getContext('2d');
              c.fillStyle='#1F1B2E'; c.fillRect(0,0,W,H);
              const jobs=[]; const n=__shop.looks();
              for(let k=0;k<n;k++) for(let m=0;m<6;m++){ jobs.push([k,m]); }
              return Promise.all(jobs.map(([k,m])=>new Promise(res=>{ const img=new Image(); img.onload=()=>{ c.drawImage(img, 20+k*195, 20+m*162, 150, 150); res(); }; img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(__shop.faceSVG(MO[m],k).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '));}))).then(()=>cv.toDataURL('image/png')); }''')
            (OUT / 'faces_after.png').write_bytes(base64.b64decode(url.split(',')[1]))
        print(ver, 'errors', errs); ctx.close()
    b.close()
names = sorted({f.name.rsplit('_', 1)[0] for f in OUT.glob('*_*.png') if not f.name.startswith(('contact', 'faces'))})
TW = 195; TH = 422
font = ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 16)
COLS = 3; cellw = TW * 2 + 24; cellh = TH + 30
rows = (len(names) + COLS - 1) // COLS
sheet = Image.new('RGB', (COLS * cellw + 10, rows * cellh + 10), '#20202a'); d = ImageDraw.Draw(sheet)
for i, n in enumerate(names):
    x0 = 10 + (i % COLS) * cellw; y0 = 10 + (i // COLS) * cellh
    d.text((x0, y0), n + '（左：前／右：後）', fill='#fff', font=font)
    for j, v in enumerate(['before', 'after']):
        f = OUT / ('%s_%s.png' % (n, v))
        if f.exists(): sheet.paste(Image.open(f).convert('RGB').resize((TW, TH)), (x0 + j * (TW + 6), y0 + 24))
sheet.save(OUT / 'contact_sheet.png')
print('sheet', OUT / 'contact_sheet.png')
