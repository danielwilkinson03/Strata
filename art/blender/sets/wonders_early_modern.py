"""Wonders from Florence Cathedral to the Crystal Palace. In tile units."""
import math

import materials as M
from city_mediterranean import gable
from kit import blob, custom, group, lathe, moved, tube
from landmark_parts import (
    arch,
    block,
    cypress,
    dark,
    disc,
    done,
    finial,
    hip,
    laid,
    loop,
    onion,
    oval,
    palm,
    panel,
    person,
    sheet,
    swept_roof,
    tree,
)


def prism(sides, r, low, high, mat, x=0.0, y=0.0, turn=0.0, top=None, stretch=1.0):
    """An upright block with any number of sides. turn is in degrees."""
    top = r if top is None else top
    ring = lambda rr, z: [(x + rr * math.cos(math.radians(turn) + math.tau * i / sides), y + stretch * rr * math.sin(math.radians(turn) + math.tau * i / sides), z) for i in range(sides)]
    n = sides
    return custom(ring(r, low) + ring(top, high), [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))], mat)


# https://en.wikipedia.org/wiki/Florence_Cathedral
def florence_cathedral():
    marble = laid(M.surface("florence marble", "#f0e9db", 0.6, pattern="windows", scale=1.5, second="#58775f", vary=0.1, bump=0, wear=0.2), 0.045)
    white = M.surface("white marble", "#f3ecdf", 0.6, pattern="plain", scale=2, vary=0.1, wear=0.2)
    green = M.surface("prato green", "#4f7058", 0.6, scale=4, vary=0.2, bump=0.1)
    pink = M.surface("siena pink", "#c98a79", 0.6, scale=4, vary=0.2, bump=0.1)
    red = laid(M.roof_tiles("#bf5630", 4.5))
    glass = dark("#2b3444")
    with group() as church:
        block(3.0, 5.4, 0.4, 0, 0.1, -0.3, M.stone("#b9b1a2", 3))
        cy, r = 1.15, 1.22
        # The front: three doors under gables, a round window and four piers.
        front = -2.35
        block(2.1, 0.5, 1.55, 0, front + 0.25, 0.1, marble)
        block(1.02, 0.5, 2.35, 0, front + 0.25, 0.1, marble)
        gable(1.02, 0.5, 2.45, 0.3, (0, front + 0.25), 0.05, "y", white, marble)
        for x, w, h in ((-0.74, 0.34, 0.62), (0, 0.42, 0.78), (0.74, 0.34, 0.62)):
            arch(w, h, x, front, 0.1, point=0.5, frame=pink, edge=0.09, mat=M.bronze("#7a5a34"))
            panel([(-w * 0.85, 0), (w * 0.85, 0), (0, w * 1.0)], x, front, 0.16 + h, white, thick=0.07)
            disc(w * 0.2, x, front, 0.18 + h + w * 0.3, M.gold(), thick=0.09, sides=8)
        disc(0.33, 0, front, 1.92, pink, thick=0.05, sides=20)
        disc(0.25, 0, front, 1.92, glass, thick=0.07, sides=16)
        for x in (-0.74, 0.74):
            disc(0.17, x, front, 1.32, pink, thick=0.05, sides=14)
            disc(0.12, x, front, 1.32, glass, thick=0.07, sides=12)
        for x, h in ((-1.05, 1.75), (-0.46, 2.6), (0.46, 2.6), (1.05, 1.75)):
            block(0.17, 0.2, h, x, front + 0.03, 0.1, white)
            for z in (0.5, 0.95, 1.4, 1.95):
                if z < h - 0.2:
                    block(0.1, 0.22, 0.26, x, front + 0.03, z, green if z in (0.5, 1.4) else pink)
        block(2.16, 0.12, 0.1, 0, front, 1.6, white)
        # The nave and its aisles.
        y0, y1 = front + 0.5, cy - 0.5
        mid, long = (y0 + y1) / 2, y1 - y0
        block(2.0, long, 1.3, 0, mid, 0.1, marble)
        block(0.96, long, 2.15, 0, mid, 0.1, marble)
        for s in (-1, 1):
            custom(
                [(s * 1.05, y0, 1.42), (s * 1.05, y1, 1.42), (s * 0.46, y1, 1.75), (s * 0.46, y0, 1.75), (s * 1.05, y0, 1.34), (s * 1.05, y1, 1.34)],
                [(0, 1, 2, 3), (4, 5, 1, 0)],
                red,
            )
            block(0.06, long, 0.08, s * 1.02, mid, 1.3, white)
            block(0.06, long, 0.08, s * 0.5, mid, 2.18, white)
            for y in (-1.45, -0.75, -0.05):
                arch(0.2, 0.75, s * 1.0, y, 0.4, 90 * s, 0.5, mat=glass, frame=pink, edge=0.05)
                disc(0.13, s * 0.48, y, 1.98, white, 90 * s, 0.03, 12)
                disc(0.09, s * 0.48, y, 1.98, glass, 90 * s, 0.045, 10)
            for y in (-1.1, -0.4):
                block(0.12, 0.14, 1.25, s * 1.02, y, 0.1, white)
        gable(0.96, long, 2.24, 0.34, (0, mid), 0.07, "y", red, white)
        # The eight-sided drum with its round windows.
        prism(8, r * 1.08, 0.1, 2.05, marble, 0, cy, 22.5)
        prism(8, r * 1.12, 2.05, 2.15, white, 0, cy, 22.5)
        prism(8, r * 1.0, 2.1, 2.85, marble, 0, cy, 22.5)
        prism(8, r * 1.1, 2.82, 2.97, white, 0, cy, 22.5)
        flat = r * math.cos(math.pi / 8)
        for k in range(8):
            a = math.tau * k / 8
            x, y = math.sin(a) * flat, cy - math.cos(a) * flat
            disc(0.25, x, y, 2.48, white, math.degrees(a), 0.04, 14)
            disc(0.18, x, y, 2.48, glass, math.degrees(a), 0.06, 12)
        # Brunelleschi's dome: eight curved faces and eight white ribs.
        curve = []
        for i in range(8):
            t = math.radians(66) * i / 7
            curve.append((r * 1.02 * (math.cos(t) * 1.6 - 0.6), 2.96 + r * 1.6 * math.sin(t) * 0.98))
        curve = [(max(q, 0.2), z) for q, z in curve]
        n = 8
        verts = [(q * math.cos(math.radians(22.5 + 45 * k)), cy + q * math.sin(math.radians(22.5 + 45 * k)), z) for q, z in curve for k in range(n)]
        custom(verts, [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(7) for k in range(n)], red)
        for k in range(8):
            a = math.radians(22.5 + 45 * k)
            tube([(math.cos(a) * (q + 0.02), cy + math.sin(a) * (q + 0.02), z) for q, z in curve], [0.06] * 6 + [0.05, 0.045], white, sides=4, caps=False)
        top = curve[-1][1]
        prism(8, 0.34, top - 0.05, top + 0.08, white, 0, cy, 22.5)
        prism(8, 0.2, top + 0.08, top + 0.62, white, 0, cy, 22.5)
        for k in range(8):
            a = math.tau * k / 8
            arch(0.08, 0.4, math.sin(a) * 0.185, cy - math.cos(a) * 0.185, top + 0.14, math.degrees(a), mat=glass, steps=2, thick=0.02)
        lathe([(0.27, 0), (0.27, 0.05), (0.03, 0.42), (0, 0.42)], white, sides=8, at=(0, cy, top + 0.6), smooth=False)
        lathe([(0, -0.1), (0.1, -0.03), (0.1, 0.05), (0, 0.12)], M.gold(), sides=8, at=(0, cy, top + 1.1))
        block(0.03, 0.03, 0.26, 0, cy, top + 1.18, M.gold())
        block(0.15, 0.03, 0.03, 0, cy, top + 1.3, M.gold())
        # Three arms with half domes, and the small round chapels between them.
        for a in (90, 0, 180):
            x, y = math.cos(math.radians(a)) * 0.95, cy + math.sin(math.radians(a)) * 0.95
            prism(8, 0.82, -0.3, 1.45, marble, x, y, 22.5)
            prism(8, 0.86, 1.45, 1.55, white, x, y, 22.5)
            lathe([(0.82, 0), (0.76, 0.22), (0.55, 0.45), (0.25, 0.56), (0, 0.58)], red, sides=8, at=(x, y, 1.55), smooth=False)
            for k in (-45, 0, 45):
                t = math.radians(a + k)
                f = 0.82 * math.cos(math.pi / 8)
                arch(0.2, 0.75, x + math.cos(t) * f, y + math.sin(t) * f, 0.4, a + k + 90, 0.5, mat=glass, frame=pink, edge=0.05, steps=2)
        for sx in (-1, 1):
            for sy in (-1, 1):
                lathe([(0.3, 0), (0.3, 0.45), (0.33, 0.47), (0.22, 0.68), (0, 0.76)], white, sides=8, at=(sx * 0.85, cy + sy * 0.85, 1.55), smooth=False)
        # Giotto's bell tower.
        tx, ty, w = 1.62, front + 0.42, 0.68
        block(w, w, 4.7, tx, ty, -0.3, marble)
        for sx in (-1, 1):
            for sy in (-1, 1):
                prism(8, 0.11, -0.3, 4.45, white, tx + sx * w / 2, ty + sy * w / 2)
        for z in (0.75, 1.45, 2.2, 3.0):
            block(w + 0.14, w + 0.14, 0.09, tx, ty, z, white)
            block(w + 0.08, w + 0.08, 0.06, tx, ty, z - 0.07, pink)
        block(w + 0.3, w + 0.3, 0.2, tx, ty, 4.3, white)
        block(w + 0.18, w + 0.18, 0.1, tx, ty, 4.48, green)
        hip(w, w, 4.55, 0.24, red, tx, ty, 0.02)
        for turn, dx, dy in ((0, 0, -1), (90, 1, 0), (-90, -1, 0), (180, 0, 1)):
            a = math.radians(turn)
            x, y = tx + dx * w / 2, ty + dy * w / 2
            for z in (1.62, 2.38):
                for o in (-0.14, 0.14):
                    arch(0.13, 0.46, x + o * math.cos(a), y + o * math.sin(a), z, turn, 0.6, mat=glass, frame=pink, edge=0.035, steps=2)
            arch(0.36, 0.95, x, y, 3.18, turn, 0.6, mat=glass, frame=pink, edge=0.05)
            for o in (-0.06, 0.06):
                block(0.025, 0.05, 0.75, x + o * math.cos(a) + dx * 0.04, y + o * math.sin(a) + dy * 0.04, 3.18, white, turn)
    moved(church.parts, (-0.15, -0.1, 0), 22, 0.92)
    done("florence-cathedral")


# https://en.wikipedia.org/wiki/Himeji_Castle
def himeji_castle():
    wall = M.surface("white plaster", "#f4f1ea", 0.8, pattern="plain", scale=3, vary=0.08, wear=0.2)
    tiles = laid(M.surface("plastered tiles", "#8d969e", 0.6, pattern="tiles", scale=5, second="#dfe2e2", vary=0.1, bump=0.15, wear=0.4), 0.05, 0.42, 0.7, 0)
    rock = M.stone("#a59a86", 2.6)
    timber = M.wood("#5b4634")
    grass = M.surface("castle hill", "#6c8c42", 0.95, pattern="hammered", scale=4, vary=0.3, bump=0.3, wear=0.2)
    loop(oval(2.65, 2.55, 24, power=3), -0.3, 0.3, rock, grass)

    def base(w, d, h, x, y, z):
        """A stone foot whose sides curve in, as if drawn by a fan."""
        rings = [(1.0, 0), (0.9, 0.35), (0.83, 0.7), (0.79, 1.0)]
        v = [(x + sx * w / 2 * k, y + sy * d / 2 * k, z + h * f) for k, f in rings for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        custom(v, [(i * 4 + k, i * 4 + (k + 1) % 4, i * 4 + 4 + (k + 1) % 4, i * 4 + 4 + k) for i in range(3) for k in range(4)] + [(12, 13, 14, 15)], rock)

    def slits(w, d, x, y, z, n, h=0.18):
        for i in range(n):
            o = (i + 0.5) / n * w - w / 2
            block(w / n * 0.42, 0.03, h, x + o, y - d / 2, z, timber)
            o = (i + 0.5) / n * d - d / 2
            block(d / n * 0.42, 0.03, h, x + w / 2, y + o, z, timber, 90)
            block(d / n * 0.42, 0.03, h, x - w / 2, y + o, z, timber, 90)

    def peak(w, x, y, z, rise, along="y", deep=0.7):
        """A triangular gable set into a roof."""
        size = (w, deep) if along == "y" else (deep, w)
        gable(*size, z, rise, (x, y), 0.06, along, tiles, wall)

    # The main keep.
    kx, ky = 0.35, 0.45
    base(3.3, 2.9, 1.25, kx, ky, 0.25)
    z = 1.48
    floors = ((2.55, 2.2, 0.72, 0.42), (2.3, 1.95, 0.68, 0.42), (1.95, 1.6, 0.66, 0.4), (1.5, 1.2, 0.6, 0.36))
    for i, (w, d, h, rise) in enumerate(floors):
        block(w, d, h + 0.1, kx, ky, z, wall)
        slits(w, d, kx, ky, z + h * 0.38, 7 - i)
        up = floors[i + 1] if i < 3 else (1.1, 0.86)
        swept_roof(w + 0.62, d + 0.62, z + h, rise, tiles, kx, ky, (up[0] - 0.05, up[1] - 0.05), 0.15)
        z += h + rise
    # Gables on the lower roofs, a big one at each side and pairs in front.
    for s in (-1, 1):
        peak(1.5, kx + s * 1.12, ky, 2.32, 0.78, "x", 0.62)
        peak(0.62, kx + s * 0.62, ky - 1.02, 3.42, 0.4, "y", 0.5)
        peak(0.8, kx + s * 0.85, ky, 4.47, 0.46, "x", 0.5)
    peak(1.05, kx, ky - 1.12, 2.3, 0.55, "y", 0.6)
    peak(0.9, kx, ky - 0.82, 4.48, 0.45, "y", 0.5)
    # The top floor, with its hipped and gabled roof and two fish on the ridge.
    block(1.1, 0.86, 0.66, kx, ky, z - 0.06, wall)
    slits(1.1, 0.86, kx, ky, z + 0.24, 4, 0.22)
    swept_roof(1.75, 1.5, z + 0.58, 0.3, tiles, kx, ky, (1.0, 0.62), 0.16)
    gable(1.0, 0.66, z + 0.88, 0.4, (kx, ky), 0.1, "x", tiles, wall)
    for s in (-1, 1):
        x = kx + s * 0.5
        tube([(x, ky, z + 1.3), (x + s * 0.09, ky, z + 1.42), (x + s * 0.02, ky, z + 1.56), (x - s * 0.07, ky, z + 1.68)], [0.07, 0.075, 0.05, 0.015], M.gold(), sides=6)
    # Three smaller keeps, joined by covered passages.
    for x, y, w, floors_ in ((-1.6, 0.9, 1.05, 2), (-1.5, -0.55, 0.95, 2), (1.55, 1.75, 0.9, 2)):
        base(w * 1.3, w * 1.25, 0.8, x, y, 0.25)
        zz = 1.03
        for f in range(floors_):
            ww = w * (1 - f * 0.2)
            block(ww, ww * 0.92, 0.6, x, y, zz, wall)
            slits(ww, ww * 0.92, x, y, zz + 0.2, 3, 0.17)
            if f == floors_ - 1:
                swept_roof(ww + 0.42, ww * 0.92 + 0.42, zz + 0.55, 0.2, tiles, x, y, (ww * 0.8, ww * 0.55), 0.12, levels=2)
                gable(ww * 0.8, ww * 0.55, zz + 0.76, 0.3, (x, y), 0.07, "x", tiles, wall)
            else:
                swept_roof(ww + 0.45, ww * 0.92 + 0.45, zz + 0.55, 0.26, tiles, x, y, (ww * 0.75, ww * 0.7), 0.12, levels=2)
            zz += 0.8
    for x, y, w, d in ((-1.58, 0.2, 0.5, 0.7), (-0.95, 0.95, 0.6, 0.5)):
        block(w, d, 1.35, x, y, 0.28, wall)
        gable(w, d, 1.62, 0.26, (x, y), 0.1, "y" if d > w else "x", tiles, wall)
    # The outer wall and gate.
    for x, w in ((-1.55, 1.7), (1.35, 1.95)):
        block(w, 0.26, 0.9, x, -2.1, -0.3, rock)
        block(w, 0.13, 0.36, x, -2.1, 0.58, wall)
        gable(w, 0.13, 0.94, 0.12, (x, -2.1), 0.1, "x", tiles, wall)
        for i in range(5):
            block(0.07, 0.03, 0.1, x + (i - 2) * w / 5.5, -2.17, 0.72, dark())
    block(0.95, 0.42, 0.75, -0.18, -2.1, 0.25, timber)
    block(0.5, 0.06, 0.55, -0.18, -2.32, 0.27, dark("#3a2a1e"))
    swept_roof(1.4, 0.85, 0.98, 0.32, tiles, -0.18, -2.1, (0.85, 0.06), 0.1, levels=2)
    # Cherry trees in flower and a few pines.
    for i, (x, y, r) in enumerate(((-0.75, -1.5, 0.33), (0.75, -1.65, 0.3), (1.9, -1.45, 0.36), (-2.1, -1.5, 0.28), (2.3, 0.4, 0.27))):
        tree(x, y, 0.28, r, "#eeb0c0", i)
    for x, y in ((2.35, -0.55), (-2.3, 1.75), (-0.35, 2.25), (0.15, -1.7)):
        for k in range(3):
            lathe([(0.27 - k * 0.07, 0), (0, 0.38)], M.leaves("#3e5f33"), sides=7, at=(x, y, 0.4 + k * 0.24))
    done("himeji-castle")


# https://en.wikipedia.org/wiki/Forbidden_City
# The Meridian Gate in front, and behind it the Hall of Supreme Harmony on its three marble terraces.
def forbidden_city():
    red = M.plaster("#a8382c")
    gold = laid(M.surface("yellow glazed tiles", "#e2a52c", 0.35, pattern="tiles", scale=5, second="#a8701c", vary=0.2, bump=0.5, wear=0.4), 0.05, 0.42, 0.9, 0)
    marble = M.surface("white marble", "#efe9dd", 0.6, scale=3, vary=0.12, bump=0.1)
    paving = M.stone("#b5ab98", 3)
    blue = laid(M.surface("painted beams", "#2d6a78", 0.5, pattern="tiles", scale=8, second="#c79a3c", vary=0.2, bump=0.1))
    door = M.wood("#7c2a1f")
    block(5.5, 5.5, 0.37, 0, 0, -0.3, paving)
    # The wall, with a towered pavilion on each corner.
    for x, y, w, turn in ((0, 2.55, 5.1, 0), (-2.55, 0, 5.1, 90), (2.55, 0, 5.1, 90), (0, -2.35, 5.1, 0)):
        block(w, 0.3, 0.75, x, y, 0, red, turn)
        block(w, 0.36, 0.08, x, y, 0.72, gold, turn)
    for x in (-2.42, 2.42):
        for y in (-2.32, 2.42):
            block(0.62, 0.62, 0.86, x, y, 0, red)
            block(0.42, 0.42, 0.3, x, y, 0.84, door)
            swept_roof(0.82, 0.82, 1.08, 0.18, gold, x, y, (0.4, 0.4), 0.1, seg=2, levels=1, thick=0.05)
            block(0.3, 0.3, 0.2, x, y, 1.25, door)
            swept_roof(0.62, 0.62, 1.42, 0.36, gold, x, y, (0.05, 0.05), 0.1, seg=2, levels=2, thick=0.05)
            finial(x, y, 1.8, 0.2, r=0.06)
    # The Meridian Gate.
    gy = -2.2
    block(2.7, 0.8, 0.95, 0, gy, 0, red, taper=0.97)
    block(2.7, 0.84, 0.07, 0, gy, 0.93, marble)
    for x, w, h in ((-0.75, 0.22, 0.48), (-0.38, 0.24, 0.52), (0, 0.32, 0.62), (0.38, 0.24, 0.52), (0.75, 0.22, 0.48)):
        arch(w, h, x, gy - 0.39, 0.07, frame=marble, edge=0.05)
    block(1.45, 0.5, 0.42, 0, gy, 0.98, door)
    swept_roof(1.95, 0.92, 1.36, 0.2, gold, 0, gy, (1.3, 0.4), 0.12, levels=2)
    block(1.25, 0.36, 0.2, 0, gy, 1.58, blue)
    swept_roof(1.65, 0.75, 1.74, 0.36, gold, 0, gy, (1.05, 0.05), 0.12)
    for s in (-1, 1):
        block(0.46, 0.46, 0.34, s * 1.08, gy, 0.98, door)
        swept_roof(0.78, 0.78, 1.28, 0.38, gold, s * 1.08, gy, (0.06, 0.06), 0.1, seg=2, levels=2)
    # Three tiers of white marble with rails, and the great stair.
    hy = 0.75
    for i, (w, d) in enumerate(((4.6, 3.1), (4.2, 2.7), (3.8, 2.3))):
        z = 0.05 + i * 0.27
        block(w, d, 0.27, 0, hy, z, marble)
        for y in (-1, 1):
            block(w, 0.05, 0.1, 0, hy + y * (d / 2 - 0.04), z + 0.27, marble)
        for x in (-1, 1):
            block(0.05, d, 0.1, x * (w / 2 - 0.04), hy, z + 0.27, marble)
        n = 13 - i
        for k in range(n):
            x = (k / (n - 1) - 0.5) * (w - 0.08)
            if abs(x) > 0.5:
                block(0.07, 0.07, 0.2, x, hy - d / 2 + 0.04, z + 0.22, marble)
        for k in range(6):
            for s in (-1, 1):
                block(0.07, 0.07, 0.2, s * (w / 2 - 0.04), hy + (k / 5 - 0.5) * (d - 0.3), z + 0.22, marble)
    foot = hy - 1.55
    for k in range(9):
        for x, w, m in ((-0.33, 0.28, paving), (0.33, 0.28, paving), (0, 0.32, marble)):
            block(w, 0.1, 0.12 + k * 0.09, x, foot - 0.32 + k * 0.095, 0.03, m)
    # The Hall of Supreme Harmony: red columns, nine bays and two golden roofs.
    z = 0.86
    block(3.0, 1.45, 1.05, 0, hy + 0.05, z, door)
    for i in range(10):
        x = (i / 9 - 0.5) * 3.2
        for y in (-0.85, 0.95):
            lathe([(0.065, 0), (0.06, 0.95)], red, sides=6, at=(x, hy + y, z))
    for i in range(1, 5):
        for s in (-1, 1):
            lathe([(0.065, 0), (0.06, 0.95)], red, sides=6, at=(s * 1.6, hy - 0.85 + i * 0.36, z))
    for i in range(9):
        x = ((i + 0.5) / 9 - 0.5) * 3.0
        block(0.24, 0.05, 0.72, x, hy - 0.68, z + 0.02, M.surface("gilded lattice", "#b07a2e", 0.5, 0.3, pattern="tiles", scale=12, second="#6b2419", vary=0.2, bump=0.3))
    block(3.3, 1.9, 0.2, 0, hy + 0.05, z + 0.93, blue)
    swept_roof(4.05, 2.6, z + 1.1, 0.36, gold, 0, hy + 0.05, (2.75, 1.35), 0.2, seg=6)
    block(2.75, 1.35, 0.32, 0, hy + 0.05, z + 1.5, blue)
    swept_roof(3.45, 2.05, z + 1.78, 0.95, gold, 0, hy + 0.05, (1.75, 0.07), 0.2, seg=6, levels=4)
    top = z + 1.78 + 1.02
    block(1.8, 0.1, 0.12, 0, hy + 0.05, top - 0.04, gold)
    for s in (-1, 1):
        lathe([(0.09, 0), (0.12, 0.12), (0.06, 0.24), (0, 0.32)], gold, sides=6, at=(s * 0.9, hy + 0.05, top - 0.04))
    # Bronze burners on the terraces.
    for x in (-1.5, -0.95, 0.95, 1.5):
        lathe([(0.05, 0), (0.1, 0.08), (0.1, 0.18), (0.05, 0.24), (0.07, 0.28), (0, 0.36)], M.bronze("#8a6a34"), sides=8, at=(x, foot - 0.2, 0.06))
    for x, y in ((-0.7, -1.4), (0.85, -1.35), (1.8, -1.45)):
        person(x, y, 0.07, "#2f4f86", 0.24)
    done("forbidden-city")


# https://en.wikipedia.org/wiki/Taj_Mahal
def taj_mahal():
    white = M.surface("makrana marble", "#f4efe6", 0.45, scale=2.5, vary=0.09, bump=0.05, wear=0.15)
    shade = M.surface("marble recess", "#c4bcb0", 0.6, scale=4, vary=0.15, bump=0.1, wear=0)
    inlay = laid(M.surface("inlaid band", "#ebe2d2", 0.5, pattern="tiles", scale=9, second="#a8937a", vary=0.1, bump=0.05, wear=0))
    red = laid(M.surface("red sandstone", "#b0593c", 0.85, pattern="bricks", scale=4, second="#8c4530", vary=0.25, bump=0.3))
    water = M.surface("pool", "#2c7f94", 0.1, scale=3, vary=0.2, bump=0.05, wear=0)
    grass = M.surface("char bagh", "#6d9a40", 0.95, pattern="hammered", scale=6, vary=0.25, bump=0.4, wear=0.1)
    block(5.5, 5.5, 0.4, 0, 0, -0.3, red)
    cy = 0.75
    # The garden and the pool that mirrors the tomb.
    for s in (-1, 1):
        block(2.15, 1.35, 0.07, s * 1.45, -1.98, 0.08, grass)
        for i in range(4):
            cypress(s * 0.55, -2.5 + i * 0.32, 0.12, 0.62, 0.1)
        for x in (1.2, 2.2):
            tree(s * x, -2.05, 0.12, 0.27, "#4f7f35", int(x * 3 + s))
    block(0.56, 1.45, 0.1, 0, -1.98, 0.08, white)
    block(0.42, 1.32, 0.03, 0, -1.98, 0.17, water)
    # The marble platform.
    block(4.0, 3.85, 0.42, 0, cy, 0.08, white)
    block(4.08, 3.93, 0.07, 0, cy, 0.46, white)
    for i in range(13):
        if i != 6:
            arch(0.2, 0.27, (i - 6) * 0.3, cy - 1.925, 0.13, mat=shade, point=0.5, steps=2, thick=0.02)
            for s in (-1, 1):
                arch(0.2, 0.27, s * 2.0, cy + (i - 6) * 0.29, 0.13, 90 * s, mat=shade, point=0.5, steps=2, thick=0.02)
    for k in range(4):
        block(0.42, 0.1, 0.44 - k * 0.1, 0, cy - 1.97 - k * 0.09, 0.08, white)
    # The tomb, square with its corners cut off.
    z, h, a, b = 0.52, 1.62, 1.22, 0.86
    plan = [(-b, -a), (b, -a), (a, -b), (a, b), (b, a), (-b, a), (-a, b), (-a, -b)]
    custom([(x, cy + y, zz) for zz in (z, z + h) for x, y in plan], [(i, (i + 1) % 8, 8 + (i + 1) % 8, 8 + i) for i in range(8)] + [tuple(range(8, 16))], white)
    custom([(x * k, cy + y * k, zz) for k, zz in ((1.03, z + h - 0.07), (1.03, z + h + 0.09)) for x, y in plan], [(i, (i + 1) % 8, 8 + (i + 1) % 8, 8 + i) for i in range(8)] + [tuple(range(8, 16)), tuple(range(8))], white)
    for turn in (0, 90, 180, -90):
        t = math.radians(turn)
        nx, ny, ax, ay = math.sin(t), -math.cos(t), math.cos(t), math.sin(t)
        # The tall porch.
        block(1.06, 0.16, h + 0.32, nx * (a - 0.02), cy + ny * (a - 0.02), z, white, turn)
        px, py = nx * (a + 0.06), cy + ny * (a + 0.06)
        panel([(-0.43, 0), (0.43, 0), (0.43, 1.72), (-0.43, 1.72)], px, py, z + 0.04, inlay, turn, 0.015)
        arch(0.68, 1.46, px, py, z, turn, 0.55, mat=shade, frame=white, edge=0.05, steps=4, thick=0.03)
        arch(0.27, 0.62, px, py, z, turn, 0.55, mat=dark("#3a3532"), thick=0.065)
        for o in (-0.53, 0.53):
            x, y = px + ax * o, py + ay * o
            lathe([(0.045, 0), (0.04, h + 0.45), (0.065, h + 0.48), (0, h + 0.62)], white, sides=6, at=(x, y, z))
        # Two storeys of niches beside it.
        for o in (-0.71, 0.71):
            for zz in (z + 0.1, z + 0.87):
                arch(0.24, 0.6, nx * a + ax * o, cy + ny * a + ay * o, zz, turn, 0.55, mat=shade, frame=inlay, edge=0.04)
        c = t + math.pi / 4
        m = (a + b) / 2 * math.sqrt(2)
        for zz in (z + 0.1, z + 0.87):
            arch(0.28, 0.6, math.sin(c) * m, cy - math.cos(c) * m, zz, turn + 45, 0.55, mat=shade, frame=inlay, edge=0.04)
    # The great dome and four small ones.
    top = z + h + 0.08
    lathe([(0.74, 0), (0.74, 0.5), (0.8, 0.53), (0.8, 0.6), (0.7, 0.62)], white, sides=24, at=(0, cy, top))
    lathe([(0.755, 0.4), (0.755, 0.48)], inlay, sides=24, at=(0, cy, top))
    onion(0.74, 1.62, top + 0.6, white, 0, cy, 24, 1.14)
    lathe([(0.24, 0), (0.12, 0.09), (0, 0.12)], inlay, sides=12, at=(0, cy, top + 2.04))
    finial(0, cy, top + 2.14, 0.62, r=0.09)

    def kiosk(x, y, zz, r, h_, posts=6):
        """A small dome on columns."""
        for i in range(posts):
            q = math.tau * (i + 0.5) / posts
            tube([(x + math.cos(q) * r * 0.82, y + math.sin(q) * r * 0.82, zz), (x + math.cos(q) * r * 0.82, y + math.sin(q) * r * 0.82, zz + h_)], r * 0.13, white, sides=3, caps=False)
        lathe([(r * 0.45, 0), (r * 0.45, h_)], shade, sides=6, at=(x, y, zz))
        lathe([(0, h_), (r * 1.25, h_ - 0.02), (r * 1.25, h_ + 0.03), (r * 0.9, h_ + 0.07)], white, sides=8, at=(x, y, zz))
        onion(r * 0.88, r * 1.45, zz + h_ + 0.06, white, x, y, 9, 1.1)
        lathe([(0.03, 0), (0.045, 0.08), (0, 0.24)], M.gold(), sides=4, at=(x, y, zz + h_ + r * 1.4))

    for sx in (-1, 1):
        for sy in (-1, 1):
            kiosk(sx * 0.82, cy + sy * 0.82, top, 0.27, 0.34)
            # The minarets.
            x, y = sx * 1.78, cy + sy * 1.7
            lathe([(0.25, 0), (0.25, 0.1), (0.2, 0.12), (0.145, 2.75), (0, 2.75)], white, sides=12, at=(x, y, 0.5))
            for zz in (0.95, 1.85, 2.72):
                lathe([(0.15, -0.09), (0.25, 0), (0.25, 0.06), (0.15, 0.06)], white, sides=12, at=(x, y, 0.5 + zz))
            kiosk(x, y, 3.27, 0.16, 0.24, 5)
    done("taj-mahal")


# https://en.wikipedia.org/wiki/Globe_Theatre
# The first Globe of 1599: twenty sides, three galleries, a thatched roof and an open yard.
def globe_theatre():
    lime = M.plaster("#efe6d0")
    oak = M.wood("#4d3524")
    straw = M.thatch("#c3a25e")
    shade = dark("#4a3527")
    boards = M.surface("stage boards", "#a87c4c", 0.8, pattern="planks", scale=5, vary=0.25, bump=0.4)
    yard = M.surface("yard", "#a98d63", 0.97, scale=4, vary=0.3, bump=0.3)
    n, r, inner, high = 20, 2.36, 1.62, 2.3
    prism(n, 2.72, -0.3, 0.06, M.stone("#a69c88", 3))
    prism(n, inner + 0.02, 0.0, 0.1, yard)
    turn = 90 - 180 / n
    at = lambda rr, i, z: (rr * math.cos(math.radians(turn) + math.tau * i / n), rr * math.sin(math.radians(turn) + math.tau * i / n), z)
    custom([at(r, i, z) for z in (0.0, high) for i in range(n)], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], lime)
    custom([at(q, i, z) for q, z in ((r + 0.05, 0), (r + 0.05, 0.3), (r, 0.3)) for i in range(n)], [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(2) for i in range(n)], M.bricks("#9a5340", scale=5))
    # The timber frame.
    side = 2 * r * math.sin(math.pi / n)
    for i in range(n):
        x, y, _ = at(r, i, 0)
        a = turn + 360 * i / n
        block(0.12, 0.12, high, x, y, 0.05, oak, a)
        mid = math.radians(a + 180 / n)
        f = r * math.cos(math.pi / n)
        mx, my, face = f * math.cos(mid), f * math.sin(mid), a + 180 / n + 90
        for z in (0.3, 0.95, 1.6, 2.22):
            panel([(-side / 2, 0), (side / 2, 0), (side / 2, 0.08), (-side / 2, 0.08)], mx, my, z, oak, face, 0.035)
        panel([(-0.03, 0), (0.03, 0), (0.03, 1.95), (-0.03, 1.95)], mx, my, 0.3, oak, face, 0.03)
        if i % 2 and i not in (13, 14, 15):
            for o in (-0.18, 0.18):
                panel([(-0.075, 0), (0.075, 0), (0.075, 0.24), (-0.075, 0.24)], mx + o * math.cos(math.radians(face)), my + o * math.sin(math.radians(face)), 1.2, dark("#38454c"), face, 0.03)
        else:
            for z, s in ((1.03, 1), (1.68, -1)):
                k = side / 2 - 0.05
                panel([(-k * s - 0.03, 0), (-k * s + 0.04, 0), (k * s + 0.03, 0.55), (k * s - 0.04, 0.55)], mx, my, z, oak, face, 0.025)
    # The thatched ring.
    lathe([(r - 0.05, high - 0.02), (r + 0.26, high - 0.08), (r + 0.28, high + 0.02), ((r + inner) / 2 + 0.12, high + 0.72), ((r + inner) / 2 - 0.08, high + 0.72), (inner - 0.16, high + 0.06), (inner - 0.15, high - 0.05), (inner, high - 0.02)], straw, sides=n, smooth=False)
    lathe([((r + inner) / 2 + 0.15, high + 0.68), ((r + inner) / 2 + 0.02, high + 0.8), ((r + inner) / 2 - 0.11, high + 0.68)], M.thatch("#a5843f"), sides=n, smooth=False)
    # Three galleries round the yard.
    custom([at(q, i, z) for q, z in ((inner + 0.28, 0.0), (inner + 0.28, high), (inner + 0.36, high), (inner + 0.36, 0.0)) for i in range(n)], [(k * n + i, k * n + (i + 1) % n, (k + 1) % 4 * n + (i + 1) % n, (k + 1) % 4 * n + i) for k in range(4) for i in range(n)], shade)
    for z in (0.3, 0.95, 1.6):
        custom([at(q, i, zz) for q, zz in ((inner + 0.3, z), (inner, z), (inner, z + 0.24), (inner + 0.05, z + 0.24)) for i in range(n)], [(k * n + i, k * n + (i + 1) % n, (k + 1) % 4 * n + (i + 1) % n, (k + 1) % 4 * n + i) for k in range(4) for i in range(n)], M.wood("#8a6038"))
    for i in range(n):
        x, y, _ = at(inner, i, 0)
        block(0.08, 0.08, high, x, y, 0.05, oak, turn + 360 * i / n)
    # The stage at the back, its painted front wall, and the roof they called the heavens.
    block(1.75, 1.25, 0.42, 0, 0.55, 0.08, boards)
    block(1.8, 0.2, 2.15, 0, 1.2, 0.1, M.plaster("#b9804a"))
    for x in (-0.55, 0, 0.55):
        arch(0.3, 0.6, x, 1.1, 0.5, frame=M.gold(), edge=0.04, mat=M.linen("#7d2b2b"))
        arch(0.3, 0.42, x, 1.1, 1.35, frame=M.gold(), edge=0.04)
    for x in (-0.62, 0.62):
        lathe([(0.12, 0), (0.12, 0.1), (0.085, 0.14), (0.075, 1.5), (0.13, 1.62), (0.13, 1.7)], M.surface("painted marble", "#a8433a", 0.45, scale=6, vary=0.35, bump=0.05), sides=10, at=(x, 0.22, 0.5))
        lathe([(0.13, 1.5), (0.15, 1.6), (0.15, 1.72)], M.gold(), sides=10, at=(x, 0.22, 0.5))
    block(1.75, 1.35, 0.14, 0, 0.62, 2.2, M.surface("heavens", "#2e4f8c", 0.5, scale=5, vary=0.3, bump=0.05))
    gable(1.75, 1.35, 2.34, 0.62, (0, 0.62), 0.1, "y", straw, lime)
    block(0.95, 0.95, 1.35, 0, 1.5, 2.2, lime)
    gable(0.95, 0.95, 3.55, 0.5, (0, 1.5), 0.1, "y", straw, lime)
    for x in (-0.45, 0, 0.45):
        block(0.06, 0.03, 0.75, x, 1.02, 2.8, oak)
    block(0.95, 0.03, 0.07, 0, 1.02, 3.48, oak)
    block(0.26, 0.05, 0.34, 0.22, 1.02, 3.0, dark("#38454c"))
    # The flag flew on days with a play.
    tube([(0, 1.5, 3.9), (0, 1.5, 5.25)], 0.035, oak, sides=5)
    sheet([(0.02 + 0.2 * i, 1.5 + (0, 0.07, -0.02, 0.06, 0)[i], z + (0, 0.02, 0, -0.03, 0)[i]) for z in (4.62, 5.16) for i in range(5)], [(i, i + 1, 6 + i, 5 + i) for i in range(4)], M.linen("#a5333a"))
    disc(0.17, 0.42, 1.48, 4.9, M.surface("flag globe", "#e8bd4e", 0.8, scale=5, vary=0.1, bump=0.05, wear=0), thick=0.06, sides=12)
    # Stair towers and the door.
    for a in (205, 335):
        t = math.radians(a)
        x, y = math.cos(t) * 2.3, math.sin(t) * 2.3
        block(0.72, 0.6, 2.0, x, y, 0, lime, a + 90)
        with group() as g:
            gable(0.72, 0.6, 0, 0.42, (0, 0), 0.1, "x", straw, lime)
            for sx in (-1, 1):
                block(0.09, 0.09, 2.0, sx * 0.34, -0.29, -2.0, oak)
            for z in (-1.7, -1.05, -0.4):
                block(0.7, 0.04, 0.08, 0, -0.3, z, oak)
            block(0.22, 0.05, 0.26, 0, -0.3, -0.8, dark("#38454c"))
        moved(g.parts, (x, y, 2.0), a + 90)
    f = r * math.cos(math.pi / n)
    arch(0.5, 0.85, 0, -f - 0.03, 0.05, frame=oak, edge=0.09, mat=M.wood("#7a4a2a"))
    block(0.62, 0.06, 0.24, 0, -f - 0.05, 1.12, M.wood("#caa05a"))
    # Players and their public.
    for i, (x, y, z, c) in enumerate(((-0.2, 0.25, 0.5, "#8f2f35"), (0.2, 0.35, 0.5, "#d2a83c"), (-0.5, -0.45, 0.1, "#5a6b48"), (-0.15, -0.6, 0.1, "#7a5a40"), (0.25, -0.45, 0.1, "#3f5d7a"), (0.6, -0.55, 0.1, "#8a7350"), (0.05, -0.95, 0.1, "#6b4a5a"), (-0.35, -0.9, 0.1, "#c0a878"), (0.45, -0.95, 0.1, "#5a6b48"), (0.45, -2.5, 0.06, "#3f5d7a"), (-0.45, -2.5, 0.06, "#8f2f35"))):
        person(x, y, z, c, 0.3)
    done("globe-theatre")


# https://en.wikipedia.org/wiki/Royal_Observatory,_Greenwich
# Flamsteed House with its time ball, the Great Equatorial telescope under the onion dome, and the meridian line.
def royal_observatory():
    brick = laid(M.bricks("#a4553b", "#c7a88c", 5))
    white = M.plaster("#efe8d9")
    lead = M.surface("lead", "#7d8a90", 0.5, 0.3, scale=4, vary=0.2, bump=0.15)
    slate = laid(M.surface("slate roof", "#4d5560", 0.6, pattern="tiles", scale=5, vary=0.25, bump=0.5))
    glass = dark("#31444f")
    grass = M.surface("greenwich hill", "#6f9a45", 0.95, pattern="hammered", scale=4, vary=0.3, bump=0.5, wear=0.2)
    loop(oval(2.68, 2.6, 26, power=2.8), -0.3, 0.32, M.surface("hillside", "#64873c", 0.95, pattern="hammered", scale=4, vary=0.4, bump=0.6), grass)
    z = 0.32
    block(3.3, 1.5, 0.08, 0.55, -1.15, z - 0.03, M.stone("#c8bda6", 4))

    def window(x, y, zz, w, h, turn=0):
        panel([(-w / 2 - 0.04, -0.04), (w / 2 + 0.04, -0.04), (w / 2 + 0.04, h + 0.04), (-w / 2 - 0.04, h + 0.04)], x, y, zz, white, turn, 0.03)
        panel([(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], x, y, zz, glass, turn, 0.045)
        for i in range(1, 3):
            panel([(-w / 2, 0), (w / 2, 0), (w / 2, 0.025), (-w / 2, 0.025)], x, y, zz + h * i / 3, white, turn, 0.06)
        panel([(-0.013, 0), (0.013, 0), (0.013, h), (-0.013, h)], x, y, zz, white, turn, 0.06)

    # Flamsteed House: the tall Octagon Room between two turrets, above a lower floor.
    hx, hy = -0.85, 0.35
    block(2.5, 1.75, 1.15, hx, hy, z, brick)
    block(2.6, 1.85, 0.1, hx, hy, z + 1.12, white)
    for o in (-0.95, -0.48, 0.48, 0.95):
        window(hx + o, hy - 0.875, z + 0.38, 0.24, 0.48)
    arch(0.36, 0.72, hx, hy - 0.875, z, frame=white, edge=0.08, mat=M.wood("#2d4a3c"))
    for o in (-0.5, 0.05, 0.6):
        window(hx - 1.25, hy + o, z + 0.38, 0.24, 0.48, -90)
        window(hx + 1.25, hy + o, z + 0.38, 0.24, 0.48, 90)
    for i in range(9):
        block(0.08, 0.08, 0.2, hx - 1.2 + i * 0.3, hy - 0.86, z + 1.2, white)
    block(2.55, 0.1, 0.06, hx, hy - 0.86, z + 1.38, white)
    prism(8, 0.94, z + 1.15, z + 2.75, brick, hx, hy + 0.1, 22.5)
    prism(8, 1.0, z + 2.72, z + 2.86, white, hx, hy + 0.1, 22.5)
    prism(8, 0.93, z + 2.84, z + 2.98, white, hx, hy + 0.1, 22.5)
    prism(8, 0.86, z + 2.96, z + 3.22, slate, hx, hy + 0.1, 22.5, top=0.08)
    f = 0.94 * math.cos(math.pi / 8)
    for k in range(-3, 4):
        a = math.radians(45 * k)
        window(hx + math.sin(a) * f, hy + 0.1 - math.cos(a) * f, z + 1.42, 0.3, 1.08, 45 * k)
        q = a + math.pi / 8
        block(0.11, 0.11, 1.55, hx + math.sin(q) * 0.92, hy + 0.1 - math.cos(q) * 0.92, z + 1.18, white, math.degrees(q))
    for s in (-1, 1):
        x, y = hx + s * 1.0, hy + 0.45
        block(0.52, 0.52, 2.15, x, y, z + 1.0, brick)
        for sx in (-1, 1):
            block(0.1, 0.1, 2.15, x + sx * 0.24, y - 0.24, z + 1.0, white)
        window(x, y - 0.26, z + 2.3, 0.17, 0.42)
        window(x + s * 0.26, y, z + 2.3, 0.17, 0.42, 90 * s)
        block(0.68, 0.68, 0.1, x, y, z + 3.12, white)
        lathe([(0.29, 0), (0.29, 0.1), (0.25, 0.24), (0.14, 0.36), (0.08, 0.4), (0.08, 0.5), (0, 0.55)], lead, sides=12, at=(x, y, z + 3.2))
    # The red time ball drops at one o'clock.
    x, y = hx + 1.0, hy + 0.45
    tube([(x, y, z + 3.6), (x, y, z + 5.1)], 0.035, white, sides=6)
    lathe([(0.29 * math.sin(math.pi * i / 8), -0.29 * math.cos(math.pi * i / 8)) for i in range(9)], M.surface("time ball", "#c8261f", 0.35, scale=3, vary=0.1, bump=0.03, wear=0.2), sides=16, at=(x, y, z + 4.45))
    block(0.3, 0.03, 0.03, x, y, z + 4.95, M.gold())
    block(0.03, 0.3, 0.03, x, y, z + 4.95, M.gold())
    # A weather vane on the other turret.
    x = hx - 1.0
    tube([(x, y, z + 3.7), (x, y, z + 4.3)], 0.025, M.iron(), sides=5)
    panel([(-0.26, 0), (0.1, 0), (0.22, 0.07), (0.1, 0.14), (-0.26, 0.14), (-0.18, 0.07)], x, y, z + 4.2, M.gold(), 0, 0.03)
    # The Great Equatorial Building.
    ex, ey = 1.55, 0.55
    prism(8, 0.98, z - 0.05, z + 1.9, brick, ex, ey, 22.5)
    prism(8, 1.06, z + 1.85, z + 2.0, white, ex, ey, 22.5)
    prism(8, 1.02, z - 0.05, z + 0.16, white, ex, ey, 22.5)
    f = 0.98 * math.cos(math.pi / 8)
    for k in range(-2, 4):
        a = math.radians(45 * k)
        window(ex + math.sin(a) * f, ey - math.cos(a) * f, z + 0.95, 0.26, 0.62, 45 * k)
    bulb = [(0.84, 0), (0.86, 0.1), (1.04, 0.28), (1.12, 0.55), (1.06, 0.85), (0.86, 1.15), (0.54, 1.38), (0.2, 1.5), (0, 1.53)]
    shell = M.surface("onion dome", "#d9dcd6", 0.45, pattern="grain", scale=3, vary=0.12, bump=0.05)
    lathe(bulb, shell, sides=24, at=(ex, ey, z + 2.0))
    for k in range(12):
        a = math.tau * (k + 0.5) / 12
        tube([(ex + math.cos(a) * q * 1.005, ey + math.sin(a) * q * 1.005, z + 2.0 + h) for q, h in bulb[1:-1]], 0.018, lead, sides=3, caps=False)
    # The open slit, with the telescope looking out.
    slit = [(q + 0.015, h) for q, h in bulb[2:8]]
    across = lambda q, h, o: (ex + math.sin(-0.35) * q + math.cos(-0.35) * o, ey - math.cos(-0.35) * q + math.sin(-0.35) * o, z + 2.0 + h)
    verts = [across(q, h, o) for q, h in slit for o in (-0.15, 0.15)] + [across(q - 0.08, h, o) for q, h in slit for o in (-0.15, 0.15)]
    m = len(slit)
    custom(verts, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(m - 1)] + [(i * 2 + e, i * 2 + 2 + e, 2 * m + i * 2 + 2 + e, 2 * m + i * 2 + e) for i in range(m - 1) for e in (0, 1)], dark("#20262c"))
    tube([across(0.7, 0.75, 0), across(1.32, 1.35, 0)], [0.1, 0.12], M.bronze("#c08a3c"), sides=10)
    # The meridian line in its courtyard, with a globe to mark it.
    block(0.07, 1.5, 0.05, 0.62, -1.15, z + 0.03, M.gold())
    block(0.02, 1.5, 0.06, 0.62, -1.15, z + 0.035, M.surface("meridian red", "#c22a22", 0.4, vary=0.05, bump=0, wear=0))
    lathe([(0.16, 0), (0.12, 0.05), (0.06, 0.1), (0.06, 0.3)], white, sides=8, at=(0.62, -2.05, z))
    lathe([(0.2 * math.sin(math.pi * i / 6), -0.2 * math.cos(math.pi * i / 6)) for i in range(7)], M.surface("globe", "#3f7fa8", 0.35, pattern="hammered", scale=2, vary=0.3, bump=0.1), sides=12, at=(0.62, -2.05, z + 0.5))
    lathe([(0.21, -0.02), (0.25, -0.02), (0.25, 0.02), (0.21, 0.02), (0.21, -0.02)], M.gold(), sides=14, at=(0.62, -2.05, z + 0.5), axis=(1, 0.2, 0.3))
    # The garden wall, trees and visitors astride the line.
    for x, w in ((-1.45, 1.6), (1.55, 1.3)):
        block(w, 0.12, z + 0.6, x, -2.1, -0.3, brick)
        block(w + 0.06, 0.18, 0.06, x, -2.1, z + 0.3, white)
    for i, (x, y, r) in enumerate(((-2.2, -1.2, 0.36), (-1.6, -1.5, 0.27), (2.3, -0.95, 0.32), (-2.3, 1.6, 0.4), (0.4, 1.95, 0.42), (1.5, 2.05, 0.36), (-1.0, 2.0, 0.36))):
        tree(x, y, z, r, ("#4d7a33", "#6a8f3c")[i % 2], i)
    for x, y, c in ((0.42, -1.2, "#2d3f5e"), (0.85, -1.35, "#8a3a3a"), (0.0, -1.1, "#4a4a4a")):
        person(x, y, z + 0.04, c, 0.27)
    done("royal-observatory")


# https://en.wikipedia.org/wiki/Suez_Canal
# The opening of 1869: a paddle steamer with sails, like the imperial yacht L'Aigle
# (https://en.wikipedia.org/wiki/French_ship_Aigle_(1859)), passes between banks of dug sand. Behind it stand the
# lighthouse of Port Said (https://en.wikipedia.org/wiki/Port_Said_Lighthouse) and the later canal offices with
# their green domes.
def suez_canal():
    sand = M.surface("dug sand", "#d9b77c", 0.97, scale=2.5, vary=0.25, bump=0.4, wear=0.3)
    quay = laid(M.surface("canal stone", "#cbb890", 0.9, pattern="bricks", scale=4, second="#a08a62", vary=0.2, bump=0.4))
    water = M.surface("canal water", "#1f8a94", 0.12, pattern="hammered", scale=1.6, vary=0.25, bump=0.25, wear=0)
    white = M.plaster("#f1ead9")
    green = laid(M.surface("canal domes", "#3d8f6f", 0.4, pattern="tiles", scale=6, vary=0.25, bump=0.3))
    black = M.surface("hull", "#22262c", 0.5, scale=4, vary=0.2, bump=0.08, wear=0)
    deck = M.surface("deck", "#c09a66", 0.8, pattern="planks", scale=7, vary=0.2, bump=0.2)
    gold = M.gold()
    # The channel runs from side to side, between two banks.
    block(5.5, 2.0, 0.4, 0, -0.75, -0.3, water)

    def bank(profile, wobble):
        """Sloping ground along the canal. profile is (y, z) from the water outwards."""
        n = 12
        verts = [(-2.75 + 5.5 * i / n, y + wobble * math.sin(i * 1.7 + k * 2.1) * (0 < k < len(profile) - 1), z) for k, (y, z) in enumerate(profile) for i in range(n + 1)]
        m = n + 1
        faces = [(k * m + i, k * m + i + 1, (k + 1) * m + i + 1, (k + 1) * m + i) for k in range(len(profile) - 1) for i in range(n)]
        faces += [tuple(k * m + e for k in range(len(profile))) for e in (0, n)]
        custom(verts, faces, sand)

    bank([(-1.65, -0.3), (-1.7, 0.22), (-1.95, 0.36), (-2.35, 0.3), (-2.7, 0.05), (-2.72, -0.3)], 0.06)
    bank([(0.18, -0.3), (0.2, 0.42), (0.4, 0.47), (1.6, 0.47), (2.4, 0.5), (2.7, 0.2), (2.72, -0.3)], 0.0)
    block(5.5, 0.14, 0.78, 0, 0.17, -0.3, quay)
    for i in range(9):
        lathe([(0.05, 0), (0.05, 0.12), (0.075, 0.14), (0.075, 0.19), (0, 0.2)], M.iron(), sides=6, at=(-2.4 + i * 0.6, 0.18, 0.47))
    # The canal offices.
    ox, oy, z = -0.75, 1.45, 0.47
    block(3.5, 1.1, 1.15, ox, oy, z, white)
    block(3.6, 1.2, 0.09, ox, oy, z + 1.12, white)
    for i in range(11):
        x = ox - 1.55 + i * 0.31
        arch(0.2, 0.44, x, oy - 0.55, z + 0.04, frame=M.plaster("#d8c7a0"), edge=0.03, steps=3)
        arch(0.18, 0.36, x, oy - 0.55, z + 0.64, frame=M.plaster("#d8c7a0"), edge=0.03, steps=2)
    block(3.55, 0.08, 0.06, ox, oy - 0.56, z + 0.55, green)
    for x, r, h, w in ((ox - 1.35, 0.36, 0.45, 0.85), (ox, 0.52, 0.7, 1.2), (ox + 1.35, 0.36, 0.45, 0.85)):
        block(w, 1.22, 1.3, x, oy - 0.03, z, white)
        block(w + 0.08, 1.3, 0.07, x, oy - 0.03, z + 1.28, white)
        arch(w * 0.42, 0.85, x, oy - 0.64, z, point=0.4, frame=green, edge=0.05, steps=3)
        prism(8, r, z + 1.33, z + 1.33 + h, white, x, oy, 22.5)
        prism(8, r * 1.1, z + 1.31 + h, z + 1.38 + h, white, x, oy, 22.5)
        for k in range(-2, 3):
            a = math.radians(45 * k)
            f = r * math.cos(math.pi / 8)
            arch(r * 0.42, h * 0.7, x + math.sin(a) * f, oy - math.cos(a) * f, z + 1.38, 45 * k, steps=2, thick=0.02)
        onion(r, r * 1.6, z + 1.38 + h, green, x, oy, 16, 1.04)
        finial(x, oy, z + 1.36 + h + r * 1.6, 0.34, r=0.07)
    # The lighthouse, eight-sided and striped.
    lx, ly = 2.05, 1.3
    block(1.05, 1.05, 0.4, lx, ly, z - 0.02, quay)
    levels = 6
    for i in range(levels):
        a, b = 0.42 - 0.17 * i / levels, 0.42 - 0.17 * (i + 1) / levels
        prism(8, a, z + 0.38 + i * 0.6, z + 0.98 + i * 0.6, M.plaster("#3b3d42") if i % 2 else white, lx, ly, 22.5, top=b)
    top = z + 0.38 + levels * 0.6
    lathe([(0.24, -0.12), (0.4, 0), (0.4, 0.08), (0, 0.08)], white, sides=8, at=(lx, ly, top))
    for i in range(8):
        a = math.tau * i / 8
        block(0.025, 0.025, 0.17, lx + math.cos(a) * 0.36, ly + math.sin(a) * 0.36, top + 0.08, black)
    lathe([(0.2, 0.08), (0.2, 0.45)], M.surface("lamp", "#ffe9a0", 0.2, scale=4, vary=0.1, bump=0, wear=0), sides=8, at=(lx, ly, top), smooth=False)
    lathe([(0.27, 0.43), (0.24, 0.5), (0.1, 0.66), (0, 0.8)], black, sides=8, at=(lx, ly, top))
    # The steamer.
    with group() as ship:
        rows = []
        for f, w, sheer in ((-1.0, 0.1, 0.1), (-0.86, 0.24, 0.05), (-0.55, 0.32, 0), (0, 0.34, -0.02), (0.55, 0.28, 0.02), (0.82, 0.14, 0.08), (1.02, 0.015, 0.15)):
            rows.append([(f * 1.75, -w, 0.42 + sheer), (f * 1.68, -w * 0.78, 0.0), (f * 1.68, w * 0.78, 0.0), (f * 1.75, w, 0.42 + sheer)])
        k = len(rows)
        custom([p for r in rows for p in r], [(i * 4 + j, i * 4 + 4 + j, i * 4 + 5 + j, i * 4 + 1 + j) for i in range(k - 1) for j in range(3)] + [(i * 4 + 3, i * 4 + 7, i * 4 + 4, i * 4) for i in range(k - 1)] + [(0, 1, 2, 3), (k * 4 - 1, k * 4 - 2, k * 4 - 3, k * 4 - 4)], black)
        custom([(x, y * 0.88, zz + 0.02) for r in rows for x, y, zz in (r[0], r[3])] + [(x, y * 0.88, zz - 0.02) for r in rows for x, y, zz in (r[0], r[3])], [(i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1) for i in range(k - 1)] + [(i * 2 + e, i * 2 + 2 + e, 2 * k + i * 2 + 2 + e, 2 * k + i * 2 + e) for i in range(k - 1) for e in (0, 1)], deck)
        for s in (-1, 1):
            tube([(r[0][0], s * (r[3][1] + 0.005), r[0][2] - 0.05) for r in rows], 0.022, gold, sides=4)
            # Paddle wheels in their boxes.
            lathe([(0, -0.09), (0.34, -0.09), (0.34, 0.09), (0, 0.09)], white, sides=16, at=(0, s * 0.43, 0.3), axis=(0, 1, 0))
            lathe([(0.0, 0.1 * s), (0.2, 0.1 * s), (0.2, 0.09 * s)], gold, sides=12, at=(0, s * 0.43, 0.3), axis=(0, 1, 0))
        block(0.95, 0.34, 0.2, -0.75, 0, 0.36, white)
        block(0.55, 0.36, 0.22, 0.05, 0, 0.36, white)
        block(1.0, 0.4, 0.04, -0.75, 0, 0.56, deck)
        for x in (-0.22, 0.32):
            tube([(x, 0, 0.5), (x - 0.06, 0, 1.12)], [0.095, 0.085], M.surface("funnel", "#d8a93a", 0.5, scale=4, vary=0.1, bump=0.05), sides=10)
            tube([(x - 0.055, 0, 1.06), (x - 0.07, 0, 1.2)], [0.095, 0.1], black, sides=10)
        for x, h in ((-1.05, 1.75), (-0.05, 2.1), (0.95, 1.85)):
            tube([(x, 0, 0.35), (x - 0.06, 0, h)], [0.035, 0.018], M.wood(), sides=5)
        for x, h in ((-0.05, 1.75), (0.95, 1.5)):
            tube([(x, -0.42, h), (x, 0.42, h)], 0.02, M.wood(), sides=4)
            tube([(x, -0.32, h + 0.02), (x, 0.32, h + 0.02)], 0.045, M.linen("#efe6cf"), sides=6)
        tube([(1.72, 0, 0.55), (2.1, 0, 0.72)], [0.03, 0.012], M.wood(), sides=5)
        canvas = M.linen("#f0e7d0")
        sheet([(2.02, 0, 0.72), (1.0, 0.0, 1.55), (1.15, 0.1, 0.72)], [(0, 1, 2)], canvas)
        sheet([(-1.1, 0.02, 0.72), (-1.1, 0.02, 1.5), (-1.62, 0.12, 1.3), (-1.75, 0.1, 0.72)], [(0, 1, 2, 3)], canvas)
        # Signal flags from mast to mast.
        for i in range(12):
            t = i / 11
            x, zz = (-1.1 + t * 2 * 1.0, 1.72 + t * 2 * 0.32) if t < 0.5 else (-0.1 + (t - 0.5) * 2 * 1.0, 2.04 - (t - 0.5) * 2 * 0.24)
            panel([(-0.05, -0.12), (0.05, -0.12), (0.05, 0), (-0.05, 0)], x, 0, zz, M.linen(("#c23a30", "#f0e7d0", "#2f5b9a", "#e0b23c")[i % 4]), 0, 0.02)
    moved(ship.parts, (-0.05, -0.75, 0.08), 0, 1.08)
    # Life on the near bank: tents, palms and a camel train.
    palm(-2.35, -2.15, 0.3, 0.95, 0.4)
    palm(2.35, -2.1, 0.3, 1.1, 1.0)
    palm(2.0, -2.2, 0.3, 0.8, 0.1)
    palm(-2.55, 0.75, 0.47, 1.35, 0.7)
    lathe([(0.34, 0), (0.05, 0.42), (0, 0.44)], M.linen("#e9ddc2"), sides=6, at=(-1.75, -2.2, 0.3), smooth=False)
    hide = M.leather("#b98a55")
    for x in (-0.75, -0.1, 0.55):
        with group() as camel:
            blob((0.17, 0.09, 0.1), (0, 0, 0.28), hide, detail=1, rough=0.1)
            blob((0.07, 0.07, 0.08), (0, 0, 0.4), M.linen("#a8432c"), detail=1, rough=0.1)
            tube([(0.15, 0, 0.28), (0.24, 0, 0.3), (0.27, 0, 0.45), (0.35, 0, 0.45)], [0.045, 0.035, 0.03, 0.025], hide, sides=5)
            for lx in (-0.11, 0.11):
                block(0.04, 0.12, 0.24, lx, 0, 0, hide)
        moved(camel.parts, (x, -2.12, 0.32), 0)
    person(0.95, -2.15, 0.32, "#f0e7d0", 0.28)
    done("suez-canal")


# https://en.wikipedia.org/wiki/The_Crystal_Palace
# As it stood in Hyde Park in 1851: three steps of glass and iron with a round-topped crossing in the middle.
def crystal_palace():
    glass = laid(M.surface("plate glass", "#7fb4c9", 0.16, 0.15, pattern="windows", scale=2.2, second="#f1f3ee", vary=0.3, bump=0.25, wear=0.1), 0.05)
    vault = laid(M.surface("vault glass", "#8cc3d6", 0.14, 0.15, pattern="windows", scale=2.2, second="#f1f3ee", vary=0.25, bump=0.25, wear=0.1), 0.05)
    iron = M.surface("white iron", "#f3f2ea", 0.5, scale=4, vary=0.08, bump=0.05, wear=0.1)
    blue = M.surface("blue iron", "#3f74a8", 0.5, scale=4, vary=0.12, bump=0.05)
    lawn = M.surface("hyde park", "#6f9a45", 0.95, pattern="hammered", scale=5, vary=0.25, bump=0.4, wear=0.1)
    path = M.surface("gravel", "#cbb78f", 0.95, scale=5, vary=0.2, bump=0.3)
    water = M.surface("basin", "#2f8ba0", 0.1, scale=3, vary=0.2, bump=0.05, wear=0)
    block(5.5, 5.0, 0.36, 0, -0.1, -0.3, lawn)
    block(5.5, 0.55, 0.05, 0, -1.0, 0.04, path)
    block(1.1, 1.5, 0.045, 0, -1.8, 0.04, path)
    cy = 0.85
    flags = []
    # Three steps, each with a ridged glass roof.
    for w, d, low, high in ((5.4, 2.9, 0.06, 0.85), (5.05, 2.05, 0.85, 1.6), (4.7, 1.2, 1.6, 2.35)):
        block(w, d, high - low, 0, cy, low, glass)
        ridges = 18
        k = w / ridges
        x0 = -w / 2
        verts, faces = [], []
        for i in range(ridges):
            b = len(verts)
            for y in (cy - d / 2, cy + d / 2):
                verts += [(x0 + i * k, y, high + 0.01), (x0 + (i + 0.5) * k, y, high + 0.09), (x0 + (i + 1) * k, y, high + 0.01)]
            faces += [(b, b + 1, b + 4, b + 3), (b + 1, b + 2, b + 5, b + 4), (b, b + 2, b + 1), (b + 3, b + 4, b + 5)]
        custom(verts, faces, vault)
        for s in (-1, 1):
            block(w + 0.06, 0.06, 0.09, 0, cy + s * d / 2, high - 0.03, blue)
            block(d + 0.06, 0.06, 0.09, s * w / 2, cy, high - 0.03, blue, 90)
            block(w + 0.03, 0.05, 0.05, 0, cy + s * d / 2, low + 0.02, iron)
        n = 16
        for i in range(n + 1):
            x = (i / n - 0.5) * w
            if abs(x) > 0.75:
                block(0.05, 0.06, high - low, x, cy - d / 2, low, iron)
        for i in range(7):
            x = 0.95 + i * (w / 2 - 1.0) / 6
            flags += [(x, cy - d / 2, high), (-x, cy - d / 2, high)]
        if low < 0.1:
            for i in range(n):
                x = (i + 0.5) / n * w - w / 2
                if abs(x) > 0.75:
                    arch(0.24, 0.5, x, cy - d / 2, 0.1, mat=dark("#4a7488"), frame=iron, edge=0.03, steps=2, thick=0.015)
    # The crossing, with its great barrel vault.
    half, front, back, spring = 0.72, cy - 1.72, cy + 1.6, 2.35
    block(half * 2, back - front, spring + 0.31, 0, (front + back) / 2, -0.3, glass)
    n = 14
    arc = [(math.cos(math.pi * i / n), math.sin(math.pi * i / n)) for i in range(n + 1)]
    custom([(c * half, y, spring + s * half) for y in (front, back) for c, s in arc], [(i, i + 1, n + 2 + i, n + 1 + i) for i in range(n)], vault)
    for y in [front + (back - front) * i / 8 for i in range(9)]:
        edge = y in (front, back)
        wide = 0.05 if edge else 0.022
        r1, r2 = half + (0.05 if edge else 0.025), half - 0.03
        verts = [(c * r, yy, spring + s * r) for r, yy in ((r1, y - wide), (r1, y + wide), (r2, y + wide), (r2, y - wide)) for c, s in arc]
        m = n + 1
        faces = [(k * m + i, k * m + i + 1, (k + 1) % 4 * m + i + 1, (k + 1) % 4 * m + i) for k in ((0, 1, 2, 3) if edge else (0, 3)) for i in range(n)]
        custom(verts, faces, blue if edge else iron)
    # The fan window at the front, over the doors.
    panel([(c * half, s * half) for c, s in arc], 0, front, spring, vault, thick=0.01)
    for i in range(1, 8):
        a = math.pi * i / 8
        c, s = math.cos(a), math.sin(a)
        t = 0.018
        panel([(c * 0.2 - s * t, s * 0.2 + c * t), (c * 0.2 + s * t, s * 0.2 - c * t), (c * half + s * t, s * half - c * t), (c * half - s * t, s * half + c * t)], 0, front, spring, iron, thick=0.035)
    panel([(c * 0.22, s * 0.22) for c, s in arc], 0, front, spring, blue, thick=0.04)
    for z in (0.85, 1.6, 2.32):
        block(half * 2 + 0.08, 0.08, 0.08, 0, front, z - 0.03, blue)
    for i in range(7):
        block(0.05, 0.07, spring - 0.06, (i / 6 - 0.5) * half * 2, front, 0.06, iron)
    for x in (-0.48, 0, 0.48):
        arch(0.32, 0.62, x, front - 0.02, 0.06, mat=dark("#35505e"), frame=blue, edge=0.05, thick=0.05)
    flags += [(0, front, spring + half), (0, back, spring + half)]
    colours = ("#c23a30", "#f0e7d0", "#2f5b9a", "#e0b23c", "#3f8a57")
    for i, (x, y, z) in enumerate(flags):
        big = 1.35 if x == 0 else 1
        custom([(x + 0.012 * math.cos(q), y + 0.012 * math.sin(q), z + h) for h in (0, 0.42 * big) for q in (0, 2.1, 4.2)], [(0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)], iron)
        sheet([(x, y, z + 0.25 * big), (x + 0.24 * big, y + 0.03, z + 0.27 * big), (x + 0.24 * big, y + 0.03, z + 0.41 * big), (x, y, z + 0.41 * big)], [(0, 1, 2, 3)], M.linen(colours[i % 5]))
    # A fountain, trees, a lamp or two and visitors.
    for x in (0,):
        lathe([(0.45, 0), (0.45, 0.13), (0.37, 0.13), (0.37, 0.07)], M.stone("#d8d0bf", 4), sides=14, at=(x, -1.85, 0.08), smooth=False)
        lathe([(0.38, 0.09), (0, 0.09)], water, sides=14, at=(x, -1.85, 0.08))
        lathe([(0.09, 0.05), (0.05, 0.25), (0.2, 0.33), (0.05, 0.35), (0.04, 0.52), (0.11, 0.57), (0.02, 0.6), (0, 0.8)], M.surface("spray", "#dff0f4", 0.15, scale=5, vary=0.15, bump=0.1, wear=0), sides=10, at=(x, -1.85, 0.08))
    for i, (x, y, r) in enumerate(((-2.2, -1.75, 0.42), (-1.35, -2.0, 0.34), (2.25, -1.85, 0.4), (1.4, -1.75, 0.36), (-2.35, -2.35, 0.22), (2.0, -2.3, 0.22))):
        tree(x, y, 0.06, r, ("#4d7a33", "#6a8f3c")[i % 2], i + 3)
    for i, (x, y) in enumerate(((-0.8, -1.05), (-0.62, -1.1), (0.7, -1.0), (1.5, -1.05), (-1.75, -1.0), (0.35, -2.35), (-0.4, -2.3), (2.3, -1.05))):
        person(x, y, 0.08, ("#3a3f55", "#8a3a4a", "#5b7f8a", "#d8c49a")[i % 4], 0.27)
    done("crystal-palace")


ALL = {
    "wonders/florence-cathedral": florence_cathedral,
    "wonders/himeji-castle": himeji_castle,
    "wonders/forbidden-city": forbidden_city,
    "wonders/taj-mahal": taj_mahal,
    "wonders/globe-theatre": globe_theatre,
    "wonders/royal-observatory": royal_observatory,
    "wonders/suez-canal": suez_canal,
    "wonders/crystal-palace": crystal_palace,
}
