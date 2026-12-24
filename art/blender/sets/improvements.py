"""What workers build on the land. In tile units. Wide flat things use drape, so they follow the ground."""
import math
import random

import materials as M
from city_mediterranean import gable, opening
from kit import blob, box, custom, group, moved, save, tube


def field(x, y, w, d, turn, mat, rows, tall, seed):
    """A patch of crops in ridges, with a grassy edge."""
    rnd = random.Random(seed)
    soil = M.surface("ploughed soil", "#7a5b39", 0.97, pattern="planks", scale=3.5, vary=0.35, bump=0.6)
    a = math.radians(turn)
    c, s = math.cos(a), math.sin(a)
    at = lambda u, v, z: (x + u * c - v * s, y + u * s + v * c, z)
    steps = 6
    verts, faces = [], []
    for j in range(4):
        for i in range(steps + 1):
            verts.append(at((i / steps - 0.5) * w, (j / 3 - 0.5) * d, 0.07 if j in (1, 2) and 0 < i < steps else 0.0))
    for j in range(3):
        for i in range(steps):
            b = j * (steps + 1) + i
            faces.append((b, b + 1, b + steps + 2, b + steps + 1))
    custom(verts, faces, soil, facing=(0, 0, 1))
    gap = d / rows
    for r in range(rows):
        v = -d / 2 + gap * (r + 0.5)
        verts, faces = [], []
        for i in range(steps + 1):
            u = (i / steps - 0.5) * w * 0.95
            h = tall * rnd.uniform(0.8, 1.15) * (0.75 if i in (0, steps) else 1)
            verts += [at(u, v - gap * 0.4, 0.03), at(u, v + rnd.uniform(-0.04, 0.04), h), at(u, v + gap * 0.4, 0.03)]
        for i in range(steps):
            b = i * 3
            faces += [(b, b + 3, b + 4, b + 1), (b + 1, b + 4, b + 5, b + 2)]
        custom(verts, faces, mat, facing=(0, 0, 1))


def farm():
    wheat = M.surface("wheat", "#d9b04a", 0.95, pattern="thatch", scale=7, vary=0.4, bump=0.9, wear=0.8)
    green = M.surface("greens", "#5f9138", 0.95, pattern="hammered", scale=6, vary=0.55, bump=0.9, wear=0.8)
    young = M.surface("young crop", "#93ab4a", 0.95, pattern="thatch", scale=7, vary=0.45, bump=0.8, wear=0.8)
    field(-3.5, 3.2, 5.6, 4.6, 8, wheat, 9, 0.36, 1)
    field(3.0, 3.7, 5.2, 4.2, -14, green, 7, 0.26, 2)
    field(-3.9, -2.6, 5.0, 4.6, -6, young, 9, 0.24, 3)
    field(1.6, -4.7, 4.8, 3.6, 12, wheat, 7, 0.36, 4)
    wood = M.wood("#8a6a48")
    with group() as barn:
        box((1.9, 1.3, 1.5), (0, 0, 0.45), M.plaster("#dccaa2"), bevel=0)
        gable(1.9, 1.3, 1.2, 0.6, mat=M.thatch(), end=M.plaster("#dccaa2"))
        opening(0, -0.66, 0.4, 0.5, 0.75, colour="#5b3a22")
    moved(barn.parts, (5.2, -0.9, 0), 24)
    # A fence along the lane.
    for i in range(6):
        px = 0.3 + i * 0.72
        tube([(px, 0.35 - i * 0.03, -0.1), (px, 0.35 - i * 0.03, 0.42)], 0.045, wood, sides=4)
    tube([(0.3, 0.35, 0.32), (3.9, 0.2, 0.32)], 0.035, wood, sides=4)
    save("improvements/farm", texture=512, limit=1500, samples=32, info={"drape": 1})


def mine():
    rubble = M.surface("spoil", "#7d7163", 0.95, scale=3, vary=0.45, bump=0.8, wear=0.8)
    timber = M.wood("#7a5636")
    dark = M.surface("shaft", "#0d0b0a", 1.0, pattern="plain", vary=0, bump=0, wear=0)
    blob((3.0, 2.3, 2.3), (-0.6, 1.4, 0.1), rubble, detail=3, rough=0.4, scale=1.2, seed=3, flat=0.3)
    box((1.6, 1.4, 1.7), (-0.6, -0.55, 0.65), dark, bevel=0)
    for x in (-1.45, 0.25):
        box((0.24, 0.3, 1.95), (x, -1.25, 0.75), timber)
    box((2.2, 0.34, 0.28), (-0.6, -1.25, 1.75), timber)
    # Rails, a cart of ore and a heap beside it.
    for x in (-0.9, -0.3):
        tube([(x, -1.0, 0.12), (x + 0.5, -4.6, 0.12)], 0.045, M.iron(), sides=4)
    for i in range(6):
        box((1.0, 0.16, 0.1), (-0.52 + i * 0.09, -1.5 - i * 0.6, 0.06), timber, bevel=0)
    box((0.95, 1.2, 0.6), (-0.28, -3.0, 0.55), timber, taper=1.2)
    blob((0.5, 0.6, 0.35), (-0.28, -3.0, 0.88), M.surface("ore", "#a8683c", 0.6, 0.3, scale=5, vary=0.5, bump=0.9, wear=1), detail=1, rough=0.5, seed=2)
    blob((1.1, 0.9, 0.7), (2.6, -2.2, 0.1), rubble, detail=2, rough=0.4, seed=7, flat=0.3)
    # A hoist over a second shaft.
    for x, y in ((2.0, 0.6), (3.6, 0.6), (2.0, 2.0), (3.6, 2.0)):
        tube([(x, y, -0.2), (2.8 + (x - 2.8) * 0.25, 1.3 + (y - 1.3) * 0.25, 3.0)], 0.1, timber, sides=5)
    from kit import lathe
    lathe([(0.35, -0.12), (0.48, -0.12), (0.48, 0.12), (0.35, 0.12)], M.iron(), sides=12, at=(2.8, 1.3, 3.1), axis=(1, 0, 0))
    save("improvements/mine", texture=512, limit=1500, samples=32)


ALL = {"improvements/farm": farm, "improvements/mine": mine}
