"""Bellfounder's patterns and ironwork for the counterweighted mechanism.

Bell rotates about the yoke, gear and pulley spin about local +Z, the lever
swings about +X and each chain link can be turned through 90 degrees about Y.
"""
from contextlib import contextmanager
from math import acos, atan2, cos, pi, sin, tan, tau
from mathutils import Vector
from atelier import O, X, Z, shade
from ornament import almond, arch, foil, rosette

GOLD, IRON, STEEL, WOOD = 'brass','iron','steel','wood'
BRONZE = (.676,.646,.458)
PATINA = (.334,.539,.446)


@contextmanager
def relief(m, shell, y, z, tilt):
    """Wrap a raised cast motif to the turning radius at every vertex."""
    start=len(m.verts)
    transform=m.matrix.copy()
    inv=transform.inverted()
    with m.at((0,y,z),rx=tilt):
        yield
    for i in range(start,len(m.verts)):
        q=inv @ Vector(m.verts[i])
        d=q.z-z-(q.y-y)*tan(tilt)
        a=atan2(q.x,q.z)
        for (r1,y1),(r2,y2) in zip(shell,shell[1:]):
            if y1<=q.y<=y2:
                radius=r1+(r2-r1)*(q.y-y1)/(y2-y1)+d
                m.verts[i]=tuple(transform @ Vector((radius*sin(a),q.y,radius*cos(a))))
                break


def bell(m):
    # Stepped lip and rounded sound bow. The inner wall and crown are fully
    # modelled so the clapper is visible through the open bell from below.
    shell=[(.923,-1.751),(.976,-1.749),(.998,-1.721),(1.,-1.706),
           (.973,-1.682),(.941,-1.674),(.886,-1.626),(.812,-1.513),
           (.756,-1.423),(.701,-1.314),(.658,-1.173),(.613,-.966),
           (.589,-.757),(.578,-.629),(.548,-.537),(.506,-.479),(.43,-.428),
           (.319,-.397),(.163,-.384),(0,-.383),(0,-.473),(.27,-.477),
           (.405,-.509),(.461,-.566),(.493,-.644),(.509,-.851),(.542,-1.075),
           (.627,-1.393),(.689,-1.521),(.748,-1.621),(.827,-1.707),(.923,-1.751)]
    m.turn(O,shell,GOLD,BRONZE,48,tint=lambda u,v,i,j:
           shade(PATINA if j>21 else BRONZE,.916+.086*cos(i*2.517+j*.912)))
    # Paired tone bands mark the shoulder, waist and sound bow.
    for y,r,slope in ((-1.684,.982,.018),(-1.514,.824,.022),(-1.401,.755,.02),
                      (-1.309,.712,.016),(-.736,.599,.004),(-.682,.593,.003),
                      (-.55,.564,.017)):
        m.turn((0,y,0),[(r-.034+slope,-.025),(r+slope,-.013),
               (r+.003,.006),(r-slope*.47,.016),(r-slope-.034,.021)],
               GOLD,.856,48)
    if not m.far:
        for i in range(24):
            with m.at(ry=i*tau/24):
                with relief(m,shell,-1.51,.824,-.531):
                    almond(m,O,.134,.191,GOLD,.891)
                    rosette(m,(0,.057,.006),.042,GOLD,.86,5,False)
                with relief(m,shell,-.698,.591,-.236):
                    almond(m,O,.103,.138,GOLD,.891)
        for i in range(8):
            with m.at(ry=i*pi/4):
                with relief(m,shell,-1.249,.682,-.171):
                    arch(m,O,.335,.459,.017,GOLD,.923,rise=.217)
                    if i%2==0:
                        # An incised cross flanked by two stone-coloured studs.
                        m.cut((0,.174,.01),[(-.038,-.136),(.038,-.136),(.021,.006),
                              (.098,.0),(.098,.056),(.022,.045),(.037,.135),
                              (-.037,.135),(-.022,.045),(-.098,.056),(-.098,.0),
                              (-.021,.006)],.042,GOLD,.94,.007,1)
                        rosette(m,(0,.206,.036),.044,GOLD,.958,6,False)
                    else:
                        # XI worked into the mould. No painted inscription.
                        for s in (-1,1):
                            with m.at((-.043,.178,.011),rz=s*.487):
                                m.box(O,(.031,.231,.031),GOLD,.948,.005)
                        m.box((.068,.178,.011),(.031,.222,.031),GOLD,.948,.005)
                        for y in (.073,.284):
                            m.box((.068,y,.011),(.077,.022,.032),GOLD,.954,.005)
                    for sign in (-1,1):
                        m.egg((sign*.145,.104,-.003),.02,GOLD,.921,8,5)
    # Clapper's iron eye is fixed through the crown. The free end projects
    # below the rim, making its direction visible as the yoke swings.
    m.turn(O,[(0,-1.998),(.051,-1.977),(.074,-1.921),(.119,-1.86),
           (.143,-1.779),(.138,-1.722),(.115,-1.681),(.067,-1.643),
           (.047,-1.567),(.047,-.635),(.073,-.61),(.072,-.448),(0,-.439)],
           IRON,.877,20)
    m.hoop((0,-.547,0),.13,.036,IRON,.831,20,7)
    # The canon loops seat each side of a strap-bound wooden headstock.
    m.box((0,-.051,0),(1.227,.208,.337),WOOD,.791,.023,2)
    for s in (-1,1):
        m.spindle((s*.562,0,0),(s*.773,0,0),.082,IRON,.922,12)
        for a in (.399,.509):
            m.box((s*a,-.055,0),(.067,.239,.365),IRON,.92,.012)
            if not m.far:
                for z in (-.185,.185):
                    m.egg((s*a,-.053,z),(.022,.022,.011),STEEL,.721,8,5)
        for f in (-1,1):
            m.sweep([(s*.274,-.406,f*.122),(s*.352,-.302,f*.108),
                     (s*.351,-.164,0),(s*.268,-.178,-.089*f),(s*.191,-.399,-.081*f)],
                    [.044,.048,.048,.047,.061],GOLD,BRONZE,9)
    m.turn(O,[(0,-.396),(.158,-.414),(.148,-.369),(.079,-.309),
           (.087,-.122),(.104,-.097),(0,-.083)],IRON,.966,16)


def spur(far):
    """24 involute teeth. The two axes are 1.84 m apart. Leave 4 mm
    backlash at pitch and space above the 851 mm root of the next wheel."""
    angle = pi/9
    pitch = .92
    base = pitch*cos(angle)
    half = pi/48-.002/pitch+tan(angle)-angle
    side = []
    count = 4 if far else 9
    for r in [.826, .851] + [base+(.975-base)*j/count for j in range(count+1)]:
        alpha = acos(min(1., base/r))
        theta = half - (tan(alpha)-alpha)
        side.append((r*sin(theta), r*cos(theta)))
    return [(-x,y) for x,y in side] + [(0,.975)] + list(reversed(side))


def gear(m):
    # The root chamfers continue behind the flanges, without flat caps
    # across the spoke voids.
    with m.at(rx=pi/2):
        m.turn(O,[(.688,-.067),(.718,-.08),(.837,-.08),(.851,-.066),
               (.851,.066),(.837,.08),(.718,.08),(.688,.067),(.688,-.067)],
               IRON,.919,48)
        m.turn(O,[(.093,-.122),(.138,-.13),(.159,-.119),(.159,-.106),
               (.193,-.096),(.224,-.072),(.222,.072),(.193,.096),(.159,.106),
               (.159,.119),(.138,.13),(.093,.122),(.087,.112),(.087,-.112),
               (.093,-.122)],IRON,.891,28)
        if not m.far:
            for s in (-1,1):
                with m.at(scale=(1,s,1)):
                    for r,y in ((.146,.124),(.724,.079),(.811,.08)):
                        m.turn((0,y,0),[(r-.018,-.008),(r+.009,-.005),
                               (r+.004,.008),(r-.012,.008),(r-.019,-.006)],
                               GOLD,.763,48 if r>.2 else 24)
    tooth = spur(m.far)
    for i in range(24):
        with m.at(rz=i*tau/24):
            m.cut(O,tooth,.122,IRON,.72+.112*sin(i*23),.0028,1)
            if not m.far:
                for s in (-1,1):
                    m.spindle((0,.765,.075*s),(0,.765,.094*s),.022,
                              GOLD if i%3==0 else STEEL,.612,6)
    for i in range(8):
        # S-shaped web and a raised rib on each face.
        with m.at(rz=i*pi/4):
            outline=[(-.082,.176),(-.031,.234),(.00,.346),(-.019,.473),
                     (-.059,.591),(-.099,.657),(-.154,.711),(.092,.711),
                     (.069,.653),(.081,.531),(.108,.422),(.129,.326),
                     (.129,.263),(.14,.191),(.106,.143)]
            m.cut(O,outline,.101,IRON,.891,.011,1)
            if not m.far:
                for s in (-1,1):
                    z=.051*s
                    m.sweep([(.042,.182,z),(.069,.341,z),(.039,.498,z),
                             (.009,.621,z),(.0,.706,z)],
                            [.026,.017,.013,.014,.032],IRON,.999,6,ref=X,flatten=.61)
                    m.egg((.0,.179,.094*s),.021,STEEL,.774,8,5)


def pulley(m):
    # Turned sheave with a .217m pitch groove. Free centre bore for a spindle.
    with m.at(rx=pi*.5):
        m.turn(O,[(.149,-.083),(.256,-.093),(.281,-.088),(.29,-.066),
               (.28,-.041),(.237,-.031),(.218,-.016),(.217,.012),
               (.238,.029),(.28,.037),(.29,.067),(.281,.088),(.256,.093),
               (.149,.083),(.135,.069),(.135,-.068),(.149,-.083)],IRON,.873,32)
        m.turn(O,[(.037,-.137),(.061,-.14),(.071,-.128),(.061,-.101),
               (.078,-.069),(.089,-.061),(.089,.061),(.071,.077),
               (.061,.104),(.068,.13),(.061,.14),(.037,.138),
               (.037,-.137)],GOLD,.836,18)
    for k in range(6):
        with m.at(rz=k*pi/3):
            m.cut(O,[(-.029,.065),(-.017,.099),(-.039,.151),(.039,.151),
                  (.017,.099),(.029,.065)],.103,IRON,.84,.005,1)
            if not m.far:
                for s in (-1,1):
                    m.egg((0,.199,s*.09),(.017,.017,.013),STEEL,.713,8,5)
    if not m.far:
        for s in (-1,1):
            m.hoop((0,0,s*.091),.247,.007,GOLD,.816,32,6)


def link(m):
    # .025m bar stock bent around two opposed dies. A .103m repeat leaves
    # clearance between links turned ninety degrees about the vertical.
    pts=[]
    n=m.steps(9,5)
    for s in (1,-1):
        for i in range(n+1):
            a=i*pi/n
            pts.append((s*.031*cos(a),s*(.0365+.031*sin(a)),0))
    m.sweep(pts,.0125,IRON,.924,8,True,ref=Z)
    if not m.far:
        m.turn((.031,0,.0),[(.012,-.013),(.014,-.009),(.014,.004),(.012,.009)],
               IRON,.72,8)


def key(m):
    m.turn(O,[(0,-.118),(.009,-.118),(.009,-.111),(.0075,-.107),
           (.0075,.015),(.011,.022),(.012,.029),(.009,.033),(.008,.046),
           (0,.046)],GOLD,.978,16)
    for y in (-.066,.017,.03):
        m.turn((0,y,0),[(.007,-.004),(.013,-.002),(.013,.002),(.007,.004)],
               GOLD,.753,12)
    m.cut((0,-.095,0),[(.005,-.016),(.021,-.016),(.021,-.011),
          (.033,-.011),(.033,-.018),(.043,-.018),(.043,-.004),(.036,-.004),
          (.036,.002),(.043,.002),(.043,.017),(.027,.017),(.027,.008),
          (.019,.008),(.019,.017),(.005,.017)],.012,GOLD,.947,.001,1)
    m.hoop((0,.076,0),.037,.006,GOLD,1.,28,7)
    foil(m,(0,.076,0),.031,.0038,GOLD,.966,4,24)
    if not m.far:
        for k in range(4):
            with m.at((0,.076,0),rz=k*pi/2):
                m.egg((0,.027,.0),(.006,.006,.007),GOLD,.754,8,5)
        m.hoop((0,.076,0),.015,.0045,GOLD,.862,14,6)


def lever(m):
    m.spindle((-.054,0,0),(.054,0,0),.042,IRON,.849,14)
    m.turn(O,[(0,0),(.039,0),(.034,.046),(.025,.071),(.019,.403),(.031,.432),
           (.031,.457),(.02,.471),(0,.47)],IRON,.899,14)
    m.turn(O,[(0,.438),(.028,.438),(.034,.46),(.026,.543),(.027,.62),
           (.034,.647),(0,.657)],WOOD,.918,14,7,.062)
    m.egg((0,.648,0),(.054,.052,.054),GOLD,.966,18,12)
    for y in (.056,.447,.608):
        m.turn((0,y,0),[(.019,-.014),(.036,-.006),(.032,.008),(.024,.014)],GOLD,.883,12)
    if not m.far:
        for s in (-1,1):
            with m.at(ry=(1-s)*pi*.5):
                rosette(m,(0,.651,.052),.019,GOLD,.817,6,False)


def leverbase(m):
    outline=[(-.204,-.179),(-.147,-.233),(-.072,-.238),(0,-.27),
             (.072,-.238),(.147,-.233),(.204,-.179),(.204,.179),
             (.147,.233),(.072,.238),(0,.27),(-.072,.238),(-.147,.233),(-.204,.179)]
    m.cut((0,0,.023),outline,.046,IRON,.733,.009)
    if not m.far:
        m.sweep([(.927*x,.938*y,.047) for x,y in outline],.008,GOLD,.771,6,True)
    m.box((0,.0,.046),(.142,.368,.035),WOOD,.293,.013)
    for side in (-1,1):
        with m.at((side*.083,.0,.078),ry=side*pi/2,scale=(side,1,1)):
            # Side bearing projects to local +Z, rotated into the YZ plane.
            shape=[(.05,-.148),(-.003,-.141),(-.15,-.051),(-.172,-.019),
                   (-.172,.019),(-.15,.051),(-.003,.149),(.05,.153)]
            m.cut(O,shape,.048,IRON,.867,.006)
            with m.at((-.117,0,.029),rx=pi/2):
                m.turn(O,[(0,-.018),(.043,-.018),(.047,.002),(.029,.015),
                       (.028,.025),(0,.025)],GOLD,.843,13)
        for y in (-.173,.173):
            m.spindle((.136*side,y,.041),(.136*side,y,.064),.022,STEEL,.714,6)
    m.spindle((-.117,0,.195),(.117,0,.195),.026,IRON,.84,11)


def pieces(_):
    return [(f.__name__,f,True) for f in (bell,gear,pulley,link,key,lever,leverbase)]
