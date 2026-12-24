"""Shared by the later land units: poses set by where the hands really go, muzzle flashes, and gun crews.

A pose here takes everything people.py does, and also these, measured from the ground under the figure:
right, left  where each hand is          aim, top  which way the held weapon points, and where its sights face
reach        how far along the weapon the left hand holds it, used when `left` is not given
look         which way the head faces, whatever the body does
A hand may also be a function of the time, to follow a moving handle.
"""
import math

import bpy
import kit
import materials as M
import people as P
from early_common import lined
from kit import V, euler, loft
from mathutils import Matrix

HIP, WAIST, MIDDLE = V(P.RIG["hips"][1]), V(P.RIG["chest"][1]), V((0, 0, 1.44))
OURS = ("right", "left", "aim", "top", "reach", "look")


# ---- Moving parts ----


def shift(x=0, y=0, z=0):
    return Matrix.Translation(V((x, y, z)))


def spin(degrees, axis="X", at=(0, 0, 0)):
    """A turn round a line through a point."""
    return Matrix.Translation(V(at)) @ Matrix.Rotation(math.radians(degrees), 4, axis) @ Matrix.Translation(-V(at))


def curve(t, *points):
    """A value that changes smoothly through (time, value) points."""
    for (t0, a), (t1, b) in zip(points, points[1:]):
        if t <= t1:
            u = max(0.0, min(1.0, (t - t0) / max(1e-6, t1 - t0)))
            return a + (b - a) * u * u * (3 - 2 * u)
    return points[-1][1]


# ---- People ----


def settle(pose):
    """Turns the extra parts of a pose into the ones people.py knows."""
    p = {k: V(v) for k, v in pose.items() if k not in OURS}
    hq = euler(p.get("hips_turn", (0, 0, 0)))
    cq = hq @ euler(p.get("chest", (0, 0, 0)))
    hips = Matrix.Translation(HIP + p.get("hips", V((0, 0, 0)))) @ hq.to_matrix().to_4x4() @ Matrix.Translation(-HIP)
    torso = Matrix.Translation(hips @ WAIST) @ cq.to_matrix().to_4x4() @ Matrix.Translation(-WAIST)
    back, unturn = torso.inverted(), cq.inverted()
    if "look" in pose:
        e = (unturn @ euler(pose["look"])).to_euler("XYZ")
        p["head"] = V([math.degrees(a) for a in e])
    if "aim" in pose:
        aim, top = V(pose["aim"]).normalized(), V(pose.get("top", (0, 0, 1)))
        p["tool_R"], p["face_R"] = unturn @ aim, unturn @ top
        if "reach" in pose and "left" not in pose:
            p["hand_L"] = back @ (V(pose["right"]) + aim * pose["reach"]) - MIDDLE
    for hand, key in (("right", "hand_R"), ("left", "hand_L")):
        if hand in pose:
            p[key] = back @ V(pose[hand]) - MIDDLE
    return p


def _blend(a, b, u, t):
    a, b = (x(t) if callable(x) else x for x in (a, b))
    return a + (b - a) * u if isinstance(a, (int, float)) else V(a).lerp(V(b), u)


def act(keys, base):
    """A movement through poses, like people.keyed. Anything left out carries over from the pose before."""
    full, carry = [], dict(base)
    for t, pose in keys:
        carry = {**carry, **pose}
        full.append((t, carry))
    if full[-1][0] == 1 and keys[-1][1] is base:
        # Everything a movement changed on the way goes back too, or the figure jumps when it ends.
        full[-1] = (1, dict(base))

    def at(t):
        i = max(0, min(len(full) - 2, sum(1 for k, _ in full if k <= t) - 1))
        (t0, a), (t1, b) = full[i], full[i + 1]
        u = max(0.0, min(1.0, (t - t0) / max(1e-6, t1 - t0)))
        u = u * u * (3 - 2 * u)
        rest = {**P.REST, "look": (0, 0, 0), "top": (0, 0, 1)}
        return P.solve(settle({k: _blend(a.get(k, rest.get(k)), b.get(k, rest.get(k)), u, t) for k in {**a, **b}}))

    return at


def breathe(base, amounts):
    """Standing still, with a gentle sway added and taken away once each cycle."""

    def at(t):
        s = math.sin(2 * math.pi * t)
        p = {k: v(t) if callable(v) else v for k, v in base.items()}
        for k, v in amounts.items():
            p[k] = V(p.get(k, P.REST.get(k, (0, 0, 0)))) + V(v) * s
        return P.solve(settle(p))

    return at


def stride(base, step=0.34, lift=0.12, lean=6, wide=0.1, sway=0.025, late=0.0):
    """Walking on the spot with the hands kept where the pose puts them. One cycle covers 4 * step metres."""

    def at(t):
        t += late
        p = {k: v(t % 1) if callable(v) else v for k, v in base.items()}
        for s, k, off in (("R", -1, 0.0), ("L", 1, 0.5)):
            u = (t + off) % 1
            if u < 0.5:
                y, z, toe = -step + 4 * step * u, 0.0, 0.0
            else:
                w = (u - 0.5) * 2
                y, z, toe = step - 2 * step * w, math.sin(math.pi * w) * lift, 28 * math.sin(math.pi * w)
            p[f"foot_{s}"], p[f"toe_{s}"] = V((k * wide, y, z)), V((toe, 0, 0))
        bob = abs(math.sin(2 * math.pi * t)) * 0.03
        p["hips"] = V(p.get("hips", (0, 0, 0))) + V((0, 0, bob - 0.045))
        p["chest"] = V(p.get("chest", (0, 0, 0))) + V((lean, 0, 3 * math.sin(2 * math.pi * t)))
        if "aim" in p:
            p["right"] = V(p["right"]) + V((sway * math.sin(2 * math.pi * t), 0, bob - 0.02))
        return P.solve(settle(p))

    return at


def coat(*args, **more):
    """people.tunic with a stiff upper half. These figures turn far at the waist to aim, which creases a soft one."""
    with kit.group() as g:
        P.tunic(*args, **more)
    g.parts[0]["bones"] = "chest"
    lined(g.parts[1])
    for s in "RL":
        # Rounds off the shoulder when the arm reaches forwards.
        kit.ball(0.083, V(P.RIG[f"upper.{s}"][1]) + V((0, 0, -0.005)), args[0], f"upper.{s}", 1)


def fall(base):
    return P.fall(settle({k: v(0) if callable(v) else v for k, v in base.items()}))


def off_edge(anim, height, out):
    """The same fall, for someone standing on something: they come down behind it."""

    def at(t):
        by = shift(0, out * curve(t, (0.2, 0), (0.75, 1), (1, 1)), -height * curve(t, (0.35, 0), (0.85, 1), (1, 1)))
        return {b: by @ m for b, m in anim(t).items()}

    return at


# ---- Muzzle flash. It waits under the ground and jumps to the muzzle for a moment. ----

FLASH = V((0, 0, -20))


def flash_shape(size=1.0, bone="flash", at=FLASH, colour="#ffcf4d"):
    hot = M.surface(f"flash {colour}", colour, 0.9, pattern="plain", vary=0.0, wear=0.0, glow=2.0)
    s = size
    loft([(at, 0.03 * s, 0.03 * s), (at + V((0, 0, 0.12 * s)), 0.1 * s, 0.1 * s), (at + V((0, 0, 0.28 * s)), 0.06 * s, 0.06 * s), (at + V((0, 0, 0.62 * s)), 0.004, 0.004)], hot, bone, 6)
    for k in range(5):
        a = k * math.tau / 5
        d = V((math.cos(a), math.sin(a), 0.55)).normalized()
        loft([(at + d * 0.03 * s, 0.045 * s, 0.045 * s), (at + d * 0.3 * s, 0.003, 0.003)], hot, bone, 4)


def flash_bone(at=FLASH):
    return (None, tuple(at), tuple(at + V((0, 0, 0.2))))


def flashing(anim, rig, holder, muzzle, bursts, bone="flash", at=FLASH, along=(0, 0, 1)):
    """Shows the flash at a point on the part `holder` during each (start, end)."""
    turn = V((0, 0, 1)).rotation_difference(V(along)).to_matrix().to_4x4()

    def out(t):
        world = anim(t)
        for i, (a, b) in enumerate(bursts):
            if a <= t < b:
                held = world[holder] @ P._rest(holder, rig).inverted()
                twist = Matrix.Rotation(i * 0.7, 4, "Z")
                world[bone] = held @ Matrix.Translation(V(muzzle)) @ turn @ twist @ Matrix.Translation(-at) @ P._rest(bone, rig)
        return world

    return out


# ---- Gun crews ----


class Team:
    """A machine and the people who work it, on one skeleton. men: name to (x, y, degrees turned, height of what they stand on)."""

    _kept = []  # people.py remembers skeletons by identity, so they must outlive the model.

    def __init__(self, bones, men):
        self.rig = dict(bones)
        Team._kept.append(self.rig)
        self.at = {}
        for name, (x, y, turn, *height) in men.items():
            m = self.at[name] = Matrix.Translation(V((x, y, *(height or [0])))) @ Matrix.Rotation(math.radians(turn), 4, "Z")
            for b, (parent, head, tail) in P.RIG.items():
                if b == "root" or b.startswith("tool"):
                    continue
                above = None if parent == "root" else f"{name}.{parent}"
                self.rig[f"{name}.{b}"] = (above, tuple(m @ V(head)), tuple(m @ V(tail)))

    def dress(self, name, make):
        """Makes a person's body and clothes and puts them in their place."""
        with kit.group() as g:
            make()
        for o in g.parts:
            o.data.transform(self.at[name])
            o["bones"] = ",".join(f"{name}.{b.replace('tool', 'fore')}" for b in o["bones"].split(","))

    def near(self, name, point):
        """A point on the machine, as that person sees it."""
        return self.at[name].inverted() @ V(point)

    def facing(self, name, direction):
        return self.at[name].to_3x3().inverted() @ V(direction)

    def play(self, machine, **men):
        """machine: time to {bone: how it has moved since it was made}. men: a movement for each person."""

        def at(t):
            out = {b: m @ P._rest(b, self.rig) for b, m in machine(t).items()}
            for name, anim in men.items():
                m = self.at[name]
                for b, world in anim(t).items():
                    full = f"{name}.{b}"
                    if full in self.rig:
                        out[full] = m @ world @ P._rest(b, P.RIG).inverted() @ m.inverted() @ P._rest(full, self.rig)
            return out

        return at


# ---- Pictures ----


def show(key, reach=None):
    """Pictures every movement at its most telling moment, framed without the hidden flash."""
    o = next(x for x in bpy.data.objects if x.type == "MESH")
    xs = [v.co for v in o.data.vertices if v.co.z > -0.5]
    top, wide = max(v.z for v in xs), max(max(abs(v.x), abs(v.y)) for v in xs)
    reach = reach or max(top * 0.56, wide * 0.8)
    for a in list(bpy.data.actions):
        length = int(a.frame_range[1])
        hit = (o.parent or o).get("hit", 0.42)
        share = {"attack": hit, "die": 1.0, "walk": 0.25}.get(a.name, 0)
        kit.picture(f"{key}-{a.name}", clip=a.name, frame=math.ceil(length * share), centre=(0, 0, top * 0.46), reach=reach)
