"""Human bodies: a skeleton, clothes and movement. Poses are set by where hands and feet go."""
import math

import materials as M
from kit import V, ball, box, euler, lathe, loft, plate, tube
from mathutils import Matrix, Quaternion

RIG = {
    "root": (None, (0, 0, 0), (0, 0, 0.2)),
    "hips": ("root", (0, 0, 0.95), (0, 0, 1.12)),
    "chest": ("hips", (0, 0, 1.12), (0, 0, 1.5)),
    "head": ("chest", (0, 0, 1.52), (0, 0, 1.9)),
    "thigh.R": ("hips", (-0.11, 0, 0.95), (-0.13, -0.015, 0.52)),
    "shin.R": ("thigh.R", (-0.13, -0.015, 0.52), (-0.14, 0.01, 0.09)),
    "thigh.L": ("hips", (0.11, 0, 0.95), (0.13, -0.015, 0.52)),
    "shin.L": ("thigh.L", (0.13, -0.015, 0.52), (0.14, 0.01, 0.09)),
    "upper.R": ("chest", (-0.22, 0, 1.44), (-0.37, 0.02, 1.19)),
    "fore.R": ("upper.R", (-0.37, 0.02, 1.19), (-0.5, -0.04, 0.96)),
    "upper.L": ("chest", (0.22, 0, 1.44), (0.37, 0.02, 1.19)),
    "fore.L": ("upper.L", (0.37, 0.02, 1.19), (0.5, -0.04, 0.96)),
    # What the hands hold. Made pointing straight up from the palm, whatever the arm does.
    "tool.R": ("fore.R", (-0.5, -0.04, 0.96), (-0.5, -0.04, 1.2)),
    "tool.L": ("fore.L", (0.5, -0.04, 0.96), (0.5, -0.04, 1.2)),
}
PALM_R = V(RIG["tool.R"][1])
PALM_L = V(RIG["tool.L"][1])


def _side(s):
    return -1 if s == "R" else 1


def body(skin=0, legs=None, boots=None, sleeves=None, bare_arms=False, girth=1.0, hair="#2c1d14", beard=False, face=True):
    """Head, arms, legs and boots. Add clothes over it with tunic(), armour and hats."""
    flesh = M.skin(skin)
    legs = legs or M.linen("#6b5a45")
    boots = boots or M.leather("#4a3020")
    sleeves = sleeves or flesh
    # Head, a little large so faces and hats read from far away.
    loft(
        [
            ((0, 0.01, 1.5), 0.066, 0.07),
            ((0, 0.0, 1.57), 0.07, 0.08),
            ((0, -0.035, 1.6), 0.088, 0.105),
            ((0, -0.03, 1.665), 0.112, 0.13),
            ((0, -0.015, 1.74), 0.124, 0.145),
            ((0, 0.0, 1.82), 0.115, 0.135),
            ((0, 0.005, 1.875), 0.07, 0.085),
            ((0, 0.005, 1.89), 0.01, 0.01),
        ],
        flesh,
        "head",
        12,
    )
    if face:
        loft([((0, -0.158, 1.755), 0.012, 0.01), ((0, -0.18, 1.715), 0.02, 0.018), ((0, -0.155, 1.69), 0.018, 0.012)], flesh, "head", 5)
        dark = M.surface("eyes", "#1a120e", 0.4, pattern="plain", vary=0, wear=0)
        for x in (-0.047, 0.047):
            ball((0.018, 0.01, 0.014), (x, -0.153, 1.752), dark, "head", 1)
            box((0.05, 0.015, 0.012), (x, -0.155, 1.783), M.hair(hair), "head", 0.003)
    if hair and not beard == "hood":
        loft(
            [
                ((0, 0.055, 1.63), 0.1, 0.09),
                ((0, 0.035, 1.74), 0.137, 0.135),
                ((0, 0.014, 1.835), 0.134, 0.148),
                ((0, 0.008, 1.9), 0.085, 0.1),
                ((0, 0.008, 1.92), 0.02, 0.02),
            ],
            M.hair(hair),
            "head",
            12,
        )
    if beard is True:
        loft([((0, -0.045, 1.7), 0.119, 0.118), ((0, -0.055, 1.64), 0.112, 0.12), ((0, -0.085, 1.585), 0.08, 0.095), ((0, -0.105, 1.53), 0.03, 0.04)], M.hair(hair), "head", 11)
    for s in "RL":
        k = _side(s)
        sh, el, wr = V(RIG[f"upper.{s}"][1]), V(RIG[f"fore.{s}"][1]), V(RIG[f"fore.{s}"][2])
        arm = flesh if bare_arms else sleeves
        d = (el - sh).normalized()
        e = (wr - el).normalized()
        tube(
            [sh - d * 0.03, sh + d * 0.06, sh + d * 0.16, el - d * 0.03, el + e * 0.03, el + e * 0.1, wr - e * 0.03],
            [0.06 * girth, 0.078 * girth, 0.07 * girth, 0.055 * girth, 0.054 * girth, 0.057 * girth, 0.04 * girth],
            arm,
            [f"upper.{s}", f"fore.{s}"],
            9,
        )
        # A closed fist round whatever it holds.
        ball((0.05, 0.056, 0.06), wr + e * 0.015, flesh, f"fore.{s}", 1)
        box((0.03, 0.03, 0.06), wr + V((-k * 0.03, -0.04, 0.01)), flesh, f"fore.{s}", 0.01)
        hip, kn, an = V(RIG[f"thigh.{s}"][1]), V(RIG[f"shin.{s}"][1]), V(RIG[f"shin.{s}"][2])
        tube(
            [hip + V((0, 0, 0.05)), hip.lerp(kn, 0.3), kn + V((0, 0, 0.05)), kn, kn.lerp(an, 0.3) + V((0, 0.02, 0)), an + V((0, 0, 0.05))],
            [0.105 * girth, 0.098 * girth, 0.072 * girth, 0.066 * girth, 0.07 * girth, 0.05 * girth],
            legs,
            [f"thigh.{s}", f"shin.{s}"],
            9,
        )
        x = an.x
        loft([((x, 0.012, 0.34), 0.07, 0.076), ((x, 0.012, 0.2), 0.062, 0.068), ((x, 0.005, 0.1), 0.058, 0.07)], boots, f"shin.{s}", 9)
        loft(
            [
                ((x, 0.085, 0.05), 0.045, 0.045, (0, -1, 0.0)),
                ((x, 0.02, 0.06), 0.062, 0.06, (0, -1, 0.0)),
                ((x + k * 0.008, -0.09, 0.045), 0.062, 0.045, (0, -1, 0.0)),
                ((x + k * 0.01, -0.17, 0.032), 0.04, 0.03, (0, -1, 0.0)),
            ],
            boots,
            f"shin.{s}",
            9,
        )


def tunic(mat, length=0.62, flare=1.25, belt=None, girth=1.0, collar=None):
    """A shirt or robe. length is how high above the ground the hem hangs."""
    g = girth
    loft(
        [
            ((0, 0.0, 1.53), 0.075 * g, 0.075 * g),
            ((0, 0.0, 1.5), 0.17 * g, 0.115 * g),
            ((0, 0.0, 1.44), 0.225 * g, 0.135 * g),
            ((0, -0.01, 1.32), 0.205 * g, 0.15 * g),
            ((0, 0.0, 1.18), 0.17 * g, 0.125 * g),
            ((0, 0.0, 1.1), 0.165 * g, 0.122 * g),
            ((0, 0.0, 0.97), 0.195 * g, 0.15 * g),
        ],
        mat,
        ["chest", "hips"],
        16,
        power=2.4,
    )
    rings = 4
    loft(
        [((0, 0, 1.08 + (length - 1.08) * i / rings), (0.17 + 0.12 * (flare - 1 + 0.35) * i / rings * 1.6) * g, (0.128 + 0.12 * (flare - 1 + 0.35) * i / rings * 1.6) * g) for i in range(rings + 1)],
        mat,
        ["hips", "thigh.R", "thigh.L"],
        18,
        caps=False,
    )
    if belt:
        loft([((0, 0, 1.055), 0.181 * g, 0.139 * g), ((0, 0, 1.115), 0.179 * g, 0.137 * g)], belt, ["hips"], 16, power=2.4)
        box((0.06, 0.02, 0.06), (0, -0.14 * g, 1.085), M.bronze(), "hips", 0.006)
    if collar:
        loft([((0, 0, 1.49), 0.13, 0.105), ((0, 0, 1.545), 0.09, 0.088)], collar, "chest", 14, caps=False)


def cuirass(mat, straps=True, girth=1.07):
    """Armour over the chest and back."""
    g = girth
    loft(
        [
            ((0, 0, 1.5), 0.13 * g, 0.105 * g),
            ((0, 0, 1.45), 0.2 * g, 0.135 * g),
            ((0, -0.015, 1.34), 0.21 * g, 0.16 * g),
            ((0, 0, 1.2), 0.18 * g, 0.135 * g),
            ((0, 0, 1.08), 0.178 * g, 0.135 * g),
        ],
        mat,
        ["chest"],
        16,
        power=2.5,
    )


def shoulders(mat, size=1.0):
    for s in "RL":
        k = _side(s)
        ball((0.095 * size, 0.105 * size, 0.075 * size), (k * 0.235, 0, 1.45), mat, f"upper.{s}", 2, (0, k * 28, 0))


def bracers(mat):
    for s in "RL":
        a, b = V(RIG[f"fore.{s}"][1]), V(RIG[f"fore.{s}"][2])
        tube([a.lerp(b, 0.3), a.lerp(b, 0.85)], [0.066, 0.052], mat, f"fore.{s}", 9)


def greaves(mat):
    for s in "RL":
        a, b = V(RIG[f"shin.{s}"][1]), V(RIG[f"shin.{s}"][2])
        tube([a + V((0, -0.01, 0.03)), a.lerp(b, 0.4) + V((0, 0.005, 0)), a.lerp(b, 0.92)], [0.078, 0.08, 0.06], mat, f"shin.{s}", 9)


def cloak(mat, length=0.45):
    n = 9
    rows = 6
    verts, faces = [], []
    for j in range(rows):
        t = j / (rows - 1)
        z = 1.49 + (length - 1.49) * t
        w = 0.17 + 0.17 * t
        for i in range(n):
            u = i / (n - 1) * 2 - 1
            fold = 0.018 * math.cos(u * 14) * t
            verts.append((u * w, 0.12 + 0.12 * t - 0.11 * u * u * (1 - 0.3 * t) + fold, z))
    for j in range(rows - 1):
        for i in range(n - 1):
            a = j * n + i
            faces.append((a, a + 1, a + n + 1, a + n))
    from kit import custom

    o = custom(verts, faces, mat, ["chest", "hips"], True)
    s = o.modifiers.new("thick", "SOLIDIFY")
    s.thickness = 0.02
    return o


# ---- Poses ----


def _aim(rest_dir, new_dir):
    return rest_dir.rotation_difference(new_dir)


def _bend(root, target, a, b, pole):
    """Where the elbow or knee goes for a hand or foot to reach the target."""
    d = target - root
    length = max(1e-4, min(d.length, (a + b) * 0.999))
    d = d.normalized()
    x = (a * a - b * b + length * length) / (2 * length)
    h = math.sqrt(max(0.0, a * a - x * x))
    side = pole - d * pole.dot(d)
    side = side.normalized() if side.length > 1e-5 else V((0, 1, 0))
    return root + d * x + side * h, root + d * length


REST = {
    "hips": V((0, 0, 0)),
    "hips_turn": V((0, 0, 0)),
    "chest": V((0, 0, 0)),
    "head": V((0, 0, 0)),
    # Hands are placed from the middle of the shoulders. x is to the figure's left, -y is forward.
    "hand_R": V((-0.3, -0.12, -0.44)),
    "hand_L": V((0.3, -0.12, -0.44)),
    "elbow_R": V((-0.5, 0.8, -0.4)),
    "elbow_L": V((0.5, 0.8, -0.4)),
    "foot_R": V((-0.13, 0.02, 0)),
    "foot_L": V((0.13, 0.02, 0)),
    "toe_R": V((0, 0, 0)),
    "toe_L": V((0, 0, 0)),
    # Which way held things point, and where their front faces.
    "tool_R": V((0, 0, 1)),
    "tool_L": V((0, 0, 1)),
    "face_R": V((0, -1, 0)),
    "face_L": V((0, -1, 0)),
    # The whole figure, for falling down.
    "root": V((0, 0, 0)),
    "root_turn": V((0, 0, 0)),
}


def solve(pose, rig=RIG):
    """Turns a pose into a matrix for each bone. Angles are degrees round x (nod), y (lean) and z (turn)."""
    p = {**REST, **{k: V(v) for k, v in pose.items()}}
    out = {}
    root = Matrix.Translation(p["root"]) @ euler(p["root_turn"]).to_matrix().to_4x4()

    def put(name, at, q):
        rest = _rest(name, rig)
        head = V(rig[name][1])
        turn = Matrix.Translation(at) @ q.to_matrix().to_4x4() @ Matrix.Translation(-head)
        out[name] = root @ turn @ rest
        return turn

    put("root", V(rig["root"][1]), Quaternion())
    hip = V(rig["hips"][1]) + p["hips"]
    hq = euler(p["hips_turn"])
    body_ = put("hips", hip, hq)
    cq = hq @ euler(p["chest"])
    torso = put("chest", body_ @ V(rig["chest"][1]), cq)
    put("head", torso @ V(rig["head"][1]), cq @ euler(p["head"]))
    middle = V((0, 0, 1.44))
    for s in "RL":
        sh = torso @ V(rig[f"upper.{s}"][1])
        a = V(rig[f"upper.{s}"][2]) - V(rig[f"upper.{s}"][1])
        b = V(rig[f"fore.{s}"][2]) - V(rig[f"fore.{s}"][1])
        target = torso @ (middle + p[f"hand_{s}"])
        elbow, wrist = _bend(sh, target, a.length, b.length, cq @ p[f"elbow_{s}"])
        put(f"upper.{s}", sh, _aim(a, elbow - sh))
        put(f"fore.{s}", elbow, _aim(b, wrist - elbow))
        up = (cq @ p[f"tool_{s}"]).normalized()
        face = cq @ p[f"face_{s}"]
        face = (face - up * face.dot(up)).normalized()
        side = up.cross(face)
        # Rest: up is +z and the front is -y.
        q = Matrix((side, -face, up)).transposed().to_quaternion()
        put(f"tool.{s}", wrist, q)
        hp = body_ @ V(rig[f"thigh.{s}"][1])
        a = V(rig[f"thigh.{s}"][2]) - V(rig[f"thigh.{s}"][1])
        b = V(rig[f"shin.{s}"][2]) - V(rig[f"shin.{s}"][1])
        foot = p[f"foot_{s}"] + V((0, 0, 0.09))
        knee, ankle = _bend(hp, foot, a.length, b.length, hq @ V((0.12 * _side(s), -1, 0)))
        put(f"thigh.{s}", hp, _aim(a, knee - hp))
        put(f"shin.{s}", knee, _aim(b, ankle - knee) @ euler(p[f"toe_{s}"]))
    return out


_rests = {}


def _rest(name, rig):
    """The resting matrix Blender gives a bone with no roll."""
    key = (id(rig), name)
    if key not in _rests:
        import bpy

        arm = bpy.data.armatures.new("measure")
        o = bpy.data.objects.new("measure", arm)
        bpy.context.scene.collection.objects.link(o)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode="EDIT")
        for n, (_, head, tail) in rig.items():
            b = arm.edit_bones.new(n)
            b.head, b.tail, b.roll = V(head), V(tail), 0
        bpy.ops.object.mode_set(mode="OBJECT")
        for b in arm.bones:
            _rests[(id(rig), b.name)] = Matrix.Translation(b.head_local) @ b.matrix_local.to_3x3().to_4x4()
        bpy.data.objects.remove(o)
    return _rests[key]


def keyed(keys, base=None, rig=RIG):
    """A movement through poses: [(time from 0 to 1, pose), ...]. Anything left out carries over."""
    full = []
    carry = dict(base or {})
    for t, pose in keys:
        carry = {**carry, **pose}
        full.append((t, dict(carry)))
    names = {k for _, p in full for k in p}

    def at(t):
        i = max(0, min(len(full) - 2, sum(1 for k, _ in full if k <= t) - 1))
        (t0, a), (t1, b) = full[i], full[i + 1]
        u = max(0.0, min(1.0, (t - t0) / max(1e-6, t1 - t0)))
        u = u * u * (3 - 2 * u)
        return solve({n: V(a.get(n, REST[n])).lerp(V(b.get(n, REST[n])), u) for n in names}, rig)

    return at


def wave(base, amounts, rig=RIG):
    """A gentle endless sway: {part: (dx, dy, dz)} added and taken away once each cycle."""

    def at(t):
        s = math.sin(2 * math.pi * t)
        p = dict(base)
        for k, v in amounts.items():
            p[k] = V(p.get(k, REST[k])) + V(v) * s
        return solve(p, rig)

    return at


def march(base, stride=0.34, lift=0.12, swing=0.1, lean=6, rig=RIG):
    """Walking on the spot. The game moves the figure forward."""

    def at(t):
        p = {k: V(v) for k, v in base.items()}
        for s, off in (("R", 0.0), ("L", 0.5)):
            u = (t + off) % 1
            if u < 0.5:
                y, z, toe = -stride + 4 * stride * u, 0.0, 0.0
            else:
                w = (u - 0.5) * 2
                y, z, toe = stride - 2 * stride * w, math.sin(math.pi * w) * lift, 28 * math.sin(math.pi * w)
            x = 0.1 * _side(s)
            p[f"foot_{s}"] = V((x, y * 1.0, z))
            p[f"toe_{s}"] = V((toe, 0, 0))
            sway = math.sin(2 * math.pi * (u + 0.25)) * swing
            p[f"hand_{s}"] = V(p.get(f"hand_{s}", REST[f"hand_{s}"])) + V((0, -sway, abs(sway) * 0.2))
        bob = abs(math.sin(2 * math.pi * t)) * 0.03
        p["hips"] = V(p.get("hips", (0, 0, 0))) + V((0, 0, -0.045 + bob))
        p["chest"] = V(p.get("chest", (0, 0, 0))) + V((lean, 0, 5 * math.sin(2 * math.pi * t)))
        return solve(p, rig)

    return at


def fall(base, rig=RIG):
    """Struck, staggering and falling on the back."""
    return keyed(
        [
            (0, {}),
            (0.18, {"chest": (-22, 0, 14), "head": (-18, 0, 0), "hips": (0, 0.06, -0.05), "foot_L": (0.16, 0.2, 0)}),
            (0.5, {"root": (0, 0.1, 0.02), "root_turn": (-42, 0, 6), "hips": (0, 0.05, -0.22), "hand_R": (-0.5, -0.1, -0.05), "hand_L": (0.5, -0.1, 0), "tool_R": (-0.8, 0, 0.5)}),
            (0.78, {"root": (0, 0.15, 0.13), "root_turn": (-88, 0, 10), "hips": (0, 0, -0.05), "chest": (4, 0, 0), "head": (10, 0, 20), "foot_R": (-0.2, -0.05, 0.05), "foot_L": (0.2, 0.02, 0.18), "tool_R": (-1, 0, 0.25)}),
            (1, {"root": (0, 0.15, 0.11), "root_turn": (-90, 0, 10)}),
        ],
        base,
        rig,
    )
