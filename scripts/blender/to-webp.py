"""Turn the Blender renders in public/3d/*.png into small .webp files the game loads, then remove the .png.

    python3 scripts/blender/to-webp.py
"""
import glob
import os

from PIL import Image

SIZE = 384  # landmarks; obstacles are smaller (a board square)
SIZES = {'obstacle-': 192, 'trophy': 320, 'star': 144, 'prop-castle': 256, 'prop-cloud': 256, 'prop-chest': 224, 'prop-': 128}  # first match wins
HERE = os.path.dirname(os.path.abspath(__file__))


def fade_edges(im, band=0.1):
    """Map props: fade the outer `band` of the picture to clear, so a shadow that reaches the edge
    never ends in a hard line on the map."""
    import numpy as np
    w, h = im.size
    x = np.minimum(np.arange(w), np.arange(w)[::-1]) / (band * w)
    y = np.minimum(np.arange(h), np.arange(h)[::-1]) / (band * h)
    ramp = np.clip(np.minimum.outer(y, x), 0, 1)
    ramp = ramp * ramp * (3 - 2 * ramp)  # smooth
    a = np.asarray(im.getchannel('A'), dtype=np.float32) * ramp
    im.putalpha(Image.fromarray(a.astype(np.uint8)))
    return im
for png in sorted(glob.glob(os.path.join(HERE, '..', '..', 'public', '3d', '*.png'))):
    im = Image.open(png).convert('RGBA')
    # The shadow catcher leaves a faint haze (alpha 1-8) over the whole square: lift it to clear,
    # keeping the real shadow soft
    a = im.getchannel('A').point(lambda v: 0 if v <= 8 else min(255, round((v - 8) * 255 / 247)))
    im.putalpha(a)
    if os.path.basename(png).startswith('prop-'):
        im = fade_edges(im)
    size = next((v for k, v in SIZES.items() if os.path.basename(png).startswith(k)), SIZE)
    im = im.resize((size, size), Image.LANCZOS)
    out = png[:-4] + '.webp'
    im.save(out, 'WEBP', quality=86, method=6)
    os.remove(png)
    print(os.path.basename(out), os.path.getsize(out) // 1024, 'KB')
