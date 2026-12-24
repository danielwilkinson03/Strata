"""Northern cities: steep roofs, timber-framed walls, brick gables and a stone great hall. In tile units.

Worked from these real ways of building:
- Timber frames filled with plaster: https://en.wikipedia.org/wiki/Timber_framing
- Brick town houses with stepped gables: https://en.wikipedia.org/wiki/Crow-stepped_gable
- Halls with pointed arches, buttresses and spires: https://en.wikipedia.org/wiki/Gothic_architecture
"""
import math

import materials as M
from city_mediterranean import gable
from city_parts import arch, banner, beam, block, decal, door, framed, glass, rect
from kit import box, lathe, save, tube

CREAM = "#ece0c4"
SLATE = "#4f5a68"


def oak():
    return M.wood("#4a3120")


def slates(colour=SLATE):
    return M.roof_tiles(colour, 2.6)


def frame(w, z0, z1, at, turn, posts=3, braces=True):
    """Timbers on one wall: posts, rails and slanting braces in the end panels."""
    step = w / posts
    lines = [beam(-w / 2 + step * i, z0, -w / 2 + step * i, z1, 0.1) for i in range(posts + 1)]
    lines += [beam(-w / 2, z, w / 2, z, 0.1) for z in (z0 + 0.05, z1 - 0.05)]
    if braces:
        lines += [beam(-w / 2 + step, z0 + 0.06, -w / 2, z1 - 0.1, 0.08), beam(w / 2 - step, z0 + 0.06, w / 2, z1 - 0.1, 0.08)]
    decal(lines, oak(), at, turn, 0.03)


def gable_frame(half, z, rise, at, turn):
    decal([beam(-half * 0.55, z + rise * 0.4, half * 0.55, z + rise * 0.4, 0.09), beam(0, z, 0, z + rise * 0.92, 0.09), beam(-half * 0.92, z + 0.04, 0, z + rise * 0.96, 0.09), beam(half * 0.92, z + 0.04, 0, z + rise * 0.96, 0.09)], oak(), at, turn, 0.03)


def chimney(x, y, z0, z1, mat=None):
    block(0.32, 0.32, z0, z1, mat or M.bricks("#8f4c38"), (x, y))
    block(0.4, 0.4, z1 - 0.14, z1 - 0.02, M.stone("#9a958a"), (x, y))


def house_a():
    """A cottage with a thatched roof."""
    w = M.plaster(CREAM)
    block(2.2, 1.6, -0.35, 0.22, M.stone("#9a958a"))
    block(2.1, 1.5, 0.2, 1.2, w, top=False)
    gable(2.1, 1.5, 1.2, 1.25, over=0.2, mat=M.thatch("#b8944e"), end=w)
    # A thicker layer covers the ridge, and a small window looks out of the roof.
    gable(2.16, 0.56, 2.06, 0.47, over=0.19, mat=M.thatch("#94713a"))
    block(0.5, 0.8, 1.25, 1.72, w, (-0.45, -0.38), top=False)
    gable(0.5, 0.9, 1.72, 0.38, (-0.45, -0.33), over=0.12, along="y", mat=M.thatch("#b8944e"), end=w)
    framed([rect(-0.45, 1.38, 0.24, 0.28)], (0, -0.78, 0), 0, oak(), glass(), 0.05)
    frame(2.1, 0.2, 1.2, (0, -0.75, 0), 0, 4)
    frame(2.1, 0.2, 1.2, (0, 0.75, 0), 180, 4)
    for s in (-1, 1):
        frame(1.5, 0.2, 1.2, (s * 1.05, 0, 0), 90 * s % 360, 2)
        gable_frame(0.75, 1.2, 1.25, (s * 1.05, 0, 0), 90 * s % 360)
    decal([rect(-0.26, 0.0, 0.4, 0.9)], door("#6b4124"), (0, -0.75, 0), 0, 0.06)
    framed([rect(0.26, 0.5, 0.32, 0.36)], (0, -0.75, 0), 0, oak(), glass(), 0.05)
    framed([rect(-0.26, 0.5, 0.32, 0.36), rect(0.26, 0.5, 0.32, 0.36)], (0, 0.75, 0), 180, oak(), glass(), 0.05)
    chimney(0.62, 0.22, 1.5, 2.85, M.stone("#948d80"))
    save("cities/northern/house-a", texture=256, limit=500, samples=48)


def house_b():
    """A tall brick town house with stepped gables."""
    brick, pale = M.bricks("#a4553c", scale=2.6), M.stone("#d8ccb2")
    block(1.7, 2.1, -0.35, 2.05, brick, top=False)
    gable(1.7, 2.0, 2.05, 1.05, over=0.02, along="y", mat=slates("#75605a"))
    # Each gable climbs above the roof in steps.
    for y, turn in ((-1.05, 0), (1.05, 180)):
        steps = [(0.85, 2.05), (0.85, 2.4), (0.6, 2.4), (0.6, 2.75), (0.36, 2.75), (0.36, 3.1), (0.16, 3.1), (0.16, 3.38)]
        line = [(-u, v) for u, v in steps] + [(u, v) for u, v in reversed(steps)]
        decal([line], brick, (0, y, 0), turn, 0.02, 0.2)
        inner = [(-u, v) for u, v in steps] + [(u, v) for u, v in reversed(steps)]
        decal([inner], brick, (0, y, 0), turn + 180, 0.18)
        caps = [rect(s * u, v - 0.02, wide, 0.09) for s in (-1, 1) for u, v, wide in ((0.73, 2.4, 0.32), (0.48, 2.75, 0.3))] + [rect(0, 3.36, 0.42, 0.1)]
        decal(caps, pale, (0, y, 0), turn, 0.05, 0.26)
        decal([[(-u, v) for u, v in c] for c in caps], pale, (0, y, 0), turn + 180, 0.21)
    framed([rect(u, v, 0.28, 0.44) for v in (1.3, 2.12) for u in (-0.32, 0.32)] + [rect(0.38, 0.4, 0.34, 0.48)], (0, -1.07, 0), 0, pale, glass(), 0.05)
    framed([rect(u, v, 0.28, 0.44) for v in (0.5, 1.35) for u in (-0.4, 0.4)], (0, 1.07, 0), 180, pale, glass(), 0.05)
    framed([arch(-0.35, 0, 0.42, 0.92, 0.25)], (0, -1.05, 0), 0, pale, door("#3e5a48"), 0.07)
    for s in (-1, 1):
        framed([rect(u, v, 0.26, 0.4) for u, v in ((-0.5, 1.35), (0.5, 1.35), (0, 0.5))], (s * 0.85, 0, 0), 90 * s % 360, pale, glass(), 0.05)
    # A shop sign and awning.
    box((0.75, 0.42, 0.04), (0.38, -1.28, 1.02), M.main_cloth(), turn=(24, 0, 0), bevel=0)
    chimney(0.5, 0.35, 2.3, 3.45)
    save("cities/northern/house-b", texture=256, limit=500, samples=48)


def house_c():
    """A merchant's house: stone below, timber frames above, with a cross wing."""
    w, stone = M.plaster(CREAM), M.stone("#aaa291")
    block(2.4, 1.2, -0.35, 1.0, stone, (0, 0.35), top=False)
    block(2.5, 1.3, 1.0, 1.75, w, (0, 0.35), top=False)
    gable(2.5, 1.3, 1.75, 1.05, (0, 0.35), over=0.14, mat=slates("#9a4a34"), end=w)
    # The cross wing stands out towards the street.
    block(1.1, 1.3, -0.35, 1.0, stone, (-0.62, -0.62), top=False)
    block(1.2, 1.4, 1.0, 1.75, w, (-0.62, -0.62), top=False)
    gable(1.2, 1.6, 1.75, 0.95, (-0.62, -0.52), over=0.12, along="y", mat=slates("#9a4a34"), end=w)
    frame(1.2, 1.0, 1.75, (-0.62, -1.32, 0), 0, 3)
    gable_frame(0.6, 1.75, 0.95, (-0.62, -1.34, 0), 0)
    frame(1.3, 1.0, 1.75, (0.62, -0.3, 0), 0, 3, False)
    frame(2.5, 1.0, 1.75, (0, 1.0, 0), 180, 5)
    frame(1.3, 1.0, 1.75, (1.25, 0.35, 0), 90, 2)
    gable_frame(0.65, 1.75, 1.05, (1.25, 0.35, 0), 90)
    frame(2.3, 1.0, 1.75, (-1.25, -0.15, 0), 270, 4)
    gable_frame(0.65, 1.75, 1.05, (-1.25, 0.35, 0), 270)
    framed([rect(-0.62, 1.2, 0.3, 0.38), rect(-0.62, 0.35, 0.5, 0.42)], (0, -1.32, 0), 0, oak(), glass(), 0.04)
    framed([rect(0.62, 1.2, 0.3, 0.38)], (0, -0.3, 0), 0, oak(), glass(), 0.04)
    framed([arch(0.55, 0, 0.44, 0.85, 0.25)], (0, -0.25, 0), 0, M.stone("#cfc5ae"), door("#6b4124"), 0.07)
    framed([rect(-0.5, 1.2, 0.3, 0.38), rect(0.5, 1.2, 0.3, 0.38)], (0, 1.0, 0), 180, oak(), glass(), 0.04)
    chimney(0.7, 0.55, 2.2, 3.15)
    save("cities/northern/house-c", texture=256, limit=500, samples=48)


def spire(r, z, high, mat, at, sides=8):
    lathe([(r, z - 0.05), (r * 0.9, z + 0.1), (r * 0.42, z + high * 0.5), (0, z + high)], mat, sides=sides, at=(*at, 0), smooth=False)
    top = z + high
    lathe([(0.03, top - 0.1), (0.07, top + 0.04), (0.02, top + 0.12), (0, top + 0.32)], M.gold(), sides=5, at=(*at, 0))


def grand():
    """The great hall: pointed windows between buttresses, a clock tower and slate spires."""
    stone, pale, roof = M.bricks("#b9ae96", "#8b816c", 1.3), M.surface("dressed stone", "#ddd4bf", 0.85, vary=0.2, wear=0.5), slates()
    block(5.0, 4.2, -0.35, 0.16, M.stone("#a39c8b", 2.0))
    # The hall runs across, behind the tower.
    block(4.2, 2.3, 0.1, 2.3, stone, (0, 0.55), top=False)
    gable(4.2, 2.3, 2.3, 1.7, (0, 0.55), over=0.12, mat=roof, end=stone)
    decal([rect(0, 2.12, 4.2, 0.14)], pale, (0, -0.6, 0), 0, 0.06, 0.06)
    decal([rect(0, 2.12, 4.2, 0.14)], pale, (0, 1.7, 0), 180, 0.06, 0.06)
    windows = glass("#3b6684")
    front = [s * u for s in (-1, 1) for u in (1.13, 1.72)]
    framed([arch(u, 0.65, 0.32, 1.25) for u in front], (0, -0.6, 0), 0, pale, windows, 0.07)
    framed([arch(u, 0.65, 0.36, 1.25) for u in (-1.5, -0.75, 0, 0.75, 1.5)], (0, 1.7, 0), 180, pale, windows, 0.07)
    for u in (-1.87, -1.12, -0.37, 0.37, 1.12, 1.87):
        block(0.2, 0.42, 0.1, 1.75, stone, (u, 1.86), taper=0.92)
    for s in (-1, 1):
        for u in (1.42, 1.99):
            block(0.18, 0.4, 0.1, 1.75, stone, (s * u, -0.76), taper=0.92)
        turn = 90 * s % 360
        framed([arch(0, 0.7, 0.8, 1.9)], (s * 2.1, 0.55, 0), turn, pale, windows, 0.09)
        decal([beam(u, 0.7, u, 2.2, 0.05) for u in (-0.13, 0.13)] + [beam(-0.4, 1.5, 0.4, 1.5, 0.05)], pale, (s * 2.1, 0.55, 0), turn, 0.06)
        decal([[(math.cos(k / 8 * math.tau) * 0.22, 2.95 + math.sin(k / 8 * math.tau) * 0.22) for k in range(8)]], windows, (s * 2.1, 0.55, 0), turn, 0.03)
        # Round turrets at the corners.
        for y in (-0.62, 1.72):
            lathe([(0.3, 0.1), (0.27, 2.6), (0.36, 2.72), (0.36, 2.95)], stone, sides=8, at=(s * 2.1, y, 0), smooth=False)
            spire(0.4, 2.95, 1.15, roof, (s * 2.1, y))
        # Dormers on the roof.
        x = s * 1.35
        block(0.42, 0.7, 2.5, 3.0, pale, (x, -0.02), top=False)
        gable(0.42, 0.8, 3.0, 0.32, (x, 0.02), over=0.07, along="y", mat=roof, end=pale)
        decal([rect(0, 2.68, 0.24, 0.3)], windows, (x, -0.37, 0), 0, 0.02)
    # The tower, with the door at its foot.
    y = -0.85
    block(1.5, 1.5, 0.1, 4.0, stone, (0, y), top=False)
    for z in (1.75, 2.75):
        block(1.58, 1.58, z, z + 0.12, pale, (0, y))
    block(1.66, 1.66, 3.86, 4.08, pale, (0, y))
    for s in (-1, 1):
        for t in (-1, 1):
            block(0.26, 0.26, 0.1, 3.86, pale, (s * 0.7, y + t * 0.7), taper=0.96)
            spire(0.17, 4.05, 0.7, pale, (s * 0.68, y + t * 0.68), 4)
    spire(0.72, 4.05, 2.0, roof, (0, y))
    framed([arch(0, 0.16, 0.66, 1.3)], (0, y - 0.75, 0), 0, pale, door("#5a3520"), 0.12)
    for turn, dx, dy in ((0, 0, -0.75), (90, 0.75, 0), (180, 0, 0.75), (270, -0.75, 0)):
        at = (dx, y + dy, 0)
        framed([arch(-0.24, 2.95, 0.26, 0.8), arch(0.24, 2.95, 0.26, 0.8)], at, turn, pale, door("#2f2a2a"), 0.05)
        if turn != 180:
            disc = lambda r: [(math.cos(k / 12 * math.tau) * r, 2.3 + math.sin(k / 12 * math.tau) * r) for k in range(12)]
            decal([disc(0.33)], M.gold(), at, turn, 0.03)
            decal([disc(0.27)], M.plaster("#f1ead8"), at, turn, 0.045)
            decal([beam(0, 2.3, 0, 2.52, 0.045), beam(0, 2.3, 0.14, 2.24, 0.045)], M.surface("clock hands", "#26222a", 0.5, pattern="plain", wear=0), at, turn, 0.06)
    for i in range(3):
        box((1.3 - i * 0.15, 0.16, 0.06 + i * 0.06), (0, -2.02 + i * 0.14, 0.17 + i * 0.03), pale, bevel=0)
    for s in (-1, 1):
        banner(s * 1.25, -1.75, 2.45)
    save("cities/northern/grand", texture=512, limit=2600, samples=48)


ALL = {"cities/northern/house-a": house_a, "cities/northern/house-b": house_b, "cities/northern/house-c": house_c, "cities/northern/grand": grand}
