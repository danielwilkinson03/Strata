"""Wonders of the ancient and classical world, from Stonehenge to Angkor Wat. In tile units, facing -Y.

Those that still stand are shown the way people know them today. Those that are lost follow the ancient descriptions.
Heights are stretched a little where the true shape would look flat beside the houses.
"""
import math
import random

import kit
import materials as M
from kit import V, ball, blob, box, custom, group, lathe, loft, moved, plate, save, tube
from mathutils import noise

DARK = "#241c17"


def shadow():
    return M.surface("deep shade", DARK, 0.95, pattern="plain", vary=0.1, bump=0, wear=0)


def finish(name, limit=5000):
    """Shrinks a wonder that spills over its plot of 5.5 by 5.5, keeping its foot in the ground, and saves it."""
    parts = list(kit._parts)
    reach = max(max(abs(v.co.x), abs(v.co.y)) for o in parts for v in o.data.vertices)
    if reach > 2.75:
        k = 2.75 / reach
        moved(parts, (0, 0, -0.3 * (1 - k)), 0, k)
    save(f"wonders/{name}", texture=1024, limit=limit, samples=32)


# ---- Shapes shared by several wonders ----


def sheet(verts, faces, mat, smooth=False):
    """Like custom, for open shapes: every face looks the way its corners are ordered."""
    o = custom(verts, faces, mat, smooth=smooth)
    for p, f in zip(o.data.polygons, faces):
        n = V((0, 0, 0))
        for i, j in zip(f, (*f[1:], f[0])):
            n += V(verts[i]).cross(V(verts[j]))
        if n.dot(p.normal) < 0:
            p.flip()
    return o


def prism(outline, z0, z1, mat, at=(0, 0), turn=0.0, taper=1.0, smooth=False):
    """A plan shape raised from z0 to z1, open underneath where nobody looks. taper shrinks the top."""
    a = math.radians(turn)
    c, s = math.cos(a), math.sin(a)
    n = len(outline)
    if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(outline, outline[1:] + outline[:1])) < 0:
        outline = outline[::-1]
    verts = [
        (at[0] + (x * c - y * s) * k, at[1] + (x * s + y * c) * k, z) for z, k in ((z0, 1.0), (z1, taper)) for x, y in outline
    ]
    faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))]
    return sheet(verts, faces, mat, smooth)


def block(w, d, z0, z1, mat, at=(0, 0), turn=0.0, taper=1.0):
    return prism([(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)], z0, z1, mat, at, turn, taper)


def ngon(r, n, start=0.0):
    return [(math.cos(start + k / n * math.tau) * r, math.sin(start + k / n * math.tau) * r) for k in range(n)]


def arcade(p0, p1, z0, z1, bays, mat, inside=None, wide=0.6, high=0.82, deep=0.14, flat=False, lean=0.0, sill=0.0):
    """A wall from p0 to p1 with real arched openings. It looks to the right of that direction.

    wide and high are the share of a bay that is open. flat makes square openings. lean moves the top inwards.
    """
    a, b = V((*p0, 0)), V((*p1, 0))
    d = (b - a).normalized()
    out = V((d.y, -d.x, 0))
    w, h = (b - a).length / bays, z1 - z0
    half = w * wide / 2
    top = h * high
    spring = top if flat else max(top - half, h * 0.2)
    low = h * sill
    arc = [] if flat else [(half * math.cos(t * math.pi / 4), spring + (top - spring) * math.sin(t * math.pi / 4)) for t in (3, 2, 1)]
    hole = [(-half, low), (-half, spring), *arc, (half, spring), (half, low)]
    k = len(hole)
    wall, wall_faces, back, back_faces = [], [], [], []
    for i in range(bays):
        mid = a + d * w * (i + 0.5)
        put = lambda x, z, y=0.0: mid + d * x + out * (-y - lean * z / h) + V((0, 0, z0 + z))
        s = len(wall)
        wall += [put(x, z) for x, z in hole] + [put(x, z, deep) for x, z in hole]
        e = len(wall)
        wall += [put(-w / 2, low), put(w / 2, low), put(w / 2, h), put(-w / 2, h)]
        wall_faces.append((e, *range(s, s + k), e + 1, e + 2, e + 3))
        for j in range(k):
            m = (j + 1) % k
            if j < k - 1 or low > 0:
                wall_faces.append((s + j, s + k + j, s + k + m, s + m))
        if low > 0:
            f = len(wall)
            wall += [put(-w / 2, 0), put(w / 2, 0)]
            wall_faces.append((f, f + 1, e + 1, s + k - 1, s, e))
        g = len(back)
        back += [put(x, z, deep) for x, z in hole]
        back_faces.append(tuple(range(g + k - 1, g - 1, -1)))
    sheet(wall, wall_faces, mat)
    sheet(back, back_faces, inside or shadow())


def stairs(w, run, z0, z1, n, mat, at=(0, 0), turn=0.0, foot=-0.3):
    """Steps that begin at `at` and climb towards +Y, turned by `turn` degrees."""
    side = [(0.0, foot)]
    for i in range(n):
        side += [(run * i / n, z0 + (z1 - z0) * (i + 1) / n), (run * (i + 1) / n, z0 + (z1 - z0) * (i + 1) / n)]
    side += [(run, foot)]
    k = len(side)
    a = math.radians(turn)
    c, s = math.cos(a), math.sin(a)
    verts = [(at[0] + x * c - y * s, at[1] + x * s + y * c, z) for x in (-w / 2, w / 2) for y, z in side]
    faces = [(i, k + i, k + i + 1, i + 1) for i in range(k - 1)]
    faces += [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))]
    sheet(verts, faces, mat)


def pitched(w, d, z, rise, mat, at=(0, 0), along="x", ends=None, turn=0.0):
    """A solid pitched roof whose ridge runs along x or y."""
    if along == "y":
        return pitched(d, w, z, rise, mat, at, "x", ends, turn + 90)
    a = math.radians(turn)
    c, s = math.cos(a), math.sin(a)
    p = lambda x, y, h: (at[0] + x * c - y * s, at[1] + x * s + y * c, h)
    l, h = w / 2, d / 2
    v = [p(-l, -h, z), p(l, -h, z), p(l, h, z), p(-l, h, z), p(-l, 0, z + rise), p(l, 0, z + rise)]
    sheet(v, [(0, 1, 5, 4), (2, 3, 4, 5)], mat)
    sheet(v, [(1, 2, 5), (3, 0, 4), (3, 2, 1, 0)], ends or mat)


def column(x, y, z, h, r, mat, sides=8, cap=True):
    lathe([(r, 0), (r * 0.98, h * 0.35), (r * 0.8, h * 0.93), (r * 1.3, h)], mat, sides=sides, at=(x, y, z))
    if cap:
        block(r * 2.8, r * 2.8, z + h, z + h + r * 0.45, mat, (x, y))


def crag(size, at, mat, cells=(5, 4, 6), rough=0.3, seed=0, scale=0.8, layers=0.0, taper=1.0, crop=None):
    """A block of natural rock. layers adds the ledges of sandstone, and crop keeps points from passing a limit."""
    nx, ny, nz = cells
    index, verts, faces = {}, [], []

    def point(i, j, k):
        if (i, j, k) not in index:
            t = 1 + (taper - 1) * k / nz
            p = V(((i / nx - 0.5) * size[0] * t + at[0], (j / ny - 0.5) * size[1] * t + at[1], k / nz * size[2] + at[2]))
            n = noise.noise_vector(p * scale + V((seed * 5.1, seed * 2.3, seed)))
            fine = noise.noise_vector(p * scale * 2.7 + V((seed, seed * 4.7, 9)))
            p = p + (n + fine * 0.45) * rough * (0.0 if k == 0 else 1.0)
            if layers:
                push = layers * noise.noise(V((seed, 3.3, p.z * 2.6)))
                p.x += push * (1 if i > nx / 2 else -1)
                p.y += push * (1 if j > ny / 2 else -1)
            index[i, j, k] = len(verts)
            verts.append(crop(p) if crop else p)
        return index[i, j, k]

    for k in range(nz):
        for i in range(nx):
            faces.append((point(i, 0, k), point(i + 1, 0, k), point(i + 1, 0, k + 1), point(i, 0, k + 1)))
            faces.append((point(i + 1, ny, k), point(i, ny, k), point(i, ny, k + 1), point(i + 1, ny, k + 1)))
        for j in range(ny):
            faces.append((point(0, j + 1, k), point(0, j, k), point(0, j, k + 1), point(0, j + 1, k + 1)))
            faces.append((point(nx, j, k), point(nx, j + 1, k), point(nx, j + 1, k + 1), point(nx, j, k + 1)))
    for i in range(nx):
        for j in range(ny):
            faces.append((point(i, j, nz), point(i + 1, j, nz), point(i + 1, j + 1, nz), point(i, j + 1, nz)))
    return sheet(verts, faces, mat)


def apron(r, mat, z=0.12, n=28, wobble=0.04, seed=1, edge=0.16):
    """The patch of ground a wonder stands on, with a soft uneven rim."""
    rnd = random.Random(seed)
    rim = [r * (1 - wobble + rnd.uniform(-wobble, wobble)) for _ in range(n)]
    ring = lambda grow, h: [(math.cos(k / n * math.tau) * (rim[k] + grow), math.sin(k / n * math.tau) * (rim[k] + grow), h) for k in range(n)]
    verts = ring(-edge, z) + ring(0, z * 0.4) + ring(0.02, -0.3)
    faces = [tuple(range(n))] + [(o + n + k, o + n + (k + 1) % n, o + (k + 1) % n, o + k) for o in (0, n) for k in range(n)]
    sheet(verts, faces, mat)


def palm(x, y, z, h, seed=0, size=0.55):
    rnd = random.Random(seed)
    green = M.surface("palm leaves", "#5d8238", 0.8, pattern="thatch", scale=5, vary=0.4, bump=0.5, wear=0.6)
    top = V((x + rnd.uniform(-0.1, 0.1), y + rnd.uniform(-0.08, 0.08), z + h))
    tube([(x, y, z - 0.05), ((x + top.x) / 2, y, z + h * 0.55), top], [0.06, 0.045, 0.04], M.wood("#86694a"), sides=5, caps=False)
    verts, faces = [], []
    for k in range(7):
        a = k / 7 * math.tau + rnd.uniform(-0.2, 0.2)
        d, side = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
        r = size * rnd.uniform(0.85, 1.1)
        b = len(verts)
        verts += [top, top + d * r * 0.55 + side * r * 0.2 + V((0, 0, r * 0.12)), top + d * r + V((0, 0, -r * 0.38)), top + d * r * 0.55 - side * r * 0.2 + V((0, 0, r * 0.12)), top + d * r * 0.5 + V((0, 0, r * 0.3))]
        faces += [(b, b + 3, b + 4), (b + 4, b + 3, b + 2), (b, b + 4, b + 1), (b + 4, b + 2, b + 1), (b, b + 1, b + 2, b + 3)]
    sheet(verts, faces, green)


def bush(x, y, z, r, seed=0, colour="#54803a", tall=1.0):
    blob((r, r, r * tall), (x, y, z), M.leaves(colour), detail=2, rough=0.35, seed=seed)


# ---- The wonders ----


# https://en.wikipedia.org/wiki/Stonehenge
def stonehenge():
    """The sarsen circle and the horseshoe of trilithons, as they stand today with gaps and fallen stones."""
    rnd = random.Random(4)
    sarsen = M.surface("sarsen", "#a5a196", 0.95, pattern="grain", scale=2.6, vary=0.5, bump=0.9, wear=0.7)
    blue = M.surface("bluestone", "#6f7d85", 0.9, pattern="grain", scale=3, vary=0.4, bump=0.8, wear=0.6)
    turf = M.surface("downland turf", "#7f9450", 0.97, scale=2.2, vary=0.35, bump=0.5, wear=0)
    chalk = M.surface("chalk", "#cfc9ad", 0.97, scale=3, vary=0.3, bump=0.3, wear=0)
    apron(2.75, turf, z=0.12)
    # The ring ditch shows as a pale line in the grass.
    n = 32
    for r0, r1 in ((2.5, 2.58),):
        ring = lambda r, z: [(math.cos(k / n * math.tau) * r, math.sin(k / n * math.tau) * r, z) for k in range(n)]
        sheet(ring(r0, 0.125) + ring(r1, 0.125), [(n + k, n + (k + 1) % n, (k + 1) % n, k) for k in range(n)], chalk)

    def upright(x, y, w, d, h, face, mat=sarsen, tilt=0.0):
        rows = []
        for t in (0.0, 0.3, 0.7, 1.0):
            k = 1.06 - 0.16 * t
            rows.append(((rnd.uniform(-0.025, 0.025) + tilt * t * h, rnd.uniform(-0.02, 0.02), -0.05 + t * h), w / 2 * k * rnd.uniform(0.94, 1.06), d / 2 * k * rnd.uniform(0.92, 1.08), (0, 0, 1)))
        with group() as g:
            loft(rows, mat, sides=8, smooth=False, power=4.5)
        moved(g.parts, (x, y, 0.1), face)

    def lintel(p, q, z, wide, thick, extra=0.12):
        p, q = V((*p, 0)), V((*q, 0))
        d = q - p
        m = (p + q) / 2
        box((d.length + extra, wide, thick), (m.x, m.y, z + thick / 2), sarsen, turn=(rnd.uniform(-2, 2), 0, math.degrees(math.atan2(d.y, d.x))), bevel=0.035)

    count, r = 20, 2.12
    spot = lambda k: (math.cos((k + 0.5) / count * math.tau) * r, math.sin((k + 0.5) / count * math.tau) * r)
    gone = {0, 8, 9, 13}
    for k in range(count):
        if k in gone:
            continue
        x, y = spot(k)
        short = k in (1, 7)
        upright(x, y, 0.45, 0.29, 0.75 if short else 1.2, math.degrees(math.atan2(y, x)) + 90)
    for k in (2, 3, 4, 5, 14, 15, 16, 17, 18):
        lintel(spot(k), spot(k + 1), 1.24, 0.31, 0.21, 0.02)
    # Fallen stones in the gaps.
    for k, turn in ((8.4, 35), (13.2, -20)):
        x, y = spot(k)
        box((1.0, 0.42, 0.26), (x, y, 0.2), sarsen, turn=(4, 5, turn), bevel=0.05)
    # Five trilithons, the tallest at the back. Its mate has fallen, but the pair is kept whole so it reads clearly.
    for angle, h in ((-28, 1.55), (28, 1.75), (90, 2.15), (152, 1.75), (208, 1.55)):
        a = math.radians(angle)
        cx, cy = math.cos(a) * 1.1, math.sin(a) * 1.1
        tx, ty = -math.sin(a), math.cos(a)
        ends = [(cx + tx * s * 0.3, cy + ty * s * 0.3) for s in (-1, 1)]
        for x, y in ends:
            upright(x, y, 0.44, 0.33, h, angle + 90)
        lintel(*ends, h + 0.04, 0.38, 0.25, 0.48)
    for k in range(11):
        a = math.radians(-20 + k * 22)
        upright(math.cos(a) * 1.63, math.sin(a) * 1.63, 0.17, 0.13, rnd.uniform(0.32, 0.55), rnd.uniform(0, 180), blue, rnd.uniform(-0.12, 0.12))
    box((0.8, 0.26, 0.14), (0, 0.45, 0.16), blue, turn=(0, 3, 12), bevel=0.03)
    # The Heel Stone, outside the circle on the way in.
    upright(0.5, -2.52, 0.34, 0.27, 0.85, 20, tilt=0.12)
    finish("stonehenge")


# https://en.wikipedia.org/wiki/Great_Pyramid_of_Giza
def great_pyramid():
    """Khufu's pyramid from the north, with a queen's pyramid row and a mastaba drawn in close to it."""
    rnd = random.Random(8)
    lime = M.surface("pyramid stone", "#cfae76", 0.95, pattern="bricks", scale=2.6, second="#9c7d4f", vary=0.4, bump=0.7, wear=0.6)
    casing = M.surface("tura casing", "#ece2c8", 0.7, pattern="bricks", scale=1.6, second="#cbbd9b", vary=0.15, bump=0.2)
    sand = M.surface("giza sand", "#d3b680", 0.98, scale=2, vary=0.25, bump=0.4, wear=0)
    apron(2.85, sand, z=0.1, wobble=0.03)

    def pyramid(x, y, base, courses, mat, cut=0.0):
        high = base / 2 * 14 / 11
        for i in range(courses):
            a, b = i / courses, (i + 1) / courses
            if a > 1 - cut:
                break
            w = base * (1 - a) * (1 + rnd.uniform(-0.012, 0.012))
            block(w, w, 0.05 + high * a, 0.05 + high * b, mat, (x + rnd.uniform(-0.008, 0.008), y), taper=0.985)
        return high

    x, y, base = 0.22, 0.36, 4.6
    courses = 30
    high = pyramid(x, y, base, courses, lime, 0.03)
    # Loose and missing blocks break up the edges.
    for _ in range(26):
        t = rnd.uniform(0.02, 0.85)
        w = base * (1 - t) / 2
        side, along = rnd.choice((0, 0, 1, 3)), rnd.choice((-1, 1)) * (1 - rnd.random() ** 2 * 0.9) * w * 0.97
        px, py = ((along, -w), (w, along), (along, w), (-w, along))[side]
        s = rnd.uniform(0.09, 0.15)
        block(s * 1.3, s, 0.05 + high * t - 0.02, 0.05 + high * t + s * 0.5, lime, (x + px * 0.97, y + py * 0.97), rnd.uniform(-8, 8))
    # The last of the smooth white casing, along the foot of the north face.
    edge = y - base / 2
    for i in range(7):
        w = 0.24
        cx = x - 1.05 + i * w
        d = 0.16
        sheet([(cx - w / 2, edge - d, 0.08), (cx + w / 2, edge - d, 0.08), (cx + w / 2, edge + 0.02, 0.32), (cx - w / 2, edge + 0.02, 0.32), (cx - w / 2, edge + 0.02, 0.05), (cx + w / 2, edge + 0.02, 0.05)], [(0, 1, 2, 3), (1, 5, 2), (4, 0, 3)], casing)
    # The entrance: great gabled beams over a dark passage.
    t = 0.17
    ey, ez = y - base / 2 * (1 - t), 0.05 + high * t
    block(0.74, 0.3, ez - 0.16, ez + 0.3, lime, (x, ey + 0.1))
    box((0.22, 0.05, 0.26), (x, ey - 0.06, ez), shadow(), bevel=0)
    for s in (-1, 1):
        box((0.46, 0.16, 0.13), (x + s * 0.17, ey - 0.06, ez + 0.3), casing, turn=(0, s * 38, 0), bevel=0)
        box((0.36, 0.2, 0.1), (x + s * 0.14, ey - 0.08, ez + 0.19), casing, turn=(0, s * 38, 0), bevel=0)
    for px, py, b in ((-2.27, -1.42, 0.74), (-2.33, -0.5, 0.74), (-2.33, 0.42, 0.7)):
        pyramid(px, py, b, 8, lime)
    for px, py, w, d in ((-1.45, -2.28, 0.62, 0.32), (-0.55, -2.36, 0.62, 0.3), (1.35, -2.25, 0.7, 0.34)):
        block(w, d, 0.05, 0.3, casing, (px, py), taper=0.9)
        box((0.1, 0.03, 0.15), (px, py - d / 2, 0.17), shadow(), bevel=0)
    palm(0.5, -2.35, 0.08, 0.72, 1, 0.38)
    palm(2.15, -2.0, 0.08, 0.85, 2, 0.4)
    finish("great-pyramid")


# https://en.wikipedia.org/wiki/Ziggurat_of_Ur
def ziggurat():
    """Three stages of brick, three great stairs that meet at a gate, and the moon god's shrine on top."""
    brick = M.surface("ur brick", "#c39561", 0.93, pattern="bricks", scale=3.4, second="#8c6844", vary=0.3, bump=0.5, wear=0.6)
    pale = M.surface("ur paving", "#d2ae7c", 0.93, pattern="bricks", scale=2.4, second="#a88658", vary=0.25, bump=0.35, wear=0.5)
    glaze = M.surface("blue glaze", "#2f6590", 0.4, pattern="bricks", scale=4, second="#1f4563", vary=0.25, bump=0.3, wear=0.5)
    white = M.plaster("#e6d9bc")
    apron(2.85, M.surface("river earth", "#b99a68", 0.98, scale=2, vary=0.3, bump=0.3, wear=0), z=0.1, wobble=0.03)

    def stage(w, d, z0, z1, cy, front, side):
        lean = 0.9 if z1 - z0 > 1 else 0.95
        block(w, d, z0, z1, brick, (0, cy), taper=lean)
        # Shallow buttresses, the mark of a Sumerian temple.
        for n, long, off, turn in ((front, w, d, 0), (front, w, d, 180), (side, d, w, 90), (side, d, w, -90)):
            for i in range(n):
                u = ((i + 0.5) / n - 0.5) * long * 0.98
                a = math.radians(turn)
                rows = []
                for z, k in ((z0, 1.0), (z1 - 0.06, lean)):
                    for x, y in ((-0.1, 0.05), (0.1, 0.05), (0.1, -0.05), (-0.1, -0.05)):
                        px, py = u * k + x, -off / 2 * k + y
                        rows.append((px * math.cos(a) - py * math.sin(a), px * math.sin(a) + py * math.cos(a) + cy, z))
                sheet(rows, [(3, 2, 6, 7), (2, 1, 5, 6), (0, 3, 7, 4), (7, 6, 5, 4)], brick)
        tw, td = w * lean, d * lean
        for x, y, a, b in ((0, -td / 2, tw, 0.12), (0, td / 2, tw, 0.12), (-tw / 2, 0, 0.12, td - 0.18), (tw / 2, 0, 0.12, td - 0.18)):
            block(a + 0.1, b + 0.02, z1 - 0.04, z1 + 0.13, pale, (x, cy + y))

    stage(5.2, 3.5, -0.3, 1.55, 0.92, 9, 6)
    stage(3.5, 2.3, 1.55, 2.4, 1.05, 7, 4)
    stage(2.3, 1.6, 2.4, 3.0, 1.12, 5, 3)
    front = 0.92 - 1.75
    # The shrine.
    block(1.35, 0.95, 3.0, 3.85, glaze, (0, 1.15), taper=0.97)
    for x in (-0.6, -0.3, 0.3, 0.6):
        block(0.11, 0.1, 3.0, 3.85, glaze, (x, 0.68))
    box((0.3, 0.08, 0.56), (0, 0.67, 3.28), M.gold(), bevel=0)
    box((0.2, 0.1, 0.48), (0, 0.66, 3.24), shadow(), bevel=0)
    block(1.45, 1.05, 3.85, 3.95, white, (0, 1.15))
    for x in (-0.6, -0.2, 0.2, 0.6):
        for y in (0.7, 1.6):
            block(0.2, 0.12, 3.95, 4.1, white, (x, y))
    for y in (1.0, 1.3):
        for x in (-0.66, 0.66):
            block(0.12, 0.2, 3.95, 4.1, white, (x, y))
    # The middle stair comes straight out, and the other two climb along the front wall.
    stairs(0.85, 1.95, 0.05, 1.62, 13, pale, (0, front - 1.75))
    for s in (-1, 1):
        stairs(0.62, 2.0, 0.05, 1.62, 13, pale, (s * 2.45, front - 0.2), 90 * s)
        for z0, z1, y0, y1 in ((0.05, 1.7, front - 1.8, front + 0.1),):
            x = s * 0.5
            v = [(x - 0.07, y0, -0.3), (x + 0.07, y0, -0.3), (x + 0.07, y1, -0.3), (x - 0.07, y1, -0.3)]
            v += [(x - 0.07, y0, z0 + 0.2), (x + 0.07, y0, z0 + 0.2), (x + 0.07, y1, z1 + 0.18), (x - 0.07, y1, z1 + 0.18)]
            sheet(v, [(0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7), (4, 5, 6, 7)], brick)
        lathe([(0.17, 0), (0.22, 0.2), (0.16, 0.24), (0, 0.24)], M.bronze(), sides=8, at=(s * 0.78, front - 1.55, 0.1))
    # The gatehouse where the stairs meet.
    for x in (-0.52, 0.52):
        block(0.34, 0.6, 1.5, 2.42, brick, (x, front + 0.2))
    block(0.75, 0.55, 2.12, 2.42, glaze, (0, front + 0.2))
    box((0.72, 0.5, 0.05), (0, front + 0.2, 2.1), shadow(), bevel=0)
    block(1.46, 0.68, 2.42, 2.52, white, (0, front + 0.2))
    for i in range(5):
        block(0.16, 0.12, 2.52, 2.65, white, ((i - 2) * 0.31, front - 0.07))
    # Stairs to the upper stages.
    stairs(0.62, 0.7, 1.55, 2.45, 7, pale, (0, -0.62), foot=1.5)
    stairs(0.5, 0.45, 2.4, 3.03, 5, pale, (0, 0.0), foot=2.3)
    for x, y, h, s in ((-2.1, -1.85, 0.95, 3), (2.15, -1.7, 1.1, 5), (-1.5, -2.25, 0.75, 6)):
        palm(x, y, 0.08, h, s, 0.42)
    finish("ziggurat-of-ur")


# https://en.wikipedia.org/wiki/Hanging_Gardens_of_Babylon
def hanging_gardens():
    """Square terraces on arches, trees with deep roots, trailing plants, and water raised to the top."""
    rnd = random.Random(11)
    brick = M.surface("babylon brick", "#cf9f68", 0.92, pattern="bricks", scale=3.2, second="#9a7147", vary=0.28, bump=0.45, wear=0.6)
    glaze = M.surface("lapis glaze", "#2b5f97", 0.35, pattern="bricks", scale=4, second="#1d4470", vary=0.25, bump=0.25, wear=0.4)
    soil = M.surface("garden", "#6c8a42", 0.95, pattern="hammered", scale=3, vary=0.5, bump=0.6, wear=0)
    water = M.surface("water", "#4f9fb5", 0.12, pattern="grain", scale=2, vary=0.25, bump=0.2, wear=0)
    fall = M.surface("falling water", "#b9dde2", 0.25, pattern="thatch", scale=4, second="#6fb2c4", vary=0.2, bump=0.4, wear=0)
    greens = ("#4e7a33", "#66913f", "#3f6b36", "#7d9a45")
    tiers = [(5.3, 0.0, 1.15), (4.1, 0.42, 1.05), (2.95, 0.8, 0.95), (1.75, 1.15, 0.85)]
    z = 0.0
    for t, (w, cy, h) in enumerate(tiers):
        half = w / 2
        low = -0.3 if t == 0 else z - 0.05
        y0, y1 = cy - half, min(cy + half, 2.65)
        bays = (7, 6, 4, 3)[t]
        arcade((-half, y0), (half, y0), z, z + h * 0.84, bays, brick, wide=0.56, high=0.84, deep=0.22)
        arcade((half, y0), (half, y1), z, z + h * 0.84, bays - 1, brick, wide=0.56, high=0.84, deep=0.22)
        arcade((-half, y1), (-half, y0), z, z + h * 0.84, bays - 1, brick, wide=0.56, high=0.84, deep=0.22)
        if t == 0:
            sheet([(-half, y0, low), (half, y0, low), (half, y1, low), (-half, y1, low), (-half, y0, 0), (half, y0, 0), (half, y1, 0), (-half, y1, 0)], [(0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7)], brick)
        sheet([(half, y1, low), (-half, y1, low), (-half, y1, z + h), (half, y1, z + h)], [(0, 1, 2, 3)], brick)
        my, d = (y0 + y1) / 2, y1 - y0
        block(w + 0.1, d + 0.1, z + h * 0.84, z + h * 0.93, glaze, (0, my))
        block(w + 0.04, d + 0.04, z + h * 0.93, z + h, brick, (0, my))
        z += h
        block(w - 0.2, d - 0.2, z - 0.05, z + 0.05, soil, (0, my))
        if t == 3:
            break
        nw, ny = tiers[t + 1][0] / 2, tiers[t + 1][1] - tiers[t + 1][0] / 2
        # Trees along the front and sides of this terrace, clear of the stairs in the middle.
        lane = (y0 + ny) / 2
        for i in range(6 - t):
            x = -half + 0.3 + (w - 0.6) * i / (5 - t)
            if abs(x) < 0.42:
                continue
            if (i + t) % 2:
                palm(x, lane, z, rnd.uniform(0.6, 0.85), i + t * 9, 0.42)
            else:
                bush(x, lane, z + 0.22, rnd.uniform(0.24, 0.32), i + t * 7, rnd.choice(greens), 1.15)
        for s in (-1, 1):
            for i in range(3 - t):
                bush(s * (half + nw) / 2, ny + 0.45 + i * 1.05, z + 0.22, rnd.uniform(0.24, 0.32), i + t * 5 + s, rnd.choice(greens), 1.2)
        # Plants trailing over the edge.
        verts, faces = [], []
        for side in range(3):
            long = w if side == 0 else d
            for i in range(9 if side == 0 else 6):
                u = rnd.uniform(-0.47, 0.47) * long
                if side == 0 and abs(u) < 0.5:
                    continue
                drop, wide = rnd.uniform(0.3, 0.8), rnd.uniform(0.12, 0.26)
                p = (lambda a, o, h: (a, y0 - o, h)) if side == 0 else (lambda a, o, h: (half + o, my + a, h)) if side == 1 else (lambda a, o, h: (-half - o, my - a, h))
                b = len(verts)
                verts += [p(u - wide, -0.1, z + 0.1), p(u + wide, -0.1, z + 0.1), p(u - wide, 0.13, z + 0.02), p(u + wide, 0.13, z + 0.02), p(u - wide * 0.7, 0.16, z - drop * 0.6), p(u + wide * 0.75, 0.16, z - drop * 0.55), p(u + wide * rnd.uniform(-0.4, 0.4), 0.09, z - drop)]
                faces += [(b, b + 2, b + 3, b + 1), (b + 2, b + 4, b + 5, b + 3), (b + 4, b + 6, b + 5)]
        sheet(verts, faces, M.surface("trailing plants", "#5f8d3c", 0.9, pattern="hammered", scale=4, vary=0.5, bump=0.8, wear=0.7))
        # A cascade falls from terrace to terrace on the left, and a stair climbs the middle.
        zn = z + tiers[t + 1][2]
        x = -0.75 + t * 0.1
        sheet([(x - 0.13, ny - 0.1, zn + 0.06), (x + 0.13, ny - 0.1, zn + 0.06), (x + 0.15, ny - 0.17, z + 0.06), (x - 0.15, ny - 0.17, z + 0.06), (x - 0.13, ny + 0.3, zn + 0.07), (x + 0.13, ny + 0.3, zn + 0.07)], [(3, 2, 1, 0), (0, 1, 5, 4)], fall)
        block(0.5, 0.34, z + 0.02, z + 0.08, water, (x, ny - 0.24))
        stairs(0.5, 0.62, z, zn, 7, brick, (0.12, ny - 0.5), foot=z - 0.05)
    # The top pavilion, open on all sides.
    top_y = 1.15
    for x in (-0.55, 0.55):
        for y in (-0.5, 0.5):
            column(x, top_y + y, z, 0.8, 0.075, glaze, 6)
    block(1.45, 1.35, z + 0.83, z + 0.95, brick, (0, top_y))
    bush(0, top_y, z + 1.12, 0.52, 3, greens[1], 0.55)
    for x in (-0.62, 0.62):
        bush(x, top_y - 0.5, z + 1.0, 0.2, 4, greens[0], 0.8)
    # The gate and the screw that lifts river water.
    block(1.0, 0.3, -0.3, 1.35, glaze, (0, -2.62))
    box((0.46, 0.06, 0.8), (0, -2.77, 0.42), shadow(), bevel=0)
    for x in (-0.4, 0.4):
        block(0.3, 0.38, -0.3, 1.6, glaze, (x, -2.62))
        block(0.34, 0.42, 1.6, 1.68, M.gold(), (x, -2.62))
    tube([(2.45, -2.75, 0.1), (2.45, -1.55, 2.2)], 0.12, M.wood("#8a6238"), sides=7)
    finish("hanging-gardens")


# https://en.wikipedia.org/wiki/Parthenon
def parthenon():
    """Eight columns across the front, a painted frieze and sculpted gables, on the rock of the Acropolis."""
    rnd = random.Random(2)
    marble = M.surface("pentelic marble", "#eee3cb", 0.6, scale=3, vary=0.16, bump=0.15, wear=0.4)
    tiles = M.surface("marble tiles", "#ddd2ba", 0.7, pattern="tiles", scale=2.6, second="#a79c86", vary=0.2, bump=0.5, wear=0.5)
    blue = M.surface("frieze blue", "#3f6a94", 0.7, scale=4, vary=0.2, bump=0.1)
    red = M.surface("frieze red", "#a2452f", 0.75, scale=4, vary=0.2, bump=0.1)
    rock = M.surface("acropolis rock", "#a39a86", 0.95, scale=2, vary=0.45, bump=0.8, wear=0.7)
    with group() as g:
        w, l = 2.7, 4.25
        z = 0.5
        for i in range(3):
            block(w + 0.5 - i * 0.16, l + 0.5 - i * 0.16, z + i * 0.09, z + (i + 1) * 0.09, marble)
        block(w + 0.66, l + 0.66, -0.3, z, M.stone("#b7a98b", 2.2))
        z += 0.27
        h, r = 1.35, 0.125
        xs = [(-0.5 + i / 7) * w for i in range(8)]
        ys = [(-0.5 + i / 12) * l for i in range(13)]
        for x in xs:
            for y in (ys[0], ys[-1]):
                column(x, y, z, h, r, marble, 8)
        for y in ys[1:-1]:
            for x in (xs[0], xs[-1]):
                column(x, y, z, h, r, marble, 7)
        for x in xs[1:-1]:
            lathe([(r * 0.85, 0), (r * 0.75, h * 1.04)], marble, sides=6, at=(x, ys[0] + 0.42, z))
        block(w - 0.75, l - 1.25, z, z + h, marble)
        box((0.5, 0.05, 1.05), (0, -(l - 1.25) / 2, z + 0.52), M.wood("#6a4426"), bevel=0)
        z += h + r * 0.45
        block(w + 0.26, l + 0.26, z, z + 0.15, marble)
        block(w + 0.2, l + 0.2, z + 0.15, z + 0.36, red)
        # Triglyphs between the carved panels.
        for i in range(15):
            x = (-0.5 + i / 14) * (w + 0.12)
            for s in (-1, 1):
                block(0.1, 0.06, z + 0.15, z + 0.36, blue, (x, s * (l + 0.22) / 2))
        for i in range(1, 24):
            y = (-0.5 + i / 24) * (l + 0.12)
            for s in (-1, 1):
                block(0.06, 0.1, z + 0.15, z + 0.36, blue, (s * (w + 0.22) / 2, y))
        z += 0.36
        block(w + 0.42, l + 0.42, z, z + 0.08, marble)
        z += 0.08
        rise = 0.62
        pitched(w + 0.42, l + 0.1, z, rise, tiles, along="y", ends=blue)
        hw, hl = (w + 0.42) / 2, (l + 0.42) / 2
        for s in (-1, 1):
            # The raking edge of the gable, the gods inside it, and an ornament at each corner.
            for k in (-1, 1):
                a, b = V((k * (hw + 0.03), s * hl, z + 0.02)), V((0, s * hl, z + rise + 0.05))
                d = b - a
                up = V((0, 0, 0.09))
                back = V((0, -s * 0.24, 0))
                v = [a, b, b + up, a + up, a + back, b + back, b + up + back, a + up + back]
                custom(v, [(0, 1, 2, 3), (7, 6, 5, 4), (3, 2, 6, 7), (0, 4, 5, 1), (0, 3, 7, 4), (1, 5, 6, 2)], marble)
                ball((0.07, 0.05, 0.12), (k * hw, s * hl, z + 0.17), M.gold(), detail=1)
            for i in range(-4, 5):
                tall = 0.42 * (1 - abs(i) / 5.2)
                x = i * 0.27 + rnd.uniform(-0.03, 0.03)
                loft([((x, s * (hl - 0.1), z), 0.085, 0.06), ((x + 0.02, s * (hl - 0.09), z + tall * 0.7), 0.07, 0.05), ((x, s * (hl - 0.08), z + tall), 0.03, 0.03)], marble, sides=5)
            lathe([(0.05, 0), (0.11, 0.14), (0.04, 0.3), (0, 0.32)], M.gold(), sides=6, at=(0, s * hl, z + rise + 0.1))
    moved(g.parts, (0, 0, 0), 27, 0.92)
    crag((5.3, 5.3, 0.74), (0, 0, -0.3), rock, (9, 9, 2), 0.22, 3, 1.1, crop=lambda p: V((max(-2.75, min(p.x, 2.75)), max(-2.75, min(p.y, 2.75)), min(p.z, 0.47))))
    # The bare hilltop breaks out as steps and boulders, with a few olives.
    for x, y, s in ((-2.35, -1.9, 0.38), (1.9, -2.3, 0.42), (2.35, 1.2, 0.35), (-1.2, -2.5, 0.28)):
        blob((s, s * 0.85, s * 0.7), (x, y, 0.15), rock, detail=2, rough=0.5, seed=int(s * 100))
    for x, y in ((-2.2, -1.2), (2.3, -1.7), (-2.35, 2.0)):
        bush(x, y, 0.75, 0.24, 5, "#74834f")
    finish("parthenon")


# https://en.wikipedia.org/wiki/Library_of_Alexandria
def great_library():
    """No picture of it survives. This follows what was written: a colonnaded walk and garden, a hall of scrolls
    and the round domed dining hall of the Mouseion."""
    rnd = random.Random(6)
    stone = M.surface("alexandrian limestone", "#e6d5ad", 0.75, pattern="bricks", scale=1.7, second="#c3b088", vary=0.16, bump=0.25, wear=0.5)
    marble = M.surface("library marble", "#efe6d2", 0.6, scale=3, vary=0.12, bump=0.12, wear=0.4)
    roof = M.roof_tiles("#b5623d", 2.8)
    copper = M.surface("dome bronze", "#6f9484", 0.55, 0.2, pattern="tiles", scale=2.0, second="#4c6d60", vary=0.25, bump=0.4, wear=0.6)
    shelf = M.surface("scroll shelves", "#d9bf86", 0.8, pattern="bricks", scale=9, second="#5a3b22", vary=0.3, bump=0.6, wear=0)
    block(5.4, 5.3, -0.3, 0.14, marble)
    block(5.1, 5.0, 0.14, 0.26, stone, (0, 0.05))
    z = 0.26
    # The hall of scrolls: a tall nave with lower aisles, open at the front so the shelves show.
    block(3.3, 1.75, z, z + 1.75, stone, (0.75, 1.55))
    pitched(3.6, 2.05, z + 1.75, 0.35, roof, (0.75, 1.55), ends=stone)
    block(2.9, 0.95, z + 1.75, z + 2.75, stone, (0.75, 1.55))
    for i in range(6):
        box((0.26, 0.05, 0.46), (0.75 - 1.15 + i * 0.46, 1.07, z + 2.36), shadow(), bevel=0)
    block(3.1, 1.12, z + 2.75, z + 2.85, marble, (0.75, 1.55))
    pitched(3.2, 1.25, z + 2.85, 0.5, roof, (0.75, 1.55), ends=marble)
    box((2.7, 0.04, 1.3), (0.75, 0.66, z + 0.72), shelf, bevel=0)
    box((0.5, 0.06, 1.2), (0.75, 0.65, z + 0.6), shadow(), bevel=0)
    # Its porch, with a gable in the middle.
    px = [0.75 - 1.5 + i * 0.6 for i in range(6)]
    for x in px:
        column(x, 0.1, z, 1.45, 0.11, marble, 8)
    block(3.35, 0.8, z + 1.5, z + 1.72, marble, (0.75, 0.32))
    pitched(1.75, 0.98, z + 1.72, 0.5, roof, (0.75, 0.3), along="y", ends=marble)
    lathe([(0.17, -0.02), (0.17, 0.02), (0, 0.03)], M.gold(), sides=10, at=(0.75, -0.2, z + 1.92), axis=(0, -1, 0))
    block(3.5, 1.0, z - 0.05, z + 0.07, marble, (0.75, 0.2))
    # The round dining hall with its high dome.
    cx, cy = -1.72, 1.45
    lathe([(0.98, 0), (0.98, 1.5), (1.08, 1.52), (1.08, 1.66), (0.9, 1.68), (0.9, 1.98), (0.97, 2.0), (0.97, 2.08)], stone, sides=18, at=(cx, cy, z), smooth=False)
    lathe([(0.96, 2.06), (0.9, 2.35), (0.72, 2.68), (0.42, 2.92), (0.12, 3.0), (0.12, 3.12), (0, 3.2)], copper, sides=18, at=(cx, cy, z))
    lathe([(0.0, 0.0), (0.07, 0.05), (0.03, 0.14), (0, 0.32)], M.gold(), sides=6, at=(cx, cy, z + 3.15))
    for k in range(7):
        a = math.radians(188 + k * 27.5)
        column(cx + math.cos(a) * 1.02, cy + math.sin(a) * 1.02, z, 1.42, 0.075, marble, 6)
    box((0.42, 0.06, 0.95), (cx, cy - 1.0, z + 0.48), shadow(), bevel=0)
    # The covered walk round the garden.
    for s in (-1, 1):
        for i in range(5):
            column(s * 2.15, -2.05 + i * 0.5, z, 0.85, 0.075, marble, 6)
        block(0.1, 2.35, z, z + 0.88, stone, (s * 2.52, -1.1))
        block(0.6, 2.5, z + 0.88, z + 0.98, marble, (s * 2.33, -1.1))
        pitched(0.68, 2.55, z + 0.98, 0.22, roof, (s * 2.33, -1.1), along="y", ends=marble)
    for x in (-1.75, -1.3, -0.85, 0.85, 1.3, 1.75):
        column(x, -2.35, z, 0.85, 0.075, marble, 6)
    for s in (-1, 1):
        block(1.3, 0.46, z + 0.88, z + 0.98, marble, (s * 1.36, -2.32))
        pitched(1.34, 0.52, z + 0.98, 0.2, roof, (s * 1.36, -2.32), ends=marble)
    # Garden: grass, a pool, trees, and a scholar in bronze.
    block(3.5, 1.35, z, z + 0.04, M.surface("lawn", "#7c9a4b", 0.95, scale=3, vary=0.35, bump=0.4, wear=0), (0, -1.35))
    block(0.6, 1.4, z, z + 0.06, marble, (0, -1.35))
    block(0.9, 0.62, z, z + 0.14, marble, (0, -1.35))
    block(0.74, 0.46, z + 0.1, z + 0.15, M.surface("pool", "#4c97ab", 0.15, scale=2, vary=0.2, bump=0.1, wear=0), (0, -1.35))
    for x, y in ((-1.35, -1.65), (1.35, -1.65), (-1.35, -1.0), (1.35, -1.0)):
        palm(x, y, z, rnd.uniform(0.95, 1.15), int(x * 10 + y * 7), 0.45)
    for x in (-0.8, 0.8):
        bush(x, -1.35, z + 0.14, 0.2, 2, "#4f7a38")
    for x in (-0.72, 2.22):
        block(0.3, 0.3, z - 0.1, z + 0.35, marble, (x, -0.42))
        loft([((x, -0.42, z + 0.33), 0.12, 0.1), ((x, -0.42, z + 0.6), 0.09, 0.08), ((x, -0.42, z + 0.78), 0.12, 0.08), ((x, -0.42, z + 0.86), 0.04, 0.04)], M.bronze(), sides=7)
        ball((0.06, 0.07, 0.08), (x, -0.43, z + 0.93), M.bronze(), detail=2)
    finish("great-library")


# https://en.wikipedia.org/wiki/Lighthouse_of_Alexandria
def lighthouse():
    """A square tower, an eight-sided one and a round one, with Tritons on the corners and Zeus above the fire."""
    stone = M.surface("pharos stone", "#e7dcc0", 0.75, pattern="bricks", scale=2.2, second="#c2b491", vary=0.18, bump=0.3, wear=0.55)
    trim = M.surface("pharos trim", "#f0e8d4", 0.6, scale=3, vary=0.12, bump=0.1, wear=0.4)
    granite = M.surface("aswan granite", "#b98a74", 0.6, scale=6, vary=0.35, bump=0.2)
    rock = M.surface("shore rock", "#9c8e74", 0.95, scale=2, vary=0.45, bump=0.8, wear=0.7)
    fire = M.surface("beacon fire", "#ffb03a", 0.6, pattern="thatch", scale=5, second="#ff8a24", vary=0.1, bump=0, wear=0, glow=2)
    crag((5.1, 5.0, 0.62), (0, 0.05, -0.3), rock, (8, 8, 2), 0.3, 5, 1.0, crop=lambda p: V((p.x, p.y, min(p.z, 0.3))))
    # A walled court with corner turrets.
    c = 1.95
    block(2 * c, 2 * c, 0.0, 0.62, stone, (0, 0.2))
    for x0, y0, x1, y1 in ((-c, -c, c, -c), (c, -c, c, c), (c, c, -c, c), (-c, c, -c, -c)):
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2 + 0.2
        side = abs(x1 - x0) < 0.1
        block(0.16 if side else 2 * c, 2 * c if side else 0.16, 0.6, 0.86, trim, (mx * 0.98, 0.2 + (my - 0.2) * 0.98))
    for x in (-c, c):
        for y in (-c, c):
            block(0.5, 0.5, 0.0, 1.05, stone, (x, y + 0.2), taper=0.92)
            pitched(0.56, 0.56, 1.05, 0.2, trim, (x, y + 0.2))
    # The first storey, with rows of small windows.
    b, t, z0, z1 = 1.3, 1.08, 0.62, 3.95
    block(2 * b + 0.24, 2 * b + 0.24, z0, z0 + 0.22, granite, (0, 0.2))
    block(2 * b, 2 * b, z0, z1, stone, (0, 0.2), taper=t / b)
    for row in range(5):
        f = 0.17 + row * 0.17
        off = b + (t - b) * f
        z = z0 + (z1 - z0) * f
        for i in range(4):
            u = (-0.75 + i * 0.5) * off
            box((0.15, 0.05, 0.27), (u, 0.2 - off, z), shadow(), bevel=0)
            for s in (-1, 1):
                box((0.05, 0.15, 0.27), (s * off, 0.2 + u, z), shadow(), bevel=0)
    block(2 * t + 0.2, 2 * t + 0.2, z1 - 0.12, z1 + 0.06, trim, (0, 0.2))
    for x, y, w, d in ((0, -t, 2 * t + 0.16, 0.1), (0, t, 2 * t + 0.16, 0.1), (-t, 0, 0.1, 2 * t - 0.12), (t, 0, 0.1, 2 * t - 0.12)):
        block(w, d, z1, z1 + 0.26, trim, (x, y + 0.2))
    for x in (-t, t):
        for y in (-t, t):
            # Tritons, blowing their shells.
            loft([((x, y + 0.2, z1 + 0.2), 0.17, 0.17), ((x, y + 0.2, z1 + 0.36), 0.1, 0.1), ((x, y + 0.2, z1 + 0.6), 0.12, 0.09), ((x, y + 0.2, z1 + 0.68), 0.05, 0.05)], M.bronze(), sides=6)
            ball(0.075, (x, y + 0.2, z1 + 0.76), M.bronze(), detail=1)
            s = 1 if x > 0 else -1
            tube([(x + s * 0.06, y + 0.1, z1 + 0.7), (x + s * 0.3, y + (0.1 if y < 0 else 0.4), z1 + 0.86)], [0.02, 0.06], M.bronze(), sides=5)
    # The eight-sided storey.
    z = z1 + 0.02
    prism(ngon(0.82, 8, math.pi / 8), z, z + 1.95, stone, (0, 0.2), taper=0.88)
    for row in range(3):
        for k in range(8):
            a = k * math.pi / 4
            r = 0.76 * (1 - 0.12 * (0.2 + row * 0.3)) + 0.005
            if math.sin(a) < 0.5:
                box((0.13, 0.05, 0.26), (math.cos(a) * r, 0.2 + math.sin(a) * r, z + 0.4 + row * 0.58), shadow(), turn=(0, 0, math.degrees(a) + 90), bevel=0)
    prism(ngon(0.86, 8, math.pi / 8), z + 1.9, z + 2.08, trim, (0, 0.2))
    # The round storey and the lantern.
    z += 2.08
    lathe([(0.5, 0), (0.46, 0.85), (0.6, 0.9), (0.6, 1.0), (0, 1.0)], stone, sides=14, at=(0, 0.2, z), smooth=False)
    z += 1.0
    lathe([(0.2, 0), (0.3, 0.12), (0.26, 0.14), (0, 0.14)], M.bronze(), sides=10, at=(0, 0.2, z))
    loft([((0, 0.2, z + 0.1), 0.25, 0.25), ((0.02, 0.17, z + 0.35), 0.27, 0.27), ((-0.03, 0.18, z + 0.6), 0.16, 0.16), ((0, 0.2, z + 0.8), 0.01, 0.01)], fire, sides=8)
    for k in range(6):
        a = (k + 0.5) / 6 * math.tau
        tube([(math.cos(a) * 0.46, 0.2 + math.sin(a) * 0.46, z), (math.cos(a) * 0.46, 0.2 + math.sin(a) * 0.46, z + 0.84)], 0.05, trim, sides=6, caps=False)
    lathe([(0, 0.82), (0.56, 0.82), (0.56, 0.92), (0.42, 1.04), (0.18, 1.12), (0, 1.13)], trim, sides=14, at=(0, 0.2, z))
    z += 1.1
    # Zeus on the summit, one arm out with a staff.
    y = 0.2
    loft([((0, y, z), 0.12, 0.1), ((0, y, z + 0.3), 0.09, 0.075), ((0, y, z + 0.5), 0.12, 0.08), ((0, y, z + 0.58), 0.045, 0.045)], M.gold(), sides=8)
    ball((0.065, 0.07, 0.08), (0, y, z + 0.66), M.gold(), detail=2)
    tube([(-0.1, y, z + 0.52), (-0.24, y - 0.04, z + 0.46), (-0.26, y - 0.08, z + 0.6)], 0.028, M.gold(), sides=5)
    tube([(-0.26, y - 0.08, z + 0.02), (-0.26, y - 0.08, z + 0.84)], 0.018, M.gold(), sides=4)
    tube([(0.1, y, z + 0.52), (0.16, y - 0.02, z + 0.34)], 0.028, M.gold(), sides=5)
    # The ramp on arches that leads up to the door.
    v = [(-0.36, -2.65, 0.1), (0.36, -2.65, 0.1), (0.36, -1.1, 1.5), (-0.36, -1.1, 1.5), (-0.36, -2.65, -0.3), (0.36, -2.65, -0.3), (0.36, -1.1, -0.3), (-0.36, -1.1, -0.3)]
    sheet(v, [(0, 1, 2, 3), (4, 5, 1, 0), (5, 6, 2, 1), (7, 4, 0, 3)], stone)
    for s in (-1, 1):
        box((0.04, 0.34, 0.6), (s * 0.355, -1.42, 0.72), shadow(), bevel=0)
        box((0.04, 0.24, 0.3), (s * 0.355, -1.85, 0.45), shadow(), bevel=0)
        tube([(s * 0.34, -2.62, 0.2), (s * 0.34, -1.12, 1.58)], 0.05, trim, sides=4)
    block(0.8, 0.2, 1.2, 2.35, granite, (0, -1.08))
    box((0.42, 0.06, 0.75), (0, -1.19, 1.86), shadow(), bevel=0)
    finish("lighthouse-of-alexandria")


# https://en.wikipedia.org/wiki/Colossus_of_Rhodes
def colossus():
    """Helios in bronze on white marble beside the harbour, shading his eyes as on a relief found nearby.
    He never stood astride the harbour mouth: that is a medieval story."""
    skin = M.surface("colossus bronze", "#bd8443", 0.38, 0.75, pattern="hammered", scale=3.5, vary=0.3, bump=0.12, wear=0.8)
    cloth = M.surface("cast drapery", "#b08850", 0.5, 0.5, pattern="thatch", scale=2.2, second="#6d5230", vary=0.3, bump=0.5, wear=0.9)
    marble = M.surface("white marble", "#eee8da", 0.6, pattern="bricks", scale=1.4, second="#cfc7b4", vary=0.12, bump=0.2, wear=0.5)
    quay = M.stone("#b8a988", 1.8)
    sea = M.surface("harbour water", "#3f8c9d", 0.12, pattern="hammered", scale=1.6, vary=0.25, bump=0.3, wear=0)
    with group() as g:
        # Legs, the weight on his right one.
        tube([(-0.1, 0.0, 1.0), (-0.115, -0.015, 0.84), (-0.115, -0.03, 0.55), (-0.115, 0.0, 0.42), (-0.112, 0.025, 0.32), (-0.11, 0.02, 0.08)], [0.115, 0.112, 0.07, 0.068, 0.078, 0.046], skin, sides=9)
        tube([(0.1, 0.0, 1.0), (0.125, -0.06, 0.82), (0.155, -0.12, 0.55), (0.165, -0.065, 0.42), (0.17, -0.02, 0.32), (0.18, 0.05, 0.1)], [0.115, 0.11, 0.07, 0.068, 0.076, 0.046], skin, sides=9)
        for x, y in ((-0.11, 0.0), (0.18, 0.02)):
            loft([((x, y + 0.08, 0.05), 0.045, 0.045, (0, -1, 0)), ((x, y - 0.03, 0.055), 0.058, 0.055, (0, -1, 0)), ((x * 1.05, y - 0.15, 0.035), 0.06, 0.035, (0, -1, 0)), ((x * 1.07, y - 0.22, 0.025), 0.035, 0.02, (0, -1, 0))], skin, sides=7)
        # Chest and belly.
        loft([((0, 0, 0.93), 0.17, 0.13), ((0, 0, 1.03), 0.172, 0.125), ((0.005, -0.005, 1.13), 0.15, 0.11), ((0.008, -0.012, 1.27), 0.185, 0.13), ((0.008, -0.01, 1.38), 0.22, 0.135), ((0.005, 0, 1.46), 0.2, 0.11), ((0, 0, 1.53), 0.075, 0.072), ((0, -0.01, 1.62), 0.062, 0.066)], skin, sides=14, power=2.4)
        for s in (-1, 1):
            ball((0.115, 0.034, 0.085), (s * 0.098 + 0.008, -0.105, 1.36), skin, detail=2)
            ball((0.088, 0.09, 0.1), (s * 0.215, 0, 1.415), skin, detail=2)
        for s in (-1, 1):
            for z in (1.12, 1.19, 1.26):
                ball((0.04, 0.022, 0.034), (s * 0.04 + 0.006, -0.102 - (z - 1.12) * 0.12, z), skin, detail=1)
        # Head, curls and the crown of the sun.
        loft([((0, -0.035, 1.585), 0.045, 0.05), ((0, -0.03, 1.64), 0.086, 0.1), ((0, -0.015, 1.72), 0.1, 0.122), ((0, 0, 1.8), 0.092, 0.115), ((0, 0.005, 1.86), 0.04, 0.05)], skin, sides=10)
        loft([((0, -0.13, 1.735), 0.012, 0.01), ((0, -0.152, 1.69), 0.02, 0.016), ((0, -0.128, 1.675), 0.014, 0.01)], skin, sides=5)
        blob((0.135, 0.145, 0.12), (0, 0.035, 1.79), cloth, detail=2, rough=0.45, scale=3.5, seed=2)
        ring = [(math.cos(a) * 0.135, 0.01 + math.sin(a) * 0.15, 1.8) for a in [k / 12 * math.tau for k in range(13)]]
        tube(ring, 0.02, M.gold(), sides=4, caps=False)
        for k in range(9):
            a = math.radians(-14 + k * 26)
            d = V((math.cos(a), 0.1, math.sin(a) * 0.95 + 0.18))
            p = V((math.cos(a) * 0.12, -0.03, 1.8 + max(0, math.sin(a)) * 0.08))
            tube([p, p + d.normalized() * 0.27], [0.026, 0.004], M.gold(), sides=4)
        # His right hand shades his eyes, and the left carries the cloak.
        tube([(-0.23, 0, 1.43), (-0.33, -0.04, 1.5), (-0.45, -0.1, 1.6), (-0.33, -0.17, 1.71), (-0.2, -0.205, 1.79)], [0.078, 0.07, 0.054, 0.052, 0.036], skin, sides=8)
        box((0.17, 0.085, 0.028), (-0.115, -0.215, 1.805), skin, turn=(-10, 8, 14), bevel=0.01)
        tube([(0.235, 0, 1.43), (0.29, 0.03, 1.3), (0.34, 0.05, 1.16), (0.37, -0.05, 1.08), (0.385, -0.17, 1.04)], [0.078, 0.07, 0.054, 0.054, 0.038], skin, sides=8)
        ball((0.045, 0.055, 0.045), (0.39, -0.2, 1.035), skin, detail=2)
        # Drapery: round the hips, over the arm to the ground, and down his back. It also holds the statue up.
        loft([((0, 0, 1.04), 0.182, 0.138), ((0, -0.005, 0.95), 0.2, 0.155), ((0.015, -0.035, 0.82), 0.235, 0.185), ((0.025, -0.05, 0.7), 0.255, 0.205)], cloth, sides=14)
        tube([(-0.17, -0.09, 1.02), (0, -0.155, 0.99), (0.17, -0.09, 1.05)], 0.034, cloth, sides=6)
        loft([((0.36, -0.04, 1.14), 0.05, 0.08), ((0.38, -0.03, 1.08), 0.1, 0.13), ((0.395, 0.0, 0.8), 0.1, 0.12), ((0.4, 0.04, 0.4), 0.1, 0.13), ((0.41, 0.07, 0.0), 0.14, 0.17)], cloth, sides=9)
        for x in (0.32, 0.4, 0.48):
            tube([(x, -0.13, 1.08), (x + 0.005, -0.11, 0.8), (x + 0.01, -0.075, 0.4), (x * 1.06, -0.085, 0.0)], [0.02, 0.034, 0.034, 0.045], cloth, sides=5)
        loft([((0.02, 0.1, 1.47), 0.2, 0.045), ((0.03, 0.15, 1.2), 0.21, 0.045), ((0.05, 0.17, 0.6), 0.24, 0.06), ((0.07, 0.18, 0.0), 0.29, 0.08)], cloth, sides=10, power=3)
    moved(g.parts, (-0.05, 0.45, 2.1), 0, 2.85)
    # The marble base, on its own pier.
    cy = 0.5
    for r0, z0, z1, k in ((1.85, -0.3, 0.45, 1), (1.62, 0.45, 0.68, 1), (1.42, 0.68, 1.8, 0.93), (1.52, 1.8, 1.96, 1), (1.4, 1.96, 2.12, 1)):
        prism(ngon(r0, 8, math.pi / 8), z0, z1, marble, (0, cy), taper=k)
    box((0.95, 0.05, 0.42), (0, cy - 1.27, 1.22), M.bronze(), turn=(-5, 0, 0), bevel=0.02)
    # The harbour round it, inside a stone quay.
    q = 2.7
    sheet([(-q, -q, 0.06), (q, -q, 0.06), (q, q, 0.06), (-q, q, 0.06)], [(0, 1, 2, 3)], sea)
    for x, y, w, d in ((0, q - 0.15, 2 * q, 0.3), (-q + 0.15, 0, 0.3, 2 * q - 0.6), (q - 0.15, 0, 0.3, 2 * q - 0.6), (-1.75, -q + 0.15, 1.9, 0.3), (1.75, -q + 0.15, 1.9, 0.3)):
        block(w, d, -0.3, 0.3, quay, (x, y))
    for x in (-0.95, 0.95):
        lathe([(0.24, -0.3), (0.2, 0.75), (0.27, 0.78), (0.27, 0.86), (0, 0.86)], quay, sides=9, at=(x, -q + 0.17, 0), smooth=False)
        loft([((x, -q + 0.17, 0.85), 0.1, 0.1), ((x, -q + 0.17, 1.0), 0.08, 0.08), ((x, -q + 0.17, 1.12), 0.01, 0.01)], M.surface("quay fire", "#ffa53a", 0.6, vary=0.1, bump=0, wear=0), sides=6)
    # A trading ship comes in, which shows how big he is.
    with group() as ship:
        hull = M.wood("#7a4f2c")
        loft([((0, -0.62, 0.2), 0.015, 0.05, (0, 1, 0)), ((0, -0.35, 0.1), 0.13, 0.11, (0, 1, 0)), ((0, 0.1, 0.09), 0.17, 0.12, (0, 1, 0)), ((0, 0.42, 0.13), 0.1, 0.12, (0, 1, 0)), ((0, 0.6, 0.28), 0.015, 0.05, (0, 1, 0))], hull, sides=8)
        tube([(0, 0, 0.1), (0, 0, 0.92)], 0.02, hull, sides=5)
        sail = M.linen("#e3d3ac")
        loft([((0, -0.03, 0.86), 0.3, 0.02), ((0, -0.13, 0.58), 0.31, 0.02), ((0, -0.05, 0.3), 0.27, 0.02)], sail, sides=8, power=6)
    moved(ship.parts, (0.95, -1.75, 0.02), -62, 1.0)
    finish("colossus-of-rhodes")


# https://en.wikipedia.org/wiki/Great_Wall_of_China
def great_wall():
    """A Ming stretch, like the one at Jinshanling: brick on a stone footing, riding a ridge between watchtowers."""
    rnd = random.Random(9)
    brick = M.surface("ming brick", "#b3a184", 0.93, pattern="bricks", scale=3.6, second="#857660", vary=0.3, bump=0.5, wear=0.7)
    footing = M.stone("#a59b88", 2.4)
    grass = M.surface("ridge scrub", "#6e8545", 0.97, scale=1.6, vary=0.5, bump=0.7, wear=0.3, second="#8d7c55")
    rock = M.surface("ridge rock", "#8f8673", 0.95, scale=2, vary=0.45, bump=0.8, wear=0.7)
    line = lambda x: 0.75 * math.sin(x * 1.25 + 0.5) + 0.15
    ridge = lambda x: 0.35 + 1.55 * math.exp(-(((x - 1.05) / 0.95) ** 2)) + 0.75 * math.exp(-(((x + 1.95) / 0.8) ** 2))
    # The hill.
    nx, ny = 18, 14
    span = lambda x: 2.7 * (1 - 0.18 * (abs(x) / 2.7) ** 3)
    verts, faces = [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x = (i / nx - 0.5) * 5.4
            y = (j / ny - 0.5) * 2 * span(x)
            away = abs(y - line(x))
            t = max(0.0, min(1.0, (away - 0.45) / 1.9))
            fall = (1 - t) ** 1.7
            edge = min(1.0, (1 - abs(y) / span(x)) * 6)
            z = ridge(x) * fall + (noise.noise(V((x * 1.6, y * 1.6, 2))) * 0.22 * min(1, away)) * edge + 0.05
            verts.append((x, y, -0.3 if j in (0, ny) else max(z, 0.03)))
    row = nx + 1
    faces = [(j * row + i, j * row + i + 1, (j + 1) * row + i + 1, (j + 1) * row + i) for j in range(ny) for i in range(nx)]
    sheet(verts, faces, grass, True)
    for i in (0, nx):
        ring = [verts[j * row + i] for j in range(ny + 1)]
        n = len(ring)
        side = ring + [(ring[0][0], p[1], -0.3) for p in ring]
        f = [(j, n + j, n + j + 1, j + 1) if i else (j + 1, n + j + 1, n + j, j) for j in range(n - 1)]
        sheet(side, f, rock)
    # The wall: footing, brick face, walkway and a parapet on each side.
    steps = 24
    half, tall = 0.36, 0.82
    path = []
    for i in range(steps + 1):
        x = -2.42 + 4.84 * i / steps
        d = V((1, (line(x + 0.01) - line(x - 0.01)) / 0.02, 0)).normalized()
        path.append((V((x, line(x), 0)), V((-d.y, d.x, 0)), ridge(x) + tall))
    # Across one side: footing, face, outer parapet, its top, inside, and half the walkway.
    shape = [(half + 0.1, -tall - 0.9), (half + 0.07, -tall * 0.55), (half + 0.03, -tall * 0.55), (half, 0.13), (half - 0.09, 0.13), (half - 0.09, 0.0), (0, 0.0)]
    for s in (-1, 1):
        for a, b, mat in ((0, 2, footing), (2, 6, brick)):
            v, f = [], []
            k = b - a + 1
            for c, side, z in path:
                v += [c + side * s * o + V((0, 0, z + h)) for o, h in shape[a : b + 1]]
            for i in range(steps):
                for j in range(k - 1):
                    q = (i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1)
                    f.append(q if s < 0 else q[::-1])
            sheet(v, f, mat)
        # The cut ends of the wall.
        for (c, side, z), way in ((path[0], -1), (path[-1], 1)):
            v = [c + side * s * o + V((0, 0, z + h)) for o, h in shape[2:] + [(0, -tall - 0.9), shape[0]]]
            o = sheet(v, [tuple(range(len(v)))], brick)
            if o.data.polygons[0].normal.x * way < 0:
                o.data.polygons[0].flip()
        for i in range(30):
            u = (i + 0.5) / 30 * steps
            k = min(int(u), steps - 1)
            (c0, s0, z0), (c1, _, z1) = path[k], path[k + 1]
            c, z = c0.lerp(c1, u - k), z0 + (z1 - z0) * (u - k)
            p = c + s0 * s * (half - 0.045)
            block(0.11, 0.09, z + 0.1, z + 0.3, brick, (p.x, p.y), math.degrees(math.atan2(-s0.x, s0.y)))
    # Watchtowers.
    grey = M.roof_tiles("#6d6a63", 3.0)

    def tower(x, w, h, roofed):
        with group() as g:
            z = 0.0
            block(w * 1.1, w * 1.1, -1.7, -0.45, footing, taper=0.97)
            r = w / 2
            for p, q in (((-r, -r), (r, -r)), ((r, -r), (r, r)), ((r, r), (-r, r)), ((-r, r), (-r, -r))):
                arcade(p, q, -0.5, h, 3, brick, wide=0.4, high=0.86, deep=0.12, sill=0.62)
            block(w + 0.14, w + 0.14, h, h + 0.1, footing)
            for i in range(5):
                for a in (-1, 1):
                    u = (i / 4 - 0.5) * w
                    block(0.17, 0.1, h + 0.1, h + 0.34, brick, (u, a * r))
                    if 0 < i < 4:
                        block(0.1, 0.17, h + 0.1, h + 0.34, brick, (a * r, u))
            if roofed:
                block(w * 0.52, w * 0.4, h + 0.1, h + 0.58, M.surface("red lacquer", "#8e3b2b", 0.7, vary=0.2, bump=0.1))
                pitched(w * 0.72, w * 0.62, h + 0.58, 0.3, grey, ends=brick)
                for a in (-1, 1):
                    tube([(-w * 0.38, a * w * 0.31, h + 0.62), (0, a * w * 0.31, h + 0.57), (w * 0.38, a * w * 0.31, h + 0.62)], 0.03, grey, sides=4)
                tube([(-w * 0.38, 0, h + 0.93), (0, 0, h + 0.87), (w * 0.38, 0, h + 0.93)], 0.04, grey, sides=4)
        slope = math.degrees(math.atan2(line(x + 0.01) - line(x - 0.01), 0.02))
        moved(g.parts, (x, line(x), ridge(x) + tall), slope)

    tower(1.05, 1.25, 0.95, True)
    tower(-1.8, 1.05, 0.75, False)
    for i in range(24):
        x = rnd.uniform(-2.4, 2.4)
        s = rnd.choice((-1, -1, 1))
        y = line(x) + s * rnd.uniform(0.85, 2.2)
        if abs(y) > 2.2:
            continue
        t = max(0.0, (abs(y - line(x)) - 0.45) / 1.9)
        z = ridge(x) * (1 - t) ** 1.7
        if i % 4 == 0:
            blob((0.3, 0.24, 0.22), (x, y, z), rock, detail=2, rough=0.5, seed=i)
        else:
            bush(x, y, z + 0.12, rnd.uniform(0.17, 0.25), i, rnd.choice(("#4f7038", "#5f7f3c", "#8a7a3a")), 1.15)
    finish("great-wall")


# https://en.wikipedia.org/wiki/Terracotta_Army
def terracotta_army():
    """Pit 1: ranks of soldiers between walls of rammed earth, a chariot team, and part of the timber roof."""
    rnd = random.Random(14)
    earth = M.surface("rammed earth", "#a97f52", 0.97, pattern="planks", scale=1.2, vary=0.3, bump=0.4, wear=0.6)
    floor = M.surface("pit floor", "#b8946a", 0.95, pattern="bricks", scale=3, second="#8e6f4c", vary=0.25, bump=0.3, wear=0)
    timber = M.wood("#6e4c30")
    mats = M.surface("reed mats", "#b99a5e", 0.95, pattern="weave", scale=4, vary=0.3, bump=0.5)
    clays = [M.surface(f"fired clay {c}", c, 0.88, scale=4, vary=0.3, bump=0.35, wear=0.7) for c in ("#d3a27c", "#c2916c", "#dcb594")]
    armour = [M.surface(f"clay armour {c}", c, 0.85, pattern="scales", scale=7, vary=0.25, bump=0.7, wear=0.8) for c in ("#b98a69", "#a9957f")]
    block(5.36, 5.26, -0.3, 0.12, floor)
    # The sides of the pit, lower at the front so that the ranks can be seen.
    for x in (-1, 1):
        v = [(x * 2.7, -2.65, -0.3), (x * 2.7, 2.65, -0.3), (x * 2.7, 2.65, 1.25), (x * 2.7, -2.65, 0.55), (x * 2.35, -2.65, 0.1), (x * 2.35, 2.65, 0.1), (x * 2.42, 2.65, 1.25), (x * 2.42, -2.65, 0.55)]
        custom(v, [(0, 1, 2, 3), (4, 5, 6, 7), (3, 2, 6, 7), (0, 3, 7, 4), (1, 5, 6, 2)], earth)
    block(4.86, 0.28, 0.0, 1.24, earth, (0, 2.5))
    lanes = 5
    wide = 4.7 / lanes
    for i in range(1, lanes):
        x = -2.35 + i * wide
        v = [(x - 0.13, -2.2, 0.1), (x + 0.13, -2.2, 0.1), (x + 0.13, 2.4, 0.1), (x - 0.13, 2.4, 0.1), (x - 0.09, -2.12, 0.42), (x + 0.09, -2.12, 0.42), (x + 0.09, 2.4, 0.95), (x - 0.09, 2.4, 0.95)]
        sheet(v, [(0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7), (4, 5, 6, 7)], earth)

    def soldier(x, y, kind):
        clay = clays[rnd.randrange(3)]
        with group() as g:
            loft([((0, 0, 0), 0.09, 0.075), ((0, 0, 0.3), 0.085, 0.07), ((0, 0, 0.5), 0.1, 0.08)], clay, sides=6, caps=False)
            loft([((0, 0, 0.3), 0.135, 0.108), ((0, 0, 0.56), 0.104, 0.085), ((0, -0.004, 0.75), 0.138, 0.092), ((0, 0, 0.82), 0.045, 0.045)], armour[kind % 2] if kind else clay, sides=6, caps=False)
            loft([((0, -0.005, 0.8), 0.045, 0.048), ((0, -0.01, 0.88), 0.064, 0.072), ((0.01, 0.006, 1.02), 0.034, 0.036)], clays[2], sides=5)
            for s in (-1, 1):
                tube([(s * 0.135, 0, 0.75), (s * 0.168, 0.01, 0.59), (s * 0.13, -0.09, 0.5)], [0.05, 0.046, 0.03], clay, sides=3, caps=False)
        moved(g.parts, (x, y, 0.12), rnd.uniform(-5, 5), rnd.uniform(0.96, 1.05))

    def horse(x, y):
        clay = clays[1]
        with group() as g:
            loft([((0, 0.32, 0.5), 0.06, 0.09, (0, -1, 0)), ((0, 0.22, 0.5), 0.12, 0.13, (0, -1, 0)), ((0, -0.12, 0.49), 0.115, 0.13, (0, -1, 0)), ((0, -0.27, 0.54), 0.07, 0.11, (0, -1, 0))], clay, sides=8)
            tube([(0, -0.2, 0.56), (0, -0.32, 0.76), (0, -0.36, 0.86)], [0.095, 0.065, 0.055], clay, sides=6)
            tube([(0, -0.32, 0.88), (0, -0.43, 0.82), (0, -0.52, 0.74)], [0.055, 0.048, 0.034], clay, sides=6)
            plate([(-0.14, 0), (0.03, 0.15), (0.06, 0.1), (-0.1, -0.05)], 0.03, armour[1], at=(0, -0.22, 0.75), across=(0, -1, 0), bevel=0)
            for lx, ly in ((-0.07, 0.22), (0.07, 0.22), (-0.07, -0.18), (0.07, -0.18)):
                tube([(lx, ly, 0.45), (lx, ly, 0.0)], [0.048, 0.03], clay, sides=5, caps=False)
        moved(g.parts, (x, y, 0.12))

    for lane in range(lanes):
        x = -2.35 + (lane + 0.5) * wide
        if lane == 2:
            for s in (-0.17, 0.17):
                horse(x + s, -1.45)
            # The chariot, and its driver behind the rail.
            box((0.6, 0.5, 0.05), (x, -0.55, 0.42), timber, bevel=0)
            box((0.6, 0.04, 0.2), (x, -0.8, 0.54), timber, bevel=0)
            tube([(x, -0.6, 0.4), (x, -1.6, 0.66)], 0.025, timber, sides=4)
            for s in (-1, 1):
                lathe([(0.0, -0.025), (0.27, -0.025), (0.27, 0.025), (0.0, 0.025)], timber, sides=10, at=(x + s * 0.34, -0.5, 0.39), axis=(1, 0, 0), smooth=False)
            with group() as g:
                soldier(x, -0.55, 1)
            moved(g.parts, (0, 0, 0.3))
            rows = (0.1, 0.62)
        else:
            rows = (-1.85, -1.2, -0.55, 0.1, 0.75)
        for r, y in enumerate(rows):
            for s in (-0.2, 0.2):
                soldier(x + s, y + rnd.uniform(-0.03, 0.03), 0 if r == 0 and lane != 2 else 1 + lane % 2)
    # The roof over the far end: posts, beams, matting and the soil on top.
    for i in range(lanes + 1):
        x = -2.3 + i * 4.6 / lanes
        tube([(x, 1.12, 0.1), (x, 1.12, 1.2)], 0.075, timber, sides=6, caps=False)
    box((5.0, 0.18, 0.16), (0, 1.12, 1.25), timber, bevel=0)
    for i in range(17):
        x = -2.4 + i * 0.3
        long = rnd.uniform(1.5, 1.95)
        tube([(x, 2.6, 1.4), (x, 2.6 - long, 1.4)], 0.085, timber, sides=6)
    block(5.1, 1.2, 1.46, 1.52, mats, (0, 2.03))
    crag((5.2, 0.95, 0.3), (0, 2.15, 1.5), earth, (10, 3, 1), 0.1, 2, 1.4)
    finish("terracotta-army", 4700)


# https://en.wikipedia.org/wiki/Petra and https://en.wikipedia.org/wiki/Al-Khazneh
def petra():
    """The Treasury, cut into a rose-red cliff: a columned porch below, a round shrine with an urn above."""
    rose = M.surface("rose cliff", "#c07a58", 0.95, scale=1.7, vary=0.5, bump=0.8, wear=0.7)
    cut = M.surface("carved sandstone", "#dc9c74", 0.85, scale=2.2, vary=0.28, bump=0.25, wear=0.7)
    sand = M.surface("canyon sand", "#d9ad83", 0.98, scale=2, vary=0.25, bump=0.3, wear=0)
    apron(2.8, sand, z=0.1)
    face = 0.35  # How far back the carved front lies.
    # The cliff is built round the front: two flanks, the mass behind and an overhang.
    crag((1.35, 3.6, 7.0), (-2.05, 0.75, -0.3), rose, (3, 5, 11), 0.36, 1, 0.9, 0.2, 0.86, crop=lambda p: V((max(-2.75, min(p.x, -1.62)), min(p.y, 2.7), p.z)))
    crag((1.35, 3.4, 6.4), (2.05, 0.85, -0.3), rose, (3, 5, 10), 0.36, 7, 0.9, 0.2, 0.86, crop=lambda p: V((min(2.75, max(p.x, 1.62)), min(p.y, 2.7), p.z)))
    crag((3.8, 2.1, 8.0), (0, 1.62, -0.3), rose, (5, 3, 11), 0.3, 4, 0.9, 0.16, 0.92, crop=lambda p: V((p.x, max(face + 0.16 if p.z < 6.1 else -0.05, min(p.y, 2.7)), p.z)))
    y = face
    block(3.4, 0.5, 0.0, 5.75, cut, (0, y + 0.27))
    # Lower storey: six columns, the middle four carrying a gable.
    z = 0.3
    block(3.4, 0.75, 0.05, z, cut, (0, y - 0.25))
    stairs(1.4, 0.3, 0.05, z, 2, cut, (0, y - 0.9), foot=0)
    for x in (-1.42, -0.92, -0.4, 0.4, 0.92, 1.42):
        column(x, y - 0.32, z, 1.85, 0.15, cut, 9)
    for s in (-1, 1):
        box((0.36, 0.05, 1.1), (s * 1.17, y - 0.0, z + 0.85), M.surface("niche", "#7d4833", 0.95, pattern="plain", vary=0.2, bump=0, wear=0), bevel=0)
        loft([((s * 1.17, y - 0.1, z + 0.35), 0.13, 0.08), ((s * 1.17, y - 0.12, z + 0.8), 0.1, 0.08), ((s * 1.17, y - 0.1, z + 1.05), 0.13, 0.08), ((s * 1.17, y - 0.1, z + 1.2), 0.05, 0.05), ((s * 1.17, y - 0.1, z + 1.34), 0.05, 0.05)], cut, sides=6)
    box((0.68, 0.06, 1.42), (0, y, z + 0.72), cut, bevel=0)
    box((0.48, 0.08, 1.28), (0, y - 0.01, z + 0.65), shadow(), bevel=0)
    z += 1.92
    block(3.42, 0.62, z, z + 0.3, cut, (0, y - 0.22))
    block(3.6, 0.74, z + 0.3, z + 0.4, cut, (0, y - 0.24))
    z += 0.4
    pitched(2.3, 0.62, z, 0.46, cut, (0, y - 0.24), along="y")
    ball((0.12, 0.08, 0.14), (0, y - 0.53, z + 0.15), cut, detail=2)
    block(3.4, 0.5, z, z + 0.42, cut, (0, y - 0.1))
    z += 0.42
    # Upper storey: half gables either side of the round shrine.
    for s in (-1, 1):
        for x in (0.88, 1.42):
            column(s * x, y - 0.2, z, 1.2, 0.12, cut, 8)
        block(0.86, 0.5, z + 1.25, z + 1.5, cut, (s * 1.17, y - 0.12))
        x0, x1 = s * 0.72, s * 1.66
        v = [(x0, y - 0.42, z + 1.5), (x1, y - 0.42, z + 1.5), (x0, y - 0.42, z + 1.98), (x0, y + 0.1, z + 1.5), (x1, y + 0.1, z + 1.5), (x0, y + 0.1, z + 1.98)]
        custom(v, [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2), (0, 3, 4, 1)], cut)
        loft([((s * 1.15, y - 0.06, z + 0.1), 0.13, 0.08), ((s * 1.15, y - 0.08, z + 0.55), 0.1, 0.07), ((s * 1.15, y - 0.06, z + 0.8), 0.13, 0.07), ((s * 1.12, y - 0.06, z + 1.02), 0.04, 0.04)], cut, sides=6)
        lathe([(0.12, 0), (0.07, 0.12), (0.12, 0.26), (0, 0.4)], cut, sides=6, at=(s * 0.86, y - 0.2, z + 1.95))
    ty = y - 0.12
    lathe([(0.4, 0), (0.4, 1.25)], cut, sides=14, at=(0, ty, z))
    for a in (-160, -125, -90, -55, -20):
        a = math.radians(a)
        column(math.cos(a) * 0.46, ty + math.sin(a) * 0.46, z, 1.2, 0.085, cut, 7, cap=False)
    loft([((0, ty - 0.42, z + 0.15), 0.12, 0.07), ((0, ty - 0.46, z + 0.6), 0.09, 0.07), ((0, ty - 0.44, z + 0.82), 0.12, 0.07), ((0, ty - 0.44, z + 1.05), 0.04, 0.04)], cut, sides=6)
    lathe([(0.58, 1.2), (0.62, 1.28), (0.62, 1.48), (0.68, 1.5), (0.68, 1.56), (0.3, 1.98), (0.12, 2.12), (0.18, 2.17), (0.1, 2.24), (0.24, 2.42), (0.25, 2.55), (0.12, 2.68), (0.14, 2.74), (0, 2.8)], cut, sides=16, at=(0, ty, z))
    for x, yy, s in ((-1.9, -1.75, 0.35), (2.05, -1.5, 0.42), (1.55, -2.2, 0.22), (-2.3, -1.2, 0.25)):
        blob((s, s * 0.9, s * 0.75), (x, yy, 0.12), rose, detail=2, rough=0.5, seed=int(s * 90))
    bush(-1.45, -2.0, 0.2, 0.17, 3, "#7d8a4d")
    finish("petra")


# https://en.wikipedia.org/wiki/Colosseum
def colosseum():
    """Three rows of arches and an attic. The full height stands on one side only, as it does today."""
    rnd = random.Random(5)
    stone = M.surface("travertine", "#d6bf97", 0.88, scale=2.2, vary=0.35, bump=0.5, wear=0.7)
    inner = M.surface("roman brick", "#b98c65", 0.93, pattern="bricks", scale=3.2, second="#8f6a4c", vary=0.35, bump=0.5, wear=0.7)
    seats = M.surface("seating", "#c5ad88", 0.93, scale=2.6, vary=0.4, bump=0.6, wear=0.7)
    sand = M.surface("arena sand", "#dcc08a", 0.98, scale=3, vary=0.2, bump=0.2, wear=0)
    apron(2.85, M.surface("roman paving", "#a89b82", 0.95, pattern="stone", scale=1.6, vary=0.3, bump=0.4, wear=0), z=0.08, wobble=0.0)
    n = 40
    a, b = 2.66, 2.24
    # Counted from the front, so that the tall outer wall stands on the right and the bowl shows on the left.
    at = lambda k, s: (math.cos((k + 30) / n * math.tau) * (a - s), math.sin((k + 30) / n * math.tau) * (b - s))

    def ring(first, last, s, levels, mat, cap):
        for z0, z1, flat in levels:
            for k in range(first, last):
                arcade(at(k, s), at(k + 1, s), z0, z1, 1, mat, wide=0.34 if flat else 0.6, high=0.66 if flat else 0.84, deep=0.17, flat=flat, sill=0.36 if flat else 0.0)
        # A thin ledge over each storey.
        for _, z, _ in levels:
            v, f = [], []
            for k in range(first, last + 1):
                v += [(*at(k, s - 0.0), z - 0.07), (*at(k, s - 0.06), z - 0.045), (*at(k, s - 0.06), z + 0.005), (*at(k, s + 0.02), z + 0.01)]
            for i in range(last - first):
                for j in range(3):
                    f.append((i * 4 + j, i * 4 + 4 + j, i * 4 + 5 + j, i * 4 + 1 + j))
            sheet(v, f, mat)
        top = levels[-1][1]
        v, f = [], []
        for k in range(first, last + 1):
            v += [(*at(k, s), top), (*at(k, s + cap), top), (*at(k, s + cap), 0.4)]
        for i in range(last - first):
            f += [(i * 3, i * 3 + 3, i * 3 + 4, i * 3 + 1), (i * 3 + 1, i * 3 + 4, i * 3 + 5, i * 3 + 2)]
        sheet(v, f, mat)

    storeys = [(0.05, 0.72, False), (0.72, 1.36, False), (1.36, 1.98, False), (1.98, 2.6, True)]
    # The outer wall stands from the front, round the right, to the back.
    ring(1, 26, 0.0, storeys, stone, 0.24)
    # Elsewhere the second ring is what people see: two storeys and a broken third.
    ring(26, 41, 0.34, storeys[:2], inner, 0.24)
    # Brick wedges shore up the two broken ends of the wall.
    for k, way in ((26, 1), (1, -1)):
        p, q, r = V((*at(k, -0.02), 0)), V((*at(k + way * 1.9, 0.06), 0)), V((*at(k, 0.26), 0))
        s = r + (q - p)
        up = lambda v, z: V((v.x, v.y, z))
        custom([p, q, s, r, up(p, 2.58), up(q, 0.75), up(s, 0.75), up(r, 2.58)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)], M.surface("repair brick", "#c08457", 0.92, pattern="bricks", scale=3, second="#935f3e", vary=0.25, bump=0.4, wear=0.5))
    for k in range(27, 40):
        if rnd.random() < 0.6:
            h = rnd.uniform(0.1, 0.42)
            x, y = at(k + 0.5, 0.46)
            block(0.3, 0.22, 1.34, 1.36 + h, inner, (x, y), math.degrees(math.atan2(y * a, x * b)) + 90)
    # The bowl: worn banks of seats, broken by the stairs, down to the arena wall.
    rows = [(0.24, 1.9), (0.5, 1.78), (0.5, 1.45), (0.8, 1.3), (0.8, 1.02), (1.12, 0.82), (1.12, 0.6), (1.42, 0.42), (1.42, 0.12)]
    m = 40
    v, f = [], []
    for j, (s, z) in enumerate(rows):
        for k in range(m):
            standing = 1 <= k <= 26
            zz = z if standing else min(z, 1.3 - s * 0.05)
            worn = rnd.uniform(-0.05, 0.05) if 0 < j < 7 else 0
            v.append((*at(k, max(s, 0.24 if standing else 0.56)), zz + worn))
    for j in range(len(rows) - 1):
        for k in range(m):
            f.append((j * m + k, j * m + (k + 1) % m, (j + 1) * m + (k + 1) % m, (j + 1) * m + k))
    sheet(v, f, seats)
    # Half the arena floor is back. The rest shows the passages below it.
    floor = [(*at(k, 1.42), 0.13) for k in range(m)]
    sheet(floor, [tuple(range(m))], M.surface("under the arena", "#5d4836", 0.95, scale=3, vary=0.3, bump=0.3, wear=0))
    left = [(x, y, 0.24) for x, y, _ in floor if x < 0.1]
    sheet(left, [tuple(range(len(left)))], sand)
    for i in range(-3, 4):
        long = 1.15 * math.sqrt(max(0.0, 1 - (i * 0.21 / 0.85) ** 2))
        block(long, 0.07, 0.1, 0.27, inner, (0.08 + long / 2, i * 0.21))
    finish("colosseum")


# https://en.wikipedia.org/wiki/Angkor_Wat
def angkor_wat():
    """Five lotus-bud towers over stepped galleries, with the moat and the serpent causeway in front."""
    stone = M.surface("khmer sandstone", "#b0a283", 0.93, scale=2.4, vary=0.42, bump=0.6, wear=0.9)
    warm = M.surface("khmer gallery", "#ab9a7c", 0.92, pattern="bricks", scale=2.0, second="#7c705b", vary=0.35, bump=0.4, wear=0.8)
    roof = M.surface("stone vault", "#958b74", 0.93, pattern="planks", scale=3.5, vary=0.35, bump=0.5, wear=0.8)
    grass = M.surface("temple lawn", "#73904a", 0.96, scale=2.2, vary=0.35, bump=0.5, wear=0)
    water = M.surface("moat", "#4b7f7a", 0.12, pattern="grain", scale=1.6, vary=0.3, bump=0.15, wear=0)

    def gallery(w, d, z0, z1, cy, deep, posts, rise=0.24):
        """A square ring of covered walks with a pillared front and a rounded stone roof."""
        for x, y, a, b in ((0, -d / 2 + deep / 2, w, deep), (0, d / 2 - deep / 2, w, deep), (-w / 2 + deep / 2, 0, deep, d - 2 * deep), (w / 2 - deep / 2, 0, deep, d - 2 * deep)):
            along = a > b
            over = 0.06 if along else -0.08
            block(a - 0.1, b - 0.1 if along else b, z0, z1, shadow(), (x, y + cy))
            block(a + 0.06, b + over, z0, z0 + 0.1, warm, (x, y + cy))
            block(a + 0.08, b + over, z1 - 0.07, z1, warm, (x, y + cy))
            long = a + 0.12 if along else b - 0.04
            half = deep / 2 + 0.05
            prof = [(-half, 0), (-half * 0.82, rise * 0.55), (0, rise), (half * 0.82, rise * 0.55), (half, 0)]
            place = (lambda u, o, h: (x + u, y + cy + o, z1 + h)) if along else (lambda u, o, h: (x - o, y + cy + u, z1 + h))
            v = [place(s * long / 2, o, h) for s in (-1, 1) for o, h in prof]
            custom(v, [(i, i + 1, i + 6, i + 5) for i in range(4)] + [(0, 1, 2, 3, 4), (5, 6, 7, 8, 9)], roof)
        for i in range(posts):
            u = (i + 0.5) / posts - 0.5
            if abs(u) > 0.07:
                block(0.07, 0.06, z0, z1, warm, (u * w, cy - d / 2 + 0.04))
            for s in (-1, 1):
                block(0.06, 0.07, z0, z1, warm, (s * (w / 2 - 0.04), cy + u * d))

    def tower(x, y, z, r, h, tiers):
        """The outline steps in at the corners, and each tier leans in like a bud closing."""
        plan = []
        for q in range(4):
            c, s = ((1, 0), (0, 1), (-1, 0), (0, -1))[q]
            plan += [(px * c - py * s, px * s + py * c) for px, py in ((1, -0.42), (1, 0.42), (0.68, 0.68))]
        k = len(plan)
        rows = []
        for i in range(tiers):
            t0, t1 = i / tiers, (i + 1) / tiers
            size = r * (1 - t0**2.1) ** 0.72
            z0, z1 = z + h * (1 - (1 - t0) ** 1.12), z + h * (1 - (1 - t1) ** 1.12)
            rows += [(size * 0.93, z0), (size, z0 + (z1 - z0) * 0.8)]
        rows.append((r * 0.1, z + h))
        v = [(x + px * s, y + py * s, zz) for s, zz in rows for px, py in plan]
        f = [(j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i) for j in range(len(rows) - 1) for i in range(k)]
        sheet(v, f, stone)
        lathe([(r * 0.12, -0.03), (r * 0.24, 0.06), (r * 0.1, 0.14), (0, 0.3)], stone, sides=6, at=(x, y, z + h))

    cy = 0.62
    # The moat runs across the front, crossed by the causeway.
    block(5.4, 5.3, -0.3, 0.02, warm)
    sheet([(-2.6, -2.55, 0.05), (2.6, -2.55, 0.05), (2.6, -1.8, 0.05), (-2.6, -1.8, 0.05)], [(0, 1, 2, 3)], water)
    block(5.4, 0.12, -0.3, 0.14, warm, (0, -2.6))
    block(5.4, 4.45, -0.3, 0.16, grass, (0, 0.43))
    block(5.42, 0.12, -0.3, 0.2, warm, (0, -1.77))
    block(0.72, 1.75, -0.3, 0.24, warm, (0, -1.85))
    for s in (-1, 1):
        # Serpents along the causeway raise their hoods at its end.
        tube([(s * 0.36, -1.15, 0.36), (s * 0.36, -2.5, 0.36), (s * 0.37, -2.62, 0.42), (s * 0.38, -2.67, 0.62)], [0.045, 0.045, 0.05, 0.05], stone, sides=5)
        for i in range(5):
            block(0.07, 0.07, 0.2, 0.35, stone, (s * 0.36, -2.4 + i * 0.28))
        plate([(-0.05, 0), (0.05, 0), (0.12, 0.12), (0.09, 0.22), (0, 0.27), (-0.09, 0.22), (-0.12, 0.12)], 0.06, warm, at=(s * 0.38, -2.68, 0.55), bevel=0)
    # Three terraces, each with its gallery.
    block(5.0, 3.9, 0.1, 0.42, stone, (0, cy), taper=0.985)
    gallery(4.85, 3.75, 0.42, 0.95, cy, 0.42, 22)
    block(3.55, 2.85, 0.4, 1.15, stone, (0, cy + 0.12), taper=0.97)
    gallery(3.4, 2.7, 1.15, 1.6, cy + 0.12, 0.36, 14)
    block(2.5, 2.2, 1.1, 2.15, stone, (0, cy + 0.17), taper=0.9)
    gallery(2.2, 1.95, 2.15, 2.5, cy + 0.17, 0.32, 9, 0.18)
    c3 = cy + 0.17
    for x in (-0.92, 0.92):
        for y in (-0.8, 0.8):
            tower(x, c3 + y, 2.1, 0.45, 1.85, 7)
    block(0.36, 1.7, 2.15, 2.62, roof, (0, c3))
    block(1.9, 0.36, 2.15, 2.62, roof, (0, c3))
    block(1.1, 1.1, 2.15, 2.75, stone, (0, c3), taper=0.9)
    tower(0, c3, 2.7, 0.62, 2.55, 9)
    # Steep stairs and a porch at the middle of each front.
    for w, run, z0, z1, y, foot in ((0.55, 0.3, 0.2, 0.44, cy - 2.2, 0.1), (0.42, 0.42, 0.42, 1.17, cy - 1.72, 0.4), (0.36, 0.48, 1.15, 2.17, c3 - 1.52, 1.1)):
        stairs(w, run, z0, z1, 5 if z1 < 0.5 else 8, warm, (0, y), foot=foot)
    for w, y, z0, z1 in ((0.75, cy - 1.8, 0.42, 1.1), (0.6, cy + 0.12 - 1.28, 1.15, 1.78), (0.45, c3 - 0.92, 2.15, 2.62)):
        block(w, 0.42, z0, z1, warm, (0, y))
        pitched(w + 0.1, 0.52, z1, 0.3, roof, (0, y), along="y", ends=stone)
        box((w * 0.36, 0.04, (z1 - z0) * 0.72), (0, y - 0.21, z0 + (z1 - z0) * 0.36), shadow(), bevel=0)
    for x in (-2.22, 2.22):
        for y in (cy - 1.68, cy + 1.68):
            block(0.5, 0.5, 0.42, 1.08, warm, (x, y))
            lathe([(0.34, 0), (0.24, 0.2), (0.1, 0.34), (0, 0.44)], roof, sides=8, at=(x, y, 1.06), smooth=False)
    for x, y, h in ((-1.95, -1.42, 0.8), (1.95, -1.42, 0.9), (-1.3, -1.5, 0.7), (1.35, -1.52, 0.65)):
        palm(x, y, 0.14, h, int(x * 9), 0.36)
    finish("angkor-wat")


ALL = {
    "wonders/stonehenge": stonehenge,
    "wonders/great-pyramid": great_pyramid,
    "wonders/ziggurat-of-ur": ziggurat,
    "wonders/hanging-gardens": hanging_gardens,
    "wonders/parthenon": parthenon,
    "wonders/great-library": great_library,
    "wonders/lighthouse-of-alexandria": lighthouse,
    "wonders/colossus-of-rhodes": colossus,
    "wonders/great-wall": great_wall,
    "wonders/terracotta-army": terracotta_army,
    "wonders/petra": petra,
    "wonders/colosseum": colosseum,
    "wonders/angkor-wat": angkor_wat,
}
