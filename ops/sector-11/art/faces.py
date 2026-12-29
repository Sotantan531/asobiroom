"""Intact votive portraits and their period head coverings, +Z facing.

These stationary gallery figures have carved eyelids, unlike the garden's
pursuers. Their faces grow from a common set of skull landmarks, with changes
to breadth, age, chin, brow, hairline, tilt and expression for each carving.
"""
from math import asin, cos, exp, pi, sin, tau
from atelier import O, Y, clamp, shade, smooth, spline
from ornament import rosette

MARBLE = 'marble'
FLESH = (.97,.95,.897)
HAIR = (.59,.556,.498)
HEM = (.781,.777,.691)


def gauss(t,w):
    return exp(-(t/w)**2)


def portrait(m, seed, age=0., feminine=False):
    # Local y=0 crosses the tear ducts. Normal human eye separation
    # 62–68 mm, skull height 247–268 mm and chin under the ears.
    breadth=.982+.08*cos(seed*2.67)-.059*feminine
    jaw=.86+.107*cos(seed)+.144*age-.059*feminine
    rows=[(-.137,.0,.091,-.091),(-.131,.032*jaw,.104,-.043),
          (-.117,.057*jaw,.108,.019),(-.108,.069*jaw,.105,.057),
          (-.094,.077,.104,.069),(-.082,.079,.106,.078),
          (-.074,.08,.106,.081),(-.067,.082,.104,.082),
          (-.061,.084,.104,.085),(-.054,.086,.103,.087),
          (-.047,.089,.104,.09),(-.042,.092,.104,.095),
          (-.035,.092,.103,.097),(-.026,.096,.1,.102),
          (-.016,.097,.1,.105),(-.008,.097,.097,.113),(0,.096,.097,.117),
          (.008,.096,.098,.12),(.014,.096,.101,.122),
          (.022,.097,.104,.121),(.03,.098,.105,.12),
          (.042,.098,.103,.119),(.061,.097,.098,.113),
          (.082,.088,.089,.102),(.107,.071,.071,.078),
          (.125,.046,.048,.053),(.135,.025,.023,.033),(.14,0,0,0)]
    if m.far:
        rows=rows[::2]+[rows[-1]] if len(rows)%2==0 else rows[::2]
    else:
        # Extra rings around the changes of curvature at brow, lower
        # orbital rim, nostril and lip. Leave broad cheek planes quieter.
        refined=[]
        for a,b in zip(rows,rows[1:]):
            refined.append(a)
            if -.083 <= a[0] <= .014:
                refined.append(tuple(.5*(x+y) for x,y in zip(a,b)))
        rows=refined+[rows[-1]]
    sunken = .011 + .005*age
    eye=.0348+.002*cos(seed)
    bridge=.021+.0041*sin(2.21*seed)-.003*feminine
    gravity=.0021*cos(.79*seed)+.0024*age
    def lips(x):
        t=x/.031
        return -.073+.0019*gauss(abs(x)-.008,.006)-gravity*t*t-.0011*gauss(x,.004)

    def skull(a,j):
        y,w,d,f=rows[j]
        if w == 0:
            # All meridians meet here. Evaluating frontal folds at either
            # pole would leave nearly coincident slivers along the seam.
            return (0.,y,d),.82
        x=sin(a)*w*breadth
        z=.5*(d-f)+.5*cos(a)*(d+f)
        front=smooth(.08,.66,cos(a))
        ax=abs(x)
        if front:
            # Carve cheek, brow and orbital hollow as a continuous surface.
            v=gauss(ax-eye,.026)
            tilt=y-.046*ax
            crease=gauss(tilt+.002,.016)*v
            rim=gauss(tilt-.017-.006*gauss(ax-.042,.021),.011)*gauss(ax-.036,.032)
            cheek=gauss(ax-.052,.022)*gauss(y+.026,.017)
            nose=gauss(x,.016+.005*smooth(.012,.027,y))
            tip=gauss(x,.014)*gauss(y+.036,.013)
            nostril=gauss(ax-.014,.007)*gauss(y+.041,.007)
            nares=gauss(ax-.01,.005)*gauss(y+.047,.004)
            philtrum=gauss(ax-.005,.004)*gauss(y+.058,.009)
            lip=gauss(x,.026)
            mouth=y-lips(x)
            upper=gauss(mouth-.004,.005)
            lower=gauss(mouth+.006,.0065)
            furrow=gauss(ax-(.019+.38*(-.048-y)),.004)*gauss(y+.065,.021)
            chin=gauss(x,.03)*gauss(y+.111,.013)
            hollow=gauss(ax-.061,.016)*gauss(y+.073,.038)
            crease_brow=gauss(ax-.008,.003)*gauss(y-.03,.022)
            brow_furrow=gauss(y-.047-.004*cos(ax*58),.002)*gauss(x,.045)
            eye_lid=gauss(ax-eye,.016)*gauss(y+.001,.008)
            z+=front*(.008*cheek-sunken*crease+(.008+.003*age)*rim+.007*eye_lid
               +bridge*nose*gauss(y+.017,.037)+.015*tip+.011*nostril-.004*nares
               +.0024*philtrum+(.007*upper+.009*lower-.002*gauss(mouth,.002))*lip
               +.009*chin-(.0017+.002*age)*furrow-(.007+.005*age)*hollow
               -.003*age*(crease_brow+brow_furrow))
            tone=1.-front*(.31*crease+.09*hollow+.51*nares+.18*furrow+.048*age
                           +.23*lip*gauss(mouth,.0025))
        else:
            tone=.82
        return (x,y,z),tone

    detail=not m.far and m.name.startswith('saint')
    n=64 if detail else 49 if not m.far else 18
    def angle(u):
        a=pi*(2*u-1)
        return a-.663*sin(a)
    samples=[[skull(angle(i/n),j) for i in range(n)] for j in range(len(rows))]
    m.grid(n,len(rows)-1,lambda u,v,i,j:samples[j][i][0],MARBLE,
           tint=lambda u,v,i,j:shade(FLESH,samples[j][i][1]))

    if m.far:
        return
    def skin(x,y):
        j=min(len(rows)-2,max(0,sum(1 for row in rows if row[0] <= y)-1))
        t=clamp((y-rows[j][0])/(rows[j+1][0]-rows[j][0]))
        def at(k):
            return skull(asin(max(-1,min(1,x/(breadth*rows[k][1])))),k)[0][2]
        return at(j)*(1-t)+at(j+1)*t

    for side in (-1,1):
        # A single arched lid, two corner canthi and the narrow crease.
        def lid(t,v,i,j):
            x=eye*side+(t-.5)*.041
            half=sin(pi*t)**.767
            y=.0034*side*(t-.5)-.0039*half+.011*v*half
            return x,y,skin(x,y)+(.0016*(1-v)+.0024*sin(v*pi))*half
        m.grid(13,4,lid,MARBLE,wrap=False,
               tint=lambda u,v,i,j:shade(FLESH,.695+.283*sin(pi*v)))
        edge=[lid(i/14,0,0,0) for i in range(15)]
        m.sweep(edge,[.00012+.0011*sin(pi*i/14) for i in range(15)],
                MARBLE,.323,5,ref=Y)
        line,radii=[],[]
        for i in range(12):
            t=i/11
            x=side*(eye+(t-.5)*.053)
            y=.016+.006*sin(pi*t)+.002*(t-.5)
            line.append((x,y,skin(x,y)))
            radii.append(.00023+.0021*sin(pi*t)**.727)
        m.sweep(line,radii,MARBLE,.721,6,ref=Y)
        if detail:
            # Upper border of the eyelid and fold at the orbital rim.
            # The join follows the cheek rather than a separate eyeball.
            lashes=[]
            for i in range(17):
                t=i/16
                x=eye*side+(t-.5)*.039
                y=.0034*side*(t-.5)+.0088*sin(t*pi)**.77
                lashes.append((x,y,skin(x,y)+.00034))
            m.sweep(lashes,[.00018+.00075*sin(i*pi/16) for i in range(17)],
                    MARBLE,.608,6,ref=Y)
        # Ear helix is pulled close to the jaw and partially covered by hair.
        with m.at((side*.092*breadth,-.025,-.003),rz=-.2*side):
            m.egg(O,(.014,.035,.019),MARBLE,.86,8,6)
            with m.at(ry=pi*.5*side):
                m.hoop((0,.003,.009),.01,.0033,MARBLE,.84,11,5,2.27)
        m.egg((side*.012,-.047,skin(side*.012,-.047)+.0004),
              (.0037,.002,.0017),MARBLE,.31,7,4)
    line, radii=[],[]
    for i in range(15):
        t=i/14
        x=(t-.5)*.062
        y=lips(x)
        line.append((x,y,skin(x,y)+.0008))
        radii.append(.00091*sin(t*pi)**.52+.0002)
    m.sweep(line,radii,MARBLE,.4,5,ref=Y)
    def lip(u,v,i,j):
        x=(u-.5)*.059
        y=lips(x)-.009*sin(pi*u)*(.15+.85*(1-v))
        return x,y,skin(x,y)+.0017*sin(pi*v)*sin(pi*u)
    m.grid(14,4,lip,MARBLE,FLESH,wrap=False)


def beard(m, seed, length):
    """Overlapping fluted curls, narrowing down from the temples."""
    if m.far:
        rows=[(-.141-length,.002,.003,.161),(-.159,.054,.039,.102),
              (-.11,.081,.076,.056),(-.084,.074,.056,.038)]
        m.grid(12,len(rows)-1,lambda u,v,i,j:(rows[j][1]*sin(tau*u),rows[j][0],
               rows[j][2]*cos(tau*u)+rows[j][3]),MARBLE,HAIR)
        return
    for i in range(-5,6):
        t=i/5
        b=abs(t)
        start=(.072*t,-.083+.048*b,.109-.054*b**1.5)
        path=[start,(t*.062,-.109+.017*b,.121-.043*b**1.5),
              (t*.047+.004*sin(i),-.138,.119-.034*b*b),
              (t*.046-.006*cos(i),-.144-length*.47,.153-.042*b),
              (t*.041-.007*sin(i*2.349),-.152-length*(.967-.329*b),.141+.01*cos(i))]
        m.sweep(path,[.013,.018,.017,.014,.001],MARBLE,shade(HAIR,.9+.11*cos(2*i)),
                7,flatten=.88,rib=3,twist=.67)
    for s in (-1,1):
        m.sweep([(0,-.058,.108),(.013*s,-.061,.116),(.029*s,-.069,.112),
                 (.037*s,-.083,.121),(.044*s,-.09,.111)],
                [.006,.01,.01,.008,.002],MARBLE,HAIR,7,flatten=.81,twist=.41)


def locks(m, seed, tonsure=False):
    """Broken fringe and ridged side curls following the temporal line."""
    def cap(u,v,i,j):
        a=tau*u
        h=cos(a)
        stop=.0 if not tonsure else .88
        edge=2.0-.84*max(h,0)+.29*max(-h,0)+.043*cos(9*a+seed)
        e=stop+(1-v)*(edge-stop)
        ridge=.004*cos(21*a+4*v+.27*seed)+.006*sin(8*a-4*v)
        return ((.113+ridge)*sin(a)*sin(e),.151*cos(e),
                (.126+ridge)*cos(a)*sin(e)-.005)
    m.grid(m.steps(35,12),m.steps(9,4),cap,MARBLE,HAIR)
    if m.far:
        return
    waved=seed in (5,15,16)
    for s in (-1,1):
        # Successive locks flow behind one another, sweep the cheek, then
        # curl back towards the jaw in different directions on each side.
        for i in range(4 if tonsure else 6):
            a=.791+.409*i
            phase=seed*.596+i*2.13+.828*s
            length=(.073 if tonsure else .224 if waved else .157)+.037*sin(phase)
            r=.022+.005*sin(phase+.41)
            path=[]
            radii=[]
            count=8 if tonsure else 13
            for j in range(count+1):
                t=j/count
                wave=sin(2.2*pi*t+phase)
                y=.093-(length+.093)*t
                x=.088+.034*sin(t*pi*.903)+.008*wave-.012*smooth(.83,1.,t)
                z=.101+.034*sin(t*pi*.808)+.008*cos(t*8.1+phase)
                tangle=a+.118*wave+.053*cos(t*14.41+phase)+.11*t*sin(phase)
                path.append((s*x*sin(tangle),y,z*cos(tangle)-.013))
                radii.append(.001+r*(.726+.268*sin(pi*t))*(1.-.926*smooth(.742,1.,t)))
            m.sweep(path,radii,MARBLE,shade(HAIR,.97+.15*cos(i*2.34)),8,
                    rib=4,flatten=.908,twist=2.707*sin(phase))
            if waved and i<2:
                secondary=[(x+s*.487*r,y,z+.717*r) for (x,y,z),r in zip(path,radii)]
                m.sweep(secondary,[q*.438 for q in radii],MARBLE,
                        shade(HAIR,1.19),6,twist=.747)
        # Centre part with a lower return over each temple.
        for i in range(2):
            path=spline([(.002*s,.103+.022*i,.079-.011*i,.006),
                         (.026*s,.091+.022*i,.089-.011*i,.019),
                         (.059*s,.076+.025*i,.082-.01*i,.021),
                         (.083*s,.059+.018*i,.066-.008*i,.022),
                         (.099*s,.026+.021*i,.044-.011*i,.016),
                         (.094*s,.003+.024*i,.043-.012*i,.005)],2)
            m.sweep(path,[p[3] for p in path],MARBLE,shade(HAIR,1.13),
                    8,rib=3,twist=2.132,flatten=.868)


def veil(m, seed, hood):
    """Hollow cowl rolling around an open face, with a turned selvedge."""
    end=.222 if hood else .311
    rows=[(-end,.21,.20,.32),(-.182,.176,.181,.56),(-.123,.156,.158,.723),
          (-.051,.138,.151,.831),(.018,.132,.156,.883),(.094,.126,.149,.71),
          (.126,.112,.146,.447),(.14,.093,.119,.001),(.156,.069,.071,.0),
          (.174,0.,.0,.0)]
    if hood:
        rows[0]=(-.223,.231,.197,.16)
    def cloth(u,v,i,j):
        if j==9:
            return 0.,.174,-.015
        y,w,d,a=rows[j]
        theta=a+(tau-2*a)*u
        fold=.009*sin(15*theta+5*v)+.009*cos(9*theta-2*v+seed)
        edge=exp(-min(u,1-u)*19)
        drape=fold*(1-v)**.74+.004*edge*(.6-v)
        return (sin(theta)*(w+drape),y-.023*edge*(1-v),
                cos(theta)*(d+drape+.026*edge)-.018*(1-edge))
    detail=not m.far and m.name.startswith('saint')
    n=57 if detail else m.steps(36,12)
    m.grid(n,len(rows)-1,cloth,MARBLE,.92,wrap=False,
           tint=lambda u,v,i,j:.852+.103*cos(14*tau*u+.2*j))
    if not m.far:
        for u in (0,1):
            pts=[cloth(u,j/(9 if detail else 7),0,j) for j in range(8)]
            m.sweep(spline(pts,2) if detail else pts,.009 if hood else .006,MARBLE,HEM,8 if detail else 6)
            if detail:
                ridge=[cloth(.017+.966*u,j/9,0,j) for j in range(8)]
                m.sweep(spline(ridge,2),.0035,MARBLE,.57,7)
        if detail and seed in (1,7,11):
            wimple(m,seed)
    # Turn the cloth back under itself. The interior is visible through
    # the eye opening and briefly in profile when passing a statue.
    def lining(u,v,i,j):
        x,y,z=cloth(u,v,i,j)
        return x*.879,y-.012,z*.867-.016
    m.grid(n,9,lining,MARBLE,.41,wrap=False,flip=True)
    for u in (0,1):
        def lip(t,v,i,j):
            return (lining if i else cloth)(u,v,0,j)
        m.grid(1,9,lip,MARBLE,.61,wrap=False,flip=(u==0))
    m.grid(n,1,lambda u,v,i,j:(lining if j else cloth)(u,0,i,0),MARBLE,.663,wrap=False,flip=True)


def wimple(m,seed):
    """Nuns' tucked inner linen. A narrow fillet frames the brow and ears."""
    # These controls follow one side of the skull in the same coordinate
    # system as the individual portrait, from the centre front to the nape.
    line=[(0,.084,.088),(.029,.081,.085),(.055,.069,.079),
          (.078,.037,.065),(.083,-.003,.055),(.078,-.043,.061),
          (.069,-.076,.065),(.055,-.109,.066),(.022,-.14,.062),(0,-.146,.064)]
    inner=spline(line,3)
    outer=spline([(0,.127,.064),(.046,.114,.067),(.083,.096,.056),
                  (.102,.041,.037),(.105,.003,.027),(.099,-.04,.025),
                  (.089,-.087,.038),(.078,-.133,.041),(.036,-.174,.051),(0,-.18,.051)],3)
    for side in (-1,1):
        def pleat(u,v,i,j):
            p=inner[i].lerp(outer[i],v)
            p.z+=.0032*sin(pi*v)*(.68+sin(29*u+seed+9*v))+.001
            return side*p.x,p.y,p.z
        m.grid(len(inner)-1,5,pleat,MARBLE,.824,wrap=False,flip=side<0,
               tint=lambda u,v,i,j:.87-.26*v+.044*cos(33*u+13*v))
        m.sweep([pleat(i/27,0,i,0) for i in range(28)],.0038,MARBLE,.974,7)
        m.sweep([pleat(i/27,.216,i,0) for i in range(28)],.0017,MARBLE,.547,6)


def crown(m, seed, queen=False):
    r=.139 if queen else .121
    with m.at((0,.046,0),scale=(1.,1.,1.078)):
        m.turn(O,[(r*.94,0),(r+.007,.006),(r+.007,.018),(r,.028),
               (r+.01,.062),(r+.006,.067),(r-.023,.067)],MARBLE,.936,24)
        for i in range(8):
            with m.at(ry=tau*i/8):
                h=.123 if i%2==0 else .072
                m.cut((0,.055,r),[(-.043,0),(-.012,.04),(0,h),(.012,.04),(.043,0)],
                      .018,MARBLE,.949,.003)
                if not m.far:
                    m.egg((0,h+.054,r),.012,MARBLE,.9,7,4)
                    rosette(m,(0,.043,r+.005),.02,MARBLE,.72,5,False)


def mitre(m):
    with m.at((0,.023,0)):
        m.turn(O,[(.114,0),(.128,.007),(.126,.047),(.132,.051),(.115,.056)],
               MARBLE,.852,22)
        for s in (-1,1):
            with m.at((0,.034,s*.036),ry=(1-s)*pi/2,rx=.194):
                outline=[(-.113,0),(-.134,.106),(-.12,.179),(0,.31),(.12,.179),
                         (.134,.106),(.113,0)]
                m.cut(O,outline,.084,MARBLE,.915,.014)
                m.box((0,.136,.043),(.039,.267,.008),MARBLE,HEM,0)
                m.box((0,.127,.043),(.247,.035,.008),MARBLE,HEM,0)
                if not m.far:
                    rosette(m,(0,.126,.049),.042,MARBLE,.98,6,False)
                    m.sweep([(x,y,.038) for x,y in outline],.007,MARBLE,HEM,6)


def helm(m, broken):
    m.turn(O,[(.119,-.018),(.137,.007),(.136,.044),(.127,.071),(.105,.109),
           (.082,.145),(.042,.173),(0,.193)],MARBLE,.851,20)
    m.turn(O,[(.126,-.001),(.142,.004),(.142,.024),(.128,.031)],MARBLE,.96,20)
    m.turn(O,[(.106,-.154),(.13,-.102),(.142,-.044),(.141,-.032),(.101,-.031)],
           MARBLE,.78,18)
    m.turn(O,[(.129,-.045),(.132,-.019),(.131,-.009),(.130,.003)],MARBLE,.21,18)
    if not broken:
        m.cut((0,-.022,.142),[(-.021,.043),(-.013,-.08),(0,-.125),(.013,-.08),
               (.021,.043)],.022,MARBLE,.94,.004)
    if not m.far:
        for i in range(-4,5):
            if i==0:
                continue
            with m.at(ry=i*.208):
                m.box((0,-.081,.134),(.009,.052,.006),MARBLE,.18,0)
                m.egg((0,.014,.14),.006,MARBLE,.97,6,4)
