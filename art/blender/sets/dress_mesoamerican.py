"""Soldiers in the dress of Mexico, Central America and the Andes, for the Aztecs, the Maya and the Inca.

Worked from museum pieces and old pictures, listed here once:
- Warrior, spearman, swordsman and archer: https://www.worldhistory.org/aztec_warfare/ and
  https://en.wikipedia.org/wiki/P%C4%81mitl
- Pikeman, scout and worker of the Andes: https://en.wikipedia.org/wiki/Inca_army and
  https://www.getty.edu/publications/categories-description-works-art/cataloging-examples/inca-tunic/
- Crossbowman, musketeer and knight, after the Inca who took up Spanish weapons and horses after 1537:
  https://en.wikipedia.org/wiki/Neo-Inca_State
- Rifleman, of Mexico in the 1860s: https://en.wikipedia.org/wiki/Battle_of_Puebla
- Infantry and cavalry: https://en.wikipedia.org/wiki/Mexican_Revolution
- Mechanized infantry: https://en.wikipedia.org/wiki/Boonie_hat
"""
import math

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

BLACK = "#120d0a"
SKIN = 1
WHITE = "#efe6d2"
OBSIDIAN = "#1d2226"


def green():
    return M.surface("quetzal feathers", "#2f8f5b", 0.6, pattern="thatch", scale=8, vary=0.35, bump=0.4)


def toothed_club(length=0.62):
    """A flat wooden club with blades of volcanic glass along both edges."""
    wood = M.wood("#8a5a30")
    plate([(-0.022, -0.14), (0.022, -0.14), (0.026, 0.08), (0.055, 0.16), (0.06, length), (-0.06, length), (-0.055, 0.16), (-0.026, 0.08)], 0.034, wood, "tool.R", R, (0, -1, 0), (0, 0, 1), 0.005)
    glass = M.surface("obsidian", OBSIDIAN, 0.15, 0.3, vary=0.2, wear=0.6)
    n = 5
    for i in range(n):
        z = 0.18 + (length - 0.24) * i / (n - 1)
        for k in (-1, 1):
            plate([(0, -0.038), (k * 0.045, -0.026), (k * 0.045, 0.026), (0, 0.038)], 0.016, glass, "tool.R", R + V((0, -k * 0.056, z)), (0, -1, 0), (0, 0, 1), 0)
    tube([R - UP * 0.12, R + UP * 0.06], 0.028, M.leather("#c0a070"), "tool.R", 7)


def feather_shield(radius=0.32):
    """A round shield with a fringe of feathers below."""
    c = D.round_shield(radius, bosses=0, rim=M.leather("#c0a070"), dome=0.8)
    for i in range(9):
        a = V((-0.24 + 0.06 * i, 0, 0))
        z = -(radius * radius - a.x * a.x) ** 0.5 * 0.96
        D.feather(c + V((a.x, 0.0, z)), (a.x * 0.5, 0, -1), 0.17, 0.032, green() if i % 2 else M.trim_cloth(), bones="tool.L")
    # A gold disc with four smaller ones, as on shields drawn in old Mexican books.
    lathe([(0, 0.075), (0.05, 0.07), (0.055, 0.045), (0, 0.045)], M.gold(), "tool.L", 14, c, (0, -1, 0))
    for x, z in D.spin(4, 0.785):
        lathe([(0, 0.07), (0.026, 0.065), (0.028, 0.03), (0, 0.03)], M.gold(), "tool.L", 9, c + V((x * 0.125, 0, z * 0.125)), (0, -1, 0))
    return c


def cotton_armour(low=0.72, g=1.14):
    """A thick sleeveless shirt of quilted cotton."""
    E.tunic(E.quilt("#efe3c6"), low, 1.15, None, g)


def loincloth(mat=None):
    D.kilt(mat or M.main_cloth(), 0.78, 1.0)
    D.apron(M.trim_cloth(), 0.46, 0.075, 1.07, -0.18)


def checked_tunic(length=0.62):
    """An Andean tunic with a chequerboard of two colours and a stepped yoke."""
    E.tunic(M.main_cloth(), length, 1.25, None, 1.05)
    white = M.linen(WHITE)
    for j in range(4):
        z = 0.68 + 0.105 * j
        for i in range(12):
            if (i + j) % 2:
                continue
            a = math.tau * (i + 0.5) / 12
            x, y = math.sin(a), -math.cos(a)
            u = max(0, (1.08 - z) / 0.46)
            plate([(-0.05, -0.05), (0.05, -0.05), (0.05, 0.05), (-0.05, 0.05)], 0.02, white, ["hips", "thigh.R", "thigh.L"], (x * (0.196 + 0.116 * u), y * (0.152 + 0.116 * u), z), (-y, x, 0), (-x * 0.25, -y * 0.25, 1), 0)
    loft([((0, 0, 1.36), 0.232, 0.168), ((0, 0, 1.45), 0.24, 0.152), ((0, 0, 1.52), 0.165, 0.125), ((0, 0, 1.56), 0.08, 0.082)], M.trim_cloth(), "chest", 14, power=2.4)


def andean_cap(mat=None):
    """A knitted cap with flaps over the ears."""
    mat = mat or M.main_cloth()
    E.bowl(mat, 1.79, 0.152, 0.168, 1.98)
    for k in (-1, 1):
        plate([(-0.07, 1.82), (0.08, 1.82), (0.05, 1.68), (0.0, 1.6), (-0.04, 1.68)], 0.022, mat, "head", (k * 0.142, -0.01, 0), (0, -1, 0), (0, 0, 1), 0)
        tube([(k * 0.142, -0.02, 1.62), (k * 0.15, -0.05, 1.46)], [0.012, 0.02], M.trim_cloth(), "head", 5)
    lathe([(0.152, 0), (0.162, 0.004), (0.156, 0.035)], M.trim_cloth(), "head", 16, (0, 0.004, 1.82))
    ball(0.032, (0, 0.004, 1.99), M.trim_cloth(), "head", 1)


def sombrero(mat, wide=0.34, high=0.24):
    lathe([(0.0, high), (0.05, high * 0.98), (0.1, high * 0.6), (0.15, 0.03), (0.22, -0.01), (wide, 0.035), (wide + 0.006, 0.02), (0.22, -0.03), (0.13, -0.005)], mat, "head", 20, (0, 0.006, 1.82))
    lathe([(0.152, 0.03), (0.162, 0.03), (0.148, 0.075), (0.138, 0.075)], M.trim_cloth(), "head", 16, (0, 0.006, 1.82))


def scout(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), bare_arms=True, hair=BLACK)
    # A runner of the Andes: short tunic, cap, bag, and a shell trumpet to call ahead.
    checked_tunic(0.66)
    D.sandals(M.leather("#8a5a30"))
    andean_cap()
    D.band(M.trim_cloth(), 1.05, 1.11, 1.18)
    box((0.09, 0.17, 0.18), (0.235, 0.02, 0.97), M.trim_cloth(), "hips", 0.02)
    tube([(0.21, 0.0, 1.06), (0.02, -0.18, 1.3), (-0.17, -0.06, 1.48)], 0.016, M.trim_cloth(), "chest", 5)
    lathe([(0, -0.1), (0.05, -0.05), (0.065, 0.0), (0.035, 0.07), (0, 0.12)], M.surface("shell", "#f1d9c4", 0.4, vary=0.15), "hips", 9, (-0.225, -0.06, 0.98), (0.2, -0.4, 1))
    E.spear(-0.85, 0.95, 0.24, M.bronze("#c99a55"))
    for a in (0.62, 0.7, 0.78):
        D.feather(R + UP * a, (0.8, 0, -0.6), 0.15, 0.024, M.trim_cloth(), bones="tool.R")
    F.scout_moves(name)


def worker(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), sleeves=M.main_cloth(), hair=BLACK)
    E.tunic(M.main_cloth(), 0.68, 1.2, None, 1.04)
    D.hem(M.trim_cloth(), 0.68, 0.74, 1.14, 1.04, 1.08)
    D.band(M.trim_cloth(), 1.05, 1.11, 1.17)
    D.sandals(M.leather("#8a5a30"))
    andean_cap(M.linen("#c9a878"))
    # A digging tool with a foot rest, and a load tied in a cloth.
    tube([R - UP * 0.2, R + UP * 0.6], [0.026, 0.026], M.wood("#8a6238"), "tool.R", 7)
    top = R + UP * 0.6
    plate([(-0.035, 0), (0.035, 0), (0.05, 0.28), (0, 0.34), (-0.05, 0.28)], 0.026, M.bronze("#c99a55"), "tool.R", top, up=(0, -1, -0.45), bevel=0.005)
    tube([top + V((0, 0.02, 0)), top + V((0, -0.1, -0.05))], 0.036, M.leather("#c0a070"), "tool.R", 7)
    ball((0.17, 0.13, 0.15), (0, 0.24, 1.3), M.trim_cloth(), "chest", 2)
    for i, z in enumerate((1.4, 1.44, 1.4)):
        tube([(-0.06 + 0.06 * i, 0.24, z), (-0.07 + 0.07 * i, 0.25, z + 0.14)], [0.036, 0.02], M.surface("maize", "#e0b23c", 0.7, pattern="hammered", scale=9), "chest", 7)
    tube([(-0.12, 0.17, 1.42), (-0.12, -0.04, 1.54), (0, -0.16, 1.4), (0.12, -0.04, 1.54), (0.12, 0.17, 1.42)], 0.028, M.trim_cloth(), "chest", 6)
    F.worker_moves(name)


def warrior(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), bare_arms=True, girth=1.07, hair=BLACK)
    D.torso(SKIN, 1.03)
    loincloth()
    D.sandals(M.leather("#8a5a30"))
    D.band(M.trim_cloth(), 1.04, 1.11, 1.17)
    # A cloak tied at the shoulder, jade beads and a crown of feathers.
    P.cloak(M.main_cloth(), 0.62)
    tube([(0.18, 0.08, 1.5), (0.08, -0.1, 1.5), (-0.08, -0.1, 1.5), (-0.18, 0.08, 1.5)], 0.035, M.main_cloth(), "chest", 6)
    D.necklace(M.surface("jade", "#3f9a78", 0.35), 0.11, 9, 1.47)
    D.armlets(M.gold(), 0.45, 0.55)
    D.headband(M.trim_cloth(), 1.8, 0.04, False)
    D.feather_fan([M.main_cloth(), green()], 9, 70, 0.26, 0.036, 1.84, 0.07)
    for s, _ in D.SIDES:
        x = P.RIG[f"shin.{s}"][2][0]
        lathe([(0.076, 0), (0.092, 0.02), (0.078, 0.06)], M.trim_cloth(), f"shin.{s}", 9, (x, 0.012, 0.35))
    toothed_club(0.56)
    feather_shield(0.31)
    A.warrior_moves(name)


def spearman(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), bare_arms=True, girth=1.04, hair=BLACK)
    loincloth()
    cotton_armour(0.76)
    D.sandals(M.leather("#8a5a30"))
    D.band(M.main_cloth(), 1.04, 1.13, 1.24)
    D.apron(M.main_cloth(), 0.44, 0.08, 1.07, -0.19)
    E.collar(M.main_cloth(), 0.225, 1.41, 1.56)
    # A headdress with a tall crest, and round ear ornaments.
    E.bowl(M.leather("#7a4a28"), 1.8, 0.152, 0.168, 1.95)
    D.headband(M.trim_cloth(), 1.8, 0.05, False)
    for i in range(5):
        a = (0, -0.09 + 0.05 * i, 1.93 - abs(i - 1.5) * 0.012)
        D.feather(a, (0, 0.1 + 0.28 * i, 1), 0.27 - 0.012 * i, 0.04, (green(), M.main_cloth())[i % 2], facing=(0, 1, 0))
    for k in (-1, 1):
        lathe([(0, 0.03), (0.034, 0.024), (0.036, 0)], M.surface("jade", "#3f9a78", 0.35), "head", 10, (k * 0.125, -0.02, 1.7), (k, 0, 0))
    # A small square shield with hanging fringe, and a spear edged with glass.
    c, stripe = D.tall_shield([(-0.24, 0.23), (0, 0.235), (0.28, 0.23)], None, 0.3, M.leather("#c0a070"), at=(0.0, -0.09, 0.02))
    lathe([(0, 0.03), (0.09, 0.022), (0.1, 0)], M.trim_paint(), "tool.L", 16, c + V((0, -0.02, 0.02)), (0, -1, 0))
    for x in (-0.17, -0.085, 0, 0.085, 0.17):
        D.feather(c + V((x, 0.01, -0.23)), (0, 0, -1), 0.2, 0.04, M.trim_cloth() if x in (-0.085, 0.085) else green(), bones="tool.L")
    E.spear(-0.9, 1.2, 0.02)
    glass = M.surface("obsidian", OBSIDIAN, 0.15, 0.3, vary=0.2, wear=0.6)
    top = R + UP * 1.17
    plate([(-0.02, 0), (0.02, 0), (0.07, 0.12), (0.06, 0.28), (0, 0.4), (-0.06, 0.28), (-0.07, 0.12)], 0.026, M.wood("#8a5a30"), "tool.R", top, bevel=0.004)
    for k in (-1, 1):
        plate([(k * 0.03, 0.03), (k * 0.095, 0.12), (k * 0.085, 0.29), (0, 0.44), (k * 0.045, 0.27), (k * 0.055, 0.13)], 0.014, glass, "tool.R", top, bevel=0)
    F.spearman_moves(name)


def swordsman(name):
    suit = M.main_cloth()
    P.body(SKIN, legs=suit, boots=M.skin(SKIN), sleeves=suit, girth=1.1, hair=BLACK)
    # A close suit covered in feathers, over cotton armour, with a banner on the back.
    E.tunic(suit, 0.78, 1.1, None, 1.12)
    D.sandals(M.leather("#8a5a30"))
    for s, _ in D.SIDES:
        x = P.RIG[f"shin.{s}"][2][0]
        lathe([(0.066, 0), (0.095, 0.02), (0.07, 0.06)], M.trim_cloth(), f"shin.{s}", 9, (x, 0.012, 0.3))
        a, b = V(P.RIG[f"fore.{s}"][1]), V(P.RIG[f"fore.{s}"][2])
        tube([a.lerp(b, 0.7), a.lerp(b, 0.84)], [0.066, 0.076], M.trim_cloth(), f"fore.{s}", 9)
    loincloth(suit)
    D.band(M.trim_cloth(), 1.04, 1.11, 1.26)
    E.collar(M.trim_cloth(), 0.2, 1.43, 1.57)
    lathe([(0, 0.02), (0.05, 0.016), (0.055, 0)], M.gold(), "chest", 12, (0, -0.178, 1.33), (0, -1, 0))
    # A tall pointed helmet with a face opening.
    loft([((0, 0.02, 1.6), 0.13, 0.13), ((0, 0.01, 1.8), 0.158, 0.172), ((0, 0.01, 1.92), 0.13, 0.145), ((0, 0.01, 2.1), 0.055, 0.06), ((0, 0.01, 2.16), 0.012, 0.012)], suit, "head", 14)
    loft([((0, -0.06, 1.62), 0.09, 0.09), ((0, -0.06, 1.7), 0.112, 0.112), ((0, -0.05, 1.79), 0.112, 0.128), ((0, -0.05, 1.81), 0.09, 0.11)], M.skin(SKIN), "head", 12)
    for k in (-1, 1):
        ball((0.018, 0.01, 0.014), (k * 0.047, -0.17, 1.75), E.dark(), "head", 1)
    D.ring(M.gold(), 1.835, 0.156, 0.016, (-6, 0, 0))
    for z, r in ((1.93, 0.125), (2.03, 0.085)):
        D.ring(green(), z, r, 0.017, (-4, 0, 0))
    D.feather_fan([green(), M.trim_cloth()], 7, 80, 0.2, 0.034, 1.86, 0.09)
    tube([(0, 0.21, 1.1), (0, 0.24, 2.12)], 0.016, M.wood(), "chest", 6)
    plate([(-0.17, 0), (0.17, 0), (0.17, 0.36), (0, 0.42), (-0.17, 0.36)], 0.02, M.trim_cloth(), "chest", (0, 0.25, 1.85), bevel=0)
    plate(E.star(0.1, 6), 0.03, M.main_paint(), "chest", (0, 0.25, 2.05), bevel=0)
    for x in (-0.1, 0, 0.1):
        D.feather((x, 0.25, 2.22), (x * 2, 0, 1), 0.22, 0.036, green(), bones="chest")
    toothed_club(0.62)
    feather_shield(0.33)
    F.swordsman_moves(name)


def archer(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), bare_arms=True, hair=BLACK)
    loincloth()
    cotton_armour(0.86, 1.08)
    D.band(M.main_cloth(), 1.04, 1.12, 1.18)
    D.sandals(M.leather("#8a5a30"))
    tube([(0.17, 0.02, 1.53), (0.12, -0.15, 1.42), (-0.02, -0.18, 1.26), (-0.16, -0.12, 1.1)], 0.04, M.main_cloth(), "chest", 7)
    D.headband(M.main_cloth(), 1.8, 0.045)
    D.feather((0.05, 0.13, 1.84), (0.35, 0.4, 1), 0.28, 0.038, green(), M.trim_cloth())
    D.feather((-0.03, 0.14, 1.84), (-0.1, 0.4, 1), 0.24, 0.036, M.trim_cloth())
    P.bracers(M.leather("#8a5a30"))
    D.armlets(M.gold(), 0.45, 0.55)
    D.necklace(M.surface("jade", "#3f9a78", 0.35), 0.11, 7, 1.49)
    D.bow_and_quiver(F)
    F.archer_moves(name)


def inca_helmet(metal=None):
    """A wooden helmet with a copper band and a crest that runs from ear to ear."""
    E.bowl(M.wood("#7a4a28"), 1.79, 0.156, 0.172, 1.96)
    lathe([(0.155, 0), (0.168, 0.002), (0.163, 0.045), (0.15, 0.05)], metal or M.bronze(), "head", 16, (0, 0.004, 1.795))
    D.feather_fan([M.main_cloth(), M.trim_cloth()], 9, 78, 0.15, 0.034, 1.89, 0.01, 0.0)
    plate([(-0.05, 0), (0.05, 0), (0.065, 0.06), (0, 0.09), (-0.065, 0.06)], 0.018, metal or M.gold(), "head", (0, -0.168, 1.83), up=(0, 0.25, 1), bevel=0)


def pikeman(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), bare_arms=True, girth=1.07, hair=BLACK)
    checked_tunic(0.62)
    D.sandals(M.leather("#8a5a30"))
    D.band(M.trim_cloth(), 1.05, 1.12, 1.2)
    lathe([(0, 0.025), (0.075, 0.018), (0.08, 0)], M.bronze("#c99a55"), "chest", 16, (0, -0.175, 1.33), (0, -1, 0))
    P.cloak(M.main_cloth(), 0.7)
    P.bracers(M.leather("#8a5a30"))
    for s, _ in D.SIDES:
        x = P.RIG[f"shin.{s}"][2][0]
        lathe([(0.076, 0), (0.1, -0.03), (0.08, 0.04)], M.trim_cloth(), f"shin.{s}", 9, (x, 0.012, 0.4))
    inca_helmet()
    E.spear(-1.0, 2.0, 0.32, M.bronze("#c99a55"), thick=0.022)
    for i in range(6):
        D.feather(R + UP * (1.62 + 0.06 * i), (0.9, 0, -0.45), 0.13, 0.024, (M.trim_cloth(), M.main_cloth())[i % 2], bones="tool.R")
    F.pikeman_moves(name)


def crossbowman(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), sleeves=E.quilt("#efe3c6"), hair=BLACK)
    E.tunic(M.main_cloth(), 0.62, 1.3, None, 1.02)
    cotton_armour(0.88, 1.12)
    D.band(M.trim_cloth(), 1.04, 1.12, 1.22)
    D.sandals(M.leather("#8a5a30"))
    E.collar(M.main_cloth(), 0.2, 1.44)
    # A captured steel hat with feathers tied to it.
    E.bowl(M.steel("#99a1a9"), 1.8, 0.152, 0.168, 1.96)
    E.brim(M.steel("#99a1a9"), 1.82, 0.13, 0.225, 0.03, 0.016)
    D.headband(M.trim_cloth(), 1.835, 0.03, False)
    for k in (-1, 0, 1):
        D.feather((0.06 * k, 0.14, 1.88), (0.3 * k, 0.45, 1), 0.24, 0.036, green() if k else M.main_cloth())
    box((0.1, 0.09, 0.22), (-0.21, -0.05, 0.96), M.leather("#6d4528"), "hips", 0.015, (0, 0, 20))
    for x in (-0.03, 0.0, 0.03):
        box((0.018, 0.03, 0.09), (-0.21 + x, -0.05 - x * 0.4, 1.1), M.trim_cloth(), "hips", 0)
    lathe([(0, 0.06), (0.12, 0.05), (0.27, 0.02), (0.28, 0), (0, 0.01)], M.main_paint(), "chest", 18, (0, 0.18, 1.28), (0, 1, 0))
    lathe([(0.12, 0.056), (0.18, 0.044)], M.trim_paint(), "chest", 18, (0, 0.186, 1.28), (0, 1, 0))
    F.crossbow()
    F.crossbowman_moves(name)


def musketeer(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), bare_arms=True, hair=BLACK)
    checked_tunic(0.64)
    D.sandals(M.leather("#8a5a30"))
    P.cloak(M.main_cloth(), 0.6)
    D.band(M.trim_cloth(), 1.05, 1.12, 1.2)
    # A headband wound many times, with a fringe and two upright feathers.
    for i in range(3):
        D.ring(M.trim_cloth() if i != 1 else M.main_cloth(), 1.81 + 0.034 * i, 0.15, 0.02)
    plate([(-0.055, 0), (0.055, 0), (0.05, -0.06), (-0.05, -0.06)], 0.018, M.surface("red wool", "#a32a20", 0.9, pattern="thatch"), "head", (0, -0.178, 1.86), bevel=0)
    for k in (-1, 1):
        D.feather((k * 0.02, -0.12, 1.89), (k * 0.25, 0.1, 1), 0.2, 0.026, (M.linen(WHITE), E.dark())[k > 0])
        lathe([(0, 0.03), (0.04, 0.024), (0.042, 0)], M.gold(), "head", 12, (k * 0.125, -0.02, 1.69), (k, 0, 0))
    D.bandolier(M.leather("#5a3018"), M.wood("#b08a55"), 1, 6, (0.04, 0.04, 0.08), 1.1)
    tube([(0.2, 0.0, 1.05), (0.27, 0.2, 0.75)], [0.03, 0.02], M.leather("#3f2616"), "hips", 6)
    F.musket()
    F.burst(R + V((0, -0.035, 0.98)), "flash")
    F.musketeer_moves(name)


def rifleman(name):
    black = M.leather("#26201d")
    P.body(SKIN, legs=M.linen(WHITE), boots=black, sleeves=M.main_cloth(), hair=BLACK)
    coat(M.main_cloth(), 0.86, 1.25, black, 1.03, M.trim_cloth())
    D.moustache(BLACK, 0.075, 0.012)
    # A tall stiff cap in a white cover, with a pompon and a cloth for the neck.
    lathe([(0.155, 0), (0.152, 0.02), (0.138, 0.19), (0.13, 0.2), (0, 0.205)], M.linen(WHITE), "head", 16, (0, 0.008, 1.8), (0, -0.06, 1))
    lathe([(0.156, 0.0), (0.164, 0.0), (0.16, 0.035), (0.152, 0.035)], M.trim_cloth(), "head", 16, (0, 0.008, 1.8), (0, -0.06, 1))
    plate([(-0.12, 0), (-0.09, 0.07), (0, 0.095), (0.09, 0.07), (0.12, 0)], 0.016, S.dark("#1b1a1c", 0.3), "head", (0, -0.125, 1.8), (1, 0, 0), (0, -1, -0.45))
    ball(0.035, (0, -0.13, 2.02), M.trim_cloth(), "head", 1)
    lathe([(0, 0.012), (0.034, 0.01), (0.036, 0)], M.gold(), "head", 10, (0, -0.152, 1.9), (0, -1, 0.1))
    plate([(-0.12, 0), (0.12, 0), (0.15, -0.27), (-0.15, -0.27)], 0.018, M.linen(WHITE), "head", (0, 0.155, 1.82), up=(0, -0.12, 1), bevel=0)
    for s, k in D.SIDES:
        tube([(k * 0.15, 0.03, 1.525), (k * 0.135, -0.135, 1.44), (k * 0.09, -0.172, 1.35), (0, -0.172, 1.23), (-k * 0.1, -0.13, 1.12)], 0.025, M.linen(WHITE), "chest", 5)
        ball((0.075, 0.075, 0.025), (k * 0.23, 0, 1.51), M.trim_cloth(), "chest", 1, (0, k * 18, 0))
    S.pouch((0.13, 0.07, 0.11), (-0.12, -0.15, 1.05), black)
    # A striped blanket rolled on the pack.
    box((0.3, 0.14, 0.28), (0, 0.2, 1.3), black, "chest", 0.025)
    for i in range(5):
        tube([(-0.22 + 0.088 * i, 0.2, 1.51), (-0.132 + 0.088 * i, 0.2, 1.51)], 0.072, (M.main_cloth(), M.trim_cloth())[i % 2], "chest", 9)
    S.long_rifle()
    flash_shape(0.8)
    S.rifleman_moves(name)


def infantry(name):
    straps = M.leather("#5a3018")
    P.body(SKIN, legs=M.linen("#d9ceb2"), boots=M.leather("#5a3a22"), sleeves=S.wool(), hair=BLACK, girth=1.03)
    coat(S.wool(), 0.88, 1.15, straps, 1.04, S.wool())
    D.moustache(BLACK, 0.09, 0.02, 0.018)
    sombrero(E.straw(), 0.33)
    # Two crossed cartridge belts and a neckerchief.
    for k in (1, -1):
        D.bandolier(straps, M.bronze("#d19a45"), k, 9, (0.03, 0.03, 0.055), 1.06 + 0.03 * (k < 0))
    loft([((0, -0.01, 1.47), 0.125, 0.115), ((0, 0, 1.53), 0.1, 0.1), ((0, 0, 1.57), 0.075, 0.08)], M.trim_cloth(), "chest", 12, caps=False)
    plate([(-0.07, 0), (0.07, 0), (0, -0.12)], 0.02, M.trim_cloth(), "chest", (0, -0.14, 1.5), up=(0, 0.25, 1), bevel=0)
    # A blanket with stripes, over the shoulder.
    D.rolled_blanket(M.trim_cloth())
    D.pack(M.linen("#a8976a"), M.main_cloth())
    S.service_rifle()
    flash_shape(0.8)
    S.infantry_moves(name)


def mechanized_infantry(name):
    vest, black = M.linen("#55643f"), S.dark("#25272a")
    P.body(SKIN, legs=S.camouflage(), boots=M.leather("#3a3026"), sleeves=S.camouflage(), girth=1.06, hair=BLACK)
    coat(S.camouflage(), 0.88, 1.2, vest, 1.04, vest)
    # Helmet with leaves tied into its net, and stripes painted on the face.
    lathe([(0.176, -0.035), (0.183, -0.02), (0.174, 0.035), (0.16, 0.1), (0.122, 0.152), (0.06, 0.18), (0, 0.186)], S.camouflage(), "head", 16, (0, 0.01, 1.8), (0, -0.05, 1))
    leaf = M.leaves("#4d6b33")
    for i, (x, y) in enumerate(D.spin(8, 0.3)):
        z = 1.87 + 0.03 * (i % 2)
        D.feather((x * 0.155, 0.01 + y * 0.165, z), (x * 0.8, y * 0.8, 0.6 + 0.5 * (i % 2)), 0.13, 0.036, leaf, facing=(-y, x, 0))
    for k in (-1, 1):
        box((0.05, 0.012, 0.012), (k * 0.065, -0.135, 1.7), S.dark("#2f3626"), "head", 0, (0, k * 20, 0))
    D.body_armour(vest, black)
    P.shoulders(S.camouflage(), 1.0)
    tube([(0.2, 0.06, 1.02), (0.235, 0.1, 0.62)], [0.036, 0.03], M.leather("#3a3026"), "thigh.L", 6)
    D.short_rifle("#4a4f3c")
    flash_shape(0.75)
    S.modern_infantry_moves(name)


def horseman(name):
    def mount():
        D.lead_horse(H, Q.blanket, "#a9713c", "#3a2416", blaze=True)

    def rider():
        P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), bare_arms=True, hair=BLACK)
        D.torso(SKIN)
        loincloth()
        cotton_armour(0.86, 1.08)
        D.band(M.trim_cloth(), 1.04, 1.12, 1.18)
        P.cloak(M.main_cloth(), 0.8)
        tube([(0.18, 0.08, 1.5), (0.08, -0.12, 1.5), (-0.08, -0.12, 1.5), (-0.18, 0.08, 1.5)], 0.038, M.main_cloth(), "chest", 6)
        D.headband(M.trim_cloth(), 1.8, 0.045)
        D.feather_fan([M.main_cloth(), M.trim_cloth()], 5, 40, 0.26, 0.038, 1.85, 0.07)
        D.armlets(M.gold(), 0.45, 0.55)
        E.spear(-0.85, 1.35, 0.3, M.surface("obsidian", OBSIDIAN, 0.15, 0.3, vary=0.2, wear=0.6), thick=0.022)
        for i in range(4):
            D.feather(R + UP * (1.02 + 0.07 * i), (0.9, 0, -0.45), 0.14, 0.026, (M.trim_cloth(), green())[i % 2], bones="tool.R")

    Q.horseman_moves(name, mount, rider)


def knight(name):
    def mount():
        D.armoured_horse(H, Q.blanket, E.quilt("#e6d8b6"), "#3f2a1e", "#120d0a", face=M.bronze())

    def rider():
        P.body(SKIN, legs=E.quilt("#e6d8b6"), boots=M.leather("#5a3a22"), sleeves=E.quilt("#e6d8b6"), hair=BLACK, girth=1.08)
        E.tunic(M.main_cloth(), 0.72, 1.3, None, 1.06)
        P.cuirass(M.steel(), girth=1.2)
        lathe([(0, 0.025), (0.07, 0.018), (0.075, 0)], M.gold(), "chest", 16, (0, -0.19, 1.33), (0, -1, 0))
        D.band(M.trim_cloth(), 1.04, 1.12, 1.27)
        E.collar(M.trim_cloth(), 0.2, 1.45)
        P.cloak(M.main_cloth(), 0.8)
        inca_helmet(M.gold())
        P.bracers(M.bronze())
        c, stripe = D.tall_shield([(-0.27, 0.25), (0, 0.255), (0.27, 0.25)], None, 0.35, M.bronze(), at=(0.03, -0.1, 0.0))
        for i in range(3):
            for j in range(3):
                if (i + j) % 2 == 0:
                    plate([(-0.07, -0.075), (0.07, -0.075), (0.07, 0.075), (-0.07, 0.075)], 0.02, M.trim_paint(), "tool.L", c + V((-0.15 + 0.15 * i, -0.022 + 0.7 * (0.15 * (i - 1)) ** 2, -0.16 + 0.16 * j)), bevel=0)
        D.lance(1.75)

    Q.knight_moves(name, mount, rider)


def cavalry(name):
    def mount():
        D.lead_horse(H, Q.blanket, "#c9995c", "#ece2cc", back=0.6, socks="#ece2cc")

    def rider():
        P.body(SKIN, legs=M.leather("#8a5a34"), boots=M.leather("#33251c"), sleeves=M.linen(WHITE), hair=BLACK)
        coat(M.main_cloth(), 0.98, 1.0, M.leather("#33251c"), 1.05, M.trim_cloth())
        for k in (-1, 1):
            tube([(k * 0.05, -0.1, 1.51), (k * 0.045, -0.168, 1.38), (k * 0.05, -0.15, 1.14)], 0.013, M.gold(), "chest", 5)
        # A cape with a slit for the head, striped along its edge, and a wide felt hat.
        loft([((0, 0, 1.24), 0.33, 0.235), ((0, 0, 1.4), 0.275, 0.195), ((0, 0, 1.5), 0.17, 0.14), ((0, 0, 1.55), 0.08, 0.085)], M.main_cloth(), "chest", 16)
        loft([((0, 0, 1.235), 0.34, 0.243), ((0, 0, 1.285), 0.324, 0.23)], M.trim_cloth(), "chest", 16, caps=False)
        sombrero(M.surface("felt", "#4b3425", 0.95, scale=8, vary=0.2, bump=0.3, wear=0.5), 0.33, 0.22)
        lathe([(0.325, 0.028), (0.342, 0.036), (0.34, 0.046), (0.32, 0.04)], M.gold(), "head", 20, (0, 0.006, 1.82))
        D.moustache(BLACK, 0.09, 0.015, 0.018)
        D.bandolier(M.leather("#33251c"), M.bronze("#d19a45"), 1, 8, (0.03, 0.03, 0.055), 1.12)
        tube([(0.21, 0.0, 1.06), (0.27, 0.16, 0.8), (0.29, 0.36, 0.62)], [0.03, 0.028, 0.02], M.steel(), "hips", 6)
        D.sabre(0.78, 0.13, 0.034)

    LQ.cavalry_moves(name, mount, rider)


ALL = D.region("mesoamerican", (scout, worker, warrior, spearman, swordsman, archer, pikeman, crossbowman, musketeer, rifleman, infantry, mechanized_infantry, horseman, knight, cavalry))
