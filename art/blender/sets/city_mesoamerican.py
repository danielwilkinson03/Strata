"""Cities of the Maya, Aztecs and Inca. In tile units: a house is about 2.4 wide.

Worked from these descriptions, not from any drawing or model:
- Maya houses with rounded ends and steep thatch: https://en.wikipedia.org/wiki/Maya_architecture
- Aztec flat-roofed houses round a yard: https://en.wikipedia.org/wiki/Aztec_architecture
- Inca fitted stone, sloping doorways and shared yards: https://en.wikipedia.org/wiki/Inca_architecture
- Stepped temples with a roof comb: https://en.wikipedia.org/wiki/Roof_comb
"""
import materials as M
from city_mediterranean import gable
from city_parts import banner, dark, gable_wall, pane, stairs
from kit import box, custom, group, lathe, loft, moved, plate, save, tube

STUCCO, RED, TEAL = "#ead9b5", "#a83c28", "#2f7f78"


def paint(colour):
    return M.surface(f"painted stucco {colour}", colour, 0.85, scale=4, vary=0.3, bump=0.15, wear=0.7)


def house_a():
    """A Maya house with rounded ends."""
    box((2.6, 2.0, 0.5), (0, 0, -0.05), M.stone("#c3b592", 2.5), bevel=0)
    walls = [((0, 0, 0.15), 1.08, 0.78), ((0, 0, 0.5), 1.08, 0.78), ((0, 0, 1.35), 1.08, 0.78)]
    loft(walls, paint(STUCCO), sides=14, power=3.2, caps=False)
    loft([((0, 0, 0.18), 1.11, 0.81), ((0, 0, 0.46), 1.11, 0.81)], paint(RED), sides=14, power=3.2)
    roof = [((0, 0, 1.12), 1.36, 1.06), ((0, 0, 1.24), 1.38, 1.08), ((0, 0, 1.9), 0.98, 0.62), ((0, 0, 2.6), 0.62, 0.12)]
    loft(roof, M.thatch("#c29a55"), sides=14, power=3.0)
    tube([(-0.72, 0, 2.6), (0, 0, 2.66), (0.72, 0, 2.6)], 0.12, M.thatch("#8f6a35"), sides=6)
    for x in (-0.4, 0, 0.4):
        box((0.06, 0.42, 0.06), (x, 0, 2.72), M.wood("#5a3b22"), bevel=0)
    pane(0, -0.79, 0.66, 0.52, 0.95, dark())
    box((0.72, 0.1, 0.1), (0, -0.82, 1.12), M.wood("#5a3b22"), bevel=0)
    pane(0, 0.79, 0.66, 0.5, 0.9, dark(), "y")
    box((0.26, 0.03, 0.8), (0.36, -0.86, 0.72), M.main_cloth(), bevel=0)
    for x, r in ((-0.85, 0.17), (-1.1, 0.12)):
        lathe([(r * 0.6, 0), (r, 0.16), (r * 0.5, 0.3), (r * 0.65, 0.36), (0, 0.34)], M.plaster("#b0623c"), sides=7, at=(x, -0.86, 0.2))
    save("cities/mesoamerican/house-a", texture=256, limit=500, samples=48)


def house_b():
    """An Aztec town house: flat roofs at two heights, bright bands and an awning."""
    white, red = paint(STUCCO), paint(RED)
    box((2.4, 1.3, 1.75), (0, 0.45, 0.575), white, bevel=0, taper=0.96)
    box((1.05, 1.2, 1.35), (-0.68, -0.6, 0.375), paint("#d79b56"), bevel=0, taper=0.96)
    box((2.46, 1.36, 0.42), (0, 0.45, -0.06), red, bevel=0)
    box((2.4, 1.32, 0.16), (0, 0.45, 1.38), red, bevel=0)
    box((2.44, 1.36, 0.08), (0, 0.45, 1.5), white, bevel=0)
    box((1.08, 1.22, 0.14), (-0.68, -0.6, 1.0), paint(TEAL), bevel=0)
    # The upper room, with the stepped points along its roof edge.
    box((1.25, 0.95, 0.95), (0.5, 0.55, 1.98), paint("#d79b56"), bevel=0, taper=0.95)
    box((1.3, 1.0, 0.14), (0.5, 0.55, 2.42), red, bevel=0)
    for x in (0.0, 0.5, 1.0):
        for y in (0.13, 0.97):
            box((0.26, 0.14, 0.2), (x, y, 2.58), white, bevel=0, taper=0.6)
    pane(0.5, 0.08, 1.88, 0.36, 0.62, dark())
    pane(0.55, -0.2, 0.55, 0.5, 0.95, dark(), top=0.9)
    pane(-0.68, -1.19, 0.4, 0.4, 0.8, dark(), top=0.9)
    pane(1.18, 0.45, 0.8, 0.5, 0.35, dark(), "x")
    pane(-1.18, 0.45, 0.8, 0.5, 0.35, dark(), "-x")
    for x in (0.02, 1.1):
        tube([(x, -1.05, -0.2), (x, -1.05, 1.05)], 0.04, M.wood(), sides=5)
    box((1.25, 0.95, 0.04), (0.56, -0.65, 1.15), M.main_cloth(), turn=(8, 0, 0), bevel=0)
    box((1.25, 0.12, 0.05), (0.56, -1.08, 1.09), M.trim_cloth(), turn=(8, 0, 0), bevel=0)
    save("cities/mesoamerican/house-b", texture=256, limit=500, samples=48)


def house_c():
    """An Inca yard: two houses of fitted stone behind one wall."""
    stone, thatch = M.stone("#a39a8a", 3.2), M.thatch("#b8964f")
    for y in (0.72, -0.55):
        wide = 2.4 if y > 0 else 1.15
        x = 0 if y > 0 else -0.62
        box((wide, 0.95 if y > 0 else 1.0, 1.4), (x, y, 0.4), stone, bevel=0, taper=0.95)
        along = "x" if y > 0 else "y"
        w, d = wide * 0.94, 0.9
        gable_wall(w, d, 1.08, 0.85, stone, (x, y), along)
        gable(w, d, 1.08, 0.98, (x, y), 0.2, along, thatch)
    box((1.1, 0.18, 1.0), (0.62, -0.98, 0.2), stone, bevel=0)
    box((0.18, 1.2, 0.96), (1.07, -0.3, 0.18), stone, bevel=0)
    pane(0.55, -1.08, 0.2, 0.4, 0.75, dark("#5b3a22"), top=0.78)
    pane(-0.62, -1.04, 0.5, 0.42, 0.8, dark(), top=0.75)
    pane(0.3, 0.26, 0.5, 0.4, 0.8, dark(), top=0.75)
    for y in (-0.75, -0.3):
        pane(-1.18, y, 0.62, 0.24, 0.34, dark(), "-x", top=0.75)
    pane(1.18, 0.72, 0.62, 0.24, 0.34, dark(), "x", top=0.75)
    for x in (-0.7, 0, 0.7):
        pane(x, 1.18, 0.62, 0.24, 0.34, dark(), "y", top=0.75)
    # Woven cloth drying over the yard wall.
    box((0.05, 0.6, 0.5), (1.19, -0.45, 0.5), M.main_cloth(), bevel=0)
    box((0.3, 0.58, 0.05), (1.085, -0.45, 0.69), M.main_cloth(), bevel=0)
    box((0.07, 0.62, 0.12), (1.19, -0.45, 0.4), M.trim_cloth(), bevel=0)
    save("cities/mesoamerican/house-c", texture=256, limit=500, samples=48)


def temple():
    """The great temple: a steep painted pyramid, one broad stair and a shrine with a roof comb."""
    stucco, red, pale = M.stone("#d8c59b", 1.8), paint(RED), paint("#f0e3c6")
    z, half = -0.3, 2.45
    highs = (0.95, 0.65, 0.6, 0.55, 0.5)
    for i, h in enumerate(highs):
        box((half * 2, half * 2, h), (0, 0.15, z + h / 2), stucco, bevel=0, taper=0.93)
        # Each step ends in an upright painted band.
        lip = half * 2 * 0.95
        box((lip, lip, 0.17), (0, 0.15, z + h - 0.06), red if i % 2 == 0 else pale, bevel=0)
        for s in (-1, 1):
            for x in ((-0.72, 0.72) if i < 3 else ()):
                pane(x * half, 0.15 + s * half * 0.985, z + h * 0.42, 0.3, h * 0.4, paint(TEAL), "y" if s > 0 else "-y", 0.09)
                pane(s * half * 0.985, 0.15 + x * half * 0.6, z + h * 0.42, 0.3, h * 0.4, paint(TEAL), "x" if s > 0 else "-x", 0.09)
        z += h
        half -= 0.37
    top = z
    stairs(1.25, -2.85, -0.85, -0.3, top + 0.02, pale, 12)
    for s in (-1, 1):
        x = s * 0.76
        w = 0.13
        side = [(-2.95, -0.3), (-0.85, -0.3), (-0.85, top + 0.12), (-2.95, 0.12)]
        verts = [(x + e * w, y, h) for e in (-1, 1) for y, h in side]
        custom(verts, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], red)
        # A serpent's head at the foot of each side of the stair.
        box((0.36, 0.5, 0.4), (x, -3.0, 0.12), paint(TEAL), bevel=0.05, taper=0.8)
        box((0.3, 0.34, 0.12), (x, -3.2, 0.0), pale, bevel=0)
    # The shrine on top.
    box((1.75, 1.2, 0.14), (0, 0.3, top + 0.05), pale, bevel=0)
    box((1.6, 1.05, 0.95), (0, 0.3, top + 0.55), red, bevel=0, taper=0.96)
    pane(0, -0.21, top + 0.5, 0.42, 0.76, dark())
    for x in (-0.52, 0.52):
        pane(x, -0.21, top + 0.5, 0.26, 0.66, dark())
    box((1.8, 1.25, 0.16), (0, 0.3, top + 1.08), pale, bevel=0)
    box((1.7, 1.15, 0.36), (0, 0.3, top + 1.33), paint(TEAL), bevel=0, taper=0.88)
    for x in (-0.55, 0, 0.55):
        pane(x, -0.26, top + 1.33, 0.3, 0.24, M.gold(), deep=0.14)
    box((1.55, 1.0, 0.1), (0, 0.3, top + 1.55), pale, bevel=0)
    comb = [(-0.72, 0), (0.72, 0), (0.72, 0.5), (0.5, 0.5), (0.5, 0.85), (0.25, 0.85), (0.25, 1.15), (-0.25, 1.15), (-0.25, 0.85), (-0.5, 0.85), (-0.5, 0.5), (-0.72, 0.5)]
    plate(comb, 0.26, red, at=(0, 0.45, top + 1.58), bevel=0)
    for x, up in ((-0.42, 0.25), (0, 0.25), (0.42, 0.25), (-0.2, 0.62), (0.2, 0.62)):
        for f, y in (("-y", 0.32), ("y", 0.58)):
            pane(x, y, top + 1.58 + up, 0.2, 0.22, pale, f)
    pane(0, 0.32, top + 2.52, 0.24, 0.24, M.gold())
    # Fire bowls by the shrine, and the country's banners at the foot of the stair.
    for x in (-0.72, 0.72):
        lathe([(0.08, 0), (0.08, 0.12), (0.17, 0.26), (0.13, 0.26), (0, 0.2)], M.stone("#8d8474"), sides=7, at=(x, -0.62, top))
        lathe([(0.11, 0), (0.08, 0.14), (0, 0.32)], M.surface("fire", "#ff9a2e", 0.7, pattern="plain", glow=2.0, wear=0), sides=5, at=(x, -0.62, top + 0.2))
    for x in (-1.75, 1.75):
        tube([(x, -2.62, -0.2), (x, -2.62, 2.45)], 0.05, M.wood("#5a3b22"), sides=5)
        banner(x, -2.69, 2.35, 1.5, 0.5)


def grand():
    """The temple, made to fit: its stair must stay clear of the first ring of houses."""
    with group() as g:
        temple()
    moved(g.parts, (0, 0.33, -0.04), scale=0.88)
    save("cities/mesoamerican/grand", texture=512, limit=2600, samples=48)


ALL = {f"cities/mesoamerican/{k}": f for k, f in (("house-a", house_a), ("house-b", house_b), ("house-c", house_c), ("grand", grand))}
