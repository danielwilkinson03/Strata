"""Cheap building parts for city styles: walls, flat details on walls and swept roofs. In tile units.

Houses have about 500 triangles, so nothing here draws a side that nobody can see.
The game shows only the outside of a surface, and Blender cannot tell which side of an open shape is out.
So open shapes are made with `sheet`, which is told, and never with `custom` or an open `lathe`.
A `turn` of 0 faces -Y, 90 faces +X, 180 faces +Y and 270 faces -X.
"""
import math

import materials as M
from city_mediterranean import gable
from kit import V, custom, plate, tube

DARK = "#2a2420"


def sheet(verts, faces, mat, toward, smooth=False):
    """An open surface. toward is the direction it is seen from, or works that out from a face's middle."""
    o = custom(verts, faces, mat, smooth=smooth)
    for p in o.data.polygons:
        if p.normal.dot(V(toward(p.center) if callable(toward) else toward)) < 0:
            p.flip()
    o.data.update()
    return o


def block(w, d, z0, z1, mat, at=(0, 0), taper=1.0, top=True, turn=0):
    """Four walls, with a flat top or none. taper shrinks the top."""
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    corners = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    ring = lambda k, z: [(at[0] + (x * c - y * s) * k, at[1] + (x * s + y * c) * k, z) for x, y in corners]
    faces = [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)] + ([(4, 5, 6, 7)] if top else [])
    middle = V((*at, (z0 + z1) / 2))
    return sheet(ring(1, z0) + ring(taper, z1), faces, mat, lambda p: V((0, 0, 1)) if p.z > z1 - 1e-4 else V((p.x, p.y, 0)) - V((middle.x, middle.y, 0)))


def pitched(w, d, z, rise, mat, end, at=(0, 0), over=0.14, along="x"):
    """A `gable` roof whose end walls are sure to face outwards."""
    gable(w, d, z, rise, at, over, along, mat)
    x, y = (1, 0) if along == "x" else (0, 1)
    l, h = (w / 2, d / 2) if along == "x" else (d / 2, w / 2)
    for s in (-1, 1):
        put = lambda side, zz: (at[0] + x * s * l + y * side, at[1] + y * s * l + x * side, zz)
        sheet([put(-h, z), put(h, z), put(0, z + rise)], [(0, 1, 2)], end, (x * s, y * s, 0))


def decal(outlines, mat, at=(0, 0, 0), turn=0, out=0.03, back=0.0):
    """Flat shapes on a wall. Each outline is a list of (across, up). back gives them sides that deep."""
    a = math.radians(turn)
    along, normal = V((math.cos(a), math.sin(a), 0)), V((math.sin(a), -math.cos(a), 0))
    put = lambda u, v, o: V(at) + along * u + V((0, 0, v)) + normal * o
    verts, faces = [], []
    for line in outlines:
        k, n = len(verts), len(line)
        verts += [put(u, v, out) for u, v in line]
        faces.append(tuple(range(k, k + n)))
    sheet(verts, faces, mat, normal)
    if back:
        for line in outlines:
            n, mid = len(line), V(put(sum(u for u, _ in line) / len(line), sum(v for _, v in line) / len(line), 0))
            ring = [put(u, v, out) for u, v in line] + [put(u, v, out - back) for u, v in line]
            sheet(ring, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat, lambda p: (p - mid) - normal * (p - mid).dot(normal))


def rect(u, v, w, h):
    """A rectangle for `decal`, from the middle of its bottom edge."""
    return [(u - w / 2, v), (u + w / 2, v), (u + w / 2, v + h), (u - w / 2, v + h)]


def beam(u0, v0, u1, v1, wide=0.09):
    """A straight timber for `decal`, from one point to another."""
    n = math.hypot(u1 - u0, v1 - v0)
    x, y = -(v1 - v0) / n * wide / 2, (u1 - u0) / n * wide / 2
    return [(u0 + x, v0 + y), (u0 - x, v0 - y), (u1 - x, v1 - y), (u1 + x, v1 + y)]


def arch(u, v, w, h, point=0.35):
    """A pointed arch for `decal`. point is the share of the height that curves in."""
    s = v + h * (1 - point)
    return [(u - w / 2, v), (u + w / 2, v), (u + w / 2, s), (u + w * 0.34, s + h * point * 0.6), (u, v + h), (u - w * 0.34, s + h * point * 0.6), (u - w / 2, s)]


def grown(line, by):
    """The outline a little larger, for a frame behind it."""
    us, vs = [u for u, _ in line], [v for _, v in line]
    cu, cv = (min(us) + max(us)) / 2, (min(vs) + max(vs)) / 2
    ku, kv = 1 + 2 * by / (max(us) - min(us)), 1 + 2 * by / (max(vs) - min(vs))
    return [(cu + (u - cu) * ku, cv + (v - cv) * kv) for u, v in line]


def glass(colour="#35586b"):
    return M.surface(f"glass {colour}", colour, 0.25, scale=4, vary=0.35, bump=0.0, wear=0.0)


def door(colour="#5b3a22"):
    return M.surface(f"door {colour}", colour, 0.7, pattern="planks", scale=5, bump=0.4)


def framed(outlines, at, turn, frame, mat, wide=0.06):
    """Doors or windows with a frame round them."""
    decal([grown(o, wide) for o in outlines], frame, at, turn, 0.03)
    decal(outlines, mat, at, turn, 0.045)


def recess(w, h, line, deep, mat, back, at, turn=0):
    """A wall with an arched opening in it (from `arch`) and a surface at the back of the opening."""
    a = math.radians(turn)
    along, normal = V((math.cos(a), math.sin(a), 0)), V((math.sin(a), -math.cos(a), 0))
    put = lambda u, v, o: V(at) + along * u + V((0, 0, v)) + normal * o
    inner = [line[i] for i in (0, 6, 5, 4, 3, 2, 1)]
    outer = [(-w / 2, inner[0][1]), (-w / 2, inner[1][1]), (-w / 2, h), (0, h), (w / 2, h), (w / 2, inner[1][1]), (w / 2, inner[0][1])]
    front = [put(u, v, 0) for u, v in outer + inner]
    sheet(front, [(i, i + 1, 8 + i, 7 + i) for i in range(6)], mat, normal)
    lip = [put(u, v, 0) for u, v in inner] + [put(u, v, -deep) for u, v in inner]
    mid = V(put(0, h * 0.4, 0))
    sheet(lip, [(i, i + 1, 8 + i, 7 + i) for i in range(6)], mat, lambda p: mid - p)
    decal([line], back, at, turn, -deep)


def ribbed(colour, axis="X", per=4.0):
    """Roof tiles in ribs running down the slope. axis is the direction across the ribs, per is ribs in a unit."""
    m = M.surface(f"ribbed {colour} {axis}", colour, 0.6, pattern="planks", scale=5, vary=0.3, bump=0.8, wear=0.3)
    if "ribs" not in m:
        m["ribs"] = 1
        tree = m.node_tree
        wave = next(n for n in tree.nodes if n.type == "TEX_WAVE")
        wave.bands_direction, wave.wave_profile = axis, "SIN"
        # Blender draws one band for every pi / 10 units at a scale of 1.
        wave.inputs["Scale"].default_value, wave.inputs["Distortion"].default_value = per * math.pi / 10, 0
        # The grooves are dark, so that the ribs still show from far away.
        groove = tree.nodes.new("ShaderNodeMapRange")
        groove.inputs["From Min"].default_value, groove.inputs["From Max"].default_value = 0.6, 0.15
        tree.links.new(wave.outputs["Fac"], groove.inputs["Value"])
        bump = next(n for n in tree.nodes if n.type == "BUMP")
        tree.links.new(wave.outputs["Fac"], bump.inputs["Height"])
        second = tuple(c * 0.55 for c in M.rgb(colour)[:3])
        mix = next(n for n in tree.nodes if n.type == "MIX" and all(abs(a - b) < 1e-4 for a, b in zip(n.inputs[7].default_value, second)))
        tree.links.new(groove.outputs[0], mix.inputs[0])
        mix.inputs[7].default_value = (*(c * 0.3 for c in M.rgb(colour)[:3]), 1)
    return m


def swept(w, d, z, rise, colour, at=(0, 0), over=0.35, lift=0.2, inner=None, share=0.5, n=4, steps=2, ridge=None, end=None, along="x", hips=True, soffit=None):
    """A roof with upturned corners.

    inner is the half width and half depth where the sloping skirt ends, share is how much of the rise it takes.
    With end, a gable stands on the skirt and `end` fills its triangles. Without, the skirt is all there is.
    """
    ridge = ridge or M.surface("ridge " + colour, colour, 0.6, vary=0.2, wear=0.6)
    a, b = w / 2 + over, d / 2 + over
    g, h = inner or (w / 2 * 0.72, d / 2 * 0.5)
    flat = lambda x, y: (x, y) if along == "x" else (-y, x)
    place = lambda x, y, zz: (at[0] + flat(x, y)[0], at[1] + flat(x, y)[1], zz)
    axes = ("X", "Y") if along == "x" else ("Y", "X")
    skirt = rise * (share if end else 1)

    def point(side, s, t):
        """side 0 is the front, then right, back and left. s goes along it from -1 to 1, t from the eave up."""
        x, y = a + (g - a) * t, b + (h - b) * t
        push = 1 + 0.03 * abs(s) ** 3 * (1 - t)
        zz = z + skirt * t**1.35 + lift * abs(s) ** 3 * (1 - t) ** 2
        u, v = {0: (s * x, -y), 1: (x, s * y), 2: (-s * x, y), 3: (-x, -s * y)}[side]
        return place(u * push, v * push, zz)

    for side in range(4):
        across = [-1 + 2 * i / n for i in range(n + 1)]
        verts = [point(side, s, j / steps) for j in range(steps + 1) for s in across]
        faces = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(steps) for i in range(n)]
        sheet(verts, faces, ribbed(colour, axes[side % 2]), (0, 0, 1), smooth=True)
        # The edge of the eaves, and the underside where it can be seen.
        eave = [V(point(side, s, 0)) for s in across]
        low = [p - V((0, 0, 0.1)) for p in eave]
        quads = [(i, i + 1, n + 2 + i, n + 1 + i) for i in range(n)]
        sheet(eave + low, quads, ridge, lambda p: V((p.x - at[0], p.y - at[1], 0)))
        if soffit:
            wall = []
            for s in across:
                u, v = {0: (s * w / 2, -d / 2), 1: (w / 2, s * d / 2), 2: (-s * w / 2, d / 2), 3: (-w / 2, -s * d / 2)}[side]
                wall.append(place(u, v, z))
            sheet(low + wall, quads, soffit, (0, 0, -1))
        if hips:
            line = [V(point(side, 1, j / steps)) + V((0, 0, 0.03)) for j in range(steps + 1)]
            tube(line, [0.055] * len(line), ridge, sides=4 if n > 4 else 3, caps=n > 4)
    top = z + rise
    if end:
        # The gable: its slopes carry on from the skirt, a little steeper.
        mid = z + skirt + (rise - skirt) * 0.42
        g2 = g + 0.12
        for s in (-1, 1):
            rows = [(s * (h + 0.05), z + skirt - 0.02), (s * h * 0.5, mid), (0, top)]
            verts = [place(x, y, zz) for y, zz in rows for x in (-g2, g2)]
            sheet(verts, [(0, 1, 3, 2), (2, 3, 5, 4)], ribbed(colour, axes[0]), (0, 0, 1), smooth=True)
            sheet([place(s * g, -h, z + skirt - 0.05), place(s * g, h, z + skirt - 0.05), place(s * g, h * 0.5, mid), place(s * g, 0, top), place(s * g, -h * 0.5, mid)], [(0, 1, 2, 3, 4)], end, V(place(s, 0, 0)) - V((*at, 0)))
            tube([place(s * g2, -h, z + skirt + 0.03), place(s * g2, -h * 0.5, mid + 0.03), place(s * g2, 0, top), place(s * g2, h * 0.5, mid + 0.03), place(s * g2, h, z + skirt + 0.03)], 0.05, ridge, sides=3, caps=False)
        tube([place(-g2 - 0.02, 0, top + 0.17), place(-g2 + 0.12, 0, top + 0.06), place(g2 - 0.12, 0, top + 0.06), place(g2 + 0.02, 0, top + 0.17)], [0.05, 0.09, 0.09, 0.05], ridge, sides=4)


def banner(x, y, z, wide=0.44, long=1.35, pole=True):
    """The country's banner on a pole, hanging from height z and facing the player."""
    if pole:
        tube([(x, y, 0.0), (x, y, z + 0.12)], 0.04, M.wood(), sides=5)
    w = wide / 2
    plate([(-w, 0), (w, 0), (w, -long * 0.83), (0, -long), (-w, -long * 0.83)], 0.03, M.main_cloth(), at=(x, y - 0.06, z), bevel=0)
    decal([rect(0, -long * 0.28, wide, long * 0.13)], M.trim_cloth(), (x, y - 0.06, z), 0, 0.022)
