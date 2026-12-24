"""Mediterranean cities: lime-washed walls, tiled roofs, columns. In tile units: a house is about 2.4 wide."""
import math

import materials as M
from kit import V, box, custom, lathe, plate, save, tube

WHITE, CREAM, OCHRE = "#efe6d2", "#e3d0a8", "#d2a567"
DARK = "#2a2420"


def wall(colour):
    return M.plaster(colour)


def gable(w, d, z, rise, at=(0, 0), over=0.14, along="x", mat=None, end=None):
    """A pitched roof with its ridge along x or y, and its two end walls."""
    mat = mat or M.roof_tiles()
    x0, y0 = at
    swap = (lambda x, y: (x0 + x, y0 + y)) if along == "x" else (lambda x, y: (x0 - y, y0 + x))
    l, h = (w / 2, d / 2) if along == "x" else (d / 2, w / 2)
    a, b, t = l + over, h + over, 0.09
    drop = rise * over / h
    p = lambda x, y, zz: (*swap(x, y), zz)
    for s in (-1, 1):
        top = [p(-a, 0, z + rise + t), p(a, 0, z + rise + t), p(a, s * b, z - drop + t), p(-a, s * b, z - drop + t)]
        low = [p(-a, 0, z + rise - 0.02), p(a, 0, z + rise - 0.02), p(a, s * b, z - drop), p(-a, s * b, z - drop)]
        custom(top + low, [(0, 1, 2, 3), (7, 6, 5, 4), (3, 2, 6, 7), (0, 3, 7, 4), (2, 1, 5, 6)], mat)
    tube([p(-a, 0, z + rise + t), p(a, 0, z + rise + t)], 0.06, mat, sides=5)
    if end:
        for s in (-1, 1):
            # A thin solid wedge, because the map only draws the outside of a surface.
            outer, inner = ([p(s * at, -h, z), p(s * at, h, z), p(s * at, 0, z + rise)] for at in (l, l - 0.1))
            custom(outer + inner, [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], end)


def opening(x, y, z, w, h, face="y", colour=DARK, arch=False):
    """A door or window: a dark panel in a pale frame, just proud of the wall."""
    turn = {"y": 0, "x": 90}[face]
    size = (w, 0.04, h) if face == "y" else (0.04, w, h)
    frame = (w + 0.1, 0.03, h + 0.1) if face == "y" else (0.03, w + 0.1, h + 0.1)
    box(frame, (x, y, z), M.stone("#cdbf9f"), bevel=0)
    box(size, (x, y, z), M.surface(f"opening {colour}", colour, 0.6, pattern="planks", scale=5, bump=0.4), bevel=0)


def house_a():
    w = wall(WHITE)
    box((2.3, 1.7, 2.0), (0, 0, 0.5), w, bevel=0.02)
    gable(2.3, 1.7, 1.5, 0.55, end=w)
    opening(-0.45, -0.86, 0.45, 0.4, 0.85, colour="#5b3a22")
    for x in (0.25, 0.8):
        opening(x, -0.86, 0.95, 0.24, 0.32, colour="#35586b")
    for y in (-0.35, 0.35):
        opening(1.16, y, 0.95, 0.24, 0.32, "x", "#35586b")
        opening(-1.16, y, 0.95, 0.24, 0.32, "x", "#35586b")
    box((0.26, 0.26, 0.6), (0.7, 0.35, 2.05), M.bricks())
    save("cities/mediterranean/house-a", texture=256, limit=420, samples=48)


def house_b():
    w, o = wall(CREAM), wall(OCHRE)
    box((1.5, 2.2, 2.7), (-0.5, 0, 0.85), w, bevel=0.02)
    gable(1.5, 2.2, 2.2, 0.45, (-0.5, 0), along="y", end=w)
    box((1.2, 1.5, 1.7), (0.8, -0.3, 0.35), o, bevel=0.02)
    # The lower roof is a terrace with a wall round it and an awning.
    box((1.3, 1.6, 0.12), (0.8, -0.3, 1.24), M.stone("#cdbf9f"))
    for x, y in ((0.35, -0.95), (1.25, -0.95), (0.35, 0.25), (1.25, 0.25)):
        tube([(x, y, 1.25), (x, y, 1.85)], 0.03, M.wood(), sides=5)
    box((1.1, 1.35, 0.05), (0.8, -0.35, 1.87), M.main_cloth(), turn=(4, 0, 0))
    opening(-0.5, -1.11, 0.45, 0.42, 0.85, colour="#5b3a22")
    opening(-0.5, -1.11, 1.55, 0.3, 0.4, colour="#35586b")
    opening(0.8, -1.06, 0.55, 0.34, 0.36, colour="#35586b")
    for y in (-0.6, 0, 0.6):
        opening(-1.26, y, 1.5, 0.24, 0.36, "x", "#35586b")
    save("cities/mediterranean/house-b", texture=256, limit=480, samples=48)


def house_c():
    """A courtyard house."""
    w = wall(WHITE)
    red = M.roof_tiles("#a94f2f")
    for at, size, along in (((0, 0.85), (2.6, 0.9), "x"), ((-0.9, -0.35), (0.8, 1.6), "y"), ((0.9, -0.35), (0.8, 1.6), "y")):
        box((*size, 1.7), (*at, 0.35), w, bevel=0.02)
        gable(*size, 1.2, 0.32, at, 0.1, along, red, w)
    box((1.0, 0.1, 1.2), (0, -1.08, 0.1), w)
    opening(0, -1.14, 0.35, 0.4, 0.6, colour="#5b3a22")
    box((1.0, 1.4, 0.1), (0, -0.35, 0.02), M.stone("#cdbf9f"))
    lathe([(0, 0.05), (0.28, 0.05), (0.28, 0.22), (0.2, 0.22), (0.2, 0.14), (0, 0.14)], M.stone("#d8d0bf"), sides=10, at=(0, -0.3, 0))
    for x in (-0.9, 0.9):
        opening(x, -1.16, 0.7, 0.26, 0.32, colour="#35586b")
    save("cities/mediterranean/house-c", texture=256, limit=480, samples=48)


def grand():
    """The seat of government: a columned temple on steps."""
    marble = M.stone("#ece5d6", 2.0)
    for i, (w, d) in enumerate(((5.0, 4.2), (4.6, 3.8), (4.2, 3.4))):
        box((w, d, 0.24 if i else 0.9), (0, 0, 0.12 + i * 0.22 - (0 if i else 0.33)), marble, bevel=0.02)
    base = 0.68
    box((2.6, 2.2, 1.9), (0, 0.1, base + 0.95), M.plaster("#e0cda6"))
    opening(0, -1.02, base + 0.7, 0.6, 1.35, colour="#6b3a1e")
    columns = [(x, y) for x in (-1.75, -1.05, -0.35, 0.35, 1.05, 1.75) for y in (-1.4, 1.4)] + [(x, y) for x in (-1.75, 1.75) for y in (-0.7, 0, 0.7)]
    for x, y in columns:
        lathe([(0.2, 0), (0.2, 0.08), (0.145, 0.12), (0.12, 1.75), (0.19, 1.85), (0.19, 1.95), (0, 1.95)], marble, sides=8, at=(x, y, base))
    box((4.0, 3.3, 0.16), (0, 0, base + 2.03), marble)
    box((3.9, 3.2, 0.2), (0, 0, base + 2.2), M.main_paint())
    box((4.1, 3.4, 0.08), (0, 0, base + 2.34), M.gold())
    gable(3.9, 3.2, base + 2.36, 0.85, over=0.16, along="y", mat=M.roof_tiles("#b4532f"), end=marble)
    # Gilded ornaments on the gable, and the country's banners by the door.
    for y in (-1.78, 1.78):
        lathe([(0, 0), (0.12, 0.05), (0.05, 0.2), (0.14, 0.32), (0, 0.5)], M.gold(), sides=8, at=(0, y, base + 3.2))
    for x in (-2.15, 2.15):
        tube([(x, -1.75, 0.3), (x, -1.75, 3.1)], 0.04, M.wood(), sides=6)
        plate([(-0.24, 0), (0.24, 0), (0.24, -1.2), (0, -1.45), (-0.24, -1.2)], 0.03, M.main_cloth(), at=(x, -1.8, 3.0), bevel=0)
        plate([(-0.24, -0.2), (0.24, -0.2), (0.24, -0.38), (-0.24, -0.38)], 0.045, M.trim_cloth(), at=(x, -1.8, 3.0), bevel=0)
    save("cities/mediterranean/grand", texture=512, limit=2600, samples=48)


ALL = {"cities/mediterranean/house-a": house_a, "cities/mediterranean/house-b": house_b, "cities/mediterranean/house-c": house_c, "cities/mediterranean/grand": grand}
