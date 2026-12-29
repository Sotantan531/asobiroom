"""blender -b -t 2 -P ops/brain-lift/model.py
Right half of the cabin, authored in metres, passenger eye at (0,0,1.61).
Mesh is mirrored by a Three group. +y points into the shaft.
"""
import math
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
bm = bmesh.new()
names = ['gunmetal', 'steel', 'rubber', 'alloy', 'brass', 'light', 'silk']

# Bevel can reorder the BMesh vertex table, so keep explicit references to
# the component. Index slicing would accidentally bevel parts a second time.
def finish(new, material, fillet=0):
    verts = set(new)
    edges = {e for v in new for e in v.link_edges}
    if fillet:
        verts.update(bmesh.ops.bevel(bm, geom=list(edges), offset=fillet,
                      segments=1, affect='EDGES', clamp_overlap=True)['verts'])
    faces = list({f for v in verts if v.is_valid for f in v.link_faces})
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    for f in faces:
        f.material_index = names.index(material)

def extrude(section, axis, start, end, mat, bevel=0):
    def xyz(pt, depth):
        values=list(pt)
        values.insert(axis,depth)
        return bm.verts.new(values)
    lower = [xyz(pt, start) for pt in section]
    upper = [xyz(pt, end) for pt in section]
    bm.faces.new(lower)
    bm.faces.new(upper)
    for i in range(len(section)):
        bm.faces.new([lower[i-1],lower[i],upper[i],upper[i-1]])
    finish(lower+upper, mat, bevel)

def panel(x,y,z,w,d,h,mat='steel',fillet=.008):
    extrude([(x-w/2,z-h/2),(x+w/2,z-h/2),(x+w/2,z+h/2),(x-w/2,z+h/2)],1,y-d/2,y+d/2,mat,fillet)

def tube(path,r,mat='steel',n=12):
    verts=[]
    path=[Vector(c) for c in path]
    for j,pt in enumerate(path):
        tangent=(path[min(len(path)-1,j+1)]-path[max(0,j-1)]).normalized()
        up=Vector((0,0,1)) if abs(tangent.z)<.96 else Vector((0,1,0))
        a=tangent.cross(up).normalized()*r
        b=tangent.cross(a)
        loop=[bm.verts.new(pt+a*math.cos(2*i*math.pi/n)+b*math.sin(2*i*math.pi/n)) for i in range(n)]
        verts.extend(loop)
        if j==0:
            bm.faces.new(loop)
        else:
            for i in range(n):
                f=bm.faces.new([prev[i-1],prev[i],loop[i],loop[i-1]])
                f.smooth = n>8
        prev=loop
    bm.faces.new(prev)
    finish(verts,mat)

# Sandwiched sill and stepped lintel. The band of light fits in a black gasket.
panel(1.37,3.20,.05,2.74,.27,.35,'gunmetal',.017)
panel(1.37,3.06,.185,2.74,.09,.11,'alloy')
panel(1.37,3.015,.178,2.74,.01,.032,'light',0)
panel(1.37,3.17,3.13,2.74,.30,.32,'gunmetal',.018)
panel(1.37,3.10,2.976,2.74,.11,.07,'steel')
panel(1.37,3.04,2.962,2.74,.014,.018,'light',0)
extrude([(1.67,3.24),(2.72,3.24),(2.72,2.29),(2.47,2.36),(2.2,2.79),(1.89,2.84)],1,2.78,3.23,'gunmetal',.025)
extrude([(1.75,3.17),(2.61,3.17),(2.61,2.5),(2.4,2.57),(2.23,2.85),(1.96,2.90)],1,2.755,2.81,'alloy',.01)
for i in range(7):
    panel(2.28+i*.043,2.750,3-(i*.027),.019,.012,.13+i*.047,'rubber',.002)
# Structural column with inset edge lights and machined panel breaks
extrude([(2.13,3.26),(2.13,3.01),(2.33,2.81),(2.62,2.81),(2.62,3.26)],2,0,3.15,'gunmetal',.024)
panel(2.14,2.995,1.56,.05,.05,2.55,'steel')
panel(2.138,2.968,1.56,.028,.024,2.53,'light',.003)
panel(2.34,2.80,1.54,.057,.08,2.48,'brass',.006)
for z in (.6,1.48,2.36):
    extrude([(2.17,2.95),(2.29,2.83),(2.33,2.83),(2.17,2.99)],2,z-.42,z+.42,'alloy',.009)
    panel(2.47,2.774,z,.16,.06,.81,'steel')
    for h in (z-.35,z+.35):
        tube([(2.47,2.737,h),(2.47,2.75,h)],.028,'rubber',8)
        tube([(2.47,2.73,h),(2.47,2.744,h)],.018,'steel',6)
# Rubber lower bumper, bevelled corner, cast hinge
extrude([(1.92,3.04),(1.92,2.86),(2.35,2.52),(2.63,2.52),(2.63,3.04)],2,.03,.62,'alloy',.017)
extrude([(1.90,3.04),(1.90,2.82),(2.35,2.47),(2.63,2.47),(2.63,3.04)],2,.25,.43,'rubber',.015)
# Brushed rail curves around the occupant. End inserts and spaced collars.
def rail(z,r,mat):
    pts=[(0,2.82,z),(1.89,2.82,z)]
    for i in range(1,9):
        a=math.pi*i/16
        pts.append((1.89+.26*math.sin(a),2.56+.26*math.cos(a),z))
    tube(pts+[(2.15,0,z)],r,mat,16)
rail(.916,.044,'steel')
rail(.814,.018,'alloy')
for x in (.72,1.82):
    tube([(x,3.126,.885),(x,2.82,.885)],.035,'alloy')
    tube([(x,3.112,.885),(x,3.07,.885)],.077,'steel')
    tube([(x-.054,2.82,.916),(x+.054,2.82,.916)],.049,'rubber')
    tube([(x-.032,2.82,.916),(x+.032,2.82,.916)],.052,'brass')
    panel(x,2.818,.854,.06,.051,.127,'steel',.005)

# Along the side and behind the rider, struts, top lights, inner cheek.
panel(2.49,1.0,.13,.21,3,.31,'gunmetal')
panel(2.49,1.0,3.08,.25,3,.27,'steel')
panel(2.35,1,2.97,.049,3,.054,'silk')
panel(2.44,.85,1.52,.16,.15,2.94,'gunmetal')
panel(2.35,.85,1.56,.04,.04,2.53,'light')
panel(1.37,-.51,1.58,2.74,.28,.24,'gunmetal')
panel(1.37,1.3,3.25,2.74,3.67,.15,'alloy')
for x in (.59,1.97):
    panel(x,1.5,3.14,.11,3.2,.075,'silk',.013)
    panel(x,1.5,3.15,.19,3.2,.075,'rubber',.016)
mesh=bpy.data.meshes.new("Car")
bm.to_mesh(mesh)
bm.free()
obj=bpy.data.objects.new("Car",mesh)
bpy.context.collection.objects.link(obj)
for mat in names:
    mesh.materials.append(bpy.data.materials.new(mat))
obj.select_set(True)
bpy.context.view_layer.objects.active=obj
path=Path(__file__).resolve().parents[2]/"brain-lift/art/cabin.glb"
bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_texcoords=False,export_tangents=False)
