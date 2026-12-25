"""Healers, who come when a plague does. One look has to serve from Antiquity to the World Wars, so they wear what
hardly changed: a long robe, a linen apron and headcloth, and a bag of remedies.
"""
import early_common as E
import materials as M
import people as P
import units_early_foot as F
from early_common import R, UP
from kit import ball, box, loft, tube


def healers():
    linen = M.linen("#f1ebdc")
    P.body(1, legs=M.main_cloth(), boots=M.leather("#4b3220"), sleeves=M.main_cloth(), hair="#3a2618")
    E.tunic(M.main_cloth(), 0.24, 1.5, M.leather("#4b2f1c"), 1.03)
    # Apron from the chest to below the knees.
    E.bent([(0.32, -0.24, 0.24, 0.37), (0.6, -0.215, 0.215, 0.315), (0.95, -0.19, 0.19, 0.235), (1.1, -0.15, 0.15, 0.19), (1.25, -0.13, 0.13, 0.205), (1.38, -0.11, 0.11, 0.2)], linen, (0, 0, 0), ["chest", "hips"], 1.3, 0.022, steps=4)
    E.collar(M.trim_cloth(), 0.18)
    # A headcloth down to the shoulders.
    loft([((0, 0.05, 1.5), 0.17, 0.12), ((0, 0.05, 1.62), 0.15, 0.125), ((0, 0.035, 1.76), 0.158, 0.15), ((0, 0.02, 1.88), 0.142, 0.15), ((0, 0.015, 1.965), 0.075, 0.085)], linen, "head", 14)
    # A bag of remedies on a strap, with herbs sticking out.
    bag = M.leather("#8a5a30")
    box((0.12, 0.27, 0.22), (0.27, 0.0, 0.93), bag, "hips", 0.03)
    box((0.13, 0.28, 0.08), (0.275, 0.0, 1.02), M.leather("#6d4528"), "hips", 0.02)
    tube([(0.24, -0.08, 1.04), (0.02, -0.19, 1.3), (-0.17, -0.06, 1.47)], 0.016, M.leather("#6d4528"), ["chest"], 5)
    leaf = M.linen("#5f8f45")
    for x, y, lean in ((0.24, -0.08, -0.04), (0.29, 0.0, 0.05), (0.25, 0.08, 0.02)):
        tube([(x, y, 1.03), (x + lean, y, 1.2)], [0.018, 0.034], leaf, "hips", 6)
    # A walking staff with a lantern.
    tube([R - UP * 0.95, R + UP * 0.62], [0.02, 0.018], M.wood("#8a6238"), "tool.R", 7)
    tube([R + UP * 0.6, R + UP * 0.6 + E.V((0, -0.16, 0.0))], 0.012, M.iron("#4d4a45"), "tool.R", 5)
    ball((0.06, 0.06, 0.08), tuple(R + UP * 0.53 + E.V((0, -0.16, 0))), M.gold(), "tool.R", 1)

    idle = {**F.STANCE, "hand_R": (-0.3, -0.3, -0.28), "tool_R": (0, 0, 1), "face_R": (0, -1, 0), "hand_L": (0.24, -0.24, -0.34), "chest": (3, 0, 3), "head": (-2, 0, 6)}
    kneel = {**idle, "hips": (0, 0.04, -0.2), "foot_L": (0.17, -0.18, 0), "chest": (24, 0, 4), "head": (8, 0, 0), "hand_L": (0.08, -0.5, -0.42)}
    F.soldier("healers", idle, [(0, {}), (0.35, kneel), (0.7, kneel), (1, idle)], 0.5, count=3, space=1.5, seconds=1.6)


ALL = {"units/healers": healers}
