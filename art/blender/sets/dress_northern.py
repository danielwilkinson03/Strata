"""Early soldiers in the dress of northern Europe, for England, France, Russia and America.

From the Middle Ages on, the soldiers in units_early_*.py and units_later*.py already wear the dress of Europe, so
only the earlier ones are here. Worked from museum pieces and old pictures, listed here once:
- Warrior and swordsman: https://www.worldhistory.org/Celtic_Warfare/ and
  https://en.wikipedia.org/wiki/Ancient_Celtic_warfare
- Spearman, with his hair in a knot: https://en.wikipedia.org/wiki/Suebian_knot
- Archer: https://en.wikipedia.org/wiki/English_longbow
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

SKIN = 2
FAIR, RED, BROWN = "#a8793f", "#8a4524", "#4a2f1b"


def checked(colour="#8d7a4e", second="#4f5a3c"):
    """Woollen cloth with a pattern of squares."""
    return M.surface(f"checked {colour}", colour, 0.92, pattern="windows", scale=6, second=second, vary=0.15, bump=0.2)


def torc():
    tube([(-0.05, -0.115, 1.5), (-0.095, -0.05, 1.515), (-0.08, 0.05, 1.53), (0, 0.085, 1.54), (0.08, 0.05, 1.53), (0.095, -0.05, 1.515), (0.05, -0.115, 1.5)], 0.018, M.gold(), "chest", 6)
    for k in (-1, 1):
        ball(0.028, (k * 0.045, -0.12, 1.5), M.gold(), "chest", 1)


def long_hair(colour):
    """Hair that falls to the shoulders."""
    loft([((0, 0.03, 1.86), 0.142, 0.14), ((0, 0.075, 1.72), 0.15, 0.1), ((0, 0.105, 1.58), 0.15, 0.075), ((0, 0.125, 1.46), 0.12, 0.05), ((0, 0.13, 1.42), 0.06, 0.03)], M.hair(colour), "head", 12)


def cloak(mat=None, length=0.5):
    """A thick cloak pinned at the right shoulder."""
    mat = mat or M.main_cloth()
    P.cloak(mat, length)
    loft([((0, 0.01, 1.39), 0.285, 0.2), ((0, 0.01, 1.47), 0.24, 0.175), ((0, 0.01, 1.53), 0.13, 0.125), ((0, 0.0, 1.57), 0.072, 0.078)], mat, ["chest"], 14, caps=False)
    ball((0.034, 0.02, 0.034), (-0.1, -0.185, 1.44), M.gold(), "chest", 1)


def long_shield(outline, spine=True):
    """A tall wooden shield with a rib down the middle and an iron boss."""
    c, stripe = D.tall_shield(outline, None, 0.35, M.leather("#5a3a22"), at=(0.0, -0.09, 0.0))
    if spine:
        tube([c + V((0, -0.02, outline[0][0] * 0.85)), c + V((0, -0.045, 0)), c + V((0, -0.02, outline[-1][0] * 0.85))], [0.01, 0.034, 0.01], M.trim_paint(), "tool.L", 7)
    ball((0.075, 0.055, 0.06), c + V((0, -0.045, 0)), M.iron("#8d949b"), "tool.L", 2)
    box((0.26, 0.018, 0.065), c + V((0, -0.028, 0)), M.iron("#8d949b"), "tool.L", 0.004)
    return c, stripe


def scout(name):
    P.body(SKIN, legs=M.linen("#6e6244"), boots=M.leather("#5a3a22"), sleeves=M.linen("#a39468"), hair=BROWN)
    E.tunic(M.linen("#a39468"), 0.66, 1.2, M.leather("#4b2f1c"))
    cloak(length=0.42)
    # A deep hood with its point hanging behind.
    hood = M.main_cloth()
    loft([((0, 0.05, 1.56), 0.15, 0.14), ((0, 0.045, 1.7), 0.158, 0.148), ((0, 0.03, 1.82), 0.156, 0.165), ((0, 0.03, 1.92), 0.115, 0.13), ((0, 0.05, 1.965), 0.03, 0.05)], hood, "head", 14)
    tube([(0, 0.1, 1.92), (0, 0.2, 1.84), (0, 0.24, 1.68)], [0.07, 0.05, 0.012], hood, "head", 7)
    ball((0.105, 0.1, 0.12), (0, -0.07, 1.72), M.skin(SKIN), "head", 2)
    loft([((0, -0.158, 1.755), 0.012, 0.01), ((0, -0.185, 1.715), 0.02, 0.018), ((0, -0.165, 1.69), 0.018, 0.012)], M.skin(SKIN), "head", 5)
    for k in (-1, 1):
        ball((0.018, 0.01, 0.014), (k * 0.045, -0.163, 1.75), E.dark(), "head", 1)
    D.leggings(M.linen("#cdbb95"))
    box((0.09, 0.2, 0.19), (0.23, 0.03, 0.98), M.leather("#8a5a30"), "hips", 0.03)
    tube([(0.12, 0.2, 0.98), (-0.14, 0.24, 1.56)], [0.03, 0.05], M.leather("#6d4528"), "chest", 7)
    E.spear(-0.85, 0.95, 0.24)
    F.scout_moves(name)


def worker(name):
    P.body(SKIN, legs=M.linen("#7f6b4b"), boots=M.leather("#5a3a22"), sleeves=M.main_cloth(), hair=FAIR)
    E.tunic(M.main_cloth(), 0.7, 1.2, M.leather("#4b2f1c"), 1.03)
    D.beard(FAIR)
    D.leggings(M.linen("#cdbb95"))
    # A linen cap under a shoulder hood, pushed back.
    E.bowl(M.linen("#efe6d2"), 1.79, 0.15, 0.166, 1.945)
    loft([((0, 0, 1.36), 0.28, 0.2), ((0, 0.01, 1.45), 0.235, 0.175), ((0, 0.02, 1.54), 0.135, 0.135), ((0, 0.02, 1.58), 0.09, 0.1)], M.trim_cloth(), "chest", 14, caps=False)
    ball((0.11, 0.07, 0.08), (0, 0.15, 1.54), M.trim_cloth(), "chest", 2)
    # A pickaxe, and firewood on the back.
    tube([R - UP * 0.2, R + UP * 0.62], [0.024, 0.021], M.wood("#8a6238"), "tool.R", 7)
    iron, top = M.iron("#7d8288"), R + UP * 0.6
    loft([(top + V((0, -0.36, -0.09)), 0.01, 0.012, (0, -1, -0.4)), (top + V((0, -0.18, 0.01)), 0.024, 0.03, (0, -1, -0.3)), (top, 0.036, 0.045, (0, -1, 0)), (top + V((0, 0.17, 0.01)), 0.03, 0.026, (0, -1, 0.3)), (top + V((0, 0.29, -0.05)), 0.052, 0.01, (0, -1, 0.4))], iron, "tool.R", 8, power=3)
    for i, (x, y) in enumerate(((-0.08, 0.2), (0.0, 0.19), (0.08, 0.2), (-0.04, 0.27), (0.04, 0.27))):
        tube([(x - 0.03, y, 1.06 + 0.02 * i), (x + 0.02, y, 1.6 - 0.02 * i)], 0.042, M.wood("#6b4a2c"), "chest", 6)
    tube([(-0.15, 0.22, 1.3), (0, 0.32, 1.3), (0.15, 0.22, 1.3)], 0.014, M.linen("#d2c092"), "chest", 5)
    F.worker_moves(name)


def warrior(name):
    P.body(SKIN, legs=checked(), boots=M.leather("#5a3a22"), bare_arms=True, girth=1.1, hair=RED)
    D.torso(SKIN, 1.06)
    D.baggy(checked(), 0.115, 0.7)
    long_hair(RED)
    D.moustache(RED, 0.09, 0.05, 0.02)
    torc()
    # A plaid thrown over one shoulder, a wide belt, and blue war paint.
    plaid = M.main_cloth()
    tube([(0.18, 0.03, 1.52), (0.13, -0.15, 1.42), (-0.03, -0.18, 1.25), (-0.17, -0.12, 1.08)], [0.075, 0.075, 0.07, 0.06], plaid, "chest", 8)
    tube([(0.18, 0.03, 1.52), (0.06, 0.17, 1.35), (-0.15, 0.12, 1.1)], [0.075, 0.07, 0.06], plaid, "chest", 8)
    D.kilt(plaid, 0.74, 1.05, 1.03)
    D.band(M.leather("#4b2f1c"), 1.04, 1.12, 1.17)
    ball((0.05, 0.02, 0.045), (0, -0.165, 1.08), M.bronze(), "hips", 1)
    woad = M.surface("woad", "#2f5a86", 0.7, pattern="plain")
    D.armlets(woad, 0.42, 0.5, wide=0.0855)
    D.armlets(woad, 0.58, 0.64, wide=0.081)
    D.armlets(M.bronze(), 0.7, 0.8, "fore", 0.056)
    # An axe with a bronze head, tied into a split handle.
    tube([R - UP * 0.18, R + UP * 0.5], [0.024, 0.026], M.wood(), "tool.R", 7)
    top = R + UP * 0.44
    plate([(-0.09, -0.02), (-0.09, 0.02), (0.05, 0.03), (0.15, 0.085), (0.18, 0.0), (0.15, -0.085), (0.05, -0.03)], 0.036, M.bronze("#c99a55"), "tool.R", top, (0, -1, 0), (0, 0, 1), 0.006)
    tube([top - UP * 0.05, top + UP * 0.05], 0.036, M.leather("#c0a070"), "tool.R", 7)
    long_shield(D.oval(0.44, 0.24))
    A.warrior_moves(name)


def spearman(name):
    P.body(SKIN, legs=M.linen("#7d6f50"), boots=M.leather("#5a3a22"), sleeves=M.linen("#b3a273"), hair=FAIR, girth=1.05)
    E.tunic(M.linen("#b3a273"), 0.7, 1.2, M.leather("#4b2f1c"))
    cloak(length=0.6)
    D.beard(FAIR, 0.05)
    # Hair combed to one side and tied in a knot over the temple.
    tube([(0.05, 0.12, 1.8), (-0.07, 0.1, 1.83), (-0.14, 0.03, 1.83)], [0.05, 0.05, 0.04], M.hair(FAIR), "head", 7)
    ball((0.06, 0.055, 0.055), (-0.16, -0.01, 1.85), M.hair(FAIR), "head", 2)
    tube([(-0.16, -0.03, 1.87), (-0.19, -0.02, 1.94), (-0.17, 0.02, 1.98)], [0.03, 0.022, 0.006], M.hair(FAIR), "head", 6)
    for s, _ in D.SIDES:
        for i in range(4):
            x = P.RIG[f"shin.{s}"][2][0]
            lathe([(0.074, 0), (0.08, 0.01), (0.074, 0.02)], M.leather("#33211a"), f"shin.{s}", 8, (x, 0.01, 0.14 + 0.07 * i), (0.2 * (-1) ** i, 0, 1))
    c, stripe = long_shield([(-0.44, 0.11), (-0.2, 0.24), (0.2, 0.24), (0.44, 0.11)], False)
    for z in (-0.27, 0.27):
        stripe([(z - 0.03, -0.18, 0.18), (z + 0.03, -0.18, 0.18)])
    E.spear(-0.9, 1.3, 0.32, M.iron("#9aa0a6"))
    F.spearman_moves(name)


def swordsman(name):
    mail, bronze = E.mail(), M.bronze()
    P.body(SKIN, legs=checked("#7d6a80", "#4a4256"), boots=M.leather("#5a3a22"), sleeves=M.main_cloth(), hair=FAIR, girth=1.07)
    D.baggy(checked("#7d6a80", "#4a4256"), 0.115, 0.7)
    E.tunic(M.main_cloth(), 0.64, 1.25, None, 1.02)
    # A long shirt of mail with doubled shoulders.
    E.tunic(mail, 0.78, 1.15, None, 1.1)
    loft([((0, 0, 1.38), 0.262, 0.182), ((0, 0, 1.46), 0.235, 0.165), ((0, 0, 1.53), 0.12, 0.12), ((0, 0, 1.55), 0.09, 0.09)], mail, "chest", 14, power=2.4)
    box((0.12, 0.02, 0.025), (0, -0.182, 1.41), bronze, "chest", 0.005)
    D.band(M.leather("#4b2f1c"), 1.03, 1.1, 1.24)
    P.cloak(M.main_cloth(), 0.6)
    long_hair(FAIR)
    D.moustache(FAIR, 0.09, 0.05, 0.02)
    torc()
    # A bronze helmet with a knob, a neck guard and hinged cheek pieces.
    E.bowl(bronze, 1.79, 0.156, 0.172, 1.97)
    E.brim(bronze, 1.8, 0.14, 0.185, 0.012, 0.014)
    plate([(-0.12, 0), (0.12, 0), (0.13, 0.08), (-0.13, 0.08)], 0.016, bronze, "head", (0, 0.15, 1.79), (1, 0, 0), (0, 0.8, -0.5), 0.004)
    E.cheeks(bronze, 1.63)
    ball(0.022, (0, 0.004, 1.985), bronze, "head", 1)
    E.plume([(0, 0.0, 1.99), (0, 0.03, 2.09), (0, 0.13, 2.09), (0, 0.22, 1.96), (0, 0.25, 1.8)], M.trim_cloth(), thick=0.045)
    long_shield(D.oval(0.5, 0.26, 8, 2.6))
    E.sword(0.8, 0.036, guard=0.06, hilt=bronze)
    F.swordsman_moves(name)


def archer(name):
    P.body(SKIN, legs=M.trim_cloth(), boots=M.leather("#5a3a22"), sleeves=M.linen("#a39468"), hair=BROWN)
    E.tunic(M.main_cloth(), 0.68, 1.25, M.leather("#4b2f1c"))
    # A hood that covers the shoulders, worn up.
    hood = M.main_cloth()
    loft([((0, 0, 1.34), 0.29, 0.2), ((0, 0.005, 1.44), 0.25, 0.18), ((0, 0.015, 1.54), 0.135, 0.13), ((0, 0.02, 1.58), 0.11, 0.115)], hood, "chest", 14, caps=False)
    loft([((0, 0.045, 1.56), 0.13, 0.125), ((0, 0.045, 1.7), 0.157, 0.148), ((0, 0.03, 1.82), 0.156, 0.165), ((0, 0.03, 1.92), 0.115, 0.13), ((0, 0.05, 1.965), 0.03, 0.05)], hood, "head", 14)
    tube([(0, 0.1, 1.92), (0, 0.19, 1.86), (0, 0.24, 1.74)], [0.07, 0.045, 0.01], hood, "head", 7)
    ball((0.105, 0.1, 0.12), (0, -0.07, 1.72), M.skin(SKIN), "head", 2)
    loft([((0, -0.158, 1.755), 0.012, 0.01), ((0, -0.185, 1.715), 0.02, 0.018), ((0, -0.165, 1.69), 0.018, 0.012)], M.skin(SKIN), "head", 5)
    for k in (-1, 1):
        ball((0.018, 0.01, 0.014), (k * 0.045, -0.163, 1.75), E.dark(), "head", 1)
    P.bracers(M.leather("#5a3018"))
    tube([(0.2, 0.0, 1.05), (0.25, 0.12, 0.78)], [0.03, 0.02], M.leather("#3f2616"), "hips", 6)
    D.bow_and_quiver(F)
    F.archer_moves(name)


def horseman(name):
    def mount():
        D.lead_horse(H, Q.blanket, "#8f8a82", "#4c4844", socks="#c9c4bb")

    def rider():
        P.body(SKIN, legs=checked(), boots=M.leather("#5a3a22"), sleeves=M.main_cloth(), hair=RED)
        D.baggy(checked(), 0.115, 0.6)
        E.tunic(M.main_cloth(), 0.72, 1.25)
        P.cuirass(E.mail(), girth=1.16)
        D.band(M.leather("#4b2f1c"), 1.05, 1.11, 1.22)
        cloak(length=0.8)
        long_hair(RED)
        D.moustache(RED, 0.09, 0.05, 0.02)
        torc()
        E.bowl(M.iron("#8d949b"), 1.79, 0.156, 0.172, 1.97)
        lathe([(0.155, 0), (0.167, 0.002), (0.162, 0.035)], M.bronze(), "head", 16, (0, 0.004, 1.795))
        for k in (-1, 1):
            D.feather((k * 0.13, 0.02, 1.87), (k * 0.6, 0.15, 1), 0.2, 0.03, M.trim_cloth())
        E.spear(-0.85, 1.35, 0.36, thick=0.022)

    Q.horseman_moves(name, mount, rider)


ALL = D.region("northern", (scout, worker, warrior, spearman, swordsman, archer, horseman))
