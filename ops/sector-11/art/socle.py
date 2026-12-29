"""Hand-cut integral bases. Carve each after posing its particular effigy."""
from math import cos, sin, pi
from mathutils.bvhtree import BVHTree
from atelier import shade, smooth

LIFT = .051


def mount(m,seed):
    # Shore up the actual low point of a boot, robe or knee. The outer
    # step underneath is shared, but the wear on the top belongs to one pose.
    low=min(v[1] for v in m.verts)
    for i,(x,y,z) in enumerate(m.verts):
        m.verts[i]=(x,y+LIFT-low,z)
    lower=[f for f in m.faces if any(m.verts[i][1]<LIFT+.143 for i in f)]
    contact=BVHTree.FromPolygons(m.verts,lower)
    foot=.403 if seed in (4,6,8,12,13,14) else .382+.011*cos(seed*.67)
    cut=.117+.013*sin(seed*1.7)
    profile=[(foot+.019,0,.433),(foot+.026,.008,.714),
             (foot+.026,.014,.746),(foot+.017,.019,.581),
             (foot+.006,.021,.536),(foot+.004,.027,.513),
             (foot+.012,.034,.672),(foot+.012,.043,.883),(foot,LIFT,.896)]
    if m.far:
        profile=[profile[0],profile[2],profile[-1]]
    flat,corner=(4,1) if m.far else (10,3)
    n=(flat+corner)*4
    def rim(i,r):
        side,k=divmod(i,flat+corner)
        if k<flat:
            u,v=(k/flat*2-1)*(r-cut),r
        else:
            d=(k-flat)/corner*cut
            u,v=r-cut+d,r-d
        return [(u,v),(v,-u),(-u,-v),(-v,u)][side]

    def staining(x,y,z,k,inside):
        # Short-range deposits in protected hollows and at a robe's hem.
        gap=contact.find_nearest((x,y,z),.143)[3] if inside else None
        contact_dirt=1.-smooth(.004,.119,gap) if gap is not None else 0.
        cut=sin(seed+27*x+sin(31*z))+cos(z*43-x*8+seed*3)+.47*cos(129*x+86*z)
        moss=smooth(.16,2.,cut+.664*contact_dirt)
        worn=k*(.88+.079*cos(x*45-z*31)-.13*moss)*(1-.395*contact_dirt)
        return shade((1.-.238*moss,.982-.132*moss,.954-.413*moss),worn)

    sides=[]
    for r,y,k in profile:
        row=[]
        for i in range(n):
            x,z=rim(i,r)
            row.append(((x,y,z),staining(x,y,z,k,False)))
        sides.append(row)
    m.grid(n,len(profile)-1,lambda u,v,i,j:sides[j][i][0],'marble',
           tint=lambda u,v,i,j:sides[j][i][1])
    m.grid(n,1,lambda u,v,i,j:sides[0][i][0] if j else (0,0,0),'stone',.356)
    rings=5 if m.far else 16
    top=[]
    for j in range(rings+1):
        a=1.-j/rings
        row=[]
        for i in range(n):
            x,z=rim(i,foot)
            x,z=x*a,z*a
            row.append(((x,LIFT,z),staining(x,LIFT,z,.966,True)))
        top.append(row)
    m.grid(n,rings,lambda u,v,i,j:top[j][i][0],'marble',
           tint=lambda u,v,i,j:top[j][i][1],tile=(2.2,.442))
    if m.far:
        return
    # Narrow bead follows the chamfers, even around the back of the base.
    m.sweep([(x,.023,z) for x,z in (rim(i,foot+.007) for i in range(n))],
            .0042,'marble',.643,6,close=True)
    # The old fastenings at the four corners of the common lower cap
    # tarnish between the larger stones. They rest on y=0.
    for s in range(4):
        with m.at(ry=s*pi*.5):
            m.turn((.389,0,.389),[(0.,0.),(.018,0.),(.021,.008),(.017,.013),
                    (.012,.015),(0.,.016)],'brass',.47,8)
            m.spindle((.379,.014,.389),(.399,.014,.389),.0016,'iron',.418,6)
