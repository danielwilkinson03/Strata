"""Desert cities: thick mud-brick walls, flat roofs, wind towers, domes and blue tiles. In tile units.

Worked from these real ways of building:
- Mud-brick houses with roof beams that stick out: https://en.wikipedia.org/wiki/Sudano-Sahelian_architecture
- Wind towers that cool the rooms below: https://en.wikipedia.org/wiki/Windcatcher
- Courtyard houses: https://en.wikipedia.org/wiki/Courtyard_house
- The arched hall open at the front: https://en.wikipedia.org/wiki/Iwan
"""
import math

import materials as M
from city_shapes import DARK, arch, banner, block, decal, door, framed, recess, rect, sheet
from kit import box, custom, lathe, save, tube

SAND, CLAY, PALE = "#dcb67f", "#c58f5a", "#ecd9b4"
TILE = "#2f8a94"


def tiled(colour=TILE):
    return M.surface(f"glazed {colour}", colour, 0.35, pattern="hammered", scale=3, vary=0.3, bump=0.15, wear=0.3)


def parapet(w, d, z, high, mat, at=(0, 0), thick=0.12):
    """A flat roof with a low wall round it."""
    x, y = at
    for s in (-1, 1):
        box((w, thick, high), (x, y + s * (d - thick) / 2, z + high / 2), mat, bevel=0)
        box((thick, d - thick * 2, high), (x + s * (w - thick) / 2, y, z + high / 2), mat, bevel=0)


def beams(count, w, z, y, x=0.0, way=None):
    """Ends of the roof beams, sticking out of the front or back wall."""
    for i in range(count):
        px = x - w / 2 + w * (i + 0.5) / count
        tube([(px, y, z), (px, y + math.copysign(0.24, way or y), z)], 0.05, M.wood("#6b4527"), sides=4)


def dome(r, z, mat, at=(0, 0), sides=10, tall=1.0, tip=True):
    rows = [(1.0, 0), (1.03, 0.22), (0.9, 0.55), (0.58, 0.85), (0.2, 1.02), (0, 1.12)]
    lathe([(r * a, z + r * b * tall) for a, b in rows], mat, sides=sides, at=(*at, 0))
    if tip:
        top = z + r * 1.1 * tall
        lathe([(0.04, top - 0.05), (0.08, top + 0.12), (0.02, top + 0.2), (0, top + 0.42)], M.gold(), sides=5, at=(*at, 0))


def house_a():
    """A tall mud-brick house with a roof room and a shade of palm mats."""
    w = M.plaster(SAND)
    block(2.2, 1.9, -0.4, 1.55, w, taper=0.95)
    parapet(2.12, 1.83, 1.52, 0.24, w)
    block(1.0, 1.0, 1.5, 2.45, M.plaster(CLAY), (-0.48, 0.36), taper=0.95)
    parapet(0.98, 0.98, 2.42, 0.14, M.plaster(CLAY), (-0.48, 0.36), 0.1)
    beams(5, 1.8, 1.32, -0.88)
    beams(4, 1.6, 1.32, 0.88)
    for x, y in ((0.2, -0.75), (0.95, -0.75), (0.95, 0.35)):
        tube([(x, y, 1.5), (x, y, 2.18)], 0.035, M.wood(), sides=4, caps=False)
    box((1.0, 1.35, 0.06), (0.55, -0.2, 2.2), M.thatch("#c9a85f"), turn=(5, 0, 0), bevel=0)
    framed([rect(-0.45, 0, 0.44, 0.88)], (0, -0.925, 0), 0, M.plaster(PALE), door("#3f6d74"), 0.08)
    framed([rect(0.25, 0.72, 0.2, 0.32), rect(0.7, 0.72, 0.2, 0.32)], (0, -0.91, 0), 0, M.plaster(PALE), door(DARK))
    for turn, x in ((90, 1.07), (270, -1.07)):
        framed([rect(-0.4, 0.72, 0.2, 0.32), rect(0.4, 0.72, 0.2, 0.32)], (x, 0, 0), turn, M.plaster(PALE), door(DARK))
    framed([rect(0, 0.72, 0.2, 0.32)], (0, 0.91, 0), 180, M.plaster(PALE), door(DARK))
    save_house("a", 500)


def house_b():
    """A domed house with a wind tower."""
    w, c = M.plaster(PALE), M.plaster(SAND)
    block(1.6, 2.0, -0.4, 1.35, w, (-0.4, 0), taper=0.97)
    dome(0.68, 1.33, w, (-0.4, 0.1), sides=10, tall=0.95, tip=False)
    parapet(1.57, 1.96, 1.32, 0.16, w, (-0.4, 0), 0.1)
    block(1.0, 1.6, -0.4, 1.0, c, (0.8, -0.15), taper=0.97)
    # The wind tower, with slots near the top that catch the breeze.
    block(0.62, 0.62, 0.9, 2.55, c, (0.85, 0.3), taper=0.96, top=False)
    block(0.76, 0.76, 2.52, 2.72, w, (0.85, 0.3))
    for turn, dx, dy in ((0, 0, -0.3), (90, 0.3, 0), (180, 0, 0.3), (270, -0.3, 0)):
        decal([rect(u, 1.85, 0.11, 0.58) for u in (-0.17, 0, 0.17)], door(DARK), (0.85 + dx, 0.3 + dy, 0), turn, 0.02)
    for x in (0.38, 1.22):
        tube([(x, -1.4, 0), (x, -1.4, 0.82)], 0.035, M.wood(), sides=4, caps=False)
    box((1.05, 0.62, 0.05), (0.8, -1.18, 0.9), M.main_cloth(), turn=(14, 0, 0), bevel=0)
    framed([arch(-0.4, 0, 0.5, 0.95)], (0, -0.98, 0), 0, tiled(), door(), 0.09)
    framed([rect(0.8, 0, 0.4, 0.68)], (0, -0.94, 0), 0, w, door(DARK))
    framed([arch(-0.45, 0.6, 0.22, 0.42), arch(0.45, 0.6, 0.22, 0.42)], (-1.18, 0, 0), 270, c, door(DARK), 0.05)
    framed([arch(0.4, 0.6, 0.22, 0.42)], (0, 0.98, 0), 180, c, door(DARK), 0.05)
    save_house("b", 500)


def house_c():
    """Rooms round a courtyard, with a palm in the middle."""
    w, c = M.plaster(PALE), M.plaster(CLAY)
    block(2.6, 0.95, -0.4, 1.6, w, (0, 0.78), taper=0.98)
    parapet(2.56, 0.93, 1.57, 0.16, w, (0, 0.78), 0.1)
    for s in (-1, 1):
        block(0.78, 1.6, -0.4, 1.12, w if s > 0 else c, (s * 0.91, -0.48), taper=0.98)
        parapet(0.78, 1.56, 1.1, 0.15, w if s > 0 else c, (s * 0.91, -0.48), 0.1)
    block(1.1, 0.14, -0.4, 0.8, w, (0, -1.18))
    dome(0.42, 1.57, tiled(), (0.72, 0.78), sides=8, tip=False)
    beams(5, 2.2, 1.4, 0.32, way=-1)
    framed([rect(u, 0.75, 0.2, 0.34) for u in (-0.8, 0, 0.8)], (0, 1.25, 0), 180, c, door(DARK), 0.05)
    beams(5, 2.2, 1.4, 1.22)
    framed([arch(0, 0, 0.42, 0.68)], (0, -1.25, 0), 0, tiled(), door(), 0.07)
    framed([arch(-0.3, 0.3, 0.32, 0.85), arch(0.3, 0.3, 0.32, 0.85)], (0, 0.31, 0), 0, tiled(), door(DARK), 0.05)
    for s in (-1, 1):
        framed([rect(0, 0.55, 0.22, 0.3)], (s * 0.91, -1.275, 0), 0, w, door(DARK), 0.05)
        framed([rect(-0.4, 0.5, 0.2, 0.32), rect(0.8, 0.8, 0.2, 0.32)] if s > 0 else [rect(0.4, 0.5, 0.2, 0.32), rect(-0.8, 0.8, 0.2, 0.32)], (s * 1.3, 0, 0), 90 * s % 360, c, door(DARK), 0.05)
    tube([(0, -0.4, 0), (0.05, -0.42, 0.8), (0.0, -0.45, 1.5)], [0.08, 0.06, 0.05], M.wood("#80603a"), sides=4, caps=False)
    fronds = M.leaves("#5d8338")
    for k in range(6):
        a = k / 6 * math.tau + 0.3
        p = lambda r, z, side=0.0: (math.cos(a) * r - math.sin(a) * side, -0.45 + math.sin(a) * r + math.cos(a) * side, z)
        custom([p(0, 1.5), p(0.34, 1.7, 0.13), p(0.34, 1.7, -0.13), p(0.7, 1.35)], [(0, 1, 2), (1, 3, 2)], fronds)
    save_house("c", 500)


def save_house(letter, limit):
    save(f"cities/desert/house-{letter}", texture=256, limit=limit, samples=48)


def grand():
    """The palace: a high arched hall under a blue dome, between two towers."""
    w, c, blue = M.plaster("#e3c391"), M.plaster("#cfa56c"), tiled()
    stone = M.stone("#d2b88c", 2.0)
    block(5.0, 4.2, -0.35, 0.28, stone)
    for i in range(3):
        box((1.7, 0.16, 0.08 + i * 0.07), (0, -2.42 + i * 0.13, 0.04 + i * 0.035), stone, bevel=0)
    # The hall, with a row of blind arches along each side.
    block(4.3, 3.1, 0.2, 2.1, w, (0, 0.3), taper=0.97)
    for i in range(9):
        x = -1.9 + i * 0.475
        block(0.26, 0.2, 2.08, 2.34, w, (x, 1.72))
        if abs(x) > 1.05:
            block(0.26, 0.2, 2.08, 2.34, w, (x, -1.12))
    for s in (-1, 1):
        for i in range(6):
            block(0.2, 0.26, 2.08, 2.34, w, (s * 1.99, -0.85 + i * 0.46))
        framed([arch(u, 0.75, 0.42, 0.95) for u in (-0.95, -0.2, 0.55)], (s * 2.13, 0.3, 0), 90 * s % 360, blue, door(DARK), 0.07)
        framed([arch(s * 1.42, 0.75, 0.36, 0.95)], (0, -1.24, 0), 0, blue, door(DARK), 0.07)
    framed([arch(u, 0.75, 0.42, 0.95) for u in (-1.4, -0.47, 0.47, 1.4)], (0, 1.83, 0), 180, blue, door(DARK), 0.07)
    # The great arch.
    line = arch(0, 0.25, 1.2, 2.05, 0.4)
    recess(2.1, 2.95, line, 0.48, c, blue, (0, -1.75, 0))
    for s in (-1, 1):
        decal([rect(0, 0.25, 0.97, 2.7)], c, (s * 1.05, -1.265, 0), 90 * s % 360, 0.0)
        decal([rect(s * 0.86, 0.35, 0.16, 2.2)], blue, (0, -1.75, 0), 0, 0.02)
    decal([rect(0, 0, 2.1, 0.85)], c, (0, -0.78, 2.95 - 0.85), 180, 0.0)
    sheet([(-1.05, -1.75, 2.95), (1.05, -1.75, 2.95), (1.05, -0.78, 2.95), (-1.05, -0.78, 2.95)], [(0, 1, 2, 3)], c, (0, 0, 1))
    decal([rect(0, 2.52, 1.95, 0.26)], blue, (0, -1.75, 0), 0, 0.03)
    decal([rect(0, 2.6, 1.8, 0.1)], M.gold(), (0, -1.75, 0), 0, 0.04)
    for i in range(5):
        block(0.24, 0.18, 2.93, 3.15, c, (-0.88 + i * 0.44, -1.65))
    decal([arch(0, 0.25, 0.6, 1.15)], door("#6b3a1e"), (0, -1.27, 0), 0, 0.03)
    # The dome on its drum.
    lathe([(0, 2.0), (1.22, 2.0), (1.22, 2.62), (1.3, 2.66), (1.3, 2.76), (0, 2.76)], w, sides=16, at=(0, 0.45, 0), smooth=False)
    for k in range(8):
        a = k / 8 * 360 + 11.25
        r = math.radians(a)
        decal([arch(0, 2.18, 0.26, 0.4)], door(DARK), (math.sin(r) * 1.2, 0.45 - math.cos(r) * 1.2, 0), a, 0.02)
    dome(1.16, 2.74, blue, (0, 0.45), sides=20, tall=1.05)
    # Towers at the front corners, with a gallery in the country's colours.
    for s in (-1, 1):
        at = (s * 2.05, -1.35, 0)
        lathe([(0, 0.1), (0.42, 0.1), (0.34, 3.0), (0.5, 3.12), (0.5, 3.3), (0.3, 3.3), (0.28, 3.85), (0.36, 3.9), (0, 3.9)], w, sides=10, at=at)
        lathe([(0, 2.62), (0.375, 2.62), (0.365, 2.9), (0, 2.9)], M.main_paint(), sides=10, at=at)
        dome(0.33, 3.88, blue, at[:2], sides=10, tall=1.15)
        dome(0.42, 2.08, w, (s * 1.45, 1.15), sides=10, tip=False)
        banner(s * 1.35, -2.0, 2.5)
    save("cities/desert/grand", texture=512, limit=2600, samples=48)


ALL = {"cities/desert/house-a": house_a, "cities/desert/house-b": house_b, "cities/desert/house-c": house_c, "cities/desert/grand": grand}
