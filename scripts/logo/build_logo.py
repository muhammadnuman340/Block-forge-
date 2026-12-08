"""Block Forge logo source. Run: python3 scripts/logo/build_logo.py && node scripts/logo/raster.mjs"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from blocks import block
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'design', 'logo')
os.makedirs(OUT, exist_ok=True)

def mark(S, ox=0.0, oy=0.0, scale=1.0, drop_class=False):
    """The block cluster, drawn in an S x S box (scaled about its centre)."""
    s = S*0.24*scale; g = S*0.04*scale; ow = S*0.022*scale; sh = S*0.03*scale
    cx = S/2 + ox - sh/2; cy = S/2 + oy
    x0 = cx - s - g/2
    y0 = cy - s - g/2 + S*0.075*scale
    def shadowed(x, y, fill):
        return (f'<rect x="{x+sh-ow/2:.2f}" y="{y+sh-ow/2:.2f}" width="{s+ow:.2f}" height="{s+ow:.2f}" rx="{s*0.12+ow/2:.2f}" fill="#111111"/>'
                + block(x, y, s, fill, ow=ow))
    out = [shadowed(x0, y0, '#22c55e'), shadowed(x0, y0+s+g, '#3b82f6'), shadowed(x0+s+g, y0+s+g, '#ff5a4e')]
    lift = S*0.07*scale; yx, yy = x0+s+g, y0-lift
    drop = []
    for dx, ln in [(0.22, 0.085), (0.5, 0.13), (0.78, 0.085)]:
        drop.append(f'<rect x="{yx+s*dx-S*0.013*scale:.2f}" y="{yy-S*0.03*scale-S*ln*scale:.2f}" width="{S*0.026*scale:.2f}" height="{S*ln*scale:.2f}" rx="{S*0.013*scale:.2f}" fill="#111111"/>')
    drop.append(shadowed(yx, yy, '#ffffff'))
    cls = ' class="nx-logo-drop"' if drop_class else ''
    out.append(f'<g{cls}>' + ''.join(drop) + '</g>')
    return ''.join(out)

def svg(S, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}" width="{S}" height="{S}">{body}</svg>'

def tile(S, rx=0.22, drop_class=False):
    return svg(S, f'<rect width="{S}" height="{S}" rx="{S*rx:.2f}" fill="#ffc414"/>' + mark(S, drop_class=drop_class))

open(os.path.join(OUT,'logo.svg'),'w').write(tile(512))
open(os.path.join(OUT,'logo-square.svg'),'w').write(svg(512, '<rect width="512" height="512" fill="#ffc414"/>' + mark(512)))
# Android adaptive foreground: 108dp canvas, keep art inside the 66dp safe circle -> scale ~0.62
open(os.path.join(OUT,'fg.svg'),'w').write(svg(432, mark(432, scale=0.66)))
# maskable PWA: art inside 80% safe zone
open(os.path.join(OUT,'maskable.svg'),'w').write(svg(512, '<rect width="512" height="512" fill="#ffc414"/>' + mark(512, scale=0.78)))
open(os.path.join(OUT,'inapp.svg'),'w').write(tile(512, drop_class=True))
