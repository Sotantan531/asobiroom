"""Run blender -b -P ../ops/kanji-fleet.py in kanji-travelers.
Lofts use Three world axes. Keep origin, material names and one mesh per glb.
"""
import bpy as b
from math import sin,cos,tau
ops=b.ops
ops.wm.read_factory_settings(use_empty=True)
materials={}
for name in "hull metal shadow glass red ember gold ice white blue yellow".split():
    materials[name]=b.data.materials.new(name)
def solid(verts,faces,names,smooth=True,bevel=0):
    data=b.data.meshes.new("Shell")
    data.from_pydata(verts,[],faces)
    data.update()
    for mat in materials.values(): data.materials.append(mat)
    for f,c in zip(data.polygons,names):
        f.material_index=data.materials.find(c)
        f.use_smooth=smooth
    ob=b.data.objects.new("section",data)
    b.context.collection.objects.link(ob)
    if bevel:
        mod=ob.modifiers.new("rolled edge","BEVEL")
        mod.width=bevel
        mod.segments=2
        mod.harden_normals=True
        b.context.view_layer.objects.active=ob
        ops.object.modifier_apply(modifier=mod.name)
def lathe(x,y,rows,n=32):
    verts=[];faces=[];names=[]
    for z,r,c,*aspect in rows:
        j=len(verts)
        for i in range(n):
            a=tau*i/n
            verts.append((x+r*cos(a),y+r*(aspect or [1])[0]*sin(a),z))
            if j:
                p=j+i;q=j+(i+1)%n
                faces.append((p-n,q-n,q,p));names.append(c)
    faces.extend([list(reversed(range(n))),list(range(len(verts)-n,len(verts)))])
    solid(verts,faces,names+[rows[0][2],rows[-1][2]])
def plate(x,y,pts,h,c):
    vs=[(x+i,y+d*h,j) for d in [-.5,.5] for i,j in pts]
    n=len(pts)
    fs=[list(range(n)),list(range(n,2*n))[::-1]]+[(i+n,(i+1)%n+n,(i+1)%n,i) for i in range(n)]
    area=sum(i*pts[(k+1)%n][1]-j*pts[(k+1)%n][0] for k,(i,j) in enumerate(pts))
    solid(vs,[f if area>0 else f[::-1] for f in fs],[c]*len(fs),False,h*.23)
def fan(x,y,z,r):
    rows=[(-4,.22,'metal'),(-3,.82,'hull'),(-2.4,1,'hull'),(-2.28,1.01,'shadow'),(-1.8,1,'ember' if k==2 else 'hull'),(-1.75,1,'gold'),(-1.36,1,'shadow'),(-1.24,1.04,'metal'),(-.6,1,'metal'),(-.52,1.02,'blue'),(-.4,.99,'shadow'),(-.12,.93,'metal'),(0,.92,'metal'),(.01,.75,'gold'),(-.3,.71,'shadow'),(-.29,.57,'ice')]
    lathe(x,y,[(z+d*r,r*s,c) for d,s,c in rows])
    for i in range(12):
        a=i*tau/12
        lathe(x+cos(a)*r*.98,y+sin(a)*r*.98,[(z-.93*r,.05*r,'shadow'),(z-.58*r,.05*r,'metal')],6)
def dial(r,y,z):
    lathe(0,y,[(z-.33,.65*r,'shadow'),(z-.16,r,'metal'),(z-.1,1.04*r,'shadow'),(z-.04,1.01*r,'metal'),(z,r*.92,'gold'),(z,r*.85,'ice'),(z-.02,r*.79,'glass')])
    for i in range(12):
        a=i*tau/12
        lathe(.69*r*sin(a),y+.69*r*cos(a),[(z-.04,.019,'blue'),(z,.011 if i%3 else .021,'white')],6)
    for dx,dy in [(.5,.35),(-.25,.33)]:
        solid([(-.012,y,z+.003),(.012,y,z+.003),(dx*r,y+dy*r,z+.003)],[(0,1,2)],['white'],False)
    lathe(0,y,[(z,.035,'gold'),(z+.01,.02,'white')],12)
for k in range(4):
    ops.object.select_all(action='SELECT')
    ops.object.delete()
    if k in (0,1):
        m='hull' if not k else 'metal'
        lathe(0,0,[(-2,.01,'metal'),(-1.2,.28,m,.74),(-.48,.48,m,.71),(.25,.61,m,.58),(.84,.54,m,.56),(.94,.48,'shadow',.58),(1.12,.33,'metal',.7),(1.13,.25,'shadow',.5)])
        lathe(0,.21,[(-1.2,.01,m),(-.73,.23,'glass'),(-.41,.27,'glass'),(-.37,.272,m),(-.11,.23,'glass'),(.08,.105,'glass'),(.1,.09,'gold')])
        for d in [-1,1]:
            if k:
                wing=[(.2,-1.04),(1.44,-.27),(1.84,.64),(1.68,1.03),(.23,.93)]
                inset=[(.56,-.49),(1.32,-.09),(1.58,.67),(.58,.62)]
            else:
                wing=[(.13,-1.52),(2.22,.75),(2.27,.99),(.2,.87)]
                inset=[(1.03,-.41),(1.5,.11),(1.87,.95),(1.37,.92)]
            def panel(pts,y,h,c): plate(0,y,[(d*u,v) for u,v in pts],h,c)
            panel(wing,-.06,.18,'shadow')
            panel(wing,.01,.12,m)
            panel(inset,.078,.018,'ice' if k else 'red')
            for j in range(6):
                panel([(.7,.06*j+.07),(1,.06*j+.1),(1,.06*j+.13),(.7,.06*j+.1)],.1,.024,'shadow')
            panel([(.92,.8),(1.65,.81),(1.58,.86),(.92,.86)],.076,.025,'ice')
            fan(d*(.64 if k else .49),-.05,1.24,.3)
        if k: dial(.35,.1,1.32)
        else:
            plate(0,.335,[(-.07,-.12),(.07,-.12),(.11,.74),(-.11,.74)],.035,'red')
            for i in range(4):plate(0,-.085+i*.056,[(-.14,1.09),(.14,1.09),(.14,1.155),(-.14,1.155)],.022,'metal')
    if k==2:
        lathe(0,0,[(-2.56,.012,'metal'),(-2.15,.18,'ember'),(-1.83,.27,'hull'),(-1.72,.29,'ember'),(-1.3,.34,'hull'),(-1.2,.35,'shadow'),(-1.05,.35,'metal'),(-.22,.35,'hull'),(-.12,.36,'shadow'),(.01,.36,'ember'),(.47,.35,'hull'),(.54,.36,'metal'),(1.35,.36,'shadow')])
        for d in [-1,1]:
            lathe(d*.57,0,[(-.85,.015,'metal'),(-.43,.19,'ember'),(-.22,.23,'hull'),(.01,.23,'shadow'),(1.4,.23,'hull')])
            fan(d*.57,0,1.88,.25)
            lathe(d*.21,.292,[(-1.06,.025,'metal'),(.71,.025,'metal')],8)
        fan(0,0,2,.41)
    if k==3:
        lathe(0,0,[(-1.1,.04,'metal'),(-.8,.51,'yellow'),(-.7,.61,'shadow'),(-.58,.65,'metal'),(.01,.78,'yellow'),(.5,.71,'yellow'),(.56,.69,'gold'),(.59,.68,'metal'),(.69,.62,'yellow'),(.8,.51,'shadow'),(.84,.4,'metal')])
        lathe(0,.47,[(-.7,.05,'metal'),(-.4,.395,'glass'),(-.18,.45,'glass'),(-.14,.45,'gold'),(.2,.4,'glass'),(.37,.3,'glass'),(.42,.23,'metal')])
        for d in [-1,1]:
            plate(0,-.1,[(d*.24,-.51),(d*1.33,-.31),(d*1.31,.4),(d*.27,.46)],.33,'metal')
            fan(d*1.05,-.13,1.11,.43)
            lathe(d*1.05,-.13,[(-.48,.43,'metal'),(.49,.457,'yellow'),(.66,.461,'metal'),(.85,.45,'yellow'),(.91,.404,'gold'),(.91,.368,'metal'),(.39,.355,'metal')])
            for j in range(4):
                lathe(d*.357,-.185+.07*j,[(.76,.04,'gold'),(.85,.03,'white')],8)
        lathe(0,0,[(.81,.16,'shadow'),(.9,.15,'gold'),(.94,.12,'white')])
        for j in range(4):plate(0,.343+j*.046, [(-.17,.58),(.17,.58),(.17,.831),(-.17,.831)],.028,'shadow')
    ops.object.select_all(action='SELECT')
    b.context.view_layer.objects.active=b.context.selected_objects[0]
    ops.object.join()
    ops.export_scene.gltf(filepath=b.path.abspath('//ship%d.glb'%k),export_yup=False,export_texcoords=False,export_tangents=False,export_cameras=False)
