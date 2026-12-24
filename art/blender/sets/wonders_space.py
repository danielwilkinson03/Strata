"""Wonders from the Apollo Program to the first Mars base. In tile units: each fits 5.5 by 5.5 and is at most 9 high."""
import math
import random

import materials as M
from kit import V, ball, blob, box, custom, group, lathe, loft, moved, plate, save, tube
from wonders_modern import block, circle, concrete, ease, glass, grass, land, outward, paint, palm, raised, rough, slab, strut, water, windows

STEEL = "#c3c8cc"


def sweep(points, wide, deep, mat, out, closed=False):
    """A square bar along some points. out gives the direction of its depth at each point."""
    n = len(points)
    verts, faces = [], []
    for i, p in enumerate(points):
        p = V(p)
        before, after = V(points[i - 1] if i or closed else p), V(points[(i + 1) % n] if i < n - 1 or closed else p)
        along = (after - before).normalized()
        o = V(out(i)).normalized()
        side = along.cross(o).normalized()
        verts += [p + side * wide / 2 * a + o * deep / 2 * b for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for i in range(n if closed else n - 1):
        a, b = i * 4, (i + 1) % n * 4
        faces += [(a + j, a + (j + 1) % 4, b + (j + 1) % 4, b + j) for j in range(4)]
    if not closed:
        faces += [(3, 2, 1, 0), tuple(n * 4 - 4 + j for j in range(4))]
    return custom([tuple(v) for v in verts], faces, mat)


def shell_of(profile, a0, a1, sides, mat, at=(0, 0, 0), smooth=True):
    """Part of a turned shape, between two angles in degrees. profile is a closed loop of (radius, height)."""
    n, m = sides + 1, len(profile)
    verts = []
    for k in range(n):
        a = math.radians(a0 + (a1 - a0) * k / sides)
        verts += [(at[0] + r * math.cos(a), at[1] + r * math.sin(a), at[2] + h) for r, h in profile]
    faces = [(k * m + i, k * m + (i + 1) % m, (k + 1) * m + (i + 1) % m, (k + 1) * m + i) for k in range(sides) for i in range(m)]
    faces += [tuple(range(m)), tuple(range((n - 1) * m, n * m))]
    o = custom(verts, faces, mat, smooth=smooth)
    if smooth:
        from kit import sharpen

        sharpen(o, 40)
    return o


def earth():
    """The curve of the Earth that things in orbit hang over, on a dark stand."""
    sea = M.surface("earth", "#1f5c93", 0.35, pattern="wood", scale=0.19, second="#5f8f4a", vary=0.2, bump=0.05, wear=0)
    lathe([(2.6, -0.3), (2.6, 0.1), (2.5, 0.16), (0, 0.16)], paint("#30353c", 0.4, 0.4), sides=40)
    r, low = 3.3, 2.05
    lathe([(math.sqrt(r * r - (low + 1.25 * t) ** 2) if t < 1 else 0, 0.14 + 1.25 * t) for t in (0, 0.15, 0.32, 0.5, 0.67, 0.82, 0.94, 1)], sea, sides=36)
    cloud = M.surface("cloud", "#eef2f3", 0.9, scale=3, vary=0.08, bump=0.3, wear=0)
    rnd = random.Random(4)
    over = lambda x, y, up: (x, y, 0.14 + up + math.sqrt(max(0, r * r - x * x - y * y)) - low)
    for i in range(12):
        # A streak that curls round the pole, thin at both ends.
        a, d, long = 2 * math.pi * i / 12 + rnd.uniform(-0.2, 0.2), rnd.uniform(0.7, 2.2), rnd.uniform(1.0, 1.9)
        curl, seed, n = rnd.uniform(-0.25, 0.25), rnd.uniform(0, 50), 9
        verts = []
        for k in range(n + 1):
            t = k / n
            b, q = a + long * t / d, d + curl * t
            w = 0.1 * math.sin(math.pi * t) ** 0.7 * (1 + 0.5 * rough(t * 3, seed, 1.5, 1))
            shift = 0.05 * math.sin(t * 6 + seed)
            for off, up in ((-w, 0.0), (0, 0.045), (w, 0.0)):
                verts.append(over((q + shift + off) * math.cos(b), (q + shift + off) * math.sin(b), up))
        outward(custom(verts, [(k * 3 + j, k * 3 + j + 1, k * 3 + j + 4, k * 3 + j + 3) for k in range(n) for j in (0, 1)], cloud, smooth=True), (0, 0, -3))


# https://apollomaniacs.com/apollo/mobile_launcher_en.htm and https://en.wikipedia.org/wiki/Apollo_program
def apollo_program():
    """A Saturn V beside its red launch tower, on the pad."""
    white, black, red, grey = paint("#eceae4", 0.4), paint("#1e1f22", 0.45), M.surface("launch tower", "#b8412a", 0.55, 0.1, scale=5, vary=0.18, bump=0.1, wear=0.5), concrete("#b4b1a8")
    # The pad: a sloping mound with a flame trench through it.
    octagon = lambda r: [(r * math.cos(math.pi / 4 * k + math.pi / 8), r * math.sin(math.pi / 4 * k + math.pi / 8)) for k in range(8)]
    a, b = octagon(2.85), octagon(2.2)
    custom([(*p, -0.3) for p in a] + [(*p, 0.5) for p in b], [tuple(range(7, -1, -1)), tuple(range(8, 16))] + [(k, (k + 1) % 8, 8 + (k + 1) % 8, 8 + k) for k in range(8)], grey)
    block(-0.95, -0.25, -2.55, 2.0, 0.1, 0.53, M.surface("flame trench", "#4b443d", 0.95, scale=3, vary=0.35, bump=0.3, wear=0.1))
    # The launcher platform on its legs.
    steel = paint("#8f9698", 0.55, 0.3)
    for x in (-1.45, 1.5):
        for y in (-0.95, 0.95):
            block(x - 0.13, x + 0.13, y - 0.13, y + 0.13, 0.4, 0.95, steel)
    block(-1.7, 1.75, -1.2, 1.2, 0.85, 1.22, steel)
    for i in range(9):
        block(-1.62 + i * 0.4, -1.55 + i * 0.4, -1.23, -1.18, 0.85, 1.22, steel)
    # The rocket.
    cx, z = -0.6, 1.36
    turned = lambda profile, mat, sides=20: lathe(profile, mat, sides=sides, at=(cx, 0, z))
    turned([(0.44, 0), (0.44, 1.62), (0.44, 1.72), (0.44, 3.02), (0.31, 3.3), (0.31, 3.98), (0.235, 4.2), (0.235, 4.62), (0.1, 4.95), (0, 4.95)], white)

    def panel(r, z0, z1, a0, a1, mat=black, r1=None):
        n = max(2, round((a1 - a0) / 18))
        r1 = r1 or r
        verts = []
        for k in range(n + 1):
            t = math.radians(a0 + (a1 - a0) * k / n)
            verts += [(cx + (r + 0.008) * math.cos(t), (r + 0.008) * math.sin(t), z + z0), (cx + (r1 + 0.008) * math.cos(t), (r1 + 0.008) * math.sin(t), z + z1)]
        outward(custom(verts, [(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1) for k in range(n)], mat, smooth=True), (cx, 0, z + z0))

    for k in range(4):
        panel(0.44, 0.0, 0.52, k * 90 + 9, k * 90 + 45)
        panel(0.44, 1.02, 1.42, k * 90 + 9, k * 90 + 45)
    panel(0.44, 1.62, 1.8, 0, 360)
    for k in range(2):
        panel(0.44, 2.86, 3.02, k * 180, k * 180 + 90)
    panel(0.31, 3.3, 3.42, 0, 360)
    panel(0.31, 3.88, 3.98, 0, 360)
    silver = M.steel(STEEL)
    lathe([(0.245, 4.24), (0.245, 4.5)], silver, sides=20, at=(cx, 0, z))
    panel(0.44, 2.15, 2.7, -100, -80, paint("#b03a2c"))
    # Escape tower.
    for k in range(4):
        t = math.pi / 2 * k + math.pi / 4
        strut((cx + 0.09 * math.cos(t), 0.09 * math.sin(t), z + 4.9), (cx + 0.03 * math.cos(t), 0.03 * math.sin(t), z + 5.3), 0.014, red)
    turned([(0.05, 5.26), (0.05, 5.78), (0, 5.95)], white, 8)
    # Fins and engines.
    for k in range(4):
        t = math.pi / 2 * k + math.pi / 4
        lathe([(0.13, -0.08), (0.15, 0.0), (0.1, 0.35), (0, 0.6)], white, sides=8, at=(cx + 0.42 * math.cos(t), 0.42 * math.sin(t), z))
        plate([(0.4, 0.0), (0.76, -0.08), (0.7, 0.18), (0.42, 0.46)], 0.04, white, at=(cx, 0, z), across=(math.cos(t), math.sin(t), 0), bevel=0)
        lathe([(0.17, -0.28), (0.09, -0.05), (0.09, 0.02)], M.iron(), sides=10, at=(cx + 0.36 * math.cos(t), 0.36 * math.sin(t), z))
    # The tower, its floors, arms, lifts and crane.
    tx, w, base, top = 0.95, 0.42, 1.22, 7.35
    for sx in (-1, 1):
        for sy in (-1, 1):
            strut((tx + sx * w * 1.15, sy * w * 1.15, base), (tx + sx * w, sy * w, base + 0.7), 0.06, red, 4)
            strut((tx + sx * w, sy * w, base + 0.7), (tx + sx * w, sy * w, top), 0.05, red, 4)
    floors = 11
    lift = (top - base - 0.7) / floors
    for i in range(floors + 1):
        z0 = base + 0.7 + i * lift
        box((w * 2 + 0.12, w * 2 + 0.12, 0.05), (tx, 0, z0), red, bevel=0)
        if i < floors:
            for a, b in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
                a, b = (a, b) if i % 2 else (b, a)
                strut((tx + a[0] * w, a[1] * w, z0), (tx + b[0] * w, b[1] * w, z0 + lift), 0.028, red)
    block(tx - 0.17, tx + 0.17, -0.12, 0.22, base, top, M.surface("lift shaft", "#8f3a2a", 0.6, scale=4, vary=0.2))
    for i, (h, r) in enumerate(((0.75, 0.44), (1.55, 0.44), (2.2, 0.44), (2.9, 0.44), (3.45, 0.31), (3.95, 0.31), (4.35, 0.24), (4.72, 0.18))):
        y = -0.16 if i % 2 else 0.16
        x0, x1 = cx + r - 0.02, tx - w
        if i == 7:
            block(cx + 0.12, cx + 0.42, y - 0.13, y + 0.13, z + h - 0.1, z + h + 0.14, white)
        for dz in (0, 0.14):
            box((x1 - x0, 0.1, 0.03), ((x0 + x1) / 2, y, z + h + dz), red, bevel=0)
        n = 4
        for k in range(n):
            u, v = x0 + (x1 - x0) * k / n, x0 + (x1 - x0) * (k + 1) / n
            strut((u, y, z + h + (0.14 if k % 2 else 0)), (v, y, z + h + (0 if k % 2 else 0.14)), 0.018, red)
    lathe([(0.12, 0), (0.12, 0.3), (0, 0.3)], red, sides=8, at=(tx, 0, top))
    box((1.75, 0.14, 0.13), (tx - 0.22, 0, top + 0.36), red, bevel=0)
    box((0.3, 0.28, 0.26), (tx + 0.55, 0, top + 0.36), paint("#e0ded6"), bevel=0)
    strut((tx, 0, top + 0.8), (tx - 1.05, 0, top + 0.42), 0.018, red)
    strut((tx, 0, top + 0.8), (tx + 0.55, 0, top + 0.42), 0.018, red)
    strut((tx, 0, top + 0.3), (tx, 0, top + 1.2), 0.025, red)
    # Fuel balls and floodlights at the edge of the pad.
    for x, y in ((-2.05, 1.05), (2.05, 1.1)):
        ball(0.36, (x, y, 0.82), white, detail=2)
        lathe([(0.2, 0), (0.24, 0.3)], steel, sides=8, at=(x, y, 0.35))
    save("wonders/apollo-program", texture=1024, limit=5000, samples=32)


# https://en.wikipedia.org/wiki/Human_Genome_Project and https://rotel.pressbooks.pub/genetics/chapter/geometry-of-the-double-helix/
def human_genome():
    """A giant double helix, right-handed and with ten rungs to a turn, in front of a sequencing laboratory."""
    slab(circle(2.7, 32), -0.3, 0.06, concrete("#cfccc4"))
    slab(circle(2.15, 28, (0, -0.4)), 0.02, 0.1, grass())
    white = concrete("#eceae4")
    glassy = glass("#2f6078")
    # The laboratory curves round behind.
    for r0, r1, z0, z1, mat in ((1.72, 2.6, -0.2, 0.22, white), (1.78, 2.55, 0.2, 1.0, glassy), (1.68, 2.64, 0.98, 1.12, white), (1.84, 2.5, 1.1, 1.85, glassy), (1.74, 2.58, 1.83, 1.98, white)):
        shell_of([(r0, z0), (r1, z0), (r1, z1), (r0, z1)], 8, 172, 18, mat)
    for k in range(17):
        # Window bars, showing on both the inner and the outer wall.
        a = 11 + 158 * k / 16
        t = math.radians(a)
        box((0.8, 0.05, 0.8), (2.165 * math.cos(t), 2.165 * math.sin(t), 0.6), white, bevel=0, turn=(0, 0, a))
        box((0.7, 0.05, 0.75), (2.17 * math.cos(t), 2.17 * math.sin(t), 1.47), white, bevel=0, turn=(0, 0, a))
    for r0, r1, z in ((1.76, 2.57, 0.6), (1.82, 2.52, 1.47)):
        shell_of([(r0, z), (r1, z), (r1, z + 0.04), (r0, z + 0.04)], 7.6, 172.4, 18, white)
    for a in (25, 60, 95, 130, 158):
        t = math.radians(a)
        box((0.4, 0.3, 0.16), (2.16 * math.cos(t), 2.16 * math.sin(t), 2.05), paint("#9aa3a6", 0.5, 0.3), bevel=0.015, turn=(0, 0, a + 90))
    # The helix stands on a round step.
    lathe([(1.35, 0), (1.35, 0.22), (1.2, 0.26), (1.2, 0.42), (0, 0.42)], paint("#3b4650", 0.35, 0.3), sides=32, at=(0, -0.45, 0.05))
    tall, radius, turns, low = 7.7, 0.98, 1.75, 0.5
    # The two strands are not opposite each other, which leaves one wide groove and one narrow one.
    spot = lambda t, s: (radius * math.cos(2 * math.pi * turns * t + s * 2.45), -0.45 + radius * math.sin(2 * math.pi * turns * t + s * 2.45), low + tall * t)
    strands = (paint("#e9b23c", 0.3, 0.2), paint("#d7dde0", 0.3, 0.3))
    n = 44
    for s in (0, 1):
        tube([spot(i / n, s) for i in range(n + 1)], 0.165, strands[s], sides=9)
        ball(0.2, spot(0, s), strands[s], detail=1)
        ball(0.2, spot(1, s), strands[s], detail=1)
    bases = {"A": paint("#c9443a", 0.35), "T": paint("#3f7fc0", 0.35), "G": paint("#4a9a5a", 0.35), "C": paint("#e58a35", 0.35)}
    pair = {"A": "T", "T": "A", "G": "C", "C": "G"}
    for i, letter in enumerate("GATTACAGCTTGCAAGTC"):
        t = (i + 0.5) / 18
        a, b = V(spot(t, 0)), V(spot(t, 1))
        m = (a + b) / 2
        tube([a, m], 0.1, bases[letter], sides=7, caps=False)
        tube([m, b], 0.1, bases[pair[letter]], sides=7, caps=False)
        ball(0.12, m, white, detail=1)
    raised()
    save("wonders/human-genome-project", texture=1024, limit=5000, samples=32)


# https://science.nasa.gov/mission/hubble/observatory/design
def hubble_telescope():
    """The telescope with its door open and its solar panels spread, over the curve of the Earth."""
    earth()
    foil = M.surface("silver blanket", "#cfd3d6", 0.32, 0.75, pattern="bricks", scale=1.7, second="#b4b9bd", vary=0.2, bump=0.5, wear=0.3)
    dark, white, gold = paint("#17191d", 0.6), paint("#e6e6e2", 0.4), M.surface("gold blanket", "#d9a441", 0.35, 0.8, pattern="hammered", scale=5, vary=0.2, bump=0.3)
    cell = M.surface("solar cells", "#243a63", 0.25, 0.3, pattern="bricks", scale=2.4, second="#8796ad", vary=0.12, bump=0.1, wear=0)
    lathe([(0.3, 0), (0.14, 0.3), (0.09, 1.2), (0.09, 3.2)], paint("#30353c", 0.4, 0.4), sides=12, at=(0, 0, 1.3))
    # Made lying along x, then tilted: the open end is on the left.
    turned = lambda profile, mat, sides=24: lathe(profile, mat, sides=sides, axis=(-1, 0, 0))
    with group() as craft:
        turned([(0, -1.75), (0.72, -1.75), (0.8, -1.68), (0.8, -0.35), (0.6, -0.1), (0.6, 2.15), (0.54, 2.15), (0.54, 1.2), (0, 1.2)], foil)
        turned([(0.535, 1.22), (0.535, 2.14)], dark).data.flip_normals()
        for h, r in ((-1.2, 0.815), (-0.7, 0.815), (0.0, 0.615), (0.75, 0.615), (1.45, 0.615), (2.1, 0.615)):
            turned([(r - 0.03, h), (r + 0.015, h), (r + 0.015, h + 0.06), (r - 0.03, h + 0.06)], white)
        turned([(0.815, -0.62), (0.815, -0.42)], gold)
        # The door, hinged at the top.
        q = V((-0.5, 0, 0.87))
        lathe([(0, 0), (0.6, 0), (0.6, 0.05), (0, 0.05)], foil, sides=20, at=V((-2.18, 0, 0.6)) + q * 0.58, axis=(-0.87, 0, -0.5))
        for y in (-0.16, 0.16):
            strut((-1.95, y, 0.6), V((-2.2, y, 0.62)) + q * 0.3, 0.035, gold, 4)
        # Handrails and boxes round the body.
        for a in range(0, 360, 60):
            t = math.radians(a)
            box((0.9, 0.05, 0.05), (1.1, 0.83 * math.cos(t), 0.83 * math.sin(t)), gold, bevel=0)
            box((0.32, 0.24, 0.07), (0.15 + 0.3 * (a % 120 > 0), 0.63 * math.cos(t + 0.5), 0.63 * math.sin(t + 0.5)), white, bevel=0, turn=(math.degrees(t + 0.5) - 90, 0, 0))
        # Solar panels, one each side.
        for s in (-1, 1):
            strut((-0.35, s * 0.55, 0), (-0.35, s * 1.05, 0), 0.05, white, 6)
            box((2.3, 1.45, 0.05), (-0.35, s * 1.8, 0), cell, bevel=0)
            for x in (-1.5, -0.35, 0.8):
                box((0.06, 1.5, 0.08), (x, s * 1.8, 0), white, bevel=0)
            for y in (1.06, 1.8, 2.53):
                box((2.36, 0.05, 0.08), (-0.35, s * y, 0), white, bevel=0)
        # Aerials on booms, above and below.
        for s in (-1, 1):
            strut((0.35, 0, s * 0.6), (0.35, 0, s * 1.3), 0.035, white, 5)
            lathe([(0.0, 0), (0.17, 0.03), (0.28, 0.12), (0.26, 0.12), (0, 0.05)], white, sides=14, at=(0.35, 0, s * 1.3), axis=(0, -0.3, s))
    from mathutils import Matrix

    tilt = Matrix.Translation((0.05, 0, 4.9)) @ Matrix.Rotation(math.radians(-16), 4, "Z") @ Matrix.Rotation(math.radians(30), 4, "Y") @ Matrix.Rotation(math.radians(24), 4, "X") @ Matrix.Scale(1.06, 4)
    for o in craft.parts:
        o.data.transform(tilt)
    save("wonders/hubble-telescope", texture=1024, limit=5000, samples=32)


# https://cms.cern/detector and https://en.wikipedia.org/wiki/The_Globe_of_Science_and_Innovation
def large_hadron_collider():
    """The ring of blue magnets, the layers of a giant detector, and the wooden Globe of CERN."""
    slab(circle(2.72, 36), -0.3, 0.05, grass())
    lathe([(2.05, 0), (2.7, 0), (2.7, 0.09), (2.05, 0.09), (2.05, 0)], concrete("#b9b7b0"), sides=48, smooth=False)
    blue, silver, orange = paint("#2f62a8", 0.35, 0.1), M.steel(STEEL), paint("#d9782d", 0.45)
    count = 18
    for k in range(count):
        a = 2 * math.pi * k / count
        step = 2 * math.pi / count
        ends = [(2.38 * math.cos(a + s * step * 0.42), 2.38 * math.sin(a + s * step * 0.42), 0.4) for s in (-1, 1)]
        tube(ends, 0.19, blue, sides=8)
        tube([ends[1], (2.38 * math.cos(a + step * 0.58), 2.38 * math.sin(a + step * 0.58), 0.4)], 0.14, silver, sides=6, caps=False)
        box((0.32, 0.12, 0.25), (2.38 * math.cos(a), 2.38 * math.sin(a), 0.15), orange if k % 3 == 0 else silver, bevel=0, turn=(0, 0, math.degrees(a)))
        c = (V(ends[0]) + V(ends[1])) / 2
        box((0.4, 0.04, 0.4), (c.x, c.y, 0.4), paint("#e8e8e4"), bevel=0, turn=(0, 0, math.degrees(a)))
    # The Globe: slats of wood round a ball.
    gx, gy, r = 1.0, 0.75, 1.18
    wood, inner = M.wood("#c08a58"), M.surface("globe shell", "#8a603f", 0.8, pattern="planks", scale=5, vary=0.2, bump=0.3)
    ring = [(r * 0.94 * math.cos(t), 0.98 + r * 0.94 * math.sin(t) * 0.92) for t in [math.radians(-62 + 152 * k / 9) for k in range(10)]]
    lathe([(0, 0)] + ring[:-1] + [(0, ring[-1][1])], inner, sides=24, at=(gx, gy, 0))
    for k in range(18):
        t = 2 * math.pi * k / 18
        pts = [(gx + p * 1.05 * math.cos(t), gy + p * 1.05 * math.sin(t), 0.98 + (h - 0.98) * 1.05) for p, h in ring[:-1]]
        sweep(pts, 0.07, 0.07, wood, lambda i, t=t: (math.cos(t), math.sin(t), 0.02))
    for h in (0.4, 0.98, 1.5):
        q = r * math.sqrt(max(0, 1 - ((h - 0.98) / (r * 0.92)) ** 2)) * 1.0
        lathe([(q - 0.03, -0.03), (q + 0.02, -0.03), (q + 0.02, 0.03), (q - 0.03, 0.03)], wood, sides=24, at=(gx, gy, h))
    lathe([(0.4, 0), (0.36, 0.06), (0, 0.08)], silver, sides=14, at=(gx, gy, ring[-2][1] + 0.05))
    # The detector, twelve-sided like CMS, seen end on.
    with group() as cms:
        def layer(r0, r1, y0, y1, mat, sides=12):
            lathe([(r0, y0), (r1, y0), (r1, y1), (r0, y1), (r0, y0)], mat, sides=sides, axis=(0, -1, 0), smooth=False)

        red, yellow, green, dark = paint("#a92f27", 0.45), paint("#e0b23a", 0.4), paint("#4d8f58", 0.45), paint("#2b2f34", 0.5, 0.3)
        layer(0.0, 1.36, -0.55, 0.62, dark)
        for r0, r1 in ((1.22, 1.46), (0.98, 1.14), (0.76, 0.9)):
            layer(r0, r1, -0.6, 0.74, red)
        for r0 in (1.14, 0.9):
            for k in range(12):
                t = 2 * math.pi * (k + 0.5) / 12
                m = r0 + 0.04
                box((0.42 * m / 1.1, 0.06, 0.07), (m * 0.966 * math.cos(t), -0.68, m * 0.966 * math.sin(t)), silver, bevel=0, turn=(0, -math.degrees(t) + 90, 0))
        for k in range(12):
            t = 2 * math.pi * k / 12
            strut((0.76 * math.cos(t), -0.72, 0.76 * math.sin(t)), (1.24 * math.cos(t), -0.72, 1.24 * math.sin(t)), 0.03, red, 4)
        layer(0.6, 0.72, -0.6, 0.8, silver, 20)
        layer(0.42, 0.6, -0.6, 0.72, yellow, 16)
        layer(0.27, 0.42, -0.6, 0.77, green, 16)
        layer(0.07, 0.27, -0.6, 0.7, paint("#cfd6da", 0.3, 0.4), 12)
        for k in range(18):
            t = 2 * math.pi * k / 18
            box((0.17, 0.02, 0.02), (0.51 * math.cos(t), -0.73, 0.51 * math.sin(t)), dark, bevel=0, turn=(0, -math.degrees(t), 0))
        strut((0, -1.15, 0), (0, 1.0, 0), 0.05, silver, 8)
        for s in (-1, 1):
            box((0.32, 1.2, 0.7), (s * 0.85, 0, -1.2), red, bevel=0.02)
        box((2.3, 1.4, 0.14), (0, 0, -1.47), dark, bevel=0.02)
    moved(cms.parts, (-0.82, -0.8, 1.52), 6, 0.92)
    raised()
    save("wonders/large-hadron-collider", texture=1024, limit=5000, samples=32)


# https://en.wikipedia.org/wiki/Burj_Khalifa
def burj_khalifa():
    """Three wings round a core, each stepping back in turn as the tower climbs, with the fountain lake at its foot."""
    skin = windows("#567a94", "#d3e2ea", 2.2, 0.18)
    steel, band = M.steel("#d5dade"), paint("#55616b", 0.35, 0.5)
    slab(circle(2.7, 36), -0.3, 0.06, M.stone("#d8c8a8", 2.4))
    lake = [(-2.45, -0.85), (-2.1, -1.65), (-1.2, -2.3), (0, -2.55), (1.2, -2.3), (2.1, -1.65), (2.45, -0.85), (1.7, -1.05), (0.95, -1.55), (0, -1.75), (-0.95, -1.55), (-1.7, -1.05)]
    slab(lake, 0.0, 0.1, water("#2f8fa3"))
    spray = M.surface("spray", "#eaf4f5", 0.5, scale=4, vary=0.05, bump=0.4, wear=0)
    for i in range(9):
        t = math.radians(-90 + (i - 4) * 14)
        x, y = 2.08 * math.cos(t), 2.12 * math.sin(t)
        lathe([(0.055, 0), (0.025, 0.2), (0.05, 0.45 + 0.2 * (i % 2)), (0, 0.6 + 0.2 * (i % 2))], spray, sides=5, at=(x, y, 0.1))
    turns = (-90, 30, 150)

    def wing(angle, long, wide, z0, z1, mat):
        """A wing with a rounded end, from the core outwards."""
        t = math.radians(angle)
        c, s = math.cos(t), math.sin(t)
        nose = [(long - wide / 2 + wide / 2 * math.cos(math.radians(a)), wide / 2 * math.sin(math.radians(a))) for a in (-90, -54, -18, 18, 54, 90)]
        slab([(u * c - v * s, u * s + v * c) for u, v in [(0, -wide / 2)] + nose + [(0, wide / 2)]], z0, z1, mat)

    # Each wing in turn loses its outer end at the next step up: a spiral of terraces.
    longs = (1.45, 1.26, 1.08, 0.91, 0.75, 0.6, 0.47, 0.36)
    wides = (0.6, 0.58, 0.55, 0.52, 0.48, 0.44, 0.4, 0.36)
    for w, angle in enumerate(turns):
        for k, long in enumerate(longs):
            top = 1.05 + (3 * k + w) * 0.245
            low = 0.0 if k == 0 else 1.0 + (3 * (k - 1) + w) * 0.245
            wing(angle, long, wides[k], low, top - 0.02, skin)
            wing(angle, long + 0.02, wides[k] + 0.04, top - 0.05, top, steel)
            if k in (1, 3, 5):
                wing(angle, long + 0.012, wides[k] + 0.024, top - 0.5, top - 0.42, band)
            # Bright upright fins.
            t = math.radians(angle)
            for v in (-0.5, 0.5):
                for f in (0.35, 0.72):
                    u, q = (long - wides[k] / 2) * f + 0.1, v * wides[k]
                    box((0.025, 0.025, top - low), (u * math.cos(t) - q * math.sin(t), u * math.sin(t) + q * math.cos(t), (top + low) / 2), steel, bevel=0, turn=(0, 0, angle))
        wing(angle, 1.8, 0.95, -0.1, 0.36, concrete("#d9d4c8"))
        wing(angle, 1.84, 1.0, 0.36, 0.42, steel)
    lathe([(0.3, 0), (0.3, 6.95), (0.24, 7.0), (0.24, 7.35), (0.17, 7.4), (0.17, 7.75), (0.1, 7.8), (0.1, 8.15), (0.05, 8.2), (0.035, 8.55), (0, 8.87)], skin, sides=12, at=(0, 0, 0))
    for z, r in ((6.95, 0.32), (7.37, 0.25), (7.77, 0.18), (8.17, 0.11)):
        lathe([(0, 0), (r, 0), (r, 0.05), (0, 0.05)], steel, sides=12, at=(0, 0, z))
    for a in (-160, -18, 58, 88, 118, -128, -52, 200):
        t = math.radians(a)
        with group() as tree:
            palm(0, 0, 1.1, M.leaves("#4f7f3a"), M.wood("#8a7355"))
        moved(tree.parts, (2.3 * math.cos(t), 2.3 * math.sin(t) if a not in (-128, -52) else -1.35, 0.05), a, 0.52)
    raised()
    save("wonders/burj-khalifa", texture=1024, limit=5000, samples=32)


# https://en.wikipedia.org/wiki/Svalbard_Global_Seed_Vault
def svalbard_seed_vault():
    """The concrete wedge of the entrance standing out of a snowy mountain, with its band of glowing glass."""
    snow = M.surface("snow", "#e9eff4", 0.75, scale=1.8, vary=0.1, bump=0.3, wear=0.1)
    rock, wall = M.surface("dark rock", "#5d5751", 0.95, scale=3, vary=0.4, bump=0.8, wear=0.8), concrete("#a9a9a4")
    slope = lambda x, y: 0.12 + 3.6 * ease(y, -1.1, 3.1) * (1 - 0.16 * (x / 2.7) ** 2) + 0.2 * rough(x, y, 0.9, 2) * ease(y, -1.8, 0) + 0.05 * rough(x, y, 3, 6)
    land(slope, snow, steps=22)
    rnd = random.Random(8)
    for i in range(20):
        x, y = rnd.uniform(-2.45, 2.45), rnd.uniform(-0.6, 2.4)
        if abs(x) < 0.95 and y < 1.9:
            continue
        r = rnd.uniform(0.18, 0.42)
        blob((r * 1.3, r, r * 0.7), (x * 0.93, y, slope(x, y) - 0.02), rock, detail=1, rough=0.6, scale=1.4, seed=i)
    # The wedge: tall and narrow, wider at the top of the front, running back into the hill.
    f, b, w, top = -1.35, 2.2, 0.56, 3.45
    side = [(f + 0.22, -0.3), (f, top), (b, top + 0.12), (b, 1.0)]
    for s in (-1, 1):
        plate(side, 0.16, wall, at=(s * w, 0, 0), across=(0, 1, 0), up=(0, 0, 1), bevel=0)
    block(-w, w, f + 0.3, b, 0, top - 0.25, wall)
    block(-w - 0.05, w + 0.05, f + 0.14, b, top - 0.12, top - 0.02, wall)
    # The artwork: broken mirrors and prisms, lit turquoise, on the roof and the top of the front.
    tones = [M.surface(f"ice glass {c}", c, 0.12, 0.35 if c != "#e9fffb" else 0.1, pattern="plain", vary=0.1, wear=0.5) for c in ("#38c7b8", "#7be6d8", "#e9fffb", "#1f8f98", "#a9d8e6")]
    glow = M.surface("glow", "#59dccd", 0.3, pattern="plain", vary=0.1, wear=0)
    block(-0.47, 0.47, f + 0.15, f + 0.34, 1.75, top - 0.06, glow)
    block(-0.47, 0.47, f + 0.1, f + 1.75, top - 0.04, top + 0.0, glow)
    for i in range(7):
        for j in range(4):
            x = -0.35 + j * 0.233
            lean = lambda: rnd.uniform(-22, 22)
            box((0.24, 0.05, 0.25), (x, f + 0.12, 1.88 + i * 0.222), rnd.choice(tones), bevel=0, turn=(lean(), 0, lean()))
            box((0.24, 0.24, 0.05), (x, f + 0.22 + i * 0.225, top + 0.03), rnd.choice(tones), bevel=0, turn=(lean(), lean(), 0))
    # Doors, light above them, and the steel bridge that leads in.
    steel, dark = M.steel("#9aa3a8"), paint("#3b4248", 0.5, 0.4)
    block(-0.47, 0.47, f + 0.24, f + 0.36, 0.2, 1.75, wall)
    block(-0.33, 0.33, f + 0.2, f + 0.3, 0.42, 1.42, dark)
    block(-0.3, -0.015, f + 0.18, f + 0.28, 0.45, 1.38, steel)
    block(0.015, 0.3, f + 0.18, f + 0.28, 0.45, 1.38, steel)
    block(-0.3, 0.3, f + 0.12, f + 0.25, 1.5, 1.6, M.surface("lamp", "#ffeebb", 0.4, pattern="plain", wear=0))
    block(-0.42, 0.42, -2.62, f + 0.3, 0.3, 0.4, steel)
    for s in (-1, 1):
        for y in (-2.55, -2.1, -1.65, -1.25):
            strut((s * 0.42, y, -0.1), (s * 0.42, y, 0.85), 0.03, dark, 4)
        for z in (0.62, 0.85):
            strut((s * 0.42, -2.6, z), (s * 0.42, f + 0.15, z), 0.025, dark, 4)
    raised()
    save("wonders/svalbard-seed-vault", texture=1024, limit=5000, samples=32)


# https://en.wikipedia.org/wiki/International_Space_Station and https://en.wikipedia.org/wiki/SARJ
def space_station():
    """The long truss with eight golden wings, white radiators and the line of modules, over the curve of the Earth."""
    earth()
    white, silver, dark = paint("#e4e4e0", 0.45), M.steel(STEEL), paint("#30353c", 0.4, 0.4)
    foil = M.surface("module blanket", "#d9d8d2", 0.4, 0.35, pattern="bricks", scale=2.6, second="#a9abab", vary=0.15, bump=0.4)
    cell = M.surface("golden solar cells", "#a8662b", 0.3, 0.45, pattern="bricks", scale=3.0, second="#e0b064", vary=0.12, bump=0.1, wear=0)
    lathe([(0.3, 0), (0.14, 0.3), (0.08, 1.2), (0.08, 3.1)], dark, sides=12, at=(0, 0, 1.3))
    with group() as craft:
        # The truss.
        half = 2.62
        for y, z in ((-0.1, -0.09), (0.1, -0.09), (-0.1, 0.09), (0.1, 0.09)):
            box((half * 2, 0.04, 0.04), (0, y, z), silver, bevel=0)
        n = 22
        for i in range(n):
            x0, x1 = -half + 2 * half * i / n, -half + 2 * half * (i + 1) / n
            s = 1 if i % 2 else -1
            for y in (-0.1, 0.1):
                strut((x0, y, -0.09 * s), (x1, y, 0.09 * s), 0.016, silver)
            strut((x0, -0.1 * s, 0.09), (x1, 0.1 * s, 0.09), 0.016, silver)
        for x in (-1.45, -0.55, 0.55, 1.45):
            box((0.42, 0.24, 0.2), (x, 0, 0), foil, bevel=0.01)
        # Wings in pairs, front and back, near the ends.
        for x in (-2.35, -1.72, 1.72, 2.35):
            for s in (-1, 1):
                strut((x, 0, 0), (x, s * 2.3, 0), 0.025, silver, 4)
                for d in (-0.135, 0.135):
                    box((0.235, 1.95, 0.025), (x + d, s * 1.3, 0), cell, bevel=0)
                for y in (0.31, 2.29):
                    box((0.54, 0.05, 0.05), (x, s * y, 0), white, bevel=0)
            lathe([(0, -0.14), (0.13, -0.14), (0.13, 0.14), (0, 0.14)], white, sides=10, at=(x, 0, 0))
        # Radiators, folded out behind.
        for s in (-1, 1):
            for d in (-0.21, 0, 0.21):
                box((0.18, 1.25, 0.03), (s * 0.98 + d, 0.85, -0.12), white, bevel=0)
                for k in range(4):
                    box((0.18, 0.02, 0.04), (s * 0.98 + d, 0.4 + k * 0.3, -0.12), silver, bevel=0)

        def module(a, b, r, mat=foil):
            a, b = V(a), V(b)
            d = (b - a).normalized()
            tube([a, a + d * 0.08, b - d * 0.08, b], [r * 0.62, r, r, r * 0.62], mat, sides=12)

        # Modules: the Russian end at the back, the laboratories in front.
        low = -0.32
        for y0, y1, r in ((-0.95, -0.25, 0.2), (-0.25, 0.4, 0.2), (0.4, 0.95, 0.17), (0.95, 1.75, 0.2), (-1.4, -0.95, 0.19)):
            module((0, y0, low), (0, y1, low), r)
        module((0.15, -1.18, low), (0.8, -1.18, low), 0.19)
        module((-0.15, -1.18, low), (-1.05, -1.18, low), 0.21)
        module((0.15, 0.1, low), (0.6, 0.1, low), 0.17)
        module((-0.15, 0.1, low), (-0.6, 0.1, low), 0.17)
        box((0.4, 0.34, 0.06), (-1.28, -1.18, low - 0.08), white, bevel=0)
        lathe([(0.17, 0), (0.1, 0.12), (0, 0.12)], dark, sides=8, at=(-0.6, 0.1, low), axis=(-1, 0, 0))
        # A visiting capsule and the Russian module's small panels.
        lathe([(0.17, 0), (0.17, 0.22), (0.08, 0.42), (0, 0.45)], white, sides=12, at=(0, -1.85, low), axis=(0, 1, 0))
        blue = M.surface("solar cells", "#243a63", 0.25, 0.3, pattern="bricks", scale=2.4, second="#8796ad", vary=0.12, bump=0.1, wear=0)
        for s in (-1, 1):
            box((0.62, 0.22, 0.025), (s * 0.5, 1.5, low), blue, bevel=0)
            box((0.4, 0.16, 0.025), (s * 0.36, 0.72, low), blue, bevel=0)
        lathe([(0.03, 0), (0.05, 0.02), (0.15, 0.1), (0.13, 0.1), (0, 0.04)], white, sides=12, at=(0.3, 0, 0.18), axis=(0, -0.4, 1))
        # The robot arm.
        tube([(0.3, -0.15, 0.1), (0.75, -0.55, 0.55), (1.25, -0.75, 0.25)], 0.035, white, sides=6)
    from mathutils import Matrix

    tilt = Matrix.Translation((0, 0.05, 4.6)) @ Matrix.Rotation(math.radians(14), 4, "X") @ Matrix.Rotation(math.radians(9), 4, "Y")
    for o in craft.parts:
        o.data.transform(tilt)
    save("wonders/international-space-station", texture=1024, limit=5000, samples=32)


# https://www.iter.org/node/2308 and https://en.wikipedia.org/wiki/ITER
def iter_reactor():
    """The fusion reactor cut open: D-shaped magnets round a ring of glowing plasma."""
    steel, copper, orange = M.surface("cryostat", "#a9b2b8", 0.4, 0.6, scale=2, vary=0.15, bump=0.05, wear=0.6), M.bronze("#c07b45"), paint("#d9822f", 0.4, 0.1)
    dark, coil = paint("#454d55", 0.4, 0.6), M.surface("magnet case", "#7f929f", 0.35, 0.7, scale=4, vary=0.15, bump=0.1, wear=0.7)
    plasma, hot = (M.surface(n, c, 0.3, pattern="plain", vary=0.25, scale=3, wear=0) for n, c in (("plasma", "#e65cf0"), ("plasma core", "#ffe6ff")))
    slab(circle(2.72, 36), -0.3, 0.12, concrete("#c4c2ba"))
    lathe([(2.6, 0), (2.6, 0.3), (2.45, 0.34), (0, 0.34)], dark, sides=36, at=(0, 0, 0.1))
    mid = 2.55
    # The outer vessel, open towards the player, and its lid lifted off at the back.
    shell_of([(2.42, 0.4), (2.56, 0.4), (2.56, 4.7), (2.42, 4.7)], -18, 198, 18, steel)
    for z in (0.5, 1.9, 3.3, 4.62):
        shell_of([(2.38, z), (2.66, z), (2.66, z + 0.13), (2.38, z + 0.13)], -18.5, 198.5, 18, dark)
    for k in range(13):
        # Upright ribs, and round ports on the two sides that show.
        angle = -16 + 212 * k / 12
        a = math.radians(angle)
        box((0.3, 0.07, 4.2), (2.49 * math.cos(a), 2.49 * math.sin(a), 2.5), steel, bevel=0, turn=(0, 0, angle))
    for angle in (-9, 10, 170, 189):
        a = math.radians(angle)
        for z in (1.35, 2.7):
            lathe([(0, 0), (0.24, 0), (0.24, 0.2), (0, 0.2)], dark, sides=10, at=(2.5 * math.cos(a), 2.5 * math.sin(a), z), axis=(math.cos(a), math.sin(a), 0))
    # Eighteen magnets in the real one; the front ones are left out to show the inside.
    outline = [(0.62, -1.15), (0.62, 1.15), (0.82, 1.62), (1.2, 1.82), (1.62, 1.62), (1.98, 1.1), (2.12, 0.4), (2.12, -0.4), (1.98, -1.1), (1.62, -1.62), (1.2, -1.82), (0.82, -1.62)]
    for k in range(18):
        angle = -90 + 20 * k + 10
        if min(k, 17 - k) < 3:
            continue
        a = math.radians(angle)
        c, s = math.cos(a), math.sin(a)
        pts = [(r * c, r * s, mid + z) for r, z in outline]
        centre = V((1.3 * c, 1.3 * s, mid))
        sweep(pts, 0.27, 0.26, coil, lambda i: V(pts[i]) - centre, closed=True)
    # The vessel round the plasma, and the plasma itself.
    loop = lambda r0, k, n=10: [(1.35 + r0 * math.cos(2 * math.pi * i / n) * k[0], mid + r0 * math.sin(2 * math.pi * i / n) * k[1]) for i in range(n)]
    shell_of(loop(0.62, (0.85, 1.75)), 0, 180, 16, M.surface("vessel", "#5d6972", 0.35, 0.7, scale=3, vary=0.15, bump=0.1, wear=0.5))
    lathe([(p, h) for p, h in loop(0.4, (0.95, 1.6), 10)] + [loop(0.4, (0.95, 1.6), 10)[0]], plasma, sides=30)
    lathe([(1.68, mid - 0.1), (1.752, mid - 0.05), (1.752, mid + 0.05), (1.68, mid + 0.1)], hot, sides=30)
    # The solenoid in the middle: six coils in a stack.
    for k in range(6):
        lathe([(0, 0), (0.42, 0), (0.42, 0.52), (0, 0.52)], copper, sides=18, at=(0, 0, mid - 1.68 + k * 0.56), smooth=True)
    lathe([(0.3, 0), (0.3, 3.7), (0.5, 3.75), (0.5, 3.95), (0, 3.95)], dark, sides=18, at=(0, 0, 0.6))
    # Flat ring magnets above, below and around.
    for r, z in ((1.0, 2.12), (2.24, 1.25), (2.32, -1.25), (1.3, -2.02)):
        a0, a1 = (-15, 195) if r > 2 else (0, 360)
        shell_of([(r - 0.12, mid + z - 0.1), (r + 0.12, mid + z - 0.1), (r + 0.12, mid + z + 0.1), (r - 0.12, mid + z + 0.1)], a0, a1, 20, orange)
    # Pipes and a cabinet or two on the floor in front.
    for s in (-1, 1):
        tube([(s * 2.2, -1.4, 0.35), (s * 2.2, -1.4, 1.0), (s * 2.0, -1.0, 1.25), (s * 1.9, -0.5, 1.25)], 0.09, steel, sides=8)
        box((0.45, 0.28, 0.5), (s * 1.35, -2.05, 0.6), paint("#e4e4df"), bevel=0.015)
        box((0.3, 0.3, 0.14), (s * 1.35, -2.06, 0.7), glass(), bevel=0)
    raised()
    save("wonders/iter", texture=1024, limit=5000, samples=32)


# https://en.wikipedia.org/wiki/Great_Green_Wall_(Africa) and https://www.ideassonline.org/public/pdf/HalfMoonTechnology-ENG.pdf
def great_green_wall():
    """A belt of acacias and a baobab between desert dunes and half-moon beds of young crops."""
    sand = M.surface("sahel sand", "#d2a566", 0.95, pattern="wood", scale=0.9, second="#c08c50", vary=0.12, bump=0.3, wear=0.1)

    def ground(x, y):
        edge = ease(2.75 - math.hypot(x, y), 0, 0.35)
        dune = 0.95 * ease(y, 0.9, 2.0) * (0.62 + 0.38 * math.sin(x * 1.5 + y * 1.2)) * ease(2.8 - abs(x), 0, 0.9) * ease(2.75 - y, 0, 0.6)
        return -0.12 + edge * (0.2 + dune) + 0.03 * rough(x, y, 1.5, 3) * edge

    land(ground, sand, steps=24)
    green = grass("#7d9a45")
    belt = lambda x: 0.05 + 0.3 * math.sin(x * 0.9)
    xs = [-2.45 + 4.9 * i / 12 for i in range(13)]
    slab([(x, belt(x) - 0.6 * math.sqrt(max(0.06, 1 - (x / 2.6) ** 2))) for x in xs] + [(x, belt(x) + 0.62 * math.sqrt(max(0.06, 1 - (x / 2.6) ** 2))) for x in reversed(xs)], 0.0, 0.13, green)
    bark, leaf = M.wood("#7a5f45"), [M.leaves(c) for c in ("#5f8a35", "#75983f", "#4c7a33")]
    rnd = random.Random(11)

    def acacia(x, y, tall, size, n):
        """A flat-topped tree on a forked trunk."""
        z = 0.05
        fork = (x + rnd.uniform(-0.06, 0.06), y, z + tall * 0.5)
        tube([(x, y, z - 0.2), fork], [0.09, 0.06], bark, sides=5)
        for k in range(3):
            a = 2.1 * k + rnd.uniform(0, 1)
            tip = (x + size * 0.55 * math.cos(a), y + size * 0.55 * math.sin(a), z + tall * 0.95)
            tube([fork, tip], [0.05, 0.025], bark, sides=4, caps=False)
        blob((size, size * 0.9, 0.2), (x, y, z + tall), leaf[n % 3], detail=2, rough=0.35, scale=1.6, seed=n, flat=0.2)
        blob((size * 0.6, size * 0.55, 0.16), (x + 0.1, y + 0.05, z + tall + 0.17), leaf[(n + 1) % 3], detail=1, rough=0.4, scale=1.6, seed=n + 20)

    for n, (x, y, tall, size) in enumerate(((-2.0, 0.1, 1.25, 0.55), (-1.25, -0.25, 1.55, 0.66), (-0.62, 0.42, 1.95, 0.72), (1.05, 0.5, 1.85, 0.7), (1.35, -0.1, 1.35, 0.56), (2.05, 0.35, 1.45, 0.58), (-1.6, 0.6, 1.75, 0.6))):
        acacia(x, y + belt(x) * 0.4, tall, size, n)
    # The baobab.
    bx, by = 0.25, 0.1
    grey = M.surface("baobab bark", "#94806c", 0.85, pattern="wood", scale=2, vary=0.2, bump=0.4)
    lathe([(0.42, -0.1), (0.33, 0.12), (0.31, 0.7), (0.34, 1.1), (0.22, 1.35), (0, 1.4)], grey, sides=11, at=(bx, by, 0.05))
    for k in range(7):
        a = 2 * math.pi * k / 7
        r = 0.62 + 0.12 * (k % 2)
        tip = (bx + r * math.cos(a), by + r * math.sin(a), 1.95 + 0.12 * (k % 3))
        tube([(bx + 0.15 * math.cos(a), by + 0.15 * math.sin(a), 1.2), (bx + r * 0.65 * math.cos(a), by + r * 0.65 * math.sin(a), 1.55), tip], [0.12, 0.07, 0.03], grey, sides=5, caps=False)
        blob((0.26, 0.26, 0.17), tip, leaf[k % 3], detail=1, rough=0.4, seed=k)
    # Half-moon beds: a bank of earth on the low side catches the rain for the plants inside.
    earth_, damp = M.surface("bank of earth", "#a8733f", 0.95, scale=3, vary=0.3, bump=0.6, wear=0.4), M.surface("damp soil", "#6e4a2c", 0.95, scale=4, vary=0.3, bump=0.5, wear=0.1)
    crop = M.leaves("#6fa03a")
    for i, (x, y) in enumerate(((-1.55, -1.12), (-0.52, -1.05), (0.52, -1.05), (1.55, -1.1), (-1.02, -1.75), (0.0, -1.72), (1.02, -1.75), (-0.5, -2.25), (0.5, -2.25))):
        arc = [math.radians(-180 + 180 * k / 8) for k in range(9)]
        tube([(x + 0.38 * math.cos(a), y + 0.36 * math.sin(a), 0.09) for a in arc], [0.03] + [0.075] * 7 + [0.03], earth_, sides=6)
        slab([(x + 0.36 * math.cos(a), y + 0.34 * math.sin(a)) for a in arc], 0.0, 0.115, damp)
        for px, py in ((-0.2, -0.07), (0, -0.09), (0.2, -0.07), (-0.1, -0.21), (0.1, -0.21)):
            h = rnd.uniform(0.14, 0.24)
            custom([(x + px - 0.07, y + py, 0.1 + h * 0.8), (x + px + 0.07, y + py + 0.02, 0.1 + h * 0.8), (x + px, y + py - 0.07, 0.1 + h), (x + px, y + py, 0.08)], [(0, 1, 2), (0, 3, 1), (1, 3, 2), (2, 3, 0)], crop)
    # A well, and young trees at the foot of the dunes.
    lathe([(0.2, 0), (0.24, 0.0), (0.24, 0.26), (0.16, 0.26), (0.16, 0.1), (0, 0.1)], M.stone("#b9a384"), sides=12, at=(2.05, -0.85, 0.05))
    for x in (1.83, 2.27):
        strut((x, -0.85, 0), (x, -0.85, 0.6), 0.03, bark, 4)
    strut((1.8, -0.85, 0.58), (2.3, -0.85, 0.58), 0.03, bark, 4)
    for i in range(8):
        x = -1.9 + i * 0.55
        y = 1.18 + 0.12 * math.sin(i * 2)
        z = ground(x, y)
        tube([(x, y, z - 0.05), (x, y, z + 0.25)], 0.025, bark, sides=4)
        blob((0.16, 0.16, 0.17), (x, y, z + 0.33), leaf[i % 3], detail=1, rough=0.3, seed=i)
    raised()
    save("wonders/great-green-wall", texture=1024, limit=5000, samples=32)


# https://en.wikipedia.org/wiki/Mars_base and https://ntrs.nasa.gov/citations/20230014593
def mars_base():
    """Homes under banked soil, a greenhouse dome, solar panels, a rover and the ship for the way home. Nobody has built one yet."""
    soil = M.surface("mars soil", "#b5603a", 0.95, scale=2, vary=0.3, bump=0.5, wear=0.2)
    stones, white, dark = M.surface("mars rock", "#7d4630", 0.95, scale=3, vary=0.35, bump=0.8, wear=0.8), paint("#e9e7e0", 0.45), paint("#33383f", 0.45, 0.4)
    orange, steel = paint("#d9782d", 0.45), M.steel(STEEL)

    def ground(x, y):
        r = math.hypot(x, y)
        edge = ease(2.78 - r, 0, 0.45)
        crater = 0.16 * math.exp(-(((math.hypot(x - 1.75, y + 1.75) - 0.42) / 0.14) ** 2))
        ridge = 0.5 * ease(y, 1.5, 2.3) * (0.6 + 0.5 * rough(x, y, 0.9, 5))
        return -0.1 + edge * (0.2 + max(0, ridge) + crater) + 0.04 * rough(x, y, 1.8, 2) * edge

    land(ground, soil, steps=22)
    rnd = random.Random(5)
    for i in range(11):
        a = rnd.uniform(0, 6.28)
        q = rnd.uniform(2.1, 2.5)
        s = rnd.uniform(0.09, 0.24)
        blob((s, s * 0.9, s * 0.8), (q * math.cos(a), q * math.sin(a), 0.1), stones, detail=1, rough=0.6, seed=i)
    # The greenhouse: a dome of white ribs over green glass.
    gx, gy, r = -1.15, -0.85, 0.98
    pane = M.surface("greenhouse glass", "#5f9a5c", 0.12, 0.1, pattern="hammered", scale=1.6, second="#9fd08a", vary=0.6, bump=0.05, wear=0)
    lathe([(r + 0.12, -0.1), (r + 0.12, 0.28), (r, 0.32), (0, 0.32)], white, sides=20, at=(gx, gy, 0))
    rows = [(r * math.cos(math.radians(t)), 0.3 + r * math.sin(math.radians(t))) for t in (0, 22, 44, 66)]
    lathe(rows + [(0, 0.3 + r)], pane, sides=16, at=(gx, gy, 0), smooth=False)
    n = 10
    spot = lambda row, k: (gx + 1.012 * rows[row][0] * math.cos(2 * math.pi * k / (2 * n)), gy + 1.012 * rows[row][0] * math.sin(2 * math.pi * k / (2 * n)), rows[row][1] * 1.008)
    for row in range(3):
        for k in range(n):
            k0 = 2 * k + row % 2
            strut(spot(row, k0), spot(row + 1, k0 + 1), 0.028, white)
            strut(spot(row, k0 + 2), spot(row + 1, k0 + 1), 0.028, white)
            strut(spot(row + 1, k0 + 1), spot(row + 1, k0 + 3), 0.026, white)
    lathe([(0.42, 0), (0.42, 0.05), (0.15, 0.14), (0, 0.14)], white, sides=12, at=(gx, gy, 0.3 + r * 0.93))
    # Living quarters: long rounded homes with soil piled on their backs, against radiation.
    for x, y, turn in ((0.35, 0.95, 0), (-1.45, 0.95, 0)):
        with group() as home:
            loft([((0, -0.62, 0.36), 0.46, 0.46), ((0, -0.55, 0.36), 0.56, 0.56), ((0, 0.6, 0.36), 0.56, 0.56), ((0, 0.72, 0.36), 0.45, 0.45)], white, sides=16)
            for y0 in (-0.42, 0.0, 0.42):
                lathe([(0.57, -0.04), (0.6, -0.04), (0.6, 0.04), (0.57, 0.04)], orange if y0 == -0.42 else steel, sides=16, at=(0, y0, 0.36), axis=(0, 1, 0))
            blob((0.86, 0.62, 0.68), (0, 0.3, 0.42), soil, detail=2, rough=0.22, seed=x * 3, flat=0.2)
            box((0.42, 0.14, 0.52), (0, -0.66, 0.36), dark, bevel=0.02)
            box((0.32, 0.06, 0.12), (0, -0.74, 0.46), M.surface("lit window", "#ffd98a", 0.3, pattern="plain", wear=0), bevel=0)
        moved(home.parts, (x, y, 0.08), turn, 1.1)
    # The hub that joins them, with its lookout, and the passages.
    lathe([(0.62, -0.1), (0.62, 0.62), (0.5, 0.82), (0.34, 0.86), (0.34, 1.1), (0.24, 1.24), (0, 1.28)], white, sides=16, at=(-0.35, 0.05, 0.05))
    lathe([(0.35, 0.9), (0.35, 1.07)], glass(), sides=16, at=(-0.35, 0.05, 0.05))
    lathe([(0.63, 0.3), (0.64, 0.3), (0.64, 0.42), (0.63, 0.42)], orange, sides=16, at=(-0.35, 0.05, 0.05))
    for a, b in (((-0.6, -0.15), (-0.85, -0.4)), ((-0.1, 0.35), (0.2, 0.55)), ((-0.65, 0.3), (-1.15, 0.6))):
        tube([(*a, 0.36), (*b, 0.36)], 0.24, steel, sides=10)
    # The ship for the way home, on its legs.
    sx, sy = 1.55, 0.35
    lathe([(0, 0.55), (0.3, 0.55), (0.46, 0.7), (0.5, 1.0), (0.5, 2.7), (0.45, 3.3), (0.3, 3.85), (0.12, 4.2), (0, 4.28)], white, sides=20, at=(sx, sy, 0))
    lathe([(0.507, 0.98), (0.507, 1.35)], dark, sides=20, at=(sx, sy, 0))
    lathe([(0.507, 2.55), (0.507, 2.68)], orange, sides=20, at=(sx, sy, 0))
    for k in range(3):
        a = math.radians(-90 + (k - 1) * 38)
        box((0.17, 0.05, 0.22), (sx + 0.475 * math.cos(a), sy + 0.475 * math.sin(a), 3.0), glass(), bevel=0, turn=(0, 0, math.degrees(a) + 90))
    box((0.26, 0.06, 0.42), (sx, sy - 0.49, 1.75), dark, bevel=0)
    for k in range(4):
        a = math.pi / 2 * k + math.pi / 4
        c, s = math.cos(a), math.sin(a)
        strut((sx + 0.45 * c, sy + 0.45 * s, 1.15), (sx + 0.85 * c, sy + 0.85 * s, 0.12), 0.05, steel, 5)
        strut((sx + 0.35 * c, sy + 0.35 * s, 0.65), (sx + 0.8 * c, sy + 0.8 * s, 0.25), 0.035, steel, 4)
        lathe([(0, 0), (0.15, 0), (0.12, 0.06), (0, 0.07)], dark, sides=8, at=(sx + 0.86 * c, sy + 0.86 * s, 0.06))
    for x, y in ((-0.17, 0), (0.17, 0), (0, 0.17), (0, -0.17)):
        lathe([(0.12, 0.3), (0.06, 0.58)], dark, sides=8, at=(sx + x, sy + y, 0))
    # Solar panels, a mast with a dish, and the rover.
    cell = M.surface("solar cells", "#243a63", 0.25, 0.3, pattern="bricks", scale=2.4, second="#8796ad", vary=0.12, bump=0.1, wear=0)
    for x, y in ((0.0, -1.35), (0.0, -2.1), (0.78, -1.05)):
        strut((x, y, 0), (x, y, 0.32), 0.04, steel, 5)
        box((0.62, 0.5, 0.04), (x, y, 0.38), cell, bevel=0, turn=(24, 0, 0))
        box((0.66, 0.54, 0.02), (x, y + 0.005, 0.365), white, bevel=0, turn=(24, 0, 0))
    tube([(-2.2, 0.15, 0), (-2.2, 0.15, 1.7)], [0.04, 0.02], steel, sides=5)
    lathe([(0, 0), (0.12, 0.02), (0.26, 0.12), (0.24, 0.12), (0, 0.06)], white, sides=14, at=(-2.2, 0.12, 1.3), axis=(-0.3, -0.7, 0.6))
    with group() as rover:
        box((0.78, 0.4, 0.3), (0, 0, 0.36), white, bevel=0.05, segments=2)
        box((0.1, 0.34, 0.14), (-0.37, 0, 0.42), glass(), bevel=0.01)
        box((0.5, 0.42, 0.05), (0.05, 0, 0.27), orange, bevel=0)
        for x in (-0.28, 0, 0.28):
            for y in (-0.24, 0.24):
                lathe([(0, -0.05), (0.12, -0.05), (0.12, 0.05), (0, 0.05)], dark, sides=10, at=(x, y, 0.13), axis=(0, 1, 0))
        strut((0.25, 0.1, 0.5), (0.25, 0.1, 0.8), 0.02, steel, 4)
    moved(rover.parts, (0.95, -1.75, 0.09), 28, 1.05)
    raised()
    save("wonders/mars-base", texture=1024, limit=5000, samples=32)


ALL = {
    "wonders/apollo-program": apollo_program,
    "wonders/human-genome-project": human_genome,
    "wonders/hubble-telescope": hubble_telescope,
    "wonders/large-hadron-collider": large_hadron_collider,
    "wonders/burj-khalifa": burj_khalifa,
    "wonders/svalbard-seed-vault": svalbard_seed_vault,
    "wonders/international-space-station": space_station,
    "wonders/iter": iter_reactor,
    "wonders/great-green-wall": great_green_wall,
    "wonders/mars-base": mars_base,
}
