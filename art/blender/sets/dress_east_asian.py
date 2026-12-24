"""Soldiers in the dress of East Asia, for China, Korea and Japan.

Worked from museum pieces and old pictures, listed here once:
- Warrior, with a dagger-axe: https://en.wikipedia.org/wiki/Dagger-axe
- Spearman and archer, after the Terracotta Army: https://en.wikipedia.org/wiki/Terracotta_Army
- Swordsman of the Han dynasty, pikeman and crossbowman of the Song dynasty, and horse armour:
  https://en.wikipedia.org/wiki/Chinese_armour
- Musketeer, a Japanese foot soldier: https://en.wikipedia.org/wiki/Ashigaru and
  https://en.wikipedia.org/wiki/Tanegashima_(gun)
- Rifleman of the Qing dynasty: https://en.wikipedia.org/wiki/Yong_Ying
- Infantry of the 1930s: https://en.wikipedia.org/wiki/National_Revolutionary_Army
- Mechanized infantry: https://en.wikipedia.org/wiki/QBZ-95
"""
import dress_common as D
import early_common as E
import horse as H
import materials as M
import people as P
import units_ancient as A
import units_early_foot as F
import units_early_mounted as Q
import units_later as S
import units_later_mounted as LQ
from dress_common import show  # noqa: F401 (used by build.py)
from early_common import R, UP
from kit import V, ball, box, lathe, loft, plate, tube
from later_common import coat, flash_shape

BLACK = "#120d0a"
SKIN = 2


def lacquer(colour="#3b1712"):
    return M.surface(f"lacquer {colour}", colour, 0.3, 0.1, scale=5, vary=0.15, bump=0.08, wear=0.6)


def robe(length=0.62, flare=1.3, g=1.0, edge=None, belt=True):
    E.tunic(M.main_cloth(), length, flare, None, g)
    D.crossed_collar(edge or M.trim_cloth(), g)
    if belt:
        D.band(M.leather("#33211a"), 1.04, 1.1, 1.1)


def helmet(mat, plume=True, neck=None):
    """A bowl of iron plates with a tuft on a spike, and a neck guard."""
    D.pointed_helmet(mat, 0.2, M.bronze(), 0.04)
    for x, y in D.spin(8):
        tube([(x * 0.158, y * 0.165, 1.82), (x * 0.13, y * 0.135, 1.91), (x * 0.05, y * 0.05, 1.985)], 0.011, M.bronze(), "head", 4)
    if neck:
        D.curtain(neck, 1.55, 58, 0.215)
    if plume:
        tube([(0, 0, 2.02), (0, 0.0, 2.1)], 0.01, M.bronze(), "head", 5)
        E.plume([(0, 0, 2.06), (0, 0.02, 2.14), (0, 0.08, 2.13), (0, 0.14, 2.04)], M.trim_cloth(), thick=0.05)


def scout(name):
    P.body(SKIN, legs=M.linen("#6e6a58"), boots=M.linen("#3c382f"), sleeves=M.main_cloth(), hair=BLACK)
    robe(0.72, 1.2)
    D.leggings(M.linen("#cfc4a4"))
    D.cone_hat(E.straw(), 0.31, 0.19, band_=M.trim_cloth())
    # A straw rain cape, a rolled mat and a gourd for water.
    E.lined(loft([((0, 0.02, 1.2), 0.33, 0.26), ((0, 0.015, 1.37), 0.28, 0.21), ((0, 0.0, 1.48), 0.2, 0.15), ((0, 0, 1.55), 0.09, 0.09)], E.straw(), "chest", 16, caps=False))
    tube([(-0.25, 0.27, 1.22), (0.25, 0.27, 1.22)], 0.07, M.main_cloth(), "chest", 9)
    ball((0.06, 0.055, 0.065), (0.22, -0.02, 0.93), M.leather("#b5803c"), "hips", 1)
    ball((0.04, 0.038, 0.04), (0.22, -0.02, 1.01), M.leather("#b5803c"), "hips", 1)
    E.spear(-0.85, 0.95, 0.24)
    D.tassel(0.9)
    F.scout_moves(name)


def worker(name):
    P.body(SKIN, legs=M.linen("#4d5566"), boots=M.linen("#b9a67c"), sleeves=M.linen("#d8cfb8"), hair=BLACK)
    robe(0.78, 1.15, 1.03, M.linen("#d8cfb8"))
    D.cone_hat(E.straw(), 0.33, 0.2)
    D.baggy(M.linen("#4d5566"), 0.12, 0.5)
    # A hoe, and a deep basket on the back.
    tube([R - UP * 0.2, R + UP * 0.66], [0.024, 0.021], M.wood("#8a6238"), "tool.R", 7)
    iron = M.iron("#7d8288")
    top = R + UP * 0.62
    box((0.05, 0.12, 0.06), top + V((0, -0.03, 0)), iron, "tool.R", 0.01)
    plate([(-0.05, 0), (0.05, 0), (0.095, 0.26), (-0.095, 0.26)], 0.022, iron, "tool.R", top + V((0, -0.05, 0)), up=(0, -1, -0.32), bevel=0.005)
    basket = M.surface("basket", "#a87f45", 0.9, pattern="weave", scale=5, bump=0.9)
    for k in (-1, 1):
        D.strap([(k * 0.12, 0.13, 1.4), (k * 0.12, 0.05, 1.5), (k * 0.12, -0.13, 1.42), (k * 0.15, -0.1, 1.25), (k * 0.17, 0.02, 1.15), (k * 0.1, 0.13, 1.12)], 0.018, basket)
    lathe([(0, 0), (0.12, 0.01), (0.17, 0.32), (0.18, 0.32), (0.18, 0.35), (0.14, 0.35), (0.13, 0.22), (0, 0.22)], basket, "chest", 12, (0, 0.29, 1.06))
    ball((0.13, 0.13, 0.08), (0, 0.29, 1.36), M.leaves("#7c9a45"), "chest", 2)
    F.worker_moves(name)


def warrior(name):
    P.body(SKIN, legs=M.linen("#7d6a50"), boots=M.leather("#4a3020"), sleeves=M.main_cloth(), hair=BLACK, girth=1.06)
    robe(0.62, 1.25, 1.03)
    D.topknot(BLACK)
    D.headband(M.trim_cloth())
    # A breastplate of thick hide, tied over the robe.
    leather = M.leather("#6b3f24")
    loft([((0, -0.01, 1.14), 0.195, 0.152), ((0, -0.02, 1.3), 0.223, 0.176), ((0, -0.01, 1.42), 0.222, 0.158), ((0, 0, 1.47), 0.16, 0.13)], leather, "chest", 14, power=2.6)
    for z in (1.2, 1.36):
        D.band(M.trim_cloth(), z, z + 0.03, 1.16)
    # The dagger-axe: a bronze blade set across its shaft.
    bronze = M.bronze("#c99a55")
    tube([R - UP * 0.22, R + UP * 0.62], [0.022, 0.02], M.wood(), "tool.R", 7)
    top = R + UP * 0.55
    plate([(-0.12, -0.03), (-0.12, 0.03), (0.02, 0.045), (0.2, 0.035), (0.34, -0.02), (0.18, -0.045), (0.04, -0.055), (0.03, -0.14), (0, -0.14)], 0.028, bronze, "tool.R", top, (0, -1, 0), (0, 0, 1), 0)
    tube([top - UP * 0.07, top + UP * 0.06], 0.031, M.leather("#c0a070"), "tool.R", 7)
    # A tall hide shield on a wooden frame.
    c, stripe = D.tall_shield([(-0.36, 0.24), (0, 0.23), (0.36, 0.2)], curve=0.3, rim=M.wood("#6b4423"), at=(0.02, -0.09, 0.0))
    stripe([(-0.03, -0.22, 0.22), (0.03, -0.22, 0.22)])
    for z in (-0.19, 0.19):
        ball((0.05, 0.03, 0.05), c + V((0, -0.03, z)), bronze, "tool.L", 1)
    A.warrior_moves(name)


def spearman(name):
    P.body(SKIN, legs=M.linen("#5d6a58"), boots=M.linen("#4a4234"), sleeves=M.main_cloth(), hair=BLACK)
    robe(0.6, 1.3, belt=False)
    D.moustache(BLACK, 0.06, 0.012)
    D.topknot(BLACK, at=(0.035, 0.03, 1.96))
    D.headband(M.trim_cloth(), 1.86, 0.025)
    D.laced(D.scale_armour("#5b4032", 0.1, 0.5, "#b5452f"), 1.0, 1.42, 6, 1.14)
    D.guards(D.scale_armour("#5b4032", 0.1, 0.5, "#b5452f"), 3)
    D.leggings(M.linen("#5a5242"))
    c, stripe = D.tall_shield([(-0.44, 0.2), (-0.3, 0.25), (-0.12, 0.19), (0.0, 0.17), (0.12, 0.19), (0.28, 0.23), (0.4, 0.13), (0.46, 0.04)], curve=0.5, rim=lacquer("#2a1512"))
    for z, w in ((-0.33, 0.2), (0.0, 0.14), (0.3, 0.19)):
        stripe([(z - 0.03, -w, w), (z + 0.03, -w, w)])
        ball((0.035, 0.025, 0.035), c + V((0, -0.035, z)), M.bronze(), "tool.L", 1)
    E.spear(-0.9, 1.3, 0.34, M.bronze("#c99a55"))
    D.tassel(1.24)
    F.spearman_moves(name)


def swordsman(name):
    iron = D.scale_armour("#7d828a", 0.8, 0.45, "#2a2320", 8)
    P.body(SKIN, legs=M.linen("#4b4640"), boots=M.leather("#33251c"), sleeves=M.main_cloth(), hair=BLACK, girth=1.05)
    robe(0.58, 1.3, 1.02, belt=False)
    D.laced(iron, 1.04, 1.42, 5, 1.17)
    D.guards(iron, 3)
    D.strips(iron, 9, 1.05, 0.2, 0.062, g=1.08)
    D.band(M.trim_cloth(), 1.06, 1.12, 1.24)
    helmet(iron, False, iron)
    D.moustache(BLACK, 0.06, 0.015)
    E.plume([(0, 0, 1.99), (0, 0.03, 2.08), (0, 0.1, 2.05)], M.trim_cloth(), thick=0.05)
    c = D.round_shield(0.34, bosses=1, rim=lacquer("#2a1512"))
    for x, z in D.spin(6, 0.5):
        ball((0.026, 0.02, 0.026), c + V((x * 0.27, -0.03, z * 0.27)), M.bronze(), "tool.L", 1)
    D.straight(0.72, 0.034, guard=0.045)
    tube([R - UP * 0.12, R - UP * 0.2, R - UP * 0.32], [0.02, 0.03, 0.018], M.trim_cloth(), "tool.R", 6)
    F.swordsman_moves(name)


def archer(name):
    P.body(SKIN, legs=M.linen("#57604f"), boots=M.linen("#3f382c"), sleeves=M.main_cloth(), hair=BLACK)
    robe(0.6, 1.3)
    D.topknot(BLACK, at=(-0.03, 0.03, 1.95), size=0.05)
    E.bowl(M.trim_cloth(), 1.84, 0.145, 0.16, 1.945)
    D.laced(D.scale_armour("#5b4032", 0.1, 0.5, "#b5452f"), 1.12, 1.4, 4, 1.13)
    P.bracers(M.leather("#5a3018"))
    D.leggings(M.linen("#cfc4a4"))
    D.bow_and_quiver(F)
    F.archer_moves(name)


def pikeman(name):
    steel = D.scale_armour("#9aa1a9", 0.85, 0.4, "#33251f", 8)
    P.body(SKIN, legs=M.linen("#5a4c40"), boots=M.leather("#2c211a"), sleeves=M.main_cloth(), hair=BLACK, girth=1.06)
    robe(0.6, 1.3, 1.03, belt=False)
    # A long coat of laced plates, open below the waist, with large shoulder guards.
    D.laced(steel, 1.08, 1.42, 5, 1.2)
    for k in (-1, 1):
        for i in range(4):
            plate([(-0.1, 0), (0.1, 0), (0.115, -0.11), (-0.115, -0.11)], 0.022, steel, ["hips", f"thigh.{'R' if k < 0 else 'L'}"], (k * 0.155, -0.14 - 0.014 * i, 1.08 - 0.085 * i), (1, k * 0.75, 0), (0, 0.15, 1), 0)
    D.guards(steel, 4, 0.2)
    D.band(M.trim_cloth(), 1.05, 1.13, 1.26)
    D.apron(M.trim_cloth(), 0.4, 0.06, 1.06, -0.2)
    helmet(M.steel(), True, steel)
    P.bracers(M.leather("#3a2018"))
    E.spear(-1.0, 2.0, 0.32, M.steel("#c3cad1"), thick=0.022)
    D.tassel(1.93)
    F.pikeman_moves(name)


def crossbowman(name):
    P.body(SKIN, legs=M.linen("#5a5348"), boots=M.leather("#2c211a"), sleeves=M.main_cloth(), hair=BLACK)
    robe(0.58, 1.3)
    felt = M.surface("red felt", "#8d3527", 0.95, scale=8, vary=0.2, bump=0.3, wear=0.4)
    # A wide felt hat with a tassel on top.
    E.brim(felt, 1.83, 0.12, 0.28, 0.035, 0.018)
    E.bowl(felt, 1.81, 0.152, 0.168, 1.95)
    E.plume([(0, 0, 1.94), (0, 0.03, 2.0), (0, 0.1, 1.98), (0, 0.16, 1.9)], M.trim_cloth(), thick=0.045)
    D.laced(D.scale_armour("#4a3327", 0.1, 0.45, "#d6b36a"), 1.1, 1.4, 4, 1.15)
    D.band(M.trim_cloth(), 1.04, 1.11, 1.2)
    P.bracers(M.leather("#3a2018"))
    D.leggings(M.linen("#4a4234"))
    box((0.1, 0.09, 0.22), (-0.2, -0.05, 0.96), lacquer(), "hips", 0.015, (0, 0, 20))
    for x in (-0.03, 0.0, 0.03):
        box((0.018, 0.03, 0.09), (-0.2 + x, -0.05 - x * 0.4, 1.1), M.trim_cloth(), "hips", 0)
    F.crossbow()
    F.crossbowman_moves(name)


def musketeer(name):
    P.body(SKIN, legs=M.linen("#3b3f4d"), boots=M.linen("#c5b183"), sleeves=M.linen("#3b3f4d"), hair=BLACK)
    E.tunic(M.linen("#3b3f4d"), 0.72, 1.15)
    D.baggy(M.linen("#3b3f4d"), 0.13, 0.35)
    D.leggings(M.linen("#2f2a26"))
    # A lacquered breastplate in hoops, painted with the lord's badge, and laced flaps below it.
    plates = M.main_paint()
    for i in range(5):
        z = 1.09 + i * 0.066
        D.band(plates, z, z + 0.076, 1.19, 0.025, "chest")
    loft([((0, 0, 1.41), 0.225, 0.165), ((0, 0, 1.47), 0.19, 0.145), ((0, 0, 1.5), 0.13, 0.12)], plates, "chest", 16, power=2.4)
    lathe([(0, 0.02), (0.062, 0.016), (0.066, 0.0), (0, 0)], M.trim_paint(), "chest", 16, (0, -0.176, 1.32), (0, -1, 0))
    for i in range(3):
        D.strips(plates if i < 2 else lacquer(), 7, 1.03 - i * 0.075, 0.07, 0.078 + 0.006 * i, 0.3, 1.02 + 0.09 * i)
    D.armlets(lacquer(), 0.3, 0.85, "fore", 0.062)
    # The iron war hat, with a cloth behind the neck.
    D.cone_hat(lacquer("#2b2523"), 0.29, 0.17)
    lathe([(0, 0.02), (0.045, 0.014), (0.05, 0)], M.trim_paint(), "head", 12, (0, -0.15, 1.9), (0, -0.55, 0.84))
    plate([(-0.13, 0), (0.13, 0), (0.16, -0.26), (-0.16, -0.26)], 0.018, M.main_cloth(), "head", (0, 0.17, 1.8), up=(0, -0.15, 1), bevel=0)
    # Powder boxes, and a coil of match cord on the arm.
    D.bandolier(M.leather("#3a2018"), M.wood("#7a3b26"), 1, 5, (0.045, 0.04, 0.07), 1.12)
    D.ring(M.linen("#e7dcc0"), 1.0, 0.045, 0.012, (70, 0, 0), bones="hips")
    F.musket()
    F.burst(R + V((0, -0.035, 0.98)), "flash")
    F.musketeer_moves(name)


def rifleman(name):
    P.body(SKIN, legs=M.linen("#c9c2b0"), boots=M.linen("#2a2624"), sleeves=M.main_cloth(), hair=BLACK)
    D.baggy(M.linen("#4a5568"), 0.13, 0.45)
    D.leggings(M.linen("#ded6c2"), 0.92, 0.45, 0.08)
    # A loose jacket with wide edging and the round badge of a "brave".
    coat(M.main_cloth(), 0.72, 1.35, None, 1.05)
    D.wide_sleeves(M.main_cloth(), 0.78, 0.09)
    edge = M.trim_cloth()
    tube([(0, -0.1, 1.53), (-0.09, -0.155, 1.42), (-0.12, -0.15, 1.2), (-0.12, -0.175, 0.98)], 0.022, edge, ["chest", "hips"], 6)
    for y, bone in ((-0.178, "chest"), (0.172, "chest")):
        way = (0, -1 if y < 0 else 1, 0)
        lathe([(0, 0.018), (0.098, 0.014), (0.102, 0), (0, 0)], M.linen("#efe8d6"), bone, 18, (0.0, y, 1.31), way)
        lathe([(0.098, 0.02), (0.122, 0.016), (0.122, 0), (0.098, 0)], edge, bone, 18, (0.0, y, 1.31), way)
        # A few strokes stand in for the writing on it.
        for x, z, w, h in ((0, 0.045, 0.045, 0.009), (0, 0.012, 0.036, 0.009), (-0.03, -0.02, 0.009, 0.035), (0.03, -0.02, 0.009, 0.035), (0, -0.025, 0.036, 0.009)):
            box((w * 2, 0.012, h * 2), (x, y + way[1] * 0.02, 1.31 + z), M.hair(BLACK), bone, 0)
    D.band(M.leather("#33211a"), 1.03, 1.1, 1.17)
    for x in (-0.12, -0.04, 0.04, 0.12):
        S.pouch((0.07, 0.05, 0.1), (x, -0.172, 1.06), M.leather("#4b2f1c"))
    # A dark cloth wound round the head, and a long plait.
    D.turban(M.surface("indigo", "#2f3950", 0.92, pattern="weave", scale=7, vary=0.2), size=0.85, high=0.75, tail=False)
    tube([(0, 0.14, 1.8), (0, 0.19, 1.6), (0, 0.2, 1.35), (0.01, 0.2, 1.05)], [0.04, 0.032, 0.026, 0.01], M.hair(BLACK), ["head", "chest"], 6)
    S.long_rifle()
    flash_shape(0.8)
    S.rifleman_moves(name)


def infantry(name):
    cloth = M.linen("#8b8a72")
    P.body(SKIN, legs=M.linen("#7a7a68"), boots=M.linen("#33302b"), sleeves=S.wool(), hair=BLACK, girth=1.02)
    coat(S.wool(), 0.84, 1.3, M.leather("#4a3020"), 1.05, S.wool())
    D.leggings(cloth)
    # A soft field cap with two buttons and a badge.
    loft([((0, 0.006, 1.79), 0.152, 0.17), ((0, 0.006, 1.86), 0.154, 0.172), ((0, 0.01, 1.935), 0.128, 0.14), ((0, 0.01, 1.965), 0.06, 0.07)], S.wool(), "head", 14)
    lathe([(0.153, 0), (0.163, 0), (0.163, 0.05), (0.152, 0.055)], S.wool(), "head", 14, (0, 0.006, 1.8))
    plate([(-0.11, 0), (-0.08, 0.06), (0, 0.085), (0.08, 0.06), (0.11, 0)], 0.016, S.wool(), "head", (0, -0.135, 1.81), (1, 0, 0), (0, -1, -0.45))
    ball((0.024, 0.012, 0.024), (0, -0.168, 1.9), M.trim_paint(), "head", 1)
    # Cotton cartridge belts, a blanket roll and a broad sword on the back.
    D.bandolier(cloth, cloth, 1, 7, (0.055, 0.045, 0.075), 1.06)
    D.bandolier(cloth, cloth, -1, 7, (0.055, 0.045, 0.075), 1.09)
    tube([(-0.2, 0.2, 1.16), (0.2, 0.2, 1.16)], 0.08, M.linen("#9d9a8c"), "chest", 9)
    a = V((-0.17, 0.19, 1.62))
    tube([a, a + V((0.05, 0, -0.17))], 0.022, M.trim_cloth(), "chest", 6)
    plate([(-0.045, 0), (0.035, 0), (0.06, -0.42), (0.0, -0.52), (-0.05, -0.46)], 0.025, M.steel(), "chest", a + V((0.055, 0.01, -0.18)), (1, 0, 0.32), (-0.32, 0, 1), 0.006)
    x = V(P.RIG["upper.L"][1]).lerp(V(P.RIG["upper.L"][2]), 0.55)
    box((0.03, 0.09, 0.1), x + V((0.07, 0, 0.02)), M.trim_cloth(), "upper.L", 0.008, (0, -30, 0))
    S.service_rifle()
    flash_shape(0.8)
    S.infantry_moves(name)


def mechanized_infantry(name):
    vest, black = M.linen("#6d7355"), S.dark("#25272a")
    P.body(SKIN, legs=S.camouflage(), boots=M.leather("#4a3a2a"), sleeves=S.camouflage(), girth=1.06, beard="hood", hair=BLACK)
    coat(S.camouflage(), 0.88, 1.2, vest, 1.04, vest)
    # A rounded helmet that comes down over the ears, in a cloth cover.
    lathe([(0.178, -0.05), (0.184, -0.03), (0.176, 0.03), (0.162, 0.1), (0.125, 0.155), (0.06, 0.183), (0, 0.188)], S.camouflage(), "head", 16, (0, 0.01, 1.8), (0, -0.05, 1))
    box((0.24, 0.05, 0.02), (0, -0.175, 1.79), S.camouflage(), "head", 0.008, (12, 0, 0))
    tube([(-0.15, -0.02, 1.77), (-0.1, -0.09, 1.64), (0, -0.12, 1.585), (0.1, -0.09, 1.64), (0.15, -0.02, 1.77)], 0.011, black, "head", 4)
    D.body_armour(vest, black)
    P.shoulders(S.camouflage(), 1.0)
    D.short_rifle()
    flash_shape(0.75)
    S.modern_infantry_moves(name)


def horseman(name):
    def mount():
        D.lead_horse(H, Q.blanket, "#5a3a26", "#1b120d")

    def rider():
        P.body(SKIN, legs=M.linen("#6b604c"), boots=M.leather("#33251c"), sleeves=M.main_cloth(), hair=BLACK)
        robe(0.72, 1.3, belt=False)
        D.laced(D.scale_armour("#5b4032", 0.1, 0.5, "#b5452f"), 1.09, 1.42, 5, 1.14)
        D.band(M.trim_cloth(), 1.05, 1.11, 1.2)
        # A stiff cap tied under the chin, with two feathers as on Goguryeo's tomb paintings.
        E.bowl(lacquer("#2b2523"), 1.81, 0.15, 0.166, 1.96)
        for k in (-1, 1):
            D.feather((k * 0.1, 0.02, 1.88), (k * 0.35, 0.3, 1), 0.3, 0.032, M.trim_cloth())
        D.moustache(BLACK, 0.06, 0.015)
        E.quiver()
        E.spear(-0.85, 1.35, 0.3, thick=0.022)
        D.tassel(1.28)

    Q.horseman_moves(name, mount, rider)


def knight(name):
    steel = D.scale_armour("#8e959d", 0.85, 0.42, "#3a2620", 6)

    def mount():
        D.armoured_horse(H, Q.blanket, steel, "#3a2a20", "#120d0a")

    def rider():
        P.body(SKIN, legs=steel, boots=M.leather("#2c211a"), sleeves=M.main_cloth(), girth=1.06, hair=BLACK)
        robe(0.72, 1.3, 1.02, belt=False)
        D.laced(steel, 1.06, 1.42, 5, 1.2)
        D.guards(steel, 4, 0.2)
        D.band(M.trim_cloth(), 1.05, 1.12, 1.26)
        helmet(M.steel(), True, steel)
        D.moustache(BLACK, 0.065, 0.02)
        P.bracers(steel)
        c = D.round_shield(0.3, bosses=1)
        ball((0.05, 0.05, 0.05), c + V((0, -0.08, 0)), M.bronze(), "tool.L", 1)
        D.lance(1.75)

    Q.knight_moves(name, mount, rider)


def cavalry(name):
    def mount():
        D.lead_horse(H, Q.blanket, "#cdbfa8", "#5c4c3c", back=0.6)

    def rider():
        P.body(SKIN, legs=M.linen("#4a5568"), boots=M.leather("#201a17"), sleeves=M.main_cloth(), hair=BLACK)
        coat(M.main_cloth(), 0.8, 1.35, M.leather("#33211a"), 1.05)
        # A short jacket over the long coat, and the summer hat with its red fringe.
        loft([((0, 0, 1.16), 0.235, 0.185), ((0, -0.005, 1.33), 0.24, 0.185), ((0, 0, 1.45), 0.235, 0.16), ((0, 0, 1.53), 0.11, 0.105)], M.trim_cloth(), "chest", 16, power=2.4)
        tube([(0, -0.1, 1.53), (-0.07, -0.18, 1.4), (-0.08, -0.188, 1.17)], 0.016, M.gold(), "chest", 5)
        D.cone_hat(E.straw(), 0.27, 0.19)
        fringe = M.surface("red silk", "#a32a20", 0.8, pattern="thatch", scale=9, vary=0.25, bump=0.6)
        lathe([(0.0, 0.2), (0.03, 0.195), (0.2, 0.075), (0.215, 0.05), (0.17, 0.05)], fringe, "head", 14, (0, 0.004, 1.82))
        ball(0.026, (0, 0.004, 2.03), M.gold(), "head", 1)
        D.moustache(BLACK, 0.065, 0.03)
        tube([(0, 0.14, 1.8), (0, 0.2, 1.6), (0, 0.21, 1.3), (0.01, 0.21, 1.0)], [0.04, 0.032, 0.026, 0.01], M.hair(BLACK), ["head", "chest"], 6)
        tube([(0.2, 0.19, 1.0), (0.08, 0.215, 1.2)], [0.05, 0.035], M.wood("#6e4224"), "chest", 7)
        tube([(0.09, 0.215, 1.18), (-0.24, 0.2, 1.72)], [0.03, 0.02], S.gunmetal(), "chest", 7)
        D.sabre(0.78, 0.14, 0.032)

    LQ.cavalry_moves(name, mount, rider)


ALL = D.region("east-asian", (scout, worker, warrior, spearman, swordsman, archer, pikeman, crossbowman, musketeer, rifleman, infantry, mechanized_infantry, horseman, knight, cavalry))
