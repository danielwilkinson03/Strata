"""Real-looking ground for natural wonders: noise, rain erosion, and a skin that follows a finely detailed shape.

A wonder is drawn as two pictures seen from above, its height and its colour, at a thousand points across.
The model keeps only the few thousand triangles that matter. The rest of the detail goes into its baked pictures.
"""
import math

import bpy
import numpy as np

import kit
import materials as M

SIZE = 1024
REACH = 8.6  # Half the width of the pictures, in tile units.

_line = (np.arange(SIZE) + 0.5) / SIZE * 2 * REACH - REACH
X, Y = np.meshgrid(_line, _line)  # Rows go up the map, as Blender's pictures do.
R = np.hypot(X, Y)
A = np.arctan2(Y, X)


# ---- Number patterns ----


def step(low, high, v):
    """0 below low, 1 above high and a smooth change between. low may be the bigger one."""
    t = np.clip((v - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def noise(x, y, seed=0):
    """Smooth random hills from about -1 to 1, one unit across."""
    ix, iy = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    fx, fy = x - ix, y - iy

    def corner(dx, dy):
        h = ((ix + dx) * 374761393 + (iy + dy) * 668265263 + seed * 974634777) & 0xFFFFFFFF
        h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
        a = ((h ^ (h >> 16)) & 0xFFFF) / 65536 * math.tau
        return np.cos(a) * (fx - dx) + np.sin(a) * (fy - dy)

    u, v = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    return 1.5 * lerp(lerp(corner(0, 0), corner(1, 0), u), lerp(corner(0, 1), corner(1, 1), u), v)


def fbm(x, y, seed=0, octaves=5, ridged=False):
    """Noise on noise, each finer. ridged gives sharp crests, from 0 to about 1."""
    total, size, whole = 0, 1.0, 0
    for i in range(octaves):
        n = noise(x * 2**i + i * 17.3, y * 2**i - i * 9.1, seed + i)
        total = total + size * ((1 - np.abs(n)) ** 2 if ridged else n)
        whole += size
        size *= 0.5
    return total / whole


def cells(x, y, seed=0):
    """Distance to the nearest and second nearest of some scattered points, and a random number for each cell."""
    ix, iy = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    one, two, who = np.full(x.shape, 9.0), np.full(x.shape, 9.0), np.zeros(x.shape)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            h = ((ix + dx) * 374761393 + (iy + dy) * 668265263 + seed * 974634777) & 0xFFFFFFFF
            h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
            h ^= h >> 16
            px, py = ix + dx + 0.15 + 0.7 * (h & 0xFF) / 255, iy + dy + 0.15 + 0.7 * ((h >> 8) & 0xFF) / 255
            d = np.hypot(x - px, y - py)
            near = d < one
            two = np.where(near, one, np.minimum(two, d))
            who = np.where(near, ((h >> 16) & 0xFF) / 255, who)
            one = np.where(near, d, one)
    return one, two, who


def blur(z, reach):
    """Softens a picture over this many tile units."""
    k = max(1, round(reach / (2 * REACH) * z.shape[0]))
    for axis in (0, 1):
        for _ in range(2):
            pad = [(0, 0), (0, 0)]
            pad[axis] = (k + 1, k)
            c = np.cumsum(np.pad(z, pad, mode="edge"), axis=axis)
            n = z.shape[axis]
            z = (np.take(c, np.arange(n) + 2 * k + 1, axis) - np.take(c, np.arange(n), axis)) / (2 * k + 1)
    return z


def sample(z, x, y):
    """The value of a picture at some places, given in tile units."""
    n = z.shape[0]
    u = np.clip((np.asarray(x) + REACH) / (2 * REACH) * n - 0.5, 0, n - 1.001)
    v = np.clip((np.asarray(y) + REACH) / (2 * REACH) * n - 0.5, 0, n - 1.001)
    i, j = u.astype(int), v.astype(int)
    fu, fv = u - i, v - j
    return lerp(lerp(z[j, i], z[j, i + 1], fu), lerp(z[j + 1, i], z[j + 1, i + 1], fu), fv)


def eroded(z, rounds=30, power=0.05, slope=1.6, size=256):
    """Lets rain cut valleys. Water runs to the lowest neighbour, and big streams cut deepest.

    power: how fast they cut. slope: steeper ground than this crumbles.
    """
    pick = (np.arange(size) + 0.5) / size * 2 * REACH - REACH
    gx, gy = np.meshgrid(pick, pick)
    cell = 2 * REACH / size
    small = sample(z, gx, gy) + noise(gx * 2.3, gy * 2.3, 91) * 0.12 + noise(gx * 6, gy * 6, 92) * 0.05
    n = size * size
    index = np.arange(n).reshape(size, size)
    around = [(dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]
    for _ in range(rounds):
        p = np.pad(small, 1, mode="edge")
        ids = np.pad(index, 1, mode="edge")
        best, to = np.zeros((size, size)), index.copy()
        for dx, dy in around:
            long = cell * math.hypot(dx, dy)
            fall = (small - p[1 + dy : 1 + dy + size, 1 + dx : 1 + dx + size]) / long
            better = fall > best
            best = np.where(better, fall, best)
            to = np.where(better, ids[1 + dy : 1 + dy + size, 1 + dx : 1 + dx + size], to)
        order = np.argsort(small, axis=None)
        down = to.ravel().tolist()
        water = [1.0] * n
        for i in reversed(order.tolist()):
            if down[i] != i:
                water[down[i]] += water[i]
        cut = (power * np.sqrt(np.array(water)) / cell * 0.1).tolist()
        h = small.ravel().tolist()
        for i in order.tolist():
            j = down[i]
            if j != i and h[i] > h[j]:
                h[i] = (h[i] + cut[i] * h[j]) / (1 + cut[i])
        small = np.array(h).reshape(size, size)
        for _ in range(2):
            p = np.pad(small, 1, mode="edge")
            move = 0
            for dx, dy in around:
                d = p[1 + dy : 1 + dy + size, 1 + dx : 1 + dx + size] - small
                most = slope * cell * math.hypot(dx, dy)
                move = move + np.where(np.abs(d) > most, d - np.sign(d) * most, 0) * 0.12
            small = small + move
    # Bending the lookup a little hides the squares it was worked out on.
    bend = 0.09
    return sample(blur(small, 0.05), X + noise(X * 2, Y * 2, 95) * bend, Y + noise(X * 2, Y * 2, 96) * bend)


def lines(x, y, points):
    """Distance from everywhere to a path, and how far along it from 0 to 1 the nearest place is."""
    best, along = np.full(np.shape(x), 1e9), np.zeros(np.shape(x))
    long = [math.dist(a, b) for a, b in zip(points, points[1:])]
    done = 0.0
    for (ax, ay), (bx, by), l in zip(points, points[1:], long):
        t = np.clip(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (l * l), 0, 1)
        d = np.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay))
        near = d < best
        best = np.where(near, d, best)
        along = np.where(near, (done + t * l) / sum(long), along)
        done += l
    return best, along


def apron(z, edge=7.8, slope=0.8, wobble=0.4, seed=5):
    """Lets the foot of a mountain run out into the land gently, instead of ending in a wall."""
    out = edge + wobble * 1.6 * fbm(np.cos(A) * 1.6 + 5, np.sin(A) * 1.6, seed, 3)
    most = np.maximum((out - R) * slope * (1 + np.maximum(out - R, 0) * 0.35), -1.2) - 0.42
    soft = 0.5
    k = np.clip(0.5 + 0.5 * (most - z) / soft, 0, 1)
    return lerp(most, z, k) - soft * k * (1 - k)


# ---- Colours ----


def tone(colour):
    h = colour.lstrip("#")
    return np.array([int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)])


def paint(base, *layers):
    """Starts from a colour and lays others over it: (colour, share from 0 to 1)."""
    out = np.broadcast_to(tone(base), (*X.shape, 3)).copy()
    for colour, share in layers:
        c = tone(colour) if isinstance(colour, str) else colour
        out += (c - out) * np.clip(share, 0, 1)[..., None]
    return out


def facing(z):
    """The direction every point of a height picture faces."""
    dy, dx = np.gradient(z, 2 * REACH / SIZE)
    n = np.stack([-dx, -dy, np.ones_like(z)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def hollows(z, reach=0.35):
    """Above 0 in dips and below 0 on crests."""
    return blur(z, reach) - z


def skirt(z, edge=7.6, wobble=0.5, seed=5, depth=0.5, soft=1.2):
    """Brings the rim down into the ground along an uneven outline."""
    out = edge + wobble * fbm(np.cos(A) * 1.6 + 5, np.sin(A) * 1.6, seed, 3) * 1.6
    return lerp(z, -depth, step(out - soft, out, R))


# ---- Making it ----


def _picture(name, values, colour):
    img = bpy.data.images.new(name, SIZE, SIZE, alpha=False, float_buffer=not colour)
    img.colorspace_settings.name = "sRGB" if colour else "Non-Color"
    rgba = np.ones((SIZE, SIZE, 4), np.float32)
    rgba[..., :3] = values
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    return img


def skin(name, z, colour, rough=0.92, layers=None, steep=(0.62, 0.42), grain=1.0, shade=0.55, wiggle=0.35, keep=None):
    """A surface that shows the colour and fine shape of a height picture.

    Cliffs have no room in a picture seen from above. layers paints them by height instead: (height, colour)
    from the bottom up. steep: how upright ground is where cliffs begin, and where nothing else is left.
    rough: one number or a picture. wiggle: how uneven the layers are.
    keep: a picture of where even cliffs show the colour from above.
    """
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    t = M._Tree(nt)
    pos = t.node("ShaderNodeTexCoord").outputs["Object"]
    place = t.node("ShaderNodeMapping")
    place.inputs["Scale"].default_value = (0.5 / REACH, 0.5 / REACH, 0)
    place.inputs["Location"].default_value = (0.5, 0.5, 0)
    t.link(pos, place.inputs["Vector"])

    def seen(img):
        n = t.node("ShaderNodeTexImage", extension="EXTEND", interpolation="Cubic")
        n.image = img
        t.link(place.outputs[0], n.inputs[0])
        return n.outputs[0]

    def grainy(scale, detail=5.0, stretch=None):
        n = t.node("ShaderNodeTexNoise", i_Scale=scale, i_Detail=detail, i_Roughness=0.6)
        src = pos
        if stretch:
            s = t.node("ShaderNodeMapping")
            s.inputs["Scale"].default_value = stretch
            t.link(pos, s.inputs["Vector"])
            src = s.outputs[0]
        t.link(src, n.inputs["Vector"])
        return n.outputs[0]

    col = seen(_picture(name + " colour", np.clip(colour, 0, 1), True))
    fine = t.node("ShaderNodeNormalMap", space="OBJECT")
    t.link(seen(_picture(name + " facing", facing(z) * 0.5 + 0.5, False)), fine.inputs["Color"])
    normal = fine.outputs[0]
    speck = t.node("ShaderNodeMapRange", i_From_Min=0.3, i_From_Max=0.7, i_To_Min=0.86, i_To_Max=1.1)
    t.link(grainy(8, 3.0), speck.inputs["Value"])
    if layers:
        geo = t.node("ShaderNodeNewGeometry")
        up = t.node("ShaderNodeSeparateXYZ")
        t.link(geo.outputs["True Normal"], up.inputs[0])
        cliff = t.ramp(up.outputs[2], *steep)
        if keep is not None:
            bare = t.node("ShaderNodeMath", operation="MULTIPLY")
            t.link(cliff, bare.inputs[0])
            t.link(seen(_picture(name + " cliffs", np.repeat(1 - keep[..., None], 3, -1), False)), bare.inputs[1])
            cliff = bare.outputs[0]
        sep = t.node("ShaderNodeSeparateXYZ")
        t.link(pos, sep.inputs[0])
        off = t.node("ShaderNodeMath", operation="MULTIPLY_ADD", i_1=wiggle * 2, i_2=-wiggle)
        t.link(grainy(0.9), off.inputs[0])
        high = t.node("ShaderNodeMath", operation="ADD")
        t.link(sep.outputs[2], high.inputs[0])
        t.link(off.outputs[0], high.inputs[1])
        low, top = layers[0][0], max(layers[-1][0], layers[0][0] + 0.01)
        ramp = t.node("ShaderNodeValToRGB")
        bar = ramp.color_ramp
        while len(bar.elements) < len(layers):
            bar.elements.new(0.5)
        for e, (h, c) in zip(bar.elements, layers):
            e.position = (h - low) / (top - low)
        for e, (h, c) in zip(bar.elements, layers):
            e.color = M.rgb(c)
        t.link(t.ramp(high.outputs[0], low, top), ramp.inputs[0])
        streak = t.node("ShaderNodeMapRange", i_From_Min=0.35, i_From_Max=0.65, i_To_Min=0.72, i_To_Max=1.12)
        t.link(grainy(1.6, 5.0, (1, 1, 0.16)), streak.inputs["Value"])
        grey = t.node("ShaderNodeCombineColor")
        for i in range(3):
            t.link(streak.outputs[0], grey.inputs[i])
        col = t.mix(col, t.mix(ramp.outputs[0], grey.outputs[0], 1.0, "MULTIPLY"), cliff)
        lumps = t.node("ShaderNodeBump", i_Strength=0.7, i_Distance=0.12)
        t.link(grainy(2.2, 6.0, (1, 1, 0.45)), lumps.inputs["Height"])
        both = t.node("ShaderNodeMix", data_type="VECTOR")
        t.link(cliff, both.inputs[0])
        t.link(normal, both.inputs[4])
        t.link(lumps.outputs[0], both.inputs[5])
        normal = both.outputs[1]
    bump = t.node("ShaderNodeBump", i_Strength=0.2 * grain, i_Distance=0.03)
    t.link(grainy(11, 2.0), bump.inputs["Height"])
    t.link(normal, bump.inputs["Normal"])
    grey = t.node("ShaderNodeCombineColor")
    for i in range(3):
        t.link(speck.outputs[0], grey.inputs[i])
    col = t.mix(col, grey.outputs[0], min(1.0, grain), "MULTIPLY")
    ao = t.node("ShaderNodeAmbientOcclusion", i_Distance=1.4, samples=8)
    dark = t.node("ShaderNodeMapRange", i_From_Min=0.15, i_From_Max=0.95, i_To_Min=1 - shade, i_To_Max=1.0)
    t.link(ao.outputs["AO"], dark.inputs["Value"])
    grey = t.node("ShaderNodeCombineColor")
    for i in range(3):
        t.link(dark.outputs[0], grey.inputs[i])
    col = t.mix(col, grey.outputs[0], 1.0, "MULTIPLY")

    data = t.node("ShaderNodeCombineColor")
    bsdf = t.node("ShaderNodeBsdfPrincipled")
    if np.ndim(rough):
        r = seen(_picture(name + " rough", np.repeat(rough[..., None], 3, -1), False))
        t.link(r, data.inputs["Green"])
        t.link(r, bsdf.inputs["Roughness"])
    else:
        data.inputs["Green"].default_value = bsdf.inputs["Roughness"].default_value = rough
    t.link(col, bsdf.inputs["Base Color"])
    t.link(bump.outputs[0], bsdf.inputs["Normal"])
    paint_ = t.node("ShaderNodeEmission")
    out = t.node("ShaderNodeOutputMaterial")
    t.link(bsdf.outputs[0], out.inputs[0])
    M._bake[m.name] = (nt, bsdf.outputs[0], paint_, out, col, data.outputs[0])
    return m


def towards(o, way):
    """Makes every face look this way. The map does not draw the back of a sheet."""
    way = kit.V(way)
    o.data.update()
    wrong = [p.index for p in o.data.polygons if p.normal.dot(way) < 0]
    for i in wrong:
        o.data.polygons[i].flip()
    o.data.update()
    return o


def ground(z, mat, triangles, cells_=150, low=-0.42):
    """The shape itself. Parts deeper than `low` are left out, because the land hides them."""
    pick = np.linspace(-REACH * 0.985, REACH * 0.985, cells_ + 1)
    gx, gy = np.meshgrid(pick, pick)
    # Sampling a slightly softened shape keeps single spikes from bending whole triangles.
    h = sample(blur(z, 0.03), gx, gy)
    verts = np.stack([gx, gy, h], -1).reshape(-1, 3)
    n = cells_ + 1
    faces = []
    for j in range(cells_):
        for i in range(cells_):
            a = j * n + i
            four = (a, a + 1, a + n + 1, a + n)
            if max(verts[k][2] for k in four) > low:
                faces.append(four)
    used = sorted({k for f in faces for k in f})
    new = {k: i for i, k in enumerate(used)}
    o = towards(kit.custom([tuple(verts[k]) for k in used], [tuple(new[k] for k in f) for f in faces], mat, smooth=True), (0, 0, 1))
    d = o.modifiers.new("fewer", "DECIMATE")
    d.ratio = min(1.0, triangles / (len(faces) * 2))
    d.use_collapse_triangulate = True
    return o


def billow(puffs, mat, triangles, seed=0, grain=0.12):
    """Cloud, steam or smoke: puffs (x, y, z, radius) melted into one lumpy shape. Give one material for each part."""
    parts = [kit.blob((r, r, r * 0.9), (x, y, z), mat, detail=3, rough=0.5, scale=1.5, seed=seed + i) for i, (x, y, z, r) in enumerate(puffs)]
    first = parts[0]
    for o in parts[1:]:
        # The shapes are joined here, so only the first stays in the list that gets saved.
        kit._parts.remove(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = first
    if len(parts) > 1:
        bpy.ops.object.join()
    melt = first.modifiers.new("melt", "REMESH")
    melt.mode, melt.voxel_size, melt.use_smooth_shade = "VOXEL", grain, True
    soft = first.modifiers.new("soft", "SMOOTH")
    soft.factor, soft.iterations = 0.5, 2
    full = len(first.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons) * 2
    fewer = first.modifiers.new("fewer", "DECIMATE")
    fewer.ratio = min(1.0, triangles / full)
    return first
