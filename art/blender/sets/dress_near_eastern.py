"""Soldiers in the dress of the Near East, for Egypt, Persia and the Ottomans.

Worked from museum pieces and old pictures, listed here once:
- Warrior, of Egypt's New Kingdom: https://en.wikipedia.org/wiki/Military_of_ancient_Egypt and
  https://en.wikipedia.org/wiki/Khopesh
- Spearman and archer of Achaemenid Persia: https://en.wikipedia.org/wiki/Immortals_(Achaemenid_Empire)
- Swordsman and knight, after Sasanian riders: https://en.wikipedia.org/wiki/Cataphract
- Pikeman and crossbowman: https://en.wikipedia.org/wiki/Turban_helmet and https://en.wikipedia.org/wiki/Mamluk
- Musketeer: https://en.wikipedia.org/wiki/Janissary
- Rifleman and cavalry: https://en.wikipedia.org/wiki/Fez_(hat) and https://en.wikipedia.org/wiki/Zouave
- Infantry, with the Ottoman sun helmet: https://militarysunhelmets.com/?p=321
- Mechanized infantry: https://en.wikipedia.org/wiki/Keffiyeh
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
from kit import V, ball, blob, box, lathe, loft, plate, tube
from later_common import coat, flash_shape

BLACK = "#2b1d15"


def mail_and_plate():
    return D.scale_armour("#9ba2aa", 0.9, 0.38, "#4a4e55", 5)


def turban_helmet(steel):
    """A tall fluted helmet, made to be worn over a turban, with mail round the neck."""
    D.ring(M.trim_cloth(), 1.815, 0.15, 0.036)
    D.pointed_helmet(steel, 0.27, M.bronze(), 0.07, 1.835, 0.158)
    for x, y in D.spin(10):
        tube([(x * 0.158, y * 0.165, 1.87), (x * 0.14, y * 0.145, 1.97), (x * 0.075, y * 0.08, 2.06)], 0.012, steel, "head", 4)
    D.nasal(steel)
    D.curtain(E.mail(), 1.5, 50, 0.21, 1.8)


def persian_cap(cloth):
    """A soft hood whose top falls forwards, and whose flaps wrap the chin."""
    loft([((0, 0.03, 1.6), 0.135, 0.13), ((0, 0.025, 1.72), 0.15, 0.152), ((0, 0.01, 1.83), 0.152, 0.166), ((0, -0.005, 1.92), 0.122, 0.14), ((0, -0.05, 1.98), 0.075, 0.09), ((0, -0.11, 1.98), 0.03, 0.035)], cloth, "head", 14)
    for k in (-1, 1):
        plate([(-0.05, 1.8), (0.07, 1.8), (0.1, 1.64), (0.04, 1.52), (-0.04, 1.55)], 0.022, cloth, "head", (k * 0.135, -0.03, 0), (0, -1, 0), (0, 0, 1), 0.005)
    D.headband(M.trim_cloth(), 1.8, 0.035)


def scout(name):
    P.body(1, legs=M.linen("#d9cba8"), boots=M.leather("#6a4527"), sleeves=M.linen("#e8dcc0"), hair=BLACK)
    D.beard(BLACK)
    E.tunic(M.linen("#e8dcc0"), 0.5, 1.2, None)
    # A striped cloak open at the front, a headcloth held by a cord, and a sash.
    D.cloak(M.main_cloth(), 0.42)
    for k in (-1, 1):
        plate([(-0.075, 0), (0.075, 0), (0.1, -0.75), (-0.09, -0.75)], 0.022, M.main_cloth(), ["chest", "hips"], (k * 0.17, -0.125, 1.49), (1, k * 0.7, 0), (0, 0.13, 1), 0)
    D.band(M.trim_cloth(), 1.03, 1.11, 1.12)
    E.bowl(M.trim_cloth(), 1.8, 0.152, 0.168, 1.95)
    D.curtain(M.trim_cloth(), 1.42, 62, 0.235, 1.86)
    for z in (1.85, 1.872):
        D.ring(M.leather("#2a1b12"), z, 0.156, 0.013)
    box((0.09, 0.2, 0.19), (0.23, 0.03, 0.98), M.leather("#8a5a30"), "hips", 0.03)
    tube([(0.2, -0.05, 1.06), (0.02, -0.17, 1.3), (-0.17, -0.06, 1.47)], 0.016, M.leather("#6d4528"), ["chest"], 5)
    E.spear(-0.85, 0.95, 0.24)
    F.scout_moves(name)


def worker(name):
    P.body(1, legs=M.skin(1), boots=M.skin(1), bare_arms=True, hair=BLACK)
    D.torso(1)
    D.kilt(M.main_cloth(), 0.62, 1.15)
    D.sandals(M.leather("#6a4527"))
    D.band(M.trim_cloth(), 1.05, 1.12, 1.14)
    D.apron(M.linen("#e8dcc0"), 0.36, 0.08, 1.08)
    E.bowl(M.trim_cloth(), 1.8, 0.15, 0.166, 1.945)
    D.headband(M.trim_cloth(), 1.79, 0.035)
    # A hoe with a wooden blade tied on by a rope, and a basket.
    wood = M.wood("#8a6238")
    tube([R - UP * 0.2, R + UP * 0.6], [0.025, 0.024], wood, "tool.R", 7)
    top = R + UP * 0.6
    plate([(-0.045, 0), (0.045, 0), (0.085, 0.36), (-0.085, 0.36)], 0.028, wood, "tool.R", top, up=(0, -1, -0.5), bevel=0.006)
    tube([top + V((0, -0.16, -0.08)), R + UP * 0.36], 0.012, M.linen("#d2c092"), "tool.R", 5)
    basket = M.surface("basket", "#b48b4a", 0.9, pattern="weave", scale=5, bump=0.9)
    D.strap([(0.12, 0.13, 1.4), (0.15, 0.0, 1.5), (0.1, -0.14, 1.42), (-0.05, -0.16, 1.26), (-0.17, -0.03, 1.13), (-0.1, 0.13, 1.14)], 0.018, basket)
    lathe([(0, 0), (0.15, 0.02), (0.18, 0.22), (0.19, 0.22), (0.19, 0.25), (0.15, 0.25), (0.13, 0.16), (0, 0.16)], basket, "chest", 12, (0, 0.27, 1.12))
    blob((0.14, 0.14, 0.09), (0, 0.27, 1.36), M.surface("clay", "#9a6a46", 0.9, scale=4), "chest", 2, 0.35, 2.2, 3)
    F.worker_moves(name)


def warrior(name):
    P.body(1, legs=M.skin(1), boots=M.skin(1), bare_arms=True, girth=1.08, hair=BLACK)
    D.torso(1, 1.04)
    D.sandals(M.leather("#6a4527"))
    # A white kilt with a stiff front, and a broad collar.
    D.kilt(M.linen("#efe7d2"), 0.62, 1.12)
    plate([(-0.09, 0), (0.09, 0), (0.12, -0.36), (0, -0.42), (-0.12, -0.36)], 0.03, M.main_cloth(), "hips", (0, -0.17, 1.08), up=(0, 0.2, 1), bevel=0.006)
    D.band(M.main_cloth(), 1.04, 1.12, 1.15)
    E.collar(M.main_cloth(), 0.215, 1.42, 1.55)
    loft([((0, 0, 1.405), 0.226, 0.187), ((0, 0, 1.435), 0.215, 0.178)], M.gold(), "chest", 14, caps=False)
    # A striped headcloth that falls to the shoulders.
    E.bowl(M.main_cloth(), 1.79, 0.152, 0.168, 1.95)
    D.curtain(M.main_cloth(), 1.52, 66, 0.205, 1.83)
    D.headband(M.trim_cloth(), 1.79, 0.035, False)
    D.armlets(M.gold(), 0.5, 0.6)
    P.bracers(M.leather("#6a4527"))
    # The sickle sword, whose outer edge is the sharp one.
    D.blade(
        [(0.02, 0.06), (0.02, 0.24), (0.1, 0.32), (0.15, 0.42), (0.13, 0.54), (0.05, 0.63)],
        [(-0.02, 0.06), (-0.02, 0.25), (0.045, 0.35), (0.085, 0.43), (0.07, 0.52), (0.02, 0.6)], M.bronze("#c99a55"), 0.026, guard=0,
    )
    # A cowhide shield with a round top.
    rim = M.leather("#6b4423")
    c, stripe = D.tall_shield([(-0.42, 0.25), (-0.1, 0.25), (0.15, 0.245), (0.3, 0.2), (0.39, 0.12), (0.43, 0.03)], D.hide("#efe3cc", "#5a3420"), 0.35, rim, at=(0.02, -0.09, 0.02))
    E.bent([(z, -0.075, 0.075) for z in (-0.4, 0, 0.36)], M.main_paint(), c, "tool.L", 0.35, 0.02, 0.022, 2)
    A.warrior_moves(name)


def spearman(name):
    robe = M.main_cloth()
    P.body(1, legs=M.linen("#c9a25a"), boots=M.leather("#c4893f"), sleeves=robe, hair=BLACK)
    D.beard(BLACK)
    E.tunic(robe, 0.32, 1.12, None, 1.04)
    D.wide_sleeves(robe, 0.8, 0.13)
    # Broad patterned edges and a knotted belt.
    trim = M.trim_cloth()
    loft([((0, 0, 0.33), 0.273, 0.228), ((0, 0, 0.42), 0.265, 0.22)], trim, ["thigh.R", "thigh.L", "hips"], 18, caps=False)
    plate([(-0.03, 0), (0.03, 0), (0.035, -0.68), (-0.035, -0.68)], 0.02, trim, "hips", (0, -0.165, 1.06), up=(0, 0.1, 1), bevel=0)
    D.band(M.leather("#c4893f"), 1.05, 1.11, 1.12)
    for s, k in D.SIDES:
        a, b = V(P.RIG[f"fore.{s}"][1]), V(P.RIG[f"fore.{s}"][2])
        tube([a.lerp(b, 0.66), a.lerp(b, 0.82)], [0.126, 0.135], trim, f"fore.{s}", 9)
    E.collar(M.gold(), 0.15, 1.48, 1.56)
    # A twisted headband over curled hair, as on the brick reliefs from Susa.
    ball((0.15, 0.09, 0.09), (0, 0.09, 1.66), M.hair(BLACK), "head", 2)
    D.ring(M.surface("green cord", "#5c7a4a", 0.85, pattern="weave", scale=9), 1.83, 0.148, 0.024)
    E.quiver()
    # The tall wicker shield.
    wicker = M.surface("wicker", "#c79d58", 0.9, pattern="weave", scale=5, vary=0.25, bump=0.9)
    c, stripe = D.tall_shield([(-0.46, 0.23), (0, 0.24), (0.46, 0.23)], wicker, 0.25, M.leather("#7a4a28"), at=(0.0, -0.09, 0.02))
    for z in (-0.24, 0.24):
        E.bent([(z - 0.12, -0.21, 0.21), (z + 0.12, -0.21, 0.21)], M.main_paint(), c, "tool.L", 0.25, 0.02, 0.022, 4)
        plate(E.star(0.09, 6), 0.024, M.trim_paint(), "tool.L", c + V((0, -0.036, z)), bevel=0)
    E.spear(-0.85, 1.3, 0.3, M.bronze("#c99a55"))
    ball(0.045, R - UP * 0.88, M.steel("#d9dde0"), "tool.R", 1)
    F.spearman_moves(name)


def swordsman(name):
    armour, steel = D.scale_armour("#8b919a", 0.85, 0.42, "#3c3a3a", 7), M.steel()
    P.body(0, legs=M.linen("#a78d5a"), boots=M.leather("#5a3a22"), sleeves=M.main_cloth(), hair=BLACK, girth=1.05)
    D.beard(BLACK)
    E.tunic(M.main_cloth(), 0.58, 1.35, None, 1.03)
    D.baggy(M.linen("#cdb98a"), 0.13, 0.35)
    P.cuirass(armour, girth=1.2)
    P.shoulders(armour, 1.15)
    E.collar(E.mail(), 0.16, 1.47, 1.6)
    D.band(M.trim_cloth(), 1.04, 1.11, 1.24)
    D.apron(M.trim_cloth(), 0.3, 0.05, 1.06, -0.185)
    # A helmet of four plates held by crossed bands.
    D.pointed_helmet(steel, 0.21, M.bronze(), 0.03)
    for x, y in D.spin(4):
        tube([(x * 0.158, y * 0.166, 1.82), (x * 0.137, y * 0.143, 1.9), (x * 0.05, y * 0.05, 1.995)], 0.017, M.bronze(), "head", 5)
    D.curtain(E.mail(), 1.52, 55, 0.2, 1.8)
    for k in (-1, 1):
        plate([(0, 0), (0.045, 0.0), (0.09, 0.3), (0.03, 0.28)], 0.014, M.trim_cloth(), "head", (k * 0.02, 0.17, 1.83), (k, 0.4, 0), (0, 1, -0.7), 0)
    c = D.round_shield(0.34, bosses=1, dome=1.5)
    ball((0.075, 0.05, 0.075), c + V((0, -0.1, 0)), M.bronze(), "tool.L", 2)
    E.sword(0.72, 0.034, guard=0.075)
    F.swordsman_moves(name)


def archer(name):
    P.body(1, legs=M.linen("#c9a25a"), boots=M.leather("#7a4a28"), sleeves=M.main_cloth(), hair=BLACK)
    D.beard(BLACK)
    E.tunic(M.main_cloth(), 0.6, 1.2, M.leather("#4b2f1c"))
    persian_cap(M.linen("#d8b878"))
    D.leggings(M.trim_cloth(), 0.55, 0.42, 0.085)
    loft([((0, 0, 0.61), 0.253, 0.21), ((0, 0, 0.67), 0.248, 0.205)], M.trim_cloth(), ["thigh.R", "thigh.L", "hips"], 18, caps=False)
    plate([(-0.035, 0), (0.035, 0), (0.035, -0.4), (-0.035, -0.4)], 0.02, M.trim_cloth(), "chest", (0, -0.158, 1.5), up=(0, 0.05, 1), bevel=0)
    P.bracers(M.leather("#5a3018"))
    # A bow case at the hip and a full quiver.
    tube([(0.2, 0.06, 1.05), (0.3, 0.14, 0.8), (0.34, 0.2, 0.62)], [0.075, 0.06, 0.035], M.leather("#8a5a30"), "hips", 8)
    D.bow_and_quiver(F)
    F.archer_moves(name)


def pikeman(name):
    steel = M.steel()
    P.body(0, legs=M.linen("#d8ceb6"), boots=M.leather("#8d2f22"), sleeves=E.mail(), hair=BLACK, girth=1.06)
    D.beard(BLACK)
    E.tunic(M.main_cloth(), 0.55, 1.35, None, 1.05)
    D.baggy(M.main_cloth(), 0.15, 0.3)
    P.cuirass(mail_and_plate(), girth=1.22)
    # Steel plates joined by mail, with a round one in the middle.
    lathe([(0, 0.03), (0.075, 0.02), (0.085, 0.0), (0, 0)], steel, "chest", 16, (0, -0.19, 1.33), (0, -1, 0))
    for z in (1.12, 1.17):
        D.band(steel, z, z + 0.035, 1.28)
    P.shoulders(E.mail(), 1.1)
    P.bracers(steel)
    D.band(M.trim_cloth(), 1.02, 1.1, 1.24)
    D.apron(M.trim_cloth(), 0.34, 0.05, 1.05, -0.18)
    turban_helmet(steel)
    D.moustache(BLACK, 0.075, 0.01)
    E.spear(-1.0, 2.0, 0.32, M.steel("#c3cad1"), thick=0.022)
    D.tassel(1.93)
    F.pikeman_moves(name)


def crossbowman(name):
    P.body(1, legs=M.linen("#d8ceb6"), boots=M.leather("#7a3423"), sleeves=M.main_cloth(), hair=BLACK)
    D.beard(BLACK)
    E.tunic(M.main_cloth(), 0.45, 1.3, None, 1.03)
    D.crossed_collar(M.trim_cloth(), 1.03)
    P.cuirass(E.quilt("#cdb98a"), girth=1.12)
    # Bands with writing on both arms, a turban and a sash.
    D.armlets(M.gold(), 0.35, 0.6, wide=0.09)
    D.turban(M.linen("#efe7d2"), M.trim_cloth(), 1.12)
    D.band(M.trim_cloth(), 1.03, 1.12, 1.16)
    D.apron(M.trim_cloth(), 0.36, 0.05, 1.06)
    box((0.1, 0.09, 0.22), (-0.2, -0.05, 0.96), M.leather("#6d4528"), "hips", 0.015, (0, 0, 20))
    for x in (-0.03, 0.0, 0.03):
        box((0.018, 0.03, 0.09), (-0.2 + x, -0.05 - x * 0.4, 1.1), M.trim_cloth(), "hips", 0)
    lathe([(0, 0.06), (0.1, 0.05), (0.24, 0.02), (0.25, 0), (0, 0.01)], M.main_paint(), "chest", 18, (0, 0.18, 1.3), (0, 1, 0))
    ball((0.05, 0.03, 0.05), (0, 0.24, 1.3), M.bronze(), "chest", 1)
    F.crossbow()
    F.crossbowman_moves(name)


def musketeer(name):
    P.body(0, legs=M.linen("#c9b98e"), boots=M.leather("#c49a3f"), sleeves=M.main_cloth(), hair=BLACK)
    # A long coat with its front corners tucked up into the sash, over wide trousers.
    E.tunic(M.main_cloth(), 0.42, 1.5, None, 1.04)
    D.baggy(M.linen("#5a78a0"), 0.12, 0.35)
    for k in (-1, 1):
        plate([(0, 0), (k * 0.17, 0), (k * 0.2, -0.3), (k * 0.1, -0.48)], 0.022, M.linen("#e8d9b0"), "hips", (k * 0.02, -0.19, 1.06), (1, k * 0.35, 0), (0, 0.2, 1), 0)
    for i in range(5):
        z = 1.45 - i * 0.075
        tube([(-0.09, -0.15, z), (0, -0.178, z - 0.005), (0.09, -0.15, z)], 0.012, M.gold(), "chest", 4)
    D.band(M.trim_cloth(), 1.03, 1.13, 1.18)
    D.moustache(BLACK, 0.1, -0.015, 0.018)
    # The tall white felt cap, whose sleeve falls down behind.
    felt = M.surface("white felt", "#efe9da", 0.95, scale=8, vary=0.12, bump=0.25, wear=0.2)
    lathe([(0.153, 0), (0.166, 0.004), (0.162, 0.075), (0.15, 0.08)], M.gold(), "head", 16, (0, 0.004, 1.8))
    loft([((0, 0.004, 1.86), 0.15, 0.162), ((0, 0.004, 2.0), 0.135, 0.13), ((0, 0.02, 2.12), 0.13, 0.085), ((0, 0.09, 2.17), 0.13, 0.05, (0, 1, 0.1)), ((0, 0.17, 2.1), 0.135, 0.035, (0, 0.5, -1)), ((0, 0.21, 1.9), 0.14, 0.03, (0, 0.1, -1)), ((0, 0.225, 1.66), 0.145, 0.025, (0, 0.05, -1)), ((0, 0.23, 1.5), 0.14, 0.02, (0, 0, -1))], felt, "head", 14)
    lathe([(0.02, 0), (0.026, 0.0), (0.02, 0.14), (0.01, 0.14)], M.gold(), "head", 6, (0, -0.17, 1.86))
    E.plume([(0, -0.17, 1.98), (0, -0.18, 2.1), (0, -0.14, 2.22), (0, -0.06, 2.26)], M.trim_cloth(), thick=0.035)
    # Powder horn, and a curved sword in its sheath.
    tube([(-0.2, -0.02, 1.02), (-0.27, -0.05, 0.92), (-0.25, -0.12, 0.84)], [0.045, 0.036, 0.012], M.surface("horn", "#3a2c22", 0.4), "hips", 7)
    tube([(0.2, 0.0, 1.05), (0.27, 0.16, 0.82), (0.27, 0.36, 0.68)], [0.03, 0.03, 0.02], M.leather("#3f2616"), "hips", 6)
    F.musket()
    F.burst(R + V((0, -0.035, 0.98)), "flash")
    F.musketeer_moves(name)


def fez():
    red = M.surface("fez", "#a32a20", 0.9, scale=8, vary=0.12, bump=0.2, wear=0.2)
    loft([((0, 0.01, 1.8), 0.15, 0.166), ((0, 0.012, 1.88), 0.141, 0.155), ((0, 0.015, 1.99), 0.12, 0.13), ((0, 0.015, 1.995), 0.1, 0.11)], red, "head", 16)
    tube([(0, 0.015, 2.0), (0.03, 0.11, 2.0), (0.04, 0.16, 1.94), (0.04, 0.165, 1.8)], [0.01, 0.01, 0.018, 0.026], M.surface("tassel", "#1c1a22", 0.9, pattern="thatch"), "head", 6)


def rifleman(name):
    P.body(0, legs=M.linen("#e4dcc8"), boots=M.linen("#e4dcc8"), sleeves=M.main_cloth(), hair=BLACK)
    # A short braided jacket over a waistcoat, a wide sash and full trousers.
    P.tunic(M.trim_cloth(), 0.98, 1.0)
    D.baggy(M.main_cloth(), 0.17, 0.4)
    kilted = M.main_cloth()
    D.kilt(kilted, 0.72, 1.15, 1.02)
    for k in (-1, 1):
        loft([((k * 0.13, -0.035, 1.17), 0.075, 0.135), ((k * 0.135, -0.03, 1.32), 0.09, 0.152), ((k * 0.13, -0.01, 1.45), 0.105, 0.135), ((k * 0.09, 0, 1.52), 0.06, 0.09)], M.main_cloth(), "chest", 10)
        tube([(k * 0.06, -0.1, 1.51), (k * 0.055, -0.175, 1.38), (k * 0.07, -0.17, 1.18), (k * 0.16, -0.14, 1.165)], 0.014, M.gold(), "chest", 5)
        ball((0.085, 0.09, 0.08), (k * 0.225, 0, 1.445), M.main_cloth(), f"upper.{'R' if k < 0 else 'L'}", 1)
    D.cloak(M.main_cloth(), 1.16)
    D.band(M.surface("red sash", "#a32a20", 0.9, pattern="weave", scale=8), 1.02, 1.15, 1.16)
    for x in (-0.11, 0.11):
        S.pouch((0.1, 0.06, 0.1), (x, -0.175, 1.04), M.leather("#33211a"))
    fez()
    D.moustache(BLACK, 0.085, -0.005, 0.017)
    S.long_rifle()
    flash_shape(0.8)
    S.rifleman_moves(name)


def infantry(name):
    khaki = M.linen("#a8976a")
    P.body(0, legs=M.linen("#8d7f58"), boots=M.leather("#4a2f1d"), sleeves=S.wool(), hair=BLACK, girth=1.04)
    coat(S.wool(), 0.8, 1.35, M.leather("#5a3a22"), 1.05, S.wool())
    D.leggings(khaki)
    D.moustache(BLACK, 0.07)
    # The sun helmet of wound cloth.
    lathe([(0.19, -0.03), (0.215, -0.02), (0.176, 0.03), (0.17, 0.07), (0.15, 0.13), (0.085, 0.18), (0, 0.192)], khaki, "head", 16, (0, 0.012, 1.8), (0, -0.05, 1))
    for z, r, lean in ((1.835, 0.158, (-6, 5, 0)), (1.875, 0.15, (-6, -6, 0)), (1.915, 0.13, (-6, 5, 0))):
        D.ring(khaki, z, r, 0.026, lean)
    D.ring(M.trim_cloth(), 1.812, 0.17, 0.018, (-3, 0, 0))
    for k in (-1, 1):
        tube([(k * 0.13, 0.12, 1.47), (k * 0.14, 0.02, 1.535), (k * 0.13, -0.145, 1.44), (k * 0.11, -0.145, 1.12)], 0.022, M.leather("#5a3a22"), "chest", 5)
        for x in (0.07, 0.15):
            S.pouch((0.075, 0.06, 0.1), (k * x, -0.165, 1.09), M.leather("#6d4528"))
    D.pack(M.leather("#8a6238"), khaki)
    D.armlets(M.trim_cloth(), 0.45, 0.7, wide=0.082)
    S.service_rifle()
    flash_shape(0.8)
    S.infantry_moves(name)


def mechanized_infantry(name):
    sand, black = M.linen("#b59d6c"), S.dark("#25272a")
    P.body(1, legs=S.camouflage(), boots=M.leather("#a5875a"), sleeves=S.camouflage(), girth=1.06, beard="hood", hair=BLACK)
    coat(S.camouflage(), 0.88, 1.2, sand, 1.04, sand)
    # Helmet in a sand cover with goggles on it, and a chequered scarf.
    lathe([(0.176, -0.03), (0.183, -0.015), (0.174, 0.04), (0.158, 0.1), (0.12, 0.152), (0.06, 0.18), (0, 0.185)], sand, "head", 16, (0, 0.01, 1.8), (0, -0.05, 1))
    lathe([(0.176, 0.02), (0.184, 0.022), (0.176, 0.06), (0.168, 0.06)], black, "head", 16, (0, 0.01, 1.8), (0, -0.05, 1))
    box((0.22, 0.05, 0.07), (0, -0.165, 1.86), M.surface("goggles", "#c9862e", 0.12, 0.4, pattern="plain", wear=0), "head", 0.02)
    scarf = M.trim_cloth()
    for z, r, lean in ((1.52, 0.135, (8, 6, 0)), (1.565, 0.125, (4, -7, 0)), (1.6, 0.112, (6, 4, 0))):
        D.ring(scarf, z, r, 0.038, lean, 1.05, bones="chest")
    plate([(-0.09, 0), (0.09, 0), (0, -0.2)], 0.022, scarf, "chest", (0.02, -0.21, 1.5), up=(0, 0.05, 1), bevel=0)
    D.body_armour(sand, black, False)
    P.shoulders(S.camouflage(), 1.0)
    D.curved_rifle()
    flash_shape(0.75)
    S.modern_infantry_moves(name)


def horseman(name):
    def mount():
        D.lead_horse(H, Q.blanket, "#b9a78c", "#3a2c22", blaze=True)

    def rider():
        P.body(1, legs=M.linen("#c9a25a"), boots=M.leather("#7a4a28"), sleeves=M.main_cloth(), hair=BLACK)
        D.beard(BLACK)
        E.tunic(M.main_cloth(), 0.7, 1.3, M.leather("#4b2f1c"))
        D.baggy(M.linen("#c98f4a"), 0.12, 0.5)
        P.cuirass(D.scale_armour("#b08a3e", 0.85, 0.4, "#5a3a22", 8), girth=1.14)
        persian_cap(M.linen("#d8b878"))
        D.cloak(M.main_cloth(), 0.85)
        E.quiver()
        E.spear(-0.85, 1.35, 0.3, thick=0.022)

    Q.horseman_moves(name, mount, rider)


def knight(name):
    armour = D.scale_armour("#949ba3", 0.88, 0.4, "#4a3a30", 6)

    def mount():
        D.armoured_horse(H, Q.blanket, armour, "#d6cbb8", "#8a7a68", face=M.bronze())

    def rider():
        P.body(0, legs=E.mail(), boots=M.steel(), sleeves=E.mail(), hair=BLACK, girth=1.08)
        D.beard(BLACK)
        E.tunic(M.main_cloth(), 0.72, 1.35, None, 1.06)
        P.cuirass(armour, girth=1.22)
        P.shoulders(M.steel(), 1.15)
        P.bracers(M.steel())
        D.band(M.trim_cloth(), 1.04, 1.12, 1.26)
        turban_helmet(M.steel())
        E.plume([(0, 0, 2.14), (0, 0.02, 2.22), (0, 0.1, 2.24), (0, 0.17, 2.14)], M.trim_cloth(), thick=0.045)
        c = D.round_shield(0.31, bosses=4, dome=1.4)
        ball((0.05, 0.04, 0.05), c + V((0, -0.1, 0)), M.bronze(), "tool.L", 1)
        D.lance(1.75)

    Q.knight_moves(name, mount, rider)


def cavalry(name):
    def mount():
        D.lead_horse(H, Q.blanket, "#8d8a86", "#2f2c2a", back=0.6, socks="#d9d4cc")

    def rider():
        P.body(0, legs=M.linen("#8a3428"), boots=M.leather("#26201d"), sleeves=M.main_cloth(), hair=BLACK)
        coat(M.main_cloth(), 0.82, 1.3, M.leather("#26201d"), 1.04, M.trim_cloth())
        for i in range(5):
            z = 1.44 - i * 0.065
            tube([(-0.13 + i * 0.01, -0.135, z), (0, -0.172, z - 0.01), (0.13 - i * 0.01, -0.135, z)], 0.013, M.trim_cloth(), "chest", 4)
        fez()
        D.moustache(BLACK, 0.09, -0.01, 0.018)
        D.cloak(M.trim_cloth(), 0.95)
        D.band(M.trim_cloth(), 1.03, 1.12, 1.16)
        tube([(0.21, 0.0, 1.06), (0.27, 0.16, 0.8), (0.29, 0.36, 0.62)], [0.03, 0.028, 0.02], M.leather("#3f2616"), "hips", 6)
        D.sabre(0.8, 0.2, 0.034)

    LQ.cavalry_moves(name, mount, rider)


ALL = D.region("near-eastern", (scout, worker, warrior, spearman, swordsman, archer, pikeman, crossbowman, musketeer, rifleman, infantry, mechanized_infantry, horseman, knight, cavalry))
