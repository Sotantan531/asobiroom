"""Eighteen stationary memorials for the cloister procession."""
from functools import partial
from math import cos, pi, sin
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from atelier import O, frame, smooth
from faces import MARBLE, beard, crown, helm, locks, mitre, portrait, veil
from drapery import Drapery
from habits import arm, armour
from regalia import orb, palm, scapular, staff, sword, tome, wings
from ornament import rosette
from socle import mount

# covering, hand gestures (left/right in model X), face inclination, age,
# scale and the identifying attribute. Heads pivot at the base of the neck.
FIGURES = [
    ('mitre',  'bless','heart',  .044, -.105, .71, 1.006,'bishop'),
    ('veil',   'prayer','prayer',.294, .072, .06,.958,'prayer'),
    ('helm',   'sword','sword', .089, -.031,.52,1.019,'sword'),
    ('tonsure','book','book',   .337, .034,.389,.968,'tome'),
    ('crown',  'grip','orb',    -.065,.253,.625,1.017,'sceptre'),
    ('locks',  'heart','bless', .113,-.342,.092,.984,'angel'),
    ('hood',   'prayer','prayer',.467,.187,.684,.959,'kneeling'),
    ('diadem', 'heart','hang', .202,-.135,.202,.973,'queen'),
    ('hood',   'broken','heart',.161,-.107,.628,.968,'monk'),
    ('helm',   'sword','broken',.147,.281,.472,.953,'broken'),
    ('mitre',  'heart','grip', .103,.173,.88,.981,'crozier'),
    ('veil',   'book','book', .227,-.144,.109,.944,'tome'),
    ('hat',    'grip','hang', .113,.348,.964,.942,'pilgrim'),
    ('tonsure','heart','grip', .137,-.054,.314,1.02,'cross'),
    ('crown',  'sword','sword', .126,.071,.376,1.05,'sword'),
    ('locks',  'grip','heart', -.151,.291,.149,.971,'palm'),
    ('locks',  'hang','broken',.272,-.177,.082,.976,'angel'),
    ('broken', 'hang','heart', .116,-.229,.621,.991,'headless'),
]

# Counter-rotation, lean, shoulder slope, lateral weight and forward shift.
# Staffs, books, palm and wings follow the rigid chest above the waist.
STANCES = [
    (.159,.036,-.035,-.022,.008),(-.184,.102,.039,.032,.014),
    (.056,.0,.0,.0,.0),(-.099,.171,-.018,-.028,.019),
    (.134,-.042,.011,.026,-.009),(-.246,-.107,.097,-.041,.038),
    (.089,.189,-.036,.011,.036),(.211,-.021,-.046,.032,.012),
    (-.173,.147,-.127,.032,.036),(-.114,.0,.0,.0,.0),
    (-.165,.0,.0,-.013,.009),(.226,.138,.024,.023,.029),
    (.197,.0,.0,-.046,.043),(-.231,.0,.0,.019,.019),
    (.071,.0,.0,.023,.006),(.195,-.071,-.136,-.046,.041),
    (-.251,.069,.102,.061,.038),(.248,.133,-.13,.029,.031),
]


def posture(m, seed, start, accessories):
    yaw,pitch,roll,dx,dz=STANCES[seed]
    pose=frame((dx,.991,dz),pitch,yaw,roll) @ Matrix.Translation((0,-.991,0))
    matrix=m.matrix @ pose @ m.matrix.inverted()
    inv=m.matrix.inverted()
    base=.401 if seed==6 else 0
    for k in range(start,len(m.verts)):
        p=Vector(m.verts[k])
        q=matrix @ p
        if k<accessories:
            h=(inv @ p).y
            w=smooth(base+.081,1.024,h)
            q=p.lerp(q,w)
        m.verts[k]=tuple(q)


def portraiture(m, seed, cover, pitch, yaw, age):
    if cover=='broken':
        def fractured(u,v,i,j):
            a=u*2*pi
            radius=[.079,.075,.078,.046,0][j]*(.93+.079*cos(5*a))
            y=[1.523,1.556,1.592,1.601,1.576][j]+.024*sin(6*a)*radius/.08 if j>1 else 1.523+.033*j
            return sin(a)*radius,y,cos(a)*radius
        m.grid(15,4,fractured,MARBLE,.61)
        for i in range(6):
            m.egg((.051*cos(i),1.593+.018*sin(5*i),.052*sin(i)),
                  (.028,.021,.023),MARBLE,.56,6,4)
        return
    inverse = 1 if seed%2==0 else -1
    with m.at((0,1.539,0),ry=yaw,rx=pitch,rz=.053*inverse):
        with m.at((0,.105,.006)):
            if cover=='helm':
                helm(m,seed==9)
                return
            face=cover in ('diadem','veil') or seed in (5,15,16)
            portrait(m,seed,age,face)
            if age>.514:
                beard(m,seed,.056+.063*age)
            if cover in ('hood','veil','diadem'):
                veil(m,seed,cover=='hood')
            else:
                locks(m,seed,cover=='tonsure')
            if cover=='mitre':
                mitre(m)
            if cover in ('crown','diadem'):
                crown(m,seed,cover=='diadem')
            if cover=='hat':
                with m.at((0,.069,0),rz=.126):
                    m.turn(O,[(.089,-.039),(.21,-.026),(.211,-.009),(.119,.006),
                           (.11,.058),(.078,.09),(0,.096)],MARBLE,.802,20)
                    if not m.far:
                        rosette(m,(0,.034,.108),.043,MARBLE,.945,6,False)


def limb(m, seed, side, gesture, mail, garment):
    z=.011*cos(seed*2.53+side)
    positions={
        'hang':((.291,1.055,.002),(.306,.755,.082)),
        'heart':((.271,1.061,.038),(.103,1.244,.251 if seed in (0,8,10,17) else .237)),
        'bless':((.303,1.083,.107),(.324,1.354,.271)),
        'grip':((.316,1.069,.024),(.317,1.137,.201)),
        'orb':((.322,1.047,.101),(.236,1.086,.241)),
        'book':((.293,1.051,.087),(.224,1.116,.281)),
        'prayer':((.249,1.091,.098),(.024,1.245,.237)),
        'sword':((.318,1.058,.138),(.093,1.101+.054*side,.318)),
        'broken':((.304,1.071,.079),(.219,1.038,.338)),
    }
    e,w=positions[gesture]
    arm(m,side,(e[0]*side,e[1],e[2]+z),(w[0]*side,w[1],w[2]),gesture,seed,mail,garment)


def saint(m, seed, reclined=False):
    cover,left,right,pitch,yaw,age,k,attribute=FIGURES[seed]
    mail=cover=='helm'
    kneel=seed==6
    with m.at((0,-.401*k if kneel else 0,0),scale=(k*(1+.051*sin(seed)),k,k)):
        start=len(m.verts)
        first_face=len(m.faces)
        garment=None
        if mail:
            armour(m,seed,seed==9)
        else:
            Drapery(m,seed)
            if 'heart' in (left,right):
                # Sample this individual chest in local space before adding
                # the arms, so the palm and fingertips rest on the carving.
                inv=m.matrix.inverted()
                garment=BVHTree.FromPolygons(
                    [inv @ Vector(p) for p in m.verts[start:]],
                    [tuple(i-start for i in f) for f in m.faces[first_face:]])
            if attribute in ('monk','kneeling','headless'):
                scapular(m)
        portraiture(m,seed,cover,pitch,yaw,age)
        for s,g in ((-1,left),(1,right)):
            limb(m,seed,s,g,mail,garment)
        accessories=len(m.verts)
        if attribute=='tome':
            tome(m)
        if attribute in ('sword','broken'):
            sword(m,seed==9)
        if attribute in ('sceptre','crozier','pilgrim','cross'):
            staff(m,-1 if left=='grip' else 1,attribute)
        if attribute=='sceptre':
            orb(m,1)
        if attribute=='angel':
            wings(m,seed==16)
            m.hoop((0,1.669,-.156),.203,.018,MARBLE,.927,27,6)
        if attribute=='palm':
            palm(m,-1)
        if not reclined:
            posture(m,seed,start,accessories)


def gallery(m, seed):
    # This procedure is for full-height figures standing on a pedestal.
    # The small reredos and the recumbent knight retain their own supports.
    if not m.far:
        m.smoothing=1.058
    saint(m,seed)
    mount(m,seed)


def pieces(name):
    start=(ord(name[-1])-ord('A'))*6
    return [('saint'+str(i),partial(gallery,seed=i),True) for i in range(start,start+6)]
