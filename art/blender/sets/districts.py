"""City districts, each as it looked in three ages. In tile units.

The middle stays mostly open, because units stand there. Worked from descriptions, not from any drawing or model:
- Campus: https://en.wikipedia.org/wiki/Stoa, https://en.wikipedia.org/wiki/Quadrangle_(architecture)
- Port: https://en.wikipedia.org/wiki/Portus, https://en.wikipedia.org/wiki/Container_crane
- Sacred Precinct: https://en.wikipedia.org/wiki/Pylon_(architecture), https://en.wikipedia.org/wiki/Hypostyle
- Garrison: https://en.wikipedia.org/wiki/Castra
- Market Quarter: https://en.wikipedia.org/wiki/Market_hall
- Industrial Quarter: https://en.wikipedia.org/wiki/Bottle_oven, https://en.wikipedia.org/wiki/Gas_holder
- Arts Quarter: https://en.wikipedia.org/wiki/Roman_theatre_(structure), https://en.wikipedia.org/wiki/Opera_house
- Gardens: https://en.wikipedia.org/wiki/Persian_gardens, https://en.wikipedia.org/wiki/Palm_house
"""
import math

import materials as M
from city_later import concrete, glazed, slate, white
from city_mediterranean import gable
from city_parts import banner, dark, gable_wall, hip, pane, parapet, stairs
from kit import ball, blob, box, custom, group, lathe, loft, moved, plate, save, tube
from landmark_parts import merlons
from works import floor, thin


def done(name):
    save(f"districts/{name}", texture=512, limit=2600, samples=32, info={} if name.endswith("port") else {"drape": 1})


def paving(colour="#c9bb9c", scale=1.8):
    return M.surface(f"paving {colour}", colour, 0.93, pattern="stone", scale=scale, vary=0.25, bump=0.3, wear=0.3)


def lawn():
    return M.surface("lawn", "#6d8f42", 0.97, scale=4, vary=0.35, bump=0.3, wear=0)


def water(colour="#3f8296"):
    return M.surface(f"pool {colour}", colour, 0.12, pattern="plain", vary=0.12, wear=0)


def slab(outline, z, mat, deep=0.35):
    """Flat ground of any outline, with sides that reach below the land."""
    n = len(outline)
    verts = [(x, y, z - deep) for x, y in outline] + [(x, y, z) for x, y in outline]
    return custom(verts, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))], mat)


def tree(x, y, high=1.5, wide=0.55, colour="#4d7a33", seed=0):
    tube([(x, y, -0.2), (x, y, high * 0.6)], 0.08, M.wood("#5d4630"), sides=4, caps=False)
    thin(blob((wide, wide, wide * 0.95), (x, y, high), M.leaves(colour), detail=2, rough=0.35, scale=2, seed=seed), 0.4)


def cypress(x, y, high=2.4):
    lathe([(0.1, -0.2), (0.12, 0.2), (0.3, 0.7), (0.24, high * 0.6), (0, high)], M.leaves("#3f6638"), sides=6, at=(x, y, 0))


def column(x, y, z0, z1, mat, r=0.15, sides=7):
    lathe([(r * 1.35, z0), (r * 1.35, z0 + 0.12), (r, z0 + 0.14), (r * 0.86, z1 - 0.16), (r * 1.4, z1 - 0.03), (r * 1.4, z1)], mat, sides=sides, at=(x, y, 0))


def windows(xs, y, z, w, h, mat, face="-y"):
    for x in xs:
        pane(x, y, z, w, h, mat, face) if face in ("-y", "y") else pane(y, x, z, w, h, mat, face)


def spread(n, wide):
    return [(i - (n - 1) / 2) * wide / max(1, n - 1) for i in range(n)]


def house(x, y, turn, w, d, h, rise, wall, roof, holes=3, trim=None, door=None, over=0.18, rows=1):
    """A plain hall with a pitched roof, and windows in its front."""
    with group() as g:
        box((w, d, h + 0.3), (0, 0, h / 2 - 0.15), wall, bevel=0)
        gable(w, d, h, rise, over=over, mat=roof)
        gable_wall(w - 0.04, d - 0.04, h, rise - 0.06, wall)
        for r in range(rows):
            z = h * (r + 0.55) / rows
            for i, wx in enumerate(spread(holes, w * 0.74)):
                if r == 0 and i == holes // 2:
                    pane(0, -d / 2, h / rows * 0.4, 0.46, h / rows * 0.8, door or dark("#4d3422"))
                else:
                    pane(wx, -d / 2, z, 0.28, h / rows * 0.42, dark("#2f3d44"))
        if trim:
            box((w + 0.1, d + 0.1, 0.1), (0, 0, h - 0.05), trim, bevel=0)
    moved(g.parts, (x, y, 0), turn)


def vault(w, d, z, rise, mat, at=(0, 0), along="x", around=9, deep=0.0):
    """A round roof, closed at both ends. The ridge runs along x or y."""
    long, across = (w, d) if along == "x" else (d, w)
    arc = [(math.cos(math.pi * k / around) * across / 2, z + math.sin(math.pi * k / around) * rise) for k in range(around + 1)]
    if deep:
        arc = [(across / 2, z - deep), *arc, (-across / 2, z - deep)]
    n = len(arc)
    put = (lambda l, a, h: (at[0] + l, at[1] + a, h)) if along == "x" else (lambda l, a, h: (at[0] + a, at[1] + l, h))
    verts = [put(s * long / 2, a, h) for s in (-1, 1) for a, h in arc]
    return custom(verts, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))], mat)


def dome(x, y, z, r, mat, high=1.0, sides=12, tip=None):
    lathe([(r * math.cos(a), z + r * high * math.sin(a)) for a in (0, 0.35, 0.7, 1.05, 1.3)] + [(0, z + r * high)], mat, sides=sides, at=(x, y, 0))
    if tip:
        lathe([(0.09, z + r * high - 0.05), (0.05, z + r * high + 0.3), (0, z + r * high + 0.55)], tip, sides=5, at=(x, y, 0))


def flag(x, y, high=3.4, wide=1.1):
    tube([(x, y, -0.3), (x, y, high)], 0.06, M.wood("#6a4a30"), sides=5)
    box((wide, 0.05, 0.62), (x + wide / 2, y, high - 0.36), M.main_cloth(), bevel=0)
    box((wide, 0.07, 0.16), (x + wide / 2, y, high - 0.36), M.trim_cloth(), bevel=0)


def awning(x, y, turn, w=1.5, d=1.0, h=1.15, cloth=None, goods="#c98a3a"):
    """A market stall."""
    wood = M.wood("#80603f")
    with group() as g:
        for px in (-w / 2, w / 2):
            for py, up in ((-d / 2, h), (d / 2, h + 0.3)):
                tube([(px, py, -0.25), (px, py, up)], 0.045, wood, sides=4, caps=False)
        t = 0.05
        low, high = h - 0.02, h + 0.33
        a, b = w / 2 + 0.12, d / 2 + 0.14
        custom([(-a, -b, low), (a, -b, low), (a, b, high), (-a, b, high), (-a, -b, low + t), (a, -b, low + t), (a, b, high + t), (-a, b, high + t)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], cloth or M.main_cloth())
        box((w * 0.92, d * 0.55, 0.62), (0, 0, 0.2), wood, bevel=0)
        for i, gx in enumerate(spread(3, w * 0.6)):
            blob((0.2, 0.2, 0.15), (gx, 0, 0.55), M.surface(f"goods {goods} {i}", (goods, "#a83c2c", "#6f8f3a")[i], 0.9, scale=8, vary=0.4, bump=0.7), detail=1, rough=0.3, seed=i)
    moved(g.parts, (x, y, 0), turn)


def chimney(x, y, high, mat, r=0.3, band=True):
    lathe([(r * 1.35, -0.3), (r, high * 0.35), (r * 0.72, high), (r * 0.95, high + 0.06), (r * 0.95, high + 0.24), (r * 0.55, high + 0.24), (r * 0.5, high), (0, high)], mat, sides=9, at=(x, y, 0))
    if band:
        lathe([(r * 0.7, high - 0.62), (r * 0.98, high - 0.6), (r * 0.94, high - 0.25), (r * 0.7, high - 0.23)], M.main_paint(), sides=9, at=(x, y, 0))


# ---------------------------------------------------------------- Before industry


def campus_old():
    marble, wall, tiles = M.stone("#ddd2ba", 2.5), M.plaster("#e6d8b8"), M.roof_tiles("#a9563a")
    floor(6.7, 6.3, (0, 0), paving("#cbbd9f"), z=0.1)
    slab([(-2.6, -2.6), (2.6, -2.6), (2.6, 1.4), (-2.6, 1.4)], 0.17, lawn())
    # A library with a porch, at the head of a colonnaded court.
    box((5.0, 2.2, 0.75), (0, 3.7, 0.12), marble, bevel=0)
    stairs(3.0, 1.9, 2.7, -0.1, 0.5, marble, 4)
    box((4.4, 1.5, 2.1), (0, 4.0, 1.5), wall, bevel=0)
    for x in spread(6, 4.4):
        column(x, 2.9, 0.48, 2.45, marble, 0.17)
    box((4.9, 2.2, 0.22), (0, 3.7, 2.55), marble, bevel=0)
    gable(4.9, 2.2, 2.66, 0.85, (0, 3.7), 0.12, mat=tiles)
    gable_wall(4.8, 2.1, 2.66, 0.78, marble, (0, 3.7))
    pane(0, 3.25, 1.2, 0.8, 1.4, dark("#4d3422"))
    for x in (-1.5, 1.5):
        banner(x, 3.2, 2.35, 1.3, 0.5)
    for s in (-1, 1):
        box((1.2, 5.2, 2.0), (s * 4.7, -0.6, 0.7), wall, bevel=0)
        for y in spread(6, 4.7):
            column(s * 3.55, -0.6 + y, -0.1, 1.6, marble, 0.12, 6)
        # A roof that slopes down to the columns.
        x0, x1 = s * 3.3, s * 5.45
        verts = [(x, y, z) for y in (-3.35, 2.15) for x, z in ((x0, 1.62), (x1, 2.3), (x1, 1.62))]
        custom(verts, [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], tiles)
    # A sundial, and trees to talk under.
    lathe([(0.55, 0), (0.5, 0.35), (0.3, 0.4), (0.25, 0.85), (0.6, 0.95), (0, 0.98)], marble, sides=10, at=(0, -4.3, 0))
    plate([(-0.3, 0), (0.3, 0), (0.3, 0.5)], 0.06, M.bronze(), at=(0, -4.3, 0.95), bevel=0)
    for i, (x, y) in enumerate(((-1.9, 0.6), (1.9, 0.6), (-1.9, -2.0), (1.9, -2.0))):
        tree(x, y, 1.45, 0.6, "#6b8a45", i)
    done("old/campus")


def port_old():
    stone, walk = M.surface("quay stone", "#a99c84", 0.92, pattern="bricks", scale=1.4, second="#7d725e", vary=0.3, bump=0.6), paving("#bfb193", 2.2)
    wall, tiles, timber = M.plaster("#e2d2ae"), M.roof_tiles("#b05c38"), M.wood("#6f4d31")
    # Two arms of stone round a six-sided basin, open towards the player.
    out, inn = [], []
    for k in range(6):
        a = math.radians(-60 + k * 60 + 0)
        out.append((math.cos(a) * 6.7, math.sin(a) * 6.3))
        inn.append((math.cos(a) * 4.3, math.sin(a) * 3.9))
    for k in range(5):
        o0, o1, i0, i1 = out[k], out[k + 1], inn[k], inn[k + 1]
        if k == 4:
            o1, i1 = [tuple((p + q) / 2 for p, q in zip(a, b)) for a, b in ((o0, o1), (i0, i1))]
        verts = [(*p, z) for z in (-0.8, 0.5) for p in (i0, o0, o1, i1)]
        custom(verts, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], stone)
        custom([(*p, 0.52) for p in (i0, o0, o1, i1)], [(0, 1, 2, 3)], walk, facing=(0, 0, 1))
    # The lighthouse, with a fire on top.
    at = (4.4, -3.7, 0)
    box((2.0, 2.0, 1.9), (at[0], at[1], 1.2), stone, bevel=0, taper=0.9)
    box((1.35, 1.35, 1.7), (at[0], at[1], 2.95), wall, bevel=0, taper=0.9)
    lathe([(0.55, 3.75), (0.48, 4.9), (0.66, 4.95), (0.66, 5.1), (0, 5.1)], wall, sides=8, at=at)
    lathe([(0.2, 5.1), (0.42, 5.35), (0.3, 5.4), (0, 5.4)], M.bronze(), sides=8, at=at)
    lathe([(0.28, 5.36), (0.3, 5.6), (0, 6.2)], M.surface("beacon", "#f59a2c", 0.7, pattern="plain", vary=0.2, wear=0), sides=6, at=at)
    pane(at[0], at[1] - 0.95, 0.95, 0.5, 0.9, dark("#4d3422"))
    banner(at[0], at[1] - 0.72, 3.6, 1.2, 0.55)
    # Warehouses along the back.
    for x, w in ((-1.6, 2.7), (1.6, 2.7)):
        with group() as g:
            box((w, 1.4, 1.5), (0, 0, 0.75), wall, bevel=0)
            gable(w, 1.4, 1.5, 0.6, over=0.12, mat=tiles)
            gable_wall(w - 0.05, 1.35, 1.5, 0.54, wall)
            windows(spread(3, 1.7), -0.7, 0.5, 0.5, 0.95, dark("#5a3d26"))
        moved(g.parts, (x, 4.75, 0.45))
    house(-5.1, 1.2, 60, 2.2, 1.2, 1.7, 0.5, wall, tiles)
    # A crane, jars and bales on the quay.
    tube([(-4.9, -1.3, 0.4), (-4.7, -1.4, 2.6)], 0.12, timber, sides=5)
    tube([(-5.4, -1.1, 1.5), (-3.2, -1.9, 3.4)], [0.11, 0.06], timber, sides=5)
    tube([(-3.2, -1.9, 3.4), (-3.2, -1.9, 1.3)], 0.025, M.linen("#a98c5c"), sides=3)
    box((0.55, 0.45, 0.45), (-3.2, -1.9, 1.15), M.linen("#c9b184"), bevel=0.05)
    for x, y in ((4.9, 0.4), (5.2, 0.9), (4.7, 1.1), (-0.1, 4.4), (0.15, 4.6)):
        lathe([(0.08, 0.45), (0.22, 0.85), (0.1, 1.15), (0.13, 1.25), (0, 1.25)], M.plaster("#b8693f"), sides=6, at=(x, y, 0))
    # Two trading ships at anchor.
    for x, y, turn in ((-1.6, 1.9, 82), (1.9, 0.9, 100)):
        with group() as ship:
            rows = [((0, -1.55, 0.5), 0.05, 0.12), ((0, -1.1, 0.24), 0.36, 0.34), ((0, 0, 0.12), 0.52, 0.36), ((0, 1.1, 0.26), 0.38, 0.34), ((0, 1.6, 0.62), 0.07, 0.12)]
            loft([(c, w, h, (0, -1, 0)) for c, w, h in rows], timber, sides=8)
            box((0.62, 1.9, 0.05), (0, 0, 0.47), M.wood("#b08a5a"), bevel=0)
            tube([(0, -0.1, 0.4), (0, -0.1, 2.5)], 0.05, timber, sides=4)
            tube([(-0.8, -0.14, 2.2), (0.8, -0.14, 2.2)], 0.04, timber, sides=4)
            plate([(-0.72, 0), (0.72, 0), (0.6, -1.3), (-0.6, -1.3)], 0.05, M.main_cloth(), at=(0, -0.2, 2.18), bevel=0, bulge=0.12)
        moved(ship.parts, (x, y, 0), turn - 90, 1.05)
    done("old/port")


def sanctuary_old():
    sand = M.surface("temple stone", "#d5b98a", 0.9, pattern="bricks", scale=1.0, second="#b3976a", vary=0.22, bump=0.4)
    smooth = M.stone("#dcc59b", 2.0)
    floor(6.4, 6.6, (0, 0), paving("#cdb48a"), z=0.1)
    # A gate of two sloping towers with tall flagpoles.
    for s in (-1, 1):
        box((2.3, 1.1, 3.6), (s * 1.95, -2.9, 1.5), sand, bevel=0, taper=0.84)
        box((2.1, 1.1, 0.2), (s * 1.95, -2.9, 3.35), smooth, bevel=0)
        for x in (1.45, 2.45):
            tube([(s * x, -3.55, -0.2), (s * x, -3.45, 4.3)], 0.055, M.wood("#7a5636"), sides=4)
            plate([(0, 0), (0.75, -0.16), (0, -0.42)], 0.04, M.main_cloth() if x < 2 else M.trim_cloth(), at=(s * x, -3.46, 4.25), bevel=0)
    box((1.75, 0.95, 0.6), (0, -2.9, 2.2), sand, bevel=0)
    box((1.9, 1.05, 0.14), (0, -2.9, 2.55), smooth, bevel=0)
    pane(0, -2.62, 0.95, 1.2, 1.9, dark("#3a2c20"))
    # Two needles of stone before it, tipped with gold.
    for s in (-1, 1):
        box((0.72, 0.72, 0.5), (s * 1.15, -4.85, 0.1), smooth, bevel=0)
        box((0.46, 0.46, 3.3), (s * 1.15, -4.85, 1.9), M.stone("#c98d72", 2.5), bevel=0, taper=0.66)
        lathe([(0.22, 3.55), (0, 4.0)], M.gold(), sides=4, at=(s * 1.15, -4.85, 0), smooth=False)
    # A court of columns, and the inner house behind it.
    for s in (-1, 1):
        box((0.35, 4.6, 1.7), (s * 3.15, -0.2, 0.6), sand, bevel=0)
        for y in (-1.5, -0.4, 0.7):
            column(s * 2.35, y, -0.1, 1.75, smooth, 0.24)
        box((0.6, 3.0, 0.22), (s * 2.35, -0.4, 1.85), smooth, bevel=0)
    for x in (-1.9, -0.65, 0.65, 1.9):
        lathe([(0.42, 0), (0.36, 0.2), (0.3, 1.9), (0.55, 2.35), (0.36, 2.4)], smooth, sides=9, at=(x, 1.75, 0))
    box((5.4, 0.8, 0.32), (0, 1.75, 2.55), sand, bevel=0)
    box((5.4, 2.6, 2.6), (0, 3.3, 1.0), sand, bevel=0, taper=0.95)
    box((5.4, 2.6, 0.2), (0, 3.3, 2.4), smooth, bevel=0)
    box((3.0, 1.8, 0.8), (0, 3.7, 2.8), sand, bevel=0)
    pane(0, 1.95, 0.95, 1.0, 1.9, dark("#3a2c20"))
    # A pool with lotus, palms and an altar.
    slab([(3.9, -1.6), (5.6, -1.6), (5.6, 1.2), (3.9, 1.2)], 0.2, smooth)
    slab([(4.1, -1.4), (5.4, -1.4), (5.4, 1.0), (4.1, 1.0)], 0.23, water("#3f7f83"))
    for x, y in ((-4.6, 1.4), (-4.9, -1.4), (4.8, 2.7)):
        tube([(x, y, -0.2), (x + 0.1, y, 1.2), (x, y, 2.2)], [0.13, 0.09, 0.08], M.wood("#80623f"), sides=5)
        for k in range(6):
            a = k * math.tau / 6
            c, q = math.cos(a), math.sin(a)
            custom([(x, y, 2.2), (x + c * 0.5 - q * 0.17, y + q * 0.5 + c * 0.17, 2.45), (x + c * 1.0, y + q * 1.0, 2.0), (x + c * 0.5 + q * 0.17, y + q * 0.5 - c * 0.17, 2.45), (x, y, 2.08)], [(0, 1, 2, 3), (4, 3, 2, 1), (0, 4, 1), (0, 3, 4)], M.leaves("#5a8238"))
    done("old/sanctuary")


def garrison_old():
    stone = M.surface("camp wall", "#ab9b80", 0.9, pattern="bricks", scale=1.5, second="#82755f", vary=0.3, bump=0.6)
    yard, wall, tiles = M.surface("drill ground", "#b0966a", 0.97, scale=2.5, vary=0.3, bump=0.35, wear=0), M.plaster("#dac9a4"), M.roof_tiles("#9a4d35")
    floor(6.8, 6.4, (0, 0), yard, z=0.08)
    for turn, length in ((0, 5.3), (90, 5.0), (180, 5.3), (270, 5.0)):
        with group() as side:
            for x0, x1 in ((-length, -0.95), (0.95, length)) if turn == 0 else ((-length, length),):
                box((x1 - x0, 0.55, 1.8), ((x0 + x1) / 2, 0, 0.6), stone, bevel=0)
                merlons(x0 + 0.5, -0.12, x1 - 0.4, -0.12, 4 if turn == 0 else 7, 1.5, stone, 0.5, 0.3)
        away = 5.0 if turn in (0, 180) else 5.3
        a = math.radians(turn)
        moved(side.parts, (math.sin(a) * away, -math.cos(a) * away, 0), turn)
    for x in (-5.3, 5.3):
        for y in (-5.0, 5.0):
            box((1.3, 1.3, 2.9), (x, y, 1.15), stone, bevel=0)
            hip(1.3, 1.3, 2.6, 0.75, tiles, (x, y))
    for s in (-1, 1):
        box((0.9, 1.2, 2.9), (s * 1.3, -5.0, 1.15), stone, bevel=0)
        merlons(s * 1.3 - 0.3, -5.5, s * 1.3 + 0.3, -5.5, 2, 2.6, stone, 0.28, 0.3)
        banner(s * 1.3, -5.66, 2.4, 1.5, 0.55)
    box((1.9, 0.7, 0.7), (0, -5.0, 2.05), stone, bevel=0)
    # Rows of barracks, stables and a well.
    for y in (3.5, 1.6):
        house(-2.6, y, 0, 3.9, 1.3, 1.15, 0.6, wall, tiles, 5)
        house(2.6, y, 0, 3.9, 1.3, 1.15, 0.6, wall, tiles, 5)
    # Straw targets, a rack of spears and shields.
    straw, wood = M.thatch(), M.wood("#7a5636")
    for x in (3.3, 4.2):
        tube([(x, -1.2, -0.2), (x, -1.2, 0.9)], 0.06, wood, sides=4)
        lathe([(0, -0.1), (0.42, -0.1), (0.42, 0.1), (0, 0.12)], straw, sides=9, at=(x, -1.3, 1.05), axis=(0, -1, 0.15))
        lathe([(0, 0.12), (0.17, 0.12), (0, 0.17)], M.main_paint(), sides=8, at=(x, -1.3, 1.05), axis=(0, -1, 0.15))
    tube([(-4.4, -1.6, 0.95), (-2.6, -1.6, 0.95)], 0.05, wood, sides=4)
    for x in (-4.4, -2.6):
        tube([(x, -1.6, -0.2), (x, -1.6, 1.0)], 0.06, wood, sides=4)
    for x in spread(5, 1.4):
        tube([(-3.5 + x, -1.9, 0), (-3.5 + x, -1.5, 2.0)], 0.03, wood, sides=3)
        lathe([(0.0, 0.1), (0.05, 0), (0, 0.35)], M.iron(), sides=4, at=(-3.5 + x, -1.5, 1.95))
    for x in (-4.0, -3.0):
        lathe([(0.42, 0), (0.36, 0.08), (0, 0.16)], M.main_paint(), sides=9, at=(x, -2.0, 0.5), axis=(0, -1, 0.35))
        lathe([(0.12, 0.13), (0.1, 0.22), (0, 0.24)], M.trim_paint(), sides=6, at=(x, -2.0, 0.5), axis=(0, -1, 0.35))
    flag(0, 4.1, 4.2, 1.4)
    done("old/garrison")


def market_old():
    wall, tiles, stone = M.plaster("#ead6a8"), M.roof_tiles("#b2603c"), M.stone("#cdbb95", 2.5)
    floor(6.7, 6.3, (0, 0), paving("#c7b08a", 1.5), z=0.1)
    # A covered street with small domes, as in a bazaar.
    lead = M.surface("lead roof", "#7f8d92", 0.6, 0.3, scale=3, vary=0.2, bump=0.1)
    box((8.6, 2.3, 2.2), (0, 3.9, 0.8), wall, bevel=0)
    box((8.8, 2.5, 0.16), (0, 3.9, 1.95), stone, bevel=0)
    for x in spread(5, 6.6):
        dome(x, 3.9, 2.0, 0.72, lead, 0.72, 10)
        if x:
            pane(x, 2.75, 0.75, 0.82, 1.3, dark("#4a3524"), top=0.8)
    box((1.9, 0.5, 2.9), (0, 2.75, 1.15), stone, bevel=0)
    pane(0, 2.5, 0.95, 1.15, 1.8, dark("#3b2b20"), top=0.7)
    for s in (-1, 1):
        banner(s * 0.76, 2.42, 2.4, 1.6, 0.3)
    # Two inns with a gallery on their upper floor.
    house(-5.1, 0.4, 78, 2.7, 1.5, 2.2, 0.6, wall, tiles, 5, rows=2)
    house(5.1, 0.4, -78, 2.7, 1.5, 2.2, 0.6, wall, tiles, 5, rows=2)
    sun, cream, teal = (M.surface(f"awning {c}", c, 0.9, pattern="weave", scale=7, vary=0.2, bump=0.2) for c in ("#d49a3e", "#e8dcc0", "#4f8a86"))
    for x, y, t, c, g in ((-3.2, -1.0, 65, None, "#d8a23a"), (3.2, -1.0, -65, sun, "#8a5a34"), (-2.6, -3.4, 25, teal, "#c2602f"), (2.6, -3.4, -25, None, "#d8c06a"), (0, -4.7, 0, cream, "#7a4a8a"), (-1.7, 1.2, 10, sun, "#a5672f"), (1.7, 1.2, -10, teal, "#c98a3a")):
        awning(x, y, t, cloth=c, goods=g)
    # A fountain, jars and carpets.
    lathe([(0.8, -0.1), (0.8, 0.4), (0.66, 0.4), (0.62, 0.26), (0, 0.26)], stone, sides=10, at=(4.4, -3.2, 0))
    lathe([(0.63, 0.3), (0, 0.31)], water(), sides=10, at=(4.4, -3.2, 0))
    lathe([(0.12, 0.2), (0.1, 0.9), (0.34, 1.0), (0, 1.02)], stone, sides=7, at=(4.4, -3.2, 0))
    for x, y in ((-4.5, -2.6), (-4.1, -2.9), (-4.7, -3.1)):
        lathe([(0.12, -0.05), (0.27, 0.35), (0.12, 0.68), (0.16, 0.78), (0, 0.78)], M.plaster("#b0623b"), sides=6, at=(x, y, 0))
    done("old/market")


def industry_old():
    clay, soot, timber, thatch = M.bricks("#a9623f", "#8a6a50", 2.4), M.surface("soot", "#2b2522", 0.95, scale=4, vary=0.3, wear=0), M.wood("#74512f"), M.thatch("#b08d50")
    wall = M.plaster("#cdb489")
    floor(6.7, 6.3, (0, 0), M.surface("trodden clay", "#a37a55", 0.97, scale=2.5, vary=0.35, bump=0.4, wear=0), z=0.09)
    # Three kilns shaped like bottles.
    for x, y, s in ((-3.6, 2.6, 1.15), (-1.1, 3.9, 1.3), (1.9, 3.4, 1.05)):
        lathe([(1.15 * s, -0.3), (1.12 * s, 0.7 * s), (0.85 * s, 1.6 * s), (0.42 * s, 2.5 * s), (0.36 * s, 3.1 * s), (0.44 * s, 3.2 * s), (0.27 * s, 3.2 * s), (0.25 * s, 3.0 * s), (0, 3.0 * s)], clay, sides=12, at=(x, y, 0))
        pane(x, y - 1.12 * s, 0.45, 0.62, 0.95, soot, deep=0.14, top=0.7)
        ball((0.24, 0.12, 0.2), (x, y - 1.18 * s, 0.22), M.surface("embers", "#f07a22", 0.8, pattern="plain", vary=0.4, wear=0), detail=1)
        lathe([(0.95 * s, 1.24 * s), (1.04 * s, 1.24 * s), (0.99 * s, 1.42 * s), (0.9 * s, 1.44 * s)], M.iron(), sides=12, at=(x, y, 0))
    # A mill with its wheel, and open sheds.
    house(4.5, 0.6, -90, 3.0, 1.9, 1.8, 0.9, wall, M.roof_tiles("#96523a"), 3)
    wheel = (5.95, 0.6, 0.95)
    for off in (-0.2, 0.2):
        lathe([(1.02, -0.05), (1.2, -0.05), (1.2, 0.05), (1.02, 0.05), (1.02, -0.05)], timber, sides=14, at=(wheel[0] + off, wheel[1], wheel[2]), axis=(1, 0, 0), smooth=False)
    for k in range(8):
        a = k / 8 * math.tau
        box((0.5, 0.07, 0.42), (wheel[0], wheel[1] + math.cos(a) * 1.12, wheel[2] + math.sin(a) * 1.12), timber, turn=(math.degrees(a) + 90, 0, 0), bevel=0)
        if k < 4:
            tube([(wheel[0] - 0.2, wheel[1] - math.cos(a) * 1.05, wheel[2] - math.sin(a) * 1.05), (wheel[0] - 0.2, wheel[1] + math.cos(a) * 1.05, wheel[2] + math.sin(a) * 1.05)], 0.045, timber, sides=3)
    tube([(5.2, 0.6, 0.95), (6.3, 0.6, 0.95)], 0.1, M.iron(), sides=6)
    with group() as shed:
        for x in (-1.5, 0, 1.5):
            for y in (-0.8, 0.8):
                tube([(x, y, -0.3), (x, y, 1.35)], 0.075, timber, sides=4)
        gable(3.2, 1.8, 1.3, 0.8, mat=thatch)
        gable_wall(3.1, 1.7, 1.3, 0.7, thatch)
        for x in (-0.9, 0.0, 0.9):
            lathe([(0.3, 0), (0.3, 0.45), (0.06, 0.46), (0.06, 0.6), (0.2, 0.62), (0.26, 0.9), (0, 0.9)], M.plaster("#b3653e"), sides=7, at=(x, 0, 0))
    moved(shed.parts, (-4.3, -1.5, 0), 70)
    # Pots in rows to dry, a heap of clay, wood for the fires and an anvil.
    for i in range(9):
        lathe([(0.14, -0.05), (0.27, 0.28), (0.13, 0.55), (0.18, 0.64), (0, 0.64)], M.plaster(("#b8683f", "#9d5232", "#c98455")[i % 3]), sides=6, at=(1.6 + (i % 3) * 0.62, -4.5 + (i // 3) * 0.6, 0))
    blob((1.0, 0.85, 0.75), (-1.6, -4.3, 0.05), M.surface("clay heap", "#8f5a3c", 0.98, scale=3, vary=0.25, bump=0.5, wear=0), detail=2, rough=0.25, seed=3)
    for x, z in ((0, 0.12), (0.27, 0.12), (0.54, 0.12), (0.13, 0.35), (0.4, 0.35)):
        tube([(-0.2 + x, 1.6, z), (-0.1 + x, 2.6, z)], 0.14, timber, sides=5)
    flag(3.4, -2.3, 3.0, 1.0)
    awning(4.6, -3.2, -40, 1.7, 1.2, 1.25, None, "#8a5a34")
    done("old/industry")


def arts_old():
    marble, seat = M.stone("#e0d5bd", 2.2), M.stone("#d2c3a2", 3.0)
    floor(6.8, 6.4, (0, 0), paving("#c8ba9b"), z=0.09)
    # Rows of seats in a half circle, looking down on a round floor.
    n = 14
    steps = 6
    verts, faces = [], []
    for k in range(n + 1):
        a = math.pi * k / n
        row = []
        for i in range(steps):
            r = 2.5 + i * 0.55
            row += [(r, 0.3 + i * 0.42), (r, 0.3 + (i + 1) * 0.42)]
        row += [(2.5 + steps * 0.55 + 0.35, 0.3 + steps * 0.42), (2.5 + steps * 0.55 + 0.35, -0.3), (2.5, -0.3)]
        verts += [(math.cos(a) * r, -0.6 + math.sin(a) * r * 0.98, z) for r, z in row]
    m = len(row)
    for k in range(n):
        faces += [(k * m + j, k * m + (j + 1) % m, (k + 1) * m + (j + 1) % m, (k + 1) * m + j) for j in range(m)]
    faces += [tuple(range(m)), tuple(range((n + 1) * m - 1, n * m - 1, -1))]
    custom(verts, faces, seat)
    for a in (45, 90, 135):
        with group() as way:
            stairs(0.5, 2.3, 5.78, 0.2, 3.05, marble, 9)
        moved(way.parts, (0, -0.6, 0), a - 90)
    slab([(math.cos(math.tau * k / 16) * 2.35, -0.5 + math.sin(math.tau * k / 16) * 2.35) for k in range(16)], 0.18, M.stone("#cfae8a", 2.0))
    # The stage building.
    box((7.4, 0.9, 0.7), (0, -4.35, 0.2), marble, bevel=0)
    for x in spread(6, 6.6):
        column(x, -4.1, 0.5, 2.0, marble, 0.14, 6)
    box((7.2, 0.5, 0.25), (0, -4.1, 2.1), marble, bevel=0)
    for s in (-1, 1):
        box((1.5, 1.2, 2.9), (s * 4.2, -4.3, 1.1), M.plaster("#e3cfa4"), bevel=0)
        hip(1.5, 1.2, 2.55, 0.6, M.roof_tiles("#b4603d"), (s * 4.2, -4.3))
        pane(s * 4.2, -4.9, 0.8, 0.6, 1.3, dark("#4a3224"))
        banner(s * 3.3, -4.65, 2.0, 1.4, 0.5)
    # Statues.
    for x in (-5.8, 5.8):
        box((0.7, 0.7, 0.9), (x, -1.9, 0.2), marble, bevel=0)
        loft([((x, -1.9, 0.6), 0.22, 0.2), ((x, -1.9, 1.2), 0.17, 0.15), ((x, -1.9, 1.6), 0.24, 0.16), ((x, -1.9, 1.75), 0.08, 0.08)], M.bronze(), sides=7)
        ball(0.14, (x, -1.9, 1.92), M.bronze(), detail=1)
    done("old/arts")


def gardens_old():
    lime, wall, tiles = M.stone("#d9cdb0", 2.5), M.plaster("#e4d2a8"), M.roof_tiles("#a9583a")
    floor(6.8, 6.4, (0, 0), lawn(), z=0.08)
    # Four beds round crossing channels, as in Persian gardens.
    path = paving("#d0bd96")
    for w, d, x, y in ((2.0, 11.0, 0, -0.2), (11.4, 2.0, 0, -0.9)):
        slab([(x - w / 2, y - d / 2), (x + w / 2, y - d / 2), (x + w / 2, y + d / 2), (x - w / 2, y + d / 2)], 0.16 if w < d else 0.15, path)
    blue = water("#3a8597")
    slab([(-0.35, -5.2), (0.35, -5.2), (0.35, 2.4), (-0.35, 2.4)], 0.2, blue)
    slab([(-5.2, -1.2), (5.2, -1.2), (5.2, -0.6), (-5.2, -0.6)], 0.19, blue)
    lathe([(1.5, 0), (1.5, 0.4), (1.3, 0.4), (1.27, 0.28), (0, 0.28)], lime, sides=8, at=(0, -0.9, 0), smooth=False)
    lathe([(1.27, 0.32), (0, 0.33)], blue, sides=8, at=(0, -0.9, 0), smooth=False)
    # A bath house with a dome, up a flight of steps.
    box((5.6, 2.6, 0.9), (0, 4.1, 0.15), lime, bevel=0)
    stairs(2.0, 2.2, 2.8, 0, 0.6, lime, 4)
    box((4.6, 1.8, 1.7), (0, 4.3, 1.4), wall, bevel=0)
    box((4.8, 2.0, 0.14), (0, 4.3, 2.28), lime, bevel=0)
    dome(0, 4.3, 2.3, 0.95, M.surface("glazed tiles", "#3f8f8c", 0.35, pattern="tiles", scale=3, vary=0.2, bump=0.2), 0.95, 12, M.gold())
    for s in (-1, 1):
        dome(s * 1.65, 4.3, 2.3, 0.5, tiles, 0.7, 8)
        banner(s * 0.85, 3.36, 2.1, 1.3, 0.36)
    pane(0, 3.4, 1.2, 0.8, 1.3, dark("#4a3224"), top=0.75)
    windows((-1.7, 1.7), 3.4, 1.4, 0.45, 0.8, dark("#2f3d44"))
    # Trees, hedges and flowers.
    for s in (-1, 1):
        for y in (-4.6, -2.8, 1.0, 2.4):
            cypress(s * 1.5, y, 2.1)
        for i, (x, y) in enumerate(((3.2, -3.9), (4.6, -2.6), (3.2, 1.4), (4.9, 1.0), (4.6, 2.9))):
            tree(s * x, y, 1.2, 0.62, ("#6d8f3e", "#557f36")[i % 2], i + s)
        for x, y, c in ((2.4, -2.1, "#c4473f"), (2.4, 0.4, "#e0b23c"), (4.2, -4.2, "#b05a9a")):
            slab([(s * x - 0.6, y - 0.35), (s * x + 0.6, y - 0.35), (s * x + 0.6, y + 0.35), (s * x - 0.6, y + 0.35)], 0.3, M.surface(f"flowers {c}", c, 0.95, pattern="hammered", scale=9, vary=0.6, bump=0.8, wear=0))
    done("old/gardens")


# ---------------------------------------------------------------- The age of steam

BRICK, RED, SOOT, LIME = "#a45a40", "#8f4636", "#6f4236", "#d9ccb0"


def tall(x, y, turn, w, d, h, rise, wall, holes=5, rows=2, trim=None, roof=None):
    """A brick building of the 19th century: rows of windows, stone bands and a slate roof."""
    trim = trim or M.stone(LIME, 2.5)
    glass = dark("#35505f")
    with group() as g:
        box((w, d, h + 0.3), (0, 0, h / 2 - 0.15), wall, bevel=0)
        for r in range(1, rows + 1):
            box((w + 0.1, d + 0.1, 0.09), (0, 0, h * r / rows), trim, bevel=0)
        for r in range(rows):
            for i, wx in enumerate(spread(holes, w * 0.8)):
                if r or i != holes // 2:
                    pane(wx, -d / 2, h * (r + 0.5) / rows, 0.3, h / rows * 0.55, glass)
        pane(0, -d / 2, h / rows * 0.42, 0.6, h / rows * 0.82, trim)
        pane(0, -d / 2, h / rows * 0.38, 0.42, h / rows * 0.7, dark("#4d3422"), deep=0.1)
        hip(w, d, h, rise, roof or slate(), over=0.12)
    moved(g.parts, (x, y, 0), turn)


def campus_steam():
    brick, lime = M.bricks(BRICK), M.stone(LIME, 2.5)
    floor(6.8, 6.4, (0, 0), paving("#c3b596"), z=0.09)
    for s in (-1, 1):
        for y0, y1 in ((-3.0, -0.9), (-0.4, 1.7)):
            slab([(s * 0.5, y0), (s * 3.0, y0), (s * 3.0, y1), (s * 0.5, y1)][:: s], 0.16, lawn())
    # Three wings round a green, with a clock tower over the way in.
    tall(0, 3.7, 0, 8.4, 1.9, 2.5, 0.8, brick, 9)
    tall(-4.7, -0.6, 90, 5.0, 1.7, 2.3, 0.75, brick, 6)
    tall(4.7, -0.6, -90, 5.0, 1.7, 2.3, 0.75, brick, 6)
    box((1.7, 2.3, 4.4), (0, 3.55, 1.9), brick, bevel=0)
    for z in (2.6, 4.05):
        box((1.85, 2.45, 0.14), (0, 3.55, z), lime, bevel=0)
    box((1.3, 1.3, 1.3), (0, 3.4, 4.7), lime, bevel=0)
    lathe([(0, 0), (0.44, 0), (0.44, 0.06), (0, 0.07)], M.surface("clock face", "#f2ead4", 0.5, pattern="plain", vary=0.05, wear=0), sides=14, at=(0, 2.75, 4.75), axis=(0, -1, 0))
    for dx, dz in ((0, 0.28), (0.2, 0.1)):
        tube([(0, 2.66, 4.75), (dx, 2.66, 4.75 + dz)], 0.03, M.iron("#26262a"), sides=3)
    dome(0, 3.4, 5.35, 0.72, M.bronze("#5f9a85"), 1.0, 8, M.gold())
    pane(0, 2.4, 0.95, 1.0, 1.7, lime)
    pane(0, 2.4, 0.85, 0.75, 1.4, dark("#4d3422"), deep=0.1)
    for s in (-1, 1):
        banner(s * 0.67, 2.32, 2.45, 1.4, 0.3)
        for i, y in enumerate((-2.7, 1.3)):
            tree(s * 2.5, y, 1.7, 0.72, "#4f7f36", i + s)
    # A telescope dome on the lawn.
    lathe([(0.95, -0.3), (0.95, 1.0), (1.02, 1.0), (1.02, 1.12), (0, 1.12)], lime, sides=12, at=(2.6, -4.6, 0))
    dome(2.6, -4.6, 1.1, 0.95, M.steel("#b9c4c8"), 0.95, 12)
    tube([(2.6, -4.9, 1.6), (2.45, -5.6, 2.3)], [0.17, 0.2], M.bronze(), sides=7)
    lathe([(0.6, -0.1), (0.6, 0.3), (0.3, 0.35), (0.3, 1.0), (0.4, 1.05), (0, 1.05)], lime, sides=8, at=(-2.6, -4.6, 0))
    loft([((-2.6, -4.6, 1.0), 0.24, 0.2), ((-2.6, -4.6, 1.6), 0.18, 0.15), ((-2.6, -4.6, 2.0), 0.25, 0.16), ((-2.6, -4.6, 2.15), 0.08, 0.08)], M.bronze(), sides=7)
    ball(0.15, (-2.6, -4.6, 2.32), M.bronze(), detail=1)
    done("steam/campus")


def pier(x, y, w, d, mat, deck, z=0.5):
    box((w, d, 1.2), (x, y, z - 0.62), mat, bevel=0)
    box((w + 0.12, d + 0.12, 0.08), (x, y, z), deck, bevel=0)


def port_steam():
    stone, deck = M.surface("dock wall", "#8d8577", 0.92, pattern="bricks", scale=1.4, second="#676054", vary=0.3, bump=0.5), paving("#a89d88", 2.2)
    brick, iron = M.bricks(RED), M.iron("#4c5358")
    pier(0, 4.4, 12.0, 3.2, stone, deck)
    pier(-4.7, -0.2, 2.6, 6.2, stone, deck)
    pier(4.6, 0.4, 1.8, 5.0, M.wood("#5d4731"), M.wood("#8d7353"))
    # Warehouses with hoists.
    for x in (-3.7, -0.9, 1.9):
        with group() as g:
            tall(0, 0, 0, 2.6, 1.9, 2.4, 0.7, brick, 3, 3)
        moved(g.parts, (x, 4.6, 0.5))
    with group() as office:
        tall(0, 0, 0, 1.7, 1.7, 2.1, 0.6, M.plaster("#e0d0a8"), 3, 2)
        box((0.7, 0.7, 1.4), (0, 0, 3.0), M.plaster("#e0d0a8"), bevel=0)
        hip(0.7, 0.7, 3.7, 0.7, M.bronze("#5f9a85"))
    moved(office.parts, (4.7, 4.5, 0.5))
    # An iron lighthouse in the country's colours.
    at = (-4.7, -2.5, 0)
    for z0, z1, mat in ((0.5, 1.6, M.main_paint()), (1.6, 2.6, white()), (2.6, 3.6, M.main_paint())):
        r0, r1 = 0.78 - z0 * 0.09, 0.78 - z1 * 0.09
        lathe([(r0, z0), (r1, z1)], mat, sides=10, at=at)
    lathe([(0.45, 3.6), (0.72, 3.62), (0.72, 3.76), (0, 3.76)], iron, sides=10, at=at)
    lathe([(0.36, 3.76), (0.36, 4.3), (0, 4.3)], M.surface("lamp", "#ffe08a", 0.3, pattern="plain", vary=0.05, wear=0), sides=8, at=at)
    lathe([(0.5, 4.28), (0, 4.75)], iron, sides=8, at=at)
    # Two steam cranes.
    for x, y, t in ((-4.6, 0.6, -20), (4.6, -0.9, 200)):
        with group() as crane:
            box((0.95, 0.95, 0.2), (0, 0, 0.65), iron, bevel=0)
            box((0.85, 1.1, 0.8), (-0.1, 0, 1.15), M.main_paint(), bevel=0)
            lathe([(0.13, 1.5), (0.11, 2.1), (0, 2.1)], iron, sides=6, at=(-0.35, 0.2, 0))
            tube([(0.2, 0, 1.0), (2.4, 0, 3.1)], [0.1, 0.06], iron, sides=4)
            tube([(-0.2, 0, 1.6), (2.4, 0, 3.1)], 0.025, iron, sides=3)
            tube([(2.4, 0, 3.1), (2.4, 0, 1.4)], 0.025, iron, sides=3)
            box((0.5, 0.45, 0.4), (2.4, 0, 1.25), M.wood("#8a6540"), bevel=0)
        moved(crane.parts, (x, y, 0), t)
    # A steamer at the quay.
    with group() as ship:
        rows = [((0, -2.7, 0.65), 0.05, 0.3), ((0, -2.0, 0.35), 0.45, 0.5), ((0, 0, 0.28), 0.66, 0.52), ((0, 1.9, 0.34), 0.56, 0.5), ((0, 2.5, 0.55), 0.22, 0.3)]
        loft([(c, w, h, (0, -1, 0)) for c, w, h in rows], M.iron("#2f3338"), sides=8, power=2.6)
        box((1.0, 3.9, 0.08), (0, 0, 0.8), M.wood("#a98556"), bevel=0)
        box((0.8, 1.7, 0.5), (0, 0.4, 1.05), white(), bevel=0)
        box((0.7, 0.6, 0.4), (0, -0.1, 1.45), white(), bevel=0)
        lathe([(0.25, 1.2), (0.22, 2.4), (0, 2.4)], M.main_paint(), sides=8, at=(0, 0.75, 0))
        lathe([(0.23, 2.1), (0.27, 2.1), (0.27, 2.42), (0.1, 2.42)], M.iron("#26262a"), sides=8, at=(0, 0.75, 0))
        for y in (-1.6, 1.9):
            tube([(0, y, 0.7), (0, y, 2.3)], 0.04, M.wood("#8a6540"), sides=4)
    moved(ship.parts, (0.2, 0.2, 0), 20, 1.0)
    for x, y in ((-3.9, 2.4), (-4.4, 2.1), (3.2, 3.1), (3.6, 3.2)):
        lathe([(0.2, 0.5), (0.26, 0.78), (0.2, 1.05), (0, 1.05)], M.wood("#80603f"), sides=7, at=(x, y, 0))
    done("steam/port")


def sanctuary_steam():
    lime, wall = M.stone("#dccfb0", 2.2), M.plaster("#e9dfc6")
    floor(6.6, 6.4, (0, 0), paving("#cabd9f"), z=0.1)
    # A domed hall between four corner turrets, with a cloister before it.
    copper = M.bronze("#5f9a85")
    box((5.4, 3.6, 0.8), (0, 3.0, 0.1), lime, bevel=0)
    stairs(2.6, 0.5, 1.2, 0, 0.5, lime, 4)
    box((4.6, 3.0, 2.4), (0, 3.1, 1.6), wall, bevel=0)
    box((4.8, 3.2, 0.18), (0, 3.1, 2.85), lime, bevel=0)
    lathe([(1.45, 2.9), (1.45, 3.6), (1.56, 3.62), (1.56, 3.74), (1.3, 3.76)], lime, sides=14, at=(0, 3.1, 0))
    for k in range(7):
        a = math.radians(180 + k * 30)
        box((0.24, 0.24, 0.42), (math.cos(a) * 1.38, 3.1 + math.sin(a) * 1.38, 3.25), dark("#35505f"), turn=(0, 0, math.degrees(a)), bevel=0)
    dome(0, 3.1, 3.7, 1.42, copper, 1.0, 14, M.gold())
    pane(0, 1.6, 1.4, 1.3, 1.9, lime, top=0.8)
    pane(0, 1.6, 1.25, 0.9, 1.5, dark("#4a3224"), deep=0.1, top=0.75)
    windows((-1.6, 1.6), 1.6, 1.7, 0.5, 1.2, dark("#5a7f94"))
    for s in (-1, 1):
        for y in (1.6, 4.6):
            box((0.95, 0.95, 3.5), (s * 2.45, y, 1.45), lime, bevel=0)
            box((1.05, 1.05, 0.12), (s * 2.45, y, 3.2), wall, bevel=0)
            dome(s * 2.45, y, 3.25, 0.46, copper, 1.0, 8, M.gold())
        banner(s * 0.95, 1.5, 2.7, 1.6, 0.4)
        # The cloister.
        box((1.1, 4.6, 1.7), (s * 4.6, -1.6, 0.55), wall, bevel=0)
        for y in spread(6, 4.2):
            column(s * 3.6, -1.6 + y, -0.1, 1.3, lime, 0.1, 5)
        verts = [(x, y, z) for y in (-4.0, 0.8) for x, z in ((s * 3.4, 1.32), (s * 5.25, 2.0), (s * 5.25, 1.32))]
        custom(verts, [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], M.roof_tiles("#9c5a40"))
        for y in (-3.3, -0.7):
            cypress(s * 2.4, y, 2.2)
        lathe([(0.1, -0.2), (0.07, 1.5), (0.17, 1.55), (0.15, 1.85), (0, 1.95)], M.iron(), sides=6, at=(s * 1.3, -4.9, 0))
    lathe([(1.0, 0), (1.0, 0.42), (0.85, 0.42), (0.8, 0.3), (0, 0.3)], lime, sides=8, at=(0, -3.2, 0), smooth=False)
    lathe([(0.82, 0.34), (0, 0.35)], water(), sides=8, at=(0, -3.2, 0), smooth=False)
    lathe([(0.16, 0.2), (0.1, 0.9), (0.42, 1.0), (0, 1.04)], lime, sides=8, at=(0, -3.2, 0))
    done("steam/sanctuary")


def garrison_steam():
    brick, lime = M.bricks(RED), M.stone(LIME, 2.5)
    earth, turf = M.surface("rampart", "#7f8f4c", 0.97, scale=3, vary=0.35, bump=0.4, wear=0), M.bricks("#8d5644", "#75695a", 2.2)
    # Low ramparts with points at the corners, as forts had once there were cannons.
    out, inn = [], []
    for k in range(5):
        a = math.radians(-90 + 36 + k * 72)
        b = math.radians(-90 + 72 + k * 72)
        for ang, r in ((a - 0.2, 5.4), (a, 7.0), (a + 0.2, 5.4)):
            out.append((math.cos(ang) * r, math.sin(ang) * r * 0.94))
        for ang, r in ((a - 0.16, 4.6), (a, 5.3), (a + 0.16, 4.6)):
            inn.append((math.cos(ang) * r, math.sin(ang) * r * 0.94))
    n = len(out)
    gate = n - 1
    slab(inn, 0.1, M.surface("parade ground", "#b9a680", 0.97, scale=2.5, vary=0.25, bump=0.3, wear=0))
    for k in range(n):
        j = (k + 1) % n
        if k == gate:
            continue
        verts = [(*p, z) for p, z in ((out[k], -0.3), (out[j], -0.3), (inn[j], -0.1), (inn[k], -0.1), (out[k], 1.15), (out[j], 1.15), (inn[j], 1.15), (inn[k], 1.15))]
        custom(verts, [(0, 1, 5, 4), (2, 3, 7, 6), (3, 0, 4, 7), (1, 2, 6, 5)], turf)
        custom([(*p, 1.16) for p in (out[k], out[j], inn[j], inn[k])], [(0, 1, 2, 3)], earth, facing=(0, 0, 1))
    tall(0, 2.7, 0, 6.2, 1.6, 2.4, 0.8, brick, 9)
    box((1.4, 1.9, 2.9), (0, 2.65, 1.2), lime, bevel=0)
    gable(1.4, 1.9, 2.65, 0.5, (0, 2.65), 0.1, mat=slate())
    gable_wall(1.35, 1.85, 2.65, 0.45, lime, (0, 2.65))
    pane(0, 1.7, 0.9, 0.7, 1.5, dark("#4d3422"))
    for s in (-1, 1):
        house(s * 3.0, -0.2, s * -78, 2.6, 1.2, 1.3, 0.6, brick, slate(), 4)
        box((0.7, 0.8, 2.2), (s * 1.35, -4.55, 0.8), lime, bevel=0)
        hip(0.7, 0.8, 1.9, 0.5, slate(), (s * 1.35, -4.55))
    # Cannons looking out over the walls.
    for deg, r in ((-54, 5.4), (18, 5.4), (162, 5.4), (234, 5.4)):
        a = math.radians(deg)
        x, y = math.cos(a) * r, math.sin(a) * r * 0.94
        with group() as gun:
            tube([(0, 0.4, 0.42), (0, -0.95, 0.55)], [0.19, 0.12], M.iron("#2f3236"), sides=7)
            box((0.3, 0.9, 0.24), (0, 0.15, 0.25), M.wood("#6b4a2e"), bevel=0)
            for k in (-1, 1):
                lathe([(0, -0.05), (0.3, -0.05), (0.3, 0.05), (0, 0.05)], M.wood("#6b4a2e"), sides=9, at=(k * 0.24, 0, 0.3), axis=(1, 0, 0))
        moved(gun.parts, (x, y, 1.12), math.degrees(a) + 90)
    for x in (-1.6, -1.2, 1.4):
        blob((0.22, 0.22, 0.2), (x, 0.7, 0.2), M.iron("#33363a"), detail=1, rough=0.1)
    flag(0, -2.3, 4.4, 1.6)
    done("steam/garrison")


def market_steam():
    iron, glass = M.main_paint(), glazed("market glass", "#58808a", "#d7d2c0", 0.3, 0.3, 0.03, "#9cc0c4")
    brick, lime = M.bricks(BRICK), M.stone(LIME, 2.5)
    floor(6.8, 6.4, (0, 0), paving("#b7aa90", 1.6), z=0.09)
    # A hall of iron and glass, with three round roofs side by side.
    for i, x in enumerate((-2.9, 0, 2.9)):
        rise, h = (1.25, 2.1) if i == 1 else (0.95, 1.7)
        box((2.8, 3.8, h + 0.3), (x, 3.2, h / 2 - 0.15), brick, bevel=0)
        vault(2.8, 3.8, h, rise, glass, (x, 3.2), "y", 8)
        # Ribs, and a bright rim round the front.
        for y in (1.27, 3.2, 5.13):
            pts = [(x + math.cos(math.pi * k / 8) * 1.42, y, h + math.sin(math.pi * k / 8) * (rise + 0.03)) for k in range(9)]
            tube(pts, 0.075 if y < 2 else 0.045, iron, sides=4)
        box((2.9, 0.12, 0.16), (x, 1.27, h), iron, bevel=0)
        pane(x, 1.3, 0.75, 1.5, 1.35, lime)
        pane(x, 1.3, 0.68, 1.2, 1.15, dark("#33291f"), deep=0.1)
    # Shops, and stalls in the square.
    house(-5.3, -1.9, 80, 3.2, 1.4, 2.3, 0.7, brick, slate(), 5, rows=2)
    house(5.3, -1.9, -80, 3.2, 1.4, 2.3, 0.7, M.plaster("#d9bf90"), slate(), 5, rows=2)
    red, cream = M.surface("striped red", "#b04a3a", 0.9, pattern="weave", scale=7, vary=0.2, bump=0.2), M.linen("#e6d9b8")
    for x, y, t, c, g in ((-3.0, -1.0, 72, None, "#d8a23a"), (3.0, -1.0, -72, cream, "#8a5a34"), (-2.7, -3.3, 45, red, "#c2602f"), (2.7, -3.3, -45, None, "#d8c06a"), (-0.95, -4.8, 6, cream, "#6f8f3a"), (1.0, -4.8, -6, red, "#c98a3a")):
        awning(x, y, t, 1.45, 0.95, cloth=c, goods=g)
    lathe([(0.35, -0.1), (0.3, 0.2), (0.1, 0.3), (0.08, 2.3), (0, 2.3)], M.iron("#33383c"), sides=7, at=(0, -1.7, 0))
    for k in (-1, 0, 1):
        ball(0.17, (k * 0.42, -1.7, 2.35 + (0.15 if k == 0 else 0)), M.surface("globe lamp", "#f7e6b0", 0.3, pattern="plain", vary=0.05, wear=0), detail=1)
    tube([(-0.42, -1.7, 2.18), (0.42, -1.7, 2.18)], 0.04, M.iron("#33383c"), sides=4)
    done("steam/market")


def industry_steam():
    brick, dirty, iron = M.bricks(BRICK), M.bricks(SOOT), M.iron("#4d5257")
    glass = glazed("mill glass", "#33505a", "#8b9490", 0.17, 0.17, 0.018, "#86a9ac")
    floor(6.8, 6.4, (0, 0), M.surface("cinders", "#7a7167", 0.98, scale=3, vary=0.35, bump=0.4, wear=0), z=0.09)
    # A long mill with a saw-tooth roof.
    w, d, h, teeth = 6.4, 3.4, 1.9, 4
    box((w, d, h + 0.3), (-1.4, 3.4, h / 2 - 0.15), brick, bevel=0)
    for i in range(teeth):
        x0 = -1.4 - w / 2 + i * w / teeth
        x1 = x0 + w / teeth
        custom([(x, y, z) for y in (1.7, 5.1) for x, z in ((x0, h), (x0, h + 0.85), (x1, h + 0.08), (x1, h))], [(0, 1, 2, 3), (7, 6, 5, 4), (1, 5, 6, 2), (0, 4, 5, 1), (2, 6, 7, 3)], slate())
        pane(x0, 3.4, h + 0.44, 3.1, 0.66, glass, "-x")
    for x in spread(8, 5.6):
        pane(-1.4 + x, 1.7, 1.05, 0.44, 1.1, glass)
    box((w + 0.12, d + 0.12, 0.12), (-1.4, 3.4, h - 0.05), M.stone("#c9b793", 2.5), bevel=0)
    chimney(2.7, 4.6, 5.6, dirty, 0.46)
    chimney(-5.4, 3.0, 4.6, dirty, 0.38)
    # The engine house, a gas holder in its frame, and a coal heap.
    tall(3.9, 2.4, -20, 2.1, 1.7, 2.5, 0.8, brick, 3)
    at = (4.4, -1.6, 0)
    lathe([(1.5, -0.3), (1.5, 1.3), (1.35, 1.5), (0, 1.75)], M.iron("#7b4a3a"), sides=14, at=at)
    lathe([(1.52, 0.55), (1.56, 0.55), (1.56, 0.72), (1.52, 0.72)], M.main_paint(), sides=14, at=at)
    for k in range(7):
        a = k / 7 * math.tau
        tube([(at[0] + math.cos(a) * 1.72, at[1] + math.sin(a) * 1.72, z) for z in (-0.3, 2.6)], 0.055, iron, sides=4)
    lathe([(1.68, 2.5), (1.78, 2.5), (1.78, 2.62), (1.68, 2.62), (1.68, 2.5)], iron, sides=14, at=at, smooth=False)
    # A yard with rails, and wagons of coal.
    rail = M.steel("#8f959a")
    for y in (-3.35, -4.05):
        box((9.4, 0.08, 0.1), (-0.9, y, 0.17), rail, bevel=0)
    for x in spread(12, 9.0):
        box((0.2, 1.2, 0.08), (-0.9 + x, -3.7, 0.1), M.wood("#4b3a2b"), bevel=0)
    coal = M.surface("coal", "#24232a", 0.65, pattern="hammered", scale=6, vary=0.4, bump=0.9)
    for x in (-3.6, -1.9):
        box((1.4, 0.85, 0.55), (x, -3.7, 0.68), M.main_paint(), bevel=0)
        blob((0.6, 0.36, 0.22), (x, -3.7, 0.98), coal, detail=1, rough=0.4, seed=x)
        for dx in (-0.45, 0.45):
            for y in (-3.35, -4.05):
                lathe([(0, -0.05), (0.2, -0.05), (0.2, 0.05), (0, 0.05)], iron, sides=8, at=(x + dx, y, 0.35), axis=(0, 1, 0))
    with group() as engine:
        tube([(-0.7, 0, 0.8), (0.75, 0, 0.8)], 0.33, M.iron("#2d3338"), sides=9)
        box((0.6, 0.85, 1.1), (-0.8, 0, 0.95), M.trim_paint(), bevel=0)
        box((0.72, 0.95, 0.09), (-0.8, 0, 1.53), M.iron("#2d3338"), bevel=0)
        box((1.9, 0.6, 0.16), (-0.1, 0, 0.42), M.iron("#7a2f27"), bevel=0)
        lathe([(0.1, 1.05), (0.1, 1.45), (0.18, 1.6), (0, 1.6)], M.iron("#2d3338"), sides=7, at=(0.55, 0, 0))
        for dx in (-0.7, 0, 0.6):
            for y in (-0.35, 0.35):
                lathe([(0, -0.05), (0.24, -0.05), (0.24, 0.05), (0, 0.05)], M.iron("#7a2f27"), sides=8, at=(dx, y, 0.4), axis=(0, 1, 0))
    moved(engine.parts, (0.1, -3.7, 0))
    blob((1.35, 1.0, 0.95), (-4.4, -1.2, 0), coal, detail=2, rough=0.3, seed=2)
    box((1.2, 1.2, 1.7), (-2.6, -0.4, 0.6), M.wood("#5c4733"), bevel=0, taper=1.25)
    done("steam/industry")


def arts_steam():
    lime, copper = M.stone("#dccfb2", 2.2), M.bronze("#5f9a85")
    floor(6.8, 6.4, (0, 0), paving("#c6b99c"), z=0.09)
    # An opera house: steps, arches, columns, a dome and gilded figures.
    box((6.4, 3.8, 0.8), (0, 3.0, 0.1), lime, bevel=0)
    stairs(4.6, 0.2, 1.1, 0, 0.5, lime, 5)
    box((5.8, 3.4, 2.5), (0, 3.2, 1.65), lime, bevel=0)
    for x in spread(5, 4.4):
        pane(x, 1.5, 1.05, 0.62, 1.1, dark("#3c2f28"), top=0.85)
        pane(x, 1.5, 2.25, 0.5, 0.75, dark("#8a6a3a"))
    for x in spread(6, 5.3):
        column(x, 1.3, 1.68, 2.85, M.stone("#c69a7e", 2.5), 0.12, 6)
    box((6.0, 0.7, 0.14), (0, 1.3, 1.68), lime, bevel=0)
    box((6.1, 3.7, 0.3), (0, 3.05, 2.98), lime, bevel=0)
    box((5.4, 0.3, 0.3), (0, 1.35, 3.25), M.gold(), bevel=0)
    lathe([(1.6, 3.1), (1.6, 3.6), (1.45, 3.65)], lime, sides=14, at=(0, 2.9, 0))
    dome(0, 2.9, 3.6, 1.5, copper, 0.72, 14, M.gold())
    box((3.4, 1.6, 1.7), (0, 4.4, 3.8), lime, bevel=0)
    gable(3.4, 1.6, 4.65, 0.65, (0, 4.4), 0.1, mat=copper)
    gable_wall(3.35, 1.55, 4.65, 0.6, lime, (0, 4.4))
    for s in (-1, 1):
        lathe([(0.12, 3.2), (0.2, 3.4), (0.1, 3.75), (0.14, 3.9), (0, 4.05)], M.gold(), sides=6, at=(s * 2.75, 1.35, 0))
        banner(s * 2.65, 1.44, 2.7, 1.5, 0.42)
    # A windmill with a dance garden, and a street of studios.
    wood = M.wood("#6b4a33")
    at = (-4.7, -1.9, 0)
    lathe([(1.05, -0.3), (0.78, 2.3), (0.85, 2.35), (0, 3.2)], M.surface("mill boards", "#a8473a", 0.8, pattern="planks", scale=3, vary=0.25, bump=0.3), sides=10, at=at)
    for k in range(4):
        with group() as sail:
            box((0.09, 0.07, 1.9), (0, 0, 0.95), wood, bevel=0)
            box((0.42, 0.04, 1.45), (0.24, 0, 1.12), M.linen("#e6d9b8"), bevel=0)
        for o in sail.parts:
            from mathutils import Matrix
            o.data.transform(Matrix.Rotation(math.radians(20 + k * 90), 4, "Y"))
        moved(sail.parts, (at[0], at[1] - 1.0, 2.35))
    tube([(at[0], at[1] - 1.1, 2.35), (at[0], at[1] - 0.4, 2.4)], 0.13, wood, sides=6)
    house(4.9, -1.4, -75, 3.0, 1.5, 2.4, 0.8, M.plaster("#d8a978"), slate(), 5, rows=2)
    house(3.9, -4.3, -35, 2.0, 1.4, 1.9, 0.7, M.plaster("#b9c2a0"), M.roof_tiles("#a9583a"), 3, rows=2)
    # Artists' easels, and lamps.
    for x, y, c in ((-1.8, -3.9, "#4f86a8"), (-0.6, -4.5, "#c9843c"), (1.3, -4.2, "#7a5a9a")):
        for dx, dy in ((-0.28, 0), (0.28, 0), (0, 0.45)):
            tube([(x + dx, y + dy, -0.1), (x, y + 0.08, 1.3)], 0.03, wood, sides=3)
        box((0.75, 0.05, 0.6), (x, y - 0.03, 0.85), M.surface(f"canvas {c}", c, 0.8, pattern="hammered", scale=5, vary=0.9, bump=0.2), turn=(-12, 0, 0), bevel=0)
    tree(-2.6, -0.9, 1.5, 0.6, "#5c8a3a", 3)
    tree(2.4, -1.4, 1.5, 0.6, "#5c8a3a", 5)
    done("steam/arts")


def gardens_steam():
    lime, iron = M.stone(LIME, 2.5), white()
    glass = glazed("palm glass", "#6f9ea0", "#eef0ea", 0.28, 0.28, 0.035, "#a9cfc9")
    floor(6.9, 6.5, (0, 0), lawn(), z=0.08)
    path = paving("#d2bf98")
    slab([(math.cos(math.tau * k / 14) * 2.3, -0.8 + math.sin(math.tau * k / 14) * 2.1) for k in range(14)], 0.15, path)
    slab([(-0.6, -6.0), (0.6, -6.0), (0.6, 2.6), (-0.6, 2.6)], 0.14, path)
    slab([(-6.0, -1.3), (6.0, -1.3), (6.0, -0.3), (-6.0, -0.3)], 0.13, path)
    # A palm house.
    box((6.8, 2.6, 0.7), (0, 4.0, 0.1), lime, bevel=0)
    vault(6.4, 2.3, 1.0, 1.15, glass, (0, 4.0), "x", 7, 0.6)
    vault(2.7, 3.0, 1.7, 1.55, glass, (0, 4.0), "x", 8, 1.3)
    for x in (-3.2, -2.2, 2.2, 3.2):
        tube([(x, 4.0 + math.cos(math.pi * k / 7) * 1.17, 1.0 + math.sin(math.pi * k / 7) * 1.17) for k in range(8)], 0.05, iron, sides=4)
    for x in (-1.35, 0, 1.35):
        tube([(x, 4.0 + math.cos(math.pi * k / 7) * 1.52, 1.7 + math.sin(math.pi * k / 7) * 1.57) for k in range(8)], 0.055, iron, sides=4)
    tube([(-1.4, 4.0, 3.3), (1.4, 4.0, 3.3)], 0.06, iron, sides=4)
    pane(0, 2.5, 0.95, 0.9, 1.5, M.main_paint())
    # A bandstand in the country's colours.
    at = (0, -0.8, 0)
    lathe([(1.25, 0), (1.25, 0.42), (0, 0.44)], lime, sides=8, at=at, smooth=False)
    for k in range(8):
        a = (k + 0.5) / 8 * math.tau
        tube([(at[0] + math.cos(a) * 1.05, at[1] + math.sin(a) * 1.05, z) for z in (0.4, 1.75)], 0.045, iron, sides=4)
    lathe([(1.35, 1.72), (1.3, 1.85), (0.6, 2.35), (0.2, 2.75), (0, 3.1)], M.main_paint(), sides=8, at=at, smooth=False)
    lathe([(0, 1.7), (1.3, 1.7)], lime, sides=8, at=at, smooth=False)
    lathe([(1.34, 1.66), (1.42, 1.66), (1.42, 1.84), (1.3, 1.86)], M.trim_paint(), sides=8, at=at, smooth=False)
    # A pond with a little bridge, trees and flower beds.
    slab([(3.9 + math.cos(math.tau * k / 12) * 1.75, -3.6 + math.sin(math.tau * k / 12) * 1.35) for k in range(12)], 0.13, lime)
    slab([(3.9 + math.cos(math.tau * k / 12) * 1.6, -3.6 + math.sin(math.tau * k / 12) * 1.2) for k in range(12)], 0.17, water())
    pts = [(3.9 + t * 1.9, -3.6, 0.2 + 0.55 * (1 - t * t)) for t in (-1, -0.5, 0, 0.5, 1)]
    verts = [(x, y + s * 0.28, z + u) for u in (-0.09, 0) for s in (-1, 1) for x, y, z in pts]
    k5 = len(pts)
    custom(verts, [f for i in range(k5 - 1) for f in ((i, i + 1, i + 1 + 2 * k5, i + 2 * k5), (i + k5, i + 3 * k5, i + 1 + 3 * k5, i + 1 + k5), (i + 2 * k5, i + 1 + 2 * k5, i + 1 + 3 * k5, i + 3 * k5), (i, i + k5, i + 1 + k5, i + 1))], M.stone("#b9ab8e", 3))
    for i, (x, y) in enumerate(((-4.8, 1.2), (-3.2, 1.5), (4.6, 1.3), (3.1, 1.5), (-5.0, -2.6), (-3.8, -4.4), (-2.3, -3.0), (1.6, -5.0), (5.6, -1.9))):
        tree(x, y, 1.5 + 0.25 * (i % 3), 0.75, ("#4f7f36", "#6a9040", "#3f6f3a")[i % 3], i)
    for x, y, c in ((-1.5, -4.2, "#c4473f"), (-1.5, 1.75, "#e0b23c"), (1.5, 1.75, "#d56a9a")):
        lathe([(0.55, 0), (0.5, 0.3), (0, 0.42)], M.surface(f"flowers {c}", c, 0.95, pattern="hammered", scale=9, vary=0.6, bump=0.8, wear=0), sides=9, at=(x, y, 0))
    done("steam/gardens")


# ---------------------------------------------------------------- Modern times and after


def block(x, y, w, d, h, glass, turn=0, z=0.0, cap=None):
    """A flat-roofed building hung with glass."""
    with group() as g:
        box((w, d, h + 0.3), (0, 0, h / 2 - 0.15), glass, bevel=0)
        box((w + 0.16, d + 0.16, 0.16), (0, 0, h), cap or white(), bevel=0)
        parapet(w + 0.16, d + 0.16, h + 0.08, cap or white(), high=0.14, thick=0.08)
    moved(g.parts, (x, y, z), turn)


def solar(x, y, z, w, d, turn=0):
    cells = M.surface("collector", "#16263f", 0.2, 0.5, pattern="windows", scale=2, second="#5d7fa8", vary=0.1)
    with group() as g:
        box((w, d, 0.06), (0, 0, 0.22), cells, turn=(18, 0, 0), bevel=0)
    moved(g.parts, (x, y, z), turn)


def cool():
    return glazed("campus glass", "#2b5a70", "#dfe6e6", 0.26, 0.36, 0.03, "#7fb4c4", 0.2, 0.35)


def campus_new():
    glass, shell = cool(), white()
    floor(6.8, 6.4, (0, 0), paving("#c9c6bd", 1.4), z=0.09)
    for pts in ([(-2.9, -3.6), (-0.6, -2.4), (-0.6, 1.0), (-2.9, 1.0)], [(2.9, -3.6), (2.9, 1.0), (0.6, 1.0), (0.6, -2.4)]):
        slab(pts, 0.16, lawn())
    # A library like a stack of shifted books, laboratories, and a tower with a dish.
    for i, (dx, w, m) in enumerate(((0, 4.4, glass), (0.45, 4.8, shell), (-0.35, 4.4, glass), (0.3, 4.0, M.main_paint()), (0, 3.6, glass))):
        box((w, 2.3, 0.68), (-0.9 + dx, 3.9, 0.2 + i * 0.68), m, bevel=0)
    box((3.8, 2.5, 0.12), (-0.9, 3.9, 3.32), shell, bevel=0)
    solar(-1.7, 3.9, 3.35, 1.5, 1.4)
    solar(0.1, 3.9, 3.35, 1.5, 1.4)
    block(4.0, 3.6, 1.9, 1.9, 5.2, glass)
    lathe([(0.12, 5.3), (0.1, 5.8), (0, 5.8)], M.steel(), sides=6, at=(4.0, 3.6, 0))
    lathe([(0, 0), (0.45, 0.12), (0.75, 0.38), (0.7, 0.4), (0.4, 0.2), (0, 0.1)], shell, sides=12, at=(4.0, 3.55, 5.8), axis=(-0.5, -0.6, 0.6))
    block(-5.0, 0.2, 1.8, 4.4, 1.7, glass)
    for y in (-1.2, 0.2, 1.6):
        solar(-5.0, y, 1.75, 1.3, 0.9)
    # A round lecture hall, and an observatory.
    lathe([(1.6, -0.3), (1.75, 1.2), (1.9, 1.3), (1.9, 1.46), (0, 1.7)], shell, sides=16, at=(4.4, -0.9, 0))
    lathe([(1.66, 0.15), (1.78, 0.95)], glass, sides=16, at=(4.41, -0.93, 0))
    lathe([(1.93, 1.24), (1.98, 1.24), (1.98, 1.42), (1.93, 1.42)], M.main_paint(), sides=16, at=(4.4, -0.9, 0))
    lathe([(0.95, -0.3), (0.95, 1.1), (1.05, 1.1), (1.05, 1.24), (0, 1.24)], shell, sides=12, at=(-4.3, -4.0, 0))
    dome(-4.3, -4.0, 1.2, 0.98, M.steel("#c3ccd2"), 0.95, 12)
    box((0.3, 1.0, 0.75), (-4.3, -4.5, 1.75), dark("#1d2a33"), turn=(38, 0, 0), bevel=0)
    # An open sculpture of rings.
    for k in range(3):
        a = k * math.pi / 3
        pts = [(math.cos(t) * 0.62 * math.cos(a), -4.6 + math.cos(t) * 0.62 * math.sin(a), 1.1 + math.sin(t) * 0.62) for t in [j * math.tau / 10 for j in range(11)]]
        tube(pts, 0.05, M.steel("#c3ccd2"), sides=4, caps=False)
    lathe([(0.35, 0), (0.3, 0.4), (0.06, 0.45), (0.06, 1.1), (0, 1.1)], shell, sides=8, at=(0, -4.6, 0))
    ball(0.2, (0, -4.6, 1.1), M.gold(), detail=1)
    for i, (x, y) in enumerate(((-2.3, 0.4), (2.3, 0.4), (-2.3, -2.6), (2.3, -2.6), (2.6, -5.0))):
        tree(x, y, 1.4, 0.58, "#5b9040", i)
    done("new/campus")


def port_new():
    deck, edge = concrete("#aaa89f"), concrete("#83837d")
    pier(0, 3.6, 12.4, 4.6, edge, deck)
    pier(-4.9, -1.4, 2.4, 5.4, edge, deck)
    yellow = M.surface("crane yellow", "#d9a32e", 0.5, 0.2, scale=4, vary=0.15, bump=0.1)
    # Boxes stacked in rows.
    colours = [M.main_paint(), M.trim_paint(), *(M.surface(f"box {c}", c, 0.6, pattern="planks", scale=5, vary=0.15, bump=0.4) for c in ("#a8452f", "#2f6a86", "#c98a2e", "#5c7f4a"))]
    for i in range(5):
        for j in range(2):
            for k in range(1 + (i * 2 + j * 3) % 3):
                box((1.5, 0.62, 0.6), (-4.6 + i * 1.72, 4.5 + j * 0.78, 0.84 + k * 0.61), colours[(i * 3 + j * 2 + k * 5) % 6], bevel=0)
    # Two great cranes over the ship.
    for x in (-1.6, 2.6):
        for y in (1.7, 3.2):
            for s in (-0.55, 0.55):
                tube([(x + s, y, 0.45), (x + s * 0.8, y, 3.6)], 0.09, yellow, sides=4)
            box((1.3, 0.12, 0.14), (x, y, 1.6), yellow, bevel=0)
        box((0.95, 1.9, 0.24), (x, 2.45, 3.6), yellow, bevel=0)
        box((0.32, 6.6, 0.26), (x, 0.6, 3.95), yellow, bevel=0)
        box((0.7, 0.8, 0.55), (x, 2.8, 4.25), M.main_paint(), bevel=0)
        tube([(x, 2.2, 4.0), (x, 1.9, 5.3)], 0.08, yellow, sides=4)
        for y in (-2.5, -0.4, 3.7):
            tube([(x, 1.9, 5.3), (x, y, 4.05)], 0.03, M.steel(), sides=3)
        box((0.42, 0.5, 0.3), (x, -0.6, 3.72), white(), bevel=0)
        for dx in (-0.12, 0.12):
            tube([(x + dx, -0.6, 3.6), (x + dx, -0.6, 2.2)], 0.02, M.iron(), sides=3)
        box((1.3, 0.6, 0.55), (x, -0.6, 1.95), colours[2 if x < 0 else 3], bevel=0)
    # A container ship beneath them.
    with group() as ship:
        hull = [(-3.6, 0.1, -0.35), (-2.7, 0.72, -0.35), (2.9, 0.78, -0.35), (3.3, 0.6, -0.35)]
        verts = [(x, s * w, z) for z, grow in ((-0.4, 0.86), (0.95, 1.0)) for s in (-1, 1) for x, w, _ in [(x * (0.95 if z < 0 else 1), w * grow, 0) for x, w, _ in hull]]
        n = 4
        custom(verts, [*[(i, i + 1, i + 1 + 2 * n, i + 2 * n) for i in range(3)], *[(i + n, i + 3 * n, i + 1 + 3 * n, i + 1 + n) for i in range(3)], (3, 7, 15, 11), (0, 8, 12, 4), (8, 9, 10, 11, 15, 14, 13, 12), (0, 4, 5, 6, 7, 3, 2, 1)], M.surface("hull", "#2b4a63", 0.5, scale=3, vary=0.15, bump=0.05))
        for i in range(4):
            for j in (-0.36, 0.36):
                for k in range(1 + (i + (j > 0)) % 2):
                    box((1.02, 0.66, 0.42), (-2.0 + i * 1.08, j, 1.17 + k * 0.43), colours[(i * 2 + k + (j > 0) * 3) % 6], bevel=0)
        box((0.6, 1.3, 1.5), (2.6, 0, 1.65), white(), bevel=0)
        box((0.62, 1.2, 0.22), (2.55, 0, 2.05), dark("#24465a"), bevel=0)
        lathe([(0.2, 2.4), (0.18, 2.9), (0, 2.9)], M.main_paint(), sides=7, at=(2.75, 0, 0))
    moved(ship.parts, (0.7, -0.65, 0), 0, 0.95)
    # The harbour office, with a tower that watches the ships.
    lathe([(0.35, 0.4), (0.28, 3.4), (0.8, 3.7), (0.85, 4.2), (0.55, 4.35), (0, 4.4)], white(), sides=10, at=(-4.9, -2.7, 0))
    lathe([(0.8, 3.72), (0.87, 4.16)], dark("#24465a"), sides=10, at=(-4.9, -2.72, 0))
    box((1.6, 1.4, 0.9), (-4.9, -1.1, 0.9), cool(), bevel=0)
    box((1.75, 1.55, 0.12), (-4.9, -1.1, 1.38), white(), bevel=0)
    block(4.9, 4.7, 1.9, 1.7, 1.3, M.surface("shed wall", "#c4c9c6", 0.6, pattern="planks", scale=4, vary=0.1, bump=0.3), z=0.45)
    done("new/port")


def sanctuary_new():
    shell, warm = white(), M.wood("#b98a57")
    floor(6.6, 6.4, (0, 0), paving("#d5d0c4", 1.3), z=0.09)
    # Tall white ribs that lean together over a hall of coloured light.
    light = glazed("coloured light", "#c98a3e", "#8a6a46", 0.3, 0.5, 0.03, "#5f8fb0", 0.25, 0.15)
    base = 3.0
    lathe([(2.45, -0.3), (2.45, 0.5), (2.6, 0.5), (2.6, 0.62), (0, 0.62)], shell, sides=16, at=(0, base, 0))
    lathe([(2.0, 0.6), (1.72, 1.8), (1.05, 3.2), (0.6, 4.2), (0.85, 5.0)], light, sides=12, at=(0, base, 0))
    lathe([(0.8, 4.96), (0, 4.9)], shell, sides=12, at=(0, base, 0))
    for k in range(12):
        a = (k + 0.5) / 12 * math.tau
        c, s = math.cos(a), math.sin(a)
        tube([(c * r, base + s * r, z) for r, z in ((2.35, 0.5), (2.0, 1.8), (1.2, 3.2), (0.72, 4.2), (1.15, 5.7))], [0.17, 0.15, 0.12, 0.1, 0.04], shell, sides=4)
    pane(0, base - 2.45, 0.75, 1.2, 1.7, shell)
    pane(0, base - 2.45, 0.7, 0.85, 1.4, warm, deep=0.1)
    # A still pool on the way in, with quiet gardens and banners at its sides.
    slab([(-1.1, -5.4), (1.1, -5.4), (1.1, -0.6), (-1.1, -0.6)], 0.19, concrete("#c4c0b4"))
    slab([(-0.95, -5.25), (0.95, -5.25), (0.95, -0.75), (-0.95, -0.75)], 0.22, water("#4b97a8"))
    for y in (-1.5, -2.6, -3.7, -4.7):
        box((0.62, 0.5, 0.1), (0, y, 0.25), shell, bevel=0)
    for s in (-1, 1):
        slab([(s * 1.9, -4.6), (s * 5.2, -3.4), (s * 5.4, 0.4), (s * 1.9, -0.4)][::s], 0.17, lawn())
        for i, (x, y) in enumerate(((2.5, -3.8), (2.5, -1.3), (4.6, -2.6), (4.6, -0.4))):
            tree(s * x, y, 1.35, 0.55, ("#6f9a48", "#c58a9a")[(i + (s > 0)) % 2], i)
        house(s * 4.6, 2.6, s * -35, 2.4, 1.3, 1.3, 0.7, shell, warm, 3)
        tube([(s * 1.55, -5.3, -0.2), (s * 1.55, -5.3, 3.1)], 0.05, M.steel(), sides=5)
        plate([(0, 0), (s * 0.55, 0), (s * 0.55, -1.9), (0, -1.9)][::s], 0.05, M.main_cloth(), at=(s * 1.55, -5.3, 3.0), bevel=0)
    done("new/sanctuary")


def garrison_new():
    grey, olive = concrete("#a5a69c"), M.surface("army green", "#6d7452", 0.75, scale=3, vary=0.2, bump=0.15)
    floor(6.9, 6.5, (0, 0), concrete("#9b978a"), z=0.08)
    # Two round-roofed hangars.
    for x in (-3.4, 0.0):
        box((3.0, 3.0, 0.6), (x, 3.7, 0.0), grey, bevel=0)
        vault(3.0, 3.0, 0.7, 1.55, olive, (x, 3.7), "y", 9, 0.8)
        for y in (2.2, 3.7, 5.2):
            tube([(x + math.cos(math.pi * k / 8) * 1.52, y, 0.7 + math.sin(math.pi * k / 8) * 1.57) for k in range(9)], 0.07, grey, sides=4)
        pane(x, 2.2, 0.75, 2.0, 1.5, dark("#2d3230"))
        box((1.9, 0.08, 0.28), (x, 2.1, 1.65), M.main_paint(), bevel=0)
    # A headquarters block with a radar on its roof.
    block(3.9, 3.4, 2.6, 2.4, 2.1, glazed("office slits", "#25343a", "#a5a69c", 0.4, 0.7, 0.13), cap=grey)
    lathe([(0.14, 2.2), (0.12, 2.9), (0, 2.9)], M.steel(), sides=6, at=(3.9, 3.4, 0))
    lathe([(0, 0), (0.5, 0.1), (0.85, 0.36), (0.8, 0.4), (0.45, 0.2), (0, 0.12)], white(), sides=12, at=(3.9, 3.3, 3.0), axis=(-0.3, -0.75, 0.55))
    # A landing pad.
    lathe([(2.0, 0), (2.0, 0.17), (0, 0.18)], M.surface("asphalt", "#55585a", 0.92, scale=4, vary=0.2, bump=0.15, wear=0), sides=18, at=(-3.3, -2.0, 0))
    lathe([(1.62, 0.19), (1.78, 0.19), (1.78, 0.21), (1.62, 0.21), (1.62, 0.19)], M.trim_paint(), sides=18, at=(-3.3, -2.0, 0))
    for dx, dy, w, d in ((-0.45, 0, 0.18, 1.3), (0.45, 0, 0.18, 1.3), (0, 0, 0.9, 0.18)):
        box((w, d, 0.05), (-3.3 + dx, -2.0 + dy, 0.2), M.trim_paint(), bevel=0)
    # Watch towers and a fence.
    for x, y in ((5.5, -4.0), (-5.6, 1.2)):
        for dx in (-0.4, 0.4):
            for dy in (-0.4, 0.4):
                tube([(x + dx * 1.2, y + dy * 1.2, -0.3), (x + dx, y + dy, 2.7)], 0.06, M.steel("#7d8488"), sides=4)
        box((1.15, 1.15, 0.85), (x, y, 3.0), dark("#2a3c44"), bevel=0)
        box((1.2, 1.2, 0.34), (x, y, 2.75), olive, bevel=0)
        hip(1.2, 1.2, 3.42, 0.35, grey, (x, y))
    steel = M.steel("#8b9296")
    line = [(5.9, 1.4), (6.0, -2.8), (3.8, -5.3), (1.2, -5.8)]
    other = [(-1.2, -5.8), (-4.2, -5.2), (-6.0, -2.8), (-6.2, 0.4)]
    for pts in (line, other):
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            for z in (0.5, 1.0):
                tube([(ax, ay, z), (bx, by, z)], 0.03, steel, sides=3, caps=False)
            for t in (0, 0.5):
                box((0.1, 0.1, 1.5), (ax + (bx - ax) * t, ay + (by - ay) * t, 0.45), steel, bevel=0)
    box((2.4, 0.12, 0.12), (0, -5.8, 0.9), M.main_paint(), bevel=0)
    box((0.8, 0.9, 1.4), (1.7, -5.3, 0.6), white(), bevel=0)
    # Two trucks.
    for x, y, t in ((1.2, 0.2, 10), (3.4, -0.8, 6)):
        with group() as truck:
            box((0.85, 1.35, 0.8), (0, 0.45, 0.95), olive, bevel=0.05)
            box((0.8, 0.7, 0.65), (0, -0.65, 0.75), olive, bevel=0.04)
            box((0.66, 0.06, 0.26), (0, -1.0, 0.92), dark("#24343c"), bevel=0)
            for wx in (-0.42, 0.42):
                for wy in (-0.65, 0.3, 0.85):
                    lathe([(0, -0.08), (0.25, -0.08), (0.25, 0.08), (0, 0.08)], M.surface("tyre", "#26272a", 0.9, pattern="plain", wear=0), sides=8, at=(wx, wy, 0.3), axis=(1, 0, 0))
        moved(truck.parts, (x, y, 0), t)
    flag(1.6, -3.4, 4.4, 1.6)
    done("new/garrison")


def market_new():
    glass, shell = glazed("tower glass", "#27506e", "#a9bcc6", 0.2, 0.27, 0.02, "#6fa3c0", 0.16, 0.45), white()
    shop = glazed("shop windows", "#e2c078", "#4a4640", 0.5, 0.75, 0.04, "#8fb6c4", 0.3, 0.1)
    floor(6.8, 6.4, (0, 0), paving("#c4bfb4", 1.3), z=0.09)
    # An exchange tower and a long arcade under a wavy roof.
    block(3.7, 3.6, 2.2, 2.2, 1.5, shop)
    block(3.7, 3.7, 1.7, 1.7, 6.0, glass)
    box((1.72, 0.08, 1.1), (3.7, 2.82, 5.2), M.main_paint(), bevel=0)
    tube([(3.7, 3.7, 6.0), (3.7, 3.7, 7.4)], [0.06, 0.015], M.steel(), sides=5)
    box((6.2, 2.4, 1.8), (-1.9, 3.8, 0.7), shop, bevel=0)
    n = 13
    top = [(-5.3 + i * 0.56, 1.95 + 0.38 * math.sin(i * 1.05)) for i in range(n)]
    verts = [(x, y, z + u) for u in (0, 0.14) for y in (2.0, 5.2) for x, z in top]
    custom(verts, [f for i in range(n - 1) for f in ((i, i + 1, i + 1 + 2 * n, i + 2 * n), (i + n, i + 3 * n, i + 1 + 3 * n, i + 1 + n), (i + 2 * n, i + 1 + 2 * n, i + 1 + 3 * n, i + 3 * n), (i, i + n, i + 1 + n, i + 1))] + [(0, 2 * n, 3 * n, n), (n - 1, 2 * n - 1, 4 * n - 1, 3 * n - 1)], M.main_paint())
    for x in (-4.6, -2.8, -1.0, 0.8):
        tube([(x, 2.2, -0.2), (x, 2.2, 1.9)], 0.07, shell, sides=5)
    # Shops at the sides, with signs that glow.
    block(-5.2, -1.2, 1.6, 3.4, 1.9, shop)
    block(5.2, -1.0, 1.6, 3.4, 2.4, shop)
    for x, y, h, c in ((-4.3, -2.2, 1.5, "#d8493a"), (-4.3, -0.4, 1.5, "#2f8fa8"), (4.3, -2.0, 1.9, "#e0a52e"), (4.3, -0.2, 1.9, "#8a4a9a")):
        box((0.1, 0.9, 0.42), (x, y, h), M.surface(f"sign {c}", c, 0.4, pattern="plain", vary=0.05, wear=0), bevel=0)
    # Round parasols, and a big screen on legs.
    for x, y, c in ((-2.4, -1.0, 0), (-1.9, -3.6, 1), (2.2, -1.2, 1), (2.6, -3.9, 0), (0.2, -4.9, 0)):
        tube([(x, y, -0.1), (x, y, 1.35)], 0.04, M.steel(), sides=4)
        lathe([(0.85, 1.18), (0.45, 1.42), (0, 1.55), ], M.trim_cloth() if c else M.main_cloth(), sides=8, at=(x, y, 0), smooth=False)
        lathe([(0, 1.45), (0.85, 1.16)], M.linen("#d8cfb8"), sides=8, at=(x, y, 0), smooth=False)
        lathe([(0.32, 0.5), (0.32, 0.56), (0, 0.56)], shell, sides=8, at=(x, y, 0))
    box((2.0, 0.16, 1.2), (-4.0, -4.6, 2.0), dark("#1e2428"), turn=(0, 0, -35), bevel=0)
    box((1.85, 0.05, 1.05), (-4.05, -4.67, 2.0), M.surface("screen", "#3fa6c4", 0.3, pattern="hammered", scale=2, vary=0.8, bump=0, wear=0), turn=(0, 0, -35), bevel=0)
    tube([(-4.0, -4.6, -0.2), (-4.0, -4.6, 1.5)], 0.12, M.steel(), sides=5)
    for i, (x, y) in enumerate(((3.3, -5.0), (-1.2, 1.0), (1.8, 1.0))):
        tree(x, y, 1.4, 0.5, "#5b9040", i)
    done("new/market")


def industry_new():
    shell, steel = white(), M.steel("#b5bec4")
    cladding = M.surface("cladding", "#cfd5d5", 0.55, 0.15, pattern="planks", scale=4, vary=0.08, bump=0.3)
    floor(6.8, 6.4, (0, 0), concrete("#aaa89e"), z=0.08)
    # A long hall with sun-catching roofs, open so that the robots can be seen.
    box((6.6, 3.0, 2.3), (-1.4, 3.6, 0.85), cladding, bevel=0)
    box((6.8, 3.2, 0.34), (-1.4, 3.6, 1.95), M.main_paint(), bevel=0)
    for x in (-3.8, -2.2, -0.6, 1.0):
        solar(x, 3.6, 2.12, 1.35, 2.3)
    pane(-1.4, 2.1, 0.85, 4.8, 1.4, glazed("hall glass", "#2b4653", "#b5bec4", 0.6, 0.7, 0.03, "#89b5c0"))
    # Tanks and pipes.
    for x, y, r, h in ((3.4, 4.4, 0.85, 3.2), (5.0, 3.2, 0.75, 2.6), (3.3, 2.4, 0.62, 2.0)):
        lathe([(r, -0.3), (r, h), (r * 0.7, h + 0.3), (0, h + 0.42)], shell, sides=12, at=(x, y, 0))
        lathe([(r * 1.01, h - 0.55), (r * 1.05, h - 0.55), (r * 1.05, h - 0.2), (r * 1.01, h - 0.2)], M.main_paint(), sides=12, at=(x, y, 0))
    tube([(1.8, 4.4, 1.6), (3.4, 4.4, 1.6)], 0.1, steel, sides=6)
    tube([(3.4, 4.4, 3.5), (3.4, 4.4, 3.9), (5.0, 3.2, 3.9), (5.0, 3.2, 2.9)], 0.1, steel, sides=6)
    tube([(5.0, 3.2, 0.7), (3.3, 2.4, 0.7)], 0.1, steel, sides=6)
    # A cooling tower with a waist.
    rows = [(1.45, -0.3), (1.2, 0.9), (1.0, 2.1), (1.02, 2.9), (1.14, 3.5)]
    lathe([*rows, (1.02, 3.5), (0.9, 2.7), (0, 2.6)], concrete("#d3d1c8"), sides=16, at=(4.5, -0.9, 0))
    # Two robot arms at work beside a belt.
    orange = M.surface("robot", "#e07b26", 0.45, 0.1, scale=4, vary=0.1, bump=0.05)
    box((6.2, 0.7, 0.4), (-2.0, -1.0, 0.35), M.iron("#3c4247"), bevel=0)
    for i, x in enumerate(spread(5, 5.2)):
        box((0.6, 0.48, 0.42), (-2.0 + x, -1.0, 0.76), M.trim_paint() if i % 2 else M.surface("crate", "#c79a63", 0.8, scale=4, vary=0.2), bevel=0.02)
    for x, s in ((-3.3, 1), (-0.6, -1)):
        lathe([(0.42, 0), (0.4, 0.3), (0.26, 0.4), (0.26, 0.6), (0, 0.6)], M.iron("#3c4247"), sides=9, at=(x, 0.4, 0))
        tube([(x, 0.4, 0.55), (x - s * 0.3, 0.7, 1.75)], [0.22, 0.17], orange, sides=6)
        tube([(x - s * 0.3, 0.7, 1.75), (x + s * 0.25, -0.7, 2.0)], [0.17, 0.11], orange, sides=6)
        tube([(x + s * 0.25, -0.7, 2.0), (x + s * 0.3, -0.95, 1.2)], [0.1, 0.07], M.iron("#3c4247"), sides=5)
        ball(0.21, (x - s * 0.3, 0.7, 1.75), M.iron("#3c4247"), detail=1)
    # A windmill for power, and a lorry.
    at = (-5.4, -3.3)
    tube([(*at, -0.3), (*at, 4.9)], [0.16, 0.08], shell, sides=7)
    box((0.26, 0.6, 0.26), (*at, 4.95), shell, bevel=0.03)
    for k in range(3):
        a = math.radians(90 + k * 120)
        c, q = math.cos(a), math.sin(a)
        plate([(-0.02, 0), (0.17, 0.35), (0.03, 2.0), (-0.05, 2.0), (-0.09, 0.3)], 0.05, shell, at=(at[0], at[1] - 0.36, 4.95), across=(q, 0, -c), up=(c, 0, q), bevel=0)
    with group() as lorry:
        box((2.3, 0.85, 0.95), (0.3, 0, 0.95), M.main_paint(), bevel=0)
        box((0.7, 0.8, 0.9), (-1.3, 0, 0.85), shell, bevel=0.05)
        box((0.06, 0.66, 0.34), (-1.66, 0, 1.05), dark("#24343c"), bevel=0)
        for x in (-1.3, 0.3, 1.1):
            for y in (-0.4, 0.4):
                lathe([(0, -0.08), (0.26, -0.08), (0.26, 0.08), (0, 0.08)], M.surface("tyre", "#26272a", 0.9, pattern="plain", wear=0), sides=8, at=(x, y, 0.32), axis=(0, 1, 0))
    moved(lorry.parts, (1.2, -4.2, 0), 8)
    done("new/industry")


def arts_new():
    shell, warm = white(), M.wood("#a9743f")
    glass = glazed("hall glass blue", "#234a60", "#c9d4d6", 0.35, 0.5, 0.025, "#6fa3b8")
    floor(6.8, 6.4, (0, 0), paving("#cdc8bb", 1.3), z=0.09)
    # A concert hall of curved white sheets, one over the other.
    box((8.2, 3.4, 0.6), (0, 3.2, 0.1), concrete("#c9b99a"), bevel=0)
    box((6.6, 2.4, 1.7), (0, 3.3, 1.1), glass, bevel=0)
    for cx, cy, wide, high, lean in ((-2.4, 3.5, 1.9, 2.9, -0.5), (0.0, 3.2, 2.5, 4.4, 0.0), (2.5, 3.5, 1.9, 3.3, 0.6)):
        rows, cols = 6, 7
        grid = []
        for off in (0.0, 0.16):
            for i in range(rows + 1):
                t = i / rows
                for j in range(cols + 1):
                    a = math.radians(200 + 140 * j / cols)
                    r = wide * (1 - t**1.8) + 0.05 - off * (1 - t)
                    grid.append((cx + math.cos(a) * r + lean * t * 1.3, cy + 1.2 - (1 - t) * 0.4 + math.sin(a) * r * 0.85 - t * 1.6 + 0.5 + off, 0.4 + high * math.sin(t * math.pi / 2)))
        c1 = cols + 1
        o = (rows + 1) * c1
        faces = [(i * c1 + j, i * c1 + j + 1, (i + 1) * c1 + j + 1, (i + 1) * c1 + j) for i in range(rows) for j in range(cols)]
        back = [(o + a, o + d, o + c, o + b) for a, b, c, d in faces]
        rim = [k for k in range(cols + 1)] + [i * c1 + cols for i in range(1, rows + 1)] + [rows * c1 + j for j in range(cols - 1, -1, -1)] + [i * c1 for i in range(rows - 1, 0, -1)]
        edge = [(rim[k], o + rim[k], o + rim[(k + 1) % len(rim)], rim[(k + 1) % len(rim)]) for k in range(len(rim))]
        custom(grid, faces + back + edge, M.main_paint() if cx > 1 else shell, smooth=True)
    # A museum: tilted cubes. And an open stage.
    for x, y, z, s, t, m in ((-4.8, -0.9, 0.7, 2.0, 12, concrete("#c96a4a")), (-4.6, -0.9, 2.2, 1.6, 34, glass), (-4.8, -0.8, 3.45, 1.15, 5, M.trim_paint())):
        box((s, s, s * 0.85), (x, y, z), m, turn=(0, 0, t), bevel=0)
    vault(3.4, 1.9, 0.5, 1.7, warm, (4.5, -1.2), "x", 8, 0.7)
    box((3.0, 0.9, 0.5), (4.5, -2.5, 0.15), warm, bevel=0)
    pane(4.5, -2.15, 1.05, 2.6, 1.0, dark("#2a2226"))
    # Sculptures and light poles.
    at = (0, -4.4)
    pts = [(at[0] + math.cos(t) * (0.9 - t * 0.07), at[1] + math.sin(t) * (0.6 - t * 0.04), 0.3 + t * 0.27) for t in [k * 0.6 for k in range(14)]]
    tube(pts, [0.2 - k * 0.011 for k in range(14)], M.main_paint(), sides=6)
    lathe([(1.1, 0), (1.05, 0.3), (0, 0.32)], shell, sides=12, at=(*at, 0))
    for x, y, c in ((-2.8, -3.9, "#e0a52e"), (2.9, -4.6, "#2f8fa8")):
        ball((0.55, 0.55, 0.5), (x, y, 0.75), M.surface(f"glossy {c}", c, 0.2, 0.2, pattern="plain", vary=0.05, wear=0), detail=2)
        lathe([(0.32, 0), (0.25, 0.35), (0, 0.35)], shell, sides=8, at=(x, y, 0))
    for i, (x, y) in enumerate(((-2.2, -1.0), (1.9, -1.2), (5.4, -4.0))):
        tree(x, y, 1.4, 0.55, "#5b9040", i)
    done("new/arts")


def gardens_new():
    shell = white()
    glass = glazed("biome", "#5fa8a0", "#f0f4f0", 0.42, 0.42, 0.035, "#a6dccb", 0.18, 0.2)
    floor(6.9, 6.5, (0, 0), lawn(), z=0.08)
    path = paving("#d6d0c0", 1.3)
    ring = [(math.cos(math.tau * k / 16), math.sin(math.tau * k / 16)) for k in range(16)]
    slab([(x * 2.2, -1.0 + y * 2.0) for x, y in ring], 0.15, path)
    slab([(-0.55, -6.1), (0.55, -6.1), (0.55, 2.0), (-0.55, 2.0)], 0.14, path)
    slab([(x * 1.45, -1.0 + y * 1.3) for x, y in ring], 0.18, water("#4b9fae"))
    # Two glass domes joined together.
    for x, y, r in ((-1.7, 3.7, 2.25), (1.9, 4.1, 1.65)):
        lathe([(r * 1.04, -0.2), (r * 1.04, 0.25), (r * 0.98, 0.3)], shell, sides=14, at=(x, y, 0))
        o = dome(x, y, 0.25, r, glass, 1.0, 14)
        lathe([(r * 0.25, 0.25 + r * 0.955), (r * 0.28, 0.25 + r * 0.975), (0, 0.25 + r * 1.05)], shell, sides=8, at=(x, y, 0))
    pane(-0.2, 1.78, 0.75, 0.9, 1.3, M.main_paint(), deep=0.4)
    # Tall steel trees, covered in plants, with light-catching crowns.
    for x, y, h in ((-4.6, -0.4, 4.0), (4.6, 0.3, 4.6), (4.0, -3.6, 3.4)):
        lathe([(0.55, -0.3), (0.32, 0.8), (0.26, h * 0.7), (0.5, h * 0.9)], M.leaves("#4f8a45"), sides=8, at=(x, y, 0))
        lathe([(0.3, h * 0.72), (0.55, h * 0.86), (1.35, h), (1.4, h + 0.1), (1.1, h + 0.06), (0.4, h * 0.92), (0, h * 0.9)], M.main_paint(), sides=10, at=(x, y, 0))
        lathe([(0, h * 0.94), (0.95, h + 0.09), (1.0, h + 0.13), (0, h + 0.02)], M.leaves("#6aa24c"), sides=10, at=(x, y, 0))
    # Terraces of vegetables, flowers and trees.
    greens = [M.surface(f"crop {c}", c, 0.95, pattern="hammered", scale=8, vary=0.6, bump=0.8, wear=0) for c in ("#7fa83f", "#c95a7a", "#e0b84a", "#8a5ab0")]
    for i in range(4):
        box((2.5, 0.5, 0.36 + i * 0.22), (-3.9, -4.7 + i * 0.6, 0.1 + i * 0.11), shell, bevel=0)
        box((2.3, 0.36, 0.1), (-3.9, -4.7 + i * 0.6, 0.3 + i * 0.22), greens[i], bevel=0)
    for i, (x, y) in enumerate(((2.7, -5.2), (1.7, -3.7), (-5.4, 1.9), (5.3, 2.6), (2.7, 1.4), (-1.6, -4.3), (5.6, -1.6))):
        tree(x, y, 1.35, 0.62, ("#5b9040", "#7da84a")[i % 2], i)
    done("new/gardens")


KINDS = ("campus", "port", "sanctuary", "garrison", "market", "industry", "arts", "gardens")
ALL = {f"districts/{age}/{kind}": globals()[f"{kind}_{age}"] for age in ("old", "steam", "new") for kind in KINDS}
