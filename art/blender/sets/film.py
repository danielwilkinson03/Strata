"""What only the film of a finished wonder shows: the scaffold it is built in.

Timber pole scaffolds, lashed together and floored with planks, were used from ancient Egypt to the 1900s:
https://en.wikipedia.org/wiki/Scaffolding
"""
import random

import materials as M
from kit import box, save, tube

HALF = 2.95
LIFT = 1.15
LEVELS = 8


def scaffold():
    rng = random.Random(4)
    # The game dyes the poles, so that later ages build in steel.
    pole = M.surface("scaffold-pole", "#e2d6c4", rough=0.8, mask=1.0, pattern="wood", scale=5, vary=0.3)
    plank = M.wood("#a07a4c")
    rope = M.linen("#b79f70")
    posts = [-HALF, -HALF / 3, HALF / 3, HALF]
    top = LEVELS * LIFT
    # Each side is built once and turned: along is the way the wall runs, out is away from the wonder.
    for turn in range(4):

        def at(along, out, z, turn=turn):
            x, y = along, -out
            for _ in range(turn):
                x, y = -y, x
            return (x, y, z)

        for i, a in enumerate(posts):
            lean = rng.uniform(-0.04, 0.04)
            tube([at(a, HALF, -0.3), at(a + lean, HALF, top + rng.uniform(0.1, 0.5))], 0.06, pole, sides=5)
            if i in (1, 2):
                tube([at(a, HALF - 0.5, -0.3), at(a, HALF - 0.5, top)], 0.045, pole, sides=4)
        for level in range(1, LEVELS + 1):
            z = level * LIFT
            over = rng.uniform(0.1, 0.35)
            tube([at(-HALF - over, HALF + 0.05, z), at(HALF + over, HALF + 0.05, z)], 0.045, pole, sides=4)
            tube([at(-HALF, HALF + 0.05, z + 0.5), at(HALF, HALF + 0.05, z + 0.5)], 0.03, pole, sides=4)
            # Floors do not reach all the way round, as on a real one.
            start = rng.choice([-1, -1 / 3])
            length = HALF * (4 / 3 if start > -1 or rng.random() < 0.5 else 2)
            middle = start * HALF + length / 2
            x, y, _ = at(middle, HALF - 0.26, z)
            size = (length, 0.5, 0.06) if turn % 2 == 0 else (0.5, length, 0.06)
            # Floors that meet at a corner lie on top of each other, not in each other.
            box(size, (x, y, z + 0.05 + 0.065 * (turn % 2)), plank, bevel=0)
            for a in posts[1:3]:
                box((0.17, 0.17, 0.12), at(a, HALF, z), rope, bevel=0)
        for level in range(0, LEVELS, 2):
            a = posts[(level // 2 + turn) % 3]
            z = level * LIFT
            tube([at(a, HALF + 0.09, z), at(a + 2 * HALF / 3, HALF + 0.09, z + 2 * LIFT)], 0.035, pole, sides=4)
    save("film/scaffold", texture=512, limit=5000, samples=24)


ALL = {"film/scaffold": scaffold}
