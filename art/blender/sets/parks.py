"""What stands in a national park: a lodge, a lookout and a sign. In tile units. Trees stand round them on the map."""
import math

import materials as M
from city_mediterranean import gable, opening
from kit import box, group, lathe, moved, save, tube
from works import floor, gable_ends


def bench(x, y, turn, wood):
    with group() as g:
        box((1.1, 0.32, 0.09), (0, 0, 0.36), wood, bevel=0)
        for k in (-1, 1):
            box((0.14, 0.28, 0.6), (0.4 * k, 0, 0.05), wood, bevel=0)
    moved(g.parts, (x, y, 0), turn)


def sign(x, y, turn, wood, face, scale=1.0):
    """A wide board between two posts, with a little roof and a mountain carved in it."""
    with group() as g:
        for k in (-1, 1):
            box((0.2, 0.2, 2.1), (0.95 * k, 0, 0.75), wood, bevel=0)
        box((1.85, 0.12, 0.95), (0, -0.02, 1.15), face, bevel=0)
        for k in (-1, 1):
            box((1.25, 0.42, 0.1), (0.56 * k, 0, 1.98), wood, turn=(0, 20 * k, 0), bevel=0)
        pale = M.surface("carving", "#e9dfc0", 0.85, pattern="plain", vary=0.1, wear=0)
        for px, r, h in ((-0.25, 0.42, 0.5), (0.3, 0.32, 0.34)):
            tube([(px, -0.09, 0.82), (px, -0.09, 0.82 + h)], [r, 0.02], pale, sides=3)
    moved(g.parts, (x, y, 0), turn, scale)


def lodge():
    # Log walls on a stone base under a steep roof, as in the lodges of the American parks:
    # https://en.wikipedia.org/wiki/National_Park_Service_rustic
    logs = M.surface("logs", "#7d5434", 0.88, pattern="planks", scale=5, vary=0.3, bump=0.8)
    roof = M.surface("shingles", "#57643f", 0.92, pattern="planks", scale=6, vary=0.35, bump=0.6)
    stone = M.stone("#8f887b", 2.5)
    wood = M.wood("#5f4128")
    path = M.surface("path", "#a8906a", 0.97, scale=3, vary=0.3, bump=0.3, wear=0)
    floor(4.6, 4.2, (0, -0.5), path, z=0.07, around=14)
    with group() as g:
        box((5.0, 3.0, 0.9), (0, 0, 0.15), stone, bevel=0)
        box((4.7, 2.7, 1.5), (0, 0, 1.3), logs, bevel=0)
        gable(4.7, 2.7, 2.05, 1.7, mat=roof)
        gable_ends(4.7, 2.7, 2.05, 1.7, logs)
        # A wing towards the visitor, with the door.
        box((2.0, 1.4, 1.9), (0, -1.75, 0.75), logs, bevel=0)
        with group() as wing:
            gable(1.7, 2.2, 1.7, 1.3, mat=roof)
            gable_ends(1.7, 2.2, 1.7, 1.3, logs)
        moved(wing.parts, (0, -1.7, 0), 90)
        opening(0, -2.47, 0.55, 0.75, 1.15, colour="#3a271a")
        for x in (-1.7, 1.7):
            opening(x, -1.37, 1.0, 0.7, 0.7, colour="#e2b25a")
        lathe([(0.48, 0.3), (0.42, 4.1), (0.5, 4.15), (0.5, 4.35), (0, 4.35)], stone, sides=6, at=(1.75, 0.7, 0), smooth=False)
        for k in (-1, 1):
            tube([(1.15 * k, -2.65, 0), (1.15 * k, -2.65, 1.75)], 0.12, wood, sides=5)
    moved(g.parts, (0, 1.2, 0), 0)
    tube([(3.4, -1.6, -0.3), (3.4, -1.6, 4.6)], 0.07, wood, sides=5)
    box((1.3, 0.07, 0.8), (2.72, -1.6, 4.1), M.main_cloth(), bevel=0)
    sign(-2.7, -3.1, -14, wood, M.surface("board", "#4b3320", 0.85, pattern="planks", scale=4, vary=0.2, bump=0.4), 0.85)
    bench(2.4, -3.4, 18, wood)
    save("improvements/park-lodge", texture=512, limit=1500, samples=32, info={"drape": 1})


def lookout():
    # A timber tower with a railed platform and a cabin, like those that rangers watch for fires from:
    # https://en.wikipedia.org/wiki/Fire_lookout_tower
    wood = M.wood("#7a5535")
    dark = M.wood("#5b3e27")
    roof = M.surface("shingles", "#57643f", 0.92, pattern="planks", scale=6, vary=0.35, bump=0.6)
    path = M.surface("path", "#a8906a", 0.97, scale=3, vary=0.3, bump=0.3, wear=0)
    floor(2.7, 2.7, (0, 0), path, z=0.07, around=12)
    top = 4.3
    for a in range(4):
        x, y = ((-1, -1), (1, -1), (1, 1), (-1, 1))[a]
        u, v = ((1, -1), (1, 1), (-1, 1), (-1, -1))[a]
        tube([(1.55 * x, 1.55 * y, -0.3), (1.0 * x, 1.0 * y, top)], 0.13, wood, sides=5)
        for lo, hi in ((0.2, 2.1), (2.2, 4.0)):
            r0, r1 = 1.55 - 0.13 * lo, 1.55 - 0.13 * hi
            tube([(r0 * x, r0 * y, lo), (r1 * u, r1 * v, hi)], 0.06, dark, sides=4, caps=False)
    box((3.0, 3.0, 0.16), (0, 0, top), wood, bevel=0)
    for k in (-1, 1):
        box((3.0, 0.07, 0.08), (0, 1.45 * k, top + 0.62), dark, bevel=0)
        box((0.07, 3.0, 0.08), (1.45 * k, 0, top + 0.62), dark, bevel=0)
        for j in (-1, 0, 1):
            box((0.1, 0.1, 0.6), (1.45 * j, 1.45 * k, top + 0.35), dark, bevel=0)
    box((1.9, 1.9, 1.35), (0, 0.1, top + 0.72), wood, bevel=0)
    glass = M.surface("panes", "#33434a", 0.25, pattern="plain", vary=0.1, wear=0)
    box((1.5, 1.96, 0.6), (0, 0.1, top + 0.85), glass, bevel=0)
    box((1.96, 1.5, 0.6), (0, 0.1, top + 0.85), glass, bevel=0)
    lathe([(1.85, top + 1.35), (1.8, top + 1.45), (0, top + 2.4)], roof, sides=4, at=(0, 0.1, 0), smooth=False)
    # Steps up the front.
    for k in (-1, 1):
        tube([(0.35 * k, -3.1, 0), (0.35 * k, -1.35, top)], 0.06, dark, sides=4, caps=False)
    for i in range(8):
        s = (i + 0.7) / 8.4
        box((0.75, 0.2, 0.07), (0, -3.1 + 1.75 * s, top * s), wood, bevel=0)
    bench(2.0, -2.0, 30, dark)
    save("improvements/park-lookout", texture=512, limit=1500, samples=32, info={"drape": 1})


def foot_sign():
    wood = M.wood("#5f4128")
    sign(0, 0, 0, wood, M.surface("board", "#4b3320", 0.85, pattern="planks", scale=4, vary=0.2, bump=0.4), 1.15)
    bench(1.9, 0.2, 12, wood)
    for x, y, r in ((-1.5, 0.2, 0.42), (-1.85, -0.25, 0.28)):
        lathe([(r * 1.1, -0.3), (r, 0.2), (r * 0.5, r * 1.1), (0, r * 1.25)], M.stone("#8f887b", 2.5), sides=6, at=(x, y, 0), smooth=False)
    save("improvements/park-sign", texture=256, limit=700, samples=32, info={"drape": 1})


ALL = {"improvements/park-lodge": lodge, "improvements/park-lookout": lookout, "improvements/park-sign": foot_sign}
