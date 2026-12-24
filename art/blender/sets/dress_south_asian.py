"""Soldiers in the dress of South and Southeast Asia, for the Mauryans and the Khmer.

Worked from museum pieces and old pictures, listed here once:
- Warrior, spearman, swordsman, archer and horseman: https://www.worldhistory.org/Indian_Warfare/
- Pikeman and crossbowman, after the Khmer soldiers carved at Angkor: https://en.wikipedia.org/wiki/Khmer_Empire
- Musketeer: https://en.wikipedia.org/wiki/Army_of_the_Mughal_Empire
- Rifleman: https://www.sikhmuseum.com/helmet/sikhs/infantry.html
- Infantry: https://en.wikipedia.org/wiki/Indian_Army_during_World_War_II
- Mechanized infantry, with a helmet worn over a head cloth: https://en.wikipedia.org/wiki/Patka
- Knight: https://en.wikipedia.org/wiki/Mail_and_plate_armour
- Cavalry: https://en.wikipedia.org/wiki/Sowar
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
from kit import V, ball, blob, box, custom, lathe, loft, plate, tube
from later_common import coat, flash_shape

BLACK = "#17100c"
SKIN = 1
WHITE = "#efe6d2"


def dhoti(mat=None, low=0.42):
    """A long cloth wrapped round the waist and drawn between the legs."""
    mat = mat or M.linen(WHITE)
    D.baggy(mat, 0.13, 0.15)
    D.kilt(mat, 0.72, 1.1)
    # The gathered end hangs over the front, and straight down below the wrap.
    n, rows = 5, 8
    across = [i / (n - 1) * 2 - 1 for i in range(n)]
    heights = [1.08 + (low - 1.08) * j / (rows - 1) for j in range(rows)]
    front = custom(
        [(u * (0.05 + 0.04 * min(1, (1.08 - z) / 0.3)), -0.15, z) for z in heights for u in across],
        [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(rows - 1) for i in range(n - 1)],
        mat, "hips", True, facing=(0, -1, 0),
    )
    D.over(front, (0, -1, 0), 0.03)
    corners = front.data.vertices
    for i in range(n, n * rows):
        corners[i].co.y = min(corners[i].co.y, corners[i - n].co.y)
    E.lined(front)


def ornaments():
    D.armlets(M.gold(), 0.42, 0.52)
    P.bracers(M.gold())
    D.necklace(M.gold(), 0.105, 9, 1.49)
    for k in (-1, 1):
        ball(0.022, (k * 0.13, -0.01, 1.68), M.gold(), "head", 1)


def bun_turban(mat):
    """The turban of the oldest Indian carvings, with a large knot at the front."""
    D.turban(mat, size=1.0, high=0.8, tail=False)
    ball((0.075, 0.07, 0.075), (0.03, -0.1, 1.98), mat, "head", 2)


def scout(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), bare_arms=True, hair=BLACK)
    D.torso(SKIN)
    dhoti()
    D.sandals(M.leather("#6a4527"))
    # A shawl folded over one shoulder, a turban and a bundle.
    tube([(0.17, 0.02, 1.52), (0.13, -0.14, 1.42), (-0.02, -0.17, 1.24), (-0.17, -0.09, 1.08), (-0.14, 0.12, 1.1), (0.06, 0.16, 1.34), (0.17, 0.04, 1.52)], 0.058, M.main_cloth(), "chest", 8)
    plate([(-0.09, 0), (0.09, 0), (0.12, -0.55), (-0.1, -0.5)], 0.024, M.main_cloth(), "chest", (0.17, 0.13, 1.5), up=(0, -0.12, 1), bevel=0)
    D.turban(M.main_cloth(), M.trim_cloth())
    D.band(M.trim_cloth(), 1.04, 1.1, 1.14)
    ball((0.12, 0.1, 0.1), (0, 0.23, 1.28), M.trim_cloth(), "chest", 2)
    E.spear(-0.85, 0.95, 0.24)
    F.scout_moves(name)


def worker(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), bare_arms=True, hair=BLACK)
    D.torso(SKIN)
    dhoti(M.main_cloth(), 0.6)
    D.band(M.trim_cloth(), 1.04, 1.1, 1.14)
    D.turban(M.linen(WHITE), high=0.7)
    D.moustache(BLACK, 0.065)
    # A broad hoe, and a load of earth in a basket.
    tube([R - UP * 0.2, R + UP * 0.62], [0.024, 0.022], M.wood("#8a6238"), "tool.R", 7)
    top = R + UP * 0.58
    box((0.05, 0.09, 0.06), top, M.iron("#7d8288"), "tool.R", 0.01)
    plate([(-0.09, 0), (0.09, 0), (0.1, 0.25), (-0.1, 0.25)], 0.02, M.iron("#7d8288"), "tool.R", top + V((0, -0.04, 0)), up=(0, -1, -0.42), bevel=0.005)
    basket = M.surface("basket", "#a87f45", 0.9, pattern="weave", scale=5, bump=0.9)
    D.strap([(0.12, 0.13, 1.4), (0.15, 0.0, 1.5), (0.1, -0.14, 1.42), (-0.05, -0.16, 1.26), (-0.17, -0.03, 1.13), (-0.1, 0.13, 1.14)], 0.018, basket)
    lathe([(0, 0), (0.12, 0.01), (0.19, 0.2), (0.2, 0.2), (0.2, 0.23), (0.16, 0.23), (0.13, 0.14), (0, 0.14)], basket, "chest", 12, (0, 0.28, 1.14))
    blob((0.15, 0.15, 0.09), (0, 0.28, 1.35), M.surface("earth", "#7d5234", 0.95, scale=4), "chest", 2, 0.35, 2.2, 3)
    F.worker_moves(name)


def warrior(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), bare_arms=True, girth=1.08, hair=BLACK)
    D.torso(SKIN, 1.04)
    dhoti(M.main_cloth(), 0.5)
    D.band(M.trim_cloth(), 1.03, 1.11, 1.16)
    ornaments()
    # Long hair tied up, a headband and a moustache.
    D.topknot(BLACK, at=(0.0, 0.06, 1.95), size=0.06)
    D.headband(M.trim_cloth(), 1.8, 0.035, False)
    D.moustache(BLACK, 0.075, -0.005)

    def head(at):
        ball((0.095, 0.095, 0.1), at + UP * 0.05, M.bronze("#c99a55"), "tool.R", 2)
        for x, y in D.spin(8):
            tube([at + V((x * 0.03, y * 0.03, -0.045)), at + V((x * 0.1, y * 0.1, 0.05)), at + V((x * 0.03, y * 0.03, 0.15))], 0.016, M.bronze(), "tool.R", 4)
        lathe([(0.03, 0), (0.0, 0.07)], M.bronze(), "tool.R", 7, at + UP * 0.14)

    D.mace(head, 0.42)
    c = D.round_shield(0.35, D.hide("#8a5a34"), 4, M.leather("#4b2f1c"), dome=1.2)
    lathe([(0.0, 0.105), (0.05, 0.1), (0.09, 0.075)], M.main_paint(), "tool.L", 16, c, (0, -1, 0))
    A.warrior_moves(name)


def spearman(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), sleeves=M.main_cloth(), hair=BLACK, girth=1.03)
    E.tunic(M.main_cloth(), 0.8, 1.2)
    dhoti()
    D.sandals(M.leather("#6a4527"))
    # Cloth bands wound across the chest and waist, as the only armour.
    for k in (-1, 1):
        tube([(k * 0.16, -0.04, 1.51), (k * 0.09, -0.155, 1.39), (-k * 0.03, -0.175, 1.26), (-k * 0.15, -0.125, 1.12)], 0.034, M.trim_cloth(), "chest", 6)
    D.band(M.trim_cloth(), 1.03, 1.14, 1.14)
    bun_turban(M.linen(WHITE))
    D.moustache(BLACK, 0.07)
    # A bell-shaped shield as tall as the chest, of ox hide.
    c, stripe = D.tall_shield([(-0.5, 0.25), (-0.25, 0.225), (0.05, 0.215), (0.28, 0.2), (0.42, 0.14), (0.48, 0.04)], D.hide("#c9a06a"), 0.45, M.leather("#5a3018"), at=(0.0, -0.09, 0.03))
    stripe([(-0.47, -0.23, 0.23), (-0.33, -0.215, 0.215)], M.main_paint())
    stripe([(0.1, -0.19, 0.19), (0.24, -0.18, 0.18)], M.main_paint())
    lathe([(0, 0.03), (0.09, 0.022), (0.1, 0)], M.trim_paint(), "tool.L", 16, c + V((0, -0.018, -0.1)), (0, -1, 0))
    ball((0.045, 0.03, 0.045), c + V((0, -0.05, -0.1)), M.bronze(), "tool.L", 1)
    E.spear(-0.9, 1.3, 0.34, M.iron("#9aa0a6"))
    F.spearman_moves(name)


def swordsman(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.leather("#6a4527"), sleeves=E.quilt("#e0cfa6"), hair=BLACK, girth=1.05)
    E.tunic(M.main_cloth(), 0.6, 1.3, None, 1.04)
    P.cuirass(E.quilt("#e0cfa6"), girth=1.2)
    for z in (1.16, 1.27, 1.38):
        D.band(M.trim_cloth(), z, z + 0.028, 1.27)
    D.band(M.main_cloth(), 1.03, 1.12, 1.26)
    D.apron(M.trim_cloth(), 0.36, 0.06, 1.06, -0.19)
    D.turban(M.main_cloth(), M.trim_cloth(), 1.1, 1.1)
    # The end of the turban is brought under the chin.
    tube([(-0.14, -0.02, 1.8), (-0.12, -0.08, 1.64), (0, -0.115, 1.565), (0.12, -0.08, 1.64), (0.14, -0.02, 1.8)], 0.028, M.main_cloth(), "head", 6)
    D.moustache(BLACK, 0.08, -0.005)
    c, stripe = D.tall_shield([(-0.42, 0.24), (0, 0.25), (0.42, 0.24)], D.hide("#7a4a2c"), 0.5, M.bronze(), at=(0.0, -0.1, 0.0))
    stripe([(z, -0.12, 0.12) for z in (-0.38, 0, 0.38)], M.main_paint())
    for z in (-0.25, 0, 0.25):
        lathe([(0, 0.045), (0.035, 0.035), (0.05, 0)], M.bronze(), "tool.L", 10, c + V((0, -0.025, z)), (0, -1, 0))
    # A broad straight sword that widens towards its blunt end.
    D.blade([(0.032, 0.08), (0.036, 0.4), (0.058, 0.72), (0.03, 0.8)], [(-0.032, 0.08), (-0.036, 0.4), (-0.058, 0.72), (-0.03, 0.8)], guard=0.07)
    F.swordsman_moves(name)


def archer(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), bare_arms=True, hair=BLACK)
    D.torso(SKIN)
    dhoti(M.main_cloth(), 0.5)
    D.sandals(M.leather("#6a4527"))
    ornaments()
    D.band(M.trim_cloth(), 1.04, 1.12, 1.16)
    tube([(0.17, 0.02, 1.52), (0.12, -0.14, 1.41), (-0.02, -0.165, 1.25), (-0.16, -0.1, 1.09)], 0.034, M.trim_cloth(), "chest", 7)
    bun_turban(M.main_cloth())
    D.moustache(BLACK, 0.065)
    D.bow_and_quiver(F)
    F.archer_moves(name)


def khmer_hair():
    """Hair cut short all round, with a band of cloth and a flower ornament."""
    D.headband(M.trim_cloth(), 1.81, 0.03, False)
    for x in (-0.07, 0, 0.07):
        ball((0.02, 0.012, 0.024), (x, -0.16 + abs(x) * 0.3, 1.86), M.gold(), "head", 1)


def pikeman(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), sleeves=M.main_cloth(), hair=BLACK, girth=1.06)
    # A short flowered jacket, a loincloth with long ends, and rope wound round the chest.
    E.tunic(M.main_cloth(), 0.92, 1.1, None, 1.05)
    dhoti(M.trim_cloth(), 0.55)
    for i in range(3):
        D.band(M.linen("#d9c391"), 1.16 + i * 0.07, 1.195 + i * 0.07, 1.16)
    for x, z in ((-0.13, 1.4), (0.13, 1.4), (-0.06, 1.42), (0.06, 1.42)):
        plate(E.star(0.028, 5, 0.5), 0.014, M.gold(), "chest", (x, -0.158 + abs(x) * 0.25, z), bevel=0)
    D.band(M.main_cloth(), 1.04, 1.13, 1.2)
    for k in (-1, 1):
        plate([(-0.05, 0), (0.05, 0), (0.08, -0.4), (0, -0.36), (-0.06, -0.42)], 0.02, M.main_cloth(), "hips", (k * 0.12, 0.165, 1.08), up=(0, -0.2, 1), bevel=0)
    khmer_hair()
    D.armlets(M.gold(), 0.75, 0.84, "fore", 0.055)
    # The curved shield, slung on the back while both hands hold the spear.
    lathe([(0, 0.09), (0.1, 0.08), (0.24, 0.03), (0.29, 0), (0, 0.02)], M.main_paint(), "chest", 20, (0, 0.18, 1.3), (0, 1, 0))
    lathe([(0.17, 0.062), (0.22, 0.045)], M.trim_paint(), "chest", 20, (0, 0.186, 1.3), (0, 1, 0))
    plate(E.star(0.09, 8), 0.025, M.gold(), "chest", (0, 0.275, 1.3), bevel=0)
    E.spear(-1.0, 2.0, 0.36, M.steel("#c3cad1"), thick=0.022)
    D.tassel(1.93)
    F.pikeman_moves(name)


def crossbowman(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), sleeves=M.main_cloth(), hair=BLACK)
    E.tunic(M.main_cloth(), 0.92, 1.1, None, 1.03)
    dhoti(M.linen(WHITE), 0.6)
    D.sandals(M.leather("#6a4527"))
    P.cuirass(M.leather("#8a5a34"), girth=1.13)
    D.band(M.trim_cloth(), 1.04, 1.13, 1.18)
    D.apron(M.trim_cloth(), 0.42, 0.05, 1.06, -0.18)
    # A lacquered helmet with a tiered top, like a small temple tower.
    red = M.surface("lacquer", "#7a2418", 0.35, 0.1, scale=5, vary=0.15, bump=0.08, wear=0.6)
    lathe([(0.158, 0), (0.156, 0.06), (0.13, 0.115), (0.1, 0.12), (0.095, 0.16), (0.068, 0.165), (0.062, 0.2), (0.036, 0.205), (0.0, 0.29)], red, "head", 16, (0, 0.004, 1.8))
    lathe([(0.155, -0.01), (0.17, -0.006), (0.168, 0.03), (0.155, 0.034)], M.gold(), "head", 16, (0, 0.004, 1.8))
    box((0.1, 0.09, 0.22), (-0.2, -0.05, 0.96), M.leather("#6d4528"), "hips", 0.015, (0, 0, 20))
    for x in (-0.03, 0.0, 0.03):
        box((0.018, 0.03, 0.09), (-0.2 + x, -0.05 - x * 0.4, 1.1), M.trim_cloth(), "hips", 0)
    F.crossbow()
    F.crossbowman_moves(name)


def musketeer(name):
    P.body(SKIN, legs=M.linen("#d9a24a"), boots=M.leather("#a8482f"), sleeves=M.main_cloth(), hair=BLACK)
    # The long coat, crossed over the chest and full in the skirt, with a rich sash and a flat turban.
    E.tunic(M.main_cloth(), 0.4, 1.5, None, 1.02)
    D.crossed_collar(M.trim_cloth(), 1.02)
    D.hem(M.trim_cloth(), 0.4, 0.46, 1.36, 1.02, 1.08)
    D.band(M.trim_cloth(), 1.03, 1.12, 1.15)
    D.apron(M.trim_cloth(), 0.48, 0.05, 1.06)
    D.turban(M.linen("#f1e3c0"), M.trim_cloth(), 1.05, 0.6)
    D.ring(M.gold(), 1.86, 0.182, 0.014, (-6, 12, 0))
    D.feather((0.05, -0.13, 1.9), (0.1, 0.15, 1), 0.2, 0.028, M.trim_cloth())
    D.moustache(BLACK, 0.085, -0.005)
    tube([(0.2, 0.0, 1.05), (0.28, 0.16, 0.85), (0.24, 0.36, 0.76)], [0.03, 0.03, 0.02], M.leather("#8a2f22"), "hips", 6)
    lathe([(0, 0.05), (0.1, 0.045), (0.2, 0.02), (0.22, 0), (0, 0)], M.surface("black hide", "#241c18", 0.4, scale=4), "chest", 18, (0, 0.17, 1.3), (0, 1, 0))
    for x, z in D.spin(4, 0.785):
        ball((0.026, 0.02, 0.026), (x * 0.1, 0.225, 1.3 + z * 0.1), M.gold(), "chest", 1)
    tube([(-0.2, -0.02, 1.02), (-0.27, -0.05, 0.92), (-0.25, -0.12, 0.84)], [0.045, 0.036, 0.012], M.surface("horn", "#e6dcc3", 0.4), "hips", 7)
    F.musket()
    F.burst(R + V((0, -0.035, 0.98)), "flash")
    F.musketeer_moves(name)


def rifleman(name):
    black = M.leather("#26201d")
    P.body(SKIN, legs=M.linen(WHITE), boots=black, sleeves=M.main_cloth(), hair=BLACK)
    coat(M.main_cloth(), 0.78, 1.3, black, 1.03, M.trim_cloth())
    D.beard(BLACK, 0.03)
    D.turban(M.main_cloth(), M.trim_cloth(), 1.12, 1.1)
    D.ring(M.trim_cloth(), 1.865, 0.172, 0.018, (-6, -9, 0))
    # Dark crossed belts, lapels and cuffs, in the French style.
    for s, k in D.SIDES:
        tube([(k * 0.15, 0.03, 1.525), (k * 0.135, -0.135, 1.44), (k * 0.09, -0.172, 1.35), (0, -0.174, 1.23), (-k * 0.1, -0.13, 1.12)], 0.027, black, "chest", 5)
        box((0.13, 0.1, 0.03), (k * 0.215, 0, 1.522), M.trim_cloth(), "chest", 0.01, (0, k * 18, 0))
        a, b = V(P.RIG[f"fore.{s}"][1]), V(P.RIG[f"fore.{s}"][2])
        tube([a.lerp(b, 0.62), a.lerp(b, 0.86)], [0.06, 0.056], M.trim_cloth(), f"fore.{s}", 8)
    for i in range(4):
        ball(0.013, (0, -0.172, 1.42 - 0.05 * i), M.gold(), "chest", 1)
    lathe([(0, 0.012), (0.034, 0.01), (0.036, 0)], M.gold(), "chest", 10, (0, -0.19, 1.24), (0, -1, 0))
    S.pouch((0.13, 0.07, 0.11), (-0.12, -0.15, 1.05), black)
    box((0.31, 0.15, 0.3), (0, 0.205, 1.32), M.leather("#4b2f1c"), "chest", 0.025)
    tube([(-0.2, 0.2, 1.52), (0.2, 0.2, 1.52)], 0.068, M.linen("#9d9a8c"), "chest", 9)
    S.long_rifle()
    flash_shape(0.8)
    S.rifleman_moves(name)


def infantry(name):
    khaki, straps = M.linen("#a8976a"), M.linen("#b5a67c")
    P.body(SKIN, legs=M.skin(SKIN), boots=M.leather("#4a2f1d"), sleeves=S.wool(), hair=BLACK, girth=1.04)
    coat(S.wool(), 0.84, 1.3, straps, 1.05, S.wool())
    D.beard(BLACK)
    D.turban(khaki, M.trim_cloth(), 1.12, 1.1)
    # Wide shorts, long socks and short leggings.
    for s, _ in D.SIDES:
        a, b = V(P.RIG[f"thigh.{s}"][1]), V(P.RIG[f"thigh.{s}"][2])
        tube([a.lerp(b, 0.05), a.lerp(b, 0.5), a.lerp(b, 0.82)], [0.118, 0.132, 0.138], khaki, f"thigh.{s}", 10)
    D.leggings(M.linen("#8d8468"), 0.7, 0.2, 0.08)
    D.leggings(straps, 0.95, 0.68, 0.079)
    for k in (-1, 1):
        tube([(k * 0.13, 0.12, 1.47), (k * 0.14, 0.02, 1.535), (k * 0.13, -0.145, 1.44), (k * 0.12, -0.165, 1.32), (k * 0.11, -0.145, 1.12)], 0.024, straps, "chest", 5)
        S.pouch((0.13, 0.07, 0.14), (k * 0.11, -0.16, 1.14), straps, "chest")
    D.pack(khaki, M.linen("#7c7a5e"))
    D.armlets(M.trim_cloth(), 0.45, 0.7, wide=0.082)
    S.service_rifle()
    flash_shape(0.8)
    S.infantry_moves(name)


def mechanized_infantry(name):
    vest, black = M.linen("#7d7a56"), S.dark("#25272a")
    P.body(SKIN, legs=S.camouflage(), boots=M.leather("#4a3a2a"), sleeves=S.camouflage(), girth=1.06, hair=BLACK)
    coat(S.camouflage(), 0.88, 1.2, vest, 1.04, vest)
    D.beard(BLACK)
    # A close head cloth, with the armoured band that goes round it.
    ball((0.146, 0.162, 0.1), (0, 0.008, 1.885), M.trim_cloth(), "head", 2)
    ball((0.055, 0.055, 0.045), (0, -0.05, 1.985), M.trim_cloth(), "head", 2)
    lathe([(0.168, -0.02), (0.176, -0.015), (0.172, 0.095), (0.163, 0.1), (0.16, 0.04), (0.168, -0.02)], S.camouflage(), "head", 16, (0, 0.006, 1.81))
    tube([(-0.16, -0.01, 1.8), (-0.11, -0.085, 1.65), (0, -0.12, 1.58), (0.11, -0.085, 1.65), (0.16, -0.01, 1.8)], 0.012, black, "head", 4)
    D.body_armour(vest, black)
    P.shoulders(S.camouflage(), 1.0)
    D.curved_rifle("#3a3d36")
    flash_shape(0.75)
    S.modern_infantry_moves(name)


def horseman(name):
    def mount():
        D.lead_horse(H, Q.blanket, "#7a4a2b", "#1b120d", socks="#d9cfc0")

    def rider():
        P.body(SKIN, legs=M.linen(WHITE), boots=M.leather("#6a4527"), sleeves=M.main_cloth(), hair=BLACK)
        E.tunic(M.main_cloth(), 0.76, 1.25)
        D.baggy(M.linen(WHITE), 0.125, 0.5)
        P.cuirass(E.quilt("#e0cfa6"), girth=1.13)
        D.band(M.trim_cloth(), 1.05, 1.13, 1.2)
        D.necklace(M.gold(), 0.11, 9, 1.5)
        bun_turban(M.main_cloth())
        D.moustache(BLACK, 0.075)
        # The small round shield of a rider, on the back, and a second lance.
        lathe([(0, 0.08), (0.1, 0.07), (0.2, 0.02), (0.21, 0), (0, 0.01)], D.hide("#7a4a2c"), "chest", 18, (0, 0.17, 1.28), (0, 1, 0))
        lathe([(0.1, 0.075), (0.15, 0.052)], M.trim_paint(), "chest", 18, (0, 0.176, 1.28), (0, 1, 0))
        E.spear(-0.85, 1.35, 0.3, thick=0.022)
        D.tassel(1.28)

    Q.horseman_moves(name, mount, rider)


def knight(name):
    def mount():
        D.armoured_horse(H, Q.blanket, D.scale_armour("#9ba2aa", 0.9, 0.38, "#5a4a3a", 5), "#4c3527", "#17100c", face=M.steel())

    def rider():
        steel, mail = M.steel(), E.mail()
        P.body(SKIN, legs=mail, boots=M.leather("#8a2f22"), sleeves=mail, hair=BLACK, girth=1.08)
        E.tunic(M.main_cloth(), 0.72, 1.35, None, 1.06)
        P.cuirass(mail, girth=1.2)
        # Four steel plates strapped over mail, the front one with a gold edge.
        plate([(-0.11, -0.12), (0.11, -0.12), (0.12, 0.08), (0.06, 0.13), (-0.06, 0.13), (-0.12, 0.08)], 0.03, steel, "chest", (0, -0.2, 1.29), bevel=0.008)
        plate([(-0.045, -0.05), (0.045, -0.05), (0.045, 0.05), (0, 0.075), (-0.045, 0.05)], 0.044, M.gold(), "chest", (0, -0.2, 1.29), bevel=0)
        P.shoulders(mail, 1.1)
        P.bracers(steel)
        D.band(M.trim_cloth(), 1.04, 1.12, 1.28)
        D.apron(M.trim_cloth(), 0.3, 0.05, 1.06, -0.19)
        D.pointed_helmet(steel, 0.19, M.gold(), 0.09)
        D.nasal(M.gold())
        D.curtain(mail, 1.48, 52, 0.215, 1.8)
        for k in (-1, 1):
            E.plume([(k * 0.08, -0.12, 1.86), (k * 0.1, -0.12, 2.0), (k * 0.12, -0.07, 2.09)], M.trim_cloth(), thick=0.03)
        D.moustache(BLACK, 0.08)
        D.round_shield(0.3, M.main_paint(), 4, M.gold(), M.gold(), dome=1.3)
        D.lance(1.75)

    Q.knight_moves(name, mount, rider)


def cavalry(name):
    def mount():
        D.lead_horse(H, Q.blanket, "#3f2a1e", "#120d0a", back=0.6, blaze=True)

    def rider():
        black = M.leather("#26201d")
        P.body(SKIN, legs=M.linen(WHITE), boots=black, sleeves=M.main_cloth(), hair=BLACK)
        # A long coat with a plastron, a sash, and a tall turban with a fan.
        coat(M.main_cloth(), 0.7, 1.35, None, 1.04, M.trim_cloth())
        plate([(-0.07, 0), (0.07, 0), (0.1, 0.3), (-0.1, 0.3)], 0.022, M.trim_cloth(), "chest", (0, -0.17, 1.13), up=(0, 0.03, 1), bevel=0)
        D.band(M.trim_cloth(), 1.03, 1.13, 1.14)
        D.beard(BLACK)
        D.turban(M.main_cloth(), M.trim_cloth(), 1.1, 1.25)
        for x in (-0.05, 0, 0.05):
            D.feather((x * 0.6, 0, 1.98), (x * 5, 0, 1), 0.13, 0.028, M.trim_cloth())
        for _, k in D.SIDES:
            box((0.14, 0.12, 0.03), (k * 0.22, 0, 1.525), E.mail(), "chest", 0.01, (0, k * 18, 0))
        tube([(0.14, 0.1, 1.5), (0.0, 0.158, 1.33), (-0.15, 0.1, 1.14)], 0.026, black, "chest", 5)
        tube([(0.15, -0.05, 1.5), (0.0, -0.19, 1.3), (-0.15, -0.12, 1.12)], 0.026, black, "chest", 5)
        tube([(0.21, 0.0, 1.06), (0.27, 0.16, 0.8), (0.29, 0.36, 0.62)], [0.03, 0.028, 0.02], black, "hips", 6)
        D.sabre(0.78, 0.2, 0.034)

    LQ.cavalry_moves(name, mount, rider)


ALL = D.region("south-asian", (scout, worker, warrior, spearman, swordsman, archer, pikeman, crossbowman, musketeer, rifleman, infantry, mechanized_infantry, horseman, knight, cavalry))
