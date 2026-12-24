"""Mounted soldiers of the Industrial Era.

- Cavalry: https://en.wikipedia.org/wiki/Charge_of_the_Light_Brigade and https://en.wikipedia.org/wiki/Sabre
"""
import early_common as E
import horse as H
import materials as M
import people as P
import units_later as S
from early_common import R
from kit import V, ball, box, lathe, loft, plate, tube
from later_common import coat
from units_early_mounted import REINS, blanket, ridden

show = E.shown((0, 0, 1.15), 2.2)


def sabre():
    """A long curved sword with a brass guard round the hand."""
    # The edge faces forwards, towards -Y.
    edge = [(0.03, 0.08), (0.045, 0.4), (0.03, 0.68), (-0.04, 0.95)]
    back = [(-0.075, 0.92), (-0.025, 0.66), (-0.008, 0.4), (-0.025, 0.08)]
    outline = edge + back
    for i in range(3):
        plate([outline[i], outline[i + 1], outline[6 - i], outline[7 - i]], 0.02, M.steel("#d3dae0"), "tool.R", R, (0, -1, 0), (0, 0, 1), 0)
    tube([R + V((0, 0, -0.1)), R + V((0, 0, 0.07))], 0.024, M.leather("#26201d"), "tool.R", 7)
    brass = M.bronze("#d19a45")
    lathe([(0, 0), (0.07, 0.0), (0.075, 0.018), (0, 0.02)], brass, "tool.R", 10, R + V((0, -0.01, 0.07)))
    tube([R + V((0, -0.07, 0.075)), R + V((0, -0.1, 0.0)), R + V((0, -0.07, -0.09)), R + V((0, 0.0, -0.11))], 0.015, brass, "tool.R", 5)


def cavalry():
    black = M.leather("#26201d")

    def mount():
        H.body(colour="#5d3620", mane="#17100c", socks="#d9cfc0", blaze=True)
        H.bridle(mat=black)
        # A cloth in the country's colours under a leather saddle.
        blanket(M.main_cloth(), -0.38, 0.62, 80, 0.035, rows=7)
        for y in (-0.38, 0.62):
            blanket(M.trim_cloth(), y - 0.045, y + 0.045, 81, 0.046, rows=2)
        blanket(M.leather("#6d4024"), -0.24, 0.26, 52, 0.06, thick=0.035)
        blanket(black, -0.03, 0.05, 178, 0.05, rows=2, steps=16)
        loft([((0, -0.64, 1.1), 0.235, 0.33, (0, -1, 0.25)), ((0, -0.69, 1.12), 0.215, 0.3, (0, -1, 0.25))], black, "body", 14, caps=False)
        ball((0.04, 0.02, 0.04), (0, -0.83, 1.15), M.gold(), "body", 1)
        # Rolled blanket and saddle bags behind the rider.
        tube([(-0.36, 0.42, 1.44), (-0.2, 0.42, 1.55), (0.2, 0.42, 1.55), (0.36, 0.42, 1.44)], 0.085, M.linen("#9d9a8c"), "body", 9)
        for k in (-1, 1):
            tube([(k * 0.16, 0.42, 1.55), (k * 0.2, 0.42, 1.55)], 0.093, black, "body", 9)
            box((0.12, 0.28, 0.27), (k * 0.36, 0.42, 1.17), M.leather("#6d4024"), "body", 0.03, (0, k * -8, 0))

    def rider():
        P.body(0, legs=M.linen("#7d8594"), boots=black, sleeves=M.main_cloth(), hair="#4a2c18")
        coat(M.main_cloth(), 0.84, 1.3, black, 1.04, M.trim_cloth())
        S.kepi()
        E.plume([(0, -0.1, 1.95), (0, -0.09, 2.06), (0, -0.03, 2.15), (0, 0.06, 2.13), (0, 0.11, 2.05)], M.trim_cloth(), thick=0.042)
        for k in (-1, 1):
            tube([(0, -0.168, 1.688), (k * 0.035, -0.162, 1.68), (k * 0.075, -0.13, 1.7)], [0.014, 0.014, 0.004], M.hair("#4a2c18"), "head", 5)
            box((0.14, 0.12, 0.035), (k * 0.22, 0, 1.522), M.gold(), "chest", 0.012, (0, k * 18, 0))
        # Rows of braid across the chest, and one white cross belt.
        for i in range(4):
            z = 1.42 - i * 0.075
            tube([(-0.13 + i * 0.01, -0.135, z), (0, -0.172, z - 0.01), (0.13 - i * 0.01, -0.135, z)], 0.014, M.trim_cloth(), "chest", 5)
        tube([(0.14, 0.1, 1.5), (0.0, 0.158, 1.33), (-0.15, 0.1, 1.14)], 0.026, M.trim_cloth(), "chest", 5)
        for s in "RL":
            a, b = V(P.RIG[f"fore.{s}"][1]), V(P.RIG[f"fore.{s}"][2])
            tube([a.lerp(b, 0.6), a.lerp(b, 0.86)], [0.062, 0.058], M.trim_cloth(), f"fore.{s}", 8)
        # A short rifle slung across the back, and the empty scabbard at the side.
        tube([(0.2, 0.19, 1.0), (0.08, 0.21, 1.2)], [0.05, 0.035], M.wood("#6e4224"), "chest", 7)
        tube([(0.09, 0.21, 1.18), (-0.24, 0.2, 1.72)], [0.03, 0.02], S.gunmetal(), "chest", 7)
        tube([(0.21, 0.0, 1.06), (0.27, 0.16, 0.8), (0.29, 0.36, 0.62)], [0.03, 0.028, 0.02], M.steel(), "hips", 6)
        sabre()
    cavalry_moves("cavalry", mount, rider)


def cavalry_moves(name, mount, rider):
    sit = {**REINS, "hand_R": (-0.36, -0.22, -0.16), "tool_R": (0.12, -0.3, 1), "chest": (4, 0, -5), "head": (0, 0, 5)}
    ridden(
        name, mount, rider, sit,
        [
            (0, {}),
            (0.26, {"hand_R": (-0.32, 0.06, 0.4), "tool_R": (-0.1, 0.5, 0.85), "elbow_R": (-1, 0.4, 0.2), "chest": (-6, 0, -28), "head": (0, 0, 24)}),
            (0.42, {"hand_R": (-0.3, -0.46, 0.0), "tool_R": (-0.25, -1, -0.1), "chest": (26, 0, 12), "head": (-14, 0, -8)}),
            (0.6, {"hand_R": (-0.44, -0.2, -0.36), "tool_R": (-0.5, -0.5, -0.6), "chest": (18, 0, 4)}),
            (1, {**sit, "elbow_R": P.REST["elbow_R"]}),
        ],
        3, 1.95,
    )


ALL = {"units/cavalry": cavalry}
