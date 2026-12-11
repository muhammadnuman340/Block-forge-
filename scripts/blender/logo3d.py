"""
Block Forge: the logo in 3D, two candidates.

    blender -b -P scripts/blender/logo3d.py -- [current k]
Renders design/logo/3d/logo3d-<name>.png (1024 px, transparent, blocks only). scripts/blender/
logo_sheet.py adds a soft drop shadow, puts them on the yellow tile and in the round Android crop.

  current: green, blue and coral blocks, the white block dropping into the last gap (2 x 2).
  k:       three blue blocks in a row, the white block clicking into place on the right end.
"""
import bpy
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bf3d as b  # noqa: E402

OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'design', 'logo', '3d'))
COLOURS = {'green': '#22c55e', 'blue': '#3b82f6', 'coral': '#ff5a4e', 'white': '#f7f7f4'}
INK = '#151515'
STEP = 1.12  # block size 1 plus the gap


def block(col, row, colour, lift=0.0):
    x, z = col * STEP, row * STEP + lift
    o = b.box((1, 1, 1), (x, 0, z), COLOURS[colour], bevel=0.12, rough=0.3, coat=0.25)
    o.modifiers['bevel'].segments = 5
    # a raised face, like the in-game gem bevel
    f = b.box((0.7, 0.1, 0.7), (x, -0.5, z), COLOURS[colour], bevel=0.05, rough=0.25, coat=0.35)
    f.modifiers['bevel'].segments = 4
    # gloss
    b.ball(0.1, (x - 0.24, -0.57, z + 0.24), '#ffffff', scale=(1.1, 0.2, 0.7), rot=(0, math.radians(30), 0), rough=0.1, emit=0.6)


def motion_lines(col, row, lift):
    x, z = col * STEP, row * STEP + lift
    for dx, length in [(-0.28, 0.32), (0.0, 0.48), (0.28, 0.32)]:
        b.box((0.11, 0.11, length), (x + dx, 0, z + 0.62 + 0.08 + length / 2), INK, bevel=0.05, rough=0.4)


def spark(x, z):
    """A small four-point star where the white block lands."""
    me = bpy.data.meshes.new('spark')
    pts = []
    for i in range(8):
        a = i * math.pi / 4
        r = 0.26 if i % 2 == 0 else 0.09
        pts.append((x + r * math.cos(a), -0.2, z + r * math.sin(a)))
    vs = pts + [(x, -0.32, z), (x, -0.08, z)]
    fs = [(i, (i + 1) % 8, 8) for i in range(8)] + [((i + 1) % 8, i, 9) for i in range(8)]
    me.from_pydata(vs, [], fs)
    o = bpy.data.objects.new('spark', me)
    bpy.context.collection.objects.link(o)
    b.finish(o, '#ffffff', smooth=False, emit=0.8, rough=0.2)


def current():
    block(0, 1, 'green')
    block(0, 0, 'blue')
    block(1, 0, 'coral')
    block(1, 1, 'white', lift=0.42)
    motion_lines(1, 1, 0.42)
    return (STEP / 2 + 0.08, 0, STEP * 0.7)


def k():
    for c in range(3):
        block(c, 0, 'blue')
    block(2, 1, 'white', lift=0.34)
    motion_lines(2, 1, 0.34)
    spark(1.38, 1.05)
    return (STEP + 0.08, 0, STEP * 0.55)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    names = [a for a in argv if a in ('current', 'k')] or ['current', 'k']
    for name in names:
        b.clear()
        b.scene(1024, samples=160, shadow_z=None, sun_energy=3.4, sun_rot=(48, -30, -20), sun_angle=22)
        target = current() if name == 'current' else k()
        # generous room around the blocks: the icon builder crops and scales
        b.camera(target, ortho_scale=4.4 if name == 'current' else 5.0, elev_deg=12, azim_deg=-14)
        b.render(os.path.join(OUT, f'logo3d-{name}.png'))


main()
