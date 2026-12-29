"""Abbey furniture, folded blankets and table service."""
from math import cos, exp, pi, sin, tau
from atelier import O, smooth
from ornament import almond, arch, band, finial, foil, panel, rosette, scroll
from scriptorium import pull

WOOD, OAK, GOLD, IRON = 'wood','oak','brass','iron'


def table(m):
    # Cross-grain end caps prevent the long planks from cupping.
    m.box((0,.721,0),(3.578,.05,1.12),WOOD,.454,.014)
    for i in range(-3,4):
        m.box((0,.755,.171*i),(3.536,.09,.17),OAK,.783+.07*cos(i*5.524),.007)
    for s in (-1,1):
        m.box((s*1.833,.751,0),(.134,.098,1.2),OAK,.812,.009,2)
        if not m.far:
            for z in (-.42,0,.42):
                m.turn((s*1.846,.796,z),[(.012,0),(.012,.004),(0,.004)],WOOD,.673,9)
    m.box((0,.278,0),(3.131,.123,.107),WOOD,.817,.013,2)
    for side in (-1,1):
        m.box((0,.674,.478*side),(3.63,.109,.063),WOOD,.819,.012)
        if not m.far:
            m.box((0,.631,.505*side),(3.641,.032,.025),OAK,.941,.004)
            with m.at((0,.68,.514*side),ry=(1-side)*pi*.5):
                for i in range(-9,10):
                    m.egg((i*.146,0,0),(.012,.012,.007),IRON,.864,6,4)
        with m.at((side*1.293,0,0),ry=side*pi/2):
            # Broad foot, waisted trestle and wedged through tenon.
            outline=[(-.526,.0),(-.526,.068),(-.442,.116),(-.315,.137),
                     (-.198,.17),(-.126,.237),(-.119,.348),(-.209,.478),
                     (-.377,.593),(-.506,.622),(-.506,.694),(.506,.694),
                     (.506,.622),(.377,.593),(.209,.478),(.119,.348),
                     (.126,.237),(.198,.17),(.315,.137),(.442,.116),
                     (.526,.068),(.526,0),(.387,0),(.361,.042),
                     (.202,.061),(-.202,.061),(-.361,.042),(-.387,0)]
            m.cut(O,outline,.179,OAK,.752,.015,2)
            m.box((0,.66,0),(1.167,.093,.243),WOOD,.865,.011)
            m.box((0,.282,.161),(.061,.109,.084),IRON,.601,.01)
            if not m.far:
                with m.at((0,.299,.175),rx=-.147):
                    m.box(O,(.088,.224,.054),OAK,.81,.007)
                for z in (-.093,.093):
                    rosette(m,(0,.511,z),.087,WOOD,.854,8)
                for s in (-1,1):
                    scroll(m,(.223*s,.562,.096),.072,1.03,.012,WOOD,.824,0,s,.887)
                    m.egg((.471*s,.048,.088),.022,IRON,.784,8,5)
            with m.at(ry=pi*.5):
                m.sweep([(.0,.239,0),(.026,.461,0),(.137,.571,0),
                         (.295,.647,0),(.517,.708,0)],
                        [.021,.046,.053,.045,.061],WOOD,.773,8)


def wardrobe(m):
    # Dark panel carcase. A pair of working-width door leaves carries
    # carved hood mouldings and long wrought iron straps.
    m.box((0,1.114,-.027),(1.336,1.936,.478),WOOD,.666,.019,2)
    m.box((0,.133,-.01),(1.409,.141,.567),OAK,.911,.014,2)
    for x in (-.568,.568):
        for z in (-.203,.18):
            m.turn((x,0,z),[(0,0),(.062,0),(.069,.014),(.055,.027),(.076,.046),
                   (.082,.061),(.066,.094),(0,.094)],WOOD,.721,12)
    m.box((0,2.118,-.018),(1.425,.129,.543),OAK,.821,.012,2)
    m.box((0,2.198,0),(1.48,.064,.60),WOOD,.911,.009)
    band(m,(0,2.022,-.018),1.371,.498,
         [(.0,0),(.029,.028),(.029,.073),(.042,.092),(.042,.11),(.022,.129)],OAK,.868)
    for side in (-1,1):
        with m.at((.335*side,0,.21),scale=(side,1,.74)):
            m.box((0,1.121,.0),(.652,1.823,.051),WOOD,.822,.011)
            panel(m,(0,.514,.029),.519,.483,.031,OAK,.916,.631)
            panel(m,(0,1.39,.029),.519,1.146,.031,OAK,.91,.615)
            arch(m,(0,.883,.042),.393,1.003,.018,OAK,.986,back=.454)
            if not m.far:
                for s in (-1,1):
                    arch(m,(s*.091,.914,.048),.153,.637,.012,OAK,.949)
                    almond(m,(s*.091,.964,.044),.074,.341,OAK,.874)
                foil(m,(0,1.649,.047),.12,.013,OAK,.981)
                rosette(m,(0,1.649,.052),.074,GOLD,.842,6,False)
                foil(m,(0,.516,.041),.176,.016,WOOD,.858,5,25)
                rosette(m,(0,.516,.047),.105,OAK,.974,7)
            pull(m,(-.24,1.041,.048),.071)
            m.turn((.295,.211,.03),[(.031,.0),(.041,.047),(.025,.138),(.024,1.571),
                   (.041,1.643),(.033,1.824)],OAK,.957,12,6,.175)
            for y in (.243,.789,2.002):
                if not m.far:
                    with m.at((.324,y,.036),scale=(.924,.673,1)):
                        m.cut(O,[(-.292,0),(-.216,-.039),(-.155,-.019),(-.076,-.023),
                             (-.033,-.043),(.014,-.043),(.014,.043),(-.033,.043),
                             (-.076,.023),(-.155,.019),(-.216,.039)],.017,IRON,.722,.004,1)
                        for x in (-.216,-.058):
                            m.egg((x,0,.012),(.008,.008,.005),GOLD,.796,7,4)
                m.turn((.315,y,.043),[(0,-.091),(.019,-.09),(.014,-.065),
                       (.014,.06),(.019,.073),(0,.092)],IRON,.775,9)
        if not m.far:
            with m.at((.669*side,1.135,-.013),ry=side*pi*.5):
                panel(m,O,.434,1.721,.032,OAK,.894,.625)
                arch(m,(0,-.748,.021),.281,1.525,.014,OAK,.928)
                for y in (-.368,.379):
                    foil(m,(0,y,.018),.098,.009,OAK,.961)
    if not m.far:
        for i in range(-12,13):
            m.box((i*.054,2.114,.263),(.029,.061,.031),WOOD,.843,.003)


def duvet(m):
    # The curved selvedges descend past both rails, with longer folds near
    # the centre and a ridge where the blanket has been turned back.
    def cloth(u,v):
        t=2*u-1
        edge=smooth(.719,1.,abs(t))
        fold=exp(-((v-.048)/.046)**2)
        arm=sin(5.6*t+v*3.07)
        scallop=sin(41*v+3*t)+.6*cos(31*v+arm)
        x=.468*sin(.5*pi*t)+.029*t+.013*edge*sin(v*37+1.06*t)
        x*=1.-.133*smooth(.912,1.,v)
        z=-.537+1.499*v+.018*sin(t*5.323+v*2.314)+.043*t
        y=.551+.024*fold-.156*edge*(.88+.126*arm)+.008*scallop
        y+=.011*sin(7.53*v+11*t)+.004*cos(26.1*t-8.71*v)
        return x,y,z
    n,d=m.steps(32),m.steps(38)
    tint=lambda u,v,i,j:(.712+.087*cos(12*u+21*v),.645,.608)
    m.grid(n,d,lambda u,v,i,j:cloth(u,v),'velvet',wrap=False,flip=True,tint=tint)
    for v in (0,1):
        def rolled(u,t,i,j):
            x,y,z=cloth(u,v)
            return x*(1.-.063*t),y-.046*t,z+.028*(1.-2*v)*t
        m.grid(n,1,rolled,'velvet',.659,wrap=False,flip=v==1)
    for u in (0,1):
        def drop(t,v,i,j):
            x,y,z=cloth(u,v)
            return x*(1.-.066*t),y-.004*t,z
        m.grid(1,d,drop,'velvet',.593,wrap=False,flip=u==1)
    if not m.far:
        for v in (.046,.093,.964):
            m.sweep([cloth(i/n,v) for i in range(n+1)],
                    .004 if v!=.046 else .006,'paper',(.471,.367,.24),6)
        for u in (.0,1.):
            m.sweep([cloth(u,j/d) for j in range(d+1)],.004,'velvet',.9,5)


def pillow(m):
    # A stitched, softly compressed linen pillow. The seam rolls all the
    # way around its curved perimeter, with an indentation at the centre.
    def form(u,v):
        x,z=u-.5,v-.5
        w=sin(pi*u)*sin(pi*v)
        fold=.006*cos(z*39+x*6)*cos(x*9)
        return (.71*x*(1.-.24*z*z),.059*w**.54+fold,
                .429*z*(1.-.222*x*x))
    with m.at((-.036,.533,-.777),ry=-.053,rx=.093):
        n=m.steps(19)
        for s in (-1,1):
            def cushion(u,v,i,j):
                x,y,z=form(u,v)
                return x,y*s,z
            m.grid(n,n,cushion,'paper',(.756,.733,.705),wrap=False,flip=s>0)
        if not m.far:
            seam=[]
            for side in range(4):
                for i in range(n):
                    t=i/n
                    seam.append(form(*[(t,0),(1,t),(1.-t,1),(0,1.-t)][side]))
            m.sweep(seam,.006,'paper',.591,6,True)


def bed(m):
    m.box((0,.257,0),(.943,.104,1.972),WOOD,.637,.013)
    m.box((0,.411,0),(.931,.218,1.967),'paper',(.501,.471,.421),.072,3)
    for side in (-1,1):
        m.box((.463*side,.302,0),(.052,.156,1.992),OAK,.922,.012)
        m.box((.468*side,.372,0),(.063,.026,1.968),WOOD,.944,.008)
        for end in (-1,1):
            h=1.067 if end<0 else .672
            with m.at((side*.45,0,end*1.017)):
                m.box((0,(h-.106)*.5,0),(.094,h-.106,.097),OAK,.86,.013)
                for y in (.061,.327,h-.161):
                    m.box((0,y,0),(.125,.042,.123),WOOD,.843,.009)
                finial(m,(0,h-.126,0),.056,.126,OAK,.932)
    m.box((0,.364,1.008),(.883,.403,.074),WOOD,.844,.013)
    m.box((0,.581,1.008),(.931,.048,.091),OAK,.927,.012)
    m.cut((0,0,-1.005),[(-.457,.191),(-.457,.874),(-.316,.876),(-.161,.938),
           (0,1.012),(.161,.938),(.316,.876),(.457,.874),(.457,.191)],
           .076,WOOD,.799,.016,2)
    if not m.far:
        panel(m,(0,.363,1.051),.676,.269,.023,OAK,.926,.633)
        for k in range(-2,3):
            rosette(m,(k*.119,.363,1.06),.046,OAK,.874,6,False)
        for k in range(-1,2):
            arch(m,(k*.235,.408,-.957),.208,.482-.071*abs(k),.016,OAK,.848,back=.45)
            foil(m,(k*.235,.762-.063*abs(k),-.94),.066,.008,OAK,.954)
    duvet(m)
    pillow(m)


def plate(m):
    m.turn(O,[(0,.002),(.061,.002),(.065,0),(.073,0),(.076,.004),
           (.089,.012),(.103,.021),(.117,.023),(.12,.027),(.117,.03),
           (.098,.03),(.093,.027),(.081,.015),(.071,.009),(0,.009)],
           'ceramic',.86,28)
    for r in (.102,.115):
        m.turn(O,[(r-.002,.029),(r,.031),(r-.003,.031),(r-.004,.029)],
               'ceramic',(.249,.36,.371),28)
    if not m.far:
        with m.at((0,.009,0),rx=-pi*.5):
            foil(m,O,.026,.001,'ceramic',(.249,.36,.371),5,25)


def goblet(m):
    m.turn(O,[(0,0),(.041,0),(.042,.005),(.019,.012),(.008,.017),
           (.007,.054),(.014,.058),(.014,.066),(.011,.069),(.017,.077),
           (.036,.085),(.044,.108),(.045,.139),(.047,.16),
           (.044,.16),(.042,.107),(.034,.091),(.013,.082),(0,.082)],
           GOLD,.836,18)
    if not m.far:
        m.turn(O,[(.039,.001),(.043,.002),(.043,.005),(.032,.007),(.027,.008)],
               'steel',.924,18)
        for r,y in ((.047,.148),(.045,.112)):
            m.turn((0,y,0),[(r-.003,-.005),(r,.0),(r,.003),(r-.004,.006)],
                   'steel',.924,18)


def cauldron(m):
    m.turn(O,[(0,.048),(.149,.048),(.209,.067),(.272,.113),(.298,.176),
           (.308,.248),(.307,.322),(.289,.379),(.27,.409),(.269,.423),
           (.304,.431),(.306,.451),(.294,.457),(.253,.447),(.248,.414),
           (.28,.343),(.284,.218),(.264,.183),(.221,.138),(.138,.106),(0,.106)],
           IRON,.639,32)
    for i in range(3):
        with m.at(ry=i*tau/3):
            m.turn((0,0,.218),[(0,0),(.024,0),(.026,.013),(.019,.024)],
                   IRON,.698,10)
            m.sweep([(0,.014,.218),(0,.029,.223),(0,.091,.198)],
                    [.024,.028,.041],IRON,.717,9)
    for s in (-1,1):
        m.hoop((s*.333,.357,0),.046,.014,IRON,.824,16,7)
        m.box((s*.282,.351,.0),(.062,.096,.114),IRON,.679,.013)
        if not m.far:
            for z in (-.037,.037):
                m.egg((s*.315,.351,z),.016,GOLD,.661,8,6)
    count=m.steps(17)
    m.sweep([(.349*cos(i*pi/count),.356+.279*sin(i*pi/count),
              -.138*sin(i*pi/count)) for i in range(count+1)],.014,IRON,.844,8)
    for x in (-.348,.348):
        m.spindle((x,.358,-.041),(x,.358,.041),.019,IRON,.84)
    if not m.far:
        for y,r in ((.134,.287),(.293,.309)):
            m.turn((0,y,0),[(r-.022,-.009),(r+.004,-.004),(r+.004,.004),(r-.009,.011)],
                   IRON,.724,32)


def pieces(_):
    import pantry
    return [(f.__name__,f,True) for f in (table,bed,wardrobe,plate,goblet,cauldron,*pantry.pieces)]
