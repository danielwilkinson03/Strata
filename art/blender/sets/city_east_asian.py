"""East Asian cities: timber frames, white walls and grey tiled roofs with upturned corners. In tile units.

Worked from these real ways of building:
- The hip-and-gable roof: https://en.wikipedia.org/wiki/East_Asian_hip-and-gable_roof
- Japanese town houses with a shop below: https://en.wikipedia.org/wiki/Machiya
- Houses round a courtyard: https://en.wikipedia.org/wiki/Siheyuan
- Great halls on stone terraces: https://en.wikipedia.org/wiki/Chinese_palace
"""
import math

import materials as M
from city_mediterranean import gable
from city_parts import banner, beam, block, decal, door, framed, rect, ribbed, swept
from kit import ball, blob, box, lathe, save, tube

SLATE, BROWN, TEAL = "#7f8b94", "#8a6a55", "#34857c"
PALE = "#efe8d8"


def timber():
    return M.wood("#5a3520")


def lacquer():
    return M.surface("lacquer", "#a5382a", 0.45, scale=4, vary=0.2, bump=0.05, wear=0.4)


def paper():
    return M.surface("paper screen", "#f0dfb4", 0.8, scale=4, vary=0.12, bump=0.0, wear=0.0)


def frame(w, z0, z1, at, turn, posts, rail=None, screens=(), wide=0.08):
    """The timber frame on one wall, with paper screens between some of its posts."""
    lines = [beam(-w / 2 + w * i / posts, z0, -w / 2 + w * i / posts, z1, wide) for i in range(posts + 1)]
    lines += [beam(-w / 2, z, w / 2, z, wide) for z in (z1 - wide / 2, rail) if z]
    for i in screens:
        u = -w / 2 + w * (i + 0.5) / posts
        size = w / posts - wide
        decal([rect(u, z0 + 0.1, size, (rail or z1) - z0 - 0.12)], paper(), at, turn, 0.02)
        lines.append(beam(u, z0 + 0.1, u, rail or z1, 0.035))
    decal(lines, timber(), at, turn, 0.035)


def house_a():
    """A house on a low platform, with a wide roof."""
    w = M.plaster(PALE)
    block(2.4, 1.9, -0.35, 0.18, M.stone("#a8a295"))
    block(1.95, 1.45, 0.15, 1.25, w, top=False)
    frame(1.95, 0.15, 1.25, (0, -0.725, 0), 0, 4, 0.98, (0, 1, 2))
    frame(1.95, 0.15, 1.25, (0, 0.725, 0), 180, 3, 0.98)
    for s in (-1, 1):
        frame(1.45, 0.15, 1.25, (s * 0.975, 0, 0), 90 * s % 360, 2, 0.98)
    decal([rect(0.73, 0.15, 0.36, 0.78)], door("#6a3f24"), (0, -0.725, 0), 0, 0.045)
    swept(1.95, 1.45, 1.2, 1.15, SLATE, over=0.42, lift=0.2, inner=(0.82, 0.5), end=w, soffit=timber())
    save("cities/east-asian/house-a", texture=256, limit=500, samples=48)


def house_b():
    """A town house: a shop below with cloth over the door, and rooms above."""
    w = M.plaster("#d9c7a3")
    block(1.9, 1.8, -0.35, 1.2, w, top=False)
    swept(1.9, 1.8, 1.08, 0.36, BROWN, over=0.34, lift=0.12, inner=(0.78, 0.72), n=2, steps=1, hips=False)
    block(1.56, 1.44, 1.2, 2.2, M.plaster(PALE), top=False)
    frame(1.56, 1.42, 2.2, (0, -0.72, 0), 0, 3, None, (0, 1, 2))
    for s in (-1, 1):
        frame(1.44, 1.42, 2.2, (s * 0.78, 0, 0), 90 * s % 360, 2)
    frame(1.56, 1.42, 2.2, (0, 0.72, 0), 180, 2)
    decal([beam(u, -0.1, u, 1.05) for u in (-0.9, 0.0, 0.9)], timber(), (0, -0.9, 0), 0, 0.03)
    decal([rect(-0.45, 0, 0.8, 0.85)], door("#6a3f24"), (0, -0.9, 0), 0, 0.02)
    decal([rect(0.45, 0.35, 0.75, 0.5)], paper(), (0, -0.9, 0), 0, 0.02)
    decal([rect(-0.45 + k * 0.27, 0.58, 0.24, 0.4) for k in (-1, 0, 1)], M.main_cloth(), (0, -0.98, 0), 0, 0.0, 0.02)
    decal([beam(u, -0.1, u, 1.05) for u in (-0.9, -0.3, 0.3, 0.9)] + [beam(-0.9, 0.62, 0.9, 0.62)], timber(), (0, 0.9, 0), 180, 0.03)
    decal([rect(0.0, 0, 0.5, 0.58)], door("#6a3f24"), (0, 0.9, 0), 180, 0.02)
    for s in (-1, 1):
        decal([beam(u, -0.1, u, 1.05) for u in (-0.85, 0, 0.85)] + [beam(-0.85, 0.62, 0.85, 0.62)], timber(), (s * 0.95, 0, 0), 90 * s % 360, 0.03)
    # A lantern by the door.
    lathe([(0.05, 0.5), (0.13, 0.56), (0.13, 0.76), (0.05, 0.82)], lacquer(), sides=6, at=(1.02, -1.08, 0))
    swept(1.56, 1.44, 2.12, 0.95, BROWN, over=0.36, lift=0.2, inner=(0.72, 0.48), end=w, n=2)
    save("cities/east-asian/house-b", texture=256, limit=500, samples=48)


def house_c():
    """Low halls round a courtyard, with a gate and a tree."""
    w = M.plaster(PALE)
    block(2.5, 0.85, -0.35, 1.05, w, (0, 0.78), top=False)
    swept(2.5, 0.85, 1.0, 0.75, SLATE, (0, 0.78), 0.2, 0.14, inner=(1.1, 0.3), end=w, n=2, steps=1, share=0.4, hips=False)
    decal([rect(0, 0, 0.5, 0.85)], door("#8a3526"), (0, 0.355, 0), 0, 0.03)
    for s in (-1, 1):
        x = s * 0.93
        block(0.66, 1.3, -0.35, 0.8, w, (x, -0.35), top=False)
        gable(0.66, 1.3, 0.8, 0.38, (x, -0.35), over=0.12, along="y", mat=ribbed(SLATE, "Y"), end=w)
        framed([rect(0, 0.3, 0.3, 0.3)], (x, -1.0, 0), 0, timber(), paper(), 0.05)
        framed([rect(0.0, 0.3, 0.3, 0.3)], (s * 1.26, -0.35, 0), 90 * s % 360, timber(), paper(), 0.05)
    framed([rect(-0.7, 0.4, 0.3, 0.32), rect(0.7, 0.4, 0.3, 0.32)], (0, 1.205, 0), 180, timber(), paper(), 0.05)
    # The gate.
    block(1.22, 0.12, -0.35, 0.62, w, (0, -1.0))
    for s in (-1, 1):
        box((0.1, 0.16, 1.05), (s * 0.3, -1.02, 0.45), lacquer(), bevel=0)
    decal([rect(0, 0, 0.5, 0.75)], door("#6a3f24"), (0, -1.06, 0), 0, 0.03)
    swept(0.7, 0.2, 0.9, 0.24, SLATE, (0, -1.02), 0.16, 0.08, inner=(0.3, 0.02), n=2, steps=1, hips=False)
    tube([(-0.36, -1.02, 1.15), (0.36, -1.02, 1.15)], 0.05, M.surface("ridge " + SLATE, SLATE, 0.6, vary=0.2, wear=0.6), sides=4)
    tube([(0.05, -0.3, 0), (0.1, -0.3, 0.75)], 0.05, timber(), sides=4, caps=False)
    for at, r in (((0.2, -0.25, 1.0), 0.3), ((-0.12, -0.42, 0.88), 0.24), ((0.0, -0.1, 1.2), 0.24)):
        blob((r, r, r * 0.8), at, M.leaves("#dc9098"), detail=1, rough=0.35, seed=int(r * 90 + at[2] * 10))
    save("cities/east-asian/house-c", texture=256, limit=500, samples=48)


def grand():
    """The great hall: two roofs on red columns, on a stone terrace."""
    stone, red, gold = M.surface("terrace", "#d8d2c4", 0.85, pattern="stone", scale=1.6, vary=0.2, bump=0.3, second="#aaa294"), lacquer(), M.gold()
    block(5.0, 4.2, -0.35, 0.34, stone)
    block(4.4, 3.6, 0.3, 0.66, stone)
    for i in range(5):
        box((1.4, 0.16, 0.13 * (i + 1)), (0, -2.42 + i * 0.13, 0.065 * (i + 1)), stone, bevel=0)
    # The rail round the terrace.
    for s in (-1, 1):
        for i in range(5):
            box((0.1, 0.1, 0.36), (s * (0.85 + i * 0.4), -2.0, 0.5), stone, bevel=0)
            box((0.1, 0.1, 0.36), (s * 2.4, -1.5 + i * 0.85, 0.5), stone, bevel=0)
        box((1.65, 0.05, 0.08), (s * 1.62, -2.0, 0.56), stone, bevel=0)
        box((0.05, 3.9, 0.08), (s * 2.4, -0.05, 0.56), stone, bevel=0)
    block(3.0, 2.2, 0.6, 2.0, red, top=False)
    for x in (-1.75, -1.05, -0.38, 0.38, 1.05, 1.75):
        for y in (-1.42, 1.42):
            tube([(x, y, 0.62), (x, y, 1.98)], 0.1, red, sides=8, caps=False)
            box((0.26, 0.26, 0.1), (x, y, 0.7), stone, bevel=0)
    for s in (-1, 1):
        for y in (-0.7, 0, 0.7):
            tube([(s * 1.75, y, 0.62), (s * 1.75, y, 1.98)], 0.1, red, sides=8, caps=False)
    for turn, at, width in ((0, (0, -1.1, 0), 3.0), (180, (0, 1.1, 0), 3.0), (90, (1.5, 0, 0), 2.2), (270, (-1.5, 0, 0), 2.2)):
        n = 5 if width > 2.5 else 3
        spans = [-width / 2 + width * (i + 0.5) / n for i in range(n)]
        framed([rect(u, 0.75, width / n - 0.2, 0.9) for u in spans], at, turn, M.wood("#4b2a18"), paper(), 0.05)
        decal([beam(u + d, 0.75, u + d, 1.65, 0.03) for u in spans for d in (-0.08, 0.08)], M.wood("#4b2a18"), at, turn, 0.055)
    decal([rect(0, 0.62, 0.62, 1.1)], door("#7a2a1c"), (0, -1.1, 0), 0, 0.07)
    # Painted beams under the eaves carry the country's colours.
    block(3.75, 3.1, 1.82, 2.04, M.main_paint(), top=False)
    block(3.79, 3.14, 1.9, 1.95, gold, top=False)
    under = M.wood("#6a3a24")
    ridge = M.surface("glazed ridge", "#3e7d74", 0.4, vary=0.2, wear=0.6)
    swept(3.7, 3.0, 2.0, 0.75, TEAL, over=0.55, lift=0.32, inner=(1.45, 1.1), n=8, steps=3, ridge=ridge, soffit=under)
    block(2.9, 2.2, 2.6, 3.25, red, top=False)
    block(2.96, 2.26, 3.02, 3.22, M.main_paint(), top=False)
    for turn, at, width in ((0, (0, -1.1, 0), 2.9), (180, (0, 1.1, 0), 2.9), (90, (1.45, 0, 0), 2.2), (270, (-1.45, 0, 0), 2.2)):
        n = 7 if width > 2.5 else 5
        decal([rect(-width / 2 + width * (i + 0.5) / n, 2.76, width / n - 0.12, 0.24) for i in range(n)], paper(), at, turn, 0.03)
    swept(2.9, 2.2, 3.2, 1.5, TEAL, over=0.6, lift=0.36, inner=(1.25, 0.8), n=8, steps=3, end=red, share=0.42, ridge=ridge, soffit=under)
    for s in (-1, 1):
        # Gilded ends on the ridge, and a mark on each gable.
        lathe([(0.1, 0), (0.15, 0.12), (0.06, 0.3), (0, 0.5)], gold, sides=6, at=(s * 1.4, 0, 4.72))
        decal([[(-0.2, 0.0), (0, -0.2), (0.2, 0.0), (0, 0.2)]], gold, (s * 1.25, 0, 4.12), 90 * s % 360, 0.03)
        for turn, a, b, z in ((0, 2.45, 2.12, 2.3), (0, 2.1, 1.75, 3.55)):
            for t in (-1, 1):
                ball(0.09, (s * a, t * b, z - 0.12), gold, detail=1)
        banner(s * 1.2, -2.25, 2.35)
    # Bronze burners on the terrace.
        lathe([(0.12, 0.34), (0.06, 0.42), (0.2, 0.56), (0.22, 0.72), (0.14, 0.76), (0, 0.76)], M.bronze(), sides=8, at=(s * 2.0, -1.75, 0.0))
    save("cities/east-asian/grand", texture=512, limit=2600, samples=48)


ALL = {"cities/east-asian/house-a": house_a, "cities/east-asian/house-b": house_b, "cities/east-asian/house-c": house_c, "cities/east-asian/grand": grand}
