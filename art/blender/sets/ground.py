"""Ground surfaces, modelled in the round and photographed from straight above so that they repeat.

Writes ground-colour.webp and ground-shape.webp: one square for each layer, stacked downwards.
Shape holds the slope in red and green and the height in blue.
"""
import math
import os
import random

import bmesh
import bpy
import kit
import materials as M
import numpy as np
from mathutils import Matrix, Vector as V
from PIL import Image

SIZE = 512
SIDE = 4.0
LAYERS = []


def layer(make):
    LAYERS.append(make)
    return make


def tiled_noise(cells, seed, octaves=5, ridged=False):
    """Soft bumps on a square whose edges match."""
    rng = np.random.default_rng(seed)
    out = np.zeros((SIZE, SIZE))
    amp = 1.0
    total = 0
    for o in range(octaves):
        n = cells * 2**o
        dots = rng.random((n, n))
        u = np.arange(SIZE) / SIZE * n
        i = np.floor(u).astype(int)
        f = u - i
        f = f * f * f * (f * (f * 6 - 15) + 10)
        a = dots[np.ix_(i % n, i % n)]
        b = dots[np.ix_(i % n, (i + 1) % n)]
        c = dots[np.ix_((i + 1) % n, i % n)]
        d = dots[np.ix_((i + 1) % n, (i + 1) % n)]
        fx, fy = f[None, :], f[:, None]
        v = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
        out += amp * (1 - np.abs(v * 2 - 1) if ridged else v)
        total += amp
        amp *= 0.5
    return out / total


def bed(height, mat, depth=0.25):
    """A repeating sheet of ground from a height picture."""
    n = 256
    step = SIZE // n
    h = height[::step, ::step]
    e = 40  # Extra rows beyond each edge, so shade and slope match across the seam.
    m = n + 2 * e + 1
    idx = (np.arange(m) - e) % n
    xs = (np.arange(m) - e) / n * SIDE - SIDE / 2
    z = h[np.ix_(idx, idx)] * depth
    X, Y = np.meshgrid(xs, xs)
    verts = np.stack([X, Y, z], -1).reshape(-1, 3)
    a = np.arange((m - 1) * m).reshape(m - 1, m)[:, :-1].reshape(-1)
    faces = np.stack([a, a + 1, a + m + 1, a + m], -1)
    mesh = bpy.data.meshes.new("bed")
    mesh.vertices.add(len(verts))
    mesh.vertices.foreach_set("co", verts.ravel())
    mesh.loops.add(faces.size)
    mesh.loops.foreach_set("vertex_index", faces.ravel())
    mesh.polygons.add(len(faces))
    mesh.polygons.foreach_set("loop_start", np.arange(len(faces)) * 4)
    mesh.update(calc_edges=True)
    mesh.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    mesh.materials.append(mat)
    o = bpy.data.objects.new("bed", mesh)
    bpy.context.scene.collection.objects.link(o)
    return lambda x, y: float(h[int((y / SIDE + 0.5) * n) % n, int((x / SIDE + 0.5) * n) % n] * depth)


def strew(shapes, count, ground, seed, size=(0.7, 1.3), tilt=12, where=None, sink=0.0):
    """Scatters copies, repeating them past the edges so the square has no seam."""
    r = random.Random(seed)
    placed = 0
    while placed < count:
        x, y = (r.random() - 0.5) * SIDE, (r.random() - 0.5) * SIDE
        if where and not where(x, y, r):
            continue
        placed += 1
        s = r.uniform(*size)
        turn = Matrix.Rotation(r.random() * 6.283, 4, "Z") @ Matrix.Rotation(math.radians(r.uniform(-tilt, tilt)), 4, "X")
        mesh = r.choice(shapes)
        for dx in (-SIDE, 0, SIDE):
            for dy in (-SIDE, 0, SIDE):
                if abs(x + dx) > SIDE * 0.62 or abs(y + dy) > SIDE * 0.62:
                    continue
                o = bpy.data.objects.new("bit", mesh)
                o.matrix_world = Matrix.Translation((x + dx, y + dy, ground(x, y) - sink)) @ turn @ Matrix.Scale(s, 4)
                bpy.context.scene.collection.objects.link(o)


def paint(name, colour, vary=0.35, scale=1.3, second=None):
    """A flat colour with soft patches that also repeat."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    t = M._Tree(nt)
    info = t.node("ShaderNodeObjectInfo")
    base = M.rgb(colour)
    lit = tuple(min(1, c * (1 + vary) + 0.01) for c in base[:3]) + (1,)
    low = M.rgb(second) if second else tuple(c * (1 - vary) for c in base[:3]) + (1,)
    col = t.mix(low, lit, info.outputs["Random"])
    ao = t.node("ShaderNodeAmbientOcclusion", i_Distance=0.35, samples=8)
    shade = t.node("ShaderNodeMapRange", i_From_Min=0.1, i_From_Max=0.95, i_To_Min=0.42, i_To_Max=1.0)
    t.link(ao.outputs["AO"], shade.inputs["Value"])
    grey = t.node("ShaderNodeCombineColor")
    for i in range(3):
        t.link(shade.outputs["Result"], grey.inputs[i])
    e = t.node("ShaderNodeEmission")
    t.link(t.mix(col, grey.outputs[0], 1.0, "MULTIPLY"), e.inputs[0])
    out = t.node("ShaderNodeOutputMaterial")
    t.link(e.outputs[0], out.inputs[0])
    return m


def blades(mat, n=7, height=0.2, width=0.022, spread=0.05, seed=0):
    """A tuft of grass."""
    r = random.Random(seed)
    bm = bmesh.new()
    for _ in range(n):
        a = r.random() * 6.283
        at = V((math.cos(a), math.sin(a), 0)) * r.random() * spread
        lean = V((math.cos(a + r.uniform(-0.7, 0.7)), math.sin(a), 0)) * height * r.uniform(0.3, 1.0)
        side = V((-lean.y, lean.x, 0)).normalized() * width
        h = height * r.uniform(0.6, 1.1)
        rows = [(0, 1.0), (0.4, 0.85), (0.75, 0.5), (1.0, 0.05)]
        last = None
        for u, w in rows:
            p = at + lean * u * u + V((0, 0, h * u))
            pair = (bm.verts.new(p - side * w), bm.verts.new(p + side * w))
            if last:
                bm.faces.new((last[0], last[1], pair[1], pair[0]))
            last = pair
    return _mesh(bm, mat)


def pebble(mat, seed, rough=0.3):
    from mathutils import noise

    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
    for v in bm.verts:
        v.co *= 1 + noise.fractal(v.co * 1.1 + V((seed * 5, 0, 0)), 1.0, 2.0, 3) * rough
        v.co.z *= 0.6
    return _mesh(bm, mat, True)


def leaf(mat, long=0.1, wide=0.05):
    bm = bmesh.new()
    pts = [(-long, 0, 0), (-long * 0.3, wide, 0.012), (long * 0.4, wide * 0.8, 0.012), (long, 0, 0), (long * 0.4, -wide * 0.8, 0.012), (-long * 0.3, -wide, 0.012)]
    bm.faces.new([bm.verts.new(p) for p in pts])
    return _mesh(bm, mat)


def _mesh(bm, mat, smooth=False):
    mesh = bpy.data.meshes.new("bit")
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = smooth
    mesh.materials.append(mat)
    return mesh


def tufts(colours, seed, **k):
    return [blades(paint(f"b{i}", c), seed=seed + i, **k) for i, c in enumerate(colours) for _ in (0,)]


@layer
def grass():
    g = bed(tiled_noise(4, 1), paint("soil", "#4c5a26", 0.1), 0.18)
    strew(tufts(["#6f9a35", "#7faa3d", "#5f8a30", "#8fb04a", "#547e2c"], 1, n=9, height=0.2), 5200, g, 1)
    strew([pebble(paint("p", "#9a927e", 0.2), 3)], 14, g, 4, (0.03, 0.06))


@layer
def plains():
    g = bed(tiled_noise(4, 2), paint("soil", "#94783f", 0.1), 0.18)
    strew(tufts(["#c4a24c", "#d3b45c", "#b2953f", "#a6a04a", "#dcc070"], 7, n=8, height=0.21, width=0.017), 4300, g, 2)
    strew([pebble(paint("p", "#a59472", 0.2), 3)], 26, g, 5, (0.03, 0.07))


@layer
def sand():
    yy, xx = np.mgrid[0:SIZE, 0:SIZE] / SIZE
    bend = tiled_noise(3, 3)
    ripple = 0.5 + 0.5 * np.sin(2 * np.pi * (9 * yy + 2 * xx) + bend * 9)
    g = bed(ripple**0.8 * 0.32 + tiled_noise(5, 4) * 0.8, paint("sand", "#dfc088", 0.05), 0.16)
    strew([pebble(paint("p", "#b8996a", 0.25), 8)], 30, g, 6, (0.015, 0.05))


@layer
def tundra():
    g = bed(tiled_noise(5, 5), paint("soil", "#6f6a52", 0.12), 0.24)
    strew([pebble(paint("moss", "#7f8452", 0.3), 2, 0.4), pebble(paint("lichen", "#a29a72", 0.3), 5, 0.4)], 420, g, 3, (0.05, 0.13), sink=0.03)
    strew(tufts(["#8c8a56", "#a39a62"], 30, n=6, height=0.12), 1500, g, 8)
    strew([pebble(paint("p", "#8d8b86", 0.25), 6)], 90, g, 9, (0.03, 0.1))


@layer
def snow():
    bed(tiled_noise(3, 6) * 0.8 + tiled_noise(12, 7, 3) * 0.2, paint("snow", "#e9f0f6", 0.02), 0.32)


@layer
def rock():
    a = tiled_noise(3, 8, 6, True)
    b = tiled_noise(5, 9, 6)
    crag = np.floor((a * 0.7 + b * 0.6) * 9) / 9 * 0.6 + (a * 0.7 + b * 0.6) * 0.4
    bed(crag, paint("rock", "#8a8177", 0.1), 1.0)


@layer
def forest():
    g = bed(tiled_noise(5, 10), paint("soil", "#3c3a20", 0.15), 0.25)
    strew([leaf(paint("l1", "#5d6b2c", 0.4)), leaf(paint("l2", "#7a5a2c", 0.4)), leaf(paint("l3", "#456326", 0.4))], 3600, g, 11, (0.6, 1.2), 28)
    strew(tufts(["#50752c", "#658a38"], 50, n=7, height=0.19), 1100, g, 12)


@layer
def mud():
    g = bed(tiled_noise(4, 13), paint("mud", "#57502f", 0.12), 0.3)
    strew(tufts(["#6b7c38", "#83904a", "#586a2f"], 60, n=9, height=0.3, width=0.015), 1700, g, 13, where=lambda x, y, r: math.sin(x * 3.14 / 2 * 2) * math.sin(y * 3.14) > -0.2)


def shoot():
    """One picture of colour and one of height, looking straight down."""
    s = bpy.context.scene
    cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = SIDE
    cam.location = (0, 0, 10)
    cam.data.clip_end = 30
    s.collection.objects.link(cam)
    s.camera = cam
    s.render.resolution_x = s.render.resolution_y = SIZE
    s.cycles.samples = 24
    s.cycles.use_denoising = False
    s.view_settings.view_transform = "Standard"
    s.view_layers[0].use_pass_z = True
    s.render.filepath = "/tmp/strata-ground.png"
    bpy.ops.render.render(write_still=True)
    colour = np.asarray(Image.open(s.render.filepath).convert("RGB"))
    # Height, by painting everything with how high it is.
    m = bpy.data.materials.new("height")
    m.use_nodes = True
    m.node_tree.nodes.clear()
    t = M._Tree(m.node_tree)
    sep = t.node("ShaderNodeSeparateXYZ")
    t.link(t.node("ShaderNodeNewGeometry").outputs["Position"], sep.inputs[0])
    e = t.node("ShaderNodeEmission")
    t.link(t.ramp(sep.outputs[2], -0.05, 1.05), e.inputs[0])
    t.link(e.outputs[0], t.node("ShaderNodeOutputMaterial").inputs[0])
    s.view_layers[0].material_override = m
    s.view_settings.view_transform = "Raw"
    s.render.image_settings.color_depth = "16"
    s.render.image_settings.color_mode = "BW"
    bpy.ops.render.render(write_still=True)
    h = np.asarray(Image.open(s.render.filepath)).astype(float)
    return colour, h / 65535


def build():
    colours, shapes = [], []
    for make in LAYERS:
        kit.reset()
        make()
        c, h = shoot()
        low, high = np.percentile(h, 1), np.percentile(h, 99)
        unit = SIDE / SIZE
        dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 1.1 / (2 * unit)
        dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 1.1 / (2 * unit)
        k = 0.45
        n = np.stack([-dx * k, -dy * k, np.ones_like(dx)], -1)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        shape = np.stack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, np.clip((h - low) / max(high - low, 1e-5), 0, 1)], -1)
        colours.append(c)
        shapes.append((shape * 255 + 0.5).astype(np.uint8))
        print(f"ground/{make.__name__}: done")
    out = os.path.abspath(os.path.join(kit.OUT, "ground"))
    os.makedirs(out, exist_ok=True)
    Image.fromarray(np.concatenate(colours)).save(f"{out}/colour.webp", quality=86, method=6)
    Image.fromarray(np.concatenate(shapes)).save(f"{out}/shape.webp", quality=88, method=6)
    os.makedirs(kit.PREVIEW, exist_ok=True)
    rows = [np.concatenate(colours[i : i + 4], 1) for i in (0, 4)] + [np.concatenate(shapes[i : i + 4], 1) for i in (0, 4)]
    Image.fromarray(np.concatenate(rows)).resize((1024, 1024)).save(f"{kit.PREVIEW}/ground.png")


ALL = {"ground": build}


def show(_):
    """The picture is made by build()."""
