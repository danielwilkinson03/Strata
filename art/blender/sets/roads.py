"""Bridges that carry roads and railways over rivers. In tile units, along X, with the water at z = 0."""
import math

import materials as M
from kit import box, custom, save, tube

HALF = 4.5
WIDE = 0.98


def deck_height(x, top=1.5, end=0.35):
    """A gentle hump that runs down into both banks."""
    t = min(1.0, abs(x) / HALF)
    return end + (top - end) * (1 - t**2.4)


def side_wall(y, arches, mat, facing):
    """One face of the bridge, with openings for the water. arches: (middle, half width, height)."""
    n = 36
    verts, faces = [], []
    for k in range(n + 1):
        x = -HALF + 2 * HALF * k / n
        low = -0.9
        for mid, wide, high in arches:
            if abs(x - mid) < wide:
                low = max(low, high * math.sqrt(max(0.0, 1 - ((x - mid) / wide) ** 2)) - 0.15)
        verts += [(x, y, low), (x, y, max(low + 0.12, deck_height(x)))]
    for k in range(n):
        a = k * 2
        faces.append((a, a + 2, a + 3, a + 1))
    return custom(verts, faces, mat, facing=(0, facing, 0))


def vault(arches, mat):
    """The underside of each arch, seen from the river."""
    for mid, wide, high in arches:
        n = 8
        verts, faces = [], []
        for k in range(n + 1):
            a = math.pi * k / n
            x, z = mid - math.cos(a) * wide, math.sin(a) * high - 0.15
            verts += [(x, -WIDE, z), (x, WIDE, z)]
        for k in range(n):
            faces.append((k * 2, k * 2 + 1, k * 2 + 3, k * 2 + 2))
        custom(verts, faces, mat, smooth=True, facing=(0, 0, -1))


def strip(y0, y1, lift, mat, n=12):
    """A surface that follows the hump."""
    verts, faces = [], []
    for k in range(n + 1):
        x = -HALF + 2 * HALF * k / n
        z = deck_height(x) + lift
        verts += [(x, y0, z), (x, y1, z)]
    for k in range(n):
        faces.append((k * 2, k * 2 + 1, k * 2 + 3, k * 2 + 2))
    return custom(verts, faces, mat, smooth=True, facing=(0, 0, 1))


def bridge():
    # After Roman stone bridges such as the Pons Fabricius: https://en.wikipedia.org/wiki/Pons_Fabricius
    stone = M.surface("bridge stone", "#b7a88c", 0.88, pattern="bricks", scale=2.2, second="#8d8069", vary=0.3, bump=0.6)
    paving = M.surface("bridge paving", "#a3937a", 0.92, pattern="stone", scale=3.0, vary=0.3, bump=0.5)
    arches = [(-1.45, 1.15, 1.0), (1.45, 1.15, 1.0)]
    side_wall(-WIDE, arches, stone, -1)
    side_wall(WIDE, arches, stone, 1)
    vault(arches, stone)
    strip(-WIDE, WIDE, 0, paving)
    n = 12
    for side in (-1, 1):
        # Parapets, in short straight lengths along the hump.
        for k in range(n):
            x0, x1 = (-HALF + 2 * HALF * (k + j) / n for j in (0, 1))
            z0, z1 = deck_height(x0), deck_height(x1)
            tilt = -math.degrees(math.atan2(z1 - z0, x1 - x0))
            box((math.hypot(x1 - x0, z1 - z0) + 0.03, 0.2, 0.34), ((x0 + x1) / 2, side * WIDE, (z0 + z1) / 2 + 0.15), stone, turn=(0, tilt, 0), bevel=0)
        # Pointed piers that part the stream.
        y = side * (WIDE + 0.02)
        tip = side * (WIDE + 0.6)
        custom([(-0.3, y, -0.8), (0.3, y, -0.8), (0, tip, -0.8), (-0.3, y, 0.75), (0.3, y, 0.75), (0, tip, 0.6), (0, y, 1.1)],
               [(0, 2, 5, 3), (2, 1, 4, 5), (3, 5, 6), (5, 4, 6)] if side < 0 else [(0, 3, 5, 2), (2, 5, 4, 1), (3, 6, 5), (5, 6, 4)], stone)
    save("improvements/bridge", texture=512, limit=900, samples=32)


def rail_bridge():
    # An iron truss on stone piers, like those built from the 1840s on: https://en.wikipedia.org/wiki/Truss_bridge
    stone = M.surface("pier stone", "#9c9484", 0.88, pattern="bricks", scale=2.2, second="#756e60", vary=0.3, bump=0.6)
    iron = M.surface("painted iron", "#5d3a30", 0.55, metal=0.4, scale=4, vary=0.3, bump=0.2)
    wood = M.wood("#4c3828")
    steel = M.surface("rail steel", "#b4b8bc", 0.3, metal=0.8, vary=0.1, wear=0)
    top = 1.25
    for x in (-2.75, 2.75):
        box((0.7, 2.3, 2.3), (x, 0, 0.0), stone, bevel=0, taper=0.86)
    for x in (-4.0, 4.0):
        # Ramps of masonry into the banks.
        s = 1 if x > 0 else -1
        a, b = (x - s * 1.0, x + s * 1.1)
        w = WIDE
        v = [(a, -w, -0.9), (b, -w, -0.9), (b, w, -0.9), (a, w, -0.9), (a, -w, top - 0.12), (b, -w, 0.4), (b, w, 0.4), (a, w, top - 0.12)]
        f = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)]
        custom(v, f if s > 0 else [tuple(reversed(q)) for q in f], stone)
    box((6.2, 1.7, 0.16), (0, 0, top - 0.12), iron, bevel=0)
    for k in range(17):
        x = -4.6 + k * 0.575
        z = top if abs(x) < 3.05 else top - (abs(x) - 3.05) * 0.4
        box((0.2, 1.36, 0.1), (x, 0, z), wood, bevel=0)
    for y in (-0.42, 0.42):
        tube([(-4.9, y, top - 0.62), (-3.0, y, top + 0.1), (3.0, y, top + 0.1), (4.9, y, top - 0.62)], 0.06, steel, sides=4)
    for y in (-0.92, 0.92):
        high = top + 1.15
        tube([(-3.05, y, top), (-2.1, y, high), (2.1, y, high), (3.05, y, top)], 0.09, iron, sides=4)
        tube([(-3.05, y, top), (3.05, y, top)], 0.09, iron, sides=4)
        for k in range(4):
            x = -2.1 + k * 1.4
            tube([(x, y, top), (x, y, high)], 0.06, iron, sides=4)
            if k < 3:
                tube([(x, y, high if k % 2 else top), (x + 1.4, y, top if k % 2 else high)], 0.05, iron, sides=4)
    save("improvements/rail-bridge", texture=512, limit=1200, samples=32)


ALL = {"improvements/bridge": bridge, "improvements/rail-bridge": rail_bridge}
