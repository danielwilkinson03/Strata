"""Shapes shared by the wonders from the House of Wisdom to the Crystal Palace. In tile units."""
import math

import kit
import materials as M
from kit import blob, box, custom, lathe, moved, save, tube

DARK = "#241f1e"


def dark(colour=DARK):
    """The shade inside an opening."""
    return M.surface(f"shade {colour}", colour, 0.5, scale=5, vary=0.2, bump=0.1, wear=0)


def done(name):
    """Fits everything made so far into a wonder's 5.5 by 5.5 and saves it."""
    parts = list(kit._parts)
    lows, highs = zip(*((min(v.co[i] for o in parts for v in o.data.vertices), max(v.co[i] for o in parts for v in o.data.vertices)) for i in (0, 1)))
    middle = [(a + b) / 2 for a, b in zip(lows, highs)]
    scale = min(1.0, 5.5 / max(b - a for a, b in zip(lows, highs)))
    moved(parts, (-middle[0] * scale, -middle[1] * scale, 0), scale=scale)
    save(f"wonders/{name}", texture=1024, limit=5000, samples=48)


def laid(mat, gap=None, width=None, row=None, offset=None):
    """Lays a brick, tile or window pattern straight on every face, whichever way the face looks.

    The common pattern runs along x + y, which slants on roofs and smears on flat tops. gap, width, row and
    offset change the joints, the size of one piece and how far each row is shifted.
    """
    if mat.get("laid"):
        return mat
    mat["laid"] = 1
    nt = mat.node_tree
    brick = next(n for n in nt.nodes if n.type == "TEX_BRICK")
    for key, value in (("Mortar Size", gap), ("Brick Width", width), ("Row Height", row)):
        if value is not None:
            brick.inputs[key].default_value = value
    if offset is not None:
        brick.offset = offset
    join = brick.inputs["Vector"].links[0].from_node
    pos = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeSeparateXYZ")

    def math_(op, a, b=0.0):
        n = nt.nodes.new("ShaderNodeMath")
        n.operation = op
        for socket, value in zip(n.inputs, (a, b)):
            if hasattr(value, "is_output"):
                nt.links.new(value, socket)
            else:
                socket.default_value = value
        return n.outputs[0]

    def pick(which, a, b):
        return math_("ADD", math_("MULTIPLY", a, math_("SUBTRACT", 1.0, which)), math_("MULTIPLY", b, which))

    face = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(nt.nodes.new("ShaderNodeNewGeometry").outputs["True Normal"], face.inputs[0])
    nx, ny, nz = (math_("ABSOLUTE", o) for o in face.outputs)
    flat = math_("GREATER_THAN", nz, 0.95)
    sideways = math_("MULTIPLY", math_("GREATER_THAN", nx, ny), math_("SUBTRACT", 1.0, flat))
    nt.links.new(pick(sideways, pos.outputs[0], pos.outputs[1]), join.inputs[0])
    nt.links.new(pick(flat, pos.outputs[2], pos.outputs[1]), join.inputs[1])
    return mat


def block(w, d, h, x, y, z, mat, turn=0, taper=1.0, bevel=0):
    """A block that stands on z."""
    return box((w, d, h), (x, y, z + h / 2), mat, turn=(0, 0, turn), taper=taper, bevel=bevel)


def panel(points, x, y, z, mat, turn=0, thick=0.05):
    """A flat shape on a wall. It faces -Y until turned. It has no back, because the wall hides that."""
    a = math.radians(turn)
    at = lambda u, v, out: (x + u * math.cos(a) + out * math.sin(a), y + u * math.sin(a) - out * math.cos(a), z + v)
    n = len(points)
    verts = [at(u, v, thick) for u, v in points] + [at(u, v, -0.02) for u, v in points]
    return custom(verts, [tuple(range(n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat)


def sheet(verts, faces, mat, across=(0, 1, 0), thick=0.014):
    """Cloth or a leaf: thin, but solid, because the game only draws the front of a face."""
    n = len(verts)
    shift = [c * thick for c in across]
    edges = [(f[i], f[(i + 1) % len(f)]) for f in faces for i in range(len(f))]
    rim = [(a, b) for a, b in edges if (b, a) not in edges]
    back = [tuple(c + s for c, s in zip(v, shift)) for v in verts]
    return custom([*verts, *back], [*faces, *(tuple(n + i for i in reversed(f)) for f in faces), *((b, a, n + a, n + b) for a, b in rim)], mat)


def arch_points(w, h, point=0.0, steps=3):
    """An arched outline of full height h. point 0 is a round arch and 1 a sharp Gothic one."""
    half = w / 2
    c = half * point
    r = half + c
    top = math.acos(c / r)
    rise = r * math.sin(top)
    right = [(-c + r * math.cos(top * i / steps), h - rise + r * math.sin(top * i / steps)) for i in range(steps + 1)]
    return [(-half, 0), (half, 0)] + right + [(-u, v) for u, v in reversed(right[:-1])]


def arch(w, h, x, y, z, turn=0, point=0.0, mat=None, frame=None, edge=0.07, steps=3, thick=0.03):
    """A dark arched opening, with a frame if one is given."""
    if frame:
        panel(arch_points(w + edge * 2, h + edge, point, steps), x, y, z, frame, turn, thick)
        thick += 0.02
    panel(arch_points(w, h, point, steps), x, y, z, mat or dark(), turn, thick)


def disc(r, x, y, z, mat, turn=0, thick=0.05, sides=20):
    """A round shape on a wall, with its middle at z."""
    points = [(r * math.cos(math.tau * i / sides), r * math.sin(math.tau * i / sides)) for i in range(sides)]
    return panel(points, x, y, z, mat, turn, thick)


def loop(outline, bottom, top, side, lid):
    """A raised piece of ground: a wall round an outline with a floor on it."""
    n = len(outline)
    low = [(x * 1.03, y * 1.03, bottom) for x, y in outline]
    high = [(x, y, top) for x, y in outline]
    custom(low + high, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], side)
    inner = [(x, y, top - 0.02) for x, y in outline]
    custom(high + inner, [tuple(range(n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], lid)


def oval(rx, ry, n=20, x=0.0, y=0.0, power=2.0, start=0.0):
    """Points round an oval. A higher power gives a squarer one."""
    out = []
    for i in range(n):
        a = math.tau * i / n + start
        c, s = math.cos(a), math.sin(a)
        out.append((x + math.copysign(abs(c) ** (2 / power), c) * rx, y + math.copysign(abs(s) ** (2 / power), s) * ry))
    return out


def swept_roof(w, d, z, h, mat, x=0.0, y=0.0, top=(0.5, 0.06), lift=0.14, seg=4, levels=3, thick=0.07):
    """An East Asian roof: hollow slopes and corners that turn up. w and d are measured at the eaves."""

    def ring(hw, hd, zz, up):
        pts = []
        for ax, ay, bx, by in ((-1, -1, 1, -1), (1, -1, 1, 1), (1, 1, -1, 1), (-1, 1, -1, -1)):
            for i in range(seg):
                t = i / seg
                pts.append((x + (ax + (bx - ax) * t) * hw, y + (ay + (by - ay) * t) * hd, zz + up * abs(2 * t - 1) ** 3))
        return pts

    rows = [ring(w * 0.4, d * 0.4, z, 0), ring(w / 2, d / 2, z, lift), ring(w / 2, d / 2, z + thick, lift)]
    for k in range(1, levels + 1):
        f = k / levels
        hw, hd = (w + (top[0] - w) * f) / 2, (d + (top[1] - d) * f) / 2
        rows.append(ring(hw, hd, z + thick + h * (0.4 * f + 0.6 * f * f), lift * (1 - f) ** 2))
    n = seg * 4
    faces = []
    for r in range(len(rows) - 1):
        for i in range(n):
            j = (i + 1) % n
            faces.append((r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i))
    faces += [tuple(range(n)), tuple(range((len(rows) - 1) * n, len(rows) * n))]
    return custom([p for r in rows for p in r], faces, mat)


def hip(w, d, z, h, mat, x=0.0, y=0.0, over=0.12):
    """A plain roof that slopes on all four sides."""
    a, b = w / 2 + over, d / 2 + over
    r = max(0.03, a - b), max(0.03, b - a)
    ring = lambda hw, hd, zz: [(x - hw, y - hd, zz), (x + hw, y - hd, zz), (x + hw, y + hd, zz), (x - hw, y + hd, zz)]
    v = ring(a, b, z) + ring(a, b, z + 0.06) + ring(r[0], r[1], z + h)
    f = [(3, 2, 1, 0), (8, 9, 10, 11)] + [(k + i, k + (i + 1) % 4, k + 4 + (i + 1) % 4, k + 4 + i) for k in (0, 4) for i in range(4)]
    return custom(v, f, mat)


def merlons(x0, y0, x1, y1, n, z, mat, size=0.13, high=0.16):
    """The teeth along the top of a castle wall."""
    turn = math.degrees(math.atan2(y1 - y0, x1 - x0))
    for i in range(n):
        t = (i + 0.5) / n
        block(size, size * 0.8, high, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z, mat, turn)


def crown(w, d, x, y, z, n, mat, size=0.13, high=0.16):
    """Teeth round all four sides of a tower."""
    a, b = w / 2 - size * 0.4, d / 2 - size * 0.4
    merlons(x - a, y - b, x + a, y - b, n, z, mat, size, high)
    merlons(x + a, y + b, x - a, y + b, n, z, mat, size, high)
    merlons(x + a, y - b, x + a, y + b, n, z, mat, size, high)
    merlons(x - a, y + b, x - a, y - b, n, z, mat, size, high)


def onion(r, h, z, mat, x=0.0, y=0.0, sides=20, bulge=1.12):
    """A dome that swells before it closes to a point."""
    shape = [(1, 0), (bulge * 0.97, 0.12), (bulge, 0.26), (bulge * 0.94, 0.42), (0.8, 0.58), (0.53, 0.74), (0.25, 0.87), (0.07, 0.96), (0, 1)]
    return lathe([(a * r, z + b * h) for a, b in shape], mat, sides=sides, at=(x, y, 0))


def dome(r, h, z, mat, x=0.0, y=0.0, sides=16, steps=5):
    """A round dome."""
    pts = [(r * math.cos(math.pi / 2 * i / steps), z + h * math.sin(math.pi / 2 * i / steps)) for i in range(steps)]
    return lathe(pts + [(0, z + h)], mat, sides=sides, at=(x, y, 0))


def finial(x, y, z, h, mat=None, r=0.07):
    """A gilded ball and spike."""
    lathe([(0, 0), (r * 0.4, 0.02), (r, h * 0.25), (r * 0.35, h * 0.45), (r * 0.6, h * 0.58), (0, h)], mat or M.gold(), sides=6, at=(x, y, z))


def cypress(x, y, z, h, r=0.16):
    lathe([(0, 0), (r * 0.8, h * 0.08), (r, h * 0.3), (r * 0.7, h * 0.65), (0, h)], M.leaves("#35582d"), sides=7, at=(x, y, z))


def bush(x, y, z, r, colour="#4d7a33", seed=0, tall=1.0):
    blob((r, r, r * tall), (x, y, z), M.leaves(colour), detail=1, rough=0.35, seed=seed)


def tree(x, y, z, r, colour="#4d7a33", seed=0):
    tube([(x, y, z - 0.05), (x, y, z + r)], 0.05, M.wood("#5e4430"), sides=5, caps=False)
    bush(x, y, z + r * 1.6, r, colour, seed)


def palm(x, y, z, h, seed=0):
    tube([(x, y, z - 0.05), (x + 0.04, y, z + h * 0.6), (x + 0.1, y, z + h)], [0.06, 0.045, 0.04], M.wood("#8a6b45"), sides=5, caps=False)
    leaf = M.leaves("#5c8a35")
    for i in range(7):
        a = math.tau * i / 7 + seed
        c, s = math.cos(a), math.sin(a)
        at = lambda out, side, up: (x + 0.1 + c * out - s * side, y + s * out + c * side, z + h + up)
        r = h * 0.42
        points = [at(0, 0, 0), at(r * 0.5, 0.09, 0.08), at(r * 0.55, 0, 0.15), at(r * 0.5, -0.09, 0.08), at(r, 0, -0.16)]
        custom(points, [(0, 1, 2), (0, 2, 3), (1, 4, 2), (2, 4, 3), (0, 3, 4, 1)], leaf)


def person(x, y, z, colour, h=0.24):
    """A tiny figure, for scale and life."""
    lathe([(h * 0.22, 0), (h * 0.12, h * 0.72), (0, h * 0.76)], M.linen(colour), sides=5, at=(x, y, z))
    lathe([(0, h * 0.7), (h * 0.12, h * 0.84), (0, h)], M.skin(1), sides=5, at=(x, y, z))
