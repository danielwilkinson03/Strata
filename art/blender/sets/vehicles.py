"""Vehicles from the first tanks to robots: tanks, an attack helicopter and the two missile launchers.

Every machine is a tree of joints. A pose says how far each joint has slid and turned, and `Machine`
works out the rest. Tracks really run: each stretch of links moves on by one link and starts again.
"""
import math
import random

import kit
import materials as M
from kit import V, ball, box, custom, euler, lathe, loft, plate, save, tube
from mathutils import Matrix
from people import _rest

X = (1, 0, 0)
TAU = 2 * math.pi


# ---- Surfaces ----


def paint(colour):
    return M.surface(f"army paint {colour}", colour, 0.62, 0.05, scale=4, vary=0.22, bump=0.12, wear=0.55)


def rubber():
    return M.surface("rubber", "#4a4744", 0.9, scale=8, vary=0.25, bump=0.3, wear=0.5)


def track_steel():
    return M.surface("track steel", "#83776a", 0.6, 0.5, scale=7, vary=0.35, bump=0.3, wear=0.9)


def dark():
    return M.surface("dark parts", "#3c4043", 0.5, 0.45, scale=6, vary=0.2, bump=0.12, wear=0.7)


def hole():
    return M.surface("holes", "#15161a", 0.8, pattern="plain", vary=0.05, wear=0)


def glass():
    return M.surface("dark glass", "#1b3040", 0.12, 0.25, pattern="plain", vary=0.1, wear=0.25)


def light(colour="#7ff0ff"):
    return M.surface(f"light {colour}", colour, 0.3, pattern="plain", vary=0, wear=0)


def fire(colour):
    return M.surface(f"fire {colour}", colour, 1.0, pattern="plain", vary=0.15, scale=5, wear=0)


# ---- Joints and movement ----


def smooth(t, a=0.0, b=1.0):
    u = max(0.0, min(1.0, (t - a) / (b - a)))
    return u * u * (3 - 2 * u)


def curve(t, *keys):
    """A value that eases through (time, value) points."""
    for (t0, a), (t1, b) in zip(keys, keys[1:]):
        if t <= t1:
            return a + (b - a) * smooth(t, t0, t1)
    return keys[-1][1]


def shift(*at):
    return Matrix.Translation(V(at))


def spin(degrees, pivot=(0, 0, 0)):
    return shift(*pivot) @ euler(degrees).to_matrix().to_4x4() @ shift(*(-V(pivot)))


_machines = []  # Kept, because resting places are remembered by rig.


DEEP = 5.0  # Metres under the ground where flames wait to be seen.


class Machine:
    def __init__(self):
        self.rig = {"root": (None, (0, 0, 0), (0, 0, 0.3))}
        self.parked = {}
        self.tracks = []
        self.wheels = []
        _machines.append(self)

    def joint(self, name, parent, at):
        self.rig[name] = (parent, tuple(at), tuple(V(at) + V((0, 0, 0.2))))
        return name

    def extra(self, name):
        """Flames and flying missiles. Made far below so that no shadow is baked in, and kept well under the ground, even on a slope."""
        at = V((3.0 * (len(self.parked) - 1), 0, -6))
        self.rig[name] = ("root", tuple(at), tuple(at + V((0, 0, 0.2))))
        self.parked[name] = at
        return at

    def pose(self, moves, places=None, drive=0.0):
        """moves: joint to (slide, turn in degrees). places: extra to (joint, matrix). drive: metres rolled."""
        done = {}

        def of(name):
            if name not in done:
                parent, head, _ = self.rig[name]
                above = of(parent) if parent else Matrix()
                slide, turn = moves.get(name, ((0, 0, 0), (0, 0, 0)))
                done[name] = above @ shift(*slide) @ spin(turn, head)
            return done[name]

        for name, at in self.parked.items():
            if places and name in places:
                joint, m = places[name]
            else:
                joint, m = "root", shift(0, 0, -DEEP)
            done[name] = of(joint) @ m @ shift(*-at)
        for bone, kind, a, pitch, r in self.tracks:
            f = (drive / pitch) % 1.0
            step = shift(0, a[0] * pitch * f, a[1] * pitch * f) if kind == "run" else spin((math.degrees(pitch * f / r), 0, 0), (0, *a))
            done[bone] = of("root") @ step
        for bone, at, r in self.wheels:
            done[bone] = of("root") @ spin((math.degrees(drive / r), 0, 0), at)
        return {b: of(b) @ _rest(b, self.rig) for b in self.rig}


def front(o, d):
    """Turns an open dish or the inside of a pipe to face d. The game draws only the front of a surface."""
    if sum((p.normal * p.area for p in o.data.polygons), V((0, 0, 0))).dot(V(d)) < 0:
        o.data.flip_normals()
    return o


def track(m, name, circles, x, width, pitch=0.22, thick=0.07):
    """A belt of links on both sides round some wheels, given as (y, z, radius) with the top run going forward."""
    c = [(V((y, z)), r + thick / 2) for y, z, r in circles]
    n = []
    for i, (a, ra) in enumerate(c):
        b, rb = c[(i + 1) % len(c)]
        d = b - a
        u = d.normalized()
        s = -(rb - ra) / d.length
        n.append(u * s + V((u.y, -u.x)) * math.sqrt(1 - s * s))
    parts = []
    for i, (a, ra) in enumerate(c):
        k = (i + 1) % len(c)
        b, rb = c[k]
        p, q = a + n[i] * ra, b + n[i] * rb
        parts.append(("run", p, q, (q - p).length, n[i]))
        a0 = math.atan2(n[i].y, n[i].x)
        parts.append(("arc", b, rb, ((math.atan2(n[k].y, n[k].x) - a0) % TAU) * rb, a0))
    total = sum(p[3] for p in parts)
    count = round(total / pitch)
    pitch = total / count
    steel = track_steel()

    def at(s):
        for j, (kind, a, b, length, extra) in enumerate(parts):
            if s < length or j == len(parts) - 1:
                if kind == "run":
                    return j, a.lerp(b, s / length), extra
                w = extra + s / b
                out = V((math.cos(w), math.sin(w)))
                return j, a + out * b, out
            s -= length

    for j, (kind, a, b, length, _) in enumerate(parts):
        bone = m.joint(f"{name}{j}", "root", (0, *(a if kind == "arc" else a.lerp(b, 0.5))))
        d = (b - a).normalized() if kind == "run" else a
        m.tracks.append((bone, "run" if kind == "run" else "arc", tuple(d), pitch, b if kind == "arc" else 0))
    for side in (-1, 1):
        # The belt under the links keeps still. Only the links on it are seen to move.
        ring = []
        for j, (kind, a, b, length, extra) in enumerate(parts):
            steps = max(1, math.ceil(length / b / 0.45)) if kind == "arc" else 1
            for i in range(steps):
                _, p, out = at(sum(q[3] for q in parts[:j]) + length * (i + 0.02) / steps)
                ring.append((p, out))
        verts, faces = [], []
        for p, out in ring:
            for h, w in ((-0.5, -0.42), (-0.5, 0.42), (0.25, 0.42), (0.25, -0.42)):
                e = p + out * h * thick
                verts.append((side * x + w * width, e.x, e.y))
        for i in range(len(ring)):
            k = (i + 1) % len(ring)
            for h in range(4):
                g = (h + 1) % 4
                faces.append((i * 4 + h, i * 4 + g, k * 4 + g, k * 4 + h))
        custom(verts, faces, rubber(), "root")
        for i in range(count):
            j, p, out = at((i + 0.5) * pitch)
            turn = math.degrees(math.atan2(out.y, out.x)) - 90
            # A block without its underside, which nobody sees.
            q = euler((turn, 0, 0))
            corners = [(a * width / 2, b * pitch * 0.36, h * thick / 2) for h in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            sides = [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
            custom([V((side * x, p.x, p.y)) + q @ V(c) for c in corners], sides, steel, f"{name}{j}")
    return pitch


def wheel(m, name, at, r, width, x, colour, spokes=6, tyre=0.2, sides=14):
    """The same wheel on both sides, turning on one axle."""
    y, z = at
    m.joint(name, "root", (0, y, z))
    m.wheels.append((name, (0, y, z), r))
    for s in (-1, 1):
        o, k = (s * x, y, z), (s, 0, 0)
        w = width / 2
        i = r * (1 - tyre)
        lathe([(0, -w), (r, -w), (r, w * 0.6), (r * 0.94, w), (i, w)], rubber(), name, sides, o, k)
        front(lathe([(0, w * 0.45), (i * 0.86, w * 0.55), (i * 1.01, w)], colour, name, sides, o, k), k)
        lathe([(i * 0.34, w * 0.4), (i * 0.3, w * 1.1), (0, w * 1.1)], colour, name, 6, o, k)
        for n in range(spokes):
            a = TAU * n / spokes
            d, e = V((0, math.cos(a), math.sin(a))), V((0, -math.sin(a), math.cos(a)))
            c = V((s * (x + w * 0.58), y, z))
            low = [c + d * i * u + e * i * v for u, v in ((0.32, -0.09), (0.84, -0.11), (0.84, 0.11), (0.32, 0.09))]
            high = [q + V((s * w * 0.2, 0, 0)) for q in low]
            front(custom(low + high, [(4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6)], dark(), name), k)


def block(low, high, z0, z1, mat, bones, bevel=0.02):
    """A solid between two outlines seen from above, for armour with sloping sides."""
    n = len(low)
    verts = [(x, y, z0) for x, y in low] + [(x, y, z1) for x, y in high]
    faces = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return custom(verts, faces, mat, bones, bevel=bevel)


def mirror(points):
    """The whole outline from its right half, given from front to back."""
    return points + [(-x, y) for x, y in reversed(points)]


def side_cut(outline, width, mat, bones, bevel=0.02, x=0.0):
    """A solid with this outline seen from the side, as (y, z)."""
    return plate(outline, width, mat, bones, (x, 0, 0), (0, 1, 0), (0, 0, 1), bevel)


def cylinder(a, b, r, mat, bones, sides=12, r2=None):
    a, b = V(a), V(b)
    return lathe([(0, 0), (r, 0), (r2 or r, (b - a).length), (0, (b - a).length)], mat, bones, sides, a, b - a)


def hollow(a, b, r, mat, bones, sides=10, inside=0.72):
    """A pipe with a dark open end at b."""
    a, b = V(a), V(b)
    h = (b - a).length
    lathe([(0, 0), (r, 0), (r, h), (r * inside, h)], mat, bones, sides, a, b - a)
    front(lathe([(r * inside, h), (r * inside * 0.8, h - r * 0.6), (0, h - r * 0.6)], hole(), bones, sides, a, b - a), b - a)


def flames(m, name, size, along=(0, -1, 0)):
    """A muzzle flash: a hot core with tongues round it, pointing forwards."""
    at = m.extra(name)
    d = V(along)
    q = V((0, 0, 1)).rotation_difference(d)
    lathe([(0, -0.05 * size), (0.2 * size, 0.18 * size), (0.13 * size, 0.6 * size), (0, 1.1 * size)], fire("#fff3b8"), name, 7, at, d)
    for i in range(6):
        a = TAU * i / 6
        out = q @ V((math.cos(a), math.sin(a), 0))
        tip = at + out * 0.62 * size + d * (0.35 + 0.25 * (i % 2)) * size
        tube([at + d * 0.05 * size, at.lerp(tip, 0.45) + d * 0.02, tip], [0.05 * size, 0.13 * size, 0.004], fire("#ffa52e"), name, 5)


def blast(m, size, seed=3):
    """The fireball when a machine is destroyed."""
    at = m.extra("blast")
    r = random.Random(seed)
    for i in range(7):
        a = TAU * i / 7
        p = at + V((math.cos(a) * 0.42, math.sin(a) * 0.42, r.uniform(-0.1, 0.35))) * size
        ball(r.uniform(0.26, 0.38) * size, p, fire(("#ff9a28", "#e8591a", "#ffc545")[i % 3]), "blast", 1)
    ball(0.5 * size, at + V((0, 0, 0.42 * size)), fire("#ffe07a"), "blast", 1)
    for i in range(4):
        a = TAU * (i + 0.4) / 4
        tip = at + V((math.cos(a) * 0.95, math.sin(a) * 0.95, 0.75)) * size
        tube([at, at.lerp(tip, 0.5), tip], [0.16 * size, 0.11 * size, 0.01], fire("#ffa52e"), "blast", 5)


def bursting(t, joint, low, high, start=0.08, stop=0.42, y=0.0):
    """Where the fireball is: up out of the machine, turning, then gone."""
    if not start <= t < stop:
        return {}
    u = (t - start) / (stop - start)
    rise = math.sin(math.pi * min(1, u * 1.15) * 0.8)
    return {"blast": (joint, shift(0, y, low + (high - low) * rise) @ spin((0, 0, 140 * u)))}


def look(key, centre, reach, frames):
    """Pictures of the moments that matter."""
    import bpy

    for clip, shares in frames.items():
        for i, share in enumerate(shares):
            length = bpy.data.actions[clip].frame_range[1]
            kit.picture(f"{key}-{clip}{i or ''}", 560, centre, reach, clip=clip, frame=round(length * share))


# ---- Tanks ----


def tank_clips(m, muzzle, turret, travel, wheel_r, fold, top=1.2, recoil=0.26, elevate=4.0, toss=1.0, flash="flash"):
    """Movement for anything with tracks and a gun. travel is what one loop covers, in whole links."""
    step = 360 / fold  # A whole number of spokes on every loop, so that the loop has no jump.
    roll = math.radians(max(1, round(math.degrees(travel / wheel_r) / step)) * step)  # Radians every loop.

    def idle(t):
        s = math.sin(TAU * t)
        return m.pose({
            "turret": ((0, 0, 0), (0, 0, 7 * s)),
            "gun": ((0, 0, 0), (-1.5 - 1.5 * math.sin(TAU * t + 1), 0, 0)),
            "hull": ((0, 0, 0.004 * math.sin(TAU * t * 9)), (0, 0, 0)),
        })

    def walk(t):
        out = m.pose({
            "hull": ((0, 0, 0.018 * math.sin(TAU * t * 2)), (1.1 * math.sin(TAU * t), 0.8 * math.sin(TAU * t * 2 + 1), 0)),
            "turret": ((0, 0, 0), (0, 0, 1.5 * math.sin(TAU * t))),
            "gun": ((0, 0, 0), (-1.5 - 1.4 * math.sin(TAU * t), 0, 0)),
        }, drive=travel * t)
        for bone, at, _ in m.wheels:
            out[bone] = spin((math.degrees(roll * t), 0, 0), at) @ _rest(bone, m.rig)
        return out

    def attack(t):
        fired = t - 0.32
        kick = 0.0 if fired < 0 else math.exp(-fired * 9) * min(1, fired * 30)
        rock = 0.0 if fired < 0 else math.exp(-fired * 7) * math.sin(fired * 24) * (1 - smooth(t, 0.85, 1))
        places = {}
        if 0 <= fired < 0.1:
            places["flash"] = ("barrel", shift(*muzzle) @ spin((0, fired * 900, 0)))
        return m.pose({
            "gun": ((0, 0, 0), (-1.5 - curve(t, (0, 0.8415 * 1.5), (0.22, elevate), (0.6, elevate), (1, 0.8415 * 1.5)), 0, 0)),
            "barrel": ((0, recoil * kick * (1 - smooth(t, 0.85, 1)), 0), (0, 0, 0)),
            "hull": ((0, 0.07 * rock, 0), (-3.4 * rock, 0, 0)),
        }, places)

    def die(t):
        fly = smooth(t, 0.1, 0.72) if t < 0.72 else 1.0
        u = max(0.0, min(1.0, (t - 0.1) / 0.58))
        up = 4 * u * (1 - u) * toss
        settle = 0.05 * math.exp(-(t - 0.68) * 14) * abs(math.sin((t - 0.68) * 26)) if t > 0.68 else 0
        jolt = math.exp(-abs(t - 0.13) * 16) * (1 if t > 0.06 else 0)
        side, turn = turret
        return m.pose({
            "root": ((0, 0, 0.12 * jolt - 0.05 * smooth(t, 0.2, 0.6)), (3 * jolt + 3 * smooth(t, 0.2, 0.7), -4 * smooth(t, 0.15, 0.6), 0)),
            "turret": ((side[0] * fly, side[1] * fly, side[2] * fly + up + settle), tuple(a * fly for a in turn)),
            "gun": ((0, 0, 0), (curve(t, (0, -2.8), (0.3, -8), (0.75, 7), (1, 7)), 0, 0)),
        }, bursting(t, "root", 0.3, top))

    return {"idle": (2.6, idle), "walk": (1.0, walk), "attack": (1.2, attack), "die": (1.4, die)}


def tank_joints(m, turret, gun):
    m.joint("hull", "root", (0, 0, 0.5))
    m.joint("turret", "hull", turret)
    m.joint("gun", "turret", gun)
    m.joint("barrel", "gun", gun)


def tank():
    # After the T-34-85: https://en.wikipedia.org/wiki/T-34
    m = Machine()
    green, main, trim = paint("#6c7048"), M.main_paint(), M.trim_paint()
    tank_joints(m, (0, -0.2, 1.2), (0, -0.85, 1.46))
    x = 0.77
    pitch = track(m, "track", [(1.6, 0.6, 0.24), (-1.62, 0.59, 0.21), (-1.2, 0.4, 0.33), (1.2, 0.4, 0.33)], x, 0.44)
    for i in range(5):
        wheel(m, f"wheel{i}", (-1.2 + 0.6 * i, 0.4), 0.33, 0.34, x, green)
    wheel(m, "idler", (-1.62, 0.59), 0.21, 0.3, x, green, tyre=0.12, sides=12)
    wheel(m, "drive", (1.6, 0.6), 0.24, 0.3, x, green, tyre=0.12, sides=12)

    side_cut([(-1.9, 0.72), (-1.5, 0.36), (1.6, 0.36), (1.92, 0.74), (1.62, 1.0), (-1.62, 1.0)], 1.06, green, "hull")
    block(mirror([(0.98, -1.6), (0.98, 1.72)]), mirror([(0.72, -1.12), (0.72, 1.42)]), 0.97, 1.24, green, "hull", 0.025)
    # A broad band of country colour across the front, and on the engine deck.
    block(mirror([(0.86, -1.63), (0.86, -1.36)]), mirror([(0.7, -1.2), (0.7, -0.98)]), 0.99, 1.262, main, "hull", 0.01)
    box((1.14, 0.62, 0.05), (0, 1.06, 1.25), main, "hull", 0.015)
    for s in (-1, 1):
        box((0.46, 3.5, 0.035), (s * x, 0, 0.985), green, "hull", 0.01)
        box((0.46, 0.28, 0.035), (s * x, -1.84, 0.93), main, "hull", 0.01, (28, 0, 0))
        box((0.46, 0.24, 0.035), (s * x, 1.84, 0.94), main, "hull", 0.01, (-28, 0, 0))
        # Spare fuel in drums, as the crews carried it.
        for y in (0.3, 0.98):
            cylinder((s * 0.86, y - 0.28, 1.13), (s * 0.86, y + 0.28, 1.13), 0.125, green, "hull", 12)
            for d in (-0.16, 0.16):
                lathe([(0.13, -0.018), (0.14, 0), (0.13, 0.018)], dark(), "hull", 12, (s * 0.86, y + d, 1.13), (0, 1, 0))
        hollow((s * 0.3, 1.62, 0.92), (s * 0.3, 1.98, 0.9), 0.075, dark(), "hull", 9)
        box((0.09, 0.1, 0.09), (s * 0.62, -1.42, 1.16), dark(), "hull", 0.015)
        lathe([(0, 0), (0.06, 0.0), (0.066, 0.05), (0, 0.06)], light("#ffeeb5"), "hull", 9, (s * 0.62, -1.47, 1.16), (0, -1, 0))
        tube([(s * 0.5, -1.7, 0.85), (s * 0.5, -1.86, 0.82), (s * 0.5, -1.86, 0.72), (s * 0.5, -1.74, 0.7)], 0.03, dark(), "hull", 6)
    for i in range(6):
        box((0.9, 0.045, 0.05), (0, 0.84 + 0.088 * i, 1.28), dark(), "hull", 0)
    box((0.5, 0.05, 0.3), (-0.2, -1.42, 1.14), green, "hull", 0.02, (-60, 0, 0))
    ball(0.12, (0.4, -1.4, 1.12), dark(), "hull", 2)
    hollow((0.4, -1.45, 1.13), (0.4, -1.74, 1.15), 0.035, dark(), "hull", 7)
    tube([(-0.56, 1.45, 1.27), (-0.6, 0.6, 1.27), (-0.6, -0.4, 1.27), (-0.5, -0.9, 1.27)], 0.025, dark(), "hull", 5)

    c = -0.12
    loft([((0, c, 1.2), 0.5, 0.62), ((0, c, 1.28), 0.66, 0.84), ((0, c + 0.02, 1.5), 0.6, 0.8), ((0, c + 0.03, 1.66), 0.5, 0.68), ((0, c + 0.03, 1.72), 0.38, 0.54)], main, "turret", 20, power=2.7)
    loft([((0, c + 0.01, 1.35), 0.652, 0.845), ((0, c + 0.01, 1.43), 0.634, 0.83)], trim, "turret", 20, caps=False, power=2.7)
    loft([((0, -0.8, 1.46), 0.3, 0.22, (0, -1, 0)), ((0, -0.98, 1.46), 0.26, 0.19, (0, -1, 0)), ((0, -1.1, 1.46), 0.13, 0.13, (0, -1, 0))], green, "gun", 14, power=3)
    lathe([(0, 0), (0.105, 0), (0.1, 0.5), (0.08, 0.6), (0.072, 1.35), (0.1, 1.36), (0.1, 1.5), (0.06, 1.5)], dark(), "barrel", 14, (0, -0.95, 1.46), (0, -1, 0))
    front(lathe([(0.06, 1.5), (0.05, 1.42), (0, 1.42)], hole(), "barrel", 14, (0, -0.95, 1.46), (0, -1, 0)), (0, -1, 0))
    for h in (0.72, 0.9):
        lathe([(0.078, h), (0.09, h + 0.01), (0.09, h + 0.09), (0.078, h + 0.1)], trim, "barrel", 14, (0, -0.95, 1.46), (0, -1, 0))
    lathe([(0.2, 0), (0.2, 0.13), (0.17, 0.16), (0, 0.17)], green, "turret", 16, (0.22, 0.12, 1.69))
    box((0.24, 0.025, 0.05), (0.22, -0.08, 1.78), glass(), "turret", 0)
    lathe([(0.16, 0), (0.16, 0.05), (0, 0.07)], green, "turret", 14, (-0.22, 0.06, 1.7))
    for y in (0.36, 0.52):
        ball((0.1, 0.1, 0.08), (0, y, 1.7), green, "turret", 1)
    for s in (-1, 1):
        tube([(s * 0.6, 0.0, 1.5), (s * 0.7, 0.03, 1.5), (s * 0.67, 0.4, 1.5), (s * 0.56, 0.42, 1.5)], 0.018, dark(), "turret", 5)
    tube([(-0.34, 0.42, 1.66), (-0.36, 0.5, 2.35)], [0.016, 0.007], dark(), "turret", 5)
    flames(m, "flash", 0.62)
    blast(m, 0.8)
    save("units/tank", m.rig, tank_clips(m, (0, -2.5, 1.46), ((0.42, 0.55, -0.02), (9, 17, 38)), pitch * 6, 0.33, 6),
         texture=1024, limit=6500, info={"count": 2, "hit": 0.34, "space": 2.3})


def modern_tank():
    # After the M1 Abrams: https://en.wikipedia.org/wiki/M1_Abrams
    m = Machine()
    sand, main, trim = paint("#8d8361"), M.main_paint(), M.trim_paint()
    tank_joints(m, (0, 0.0, 1.05), (0, -0.85, 1.24))
    x = 0.78
    pitch = track(m, "track", [(1.72, 0.54, 0.21), (-1.76, 0.48, 0.17), (-1.35, 0.33, 0.26), (1.35, 0.33, 0.26)], x, 0.42, 0.21)
    for i in range(7):
        wheel(m, f"wheel{i}", (-1.35 + 0.45 * i, 0.33), 0.26, 0.3, x, sand, 4, sides=12)
    wheel(m, "idler", (-1.76, 0.48), 0.17, 0.28, x, sand, 4, 0.12, 12)
    wheel(m, "drive", (1.72, 0.54), 0.21, 0.28, x, sand, 4, 0.12, 12)

    side_cut([(-2.08, 0.62), (-1.7, 0.3), (1.75, 0.3), (2.0, 0.55), (2.0, 0.98), (0.55, 1.04), (-0.75, 0.96)], 1.12, sand, "hull")
    side_cut([(-2.0, 0.7), (-1.95, 0.78), (-0.75, 0.97), (0.55, 1.05), (1.98, 0.99), (1.98, 0.84), (-1.9, 0.68)], 2.02, sand, "hull")
    side_cut([(-1.86, 0.795), (-0.92, 0.945), (-0.92, 0.965), (-1.86, 0.815)], 1.9, main, "hull", 0.004)
    for s in (-1, 1):
        # Side skirts in armoured sections, high enough to show the wheels.
        for i in range(6):
            y = -1.52 + i * 0.57
            mat = trim if i == 1 else main if i < 3 else sand
            box((0.055, 0.54, 0.36), (s * 1.03, y, 0.74), mat, "hull", 0.012)
        box((0.17, 0.05, 0.09), (s * 0.78, -1.97, 0.78), light("#ffeeb5"), "hull", 0.01)
        box((0.2, 0.04, 0.09), (s * 0.8, 2.0, 0.86), light("#c23a2a"), "hull", 0.01)
        tube([(s * 0.42, -1.92, 0.6), (s * 0.42, -2.12, 0.6), (s * 0.42, -2.12, 0.5), (s * 0.42, -1.9, 0.48)], 0.028, dark(), "hull", 6)
    for i in range(8):
        box((1.36, 0.06, 0.05), (0, 0.98 + 0.115 * i, 1.045 - 0.0045 * i), dark(), "hull", 0, (-3, 0, 0))
    box((1.5, 0.05, 0.3), (0, 2.0, 0.76), dark(), "hull", 0.01)
    for i in range(5):
        box((1.4, 0.03, 0.03), (0, 2.03, 0.66 + i * 0.05), hole(), "hull", 0)
    lathe([(0.17, 0), (0.17, 0.05), (0, 0.06)], sand, "hull", 12, (0, -1.2, 0.9), (0, -0.16, 1))

    low = mirror([(0.42, -1.12), (0.86, -0.5), (0.9, 0.55), (0.78, 1.18)])
    mid = mirror([(0.46, -1.18), (0.94, -0.5), (0.95, 0.55), (0.82, 1.22)])
    high = mirror([(0.36, -0.82), (0.7, -0.4), (0.74, 0.55), (0.7, 1.16)])
    block(low, mid, 1.06, 1.18, sand, "turret", 0.015)
    block(mid, high, 1.18, 1.47, main, "turret", 0.025)
    for s in (-1, 1):
        for i in range(3):
            for j in range(2):
                hollow((s * 0.74, -0.3 + i * 0.1, 1.25 + j * 0.09), (s * 0.99, -0.38 + i * 0.1, 1.32 + j * 0.09), 0.042, dark(), "turret", 6)
        # Kit bins and rails along the turret.
        box((0.14, 0.62, 0.17), (s * 0.87, 0.5, 1.28), sand, "turret", 0.02)
        box((0.4, 0.5, 0.02), (s * 0.24, 0.86, 1.485), trim if s < 0 else sand, "turret", 0.006)
        tube([(s * 0.6, 1.08, 1.45), (s * 0.63, 1.16, 2.2)], [0.015, 0.006], dark(), "turret", 5)
    box((1.42, 0.24, 0.2), (0, 1.33, 1.24), dark(), "turret", 0.015)
    for i in range(4):
        box((0.3, 0.2, 0.14), (-0.5 + i * 0.335, 1.33, 1.38), paint(("#6e6a4c", "#7b6d4a")[i % 2]), "turret", 0.03)
    lathe([(0.21, 0), (0.21, 0.07), (0.17, 0.11), (0, 0.12)], sand, "turret", 16, (-0.36, 0.16, 1.46))
    lathe([(0.18, 0), (0.18, 0.05), (0, 0.07)], sand, "turret", 14, (0.34, 0.2, 1.46))
    lathe([(0.12, 0), (0.12, 0.2), (0.1, 0.26), (0, 0.27)], dark(), "turret", 12, (0.36, -0.2, 1.45))
    box((0.13, 0.02, 0.1), (0.36, -0.315, 1.6), glass(), "turret", 0)
    box((0.3, 0.26, 0.16), (-0.44, -0.24, 1.5), sand, "turret", 0.02)
    box((0.22, 0.02, 0.1), (-0.44, -0.375, 1.51), glass(), "turret", 0)
    box((0.05, 0.05, 0.14), (-0.36, 0.0, 1.6), dark(), "turret", 0)
    box((0.07, 0.34, 0.1), (-0.36, -0.02, 1.68), dark(), "turret", 0.01)
    hollow((-0.36, -0.1, 1.7), (-0.36, -0.62, 1.7), 0.03, dark(), "turret", 7)

    side_cut([(-1.3, 1.16), (-1.3, 1.32), (-0.8, 1.42), (-0.8, 1.08)], 0.44, sand, "gun", 0.03)
    lathe([(0, 0), (0.09, 0), (0.09, 0.46), (0.115, 0.48), (0.115, 0.8), (0.085, 0.83), (0.072, 1.5), (0.09, 1.51), (0.09, 1.6), (0.055, 1.6)], dark(), "barrel", 14, (0, -1.15, 1.24), (0, -1, 0))
    front(lathe([(0.055, 1.6), (0.045, 1.5), (0, 1.5)], hole(), "barrel", 14, (0, -1.15, 1.24), (0, -1, 0)), (0, -1, 0))
    for h in (1.0, 1.2):
        lathe([(0.075, h), (0.09, h + 0.01), (0.09, h + 0.1), (0.075, h + 0.11)], trim, "barrel", 14, (0, -1.15, 1.24), (0, -1, 0))
    flames(m, "flash", 0.62)
    blast(m, 0.8)
    save("units/modern-tank", m.rig, tank_clips(m, (0, -2.8, 1.24), ((-0.4, 0.5, 0.02), (-8, -14, -34)), pitch * 7, 0.26, 4),
         texture=1024, limit=6500, info={"count": 2, "hit": 0.34, "space": 2.35})


def robotic_tank():
    # After crewless vehicles being tried today, taken a step further: https://en.wikipedia.org/wiki/Ripsaw_(vehicle)
    # and https://en.wikipedia.org/wiki/Milrem_Robotics
    m = Machine()
    grey, main, trim = paint("#70787f"), M.main_paint(), M.trim_paint()
    tank_joints(m, (0, 0.15, 1.08), (0, -0.2, 1.42))
    x = 0.86
    for name, y in (("front", -1.12), ("back", 1.12)):
        pitch = track(m, name, [(y + 0.04, 0.72, 0.17), (y - 0.04, 0.72, 0.17), (y - 0.5, 0.27, 0.2), (y + 0.5, 0.27, 0.2)], x, 0.42, 0.19)
        for i, d in enumerate((-0.5, 0.5)):
            wheel(m, f"{name}-wheel{i}", (y + d, 0.27), 0.2, 0.32, x, grey, 5, sides=12)
        wheel(m, f"{name}-low", (y, 0.25), 0.18, 0.32, x, grey, 5, sides=12)
        wheel(m, f"{name}-drive", (y, 0.72), 0.17, 0.32, x, main, 5, 0.12, 12)
        for s in (-1, 1):
            # The arm that carries each set of tracks, with a guard over it.
            cylinder((s * 0.45, y, 0.72), (s * 0.68, y, 0.72), 0.13, dark(), "hull", 10)
            plate([(-0.46, 0.0), (-0.26, 0.2), (0.26, 0.2), (0.46, 0.0), (0.4, -0.02), (0.22, 0.13), (-0.22, 0.13), (-0.4, -0.02)], 0.46, grey, "hull", (s * x, y, 0.86), (0, 1, 0), (0, 0, 1), 0.012)
            box((0.03, 0.3, 0.05), (s * 1.095, y, 1.02), light(), "hull", 0)
            box((0.3, 0.4, 0.03), (s * x, y, 1.07), main, "hull", 0.006)
    side_cut([(-1.85, 0.62), (-1.45, 0.42), (1.5, 0.42), (1.85, 0.66), (1.7, 0.98), (0.8, 1.08), (-0.7, 1.08), (-1.75, 0.8)], 0.94, grey, "hull", 0.03)
    block(mirror([(0.4, -1.72), (0.62, -0.5), (0.62, 0.6), (0.48, 1.66)]), mirror([(0.3, -1.3), (0.48, -0.5), (0.48, 0.6), (0.38, 1.4)]), 0.94, 1.13, main, "hull", 0.02)
    box((0.66, 0.05, 0.07), (0, -1.79, 0.74), light(), "hull", 0.01, (-20, 0, 0))
    for s in (-1, 1):
        box((0.12, 0.62, 0.3), (s * 0.55, 0, 0.8), dark(), "hull", 0.03)
        box((0.02, 0.44, 0.05), (s * 0.615, 0, 0.84), light(), "hull", 0)
    for i in range(5):
        box((0.6, 0.05, 0.04), (0, 0.95 + 0.11 * i, 1.14), dark(), "hull", 0)
    lathe([(0.42, 0), (0.42, 0.06), (0.36, 0.08), (0, 0.08)], dark(), "turret", 18, (0, 0.15, 1.1))
    block(mirror([(0.2, -0.62), (0.44, -0.2), (0.5, 0.5), (0.3, 0.86)]), mirror([(0.14, -0.4), (0.26, -0.12), (0.32, 0.46), (0.2, 0.7)]), 1.18, 1.62, main, "turret", 0.025)
    block(mirror([(0.15, 0.0), (0.2, 0.1), (0.2, 0.5), (0.13, 0.6)]), mirror([(0.1, 0.08), (0.14, 0.14), (0.14, 0.46), (0.09, 0.52)]), 1.6, 1.69, trim, "turret", 0.012)
    # A sensor ball, always looking.
    lathe([(0.1, 0), (0.07, 0.05), (0.07, 0.14)], dark(), "turret", 10, (0, 0.3, 1.68))
    ball((0.135, 0.135, 0.125), (0, 0.3, 1.9), dark(), "turret", 2)
    ball((0.07, 0.05, 0.07), (0, 0.19, 1.91), light(), "turret", 1)
    # Two long rails with the shot running between them.
    box((0.34, 0.5, 0.3), (0, -0.52, 1.42), grey, "gun", 0.03)
    for s in (-1, 1):
        side_cut([(-0.7, 1.31), (-0.7, 1.53), (-2.2, 1.5), (-2.34, 1.44), (-2.34, 1.36), (-2.2, 1.33)], 0.085, dark(), "barrel", 0.015, s * 0.095)
        for i in range(4):
            box((0.11, 0.09, 0.27), (s * 0.095, -0.95 - i * 0.34, 1.42), trim if i % 2 else grey, "barrel", 0.012)
        box((0.18, 0.7, 0.26), (s * 0.56, 0.2, 1.4), grey, "turret", 0.025)
        for i in range(2):
            for j in range(2):
                hollow((s * (0.52 + 0.08 * i), 0.1, 1.35 + 0.1 * j), (s * (0.52 + 0.08 * i), -0.18, 1.35 + 0.1 * j), 0.037, dark(), "turret", 6)
        tube([(s * 0.26, 0.66, 1.56), (s * 0.34, 0.8, 2.1)], [0.016, 0.006], dark(), "turret", 5)
    box((0.07, 1.5, 0.06), (0, -1.5, 1.42), light(), "barrel", 0)
    at = m.extra("flash")
    lathe([(0, -0.1), (0.16, 0.1), (0.06, 0.5), (0, 1.0)], light("#e8ffff"), "flash", 8, at, (0, -1, 0))
    for i in range(6):
        a = TAU * i / 6
        tube([at, at + V((math.cos(a) * 0.45, -0.25, math.sin(a) * 0.45))], [0.09, 0.004], light("#54d8ff"), "flash", 4)
    blast(m, 0.75)
    save("units/robotic-tank", m.rig, tank_clips(m, (0, -2.34, 1.42), ((0.35, 0.5, -0.12), (6, 16, 44)), pitch * 7, 0.2, 5),
         texture=1024, limit=6500, info={"count": 2, "hit": 0.34, "space": 2.4})


# ---- Launchers ----


def rocket_artillery():
    # After the BM-21 Grad on a six-wheeled lorry: https://en.wikipedia.org/wiki/BM-21_Grad
    m = Machine()
    green, main, trim = paint("#646b4a"), M.main_paint(), M.trim_paint()
    m.joint("hull", "root", (0, 0, 0.7))
    m.joint("mount", "hull", (0, 1.25, 1.3))
    m.joint("rack", "mount", (0, 1.75, 1.42))
    x, r = 0.82, 0.41
    for i, y in enumerate((-1.62, 0.72, 1.66)):
        wheel(m, f"wheel{i}", (y, r), r, 0.36, x, green, 6, 0.34, 18)
        # Tread blocks, so the tyres are seen to turn.
        for s in (-1, 1):
            for k in range(12):
                a = TAU * k / 12
                box((0.37, 0.1, 0.05), (s * x, y + math.cos(a) * r * 0.985, r + math.sin(a) * r * 0.985), rubber(), f"wheel{i}", 0, (math.degrees(a) + 90, 0, 0))
        cylinder((-x, y, r), (x, y, r), 0.08, dark(), "root", 8)
        ball(0.17, (0, y, r), dark(), "root", 1)
    for s in (-1, 1):
        box((0.12, 4.7, 0.17), (s * 0.34, 0.1, 0.72), dark(), "hull", 0.01)
        # Mudguards over the front wheels.
        lathe_part = [(-0.56, -0.04), (-0.44, 0.3), (-0.2, 0.48), (0.2, 0.48), (0.44, 0.3), (0.56, -0.04), (0.49, -0.04), (0.38, 0.26), (0.16, 0.42), (-0.16, 0.42), (-0.38, 0.26), (-0.49, -0.04)]
        plate(lathe_part, 0.42, main, "hull", (s * 0.8, -1.62, 0.52), (0, 1, 0), (0, 0, 1), 0.012)
        box((0.4, 1.9, 0.05), (s * 0.8, 1.2, 0.95), green, "hull", 0.012)
        box((0.36, 0.05, 0.3), (s * 0.82, 2.22, 0.8), rubber(), "hull", 0)
        cylinder((s * 0.78, -0.42, 0.68), (s * 0.78, 0.2, 0.68), 0.19, green, "hull", 12)
        lathe([(0, 0), (0.1, 0), (0.11, 0.05), (0, 0.07)], light("#ffeeb5"), "hull", 10, (s * 0.62, -2.16, 0.98), (0, -1, 0))
        box((0.05, 0.14, 0.2), (s * 1.02, -1.1, 1.6), dark(), "hull", 0.01)
        tube([(s * 0.76, -1.06, 1.5), (s * 1.0, -1.1, 1.56)], 0.014, dark(), "hull", 5)
    box((1.86, 0.13, 0.19), (0, -2.28, 0.68), dark(), "hull", 0.02)
    # Bonnet, cab and windows.
    side_cut([(-2.18, 0.72), (-2.2, 1.12), (-2.1, 1.22), (-1.16, 1.36), (-1.16, 0.72)], 0.98, main, "hull", 0.035)
    for i in range(6):
        box((0.07, 0.03, 0.34), (-0.3 + 0.12 * i, -2.2, 0.95), hole(), "hull", 0)
    box((0.24, 0.7, 0.03), (0, -1.68, 1.31), trim, "hull", 0.006, (-8, 0, 0))
    side_cut([(-1.2, 0.8), (-1.2, 1.36), (-1.04, 1.88), (-0.34, 1.9), (-0.28, 0.8)], 1.62, main, "hull", 0.04)
    box((1.3, 0.03, 0.36), (0, -1.135, 1.6), glass(), "hull", 0.006, (-17, 0, 0))
    box((0.05, 0.05, 0.38), (0, -1.15, 1.6), main, "hull", 0, (-17, 0, 0))
    for s in (-1, 1):
        plate([(-0.98, 1.42), (-0.86, 1.76), (-0.46, 1.76), (-0.46, 1.42)], 0.03, glass(), "hull", (s * 0.81, 0, 0), (0, 1, 0), (0, 0, 1), 0)
        box((0.03, 0.12, 0.04), (s * 0.82, -0.52, 1.3), dark(), "hull", 0)
    box((1.3, 0.5, 0.04), (0, -0.68, 1.91), trim, "hull", 0.01)
    lathe([(0.17, 0), (0.17, 0.05), (0, 0.06)], main, "hull", 12, (0.4, -0.68, 1.92))
    box((1.7, 2.2, 0.07), (0, 1.15, 0.9), green, "hull", 0.015)
    # The mount and its forty tubes, drawn as twenty-one thicker ones.
    lathe([(0.5, 0), (0.5, 0.12), (0.42, 0.18), (0, 0.18)], dark(), "mount", 16, (0, 1.25, 0.93))
    for s in (-1, 1):
        side_cut([(0.75, 1.05), (1.95, 1.05), (1.86, 1.48), (1.62, 1.48)], 0.09, green, "mount", 0.015, s * 0.56)
    side = 0.21
    centre = 1.55
    for i in range(7):
        for j in range(3):
            p = ((i - 3) * side, 2.2, centre + j * side)
            hollow(p, (p[0], -0.12, p[2]), side * 0.485, green, "rack", 8)
    for y, mat in ((0.05, trim), (0.9, green), (1.95, trim)):
        w, h = side * 7 + 0.1, side * 3 + 0.09
        for dx, dz, sx, sz in ((0, h / 2, w, 0.05), (0, -h / 2, w, 0.05), (w / 2, 0, 0.05, h), (-w / 2, 0, 0.05, h)):
            box((sx, 0.13, sz), (dx, y, centre + side + dz), mat, "rack", 0)
    cylinder((-0.6, 1.75, 1.42), (0.6, 1.75, 1.42), 0.07, dark(), "rack", 8)
    names = [f"rocket{i}" for i in range(4)]
    cells = [(-2, 2), (1, 1), (3, 2), (-1, 0)]
    for n in names:
        at = m.extra(n)
        lathe([(0, 0.55), (0.05, 0.4), (0.075, 0.3), (0.075, -0.35), (0, -0.35)], M.surface("rocket", "#d8d2c0", 0.5, vary=0.1), n, 8, at, (0, -1, 0))
        lathe([(0.07, -0.35), (0.13, -0.5), (0.05, -0.95), (0, -1.3)], fire("#ffa52e"), n, 7, at, (0, -1, 0))
    blast(m, 0.72)

    rest_up = -9

    def idle(t):
        return m.pose({
            "mount": ((0, 0, 0), (0, 0, 5 * math.sin(TAU * t))),
            "rack": ((0, 0, 0), (rest_up, 0, 0)),
            "hull": ((0, 0, 0.004 * math.sin(TAU * t * 9)), (0, 0, 0)),
        })

    def walk(t):
        out = m.pose({
            "hull": ((0, 0, 0.022 * math.sin(TAU * t * 2)), (1.0 * math.sin(TAU * t), 1.2 * math.sin(TAU * t + 1), 0)),
            "rack": ((0, 0, 0), (rest_up - 0.8 * math.sin(TAU * t * 2), 0, 0)),
        })
        for bone, at, _ in m.wheels:
            out[bone] = spin((240 * t, 0, 0), at) @ _rest(bone, m.rig)
        return out

    def attack(t):
        up = curve(t, (0, 0), (0.24, 1), (0.72, 1), (1, 0))
        rock, places = 0.0, {}
        for i, n in enumerate(names):
            start = 0.27 + i * 0.09
            u = (t - start) / 0.2
            if 0 <= u < 1:
                i_, j = cells[i]
                places[n] = ("rack", shift(i_ * side, 0.4 - 7.5 * (0.25 * u + 0.75 * u * u), centre + j * side))
            if t > start:
                rock += math.exp(-(t - start) * 16) * math.sin((t - start) * 40)
        rock *= 1 - smooth(t, 0.85, 1)
        return m.pose({"rack": ((0, 0, 0), (rest_up - 21 * up, 0, 0)), "hull": ((0, 0.03 * rock, 0), (-1.6 * rock, 0, 0))}, places)

    def die(t):
        jolt = math.exp(-abs(t - 0.13) * 16) * (1 if t > 0.06 else 0)
        s = smooth(t, 0.15, 0.7)
        return m.pose({
            "hull": ((0, 0, 0.16 * jolt - 0.12 * s), (4 * jolt - 2 * s, 6 * s, 0)),
            "mount": ((0.12 * s, 0.1 * s, 0.35 * math.sin(math.pi * smooth(t, 0.1, 0.6))), (0, 9 * s, 26 * s)),
            "rack": ((0, 0, 0), (curve(t, (0, rest_up), (0.35, -30), (0.75, 3), (1, 3)), 0, 0)),
        }, bursting(t, "root", 0.6, 1.75, y=0.45))

    save("units/rocket-artillery", m.rig, {"idle": (2.6, idle), "walk": (0.9, walk), "attack": (1.3, attack), "die": (1.4, die)},
         texture=1024, limit=6500, info={"count": 1, "hit": 0.36})


def missile_launcher():
    # After the Buk: https://en.wikipedia.org/wiki/Buk_missile_system
    m = Machine()
    green, main, trim = paint("#69704e"), M.main_paint(), M.trim_paint()
    white = M.surface("missile white", "#e6e3da", 0.45, vary=0.1, bump=0.05)
    m.joint("hull", "root", (0, 0, 0.6))
    m.joint("turret", "hull", (0, 0.1, 1.12))
    m.joint("rack", "turret", (0, 1.05, 1.5))
    x = 0.86
    pitch = track(m, "track", [(1.98, 0.6, 0.23), (-2.0, 0.6, 0.21), (-1.56, 0.36, 0.29), (1.56, 0.36, 0.29)], x, 0.42, 0.23)
    for i in range(6):
        wheel(m, f"wheel{i}", (-1.56 + 0.624 * i, 0.36), 0.29, 0.32, x, green, 6, sides=14)
    wheel(m, "idler", (-2.0, 0.6), 0.21, 0.28, x, green, 6, 0.12, 10)
    wheel(m, "drive", (1.98, 0.6), 0.23, 0.28, x, green, 6, 0.12, 10)
    side_cut([(-2.3, 0.7), (-1.9, 0.33), (2.0, 0.33), (2.3, 0.66), (2.25, 0.92), (-2.25, 0.92)], 1.26, green, "hull")
    side_cut([(-2.3, 0.86), (-1.7, 1.12), (2.2, 1.12), (2.3, 0.86)], 2.16, green, "hull", 0.03)
    side_cut([(-2.16, 0.94), (-1.66, 1.145), (-1.02, 1.145), (-1.02, 1.12), (-1.7, 1.1)], 1.9, main, "hull", 0.004)
    for s in (-1, 1):
        box((0.36, 1.9, 0.03), (s * 0.88, 1.1, 1.13), main, "hull", 0.006)
        box((0.03, 3.6, 0.13), (s * 1.08, 0.1, 0.98), trim, "hull", 0.004)
        box((0.36, 0.05, 0.13), (s * 0.5, -1.95, 1.09), glass(), "hull", 0.01, (-60, 0, 0))
        box((0.16, 0.1, 0.12), (s * 0.92, -2.1, 1.05), light("#ffeeb5"), "hull", 0.015)
    lathe([(0.8, 0), (0.8, 0.07), (0, 0.07)], dark(), "turret", 20, (0, 0.1, 1.11))
    block(mirror([(0.6, -1.0), (0.78, -0.7), (0.78, 1.1), (0.66, 1.25)]), mirror([(0.5, -0.9), (0.62, -0.62), (0.62, 0.86), (0.52, 0.95)]), 1.17, 1.6, main, "turret", 0.03)
    # The radar in its rounded nose.
    lathe([(0.5, 0), (0.5, 0.08), (0.44, 0.3), (0.28, 0.46), (0, 0.52)], white, "turret", 18, (0, -0.88, 1.44), (0, -1, 0))
    lathe([(0.52, -0.06), (0.52, 0.05), (0.48, 0.06)], trim, "turret", 18, (0, -0.88, 1.44), (0, -1, 0))
    box((1.02, 0.7, 0.36), (0, -0.55, 1.62), main, "turret", 0.04)
    cylinder((0.3, -0.5, 1.8), (0.3, -0.5, 1.95), 0.1, dark(), "turret", 10)
    tube([(-0.44, -0.3, 1.78), (-0.47, -0.25, 2.5)], [0.016, 0.006], dark(), "turret", 5)
    for s in (-1, 1):
        side_cut([(0.72, 1.4), (1.3, 1.4), (1.16, 1.78), (0.94, 1.78)], 0.09, green, "turret", 0.015, s * 0.5)
    # The launching frame, hinged at the back, with four missiles lying on it.
    z = 1.86
    box((1.5, 0.2, 0.12), (0, 0.98, z - 0.14), dark(), "rack", 0.015)
    box((1.5, 0.16, 0.1), (0, -0.1, z - 0.14), dark(), "rack", 0.015)
    cylinder((-0.55, 1.05, 1.66), (0.55, 1.05, 1.66), 0.08, dark(), "rack", 8)
    slots = [-0.63, -0.21, 0.21, 0.63]
    for px in slots:
        box((0.09, 1.9, 0.1), (px, 0.45, z - 0.05), green, "rack", 0.01)
        box((0.3, 0.05, 0.28), (px, 1.47, z + 0.12), main, "rack", 0.01)

    def missile(name, at):
        f = (0, -1, 0)
        lathe([(0, 1.36), (0.035, 1.28), (0.09, 1.02), (0.115, 0.78)], M.surface("missile nose", "#7d4a3c", 0.5, vary=0.1), name, 10, at, f)
        lathe([(0.115, 0.78), (0.12, 0.7), (0.12, 0.42)], white, name, 10, at, f)
        lathe([(0.122, 0.42), (0.122, 0.24)], trim, name, 10, at, f)
        lathe([(0.12, 0.24), (0.12, -0.92), (0.09, -1.0), (0, -0.97)], white, name, 10, at, f)
        for k in range(4):
            a = math.radians(45 + 90 * k)
            out = (math.cos(a), 0, math.sin(a))
            plate([(-0.42, 0.1), (0.1, 0.24), (0.42, 0.24), (0.48, 0.1)], 0.022, white, name, at, (0, 1, 0), out, 0)
            plate([(0.66, 0.1), (0.76, 0.25), (0.94, 0.25), (0.94, 0.08)], 0.022, trim, name, at, (0, 1, 0), out, 0)

    fired = ("missile0", "missile1")
    lying = {}
    for i, px in enumerate(slots):
        place = V((px, 0.42, z + 0.13))
        if i in (0, 3):
            n = fired[0 if i == 0 else 1]
            m.joint(n, "rack", place)
            missile(n, place)
            lying[n] = place
        else:
            missile("rack", place)
    for n in ("flame0", "flame1"):
        at = m.extra(n)
        lathe([(0.05, 0), (0.15, 0.2), (0.12, 0.55), (0, 1.25)], fire("#ffa52e"), n, 8, at, (0, 1, 0))
        lathe([(0.03, -0.02), (0.08, 0.15), (0, 0.6)], fire("#fff3b8"), n, 6, at + V((0, 0, 0.09)), (0, 1, 0))
    blast(m, 0.78)
    rest_up = -10

    def idle(t):
        return m.pose({
            "turret": ((0, 0, 0), (0, 0, 9 * math.sin(TAU * t))),
            "rack": ((0, 0, 0), (rest_up - 1.5 * (1 - math.cos(TAU * t)), 0, 0)),
            "hull": ((0, 0, 0.004 * math.sin(TAU * t * 9)), (0, 0, 0)),
        })

    travel = pitch * 6
    roll = round(math.degrees(travel / 0.29) / 60) * 60

    def walk(t):
        out = m.pose({
            "hull": ((0, 0, 0.018 * math.sin(TAU * t * 2)), (1.3 * math.sin(TAU * t), 0.7 * math.sin(TAU * t * 2 + 1), 0)),
            "rack": ((0, 0, 0), (rest_up - 0.6 * math.sin(TAU * t * 2), 0, 0)),
        }, drive=travel * t)
        for bone, at, _ in m.wheels:
            out[bone] = spin((roll * t, 0, 0), at) @ _rest(bone, m.rig)
        return out

    def attack(t):
        up = curve(t, (0, 0), (0.25, 1), (0.66, 1), (0.92, 0), (1, 0))
        moves, places, rock = {}, {}, 0.0
        for i, n in enumerate(fired):
            start = 0.27 + 0.17 * i
            u = (t - start) / 0.27
            if u < 0:
                continue
            rock += math.exp(-(t - start) * 14) * math.sin((t - start) * 34)
            if u < 1:
                gone = -9 * (0.12 * u + 0.88 * u * u)
                moves[n] = ((0, gone, 0), (0, 0, 0))
                places[f"flame{i}"] = (n, shift(*(lying[n] + V((0, 0.98, 0)))) @ spin((0, 700 * u, 0)))
            else:
                # Gone, until the frame is down again and the next missile comes up from inside the machine.
                k = smooth(t, 0.92, 1)
                moves[n] = ((-lying[n].x * (1 - k) * 0.7, 0.1 * (1 - k), -1.0 * (1 - k) if t > 0.92 else -DEEP - 2), (0, 0, 0))
        rock *= 1 - smooth(t, 0.85, 1)
        return m.pose({**moves, "rack": ((0, 0, 0), (rest_up - 24 * up, 0, 0)), "hull": ((0, 0.03 * rock, 0), (-1.8 * rock, 0, 0))}, places)

    def die(t):
        jolt = math.exp(-abs(t - 0.13) * 16) * (1 if t > 0.06 else 0)
        s = smooth(t, 0.12, 0.68)
        hop = math.sin(math.pi * s)
        return m.pose({
            "root": ((0, 0, 0.14 * jolt - 0.05 * s), (3 * jolt + 2 * s, -4 * s, 0)),
            "turret": ((-0.25 * s, 0.2 * s, 0.6 * hop + 0.02 * s), (-4 * s, -13 * s, -30 * s)),
            "rack": ((0, 0, 0), (curve(t, (0, rest_up), (0.4, -34), (0.75, 4), (1, 4)), 0, 0)),
            "missile0": ((-0.62 * s, -0.5 * s, 0.5 * hop - 0.55 * s), (0, -60 * s, -24 * s)),
            "missile1": ((0.3 * s, 0.1 * s, 0.7 * hop), (0, 50 * s, 16 * s)),
        }, bursting(t, "root", 0.6, 1.9))

    save("units/missile-launcher", m.rig, {"idle": (3.0, idle), "walk": (1.0, walk), "attack": (1.3, attack), "die": (1.4, die)},
         texture=1024, limit=6500, info={"count": 1, "hit": 0.36})


# ---- Helicopter ----

HOVER = 3.4  # How high it flies, in the game's own units. 2.5 of them make a metre.


def helicopter():
    # After the AH-64 Apache: https://en.wikipedia.org/wiki/Boeing_AH-64_Apache
    m = Machine()
    green, main, trim = paint("#5d6650"), M.main_paint(), M.trim_paint()
    m.joint("body", "root", (0, 0, 1.0))
    m.joint("rotor", "body", (0, -0.1, 2.02))
    m.joint("tail", "body", (0.17, 2.72, 1.72))
    m.joint("gun", "body", (0, -1.35, 0.55))
    back = (0, 1, 0)

    def rings(rows, mat, sides=20, power=2.6):
        return loft([((x_, y, z), w, h, back) for x_, y, z, w, h in rows], mat, "body", sides, power=power)

    # Lower body in green, upper body and tail in the country's colour.
    rings([(0, -2.05, 0.82, 0.1, 0.1), (0, -1.85, 0.82, 0.25, 0.2), (0, -1.3, 0.84, 0.34, 0.27), (0, -0.4, 0.88, 0.4, 0.33), (0, 0.6, 0.94, 0.38, 0.32), (0, 1.2, 1.04, 0.24, 0.24), (0, 1.5, 1.1, 0.12, 0.14)], green)
    rings([(0, -0.62, 1.22, 0.24, 0.2), (0, -0.4, 1.24, 0.34, 0.3), (0, 0.5, 1.24, 0.36, 0.3), (0, 1.1, 1.22, 0.25, 0.23), (0, 1.8, 1.24, 0.17, 0.17), (0, 2.6, 1.3, 0.115, 0.125)], main)
    rings([(0, 1.86, 1.245, 0.178, 0.178), (0, 2.12, 1.262, 0.158, 0.16)], trim)
    side_cut([(2.35, 1.22), (2.62, 1.2), (3.02, 1.98), (2.7, 1.98)], 0.09, main, "body", 0.015)
    side_cut([(2.67, 1.84), (2.95, 1.84), (3.03, 1.995), (2.695, 1.995)], 0.105, trim, "body", 0.01)
    box((1.3, 0.34, 0.05), (0, 2.68, 1.24), main, "body", 0.015)
    # Two seats, one above and behind the other, under flat panes.
    block(mirror([(0.1, -1.86), (0.3, -1.45), (0.33, -0.95)]), mirror([(0.07, -1.55), (0.2, -1.4), (0.22, -1.0)]), 0.98, 1.3, glass(), "body", 0.015)
    block(mirror([(0.26, -1.12), (0.33, -0.9), (0.34, -0.42)]), mirror([(0.18, -0.9), (0.22, -0.8), (0.22, -0.42)]), 1.18, 1.58, glass(), "body", 0.015)
    for y, z0, z1, w0, w1 in ((-1.42, 1.0, 1.32, 0.31, 0.205), (-1.0, 1.0, 1.32, 0.335, 0.225), (-0.86, 1.2, 1.595, 0.335, 0.225), (-0.45, 1.2, 1.595, 0.345, 0.23)):
        tube([(-w0, y, z0), (-w1, y, z1), (w1, y, z1), (w0, y, z0)], 0.018, main, "body", 5)
    # Nose sight and gun.
    lathe([(0, -0.1), (0.13, -0.08), (0.15, 0.05), (0.1, 0.14), (0, 0.15)], dark(), "body", 12, (0, -2.05, 0.78))
    box((0.13, 0.03, 0.1), (0, -2.2, 0.8), glass(), "body", 0.01)
    box((0.18, 0.26, 0.14), (0, -1.35, 0.55), dark(), "gun", 0.02)
    hollow((0, -1.4, 0.52), (0, -2.12, 0.5), 0.036, dark(), "gun", 8)
    for s in (-1, 1):
        # Engines with their intakes and exhausts.
        rings([(s * 0.43, -0.3, 1.4, 0.13, 0.15), (s * 0.46, -0.12, 1.4, 0.18, 0.19), (s * 0.46, 0.55, 1.4, 0.18, 0.18), (s * 0.45, 0.9, 1.4, 0.12, 0.13)], green, 16)
        # Bays along the sides of the nose, and a step for the crew.
        rings([(s * 0.36, -1.45, 0.76, 0.05, 0.06), (s * 0.4, -1.25, 0.77, 0.12, 0.14), (s * 0.43, -0.6, 0.79, 0.13, 0.15), (s * 0.41, -0.2, 0.8, 0.06, 0.08)], main, 14)
        box((0.14, 0.34, 0.03), (s * 0.5, -0.8, 0.95), dark(), "body", 0.006)
        hollow((s * 0.45, -0.1, 1.4), (s * 0.45, -0.34, 1.4), 0.13, dark(), "body", 10, 0.8)
        hollow((s * 0.45, 0.8, 1.4), (s * 0.53, 1.04, 1.44), 0.115, dark(), "body", 10, 0.8)
        # Short wings carrying rockets and missiles.
        plate([(0, -0.24), (0, 0.24), (0.95, 0.17), (0.95, -0.17)], 0.08, main, "body", (s * 0.3, 0.0, 1.02), (s, 0, 0), (0, 1, 0), 0.015)
        box((0.05, 0.42, 0.1), (s * 1.27, 0.0, 1.02), trim, "body", 0.01)
        cylinder((s * 0.74, 0.32, 0.8), (s * 0.74, -0.36, 0.8), 0.145, green, "body", 12)
        for k in range(6):
            a = TAU * k / 6
            front(lathe([(0.036, 0), (0, 0.012)], hole(), "body", 6, (s * 0.74 + math.cos(a) * 0.085, -0.362, 0.8 + math.sin(a) * 0.085), (0, -1, 0)), (0, -1, 0))
        for dx in (-0.075, 0.075):
            for dz in (-0.07, 0.08):
                if dx * s > 0 and dz < 0:
                    continue  # This one flies.
                lathe([(0, 0.36), (0.045, 0.27), (0.052, -0.3), (0, -0.3)], dark(), "body", 8, (s * 1.1 + dx, 0, 0.81 + dz), (0, -1, 0))
        box((0.04, 0.3, 0.2), (s * 0.74, 0, 0.94), dark(), "body", 0)
        box((0.04, 0.3, 0.16), (s * 1.1, 0, 0.93), dark(), "body", 0)
        # Wheels.
        tube([(s * 0.34, -0.66, 0.72), (s * 0.58, -0.52, 0.34)], [0.06, 0.045], dark(), "body", 7)
        lathe([(0, -0.07), (0.13, -0.07), (0.18, -0.03), (0.18, 0.03), (0.13, 0.07), (0, 0.07)], rubber(), "body", 12, (s * 0.64, -0.5, 0.2), X)
    tube([(0, 2.5, 1.2), (0, 2.62, 0.96)], 0.035, dark(), "body", 6)
    lathe([(0, -0.04), (0.1, -0.04), (0.1, 0.04), (0, 0.04)], rubber(), "body", 10, (0, 2.64, 0.92), X)
    # Mast and rotor.
    lathe([(0.24, 1.44), (0.17, 1.62), (0.08, 1.7), (0.08, 2.0)], dark(), "body", 12, (0, -0.1, 0))
    lathe([(0, 1.94), (0.16, 1.95), (0.16, 2.06), (0.08, 2.1), (0, 2.11)], dark(), "rotor", 12, (0, -0.1, 0))
    lathe([(0, 0), (0.13, 0.02), (0.15, 0.1), (0.09, 0.18), (0, 0.2)], green, "rotor", 12, (0, -0.1, 2.12))
    for k in range(4):
        a = math.radians(45 + 90 * k)
        out, across = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
        o = V((0, -0.1, 2.02))
        tube([o, o + out * 0.42], 0.045, dark(), "rotor", 6)
        for r0, r1, mat, d0, d1 in ((0.36, 2.0, dark(), 0.02, -0.03), (2.0, 2.3, trim, -0.03, -0.045)):
            c = o + out * r0 + V((0, 0, d0))
            plate([(0, -0.1), (0, 0.1), (r1 - r0, 0.1), (r1 - r0, -0.1)], 0.03, mat, "rotor", c, out + V((0, 0, (d1 - d0) / (r1 - r0))), across, 0)
        t = V((0.17, 2.72, 1.72))
        out, across = V((0, math.cos(a), math.sin(a))), V((0, -math.sin(a), math.cos(a)))
        plate([(0, -0.045), (0, 0.045), (0.46, 0.05), (0.46, -0.05)], 0.02, dark(), "tail", t, out, across, 0)
    cylinder((0.03, 2.72, 1.72), (0.2, 2.72, 1.72), 0.05, dark(), "tail", 8)
    shots = {}
    for i, s in enumerate((-1, 1)):
        n = f"missile{i}"
        at = V((s * 1.175, 0, 0.74))
        m.joint(n, "body", at)
        lathe([(0, 0.36), (0.045, 0.27), (0.052, -0.3), (0, -0.3)], dark(), n, 8, at, (0, -1, 0))
        shots[n] = at
        f = m.extra(f"flame{i}")
        lathe([(0.04, 0), (0.12, 0.15), (0.08, 0.45), (0, 1.0)], fire("#ffa52e"), f"flame{i}", 7, f, (0, 1, 0))
    at = m.extra("flash")
    lathe([(0, -0.02), (0.11, 0.1), (0.05, 0.3), (0, 0.5)], fire("#ffd666"), "flash", 6, at, (0, -1, 0))
    blast(m, 0.62)

    def turning(t, turns, tail_turns):
        return {"rotor": ((0, 0, 0), (0, 0, 360 * turns * t)), "tail": ((0, 0, 0), (360 * tail_turns * t, 0, 0))}

    def idle(t):
        s = math.sin(TAU * t)
        return m.pose({
            **turning(t, 4, 7),
            "body": ((0.03 * math.sin(TAU * t + 1), 0, 0.09 * s), (1.5 * math.sin(TAU * t + 0.6), 2 * s, 0)),
            "gun": ((0, 0, 0), (0, 0, 22 * s)),
        })

    def walk(t):
        s = math.sin(TAU * t)
        return m.pose({**turning(t, 2, 3), "body": ((0, 0, 0.05 * s), (13 + 1.2 * s, 1.5 * math.sin(TAU * t + 1), 0)), "gun": ((0, 0, 0), (-10, 0, 0))})

    def attack(t):
        dip = curve(t, (0, 0), (0.25, 1), (0.6, 1), (1, 0))
        moves, places = {}, {}
        for i, (n, at) in enumerate(shots.items()):
            u = (t - 0.28 - 0.12 * i) / 0.25
            if 0 <= u < 1:
                moves[n] = ((0, -8 * (0.15 * u + 0.85 * u * u), 0), (0, 0, 0))
                places[f"flame{i}"] = (n, shift(*(at + V((0, 0.3, 0)))))
            elif u >= 1:
                # A new one slides out along the wing from inside the body.
                k = smooth(t, 0.78, 0.98)
                moves[n] = ((-at.x * (1 - k), 0, 0.2 * (1 - k)), (0, 0, 0))
        if 0.3 < t < 0.66 and int(t * 36) % 2:
            places["flash"] = ("gun", shift(0, -2.12, 0.5) @ spin((0, t * 2000, 0)))
        shake = 0.012 * math.sin(t * 120) if 0.3 < t < 0.66 else 0
        base = {"body": ((0.03 * 0.8415 * (1 - dip), 0, -0.1 * dip + shake), (0.847 * (1 - dip) + 8 * dip, 0, 0)), "gun": ((0, 0, 0), (-4 * dip, 0, 0))}
        return m.pose({**turning(t, 3, 4), **base, **moves}, places)

    drop = HOVER / 2.5

    def die(t):
        # It spins, falls and breaks its rotor on the ground.
        u = min(1.0, t / 0.62)
        fall = u * u
        hit = max(0.0, t - 0.62)
        bounce = 0.12 * math.exp(-hit * 12) * abs(math.sin(hit * 20)) if hit else 0
        slow = min(t, 0.62) + 0.12 * smooth(t, 0.62, 0.85)
        return m.pose({
            "body": ((0.25 * u, -0.1 * u, -drop * fall - 0.18 * smooth(t, 0.55, 0.7) + bounce), (curve(t, (0, 0.8), (0.3, -10), (0.62, 9), (0.8, 4), (1, 4)), curve(t, (0, 0), (0.62, 16), (0.8, 13), (1, 13)), 75 * smooth(t, 0, 0.7))),
            "rotor": ((0, 0, 0), (7 * smooth(t, 0.6, 0.7), -9 * smooth(t, 0.6, 0.7), 1080 * slow)),
            "tail": ((0, 0, 0), (900 * slow, 0, 0)),
            "gun": ((0, 0, 0.12 * smooth(t, 0.55, 0.65)), (-8 * smooth(t, 0.5, 0.65), 0, 0)),
        }, bursting(t, "body", 0.9, 1.7, 0.6, 0.86))

    save("units/helicopter", m.rig, {"idle": (2.0, idle), "walk": (0.9, walk), "attack": (1.3, attack), "die": (1.4, die)},
         texture=1024, limit=8000, info={"count": 1, "hit": 0.36, "lift": HOVER})


ALL = {
    "units/tank": tank,
    "units/modern-tank": modern_tank,
    "units/robotic-tank": robotic_tank,
    "units/helicopter": helicopter,
    "units/rocket-artillery": rocket_artillery,
    "units/missile-launcher": missile_launcher,
}


def show(key):
    if "helicopter" in key:
        import bpy

        up = HOVER / 2.5
        next(o for o in bpy.data.objects if o.type == "ARMATURE").location.z = up
        centre, reach = (0, 0, 1.2 + up / 2), 3.0
    elif "tank" in key:
        centre, reach = (0, -0.2, 0.9), 2.0
    else:
        centre, reach = (0, 0, 1.2), 2.6
    look(key, centre, reach, {"idle": [0], "walk": [0.4], "attack": [0.36, 0.5], "die": [0.25, 1.0]})
