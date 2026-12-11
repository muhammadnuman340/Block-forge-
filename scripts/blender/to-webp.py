"""Turn the Blender renders in public/3d/*.png into small .webp files the game loads, then remove the .png.

    python3 scripts/blender/to-webp.py
"""
import glob
import os

from PIL import Image

SIZE = 384  # landmarks; obstacles are smaller (a board square)
SIZES = {'obstacle-': 192, 'trophy': 320, 'star': 144}
HERE = os.path.dirname(os.path.abspath(__file__))
for png in sorted(glob.glob(os.path.join(HERE, '..', '..', 'public', '3d', '*.png'))):
    im = Image.open(png).convert('RGBA')
    # The shadow catcher leaves a faint haze (alpha 1-8) over the whole square: lift it to clear,
    # keeping the real shadow soft
    a = im.getchannel('A').point(lambda v: 0 if v <= 8 else min(255, round((v - 8) * 255 / 247)))
    im.putalpha(a)
    size = next((v for k, v in SIZES.items() if os.path.basename(png).startswith(k)), SIZE)
    im = im.resize((size, size), Image.LANCZOS)
    out = png[:-4] + '.webp'
    im.save(out, 'WEBP', quality=86, method=6)
    os.remove(png)
    print(os.path.basename(out), os.path.getsize(out) // 1024, 'KB')
