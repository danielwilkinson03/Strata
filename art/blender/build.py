"""Builds models. Usage: /opt/blender/bin/python art/blender/build.py units_ancient.units/warrior [more...]

Name a set to build all of it. Each model is saved for the game and pictured in shots/models.
"""
import importlib
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "sets"))

import kit  # noqa: E402


def main():
    for want in sys.argv[1:]:
        name, _, one = want.partition(".")
        found = importlib.import_module(name)
        for key, make in found.ALL.items():
            if one and key != one:
                continue
            kit.reset()
            make()
            getattr(found, "show", show)(key)


def show(key):
    import bpy

    clips = [a.name for a in bpy.data.actions]
    if not clips:
        kit.picture(key)
        return
    size = max(next(o for o in bpy.data.objects if o.type == "MESH").dimensions)
    close = {"centre": (0, 0, 0.95), "reach": 1.05} if size < 2.8 else {}
    for clip in clips:
        length = int(bpy.data.actions[clip].frame_range[1])
        share = {"attack": 0.44, "die": 1.0, "walk": 0.25}.get(clip, 0)
        kit.picture(f"{key}-{clip}", clip=clip, frame=int(length * share), **close)


main()
