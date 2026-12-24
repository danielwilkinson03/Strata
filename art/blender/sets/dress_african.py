"""Soldiers in the dress of Africa south of the Sahara, for Mali and Ethiopia.

Worked from museum pieces and old pictures, listed here once:
- Spearman, archer, pikeman and crossbowman of the Mali Empire, with reed shields and leather helmets:
  https://en.wikipedia.org/wiki/Military_history_of_the_Mali_Empire
- Swordsman, with an Ethiopian sword and shield: https://en.wikipedia.org/wiki/Shotel
- Musketeer, in a war shirt hung with amulets: https://dia.org/collection/war-tunic-batakari-95080
- Rifleman and cavalry of the 1890s: https://en.wikipedia.org/wiki/Battle_of_Adwa and
  https://en.wikipedia.org/wiki/Shamma
- Infantry: https://en.wikipedia.org/wiki/Army_of_the_Ethiopian_Empire
- Knight, on a horse in quilted armour: https://en.wikipedia.org/wiki/Gambeson and
  https://trc-leiden.nl/trc-needles/regional-traditions/sub-saharan-africa/african-quilted-armour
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

BLACK = "#120d0a"
SKIN = 3
WHITE = "#efe8d8"


def reeds():
    return M.surface("reeds", "#c9a45c", 0.9, pattern="thatch", scale=9, vary=0.3, bump=0.9)


def patchwork():
    """Quilted cloth sewn from many triangles."""
    return M.surface("patchwork", "#d8c9a4", 0.92, pattern="windows", scale=2.2, second="#9a3f2c", vary=0.35, bump=0.7, wear=0.2)


def mane(colour="#bd8a4c"):
    """A lion's mane worn round the head, as brave men did in Ethiopia."""
    fur = M.surface(f"mane {colour}", colour, 0.95, pattern="thatch", scale=8, vary=0.45, bump=1.0, wear=0.6)
    blob((0.235, 0.215, 0.14), (0, 0.045, 1.915), fur, "head", 3, 0.9, 5.0, 4)
    blob((0.225, 0.14, 0.2), (0, 0.13, 1.74), fur, "head", 3, 0.9, 5.0, 9)
    D.headband(M.trim_cloth(), 1.805, 0.04, False)


def leather_cap(mat=None):
    """A close leather helmet with a ridge and amulets sewn on."""
    mat = mat or M.leather("#6b3f24")
    E.bowl(mat, 1.79, 0.153, 0.169, 1.96)
    D.headband(M.trim_cloth(), 1.79, 0.035, False)
    tube([(0, -0.16, 1.86), (0, -0.09, 1.945), (0, 0.0, 1.97), (0, 0.1, 1.945), (0, 0.165, 1.86)], 0.018, mat, "head", 6)
    for x, y in D.spin(6, 0.5):
        box((0.03, 0.03, 0.035), (x * 0.143, y * 0.155, 1.875), M.leather("#b5803c"), "head", 0.006)


def scout(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), bare_arms=True, hair=BLACK)
    D.torso(SKIN)
    D.kilt(M.main_cloth(), 0.6, 1.15)
    D.shawl(M.main_cloth(), 0.72)
    D.sandals(M.leather("#6a4527"))
    # A pointed hat of straw and leather, and a gourd.
    D.cone_hat(E.straw(), 0.27, 0.21, band_=M.trim_cloth())
    lathe([(0.075, 0.13), (0.06, 0.19), (0.02, 0.235), (0, 0.24)], M.leather("#7a3423"), "head", 12, (0, 0.004, 1.815))
    ball((0.07, 0.065, 0.075), (0.23, 0.0, 0.93), M.leather("#b5803c"), "hips", 2)
    tube([(0.23, 0.0, 0.98), (0.225, 0.0, 1.06)], [0.03, 0.02], M.leather("#b5803c"), "hips", 6)
    D.necklace(M.trim_paint())
    E.spear(-0.85, 0.95, 0.28)
    F.scout_moves(name)


def worker(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), sleeves=M.main_cloth(), hair=BLACK)
    E.tunic(M.main_cloth(), 0.66, 1.3, None, 1.06)
    D.wide_sleeves(M.main_cloth(), 0.2, 0.1)
    loft([((0, 0, 0.67), 0.276, 0.23), ((0, 0, 0.72), 0.27, 0.225)], M.trim_cloth(), ["thigh.R", "thigh.L", "hips"], 18, caps=False)
    E.collar(M.trim_cloth(), 0.15, 1.48)
    D.sandals(M.leather("#6a4527"))
    E.bowl(M.trim_cloth(), 1.81, 0.149, 0.165, 1.965)
    # A short-handled hoe with a broad iron blade, and a basket.
    tube([R - UP * 0.2, R + UP * 0.5, R + UP * 0.62 + V((0, -0.06, 0))], [0.024, 0.026, 0.03], M.wood("#8a6238"), "tool.R", 7)
    plate([(-0.04, 0), (0.04, 0), (0.12, 0.16), (0.07, 0.3), (-0.07, 0.3), (-0.12, 0.16)], 0.02, M.iron("#7d8288"), "tool.R", R + UP * 0.61 + V((0, -0.05, 0)), up=(0, -1, -0.6), bevel=0.005)
    D.strap([(0.12, 0.13, 1.4), (0.15, 0.0, 1.5), (0.1, -0.14, 1.42), (-0.05, -0.16, 1.26), (-0.17, -0.03, 1.13), (-0.1, 0.13, 1.14)], 0.018, M.leather("#6a4527"))
    lathe([(0, 0), (0.13, 0.02), (0.19, 0.26), (0.2, 0.26), (0.2, 0.29), (0.16, 0.29), (0.14, 0.19), (0, 0.19)], reeds(), "chest", 12, (0, 0.29, 1.1))
    ball((0.15, 0.15, 0.07), (0, 0.29, 1.34), M.surface("grain", "#d9b24c", 0.9, pattern="hammered", scale=9), "chest", 2)
    F.worker_moves(name)


def warrior(name):
    P.body(SKIN, legs=M.skin(SKIN), boots=M.skin(SKIN), bare_arms=True, girth=1.08, hair=BLACK)
    D.torso(SKIN, 1.04)
    D.kilt(M.main_cloth(), 0.62, 1.2)
    hide = D.hide("#c79a55", "#5a3a20")
    D.strips(hide, 9, 1.09, 0.26, 0.06, 0.32, 1.05)
    D.band(M.trim_cloth(), 1.05, 1.11, 1.2)
    # A leopard skin over one shoulder, beads, and feathers in a headband.
    tube([(0.2, 0.05, 1.5), (0.12, -0.14, 1.41), (-0.03, -0.165, 1.27), (-0.16, -0.1, 1.12)], [0.08, 0.075, 0.07, 0.05], hide, "chest", 8)
    tube([(0.2, 0.05, 1.5), (0.06, 0.15, 1.35), (-0.14, 0.12, 1.12)], [0.08, 0.075, 0.05], hide, "chest", 8)
    D.necklace(M.trim_paint(), 0.11, 9, 1.5)
    D.headband(M.trim_cloth(), 1.8, 0.035, False)
    for x in (-0.05, 0.05):
        D.feather((x, 0.13, 1.84), (x * 3, 0.5, 1), 0.26, 0.034, M.main_cloth(), M.linen(WHITE))
    D.armlets(M.bronze(), 0.4, 0.5)
    for s, _ in D.SIDES:
        x = P.RIG[f"shin.{s}"][2][0]
        lathe([(0.075, 0), (0.1, 0.02), (0.075, 0.05)], reeds(), f"shin.{s}", 9, (x, 0.012, 0.36))
    D.mace(lambda at: (ball((0.075, 0.075, 0.085), at + UP * 0.03, M.wood("#4a2c1a"), "tool.R", 2), lathe([(0.03, 0), (0.036, 0.01), (0.03, 0.03)], M.bronze(), "tool.R", 8, at - UP * 0.08)), 0.42)
    c, stripe = D.tall_shield(D.oval(0.44, 0.27), D.hide("#9a6238"), 0.4, M.leather("#4b2f1c"), at=(0.02, -0.09, 0.0))
    stripe([(z, -0.06, 0.06) for z in (-0.4, 0, 0.4)], M.main_paint())
    for z in (-0.2, 0.2):
        stripe([(z - 0.03, -0.2, 0.2), (z + 0.03, -0.2, 0.2)])
    tube([c + V((0, -0.03, -0.5)), c + V((0, -0.05, 0)), c + V((0, -0.03, 0.5))], [0.012, 0.022, 0.012], M.wood(), "tool.L", 6)
    A.warrior_moves(name)


def spearman(name):
    P.body(SKIN, legs=M.linen("#c98f4a"), boots=M.skin(SKIN), bare_arms=True, hair=BLACK, girth=1.05)
    E.tunic(M.main_cloth(), 0.68, 1.35, None, 1.05)
    D.baggy(M.linen("#d8c9a4"), 0.14, 0.2)
    D.sandals(M.leather("#6a4527"))
    E.collar(M.trim_cloth(), 0.16, 1.47)
    D.band(M.leather("#6a3a20"), 1.04, 1.11, 1.18)
    for x in (-0.1, 0.0, 0.1):
        box((0.055, 0.03, 0.06), (x, -0.165, 1.3 - abs(x) * 0.3), M.leather("#8a5a30"), "chest", 0.008)
    leather_cap()
    D.armlets(M.bronze(), 0.45, 0.55)
    # A tall shield woven from reeds.
    c, stripe = D.tall_shield(D.oval(0.48, 0.26, 8, 3), reeds(), 0.4, M.leather("#5a3018"), at=(0.0, -0.09, 0.02))
    for z in (-0.3, 0.0, 0.3):
        stripe([(z - 0.055, -0.22, 0.22), (z + 0.055, -0.22, 0.22)], M.main_paint())
    stripe([(z, -0.025, 0.025) for z in (-0.44, 0, 0.44)])
    E.spear(-0.9, 1.3, 0.4, M.iron("#9aa0a6"))
    F.spearman_moves(name)


def swordsman(name):
    P.body(SKIN, legs=M.linen(WHITE), boots=M.skin(SKIN), sleeves=M.linen(WHITE), hair=BLACK, girth=1.04)
    D.beard(BLACK)
    E.tunic(M.linen(WHITE), 0.95, 1.0)
    D.shawl(M.main_cloth(), 0.7)
    D.band(M.trim_cloth(), 1.03, 1.1, 1.32)
    D.sandals(M.leather("#6a4527"))
    mane()
    # A round hide shield, dented into a pattern and covered with metal bosses.
    c = D.round_shield(0.35, D.hide("#6b3a24"), 0, M.leather("#3f2616"), stripe=False, dome=1.6)
    lathe([(0.2, 0.082), (0.255, 0.065)], M.main_paint(), "tool.L", 22, c, (0, -1, 0))
    for n, r in ((4, 0.12), (8, 0.29)):
        for x, z in D.spin(n, 0.4):
            ball((0.028, 0.022, 0.028), c + V((x * r, -0.112 if r < 0.2 else -0.06, z * r)), M.bronze(), "tool.L", 1)
    ball((0.055, 0.05, 0.055), c + V((0, -0.12, 0)), M.bronze(), "tool.L", 1)
    # The strongly curved sword that reaches round an enemy's shield.
    D.blade(
        [(0.03, 0.08), (0.0, 0.3), (0.02, 0.5), (0.13, 0.66), (0.3, 0.72)],
        [(-0.03, 0.08), (-0.06, 0.3), (-0.04, 0.54), (0.1, 0.73), (0.3, 0.72)], guard=0.04,
    )
    F.swordsman_moves(name)


def archer(name):
    brown = M.surface("mud cloth", "#7a5230", 0.92, pattern="stone", scale=5, second="#d8c39a", vary=0.25, bump=0.2)
    P.body(SKIN, legs=M.linen("#c98f4a"), boots=M.skin(SKIN), sleeves=brown, hair=BLACK)
    E.tunic(brown, 0.64, 1.3, None, 1.05)
    D.baggy(M.main_cloth(), 0.14, 0.2)
    D.sandals(M.leather("#6a4527"))
    # A hunter's shirt with a wide panel, amulets and a cap with two points.
    E.bent([(0.75, -0.13, 0.13, 0.225), (1.05, -0.12, 0.12, 0.17), (1.3, -0.12, 0.12, 0.185), (1.46, -0.1, 0.1, 0.16)], M.main_cloth(), (0, 0, 0), ["chest", "hips"], 1.3, 0.022, steps=4)
    for x, z in ((-0.09, 1.38), (0.09, 1.38), (0.0, 1.31), (-0.09, 1.23), (0.09, 1.23)):
        box((0.05, 0.03, 0.05), (x, -0.192 + abs(x) * 0.25, z), M.leather("#8a5a30"), "chest", 0.008)
    E.bowl(M.main_cloth(), 1.8, 0.15, 0.166, 1.95)
    D.headband(M.trim_cloth(), 1.79, 0.035, False)
    for k in (-1, 1):
        tube([(k * 0.05, 0, 1.93), (k * 0.11, 0, 1.98), (k * 0.15, 0, 2.0)], [0.05, 0.03, 0.004], M.main_cloth(), "head", 7)
    P.bracers(M.leather("#5a3018"))
    D.band(M.leather("#5a3018"), 1.05, 1.1, 1.18)
    D.bow_and_quiver(F)
    F.archer_moves(name)


def pikeman(name):
    P.body(SKIN, legs=M.linen("#d8c9a4"), boots=M.leather("#7a4a28"), sleeves=M.main_cloth(), hair=BLACK, girth=1.08)
    # Thick quilted armour over a wide robe, and a turban round a helmet.
    E.tunic(M.main_cloth(), 0.5, 1.4, None, 1.06)
    D.baggy(M.linen("#d8c9a4"), 0.15, 0.4)
    P.cuirass(E.quilt("#d3bd8c"), girth=1.26)
    D.strips(E.quilt("#d3bd8c"), 8, 1.1, 0.27, 0.075, 0.35, 1.1)
    for i in range(3):
        D.band(M.trim_cloth(), 1.14 + i * 0.1, 1.16 + i * 0.1, 1.3)
    D.wide_sleeves(M.main_cloth(), 0.75, 0.12)
    D.band(M.leather("#6a3a20"), 1.05, 1.12, 1.32)
    D.pointed_helmet(M.iron("#8d949b"), 0.2, M.bronze(), 0.03, 1.83)
    D.ring(M.trim_cloth(), 1.82, 0.155, 0.04, (-5, 6, 0))
    D.ring(M.trim_cloth(), 1.85, 0.15, 0.034, (-6, -7, 0))
    E.spear(-1.0, 2.0, 0.38, M.steel("#c3cad1"), thick=0.022)
    F.pikeman_moves(name)


def crossbowman(name):
    P.body(SKIN, legs=M.linen("#c98f4a"), boots=M.leather("#7a4a28"), sleeves=M.linen(WHITE), hair=BLACK)
    E.tunic(M.main_cloth(), 0.6, 1.4, None, 1.06)
    D.baggy(M.linen("#c98f4a"), 0.14, 0.3)
    P.cuirass(E.quilt("#d3bd8c"), girth=1.16)
    D.crossed_collar(M.trim_cloth(), 1.2, 0.02)
    D.band(M.trim_cloth(), 1.04, 1.12, 1.24)
    leather_cap()
    D.curtain(M.leather("#6b3f24"), 1.62, 62, 0.18, 1.8)
    box((0.1, 0.09, 0.22), (-0.21, -0.05, 0.96), M.leather("#6d4528"), "hips", 0.015, (0, 0, 20))
    for x in (-0.03, 0.0, 0.03):
        box((0.018, 0.03, 0.09), (-0.21 + x, -0.05 - x * 0.4, 1.1), M.trim_cloth(), "hips", 0)
    lathe([(0, 0.06), (0.12, 0.05), (0.27, 0.02), (0.28, 0), (0, 0.01)], reeds(), "chest", 18, (0, 0.19, 1.27), (0, 1, 0))
    lathe([(0.12, 0.055), (0.2, 0.042)], M.main_paint(), "chest", 18, (0, 0.196, 1.27), (0, 1, 0))
    F.crossbow()
    F.crossbowman_moves(name)


def musketeer(name):
    P.body(SKIN, legs=M.linen("#d8c9a4"), boots=M.leather("#5a3a22"), sleeves=M.main_cloth(), hair=BLACK)
    # A wide smock of striped cloth, covered with leather and metal amulets.
    E.tunic(M.main_cloth(), 0.62, 1.55, None, 1.12)
    D.baggy(M.linen("#d8c9a4"), 0.14, 0.4)
    D.wide_sleeves(M.main_cloth(), 0.4, 0.13)
    for x, y in D.spin(8, 0.4):
        plate([(-0.02, 0), (0.02, 0), (0.034, -0.44), (-0.034, -0.44)], 0.016, M.trim_cloth(), ["hips", "thigh.R", "thigh.L"], (x * 0.212, y * 0.168, 1.07), (-y, x, 0), (-x * 0.25, -y * 0.25, 1), 0)
    red, gold = M.leather("#9a4a2a"), M.gold()
    for i, (x, z) in enumerate(((-0.13, 1.42), (0, 1.4), (0.13, 1.42), (-0.07, 1.33), (0.07, 1.33), (-0.13, 1.24), (0, 1.24), (0.13, 1.24), (-0.06, 1.15), (0.06, 1.15))):
        box((0.05, 0.03, 0.06), (x, -0.178 + abs(x) * 0.3, z), gold if i % 3 == 0 else red, "chest", 0.008)
        box((0.05, 0.03, 0.06), (x, 0.165 - abs(x) * 0.3, z), gold if i % 3 == 1 else red, "chest", 0.008)
    leather_cap(M.leather("#8a5a30"))
    for k in (-1, 1):
        tube([(k * 0.12, 0, 1.9), (k * 0.17, 0, 1.98), (k * 0.14, 0, 2.05)], [0.03, 0.022, 0.004], M.surface("horn", "#e6dcc3", 0.5), "head", 7)
    D.bandolier(M.leather("#3f2616"), M.wood("#b08a55"), -1, 6, (0.04, 0.04, 0.08), 1.16)
    F.musket()
    F.burst(R + V((0, -0.035, 0.98)), "flash")
    F.musketeer_moves(name)


def rifleman(name):
    P.body(SKIN, legs=M.linen(WHITE), boots=M.skin(SKIN), sleeves=M.linen(WHITE), hair=BLACK)
    D.beard(BLACK)
    coat(M.linen(WHITE), 0.95, 1.0, None, 1.02)
    D.baggy(M.linen(WHITE), 0.13, 0.35)
    # The wide shawl, white with a broad band of colour in life. Here it is all in the country's colour.
    D.shawl(M.main_cloth(), 0.6)
    D.hem(M.trim_cloth(), 0.6, 0.68, 1.25, 1.1, 1.0)
    belt = M.leather("#5a3018")
    D.band(belt, 1.03, 1.13, 1.33)
    for x in (-0.15, -0.09, -0.03, 0.03, 0.09, 0.15):
        box((0.045, 0.04, 0.09), (x, -0.215 + x * x * 1.6, 1.085), M.bronze(), "hips", 0.008)
    D.headband(M.linen(WHITE), 1.8, 0.05)
    # The shield on the back.
    lathe([(0, 0.11), (0.1, 0.1), (0.2, 0.05), (0.29, 0.02), (0.3, 0), (0, 0.02)], D.hide("#6b3a24"), "chest", 20, (0, 0.2, 1.28), (0, 1, 0))
    lathe([(0.16, 0.076), (0.2, 0.056)], M.trim_paint(), "chest", 20, (0, 0.206, 1.28), (0, 1, 0))
    for x, z in D.spin(8):
        ball((0.022, 0.02, 0.022), (x * 0.24, 0.24, 1.28 + z * 0.24), M.bronze(), "chest", 1)
    ball((0.05, 0.05, 0.05), (0, 0.31, 1.28), M.bronze(), "chest", 1)
    S.long_rifle()
    flash_shape(0.8)
    S.rifleman_moves(name)


def infantry(name):
    khaki, straps = M.linen("#b09a68"), M.leather("#5a3a22")
    P.body(SKIN, legs=M.linen("#a08c5c"), boots=M.leather("#4a2f1d"), sleeves=S.wool(), hair=BLACK, girth=1.03)
    coat(S.wool(), 0.82, 1.3, straps, 1.05, M.trim_cloth())
    D.leggings(khaki)
    # A cork sun helmet with a cloth band.
    lathe([(0.165, -0.005), (0.25, -0.045), (0.255, -0.03), (0.172, 0.03), (0.162, 0.09), (0.125, 0.145), (0.06, 0.175), (0, 0.18)], khaki, "head", 18, (0, 0.012, 1.815), (0, -0.05, 1))
    lathe([(0.178, 0.02), (0.182, 0.022), (0.176, 0.062), (0.168, 0.062)], M.trim_cloth(), "head", 18, (0, 0.012, 1.815), (0, -0.05, 1))
    ball(0.02, (0, 0.0, 2.0), khaki, "head", 1)
    D.bandolier(straps, M.leather("#7a4a28"), 1, 6, (0.055, 0.045, 0.075), 1.08)
    for k in (-1, 1):
        S.pouch((0.09, 0.06, 0.1), (k * 0.1, -0.165, 1.08), M.leather("#7a4a28"))
    D.rolled_blanket(M.linen("#8d8468"))
    ball((0.075, 0.05, 0.085), (-0.2, 0.1, 0.99), khaki, "hips", 1)
    S.service_rifle()
    flash_shape(0.8)
    S.infantry_moves(name)


def mechanized_infantry(name):
    vest, black = M.linen("#66704a"), S.dark("#25272a")
    P.body(SKIN, legs=S.camouflage(), boots=M.leather("#5a4a36"), sleeves=S.camouflage(), girth=1.06, hair=BLACK)
    coat(S.camouflage(), 0.88, 1.2, vest, 1.04, vest)
    # A soft hat with a brim, for the heat.
    loft([((0, 0.006, 1.8), 0.155, 0.172), ((0, 0.006, 1.9), 0.146, 0.16), ((0, 0.006, 1.945), 0.125, 0.138), ((0, 0.006, 1.95), 0.08, 0.09)], S.camouflage(), "head", 14)
    E.brim(S.camouflage(), 1.825, 0.14, 0.25, 0.035, 0.016)
    lathe([(0.156, 0), (0.166, 0), (0.163, 0.03), (0.152, 0.03)], M.trim_cloth(), "head", 16, (0, 0.006, 1.83))
    D.body_armour(vest, black)
    P.shoulders(S.camouflage(), 1.0)
    D.ring(M.trim_cloth(), 1.535, 0.115, 0.032, (6, 4, 0), 1.05, bones="chest")
    D.curved_rifle("#6e4224")
    flash_shape(0.75)
    S.modern_infantry_moves(name)


def horseman(name):
    def mount():
        D.lead_horse(H, Q.blanket, "#6e3f24", "#17100c", socks="#e2d9ca")

    def rider():
        P.body(SKIN, legs=M.linen("#d8c9a4"), boots=M.leather("#8a5a30"), sleeves=M.main_cloth(), hair=BLACK)
        E.tunic(M.main_cloth(), 0.68, 1.45, None, 1.06)
        D.wide_sleeves(M.main_cloth(), 0.75, 0.125)
        D.baggy(M.linen("#d8c9a4"), 0.14, 0.5)
        E.collar(M.trim_cloth(), 0.17, 1.47)
        D.band(M.leather("#6a3a20"), 1.05, 1.11, 1.2)
        D.turban(M.linen(WHITE), M.trim_cloth(), 1.1)
        D.curtain(M.linen(WHITE), 1.56, 60, 0.17, 1.8)
        D.cloak(M.trim_cloth(), 0.8)
        for z in (0.95, 0.6):
            tube([R + UP * z, R + UP * (z + 0.03)], 0.035, M.bronze(), "tool.R", 7)
        E.spear(-0.85, 1.35, 0.4, thick=0.022)

    Q.horseman_moves(name, mount, rider)


def knight(name):
    def mount():
        D.armoured_horse(H, Q.blanket, patchwork(), "#4c3527", "#17100c", low=0.6, face=M.bronze())

    def rider():
        quilt = E.quilt("#d3bd8c")
        P.body(SKIN, legs=quilt, boots=M.leather("#7a4a28"), sleeves=M.main_cloth(), hair=BLACK, girth=1.1)
        E.tunic(M.main_cloth(), 0.7, 1.4, None, 1.1)
        P.cuirass(E.mail(), girth=1.26)
        D.wide_sleeves(M.main_cloth(), 0.7, 0.12)
        D.band(M.trim_cloth(), 1.05, 1.13, 1.3)
        steel = M.steel("#a3abb3")
        D.pointed_helmet(steel, 0.17, M.bronze(), 0.03)
        D.curtain(quilt, 1.5, 55, 0.21, 1.8)
        D.nasal(steel)
        D.feather_fan([M.trim_cloth()], 5, 40, 0.24, 0.04, 1.9)
        c = D.round_shield(0.32, D.hide("#8a5a30"), 4)
        lathe([(0.06, 0.07), (0.15, 0.064)], M.main_paint(), "tool.L", 18, c + V((0, -0.006, 0)), (0, -1, 0))
        D.lance(1.75)

    Q.knight_moves(name, mount, rider)


def cavalry(name):
    def mount():
        D.lead_horse(H, Q.blanket, "#d9d2c4", "#b5ab9a", back=0.6)
        for k in (-1, 1):
            for i in range(3):
                ball((0.03, 0.03, 0.05), (k * (0.1 + 0.05 * i), -0.8 + 0.05 * i, 1.12 + 0.06 * i), M.trim_paint(), "body", 1)

    def rider():
        P.body(SKIN, legs=M.linen(WHITE), boots=M.leather("#5a3a22"), sleeves=M.linen(WHITE), hair=BLACK)
        D.beard(BLACK)
        coat(M.linen(WHITE), 0.8, 1.25, None, 1.02)
        # A cape cut into points, over the shoulders.
        velvet = M.main_cloth()
        loft([((0, 0, 1.27), 0.32, 0.225), ((0, 0, 1.41), 0.27, 0.19), ((0, 0, 1.5), 0.17, 0.14), ((0, 0, 1.55), 0.08, 0.085)], velvet, "chest", 16)
        D.cloak(velvet, 0.85)
        for x, y in D.spin(9):
            plate([(-0.05, 0), (0.05, 0), (0, -0.17)], 0.02, M.trim_cloth(), "chest", (x * 0.305, y * 0.215, 1.3), (-y, x, 0), (-x * 0.2, -y * 0.2, 1), 0)
        D.band(M.leather("#5a3018"), 1.04, 1.12, 1.16)
        mane("#c99a5c")
        tube([(0.21, 0.0, 1.06), (0.3, 0.16, 0.85), (0.24, 0.36, 0.7)], [0.03, 0.028, 0.02], M.leather("#7a3423"), "hips", 6)
        D.sabre(0.78, 0.24, 0.034)

    LQ.cavalry_moves(name, mount, rider)


ALL = D.region("african", (scout, worker, warrior, spearman, swordsman, archer, pikeman, crossbowman, musketeer, rifleman, infantry, mechanized_infantry, horseman, knight, cavalry))
