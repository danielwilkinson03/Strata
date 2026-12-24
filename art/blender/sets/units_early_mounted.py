"""Mounted units from the Ancient to the Medieval Era.

- Chariot: https://en.wikipedia.org/wiki/Chariotry_in_ancient_Egypt
- Horseman: https://en.wikipedia.org/wiki/Companion_cavalry and https://en.wikipedia.org/wiki/Boeotian_helmet
- Knight: https://en.wikipedia.org/wiki/Great_helm and https://en.wikipedia.org/wiki/Caparison
"""
import math

import early_common as E
import horse as H
import materials as M
import people as P
from early_common import L, R, UP, smooth
from kit import V, ball, box, custom, group, lathe, loft, moved, plate, save, tube
from mathutils import Matrix

ASIDE = (2.7, 0, 0)  # Where riders are made, clear of the horse.
show = E.shown((0, 0, 1.15), 2.2)


def blanket(mat, y0, y1, reach, grow=0.03, bones="body", thick=0.02, rows=5, steps=10):
    """Cloth over an animal's back. reach is how many degrees down each side it goes."""
    verts, faces = [], []
    for j in range(rows):
        y = y0 + (y1 - y0) * j / (rows - 1)
        k = 1 - 0.32 * max(0, (abs(y) - 0.45) / 0.35) ** 2
        for i in range(steps + 1):
            a = math.radians(-reach + 2 * reach * i / steps)
            x = math.sin(a) * (0.29 * k + grow)
            z = 1.13 + (0.05 if y > 0.35 or y < -0.4 else 0) + math.cos(a) * (0.32 * k + grow)
            verts.append((x, y, z))
    n = steps + 1
    for j in range(rows - 1):
        for i in range(steps):
            faces.append((j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i))
    o = custom(verts, faces, mat, bones, True)
    o.modifiers.new("thick", "SOLIDIFY").thickness = thick
    return o


def ridden(name, make_horse, make_rider, sit, strike, count, space, hit=0.42):
    """Saves a rider on a horse. sit is how the rider sits, strike the rider's part of the attack."""
    cast = E.Cast()
    H.bones(cast)
    make_horse()
    cast.person("a.", ASIDE, make_rider)
    sit = {**H.ASTRIDE, **sit}
    calm = P.wave(sit, {"chest": (1.6, 0, 1.5), "hand_R": (0, 0, 0.012)})
    going = P.wave({**sit, "chest": tuple(V(sit.get("chest", (0, 0, 0))) + V((10, 0, 0)))}, {"chest": (4, 0, 0), "hips": (0, 0, 0.025), "hand_L": (0, -0.04, 0)})
    hitting = E.strike(strike, sit)
    base = dict(sit)
    slump = P.keyed(
        [(0, {}), (0.2, {"chest": (-20, 0, 12), "head": (-16, 0, 0)}), (0.7, {"chest": (24, 0, 20), "head": (20, 0, 10), "hand_R": (-0.4, -0.3, -0.3), "tool_R": (-0.1, -1, 0.1), "foot_L": (0.34, -0.2, 0.2)}), (1, {})],
        base,
    )

    def idle(t):
        f = E.Frame(cast)
        f.person("a.", calm(t), H.seat(H.stand(f, t)))
        return f.out

    def walk(t):
        f = E.Frame(cast)
        f.person("a.", going(t), H.seat(H.run(f, t, reach=24)))
        return f.out

    def attack(t):
        f = E.Frame(cast)
        # One long bound at the enemy, then back into place.
        go = smooth(t, (0, 0), (hit, 1), (0.62, 0.9), (1, 0))
        strength = smooth(t, (0, 0), (0.12, 1), (0.8, 1), (1, 0))
        legs = {n: (a * strength, b * strength) for n, (a, b) in H.gait((t * 1.5) % 1, "gallop", 30).items()}
        rear = smooth(t, (0, 0), (0.2, -9), (hit, 5), (0.7, 0), (1, 0))
        b = H.pose(
            f, root=(0, -0.55 * go, 0.05 * strength * math.sin(math.pi * t * 3) ** 2 - 0.004 * rear), pitch=rear, neck=5 + rear * -0.6 * strength, tail=(3 + 20 * strength, 0, 0), legs=legs,
        )
        f.person("a.", hitting(t), H.seat(b))
        return f.out

    def die(t):
        down = H.topple(t)
        f = E.Frame(cast, down)
        k = smooth(t, (0, 0), (0.25, 1), (1, 1))
        rear = smooth(t, (0, 0), (0.22, -16), (0.6, 0), (1, 0))
        b = H.pose(
            f, root=(0, 0, 0.09 * -rear / 16), pitch=rear, neck=smooth(t, (0, 5), (0.22, -14), (0.8, 16), (1, 20)), tail=(3, 0, 0),
            legs={"FR": (-38 * k, 60 * k), "FL": (-20 * k, 34 * k), "BR": (-26 * k, 20 * k), "BL": (-6 * k, 20 * k)},
        )
        f.person("a.", slump(t), H.seat(b))
        return f.out

    save(
        f"units/{name}", cast.rig, {"idle": (2.8, idle), "walk": (0.8, walk), "attack": (1.2, attack), "die": (1.5, die)},
        limit=6000, info={"count": count, "hit": hit, "space": space},
    )


REINS = {"hand_L": (0.1, -0.42, -0.3), "elbow_L": (0.7, 0.5, -0.6)}


def horseman():
    def mount():
        H.body(colour="#8a5230", mane="#24160f", blaze=True)
        H.bridle()
        blanket(M.main_cloth(), -0.36, 0.42, 84, 0.035)
        for y in (-0.36, 0.42):
            blanket(M.trim_cloth(), y - 0.035, y + 0.035, 85, 0.045, rows=2)
        # Breast strap and girth.
        loft([((0, -0.64, 1.1), 0.235, 0.33, (0, -1, 0.25)), ((0, -0.69, 1.12), 0.215, 0.3, (0, -1, 0.25))], M.leather("#3f2616"), "body", 14, caps=False)
        blanket(M.leather("#3f2616"), -0.02, 0.05, 178, 0.045, rows=2, steps=16)

    def rider():
        bronze = M.bronze()
        P.body(0, legs=M.linen("#8a7452"), boots=M.leather("#5a3a22"), sleeves=M.main_cloth(), hair="#3a2618")
        E.tunic(M.main_cloth(), 0.7, 1.3)
        P.cuirass(bronze, girth=1.2)
        E.collar(M.trim_cloth(), 0.17, 1.47, 1.57)
        loft([((0, 0, 1.07), 0.215, 0.165), ((0, 0, 1.13), 0.213, 0.163)], M.trim_cloth(), "hips", 16, power=2.4)
        P.cloak(M.main_cloth(), 0.72)
        ball((0.035, 0.02, 0.035), (-0.12, -0.16, 1.45), M.gold(), "chest", 1)
        E.bowl(bronze, 1.8, 0.153, 0.168, 1.99)
        E.brim(bronze, 1.825, 0.13, 0.225, 0.06, 0.016)
        E.plume([(0, 0.0, 1.97), (0, 0.05, 2.07), (0, 0.16, 2.07), (0, 0.26, 1.94), (0, 0.3, 1.78)], M.trim_cloth(), thick=0.045)
        E.spear(-0.85, 1.35, 0.3, thick=0.022)
    horseman_moves("horseman", mount, rider)


def horseman_moves(name, mount, rider):
    sit = {**REINS, "hand_R": (-0.36, -0.2, -0.22), "tool_R": (-0.06, -0.12, 1), "chest": (4, 0, -5), "head": (0, 0, 5)}
    ridden(
        name, mount, rider, sit,
        [
            (0, {}),
            (0.26, {"hand_R": (-0.38, 0.14, 0.2), "tool_R": (0.05, -1, 0.0), "elbow_R": (-1, 0.5, 0.4), "chest": (-4, 0, -26), "head": (0, 0, 22)}),
            (0.42, {"hand_R": (-0.22, -0.48, 0.06), "tool_R": (0.04, -1, -0.15), "chest": (24, 0, 14), "head": (-14, 0, -10)}),
            (0.6, {}),
            (1, sit),
        ],
        3, 1.95,
    )


def knight():
    steel = M.steel("#b2bac2")

    def mount():
        H.body(colour="#4c3527", mane="#1b1210")
        H.bridle()
        cloth, trim = M.main_cloth(), M.trim_cloth()
        # The long cloth coat: over the back, round the sides and up the neck.
        blanket(cloth, -0.62, 0.74, 88, 0.04, rows=8, steps=12)
        E.lined(loft([((0, 0, 0.62), 0.41, 0.94), ((0, 0, 0.8), 0.385, 0.91), ((0, 0, 1.06), 0.35, 0.87), ((0, 0, 1.24), 0.3, 0.8), ((0, 0, 1.36), 0.21, 0.66)], cloth, "body", 22, caps=False, power=3))
        E.lined(loft([((0, 0, 0.54), 0.425, 0.96), ((0, 0, 0.64), 0.41, 0.945)], trim, "body", 22, caps=False, power=3))
        loft([((0, -0.48, 1.2), 0.21, 0.37, (0, -0.8, 0.6)), ((0, -0.68, 1.42), 0.17, 0.29, (0, -0.65, 0.75)), ((0, -0.82, 1.62), 0.145, 0.225, (0, -0.6, 0.8)), ((0, -0.92, 1.79), 0.12, 0.17, (0, -0.6, 0.8))], cloth, ["neck", "body"], 12, caps=False)
        loft([((0, -0.9, 1.76), 0.127, 0.18, (0, -0.6, 0.8)), ((0, -0.935, 1.81), 0.12, 0.168, (0, -0.6, 0.8))], trim, "neck", 12, caps=False)
        # A steel plate on the horse's face, and a high saddle.
        plate([(-0.075, 0), (0.075, 0), (0.085, 0.14), (0.045, 0.42), (-0.045, 0.42), (-0.085, 0.14)], 0.03, steel, "head", (0, -1.03, 1.93), up=(0, -0.7, -0.72), bevel=0.01, bulge=0.02)
        for y, z in ((-0.22, 1.56), (0.3, 1.58)):
            box((0.38, 0.07, 0.24), (0, y, z), M.leather("#6d3a20"), "body", 0.03, (12 if y < 0 else -12, 0, 0), 0.75)
        box((0.4, 0.46, 0.08), (0, 0.04, 1.49), M.leather("#6d3a20"), "body", 0.03)

    def rider():
        mail = E.mail()
        P.body(2, legs=mail, boots=steel, sleeves=mail, girth=1.08, hair="#3a2618", beard="hood", face=False)
        E.tunic(M.main_cloth(), 0.72, 1.35, M.leather("#4b2f1c"), 1.1)
        P.shoulders(steel, 1.15)
        P.bracers(steel)
        for s in "RL":
            knee = V(P.RIG[f"shin.{s}"][1])
            ball((0.085, 0.09, 0.08), knee + V((0, -0.015, 0)), steel, f"thigh.{s}", 1)
        loft([((0, 0, 1.45), 0.2, 0.155), ((0, 0, 1.54), 0.135, 0.13), ((0, 0, 1.6), 0.11, 0.12)], mail, "chest", 12, caps=False)
        # The great helm: flat topped, with eye slits and a reinforced cross.
        loft([((0, -0.01, 1.565), 0.125, 0.155), ((0, -0.01, 1.68), 0.152, 0.185), ((0, 0, 1.79), 0.158, 0.182), ((0, 0.004, 1.92), 0.137, 0.155), ((0, 0.004, 1.95), 0.11, 0.125)], steel, "head", 14)
        for k in (-1, 1):
            box((0.1, 0.03, 0.022), (k * 0.066, -0.178, 1.765), E.dark(), "head", 0, (0, 0, k * 14))
            for i in range(3):
                box((0.014, 0.02, 0.014), (k * (0.045 + 0.028 * (i % 2)), -0.176, 1.69 - 0.03 * i), E.dark(), "head", 0)
        box((0.03, 0.03, 0.34), (0, -0.18, 1.74), M.bronze(), "head", 0.006, (-5, 0, 0))
        box((0.27, 0.03, 0.026), (0, -0.166, 1.8), M.bronze(), "head", 0.006)
        # A crest in the second colour, as worn at tournaments.
        E.crest(M.trim_paint(), 1.96, 0.14, 0.035, 0.17, 0.12, 1.86)
        # Heater shield.
        c = L + V((0.03, -0.1, -0.02))
        shape = [(0.4, 0.27), (0.12, 0.27), (-0.1, 0.225), (-0.3, 0.12), (-0.44, 0.015)]
        E.bent([(z, -w, w) for z, w in shape], M.main_paint(), c, "tool.L", 0.6, 0.035)
        E.bent([(z, -0.05, 0.05) for z, w in shape[:4]], M.trim_paint(), c, "tool.L", 0.6, 0.02, 0.022, 2)
        E.bent([(z, -0.262, 0.262) for z in (0.12, 0.22)], M.trim_paint(), c, "tool.L", 0.6, 0.02, 0.022)
        E.bent([(z, -0.275, 0.275) for z in (0.385, 0.42)], steel, c, "tool.L", 0.6, 0.05)
        # Lance with a hand guard and a small flag.
        tube([R - UP * 0.62, R - UP * 0.2, R, R + UP * 0.2, R + UP * 1.75], [0.034, 0.038, 0.026, 0.038, 0.02], M.wood("#a8743c"), "tool.R", 8)
        lathe([(0.025, 0.24), (0.11, 0.1), (0.12, 0.1), (0.03, 0.27)], steel, "tool.R", 12, R)
        lathe([(0.026, 0), (0.03, 0.05), (0, 0.24)], steel, "tool.R", 7, R + UP * 1.72)
        plate([(0, 0), (0.4, -0.02), (0.26, -0.11), (0.4, -0.2), (0, -0.22)], 0.014, M.trim_cloth(), "tool.R", R + V((0.02, 0, 1.66)), bevel=0)
    knight_moves("knight", mount, rider)


def knight_moves(name, mount, rider):
    sit = {"hand_L": (0.22, -0.34, -0.2), "elbow_L": (0.8, 0.3, -0.7), "face_L": (0.35, -1, 0), "hand_R": (-0.38, -0.2, -0.24), "tool_R": (-0.05, -0.1, 1), "chest": (3, 0, -4), "head": (0, 0, 4)}
    ridden(
        name, mount, rider, sit,
        [
            (0, {}),
            (0.24, {"hand_R": (-0.32, -0.02, -0.16), "tool_R": (0.1, -1, 0.06), "chest": (8, 0, -10), "head": (-4, 0, 8)}),
            (0.42, {"hand_R": (-0.3, -0.3, -0.12), "tool_R": (0.08, -1, -0.12), "chest": (18, 0, 6), "head": (-10, 0, -4)}),
            (0.62, {}),
            (1, sit),
        ],
        3, 2.0,
    )


def driven(name, team, make_cab, fighter, driver, limit=8000):
    """Saves a chariot with two horses and two people. team dresses the horse on side k, make_cab builds the body."""
    cast = E.Cast()
    front = V((0, -0.5, 0))  # Where the horses stand.
    H.bones(cast, tail=False, at=front)
    for k in (-1, 1):
        with group() as g:
            team(k)
        moved(g.parts, front + V((k * 0.4, 0, 0)))
    axle = V((0, 1.3, 0.52))
    cast.add("cab", None, axle, axle + V((0, -0.5, 0)))
    cast.add("wheels", "cab", axle, axle + V((0.4, 0, 0)))
    wood, gold = M.wood("#9a6a36"), M.gold()
    make_cab()
    for k in (-1, 1):
        c = axle + V((k * 0.68, 0, 0))
        out = (1, 0, 0)
        lathe([(0.45, -0.035), (0.52, -0.035), (0.52, 0.035), (0.45, 0.035), (0.45, -0.035)], M.wood("#6e4023"), "wheels", 22, c, out)
        lathe([(0.525, -0.03), (0.535, -0.03), (0.535, 0.03), (0.525, 0.03)], M.bronze(), "wheels", 22, c, out)
        lathe([(0, 0.09), (0.05, 0.08), (0.085, 0.05), (0.085, -0.05), (0.05, -0.08), (0, -0.09)], gold, "wheels", 10, c, out)
        for i in range(3):
            a = math.pi * i / 3
            d = V((0, math.cos(a), math.sin(a))) * 0.47
            tube([c - d, c + d], 0.026, wood, "wheels", 6)
    tube([axle - V((0.62, 0, 0)), axle + V((0.62, 0, 0))], 0.035, wood, "cab", 7)
    # Pole and yoke between the horses.
    tube([(0, 0.8, 0.6), (0, 0.2, 0.86), (0, -0.5, 1.3), (0, -0.98, 1.6)], 0.035, wood, "cab", 7)
    tube([(-0.62, -0.98, 1.72), (-0.4, -0.98, 1.82), (0, -0.98, 1.64), (0.4, -0.98, 1.82), (0.62, -0.98, 1.72)], 0.035, gold, "cab", 7)
    for k in (-1, 1):
        for j in (-1, 1):
            tube([(k * 0.4 + j * 0.08, -1.72, 1.56), (k * 0.3, -0.9, 1.72), (k * 0.1, 0.62, 1.28)], 0.012, M.leather("#3f2616"), ["head", "neck", "cab"], 4)

    legs = ("root", "thigh.R", "shin.R", "thigh.L", "shin.L", "tool.L")
    cast.person("a.", (2.8, 0, 0), fighter, legs)
    cast.person("b.", (4.4, 0, 0), driver, (*legs, "tool.R"))
    ready = {"hand_R": (-0.36, -0.2, -0.16), "tool_R": (0.0, -0.25, 1), "hand_L": (0.24, -0.38, -0.22), "chest": (6, 0, -6), "head": (-2, 0, 6)}
    driving = {"hand_R": (-0.12, -0.46, -0.16), "hand_L": (0.12, -0.46, -0.16), "chest": (8, 0, 0), "head": (-4, 0, 0)}
    spots = {"a.": V((-0.22, 1.12, 0.64)), "b.": V((0.23, 1.0, 0.64))}
    fight = E.strike(
        [
            (0, {}),
            (0.26, {"hand_R": (-0.36, 0.14, 0.22), "tool_R": (0.0, -1, -0.05), "elbow_R": (-1, 0.5, 0.4), "chest": (-4, 0, -26), "head": (0, 0, 22)}),
            (0.42, {"hand_R": (-0.22, -0.5, 0.14), "tool_R": (-0.02, -1, -0.12), "chest": (24, 0, 14), "head": (-14, 0, -10)}),
            (0.6, {}),
            (1, ready),
        ],
        ready,
    )
    sway = {"a.": P.wave(ready, {"chest": (1.6, 0, 2)}), "b.": P.wave(driving, {"chest": (1.6, 0, 1), "head": (0, 0, 6)})}
    jolt = {
        "a.": P.wave({**ready, "chest": (12, 0, -6)}, {"chest": (4, 0, 2), "hips": (0, 0, 0.012)}),
        "b.": P.wave({**driving, "chest": (14, 0, 0)}, {"chest": (4, 0, 0), "hips": (0, 0, 0.012), "hand_R": (0, 0.05, 0), "hand_L": (0, -0.05, 0)}),
    }
    falls = {"a.": P.fall(ready), "b.": P.fall(driving)}

    def crew(f, poses, t, cab):
        for tag, spot in spots.items():
            f.person(tag, poses[tag](t), cab @ Matrix.Translation(spot))

    def idle(t):
        f = E.Frame(cast)
        H.stand(f, t)
        crew(f, sway, t, f.set("cab"))
        f.set("wheels")
        return f.out

    def walk(t):
        f = E.Frame(cast)
        H.run(f, t, kind="gallop", bounce=0.035)
        cab = f.set("cab", (1.2 * math.sin(4 * math.pi * t), 1.0 * math.sin(2 * math.pi * t), 0), (0, 0, 0.012 * math.sin(4 * math.pi * t)))
        # Six spokes, so a third of a turn or more looks like endless rolling.
        f.set("wheels", (240 * t, 0, 0))
        crew(f, jolt, t, cab)
        return f.out

    def attack(t):
        f = E.Frame(cast)
        go = smooth(t, (0, 0), (0.42, 1), (0.62, 0.9), (1, 0))
        k = smooth(t, (0, 0), (0.12, 1), (0.8, 1), (1, 0))
        legs_ = {n: (a * k, b * k) for n, (a, b) in H.gait((t * 1.5) % 1, "gallop", 28).items()}
        H.pose(f, root=(0, -0.5 * go, 0.03 * k), pitch=smooth(t, (0, 0), (0.2, -5), (0.42, 3), (1, 0)), neck=5 + 5 * k, legs=legs_)
        cab = f.set("cab", (0, 0, 0), (0, -0.5 * go, 0))
        f.set("wheels", (55 * go, 0, 0))
        crew(f, {"a.": fight, "b.": sway["b."]}, t, cab)
        return f.out

    def die(t):
        f = E.Frame(cast)
        k = smooth(t, (0.05, 0), (0.6, 1), (1, 1))
        H.pose(
            f, root=(0, -0.12 * k, -0.68 * k), pitch=smooth(t, (0, 0), (0.3, 10), (0.7, 2), (1, 2)), neck=5 + 42 * smooth(t, (0.1, 0), (0.8, 1), (1, 1)), head=-22 * k,
            legs={"FR": (-68 * k, 152 * k), "FL": (-58 * k, 140 * k), "BR": (-78 * k, 92 * k), "BL": (-70 * k, 84 * k)},
        )
        tip = smooth(t, (0.1, 0), (0.7, 1), (1, 1))
        cab = f.set("cab", (0, 24 * tip, 6 * tip), (0, 0.05 * tip, 0.02 * tip))
        f.set("wheels")
        for tag, spot in spots.items():
            side = -1 if tag == "a." else 1
            on = cab @ Matrix.Translation(spot)
            out = Matrix.Translation((side * 0.95, 1.15, 0)) @ Matrix.Rotation(math.radians(side * -50), 4, "Z")
            u = smooth(t, (0.12, 0), (0.62, 1), (1, 1))
            f.person(tag, falls[tag](t), on.lerp(out, u))
        return f.out

    save(
        f"units/{name}", cast.rig, {"idle": (2.8, idle), "walk": (0.8, walk), "attack": (1.2, attack), "die": (1.5, die)},
        texture=768, limit=limit, info={"count": 2, "hit": 0.42, "space": 2.1},
    )


def chariot():
    wood, gold = M.wood("#9a6a36"), M.gold()

    def team(k):
        colour, mane = ("#e2d6c2", "#6b5a48") if k < 0 else ("#8a5230", "#24160f")
        H.body(colour=colour, mane=mane, swap=k > 0, tail="body")
        H.bridle(reins=False)
        blanket(M.main_cloth(), -0.42, 0.5, 80, 0.035)
        blanket(M.trim_cloth(), 0.46, 0.54, 81, 0.045, rows=2)
        E.plume([(0, -0.9, 1.98), (0, -0.92, 2.14), (0, -0.84, 2.28), (0, -0.7, 2.32)], M.trim_cloth(), "head", 0.045)

    def cab():
        # A light body open at the back, with painted sides.
        box((1.0, 0.86, 0.07), (0, 1.1, 0.62), wood, "cab", 0.02)
        wall = []
        for i in range(11):
            a = math.pi * i / 10
            wall.append((-0.5 * math.copysign(abs(math.cos(a)) ** 0.55, math.cos(a)), 1.5 - 0.86 * math.sin(a) ** 0.55))
        tops = [0.86 + 0.42 * math.sin(math.pi * i / 10) ** 0.5 for i in range(11)]
        for low, mat, thick in ((None, M.main_paint(), 0.03), (0.07, M.trim_paint(), 0.05)):
            verts, faces = [], []
            for (x, y), top in zip(wall, tops):
                verts += [(x, y, 0.62 if low is None else top - low), (x * 1.04, 1.1 + (y - 1.1) * 1.04, top)]
            for i in range(10):
                faces.append((i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1))
            o = custom(verts, faces, mat, "cab", True)
            s = o.modifiers.new("thick", "SOLIDIFY")
            s.thickness, s.offset = thick, 0
        plate(E.star(0.17, 8, 0.5), 0.03, gold, "cab", (0, 0.62, 0.98), bevel=0)
        for k in (-1, 1):
            plate(E.star(0.13, 8, 0.5), 0.03, gold, "cab", (k * 0.515, 1.12, 0.88), (0, 1, 0), bevel=0)
            # Bow case on the side.
            tube([(k * 0.56, 1.35, 0.7), (k * 0.56, 0.95, 1.25)], [0.05, 0.075], M.leather("#7a4a28"), "cab", 8)

    def fighter():
        P.body(1, legs=M.linen("#cfc09a"), boots=M.leather("#6a4527"), bare_arms=True, hair="#17100c", girth=1.05)
        E.tunic(M.main_cloth(), 0.6, 1.2, M.leather("#4b2f1c"), 1.02)
        E.collar(gold, 0.21, 1.42)
        lathe([(0.15, 0), (0.16, 0.004), (0.156, 0.05), (0.146, 0.055)], M.trim_cloth(), "head", 16, (0, 0.008, 1.8))
        P.bracers(gold)
        E.spear(-0.8, 1.2, 0.3, M.bronze("#c99a55"))

    def driver():
        P.body(1, legs=M.linen("#cfc09a"), boots=M.leather("#6a4527"), bare_arms=True, hair="#17100c")
        E.tunic(M.linen("#e5dcc4"), 0.6, 1.2, M.leather("#4b2f1c"))
        E.collar(M.trim_cloth(), 0.21, 1.42)
        # A striped headcloth.
        E.bowl(M.main_cloth(), 1.79, 0.15, 0.166, 1.945)
        plate([(-0.14, 0), (0.14, 0), (0.17, -0.28), (-0.17, -0.28)], 0.03, M.main_cloth(), "head", (0, 0.13, 1.84), up=(0, -0.2, 1), bevel=0.006)

    driven("chariot", team, cab, fighter, driver)


ALL = {f"units/{f.__name__}": f for f in (chariot, horseman, knight)}
