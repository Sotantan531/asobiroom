"""Attributes of the stationary saints. Each carried object is stone."""
from math import cos, pi, sin, tau
from atelier import O
from faces import MARBLE, HEM
from ornament import almond, finial, foil, rosette, scroll


def tome(m, height=1.144):
    # The gutter is lower than both leaves. The book opens toward the reader.
    with m.at((0,height,.34),rx=-.39):
        for s in (-1,1):
            with m.at(rz=.159*s):
                m.box((s*.114,.0,0),(.229,.022,.29),MARBLE,HEM,.006)
                m.box((s*.11,.037,0),(.217,.055,.267),MARBLE,.96,.009)
                if not m.far:
                    for row in range(4):
                        m.box((s*.115,.065,(row-1.5)*.034),(.13,.004,.009),
                              MARBLE,.531,0)
                    with m.at((s*.114,-.013,0),rx=pi/2):
                        foil(m,O,.077,.007,MARBLE,.835,4,16)
        m.spindle((0,.016,-.152),(0,.016,.152),.032,MARBLE,.822,8)


def staff(m, side, kind):
    x,z=.266*side,.261
    h={'crozier':1.864,'pilgrim':1.724,'sceptre':1.566,'cross':1.731}[kind]
    low=.489 if kind=='sceptre' else 0.
    m.spindle((x,low,z),(x,h,z),.022,MARBLE,.852,10)
    for y in (h-.11,1.028,1.275,low+.036):
        m.turn((x,y,z),[(.021,0),(.03,.009),(.032,.023),(.024,.046)],MARBLE,.934,8)
    if kind=='crozier':
        with m.at((x,h,z),scale=(side,1,1)):
            scroll(m,(-.107,0,0),.107,1.52,.018,MARBLE,.944,0,1,1.03)
            # Lower swept return supporting the open spiral.
            m.sweep([(0,-.127,0),(-.04,-.081,0),(-.076,-.062,0)],
                    [.011,.015,.006],MARBLE,.821,7)
            if not m.far:
                almond(m,(-.06,-.069,.008),.045,.083,MARBLE,HEM,.623)
    elif kind=='cross':
        m.cut((x,h-.12,z),[(-.021,-.152),(.021,-.152),(.021,-.026),(.114,-.04),
              (.114,.034),(.022,.018),(.038,.12),(-.038,.12),(-.022,.018),(-.114,.034),
              (-.114,-.04),(-.021,-.026)],.046,MARBLE,.94,.005)
        rosette(m,(x,h-.12,z+.021),.04,MARBLE,HEM,5,False)
    elif kind=='sceptre':
        finial(m,(x,h-.012,z),.069,.199,MARBLE,.972,14)
    else:
        m.egg((x,h,z),(.045,.051,.045),MARBLE,.848)


def sword(m, broken=False):
    # Four ridged faces run from the faceted tip to the shallow fuller.
    with m.at((0,0,.289)):
        low=.418 if broken else .013
        m.shape([(0,low,0),(-.033,low+.113,0),(0,low+.113,.014),(.033,low+.113,0),
                 (0,low+.113,-.014),(-.052,.941,0),(0,.941,.022),(.052,.941,0),(0,.941,-.022)],
                [(0,2,1),(0,3,2),(0,4,3),(0,1,4),(1,2,6,5),(2,3,7,6),
                 (3,4,8,7),(4,1,5,8)],MARBLE,.93)
        m.turn(O,[(0,.947),(.034,.947),(.024,.983),(.024,1.229),
                (.038,1.244),(.039,1.272),(.018,1.299),(0,1.302)],MARBLE,.763,10)
        m.sweep([(-.212,.88,0),(-.161,.912,0),(-.069,.939,0),
                 (0,.943,0),(.069,.939,0),(.161,.912,0),(.212,.88,0)],
                [.029,.023,.019,.032,.019,.023,.029],MARBLE,.936,8)
        if not m.far:
            rosette(m,(0,.941,.032),.051,MARBLE,.861,7,False)
            rosette(m,(0,1.254,.028),.033,MARBLE,.884,6,False)
            m.sweep([(0,low+.139,.014),(0,.701,.021),(0,.914,.022)],
                    [.003,.006,.008],MARBLE,HEM,5)


def orb(m,side):
    x=side*.198
    m.egg((x,1.192,.313),.099,MARBLE,.843,16,11)
    m.hoop((x,1.192,.313),.099,.008,MARBLE,.944,20,5)
    with m.at((x,1.192,.313),rx=pi*.5):
        m.hoop(O,.099,.008,MARBLE,.941,20,5)
    m.box((x,1.332,.313),(.017,.108,.017),MARBLE,.957,.003)
    m.box((x,1.347,.313),(.066,.016,.017),MARBLE,.959,.003)


def scapular(m):
    # Pendant and cord following the cowl. A slight asymmetry keeps it from
    # looking pasted flat on the tunic when viewed from the aisle.
    m.sweep([(-.1,1.448,.091),(-.149,1.372,.164),(-.111,1.18,.214),
             (.013,1.093,.202),(.139,1.198,.203),(.148,1.351,.176),
             (.103,1.453,.096)],.007,MARBLE,.683,6)
    with m.at((.013,1.036,.197),rz=.095):
        m.box(O,(.029,.143,.018),MARBLE,.922,.004)
        m.box((0,.019,0),(.107,.027,.021),MARBLE,.908,.004)


def wings(m, broken):
    # Two overlapping ranks of primary and secondary feathers. An arched
    # leading edge carries the load back into the figure's shoulder blades.
    for side in (-1,1):
        with m.at((side*.138,1.259,-.118),ry=side*.131,scale=(side,1.,1.)):
            chipped=broken and side==1
            outline=[(-.049,-.059),(.105,-.183),(.237,-.128),(.359,.073),
                     (.487,.376),(.54,.587),(.552,.74),(.42,.606),
                     (.293,.515),(.153,.416),(.071,.346),(.015,.277),(-.022,.171)]
            if chipped:
                outline=outline[:5]+[(.426,.391),(.38,.316),(.347,.337),(.309,.297),*outline[10:]]
            m.cut(O,outline,.106,MARBLE,.796,.019)
            if m.far:
                continue
            for row in range(3):
                reverse=row==2
                count=10 if not row else 8
                for i in range(count):
                    t=i/(count-1)
                    x=.138+.362*t-(.054 if row==1 else 0.)
                    y=.24+.37*t+.038*t*t-(.037 if row==1 else 0.)
                    if chipped and t>.68:
                        continue
                    length=(.401+.098*sin(pi*t)-.187*t+.03*sin(i))*(.53 if row==1 else 1.)
                    def feather(u,v,a,b):
                        e=u*2-1
                        w=sin(pi*v)**.691
                        return (x-.091*v*(.27+sin(t*pi))+.044*e*w,
                                y-v*length-.022*abs(e)*w,
                                (-1 if reverse else 1)*(.046+(.033 if row==1 else 0.)+
                                 .039*w*(1.-abs(e)**.72)+.015*sin(v*pi)-.005*v))
                    m.grid(4,6,feather,MARBLE,.93,wrap=False,flip=not reverse,
                           tint=lambda u,v,a,b:.74+.16*(1.-abs(2*u-1))+.035*cos(i))
            path=[(.011,.097,.036),(.046,.288,.044),(.203,.462,.037)]
            if not chipped:
                path.extend([(.426,.613,.026),(.551,.741,.018)])
            m.sweep(path,[.049,.044,.027] if chipped else [.049,.044,.036,.028,.002],
                    MARBLE,.951,8)


def palm(m, side):
    with m.at((side*.261,1.019,.277),rz=side*.189,scale=(side,1,1)):
        def stem(y):
            return .011+.053*y+.19*max(y,0)**2
        path=[(stem(y),y,0) for y in [-.219,.084,.153,.222,.291,.36,.429,.528]]
        m.sweep(path,[.016,.017,.014,.012,.01,.009,.007,.003],MARBLE,.896,8)
        def blade(y,w,h,bend,twist):
            with m.at((stem(y),y,0),rz=bend,ry=twist):
                def section(u,v,i,j):
                    a=u*tau
                    f=sin(pi*v)**.761
                    return (sin(a)*w*f-.009*sin(pi*v),v*h,
                            cos(a)*.011*f*(1-.348*abs(sin(a)))+.017*v*v)
                m.grid(m.steps(8,5),m.steps(6),section,MARBLE,
                       tint=lambda u,v,i,j:.779+.181*abs(cos(tau*u)))
        for i in range(6):
            for s in (-1,1):
                blade(.084+.069*i,.024-.0007*i,.165-.011*i,
                      (.841-.037*i)*s-.231,.278*cos(1.43*i+s))
        blade(.425,.026,.155,-.266,-.381)
