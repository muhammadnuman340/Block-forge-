"""
Block Forge: 3D landmarks for the Campaign map, one small diorama per land.

Run headless (renders public/3d/landmark-<land>.png, then scripts/blender/to-webp.py makes .webp):
    blender -b -P scripts/blender/landmarks.py -- [land ...]
Or open Blender, go to Scripting, open this file and press Run Script. With no lands given it
builds and renders all seven; in the Blender window the last scene stays open to look at.

Everything is built from simple shapes (cylinders, cones, spheres, boxes) with soft bevels, lit
by one sun and a bright sky, on a transparent background with a soft shadow.
"""
import bpy
import bmesh
import math
import os
import random
import sys

LANDS = ['grass', 'water', 'rock', 'snow', 'sand', 'fire', 'sky']
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'public', '3d'))
SIZE = 384  # pixels; shown at 112 css px, so sharp up to 3x screens


def srgb(hex_colour, alpha=1.0):
    """'#rrggbb' to Blender's linear RGBA."""
    h = hex_colour.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, alpha)


_mats = {}


def mat(hex_colour, rough=0.55, emit=0.0, metal=0.0):
    key = (hex_colour, rough, emit, metal)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(f'm{hex_colour}{emit}')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(hex_colour)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = srgb(hex_colour)
        b.inputs['Emission Strength'].default_value = emit
    _mats[key] = m
    return m


def finish(obj, colour, bevel=0.0, smooth=True, **kw):
    obj.data.materials.append(mat(colour, **kw))
    if bevel:
        mod = obj.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
        mod.limit_method = 'ANGLE'
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
        if bevel and hasattr(obj.data, 'use_auto_smooth'):
            obj.data.use_auto_smooth = True
    return obj


def cyl(r, depth, loc, colour, verts=40, r2=None, bevel=0.02, **kw):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=depth, location=loc)
    return finish(bpy.context.object, colour, bevel=bevel, **kw)


def cone(r, depth, loc, colour, verts=32, rot=(0, 0, 0), **kw):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=0, depth=depth, location=loc, rotation=rot)
    return finish(bpy.context.object, colour, **kw)


def ball(r, loc, colour, scale=(1, 1, 1), **kw):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=r, location=loc)
    o = bpy.context.object
    o.scale = scale
    return finish(o, colour, **kw)


def box(size, loc, colour, rot=(0, 0, 0), bevel=0.03, **kw):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    return finish(o, colour, bevel=bevel, smooth=False, **kw)


def rough_cone(r, depth, loc, colour, seed, verts=9, jitter=0.12, **kw):
    """A rocky peak: a low-poly cone with its points nudged."""
    o = cone(r, depth, loc, colour, verts=verts, smooth=False, **kw)
    rnd = random.Random(seed)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for v in bm.verts:
        if v.co.z < depth / 2 - 0.01:
            v.co.x += rnd.uniform(-jitter, jitter) * r
            v.co.y += rnd.uniform(-jitter, jitter) * r
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges], cuts=1, use_grid_fill=True)
    for v in bm.verts:
        if 0.05 < v.co.z + depth / 2 < depth - 0.05:
            v.co.x += rnd.uniform(-jitter, jitter) * r * 0.5
            v.co.y += rnd.uniform(-jitter, jitter) * r * 0.5
            v.co.z += rnd.uniform(-jitter, jitter) * depth * 0.3
    bm.to_mesh(o.data)
    bm.free()
    return o


def prism(length, half_width, height, loc):
    """A roof: triangle cross-section (y, z), stretched along x; loc is the middle of its base."""
    me = bpy.data.meshes.new('roof')
    hx = length / 2
    vs = [(-hx, -half_width, 0), (-hx, half_width, 0), (-hx, 0, height), (hx, -half_width, 0), (hx, half_width, 0), (hx, 0, height)]
    fs = [(0, 2, 1), (3, 4, 5), (0, 3, 5, 2), (1, 2, 5, 4), (0, 1, 4, 3)]
    me.from_pydata(vs, [], fs)
    me.update()
    o = bpy.data.objects.new('roof', me)
    bpy.context.collection.objects.link(o)
    o.location = loc
    return o


def base(top, rim):
    """The round tile each landmark stands on."""
    cyl(1.0, 0.22, (0, 0, -0.11), rim, bevel=0.05)
    cyl(0.96, 0.06, (0, 0, 0.02), top, bevel=0.03)


def tree(x, y, s=1.0, leaf='#4caf50', dark='#3d8c41'):
    cyl(0.05 * s, 0.35 * s, (x, y, 0.2 * s), '#8a5a32', verts=12, bevel=0)
    ball(0.22 * s, (x, y, 0.5 * s), dark)
    ball(0.17 * s, (x - 0.06 * s, y - 0.06 * s, 0.58 * s), leaf)


def pine(x, y, s=1.0, snow=False):
    cyl(0.04 * s, 0.2 * s, (x, y, 0.1 * s), '#7a4e2c', verts=10, bevel=0)
    for i, (r, z) in enumerate([(0.24, 0.32), (0.19, 0.5), (0.13, 0.66)]):
        cone(r * s, 0.26 * s, (x, y, z * s), '#2f7d4a', verts=16)
        if snow:
            cone(r * s * 0.55, 0.12 * s, (x, y, (z + 0.08) * s), '#ffffff', verts=16)


def grass():
    base('#7cc96b', '#4f9a48')
    box((0.72, 0.56, 0.48), (-0.05, 0.05, 0.29), '#f3d9a4')
    # roof: a long prism
    # roof: a gable prism lying along x, ridge in the middle
    roof = prism(length=0.86, half_width=0.4, height=0.36, loc=(-0.05, 0.05, 0.53))
    finish(roof, '#e8584a', bevel=0.02, smooth=False)
    box((0.1, 0.1, 0.3), (0.18, 0.2, 0.85), '#9aa3ad')
    box((0.16, 0.03, 0.28), (-0.05, -0.235, 0.19), '#8a5a32', bevel=0.01)
    for wx in (-0.28, 0.2):
        box((0.14, 0.03, 0.14), (wx, -0.235, 0.33), '#7cc4f2', bevel=0.01)
    tree(0.58, -0.25, 1.0)
    tree(-0.62, 0.4, 0.8)
    for i, fx in enumerate((-0.6, -0.48, -0.36)):
        box((0.03, 0.03, 0.16), (fx, -0.52, 0.12), '#b07a45', bevel=0.005)
    box((0.3, 0.02, 0.03), (-0.48, -0.52, 0.16), '#b07a45', bevel=0.005)
    for (fx, fy, c) in [(0.25, -0.6, '#ff6b8a'), (0.35, -0.55, '#ffd23f'), (-0.2, -0.65, '#ffffff'), (0.7, 0.3, '#ff6b8a')]:
        ball(0.04, (fx, fy, 0.08), c)


def water():
    cyl(1.0, 0.22, (0, 0, -0.11), '#3d8fc4', bevel=0.05)
    cyl(0.96, 0.06, (0, 0, 0.02), '#6cc3e8', bevel=0.03, rough=0.15)
    cyl(0.48, 0.12, (0.05, 0.05, 0.07), '#f0d9a0', bevel=0.04, r2=0.42)
    for (rx, ry, r) in [(-0.2, -0.25, 0.14), (0.3, -0.15, 0.11), (0.25, 0.3, 0.13)]:
        ball(r, (rx, ry, 0.12), '#8d949c', scale=(1, 1, 0.7))
    stripes = ['#f7f4ee', '#e04b3f', '#f7f4ee', '#e04b3f', '#f7f4ee']
    z, r = 0.13, 0.2
    for c in stripes:
        cyl(r, 0.2, (0.05, 0.05, z + 0.1), c, r2=r - 0.025, bevel=0.0)
        z += 0.2
        r -= 0.025
    cyl(0.16, 0.05, (0.05, 0.05, z + 0.02), '#3b3f46', bevel=0.01)
    cyl(0.12, 0.16, (0.05, 0.05, z + 0.12), '#ffd23f', emit=3.0, bevel=0.0)
    cone(0.17, 0.18, (0.05, 0.05, z + 0.29), '#b8322a', verts=24)
    ball(0.035, (0.05, 0.05, z + 0.4), '#3b3f46')
    # a little boat
    box((0.26, 0.11, 0.06), (-0.5, 0.45, 0.07), '#b07a45', bevel=0.03)
    cyl(0.012, 0.22, (-0.5, 0.45, 0.2), '#7a4e2c', verts=8, bevel=0)
    bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=0.1, depth=0.01, location=(-0.46, 0.45, 0.22), rotation=(math.pi / 2, 0, 0))
    finish(bpy.context.object, '#ffffff', smooth=False)


def mountains(snow):
    if snow:
        base('#eef4fa', '#b9c7d6')
    else:
        base('#c4ad8e', '#8f7a60')
    rock_a, rock_b = ('#9aa6b4', '#7f8a98') if snow else ('#9a8f84', '#7d736a')
    rough_cone(0.62, 1.25, (0.12, 0.12, 0.63), rock_a, seed=3)
    rough_cone(0.45, 0.85, (-0.42, -0.08, 0.43), rock_b, seed=7)
    rough_cone(0.32, 0.55, (0.5, -0.38, 0.28), rock_b, seed=11)
    if snow:
        cone(0.27, 0.42, (0.12, 0.12, 1.07), '#ffffff', verts=9, smooth=False)
        cone(0.19, 0.3, (-0.42, -0.08, 0.72), '#ffffff', verts=9, smooth=False)
        pine(-0.6, -0.5, 0.75, snow=True)
        pine(0.65, 0.35, 0.65, snow=True)
        pine(-0.15, -0.65, 0.55, snow=True)
    else:
        for (x, y, r) in [(-0.55, -0.55, 0.1), (0.7, 0.2, 0.08), (-0.1, -0.7, 0.07)]:
            ball(r, (x, y, 0.07), '#8d949c', scale=(1.2, 1, 0.8))
        for (x, y, c) in [(-0.7, 0.3, '#9b7bff'), (0.35, -0.65, '#5aa9ff')]:
            cone(0.06, 0.24, (x, y, 0.15), c, verts=6, smooth=False, rough=0.2)


def sand():
    base('#f2d49a', '#d4ad66')
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.78, radius2=0, depth=0.95, location=(-0.05, 0.1, 0.5), rotation=(0, 0, math.pi / 4))
    finish(bpy.context.object, '#e7b968', smooth=False, rough=0.8)
    box((0.14, 0.05, 0.2), (-0.05, -0.43, 0.1), '#8a5a32', bevel=0.01, rot=(0, 0, 0))
    # palm
    for i in range(5):
        cyl(0.05 - i * 0.005, 0.16, (0.6 + i * 0.03, -0.3 + i * 0.01, 0.08 + i * 0.15), '#b07a45', verts=10, bevel=0)
    top = (0.72, -0.26, 0.82)
    for k in range(6):
        a = k / 6 * math.tau
        ball(0.2, (top[0] + 0.17 * math.cos(a), top[1] + 0.17 * math.sin(a), top[2] - 0.03), '#4caf50' if k % 2 else '#3d8c41', scale=(1.3, 0.45, 0.18)).rotation_euler = (0, math.radians(18), a)
    ball(0.05, (top[0], top[1] - 0.03, top[2] - 0.06), '#7a4e2c')
    # cactus
    cyl(0.06, 0.34, (-0.65, -0.35, 0.17), '#3f9e55', verts=16, bevel=0.0)
    cyl(0.035, 0.14, (-0.74, -0.35, 0.24), '#3f9e55', verts=12, bevel=0.0)
    ball(0.06, (-0.65, -0.35, 0.34), '#3f9e55')


def fire():
    base('#5c4a43', '#3e302b')
    cyl(0.85, 0.95, (0, 0.05, 0.48), '#5c5552', r2=0.22, verts=24, bevel=0.0, smooth=False)
    o = bpy.context.object
    rnd = random.Random(5)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 0.1], cuts=2)
    for v in bm.verts:
        if -0.45 < v.co.z < 0.45:
            v.co.x *= 1 + rnd.uniform(-0.06, 0.06)
            v.co.y *= 1 + rnd.uniform(-0.06, 0.06)
    bm.to_mesh(o.data)
    bm.free()
    cyl(0.2, 0.04, (0, 0.05, 0.95), '#ff6a1f', emit=4.0, bevel=0.0)
    # lava running down the front of the cone, lying on its slope
    for (a, l) in [(-0.5, 0.42), (0.35, 0.34), (-1.3, 0.28)]:
        top_r, low_r = 0.2, 0.2 + (0.85 - 0.22) * l / 0.95
        p0 = (top_r * math.sin(a), 0.05 - top_r * math.cos(a), 0.95)
        p1 = (low_r * math.sin(a), 0.05 - low_r * math.cos(a), 0.95 - l)
        mid = tuple((p0[i] + p1[i]) / 2 for i in range(3))
        length = math.dist(p0, p1)
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.04, depth=length, location=mid)
        st = bpy.context.object
        d = [p0[i] - p1[i] for i in range(3)]
        st.rotation_euler = (0, math.acos(d[2] / length), math.atan2(d[1], d[0]))
        st.scale = (1, 1, 1)
        finish(st, '#ff8a2a', emit=3.0)
    for (x, y, z, r) in [(0.0, 0.05, 1.12, 0.12), (0.08, 0.1, 1.3, 0.1), (-0.05, 0.12, 1.45, 0.08)]:
        ball(r, (x, y, z), '#c9c4c0', rough=0.9)
    for (x, y) in [(-0.7, -0.4), (0.68, -0.38)]:
        cyl(0.13, 0.03, (x, y, 0.05), '#ff6a1f', emit=2.5, bevel=0.0)


def sky():
    rough_cone(0.7, 0.75, (0, 0, -0.2), '#8f8a86', seed=13, verts=12, rot=(math.pi, 0, 0))
    cyl(0.74, 0.12, (0, 0, 0.2), '#7a5a3a', bevel=0.04)
    cyl(0.74, 0.06, (0, 0, 0.27), '#7cc96b', bevel=0.03)
    for (x, y, h, r, c) in [(0.0, 0.05, 0.7, 0.13, '#5aa9ff'), (0.2, -0.1, 0.45, 0.09, '#9b7bff'), (-0.18, -0.15, 0.38, 0.08, '#9b7bff')]:
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=r, depth=h, location=(x, y, 0.3 + h / 2))
        finish(bpy.context.object, c, smooth=False, rough=0.15, emit=0.4)
    tree(-0.45, 0.3, 0.7)
    for (x, y, z, s) in [(-0.75, -0.55, 0.0, 1.0), (0.75, 0.5, 0.45, 0.8)]:
        for dx, r in [(-0.12, 0.1), (0.0, 0.14), (0.13, 0.1)]:
            ball(r * s, (x + dx * s, y, z), '#ffffff', rough=0.9)
    ball(0.13, (0.62, -0.4, 1.0), '#ffd23f', emit=1.5)


BUILD = {'grass': grass, 'water': water, 'rock': lambda: mountains(False), 'snow': lambda: mountains(True), 'sand': sand, 'fire': fire, 'sky': sky}


def setup_scene(land):
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    # This Blender may have no denoiser: render at 1.5x with more samples, to-webp.py scales it down
    sc.cycles.samples = 128
    sc.cycles.use_denoising = False
    sc.render.resolution_x = SIZE * 3 // 2
    sc.render.resolution_y = SIZE * 3 // 2
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    # sky light
    w = sc.world or bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = srgb('#e9f1ff')
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
    # sun from the top left, like the 2D art
    bpy.ops.object.light_add(type='SUN', location=(0, 0, 5))
    sun = bpy.context.object
    sun.data.energy = 3.2
    sun.data.angle = math.radians(12)
    sun.rotation_euler = (math.radians(40), math.radians(-25), math.radians(-35))
    # soft shadow on the transparent background
    if land != 'sky':  # the floating island casts no shadow on the map
        bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, -0.221))
        bpy.context.object.is_shadow_catcher = True
    # camera: three-quarter view from the front
    bpy.ops.object.camera_add()
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 2.55
    elev, azim, dist = math.radians(30), math.radians(-18), 12
    target = (0, 0, 0.42 if land != 'sky' else 0.2)
    cam.location = (target[0] + dist * math.cos(elev) * math.sin(azim), target[1] - dist * math.cos(elev) * math.cos(azim), target[2] + dist * math.sin(elev))
    bpy.ops.object.empty_add(location=target)
    aim = bpy.context.object
    track = cam.constraints.new('TRACK_TO')
    track.target = aim
    track.track_axis = 'TRACK_NEGATIVE_Z'
    track.up_axis = 'UP_Y'
    sc.camera = cam


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    lands = [a for a in argv if a in LANDS] or LANDS
    os.makedirs(OUT, exist_ok=True)
    for land in lands:
        setup_scene(land)
        BUILD[land]()
        bpy.context.scene.render.filepath = os.path.join(OUT, f'landmark-{land}.png')
        if bpy.app.background:
            bpy.ops.render.render(write_still=True)
            print('rendered', land)


main()
