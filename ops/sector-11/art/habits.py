"""Cold stone cloth and hands for the cloister procession."""
from math import cos, pi, sin, tau
from mathutils import Vector
from atelier import O, Z, smooth, spline
from faces import MARBLE, FLESH, HEM, gauss
from drapery import CLERGY, COURT, FRIARS, SLENDER, VEILED
from ornament import rosette
from hands import finger, palm_or_thumb


def armour(m, seed=2, broken=False):
    """Separate chausses, greaves, poleyns, tassets and fluted breastplate."""
    for s in (-1,1):
        t=.042 if s<0 else -.028
        with m.at((s*.118,0,t),ry=s*.143):
            sabaton=[(-.062,.048,0.,0.),(-.057,.053,.046,.038),(-.035,.052,.064,.051),(.031,.069,.086,.071),
                     (.12,.047,.088,.046),(.189,.043,.074,.041),(.23,.039,.048,.037),
                     (.254,.034,0.,0.)]
            def toe(u,v,i,j):
                z,y,w,h=sabaton[j]
                return (sin(tau*u)*w,max(.002,y+h*cos(tau*u)),z)
            m.grid(m.steps(14),len(sabaton)-1,toe,MARBLE,.758,flip=True)
            m.turn(O,[(.067,.052),(.061,.134),(.086,.321),(.077,.437),
                   (.073,.565),(.09,.663),(.102,.788),(.079,.854),(0,.855)],MARBLE,.76,12)
            m.turn((0,.476,0),[(.069,-.081),(.097,-.056),(.101,.023),
                   (.117,.053),(.084,.072)],MARBLE,.88,12)
            if not m.far:
                m.egg((0,.488,.086),(.092,.071,.042),MARBLE,.932,9,6)
                m.sweep([(0,.111,.073),(0,.322,.091),(0,.402,.086)],
                         .01,MARBLE,.944,6)
                for i in range(3):
                    m.sweep([(.084*cos(a),.049+.058*sin(a)-.009*i,.081+i*.031)
                             for a in [j*pi/8 for j in range(9)]],
                            .019,MARBLE,.881,6,ref=Z,flatten=.62)
            m.turn((0,.476,0),[(.069,.068),(.096,.071),(.108,.092),
                   (.104,.104),(.065,.102)],MARBLE,.822,12)
    m.turn(O,[(.083,1.385),(.076,1.564),(.087,1.65)],MARBLE,.677,12)
    rows=[(.778,.273,.176),(.809,.275,.186),(.956,.194,.162),(1.021,.176,.149),
          (1.15,.208,.162),(1.267,.227,.183),(1.384,.227,.139),
          (1.447,.161,.106),(1.485,.096,.092)]
    def breast(u,v,i,j):
        y,w,d=rows[j]
        a=u*tau
        r=.012*cos(12*a)*sin(v*pi)
        ridge=.031*max(cos(a),0.)**31
        return ((w+r)*sin(a),y-.066*ridge,(d+r+ridge)*cos(a))
    m.grid(m.steps(31,12),len(rows)-1,breast,MARBLE,.847)
    m.grid(m.steps(31,12),1,lambda u,v,i,j:breast(u,0,i,0) if j else (0,.803,0),MARBLE,.64)
    if not m.far:
        for j in (0,1,2,7):
            m.sweep([breast(i/25,0,0,j) for i in range(25)],.013,MARBLE,HEM,6,True)
        m.box((0,1.252,.216),(.048,.267,.019),MARBLE,.963,.005)
        m.box((0,1.302,.214),(.201,.046,.018),MARBLE,.959,.005)
        for s in (-1,1):
            m.sweep([(.019*s,1.066,.177),(.087*s,1.177,.155),(.154*s,1.257,.134),
                     (.187*s,1.343,.093)], [.005,.009,.008,.003],MARBLE,.955,6)
            for k in range(5):
                a=pi*(k+.5)*s/5
                m.egg((.258*sin(a),.839,.184*cos(a)),(.012,.012,.012),MARBLE,.966,6,4)
    for s in (-1,1):
        if broken and s==1:
            continue
        with m.at((.229*s,1.386,.001),rz=s*.412):
            m.turn(O,[(0,-.093),(.089,-.108),(.123,-.087),(.133,-.014),(.119,.034),
                   (.077,.079),(.014,.088),(0,.088)],MARBLE,.985,14)
            if not m.far:
                m.turn((0,-.049,0),[(.124,-.022),(.134,-.016),
                       (.135,.014),(.127,.02)],MARBLE,.745,14)
                rosette(m,(0,-.011,.129),.046,MARBLE,.791,6,False)
                for i in (-2,-1,0,1,2):
                    m.egg((.133*sin(.397*i),-.05,.133*cos(.397*i)),.007,MARBLE,.961,6,4)


def hand(m, wrist, palm, axis, curl, seed, side, gesture,garment):
    """Palm, four tapering finger rolls and opposed thumb in a wrist frame."""
    origin = Vector(wrist)
    grip=gesture in ('grip','sword')
    f=Vector(palm).normalized()
    up=Vector(axis)
    up=(up-f*up.dot(f)).normalized()
    across=f.cross(up).normalized()*side
    def chest(p):
        hits=[]
        for dx,dy in ((0,0),(.009,-.002),(-.009,.002),(0,.009),(0,-.009)):
            hit=garment.ray_cast((p.x+dx,p.y+dy,.64),(0,0,-1),.62)[0]
            if hit is not None:
                hits.append(hit.z)
        return max(hits)*.213+sum(hits)*.787/len(hits) if hits else .18
    if gesture=='heart':
        knuckle=chest(origin+f*.088)+.021
    def at(d,w,h):
        p=origin+f*d+across*w+up*h
        if gesture=='heart':
            # A slight per-knuckle lift preserves the arched palm. Finger
            # rolls touch the actual curved sash with no buried fingertips.
            p.z=origin.z+(knuckle-origin.z)*d/.088
            t=smooth(.071,.121,d)
            p.z+=t*(chest(p)+.009-p.z)
        elif gesture=='book':
            # The cover rises outwards from its spine and is then inclined
            # toward the reader. Each finger supports its own patch of it.
            underside=1.144+((abs(p.x)*sin(.159)-.011)/cos(.159)+
                             (p.z-.34)*sin(.39))/cos(.39)
            p.y+=(underside-.024+.014*smooth(.061,.138,d)-p.y)*smooth(.003,.087,d)
        return p
    palm_or_thumb(m,[at(-.025,0,0),at(.008,0,0),at(.041,.002,0),at(.078,0,.004),
             at(.097,0,.009),at(.102,0,.012)],
            [.027,.033,.044,.046,.033,.004],MARBLE,FLESH,9,ref=across,flatten=.563)
    for i in range(4 if not m.far else 2):
        j = i if not m.far else .5+i*2
        w=(1.5-j)*.021
        d=.074-hyp(j)
        z=.008
        points=[at(d-.011,w,z-.004),at(d,w,z)]
        width=.0102 if not m.far else .0179
        for fraction,bend in ((.38,.082),(.351,.541),(.224,.909),(.1,1.103)):
            a=bend*curl
            span=(.081-.006*abs(1.5-j))*fraction
            d+=cos(a)*span
            z+=sin(a)*span
            w+=(1.5-j)*(.0005 if grip else .0013)
            points.append(at(d,w,z))
        radii=[width*t for t in (1.097,1.021,.94,.862,.753,.418)]
        if not m.far and m.name.startswith('saint'):
            finger(m,points,radii,across,side)
        else:
            m.sweep(points,radii,MARBLE,FLESH,6,ref=across,flatten=.81 if m.far else 1.)
    if m.far:
        return
    if gesture=='prayer':
        palm_or_thumb(m,[at(.015,-.021,.004),at(.033,-.04,.011),at(.057,-.056,.014),
                 at(.084,-.059,.016),at(.095,-.054,.018)],
                [.018,.016,.013,.011,.003],MARBLE,FLESH,7)
    elif gesture=='heart':
        palm_or_thumb(m,[at(.012,-.017,0),at(.026,-.033,0),at(.041,-.046,.004),
                 at(.065,-.057,.01),at(.087,-.056,.019)],
                [.018,.016,.013,.011,.004],MARBLE,FLESH,7)
    elif gesture=='book':
        palm_or_thumb(m,[origin,(side*.237,1.127,.306),(side*.239,1.15,.312),
                 (side*.231,1.18,.321),(side*.216,1.193,.322)],
                [.019,.017,.016,.012,.005],MARBLE,FLESH,7)
    else:
        palm_or_thumb(m,[at(.016,.019,0),at(.028,.039,.012),at(.052,.047,.029),
                 at(.079,.042,.042),at(.086,.031,.047)],
                [.019,.016,.013,.011,.003],MARBLE,FLESH,7)


def hyp(finger):
    return .004*abs(1.5-finger)+.003*max(0,finger-2)


def arm(m, side, elbow, wrist, gesture, seed, mail,garment):
    shoulder=Vector((side*(.176 if seed in SLENDER else .208),1.385,0.))
    elbow=Vector(elbow)
    wrist=Vector(wrist)
    if gesture=='heart':
        hit=garment.ray_cast((wrist.x,wrist.y,.64),(0,0,-1),.62)[0]
        if hit is not None:
            wrist.z=hit.z+.037
    fore=wrist-elbow
    def blend(a,b,t):
        return a*(1-t)+b*t
    # Elbow bends are continuous. A wider downward fold opens below the cuff.
    if gesture=='broken':
        joint=blend(shoulder,elbow,.613)
        m.sweep([shoulder+Vector((-.02*side,.044,0)),shoulder,
                 blend(shoulder,elbow,.34),joint],
                [.045,.087,.114,.1],MARBLE,.838,12,rib=6)
        def fracture(u,v,i,j):
            a=tau*u
            d=.095*(1-v)
            return joint+Vector((d*cos(a),-.013-.037*v+.033*cos(5*a)*d/.095,d*sin(a)))
        m.grid(14,2,fracture,MARBLE,.512)
        return
    spine=[blend(shoulder,elbow,-.11),blend(shoulder,elbow,.137),
           blend(shoulder,elbow,.57),blend(shoulder,elbow,.87),
           blend(elbow,wrist,.107),blend(elbow,wrist,.245),
           blend(elbow,wrist,.389),blend(elbow,wrist,.436)]
    if mail:
        m.sweep(spine,[.076,.089,.091,.072,.086,.091,.072,.061],MARBLE,.77,11)
        inner=[-.007,.236,.487,.79,.911,1.06]
        m.sweep([elbow+fore*t for t in inner],[.053,.062,.064,.045,.039,.027],
                MARBLE,.836,11,flatten=.92)
        if not m.far:
            m.sweep([elbow+fore*t for t in (.727,.76,.859,.888)],
                    [.044,.053,.05,.042],MARBLE,HEM,9)
    else:
        sleeve(m,side,shoulder,elbow,wrist,gesture,seed)
    orientations={
        'prayer':((-.046*side,.998,.041),(-side,0,0),.073),
        'bless':((-.19*side,1,0),(0,0,1),.47),
        'hang':((-.24*side,-1,.141),(-side,0.,0.),.91),
        'heart':((-.896*side,.414,-.31),(0,0,-1),.139),
        'grip':((-.094*side,.028,1),(-side,0,0),2.84),
        'book':((-.573*side,.066,.831),(0,1,0),.96),
        'sword':((-.96*side,.041,.205),(0,0,-1),2.36),
        'orb':((-.28*side,.063,1.),(0,1,0),1.39),
    }
    d,n,c=orientations[gesture]
    hand(m,wrist,d,n,c,seed,side,gesture,garment)


def sleeve(m,side,shoulder,elbow,wrist,gesture,seed):
    """Multiple rows wrap the bent elbow. The fabric hangs by gravity while
    the narrow inner sleeve and bunched cuff follow the forearm itself."""
    thin=seed in SLENDER
    full=seed in FRIARS|CLERGY|COURT|{12}
    upper=elbow-shoulder
    fore=wrist-elbow
    phase=seed*1.93+side*.79
    # A fitted underlayer bridges wrist to elbow and emerges through the
    # opening. Voluminous sleeves stop further up the forearm.
    length=.581 if full else .714 if seed in VEILED else .856
    gravity=.071 if full else .027
    if gesture in ('hang','grip'):
        gravity*=.45
    profile=[(.04,.048),(.28,.053),(.567,.047),(.711,.044),
             (.778,.044),(.84,.042),(.902,.039),(.954,.037),(1.,.029)]
    inner=[elbow+fore*t for t,r in profile]
    m.sweep(inner,[r*(.853 if thin else 1.) for t,r in profile],MARBLE,
            .814 if full else .923,11,rib=5,twist=2.77)
    if not m.far:
        for k in range(2 if full else 1):
            t=.926-k*.16
            r=(.041+.006*k)*(.89 if thin else 1)
            m.sweep([elbow+fore*(t+q) for q in (-.043,-.023,.018,.038)],
                    [r*.867,r,r*.964,r*.809],MARBLE,HEM,9)
    def bend(t):
        return elbow-upper*(.435*(1-t)**2)+fore*(.457*t*t)
    stations=[
        (shoulder-.177*upper,.0),(shoulder-.137*upper,.047),
        (shoulder-.068*upper,.073),(shoulder+.079*upper,.089),(shoulder+.264*upper,.094),
        (bend(0),.089),(bend(.224),.081),(bend(.435),.078),
        (bend(.651),.084),(bend(.88),.088),(elbow+fore*(length*.822),.102 if full else .071),
        (elbow+fore*(length*.977),.103 if full else .062),
        (elbow+fore*length,.102 if full else .061)]
    # Smooth the silhouette in profile. Keep the last two rings for the
    # turned lip to avoid wrinkling the carved underside into the opening.
    shoulder_rows=spline([(*p,r) for p,r in stations],1 if m.far else 2)
    end=len(shoulder_rows)-1
    shoulder_rows.extend([Vector((*(elbow+fore*(length-.011)),.091 if full else .054)),
                          Vector((*(elbow+fore*(length*.673)),.044))])
    axes=[]
    axis=Vector((side,0,0))
    for j,p in enumerate(shoulder_rows):
        e=Vector(shoulder_rows[min(j+1,end)][:3])-Vector(shoulder_rows[max(0,j-1)][:3])
        t=(fore if j>=end-2 else e).normalized()
        if abs(axis.dot(t))>.992:
            axis=Vector(Z)
        normal=t.cross(axis).normalized()
        axis=normal.cross(t).normalized()
        axes.append((axis,normal))
    def coord(u,j):
        s=min(1,j/end)
        a=u*tau
        p,q=axes[j]
        pose=shoulder_rows[j]
        r=pose[3]*(.837 if thin else 1.)
        if j==0:
            return Vector(pose[:3]),.923
        elbow_fold=gauss(s-.56,.189)
        falls=cos(6*a+1.474*s+.632*sin(2*a+phase)+phase)
        seam=sin(s*9*pi+1.34*cos(a)+phase)*elbow_fold
        # Extra compression along the inside of the elbow and a finer
        # secondary roll where the wrist emerges from the heavy cuff.
        gathered=gauss(s-.813,.223)*cos(4*a-1.43*s+phase)
        f=1.+.092*falls+.096*seam+.032*cos(11*a-s*5.79)+.043*gathered
        shift=(p*cos(a)+q*sin(a))*r*f
        extra=gravity*max(0,-shift.y/r)**1.44*smooth(.29,.91,s)
        if j==end+2:
            extra=0.
        shift.y-=extra
        value=(.829+.107*falls+.089*seam+.055*gathered)*(.586 if j>end else 1.)
        return Vector(pose[:3])+shift,value
    n=28 if not m.far else 10
    cloth=[[coord(i/n,j) for i in range(n)] for j in range(end+3)]
    m.grid(n,end+2,lambda u,v,i,j:cloth[j][i][0],MARBLE,
           tint=lambda u,v,i,j:cloth[j][i][1])
    if not m.far:
        m.sweep([p for p,c in cloth[end]],.007,MARBLE,HEM,5,True)
        if seed in COURT|CLERGY:
            m.sweep([p for p,c in cloth[end-2]],.004,MARBLE,.791,5,True)
