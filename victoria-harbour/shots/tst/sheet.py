# 拼接多张截图为一张对照图：python sheet.py out.jpg img1 img2 img3 ... (每行 2 张)
import sys
from PIL import Image, ImageDraw
out = sys.argv[1]; files = sys.argv[2:]
cols = 2; w, h = 800, 345
rows = (len(files) + cols - 1) // cols
sheet = Image.new('RGB', (w * cols, h * rows), (20, 20, 20))
d = ImageDraw.Draw(sheet)
for i, f in enumerate(files):
    im = Image.open(f).convert('RGB').resize((w, h), Image.LANCZOS)
    x, y = (i % cols) * w, (i // cols) * h
    sheet.paste(im, (x, y)); d.rectangle([x, y, x + 260, y + 16], fill=(0, 0, 0)); d.text((x + 3, y + 2), f.split('\\')[-1].split('/')[-1], fill=(255, 255, 0))
sheet.save(out, quality=88); print(out, sheet.size)
