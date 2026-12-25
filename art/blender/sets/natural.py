"""Natural wonders, each after the real place. In tile units. The land under them is level, so they bring their own."""
import math
import random

import numpy as np

import materials as M
from kit import V, ball, blob, box, custom, group, lathe, moved, plate, save, tube
from relief import A, R, X, Y, apron, billow, blur, cells, eroded, fbm, ground, hollows, facing, lerp, lines, noise, paint, sample, skin, skirt, step, towards

GRASS = "#6f8a45"


# Busy surfaces make big files, so these get a slightly smaller picture to stay under 700 KB.
SMALLER = {
    "vatnajokull": 832, "great-barrier-reef": 896, "victoria-falls": 896, "pamukkale": 896, "ha-long-bay": 896,
    "table-mountain": 896, "everest": 896, "fuji": 960, "volcano": 896, "grand-canyon": 960,
}


def finish(key, limit=5000):
    texture = SMALLER.get(key, 1024)
    save(f"natural/{key}", texture=texture, limit=limit, samples=24, info={"drape": 1})


def everest():
    # https://en.wikipedia.org/wiki/Mount_Everest: a three-sided pyramid with the pale Yellow Band below its top,
    # the Lhotse and Nuptse ridge beside it and the Khumbu glacier running out of the bowl between them.
    peak = (0.6, 1.8)
    d = np.hypot(X - peak[0], Y - peak[1])
    a = np.arctan2(Y - peak[1], X - peak[0])
    # Three ridges: west, south-east and north-east.
    ridge = np.zeros_like(X)
    for way, sharp in ((math.radians(172), 1.0), (math.radians(-48), 1.0), (math.radians(62), 0.9)):
        ridge = np.maximum(ridge, np.exp(-((np.angle(np.exp(1j * (a - way))) / 0.42) ** 2)) * sharp)
    z = 11.8 - d * lerp(1.9, 1.15, ridge) + np.maximum(d - 3.2, 0) * 0.45
    lhotse, along = lines(X, Y, [(3.0, -0.4), (4.4, -1.6), (3.0, -3.6), (-0.2, -4.6)])
    z = np.maximum(z, lerp(7.4, 2.6, along) - lhotse * 1.35)
    west, along = lines(X, Y, [(-2.4, 2.3), (-5.2, 2.6), (-6.2, 0.2)])
    z = np.maximum(z, lerp(5.6, 2.0, along) - west * 1.2)
    z = np.maximum(z, 0.7)
    z = z + (fbm(X * 0.42, Y * 0.42, 3, 5, True) - 0.5) * 3.4 * step(0.3, 2.5, d)
    z = eroded(apron(z, 7.8, 0.75), 14, 0.045, 3.2)
    # The glacier fills the valley floor and creeps out to the front.
    ice_d, ice_t = lines(X, Y, [(1.0, -1.0), (-1.6, -1.6), (-3.6, -2.8), (-4.6, -5.0), (-5.0, -7.4)])
    ice_top = lerp(3.2, 0.35, ice_t)
    ice = step(1.25, 0.75, ice_d + noise(X, Y, 8) * 0.25)
    crack = fbm(X * 1.2, Y * 3.4, 12, 3, True)
    z = lerp(z, np.minimum(np.maximum(z, ice_top), ice_top + 0.5) + crack * 0.12, ice)
    z += (fbm(X * 1.7, Y * 1.7, 20, 5, True) - 0.5) * 0.4 * step(0.8, 3, z) * (1 - ice)
    z *= 10.6 / z.max()
    z = apron(z, 8.0, 0.8)
    up = facing(blur(z, 0.06))[..., 2]
    rough_ = fbm(X * 2, Y * 2, 30, 4)
    snow = step(0.30, 0.48, up + rough_ * 0.2 + (z - 5) * 0.02) * step(1.2, 2.6, z + rough_ * 1.6)
    band = step(8.0, 8.25, z + rough_ * 0.3) * step(9.1, 8.85, z + rough_ * 0.3)
    colour = paint(
        "#57524f", ("#7b7269", step(-0.3, 0.5, fbm(X * 1.4, Y * 1.4, 31, 5))), ("#c9a870", band * 0.85), ("#8d8573", step(1.3, 0.5, z)),
        (GRASS, step(0.55, 0.1, z) * 0.8), ("#f3f6fa", snow), ("#c9dcea", snow * step(0.0, 0.25, hollows(z, 0.3)) * 0.7),
        ("#dfeaf1", ice), ("#8fb7cf", ice * step(0.5, 0.8, crack) * 0.8),
    )
    mat = skin("everest", z, colour, np.where(snow + ice > 0.5, 0.62, 0.92), shade=0.35)
    ground(z, mat, 4950, 170)
    finish("everest")


def fuji():
    # https://en.wikipedia.org/wiki/Mount_Fuji: an even, hollow-sided cone with a crater on top, the Hoei crater of
    # 1707 on its south-east side, snow for much of the year and forest round its foot.
    wave = noise(np.cos(A) * 9, np.sin(A) * 9, 4)
    r = R * (1 + 0.03 * noise(np.cos(A) * 2, np.sin(A) * 2, 2))
    z = 9.4 * np.exp(-np.maximum(r - 0.55, 0) / 3.6) - 0.75
    turn = A + noise(X * 0.5, Y * 0.5, 5) * 0.16
    gully = fbm(np.cos(turn) * (2.2 + R * 0.55), np.sin(turn) * (2.2 + R * 0.55), 6, 5, True)
    z -= (1 - gully) * 0.95 * step(0.7, 3.4, R) * step(8, 4, R)
    crater = step(0.95, 0.35, np.hypot(X, Y))
    z = np.minimum(z, 8.0 + 0.2 * noise(np.cos(A) * 2.2, np.sin(A) * 2.2, 9))
    z -= crater * 1.0
    hoei = np.hypot((X - 2.1) / 0.95, (Y + 2.0) / 0.85)
    z += np.exp(-(((hoei - 1.0) / 0.35) ** 2)) * 0.32 - step(1.0, 0.2, hoei) * 0.85
    z += fbm(X * 1.5, Y * 1.5, 15, 4) * 0.1
    trees = step(2.6, 1.9, z + fbm(X * 1.2, Y * 1.2, 40, 4) * 0.9)
    one, two, who = cells(X * 4.2, Y * 4.2, 3)
    z += trees * step(0.75, 0.1, one) * 0.2
    z = apron(z, 8.0, 0.7, 0.25)
    snow = step(-0.25, 0.25, z - 5.0 + (gully - 0.55) * -3.0 + wave * 0.7)
    colour = paint(
        "#5a4a48", ("#7d5b4c", step(-0.3, 0.5, fbm(X * 1.3, Y * 1.3, 21, 5))), ("#403a40", step(0.1, 0.3, hollows(z)) * 0.6),
        ("#4d6a34", trees), ("#38552c", trees * who), ("#7a9350", trees * step(0.75, 1.0, who) * 0.6), (GRASS, step(0.35, 0.05, z)),
        ("#f6f8fb", snow), ("#cbd9ea", snow * step(0.02, 0.16, hollows(z, 0.25)) * 0.8), ("#6b4a40", crater * step(0.7, 0.2, R)),
    )
    ground(z, skin("fuji", z, colour, np.where(snow > 0.5, 0.65, 0.93), shade=0.35), 4900, 170)
    finish("fuji")


def acacia(x, y, z, s=1.0):
    tube([(x, y, z - 0.2), (x + 0.05 * s, y, z + 0.55 * s)], [0.07 * s, 0.05 * s], M.wood("#6b5137"), sides=4, caps=False)
    lathe([(0, 0.0), (0.62, 0.08), (0.42, 0.24), (0, 0.28)], M.leaves("#6f8a3a"), sides=7, at=(x, y, z + 0.5 * s))


def kilimanjaro():
    # https://en.wikipedia.org/wiki/Mount_Kilimanjaro: three cones, Kibo with its crater and shrinking ice in the
    # middle, ragged Mawenzi to the east and the worn plateau of Shira to the west, rising out of dry grassland.
    kibo = np.hypot(X, Y - 0.8)
    z = 7.9 - np.maximum(kibo - 1.45, 0) ** 0.8 * 2.3
    z = np.minimum(z, 7.0)
    maw = np.hypot(X - 4.5, (Y + 0.7) * 0.85)
    z = np.maximum(z, 6.0 - maw * 2.1 + (fbm(X * 1.1, Y * 1.1, 5, 4, True) - 0.5) * 2.4 * step(2.2, 0.4, maw))
    shira = np.hypot((X + 4.5) * 0.85, Y + 0.5)
    z = np.maximum(z, np.minimum(6.2 - shira * 2.1, 3.9 + 0.25 * noise(X, Y, 3)))
    z = np.maximum(z, 1.1 - R * 0.09)
    z = z + fbm(X * 0.5, Y * 0.5, 8, 4) * 1.3 * step(1.2, 3, kibo)
    z = eroded(apron(z, 7.9, 1.0), 10, 0.045, 2.6)
    top = np.hypot(X, (Y - 0.8) * 1.1)
    bowl = step(1.15, 0.75, top)
    z -= bowl * 0.75
    z += np.exp(-((top / 0.4) ** 2)) * 0.3 - np.exp(-((top / 0.17) ** 2)) * 0.35
    n = fbm(X * 1.6, Y * 1.6, 17, 5)
    fingers = noise(np.cos(A) * 5, np.sin(A) * 5, 19)
    ice = step(0.0, 0.18, n * 0.6 + fingers * 0.75 + (z - 6.2) * 0.75) * step(2.9, 2.2, top) * step(4.6, 5.2, z)
    ice *= 1 - bowl * step(0.85, 0.65, top)
    z += ice * 0.17
    z += n * 0.12
    z = apron(z, 8.0, 1.0)
    forest = step(1.0, 1.4, z + n * 0.7) * step(3.2, 2.5, z + n * 0.9)
    one, two, who = cells(X * 4, Y * 4, 8)
    z += forest * step(0.75, 0.1, one) * 0.16
    colour = paint(
        "#7d6a58", ("#5d4f48", step(-0.2, 0.4, n)), ("#94806a", step(0.1, 0.5, noise(X * 2, Y * 2, 25))), ("#8b8558", step(4.3, 3.0, z + n)),
        ("#4d6b31", forest), ("#36522a", forest * who), ("#b7a055", step(1.35, 0.75, z + n * 0.7)), ("#9da350", step(0.6, 0.1, z) * 0.7),
        ("#4a4040", step(0.05, 0.3, hollows(z)) * 0.5 * (1 - forest)), ("#f2f6fa", ice), ("#bcd4e6", ice * step(0.02, 0.12, hollows(z, 0.2)) * 0.7),
    )
    ground(z, skin("kilimanjaro", z, colour, np.where(ice > 0.5, 0.6, 0.93), shade=0.4), 4400, 160)
    for x, y, s in ((-5.6, -4.0, 1.1), (-3.2, -6.1, 1.25), (0.6, -6.6, 1.1), (3.6, -5.6, 1.3), (5.9, -3.5, 1.0), (-6.8, -1.6, 0.9)):
        acacia(x, y, float(sample(z, x, y)), s)
    finish("kilimanjaro")


def uluru():
    # https://en.wikipedia.org/wiki/Uluru: one red sandstone rock with a nearly level top and steep, ribbed sides,
    # its layers standing almost on end, in red sand with tufts of spinifex.
    x, y = X * math.cos(0.12) + Y * math.sin(0.12), -X * math.sin(0.12) + Y * math.cos(0.12)
    y = y - 0.6
    edge = 1 + 0.10 * noise(np.cos(A) * 2.1, np.sin(A) * 2.1, 3) + 0.05 * noise(np.cos(A) * 6, np.sin(A) * 6, 4)
    d = ((np.abs(x) / 6.7) ** 2.5 + (np.abs(y) / 3.9) ** 2.5) ** (1 / 2.5) / edge
    rib = fbm(x * 2.0 + noise(X * 0.6, Y * 0.6, 5) * 0.8, y * 0.35, 7, 4, True)
    face = step(1.03, 0.62, d + (0.62 - rib) * 0.13)
    z = face * (3.75 + 0.35 * noise(x * 0.35, y * 0.35, 6) - 0.9 * d**2 - (1 - rib) * lerp(0.16, 0.6, step(0.5, 0.85, d)))
    caves = step(0.45, 0.6, noise(x * 1.9, y * 1.9, 14)) * step(0.55, 0.8, d) * step(1.0, 0.9, d)
    z -= caves * 0.35
    sand = 0.22 + 0.1 * noise(X * 0.8, Y * 0.8 + X * 0.3, 9)
    z = np.maximum(z, sand)
    one, two, who = cells(X * 1.9, Y * 1.9, 6)
    tuft = step(0.27, 0.12, one) * (who > 0.45) * step(1.04, 1.12, d) * step(7.2, 6.4, R)
    z += tuft * 0.22
    z = skirt(z, 7.7, 0.45)
    rock = step(0.35, 0.55, z) * step(1.12, 1.03, d)
    n = fbm(X * 1.6, Y * 1.6, 11, 5)
    colour = paint(
        "#ab6a42", ("#bd8456", step(0.0, 0.6, n)), ("#a3a052", step(6.2, 7.6, R + n) * 0.7), ("#a85a38", rock), ("#bd7850", rock * step(0.45, 0.85, rib)),
        ("#7a3520", rock * step(0.55, 0.25, rib) * 0.75), ("#5a2a1e", caves), ("#4b2c28", rock * step(0.32, 0.62, noise(x * 3.2, y * 0.3, 12)) * 0.45),
        ("#8f9a4e", tuft),
    )
    layers = [(0, "#7d4630"), (0.7, "#a05638"), (2.2, "#ad6240"), (4, "#b8714b")]
    ground(z, skin("uluru", z, colour, 0.94, layers, (0.5, 0.3)), 4900, 190)
    finish("uluru")


def terraces(h, layers):
    """Turns a smooth slope into cliffs and ledges. layers: (height, how much of it is cliff from 0 to 1)."""
    out = np.zeros_like(h)
    base = 0.0
    for top, hard in layers:
        t = np.clip((h - base) / (top - base), 0, 1)
        k = lerp(1.0, 0.16, hard)
        out += (top - base) * lerp(t, step(0.5 - k / 2, 0.5 + k / 2, t), hard)
        base = top
    return out


def grand_canyon():
    # https://en.wikipedia.org/wiki/Geology_of_the_Grand_Canyon_area: pale Kaibab limestone on top, then the
    # Coconino sandstone, red Hermit shale and Supai beds, the Redwall, green-grey shale and dark schist by the river.
    wx, wy = X + fbm(X * 0.45, Y * 0.45, 3, 4) * 1.5, Y + fbm(X * 0.45, Y * 0.45, 13, 4) * 1.5
    river = [(1.4, -9.5), (0.3, -5.6), (-1.9, -3.6), (-1.1, -0.9), (1.7, 0.5), (1.9, 3.0), (-0.6, 4.8), (-0.4, 9.5)]
    main, _ = lines(wx, wy, river)
    water, _ = lines(X + noise(X * 0.5, Y * 0.5, 4) * 0.5, Y, river)
    sides = np.full_like(X, 9.0)
    for arm in ([(-1.6, -2.4), (-4.4, -1.4), (-7.6, -2.8)], [(1.7, 1.0), (4.0, 0.4), (6.2, 1.6)], [(-0.4, 4.4), (-3.0, 3.6), (-5.0, 4.4)]):
        far, t = lines(wx, wy, arm)
        sides = np.minimum(sides, far + 0.35 + t * 1.5)
    h = np.minimum(main * 2.0, sides * 2.6) - 0.6
    h += (fbm(X * 0.9, Y * 0.9, 21, 4, True) - 0.55) * -0.9
    # Free-standing temples of rock left between the side canyons.
    for x, y, s in ((-2.6, -4.6, 4.6), (2.4, -1.9, 4.8)):
        h = np.maximum(h, s - np.hypot(wx - x, wy - y) * 2.1)
    h = np.clip(h, 0, 5.4) * 0.98
    z = terraces(h, [(1.1, 0.35), (1.7, 0.2), (2.75, 1.0), (3.3, 0.35), (3.85, 0.9), (4.25, 0.2), (4.95, 1.0), (5.4, 0.3)])
    z = np.maximum(z, 0.14) * 0.74 + fbm(X * 2.2, Y * 2.2, 31, 4) * 0.07
    wet = step(0.42, 0.3, water)
    z = lerp(z, 0.1, step(0.55, 0.35, water))
    rim = 7.7 + 0.8 * fbm(np.cos(A) * 1.6 + 5, np.sin(A) * 1.6, 5, 3)
    outside = step(rim - 2.4, rim - 2.0, R) * step(0.7, 1.3, water)
    z = lerp(z, -0.55, step(rim - 2.3, rim + 0.1, R))
    one, two, who = cells(X * 3, Y * 3, 7)
    scrub = step(0.42, 0.25, one) * (who > 0.35) * outside
    z += scrub * 0.12
    n = fbm(X * 1.5, Y * 1.5, 41, 4)
    bands = [(-0.4, "#6d5a4a"), (0.3, "#4f4440"), (1.0, "#65534a"), (1.35, "#8b8a68"), (1.8, "#a06a4a"), (2.6, "#ab6442"), (3.2, "#9c553b"), (3.7, "#b87552"), (4.0, "#a65c40"), (4.35, "#e2c899"), (4.8, "#e9d7ae"), (5.4, "#cfc09a")]
    high = [(h_ * 0.74, c) for h_, c in bands]
    colour = np.stack([np.interp(z / 0.74 + n * 0.2, [b[0] for b in bands], [tone_[i] for tone_ in ([int(b[1][k : k + 2], 16) / 255 for k in (1, 3, 5)] for b in bands)]) for i in range(3)], -1)
    colour = paint(
        "#000000", (colour, np.ones_like(X)), ("#c79a6a", step(0.1, 0.5, n) * 0.25), ("#7c8450", step(3.55, 3.8, z) * step(-0.05, 0.2, n) * 0.85),
        ("#4f6a38", step(3.6, 3.8, z) * step(0.32, 0.4, noise(X * 3, Y * 3, 44))), ("#3f8a80", wet), ("#8a9a5a", step(0.62, 0.45, water) * (1 - wet) * 0.6), ("#a08f5c", outside), (GRASS, outside * step(rim - 1.0, rim - 0.2, R) * 0.8), ("#4f6a38", scrub),
    )
    ground(z, skin("grand canyon", z, colour, np.where(wet > 0.5, 0.15, 0.94), high, (0.78, 0.6), wiggle=0.05, keep=outside), 4950, 190)
    finish("grand-canyon")


def forest(z, where, seed=8, high=0.17, size=4.0):
    """Covers part of a height picture with tree tops. Returns the new heights and a shade for each tree."""
    one, two, who = cells(X * size, Y * size, seed)
    return z + where * step(0.75, 0.1, one) * high, who


def white_water():
    return M.surface("falling water", "#f2f8fa", 0.45, pattern="thatch", scale=2.6, second="#c4dde6", vary=0.08, bump=0.6, wear=0)


def spray():
    return M.surface("spray", "#f4f8fa", 0.95, pattern="plain", vary=0.08, bump=0, wear=0)


def curtain(points, top, bottom, out=(0, -1), seed=0, rows=5, throw=0.35):
    """Falling water: it leaves the lip level, then drops and spreads. points run along the lip."""
    rnd = random.Random(seed)
    verts, faces = [], []
    n = len(points)
    push = [rnd.uniform(-0.07, 0.1) for _ in points]
    for j in range(rows + 1):
        t = j / rows
        for i, (x, y) in enumerate(points):
            o = throw * math.sqrt(t) + push[i] * (0.3 + t)
            verts.append((x + out[0] * o, y + out[1] * o, top + (bottom - top) * t))
    for j in range(rows):
        for i in range(n - 1):
            a = j * n + i
            faces.append((a, a + n, a + n + 1, a + 1))
    towards(custom(verts, faces, white_water(), smooth=True), (*out, 0.2))


def yellowstone():
    # https://en.wikipedia.org/wiki/Grand_Prismatic_Spring and https://en.wikipedia.org/wiki/Old_Faithful: a deep
    # blue pool ringed by bands of heat-loving life, and a geyser on its pale mound among lodgepole pines.
    px, py = -1.5, -1.5
    d = np.hypot((X - px) * 0.92, Y - py)
    a = np.arctan2(Y - py, X - px)
    ray = fbm(np.cos(a) * 5, np.sin(a) * 5 + d * 0.15, 3, 4)
    q = d / 3.3 + noise(np.cos(a) * 1.5, np.sin(a) * 1.5, 4) * 0.07
    n = fbm(X * 1.2, Y * 1.2, 5, 5)
    z = 0.45 + 0.16 * n + step(3, 8, Y + X * 0.2) * 0.7
    mound = np.hypot(X - 3.6, Y - 1.6)
    z += 0.95 * np.exp(-((mound / 1.25) ** 2)) + 0.1 * np.exp(-((mound / 2.4) ** 2))
    z = lerp(0.46, z, step(1.15, 1.9, q))
    rim = np.exp(-(((q - 1.0) / 0.07) ** 2)) * 0.07
    z += rim - step(1.0, 0.9, q) * 0.1
    stream, t = lines(X + noise(X, Y, 7) * 0.4, Y, [(-1.0, -4.4), (0.6, -6.0), (1.0, -8.5)])
    run = step(0.6, 0.3, stream) * step(1.0, 1.2, q)
    woods = step(0.15, 0.4, n * 0.5 + step(2.0, 5.2, Y + np.abs(X) * 0.5 - 0.5) * 1.1) * step(2.2, 2.8, mound) * step(1.7, 2.0, q)
    z = apron(z, 7.9, 0.6, 0.4)
    k = q + ray * 0.09 * step(0.7, 1.2, q)
    colour = paint(
        "#d9cfb8", ("#c4b392", step(-0.1, 0.5, n)), ("#7f9150", step(4.3, 6.2, np.hypot(X - px, Y - py) + n) * (1 - step(2.6, 1.8, mound))), (GRASS, step(6.4, 7.6, R + n)),
        ("#5f7a3e", woods * 0.8), ("#e4ddcf", step(2.0, 0.6, mound + n * 0.5)), ("#b57a48", step(0.32, 0.5, noise(np.cos(np.arctan2(Y - 1.6, X - 3.6)) * 4, np.sin(np.arctan2(Y - 1.6, X - 3.6)) * 4, 9)) * step(2.6, 1.6, mound) * step(0.3, 0.8, mound) * 0.8),
        ("#a8552a", step(1.75, 1.3, k + ray * 0.25)), ("#c8702c", step(1.42, 1.18, k)), ("#d99a2e", step(1.16, 1.02, k)), ("#d8c64a", step(1.0, 0.92, k)),
        ("#7fb04a", step(0.90, 0.82, k)), ("#2f9e8f", step(0.80, 0.70, k)), ("#1c76a8", step(0.66, 0.48, k)), ("#0f4f93", step(0.45, 0.1, k)), ("#b0602c", run * 0.9),
    )
    shine = np.where((q < 0.97) | (run > 0.5), 0.12, 0.93)
    ground(z, skin("yellowstone", z, colour, shine, shade=0.4), 1900, 120)
    # Old Faithful at full height.
    lathe([(0.2, 0), (0.17, 1.2), (0.26, 2.4), (0.44, 3.4), (0.34, 4.2), (0, 4.6)], white_water(), sides=9, at=(3.6, 1.6, 1.3))
    billow([(3.6, 1.6, 5.0, 0.5), (3.85, 1.7, 5.5, 0.62), (4.3, 1.8, 5.95, 0.66), (4.85, 1.95, 6.25, 0.55), (5.4, 2.05, 6.4, 0.36), (3.3, 1.5, 5.2, 0.34)], spray(), 420, 2)
    billow([(3.6, 1.35, 1.5, 0.35), (3.95, 1.5, 1.45, 0.3), (3.25, 1.5, 1.45, 0.3)], spray(), 120, 6)
    rnd = random.Random(2)
    pine = M.surface("lodgepole pine", "#3f6132", 0.95, pattern="hammered", scale=5, vary=0.7, bump=0.8, wear=0.7)
    made = 0
    while made < 50:
        x, y = rnd.uniform(-7.2, 7.2), rnd.uniform(-7.2, 7.2)
        if math.hypot(x, y) > 7.1 or sample(woods, x, y) < 0.6:
            continue
        made += 1
        h, zz = rnd.uniform(1.0, 1.7), float(sample(z, x, y))
        lathe([(0.0, h * 0.16), (0.36, h * 0.2), (0.13, h * 0.55), (0.25, h * 0.55), (0, h)], pine, sides=6, at=(x, y, zz - 0.12), smooth=False)
    finish("yellowstone")


def victoria_falls():
    # https://en.wikipedia.org/wiki/Victoria_Falls: the wide Zambezi drops off a level edge, split by islands, into a
    # long narrow chasm. The water leaves by one gap in the facing cliff, which the spray keeps green with rainforest.
    lip = 0.6 + 0.22 * noise(X * 0.8, X * 0 + 3, 3)
    n = fbm(X * 1.1, Y * 1.1, 5, 5)
    upper = step(lip - 0.12, lip + 0.12, Y)
    gap, t = lines(X + noise(X * 0.7, Y * 0.7, 6) * 0.5, Y, [(1.6, -1.0), (1.8, -3.0), (-0.9, -4.6), (-0.4, -6.4), (0.6, -9)])
    front = step(-1.35, -1.65, Y + 0.18 * noise(X, X * 0, 8)) * step(0.55, 0.85, gap)
    side = step(5.7, 6.0, np.abs(X + 0.2) + 0.2 * noise(Y, Y * 0 + 2, 4))
    z = np.full_like(X, 0.12)
    z = np.maximum(z, front * (2.35 + n * 0.25))
    z = np.maximum(z, side * step(-1.6, -1.3, Y) * lerp(2.5, 4.1, step(-1.2, 1.2, Y)))
    z = np.maximum(z, upper * 3.75)
    bank = step(5.2, 5.9, np.abs(X + 0.1 * Y) + n * 0.7) * upper
    islands = np.zeros_like(X)
    spots = [(-3.3, 1.1, 0.75), (0.7, 1.0, 0.95), (3.6, 0.95, 0.6), (-1.7, 3.2, 1.0), (2.3, 3.6, 1.25), (-3.6, 4.5, 0.8)]
    for x, y, r in spots:
        islands = np.maximum(islands, step(1.0, 0.7, np.hypot((X - x) / r, (Y - y) / (r * 1.25)) + n * 0.25))
    green = np.maximum(np.maximum(bank, islands * upper), np.maximum(front, side * step(2, 2.3, z)))
    z += np.maximum(bank, islands * upper) * 0.22
    z, who = forest(z, green * step(-0.35, -0.1, n), 6, 0.3, 2.9)
    river = upper * (1 - green)
    z += river * 0.03 * fbm(X * 3, Y * 1.2, 9, 3)
    rim = 7.9 + 0.5 * fbm(np.cos(A) * 1.6, np.sin(A) * 1.6, 5, 3)
    edge = step(rim - 1.5, rim, R)
    low = step(0.9, 0.5, z)
    z = lerp(z, -0.55, edge)
    foam = step(0.1, 0.6, noise(X * 2.2, Y * 2.2, 12) + step(-1.4, 0.4, Y) * step(0.9, 0.1, Y) * 1.2)
    colour = paint(
        "#7d7a4a", ("#4f7a35", green), ("#33592a", green * who), ("#8a9a55", green * step(0.8, 1, who) * 0.7),
        ("#4f8f8f", river), ("#7db3ae", river * step(0, 0.5, noise(X * 1.5, Y * 0.7, 14)) * 0.6), ("#eef6f7", river * step(0.75, 0.1, Y - lip) * 0.9),
        ("#3b8079", low), ("#eaf3f3", low * foam * 0.8), ("#6d8b45", step(0.25, 0.6, edge) * (1 - low)),
    )
    layers = [(0, "#4b3f36"), (0.8, "#63503f"), (2.0, "#7a604a"), (3.0, "#6c5442"), (3.8, "#84694f")]
    keep = np.maximum(step(rim - 1.4, rim - 1.0, R), blur(green, 0.05)) * (1 - low)
    ground(z, skin("victoria falls", z, colour, np.where(river + low > 0.5, 0.16, 0.93), layers, (0.7, 0.5), keep=keep), 3700, 190)
    for i, (x0, x1) in enumerate(((-5.6, -3.85), (-2.75, -0.05), (1.45, 3.15), (4.05, 5.65))):
        k = max(5, round((x1 - x0) / 0.17))
        xs = [x0 + (x1 - x0) * j / k for j in range(k + 1)]
        curtain([(x, float(0.62 + 0.22 * noise(np.array([x * 0.8]), np.array([3.0]), 3)[0])) for x in xs], 3.86, 0.1, seed=i, rows=4, throw=0.3)
    rnd = random.Random(5)
    billow([(-5.0 + i * 0.83, -0.2 + rnd.uniform(-0.2, 0.1), rnd.uniform(0.25, 0.75), rnd.uniform(0.36, 0.6)) for i in range(13)], spray(), 520, 3)
    finish("victoria-falls")


def angel_falls():
    # https://en.wikipedia.org/wiki/Angel_Falls and https://en.wikipedia.org/wiki/Tepui: a sheer table of layered
    # sandstone over the forest, with one thread of water that turns to mist before it reaches the foot.
    n = fbm(X * 0.55, Y * 0.55, 3, 5)
    cx, cy = X, Y - 1.2
    d = ((np.abs(cx) / 5.2) ** 2.6 + (np.abs(cy) / 4.0) ** 2.6) ** (1 / 2.6)
    d = d + n * 0.2 + np.exp(-((X / 1.15) ** 2)) * step(0, -3, cy) * 0.24
    crack = fbm(X * 1.5, Y * 1.5, 7, 4, True)
    d = d + (0.55 - crack) * 0.1
    wall = step(1.0, 0.86, d)
    top = 9.2 + n * 0.7 - (1 - crack) * 0.6 * step(0.5, 0.9, d)
    talus = 3.3 * step(1.55, 0.9, d) + 0.5 + fbm(X * 0.9, Y * 0.9, 9, 4) * 0.5
    ledge = step(1.1, 1.0, d) * 1.3
    z = lerp(talus + ledge, top, wall)
    river, t = lines(X + noise(X * 0.8, Y * 0.8, 11) * 0.5, Y, [(0, -3.0), (0.1, -4.6), (-0.7, -6.0), (-0.2, -8.6)])
    wet = step(0.5, 0.25, river) * step(1.05, 1.15, d)
    z = lerp(z, blur(z, 0.4) - 0.18, wet)
    trees = step(1.02, 1.1, d) * (1 - step(0.75, 0.45, river) * step(1.05, 1.15, d))
    z, who = forest(z, trees, 5, 0.3, 3.2)
    moss = wall * step(0.75, 0.6, d + noise(X * 1.7, Y * 1.7, 12) * 0.2)
    z += moss * step(0.6, 0.1, cells(X * 5, Y * 5, 4)[0]) * 0.1
    z = apron(z, 8.0, 0.9)
    colour = paint(
        "#8f7a66", ("#b3927a", step(0, 0.6, noise(X * 2, Y * 2, 13))), ("#5e7f3c", moss), ("#3f6a30", trees), ("#2c4f26", trees * who), ("#7c9a48", trees * step(0.8, 1, who) * 0.6),
        ("#5d8f86", wet), ("#f0f6f6", wet * step(0.0, 0.5, noise(X * 3, Y * 3, 15) + step(-6, -4.4, Y))),
    )
    layers = [(2.4, "#6b5346"), (3.6, "#a57a62"), (4.6, "#8a6a5a"), (5.6, "#b98e74"), (6.6, "#94705e"), (7.6, "#c49c80"), (8.6, "#8d6f5f"), (9.4, "#a98a74")]
    ground(z, skin("angel falls", z, colour, np.where(wet > 0.5, 0.2, 0.94), layers, (0.6, 0.4), keep=trees), 4350, 190)
    lip = max(-float(y) for y in np.linspace(-4.2, 0, 200) if sample(z, 0.0, y) > 8.0)
    lip = -lip
    # The water keeps just clear of the rock all the way down.
    ys = np.linspace(lip, -5.5, 300)
    under = np.maximum.accumulate(np.max([sample(z, np.full(300, x), ys) for x in (-0.3, 0.0, 0.3)], axis=0)[::-1])[::-1]
    foot = 3.3
    verts, faces = [], []
    rows = 14
    for j in range(rows + 1):
        h = lerp(float(sample(z, 0, lip + 0.1)) + 0.07, foot, j / rows)
        y = float(ys[np.argmax(under <= max(h - 0.05, foot + 0.2))]) - 0.12 - 0.1 * math.sqrt(j / rows)
        w = 0.2 + 0.16 * j / rows
        verts += [(-w, y + 0.06, h), (0.02 + 0.05 * math.sin(j), y - 0.05, h), (w, y + 0.06, h)]
    for j in range(rows):
        for i in range(2):
            a = j * 3 + i
            faces.append((a, a + 3, a + 4, a + 1))
    towards(custom(verts, faces, white_water(), smooth=True), (0, -1, 0.2))
    y = verts[-2][1]
    billow([(0.0, y - 0.1, foot + 0.1, 0.5), (0.45, y - 0.25, foot - 0.2, 0.42), (-0.5, y - 0.2, foot - 0.15, 0.42), (0.1, y, foot + 0.75, 0.34)], spray(), 300, 1)
    finish("angel-falls")


def cactus(x, y, z, h, turn):
    green = M.surface("giant cactus", "#6d8a4a", 0.9, pattern="planks", scale=9, vary=0.3, bump=0.8)
    c, s = math.cos(turn), math.sin(turn)
    tube([(x, y, z - 0.2), (x, y, z + h * 0.9), (x, y, z + h)], [0.1, 0.095, 0.04], green, sides=6)
    for k, up in ((1, 0.35), (-1, 0.5)):
        ax, ay = x + c * 0.24 * k, y + s * 0.24 * k
        tube([(x, y, z + h * up), (ax, ay, z + h * (up + 0.08)), (ax, ay, z + h * (up + 0.42))], [0.06, 0.07, 0.04], green, sides=5)


def uyuni():
    # https://en.wikipedia.org/wiki/Salar_de_Uyuni: a perfectly level white crust cracked into polygons, a film of
    # water that mirrors the sky, salt raked into heaps, the cactus island Incahuasi and Tunupa volcano on the shore.
    n = fbm(X * 0.8, Y * 0.8, 3, 5)
    one, two, who = cells(X * 0.95 + noise(X * 2, Y * 2, 5) * 0.06, Y * 0.95, 11)
    ridge = step(0.13, 0.02, two - one)
    pool = step(0.05, 0.3, noise(X * 0.33 + 3.1, Y * 0.42, 21) + 0.55 - np.hypot((X + 2.6) / 4.2, (Y + 3.4) / 2.8) * 0.6)
    z = 0.32 + ridge * 0.09 * (1 - pool) - pool * 0.05
    isle = np.hypot((X - 3.4) / 1.9, (Y + 1.2) / 1.25) + noise(X * 1.3, Y * 1.3, 8) * 0.2
    rock = step(1.0, 0.85, isle)
    z += step(1.05, 0.2, isle) * 1.25 + rock * fbm(X * 2.4, Y * 2.4, 9, 4, True) * 0.45
    vol = np.hypot((X + 1.6) * 0.8, Y - 5.1)
    cone = 4.6 - vol * 1.45 + (fbm(X * 1.1, Y * 1.1, 14, 5, True) - 0.5) * 1.1 * step(0, 1, vol)
    z = np.maximum(z, np.minimum(cone, 3.9))
    hill = step(0.4, 0.75, cone)
    rim = 7.9 + 0.35 * fbm(np.cos(A) * 1.6, np.sin(A) * 1.6, 5, 3)
    z = lerp(z, -0.5, step(rim - 0.9 - hill * 1.2, rim, R))
    colour = paint(
        "#efeeea", ("#dfe2e4", step(-0.2, 0.5, n)), ("#f1eee6", (who > 0.6) * 0.6), ("#ffffff", ridge), ("#c9c0b0", step(0.03, 0.0, two - one) * 0.5),
        ("#8fbcd8", pool), ("#c3dbe8", pool * step(0, 0.6, noise(X * 0.7, Y * 1.6, 23))), ("#7a6350", rock), ("#9a8463", rock * step(0.4, 0.7, fbm(X * 2.4, Y * 2.4, 9, 4, True))),
        ("#8d6a55", hill), ("#b0805c", hill * step(0, 0.4, noise(X * 1.4, Y * 1.4, 25))), ("#8f8a5a", hill * step(1.6, 0.8, z + n)), ("#f4f7fa", hill * step(3.0, 3.6, z + n * 0.9)),
        ("#b9ad84", step(rim - 0.6, rim - 0.2, R)),
    )
    ground(z, skin("uyuni", z, colour, np.where(pool > 0.5, 0.06, 0.8), grain=0.5, shade=0.35), 3500, 170)
    salt = M.surface("raked salt", "#f7f6f2", 0.8, scale=4, vary=0.1, bump=0.5, wear=0)
    for i in range(3):
        for j in range(4):
            x, y = -5.6 + i * 1.15 + j * 0.25, 1.9 - j * 0.95
            lathe([(0.42, -0.15), (0.36, 0.12), (0, 0.62)], salt, sides=9, at=(x, y, 0.3))
    for x, y, h, t in ((3.0, -1.5, 1.3, 0.4), (3.9, -0.9, 1.1, 1.8), (2.4, -0.9, 0.9, 2.6), (4.3, -1.7, 0.9, 0.9), (3.4, -0.6, 1.2, 2.2), (3.6, -2.0, 0.8, 0.1), (4.8, -1.0, 0.75, 1.2)):
        cactus(x, y, float(sample(z, x, y)), h, t)
    finish("uyuni")


def giants_causeway():
    # https://en.wikipedia.org/wiki/Giant%27s_Causeway: mostly six-sided basalt columns that step down from the foot
    # of a green cliff into the sea, with taller stands of them such as the Organ in the cliff face.
    n = fbm(X * 0.8, Y * 0.8, 3, 5)
    back = Y - 2.4 + n * 1.1 - np.abs(X) * 0.06
    cliff = step(-0.1, 1.0, back)
    z = 0.12 + cliff * (4.4 + n * 0.7 + 0.35 * step(1, 4, back)) + step(-1.5, 0, back) * 0.7
    z += (fbm(X * 1.6, Y * 0.5, 7, 4, True) - 0.5) * 0.7 * cliff * step(2.0, 0.6, back)
    sea = step(-4.4, -5.0, Y + n * 0.8 + np.abs(X) * -0.05)
    z = z - sea * 0.05
    z = apron(z, 8.0, 1.5, 0.4)
    foam = step(0.35, 0.7, fbm(X * 1.6, Y * 1.6, 12, 4, True))
    green = step(3.6, 4.2, z + n * 0.5)
    colour = paint("#6b675c", ("#8a8468", step(0, 0.5, n)), ("#5f7d3a", green), ("#77904a", green * step(0, 0.4, noise(X * 1.7, Y * 1.7, 15))), ("#7d8f4c", step(-0.6, 0.4, back) * (1 - green) * 0.7),
                   ("#2f6f7c", sea), ("#dcecec", sea * foam * 0.85), (GRASS, step(6.9, 7.7, R) * (1 - sea) * 0.8))
    layers = [(0, "#4c463f"), (1.6, "#5a5148"), (2.4, "#7d4a38"), (2.7, "#564d45"), (4.2, "#645b4f"), (5, "#77704f")]
    ground(z, skin("causeway", z, colour, np.where(sea > 0.5, 0.15, 0.93), layers, (0.6, 0.4)), 1400, 130)
    tops = [M.surface(f"column top {c}", c, 0.8, scale=3, vary=0.35, bump=0.5, wear=0.9) for c in ("#8b8373", "#7a7468", "#9c8f74")]
    wet = M.surface("wet column", "#3d3c3a", 0.35, scale=3, vary=0.3, bump=0.4, wear=0.5)
    flank = M.surface("column side", "#5a544c", 0.85, pattern="planks", scale=5, vary=0.35, bump=0.4, wear=0.9)
    s, rnd = 0.34, random.Random(7)
    high, spot = {}, {}
    for q in range(-14, 15):
        for r in range(-20, 21):
            x, y = s * 1.5 * q, s * math.sqrt(3) * (r + q / 2)
            reach = 4.9 - abs(y + 1.5) * 0.35 + float(noise(np.array([y]), np.array([2.0]), 9)[0]) * 1.0
            if not (-6.4 < y < 3.0 and abs(x - 0.3) < reach):
                continue
            level = 0.3 + step(-6.2, 1.2, y) * 1.7 + 0.5 * float(noise(np.array([x * 0.6]), np.array([y * 0.6]), 4)[0])
            level += 1.9 * math.exp(-((x + 2.0) ** 2 + (y + 0.3) ** 2) / 1.6) + 1.3 * math.exp(-((x - 2.7) ** 2 + (y + 2.0) ** 2) / 1.1)
            if y > 1.2:
                level += (y - 1.2) * 1.7
            high[q, r] = max(0.2, round((level + rnd.uniform(-0.16, 0.16)) / 0.14) * 0.14)
            spot[q, r] = (x, y)
    corner = [(s * math.cos(k * math.pi / 3), s * math.sin(k * math.pi / 3)) for k in range(6)]
    beside = [(1, 0), (0, 1), (-1, 1), (-1, 0), (0, -1), (1, -1)]
    caps, sides, ways = {}, ([], []), []
    for key, h in high.items():
        x, y = spot[key]
        mat = wet if h < 0.55 else tops[rnd.randrange(3)]
        vs, fs = caps.setdefault(mat.name, (mat, ([], [])))[1]
        b = len(vs)
        vs += [(x + cx * 0.95, y + cy * 0.95, h) for cx, cy in corner]
        fs.append(tuple(range(b, b + 6)))
        for k, (dq, dr) in enumerate(beside):
            other = high.get((key[0] + dq, key[1] + dr), -0.3)
            if other < h - 0.01:
                (ax, ay), (bx, by) = corner[k], corner[(k + 1) % 6]
                b = len(sides[0])
                sides[0].extend([(x + ax, y + ay, other), (x + bx, y + by, other), (x + bx * 0.95, y + by * 0.95, h), (x + ax * 0.95, y + ay * 0.95, h)])
                sides[1].append((b, b + 1, b + 2, b + 3))
                ways.append((ax + bx, ay + by, 0))
    for mat, (vs, fs) in caps.values():
        towards(custom(vs, fs, mat), (0, 0, 1))
    walls = custom(*sides, flank)
    # Each side looks away from the middle of its own column.
    for p, out in zip(walls.data.polygons, ways):
        if p.normal.dot(V(out)) < 0:
            p.flip()
    walls.data.update()
    finish("giants-causeway")


def pamukkale():
    # https://en.wikipedia.org/wiki/Pamukkale: white shelves of travertine, each holding a warm blue pool behind its
    # rim, down a hillside. The columns on top are the ruins of Hierapolis.
    lobes = blur(cells(X * 0.62 + noise(X * 0.5, Y * 0.5, 4) * 0.5, Y * 0.62, 9)[0], 0.3)
    s = (Y + 6.6) / 10.6 - np.abs(X - 0.3) ** 2 * 0.006
    count = 8
    f = np.clip(s, 0, 1) * count + (0.45 - lobes) * 1.9 * step(0, 0.1, s) * step(1.05, 0.95, s) + noise(X * 0.4, Y * 0.4, 6) * 0.6
    f = np.clip(f, 0, count)
    level, part = np.floor(f), f - np.floor(f)
    rise = 0.62
    z = 0.3 + (level + step(0.84, 1.0, part)) * rise
    rim = step(0.0, 0.05, part) * step(0.2, 0.1, part)
    inside = step(0.1, 0.17, part) * step(0.86, 0.78, part) * (level >= 0) * (level < count)
    z += rim * 0.1 * (level > 0) - inside * 0.05
    plateau = step(count - 0.05, count, f)
    n = fbm(X * 1.2, Y * 1.2, 15, 5)
    z += plateau * n * 0.15
    dry = step(4.2, 5.2, np.abs(X - 0.2) + n * 1.2 - (Y + 6) * 0.05)
    slope = 0.35 + np.clip(s, 0, 1.0) * count * rise + n * 0.4
    z = lerp(z, slope, dry)
    z = apron(z, 8.0, 1.0, 0.4)
    full = inside * (1 - dry) * (cells(X * 0.62 + noise(X * 0.5, Y * 0.5, 4) * 0.5, Y * 0.62, 9)[2] > 0.12)
    land = np.maximum(dry, plateau)
    colour = paint(
        "#f3f0ea", ("#dcd6cb", step(0, 0.5, noise(X * 2.5, Y * 2.5, 17)) * 0.6), ("#d9c3a0", step(0.45, 0.62, noise(X * 1.1, Y * 0.5, 18)) * 0.6),
        ("#6fc3d6", full), ("#3fa3c4", full * step(0.35, 0.7, part) * 0.8), ("#9a9a5c", land), ("#7c8c48", land * step(0, 0.4, n)), ("#b8a878", land * step(0.15, 0.5, noise(X * 1.6, Y * 1.6, 19)) * 0.6),
        (GRASS, step(6.9, 7.7, R) * dry * 0.8),
    )
    layers = [(0, "#ded6c8"), (2, "#f4f1ec"), (6, "#ebe5da")]
    ground(z, skin("pamukkale", z, colour, np.where(full > 0.5, 0.08, 0.8), layers, (0.6, 0.4), shade=0.45, keep=land), 4350, 200)
    marble = M.stone("#d9ceb6", 3)
    g = min(float(sample(z, x, 5.0)) for x in (-2.4, -1.4, -0.4))
    for x, h in ((-2.4, 1.5), (-1.4, 1.5), (-0.4, 1.5), (0.6, 0.7), (1.6, 1.1)):
        lathe([(0.17, -0.3), (0.17, 0.2), (0.12, 0.24), (0.11, h), (0.18, h + 0.08), (0.18, h + 0.14), (0, h + 0.14)], marble, sides=7, at=(x, 5.0, g), smooth=False)
    box((2.5, 0.36, 0.24), (-1.4, 5.0, g + 1.75), marble, bevel=0)
    for x, y, t in ((2.7, 4.7, 30), (0.9, 4.5, 70), (3.2, 5.5, 10)):
        box((0.6, 0.35, 0.3), (x, y, float(sample(z, x, y)) + 0.1), marble, turn=(0, 0, t), bevel=0)
    finish("pamukkale")


def table_mountain():
    # https://en.wikipedia.org/wiki/Table_Mountain: a level top about 3 km wide over sheer sandstone, split by
    # Platteklip Gorge, with Devil's Peak on one side, Lion's Head on the other and the "tablecloth" of cloud.
    n = fbm(X * 0.7, Y * 0.7, 3, 5)
    flute = fbm(X * 1.5, Y * 1.5, 6, 4, True)
    d = ((np.abs(X - 0.3) / 3.7) ** 4 + (np.abs(Y - 1.3) / 2.3) ** 4) ** 0.25
    d = d + (0.55 - flute) * 0.16 + n * 0.08
    gorge = np.exp(-(((X - 0.5 - (Y + 1) * 0.15) / 0.3) ** 2)) * step(1.6, -0.3, Y)
    d = d + gorge * 0.3
    foot = 3.7 - np.maximum(d - 0.95, 0) * 3.3 + (flute - 0.55) * 0.5
    z = lerp(np.maximum(foot, 0.4), 6.3 + n * 0.12, step(1.0, 0.86, d))
    devil = np.hypot(X + 4.7, (Y - 0.2) * 0.8)
    z = np.maximum(z, 5.9 - devil * 1.9 + (flute - 0.5) * 0.9 * step(0, 1, devil))
    lion = np.hypot(X - 5.4, Y + 2.0)
    z = np.maximum(z, np.maximum(3.0 - lion * 1.35, step(0.62, 0.4, lion) * 3.7))
    hill = lines(X, Y, [(5.2, -2.6), (3.6, -5.4)])[0]
    z = np.maximum(z, 1.7 - hill * 0.95)
    z = z + fbm(X * 2.4, Y * 2.4, 9, 4) * 0.12
    z = apron(z, 8.1, 1.35, 0.35)
    up = facing(blur(z, 0.08))[..., 2]
    green = step(4.3, 3.6, z + n * 0.8)
    trees = green * step(1.9, 1.3, z + n) * step(-0.15, 0.15, noise(X * 0.9, Y * 0.9, 12))
    z, who = forest(z, trees * step(7.4, 7.0, R), 5, 0.16, 4)
    colour = paint(
        "#8c8574", ("#6f7a4a", step(5.6, 6.0, z) * step(-0.4, 0.1, noise(X * 2, Y * 2, 14))), ("#768a48", green), ("#92935a", green * step(0, 0.5, noise(X * 1.5, Y * 1.5, 16)) * 0.7),
        ("#8f897b", step(0.62, 0.45, up)), ("#49682f", trees), ("#35522a", trees * who), (GRASS, step(0.6, 0.2, z) * 0.7),
    )
    layers = [(1.5, "#77715a"), (3.4, "#8b8272"), (4.0, "#a39a89"), (4.6, "#7f786b"), (5.2, "#aba291"), (5.8, "#8a8274"), (6.4, "#b0a793")]
    ground(z, skin("table mountain", z, colour, 0.94, layers, (0.55, 0.36), wiggle=0.12, keep=step(3.0, 2.4, z)), 4200, 190)
    # The cloud lies on the top and pours over the front edge.
    rnd = random.Random(8)
    puffs = []
    for i in range(16):
        x, y = -2.9 + (i % 8) * 0.5 + rnd.uniform(-0.15, 0.15), 1.9 - (i // 8) * 1.3 + rnd.uniform(-0.45, 0.45)
        puffs.append((x, y, 6.35 + rnd.uniform(0, 0.25), rnd.uniform(0.5, 0.95) * (1 - 0.05 * (i % 8))))
    # It spills through the dips in the edge in tongues of different lengths.
    for x, far in ((-2.6, 0.9), (-1.9, 0.35), (-1.3, 1.2), (-0.6, 0.6), (0.2, 1.5)):
        for k in range(3):
            puffs.append((x + rnd.uniform(-0.1, 0.1), -0.35 - k * 0.18 - far * k * 0.1, 6.2 - far * k * 0.5, 0.5 - k * 0.1))
    billow(puffs, spray(), 700, 4)
    finish("table-mountain")


def vatnajokull():
    # https://en.wikipedia.org/wiki/Vatnaj%C3%B6kull and https://en.wikipedia.org/wiki/J%C3%B6kuls%C3%A1rl%C3%B3n: a broad
    # dome of ice over volcanoes, tongues of it squeezing between black ridges, and a lagoon of blue icebergs.
    n = fbm(X * 0.7, Y * 0.7, 3, 5)
    dome = 5.0 - np.hypot(X * 0.72, (Y - 2.2) * 0.95) ** 1.6 * 0.27 + n * 0.25
    z = np.maximum(dome, 0.5)
    ridges = np.zeros_like(X)
    for path, h in (([(-1.9, 0.0), (-3.2, -2.4), (-3.4, -4.9)], 5.0), ([(1.9, 0.1), (3.0, -2.2), (3.6, -4.7)], 5.2), ([(-5.0, 1.4), (-6.6, -0.6)], 3.9), ([(5.0, 1.2), (6.7, -0.4)], 3.9)):
        far, t = lines(X + noise(X, Y, 7) * 0.3, Y, path)
        r = h - t * h * 0.55 - far * 1.45 + (fbm(X * 1.3, Y * 1.3, 8, 5, True) - 0.5) * 1.7
        ridges = np.maximum(ridges, step(-0.05, 0.12, r - z))
        z = np.maximum(z, r)
    # Three tongues reach the front.
    ice = 1 - ridges
    for path, w in (([(0, 0), (0.1, -2.4), (-0.2, -4.4)], 1.7), ([(-3.8, 1), (-5.1, -1.8), (-5.2, -4.0)], 1.0), ([(3.9, 1), (5.2, -1.6), (5.4, -3.8)], 1.0)):
        far, t = lines(X, Y, path)
        tongue = lerp(3.6, 0.95, t) - (far / w) ** 2 * 0.7
        z = np.where(ridges < 0.5, np.maximum(z, tongue), z)
    bare = step(0.85, 0.6, z) * ice
    crack = fbm(X * 0.9 + noise(X, Y, 11) * 0.3, Y * 3.0, 12, 4, True)
    split = ice * (1 - bare) * step(4.2, 2.4, z)
    z += split * (crack - 0.5) * 0.45
    vent = np.hypot(X - 1.9, (Y - 2.9) * 1.1)
    z += np.exp(-(((vent - 0.85) / 0.3) ** 2)) * 0.25 - step(0.85, 0.3, vent) * 0.8
    lagoon = step(1.0, 0.92, np.hypot(X / 3.6, (Y + 5.7) / 1.35) + n * 0.25)
    z = lerp(z, 0.3, lagoon)
    z += bare * (1 - lagoon) * 0.1 * n
    z = apron(z, 8.0, 0.95, 0.4)
    ash = step(1.9, 0.7, vent + n * 0.9) * step(0.2, 0.4, vent)
    colour = paint(
        "#f2f6f9", ("#d5e4ee", step(0, 0.5, n) * 0.7), ("#a9d0e4", split * step(0.45, 0.8, crack) * 0.9), ("#5fa3c8", split * step(0.75, 0.95, crack) * 0.8),
        ("#4b4a4c", split * step(0.35, 0.5, noise(X * 2.0, Y * 0.3, 13)) * 0.45), ("#4a4543", ridges), ("#6c655c", ridges * step(0, 0.5, noise(X * 2, Y * 2, 14))), ("#68703f", ridges * step(1.6, 0.9, z + n)),
        ("#f2f6f9", ridges * step(0.75, 0.9, facing(blur(z, 0.1))[..., 2]) * step(2.0, 2.8, z)), ("#55504c", bare), ("#6f7a45", step(0.5, 0.1, z) * (1 - lagoon)), ("#5d5957", ash * 0.85),
        ("#3f93a5", step(0.4, 0.2, vent)), ("#3f8fa6", lagoon), ("#7cc0cc", lagoon * step(0, 0.5, noise(X, Y * 2, 16)) * 0.5),
    )
    ground(z, skin("vatnajokull", z, colour, np.where(lagoon > 0.5, 0.1, np.where(ice > 0.5, 0.55, 0.93)), shade=0.4), 4500, 180)
    berg = M.surface("iceberg", "#d9eef6", 0.35, pattern="hammered", scale=2, second="#8cc4de", vary=0.3, bump=0.5, wear=0.6)
    rnd = random.Random(4)
    for i in range(10):
        x, y = -2.6 + i * 0.58, -5.7 + rnd.uniform(-0.75, 0.6)
        r = rnd.uniform(0.18, 0.42)
        o = blob((r, r * 0.8, r * 0.9), (x, y, 0.38), berg, detail=1, rough=0.7, scale=1.4, seed=i)
        for p in o.data.polygons:
            p.use_smooth = False
    finish("vatnajokull")


def coral(x, y, z, kind, mat, s, rnd):
    if kind == 0:
        for k in range(5):
            a = k / 5 * math.tau + rnd.uniform(-0.3, 0.3)
            tube([(x, y, z - 0.1), (x + math.cos(a) * 0.2 * s, y + math.sin(a) * 0.2 * s, z + 0.3 * s), (x + math.cos(a) * 0.34 * s, y + math.sin(a) * 0.34 * s, z + rnd.uniform(0.5, 0.75) * s)], [0.09 * s, 0.075 * s, 0.03 * s], mat, sides=5)
    elif kind == 1:
        blob((0.42 * s, 0.4 * s, 0.32 * s), (x, y, z + 0.08 * s), mat, detail=2, rough=0.12, scale=3)
    else:
        lathe([(0.08 * s, -0.1), (0.07 * s, 0.25 * s), (0.5 * s, 0.36 * s), (0.52 * s, 0.42 * s), (0, 0.4 * s)], mat, sides=10, at=(x, y, z))


def great_barrier_reef():
    # https://en.wikipedia.org/wiki/Great_Barrier_Reef: rings and ribbons of reef in pale shallows, a coral cay, and
    # Heart Reef (https://en.wikipedia.org/wiki/Heart_Reef) in its own lagoon. Corals are drawn larger than life.
    wx, wy = X + noise(X * 0.6, Y * 0.6, 3) * 0.8, Y + noise(X * 0.6, Y * 0.6, 4) * 0.8
    reef = np.zeros_like(X)
    for path, w in (([(-6.4, -0.6), (-5.6, 2.8), (-3.0, 5.2), (0.6, 5.9), (3.6, 5.2)], 1.05), ([(5.6, 3.4), (6.6, 0.6), (5.6, -2.0)], 0.95), ([(-5.6, -3.0), (-3.4, -5.4), (-0.4, -6.2)], 0.95), ([(1.6, -5.6), (4.0, -4.6)], 0.9), ([(-2.2, 1.6), (0.2, 2.6)], 1.0)):
        reef = np.maximum(reef, step(w, w * 0.55, lines(wx, wy, path)[0]))
    hx, hy = (X - 2.1) / 1.45, (Y + 0.9) / 1.45
    heart = (hx * hx + hy * hy - 1) ** 3 - hx * hx * hy**3
    heart = step(0.05, -0.05, heart)
    around = step(3.0, 2.6, np.hypot(X - 2.1, Y + 0.9) + noise(X, Y, 6) * 0.25)
    reef = np.maximum(reef * step(1.5, 1.75, np.hypot(hx, hy)), heart)
    shallow = np.maximum(np.maximum(blur(reef, 0.7) * 1.7, around), step(3.4, 2.0, np.hypot(X + 2.0, Y + 1.8)))
    n = fbm(X * 1.6, Y * 1.6, 9, 5)
    cay = np.hypot((X + 2.8) / 2.0, (Y + 1.9) / 1.25) + noise(X, Y, 8) * 0.15
    sand = step(1.0, 0.8, cay)
    z = -0.5 + step(0.12, 0.35, shallow + n * 0.12) * 0.58
    z += reef * (0.1 + 0.1 * step(-0.2, 0.4, n)) + step(1.05, 0.3, cay) * 0.42
    z = lerp(z, -0.6, step(7.6, 7.9, R + n * 0.2))
    grass = step(0.6, 0.45, cay + n * 0.15)
    foam = step(0.12, 0.3, reef) * step(0.75, 0.45, reef) * step(0.0, 0.3, noise(X * 1.3, Y * 1.3, 20) + 0.3)
    lump = noise(X * 3.2, Y * 3.2, 21)
    colour = paint(
        "#2f9fae", ("#5cc6c4", step(0.35, 1.0, shallow + n * 0.3)), ("#9adfd0", step(0.9, 1.5, shallow + n * 0.5) * 0.8), ("#8f7f52", reef), ("#b39a5e", reef * step(0, 0.5, lump)), ("#6f6a3f", reef * step(0, -0.5, lump)),
        ("#a86a6a", reef * step(0.35, 0.6, noise(X * 2.2, Y * 2.2, 22)) * 0.7), ("#eefaf7", foam * 0.9), ("#b9e6d6", step(1.35, 1.0, cay) * (1 - reef)), ("#efe0b8", sand), ("#6f9440", grass),
    )
    ground(z, skin("reef", z, colour, np.where(shallow * (1 - reef) * (1 - sand) > 0.3, 0.12, 0.8), shade=0.35), 2300, 160)
    rnd = random.Random(12)
    tints = [M.surface(f"coral {c}", c, 0.8, pattern="hammered", scale=6, vary=0.25, bump=0.8, wear=0.8) for c in ("#d97a6c", "#c7657f", "#d9a04a", "#8c6bb0", "#7da35a", "#5f8fc0")]
    made = 0
    while made < 34:
        x, y = rnd.uniform(-7, 7), rnd.uniform(-7, 7)
        if sample(reef, x, y) < 0.9 or math.hypot(x - 2.1, y + 0.9) < 2.5 or math.hypot(x, y) < 2.4:
            continue
        coral(x, y, float(sample(z, x, y)), made % 3, tints[rnd.randrange(6)], rnd.uniform(0.75, 1.2), rnd)
        made += 1
    for x, y, h in ((-3.3, -1.7, 1.5), (-2.5, -1.4, 1.8), (-2.2, -2.0, 1.3)):
        g = float(sample(z, x, y))
        tube([(x, y, g - 0.2), (x + 0.12, y, g + h * 0.5), (x + 0.3, y, g + h)], [0.09, 0.07, 0.05], M.wood("#8a7252"), sides=5)
        leaves = M.leaves("#5c8a35")
        for k in range(7):
            a = k / 7 * math.tau
            c, s = math.cos(a), math.sin(a)
            tip = V((x + 0.3 + c * 0.7, y + s * 0.7, g + h - 0.15))
            mid = V((x + 0.3 + c * 0.38, y + s * 0.38, g + h + 0.16))
            side = V((-s, c, 0)) * 0.13
            custom([(x + 0.3, y, g + h), mid - side, tip, mid + side, mid - V((0, 0, 0.32))], [(0, 1, 2, 3), (0, 4, 1), (1, 4, 2), (2, 4, 3), (3, 4, 0)], leaves)
    # A green turtle crossing the shallows.
    shell, skin_ = M.surface("turtle shell", "#6d5a34", 0.5, pattern="scales", scale=5, vary=0.3), M.surface("turtle skin", "#8f8a5c", 0.7, scale=5)
    with group() as turtle:
        ball((0.32, 0.4, 0.16), (0, 0, 0.16), shell, detail=2)
        ball((0.1, 0.14, 0.08), (0, -0.48, 0.17), skin_, detail=1)
        for x, y, t in ((0.4, -0.22, 35), (-0.4, -0.22, -35), (0.28, 0.36, -40), (-0.28, 0.36, 40)):
            box((0.4, 0.15, 0.04), (x, y, 0.12), skin_, turn=(0, 0, t), bevel=0)
    moved(turtle.parts, (-0.2, -3.3, 0.08), 40)
    finish("great-barrier-reef")


def junk(x, y, turn, s):
    hull, sail = M.wood("#6b4327"), M.surface("junk sail", "#a8522f", 0.9, pattern="planks", scale=3, vary=0.25, bump=0.6)
    with group() as g:
        loft_ = [((0, -0.75, 0.24), 0.05, 0.05), ((0, -0.45, 0.13), 0.2, 0.17), ((0, 0.1, 0.1), 0.27, 0.2), ((0, 0.6, 0.18), 0.23, 0.22), ((0, 0.72, 0.24), 0.18, 0.2)]
        from kit import loft

        loft(loft_, hull, sides=8)
        box((0.34, 0.4, 0.2), (0, 0.42, 0.42), M.wood("#8a6038"), bevel=0)
        for y0, h, w in ((-0.32, 0.95, 0.42), (0.12, 1.25, 0.55)):
            tube([(0, y0, 0.2), (0, y0, 0.35 + h)], 0.025, hull, sides=4)
            plate([(-w * 0.45, 0), (w * 0.62, 0.05), (w * 0.7, h * 0.55), (w * 0.35, h * 0.95), (-w * 0.35, h * 0.8), (-w * 0.55, h * 0.4)], 0.03, sail, at=(0.02, y0, 0.36), across=(0.45, 0.9, 0), bevel=0)
    moved(g.parts, (x, y, 0), turn, s)


def ha_long_bay():
    # https://en.wikipedia.org/wiki/Ha_Long_Bay: sheer towers of grey limestone with jungle on top, a dark notch worn
    # by the tide round their feet, and wooden junks with ribbed sails.
    flute = fbm(X * 1.7, Y * 1.7, 5, 4, True)
    n = fbm(X * 0.9, Y * 0.9, 7, 4)
    z = np.full_like(X, -0.6)
    # The middle stays open, because ships can sail through.
    towers = [(-1.0, 4.5, 1.5, 6.8), (1.6, 5.0, 1.25, 5.2), (-4.1, 3.5, 1.35, 4.9), (4.6, 3.0, 1.45, 5.8), (-5.6, -0.2, 1.05, 3.8), (4.6, 0.2, 0.85, 3.3), (6.4, -0.9, 0.7, 2.5), (-3.9, -2.4, 0.95, 3.0), (4.0, -4.0, 0.95, 2.6), (-0.8, -5.4, 0.75, 1.9), (-5.6, -4.0, 0.7, 1.7), (3.6, 6.0, 0.9, 3.4), (-3.3, 6.2, 0.9, 3.2), (1.6, -3.7, 0.5, 1.2)]
    for i, (x, y, r, h) in enumerate(towers):
        t = i * 1.7
        u, v = (X - x) * math.cos(t) + (Y - y) * math.sin(t), -(X - x) * math.sin(t) + (Y - y) * math.cos(t)
        r *= 1.3
        d = np.hypot(u / r, v / (r * 0.78)) + (0.55 - flute) * 0.5 + n * 0.22
        shape = step(1.05, 0.78, d) * 0.5 + step(0.95, 0.1, d) * 0.5 + (flute - 0.55) * 0.12 * step(1, 0.8, d)
        z = np.maximum(z, -0.6 + (h + 0.6) * shape)
    up = facing(blur(z, 0.12))[..., 2]
    ledges = noise(X * 1.5, Y * 1.5, 31)
    green = step(0.24, 0.42, up + ledges * 0.22) * step(0.5, 0.9, z)
    z, who = forest(z, green, 4, 0.24, 3.8)
    colour = paint("#8f8c82", ("#4f7a35", green), ("#335a29", green * who), ("#7f9c4a", green * step(0.8, 1, who) * 0.6), ("#3d4038", step(0.4, 0.15, z)))
    layers = [(0.0, "#2f322d"), (0.28, "#3f403a"), (0.42, "#b3b0a2"), (1.6, "#928f83"), (3, "#aaa698"), (5, "#949184"), (7, "#7c8566")]
    ground(z, skin("ha long", z, colour, 0.93, layers, (0.5, 0.3), wiggle=0.1, keep=green), 4500, 200, low=-0.2)
    junk(-1.9, -4.0, 60, 1.05)
    junk(5.4, -5.2, -35, 0.85)
    finish("ha-long-bay")


def krakatoa():
    # https://en.wikipedia.org/wiki/Krakatoa: Rakata, cut in half by the eruption of 1883, stands over the flooded
    # crater with Sertung and Panjang. In the middle its child, Anak Krakatau, throws out ash and lava.
    turn = noise(X * 0.6, Y * 0.6, 4) * 0.3
    gully = fbm(np.cos(np.arctan2(Y - 3.0, X - 3.0) + turn) * 3.4, np.sin(np.arctan2(Y - 3.0, X - 3.0) + turn) * 3.4, 6, 4, True)
    n = fbm(X * 1.0, Y * 1.0, 7, 5)
    rak = np.hypot(X - 3.0, Y - 3.2)
    rakata = 6.4 - rak * 1.5 + rak * rak * 0.04 - (1 - gully) * 1.0 * step(0.3, 2, rak)
    cut = step(-0.35, 0.35, (X - 2.6) * 0.62 + (Y - 2.8) * 0.78 + n * 0.5)
    z = lerp(-0.9, rakata, cut)
    sert = lines(X + n * 0.5, Y, [(-6.2, 0.4), (-5.4, 3.4), (-3.2, 5.6)])[0]
    z = np.maximum(z, 1.9 - sert * 1.6 + n * 0.8)
    pan = lines(X + n * 0.4, Y, [(6.3, -2.2), (5.2, -4.8)])[0]
    z = np.maximum(z, 1.3 - pan * 1.6 + n * 0.6)
    # Off to one side, so that ships have open water in the middle.
    cx, cy = -3.2, -3.1
    ax, ay = X - cx, Y - cy
    rr, aa = np.hypot(ax, ay), np.arctan2(ay, ax)
    rills = fbm(np.cos(aa + turn) * 3, np.sin(aa + turn) * 3, 9, 4, True)
    anak = 4.9 * np.exp(-np.maximum(rr - 0.45, 0) / 1.5) - 0.75 - (1 - rills) * 0.4 * step(0.6, 1.8, rr)
    anak = np.minimum(anak, 3.75) - step(0.62, 0.25, rr) * 0.7
    z = np.maximum(z, anak)
    z += fbm(X * 2.2, Y * 2.2, 11, 4) * 0.1
    z = lerp(z, -0.8, step(7.2, 8.0, R))
    own = step(3.5, 3.0, rr) * step(-0.1, 0.1, anak - np.maximum(lerp(-0.9, rakata, cut), 1.9 - sert * 1.6 + n * 0.8) + 0.2)
    lava = np.zeros_like(X)
    for path in ([(0, -0.2), (0.2, -1.1), (-0.2, -1.8), (0, -2.6)], [(0.3, 0), (1.3, -0.4), (1.8, -1.1)], [(-0.4, -0.1), (-1.2, -0.6), (-1.6, -1.4)]):
        far, t = lines(ax + noise(X * 1.5, Y * 1.5, 13) * 0.35, ay, path)
        lava = np.maximum(lava, step(lerp(0.34, 0.12, t), 0.04, far))
    lava = np.maximum(lava, step(0.55, 0.35, rr))
    z += lava * own * 0.06
    green = (1 - own) * step(0.35, 0.6, z + n * 0.2)
    z, who = forest(z, green, 4, 0.16, 4.2)
    colour = paint(
        "#5f564d", ("#8a7b62", step(0.3, 0.1, z)), ("#4b7433", green), ("#335627", green * who), ("#7c9848", green * step(0.8, 1, who) * 0.5), ("#3b3735", own), ("#57504b", own * step(0, 0.5, n)),
        ("#2a1512", own * step(0.05, 0.5, lava)), ("#d8481a", own * step(0.35, 0.65, lava)), ("#ffb03a", own * step(0.75, 1.0, lava)),
    )
    layers = [(0, "#4b433c"), (1, "#75604f"), (2.2, "#5f5249"), (3.2, "#8a6b56"), (4.4, "#65574d"), (6, "#7d6a5a")]
    ground(z, skin("krakatoa", z, colour, np.where(lava * own > 0.5, 0.5, 0.93), layers, (0.55, 0.38), keep=own), 3500, 190, low=-0.25)
    ash = [M.surface(f"ash {c}", c, 1.0, scale=1.2, vary=0.35, bump=0.2, wear=0) for c in ("#4a4543", "#6b6562", "#8f8a86")]
    plume = (
        (450, [(0, 0, 3.3, 0.4), (-0.05, 0, 3.9, 0.52), (0.15, 0.05, 4.5, 0.6), (-0.3, 0.1, 5.0, 0.7)]),
        (450, [(-0.2, 0.2, 5.7, 0.85), (-0.8, 0.3, 6.2, 0.8), (0.2, 0.5, 6.5, 0.8), (-0.4, 0.4, 7.0, 0.95)]),
        (500, [(-0.5, 0.6, 7.8, 1.05), (-1.4, 0.8, 8.2, 0.95), (0.3, 0.7, 8.3, 0.85), (-0.8, 0.8, 8.9, 0.95), (-2.1, 1.0, 8.5, 0.7)]),
    )
    for i, (most, puffs) in enumerate(plume):
        billow([(cx + x, cy + y, h, r) for x, y, h, r in puffs], ash[i], most, 1 + i * 10)
    for a, d, h in ((0.3, 0.7, 4.6), (2.0, 0.8, 4.3), (4.2, 0.9, 4.5), (5.4, 0.8, 4.0)):
        blob(0.11, (cx + math.cos(a) * d, cy + math.sin(a) * d, h), M.surface("lava bomb", "#ff8a2a", 0.6, pattern="plain", vary=0.3, wear=0), detail=1)
    finish("krakatoa")


def volcano():
    # Not a wonder: every mountain that can erupt. A steep, broken cone after stratovolcanoes such as Merapi and
    # Mayon, https://en.wikipedia.org/wiki/Stratovolcano, with cold black lava on its sides and a glow in the crater.
    turn = A + noise(X * 0.5, Y * 0.5, 15) * 0.2
    r = R * (1 + 0.06 * noise(np.cos(A) * 2, np.sin(A) * 2, 12))
    z = 8.8 * np.exp(-np.maximum(r - 0.95, 0) / 3.0) - 0.7
    gully = fbm(np.cos(turn) * (2.6 + R * 0.6), np.sin(turn) * (2.6 + R * 0.6), 26, 5, True)
    z -= (1 - gully) * 1.25 * step(0.9, 3.0, R) * step(8, 4.5, R)
    # The rim is lowest towards the player, so the crater can be seen into.
    rim = 7.3 + 0.35 * noise(np.cos(A) * 2.4, np.sin(A) * 2.4, 29) + 0.75 * np.sin(A)
    z = np.minimum(z, rim)
    crater = step(1.25, 0.75, np.hypot(X, Y))
    z -= crater * 1.15
    z += fbm(X * 1.6, Y * 1.6, 35, 4) * 0.14
    # Old flows down the front and the sides.
    flow = np.zeros_like(X)
    for path in ([(0.1, -0.9), (0.7, -2.6), (0.2, -4.4), (1.0, -6.4)], [(-0.8, -0.4), (-2.6, -1.4), (-3.8, -3.2)], [(0.9, 0.2), (3.0, 0.3), (5.2, -0.8)]):
        far, t = lines(X + noise(X * 1.1, Y * 1.1, 33) * 0.5, Y, path)
        flow = np.maximum(flow, step(lerp(0.65, 1.05, t), 0.35, far))
    flow *= 1 - crater
    z += flow * 0.22
    green = step(1.9, 1.0, z + fbm(X * 1.2, Y * 1.2, 41, 4) * 1.0) * (1 - flow)
    one, two, who = cells(X * 4.2, Y * 4.2, 13)
    z += green * step(0.75, 0.1, one) * 0.16
    z = apron(z, 8.0, 0.7, 0.25)
    glow = step(0.85, 0.35, np.hypot(X, Y))
    crack = step(0.55, 0.8, fbm(X * 2.6, Y * 2.6, 45, 3, True))
    colour = paint(
        "#4c4443", ("#6e5a4f", step(-0.3, 0.5, fbm(X * 1.3, Y * 1.3, 22, 5))), ("#8a7468", step(5.2, 7.0, z) * 0.6), ("#332e30", step(0.1, 0.3, hollows(z)) * 0.6),
        ("#23201f", flow), ("#3a3433", flow * crack * 0.6), ("#58713a", green), ("#3f5a2d", green * who), (GRASS, step(0.35, 0.05, z) * (1 - flow)),
        ("#5a2015", crater), ("#d8481a", glow), ("#ffb03a", glow * crack),
    )
    ground(z, skin("volcano", z, colour, np.where(glow > 0.5, 0.5, 0.94), shade=0.35), 4400, 170)
    finish("volcano")


ALL = {
    "natural/" + f.__name__.replace("_", "-"): f
    for f in (
        everest, fuji, kilimanjaro, uluru, grand_canyon, yellowstone, victoria_falls, angel_falls, uyuni,
        giants_causeway, pamukkale, table_mountain, vatnajokull, great_barrier_reef, ha_long_bay, krakatoa,
        volcano,
    )
}
