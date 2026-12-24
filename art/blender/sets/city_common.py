"""Parts every city shares: the paved square and town walls. In tile units."""
import math
import random

import materials as M
from kit import box, custom, lathe, save


def square():
    rnd = random.Random(3)
    paving = M.surface("paving", "#b3a486", 0.92, pattern="stone", scale=1.5, vary=0.35, bump=0.5, wear=0.5)
    earth = M.surface("trodden earth", "#a18a62", 0.97, scale=2.5, vary=0.4, bump=0.3)
    n = 36

    def ring(r, z, wobble):
        return [(math.cos(k / n * math.tau) * r * (1 + rnd.uniform(-wobble, wobble)), math.sin(k / n * math.tau) * r * (1 + rnd.uniform(-wobble, wobble)), z) for k in range(n)]

    inner, mid, outer = ring(3.7, 0.1, 0.0), ring(3.8, 0.06, 0.0), ring(7.6, 0.05, 0.05)
    far = [(x * 1.07, y * 1.07, -0.3) for x, y, _ in outer]
    custom(inner, [tuple(range(n))], paving)
    for a, b, mat in ((inner, mid, paving), (mid, outer, earth), (outer, far, earth)):
        custom(a + b, [(k, n + k, n + (k + 1) % n, (k + 1) % n) for k in range(n)], mat)
    save("cities/square", texture=512, limit=500, samples=24)


def walls():
    stone = M.stone("#b9ab8d", 2.2)
    r = 8.55
    corners = [(math.sin(k / 6 * math.tau) * r, math.cos(k / 6 * math.tau) * r) for k in range(6)]
    for k in range(6):
        (x1, y1), (x2, y2) = corners[k], corners[(k + 1) % 6]
        long, turn = math.hypot(x2 - x1, y2 - y1), math.degrees(math.atan2(y2 - y1, x2 - x1))
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        box((long, 0.55, 3.2), (mx, my, -0.05), stone, turn=(0, 0, turn), bevel=0)
        for i in range(9):
            t = (i + 0.5) / 9
            ox, oy = mx / r * 0.18, my / r * 0.18
            box((0.42, 0.22, 0.34), (x1 + (x2 - x1) * t + ox, y1 + (y2 - y1) * t + oy, 1.7), stone, turn=(0, 0, turn), bevel=0)
        lathe([(0.85, -1.8), (0.78, 1.9), (0.98, 2.05), (0.98, 2.4), (0.8, 2.4), (0.8, 2.2), (0, 2.2)], stone, sides=10, at=(x1, y1, 0), smooth=False)
        if k in (2, 5):
            # A gate, with the country's colours above it.
            for s in (-1, 1):
                a = math.radians(turn)
                box((0.8, 1.0, 3.8), (mx + math.cos(a) * 0.95 * s, my + math.sin(a) * 0.95 * s, 0.15), stone, turn=(0, 0, turn), bevel=0)
            box((1.2, 0.7, 1.3), (mx, my, 0.55), M.wood("#4b3220"), turn=(0, 0, turn), bevel=0)
            box((0.9, 0.8, 0.45), (mx, my, 1.45), M.main_cloth(), turn=(0, 0, turn), bevel=0)
    save("cities/walls", texture=1024, limit=1900, samples=32)


ALL = {"cities/square": square, "cities/walls": walls}
