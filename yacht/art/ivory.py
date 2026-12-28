"""Run from yacht with blender -b --factory-startup --python art/ivory.py.

Construct in millimetres in the game's Y-up coordinates. The three parts of
the rounded box share their boundary vertices. Each face is nine patches
with round wells cut into the required patches, including a burnished lip.
"""
import bpy
import bmesh
from math import sqrt
from itertools import product
from pathlib import Path
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
positions, triangles, normals, colors, lookup = [], [], [], [], {}
ivory = (1.0, 0.89, 0.69)
red, ink = (0.52, 0.006, 0.012), (0.005, 0.009, 0.016)
axis = [Vector(v) for v in [(1, 0, 0), (0, 1, 0), (0, 0, 1)]]
radius, steps = 2.8, 6
core, delta = 10 - radius, 4.8
pips = {
    1: [4], 2: [0, 8], 3: [0, 4, 8],
    4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
}

def vertex(p, n, c=ivory):
    p = Vector(p)
    key = tuple(round(x, 4) for x in p)
    if key not in lookup:
        lookup[key] = len(positions)
        positions.append(p)
        normals.append(Vector(n).normalized())
        colors.append((*c, 1))
    return lookup[key]

def face(*v):
    a, b, c = (positions[i] for i in v[:3])
    d = (b - a).cross(c - a).dot(normals[v[0]])
    assert abs(d) > 1e-6, v
    triangles.append(v if d > 0 else v[::-1])

def patch(center, n, u, v, pip):
    directions = []
    ring = []
    for right, up in [(u,v),(v,-u),(-u,-v),(-v,u)]:
        for i in range(steps):
            offset = (right * (i * 2 / steps - 1) - up) * (delta / 2)
            ring.append(vertex(center + offset, n))
            directions.append(offset.normalized())
    paint = red if pip == 1 else ink
    if pip:
        # Radius, depression, inward normal slope, pigment. The slight colour
        # falloff on the floor represents occlusion in the enamel recess.
        for r, z, slope, color in [
            (1.94, 0, 0, ivory), (1.80, .018, .3, ivory),
            (1.68, .084, .72, ivory), (1.63, .122, .80, paint),
            (1.36, .300, .58, paint), (.94, .472, .33, paint),
            (.49, .580, .15, paint),
        ]:
            row = [vertex(center + t * r * (1.14 if pip == 1 else 1) - n * z,
                          n - t * slope, color) for t in directions]
            for i in range(len(row)):
                face(ring[i-1], ring[i], row[i], row[i-1])
            ring = row
    middle = vertex(center - n * (.616 if pip else 0), n, paint if pip else ivory)
    for i in range(len(ring)):
        face(ring[i-1], ring[i], middle)

# Same world normals as physics.ts, opposite faces sum to seven.
for i, value in enumerate([2, 1, 3]):
    for sign in (-1, 1):
        value_here = value if sign > 0 else 7-value
        n, u, v = sign * axis[i], axis[(i+1)%3], axis[(i+2)%3]
        for j in range(9):
            center = n * 10 + (u*(j%3-1) + v*(j//3-1)) * delta
            patch(center, n, u, v, value_here if j in pips[value_here] else None)
    # Tangent quarter cylinders along each edge.
    for s, t in product((-1, 1), repeat=2):
        a, b = s * axis[(i+1)%3], t * axis[(i+2)%3]
        row = []
        for m in range(steps+1):
            n = (a * (steps-m) + b * m).normalized()
            line = (a + b) * core + n * radius
            prev, row = row, [vertex(line + axis[i]*(j*delta/steps - core), n)
                              for j in range(steps*3+1)]
            if m:
                for j in range(steps*3):
                    face(prev[j], prev[j+1], row[j+1], row[j])

for octant in product((-1, 1), repeat=3):
    center = Vector(octant) * core
    def corner(i, j):
        n = Vector((i*octant[0], j*octant[1], (steps-i-j)*octant[2])).normalized()
        return vertex(center + n*radius, n)
    for i in range(steps):
        for j in range(steps-i):
            face(corner(i,j), corner(i+1,j), corner(i,j+1))
            if i+j < steps-1:
                face(corner(i+1,j), corner(i+1,j+1), corner(i,j+1))

def blender(v):
    return (v.x, -v.z, v.y)

mesh = bpy.data.meshes.new("Ivory")
mesh.from_pydata([blender(v/1000) for v in positions], [], triangles)
mesh.update()
assert not mesh.validate()
check = bmesh.new()
check.from_mesh(mesh)
assert all(e.is_manifold and e.is_contiguous for e in check.edges)
check.free()
for polygon in mesh.polygons:
    polygon.use_smooth = True
mesh.normals_split_custom_set_from_vertices([blender(n) for n in normals])
pigment = mesh.color_attributes.new(name="enamel", type="BYTE_COLOR", domain="POINT")
for i, rgba in enumerate(colors):
    pigment.data[i].color = rgba
# A continuous oblique projection for micron-scale roughness variation.
uv = mesh.uv_layers.new()
for i, loop in enumerate(mesh.loops):
    x, y, z = positions[loop.vertex_index]
    uv.data[i].uv = ((x + .56*z + .28*y)/16, (y + .41*x - .7*z)/16)
obj = bpy.data.objects.new("Yacht 20 mm", mesh)
bpy.context.scene.collection.objects.link(obj)
print("Verified manifold die", len(positions), "vertices", len(mesh.loop_triangles), "triangles")
bpy.ops.export_scene.gltf(filepath=str(Path(__file__).resolve().parents[1]/"models/ivory.glb"),
                          export_format='GLB', export_materials='NONE', export_animations=False,
                          export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True)
