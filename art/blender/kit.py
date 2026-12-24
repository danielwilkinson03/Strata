"""Shapes, bodies, movement, baking and export. Read art/README.md before making a model.

Everything faces -Y with its feet on z = 0. People and machines are in metres. Scenery is in tile units,
where a hexagon measures 10 from its middle to a corner.
"""
import math
import os
import random
import sys

import bpy  # First, because it brings the other Blender modules with it.
import addon_utils
import bmesh
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils import noise as mnoise

import materials as M
from slim import slim

V = Vector
FPS = 30


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    addon_utils.enable("cycles")
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.render.fps = FPS
    M.reset()
    _parts.clear()


# ---- Shapes ----

_parts = []


def _finish(bm, mat, bones, smooth, bevel=0.0, segments=1, subdivide=0):
    mesh = bpy.data.meshes.new("part")
    # Moving a shape leaves its old normals behind, and the next line judges by them.
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new("part", mesh)
    bpy.context.scene.collection.objects.link(o)
    mesh.materials.append(mat)
    for p in mesh.polygons:
        p.use_smooth = smooth
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method, b.angle_limit = bevel, segments, "ANGLE", math.radians(40)
    if subdivide:
        s = o.modifiers.new("subdivide", "SUBSURF")
        s.levels = s.render_levels = subdivide
    o["bones"] = ",".join([bones] if isinstance(bones, str) else (bones or []))
    _parts.append(o)
    return o


def loft(rings, mat, bones=None, sides=12, caps=True, smooth=True, power=2.0):
    """A skin over rings. Each ring is (centre, half width, half depth) or adds a (normal) direction to face.

    power 2 gives round rings and higher gives boxier ones.
    """
    bm = bmesh.new()
    loops = []
    centres = [V(r[0]) for r in rings]
    # Each ring turns on from the last one, so that the skin between them never twists.
    facing, q = V((0, 0, 1)), Quaternion()
    for i, r in enumerate(rings):
        if len(r) > 3:
            up = V(r[3]).normalized()
        else:
            up = (centres[min(i + 1, len(rings) - 1)] - centres[max(i - 1, 0)]).normalized()
        turn = Quaternion((1, 0, 0), math.pi) if facing.dot(up) < -0.9999 else facing.rotation_difference(up)
        q, facing = turn @ q, up
        loop = []
        for k in range(sides):
            a = 2 * math.pi * (k + 0.5) / sides
            c, s = math.cos(a), math.sin(a)
            c = math.copysign(abs(c) ** (2 / power), c)
            s = math.copysign(abs(s) ** (2 / power), s)
            loop.append(bm.verts.new(centres[i] + q @ V((c * r[1], s * r[2], 0))))
        loops.append(loop)
    for a, b in zip(loops, loops[1:]):
        for k in range(sides):
            bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    if caps:
        for loop in (loops[0], loops[-1]):
            if len({tuple(round(x, 5) for x in v.co) for v in loop}) > 2:
                bm.faces.new(loop)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    return _finish(bm, mat, bones, smooth)


def tube(points, radii, mat, bones=None, sides=8, caps=True):
    """A limb, pole or rope along some points. radii is one number or one for each point."""
    if not hasattr(radii, "__len__"):
        radii = [radii] * len(points)
    return loft([(p, r, r) for p, r in zip(points, radii)], mat, bones, sides, caps)


def lathe(profile, mat, bones=None, sides=20, at=(0, 0, 0), axis=(0, 0, 1), smooth=True):
    """Spins (radius, height) points round an axis: bowls, helmets, wheels, towers, domes."""
    bm = bmesh.new()
    q = V((0, 0, 1)).rotation_difference(V(axis).normalized())
    rows = []
    for r, h in profile:
        if r < 1e-5:
            rows.append([bm.verts.new(V(at) + q @ V((0, 0, h)))])
        else:
            rows.append(
                [
                    bm.verts.new(V(at) + q @ V((r * math.cos(2 * math.pi * k / sides), r * math.sin(2 * math.pi * k / sides), h)))
                    for k in range(sides)
                ]
            )
    for a, b in zip(rows, rows[1:]):
        for k in range(sides):
            j = (k + 1) % sides
            face = [a[k % len(a)], a[j % len(a)], b[j % len(b)], b[k % len(b)]]
            face = list(dict.fromkeys(face))
            if len(face) > 2:
                bm.faces.new(face)
    o = _finish(bm, mat, bones, smooth)
    if smooth:
        sharpen(o, 50)
    return o


def box(size, at, mat, bones=None, bevel=0.02, turn=(0, 0, 0), taper=1.0, segments=1):
    """A block with softened edges. taper shrinks the top."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        k = taper if v.co.z > 0 else 1.0
        v.co = V((v.co.x * size[0] * k, v.co.y * size[1] * k, v.co.z * size[2]))
    bm.transform(Matrix.Translation(V(at)) @ euler(turn).to_matrix().to_4x4())
    return _finish(bm, mat, bones, False, bevel, segments)


def ball(radius, at, mat, bones=None, detail=2, turn=(0, 0, 0)):
    """An egg. radius is one number or three."""
    r = radius if hasattr(radius, "__len__") else (radius,) * 3
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1.0)
    bm.transform(Matrix.Translation(V(at)) @ euler(turn).to_matrix().to_4x4() @ Matrix.Diagonal((*r, 1)))
    return _finish(bm, mat, bones, True)


def plate(outline, thick, mat, bones=None, at=(0, 0, 0), across=(1, 0, 0), up=(0, 0, 1), bevel=0.008, bulge=0.0):
    """A flat shape cut from a sheet: blades, shields, flags, wings, gables. Points are (across, up)."""
    x, y = V(across).normalized(), V(up).normalized()
    n = x.cross(y).normalized()
    size = max(math.hypot(*p) for p in outline) or 1
    bm = bmesh.new()
    sheets = []
    for side in (-0.5, 0.5):
        loop = [bm.verts.new(V(at) + x * a + y * b + n * side * thick) for a, b in outline]
        middle = V((sum(a for a, _ in outline) / len(outline), sum(b for _, b in outline) / len(outline)))
        sheets.append((loop, middle, side))
    k = len(outline)
    a, b = sheets[0][0], sheets[1][0]
    for i in range(k):
        bm.faces.new((a[i], a[(i + 1) % k], b[(i + 1) % k], b[i]))
    for loop, middle, side in sheets:
        if bulge:
            c = bm.verts.new(V(at) + x * middle.x + y * middle.y + n * (side * thick + bulge))
            for i in range(k):
                bm.faces.new((loop[i], loop[(i + 1) % k], c))
        else:
            bm.faces.new(loop)
    return _finish(bm, mat, bones, False, bevel)


def blob(radius, at, mat, bones=None, detail=3, rough=0.25, scale=1.5, seed=0, flat=0.0):
    """A lumpy natural shape: rocks, bushes, tree tops. flat cuts off that share of the bottom."""
    r = radius if hasattr(radius, "__len__") else (radius,) * 3
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1.0)
    for v in bm.verts:
        n = mnoise.fractal(v.co * scale + V((seed * 7.3, seed * 3.1, seed)), 1.0, 2.0, 4)
        v.co *= 1 + n * rough
        if flat and v.co.z < -1 + flat * 2:
            v.co.z = -1 + flat * 2
        v.co = V((v.co.x * r[0], v.co.y * r[1], v.co.z * r[2])) + V(at)
    return _finish(bm, mat, bones, True)


def custom(verts, faces, mat, bones=None, smooth=False, bevel=0.0, facing=None):
    """Any other shape, from its corners and faces. An open sheet needs facing, the way it is seen from,
    because the map does not draw the back of a sheet."""
    bm = bmesh.new()
    vs = [bm.verts.new(V(v)) for v in verts]
    for f in faces:
        bm.faces.new([vs[i] for i in f])
    o = _finish(bm, mat, bones, smooth, bevel)
    if facing:
        for p in o.data.polygons:
            if p.normal.dot(V(facing)) < 0:
                p.flip()
        o.data.update()
    return o


def euler(degrees):
    x, y, z = (math.radians(d) for d in degrees)
    return Quaternion((0, 0, 1), z) @ Quaternion((0, 1, 0), y) @ Quaternion((1, 0, 0), x)


def sharpen(o, angle):
    """Keeps edges sharper than this many degrees crisp on a smooth shape."""
    o.data.set_sharp_from_angle(angle=math.radians(angle))


def moved(parts, at=(0, 0, 0), turn=0.0, scale=1.0):
    """Moves shapes that are already made. turn is in degrees round the upright axis."""
    m = Matrix.Translation(V(at)) @ Matrix.Rotation(math.radians(turn), 4, "Z") @ Matrix.Scale(scale, 4)
    for o in parts:
        o.data.transform(m)
        for mod in o.modifiers:
            if mod.type == "BEVEL":
                mod.width *= scale
    return parts


class group:
    """Collects the shapes made inside a `with`, to move them together with `moved`."""

    def __enter__(self):
        self.start = len(_parts)
        return self

    def __exit__(self, *_):
        self.parts = _parts[self.start :]


# ---- Joining, skinning, baking, saving ----


def _join(name):
    parts = list(_parts)
    deps = bpy.context.evaluated_depsgraph_get()
    for o in parts:
        if o.modifiers:
            new = bpy.data.meshes.new_from_object(o.evaluated_get(deps))
            o.modifiers.clear()
            o.data = new
        tag = o.data.attributes.new("part", "INT", "POINT")
        tag.data.foreach_set("value", [parts.index(o)] * len(o.data.vertices))
    spec = [o["bones"].split(",") if o["bones"] else [] for o in parts]
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = name
    tags = np.zeros(len(o.data.vertices), int)
    o.data.attributes["part"].data.foreach_get("value", tags)
    o.data.attributes.remove(o.data.attributes["part"])
    return o, tags, spec


def _segment_distance(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
    return (p - a - ab * t).length


def _skin(o, tags, spec, rig):
    arm = bpy.data.armatures.new("rig")
    r = bpy.data.objects.new("rig", arm)
    bpy.context.scene.collection.objects.link(r)
    bpy.context.view_layer.objects.active = r
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (parent, head, tail) in rig.items():
        b = arm.edit_bones.new(name)
        b.head, b.tail = V(head), V(tail)
        b.roll = 0
        if parent:
            b.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    groups = {n: o.vertex_groups.new(name=n) for n in rig}
    for v in o.data.vertices:
        names = spec[tags[v.index]] or [next(iter(rig))]
        if len(names) == 1:
            groups[names[0]].add([v.index], 1.0, "REPLACE")
            continue
        w = sorted(
            ((1 / (_segment_distance(v.co, V(rig[n][1]), V(rig[n][2])) ** 4 + 1e-7), n) for n in names), reverse=True
        )[:2]
        total = sum(x for x, _ in w)
        for x, n in w:
            groups[n].add([v.index], x / total, "REPLACE")
    o.parent = r
    o.modifiers.new("rig", "ARMATURE").object = r
    return r


def _bake(o, size, samples):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    # Baking needs a picture of the resting shape, without the skeleton moving anything.
    for m in o.modifiers:
        m.show_viewport = m.show_render = False
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.0, area_weight=0.0)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=3.0 / size, rotate=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    s = bpy.context.scene
    s.render.bake.margin = max(4, size // 96)
    images = {}
    for mode, colour in (("colour", "sRGB"), ("data", "Non-Color"), ("normal", "Non-Color")):
        img = bpy.data.images.new(f"{o.name}-{mode}", size, size, alpha=False)
        img.colorspace_settings.name = colour
        images[mode] = img
        for mat in o.data.materials:
            nt = mat.node_tree
            n = nt.nodes.get("target") or nt.nodes.new("ShaderNodeTexImage")
            n.name = "target"
            n.image = img
            nt.nodes.active = n
        if mode == "normal":
            M.bake_mode("final")
            s.cycles.samples = 4
            bpy.ops.object.bake(type="NORMAL", normal_space="TANGENT")
        else:
            M.bake_mode(mode)
            s.cycles.samples = samples if mode == "colour" else 1
            bpy.ops.object.bake(type="EMIT")
    M.bake_mode("final")
    for m in o.modifiers:
        m.show_viewport = m.show_render = True

    final = bpy.data.materials.new(f"{o.name}")
    final.use_nodes = True
    nt = final.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")

    def tex(mode):
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = images[mode]
        return n

    nt.links.new(tex("colour").outputs[0], bsdf.inputs["Base Color"])
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(tex("data").outputs[0], sep.inputs[0])
    nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nt.links.new(tex("normal").outputs[0], nm.inputs["Color"])
    nt.links.new(nm.outputs[0], bsdf.inputs["Normal"])
    o.data.materials.clear()
    o.data.materials.append(final)
    for p in o.data.polygons:
        p.material_index = 0
    return images


OUT = os.path.join(os.path.dirname(__file__), "../../packages/app/src/map/models")
PREVIEW = os.path.join(os.path.dirname(__file__), "../../shots/models")


def save(name, rig=None, clips=None, texture=512, limit=None, samples=24, info=None):
    """Joins everything made since reset(), bakes it and writes packages/app/src/map/models/<name>.glb.

    clips: name to (seconds, function from 0..1 to {bone: matrix}). info: extra facts for the game,
    see art/README.md. limit: the most triangles allowed.
    """
    o, tags, spec = _join(name.split("/")[-1])
    r = _skin(o, tags, spec, rig) if rig else None
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if limit and tris > limit:
        d = o.modifiers.new("fewer", "DECIMATE")
        d.ratio = limit / tris
        d.use_collapse_triangulate = True
        while o.modifiers[0] is not d and o.modifiers[0].name != "fewer":
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.modifier_move_up(modifier="fewer")
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier="fewer")
    _bake(o, texture, samples)
    root = r or o
    for k, v in (info or {}).items():
        root[k] = v
    if clips:
        _animate(r, rig, clips)
    path = os.path.abspath(os.path.join(OUT, name + ".glb"))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    if r:
        r.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        use_selection=True,
        export_image_format="WEBP",
        export_image_quality=88,
        export_extras=True,
        export_animations=bool(clips),
        export_animation_mode="ACTIONS",
        export_force_sampling=True,
        export_influence_nb=4,
        export_tangents=False,
        export_yup=True,
    )
    slim(path)
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    print(f"{name}: {tris} triangles, {os.path.getsize(path) // 1024} KB")
    return o


def _animate(r, rig, clips):
    rest = {b.name: b.matrix_local.copy() for b in r.data.bones}
    r.animation_data_create()
    for name, (seconds, pose) in clips.items():
        action = bpy.data.actions.new(name)
        action.use_fake_user = True
        r.animation_data.action = action
        frames = max(1, round(seconds * FPS))
        last = {}
        for f in range(frames + 1):
            world = pose(f / frames)
            for b in rig:
                parent = rig[b][0]
                local = rest[parent].inverted() @ rest[b] if parent else rest[b]
                above = world.get(parent, rest[parent]) if parent else Matrix()
                if b not in world:
                    world[b] = above @ local
                basis = local.inverted() @ above.inverted() @ world[b]
                pb = r.pose.bones[b]
                pb.rotation_mode = "QUATERNION"
                loc, q, _ = basis.decompose()
                if b in last and last[b].dot(q) < 0:
                    q.negate()
                last[b] = q
                pb.location, pb.rotation_quaternion = loc, q
                pb.keyframe_insert("location", frame=f)
                pb.keyframe_insert("rotation_quaternion", frame=f)
    r.animation_data.action = bpy.data.actions[next(iter(clips))]


def picture(name, size=700, centre=None, reach=None, angle=(58, 0, 28), clip=None, frame=0, colours=("#a3263a", "#f4e3b2")):
    """Saves a picture of the model to shots/models, in one country's colours."""
    s = bpy.context.scene
    path = os.path.abspath(os.path.join(PREVIEW, name + ".png"))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    o = next(x for x in s.objects if x.type == "MESH")
    if clip:
        r = o.parent
        r.animation_data.action = bpy.data.actions[clip]
        s.frame_set(frame)
    nt = o.data.materials[0].node_tree
    if "team" not in nt.nodes:
        bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        col = bsdf.inputs["Base Color"].links[0].from_socket
        sep = next(n for n in nt.nodes if n.type == "SEPARATE_COLOR")
        t = M._Tree(nt)
        trim = t.mix(col, t.mix(col, M.rgb(colours[1]), 1.0, "MULTIPLY"), t.ramp(sep.outputs[0], 0.2, 0.45))
        final = t.mix(trim, t.mix(col, M.rgb(colours[0]), 1.0, "MULTIPLY"), t.ramp(sep.outputs[0], 0.6, 0.95))
        t.link(final, bsdf.inputs["Base Color"])
        nt.nodes.new("ShaderNodeRGB").name = "team"
    if not s.camera:
        box_ = [o.matrix_world @ V(c) for c in o.bound_box]
        c = V(centre) if centre else sum(box_, V()) / 8
        r_ = reach or max((b - c).length for b in box_)
        cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
        s.collection.objects.link(cam)
        cam.rotation_euler = [math.radians(a) for a in angle]
        cam.data.lens = 85
        cam.location = c + cam.rotation_euler.to_matrix() @ V((0, 0, r_ * 5.0))
        s.camera = cam
        sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
        sun.data.energy, sun.data.angle, sun.data.color = 3.6, 0.05, (1, 0.94, 0.84)
        sun.rotation_euler = (math.radians(50), math.radians(-8), math.radians(-48))
        s.collection.objects.link(sun)
        w = bpy.data.worlds.new("sky")
        s.world = w
        w.use_nodes = True
        w.node_tree.nodes["Background"].inputs[0].default_value = (0.42, 0.55, 0.75, 1)
        w.node_tree.nodes["Background"].inputs[1].default_value = 0.75
        floor = bpy.data.meshes.new("floor")
        k = r_ * 30
        floor.from_pydata([(-k, -k, 0), (k, -k, 0), (k, k, 0), (-k, k, 0)], [], [(0, 1, 2, 3)])
        fo = bpy.data.objects.new("floor", floor)
        fm = bpy.data.materials.new("floor")
        fm.use_nodes = True
        next(n for n in fm.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value = M.rgb("#7c9550")
        floor.materials.append(fm)
        s.collection.objects.link(fo)
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    s.cycles.samples = 24
    s.cycles.use_denoising = False
    s.render.resolution_x = s.render.resolution_y = size
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
