"""Foot soldiers and civilians from the Ancient to the Renaissance Era. The warrior is in units_ancient.py.

Worked from museum pieces and old pictures, listed here once:
- Spearman: Greek hoplite, https://en.wikipedia.org/wiki/Hoplite
- Swordsman: Roman legionary, https://en.wikipedia.org/wiki/Lorica_segmentata and https://en.wikipedia.org/wiki/Scutum
- Archer: composite bow, https://en.wikipedia.org/wiki/Composite_bow
- Scout: traveller's hat, https://en.wikipedia.org/wiki/Petasos
- Pikeman: https://en.wikipedia.org/wiki/Pike_(weapon) and https://en.wikipedia.org/wiki/Kettle_hat
- Crossbowman: https://en.wikipedia.org/wiki/Pavise
- Musketeer: https://en.wikipedia.org/wiki/Matchlock and https://en.wikipedia.org/wiki/Bandolier
"""
import math

import early_common as E
import materials as M
import people as P
from early_common import L, R, UP, held, smooth
from kit import V, ball, blob, box, group, lathe, loft, moved, plate, save, tube
from mathutils import Matrix

BREATHE = {"chest": (1.6, 0, 1.5), "hips": (0, 0, 0.008), "hand_R": (0, 0, 0.012), "hand_L": (0, 0, 0.012)}
STANCE = {"foot_R": (-0.16, 0.14, 0), "foot_L": (0.15, -0.12, 0), "hips": (0, 0, -0.04)}


show = E.shown((0, 0, 1.0), 1.35)


def soldier(name, idle, attack, hit, count=4, space=1.25, walk=None, step=None, rig=P.RIG, wrap=None, seconds=1.1, limit=3600):
    """Saves a soldier. wrap(movement, clip) may add to what a movement does."""
    clips = {
        "idle": (2.6, P.wave(idle, BREATHE, rig)),
        "walk": (0.9, P.march(walk or idle, rig=rig, **(step or {}))),
        "attack": (seconds, E.strike(attack, idle, rig)),
        "die": (1.3, P.fall(idle, rig)),
    }
    if wrap:
        clips = {k: (s, wrap(f, k)) for k, (s, f) in clips.items()}
    save(f"units/{name}", rig, clips, limit=limit, info={"count": count, "hit": hit, "space": space})


# ---- Ancient and Classical ----


def scout():
    P.body(2, legs=M.linen("#7d6a4c"), boots=M.leather("#5f3d22"), sleeves=M.linen("#c9b78e"), hair="#4a2f1b")
    E.tunic(M.linen("#c2ab7c"), 0.62, 1.2, M.leather("#4b2f1c"))
    P.cloak(M.main_cloth(), 0.5)
    # The cloak runs over the shoulders and is pinned at the front.
    loft([((0, 0.0, 1.37), 0.29, 0.21), ((0, 0.0, 1.46), 0.25, 0.185), ((0, 0.01, 1.52), 0.14, 0.13), ((0, 0.0, 1.565), 0.068, 0.072)], M.main_cloth(), ["chest"], 14, caps=False)
    ball((0.03, 0.018, 0.03), (0.05, -0.205, 1.42), M.gold(), "chest", 1)
    felt = M.surface("felt", "#a5804f", 0.95, scale=8, vary=0.2, bump=0.3, wear=0.5)
    E.bowl(felt, 1.8, 0.15, 0.165, 1.97)
    E.brim(felt, 1.825, 0.13, 0.29, 0.02, 0.018)
    lathe([(0.153, 0), (0.162, 0.005), (0.158, 0.04), (0.148, 0.045)], M.trim_cloth(), "head", 16, (0, 0.004, 1.825))
    # Satchel, bedroll and a walking spear.
    box((0.09, 0.2, 0.19), (0.23, 0.03, 0.98), M.leather("#8a5a30"), "hips", 0.03)
    box((0.1, 0.21, 0.08), (0.235, 0.03, 1.05), M.leather("#6d4528"), "hips", 0.02)
    tube([(0.2, -0.05, 1.06), (0.02, -0.17, 1.3), (-0.17, -0.06, 1.47)], 0.016, M.leather("#6d4528"), ["chest"], 5)
    tube([(-0.24, 0.26, 1.2), (0.24, 0.26, 1.2)], 0.075, M.trim_cloth(), "chest", 9)
    for x in (-0.13, 0.13):
        lathe([(0.08, -0.015), (0.083, 0), (0.08, 0.015)], M.leather("#4b2f1c"), "chest", 9, (x, 0.26, 1.2), (1, 0, 0))
    E.spear(-0.85, 0.95, 0.24)
    scout_moves("scout")


def scout_moves(name):
    idle = {**STANCE, "hand_R": (-0.36, -0.3, -0.12), "tool_R": (0.02, -0.06, 1), "hand_L": (0.27, -0.12, -0.34), "chest": (2, 0, -6), "head": (-2, 0, 18)}
    soldier(
        name, idle,
        [
            (0, {}),
            (0.26, {"hand_R": (-0.36, 0.2, 0.12), "tool_R": (0.1, -1, 0.12), "chest": (-4, 0, -34), "head": (0, 0, 30), "hand_L": (0.3, -0.42, -0.05)}),
            (0.42, {"hand_R": (-0.12, -0.55, 0.0), "tool_R": (0.02, -1, -0.12), "chest": (16, 0, 24), "hips": (0, -0.14, -0.12), "foot_L": (0.15, -0.36, 0), "head": (-8, 0, -10), "hand_L": (0.36, 0.05, -0.3)}),
            (0.62, {"hand_R": (-0.2, -0.4, -0.05)}),
            (1, idle),
        ],
        0.42, count=2, space=1.5, step={"stride": 0.4, "lean": 9},
    )


def closed_helmet(bronze):
    """The Corinthian kind, with a narrow opening for eyes and mouth."""
    loft(
        [((0, -0.01, 1.575), 0.118, 0.15), ((0, -0.01, 1.66), 0.142, 0.175), ((0, 0, 1.76), 0.158, 0.18), ((0, 0.004, 1.85), 0.15, 0.17), ((0, 0.006, 1.925), 0.1, 0.115), ((0, 0.006, 1.955), 0.015, 0.015)],
        bronze, "head", 14,
    )
    for k in (-1, 1):
        ball((0.036, 0.02, 0.02), (k * 0.055, -0.172, 1.752), E.dark(), "head", 1)
    box((0.026, 0.03, 0.14), (0, -0.172, 1.645), E.dark(), "head", 0)
    box((0.03, 0.03, 0.1), (0, -0.188, 1.745), bronze, "head", 0.008)


def spearman():
    bronze = M.bronze()
    P.body(0, legs=M.skin(0), boots=M.leather("#6a4527"), bare_arms=True, girth=1.05, hair="#2c1d14", beard="hood", face=False)
    E.tunic(M.main_cloth(), 0.66, 1.25)
    P.cuirass(M.linen("#e0d6bd"), girth=1.2)
    E.collar(M.main_cloth(), 0.16)
    # Hanging strips below the armour, and its shoulder pieces.
    for i in range(12):
        a = 2 * math.pi * (i + 0.5) / 12
        x, y = math.sin(a), -math.cos(a)
        plate([(-0.045, 0), (0.045, 0), (0.052, -0.2), (-0.052, -0.2)], 0.018, M.linen("#e0d6bd"), "hips", (x * 0.2, y * 0.158, 1.1), (math.cos(a), math.sin(a), 0), (-x * 0.25, -y * 0.25, 1), 0)
    loft([((0, 0, 1.07), 0.2, 0.153), ((0, 0, 1.13), 0.2, 0.153)], M.trim_cloth(), "hips", 16, power=2.4)
    for k in (-1, 1):
        box((0.1, 0.27, 0.03), (k * 0.14, -0.015, 1.5), M.trim_cloth(), "chest", 0.012, (0, k * 12, 0))
    P.greaves(bronze)
    closed_helmet(bronze)
    E.crest(M.trim_cloth())
    # The large round shield, with a star.
    c = L + V((0.0, -0.07, 0.02))
    lathe([(0, 0.1), (0.16, 0.092), (0.33, 0.06), (0.41, 0.02), (0.41, 0.0), (0.2, 0.04), (0, 0.05)], M.main_paint(), "tool.L", 26, c, (0, -1, 0))
    lathe([(0.39, 0.03), (0.46, 0.014), (0.46, -0.01), (0.39, 0.0)], bronze, "tool.L", 26, c, (0, -1, 0))
    plate(E.star(0.26, 8), 0.03, M.trim_paint(), "tool.L", c + V((0, -0.086, 0)), bevel=0)
    ball((0.075, 0.04, 0.075), c + V((0, -0.1, 0)), bronze, "tool.L", 2)
    E.spear(-0.9, 1.35, 0.32, M.bronze("#c99a55"))
    spearman_moves("spearman")


def spearman_moves(name):
    idle = {**STANCE, "hand_R": (-0.36, -0.24, -0.2), "tool_R": (-0.04, -0.1, 1), "hand_L": (0.17, -0.38, -0.2), "elbow_L": (0.8, 0.3, -0.7), "chest": (4, 0, -10), "head": (-2, 0, 9)}
    soldier(
        name, idle,
        [
            (0, {}),
            (0.27, {"hand_R": (-0.36, 0.16, 0.24), "tool_R": (0.12, -1, -0.02), "elbow_R": (-1, 0.5, 0.4), "chest": (-4, 0, -34), "head": (0, 0, 28), "hips": (0, 0.05, -0.06)}),
            (0.42, {"hand_R": (-0.16, -0.5, 0.2), "tool_R": (0.02, -1, 0.05), "chest": (16, 0, 22), "hips": (0, -0.16, -0.13), "foot_L": (0.15, -0.38, 0), "head": (-10, 0, -10)}),
            (0.6, {"hand_R": (-0.24, -0.34, 0.16)}),
            (1, idle),
        ],
        0.42,
    )


def hoops(steel):
    """Overlapping iron hoops round the body and over the shoulders, as Roman soldiers wore."""
    for i in range(5):
        z = 1.08 + i * 0.062
        g = 1.12 + 0.012 * i
        loft([((0, -0.004, z), 0.188 * g, 0.146 * g), ((0, -0.004, z + 0.068), 0.176 * g, 0.137 * g)], steel, "chest", 14, power=2.4)
    loft([((0, 0, 1.37), 0.235, 0.165), ((0, 0, 1.46), 0.205, 0.145), ((0, 0, 1.52), 0.11, 0.105)], steel, "chest", 14, power=2.4)
    for k, s in ((-1, "R"), (1, "L")):
        for i in range(3):
            ball((0.1 - 0.008 * i, 0.112 - 0.004 * i, 0.05), (k * (0.215 + 0.045 * i), 0, 1.475 - 0.045 * i), steel, f"upper.{s}" if i else "chest", 1, (0, k * (26 + 14 * i), 0))


def scutum(rim):
    """The long curved shield of a Roman soldier. Returns where its middle is."""
    c = L + V((-0.02, -0.12, 0.0))
    E.bent([(z, -0.33, 0.33) for z in (-0.5, 0, 0.5)], M.main_paint(), c, "tool.L", 0.75, 0.035)
    for z in (-0.5, 0.5):
        E.bent([(z - 0.022, -0.34, 0.34), (z + 0.022, -0.34, 0.34)], rim, c, "tool.L", 0.75, 0.055)
    for x in (-0.335, 0.335):
        box((0.035, 0.055, 1.02), c + V((x, 1.5 * x * x, 0)), rim, "tool.L", 0.008)
    return c


def swordsman():
    steel, bronze = M.steel(), M.bronze()
    P.body(2, legs=M.skin(2), boots=M.leather("#5a3a22"), sleeves=M.main_cloth(), girth=1.06, hair="#3a2618")
    E.tunic(M.main_cloth(), 0.6, 1.3)
    hoops(steel)
    E.collar(M.trim_cloth(), 0.17, 1.48, 1.575)
    # Belt with hanging studded straps.
    loft([((0, 0, 1.03), 0.2, 0.155), ((0, 0, 1.09), 0.2, 0.155)], M.leather("#5a3018"), "hips", 14, power=2.4)
    for x in (-0.07, 0.0, 0.07):
        plate([(-0.024, 0), (0.024, 0), (0.024, -0.27), (-0.024, -0.27)], 0.016, M.leather("#5a3018"), "hips", (x, -0.172, 1.05), up=(0, 0.16, 1), bevel=0)
        ball((0.018, 0.012, 0.018), (x, -0.215, 0.79), bronze, "hips", 1)
    E.bowl(steel, 1.79)
    lathe([(0.15, 0), (0.17, -0.004), (0.17, 0.03), (0.152, 0.034)], bronze, "head", 16, (0, 0.004, 1.79))
    plate([(-0.12, 0), (0.12, 0), (0.14, 0.1), (-0.14, 0.1)], 0.018, steel, "head", (0, 0.13, 1.71), (1, 0, 0), (0, 0.6, -0.8), 0.005)
    E.cheeks(steel, 1.61)
    tube([(0, 0, 1.94), (0, 0, 2.02)], 0.018, bronze, "head", 6)
    E.crest(M.trim_cloth(), 1.98, 0.13, 0.07, low=1.83)
    c = scutum(bronze)
    for k in (-1, 1):
        E.bent([(z, min(k * 0.03, k * 0.25), max(k * 0.03, k * 0.25)) for z in (-0.04, 0.04)], M.trim_paint(), c, "tool.L", 0.75, 0.02, 0.018, 3)
        for z0 in (0.12, -0.12):
            E.bent([(z0 + (0.28 if z0 > 0 else -0.28) * u, *sorted((k * (0.05 + 0.15 * u), k * (0.1 + 0.16 * u)))) for u in (0, 0.5, 1)], M.trim_paint(), c, "tool.L", 0.75, 0.02, 0.018, 1)
    lathe([(0, 0.1), (0.05, 0.085), (0.085, 0.03), (0.11, 0.018), (0.11, 0)], bronze, "tool.L", 14, c, (0, -1, 0))
    E.sword(0.56, 0.05)
    swordsman_moves("swordsman")


def swordsman_moves(name):
    idle = {**STANCE, "hand_R": (-0.36, -0.24, -0.28), "tool_R": (-0.05, -0.7, 0.6), "hand_L": (0.14, -0.36, -0.28), "elbow_L": (0.8, 0.3, -0.7), "chest": (5, 0, -12), "head": (-3, 0, 11)}
    soldier(
        name, idle,
        [
            (0, {}),
            (0.26, {"hand_R": (-0.42, 0.12, 0.16), "tool_R": (-0.2, 0.4, 0.9), "chest": (-6, 0, -36), "head": (0, 0, 28), "hand_L": (0.12, -0.42, -0.14), "hips": (0, 0.04, -0.05)}),
            (0.42, {"hand_R": (-0.06, -0.54, -0.04), "tool_R": (0.2, -1, -0.1), "chest": (18, 0, 26), "hips": (0, -0.16, -0.14), "foot_L": (0.15, -0.38, 0), "head": (-9, 0, -14), "hand_L": (0.3, -0.24, -0.26)}),
            (0.58, {"hand_R": (0.06, -0.42, -0.3), "tool_R": (0.6, -0.8, -0.4)}),
            (1, idle),
        ],
        0.42,
    )


# The bow and its string are bones of their own, so that the string can be drawn and an arrow laid on it.
GRIP = L + V((0, -0.02, 0))
BRACE = L + V((0, 0.17, 0))
BOW_RIG = {
    **P.RIG,
    "bow": ("tool.L", tuple(L + V((0, 0.14, -0.62))), tuple(L + V((0, 0.14, 0.62)))),
    "string": ("tool.L", tuple(L + V((0, 0.34, 0))), tuple(L + V((0, 0.34, 0.1)))),
    "arrow": ("tool.L", tuple(BRACE), tuple(BRACE + V((0, -0.3, 0)))),
}


def bow():
    pale = M.wood("#a8743c")
    pts = [(0.14, -0.62), (0.07, -0.56), (0.03, -0.42), (0.05, -0.24), (0.0, -0.09), (-0.02, 0), (0.0, 0.09), (0.05, 0.24), (0.03, 0.42), (0.07, 0.56), (0.14, 0.62)]
    tube([L + V((0, y, z)) for y, z in pts], [0.012, 0.018, 0.022, 0.026, 0.026, 0.028, 0.026, 0.026, 0.022, 0.018, 0.012], pale, "tool.L", 7)
    tube([L + V((0, -0.02, -0.07)), L + V((0, -0.02, 0.07))], 0.034, M.leather("#5a3018"), "tool.L", 8)
    for z in (-0.42, 0.42):
        tube([L + V((0, 0.032, z - 0.03)), L + V((0, 0.03, z + 0.03))], 0.029, M.trim_paint(), "tool.L", 7)
    cord = M.linen("#efe6cc")
    for k in (-1, 1):
        tube([L + V((0, 0.14, 0.62 * k)), L + V((0, 0.34, 0))], 0.009, cord, ["bow", "string"], 4)
    arrow(BRACE, "arrow")


def arrow(nock, bones, length=0.72):
    f = V((0, -1, 0))
    tube([nock, nock + f * length], 0.012, M.wood("#c39a62"), bones, 5)
    lathe([(0.0, 0.1), (0.028, 0.0), (0, -0.01)], M.iron(), bones, 5, nock + f * length, f)
    for a in (0, 1):
        plate([(0.02, 0), (0.14, 0), (0.11, 0.035), (0.0, 0.035)], 0.008, M.trim_cloth(), bones, nock, f, ((0, 0, 1), (1, 0, 0))[a], 0)


def with_bow(move, drawn, loaded):
    """Adds the string and arrow. drawn(t) is how far the string is pulled to the hand. loaded(t): on the string, in the hand or None."""

    def at(t):
        out = move(t)
        lift = out["tool.L"] @ P._rest("tool.L", BOW_RIG).inverted()
        hand = out["tool.R"].translation + V((0, 0, 0.0))
        nock = (lift @ (L + V((0, 0.14, 0)))).lerp(hand, drawn(t))
        out["string"] = Matrix.Translation(nock) @ lift.to_3x3().to_4x4() @ P._rest("string", BOW_RIG).to_3x3().to_4x4()
        where = loaded(t)
        turn = P._rest("arrow", BOW_RIG).to_3x3()
        if where is None:
            out["arrow"] = E.UNSEEN @ P._rest("arrow", BOW_RIG)
        else:
            at_, aim = (nock, (lift @ (GRIP + V((0.03, 0, 0.03)))) - nock) if where == "string" else (hand, V((0.25, -0.5, -0.85)))
            q = V((0, -1, 0)).rotation_difference(aim)
            out["arrow"] = Matrix.Translation(at_) @ (q.to_matrix() @ turn).to_4x4()
        return out

    return at


def archer():
    P.body(1, legs=M.linen("#cfc09a"), boots=M.leather("#6a4527"), sleeves=M.main_cloth(), hair="#17100c")
    E.tunic(M.main_cloth(), 0.58, 1.25, M.leather("#4b2f1c"))
    lathe([(0.15, 0), (0.158, 0.004), (0.156, 0.045), (0.148, 0.05)], M.trim_cloth(), "head", 16, (0, 0.008, 1.8))
    for x in (-0.03, 0.03):
        plate([(-0.02, 0), (0.02, 0), (0.03, -0.24), (-0.012, -0.22)], 0.014, M.trim_cloth(), "head", (x, 0.165, 1.83), up=(0, -0.25, 1), bevel=0)
    # A stiff leather vest and arm guards.
    loft([((0, -0.005, 1.08), 0.205, 0.16), ((0, -0.01, 1.3), 0.23, 0.185), ((0, 0, 1.42), 0.215, 0.168), ((0, 0, 1.5), 0.13, 0.112)], M.leather("#8d5c33"), "chest", 14, power=2.4)
    P.bracers(M.leather("#5a3018"))
    E.collar(M.main_cloth(), 0.17, 1.46)
    E.quiver()
    tube([(-0.2, -0.05, 1.46), (0.0, -0.2, 1.3), (0.19, -0.09, 1.13)], 0.018, M.leather("#4b2f1c"), "chest", 5)
    bow()
    archer_moves("archer")


def archer_moves(name):
    idle = {
        **STANCE, "hips_turn": (0, 0, -16), "chest": (2, 0, -10), "head": (-2, 0, 22), "hand_L": (0.36, -0.34, -0.3), "tool_L": (0.35, -0.25, 1), "face_L": (0.4, -1, -0.2),
        "hand_R": (-0.32, -0.12, -0.42), "elbow_L": (0.8, 0.5, -0.6),
    }
    aim = V((0.966, -0.26, 0.1))
    up = {"tool_L": (0, 0, 1), "face_L": tuple(aim)}
    left = V((0.74, -0.33, 0.12))
    attack = [
        (0, {}),
        (0.16, {"hand_R": (0.32, -0.36, -0.1), "hand_L": (0.52, -0.42, -0.08), **up, "hips_turn": (0, 0, -36), "chest": (0, 0, -34), "head": (0, 0, 62)}),
        (0.36, {"hand_L": tuple(left), "hand_R": tuple(left - aim * 0.66), "elbow_R": (-0.9, 0.3, 0.15), "hips_turn": (0, 0, -40), "chest": (-3, 0, -35), "head": (0, 0, 70)}),
        (0.42, {}),
        (0.47, {"hand_R": (-0.08, 0.0, 0.14), "hand_L": (0.75, -0.33, 0.08)}),
        (0.66, {"hand_R": (-0.16, 0.2, 0.22), "elbow_R": (-0.8, 0.2, 0.8), "head": (4, 0, 40)}),
        (0.86, {"hand_R": (0.1, -0.36, -0.16), "elbow_R": (-0.5, 0.8, -0.4), **{k: idle[k] for k in ("hand_L", "tool_L", "face_L", "hips_turn", "chest", "head")}}),
        (1, idle),
    ]

    def wrap(move, clip):
        if clip != "attack":
            return with_bow(move, lambda t: 0, lambda t: None)
        return with_bow(
            move,
            lambda t: smooth(t, (0.15, 0), (0.17, 1), (0.42, 1)) if t <= 0.42 else 0,
            lambda t: "hand" if t < 0.15 else "string" if t <= 0.42 else None,
        )

    soldier(name, idle, attack, 0.42, wrap=wrap, rig=BOW_RIG, seconds=1.3)


def worker():
    P.body(2, legs=M.linen("#7f6b4b"), boots=M.leather("#5a3a22"), sleeves=M.linen("#d8caa4"), hair="#4a2f1b")
    E.tunic(M.main_cloth(), 0.7, 1.15, M.leather("#4b2f1c"), 1.03)
    # Apron, neckerchief and a wide straw hat.
    E.bent([(0.72, -0.17, 0.17, 0.2), (0.95, -0.17, 0.17, 0.19), (1.1, -0.15, 0.15, 0.19), (1.25, -0.13, 0.13, 0.205), (1.36, -0.11, 0.11, 0.2)], M.leather("#9a6a3c"), (0, 0, 0), ["chest", "hips"], 1.3, 0.022, steps=4)
    E.collar(M.trim_cloth(), 0.18)
    lathe([(0, 0.2), (0.08, 0.185), (0.135, 0.12), (0.155, 0.03), (0.33, -0.035), (0.33, -0.05), (0.15, 0.01)], E.straw(), "head", 18, (0, 0.004, 1.8))
    lathe([(0.153, 0.0), (0.164, 0.0), (0.156, 0.045), (0.146, 0.045)], M.trim_cloth(), "head", 16, (0, 0.004, 1.835))
    # Pickaxe, and a basket on the back.
    tube([R - UP * 0.2, R + UP * 0.62], [0.024, 0.021], M.wood("#8a6238"), "tool.R", 7)
    iron = M.iron("#7d8288")
    top = R + UP * 0.6
    loft([(top + V((0, -0.36, -0.09)), 0.01, 0.012, (0, -1, -0.4)), (top + V((0, -0.18, 0.01)), 0.024, 0.03, (0, -1, -0.3)), (top, 0.036, 0.045, (0, -1, 0)), (top + V((0, 0.17, 0.01)), 0.03, 0.026, (0, -1, 0.3)), (top + V((0, 0.29, -0.05)), 0.052, 0.01, (0, -1, 0.4))], iron, "tool.R", 8, power=3)
    lathe([(0.0, 0.0), (0.11, 0.01), (0.15, 0.3), (0.165, 0.3), (0.165, 0.33), (0.135, 0.33), (0.12, 0.2), (0, 0.2)], M.surface("basket", "#a87f45", 0.9, pattern="weave", scale=5, bump=0.9), "chest", 12, (0, 0.28, 1.08))
    blob((0.12, 0.12, 0.08), (0, 0.28, 1.38), M.stone("#9d9384"), "chest", 2, 0.4, 2.2, 3)
    worker_moves("worker")


def worker_moves(name):
    idle = {**STANCE, "hand_R": (-0.28, -0.24, -0.14), "tool_R": (-0.12, 0.62, 0.75), "face_R": (0, -0.8, 0.6), "hand_L": (0.28, -0.2, -0.38), "chest": (4, 0, 4), "head": (-2, 0, -8)}
    lifted = held({"hand_R": (-0.12, -0.24, 0.12), "tool_R": (0.1, 0.45, 0.9), "face_R": (0, -0.9, 0.45)}, -0.14)
    struck = held({"hand_R": (-0.03, -0.5, -0.32), "tool_R": (0.04, -0.85, -0.5), "face_R": (0, -0.5, -0.85)}, -0.14)
    soldier(
        name, idle,
        [
            (0, {}),
            (0.3, {**lifted, "chest": (-10, 0, -8), "head": (0, 0, 6), "hips": (0, 0.03, -0.03)}),
            (0.46, {**struck, "chest": (30, 0, 6), "head": (-6, 0, 0), "hips": (0, 0.08, -0.16), "foot_L": (0.17, -0.2, 0)}),
            (0.62, {}),
            (1, idle),
        ],
        0.46, count=3, space=1.5, seconds=1.2,
    )


# ---- Medieval and Renaissance ----


def kettle_hat(mat):
    E.bowl(mat, 1.8, 0.152, 0.168, 1.98)
    E.brim(mat, 1.825, 0.13, 0.245, 0.055, 0.016)


def pikeman():
    steel = M.steel("#a3abb3")
    P.body(2, legs=M.trim_cloth(), boots=M.leather("#3f2a1a"), sleeves=M.main_cloth(), girth=1.08, hair="#5a3a20")
    E.tunic(M.main_cloth(), 0.72, 1.25, None, 1.04)
    P.cuirass(steel, girth=1.22)
    E.cuffs(M.leather("#3f2a1a"))
    loft([((0, 0, 1.05), 0.208, 0.162), ((0, 0, 1.1), 0.196, 0.15)], M.leather("#3f2616"), "hips", 16, power=2.4)
    # Steel flaps over the thighs, shoulder plates and a mail collar.
    for k in (-1, 1):
        for i in range(3):
            plate([(-0.09, 0), (0.09, 0), (0.095, -0.085), (-0.095, -0.085)], 0.018, steel, "hips", (k * 0.115, -0.168 - 0.012 * i, 1.05 - 0.07 * i), (1, k * 0.35, 0), (0, 0.15, 1), 0.004)
    P.shoulders(steel, 1.05)
    loft([((0, 0, 1.47), 0.17, 0.135), ((0, -0.01, 1.56), 0.115, 0.125), ((0, -0.01, 1.6), 0.07, 0.075)], E.mail(), "chest", 12, caps=False)
    kettle_hat(steel)
    P.bracers(steel)
    # A short sword at the hip for close work.
    tube([(0.2, 0.0, 1.05), (0.27, 0.26, 0.7)], [0.03, 0.022], M.leather("#3f2616"), "hips", 6)
    tube([(0.2, 0.0, 1.05), (0.175, -0.1, 1.18)], 0.02, M.bronze(), "hips", 6)
    # Shown at about 3.3 metres. Real ones were longer, but would reach into the next tile.
    E.spear(-1.0, 2.05, 0.3, M.steel("#c3cad1"), thick=0.022)
    pennon = M.trim_cloth()
    plate([(0, 0), (0.34, -0.06), (0.0, -0.17)], 0.014, pennon, "tool.R", R + V((0.02, 0, 1.98)), bevel=0)
    pikeman_moves("pikeman")


def pikeman_moves(name, **more):
    idle = held({**STANCE, "hand_R": (-0.25, -0.34, -0.34), "tool_R": (0.06, -0.06, 1), "elbow_L": (0.8, 0.4, -0.7), "chest": (3, 0, -8), "head": (-2, 0, 8)}, 0.36)
    walk = held({**idle, "hand_R": (-0.24, -0.3, -0.36), "tool_R": (0.12, 0.16, 1)}, 0.34)
    level = held({"hand_R": (-0.26, -0.02, -0.16), "tool_R": (0.34, -0.94, 0.0)}, 0.4)
    push = held({"hand_R": (-0.16, -0.36, -0.12), "tool_R": (0.02, -1, 0.22)}, 0.27)
    soldier(
        name, idle,
        [
            (0, {}),
            (0.27, {**level, "chest": (4, 0, -26), "head": (0, 0, 22), "hips": (0, 0.06, -0.09), "foot_L": (0.16, -0.26, 0), "foot_R": (-0.18, 0.26, 0)}),
            (0.42, {**push, "chest": (16, 0, 2), "head": (-10, 0, 0), "hips": (0, -0.16, -0.15), "foot_L": (0.16, -0.44, 0)}),
            (0.62, {}),
            (1, idle),
        ],
        0.42, walk=walk, step={"swing": 0}, **more,
    )


CROSS_RIG = {
    **P.RIG,
    "bow": ("tool.R", tuple(R + V((-0.4, -0.035, 0.3))), tuple(R + V((0.4, -0.035, 0.3)))),
    "string": ("tool.R", tuple(R + V((0, -0.05, 0.02))), tuple(R + V((0, -0.05, 0.08)))),
    "bolt": ("tool.R", tuple(R + V((0, -0.055, 0.03))), tuple(R + V((0, -0.055, 0.44)))),
}


def crossbow():
    """Made pointing up, with its top facing forwards."""
    wood, steel = M.wood("#7a4d2a"), M.steel("#8d959d")
    box((0.055, 0.075, 0.5), R + V((0, 0.0, 0.17)), wood, "tool.R", 0.012)
    box((0.05, 0.1, 0.34), R + V((0, 0.03, -0.2)), wood, "tool.R", 0.018, (-8, 0, 0), 0.8)
    tube([R + V((x, -0.02, z)) for x, z in ((-0.4, 0.3), (-0.26, 0.4), (-0.1, 0.44), (0, 0.45), (0.1, 0.44), (0.26, 0.4), (0.4, 0.3))], [0.014, 0.024, 0.031, 0.034, 0.031, 0.024, 0.014], steel, "tool.R", 7)
    tube([R + V((-0.075, -0.02, 0.42)), R + V((-0.06, -0.02, 0.56)), R + V((0.06, -0.02, 0.56)), R + V((0.075, -0.02, 0.42))], 0.012, M.iron(), "tool.R", 5)
    for k in (-1, 1):
        tube([R + V((0.4 * k, -0.035, 0.3)), R + V((0, -0.05, 0.02))], 0.01, M.linen("#efe6cc"), ["bow", "string"], 4)
    tube([R + V((0, -0.055, 0.03)), R + V((0, -0.055, 0.44))], 0.013, M.wood("#c39a62"), "bolt", 5)
    lathe([(0.026, 0), (0.0, 0.09)], M.iron(), "bolt", 5, R + V((0, -0.055, 0.44)))


def crossbowman():
    P.body(0, legs=M.linen("#4f4a44"), boots=M.leather("#4a3020"), sleeves=E.quilt(), girth=1.06, hair="#3a2618")
    E.tunic(E.quilt(), 0.6, 1.25, None, 1.03)
    # A coloured sleeveless coat over the padding.
    E.tunic(M.main_cloth(), 0.72, 1.32, M.leather("#3f2616"), 1.1)
    loft([((0, 0, 1.44), 0.2, 0.15), ((0, -0.01, 1.52), 0.13, 0.13), ((0, -0.01, 1.57), 0.115, 0.125), ((0, -0.01, 1.6), 0.07, 0.075)], E.mail(), "chest", 12, caps=False)
    kettle_hat(M.steel("#99a1a9"))
    # The tall shield archers sheltered behind, carried on the back.
    c = V((0, 0.29, 1.12))
    with group() as g:
        rows = [(-0.5, -0.24, 0.24), (0, -0.27, 0.27), (0.42, -0.25, 0.25), (0.5, -0.17, 0.17)]
        E.bent(rows, M.main_paint(), (0, 0, 0), "chest", 0.35, 0.035)
        E.bent([(z, -0.055, 0.055) for z, _, _ in rows], M.trim_paint(), (0, 0, 0), "chest", 0.35, 0.05, 0.02, 2)
        E.bent([(z, -0.24, 0.24) for z in (0.12, 0.23)], M.trim_paint(), (0, 0, 0), "chest", 0.35, 0.02, 0.02)
    moved(g.parts, c, 180)
    # Case of bolts at the belt.
    box((0.1, 0.09, 0.22), (-0.2, -0.05, 0.96), M.leather("#6d4528"), "hips", 0.015, (0, 0, 20))
    for x in (-0.03, 0.0, 0.03):
        box((0.018, 0.03, 0.09), (-0.2 + x, -0.05 - x * 0.4, 1.1), M.trim_cloth(), "hips", 0)
    crossbow()
    crossbowman_moves("crossbowman")


def crossbowman_moves(name):
    idle = held({**STANCE, "hand_R": (-0.2, -0.3, -0.24), "tool_R": (0.6, -0.42, 0.42), "face_R": (0, -0.5, 0.8), "chest": (3, 0, -8), "head": (-2, 0, 10)}, 0.26)
    aim = held({"hand_R": (-0.17, -0.3, 0.09), "tool_R": (0.5, -0.866, 0.02), "face_R": (0, 0, 1)}, 0.27)
    kick = held({"hand_R": (-0.17, -0.24, 0.11), "tool_R": (0.5, -0.866, 0.1), "face_R": (0, 0, 1)}, 0.27)

    def wrap(move, clip):
        def at(t):
            out = move(t)
            if clip == "attack" and 0.42 < t < 0.93:
                lift = out["tool.R"] @ P._rest("tool.R", CROSS_RIG).inverted()
                # The string snaps forward and the bolt is gone. The game draws it in flight.
                out["string"] = lift @ Matrix.Translation((0, 0, 0.28)) @ P._rest("string", CROSS_RIG)
                out["bolt"] = E.UNSEEN @ P._rest("bolt", CROSS_RIG)
            return out

        return at

    soldier(
        name, idle,
        [
            (0, {}),
            (0.24, {**aim, "chest": (3, 0, -30), "head": (6, 6, 26), "hips": (0, 0, -0.06), "foot_L": (0.16, -0.22, 0)}),
            (0.42, {}),
            (0.47, {**kick, "chest": (-3, 0, -32)}),
            (0.6, {**aim, "chest": (2, 0, -30)}),
            (1, idle),
        ],
        0.42, rig=CROSS_RIG, wrap=wrap, step={"swing": 0}, seconds=1.3,
    )


GUN_RIG = {
    **P.RIG,
    "flash": ("tool.R", tuple(R + V((0, -0.03, 1.0))), tuple(R + V((0, -0.03, 1.2)))),
}


def burst(at, bones, size=1.0, axis=(0, 0, 1)):
    """The flame at the end of a barrel."""
    lathe([(0, 0), (0.05 * size, 0.06 * size), (0.075 * size, 0.14 * size), (0.03 * size, 0.24 * size), (0, 0.4 * size)], E.flame(), bones, 6, at, axis)


def musket():
    wood, iron = M.wood("#6e4023"), M.iron("#6b7076")
    tube([R + V((0, -0.035, 0.0)), R + V((0, -0.035, 0.95))], [0.026, 0.02], iron, "tool.R", 8)
    lathe([(0.02, 0), (0.028, 0.01), (0.028, 0.04), (0.012, 0.04)], iron, "tool.R", 8, R + V((0, -0.035, 0.93)))
    box((0.05, 0.06, 0.82), R + V((0, 0.012, 0.36)), wood, "tool.R", 0.014, taper=0.8)
    loft([(R + V((0, 0.012, 0.0)), 0.028, 0.034), (R + V((0, 0.04, -0.16)), 0.028, 0.045), (R + V((0, 0.075, -0.36)), 0.032, 0.085)], wood, "tool.R", 8, power=3)
    box((0.03, 0.04, 0.12), R + V((-0.04, -0.01, 0.1)), M.bronze(), "tool.R", 0.006)
    for z in (0.35, 0.68):
        tube([R + V((0, -0.005, z)), R + V((0, -0.005, z + 0.03))], 0.042, M.bronze(), "tool.R", 8)


def musketeer():
    P.body(2, legs=M.linen("#d8ceb6"), boots=M.leather("#4a2e1c"), sleeves=M.main_cloth(), girth=1.06, hair="#4a2c18")
    E.tunic(M.main_cloth(), 0.74, 1.35, None, 1.05)
    E.cuffs(M.leather("#4a2e1c"))
    # Wide breeches, a lace collar and a sash.
    for s, k in (("R", -1), ("L", 1)):
        a, b = V(P.RIG[f"thigh.{s}"][1]), V(P.RIG[f"thigh.{s}"][2])
        tube([a.lerp(b, 0.1), a.lerp(b, 0.5), a.lerp(b, 0.85), a.lerp(b, 0.98)], [0.12, 0.135, 0.12, 0.08], M.main_cloth(), [f"thigh.{s}"], 10)
        ball((0.085, 0.085, 0.045), b + V((0, 0, 0.02)), M.trim_cloth(), f"shin.{s}", 1)
        ball((0.1, 0.105, 0.085), (k * 0.235, 0, 1.43), M.main_cloth(), f"upper.{s}", 2, (0, k * 28, 0))
    loft([((0, -0.005, 1.44), 0.235, 0.19), ((0, -0.005, 1.5), 0.185, 0.155), ((0, 0, 1.54), 0.11, 0.11), ((0, 0, 1.565), 0.066, 0.07)], M.linen("#f1ecdf"), "chest", 14, caps=False)
    loft([((0, 0, 1.02), 0.2, 0.158), ((0, 0, 1.12), 0.19, 0.148)], M.trim_cloth(), "hips", 14, power=2.4)
    tube([(0.17, 0.08, 1.06), (0.24, 0.12, 0.92), (0.24, 0.14, 0.74)], [0.045, 0.045, 0.06], M.trim_cloth(), "hips", 7)
    # Powder charges hanging from a shoulder belt.
    line = [V((0.2, -0.04, 1.47)), V((0.1, -0.165, 1.36)), V((-0.02, -0.185, 1.24)), V((-0.15, -0.14, 1.11))]
    tube(line, 0.024, M.leather("#5a3018"), "chest", 6)
    for i, u in enumerate((0.25, 0.85, 1.4, 2.0, 2.55)):
        j = min(2, int(u))
        p = line[j].lerp(line[j + 1], u - j) + V((0, -0.03, -0.05))
        tube([p, p - UP * 0.09], [0.022, 0.026], M.wood("#b08a55"), "chest", 6)
    tube([(0.12, 0.17, 1.42), (-0.06, 0.18, 1.25), (-0.17, 0.12, 1.12)], 0.022, M.leather("#5a3018"), "chest", 5)
    # Broad hat turned up at one side, with a feather.
    felt = M.surface("black felt", "#4b3425", 0.95, scale=8, vary=0.25, bump=0.3, wear=0.5)
    loft([((0, 0.004, 1.82), 0.155, 0.17), ((0, 0.004, 1.95), 0.13, 0.142), ((0, 0.004, 1.985), 0.09, 0.1)], felt, "head", 14)
    n = 18
    ring = [(math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n)) for i in range(n)]
    verts = [(c * 0.15, 0.004 + s * 0.165, 1.845) for c, s in ring] + [(c * 0.3, 0.004 + s * 0.31, 1.835 + 0.13 * max(0, c) ** 2) for c, s in ring]
    o = E.custom(verts, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], felt, "head", True)
    o.modifiers.new("thick", "SOLIDIFY").thickness = 0.018
    lathe([(0.153, 0), (0.166, 0), (0.158, 0.045), (0.146, 0.045)], M.trim_cloth(), "head", 16, (0, 0.008, 1.855))
    E.plume([(0.15, -0.06, 1.9), (0.19, 0.04, 2.03), (0.17, 0.18, 2.09), (0.1, 0.32, 2.04), (0.05, 0.4, 1.93)], M.trim_cloth(), thick=0.055)
    musket()
    burst(R + V((0, -0.035, 0.98)), "flash")
    musketeer_moves("musketeer")


def musketeer_moves(name):
    idle = held({**STANCE, "hand_R": (-0.27, -0.3, -0.36), "tool_R": (0.12, -0.12, 1), "face_R": (0.1, -1, 0.1), "chest": (2, 0, -8), "head": (-2, 0, 10)}, 0.3)
    walk = {**idle, "hand_R": (-0.24, -0.28, -0.22), "tool_R": (-0.1, 0.62, 0.78), "face_R": (0, -0.8, 0.6), "hand_L": (0.3, -0.12, -0.42)}
    aim = held({"hand_R": (-0.17, -0.3, 0.08), "tool_R": (0.5, -0.866, 0.02), "face_R": (0, 0, 1)}, 0.29)
    kick = held({"hand_R": (-0.18, -0.22, 0.11), "tool_R": (0.5, -0.866, 0.14), "face_R": (0, 0, 1)}, 0.29)

    def wrap(move, clip):
        def at(t):
            out = move(t)
            lift = out["tool.R"] @ P._rest("tool.R", GUN_RIG).inverted()
            # The game adds the smoke.
            seen = clip == "attack" and 0.42 <= t <= 0.48
            out["flash"] = (lift if seen else E.UNSEEN) @ P._rest("flash", GUN_RIG)
            return out

        return at

    soldier(
        name, idle,
        [
            (0, {}),
            (0.26, {**aim, "chest": (4, 0, -30), "head": (6, 6, 26), "hips": (0, 0, -0.05), "foot_L": (0.16, -0.24, 0)}),
            (0.42, {}),
            (0.47, {**kick, "chest": (-8, 0, -34), "hips": (0, 0.04, -0.05)}),
            (0.62, {**aim, "chest": (2, 0, -30), "hips": (0, 0, -0.05)}),
            (1, idle),
        ],
        0.42, rig=GUN_RIG, wrap=wrap, walk=walk, step={"swing": 0.03}, seconds=1.3,
    )


ALL = {
    f"units/{f.__name__}": f for f in (scout, spearman, swordsman, archer, worker, pikeman, crossbowman, musketeer)
}
