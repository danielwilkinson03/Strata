"""Siege engines from the Classical to the Renaissance Era, the settlers' wagon and the boat that carries land units.

- Catapult: https://en.wikipedia.org/wiki/Onager_(weapon)
- Trebuchet: https://en.wikipedia.org/wiki/Trebuchet
- Cannon: https://en.wikipedia.org/wiki/Culverin and https://en.wikipedia.org/wiki/Linstock
- Settlers: https://en.wikipedia.org/wiki/Ox-wagon
- Boat: https://en.wikipedia.org/wiki/Galley (single square sail and oars)
"""
import math

import early_common as E
import horse as H
import materials as M
import people as P
from early_common import L, R, UP, smooth
from kit import V, ball, blob, box, custom, group, lathe, loft, moved, plate, save, tube
from mathutils import Matrix

FEW = ("root", "tool.L")  # Bones a crew member can do without.
OUT = (1, 0, 0)
STAND = {"foot_R": (-0.15, 0.1, 0), "foot_L": (0.15, -0.1, 0), "hips": (0, 0, -0.03)}
PUSH = {"hand_R": (-0.2, -0.5, -0.12), "hand_L": (0.2, -0.5, -0.12), "chest": (10, 0, 0), "head": (-8, 0, 0)}


def place(x, y, turn=0.0, z=0.0):
    """Where a crew member stands. turn is in degrees, and 90 faces the figure's left."""
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(turn), 4, "Z")


def wheel(at, radius, bones, mat=None, spokes=8, wide=0.05, rim=0.06, tyre=None):
    mat = mat or M.wood("#7b5431")
    lathe([(radius - rim, -wide), (radius, -wide), (radius, wide), (radius - rim, wide), (radius - rim, -wide)], tyre or mat, bones, 20, at, OUT)
    lathe([(0, wide * 1.7), (radius * 0.16, wide * 1.6), (radius * 0.22, wide), (radius * 0.22, -wide), (radius * 0.16, -wide * 1.6), (0, -wide * 1.7)], M.iron(), bones, 10, at, OUT)
    for i in range(spokes // 2):
        a = 2 * math.pi * i / spokes
        d = V((0, math.cos(a), math.sin(a))) * (radius - rim * 0.6)
        tube([V(at) - d, V(at) + d], 0.03, mat, bones, 6)


def disc_wheel(at, radius, bones, wide=0.05):
    """A wheel of solid planks."""
    lathe([(0, wide), (radius * 0.96, wide), (radius, wide * 0.7), (radius, -wide * 0.7), (radius * 0.96, -wide), (0, -wide)], M.wood("#8a6238"), bones, 18, at, OUT)
    lathe([(0, wide * 2), (radius * 0.2, wide * 1.8), (radius * 0.24, 0), (radius * 0.2, -wide * 1.8), (0, -wide * 2)], M.iron(), bones, 9, at, OUT)


def engine(name, cast, spots, poses, machine, seconds=1.6, hit=0.42, limit=7000, texture=768, die=None):
    """Saves a machine with its crew.

    spots: {tag: (where at work, where when pushing)}. poses: {tag: (idle pose, attack keys)}.
    machine(frame, clip, t) poses the machine itself.
    """
    calm = {k: P.wave(p, {"chest": (1.6, 0, 2), "head": (0, 0, 7), "hand_R": (0, 0, 0.01)}) for k, (p, _) in poses.items()}
    work = {k: P.keyed(keys, p) for k, (p, keys) in poses.items()}
    push = {k: P.march({**p, **PUSH}, swing=0, stride=0.3, lean=8) for k, (p, _) in poses.items()}
    fall = {k: P.fall(p) for k, (p, _) in poses.items()}

    def clip(kind):
        def at(t):
            f = E.Frame(cast)
            machine(f, kind, t)
            for i, (tag, (post, behind)) in enumerate(spots.items()):
                moves = {"idle": calm, "attack": work, "walk": push, "die": fall}[kind][tag]
                f.person(tag, moves((t + i * 0.5) % 1 if kind == "walk" else t), behind if kind == "walk" else post)
            return f.out

        return at

    save(
        f"units/{name}", cast.rig, {"idle": (2.8, clip("idle")), "walk": (1.0, clip("walk")), "attack": (seconds, clip("attack")), "die": (1.5, clip("die"))},
        texture=texture, limit=limit, info={"count": 1, "hit": hit},
    )


# ---- Siege engines ----


def roman_crew(helmet):
    def make():
        P.body(2 if helmet else 0, legs=M.linen("#8a7452"), boots=M.leather("#5a3a22"), sleeves=M.main_cloth(), girth=1.05, hair="#3a2618")
        P.tunic(M.main_cloth(), 0.6, 1.25, M.leather("#4b2f1c"), 1.02)
        E.collar(M.trim_cloth(), 0.19)
        if helmet:
            E.bowl(M.bronze(), 1.78)
            E.brim(M.bronze(), 1.8, 0.14, 0.2, 0.03)
            E.cheeks(M.bronze(), 1.62)
            ball(0.03, (0, 0, 1.96), M.trim_paint(), "head", 1)
            tube([R - UP * 0.16, R + UP * 0.38], 0.022, M.wood(), "tool.R", 7)
            tube([R + V((0, -0.13, 0.4)), R + V((0, 0.13, 0.4))], 0.085, M.wood("#a5804f"), "tool.R", 9)
        else:
            lathe([(0.15, 0), (0.158, 0.004), (0.156, 0.045), (0.146, 0.05)], M.trim_cloth(), "head", 16, (0, 0.008, 1.8))
            P.bracers(M.leather())

    return make


def catapult():
    cast = E.Cast()
    pivot = V((0, 0.35, 0.56))
    cast.add("frame", None, (0, 0, 0.4))
    cast.add("arm", "frame", pivot, pivot + UP * 1.6)
    cast.add("stone", "arm", pivot + UP * 1.62)
    cast.add("wheelF", "frame", (0, -0.85, 0.36), (0.4, -0.85, 0.36))
    cast.add("wheelB", "frame", (0, 0.85, 0.36), (0.4, 0.85, 0.36))
    wood, rope, iron = M.wood("#8a6238"), M.linen("#cdb585"), M.iron()
    for k in (-1, 1):
        box((0.15, 2.5, 0.24), (k * 0.46, 0, 0.56), wood, "frame", 0.025)
        # Painted boards along the sides, and iron straps.
        box((0.05, 1.5, 0.3), (k * 0.555, 0.0, 0.74), M.main_paint(), "frame", 0.015)
        for y in (-0.55, 0.55):
            box((0.07, 0.1, 0.32), (k * 0.558, y, 0.74), M.trim_paint(), "frame", 0.01)
        for y in (-1.15, 1.15):
            box((0.17, 0.08, 0.26), (k * 0.46, y, 0.56), iron, "frame", 0.01)
        # Uprights and their struts.
        box((0.14, 0.17, 1.15), (k * 0.46, -0.32, 1.15), wood, "frame", 0.02)
        tube([(k * 0.46, 0.55, 0.68), (k * 0.46, -0.24, 1.58)], 0.055, wood, "frame", 6)
        tube([(k * 0.46, -1.1, 0.68), (k * 0.46, -0.4, 1.35)], 0.05, wood, "frame", 6)
        # The twisted rope that drives the arm.
        lathe([(0.0, 0.03), (0.15, 0.02), (0.17, -0.02), (0.17, -0.07), (0, -0.07)], M.bronze(), "frame", 12, (k * 0.6, pivot.y, pivot.z), (k, 0, 0))
        for y, b in ((-0.85, "wheelF"), (0.85, "wheelB")):
            disc_wheel((k * 0.66, y, 0.36), 0.36, b)
    loft([((x, pivot.y, pivot.z), r, r, OUT) for x, r in ((-0.4, 0.12), (-0.2, 0.15), (0, 0.17), (0.2, 0.15), (0.4, 0.12))], rope, "frame", 10)
    for y in (-1.05, -0.32, 1.05):
        box((0.86, 0.14, 0.16), (0, y, 0.52), wood, "frame", 0.02)
    box((1.12, 0.18, 0.18), (0, -0.32, 1.72), wood, "frame", 0.02)
    # The padded bar that stops the arm.
    tube([(-0.36, -0.18, 1.7), (0.36, -0.18, 1.7)], 0.11, M.main_cloth(), "frame", 10)
    for x in (-0.24, 0.0, 0.24):
        lathe([(0.118, -0.025), (0.122, 0), (0.118, 0.025)], M.trim_cloth(), "frame", 10, (x, -0.18, 1.7), OUT)
    # Winch at the back.
    tube([(-0.6, 1.12, 0.78), (0.6, 1.12, 0.78)], 0.065, wood, "frame", 9)
    tube([(-0.16, 1.12, 0.78), (0.16, 1.12, 0.78)], 0.09, rope, "frame", 9)
    for k in (-1, 1):
        box((0.1, 0.16, 0.24), (k * 0.44, 1.12, 0.76), wood, "frame", 0.015)
        for a in (0, 90):
            box((0.035, 0.42, 0.035), (k * 0.62, 1.12, 0.78), wood, "frame", 0.006, (a + 20, 0, 0))
    # The throwing arm and its cup.
    tube([pivot, pivot + UP * 0.8, pivot + UP * 1.5], [0.075, 0.062, 0.05], M.wood("#a8743c"), "arm", 8)
    for z in (0.35, 0.7, 1.05):
        tube([pivot + UP * z, pivot + UP * (z + 0.07)], 0.078 - z * 0.012, rope, "arm", 8)
    lathe([(0.0, -0.09), (0.12, -0.07), (0.19, 0.03), (0.2, 0.09), (0.17, 0.08), (0.1, -0.02), (0, -0.04)], M.leather("#8a5a30"), "arm", 14, pivot + V((0, -0.03, 1.62)), (0, -1, 0))
    blob(0.15, pivot + V((0, -0.12, 1.62)), M.stone("#a39c90"), "stone", 2, 0.25, 1.6, 2)
    # Spare stones ready to throw.
    for i, (x, y, z) in enumerate(((-0.2, -0.75, 0.68), (0.08, -0.8, 0.68), (-0.05, -0.62, 0.7), (-0.06, -0.73, 0.88))):
        blob(0.135, (x, y, z), M.stone("#a39c90"), "frame", 2, 0.25, 1.6, i + 5)

    cast.person("a.", (3, 0, 0), roman_crew(True), FEW)
    cast.person("b.", (4.6, 0, 0), roman_crew(False), FEW)

    def machine(f, clip, t):
        go = smooth(t, (0.4, 0), (0.46, 0.06), (0.8, 0), (1, 0)) if clip == "attack" else 0
        k = smooth(t, (0, 0), (0.2, 0), (0.7, 1), (1, 1)) if clip == "die" else 0
        f.set("frame", (3 * k + 40 * go * smooth(t, (0.42, 1), (0.6, 0)), 11 * k, 0), (0.05 * k, go, -0.1 * k))
        spin = 360 * t / 8 * 3 if clip == "walk" else 0
        for w, lean in (("wheelF", 1), ("wheelB", -0.4)):
            f.set(w, (spin, 14 * k * lean, 0))
        arm = -74
        if clip == "attack":
            arm = -74 if t < 0.32 else smooth(t, (0.32, -74), (0.42, 4), (0.48, -14), (0.55, 0), (0.62, 0), (0.97, -74), (1, -74))
        elif clip == "die":
            arm = smooth(t, (0.2, -74), (0.32, 2), (0.42, -12), (0.55, 0), (1, 0))
        m = f.set("arm", (arm, 0, 0))
        gone = (clip == "attack" and 0.42 < t < 0.95) or (clip == "die" and t > 0.3)
        f.put("stone", E.UNSEEN if gone else m)

    ready = {**STAND, "hand_R": (-0.32, -0.26, -0.3), "tool_R": (-0.2, -0.5, 1), "chest": (3, 0, 0)}
    wait = {**STAND, "hand_R": (-0.26, -0.24, -0.4), "hand_L": (0.26, -0.24, -0.4)}
    engine(
        "catapult", cast,
        {"a.": (place(-1.05, 0.95, 35), place(-0.42, 1.95)), "b.": (place(1.2, 0.55, -55), place(0.42, 1.95))},
        {
            "a.": (ready, [
                (0, {}),
                (0.18, {"hand_R": (-0.3, 0.1, 0.24), "tool_R": (-0.1, 0.6, 0.8), "chest": (-8, 0, -20)}),
                (0.32, {"hand_R": (-0.05, -0.5, -0.3), "tool_R": (0.3, -1, -0.1), "chest": (22, 0, 18), "hips": (0, 0, -0.1)}),
                (0.5, {}),
                (0.75, {**ready, "head": (-14, 0, -30)}),
                (1, ready),
            ]),
            "b.": (wait, [
                (0, {}),
                (0.25, {"hand_R": (-0.17, -0.12, 0.3), "hand_L": (0.17, -0.12, 0.3), "elbow_R": (-1, -0.2, 0), "elbow_L": (1, -0.2, 0), "chest": (16, 0, 0), "head": (14, 0, 0), "hips": (0, 0.04, -0.16)}),
                (0.5, {}),
                (0.72, {"hand_R": (-0.3, -0.2, 0.42), "chest": (-4, 0, 0), "head": (-10, 0, 30), "hips": (0, 0, -0.03), "hand_L": (0.28, -0.2, -0.36)}),
                (1, wait),
            ]),
        },
        machine,
    )


def trebuchet():
    cast = E.Cast()
    axle, long_, short = V((0, 0, 2.3)), 2.25, 0.72
    tip, heel = axle + UP * long_, axle - UP * short
    cast.add("frame", None, (0, 0, 0.3))
    cast.add("arm", "frame", axle, tip)
    cast.add("weight", "arm", heel, heel - UP * 0.5)
    cast.add("sling", "arm", tip, tip + UP * 0.8)
    cast.add("stone", "sling", tip + UP * 0.9)
    cast.add("wheelF", "frame", (0, -1.05, 0.26), (0.4, -1.05, 0.26))
    cast.add("wheelB", "frame", (0, 1.05, 0.26), (0.4, 1.05, 0.26))
    wood, rope, iron = M.wood("#8a6238"), M.linen("#cdb585"), M.iron()
    for k in (-1, 1):
        x = k * 0.56
        box((0.16, 2.9, 0.18), (x, 0, 0.4), wood, "frame", 0.025)
        # The A-shaped sides that carry the axle.
        for y in (-0.95, 0.95):
            tube([(x, y, 0.45), (x * 0.86, y * 0.06, 2.38)], [0.085, 0.07], wood, "frame", 7)
            tube([(k * 1.0, y * 0.42, 0.4), (x * 0.93, y * 0.3, 1.45)], 0.05, wood, "frame", 6)
            disc_wheel((k * 0.72, y * 1.1, 0.26), 0.26, "wheelF" if y < 0 else "wheelB", 0.045)
        tube([(x, 0, 0.45), (x * 0.86, 0, 2.3)], 0.06, wood, "frame", 6)
        box((0.09, 1.12, 0.12), (x * 0.94, 0, 1.36), wood, "frame", 0.015)
        lathe([(0, 0.05), (0.1, 0.04), (0.13, 0), (0.13, -0.08), (0, -0.08)], iron, "frame", 10, (x * 1.0, 0, 2.3), (k, 0, 0))
        # Painted boards low on the sides.
        plate([(-0.72, 0), (0.72, 0), (0.44, 0.62), (-0.44, 0.62)], 0.045, M.main_paint(), "frame", (x * 1.06, 0, 0.5), (0, 1, 0), (-k * 0.05, 0, 1), 0.01)
        plate(E.star(0.2, 6, 0.55), 0.03, M.trim_paint(), "frame", (x * 1.06 + k * 0.03, 0, 0.8), (0, 1, 0), (-k * 0.05, 0, 1), 0)
    for y in (-1.35, -0.45, 0.45, 1.35):
        box((1.14, 0.15, 0.14), (0, y, 0.4), wood, "frame", 0.02)
    tube([(-0.62, 0, 2.3), (0.62, 0, 2.3)], 0.06, iron, "frame", 8)
    tube([(-0.62, 1.25, 0.72), (0.62, 1.25, 0.72)], 0.065, wood, "frame", 8)
    tube([(-0.2, 1.25, 0.72), (0.2, 1.25, 0.72)], 0.095, rope, "frame", 9)
    for k in (-1, 1):
        box((0.1, 0.16, 0.34), (k * 0.5, 1.25, 0.6), wood, "frame", 0.015)
        for a in (0, 90):
            box((0.035, 0.46, 0.035), (k * 0.66, 1.25, 0.72), wood, "frame", 0.006, (a + 25, 0, 0))
    # The beam.
    loft([(heel - UP * 0.08, 0.09, 0.1), (axle, 0.11, 0.13), (axle + UP * 1.2, 0.075, 0.085), (tip, 0.05, 0.055)], M.wood("#a8743c"), "arm", 8, power=4)
    for z in (-0.4, 0.35, 0.95, 1.55):
        c = axle + UP * z
        w = 0.12 - 0.025 * max(0, z)
        loft([(c, w, w * 1.15), (c + UP * 0.08, w, w * 1.15)], iron if z < 0 else rope, "arm", 8, power=4)
    # The heavy box that swings it, in the country's colours.
    box((0.62, 0.62, 0.6), heel - UP * 0.5, M.main_paint(), "weight", 0.03, taper=0.92)
    for z in (0.26, 0.76):
        box((0.68, 0.68, 0.09), heel - UP * z, M.trim_paint(), "weight", 0.015)
    blob((0.27, 0.27, 0.12), heel - UP * 0.2, M.stone("#9d9384"), "weight", 2, 0.4, 2.5, 3)
    for k in (-1, 1):
        plate([(-0.24, -0.24), (0.24, -0.24), (0.05, 0.06), (-0.05, 0.06)], 0.04, iron, "weight", heel + V((k * 0.2, 0, 0)), (0, 1, 0), bevel=0.006)
    # Sling and stone.
    for k in (-1, 1):
        tube([tip, tip + V((k * 0.09, 0, 0.72)), tip + V((k * 0.1, 0, 0.9))], 0.016, rope, "sling", 4)
    lathe([(0, 0.15), (0.1, 0.12), (0.15, 0.02), (0.13, 0.01), (0.08, 0.09), (0, 0.11)], M.leather("#8a5a30"), "sling", 10, tip + UP * 0.92)
    blob(0.145, tip + UP * 0.9, M.stone("#a39c90"), "stone", 2, 0.22, 1.6, 2)

    def crew(cap):
        def make():
            P.body(2 if cap else 0, legs=M.linen("#5d5345"), boots=M.leather("#4a3020"), sleeves=E.quilt() if cap else M.linen("#d8caa4"), girth=1.04, hair="#4a2f1b")
            P.tunic(M.main_cloth(), 0.64, 1.3, M.leather("#3f2616"), 1.03)
            # Shoulder cape and hood, as worn in the 13th century.
            loft([((0, 0, 1.36), 0.27, 0.185), ((0, 0, 1.46), 0.235, 0.16), ((0, 0, 1.53), 0.12, 0.12), ((0, 0, 1.575), 0.066, 0.07)], M.trim_cloth(), "chest", 14, caps=False)
            if cap:
                E.bowl(M.steel("#99a1a9"), 1.8, 0.152, 0.168, 1.97)
                E.brim(M.steel("#99a1a9"), 1.825, 0.13, 0.235, 0.05, 0.016)
            else:
                E.bowl(M.linen("#e8e0cc"), 1.76, 0.147, 0.163, 1.94)
            tube([R - UP * 0.25, R + UP * 0.5], 0.022, M.wood(), "tool.R", 6)
            tube([R + V((0, -0.14, 0.52)), R + V((0, 0.14, 0.52))], 0.08, M.wood("#a5804f"), "tool.R", 9)

        return make

    cast.person("a.", (3.2, 0, 0), crew(True), FEW)
    cast.person("b.", (4.8, 0, 0), crew(False), FEW)

    def machine(f, clip, t):
        k = smooth(t, (0, 0), (0.2, 0), (0.75, 1), (1, 1)) if clip == "die" else 0
        rock = 0.05 * math.sin((t - 0.42) * 30) * smooth(t, (0.4, 0), (0.44, 1), (0.7, 0), (1, 0)) if clip == "attack" else 0
        f.set("frame", (rock * 30, 16 * k, 0), (0.08 * k, rock, -0.12 * k))
        spin = 135 * t if clip == "walk" else 0
        f.set("wheelF", (spin, 16 * k, 0))
        f.set("wheelB", (spin, -8 * k, 0))
        low, arm, sling = -146, -146, -272
        if clip == "attack":
            arm = smooth(t, (0.2, low), (0.33, -75), (0.42, 14), (0.5, 34), (0.58, 18), (0.64, 22), (0.97, low), (1, low))
            sling = smooth(t, (0.2, -272), (0.3, -235), (0.42, 6), (0.5, 80), (0.6, 160), (0.68, 170), (0.97, 88), (1, 88))
        elif clip == "die":
            arm = smooth(t, (0.15, low), (0.4, -20), (0.55, 24), (0.75, 8), (1, 12))
            sling = smooth(t, (0.15, -272), (0.4, -90), (0.55, 60), (0.75, 170), (1, 176))
        f.set("arm", (arm, 0, 0))
        # The box hangs straight down however the beam stands, with a little swing.
        f.set("weight", (-arm + 9 * math.sin(arm * 0.03 + 4) * (clip == "attack"), 0, 0))
        m = f.set("sling", (sling - arm, 0, 0))
        gone = (clip == "attack" and 0.42 < t < 0.95) or (clip == "die" and t > 0.35)
        f.put("stone", E.UNSEEN if gone else m)

    ready = {**STAND, "hand_R": (-0.32, -0.26, -0.3), "tool_R": (-0.2, -0.5, 1), "chest": (3, 0, 0)}
    lean = {**STAND, "hand_R": (-0.32, -0.24, -0.36), "tool_R": (-0.1, 0.1, -1), "hand_L": (0.26, -0.24, -0.36)}
    engine(
        "trebuchet", cast,
        {"a.": (place(-1.35, 1.15, 40), place(-0.42, 2.0)), "b.": (place(1.4, 0.75, -50), place(0.42, 2.0))},
        {
            "a.": (ready, [
                (0, {}),
                (0.12, {"hand_R": (-0.3, 0.1, 0.24), "tool_R": (-0.1, 0.6, 0.8), "chest": (-8, 0, -20)}),
                (0.21, {"hand_R": (-0.05, -0.5, -0.3), "tool_R": (0.3, -1, -0.1), "chest": (22, 0, 18), "hips": (0, 0, -0.1)}),
                (0.36, {}),
                (0.55, {**ready, "head": (-20, 0, -30)}),
                (1, ready),
            ]),
            "b.": (lean, [
                (0, {}),
                (0.42, {"head": (-20, 0, 30), "chest": (-6, 0, 0)}),
                (0.62, {"hand_R": (-0.34, -0.1, 0.5), "tool_R": (-0.2, 0, 1), "hand_L": (0.34, -0.1, 0.45)}),
                (0.78, {}),
                (1, lean),
            ]),
        },
        machine, seconds=1.9, limit=7600,
    )


def cannon():
    cast = E.Cast()
    hub = V((0, -0.05, 0.56))
    trunnion = V((0, -0.12, 0.86))
    muzzle = trunnion + V((0, -1.3, 0))
    cast.add("gun", None, (0, 0, 0.5))
    cast.add("barrel", "gun", trunnion, muzzle)
    cast.add("wheels", "gun", hub, hub + V((0.4, 0, 0)))
    cast.add("flash", "barrel", muzzle, muzzle + V((0, -0.4, 0)))
    cast.add("smoke", None, (0, 0, 1.2))
    cast.add("stores", None, (1.1, -0.5, 0))
    bronze, wood, iron = M.bronze("#b07a34"), M.main_paint(), M.iron()
    f = (0, -1, 0)
    # A bronze barrel with raised rings, a dark mouth and carrying handles.
    lathe(
        [(0, -0.76), (0.05, -0.75), (0.06, -0.69), (0.035, -0.64), (0.1, -0.61), (0.205, -0.58), (0.215, -0.5), (0.19, -0.47), (0.185, -0.12), (0.205, -0.1), (0.205, -0.04), (0.17, -0.01),
         (0.155, 0.4), (0.172, 0.42), (0.172, 0.47), (0.145, 0.5), (0.12, 1.08), (0.15, 1.16), (0.17, 1.24), (0.155, 1.3), (0.085, 1.3), (0.08, 1.2)],
        bronze, "barrel", 18, trunnion, f,
    )
    lathe([(0, 0), (0.084, 0.0)], E.dark(), "barrel", 12, trunnion + V((0, -1.22, 0)), f)
    tube([trunnion - V((0.27, 0, 0)), trunnion + V((0.27, 0, 0))], 0.06, bronze, "barrel", 9)
    for k in (-1, 1):
        tube([trunnion + V((k * 0.06, 0.06, 0.17)), trunnion + V((k * 0.07, 0.0, 0.26)), trunnion + V((k * 0.07, -0.18, 0.26)), trunnion + V((k * 0.06, -0.24, 0.15))], 0.022, bronze, "barrel", 6)
        # The carriage: two long cheeks sloping to the ground.
        x = k * 0.24
        side = [(-0.42, 0.62), (-0.34, 0.94), (0.12, 0.96), (0.42, 0.78), (1.5, 0.2), (1.62, 0.06), (1.36, 0.04), (0.5, 0.42), (0.0, 0.46)]
        n = len(side)
        verts = [(x + s * 0.05, y, z) for s in (-1, 1) for y, z in side]
        # Split where the outline bends, so that no face folds over itself.
        strips = [(0, 1, 2, 8), (2, 3, 7, 8), (3, 4, 6, 7), (4, 5, 6)]
        faces = [tuple(i for i in q) for q in strips] + [tuple(i + n for i in reversed(q)) for q in strips]
        faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
        custom(verts, faces, wood, "gun", bevel=0.012)
        for y, z, tall in ((-0.2, 0.71, 0.5), (0.6, 0.56, 0.38), (1.1, 0.3, 0.3)):
            box((0.12, 0.07, tall), (x, y, z), M.trim_paint(), "gun", 0.008, (28 if y > 0 else 0, 0, 0))
        wheel(hub + V((k * 0.48, 0, 0)), 0.56, "wheels", M.wood("#7b5431"), 10, 0.05, 0.08, None)
        lathe([(0.565, -0.045), (0.578, -0.045), (0.578, 0.045), (0.565, 0.045)], iron, "wheels", 20, hub + V((k * 0.48, 0, 0)), OUT)
    for y, z in ((0.42, 0.58), (0.95, 0.35), (1.45, 0.14)):
        box((0.42, 0.13, 0.12), (0, y, z), wood, "gun", 0.015)
    tube([hub - V((0.6, 0, 0)), hub + V((0.6, 0, 0))], 0.055, iron, "gun", 8)
    E_FLASH = trunnion + V((0, -1.3, 0))
    lathe([(0, 0), (0.12, 0.1), (0.2, 0.28), (0.09, 0.5), (0, 0.85)], E.flame(), "flash", 8, E_FLASH, f)
    for i in range(6):
        a = math.pi * i / 3
        d = V((math.cos(a), -0.75, math.sin(a)))
        lathe([(0, 0), (0.06, 0.12), (0, 0.42)], E.flame(), "flash", 4, E_FLASH, d)
    for i, (x, y, z, r) in enumerate(((0, 0, 0, 0.26), (0.18, -0.22, 0.1, 0.2), (-0.17, -0.18, 0.06, 0.22), (0.02, -0.4, 0.03, 0.18))):
        blob(r, V((0, 0, 1.2)) + V((x, y, z)), E.smoke(), "smoke", 2, 0.35, 1.8, i + 4)
    # Balls and a powder keg at the ready.
    ball_ = M.iron("#4a4d52")
    for x, y, z in ((1.0, -0.62, 0.1), (1.2, -0.62, 0.1), (1.1, -0.45, 0.1), (1.1, -0.56, 0.26)):
        ball(0.1, (x, y, z), ball_, "stores", 1)
    lathe([(0, 0), (0.15, 0), (0.185, 0.18), (0.15, 0.36), (0, 0.36)], M.wood("#9a6a36"), "stores", 12, (-1.12, -0.45, 0))
    for z in (0.08, 0.26):
        lathe([(0.17, 0), (0.183, 0.0), (0.183, 0.035), (0.17, 0.035)], iron, "stores", 12, (-1.12, -0.45, z))

    def gunner(match):
        def make():
            P.body(2 if match else 0, legs=M.linen("#d8ceb6"), boots=M.leather("#3f2616"), sleeves=M.main_cloth() if match else M.linen("#e8e0cc"), girth=1.05, hair="#4a2c18")
            P.tunic(M.main_cloth(), 0.72, 1.35, None, 1.05)
            E.collar(M.linen("#f1ecdf"), 0.22, 1.45, 1.57)
            E.cuffs(M.leather("#3f2616"))
            loft([((0, 0, 1.03), 0.2, 0.158), ((0, 0, 1.12), 0.19, 0.148)], M.trim_cloth(), "hips", 14, power=2.4)
            felt = M.surface("black felt", "#4b3425", 0.95, scale=8, vary=0.25, bump=0.3, wear=0.5)
            loft([((0, 0.004, 1.82), 0.153, 0.168), ((0, 0.004, 1.93), 0.132, 0.145), ((0, 0.004, 1.965), 0.08, 0.09)], felt, "head", 12)
            E.brim(felt, 1.84, 0.13, 0.27, -0.03, 0.018)
            lathe([(0.153, 0), (0.166, 0), (0.158, 0.04), (0.146, 0.04)], M.trim_cloth(), "head", 14, (0, 0.006, 1.85))
            if match:
                E.plume([(0.14, 0.0, 1.89), (0.17, 0.12, 1.98), (0.13, 0.26, 1.97), (0.07, 0.34, 1.88)], M.trim_cloth(), thick=0.045)
                # A forked staff holding the burning match.
                tube([R - UP * 0.5, R + UP * 0.72], 0.018, M.wood("#a8743c"), "tool.R", 6)
                tube([R + V((0, 0, 0.7)), R + V((0, -0.06, 0.78)), R + V((0, -0.1, 0.92))], 0.016, iron, "tool.R", 5)
                ball((0.03, 0.03, 0.045), R + V((0, -0.1, 0.94)), M.surface("ember", "#ff8a2a", 0.9, pattern="plain", vary=0.1, wear=0), "tool.R", 1)
            else:
                tube([R - UP * 0.75, R + UP * 0.8], 0.02, M.wood("#a8743c"), "tool.R", 6)
                tube([R + UP * 0.72, R + UP * 0.95], 0.075, M.linen("#d9cfb8"), "tool.R", 9)

        return make

    cast.person("a.", (3.2, 0, 0), gunner(True), FEW)
    cast.person("b.", (4.8, 0, 0), gunner(False), FEW)

    def machine(fr, clip, t):
        kick = smooth(t, (0.42, 0), (0.48, 1), (0.6, 0.92), (0.95, 0), (1, 0)) if clip == "attack" else 0
        k = smooth(t, (0, 0), (0.2, 0), (0.7, 1), (1, 1)) if clip == "die" else 0
        jump = 5 * smooth(t, (0.42, 0), (0.45, 1), (0.54, 0), (1, 0)) if clip == "attack" else 0
        shake = 0.8 * math.sin(4 * math.pi * t) if clip == "walk" else 0
        fr.set("gun", (-jump + shake + (-7 if clip == "walk" else 0), 13 * k, 0), (0, 0.42 * kick, 0.02 * jump + (0.1 if clip == "walk" else 0) - 0.16 * k))
        fr.set("barrel", (-4 + 18 * k, 0, 0))
        fr.set("wheels", (-42 * kick + (108 * t if clip == "walk" else 0), 22 * k, 0))
        fr.put("stores", E.UNSEEN if clip == "walk" else Matrix())
        lit = clip == "attack" and 0.42 <= t <= 0.47
        fr.set("flash") if lit else fr.put("flash", E.UNSEEN)
        puff = clip == "attack" and 0.44 <= t <= 0.72
        u = (t - 0.44) / 0.28
        fr.put("smoke", Matrix.Translation((0.1 * u, -1.75 - 0.55 * u, -0.3 + 0.75 * u)) @ Matrix.Rotation(u, 4, "Y") if puff else E.UNSEEN)

    ready = {**STAND, "hand_R": (-0.34, -0.26, -0.24), "tool_R": (-0.1, -0.12, 1), "chest": (2, 0, 0)}
    ram = {**STAND, "hand_R": (-0.34, -0.28, -0.22), "tool_R": (-0.02, -0.02, 1), "hand_L": (0.26, -0.2, -0.4)}
    engine(
        "cannon", cast,
        {"a.": (place(-1.05, 0.95, 55), place(-0.42, 2.05)), "b.": (place(1.15, 0.25, -40), place(0.42, 2.05))},
        {
            "a.": (ready, [
                (0, {}),
                (0.3, {"hand_R": (-0.12, -0.52, 0.0), "tool_R": (0.0, -1, -0.12), "chest": (14, 0, 12), "head": (0, 0, 0), "hand_L": (0.2, -0.1, 0.3), "elbow_L": (1, -0.2, 0)}),
                (0.42, {"tool_R": (0.0, -1, -0.35)}),
                (0.52, {"chest": (-10, 0, 0), "head": (14, 0, 0), "hips": (0, 0.06, -0.08)}),
                (0.75, {}),
                (1, ready),
            ]),
            "b.": (ram, [
                (0, {}),
                (0.3, {"hand_L": (0.17, -0.1, 0.3), "elbow_L": (1, -0.2, 0), "chest": (14, 0, 0), "head": (14, 0, 0), "hips": (0, 0.05, -0.14)}),
                (0.55, {}),
                (0.8, {**ram}),
                (1, ram),
            ]),
        },
        machine, seconds=1.7,
    )


# ---- Settlers ----


def settler():
    cast = E.Cast()
    ox = V((0, -0.95, 0))
    H.bones(cast, tail=False, at=ox, poll=H.OX_POLL)
    with group() as g:
        H.ox()
        # Yoke and straps.
        tube([(-0.42, -0.72, 1.56), (-0.18, -0.72, 1.62), (0.18, -0.72, 1.62), (0.42, -0.72, 1.56)], 0.05, M.wood("#9a6a36"), "body", 8)
        loft([((0, -0.68, 1.16), 0.25, 0.42, (0, -1, 0.1)), ((0, -0.75, 1.17), 0.24, 0.4, (0, -1, 0.1))], M.leather("#3f2616"), "body", 14, caps=False)
        loft([((0, 0.0, 1.05), 0.375, 0.4, (0, -1, 0)), ((0, 0.34, 1.06), 0.365, 0.385, (0, -1, 0))], M.trim_cloth(), "body", 14, caps=False)
    moved(g.parts, ox)
    hub = V((0, 1.05, 0.52))
    cast.add("cart", None, hub, hub + V((0, -0.5, 0)))
    cast.add("wheels", "cart", hub, hub + V((0.4, 0, 0)))
    wood, cloth, trim = M.wood("#8a6238"), M.main_cloth(), M.trim_cloth()
    for k in (-1, 1):
        wheel(hub + V((k * 0.68, 0, 0)), 0.52, "wheels", M.wood("#7b5431"), 8, 0.045, 0.075)
        # Shafts reaching to the yoke, and planked sides.
        tube([(k * 0.44, 0.4, 0.74), (k * 0.45, -0.6, 0.95), (k * 0.42, -1.66, 1.52)], 0.038, wood, "cart", 7)
        for i in range(2):
            box((0.05, 1.72, 0.15), (k * 0.535, 1.1, 0.85 + 0.17 * i), M.wood("#9a6a36"), "cart", 0.012)
        for y in (0.32, 1.1, 1.88):
            box((0.05, 0.08, 0.44), (k * 0.565, y, 0.9), wood, "cart", 0.01)
        ball((0.09, 0.09, 0.13), (k * 0.66, 1.75, 0.92), M.linen("#b99a63"), "cart", 1)
    box((1.08, 1.74, 0.09), (0, 1.1, 0.72), wood, "cart", 0.015)
    tube([hub - V((0.64, 0, 0)), hub + V((0.64, 0, 0))], 0.045, wood, "cart", 7)
    # The cloth cover over its hoops.
    rows, steps = 9, 12
    verts, faces = [], []
    for j in range(rows):
        u = j / (rows - 1)
        y = 0.55 + 1.42 * u
        swell = 1.0 + 0.045 * math.cos(u * math.pi * 6) + 0.05 * abs(2 * u - 1)
        for i in range(steps + 1):
            a = math.pi * i / steps
            c, s = math.cos(a), math.sin(a)
            verts.append((0.57 * swell * math.copysign(abs(c) ** 0.75, c), y, 0.98 + 0.84 * swell * s ** 0.8))
    n = steps + 1
    for j in range(rows - 1):
        for i in range(steps):
            faces.append((j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i))
    o = custom(verts, faces, cloth, "cart", True)
    o.modifiers.new("thick", "SOLIDIFY").thickness = 0.03
    for y in (0.55, 1.97):
        hoop = []
        for i in range(13):
            a = math.pi * i / 12
            c, s = math.cos(a), math.sin(a)
            hoop.append((0.62 * math.copysign(abs(c) ** 0.75, c), y, 0.98 + 0.92 * s ** 0.8))
        tube(hoop, 0.05, trim, "cart", 7)
    # Household goods: a chest, sacks, a barrel and a rolled rug.
    box((0.5, 0.34, 0.3), (0.05, 1.95, 0.93), M.leather("#7a4a28"), "cart", 0.03)
    box((0.52, 0.06, 0.32), (0.05, 1.95, 0.93), M.iron(), "cart", 0.01)
    lathe([(0, 0), (0.13, 0), (0.165, 0.18), (0.13, 0.36), (0, 0.36)], M.wood("#9a6a36"), "cart", 11, (-0.36, 1.95, 0.77))
    tube([(-0.5, 2.06, 1.2), (0.45, 2.06, 1.2)], 0.09, trim, "cart", 9)
    box((0.8, 0.26, 0.08), (0, 0.42, 1.0), wood, "cart", 0.015)

    def walker():
        P.body(2, legs=M.linen("#7d6a4c"), boots=M.leather("#5a3a22"), sleeves=M.linen("#d8caa4"), hair="#4a2f1b")
        P.tunic(cloth, 0.62, 1.2, M.leather("#4b2f1c"))
        E.collar(trim, 0.18)
        lathe([(0, 0.18), (0.08, 0.17), (0.14, 0.11), (0.156, 0.03), (0.3, -0.03), (0.3, -0.045), (0.15, 0.01)], E.straw(), "head", 16, (0, 0.004, 1.8))
        # Pack with a rolled blanket, and a long staff.
        box((0.3, 0.18, 0.38), (0, 0.23, 1.25), M.leather("#8a5a30"), "chest", 0.05)
        tube([(-0.22, 0.24, 1.5), (0.22, 0.24, 1.5)], 0.075, trim, "chest", 9)
        for k in (-1, 1):
            tube([(k * 0.12, 0.16, 1.42), (k * 0.14, -0.02, 1.53), (k * 0.13, -0.155, 1.38), (k * 0.17, -0.08, 1.12)], 0.022, M.leather("#5a3018"), "chest", 5)
        tube([R - UP * 0.9, R + V((0.01, 0, 0.3)), R + UP * 0.72], [0.02, 0.024, 0.028], M.wood("#8a6238"), "tool.R", 7)

    def driver():
        with group() as g:
            P.body(0, legs=M.linen("#8a6a4a"), boots=M.leather("#5a3a22"), sleeves=M.linen("#e3d8bd"), hair="#2c1d14")
            P.tunic(M.linen("#a8794e"), 0.56, 1.3, trim)
        E.sit(g.parts)
        # A headscarf and shawl.
        loft([((0, 0.02, 1.36), 0.26, 0.19), ((0, 0.01, 1.47), 0.23, 0.165), ((0, 0, 1.55), 0.09, 0.1), ((0, 0, 1.58), 0.066, 0.07)], cloth, "chest", 13, caps=False)
        loft([((0, 0.05, 1.58), 0.12, 0.11), ((0, 0.035, 1.72), 0.148, 0.145), ((0, 0.01, 1.83), 0.145, 0.158), ((0, 0.005, 1.92), 0.08, 0.09), ((0, 0.005, 1.935), 0.01, 0.01)], cloth, "head", 12)

    cast.person("a.", (3, 0, 0), walker, FEW)
    cast.person("b.", (4.6, 0, 0), driver, (*FEW, "tool.R", "thigh.R", "shin.R", "thigh.L", "shin.L"))
    for k in (-1, 1):
        tube([(k * 0.1, -2.2, 1.16), (k * 0.2, -1.4, 1.62), (k * 0.1, 0.05, 1.42)], 0.011, M.leather("#3f2616"), ["head", "neck", "cart"], 4)

    ready = {**STAND, "hand_R": (-0.36, -0.3, -0.16), "tool_R": (0.02, -0.06, 1), "hand_L": (0.27, -0.14, -0.36), "head": (-2, 0, 12)}
    sitting = {"hand_R": (-0.14, -0.42, -0.24), "hand_L": (0.14, -0.42, -0.24), "chest": (5, 0, 0), "head": (-2, 0, 0)}
    calm = P.wave(ready, {"chest": (1.6, 0, 2), "head": (0, 0, 8)})
    stroll = P.march(ready, stride=0.3)
    ride = P.wave(sitting, {"chest": (2, 1.5, 2), "head": (0, 0, 8)})
    # Settlers do not fight. If attacked they shout and wave the staff.
    alarm = P.keyed([(0, {}), (0.3, {"hand_R": (-0.3, -0.1, 0.42), "tool_R": (0.3, -0.5, 0.8), "chest": (-6, 0, -14)}), (0.45, {"hand_R": (-0.2, -0.46, 0.2), "tool_R": (0.1, -1, 0.3), "chest": (12, 0, 10), "foot_L": (0.15, -0.3, 0)}), (1, ready)], ready)
    fright = P.keyed([(0, {}), (0.35, {"hand_R": (-0.2, -0.2, 0.34), "hand_L": (0.2, -0.2, 0.34), "chest": (-10, 0, 0), "elbow_R": (-1, 0, 0), "elbow_L": (1, 0, 0)}), (0.6, {}), (1, sitting)], sitting)
    falls = P.fall(ready)
    beside = place(-0.98, -1.2)
    bench = Matrix.Translation((0, 0.42, 0.2))

    def clip(kind):
        def at(t):
            f = E.Frame(cast)
            k = smooth(t, (0.05, 0), (0.65, 1), (1, 1)) if kind == "die" else 0
            if kind == "walk":
                H.run(f, t, kind="walk", reach=17, fold=40, bounce=0.012, neck=4)
            elif kind == "die":
                H.pose(
                    f, root=(0, -0.05 * k, -0.62 * k), neck=26 * k, head=-10 * k,
                    legs={"FR": (-66 * k, 150 * k), "FL": (-58 * k, 142 * k), "BR": (-78 * k, 92 * k), "BL": (-70 * k, 84 * k)},
                )
            else:
                H.stand(f, t)
                if kind == "attack":
                    toss = smooth(t, (0, 0), (0.3, -18), (0.55, 8), (1, 0))
                    f.set("neck", (5 + toss, 0, 0))
                    f.set("head", (toss, 0, 0))
            bump = math.sin(4 * math.pi * t) if kind == "walk" else 0
            cart = f.set("cart", (0.5 * bump - 5 * k, 0.8 * math.sin(2 * math.pi * t) * (kind == "walk") + 15 * k, 0), (0, 0, 0.008 * bump - 0.05 * k))
            f.set("wheels", (90 * t if kind == "walk" else 0, 0, 0))
            f.person("a.", {"idle": calm, "walk": stroll, "attack": alarm, "die": falls}[kind](t), beside)
            slump = P.solve({**sitting, "chest": (5 + 40 * k, 0, 14 * k), "head": (25 * k, 0, 0)}) if kind == "die" else {"attack": fright}.get(kind, ride)(t)
            f.person("b.", slump, cart @ bench)
            return f.out

        return at

    save(
        "units/settler", cast.rig, {"idle": (3.0, clip("idle")), "walk": (1.1, clip("walk")), "attack": (1.3, clip("attack")), "die": (1.5, clip("die"))},
        texture=768, limit=7600, info={"count": 1, "hit": 0.42},
    )


# ---- Land units at sea ----


def embarked():
    cast = E.Cast()
    cast.add("hull", None, (0, 0, 0))
    cast.add("sail", "hull", (0, -0.28, 2.75), (0, -0.28, 1.2))
    rows = (-0.75, 0.15, 1.05)
    for i, y in enumerate(rows):
        for s, k in (("R", -1), ("L", 1)):
            cast.add(f"oar{i}{s}", "hull", (k * 0.74, y, 0.52), (k * 1.3, y, 0.1))

    def beam(u):
        return 0.8 * (1 - abs(u) ** 2.6) + 0.02

    def keel(u):
        return -0.34 + 0.75 * abs(u) ** 5

    def rail(u):
        return 0.48 + 0.55 * abs(u) ** 3

    stations, half, reach = 21, 6, 2.5
    planks, inside = M.surface("hull", "#86582f", 0.7, pattern="planks", scale=3, vary=0.25, bump=0.35, wear=0.5), M.wood("#9a6a36")

    def shell(lo, hi, mat, out=0.0, thick=0.05):
        """The side of the boat between two shares of its height, on both sides at once."""
        verts, faces = [], []
        for j in range(stations):
            u = -1 + 2 * j / (stations - 1)
            for i in range(2 * half + 1):
                v = i / half - 1  # -1 is one rail, 0 the keel, 1 the other rail.
                h = lo + (hi - lo) * abs(v)
                x = math.copysign((beam(u) + out) * min(1, h ** 0.5 if h > 0 else 0), v)
                verts.append((x, u * reach, keel(u) + (rail(u) - keel(u)) * h ** 1.25))
        n = 2 * half + 1
        for j in range(stations - 1):
            for i in range(2 * half):
                if lo and i in (half - 1, half):
                    continue
                faces.append((j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i))
        o = custom(verts, faces, mat, "hull", True)
        o.modifiers.new("thick", "SOLIDIFY").thickness = thick
        return o

    shell(0, 1, planks)
    for k in (-1, 1):
        us = [-0.985 + 1.97 * j / 16 for j in range(17)]
        tube([(k * (beam(u) + 0.02), u * reach, rail(u)) for u in us], 0.05, M.trim_paint(), "hull", 7)
        # A painted strake below the rail.
        verts, faces = [], []
        for u in us:
            for h in (0.66, 0.93):
                verts.append((k * (beam(u) * h ** 0.5 + 0.035), u * reach, keel(u) + (rail(u) - keel(u)) * h ** 1.25))
        for j in range(16):
            faces.append((j * 2, j * 2 + 2, j * 2 + 3, j * 2 + 1))
        s = custom(verts, faces, M.main_paint(), "hull", True).modifiers.new("thick", "SOLIDIFY")
        s.thickness, s.offset = 0.03, 0
    # Deck, benches, and curved posts at both ends.
    deck = [-0.86 + 1.72 * j / 10 for j in range(11)]
    outline = [(beam(u) * 0.88, u * reach) for u in deck] + [(-beam(u) * 0.88, u * reach) for u in reversed(deck)]
    plate(outline, 0.05, inside, "hull", (0, 0, 0.16), (1, 0, 0), (0, 1, 0), 0)
    for y in rows:
        box((1.4, 0.2, 0.06), (0, y + 0.3, 0.4), inside, "hull", 0.012)
    for e in (-1, 1):
        tube([(0, e * 2.36, 0.1), (0, e * 2.5, 0.62), (0, e * 2.56, 1.12), (0, e * 2.44, 1.5), (0, e * 2.24, 1.6), (0, e * 2.14, 1.47)], [0.08, 0.085, 0.075, 0.062, 0.05, 0.03], planks, "hull", 8)
        ball(0.075, (0, e * 2.14, 1.45), M.gold(), "hull", 1)
        lathe([(0.082, -0.05), (0.09, 0), (0.082, 0.05)], M.trim_paint(), "hull", 9, (0, e * 2.55, 1.0), (0, -e * 0.1, 1))
    # Shields hung along the sides.
    for y in (-1.2, -0.3, 0.6, 1.5):
        u = y / reach
        for k in (-1, 1):
            c = V((k * (beam(u) + 0.085), y, rail(u) - 0.02))
            lathe([(0, 0.06), (0.12, 0.045), (0.21, 0.0), (0.21, -0.02), (0, 0.0)], M.main_paint() if int((y + 2) / 0.9) % 2 else M.trim_paint(), "hull", 14, c, (k, 0, 0.12))
            ball(0.05, c + V((k * 0.05, 0, 0)), M.bronze(), "hull", 1)
    # Mast, yard, stays and sail.
    wood = M.wood("#a8743c")
    tube([(0, -0.18, 0.1), (0, -0.18, 1.6), (0, -0.18, 3.05)], [0.075, 0.065, 0.045], wood, "hull", 9)
    ball(0.07, (0, -0.18, 3.08), M.gold(), "hull", 1)
    plate([(0, 0), (0.55, -0.1), (0, -0.2)], 0.014, M.trim_cloth(), "hull", (0, -0.14, 3.04), (0, 1, 0), bevel=0)
    tube([(-1.12, -0.28, 2.72), (0, -0.28, 2.78), (1.12, -0.28, 2.72)], [0.035, 0.05, 0.035], wood, "sail", 7)
    cord = M.linen("#d8c79c")
    for a, b in (((0, -0.18, 2.95), (0, -2.38, 0.95)), ((0, -0.18, 2.95), (0, 2.36, 0.95)), ((0, -0.18, 2.9), (0.72, 0.35, 0.5)), ((0, -0.18, 2.9), (-0.72, 0.35, 0.5))):
        tube([a, b], 0.012, cord, "hull", 4)

    def canvas(x0, x1, mat, out=0.0, thick=0.02, nx=8, nz=6):
        verts, faces = [], []
        for j in range(nz + 1):
            v = j / nz
            for i in range(nx + 1):
                x = x0 + (x1 - x0) * i / nx
                w = x * (1 - 0.1 * v)
                swell = 0.42 * math.sin(math.pi * min(1, v * 0.95 + 0.03)) * math.cos(x * 1.25) ** 0.8
                verts.append((w, -0.3 - swell - out, 2.7 - 1.5 * v + 0.06 * math.cos(x * 2.4) * v))
        n = nx + 1
        for j in range(nz):
            for i in range(nx):
                faces.append((j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i))
        o = custom(verts, faces, mat, "sail", True)
        s = o.modifiers.new("thick", "SOLIDIFY")
        s.thickness, s.offset = thick, 0

    canvas(-1.05, 1.05, M.main_cloth())
    for x in (-0.7, 0.0, 0.7):
        canvas(x - 0.12, x + 0.12, M.trim_cloth(), 0.004, 0.035, 2)
    # Stores on deck.
    box((0.42, 0.4, 0.34), (0.22, 0.85, 0.36), M.wood("#8a6238"), "hull", 0.02)
    box((0.3, 0.3, 0.26), (-0.28, 1.0, 0.32), M.wood("#a5804f"), "hull", 0.02)
    for x, y in ((-0.25, 0.5), (0.3, -1.0)):
        lathe([(0, 0), (0.13, 0), (0.165, 0.18), (0.13, 0.36), (0, 0.36)], M.wood("#9a6a36"), "hull", 10, (x, y, 0.19))
    blob((0.2, 0.17, 0.15), (-0.1, 0.65, 0.33), M.linen("#b99a63"), "hull", 2, 0.2, 1.5, 1)
    for i, y in enumerate(rows):
        for s, k in (("R", -1), ("L", 1)):
            b = f"oar{i}{s}"
            tube([(k * 0.36, y, 0.8), (k * 0.74, y, 0.52), (k * 1.42, y, 0.02)], 0.024, wood, b, 6)
            d = V((k * 0.68, 0, -0.5)).normalized()
            plate([(-0.03, 0), (0.03, 0), (0.075, 0.12), (0.075, 0.36), (-0.075, 0.36), (-0.075, 0.12)], 0.022, M.trim_paint(), b, (k * 1.36, y, 0.065), (0, 1, 0), d, 0.005)

    def lookout():
        P.body(0, legs=M.linen("#8a7452"), boots=M.leather("#5a3a22"), sleeves=M.main_cloth(), girth=1.05, hair="#3a2618")
        P.tunic(M.main_cloth(), 0.62, 1.25, M.leather("#4b2f1c"))
        E.collar(M.trim_cloth(), 0.18)
        E.bowl(M.iron("#8d949b"), 1.79)
        E.brim(M.iron("#8d949b"), 1.81, 0.14, 0.18, 0.02)
        E.spear(-0.75, 0.85, 0.24)

    def helmsman():
        P.body(2, legs=M.linen("#7d6a4c"), boots=M.leather("#5a3a22"), sleeves=M.linen("#e3d8bd"), hair="#4a2f1b")
        P.tunic(M.linen("#d8caa4"), 0.62, 1.2, M.leather("#4b2f1c"))
        E.collar(M.main_cloth(), 0.2, 1.42)
        E.bowl(M.main_cloth(), 1.79, 0.15, 0.166, 1.95)
        # The steering oar moves with the hand that holds it.
        tube([R + V((0.05, -0.05, 0.25)), R, R + V((-0.2, 0.42, -1.0))], 0.024, wood, "tool.R", 6)
        plate([(-0.08, 0), (0.08, 0), (0.1, 0.4), (-0.1, 0.4)], 0.025, M.trim_paint(), "tool.R", R + V((-0.18, 0.38, -0.9)), (0, 1, 0.4), V((-0.2, 0.42, -1.0)), 0.005)

    still = ("root", "thigh.R", "shin.R", "thigh.L", "shin.L", "tool.L")
    cast.person("a.", (3.4, 0, 0), lookout, still)
    cast.person("b.", (5.0, 0, 0), helmsman, still)
    look = {"hand_R": (-0.34, -0.28, -0.18), "tool_R": (-0.02, -0.06, 1), "hand_L": (0.26, -0.16, -0.38), "head": (-2, 0, 0)}
    steer = {"hand_R": (-0.38, -0.3, -0.26), "tool_R": (0, 0, 1), "hand_L": (0.2, -0.36, -0.3), "chest": (6, 0, -8)}
    lookout_ = P.wave(look, {"chest": (1.5, 0, 2), "head": (0, 0, 14)})
    helm = P.wave(steer, {"chest": (3, 0, 3), "hand_R": (0.04, 0, 0)})
    point = P.keyed([(0, {}), (0.35, {"hand_R": (-0.2, -0.5, 0.12), "tool_R": (0, -1, 0.15), "chest": (12, 0, 10)}), (0.6, {}), (1, look)], look)

    def clip(kind):
        def at(t):
            f = E.Frame(cast)
            a = 2 * math.pi * t
            k = smooth(t, (0, 0), (0.95, 1), (1, 1)) if kind == "die" else 0
            strong = kind in ("walk", "attack")
            hull = f.set(
                "hull", ((1.8 if strong else 1.0) * math.sin(a) - 24 * k, 1.8 * math.sin(a + 1) * (1 - k) + 52 * k, 0),
                (0, 0, 0.03 * math.sin(a + 2) * (1 - k) - 2.3 * k * k),
            )
            f.set("sail", ((3 if strong else 5) * math.sin(a + 0.5) - (5 if strong else 0), 0, 0))
            for i in range(3):
                for s, side in (("R", -1), ("L", 1)):
                    if strong:
                        b = a - i * 0.18
                        sweep, dip = 24 * math.cos(b), 9 * math.sin(b)
                    else:
                        sweep, dip = 14 + 2 * math.sin(a + i), 7
                    f.set(f"oar{i}{s}", (0, -side * dip, side * sweep))
            f.person("a.", (point if kind == "attack" else lookout_)(t), hull @ place(0, -1.62, 0, 0.19))
            f.person("b.", helm(t), hull @ place(0, 1.78, 0, 0.19))
            return f.out

        return at

    save(
        "units/embarked", cast.rig, {"idle": (3.0, clip("idle")), "walk": (1.5, clip("walk")), "attack": (1.2, clip("attack")), "die": (1.5, clip("die"))},
        texture=768, limit=8000, info={"count": 1, "hit": 0.42},
    )


VIEWS = {"trebuchet": ((0, 0, 1.6), 3.4), "embarked": ((0, 0, 1.0), 3.3), "settler": ((0, 0, 0.9), 2.7)}


def show(key):
    centre, reach = VIEWS.get(key.split("/")[1], ((0, 0.2, 0.9), 2.4))
    E.shown(centre, reach)(key)


ALL = {f"units/{f.__name__}": f for f in (catapult, trebuchet, cannon, settler, embarked)}
