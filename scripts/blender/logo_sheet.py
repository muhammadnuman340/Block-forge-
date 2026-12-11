"""Put the 3D logo renders on the yellow tile to compare: app icon, round Android crop, small sizes.

    python3 scripts/blender/logo_sheet.py [out.png]
"""
import os
import sys

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', '..', 'design', 'logo', '3d')
YELLOW = (255, 196, 20, 255)
SHADOW = (120, 72, 0)  # warm brown, so the shadow reads as shade on yellow, not grey


def art(name):
    """The render with a soft drop shadow down and to the right, cropped square around it."""
    im = Image.open(os.path.join(SRC, f'logo3d-{name}.png')).convert('RGBA')
    alpha = im.getchannel('A')
    l, t, r, btm = alpha.point(lambda v: 255 if v > 8 else 0).getbbox()
    size = max(r - l, btm - t)
    pad = int(size * 0.16)
    side = size + 2 * pad
    cx, cy = (l + r) // 2, (t + btm) // 2
    blocks = im.crop((cx - side // 2, cy - side // 2, cx - side // 2 + side, cy - side // 2 + side))
    off = int(size * 0.045)
    shadow_a = blocks.getchannel('A').point(lambda v: int(v * 0.34))
    shadow_a = ImageChops.offset(shadow_a, off // 2, off).filter(ImageFilter.GaussianBlur(size * 0.03))
    out = Image.new('RGBA', blocks.size, SHADOW + (0,))
    out.putalpha(shadow_a)
    out.alpha_composite(blocks)
    return out


def icon(name, size, fill=0.86, round_crop=False):
    tile = Image.new('RGBA', (size, size), YELLOW)
    a = art(name)
    inner = int(size * fill)
    a = a.resize((inner, inner), Image.LANCZOS)
    tile.alpha_composite(a, ((size - inner) // 2, (size - inner) // 2))
    mask = Image.new('L', (size, size), 0)
    d = ImageDraw.Draw(mask)
    if round_crop:
        d.ellipse((0, 0, size - 1, size - 1), fill=255)
    else:
        d.rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * 0.22), fill=255)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.paste(tile, (0, 0), mask)
    return out


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(SRC, 'compare.png')
    sheet = Image.new('RGBA', (1040, 760), (246, 244, 239, 255))
    d = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype('DejaVuSans-Bold.ttf', 22)
    except OSError:
        font = ImageFont.load_default()
    for row, name in enumerate(['current', 'k']):
        y = 40 + row * 360
        d.text((40, y - 32), 'A: current logo' if name == 'current' else 'B: idea K', fill=(20, 20, 20, 255), font=font)
        sheet.alpha_composite(icon(name, 300), (40, y))
        sheet.alpha_composite(icon(name, 220, round_crop=True, fill=0.74), (380, y + 40))
        x = 640
        for s in (96, 48, 24):
            sheet.alpha_composite(icon(name, s), (x, y + 150 - s // 2))
            x += s + 40
    sheet.save(out)
    print('wrote', out)


if __name__ == '__main__':
    main()
