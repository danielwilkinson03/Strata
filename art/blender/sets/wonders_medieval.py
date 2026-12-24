"""Wonders from the House of Wisdom to the Prague Astronomical Clock. In tile units."""
import math
import random

import materials as M
from city_mediterranean import gable
from kit import V, blob, custom, group, lathe, mnoise, moved, plate, sharpen, tube
from landmark_parts import (
    arch,
    block,
    crown,
    cypress,
    dark,
    disc,
    done,
    dome,
    finial,
    hip,
    laid,
    loop,
    merlons,
    onion,
    oval,
    palm,
    panel,
    person,
    tree,
)


# https://en.wikipedia.org/wiki/House_of_Wisdom
# Nobody knows what the building looked like. This is a library of Abbasid Baghdad as brick buildings of that time
# were made: round buttress towers, a tall arched porch and a court, with a green dome like the caliph's palace
# (https://en.wikipedia.org/wiki/Round_city_of_Baghdad). The bronze sphere stands for its astronomers.
def house_of_wisdom():
    brick = laid(M.bricks("#cfa670", "#a98351", 4.5))
    pale = M.plaster("#e6cd9c")
    blue = laid(M.surface("turquoise tiles", "#2f8f95", 0.35, pattern="tiles", scale=5, vary=0.3, bump=0.2))
    green = laid(M.surface("green dome", "#2f8a5b", 0.32, pattern="tiles", scale=4.5, vary=0.3, bump=0.3))
    block(5.4, 5.2, 0.45, 0, 0, -0.3, M.stone("#b99c6d", 2.5))
    block(3.2, 2.0, 0.04, 0, -0.7, 0.15, M.stone("#d9c49a", 3))
    # Four wings round a court.
    for w, d, x, y, h in ((5.0, 0.9, 0, -2.0, 1.6), (0.9, 3.4, -2.05, 0, 1.585), (0.9, 3.4, 2.05, 0, 1.585), (5.0, 1.7, 0, 1.55, 2.1)):
        block(w, d, h, x, y, 0.15, brick)
        block(w + 0.08, d + 0.08, 0.1, x, y, h + 0.09, pale)
    merlons(-2.45, -2.42, -0.8, -2.42, 6, 1.75, pale)
    merlons(0.8, -2.42, 2.45, -2.42, 6, 1.75, pale)
    for s in (-1, 1):
        merlons(s * 2.47, -2.3, s * 2.47, 0.6, 9, 1.75, pale)
    merlons(-2.45, 0.72, 2.45, 0.72, 14, 2.3, pale)
    for x in (-2.45, 2.45):
        for y in (-2.35, 2.3):
            top = 2.15 if y < 0 else 2.65
            lathe([(0.42, -0.3), (0.42, 0), (0.36, top), (0.44, top + 0.06), (0.44, top + 0.2), (0, top + 0.2)], brick, sides=12, at=(x, y, 0))
            if y > 0:
                dome(0.36, 0.42, top + 0.2, green, x, y, 12, 4)
                finial(x, y, top + 0.6, 0.3)
    # The porch.
    block(1.5, 1.1, 2.75, 0, -2.05, 0.15, brick)
    block(1.58, 1.18, 0.1, 0, -2.05, 2.84, pale)
    panel([(-0.72, 0), (0.72, 0), (0.72, 2.55), (-0.72, 2.55)], 0, -2.6, 0.2, blue, thick=0.04)
    arch(0.95, 2.05, 0, -2.63, 0.15, point=0.5, frame=pale, edge=0.1, steps=4)
    panel([(-0.24, 0), (0.24, 0), (0.24, 0.85), (-0.24, 0.85)], 0, -2.68, 0.15, M.wood("#6d4526"))
    merlons(-0.72, -2.55, 0.72, -2.55, 6, 2.93, pale)
    for x in (-1.9, -1.45, -1.0, 1.0, 1.45, 1.9):
        arch(0.26, 0.85, x, -2.45, 0.55, point=0.5, frame=pale, edge=0.05)
    for s in (-1, 1):
        for y in (-1.3, -0.75, -0.2, 0.35, 1.2, 1.7):
            arch(0.26, 0.85, s * 2.5, y, 0.55, turn=90 * s, point=0.5, frame=pale, edge=0.05)
    # The reading hall behind the court, under the dome.
    for x in (-1.2, -0.6, 0, 0.6, 1.2):
        arch(0.4, 1.35, x, 0.7, 0.2, point=0.5, frame=blue, edge=0.06)
    block(2.5, 1.9, 0.75, 0, 1.5, 2.2, brick)
    block(2.6, 2.0, 0.1, 0, 1.5, 2.9, pale)
    lathe([(1.0, 0), (1.0, 0.6), (1.08, 0.64), (1.08, 0.76), (0, 0.76)], blue, sides=16, at=(0, 1.5, 3.0), smooth=False)
    for k in range(16):
        a = math.degrees(math.tau * (k + 0.5) / 16)
        r = math.radians(a - 90)
        arch(0.17, 0.42, math.cos(r) * 0.98, 1.5 + math.sin(r) * 0.98, 3.08, turn=a, point=0.4, steps=2)
    onion(1.0, 1.75, 3.76, green, 0, 1.5, 20, 1.04)
    finial(0, 1.5, 5.45, 0.65, r=0.13)
    # The court: a pool, palms and scholars.
    lathe([(0.52, 0), (0.52, 0.12), (0.42, 0.12), (0.42, 0.06)], pale, sides=8, at=(0, -0.55, 0.18), smooth=False)
    lathe([(0.43, 0.07), (0, 0.07)], M.surface("pool", "#2c7f94", 0.1, scale=3, vary=0.2, bump=0.05, wear=0), sides=8, at=(0, -0.55, 0.18))
    palm(-1.15, -0.4, 0.15, 1.5, 0.2)
    palm(1.15, -0.4, 0.15, 1.7, 0.7)
    person(-0.65, -1.1, 0.18, "#e8e0cc")
    person(0.75, -1.1, 0.18, "#7d3b34")
    # The armillary sphere on the roof.
    brass = M.bronze("#d79a3c")
    at = (-1.6, -2.0, 2.55)
    lathe([(0.2, 0), (0.07, 0.12), (0.07, 0.4)], brass, sides=8, at=(at[0], at[1], 1.75))
    for axis in ((1, 0, 0.1), (0, 1, 0.1), (0.3, -0.25, 1)):
        lathe([(0.45, -0.035), (0.52, -0.035), (0.52, 0.035), (0.45, 0.035), (0.45, -0.035)], brass, sides=16, at=at, axis=axis)
    lathe([(0, -0.13), (0.11, -0.05), (0.11, 0.05), (0, 0.13)], M.gold(), sides=8, at=at)
    done("house-of-wisdom")


# https://en.wikipedia.org/wiki/Notre-Dame_de_Paris
def notre_dame():
    stone = laid(M.surface("paris stone", "#ddd0b2", 0.85, pattern="bricks", scale=5, second="#b9ab8c", vary=0.22, bump=0.25))
    trim = M.plaster("#ece1c6")
    lead = M.surface("lead roof", "#64747d", 0.5, 0.2, pattern="planks", scale=8, vary=0.2, bump=0.3)
    glass = M.surface("stained glass", "#2d4a86", 0.2, pattern="stone", scale=16, second="#b04a58", vary=0.5, bump=0.1, wear=0)
    with group() as church:
        block(2.9, 5.3, 0.4, 0, 0.1, -0.3, M.stone("#b8ad97", 3))
        front = -2.3
        # The west front: three doors, a row of kings, the rose window and two towers.
        block(2.5, 0.95, 2.45, 0, front + 0.45, 0.1, stone)
        for x, w, h in ((-0.8, 0.46, 0.78), (0, 0.54, 0.92), (0.8, 0.46, 0.78)):
            arch(w, h, x, front, 0.1, point=0.7, frame=trim, edge=0.1, mat=M.wood("#5d3a25"), steps=4, thick=0.06)
        block(2.56, 0.1, 0.26, 0, front - 0.02, 1.18, trim)
        for i in range(14):
            block(0.09, 0.06, 0.2, -1.17 + i * 0.18, front - 0.09, 1.2, dark("#6a5e4d"))
        disc(0.44, 0, front, 1.95, trim, thick=0.05, sides=20)
        disc(0.35, 0, front, 1.95, glass, thick=0.08, sides=16)
        for i in range(6):
            a = math.pi * i / 6
            c, s = math.cos(a) * 0.35, math.sin(a) * 0.35
            p = 0.018
            nx, ny = -math.sin(a) * p, math.cos(a) * p
            panel([(-c - nx, -s - ny), (c - nx, s - ny), (c + nx, s + ny), (-c + nx, -s + ny)], 0, front, 1.95, trim, thick=0.1)
        for s in (-1, 1):
            arch(0.24, 0.66, s * 0.95, front, 1.55, point=0.7, mat=glass, frame=trim, edge=0.05)
            arch(0.24, 0.66, s * 0.66, front, 1.55, point=0.7, mat=glass, frame=trim, edge=0.05)
        block(2.58, 1.03, 0.09, 0, front + 0.45, 2.51, trim)
        for i in range(9):
            block(0.05, 0.05, 0.3, -0.36 + i * 0.09, front + 0.03, 2.58, trim)
        block(2.5, 0.1, 0.06, 0, front + 0.03, 2.88, trim)
        for x in (-1.25, -0.42, 0.42, 1.25):
            block(0.2, 0.2, 2.5, x, front - 0.02, 0.1, stone)
        for s in (-1, 1):
            x, y = s * 0.83, front + 0.46
            block(0.84, 0.9, 1.5, x, y, 2.55, stone)
            for cx in (-0.38, 0.38):
                for cy in (-0.41, 0.41):
                    block(0.17, 0.17, 1.55, x + cx, y + cy, 2.55, trim)
            for turn, dx, dy in ((0, 0, -0.45), (90, 0.42, 0), (-90, -0.42, 0), (180, 0, 0.45)):
                for o in (-0.15, 0.15):
                    a = math.radians(turn)
                    arch(0.18, 1.18, x + dx + o * math.cos(a), y + dy + o * math.sin(a), 2.68, turn, 0.7, frame=trim, edge=0.035)
            block(1.0, 1.06, 0.1, x, y, 4.05, trim)
            block(0.8, 0.86, 0.06, x, y, 4.15, lead)
            for cx in (-0.44, 0.44):
                for cy in (-0.47, 0.47):
                    block(0.1, 0.1, 0.16, x + cx, y + cy, 4.15, trim)
        # Nave and choir, with lower aisles beside them.
        y0, y1 = front + 0.9, 1.75
        mid, long = (y0 + y1) / 2, y1 - y0
        block(1.1, long, 2.1, 0, mid, 0.1, stone)
        block(2.2, long, 1.05, 0, mid, 0.1, stone)
        for s in (-1, 1):
            custom(
                [(s * 1.13, y0, 1.13), (s * 1.13, y1, 1.13), (s * 0.54, y1, 1.4), (s * 0.54, y0, 1.4), (s * 0.54, y0, 1.1), (s * 0.54, y1, 1.1)],
                [(0, 1, 2, 3), (3, 2, 5, 4), (0, 3, 4), (1, 5, 2)],
                lead,
            )
        gable(1.1, long, 2.2, 0.85, (0, mid), 0.05, "y", lead, stone)
        # The transept, with a rose window at each end.
        ty = 0.35
        block(2.5, 0.85, 2.1, 0, ty, 0.1, stone)
        gable(2.5, 0.85, 2.2, 0.85, (0, ty), 0.03, "x", lead, stone)
        for s in (-1, 1):
            disc(0.3, s * 1.25, ty, 1.72, trim, 90 * s, 0.04, 14)
            disc(0.24, s * 1.25, ty, 1.72, glass, 90 * s, 0.06, 14)
            arch(0.32, 0.7, s * 1.25, ty, 0.1, 90 * s, 0.7, frame=trim, mat=M.wood("#5d3a25"))
            for y in (ty - 0.42, ty + 0.42):
                block(0.13, 0.13, 2.5, s * 1.25, y, 0.1, trim)
                finial(s * 1.25, y, 2.6, 0.3, trim, 0.09)
        # Flying buttresses.
        for y in (-1.15, -0.72, -0.29, 0.98, 1.36, 1.74):
            for s in (-1, 1):
                block(0.24, 0.12, 1.5, s * 1.2, y, 0.1, stone)
                finial(s * 1.2, y, 1.58, 0.3, trim, 0.09)
                pts = [(s * 1.2, 1.5), (s * 1.2, 1.3), (s * 0.85, 1.72), (s * 0.55, 1.86), (s * 0.55, 2.05)]
                custom([(x, y + o, z) for o in (-0.045, 0.045) for x, z in pts], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [(i, (i + 1) % 5, 5 + (i + 1) % 5, 5 + i) for i in range(5)], trim)
        for y in (-0.93, -0.5, 0.88, 1.17, 1.55):
            for s in (-1, 1):
                arch(0.19, 0.55, s * 0.55, y, 1.5, 90 * s, 0.7, mat=glass, steps=2)
                arch(0.2, 0.6, s * 1.1, y, 0.35, 90 * s, 0.7, mat=glass, frame=trim, edge=0.04, steps=2)
        # The rounded east end.
        lathe([(1.1, -0.3), (1.1, 1.15), (0.55, 1.4), (0.55, 2.2), (0.6, 2.24), (0, 3.05)], stone, sides=16, at=(0, y1, 0), smooth=False)
        lathe([(0.62, 2.22), (0, 3.09)], lead, sides=16, at=(0, y1, 0), smooth=False)
        lathe([(1.14, 1.13), (0.53, 1.43)], lead, sides=16, at=(0, y1, 0), smooth=False)
        for k in range(5):
            a = math.radians(-60 + k * 30)
            arch(0.24, 0.6, math.sin(-a) * -1.08, y1 + math.cos(a) * 1.08, 0.35, 180 - math.degrees(a), 0.7, mat=glass, steps=2)
        # The spire.
        lathe([(0.24, 0), (0.2, 0.35), (0.25, 0.4), (0.17, 0.75), (0.2, 0.8), (0.1, 1.5), (0, 2.75)], lead, sides=8, at=(0, ty, 2.8), smooth=False)
        finial(0, ty, 5.4, 0.35, r=0.06)
    moved(church.parts, (0.05, -0.05, 0), 24, 0.92)
    done("notre-dame")


# https://en.wikipedia.org/wiki/Alhambra
# Seen from the Albaicin, across the valley: Comares Tower in front, the Alcazaba to the right, the palace of
# Charles V behind.
def alhambra():
    red = laid(M.surface("tapia wall", "#c4825a", 0.92, pattern="bricks", scale=3, second="#ab6c48", vary=0.3, bump=0.2))
    rose = laid(M.surface("tapia tower", "#cf8f63", 0.92, pattern="bricks", scale=3, second="#b57750", vary=0.28, bump=0.2))
    pale = M.plaster("#ead7b0")
    tiles = laid(M.roof_tiles("#a95f3f", 4))
    water = M.surface("pool", "#2c7f94", 0.1, scale=3, vary=0.2, bump=0.05, wear=0)
    slope = M.surface("wooded slope", "#5f7a3a", 0.95, pattern="hammered", scale=4, vary=0.5, bump=0.8, wear=0.3)
    earth = M.stone("#c9ae84", 3)
    outline = oval(2.62, 2.5, 22, power=3.2)
    rnd = random.Random(4)
    n = len(outline)
    rings = [[(x * 1.04, y * 1.04, -0.3) for x, y in outline], [(x * rnd.uniform(0.98, 1.03), y * rnd.uniform(0.98, 1.03), 0.25) for x, y in outline], [(x * 0.95, y * 0.95, 0.75) for x, y in outline]]
    custom([p for r in rings for p in r], [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in (0, 1) for i in range(n)], slope)
    custom([(x, y, 0.74) for x, y in rings[2] and [(p[0], p[1]) for p in rings[2]]] + [(p[0], p[1], 0.6) for p in rings[2]], [tuple(range(n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], earth)
    z = 0.7

    def tower(x, y, w, h, roof=False, windows=True, mat=rose):
        block(w, w, z + h + 0.3, x, y, -0.3, mat, taper=0.96)
        if roof:
            hip(w * 0.96, w * 0.96, z + h, w * 0.32, tiles, x, y, 0.06)
        else:
            crown(w * 0.96, w * 0.96, x, y, z + h, 5 if w > 0.9 else 4, mat, 0.13, 0.17)
        if windows:
            for o in (-0.22, 0.22):
                arch(w * 0.17, w * 0.32, x + o * w, y - w * 0.485, z + h * 0.62, frame=pale, edge=0.035)
                arch(w * 0.17, w * 0.32, x + w * 0.485, y + o * w, z + h * 0.62, 90, frame=pale, edge=0.035)

    # The outer wall, with towers along it.
    for x0, y0, x1, y1 in ((-2.35, -1.7, 2.35, -1.7), (2.35, -1.7, 2.35, 1.9), (-2.35, -1.7, -2.35, 1.9), (-2.35, 1.9, 2.35, 1.9)):
        long = math.hypot(x1 - x0, y1 - y0)
        turn = 0 if y0 == y1 else 90
        block(long, 0.2, z + 1.1, (x0 + x1) / 2, (y0 + y1) / 2, -0.3, red, turn)
        merlons(x0, y0, x1, y1, int(long / 0.27), z + 0.8, red, 0.13, 0.14)
    # Comares Tower and the court with the long pool behind it.
    x, y = -0.75, -1.65
    block(1.35, 1.25, z + 2.8, x, y, -0.3, rose, taper=0.95)
    crown(1.28, 1.19, x, y, z + 2.5, 6, rose, 0.13, 0.18)
    hip(0.7, 0.62, z + 2.5, 0.3, tiles, x, y, 0.02)
    for o in (-0.36, 0, 0.36):
        arch(0.24, 0.46, x + o, y - 0.61, z + 1.05, frame=pale, edge=0.05)
        arch(0.12, 0.2, x + o, y - 0.6, z + 1.8, frame=pale, edge=0.03)
        arch(0.24, 0.46, x + 0.65, y + o * 0.9, z + 1.05, 90, frame=pale, edge=0.05)
    block(1.35, 1.7, 0.04, x, 0.0, z, M.stone("#efe5cf", 3))
    block(0.42, 1.35, 0.06, x, 0.0, z + 0.03, water)
    for s in (-1, 1):
        block(0.13, 1.35, 0.17, x + s * 0.31, 0.0, z, M.leaves("#4b7a34"))
        block(0.42, 1.9, 0.85, x + s * 0.88, 0.05, z, pale)
        gable(0.42, 1.9, z + 0.85, 0.22, (x + s * 0.88, 0.05), 0.06, "y", tiles, pale)
    block(1.4, 0.4, 0.95, x, 1.15, z, pale)
    gable(1.4, 0.4, z + 0.95, 0.24, (x, 1.15), 0.06, "x", tiles, pale)
    for i in range(5):
        arch(0.2, 0.6, x - 0.52 + i * 0.26, 0.95, z + 0.04, frame=M.gold() if i == 2 else pale, edge=0.03)
    # The palace of Charles V: a square block round a circular court.
    cx, cy, half, r = 1.15, 0.85, 0.82, 0.5
    m = 24
    corner = []
    for i in range(m):
        a = math.tau * i / m
        k = max(abs(math.cos(a)), abs(math.sin(a)))
        corner.append((math.cos(a) / k * half, math.sin(a) / k * half, math.cos(a) * r, math.sin(a) * r))
    verts = [(cx + p[0], cy + p[1], z - 0.1) for p in corner] + [(cx + p[0], cy + p[1], z + 1.15) for p in corner]
    verts += [(cx + p[2], cy + p[3], z + 1.15) for p in corner] + [(cx + p[2], cy + p[3], z + 0.05) for p in corner]
    renaissance = laid(M.surface("rusticated stone", "#d9bd8c", 0.85, pattern="bricks", scale=3.6, second="#a78a5e", vary=0.2, bump=0.5))
    custom(verts, [(k * m + i, k * m + (i + 1) % m, (k + 1) * m + (i + 1) % m, (k + 1) * m + i) for k in range(3) for i in range(m)], renaissance)
    block(half * 2 + 0.1, 0.06, 0.08, cx, cy - half, z + 1.1, pale)
    block(half * 2 + 0.06, 0.06, 0.06, cx, cy - half, z + 0.58, pale)
    for i in range(5):
        o = -0.6 + i * 0.3
        block(0.16, 0.05, 0.26, cx + o, cy - half, z + 0.7, dark())
        if i != 2:
            block(0.16, 0.05, 0.22, cx + o, cy - half, z + 0.22, dark())
        block(0.16, 0.05, 0.26, cx + half, cy + o, z + 0.7, dark(), 90)
        block(0.16, 0.05, 0.22, cx + half, cy + o, z + 0.22, dark(), 90)
        arch(0.13, 0.4, cx + math.sin(o * 1.6) * r, cy + math.cos(o * 1.6) * r - 0.03, z + 0.1, -math.degrees(o * 1.6), mat=dark("#4d3c2b"), steps=2)
    arch(0.24, 0.44, cx, cy - half, z, frame=pale, edge=0.06)
    # The Alcazaba, its keep and its bell tower.
    tower(2.1, -1.55, 0.95, 2.05)
    tower(1.3, -1.6, 0.72, 1.45)
    tower(0.45, -1.65, 0.6, 1.2, roof=True)
    tower(-2.2, -1.5, 0.75, 1.45, roof=True)
    tower(-2.2, 0.3, 0.62, 1.2, roof=True, windows=False)
    tower(-2.15, 1.75, 0.7, 1.35)
    tower(2.2, 1.8, 0.6, 1.3, roof=True, windows=False)
    tube([(2.1, -1.55, z + 2.0), (2.1, -1.55, z + 2.55)], 0.05, pale, sides=5)
    lathe([(0.16, 0), (0.11, 0.16), (0, 0.24)], M.bronze(), sides=8, at=(2.1, -1.55, z + 2.45))
    # Gardens.
    for tx, ty, h in ((0.45, -0.9, 0.95), (0.8, -0.75, 1.15), (0.2, 0.3, 1.0), (0.18, 0.75, 1.15), (1.7, -0.7, 0.9), (-1.95, 1.0, 1.0), (-0.3, 1.6, 1.0)):
        cypress(tx, ty, z, h, 0.15)
    for i, (tx, ty) in enumerate(((-1.9, -2.35), (-1.45, -2.45), (0.3, -2.4), (0.95, -2.42), (1.7, -2.3))):
        blob((0.24, 0.2, 0.26), (tx, ty, 0.42), M.leaves(("#4b7434", "#5f8a3b")[i % 2]), detail=1, rough=0.35, seed=i)
    done("alhambra")


def curved_wall(rx, ry, start, end, steps, high, low_t, top_t, mat, x=0.0, y=0.0, seed=1):
    """A free-standing wall along part of an oval, thicker at its foot. Angles are in degrees."""
    rnd = random.Random(seed)
    verts, faces = [], []
    for i in range(steps + 1):
        a = math.radians(start + (end - start) * i / steps)
        c, s = math.cos(a), math.sin(a)
        h = high * rnd.uniform(0.97, 1.03)
        for t, zz in ((low_t, -0.3), (top_t, h), (-top_t, h), (-low_t, -0.3)):
            verts.append((x + c * (rx + t), y + s * (ry + t), zz))
    for i in range(steps):
        b = i * 4
        faces += [(b + k, b + 4 + k, b + 5 + k, b + 1 + k) for k in range(3)]
    e = steps * 4
    faces += [(0, 1, 2, 3), (e + 3, e + 2, e + 1, e)]
    return custom(verts, faces, mat)


# https://en.wikipedia.org/wiki/Great_Zimbabwe
# The Great Enclosure: an oval of granite blocks laid without mortar, with a band of chevrons, the solid Conical
# Tower between its walls, and clay houses under thatch.
def great_zimbabwe():
    granite = laid(M.surface("dry granite", "#b8a483", 0.92, pattern="bricks", scale=6, second="#5f5548", vary=0.35, bump=0.7, wear=0.5))
    light = M.surface("chevrons", "#d4c5a8", 0.9, scale=5, vary=0.2, bump=0.2)
    clay = M.plaster("#b9794d")
    straw = M.thatch("#c9a75c")
    ground = M.surface("swept earth", "#b98f5e", 0.97, scale=3, vary=0.35, bump=0.3)
    loop(oval(2.68, 2.55, 26), -0.3, 0.06, ground, ground)
    rx, ry = 2.42, 2.0
    # Gaps for the north, west and front entrances.
    for a, b, n in ((-74, 62, 18), (76, 172, 12), (186, 272, 11)):
        curved_wall(rx, ry, a, b, n, 1.5, 0.27, 0.19, granite, seed=a)
        for e in (a, b):
            r = math.radians(e)
            lathe([(0.29, -0.3), (0.24, 1.55), (0, 1.58)], granite, sides=10, at=(math.cos(r) * rx, math.sin(r) * ry, 0))
    # Two rows of chevrons.
    marks = [k for k in range(-70, 268, 5) if not (59 < k < 79 or 169 < k < 189)]
    for i, k in enumerate(marks):
        a = math.radians(k)
        px, py = math.cos(a) * (rx + 0.21), math.sin(a) * (ry + 0.21)
        turn = math.degrees(math.atan2(math.sin(a) * rx, math.cos(a) * ry)) + 90
        for up in (1.14,):
            s = 1 if i % 2 else -1
            panel([(-0.1, -0.1 * s - 0.035), (0.1, 0.1 * s - 0.035), (0.1, 0.1 * s + 0.035), (-0.1, -0.1 * s + 0.035)], px, py, up + 0.13, light, turn, 0.035)
    for k in range(-60, 60, 15):
        a = math.radians(k)
        block(0.09, 0.09, 0.42, math.cos(a) * rx, math.sin(a) * ry, 1.45, granite, k, 0.6)
    # The passage wall and the Conical Tower.
    curved_wall(1.72, 1.6, -52, 48, 11, 1.15, 0.17, 0.12, granite, seed=9)
    curved_wall(0.95, 0.9, 95, 215, 9, 0.75, 0.13, 0.09, granite, x=-0.55, y=0.75, seed=4)
    lathe([(0.62, -0.3), (0.58, 0.6), (0.49, 1.6), (0.39, 2.4), (0.34, 2.66), (0.2, 2.75), (0, 2.78)], granite, sides=20, at=(0.72, 0.85, 0))
    lathe([(0.32, -0.3), (0.27, 0.8), (0.2, 1.25), (0, 1.3)], granite, sides=12, at=(1.0, -0.1, 0))
    # Houses.
    for i, (x, y, r, h) in enumerate(((-1.3, 0.55, 0.52, 0.62), (-0.4, 1.2, 0.4, 0.55), (-1.15, -0.75, 0.46, 0.58), (0.1, -1.05, 0.5, 0.62), (0.0, 0.1, 0.36, 0.5))):
        lathe([(r * 0.82, 0), (r * 0.82, h), (0, h)], clay, sides=14, at=(x, y, 0.05), smooth=False)
        lathe([(r * 0.7, h), (r * 1.2, h - 0.08), (r * 1.22, h - 0.02), (r * 0.62, h + r * 0.62), (r * 0.12, h + r * 1.12), (0, h + r * 1.35)], straw, sides=14, at=(x, y, 0.05))
        arch(r * 0.42, h * 0.72, x, y - r * 0.8, 0.06, frame=M.plaster("#e2c79a"), edge=0.04, steps=2)
    # Life in the court: cattle, people and a tree.
    tree(-0.45, -1.6, 0.05, 0.36, "#5f8034", 3)
    for x, y, c in ((0.75, -1.05, "#a8432c"), (-0.6, -0.15, "#d9b65a"), (0.95, -1.35, "#3f6c80"), (0.35, -1.45, "#a8432c")):
        person(x, y, 0.05, c, 0.27)
    hide = M.leather("#8a5a38")
    for x, y, t in ((-0.75, -2.36, 0), (0.8, -2.36, 180)):
        with group() as cow:
            block(0.4, 0.17, 0.2, 0, 0, 0.12, hide)
            block(0.14, 0.12, 0.13, 0.26, 0, 0.23, hide)
            for lx in (-0.15, 0.15):
                block(0.06, 0.15, 0.14, lx, 0, 0, hide)
            for s in (-1, 1):
                tube([(0.27, s * 0.05, 0.35), (0.27, s * 0.15, 0.43), (0.27, s * 0.12, 0.54)], [0.022, 0.018, 0.006], M.plaster("#eadfc8"), sides=4)
        moved(cow.parts, (x, y, 0.05), t)
    done("great-zimbabwe")


def peak(x, y, rx, ry, h, mat, seed, sides=20, levels=13):
    """A steep, cracked mountain that leans a little to one side."""
    verts = []
    for k in range(levels):
        f = k / levels
        r = (1 - f) ** 0.62 * (0.8 + 0.2 * (1 - f))
        for i in range(sides):
            a = math.tau * i / sides
            c, s = math.cos(a), math.sin(a)
            crack = mnoise.fractal(V((c * 1.7 + seed * 5.1, s * 1.7, f * 1.6)), 1.0, 2.0, 4)
            k2 = r * (1 + 0.42 * crack)
            verts.append((x + c * rx * k2 - 0.25 * f * rx, y + s * ry * k2, h * f + 0.12 * crack * (k > 0) - 0.3 * (k == 0)))
    verts.append((x - 0.25 * rx, y, h))
    faces = [(k * sides + i, k * sides + (i + 1) % sides, (k + 1) * sides + (i + 1) % sides, (k + 1) * sides + i) for k in range(levels - 1) for i in range(sides)]
    top = (levels - 1) * sides
    faces += [(top + i, top + (i + 1) % sides, top + sides) for i in range(sides)]
    o = custom(verts, faces, mat, smooth=True)
    sharpen(o, 32)
    return o


# https://en.wikipedia.org/wiki/Machu_Picchu
# The town on its ridge above the terraces, with Huayna Picchu behind.
def machu_picchu():
    rock = M.surface("green peak", "#8b8774", 0.95, pattern="thatch", scale=0.55, second="#4a6b2e", vary=0.4, bump=0.9, wear=0.6)
    moss = M.surface("cloud forest", "#48692f", 0.95, pattern="hammered", scale=3, vary=0.55, bump=0.9, wear=0.4)
    grass = M.surface("terrace grass", "#7fa544", 0.95, pattern="hammered", scale=6, vary=0.35, bump=0.5, wear=0.2)
    granite = laid(M.surface("inca granite", "#c3bdaf", 0.9, pattern="bricks", scale=6, second="#6f6a5f", vary=0.3, bump=0.6, wear=0.5))
    straw = M.thatch("#b89a5c")
    # Peaks behind.
    peak(0.8, 1.55, 1.35, 1.1, 6.9, rock, 5)
    peak(-0.7, 1.75, 1.05, 0.9, 4.0, rock, 8)
    peak(1.95, 1.75, 0.8, 0.8, 3.1, rock, 2)
    for i, (x, y, z, r) in enumerate(((0.45, 0.85, 2.0, 0.4), (1.3, 1.0, 1.9, 0.42), (-1.2, 1.55, 1.6, 0.4), (1.9, 1.2, 1.55, 0.36), (-0.1, 1.25, 2.3, 0.36))):
        blob((r, r * 0.8, r), (x, y, z), moss, detail=1, rough=0.4, seed=i)
    # Terraces climb the front of the ridge.
    rnd = random.Random(6)
    steps = 7
    for k in range(steps):
        f = k / (steps - 1)
        rx, ry = 2.68 - 0.72 * f, 2.45 - 1.1 * f
        pts = [(x * rnd.uniform(0.985, 1.015), y) for x, y in oval(rx, ry, 22, 0, 0.2 + 0.45 * f, power=2.8)]
        z = 0.12 + 0.24 * k
        n = len(pts)
        low = [(x * 1.02, y - 0.03, z - 0.3 if k else -0.3) for x, y in pts]
        high = [(x, y, z) for x, y in pts]
        custom(low + high, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], granite)
        custom(high + [(x, y, z - 0.05) for x, y in pts], [tuple(range(n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], grass)
    top = 0.12 + 0.24 * (steps - 1)
    # The long stair up the terraces.
    for k in range(14):
        block(0.3, 0.13, 0.4, -0.35, -2.3 + k * 0.105, -0.2 + k * 0.12, M.plaster("#d9d3c4"))

    def house(x, y, w, d, h, turn=0, roof=True, z=top):
        """Steep stone gables, with thatch on some and others open to the sky."""
        with group() as g:
            block(w, d, h, 0, 0, -0.1, granite)
            if roof:
                gable(w, d, h - 0.1, d * 0.62, over=0.07, mat=straw, end=granite)
            else:
                block(w - 0.14, d - 0.14, 0.02, 0, 0, h - 0.1, dark("#5b6a3c"))
                for s in (-1, 1):
                    plate([(-d / 2, 0), (d / 2, 0), (0, d * 0.6)], 0.09, granite, at=(s * (w / 2 - 0.045), 0, h - 0.1), across=(0, 1, 0), bevel=0)
            for o in (-0.22, 0.22) if w > 0.6 else (0,):
                panel([(-0.06, 0), (0.06, 0), (0.042, 0.24), (-0.042, 0.24)], o, -d / 2, 0.02, dark(), thick=0.02)
        moved(g.parts, (x, y, z), turn)

    house(-1.45, 0.05, 0.75, 0.42, 0.48, 12)
    house(-1.5, 0.62, 0.7, 0.4, 0.48, 6, False)
    house(-1.3, 1.12, 0.66, 0.4, 0.48, 0)
    house(-0.75, 1.3, 0.55, 0.38, 0.46, -8, False)
    house(1.45, 0.0, 0.72, 0.42, 0.48, -14, False)
    house(1.5, 0.55, 0.7, 0.4, 0.5, -8)
    house(0.75, -0.3, 0.62, 0.38, 0.46, 4)
    house(-0.75, -0.42, 0.5, 0.36, 0.44, -6, False)
    # The Temple of the Sun: a curved wall round a rock.
    curve = [math.radians(a) for a in range(-200, 21, 22)]
    verts = [(0.05 + math.cos(a) * r, -0.3 + math.sin(a) * r, zz) for a in curve for r, zz in ((0.36, top - 0.2), (0.33, top + 0.62), (0.25, top + 0.62), (0.25, top))]
    m = len(curve)
    custom(verts, [(b * 4 + k, b * 4 + 4 + k, b * 4 + 5 + k, b * 4 + 1 + k) for b in range(m - 1) for k in range(3)] + [(0, 1, 2, 3), (m * 4 - 1, m * 4 - 2, m * 4 - 3, m * 4 - 4)], granite)
    blob(0.2, (0.05, -0.3, top + 0.05), M.stone("#d3cec2", 5), detail=1, rough=0.3)
    panel([(-0.06, 0), (0.06, 0), (0.045, 0.2), (-0.045, 0.2)], 0.05, -0.65, top + 0.22, dark(), thick=0.03)
    # The hill of the Intihuatana, the stone tied to the sun.
    for i, r in enumerate((0.42, 0.32, 0.22)):
        lathe([(r, 0), (r * 0.94, 0.17), (0, 0.17)], granite, sides=9, at=(0.35, 0.55, top + i * 0.16), smooth=False)
    block(0.17, 0.13, 0.34, 0.35, 0.55, top + 0.46, M.plaster("#ddd8cc"), 20, 0.7)
    # Llamas and visitors on the plaza.
    wool = M.linen("#efe6d4")
    for x, y, t in ((-0.35, 0.3, 30), (-0.6, 0.55, 200), (0.95, 0.35, 100)):
        with group() as g:
            block(0.22, 0.11, 0.12, 0, 0, 0.11, wool)
            block(0.06, 0.06, 0.2, 0.11, 0, 0.18, wool)
            block(0.1, 0.06, 0.06, 0.14, 0, 0.36, wool)
            for lx in (-0.08, 0.08):
                block(0.04, 0.09, 0.12, lx, 0, 0, wool)
        moved(g.parts, (x, y, top), t)
    person(-0.1, 0.05, top, "#b5342c", 0.22)
    done("machu-picchu")


# https://en.wikipedia.org/wiki/Prague_astronomical_clock
# The clock on the tower of the Old Town Hall (https://en.wikipedia.org/wiki/Old_Town_Hall_(Prague)), made much
# larger than life so that its dials can be read from above.
def prague_clock():
    stone = laid(M.surface("tower stone", "#a5937a", 0.88, pattern="bricks", scale=4, second="#6f6250", vary=0.35, bump=0.45, wear=0.5))
    trim = M.plaster("#d9c7a0")
    slate = laid(M.surface("slate", "#3d4450", 0.55, pattern="tiles", scale=5, vary=0.3, bump=0.5))
    pink = M.plaster("#d99a83")
    red = laid(M.roof_tiles("#b0502f", 4))
    gold = M.gold()
    black = M.surface("dial black", "#191a20", 0.4, scale=4, vary=0.15, bump=0.05, wear=0)
    blue = M.surface("dial blue", "#2f6fb0", 0.35, scale=3, vary=0.25, bump=0.05, wear=0)
    block(5.2, 3.6, 0.4, 0, 0.3, -0.3, M.stone("#a79f92", 3))
    # The town hall beside the tower.
    block(2.0, 2.2, 2.6, 1.6, 0.7, 0.1, pink)
    gable(2.0, 2.2, 2.7, 1.15, (1.6, 0.7), 0.1, "y", red, pink)
    block(1.15, 1.9, 2.1, -1.75, 0.75, 0.1, M.plaster("#e3cf9e"))
    gable(1.15, 1.9, 2.2, 0.85, (-1.75, 0.75), 0.1, "y", red, M.plaster("#e3cf9e"))
    for z in (0.45, 1.25, 1.95):
        for x in (1.05, 1.6, 2.15):
            if z < 0.5:
                arch(0.36, 0.62, x, -0.4, 0.12, frame=trim, edge=0.06)
            else:
                block(0.36, 0.06, 0.52, x, -0.4, z, trim)
                block(0.26, 0.1, 0.42, x, -0.4, z + 0.05, dark("#33424f"))
        for y in (0.1, 0.7, 1.3):
            block(0.36, 0.06, 0.52, 2.6, y, z, trim, 90)
            block(0.26, 0.1, 0.42, 2.6, y, z + 0.05, dark("#33424f"), 90)
    for z in (0.5, 1.35):
        for x in (-2.0, -1.5):
            block(0.32, 0.06, 0.5, x, -0.2, z, trim)
            block(0.22, 0.1, 0.4, x, -0.2, z + 0.05, dark("#33424f"))
    # The tower.
    w, front = 1.9, -0.75
    cy = front + w / 2
    block(w, w, 5.6, -0.25, cy, 0.1, stone)
    for z in (3.75, 5.55):
        block(w + 0.14, w + 0.14, 0.12, -0.25, cy, z, trim)
    for sx in (-1, 1):
        for sy in (-1, 1):
            block(0.24, 0.24, 5.6, -0.25 + sx * w / 2, cy + sy * w / 2, 0.1, stone)
    for turn, dx, dy in ((0, 0, -1), (90, 1, 0), (-90, -1, 0)):
        a = math.radians(turn)
        x, y = -0.25 + dx * w / 2, cy + dy * w / 2
        for o in (-0.36, 0.36):
            arch(0.34, 0.95, x + o * math.cos(a), y + o * math.sin(a), 4.05, turn, 0.6, frame=trim, edge=0.06)
        disc(0.31, x, y, 5.25, gold, turn, 0.06, 16)
        disc(0.26, x, y, 5.25, black, turn, 0.08, 16)
        for hx, hz in ((0.0, 0.2), (0.14, 0.06)):
            t = 0.022
            panel([(-t, -t), (t, -t), (hx + t, hz), (hx - t, hz)], x, y, 5.25, gold, turn, 0.1)
    # The gallery and the steep roof with four turrets.
    block(w + 0.34, w + 0.34, 0.34, -0.25, cy, 5.67, stone, bevel=0.02)
    crown(w + 0.34, w + 0.34, -0.25, cy, 6.0, 7, trim, 0.14, 0.13)
    block(1.45, 1.45, 0.5, -0.25, cy, 6.0, stone)
    hip(1.45, 1.45, 6.5, 1.75, slate, -0.25, cy, 0.1)
    finial(-0.25, cy, 8.2, 0.7, r=0.12)
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = -0.25 + sx * 0.88, cy + sy * 0.88
            lathe([(0.12, 5.3), (0.23, 5.65), (0.23, 6.6), (0.28, 6.62), (0, 7.55)], slate, sides=8, at=(x, y, 0), smooth=False)
            lathe([(0.24, 5.65), (0.24, 6.58)], stone, sides=8, at=(x, y, 0), smooth=False)
            finial(x, y, 7.48, 0.4)
    # The clock house, two dials one above the other.
    cx, f = -0.25, front - 0.3
    block(1.62, 0.5, 3.5, cx, front - 0.05, 0.1, trim)
    for s in (-1, 1):
        block(0.16, 0.2, 3.7, cx + s * 0.8, f, 0.1, stone)
        finial(cx + s * 0.8, f, 3.78, 0.5, stone, 0.12)
    custom([(cx - 0.9, f - 0.1, 3.58), (cx + 0.9, f - 0.1, 3.58), (cx + 0.9, front + 0.1, 4.0), (cx - 0.9, front + 0.1, 4.0), (cx - 0.9, front + 0.1, 3.58), (cx + 0.9, front + 0.1, 3.58)], [(0, 1, 2, 3), (0, 3, 4), (1, 5, 2), (0, 4, 5, 1)], slate)
    up = 2.12
    disc(0.75, cx, f, up, gold, thick=0.05, sides=28)
    disc(0.71, cx, f, up, black, thick=0.07, sides=28)
    for i in range(24):
        a = math.tau * i / 24
        c, s = math.cos(a), math.sin(a)
        panel([(c * 0.61 - s * 0.02, s * 0.61 + c * 0.02), (c * 0.61 + s * 0.02, s * 0.61 - c * 0.02), (c * 0.68 + s * 0.02, s * 0.68 - c * 0.02), (c * 0.68 - s * 0.02, s * 0.68 + c * 0.02)], cx, f, up, gold, thick=0.085)
    disc(0.57, cx, f, up, gold, thick=0.08, sides=24)
    disc(0.54, cx, f, up, blue, thick=0.095, sides=24)
    # Dawn, dusk and night at the foot of the dial.
    low = lambda r, a0, a1, n=8: [(r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
    panel(low(0.53, 200, 340), cx, f, up, M.surface("dial orange", "#c8622d", 0.4, scale=3, vary=0.2, bump=0.05, wear=0), thick=0.105)
    panel(low(0.53, 222, 318), cx, f, up, black, thick=0.115)
    disc(0.13, cx, f, up, M.surface("dial earth", "#6fb0dd", 0.4, scale=3, vary=0.2, bump=0.05, wear=0), thick=0.12, sides=12)
    # The zodiac ring sits off centre.
    zx, zz = cx + 0.1, up + 0.13
    ring = [(math.cos(math.tau * i / 20), math.sin(math.tau * i / 20)) for i in range(20)]
    y = f - 0.14
    rows = [(0.36, y + 0.06), (0.36, y), (0.27, y), (0.27, y + 0.06)]
    custom([(zx + c * r, yy, zz + s * r) for r, yy in rows for c, s in ring], [(k * 20 + i, k * 20 + (i + 1) % 20, (k + 1) * 20 + (i + 1) % 20, (k + 1) * 20 + i) for k in range(3) for i in range(20)], gold)
    for angle, long, end in ((62, 0.6, gold), (150, 0.45, M.steel("#dfe3e8"))):
        a = math.radians(angle)
        c, s = math.cos(a), math.sin(a)
        t = 0.022
        panel([(-c * 0.12 - s * t, -s * 0.12 + c * t), (-c * 0.12 + s * t, -s * 0.12 - c * t), (c * long + s * t, s * long - c * t), (c * long - s * t, s * long + c * t)], cx, f, up, gold, thick=0.17)
        disc(0.085, cx + c * long * 0.72, f, up + s * long * 0.72, end, thick=0.2, sides=10)
    # The calendar below it, with twelve round pictures.
    low_z = 0.82
    disc(0.6, cx, f, low_z, gold, thick=0.05, sides=24)
    disc(0.56, cx, f, low_z, M.surface("calendar", "#d8b25a", 0.45, 0.4, scale=8, vary=0.4, bump=0.2, wear=0), thick=0.07, sides=24)
    for i in range(12):
        a = math.tau * i / 12
        disc(0.085, cx + math.cos(a) * 0.4, f, low_z + math.sin(a) * 0.4, (blue, M.plaster("#a9402f"))[i % 2], thick=0.09, sides=8)
    disc(0.2, cx, f, low_z, blue, thick=0.09, sides=12)
    disc(0.12, cx, f, low_z, M.plaster("#f0ead8"), thick=0.11, sides=8)
    # Windows of the Apostles, the golden rooster and the four figures.
    for s in (-1, 1):
        arch(0.28, 0.44, cx + s * 0.3, f, 3.0, frame=stone, edge=0.04, mat=blue, thick=0.06)
        for z in (1.6, 0.42):
            x = cx + s * 0.8
            block(0.2, 0.2, 0.06, x, f - 0.17, z - 0.06, trim)
            person(x, f - 0.17, z, ("#7d3b34", "#d8d2c4", "#2f5b70", "#b98a35")[(s > 0) + 2 * (z < 1)], 0.46)
    lathe([(0, 0), (0.07, 0.05), (0.08, 0.14), (0.03, 0.2), (0.05, 0.27), (0, 0.32)], gold, sides=6, at=(cx, f - 0.02, 3.5))
    # The crowd that comes for the hour.
    for i, (x, y) in enumerate(((-1.35, -1.5), (-0.7, -1.5), (0.1, -1.5), (0.75, -1.35), (1.35, -1.25), (-1.95, -1.2))):
        person(x, y + 0.1, 0.1, ("#7d3b34", "#3f5d7a", "#c9a455", "#5f7a45")[i % 4], 0.3)
    done("prague-clock")


ALL = {
    "wonders/house-of-wisdom": house_of_wisdom,
    "wonders/notre-dame": notre_dame,
    "wonders/alhambra": alhambra,
    "wonders/great-zimbabwe": great_zimbabwe,
    "wonders/machu-picchu": machu_picchu,
    "wonders/prague-clock": prague_clock,
}
