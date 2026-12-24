"""Trees, stones and other wild things. In tile units. Trees are drawn by the hundred, so keep them small."""
import math
import random

import materials as M
from kit import V, blob, custom, lathe, loft, moved, group, save, tube

BARK = "#5b4431"


def leaf(name, colour, scale=2.6, bump=0.9):
    return M.surface(f"leaf {name}", colour, 0.95, pattern="hammered", scale=scale * 1.7, vary=0.8, bump=bump, wear=0.8)


def crown(lobes, mat, seed, rough=0.32):
    for i, (x, y, z, r, tall) in enumerate(lobes):
        blob((r, r, r * tall), (x, y, z), mat, detail=2 if r > 0.9 else 1, rough=rough, scale=1.6, seed=seed + i, flat=0.12)


def tree(name, lobes, colour, trunk, seed, limit=330, bark=BARK, rough=0.32):
    top = max(l[2] for l in lobes)
    tube([(0, 0, -0.3), (0.03, 0, trunk), (0, 0.02, top)], [0.2, 0.13, 0.06], M.wood(bark), sides=6)
    crown(lobes, leaf(name, colour), seed, rough)
    save(f"nature/{name}", texture=256, limit=limit, samples=32)


def oak():
    tree("oak", [(0, 0, 2.05, 0.8, 0.8), (0.75, 0.1, 1.6, 0.6, 0.8), (-0.68, 0.4, 1.65, 0.62, 0.8), (-0.25, -0.72, 1.5, 0.6, 0.8), (0.5, -0.6, 1.85, 0.48, 0.8), (0.3, 0.72, 1.7, 0.56, 0.8)], "#46692b", 0.9, 3, 420)


def beech():
    tree("beech", [(0, 0, 2.2, 0.55, 1.1), (0.42, 0.2, 1.6, 0.55, 1.0), (-0.4, 0.15, 1.5, 0.55, 1.0), (0.02, -0.42, 1.4, 0.55, 1.0)], "#5f7f34", 0.8, 11, 330, "#8b8274")


def olive():
    tree("olive", [(0.1, 0, 1.25, 0.68, 0.75), (-0.55, 0.15, 1.05, 0.46, 0.75), (0.5, -0.35, 1.0, 0.45, 0.75)], "#7d8a4b", 0.6, 21, 240, "#6d5c48")


def jungle():
    tree("jungle", [(0, 0, 2.75, 1.0, 0.55), (0.62, 0.3, 2.3, 0.7, 0.55), (-0.6, -0.25, 2.35, 0.72, 0.55), (0.1, -0.75, 2.45, 0.55, 0.55), (-0.1, 0.7, 2.55, 0.6, 0.55)], "#2f5a26", 1.7, 31, 420, "#6a5a44")


def needles(name, colour, seed, tips=None):
    """Skirts of drooping branches, each with a ragged hem."""
    rnd = random.Random(seed)
    tube([(0, 0, -0.3), (0, 0, 1.0)], [0.15, 0.1], M.wood(BARK), sides=6)
    mat = leaf(name, colour, 3.2)
    for low, high, r in ((0.45, 1.6, 0.92), (1.05, 2.2, 0.74), (1.65, 2.75, 0.54), (2.25, 3.3, 0.34)):
        n = 14
        verts = [(0, 0, high)]
        turn = rnd.random()
        for k in range(n):
            a = (k + turn) / n * math.tau
            out = r * (1.0 if k % 2 else 0.68) * rnd.uniform(0.9, 1.12)
            verts.append((math.cos(a) * out, math.sin(a) * out, low + (0 if k % 2 else 0.16)))
        verts.append((0, 0, low + 0.3))
        faces = [(0, 1 + k, 1 + (k + 1) % n) for k in range(n)] + [(n + 1, 1 + (k + 1) % n, 1 + k) for k in range(n)]
        custom(verts, faces, mat, smooth=False)
        if tips:
            up = [(x * 0.86, y * 0.86, z + (high - z) * 0.14 + 0.05) for x, y, z in verts[:-1]]
            custom(up, faces[:n], tips)
    save(f"nature/{name}", texture=256, limit=330, samples=48)


def pine():
    needles("pine", "#33562f", 5)


def snow_pine():
    needles("snow-pine", "#3d5a44", 8, M.surface("snow on branches", "#e9eff4", 0.7, scale=4, vary=0.08, bump=0.4, wear=0.1))


def palm():
    points = [(0, 0, -0.2), (0.08, 0, 0.7), (0.24, 0, 1.5), (0.5, 0, 2.3)]
    tube(points, [0.14, 0.1, 0.085, 0.08], M.surface("palm bark", "#8a7252", 0.9, pattern="planks", scale=4, bump=0.8), sides=6)
    green = M.surface("fronds", "#5c8a35", 0.8, pattern="thatch", scale=5, vary=0.45, bump=0.8, wear=0.6)
    rnd = random.Random(4)
    for k in range(9):
        a = k / 9 * math.tau + rnd.uniform(-0.15, 0.15)
        far, lift = rnd.uniform(0.95, 1.2), rnd.uniform(0.1, 0.4)
        out, side = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
        c = V(points[-1])
        verts = []
        for t, wide, high in ((0, 0.05, 0), (0.35, 0.2, lift), (0.7, 0.19, lift * 0.55), (1, 0.02, -0.35)):
            mid = c + out * far * t + V((0, 0, high))
            verts += [mid - side * wide - V((0, 0, wide * 0.5)), mid + V((0, 0, 0.02)), mid + side * wide - V((0, 0, wide * 0.5))]
        faces = []
        for i in range(3):
            b = i * 3
            faces += [(b, b + 1, b + 4, b + 3), (b + 1, b + 2, b + 5, b + 4)]
        custom(verts, faces, green)
        # The underside, because a leaf has two.
        custom([v - V((0, 0, 0.015)) for v in verts], [tuple(reversed(f)) for f in faces], green)
    save("nature/palm", texture=256, limit=330, samples=32)


def reeds():
    rnd = random.Random(9)
    green = M.surface("reed", "#8a9a4e", 0.9, pattern="thatch", scale=6, vary=0.5, bump=0.6)
    for k in range(26):
        a, r = rnd.uniform(0, math.tau), rnd.uniform(0, 0.75) ** 0.8
        x, y, h = math.cos(a) * r, math.sin(a) * r, rnd.uniform(0.6, 1.25)
        dx, dy = rnd.uniform(-0.2, 0.2), rnd.uniform(-0.2, 0.2)
        w = 0.045
        custom([(x - w, y, -0.2), (x + w, y, -0.2), (x, y + w * 1.6, -0.2), (x + dx, y + dy, h)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], green)
        if k % 4 == 0:
            tube([(x + dx * 0.8, y + dy * 0.8, h * 0.85), (x + dx * 1.1, y + dy * 1.1, h * 1.15)], 0.05, M.leather("#5c3d22"), sides=5)
    save("nature/reeds", texture=256, limit=260, samples=32)


def rock():
    grey = M.surface("field stone", "#8d877c", 0.9, scale=3, vary=0.4, bump=0.7, wear=0.9)
    o = blob((1.0, 0.8, 0.75), (0, 0, 0.25), grey, detail=2, rough=0.55, scale=1.1, seed=4, flat=0.2)
    for p in o.data.polygons:
        p.use_smooth = False
    blob((0.42, 0.36, 0.34), (0.95, -0.45, 0.1), grey, detail=1, rough=0.5, scale=1.2, seed=8)
    blob((0.3, 0.3, 0.24), (-0.9, -0.55, 0.06), grey, detail=1, rough=0.5, scale=1.2, seed=9)
    save("nature/rock", texture=256, limit=300, samples=48)


def oasis():
    water = M.surface("pool", "#1d8f93", 0.08, 0.0, pattern="plain", vary=0.25, bump=0.0, wear=0.0)
    sand = M.surface("wet sand", "#b48d55", 0.9, scale=4, vary=0.3, bump=0.4)
    grass = M.surface("oasis grass", "#6d8f3c", 0.95, pattern="thatch", scale=5, vary=0.5, bump=0.8)

    def ring(r, z, seed):
        return [(math.cos(k / 24 * math.tau) * r * (1 + 0.13 * math.sin(k / 24 * math.tau * 3 + 1)), math.sin(k / 24 * math.tau) * r * 0.78, z) for k in range(24)]

    rows = [(4.9, -0.25, grass), (4.2, 0.22, grass), (3.4, 0.26, sand), (2.9, 0.1, None)]
    for (r1, z1, mat), (r2, z2, _) in zip(rows, rows[1:]):
        custom(ring(r1, z1, 0) + ring(r2, z2, 0), [(k, (k + 1) % 24, 24 + (k + 1) % 24, 24 + k) for k in range(24)], mat, smooth=True, facing=(0, 0, 1))
    custom(ring(3.1, 0.14, 0), [tuple(range(24))], water, facing=(0, 0, 1))
    save("nature/oasis", texture=512, limit=400, samples=32)


ALL = {
    "nature/oak": oak, "nature/beech": beech, "nature/olive": olive, "nature/jungle": jungle, "nature/pine": pine,
    "nature/snow-pine": snow_pine, "nature/palm": palm, "nature/reeds": reeds, "nature/rock": rock, "nature/oasis": oasis,
}
