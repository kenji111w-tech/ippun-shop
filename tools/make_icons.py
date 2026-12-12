"""② 1分ショップのアイコン（オリジナルの図形）: python3 tools/make_icons.py"""
from PIL import Image, ImageDraw
import os
S = 2048
img = Image.new("RGB", (S, S), "#fbe7c6")
d = ImageDraw.Draw(img)
ol = "#2b1d14"; w = 36
# お店の やね（しまもよう）
for i in range(6):
    c = "#d9480f" if i % 2 == 0 else "#fffdf6"
    x0 = 120 + i * 301
    d.rectangle([x0, 220, x0 + 301, 620], fill=c)
    d.pieslice([x0, 470, x0 + 301, 770], 0, 180, fill=c, outline=ol, width=24)
d.rectangle([120, 220, 1926, 620], outline=ol, width=w)
# かうんたー
d.rectangle([120, 1560, 1926, 1900], fill="#a0643a", outline=ol, width=w)
# ふくろ
d.polygon([(560, 900), (1490, 900), (1580, 1700), (470, 1700)], fill="#fffdf6", outline=ol)
d.line([(560, 900), (1490, 900), (1580, 1700), (470, 1700), (560, 900)], fill=ol, width=w)
d.arc([760, 700, 1290, 1120], 190, 350, fill=ol, width=50)
# ふくろの 中身（りんご・パン）
d.ellipse([640, 760, 940, 1060], fill="#e0332b", outline=ol, width=30)
d.line([790, 760, 820, 680], fill=ol, width=30)
d.rounded_rectangle([1000, 720, 1400, 1000], radius=120, fill="#e9b36a", outline=ol, width=30)
# ￥マーク の まる
d.ellipse([820, 1150, 1230, 1560], fill="#ffc857", outline=ol, width=w)
d.line([920, 1240, 1025, 1360, 1130, 1240], fill=ol, width=50)
d.line([1025, 1360, 1025, 1490], fill=ol, width=50)
d.line([930, 1380, 1120, 1380], fill=ol, width=40)
d.line([930, 1440, 1120, 1440], fill=ol, width=40)
out = os.path.join(os.path.dirname(__file__), "..", "icons")
os.makedirs(out, exist_ok=True)
for n in (180, 192, 512):
    img.resize((n, n), Image.LANCZOS).save(os.path.join(out, f"icon-{n}.png"), optimize=True)
print("ok")
