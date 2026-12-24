"""An elephant: a skeleton, a body, a cloth to cover it and its movements. Used by the units that ride one.

It is an Asian elephant (small ears, two domes on its head), faces -Y and stands 2.2 metres at the shoulder.
- https://en.wikipedia.org/wiki/Asian_elephant and https://en.wikipedia.org/wiki/War_elephant

Its bones carry the names that horse.py uses, so that `pose` and `gait` there move it too. "neck" is its whole head
and "head" is the upper part of its trunk.
"""
import math

import early_common as E
import horse as H
import materials as M
import people as P
from early_common import smooth
from kit import V, ball, custom, euler, lathe, loft, plate, save, tube
from mathutils import Matrix

LEGS = {  # Hip or shoulder, knee, foot.
    "front": ((0.36, -0.6, 1.3), (0.36, -0.62, 0.72), (0.36, -0.62, 0.1)),
    "back": ((0.36, 0.74, 1.3), (0.36, 0.7, 0.7), (0.36, 0.76, 0.1)),
}
# How far back, how high, half the width and half the height.
BODY = ((1.2, 1.5, 0.12, 0.18), (1.08, 1.5, 0.42, 0.48), (0.8, 1.5, 0.6, 0.68), (0.35, 1.46, 0.7, 0.77), (-0.15, 1.46, 0.69, 0.77), (-0.55, 1.53, 0.58, 0.72), (-0.85, 1.62, 0.42, 0.56), (-1.0, 1.66, 0.28, 0.4))
HEAD = ((-0.78, 1.72, 0.32, 0.38), (-1.0, 1.86, 0.38, 0.47), (-1.25, 1.93, 0.37, 0.49), (-1.45, 1.88, 0.29, 0.41), (-1.6, 1.78, 0.2, 0.27))
FORWARD = (0, -1, 0)


def bones(cast):
    """16 bones, so that two people without legs still fit in the same model."""
    cast.add("body", None, (0, 0, 1.45), (0, -0.5, 1.45))
    cast.add("neck", "body", (0, -0.85, 1.75), (0, -1.5, 1.85))
    cast.add("head", "neck", (0, -1.56, 1.78), (0, -1.8, 1.3))
    cast.add("trunk2", "head", (0, -1.8, 1.3), (0, -1.84, 0.82))
    cast.add("trunk3", "trunk2", (0, -1.84, 0.82), (0, -1.92, 0.4))
    cast.add("tail", "body", (0, 1.16, 1.75), (0, 1.26, 1.0))
    for s, k in (("R", -1), ("L", 1)):
        cast.add(f"ear{s}", "neck", (k * 0.36, -1.08, 2.0), (k * 0.6, -0.8, 1.8))
    for n in H.NAMES:
        hip, knee, foot = _leg(n)
        cast.add(n, "body", hip, knee)
        cast.add(f"{n}.low", n, knee, foot)


def _leg(n):
    k = -1 if n[1] == "R" else 1
    return [V((x * k, y, z)) for x, y, z in LEGS["front" if n[0] == "F" else "back"]]


def skin(colour="#77706b"):
    return M.surface(f"elephant {colour}", colour, 0.92, scale=9, vary=0.22, bump=0.5, wear=0.25)


def body(colour="#77706b", tusks=True):
    grey, pink = skin(colour), M.surface("pale skin", "#a58d84", 0.9, scale=9, vary=0.3, bump=0.4)
    loft([((0, y, z), w, h, FORWARD) for y, z, w, h in BODY], grey, "body", 18, power=2.2)
    loft([((0, y, z), w, h, FORWARD) for y, z, w, h in HEAD], grey, ["neck"], 16)
    # The neck, which bends with both.
    loft([((0, -0.62, 1.62), 0.42, 0.52, FORWARD), ((0, -0.8, 1.7), 0.39, 0.49, FORWARD), ((0, -1.0, 1.82), 0.33, 0.42, FORWARD)], grey, ["body", "neck"], 14)
    for k in (-1, 1):
        ball((0.19, 0.25, 0.17), (k * 0.14, -1.2, 2.31), grey, "neck", 2)
        ball((0.03, 0.045, 0.036), (k * 0.285, -1.43, 1.96), M.surface("eyes", "#1a120e", 0.4, pattern="plain", vary=0, wear=0), "neck", 1)
        # Ears hang back from the head like the map of India.
        shape = [(0, 0.16), (0.2, 0.27), (0.44, 0.17), (0.56, -0.06), (0.46, -0.36), (0.3, -0.62), (0.14, -0.5), (0, -0.2)]
        plate(shape, 0.035, grey, f"ear{'R' if k < 0 else 'L'}", (k * 0.35, -1.1, 2.0), (k * 0.62, 0.78, 0), (0, 0.08, 1), 0.01)
        plate([(x * 0.85 + 0.04, z * 0.85 - 0.02) for x, z in shape], 0.03, pink, f"ear{'R' if k < 0 else 'L'}", (k * 0.363, -1.112, 2.0), (k * 0.62, 0.78, 0), (0, 0.08, 1), 0)
        if tusks:
            ivory = M.surface("tusk", "#efe4c8", 0.35, scale=5, vary=0.12)
            tube([(k * 0.16, -1.5, 1.62), (k * 0.21, -1.72, 1.4), (k * 0.23, -1.98, 1.27), (k * 0.2, -2.24, 1.3)], [0.065, 0.06, 0.045, 0.008], ivory, "neck", 8)
            tube([(k * 0.157, -1.47, 1.66), (k * 0.185, -1.61, 1.5)], [0.095, 0.08], grey, "neck", 8)
    # Trunk and lower lip.
    tube([(0, -1.48, 1.86), (0, -1.68, 1.6), (0, -1.79, 1.32), (0, -1.83, 1.05), (0, -1.84, 0.82), (0, -1.86, 0.58), (0, -1.95, 0.4)], [0.21, 0.185, 0.15, 0.125, 0.105, 0.085, 0.065], grey, ["head", "trunk2", "trunk3"], 10)
    tube([(0, -1.3, 1.5), (0, -1.52, 1.42), (0, -1.64, 1.44)], [0.16, 0.09, 0.03], pink, "neck", 8)
    tube([(0, 1.14, 1.78), (0, 1.25, 1.5), (0, 1.27, 1.1)], [0.05, 0.032, 0.022], grey, "tail", 6)
    ball((0.045, 0.045, 0.12), (0, 1.27, 1.02), M.hair("#231a16"), "tail", 1)
    nail = M.surface("nail", "#cfc3b0", 0.6, vary=0.15)
    for n in H.NAMES:
        hip, knee, foot = _leg(n)
        front = n[0] == "F"
        tube([hip + V((0, 0, 0.15)), hip.lerp(knee, 0.4), knee + V((0, 0, 0.04))], [0.24, 0.215, 0.165] if front else [0.32, 0.26, 0.175], grey, n, 11)
        tube([knee + V((0, 0, 0.08)), knee.lerp(foot, 0.5), foot + V((0, 0, 0.06)), foot - V((0, 0, 0.1))], [0.165, 0.15, 0.17, 0.195], grey, f"{n}.low", 11)
        for i in (-1, 0, 1):
            a = i * 0.6
            ball((0.045, 0.025, 0.04), (foot.x + math.sin(a) * 0.185, foot.y - math.cos(a) * 0.185, 0.045), nail, f"{n}.low", 1)


def cloth(mat, y0, y1, reach=80, grow=0.03, part=BODY, where="body", rows=6, steps=14, power=2.2):
    """Cloth that lies on the body or on the head. reach is how many degrees down each side it goes."""
    verts = []
    for j in range(rows):
        y = y0 + (y1 - y0) * j / (rows - 1)
        (a, b) = next(((p, q) for p, q in zip(part, part[1:]) if q[0] <= y <= p[0]))
        u = (a[0] - y) / (a[0] - b[0])
        z, w, h = (p + (q - p) * u for p, q in zip(a[1:], b[1:]))
        for i in range(steps + 1):
            t = math.radians(-reach + 2 * reach * i / steps)
            s, c = math.sin(t), math.cos(t)
            verts.append((math.copysign(abs(s) ** (2 / power), s) * (w + grow), y, z + math.copysign(abs(c) ** (2 / power), c) * (h + grow)))
    n = steps + 1
    return E.lined(custom(verts, [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(rows - 1) for i in range(steps)], mat, where, True), 0.024)


def dressed(main, trim, gold):
    """Cloths in the country's colours, ropes, bells and rings on the feet."""
    cloth(main, -0.52, 0.78, 84, 0.03, rows=7)
    for y in (-0.52, 0.78):
        cloth(trim, y - 0.055, y + 0.055, 85, 0.045, rows=2)
    rope = M.linen("#c9b182")
    for y in (-0.3, 0.55):
        cloth(rope, y - 0.03, y + 0.03, 178, 0.06, rows=2, steps=20)
    # A cloth hangs from a band round the brow, over the top of the trunk.
    cloth(trim, -1.58, -1.47, 66, 0.035, HEAD, "neck", rows=2, steps=12, power=2)
    n = (0, 0.55, 0.835)
    for size, mat, thick in ((1.0, trim, 0.05), (0.8, main, 0.07)):
        plate([(x * size, z * size - 0.02) for x, z in ((-0.19, 0.0), (0.19, 0.0), (0.16, -0.36), (0, -0.52), (-0.16, -0.36))], thick, mat, ["neck", "head"], (0, -1.62, 2.12), up=n, bevel=0)
    lathe([(0, 0.05), (0.08, 0.035), (0.1, 0)], gold, "neck", 12, (0, -1.6, 2.13), (0, -0.83, 0.55))
    for k in (-1, 1):
        # Bells hang from the cloth, and from a rope round the neck.
        for y in (-0.35, 0.1, 0.55):
            tube([(k * 0.735, y, 1.42), (k * 0.74, y, 1.26)], 0.012, rope, "body", 4)
            lathe([(0, 0.0), (0.075, 0.0), (0.05, 0.08), (0, 0.11)], gold, "body", 9, (k * 0.745, y, 1.16))
    for n in H.NAMES:
        foot = _leg(n)[2]
        lathe([(0.17, 0), (0.198, 0.0), (0.19, 0.05), (0.165, 0.05)], gold, f"{n}.low", 12, (foot.x, foot.y, 0.17))


def astride(parts, angle, out):
    """Bends the legs of someone who will only ever sit: thighs forwards by angle, then apart by out degrees."""
    hip, knee = 0.95, 0.52
    for o in parts:
        if "thigh" not in o["bones"] and "shin" not in o["bones"]:
            continue
        # A piece round both legs, such as a skirt, opens evenly from the middle.
        for v in o.data.vertices:
            p = v.co.copy()
            share = max(0.0, min(1.0, (hip - p.z) / 0.12))
            if p.z < knee:
                p = V((0, 0, knee)) + euler((angle, 0, 0)) @ (p - V((0, 0, knee)))
            if v.co.z < hip:
                side = max(-1.0, min(1.0, v.co.x / 0.1))
                at = V((side * 0.1, 0, hip))
                p = at + euler((0, 0, side * out * share)) @ (euler((-angle * share, 0, 0)) @ (p - at))
            v.co = p


NO_LEGS = ("root", "thigh.R", "shin.R", "thigh.L", "shin.L", "tool.L")


def moves(name, cast, crew, charge, count, space, machine=None, hit=0.42):
    """Saves an elephant with its riders.

    crew: {tag: (where the hips are, pose, keys of the attack)}. charge: it strikes with trunk and tusks, or else
    it stands firm while its riders shoot. machine(frame, clip, t) moves whatever else is on its back.
    """
    calm = {k: P.wave(p, {"chest": (1.5, 0, 2), "head": (0, 0, 6)}) for k, (_, p, _) in crew.items()}
    going = {k: P.wave({**p, "chest": tuple(V(p.get("chest", (0, 0, 0))) + V((4, 0, 0)))}, {"chest": (3, 2, 0)}) for k, (_, p, _) in crew.items()}
    fight = {k: E.strike(keys, p) for k, (_, p, keys) in crew.items()}
    falls = {k: P.fall(p) for k, (_, p, _) in crew.items()}

    def spot(tag):
        return Matrix.Translation(V(crew[tag][0]) - V((0, 0, 0.88)))

    def soft(f, t, flap=8, curl=(0, 0, 0), sway=5):
        a = 2 * math.pi * t
        f.set("trunk2", (curl[1] + 3 * math.sin(a), sway * math.sin(a), 0))
        f.set("trunk3", (curl[2] + 5 * math.sin(a + 0.8), 0, 0))
        for s, k in (("R", -1), ("L", 1)):
            f.set(f"ear{s}", (0, 0, k * (-flap * (0.5 + 0.5 * math.sin(2 * a + 0.4 * k)))))

    def frame(kind, t):
        f = E.Frame(cast)
        a = 2 * math.pi * t
        poses = calm
        if kind == "idle":
            b = H.pose(f, root=(0, 0, 0.006 * math.sin(a)), neck=2.5 * math.sin(a), head=3 * math.sin(a + 1), turn=3 * math.sin(a + 0.5), tail=(4, 0, 12 * math.sin(2 * a)), legs={"BL": (-5, 9), "FR": (-2, 0), "FL": (2, 0)})
            soft(f, t, 12)
        elif kind == "walk":
            poses = going
            b = H.pose(f, root=(0, 0, 0.02 * math.sin(2 * a)), pitch=1.2 * math.sin(2 * a), roll=1.6 * math.sin(a), neck=3 * math.sin(2 * a + 1), head=5 * math.sin(2 * a), tail=(8, 0, 8 * math.sin(a)), legs=H.gait(t, "walk", 17, 34))
            soft(f, t, 10, sway=7)
        elif kind == "attack":
            poses = fight
            if charge:
                go = smooth(t, (0, 0), (hit, 1), (0.62, 0.9), (1, 0))
                rear = smooth(t, (0, 0), (0.22, -9), (hit, 5), (0.7, 0), (1, 0))
                lift = smooth(t, (0, 0), (0.24, 1), (hit, -0.35), (0.62, 0), (1, 0))
                k = smooth(t, (0, 0), (0.15, 1), (0.8, 1), (1, 0))
                legs = {n: (x * k, y * k) for n, (x, y) in H.gait((t * 2) % 1, "walk", 18, 36).items()}
                b = H.pose(f, root=(0, -0.5 * go, 0.02 * k), pitch=rear, neck=-16 * lift, head=-62 * lift, tail=(3 + 14 * k, 0, 0), legs=legs)
                soft(f, 0, 0, (0, -52 * max(0, lift), -46 * max(0, lift)), 0)
                for s, w in (("R", 1), ("L", -1)):
                    f.set(f"ear{s}", (0, 0, w * 26 * smooth(t, (0, 0), (0.2, 1), (0.6, 1), (1, 0))))
            else:
                jolt = smooth(t, (hit, 0), (hit + 0.05, 1), (0.75, 0), (1, 0))
                b = H.pose(f, root=(0, 0.06 * jolt, 0), pitch=-2.5 * jolt, neck=8 * smooth(t, (0, 0), (0.25, 1), (0.6, 1), (1, 0)) - 6 * jolt, head=4 * jolt, tail=(4 + 14 * jolt, 0, 0))
                soft(f, t, 12)
        else:
            k = smooth(t, (0.05, 0), (0.65, 1), (1, 1))
            b = H.pose(
                f, root=(0, -0.05 * k, -0.68 * k), pitch=smooth(t, (0, 0), (0.3, 7), (0.7, 1), (1, 1)), roll=5 * k, neck=smooth(t, (0, 0), (0.18, -12), (0.75, 20), (1, 20)), head=-30 * k, tail=(3, 0, 0),
                legs={"FR": (-76 * k, 148 * k), "FL": (-70 * k, 142 * k), "BR": (-76 * k, 146 * k), "BL": (-70 * k, 140 * k)},
            )
            soft(f, 0, 0, (0, -34 * k, -36 * k), 0)
        for i, tag in enumerate(crew):
            on = b @ spot(tag)
            if kind == "die":
                # Riders slide off to the side.
                side = 1 if i % 2 else -1
                down = Matrix.Translation((side * 1.25, -0.3 + 0.7 * i, 0)) @ euler((0, 0, side * -50)).to_matrix().to_4x4()
                f.person(tag, falls[tag](t), on.lerp(down, smooth(t, (0.15, 0), (0.7, 1), (1, 1))))
            else:
                f.person(tag, poses[tag](t), on)
        if machine:
            machine(f, kind, t)
        return f.out

    save(
        f"units/{name}", cast.rig, {k: (s, lambda t, k=k: frame(k, t)) for k, s in (("idle", 3.2), ("walk", 1.5), ("attack", 1.5), ("die", 1.7))},
        texture=768, limit=5800, info={"count": count, "hit": hit, "space": space},
    )
