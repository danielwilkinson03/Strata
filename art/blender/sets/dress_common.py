"""Clothes, armour, hats and weapons for soldiers in the dress of one part of the world.

The dress_*.py files put these on the same bodies, with the same movements, as the soldiers everyone shares.
So a unit moves and fights alike in every country, and only its looks differ.
"""
import math

import early_common as E
import kit
import materials as M
import people as P
import units_later as S
from early_common import L, R, UP
from kit import V, ball, box, custom, euler, lathe, loft, plate, tube
from mathutils.bvhtree import BVHTree

SIDES = (("R", -1), ("L", 1))


def spin(n, start=0.0):
    """n directions round the body, as (sideways, forwards) with forwards along -Y."""
    return [(math.sin(a), -math.cos(a)) for a in (start + math.tau * i / n for i in range(n))]


# ---- Lying on what is worn beneath ----


def _worn(but=None):
    """Everything made so far that is part of the body, or worn on it. Arms, head and what is held do not count."""
    trees = []
    for o in kit._parts:
        if o is not but and o["bones"] and all(b.split(".")[0] in ("chest", "hips", "thigh") for b in o["bones"].split(",")):
            trees.append(BVHTree.FromPolygons([v.co for v in o.data.vertices], [p.vertices for p in o.data.polygons]))
    return trees


def _outside(trees, start, way):
    """The furthest point along a line out of the body that something still covers."""
    hits = [t.ray_cast(start + way, -way, 1.0)[0] for t in trees]
    return max((h for h in hits if h), key=lambda h: (h - start).dot(way), default=None)


def strap(points, thick, mat, sides=5):
    """A strap that lies on the clothes. It only needs to know roughly where to go, so make it after the clothes and
    before anything that is carried on the back."""
    trees, path = _worn(), []
    points = [V(p) for p in points]
    for a, b in zip(points, points[1:]):
        path += [a.lerp(b, i / 4) for i in range(4)]
    path.append(points[-1])
    for i, p in enumerate(path):
        middle = V((0, 0, min(p.z, 1.4)))
        way = (p - middle).normalized()
        on = _outside(trees, middle, way)
        path[i] = (on or p) + way * thick * 0.4
    return tube(path, thick, mat, "chest", sides)


def over(sheet, way, gap=0.03, reach=0.03):
    """Moves a hanging cloth outwards wherever something beneath would come through it."""
    trees, way = _worn(sheet), V(way)
    for v in sheet.data.vertices:
        for x in (-reach, 0, reach):
            for z in (-reach, 0, reach):
                on = _outside(trees, v.co + V((x, 0, z)), way)
                if on:
                    v.co += way * max(0, (on - v.co).dot(way) + gap)
    return sheet


def cloak(mat, length):
    """A cloak that hangs over whatever is worn. Make it after everything beneath it."""
    return over(P.cloak(mat, length), (0, 1, 0))


# ---- Round the body ----

FIGURE = ((0.6, 0.24, 0.2), (0.97, 0.195, 0.15), (1.1, 0.165, 0.122), (1.18, 0.17, 0.125), (1.32, 0.205, 0.15), (1.44, 0.225, 0.135), (1.5, 0.17, 0.115))


def waist(z):
    """Half the width and depth of a clothed body at a height."""
    for (a, w0, d0), (b, w1, d1) in zip(FIGURE, FIGURE[1:]):
        if z <= b:
            u = max(0.0, (z - a) / (b - a))
            return w0 + (w1 - w0) * u, d0 + (d1 - d0) * u
    return FIGURE[-1][1:]


def band(mat, low, high, g=1.1, flare=0.0, bones=None):
    """A belt, sash or hoop of armour. flare widens its lower edge."""
    (w0, d0), (w1, d1) = waist(low), waist(high)
    return loft(
        [((0, -0.003, low), w0 * (g + flare), d0 * (g + flare)), ((0, -0.003, high), w1 * g, d1 * g)],
        mat, bones or ("chest" if low > 1.09 else "hips"), 16, power=2.4,
    )


def torso(n=0, g=1.0):
    """A bare chest and back."""
    flesh = M.skin(n)
    loft([((0, 0, 1.53), 0.075 * g, 0.075 * g), ((0, 0, 1.5), 0.17 * g, 0.115 * g), ((0, 0, 1.44), 0.22 * g, 0.132 * g), ((0, -0.01, 1.32), 0.2 * g, 0.14 * g), ((0, 0, 1.18), 0.163 * g, 0.118 * g), ((0, 0, 1.1), 0.16 * g, 0.115 * g), ((0, 0, 0.97), 0.185 * g, 0.14 * g)], flesh, ["chest", "hips"], 16, power=2.4)
    for k in (-1, 1):
        ball((0.088 * g, 0.034, 0.055), (k * 0.085, -0.112 * g, 1.375), flesh, "chest", 2)
        ball((0.085, 0.085, 0.075), (k * 0.225, 0, 1.445), flesh, f"upper.{'R' if k < 0 else 'L'}", 1)


def kilt(mat, length=0.6, flare=1.2, g=1.0, top=1.1):
    """A wrapped skirt from the waist down."""
    rows = 4
    grow = 0.12 * (flare - 0.65) * 1.6
    return E.lined(loft(
        [((0, 0, top + (length - top) * i / rows), (0.175 + grow * i / rows) * g, (0.133 + grow * i / rows) * g) for i in range(rows + 1)],
        mat, ["hips", "thigh.R", "thigh.L"], 18, caps=False,
    ))


def hem(mat, low, high, flare=1.2, g=1.0, top=1.1):
    """A band of colour round the lower edge of a kilt that was made with the same numbers."""
    grow = 0.12 * (flare - 0.65) * 1.6
    rows = [(low - 0.005, 0.0), (high, (high - low) / (top - low))]
    loft([((0, 0, z), (0.175 + grow * (1 - u)) * g + 0.007, (0.133 + grow * (1 - u)) * g + 0.007) for z, u in rows], mat, ["hips", "thigh.R", "thigh.L"], 18, caps=False)


def apron(mat, length=0.34, wide=0.09, top=1.09, y=-0.165):
    """The hanging front end of a loincloth or sash."""
    return plate([(-wide, 0), (wide, 0), (wide * 1.15, -length), (-wide * 1.15, -length)], 0.02, mat, "hips", (0, y, top), up=(0, 0.17, 1), bevel=0.004)


def crossed_collar(mat, g=1.0, thick=0.024):
    """The overlapping front edges of a robe that closes to one side."""
    tube([(-0.07, 0.05, 1.545), (-0.085, -0.075 * g, 1.5), (-0.03, -0.158 * g, 1.4), (0.07, -0.165 * g, 1.27), (0.13, -0.12 * g, 1.12)], thick, mat, "chest", 6)
    tube([(0.07, 0.05, 1.545), (0.085, -0.075 * g, 1.5), (0.03, -0.15 * g, 1.4), (-0.01, -0.152 * g, 1.36)], thick, mat, "chest", 6)


def wide_sleeves(mat, reach=0.85, wide=0.105):
    for s, _ in SIDES:
        sh, a, b = V(P.RIG[f"upper.{s}"][1]), V(P.RIG[f"fore.{s}"][1]), V(P.RIG[f"fore.{s}"][2])
        tube([sh, sh.lerp(a, 0.5), a, a.lerp(b, reach * 0.6), a.lerp(b, reach)], [0.085, 0.09, 0.088, wide * 0.93, wide], mat, [f"upper.{s}", f"fore.{s}"], 9)


def armlets(mat, low=0.35, high=0.55, part="upper", wide=0.083):
    for s, _ in SIDES:
        a, b = V(P.RIG[f"{part}.{s}"][1]), V(P.RIG[f"{part}.{s}"][2])
        tube([a.lerp(b, low), a.lerp(b, high)], wide, mat, f"{part}.{s}", 9)


def baggy(mat, wide=0.145, low=0.3):
    """Loose trousers gathered on the shin. low is how far down the shin they reach."""
    for s, _ in SIDES:
        a, b, c = V(P.RIG[f"thigh.{s}"][1]), V(P.RIG[f"shin.{s}"][1]), V(P.RIG[f"shin.{s}"][2])
        tube([a.lerp(b, 0.05), a.lerp(b, 0.45), b, b.lerp(c, low * 0.75), b.lerp(c, low)], [0.115, wide * 0.95, wide, wide * 0.92, 0.075], mat, [f"thigh.{s}", f"shin.{s}"], 10)


def leggings(mat, low=0.92, high=0.3, wide=0.088):
    """Cloth wound round the shins."""
    for s, _ in SIDES:
        a, b = V(P.RIG[f"shin.{s}"][1]), V(P.RIG[f"shin.{s}"][2])
        tube([a.lerp(b, high) + V((0, 0.012, 0)), a.lerp(b, low)], [wide, wide * 0.82], mat, f"shin.{s}", 9)


def sandals(mat):
    for s, _ in SIDES:
        x = P.RIG[f"shin.{s}"][2][0]
        box((0.13, 0.31, 0.03), (x, -0.045, 0.012), mat, f"shin.{s}", 0.006)
        for z in (0.13, 0.22):
            lathe([(0.068, 0), (0.072, 0.012), (0.068, 0.024)], mat, f"shin.{s}", 9, (x, 0.008, z))


def strips(mat, n=12, top=1.1, length=0.2, wide=0.045, lean=0.25, g=1.0, bones="hips"):
    """Hanging flaps all round the hips."""
    for x, y in spin(n, math.pi / n):
        plate([(-wide, 0), (wide, 0), (wide * 1.12, -length), (-wide * 1.12, -length)], 0.02, mat, bones, (x * 0.2 * g, y * 0.158 * g, top), (-y, x, 0), (-x * lean, -y * lean, 1), 0)


def necklace(mat, wide=0.115, beads=9, at=1.47, size=0.022):
    for i in range(beads):
        a = math.pi * (i / (beads - 1) - 0.5)
        ball(size, (math.sin(a) * wide, -0.075 - math.cos(a) * 0.075, at - math.cos(a) * 0.06), mat, "chest", 1)


def bandolier(belt, load, side=1, n=6, big=(0.05, 0.035, 0.06), g=1.0):
    """A belt over one shoulder, with cartridges, pouches or charges along it."""
    line = [V((side * 0.17, -0.05, 1.5)), V((side * 0.1, -0.155 * g, 1.38)), V((-side * 0.02, -0.178 * g, 1.25)), V((-side * 0.15, -0.13 * g, 1.1))]
    tube(line, 0.026, belt, "chest", 6)
    strap([line[0], (side * 0.16, 0.05, 1.5), (side * 0.06, 0.15, 1.36), (-side * 0.1, 0.13, 1.18), (-side * 0.18, 0.02, 1.1), line[-1]], 0.024, belt)
    for i in range(n):
        u = 0.35 + 2.3 * i / (n - 1)
        j = min(2, int(u))
        box(big, line[j].lerp(line[j + 1], u - j) + V((0, -0.028, 0)), load, "chest", 0.006, (0, side * 40, 0))


def scale_armour(colour="#8b8f96", metal=0.8, rough=0.45, cord="#3a2a22", fine=7.0):
    """Small plates laced together in rows."""
    return M.surface(f"scale armour {colour} {fine}", colour, rough, metal, pattern="tiles", scale=fine, second=cord, vary=0.2, bump=0.8, wear=0.7)


def laced(mat, low=1.09, high=1.42, rows=5, g=1.16, flare=0.05, top=True):
    """A coat of laced plates: rows that each hang over the one below."""
    step = (high - low) / rows
    for i in range(rows):
        band(mat, low + i * step, low + (i + 1.15) * step, g, flare, "chest")
    if top:
        loft([((0, 0, high - 0.01), 0.232, 0.162), ((0, 0, 1.475), 0.19, 0.138), ((0, 0, 1.525), 0.11, 0.105)], mat, "chest", 16, power=2.4)


def guards(mat, rows=3, wide=0.17):
    """Hanging shoulder guards of laced plates."""
    for s, k in SIDES:
        for i in range(rows):
            box((0.035, wide, 0.085), (k * (0.262 + 0.034 * i), 0, 1.45 - 0.07 * i), mat, f"upper.{s}", 0.008, (0, k * -28, 0))


def shawl(mat, low=0.62, bare="R"):
    """A large cloth worn round the body and thrown over the left shoulder."""
    k = 1 if bare == "R" else -1
    rows = [((0, 0, low), 0.29, 0.235), ((0, 0, 0.95), 0.235, 0.19), ((0, 0, 1.12), 0.205, 0.165), ((k * 0.012, -0.008, 1.3), 0.232, 0.182)]
    E.lined(loft(rows[1:], mat, ["hips", "chest"], 16, caps=False, power=2.3), 0.02)
    kilt(mat, low, 1.25, 1.1, 1.0)
    # Folds that run up from the bare side to the other shoulder.
    for i in range(4):
        d = 0.045 * i
        tube([(-k * (0.2 - d * 0.3), -0.07, 1.27 - d), (-k * 0.03, -0.19, 1.31 - d * 0.7), (k * 0.14, -0.15, 1.43 - d * 0.35), (k * (0.2 + d * 0.3), 0.0, 1.535 - d * 0.35), (k * 0.13, 0.15, 1.43 - d * 0.4), (-k * 0.06, 0.185, 1.3 - d * 0.6), (-k * 0.2, 0.06, 1.26 - d)], 0.042, mat, "chest", 6)
    ball((0.12, 0.13, 0.09), (k * 0.22, 0, 1.46), mat, f"upper.{'L' if k > 0 else 'R'}", 2, (0, k * 28, 0))


# ---- Heads ----


def moustache(colour="#2c1d14", wide=0.075, droop=0.0, thick=0.014):
    for k in (-1, 1):
        tube([(0, -0.168, 1.688), (k * wide * 0.5, -0.163, 1.682 - droop * 0.3), (k * wide, -0.135, 1.692 - droop)], [thick, thick, thick * 0.35], M.hair(colour), "head", 5)


def beard(colour="#2b1d15", long=0.0):
    """A trimmed beard and moustache that leave the cheeks and mouth free."""
    loft([((0, -0.05, 1.665), 0.113, 0.107), ((0, -0.06, 1.625), 0.105, 0.112), ((0, -0.085, 1.58 - long * 0.5), 0.075, 0.085), ((0, -0.1, 1.545 - long), 0.02, 0.03)], M.hair(colour), "head", 11)
    moustache(colour, 0.07, 0.02)


def topknot(colour="#120d0a", tie=None, at=(0, 0.02, 1.96), size=0.055):
    ball((size, size, size * 1.15), at, M.hair(colour), "head", 2)
    lathe([(size * 0.75, 0), (size * 0.9, 0.012), (size * 0.75, 0.024)], tie or M.trim_cloth(), "head", 10, V(at) - UP * size * 1.05)


def headband(mat, z=1.8, high=0.042, tails=True):
    lathe([(0.149, 0), (0.158, 0.004), (0.156, high), (0.147, high + 0.005)], mat, "head", 16, (0, 0.008, z))
    if tails:
        for x in (-0.03, 0.03):
            plate([(-0.02, 0), (0.02, 0), (0.03, -0.24), (-0.012, -0.22)], 0.014, mat, "head", (x, 0.165, z + 0.03), up=(0, -0.25, 1), bevel=0)


def ring(mat, z, wide, thick, lean=(0, 0, 0), deep=1.1, n=12, bones="head"):
    """A roll of cloth round the head."""
    q = euler(lean)
    tube([V((0, 0.006, z)) + q @ V((math.cos(a) * wide, math.sin(a) * wide * deep, 0)) for a in (math.tau * i / n for i in range(n + 1))], thick, mat, bones, 7)


def turban(mat, second=None, size=1.0, high=1.0, tail=True):
    """Cloth wound round the head. second is the cloth of the inner cap."""
    E.bowl(second or mat, 1.82, 0.146, 0.162, 1.93 + 0.055 * high)
    for i, (lean, r) in enumerate((((-5, 7, 0), 0.142), ((-6, -9, 0), 0.146), ((-10, 5, 0), 0.128), ((-8, -6, 0), 0.105))):
        ring(mat, 1.835 + 0.033 * high * i, r * (0.8 + 0.2 * size), 0.046 * size, lean)
    if tail:
        plate([(-0.045, 0), (0.045, 0), (0.06, -0.3), (-0.05, -0.27)], 0.02, mat, "head", (0.03, 0.165, 1.85), up=(0, -0.3, 1), bevel=0)


def pointed_helmet(mat, high=0.24, trim=None, tip=0.05, low=1.8, wide=0.158):
    """A helmet that rises to a point, with a band round its edge."""
    lathe([(wide, 0), (wide * 0.98, high * 0.25), (wide * 0.8, high * 0.55), (wide * 0.42, high * 0.82), (0.016, high), (0.01, high + tip), (0, high + tip + 0.02)], mat, "head", 16, (0, 0.004, low), smooth=True)
    lathe([(wide - 0.004, -0.012), (wide + 0.012, -0.01), (wide + 0.01, 0.034), (wide - 0.006, 0.038)], trim or M.bronze(), "head", 16, (0, 0.004, low))


def nasal(mat):
    box((0.026, 0.02, 0.12), (0, -0.182, 1.755), mat, "head", 0.006)


def curtain(mat, low=1.5, open_=52, wide=0.21, top=1.81):
    """Mail, cloth or laced plates hanging from a helmet round the neck, open at the face."""
    n, rows = 12, 4
    verts, faces = [], []
    for j in range(rows):
        u = j / (rows - 1)
        r = 0.155 + (wide - 0.155) * u ** 1.4
        for i in range(n + 1):
            a = math.radians(open_ + (360 - 2 * open_) * i / n)
            verts.append((math.sin(a) * r, 0.004 - math.cos(a) * r * 1.08, top + (low - top) * u))
    m = n + 1
    for j in range(rows - 1):
        for i in range(n):
            faces.append((j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i))
    return E.lined(custom(verts, faces, mat, "head", True), 0.02)


def cone_hat(mat, wide=0.29, high=0.17, z=1.815, band_=None):
    """A wide hat that rises to a point."""
    lathe([(0.0, high), (0.03, high * 0.96), (wide * 0.55, high * 0.42), (wide, 0.0), (wide, -0.018), (wide * 0.5, high * 0.3), (0.12, high * 0.4)], mat, "head", 20, (0, 0.004, z), smooth=False)
    if band_:
        lathe([(wide * 0.62, high * 0.355 + 0.004), (wide * 0.82, high * 0.17 + 0.006)], band_, "head", 20, (0, 0.004, z + 0.006))
    tube([(-0.13, -0.01, 1.8), (-0.1, -0.075, 1.66), (0, -0.115, 1.585), (0.1, -0.075, 1.66), (0.13, -0.01, 1.8)], 0.009, M.linen("#e4dac0"), "head", 4)


def feather(at, way, length, wide, mat, tip=None, bones="head", facing=(1, 0, 0)):
    """One stiff feather. facing runs along its width."""
    at, way = V(at), V(way).normalized()
    plate([(-wide * 0.35, 0), (wide * 0.35, 0), (wide, length * 0.6), (wide * 0.85, length * 0.8), (0, length), (-wide * 0.85, length * 0.8), (-wide, length * 0.6)], 0.014, mat, bones, at, facing, way, 0)
    if tip:
        plate([(-wide * 1.06, length * 0.66), (wide * 1.06, length * 0.66), (wide * 0.9, length * 0.84), (0, length * 1.03), (-wide * 0.9, length * 0.84)], 0.021, tip, bones, at, facing, way, 0)


def feather_fan(mats, n=9, spread=75, length=0.28, wide=0.036, z=1.84, y=0.05, back=0.25, tip=None):
    """Feathers standing round the back of the head like a fan."""
    for i in range(n):
        a = math.radians(-spread + 2 * spread * i / (n - 1))
        way = V((math.sin(a), back, math.cos(a)))
        feather((math.sin(a) * 0.12, y + 0.004 * (i % 2), z + math.cos(a) * 0.07), way, length * (0.86 + 0.14 * math.cos(a)), wide, mats[i % len(mats)], tip, facing=(math.cos(a), 0, -math.sin(a)))


# ---- Shields, on the left arm ----


def hide(colour="#8a5e3a", spots=None):
    if spots:
        return M.surface(f"spotted hide {colour}", colour, 0.85, pattern="stone", scale=5, second=spots, vary=0.25, bump=0.1, wear=0.3)
    return M.surface(f"hide {colour}", colour, 0.85, scale=5, vary=0.4, bump=0.3, wear=0.5)


def round_shield(radius=0.36, face=None, bosses=4, rim=None, metal=None, stripe=True, dome=1.0):
    c, metal = L + V((0.02, -0.07, 0.02)), metal or M.bronze()
    d = dome
    lathe([(0, 0.075 * d), (radius * 0.3, 0.07 * d), (radius * 0.68, 0.045 * d), (radius, 0), (radius, -0.02), (radius * 0.55, 0), (0, 0.02)], face or M.main_paint(), "tool.L", 22, c, (0, -1, 0))
    lathe([(radius - 0.03, 0.012), (radius + 0.012, 0.012), (radius + 0.012, -0.026), (radius - 0.03, -0.026)], rim or metal, "tool.L", 22, c, (0, -1, 0))
    if stripe:
        lathe([(radius * 0.72, 0.045 * d + 0.006), (radius * 0.86, 0.026 * d + 0.006)], M.trim_paint(), "tool.L", 22, c, (0, -1, 0))
    for x, z in spin(bosses) if bosses > 1 else [(0, 0)] * bosses:
        ball((0.036, 0.03, 0.036), c + V((x * radius * 0.42, -0.066 * d, z * radius * 0.42)), metal, "tool.L", 1)
    return c


def tall_shield(outline, face=None, curve=0.45, rim=None, thick=0.035, at=(0.0, -0.1, 0.0)):
    """A shield from (height, half width) pairs. Returns where its middle is and a way to paint stripes on it."""
    c = L + V(at)
    E.bent([(z, -w, w) for z, w in outline], face or M.main_paint(), c, "tool.L", curve, thick)
    if rim:
        for (z0, w0), (z1, w1) in zip(outline, outline[1:]):
            for k in (-1, 1):
                tube([c + V((k * w0, 2 * curve * w0 * w0, z0)), c + V((k * w1, 2 * curve * w1 * w1, z1))], 0.02, rim, "tool.L", 5)
        for z, w in (outline[0], outline[-1]):
            E.bent([(z - 0.018, -w, w), (z + 0.018, -w, w)], rim, c, "tool.L", curve, thick + 0.02)

    def stripe(rows, mat=None):
        E.bent(rows, mat or M.trim_paint(), c, "tool.L", curve, 0.02, thick * 0.55, 3)

    return c, stripe


def oval(high, wide, n=8, power=2.0):
    """An outline for tall_shield. power above 2 makes it squarer."""
    out = []
    for i in range(n + 1):
        u = -0.97 + 1.94 * i / n
        out.append((u * high, wide * (1 - abs(u) ** power) ** (1 / power)))
    return out


# ---- Weapons, held in the right hand and pointing up, with the edge towards -Y ----


def blade(edge, back, mat=None, thick=0.022, hilt=None, guard=0.07, bones="tool.R", at=R):
    """A curved blade between two lines of (forwards, up) points, listed from the hilt to the tip."""
    mat, hilt = mat or M.steel("#ccd3da"), hilt or M.bronze()
    for (a, b), (c, d) in zip(zip(edge, edge[1:]), zip(back, back[1:])):
        quad = [a, b, d, c] if d != b else [a, b, c]
        plate(quad, thick, mat, bones, at, (0, -1, 0), (0, 0, 1), 0)
    tube([at - UP * 0.09, at + UP * 0.07], 0.022, M.leather("#3f2616"), bones, 7)
    if guard:
        box((0.045, guard * 2, 0.03), at + UP * 0.075, hilt, bones, 0.008)
    ball(0.033, at - UP * 0.11, hilt, bones, 1)


def sabre(length=0.72, bend=0.12, wide=0.03, **more):
    """A curved sword. It bends back, away from its edge."""
    edge, back = [], []
    for i in range(6):
        u = i / 5
        y = 0.035 * math.sin(math.pi * u * 0.8) - bend * u * u
        w = wide * (1 - 0.15 * u) if i < 5 else 0.004
        edge.append((y + w, 0.08 + length * u))
        back.append((y - w, 0.08 + length * u - (0.02 if i == 5 else 0)))
    blade(edge, back, **more)


def straight(length=0.7, wide=0.036, **more):
    """A straight sword with one edge and a ring at the end of its grip."""
    blade([(wide, 0.08), (wide, 0.08 + length * 0.9), (-wide * 0.6, 0.08 + length)], [(-wide, 0.08), (-wide, 0.08 + length * 0.9), (-wide, 0.08 + length)], **more)


def tassel(z, mat=None, size=0.05):
    tube([R + UP * z, R + UP * (z - 0.06), R + UP * (z - 0.17)], [0.025, size, size * 0.6], mat or M.trim_cloth(), "tool.R", 8)


def mace(head, stem=0.42):
    tube([R - UP * 0.16, R + UP * stem], [0.022, 0.022], M.wood(), "tool.R", 7)
    head(R + UP * (stem + 0.02))


def curved_rifle(wood="#8a5230"):
    """A rifle with a curved magazine and wooden stock."""
    G, d, w = S.G, S.dark("#26282b"), M.wood(wood)
    loft([(G(0, 0.06, -0.33), 0.022, 0.06), (G(0, 0.03, -0.12), 0.022, 0.04), (G(0, 0.005, -0.02), 0.024, 0.036)], w, "tool.R", 7)
    box((0.052, 0.085, 0.3), G(0, -0.005, 0.12), d, "tool.R", 0.01)
    box((0.034, 0.12, 0.045), G(0, 0.075, 0.0), w, "tool.R", 0.01, (18, 0, 0))
    tube([G(0, 0.03, 0.16), G(0, 0.13, 0.18), G(0, 0.215, 0.25)], [0.034, 0.034, 0.03], S.gunmetal(), "tool.R", 6)
    box((0.06, 0.068, 0.2), G(0, -0.008, 0.36), w, "tool.R", 0.014)
    tube([G(0, -0.01, 0.45), G(0, -0.01, 0.75)], 0.017, d, "tool.R", 7)
    tube([G(0, -0.045, 0.28), G(0, -0.045, 0.56)], 0.013, d, "tool.R", 6)
    box((0.014, 0.075, 0.02), G(0, -0.04, 0.66), d, "tool.R", 0.003)


def short_rifle(colour="#33372f"):
    """A modern rifle with its magazine behind the grip, and a carrying handle on top."""
    G, d, c = S.G, S.dark("#26282b"), S.dark(colour)
    box((0.055, 0.13, 0.34), G(0, 0.01, -0.12), c, "tool.R", 0.02)
    box((0.055, 0.09, 0.3), G(0, -0.005, 0.17), c, "tool.R", 0.014)
    box((0.036, 0.12, 0.05), G(0, 0.08, 0.02), c, "tool.R", 0.012, (18, 0, 0))
    tube([G(0, 0.06, -0.14), G(0, 0.15, -0.13), G(0, 0.21, -0.1)], [0.034, 0.034, 0.03], d, "tool.R", 6)
    tube([G(0, -0.045, 0.02), G(0, -0.1, 0.06), G(0, -0.1, 0.22), G(0, -0.045, 0.27)], 0.017, c, "tool.R", 6)
    tube([G(0, -0.01, 0.3), G(0, -0.01, 0.75)], 0.018, d, "tool.R", 7)
    tube([G(0, -0.01, 0.65), G(0, -0.01, 0.74)], 0.027, d, "tool.R", 8)


# ---- Whole kits that several parts of the world share ----


def bow_and_quiver(F, quiver=True):
    F.bow()
    if quiver:
        E.quiver()


def pack(cloth, roll=None):
    box((0.31, 0.15, 0.3), (0, 0.205, 1.33), cloth, "chest", 0.03)
    tube([(-0.19, 0.2, 1.51), (0.19, 0.2, 1.51)], 0.065, roll or M.linen("#7c7a5e"), "chest", 9)


def rolled_blanket(mat):
    """A blanket worn rolled over one shoulder."""
    tube([(0.16, 0.02, 1.53), (0.13, -0.13, 1.42), (0, -0.185, 1.25), (-0.17, -0.12, 1.06), (-0.2, 0.05, 1.03), (-0.1, 0.17, 1.15), (0.08, 0.17, 1.38), (0.16, 0.04, 1.53)], 0.05, mat, "chest", 8)


def body_armour(vest, black, badge=True, plates=1.19):
    """What foot soldiers of today wear over their uniform."""
    P.cuirass(vest, girth=plates)
    for x in (-0.12, 0.0, 0.12):
        box((0.1, 0.06, 0.15), (x, -0.195, 1.2), vest, "chest", 0.012, taper=0.95)
    if badge:
        box((0.14, 0.03, 0.05), (0, -0.205, 1.385), M.trim_cloth(), "chest", 0.008)
    for s, k in SIDES:
        c = V(P.RIG[f"upper.{s}"][1]).lerp(V(P.RIG[f"upper.{s}"][2]), 0.45)
        box((0.03, 0.1, 0.11), c + V((k * 0.075, 0, 0.02)), M.trim_cloth(), f"upper.{s}", 0.008, (0, k * -30, 0))
        ball((0.075, 0.05, 0.09), V(P.RIG[f"shin.{s}"][1]) + V((0, -0.06, 0)), black, f"shin.{s}", 1)
    box((0.32, 0.17, 0.36), (0, 0.225, 1.34), vest, "chest", 0.04, taper=0.92)
    tube([(0.14, 0.25, 1.5), (0.16, 0.27, 2.08)], [0.012, 0.006], black, "chest", 5)


def lead_horse(H, blanket, coat, mane, girth=84, blaze=False, socks=None, trim=True, back=0.42):
    """A horse with a bridle and a cloth under its rider."""
    H.body(colour=coat, mane=mane, blaze=blaze, socks=socks)
    H.bridle()
    blanket(M.main_cloth(), -0.36, back, girth, 0.035, rows=6)
    if trim:
        for y in (-0.36, back):
            blanket(M.trim_cloth(), y - 0.04, y + 0.04, girth + 1, 0.046, rows=2)
    blanket(M.leather("#5a3018"), -0.22, 0.22, 48, 0.06, thick=0.03)
    blanket(M.leather("#3f2616"), -0.02, 0.05, 178, 0.05, rows=2, steps=16)
    loft([((0, -0.64, 1.1), 0.235, 0.33, (0, -1, 0.25)), ((0, -0.69, 1.12), 0.215, 0.3, (0, -1, 0.25))], M.leather("#3f2616"), "body", 14, caps=False)


def armoured_horse(H, blanket, mat, coat, mane, edge=None, low=0.66, face=None):
    """A horse in a long coat of armour or quilting."""
    H.body(colour=coat, mane=mane)
    H.bridle()
    blanket(mat, -0.62, 0.74, 88, 0.04, rows=8, steps=12)
    E.lined(loft([((0, 0, low), 0.4, 0.93), ((0, 0, 0.82), 0.385, 0.91), ((0, 0, 1.06), 0.35, 0.87), ((0, 0, 1.24), 0.3, 0.8), ((0, 0, 1.36), 0.21, 0.66)], mat, "body", 22, caps=False, power=3))
    E.lined(loft([((0, 0, low - 0.07), 0.415, 0.95), ((0, 0, low + 0.02), 0.402, 0.935)], edge or M.trim_cloth(), "body", 22, caps=False, power=3))
    loft([((0, -0.48, 1.2), 0.21, 0.37, (0, -0.8, 0.6)), ((0, -0.68, 1.42), 0.17, 0.29, (0, -0.65, 0.75)), ((0, -0.82, 1.62), 0.145, 0.225, (0, -0.6, 0.8)), ((0, -0.92, 1.79), 0.12, 0.17, (0, -0.6, 0.8))], mat, ["neck", "body"], 12, caps=False)
    plate([(-0.075, 0), (0.075, 0), (0.085, 0.14), (0.045, 0.42), (-0.045, 0.42), (-0.085, 0.14)], 0.03, face or M.steel(), "head", (0, -1.03, 1.93), up=(0, -0.7, -0.72), bevel=0.01, bulge=0.02)
    # A cloth in the country's colours under the saddle.
    blanket(M.main_cloth(), -0.3, 0.4, 62, 0.06, rows=5)
    blanket(M.trim_cloth(), 0.37, 0.44, 63, 0.068, rows=2)
    box((0.38, 0.46, 0.08), (0, 0.04, 1.5), M.leather("#6d3a20"), "body", 0.03)


def lance(length=1.6, flag=True, mat=None):
    tube([R - UP * 0.7, R, R + UP * length], [0.022, 0.026, 0.018], M.wood("#a8743c"), "tool.R", 8)
    lathe([(0.026, 0), (0.03, 0.05), (0, 0.26)], mat or M.steel(), "tool.R", 7, R + UP * (length - 0.03))
    if flag:
        plate([(0, 0), (0.36, -0.03), (0.24, -0.1), (0.36, -0.18), (0, -0.2)], 0.014, M.trim_cloth(), "tool.R", R + V((0.02, 0, length - 0.08)), bevel=0)




# ---- For build.py ----

MOUNTED = ("horseman", "knight", "cavalry")
_afoot, _mounted = E.shown((0, 0, 1.0), 1.4), E.shown((0, 0, 1.15), 2.2)


def show(key):
    (_mounted if key.rsplit("/", 1)[1] in MOUNTED else _afoot)(key)


def region(name, makers):
    """Names the models of one part of the world. Each maker is told what to save its model as."""
    out = {}
    for f in makers:
        unit = f.__name__.replace("_", "-")
        out[f"units/{name}/{unit}"] = lambda f=f, unit=unit: f(f"{name}/{unit}")
    return out
