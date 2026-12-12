"""1分酒場のアイコン（提灯と のれん。オリジナルの図形）: python3 tools/make_icons.py"""
from PIL import Image, ImageDraw, ImageFont
import os
S = 1024
img = Image.new("RGB", (S, S), (18, 14, 12))
d = ImageDraw.Draw(img)
# のれん
for i in range(4):
    x = 40 + i * 240
    d.rectangle([x, 0, x + 220, 300], fill=(28, 39, 51))
# 提灯
cx, cy = 512, 600
d.line([cx, 300, cx, 360], fill=(60, 60, 60), width=14)
d.rectangle([cx - 120, 350, cx + 120, 390], fill=(40, 30, 24))
d.ellipse([cx - 230, 370, cx + 230, 830], fill=(224, 97, 43))
for k in range(-3, 4):
    y = cy + k * 58
    d.arc([cx - 230, y - 40, cx + 230, y + 40], 0, 180, fill=(150, 50, 20), width=6)
d.rectangle([cx - 120, 810, cx + 120, 850], fill=(40, 30, 24))
font = None
for f in ["/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc", "/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc"]:
    if os.path.exists(f):
        font = ImageFont.truetype(f, 300, index=0)
        break
d.text((cx, cy + 10), "酒", font=font, fill=(42, 12, 5), anchor="mm")
d.rectangle([0, 930, S, S], fill=(59, 38, 24))
out = os.path.join(os.path.dirname(__file__), "..", "icons")
for n in (180, 192, 512):
    img.resize((n, n), Image.LANCZOS).save(os.path.join(out, f"icon-{n}.png"), optimize=True)
print("ok")
