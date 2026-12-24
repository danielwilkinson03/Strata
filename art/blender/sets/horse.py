"""Horses and oxen: a skeleton, bodies and gaits. Used by every mounted unit and by anything drawn by animals.

An animal faces -Y with its feet on z = 0, and a horse stands 1.55 metres at the shoulder.
`seat` places a rider made by people.py on its back. See units_early_mounted.py for how it all fits together.
"""
import math

import materials as M
from kit import V, ball, box, lathe, loft, plate, tube
from mathutils import Matrix

LEGS = {  # Hip or shoulder, knee or hock, fetlock.
    "front": ((0.17, -0.5, 1.02), (0.17, -0.5, 0.56), (0.17, -0.5, 0.14)),
    "back": ((0.18, 0.52, 1.08), (0.18, 0.64, 0.6), (0.18, 0.6, 0.14)),
}
NAMES = ("FR", "FL", "BR", "BL")


def _leg(n):
    points = LEGS["front" if n[0] == "F" else "back"]
    k = -1 if n[1] == "R" else 1
    return [V((x * k, y, z)) for x, y, z in points]


def bones(cast, tag="", tail=True, at=(0, 0, 0), poll=(0, -0.95, 1.86)):
    """Adds an animal's bones to a cast: 11, or 12 with the tail. poll is where the head turns."""
    at = V(at)
    cast.add(tag + "body", None, at + V((0, 0, 1.15)), at + V((0, -0.5, 1.15)))
    cast.add(tag + "neck", tag + "body", at + V((0, -0.6, 1.25)), at + V(poll))
    cast.add(tag + "head", tag + "neck", at + V(poll), at + V(poll) + V((0, -0.35, -0.26)))
    if tail:
        cast.add(tag + "tail", tag + "body", at + V((0, 0.78, 1.3)), at + V((0, 1.0, 0.7)))
    for n in NAMES:
        hip, knee, foot = _leg(n)
        cast.add(f"{tag}{n}", tag + "body", at + hip, at + knee)
        cast.add(f"{tag}{n}.low", f"{tag}{n}", at + knee, at + foot)


def coat(colour="#7a4a2b"):
    return M.surface(f"coat {colour}", colour, 0.62, scale=2.5, vary=0.22, bump=0.12, wear=0.15)


def _legs(tag, skin, low, swap):
    hoof = M.surface("hoof", "#2d2520", 0.6, vary=0.2)
    for n in NAMES:
        hip, knee, foot = _leg(n)
        up = f"{tag}{n[0]}{n[1] if not swap else {'R': 'L', 'L': 'R'}[n[1]]}"
        front = n[0] == "F"
        tube(
            [hip + V((0, 0, 0.12)), hip.lerp(knee, 0.25), hip.lerp(knee, 0.65), knee + V((0, 0, 0.03))],
            [0.13, 0.13, 0.085, 0.068] if front else [0.16, 0.175, 0.105, 0.07],
            skin, up, 9,
        )
        tube([knee + V((0, 0, 0.05)), knee - V((0, 0, 0.05)), knee.lerp(foot, 0.5), foot + V((0, 0, 0.03)), foot + V((0, -0.03, -0.05))], [0.064, 0.06, 0.044, 0.055, 0.05], low, up + ".low", 8)
        lathe([(0.055, 0.11), (0.078, 0.0), (0, 0.0)], hoof, up + ".low", 9, (foot.x, foot.y - 0.035, 0))


def body(tag="", colour="#7a4a2b", mane="#2a1a12", socks=None, swap=False, tail="tail", blaze=False):
    """The animal itself. swap gives its left legs the right legs' movement, so a pair is not in perfect step."""
    skin, hair = coat(colour), M.hair(mane)
    b, neck, head = tag + "body", tag + "neck", tag + "head"
    f = (0, -1, 0)
    loft(
        [
            ((0, 0.8, 1.16), 0.07, 0.1, f), ((0, 0.72, 1.18), 0.21, 0.25, f), ((0, 0.54, 1.19), 0.285, 0.325, f), ((0, 0.25, 1.15), 0.285, 0.31, f),
            ((0, -0.05, 1.11), 0.295, 0.325, f), ((0, -0.35, 1.13), 0.275, 0.35, f), ((0, -0.58, 1.16), 0.235, 0.335, f), ((0, -0.75, 1.19), 0.165, 0.24, f), ((0, -0.82, 1.2), 0.06, 0.1, f),
        ],
        skin, b, 14,
    )
    loft(
        [
            ((0, -0.5, 1.2), 0.17, 0.33, (0, -0.8, 0.6)), ((0, -0.68, 1.42), 0.135, 0.255, (0, -0.65, 0.75)), ((0, -0.82, 1.62), 0.108, 0.19, (0, -0.6, 0.8)),
            ((0, -0.93, 1.8), 0.09, 0.145, (0, -0.6, 0.8)), ((0, -1.0, 1.9), 0.07, 0.1, (0, -0.7, 0.7)),
        ],
        skin, [neck, b], 12,
    )
    n = (0, -0.8, -0.6)
    loft(
        [
            ((0, -0.9, 1.88), 0.075, 0.09, n), ((0, -0.99, 1.83), 0.098, 0.135, n), ((0, -1.1, 1.74), 0.088, 0.122, n), ((0, -1.24, 1.62), 0.065, 0.088, n),
            ((0, -1.35, 1.53), 0.066, 0.078, n), ((0, -1.4, 1.49), 0.045, 0.05, n),
        ],
        skin, head, 10,
    )
    if blaze:
        plate([(-0.03, 0), (0.03, 0), (0.02, 0.32), (-0.02, 0.32)], 0.02, M.surface("blaze", "#e8e0d2", 0.7), head, (0, -1.09, 1.875), up=(0, -0.74, -0.68), bevel=0)
    for k in (-1, 1):
        loft([((k * 0.05, -0.93, 1.93), 0.032, 0.02), ((k * 0.06, -0.945, 2.0), 0.03, 0.018), ((k * 0.062, -0.955, 2.07), 0.004, 0.004)], skin, head, 6)
        ball((0.016, 0.026, 0.024), (k * 0.088, -1.07, 1.8), M.surface("eyes", "#1a120e", 0.4, pattern="plain", vary=0, wear=0), head, 1)
    # Mane, forelock and tail.
    line = [(0, -0.33, 1.5), (0, -0.52, 1.66), (0, -0.7, 1.85), (0, -0.84, 1.98), (0, -0.94, 1.99)]
    loft([(p, 0.05, w, (0, -0.75, 0.65)) for p, w in zip(line, (0.04, 0.11, 0.12, 0.09, 0.03))], hair, [neck], 7)
    tube([(0, -0.92, 1.97), (0, -1.03, 1.93), (0, -1.1, 1.83)], [0.045, 0.045, 0.012], hair, head, 6)
    tube([(0, 0.74, 1.34), (0, 0.88, 1.3), (0, 0.98, 1.08), (0, 1.0, 0.8), (0, 0.98, 0.55)], [0.04, 0.06, 0.09, 0.085, 0.015], hair, tag + tail, 8)
    _legs(tag, skin, coat(socks) if socks else skin, swap)


OX_POLL = (0, -1.02, 1.36)


def ox(tag="", colour="#c08a55", tail="body"):
    """An ox, for the same bones made with poll=OX_POLL."""
    skin = coat(colour)
    b, neck, head = tag + "body", tag + "neck", tag + "head"
    f = (0, -1, 0)
    loft(
        [
            ((0, 0.8, 1.14), 0.09, 0.12, f), ((0, 0.72, 1.12), 0.25, 0.27, f), ((0, 0.5, 1.08), 0.33, 0.35, f), ((0, 0.15, 1.03), 0.36, 0.38, f),
            ((0, -0.2, 1.05), 0.35, 0.39, f), ((0, -0.45, 1.12), 0.3, 0.41, f), ((0, -0.66, 1.12), 0.23, 0.35, f), ((0, -0.78, 1.12), 0.1, 0.18, f),
        ],
        skin, b, 14, power=2.3,
    )
    loft(
        [((0, -0.5, 1.18), 0.21, 0.33, (0, -1, 0.15)), ((0, -0.75, 1.24), 0.18, 0.27, (0, -1, 0.2)), ((0, -0.95, 1.32), 0.14, 0.19, (0, -1, 0.1)), ((0, -1.08, 1.33), 0.1, 0.12, (0, -1, 0))],
        skin, [neck, b], 12,
    )
    n = (0, -0.75, -0.66)
    pale = M.surface("muzzle", "#d9c3a5", 0.6, vary=0.15)
    loft([((0, -0.98, 1.43), 0.09, 0.08, n), ((0, -1.06, 1.37), 0.125, 0.135, n), ((0, -1.17, 1.26), 0.105, 0.125, n), ((0, -1.29, 1.14), 0.08, 0.095, n)], skin, head, 10)
    loft([((0, -1.27, 1.16), 0.083, 0.098, n), ((0, -1.36, 1.08), 0.09, 0.09, n), ((0, -1.41, 1.04), 0.06, 0.05, n)], pale, head, 10)
    horn = M.surface("horn", "#e6dcc3", 0.5, vary=0.2)
    for k in (-1, 1):
        tube([(k * 0.08, -1.0, 1.46), (k * 0.24, -1.0, 1.5), (k * 0.36, -1.07, 1.6), (k * 0.38, -1.13, 1.74)], [0.045, 0.04, 0.028, 0.006], horn, head, 7)
        ball((0.09, 0.025, 0.045), (k * 0.19, -0.99, 1.38), skin, head, 1, (0, k * 20, 0))
        ball((0.016, 0.026, 0.024), (k * 0.115, -1.13, 1.35), M.surface("eyes", "#1a120e", 0.4, pattern="plain", vary=0, wear=0), head, 1)
    tube([(0, 0.78, 1.3), (0, 0.88, 1.1), (0, 0.9, 0.75)], [0.035, 0.025, 0.02], skin, tag + tail, 6)
    ball((0.045, 0.045, 0.1), (0, 0.9, 0.68), M.hair("#4a3020"), tag + tail, 1)
    _legs(tag, skin, skin, False)


def bridle(tag="", mat=None, reins=True):
    mat = mat or M.leather("#3f2616")
    head = tag + "head"
    n = (0, -0.8, -0.6)
    for c, w, h in (((0, -1.27, 1.6), 0.07, 0.09), ((0, -1.0, 1.825), 0.103, 0.14)):
        a = V(c)
        loft([(a, w, h, n), (a + V(n) * 0.03, w * 0.985, h * 0.985, n)], mat, head, 10, caps=False)
    for k in (-1, 1):
        tube([(k * 0.1, -1.03, 1.77), (k * 0.076, -1.26, 1.58)], 0.013, mat, head, 5)
        ball(0.024, (k * 0.076, -1.28, 1.57), M.bronze(), head, 1)
        if reins:
            tube([(k * 0.08, -1.27, 1.57), (k * 0.16, -0.85, 1.52), (k * 0.1, -0.35, 1.6)], 0.011, mat, [head, tag + "neck"], 4)


def pose(frame, tag="", root=(0, 0, 0), pitch=0.0, roll=0.0, neck=0.0, head=0.0, turn=0.0, tail=(0, 0, 0), legs=None):
    """Poses an animal. pitch above 0 lowers its front. legs: {"FR": (upper, lower)}, where above 0 swings back."""
    # Pitching about the hind feet keeps them on the ground.
    b = frame.set(tag + "body", (pitch, roll, 0), root)
    frame.set(tag + "neck", (neck, 0, turn))
    frame.set(tag + "head", (head, 0, turn * 0.5))
    if tag + "tail" in frame.cast.rig:
        frame.set(tag + "tail", tail)
    for n in NAMES:
        up, low = (legs or {}).get(n, (0, 0))
        frame.set(f"{tag}{n}", (up, 0, 0))
        frame.set(f"{tag}{n}.low", (low, 0, 0))
    return b


GAITS = {  # When each leg starts its step, and how much of the step it stands.
    "walk": ({"FR": 0.0, "BL": 0.25, "FL": 0.5, "BR": 0.75}, 0.6),
    "trot": ({"FR": 0.0, "BL": 0.0, "FL": 0.5, "BR": 0.5}, 0.5),
    "gallop": ({"BR": 0.0, "BL": 0.12, "FR": 0.42, "FL": 0.56}, 0.38),
}


def gait(t, kind="gallop", reach=26, fold=62):
    """Leg angles for a moment from 0 to 1 of an endless run, for `pose`."""
    starts, stand = GAITS[kind]
    out = {}
    for n, start in starts.items():
        u = (t - start) % 1
        if u < stand:
            k = u / stand
            out[n] = (-reach + 2 * reach * k, 4)
        else:
            k = (u - stand) / (1 - stand)
            s = k * k * (3 - 2 * k)
            out[n] = (reach - 2 * reach * s - 10 * math.sin(math.pi * k), fold * math.sin(math.pi * k) ** 0.8 + 4 * (1 - k))
    return out


def run(frame, t, tag="", kind="gallop", reach=26, fold=62, bounce=0.05, root=(0, 0, 0), neck=6):
    """One moment of an endless run on the spot."""
    a = 2 * math.pi * t
    twice = 1 if kind == "gallop" else 2
    return pose(
        frame, tag,
        root=V(root) + V((0, 0, bounce * math.sin(twice * a + 0.6) - bounce * 0.3)),
        pitch=(3.5 if kind == "gallop" else 0.8) * math.sin(twice * a),
        neck=neck + (6 if kind == "gallop" else 3) * math.sin(twice * a + 2.4),
        head=-4 * math.sin(twice * a + 2.4),
        tail=(18 + 6 * math.sin(2 * a), 0, 6 * math.sin(a)) if kind != "walk" else (4, 0, 6 * math.sin(a)),
        legs=gait(t, kind, reach, fold),
    )


def stand(frame, t, tag="", turn=0.0):
    """Waiting: the head nods, the tail swishes and one hind leg rests."""
    s = math.sin(2 * math.pi * t)
    return pose(
        frame, tag, root=(0, 0, 0.004 * s), neck=5 + 4 * s, head=3 * s, turn=turn + 3 * math.sin(2 * math.pi * t + 1),
        tail=(3, 0, 12 * math.sin(4 * math.pi * t)), legs={"BL": (-9, 14), "FR": (-3, 0), "FL": (3, 0)},
    )


def seat(body_moved, forward=0.0, height=1.43):
    """Where a rider's own feet would be, for `Frame.person`: hips just above the animal's back."""
    return body_moved @ Matrix.Translation((0, forward, height - 0.88))


ASTRIDE = {  # Legs of a rider, as people.py poses them.
    "foot_R": (-0.38, -0.1, 0.24), "foot_L": (0.38, -0.1, 0.24), "toe_R": (-14, 0, 0), "toe_L": (-14, 0, 0),
}


def topple(t, side=1):
    """How a struck animal goes down on its side, as something to put before everything else that moves with it."""
    from kit import euler

    def ease(a, b):
        u = max(0.0, min(1.0, (t - a) / (b - a)))
        return u * u * (3 - 2 * u)

    a = 86 * ease(0.2, 0.75)
    m = Matrix.Translation((-0.75 * side * ease(0.2, 0.8), 0, 0.27 * ease(0.2, 0.7))) @ euler((0, a * side, 0)).to_matrix().to_4x4()
    return m
