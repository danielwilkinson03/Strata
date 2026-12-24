"""What the early units share: helmets, shields and weapons, and casts of several moving things in one model.

Weapons are made at a palm, pointing straight up, with their front or top facing -Y.
"""
import math

import kit
import materials as M
import people as P
from kit import V, ball, box, custom, euler, group, lathe, loft, moved, plate, tube
from mathutils import Matrix

R, L = P.PALM_R, P.PALM_L
UP = V((0, 0, 1))
UNSEEN = Matrix.Translation((0, 0, -20))  # Below the ground, for things that come and go, such as an arrow.


# ---- Surfaces ----


def mail():
    return M.surface("mail", "#8b9199", 0.45, 0.85, pattern="hammered", scale=26, vary=0.2, bump=0.7, wear=0.5)


def quilt(colour="#b7a27c"):
    return M.surface(f"quilt {colour}", colour, 0.92, pattern="hammered", scale=9, vary=0.25, bump=0.5, wear=0.4)


def dark():
    return M.surface("dark", "#15110f", 0.9, pattern="plain", vary=0, wear=0)


def straw():
    return M.surface("straw", "#d2b060", 0.9, pattern="thatch", scale=9, vary=0.25, bump=0.6, wear=0.4)


def flame():
    return M.surface("flame", "#ffd257", 0.9, pattern="plain", vary=0.1, wear=0)


# ---- Heads ----


def bowl(mat, low=1.77, wide=0.156, deep=0.172, top=1.95, bones="head", sides=14):
    """A plain helmet over the top of the head."""
    h = top - low
    return loft(
        [
            ((0, 0.004, low), wide, deep),
            ((0, 0.004, low + h * 0.4), wide * 0.97, deep * 0.97),
            ((0, 0.004, low + h * 0.72), wide * 0.76, deep * 0.77),
            ((0, 0.004, low + h * 0.93), wide * 0.38, deep * 0.4),
            ((0, 0.004, top), 0.012, 0.012),
        ],
        mat, bones, sides,
    )


def brim(mat, z, inner, outer, drop=0.0, thick=0.014, bones="head", sides=18):
    return lathe(
        [(inner, 0), (outer, -drop), (outer, -drop - thick), (inner, -thick), (inner, 0)], mat, bones, sides, (0, 0.004, z)
    )


def collar(mat, wide=0.2, low=1.45, high=1.56):
    """Closes the neck of a shirt or cloak."""
    h = high - low
    return loft(
        [((0, 0, low), wide, wide * 0.83), ((0, 0, low + h * 0.45), wide * 0.77, wide * 0.68), ((0, 0, low + h * 0.85), 0.098, 0.1), ((0, 0, high), 0.066, 0.07)],
        mat, ["chest"], 14, caps=False,
    )


def lined(o, thick=0.015):
    """Gives an open shape an inside. The game draws only the front of a surface."""
    o.modifiers.new("thick", "SOLIDIFY").thickness = thick
    return o


def tunic(*args, **options):
    """people.py's tunic, with a skirt that can be seen into when its wearer falls."""
    with group() as g:
        P.tunic(*args, **options)
    lined(g.parts[1])


def cuffs(mat):
    """Turned-down boot tops."""
    for s, x in (("R", -0.14), ("L", 0.14)):
        loft([((x, 0.012, 0.29), 0.08, 0.086), ((x, 0.012, 0.38), 0.088, 0.094), ((x, 0.012, 0.395), 0.06, 0.066)], mat, f"shin.{s}", 9)


def cheeks(mat, low=1.6, bones="head"):
    """Side pieces that leave the face open."""
    for k in (-1, 1):
        plate([(-0.075, 1.8), (0.09, 1.8), (0.07, 1.7), (0.02, low), (-0.06, low + 0.05)], 0.02, mat, bones, (k * 0.14, -0.035, 0), (0, -1, 0), (0, 0, 1), 0.006)


def crest(mat, base=1.93, high=0.13, thick=0.06, back=0.24, front=0.17, low=1.74):
    """A standing crest along the top of a helmet, from the brow to the neck."""
    n = 9
    inner, outer = [], []
    for i in range(n):
        a = math.pi * (0.1 + 0.98 * i / (n - 1))
        c, s = math.cos(a), max(-0.12, math.sin(a))
        reach = front if c > 0 else back * 0.76
        inner.append((c * reach * 0.86, low + s * (base - low) * 0.9))
        outer.append((c * (reach + high * 0.75), low + s * (base - low + high)))
    # Quads, because the outline bends inwards.
    for i in range(n - 1):
        quad = [inner[i], outer[i], outer[i + 1], inner[i + 1]]
        plate(quad, thick, mat, "head", (0, 0, 0), (0, -1, 0), (0, 0, 1), 0)


def plume(points, mat, bones="head", thick=0.05):
    n = len(points)
    tube(points, [thick * (0.55 + 0.75 * math.sin(math.pi * (0.15 + 0.8 * i / (n - 1)))) for i in range(n)], mat, bones, 7)


# ---- Shields ----


def bent(rows, mat, at, bones, curve=0.5, thick=0.03, forward=0.0, steps=6):
    """A sheet bent round the arm. rows are (height, left edge, right edge) and may add how far forward. curve is how far the sides fall back."""
    verts, faces = [], []
    for z, a, b, *out in rows:
        for i in range(steps + 1):
            x = a + (b - a) * i / steps
            verts.append(V(at) + V((x, curve * x * x * 2 - forward - sum(out), z)))
    n = steps + 1
    for j in range(len(rows) - 1):
        for i in range(steps):
            k = j * n + i
            faces.append((k, k + 1, k + n + 1, k + n))
    o = custom(verts, faces, mat, bones, True)
    s = o.modifiers.new("thick", "SOLIDIFY")
    s.thickness, s.offset = thick, 0
    return o


def star(radius, points, inner=0.42):
    return [
        (math.sin(math.pi * i / points) * radius * (inner if i % 2 else 1), math.cos(math.pi * i / points) * radius * (inner if i % 2 else 1))
        for i in range(points * 2)
    ]


# ---- Weapons ----


def spear(low=-0.85, high=1.35, blade=0.3, mat=None, at=R, bones="tool.R", thick=0.02, butt=True):
    mat = mat or M.iron("#9aa0a6")
    tube([at + UP * low, at, at + UP * high], [thick, thick * 1.1, thick * 0.9], M.wood("#8a6238"), bones, 7)
    z = high - 0.05
    lathe([(0.03, 0), (0.026, 0.1), (0.014, 0.12)], mat, bones, 8, at + UP * z)
    w = blade * 0.2
    plate([(0, 0), (w, blade * 0.28), (w * 0.7, blade * 0.62), (0, blade), (-w * 0.7, blade * 0.62), (-w, blade * 0.28)], 0.022, mat, bones, at + UP * (z + 0.08), bevel=0.007)
    if butt:
        lathe([(0.028, 0.12), (0.026, 0.02), (0.004, -0.06)], mat, bones, 7, at + UP * low)


def sword(length=0.62, wide=0.042, at=R, bones="tool.R", guard=0.09, mat=None, hilt=None):
    mat, hilt = mat or M.steel("#c3cad1"), hilt or M.bronze()
    plate([(-wide, 0.08), (wide, 0.08), (wide * 0.92, length * 0.75), (0, length + 0.08), (-wide * 0.92, length * 0.75)], 0.022, mat, bones, at, (0, 1, 0), (0, 0, 1), 0.008)
    box((0.045, guard * 2, 0.035), at + UP * 0.075, hilt, bones, 0.01)
    tube([at - UP * 0.09, at + UP * 0.06], 0.022, M.leather("#3f2616"), bones, 7)
    ball(0.036, at - UP * 0.11, hilt, bones, 1)


def quiver(bones="chest", at=(-0.1, 0.17, 1.28), lean=(12, -24, 0), feathers=None):
    with group() as g:
        tube([(0, 0, -0.27), (0, 0, 0.22)], [0.055, 0.07], M.leather("#7a4a28"), bones, 9)
        lathe([(0.076, 0), (0.076, 0.04), (0.06, 0.04)], M.bronze(), bones, 9, (0, 0, 0.19))
        for x, y in ((0.025, 0.02), (-0.03, 0.01), (0.0, -0.03)):
            tube([(x, y, 0.18), (x * 1.4, y * 1.4, 0.34)], 0.009, M.wood("#b08a55"), bones, 4)
            box((0.036, 0.036, 0.09), (x * 1.5, y * 1.5, 0.36), feathers or M.trim_cloth(), bones, 0)
    m = Matrix.Translation(V(at)) @ euler(lean).to_matrix().to_4x4()
    for o in g.parts:
        o.data.transform(m)


# ---- Casts: several people, animals and machine parts in one model ----


class Cast:
    """People, animals and machines that move together in one model of at most 32 bones.

    Each thing is made some way apart from the others and stands in its right place only once it is posed.
    So nothing painted on in the bake, such as the shade in corners, comes from something that later moves.
    """

    _kept = []  # people.py remembers skeletons by identity, so they must outlive the model.

    def __init__(self, rig=None):
        self.rig = dict(rig or {})
        Cast._kept.append(self.rig)

    def add(self, name, parent, head, tail=None):
        self.rig[name] = (parent, tuple(head), tuple(tail or V(head) + V((0, 0, 0.3))))

    def person(self, tag, at, make, drop=()):
        """Adds a person made by `make`. drop joins those bones to the ones they hang from, to save bones.

        "root" may be dropped too, as nothing is fixed to it.
        """
        at = V(at)

        def keep(n):
            while n in drop:
                n = P.RIG[n][0]
            return tag + n

        with group() as g:
            make()
        for o in g.parts:
            o["bones"] = ",".join(dict.fromkeys(keep(n) for n in o["bones"].split(",")))
        moved(g.parts, at)
        for n, (parent, head, tail) in P.RIG.items():
            if n not in drop:
                above = keep(parent) if parent and not (parent == "root" and "root" in drop) else None
                self.rig[tag + n] = (above, tuple(V(head) + at), tuple(V(tail) + at))

    def rest(self, name):
        return P._rest(name, self.rig)

    def frame(self):
        return Frame(self)


class Frame:
    """One moment of a cast. `moved` holds how each part has moved from where it was made.

    under: a movement of the whole cast, such as falling over. People need it given again in `where`.
    """

    def __init__(self, cast, under=None):
        self.cast = cast
        self.moved = {None: under or Matrix()}
        self.out = {}

    def set(self, name, turn=(0, 0, 0), shift=(0, 0, 0), under=None):
        """Turns a part round the head of its bone, on top of what the part it hangs from does."""
        parent, head, _ = self.cast.rig[name]
        above = under if under is not None else self.moved[parent]
        q = turn if hasattr(turn, "to_matrix") else euler(turn)
        m = above @ Matrix.Translation(V(head) + V(shift)) @ q.to_matrix().to_4x4() @ Matrix.Translation(-V(head))
        return self.put(name, m)

    def put(self, name, m):
        self.moved[name] = m
        self.out[name] = m @ self.cast.rest(name)
        return m

    def person(self, tag, solved, where=Matrix()):
        """Places a person. solved comes from people.py, which works round the person's own feet."""
        for n, m in solved.items():
            if tag + n in self.cast.rig:
                self.out[tag + n] = where @ m


def sit(parts, angle=82):
    """Bends the legs of a standing person who will only ever be seen sitting, which saves four bones."""
    hip, knee = 0.95, 0.52
    back = euler((angle, 0, 0))
    for o in parts:
        if "thigh" not in o["bones"] and "shin" not in o["bones"]:
            continue
        for v in o.data.vertices:
            p = v.co.copy()
            if p.z < knee:
                p = V((0, 0, knee)) + back @ (p - V((0, 0, knee)))
            if p.z < hip:
                share = min(1.0, (hip - p.z) / 0.12) if v.co.z >= knee else 1.0
                p = V((0, 0, hip)) + euler((-angle * share, 0, 0)) @ (p - V((0, 0, hip)))
            v.co = p


def smooth(t, *keys):
    """A number that eases through (time, value) points."""
    for (t0, a), (t1, b) in zip(keys, keys[1:]):
        if t <= t1:
            u = max(0.0, min(1.0, (t - t0) / max(1e-6, t1 - t0)))
            return a + (b - a) * u * u * (3 - 2 * u)
    return keys[-1][1]


def strike(keys, base, rig=P.RIG):
    """people.py's keyed, but the last pose is always exactly the first, whatever the poses between them moved."""
    names = {n for _, pose in keys for n in pose}
    return P.keyed([*keys[:-1], (1, {n: base.get(n, P.REST[n]) for n in names})], base, rig)


def held(pose, reach):
    """Puts the left hand on what the right hand holds, that far along it."""
    d = V(pose["tool_R"]).normalized()
    return {**pose, "tool_R": tuple(d), "hand_L": tuple(V(pose["hand_R"]) + d * reach)}


def shown(centre, reach, clips=None):
    """A `show` for build.py that points the camera at where the posed model stands, not where it was made."""
    import bpy

    def show(key):
        for clip in [a.name for a in bpy.data.actions]:
            share = {"attack": 0.42, "die": 1.0, "walk": 0.25, **(clips or {})}.get(clip, 0)
            length = int(bpy.data.actions[clip].frame_range[1])
            kit.picture(f"{key}-{clip}", clip=clip, frame=round(length * share), centre=centre, reach=reach)

    return show
