"""Riders that only one country has. The ones on foot are in own_foot.py, chariots and elephants in own_engines.py.

- Mandekalu cavalry (Mali): https://en.wikipedia.org/wiki/Military_history_of_the_Mali_Empire
- Samurai (Japan): https://en.wikipedia.org/wiki/%C5%8C-yoroi and https://en.wikipedia.org/wiki/Kabuto
- Cossack (Russia): https://en.wikipedia.org/wiki/Cossacks and https://en.wikipedia.org/wiki/Papakha
"""
import math

import dress_common as D
import early_common as E
import horse as H
import materials as M
import people as P
import units_early_mounted as Q
import units_later as S
import units_later_mounted as LQ
from early_common import L, R, UP
from kit import V, ball, box, custom, lathe, loft, plate, tube
from later_common import coat

show = E.shown((0, 0, 1.15), 2.2)
BLACK = "#17100c"


def tassels(mat, n=5, low=1.02, long=0.16):
    """Tassels along a strap across the horse's chest."""
    for i in range(n):
        a = math.radians(-58 + 116 * i / (n - 1))
        p = V((math.sin(a) * 0.25, -0.62 - math.cos(a) * 0.2, low + 0.1 * abs(math.sin(a))))
        tube([p, p - UP * long * 0.35, p - UP * long], [0.014, 0.036, 0.022], mat, "body", 6)


def mandekalu_cavalry(name):
    gold, white = M.gold(), M.linen("#efe6d2")

    def mount():
        H.body(colour="#8f8a84", mane="#ded6c8", socks="#e6dfd2")
        H.bridle(mat=M.leather("#8a3a24"))
        # A long patterned cloth, with a high saddle on top.
        Q.blanket(M.main_cloth(), -0.42, 0.7, 88, 0.035, rows=8, steps=12)
        E.lined(loft([((0, 0.12, 0.74), 0.4, 0.62), ((0, 0.12, 0.95), 0.37, 0.6), ((0, 0.12, 1.2), 0.33, 0.6), ((0, 0.12, 1.4), 0.2, 0.52)], M.main_cloth(), "body", 22, caps=False, power=3.4))
        for z, mat, tall in ((0.72, M.trim_cloth(), 0.08), (0.86, gold, 0.025), (0.95, M.trim_cloth(), 0.035)):
            grow = 0.412 - (z - 0.72) * 0.13
            loft([((0, 0.12, z - 0.02), grow, grow + 0.22), ((0, 0.12, z - 0.02 + tall), grow - 0.004, grow + 0.216)], mat, "body", 22, caps=False, power=3.4)
        for y, z, lean in ((-0.24, 1.58, 12), (0.3, 1.62, -12)):
            box((0.34, 0.07, 0.3), (0, y, z), M.leather("#8a3a24"), "body", 0.03, (lean, 0, 0), 0.7)
        box((0.38, 0.46, 0.08), (0, 0.04, 1.5), M.leather("#8a3a24"), "body", 0.03)
        loft([((0, -0.64, 1.1), 0.24, 0.335, (0, -1, 0.25)), ((0, -0.7, 1.12), 0.22, 0.31, (0, -1, 0.25))], M.leather("#8a3a24"), "body", 14, caps=False)
        tassels(M.trim_cloth())
        # Gold on the brow, and a tuft between the ears.
        lathe([(0, 0.03), (0.05, 0.022), (0.06, 0)], gold, "head", 10, (0, -1.06, 1.94), (0, -0.7, 0.7))
        E.plume([(0, -0.9, 1.98), (0, -0.92, 2.1), (0, -0.86, 2.2), (0, -0.76, 2.2)], M.trim_cloth(), "head", 0.045)

    def rider():
        P.body(3, legs=white, boots=M.leather("#c4893f"), sleeves=white, girth=1.08, hair=BLACK)
        D.baggy(white, 0.13, 0.5)
        E.tunic(E.mail(), 0.68, 1.3, None, 1.08)
        P.cuirass(E.mail(), girth=1.24)
        # A wide robe over the mail, open at the sides.
        D.wide_sleeves(white, 0.72, 0.15)
        loft([((0, 0, 1.13), 0.27, 0.21), ((0, 0, 1.3), 0.275, 0.208), ((0, 0, 1.43), 0.262, 0.182), ((0, 0, 1.51), 0.17, 0.135), ((0, 0, 1.55), 0.09, 0.09)], M.main_cloth(), "chest", 16, power=2.4)
        for z in (1.4, 1.34):
            loft([((0, 0, z), 0.278, 0.2 + (1.4 - z) * 0.2), ((0, 0, z + 0.022), 0.274, 0.196 + (1.4 - z) * 0.2)], gold, "chest", 16, caps=False, power=2.4)
        D.band(M.trim_cloth(), 1.05, 1.15, 1.3)
        D.necklace(gold, 0.16, 11, 1.5, 0.026)
        # A turban wound round a pointed helmet, and a veil across the face.
        steel = M.steel("#a3abb3")
        D.pointed_helmet(steel, 0.3, gold, 0.05)
        D.turban(white, steel, 1.1, 0.8)
        loft([((0, -0.012, 1.705), 0.142, 0.158), ((0, -0.015, 1.64), 0.148, 0.165), ((0, -0.01, 1.57), 0.15, 0.155), ((0, 0, 1.5), 0.17, 0.15)], white, "head", 14, caps=False)
        P.bracers(gold)
        c = D.round_shield(0.37, D.hide("#a5703a"), 5, M.leather("#5a3018"), gold)
        lathe([(0.0, 0.1), (0.05, 0.085), (0.07, 0.06)], M.main_paint(), "tool.L", 12, c, (0, -1, 0))
        tube([(0.22, 0.02, 1.08), (0.3, 0.42, 0.78)], [0.034, 0.028], M.leather("#8a3a24"), "hips", 6)
        D.lance(1.85)

    Q.knight_moves(name, mount, rider)


def kabuto():
    """A ridged iron bowl with laced neck plates that flare out, turned-back wings and gold horns."""
    black, gold = M.surface("black iron", "#3a3533", 0.35, 0.5, scale=5, vary=0.2, bump=0.1, wear=0.5), M.gold()
    E.bowl(black, 1.8, 0.16, 0.176, 2.01)
    for x, y in D.spin(12):
        tube([(x * 0.162, 0.004 + y * 0.176, 1.82), (x * 0.14, 0.004 + y * 0.15, 1.92), (x * 0.05, 0.004 + y * 0.05, 2.0)], 0.009, gold if y > 0.8 else black, "head", 4)
    lathe([(0, 0.05), (0.022, 0.04), (0.035, 0)], gold, "head", 8, (0, 0, 1.995))
    n = 14
    for j in range(4):
        r0, r1, z0 = 0.165 + 0.03 * j, 0.2 + 0.032 * j, 1.82 - 0.052 * j
        verts = []
        for r, z in ((r0, z0), (r1, z0 - 0.062)):
            for i in range(n + 1):
                a = math.radians(62 + 236 * i / n)
                verts.append((math.sin(a) * r, 0.01 - math.cos(a) * r * 1.04, z))
        E.lined(custom(verts, [(i, i + 1, i + n + 2, i + n + 1) for i in range(n)], (M.main_cloth(), D.scale_armour("#2e2a29", 0.3, 0.4, "#c9a24a", 7))[j % 2], "head", True), 0.018)
    # The peak, and the wings at each side of the face.
    plate([(-0.14, 0), (0.14, 0), (0.1, 0.07), (0, 0.09), (-0.1, 0.07)], 0.018, black, "head", (0, -0.15, 1.825), (1, 0, 0), (0, -0.85, -0.35), 0.003)
    for k in (-1, 1):
        plate([(0, -0.05), (0.09, -0.07), (0.1, 0.05), (0, 0.05)], 0.02, M.trim_cloth(), "head", (k * 0.165, -0.1, 1.79), (k, 0.35, 0), bevel=0)
        pts = [V((k * 0.015, -0.19, 1.86)), V((k * 0.08, -0.205, 1.95)), V((k * 0.15, -0.205, 2.08)), V((k * 0.17, -0.19, 2.25))]
        for p, q, w0, w1 in zip(pts, pts[1:], (0.022, 0.034, 0.045), (0.034, 0.045, 0.012)):
            d = (q - p).normalized()
            side = V((d.z, 0, -d.x)) * k
            plate([(-w0, 0), (w0, 0), (w1, (q - p).length + 0.004), (-w1, (q - p).length + 0.004)], 0.016, gold, "head", p, side, d, 0)
    lathe([(0, 0.02), (0.035, 0.016), (0.042, 0)], gold, "head", 10, (0, -0.185, 1.865), (0, -1, 0.2))


def samurai(name):
    gold = M.gold()
    black = D.scale_armour("#2e2a29", 0.3, 0.4, "#c9a24a", 7)

    def mount():
        D.lead_horse(H, Q.blanket, "#4a2e1e", "#120d0a", back=0.5)
        # Straps with long silk tassels across chest and rump.
        silk = M.surface("red silk", "#a8322a", 0.7, scale=8, vary=0.2, bump=0.4)
        tassels(silk, 7, 1.05, 0.22)
        for i in range(5):
            a = math.radians(-70 + 35 * i)
            p = V((math.sin(a) * 0.29, 0.68, 1.2 + math.cos(a) * 0.29))
            tube([p, p + V((0, 0.05, -0.06)), p + V((0, 0.04, -0.2))], [0.014, 0.034, 0.02], silk, "body", 6)
        for k in (-1, 1):
            # Curved wooden stirrups hang from the saddle.
            box((0.13, 0.3, 0.035), (k * 0.4, -0.12, 0.66), M.surface("lacquer", "#3b1712", 0.3, 0.1, vary=0.15), "body", 0.01)
        box((0.3, 0.05, 0.22), (0, -0.23, 1.58), M.surface("lacquer", "#3b1712", 0.3, 0.1, vary=0.15), "body", 0.02, (10, 0, 0), 0.7)

    def rider():
        P.body(2, legs=M.linen("#d8cba8"), boots=M.leather("#2c211a"), sleeves=M.trim_cloth(), girth=1.05, hair=BLACK)
        D.baggy(M.trim_cloth(), 0.135, 0.3)
        for s, k in D.SIDES:
            a, b = V(P.RIG[f"shin.{s}"][1]), V(P.RIG[f"shin.{s}"][2])
            tube([a.lerp(b, 0.12) + V((0, -0.012, 0)), a.lerp(b, 0.8) + V((0, -0.012, 0))], [0.098, 0.074], black, f"shin.{s}", 9)
            e, w = V(P.RIG[f"fore.{s}"][1]), V(P.RIG[f"fore.{s}"][2])
            tube([e.lerp(w, 0.12), e.lerp(w, 0.85)], [0.072, 0.056], black, f"fore.{s}", 8)
        # Rows of small lacquered plates laced with silk, coloured in turn.
        for i in range(5):
            D.band((black, M.main_cloth())[i % 2], 1.1 + 0.064 * i, 1.176 + 0.064 * i, 1.2, 0.04, "chest")
        loft([((0, 0, 1.405), 0.236, 0.168), ((0, 0, 1.475), 0.19, 0.14), ((0, 0, 1.525), 0.11, 0.105)], black, "chest", 16, power=2.4)
        # The skirt in four hanging parts, and big square shoulder guards.
        for s, k in D.SIDES:
            for j, (at, out) in enumerate((((k * 0.12, -0.17), (1, 0, 0)), ((k * 0.23, 0.0), (0, 1, 0)))):
                for i in range(4):
                    lift = V((k * 0.03 * i if j else 0, 0 if j else -0.028 * i, -0.066 * i))
                    plate([(-0.115, 0), (0.115, 0), (0.122, -0.078), (-0.122, -0.078)], 0.022, (black, M.main_cloth())[i % 2], f"thigh.{s}", V((at[0], at[1], 1.06)) + lift, out, bevel=0)
            for i in range(5):
                box((0.03, 0.29, 0.072), (k * (0.275 + 0.022 * i), 0, 1.475 - 0.062 * i), (M.main_cloth(), black)[i % 2], f"upper.{s}", 0.005, (0, k * -20, 0))
            box((0.036, 0.3, 0.03), (k * 0.268, 0, 1.52), gold, f"upper.{s}", 0.005, (0, k * -20, 0))
        D.band(M.trim_cloth(), 1.05, 1.11, 1.26)
        kabuto()
        D.moustache(BLACK, 0.06, 0.02)
        # A quiver of arrows and the long bow on the back.
        E.quiver(at=(-0.12, 0.23, 1.26))
        pts = [(-0.42, 0.62), (-0.3, 0.8), (-0.12, 1.02), (0.1, 1.3), (0.28, 1.66), (0.36, 2.02)]
        tube([(x, 0.25 + 0.03 * math.sin(i), z) for i, (x, z) in enumerate(pts)], [0.01, 0.016, 0.02, 0.02, 0.016, 0.009], M.surface("lacquer", "#3b1712", 0.3, 0.1, vary=0.15), "chest", 6)
        tube([(-0.42, 0.25, 0.62), (0.36, 0.25, 2.02)], 0.005, M.linen("#efe6cc"), "chest", 3)
        # Sheath at the hip, and the long sword.
        tube([(0.21, -0.14, 1.1), (0.27, 0.12, 1.02), (0.29, 0.5, 0.98)], [0.024, 0.024, 0.018], M.surface("lacquer", "#3b1712", 0.3, 0.1, vary=0.15), "hips", 6)
        D.sabre(0.86, 0.1, 0.023, hilt=gold, guard=0.045)

    LQ.cavalry_moves(name, mount, rider)


def cossack(name):
    black = M.leather("#26201d")

    def mount():
        D.lead_horse(H, Q.blanket, "#7a4526", "#1b120d", back=0.5, blaze=True)
        tube([(-0.34, 0.42, 1.44), (-0.2, 0.42, 1.55), (0.2, 0.42, 1.55), (0.34, 0.42, 1.44)], 0.08, M.surface("greatcoat", "#8d8778", 0.95, scale=8, vary=0.2, bump=0.3), "body", 9)
        for k in (-1, 1):
            box((0.12, 0.26, 0.24), (k * 0.37, 0.44, 1.2), black, "body", 0.03)

    def rider():
        P.body(0, legs=M.linen("#3d4a5e"), boots=black, sleeves=M.main_cloth(), girth=1.06, hair="#5a3a22")
        D.baggy(M.linen("#3d4a5e"), 0.14, 0.3)
        for s, k in D.SIDES:
            a, b = V(P.RIG[f"thigh.{s}"][1]), V(P.RIG[f"shin.{s}"][1])
            out = V((k, 0, 0))
            tube([a.lerp(b, 0.15) + out * 0.112, a.lerp(b, 0.5) + out * 0.124, b + out * 0.128], 0.024, M.trim_cloth(), [f"thigh.{s}", f"shin.{s}"], 5)
            box((0.13, 0.1, 0.03), (k * 0.215, 0, 1.522), M.trim_cloth(), "chest", 0.01, (0, k * 18, 0))
            e, w = V(P.RIG[f"fore.{s}"][1]), V(P.RIG[f"fore.{s}"][2])
            tube([e.lerp(w, 0.62), e.lerp(w, 0.86)], [0.062, 0.058], M.trim_cloth(), f"fore.{s}", 8)
        coat(M.main_cloth(), 0.7, 1.35, black, 1.06, M.trim_cloth())
        # A full beard and a tall cap of curly fur with a cloth top.
        D.beard("#5a3a22", 0.06)
        fur = M.surface("curly fur", "#3a2e27", 0.98, pattern="scales", scale=9, vary=0.4, bump=0.8, wear=0.3)
        lathe([(0.145, 0.0), (0.18, 0.012), (0.192, 0.08), (0.186, 0.17), (0.16, 0.205), (0.12, 0.2)], fur, "head", 16, (0, 0.006, 1.8))
        lathe([(0.15, 0.17), (0.13, 0.215), (0.07, 0.245), (0, 0.25)], M.trim_cloth(), "head", 14, (0, 0.006, 1.8))
        ball((0.026, 0.014, 0.026), (0, -0.185, 1.9), M.gold(), "head", 1)
        D.strap([(-0.12, 0.13, 1.4), (-0.14, 0.0, 1.5), (-0.09, -0.14, 1.41), (0.05, -0.16, 1.25), (0.18, -0.03, 1.1)], 0.018, black)
        # A rifle across the back, a sabre at the hip and the long lance.
        tube([(0.24, 0.22, 0.98), (0.1, 0.235, 1.22)], [0.05, 0.032], M.wood("#6e4224"), "chest", 7)
        tube([(0.11, 0.235, 1.2), (-0.26, 0.23, 1.84)], [0.028, 0.015], S.gunmetal(), "chest", 7)
        tube([(0.21, 0.0, 1.06), (0.3, 0.2, 0.86), (0.27, 0.46, 0.7)], [0.028, 0.026, 0.018], black, "hips", 6)
        ball((0.03, 0.045, 0.03), (0.19, -0.06, 1.12), M.bronze(), "hips", 1)
        tube([R - UP * 1.05, R, R + UP * 1.75], [0.018, 0.022, 0.016], M.wood("#5a2f22"), "tool.R", 7)
        lathe([(0.022, 0), (0.026, 0.05), (0, 0.3)], M.steel(), "tool.R", 6, R + UP * 1.72)

    Q.horseman_moves(name, mount, rider)


ALL = {
    f"units/{f.__name__.replace('_', '-')}": lambda f=f: f(f.__name__.replace("_", "-"))
    for f in (mandekalu_cavalry, samurai, cossack)
}
