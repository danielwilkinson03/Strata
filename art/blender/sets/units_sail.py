"""Ships moved by oars and sails: galley, trireme, cog, galleon and frigate."""
import math

import materials as M
from kit import V, box, custom, lathe, loft, plate, tube
from ships_common import (
    DEEP, SIDES, Hull, blast, bobbing, bow_wave, cannon, canvas, deck_wood, finish, hull_wood, mast, pennant,
    sail, sailing, sailor, show, shrouds, skeleton, square_sail, stay, track,
)

__all__ = ["ALL", "show"]


def eye(hull, y, t, size=0.085):
    """The painted eye that Greek ships carried on the bow."""
    for s in SIDES:
        p = hull.side(y, t, s)
        ahead = hull.side(y - 0.08, t, s)
        along = (p - ahead).normalized()
        out = V((along.y, -along.x, 0)).normalized() * s
        for r, d, mat in ((1.0, 0.0, canvas("#f2ead6")), (0.55, 0.012, M.surface("eye", "#20262c", 0.4, pattern="plain", wear=0))):
            lathe([(size * r, 0), (size * r * 0.9, 0.02), (0, 0.024)], mat, "hull", 10, p + out * d, out)


def oars(hull, spots, rows, blade="#c9a36a"):
    """Oars in groups that share a bone. rows: (up the side, reach, step along). Returns bones for the skeleton."""
    bones = {}
    for s in SIDES:
        for i, y in enumerate(spots):
            name = f"oar{'L' if s > 0 else 'R'}{i}"
            pivot = hull.side(y, rows[0][0], s)
            bones[name] = ("hull", tuple(pivot))
            for up, reach, step in rows:
                a = hull.side(y + step, up, s, -0.08)
                b = V((s * (abs(a.x) + reach), y + step + 0.04, -0.09))
                tube([a, b], [0.017, 0.015], M.wood("#a9824f"), name, 4, caps=False)
                d = (b - a).normalized()
                plate([(-0.02, -0.12), (0.02, -0.12), (0.05, 0.02), (0.045, 0.16), (-0.045, 0.16), (-0.05, 0.02)], 0.022, M.wood(blade), name, b, (0, 1, 0), d, 0.0)
    return bones


def row(count, t, strength=1.0, times=1):
    """One stroke: the blades bite, pull towards the stern, lift and swing forward."""
    out = {}
    for s, side in ((1, "L"), (-1, "R")):
        for i in range(count):
            a = 2 * math.pi * (t * times - i * 0.012)
            sweep, lift = -math.cos(a) * 24 * strength, max(-0.35, -math.sin(a)) * 13 * strength
            # Positive sweep moves the blade to the stern on both sides.
            out[f"oar{side}{i}"] = ((0, 0, 0), (0, -s * lift, s * sweep))
    return out


def ram(t, far=0.5):
    """Darts forward, strikes and falls back."""
    return ((0, track(t, (0, 0), (0.18, 0.12), (0.4, -far), (0.52, -far * 0.8), (1, 0)), 0), (track(t, (0, 0), (0.2, 2.5), (0.4, -4), (0.52, 4.5), (0.75, -1), (1, 0)), track(t, (0, 0), (0.45, 3), (0.65, -2), (1, 0)), 0))


def ram_wake(t):
    return {"wake": ((0, -0.3, DEEP), (0, 0, 0))} if 0.12 < t < 0.6 else {}


def galley():
    """A Greek ship of fifty oars, about 700 BC: open, low and light, with one bank of oars.

    https://en.wikipedia.org/wiki/Penteconter
    """
    dark, wood = hull_wood("#3b2c22"), hull_wood("#8a5a33")
    h = Hull(
        [
            (-2.35, 0.03, 0.72, -0.05, 1.0, -0.18, 0.42), (-1.95, 0.2, 0.56, -0.2, 1.3, 0.0, 0.32), (-1.2, 0.46, 0.42, -0.28, 1.9, 0, 0.16),
            (0.0, 0.56, 0.4, -0.3, 2.2, 0, 0.14), (1.2, 0.46, 0.45, -0.28, 1.9, 0, 0.18), (1.95, 0.22, 0.68, -0.16, 1.4, -0.05, 0.4), (2.3, 0.05, 0.98, 0.05, 1.0, -0.3, 0.66),
        ],
        [(0.25, dark), (0.5, dark), (0.66, wood), (0.86, M.main_paint()), (1.0, wood)], deck_wood(), wood, M.wood("#5b3b22"), 0.045,
    )
    h.rail(-2.25, 2.25, 0.66, 0.026, M.trim_paint(), 14)
    # The bronze ram, the horned stem and the curled stern.
    loft([((0, -2.12, 0.02), 0.09, 0.09), ((0, -2.45, 0.03), 0.07, 0.075), ((0, -2.78, 0.05), 0.035, 0.05)], M.bronze(), "hull", 8, power=3)
    tube([(0, -2.3, 0.6), (0, -2.42, 0.85), (0, -2.4, 1.1), (0, -2.24, 1.24)], [0.05, 0.05, 0.04, 0.015], M.wood("#5b3b22"), "hull", 7)
    for x in (-0.06, 0, 0.06):
        tube([(x * 0.4, 2.12, 0.78), (x, 2.42, 1.12), (x * 1.6, 2.4, 1.46), (x * 2, 2.14, 1.62), (x * 2.3, 1.9, 1.55)], [0.05, 0.045, 0.038, 0.03, 0.012], M.wood("#5b3b22") if x else M.trim_paint(), "hull", 6)
    eye(h, -1.98, 0.76)
    spots = [-1.22 + i * 0.35 for i in range(8)]
    for i, y in enumerate(spots):
        box((h.at(y)[1] * 1.8, 0.07, 0.03), (0, y + 0.1, 0.27), M.wood("#9a7345"), "hull", 0.0)
        for s in SIDES:
            sailor((s * 0.29, y + 0.12, 0.16), canvas("#cdb489") if (i + (s > 0)) % 3 else M.trim_cloth(), 0.36, skin=i + (s > 0))
    sailor((0, 1.85, 0.42), M.main_cloth(), 0.42, skin=1)
    for s in SIDES:
        tube([h.side(1.72, 1.0, s, 0.02) + V((0, 0, 0.2)), h.side(1.95, 0.4, s, 0.12) + V((0, 0.05, -0.2))], 0.022, M.wood(), "hull", 5)
        plate([(-0.06, -0.2), (0.06, -0.2), (0.07, 0.1), (-0.07, 0.1)], 0.03, M.wood(), "hull", h.side(1.97, 0.4, s, 0.13) + V((0, 0.06, -0.16)), (0, 1, 0), (0, -0.3, 1), 0.0)
    mast(-0.1, 0.1, 2.75, 0.055)
    square_sail(-0.1, 2.42, 0.95, 0.98, 0.9, M.main_cloth(), 0.36, nu=9, nv=6, other=M.trim_cloth(), pick=lambda u, v: int(u * 9) in (2, 6))
    for s in SIDES:
        stay((s * 0.95, -0.1, 2.42), (0, -0.1, 2.72))
        stay((s * 0.9, -0.22, 0.96), h.side(0.9, 1.0, s))
        stay(h.side(0.3, 1.0, s), (0, -0.1, 2.66))
    stay((0, -2.3, 0.75), (0, -0.1, 2.7))
    stay((0, 2.2, 1.0), (0, -0.1, 2.7))
    pennant((0, -0.08, 2.92), 0.5, 0.17)
    tube([(0, -0.1, 2.7), (0, -0.1, 2.94)], 0.016, M.wood(), "hull", 5)
    bow_wave(h, high=0.13)
    rig = skeleton(hull=(None, (0, 0, 0)), flag=("hull", (0, -0.08, 2.85)), wake=(None, (0, 0, -DEEP)), **oars(h, spots, [(0.9, 0.72, 0)]))
    finish(
        "galley", rig,
        lambda t: {**bobbing(t), **row(8, t, 0.22)},
        lambda t: {**sailing(t, 1.0, 1.2), **row(8, t)},
        lambda t: {"hull": ram(t), **ram_wake(t), **row(8, t, track(t, (0, 0.2), (0.1, 1), (0.8, 0.9), (1, 0.22)), 2)},
        hit=0.42,
    )


def trireme():
    """An Athenian warship of three banks of oars, after the Olympias, the modern reconstruction.

    https://en.wikipedia.org/wiki/Olympias_(trireme)
    """
    pitch, wood = hull_wood("#2f2723"), hull_wood("#94613a")
    h = Hull(
        [
            (-2.4, 0.04, 0.86, -0.12, 1.0, -0.12, 0.68), (-2.0, 0.22, 0.7, -0.24, 1.3, 0, 0.58), (-1.3, 0.47, 0.62, -0.32, 2.0, 0, 0.54),
            (0.0, 0.56, 0.6, -0.34, 2.4, 0, 0.52), (1.3, 0.48, 0.64, -0.32, 2.0, 0, 0.55), (2.0, 0.26, 0.86, -0.16, 1.4, -0.05, 0.68), (2.35, 0.06, 1.16, 0.1, 1.0, -0.3, 0.9),
        ],
        [(0.22, pitch), (0.42, pitch), (0.56, wood), (0.8, M.main_paint()), (1.0, wood)], deck_wood("#b8905c"), wood, M.wood("#5b3b22"), 0.04,
    )
    # The outrigger that carries the top bank, with a rail of shields above it.
    for s in SIDES:
        loft([((s * 0.56, -1.62, 0.52), 0.06, 0.05), ((s * 0.64, -1.4, 0.52), 0.1, 0.075), ((s * 0.68, 0, 0.51), 0.1, 0.075), ((s * 0.64, 1.4, 0.54), 0.1, 0.075), ((s * 0.54, 1.62, 0.56), 0.06, 0.05)], wood, "hull", 6, power=4)
        for i in range(9):
            y = -1.28 + i * 0.32
            c = V((s * 0.67, y, 0.72))
            lathe([(0.125, 0), (0.11, 0.022), (0.05, 0.04)], M.trim_paint() if i % 2 else M.main_paint(), "hull", 9, c, (s, 0, 0.25))
            lathe([(0.05, 0.038), (0.035, 0.06), (0, 0.068)], M.bronze(), "hull", 6, c, (s, 0, 0.25))
    h.rail(-2.3, 2.3, 0.56, 0.028, M.trim_paint(), 14)
    # A ram of three fins, cast in bronze.
    loft([((0, -2.2, -0.02), 0.11, 0.13), ((0, -2.5, 0.0), 0.075, 0.11), ((0, -2.7, 0.01), 0.05, 0.1)], M.bronze(), "hull", 8, power=4)
    for z in (-0.07, 0.01, 0.09):
        box((0.17, 0.42, 0.03), (0, -2.66, z), M.bronze(), "hull", 0.006, taper=0.8)
    tube([(0, -2.36, 0.75), (0, -2.52, 0.95), (0, -2.5, 1.2), (0, -2.36, 1.36)], [0.06, 0.055, 0.045, 0.015], M.wood("#5b3b22"), "hull", 7)
    for x in (-0.1, -0.05, 0, 0.05, 0.1):
        tube([(x * 0.3, 2.15, 0.96), (x * 0.8, 2.48, 1.3), (x * 1.3, 2.46, 1.68), (x * 1.9, 2.16, 1.9), (x * 2.4, 1.86, 1.84 - abs(x))], [0.05, 0.045, 0.036, 0.03, 0.012], M.main_paint() if x in (-0.05, 0.05) else M.wood("#6b4426"), "hull", 5)
    eye(h, -2.02, 0.7, 0.1)
    for y, x, m in ((-1.75, 0, 1), (-1.35, -0.22, 0), (-1.3, 0.22, 1), (-0.45, -0.25, 1), (0.45, 0.22, 0), (0.85, -0.22, 1), (1.3, 0.12, 0)):
        sailor((x, y, 0.56), M.main_cloth() if m else canvas("#cdb489"), 0.4, skin=int(y * 7) % 3, hat=M.bronze())
        tube([(x + 0.08, y - 0.03, 0.56), (x + 0.08, y - 0.03, 1.1)], 0.012, M.wood(), "hull", 4)
    sailor((0, 1.95, 0.72), M.trim_cloth(), 0.42, skin=1)
    for s in SIDES:
        tube([h.side(1.8, 1.0, s, 0.03) + V((0, 0, 0.25)), h.side(2.05, 0.35, s, 0.14) + V((0, 0.08, -0.25))], 0.025, M.wood(), "hull", 5)
        plate([(-0.07, -0.24), (0.07, -0.24), (0.08, 0.12), (-0.08, 0.12)], 0.03, M.wood(), "hull", h.side(2.05, 0.35, s, 0.14) + V((0, 0.08, -0.18)), (0, 1, 0), (0, -0.3, 1), 0.0)
    mast(0.1, 0.5, 3.15, 0.062)
    square_sail(0.1, 2.8, 1.12, 1.18, 1.05, M.main_cloth(), 0.42, nu=9, nv=6, other=M.trim_cloth(), pick=lambda u, v: v > 0.82 or v < 0.17)
    tube([(0, -1.55, 0.55), (0, -1.9, 1.75)], [0.045, 0.03], M.wood(), "hull", 7)
    square_sail(-1.84, 1.62, 1.0, 0.46, 0.42, canvas(), 0.2, nu=6, nv=4, yard=0.026, other=M.trim_cloth(), pick=lambda u, v: v > 0.75)
    for s in SIDES:
        stay((s * 1.14, 0.1, 2.8), (0, 0.1, 3.1))
        stay((s * 1.04, -0.02, 1.13), h.side(1.2, 1.0, s))
        stay(h.side(0.6, 1.0, s), (0, 0.1, 3.0))
    stay((0, -2.4, 0.9), (0, 0.1, 3.08))
    stay((0, 2.2, 1.1), (0, 0.1, 3.08))
    tube([(0, 0.1, 3.1), (0, 0.1, 3.36)], 0.016, M.wood(), "hull", 5)
    pennant((0, 0.12, 3.34), 0.55, 0.19)
    bow_wave(h, high=0.15)
    spots = [-1.32 + i * 0.32 for i in range(9)]
    bones = oars(h, spots, [(0.42, 0.42, 0.16), (0.62, 0.62, 0.08), (0.92, 0.84, 0.0)])
    rig = skeleton(hull=(None, (0, 0, 0)), flag=("hull", (0, 0.12, 3.25)), wake=(None, (0, 0, -DEEP)), **bones)
    finish(
        "trireme", rig,
        lambda t: {**bobbing(t, 1.6, 0.8), **row(9, t, 0.18)},
        lambda t: {**sailing(t, 0.8, 1.0), **row(9, t, 0.85)},
        lambda t: {"hull": ram(t, 0.55), **ram_wake(t), **row(9, t, track(t, (0, 0.18), (0.1, 0.9), (0.8, 0.8), (1, 0.18)), 2)},
        hit=0.42,
    )


def crenels(x0, y0, x1, y1, z, high, mat, count, bones="hull", thick=0.05):
    """A battlement between two points."""
    a, b = V((x0, y0, z)), V((x1, y1, z))
    d = b - a
    turn = math.degrees(math.atan2(d.y, d.x))
    box((d.length + thick, thick, high * 0.55), (a + b) / 2 + V((0, 0, high * 0.275)), mat, bones, 0.0, (0, 0, turn))
    for i in range(count):
        p = a + d * ((i + 0.5) / count)
        box((d.length / count * 0.62, thick * 1.15, high * 0.5), p + V((0, 0, high * 0.78)), mat, bones, 0.006, (0, 0, turn))


def castle(y0, y1, wide0, wide1, z, high, planks, wall, posts=3):
    """A fighting platform on posts, above the deck."""
    custom(
        [(s * w, y, z + dz) for dz in (-0.05, 0) for (s, w, y) in ((-1, wide0, y0), (1, wide0, y0), (1, wide1, y1), (-1, wide1, y1))],
        [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], planks, "hull",
    )
    crenels(-wide0, y0, wide0, y0, z, high, wall, 4)
    crenels(-wide1, y1, wide1, y1, z, high, wall, 4)
    for s in SIDES:
        crenels(s * wide0, y0, s * wide1, y1, z, high, wall, 4)
        for i in range(posts):
            t = i / (posts - 1)
            x, y = wide0 + (wide1 - wide0) * t, y0 + (y1 - y0) * t
            tube([(s * x * (0.72 if x > 0.35 else 0.2), y + 0.1 * (x < 0.35), z - 0.42), (s * x * 0.95, y, z - 0.02)], 0.03, M.wood("#5b3b22"), "hull", 5)


def cog():
    """A Hanseatic trader fitted for war, after the wreck found at Bremen and dated to 1380.

    https://en.wikipedia.org/wiki/Bremen_cog
    """
    tar, oak = hull_wood("#4a3323"), hull_wood("#8b5f38")
    light = hull_wood("#a27445")
    h = Hull(
        [
            (-2.35, 0.03, 1.3, -0.1, 1.0, 0.75, 1.0), (-1.9, 0.36, 1.12, -0.3, 1.3, 0.45, 0.72), (-1.1, 0.72, 0.95, -0.38, 2.4, 0.1, 0.6),
            (0.0, 0.82, 0.9, -0.4, 3.0, 0, 0.55), (1.1, 0.76, 0.98, -0.38, 2.5, 0, 0.6), (1.85, 0.5, 1.14, -0.32, 1.6, -0.2, 0.74), (2.15, 0.06, 1.24, -0.2, 1.0, -0.3, 0.95),
        ],
        [(0.18, tar), (0.36, tar), (0.5, oak), (0.62, light), (0.74, oak), (0.88, M.main_paint()), (1.0, oak)], deck_wood("#a98455"), oak, M.wood("#5b3b22"), 0.06,
    )
    # Overlapping planks, and the ends of the beams that show through the side.
    for t in (0.36, 0.5, 0.62, 0.74, 0.88):
        h.rail(-2.15, 1.95, t, 0.022, hull_wood("#5d3d25"), 14, sides=5)
    for y in (-0.95, -0.1, 0.75, 1.4):
        for s in SIDES:
            box((0.14, 0.13, 0.12), h.side(y, 0.68, s, 0.02), M.wood("#4b3220"), "hull", 0.01)
    # Stem, sternpost and the rudder hung on it, which cogs were among the first to have.
    tube([h.side(-2.35, 0.0, 1), h.side(-2.35, 0.5, 1), h.side(-2.35, 1.0, 1) + V((0, -0.1, 0.18))], [0.06, 0.065, 0.06], M.wood("#5b3b22"), "hull", 6)
    plate([(-0.05, -0.25), (0.3, -0.25), (0.26, 0.3), (0.1, 1.25), (-0.05, 1.25)], 0.07, M.wood("#6b4426"), "hull", (0, 2.02, -0.1), (0, 1, 0), (0, 0.08, 1), 0.01)
    castle(-2.28, -1.4, 0.3, 0.58, 1.38, 0.24, deck_wood(), M.trim_paint(), 3)
    castle(1.05, 2.3, 0.74, 0.62, 1.42, 0.27, deck_wood(), M.main_paint(), 4)
    for s in SIDES:
        for i in range(5):
            y = 1.17 + i * 0.25
            p = V((s * (0.78 - i * 0.025), y, 1.46))
            plate([(-0.09, 0.09), (0.09, 0.09), (0.085, -0.03), (0, -0.16), (-0.085, -0.03)], 0.03, M.trim_paint() if i % 2 else M.main_paint(), "hull", p, (0, 1, 0), (0, 0, 1), 0.006)
    for i, (x, y, z) in enumerate(((-0.12, -1.95, 1.38), (0.16, -1.65, 1.38), (-0.35, 1.4, 1.42), (0.3, 1.5, 1.42), (0.05, 1.95, 1.42), (-0.3, 0.55, 0.57), (0.35, -0.6, 0.57))):
        sailor((x, y, z), M.main_cloth() if i % 2 else M.surface("mail", "#8a9098", 0.45, 0.8, pattern="scales", scale=20), 0.42, skin=i, hat=M.steel())
    # Cargo hatch and barrels.
    box((0.5, 0.5, 0.1), (0, 0.62, 0.62), M.wood("#7a5a36"), "hull", 0.01)
    for x, y in ((0.42, 0.2), (0.52, -0.02), (-0.46, -0.75)):
        lathe([(0.075, 0), (0.095, 0.1), (0.075, 0.2), (0, 0.2)], M.wood("#94683a"), "hull", 8, (x, y, 0.58))
    mast(-0.2, 0.5, 3.55, 0.085)
    lathe([(0.1, 0), (0.17, 0.05), (0.19, 0.24), (0.16, 0.24), (0.13, 0.08), (0, 0.06)], M.wood("#7a5231"), "hull", 10, (0, -0.2, 3.2))
    square_sail(-0.2, 3.06, 1.35, 1.2, 1.14, M.main_cloth(), 0.46, nu=8, nv=6, yard=0.045, other=M.trim_cloth(), pick=lambda u, v: (u < 0.5) != (v < 0.5))
    shrouds(h, -0.05, 3.1)
    for s in SIDES:
        stay((s * 1.18, -0.2, 3.08), (0, -0.2, 3.35))
        stay((s * 1.13, -0.32, 1.36), h.side(0.95, 1.0, s))
    stay((0, -2.35, 1.45), (0, -0.2, 3.3))
    stay((0, 2.1, 1.7), (0, -0.2, 3.3))
    pennant((0, -0.18, 3.74), 0.75, 0.22)
    tube([(0, -0.2, 3.4), (0, -0.2, 3.76)], 0.018, M.wood(), "hull", 5)
    bow_wave(h, high=0.17)
    rig = skeleton(hull=(None, (0, 0, 0)), flag=("hull", (0, -0.18, 3.6)), wake=(None, (0, 0, -DEEP)))
    finish("cog", rig, lambda t: bobbing(t, 3.0, 1.3), lambda t: sailing(t, 2.0, 2.0), lambda t: {"hull": ram(t, 0.45), **ram_wake(t)}, hit=0.42)


def gun_deck(h, spots, t, lid, bones="hull", size=0.13, thick=0.036):
    """Open gun ports, each with its lid up and a cannon run out."""
    for s in SIDES:
        for y in spots:
            p = h.side(y, t, s)
            box((0.03, size, size), p, M.surface("port", "#17120f", 0.9, pattern="plain", wear=0), bones, 0.0)
            box((0.1, size * 1.1, 0.022), p + V((s * 0.055, 0, size * 0.66)), lid, bones, 0.0, (0, s * 18, 0))
            cannon(p - V((s * 0.03, 0, 0.005)), s, bones, 0.17, thick)


def broadside(h, spots, t, size=0.34):
    """Fire and smoke along the port side (+X), split in two so that the guns do not all go at once."""
    for i, y in enumerate(spots):
        blast(h.side(y, t, 1, 0.16), (1, 0, 0.08), size, "fireA" if i % 2 == 0 else "fireB")


def broadside_attack(yaw):
    """Swings round to show its side to the enemy, fires, rolls back and returns."""

    def at(t):
        turn = track(t, (0, 0), (0.29, yaw), (0.6, yaw), (1, 0))
        kick = track(t, (0, 0), (0.29, 0), (0.37, 7), (0.55, -3), (0.75, 1), (1, 0))
        out = {"hull": ((0, 0, 0), (0, -kick, -turn)), "flag": ((0, 0, 0), (0, 0, turn * 0.6)), "ensign": ((0, 0, 0), (0, 0, turn * 0.6))}
        for name, start in (("fireA", 0.3), ("fireB", 0.37)):
            if start <= t < start + 0.17:
                k = (t - start) / 0.17
                out[name] = ((0.3 * k, 0, DEEP + 0.12 * k), (0, 0, 0))
        return out

    return at


def galleon():
    """A Spanish war galleon of about 1590: high stern castle, low beakhead and four working sails.

    https://en.wikipedia.org/wiki/Galleon
    """
    tar, oak, ochre = hull_wood("#33261e"), hull_wood("#7b4c2a"), hull_wood("#b98a3e")
    h = Hull(
        [
            (-1.95, 0.05, 0.98, -0.25, 1.0, 0.35, 0.78), (-1.6, 0.4, 0.94, -0.36, 1.5, 0.15, 0.74), (-0.9, 0.66, 0.84, -0.4, 2.4, 0, 0.62),
            (0.0, 0.7, 0.8, -0.42, 2.8, 0, 0.58), (0.7, 0.68, 0.9, -0.4, 2.6, 0, 0.66), (1.2, 0.62, 1.2, -0.38, 2.2, 0, 0.98), (1.7, 0.54, 1.46, -0.3, 1.8, -0.1, 1.26), (2.15, 0.46, 1.68, -0.1, 1.6, -0.35, 1.44),
        ],
        [(0.16, tar), (0.34, tar), (0.46, oak), (0.66, oak), (0.76, ochre), (0.9, M.main_paint()), (1.0, oak)], deck_wood(), oak, M.gold(), 0.05, 24, tumble=0.16,
    )
    for t, m in ((0.46, hull_wood("#4b3020")), (0.76, M.gold()), (0.9, M.gold())):
        h.rail(-1.8, 2.12, t, 0.022, m, 16, sides=5)
    ports = [-1.05 + i * 0.36 for i in range(7)]
    gun_deck(h, ports, 0.57, M.trim_paint())
    # Beakhead with its figurehead and bowsprit.
    loft([((0, -1.75, 0.66), 0.2, 0.09), ((0, -2.15, 0.7), 0.11, 0.07), ((0, -2.5, 0.82), 0.04, 0.05)], oak, "hull", 6, power=3)
    for s in SIDES:
        tube([(s * 0.24, -1.72, 0.92), (s * 0.13, -2.15, 0.88), (0, -2.5, 0.94)], 0.022, M.gold(), "hull", 5)
    lathe([(0, 0), (0.07, 0.05), (0.06, 0.14), (0.035, 0.18), (0.045, 0.24), (0, 0.3)], M.gold(), "hull", 7, (0, -2.46, 0.85), (0, -0.7, 0.8))
    tube([(0, -1.6, 0.98), (0, -2.85, 1.52)], [0.055, 0.028], M.wood(), "hull", 7)
    # Forecastle and stern castle, with a gallery of windows and lanterns.
    box((0.86, 0.5, 0.26), (0, -1.36, 0.88), oak, "hull", 0.015, taper=0.92)
    box((0.9, 0.54, 0.04), (0, -1.36, 1.03), M.main_paint(), "hull", 0.01)
    crenels(-0.42, -1.12, 0.42, -1.12, 1.04, 0.13, M.gold(), 6, thick=0.03)
    back = h.at(2.15)
    for z, w in ((1.0, 0.36), (1.28, 0.38)):
        box((w * 2, 0.05, 0.17), (0, 2.21, z), M.gold(), "hull", 0.01)
        for i in range(4):
            box((0.12, 0.04, 0.12), ((i - 1.5) * w * 0.47, 2.235, z), M.surface("lit", "#e8b45a", 0.3, pattern="plain", wear=0), "hull", 0.0)
    plate([(-0.46, 0), (0.46, 0), (0.4, 0.2), (0.2, 0.32), (0, 0.38), (-0.2, 0.32), (-0.4, 0.2)], 0.06, M.main_paint(), "hull", (0, 2.17, back[2] - 0.04), (1, 0, 0), (0, 0.1, 1), 0.012)
    lathe([(0.12, 0), (0.09, 0.03), (0, 0.04)], M.gold(), "hull", 8, (0, 2.21, back[2] + 0.12), (0, 1, 0))
    for x in (-0.36, 0, 0.36):
        lathe([(0.03, 0), (0.055, 0.03), (0.055, 0.12), (0, 0.18)], M.gold(), "hull", 6, (x, 2.2, back[2] + (0.32 if not x else 0.16)))
    plate([(-0.02, -0.3), (0.24, -0.3), (0.16, 0.7), (-0.02, 0.7)], 0.05, M.wood("#5b3b22"), "hull", (0, 1.95, 0.0), (0, 1, 0), (0, 0.24, 1), 0.0)
    # Deck: hatch, boat and crew.
    box((0.36, 0.42, 0.06), (0, 0.32, 0.64), M.wood("#5b3b22"), "hull", 0.01)
    for i, (x, y) in enumerate(((-0.35, -0.5), (0.36, -0.2), (-0.3, 0.55), (0.25, 1.3), (-0.12, 1.85), (0.3, -1.3))):
        sailor((x, y, (h.deck(y) if y > -1 else 1.04) + 0.01), (M.trim_cloth(), M.main_cloth(), canvas("#b89f78"))[i % 3], 0.34, skin=i, hat=M.steel() if i % 2 else None)
    mast(-1.15, 0.7, 3.0, 0.065)
    mast(0.0, 0.55, 3.5, 0.075)
    mast(1.25, 0.95, 2.75, 0.05)
    for y, z in ((-1.15, 2.12), (0.0, 2.45)):
        lathe([(0.07, 0), (0.14, 0.05), (0.15, 0.12), (0.12, 0.12), (0, 0.06)], M.wood("#7a5231"), "hull", 8, (0, y, z))
    square_sail(-1.15, 2.02, 1.12, 0.76, 0.78, M.main_cloth(), 0.36, nu=7, nv=5)
    square_sail(-1.15, 2.82, 2.2, 0.48, 0.7, canvas(), 0.24, nu=6, nv=4, yard=0.026)
    square_sail(0.0, 2.35, 1.08, 0.96, 1.0, M.main_cloth(), 0.42, nu=9, nv=6, other=M.trim_cloth(), pick=lambda u, v: abs(u - 0.5) < 0.17)
    square_sail(0.0, 3.3, 2.52, 0.58, 0.88, canvas(), 0.28, nu=6, nv=4, yard=0.028)
    tube([(0.06, 0.62, 1.5), (0.06, 2.05, 2.78)], [0.035, 0.018], M.wood(), "hull", 6)
    sail([(0.08, 2.0, 2.72), (0.08, 2.03, 2.7), (0.08, 1.95, 1.72), (0.08, 0.7, 1.56)], M.main_cloth(), (0.2, 0, 0), "hull", 6, 6)
    square_sail(-2.55, 1.42, 1.0, 0.36, 0.34, canvas(), 0.12, nu=5, nv=3, yard=0.022)
    shrouds(h, -1.1, 2.12, (0.08, 0.2, 0.32))
    shrouds(h, 0.05, 2.45, (0.08, 0.22, 0.36))
    stay((0, -2.75, 1.48), (0, -1.15, 2.9))
    stay((0, -1.6, 1.0), (0, 0, 3.4))
    stay((0, 2.1, 1.75), (0, 1.25, 2.7))
    pennant((0, 0.02, 3.72), 0.7, 0.2)
    tube([(0, 0, 3.4), (0, 0, 3.74)], 0.016, M.wood(), "hull", 5)
    tube([(0, 2.2, 1.95), (0, 2.42, 2.6)], 0.018, M.wood(), "hull", 5)
    pennant((0, 2.4, 2.56), 0.42, 0.3, "ensign")
    bow_wave(h, high=0.17)
    broadside(h, ports, 0.57)
    rig = skeleton(hull=(None, (0, 0, 0)), flag=("hull", (0, 0.02, 3.6)), ensign=("hull", (0, 2.4, 2.45)), wake=(None, (0, 0, -DEEP)), fireA=("hull", (0, 0, -DEEP)), fireB=("hull", (0, 0, -DEEP)))
    finish("galleon", rig, lambda t: bobbing(t, 2.4, 1.1), lambda t: sailing(t, 1.6, 1.8), broadside_attack(62), hit=0.34, limit=6700)


def frigate():
    """A heavy sailing frigate of about 1800, after USS Constitution, still afloat in Boston.

    https://en.wikipedia.org/wiki/USS_Constitution
    """
    copper = M.surface("copper", "#8a5a3c", 0.5, 0.6, pattern="tiles", scale=9, vary=0.3, bump=0.2)
    black = hull_wood("#23211f")
    h = Hull(
        [
            (-2.25, 0.05, 0.92, -0.22, 1.0, 0.42, 0.78), (-1.85, 0.34, 0.84, -0.36, 1.5, 0.15, 0.68), (-1.1, 0.56, 0.76, -0.4, 2.4, 0, 0.6),
            (0.0, 0.6, 0.72, -0.42, 2.8, 0, 0.56), (1.1, 0.57, 0.76, -0.4, 2.5, 0, 0.6), (1.8, 0.46, 0.84, -0.3, 1.8, -0.05, 0.68), (2.2, 0.36, 0.92, -0.05, 1.5, -0.25, 0.78),
        ],
        [(0.18, copper), (("z", 0.03), copper), (0.52, black), (0.78, M.trim_paint()), (1.0, black)], deck_wood("#c2a06c"), M.surface("inner red", "#7d2f27", 0.7, scale=4), black, 0.05, 24, tumble=0.12,
    )
    for t in (0.52, 0.78):
        h.rail(-2.05, 2.15, t, 0.016, M.gold() if t > 0.6 else black, 16, sides=5)
    ports = [-1.5 + i * 0.36 for i in range(9)]
    gun_deck(h, ports, 0.65, black, size=0.12, thick=0.033)
    # Head, bowsprit and jib boom.
    loft([((0, -2.05, 0.58), 0.12, 0.1), ((0, -2.35, 0.66), 0.06, 0.07), ((0, -2.52, 0.8), 0.025, 0.04)], black, "hull", 6, power=3)
    lathe([(0, 0), (0.06, 0.04), (0.05, 0.14), (0, 0.2)], M.gold(), "hull", 7, (0, -2.44, 0.76), (0, -0.7, 0.7))
    tube([(0, -1.95, 0.82), (0, -2.98, 1.32)], [0.05, 0.022], M.wood(), "hull", 7)
    # Stern windows.
    box((0.6, 0.05, 0.13), (0, 2.24, 0.62), M.gold(), "hull", 0.01)
    for i in range(5):
        box((0.08, 0.04, 0.09), ((i - 2) * 0.115, 2.262, 0.62), M.surface("lit", "#e8b45a", 0.3, pattern="plain", wear=0), "hull", 0.0)
    plate([(-0.02, -0.35), (0.2, -0.35), (0.14, 0.45), (-0.02, 0.45)], 0.045, black, "hull", (0, 2.0, 0.02), (0, 1, 0), (0, 0.2, 1), 0.0)
    # Deck: hatches, wheel, boats and guns behind the rail.
    for y in (-0.75, 0.55, 1.05):
        box((0.26, 0.3, 0.05), (0, y, h.deck(y) + 0.045), M.wood("#5b3b22"), "hull", 0.01)
    for s in SIDES:
        loft([((s * 0.2, -0.36, 0.7), 0.02, 0.03), ((s * 0.2, -0.16, 0.68), 0.075, 0.06), ((s * 0.2, 0.12, 0.68), 0.075, 0.06), ((s * 0.2, 0.32, 0.7), 0.03, 0.03)], M.main_paint(), "hull", 6)
    lathe([(0.1, -0.02), (0.12, 0), (0.1, 0.02), (0.08, 0)], M.wood("#94683a"), "hull", 10, (0, 1.62, h.deck(1.62) + 0.17), (0, 1, 0))
    for i, (x, y) in enumerate(((-0.32, -1.3), (0.33, -0.9), (-0.35, 0.4), (0.36, 0.75), (-0.2, 1.75), (0.18, 1.95), (0.3, -1.6))):
        sailor((x, y, h.deck(y) + 0.01), M.main_cloth() if i % 3 else canvas("#e8e2d2"), 0.31, skin=i, hat=black if i % 2 else None)
    # Three masts with three square sails each.
    plan = ((-1.35, 3.25, 0.9), (0.05, 3.62, 1.0), (1.35, 2.95, 0.76))
    for n, (y, top, k) in enumerate(plan):
        mast(y, 0.55, top, 0.062 * k)
        low, mid, high = 0.72 + 0.85 * k, 0.72 + 1.62 * k, 0.72 + 2.26 * k
        lathe([(0.06, 0), (0.13, 0.04), (0.13, 0.07), (0, 0.05)], black, "hull", 8, (0, y, low + 0.1))
        if n < 2:
            square_sail(y, low, 1.02, 0.84 * k, 0.88 * k, M.main_cloth(), 0.3 * k, nu=7, nv=4, yard=0.03)
        square_sail(y, mid, low + 0.12, 0.64 * k, 0.82 * k, M.main_cloth(), 0.3 * k, nu=6, nv=5, yard=0.026, other=M.trim_cloth(), pick=lambda u, v: 0.4 < v < 0.6)
        square_sail(y, high, mid + 0.08, 0.42 * k, 0.61 * k, canvas("#ece4cf"), 0.2 * k, nu=5, nv=3, yard=0.02)
        shrouds(h, y + 0.05, low + 0.1, (0.05, 0.17, 0.29), thick=0.01)
    # Jibs ahead and the spanker behind.
    for a, b, c in (((0, -2.85, 1.3), (0, -1.45, 2.75), (0, -1.65, 1.35)), ((0, -2.5, 1.14), (0, -1.42, 2.1), (0, -1.6, 1.1))):
        sail([b, V(b) + V((0, 0.03, 0)), c, a], canvas("#ece4cf"), (0.14, 0, 0), "hull", 4, 5, 0.022)
        stay(a, V(b) + V((0, 0.05, 0.1)))
    tube([(0, 1.4, 1.05), (0, 2.6, 1.12)], [0.03, 0.02], M.wood(), "hull", 6)
    tube([(0, 1.4, 1.85), (0, 2.3, 2.2)], [0.028, 0.018], M.wood(), "hull", 6)
    sail([(0, 1.45, 1.86), (0, 2.25, 2.16), (0, 2.52, 1.16), (0, 1.45, 1.1)], M.main_cloth(), (0.14, 0, 0), "hull", 5, 5)
    pennant((0, 0.07, 3.78), 0.7, 0.14)
    tube([(0, 0.05, 3.55), (0, 0.05, 3.8)], 0.014, M.wood(), "hull", 5)
    pennant((0, 2.3, 2.52), 0.42, 0.28, "ensign")
    tube([(0, 2.28, 2.16), (0, 2.28, 2.54)], 0.014, M.wood(), "hull", 5)
    bow_wave(h, high=0.16)
    broadside(h, ports, 0.65, 0.32)
    rig = skeleton(hull=(None, (0, 0, 0)), flag=("hull", (0, 0.07, 3.7)), ensign=("hull", (0, 2.3, 2.4)), wake=(None, (0, 0, -DEEP)), fireA=("hull", (0, 0, -DEEP)), fireB=("hull", (0, 0, -DEEP)))
    finish("frigate", rig, lambda t: bobbing(t, 2.0, 1.0), lambda t: sailing(t, 1.6, 1.6), broadside_attack(68), hit=0.31, limit=6700)


ALL = {f"units/{f.__name__}": f for f in (galley, trireme, cog, galleon, frigate)}
