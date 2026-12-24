"""Buildings of the industrial, modern and future eras, which every country shares. In tile units.

Worked from these descriptions, not from any drawing or model:
- Factories with rows of north-facing roof windows: https://en.wikipedia.org/wiki/Saw-tooth_roof
- Rows of joined brick houses: https://en.wikipedia.org/wiki/Terraced_house
- Stepped towers of the 1920s and 1930s: https://en.wikipedia.org/wiki/Art_Deco_architecture
- Towers hung with glass: https://en.wikipedia.org/wiki/Curtain_wall_(architecture)
- Towers planted with trees: https://en.wikipedia.org/wiki/Green_building
"""
import math

import materials as M
from city_mediterranean import gable
from city_parts import dark, gable_wall, pane, parapet, rotated
from kit import blob, box, custom, lathe, save, tube

BRICK, SOOT = "#9c4f38", "#7d3f30"
LIMESTONE, CONCRETE = "#d9ccb0", "#b9b8b0"


def glazed(name, glass, frame, wide=0.24, tall=0.3, gap=0.05, light="#7fa6b8", rough=0.28, metal=0.25):
    """Rows of windows. wide and tall are the size of one, and gap is half the wall between two."""
    known = name in M._cache
    m = M.surface(name, glass, rough, metal, pattern="windows", scale=1.0, second=frame, vary=0.12, bump=0.25, wear=0.2)
    if known:
        return m
    nt = m.node_tree
    grid = next(n for n in nt.nodes if n.type == "TEX_BRICK")
    grid.inputs["Brick Width"].default_value = wide
    grid.inputs["Row Height"].default_value = tall
    grid.inputs["Mortar Size"].default_value = gap
    # Some panes catch more sky than others.
    grid.inputs["Color1"].default_value = M.rgb(glass)
    grid.inputs["Color2"].default_value = M.rgb(light)
    mix = next(n for n in nt.nodes if n.type == "MIX" and any(k.from_node == grid for k in n.inputs[0].links))
    nt.links.new(grid.outputs["Color"], mix.inputs[6])
    return m


def slate():
    return M.roof_tiles("#5a6068", 2.6)


def concrete(colour=CONCRETE):
    return M.surface(f"concrete {colour}", colour, 0.82, scale=3, vary=0.18, bump=0.12, wear=0.4)


def white():
    return M.surface("white shell", "#e9ecec", 0.35, scale=2, vary=0.06, bump=0.03, wear=0.3)


def factory():
    brick, trim = M.bricks(BRICK), M.stone("#c9b793", 2.5)
    glass = glazed("factory glass", "#33505a", "#8b9490", 0.17, 0.17, 0.018, "#86a9ac")
    box((2.6, 2.0, 1.6), (0, 0.15, 0.5), brick, bevel=0)
    box((2.68, 2.08, 0.1), (0, 0.15, 1.3), trim, bevel=0)
    # Saw-tooth roof: upright glass to the front of each tooth, slate falling away behind.
    for i in range(3):
        y = -0.85 + i * 0.667
        custom([(x, yy, z) for x in (-1.3, 1.3) for yy, z in ((y, 1.3), (y, 1.86), (y + 0.667, 1.34), (y + 0.667, 1.3))], [(0, 1, 2, 3), (7, 6, 5, 4), (1, 5, 6, 2), (0, 4, 5, 1), (2, 6, 7, 3)], slate())
        pane(0, y, 1.58, 2.4, 0.42, glass)
    for x in (-0.95, 0.95):
        pane(x, -0.85, 0.72, 0.44, 0.8, trim)
        pane(x, -0.85, 0.72, 0.34, 0.7, glass, deep=0.1)
    pane(0, -0.85, 0.42, 0.9, 1.0, trim)
    pane(0, -0.85, 0.36, 0.74, 0.88, M.main_paint(), deep=0.1)
    for s, f in ((-1, "-x"), (1, "x")):
        for y in (-0.45, 0.15, 0.75):
            pane(s * 1.3, y, 0.72, 0.36, 0.7, glass, f)
    # The chimney, with the country's colours round its neck.
    at = (0.85, 1.35, 0)
    box((0.75, 0.6, 1.5), (0.85, 1.3, 0.45), M.bricks(SOOT), bevel=0)
    lathe([(0.27, 1.1), (0.17, 4.0), (0.24, 4.06), (0.24, 4.2), (0.14, 4.2), (0.12, 4.0), (0, 4.0)], M.bricks(SOOT), sides=10, at=at)
    lathe([(0.17, 3.45), (0.22, 3.45), (0.21, 3.8), (0.16, 3.8)], M.main_paint(), sides=10, at=at)
    # A tank on the yard side.
    lathe([(0.3, -0.3), (0.3, 1.5), (0.2, 1.68), (0, 1.72)], M.iron("#6f7a7c"), sides=10, at=(-0.95, 1.4, 0))
    tube([(-0.95, 1.4, 1.6), (-0.95, 1.4, 2.0), (-0.3, 1.0, 2.0), (-0.3, 0.8, 1.5)], 0.06, M.iron("#8a5a3c"), sides=5)
    save("cities/industrial/factory", texture=256, limit=500, samples=48)


def terrace():
    """Three joined houses under one slate roof."""
    trim = M.stone("#dccfae", 2.5)
    pot = M.plaster("#b8623c")
    for i, colour in enumerate((BRICK, "#b06a45", SOOT)):
        x = (i - 1) * 0.88
        box((0.88, 1.6, 2.1), (x, 0.1, 0.75), M.bricks(colour), bevel=0)
        # A bay window beside each door.
        box((0.42, 0.26, 0.95), (x + 0.17, -0.8, 0.25), trim, bevel=0)
        pane(x + 0.17, -0.93, 0.4, 0.32, 0.46, dark("#35586b"))
        pane(x - 0.23, -0.7, 0.3, 0.26, 0.72, M.main_paint() if i == 1 else dark(("#2f5a45", "", "#28405e")[i]))
        for dx in (-0.23, 0.2):
            pane(x + dx, -0.7, 1.28, 0.24, 0.42, dark("#35586b"))
        pane(x, 0.9, 1.2, 0.3, 0.42, dark("#35586b"), "y")
    box((2.7, 1.68, 0.07), (0, 0.1, 0.92), trim, bevel=0)
    gable_wall(2.62, 1.58, 1.78, 0.72, M.bricks(SOOT), (0, 0.1))
    gable(2.62, 1.6, 1.78, 0.78, (0, 0.1), 0.12, mat=slate())
    for x in (-1.2, -0.44, 0.44, 1.2):
        box((0.24, 0.42, 0.75), (x, 0.15, 2.6), M.bricks(SOOT), bevel=0)
        lathe([(0.07, 0), (0.05, 0.2), (0, 0.2)], pot, sides=5, at=(x, 0.05, 2.97))
    save("cities/industrial/terrace", texture=256, limit=500, samples=48)


def block_a():
    """Post-war flats with long balconies."""
    wall = concrete("#ddd3bf")
    glass = glazed("flat glass", "#2c4452", "#e2dac8", 0.36, 0.62, 0.06)
    box((2.4, 1.5, 4.3), (0, 0.15, 1.85), glass, bevel=0)
    for s in (-1, 1):
        box((0.14, 1.66, 4.4), (s * 1.2, 0.15, 1.9), wall, bevel=0)
    box((0.5, 1.8, 4.7), (-0.15, 0.17, 2.05), M.plaster("#b9643f"), bevel=0)
    for k in range(6):
        z = 0.62 + k * 0.62
        box((2.4, 1.62, 0.09), (0, 0.15, z), wall, bevel=0)
        for x, w in ((-0.78, 0.72), (0.63, 0.98)):
            box((w, 0.4, 0.07), (x, -0.78, z), wall, bevel=0)
            box((w + 0.03, 0.05, 0.24), (x, -0.965, z + 0.12), M.main_paint() if k % 2 else white(), bevel=0)
    box((2.62, 1.76, 0.1), (0, 0.15, 4.05), wall, bevel=0)
    parapet(2.46, 1.62, 4.09, wall, (0, 0.15), 0.13, 0.08)
    for x, y in ((0.75, 0.35), (0.75, -0.2)):
        box((0.36, 0.3, 0.24), (x, y, 4.2), M.steel(), bevel=0)
    pane(-0.15, -0.75, 0.32, 0.36, 0.64, dark())
    save("cities/modern/block-a", texture=256, limit=600, samples=48)


def block_b():
    """A brick office and shop building with a water tank on its roof."""
    brick, lime = M.bricks("#a8603f"), M.stone(LIMESTONE, 2.0)
    glass = glazed("shop glass", "#2b4653", "#3a3a3a", 0.42, 0.7, 0.025)
    panes = glazed("office glass", "#2f4a58", "#a8603f", 0.4, 0.62, 0.1)
    box((2.35, 2.1, 1.1), (0, 0, 0.25), glass, bevel=0)
    box((2.35, 2.1, 2.55), (0, 0, 2.05), panes, bevel=0)
    for x in (-1.12, 1.12):
        for y in (-0.99, 0.99):
            box((0.26, 0.26, 3.6), (x, y, 1.5), lime, bevel=0)
    for k in (-0.36, 0.36):
        box((0.16, 2.2, 3.58), (k, 0, 1.5), brick, bevel=0)
        box((2.45, 0.16, 3.58), (0, k, 1.5), brick, bevel=0)
    box((2.52, 2.28, 0.16), (0, 0, 0.84), lime, bevel=0)
    box((2.7, 2.45, 0.16), (0, 0, 3.36), lime, bevel=0)
    parapet(2.5, 2.25, 3.42, brick, high=0.22)
    box((2.2, 0.5, 0.05), (0, -1.3, 0.68), M.main_cloth(), turn=(20, 0, 0), bevel=0)
    box((2.2, 0.04, 0.14), (0, -1.54, 0.54), M.trim_cloth(), bevel=0)
    # The tank stands on legs and has a pointed lid.
    at = (0.5, 0.35)
    for dx in (-0.25, 0.25):
        for dy in (-0.25, 0.25):
            box((0.06, 0.06, 0.55), (at[0] + dx, at[1] + dy, 3.65), M.iron(), bevel=0)
    lathe([(0, 3.88), (0.4, 3.88), (0.4, 4.42), (0.46, 4.44), (0, 4.75)], M.wood("#86603c"), sides=10, at=(*at, 0), smooth=False)
    box((0.6, 0.7, 0.5), (-0.6, 0.4, 3.65), brick, bevel=0)
    box((0.35, 0.35, 0.22), (-0.55, -0.5, 3.52), M.steel(), bevel=0)
    save("cities/modern/block-b", texture=256, limit=500, samples=48)


def tower_a():
    """A glass tower: two slabs side by side, each cut off at a slant."""
    lines = glazed("tower glass", "#27506e", "#a9bcc6", 0.2, 0.27, 0.02, "#6fa3c0", 0.16, 0.45)
    deep = glazed("tower glass dark", "#1d3547", "#6d8391", 0.2, 0.27, 0.018, "#41708c", 0.16, 0.45)
    steel = M.steel("#c3ccd2")
    box((2.6, 2.4, 0.85), (0, 0, 0.12), concrete("#c9c6bc"), bevel=0)
    pane(0, -1.2, 0.2, 2.2, 0.42, glazed("lobby glass", "#2b4653", "#8c9aa2", 0.3, 0.6, 0.02, "#e0c990"))

    def slab(x0, x1, y0, y1, left, right, mat):
        """A box whose top slants from left to right, with a steel cap."""
        at = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        tops = [left, right, right, left]
        custom([(x, y, 0.5) for x, y in at] + [(x, y, t) for (x, y), t in zip(at, tops)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], mat)
        e = 0.05
        rim = [(x0 - e, y0 - e), (x1 + e, y0 - e), (x1 + e, y1 + e), (x0 - e, y1 + e)]
        custom([(x, y, t - 0.04) for (x, y), t in zip(rim, tops)] + [(x, y, t + 0.08) for (x, y), t in zip(rim, tops)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)], steel)

    slab(-1.0, 0.12, -0.75, 0.8, 5.5, 6.9, lines)
    slab(0.12, 0.95, -0.95, 0.6, 5.7, 4.7, deep)
    # Bands where the machine floors are, and bright corners.
    for z in (2.4, 4.3):
        box((1.21, 1.65, 0.2), (-0.44, 0.025, z), steel, bevel=0)
        box((0.92, 1.64, 0.2), (0.53, -0.175, z - 0.3), steel, bevel=0)
    for x, y, h in ((-1.0, -0.75, 5.0), (0.95, -0.95, 4.2), (0.12, -0.95, 5.2)):
        box((0.07, 0.07, h), (x, y, 0.5 + h / 2), steel, bevel=0)
    pane(-0.44, -0.76, 5.2, 0.98, 0.42, M.main_paint(), deep=0.1)
    tube([(-0.12, 0.2, 6.5), (-0.12, 0.2, 7.9)], [0.05, 0.015], steel, sides=5)
    for x, y in ((-1.15, -1.05), (1.12, -1.08), (1.12, 0.95)):
        blob((0.2, 0.2, 0.22), (x, y, 0.68), M.leaves(), detail=1)
    save("cities/modern/tower-a", texture=256, limit=500, samples=48)


def tower_b():
    """A stepped stone tower of the 1930s with a bright metal crown."""
    lime = M.stone(LIMESTONE, 1.4)
    glass = glazed("deco glass", "#32404a", "#b7a684", 0.26, 0.34, 0.05, "#6c8794")
    levels = ((1.15, -0.3, 2.3), (0.92, 2.3, 4.2), (0.66, 4.2, 5.5))
    for r, low, high in levels:
        box((r * 1.92, r * 1.92, high - low), (0, 0, (low + high) / 2), glass, bevel=0)
        # Piers run the whole height, which makes it look taller.
        for k in (-0.31, 0.31):
            box((0.13, r * 2.02, high + 0.2 - low), (k * r, 0, (high + 0.2 + low) / 2), lime, bevel=0)
            box((r * 2.02, 0.13, high + 0.19 - low), (0, k * r, (high + 0.19 + low) / 2), lime, bevel=0)
            for j in (-1, 1):
                w = 0.28 * r + 0.06
                box((w, w, high + 0.12 - low), (math.copysign(r - w / 2 + 0.02, k), j * (r - w / 2 + 0.02), (high + 0.12 + low) / 2), lime, bevel=0)
        box((r * 1.98, r * 1.98, 0.08), (0, 0, high), lime, bevel=0)
    crown = M.bronze("#c79a4a")
    for r, low, high in ((0.44, 5.5, 5.95), (0.3, 5.95, 6.3), (0.17, 6.3, 6.6)):
        box((r * 2, r * 2, high - low), (0, 0, (low + high) / 2), crown, bevel=0, taper=0.85)
    tube([(0, 0, 6.5), (0, 0, 7.7)], [0.07, 0.01], M.steel(), sides=6)
    pane(0, -1.17, 0.35, 0.6, 1.1, crown, deep=0.09)
    pane(0, -1.17, 0.25, 0.4, 0.85, dark(), deep=0.13)
    pane(0, -1.17, 1.75, 0.42, 1.05, M.main_cloth(), deep=0.13)
    pane(0, -1.17, 2.05, 0.46, 0.14, M.trim_cloth(), deep=0.16)
    save("cities/modern/tower-b", texture=256, limit=500, samples=48)


def future_a():
    """A twisting tower, with a garden terrace that climbs round it like a spiral stair."""
    glass = glazed("garden glass", "#1f5a66", "#cfe0e0", 0.22, 0.3, 0.014, "#6fc0c4", 0.15, 0.4)
    green = M.leaves("#4f8a3c")
    levels, sides, step, spin = 8, 8, 0.8, 15

    def ring(r, turn):
        """A square with its corners cut."""
        k = 0.62
        return rotated([(x * r, y * r) for x, y in ((1, -k), (1, k), (k, 1), (-k, 1), (-1, k), (-1, -k), (-k, -1), (k, -1))], turn)

    loop = lambda o, u: [(o + k, o + (k + 1) % sides, u + (k + 1) % sides, u + k) for k in range(sides)]
    radius = lambda i: 0.98 - 0.045 * i
    verts = [(x, y, 0.3 + i * step if i else -0.3) for i in range(levels + 1) for x, y in ring(radius(i), i * spin)]
    custom(verts, [f for i in range(levels) for f in loop(i * sides, (i + 1) * sides)], glass)
    for i in range(1, levels):
        z, turn, r = 0.3 + i * step, i * spin, radius(i)
        # Each floor reaches out towards one corner, a step further round than the floor below.
        way = math.radians(-100 + i * 52)
        dx, dy = math.cos(way) * 0.24, math.sin(way) * 0.24
        rim = [(x + dx, y + dy) for x, y in ring(r * 1.13, turn)]
        custom([(x, y, zz) for zz in (z - 0.05, z + 0.07) for x, y in rim], [*loop(0, sides), tuple(range(sides, 2 * sides)), tuple(range(sides - 1, -1, -1))], white())
        reach = r * 1.02 + 0.13
        blob((0.27, 0.27, 0.22), (math.cos(way) * reach, math.sin(way) * reach, z + 0.17), green, detail=1 if i % 2 else 0, seed=i)
    # A crown in the country's colours, round a roof garden.
    top, r = 0.3 + levels * step, radius(levels)
    crown = [ring(r * k, levels * spin + t) for k, t in ((1.12, 0), (1.0, 8), (0.86, 8))]
    custom([(x, y, z) for loop_, z in zip(crown, (top - 0.08, top + 0.42, top + 0.42)) for x, y in loop_] + [(x, y, top + 0.1) for x, y in crown[2]], [*loop(0, 8), *loop(8, 16), *loop(16, 24), tuple(range(24, 32)), tuple(range(7, -1, -1))], M.main_paint())
    blob((0.42, 0.42, 0.36), (0, 0, top + 0.3), green, detail=1)
    save("cities/future/tower-a", texture=256, limit=600, samples=48)


def future_b():
    """Two curved shells leaning together, joined by a ring that gathers sunlight."""
    glass = glazed("sail glass", "#1c4a72", "#bcd2de", 0.24, 0.3, 0.014, "#5fb0d8", 0.14, 0.45)
    shell = white()
    rows = 7
    for s in (-1, 1):
        high = 7.0 if s < 0 else 5.8

        def skin(angles, grow):
            """Rows of points up the curved outside. The top is cut at a slant, so each shell ends in a point."""
            out = []
            for j in range(rows):
                t = j / (rows - 1)
                r = (1.0 + 0.18 * math.sin(t * math.pi)) * (1 - 0.62 * t**2.2)
                for a in angles:
                    y = math.sin(math.radians(a))
                    out.append((s * (0.12 + math.cos(math.radians(a)) * r * grow), y * r * 1.05 * grow, -0.3 + (high + 0.3) * t - 0.9 * t**3 * (y + 1) / 2))
            return out

        # The white body is closed, and flat on the side towards the other shell. The glass lies over it.
        m = 7
        body = skin([-86, -72, -36, 0, 36, 72, 86], 1.0)
        faces = [(j * m + k, j * m + (k + 1) % m, (j + 1) * m + (k + 1) % m, (j + 1) * m + k) for j in range(rows - 1) for k in range(m)]
        custom(body, [*faces, tuple(range(m)), tuple(range((rows - 1) * m, rows * m))], shell)
        n = 5
        sheet = skin([-72, -36, 0, 36, 72], 1.012)
        custom(sheet, [(j * n + k, j * n + k + 1, (j + 1) * n + k + 1, (j + 1) * n + k) for j in range(rows - 1) for k in range(n - 1)], glass)
    box((0.6, 1.5, 5.0), (0, 0, 2.2), glazed("core glass", "#17384f", "#7fa0b0", 0.2, 0.3, 0.014, "#e8c987", 0.2, 0.3), bevel=0, taper=0.6)
    # The ring, in the country's colours below and dark collectors above.
    sides = 14
    ring = lambda r, z: [(math.cos(k / sides * math.tau) * r, math.sin(k / sides * math.tau) * r, z) for k in range(sides)]
    loop = lambda a, b: [(a * sides + k, a * sides + (k + 1) % sides, b * sides + (k + 1) % sides, b * sides + k) for k in range(sides)]
    custom(ring(0.86, 4.35) + ring(1.36, 4.3) + ring(1.36, 4.52) + ring(0.86, 4.5), loop(0, 1) + loop(1, 2) + loop(2, 3) + loop(3, 0), M.main_paint())
    custom(ring(1.32, 4.525) + ring(1.28, 4.56) + ring(0.92, 4.545) + ring(0.88, 4.5), loop(0, 1) + loop(1, 2) + loop(2, 3), M.surface("collector", "#16263f", 0.2, 0.5, pattern="windows", scale=2, second="#5d7fa8", vary=0.1))
    lathe([(1.35, -0.3), (1.35, 0.22), (1.2, 0.3), (0, 0.3)], shell, sides=12)
    save("cities/future/tower-b", texture=256, limit=600, samples=48)


ALL = {
    "cities/industrial/factory": factory,
    "cities/industrial/terrace": terrace,
    "cities/modern/block-a": block_a,
    "cities/modern/block-b": block_b,
    "cities/modern/tower-a": tower_a,
    "cities/modern/tower-b": tower_b,
    "cities/future/tower-a": future_a,
    "cities/future/tower-b": future_b,
}
