"""Shared helpers for Block Forge's Blender scripts (obstacles, trophy, logo): materials from hex
colours, rounded shapes, a sun-lit scene with a transparent background and a soft shadow."""
import bpy
import math
import os


def srgb(hex_colour, alpha=1.0):
    """'#rrggbb' to Blender's linear RGBA."""
    h = hex_colour.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, alpha)


_mats = {}


def mat(hex_colour, rough=0.55, emit=0.0, metal=0.0, coat=0.0):
    key = (hex_colour, rough, emit, metal, coat)
    if key in _mats and _mats[key].name in bpy.data.materials:
        return _mats[key]
    m = bpy.data.materials.new(f'm{hex_colour}')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(hex_colour)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if coat:
        b.inputs['Coat Weight'].default_value = coat
    if emit:
        b.inputs['Emission Color'].default_value = srgb(hex_colour)
        b.inputs['Emission Strength'].default_value = emit
    _mats[key] = m
    return m


def finish(obj, colour, bevel=0.0, smooth=True, segments=3, **kw):
    obj.data.materials.append(mat(colour, **kw))
    if bevel:
        mod = obj.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = segments
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def box(size, loc, colour, rot=(0, 0, 0), bevel=0.03, **kw):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    return finish(o, colour, bevel=bevel, smooth=bool(bevel), **kw)


def ball(r, loc, colour, scale=(1, 1, 1), rot=(0, 0, 0), **kw):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=r, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = scale
    return finish(o, colour, **kw)


def cyl(r, depth, loc, colour, verts=40, r2=None, rot=(0, 0, 0), bevel=0.0, **kw):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=depth, location=loc, rotation=rot)
    return finish(bpy.context.object, colour, bevel=bevel, **kw)


def tube(points, radius, colour, **kw):
    """A smooth rope or stem through 3D points."""
    cu = bpy.data.curves.new('tube', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = radius
    cu.bevel_resolution = 6
    cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(points) - 1)
    for bp, p in zip(sp.bezier_points, points):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('tube', cu)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(mat(colour, **kw))
    return o


def clear():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)


def scene(size, samples=128, shadow_z=0.0, sun_energy=3.2, sun_rot=(40, -25, -35), sun_angle=12):
    """Cycles on the CPU, transparent background, sky light, a sun from the top left, and a
    shadow catcher at shadow_z (None for no shadow)."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False
    sc.render.resolution_x = size
    sc.render.resolution_y = size
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    w = sc.world or bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = srgb('#e9f1ff')
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
    bpy.ops.object.light_add(type='SUN', location=(0, 0, 5))
    sun = bpy.context.object
    sun.data.energy = sun_energy
    sun.data.angle = math.radians(sun_angle)
    sun.rotation_euler = tuple(math.radians(a) for a in sun_rot)
    if shadow_z is not None:
        bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, shadow_z))
        bpy.context.object.is_shadow_catcher = True


def camera(target, ortho_scale, elev_deg=30, azim_deg=-18, dist=12):
    bpy.ops.object.camera_add()
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = ortho_scale
    elev, azim = math.radians(elev_deg), math.radians(azim_deg)
    cam.location = (target[0] + dist * math.cos(elev) * math.sin(azim), target[1] - dist * math.cos(elev) * math.cos(azim), target[2] + dist * math.sin(elev))
    bpy.ops.object.empty_add(location=target)
    aim = bpy.context.object
    t = cam.constraints.new('TRACK_TO')
    t.target = aim
    t.track_axis = 'TRACK_NEGATIVE_Z'
    t.up_axis = 'UP_Y'
    bpy.context.scene.camera = cam
    return cam


def where_on_picture(point):
    """Where a 3D point lands on the picture, as 0-100 from the top left (to line up overlays)."""
    from bpy_extras.object_utils import world_to_camera_view
    from mathutils import Vector
    bpy.context.view_layer.update()
    v = world_to_camera_view(bpy.context.scene, bpy.context.scene.camera, Vector(point))
    return round(v.x * 100, 1), round((1 - v.y) * 100, 1)


def render(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.context.scene.render.filepath = path
    if bpy.app.background:
        bpy.ops.render.render(write_still=True)
        print('rendered', os.path.basename(path))
