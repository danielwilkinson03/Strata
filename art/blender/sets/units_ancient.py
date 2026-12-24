"""Ancient Era soldiers and civilians."""
import materials as M
import people as P
from kit import V, ball, blob, box, lathe, loft, plate, save, tube

R, L = P.PALM_R, P.PALM_L


def round_shield(at=L, radius=0.36, bones="tool.L"):
    c = at + V((0.02, -0.07, 0.02))
    lathe([(0, 0.075), (0.1, 0.07), (0.24, 0.045), (radius, 0.0), (radius, -0.02), (0.2, 0.0), (0, 0.02)], M.main_paint(), bones, 24, c, (0, -1, 0))
    lathe([(radius - 0.035, 0.012), (radius + 0.012, 0.012), (radius + 0.012, -0.026), (radius - 0.035, -0.026)], M.bronze(), bones, 24, c, (0, -1, 0))
    lathe([(0.0, 0.14), (0.05, 0.125), (0.085, 0.07), (0.1, 0.062)], M.bronze(), bones, 14, c, (0, -1, 0))
    # A painted band, in the country's second colour.
    lathe([(0.17, 0.067), (0.225, 0.057)], M.trim_paint(), bones, 24, c + V((0, -0.004, 0)), (0, -1, 0))


def warrior():
    P.body(0, legs=M.linen("#8a7452"), boots=M.leather("#5a3a22"), bare_arms=True, girth=1.1, beard=True)
    P.tunic(M.main_cloth(), 0.6, 1.3, M.leather("#4b2f1c"), 1.04)
    # Fur over one shoulder, a headband and wrist straps.
    fur = M.surface("fur", "#7a5a3a", 0.95, pattern="thatch", scale=7, vary=0.4, bump=1.0, wear=0.5)
    blob((0.2, 0.17, 0.1), (0.13, 0.01, 1.47), fur, ["chest"], 3, 0.35, 3.0, 2)
    tube([(0.2, -0.13, 1.43), (0.02, -0.165, 1.28), (-0.15, -0.12, 1.1)], [0.05, 0.045, 0.04], fur, ["chest"], 7)
    lathe([(0.128, 0.0), (0.142, 0.002), (0.142, 0.038), (0.128, 0.04)], M.trim_cloth(), "head", 16, (0, 0.0, 1.8))
    P.bracers(M.leather())
    # A stone-headed club.
    tube([R + V((0, 0, -0.16)), R, R + V((0, 0, 0.36))], [0.022, 0.02, 0.026], M.wood(), "tool.R", 8)
    blob((0.09, 0.07, 0.12), R + V((0, -0.01, 0.42)), M.surface("flint", "#6f7078", 0.55, scale=7, bump=0.5, wear=0.9), "tool.R", 2, 0.3, 1.4, 5)
    for z in (0.32, 0.37):
        tube([R + V((-0.045, -0.03, z)), R + V((0.045, 0.03, z + 0.05))], 0.014, M.leather("#c0a070"), "tool.R", 6)
    round_shield()
    warrior_moves("warrior")


def warrior_moves(name):
    ready = {
        "hand_R": (-0.32, -0.26, -0.28), "tool_R": (-0.15, -0.35, 1), "hand_L": (0.2, -0.36, -0.2), "elbow_L": (0.8, 0.3, -0.7),
        "foot_R": (-0.17, 0.16, 0), "foot_L": (0.15, -0.14, 0), "hips": (0, 0, -0.045), "chest": (5, 0, -12), "head": (-3, 0, 10),
    }
    save(
        f"units/{name}", P.RIG,
        {
            "idle": (2.6, P.wave(ready, {"chest": (1.8, 0, 1.5), "hips": (0, 0, 0.008), "hand_R": (0, 0, 0.02), "hand_L": (0, 0, 0.015)})),
            "walk": (0.9, P.march(ready)),
            "attack": (1.1, P.keyed([
                (0, {}),
                (0.28, {"hand_R": (-0.38, 0.14, 0.2), "tool_R": (-0.2, 0.7, 0.7), "chest": (-6, 0, -34), "hips": (0, 0.05, -0.05), "head": (0, 0, 26)}),
                (0.44, {"hand_R": (-0.08, -0.52, -0.12), "tool_R": (0.25, -1, -0.15), "chest": (20, 0, 26), "hips": (0, -0.14, -0.13), "foot_L": (0.15, -0.36, 0), "head": (-8, 0, -14)}),
                (0.6, {"hand_R": (0.06, -0.42, -0.36), "tool_R": (0.5, -0.8, -0.5)}),
                (1, ready),
            ], ready)),
            "die": (1.3, P.fall(ready)),
        },
        limit=3600, info={"count": 4, "hit": 0.42},
    )


ALL = {"units/warrior": warrior}
