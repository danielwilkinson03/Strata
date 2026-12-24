"""South Asian cities, for the Maurya and the Khmer. In tile units: a house is about 2.4 wide.

Worked from these descriptions, not from any drawing or model:
- Round-topped timber halls with horseshoe gables: https://en.wikipedia.org/wiki/Gavaksha
- Railings and balconies on town houses: https://en.wikipedia.org/wiki/Mauryan_art
- Khmer houses on posts: https://en.wikipedia.org/wiki/Rural_Khmer_house
- The curved temple tower and its ribbed crown: https://en.wikipedia.org/wiki/Shikhara
"""
import math

import materials as M
from city_mediterranean import gable
from city_parts import banner, dark, gable_wall, hip, pane, parapet, stairs
from kit import box, custom, group, lathe, loft, moved, plate, save, tube

TEAK, DEEP = "#6a3f22", "#4a2b18"
SAND, ROSE = "#d9a468", "#bf7448"


def horseshoe(w, h, n=10):
    """The outline of a round-topped roof: a little wider above its foot, with a small point at the top."""
    out = []
    for i in range(n + 1):
        t = math.pi * i / n
        x = math.cos(t) * w / 2 * (1 + 0.1 * math.sin(2 * min(t, math.pi - t)))
        out.append((x, math.sin(t) ** 0.85 * h * (1.12 if i == n / 2 else 1)))
    return out


def vault(w, h, y0, y1, z, mat, thick=0.13, x=0.0):
    """A round-topped roof along y, open at both ends."""
    outer = horseshoe(w, h)
    inner = horseshoe(w - 2 * thick, h - thick)
    n = len(outer)
    verts = [(x + a, y, z + b) for y in (y0, y1) for ring in (outer, inner) for a, b in ring]
    faces = []
    for i in range(n - 1):
        j = i + 1
        faces += [(i, j, 2 * n + j, 2 * n + i), (i, n + i, n + j, j), (2 * n + i, 2 * n + j, 3 * n + j, 3 * n + i), (n + i, 3 * n + i, 3 * n + j, n + j)]
    for i in (0, n - 1):
        faces.append((i, 2 * n + i, 3 * n + i, n + i))
    return custom(verts, faces, mat)


def house_a():
    """A town hall-house with a round thatched roof and a horseshoe gable."""
    ochre, teak = M.plaster("#dda45a"), M.wood(TEAK)
    box((2.3, 2.3, 0.55), (0, 0, -0.03), M.bricks("#a5573b"), bevel=0)
    box((1.9, 1.9, 1.15), (0, 0.05, 0.8), ochre, bevel=0)
    box((2.06, 2.0, 0.1), (0, 0.05, 1.36), teak, bevel=0)
    vault(2.3, 1.25, -1.15, 1.2, 1.38, M.thatch("#c79a4e"))
    for y in (-0.93, 0.98):
        plate(horseshoe(2.02, 1.1), 0.08, M.plaster("#f0e2c4"), at=(0, y, 1.4), bevel=0)
    plate(horseshoe(1.1, 0.74, 8), 0.06, teak, at=(0, -0.99, 1.45), bevel=0)
    plate(horseshoe(0.8, 0.55, 6), 0.06, dark(), at=(0, -1.02, 1.47), bevel=0)
    for x in (-0.27, 0, 0.27):
        box((0.05, 0.05, 0.42), (x, -1.06, 1.66), teak, bevel=0)
    pane(0, -0.92, 0.72, 0.56, 0.95, dark(DEEP))
    for x in (-0.85, 0.85):
        box((0.13, 0.13, 1.1), (x, -1.0, 0.8), teak, bevel=0)
    for x in (-0.62, 0.62):
        pane(x, -0.92, 0.88, 0.26, 0.45, dark("#2f5a5c"))
    for s, f in ((-1, "-x"), (1, "x")):
        for y in (-0.4, 0.5):
            pane(s * 0.97, y, 0.9, 0.34, 0.45, dark("#2f5a5c"), f)
    box((0.95, 0.55, 0.04), (0, -1.22, 1.24), M.main_cloth(), turn=(16, 0, 0), bevel=0)
    lathe([(0, 0), (0.1, 0.12), (0.03, 0.2), (0, 0.42)], M.gold(), sides=6, at=(0, -1.0, 2.72))
    save("cities/south-asian/house-a", texture=256, limit=500, samples=48)


def house_b():
    """Two floors with a timber balcony all the way round."""
    lime, teak = M.plaster("#ecdcb8"), M.wood(TEAK)
    box((2.1, 1.9, 1.5), (0, 0, 0.45), M.plaster("#cf7f52"), bevel=0)
    box((2.5, 2.3, 0.1), (0, 0, 1.24), teak, bevel=0)
    parapet(2.5, 2.3, 1.42, teak, high=0.1, thick=0.09)
    for x in (-1.2, -0.6, 0, 0.6, 1.2):
        box((0.07, 0.07, 0.28), (x * 0.98, -1.105, 1.35), teak, bevel=0)
    for s in (-1, 1):
        for y in (-0.4, 0.35):
            box((0.07, 0.07, 0.28), (s * 1.205, y, 1.35), teak, bevel=0)
    box((1.75, 1.5, 1.05), (0, 0.05, 1.8), lime, bevel=0)
    hip(1.75, 1.5, 2.3, 0.72, M.roof_tiles("#a4492c"), (0, 0.05), 0.3, 0.5)
    for x in (-0.25, 0.25):
        lathe([(0.09, 0), (0.09, 0.08), (0.03, 0.12), (0, 0.32)], M.gold(), sides=5, at=(x, 0.05, 2.98))
    pane(-0.5, -0.97, 0.45, 0.46, 0.95, dark(DEEP))
    pane(0.45, -0.97, 0.62, 0.6, 0.42, dark("#2f5a5c"))
    for x in (-0.5, 0, 0.5):
        pane(x, -0.72, 1.82, 0.3, 0.72, dark("#2f5a5c"))
    for s, f in ((-1, "-x"), (1, "x")):
        pane(s * 0.9, 0.05, 1.85, 0.5, 0.5, dark("#2f5a5c"), f)
        pane(s * 1.07, 0.05, 0.62, 0.5, 0.42, dark(DEEP), f)
    box((0.62, 0.04, 0.62), (0.45, -1.2, 1.24), M.main_cloth(), bevel=0)
    box((0.65, 0.06, 0.1), (0.45, -1.2, 1.05), M.trim_cloth(), bevel=0)
    save("cities/south-asian/house-b", texture=256, limit=500, samples=48)


def house_c():
    """A Khmer house on posts, with a steep roof in two steps."""
    teak, tile = M.wood(TEAK), M.roof_tiles("#b8562f")
    for x in (-0.95, 0, 0.95):
        for y in (-0.75, 0.75):
            box((0.13, 0.13, 1.1), (x, y, 0.25), teak, bevel=0)
    box((2.4, 2.0, 0.12), (0, -0.05, 0.82), M.wood("#8a5c34"), bevel=0)
    box((2.0, 1.45, 0.95), (0, 0.12, 1.3), M.linen("#c9a25e"), bevel=0)
    for x in (-1.0, -0.34, 0.34, 1.0):
        box((0.08, 0.08, 0.95), (x, -0.62, 1.3), teak, bevel=0)
    gable_wall(1.9, 1.4, 1.75, 0.95, M.wood("#8a5c34"), (0, 0.12))
    gable(2.1, 1.5, 1.75, 1.05, (0, 0.12), 0.24, mat=tile)
    gable(1.35, 0.85, 2.3, 0.72, (0, 0.12), 0.1, mat=M.roof_tiles("#d07a3a"))
    # Ridge ends that curl up like a serpent's tail.
    for s in (-1, 1):
        tube([(s * 0.72, 0.12, 3.08), (s * 0.95, 0.12, 3.2), (s * 1.0, 0.12, 3.45)], [0.07, 0.05, 0.01], M.gold(), sides=5)
    pane(0, -0.62, 1.24, 0.5, 0.78, dark(DEEP))
    for x in (-0.67, 0.67):
        pane(x, -0.62, 1.38, 0.34, 0.4, dark())
    for s, f in ((-1, "-x"), (1, "x")):
        pane(s * 1.01, 0.12, 1.38, 0.5, 0.4, dark(), f)
    stairs(0.55, -1.5, -1.0, -0.3, 0.86, M.wood("#8a5c34"), 4)
    box((0.62, 0.04, 0.5), (-0.75, -1.07, 0.62), M.main_cloth(), bevel=0)
    for x, y, r in ((0.5, -0.2, 0.2), (0.85, 0.1, 0.16)):
        lathe([(r * 0.6, -0.1), (r, 0.18), (r * 0.5, 0.36), (r * 0.6, 0.42), (0, 0.42)], M.plaster("#a5573b"), sides=7, at=(x, y, 0))
    save("cities/south-asian/house-c", texture=256, limit=500, samples=48)


def temple_plan(a, b, c):
    """A square of half width a, with a panel of half width b standing out to c on every side."""
    out = []
    for k in range(4):
        q = k * math.pi / 2
        for x, y in ((a, -a), (a, -b), (c, -b), (c, b), (a, b)):
            out.append((x * math.cos(q) - y * math.sin(q), x * math.sin(q) + y * math.cos(q)))
    return out


def shikhara(at, z, half, high, tiers, mat, pale):
    """The curved tower over a shrine: bulging courses that close in towards a ribbed stone crown."""
    x0, y0 = at
    width = lambda t: half * (1 - 0.62 * t**2.1)
    rings = []
    for i in range(tiers):
        for t, k in ((i / tiers, 0.93), ((i + 0.35) / tiers, 1.04)):
            a = width(t) * k
            rings.append((z + high * t, temple_plan(a, a * 0.5, a * 1.16)))
    rings.append((z + high, temple_plan(width(1) * 0.8, width(1) * 0.4, width(1) * 0.9)))
    n = 20
    verts = [(x0 + x, y0 + y, zz) for zz, ring in rings for x, y in ring]
    faces = [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(len(rings) - 1) for i in range(n)]
    faces.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
    custom(verts, faces, mat)
    r, top = half * 0.5, z + high
    lathe([(r * 0.6, -0.05), (r * 0.6, 0.08), (r, 0.12), (r * 1.12, 0.24), (r, 0.36), (r * 0.4, 0.42), (0, 0.42)], pale, sides=10, at=(x0, y0, top))
    lathe([(0.1, 0), (0.2, 0.16), (0.07, 0.3), (0.12, 0.36), (0, 0.66)], M.gold(), sides=8, at=(x0, y0, top + 0.4))


def temple():
    """The chief temple: a pillared hall, and a curved tower over the shrine behind it."""
    sand, pale, rose = M.stone(SAND, 2.0), M.plaster("#ecd2a0"), M.stone(ROSE, 2.0)
    box((4.5, 4.9, 0.75), (0, 0, 0.075), rose, bevel=0)
    box((4.65, 5.05, 0.1), (0, 0, 0.45), pale, bevel=0)
    box((3.5, 4.0, 0.3), (0, 0.2, 0.62), sand, bevel=0)
    stairs(1.3, -2.95, -1.7, -0.3, 0.8, pale, 6)
    for s in (-1, 1):
        box((0.22, 0.95, 0.75), (s * 0.76, -2.45, 0.2), rose, bevel=0)
    base = 0.77
    # The shrine and its tower.
    back = (0, 0.95)
    plan = temple_plan(0.98, 0.5, 1.14)
    n = len(plan)
    rows = [(base, 1.1), (base + 0.2, 1.1), (base + 0.24, 1.0), (base + 1.1, 1.0), (base + 1.16, 1.1), (base + 1.3, 1.1)]
    verts = [(back[0] + x * k, back[1] + y * k, z) for z, k in rows for x, y in plan]
    custom(verts, [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(5) for i in range(n)] + [tuple(range(5 * n, 6 * n))], sand)
    shikhara(back, base + 1.3, 1.0, 3.0, 6, sand, pale)
    for f, x, y in (("x", 1.16, 0.95), ("-x", -1.16, 0.95), ("y", 0, 2.11)):
        pane(x, y, base + 0.66, 0.6, 0.78, pale, f)
        pane(x, y, base + 0.62, 0.4, 0.6, dark(DEEP), f, 0.09)
    # The hall in front, under a stepped roof.
    box((2.1, 1.5, 1.15), (0, -0.55, base + 0.57), pale, bevel=0)
    for i, (w, d) in enumerate(((2.7, 2.1), (2.2, 1.7), (1.7, 1.3), (1.2, 0.9), (0.7, 0.5))):
        box((w, d, 0.27), (0, -0.6, base + 1.28 + i * 0.25), rose if i % 2 else sand, bevel=0, taper=0.93)
    lathe([(0.16, 0), (0.3, 0.1), (0.16, 0.22), (0.05, 0.28), (0.1, 0.36), (0, 0.6)], M.gold(), sides=8, at=(0, -0.6, base + 2.4))
    for x in (-1.15, -0.45, 0.45, 1.15):
        lathe([(0.17, 0), (0.17, 0.14), (0.1, 0.2), (0.13, 0.55), (0.1, 0.9), (0.18, 1.0), (0.18, 1.15)], pale, sides=7, at=(x, -1.48, base))
    pane(0, -1.3, base + 0.5, 0.56, 0.98, dark(DEEP))
    for s, f in ((-1, "-x"), (1, "x")):
        pane(s * 1.05, -0.55, base + 0.6, 0.6, 0.6, dark(), f)
    box((2.5, 0.05, 0.18), (0, -1.68, base + 1.27), M.main_paint(), bevel=0)
    # Small shrines on the corners of the platform.
    for x in (-1.85, 1.85):
        for y in (-1.95, 1.95):
            box((0.62, 0.62, 0.6), (x, y, 0.78), pale, bevel=0)
            loft([((x, y, 1.08), 0.4, 0.4), ((x, y, 1.4), 0.4, 0.4), ((x, y, 1.75), 0.3, 0.3), ((x, y, 1.98), 0.14, 0.14)], sand, sides=4, smooth=False, power=2)
            lathe([(0.15, 0), (0.17, 0.07), (0.05, 0.13), (0, 0.34)], M.gold(), sides=6, at=(x, y, 1.96))
            pane(x, y - 0.31, 0.78, 0.26, 0.4, dark(DEEP))
    for x in (-1.3, 1.3):
        tube([(x, -2.35, 0.4), (x, -2.35, 2.75)], 0.045, M.wood(DEEP), sides=5)
        banner(x, -2.42, 2.65)
    # The long pennant on the tower.
    top = base + 4.3 + 0.45
    tube([(0.3, 0.95, top - 0.4), (0.3, 0.95, top + 1.0)], 0.03, M.gold(), sides=4)
    plate([(0, 0), (0, 0.42), (1.05, 0.12)], 0.03, M.main_cloth(), at=(0.32, 0.95, top + 0.52), bevel=0)


def grand():
    """The temple, made to fit: its stair must stay clear of the first ring of houses."""
    with group() as g:
        temple()
    moved(g.parts, (0, 0.19, -0.02), scale=0.94)
    save("cities/south-asian/grand", texture=512, limit=2600, samples=48)


ALL = {f"cities/south-asian/{k}": f for k, f in (("house-a", house_a), ("house-b", house_b), ("house-c", house_c), ("grand", grand))}
