"""Foot soldiers from the Industrial Era to the Future Era."""
import math

import later_common as C
import materials as M
import people as P
from kit import V, ball, box, lathe, loft, moved, plate, save, tube
from later_common import act, breathe, coat, fall, flash_bone, flash_shape, flashing, show, stride  # noqa: F401 (show is used by build.py)

R = P.PALM_R
RIG = {**P.RIG, "flash": flash_bone()}


def G(x, y, z):
    """A point on something held in the right hand: x to its side, -y towards its sights, z along it."""
    return R + V((x, y, z))


# ---- Clothes and kit ----


def dark(colour="#2b2d30", rough=0.55):
    return M.surface(f"dark {colour}", colour, rough, scale=9, vary=0.2, bump=0.12, wear=0.6)


def gunmetal():
    return M.surface("gunmetal", "#4b4f56", 0.38, 0.8, scale=9, vary=0.2, bump=0.08, wear=0.9)


def wool():
    """The country's colour on a uniform, a little faded so that it looks worn."""
    return M.surface("uniform", "#cfc9ba", 0.92, mask=1.0, pattern="weave", scale=7, vary=0.3, bump=0.3, wear=0.3)


def camouflage():
    return M.surface("camouflage", "#cbc5b4", 0.92, mask=1.0, pattern="grain", scale=22, vary=0.62, bump=0.1, wear=0.2)


def pouch(size, at, mat, bone="hips", turn=0):
    box(size, at, mat, bone, 0.012, (0, 0, turn), 0.94)


def kepi():
    """A flat-topped cap, tilted forward."""
    loft([((0, 0.01, 1.795), 0.149, 0.168), ((0, 0.008, 1.845), 0.148, 0.165)], M.trim_cloth(), "head", 14)
    loft([((0, 0.006, 1.845), 0.144, 0.16), ((0, -0.012, 1.93), 0.128, 0.135), ((0, -0.03, 1.965), 0.118, 0.122, (0, -0.25, 1)), ((0, -0.03, 1.972), 0.09, 0.095, (0, -0.25, 1))], M.main_cloth(), "head", 14)
    plate([(-0.12, 0), (-0.09, 0.075), (0, 0.105), (0.09, 0.075), (0.12, 0)], 0.016, dark("#1b1a1c", 0.3), "head", (0, -0.125, 1.8), (1, 0, 0), (0, -1, -0.35))
    ball((0.022, 0.012, 0.022), (0, -0.155, 1.875), M.gold(), "head", 1)


def line_infantry(skin=0, pack=True, hair="#3a2416", moustache=True):
    """A soldier of the middle of the 1800s, in a frock coat with white cross belts."""
    P.body(skin, legs=M.linen("#7d8594"), boots=M.leather("#26201d"), sleeves=M.main_cloth(), hair=hair)
    coat(M.main_cloth(), 0.74, 1.38, M.leather("#26201d"), 1.03, M.trim_cloth())
    kepi()
    if moustache:
        for k in (-1, 1):
            tube([(0, -0.168, 1.688), (k * 0.035, -0.162, 1.68), (k * 0.068, -0.135, 1.692)], [0.013, 0.013, 0.004], M.hair(hair), "head", 5)
    for k in (-1, 1):
        # Cross belts and shoulder boards in the country's second colour.
        tube([(k * 0.15, 0.03, 1.525), (k * 0.135, -0.135, 1.44), (k * 0.09, -0.172, 1.35), (0, -0.172, 1.23), (-k * 0.1, -0.13, 1.12)], 0.027, M.trim_cloth(), "chest", 5)
        box((0.13, 0.1, 0.03), (k * 0.215, 0, 1.522), M.trim_cloth(), "chest", 0.01, (0, k * 18, 0))
        # Cuffs.
        s = "RL"[k > 0]
        a, b = V(P.RIG[f"fore.{s}"][1]), V(P.RIG[f"fore.{s}"][2])
        tube([a.lerp(b, 0.62), a.lerp(b, 0.86)], [0.06, 0.056], M.trim_cloth(), f"fore.{s}", 8)
    pouch((0.13, 0.07, 0.11), (-0.12, -0.15, 1.05), M.leather("#26201d"))
    if pack:
        box((0.32, 0.15, 0.32), (0, 0.205, 1.33), M.leather("#5b3a22"), "chest", 0.025)
        tube([(-0.2, 0.2, 1.54), (0.2, 0.2, 1.54)], 0.07, M.linen("#9d9a8c"), "chest", 9)
        for x in (-0.12, 0.12):
            tube([(x, 0.11, 1.56), (x, 0.2, 1.615), (x, 0.285, 1.54), (x, 0.288, 1.2)], 0.013, M.leather("#26201d"), "chest", 5)
        ball((0.09, 0.05, 0.09), (0.19, 0.12, 0.98), M.linen("#8d8468"), "hips", 1)


def steel_helmet(paint, z=1.795):
    """A deep steel helmet with a small brim and its strap."""
    lathe([(0.19, -0.012), (0.196, 0.004), (0.172, 0.03), (0.166, 0.09), (0.135, 0.15), (0.075, 0.183), (0, 0.192)], paint, "head", 16, (0, 0.0, z), (0, -0.06, 1))
    tube([(-0.13, -0.02, 1.8), (-0.105, -0.08, 1.66), (0, -0.12, 1.585), (0.105, -0.08, 1.66), (0.13, -0.02, 1.8)], 0.01, M.leather("#4a3626"), "head", 4)


# ---- Weapons, all held in the right hand, pointing along +z with their sights towards -y ----


def long_rifle():
    """A muzzle-loading rifle with a wooden stock to near its end, and a bayonet."""
    w = M.wood("#6e4224")
    loft([(G(0, 0.075, -0.3), 0.026, 0.066), (G(0, 0.07, -0.27), 0.028, 0.068), (G(0, 0.022, -0.06), 0.026, 0.036), (G(0, 0.0, 0.04), 0.032, 0.044), (G(0, -0.005, 0.3), 0.029, 0.036), (G(0, -0.01, 0.74), 0.024, 0.026)], w, "tool.R", 8)
    tube([G(0, -0.035, 0.04), G(0, -0.032, 0.92)], [0.023, 0.018], M.steel("#8f969d"), "tool.R", 8)
    for z in (0.3, 0.52, 0.72):
        tube([G(0, -0.017, z), G(0, -0.017, z + 0.03)], 0.037, M.bronze(), "tool.R", 8)
    box((0.03, 0.05, 0.07), G(-0.03, -0.045, 0.05), M.steel(), "tool.R", 0.008)
    plate([(-0.02, 0), (0.02, 0), (0.014, 0.3), (0, 0.38)], 0.012, M.steel("#d3dae0"), "tool.R", G(0, 0.0, 0.88))


def service_rifle():
    """A self-loading rifle of the 1940s."""
    w = M.wood("#7a4a28")
    loft([(G(0, 0.085, -0.3), 0.028, 0.07), (G(0, 0.078, -0.26), 0.03, 0.07), (G(0, 0.03, -0.05), 0.027, 0.038), (G(0, 0.0, 0.05), 0.036, 0.045), (G(0, -0.005, 0.28), 0.036, 0.042), (G(0, -0.01, 0.52), 0.03, 0.032)], w, "tool.R", 8)
    box((0.05, 0.05, 0.2), G(0, -0.045, 0.1), gunmetal(), "tool.R", 0.01)
    box((0.045, 0.09, 0.09), G(0, 0.05, 0.12), gunmetal(), "tool.R", 0.01)
    tube([G(0, -0.025, 0.2), G(0, -0.025, 0.8)], [0.024, 0.019], gunmetal(), "tool.R", 8)
    box((0.014, 0.05, 0.02), G(0, -0.055, 0.76), gunmetal(), "tool.R", 0.004)


def assault_rifle():
    """A short modern rifle with a sight on top and a curved magazine."""
    d = dark("#26282b")
    box((0.05, 0.1, 0.16), G(0, 0.02, -0.27), d, "tool.R", 0.015)
    tube([G(0, -0.01, -0.22), G(0, -0.01, -0.02)], 0.024, d, "tool.R", 7)
    box((0.056, 0.095, 0.28), G(0, -0.01, 0.1), d, "tool.R", 0.012)
    box((0.036, 0.13, 0.05), G(0, 0.075, 0.0), d, "tool.R", 0.012, (18, 0, 0))
    tube([G(0, 0.03, 0.15), G(0, 0.13, 0.16), G(0, 0.21, 0.2)], [0.034, 0.034, 0.03], M.surface("magazine", "#7a6a4c", 0.6, scale=9, wear=0.5), "tool.R", 6)
    box((0.066, 0.075, 0.28), G(0, -0.012, 0.37), M.surface("handguard", "#7a6a4c", 0.6, scale=9, wear=0.5), "tool.R", 0.014)
    tube([G(0, -0.01, 0.5), G(0, -0.01, 0.68)], 0.017, d, "tool.R", 7)
    tube([G(0, -0.01, 0.64), G(0, -0.01, 0.75)], 0.028, d, "tool.R", 8)
    box((0.05, 0.03, 0.12), G(0, -0.07, 0.1), d, "tool.R", 0.006)
    tube([G(0, -0.105, 0.04), G(0, -0.105, 0.17)], [0.036, 0.04], d, "tool.R", 9)
    ball((0.03, 0.03, 0.012), G(0, -0.105, 0.17), M.surface("lens", "#3f8fa8", 0.12, 0.3, pattern="plain", wear=0), "tool.R", 1)


def rail_rifle():
    """A heavy rifle of the future: two long rails with glowing coils between them."""
    d, light = gunmetal(), glow()
    box((0.1, 0.17, 0.4), G(0, 0.0, 0.0), M.main_paint(), "tool.R", 0.03, taper=0.9)
    box((0.08, 0.12, 0.2), G(0, 0.03, -0.27), d, "tool.R", 0.02)
    box((0.11, 0.1, 0.12), G(0, 0.12, 0.13), d, "tool.R", 0.02)
    for y in (-0.055, 0.045):
        box((0.05, 0.045, 0.78), G(0, y, 0.56), d, "tool.R", 0.012)
    for z in (0.3, 0.45, 0.6, 0.75):
        box((0.075, 0.075, 0.05), G(0, -0.005, z), light, "tool.R", 0.012)
    box((0.09, 0.17, 0.07), G(0, -0.005, 0.94), M.trim_paint(), "tool.R", 0.02)
    box((0.05, 0.05, 0.2), G(0, -0.115, 0.06), d, "tool.R", 0.012)


def glow(colour="#59e6ff"):
    return M.surface(f"glow {colour}", colour, 0.25, pattern="plain", vary=0.0, wear=0.0, glow=2.5)


# ---- Units ----


def finish(name, ready, muzzle, shots, limit=3600, hit=0.42, info=None, rig=RIG, step=0.34, walk=0.9, march=None, aimed=None, kick=0.05):
    """Gives a soldier with a gun its movements: stand, walk, aim and fire, fall."""
    aimed = {**aim(), **(aimed or {})}
    first, last = shots[0][0], shots[-1][1]
    pushed = {**aimed, "right": V(aimed["right"]) + V((0, kick, 0.015)), "chest": V(aimed["chest"]) + V((-3, 0, 0))}
    keys = [(0, {}), (first - 0.14, aimed), (first, aimed)]
    for a, b in shots:
        keys += [(a + 0.03, pushed), ((a + b) / 2 + 0.06, aimed)]
    keys = [k for i, k in enumerate(keys) if not i or k[0] > keys[i - 1][0]]
    keys += [(min(0.86, last + 0.14), aimed), (1, ready)]
    save(
        name, rig,
        {
            "idle": (2.6, breathe(ready, {"chest": (1.6, 0, 1.5), "hips": (0, 0, 0.007), "right": (0, 0, 0.014), "look": (0, 0, 5)})),
            "walk": (walk, stride({**ready, **(march or {})}, step)),
            "attack": (1.2, flashing(act(keys, ready), rig, "tool.R", muzzle, shots)),
            "die": (1.3, fall(ready)),
        },
        limit=limit, info={"count": 4, "hit": hit, **(info or {})},
    )


def aim(height=1.6):
    """Standing side on with the rifle at the shoulder."""
    return {
        "right": (-0.13, -0.27, height), "aim": (0.02, -1, 0.0), "top": (0, 0, 1), "reach": 0.32, "look": (4, 6, 4),
        "chest": (4, 0, -34), "hips": (0, -0.03, -0.05), "hips_turn": (0, 0, -8), "foot_R": (-0.17, 0.24, 0), "foot_L": (0.12, -0.22, 0),
        "elbow_R": (-0.9, 0.2, -0.25), "elbow_L": (0.5, 0.0, -1),
    }


def rifleman():
    line_infantry()
    long_rifle()
    flash_shape(0.8)
    rifleman_moves("rifleman")


def rifleman_moves(name):
    # Bayonet forward, ready to advance.
    ready = {
        "right": (-0.2, -0.14, 1.08), "aim": (0.3, -1, 0.42), "top": (-0.1, 0.3, 1), "reach": 0.36, "look": (0, 0, 4),
        "chest": (4, 0, -22), "hips": (0, 0, -0.04), "foot_R": (-0.17, 0.17, 0), "foot_L": (0.13, -0.16, 0), "elbow_R": (-0.7, 0.9, -0.2), "elbow_L": (0.7, 0.1, -1),
    }
    finish(f"units/{name}", ready, G(0, -0.032, 0.92), [(0.42, 0.5)], kick=0.08)


def infantry():
    """A foot soldier of the 1940s."""
    khaki, straps = M.linen("#8f8460"), M.linen("#a5986e")
    P.body(1, legs=M.linen("#6f6a4c"), boots=M.leather("#4a2f1d"), sleeves=wool(), girth=1.05, beard="hood", hair="#1f1510")
    coat(wool(), 0.84, 1.35, straps, 1.06, wool())
    steel_helmet(M.main_paint())
    lathe([(0.1735, 0.03), (0.1765, 0.032), (0.174, 0.06), (0.171, 0.06)], M.trim_paint(), "head", 16, (0, 0.0, 1.795), (0, -0.06, 1))
    # Webbing, ammunition pouches, canteen and a spade on the pack.
    for k in (-1, 1):
        tube([(k * 0.13, 0.12, 1.47), (k * 0.14, 0.02, 1.535), (k * 0.13, -0.145, 1.44), (k * 0.12, -0.165, 1.32), (k * 0.11, -0.145, 1.12)], 0.024, straps, "chest", 5)
        for x in (0.07, 0.15):
            pouch((0.075, 0.06, 0.11), (k * x, -0.165, 1.09), khaki)
        s = "RL"[k > 0]
        a, b = V(P.RIG[f"shin.{s}"][1]), V(P.RIG[f"shin.{s}"][2])
        tube([a.lerp(b, 0.36) + V((0, 0.012, 0)), a.lerp(b, 0.92)], [0.088, 0.072], khaki, f"shin.{s}", 9)
    box((0.33, 0.16, 0.34), (0, 0.21, 1.33), khaki, "chest", 0.03)
    box((0.26, 0.06, 0.16), (0, 0.3, 1.28), khaki, "chest", 0.02)
    tube([(-0.19, 0.2, 1.51), (0.19, 0.2, 1.51)], 0.065, M.linen("#7c7a5e"), "chest", 9)
    tube([(0.2, 0.22, 1.5), (0.2, 0.22, 1.12)], 0.016, M.wood(), "chest", 6)
    plate([(-0.07, 0.09), (0.07, 0.09), (0.07, -0.05), (0, -0.1), (-0.07, -0.05)], 0.014, gunmetal(), "chest", (0.2, 0.235, 1.08))
    ball((0.065, 0.045, 0.085), (-0.19, 0.11, 1.0), khaki, "hips", 1)
    # An armband in the country's second colour.
    a, b = V(P.RIG["upper.L"][1]), V(P.RIG["upper.L"][2])
    tube([a.lerp(b, 0.42), a.lerp(b, 0.72)], [0.085, 0.077], M.trim_cloth(), "upper.L", 9)
    service_rifle()
    flash_shape(0.8)
    infantry_moves("infantry")


def infantry_moves(name):
    ready = {
        "right": (-0.21, -0.2, 1.1), "aim": (0.62, -0.75, 0.5), "top": (-0.3, 0.2, 1), "reach": 0.33, "look": (0, 0, -4),
        "chest": (7, 0, -14), "hips": (0, 0, -0.06), "foot_R": (-0.18, 0.15, 0), "foot_L": (0.15, -0.14, 0), "elbow_R": (-0.8, 0.8, -0.3), "elbow_L": (0.8, 0.1, -0.8),
    }
    finish(f"units/{name}", ready, G(0, -0.025, 0.8), [(0.3, 0.36), (0.45, 0.51), (0.6, 0.66)], hit=0.46, march={"chest": (12, 0, -10)}, walk=0.85, step=0.38)


def modern_infantry():
    """A foot soldier of today, with body armour and a radio."""
    vest, black = M.linen("#80765a"), dark("#25272a")
    P.body(2, legs=camouflage(), boots=M.leather("#7d6243"), sleeves=camouflage(), girth=1.08, beard="hood", hair="#3b2a1c")
    coat(camouflage(), 0.88, 1.2, vest, 1.04, vest)
    # Helmet: cut high at the ears, with ear cups, goggles and a night-sight mount.
    loft([((0, 0.03, 1.775), 0.155, 0.158), ((0, 0.012, 1.82), 0.166, 0.182), ((0, 0.01, 1.89), 0.153, 0.17), ((0, 0.01, 1.95), 0.104, 0.12), ((0, 0.01, 1.968), 0.04, 0.05)], camouflage(), "head", 14)
    loft([((0, -0.0, 1.835), 0.172, 0.194), ((0, -0.0, 1.87), 0.17, 0.19)], black, "head", 14)
    box((0.22, 0.05, 0.07), (0, -0.178, 1.86), M.surface("goggles", "#c9862e", 0.12, 0.4, pattern="plain", wear=0), "head", 0.02)
    box((0.07, 0.07, 0.06), (0, -0.175, 1.93), black, "head", 0.012)
    for k in (-1, 1):
        ball((0.035, 0.06, 0.07), (k * 0.152, 0.01, 1.74), black, "head", 1)
    tube([(0.15, -0.03, 1.71), (0.12, -0.13, 1.66), (0.04, -0.165, 1.655)], 0.009, black, "head", 4)
    # Plate carrier with pouches.
    P.cuirass(vest, girth=1.19)
    for x in (-0.12, 0.0, 0.12):
        box((0.1, 0.06, 0.15), (x, -0.195, 1.2), vest, "chest", 0.012, taper=0.95)
    box((0.14, 0.03, 0.05), (0, -0.205, 1.385), M.trim_cloth(), "chest", 0.008)
    P.shoulders(camouflage(), 1.0)
    for k, s in ((-1, "R"), (1, "L")):
        a, b = V(P.RIG[f"upper.{s}"][1]), V(P.RIG[f"upper.{s}"][2])
        c = a.lerp(b, 0.45)
        box((0.03, 0.1, 0.11), c + V((k * 0.075, 0, 0.02)), M.trim_cloth(), f"upper.{s}", 0.008, (0, k * -30, 0))
        a, b = V(P.RIG[f"shin.{s}"][1]), V(P.RIG[f"shin.{s}"][2])
        tube([a.lerp(b, 0.42) + V((0, 0.012, 0)), a.lerp(b, 0.92)], [0.084, 0.07], M.leather("#7d6243"), f"shin.{s}", 9)
        ball((0.075, 0.05, 0.09), V(P.RIG[f"shin.{s}"][1]) + V((0, -0.06, 0)), black, f"shin.{s}", 1)
    pouch((0.07, 0.15, 0.2), (-0.225, 0.0, 0.93), black, "thigh.R")
    # Pack, bedroll and aerial.
    box((0.34, 0.19, 0.4), (0, 0.235, 1.34), vest, "chest", 0.04, taper=0.92)
    box((0.24, 0.07, 0.2), (0, 0.345, 1.28), vest, "chest", 0.02)
    tube([(-0.2, 0.24, 1.1), (0.2, 0.24, 1.1)], 0.07, camouflage(), "chest", 9)
    tube([(0.14, 0.25, 1.5), (0.16, 0.27, 2.12)], [0.012, 0.006], black, "chest", 5)
    assault_rifle()
    flash_shape(0.75)
    modern_infantry_moves("mechanized-infantry")


def modern_infantry_moves(name):
    ready = {
        "right": (-0.17, -0.24, 1.2), "aim": (0.42, -0.9, -0.12), "top": (0, 0.1, 1), "reach": 0.34, "look": (2, 0, -6),
        "chest": (8, 0, -16), "hips": (0, 0, -0.07), "foot_R": (-0.19, 0.15, 0), "foot_L": (0.16, -0.14, 0), "elbow_R": (-0.8, 0.6, -0.6), "elbow_L": (0.7, 0.0, -1),
    }
    shots = [(0.28 + i * 0.08, 0.31 + i * 0.08) for i in range(5)]
    finish(f"units/{name}", ready, G(0, -0.01, 0.75), shots, hit=0.44, march={"chest": (12, 0, -12)}, walk=0.85, step=0.38, kick=0.03)


def exosuit_infantry():
    """A soldier inside a powered suit."""
    under, metal, plate_, light = dark("#33373d"), gunmetal(), M.main_paint(), glow()
    pale = M.surface("suit panels", "#a9afb5", 0.45, 0.2, scale=6, vary=0.15, bump=0.08, wear=0.6)
    with C.kit.group() as suit:
        P.body(3, legs=under, boots=metal, sleeves=under, girth=1.12, beard="hood", face=False)
        coat(under, 0.9, 1.0, metal, 1.1)
        # Closed helmet with a glowing visor.
        loft([((0, -0.01, 1.54), 0.11, 0.12), ((0, -0.025, 1.62), 0.145, 0.165), ((0, -0.02, 1.74), 0.17, 0.19), ((0, 0.0, 1.86), 0.158, 0.18), ((0, 0.02, 1.945), 0.09, 0.115), ((0, 0.02, 1.955), 0.03, 0.04)], pale, "head", 12, power=2.7)
        box((0.25, 0.08, 0.075), (0, -0.175, 1.765), light, "head", 0.025)
        ball((0.045, 0.205, 0.2), (0, 0.005, 1.785), plate_, "head", 2)
        for k in (-1, 1):
            box((0.05, 0.13, 0.13), (k * 0.17, 0.01, 1.72), metal, "head", 0.02)
        # Chest, back and hips.
        loft([((0, 0, 1.55), 0.17, 0.13), ((0, -0.01, 1.47), 0.28, 0.2), ((0, -0.03, 1.33), 0.27, 0.225), ((0, -0.01, 1.2), 0.2, 0.17), ((0, 0, 1.13), 0.185, 0.15)], plate_, "chest", 16, power=2.8)
        lathe([(0.075, 0), (0.075, 0.03), (0.05, 0.035)], metal, "chest", 14, (0, -0.235, 1.36), (0, -1, 0))
        lathe([(0.05, 0), (0.045, 0.045), (0, 0.05)], light, "chest", 12, (0, -0.235, 1.36), (0, -1, 0))
        box((0.42, 0.26, 0.13), (0, 0, 1.02), pale, "hips", 0.04)
        box((0.15, 0.05, 0.2), (0, -0.14, 0.94), plate_, "hips", 0.02, taper=1.0)
        # Power pack with two thrusters.
        box((0.36, 0.2, 0.42), (0, 0.27, 1.37), metal, "chest", 0.04)
        for k in (-1, 1):
            lathe([(0.05, 0.0), (0.075, 0.02), (0.08, 0.3), (0.055, 0.38), (0, 0.39)], pale, "chest", 10, (k * 0.13, 0.4, 1.2))
            lathe([(0.055, 0.0), (0.0, 0.01)], light, "chest", 10, (k * 0.13, 0.4, 1.195))
        box((0.12, 0.04, 0.2), (0, 0.385, 1.45), M.trim_paint(), "chest", 0.012)
        for k, s in ((-1, "R"), (1, "L")):
            sh, el, wr = V(P.RIG[f"upper.{s}"][1]), V(P.RIG[f"fore.{s}"][1]), V(P.RIG[f"fore.{s}"][2])
            hip, kn, an = V(P.RIG[f"thigh.{s}"][1]), V(P.RIG[f"shin.{s}"][1]), V(P.RIG[f"shin.{s}"][2])
            # Large shoulder plates with a stripe.
            ball((0.15, 0.17, 0.12), sh + V((k * 0.05, 0, 0.03)), plate_, f"upper.{s}", 2, (0, k * 24, 0))
            ball((0.158, 0.05, 0.129), sh + V((k * 0.052, 0, 0.032)), M.trim_paint(), f"upper.{s}", 2, (0, k * 24, 0))
            tube([sh.lerp(el, 0.45), sh.lerp(el, 0.9)], [0.088, 0.08], pale, f"upper.{s}", 8)
            ball(0.07, el, metal, f"fore.{s}", 1)
            tube([el.lerp(wr, 0.18), el.lerp(wr, 0.5), el.lerp(wr, 0.92)], [0.075, 0.095, 0.075], plate_, f"fore.{s}", 8)
            box((0.12, 0.13, 0.12), wr + V((0, 0, -0.005)), metal, f"fore.{s}", 0.035)
            # Legs: thigh plate, knee joint, shin plate, big boots and a piston behind.
            tube([hip.lerp(kn, 0.2), hip.lerp(kn, 0.5), hip.lerp(kn, 0.85)], [0.125, 0.125, 0.1], pale, f"thigh.{s}", 8)
            box((0.13, 0.05, 0.24), hip.lerp(kn, 0.5) + V((0, -0.115, 0)), plate_, f"thigh.{s}", 0.025)
            ball((0.09, 0.09, 0.09), kn + V((0, -0.02, 0)), metal, f"shin.{s}", 1)
            tube([kn.lerp(an, 0.2), kn.lerp(an, 0.55), kn.lerp(an, 0.98)], [0.098, 0.118, 0.095], plate_, f"shin.{s}", 8)
            tube([hip.lerp(kn, 0.7) + V((0, 0.12, 0)), kn.lerp(an, 0.6) + V((0, 0.13, 0))], 0.022, M.steel(), f"shin.{s}", 6)
            box((0.17, 0.34, 0.11), (an.x, -0.05, 0.058), metal, f"shin.{s}", 0.03, taper=0.85)
        rail_rifle()
    moved(suit.parts, scale=BIG)
    flash_shape(1.0, colour="#c4f6ff")
    ready = {
        "right": (-0.24, -0.24, 1.12), "aim": (0.42, -0.95, 0.12), "top": (0, 0.1, 1), "left": (0.0, -0.5, 1.2), "look": (0, 0, -4),
        "chest": (6, 0, -20), "hips": (0, 0, -0.05), "foot_R": (-0.21, 0.15, 0), "foot_L": (0.18, -0.14, 0), "elbow_R": (-0.9, 0.7, -0.5), "elbow_L": (0.8, 0.0, -0.9),
    }
    aimed = {**ready, "right": (-0.2, -0.24, 1.3), "aim": (0.06, -1, 0.02), "left": (-0.06, -0.55, 1.34), "chest": (5, 0, -34), "hips": (0, -0.04, -0.07), "foot_R": (-0.23, 0.25, 0), "foot_L": (0.17, -0.23, 0)}
    recoil = {**aimed, "right": (-0.2, -0.12, 1.34), "left": (-0.06, -0.43, 1.4), "aim": (0.06, -1, 0.12), "chest": (-3, 0, -38)}
    attack = act([(0, {}), (0.26, aimed), (0.4, aimed), (0.46, recoil), (0.62, aimed), (0.76, aimed), (1, ready)], ready)
    save(
        "units/exosuit-infantry", GROWN,
        {
            "idle": (2.8, grown(breathe(ready, {"chest": (1.4, 0, 1.5), "hips": (0, 0, 0.008), "right": (0, 0, 0.012), "left": (0, 0, 0.012)}))),
            "walk": (1.0, grown(stride(ready, step=0.36, lift=0.15, wide=0.15, lean=8))),
            "attack": (1.3, flashing(grown(attack), GROWN, "tool.R", G(0, -0.005, 0.98) * BIG, [(0.4, 0.47)])),
            "die": (1.4, grown(fall(ready))),
        },
        limit=3600, info={"count": 3, "hit": 0.4, "space": 1.6},
    )


BIG = 1.16
GROWN = {k: (p, tuple(BIG * V(a)), tuple(BIG * V(b))) for k, (p, a, b) in P.RIG.items()}
GROWN["flash"] = flash_bone()


def grown(anim):
    """The movements of an ordinary person, for the larger skeleton of the suit."""

    def at(t):
        out = {}
        for b, world in anim(t).items():
            moved_ = world @ P._rest(b, P.RIG).inverted()
            moved_.translation *= BIG
            out[b] = moved_ @ P._rest(b, GROWN)
        return out

    return at


ALL = {
    "units/rifleman": rifleman,
    "units/infantry": infantry,
    "units/mechanized-infantry": modern_infantry,
    "units/exosuit-infantry": exosuit_infantry,
}
