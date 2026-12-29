"""The sanctuary's fixed light fittings, from vaulted nave to crypt wall."""
from math import cos, pi, sin, tau
from atelier import O, clamp, shade, spline
from ornament import almond, arch, finial, foil, lancet, rosette, scroll

IRON, BRASS, WAX = 'iron', 'brass', 'wax'


def taper(m, xyz, r, h, phase=0., detailed=True):
    """An uneven rolled lip around sunken warm wax and a black twisted wick."""
    with m.at(xyz,ry=phase):
        near = detailed and not m.far
        rings = [(0,0,.78),(.91,0,.8),(1,.024,.89),(.987,.38,.92),
                 (1.01,.83,.96),(1,.97,1.),(.89,1.,1.),(.61,.979,.99),
                 (.45,.937,.71),(0,.93,.38)] if near else [
                 (0,0,.76),(.99,0,.82),(1,.986,1.),(.79,1,1.),(0,.938,.62)]
        def surface(u,v,i,j):
            a=tau*u
            rr,y,_=rings[j]
            rr *= r*(1.+.027*sin(3*a+phase)+.022*sin(5*a+y))
            offset=(.017*sin(3*a+phase)+.008*cos(5*a)+.019*sin(a))
            return (rr*sin(a)+.081*r*y*y,
                    h*y+h*offset*y**6*clamp(rings[j][0]*1.6),rr*cos(a))
        m.grid(24 if near else (8 if not m.far else 6),len(rings)-1,surface,WAX,
               tint=lambda u,v,i,j:shade((1.,.98,.92),rings[j][2]))
        if not m.far:
            m.sweep([(0,h*.931,0),(.08*r,h+.009,0),(.17*r,h+.016,-r*.05)],
                    [r*.064,r*.055,r*.026],IRON,.12,5)
        m.wick((r*.104,h+.031,0))
        if not near:
            return
        # Slip-cast rivulets with bead-shaped lower tips, merging at the rim.
        for i in range(5):
            a = i*2.374+.62*sin(i+.74*phase)
            end = .48+.326*cos(i*1.816+.6+2*phase)
            length = .955-end
            rows = [(.987,.06,.915),(.93,.142,.975),(.818,.087,.997),
                    (.236,.092,.994),(.157,.124,.997),(.069,.151,1.01),(0,.025,.994)]
            path,rad=[],[]
            for t,b,d in rows:
                y = end+length*t
                angle = a+.14*cos(4.1*y+3*i+phase)
                path.append((sin(angle)*r*d+.081*r*y*y,h*y,cos(angle)*r*d))
                rad.append(r*b*(1+.33*cos(i+.93)))
            m.sweep(path,rad,WAX,1.,6)
        if xyz[1] == 0:
            puddle(m,O,r*1.16,r*.01,h*.035,phase)


def puddle(m, xyz, r, z, h, phase):
    with m.at(xyz):
        def rim(u,v,i,j):
            a=tau*u
            d=r*(.95+.083*sin(5*a+phase)+.057*sin(9*a+.78))
            s=[0,.81,.952,1.][j]*d
            return s*sin(a), h*[1.,.892,.738,0][j], s*cos(a)+z
        m.grid(m.steps(34,7),3,rim,WAX,.87,flip=True)


def candles(m):
    for x,z,h,r,seed in [(0,0,.327,.046,.81),(-.113,.041,.188,.037,.38),
                         (.061,-.108,.253,.033,1.59),(.113,.058,.122,.041,1.23),
                         (-.021,.129,.158,.034,2.98)]:
        taper(m,(x,0,z),r,h,seed)
    puddle(m,O,.185,.007,.013,.529)
    if not m.far:
        puddle(m,(-.128,0,-.084),.056,0,.005,.891)


def waxspill(m):
    def sheet(u,v,i,j):
        x=(u-.5)*.351
        reach=sin(pi*u)**.77
        depth=.024+reach*(.023+.071*(.5+.5*cos(8.1*pi*u+.31))**1.7+.044*(.5+.5*sin(17*pi*u)))
        y,z=[(.002,-.19*reach),(.012,-.114*reach),(.019,-.036),(.013,.006),
             (.001,.018),(-depth*.72,.016),(-depth,.005)][j]
        y*=.95+.05*cos(29*u)
        return x,y,z+.003*sin(36*u+1)*reach
    m.grid(m.steps(54,14),6,sheet,WAX,.86,wrap=False,flip=True)
    if m.far:
        return
    for i in range(7):
        x=.049*(i-3)
        h=.067+.045*(.5+.5*sin(i*2.47))+.059*(.5+.5*cos(i*2.34))
        m.sweep(spline([(x,.016,-.021),(x,.01,.013),(x,-.003,.021),
                 (x-.005,-h*.72,.013),(x+.002,-h*.938,.008),(x+.004,-h,.007)],3),
                [.003,.005,.007,.008,.009,.009,.008,.007,.006,.005,.006,.008,.009,.008,.005,.001],WAX,.97,8)


def saucer(m, xyz, r=.083):
    with m.at(xyz,scale=r/.083):
        m.turn(O,[(0,-.088),(.026,-.086),(.025,-.073),(.012,-.058),
            (.016,-.023),(.064,-.017),(.082,-.004),(.083,.008),(.072,.014),
            (.061,.004),(.033,.001),(0,.001)],BRASS,.71,12)


def candlestand(m):
    m.turn(O,[(0,0),(.206,0),(.217,.02),(.187,.047),(.17,.054),(.178,.071),
           (.14,.091),(.124,.102),(.08,.137),(.053,.214),(.071,.242),
           (.069,.271),(.049,.289),(.042,.35),(.042,.819),(.076,.85),
           (.083,.876),(.061,.926),(.059,.97),(.092,1.02),(.083,1.053),
           (.027,1.073),(.021,1.215),(0,1.221)],BRASS,.72,18,6,.068)
    for y,r in [(.052,.18),(.282,.061),(.817,.059),(.985,.071)]:
        m.turn((0,y,0),[(r*.88,-.01),(r,0),(r,.016),(r*.86,.025)],IRON,.68,12)
    if not m.far:
        for i in range(6):
            with m.at(ry=tau*i/6):
                m.sweep([(0,.26,.028),(0,.174,.081),(0,.108,.151),
                         (0,.094,.219),(0,.043,.224),(0,.022,.224)],
                        [.013,.022,.027,.029,.013,.024],BRASS,.91,8)
                m.egg((0,.022,.222),(.031,.022,.041),BRASS,.87,8,5)
                m.spindle((0,.329,.041),(0,.789,.041),.009,BRASS,.99,6)
    saucer(m,(0,1.236,0),.093)
    taper(m,(0,1.237,0),.046,.223,.69,not m.far)
    for i in range(4):
        with m.at(ry=tau*i/4+.21):
            pts=spline([(0,.908,0),(0,.927,.062),(0,.894,.168),
                        (0,.924,.222),(0,1.012,.24),(0,1.044,.24)],m.steps(3,1))
            m.sweep(pts,.016,BRASS,.84,7)
            if not m.far:
                with m.at(ry=-pi/2):
                    scroll(m,(.15,.954,0),.056,1.23,.008,BRASS,.82,-pi/2,1,1.)
                    almond(m,(.054,.92,0),.037,.119,BRASS,.89,-.49)
            saucer(m,(0,1.12,.24),.076)
            taper(m,(0,1.122,.24),.035,.165+.014*cos(3*i),i,detailed=False)


def chain(m, a, b, count):
    """Each suspension chain follows the same diagonal as the loaded rod."""
    from mathutils import Vector
    delta = Vector(b)-Vector(a)
    d=delta.length
    if m.far:
        m.spindle(a,b,.015,IRON,.8,5)
        return
    angle = -delta.z/delta.y
    from math import atan
    with m.at(a,rx=-atan(angle)):
        step = d/count
        for i in range(count):
            with m.at((0,(i+.5)*step,0),ry=(i%2)*pi/2):
                m.hoop(O,.32*step,.083*step,IRON,.83,10,5,1.92)


def chandelier(m):
    # Crown, central load-bearing shaft, chased bowl and downward pendant.
    m.hoop((0,-.092,0),.077,.015,IRON,.8,18,6)
    m.turn(O,[(0,-2.),(.059,-1.951),(.101,-1.862),(.059,-1.797),
              (.094,-1.764),(.117,-1.733),(.187,-1.684),(.217,-1.591),
              (.202,-1.558),(.121,-1.547),(.057,-1.46),(.039,-1.332),
              (.039,-.63),(.067,-.562),(.119,-.487),(.091,-.347),
              (.171,-.306),(.172,-.251),(.099,-.238),(.063,-.173),
              (.029,-.143),(0,-.143)],BRASS,.70,16,8,.073)
    m.turn(O,[(.162,-1.625),(.552,-1.558),(.732,-1.537),(.762,-1.505),
              (.759,-1.384),(.731,-1.364),(.683,-1.364),(.675,-1.389),
              (.659,-1.459),(.114,-1.545)],IRON,.78,36)
    # Main forged hoop and its inner lip. Open centre with spokes below.
    m.turn(O,[(.963,-1.549),(1.014,-1.553),(1.033,-1.532),(1.022,-1.505),
              (1.022,-1.328),(1.04,-1.303),(1.037,-1.28),(.978,-1.271),
              (.962,-1.298),(.971,-1.49),(.963,-1.549)],IRON,.83,48)
    for y,r in [(-1.536,1.027),(-1.286,1.032),(-1.391,.754)]:
        m.turn((0,y,0),[(r-.011,-.018),(r+.013,-.012),(r+.016,.009),
               (r-.009,.016)],BRASS,.77,48)
    for i in range(12):
        with m.at(ry=i*tau/12):
            if i%3==0:
                chain(m,(0,-1.319,.988),(0,-.269,.135),12)
                m.hoop((0,-1.264,.983),.056,.014,IRON,.88,12,6)
            m.sweep([(0,-1.613,.131),(0,-1.611,.427),(0,-1.575,.891),
                     (0,-1.543,1.015),(0,-1.483,1.128),(0,-1.398,1.175),
                     (0,-1.264,1.175)],.024,IRON,.87,7)
            if not m.far:
                with m.at(ry=-pi/2):
                    scroll(m,(1.192,-1.485,0),.077,1.13,.012,BRASS,.85,pi/2,-1)
                m.egg((0,-1.429,1.025),(.045,.045,.019),BRASS,.88,8,6)
                with m.at(ry=pi/12):
                    foil(m,(0,-1.412,1.022),.112,.011,BRASS,.89,4,16)
                    rosette(m,(0,-1.412,1.026),.055,BRASS,.8,5,False)
                    finial(m,(0,-1.292,1.),.043,.172,BRASS,.73,8)
                    with m.at((0,-1.55,.99),rx=pi):
                        finial(m,O,.045,.185,BRASS,.75,8)
            saucer(m,(0,-1.183,1.175),.099)
            taper(m,(0,-1.182,1.175),.049,.244+.057*cos(i*4.47),i,False)
            if i%3==1:
                m.sweep([(0,-1.449,.713),(0,-1.26,.714),(0,-1.025,.70)],
                        .023,BRASS,.77,7)
                saucer(m,(0,-.949,.7),.083)
                taper(m,(0,-.948,.7),.045,.19+.039*sin(i),.11*i,False)


def lamp_body(m):
    """Six glass lights between iron mullions, an ogee roof and a smoke vent."""
    m.turn(O,[(0,0),(.038,.025),(.054,.052),(.088,.063),(.151,.087),
           (.155,.109),(.139,.124),(.115,.134),(0,.134)],IRON,.92,6,fixed=True)
    m.turn(O,[(.138,.117),(.14,.365)],'glass',1.,6,fixed=True)
    m.turn(O,[(0,.362),(.158,.362),(.166,.378),(.154,.391),(.124,.392),
           (.079,.446),(.064,.467),(.056,.504),(.067,.517),(.065,.527),
           (.031,.534),(0,.54)],IRON,.93,6,fixed=True)
    m.hoop((0,.535,0),.026,.006,IRON,.87,12,5)
    # A pierced cage that also reads against a bright wick at a distance.
    # Each light is a pair of ogees joined by a quatrefoil at its base.
    # Stay inside the two hinged shutters of the escape passage.
    for i in range(6):
        with m.at(ry=i*tau/6):
            m.spindle((0,.112,.141),(0,.37,.141),.0125,IRON,.70,6)
            with m.at(ry=pi/6):
                if m.far:
                    m.sweep([(-.064,.128,.126),(0,.193,.126),(.064,.128,.126)],
                            .008,IRON,.74,4)
                    m.sweep([(-.064,.29,.127),(0,.353,.127),(.064,.29,.127)],
                            .01,IRON,.74,4)
                else:
                    foil(m,(0,.156,.128),.032,.0054,IRON,.68,4,16)
                    for s in (-1,1):
                        m.sweep([(.064*s,.233,.129),(.051*s,.284,.129),
                                 (.034*s,.307,.13),(.011*s,.32,.13),
                                 (0,.35,.13)],.0066,IRON,.71,5)
                        m.sweep([(.064*s,.206,.128),(.058*s,.179,.128),
                                 (.032*s,.169,.128),(.021*s,.157,.128)],
                                .006,BRASS,.57,5)
                    m.turn((0,.306,.13),[(0,0),(.011,.013),(.007,.029),
                           (.018,.046),(.018,.062),(0,.062)],IRON,.84,6)
                    m.cut((0,.465,.056),lancet(.026,.038,n=3),.005,IRON,.06)
                    m.egg((0,.10,.136),(.011,.011,.005),BRASS,.86,7,4)
            # Cast joints and a ribbed rain cap. The little shoulder
            # horns remain legible in profile, even on the simpler LOD.
            if not m.far:
                for y in (.117,.33):
                    m.turn((0,y,.141),[(.011,0),(.018,.003),(.018,.014),
                           (.014,.022),(.011,.031)],BRASS,.71,6)
                m.sweep([(0,.376,.157),(0,.403,.161),(0,.433,.127),
                         (0,.443,.092),(0,.471,.064)],.009,IRON,.71,6)
                m.sweep([(0,.093,.142),(0,.061,.145),(0,.029,.118),
                         (0,.024,.078),(0,.039,.057)],.0078,IRON,.79,6)
            finial(m,(0,.371,.151),.019,.079,BRASS,.66,7)
    if not m.far:
        m.turn(O,[(.097,.067),(.151,.085),(.154,.096),(.149,.097)],
               BRASS,.8,6,fixed=True)
        m.turn(O,[(.159,.366),(.172,.370),(.166,.378),(.157,.379)],
               BRASS,.69,6,fixed=True)
        taper(m,(0,.131,0),.036,.095,.67,False)
    else:
        with m.at((0,.131,0),ry=.67):
            m.wick((.036*.104,.095+.031,0))


def lantern(m):
    m.cut((0,.334,.015),[(-.029,-.216),(-.058,-.157),(-.038,-.12),(-.038,.152),
          (0,.227),(.038,.152),(.038,-.12),(.058,-.157),(.029,-.216)],
          .031,IRON,.82,.005)
    with m.at(ry=-pi/2):
        p=spline([(0,.521,0),(.118,.548,0),(.219,.603,0),
                  (.31,.608,0),(.357,.581,0),(.358,.556,0)],m.steps(3,1))
        m.sweep(p,.013,IRON,.92,7)
        m.sweep([(.021,.311,0),(.039,.382,0),(.098,.44,0),(.169,.471,0),
                 (.234,.519,0),(.261,.609,0)],.009,IRON,.81,6)
        if not m.far:
            scroll(m,(.132,.505,0),.063,1.17,.008,BRASS,.64,1.57,-1,.92)
            scroll(m,(.084,.377,0),.049,1.28,.007,IRON,.85,-pi,1,1.)
    for y in (.198,.468):
        m.egg((0,y,.03),(.014,.014,.011),BRASS,.86,7,5)
    with m.at((0,.01,.35)):
        lamp_body(m)


def hanging(m):
    with m.at((0,-.567,0)):
        lamp_body(m)
        with m.at((0,.022,0),rx=pi):
            finial(m,O,.041,.161,IRON,.83,12)
            if not m.far:
                m.turn(O,[(.024,.027),(.035,.034),(.033,.041),(.021,.044)],
                       BRASS,.79,12)
                for i in range(6):
                    with m.at(ry=i*tau/6):
                        m.sweep([(0,-.01,.108),(0,.023,.097),(0,.032,.066),
                                 (0,.062,.041),(0,.075,.038)],.007,BRASS,.71,5)


def pieces(_):
    return [('chandelier',chandelier,True),('candlestand',candlestand,True),
            ('lantern',lantern,True),('hanging',hanging,True),
            ('candle',lambda m:taper(m,O,.037,.18),True),('candles',candles,True),
            ('waxspill',waxspill,False)]
