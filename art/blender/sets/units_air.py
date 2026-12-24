"""Aircraft and nuclear weapons.

The shapes are written in the real thing's own metres, nose towards -Y, and made smaller at the end. Parts
that matter for telling them apart from above are a little larger than life.
"""
import math

import materials as M
from kit import V, ball, box, custom, euler, group, lathe, loft, moved, plate, save, sharpen, tube
from mathutils import Matrix

NOSE = (0, -1, 0)
UP = V((0, 0, 1))
# Aircraft are drawn 7 above the ground, which is this many metres of the model.
FLOOR = -2.8


# ---- Surfaces ----


def glass(colour="#18242c"):
    return M.surface(f"glass {colour}", colour, 0.12, 0.35, pattern="plain", vary=0.1, wear=0.0)


def painted(colour, rough=0.6):
    return M.surface(f"painted {colour}", colour, rough, 0.1, scale=3, vary=0.2, bump=0.06, wear=0.4)


def dark():
    return M.surface("dark", "#16181b", 0.85, pattern="plain", vary=0.1, wear=0.0)


def rubber():
    return M.surface("rubber", "#26272a", 0.92, scale=9, vary=0.2, bump=0.3, wear=0.3)


def camo(colour):
    """Paint in large uneven patches."""
    return M.surface(f"camo {colour}", colour, 0.62, 0.1, scale=5, vary=0.55, bump=0.05, wear=0.4)


def stowed(mat):
    """Paint for parts that start hidden inside others, which would otherwise be shaded as if always in the dark."""
    for n in mat.node_tree.nodes:
        if n.type == "AMBIENT_OCCLUSION":
            n.inputs["Distance"].default_value = 0.001
    return mat


def fire(colour="#ffb347"):
    return stowed(M.surface(f"fire {colour}", colour, 1.0, pattern="plain", vary=0.05, wear=0.0))


# ---- Shapes ----

# Across the chord from front to back: how far along, and how high as a share of half the thickness.
AIRFOIL = ((0.0, 0.0), (0.015, 0.36), (0.06, 0.66), (0.16, 0.91), (0.34, 1.0), (0.55, 0.82), (0.78, 0.45), (1.0, 0.04))


def wing(sections, mat, bones=None, normal=UP, flat=0.75):
    """A wing or fin through sections, each (front edge, chord, thickness). flat is how full the underside is."""
    n = V(normal).normalized()
    k = len(AIRFOIL)
    ring = [*AIRFOIL, *((a, -b * flat) for a, b in reversed(AIRFOIL[1:]))]
    verts = [V(at) + V((0, chord * a, 0)) + n * (b * thick / 2) for at, chord, thick in sections for a, b in ring]
    size = 2 * k - 1
    faces = [tuple(range(size)), tuple(range(size * (len(sections) - 1), size * len(sections)))]
    for s in range(len(sections) - 1):
        for i in range(size):
            j = (i + 1) % size
            faces.append((s * size + i, s * size + j, (s + 1) * size + j, (s + 1) * size + i))
    o = custom(verts, faces, mat, bones, True)
    sharpen(o, 38)
    return o


def mirrored(sections):
    return [(V((-at[0], at[1], at[2])), chord, thick) for at, chord, thick in sections]


def both(sections, mat, right=None, left=None, normal=UP):
    """The same wing on each side. x is positive on the left, because the nose points to -Y."""
    wing(sections, mat, left, normal)
    wing(mirrored(sections), mat, right, (-normal[0], normal[1], normal[2]))


def between(a, b, t):
    """The section part of the way from one to another."""
    return (V(a[0]).lerp(V(b[0]), t), a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)


def rounded(rings):
    """Adds a ring halfway between every two, on a curve through all of them."""
    out = []
    for i in range(len(rings) - 1):
        p0, p1, p2, p3 = rings[max(i - 1, 0)], rings[i], rings[i + 1], rings[min(i + 2, len(rings) - 1)]
        out += [p1, tuple((9 * (b + c) - a - d) / 16 for a, b, c, d in zip(p0, p1, p2, p3))]
    return [*out, rings[-1]]


def hull(rings, mat, bones=None, sides=20, power=2.0, x=0.0):
    """A body along Y from (y, z, half width, half height)."""
    return loft([((x, y, z), w, h, NOSE) for y, z, w, h in rounded(rings)], mat, bones, sides, power=power)


def pod(at, rings, mat, bones=None, sides=10, power=2.0):
    """A body along Y at a place, from (y, half width, half height)."""
    x, y0, z = at
    return loft([((x, y0 + y, z), w, h, NOSE) for y, w, h in rings], mat, bones, sides, power=power)


def hump(rings, mat, bones=None, sides=18, power=2.0):
    """A raised shape along Y from (x, y, z, half width, half height)."""
    return loft([((x, y, z), w, h, NOSE) for x, y, z, w, h in rounded(rings)], mat, bones, sides, power=power)


def badge(at, radius, bones=None, axis=UP):
    """A round mark in the country's two colours."""
    n = V(axis).normalized()
    lathe([(radius, -0.2 * radius), (radius, 0.07 * radius), (0, 0.09 * radius)], M.trim_paint(), bones, 24, at, n)
    lathe([(radius * 0.56, 0), (radius * 0.56, 0.12 * radius), (0, 0.13 * radius)], M.main_paint(), bones, 18, at, n)


def seam(points, bones=None, radius=0.022):
    """A thin dark line where two panels meet."""
    tube(points, radius, M.surface("seam", "#2b2e30", 0.8, pattern="plain", vary=0, wear=0), bones, 4)


def propeller(at, length, bone, spinner, width=1.0, hub=0.3):
    x, y, z = at
    blade = painted("#24262a", 0.45)
    tip = painted("#e0b030")
    for i in range(3):
        a = math.radians(120 * i + 20)
        d = V((math.sin(a), 0, math.cos(a)))
        at_ = lambda r: V((x, y, z)) + d * r
        loft([(at_(hub * 0.5), 0.09, 0.08), (at_(length * 0.35), 0.19 * width, 0.055), (at_(length * 0.72), 0.2 * width, 0.04), (at_(length * 0.88), 0.17 * width, 0.03)], blade, bone, 6)
        loft([(at_(length * 0.88), 0.17 * width, 0.03), (at_(length * 0.97), 0.12 * width, 0.024), (at_(length), 0.04, 0.02)], tip, bone, 6)
    lathe([(0, hub * 2.1), (hub * 0.42, hub * 1.75), (hub * 0.8, hub * 0.95), (hub, 0), (hub, -hub * 0.6), (0, -hub * 0.6)], spinner, bone, 14, at, NOSE)


def bomb(at, length, radius, bone, mat=None):
    """A falling bomb with four fins, nose to -Y."""
    mat = stowed(mat or painted("#4b5238"))
    r, l = radius, length
    pod(at, [(-l * 0.5, 0.01, 0.01), (-l * 0.42, r * 0.6, r * 0.6), (-l * 0.25, r, r), (l * 0.12, r, r), (l * 0.4, r * 0.35, r * 0.35)], mat, bone, 8)
    for turn in (45, 135):
        box((r * 2.3, l * 0.24, r * 0.12), V(at) + V((0, l * 0.4, 0)), mat, bone, 0, (0, turn, 0))


def rocket(at, length, radius, bone, hidden=False):
    """An air-to-air missile. hidden: it starts inside the aircraft."""
    r, l = radius, length
    skin, eye, band = painted("#d9dadb", 0.4), glass(), M.trim_paint()
    if hidden:
        skin, eye = stowed(painted("#dadada", 0.4)), stowed(glass("#19252d"))
        band = stowed(M.surface("stowed trim", "#dedbd6", 0.5, mask=0.5, scale=4, vary=0.12, bump=0.1))
    pod(at, [(-l * 0.5, 0.01, 0.01), (-l * 0.45, r * 0.7, r * 0.7), (-l * 0.38, r, r)], eye, bone, 8)
    pod(at, [(-l * 0.38, r, r), (l * 0.5, r, r)], skin, bone, 8)
    pod(at, [(-l * 0.1, r * 1.12, r * 1.12), (l * 0.02, r * 1.12, r * 1.12)], band, bone, 8)
    for y, w in ((-l * 0.27, 3.4), (l * 0.4, 5.0)):
        for turn in (45, 135):
            box((r * w, l * 0.1, r * 0.2), V(at) + V((0, y, 0)), skin, bone, 0, (0, turn, 0))


# ---- Movement ----


def bones(scale, **heads):
    """A skeleton from name=(parent, place). Every bone lies along +Y, so that at rest it is not turned."""
    return {k: (parent, V(at) * scale, V(at) * scale + V((0, 0.3, 0))) for k, (parent, at) in heads.items()}


def pose(rig, turns):
    """Matrices for each bone from its own (move, turn in degrees), measured from the part it hangs on."""
    shift, out = {}, {}
    for name, (parent, head, _) in rig.items():
        above = shift.get(parent, Matrix())
        head = V(head)
        move, turn = turns.get(name, ((0, 0, 0), (0, 0, 0)))
        shift[name] = above @ Matrix.Translation(head + V(move)) @ euler(turn).to_matrix().to_4x4() @ Matrix.Translation(-head)
        out[name] = shift[name] @ Matrix.Translation(head)
    return out


def smooth(t, start=0.0, end=1.0):
    u = max(0.0, min(1.0, (t - start) / (end - start)))
    return u * u * (3 - 2 * u)


def keys(t, *points):
    """A value that eases through (time, value) points."""
    for (t0, a), (t1, b) in zip(points, points[1:]):
        if t <= t1:
            return a + (b - a) * smooth(t, t0, t1)
    return points[-1][1]


def on_ground(out, part, head, corners, carried=(), settle=1.0, floor=FLOOR):
    """Keeps a falling part out of the ground, and by settle = 1 lays it down on it."""
    low = min((out[part] @ (V(c) - head)).z for c in corners)
    up = floor - 0.04 - low
    for name in (part, *carried):
        out[name] = Matrix.Translation((0, 0, max(up, up * settle))) @ out[name]


def flying(rig, seconds, corners, spin=(), shots=None, fired=None, lunge=0.7, dive=16, wreck=None, loose=None, heavy=1.0):
    """The four clips of an aircraft.

    corners: the outermost points of the body, which must not sink into the ground. spin: propellers. shots:
    function from the attack's 0..1 to turns of weapons. fired: for each weapon that flies off, when it goes and
    the bones it carries. wreck: function from 0..1 to turns of parts that break
    off. loose: for each of those, its own outermost points and the bones it carries. heavy: how slowly it leans.
    """
    loose = loose or {}

    def props(t, turns):
        return {p: ((0, 0, 0), (0, 360 * turns * t + 17 * i, 0)) for i, p in enumerate(spin)}

    def idle(t):
        a = 2 * math.pi * t
        body = ((0.05 * math.sin(a), 0, 0.07 * math.sin(a + 0.8)), (1.2 * math.sin(a + 0.4), 4.5 * math.sin(a) / heavy, 0))
        return pose(rig, {"body": body, **props(t, 6)})

    def walk(t):
        a = 2 * math.pi * t
        body = ((0.03 * math.sin(a), 0, 0.05 * math.sin(a + 1)), (5, 3.0 * math.sin(a) / heavy, 0))
        return pose(rig, {"body": body, **props(t, 3)})

    def aim(t):
        nose = keys(t, (0, 0), (0.16, -dive * 0.35), (0.42, dive), (0.66, -dive * 0.55), (1, 0))
        roll = keys(t, (0, 0), (0.2, 16 / heavy), (0.42, 0), (0.7, -14 / heavy), (1, 0))
        ahead = keys(t, (0, 0), (0.16, 0.12), (0.48, -lunge), (1, 0))
        drop = keys(t, (0, 0), (0.16, 0.14), (0.46, -0.45 * lunge), (0.72, 0.16), (1, 0))
        return pose(rig, {"body": ((0, ahead, drop), (nose, roll, 0)), **props(t, 4), **(shots(t) if shots else {})})

    def attack(t):
        out = aim(t)
        for part, (start, carried) in (fired or {}).items():
            # Level and ever faster, whatever the aircraft does next. Back inside just before the clip ends.
            if start < t < 0.95:
                u = (t - start) / 0.3
                then = aim(start)
                for name in (part, *carried):
                    out[name] = Matrix.Translation((0, -14 * u**1.4, -0.12 * u)) @ then[name]
        return out

    def die(t):
        fall = min(1.0, t / 0.72)
        nose = 34 * smooth(t, 0.05, 0.45) - 26 * smooth(t, 0.6, 0.88)
        roll = 150 * smooth(t, 0.05, 0.6) / heavy**2 - (150 - 8) / heavy**2 * smooth(t, 0.48, 0.8)
        body = ((0.25 * fall, -0.9 * fall - 0.35 * smooth(t, 0.72, 0.95), FLOOR * fall * fall), (nose, roll, 22 * smooth(t)))
        out = pose(rig, {"body": body, **props(smooth(t, -0.6, 0.72), 3), **(wreck(t) if wreck else {})})
        others = [b for b in rig if b != "body" and b not in loose and not any(b in kids for _, kids in loose.values())]
        on_ground(out, "body", rig["body"][1], corners, others, smooth(t, 0.6, 0.8))
        for part, (points, kids) in loose.items():
            on_ground(out, part, rig[part][1], points, kids, smooth(t, 0.55, 0.85))
        return out

    return {"idle": (seconds, idle), "walk": (1.0, walk), "attack": (1.2, attack), "die": (1.4, die)}


def dropped(t, start, end=0.94):
    """Lets a bomb fall until it is under the ground."""
    if t < start or t > end:
        return ((0, 0, 0), (0, 0, 0))
    u = (t - start) / 0.34
    return ((0, -0.7 * u, -4.2 * u * u), (min(70, 75 * u), 0, 0))


# ---- Fighter Plane ----


# Supermarine Spitfire: 9.12 m long, 11.23 m across, a half-elliptical wing with 6 degrees of upward slope.
# https://en.wikipedia.org/wiki/Supermarine_Spitfire
def fighter():
    s = 0.47
    rig = bones(
        s, body=(None, (0, -0.4, 0)), prop=("body", (0, -4.0, 0.02)), wing=("body", (2.3, -0.4, -0.2)),
        **{f"shot{i}": ("body", (0, 0, 0)) for i in range(4)},
    )
    grey, green = painted("#7d8783"), camo("#616b4c")
    metal = M.iron("#4a4d52")
    with group() as g:
        hull([(-4.0, 0.02, 0.45, 0.46), (-3.6, 0.0, 0.52, 0.56), (-2.6, -0.02, 0.57, 0.68), (-1.3, 0.0, 0.6, 0.74)], green, "body")
        hull([(-1.3, 0.0, 0.6, 0.74), (0.0, 0.03, 0.58, 0.76), (1.4, 0.1, 0.49, 0.66), (2.5, 0.16, 0.37, 0.52)], green, "body")
        hull([(2.5, 0.16, 0.375, 0.525), (2.95, 0.185, 0.325, 0.465)], M.trim_paint(), "body")
        hull([(2.95, 0.185, 0.32, 0.46), (3.7, 0.23, 0.22, 0.34), (4.5, 0.28, 0.08, 0.16), (4.56, 0.28, 0.02, 0.05)], green, "body")
        # Cockpit, then the spine behind it.
        hump([(0, -1.0, 0.62, 0.2, 0.1), (0, -0.72, 0.8, 0.33, 0.3), (0, -0.2, 0.88, 0.36, 0.36), (0, 0.45, 0.86, 0.34, 0.32)], glass(), "body", 14)
        hump([(0, 0.42, 0.84, 0.345, 0.335), (0, 1.2, 0.68, 0.27, 0.27), (0, 2.3, 0.5, 0.13, 0.16)], green, "body", 14)
        for y, z, r in ((-0.72, 0.8, 0.335), (-0.15, 0.88, 0.37), (0.4, 0.86, 0.345)):
            arch = [V((r * math.cos(a), y, z + r * math.sin(a))) for a in (math.radians(d) for d in range(0, 181, 30))]
            tube(arch, 0.026, green, "body", 4)
        # Wings. The left one tears off beyond the second section when it is shot down.
        c0, z0 = 2.75, -0.5
        def at(t):
            c = max(0.3, c0 * math.sqrt(max(0, 1 - t * t)))
            x = 5.6 * t
            return (V((x, -0.55 - 0.32 * c, z0 + x * 0.105)), c, c * (0.16 - 0.05 * t))
        inner, outer, tip = [at(t) for t in (0.04, 0.22, 0.42)], [at(t) for t in (0.42, 0.6, 0.74, 0.84)], [at(t) for t in (0.84, 0.92, 0.97, 0.997)]
        both(inner, green, "body", "body")
        both(outer, M.main_paint(), "body", "wing")
        both(tip, M.trim_paint(), "body", "wing")
        for k in (-1, 1):
            own = "wing" if k > 0 else "body"
            badge((k * 3.45, -0.35, z0 + 0.362 + 0.135), 0.5, own, (-k * 0.105, 0.03, 1))
            # Cannon, radiators, the line of the aileron and exhaust pipes.
            for x, l in ((2.0, 1.0), (2.45, 0.55)):
                front = at(x / 5.6)[0]
                tube([(k * x, front.y + 0.25, front.z), (k * x, front.y - l, front.z)], [0.075, 0.045], metal, own if x > 2.3 else "body", 6)
            box((0.95, 1.0, 0.26), (k * 1.6, 0.35, -0.55), grey, "body", 0.05)
            box((0.82, 0.05, 0.18), (k * 1.6, -0.17, -0.56), dark(), "body", 0)
            seam([(k * 2.75, 0.72, z0 + 0.40), (k * 4.4, 0.42, z0 + 0.53)], own)
            for i in range(6):
                y = -3.35 + i * 0.32
                tube([(k * 0.5, y, 0.3), (k * 0.66, y + 0.2, 0.33)], [0.07, 0.06], metal, "body", 5)
            seam([(k * 0.57, -1.35, -0.3), (k * 0.6, -1.35, 0.35), (k * 0.35, -1.35, 0.64)], "body")
        tail = lambda t: (V((1.75 * t, 3.2 + 0.45 * t * t, 0.42)), max(0.2, 1.35 * math.sqrt(1 - t * t)), 0.15)
        both([tail(t) for t in (0.03, 0.4, 0.7, 0.88, 0.98)], M.main_paint(), "body", "body")
        fin = [((0, 2.6, 0.45), 1.8, 0.16), ((0, 3.15, 0.95), 1.45, 0.15), ((0, 3.4, 1.45), 1.2, 0.12)]
        wing(fin, green, "body", (1, 0, 0), 1)
        wing([fin[2], ((0, 3.62, 1.75), 0.9, 0.09), ((0, 3.95, 1.93), 0.4, 0.05)], M.main_paint(), "body", (1, 0, 0), 1)
        propeller((0, -4.0, 0.02), 1.75, "prop", M.trim_paint(), 1.1, 0.42)
        # Tracer rounds, hidden in the wings until the guns fire.
        for i, x in enumerate((-2.0, 2.0, -2.0, 2.0)):
            front = at(2.0 / 5.6)[0]
            tube([(x, front.y + 0.35, front.z), (x, front.y + 1.5, front.z)], 0.055, fire("#ffd873"), f"shot{i}", 4)
    moved(g.parts, scale=s)
    corners = [V(p) * s for p in ((0, -4.8, 0), (0, -2.5, -0.7), (0, 0, -0.75), (0, 4.5, 0.1), (-5.5, -0.4, 0.05), (2.3, -1.4, -0.4), (2.3, 1.2, -0.4), (1.7, 3.8, 0.4), (-1.7, 3.8, 0.4), (0, 3.9, 1.9))]
    torn = [V(p) * s for p in ((2.4, -1.4, -0.4), (2.4, 1.2, -0.4), (5.5, -0.4, 0.05), (4.4, 0.5, -0.1), (2.45, -1.9, -0.25))]
    fired = {f"shot{i}": (0.3 + 0.07 * (i // 2) + 0.03 * (i % 2), ()) for i in range(4)}
    wreck = lambda t: {"wing": ((0.7 * smooth(t, 0.3, 0.9), 0.5 * smooth(t, 0.3, 0.9), 0.12 * math.sin(math.pi * smooth(t, 0.3, 0.8))), (0, -30 * smooth(t, 0.3, 0.9), 60 * smooth(t, 0.3, 1)))}
    save("units/fighter", rig, flying(rig, 2.4, corners, ("prop",), fired=fired, wreck=wreck, loose={"wing": (torn, ())}), texture=1024, limit=8000, info={"count": 1, "hit": 0.42, "lift": 7})


# ---- Jet Fighter ----


# General Dynamics F-16: a cropped delta wing swept 40 degrees with a straight back edge, strakes blended into
# the body, an air intake under the nose, two small fins under the tail and missiles on the wing tips.
# https://en.wikipedia.org/wiki/General_Dynamics_F-16_Fighting_Falcon
def jet_fighter():
    s = 0.36
    rig = bones(s, body=(None, (0, 0, 0)), **{"rocket.R": ("body", (-4.85, 2.2, 0)), "rocket.L": ("body", (4.85, 2.2, 0)), "wing": ("body", (2.4, 1.5, 0))}, **{"flame.R": ("rocket.R", (-4.85, 2.2, 0)), "flame.L": ("rocket.L", (4.85, 2.2, 0))})
    pale, mid = painted("#98a1a7", 0.5), painted("#6f7a82", 0.5)
    metal = M.iron("#55565a")
    with group() as g:
        tube([(0, -8.2, 0.05), (0, -7.4, 0.05)], [0.03, 0.06], metal, "body", 5)
        hull([(-7.5, 0.05, 0.05, 0.05), (-7.0, 0.06, 0.26, 0.24), (-6.3, 0.08, 0.46, 0.42), (-5.7, 0.1, 0.58, 0.54)], painted("#4a5258", 0.5), "body")
        hull([(-5.7, 0.1, 0.58, 0.54), (-4.6, 0.12, 0.74, 0.68), (-3.0, 0.1, 0.9, 0.78), (-1.0, 0.1, 1.12, 0.85), (1.5, 0.1, 1.2, 0.85), (4.0, 0.1, 1.05, 0.85), (5.6, 0.1, 0.85, 0.8), (6.3, 0.1, 0.76, 0.74)], pale, "body", 18, 2.3)
        # A stripe of the country's colour down the back.
        hump([(0, -1.6, 0.72, 0.3, 0.32), (0, 0.5, 0.78, 0.42, 0.3), (0, 3.4, 0.72, 0.36, 0.28), (0, 5.8, 0.6, 0.26, 0.28)], M.main_paint(), "body", 10)
        hump([(0, -5.3, 0.5, 0.2, 0.12), (0, -4.6, 0.66, 0.46, 0.42), (0, -3.7, 0.78, 0.54, 0.56), (0, -2.7, 0.78, 0.48, 0.48), (0, -1.6, 0.68, 0.3, 0.3)], glass("#2c2a20"), "body", 14)
        arch = [V((0.55 * math.cos(a), -3.0, 0.74 + 0.55 * math.sin(a))) for a in (math.radians(d) for d in range(0, 181, 30))]
        tube(arch, 0.045, mid, "body", 4)
        # Intake.
        hull([(-3.3, -0.78, 0.68, 0.4), (-3.0, -0.8, 0.74, 0.46), (-1.0, -0.72, 0.78, 0.5), (2.0, -0.5, 0.75, 0.42), (4.2, -0.3, 0.5, 0.35)], mid, "body", 16, 2.8)
        hull([(-3.32, -0.78, 0.56, 0.29), (-3.25, -0.78, 0.56, 0.29)], dark(), "body", 14, 2.8)
        # Engine nozzle, glowing inside.
        lathe([(0.78, 0.0), (0.8, 0.25), (0.72, 0.7), (0.58, 1.15), (0.5, 1.15), (0.55, 0.6), (0.5, 0.3)], metal, "body", 16, (0, 6.2, 0.1), (0, 1, 0))
        lathe([(0.55, 0.5), (0.3, 0.62), (0, 0.66)], fire("#ff9a3c"), "body", 12, (0, 6.2, 0.1), (0, 1, 0))
        root, tip = ((0.95, -0.95, 0.12), 4.35, 0.42), ((4.7, 2.2, 0.06), 1.2, 0.14)
        cut, end = between(root, tip, 0.35), between(root, tip, 0.84)
        both([root, cut], pale, "body", "body")
        both([cut, end], M.main_paint(), "body", "wing")
        both([end, tip], M.trim_paint(), "body", "wing")
        for k in (-1, 1):
            side = "L" if k > 0 else "R"
            own = "wing" if k > 0 else "body"
            custom(
                [(k * 0.55, -4.3, 0.22), (k * 1.0, -2.4, 0.2), (k * 1.75, -0.2, 0.17), (k * 0.6, 1.0, 0.3), (k * 0.55, -4.3, 0.12), (k * 1.0, -2.4, 0.08), (k * 1.75, -0.2, 0.05), (k * 0.6, 1.0, 0.0)],
                [(0, 1, 2, 3), (7, 6, 5, 4), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], pale, "body",
            )
            badge((k * 3.0, 2.05, 0.235), 0.52, own, (k * 0.03, 0.06, 1))
            seam([(k * 1.7, 2.6, 0.24), (k * 4.0, 2.75, 0.13)], own, 0.03)
            both_tail = [((k * 0.85, 4.4, 0.0), 2.5, 0.22), ((k * 2.95, 6.0, -0.18), 1.0, 0.1)]
            wing(both_tail, M.main_paint(), "body")
            wing([((k * 0.5, 3.9, -0.5), 1.4, 0.12), ((k * 0.85, 4.3, -1.25), 0.8, 0.08)], mid, "body", (1, 0, 0), 1)
            # Fuel tanks and the wing tip missiles.
            pod((k * 2.15, 1.4, -0.52), [(-2.6, 0.02, 0.02), (-1.9, 0.26, 0.26), (-0.9, 0.38, 0.38), (0.9, 0.38, 0.38), (2.2, 0.08, 0.08)], pale, "body", 10)
            box((0.12, 1.8, 0.4), (k * 2.15, 1.4, -0.12), mid, "body", 0.02)
            rocket((k * 4.85, 2.2, 0.06), 3.1, 0.15, f"rocket.{side}")
            pod((k * 4.85, 2.8, 0.06), [(-0.8, 0.1, 0.1), (0.2, 0.12, 0.12), (0.85, 0.01, 0.01)], fire(), f"flame.{side}", 6)
        fin = [((0, 2.5, 0.75), 3.6, 0.3), ((0, 4.0, 1.5), 2.7, 0.24), ((0, 5.3, 3.0), 1.75, 0.16), ((0, 5.75, 3.5), 1.45, 0.13)]
        wing(fin[:3], M.main_paint(), "body", (1, 0, 0), 1)
        wing(fin[2:], M.trim_paint(), "body", (1, 0, 0), 1)
    moved(g.parts, scale=s)

    corners = [V(p) * s for p in ((0, -7.5, 0.05), (0, -3.2, -1.2), (0, 1, -1.1), (0, 7.2, -0.5), (-4.9, 2.2, -0.1), (2.3, 0.5, 0), (2.15, 1.4, -0.9), (-2.15, 1.4, -0.9), (2.9, 6.5, -0.2), (-2.9, 6.5, -0.2), (0, 6.5, 3.5))]
    torn = [V(p) * s for p in ((2.3, 0.2, 0), (2.3, 3.3, 0), (4.7, 2.2, 0), (4.7, 3.4, 0))]
    lost = [V(p) * s for p in ((4.85, 0.7, -0.1), (4.85, 3.7, -0.35))]

    launch = {"R": 0.28, "L": 0.36}
    fired = {f"rocket.{side}": (start, (f"flame.{side}",)) for side, start in launch.items()}

    def shots(t):
        return {f"flame.{side}": ((0, 0.42 if start <= t < 0.95 else 0, 0), (0, 0, 0)) for side, start in launch.items()}

    wreck = lambda t: {"wing": ((0.6 * smooth(t, 0.35, 0.9), 0.4 * smooth(t, 0.35, 0.9), 0.1 * math.sin(math.pi * smooth(t, 0.35, 0.8))), (0, -25 * smooth(t, 0.35, 0.9), 50 * smooth(t, 0.35, 1))), "rocket.L": ((0.5 * smooth(t, 0.35, 0.9), 0, 0), (0, 0, -40 * smooth(t, 0.35, 1)))}
    save("units/jet-fighter", rig, flying(rig, 2.4, corners, shots=shots, fired=fired, wreck=wreck, dive=18, loose={"wing": (torn, ()), "rocket.L": (lost, ("flame.L",))}), texture=1024, limit=8000, info={"count": 1, "hit": 0.42, "lift": 7})


# ---- Drone Fighter ----


# Kratos XQ-58 Valkyrie: 9.1 m long and 8.2 m across, with no cockpit, a sharp-edged body of flat sides, a V-shaped
# tail and an S-shaped air intake. https://en.wikipedia.org/wiki/Kratos_XQ-58_Valkyrie
def drone_fighter():
    s = 0.35
    rig = bones(s, body=(None, (0, 0, 0)), rocket=("body", (0, 0, -0.35)), flame=("rocket", (0, 0, -0.35)), wing=("body", (1.6, 0.8, 0)))
    skin, deep = painted("#7f8a93", 0.42), painted("#434b53", 0.42)
    metal = M.iron("#4c4e53")

    def facets(rows, mat):
        """A body with a sharp edge along each side, from (y, half width, edge height, top, bottom)."""
        verts, faces = [], []
        for y, w, e, top, low in rows:
            verts += [(w, y, e), (w * 0.52, y, top), (-w * 0.52, y, top), (-w, y, e), (-w * 0.6, y, low), (w * 0.6, y, low)]
        for r in range(len(rows) - 1):
            for i in range(6):
                j = (i + 1) % 6
                faces.append((r * 6 + i, r * 6 + j, r * 6 + 6 + j, r * 6 + 6 + i))
        faces += [tuple(range(6)), tuple(range(len(verts) - 6, len(verts)))]
        return custom(verts, faces, mat, "body", False, 0.03)

    with group() as g:
        facets([(-4.55, 0.06, 0.0, 0.05, -0.05), (-3.9, 0.45, 0.0, 0.24, -0.2), (-3.1, 0.8, 0.0, 0.44, -0.36)], deep)
        facets([(-3.1, 0.8, 0.0, 0.44, -0.36), (-1.6, 1.12, 0.0, 0.66, -0.52), (0.6, 1.18, 0.0, 0.72, -0.56), (2.6, 1.0, 0.04, 0.62, -0.44), (3.9, 0.72, 0.1, 0.46, -0.24)], skin)
        # The nose sensor, and an intake on the back.
        ball((0.2, 0.34, 0.16), (0, -3.62, 0.22), glass("#7a1f14"), "body", 2)
        hump([(0, -1.55, 0.86, 0.5, 0.26), (0, -1.1, 0.9, 0.58, 0.34), (0, 0.6, 0.82, 0.56, 0.34), (0, 2.4, 0.6, 0.4, 0.26), (0, 3.6, 0.42, 0.2, 0.14)], M.main_paint(), "body", 12, power=2.8)
        hump([(0, -1.58, 0.87, 0.4, 0.18), (0, -1.5, 0.87, 0.4, 0.18)], dark(), "body", 10, power=2.8)
        lathe([(0.42, 0), (0.44, 0.3), (0.36, 0.7), (0.29, 0.7), (0.3, 0.2)], metal, "body", 12, (0, 3.8, 0.14), (0, 1, 0))
        lathe([(0.32, 0.3), (0, 0.42)], fire("#7fd4ff"), "body", 10, (0, 3.8, 0.14), (0, 1, 0))
        root, tip = ((0.95, -0.5, 0.02), 2.5, 0.34), ((4.1, 1.35, 0.1), 0.95, 0.1)
        cut, end = between(root, tip, 0.22), between(root, tip, 0.82)
        both([root, cut], skin, "body", "body")
        both([cut, end], M.main_paint(), "body", "wing")
        both([end, tip], M.trim_paint(), "body", "wing")
        for k in (-1, 1):
            own = "wing" if k > 0 else "body"
            badge((k * 2.55, 1.0, 0.18), 0.42, own, (k * 0.02, 0.05, 1))
            seam([(k * 1.75, 1.72, 0.15), (k * 3.5, 1.85, 0.13)], own, 0.03)
            fin = [((k * 0.62, 2.7, 0.25), 1.75, 0.2), ((k * 1.75, 3.6, 1.55), 0.95, 0.1)]
            wing([fin[0], between(*fin, 0.72)], M.main_paint(), "body", (0.75, 0, -k * 0.66), 1)
            wing([between(*fin, 0.72), fin[1]], M.trim_paint(), "body", (0.75, 0, -k * 0.66), 1)
            seam([(k * 0.78, -2.2, 0.28), (k * 0.9, 0.3, 0.34)], "body", 0.028)
        rocket((0, 0, -0.3), 2.6, 0.12, "rocket", hidden=True)
        pod((0, 0.5, -0.3), [(-0.6, 0.08, 0.08), (0.1, 0.1, 0.1), (0.7, 0.01, 0.01)], fire(), "flame", 6)
    moved(g.parts, scale=s)

    corners = [V(p) * s for p in ((0, -4.5, 0), (0, -1.6, -0.5), (0, 0.6, -0.56), (0, 4.4, -0.2), (-4.1, 1.6, 0.05), (1.6, 0.3, -0.1), (1.6, 2, -0.1), (1.8, 4, 1.5), (-1.8, 4, 1.5))]
    torn = [V(p) * s for p in ((1.65, 0, -0.05), (1.65, 2, -0.05), (4.1, 1.4, 0.05), (4.1, 2.3, 0.05))]

    def shots(t):
        # Out of the bay first, then away.
        out = -0.2 * smooth(t, 0.12, 0.28) if t < 0.95 else 0
        return {"rocket": ((0, 0, out), (0, 0, 0)), "flame": ((0, 0.4 if 0.3 <= t < 0.95 else 0, 0), (0, 0, 0))}

    wreck = lambda t: {"wing": ((0.4 * smooth(t, 0.35, 0.9), 0.3 * smooth(t, 0.35, 0.9), 0.08 * math.sin(math.pi * smooth(t, 0.35, 0.8))), (0, -25 * smooth(t, 0.35, 0.9), 50 * smooth(t, 0.35, 1)))}
    save("units/drone-fighter", rig, flying(rig, 2.2, corners, shots=shots, fired={"rocket": (0.3, ("flame",))}, wreck=wreck, dive=14, loose={"wing": (torn, ())}), texture=1024, limit=5000, info={"count": 2, "space": 2.75, "hit": 0.42, "lift": 7})


# ---- Bomber ----


# Boeing B-17G: 22.66 m long and 31.62 m across, four engines with three-bladed propellers, a very large tail fin and
# gun turrets on the back, under the nose and in the belly. https://en.wikipedia.org/wiki/Boeing_B-17_Flying_Fortress
def bomber():
    s = 0.187
    engines = ((-9.0, "prop0"), (-4.5, "prop1"), (4.5, "prop2"), (9.0, "prop3"))
    root, tip = ((0.9, -5.0, -0.5), 7.0, 1.25), ((15.0, -1.9, 0.75), 2.9, 0.4)
    at = lambda x: between(root, tip, (abs(x) - 0.9) / 14.1)
    front = lambda x: at(x)[0]
    rack = [(0.5 * (-1) ** i, -4.2 + i * 1.3, -0.2) for i in range(5)]
    rig = bones(
        s, body=(None, (0, -1, 0)), wing=("body", (6.6, -2, 0)),
        **{b: ("wing" if x > 6 else "body", (x, front(x).y - 2.45, front(x).z - 0.1)) for x, b in engines},
        **{f"bomb{i}": ("body", at_) for i, at_ in enumerate(rack)},
    )
    drab = camo("#6c6b48")
    metal = M.iron("#4a4b4f")
    with group() as g:
        hull([(-11.3, -0.2, 0.2, 0.2), (-11.1, -0.2, 0.62, 0.62), (-10.6, -0.18, 0.98, 0.98), (-10.1, -0.16, 1.16, 1.18)], glass(), "body", 14)
        hull([(-10.1, -0.16, 1.2, 1.22), (-8.6, 0.0, 1.42, 1.6), (-6.5, 0.15, 1.52, 1.85), (-3.0, 0.15, 1.52, 1.85), (1.0, 0.15, 1.42, 1.72), (2.8, 0.22, 1.3, 1.52)], drab, "body", 18)
        hull([(2.8, 0.22, 1.31, 1.53), (4.0, 0.28, 1.19, 1.4)], M.trim_paint(), "body", 18)
        hull([(4.0, 0.28, 1.18, 1.38), (7.0, 0.5, 0.88, 1.08), (10.0, 0.75, 0.55, 0.78), (10.9, 0.82, 0.45, 0.62)], drab, "body", 24)
        # Tail gunner.
        hull([(10.7, 0.95, 0.46, 0.62), (11.2, 0.95, 0.42, 0.5), (11.4, 0.9, 0.2, 0.25)], glass(), "body", 10)
        for x in (-0.15, 0.15):
            tube([(x, 11.2, 0.8), (x, 12.3, 0.75)], 0.07, metal, "body", 5)
        # Cockpit windows and turrets.
        hump([(0, -8.5, 1.35, 0.85, 0.3), (0, -7.8, 1.75, 1.05, 0.62), (0, -6.9, 1.85, 1.05, 0.62)], glass(), "body", 12, power=2.6)
        hump([(0, -6.95, 1.8, 1.07, 0.7), (0, -5.4, 1.75, 0.95, 0.5), (0, -2.5, 1.7, 0.5, 0.35)], drab, "body", 12, power=2.4)
        for at_, r in (((0, -5.6, 2.25), 0.85), ((0, -9.4, -1.35), 0.7), ((0, 1.8, -1.5), 0.95)):
            ball((r, r, r * 0.8), at_, metal if at_[2] < 0 else glass(), "body", 2)
            up = 0.3 if at_[2] > 0 else -0.2
            for x in (-0.28, 0.28):
                tube([(x, at_[1], at_[2] + up), (x, at_[1] - 2.0, at_[2] + up * 1.4)], 0.085, metal, "body", 5)
        for k in (-1, 1):
            box((0.12, 1.5, 0.9), (k * 1.27, 3.2, 0.6), dark(), "body", 0.02)
            tube([(k * 1.2, 3.2, 0.6), (k * 2.4, 2.7, 0.7)], 0.08, metal, "body", 5)
        both([at(0.9), at(6.6)], drab, "body", "body")
        both([at(6.6), at(12.9)], M.main_paint(), "body", "wing")
        both([at(12.9), tip, ((15.8, -1.0, 0.82), 1.5, 0.15)], M.trim_paint(), "body", "wing")
        for k in (-1, 1):
            own = "wing" if k > 0 else "body"
            n = at(11)
            badge((k * 11, n[0].y + n[1] * 0.45, n[0].z + n[2] * 0.475), 1.15, own, (-k * 0.05, 0.08, 1))
            for a, b in ((6.8, 12.6), (1.9, 6.4)):
                (p, c, h), (q, d, i) = at(a), at(b)
                seam([(k * a, p.y + c * 0.76, p.z + h * 0.25), (k * b, q.y + d * 0.76, q.z + i * 0.25)], own if a > 6 else "body", 0.055)
        for x, prop in engines:
            p, c, _ = at(x)
            own = "wing" if x > 6 else "body"
            y, z = p.y, p.z - 0.1
            pod((x, y, z), [(-2.0, 0.98, 0.98), (-1.2, 1.06, 1.06), (0.3, 0.95, 0.95), (2.4, 0.62, 0.6), (4.0, 0.12, 0.1)], drab, own, 14)
            lathe([(0.82, 0.3), (0.95, 0.42), (1.05, 0.3), (1.02, -0.3), (0.98, -0.3)], M.trim_paint(), own, 16, (x, y - 1.95, z), NOSE)
            lathe([(0.9, 0.16), (0.4, 0.28), (0, 0.3)], dark(), own, 12, (x, y - 1.95, z), NOSE)
            propeller((x, y - 2.45, z), 2.15, prop, metal, 2.0, 0.36)
        fin = [((0, 2.8, 1.35), 8.0, 0.5), ((0, 5.4, 2.0), 5.5, 0.5), ((0, 6.7, 3.2), 4.2, 0.45), ((0, 7.4, 4.7), 3.35, 0.35), ((0, 8.0, 5.6), 2.4, 0.25), ((0, 8.8, 6.0), 1.0, 0.12)]
        wing(fin[:3], drab, "body", (1, 0, 0), 1)
        wing(fin[2:5], M.main_paint(), "body", (1, 0, 0), 1)
        wing(fin[4:], M.trim_paint(), "body", (1, 0, 0), 1)
        both([((0.5, 6.7, 1.0), 3.7, 0.5), ((5.4, 7.9, 1.0), 2.2, 0.3), ((6.6, 8.7, 1.0), 1.0, 0.12)], M.main_paint(), "body", "body")
        for i, at_ in enumerate(rack):
            bomb(at_, 2.6, 0.5, f"bomb{i}")
    moved(g.parts, scale=s)
    corners = [V(p) * s for p in ((0, -11.2, -0.5), (0, -9.4, -1.9), (0, 1.8, -2.2), (0, 11.3, 0.4), (-15.5, -1.5, 0.6), (-9, -5.5, -1), (-4.5, -6.5, -1.4), (4.5, -6.5, -1.4), (6.5, -2, -0.4), (6.4, 8.5, 0.9), (-6.4, 8.5, 0.9))]
    torn = [V(p) * s for p in ((6.7, -3.5, -0.4), (6.7, 2, -0.2), (15.5, -1.5, 0.6), (9, -5.5, -1), (15, 0.9, 0.6))]
    shots = lambda t: {f"bomb{i}": dropped(t, 0.2 + 0.06 * i) for i in range(5)}
    wreck = lambda t: {"wing": ((0.5 * smooth(t, 0.35, 0.95), 0.5 * smooth(t, 0.35, 0.95), 0.1 * math.sin(math.pi * smooth(t, 0.35, 0.8))), (0, -18 * smooth(t, 0.35, 0.9), 42 * smooth(t, 0.35, 1)))}
    save("units/bomber", rig, flying(rig, 3.0, corners, [b for _, b in engines], shots=shots, wreck=wreck, loose={"wing": (torn, ("prop3",))}, lunge=0.35, dive=4, heavy=2), texture=1024, limit=8000, info={"count": 1, "hit": 0.5, "lift": 7})


# ---- Stealth Bomber ----


# Northrop B-2 Spirit: 21 m long and 52.4 m across, a flying wing without body or tail. The engines are buried in the
# wing, with their openings on top. https://en.wikipedia.org/wiki/Northrop_B-2_Spirit
def stealth_bomber():
    s = 0.1125
    rig = bones(s, body=(None, (0, 0, 0)), bomb0=("body", (-1.9, 0.2, -0.1)), bomb1=("body", (1.9, 0.2, -0.1)))
    slate, deep = painted("#4d555d", 0.5), painted("#343a41", 0.5)
    lean = 0.65  # Every edge runs along one of two directions, 33 degrees off straight across.

    def cut(x, back, thick, z=0.0):
        y = -10.5 + abs(x) * lean
        return ((x, y, z), back - y, thick)

    zig = {0: 10.4, 5.2: 7.0, 10.4: 10.4, 16.2: 6.6, 22.9: 10.95}
    row = [cut(0, zig[0], 4.2), cut(2.6, 8.7, 3.9), cut(5.2, zig[5.2], 3.0), cut(10.4, zig[10.4], 2.1), cut(16.2, zig[16.2], 1.3), cut(22.9, zig[22.9], 0.8), cut(26.0, 6.95, 0.25)]
    with group() as g:
        both(row[:4], slate, "body", "body")
        both(row[3:5], M.main_paint(), "body", "body")
        both([row[4], between(row[4], row[5], 0.55)], M.main_paint(), "body", "body")
        both([between(row[4], row[5], 0.55), row[5], row[6]], M.trim_paint(), "body", "body")
        # The windows run round the front of the cockpit, with two bars between them.
        hump([(0, -6.7, 0.92, 2.04, 1.3), (0, -5.9, 0.97, 2.38, 1.62), (0, -5.0, 1.03, 2.62, 1.9)], glass(), "body", 24)
        for k in (-1, 1):
            tube([(k * 0.6, -6.75, 2.12), (k * 0.68, -5.9, 2.54), (k * 0.75, -4.95, 2.86)], 0.1, M.main_paint(), "body", 6)
        # Raised middle with the cockpit, and a long hump for the engines on each side.
        hump([(0, -9.2, 0.35, 0.5, 0.25), (0, -7.0, 0.9, 1.9, 1.1), (0, -3.5, 1.1, 2.7, 2.0), (0, 1.0, 0.9, 2.6, 1.7), (0, 6.0, 0.4, 1.5, 0.8), (0, 8.8, 0.1, 0.3, 0.2)], M.main_paint(), "body", 18)
        for k in (-1, 1):
            hump([(k * 5.0, -3.4, 1.0, 1.55, 0.72), (k * 5.0, -2.2, 1.1, 1.7, 0.98), (k * 4.9, 1.5, 0.95, 1.6, 0.9), (k * 4.6, 4.4, 0.6, 1.35, 0.45)], slate, "body", 14, power=2.8)
            # Saw-toothed openings.
            for j in (-1, 1):
                x = k * 5.0 + j * 0.75
                plate([(-0.72, 0), (0.72, 0), (0.6, 0.62), (-0.6, 0.62)], 0.5, dark(), "body", (x, -3.45, 1.05), (1, -0.5 * j, 0), (0, 0.15, 1), 0)
            custom([(k * 3.4, 3.6, 1.12), (k * 6.0, 3.6, 1.1), (k * 6.0, 6.1, 0.62), (k * 4.8, 6.9, 0.55), (k * 3.6, 6.3, 0.72), (k * 4.7, 4.4, 0.0)], [(0, 1, 2, 3, 4), (0, 1, 5), (1, 2, 5), (2, 3, 5), (3, 4, 5), (4, 0, 5)], dark(), "body")
            badge((k * 13.0, 3.3, 0.74), 1.5, "body", (k * 0.06, 0.12, 1))
            for a, b in ((10.9, 15.7), (16.8, 22.3)):
                y = (lambda x: zig[10.4] - (x - 10.4) * 0.655 - 1.7) if a < 16 else (lambda x: zig[16.2] + (x - 16.2) * 0.65 - 1.7)
                seam([(k * a, y(a), 0.4 if a < 16 else 0.27), (k * b, y(b), 0.27 if a < 16 else 0.18)], "body", 0.09)
        for i, x in enumerate((-1.9, 1.9)):
            bomb((x, 0.2, -0.1), 5.6, 0.95, f"bomb{i}", painted("#5d6646"))
    moved(g.parts, scale=s)
    corners = [V(p) * s for p in ((0, -10.4, 0), (0, -3, -1.6), (0, 10.3, -0.1), (-26, 6.5, -0.1), (26, 6.5, -0.1), (-22.9, 10.9, 0), (22.9, 10.9, 0), (10.4, 10.4, 0), (-10.4, 10.4, 0))]
    shots = lambda t: {f"bomb{i}": dropped(t, 0.24 + 0.12 * i) for i in range(2)}
    save("units/stealth-bomber", rig, flying(rig, 3.0, corners, shots=shots, lunge=0.4, dive=5, heavy=2), texture=1024, limit=8000, info={"count": 1, "hit": 0.5, "lift": 7})


# ---- Atomic Bomb ----


# Fat Man: 3.26 m long and 1.53 m thick, a mustard yellow egg-shaped case with a square, open tail box that has eight fins
# inside. https://en.wikipedia.org/wiki/Fat_Man  It stands on a trolley, as it did when it was made ready on Tinian.
# https://www.atomicarchive.com/media/photographs/tinian/fat-man.html
def atomic_bomb():
    s = 1.02
    r, mid = 0.8, 1.42
    axles = {"front": -0.95, "back": 0.95}
    rig = bones(s, body=(None, (0, 0, 0.3)), bomb=("body", (0, 0, mid)), **{k: ("body", (0, y, 0.3)) for k, y in axles.items()})
    yellow = M.surface("mustard", "#c79a2e", 0.5, 0.15, scale=3, vary=0.22, bump=0.08, wear=0.5)
    seal = painted("#33261f", 0.8)
    metal = M.iron("#5a5d62")
    with group() as g:
        egg = [(-1.62, 0.16), (-1.56, 0.32), (-1.42, 0.5), (-1.15, 0.66), (-0.75, 0.77), (-0.3, r), (0.1, 0.79), (0.45, 0.72), (0.8, 0.6), (1.05, 0.48)]
        pod((0, 0, mid), [(y, w, w) for y, w in egg], yellow, "bomb", 28)
        pod((0, 0, mid), [(-1.65, 0.02, 0.02), (-1.64, 0.08, 0.08), (-1.6, 0.1, 0.1)], metal, "bomb", 16)
        # A band in the country's second colour, sealed joints with bolts, and the lifting eye.
        pod((0, 0, mid), [(-0.56, 0.775, 0.775), (-0.56, 0.798, 0.798), (-0.3, 0.812, 0.812), (-0.12, 0.809, 0.809), (-0.12, 0.78, 0.78)], M.trim_paint(), "bomb", 28)
        for y, w in ((-0.98, 0.727), (0.32, 0.755)):
            lathe([(w - 0.03, -0.05), (w + 0.035, -0.045), (w + 0.035, 0.045), (w - 0.03, 0.05)], seal, "bomb", 28, (0, y, mid), (0, 1, 0))
            for i in range(12):
                a = math.radians(30 * i + 15)
                box((0.07, 0.15, 0.07), (math.cos(a) * (w + 0.03), y, mid + math.sin(a) * (w + 0.03)), metal, "bomb", 0.012, (0, -30 * i - 15, 0))
        box((0.13, 0.32, 0.12), (0, -0.33, mid + r), metal, "bomb", 0.03)
        lathe([(0.07, -0.03), (0.13, -0.03), (0.13, 0.03), (0.07, 0.03), (0.07, -0.03)], metal, "bomb", 12, (0, -0.33, mid + r + 0.12), (1, 0, 0))
        # Four aerials that measured the height, bent forwards along the sides.
        for a in (45, 135, 225, 315):
            d = V((math.cos(math.radians(a)), 0, math.sin(math.radians(a))))
            c = V((0, 0, mid))
            tube([c + d * 0.72 + V((0, -0.62, 0)), c + d * 0.93 + V((0, -0.72, 0)), c + d * 0.93 + V((0, -1.05, 0))], 0.026, metal, "bomb", 6)
        # The square tail box, open at the back.
        w = 0.72
        for k in (-1, 1):
            box((0.05, 0.86, w * 2), (k * w, 1.5, mid), M.main_paint(), "bomb", 0.012)
            box((w * 2, 0.86, 0.05), (0, 1.5, mid + k * w), M.main_paint(), "bomb", 0.012)
        pod((0, 0, mid), [(1.0, 0.5, 0.5), (1.4, 0.34, 0.34), (1.85, 0.16, 0.16)], yellow, "bomb", 14)
        for a in range(0, 180, 45):
            box((w * (2 if a % 90 == 0 else 2.72), 0.8, 0.035), (0, 1.47, mid), M.trim_paint(), "bomb", 0, (0, a, 0))
        # The trolley.
        for k in (-1, 1):
            box((0.16, 2.7, 0.16), (k * 0.52, 0, 0.5), M.main_paint(), "body", 0.02)
            for y in axles.values():
                box((0.34, 0.8, 0.05), (k * 0.86, y, 0.68), M.main_paint(), "body", 0.02)
                box((0.34, 0.05, 0.16), (k * 0.86, y - 0.39, 0.61), M.main_paint(), "body", 0.01)
                box((0.34, 0.05, 0.16), (k * 0.86, y + 0.39, 0.61), M.main_paint(), "body", 0.01)
        for y in (-1.25, 0, 1.25):
            box((1.04, 0.14, 0.12), (0, y, 0.5), M.main_paint(), "body", 0.015)
        for y, w in ((-0.75, 0.79), (0.45, 0.74)):
            # A padded cradle that fits the case.
            for i in range(7):
                a = math.radians(-150 + 20 * i)
                box((0.31, 0.2, 0.1), (math.cos(a) * (w + 0.05), y, mid + math.sin(a) * (w + 0.05)), M.leather("#4c3b2a"), "body", 0.02, (0, 60 - 20 * i, 0))
            for k in (-1, 1):
                box((0.1, 0.16, 0.62), (k * 0.6, y, 0.76), metal, "body", 0.015)
        tube([(0, -1.3, 0.5), (0, -2.0, 0.4), (0, -2.35, 0.4)], [0.06, 0.05, 0.05], metal, "body", 8)
        lathe([(0.06, -0.025), (0.13, -0.025), (0.13, 0.025), (0.06, 0.025), (0.06, -0.025)], metal, "body", 12, (0, -2.45, 0.4))
        for k in (-1, 1):
            tube([(k * 0.5, -1.3, 0.5), (0, -1.95, 0.41)], 0.045, metal, "body", 6)
        for name, y in axles.items():
            tube([(-0.8, y, 0.3), (0.8, y, 0.3)], 0.05, metal, name, 8)
            for k in (-1, 1):
                wheel((k * 0.86, y, 0.3), 0.3, 0.22, name, metal)
    moved(g.parts, scale=s)

    ring = [(math.cos(math.radians(a)), math.sin(math.radians(a))) for a in range(0, 360, 15)]
    edge = [V((x * w, y, mid + z * w)) * s for x, z in ring for y, w in ((-0.98, 0.76), (-0.3, 0.82), (0.32, 0.79))]
    edge += [V((x * 0.745, y, mid + z * 0.745)) * s for x in (-1, 1) for z in (-1, 1) for y in (1.07, 1.93)]

    def idle(t):
        return pose(rig, {"bomb": ((0, 0, 0.012 * math.sin(2 * math.pi * t)), (0, 0.6 * math.sin(2 * math.pi * t), 0))})

    def walk(t):
        a = 2 * math.pi * t
        roll = {k: ((0, 0, 0), (360 * t, 0, 0)) for k in axles}
        return pose(rig, {"body": ((0, 0, 0.015 * math.sin(2 * a)), (0.5 * math.sin(a), 0, 0)), "bomb": ((0, 0, 0.01 * math.sin(2 * a + 1)), (0, 0.8 * math.sin(a), 0)), **roll})

    def attack(t):
        # Hoisted away to the aircraft that carries it. The trolley springs up when the weight comes off.
        u = max(0.0, (t - 0.12) / 0.55) if t < 0.97 else 0
        free = keys(t, (0, 0), (0.2, 1), (0.3, 0.3), (0.42, 0.6), (0.8, 0.6), (1, 0))
        return pose(rig, {"body": ((0, 0, 0.05 * free), (0, 0, 0)), "bomb": ((0, 0, 24 * u ** 2.4), (-6 * min(1, u * 3), 0, 0))})

    def die(t):
        tip = smooth(t, 0.08, 0.4)
        go = smooth(t, 0.22, 0.8)
        down = min(1.0, max(0.0, (t - 0.25) / 0.33)) ** 2
        side, fall = 1.75 * go, (mid - r) * s * down
        out = pose(rig, {
            "body": ((-0.15 * go, 0, 0.12 * tip), (0, 15 * tip - 9 * go, 0)),
            "bomb": ((side, -0.1 * go, -fall + 0.06), (4 * go, math.degrees(side / (r * s)), 14 * go)),
            "front": ((0.1 * go, 0, 0), (0, -12 * go, 8 * go)),
        })
        on_ground(out, "bomb", rig["bomb"][1], edge, (), smooth(t, 0.55, 0.7), 0)
        return out

    save("units/atomic-bomb", rig, {"idle": (2.4, idle), "walk": (1.0, walk), "attack": (1.2, attack), "die": (1.4, die)}, texture=1024, limit=8000, info={"count": 1, "hit": 0.45})


def wheel(at, radius, width, bone, hub, sides=16):
    """A wheel that turns round X."""
    r, w = radius, width / 2
    lathe([(r * 0.62, -w), (r * 0.9, -w), (r, -w * 0.6), (r, w * 0.6), (r * 0.9, w), (r * 0.62, w)], rubber(), bone, sides, at, (1, 0, 0))
    lathe([(0, -w * 0.9), (r * 0.25, -w * 0.9), (r * 0.62, -w * 0.55), (r * 0.62, w * 0.55), (r * 0.25, w * 0.9), (0, w * 0.9)], hub, bone, 8, at, (1, 0, 0))


# ---- Nuclear Missile ----


# LGM-30 Minuteman III, a long-range missile of three stages, each thinner than the one below.
# https://en.wikipedia.org/wiki/LGM-30_Minuteman  It rides on an eight-axle launcher in the manner of the MZKT-79221, so that it
# can be seen standing on the map. https://en.wikipedia.org/wiki/MZKT-79221
def nuclear_missile():
    s = 0.245
    rows = [-8.4, -6.1, -3.8, -1.5, 1.4, 3.7, 6.0, 8.3]
    high = 4.35  # The middle of the missile when it lies down.
    rig = bones(
        s, body=(None, (0, 0, 1.0)), arm=("body", (0, 9.3, 2.5)), missile=("body", (0, 9.0, high)), flame=("missile", (0, 9.0, high)),
        **{f"axle{i}": ("body", (0, y, 1.0)) for i, y in enumerate(rows)},
    )
    white = M.surface("missile white", "#d8d9d6", 0.5, 0.05, scale=2.5, vary=0.14, bump=0.05, wear=0.4)
    olive, metal = painted("#5c6346"), M.iron("#4b4d50")

    def across(outline, x0, x1, mat, bone="body", bevel=0.05):
        """A shape cut from (y, z) points, as wide as from x0 to x1."""
        n = len(outline)
        verts = [(x, y, z) for x in (x0, x1) for y, z in outline]
        custom(verts, [tuple(range(n)), tuple(range(n, 2 * n)), *((i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n))], mat, bone, False, bevel)

    with group() as g:
        # Chassis.
        box((1.7, 20.5, 0.8), (0, 0.2, 1.65), metal, "body", 0.05)
        box((3.0, 17.0, 0.22), (0, 1.4, 2.15), olive, "body", 0.04)
        for k in (-1, 1):
            x = k * 1.62
            # A cab on each side, with the nose of the missile between them.
            across([(-8.0, 1.2), (-11.0, 1.2), (-11.25, 2.1), (-10.75, 3.35), (-8.0, 3.35)], x - 0.72, x + 0.72, M.main_paint(), bevel=0.08)
            across([(-11.27, 2.2), (-10.83, 3.22), (-10.7, 3.22), (-11.1, 2.2)], x - 0.6, x + 0.6, glass(), bevel=0)
            across([(-10.5, 2.35), (-10.3, 3.15), (-9.1, 3.15), (-9.1, 2.35)], x + k * 0.7 - 0.04, x + k * 0.7 + 0.04, glass(), bevel=0)
            box((1.44, 0.18, 0.4), (x, -11.15, 1.35), metal, "body", 0.04)
            for dx in (-0.45, 0.45):
                ball((0.17, 0.08, 0.17), (x + dx, -11.22, 1.8), M.surface("lamp", "#f4ecc8", 0.3, pattern="plain", wear=0), "body", 1)
            box((0.12, 0.3, 0.55), (x + k * 0.9, -10.9, 2.9), dark(), "body", 0.03)
            # Mudguards the length of the truck, in the country's colours, with lockers between.
            box((1.0, 9.2, 0.16), (k * 1.86, -4.0 + 0.7, 2.2), M.main_paint(), "body", 0.04)
            box((1.0, 8.9, 0.16), (k * 1.86, 5.9, 2.2), M.main_paint(), "body", 0.04)
            box((1.02, 0.5, 0.17), (k * 1.86, 1.35, 2.21), M.trim_paint(), "body", 0.02)
            for y, l in ((-7.0, 1.3), (0.0, 1.9), (4.9, 1.5)):
                box((0.8, l, 0.75), (k * 1.86, y, 2.6), olive, "body", 0.06)
                for dy in (-0.25, 0.25):
                    box((0.05, l * 0.36, 0.5), (k * 2.27, y + dy * l, 2.6), metal, "body", 0)
            # Feet that steady it.
            for y in (-0.05, 9.7):
                tube([(k * 2.05, y, 2.0), (k * 2.05, y, 0.75)], 0.2, metal, "body", 8)
                lathe([(0, 0), (0.45, 0), (0.4, 0.14), (0, 0.16)], metal, "body", 10, (k * 2.05, y, 0.62))
            box((0.5, 0.1, 0.25), (k * 1.7, 10.4, 1.75), painted("#a3271f"), "body", 0.02)
            # The arm that lifts the missile.
            box((0.3, 16.5, 0.45), (k * 0.75, 1.3, 2.95), olive, "arm", 0.04)
            box((0.34, 0.9, 1.3), (k * 1.0, 9.2, 2.75), metal, "arm", 0.06)
        tube([(-1.5, 9.3, 2.5), (1.5, 9.3, 2.5)], 0.24, metal, "arm", 12)
        for i, y in enumerate(rows):
            tube([(-1.9, y, 1.0), (1.9, y, 1.0)], 0.18, metal, f"axle{i}", 5)
            for k in (-1, 1):
                wheel((k * 1.86, y, 1.03), 1.03, 0.86, f"axle{i}", olive, 12)
        for y, r in ((7.0, 1.3), (1.6, 1.3), (-4.2, 1.12)):
            # Clamps. The missile slides out through them.
            lathe([(r, -0.22), (r + 0.13, -0.22), (r + 0.13, 0.22), (r, 0.22), (r, -0.22)], metal, "arm", 20, (0, y, high), (0, 1, 0))
            box((1.5, 0.44, high - r - 2.9), (0, y, (high - r + 3.0) / 2), metal, "arm", 0.02)
        # The missile, from its engine to its nose.
        def stage(rings, mat):
            pod((0, 0, high), [(y, r, r) for y, r in rings], mat, "missile", 20)
        stage([(9.0, 1.12), (8.7, 1.22), (2.6, 1.22)], white)
        stage([(2.6, 1.23), (1.95, 1.23)], painted("#2c2e31"))
        stage([(1.95, 1.22), (0.6, 1.22), (0.1, 1.05)], white)
        stage([(0.1, 1.05), (-0.75, 1.05)], M.trim_paint())
        stage([(-0.75, 1.04), (-5.0, 1.04)], white)
        stage([(-5.0, 1.05), (-5.5, 1.05)], painted("#2c2e31"))
        stage([(-5.5, 1.04), (-7.4, 1.04)], M.main_paint())
        stage([(-7.4, 1.04), (-8.6, 0.93), (-9.7, 0.7), (-10.6, 0.4), (-11.1, 0.15), (-11.2, 0.02)], M.main_paint())
        stage([(-7.3, 1.06), (-7.55, 1.05)], M.trim_paint())
        box((0.3, 13.5, 0.14), (0, 1.7, high + 1.2), white, "missile", 0.03)
        for x, z in ((-0.5, -0.5), (0.5, -0.5), (-0.5, 0.5), (0.5, 0.5)):
            lathe([(0.2, -0.2), (0.24, 0.1), (0.4, 0.6), (0.32, 0.6), (0.15, 0.15), (0, 0.1)], metal, "missile", 10, (x, 9.0, high + z), (0, 1, 0))
        # Fire, kept inside the missile until launch.
        pod((0, 9.0, high), [(-8.2, 0.6, 0.6), (-7.6, 0.92, 0.92), (-5.6, 0.98, 0.98)], fire("#fff1b8"), "flame", 12)
        pod((0, 9.0, high), [(-5.6, 0.98, 0.98), (-3.4, 0.8, 0.8)], fire("#ffc04d"), "flame", 12)
        pod((0, 9.0, high), [(-3.4, 0.8, 0.8), (-1.6, 0.45, 0.45), (-0.4, 0.02, 0.02)], fire("#ff7a26"), "flame", 12)
    moved(g.parts, scale=s)
    burn = 8.3 * s

    ring = [(math.cos(math.radians(a)), math.sin(math.radians(a))) for a in range(0, 360, 15)]
    edge = [V((x * r, y, high + z * r)) * s for x, z in ring for y, r in ((9.0, 1.22), (0.6, 1.22), (-7.4, 1.05))]

    def idle(t):
        a = 2 * math.pi * t
        return pose(rig, {"body": ((0, 0, 0.006 * math.sin(3 * a)), (0.12 * math.sin(a), 0.25 * math.sin(2 * a), 0))})

    def walk(t):
        a = 2 * math.pi * t
        bump = {f"axle{i}": ((0, 0, 0.012 * math.sin(2 * a + i * 0.9)), (360 * t, 0, 0)) for i in range(len(rows))}
        return pose(rig, {"body": ((0, 0, 0.014 * math.sin(2 * a)), (0.5 * math.sin(a), 0.7 * math.sin(a + 1), 0)), **bump})

    def attack(t):
        up = -90 * keys(t, (0, 0), (0.28, 1), (0.7, 1), (0.94, 0))
        # It rises with the arm, but once it flies it no longer follows the arm down.
        aim = up if t < 0.36 else -90 if t < 0.96 else 0
        hinge, foot = V(rig["arm"][1]), V(rig["missile"][1])
        x, y, z = euler((aim, 0, 0)) @ (foot - hinge) + hinge - foot
        lit = 0.34 <= t < 0.96
        u = (t - 0.36) / 0.4 if 0.36 < t < 0.96 else 0
        shake = 0.015 * math.sin(t * 190) if 0.32 < t < 0.6 else 0
        return pose(rig, {
            "body": ((shake, 0, -0.05 * keys(t, (0.3, 0), (0.42, 1), (0.6, 0))), (0, 0, 0)),
            "arm": ((0, 0, 0), (up, 0, 0)),
            "missile": ((x, y, z + 34 * u * u), (aim, 0, 0)),
            "flame": ((0, burn * (0.94 + 0.06 * math.sin(t * 150)) if lit else 0, 0), (0, 0, 0)),
        })

    def die(t):
        jolt = 0.18 * math.sin(math.pi * smooth(t, 0, 0.35))
        lean = 13 * smooth(t, 0.1, 0.5)
        go = smooth(t, 0.22, 0.85)
        down = min(1.0, max(0.0, (t - 0.28) / 0.35)) ** 2
        side = 1.45 * go
        loose = {f"axle{i}": ((k * go, 0, 0), (0, turn * go, 0)) for i, k, turn in ((0, -0.12, 10), (5, 0.1, -9))}
        out = pose(rig, {
            "body": ((-0.1 * go, 0, jolt - 0.02 * go), (0, lean - 4 * go, -4 * go)),
            "missile": ((side, -0.2 * go, -(high - 1.3) * s * down + 0.06), (3 * go, 150 * go, 10 * go)),
            **loose,
        })
        on_ground(out, "missile", rig["missile"][1], edge, ("flame",), smooth(t, 0.6, 0.75), 0)
        return out

    save("units/nuclear-missile", rig, {"idle": (2.0, idle), "walk": (1.0, walk), "attack": (1.3, attack), "die": (1.4, die)}, texture=1024, limit=8000, info={"count": 1, "hit": 0.42})


# ---- Pictures ----


def show(key):
    """Pictures of a few moments, with aircraft up in the air where the game draws them."""
    import bpy
    import kit

    mesh = next(o for o in bpy.data.objects if o.type == "MESH")
    high = -FLOOR if mesh.parent.get("lift") else 0
    mesh.parent.location.z = high
    small = mesh.parent.get("count", 1) > 1
    for clip, share, name in (("idle", 0, "idle"), ("walk", 0.25, "walk"), ("attack", 0.3, "attack-early"), ("attack", 0.46, "attack"), ("die", 0.5, "die-half"), ("die", 1, "die")):
        frame = round(bpy.data.actions[clip].frame_range[1] * share)
        # Fallen aircraft lie on the ground, so the camera has to look lower.
        kit.picture(f"{key}-{name}", 560, (0, 0, high * 0.55 if high else 1.0), (2.1 if small else 3.3) + (0.6 if high else 0), clip=clip, frame=frame)


ALL = {
    "units/fighter": fighter,
    "units/jet-fighter": jet_fighter,
    "units/drone-fighter": drone_fighter,
    "units/bomber": bomber,
    "units/stealth-bomber": stealth_bomber,
    "units/atomic-bomb": atomic_bomb,
    "units/nuclear-missile": nuclear_missile,
}
