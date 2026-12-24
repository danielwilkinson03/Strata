"""Foot soldiers that only one country has. The ones on horseback are in own_mounted.py, machines and elephants in own_engines.py.

Worked from old pictures and museum pieces, listed here once:
- Chasqui (Inca), with the white feathers, shell trumpet, star-headed club and sling that Guaman Poma drew: https://en.wikipedia.org/wiki/Chasqui
- Immortal (Persia): https://en.wikipedia.org/wiki/Immortals_(Achaemenid_Empire) and the brick archers of Susa
- Hoplite (Greece): https://en.wikipedia.org/wiki/Hoplite and https://en.wikipedia.org/wiki/Muscle_cuirass
- Legionary (Rome): https://en.wikipedia.org/wiki/Lorica_segmentata and https://en.wikipedia.org/wiki/Scutum
- Atlatl thrower (Maya): https://en.wikipedia.org/wiki/Spear-thrower and https://en.wikipedia.org/wiki/Maya_warfare
- Jaguar warrior (Aztecs): https://en.wikipedia.org/wiki/Jaguar_warrior
- Shotel warrior (Ethiopia): https://en.wikipedia.org/wiki/Shotel
- Longbowman (England): https://en.wikipedia.org/wiki/English_longbow
- Fire lancer (China): https://en.wikipedia.org/wiki/Fire_lance
- Janissary (Ottomans), with the white felt cap, long tunic and wide cloth belt: https://en.wikipedia.org/wiki/Janissary and
  https://warfarehistorynetwork.com/article/17th-century-ottoman-janissary-musketeer/
- Musketeer of the Guard (France), with the cross on a loose tabard: https://en.wikipedia.org/wiki/Musketeers_of_the_Guard and
  https://musee-armee.fr/ExpoMousquetaires/the-real-musketeers.html
- Minuteman (America): https://en.wikipedia.org/wiki/Minutemen and https://en.wikipedia.org/wiki/Tricorne
- Fatherland Volunteer (Brazil): https://en.wikipedia.org/wiki/Fatherland_Volunteers
"""
import math

import dress_common as D
import dress_mesoamerican as MA
import early_common as E
import materials as M
import people as P
import units_early_foot as F
import units_later as S
from early_common import L, R, UP
from kit import V, ball, box, custom, lathe, loft, plate, tube
from later_common import coat, flash_shape

show = E.shown((0, 0, 1.0), 1.45)
BLACK = "#17100c"
WHITE = "#efe6d2"


# ---- Ancient and Classical ----


def chasqui(name):
    P.body(1, legs=M.skin(1), boots=M.skin(1), bare_arms=True, hair=BLACK)
    MA.checked_tunic(0.68)
    D.sandals(M.leather("#8a5a30"))
    D.band(M.trim_cloth(), 1.05, 1.11, 1.16)
    # The big fan of white feathers that the next runner looks out for.
    D.headband(M.main_cloth(), 1.8, 0.05, False)
    D.feather_fan([M.linen("#fbf7ec")], 11, 88, 0.36, 0.046, 1.85, 0.06, 0.12)
    for s, _ in D.SIDES:
        x = P.RIG[f"shin.{s}"][2][0]
        lathe([(0.076, 0), (0.094, 0.02), (0.078, 0.06)], M.trim_cloth(), f"shin.{s}", 9, (x, 0.012, 0.38))
    # A bag for the knotted cords that hold the message, whose ends hang out.
    D.strap([(0.13, 0.12, 1.4), (0.15, 0.0, 1.5), (0.08, -0.14, 1.4), (-0.06, -0.16, 1.24), (-0.18, -0.03, 1.1)], 0.02, M.trim_cloth())
    box((0.1, 0.2, 0.2), (-0.25, 0.02, 0.98), M.main_cloth(), "hips", 0.03)
    box((0.106, 0.206, 0.04), (-0.25, 0.02, 1.0), M.trim_cloth(), "hips", 0.01)
    for i, c in enumerate(("#b0402c", "#d9b24c", "#5c7a4a", "#efe6d2", "#7a4a28")):
        y = -0.07 + 0.035 * i
        tube([(-0.25, y, 1.08), (-0.315, y, 1.05), (-0.32, y, 0.82 - 0.03 * (i % 3))], 0.01, M.linen(c), "hips", 4)
    # A bundle knotted round the back, and a sling at the belt.
    tube([(-0.2, 0.22, 1.2), (-0.08, 0.25, 1.25), (0.08, 0.25, 1.33), (0.2, 0.2, 1.4)], [0.05, 0.1, 0.1, 0.05], M.main_cloth(), "chest", 9)
    tube([(0.2, -0.05, 1.06), (0.24, -0.04, 0.8), (0.22, 0.02, 0.78), (0.21, 0.03, 1.06)], 0.011, M.linen("#d8c79c"), "hips", 4)
    # The shell trumpet in the left hand.
    shell = M.surface("shell", "#f0dcc0", 0.4, scale=6, vary=0.25, bump=0.15, wear=0.3)
    loft([(L + V((0, 0.13, 0.03)), 0.012, 0.012, (0, -1, 0)), (L + V((0, 0.05, 0.03)), 0.045, 0.045, (0, -1, 0)), (L + V((0, -0.04, 0.03)), 0.08, 0.075, (0, -1, 0)), (L + V((0.01, -0.12, 0.03)), 0.065, 0.055, (0, -1, 0)), (L + V((0.02, -0.18, 0.03)), 0.02, 0.02, (0, -1, 0))], shell, "tool.L", 9)
    # The star-headed club.
    tube([R - UP * 0.25, R + UP * 0.55], [0.018, 0.022], M.wood("#7a4a28"), "tool.R", 7)
    plate(E.star(0.1, 6, 0.55), 0.06, M.bronze("#c99a55"), "tool.R", R + UP * 0.55, (1, 0, 0), (0, 1, 0), 0.006)
    ball(0.045, R + UP * 0.55, M.bronze("#c99a55"), "tool.R", 1)
    F.scout_moves(name)


def immortal(name):
    robe, trim, gold = M.main_cloth(), M.trim_cloth(), M.gold()
    P.body(1, legs=M.linen("#c9a25a"), boots=M.leather("#c4893f"), sleeves=robe, hair=BLACK)
    # A curled beard, and hair gathered at the neck.
    D.beard(BLACK, 0.05)
    ball((0.16, 0.1, 0.09), (0, 0.1, 1.64), M.hair(BLACK), "head", 2)
    E.tunic(robe, 0.34, 1.3, None, 1.05)
    D.wide_sleeves(robe, 0.92, 0.155)
    for s, _ in D.SIDES:
        a, b = V(P.RIG[f"fore.{s}"][1]), V(P.RIG[f"fore.{s}"][2])
        tube([a.lerp(b, 0.76), a.lerp(b, 0.95)], [0.148, 0.165], trim, f"fore.{s}", 9)
    # Rosettes scattered over the robe, and patterned edges.
    for z, n, w, d in ((0.56, 9, 0.282, 0.235), (0.8, 8, 0.25, 0.205), (1.3, 7, 0.222, 0.168)):
        for x, y in D.spin(n, z * 5):
            plate(E.star(0.036, 8, 0.6), 0.016, gold if z < 1 else trim, "chest" if z > 1.1 else ["thigh.R", "thigh.L", "hips"], (x * w, y * d, z), (-y, x, 0), bevel=0)
    loft([((0, 0, 0.335), 0.318, 0.268), ((0, 0, 0.42), 0.308, 0.26)], trim, ["thigh.R", "thigh.L", "hips"], 18, caps=False)
    D.band(M.leather("#c4893f"), 1.05, 1.12, 1.14)
    E.collar(gold, 0.17, 1.46, 1.56)
    # A tall fluted crown of cloth, held by a gold band.
    n = 14
    lathe([(0.15, 0), (0.158, 0.02), (0.168, 0.2), (0.15, 0.205), (0, 0.19)], trim, "head", n, (0, 0.006, 1.8))
    for x, y in D.spin(n):
        tube([(x * 0.156, 0.006 + y * 0.162, 1.82), (x * 0.168, 0.006 + y * 0.172, 1.995)], 0.014, trim, "head", 4)
    lathe([(0.152, 0), (0.168, 0.0), (0.168, 0.045), (0.152, 0.05)], gold, "head", 16, (0, 0.006, 1.795))
    E.quiver()
    # The great shield with a round cut in each side.
    c = L + V((0.0, -0.11, -0.02))
    hide_, rim = M.main_paint(), M.leather("#7a4a28")
    shape = [(-0.52, 0.12), (-0.42, 0.25), (-0.22, 0.29), (-0.1, 0.2), (0.0, 0.16), (0.1, 0.2), (0.22, 0.29), (0.42, 0.25), (0.52, 0.12)]
    E.bent([(z, -w, w) for z, w in shape], hide_, c, "tool.L", 0.3, 0.035)
    for (z0, w0), (z1, w1) in zip(shape, shape[1:]):
        for k in (-1, 1):
            tube([c + V((k * w0, 0.6 * w0 * w0, z0)), c + V((k * w1, 0.6 * w1 * w1, z1))], 0.022, rim, "tool.L", 5)
    lathe([(0, 0.06), (0.05, 0.055), (0.1, 0.02), (0.1, 0)], gold, "tool.L", 14, c, (0, -1, 0))
    for z in (-0.33, 0.33):
        plate(E.star(0.1, 8, 0.6), 0.03, M.trim_paint(), "tool.L", c + V((0, -0.035, z)), bevel=0)
    # The spear ends in the golden pomegranate that marked their officers.
    E.spear(-0.85, 1.35, 0.3, M.steel("#d9dde0"), butt=False)
    ball((0.055, 0.055, 0.06), R - UP * 0.86, gold, "tool.R", 2)
    lathe([(0.02, 0), (0.04, -0.05), (0.0, -0.03)], gold, "tool.R", 6, R - UP * 0.91)
    F.spearman_moves(name)


def hoplite(name):
    bronze, red = M.bronze("#c48f45"), M.main_cloth()
    P.body(0, legs=M.skin(0), boots=M.skin(0), bare_arms=True, girth=1.08, hair="#2c1d14", beard="hood", face=False)
    E.tunic(red, 0.68, 1.25)
    D.sandals(M.leather("#6a4527"))
    # Bronze shaped like a bare chest, with leather strips below and at the shoulders.
    P.cuirass(bronze, girth=1.2)
    for k in (-1, 1):
        ball((0.09, 0.04, 0.06), (k * 0.09, -0.165, 1.37), bronze, "chest", 2)
        for i in range(2):
            ball((0.05, 0.02, 0.036), (k * 0.045, -0.168, 1.255 - 0.075 * i), bronze, "chest", 1)
        for i in range(3):
            plate([(-0.03, 0), (0.03, 0), (0.033, -0.14), (-0.033, -0.14)], 0.018, M.linen("#efe6d2"), f"upper.{'R' if k < 0 else 'L'}", (k * 0.27, -0.07 + 0.07 * i, 1.46), (0, 1, 0), (-k * 0.75, 0, 1), 0)
    D.strips(M.linen("#efe6d2"), 12, 1.1, 0.23, 0.045, 0.28, 1.02)
    D.band(M.trim_cloth(), 1.05, 1.11, 1.28)
    P.greaves(bronze)
    P.bracers(M.leather("#6a4527"))
    D.cloak(red, 0.5)
    tube([(0.17, 0.08, 1.5), (0.1, -0.1, 1.51), (-0.1, -0.1, 1.51), (-0.17, 0.08, 1.5)], 0.035, red, "chest", 6)
    F.closed_helmet(bronze)
    # A tall crest that runs from ear to ear, raised on a stalk.
    tube([(0, 0.0, 1.94), (0, 0.0, 2.02)], 0.02, bronze, "head", 6)
    n = 9
    for mat, r0, r1, thick in ((M.trim_cloth(), 0.12, 0.27, 0.06), (bronze, 0.1, 0.135, 0.075)):
        a = [math.radians(-86 + 172 * i / (n - 1)) for i in range(n)]
        for p, q in zip(a, a[1:]):
            plate([(math.sin(p) * r0, math.cos(p) * r0), (math.sin(p) * r1, math.cos(p) * r1), (math.sin(q) * r1, math.cos(q) * r1), (math.sin(q) * r0, math.cos(q) * r0)], thick, mat, "head", (0, 0.0, 1.885), bevel=0)
    # The large round shield. Its picture is an owl, the bird of Athena.
    c = L + V((0.0, -0.07, 0.02))
    lathe([(0, 0.1), (0.16, 0.092), (0.33, 0.06), (0.43, 0.02), (0.43, 0.0), (0.2, 0.04), (0, 0.05)], M.main_paint(), "tool.L", 26, c, (0, -1, 0))
    lathe([(0.41, 0.03), (0.48, 0.014), (0.48, -0.01), (0.41, 0.0)], bronze, "tool.L", 26, c, (0, -1, 0))
    pale, f = M.trim_paint(), c + V((0, -0.085, 0))
    plate([(-0.1, 0.12), (0.1, 0.12), (0.15, -0.02), (0.1, -0.2), (0, -0.27), (-0.1, -0.2), (-0.15, -0.02)], 0.04, pale, "tool.L", f, bevel=0)
    plate([(-0.14, 0.27), (-0.07, 0.23), (0.07, 0.23), (0.14, 0.27), (0.13, 0.12), (0, 0.06), (-0.13, 0.12)], 0.05, pale, "tool.L", f, bevel=0)
    for k in (-1, 1):
        lathe([(0, 0.03), (0.048, 0.024), (0.05, 0)], bronze, "tool.L", 10, f + V((k * 0.062, -0.018, 0.17)), (0, -1, 0))
        ball(0.02, f + V((k * 0.062, -0.05, 0.17)), E.dark(), "tool.L", 1)
    plate([(-0.02, 0.0), (0.02, 0.0), (0, -0.06)], 0.05, bronze, "tool.L", f + V((0, -0.02, 0.14)), bevel=0)
    E.spear(-0.9, 1.45, 0.34, M.steel("#cfd6db"))
    tube([(0.17, 0.05, 1.1), (0.25, 0.2, 0.72)], [0.032, 0.024], M.leather("#5a3018"), "hips", 6)
    F.spearman_moves(name)


def legionary(name):
    steel, bronze, gold = M.steel("#b9c0c8"), M.bronze(), M.gold()
    P.body(2, legs=M.linen("#a5402f"), boots=M.leather("#5a3a22"), sleeves=M.main_cloth(), girth=1.07, hair="#3a2618")
    E.tunic(M.main_cloth(), 0.6, 1.3)
    F.hoops(steel)
    for z in (1.12, 1.19, 1.25, 1.31, 1.38):
        box((0.05, 0.03, 0.025), (0, -0.192, z), bronze, "chest", 0.004)
    # A knotted scarf, hanging straps, greaves, and scales of iron down the sword arm.
    E.collar(M.trim_cloth(), 0.18, 1.47, 1.585)
    ball((0.05, 0.035, 0.04), (0, -0.135, 1.5), M.trim_cloth(), "chest", 1)
    D.strips(M.leather("#7a4526"), 12, 1.07, 0.2, 0.04, 0.3, 1.02)
    D.band(M.leather("#5a3018"), 1.03, 1.1, 1.2)
    for x in (-0.09, -0.03, 0.03, 0.09):
        plate([(-0.022, 0), (0.022, 0), (0.022, -0.3), (-0.022, -0.3)], 0.016, M.leather("#5a3018"), "hips", (x, -0.196, 1.05), up=(0, 0.2, 1), bevel=0)
        lathe([(0, 0.02), (0.022, 0.012), (0.022, 0)], gold, "hips", 7, (x, -0.255, 0.77), (0, -1, 0))
    P.greaves(steel)
    a, m, b = V(P.RIG["upper.R"][1]), V(P.RIG["fore.R"][1]), V(P.RIG["fore.R"][2])
    for i in range(4):
        tube([m.lerp(b, 0.04 + 0.2 * i), m.lerp(b, 0.26 + 0.2 * i)], [0.076 - 0.005 * i, 0.07 - 0.005 * i], steel, "fore.R", 9)
    for i in range(2):
        tube([a.lerp(m, 0.55 + 0.2 * i), a.lerp(m, 0.78 + 0.2 * i)], [0.088, 0.08], steel, "upper.R", 9)
    # The helmet of Gaul: brow guard, wide neck guard, cheek pieces and a horsehair crest.
    E.bowl(steel, 1.79)
    lathe([(0.15, 0), (0.17, -0.004), (0.17, 0.03), (0.152, 0.034)], bronze, "head", 16, (0, 0.004, 1.79))
    plate([(-0.15, 0), (0.15, 0), (0.18, 0.13), (-0.18, 0.13)], 0.018, steel, "head", (0, 0.13, 1.71), (1, 0, 0), (0, 0.7, -0.7), 0.005)
    tube([(-0.13, -0.11, 1.845), (0, -0.19, 1.85), (0.13, -0.11, 1.845)], 0.02, bronze, "head", 6)
    E.cheeks(bronze, 1.61)
    tube([(0, 0, 1.94), (0, 0, 2.02)], 0.018, bronze, "head", 6)
    E.crest(M.trim_cloth(), 1.98, 0.2, 0.075, low=1.76)
    D.cloak(M.main_cloth(), 0.72)
    # The long shield, with gold wings and lightning round the boss.
    c = F.scutum(bronze)
    for k in (-1, 1):
        for i, (rise, reach) in enumerate(((0.34, 0.24), (0.26, 0.27), (0.17, 0.28))):
            for sign in (-1, 1):
                E.bent([(sign * (0.07 + (rise - 0.07) * u), *sorted((k * (0.05 + reach * 0.75 * u), k * (0.1 + reach * 0.72 * u)))) for u in (0, 0.5, 1)], gold if i % 2 else M.trim_paint(), c, "tool.L", 0.75, 0.02, 0.018 + 0.004 * i, 1)
        E.bent([(z, *sorted((k * (0.12 + 0.02 * abs(z) * 10), k * 0.29))) for z in (-0.018, 0.018)], gold, c, "tool.L", 0.75, 0.02, 0.022, 2)
    for z in (-0.4, 0.4):
        E.bent([(z - 0.03, -0.06, 0.06), (z, -0.1, 0.1), (z + 0.03, -0.06, 0.06)], gold, c, "tool.L", 0.75, 0.02, 0.02, 2)
    lathe([(0, 0.11), (0.05, 0.095), (0.09, 0.03), (0.12, 0.018), (0.12, 0)], steel, "tool.L", 14, c, (0, -1, 0))
    E.sword(0.58, 0.055)
    F.swordsman_moves(name)


DART = R + V((0, -0.045, 0.5))  # The end of a dart, on the hook of the thrower.
DART_RIG = {**P.RIG, "dart": ("tool.R", tuple(DART), tuple(DART - UP * 0.3))}


def dart(end, bones, length=1.3):
    """A long dart that points down from its feathered end."""
    tube([end, end - UP * length], [0.012, 0.014], M.wood("#c39a62"), bones, 5)
    glass = M.surface("obsidian", MA.OBSIDIAN, 0.15, 0.3, vary=0.2, wear=0.6)
    plate([(-0.018, 0), (0.018, 0), (0.04, -0.05), (0, -0.17), (-0.04, -0.05)], 0.016, glass, bones, end - UP * (length - 0.02), bevel=0)
    for i in range(3):
        a = math.tau * i / 3
        plate([(0.01, -0.02), (0.05, -0.05), (0.05, -0.2), (0.01, -0.24)], 0.008, (M.trim_cloth(), MA.green())[i > 0], bones, end, (math.cos(a), math.sin(a), 0), bevel=0)


def atlatl_thrower(name):
    jade = M.surface("jade", "#3f9a78", 0.35)
    P.body(1, legs=M.skin(1), boots=M.skin(1), bare_arms=True, girth=1.04, hair=BLACK)
    D.torso(1)
    MA.loincloth()
    D.apron(M.main_cloth(), 0.5, 0.05, 1.07, -0.2)
    D.band(M.trim_cloth(), 1.03, 1.12, 1.18)
    for x in (-0.12, -0.04, 0.04, 0.12):
        ball((0.022, 0.018, 0.03), (x, -0.185 + x * x * 1.6, 1.01), jade, "hips", 1)
    D.sandals(M.leather("#8a5a30"))
    # A broad collar of jade, and matching bands on arms and legs.
    E.collar(M.trim_cloth(), 0.23, 1.4, 1.55)
    D.necklace(jade, 0.15, 11, 1.45, 0.026)
    P.bracers(jade)
    for s, _ in D.SIDES:
        x = P.RIG[f"shin.{s}"][2][0]
        lathe([(0.078, 0), (0.09, 0.0), (0.088, 0.07), (0.076, 0.07)], jade, f"shin.{s}", 9, (x, 0.012, 0.32))
    for k in (-1, 1):
        lathe([(0, 0.03), (0.04, 0.024), (0.042, 0)], jade, "head", 10, (k * 0.125, -0.02, 1.7), (k, 0, 0))
    # A headdress with the head of a bird, and long quetzal feathers that fall back.
    D.headband(M.main_cloth(), 1.8, 0.07, False)
    E.bowl(MA.green(), 1.84, 0.148, 0.164, 1.97)
    loft([((0, -0.1, 1.93), 0.075, 0.07, (0, -1, 0)), ((0, -0.2, 1.93), 0.06, 0.055, (0, -1, -0.1)), ((0, -0.28, 1.9), 0.03, 0.03, (0, -1, -0.5)), ((0, -0.31, 1.86), 0.006, 0.006, (0, -0.4, -1))], M.surface("beak", "#e0b04a", 0.5, vary=0.2), "head", 8)
    for k in (-1, 1):
        ball(0.022, (k * 0.06, -0.17, 1.96), E.dark(), "head", 1)
    for i in range(7):
        a = math.radians(-54 + 18 * i)
        E.plume([(math.sin(a) * 0.08, 0.07, 1.93), (math.sin(a) * 0.2, 0.16, 2.0 + 0.14 * math.cos(a)), (math.sin(a) * 0.3, 0.3, 1.97 + 0.12 * math.cos(a)), (math.sin(a) * 0.34, 0.4, 1.8)], (MA.green(), M.trim_cloth())[i % 2], thick=0.032)
    # Spare darts and a small stiff shield on the left arm.
    c = L + V((0.03, -0.08, 0.02))
    lathe([(0, 0.03), (0.17, 0.026), (0.19, 0), (0.17, -0.02), (0, -0.01)], M.main_paint(), "tool.L", 18, c, (0, -1, 0))
    lathe([(0.1, 0.034), (0.135, 0.032)], M.trim_paint(), "tool.L", 18, c, (0, -1, 0))
    ball((0.04, 0.03, 0.04), c + V((0, -0.03, 0)), jade, "tool.L", 1)
    for x in (-0.03, 0.0, 0.03):
        dart(L + V((x, 0.03, 0.55)), "tool.L", 1.25)
    # The thrower: a flat stick with a hook at its far end and loops for two fingers.
    plate([(-0.02, -0.1), (0.02, -0.1), (0.026, 0.1), (0.014, 0.52), (-0.014, 0.52), (-0.026, 0.1)], 0.02, M.wood("#8a5a30"), "tool.R", R + V((0, 0.0, 0)), bevel=0.003)
    box((0.02, 0.05, 0.03), DART + V((0, 0.02, 0.01)), M.linen("#efe6d2"), "tool.R", 0.004)
    for k in (-1, 1):
        ball((0.022, 0.012, 0.03), R + V((k * 0.03, -0.01, 0.05)), M.linen("#efe6d2"), "tool.R", 1)
    dart(DART, "dart")

    idle = {
        **F.STANCE, "hand_R": (-0.38, -0.2, -0.24), "tool_R": (0.05, 0.86, 0.5), "face_R": (0, -0.5, 0.86), "hand_L": (0.32, -0.26, -0.26), "tool_L": (0.1, 0.5, 0.86), "face_L": (0.3, -0.86, 0.5),
        "chest": (3, 0, -10), "head": (-2, 0, 12),
    }
    back = {"tool_R": (0, 1, 0.12), "face_R": (0, -0.12, 1)}

    def wrap(move, clip):
        def at(t):
            out = move(t)
            lift = out["tool.R"] @ P._rest("tool.R", DART_RIG).inverted()
            held = clip != "attack" or t < 0.38 or t > 0.84
            out["dart"] = (lift if held else E.UNSEEN) @ P._rest("dart", DART_RIG)
            return out

        return at

    F.soldier(
        name, idle,
        [
            (0, {}),
            (0.26, {**back, "hand_R": (-0.38, 0.2, 0.22), "elbow_R": (-1, 0.3, 0.2), "chest": (-10, 0, -40), "head": (4, 0, 34), "hips": (0, 0.08, -0.06), "foot_L": (0.16, -0.3, 0), "hand_L": (0.3, -0.45, 0.02)}),
            (0.37, {**back, "hand_R": (-0.22, -0.34, 0.34), "chest": (10, 0, 6), "head": (-6, 0, 0), "hips": (0, -0.08, -0.08)}),
            (0.46, {"hand_R": (-0.06, -0.52, 0.02), "tool_R": (0.1, -0.7, 0.7), "face_R": (0, -0.7, -0.7), "chest": (24, 0, 26), "head": (-14, 0, -18), "hips": (0, -0.14, -0.12), "hand_L": (0.36, 0.0, -0.3)}),
            (0.62, {}),
            (1, idle),
        ],
        0.38, rig=DART_RIG, wrap=wrap, step={"swing": 0.05}, seconds=1.2,
    )


def jaguar_warrior(name):
    fur = D.hide("#d99a45", "#2a1a12")
    pale, red = M.surface("pale fur", "#f0dfbd", 0.9, scale=7, vary=0.2, bump=0.2), M.surface("mouth", "#8f2f28", 0.7, vary=0.2)
    P.body(1, legs=fur, boots=fur, sleeves=fur, girth=1.1, hair=BLACK)
    E.tunic(fur, 0.86, 1.05, None, 1.13)
    MA.loincloth()
    D.apron(M.main_cloth(), 0.5, 0.05, 1.07, -0.205)
    D.band(M.trim_cloth(), 1.04, 1.12, 1.28)
    ball((0.05, 0.04, 0.045), (0, -0.215, 1.08), M.trim_cloth(), "hips", 1)
    loft([((0, -0.07, 1.14), 0.12, 0.115), ((0, -0.085, 1.3), 0.14, 0.115), ((0, -0.06, 1.44), 0.11, 0.11)], pale, "chest", 12)
    # Paws over the hands and feet, and a tail.
    for s, k in D.SIDES:
        x = P.RIG[f"shin.{s}"][2][0]
        for i in (-1, 0, 1):
            tube([(x + 0.035 * i, -0.17, 0.05), (x + 0.036 * i, -0.215, 0.012)], [0.014, 0.003], pale, f"shin.{s}", 4)
        a, b = V(P.RIG[f"fore.{s}"][1]), V(P.RIG[f"fore.{s}"][2])
        tube([a.lerp(b, 0.66), a.lerp(b, 0.86)], [0.07, 0.08], M.trim_cloth(), f"fore.{s}", 9)
        lathe([(0.076, 0), (0.1, 0.02), (0.08, 0.06)], M.trim_cloth(), f"shin.{s}", 9, (x, 0.012, 0.34))
    tube([(0, 0.15, 1.0), (0, 0.26, 0.86), (0, 0.3, 0.62), (0, 0.36, 0.46)], [0.04, 0.034, 0.03, 0.028], fur, "hips", 7)
    # The helmet is a jaguar's head. The face looks out between its jaws.
    loft([((0, 0.03, 1.56), 0.135, 0.125), ((0, 0.045, 1.7), 0.158, 0.145), ((0, 0.03, 1.84), 0.17, 0.17), ((0, 0.01, 1.95), 0.15, 0.165), ((0, 0.01, 2.02), 0.08, 0.1), ((0, 0.01, 2.03), 0.02, 0.02)], fur, "head", 14)
    loft([((0, -0.08, 1.93), 0.125, 0.085, (0, -1, 0)), ((0, -0.19, 1.905), 0.108, 0.072, (0, -1, -0.1)), ((0, -0.28, 1.88), 0.088, 0.055, (0, -1, -0.2)), ((0, -0.32, 1.865), 0.04, 0.028, (0, -1, -0.2))], fur, "head", 12)
    loft([((0, -0.13, 1.855), 0.102, 0.018, (0, -1, 0)), ((0, -0.28, 1.838), 0.076, 0.016, (0, -1, 0))], red, "head", 8)
    ball((0.032, 0.02, 0.022), (0, -0.322, 1.89), E.dark(), "head", 1)
    loft([((0, -0.05, 1.575), 0.122, 0.034, (0, -1, 0)), ((0, -0.15, 1.565), 0.105, 0.03, (0, -1, 0)), ((0, -0.215, 1.57), 0.06, 0.02, (0, -1, 0))], pale, "head", 10)
    ivory = M.linen("#fdf6e2")
    for k in (-1, 1):
        ball((0.03, 0.02, 0.024), (k * 0.082, -0.165, 1.965), M.gold(), "head", 1, (0, k * 20, 0))
        ball((0.012, 0.012, 0.018), (k * 0.086, -0.184, 1.966), E.dark(), "head", 1)
        loft([((k * 0.115, 0.03, 1.98), 0.05, 0.025), ((k * 0.13, 0.03, 2.05), 0.04, 0.02), ((k * 0.135, 0.03, 2.085), 0.01, 0.01)], fur, "head", 7)
        lathe([(0.018, 0), (0.0, -0.075)], ivory, "head", 6, (k * 0.06, -0.27, 1.845))
        for y in (-0.15, -0.19, -0.23):
            lathe([(0.012, 0), (0.0, -0.032)], ivory, "head", 5, (k * (0.102 + (y + 0.15) * 0.3), y, 1.85))
        lathe([(0.014, 0), (0.0, 0.055)], ivory, "head", 5, (k * 0.055, -0.185, 1.59))
    D.feather_fan([MA.green(), M.trim_cloth()], 9, 62, 0.34, 0.04, 1.93, 0.1, 0.3)
    MA.toothed_club(0.66)
    MA.feather_shield(0.34)
    F.swordsman_moves(name)


def shotel_warrior(name):
    white, gold = M.linen(WHITE), M.gold()
    P.body(3, legs=white, boots=M.skin(3), sleeves=white, girth=1.05, hair=BLACK)
    # Hair in rows, tied with a band whose ends hang down.
    ball((0.17, 0.18, 0.13), (0, 0.03, 1.87), M.hair(BLACK), "head", 2)
    D.headband(M.trim_cloth(), 1.8, 0.05)
    D.beard(BLACK)
    E.tunic(white, 0.62, 1.2, None, 1.03)
    loft([((0, 0, 0.63), 0.272, 0.226), ((0, 0, 0.72), 0.262, 0.216)], M.trim_cloth(), ["thigh.R", "thigh.L", "hips"], 18, caps=False)
    D.sandals(M.leather("#6a4527"))
    D.band(M.trim_cloth(), 1.02, 1.15, 1.18)
    # A velvet cape worked with gold and cut into long points.
    velvet = M.main_cloth()
    for x, y in D.spin(9):
        low = 0.3 if y > 0.3 else 0.24
        plate([(-0.09, 0), (0.09, 0), (0.07, -low * 0.7), (0, -low), (-0.07, -low * 0.7)], 0.022, velvet, "chest", (x * 0.292, y * 0.21, 1.33), (-y, x, 0), (-x * 0.16, -y * 0.16, 1), 0)
        ball((0.022, 0.022, 0.022), (x * 0.33, y * 0.245, 1.33 - low * 0.78), gold, "chest", 1)
    loft([((0, 0, 1.31), 0.31, 0.222), ((0, 0, 1.42), 0.268, 0.19), ((0, 0, 1.5), 0.17, 0.14), ((0, 0, 1.55), 0.08, 0.085)], velvet, "chest", 16)
    for z, w, d in ((1.335, 0.306, 0.219), (1.42, 0.274, 0.196)):
        loft([((0, 0, z), w, d), ((0, 0, z + 0.022), w * 0.985, d * 0.985)], gold, "chest", 16, caps=False)
    P.bracers(gold)
    # The round shield of an honoured soldier, covered with worked metal.
    c = D.round_shield(0.38, M.main_paint(), 0, gold, stripe=False, dome=1.7)
    for x, z in D.spin(8):
        tube([c + V((x * 0.13, -0.118, z * 0.13)), c + V((x * 0.25, -0.078, z * 0.25)), c + V((x * 0.34, -0.032, z * 0.34))], [0.02, 0.026, 0.012], gold, "tool.L", 5)
    lathe([(0.1, 0.126), (0.14, 0.118)], M.trim_paint(), "tool.L", 18, c, (0, -1, 0))
    ball((0.075, 0.06, 0.075), c + V((0, -0.12, 0)), gold, "tool.L", 2)
    # The sword, bent almost into a half circle.
    edge, back = [], []
    for i in range(9):
        a = math.radians(-20 + 170 * i / 8)
        for line, r in ((edge, 0.36), (back, 0.36 + 0.055 * (1 - (i / 8) ** 2) + 0.002)):
            line.append((0.36 * math.cos(math.radians(-20)) - r * math.cos(a), 0.2 + r * math.sin(a) * 1.15 + 0.36 * math.sin(math.radians(20)) * 0.15))
    D.blade(edge, back, thick=0.024, guard=0.05)
    F.swordsman_moves(name)


# ---- Medieval and Renaissance ----


def longbowman(name):
    P.body(0, legs=M.linen("#6d3a34"), boots=M.leather("#4a3020"), sleeves=E.quilt("#cdb88f"), girth=1.07, hair="#6a4526")
    E.tunic(E.quilt("#cdb88f"), 0.7, 1.2, None, 1.04)
    # A short coat in two colours, over a padded jacket.
    E.tunic(M.main_cloth(), 0.8, 1.25, None, 1.1)
    plate([(-0.075, 0.16), (0.075, 0.16), (0.085, -0.02), (0, -0.13), (-0.085, -0.02)], 0.03, M.trim_cloth(), "chest", (0, -0.172, 1.3), up=(0, 0.03, 1), bevel=0)
    D.band(M.leather("#5a3018"), 1.04, 1.1, 1.18)
    tube([(0.07, -0.19, 1.06), (0.08, -0.215, 0.82)], [0.016, 0.02], M.leather("#5a3018"), "hips", 5)
    # Mail over the shoulders, a leather guard on the bow arm and a glove.
    loft([((0, 0, 1.36), 0.272, 0.19), ((0, 0, 1.45), 0.235, 0.16), ((0, -0.01, 1.54), 0.13, 0.13), ((0, -0.01, 1.59), 0.085, 0.09)], E.mail(), "chest", 14, caps=False)
    a, b = V(P.RIG["fore.L"][1]), V(P.RIG["fore.L"][2])
    tube([a.lerp(b, 0.25), a.lerp(b, 0.85)], [0.07, 0.056], M.leather("#5a3018"), "fore.L", 9)
    # An open helmet with a long tail at the neck.
    steel = M.steel("#a9b1b9")
    E.bowl(steel, 1.8, 0.153, 0.17, 1.985)
    lathe([(0.153, 0), (0.166, 0.0), (0.162, 0.03), (0.152, 0.03)], steel, "head", 16, (0, 0.004, 1.795))
    plate([(-0.13, 0), (0.13, 0), (0.09, 0.14), (0, 0.19), (-0.09, 0.14)], 0.02, steel, "head", (0, 0.12, 1.8), (1, 0, 0), (0, 0.75, -0.66), 0.004)
    tube([(0, -0.165, 1.85), (0, -0.1, 1.955), (0, 0.01, 1.995), (0, 0.12, 1.95), (0, 0.17, 1.85)], 0.012, steel, "head", 5)
    # Arrows through the belt, a small round shield and a sword.
    for i in range(7):
        x, y = -0.2 - 0.018 * (i % 3), -0.05 + 0.03 * (i // 2)
        tube([(x, y - 0.08, 0.72), (x, y + 0.07, 1.34)], 0.009, M.wood("#c39a62"), "hips", 4)
        box((0.034, 0.034, 0.1), (x, y + 0.056, 1.28), M.linen("#f4efe2"), "hips", 0, (-14, 0, 0))
    lathe([(0, 0.06), (0.05, 0.05), (0.07, 0.015), (0.15, 0.01), (0.15, -0.01), (0, 0)], steel, "hips", 16, (0.23, 0.1, 0.98), (1, 0.4, 0))
    tube([(0.2, 0.05, 1.05), (0.27, 0.32, 0.62)], [0.028, 0.018], M.leather("#3f2616"), "hips", 6)
    # The bow is nearly as tall as its owner: thick in the middle, with horn at the tips.
    yew = M.wood("#c08a45")
    pts = [(0.14, -0.9), (0.075, -0.7), (0.025, -0.4), (-0.02, 0), (0.025, 0.4), (0.075, 0.7), (0.14, 0.9)]
    tube([L + V((0, y, z)) for y, z in pts], [0.011, 0.018, 0.024, 0.03, 0.024, 0.018, 0.011], yew, "tool.L", 7)
    tube([L + V((0, -0.02, -0.08)), L + V((0, -0.02, 0.08))], 0.036, M.leather("#5a3018"), "tool.L", 8)
    for k in (-1, 1):
        lathe([(0.017, 0), (0.014, 0.05), (0, 0.075)], M.linen("#efe6cc"), "tool.L", 6, L + V((0, 0.138, 0.88 * k)), (0, 0.3, k))
        tube([L + V((0, 0.14, 0.89 * k)), L + V((0, 0.34, 0))], 0.009, M.linen("#efe6cc"), ["bow", "string"], 4)
    F.arrow(F.BRACE, "arrow", 0.8)
    F.archer_moves(name)


LANCE_RIG = {**P.RIG, "flash": ("tool.R", tuple(R + UP * 1.62), tuple(R + UP * 1.9))}


def fire_lancer(name):
    iron, red = D.scale_armour("#7d858d", 0.8, 0.45, "#5a2a20", 6), M.main_cloth()
    P.body(2, legs=M.linen("#6b604c"), boots=M.leather("#2c211a"), sleeves=red, girth=1.05, hair=BLACK)
    E.tunic(red, 0.6, 1.3, None, 1.02)
    # A long coat of small iron plates, split at the front, with hanging shoulder guards.
    D.laced(iron, 1.08, 1.42, 5, 1.16)
    for k in (-1, 1):
        for i in range(3):
            plate([(-0.12, 0), (0.12, 0), (0.13, -0.13), (-0.13, -0.13)], 0.022, iron, f"thigh.{'R' if k < 0 else 'L'}", (k * (0.15 + 0.012 * i), -0.13 - 0.018 * i, 1.03 - 0.115 * i), (1, k * 0.7, 0), (0, 0.12, 1), 0)
    D.guards(iron, 4, 0.19)
    D.band(M.trim_cloth(), 1.05, 1.13, 1.24)
    ball((0.06, 0.04, 0.05), (0, -0.2, 1.09), M.trim_cloth(), "chest", 1)
    P.bracers(M.leather("#33211a"))
    E.collar(M.trim_cloth(), 0.16, 1.47, 1.57)
    # An iron helmet with a red tassel and a curtain of plates.
    D.pointed_helmet(M.steel("#8e959d"), 0.17, M.bronze(), 0.05)
    D.curtain(iron, 1.53, 56, 0.215)
    E.plume([(0, 0, 2.0), (0, 0.01, 2.1), (0, 0.08, 2.12), (0, 0.14, 2.0)], M.trim_cloth(), thick=0.05)
    D.moustache(BLACK, 0.065, 0.02)
    # A pot of glowing coals to light the powder, and spare charges.
    lathe([(0, 0), (0.05, 0), (0.07, 0.06), (0.05, 0.11), (0, 0.1)], M.iron(), "hips", 10, (-0.23, -0.04, 0.9))
    ball((0.042, 0.042, 0.02), (-0.23, -0.04, 1.005), M.surface("ember", "#ff8a2a", 0.9, pattern="plain", vary=0.1, wear=0), "hips", 1)
    for i in range(3):
        tube([(0.2 + 0.01 * i, -0.08 + 0.06 * i, 0.9), (0.2 + 0.01 * i, -0.08 + 0.06 * i, 1.08)], 0.026, M.surface("bamboo", "#c9b56a", 0.6, scale=8, vary=0.2), "hips", 7)
    # The spear, with a tube of powder tied below its blade.
    E.spear(-0.95, 1.65, 0.3, thick=0.022)
    bamboo = M.surface("bamboo", "#c9b56a", 0.6, scale=8, vary=0.2)
    c = R + V((0, -0.06, 0))
    tube([c + UP * 1.02, c + UP * 1.6], 0.046, bamboo, "tool.R", 9)
    lathe([(0.03, 0), (0.05, 0), (0.05, 0.02), (0.03, 0.02)], bamboo, "tool.R", 9, c + UP * 1.6)
    lathe([(0, 0), (0.032, 0)], E.dark(), "tool.R", 9, c + UP * 1.606)
    for z in (1.08, 1.3, 1.52):
        lathe([(0.05, 0), (0.056, 0.005), (0.056, 0.035), (0.05, 0.04)], M.trim_cloth(), "tool.R", 9, c + UP * z)
        box((0.03, 0.07, 0.03), R + V((0, -0.03, z + 0.02)), M.trim_cloth(), "tool.R", 0)
    D.tassel(0.96)
    F.burst(c + UP * 1.61, "flash", 2.3)
    for x, y in D.spin(5):
        lathe([(0, 0), (0.035, 0.12), (0, 0.5)], E.flame(), "flash", 4, c + UP * 1.61, (x * 0.35, y * 0.35, 1))

    def wrap(move, clip):
        def at(t):
            out = move(t)
            lift = out["tool.R"] @ P._rest("tool.R", LANCE_RIG).inverted()
            seen = clip == "attack" and 0.3 <= t <= 0.62
            out["flash"] = (lift if seen else E.UNSEEN) @ P._rest("flash", LANCE_RIG)
            return out

        return at

    F.pikeman_moves(name, rig=LANCE_RIG, wrap=wrap)


def janissary(name):
    P.body(0, legs=M.linen("#d8cbb0"), boots=M.leather("#d0a03c"), sleeves=M.trim_cloth(), hair=BLACK)
    gold, felt = M.gold(), M.surface("white felt", "#f2ecdd", 0.95, scale=8, vary=0.1, bump=0.25, wear=0.2)
    # An outer coat to the ankles over a tunic. Its front is open and its long sleeves hang empty behind.
    E.tunic(M.trim_cloth(), 0.5, 1.2, None, 1.02)
    E.tunic(M.main_cloth(), 0.3, 1.5, None, 1.09)
    front = M.trim_cloth()
    D.over(custom([(u * w, -0.12, z) for z, w in ((1.0, 0.045), (0.82, 0.075), (0.62, 0.105), (0.42, 0.13), (0.3, 0.14)) for u in (-1, 0, 1)], [(j * 3 + i, j * 3 + i + 1, j * 3 + i + 4, j * 3 + i + 3) for j in range(4) for i in range(2)], front, ["hips", "thigh.R", "thigh.L"], True, facing=(0, -1, 0)), (0, -1, 0), 0.012)
    for k in (-1, 1):
        tube([(k * 0.23, 0.03, 1.47), (k * 0.27, 0.13, 1.25), (k * 0.27, 0.19, 0.95), (k * 0.26, 0.23, 0.7)], [0.075, 0.07, 0.055, 0.05], M.main_cloth(), "chest", 8)
        ball((0.09, 0.09, 0.05), (k * 0.225, 0, 1.475), M.main_cloth(), "chest", 1, (0, k * 28, 0))
    for i in range(5):
        z = 1.44 - i * 0.07
        tube([(-0.1, -0.157, z), (0, -0.19, z - 0.004), (0.1, -0.157, z)], 0.011, gold, "chest", 4)
        ball(0.018, (0, -0.198, z), gold, "chest", 1)
    # The wide cloth belt holds a curved sword, a dagger and a pistol.
    D.band(M.surface("striped belt", "#d9b24c", 0.8, pattern="weave", scale=9, second="#7a2f28"), 1.0, 1.15, 1.23)
    tube([(0.12, -0.2, 1.16), (-0.06, -0.21, 1.04)], [0.022, 0.018], M.steel(), "hips", 6)
    ball((0.03, 0.03, 0.03), (0.13, -0.2, 1.175), M.linen("#efe6d2"), "hips", 1)
    tube([(0.2, 0.0, 1.05), (0.28, 0.16, 0.82), (0.27, 0.36, 0.68)], [0.03, 0.03, 0.02], M.leather("#3f2616"), "hips", 6)
    ball((0.035, 0.05, 0.035), (0.18, -0.08, 1.13), gold, "hips", 1)
    tube([(-0.21, -0.02, 1.02), (-0.29, -0.05, 0.92), (-0.27, -0.12, 0.84)], [0.045, 0.036, 0.012], M.surface("horn", "#3a2c22", 0.4), "hips", 7)
    D.moustache(BLACK, 0.115, -0.02, 0.02)
    # The tall felt cap folds over and falls down the back. A gold holder at the front has a plume.
    lathe([(0.153, 0), (0.17, 0.004), (0.168, 0.1), (0.15, 0.105)], gold, "head", 16, (0, 0.004, 1.79))
    loft([((0, 0.004, 1.87), 0.152, 0.164), ((0, 0.004, 2.05), 0.14, 0.13), ((0, 0.02, 2.2), 0.145, 0.085), ((0, 0.1, 2.26), 0.15, 0.05, (0, 1, 0.1)), ((0, 0.19, 2.18), 0.155, 0.035, (0, 0.5, -1)), ((0, 0.235, 1.95), 0.165, 0.03, (0, 0.1, -1)), ((0, 0.25, 1.66), 0.17, 0.025, (0, 0.05, -1)), ((0, 0.255, 1.36), 0.165, 0.02, (0, 0, -1))], felt, "head", 14)
    lathe([(0.022, 0), (0.03, 0.0), (0.022, 0.19), (0.012, 0.19)], gold, "head", 6, (0, -0.172, 1.84))
    for x in (-0.05, 0.0, 0.05):
        E.plume([(x * 0.3, -0.172, 2.02), (x, -0.19, 2.2), (x * 2.2, -0.15, 2.36), (x * 3, -0.05, 2.4)], M.trim_cloth(), thick=0.035)
    F.musket()
    for z in (0.12, 0.24, 0.5):
        lathe([(0.043, 0), (0.047, 0.004), (0.043, 0.018)], gold, "tool.R", 8, R + V((0, -0.005, z)))
    F.burst(R + V((0, -0.035, 0.98)), "flash")
    F.musketeer_moves(name)


LILY = ((-0.12, 0), (0.12, 0), (0.09, 0.55), (0.3, 0.62), (0.2, 0.78), (0.1, 0.74), (0, 1), (-0.1, 0.74), (-0.2, 0.78), (-0.3, 0.62), (-0.09, 0.55))


def flower_cross(at, size, bones, up=(0, 0, 1), mat=None):
    """A cross whose arms end in lilies, as sewn on the musketeers' tabards."""
    mat = mat or M.trim_cloth()
    at, up = V(at), V(up).normalized()
    out = V((1, 0, 0))
    for i in range(4):
        a = math.tau * i / 4
        d = out * math.sin(a) + up * math.cos(a)
        side = out * math.cos(a) - up * math.sin(a)
        plate([(x * size, y * size) for x, y in LILY], 0.024, mat, bones, at, side, d, 0)


def guard_musketeer(name):
    lace, black = M.linen("#f6f1e4"), M.leather("#3a2618")
    P.body(0, legs=M.linen("#a5402f"), boots=black, sleeves=M.linen("#a5402f"), girth=1.04, hair="#4a2c18")
    E.tunic(M.linen("#a5402f"), 0.72, 1.05, None, 1.0)
    # High boots with wide turned-down tops.
    for s, _ in D.SIDES:
        x = P.RIG[f"shin.{s}"][2][0]
        loft([((x, 0.012, 0.3), 0.078, 0.084), ((x, 0.0, 0.5), 0.092, 0.1), ((x, -0.005, 0.56), 0.13, 0.14), ((x, -0.005, 0.5), 0.14, 0.15)], black, f"shin.{s}", 11)
        a, b = V(P.RIG[f"fore.{s}"][1]), V(P.RIG[f"fore.{s}"][2])
        tube([a.lerp(b, 0.62), a.lerp(b, 0.88)], [0.066, 0.08], lace, f"fore.{s}", 9)
    # The loose tabard: four panels edged with lace, a cross on each.
    cloth = M.main_cloth()
    loft([((0, 0, 1.05), 0.262, 0.205), ((0, 0, 1.25), 0.25, 0.192), ((0, 0, 1.42), 0.255, 0.17), ((0, 0, 1.5), 0.18, 0.13), ((0, 0, 1.54), 0.09, 0.09)], cloth, "chest", 16, power=2.4)
    for y in (-1, 1):
        def skirt(rows, grow, mat, y=y):
            verts = [(u * w, y * (0.2 + grow + 0.27 * (1.12 - z) - 1.1 * (u * w) ** 2), z) for z, w in rows for u in (-1, -0.5, 0, 0.5, 1)]
            faces = [(j * 5 + i, j * 5 + i + 1, j * 5 + i + 6, j * 5 + i + 5) for j in range(len(rows) - 1) for i in range(4)]
            E.lined(custom(verts, faces if y < 0 else [f[::-1] for f in faces], mat, "hips", True), 0.024)

        skirt([(1.13, 0.225), (0.86, 0.255), (0.6, 0.275)], 0, cloth)
        skirt([(0.65, 0.274), (0.595, 0.28)], 0.012, M.trim_cloth())
    for k in (-1, 1):
        plate([(-0.13, 0.03), (0.13, 0.03), (0.16, -0.28), (-0.16, -0.28)], 0.026, cloth, f"upper.{'R' if k < 0 else 'L'}", (k * 0.265, 0, 1.48), (0, 1, 0), (-k * 0.6, 0, 1), 0)
        plate([(-0.155, -0.25), (0.155, -0.25), (0.165, -0.295), (-0.165, -0.295)], 0.036, M.trim_cloth(), f"upper.{'R' if k < 0 else 'L'}", (k * 0.265, 0, 1.48), (0, 1, 0), (-k * 0.6, 0, 1), 0)
    flower_cross((0, -0.208, 1.27), 0.17, "chest")
    flower_cross((0, 0.208, 1.27), 0.17, "chest")
    loft([((0, -0.005, 1.45), 0.215, 0.18), ((0, -0.005, 1.51), 0.175, 0.15), ((0, 0, 1.55), 0.1, 0.105), ((0, 0, 1.575), 0.066, 0.07)], lace, "chest", 14, caps=False)
    # Long curls, a pointed beard and a broad hat turned up at one side.
    loft([((0, 0.05, 1.82), 0.16, 0.14), ((0, 0.07, 1.68), 0.17, 0.12), ((0, 0.085, 1.54), 0.165, 0.09), ((0, 0.09, 1.47), 0.09, 0.05)], M.hair("#4a2c18"), "head", 12)
    D.moustache("#4a2c18", 0.085, -0.02)
    loft([((0, -0.14, 1.645), 0.026, 0.022), ((0, -0.15, 1.6), 0.018, 0.016), ((0, -0.155, 1.56), 0.003, 0.003)], M.hair("#4a2c18"), "head", 6)
    felt = M.surface("grey felt", "#5a4a40", 0.95, scale=8, vary=0.2, bump=0.3, wear=0.4)
    loft([((0, 0.004, 1.82), 0.156, 0.172), ((0, 0.004, 1.95), 0.13, 0.142), ((0, 0.004, 1.985), 0.09, 0.1)], felt, "head", 14)
    ring = D.spin(18)
    verts = [(x * 0.15, 0.004 + y * 0.165, 1.845) for x, y in ring] + [(x * 0.32, 0.004 + y * 0.33, 1.835 + 0.16 * max(0, x) ** 2) for x, y in ring]
    E.lined(custom(verts, [(i, (i + 1) % 18, (i + 1) % 18 + 18, i + 18) for i in range(18)], felt, "head", True), 0.018)
    lathe([(0.155, 0), (0.168, 0), (0.16, 0.045), (0.148, 0.045)], M.trim_cloth(), "head", 16, (0, 0.008, 1.855))
    for d, mat in ((0.0, lace), (0.06, M.main_cloth())):
        E.plume([(0.15, -0.06 + d, 1.9), (0.2, 0.05 + d, 2.05), (0.17, 0.22 + d, 2.12), (0.09, 0.38 + d, 2.05), (0.04, 0.46 + d, 1.9)], mat, thick=0.055)
    # A rapier with a cup of steel round its grip.
    tube([(0.24, -0.02, 1.06), (0.34, 0.5, 0.62)], [0.02, 0.012], black, "hips", 6)
    lathe([(0.02, 0), (0.06, 0.02), (0.075, 0.05), (0.06, 0.03), (0.0, 0.01)], M.steel(), "hips", 10, (0.235, -0.05, 1.085), (-0.2, -0.75, 0.62))
    tube([(0.235, -0.05, 1.09), (0.215, -0.16, 1.18)], 0.018, M.gold(), "hips", 6)
    F.musket()
    F.burst(R + V((0, -0.035, 0.98)), "flash")
    F.musketeer_moves(name)


def tricorn(felt, edge):
    """A hat with its brim turned up on three sides, one corner to the front."""
    loft([((0, 0.004, 1.81), 0.154, 0.17), ((0, 0.004, 1.91), 0.14, 0.155), ((0, 0.004, 1.95), 0.1, 0.11), ((0, 0.004, 1.955), 0.02, 0.02)], felt, "head", 14)
    n = 24
    inner, outer = [], []
    for i, (x, y) in enumerate(D.spin(n)):
        # 1 at the three corners, 0 in the middle of each side.
        corner = (1 + math.cos(3 * math.tau * i / n)) / 2
        r = 0.185 + 0.125 * corner**1.5
        inner.append((x * 0.15, 0.004 + y * 0.166, 1.835))
        outer.append((x * r, 0.004 + y * (r + 0.012), 1.97 - 0.1 * corner))
    E.lined(custom(inner + outer, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], felt, "head", True), 0.016)
    tube([*outer, outer[0]], 0.011, edge, "head", 4)


def minuteman(name):
    buff, linen = M.linen("#d9c08a"), M.linen("#f1ecdf")
    P.body(0, legs=linen, boots=M.leather("#33241a"), sleeves=M.main_cloth(), hair="#7a5230")
    # Knee breeches, stockings and buckled shoes. A farmer's own coat hangs open over a waistcoat.
    for s, _ in D.SIDES:
        a, b, c = V(P.RIG[f"thigh.{s}"][1]), V(P.RIG[f"shin.{s}"][1]), V(P.RIG[f"shin.{s}"][2])
        tube([a.lerp(b, 0.05), a.lerp(b, 0.5), b, b.lerp(c, 0.12)], [0.115, 0.108, 0.088, 0.08], buff, [f"thigh.{s}", f"shin.{s}"], 9)
        tube([b.lerp(c, 0.2), b.lerp(c, 0.55), b.lerp(c, 0.86)], [0.076, 0.076, 0.06], linen, f"shin.{s}", 9)
        box((0.05, 0.02, 0.035), (c.x, -0.095, 0.092), M.steel(), f"shin.{s}", 0.004, (30, 0, 0))
        e, w = V(P.RIG[f"fore.{s}"][1]), V(P.RIG[f"fore.{s}"][2])
        tube([e.lerp(w, 0.55), e.lerp(w, 0.84)], [0.075, 0.078], M.trim_cloth(), f"fore.{s}", 9)
        tube([e.lerp(w, 0.82), e.lerp(w, 0.93)], [0.05, 0.054], linen, f"fore.{s}", 8)
    E.tunic(buff, 0.92, 1.0, None, 1.0)
    coat_ = M.main_cloth()
    n, rows = 15, 7
    verts = []
    for j in range(rows):
        z = 1.5 - 0.84 * j / (rows - 1)
        w, d = D.waist(z)
        flare = 1.16 + 0.6 * max(0, 1.15 - z)
        gap = 22 + 5 * j
        for i in range(n):
            a = math.radians(gap + (360 - 2 * gap) * i / (n - 1))
            verts.append((math.sin(a) * w * flare, -math.cos(a) * d * flare, z))
    faces = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(rows - 1) for i in range(n - 1)]
    E.lined(custom(verts, faces, coat_, ["chest", "hips", "thigh.R", "thigh.L"], True), 0.024)
    for i in (0, n - 1):
        tube([V(verts[j * n + i]) for j in range(4)], [0.022, 0.034, 0.03, 0.02], M.trim_cloth(), "chest", 5)
    for i in range(5):
        ball(0.014, (0, -0.162 + 0.012 * abs(i - 1.5), 1.4 - 0.075 * i), M.bronze(), "chest", 1)
    loft([((0, 0, 1.47), 0.12, 0.1), ((0, 0, 1.575), 0.082, 0.086)], linen, "chest", 12, caps=False)
    ball((0.05, 0.03, 0.06), (0, -0.115, 1.47), linen, "chest", 1)
    # Hair tied behind with a ribbon, and a hat with three corners.
    tube([(0, 0.13, 1.72), (0, 0.18, 1.62), (0, 0.17, 1.48)], [0.035, 0.032, 0.01], M.hair("#7a5230"), "head", 6)
    box((0.1, 0.03, 0.04), (0, 0.17, 1.65), E.dark(), "head", 0.005)
    tricorn(M.surface("black felt", "#33291f", 0.95, scale=8, vary=0.2, bump=0.3, wear=0.4), M.trim_cloth())
    # Powder horn and a canvas bag, on crossed straps.
    leather = M.leather("#6d4528")
    for k in (-1, 1):
        D.strap([(k * 0.12, 0.13, 1.4), (k * 0.14, 0.0, 1.5), (k * 0.09, -0.14, 1.41), (-k * 0.05, -0.16, 1.25), (-k * 0.18, -0.03, 1.1)], 0.017, leather if k > 0 else M.linen("#cdbb95"))
    tube([(-0.24, 0.1, 1.05), (-0.28, 0.0, 0.94), (-0.27, -0.12, 0.93), (-0.25, -0.2, 1.0)], [0.05, 0.045, 0.03, 0.01], M.surface("pale horn", "#e2cfa4", 0.4, scale=6, vary=0.25), "hips", 8)
    box((0.09, 0.24, 0.23), (0.27, 0.05, 0.94), M.linen("#cdbb95"), "hips", 0.03)
    F.musket()
    F.burst(R + V((0, -0.035, 0.98)), "flash")
    F.musketeer_moves(name)


# ---- Industrial ----


def fatherland_volunteer(name):
    black, white = M.leather("#26201d"), M.linen("#f1ecdf")
    P.body(3, legs=white, boots=black, sleeves=M.main_cloth(), hair=BLACK)
    coat(M.main_cloth(), 0.86, 1.25, black, 1.03, M.trim_cloth())
    D.moustache(BLACK, 0.07)
    # A cap with a cover that shades the neck, and a cockade.
    S.kepi()
    plate([(-0.13, 0), (0.13, 0), (0.16, -0.27), (-0.16, -0.27)], 0.02, white, "head", (0, 0.15, 1.83), up=(0, -0.14, 1), bevel=0)
    for s, k in D.SIDES:
        tube([(k * 0.15, 0.03, 1.525), (k * 0.135, -0.135, 1.44), (k * 0.09, -0.172, 1.35), (0, -0.172, 1.23), (-k * 0.1, -0.13, 1.12)], 0.025, white, "chest", 5)
        box((0.13, 0.1, 0.03), (k * 0.215, 0, 1.522), M.trim_cloth(), "chest", 0.01, (0, k * 18, 0))
        a, b, c = V(P.RIG[f"fore.{s}"][1]), V(P.RIG[f"fore.{s}"][2]), V(P.RIG[f"shin.{s}"][2])
        tube([a.lerp(b, 0.62), a.lerp(b, 0.86)], [0.06, 0.056], M.trim_cloth(), f"fore.{s}", 8)
        loft([((c.x, 0.012, 0.36), 0.078, 0.084), ((c.x, 0.012, 0.16), 0.07, 0.078), ((c.x, 0.0, 0.08), 0.075, 0.1)], white, f"shin.{s}", 10)
    # The brass badge that volunteers wore on the arm: a crown over a shield.
    c = V(P.RIG["upper.L"][1]).lerp(V(P.RIG["upper.L"][2]), 0.5) + V((0.07, 0, 0.03))
    plate([(-0.045, 0.05), (0.045, 0.05), (0.045, -0.02), (0, -0.07), (-0.045, -0.02)], 0.024, M.gold(), "upper.L", c, (0, 1, 0), (-0.5, 0, 1), 0)
    plate([(-0.035, 0.06), (0.035, 0.06), (0.05, 0.11), (0.02, 0.085), (0, 0.12), (-0.02, 0.085), (-0.05, 0.11)], 0.024, M.gold(), "upper.L", c, (0, 1, 0), (-0.5, 0, 1), 0)
    # A blanket rolled over the shoulder, a gourd, a haversack and a cartridge box.
    D.rolled_blanket(M.surface("poncho", "#7c8a6a", 0.95, pattern="weave", scale=6, vary=0.25, bump=0.5))
    S.pouch((0.14, 0.08, 0.12), (-0.12, -0.16, 1.03), black)
    box((0.09, 0.22, 0.2), (0.25, 0.06, 0.95), M.linen("#cdbb95"), "hips", 0.03)
    for z, r in ((0.9, 0.065), (0.99, 0.042)):
        ball((r, r, r), (-0.25, 0.08, z), M.leather("#a5703a"), "hips", 1)
    S.long_rifle()
    flash_shape(0.8)
    S.rifleman_moves(name)


ALL = {
    f"units/{f.__name__.replace('_', '-')}": lambda f=f: f(f.__name__.replace("_", "-"))
    for f in (
        chasqui, immortal, hoplite, legionary, atlatl_thrower, jaguar_warrior, shotel_warrior, longbowman, fire_lancer, janissary, guard_musketeer,
        minuteman, fatherland_volunteer,
    )
}
