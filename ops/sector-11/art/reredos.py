"""Retable between the mensa and the great rose. The tunnel is a real void.

Origin (0,.60,-18.83) in nave.js. The lower jambs, including all mouldings,
stay inside the two .48m wall sections. The concealed stair remains passable
after the separate predella slides away. No geometry crosses below the lintel.
"""
from math import pi, tau
from atelier import O, X, Z
from ornament import arch, band, finial, foil, lancet, panel, rosette
from saints import saint

ROCK, GOLD = 'stone', 'brass'
DARK = (.237,.246,.264)
LIGHT = (.538,.512,.472)


def frame(m):
    """Gilt jambs with a recessed frame on the reveal facing the passage."""
    for sign in (-1,1):
        with m.at((sign*1.62,0,.301),scale=(sign,1,1)):
            m.box((0,1.346,.0),(.411,2.692,1.891),ROCK,DARK,.023)
            m.box((0,.116,0),(.479,.232,1.905),ROCK,LIGHT,.018)
            m.box((0,2.567,0),(.478,.224,1.91),ROCK,.412,.014)
            for y in (.243,2.404):
                band(m,(0,y,0),.415,1.877,[(0,-.066),(.027,-.032),(.027,.014),
                     (.015,.036),(.019,.067),(0,.091)],ROCK,.439)
                m.box((0,y-.012,0),(.479,.024,1.938),GOLD,.77)
            for s in (-1,1):
                # A pair of lancets on the exposed inner and outer returns.
                with m.at((s*.205,0,0),ry=s*pi/2):
                    for x in (-.449,.449):
                        arch(m,(x,.407,.012),.765,1.921,.022,ROCK,.411,back=.111)
                        if not m.far:
                            arch(m,(x,.473,.018),.657,1.749,.014,GOLD,.681)
                            foil(m,(x,1.719,.014),.221,.017,ROCK,LIGHT,5)
                            for t in (-1,1):
                                arch(m,(x+.144*t,.538,.015),.248,.981,.012,ROCK,.428)
            for x in (-.146,.146):
                m.turn((x,.266,.952),[(.084,0),(.085,.1),(.053,.153),(.045,.216),
                       (.047,1.957),(.063,2.014),(.071,2.035),(.079,2.082),
                       (.092,2.091),(.088,2.186),(.033,2.191)],ROCK,LIGHT,12,5,.122)
                if not m.far:
                    for y in (.421,2.258,2.413):
                        m.turn((x,y,.952),[(.047,-.018),(.067,-.013),
                               (.067,.013),(.045,.018)],GOLD,.87,10)
            if not m.far:
                for i in range(6):
                    y=.558+i*.309
                    with m.at((0,y,.966),rz=pi*.25):
                        panel(m,O,.178,.178,.026,ROCK,LIGHT,.318)
                    rosette(m,(0,y,.976),.076,GOLD,.796,5,False)
    # Edges and spandrels rise above the moving stone gate, even at LOD.
    m.box((0,2.887,.26),(6.76,.49,1.82),ROCK,DARK,.024)
    band(m,(0,2.643,.304),6.739,1.746,[(.003,0),(.04,.048),(.076,.067),
         (.078,.119),(.013,.134),(.012,.303),(.037,.324),(.093,.406),
         (.093,.464),(.002,.472)],ROCK,LIGHT,.044)
    for y in (2.74,3.049):
        m.box((0,y,.306),(6.919,.024,1.943),GOLD,.762,.006)
    if m.far:
        return
    # Recessed fleurs-de-lis across the lintel, a solitary large rose at XI.
    for i in range(-10,11):
        with m.at((i*.314,2.867,1.189)):
            if i==0:
                m.hoop(O,.137,.02,GOLD,.925,18,5)
                rosette(m,(0,.0,.024),.131,GOLD,.9,8)
            else:
                foil(m,O,.113,.016,GOLD,.821,4,16)
                rosette(m,(0,.0,.013),.062,ROCK,LIGHT,4,False)
    for i in range(-4,5):
        for z in (-.279,.303,.88):
            with m.at((i*.69,2.64,z),rx=pi*.5):
                # This is the actual underside seen from the descending stair.
                panel(m,(0,0,-.031),.624,.491,.036,ROCK,.32,.52)


def cross_outline():
    """A cross pattée with slightly splayed, cusped leaf terminals."""
    return [(-.106,-1.19),(-.072,-1.126),(-.061,-.107),(-.117,-.064),
            (-.478,-.076),(-.589,-.132),(-.572,-.043),(-.625,0),(-.572,.043),
            (-.589,.132),(-.471,.077),(-.121,.064),(-.066,.112),(-.071,.395),
            (-.125,.493),(-.043,.493),(0,.556),(.043,.493),(.125,.493),(.071,.395),
            (.066,.112),(.121,.064),(.471,.077),(.589,.132),(.572,.043),(.625,0),
            (.572,-.043),(.589,-.132),(.478,-.076),(.117,-.064),(.061,-.107),
            (.072,-1.126),(.106,-1.19),(.03,-1.175),(0,-1.233),(-.03,-1.175)]


def monstrance(m):
    """Suspended gold cross, set forward of a recessed sunburst and tracery."""
    with m.at((0,4.617,.941),scale=1.099):
        m.spindle((0,.536,0),(0,1.516,0),.016,GOLD,.846)
        with m.at((0,1.483,0),rx=pi):
            finial(m,O,.089,.226,GOLD,.91)
        with m.at((0,0,-.192)):
            m.hoop(O,.657,.025,GOLD,.745,40,5)
            if not m.far:
                m.hoop(O,.59,.015,GOLD,.559,40,5)
            count=16 if m.far else 32
            for k in range(count):
                with m.at(rz=k*tau/count):
                    h=.544 if k%2 else .666
                    m.shape([(-.03,.252,0),(.03,.252,0),(0,.262,.041),(0,h,0)],
                            [(0,1,2),(0,2,3),(1,3,2),(1,0,3)],GOLD,.867)
                    if k%2==0 and not m.far:
                        m.egg((0,.691,0),.024,GOLD,.832,6,4)
        if not m.far:
            for y in (.574,.749,.912):
                m.hoop((0,y,0),.031,.009,GOLD,.937,10,5,1.45)
        m.hoop((0,0,-.027),.303,.024,GOLD,.961,32,6)
        m.cut(O,cross_outline(),.093,GOLD,.894,.011,2)
        m.box((0,-.34,.053),(.058,1.599,.023),GOLD,1.,.008)
        m.box((0,0,.054),(1.136,.058,.025),GOLD,1.,.008)
        m.hoop((0,0,.074),.132,.022,GOLD,.952,24,6)
        rosette(m,(0,0,.087),.142,GOLD,.933,8)
        if not m.far:
            for x,y in ((0,.447),(.509,0),(-.509,0),(.0,-1.134)):
                rosette(m,(x,y,.057),.057,ROCK,.619,6,False)
            for x,y in ((.186,.19),(.186,-.19),(-.186,.19),(-.186,-.19)):
                rosette(m,(x,y,-.03),.068,GOLD,.876,5,False)


def pinnacle(m, x, y, z, w, height, cross):
    """Crocketed octagonal pinnacles with a metal flower at each terminal."""
    with m.at((x,y,z),scale=(w,height,w)):
        b=[(0,0),(.416,0),(.5,.091),(.402,.118),(.355,.199),(.319,.319),
           (.378,.346),(.363,.392),(.28,.415),(.057,.781),(0,.802)]
        if m.far:
            b=[(0,0),(.492,.031),(.345,.146),(.366,.377),(.046,.797),(0,.814)]
        m.turn(O,b,ROCK,LIGHT,8,fixed=True)
        for h,r in ((.109,.45),(.397,.4),(.761,.111)):
            m.turn((0,h,0),[(r*.59,-.026),(r,0),(r,.014),(r*.53,.02)],GOLD,.889,8)
        if not m.far:
            for k in range(4):
                with m.at(ry=pi/2*k):
                    m.sweep([(0,.119,.39),(0,.316,.322),(0,.392,.317),(0,.779,.046)],
                            [.044,.035,.034,.017],GOLD,.853,5,ref=X,flatten=.553)
                    for i in range(3):
                        t=i/3
                        # Tapered leaf crockets grow from each rib.
                        with m.at((0,.43+t*.322,.285-t*.198),rx=.51):
                            m.turn(O,[(0,0),(.087,.034),(.137,.059),(.053,.088),(0,.114)],
                                   ROCK,LIGHT,5)
        if cross:
            m.cut((0,.78,0),[(-.061,0),(.061,0),(.04,.114),(.252,.105),(.252,.155),
                  (.04,.143),(.083,.22),(-.083,.22),(-.04,.143),(-.252,.155),
                  (-.252,.105),(-.04,.114)],.117,GOLD,.923,.008,1)
        else:
            finial(m,(0,.72,0),.236,.28,GOLD,.866,10)


def gable(m,x,spring,peak,width,z,portrait=None):
    """A recessed Gothic niche. Each jamb and archivolt has real depth."""
    bottom=3.102
    span, rise = peak-bottom, peak-spring
    w=width
    n=m.steps(7)
    with m.at((x,bottom,0)):
        # Entire wall section, from the back of the stair to the niche.
        shape=lancet(w,span,rise,n)
        m.cut((0,0,(z-1.129)/2),shape,z+.153,ROCK,DARK,.02,1)
        back=z-.488
        arch(m,(0,.035,back+.026),w-.123,span-.157,.038,ROCK,.412,
             rise-.097,.174,seg=7)
        # A hood enclosing the niche, with independent reveals at both sides.
        hood=shape[2:]+[(a*.885,b-.157) for a,b in shape[2:][::-1]]
        m.cut((0,0,z-.214),hood,.506,ROCK,.395,.014,1)
        if not m.far:
            # Ridge ribs cover the exposed return when viewed from above.
            for depth in (-.585, z-.496):
                m.sweep([(a,b,depth) for a,b in shape[2:]],.049,ROCK,LIGHT,7)
            m.sweep([(0,span,-.608),(0,span,z+.014)],.049,GOLD,.687,7)
        for s in (-1,1):
            mid=(spring-bottom)*.5
            m.box((s*(w/2-.054),mid,z-.234),(.116,mid*2+.102,.534),
                  ROCK,.347,.013)
        arch(m,(0,.067,z+.033),w-.052,span-.033,.068,ROCK,LIGHT,rise-.03)
        arch(m,(0,.11,z+.062),w-.197,span-.209,.026,GOLD,.941,rise-.126)
        if not m.far:
            arch(m,(0,.153,z+.033),w-.289,span-.338,.017,ROCK,LIGHT,rise-.214)
            # Candle-flame crockets follow each true circular arc.
            for i,(a,b) in enumerate(shape[3:-1]):
                if i%2==1:
                    continue
                with m.at((a,b,z+.047),rz=-.708 if a>=0 else .708):
                    finial(m,O,.04,.174,GOLD,.936,8)
        if portrait is not None:
            seed,scale=portrait
            pedestal=(0,.072,z-.213)
            m.turn(pedestal,[(0,0),(.334,0),(.373,.067),(.322,.127),(0,.127)],ROCK,.438,8)
            m.turn(pedestal,[(.343,.029),(.375,.049),(.355,.082)],GOLD,.822,8)
            far=m.far
            with m.at((0,.194,z-.195),scale=(scale,scale,scale*.772)):
                m.far=True
                saint(m,seed)
                m.far=far
            h=1.65*scale+.187
            m.hoop((0,h,z-.374),.25*scale,.024,GOLD,.889,21,6)
        else:
            for s in (-1,1):
                for k in range(3):
                    dz=.076*k
                    m.turn((s*(.826+dz),.063,z-.191+k*.109),
                           [(.092,.0),(.095,.125),(.064,.184),(.057,1.63),
                            (.083,1.716),(.088,1.763),(.069,1.824),(0,1.824)],
                           ROCK,LIGHT if k%2==0 else .351,11)
                    finial(m,(s*(.826+dz),1.796,z-.191+k*.109),.081,.295,GOLD,.767,9)
            for s in (-1,1):
                foil(m,(s*.514,.478,back+.076),.177,.018,GOLD,.736,5)
                rosette(m,(s*.514,.478,back+.081),.097,GOLD,.752,6)


def canopy(m, x, y, z, width, rise, tip_z, large=False):
    """S-curves over a niche, meeting its pinnacle on the central spine.

    At either end the two sloping members sweep back from the face of
    the archivolt to the turned stem. Leave the spandrel physically open
    so the rim of the rose window reads between the ribs.
    """
    steps=m.steps(16,8)
    r=.061 if large else .041
    for side in (-1,1):
        def ogee(t, dy=0, dz=0):
            u=1-t
            # Cubic in the plane of the front, with vertical tangents
            # at the foot and at the crest.
            v=t*t*(1+2*u)
            a=.5*width*(1-v)
            b=rise*(t*t*t+3*t*u*(.54*u+.47*t))
            return (x+side*a,y+b+dy,z+(tip_z-z)*v+dz)
        ridge=[ogee(j/steps) for j in range(steps+1)]
        m.sweep(ridge,r,ROCK,(.659,.621,.558),8,ref=Z)
        m.sweep([ogee(j/steps,.013,r*.912) for j in range(steps+1)],
                r*.366,GOLD,.95,6,ref=Z)
        if not m.far:
            m.sweep([ogee(j/steps,-r*.74,-r*.376) for j in range(steps+1)],
                    r*.632,ROCK,.329,6,ref=Z)
            # Hooked leaves cupping the slope. A narrowed stem meets
            # the stone at the base and divides into a pair of lobes.
            for i in range(4 if large else 3):
                t=.225+i*(.164 if large else .215)
                with m.at(ogee(t),rz=-side*(.62+.26*(i%2)),scale=r):
                    m.sweep([(0,0,0),(.31*side,.984,0),(.16*side,1.493,.22),
                             (-.35*side,1.96,.315)],[.588,.535,.652,.217],
                            ROCK,LIGHT,6,ref=Z)
                    m.egg((.003,1.636,.52),(.378,.548,.272),GOLD,.814,6,4)


def screen(m):
    frame(m)
    gable(m,0,4.917,6.482,2.252,1.106)
    for s in (-1,1):
        # Four recessed figures in a processional pair on either side.
        gable(m,s*1.662,4.874,5.714,1.154,.868,(0 if s<0 else 1,.811 if s<0 else .911))
        gable(m,s*2.766,4.363,5.187,1.157,.642,(3 if s<0 else 13,.707))
        for x,h,w,z in ((1.087,5.321,.35,1.116),(2.219,4.783,.321,.927),
                        (3.294,4.366,.282,.743)):
            x*=s
            y=h-3.119
            with m.at((x,3.119,z)):
                m.box((0,y/2,-.319),(.74*w,y,.681),ROCK,DARK,.011)
                m.turn(O,[(0,0),(.515*w,.0),(.499*w,.143),(.302*w,.278),
                       (.269*w,y-.224),(.401*w,y-.118),(.454*w,y-.084),
                       (.453*w,y),(0,y)],ROCK,LIGHT,15,5,.171)
                if not m.far:
                    for f in (.187,y-.111):
                        m.turn((0,f,.0),[(.323*w,0),(.46*w,.014),(.466*w,.059),
                               (.337*w,.087)],GOLD,.871,11)
                    arch(m,(0,.273,.267*w),.356*w,y-.533,.02,GOLD,.828)
        pinnacle(m,s*1.093,5.254,1.063,.394,2.407,False)
        pinnacle(m,s*1.662,5.433,.722,.449,1.517,True)
        pinnacle(m,s*2.221,4.756,.892,.392,2.183,False)
        pinnacle(m,s*2.766,4.96,.538,.43,1.253,True)
        pinnacle(m,s*3.294,4.293,.743,.309,1.91,False)
        canopy(m,s*1.662,4.854,.903,1.084,1.408,.722)
        canopy(m,s*2.766,4.37,.738,1.06,1.286,.538)
    canopy(m,0,5.249,1.125,2.171,1.986,.808,True)
    pinnacle(m,0,6.143,.808,.732,1.957,True)
    monstrance(m)


def pieces(_):
    return [('reredos',screen,True)]
