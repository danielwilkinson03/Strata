"""Hulls, sails, guns and sea movement shared by the ships. The ships are in units_sail.py and units_steam.py.

Ships point to -Y and float with the waterline at z = 0. Things that only show now and then, such as foam and
gun smoke, are made DEEP below the ship and lifted up by their own bone when they are needed.
"""
import math
import os
import random

import bpy
import bmesh
import kit
import materials as M
import numpy as np
from kit import V, box, custom, lathe, loft, moved, plate, save, sharpen, tube
from mathutils import Matrix
from slim import slim

DEEP = 4.0
SIDES = (-1, 1)


# ---- Surfaces ----


def _lengthwise(m, planks="Z"):
    """Turns the grain of a wooden surface to run from bow to stern."""
    for n in m.node_tree.nodes:
        if n.type == "MAPPING":
            n.inputs["Scale"].default_value = (6, 0.6, 6)
        if n.type == "TEX_WAVE":
            n.bands_direction = planks
    return m


def hull_wood(colour="#7a5230"):
    return _lengthwise(M.surface(f"hull {colour}", colour, 0.72, pattern="planks", scale=7, vary=0.22, bump=0.5, wear=0.5))


def deck_wood(colour="#b08a5a"):
    return _lengthwise(M.surface(f"deck {colour}", colour, 0.8, pattern="planks", scale=7, vary=0.2, bump=0.45, wear=0.3), "X")


def main_deck():
    return _lengthwise(M.surface("main deck", "#d2ccc2", 0.75, mask=1.0, pattern="planks", scale=7, vary=0.22, bump=0.45, wear=0.4), "X")


def paint(colour, rough=0.55):
    return M.surface(f"paint {colour}", colour, rough, 0.1, scale=4, vary=0.16, bump=0.08, wear=0.5)


def glass():
    return M.surface("glass", "#1c2b36", 0.16, 0.3, pattern="plain", vary=0.1, wear=0.0)


def canvas(colour="#e2d6b8"):
    return M.surface(f"canvas {colour}", colour, 0.9, pattern="weave", scale=7, vary=0.16, bump=0.2, wear=0.1)


def rope():
    return M.surface("rope", "#4a3a28", 0.9, pattern="plain", vary=0.1, wear=0.0)


def foam():
    return M.surface("foam", "#f1f8f8", 0.6, scale=5, vary=0.1, bump=0.5, wear=0.0)


def flame():
    return M.surface("flame", "#ffc24a", 0.6, pattern="plain", vary=0.15, wear=0.0)


def smoke(colour="#d9d6cf"):
    return M.surface(f"smoke {colour}", colour, 0.95, scale=4, vary=0.2, bump=0.4, wear=0.0)


def recolour(o, mats, index):
    """Gives each face of a shape its own surface: index lists a place in mats for every face."""
    o.data.materials.clear()
    for m in mats:
        o.data.materials.append(m)
    for p, i in zip(o.data.polygons, index):
        p.material_index = i
    return o


# ---- Hulls ----


class Hull:
    """A ship's body from a few measured slices, bow first.

    rows: (y, half width, top z, keel z, fullness, rake, deck z). Fullness 1 is a sharp V and 4 is a box. Rake
    moves the keel towards the stern (or the bow, when negative) and so leans the ends.
    bands: (how far up, surface) from the keel up. How far up is a share of the side, or ("z", height).
    wall: thickness of the side above the deck, or 0 for a deck that is level with the top of the side.
    """

    def __init__(self, rows, bands, deck, inner=None, rail=None, wall=0.05, slices=20, tumble=0.0, bones="hull"):
        self.rows = np.array(rows, float)
        self.tumble = tumble
        self.bands = bands
        start, end = self.rows[0, 0], self.rows[-1, 0]
        self.start, self.end = start, end
        verts, faces, marks = [], [], []
        mats = [m for _, m in bands] + [rail or bands[-1][1], inner or deck, deck]
        n = len(bands)
        for i in range(slices + 1):
            y = start + (end - start) * (1 - math.cos(math.pi * i / slices)) / 2
            row = self.at(y)
            # A band at a fixed height may reach below the one before it where the keel rises. It is then squeezed.
            shares = [0.0]
            for up, _ in bands:
                shares.append(min(1.0, max(shares[-1] + 0.004, self._share(row, up))))
            side = [self._point(row, t) for t in shares]
            top = row[2]
            if wall:
                x = max(0.004, side[-1].x - wall)
                side.append(V((x, side[-1].y, top)))
                # The foot of the wall stays inside a side that leans in towards the keel.
                foot = self._point(row, self._share(row, ("z", row[6])))
                side.append(V((max(0.003, min(x - 0.01, foot.x - wall)), foot.y, row[6])))
                # Inside the bow and stern too, so that the wall there has a face on both sides.
                for p in side[-2:]:
                    p.y = min(max(p.y, start + wall), end - wall)
            loop = [V((-p.x, p.y, p.z)) for p in reversed(side[1:])] + side
            loop.append(V((0, side[-1].y, side[-1].z + 0.02)))
            verts += loop
        k = len(loop)
        half = [*range(n)] + ([n, n + 1] if wall else [])
        ring = [*reversed(half), *half, n + 2, n + 2]
        for i in range(slices):
            for j in range(k):
                a, b = i * k + j, i * k + (j + 1) % k
                faces.append((a, b, b + k, a + k))
                marks.append(ring[j])
        for first in (0, slices * k):
            # The ends are closed level by level, so that each keeps its own colour.
            for j in range(k // 2 - 1):
                a, b = first + j, first + j + 1
                c, d = first + (k - 2 - j - 1), first + (k - 2 - j)
                if len({a, b, c, d}) == 4:
                    faces.append((a, b, c, d))
                    marks.append(half[::-1][j])
                elif len({a, b, c, d}) == 3:
                    faces.append(tuple(dict.fromkeys((a, b, c, d))))
                    marks.append(half[::-1][j])
            faces.append((first, first + k - 2, first + k - 1))
            marks.append(n + 2)
        self.shape = recolour(custom(verts, faces, mats[0], bones, True), mats, marks)
        sharpen(self.shape, 32)

    def at(self, y):
        """The slice at y, with smooth lines between the measured ones."""
        r = self.rows
        i = int(np.clip(np.searchsorted(r[:, 0], y) - 1, 0, len(r) - 2))
        d = np.diff(r, axis=0) / np.diff(r[:, 0])[:, None]

        def lean(j):
            if j in (0, len(r) - 1):
                return d[min(j, len(d) - 1)]
            a, b = d[j - 1], d[j]
            total = np.where(np.abs(a + b) < 1e-9, 1, a + b)
            return np.where(a * b > 0, 2 * a * b / total, 0)

        h = r[i + 1, 0] - r[i, 0]
        t = (y - r[i, 0]) / h
        out = (
            (2 * t**3 - 3 * t**2 + 1) * r[i]
            + (t**3 - 2 * t**2 + t) * h * lean(i)
            + (3 * t**2 - 2 * t**3) * r[i + 1]
            + (t**3 - t**2) * h * lean(i + 1)
        )
        out[0] = y
        return out

    def _share(self, row, up):
        if isinstance(up, tuple):
            return float(np.clip((up[1] - row[3]) / (row[2] - row[3]), 0.02, 0.98))
        return up

    def _point(self, row, t):
        y, wide, top, keel, full, rake, _ = row
        x = wide * (1 - (1 - t) ** full) * (1 - self.tumble * max(0.0, (t - 0.55) / 0.45) ** 1.5)
        return V((max(x, 0.0 if t == 0 else 0.002), y + rake * (1 - t), keel + (top - keel) * t))

    def side(self, y, t, side=1, out=0.0):
        """A point on the side, t of the way up. t can be ("z", height)."""
        row = self.at(y)
        p = self._point(row, self._share(row, t))
        return V((side * (p.x + out), p.y, p.z))

    def deck(self, y):
        return float(self.at(y)[6])

    def top(self, y):
        return float(self.at(y)[2])

    def rail(self, y0, y1, t, size, mat, count=10, out=0.0, bones="hull", sides=6):
        """A strip along both sides, such as a wale, a rubbing strip or a row of rope."""
        for s in SIDES:
            tube([self.side(y0 + (y1 - y0) * i / count, t, s, out) for i in range(count + 1)], size, mat, bones, sides)


# ---- Sails, masts and flags ----


def sail(corners, mat, billow, bones="hull", nu=8, nv=6, thick=0.03, other=None, pick=None):
    """Cloth between four corners: top left, top right, bottom right, bottom left. billow is how it fills.

    pick(u, v) says which squares take the other surface.
    """
    tl, tr, br, bl = (V(c) for c in corners)
    b = V(billow)
    away = b.normalized() * thick
    verts = []
    for back in (0, 1):
        for j in range(nv + 1):
            for i in range(nu + 1):
                u, v = i / nu, j / nv
                p = tl.lerp(tr, u).lerp(bl.lerp(br, u), v)
                full = max(0.0, math.sin(math.pi * u)) ** 0.75 * max(0.0, math.sin(math.pi * (0.06 + 0.86 * v))) ** 0.8
                verts.append(p + b * full - away * back)
    w, m = nu + 1, (nu + 1) * (nv + 1)
    faces, marks = [], []
    for j in range(nv):
        for i in range(nu):
            a = j * w + i
            mark = 1 if pick and pick((i + 0.5) / nu, (j + 0.5) / nv) else 0
            faces += [(a, a + 1, a + w + 1, a + w), (a + m, a + w + m, a + w + 1 + m, a + 1 + m)]
            marks += [mark, mark]
    edge = [*range(nu + 1), *(w * j + nu for j in range(1, nv + 1)), *(w * nv + i for i in range(nu - 1, -1, -1)), *(w * j for j in range(nv - 1, 0, -1))]
    for a, c in zip(edge, edge[1:] + edge[:1]):
        faces.append((a, a + m, c + m, c))
        marks.append(0)
    o = custom(verts, faces, mat, bones, True)
    if other:
        recolour(o, [mat, other], marks)
    sharpen(o, 60)
    return o


def square_sail(y, top, bottom, wide_top, wide_bottom, mat, belly=0.35, bones="hull", yard=0.035, **more):
    """A square sail with its yard, on a mast at y."""
    tube([(-wide_top - 0.08, y, top), (0, y, top + 0.02), (wide_top + 0.08, y, top)], [yard * 0.6, yard, yard * 0.6], M.wood("#5d3f26"), bones, 6)
    d = y - 0.05
    return sail(
        [(-wide_top, d, top - 0.02), (wide_top, d, top - 0.02), (wide_bottom, d - 0.06, bottom), (-wide_bottom, d - 0.06, bottom)],
        mat, (0, -belly, 0.02), bones, **more,
    )


def mast(y, foot, top, thick=0.06, bones="hull", lean=0.0, sides=8):
    tube([(0, y, foot), (0, y + lean * 0.5, (foot + top) / 2), (0, y + lean, top)], [thick, thick * 0.85, thick * 0.45], M.wood("#6b4a2c"), bones, sides)


def shrouds(hull, y, head, spread=(0.1, 0.26, 0.42), t=1.0, thick=0.011):
    """The ropes that hold up a mast, with rungs to climb."""
    for s in SIDES:
        feet = [hull.side(y + d, t, s, 0.015) for d in spread]
        for f in feet:
            tube([f, (0, y + 0.01, head)], thick, rope(), "hull", 3, caps=False)
        for k in (0.16, 0.32, 0.48, 0.64):
            a, b = (V(f).lerp(V((0, y, head)), k) for f in (feet[0], feet[-1]))
            tube([a, b], thick * 0.8, rope(), "hull", 3, caps=False)


def stay(a, b, thick=0.011):
    tube([a, b], thick, rope(), "hull", 3, caps=False)


def pennant(at, long=0.6, high=0.2, bones="flag", mat=None, back=None):
    """A flag that streams towards the stern from the top of a pole at `at`."""
    x, y, z = at
    ends = [(x, y, z), (x, y + long, z - high * 0.15), (x, y + long, z - high * 0.75), (x, y, z - high)]
    return sail(ends, mat or M.main_cloth(), (0.06, 0, 0.0), bones, 6, 3, 0.02, back or M.trim_cloth(), lambda u, v: 0.33 < v < 0.67)


# ---- People and small things ----


def sailor(at, cloth, tall=0.36, bones="hull", skin=0, hat=None, turn=0.0):
    """A small figure. Ships are drawn smaller than life, so their crews are too."""
    x, y, z = at
    k = tall / 0.36
    with kit.group() as g:
        loft([((0, 0, 0), 0.045 * k, 0.04 * k), ((0, 0, 0.13 * k), 0.055 * k, 0.045 * k), ((0, 0, 0.25 * k), 0.07 * k, 0.045 * k), ((0, 0, 0.275 * k), 0.025 * k, 0.025 * k)], cloth, bones, 6)
        lathe([(0, 0.265 * k), (0.036 * k, 0.29 * k), (0.036 * k, 0.33 * k), (0, 0.36 * k)], M.skin(skin), bones, 6)
        if hat:
            lathe([(0.044 * k, 0.32 * k), (0.038 * k, 0.355 * k), (0, 0.385 * k)], hat, bones, 6)
    moved(g.parts, (x, y, z), turn)


def cannon(at, side, bones="hull", long=0.16, thick=0.036):
    """A gun that points out of a ship's side."""
    lathe([(thick * 1.05, 0), (thick * 0.85, long * 0.82), (thick * 1.15, long * 0.86), (thick * 1.1, long), (thick * 0.55, long), (thick * 0.5, long * 0.8), (0, long * 0.8)], M.iron("#34363c"), bones, 7, at, (side, 0, 0.04))


def window_band(size, at, bones="hull"):
    return box(size, at, glass(), bones, 0.0)


# ---- What shows only while moving or firing ----


def bow_wave(hull, length=1.0, high=0.16, seed=3, aft=0.9, out=0.0):
    """Foam down both sides and behind, for the bone "wake"."""
    rnd = random.Random(seed)
    bow, stern = hull.start, hull.end
    z = -DEEP
    first = hull.at(bow)[5] * 0.6

    def ridge(points, highs, wides):
        verts, faces = [], []
        for p, h, w in zip(points, highs, wides):
            verts += [V((p[0] - w, p[1], z - 0.05)), V((p[0] - w * 0.2, p[1], z + h)), V((p[0] + w * 0.35, p[1], z + h * 0.7)), V((p[0] + w, p[1], z - 0.05))]
        for i in range(len(points) - 1):
            a = i * 4
            for j in range(4):
                k = (j + 1) % 4
                faces.append((a + j, a + k, a + k + 4, a + j + 4))
        faces += [(0, 1, 2, 3), tuple(len(verts) - 4 + j for j in range(4))]
        custom(verts, faces, foam(), "wake", True)

    n = 11
    for s in SIDES:
        pts, highs, wides = [], [], []
        for i in range(n + 1):
            t = i / n
            y = bow + first + 0.02 + (stern - bow) * 0.62 * length * t
            x = hull.side(min(y, stern), ("z", 0.02))[0]
            pts.append((s * (x + 0.05 + out * min(1, t * 4) + 0.3 * t * t), y))
            highs.append(high * (math.sin(math.pi * min(1, 0.22 + t)) ** 0.8 * (1 - 0.5 * t) if t < 0.78 else 0.25 * (1 - t)) * rnd.uniform(0.75, 1.15) + 0.01)
            wides.append(0.05 + 0.1 * math.sin(math.pi * (0.1 + 0.85 * t)) * rnd.uniform(0.8, 1.2))
        ridge(pts, highs, wides)
        pts, highs, wides = [], [], []
        x = hull.side(stern - 0.15, ("z", 0.02))[0]
        for i in range(8):
            t = i / 7
            pts.append((s * (x * 0.55 + 0.32 * t), stern - 0.1 + aft * t))
            highs.append(high * 0.55 * (1 - t) * rnd.uniform(0.7, 1.2) + 0.008)
            wides.append((0.13 * math.sin(math.pi * (0.2 + 0.75 * t)) + 0.02) * rnd.uniform(0.8, 1.2))
        ridge(pts, highs, wides)


def blast(at, way, size=0.3, bones="fire", puff=True, colour="#d9d6cf"):
    """Fire from a gun's mouth, with smoke round it. `at` is the mouth. Made DEEP below, for its own bone."""
    p = V(at) - V((0, 0, DEEP))
    d = V(way).normalized()
    kit.blob(0.3 * size, p + d * 0.3 * size, flame(), bones, 1, 0.5, 1.8, 2)
    kit.blob(0.34 * size, p + d * 0.75 * size, flame(), bones, 1, 0.6, 1.8, 5)
    kit.blob(0.17 * size, p + d * 1.2 * size, flame(), bones, 1, 0.6, 1.8, 7)
    if puff:
        for along, up, r in ((0.1, 0.24, 0.27), (0.6, 0.42, 0.33), (0.45, -0.32, 0.24)):
            kit.blob(r * size, p + d * along * size + V((0, 0.12 * size, up * size)), smoke(colour), bones, 1, 0.4, 1.5, int(along * 9))


# ---- Movement ----


def skeleton(**bones):
    """name = (parent, place). Every bone points along +Y, so that its rest pose has no turn."""
    return {n.replace("_", "."): (p, tuple(at), (at[0], at[1] + 0.3, at[2])) for n, (p, at) in bones.items()}


def pose(rig, moves):
    """Matrices from {bone: ((x, y, z) shift, (x, y, z) degrees)}, each bone turning round its own place."""
    done = {}

    def shift(b):
        if b not in done:
            parent, head, _ = rig[b]
            m = shift(parent) if parent else Matrix()
            if b in moves:
                by, turn = moves[b]
                h = V(head)
                m = m @ Matrix.Translation(h + V(by)) @ kit.euler(turn).to_matrix().to_4x4() @ Matrix.Translation(-h)
            done[b] = m
        return done[b]

    return {b: shift(b) @ Matrix.Translation(V(rig[b][1])) for b in rig}


def wave(t, size, late=0.0, times=1):
    return size * math.sin(2 * math.pi * (t * times + late))


def track(t, *keys):
    """A number that moves smoothly between (time, value) keys."""
    if t <= keys[0][0]:
        return keys[0][1]
    for (a, x), (b, y) in zip(keys, keys[1:]):
        if t <= b:
            k = (t - a) / (b - a)
            return x + (y - x) * k * k * (3 - 2 * k)
    return keys[-1][1]


def bobbing(t, roll=2.2, pitch=1.0):
    return {"hull": ((0, 0, wave(t, 0.025)), (wave(t, pitch, 0.2), wave(t, roll), 0)), "flag": ((0, 0, 0), (0, 0, wave(t, 9, 0.1))), "ensign": ((0, 0, 0), (0, 0, wave(t, 11, 0.4)))}


def sailing(t, roll=1.5, pitch=1.6):
    return {
        "hull": ((0, 0, wave(t, 0.03, 0.25)), (-1.2 + wave(t, pitch), wave(t, roll, 0.3), 0)),
        "flag": ((0, 0, 0), (0, 0, wave(t, 14, 0.1))),
        "ensign": ((0, 0, 0), (0, 0, wave(t, 12, 0.4))),
        "wake": ((0, 0, DEEP + wave(t, 0.02, 0.5)), (0, 0, 0)),
    }


def sinking(t, side=1, roll=68, down=2.0, bow=16):
    """Hit, rolls over and goes under."""
    lean = track(t, (0, 0), (0.12, -7), (0.85, roll), (1, roll + 8))
    return {"hull": ((0, 0, track(t, (0, 0), (0.35, -0.12), (1, -down))), (track(t, (0, 0), (0.15, -4), (1, bow)), side * lean, track(t, (0, 0), (1, 10))))}


def broadside_attack(yaw):
    """Swings round to show its side to the enemy, fires, rolls back and returns."""

    def at(t):
        turn = track(t, (0, 0), (0.29, yaw), (0.6, yaw), (1, 0))
        kick = track(t, (0, 0), (0.29, 0), (0.37, 7), (0.55, -3), (0.75, 1), (1, 0))
        out = {"hull": ((0, 0, 0), (0, -kick, -turn)), "flag": ((0, 0, 0), (0, 0, turn * 0.6)), "ensign": ((0, 0, 0), (0, 0, turn * 0.6))}
        for name, start in (("fireA", 0.3), ("fireB", 0.37)):
            if start <= t < start + 0.17:
                k = (t - start) / 0.17
                out[name] = ((0.3 * k, 0, DEEP + 0.12 * k), (0, 0, 0))
        return out

    return at


def face_outwards():
    """Turns round any closed shape that faces inwards. The game does not draw the inside of a surface."""
    for o in kit._parts:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        if all(len(e.link_faces) == 2 for e in bm.edges) and bm.calc_volume(signed=True) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
            bm.to_mesh(o.data)
        bm.free()


def finish(name, rig, idle, walk, attack, die=sinking, hit=0.31, seconds=(3.0, 1.1, 1.2, 1.5), limit=8000):
    """Saves a ship. Each movement is a function from 0..1 to {bone: (shift, turn)}."""
    known = {
        n: (s, lambda t, f=f: pose(rig, {b: m for b, m in f(t).items() if b in rig}))
        for n, s, f in zip(("idle", "walk", "attack", "die"), seconds, (idle, walk, attack, die))
    }
    face_outwards()
    save(f"units/{name}", rig, known, texture=1024, limit=limit, info={"count": 1, "hit": hit})
    path = os.path.join(kit.OUT, f"units/{name}.glb")
    slim(path)
    print(f"{name}: {os.path.getsize(path) // 1024} KB after slimming")


def show(key):
    """Pictures of every movement on blue water, instead of the usual grass."""
    high = 1.0 if "submarine" in key else 1.5
    view = {"centre": (0, -0.2, high * 0.7), "reach": 2.9, "angle": (56, 0, 32)}
    kit.picture(f"{key}-idle", 16, clip="idle", **view)
    sea = bpy.data.materials["floor"].node_tree.nodes["Principled BSDF"].inputs
    sea["Base Color"].default_value, sea["Roughness"].default_value = M.rgb("#2f6f86"), 0.35
    for clip, share in (("idle", 0), ("walk", 0.3), ("attack", 0.36), ("die", 0.6)):
        kit.picture(f"{key}-{clip}", int(os.environ.get("PICTURE", 700)), clip=clip, frame=round(bpy.data.actions[clip].frame_range[1] * share))
