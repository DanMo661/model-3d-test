# Stitch screenshots into a labelled contact sheet (saves context when reviewing many views).
#   python tools\sheet.py <out.png> <cols> <thumbW> <image1> [<label1>] <image2> [<label2>] ...
#   images and labels alternate; a label may be "-" to skip.
import sys
from PIL import Image, ImageDraw, ImageFont

out, cols, tw = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
items = sys.argv[4:]
pairs = []
i = 0
while i < len(items):
    path = items[i]
    label = items[i + 1] if i + 1 < len(items) and not items[i + 1].lower().endswith('.png') else None
    if label is not None:
        i += 2
    else:
        i += 1
    pairs.append((path, label or ''))
thumbs = []
for path, label in pairs:
    try:
        im = Image.open(path).convert('RGB')
    except Exception as e:  # missing shot
        im = Image.new('RGB', (tw, tw * 9 // 16), (40, 0, 0))
        label = f'{label} [MISSING]'
    h = round(im.height * tw / im.width)
    thumbs.append((im.resize((tw, h), Image.LANCZOS), label))
rows = (len(thumbs) + cols - 1) // cols
th = max(t[0].height for t in thumbs) + 22
sheet = Image.new('RGB', (cols * tw + (cols - 1) * 4, rows * th + (rows - 1) * 4), (20, 20, 20))
try:
    font = ImageFont.truetype('msyh.ttc', 15)
except Exception:
    font = ImageFont.load_default()
d = ImageDraw.Draw(sheet)
for k, (im, label) in enumerate(thumbs):
    r, c = divmod(k, cols)
    x, y = c * (tw + 4), r * (th + 4)
    sheet.paste(im, (x, y + 22))
    d.text((x + 4, y + 2), label, fill=(255, 220, 120), font=font)
sheet.save(out)
print('sheet', out, sheet.width, 'x', sheet.height)
