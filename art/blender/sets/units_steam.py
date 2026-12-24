"""Ships with engines, and submarines."""
import math

import kit
import materials as M
from kit import V, ball, box, custom, lathe, loft, moved, plate, tube
from mathutils import Matrix
from ships_common import (
    DEEP, SIDES, Hull, blast, bobbing, bow_wave, finish, foam, flame, main_deck, paint, pennant, recolour, sailing,
    sailor, show, sinking, skeleton, smoke, track, wave, window_band,
)

__all__ = ["ALL", "show"]

GREY, LIGHT, DARK, BLACK, RED = "#87919b", "#a4adb5", "#4d565f", "#25282c", "#6e3129"


# ---- Parts ----


def turret(at, size, barrels, bones, long=0.6, thick=0.03, turn=0.0, top=None, colour=GREY, rise=0.05, base=0.08):
    """A gun house on its ring, with its guns towards -Y before the turn. size: width, length, height."""
    w, l, h = size
    with kit.group() as g:
        lathe([(w * 0.42, -base), (w * 0.42, 0), (0, 0)], paint(DARK), bones, 14)
        outline = [(-w * 0.32, l * 0.5), (w * 0.32, l * 0.5), (w * 0.5, l * 0.15), (w * 0.5, -l * 0.5), (-w * 0.5, -l * 0.5), (-w * 0.5, l * 0.15)]
        plate(outline, h, paint(colour), bones, (0, 0, h / 2), (1, 0, 0), (0, -1, 0), 0.02)
        plate([(x * 0.84, y * 0.84) for x, y in outline], 0.02, top or M.main_paint(), bones, (0, 0, h + 0.008), (1, 0, 0), (0, -1, 0), 0.0)
        for i in range(barrels):
            x = (i - (barrels - 1) / 2) * w * 0.27
            tube([(x, -l * 0.4, h * 0.5), (x, -l * 0.5 - long * 0.35, h * 0.5 + rise * 0.4), (x, -l * 0.5 - long, h * 0.5 + rise)], [thick * 1.35, thick, thick * 0.85], paint(DARK), bones, 6)
    moved(g.parts, at, turn)
    # The mouth of the guns.
    return V(at) + Matrix.Rotation(math.radians(turn), 3, "Z") @ V((0, -l * 0.5 - long, h * 0.5 + rise))


def funnel(at, wide, deep, high, colour=GREY, lean=0.08, band=True, bones="hull"):
    x, y, z = at
    ring = lambda h, k=1.0: ((x, y + lean * h / high, z + h), wide * k, deep * k, (0, 0, 1))  # noqa: E731
    loft([ring(0, 1.06), ring(high * 0.6)], paint(colour), bones, 14)
    loft([ring(high * 0.6, 1.03), ring(high * 0.82, 1.03)], M.trim_paint() if band else paint(colour), bones, 14)
    loft([ring(high * 0.82), ring(high)], paint(BLACK), bones, 14)
    loft([ring(high * 0.99, 1.08), ring(high * 1.03, 1.08)], paint(DARK), bones, 14)
    loft([ring(high * 1.03, 0.8), ring(high * 1.036, 0.8)], M.surface("soot", "#0c0c0d", 0.95, pattern="plain", wear=0), bones, 14)


def light_gun(at, bones="hull", turn=0.0, tub=0.1, guns=2, long=0.16):
    """A small gun against aircraft in its round tub."""
    with kit.group() as g:
        lathe([(tub, -0.04), (tub, 0.055), (tub * 0.88, 0.055), (tub * 0.88, 0), (0, 0)], paint(GREY), bones, 9)
        box((tub * 0.7, tub * 0.6, 0.07), (0, 0, 0.05), paint(DARK), bones, 0.0)
        for i in range(guns):
            x = (i - (guns - 1) / 2) * tub * 0.6
            tube([(x, 0, 0.08), (x, -long, 0.15)], 0.012, paint(BLACK), bones, 4)
    moved(g.parts, at, turn)


def lifeboat(at, long=0.3, bones="hull"):
    x, y, z = at
    loft([((x, y - long / 2, z + 0.02), 0.01, 0.02), ((x, y - long / 4, z), 0.055, 0.045), ((x, y + long / 4, z), 0.055, 0.045), ((x, y + long / 2, z + 0.02), 0.02, 0.02)], M.trim_paint(), bones, 6)


def lattice(at, high, foot=0.13, top=0.05, bones="hull", colour=GREY):
    """A tall mast on legs, with crossing arms."""
    x, y, z = at
    for a, b in ((-1, -1), (1, -1), (0, 1.2)):
        tube([(x + a * foot, y + b * foot, z), (x + a * top * 0.3, y + b * top * 0.3, z + high)], [0.02, 0.014], paint(colour), bones, 5)
    for k, w in ((0.45, 0.13), (0.72, 0.2), (0.95, 0.12)):
        tube([(x - w, y, z + high * k), (x + w, y, z + high * k)], 0.012, paint(colour), bones, 4)


def dish(at, wide, high, bones, colour=DARK):
    """A curved radar that turns round on its own bone."""
    x, y, z = at
    pts = [(-0.5, 0.1), (-0.25, 0.0), (0.25, 0.0), (0.5, 0.1)]
    verts = [(x + a * wide, y + b * wide + d, z + c) for d in (0, 0.025) for c in (0, high) for a, b in pts]
    faces = []
    for i in range(3):
        faces += [(i, i + 1, i + 5, i + 4), (i + 8, i + 12, i + 13, i + 9), (i, i + 8, i + 9, i + 1), (i + 4, i + 5, i + 13, i + 12)]
    faces += [(0, 4, 12, 8), (3, 11, 15, 7)]
    custom(verts, faces, paint(colour), bones)
    tube([(x, y + 0.02, z - 0.06), (x, y + 0.02, z + high / 2)], 0.018, paint(colour), bones, 5)


def railings(h, y0, y1, mat, high=0.09, count=9, t=1.0):
    """Posts and two lines along the edge of the deck."""
    for s in SIDES:
        pts = [h.side(y0 + (y1 - y0) * i / count, t, s, -0.025) for i in range(count + 1)]
        for p in pts:
            box((0.012, 0.012, high), p + V((0, 0, high / 2)), mat, "hull", 0.0)
        for k in (0.55, 1.0):
            tube([p + V((0, 0, high * k)) for p in pts], 0.008, mat, "hull", 3, caps=False)


def steel_hull(rows, side=GREY, slices=20, deck=None):
    return Hull(rows, [(0.12, paint(RED)), (0.3, paint(RED)), (("z", 0.0), paint(RED)), (("z", 0.075), paint(BLACK)), (0.88, paint(side)), (1.0, paint(side))], deck or M.main_paint(), wall=0.0, slices=slices)


def spin(t, turns=1):
    return ((0, 0, 0), (0, 0, 360 * turns * t))


# The hidden parts jump into view for one frame after another, so the time is given in shares of the movement.
def between(t, start, end):
    return (t - start) / (end - start) if start <= t < end else None


# ---- Ships ----


def ironclad():
    """An armoured ram of 1862 with sloping iron sides, after CSS Virginia.

    https://en.wikipedia.org/wiki/CSS_Virginia
    """
    iron = M.surface("iron plates", "#5c5650", 0.6, 0.6, pattern="planks", scale=5, vary=0.35, bump=0.6, wear=0.7)
    rust = M.surface("iron deck", "#4a433e", 0.65, 0.5, pattern="tiles", scale=3, vary=0.3, bump=0.4, wear=0.6)
    h = Hull(
        [
            (-2.55, 0.06, 0.24, -0.25, 1.2, 0.3, 0.24), (-2.1, 0.38, 0.22, -0.35, 2.0, 0.1, 0.22), (-1.3, 0.66, 0.2, -0.4, 3.0, 0, 0.2),
            (0.0, 0.74, 0.2, -0.4, 3.5, 0, 0.2), (1.3, 0.66, 0.2, -0.4, 3.0, 0, 0.2), (2.1, 0.42, 0.22, -0.32, 2.0, -0.1, 0.22), (2.55, 0.12, 0.24, -0.1, 1.4, -0.3, 0.24),
        ],
        [(0.4, paint("#3a2a24")), (("z", 0.03), paint("#3a2a24")), (0.85, rust), (1.0, iron)], main_deck(), wall=0.0,
    )
    # The iron ram, and a low breakwater on the bow.
    loft([((0, -2.4, 0.02), 0.12, 0.14), ((0, -2.7, 0.0), 0.075, 0.09), ((0, -2.9, -0.01), 0.02, 0.03)], M.iron("#3d4046"), "hull", 6, power=4)
    plate([(-0.42, 0), (0.42, 0), (0.34, 0.12), (-0.34, 0.12)], 0.05, iron, "hull", (0, -1.93, 0.21), (1, 0, 0), (0, 0.4, 1), 0.01)
    # The casemate: sloping sides with rounded ends.
    low, high = [], []
    n = 28
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        c, s = math.cos(a), math.sin(a)
        x, y = math.copysign(abs(c) ** 0.55, c), math.copysign(abs(s) ** 0.62, s)
        low.append((x * 0.68, y * 1.62 + 0.05, 0.19))
        high.append((x * 0.4, y * 1.3 + 0.05, 0.74))
    walls = custom(low + high, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)] + [tuple(range(n, 2 * n)), tuple(reversed(range(n)))], iron, "hull", True)
    recolour(walls, [iron, M.surface("grating", "#6d665c", 0.7, 0.3, pattern="windows", scale=9, vary=0.2, bump=0.4)], [0] * n + [1, 0])
    kit.sharpen(walls, 35)
    tube([V(p) + V((0, 0, 0.012)) for p in (*high, high[0])], 0.026, M.trim_paint(), "hull", 5)
    # Gun ports, with a pivot gun at each end.
    guns = [-0.95, -0.3, 0.4, 1.05]
    dark = M.surface("port", "#120f0e", 0.9, pattern="plain", wear=0)
    for s in SIDES:
        for y in guns:
            c = V((s * 0.575, y, 0.42))
            box((0.05, 0.24, 0.2), c, dark, "hull", 0.0, (0, -s * 27, 0))
            box((0.07, 0.3, 0.045), c + V((-s * 0.05, 0, 0.13)), M.main_paint(), "hull", 0.0, (0, -s * 27, 0))
            lathe([(0.055, 0), (0.045, 0.24), (0.055, 0.25), (0.055, 0.29), (0.03, 0.29), (0, 0.2)], M.iron("#2f3136"), "hull", 8, c - V((s * 0.04, 0, 0)), (s, 0, 0.02))
    for e in SIDES:
        c = V((0, 0.05 + e * 1.49, 0.42))
        box((0.26, 0.07, 0.2), c, dark, "hull", 0.0, (e * 28, 0, 0))
        lathe([(0.06, 0), (0.05, 0.3), (0.062, 0.31), (0.062, 0.36), (0.035, 0.36), (0, 0.25)], M.iron("#2f3136"), "hull", 9, c - V((0, e * 0.05, 0)), (0, e, 0.02))
    # Funnel, pilot house, vents, boats and flags.
    lathe([(0.21, 0.72), (0.21, 0.8), (0.17, 0.84), (0.17, 1.28)], paint(BLACK), "hull", 16, (0, 0.1, 0))
    lathe([(0.176, 1.28), (0.176, 1.44)], M.trim_paint(), "hull", 16, (0, 0.1, 0))
    lathe([(0.17, 1.44), (0.17, 1.6), (0.195, 1.62), (0.195, 1.67), (0.14, 1.67), (0.14, 1.5), (0, 1.5)], paint(BLACK), "hull", 16, (0, 0.1, 0))
    lathe([(0.19, 0.72), (0.09, 0.96), (0.05, 1.0), (0, 1.0)], iron, "hull", 12, (0, -1.0, 0))
    for x, y in ((-0.22, 0.55), (0.22, 0.55), (-0.22, -0.4), (0.22, -0.4)):
        tube([(x, y, 0.73), (x, y, 0.93), (x, y - 0.05, 0.99), (x, y - 0.11, 0.99)], [0.035, 0.035, 0.05, 0.065], M.main_paint(), "hull", 7)
    for i, (x, y, z) in enumerate(((0.2, -0.75, 0.75), (-0.18, 0.85, 0.75), (0.15, 1.15, 0.75), (-0.2, -1.95, 0.23), (0.15, 2.05, 0.23))):
        sailor((x, y, z), M.main_cloth() if i % 2 else M.surface("wool", "#5d6470", 0.9, pattern="weave", scale=9), 0.34, skin=i, hat=paint(BLACK))
    for s in SIDES:
        lifeboat((s * 0.66, 1.78, 0.36), 0.36)
        tube([(s * 0.5, 1.7, 0.2), (s * 0.66, 1.7, 0.33)], 0.014, paint(BLACK), "hull", 4)
        tube([(s * 0.5, 1.88, 0.2), (s * 0.66, 1.88, 0.33)], 0.014, paint(BLACK), "hull", 4)
    tube([(0, 2.3, 0.2), (0, 2.42, 1.3)], 0.022, M.wood(), "hull", 6)
    pennant((0, 2.43, 1.28), 0.62, 0.4, "ensign")
    tube([(0, -2.2, 0.2), (0, -2.25, 0.9)], 0.018, M.wood(), "hull", 6)
    pennant((0, -2.24, 0.88), 0.4, 0.22, "flag")
    bow_wave(h, high=0.2)
    muzzle = V((0, 0.05 - 1.84, 0.43))
    blast(muzzle, (0, -1, 0.05), 0.46, "fireA")
    for y in guns[:3]:
        blast((0.84, y, 0.43), (1, 0, 0.05), 0.4, "fireB")
    rig = skeleton(hull=(None, (0, 0, 0)), flag=("hull", (0, -2.24, 0.8)), ensign=("hull", (0, 2.43, 1.2)), wake=(None, (0, 0, -DEEP)), fireA=("hull", (0, 0, -DEEP)), fireB=("hull", (0, 0, -DEEP)))

    def attack(t):
        out = {"hull": ((0, track(t, (0, 0), (0.28, -0.25), (0.42, 0.05), (1, 0)), 0), (track(t, (0, 0), (0.3, 0), (0.4, 3), (0.6, -1), (1, 0)), 0, 0))}
        for name, start in (("fireA", 0.3), ("fireB", 0.42)):
            if (k := between(t, start, start + 0.16)) is not None:
                out[name] = ((0, 0, DEEP + 0.1 * k), (0, 0, 0))
        return out

    finish("ironclad", rig, lambda t: bobbing(t, 1.6, 0.7), lambda t: sailing(t, 1.0, 1.0), attack, lambda t: sinking(t, 1, 38, 1.9, 14))


def warship_die(t):
    return sinking(t, 1, 62, 1.9, 17)


def salvo(bones, starts, kick=2.0, extra=None, every=0.12):
    """Guns fire one after another while the hull shudders. bones: the fire bones, shown from each start."""

    def at(t):
        out = {"hull": ((0, track(t, (0, 0), (0.3, 0), (0.38, 0.05), (0.8, 0)), 0), (track(t, (0, 0), (0.29, 0), (0.37, kick), (0.55, -kick * 0.4), (1, 0)), 0, 0))}
        for b, s in zip(bones, starts):
            if (k := between(t, s, s + every)) is not None:
                out[b] = ((0, -0.05 * k, DEEP + 0.05 * k), (0, 0, 0))
        if extra:
            out.update(extra(t))
        return out

    return at


def destroyer():
    """A fast escort of 1942 with five single guns, torpedo tubes and depth charges, after the Fletcher class.

    https://en.wikipedia.org/wiki/Fletcher-class_destroyer
    """
    h = steel_hull([
        (-2.75, 0.03, 0.74, -0.2, 1.1, 0.34, 0.74), (-2.2, 0.27, 0.62, -0.32, 1.5, 0.08, 0.62), (-1.3, 0.47, 0.5, -0.36, 2.5, 0, 0.5),
        (0.0, 0.53, 0.42, -0.36, 3.2, 0, 0.42), (1.4, 0.48, 0.38, -0.36, 2.8, 0, 0.38), (2.3, 0.36, 0.38, -0.28, 2.2, 0, 0.38), (2.7, 0.24, 0.38, -0.1, 1.8, -0.15, 0.38),
    ])
    railings(h, -2.6, -1.5, paint(LIGHT), 0.09, 6)
    railings(h, 0.6, 2.6, paint(LIGHT), 0.08, 9)
    # Long deckhouse, bridge and two funnels.
    box((0.58, 2.7, 0.2), (0, 0.15, 0.52), paint(GREY), "hull", 0.015)
    box((0.5, 0.62, 0.3), (0, -0.92, 0.72), paint(GREY), "hull", 0.02)
    box((0.62, 0.46, 0.18), (0, -0.92, 0.94), paint(LIGHT), "hull", 0.02)
    window_band((0.63, 0.47, 0.055), (0, -0.92, 0.95))
    box((0.7, 0.34, 0.035), (0, -0.9, 1.045), M.main_paint(), "hull", 0.0)
    box((0.26, 0.22, 0.14), (0, -0.88, 1.12), paint(DARK), "hull", 0.02)
    tube([(-0.22, -0.88, 1.15), (0.22, -0.88, 1.15)], 0.03, paint(DARK), "hull", 6)
    funnel((0, -0.28, 0.6), 0.13, 0.2, 0.58)
    funnel((0, 0.52, 0.6), 0.13, 0.2, 0.54)
    lattice((0, -0.62, 0.8), 1.15, 0.12)
    dish((0, -0.64, 1.98), 0.36, 0.13, "radar")
    # Torpedo tubes: five side by side, twice.
    for y in (0.1, 0.92):
        lathe([(0.15, 0), (0.15, 0.03), (0, 0.03)], paint(DARK), "hull", 10, (0, y, 0.62))
        for i in range(5):
            tube([((i - 2) * 0.068, y - 0.24, 0.7), ((i - 2) * 0.068, y + 0.24, 0.7)], 0.034, M.trim_paint() if i % 2 == 0 else paint(LIGHT), "hull", 6)
    size = (0.32, 0.36, 0.2)
    m1 = turret((0, -1.93, 0.66), size, 1, "gunA", 0.42, 0.028, 0, colour=LIGHT)
    m2 = turret((0, -1.42, 0.84), size, 1, "gunB", 0.42, 0.028, 0, colour=LIGHT, base=0.36)
    turret((0, 1.24, 0.7), size, 1, "hull", 0.38, 0.028, 180, colour=LIGHT)
    turret((0, 1.72, 0.62), size, 1, "hull", 0.38, 0.028, 180, colour=LIGHT, base=0.25)
    turret((0, 2.18, 0.42), size, 1, "hull", 0.38, 0.028, 180, colour=LIGHT)
    for s in SIDES:
        light_gun((s * 0.36, -0.5, 0.66), turn=s * 60, tub=0.095)
        light_gun((s * 0.34, 0.72, 0.62), turn=s * 90, tub=0.095)
        lifeboat((s * 0.42, 0.28, 0.56), 0.34)
        # Depth charges on their racks at the stern.
        for i in range(4):
            tube([(s * 0.1, 2.38 + i * 0.09, 0.44), (s * 0.22, 2.38 + i * 0.09, 0.44)], 0.042, paint(BLACK), "hull", 7)
        box((0.02, 0.4, 0.03), (s * 0.24, 2.5, 0.47), paint(LIGHT), "hull", 0.0)
        box((0.02, 0.2, 0.05), h.side(-2.25, 0.75, s, 0.0), paint(BLACK), "hull", 0.0)
    tube([(0, 2.3, 0.4), (0, 2.42, 1.0)], 0.014, paint(LIGHT), "hull", 5)
    pennant((0, 2.42, 0.98), 0.42, 0.26, "ensign", M.main_cloth())
    pennant((0, -0.6, 1.9), 0.32, 0.17, "flag")
    bow_wave(h, high=0.24)
    blast(m1, (0, -1, 0.08), 0.34, "fireA")
    blast(m2, (0, -1, 0.08), 0.34, "fireB")
    rig = skeleton(
        hull=(None, (0, 0, 0)), radar=("hull", (0, -0.62, 2.0)), flag=("hull", (0, -0.6, 1.85)), ensign=("hull", (0, 2.42, 0.9)),
        gunA=("hull", (0, -1.93, 0.66)), gunB=("hull", (0, -1.42, 0.84)), fireA=("gunA", m1 - V((0, 0, DEEP))), fireB=("gunB", m2 - V((0, 0, DEEP))), wake=(None, (0, 0, -DEEP)),
    )

    def scan(t):
        return {"gunA": ((0, 0, 0), (0, 0, wave(t, 14))), "gunB": ((0, 0, 0), (0, 0, wave(t, 10, 0.2) - wave(0, 10, 0.2))), "radar": spin(t)}

    def shots(t):
        # Each gun fires twice.
        out = {"radar": spin(t)}
        for b, s in (("fireA", 0.52), ("fireB", 0.61)):
            if (k := between(t, s, s + 0.1)) is not None:
                out[b] = ((0, -0.05 * k, DEEP), (0, 0, 0))
        for b, times in (("gunA", (0.31, 0.52)), ("gunB", (0.4, 0.61))):
            out[b] = ((0, sum(0.06 * math.exp(-(t - s) * 22) for s in times if t >= s), 0), (0, 0, 0))
        return out

    finish("destroyer", rig, lambda t: {**bobbing(t, 2.0, 0.9), **scan(t)}, lambda t: {**sailing(t, 1.4, 1.5), "radar": spin(t)}, salvo(("fireA", "fireB"), (0.31, 0.4), 1.6, shots, 0.1), warship_die)


def battleship():
    """A fast battleship of 1943 with three triple turrets, after the Iowa class.

    https://en.wikipedia.org/wiki/Iowa-class_battleship
    """
    teak = main_deck()
    h = steel_hull([
        (-2.85, 0.04, 0.74, -0.25, 1.1, 0.34, 0.74), (-2.35, 0.24, 0.64, -0.36, 1.5, 0.08, 0.64), (-1.5, 0.52, 0.54, -0.42, 2.6, 0, 0.54),
        (-0.4, 0.74, 0.48, -0.42, 3.4, 0, 0.48), (0.8, 0.74, 0.46, -0.42, 3.4, 0, 0.46), (1.9, 0.56, 0.46, -0.38, 2.6, 0, 0.46), (2.75, 0.26, 0.48, -0.12, 1.8, -0.2, 0.48),
    ], "#78838d", deck=teak)
    railings(h, -2.7, -1.9, paint(LIGHT), 0.08, 5)
    # Tower, funnels and the houses round them.
    box((0.92, 1.9, 0.2), (0, 0.2, 0.56), paint(GREY), "hull", 0.02)
    box((0.62, 1.55, 0.2), (0, 0.15, 0.75), paint(GREY), "hull", 0.02)
    lathe([(0.27, 0.84), (0.25, 1.02), (0, 1.02)], paint(LIGHT), "hull", 10, (0, -0.52, 0))
    window_band((0.42, 0.4, 0.05), (0, -0.52, 0.97))
    box((0.36, 0.36, 0.5), (0, -0.4, 1.2), paint(GREY), "hull", 0.02, taper=0.72)
    box((0.42, 0.34, 0.06), (0, -0.42, 1.44), M.trim_paint(), "hull", 0.01)
    box((0.2, 0.22, 0.14), (0, -0.42, 1.54), paint(DARK), "hull", 0.02)
    tube([(-0.26, -0.42, 1.56), (0.26, -0.42, 1.56)], 0.032, paint(DARK), "hull", 6)
    tube([(0, -0.3, 1.5), (0, -0.28, 2.2)], [0.03, 0.015], paint(GREY), "hull", 5)
    tube([(-0.22, -0.29, 1.95), (0.22, -0.29, 1.95)], 0.012, paint(GREY), "hull", 4)
    dish((0, -0.3, 1.72), 0.4, 0.13, "radar")
    funnel((0, 0.02, 0.84), 0.17, 0.24, 0.62)
    funnel((0, 0.68, 0.84), 0.17, 0.24, 0.56)
    box((0.3, 0.3, 0.34), (0, 1.02, 0.98), paint(GREY), "hull", 0.02, taper=0.8)
    box((0.16, 0.18, 0.12), (0, 1.02, 1.2), paint(DARK), "hull", 0.02)
    lattice((0, 0.98, 1.1), 0.7, 0.08)
    big = (0.66, 0.74, 0.21)
    m1 = turret((0, -1.98, 0.68), big, 3, "gunA", 0.62, 0.042, 0, rise=0.09, colour="#78838d", base=0.14)
    m2 = turret((0, -1.22, 0.84), big, 3, "gunB", 0.62, 0.042, 0, rise=0.09, colour="#78838d", base=0.34)
    turret((0, 1.72, 0.58), big, 3, "gunC", 0.6, 0.042, 180, rise=0.09, colour="#78838d", base=0.14)
    for s in SIDES:
        for y in (-0.48, -0.06, 0.36, 0.78):
            turret((s * 0.52, y, 0.68), (0.19, 0.25, 0.13), 2, "hull", 0.17, 0.014, s * 90, top=M.trim_paint(), colour=LIGHT, rise=0.03, base=0.04)
        light_gun((s * 0.3, 0.35, 0.9), turn=s * 90, tub=0.09)
        light_gun((s * 0.24, 2.3, 0.5), turn=s * 140, tub=0.09)
        light_gun((s * 0.42, 1.2, 0.52), turn=s * 90, tub=0.085)
        box((0.02, 0.26, 0.06), h.side(-2.35, 0.75, s), paint(BLACK), "hull", 0.0)
    # Catapult plane on the stern.
    with kit.group() as g:
        plane_shape("hull", 0.44, M.trim_paint(), paint(LIGHT))
    moved(g.parts, (0, 2.45, 0.6), 200)
    tube([(0, 2.62, 0.46), (0, 2.76, 1.08)], 0.015, paint(LIGHT), "hull", 5)
    pennant((0, 2.76, 1.06), 0.42, 0.27, "ensign")
    pennant((0, -0.28, 2.18), 0.36, 0.18, "flag")
    bow_wave(h, high=0.26)
    for m, b in ((m1, "fireA"), (m2, "fireB")):
        for x in SIDES:
            blast(m + V((x * 0.17, 0, 0)), (x * 0.06, -1, 0.14), 0.52, b, colour="#b9b2a8")
    rig = skeleton(
        hull=(None, (0, 0, 0)), radar=("hull", (0, -0.28, 1.72)), flag=("hull", (0, -0.28, 2.1)), ensign=("hull", (0, 2.76, 1.0)),
        gunA=("hull", (0, -1.98, 0.68)), gunB=("hull", (0, -1.22, 0.84)), gunC=("hull", (0, 1.72, 0.58)),
        fireA=("gunA", m1 - V((0, 0, DEEP))), fireB=("gunB", m2 - V((0, 0, DEEP))), wake=(None, (0, 0, -DEEP)),
    )

    def attack(t):
        # Turns a little to the side while the forward guns hold their aim.
        yaw = track(t, (0, 0), (0.28, 24), (0.62, 24), (1, 0))
        out = {
            "hull": ((track(t, (0, 0), (0.3, 0), (0.38, 0.0), (1, 0)), 0, 0), (0, -track(t, (0, 0), (0.3, 0), (0.38, 4.5), (0.55, -2), (0.75, 0.8), (1, 0)), -yaw)),
            "radar": spin(t), "gunC": ((0, 0, 0), (0, 0, yaw)), "ensign": ((0, 0, 0), (0, 0, yaw * 0.6)), "flag": ((0, 0, 0), (0, 0, yaw * 0.6)),
        }
        a = math.radians(yaw)
        for b, f, s in (("gunA", "fireA", 0.31), ("gunB", "fireB", 0.4)):
            back = 0.09 * math.exp(-(t - s) * 14) if t >= s else 0
            out[b] = ((-math.sin(a) * back, math.cos(a) * back, 0), (0, 0, yaw))
            if (k := between(t, s, s + 0.15)) is not None:
                out[f] = ((0, -0.12 * k, DEEP + 0.08 * k), (0, 0, 0))
        return out

    def scan(t):
        return {"gunA": ((0, 0, 0), (0, 0, wave(t, 6))), "gunB": ((0, 0, 0), (0, 0, wave(t, 6))), "radar": spin(t)}

    finish("battleship", rig, lambda t: {**bobbing(t, 1.2, 0.6), **scan(t)}, lambda t: {**sailing(t, 0.9, 1.0), "radar": spin(t)}, attack, warship_die)


def missile_cruiser():
    """A missile cruiser of the 1980s with fixed radar faces and launch cells in the deck, after the Ticonderoga class.

    https://en.wikipedia.org/wiki/Ticonderoga-class_cruiser
    """
    h = steel_hull([
        (-2.8, 0.03, 0.86, -0.2, 1.1, 0.5, 0.86), (-2.25, 0.3, 0.7, -0.34, 1.5, 0.15, 0.7), (-1.4, 0.52, 0.56, -0.38, 2.4, 0, 0.56),
        (0.0, 0.6, 0.46, -0.38, 3.2, 0, 0.46), (1.4, 0.57, 0.42, -0.38, 3.0, 0, 0.42), (2.65, 0.46, 0.42, -0.2, 2.6, -0.1, 0.42),
    ], "#9aa4ac")
    side = "#a9b2b9"
    railings(h, -2.65, -2.0, paint(LIGHT), 0.08, 4)
    # Two tall blocks with eight-sided radar faces.
    box((0.9, 1.1, 0.3), (0, -0.6, 0.62), paint(side), "hull", 0.02, taper=0.95)
    box((0.8, 0.78, 0.36), (0, -0.62, 0.94), paint(side), "hull", 0.02, taper=0.9)
    window_band((0.755, 0.735, 0.05), (0, -0.63, 1.055))
    box((0.5, 0.5, 0.14), (0, -0.55, 1.18), paint(side), "hull", 0.02)
    box((0.82, 1.1, 0.4), (0, 0.72, 0.64), paint(side), "hull", 0.02, taper=0.94)
    box((0.62, 0.6, 0.2), (0, 0.72, 0.93), paint(side), "hull", 0.02, taper=0.92)
    face = [(0.15 * math.cos(math.pi * (i + 0.5) / 4), 0.15 * math.sin(math.pi * (i + 0.5) / 4)) for i in range(8)]
    rim = [(x * 1.18, y * 1.18) for x, y in face]
    dark = M.surface("radar face", "#5d676c", 0.6, scale=9, vary=0.1)
    for at, across, out in (((0.0, -0.995, 0.9), (1, 0, 0), (0, -1, 0.08)), ((0.385, -0.62, 0.9), (0, 1, 0), (1, 0, 0.08)), ((-0.385, -0.62, 0.9), (0, 1, 0), (-1, 0, 0.08)), ((0, 1.255, 0.66), (1, 0, 0), (0, 1, 0.04))):
        up = V((0, 0, 1)) + V(out) * 0.1
        plate(rim, 0.03, M.trim_paint(), "hull", V(at) + V(out) * 0.0, across, up, 0.0)
        plate(face, 0.04, dark, "hull", V(at) + V(out) * 0.012, across, up, 0.0)
    # Twin funnels, masts and domes.
    for y in (0.02, 0.32):
        box((0.42, 0.24, 0.46), (0, y, 0.88), paint(GREY), "hull", 0.02, taper=0.88)
        box((0.4, 0.22, 0.07), (0, y, 1.14), paint(BLACK), "hull", 0.0)
        box((0.415, 0.225, 0.08), (0, y, 1.06), M.main_paint(), "hull", 0.0)
    lattice((0, -0.36, 1.18), 0.95, 0.12, colour=LIGHT)
    lattice((0, 0.62, 1.02), 0.9, 0.11, colour=LIGHT)
    dish((0, 0.62, 1.95), 0.4, 0.17, "radar")
    ball(0.07, (0, -0.38, 2.17), paint("#dfe3e4"), "hull", 1)
    for x, y, z in ((-0.26, -0.72, 1.11), (0.26, -0.72, 1.11), (0.0, 0.92, 1.03)):
        lathe([(0.06, 0), (0.06, 0.06), (0.075, 0.09), (0.075, 0.13), (0, 0.2)], paint("#dfe3e4"), "hull", 8, (x, y, z))
    # Launch cells fore and aft.
    cell = M.surface("cell", "#59636b", 0.6, 0.2, scale=6, vary=0.15)
    for y in (-1.4, 1.52):
        z = h.deck(y) + 0.02
        box((0.56, 0.52, 0.09), (0, y, z + 0.02), paint(DARK), "hull", 0.01)
        for i in range(4):
            for j in range(4):
                box((0.1, 0.095, 0.03), ((i - 1.5) * 0.13, y + (j - 1.5) * 0.122, z + 0.075), cell if (i + j) % 3 else paint(LIGHT), "hull", 0.0)
    m1 = turret((0, -2.0, 0.68), (0.28, 0.34, 0.19), 1, "gunA", 0.44, 0.025, 0, colour=LIGHT, top=M.trim_paint())
    turret((0, 2.02, 0.44), (0.28, 0.34, 0.19), 1, "hull", 0.36, 0.025, 180, colour=LIGHT, top=M.trim_paint(), base=0.04)
    # Helicopter deck markings, launch tubes and close defence guns.
    lathe([(0.2, 0), (0.24, 0.006), (0.24, 0.012), (0.2, 0.012)], M.trim_paint(), "hull", 18, (0, 2.43, 0.44))
    box((0.03, 0.2, 0.012), (0, 2.43, 0.45), M.trim_paint(), "hull", 0.0)
    for s in SIDES:
        lathe([(0.055, 0), (0.055, 0.1), (0.045, 0.16), (0, 0.19)], paint("#dfe3e4"), "hull", 8, (s * 0.38, 0.2, 0.72))
        tube([(s * 0.38, 0.2, 0.78), (s * 0.38 + s * 0.13, 0.2, 0.8)], 0.016, paint(BLACK), "hull", 5)
        for i in range(2):
            tube([(s * 0.18, 2.5 + i * 0.075, 0.5 + i * 0.02), (s * 0.42, 2.5 + i * 0.075, 0.6 + i * 0.02)], 0.035, paint(LIGHT), "hull", 6)
        lifeboat((s * 0.54, -0.05, 0.6), 0.3)
        box((0.02, 0.2, 0.05), h.side(-2.3, 0.72, s), paint(BLACK), "hull", 0.0)
    tube([(0, 2.6, 0.42), (0, 2.68, 1.0)], 0.013, paint(LIGHT), "hull", 5)
    pennant((0, 2.68, 0.98), 0.4, 0.25, "ensign")
    pennant((0.2, -0.36, 1.86), 0.3, 0.16, "flag")
    bow_wave(h, high=0.24)
    start = V((0.065, -1.34, 0.4))
    missile(start - V((0, 0, DEEP)), "missile", 0.62, 0.05)
    rig = skeleton(
        hull=(None, (0, 0, 0)), radar=("hull", (0, 0.64, 1.97)), flag=("hull", (0.2, -0.36, 1.78)), ensign=("hull", (0, 2.68, 0.9)),
        gunA=("hull", (0, -2.0, 0.68)), missile=(None, start - V((0, 0, DEEP))), wake=(None, (0, 0, -DEEP)),
    )

    def attack(t):
        return {**launch(t), "hull": ((0, 0, track(t, (0, 0), (0.12, 0), (0.24, -0.05), (0.6, 0.01), (1, 0))), (track(t, (0, 0), (0.12, 0), (0.26, -1.2), (0.6, 0.6), (1, 0)), 0, 0)), "radar": spin(t)}

    finish(
        "missile-cruiser", rig,
        lambda t: {**bobbing(t, 1.6, 0.8), "gunA": ((0, 0, 0), (0, 0, wave(t, 12))), "radar": spin(t)},
        lambda t: {**sailing(t, 1.2, 1.3), "radar": spin(t)}, attack, warship_die, hit=0.36,
    )


def missile(at, bones, long, thick):
    """Points up, with fire and smoke below it."""
    lathe([(0, 0), (thick * 0.8, 0), (thick, long * 0.05), (thick, long * 0.72), (thick * 0.6, long * 0.9), (0, long)], paint("#e4e6e4"), bones, 9, at)
    lathe([(thick * 1.03, long * 0.55), (thick * 1.03, long * 0.66)], M.main_paint(), bones, 9, at)
    for i in range(4):
        a = math.pi * (i / 2 + 0.25)
        d = (math.cos(a), math.sin(a), 0)
        plate([(0, 0), (thick * 2.6, 0), (thick * 1.6, long * 0.2), (0, long * 0.26)], 0.012, paint(DARK), bones, at, d, (0, 0, 1), 0.0)
    lathe([(0, 0), (thick * 1.1, -0.05), (thick * 1.7, -0.26), (thick * 0.7, -0.55), (0, -0.8)], flame(), bones, 8, at)
    for k, r in ((0.75, 0.1), (0.98, 0.14), (1.25, 0.1)):
        kit.blob(r * 1.25, V(at) + V((0, 0, -k)), smoke("#e6e4de"), bones, 1, 0.4, 1.5, int(k * 9))


def launch(t, start=0.1, end=0.5):
    """A missile leaves its cell, climbs and tips over towards the enemy."""
    k = between(t, start, end)
    if k is None:
        return {}
    tip = track(k, (0.35, 0), (1, 1))
    return {"missile": ((0, -1.9 * tip * tip, DEEP + 0.1 + 2.7 * k ** 1.4), (52 * tip, 0, 0))}


def submarine():
    """A long-range submarine of 1943, running on the surface, after the Gato class.

    https://en.wikipedia.org/wiki/Gato-class_submarine
    """
    steel = "#4b545c"
    h = Hull(
        [
            (-2.8, 0.03, 0.4, -0.2, 1.2, 0.2, 0.4), (-2.3, 0.18, 0.33, -0.34, 1.8, 0.05, 0.33), (-1.4, 0.36, 0.24, -0.42, 3.0, 0, 0.24),
            (0.0, 0.42, 0.22, -0.45, 3.4, 0, 0.22), (1.4, 0.35, 0.2, -0.42, 3.0, 0, 0.2), (2.3, 0.15, 0.17, -0.3, 1.8, 0, 0.17), (2.8, 0.04, 0.14, -0.15, 1.2, -0.1, 0.14),
        ],
        [(0.3, paint(BLACK)), (("z", 0.02), paint(BLACK)), (0.7, paint(steel)), (0.85, paint(steel)), (1.0, paint(GREY))], M.main_paint(), wall=0.0, tumble=0.42,
    )
    # Bulging tanks along the sides, the narrow walking deck and its drain holes.
    for s in SIDES:
        loft([((s * 0.3, -1.7, -0.06), 0.06, 0.06), ((s * 0.42, -1.1, -0.04), 0.16, 0.16), ((s * 0.46, 0, -0.04), 0.18, 0.17), ((s * 0.4, 1.1, -0.04), 0.15, 0.15), ((s * 0.28, 1.7, -0.06), 0.06, 0.06)], paint(steel), "hull", 10)
        for i in range(12):
            y = -1.9 + i * 0.33
            box((0.02, 0.17, 0.03), h.side(y, 0.8, s, -0.005), M.surface("port", "#101315", 0.9, pattern="plain", wear=0), "hull", 0.0)
        # Bow and stern planes.
        plate([(0, -0.16), (0.26, -0.1), (0.26, 0.1), (0, 0.16)], 0.035, M.trim_paint(), "hull", h.side(-2.15, 0.8, s, -0.02), (s, 0, 0.35), (0, 1, 0), 0.0)
    slats = M.surface("slats", "#6d4f35", 0.85, pattern="planks", scale=7, vary=0.2)
    for y0, y1 in ((-1.75, -0.62), (0.75, 1.85)):
        n = 6
        ys = [y0 + (y1 - y0) * i / n for i in range(n + 1)]
        walk = [(x, y, h.deck(y) + z) for y in ys for x, z in ((-0.1, 0.0), (-0.1, 0.045), (0.1, 0.045), (0.1, 0.0))]
        faces = [(4 * i + j, 4 * i + (j + 1) % 4, 4 * i + 4 + (j + 1) % 4, 4 * i + 4 + j) for i in range(n) for j in range(4)]
        custom(walk, [*faces, (0, 1, 2, 3), tuple(4 * n + j for j in (3, 2, 1, 0))], slats, "hull")
    # Conning tower with its bridge, gun platforms and periscopes.
    ring = lambda y, z, w, l: ((0, y, z), w, l, (0, 0, 1))  # noqa: E731
    loft([ring(0.05, 0.2, 0.24, 0.72), ring(0.05, 0.42, 0.22, 0.68)], paint(GREY), "hull", 18, power=2.6)
    loft([ring(-0.12, 0.42, 0.21, 0.4), ring(-0.1, 0.72, 0.18, 0.34)], paint(GREY), "hull", 16, power=2.6)
    loft([ring(-0.12, 0.6, 0.215, 0.4), ring(-0.12, 0.68, 0.21, 0.39)], M.trim_paint(), "hull", 16, power=2.6)
    loft([ring(-0.1, 0.725, 0.15, 0.3), ring(-0.1, 0.735, 0.15, 0.3)], slats, "hull", 14)
    for y, z in ((-0.02, 1.45), (0.1, 1.32)):
        tube([(0, y, 0.7), (0, y, 1.08)], 0.045, paint(DARK), "hull", 7)
        tube([(0, y, 1.0), (0, y, z)], 0.018, paint(LIGHT), "hull", 6)
        box((0.035, 0.05, 0.05), (0, y, z), M.surface("lens", "#20303a", 0.2, pattern="plain", wear=0), "hull", 0.0)
    tube([(0, 0.24, 0.7), (0, 0.24, 1.2)], 0.018, paint(DARK), "hull", 6)
    dish((0, 0.22, 1.22), 0.24, 0.09, "radar")
    sailor((0.08, -0.3, 0.73), M.main_cloth(), 0.27, hat=paint(LIGHT))
    sailor((-0.08, -0.2, 0.73), M.surface("wool", "#5d6470", 0.9, pattern="weave", scale=9), 0.27, skin=2)
    light_gun((0, 0.55, 0.45), turn=180, tub=0.12, guns=2)
    # Deck gun ahead of the tower.
    lathe([(0.13, 0), (0.11, 0.05), (0.05, 0.12), (0, 0.12)], paint(DARK), "hull", 9, (0, -1.02, 0.24))
    box((0.13, 0.18, 0.1), (0, -1.02, 0.39), paint(GREY), "hull", 0.01)
    tube([(0, -1.05, 0.4), (0, -1.55, 0.47)], [0.034, 0.022], paint(DARK), "hull", 7)
    # Lines from bow to tower to stern.
    for a, b in (((0, -2.7, 0.42), (0, -0.05, 1.05)), ((0, 0.1, 1.05), (0, 2.65, 0.18))):
        tube([a, b], 0.01, paint(BLACK), "hull", 3, caps=False)
    pennant((0, 0.32, 1.12), 0.36, 0.2, "ensign")
    tube([(0, 0.32, 0.44), (0, 0.32, 1.14)], 0.012, paint(LIGHT), "hull", 4)
    bow_wave(h, 1.15, 0.13, 5, out=0.2)
    # The torpedo and its trail, which run ahead along the surface.
    at = V((0, -2.6, -DEEP))
    loft([(at + V((0, 0.35, 0)), 0.03, 0.03), (at + V((0, 0.2, 0)), 0.07, 0.07), (at + V((0, -0.32, 0)), 0.07, 0.07), (at + V((0, -0.42, 0)), 0.025, 0.025)], M.trim_paint(), "torpedo", 8)
    for i in range(6):
        kit.blob((0.09 + i * 0.02, 0.2, 0.05), at + V(((-1) ** i * 0.03, 0.5 + i * 0.24, 0.02)), foam(), "torpedo", 1, 0.4, 1.6, i)
    rig = skeleton(hull=(None, (0, 0, 0)), radar=("hull", (0, 0.24, 1.2)), ensign=("hull", (0, 0.32, 1.05)), torpedo=(None, at), wake=(None, (0, 0, -DEEP)))

    def attack(t):
        out = {"hull": ((0, track(t, (0, 0), (0.2, 0), (0.32, 0.12), (1, 0)), track(t, (0, 0), (0.25, -0.06), (0.7, -0.06), (1, 0))), (track(t, (0, 0), (0.2, 1.5), (0.35, -1.5), (0.7, 0.5), (1, 0)), 0, 0)), "radar": spin(t)}
        if (k := between(t, 0.2, 0.58)) is not None:
            out["torpedo"] = ((0, 0.5 - 4.2 * k ** 1.3, DEEP + 0.01), (0, 0, 0))
        return out

    finish("submarine", rig, lambda t: {**bobbing(t, 1.8, 0.8), "radar": spin(t)}, lambda t: {**sailing(t, 1.0, 1.1), "radar": spin(t)}, attack, lambda t: sinking(t, 1, 16, 1.7, -24))


def nuclear_submarine():
    """A missile submarine with its hatches along the back, after the Ohio class.

    https://en.wikipedia.org/wiki/Ohio-class_submarine
    """
    black = M.surface("rubber", "#2b3036", 0.62, pattern="tiles", scale=2.2, vary=0.2, bump=0.12, wear=0.25)
    # A round body, mostly under water.
    rows = [(-2.9, 0.0), (-2.86, 0.14), (-2.72, 0.28), (-2.45, 0.42), (-2.0, 0.53), (-1.4, 0.57), (1.2, 0.57), (1.8, 0.5), (2.3, 0.34), (2.7, 0.16), (2.85, 0.05)]
    deep = -0.2
    loft([((0, y, deep), max(r, 0.012), max(r, 0.012), (0, 1, 0)) for y, r in rows], black, "hull", 22)
    # The raised back that covers the missile tubes, in the country's colour.
    loft([((0, y, 0.24), w, d, (0, 1, 0)) for y, w, d in ((-1.0, 0.1, 0.03), (-0.75, 0.38, 0.15), (1.15, 0.38, 0.15), (1.75, 0.22, 0.08), (2.0, 0.08, 0.02))], M.main_paint(), "hull", 16, power=2.8)
    for i in range(6):
        for s in SIDES:
            c = V((s * 0.17, -0.55 + i * 0.31, 0.375))
            lathe([(0.125, 0), (0.125, 0.02), (0.1, 0.03)], M.trim_paint(), "hull", 12, c)
            lathe([(0.1, 0.0), (0.1, 0.034), (0, 0.045)], black, "hull", 12, c)
    # Sail with its planes and masts.
    ring = lambda z, w, l, y=-1.32: ((0, y, z), w, l, (0, 0, 1))  # noqa: E731
    loft([ring(0.25, 0.17, 0.42), ring(0.4, 0.13, 0.38), ring(0.92, 0.115, 0.35), ring(0.96, 0.09, 0.31)], black, "hull", 16)
    loft([ring(0.72, 0.124, 0.362), ring(0.84, 0.121, 0.358)], M.main_paint(), "hull", 16)
    loft([ring(0.96, 0.085, 0.3), ring(0.972, 0.085, 0.3)], M.main_paint(), "hull", 14)
    for s in SIDES:
        plate([(0, -0.14), (0.44, -0.07), (0.44, 0.1), (0, 0.14)], 0.04, black, "hull", (s * 0.1, -1.38, 0.66), (s, 0, 0), (0, 1, 0), 0.0)
        plate([(0.32, -0.08), (0.445, -0.07), (0.445, 0.1), (0.32, 0.115)], 0.046, M.trim_paint(), "hull", (s * 0.1, -1.38, 0.66), (s, 0, 0), (0, 1, 0), 0.0)
        plate([(0, -0.16), (0.52, -0.02), (0.52, 0.14), (0, 0.16)], 0.045, black, "hull", (s * 0.12, 2.5, deep + 0.06), (s, 0, 0), (0, 1, 0), 0.0)
    for x, y, z, r in ((0.03, -1.45, 1.42, 0.02), (-0.03, -1.32, 1.3, 0.026), (0.02, -1.18, 1.2, 0.03)):
        tube([(x, y, 0.95), (x, y, z)], r, paint(GREY), "hull", 6)
        box((r * 2.6, r * 3, 0.06), (x, y, z), paint(LIGHT), "hull", 0.0)
    plate([(-0.12, 0), (0.18, 0), (0.18, 0.62), (0.02, 0.62)], 0.05, black, "hull", (0, 2.5, deep + 0.1), (0, 1, 0), (0, 0, 1), 0.0)
    plate([(-0.03, 0.4), (0.182, 0.4), (0.182, 0.625), (0.018, 0.625)], 0.056, M.trim_paint(), "hull", (0, 2.5, deep + 0.1), (0, 1, 0), (0, 0, 1), 0.0)
    pennant((0, -0.98, 1.16), 0.34, 0.19, "ensign")
    tube([(0, -0.98, 0.9), (0, -0.98, 1.18)], 0.012, paint(LIGHT), "hull", 4)
    wet = _Round(rows, deep)
    bow_wave(wet, 1.2, 0.16, 7)
    start = V((0.17, 0.07, 0.1))
    missile(start - V((0, 0, DEEP)), "missile", 0.95, 0.085)
    rig = skeleton(hull=(None, (0, 0, 0)), ensign=("hull", (0, -0.98, 1.1)), missile=(None, start - V((0, 0, DEEP))), wake=(None, (0, 0, -DEEP)))
    finish(
        "nuclear-submarine", rig, lambda t: bobbing(t, 1.4, 0.7), lambda t: sailing(t, 0.8, 0.9),
        lambda t: {**launch(t), "hull": ((0, 0, track(t, (0, 0), (0.12, 0), (0.25, -0.1), (0.6, 0.02), (1, 0))), (track(t, (0, 0), (0.2, 0), (0.35, 1.2), (0.7, -0.4), (1, 0)), 0, 0))},
        lambda t: sinking(t, 1, 14, 1.9, -22), hit=0.36,
    )


class _Round:
    """Lets the foam follow a round body, which has no sides to measure."""

    def __init__(self, rows, deep):
        self.rows, self.deep = rows, deep
        self.start, self.end = rows[0][0], rows[-1][0]

    def at(self, y):
        return [y, 0, 0, 0, 0, 0.15, 0]

    def side(self, y, t, side=1, out=0.0):
        r = next((a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]) for a, b in zip(self.rows, self.rows[1:]) if y <= b[0]), 0.0)
        return V((side * (math.sqrt(max(0.0, r * r - self.deep**2)) + out), y, 0))


def plane_shape(bones, span, mark, body, folded=False):
    """A small carrier plane pointing to -Y with its wheels at z = 0."""
    k = span / 0.5
    loft([((0, -0.21 * k, 0.075 * k), 0.032 * k, 0.034 * k), ((0, -0.05 * k, 0.08 * k), 0.038 * k, 0.045 * k), ((0, 0.2 * k, 0.085 * k), 0.012 * k, 0.018 * k)], body, bones, 6)
    ball((0.022 * k, 0.05 * k, 0.025 * k), (0, -0.03 * k, 0.122 * k), M.surface("glass", "#1c2b36", 0.16, 0.3, pattern="plain", vary=0.1, wear=0.0), bones, 1)
    for s in SIDES:
        if folded:
            plate([(0, -0.06), (0.11, -0.045), (0.11, 0.045), (0, 0.06)], 0.014 * k, body, bones, (s * 0.03 * k, -0.06 * k, 0.07 * k), (s, 0, 0.0), (0, 1, 0), 0.0)
            plate([(0, -0.045), (0.15, -0.035), (0.15, 0.035), (0, 0.045)], 0.014 * k, mark, bones, (s * 0.13 * k, -0.06 * k, 0.07 * k), (-s * 0.25, 0, 1), (0, 1, 0), 0.0)
        else:
            plate([(0, -0.06 * k), (0.25 * k, -0.035 * k), (0.25 * k, 0.03 * k), (0, 0.06 * k)], 0.014 * k, body, bones, (0, -0.06 * k, 0.07 * k), (s, 0, 0.08), (0, 1, 0), 0.0)
            plate([(0.13 * k, -0.05 * k), (0.2 * k, -0.042 * k), (0.2 * k, 0.038 * k), (0.13 * k, 0.046 * k)], 0.02 * k, mark, bones, (0, -0.06 * k, 0.071 * k), (s, 0, 0.08), (0, 1, 0), 0.0)
        plate([(0, -0.03 * k), (0.09 * k, -0.015 * k), (0.09 * k, 0.025 * k), (0, 0.03 * k)], 0.01 * k, body, bones, (0, 0.18 * k, 0.09 * k), (s, 0, 0), (0, 1, 0), 0.0)
    plate([(-0.03 * k, 0), (0.04 * k, 0), (0.035 * k, 0.09 * k), (0.005 * k, 0.09 * k)], 0.01 * k, mark, bones, (0, 0.18 * k, 0.09 * k), (0, 1, 0), (0, 0, 1), 0.0)


def carrier():
    """A fleet carrier of 1943 with a straight deck and its island on the right, after the Essex class.

    https://en.wikipedia.org/wiki/Essex-class_aircraft_carrier
    """
    h = steel_hull([
        (-2.75, 0.04, 0.56, -0.25, 1.2, 0.35, 0.56), (-2.2, 0.34, 0.54, -0.38, 1.6, 0.1, 0.54), (-1.2, 0.6, 0.52, -0.42, 2.8, 0, 0.52),
        (0.0, 0.66, 0.52, -0.42, 3.4, 0, 0.52), (1.4, 0.62, 0.52, -0.42, 3.0, 0, 0.52), (2.3, 0.46, 0.54, -0.32, 2.2, 0, 0.54), (2.7, 0.3, 0.56, -0.1, 1.8, -0.2, 0.56),
    ], "#78838d", deck=paint(DARK))
    # Hangar with openings along the side, below the flight deck.
    box((1.16, 4.5, 0.3), (0, 0.05, 0.66), paint(GREY), "hull", 0.0)
    for s in SIDES:
        for i in range(6):
            box((0.02, 0.42, 0.17), (s * 0.582, -1.65 + i * 0.68, 0.67), M.surface("port", "#14181b", 0.9, pattern="plain", wear=0), "hull", 0.0)
        for y in (-2.0, 2.02):
            tube([(s * 0.3, y, 0.5), (s * 0.52, y, 0.82)], 0.03, paint(DARK), "hull", 5)
    top = 0.9
    edge = [(-0.5, 2.75), (0.5, 2.75), (0.62, 2.35), (0.74, 1.4), (0.74, -2.2), (0.58, -2.75), (-0.58, -2.75), (-0.74, -2.2), (-0.74, 1.4), (-0.62, 2.35)]
    plate(edge, 0.09, M.main_paint(), "hull", (0, 0, top - 0.045), (1, 0, 0), (0, -1, 0), 0.012)
    # The runway, its lines and the three lifts.
    tar = M.surface("runway", "#4c5358", 0.85, pattern="planks", scale=5, vary=0.2, bump=0.25)
    box((0.74, 5.2, 0.02), (-0.12, 0.0, top + 0.004), tar, "hull", 0.0)
    white = M.surface("line", "#e9e7df", 0.7, scale=5, vary=0.12)
    for i in range(9):
        box((0.045, 0.32, 0.012), (-0.12, -2.35 + i * 0.58, top + 0.016), white, "hull", 0.0)
    for s in SIDES:
        box((0.03, 5.2, 0.014), (-0.12 + s * 0.36, 0.0, top + 0.014), M.trim_paint(), "hull", 0.0)
    for y in (-1.75, 2.0):
        box((0.52, 0.5, 0.012), (-0.12, y, top + 0.015), paint(GREY), "hull", 0.0)
    for i in range(4):
        box((0.66, 0.018, 0.02), (-0.12, 1.3 + i * 0.16, top + 0.02), paint(BLACK), "hull", 0.0)
    # Island, on the ship's right side, which is -X when it faces -Y.
    x = -0.63
    box((0.24, 1.15, 0.3), (x, 0.0, top + 0.15), paint(LIGHT), "hull", 0.015)
    box((0.22, 0.5, 0.24), (x, -0.25, top + 0.4), paint(LIGHT), "hull", 0.015)
    window_band((0.23, 0.51, 0.05), (x, -0.25, top + 0.45))
    box((0.28, 0.4, 0.035), (x, -0.27, top + 0.53), M.trim_paint(), "hull", 0.0)
    funnel((x, 0.22, top + 0.28), 0.095, 0.24, 0.42, lean=0.05)
    lattice((x, -0.2, top + 0.52), 0.85, 0.075, 0.04)
    dish((x, -0.22, top + 1.42), 0.34, 0.14, "radar")
    for y in (-0.82, 0.85):
        turret((x, y, top + 0.05), (0.2, 0.26, 0.14), 2, "hull", 0.18, 0.014, 0 if y < 0 else 180, top=M.trim_paint(), colour=LIGHT, rise=0.03, base=0.05)
    for s in SIDES:
        for y in (-1.5, 0.1, 1.6):
            if s > 0 or abs(y) > 1:
                light_gun((s * 0.8, y, top - 0.1), turn=s * 90, tub=0.085)
    blue = paint("#4a5f78")
    for px, py, turn in ((0.42, -0.5, -35), (0.42, -0.02, -35), (0.42, 0.46, -35), (0.42, 0.94, -35), (0.36, 2.35, -20), (-0.05, 2.42, -15), (-0.42, 2.35, -10)):
        with kit.group() as g:
            plane_shape("hull", 0.48, M.trim_paint(), blue)
        moved(g.parts, (px, py, top + 0.01), turn)
    # The plane that takes off waits below, and comes up on the lift.
    with kit.group() as g:
        plane_shape("plane", 0.56, M.trim_paint(), blue)
        lathe([(0.12, 0), (0.12, 0.008)], paint(LIGHT), "plane", 10, (0, -0.25, 0.085), (0, -1, 0))
    home = V((-0.12, 0.7, top - DEEP))
    moved(g.parts, home)
    for i, (px, py) in enumerate(((0.12, -1.2), (0.55, -1.05), (0.2, 1.25))):
        sailor((px, py, top + 0.01), M.main_cloth() if i % 2 else M.surface("yellow", "#d9b23c", 0.9, pattern="weave", scale=9), 0.2, skin=i)
    tube([(0, 2.72, 0.85), (0, 2.84, 1.35)], 0.014, paint(LIGHT), "hull", 5)
    pennant((0, 2.82, 1.33), 0.4, 0.26, "ensign")
    pennant((x + 0.14, -0.18, top + 1.1), 0.32, 0.17, "flag")
    bow_wave(h, high=0.24)
    rig = skeleton(hull=(None, (0, 0, 0)), radar=("hull", (x, -0.2, 2.3)), flag=("hull", (x + 0.14, -0.18, 1.95)), ensign=("hull", (0, 2.82, 1.25)), plane=(None, home), wake=(None, (0, 0, -DEEP)))

    def attack(t):
        out = {"hull": ((0, 0, 0), (0, track(t, (0, 0), (0.3, 1), (0.6, -0.5), (1, 0)), 0)), "radar": spin(t)}
        if t > 0.02 and (k := between(t, 0.02, 0.8)) is not None:
            up = track(k, (0.42, 0), (1, 1))
            out["plane"] = ((0.5 * up, -6.6 * k**1.8, DEEP + 1.9 * up), (-14 * math.sin(math.pi * min(1, up * 1.2)), track(k, (0.6, 0), (1, 24)), 0))
        return out

    finish("carrier", rig, lambda t: {**bobbing(t, 0.9, 0.5), "radar": spin(t)}, lambda t: {**sailing(t, 0.7, 0.8), "radar": spin(t)}, attack, warship_die, hit=0.4)


ALL = {f"units/{f.__name__.replace('_', '-')}": f for f in (ironclad, destroyer, battleship, missile_cruiser, submarine, nuclear_submarine, carrier)}
