"""
Block Forge: 3D scenery for the Campaign map (1.4.0).

    blender -b -P scripts/blender/props.py -- [name ...]
    python3 scripts/blender/to-webp.py
Renders public/3d/prop-<name>.png: the small things beside the road (trees, bushes, pines, palms,
cactuses, rocks, crystals, reeds, flowers, a dead tree), the castle tower that stands by each
world's boss stage, and a cloud that drifts over the map. Same light and angle as the landmarks
(landmarks.py), so they sit together; transparent, with a soft shadow (the cloud has none).
"""
import bpy
import bmesh
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bf3d as b  # noqa: E402

OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', '3d'))
LEAF, LEAF_DARK, TRUNK = '#5fb548', '#3f8a35', '#8a5a2b'


def lumpy(r, loc, colour, seed, scale=(1, 1, 1), amount=0.1, rough=0.8, **kw):
    """A rough ball: an icosphere with its points pushed in and out."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=loc)
    o = bpy.context.object
    rnd = random.Random(seed)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for v in bm.verts:
        n = v.co.normalized()
        v.co = v.co * (1 + amount * math.sin(n.x * 6 + seed) * math.cos(n.y * 5) + rnd.uniform(-amount / 3, amount / 3))
    bm.to_mesh(o.data)
    bm.free()
    o.scale = scale
    return b.finish(o, colour, rough=rough, **kw)


def tree():
    b.cyl(0.07, 0.5, (0, 0, 0.25), TRUNK, rough=0.8)
    lumpy(0.34, (0, 0, 0.72), LEAF_DARK, 1, amount=0.06)
    lumpy(0.24, (-0.12, -0.12, 0.86), LEAF, 2, amount=0.06)
    lumpy(0.18, (0.16, -0.1, 0.68), LEAF, 3, amount=0.06)
    for (x, z) in [(-0.08, 0.6), (0.2, 0.82), (-0.22, 0.78)]:
        b.ball(0.035, (x, -0.33, z), '#e8433a', rough=0.3, coat=0.5)
    return 0.55, 1.5


def bush():
    for i, (x, y, z, r, c) in enumerate([(-0.18, 0, 0.16, 0.2, LEAF_DARK), (0.14, 0.04, 0.18, 0.23, LEAF_DARK), (0, -0.08, 0.26, 0.2, LEAF)]):
        lumpy(r, (x, y, z), c, 10 + i, scale=(1, 1, 0.85), amount=0.07)
    for (x, z) in [(-0.1, 0.24), (0.12, 0.3), (0.02, 0.16)]:
        b.ball(0.035, (x, -0.25, z), '#e8433a', rough=0.3, coat=0.5)
    return 0.22, 1.0


def pine():
    b.cyl(0.06, 0.2, (0, 0, 0.1), TRUNK, rough=0.8)
    for z, r in [(0.32, 0.36), (0.58, 0.28), (0.82, 0.2)]:
        b.cyl(r, 0.36, (0, 0, z), '#2f6f3a', verts=12, r2=0.02, rough=0.7)
        b.cyl(r * 0.62, 0.15, (0, 0, z + 0.11), '#f4f8fb', verts=12, r2=0.02, rough=0.5)
    return 0.5, 1.35


def palm():
    pts = [(0, 0, 0), (0.04, 0, 0.3), (0.02, 0, 0.62), (-0.08, 0, 0.88)]
    b.tube(pts, 0.05, '#b98a52', rough=0.8)
    top = (-0.08, 0, 0.9)
    for i in range(6):
        a = i * math.pi / 3 + 0.3
        tip = (top[0] + 0.42 * math.cos(a), top[1] + 0.42 * math.sin(a), top[2] - 0.16)
        mid = (top[0] + 0.24 * math.cos(a), top[1] + 0.24 * math.sin(a), top[2] + 0.06)
        b.ball(0.2, mid, LEAF if i % 2 else LEAF_DARK, scale=(1.3, 0.38, 0.12), rot=(0, math.radians(-18), a), rough=0.6)
        b.ball(0.12, ((mid[0] + tip[0]) / 2, (mid[1] + tip[1]) / 2, (mid[2] + tip[2]) / 2 - 0.02), LEAF_DARK if i % 2 else LEAF,
               scale=(1.4, 0.4, 0.12), rot=(0, math.radians(20), a), rough=0.6)
    for (dx, dy) in [(0.04, -0.06), (-0.05, -0.05), (0.0, 0.05)]:
        b.ball(0.05, (top[0] + dx, top[1] + dy, top[2] - 0.08), '#7a4e24', rough=0.6)
    return 0.5, 1.45


def cactus():
    g = '#3f9a4a'
    b.cyl(0.11, 0.6, (0, 0, 0.3), g, verts=16, rough=0.6)
    b.ball(0.11, (0, 0, 0.6), g, rough=0.6)
    for side, h in [(-1, 0.32), (1, 0.42)]:
        b.cyl(0.065, 0.16, (side * 0.15, 0, h), g, rot=(0, math.radians(90), 0), verts=12, rough=0.6)
        b.cyl(0.065, 0.2, (side * 0.22, 0, h + 0.1), g, verts=12, rough=0.6)
        b.ball(0.065, (side * 0.22, 0, h + 0.2), g, rough=0.6)
    b.ball(0.05, (0, -0.02, 0.72), '#ff5a7a', rough=0.3, coat=0.5)
    return 0.38, 1.1


def rock(seed=20, s=1.0, loc=(0, 0)):
    lumpy(0.28 * s, (loc[0], loc[1], 0.16 * s), '#8a9199', seed, scale=(1.1, 0.95, 0.7), amount=0.12)
    return 0.15, 0.9


def rocks():
    rock(21, 1.0, (0.1, 0.05))
    rock(22, 0.6, (-0.28, -0.08))
    rock(23, 0.4, (0.36, -0.2))
    return 0.15, 1.15


def crystal():
    for (x, y, r, h, c, tilt) in [(0, 0, 0.11, 0.62, '#7c9cff', 0), (-0.17, 0.02, 0.08, 0.4, '#a77bff', -18), (0.16, -0.03, 0.07, 0.34, '#7c9cff', 20)]:
        rot = (0, math.radians(tilt), 0)
        cx, cz = x + math.sin(math.radians(tilt)) * h / 2, h / 2 * math.cos(math.radians(tilt))
        b.cyl(r, h, (cx, y, cz), c, verts=6, rot=rot, rough=0.08, coat=1.0, emit=0.25)
        tx, tz = x + math.sin(math.radians(tilt)) * (h + 0.07), (h + 0.07) * math.cos(math.radians(tilt))
        b.cyl(r, 0.14, (tx, y, tz), c, verts=6, r2=0.005, rot=rot, rough=0.08, coat=1.0, emit=0.25)
    lumpy(0.16, (0, 0.02, 0.02), '#6b737d', 30, scale=(1.6, 1.1, 0.5), amount=0.1)
    return 0.35, 1.05


def reeds():
    for (x, y, h) in [(-0.14, 0, 0.6), (0, 0.04, 0.78), (0.12, -0.02, 0.66), (0.22, 0.05, 0.5)]:
        b.cyl(0.012, h, (x, y, h / 2), '#4b8a3b', verts=8, rough=0.7)
        b.cyl(0.035, 0.16, (x, y, h - 0.06), '#7a4e24', verts=12, rough=0.8)
    for (x, ang) in [(-0.06, 30), (0.08, -35)]:
        b.ball(0.16, (x, -0.04, 0.2), LEAF, scale=(0.18, 0.06, 1.0), rot=(0, math.radians(ang), 0), rough=0.6)
    return 0.38, 1.05


def flowers():
    rnd = random.Random(5)
    for i, (x, y, c) in enumerate([(-0.2, 0.0, '#ff5a7a'), (0.0, -0.08, '#ffc414'), (0.2, 0.02, '#ffffff'), (-0.06, 0.14, '#a77bff'), (0.14, -0.2, '#ff8a3d')]):
        h = 0.24 + rnd.uniform(0, 0.12)
        b.cyl(0.01, h, (x, y, h / 2), '#3f8a35', verts=8, rough=0.7)
        for k in range(5):
            a = k * 2 * math.pi / 5
            b.ball(0.035, (x + 0.04 * math.cos(a), y + 0.04 * math.sin(a), h), c, scale=(1, 1, 0.5), rough=0.4)
        b.ball(0.025, (x, y, h + 0.01), '#ffb000', rough=0.4)
    lumpy(0.2, (0, 0, 0.0), LEAF_DARK, 40, scale=(1.6, 1.3, 0.25), amount=0.1)
    return 0.2, 0.95


def deadtree():
    brown = '#6e4a2a'
    b.tube([(0, 0, 0), (0.02, 0, 0.3), (-0.03, 0, 0.6), (0.0, 0, 0.82)], 0.045, brown, rough=0.9)
    b.tube([(-0.01, 0, 0.42), (-0.15, 0, 0.56), (-0.26, 0, 0.72)], 0.025, brown, rough=0.9)
    b.tube([(-0.02, 0, 0.6), (0.14, 0, 0.72), (0.24, 0, 0.9)], 0.022, brown, rough=0.9)
    b.tube([(0.14, 0, 0.72), (0.24, 0, 0.7)], 0.014, brown, rough=0.9)
    lumpy(0.12, (0, 0, 0.0), '#5c656e', 50, scale=(1.6, 1.3, 0.4), amount=0.1)
    return 0.45, 1.25


def castle():
    stone, dark = '#b9c0c8', '#8a9199'
    b.cyl(0.36, 0.9, (0, 0, 0.45), stone, verts=24, rough=0.75, bevel=0.02)
    b.cyl(0.42, 0.14, (0, 0, 0.94), dark, verts=24, rough=0.75, bevel=0.02)
    for i in range(10):
        a = i * 2 * math.pi / 10
        b.box((0.13, 0.11, 0.14), (0.38 * math.cos(a), 0.38 * math.sin(a), 1.08), stone, rot=(0, 0, a), bevel=0.015, rough=0.75)
    b.cyl(0.3, 0.5, (0, 0, 1.3), '#e8483f', verts=24, r2=0.01, rough=0.4, coat=0.5)
    # door and two windows on the front
    b.box((0.2, 0.06, 0.3), (0, -0.345, 0.16), '#5a3a1e', bevel=0.02, rough=0.7)
    b.ball(0.1, (0, -0.345, 0.31), '#5a3a1e', scale=(1, 0.3, 1), rough=0.7)
    for x in (-0.16, 0.16):
        b.box((0.07, 0.05, 0.12), (x, -0.33, 0.62), '#2b2f36', bevel=0.01, rough=0.5)
    # flag on a pole
    b.cyl(0.015, 0.5, (0, 0, 1.75), '#5c656e', rough=0.4, metal=0.6)
    b.box((0.26, 0.025, 0.16), (0.14, 0, 1.92), '#ffc414', rot=(0, 0, math.radians(-12)), bevel=0.008, rough=0.5)
    # stones at the foot
    rock(60, 0.45, (0.42, -0.2))
    rock(61, 0.3, (-0.44, -0.16))
    return 1.0, 2.3


def cloud():
    for i, (x, z, r) in enumerate([(-0.4, 0.0, 0.3), (-0.08, 0.12, 0.42), (0.3, 0.04, 0.34), (0.58, -0.04, 0.22), (0.05, -0.08, 0.3)]):
        b.ball(r, (x, 0, z), '#ffffff', scale=(1, 0.8, 0.8), rough=0.95)
    return 0.05, 2.0


GOLD, WOOD, WOOD_DARK = '#ffc414', '#a8662c', '#6e421b'


def half_cyl(r, length, loc, colour, **kw):
    """The top half of a log lying along x: a chest lid or a band on it."""
    o = b.cyl(r, length, loc, colour, verts=40, rot=(0, math.pi / 2, 0), **kw)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    # local x points down once the log is turned on its side: cut that half off (the ends stay
    # closed), then close the flat face
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_outer=True)
    filled = bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    for f in filled['faces']:
        f.smooth = False
    bm.to_mesh(o.data)
    bm.free()
    return o


def chest(opened=False, gold=False):
    """The chests at the end of each world's road. Star chest: wood, gold bands and a lock. Gold
    chest: gold with dark bands and a red gem. Open, they are full of coins (and gems)."""
    from mathutils import Matrix, Vector
    w, d, h = 0.72, 0.46, 0.36
    body, band, base = (GOLD, '#5a3a1e', '#8a5a12') if gold else (WOOD, GOLD, WOOD_DARK)
    body_kw = dict(rough=0.22, metal=0.9) if gold else dict(rough=0.7)
    band_kw = dict(rough=0.6) if gold else dict(rough=0.3, metal=0.8)
    b.box((w, d, h), (0, 0, h / 2), body, bevel=0.025, **body_kw)
    for x in (-0.24, 0.24):
        b.box((0.07, d + 0.02, h + 0.01), (x, 0, h / 2), band, bevel=0.01, **band_kw)
    b.box((w + 0.02, d + 0.02, 0.05), (0, 0, 0.03), base, bevel=0.01, rough=0.6, metal=0.5 if gold else 0.0)
    # the lid: half a log with bands
    lid = [
        half_cyl(d / 2, w, (0, 0, h), body, **body_kw),
        half_cyl(d / 2 + 0.012, 0.07, (-0.24, 0, h), band, **band_kw),
        half_cyl(d / 2 + 0.012, 0.07, (0.24, 0, h), band, **band_kw),
        # its inside face, just under the lid (hidden in the body while it is shut)
        b.box((w + 0.01, d + 0.01, 0.012), (0, 0, h - 0.008), WOOD_DARK, bevel=0.0, rough=0.8),
    ]
    if not opened and gold:
        # a big red gem set in the front, in a dark mount
        b.box((0.13, 0.04, 0.14), (0, -d / 2 - 0.015, h - 0.03), band, bevel=0.015, rough=0.6)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.06, location=(0, -d / 2 - 0.045, h - 0.03))
        o = bpy.context.object
        o.scale = (1, 0.55, 1)
        b.finish(o, '#e8433a', rough=0.05, coat=1.0, smooth=False)
    elif not opened:
        b.box((0.11, 0.05, 0.13), (0, -d / 2 - 0.02, h - 0.02), GOLD, bevel=0.015, rough=0.25, metal=0.85)
        b.ball(0.022, (0, -d / 2 - 0.05, h - 0.03), '#3a2a10', rough=0.5)
    else:
        # tip the lid back on its hinge at the top of the back
        hinge = Vector((0, d / 2, h))
        turn = Matrix.Translation(hinge) @ Matrix.Rotation(math.radians(-105), 4, 'X') @ Matrix.Translation(-hinge)
        for o in lid:
            o.matrix_world = turn @ o.matrix_world
        # a heap of coins and a few gems inside, catching the light
        rnd = random.Random(7)
        for i in range(26):
            x, y = rnd.uniform(-0.28, 0.28), rnd.uniform(-0.16, 0.14)
            z = h + 0.01 + 0.07 * (1 - (x / 0.34) ** 2) * (1 - (y / 0.2) ** 2) + rnd.uniform(0, 0.02)
            b.cyl(0.055, 0.018, (x, y, z), GOLD, verts=24, rot=(rnd.uniform(-0.5, 0.5), rnd.uniform(-0.5, 0.5), 0), rough=0.25, metal=0.9)
        gems = [(-0.12, -0.05, '#e8433a'), (0.14, -0.02, '#3aa0e8'), (0.02, 0.06, '#3ce07a')]
        if gold:
            gems += [(-0.2, 0.04, '#a46bf0'), (0.22, 0.06, '#e8433a'), (0.06, -0.1, '#3aa0e8'), (-0.04, 0.0, '#ffc414')]
        for (x, y, c) in gems:
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.05, location=(x, y, h + 0.1))
            b.finish(bpy.context.object, c, rough=0.1, coat=1.0, smooth=False)
        b.box((w - 0.04, d - 0.04, 0.02), (0, 0, h - 0.01), '#4a2c10', bevel=0.0, rough=0.9)
    return 0.32, 1.35


def chest_open():
    return chest(opened=True)


def chest_gold():
    return chest(gold=True)


def chest_gold_open():
    return chest(opened=True, gold=True)


PROPS = {
    'tree': tree, 'bush': bush, 'pine': pine, 'palm': palm, 'cactus': cactus, 'rock': rock, 'rocks': rocks,
    'crystal': crystal, 'reeds': reeds, 'flowers': flowers, 'deadtree': deadtree, 'castle': castle, 'cloud': cloud,
    'chest': chest, 'chest-open': chest_open, 'chest-gold': chest_gold, 'chest-gold-open': chest_gold_open,
}


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    names = [a for a in argv if a in PROPS] or list(PROPS)
    for name in names:
        b.clear()
        size = 384 if name in ('castle', 'cloud') else 288
        # sun higher than for the landmarks, so each shadow stays inside its picture
        b.scene(size, samples=96, shadow_z=None if name == 'cloud' else 0.0, sun_rot=(24, -14, -35))
        look, ortho = PROPS[name]()
        b.camera((0, 0, look), ortho_scale=ortho, elev_deg=30 if name != 'cloud' else 12, azim_deg=-18)
        b.render(os.path.join(OUT, f'prop-{name}.png'))


main()
