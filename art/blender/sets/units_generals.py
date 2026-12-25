"""Generals, who lead an army: on horseback until the World Wars, and in an open car after that.

- Commander: https://en.wikipedia.org/wiki/Muscle_cuirass and https://en.wikipedia.org/wiki/Vexillum
- Officer: https://en.wikipedia.org/wiki/Bicorne and https://en.wikipedia.org/wiki/Epaulette
- Car: https://en.wikipedia.org/wiki/Staff_car and https://en.wikipedia.org/wiki/Willys_MB
"""
import math

import dress_common as D
import early_common as E
import horse as H
import materials as M
import people as P
import units_later as S
import vehicles as T
from early_common import smooth
from kit import V, ball, box, group, lathe, loft, plate, save, tube
from later_common import coat
from mathutils import Matrix
from units_early_mounted import REINS, blanket, ridden
from units_guns import tyre_wheel
from units_later_mounted import sabre

show = E.shown((0, 0, 1.6), 2.5)


def standard(at, low, high, bones, drop=0.95, wide=1.0):
    """A tall banner on a pole, flying backwards, so that a general can be found among an army."""
    x, y = at
    tube([(x, y, low), (x, y, high)], [0.034, 0.026], M.wood("#5f3d22"), bones, 7)
    lathe([(0, 0), (0.05, 0.02), (0.035, 0.07), (0.06, 0.12), (0, 0.27)], M.gold(), bones, 8, (x, y, high - 0.02))
    top = high - 0.08
    # Three stretches that swing a little, as cloth in the wind.
    for i, (a, b) in enumerate(((0, 0.4), (0.4, 0.75), (0.75, 1.0))):
        lean = (0.12, -0.1, 0.14)[i]
        start = V((x + (0, 0.048, 0.013)[i] * wide, y + 0.02 + a * wide, top))
        length = (b - a) * wide
        rest = [(0, 0), (length, 0), (length, -drop), (0, -drop)]
        way = V((lean, 1, 0))
        plate(rest, 0.03, M.main_cloth(), bones, start, way, bevel=0)
        for z in (-0.05, -drop + 0.05):
            plate([(0, z + 0.05), (length, z + 0.05), (length, z - 0.05), (0, z - 0.05)], 0.045, M.trim_cloth(), bones, start, way, bevel=0)
    plate(E.star(0.24, 8, 0.5), 0.14, M.gold(), bones, (x + 0.052, y + 0.02 + wide * 0.5, top - drop / 2), (-0.05, 1, 0), bevel=0)


GESTURE = {**REINS, "hand_R": (-0.38, -0.2, -0.2), "tool_R": (0.1, -0.45, 1), "chest": (0, 0, -5), "head": (-2, 0, 6)}


def commanding(name, mount, rider):
    """The sword goes up and then points the way for everyone else."""
    ridden(
        name, mount, rider, GESTURE,
        [
            (0, {}),
            (0.24, {"hand_R": (-0.3, 0.02, 0.46), "tool_R": (-0.05, 0.12, 1), "elbow_R": (-1, 0.4, 0.2), "chest": (-6, 0, -20), "head": (-4, 0, 18)}),
            (0.42, {"hand_R": (-0.24, -0.5, 0.18), "tool_R": (-0.05, -1, 0.12), "chest": (12, 0, 10), "head": (-8, 0, -6)}),
            (0.72, {"hand_R": (-0.24, -0.5, 0.18), "tool_R": (-0.05, -1, 0.12), "chest": (10, 0, 8), "head": (-8, 0, -6)}),
            (1, {**GESTURE, "elbow_R": P.REST["elbow_R"]}),
        ],
        1, 2.0,
    )


def general():
    """A commander of the Ancient, Classical and Medieval Eras."""
    gold, bronze = M.gold(), M.bronze("#c9964a")

    def mount():
        H.body(colour="#e4dccb", mane="#b9ab94", socks="#f1ebdd")
        H.bridle(mat=M.leather("#7a2f22"))
        blanket(M.main_cloth(), -0.42, 0.6, 86, 0.035, rows=7)
        for y in (-0.42, 0.6):
            blanket(M.trim_cloth(), y - 0.04, y + 0.04, 87, 0.047, rows=2)
        blanket(M.leather("#7a2f22"), -0.2, 0.24, 50, 0.06, thick=0.035)
        loft([((0, -0.62, 1.1), 0.24, 0.335, (0, -1, 0.25)), ((0, -0.69, 1.12), 0.218, 0.305, (0, -1, 0.25))], M.leather("#7a2f22"), "body", 14, caps=False)
        for k in (-1, 0, 1):
            ball((0.045, 0.03, 0.045), (k * 0.15, -0.84 + abs(k) * 0.07, 1.14), gold, "body", 1)
        box((0.12, 0.12, 0.2), (0.2, 0.46, 1.42), M.leather("#4b2f1c"), "body", 0.02)
        standard((0.2, 0.46), 1.35, 3.0, "body", 0.8)

    def rider():
        P.body(0, legs=M.linen("#d8ccb0"), boots=M.leather("#7a2f22"), sleeves=M.main_cloth(), hair="#3a2618")
        E.tunic(M.main_cloth(), 0.68, 1.3)
        P.cuirass(gold, girth=1.2)
        loft([((0, 0, 1.07), 0.217, 0.167), ((0, 0, 1.14), 0.215, 0.165)], M.trim_cloth(), "hips", 16, power=2.4)
        P.shoulders(gold, 1.05)
        E.collar(M.trim_cloth(), 0.17, 1.47, 1.57)
        P.bracers(gold)
        # An open helmet with a crest from ear to ear and back again, seen from far away.
        E.bowl(bronze, 1.79, 0.155, 0.17, 1.98)
        E.cheeks(bronze)
        E.brim(bronze, 1.83, 0.13, 0.2, 0.03, 0.016)
        E.crest(M.trim_cloth(), 1.96, 0.19, 0.075, 0.25, 0.18, 1.8)
        D.cloak(M.main_cloth(), 0.62)
        E.sword(0.72, 0.045, hilt=gold)

    commanding("general", mount, rider)


def officer():
    """A commander of the Renaissance and Industrial Eras."""
    black, gold = M.leather("#26201d"), M.gold()

    def mount():
        H.body(colour="#dcd6cb", mane="#8f8a82", blaze=False)
        H.bridle(mat=black)
        blanket(M.main_cloth(), -0.36, 0.7, 82, 0.035, rows=7)
        for y in (-0.36, 0.7):
            blanket(M.trim_cloth(), y - 0.05, y + 0.05, 83, 0.047, rows=2)
        blanket(M.leather("#6d4024"), -0.24, 0.26, 52, 0.06, thick=0.035)
        loft([((0, -0.64, 1.1), 0.235, 0.33, (0, -1, 0.25)), ((0, -0.69, 1.12), 0.215, 0.3, (0, -1, 0.25))], black, "body", 14, caps=False)
        for k in (-1, 1):
            # Pistol holsters at the front of the saddle.
            tube([(k * 0.24, -0.3, 1.5), (k * 0.36, -0.42, 1.2)], [0.075, 0.05], black, "body", 8)
        box((0.12, 0.12, 0.2), (0.2, 0.5, 1.42), black, "body", 0.02)
        standard((0.2, 0.5), 1.35, 3.0, "body", 0.8)

    def rider():
        P.body(0, legs=M.linen("#ebe4d2"), boots=black, sleeves=M.main_cloth(), hair="#8d8579")
        coat(M.main_cloth(), 0.72, 1.35, black, 1.05, M.trim_cloth())
        # White waistcoat, sash across the chest, a star and heavy gold shoulders.
        loft([((0, -0.045, 1.12), 0.12, 0.125), ((0, -0.045, 1.42), 0.115, 0.115)], M.linen("#f0ead8"), "chest", 12, power=2.4)
        tube([(-0.15, -0.12, 1.49), (0.0, -0.18, 1.3), (0.16, -0.12, 1.1)], 0.034, M.trim_cloth(), "chest", 6)
        plate(E.star(0.055, 8, 0.5), 0.03, gold, "chest", (0.1, -0.165, 1.38), bevel=0)
        for i in range(4):
            ball(0.014, (-0.075, -0.17, 1.14 + i * 0.07), gold, "chest", 1)
        for k in (-1, 1):
            lathe([(0, 0.035), (0.085, 0.03), (0.105, 0), (0.1, -0.055), (0.09, -0.05), (0, 0)], gold, "chest", 12, (k * 0.225, 0, 1.52), (k * 0.35, 0, 1))
        for s in "RL":
            a, b = V(P.RIG[f"fore.{s}"][1]), V(P.RIG[f"fore.{s}"][2])
            tube([a.lerp(b, 0.62), a.lerp(b, 0.88)], [0.064, 0.06], M.trim_cloth(), f"fore.{s}", 8)
        # A hat with two corners, worn sideways, edged in gold.
        hat = [(-0.3, 0.0), (-0.24, 0.08), (-0.12, 0.17), (0, 0.2), (0.12, 0.17), (0.24, 0.08), (0.3, 0.0), (0.15, -0.035), (-0.15, -0.035)]
        for y, mat, grow in ((-0.07, black, 1), (0.1, black, 1), (-0.055, gold, 1.06)):
            for i in range(3):
                left, right = hat[i], hat[6 - i]
                lower = [hat[8], hat[8], hat[8]][i], [hat[7], hat[7], hat[7]][i]
                plate([(hat[i][0] * grow, hat[i][1] * grow), (hat[i + 1][0] * grow, hat[i + 1][1] * grow), (hat[5 - i][0] * grow, hat[5 - i][1] * grow), (hat[6 - i][0] * grow, hat[6 - i][1] * grow)], 0.05 if mat is black else 0.02, mat, "head", (0, y, 1.84), bevel=0)
        E.bowl(black, 1.79, 0.15, 0.166, 1.97)
        ball((0.035, 0.02, 0.035), (0.08, -0.105, 1.92), M.trim_cloth(), "head", 1)
        E.plume([(0.0, 0.02, 2.0), (0.0, 0.0, 2.12), (0.0, 0.05, 2.18), (0.0, 0.12, 2.12)], M.trim_cloth(), thick=0.05)
        tube([(0.21, 0.0, 1.06), (0.27, 0.16, 0.8), (0.29, 0.36, 0.62)], [0.03, 0.028, 0.02], M.steel(), "hips", 6)
        sabre()

    commanding("general-officer", mount, rider)


# ---- The car ----

AXLES = (-1.02, 1.02)
TYRE = 0.38
SEATS = {"a.": (-0.36, 0.72, 0.28), "b.": (0.36, -0.02, 0.2)}  # The general sits high in the back, for the view.
LEGS = ("root", "thigh.R", "shin.R", "thigh.L", "shin.L", "tool.R", "tool.L")


def car():
    """A commander from the Modern Era on, in an open car with a driver and an aerial."""
    olive, black = T.paint("#6f7350"), M.leather("#2a2624")
    main, trim, steel = M.main_paint(), M.trim_paint(), T.dark()
    cast = E.Cast()
    cast.add("car", None, (0, 0, 0.4))
    for n, y in zip(("front", "rear"), AXLES):
        cast.add(n, None, (0, y, TYRE), (0.4, y, TYRE))
        for k in (-1, 1):
            tyre_wheel((k * 0.72, y, TYRE), TYRE, n, 0.22, olive)
        T.cylinder((-0.7, y, TYRE), (0.7, y, TYRE), 0.05, steel, n, 8)
    # Floor, bonnet, body sides with a low doorway, back panel.
    box((1.2, 3.1, 0.14), (0, 0.05, 0.56), olive, "car", 0.02)
    T.side_cut([(-1.62, 0.6), (-1.62, 1.06), (-0.62, 1.14), (-0.62, 0.6)], 0.98, main, "car", 0.05)
    box((1.0, 0.06, 0.42), (0, -1.63, 0.84), olive, "car", 0.02)
    for i in range(7):
        box((0.045, 0.03, 0.32), (-0.27 + i * 0.09, -1.665, 0.85), T.hole(), "car", 0)
    for k in (-1, 1):
        lathe([(0, 0.03), (0.085, 0.02), (0.1, 0), (0.1, -0.06), (0, -0.07)], M.linen("#f3ecd0"), "car", 14, (k * 0.4, -1.67, 0.92), (0, -1, 0))
        # Mudguards.
        T.side_cut([(-1.62, 0.78), (-1.5, 0.9), (-0.72, 0.9), (-0.5, 0.62), (-0.56, 0.58), (-0.76, 0.83), (-1.46, 0.83), (-1.56, 0.74)], 0.34, olive, "car", 0.01, k * 0.7)
        T.side_cut([(0.5, 0.62), (0.68, 0.9), (1.42, 0.9), (1.6, 0.7), (1.6, 0.98), (1.52, 1.1), (0.36, 1.1), (0.3, 0.8), (-0.4, 0.8), (-0.62, 1.1), (-0.62, 0.6)], 0.07, main, "car", 0.01, k * 0.6)
        T.side_cut([(0.62, 0.9), (1.5, 0.9), (1.5, 0.96), (0.62, 0.96)], 0.3, olive, "car", 0.01, k * 0.72)
        plate(E.star(0.15, 5, 0.42), 0.02, trim, "car", (k * 0.645, 1.02, 1.0), (0, k, 0), bevel=0)
    box((1.2, 0.07, 0.5), (0, 1.58, 0.86), main, "car", 0.02)
    # Trim round the bonnet, so the second colour is seen from above.
    box((0.16, 0.94, 0.03), (0, -1.12, 1.112), trim, "car", 0, (4.6, 0, 0))
    # Windscreen frame and dark glass.
    box((1.12, 0.03, 0.4), (0, -0.52, 1.36), T.glass(), "car", 0.005, (-14, 0, 0))
    for a, b in (((-0.58, -0.57, 1.12), (-0.58, -0.45, 1.58)), ((0.58, -0.57, 1.12), (0.58, -0.45, 1.58)), ((-0.58, -0.45, 1.58), (0.58, -0.45, 1.58))):
        T.cylinder(a, b, 0.03, olive, "car", 6)
    # Seats, steering wheel, spare wheel and jerrycan.
    for x, y, z in ((0.36, 0.1, 0.78), (-0.36, 0.1, 0.78), (0, 0.86, 0.84)):
        wide = 1.06 if x == 0 else 0.46
        box((wide, 0.46, 0.14), (x, y, z), black, "car", 0.04)
        box((wide, 0.12, 0.5), (x, y + 0.26, z + 0.26), black, "car", 0.04, (-8, 0, 0))
    tube([(0.36, -0.55, 1.0), (0.36, -0.3, 1.18)], 0.018, steel, "car", 5)
    lathe([(0.15, -0.015), (0.18, -0.015), (0.18, 0.015), (0.15, 0.015), (0.15, -0.015)], steel, "car", 14, (0.36, -0.3, 1.18), (0, 0.8, 0.6))
    tyre_wheel((0.0, 0, 0), 0.34, "car", 0.18, olive)
    import bpy

    spare = [o for o in bpy.data.objects if o.type == "MESH"][-12:]
    for o in spare:
        o.data.transform(Matrix.Translation((-0.22, 1.72, 0.95)) @ Matrix.Rotation(math.radians(90), 4, "Z"))
    box((0.3, 0.16, 0.42), (0.36, 1.69, 0.86), olive, "car", 0.03)
    tube([(0.56, 1.5, 1.05), (0.58, 1.54, 2.0), (0.6, 1.66, 2.75)], [0.016, 0.012, 0.006], steel, "car", 4)
    standard((-0.54, 1.5), 1.0, 3.0, "car", 0.75, 0.95)
    # Small pennants on the front mudguards.
    for k in (-1, 1):
        tube([(k * 0.7, -1.4, 0.88), (k * 0.7, -1.4, 1.42)], 0.012, steel, "car", 4)
        plate([(0, 0), (0.3, -0.08), (0, -0.18)], 0.016, trim, "car", (k * 0.7, -1.4, 1.42), (0, 1, 0), bevel=0)

    def dressed(cap):
        khaki = S.wool()

        def make():
            with group() as g:
                P.body(0 if cap else 1, legs=M.linen("#6f6a4c"), boots=black, sleeves=khaki, hair="#4a3626")
                E.tunic(khaki, 0.8, 1.15, black, 1.05, M.trim_cloth())
                if not cap:
                    S.steel_helmet(M.main_paint())
                else:
                    # A peaked cap with a wide top, medal ribbons and red tabs.
                    loft([((0, 0.005, 1.79), 0.152, 0.17), ((0, 0.005, 1.845), 0.152, 0.17)], M.trim_cloth(), "head", 16)
                    loft([((0, 0.0, 1.845), 0.155, 0.172), ((0, -0.01, 1.9), 0.205, 0.22), ((0, -0.01, 1.925), 0.2, 0.215), ((0, 0.0, 1.94), 0.12, 0.13)], M.main_cloth(), "head", 16)
                    plate([(-0.13, 0), (-0.09, 0.08), (0, 0.11), (0.09, 0.08), (0.13, 0)], 0.02, black, "head", (0, -0.13, 1.8), (1, 0, 0), (0, -1, -0.4))
                    ball((0.03, 0.02, 0.035), (0, -0.19, 1.875), M.gold(), "head", 1)
                    for i, c in enumerate(("#a33a30", "#d9b84a", "#3f6a94")):
                        box((0.04, 0.02, 0.05), (0.06 + i * 0.042, -0.165, 1.38), M.linen(c), "chest", 0)
                    tube([(-0.13, -0.13, 1.47), (0, -0.175, 1.28), (0.15, -0.13, 1.1)], 0.018, black, "chest", 5)
                    for k in (-1, 1):
                        box((0.13, 0.11, 0.03), (k * 0.2, 0, 1.525), M.gold(), "chest", 0.01, (0, k * 18, 0))
            E.sit(g.parts)

        return make

    cast.person("a.", (3, 0, 0), dressed(True), LEGS)
    cast.person("b.", (4.5, 0, 0), dressed(False), LEGS)
    # Arms are given from the shoulders. The general rests a hand on the seat in front and points with the other.
    rest = {"hand_R": (-0.3, -0.34, -0.36), "hand_L": (0.22, -0.4, -0.3), "chest": (2, 0, 0), "head": (0, 0, 0)}
    steer = {"hand_R": (-0.14, -0.42, -0.2), "hand_L": (0.14, -0.42, -0.2), "chest": (4, 0, 0), "head": (0, 0, 0)}
    calm = {"a.": P.wave(rest, {"chest": (1.2, 0, 2), "head": (0, 0, 16)}), "b.": P.wave(steer, {"chest": (1, 0, 0), "head": (0, 0, 5)})}
    going = {"a.": P.wave(rest, {"chest": (2, 0, 1), "head": (2, 0, 6)}), "b.": P.wave(steer, {"chest": (2, 0, 1), "hand_R": (0, 0, 0.03), "hand_L": (0, 0, -0.03)})}
    order = E.strike(
        [
            (0, {}),
            (0.22, {"hand_R": (-0.28, -0.08, 0.4), "elbow_R": (-1, 0.4, 0.2), "chest": (-4, 0, -14), "head": (-4, 0, 8)}),
            (0.42, {"hand_R": (-0.16, -0.56, 0.12), "chest": (8, 0, 14), "head": (-6, 0, -4)}),
            (0.74, {"hand_R": (-0.16, -0.56, 0.12), "chest": (7, 0, 12), "head": (-6, 0, -4)}),
            (1, rest),
        ],
        rest,
    )
    slump = {
        "a.": P.keyed([(0, {}), (0.5, {"chest": (34, 0, 14), "head": (26, 0, 14), "hand_R": (-0.3, -0.3, -0.42)}), (1, {})], rest),
        "b.": P.keyed([(0, {}), (0.4, {"chest": (38, 0, -8), "head": (30, 0, -10)}), (1, {})], steer),
    }

    def crew(f, poses, t, moved):
        for tag, at in SEATS.items():
            f.person(tag, poses[tag](t), moved @ Matrix.Translation(at))

    def wheels(f, turn, sink=0.0):
        for n in ("front", "rear"):
            f.set(n, (turn, 0, 0), (0, 0, -sink))

    def idle(t):
        f = E.Frame(cast)
        s = math.sin(2 * math.pi * t)
        wheels(f, 0)
        crew(f, calm, t, f.set("car", (0, 0.25 * s, 0), (0, 0, 0.004 * math.sin(16 * math.pi * t))))
        return f.out

    def walk(t):
        f = E.Frame(cast)
        a = 2 * math.pi * t
        # Five bolts, so a fifth of a turn looks the same again.
        wheels(f, 144 * t)
        crew(f, going, t, f.set("car", (0.8 * math.sin(2 * a), 0.7 * math.sin(a), 0), (0, 0, 0.018 * math.sin(2 * a + 1))))
        return f.out

    def attack(t):
        f = E.Frame(cast)
        wheels(f, 0)
        crew(f, {"a.": order, "b.": calm["b."]}, t, f.set("car"))
        return f.out

    def die(t):
        f = E.Frame(cast)
        k = smooth(t, (0, 0), (0.3, 1), (1, 1))
        hop = 0.22 * math.sin(math.pi * min(1, t / 0.4))
        wheels(f, 0, 0.1 * k - hop)
        crew(f, slump, t, f.set("car", (5 * k, 9 * k, 0), (0, 0, hop - 0.12 * k)))
        return f.out

    save(
        "units/general-car", cast.rig, {"idle": (2.8, idle), "walk": (0.8, walk), "attack": (1.2, attack), "die": (1.4, die)},
        texture=768, limit=8000, info={"count": 1, "hit": 0.42, "space": 2.4},
    )


ALL = {"units/general": general, "units/general-officer": officer, "units/general-car": car}
