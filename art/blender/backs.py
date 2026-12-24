"""Finds surfaces that face the wrong way, which the map does not draw. Usage: backs.py <files.glb>

Looks at each model from where the player does, and says how much of what is seen is the back of a surface.
"""
import sys

import bpy
from mathutils import Vector as V

STEPS = 90


def share(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    graph = bpy.context.evaluated_depsgraph_get()
    corners = [o.matrix_world @ V(c) for o in bpy.data.objects if o.type == "MESH" for c in o.bound_box]
    middle = sum(corners, V()) / len(corners)
    reach = max((c - middle).length for c in corners)
    seen = backs = 0
    for way in (V((0, 0.62, -0.78)), V((0.4, 0.5, -0.77)), V((-0.4, 0.5, -0.77))):
        way.normalize()
        across = way.cross(V((0, 0, 1))).normalized()
        up = across.cross(way)
        for i in range(STEPS):
            for j in range(STEPS):
                aim = middle + reach * ((i * 2 / STEPS - 1) * across + (j * 2 / STEPS - 1) * up)
                hit, _, normal, *_ = bpy.context.scene.ray_cast(graph, aim - way * reach * 3, way)
                seen += hit
                backs += hit and normal.dot(way) > 0
    return 100 * backs / max(seen, 1)


for path in sys.argv[1:]:
    print(f"{share(path):5.1f}% backs  {path}", flush=True)
