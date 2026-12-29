"""Dry human remains for the underground galleries, at anatomical scale."""
from math import cos, exp, pi, sin, tau
from atelier import O, Y, clamp, shade, smooth, spline

IVORY='bone'


def bell(v,w):
    return exp(-(v/w)**2)


def skull(m, variant=0, compact=False):
    # Mandible rests on the shelf, face turned toward +Z. The temporal fossa,
    # nasal aperture and orbits are hollows in the surface of the cranium.
    if not compact:
        m.smoothing = 2.12
    profile=[
        (.039,0., .051,.051),(.04,.036,.088,.018),(.051,.045,.086,.009),
        (.056,.051,.082,-.038),(.062,.059,.086,-.056),(.069,.068,.086,-.073),
        (.076,.072,.084,-.082),(.082,.073,.085,-.087),(.087,.071,.085,-.09),
        (.096,.066,.082,-.094),(.104,.066,.08,-.096),(.111,.067,.081,-.096),
        (.117,.067,.084,-.095),(.123,.066,.082,-.092),(.131,.067,.08,-.086),
        (.146,.062,.072,-.079),(.16,.054,.062,-.066),(.173,.037,.045,-.047),
        (.18,.019,.026,-.023),(.183,0.,0.,0.)]
    if m.far and compact:
        profile=[profile[i] for i in [0,1,3,6,8,10,12,14,16,19]]
        n=14
    elif compact or m.far:
        profile=[profile[i] for i in [0,1,2,3,5,6,7,9,10,12,13,15,16,17,19]]
        n=28
    else:
        n=92
        profile=spline(profile,2)

    def shape(u,j):
        a=(2*u-1)*pi
        a-=.548*sin(a)
        y,w,front,back=profile[j]
        x=w*sin(a)
        s=abs(x)
        z=.5*(front+back)+.5*cos(a)*(front-back)
        stain=1.-.136*bell(y-.072,.012)-.128*(.5+.5*cos(9*a+variant+17*y))
        if cos(a)>.034 and w:
            left=1 if x<0 else -1
            yy=y+left*.002*sin(variant)-.196*(s-.031)
            orbit=((s-.032)/.0234)**2+((yy-.099)/.0198)**2
            rim=bell(orbit-1.14,.47)
            hollow=1.-smooth(.23,1.21,orbit)
            nose=((y-.073)/.0163)**2+(x/(.0088-.0048*clamp((y-.074)*80)))**2
            piriform=1.-smooth(.201,1.32,nose)
            cheek=bell(y-.073,.011)*bell(s-.046,.016)
            socket=bell(y-.092,.027)*bell(s-.061,.009)
            brow=bell(y-.118-.002*cos(163*x),.006)*bell(s-.027,.024)
            bridge=bell(x,.006)*bell(y-.094,.019)
            maxilla=bell(y-.049,.013)*bell(s,.036)
            k=smooth(.034,.64,cos(a))
            z+=k*(.005*rim-.034*hollow+.002*bell(nose-1.3,.61)-.023*piriform
                 +.013*cheek-.014*socket+.006*brow+.014*bridge+.005*maxilla)
            stain*=1.-k*(.974*hollow**.71+.933*piriform**.711+.329*socket)
        return (x,y,z),shade((.903,.875,.81),stain)

    samples=[[shape(i/n,j) for i in range(n)] for j in range(len(profile))]
    m.grid(n,len(profile)-1,lambda u,v,i,j:samples[j][i][0],IVORY,
           tint=lambda u,v,i,j:samples[j][i][1])
    # Ascending ramus and broad curved chin. The posterior gap stays open.
    pts=[(-.054,.059,.004),(-.046,.024,.018),(-.037,.017,.047),
         (-.023,.011,.072),(0,.011,.081),(.023,.011,.072),
         (.037,.017,.047),(.046,.024,.018),(.054,.059,.004)]
    jaw=[(*p,r) for p,r in zip(pts,[.012,.011,.011,.011,.012,.011,.011,.011,.012])]
    if not compact and not m.far:
        jaw=spline(jaw,3)
    m.sweep(jaw,[p[3] for p in jaw],IVORY,.86,7,ref=Y,flatten=.84)
    if m.far or compact:
        m.sweep([(x,.031,z) for x,y,z in pts[2:7]],
                [.009,.012,.013,.012,.009],IVORY,.677,5,ref=Y,flatten=.69)
        return
    for s in (-1,1):
        # Cap the jaw at its attachment and pull a slender zygomatic arch
        # back toward the ear. Both are readable in oblique lantern light.
        arch=spline([(.05*s,.053,.0,.009),(.056*s,.064,.014,.007),(.061*s,.071,.036,.005),
                     (.061*s,.074,.054,.007),(.048*s,.074,.069,.009)],3)
        m.sweep(arch,[p[3] for p in arch],IVORY,.883,9)
    # Two horseshoes with irregular missing teeth. The tips share the
    # forward axis of the sockets, never a flat decal over the lower jaw.
    for top in (True,False):
        for i in range(12):
            if (i+variant*7+int(top))%11==0:
                continue
            t=(i-5.5)/5.5
            a=t*1.276
            x=.036*sin(a)
            z=.05+(.04 if top else .034)*cos(a)
            y=(.037 if top else .024)+.0013*cos(17*t+3*variant)
            h=.0066+.0014*cos(i)
            with m.at((x,y,z),ry=a,rz=.049*sin(i*9)):
                m.box(O,(.0083,h*2,.0087),IVORY,.943,.0018)


def bone(m,compact=False,tone=.827):
    # Cross-section narrows at the diaphysis; paired distal condyles merge
    # into a slightly bowed shaft, with a lateral neck and femoral head.
    rows=[(-.20,.0,.0,-.005),(-.198,.023,.017,-.004),(-.19,.03,.024,-.003),
          (-.176,.033,.026,-.003),(-.161,.026,.022,-.001),(-.131,.019,.016,0.),
          (-.067,.014,.012,.003),(.014,.013,.012,.007),(.086,.014,.013,.005),
          (.131,.018,.016,.002),(.16,.024,.021,-.003),(.18,.022,.022,-.009),
          (.192,.016,.014,-.012),(.197,0.,0.,-.012)]
    if compact or m.far:
        rows=[rows[i] for i in [0,2,3,5,7,9,11,13]]
    if compact and m.far:
        rows=[rows[i] for i in [0,1,3,5,6,7]]
    def femur(u,v,i,j):
        z,w,h,o=rows[j]
        a=tau*u
        f=1.-.29*bell(z+.191,.018)*bell(sin(a),.419)
        return (o+w*sin(a),.034+.006*sin(4*v)+h*cos(a)*f,z)
    m.grid((4 if m.far else 6) if compact else m.steps(16),len(rows)-1,femur,IVORY,tone,flip=True)
    if compact:
        return
    m.sweep([(-.008,.035,.167),(.011,.039,.157),(.023,.043,.152)],
            [.015,.016,.012],IVORY,tone,6)
    m.egg((.026,.042,.151),.016,IVORY,tone,8,6)
    if not m.far and not compact:
        for s in (-1,1):
            m.egg((.017*s-.003,.038,-.182),(.017,.026,.018),IVORY,tone,9,6)
        m.sweep([(.003,.048,-.144),(.006,.05,-.062),(.009,.044,.039),
                 (.001,.043,.128)],[.003,.004,.004,.008],IVORY,.749,6)
