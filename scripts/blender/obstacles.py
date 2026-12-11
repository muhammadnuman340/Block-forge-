"""
Block Forge: 3D obstacles for the board (stone, ice, cracked ice, crate, bomb, hot bomb, vine,
balloon, steel whole, dented and cracked, and from 1.6.0 hourglass, dynamite, lock and key).

    blender -b -P scripts/blender/obstacles.py -- [name ...]
    python3 scripts/blender/to-webp.py
Renders public/3d/obstacle-<name>.png; to-webp.py turns them into the .webp files the game uses.
Each object sits in the middle of the picture with a soft shadow, seen a little from above, lit
from the top left, like the flat drawings they replace. The bomb's count and spark are drawn by
the game on top, at the fuse tip this script prints.
"""
import bpy
import bmesh
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bf3d as b  # noqa: E402

NAMES = ['stone', 'ice', 'cracked-ice', 'crate', 'bomb', 'bomb-hot', 'vine', 'balloon', 'steel', 'steel-dented', 'steel-cracked',
         'hourglass', 'dynamite', 'lock', 'key']
OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', '3d'))
SIZE = 288  # rendered; to-webp.py makes 192 (sharp at 3x for a 64px square)


def stone():
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=0.5, location=(0, 0, 0.36))
    o = bpy.context.object
    rnd = random.Random(4)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for v in bm.verts:
        n = v.co.normalized()
        bump = 1 + 0.09 * math.sin(n.x * 7 + 1) * math.cos(n.y * 6) + 0.05 * math.sin(n.z * 9 + n.x * 4) + rnd.uniform(-0.03, 0.03)
        v.co = v.co * bump
    bm.to_mesh(o.data)
    bm.free()
    o.scale = (1.0, 0.92, 0.72)
    b.finish(o, '#8a9199', rough=0.8)
    # moss: a slightly bigger copy of the stone, cut to a cap over its top
    m = o.copy()
    m.data = o.data.copy()
    m.data.materials.clear()
    bpy.context.collection.objects.link(m)
    m.scale = (1.0 * 1.035, 0.92 * 1.035, 0.72 * 1.05)
    m.location = (-0.02, 0.03, 0.37)
    b.finish(m, '#4a8a33', rough=0.95)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.1, 0.1, 0.95))
    cut = bpy.context.object
    cut.scale = (1.6, 1.6, 0.62)
    cut.rotation_euler = (math.radians(-8), math.radians(10), 0)
    cut.hide_render = True
    mod = m.modifiers.new('cap', 'BOOLEAN')
    mod.object = cut
    mod.operation = 'INTERSECT'
    return 0.62  # height for the camera to look at


def crack(points, face, colour='#2a6590'):
    """A connected crack: thin dark bars from point to point, laid on the front (x, z) or top (x, y) face."""
    for p, q in zip(points, points[1:]):
        dx, dz = q[0] - p[0], q[1] - p[1]
        length = math.hypot(dx, dz)
        mid = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
        angle = math.atan2(dz, dx)
        if face == 'front':
            b.box((length + 0.016, 0.01, 0.016), (mid[0], -0.394, mid[1]), colour, rot=(0, -angle, 0), bevel=0, rough=0.4)
        else:
            b.box((length + 0.016, 0.016, 0.01), (mid[0], mid[1], 0.756), colour, rot=(0, 0, angle), bevel=0, rough=0.4)


def ice(cracked=False):
    o = b.box((0.78, 0.78, 0.74), (0, 0, 0.37), '#86ccf2', bevel=0.09, rough=0.05, coat=1.0)
    o.modifiers['bevel'].segments = 5
    b.box((0.62, 0.62, 0.02), (0, 0, 0.745), '#d6f0ff', bevel=0.01, rough=0.25)
    # a few small bubbles near the front face
    for (x, z, r) in [(0.14, 0.46, 0.026), (-0.16, 0.26, 0.02), (0.22, 0.18, 0.016)]:
        b.ball(r, (x, -0.39, z), '#f2fbff', scale=(1, 0.35, 1), rough=0.2)
    if cracked:
        crack([(-0.3, 0.64), (-0.1, 0.46), (-0.15, 0.3), (0.07, 0.22), (0.27, 0.08)], 'front')
        crack([(-0.1, 0.46), (0.12, 0.53), (0.25, 0.66)], 'front')
        crack([(-0.24, -0.22), (0.0, 0.0), (0.2, 0.24)], 'top')
    return 0.4


def crate():
    s = 0.76
    h = s / 2
    b.box((s, s, s), (0, 0, h), '#d4a066', bevel=0.02, rough=0.7)
    dark = '#9b6a3c'
    t = 0.12
    # boards along the twelve edges
    for dx in (-1, 1):
        for dz in (-1, 1):
            b.box((t, s + 0.02, t), (dx * (h - t / 2 + 0.01), 0, h + dz * (h - t / 2 + 0.01)), dark, bevel=0.015, rough=0.7)
            b.box((s + 0.02, t, t), (0, dx * (h - t / 2 + 0.01), h + dz * (h - t / 2 + 0.01)), dark, bevel=0.015, rough=0.7)
            b.box((t, t, s + 0.02), (dx * (h - t / 2 + 0.01), dz * (h - t / 2 + 0.01), h), dark, bevel=0.015, rough=0.7)
    # a diagonal brace on the front and on the side
    b.box((0.08, 0.03, s * 1.18), (0, -h - 0.005, h), dark, rot=(0, math.radians(45), 0), bevel=0.01, rough=0.7)
    b.box((0.03, 0.08, s * 1.18), (h + 0.005, 0, h), dark, rot=(math.radians(-45), 0, 0), bevel=0.01, rough=0.7)
    # iron corners and nails
    for dx in (-1, 1):
        for dy in (-1, 1):
            for dz in (-1, 1):
                b.box((0.13, 0.13, 0.13), (dx * (h + 0.0), dy * (h + 0.0), h + dz * h), '#7b8590', bevel=0.02, rough=0.35, metal=0.8)
    for (x, z) in [(-0.2, 0.12), (0.2, 0.64), (-0.2, 0.64), (0.2, 0.12)]:
        b.ball(0.02, (x, -h - 0.025, z), '#4a4f55', metal=0.8, rough=0.3)
    return 0.4


def bomb(hot=False):
    body = '#c8321f' if hot else '#2c3140'
    b.ball(0.4, (0, 0, 0.4), body, rough=0.25, coat=0.8, emit=0.35 if hot else 0)
    b.cyl(0.13, 0.12, (0, 0, 0.82), '#8a939c', metal=0.8, rough=0.3, bevel=0.015)
    b.cyl(0.14, 0.03, (0, 0, 0.77), '#6b737b', metal=0.8, rough=0.3, bevel=0.01)
    tip = (0.27, -0.02, 1.12)
    b.tube([(0, 0, 0.86), (0.04, 0, 1.0), (0.16, -0.02, 1.08), tip], 0.025, '#c9a46a', rough=0.8)
    return 0.55, tip


def vine():
    # a thick stem curling across the square, with leaves and berries
    pts = [(-0.3, 0.0, 0.03), (-0.12, -0.04, 0.22), (0.16, -0.05, 0.36), (0.06, -0.03, 0.57), (-0.16, 0.0, 0.72), (0.04, 0.0, 0.9)]
    b.tube(pts, 0.042, '#3f7f2f', rough=0.6)
    b.tube([(0.16, -0.05, 0.36), (0.36, -0.04, 0.3), (0.42, -0.02, 0.14)], 0.028, '#3f7f2f', rough=0.6)
    # leaves lie flat towards the viewer, pointing away from the stem, in two greens
    leaves = [(-0.3, -0.08, 0.2, 40, '#5fb548'), (0.08, -0.1, 0.22, -30, '#4b9c3b'), (0.38, -0.08, 0.42, -50, '#5fb548'),
              (0.26, -0.07, 0.6, -35, '#4b9c3b'), (-0.28, -0.05, 0.56, 40, '#5fb548'), (0.18, -0.05, 0.86, -25, '#4b9c3b')]
    for (x, y, z, ang, c) in leaves:
        b.ball(0.14, (x, y, z), c, scale=(1.0, 0.12, 0.48), rot=(0, math.radians(ang), 0), rough=0.5)
    for (x, z) in [(0.0, 0.42), (0.05, 0.48), (-0.06, 0.66)]:
        b.ball(0.045, (x, -0.12, z), '#d6334a', rough=0.25, coat=0.6)
    return 0.46


def balloon():
    # a glossy balloon on a short string, tied to a small weight on the square
    b.ball(0.3, (0.02, 0, 0.66), '#ff4f8b', scale=(1.0, 0.96, 1.14), rough=0.18, coat=1.0)
    b.cyl(0.05, 0.07, (0.02, 0, 0.3), '#e03a74', r2=0.02, rot=(math.pi, 0, 0), rough=0.3)
    b.tube([(0.02, 0, 0.28), (-0.06, 0, 0.18), (0.04, -0.01, 0.1), (-0.02, -0.01, 0.05)], 0.014, '#7b8590', rough=0.6)
    b.box((0.13, 0.13, 0.07), (-0.02, -0.01, 0.035), '#6b737b', bevel=0.02, rough=0.4, metal=0.6)
    return 0.5


def dent(x, y, r, top=0.64):
    """A sphere pressed into the steel's top face (applied as a boolean by steel())."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=r, location=(x, y, top + r * 0.55))
    o = bpy.context.object
    o.hide_render = True
    return o


def steel(hits=3):
    # a heavy steel block with bolts; the three lamps on the front show the clears it still takes
    body = b.box((0.78, 0.78, 0.64), (0, 0, 0.32), '#9aa4ae', bevel=0.06, rough=0.32, metal=0.9)
    body.modifiers['bevel'].segments = 4
    dents = []
    if hits <= 2:
        dents.append(dent(0.1, 0.06, 0.17))
    if hits <= 1:
        dents.append(dent(-0.16, -0.12, 0.13))
        dents.append(dent(0.2, -0.2, 0.09))
    for d in dents:
        mod = body.modifiers.new('dent', 'BOOLEAN')
        mod.object = d
        mod.operation = 'DIFFERENCE'
    # a darker inset band round the middle and four bolts on top
    b.box((0.8, 0.8, 0.08), (0, 0, 0.3), '#6f7983', bevel=0.02, rough=0.4, metal=0.9)
    for dx in (-1, 1):
        for dy in (-1, 1):
            b.cyl(0.045, 0.03, (dx * 0.28, dy * 0.28, 0.645), '#5c656e', verts=6, rough=0.35, metal=0.9, bevel=0.005)
    for i, x in enumerate((-0.2, 0, 0.2)):
        lit = i < hits
        b.ball(0.05, (x, -0.395, 0.48), '#3ce07a' if lit else '#3b4148', scale=(1, 0.5, 1),
               rough=0.2, emit=2.2 if lit else 0, coat=0.6)
    if hits <= 1:
        for p, q in [((-0.3, 0.62), (-0.1, 0.4)), ((-0.1, 0.4), (-0.16, 0.16))]:
            dx, dz = q[0] - p[0], q[1] - p[1]
            b.box((math.hypot(dx, dz) + 0.02, 0.012, 0.022), ((p[0] + q[0]) / 2, -0.394, (p[1] + q[1]) / 2), '#2b3036',
                  rot=(0, -math.atan2(dz, dx), 0), bevel=0, rough=0.5)
    return 0.4


def torus(major, minor, loc, colour, rot=(0, 0, 0), **kw):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=48, minor_segments=16,
                                     location=loc, rotation=rot)
    return b.finish(bpy.context.object, colour, **kw)


def hourglass():
    # a wooden frame with two glass bulbs; most of the sand has run into the bottom one
    wood = '#9b6a3c'
    for z in (0.04, 0.9):
        b.cyl(0.36, 0.08, (0, 0, z), wood, bevel=0.02, rough=0.6)
    for a in (90, 210, 330):
        x, y = 0.29 * math.cos(math.radians(a)), 0.29 * math.sin(math.radians(a))
        b.cyl(0.035, 0.82, (x, y, 0.47), '#7a5230', verts=16, rough=0.6)
    glass = dict(rough=0.05, coat=1.0)
    b.ball(0.24, (0, 0, 0.27), '#cfeaf8', scale=(1, 1, 0.95), **glass)
    b.ball(0.24, (0, 0, 0.67), '#cfeaf8', scale=(1, 1, 0.95), **glass)
    b.cyl(0.05, 0.1, (0, 0, 0.47), '#cfeaf8', verts=24, **glass)
    sand = '#e2a845'
    # sand filling the lower half of the bottom bulb, a little left in the top one, a thread between
    b.ball(0.243, (0, 0, 0.215), sand, scale=(1, 1, 0.62), rough=0.9)
    b.ball(0.2, (0, 0, 0.6), sand, scale=(1, 1, 0.42), rough=0.9)
    b.cyl(0.014, 0.2, (0, -0.06, 0.45), sand, verts=12, rough=0.9)
    return 0.47


def dynamite():
    # three red sticks bound with a dark band, the middle one with a fuse
    red = '#d0392b'
    for x, y in [(-0.17, 0.04), (0.17, 0.04), (0, -0.1)]:
        b.cyl(0.15, 0.7, (x, y, 0.35), red, rough=0.45, bevel=0.02)
        b.cyl(0.155, 0.04, (x, y, 0.69), '#f0e2c4', rough=0.7, bevel=0.01)
    for z in (0.2, 0.52):
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.345, depth=0.07, location=(0, -0.01, z))
        band = bpy.context.object
        band.scale = (1.02, 0.72, 1)
        b.finish(band, '#3a3f47', bevel=0.01, rough=0.5)
    tip = (0.12, -0.14, 1.02)
    b.tube([(0, -0.1, 0.7), (0.0, -0.12, 0.84), (0.08, -0.14, 0.94), tip], 0.022, '#c9a46a', rough=0.8)
    b.ball(0.035, tip, '#ffd24a', emit=3.0)
    return 0.5


def lock():
    # a brass padlock: a steel shackle over a rounded body with a keyhole
    body = b.box((0.62, 0.3, 0.48), (0, 0, 0.26), '#d9a53a', bevel=0.08, rough=0.3, metal=0.85)
    body.modifiers['bevel'].segments = 4
    torus(0.2, 0.05, (0, 0, 0.5), '#a3adb6', rot=(math.pi / 2, 0, 0), metal=0.9, rough=0.25)
    b.ball(0.055, (0, -0.152, 0.31), '#2a2420', scale=(1, 0.3, 1), rough=0.6)
    b.box((0.05, 0.02, 0.12), (0, -0.152, 0.22), '#2a2420', bevel=0.0, rough=0.6)
    # a darker plate around the keyhole
    b.cyl(0.11, 0.02, (0, -0.148, 0.28), '#b8862a', rot=(math.pi / 2, 0, 0), rough=0.35, metal=0.85, bevel=0.005)
    return 0.42


def key():
    # a gold key standing on a small stone: bow (ring) at the top, blade with teeth going down
    b.cyl(0.26, 0.12, (0, 0.02, 0.06), '#8a9199', rough=0.85, bevel=0.03)
    gold = dict(metal=0.9, rough=0.22)
    tilt = math.radians(18)
    torus(0.17, 0.055, (0, 0, 0.74), '#e8b83a', rot=(math.pi / 2, tilt, 0), **gold)
    b.cyl(0.045, 0.5, (-0.04, 0, 0.36), '#e8b83a', verts=24, rot=(0, tilt, 0), **gold)
    for i, w in enumerate((0.13, 0.09)):
        z = 0.2 + i * 0.1
        b.box((w, 0.05, 0.05), (-0.04 - math.sin(tilt) * (z - 0.36) + w / 2, 0, z), '#e8b83a', rot=(0, tilt, 0), bevel=0.01, **gold)
    return 0.45


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    names = [a for a in argv if a in NAMES] or NAMES
    for name in names:
        b.clear()
        # light more from above than on the map, so the shadow stays inside the square
        b.scene(SIZE, shadow_z=0.0, sun_rot=(22, -14, -35))
        tip = None
        if name == 'stone':
            look = stone()
        elif name in ('ice', 'cracked-ice'):
            look = ice(name == 'cracked-ice')
        elif name == 'crate':
            look = crate()
        elif name in ('bomb', 'bomb-hot'):
            look, tip = bomb(name == 'bomb-hot')
        elif name == 'balloon':
            look = balloon()
        elif name.startswith('steel'):
            look = steel({'steel': 3, 'steel-dented': 2, 'steel-cracked': 1}[name])
        elif name == 'hourglass':
            look = hourglass()
        elif name == 'dynamite':
            look = dynamite()
        elif name == 'lock':
            look = lock()
        elif name == 'key':
            look = key()
        else:
            look = vine()
        b.camera((0, 0, look + 0.03), ortho_scale=1.32, elev_deg=24, azim_deg=-16)
        if tip:
            print('fuse tip on picture (0-100):', b.where_on_picture(tip))
            print('body centre on picture (0-100):', b.where_on_picture((0, 0, 0.4)))
        b.render(os.path.join(OUT, f'obstacle-{name}.png'))


main()
