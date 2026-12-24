"""What workers build besides farms and mines, and the camps of raiders. In tile units."""
import math
import random

import materials as M
from city_mediterranean import gable, opening
from kit import ball, blob, box, custom, group, lathe, loft, moved, plate, save, tube
from relief import towards


def thin(o, share):
    """Keeps this share of a shape's triangles, so that many copies leave room for the rest."""
    d = o.modifiers.new("fewer", "DECIMATE")
    d.ratio = share
    return o


def floor(rx, ry, at, mat, z=0.1, seed=0, around=16):
    """Bare ground with corners inside as well as on its rim, so that it bends with the land. The rim dips under."""
    x0, y0 = at
    verts, faces = [(x0, y0, z)], []
    for share, h in ((0.36, z), (0.7, z), (0.95, z * 0.8), (1.04, -0.25)):
        for k in range(around):
            a = k / around * math.tau
            r = share * (1 + 0.05 * math.sin(k * 2.3 + seed) + 0.04 * math.cos(k * 1.3))
            verts.append((x0 + math.cos(a) * rx * r, y0 + math.sin(a) * ry * r, h))
    for k in range(around):
        j = (k + 1) % around
        faces.append((0, 1 + k, 1 + j))
        for ring in range(3):
            b = 1 + ring * around
            faces.append((b + k, b + around + k, b + around + j, b + j))
    return towards(custom(verts, faces, mat, smooth=True), (0, 0, 1))


def gable_ends(w, d, z, rise, mat):
    """The two walls under a pitched roof, as solid pieces: the map does not draw the back of a loose face."""
    for x in (-w / 2 + 0.05, w / 2 - 0.05):
        plate([(-d / 2, 0), (d / 2, 0), (0, rise)], 0.08, mat, at=(x, 0, z), across=(0, 1, 0), bevel=0)


def post_fence(points, wood, high=0.5, rails=(0.2, 0.4)):
    """Posts at the points, with rails between them."""
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        for r in rails:
            tube([(ax, ay, r), (bx, by, r)], 0.03, wood, sides=3, caps=False)
    for x, y in points:
        box((0.09, 0.09, high + 0.3), (x, y, (high - 0.3) / 2), wood, bevel=0)


def beast(x, y, turn, coat, long=0.95, high=0.62, wool=False, neck=0.0, patch=None, horns=False, size=1.0):
    """A grazing animal. neck lifts the head, as on a horse."""
    dark = M.surface("hooves", "#2e2520", 0.8, pattern="plain", vary=0.1, wear=0)
    with group() as g:
        w = 0.21 if wool else 0.25 if horns else 0.2
        deep = 0.25 if horns else 0.2
        if wool:
            blob((0.25, long * 0.46, 0.24), (0, 0.05, high * 0.78), coat, detail=1, rough=0.25, scale=3, seed=round(x * 9))
        else:
            loft([((0, -long * 0.42, high * 0.86), w * 0.75, deep * 0.75, (0, -1, 0)), ((0, -long * 0.22, high * 0.8), w, deep, (0, -1, 0)), ((0, long * 0.22, high * 0.8), w, deep, (0, -1, 0)), ((0, long * 0.42, high * 0.86), w * 0.75, deep * 0.75, (0, -1, 0))], coat, sides=6)
        if patch:
            ball((w * 1.05, 0.2, deep * 0.95), (0.02, 0.08, high * 0.86), patch, detail=1)
        nose = (0, -long * (0.82 + neck * 0.45), high * (0.72 + neck * 0.75))
        poll = (0, -long * (0.62 + neck * 0.3), high * (1.0 + neck))
        skin = dark if wool else coat
        loft([((0, -long * 0.32, high * 0.92), 0.12, 0.17), (poll, 0.08, 0.1)], skin, sides=5)
        loft([(poll, 0.085, 0.08), (nose, 0.05, 0.05)], skin, sides=5)
        if horns:
            for k in (-1, 1):
                tube([(0.06 * k, poll[1], poll[2] + 0.05), (0.18 * k, poll[1] - 0.02, poll[2] + 0.13)], [0.025, 0.008], M.linen(), sides=3)
        if neck:
            tube([(0, -long * 0.3, high * 1.12), (0, -long * (0.6 + neck * 0.3), high * (1.12 + neck))], 0.035, dark, sides=3)
            tube([(0, long * 0.44, high * 0.95), (0, long * 0.55, high * 0.4)], [0.05, 0.02], dark, sides=3)
        for lx in (-0.1, 0.1):
            for ly in (-long * 0.3, long * 0.32):
                tube([(lx, ly, high * 0.7), (lx, ly, -0.12)], [0.055, 0.035], dark if wool else coat, sides=4, caps=False)
    moved(g.parts, (x, y, 0), turn, size)


def pasture():
    wood = M.wood("#8a6a48")
    rnd = random.Random(3)
    ring = []
    for k in range(17):
        a = math.radians(-62 + k * 19.4)
        r = 5.7 + 0.35 * math.sin(k * 1.7)
        ring.append((math.cos(a) * r, math.sin(a) * r * 0.92))
    post_fence(ring, wood, 0.62, (0.25, 0.5))
    # An open-fronted shelter with hay inside.
    plank = M.surface("barn boards", "#8b5f3e", 0.85, pattern="planks", scale=4, vary=0.3, bump=0.6)
    hay = M.surface("hay", "#d3ad52", 0.95, pattern="thatch", scale=6, vary=0.35, bump=0.9, wear=0.7)
    with group() as g:
        box((2.7, 0.1, 1.5), (0, 0.75, 0.5), plank, bevel=0)
        for x in (-1.32, 1.32):
            box((0.1, 1.5, 1.5), (x, 0, 0.5), plank, bevel=0)
        for x in (-1.3, 0, 1.3):
            box((0.14, 0.14, 1.6), (x, -0.75, 0.55), wood, bevel=0)
        gable(2.7, 1.6, 1.25, 0.75, mat=M.thatch())
        gable_ends(2.7, 1.6, 1.25, 0.75, plank)
        box((1.1, 0.7, 0.5), (-0.6, 0.3, 0.2), hay, bevel=0)
    moved(g.parts, (-2.4, 2.9, 0), 16)
    lathe([(0.85, -0.2), (0.95, 0.45), (0.6, 1.1), (0, 1.6)], hay, sides=9, at=(1.0, 3.9, 0))
    box((1.3, 0.42, 0.4), (2.9, 1.9, 0.12), wood, turn=(0, 0, 35), bevel=0)
    box((1.12, 0.28, 0.06), (2.9, 1.9, 0.31), M.surface("trough water", "#4b8fa0", 0.1, pattern="plain", vary=0.1, wear=0), turn=(0, 0, 35), bevel=0)
    brown, cream, black = (M.surface(f"coat {c}", c, 0.85, scale=4, vary=0.25, bump=0.2) for c in ("#8a5230", "#e6dccb", "#33291f"))
    beast(-3.1, -1.1, 40, brown, horns=True, size=1.35)
    beast(-1.4, -3.4, -70, cream, patch=black, horns=True, size=1.35)
    beast(-4.2, 0.9, 200, cream, patch=brown, horns=True, size=1.3)
    beast(2.6, -1.0, 200, brown, 1.0, 0.72, neck=0.36, size=1.4)
    beast(4.0, 0.3, 150, black, 1.0, 0.72, neck=0.3, size=1.35)
    wool = M.surface("wool", "#ece6d8", 0.98, pattern="hammered", scale=8, vary=0.15, bump=0.8, wear=0)
    for x, y in ((0.9, -4.2), (2.0, -3.7), (1.5, -2.9), (3.0, -4.2)):
        beast(x, y, rnd.uniform(0, 360), wool, 0.8, 0.5, wool=True, size=1.3)
    save("improvements/pasture", texture=512, limit=1500, samples=32, info={"drape": 1})


def plantation():
    soil = M.surface("red soil", "#94603d", 0.97, scale=3, vary=0.35, bump=0.5)
    greens = [M.surface(f"bush {c}", c, 0.92, pattern="hammered", scale=6, vary=0.6, bump=0.9, wear=0.8) for c in ("#4b7a30", "#5f8a35")]
    berries = M.surface("ripe fruit", "#c0432f", 0.7, pattern="plain", vary=0.3, wear=0)
    rnd = random.Random(5)
    # Curved rows on a raised bed each, like terraces round a slope.
    for row in range(5):
        r = 3.6 + row * 1.45
        a0, a1 = (-0.36 - 0.02 * row, 0.36 + 0.02 * row)
        n = 5 + row // 2
        verts, faces = [], []
        for k in range(n + 1):
            a = a0 + (a1 - a0) * k / n
            for off, z in ((-0.5, 0.0), (-0.3, 0.16), (0.3, 0.16), (0.5, 0.0)):
                verts.append((math.sin(a) * (r + off) * 1.14, 5.6 - math.cos(a) * (r + off), z))
        for k in range(n):
            for j in range(3):
                b = k * 4 + j
                faces.append((b, b + 1, b + 5, b + 4))
        custom(verts, faces, soil)
        for k in range(n + 1):
            a = a0 + (a1 - a0) * (k + 0.5 * (row % 2) * 0.6 + 0.1) / (n + 0.3)
            x, y = math.sin(a) * r * 1.14, 5.6 - math.cos(a) * r
            s = rnd.uniform(0.42, 0.54)
            thin(blob((s, s, s * 0.95), (x, y, 0.42), greens[rnd.randrange(2)], detail=1, rough=0.35, scale=2, seed=row * 9 + k, flat=0.2), 0.58)
            if (k + row) % 3 == 0:
                ball(0.1, (x + 0.12, y - s * 0.72, 0.62), berries, detail=0)
    lime = M.plaster("#e9dcc0")
    with group() as house:
        box((2.6, 1.5, 1.7), (0, 0, 0.6), lime, bevel=0)
        gable(2.6, 1.5, 1.45, 0.65, over=0.3)
        gable_ends(2.6, 1.5, 1.45, 0.65, lime)
        opening(0, -0.76, 0.55, 0.5, 0.95, colour="#4a6b4c")
        for x in (-0.85, 0.85):
            opening(x, -0.76, 0.8, 0.34, 0.42, colour="#4a6b4c")
    moved(house.parts, (-1.7, 4.6, 0), 8)
    # The harvest dries on mats beside sacks and baskets.
    for x, y, c in ((1.4, 4.3, "#b5532f"), (2.9, 4.6, "#6e4a2c")):
        box((1.25, 0.9, 0.08), (x, y, 0.1), M.surface(f"drying {c}", c, 0.95, scale=8, vary=0.4, bump=0.8), turn=(0, 0, 8), bevel=0)
    for x, y in ((0.35, 3.6), (0.75, 3.45)):
        lathe([(0.17, -0.1), (0.24, 0.26), (0.0, 0.34)], M.linen("#bb9a62"), sides=7, at=(x, y, 0.05))
    save("improvements/plantation", texture=512, limit=1500, samples=32, info={"drape": 1})


def quarry():
    pale = M.surface("cut stone", "#d8d0c0", 0.85, scale=2.5, vary=0.22, bump=0.35, wear=0.9)
    face = M.surface("quarry face", "#c3b8a4", 0.9, pattern="bricks", scale=0.95, second="#8f8574", vary=0.3, bump=0.8, wear=0.8)
    rough = M.surface("weathered rock", "#8d8576", 0.95, scale=2.5, vary=0.45, bump=0.8, wear=0.8)
    turf = M.surface("turf", "#6f8a45", 0.97, scale=4, vary=0.4, bump=0.4, wear=0)
    dust = M.surface("stone dust", "#b3a58a", 0.97, scale=2.5, vary=0.3, bump=0.4, wear=0)
    floor(4.9, 4.2, (0, -0.9), dust)
    # The hillside, with benches cut into its front.
    thin(blob((5.0, 2.3, 3.5), (0, 4.0, 0.3), rough, detail=3, rough=0.28, scale=1.1, seed=4, flat=0.38), 0.75)
    thin(blob((4.0, 1.7, 0.6), (-0.1, 4.5, 3.1), turf, detail=2, rough=0.3, seed=6), 0.6)
    for i, (w, y, h) in enumerate(((6.6, 1.5, 1.0), (5.4, 2.25, 1.95), (4.0, 3.0, 2.85))):
        box((w, 1.6, h + 0.3), (0.15 * i - 0.2, y, h / 2 - 0.15), face, bevel=0)
        box((w, 1.6, 0.08), (0.15 * i - 0.2, y, h + 0.03), pale, bevel=0)
    rnd = random.Random(6)
    for x, y, z, t in ((-2.0, 1.05, 1.3, 4), (1.9, 1.1, 1.3, -8), (0.9, 1.8, 2.25, 5), (-3.2, -1.9, 0.3, 20), (-3.3, -1.95, 0.95, 26), (-2.1, -2.3, 0.3, 14), (2.3, -3.2, 0.3, -12), (-3.9, -2.9, 0.3, 40)):
        box((rnd.uniform(0.85, 1.1), 0.66, 0.6), (x, y, z), pale, turn=(0, 0, t), bevel=0.04)
    timber, rope = M.wood("#7a5636"), M.linen("#a98c5c")
    # A treadwheel crane lifting a block.
    for x, y in ((2.2, -1.7), (3.8, -1.7), (3.0, -0.2)):
        tube([(x, y, -0.2), (3.0, -1.2, 3.1)], 0.09, timber, sides=4)
    tube([(3.9, -0.5, 1.5), (3.0, -1.2, 3.1), (1.0, -2.6, 4.1)], [0.1, 0.1, 0.07], timber, sides=5)
    tube([(1.0, -2.6, 4.1), (1.0, -2.6, 1.7)], 0.025, rope, sides=3)
    box((0.8, 0.6, 0.55), (1.0, -2.6, 1.42), pale, turn=(0, 0, 15), bevel=0.03)
    for k in (-1, 1):
        lathe([(0.62, -0.05), (0.75, -0.05), (0.75, 0.05), (0.62, 0.05), (0.62, -0.05)], timber, sides=12, at=(3.95 + k * 0.2, -0.75, 0.85), axis=(1, 0, 0), smooth=False)
    for k in range(6):
        a = k / 6 * math.tau
        box((0.46, 0.05, 0.16), (3.95, -0.75 + math.cos(a) * 0.68, 0.85 + math.sin(a) * 0.68), timber, turn=(math.degrees(a), 0, 0), bevel=0)
    # A sledge on rollers.
    with group() as sled:
        box((1.7, 0.75, 0.12), (0, 0, 0.32), timber, bevel=0)
        for x in (-0.6, 0, 0.6):
            tube([(x, -0.5, 0.15), (x, 0.5, 0.15)], 0.11, timber, sides=6)
        box((0.95, 0.6, 0.52), (0.1, 0, 0.65), pale, bevel=0.03)
    moved(sled.parts, (-0.4, -4.0, 0), -14)
    for x, y, s in ((4.3, -2.9, 0.4), (-4.5, -0.5, 0.45), (-4.0, 0.2, 0.32), (3.7, -3.4, 0.25)):
        blob((s, s * 0.9, s * 0.75), (x, y, 0.12), rough, detail=1, rough=0.5, seed=round(x * 7))
    save("improvements/quarry", texture=512, limit=1500, samples=32, info={"drape": 1})


def hide_tent(x, y, turn, hide, wood, r=1.15, h=2.1, door="#1d1712"):
    """A cone of hides over poles that cross at the top."""
    with group() as g:
        lathe([(r, -0.2), (r * 0.9, 0.12), (0.12, h)], hide, sides=9, smooth=False)
        for k in range(5):
            a = k / 5 * math.tau + 0.3
            c, s = math.cos(a), math.sin(a)
            tube([(c * 0.12, s * 0.12, h * 0.94), (-c * 0.24, -s * 0.24, h * 1.22)], 0.035, wood, sides=3)
        k = r * 0.9
        # Thin solid pieces that lean with the side of the tent.
        lean = (0, k * 0.58, h * 0.56)
        long = math.hypot(*lean)
        dark = M.surface(f"doorway {door}", door, 1, pattern="plain", vary=0, wear=0)
        plate([(-0.36, 0), (0.36, 0), (0, long)], 0.04, dark, at=(0, -k - 0.04, 0.02), up=lean, bevel=0)
        plate([(0.36, 0), (0.78, 0), (0, long)], 0.04, M.leather("#b08a5a"), at=(0, -k - 0.08, 0.02), up=lean, bevel=0)
    moved(g.parts, (x, y, 0), turn)


def fire(x, y, big=1.0):
    stone = M.surface("hearth stone", "#77716a", 0.95, scale=4, vary=0.3, bump=0.5)
    for k in range(7):
        a = k / 7 * math.tau
        ball((0.14 * big, 0.12 * big, 0.11 * big), (x + math.cos(a) * 0.44 * big, y + math.sin(a) * 0.44 * big, 0.06), stone, detail=0)
    for a in (0.3, 1.4, 2.5):
        c, s = math.cos(a) * 0.36 * big, math.sin(a) * 0.36 * big
        tube([(x - c, y - s, 0.1), (x + c, y + s, 0.18)], 0.06 * big, M.wood("#3b2a1f"), sides=4)
    for r, h, c in ((0.25, 0.75, "#f0701e"), (0.15, 0.95, "#ffc23d")):
        lathe([(r * big, 0.12), (r * 1.1 * big, 0.3 * big), (0, h * big)], M.surface(f"flame {c}", c, 0.8, pattern="plain", vary=0.15, wear=0), sides=6, at=(x, y, 0))


def pelt(x, y, z, colour, w=0.55, h=0.75, across=(1, 0, 0)):
    shape = [(-0.5, 0.5), (-0.2, 0.42), (0.2, 0.42), (0.5, 0.5), (0.36, 0.1), (0.5, -0.45), (0.2, -0.32), (0, -0.55), (-0.2, -0.32), (-0.5, -0.45), (-0.36, 0.1)]
    plate([(a * w, b * h) for a, b in shape], 0.04, M.surface(f"pelt {colour}", colour, 0.97, pattern="thatch", scale=6, vary=0.35, bump=0.7), at=(x, y, z), across=across, bevel=0)


def hunting_camp():
    wood, hide = M.wood("#7a5a3a"), M.surface("tent hide", "#b8925f", 0.9, scale=2.2, vary=0.4, bump=0.4, wear=0.5)
    dark_hide = M.surface("dark hide", "#93683f", 0.9, scale=2.2, vary=0.4, bump=0.4, wear=0.5)
    hide_tent(-2.5, 1.7, 22, hide, wood, 1.35, 2.5)
    hide_tent(0.8, 2.7, -12, dark_hide, wood, 1.2, 2.2)
    fire(-0.4, -1.9, 1.15)
    # A roast on a spit.
    for x in (-1.15, 0.35):
        tube([(x, -1.9, -0.2), (x, -1.9, 1.0)], 0.045, wood, sides=4)
    tube([(-1.25, -1.9, 0.98), (0.45, -1.9, 0.98)], 0.035, wood, sides=4)
    ball((0.38, 0.17, 0.17), (-0.4, -1.9, 0.98), M.leather("#7b4424"), detail=1)
    # Skins drying on a rack.
    for x in (2.0, 4.6):
        for y in (-0.35, 0.35):
            tube([(x, y - 0.3, -0.2), (x, -y * 0.2 - 0.3, 1.95)], 0.05, wood, sides=4)
    tube([(1.8, -0.3, 1.72), (4.8, -0.3, 1.72)], 0.05, wood, sides=4)
    for x, c in ((2.5, "#8a5a34"), (3.3, "#6b6a68"), (4.1, "#c08a4c")):
        pelt(x, -0.36, 1.18, c, 0.78, 1.05)
    # A stretched hide, a stack of furs, and antlers over the way in.
    for a, b in (((-4.6, -1.7, -0.1), (-4.4, -1.4, 1.75)), ((-3.2, -2.3, -0.1), (-3.0, -2.0, 1.75))):
        tube([a, b], 0.05, wood, sides=4)
    for z in (0.25, 1.6):
        tube([(-4.65, -1.6 + z * 0.15 - 0.05, z), (-2.95, -2.3 + z * 0.15 - 0.05, z)], 0.04, wood, sides=4)
    pelt(-3.8, -1.9, 0.92, "#d6b483", 1.15, 1.15, (0.92, -0.38, 0))
    for i, c in enumerate(("#6e4a2e", "#a97b48", "#57504a")):
        box((0.95, 0.7, 0.15), (2.7, 1.6, 0.08 + i * 0.15), M.surface(f"pelt {c}", c, 0.97, pattern="thatch", scale=6, vary=0.35, bump=0.7), turn=(0, 0, 10 + i * 9), bevel=0)
    bone = M.surface("antler", "#e2d3b2", 0.7, scale=5, vary=0.2)
    for k in (-1, 1):
        tube([(0.9 + k * 1.0, -3.3, -0.2), (0.9 + k * 0.95, -3.3, 1.9)], 0.07, wood, sides=5)
        tube([(0.9 + k * 0.1, -3.36, 1.95), (0.9 + k * 0.6, -3.42, 2.2), (0.9 + k * 0.72, -3.4, 2.75)], [0.06, 0.05, 0.02], bone, sides=4)
        for t in (0.35, 0.58):
            tube([(0.9 + k * t, -3.4, 2.12), (0.9 + k * (t - 0.04), -3.5, 2.5)], [0.04, 0.012], bone, sides=3)
    tube([(-0.3, -3.3, 1.82), (2.1, -3.3, 1.82)], 0.06, wood, sides=5)
    ball((0.13, 0.14, 0.2), (0.9, -3.42, 1.86), bone, detail=1)
    # Firewood and a bow resting on it.
    for i, (x, z) in enumerate(((0, 0.12), (0.26, 0.12), (0.52, 0.12), (0.13, 0.34), (0.39, 0.34))):
        tube([(-2.5 + x, -3.8, z), (-2.4 + x, -2.9, z)], 0.13, wood, sides=5)
    save("improvements/hunting-camp", texture=512, limit=1500, samples=32, info={"drape": 1})


def building_site():
    """Stands beside whoever is building, so it is small and fits any kind of work."""
    timber, plank = M.wood("#a3794c"), M.surface("fresh boards", "#c79a63", 0.8, pattern="planks", scale=4, vary=0.25, bump=0.4)
    stone = M.stone("#b9ae9a", 3)
    # A wall going up, with scaffolding in front of it.
    for r, row in enumerate(((-0.95, -0.32, 0.31, 0.94), (-0.64, 0.0, 0.62), (-0.95, -0.32))):
        for x in row:
            box((0.6, 0.42, 0.36), (x, 0.7, 0.1 + r * 0.37), stone, bevel=0.03)
    for x in (-1.35, 0.0, 1.35):
        for y in (-0.15, 0.32):
            tube([(x, y, -0.3), (x, y, 2.35)], 0.055, timber, sides=4)
    for z in (0.95, 1.9):
        for y in (-0.15, 0.32):
            tube([(-1.5, y, z), (1.5, y, z)], 0.045, timber, sides=4)
    box((2.9, 0.5, 0.07), (0, 0.08, 1.0), plank, bevel=0)
    box((1.5, 0.5, 0.07), (0.7, 0.08, 1.95), plank, bevel=0)
    tube([(-1.35, -0.18, 0.1), (0.0, -0.18, 1.85)], 0.04, timber, sides=4)
    for x in (0.55, 0.9):
        tube([(x, -0.85, -0.1), (x, -0.12, 2.3)], 0.035, timber, sides=4)
    for i in range(6):
        t = 0.1 + i * 0.15
        tube([(0.55, -0.85 + 0.73 * t, -0.1 + 2.4 * t), (0.9, -0.85 + 0.73 * t, -0.1 + 2.4 * t)], 0.025, timber, sides=3)
    # Boards, blocks, a barrow and a bucket.
    for i in range(4):
        box((1.7, 0.2, 0.1), (-1.35 + (i % 2) * 0.05, -1.35 + (i // 2) * 0.24, 0.05 + (i % 2) * 0.11), plank, turn=(0, 0, 12), bevel=0)
    for x, y, z in ((1.55, -1.25, 0.12), (1.98, -1.1, 0.12), (1.75, -1.18, 0.42)):
        box((0.4, 0.36, 0.3), (x, y, z), stone, turn=(0, 0, 18), bevel=0.02)
    lathe([(0.13, 0), (0.18, 0.3), (0.14, 0.3), (0.12, 0.2), (0, 0.2)], timber, sides=8, at=(-0.35, 0.08, 1.03))
    blob((0.5, 0.42, 0.34), (2.1, 0.35, 0.02), M.surface("sand heap", "#d2b27c", 0.97, scale=4, vary=0.25, bump=0.4), detail=1, rough=0.25, seed=2)
    save("improvements/building-site", texture=512, limit=1500, samples=32, info={"drape": 1})


def raider_camp():
    stake, hide = M.wood("#5b432e"), M.surface("raider hide", "#6d4a35", 0.92, scale=2.2, vary=0.45, bump=0.5, wear=0.5)
    black = M.surface("black hide", "#3f3530", 0.92, scale=2.2, vary=0.4, bump=0.5, wear=0.5)
    red = M.surface("raider cloth", "#8e2a22", 0.9, pattern="weave", scale=7, vary=0.3, bump=0.3)
    bone = M.surface("old bone", "#d8caa8", 0.75, scale=5, vary=0.25)
    rnd = random.Random(8)
    earth = M.surface("trampled ground", "#7d6546", 0.98, scale=2.2, vary=0.4, bump=0.4, wear=0)
    floor(5.6, 5.4, (0, 0), earth)
    # A fence of sharpened stakes with a gap towards the front.
    for k in range(34):
        a = math.radians(-66 + k * 312 / 33)
        r, h = 5.35 + rnd.uniform(-0.08, 0.08), rnd.uniform(1.25, 1.65)
        x, y = math.cos(a) * r, math.sin(a) * r * 0.96
        lx, ly = math.cos(a) * 0.12, math.sin(a) * 0.12
        custom([(x + 0.17 * math.cos(q) * w, y + 0.17 * math.sin(q) * w, z) for w, z in ((1, -0.3), (0.95, h - 0.35)) for q in (0.3, 1.87, 3.44, 5.01)] + [(x + lx, y + ly, h)],
               [(j, (j + 1) % 4, 4 + (j + 1) % 4, 4 + j) for j in range(4)] + [(4 + j, 4 + (j + 1) % 4, 8) for j in range(4)], stake)
    hide_tent(-2.5, 1.5, 35, black, stake, 1.45, 2.5)
    hide_tent(0.3, 3.0, 2, hide, stake, 1.6, 2.9)
    hide_tent(2.9, 1.0, -40, black, stake, 1.3, 2.3)
    fire(0.2, -3.2, 1.4)
    # A lookout tower.
    for x in (-3.9, -2.7):
        for y in (-2.6, -1.4):
            tube([(x, y, -0.3), (-3.3 + (x + 3.3) * 0.8, -2.0 + (y + 2.0) * 0.8, 3.5)], 0.09, stake, sides=4)
    box((1.4, 1.4, 0.12), (-3.3, -2.0, 2.4), stake, bevel=0)
    for y in (-2.62, -1.38):
        box((1.3, 0.08, 0.45), (-3.3, y, 2.7), stake, bevel=0)
    lathe([(1.15, 3.35), (0, 4.25)], M.thatch("#8a7145"), sides=4, at=(-3.3, -2.0, 0), smooth=False)
    lathe([(0, 3.4), (1.12, 3.34)], stake, sides=4, at=(-3.3, -2.0, 0), smooth=False)
    # Ragged banners and skulls at the gate.
    for k in (-1, 1):
        x, y = 0.35 + k * 1.75, -5.0
        tube([(x, y, -0.3), (x, y, 3.3)], 0.075, stake, sides=5)
        tube([(x - 0.5, y - 0.02, 2.95), (x + 0.5, y - 0.02, 2.95)], 0.045, stake, sides=4)
        plate([(-0.42, 0), (0.42, 0), (0.4, -1.1), (0.22, -0.85), (0.05, -1.45), (-0.14, -0.95), (-0.38, -1.25)], 0.04, red, at=(x, y - 0.06, 2.92), bevel=0)
        ball((0.17, 0.2, 0.19), (x, y - 0.02, 3.42), bone, detail=1)
        for s in (-1, 1):
            tube([(x + s * 0.12, y, 3.5), (x + s * 0.4, y, 3.55), (x + s * 0.48, y - 0.02, 3.85)], [0.055, 0.045, 0.012], bone, sides=4)
    # Loot: chests, sacks and a shield.
    iron = M.iron()
    box((0.75, 0.5, 0.45), (2.2, -2.3, 0.25), M.wood("#7a5030"), turn=(0, 0, -20), bevel=0)
    box((0.79, 0.1, 0.49), (2.2, -2.3, 0.25), iron, turn=(0, 0, -20), bevel=0)
    blob((0.32, 0.22, 0.12), (2.2, -2.3, 0.5), M.gold(), detail=1, rough=0.4, seed=1)
    for x, y in ((3.0, -1.9), (3.3, -2.35)):
        lathe([(0.24, -0.05), (0.3, 0.25), (0.1, 0.5), (0.14, 0.6)], M.linen("#9d8558"), sides=6, at=(x, y, 0))
    lathe([(0.48, 0), (0.4, 0.07), (0.14, 0.1), (0, 0.2)], red, sides=9, at=(1.55, -2.7, 0.42), axis=(-0.2, -0.75, 0.6))
    save("improvements/raider-camp", texture=512, limit=1500, samples=32, info={"drape": 1})


ALL = {
    "improvements/" + f.__name__.replace("_", "-"): f
    for f in (pasture, plantation, quarry, hunting_camp, building_site, raider_camp)
}
