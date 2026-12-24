"""Wonders from the Statue of Liberty to the Aswan High Dam. In tile units: each fits 5.5 by 5.5 and is at most 9 high."""
import math

import kit
import materials as M
from city_mediterranean import gable
from kit import V, ball, blob, box, custom, group, lathe, loft, moved, plate, save, tube
from mathutils import noise

# ---- Surfaces and shapes shared by the late wonders ----


def granite(colour="#b9ab95", scale=2.2):
    return M.surface(f"granite {colour} {scale}", colour, 0.85, pattern="bricks", scale=scale, second="#8d8170", vary=0.2, bump=0.3)


def concrete(colour="#c9c4b8"):
    return M.surface(f"concrete {colour}", colour, 0.85, scale=2, vary=0.16, bump=0.12, wear=0.4)


def paint(colour, rough=0.45, metal=0.0):
    return M.surface(f"paint {colour} {rough} {metal}", colour, rough, metal, scale=4, vary=0.12, bump=0.05, wear=0.35)


def water(colour="#2c6f80"):
    return M.surface(f"water {colour}", colour, 0.14, scale=1.6, vary=0.25, bump=0.25, wear=0.0)


def grass(colour="#6f8f45"):
    return M.surface(f"lawn {colour}", colour, 0.95, scale=3, vary=0.35, bump=0.4, wear=0.1)


def glass(colour="#27445a"):
    return M.surface(f"glass {colour}", colour, 0.14, 0.2, pattern="plain", vary=0.15, wear=0.1)


def windows(wall, pane="#2b3c4b", scale=2.4, rough=0.6):
    """A wall full of small windows."""
    return M.surface(f"windows {wall} {pane} {scale}", pane, rough, pattern="windows", scale=scale, second=wall, vary=0.12, bump=0.35, wear=0.15)


def slab(outline, low, high, mat, bevel=0.0):
    """A flat shape seen from above, given a height."""
    return plate(outline, high - low, mat, at=(0, 0, (low + high) / 2), across=(1, 0, 0), up=(0, 1, 0), bevel=bevel)


def block(x0, x1, y0, y1, z0, z1, mat, bevel=0.0):
    return box((x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat, bevel=bevel)


def circle(r, sides=24, at=(0, 0), squash=1.0):
    return [(at[0] + r * math.cos(2 * math.pi * k / sides), at[1] + r * squash * math.sin(2 * math.pi * k / sides)) for k in range(sides)]


def hip(w, d, z, rise, top, mat, at=(0, 0)):
    """A roof sloping in on all four sides to a flat or a ridge. top is how much of the width and depth is left."""
    x, y = at
    a, b = w / 2, d / 2
    p, q = a * top[0], b * top[1]
    low = [(x - a, y - b, z), (x + a, y - b, z), (x + a, y + b, z), (x - a, y + b, z)]
    high = [(x - p, y - q, z + rise), (x + p, y - q, z + rise), (x + p, y + q, z + rise), (x - p, y + q, z + rise)]
    return custom(low + high, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat)


def land(height, mat, half=2.7, steps=20, low=-0.3, y0=None, y1=None):
    """Ground whose height is worked out for each spot, closed below."""
    y0, y1 = -half if y0 is None else y0, half if y1 is None else y1
    n = steps + 1
    xs = [-half + 2 * half * i / steps for i in range(n)]
    ys = [y0 + (y1 - y0) * j / steps for j in range(n)]
    verts = [(x, y, height(x, y)) for y in ys for x in xs]
    faces = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(steps) for i in range(steps)]
    rim = [i for i in range(n)] + [j * n + n - 1 for j in range(1, n)] + [(n - 1) * n + i for i in range(n - 2, -1, -1)]
    rim += [j * n for j in range(n - 2, 0, -1)]
    base = len(verts)
    verts += [(verts[i][0], verts[i][1], low) for i in rim]
    k = len(rim)
    faces += [(rim[a], base + a, base + (a + 1) % k, rim[(a + 1) % k]) for a in range(k)]
    faces.append(tuple(range(base, base + k)))
    return custom(verts, faces, mat)


def rough(x, y, scale=1.0, seed=0.0):
    return noise.fractal(V((x * scale + seed, y * scale - seed, seed * 1.7)), 1.0, 2.0, 4)


def ease(x, low, high):
    t = max(0.0, min(1.0, (x - low) / (high - low)))
    return t * t * (3 - 2 * t)


def strut(a, b, r, mat, sides=3):
    return tube([a, b], r, mat, sides=sides, caps=False)


def outward(o, centre):
    """Turns the surface of an open shape so that it faces away from a point."""
    c = V(centre)
    if sum((p.center - c).dot(p.normal) * p.area for p in o.data.polygons) < 0:
        o.data.flip_normals()
    return o


def raised(by=0.12):
    """Lifts everything made so far, but not its foundations, so that the paving of a city does not cover its ground."""
    for o in list(kit._parts):
        for v in o.data.vertices:
            if v.co.z > -0.25:
                v.co.z += by


def two_sided(o):
    """Gives a thin open shape a back, because the map only draws the outside of a surface."""
    mesh = o.data
    back = custom([tuple(v.co - v.normal * 0.012) for v in mesh.vertices], [tuple(p.vertices) for p in mesh.polygons], mesh.materials[0])
    if mesh.polygons[0].normal.dot(back.data.polygons[0].normal) > 0:
        back.data.flip_normals()
    return o


def palm(x, y, tall, mat_leaf, mat_trunk):
    tube([(x, y, -0.1), (x + 0.05, y, tall)], [0.06, 0.035], mat_trunk, sides=5)
    for k in range(7):
        a = 2 * math.pi * k / 7
        c, s = math.cos(a), math.sin(a)
        mid, tip = (x + 0.05 + c * 0.3, y + s * 0.3, tall + 0.1), (x + 0.05 + c * 0.58, y + s * 0.58, tall - 0.14)
        n = (-s * 0.09, c * 0.09)
        two_sided(custom([(x + 0.05, y, tall), (mid[0] + n[0], mid[1] + n[1], mid[2]), tip, (mid[0] - n[0], mid[1] - n[1], mid[2])], [(0, 1, 2, 3)], mat_leaf))


# ---- The wonders ----


# https://en.wikipedia.org/wiki/Statue_of_Liberty
def statue_of_liberty():
    """Copper statue on its granite pedestal, inside the eleven-pointed star of Fort Wood."""
    wall, stone, copper = granite("#a99c88"), granite("#cdbd9f", 1.8), M.surface(
        "verdigris", "#74ab97", 0.62, 0.1, scale=3, vary=0.28, bump=0.12, wear=0.55, second="#4d8573"
    )
    star = lambda out, inn: [
        ((out if k % 2 == 0 else inn) * math.sin(math.pi * k / 11), -(out if k % 2 == 0 else inn) * math.cos(math.pi * k / 11)) for k in range(22)
    ]
    slab(star(2.72, 2.0), -0.3, 0.6, wall)
    slab(star(2.55, 1.88), 0.6, 0.64, grass())
    box((2.7, 2.7, 0.35), (0, 0, 0.75), stone, bevel=0.03)
    box((2.3, 2.3, 0.35), (0, 0, 1.05), stone, bevel=0.03)
    box((1.85, 1.85, 1.1), (0, 0, 1.7), stone, taper=0.88, bevel=0.02)
    box((1.85, 1.85, 0.12), (0, 0, 2.27), stone, bevel=0.02)
    # The open balcony with its pillars on all four sides.
    dark = M.surface("doorway", "#3a332c", 0.9, pattern="plain", vary=0.05, bump=0, wear=0)
    box((1.36, 1.36, 0.8), (0, 0, 2.7), dark, bevel=0)
    for k in range(4):
        with group() as side:
            for x in (-0.66, -0.23, 0.23, 0.66):
                box((0.2, 0.2, 0.8), (x, -0.66, 2.7), stone, bevel=0.015)
            box((0.42, 0.05, 0.5), (0, -0.86, 1.6), dark, bevel=0)
        moved(side.parts, turn=90 * k)
    box((1.68, 1.68, 0.16), (0, 0, 3.16), stone, bevel=0.03)
    box((1.42, 1.42, 0.3), (0, 0, 3.38), stone, bevel=0.03)
    z0 = 3.52

    def robe(rows, folds, deep, sides=44, phase=0.0, mat=copper):
        """Cloth hanging in folds. Each row is (height, x, y, half width, half depth, depth of the folds)."""
        verts, faces = [], []
        for h, x, y, w, d, f in rows:
            for k in range(sides):
                a = 2 * math.pi * k / sides
                r = 1 + f * deep * math.cos(folds * a + phase + 0.8 * math.sin(2 * a))
                verts.append((x + w * r * math.cos(a), y + d * r * math.sin(a), z0 + h))
        for i in range(len(rows) - 1):
            for k in range(sides):
                j = (k + 1) % sides
                faces.append((i * sides + k, i * sides + j, (i + 1) * sides + j, (i + 1) * sides + k))
        faces += [tuple(range(sides)), tuple(range((len(rows) - 1) * sides, len(rows) * sides))]
        return custom(verts, faces, mat, smooth=True)

    robe(
        [(0, 0, 0, 0.62, 0.55, 1), (0.12, 0, 0, 0.59, 0.52, 1), (0.8, 0.01, 0.0, 0.54, 0.46, 1), (1.6, 0.02, 0, 0.5, 0.41, 0.7), (2.1, 0.0, 0, 0.44, 0.35, 0.4), (2.5, 0, 0, 0.47, 0.34, 0.3), (2.85, 0, 0, 0.46, 0.32, 0.2), (2.97, 0, 0, 0.36, 0.27, 0), (3.08, 0, 0, 0.17, 0.16, 0)],
        11,
        0.1,
    )
    # The cloak: a second layer, longer on one side.
    sides, rows = 30, 5
    verts, faces = [], []
    for i in range(rows):
        t = i / (rows - 1)
        for k in range(sides):
            a = 2 * math.pi * k / sides
            hem = 1.25 - 0.55 * math.cos(a)
            h = hem + (2.93 - hem) * t
            w, d = 0.61 - 0.11 * t, 0.52 - 0.14 * t
            r = 1 + 0.06 * (1 - t * 0.6) * math.cos(8 * a + t * 3)
            verts.append((w * r * math.cos(a), d * r * math.sin(a), z0 + h))
    verts += [(0.6 * x, 0.6 * y, z + 0.07) for x, y, z in verts[-sides:]]
    for i in range(rows):
        for k in range(sides):
            j = (k + 1) % sides
            faces.append((i * sides + k, i * sides + j, (i + 1) * sides + j, (i + 1) * sides + k))
    custom(verts, faces, copper, smooth=True)
    for k in range(3):
        tube([(-0.42 + k * 0.05, -0.3, z0 + 2.9 - k * 0.12), (0.0, -0.45 - k * 0.02, z0 + 2.35 - k * 0.2), (0.46, -0.3, z0 + 1.95 - k * 0.22)], 0.05, copper, sides=5)
    # Head, hair and the crown of seven rays.
    tube([(0, 0, z0 + 2.9), (0, -0.02, z0 + 3.2)], [0.17, 0.14], copper, sides=10)
    ball((0.225, 0.26, 0.31), (0, -0.03, z0 + 3.42), copper, detail=2)
    custom([(-0.045, -0.26, z0 + 3.34), (0.045, -0.26, z0 + 3.34), (0, -0.35, z0 + 3.35), (0, -0.25, z0 + 3.54)], [(0, 1, 2), (0, 2, 3), (2, 1, 3), (1, 0, 3)], copper)
    for x in (-0.09, 0.09):
        ball((0.05, 0.03, 0.025), (x, -0.27, z0 + 3.47), M.surface("verdigris shade", "#568b7b", 0.7, scale=3, wear=0), detail=1)
    box((0.12, 0.04, 0.03), (0, -0.27, z0 + 3.28), copper, bevel=0)
    ball((0.25, 0.24, 0.24), (0, 0.07, z0 + 3.46), copper, detail=2)
    lathe([(0.22, 0), (0.265, 0.01), (0.3, 0.14), (0.25, 0.16), (0.22, 0)], copper, sides=16, at=(0, 0.03, z0 + 3.6), axis=(0, 0.22, 1))
    for k in range(7):
        a = math.radians(-78 + 26 * k)
        c, s = math.sin(a), math.cos(a)
        tube([(c * 0.24, 0.0, z0 + 3.68 + s * 0.1), (c * 0.74, -0.04, z0 + 3.74 + s * 0.52)], [0.05, 0.014], copper, sides=4)
    # The right arm and torch.
    tube([(-0.36, 0, z0 + 2.72), (-0.55, -0.02, z0 + 3.2), (-0.62, -0.04, z0 + 3.62)], [0.2, 0.19, 0.15], copper, sides=9)
    tube([(-0.62, -0.04, z0 + 3.55), (-0.64, -0.05, z0 + 4.2)], [0.115, 0.085], copper, sides=8)
    ball((0.11, 0.11, 0.12), (-0.64, -0.06, z0 + 4.26), copper, detail=1)
    lathe([(0, -0.28), (0.05, -0.26), (0.08, 0.1), (0.2, 0.2), (0.24, 0.24), (0.24, 0.33), (0.19, 0.33), (0.19, 0.25), (0.13, 0.25), (0.13, 0.4), (0, 0.42)], copper, sides=12, at=(-0.64, -0.06, z0 + 4.28))
    lathe([(0, 0), (0.13, 0.06), (0.16, 0.2), (0.1, 0.38), (0.03, 0.56), (0, 0.6)], M.gold(), sides=9, at=(-0.64, -0.06, z0 + 4.68))
    # The left arm and the tablet.
    tube([(0.38, 0, z0 + 2.75), (0.6, -0.05, z0 + 2.3), (0.52, -0.38, z0 + 2.12)], [0.19, 0.17, 0.11], copper, sides=8)
    box((0.46, 0.1, 0.74), (0.5, -0.4, z0 + 2.38), copper, bevel=0.02, turn=(-14, 0, 24))
    save("wonders/statue-of-liberty", texture=1024, limit=5000, samples=32)


# https://en.wikipedia.org/wiki/Brooklyn_Bridge
def brooklyn_bridge():
    """Two granite towers with pairs of pointed arches, four main cables and a fan of stays, over the East River."""
    stone, tan, wire = granite("#b5a288", 1.6), paint("#a58a66", 0.6), M.surface("wire", "#d9d4c6", 0.5, 0.2, pattern="plain", vary=0.1, wear=0)
    slab([(-2.7, -2.7), (2.7, -2.7), (2.7, 2.7), (-2.7, 2.7)], -0.3, 0.05, water("#33687a"))
    with group() as bridge:
        deck, top, half = 1.55, 5.3, 0.72
        end, tower = 3.05, 1.5
        for s in (-1, 1):
            # Piers in the water, then the tower with its two arches.
            box((0.85, 1.85, 0.7), (s * tower, 0, 0.05), stone, bevel=0.03)
            box((0.62, 1.62, 1.25), (s * tower, 0, 0.95), stone, taper=0.96)
            out = [(-0.76, deck - 0.05), (-0.76, top), (0.76, top), (0.76, deck - 0.05)]
            for mid in (0.35, -0.35):
                w, spring, tip = 0.2, 3.55, 4.25
                out += [(mid + w, deck - 0.05), (mid + w, spring), (mid + w * 0.72, spring + 0.4), (mid, tip), (mid - w * 0.72, spring + 0.4), (mid - w, spring), (mid - w, deck - 0.05)]
            plate(out, 0.44, stone, at=(s * tower, 0, 0), across=(0, 1, 0), up=(0, 0, 1), bevel=0.0)
            for y in (-0.68, 0, 0.68):
                box((0.6, 0.18, 2.9), (s * tower, y, deck + 1.4), stone, bevel=0, taper=0.92)
            box((0.62, 1.68, 0.14), (s * tower, 0, 4.6), stone, bevel=0.02)
            box((0.72, 1.76, 0.2), (s * tower, 0, top), stone, bevel=0.03)
            # Masonry approach.
            block(min(s * 2.55, s * (end + 0.05)), max(s * 2.55, s * (end + 0.05)), -0.8, 0.8, -0.3, deck + 0.12, stone)
            for y in (-0.42, 0.42):
                box((0.03, 0.42, 0.9), (s * 2.54, y, 0.75), M.surface("vault", "#4a4038", 0.95, pattern="plain", wear=0), bevel=0)
        box((end * 2, half * 2, 0.1), (0, 0, deck), tan, bevel=0)
        for y in (-half, half):
            box((end * 2, 0.05, 0.05), (0, y, deck + 0.3), tan, bevel=0)
            box((end * 2, 0.05, 0.05), (0, y, deck - 0.13), tan, bevel=0)
            n = 22
            for i in range(n):
                x0, x1 = -end + 2 * end * i / n, -end + 2 * end * (i + 1) / n
                strut((x0, y, deck + (0.3 if i % 2 else -0.13)), (x1, y, deck + (-0.13 if i % 2 else 0.3)), 0.02, tan)
        for y in (-0.4, 0.4):
            box((end * 2, 0.5, 0.03), (0, y, deck + 0.06), M.surface("road", "#4b4a4a", 0.9, vary=0.1, bump=0.1, wear=0), bevel=0)
        box((end * 2, 0.24, 0.05), (0, 0, deck + 0.3), M.wood("#9b7a52"), bevel=0)
        # The cables: a sag between the towers, straighter outside them.
        peak, low = top + 0.12, deck + 0.42
        cable = lambda x: low + (peak - low) * (x / tower) ** 2 if abs(x) <= tower else peak - (peak - low + 0.25) * ((abs(x) - tower) / (end - tower)) ** 0.88
        xs = [-3.05, -2.6, -2.1, -1.5, -1.1, -0.75, -0.45, -0.15, 0.15, 0.45, 0.75, 1.1, 1.5, 2.1, 2.6, 3.05]
        for y in (-half, -0.14, 0.14, half):
            tube([(x, y, cable(x)) for x in xs], 0.032, wire, sides=4)
        for y in (-half, half):
            for i in range(1, 27):
                x = -end + 2 * end * i / 27
                if abs(abs(x) - tower) > 0.2 and cable(x) - deck > 0.5:
                    strut((x, y, cable(x)), (x, y, deck + 0.3), 0.011, wire)
            for s in (-1, 1):
                for d in (0.3, 0.55, 0.8, 1.05, 1.28):
                    for w in (-1, 1):
                        strut((s * tower, y, top), (s * tower + w * d, y, deck + 0.3), 0.012, wire)
    moved(bridge.parts, turn=34, scale=0.9)
    raised()
    save("wonders/brooklyn-bridge", texture=1024, limit=5000, samples=32)


# https://en.wikipedia.org/wiki/Trans-Siberian_Railway and https://en.wikipedia.org/wiki/Vladivostok_railway_station
def trans_siberian():
    """A steam train at the Vladivostok terminus, by the post that marks kilometre 9,288."""
    wall, white, roof = M.plaster("#e2c98c"), concrete("#efe9da"), M.surface("green iron", "#4c7263", 0.55, 0.2, pattern="planks", scale=5, vary=0.2, bump=0.4)
    pane = glass("#2f4450")
    slab([(-2.7, -2.7), (2.7, -2.7), (2.7, 2.7), (-2.7, 2.7)], -0.3, 0.08, M.surface("ballast", "#8b8175", 0.95, pattern="hammered", scale=6, vary=0.35, bump=0.7, wear=0.4))
    block(-2.7, 2.7, 0.0, 2.7, 0, 0.22, concrete("#b9b2a4"))
    # The station: a low middle between two taller pavilions, all under steep iron roofs.
    block(-1.7, 1.7, 0.85, 2.3, 0.2, 1.65, wall)
    hip(3.6, 1.7, 1.65, 0.75, (0.92, 0.12), roof, (0, 1.58))
    for x in (-1.95, 1.95):
        block(x - 0.62, x + 0.62, 0.65, 2.45, 0.2, 2.3, wall)
        box((1.36, 1.92, 0.12), (x, 1.55, 2.3), white, bevel=0)
        hip(1.36, 1.92, 2.34, 1.35, (0.34, 0.45), roof, (x, 1.55))
        box((0.5, 0.9, 0.08), (x, 1.55, 3.72), white, bevel=0)
        for k in (-0.17, 0, 0.17):
            lathe([(0.03, 0), (0.05, 0.08), (0, 0.24)], M.gold(), sides=5, at=(x + k, 1.55, 3.74))
    block(-0.62, 0.62, 0.55, 1.6, 0.2, 2.1, wall)
    hip(1.4, 1.2, 2.1, 1.75, (0.16, 0.16), roof, (0, 1.1))
    lathe([(0.05, 0), (0.09, 0.1), (0, 0.4)], M.gold(), sides=6, at=(0, 1.1, 3.82))
    plate([(-0.7, 0), (0.7, 0), (0.5, 0.35), (0.22, 0.5), (0, 0.8), (-0.22, 0.5), (-0.5, 0.35)], 0.1, white, at=(0, 0.52, 2.08), bevel=0)
    ball((0.17, 0.05, 0.17), (0, 0.47, 2.36), paint("#4d86a8"), detail=1)
    arch = lambda w, h: [(-w, 0), (w, 0), (w, h - w), (w * 0.7, h - w * 0.3), (0, h), (-w * 0.7, h - w * 0.3), (-w, h - w)]
    for x, y, w, h, z in [(0, 0.54, 0.26, 1.15, 0.25)] + [(x, 0.84, 0.13, 0.75, 0.6) for x in (-1.15, -0.82, 0.82, 1.15)] + [
        (px + dx, 0.64, 0.12, hh, zz) for px in (-1.95, 1.95) for dx in (-0.3, 0.05, 0.4) for hh, zz in ((0.6, 0.5), (0.6, 1.45))
    ]:
        plate(arch(w + 0.06, h + 0.07), 0.04, white, at=(x, y, z - 0.03), bevel=0)
        plate(arch(w, h), 0.07, pane if y != 0.54 else M.wood("#5a3a22"), at=(x, y, z), bevel=0)
    for x0, x1, y in ((-1.4, 1.4, 0.83),):
        block(x0, x1, y - 0.02, y + 0.05, 1.5, 1.66, white)
    for x in (-1.95, 1.95):
        for dx in (-0.6, 0.6):
            box((0.12, 0.08, 2.0), (x + dx, 0.64, 1.25), white, bevel=0)
    # Track.
    iron, wheel = M.iron("#4a4643"), paint("#a8322a", 0.5)
    for y in (-1.62, -0.98):
        box((5.4, 0.06, 0.09), (0, y, 0.17), iron, bevel=0)
    for i in range(18):
        box((0.13, 1.05, 0.08), (-2.6 + i * 0.306, -1.3, 0.1), M.wood("#5f452f"), bevel=0)
    # The engine, heading left.
    black, green, brass = paint("#22262a", 0.4, 0.3), paint("#2f5f41", 0.35, 0.1), M.gold()
    y = -1.3
    base = 0.42
    lathe([(0, 0), (0.3, 0), (0.33, 0.06), (0.33, 1.2), (0, 1.2)], black, sides=14, at=(-2.45, y, base + 0.52), axis=(1, 0, 0))
    lathe([(0, 0), (0.24, 0.0), (0.2, -0.05), (0.05, -0.08), (0, -0.08)], paint("#6a6f74", 0.4, 0.5), sides=12, at=(-2.45, y, base + 0.52), axis=(1, 0, 0))
    for x in (-2.1, -1.7, -1.35):
        lathe([(0.345, 0), (0.345, 0.05)], brass, sides=14, at=(x, y, base + 0.52), axis=(1, 0, 0))
    lathe([(0.09, 0), (0.09, 0.3), (0.17, 0.5), (0.15, 0.56), (0, 0.5)], black, sides=10, at=(-2.22, y, base + 0.78))
    ball((0.14, 0.14, 0.16), (-1.8, y, base + 0.86), brass, detail=1)
    block(-1.32, -0.72, y - 0.38, y + 0.38, base + 0.1, base + 1.1, green)
    box((0.78, 0.92, 0.07), (-1.0, y, base + 1.14), black, bevel=0.02)
    for s in (-1, 1):
        box((0.3, 0.03, 0.3), (-1.0, y + s * 0.385, base + 0.82), pane, bevel=0)
        box((1.75, 0.12, 0.05), (-1.62, y + s * 0.36, base + 0.16), wheel, bevel=0)
        for x in (-1.95, -1.52, -1.09):
            lathe([(0, 0), (0.2, 0), (0.2, 0.06), (0, 0.06)], wheel, sides=12, at=(x, y + s * 0.34 - 0.03, 0.4), axis=(0, 1, 0))
        box((1.0, 0.03, 0.05), (-1.5, y + s * 0.41, 0.38), M.steel(), bevel=0)
        box((0.32, 0.18, 0.2), (-2.28, y + s * 0.36, 0.42), black, bevel=0.02)
    plate([(-0.38, 0), (0.38, 0), (0.3, 0.28), (-0.3, 0.28)], 0.12, wheel, at=(-2.58, y, 0.14), across=(0, 1, 0), up=(0.35, 0, 1), bevel=0)
    ball(0.07, (-2.5, y, base + 0.9), brass, detail=1)
    # Tender and carriages.
    block(-0.62, 0.02, y - 0.36, y + 0.36, 0.34, 0.95, green)
    blob((0.28, 0.3, 0.16), (-0.3, y, 0.95), M.surface("coal", "#1c1b1c", 0.7, scale=6, vary=0.4, bump=0.9), detail=1, rough=0.4)
    blue = paint("#27507a", 0.4)
    for x0, x1, mat in ((0.12, 1.36, blue), (1.44, 2.68, blue)):
        block(x0, x1, y - 0.37, y + 0.37, 0.36, 1.12, mat)
        loft([((x0 - 0.02, y, 1.12), 0.17, 0.41, (1, 0, 0)), ((x1 + 0.02, y, 1.12), 0.17, 0.41, (1, 0, 0))], M.surface("carriage roof", "#8f938f", 0.6, scale=4, vary=0.2, wear=0.4), sides=10)
        for s in (-1, 1):
            block(x0, x1, y + s * 0.38 - 0.012, y + s * 0.38 + 0.012, 0.66, 0.7, brass)
            for i in range(5):
                box((0.15, 0.03, 0.22), (x0 + 0.17 + i * 0.225, y + s * 0.375, 0.87), pane, bevel=0)
    for x in (-0.46, -0.14, 0.32, 0.54, 0.96, 1.18, 1.64, 1.86, 2.28, 2.5):
        for s in (-1, 1):
            lathe([(0, 0), (0.12, 0), (0.12, 0.05), (0, 0.05)], black, sides=8, at=(x, y + s * 0.33 - 0.025, 0.32), axis=(0, 1, 0))
    # Kilometre post.
    x, y = 1.9, -2.25
    box((0.6, 0.6, 0.2), (x, y, 0.15), M.stone("#6f6259"), bevel=0.02)
    box((0.28, 0.28, 1.0), (x, y, 0.7), M.surface("black granite", "#38373b", 0.35, scale=5, vary=0.2, wear=0.4), taper=0.85, bevel=0.01)
    box((0.02 + 0.2, 0.02, 0.16), (x, y - 0.14, 0.85), brass, bevel=0)
    ball((0.06, 0.05, 0.13), (x, y, 1.34), brass, detail=1)
    for s in (-1, 1):
        plate([(0, 0), (0.24, 0.22), (0.2, 0.02), (0.06, -0.12)], 0.04, brass, at=(x, y, 1.33), across=(s, 0, 0), bevel=0)
        ball(0.04, (x + s * 0.05, y, 1.5), brass, detail=1)
    raised()
    save("wonders/trans-siberian-railway", texture=1024, limit=5000, samples=32)


# https://www.pasteur.fr/en/home/research-journal/news/130-years-ago-institut-pasteur-opened-its-doors-first-time
def pasteur_institute():
    """The brick and stone building of 1888 in Louis XIII style, with the bronze of the shepherd Jupille in front."""
    brick, stone, slate, pane = M.bricks("#a8583f", scale=2.6), concrete("#e3d6ba"), M.surface("slate", "#4f5b68", 0.6, pattern="tiles", scale=3.4, vary=0.25, bump=0.4), glass("#31424e")
    slab([(-2.7, -2.7), (2.7, -2.7), (2.7, 2.7), (-2.7, 2.7)], -0.3, 0.04, M.surface("gravel", "#cdbb98", 0.95, scale=6, vary=0.2, bump=0.4, wear=0.1))
    for s in (-1, 1):
        block(min(s * 0.55, s * 2.5), max(s * 0.55, s * 2.5), -2.45, -0.75, 0, 0.1, grass())
        block(min(s * 0.5, s * 2.55), max(s * 0.5, s * 2.55), -2.55, -2.42, 0, 0.3, M.leaves("#3f6631"))
        block(min(s * 0.45, s * 0.57), max(s * 0.45, s * 0.57), -2.4, -0.9, 0, 0.24, M.leaves("#3f6631"))
        for x in (1.0, 2.1):
            blob((0.3, 0.3, 0.42), (s * x, -1.3, 0.75), M.leaves("#557f38"), detail=2, rough=0.25, seed=x)
            tube([(s * x, -1.3, 0), (s * x, -1.3, 0.5)], 0.05, M.wood(), sides=5)

    def wing(x0, x1, y0, y1, tall, roof, flat, bays):
        block(x0 - 0.05, x1 + 0.05, y0 - 0.05, y1 + 0.05, -0.2, 0.32, stone)
        block(x0, x1, y0, y1, 0.3, tall, brick)
        block(x0 - 0.04, x1 + 0.04, y0 - 0.04, y1 + 0.04, 1.28, 1.38, stone)
        block(x0 - 0.09, x1 + 0.09, y0 - 0.09, y1 + 0.09, tall - 0.06, tall + 0.08, stone)
        hip(x1 - x0 + 0.12, y1 - y0 + 0.12, tall + 0.08, roof, flat, slate, ((x0 + x1) / 2, (y0 + y1) / 2))
        # Stone corners in long and short blocks.
        for x in (x0, x1):
            for i in range(int((tall - 0.35) / 0.2)):
                w = 0.2 if i % 2 else 0.13
                box((w, 0.06, 0.13), (x + (w / 2 - 0.02) * (1 if x == x0 else -1), y0 - 0.005, 0.44 + i * 0.2), stone, bevel=0)
        for i in range(bays):
            x = x0 + (x1 - x0) * (i + 0.5) / bays
            for z, h in ((0.82, 0.62), (1.85, 0.6)):
                box((0.36, 0.05, h + 0.16), (x, y0 - 0.005, z), stone, bevel=0)
                box((0.23, 0.08, h), (x, y0 - 0.005, z), pane, bevel=0)
        return x0, x1

    wing(-1.9, 1.9, 0.1, 1.7, 2.35, 0.85, (0.95, 0.35), 0)
    for x in (-1.45, -0.95, 0.95, 1.45):
        for z, h in ((0.82, 0.62), (1.85, 0.6)):
            box((0.34, 0.05, h + 0.16), (x, 0.095, z), stone, bevel=0)
            box((0.22, 0.08, h), (x, 0.095, z), pane, bevel=0)
        box((0.28, 0.4, 0.42), (x, 0.32, 2.72), stone, bevel=0)
        box((0.17, 0.42, 0.28), (x, 0.31, 2.7), pane, bevel=0)
        gable(0.3, 0.45, 2.93, 0.14, (x, 0.32), 0.03, "y", slate)
    for s in (-1, 1):
        wing(*sorted((s * 1.72, s * 2.62)), -0.25, 1.95, 2.4, 1.25, (0.45, 0.6), 2)
        box((0.24, 0.4, 0.8), (s * 1.3, 1.25, 3.2), brick, bevel=0)
        box((0.3, 0.46, 0.09), (s * 1.3, 1.25, 3.62), stone, bevel=0)
    # Middle: door, pediment and the tallest roof.
    wing(-0.68, 0.68, -0.25, 1.8, 2.55, 1.45, (0.5, 0.55), 0)
    for x in (-0.42, 0, 0.42):
        box((0.32, 0.05, 0.76), (x, -0.255, 1.9), stone, bevel=0)
        box((0.21, 0.08, 0.6), (x, -0.255, 1.9), pane, bevel=0)
    box((0.62, 0.1, 1.0), (0, -0.26, 0.78), stone, bevel=0)
    box((0.4, 0.14, 0.82), (0, -0.26, 0.72), M.wood("#4f3420"), bevel=0)
    plate([(-0.75, 0), (0.75, 0), (0.62, 0.22), (0.34, 0.5), (0, 0.62), (-0.34, 0.5), (-0.62, 0.22)], 0.16, stone, at=(0, -0.3, 2.6), bevel=0)
    plate([(-0.42, 0.08), (0.42, 0.08), (0.2, 0.38), (-0.2, 0.38)], 0.2, brick, at=(0, -0.3, 2.6), bevel=0)
    for i in range(3):
        box((1.0 - i * 0.16, 0.5 - i * 0.13, 0.1), (0, -0.52 + i * 0.05, 0.08 + i * 0.09), stone, bevel=0)
    for x in (-0.33, 0.33):
        lathe([(0.03, 0), (0.05, 0.08), (0, 0.32)], M.iron(), sides=6, at=(x, 0.78, 4.07))
    # Jupille and the dog.
    bronze = M.surface("dark bronze", "#5f6a4e", 0.5, 0.6, scale=6, vary=0.3, bump=0.15, wear=0.7)
    y = -1.75
    lathe([(0.42, 0), (0.42, 0.12), (0.3, 0.14), (0.27, 0.6), (0.34, 0.64), (0.34, 0.72), (0, 0.72)], stone, sides=12, at=(0, y, 0.02))
    with group() as boy:
        tube([(-0.13, 0, 0.72), (-0.1, 0.02, 0.95), (-0.02, 0.02, 1.12)], [0.05, 0.055, 0.07], bronze, sides=6)
        tube([(0.12, 0.06, 0.72), (0.12, -0.02, 0.95), (0.02, 0.02, 1.12)], [0.05, 0.055, 0.07], bronze, sides=6)
        tube([(0, 0.02, 1.08), (0.04, -0.03, 1.4)], [0.1, 0.13], bronze, sides=7)
        ball(0.085, (0.07, -0.07, 1.54), bronze, detail=1)
        tube([(-0.05, -0.03, 1.36), (-0.2, -0.12, 1.26), (-0.2, -0.2, 1.1)], 0.04, bronze, sides=5)
        tube([(0.15, -0.03, 1.36), (0.28, -0.08, 1.52), (0.16, -0.16, 1.68)], 0.04, bronze, sides=5)
        tube([(0.12, -0.1, 0.8), (-0.1, -0.14, 0.92), (-0.21, -0.2, 1.06)], [0.06, 0.08, 0.06], bronze, sides=6)
    moved(boy.parts, (0, y, 0))
    raised()
    save("wonders/pasteur-institute", texture=1024, limit=5000, samples=32)


# https://en.wikipedia.org/wiki/Panama_Canal_locks
def panama_canal():
    """Two lanes of locks stepping down to the sea, with a ship in one, and the control house on the middle wall."""
    wall, dark, sea = concrete("#c3bcab"), M.surface("wet concrete", "#7b776a", 0.7, scale=2, vary=0.3, wear=0.2), water("#2e7271")
    edge, lane, mid = 2.7, 1.42, 0.42
    steps = ((2.7, 0.75, 1.75, 1.45), (0.75, -1.25, 1.15, 0.85), (-1.25, -2.7, 0.62, 0.3))
    for y1, y0, top, level in steps:
        for s in (-1, 1):
            a, b = sorted((s * (mid + lane), s * edge))
            block(a, b, y0, y1, -0.3, top, wall)
            c, d = sorted((s * mid, s * (mid + lane)))
            block(c, d, y0, y1, -0.3, level, sea)
            block(*sorted((s * (mid + lane + 0.34), s * (edge + 0.01))), y0 - 0.005, y1 - 0.02, top - 0.02, top + 0.05, grass("#6a9147"))
            # Rails for the electric mules.
            for r in (mid - 0.1, mid + lane + 0.12):
                block(s * r - 0.05, s * r + 0.05, y0, y1, top, top + 0.02, M.iron())
            # A dark line where the water has been.
            for x in (mid + 0.004, mid + lane - 0.004):
                block(s * x - 0.01, s * x + 0.01, y0, y1, level - 0.1, level + 0.13, dark)
        block(-mid, mid, y0, y1, -0.3, top, wall)
    steel = paint("#59666a", 0.5, 0.4)
    for y, top, low in ((1.7, 1.72, 0.9), (0.75, 1.72, 0.3), (-0.45, 1.12, 0.3), (-1.25, 1.12, -0.2)):
        for s in (-1, 1):
            if s > 0 and y == -0.45:
                continue  # Open, to let the ship through.
            cx = s * (mid + lane / 2)
            for w in (-1, 1):
                a, b = (cx + w * lane / 2, y), (cx, y + 0.3)
                n = V((b[0] - a[0], b[1] - a[1], 0)).normalized()
                plate([(0, low), (math.dist(a, b), low), (math.dist(a, b), top), (0, top)], 0.09, steel, at=(*a, 0), across=n, bevel=0)
                box((math.dist(a, b), 0.16, 0.035), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, top + 0.02), concrete("#dcd8cc"), bevel=0, turn=(0, 0, math.degrees(math.atan2(n.y, n.x))))
    # The control house, with its red tiled roofs.
    white, tile, pane = M.plaster("#ece6d6"), M.roof_tiles("#b14e31", 3.0), glass()
    block(-0.36, 0.36, -0.55, 0.65, 1.1, 1.8, white)
    block(-0.36, 0.36, -0.1, 0.62, 1.7, 2.5, white)
    hip(0.95, 1.0, 1.8, 0.24, (0.5, 0.6), tile, (0, -0.32))
    hip(1.0, 1.05, 2.5, 0.4, (0.1, 0.35), tile, (0, 0.26))
    block(-0.38, 0.38, -0.12, 0.64, 2.12, 2.36, pane)
    for k in range(4):
        block(-0.4, 0.4, -0.12 + k * 0.245, -0.09 + k * 0.245, 2.1, 2.38, white)
    for x in (-0.12, 0.12):
        block(x - 0.02, x + 0.02, -0.14, -0.1, 2.1, 2.38, white)
    for x in (-0.2, 0, 0.2):
        box((0.11, 0.03, 0.26), (x, -0.555, 1.5), pane, bevel=0)
    for y in (-0.35, -0.05, 0.25, 0.5):
        for s in (-1, 1):
            box((0.03, 0.12, 0.26), (s * 0.362, y, 1.5), pane, bevel=0)
    # The big arrow that told ships which side to take stood on the middle wall.
    lathe([(0.05, 0), (0.05, 0.7)], M.iron(), sides=6, at=(0, -1.0, 1.15))
    plate([(-0.32, -0.04), (0.12, -0.04), (0.12, -0.13), (0.34, 0), (0.12, 0.13), (0.12, 0.04), (-0.32, 0.04)], 0.05, paint("#e9e4d6"), at=(0, -1.0, 1.8), bevel=0)
    # A cargo ship going down the right-hand lane.
    hull, red = paint("#23384d", 0.4), paint("#96392e", 0.6)
    x = mid + lane / 2
    # It floats in the middle lock, between the gate behind it and the closed gate ahead.
    ring = lambda z, k, bow: [(x - 0.45 * k, 0.62, z), (x - 0.45 * k, -0.48, z), (x - 0.27 * k, -0.74, z), (x, -0.84 - bow, z), (x + 0.27 * k, -0.74, z), (x + 0.45 * k, -0.48, z), (x + 0.45 * k, 0.62, z)]
    for z0, z1, mat, k0, k1, b0, b1 in ((0.7, 0.98, red, 0.92, 0.96, 0, 0.02), (0.98, 1.42, hull, 0.96, 1.0, 0.02, 0.07)):
        a, b = ring(z0, k0, b0), ring(z1, k1, b1)
        custom(a + b, [tuple(range(7)), tuple(range(7, 14))] + [(i, (i + 1) % 7, 7 + (i + 1) % 7, 7 + i) for i in range(7)], mat)
    slab([(p[0], p[1]) for p in ring(0, 0.92, 0.02)], 1.42, 1.44, paint("#7d4a38", 0.8))
    block(x - 0.38, x + 0.38, 0.28, 0.58, 1.42, 2.15, paint("#efeee8"))
    block(x - 0.46, x + 0.46, 0.25, 0.4, 1.97, 2.14, paint("#efeee8"))
    block(x - 0.41, x + 0.41, 0.235, 0.26, 2.02, 2.1, pane)
    lathe([(0.11, 0), (0.1, 0.36), (0, 0.36)], paint("#c5762c"), sides=10, at=(x, 0.48, 2.14))
    colours = ("#a5492f", "#3e6f8f", "#c9a24a", "#597a55", "#8c8f92", "#7a3b45")
    for i in range(3):
        for j in range(3):
            for h in range(2 if (i + j) % 3 else 3):
                box((0.24, 0.22, 0.16), (x - 0.255 + j * 0.255, 0.1 - i * 0.25, 1.52 + h * 0.165), paint(colours[(i * 2 + j * 3 + h) % 6], 0.6), bevel=0)
    # Electric mules on the walls beside it, clear of the control house.
    silver = paint("#c4c9ca", 0.35, 0.5)
    top = 1.15
    for mx, y, tow in ((mid - 0.1, -0.88, -0.6), (mid + lane + 0.12, -0.88, -0.6), (mid + lane + 0.12, 0.3, 0.5)):
        box((0.17, 0.42, 0.15), (mx, y, top + 0.12), silver, bevel=0.015)
        for e in (-0.14, 0.14):
            box((0.16, 0.12, 0.12), (mx, y + e, top + 0.24), silver, bevel=0)
            box((0.17, 0.08, 0.06), (mx, y + e, top + 0.25), pane, bevel=0)
        strut((mx, y, top + 0.2), (x + (-0.36 if mx < x else 0.36), tow, 1.4), 0.012, M.iron())
    for x, y, z in ((2.42, 1.9, 1.75), (-2.38, 1.4, 1.75), (-2.38, -0.5, 1.15), (2.42, -0.4, 1.15)):
        with group() as tree:
            palm(-0.12, 0, 0.8, M.leaves("#4d7a33"), M.wood("#8a7355"))
        moved(tree.parts, (x, y, z), scale=0.62)
    save("wonders/panama-canal", texture=1024, limit=5000, samples=32)


# https://www.toureiffel.paris/en/the-monument/key-figures
def eiffel_tower():
    """Four curved lattice legs, great arches, three platforms and the mast."""
    iron = M.surface("puddled iron", "#8a6544", 0.6, 0.25, scale=5, vary=0.2, bump=0.1, wear=0.6)
    light, stone = M.surface("iron deck", "#a27a55", 0.6, 0.2, scale=4, vary=0.2, bump=0.15, wear=0.5), M.stone("#cfc3aa", 2.5)
    slab([(-2.6, -2.6), (2.6, -2.6), (2.6, 2.6), (-2.6, 2.6)], -0.3, 0.05, M.surface("esplanade", "#d2c4a4", 0.95, scale=5, vary=0.15, bump=0.2, wear=0.1))
    for s in (-1, 1):
        box((0.75, 1.9, 0.06), (s * 2.1, 0, 0.06), grass(), bevel=0)
        box((1.9, 0.75, 0.06), (0, s * 2.1, 0.06), grass(), bevel=0)
    # Half the width of the whole tower, and of the gap between its legs, at each height.
    outer = ((0.25, 1.95), (0.9, 1.58), (1.7, 1.2), (2.5, 0.92), (3.3, 0.7), (4.1, 0.53), (4.9, 0.42), (5.7, 0.33), (6.5, 0.26), (7.3, 0.205), (7.9, 0.18))
    inner = {0.25: 1.17, 0.9: 0.93, 1.7: 0.67, 2.5: 0.46, 3.3: 0.3}
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((1.0, 1.0, 0.5), (sx * 1.58, sy * 1.58, 0.05), stone, bevel=0.02, taper=0.9)
            corner = lambda z, w, a, b: (sx * (w if a else inner[z]), sy * (w if b else inner[z]), z)
            legs = outer[:5]
            for a, b in ((0, 0), (0, 1), (1, 0), (1, 1)):
                tube([corner(z, w, a, b) for z, w in legs], [0.062, 0.058, 0.054, 0.05, 0.045], iron, sides=4)
            faces = (((0, 0), (0, 1)), ((0, 1), (1, 1)), ((1, 1), (1, 0)), ((1, 0), (0, 0)))
            for (z0, w0), (z1, w1) in zip(legs, legs[1:]):
                for p, q in faces:
                    strut(corner(z0, w0, *p), corner(z1, w1, *q), 0.03, iron)
                    strut(corner(z0, w0, *q), corner(z1, w1, *p), 0.03, iron)
                    strut(corner(z1, w1, *p), corner(z1, w1, *q), 0.03, iron)
    upper = outer[4:]
    for sx, sy in ((-1, -1), (-1, 1), (1, 1), (1, -1)):
        tube([(sx * w, sy * w, z) for z, w in upper], [0.05, 0.048, 0.046, 0.042, 0.038, 0.034, 0.032], iron, sides=4)
    for (z0, w0), (z1, w1) in zip(upper, upper[1:]):
        for a, b in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
            at = lambda c, w, z: (c[0] * w, c[1] * w, z)
            strut(at(a, w0, z0), at(b, w1, z1), 0.026, iron)
            strut(at(b, w0, z0), at(a, w1, z1), 0.026, iron)
            strut(at(a, w1, z1), at(b, w1, z1), 0.026, iron)
        box((w1 * 0.7, w1 * 0.7, z1 - z0), (0, 0, (z0 + z1) / 2), iron, bevel=0)
    # Arches between the legs, two hoops joined by short bars.
    for k in range(4):
        with group() as arch:
            hoop = lambda r, i: (r * math.cos(math.pi * i / 12), -1.42 + 0.27 * math.sin(math.pi * i / 12), 0.42 + (r - 0.12) * math.sin(math.pi * i / 12) * 0.98)
            for r in (1.12, 1.27):
                tube([hoop(r, i) for i in range(13)], 0.045, light, sides=4)
            for i in range(12):
                strut(hoop(1.12, i), hoop(1.27, i + 1), 0.025, light)
        moved(arch.parts, turn=90 * k)
    for z, w, h in ((1.72, 1.36, 0.17), (3.32, 0.84, 0.15)):
        box((w * 2, w * 2, h), (0, 0, z), light, bevel=0.015)
        box((w * 2 + 0.1, w * 2 + 0.1, 0.04), (0, 0, z + h / 2), iron, bevel=0)
        box((w * 1.6, w * 1.6, 0.2), (0, 0, z + h / 2 + 0.1), M.surface("pavilions", "#7c4634", 0.6, scale=4, vary=0.2), bevel=0)
    box((0.62, 0.62, 0.12), (0, 0, 7.95), light, bevel=0.01)
    box((0.46, 0.46, 0.2), (0, 0, 8.1), iron, bevel=0.01)
    lathe([(0.2, 0), (0.17, 0.12), (0.06, 0.2), (0.05, 0.3), (0.025, 0.34), (0.015, 0.66), (0, 0.66)], light, sides=8, at=(0, 0, 8.19))
    raised()
    save("wonders/eiffel-tower", texture=1024, limit=5000, samples=32)


# https://en.wikipedia.org/wiki/Hoover_Dam
def hoover_dam():
    """A curved wall of concrete wedged in a red canyon, with Lake Mead behind and the power house below."""
    rock = M.surface("canyon rock", "#94664a", 0.95, scale=2.2, vary=0.4, bump=0.8, wear=0.6)
    face, trim = M.surface("dam face", "#d8cfba", 0.8, pattern="bricks", scale=1.3, second="#bfb49d", vary=0.18, bump=0.12, wear=0.3), concrete("#e2dac8")
    crest, cy, radius = 4.3, -1.75, 2.95
    gap = lambda y: 0.98 + 0.24 * ease(y, -2.0, 0.0) + 0.42 * ease(y, 0.6, 1.2)

    def canyon(x, y):
        """Cliffs in ledges, higher beside the dam than at the mouth of the canyon."""
        w = gap(y)
        tall = 1.7 + 3.0 * ease(y, -2.7, -0.1) + 0.28 * rough(x, y, 0.8, 3)
        up = ease(abs(x) + 0.16 * rough(0, y, 1.7, 8 + (x > 0)), w - 0.05, w + 0.75)
        z = tall * up
        ledge = 0.62
        z = 0.35 * z + 0.65 * ledge * (math.floor(z / ledge) + ease(z / ledge % 1, 0.35, 1.0))
        return -0.25 + z + 0.1 * rough(x, y, 2.2, 5) * up

    land(canyon, rock, steps=30)
    slab([(-1.3, -2.69), (1.3, -2.69), (1.5, -1), (1.7, 0.5), (-1.7, 0.5), (-1.5, -1)], -0.3, 0.1, water("#2f7a74"))
    slab([(-1.95, 0.5), (0, 0.95), (1.95, 0.5), (1.95, 2.69), (-1.95, 2.69)], 0.5, 3.75, water("#2a6d8c"))
    # The dam, thick at the foot and thin at the top, bowed towards the lake.
    n, rows = 24, 9
    spread = math.radians(52)
    verts, faces = [], []
    at = lambda i, r, z: (r * math.sin(-spread + 2 * spread * i / n), cy + r * math.cos(-spread + 2 * spread * i / n), z)
    for j in range(rows):
        t = j / (rows - 1)
        for i in range(n + 1):
            verts.append(at(i, radius - 0.34 - 1.75 * (1 - t) ** 1.9, -0.2 + (crest + 0.2) * t))
    for i in range(n + 1):
        verts.append(at(i, radius, crest))
    for i in range(n + 1):
        verts.append(at(i, radius, 0.4))
    w = n + 1
    for j in range(rows + 1):
        for i in range(n):
            faces.append((j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i))
    custom(verts, faces, face, smooth=False)
    # The road along the top, its walls, and the lift towers standing out of the face.
    for r0, r1, z0, z1, mat in ((radius - 0.3, radius - 0.04, crest, crest + 0.02, M.surface("road", "#4b4a4a", 0.9, vary=0.1, bump=0.1, wear=0)), (radius - 0.4, radius - 0.3, crest - 0.12, crest + 0.1, trim), (radius - 0.04, radius + 0.05, crest - 0.12, crest + 0.1, trim)):
        outline = [at(i, r0, 0)[:2] for i in range(w)] + [at(i, r1, 0)[:2] for i in range(n, -1, -1)]
        slab(outline, z0, z1, mat)
    for i in (6, 10, 14, 18):
        with group() as tower:
            box((0.34, 0.3, 1.2), (0, 0, -0.35), trim, bevel=0)
            box((0.26, 0.24, 0.12), (0, 0, 0.3), trim, bevel=0)
            for x in (-0.08, 0.08):
                box((0.05, 0.03, 0.75), (x, -0.15, -0.3), M.surface("recess", "#6e675a", 0.9, pattern="plain", wear=0), bevel=0)
        x, y, _ = at(i, radius - 0.4, 0)
        moved(tower.parts, (x, y, crest + 0.02), -math.degrees(-spread + 2 * spread * i / n))
    # Intake towers in the lake.
    for x, y in ((-1.35, 1.6), (-0.6, 2.05), (0.6, 2.05), (1.35, 1.6)):
        lathe([(0.27, 0), (0.27, 1.25), (0.31, 1.27), (0.31, 1.36), (0.2, 1.38), (0.17, 1.62), (0.05, 1.68), (0, 1.9)], trim, sides=12, at=(x, y, 3.3))
        for k in range(6):
            a = math.pi * k / 3
            box((0.08, 0.06, 1.2), (x + 0.28 * math.cos(a), y + 0.28 * math.sin(a), 3.95), trim, bevel=0, turn=(0, 0, math.degrees(a) + 90))
        strut((x, y - 0.2, 4.45), (x * 0.92, cy + math.sqrt(radius**2 - (x * 0.92) ** 2), 4.35), 0.05, trim, 4)
    # The U-shaped power house at the foot.
    hall, pane = concrete("#cfc6b2"), glass("#34434a")
    block(-1.0, 1.0, -1.05, -0.4, -0.2, 0.62, hall)
    block(-1.04, 1.04, -1.09, -0.4, 0.62, 0.7, trim)
    for s in (-1, 1):
        a, b = sorted((s * 0.7, s * 1.12))
        block(a, b, -2.55, -0.6, -0.2, 0.75, hall)
        block(a - 0.04, b + 0.04, -2.59, -0.6, 0.75, 0.83, trim)
        for i in range(8):
            block(*sorted((s * 0.68, s * 0.71)), -2.45 + i * 0.17, -2.36 + i * 0.17, 0.25, 0.65, pane)
    for i in range(7):
        box((0.1, 0.03, 0.34), (-0.54 + i * 0.18, -1.055, 0.38), pane, bevel=0)
    raised()
    save("wonders/hoover-dam", texture=1024, limit=5000, samples=32)


# https://en.wikipedia.org/wiki/Empire_State_Building
def empire_state():
    """Limestone tower with stepped sides, lines of steel windows and the mast that airships were meant to use."""
    lime, wall, steel = M.surface("limestone", "#d3c5a8", 0.8, scale=3, vary=0.12, bump=0.1, wear=0.45), windows("#77797a", "#2a3540", 2.6), M.steel("#c3c8cc")
    slab([(-2.3, -1.65), (2.3, -1.65), (2.3, 1.65), (-2.3, 1.65)], -0.3, 0.16, concrete("#a9a59b"))

    def stage(w, d, z0, z1, piers, deep=0, cap=0.05):
        """One step of the tower: walls of windows between stone piers."""
        block(-w / 2, w / 2, -d / 2, d / 2, z0, z1, wall)
        t = 0.045
        for count, span, off, turn in ((piers, w, d, 0), (deep or max(2, round(piers * d / w)), d, w, 1)):
            for i in range(count + 1):
                u = -span / 2 + span * i / count
                wide = 0.13 if i in (0, count) else 0.05
                u = max(-span / 2 + wide / 2 - 0.02, min(span / 2 - wide / 2 + 0.02, u))
                for s in (-1, 1):
                    at = (u, s * off / 2, (z0 + z1) / 2) if not turn else (s * off / 2, u, (z0 + z1) / 2)
                    box((wide, t, z1 - z0) if not turn else (t, wide, z1 - z0), at, lime, bevel=0)
        block(-w / 2 - 0.035, w / 2 + 0.035, -d / 2 - 0.035, d / 2 + 0.035, z1 - 0.04, z1 + cap, lime)

    stage(4.0, 2.6, 0, 0.62, 16)
    stage(3.1, 1.95, 0.6, 1.5, 12)
    stage(2.75, 1.8, 1.5, 2.0, 11)
    stage(2.35, 1.6, 2.0, 2.55, 10)
    # The shaft: a broad middle with narrower shoulders at each end.
    stage(2.0, 1.2, 2.5, 5.9, 9)
    stage(1.35, 1.42, 2.5, 6.3, 6)
    stage(1.3, 1.05, 6.2, 6.65, 6)
    stage(1.02, 0.85, 6.65, 6.95, 5)
    block(-0.42, 0.42, -0.36, 0.36, 6.95, 7.1, lime)
    # Mast.
    box((0.5, 0.5, 0.16), (0, 0, 7.16), steel, bevel=0.01)
    lathe([(0.19, 0), (0.17, 0.62), (0.22, 0.65), (0.22, 0.74), (0.17, 0.76), (0.15, 0.86), (0.08, 0.95), (0.05, 0.98), (0.045, 1.25), (0.028, 1.28), (0.02, 1.7), (0, 1.72)], steel, sides=12, at=(0, 0, 7.24))
    for k in range(4):
        a = math.pi / 2 * k + math.pi / 4
        plate([(0.1, 0), (0.33, 0), (0.24, 0.4), (0.19, 0.66), (0.1, 0.66)], 0.05, steel, at=(0, 0, 7.22), across=(math.cos(a), math.sin(a), 0), bevel=0)
    # The Fifth Avenue door.
    box((0.75, 0.1, 0.62), (0, -1.33, 0.36), lime, bevel=0)
    box((0.4, 0.13, 0.5), (0, -1.33, 0.32), glass("#3a3222"), bevel=0)
    box((0.5, 0.14, 0.05), (0, -1.33, 0.6), M.gold(), bevel=0)
    save("wonders/empire-state-building", texture=1024, limit=5000, samples=32)


# https://historicengland.org.uk/listing/the-list/list-entry/1125409
def bletchley_park():
    """The mansion, with its copper dome and mixture of gables, and one of the codebreakers' wooden huts."""
    brick, stone, slate = M.bricks("#a4523c", scale=2.6), concrete("#ddcfb0"), M.surface("slate", "#5a626b", 0.6, pattern="tiles", scale=3.4, vary=0.25, bump=0.4)
    pane, timber, dash = glass("#37474f"), M.wood("#4a3323"), M.plaster("#e6dcc3")
    copper = M.surface("copper dome", "#6fae95", 0.55, 0.15, scale=4, vary=0.25, bump=0.1, wear=0.5)
    slab([(-2.7, -2.7), (2.7, -2.7), (2.7, 2.6), (-2.7, 2.6)], -0.3, 0.05, grass("#6d9145"))
    slab([(-2.7, -1.15), (2.7, -1.15), (2.7, -0.1), (-2.7, -0.1)], 0, 0.07, M.surface("gravel", "#c9b38c", 0.95, scale=6, vary=0.2, bump=0.4, wear=0.1))
    block(-2.3, 2.5, 0.3, 2.3, -0.2, 1.75, brick)
    block(-2.34, 2.54, 0.26, 2.34, 0.98, 1.06, stone)
    gable(4.8, 2.0, 1.75, 0.95, (0.1, 1.3), 0.08, "x", slate, brick)

    def window(x, y, z, w, h, bars=1):
        box((w + 0.09, 0.05, h + 0.09), (x, y, z), stone, bevel=0)
        box((w, 0.08, h), (x, y, z), pane, bevel=0)
        for i in range(bars):
            box((0.03, 0.1, h), (x - w / 2 + w * (i + 1) / (bars + 1), y, z), stone, bevel=0)
        box((w, 0.1, 0.03), (x, y, z + h * 0.18), stone, bevel=0)

    def front_gable(x, w, y, wood, tall=1.75):
        """A bay that comes forward under its own gable."""
        block(x - w / 2, x + w / 2, y, 1.0, -0.2, tall, brick)
        gable(w, 1.6, tall, w * 0.52, (x, y + 0.8), 0.09, "y", slate, dash if wood else brick)
        if wood:
            box((w, 0.06, 0.07), (x, y - 0.01, tall + 0.03), timber, bevel=0)
            for k in (-0.25, 0, 0.25):
                tall_ = (0.5 - abs(k)) * w * 1.04
                box((0.05, 0.05, tall_), (x + k * w, y - 0.01, tall + tall_ / 2), timber, bevel=0)
        for s in (-1, 1):
            strut((x + s * (w / 2 + 0.08), y - 0.1, tall - 0.06), (x, y - 0.1, tall + w * 0.52 + 0.06), 0.04, dash if wood else stone, 4)
        lathe([(0.03, 0), (0.05, 0.06), (0, 0.3)], stone, sides=5, at=(x, y - 0.08, tall + w * 0.52))

    def bay(x, y, r, tall, mat, sides=8):
        """A many-sided window standing out from the wall."""
        lathe([(0, -0.2), (r, -0.2), (r, tall), (0, tall)], mat, sides=sides, at=(x, y, 0), smooth=False)
        for z in ((0.62, 1.42) if tall > 1.5 else (0.62,)):
            lathe([(r + 0.012, z - 0.24), (r + 0.012, z + 0.24)], pane, sides=sides, at=(x, y, 0), smooth=False)
            for k in range(sides):
                a = 2 * math.pi * k / sides
                box((0.06, 0.06, 0.5), (x + r * math.cos(a), y + r * math.sin(a), z), stone, bevel=0, turn=(0, 0, math.degrees(a)))
        lathe([(r + 0.05, tall - 0.08), (r + 0.05, tall + 0.05), (0, tall + 0.05)], stone, sides=sides, at=(x, y, 0), smooth=False)

    # From the left: the domed bay, the porch, two gables, the loggia and the last bay.
    bay(-2.05, 0.3, 0.5, 1.95, brick)
    lathe([(0.54, 0), (0.5, 0.2), (0.36, 0.42), (0.18, 0.55), (0.12, 0.6), (0.1, 0.75), (0.03, 0.85), (0, 1.1)], copper, sides=16, at=(-2.05, 0.3, 1.98))
    block(-1.5, -0.8, 0.0, 0.9, -0.2, 1.8, brick)
    plate([(-0.42, 0), (0.42, 0), (0.4, 0.22), (0.24, 0.32), (0.2, 0.55), (0, 0.72), (-0.2, 0.55), (-0.24, 0.32), (-0.4, 0.22)], 0.12, stone, at=(-1.15, 0.0, 1.78), bevel=0)
    block(-1.5, -0.8, -0.3, 0.1, 0.84, 1.0, stone)
    for x in (-1.45, -0.85):
        lathe([(0.09, -0.1), (0.09, 0.85), (0, 0.85)], brick, sides=6, at=(x, -0.25, 0))
        ball((0.07, 0.1, 0.12), (x, -0.27, 1.1), stone, detail=1)
    plate([(-0.2, 0), (0.2, 0), (0.2, 0.5), (0, 0.72), (-0.2, 0.5)], 0.06, timber, at=(-1.15, -0.02, 0.05), bevel=0)
    window(-1.15, -0.01, 1.4, 0.42, 0.45)
    front_gable(-0.3, 0.95, 0.05, True)
    front_gable(0.62, 0.85, 0.12, True)
    bay(-0.3, 0.05, 0.36, 0.98, stone)
    bay(0.62, 0.12, 0.33, 0.98, stone)
    window(-0.3, 0.04, 1.42, 0.55, 0.42, 2)
    window(0.62, 0.11, 1.42, 0.48, 0.42, 2)
    block(1.08, 1.82, -0.02, 0.35, 0.86, 1.02, stone)
    for x in (1.12, 1.34, 1.56, 1.78):
        lathe([(0.055, 0), (0.045, 0.86)], stone, sides=6, at=(x, 0.03, 0))
    window(1.45, 0.29, 1.42, 0.5, 0.42, 2)
    front_gable(2.2, 0.85, 0.15, False, 1.85)
    bay(2.2, 0.15, 0.37, 1.7, brick)
    for x, y in ((-1.55, 1.3), (0.15, 1.35), (1.45, 1.3)):
        box((0.42, 0.26, 0.75), (x, y, 2.85), brick, bevel=0)
        box((0.5, 0.33, 0.08), (x, y, 3.22), stone, bevel=0)
        for k in (-0.13, 0, 0.13):
            lathe([(0.045, 0), (0.035, 0.18), (0, 0.18)], M.roof_tiles(), sides=6, at=(x + k, y, 3.25))
    # A wartime hut, and the lawn's trees.
    hut = M.surface("hut boards", "#5e7360", 0.8, pattern="planks", scale=6, vary=0.2, bump=0.5)
    with group() as h:
        box((1.9, 0.85, 0.75), (0, 0, 0.3), hut, bevel=0)
        gable(1.9, 0.85, 0.67, 0.3, mat=M.surface("felt", "#4a4a4b", 0.95, scale=5, vary=0.2, bump=0.3), end=hut, over=0.07)
        for x in (-0.65, -0.25, 0.65):
            box((0.24, 0.05, 0.28), (x, -0.43, 0.4), dash, bevel=0)
            box((0.18, 0.07, 0.22), (x, -0.43, 0.4), pane, bevel=0)
        box((0.24, 0.05, 0.5), (0.2, -0.43, 0.3), dash, bevel=0)
        lathe([(0.05, 0), (0.05, 0.4), (0, 0.4)], M.iron(), sides=6, at=(0.5, 0.15, 0.8))
    moved(h.parts, (1.35, -1.95, 0), -10)
    for x, y, r in ((-2.1, -1.9, 0.5), (-1.2, -2.2, 0.36)):
        tube([(x, y, 0), (x, y, 0.7)], 0.07, M.wood(), sides=5)
        blob((r, r, r * 1.15), (x, y, 0.6 + r), M.leaves("#4f7b36"), detail=2, rough=0.35, seed=r * 9)
    raised()
    save("wonders/bletchley-park", texture=1024, limit=5000, samples=32)


# https://en.wikipedia.org/wiki/Sydney_Opera_House
def sydney_opera_house():
    """White tiled shells, all cut from one sphere, on a stepped podium of pink granite."""
    tile = M.surface("shell tiles", "#f1ede0", 0.3, pattern="tiles", scale=2.4, second="#e0d9c6", vary=0.05, bump=0.1, wear=0.1)
    inside, pane, pink = concrete("#cbbfa9"), M.surface("topaz glass", "#6d7468", 0.12, 0.2, pattern="plain", vary=0.2, wear=0), M.surface("pink granite", "#c4a08a", 0.8, scale=5, vary=0.15, bump=0.2)

    def shell(y, tall, wide, reach, lean, turn=1):
        """A sail: a ridge that falls away from a pointed tip, and curved ribs down to the floor on both sides.

        The mouth opens towards -Y when turn is 1.
        """
        ribs, steps = 7, 6
        first = math.radians(24)

        def spot(i, j, inset):
            """i goes from the floor to the ridge, and j from the mouth to the back."""
            t = j / ribs
            a = first + (math.pi / 2 - first) * t
            ridge = V((0, -lean + (reach + lean) * (math.sin(a) - math.sin(first)) / (1 - math.sin(first)), tall * math.cos(a) / math.cos(first)))
            floor = V((wide * math.cos(t * math.pi / 2) ** 0.75, reach * t, 0))
            u = i / steps
            p = floor.lerp(ridge, u)
            across = ridge - floor
            out = V((across.z, 0, -across.x)).normalized()
            p += out * math.sin(math.pi * u) * 0.2 * across.length
            return V((max(0, p.x - inset), y + turn * (p.y + inset * 0.6 * (j > 0)), max(0, p.z - inset * (i == steps))))

        w = ribs + 1
        for s in (-1, 1):
            side = lambda p: (p.x * s, p.y, p.z)
            sail = custom([side(spot(i, j, 0)) for i in range(steps + 1) for j in range(w)], [(i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j) for i in range(steps) for j in range(ribs - 1)] + [(i * w + ribs - 1, i * w + ribs, (i + 1) * w + ribs - 1) for i in range(steps)], tile, smooth=True)
            outward(sail, (0, y + turn * reach * 0.4, tall * 0.2))
            # The thick edge of concrete round the mouth.
            back = V((0, turn * 0.1, 0))
            rim = [spot(i, 0, 0) for i in range(steps + 1)] + [spot(i, 0, 0.08) for i in range(steps + 1)] + [spot(i, 0, 0.08) + back for i in range(steps + 1)]
            m = steps + 1
            two_sided(custom([side(p) for p in rim], [(k * m + i, k * m + i + 1, (k + 1) * m + i + 1, (k + 1) * m + i) for k in (0, 1) for i in range(steps)], inside))
        # Glass a little way inside the mouth, with bronze bars.
        edge = [spot(i, 0, 0.05) + V((0, turn * 0.14, 0)) for i in range(steps + 1)]
        m = steps + 1
        front = custom([(p.x, p.y, p.z) for p in edge] + [(-p.x, p.y, p.z) for p in edge], [(i, i + 1, m + i + 1, m + i) for i in range(steps)], pane)
        outward(front, (0, y + turn * 5, 0))
        for f in (-0.6, -0.2, 0.2, 0.6):
            tube([(f * p.x, p.y - turn * 0.02, p.z) for p in edge[:-1:2] + [edge[-1]]], 0.02, M.bronze(), sides=3, caps=False)

    with group() as house:
        slab([(-2.3, -1.5), (-1.2, -2.7), (1.2, -2.7), (2.3, -1.5), (2.3, 1.6), (1.6, 2.7), (-1.6, 2.7), (-2.3, 1.6)], -0.3, 0.22, pink)
        top = [(-2.1, -1.3), (-1.1, -2.45), (1.1, -2.45), (2.1, -1.3), (2.1, 1.5), (1.75, 1.95), (-1.75, 1.95), (-2.1, 1.5)]
        slab([(x * 0.97, y * 0.97) for x, y in top], 0.2, 0.42, pane)
        slab(top, 0.4, 0.62, pink)
        for i in range(4):
            block(-1.5, 1.5, 1.9, 2.6 - i * 0.16, 0.15, 0.31 + i * 0.1, concrete("#d3b5a0"))
        for x, k, turn in ((-1.02, 1.0, 5), (1.04, 0.86, -5)):
            with group() as hall:
                shell(-1.5, 1.5, 0.66, 1.25, 0.55)
                shell(-0.65, 2.6, 0.84, 1.6, 0.75)
                shell(0.3, 3.8, 0.96, 1.6, 0.95)
                shell(1.15, 1.9, 0.8, 1.3, 0.55, -1)
            moved(hall.parts, (x, 0, 0.6), turn, k)
        with group() as cafe:
            shell(-0.02, 0.95, 0.36, 0.5, 0.3)
            shell(0.1, 0.8, 0.32, 0.45, 0.28, -1)
        moved(cafe.parts, (-1.85, 2.05, 0.2), 10)
    moved(house.parts, turn=-74, scale=0.92)
    save("wonders/sydney-opera-house", texture=1024, limit=5000, samples=32)


# https://en.wikipedia.org/wiki/Aswan_Dam and https://skyscraperpage.com/b19572
def aswan_high_dam():
    """A broad bank of rock and clay across the Nile, its power station, and the tall lotus of the friendship monument."""
    bank = M.surface("rock fill", "#b99a6c", 0.95, pattern="hammered", scale=4, vary=0.35, bump=0.8, wear=0.5)
    white, sand = concrete("#e6dcc6"), M.surface("desert", "#d3b27c", 0.95, scale=2, vary=0.2, bump=0.3, wear=0.2)
    crest = lambda x: 0.75 - 0.09 * x * x

    def ground(x, y):
        c = crest(x)
        front = 2.0 - max(0, c - 0.32 - y) * 1.15
        back = 2.0 - max(0, y - c - 0.32) * 1.0
        if y < c and front > 1.0:
            front = max(front, 2.0 - max(0, c - 0.32 - y) * 1.15)
        side = 0.75 * ease(abs(x), 1.75, 2.5) * (1 if y < 0 else 0)
        return max(0.02 + side + 0.05 * rough(x, y, 2, 1), min(front, back) + 0.05 * rough(x, y, 3, 4))

    land(ground, bank, steps=28)
    slab([(-2.68, 1.1), (2.68, 1.1), (2.68, 2.68), (-2.68, 2.68)], 0.0, 1.42, water("#2b7391"))
    slab([(-1.75, -2.69), (1.75, -2.69), (1.75, -0.7), (-1.75, -0.7)], -0.3, 0.16, water("#2f7f8c"))
    # The road along the top.
    xs = [-2.7 + 5.4 * i / 14 for i in range(15)]
    slab([(x, crest(x) - 0.2) for x in xs] + [(x, crest(x) + 0.2) for x in reversed(xs)], 1.95, 2.09, M.surface("road", "#55524e", 0.9, vary=0.1, bump=0.1, wear=0))
    for off in (-0.26, 0.26):
        tube([(x, crest(x) + off, 2.08) for x in xs], 0.045, white, sides=4)
    # The power station, with white water leaving its twelve turbines.
    y = -1.2
    block(-1.7, 1.3, y, y + 0.65, -0.2, 0.75, white)
    block(-1.76, 1.36, y - 0.05, y + 0.7, 0.75, 0.85, white)
    block(-1.7, 1.3, y - 0.35, y, -0.2, 0.42, concrete("#cbbfa6"))
    foam = M.surface("foam", "#e6f0ee", 0.6, scale=5, vary=0.1, bump=0.6, wear=0)
    for i in range(12):
        x = -1.575 + i * 0.25
        box((0.16, 0.04, 0.4), (x, y - 0.005, 0.6), glass("#3f5a66"), bevel=0)
        box((0.17, 0.05, 0.3), (x, y - 0.35, 0.22), M.surface("recess", "#4a463e", 0.9, pattern="plain", wear=0), bevel=0)
        blob((0.13, 0.3 + 0.07 * (i % 3), 0.09), (x, y - 0.58, 0.15), foam, detail=1, rough=0.5, scale=2.5, seed=i)
    for x in (-1.3, -0.2, 0.9):
        for dx in (-0.12, 0.12):
            strut((x + dx, y + 0.3, 0.85), (x, y + 0.3, 1.5), 0.02, M.steel())
        strut((x - 0.16, y + 0.3, 1.32), (x + 0.16, y + 0.3, 1.32), 0.02, M.steel())
    # The lotus: five tall petals round a ring.
    cx, cy = 1.92, -1.75
    lathe([(0.75, 0), (0.75, 0.86), (0.7, 0.92), (0, 0.92)], sand, sides=20, at=(cx, cy, 0))
    base = 0.9
    profile = ((0, 0.52, 0.5), (0.8, 0.4, 0.4), (2.0, 0.31, 0.3), (3.4, 0.31, 0.3), (4.6, 0.42, 0.42), (5.2, 0.58, 0.4), (5.75, 0.8, 0.06))
    for k in range(5):
        a = 2 * math.pi * k / 5 - math.pi / 2
        out, side = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
        verts, faces = [], []
        for h, r, w in profile:
            p = V((cx, cy, base + h)) + out * r
            verts += [p - side * w * 0.5 - out * 0.05, p + out * 0.05, p + side * w * 0.5 - out * 0.05, p - out * 0.1]
        for i in range(len(profile) - 1):
            for j in range(4):
                faces.append((i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j))
        faces += [(0, 1, 2, 3), tuple(range(len(verts) - 4, len(verts)))]
        custom([tuple(v) for v in verts], faces, white)
    lathe([(0.36, 0), (0.5, 0), (0.5, 0.16), (0.36, 0.16), (0.36, 0)], white, sides=20, at=(cx, cy, base + 4.55), smooth=False)
    lathe([(0.2, 0), (0.2, 0.4), (0, 0.4)], M.stone("#3f3b38"), sides=8, at=(cx, cy, base))
    for x, y in ((-2.3, -1.2), (-2.2, -2.2), (-2.3, -1.7)):
        with group() as tree:
            palm(0, 0, 1.3, M.leaves("#5c8a3c"), M.wood("#8a7355"))
        moved(tree.parts, (x, y, 0.6), scale=0.65)
    raised()
    save("wonders/aswan-high-dam", texture=1024, limit=5000, samples=32)


ALL = {
    "wonders/statue-of-liberty": statue_of_liberty,
    "wonders/brooklyn-bridge": brooklyn_bridge,
    "wonders/trans-siberian-railway": trans_siberian,
    "wonders/pasteur-institute": pasteur_institute,
    "wonders/panama-canal": panama_canal,
    "wonders/eiffel-tower": eiffel_tower,
    "wonders/hoover-dam": hoover_dam,
    "wonders/empire-state-building": empire_state,
    "wonders/bletchley-park": bletchley_park,
    "wonders/sydney-opera-house": sydney_opera_house,
    "wonders/aswan-high-dam": aswan_high_dam,
}
