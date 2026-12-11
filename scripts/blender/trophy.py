"""
Block Forge: the 3D trophy and stars for win screens.

    blender -b -P scripts/blender/trophy.py -- [trophy star star-empty]
    python3 scripts/blender/to-webp.py
Renders public/3d/trophy.png, star.png (a gold star) and star-empty.png (a stone-grey star for
stars not earned yet).
"""
import bpy
import bmesh
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bf3d as b  # noqa: E402

OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', '3d'))
GOLD = '#f2b632'


def lathe(profile, colour, steps=64, **kw):
    """Spin a (radius, height) outline around the up axis into a smooth solid."""
    me = bpy.data.meshes.new('lathe')
    bm = bmesh.new()
    verts = [bm.verts.new((r, 0, z)) for r, z in profile]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]
    bmesh.ops.spin(bm, geom=verts + edges, cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=steps, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('lathe', me)
    bpy.context.collection.objects.link(o)
    sub = o.modifiers.new('smooth', 'SUBSURF')
    sub.levels = 2
    sub.render_levels = 2
    return b.finish(o, colour, **kw)


def star_mesh(outer=0.5, inner=0.23, depth=0.08, bulge=0.12, name='star'):
    """A faceted five-point star lying in the x-z plane, facing the camera (-y)."""
    me = bpy.data.meshes.new(name)
    rim = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5
        r = outer if i % 2 == 0 else inner
        rim.append((r * math.cos(a), r * math.sin(a)))
    vs, fs = [], []
    for (x, z) in rim:
        vs.append((x, -depth, z))
    for (x, z) in rim:
        vs.append((x, depth, z))
    front_c = len(vs)
    vs.append((0, -depth - bulge, 0))
    back_c = len(vs)
    vs.append((0, depth + bulge * 0.5, 0))
    n = len(rim)
    for i in range(n):
        j = (i + 1) % n
        fs.append((i, j, front_c))
        fs.append((n + j, n + i, back_c))
        fs.append((i, n + i, n + j, j))
    me.from_pydata(vs, [], fs)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    bev = o.modifiers.new('bevel', 'BEVEL')
    bev.width = 0.012
    bev.segments = 2
    return o


def trophy():
    gold = dict(metal=1.0, rough=0.22)
    # base: a dark block with a gold plate, then a gold step
    b.box((0.56, 0.4, 0.22), (0, 0, 0.11), '#3a2d28', bevel=0.03, rough=0.45)
    b.box((0.3, 0.02, 0.1), (0, -0.205, 0.11), GOLD, bevel=0.008, **gold)
    b.cyl(0.2, 0.06, (0, 0, 0.25), GOLD, bevel=0.015, **gold)
    # stem with a knob
    b.cyl(0.05, 0.28, (0, 0, 0.42), GOLD, **gold)
    b.ball(0.075, (0, 0, 0.42), GOLD, **gold)
    b.cyl(0.1, 0.04, (0, 0, 0.56), GOLD, bevel=0.012, **gold)
    # the cup: an outer wall that turns at the rim into a short inner wall
    cup = lathe([(0.0, 0.56), (0.08, 0.57), (0.2, 0.64), (0.29, 0.77), (0.33, 0.93), (0.35, 1.08), (0.36, 1.12), (0.33, 1.12), (0.31, 1.02), (0.0, 0.96)], GOLD, **gold)
    # handles
    for side in (-1, 1):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.13, minor_radius=0.028, location=(side * 0.34, 0, 0.9), rotation=(math.pi / 2, 0, 0))
        b.finish(bpy.context.object, GOLD, **gold)
    # a star on the front
    s = star_mesh(0.11, 0.05, 0.015, 0.03, 'emblem')
    s.location = (0, -0.31, 0.86)
    s.rotation_euler = (math.radians(-12), 0, 0)
    b.finish(s, '#fff1b8', smooth=False, rough=0.3, emit=0.2)
    # a little sparkle of light
    bpy.ops.object.light_add(type='POINT', location=(-0.6, -0.9, 1.4))
    bpy.context.object.data.energy = 60
    bpy.context.object.data.use_shadow = False
    return 0.6


def star(filled=True):
    s = star_mesh()
    s.location = (0, 0, 0.5)
    if filled:
        b.finish(s, GOLD, smooth=False, metal=1.0, rough=0.25)
    else:
        b.finish(s, '#7d848e', smooth=False, rough=0.6)
    bpy.ops.object.light_add(type='POINT', location=(-0.5, -1.0, 1.1))
    bpy.context.object.data.energy = 40
    bpy.context.object.data.use_shadow = False
    return 0.5


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    names = [a for a in argv if a in ('trophy', 'star', 'star-empty')] or ['trophy', 'star', 'star-empty']
    for name in names:
        b.clear()
        if name == 'trophy':
            b.scene(480, shadow_z=None)  # floats above the title: no ground shadow
            look = trophy()
            b.camera((0, 0, look), ortho_scale=1.5, elev_deg=14, azim_deg=-14)
        else:
            b.scene(216, shadow_z=None)
            look = star(name == 'star')
            b.camera((0, 0, look), ortho_scale=1.12, elev_deg=8, azim_deg=-12)
        b.render(os.path.join(OUT, f'{name}.png'))


main()
