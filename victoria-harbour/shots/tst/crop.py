# 参考图局部放大工具（仅用于建模对照）：python crop.py <src> <x0> <y0> <x1> <y1> <scale> <out> [grid]
import sys
from PIL import Image, ImageDraw

src, x0, y0, x1, y1, scale, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), float(sys.argv[6]), sys.argv[7]
grid = int(sys.argv[8]) if len(sys.argv) > 8 else 0
im = Image.open(src).convert('RGB')
w, h = im.size
x1 = min(x1, w); y1 = min(y1, h)
c = im.crop((x0, y0, x1, y1))
c = c.resize((int(c.width * scale), int(c.height * scale)), Image.LANCZOS)
if grid:
    d = ImageDraw.Draw(c)
    for gx in range(0, c.width, grid):
        d.line([(gx, 0), (gx, c.height)], fill=(255, 255, 0), width=1)
        d.text((gx + 2, 2), str(int(x0 + gx / scale)), fill=(255, 255, 0))
    for gy in range(0, c.height, grid):
        d.line([(0, gy), (c.width, gy)], fill=(255, 255, 0), width=1)
        d.text((2, gy + 2), str(int(y0 + gy / scale)), fill=(255, 255, 0))
c.save(out, quality=92)
print(out, c.size)
