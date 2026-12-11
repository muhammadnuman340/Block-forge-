"""Logo A (the current logo in 3D) as the app's icons: Android launcher icons (legacy, round and
adaptive foreground), the PWA and Apple touch icons, and the tile the splash screens use.

    blender -b -P scripts/blender/logo3d.py -- current   # only when the 3D logo changes
    python3 scripts/blender/logo_icons.py && node scripts/logo/raster.mjs

Writes the PNGs straight into android/app/src/main/res and public/, plus design/logo/3d/tile.png
for raster.mjs (splash screens).
"""
import os

from PIL import Image

from logo_sheet import YELLOW, art, icon

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
RES = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res')
PUB = os.path.join(ROOT, 'public')
NAME = 'current'
DENSITIES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}


def on_yellow(size, fill):
    """Square, full-bleed yellow with the logo in the middle (stores and launchers round it)."""
    tile = Image.new('RGBA', (size, size), YELLOW)
    inner = int(size * fill)
    a = art(NAME).resize((inner, inner), Image.LANCZOS)
    tile.alpha_composite(a, ((size - inner) // 2, (size - inner) // 2))
    return tile


def foreground(size, fill=0.7):
    """Adaptive icon foreground: transparent, the logo inside the 66dp safe circle."""
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    inner = int(size * fill)
    a = art(NAME).resize((inner, inner), Image.LANCZOS)
    out.alpha_composite(a, ((size - inner) // 2, (size - inner) // 2))
    return out


def save(im, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, optimize=True)


def main():
    for d, k in DENSITIES.items():
        n, f = round(48 * k), round(108 * k)
        save(icon(NAME, n, fill=1.0), os.path.join(RES, f'mipmap-{d}', 'ic_launcher.png'))
        save(icon(NAME, n, round_crop=True, fill=0.88), os.path.join(RES, f'mipmap-{d}', 'ic_launcher_round.png'))
        save(foreground(f), os.path.join(RES, f'mipmap-{d}', 'ic_launcher_foreground.png'))
    save(on_yellow(192, 1.0).convert('RGB'), os.path.join(PUB, 'pwa-192x192.png'))
    save(on_yellow(512, 1.0).convert('RGB'), os.path.join(PUB, 'pwa-512x512.png'))
    save(on_yellow(512, 0.8).convert('RGB'), os.path.join(PUB, 'pwa-maskable-512x512.png'))
    save(on_yellow(180, 1.0).convert('RGB'), os.path.join(PUB, 'apple-touch-icon.png'))
    save(on_yellow(1024, 1.0), os.path.join(ROOT, 'design', 'logo', '3d', 'tile.png'))
    print('icons written')


if __name__ == '__main__':
    main()
