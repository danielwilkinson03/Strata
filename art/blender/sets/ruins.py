"""A settlement its people left long ago, which rewards the first explorer to reach it. In tile units."""
import math
import random

import materials as M
from kit import blob, box, group, lathe, moved, save, tube
from works import floor, thin


def broken_wall(a, b, high, stone, rnd, thick=0.34):
    """Blocks from a to b, whose top has crumbled into steps."""
    (ax, ay), (bx, by) = a, b
    long = math.hypot(bx - ax, by - ay)
    turn = math.degrees(math.atan2(by - ay, bx - ax))
    n = max(2, round(long / 0.8))
    for k in range(n):
        t = (k + 0.5) / n
        h = max(0.35, high * (0.45 + 0.55 * abs(math.cos(t * 2.6 + rnd.uniform(-0.4, 0.4)))))
        box((long / n * 0.97, thick, h + 0.3), (ax + (bx - ax) * t, ay + (by - ay) * t, (h - 0.3) / 2), stone,
            turn=(rnd.uniform(-3, 3), 0, turn), bevel=0.05)


def ruins():
    rnd = random.Random(4)
    stone = M.stone("#b3a283", 3)
    clay = M.surface("old clay", "#b98d5f", 0.97, scale=3, vary=0.4, bump=0.6, wear=0.8)
    timber = M.wood("#5a4634")
    moss = M.surface("moss", "#6c7d3a", 1.0, scale=4, vary=0.45, bump=0.7, wear=0)
    earth = M.surface("dry ground", "#97815a", 0.98, scale=2.2, vary=0.4, bump=0.4, wear=0)
    dark = M.surface("deep shade", "#17130f", 1.0, pattern="plain", vary=0, wear=0)
    floor(5.4, 5.2, (0, 0), earth)

    # Three houses without roofs. The largest still has a doorway and two beams.
    with group() as g:
        broken_wall((-1.7, 1.4), (1.7, 1.4), 2.5, stone, rnd)
        broken_wall((-1.7, 1.4), (-1.7, -1.4), 2.1, stone, rnd)
        broken_wall((1.7, 1.4), (1.7, -1.4), 1.5, stone, rnd)
        broken_wall((-1.7, -1.4), (-0.5, -1.4), 1.6, stone, rnd)
        for x in (-0.45, 0.55):
            box((0.3, 0.42, 2.2), (x, -1.4, 0.85), stone, bevel=0.04)
        box((1.5, 0.46, 0.32), (0.05, -1.4, 2.08), stone, turn=(0, 3, 0), bevel=0.04)
        tube([(-1.7, 0.4, 1.75), (1.65, 0.2, 1.15)], 0.1, timber, sides=5)
        tube([(-0.9, 1.3, 2.2), (0.7, -0.8, 0.1)], 0.1, timber, sides=5)
    moved(g.parts, (-1.6, 1.9, 0), 12)
    with group() as g:
        broken_wall((-1.2, 1.0), (1.2, 1.0), 1.7, clay, rnd, 0.42)
        broken_wall((-1.2, 1.0), (-1.2, -1.0), 1.2, clay, rnd, 0.42)
        broken_wall((1.2, 1.0), (1.2, -0.3), 1.0, clay, rnd, 0.42)
    moved(g.parts, (2.9, 0.9, 0), -24)
    with group() as g:
        broken_wall((-1.0, 0.8), (1.0, 0.8), 1.1, clay, rnd, 0.42)
        broken_wall((-1.0, 0.8), (-1.0, -0.9), 1.4, clay, rnd, 0.42)
    moved(g.parts, (-3.2, -2.2, 0), 30)

    # A dry well, a fallen pillar and one that still stands.
    lathe([(0.62, -0.2), (0.62, 0.55), (0.42, 0.55), (0.42, 0.3)], stone, sides=12, at=(0.7, -2.0, 0), smooth=False)
    lathe([(0.43, 0.32), (0, 0.32)], dark, sides=12, at=(0.7, -2.0, 0))
    lathe([(0.42, -0.2), (0.42, 0.15), (0.3, 0.2), (0.26, 2.7), (0.4, 2.85), (0.4, 3.05), (0, 3.05)], stone, sides=9, at=(2.6, -2.6, 0))
    for k, x in enumerate((-1.5, -0.62)):
        lathe([(0, -0.4), (0.28, -0.4), (0.28, 0.4), (0, 0.4)], stone, sides=9, at=(x, -3.7 - k * 0.12, 0.2), axis=(1, -0.15, 0))
    # Pots nobody came back for.
    pot = M.surface("old pot", "#a8562f", 0.85, scale=5, vary=0.3)
    for x, y, s in ((1.75, -1.2, 1.0), (2.1, -0.95, 0.75)):
        lathe([(0.12 * s, 0), (0.3 * s, 0.3 * s), (0.14 * s, 0.6 * s), (0.18 * s, 0.68 * s), (0, 0.6 * s)], pot, sides=8, at=(x, y, 0.05))
    # Rubble and green that has crept over it.
    for x, y, s in ((0.6, 3.6, 0.5), (-3.9, 0.2, 0.45), (3.9, -1.1, 0.4), (-0.4, 0.2, 0.42), (1.5, 2.6, 0.5)):
        thin(blob((s, s * 0.8, s * 0.6), (x, y, 0.08), stone, detail=1, rough=0.4, seed=round(x * 7), flat=0.3), 0.7)
    for x, y, z, s in ((-3.2, 2.9, 0.1, 0.75), (-1.0, 3.4, 0.5, 0.6), (3.7, 1.9, 0.2, 0.65), (-4.0, -2.8, 0.1, 0.6), (2.9, -2.3, 0.02, 0.45)):
        thin(blob((s, s * 0.8, s * 0.65), (x, y, z), moss, detail=1, rough=0.45, scale=2, seed=round(y * 5)), 0.8)
    save("improvements/ruins", texture=512, limit=1500, samples=32, info={"drape": 1})


ALL = {"improvements/ruins": ruins}
