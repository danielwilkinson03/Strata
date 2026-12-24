"""Surface library. Every material is procedural, so nothing here needs a licence.

Each material works out three things that are then baked into pictures: colour, roughness and metalness,
and a country mask. The mask says which parts take on a country's colours in the game:
0 = never, 0.5 = trim colour, 1 = main colour. Parts that do should be painted near white.
"""
import bpy

_cache = {}


def rgb(hex_colour):
    """A '#rrggbb' colour in the linear light Blender works in."""
    h = hex_colour.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i : i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


class _Tree:
    def __init__(self, tree):
        self.t = tree

    def node(self, kind, **values):
        n = self.t.nodes.new(kind)
        for k, v in values.items():
            if k.startswith("i_"):
                key = k[2:].replace("_", " ")
                (n.inputs[int(key)] if key.isdigit() else n.inputs[key]).default_value = v
            else:
                setattr(n, k, v)
        return n

    def link(self, a, b):
        self.t.links.new(a, b)

    def mix(self, a, b, fac, blend="MIX"):
        n = self.node("ShaderNodeMix", data_type="RGBA", blend_type=blend)
        for socket, value in ((n.inputs[6], a), (n.inputs[7], b), (n.inputs[0], fac)):
            if hasattr(value, "is_output"):
                self.link(value, socket)
            else:
                socket.default_value = value
        return n.outputs[2]

    def ramp(self, fac, low, high):
        n = self.node("ShaderNodeMapRange", i_From_Min=low, i_From_Max=high)
        n.clamp = True
        self.link(fac, n.inputs["Value"])
        return n.outputs["Result"]


def surface(
    name,
    colour,
    rough=0.75,
    metal=0.0,
    mask=0.0,
    pattern="grain",
    scale=6.0,
    vary=0.25,
    bump=0.3,
    wear=0.35,
    second=None,
    glow=0.0,
):
    """Makes a material, or returns the one already made with this name.

    pattern: grain, weave, wood, hammered, scales, bricks, tiles, thatch, planks, stone, windows or plain.
    second: the other colour of the pattern, such as mortar between bricks. vary: how uneven the colour is.
    wear: how strongly raised edges are lightened. bump: how deep the pattern looks.
    """
    if name in _cache:
        return _cache[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    t = _Tree(nt)
    base = rgb(colour)
    other = rgb(second) if second else tuple(c * 0.55 for c in base[:3]) + (1.0,)
    pos = t.node("ShaderNodeTexCoord").outputs["Object"]

    def mapped(sx, sy, sz):
        n = t.node("ShaderNodeMapping")
        n.inputs["Scale"].default_value = (sx, sy, sz)
        t.link(pos, n.inputs["Vector"])
        return n.outputs["Vector"]

    def noise(s, detail=4.0, vector=None, rough_=0.55):
        n = t.node("ShaderNodeTexNoise", i_Scale=s, i_Detail=detail, i_Roughness=rough_)
        t.link(vector or pos, n.inputs["Vector"])
        return n.outputs[0]

    blotch = noise(scale * 0.35)
    height = noise(scale * 4)
    share = None  # Where the second colour shows.
    if pattern == "weave":
        w = [t.node("ShaderNodeTexWave", i_Scale=scale * 6, bands_direction=d) for d in ("X", "Z")]
        for n in w:
            t.link(pos, n.inputs["Vector"])
        a = t.node("ShaderNodeMath", operation="ADD")
        t.link(w[0].outputs["Fac"], a.inputs[0])
        t.link(w[1].outputs["Fac"], a.inputs[1])
        height = a.outputs[0]
    elif pattern in ("wood", "planks"):
        grain = noise(scale, 6.0, mapped(6, 6, 0.6))
        height, share = grain, t.ramp(grain, 0.42, 0.72)
        if pattern == "planks":
            n = t.node("ShaderNodeTexWave", i_Scale=scale * 0.35, i_Distortion=0.4, bands_direction="X", wave_profile="SAW")
            t.link(pos, n.inputs["Vector"])
            height = t.ramp(n.outputs["Fac"], 0.0, 0.12)
    elif pattern == "hammered":
        n = t.node("ShaderNodeTexVoronoi", i_Scale=scale * 3)
        t.link(pos, n.inputs["Vector"])
        height = n.outputs["Distance"]
    elif pattern in ("scales", "tiles", "bricks", "windows"):
        n = t.node("ShaderNodeTexBrick", i_Scale=scale, i_Mortar_Size=0.02 if pattern == "bricks" else 0.035)
        if pattern == "windows":
            n.offset = 0.0
            n.inputs["Mortar Size"].default_value = 0.14
            n.inputs["Brick Width"].default_value = 0.42
            n.inputs["Row Height"].default_value = 0.42
        if pattern == "tiles":
            n.inputs["Brick Width"].default_value = 0.22
            n.inputs["Row Height"].default_value = 0.3
        # Wrap the flat pattern round upright walls: across is x + y, up is z.
        sep = t.node("ShaderNodeSeparateXYZ")
        t.link(pos, sep.inputs[0])
        add = t.node("ShaderNodeMath", operation="ADD")
        t.link(sep.outputs[0], add.inputs[0])
        t.link(sep.outputs[1], add.inputs[1])
        com = t.node("ShaderNodeCombineXYZ")
        t.link(add.outputs[0], com.inputs[0])
        t.link(sep.outputs[2], com.inputs[1])
        t.link(com.outputs[0], n.inputs["Vector"])
        height = t.ramp(n.outputs["Fac"], 1.0, 0.0)
        share = n.outputs["Fac"]
    elif pattern == "thatch":
        height = noise(scale, 5.0, mapped(9, 9, 0.8))
        share = t.ramp(height, 0.4, 0.65)
    elif pattern == "stone":
        n = t.node("ShaderNodeTexVoronoi", i_Scale=scale, feature="DISTANCE_TO_EDGE")
        t.link(pos, n.inputs["Vector"])
        height = t.ramp(n.outputs[0], 0.0, 0.08)
        inverse = t.node("ShaderNodeMath", operation="SUBTRACT", i_0=1.0)
        t.link(height, inverse.inputs[1])
        share = inverse.outputs[0]

    col = base
    if share is not None:
        col = t.mix(base, other, share)
    bright = t.node("ShaderNodeMapRange", i_From_Min=0.3, i_From_Max=0.7, i_To_Min=1 - vary, i_To_Max=1 + vary * 0.6)
    t.link(blotch, bright.inputs["Value"])
    grey = t.node("ShaderNodeCombineColor")
    for i in range(3):
        t.link(bright.outputs["Result"], grey.inputs[i])
    col = t.mix(col, grey.outputs[0], 1.0, "MULTIPLY")

    b = t.node("ShaderNodeBump", i_Strength=min(1.0, bump), i_Distance=0.02)
    if pattern != "plain":
        t.link(height, b.inputs["Height"])

    # Soft shade in corners and lighter worn edges, painted in so they cost nothing in the game.
    ao = t.node("ShaderNodeAmbientOcclusion", i_Distance=0.6, samples=8)
    shade = t.node("ShaderNodeMapRange", i_From_Min=0.15, i_From_Max=1.0, i_To_Min=0.34, i_To_Max=1.0)
    t.link(ao.outputs["AO"], shade.inputs["Value"])
    dirt = t.node("ShaderNodeCombineColor")
    for i, tint in enumerate((1.0, 0.97, 1.03)):
        power = t.node("ShaderNodeMath", operation="POWER", i_1=1.0 / tint)
        t.link(shade.outputs["Result"], power.inputs[0])
        t.link(power.outputs[0], dirt.inputs[i])
    col = t.mix(col, dirt.outputs[0], 1.0, "MULTIPLY")
    if wear > 0:
        round_ = t.node("ShaderNodeBevel", i_Radius=0.018, samples=4)
        geo = t.node("ShaderNodeNewGeometry")
        dot = t.node("ShaderNodeVectorMath", operation="DOT_PRODUCT")
        t.link(round_.outputs[0], dot.inputs[0])
        t.link(geo.outputs["Normal"], dot.inputs[1])
        edge = t.ramp(dot.outputs["Value"], 0.985, 0.88)
        k = t.node("ShaderNodeMath", operation="MULTIPLY", i_1=wear)
        t.link(edge, k.inputs[0])
        col = t.mix(col, tuple(min(1, c * 1.7 + 0.06) for c in base[:3]) + (1,), k.outputs[0])

    data = t.node("ShaderNodeCombineColor", i_Red=mask, i_Blue=metal)
    r = t.node("ShaderNodeMapRange", i_From_Min=0.3, i_From_Max=0.7, i_To_Min=max(0.05, rough - 0.12), i_To_Max=min(1, rough + 0.1))
    t.link(blotch, r.inputs["Value"])
    t.link(r.outputs["Result"], data.inputs["Green"])

    bsdf = t.node("ShaderNodeBsdfPrincipled", i_Metallic=metal)
    if hasattr(col, "is_output"):
        t.link(col, bsdf.inputs["Base Color"])
    t.link(r.outputs["Result"], bsdf.inputs["Roughness"])
    t.link(b.outputs[0], bsdf.inputs["Normal"])
    if glow:
        t.link(col, bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = glow
    paint = t.node("ShaderNodeEmission")
    out = t.node("ShaderNodeOutputMaterial")
    t.link(bsdf.outputs[0], out.inputs[0])
    # Remembered for the bake, which swaps what the surface sends out.
    m["_"] = 1
    _bake[m.name] = (nt, bsdf.outputs[0], paint, out, col, data.outputs[0])
    _cache[name] = m
    return m


_bake = {}


def bake_mode(mode):
    """'colour' and 'data' paint flat values. 'final' puts the normal look back."""
    for nt, bsdf, paint, out, col, data in _bake.values():
        nt.links.new(col if mode == "colour" else data, paint.inputs[0])
        nt.links.new(bsdf if mode == "final" else paint.outputs[0], out.inputs[0])


def reset():
    _cache.clear()
    _bake.clear()


# ---- Common surfaces. Use these first, so sets made by different people match. ----


def main_cloth():
    return surface("main cloth", "#e4e0da", 0.88, mask=1.0, pattern="weave", scale=7, vary=0.18, bump=0.25)


def trim_cloth():
    return surface("trim cloth", "#e4e0da", 0.85, mask=0.5, pattern="weave", scale=7, vary=0.12, bump=0.25)


def main_paint():
    return surface("main paint", "#dedbd6", 0.55, mask=1.0, scale=4, vary=0.18, bump=0.1, wear=0.5)


def trim_paint():
    return surface("trim paint", "#dedbd6", 0.5, mask=0.5, scale=4, vary=0.12, bump=0.1, wear=0.4)


SKIN_TONES = ("#b9805a", "#8a5a3c", "#d6a07a", "#6b4330")


def skin(n=0):
    return surface(f"skin {n}", SKIN_TONES[n % 4], 0.6, pattern="plain", vary=0.1, wear=0.0)


def leather(colour="#6d4528"):
    return surface(f"leather {colour}", colour, 0.62, scale=9, vary=0.35, bump=0.35, wear=0.5)


def linen(colour="#cdbb95"):
    return surface(f"linen {colour}", colour, 0.92, pattern="weave", scale=7, vary=0.22)


def wood(colour="#7b5431"):
    return surface(f"wood {colour}", colour, 0.75, pattern="wood", scale=3, vary=0.2, bump=0.35, wear=0.5)


def steel(colour="#aab2ba"):
    return surface(f"steel {colour}", colour, 0.34, 0.95, pattern="hammered", scale=8, vary=0.18, bump=0.1, wear=0.7)


def iron(colour="#5a5d63"):
    return surface(f"iron {colour}", colour, 0.5, 0.85, pattern="hammered", scale=8, vary=0.3, bump=0.15, wear=0.8)


def bronze(colour="#b9803a"):
    return surface(f"bronze {colour}", colour, 0.36, 0.95, pattern="hammered", scale=8, vary=0.25, bump=0.12, wear=0.8)


def gold():
    return surface("gold", "#f0b63c", 0.28, 1.0, pattern="hammered", scale=8, vary=0.12, bump=0.06, wear=0.6)


def hair(colour="#2c1d14"):
    return surface(f"hair {colour}", colour, 0.7, pattern="thatch", scale=6, vary=0.3, bump=0.5, wear=0.2)


def stone(colour="#b5aa96", scale=3.0):
    return surface(f"stone {colour} {scale}", colour, 0.85, pattern="stone", scale=scale, vary=0.25, bump=0.4)


def plaster(colour="#e8dcc0"):
    return surface(f"plaster {colour}", colour, 0.9, scale=3, vary=0.2, bump=0.15)


def bricks(colour="#9a5340", mortar="#b9ab98", scale=2.0):
    return surface(f"bricks {colour} {scale}", colour, 0.88, pattern="bricks", scale=scale, second=mortar, bump=0.4)


def roof_tiles(colour="#b4532f", scale=2.2):
    return surface(f"roof {colour} {scale}", colour, 0.8, pattern="tiles", scale=scale, vary=0.3, bump=0.6)


def thatch(colour="#c2a05a"):
    return surface(f"thatch {colour}", colour, 0.95, pattern="thatch", scale=4, vary=0.3, bump=0.8)


def leaves(colour="#4d7a33"):
    return surface(f"leaves {colour}", colour, 0.85, pattern="hammered", scale=2.4, vary=0.45, bump=0.7, wear=0.5)
