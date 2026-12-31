"""blender -b --factory-startup --python-exit-code 1 -P ops/ore-sushi/check-glb.py -- <ore-sushi.glb>"""

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
target = Path(sys.argv[-1]).resolve()
assert bpy.ops.import_scene.gltf(filepath=str(target)) == {"FINISHED"}
bpy.context.view_layer.update()
roots = [o for o in bpy.context.scene.objects if o.parent is None]
assert {o.name for o in roots} == {"サーモン", "マグロ", "たまご", "えび", "いくら", "大トロ"}
for root in roots:
    meshes = [o for o in root.children_recursive if o.type == "MESH"]
    vertices = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    low = Vector(map(min, zip(*vertices)))
    high = Vector(map(max, zip(*vertices)))
    dims = high - low
    assert 0.169 < dims.x < 0.171 and 0.169 < dims.y < 0.171
    assert 0.035 < dims.z < 0.10 and abs(low.z) < 0.0001
    assert all(math.isfinite(c) for v in vertices for c in v)
    assert all(m.data.materials[0].use_nodes for m in meshes)
    print(root.name, len(vertices), "vertices", tuple(round(c * 1000, 2) for c in dims), "mm")
assert len([i for i in bpy.data.images if i.size[0] == 1024 and i.size[1] == 1024]) >= 2
print("GLB PASS")
