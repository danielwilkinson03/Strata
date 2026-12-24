"""Shapes that several city styles use. In tile units. This file makes no models of its own."""
import math

import materials as M
from kit import V, box, custom, plate

DARK = "#2a2420"


def dark(colour=DARK):
    return M.surface(f"opening {colour}", colour, 0.55, pattern="planks", scale=5, bump=0.4)


def pane(x, y, z, w, h, mat, face="-y", deep=0.05, top=1.0):
    """A door, window or panel standing just proud of a wall, without the back that nobody sees.

    top narrows the upper edge, for sloping doorways.
    """
    out = V({"-y": (0, -1, 0), "y": (0, 1, 0), "x": (1, 0, 0), "-x": (-1, 0, 0)}[face])
    side = V((0, 0, 1)).cross(out)
    c = V((x, y, z))
    flat = [side * -w / 2 + V((0, 0, -h / 2)), side * w / 2 + V((0, 0, -h / 2)), side * w / 2 * top + V((0, 0, h / 2)), side * -w / 2 * top + V((0, 0, h / 2))]
    back, front = [c + p - out * deep for p in flat], [c + p + out * deep / 2 for p in flat]
    return custom(back + front, [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat)


def gable_wall(w, d, z, rise, mat, at=(0, 0), along="x"):
    """The solid filling under a pitched roof. The ridge runs along x or y."""
    h, l = (d, w) if along == "x" else (w, d)
    return plate([(-h / 2, 0), (h / 2, 0), (0, rise)], l, mat, at=(*at, z), across=(0, 1, 0) if along == "x" else (1, 0, 0), bevel=0)


def hip(w, d, z, rise, mat, at=(0, 0), over=0.15, ridge=None):
    """A roof that slopes on all four sides. ridge is the length left at the top."""
    x0, y0 = at
    a, b = w / 2 + over, d / 2 + over
    r = (max(w - d, 0) if ridge is None else ridge) / 2
    t = 0.08
    low = [(-a, -b), (a, -b), (a, b), (-a, b)]
    verts = [(x0 + x, y0 + y, z) for x, y in low] + [(x0 + x, y0 + y, z + t) for x, y in low]
    verts += [(x0 - r - 0.02, y0, z + rise), (x0 + r + 0.02, y0, z + rise)]
    faces = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (3, 2, 1, 0)]
    return custom(verts, faces + [(4, 5, 9, 8), (5, 6, 9), (6, 7, 8, 9), (7, 4, 8)], mat)


def parapet(w, d, z, mat, at=(0, 0), high=0.2, thick=0.1):
    """A low wall round a flat roof or balcony."""
    for s in (-1, 1):
        box((w, thick, high), (at[0], at[1] + s * (d - thick) / 2, z + high / 2), mat, bevel=0)
        box((thick, d - 2 * thick, high), (at[0] + s * (w - thick) / 2, at[1], z + high / 2), mat, bevel=0)


def stairs(w, y0, y1, z0, z1, mat, steps=5, x=0.0):
    """Steps climbing from y0 at the front to y1, as one solid piece."""
    outline = [(y1, z0), (y0, z0)]
    for i in range(steps):
        y, up = y0 + (y1 - y0) * i / steps, z0 + (z1 - z0) * (i + 1) / steps
        outline += [(y, up), (y0 + (y1 - y0) * (i + 1) / steps, up)]
    verts = [(x + s * w / 2, y, z) for s in (-1, 1) for y, z in outline]
    n = len(outline)
    sides = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return custom(verts, [*sides, tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))], mat)


def banner(x, y, z, high=1.4, wide=0.42):
    """A hanging cloth in the country's colours. z is its top."""
    w = wide / 2
    plate([(-w, 0), (w, 0), (w, -high * 0.82), (0, -high), (-w, -high * 0.82)], 0.03, M.main_cloth(), at=(x, y, z), bevel=0)
    plate([(-w, -0.16), (w, -0.16), (w, -0.34), (-w, -0.34)], 0.05, M.trim_cloth(), at=(x, y, z), bevel=0)


def rotated(points, degrees):
    a = math.radians(degrees)
    return [(x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)) for x, y in points]
