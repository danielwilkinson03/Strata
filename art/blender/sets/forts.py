"""Forts and trenches. In tile units. The middle stays open, because the soldiers stand there."""
import math
import random

import materials as M
from city_mediterranean import gable, opening
from kit import box, custom, group, lathe, moved, save, tube
from landmark_parts import merlons
from works import floor, gable_ends


def fort():
    # Walls and gates as in a Roman stone fort: https://en.wikipedia.org/wiki/Castra
    stone = M.surface("fort stone", "#b9a98a", 0.9, pattern="bricks", scale=1.6, second="#8c7d63", vary=0.3, bump=0.6, wear=0.6)
    walk = M.surface("wall walk", "#9d8f74", 0.93, pattern="stone", scale=2.5, vary=0.3, bump=0.4)
    yard = M.surface("yard", "#a48b62", 0.97, scale=2.5, vary=0.3, bump=0.35, wear=0)
    timber = M.wood("#6f4c30")
    half, high = 4.6, 1.75
    floor(5.6, 5.6, (0, 0), yard, z=0.08, around=14)
    for turn in (0, 90, 180, 270):
        with group() as side:
            gate = turn == 0
            for x0, x1 in ((-half, -0.85), (0.85, half)) if gate else ((-half, half),):
                w, x = x1 - x0, (x0 + x1) / 2
                box((w, 0.8, high + 0.3), (x, -half, high / 2 - 0.15), stone, bevel=0)
                box((w, 0.84, 0.06), (x, -half, high + 0.02), walk, bevel=0)
                merlons(x0 + 0.5, -half - 0.3, x1 - 0.3, -half - 0.3, 4 if gate else 8, high + 0.03, stone, 0.5, 0.42)
        moved(side.parts, (0, 0, 0), turn)
    for x in (-half, half):
        for y in (-half, half):
            lathe([(1.22, -0.3), (1.05, 0.5), (1.02, 2.35), (1.2, 2.5), (1.2, 2.95), (0.92, 2.95), (0.92, 2.62), (0, 2.62)], stone, sides=10, at=(x, y, 0), smooth=False)
            for k in range(5):
                a = k / 5 * math.tau + 0.3
                box((0.3, 0.42, 0.34), (x + math.cos(a) * 1.05, y + math.sin(a) * 1.05, 3.1), stone, turn=(0, 0, math.degrees(a)), bevel=0)
    # The gate, between two square towers.
    for k in (-1, 1):
        box((0.8, 1.3, 2.75), (1.2 * k, -half, 1.05), stone, bevel=0)
        box((0.95, 1.45, 0.3), (1.2 * k, -half, 2.5), walk, bevel=0)
    box((1.7, 0.9, 0.7), (0, -half, 2.05), stone, bevel=0)
    box((1.62, 0.16, 1.9), (0, -half - 0.1, 0.8), timber, bevel=0)
    for z in (0.5, 1.25):
        box((1.6, 0.06, 0.12), (0, -half - 0.21, z), M.iron(), bevel=0)
    # Barracks against the back wall, and a flag in the garrison's colours.
    with group() as barracks:
        box((4.6, 1.3, 1.5), (0, 0, 0.45), M.plaster("#ddcfae"), bevel=0)
        gable(4.6, 1.3, 1.2, 0.6, mat=M.roof_tiles("#9c5237"))
        gable_ends(4.6, 1.3, 1.2, 0.6, M.plaster("#ddcfae"))
        for x in (-1.5, 0, 1.5):
            opening(x, -0.66, 0.35, 0.45, 0.8, colour="#4d3422")
    moved(barracks.parts, (0, 3.45, 0), 0)
    tube([(half, half, 2.6), (half, half, 5.4)], 0.07, timber, sides=5)
    box((1.5, 0.06, 0.9), (half - 0.8, half, 4.85), M.surface("flag", "#d8cdb0", 0.9, pattern="cloth", vary=0.1, wear=0), bevel=0)
    save("improvements/fort", texture=512, limit=1500, samples=32, info={"drape": 1})


def bank(a0, a1, radius, earth, seed):
    """A ridge of thrown-up earth along part of a circle, with the ditch it came from in front."""
    rnd = random.Random(seed)
    n = 7
    profile = ((-1.0, 0.02), (-0.62, 0.62), (-0.15, 0.95), (0.35, 0.7), (0.95, 0.06), (1.35, -0.25))
    verts, faces = [], []
    for k in range(n + 1):
        a = a0 + (a1 - a0) * k / n
        # Trenches bend this way and that, so that nobody can shoot along them.
        r = radius + (0.32 if k % 2 else -0.32)
        end = 0.3 if k in (0, n) else 1.0
        for off, z in profile:
            q = r + off * (0.6 if k in (0, n) else 1)
            verts.append((math.cos(a) * q, math.sin(a) * q, z * end * rnd.uniform(0.88, 1.12)))
    m = len(profile)
    for k in range(n):
        for j in range(m - 1):
            b = k * m + j
            faces.append((b, b + 1, b + m + 1, b + m))
    custom(verts, faces, earth, smooth=True, facing=(0, 0, 1))


def trenches():
    earth = M.surface("dug earth", "#7b5c3d", 0.98, scale=3, vary=0.4, bump=0.8, wear=0)
    bed = M.surface("trench floor", "#4f3b29", 0.98, scale=3, vary=0.3, bump=0.4, wear=0)
    timber = M.wood("#8a6644")
    rnd = random.Random(8)
    for i in range(3):
        a0 = math.radians(-90 + 120 * i - 50)
        a1 = a0 + math.radians(100)
        bank(a0, a1, 5.7, earth, i)
        # The trench itself, dark behind the bank, held up by boards.
        n = 7
        verts, faces = [], []
        for k in range(n + 1):
            a = a0 + (a1 - a0) * k / n
            for r in (3.95, 4.9):
                verts.append((math.cos(a) * r, math.sin(a) * r, 0.1))
        for k in range(n):
            b = k * 2
            faces.append((b, b + 1, b + 3, b + 2))
        custom(verts, faces, bed, facing=(0, 0, 1))
        for k in range(6):
            a = a0 + (a1 - a0) * (k + 0.5) / 6
            box((0.1, 0.72, 0.6), (math.cos(a) * 4.82, math.sin(a) * 4.82, 0.3), timber, turn=(0, 0, math.degrees(a)), bevel=0)
        # Sharpened stakes point outwards.
        for k in range(6):
            a = a0 + (a1 - a0) * (k + 0.5) / 6 + rnd.uniform(-0.04, 0.04)
            tube([(math.cos(a) * 6.3, math.sin(a) * 6.3, 0.05), (math.cos(a) * 7.25, math.sin(a) * 7.25, 0.95)], [0.09, 0.02], timber, sides=4)
    save("improvements/trenches", texture=512, limit=1500, samples=32, info={"drape": 1})


ALL = {"improvements/fort": fort, "improvements/trenches": trenches}
