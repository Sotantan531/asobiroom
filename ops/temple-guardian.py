"""Blender 4.3: blender -b -t 2 -P ops/temple-guardian.py
Original seated jaguar, Y-up here. The UV layer stores the inlay type and baked
hemispherical accessibility, consumed by temple.js. No linked files required.
"""
from pathlib import Path
from math import sin, cos, pi, sqrt
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

shell, bronze, gold, ebony, electrum, eye = range(6)
points, faces, layers = [], [], []


def join(rings, finish, cap=True):
    n, start = len(rings[0]), len(points)
    for i, ring in enumerate(rings):
        for a in ring:
            x, y, z = a
            points.append((x, -z, y))
            layers.append(finish)
        if not i:
            continue
        j = start + i * n
        for k in range(n):
            a = j + k
            b = j + (k+1) % n
            faces.append([a-n, a, b, b-n])
    if cap:
        faces.append([start+k for k in range(n)])
        faces.append([len(points)-k-1 for k in range(n)])


def power(x, e):
    return (1 if x > 0 else -1) * abs(x)**e


def sculpt(finish, rows, n=12, square=.82, roll=0., pivot=(0., 0.)):
    """Y, width, depth, x-offset, z-offset at every cross section."""
    rings = []
    for y, w, d, cx, cz in rows:
        ring = []
        for i in range(n):
            a = 2*pi*i/n
            x = cx + w*power(cos(a), square)
            z = cz + d*power(sin(a), square)
            dx, dy = x - pivot[0], y - pivot[1]
            ring.append((pivot[0]+dx*cos(roll)-dy*sin(roll),
                         pivot[1]+dx*sin(roll)+dy*cos(roll), z))
        rings.append(ring)
    join(rings, finish)


def relief(finish, x, y, z, w, h, d, tilt=0., n=10, square=.84):
    rings = [(-1,.39),(-.63,.85),(-.16,1),(.48,.94),(.89,.62),(1.,.26)]
    sculpt(finish, [(y+a*h,w*b,d*b,x,z) for a,b in rings],
           n, square, tilt, (x,y))


def ring(finish, x, y, z, size, band, vertical=False, n=16, depth=1):
    rings = []
    for j in range(n+1):
        a = j * 2*pi/n
        row = []
        for i in range(6):
            b = -i*pi/3
            r = size + cos(b)*band
            u, v, t = cos(a)*r, sin(a)*r, sin(b)*band
            row.append((x+u,y+v,z-t) if vertical else (x+u,y+t,z+v*depth))
        rings.append(row)
    join(rings,finish,False)


bpy.ops.wm.read_factory_settings(use_empty=True)

# Arched back, sloping breast and collar. Front of sculpture faces +z.
sculpt(shell, [
    (.0,.59,.67,0,-.36),(.24,.66,.74,0,-.32),(.7,.61,.76,0,-.26),
    (1.23,.56,.76,0,-.11),(1.53,.64,.7,0,.06),(1.77,.59,.63,0,.1),
    (1.99,.48,.5,0,.12),(2.19,.35,.42,0,.18)],16)
for h,r in [(1.54,.666),(1.68,.681),(1.82,.641)]:
    ring(bronze,0,h,.08,r,.073,depth=1.08)
    ring(gold,0,h+.034,.08,r+.048,.027,depth=1.08)
for i in range(7):
    a = (i-3)*.213
    relief(gold,.64*sin(a),1.53-abs(cos(a))*.06,.13+.68*cos(a),.055,.105,.053,a*.56,8)
ring(gold,0,1.29,.738,.172,.05,True)
relief(bronze,0,1.29,.75,.158,.158,.083)
relief(electrum,0,1.29,.81,.072,.072,.069)
# Substantial brow, muzzle, lower jaw and nose.
sculpt(shell, [
    (1.84,.37,.36,0,.26),(2.,.56,.49,0,.27),(2.23,.69,.58,0,.31),
    (2.53,.7,.57,0,.29),(2.77,.59,.5,0,.25),(2.89,.42,.35,0,.24),
    (2.93,.2,.15,0,.19)],16,.73)
sculpt(shell, [(1.76,.31,.21,0,.83),(1.84,.4,.34,0,.87),
               (1.94,.44,.38,0,.86),(1.98,.39,.34,0,.84)])
relief(ebony,0,2.086,.89,.395,.18,.29)
relief(shell,0,2.438,.842,.245,.26,.293)
sculpt(ebony, [(2.246,.092,.064,0,1.282),(2.317,.201,.095,0,1.3),
              (2.39,.233,.084,0,1.302),(2.42,.189,.045,0,1.288)],10)
for side in (-1,1):
    # Hindquarter and foreleg. Lifted heel and distinct knuckle articulation.
    sculpt(shell,[
        (.0,.317,.5,side*.47,-.46),(.19,.382,.618,side*.5,-.51),
        (.51,.434,.59,side*.458,-.522),(.83,.362,.51,side*.483,-.56),
        (1.01,.31,.39,side*.44,-.59),(1.08,.18,.2,side*.445,-.58)],12)
    sculpt(shell, [
        (.05,.23,.31,side*.426,.563),(.28,.201,.246,side*.419,.494),
        (.59,.164,.204,side*.415,.43),(.92,.196,.249,side*.421,.364),
        (1.18,.238,.309,side*.437,.296),(1.43,.285,.354,side*.42,.237),
        (1.6,.239,.323,side*.42,.244),(1.738,.181,.204,side*.37,.176)],12)
    relief(shell,side*.426,.186,.739,.3,.175,.337)
    for i in range(4):
        u = side*(.423+(i-1.5)*.139)
        z = .967-.037*(i-1.52)**2
        relief(shell,u,.127,z,.081,.122,.221,0.,8)
        relief(bronze,u,.091,z+.191,.048,.069,.088,0.,8)
    for y in (.397,.495):
        ring(gold,side*.417,y,.463,.207,.036,False,12,1.12)
    # Fan of individually carved feather-like guard plates, ear and rosette.
    for i in range(5):
        h = 1.619+i*.175
        w = side*(.644 + .052*i)
        relief(bronze,w,h,.06,.184,.539,.178,-side*1.04,8,.65)
        relief(gold,w,h,.197,.086,.455,.057,-side*1.04,8,.55)
    relief(shell,side*.577,2.742,.147,.262,.282,.22,-side*.23)
    relief(ebony,side*.598,2.79,.294,.169,.15,.067)
    ring(gold,side*.591,2.757,.279,.173,.037,True,12)
    ring(gold,side*.7,2.305,.533,.149,.046,True,12)
    relief(bronze,side*.701,2.303,.53,.14,.14,.059)
    relief(gold,side*.702,2.303,.581,.082,.082,.049)
    # Zygoma, recessed eye socket, lid, pupil, lip and nostrils.
    relief(shell,side*.464,2.225,.721,.18,.34,.19,-side*.403)
    for layer,y,z,w,h,d in [
        (ebony,2.539,.825,.226,.133,.108),
        (gold,2.533,.896,.156,.083,.073),
        (bronze,2.528,.948,.067,.061,.041),
        (eye,2.53,.988,.012,.033,.013),
        (shell,2.688,.788,.33,.122,.19),
        (bronze,2.749,.914,.291,.069,.08)]:
        relief(layer,side*.322,y,z,w,h,d,side*.31)
    relief(shell,side*.207,2.296,1.065,.271,.172,.26,side*.103,12,.69)
    relief(bronze,side*.148,2.361,1.381,.064,.021,.028,side*.306,8)
    for j in range(3):
        relief(bronze,side*(.243+.062*j),2.286+.03*(j%2),1.329-.022*j,
               .021,.014,.016,0,6)
    # Pairs of opening fangs, upper incisors and lower canines.
    sculpt(electrum,[(1.957,.012,.014,side*.292,1.229),
                      (2.052,.048,.056,side*.313,1.254),
                      (2.199,.082,.068,side*.322,1.252)],8)
    sculpt(electrum,[(1.926,.058,.059,side*.351,1.126),
                      (2.093,.012,.013,side*.351,1.135)],8)
    for i in range(3):
        relief(bronze,side*(.039+.079*i),2.147,1.242,.038,.059,.047,0,6,.54)
# Stepped solar crown.
sculpt(bronze,[(2.806,.477,.391,0,.317),(2.859,.575,.542,0,.285),
              (2.966,.532,.468,0,.265),(3.004,.427,.392,0,.259)],16)
ring(gold,0,2.919,.282,.553,.029)
relief(gold,0,2.868,.884,.125,.155,.07,0.,8,.54)
relief(ebony,0,2.88,.951,.061,.081,.028,0.,8,.54)

mesh = bpy.data.meshes.new('Jaguar')
mesh.from_pydata(points, [], faces)
mesh.update()
assert not mesh.validate()
obj = bpy.data.objects.new('Jaguar', mesh)
bpy.context.collection.objects.link(obj)
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
for p in mesh.polygons:
    p.use_smooth = True
# Merge closed loops then use edit-mode recalculation for consistent normals.
attr = mesh.attributes.new('finish','FLOAT','POINT')
for j,finish in enumerate(layers):
    attr.data[j].value = finish
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=1e-5)
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.context.view_layer.update()

tree = BVHTree.FromObject(obj,bpy.context.evaluated_depsgraph_get())
xyz = []
count = 24
for j in range(count):
    h = sqrt((j+.5)/count)
    x = sqrt(1-h**2)
    xyz.append(Vector((x*cos(j*2.39996),x*sin(j*2.39996),h)))
ambient = []
for v in mesh.vertices:
    rotation = v.normal.to_track_quat('Z','Y')
    access = 0.
    for d in xyz:
        _,_,_,distance = tree.ray_cast(v.co+v.normal*.003,rotation @ d,.53)
        access += 1 if distance is None else min(1,distance*2.)*.86
    ambient.append(.17+.83*access/count)
uv = mesh.uv_layers.new(name='Finish_AO')
attr = mesh.attributes['finish']
for i, loop in enumerate(mesh.loops):
    j = loop.vertex_index
    uv.data[i].uv = ((attr.data[j].value+.5)/8,1-ambient[j])

# One distant mesh in the same GLB; the importer selects it by triangle count.
low = obj.copy()
low.data = obj.data.copy()
bpy.context.collection.objects.link(low)
bpy.context.view_layer.objects.active = low
dec = low.modifiers.new('Distant carving', 'DECIMATE')
dec.ratio = .165
dec.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=dec.name)
low.data.validate()
low.data.update()
bpy.ops.object.select_all(action='DESELECT')
low.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.quads_convert_to_tris(quad_method='BEAUTY',ngon_method='BEAUTY')
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode='OBJECT')
for face in low.data.polygons:
    face.use_smooth = False
low.data.update()
assert not low.data.validate()
path = Path(__file__).resolve().parents[1]/'treasure-rail'/'temple-guardian.glb'
bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_yup=True,
                          export_materials='NONE',export_animations=False)
print(len(mesh.vertices),'vertices',len(mesh.loop_triangles),'triangles',path.stat().st_size,'bytes')
