"""Chariots, elephants and engines that only one country has.

- Light chariot (Egypt), an open frame with bow cases on its sides: https://en.wikipedia.org/wiki/Chariotry_in_ancient_Egypt
- War elephant (Maurya): https://en.wikipedia.org/wiki/War_elephant and https://en.wikipedia.org/wiki/Elephant_goad
- Ballista elephant (Khmer), a double bow on the back, as carved at the Bayon: https://en.wikipedia.org/wiki/Ballista_elephant
- Hwacha (Korea), a cart with a rack of rocket arrows and two crew: https://en.wikipedia.org/wiki/Hwacha
"""
import math

import dress_common as D
import early_common as E
import elephant as B
import horse as H
import materials as M
import people as P
import units_early_engines as G
import units_early_mounted as Q
from early_common import L, R, UP, smooth
from kit import V, ball, box, group, lathe, loft, plate, tube

BLACK = "#17100c"
WHITE = "#efe6d2"


def show(key):
    E.shown((0, 0, 1.35), 2.9 if "elephant" in key else 2.5)(key)


# ---- Egypt ----


def light_chariot():
    wood, gold, white = M.wood("#b8854a"), M.gold(), M.linen(WHITE)

    def team(k):
        H.body(colour="#e2d6c2" if k < 0 else "#8a5230", mane="#6b5a48" if k < 0 else "#24160f", swap=k > 0, tail="body")
        H.bridle(reins=False, mat=M.leather("#8a3a24"))
        # A striped quilted coat, a wide collar and a fan of ostrich feathers.
        Q.blanket(M.main_cloth(), -0.5, 0.56, 86, 0.035, rows=7)
        for y in (-0.5, -0.24, 0.03, 0.3, 0.56):
            Q.blanket(M.trim_cloth() if y in (-0.5, 0.56) else gold, y - 0.028, y + 0.028, 87, 0.045, rows=2)
        loft([((0, -0.64, 1.1), 0.245, 0.34, (0, -1, 0.25)), ((0, -0.74, 1.13), 0.215, 0.3, (0, -1, 0.25))], gold, "body", 14, caps=False)
        for i in (-1, 0, 1):
            E.plume([(0.02 * i, -0.9, 1.98), (0.06 * i, -0.92, 2.16), (0.12 * i, -0.86, 2.32), (0.17 * i, -0.74, 2.34)], (white, M.trim_cloth())[abs(i)], "head", 0.04)

    def cab():
        # A bent rail on thin posts, open so that it weighs little. Only the lower front is covered.
        box((1.0, 0.84, 0.05), (0, 1.1, 0.62), wood, "cab", 0.02)
        rail = []
        for i in range(13):
            a = math.pi * i / 12
            rail.append(V((-0.5 * math.copysign(abs(math.cos(a)) ** 0.55, math.cos(a)), 1.48 - 0.86 * math.sin(a) ** 0.55, 0.78 + 0.56 * math.sin(a) ** 0.6)))
        tube([V((rail[0].x, rail[0].y, 0.64)), *rail, V((rail[-1].x, rail[-1].y, 0.64))], 0.028, gold, "cab", 7)
        tube([V((p.x, p.y, 0.65)) for p in rail], 0.028, wood, "cab", 6)
        for i in (2, 4, 6, 8, 10):
            tube([V((rail[i].x, rail[i].y, 0.65)), rail[i]], 0.018, wood, "cab", 6)
        for a, b in ((3, 5), (5, 7), (7, 9)):
            side = V((rail[b].x - rail[a].x, rail[b].y - rail[a].y, 0))
            w = side.length
            plate([(0, 0), (w, 0), (w, 0.34), (0, 0.34)], 0.03, M.main_paint(), "cab", (rail[a].x, rail[a].y, 0.66), side, bevel=0)
        # A sun with wings on the front.
        lathe([(0, 0.05), (0.09, 0.04), (0.11, 0)], gold, "cab", 14, (0, 0.6, 0.86), (0, -1, 0))
        for k in (-1, 1):
            for i in range(3):
                tube([(k * 0.1, 0.592, 0.89 - 0.045 * i), (k * (0.27 - 0.04 * i), 0.6, 0.93 - 0.06 * i)], [0.02, 0.012], (gold, M.trim_paint())[i % 2], "cab", 5)
            # Bow case and spear case cross on each side.
            tube([(k * 0.55, 1.42, 0.62), (k * 0.56, 0.86, 1.3)], [0.05, 0.085], M.main_paint(), "cab", 8)
            tube([(k * 0.56, 0.84, 1.32), (k * 0.56, 0.88, 1.28)], [0.09, 0.088], gold, "cab", 8)
            tube([(k * 0.56, 0.8, 0.66), (k * 0.57, 1.36, 1.2)], [0.045, 0.06], M.leather("#8a3a24"), "cab", 8)
            for i in range(3):
                tube([(k * (0.56 + 0.02 * (i - 1)), 1.3, 1.14), (k * (0.57 + 0.03 * (i - 1)), 1.5, 1.36 + 0.03 * i)], 0.01, M.wood("#c39a62"), "cab", 4)
                box((0.035, 0.05, 0.08), (k * (0.57 + 0.03 * (i - 1)), 1.49, 1.35 + 0.03 * i), white, "cab", 0, (-40, 0, 0))

    def kilted(cloth):
        P.body(1, legs=M.skin(1), boots=M.skin(1), bare_arms=True, hair=BLACK, girth=1.05)
        D.torso(1)
        D.kilt(cloth, 0.62, 1.25)
        D.sandals(M.leather("#8a5a30"))
        E.collar(M.trim_cloth(), 0.23, 1.41, 1.54)
        D.necklace(gold, 0.17, 12, 1.43, 0.022)
        P.bracers(gold)

    def fighter():
        kilted(white)
        D.band(M.main_cloth(), 1.04, 1.12, 1.16)
        D.apron(M.main_cloth(), 0.4, 0.07, 1.08, -0.19)
        # Straps of scale armour across the chest, and the tall blue crown of war's shape in cloth.
        D.laced(D.scale_armour("#b98a45", 0.8, 0.4, "#5a3018", 7), 1.12, 1.36, 3, 1.1, top=False)
        loft([((0, 0.004, 1.79), 0.156, 0.17), ((0, 0.03, 1.9), 0.17, 0.18), ((0, 0.06, 2.02), 0.15, 0.16), ((0, 0.08, 2.09), 0.07, 0.08)], M.main_cloth(), "head", 14)
        lathe([(0.152, 0), (0.168, 0), (0.168, 0.035), (0.152, 0.04)], gold, "head", 16, (0, 0.004, 1.785))
        ball((0.022, 0.03, 0.05), (0, -0.18, 1.86), gold, "head", 1)
        E.quiver()
        E.spear(-0.75, 1.15, 0.3, M.bronze("#c99a55"))

    def driver():
        kilted(M.linen("#e5dcc4"))
        D.band(M.trim_cloth(), 1.04, 1.12, 1.16)
        # A striped headcloth that falls on the shoulders.
        E.bowl(white, 1.79, 0.153, 0.168, 1.95)
        D.curtain(M.surface("striped cloth", WHITE, 0.9, pattern="weave", scale=8, second="#4d6f8f"), 1.5, 48, 0.2)
        lathe([(0.152, 0), (0.166, 0), (0.166, 0.03), (0.152, 0.034)], gold, "head", 16, (0, 0.004, 1.79))

    Q.driven("light-chariot", team, cab, fighter, driver)


# ---- Elephants ----


NECK = (0, -0.62, 2.3)  # Where the driver of an elephant sits.
DRIVING = {"hand_R": (-0.3, -0.32, -0.12), "tool_R": (0.1, -0.6, 0.7), "hand_L": (0.2, -0.34, -0.3), "chest": (4, 0, 0)}


def mahout(cloth, wrap):
    """The driver on the elephant's neck, with a hooked goad."""
    with group() as g:
        P.body(3, legs=M.skin(3), boots=M.skin(3), bare_arms=True, hair=BLACK)
        D.torso(3)
        D.kilt(cloth, 0.66, 1.15)
        D.band(wrap, 1.03, 1.12, 1.14)
        D.strap([(0.13, 0.12, 1.4), (0.15, 0.0, 1.5), (0.08, -0.14, 1.4), (-0.06, -0.16, 1.24), (-0.18, -0.03, 1.1)], 0.03, wrap)
        D.armlets(M.gold())
        D.moustache(BLACK, 0.06, 0.01)
        D.turban(wrap, None, 1.0, 0.9)
        tube([R - UP * 0.14, R + UP * 0.42], 0.017, M.wood("#7a4a28"), "tool.R", 6)
        steel = M.steel()
        lathe([(0.02, 0), (0.024, 0.04), (0, 0.14)], steel, "tool.R", 6, R + UP * 0.4)
        tube([R + UP * 0.42, R + V((0, -0.08, 0.46)), R + V((0, -0.11, 0.38)), R + V((0, -0.08, 0.33))], [0.016, 0.015, 0.011, 0.003], steel, "tool.R", 5)
    B.astride(g.parts, 58, 38)


def war_elephant():
    cast = E.Cast()
    B.bones(cast)
    main, trim, gold = M.main_cloth(), M.trim_cloth(), M.gold()
    B.body()
    B.dressed(main, trim, gold)
    # Caps of brass on the tusks, and a padded seat with a rail to hold on to.
    for k in (-1, 1):
        tube([(k * 0.232, -1.94, 1.283), (k * 0.226, -2.06, 1.27)], [0.055, 0.047], gold, "neck", 8)
        tube([(k * 0.3, -0.12, 2.3), (k * 0.34, 0.2, 2.34), (k * 0.3, 0.72, 2.3)], 0.055, M.leather("#8a3a24"), "body", 7)
        # Bundles of spare javelins on each side.
        for i in range(4):
            y = 0.03 * i
            tube([(k * 0.73, -0.42 + y, 1.88 - 0.03 * i), (k * 0.73, 0.82 + y, 1.98 - 0.03 * i)], 0.013, M.wood("#c39a62"), "body", 4)
            lathe([(0.018, 0), (0.024, 0.03), (0, 0.14)], M.steel(), "body", 5, (k * 0.73, 0.82 + y, 1.98 - 0.03 * i), (0, 1, 0.08))
        tube([(k * 0.68, 0.15, 2.05), (k * 0.755, 0.15, 1.9), (k * 0.72, 0.15, 1.75)], 0.04, M.leather("#8a3a24"), "body", 6)
    box((0.66, 0.9, 0.12), (0, 0.28, 2.26), trim, "body", 0.05)
    tube([(-0.3, 0.72, 2.3), (0, 0.76, 2.46), (0.3, 0.72, 2.3)], 0.045, gold, "body", 7)

    def spearman():
        with group() as g:
            cotton = M.linen(WHITE)
            P.body(3, legs=M.skin(3), boots=M.skin(3), sleeves=None, bare_arms=True, hair=BLACK, girth=1.08)
            D.torso(3)
            D.kilt(cotton, 0.6, 1.2)
            D.hem(trim, 0.6, 0.65, 1.2)
            P.cuirass(E.quilt("#c9ab6e"), girth=1.2)
            D.band(main, 1.03, 1.14, 1.24)
            E.collar(gold, 0.18, 1.44, 1.55)
            D.armlets(gold)
            P.bracers(gold)
            D.moustache(BLACK, 0.075, 0.01, 0.018)
            D.turban(main, trim, 1.15, 1.2)
            ball((0.03, 0.02, 0.045), (0, -0.2, 1.9), gold, "head", 1)
            E.quiver()
            E.spear(-0.95, 1.55, 0.34, M.steel(), thick=0.022)
            # A tall shield of hide on the left arm.
            c = L + V((0.03, -0.09, 0.0))
            E.bent([(z, -w, w) for z, w in ((-0.38, 0.14), (-0.3, 0.2), (0.24, 0.2), (0.34, 0.15), (0.38, 0.06))], M.main_paint(), c, "tool.L", 0.6, 0.03)
            E.bent([(z, -0.21, 0.21) for z in (-0.04, 0.04)], M.trim_paint(), c, "tool.L", 0.6, 0.02, 0.02)
            ball((0.06, 0.04, 0.06), c + V((0, -0.03, 0)), gold, "tool.L", 1)
        B.astride(g.parts, 64, 48)

    cast.person("a.", (2.8, 0, 0), lambda: mahout(M.linen(WHITE), trim), B.NO_LEGS)
    cast.person("b.", (4.4, 0, 0), spearman, B.NO_LEGS)
    ready = {"hand_R": (-0.36, -0.2, -0.14), "tool_R": (-0.05, -0.2, 1), "hand_L": (0.28, -0.3, -0.2), "chest": (4, 0, -6), "head": (0, 0, 6)}
    B.moves(
        "war-elephant", cast,
        {
            "a.": (NECK, DRIVING, [(0, {}), (0.24, {"hand_R": (-0.3, -0.1, 0.28), "tool_R": (0, -0.4, 1), "chest": (-6, 0, -8)}), (0.42, {"hand_R": (-0.2, -0.5, 0.0), "tool_R": (0.1, -1, -0.1), "chest": (12, 0, 6)}), (0.62, {}), (1, DRIVING)]),
            "b.": ((0, 0.3, 2.42), ready, [
                (0, {}),
                (0.26, {"hand_R": (-0.38, 0.14, 0.26), "tool_R": (0.04, -1, -0.12), "elbow_R": (-1, 0.5, 0.4), "chest": (-4, 0, -26), "head": (0, 0, 22)}),
                (0.42, {"hand_R": (-0.24, -0.5, 0.08), "tool_R": (0.02, -1, -0.42), "chest": (26, 0, 14), "head": (-12, 0, -10)}),
                (0.6, {}),
                (1, ready),
            ]),
        },
        True, 2, 2.3,
    )


def ballista_elephant():
    cast = E.Cast()
    B.bones(cast)
    deck = 2.42
    axis = V((0, -0.2, deck + 0.62))  # The groove in which the bolt lies.
    cast.add("string", "body", axis + V((0, 0.05, 0)), axis + V((0, 0.35, 0)))
    cast.add("bolt", "body", axis, axis + V((0, -0.6, 0)))
    main, trim, gold = M.main_cloth(), M.trim_cloth(), M.gold()
    B.body("#6f6864")
    B.dressed(main, trim, gold)
    wood, rope, steel = M.wood("#8a5a30"), M.linen("#cdb585"), M.steel()
    # A low platform with a rail carries the weapon.
    box((1.0, 1.3, 0.07), (0, 0.3, deck - 0.05), wood, "body", 0.02)
    for k in (-1, 1):
        box((0.09, 1.34, 0.16), (k * 0.42, 0.3, deck - 0.15), wood, "body", 0.02)
        box((0.05, 1.2, 0.2), (k * 0.5, 0.35, deck + 0.05), M.main_paint(), "body", 0.01)
        box((0.06, 1.24, 0.04), (k * 0.5, 0.35, deck + 0.16), gold, "body", 0.01)
        for y in (-0.05, 0.62):
            tube([(k * 0.46, y, deck - 0.05), (k * 0.74, y, 1.95), (k * 0.73, y, 1.5)], 0.025, rope, "body", 5)
    # The stand and the stock.
    for x, y in ((-0.2, -0.28), (0.2, -0.28), (0, 0.24)):
        tube([(x, y, deck), (0, -0.1, deck + 0.52)], 0.04, wood, "body", 6)
    box((0.13, 1.34, 0.1), axis + V((0, 0.13, -0.085)), M.wood("#a8743c"), "body", 0.02)
    for y in (-0.5, 0.0, 0.5):
        box((0.15, 0.06, 0.12), axis + V((0, y, -0.085)), gold, "body", 0.01)
    tube([axis + V((-0.2, 0.68, -0.08)), axis + V((0.2, 0.68, -0.08))], 0.035, wood, "body", 7)
    # Two bows, one behind the other. A cord joins their tips, so that both pull on the string.
    for y, reach, bend in ((-0.5, 0.82, 0.26), (-0.12, 0.62, 0.2)):
        pts = [axis + V((x * reach, y + bend * x * x, -0.02)) for x in (-1, -0.66, -0.33, 0, 0.33, 0.66, 1)]
        tube(pts, [0.016, 0.03, 0.042, 0.05, 0.042, 0.03, 0.016], M.surface("bamboo", "#c9a45a", 0.6, scale=8, vary=0.2), "body", 7)
        for x in (-0.33, 0.33):
            ball((0.05, 0.05, 0.05), axis + V((x * reach, y + bend * x * x, -0.02)), M.trim_paint(), "body", 1)
    for k in (-1, 1):
        tube([axis + V((k * 0.82, -0.24, -0.02)), axis + V((k * 0.62, 0.08, -0.02))], 0.011, rope, "body", 4)
        tube([axis + V((k * 0.62, 0.08, -0.02)), axis + V((0, 0.06, 0.0))], 0.012, rope, ["body", "string"], 4)
    tube([axis + V((0, 0.08, 0.01)), axis + V((0, -0.72, 0.01))], 0.018, M.wood("#c39a62"), "bolt", 6)
    lathe([(0.03, 0), (0.045, 0.05), (0, 0.2)], steel, "bolt", 6, axis + V((0, -0.7, 0.01)), (0, -1, 0))
    for a in (0, 120, 240):
        d = V((math.sin(math.radians(a)), 0, math.cos(math.radians(a))))
        plate([(0.01, 0), (0.06, 0.02), (0.06, 0.16), (0.01, 0.2)], 0.008, trim, "bolt", axis + V((0, 0.05, 0.01)), d, (0, -1, 0), 0)
    # Spare bolts in a basket.
    lathe([(0, 0), (0.1, 0), (0.12, 0.3), (0.1, 0.3), (0.09, 0.03)], M.surface("basket", "#b08a4c", 0.9, pattern="weave", scale=9), "body", 10, (0.34, 0.76, deck - 0.02))
    for i in range(5):
        a = i * 1.3
        tube([(0.34 + 0.04 * math.cos(a), 0.76 + 0.04 * math.sin(a), deck), (0.34 + 0.08 * math.cos(a), 0.76 + 0.08 * math.sin(a), deck + 0.7)], 0.012, M.wood("#c39a62"), "body", 4)
        ball((0.03, 0.03, 0.06), (0.34 + 0.08 * math.cos(a), 0.76 + 0.08 * math.sin(a), deck + 0.66), trim, "body", 1)

    def gunner():
        with group() as g:
            P.body(1, legs=M.skin(1), boots=M.skin(1), bare_arms=True, hair=BLACK, girth=1.06)
            D.torso(1)
            D.kilt(main, 0.62, 1.15)
            D.band(trim, 1.03, 1.13, 1.16)
            # The short patterned jacket and hair tied high of the soldiers carved at Angkor.
            P.cuirass(M.surface("flowered cloth", "#8a3a30", 0.9, pattern="weave", scale=8, second="#d9b24c"), girth=1.14)
            E.collar(gold, 0.19, 1.43, 1.54)
            D.armlets(gold)
            P.bracers(gold)
            D.topknot(BLACK, gold)
            D.headband(trim, 1.8, 0.045)
        # The gunner kneels behind the weapon.
        E.sit(g.parts, 100)

    no_hand = (*B.NO_LEGS, "tool.R")
    cast.person("a.", (2.8, 0, 0), lambda: mahout(M.linen(WHITE), main), B.NO_LEGS)
    cast.person("b.", (4.4, 0, 0), gunner, no_hand)
    aim = {"hand_R": (-0.16, -0.36, -0.12), "hand_L": (0.16, -0.36, -0.12), "chest": (10, 0, 0), "head": (-6, 0, 0)}

    def machine(f, clip, t):
        drawn = 0.42
        pull = drawn
        loaded = True
        if clip == "attack":
            pull = smooth(t, (0.41, drawn), (0.44, -0.06), (0.48, 0.03), (0.52, 0), (0.62, 0), (0.9, drawn), (1, drawn))
            loaded = t < 0.42 or t > 0.92
        elif clip == "die":
            pull, loaded = smooth(t, (0.1, drawn), (0.16, 0), (1, 0)), t < 0.12
        f.set("string", shift=(0, pull, 0))
        f.set("bolt", shift=(0, drawn, 0)) if loaded else f.put("bolt", E.UNSEEN)

    B.moves(
        "ballista-elephant", cast,
        {
            "a.": (NECK, DRIVING, [(0, {}), (0.3, {"hand_R": (-0.3, -0.3, -0.2), "head": (10, 0, 0), "chest": (14, 0, 0)}), (0.6, {}), (1, DRIVING)]),
            "b.": ((0, 0.88, deck + 0.14), aim, [
                (0, {}),
                (0.36, {"chest": (18, 0, 0), "head": (-10, 0, 0)}),
                (0.46, {"chest": (-4, 0, 0), "head": (4, 0, 0)}),
                (0.6, {"hand_R": (-0.12, -0.5, -0.1), "hand_L": (0.12, -0.5, -0.1), "chest": (22, 0, 0)}),
                (0.9, {"hand_R": (-0.12, -0.2, -0.1), "hand_L": (0.12, -0.2, -0.1), "chest": (-8, 0, 0)}),
                (1, aim),
            ]),
        },
        False, 1, 2.3, machine,
    )


# ---- Korea ----


def hwacha():
    cast = E.Cast()
    hub = V((0, 0.1, 0.62))
    cast.add("cart", None, hub, hub + V((0, -0.5, 0)))
    cast.add("wheels", "cart", hub, hub + V((0.4, 0, 0)))
    wood, iron, red = M.wood("#8a5a30"), M.iron(), M.surface("red paint", "#9a3a2c", 0.6, scale=6, vary=0.2, bump=0.1)
    for k in (-1, 1):
        G.wheel(hub + V((k * 0.78, 0, 0)), 0.62, "wheels", M.wood("#7b5431"), 12, 0.045, 0.08)
        # Two long arms to push the cart by, and the frame that holds the rack up.
        tube([(k * 0.52, -0.75, 0.72), (k * 0.52, 0.4, 0.72), (k * 0.46, 2.0, 0.8)], [0.055, 0.055, 0.035], wood, "cart", 7)
        tube([(k * 0.52, -0.5, 0.74), (k * 0.52, -0.42, 1.2)], 0.045, wood, "cart", 6)
        tube([(k * 0.52, 0.55, 0.74), (k * 0.52, 0.3, 0.96)], 0.045, wood, "cart", 6)
        tube([(k * 0.46, -0.72, 0.72), (k * 0.42, -0.86, 0.05)], 0.035, wood, "cart", 6)
    tube([hub - V((0.74, 0, 0)), hub + V((0.74, 0, 0))], 0.05, wood, "cart", 8)
    for y in (-0.65, 0.5, 1.2):
        box((1.08, 0.09, 0.09), (0, y, 0.72), wood, "cart", 0.015)
    # The rack: a deep box that points up and forwards, with a hole for every arrow.
    tilt = math.radians(32)
    out, up = V((0, -math.cos(tilt), math.sin(tilt))), V((0, math.sin(tilt), math.cos(tilt)))
    back = V((0, 0.42, 1.02))
    lean = (-math.degrees(tilt), 0, 0)
    mid = back + out * 0.42 + up * 0.3
    box((1.12, 0.8, 0.62), mid, M.main_paint(), "cart", 0.02, lean)
    for d in (0.06, 0.78):
        box((1.18, 0.09, 0.68), back + out * d + up * 0.3, M.trim_paint(), "cart", 0.015, lean)
    box((1.04, 0.03, 0.54), back + out * 0.832 + up * 0.3, E.dark(), "cart", 0, lean)
    for k in (-1, 1):
        plate(E.star(0.15, 8, 0.55), 0.03, M.gold(), "cart", mid + V((k * 0.572, 0, 0)), out, up, 0)
        ball((0.05, 0.05, 0.05), back + out * 0.82 + up * 0.6 + V((k * 0.52, 0, 0)), M.gold(), "cart", 1)
    paper, shaft = M.surface("paper", "#e6d3a6", 0.9, scale=7, vary=0.15), M.wood("#c39a62")
    # The arrows leave in two waves, so they are in two parts.
    for half in (0, 1):
        cast.add(f"arrows{half}", "cart", back + out * 0.8, back + out * 1.4)
        cast.add(f"flash{half}", "cart", back + out * 0.8, back + out * 1.2)
    columns, rows = 9, 5
    for i in range(columns):
        for j in range(rows):
            p = back + out * 0.76 + up * (0.09 + 0.105 * j) + V((-0.44 + 0.11 * i, 0, 0))
            b = f"arrows{(i + j) % 2}"
            tube([p, p + out * 0.4], 0.009, shaft, b, 4)
            tube([p + out * 0.1, p + out * 0.27], 0.027, (paper, red)[(i + j) % 2], b, 5)
            lathe([(0.018, 0), (0, 0.09)], iron, b, 4, p + out * 0.4, out)
    for half in (0, 1):
        for i in range(5):
            p = back + out * 0.84 + up * (0.14 + 0.32 * ((i + half) % 2)) + V((-0.42 + 0.21 * i, 0, 0))
            lathe([(0, 0), (0.07, 0.08), (0.1, 0.22), (0.04, 0.45), (0, 0.75)], E.flame(), f"flash{half}", 6, p, out)
    # Spare arrows stand in a tub, and a pot of coals.
    cast.add("stores", None, (1.2, -0.4, 0))
    lathe([(0, 0), (0.17, 0), (0.2, 0.34), (0.17, 0.34), (0.15, 0.03)], M.wood("#9a6a36"), "stores", 12, (1.2, -0.45, 0))
    for i in range(7):
        a = i * 0.95
        p, q = V((1.2 + 0.07 * math.cos(a), -0.45 + 0.07 * math.sin(a), 0.05)), V((1.2 + 0.14 * math.cos(a), -0.45 + 0.14 * math.sin(a), 0.82))
        tube([p, q], 0.01, shaft, "stores", 4)
        tube([p.lerp(q, 0.62), p.lerp(q, 0.82)], 0.026, (paper, red)[i % 2], "stores", 5)

    def crew(leader):
        def make():
            P.body(2, legs=M.linen("#e4dac4"), boots=M.leather("#2c211a"), sleeves=M.main_cloth(), hair=BLACK)
            D.baggy(M.linen("#e4dac4"), 0.125, 0.45)
            E.tunic(M.main_cloth(), 0.6, 1.35, None, 1.02)
            D.crossed_collar(M.linen(WHITE))
            # A dark sleeveless coat over the robe, tied with a sash.
            black = M.linen("#3a3a44")
            loft([((0, 0, 1.08), 0.225, 0.172), ((0, 0, 1.28), 0.24, 0.183), ((0, 0, 1.44), 0.238, 0.16), ((0, 0, 1.52), 0.12, 0.11)], black, "chest", 16, power=2.4)
            for k in (-1, 1):
                D.apron(black, 0.42, 0.07, 1.1, 0.19 * k)
            D.band(M.trim_cloth(), 1.06, 1.13, 1.22)
            D.moustache(BLACK, 0.055, 0.02)
            # The round felt hat with a wide brim and a red tassel.
            felt = M.surface("black felt", "#33291f", 0.95, scale=8, vary=0.2, bump=0.3, wear=0.4)
            E.bowl(felt, 1.8, 0.155, 0.17, 2.0)
            E.brim(felt, 1.83, 0.14, 0.29, 0.02, 0.018)
            lathe([(0.156, 0), (0.17, 0), (0.166, 0.035), (0.152, 0.035)], M.trim_cloth(), "head", 16, (0, 0.004, 1.835))
            silk = M.surface("red silk", "#a8322a", 0.7, scale=8, vary=0.2, bump=0.4)
            ball(0.024, (0, 0, 2.01), M.gold(), "head", 1)
            E.plume([(0, 0, 2.01), (0.05, 0.05, 2.04), (0.12, 0.1, 1.98), (0.17, 0.14, 1.88)], silk, thick=0.035)
            if leader:
                # The burning match, on a stick.
                tube([R - UP * 0.2, R + UP * 0.66], 0.016, M.wood("#7a4a28"), "tool.R", 6)
                tube([R + UP * 0.6, R + UP * 0.72], 0.028, M.linen("#6b5a45"), "tool.R", 6)
                ball((0.035, 0.035, 0.05), R + UP * 0.74, M.surface("ember", "#ff8a2a", 0.9, pattern="plain", vary=0.1, wear=0), "tool.R", 1)
            else:
                for i in range(4):
                    x = 0.03 * (i - 1.5)
                    tube([R + V((x, 0, -0.3)), R + V((x * 1.3, 0, 0.5))], 0.009, shaft, "tool.R", 4)
                    tube([R + V((x * 1.2, 0, 0.24)), R + V((x * 1.27, 0, 0.42))], 0.025, (paper, red)[i % 2], "tool.R", 5)

        return make

    cast.person("a.", (3.2, 0, 0), crew(True), G.FEW)
    cast.person("b.", (4.8, 0, 0), crew(False), G.FEW)

    def machine(f, clip, t):
        k = smooth(t, (0, 0), (0.2, 0), (0.7, 1), (1, 1)) if clip == "die" else 0
        kick = smooth(t, (0.38, 0), (0.44, 1), (0.6, 0.6), (0.9, 0), (1, 0)) if clip == "attack" else 0
        shake = 0.7 * math.sin(4 * math.pi * t) if clip == "walk" else 0
        f.set("cart", (2.5 * kick + shake + 5 * k, 15 * k, 0), (0, 0.12 * kick, -0.14 * k))
        f.set("wheels", (-11 * kick + (60 * t if clip == "walk" else 0), 18 * k, 0))
        f.put("stores", E.UNSEEN if clip == "walk" else f.moved[None])
        for half, start in ((0, 0.4), (1, 0.48)):
            # They shoot out of the rack, and are then drawn by the game.
            away = (t - start) / 0.05 if clip == "attack" else -1
            seen = away < 1 or t > 0.93
            shift = out * (1.4 * max(0, away)) if seen and t < 0.9 else V((0, 0, 0))
            f.set(f"arrows{half}", shift=shift) if seen else f.put(f"arrows{half}", E.UNSEEN)
            lit = clip == "attack" and 0 <= away <= 1.6
            f.set(f"flash{half}") if lit else f.put(f"flash{half}", E.UNSEEN)

    ready = {**G.STAND, "hand_R": (-0.34, -0.26, -0.24), "tool_R": (-0.1, -0.3, 1), "chest": (2, 0, 0)}
    hold = {**G.STAND, "hand_R": (-0.24, -0.3, -0.2), "tool_R": (0.3, -0.2, 1), "hand_L": (0.2, -0.32, -0.16), "chest": (3, 0, 0)}
    G.engine(
        "hwacha", cast,
        {"a.": (G.place(-1.25, 1.05, 40), G.place(-0.46, 2.1)), "b.": (G.place(1.3, 0.55, -50), G.place(0.46, 2.1))},
        {
            "a.": (ready, [
                (0, {}),
                (0.28, {"hand_R": (-0.1, -0.52, -0.1), "tool_R": (0.1, -1, 0.1), "chest": (18, 0, 12), "head": (-4, 0, 0), "hand_L": (0.2, -0.1, 0.3), "elbow_L": (1, -0.2, 0)}),
                (0.4, {"tool_R": (0.1, -1, -0.1)}),
                (0.52, {"chest": (-12, 0, 0), "head": (-10, 0, 0), "hips": (0, 0.06, -0.08)}),
                (0.78, {}),
                (1, ready),
            ]),
            "b.": (hold, [
                (0, {}),
                (0.32, {"chest": (12, 0, 0), "head": (6, 0, 0), "hips": (0, 0.05, -0.12)}),
                (0.55, {"head": (-16, 0, 20), "chest": (-4, 0, 0), "hips": (0, 0, -0.03)}),
                (0.8, {}),
                (1, hold),
            ]),
        },
        machine,
    )


ALL = {
    "units/light-chariot": light_chariot,
    "units/war-elephant": war_elephant,
    "units/ballista-elephant": ballista_elephant,
    "units/hwacha": hwacha,
}
