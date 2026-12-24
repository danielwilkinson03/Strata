"""Guns and the people who work them, from the Industrial Era to the Future Era."""
import math

import later_common as C
import materials as M
import people as P
import units_later as S
from kit import V, ball, box, lathe, loft, plate, save, tube
from later_common import Team, act, breathe, coat, curve, fall, flash_bone, flash_shape, flashing, off_edge, shift, show, spin, stride  # noqa: F401

# ---- Crew ----


def gunner_1870(skin, hair, moustache):
    """A gunner in shirt sleeves and a cap, with braces over the shirt."""

    def make():
        P.body(skin, legs=M.linen("#7d8594"), boots=M.leather("#26201d"), sleeves=M.main_cloth(), hair=hair)
        coat(M.main_cloth(), 0.86, 1.2, M.leather("#26201d"), 1.03, M.trim_cloth())
        S.kepi()
        for k in (-1, 1):
            tube([(k * 0.12, 0.12, 1.47), (k * 0.13, 0.0, 1.53), (k * 0.12, -0.145, 1.42), (k * 0.1, -0.15, 1.12)], 0.022, M.trim_cloth(), "chest", 5)
            if moustache:
                tube([(0, -0.168, 1.688), (k * 0.06, -0.14, 1.685)], [0.014, 0.006], M.hair(hair), "head", 4)

    return make


def gunner_1940(skin):
    """A gunner in a steel helmet."""

    def make():
        khaki = M.linen("#a5986e")
        P.body(skin, legs=M.linen("#6f6a4c"), boots=M.leather("#4a2f1d"), sleeves=S.wool(), beard="hood", hair="#1f1510", face=False)
        coat(S.wool(), 0.88, 1.2, khaki, 1.04, S.wool())
        S.steel_helmet(M.main_paint())
        for k in (-1, 1):
            tube([(k * 0.12, 0.13, 1.47), (k * 0.13, 0.0, 1.53), (k * 0.12, -0.145, 1.42), (k * 0.1, -0.15, 1.12)], 0.022, khaki, "chest", 5)
        lathe([(0.1735, 0.03), (0.177, 0.032), (0.174, 0.062), (0.171, 0.06)], M.trim_paint(), "head", 16, (0, 0.0, 1.795), (0, -0.06, 1))
        box((0.2, 0.08, 0.2), (0, 0.17, 1.32), M.linen("#8f8460"), "chest", 0.02)

    return make


def technician(skin):
    """A soldier of the near future in a light suit with a closed helmet."""

    def make():
        under, pale = S.dark("#33373d"), M.surface("suit panels", "#a9afb5", 0.45, 0.2, scale=6, vary=0.15, bump=0.08, wear=0.6)
        P.body(skin, legs=under, boots=S.gunmetal(), sleeves=under, beard="hood", face=False)
        coat(S.camouflage(), 0.88, 1.1, S.gunmetal(), 1.04)
        loft([((0, -0.01, 1.56), 0.09, 0.1), ((0, -0.02, 1.64), 0.13, 0.15), ((0, -0.015, 1.76), 0.15, 0.172), ((0, 0.0, 1.87), 0.135, 0.155), ((0, 0.01, 1.935), 0.07, 0.085), ((0, 0.01, 1.94), 0.02, 0.03)], M.main_paint(), "head", 12, power=2.5)
        box((0.22, 0.07, 0.085), (0, -0.155, 1.765), S.glow(), "head", 0.025)
        ball((0.035, 0.18, 0.18), (0, 0.0, 1.775), M.trim_paint(), "head", 2)
        P.cuirass(pale, girth=1.14)
        P.shoulders(M.main_paint(), 1.1)
        box((0.28, 0.15, 0.34), (0, 0.2, 1.34), S.gunmetal(), "chest", 0.03)
        box((0.1, 0.03, 0.2), (0, 0.285, 1.36), M.trim_paint(), "chest", 0.01)
        P.greaves(pale)

    return make


# Elbows hang down and out. Straight behind the hands, they would flip over when a hand comes up past the shoulder.
ELBOWS = {"elbow_R": (-0.75, 0.2, -1), "elbow_L": (0.75, 0.2, -1)}
KNEEL = {**ELBOWS, "hips": (0, 0.02, -0.42), "foot_R": (-0.15, 0.42, 0.05), "toe_R": (55, 0, 0), "foot_L": (0.16, -0.24, 0), "chest": (8, 0, 0)}
STAND = {**ELBOWS, "foot_R": (-0.16, 0.12, 0), "foot_L": (0.15, -0.14, 0), "hips": (0, 0, -0.05), "chest": (8, 0, 0)}


# ---- Parts of guns ----


def spoked_wheel(centre, radius, bones, paint, spokes=12, width=0.07):
    """A wooden wheel with an iron tyre, turning round a line across the gun."""
    c = V(centre)
    r, w = radius, width / 2
    lathe([(r - 0.09, -w), (r, -w), (r, w), (r - 0.09, w), (r - 0.09, -w)], paint, bones, 24, c, (1, 0, 0))
    lathe([(r - 0.012, -w - 0.006), (r + 0.016, -w - 0.006), (r + 0.016, w + 0.006), (r - 0.012, w + 0.006)], M.iron(), bones, 24, c, (1, 0, 0))
    lathe([(0, -0.12), (0.06, -0.115), (0.085, -0.05), (0.085, 0.05), (0.06, 0.115), (0, 0.12)], M.bronze(), bones, 10, c, (1, 0, 0))
    for k in range(spokes):
        a = math.tau * (k + 0.5) / spokes
        d = V((0, math.cos(a), math.sin(a)))
        tube([c + d * 0.07, c + d * (r - 0.07)], [0.026, 0.02], paint, bones, 5, caps=False)


def tyre_wheel(centre, radius, bones, width=0.17, hub=None):
    """A rubber tyre on a steel wheel."""
    c, r, w = V(centre), radius, width / 2
    lathe([(r * 0.6, -w), (r * 0.9, -w), (r, -w * 0.6), (r, w * 0.6), (r * 0.9, w), (r * 0.6, w), (r * 0.6, -w)], M.surface("rubber", "#26262a", 0.85, scale=10, vary=0.2, bump=0.4, wear=0.3), bones, 20, c, (1, 0, 0))
    hub = hub or M.surface("wheel paint", "#7b7a58", 0.6, scale=6, wear=0.6)
    lathe([(0, -w * 0.8), (r * 0.25, -w * 0.8), (r * 0.62, -w * 0.45), (r * 0.62, w * 0.45), (r * 0.25, w * 0.8), (0, w * 0.8)], hub, bones, 14, c, (1, 0, 0))
    for k in range(5):
        a = math.tau * k / 5
        for x in (-w * 0.72, w * 0.72):
            ball(r * 0.09, c + V((x, math.cos(a) * r * 0.38, math.sin(a) * r * 0.38)), S.gunmetal(), bones, 1)


def olive():
    return M.surface("gun paint", "#7b7a58", 0.6, 0.1, scale=6, vary=0.25, bump=0.1, wear=0.7)


def bone(at, parent=None, to=(0, 0, 0.3)):
    return (parent, tuple(V(at)), tuple(V(at) + V(to)))


def step_of(radius, step=0.34):
    """Degrees a wheel turns while its crew takes one full cycle of steps."""
    return math.degrees(4 * step / radius)


def even(degrees, spokes):
    """The nearest turn that leaves the spokes looking the same, so that walking repeats without a jump."""
    part = 360 / spokes
    return round(degrees / part) * part


# ---- Gatling gun ----


def gatling_gun():
    """The ten-barrel gun of the 1870s on a field carriage. https://en.wikipedia.org/wiki/Gatling_gun"""
    r, axle, breech = 0.58, V((0, 0, 0.58)), V((0, 0.02, 1.0))
    front = V((0, -1.02, 1.0))
    crank = V((0.2, 0.34, 1.0))
    team = Team(
        {"gun": bone((0, 0, 0.3)), "barrels": bone(breech, "gun"), "wheel.R": bone((-0.6, 0, r)), "wheel.L": bone((0.6, 0, r)), "crank": bone(crank, "gun"), "flash": flash_bone()},
        {"a": (0.28, 1.02, 0), "b": (-0.62, 0.72, -38)},
    )
    team.dress("a", gunner_1870(0, "#5a3820", True))
    team.dress("b", gunner_1870(1, "#17100c", False))
    # A full magazine in the second man's hand.
    team.dress("b", lambda: box((0.07, 0.09, 0.26), P.PALM_R + V((0, -0.04, 0.02)), M.bronze("#d19a45"), "fore.R", 0.012))
    paint, brass = M.main_paint(), M.bronze("#d19a45")
    for s, x in (("R", -0.6), ("L", 0.6)):
        spoked_wheel((x, 0, r), r, f"wheel.{s}", paint)
    tube([(-0.55, 0, r), (0.55, 0, r)], 0.045, M.iron(), "gun", 8)
    # Trail, brass housing, ammunition drum and barrels.
    loft([((0, -0.05, 0.7), 0.13, 0.08, (0, 1, -0.4)), ((0, 0.5, 0.45), 0.09, 0.07, (0, 1, -0.4)), ((0, 1.2, 0.1), 0.06, 0.05, (0, 1, -0.4))], M.wood("#7a5230"), "gun", 8, power=4)
    for x in (-0.13, 0.13):
        plate([(-0.2, 0.55), (0.2, 0.55), (0.12, 1.0), (-0.12, 1.0)], 0.035, paint, "gun", (x, 0.05, 0), (0, 1, 0))
    lathe([(0, -0.02), (0.13, 0.0), (0.155, 0.03), (0.155, 0.4), (0.12, 0.45), (0.05, 0.47), (0, 0.48)], brass, "gun", 16, (0, -0.02, 1.0), (0, 1, 0))
    for y in (-0.12, 1.0 - 0.06):
        lathe([(0, 0), (0.125, 0), (0.125, 0.05), (0, 0.05)], brass, "barrels", 14, (0, -y if y > 0 else 0.0, 1.0), (0, -1, 0))
    for k in range(8):
        a = math.tau * k / 8
        d = V((math.cos(a), 0, math.sin(a))) * 0.085
        tube([V((0, 0, 1.0)) + d, V((0, -1.04, 1.0)) + d], 0.03, S.gunmetal(), "barrels", 6)
    lathe([(0, -0.07), (0.17, -0.07), (0.17, 0.07), (0, 0.07)], brass, "gun", 16, (0, 0.12, 1.33), (1, 0, 0))
    lathe([(0.1, 0.072), (0.13, 0.078), (0.13, -0.078), (0.1, -0.072)], M.trim_paint(), "gun", 16, (0, 0.12, 1.33), (1, 0, 0), smooth=False)
    box((0.09, 0.12, 0.12), (0, 0.12, 1.17), brass, "gun", 0.01)
    # Crank on the side.
    tube([(0.13, 0.34, 1.0), (0.24, 0.34, 1.0)], 0.022, M.iron(), "crank", 6)
    tube([(0.24, 0.34, 1.0), (0.24, 0.34, 1.14)], 0.02, M.iron(), "crank", 6)
    tube([(0.23, 0.34, 1.14), (0.33, 0.34, 1.14)], 0.025, M.wood(), "crank", 6)
    # Ammunition boxes on the axle.
    for x in (-0.34, 0.34):
        box((0.24, 0.3, 0.2), (x, 0.0, 0.76), M.wood("#7a5230"), "gun", 0.015)
        box((0.25, 0.05, 0.21), (x, 0.0, 0.76), M.trim_paint(), "gun", 0.008)
    flash_shape(1.0)

    knob = V((0.3, 0.34, 1.14))
    turns = lambda t: 360 * 3 * curve(t, (0.12, 0), (0.86, 1), (1, 1))  # noqa: E731
    ready_a = {**STAND, "right": team.near("a", (-0.04, 0.5, 1.02)), "left": team.near("a", knob), "look": (4, 0, 0), "chest": (14, 0, 0)}
    ready_b = {**STAND, "right": (-0.12, -0.32, 1.12), "left": (0.14, -0.32, 1.12), "look": (6, 0, 0)}
    wound = lambda t: spin(turns(t), "X", crank) @ knob  # noqa: E731
    firing_a = act([(0, {"left": lambda t: team.near("a", wound(t))}), (0.5, {"chest": (18, 0, 0)}), (1, {"chest": (14, 0, 0)})], ready_a)
    drum = team.near("b", (-0.1, 0.14, 1.46))
    firing_b = act([(0, {}), (0.3, {"right": drum, "left": drum + V((0.12, 0.05, 0)), "chest": (16, 0, 0)}), (0.7, {}), (1, ready_b)], ready_b)
    push_a = {**ready_a, "right": team.near("a", (0.1, 0.55, 0.98)), "left": team.near("a", (0.3, 0.45, 1.1))}
    push_b = {**ready_b, "left": team.near("b", (-0.24, 0.14, 0.92)), "right": team.near("b", (-0.5, 0.22, 1.0)), "look": (0, 0, 0)}
    roll = even(step_of(r), 12)
    shots = [(0.2 + i * 0.09, 0.235 + i * 0.09) for i in range(7)]
    still = lambda t: {}  # noqa: E731
    kick = lambda t: shift(y=0.012 * abs(math.sin(t * 40)) if 0.18 < t < 0.85 else 0)  # noqa: E731
    save(
        "units/gatling-gun", team.rig,
        {
            "idle": (2.6, team.play(still, a=breathe(ready_a, {"look": (0, 0, 8)}), b=breathe(ready_b, {"chest": (1.5, 0, 2), "right": (0, 0, 0.012), "left": (0, 0, 0.012)}))),
            "walk": (0.95, team.play(lambda t: {f"wheel.{s}": spin(roll * t, "X", axle) for s in "RL"}, a=stride(push_a), b=stride(push_b, late=0.3))),
            "attack": (1.3, flashing(team.play(lambda t: {"gun": kick(t), "barrels": kick(t) @ spin(turns(t) / 3 * 2, "Y", breech), "crank": kick(t) @ spin(turns(t), "X", crank)}, a=firing_a, b=firing_b), team.rig, "gun", front, shots, along=(0, -1, 0))),
            "die": (1.4, team.play(lambda t: {k: spin(curve(t, (0.1, 0), (0.6, 13), (1, 11)), "Y", (0.6, 0, 0)) for k in ("gun", "barrels", "crank", "wheel.R", "wheel.L")}, a=fall(ready_a), b=fall(ready_b))),
        },
        limit=5200, info={"count": 2, "hit": 0.3, "space": 2.5},
    )


# ---- Machine gun ----


def machine_gun():
    """A water-cooled gun on a small wheeled mount with a shield. https://en.wikipedia.org/wiki/PM_M1910"""
    r, axle = 0.3, V((0, -0.05, 0.3))
    pivot, front = V((0, 0, 0.66)), V((0, -1.02, 0.66))
    team = Team(
        {"gun": bone(pivot), "mount": bone((0, 0, 0.2)), "wheel.R": bone((-0.33, -0.05, r)), "wheel.L": bone((0.33, -0.05, r)), "flash": flash_bone()},
        {"a": (0.02, 0.92, 0), "b": (0.72, 0.42, 38)},
    )
    team.dress("a", gunner_1940(1))
    team.dress("b", gunner_1940(0))
    paint, metal = olive(), S.gunmetal()
    for s, x in (("R", -0.33), ("L", 0.33)):
        spoked_wheel((x, -0.05, r), r, f"wheel.{s}", paint, 8, 0.07)
    tube([(-0.3, -0.05, r), (0.3, -0.05, r)], 0.035, metal, "mount", 7)
    lathe([(0.0, 0.3), (0.17, 0.3), (0.19, 0.38), (0.1, 0.46), (0.07, 0.58), (0, 0.58)], paint, "mount", 14)
    for x in (-0.12, 0.12):
        tube([(x, 0.0, 0.36), (x, 0.45, 0.3), (x * 1.0, 0.8, 0.1)], 0.026, metal, "mount", 6)
    tube([(-0.12, 0.8, 0.1), (0.12, 0.8, 0.1)], 0.026, metal, "mount", 6)
    # Ribbed water jacket, receiver, grips.
    lathe([(0, 0.0), (0.1, 0.0)] + [(0.1 if i % 2 else 0.115, 0.03 + i * 0.05) for i in range(15)] + [(0.085, 0.8), (0.05, 0.82), (0, 0.82)], paint, "gun", 14, (0, -0.12, 0.66), (0, -1, 0))
    lathe([(0, 0), (0.035, 0), (0.05, 0.06), (0.05, 0.1), (0, 0.1)], metal, "gun", 10, (0, -0.92, 0.66), (0, -1, 0))
    box((0.13, 0.42, 0.2), (0, 0.1, 0.655), metal, "gun", 0.015)
    for x in (-0.06, 0.06):
        tube([(x, 0.3, 0.58), (x, 0.38, 0.6), (x, 0.38, 0.74), (x, 0.3, 0.75)], 0.018, metal, "gun", 6)
    # Curved shield in the country's colours.
    w, h = 0.42, 0.34
    for k in (-1, 1):
        plate([(0.05, -h + 0.06), (w, -h + 0.02), (w, h - 0.12), (w - 0.14, h), (0.05, h)], 0.022, M.main_paint(), "gun", (0, -0.2, 0.76), (k, 0.22, 0), (0, 0.0, 1))
        plate([(w - 0.13, -h + 0.05), (w - 0.06, -h + 0.05), (w - 0.06, h - 0.07), (w - 0.13, h - 0.01)], 0.03, M.trim_paint(), "gun", (0, -0.202, 0.76), (k, 0.22, 0), (0, 0.0, 1))
    box((0.12, 0.03, 0.14), (0, -0.19, 1.03), M.main_paint(), "gun", 0.006)
    # Belt of cartridges out of an ammunition box beside the gun.
    box((0.17, 0.3, 0.22), (0.27, 0.24, 0.42), paint, "mount", 0.015)
    box((0.175, 0.06, 0.225), (0.27, 0.24, 0.42), M.trim_paint(), "mount", 0.006)
    tube([(0.27, 0.2, 0.52), (0.24, 0.14, 0.66), (0.15, 0.1, 0.71), (0.06, 0.08, 0.7)], 0.032, M.bronze("#d19a45"), "mount", 5)
    flash_shape(0.8)

    grips = {"right": team.near("a", (-0.06, 0.38, 0.68)), "left": team.near("a", (0.06, 0.38, 0.68))}
    ready_a = {**KNEEL, **grips, "look": (0, 0, 0), "chest": (10, 0, 0)}
    belt = team.near("b", (0.24, 0.16, 0.7))
    ready_b = {**KNEEL, "right": belt, "left": team.near("b", (0.36, 0.3, 0.56)), "look": (8, 0, 10), "chest": (16, 0, 0)}
    shake = lambda t: 0.012 * math.sin(t * 90) if 0.14 < t < 0.86 else 0  # noqa: E731
    gun = lambda t: spin(3 * math.sin(t * 7) if 0.14 < t < 0.86 else 0, "Z", pivot) @ shift(y=shake(t))  # noqa: E731
    sweep = lambda t: 4 * math.sin(math.pi * 2 * t)  # noqa: E731
    tilt = spin(17, "X", axle)
    drag = {"mount": tilt, "gun": tilt}
    push = {**STAND, "right": team.near("a", tilt @ V((-0.12, 0.8, 0.12))), "left": team.near("a", tilt @ V((0.12, 0.8, 0.12))), "chest": (44, 0, 0), "look": (4, 0, 0), "hips": (0, 0.12, -0.2)}
    carry = {**STAND, "right": (-0.16, -0.34, 1.12), "aim": (0.62, -0.75, 0.5), "left": (0.14, -0.34, 1.16), "look": (0, 0, -20)}
    roll = even(step_of(r), 8)
    shots = [(0.18 + i * 0.075, 0.21 + i * 0.075) for i in range(9)]
    held = lambda t, p: team.near("a", gun(t) @ V(p))  # noqa: E731
    save(
        "units/machine-gun", team.rig,
        {
            "idle": (2.8, team.play(lambda t: {"gun": spin(sweep(t), "Z", pivot)}, a=breathe({**ready_a, "right": lambda t: team.near("a", spin(sweep(t), "Z", pivot) @ V((-0.06, 0.38, 0.68))), "left": lambda t: team.near("a", spin(sweep(t), "Z", pivot) @ V((0.06, 0.38, 0.68)))}, {"look": (0, 0, 6)}), b=breathe(ready_b, {"look": (0, 0, 12)}))),
            "walk": (0.95, team.play(lambda t: {**drag, **{f"wheel.{s}": spin(roll * t, "X", axle) for s in "RL"}}, a=stride(push), b=stride(carry, late=0.3))),
            "attack": (1.3, flashing(team.play(lambda t: {"gun": gun(t)}, a=act([(0, {"right": lambda t: held(t, (-0.06, 0.38, 0.68)), "left": lambda t: held(t, (0.06, 0.38, 0.68))}), (0.3, {"chest": (14, 0, 0)}), (1, {"chest": (10, 0, 0)})], ready_a), b=act([(0, {}), (0.3, {"right": belt + V((0, 0, 0.06))}), (0.5, {"right": belt}), (0.7, {"right": belt + V((0, 0, 0.06))}), (1, ready_b)], ready_b)), team.rig, "gun", front, shots, along=(0, -1, 0))),
            "die": (1.3, team.play(lambda t: {"gun": spin(curve(t, (0.1, 0), (0.7, 16), (1, 15)), "X", pivot)}, a=fall(ready_a), b=fall(ready_b))),
        },
        limit=5200, info={"count": 2, "hit": 0.33, "space": 2.3},
    )


# ---- Field artillery ----


def shell(at, bones, direction=(0, 0, 1), size=1.0):
    s = size
    lathe([(0, 0), (0.055 * s, 0), (0.055 * s, 0.26 * s)], M.bronze("#d19a45"), bones, 10, at, direction)
    lathe([(0.053 * s, 0.26 * s), (0.053 * s, 0.33 * s), (0.034 * s, 0.43 * s), (0, 0.5 * s)], S.gunmetal(), bones, 10, at, direction)


def recoil(t, fire, far, back):
    """How far a barrel has slid back: a sharp kick, then a slow return."""
    return far * curve(t, (0, 0), (fire, 0), (fire + 0.035, 1), (fire + 0.08, 1), (back, 0), (1, 0))


def field_gun(name, build, pivot, slide, muzzle, team, axle, wheels, posts, fire=0.42, far=0.4, count=2, space=2.6, flash=1.6, up=0.0, walk=1.0, limit=5200, roll=0.0, hop=0.05, moving=None):
    """Saves a gun with a sliding barrel. posts: the poses of its two crew in each movement.

    slide: which way the barrel moves when it kicks. up: degrees the barrel tips down as the gun is lost.
    """
    build()
    flash_shape(flash)
    slide = V(slide)
    a, b = posts["a"], posts["b"]

    def firing(t):
        jump = shift(y=hop * curve(t, (0, 0), (fire, 0), (fire + 0.05, 1), (0.8, 0), (1, 0)))
        out = {k: jump for k in team.rig if "." not in k and k != "flash"}
        out.update({k: jump for k in wheels})
        out["barrel"] = jump @ shift(*(slide * recoil(t, fire, far, 0.75)))
        out["cradle"] = jump
        return out

    def lost(t):
        lean = spin(curve(t, (0.1, 0), (0.6, 9), (1, 8)), "Y", (wheels_x(team, wheels), 0, 0))
        drop = lean @ spin(curve(t, (0.15, 0), (0.7, up), (0.85, up * 0.92), (1, up)), "X", pivot)
        out = {k: lean for k in [*team.rig] if k.split(".")[0] not in team.at and k != "flash"}
        out["cradle"] = out["barrel"] = drop
        return out

    save(
        name, team.rig,
        {
            "idle": (2.8, team.play(lambda t: {}, a=breathe(a["ready"], {"look": (0, 0, 9), "chest": (1, 0, 1.5)}), b=breathe(b["ready"], {"look": (0, 0, -8), "chest": (1.4, 0, 2)}))),
            "walk": (walk, team.play(lambda t: {**(moving or {}), **{k: spin(roll * t, "X", axle) for k in wheels}}, a=stride(a["push"]), b=stride(b["push"], late=0.35))),
            "attack": (1.3, flashing(team.play(firing, a=act(a["fire"], a["ready"]), b=act(b["fire"], b["ready"])), team.rig, "cradle", muzzle, [(fire, fire + 0.07)], along=-slide)),
            "die": (1.4, team.play(lost, a=fall(a["ready"]), b=fall(b["ready"]))),
        },
        limit=limit, info={"count": count, "hit": fire, "space": space},
    )


def wheels_x(team, wheels):
    return max(V(team.rig[k][1]).x for k in wheels)


def artillery():
    """A quick-firing field gun of about 1900 with a shield. https://en.wikipedia.org/wiki/Canon_de_75_mod%C3%A8le_1897"""
    r, z = 0.56, 0.86
    axle, pivot = V((0, 0, r)), V((0, 0, z))
    team = Team(
        {"carriage": bone((0, 0.2, 0.4)), "cradle": bone(pivot, "carriage"), "barrel": bone((0, -0.3, z), "cradle"), "wheel.R": bone((-0.62, 0, r)), "wheel.L": bone((0.62, 0, r)), "flash": flash_bone()},
        {"a": (-0.42, 0.74, 0), "b": (0.5, 1.0, 16)},
    )

    def build():
        team.dress("a", gunner_1870(2, "#7a4a24", True))
        team.dress("b", gunner_1870(0, "#2c1d14", False))
        # A shell in the loader's hands.
        team.dress("b", lambda: shell(P.PALM_R + V((0.05, -0.04, -0.12)), "fore.R", (0, 0, 1), 0.95))
        paint, grey = M.main_paint(), M.surface("grey paint", "#7f8a90", 0.55, 0.15, scale=6, vary=0.2, bump=0.08, wear=0.7)
        for s, x in (("R", -0.62), ("L", 0.62)):
            spoked_wheel((x, 0, r), r, f"wheel.{s}", M.wood("#8a5a34"))
        tube([(-0.6, 0, r), (0.6, 0, r)], 0.05, grey, "carriage", 8)
        loft([((0, -0.12, 0.66), 0.17, 0.09, (0, 1, -0.4)), ((0, 0.6, 0.42), 0.12, 0.07, (0, 1, -0.4)), ((0, 1.42, 0.1), 0.08, 0.05, (0, 1, -0.4))], grey, "carriage", 8, power=5)
        box((0.24, 0.07, 0.3), (0, 1.44, 0.04), M.iron(), "carriage", 0.012, (20, 0, 0))
        # Recoil cradle under the barrel.
        box((0.17, 1.15, 0.13), (0, -0.22, z - 0.09), grey, "cradle", 0.02)
        lathe([(0, -0.62), (0.085, -0.62), (0.1, -0.55), (0.1, -0.2), (0.08, -0.1), (0.075, 0.6), (0.06, 1.2), (0.056, 1.36), (0.078, 1.38), (0.078, 1.46), (0.04, 1.47), (0.036, 1.3), (0, 1.3)], S.gunmetal(), "barrel", 14, (0, -0.04, z + 0.06), (0, -1, 0))
        box((0.23, 0.2, 0.22), (0, 0.5, z + 0.05), S.gunmetal(), "barrel", 0.025)
        # Shield in two halves, with its lower flap.
        for k in (-1, 1):
            plate([(0.1, -0.3), (0.5, -0.3), (0.5, 0.36), (0.4, 0.5), (0.1, 0.5)], 0.026, paint, "carriage", (0, -0.16, z), (k, 0, 0), (0, 0.16, 1))
            plate([(0.4, -0.29), (0.47, -0.29), (0.47, 0.36), (0.4, 0.44)], 0.036, M.trim_paint(), "carriage", (0, -0.162, z), (k, 0, 0), (0, 0.16, 1))
            lathe([(0, 0.05), (0.065, 0.045), (0.065, 0), (0, 0)], M.bronze(), "carriage", 10, (k * 0.25, 0.32, z - 0.08), (k, 0, 0))
        box((0.22, 0.03, 0.2), (0, -0.1, z + 0.38), paint, "carriage", 0.006, (-9, 0, 0))
        plate([(-0.44, -0.32), (0.44, -0.32), (0.5, 0), (-0.5, 0)], 0.024, paint, "carriage", (0, -0.21, z - 0.31), (1, 0, 0), (0, -0.1, 1))

    wheel = team.near("a", (-0.31, 0.38, z - 0.03))
    breech = team.near("b", (0.1, 0.72, z + 0.06))
    hold = {"right": (-0.09, -0.32, 1.12), "left": (0.13, -0.32, 1.14)}
    ready_a = {**KNEEL, "right": wheel + V((0, 0.02, -0.02)), "left": team.near("a", (-0.14, 0.52, z - 0.02)), "look": (0, 0, 0)}
    ready_b = {**STAND, **hold, "look": (6, 0, 0)}
    posts = {
        "a": {
            "ready": ready_a,
            "push": {**STAND, "right": team.near("a", (-0.42, 0.28, 0.98)), "left": team.near("a", (-0.16, 0.36, 0.98)), "chest": (20, 0, 0), "look": (0, 0, 0)},
            "fire": [(0, {}), (0.36, {"look": (0, 0, -10)}), (0.42, {}), (0.5, {"chest": (2, 0, 10), "look": (18, 0, 24), "left": (0.32, -0.3, 1.3), "right": (-0.32, -0.3, 1.3)}), (0.75, {}), (1, ready_a)],
        },
        "b": {
            "ready": ready_b,
            "push": {**ready_b, "left": team.near("b", (0.44, 0.26, 1.0)), "chest": (18, 0, 0), "look": (0, 0, 0)},
            "fire": [(0, {}), (0.2, {"right": breech + V((-0.02, 0.12, 0)), "left": breech + V((0.14, 0.12, 0)), "chest": (22, 0, 0)}), (0.34, {"right": (-0.24, -0.1, 1.3), "left": (0.22, -0.1, 1.3), "chest": (0, 0, -10), "look": (10, 0, -10)}), (0.7, {}), (1, ready_b)],
        },
    }
    field_gun("units/artillery", build, pivot, (0, 1, 0), (0, -1.5, z + 0.06), team, axle, ["wheel.R", "wheel.L"], posts, up=10, roll=even(step_of(r), 12), far=0.36)


def tilted(p, degrees, pivot):
    """Where a point of a level barrel is once the barrel is raised."""
    return spin(-degrees, "X", pivot) @ V(p)


def howitzer():
    """A heavy howitzer of the 1940s with its two trails spread. https://en.wikipedia.org/wiki/M114_155_mm_howitzer"""
    r, z, high = 0.5, 0.98, 30
    axle, pivot = V((0, 0, r)), V((0, 0.05, z))
    team = Team(
        {"carriage": bone((0, 0.2, 0.4)), "cradle": bone(pivot, "carriage"), "barrel": bone((0, -0.3, z), "cradle"), "wheel.R": bone((-0.72, 0, r)), "wheel.L": bone((0.72, 0, r)), "trail.R": bone((-0.3, 0.08, 0.46), "carriage"), "trail.L": bone((0.3, 0.08, 0.46), "carriage"), "pile": bone((0.75, 0.66, 0)), "flash": flash_bone()},
        {"a": (-0.58, 0.86, 0), "b": (0.22, 1.72, 10)},
    )
    raised = lambda p: tilted(p, high, pivot)  # noqa: E731
    back = raised(V(pivot) + V((0, 1, 0))) - V(pivot)

    def build():
        team.dress("a", gunner_1940(2))
        team.dress("b", gunner_1940(1))
        team.dress("b", lambda: shell(P.PALM_R + V((0.12, -0.05, -0.16)), "fore.R", (0, 0, 1), 1.35))
        paint, main = olive(), M.main_paint()
        for s, x in (("R", -0.72), ("L", 0.72)):
            tyre_wheel((x, 0, r), r, f"wheel.{s}", 0.26, main)
        box((1.2, 0.2, 0.2), (0, 0, r), paint, "carriage", 0.03)
        lathe([(0, 0), (0.3, 0), (0.26, 0.14), (0, 0.16)], paint, "carriage", 16, (0, 0.05, 0.58))
        for s, k in (("R", -1), ("L", 1)):
            trail = f"trail.{s}"
            loft([((k * 0.3, 0.08, 0.46), 0.1, 0.1, (k * 0.3, 1, -0.1)), ((k * 0.55, 1.0, 0.3), 0.085, 0.085, (k * 0.3, 1, -0.1)), ((k * 0.82, 1.95, 0.16), 0.07, 0.07, (k * 0.3, 1, -0.1))], main, trail, 8, power=5)
            box((0.3, 0.07, 0.34), (k * 0.84, 1.98, 0.08), M.iron(), trail, 0.015, (15, 0, k * -16))
            tube([(k * 0.55, 1.0, 0.44), (k * 0.6, 1.2, 0.41)], 0.03, S.gunmetal(), trail, 6)
            plate([(-0.24, 0.55), (0.28, 0.55), (0.1, z + 0.1), (-0.12, z + 0.1)], 0.06, paint, "carriage", (k * 0.2, 0.05, 0), (0, 1, 0))
            # Small sloping shields, one each side of the barrel.
            plate([(0.22, -0.28), (0.66, -0.2), (0.62, 0.32), (0.22, 0.42)], 0.03, main, "carriage", (0, -0.3, z), (k, 0.18, 0), (0, 0.28, 1))
            plate([(0.52, -0.21), (0.6, -0.2), (0.57, 0.33), (0.5, 0.35)], 0.042, M.trim_paint(), "carriage", (0, -0.303, z), (k, 0.18, 0), (0, 0.28, 1))
        axis = raised(V(pivot) + V((0, -1, 0))) - V(pivot)
        middle = V(pivot) + V((0, 0, 0.07))
        side = V((0, axis.z, -axis.y))
        for off, rad, a, b in ((-0.13, 0.085, -0.45, 0.75), (0.16, 0.06, -0.35, 0.6)):
            tube([middle + axis * a + side * off, middle + axis * b + side * off], rad, paint, "cradle", 10)
        for d in (-0.3, 0.55):
            box((0.24, 0.1, 0.42), middle + axis * d + side * 0.01, paint, "cradle", 0.02, (-high, 0, 0))
        lathe([(0, -0.72), (0.13, -0.72), (0.15, -0.66), (0.15, -0.35), (0.115, -0.25), (0.105, 0.7), (0.088, 1.5), (0.086, 1.62), (0.115, 1.64), (0.115, 1.74), (0.06, 1.75), (0.055, 1.6), (0, 1.6)], S.gunmetal(), "barrel", 16, middle, axis)
        lathe([(0.107, 1.12), (0.112, 1.13), (0.108, 1.3), (0.1, 1.3)], M.trim_paint(), "barrel", 16, middle, axis)
        box((0.34, 0.24, 0.32), middle - axis * 0.68, S.gunmetal(), "barrel", 0.03, (-high, 0, 0))
        # Shells and boxes on the ground.
        for i in range(3):
            shell((0.62 + i * 0.13, 0.62 + (i % 2) * 0.1, -0.02), "pile", (0, 0, 1), 1.2)

    muzzle = V(pivot) + V((0, 0, 0.07)) - back * 1.75
    breech = V(pivot) + V((0, 0, 0.07)) + back * 0.9
    wheel = team.near("a", (-0.3, 0.42, z))
    ready_a = {**STAND, "right": wheel + V((-0.06, 0, 0.02)), "left": team.near("a", (-0.22, 0.42, z - 0.1)), "look": (0, 0, -6), "chest": (12, 0, 0)}
    ready_b = {**STAND, "right": (-0.14, -0.32, 1.08), "left": (0.15, -0.34, 1.14), "look": (4, 0, 0)}
    load = team.near("b", breech)
    posts = {
        "a": {
            "ready": ready_a,
            "push": {**ready_a, "right": team.near("a", (-0.6, 0.34, 1.0)), "left": team.near("a", (-0.34, 0.4, 1.05)), "chest": (20, 0, 0)},
            "fire": [(0, {}), (0.34, {}), (0.42, {"look": (10, 0, 20)}), (0.52, {"chest": (4, 0, 12), "look": (24, 0, 26), "left": (0.32, -0.3, 1.6), "right": (-0.32, -0.3, 1.6)}), (0.76, {}), (1, ready_a)],
        },
        "b": {
            "ready": ready_b,
            "push": {**ready_b, "root": (0.75, -0.5, 0)},
            "fire": [(0, {}), (0.2, {"right": load + V((-0.08, 0.12, 0.0)), "left": load + V((0.12, 0.12, 0.0)), "hips": (0, -0.16, -0.08), "foot_L": (0.15, -0.34, 0), "chest": (24, 0, 0)}), (0.36, {**ready_b, "right": (-0.17, -0.36, 1.36), "left": (0.17, -0.36, 1.42), "chest": (0, 0, 8), "look": (14, 0, 10)}), (0.62, {}), (1, ready_b)],
        },
    }
    # On the move the trails are closed and lifted, and the shells stay behind.
    lift = spin(5, "X", pivot)
    closed = {"pile": shift(z=-2), **{f"trail.{s}": lift @ spin(k * 14, "Z", (k * 0.3, 0.08, 0)) for s, k in (("R", -1), ("L", 1))}}
    field_gun("units/howitzer", build, pivot, back, muzzle, team, axle, ["wheel.R", "wheel.L"], posts, up=high * 0.85, roll=72 * 2, far=0.42, count=1, flash=1.9, moving=closed)


# ---- Anti-air gun ----


def anti_air_gun():
    """A twin 40 mm gun of the 1940s on a wheeled platform. https://en.wikipedia.org/wiki/Bofors_40_mm_Automatic_Gun_L/60"""
    r, floor = 0.34, 0.56
    pivot = V((0, 0.05, 1.42))
    front, back = V((0, -0.85, r)), V((0, 0.85, r))
    team = Team(
        {"base": bone((0, 0, 0.3)), "jacks": bone((0, 0, 0.4)), "cradle": bone(pivot, "base"), "barrel.R": bone((-0.15, -0.4, 1.42), "cradle"), "barrel.L": bone((0.15, -0.4, 1.42), "cradle"), "wheels.A": bone(front), "wheels.B": bone(back), "flash": flash_bone(), "flash2": flash_bone(C.FLASH + V((1, 0, 0)))},
        {"a": (-0.58, 0.34, 0, floor), "b": (0.42, 0.78, 10, floor)},
    )
    team.dress("a", gunner_1940(0))
    team.dress("b", gunner_1940(3))
    paint, main, metal = olive(), M.main_paint(), S.gunmetal()
    for name, c in (("wheels.A", front), ("wheels.B", back)):
        for x in (-0.72, 0.72):
            tyre_wheel(c + V((x, 0, 0)), r, name, 0.2, paint)
        tube([c + V((-0.7, 0, 0)), c + V((0.7, 0, 0))], 0.05, metal, "base", 7)
    # Chassis, arms with jacks, deck and rail.
    box((0.34, 2.3, 0.18), (0, 0, 0.42), paint, "base", 0.03)
    for k in (-1, 1):
        box((0.75, 0.2, 0.13), (k * 0.52, 0, 0.42), paint, "base", 0.025)
        tube([(k * 0.86, 0, 0.5), (k * 0.86, 0, -0.02)], 0.045, metal, "jacks", 7)
        lathe([(0, 0), (0.15, 0), (0.12, 0.05), (0, 0.06)], metal, "jacks", 10, (k * 0.86, 0, -0.03))
    lathe([(0, 0), (0.86, 0), (0.86, 0.05), (0, 0.05)], main, "base", 20, (0, 0.22, floor - 0.05), smooth=False)
    lathe([(0, 0.05), (0.66, 0.05), (0.64, 0.062), (0, 0.062)], M.surface("deck", "#5f5f52", 0.7, 0.3, scale=14, vary=0.25, bump=0.5, wear=0.6), "base", 20, (0, 0.22, floor - 0.05), smooth=False)
    lathe([(0.8, 0.052), (0.862, 0.052), (0.866, -0.005), (0.862, -0.005)], M.trim_paint(), "base", 20, (0, 0.22, floor - 0.05), smooth=False)
    # Gun mount, seat and sights.
    lathe([(0, 0), (0.28, 0), (0.24, 0.2), (0.2, 0.4), (0, 0.4)], paint, "base", 12, (0, 0.05, floor))
    for k in (-1, 1):
        plate([(-0.24, floor + 0.3), (0.24, floor + 0.3), (0.11, 1.5), (-0.11, 1.5)], 0.06, paint, "base", (k * 0.29, 0.05, 0), (0, 1, 0))
        # The shield, tall either side of the barrels.
        plate([(0.29, -0.5), (0.74, -0.42), (0.74, 0.12), (0.6, 0.3), (0.29, 0.3)], 0.03, main, "base", (0, -0.36, 1.38), (k, 0.12, 0), (0, 0.14, 1))
        plate([(0.62, -0.42), (0.7, -0.41), (0.7, 0.13), (0.62, 0.22)], 0.042, M.trim_paint(), "base", (0, -0.362, 1.38), (k, 0.12, 0), (0, 0.14, 1))
    lathe([(0, 0), (0.17, 0.01), (0.18, 0.05), (0, 0.05)], M.leather("#4a2f1d"), "base", 10, (-0.58, 0.4, floor + 0.32))
    tube([(-0.58, 0.4, floor), (-0.58, 0.4, floor + 0.33)], 0.04, metal, "base", 6)
    lathe([(0.1, 0), (0.125, 0), (0.125, 0.02), (0.1, 0.02), (0.1, 0)], metal, "base", 12, (-0.42, -0.05, 1.42), (0.2, 1, 0.2))
    # Two guns with their clips of shells standing on top, and wide flash cones.
    box((0.5, 0.62, 0.24), pivot + V((0, 0.08, 0)), paint, "cradle", 0.03)
    for s, x in (("R", -0.15), ("L", 0.15)):
        box((0.17, 0.42, 0.24), pivot + V((x, 0.4, 0.02)), metal, "cradle", 0.02)
        for i in range(3):
            tube([pivot + V((x, 0.28 + i * 0.09, 0.12)), pivot + V((x, 0.28 + i * 0.09, 0.3)), pivot + V((x, 0.28 + i * 0.09, 0.4))], [0.036, 0.036, 0.008], M.bronze("#d19a45"), "cradle", 6)
        lathe([(0, 0), (0.075, 0), (0.075, 0.5), (0.05, 0.52), (0.042, 1.3), (0.05, 1.32), (0.095, 1.55), (0.07, 1.55), (0.03, 1.36), (0, 1.36)], metal, f"barrel.{s}", 12, pivot + V((x, -0.2, 0)), (0, -1, 0))
        lathe([(0.066, 0), (0.088, 0.02), (0.088, 0.3), (0.066, 0.32)], M.steel("#8f969d"), f"barrel.{s}", 10, pivot + V((x, -0.48, 0)), (0, -1, 0))
    flash_shape(1.1)
    flash_shape(1.1, "flash2", C.FLASH + V((1, 0, 0)))

    raise_ = lambda t: curve(t, (0, 42), (0.24, 14), (0.8, 14), (1, 42))  # noqa: E731
    beats = [0.3 + i * 0.075 for i in range(6)]
    slam = lambda t, own: 0.13 * max([curve(t, (b, 0), (b + 0.025, 1), (b + 0.1, 0)) for b in own])  # noqa: E731

    def aimed(angle, right=0.0, left=0.0):
        d = spin(-angle, "X", pivot)
        return {"cradle": d, "barrel.R": d @ shift(y=right), "barrel.L": d @ shift(y=left)}

    wheel = team.near("a", (-0.42, 0.0, 1.42))
    ready_a = {**ELBOWS, "hips": (0, 0.06, -0.5), "foot_R": (-0.14, -0.4, 0.0), "foot_L": (0.14, -0.4, 0.0), "chest": (10, 0, 0), "right": wheel + V((-0.1, 0.02, 0)), "left": wheel + V((0.1, 0.02, 0)), "look": (-10, 0, -4)}
    ready_b = {**STAND, "right": (-0.13, -0.34, 1.1), "left": (0.13, -0.34, 1.1), "look": (-6, 0, 6)}
    top = team.near("b", spin(-14, "X", pivot) @ (pivot + V((0.15, 0.42, 0.34))))
    load = {"right": top, "left": top + V((0.14, 0.08, 0)), "chest": (14, 0, 0)}
    away = {"right": (-0.2, -0.2, 1.24), "left": (0.2, -0.2, 1.24), "chest": (4, 0, 8)}
    ride = {**ready_b, "right": (-0.28, -0.1, 1.0), "left": team.near("b", (0.32, 0.3, 1.36))}
    roll = 72 * 4 / 2
    body = team.play(lambda t: aimed(raise_(t), slam(t, beats[::2]), slam(t, beats[1::2])), a=act([(0, {}), (0.24, {"look": (6, 0, -4), "chest": (14, 0, 0)}), (0.8, {}), (1, ready_a)], ready_a), b=act([(0, {}), (0.26, load), (0.42, away), (0.56, load), (0.7, away), (1, ready_b)], ready_b))
    fired = flashing(body, team.rig, "cradle", pivot + V((-0.15, -1.75, 0)), [(b, b + 0.035) for b in beats[::2]], along=(0, -1, 0))
    fired = flashing(fired, team.rig, "cradle", pivot + V((0.15, -1.75, 0)), [(b, b + 0.035) for b in beats[1::2]], "flash2", C.FLASH + V((1, 0, 0)), (0, -1, 0))
    search = lambda t: 42 + 8 * math.sin(math.tau * t)  # noqa: E731
    save(
        "units/anti-air-gun", team.rig,
        {
            "idle": (3.0, team.play(lambda t: aimed(search(t)), a=breathe(ready_a, {"look": (-6, 0, 0)}), b=breathe(ready_b, {"look": (0, 0, 14), "chest": (1.4, 0, 2)}))),
            "walk": (1.0, team.play(lambda t: {**aimed(20), "jacks": shift(z=0.26), "wheels.A": spin(roll * t, "X", front), "wheels.B": spin(roll * t, "X", back)}, a=breathe(ready_a, {"hips": (0, 0, 0.012)}), b=breathe(ride, {"hips": (0, 0, 0.015)}))),
            "attack": (1.3, fired),
            "die": (1.4, team.play(lambda t: aimed(curve(t, (0.1, 42), (0.6, -16), (0.75, -12), (1, -14))), a=off_edge(fall(ready_a), floor, 0.7), b=off_edge(fall(ready_b), floor, 0.45))),
        },
        limit=4700, info={"count": 1, "hit": 0.31},
    )


# ---- Railgun ----


def railgun_battery():
    """A gun that throws shells with electricity, on a self-driving carriage. https://en.wikipedia.org/wiki/Railgun"""
    r = 0.36
    pivot = V((0, 0.35, 1.22))
    axles = {"wheels.A": V((0, -0.85, r)), "wheels.B": V((0, 0.0, r)), "wheels.C": V((0, 0.85, r))}
    team = Team(
        {"hull": bone((0, 0, 0.4)), "cradle": bone(pivot, "hull"), "barrel": bone((0, -0.4, 1.22), "cradle"), **{k: bone(v) for k, v in axles.items()}, "flash": flash_bone()},
        {"a": (-1.12, 0.95, -14), "b": (1.12, 0.6, 12)},
    )
    team.dress("a", technician(0))
    team.dress("b", technician(1))
    main, metal, light = M.main_paint(), S.gunmetal(), S.glow()
    pale = M.surface("suit panels", "#a9afb5", 0.45, 0.2, scale=6, vary=0.15, bump=0.08, wear=0.6)
    for name, c in axles.items():
        for x in (-0.62, 0.62):
            tyre_wheel(c + V((x, 0, 0)), r, name, 0.24, pale)
            lathe([(r * 0.3, 0), (r * 0.42, 0.012), (r * 0.42, -0.012), (r * 0.3, 0)], light, name, 12, c + V((math.copysign(0.725, x), 0, 0)), (1, 0, 0))
    # Low wedge-shaped hull.
    loft([((0, -1.42, 0.5), 0.36, 0.08, (0, 1, 0)), ((0, -1.15, 0.55), 0.46, 0.17, (0, 1, 0)), ((0, 0.9, 0.58), 0.48, 0.2, (0, 1, 0)), ((0, 1.35, 0.6), 0.42, 0.15, (0, 1, 0))], main, "hull", 12, smooth=False, power=6)
    for k in (-1, 1):
        box((0.3, 2.35, 0.06), (k * 0.6, 0.0, 0.79), pale, "hull", 0.02)
        box((0.06, 2.0, 0.07), (k * 0.73, 0.0, 0.795), M.trim_paint(), "hull", 0.015)
        box((0.1, 0.03, 0.06), (k * 0.26, -1.38, 0.55), light, "hull", 0.01)
        # Banks of capacitors at the back.
        for i in range(3):
            lathe([(0, 0), (0.1, 0), (0.1, 0.3), (0.08, 0.34), (0, 0.34)], pale, "hull", 10, (k * 0.32, 0.62 + i * 0.25, 0.76))
            lathe([(0.103, 0.2), (0.106, 0.21), (0.106, 0.25), (0.103, 0.26)], light, "hull", 10, (k * 0.32, 0.62 + i * 0.25, 0.76))
        plate([(-0.34, 0.76), (0.34, 0.76), (0.16, 1.36), (-0.14, 1.36)], 0.08, metal, "hull", (k * 0.25, 0.35, 0), (0, 1, 0))
        lathe([(0, 0), (0.11, 0), (0.09, 0.05), (0, 0.05)], M.trim_paint(), "hull", 12, (k * 0.29, 0.36, 1.22), (k, 0, 0))
    # Hatch, vents and a stripe on the nose.
    box((0.4, 0.34, 0.04), (0, -0.62, 0.755), pale, "hull", 0.015)
    for i in range(3):
        box((0.34, 0.035, 0.04), (0, -0.33 + i * 0.075, 0.76), metal, "hull", 0.006)
    box((0.66, 0.09, 0.03), (0, -1.0, 0.738), M.trim_paint(), "hull", 0.006, (4, 0, 0))
    lathe([(0, 0), (0.42, 0), (0.38, 0.08), (0, 0.08)], metal, "hull", 16, (0, 0.35, 0.75))
    # Breech, two long rails and the coils round them.
    box((0.38, 0.85, 0.38), pivot + V((0, 0.2, 0)), main, "cradle", 0.05)
    box((0.26, 0.2, 0.26), pivot + V((0, 0.7, 0)), metal, "cradle", 0.03)
    for i in range(3):
        box((0.4, 0.05, 0.1), pivot + V((0, 0.0 + i * 0.14, 0.19)), metal, "cradle", 0.01)
    for z in (-0.105, 0.105):
        box((0.2, 2.35, 0.085), pivot + V((0, -1.3, z)), metal, "barrel", 0.02)
    box((0.07, 2.2, 0.13), pivot + V((0, -1.25, 0)), light, "barrel", 0.0)
    for i in range(6):
        box((0.27, 0.12, 0.35), pivot + V((0, -0.4 - i * 0.36, 0)), pale if i % 2 else main, "barrel", 0.03)
    box((0.3, 0.16, 0.38), pivot + V((0, -2.42, 0)), M.trim_paint(), "barrel", 0.04)
    # Each crew member works from a tablet.
    for who in "ab":
        team.dress(who, lambda: (box((0.3, 0.04, 0.21), P.PALM_L + V((-0.02, -0.06, 0.03)), metal, "fore.L", 0.012, (50, 0, 0)), box((0.25, 0.02, 0.165), P.PALM_L + V((-0.02, -0.055, 0.052)), light, "fore.L", 0.0, (50, 0, 0))))
    flash_shape(2.2, colour="#a8f0ff")

    def aimed(angle, back=0.0):
        d = spin(-angle, "X", pivot)
        return {"cradle": d, "barrel": d @ shift(y=back)}

    high, fire = 13, 0.46
    rest = {**STAND, "left": (0.12, -0.34, 1.18), "right": (-0.06, -0.38, 1.24), "look": (14, 0, 0)}
    ready_a, ready_b = {**rest}, {**rest, "foot_R": (-0.15, -0.1, 0), "foot_L": (0.15, 0.1, 0)}
    cover = {"chest": (22, 0, 0), "hips": (0, 0.04, -0.2), "look": (26, 0, 10), "right": (-0.36, -0.42, 1.42)}
    tap = {"right": (0.02, -0.39, 1.22)}
    roll = 72 * 3
    settle_ = lambda t: 0.09 * curve(t, (0, 0), (fire, 0), (fire + 0.05, 1), (0.8, 0), (1, 0))  # noqa: E731

    def firing(t):
        jolt = shift(y=settle_(t))
        out = {k: jolt @ m for k, m in aimed(high + 5 * curve(t, (0, 0), (0.2, 1), (0.75, 1), (1, 0)), recoil(t, fire, 0.42, 0.8)).items()}
        return {**out, "hull": jolt, **{k: jolt for k in axles}}

    raised = lambda p: spin(-(high + 5), "X", pivot) @ V(p)  # noqa: E731
    nose = raised(pivot + V((0, -2.5, 0)))
    save(
        "units/railgun-battery", team.rig,
        {
            "idle": (3.0, team.play(lambda t: aimed(high + 2 * math.sin(math.tau * t)), a=breathe(ready_a, {"right": (0.05, 0, 0.01), "look": (4, 0, 8)}), b=breathe(ready_b, {"right": (-0.04, 0, 0.01), "look": (0, 0, -8)}))),
            "walk": (1.0, team.play(lambda t: {**aimed(6), **{k: spin(roll * t, "X", c) for k, c in axles.items()}}, a=stride(ready_a), b=stride(ready_b, late=0.4))),
            "attack": (1.3, flashing(team.play(firing, a=act([(0, {}), (0.2, tap), (0.4, cover), (0.62, cover), (1, ready_a)], ready_a), b=act([(0, {}), (0.14, tap), (0.4, cover), (0.6, cover), (1, ready_b)], ready_b)), team.rig, "hull", nose, [(fire, fire + 0.08)], along=nose - pivot)),
            "die": (1.4, team.play(lambda t: aimed(curve(t, (0.1, high), (0.6, -13), (0.75, -9), (1, -11))), a=fall(ready_a), b=fall(ready_b))),
        },
        limit=5200, info={"count": 1, "hit": fire},
    )


# ---- Drones ----


def drone_squad():
    """An operator with two armed drones in the air."""
    homes = {"p": V((-0.78, 0.3, 1.95)), "q": V((0.8, 0.55, 2.3))}
    corners = [(k * 0.36, j * 0.34) for k in (-1, 1) for j in (-1, 1)]
    other = C.FLASH + V((1, 0, 0))
    bones = {"flash": flash_bone(), "flash2": flash_bone(other)}
    for n, home in homes.items():
        bones[n] = bone(home)
        for i, (x, y) in enumerate(corners):
            bones[f"{n}.rotor{i}"] = bone(home + V((x, y, 0.1)), n)
    team = Team(bones, {"a": (0, -0.4, 0)})
    team.dress("a", technician(2))
    main, metal, light = M.main_paint(), S.gunmetal(), S.glow()
    # Control tablet and an aerial on the back.
    team.dress("a", lambda: (box((0.36, 0.04, 0.24), P.PALM_L + V((-0.12, -0.06, 0.03)), metal, "fore.L", 0.012, (50, 0, 0)), box((0.3, 0.02, 0.19), P.PALM_L + V((-0.12, -0.055, 0.052)), light, "fore.L", 0.0, (50, 0, 0)), tube([(0.1, 0.24, 1.5), (0.1, 0.27, 2.02)], [0.014, 0.008], metal, "chest", 5), ball(0.028, (0.1, 0.27, 2.03), light, "chest", 1)))
    for n, h in homes.items():
        loft([(h + V((0, -0.34, -0.01)), 0.07, 0.04, (0, 1, 0)), (h + V((0, -0.22, 0.01)), 0.15, 0.085, (0, 1, 0)), (h + V((0, 0.05, 0.02)), 0.17, 0.1, (0, 1, 0)), (h + V((0, 0.32, 0.03)), 0.08, 0.05, (0, 1, 0))], main, n, 10, power=2.6)
        box((0.07, 0.5, 0.03), h + V((0, 0.03, 0.118)), M.trim_paint(), n, 0.008)
        ball((0.06, 0.05, 0.05), h + V((0, -0.32, -0.03)), light, n, 1)
        for i, (x, y) in enumerate(corners):
            c = h + V((x, y, 0.06))
            tube([h + V((x * 0.3, y * 0.4, 0.02)), c], [0.035, 0.028], metal, n, 6)
            tube([c + V((0, 0, -0.05)), c + V((0, 0, 0.04))], 0.042, metal, n, 8)
            # A guard ring round each rotor.
            lathe([(0.225, -0.018), (0.25, -0.018), (0.25, 0.024), (0.225, 0.024), (0.225, -0.018)], main, n, 14, c + V((0, 0, 0.03)), smooth=False)
            for a in (0, 90):
                d = V((math.cos(math.radians(a + i * 30)), math.sin(math.radians(a + i * 30)), 0))
                plate([(-0.215, -0.022), (0.215, -0.022), (0.215, 0.022), (-0.215, 0.022)], 0.01, metal, f"{n}.rotor{i}", c + V((0, 0, 0.055)), d, V((0, 0, 1)).cross(d), 0.0)
        for x in (-0.1, 0.1):
            tube([h + V((x, 0.12, -0.12)), h + V((x, -0.42, -0.13))], [0.032, 0.022], metal, n, 7)
        box((0.26, 0.2, 0.09), h + V((0, 0.0, -0.1)), metal, n, 0.015)
    flash_shape(0.7, colour="#a8f0ff")
    flash_shape(0.7, "flash2", other, "#a8f0ff")

    def flown(moves, seconds):
        """moves: a function from the time and the drone's name to its tilt, turn and shift from home."""
        turns = round(seconds * 30 * 50 / 90) * 90

        def at(t):
            out = {}
            for n, h in homes.items():
                pitch, bank, yaw, by, power = moves(t, n)
                d = shift(*by) @ spin(yaw, "Z", h) @ spin(pitch, "X", h) @ spin(bank, "Y", h)
                out[n] = d
                for i, (x, y) in enumerate(corners):
                    out[f"{n}.rotor{i}"] = d @ spin((-1) ** i * turns * power, "Z", h + V((x, y, 0)))
            return out

        return at

    def hover(t, n):
        a = math.tau * (t + (0.35 if n == "q" else 0))
        return 0, 4 * math.sin(a), 6 * math.cos(a), (0.05 * math.sin(a), 0.0, 0.07 * math.cos(a)), t

    def cruise(t, n):
        a = math.tau * (t + (0.35 if n == "q" else 0))
        return 14, 3 * math.sin(a), 0, (0, -0.12, 0.05 * math.cos(a)), t

    def strike(t, n):
        lag = 0.0 if n == "p" else 0.06
        k = curve(t, (0, 0), (0.24 + lag, 1), (0.72 + lag, 1), (1, 0))
        a = math.tau * (0.35 if n == "q" else 0)
        still = hover(0, n)
        shake = 0.015 * math.sin(t * 95) if 0.28 < t < 0.76 else 0
        return 20 * k, still[1] * (1 - k), still[2] * (1 - k), (0.05 * math.sin(a), -0.35 * k + shake, 0.07 * math.cos(a) - 0.12 * k), t

    def crash(t, n):
        lag = 0.0 if n == "p" else 0.14
        u = max(0.0, t - 0.08 - lag)
        ground = homes[n].z - 0.19
        drop = min(ground, ground * (u / 0.55) ** 2)
        k = drop / ground
        # Tumbles down and comes to rest tilted on two of its rings.
        return -14 * k + 60 * math.sin(math.pi * k), (24 if n == "p" else -20) * k, 150 * k, ((-0.4 if n == "p" else 0.4) * k, -0.1 * k, 0.07 * math.cos(math.tau * (0.35 if n == "q" else 0)) * (1 - k) - drop + 0.1 * k), curve(t, (0, 0), (0.6, 0.3), (1, 0.3))

    ready = {**STAND, "left": (0.17, -0.34, 1.2), "right": (-0.13, -0.36, 1.22), "look": (6, 0, 0)}
    point = {"right": (-0.24, -0.5, 1.56), "look": (-4, 0, 0), "chest": (6, 0, 14)}
    down = [V((x, -0.45, -0.13)) for x in (-0.1, 0.1)]
    volley = team.play(flown(strike, 1.3), a=act([(0, {}), (0.22, point), (0.7, point), (1, ready)], ready))
    shots = [(0.3 + i * 0.08, 0.335 + i * 0.08) for i in range(6)]
    volley = flashing(volley, team.rig, "p", homes["p"] + down[0], shots, along=(0, -1, 0))
    volley = flashing(volley, team.rig, "q", homes["q"] + down[1], [(a + 0.04, b + 0.04) for a, b in shots], "flash2", other, (0, -1, 0))
    save(
        "units/drone-squad", team.rig,
        {
            "idle": (2.8, team.play(flown(hover, 2.8), a=breathe(ready, {"look": (4, 0, 10), "right": (0.03, 0, 0.01)}))),
            "walk": (0.95, team.play(flown(cruise, 0.95), a=stride(ready))),
            "attack": (1.3, volley),
            "die": (1.5, team.play(flown(crash, 1.5), a=fall(ready))),
        },
        limit=5200, info={"count": 2, "hit": 0.38, "space": 2.7},
    )


ALL = {
    "units/gatling-gun": gatling_gun,
    "units/machine-gun": machine_gun,
    "units/artillery": artillery,
    "units/howitzer": howitzer,
    "units/anti-air-gun": anti_air_gun,
    "units/railgun-battery": railgun_battery,
    "units/drone-squad": drone_squad,
}
