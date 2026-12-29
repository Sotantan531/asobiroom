"""Gothic fireplace with a broad shouldered arch, hood and flue.

The soot-blackened firebox is open. Only stationary logs, firedogs and ashes
are built here. The game supplies its moving flames and environmental light.
"""
from math import cos, pi, sin, tau
from random import Random
from atelier import O
from ornament import almond, arch, finial, foil, panel, rosette, scroll

ROCK, IRON, GOLD, WOOD = 'stone','iron','brass','wood'


def ashlar(m):
    # Earthen backing, thin overlapping brick courses and an ash-stained
    # stone hearth carried all the way to the back of the chimney.
    m.box((0,.057,.946),(3.29,.114,1.892),ROCK,.521,.017)
    m.box((0,1.024,.119),(2.417,1.971,.238),ROCK,.098,.009)
    if not m.far:
        for i in range(11):
            for j in range(5):
                f=sin(3.5*i+1.369*j)
                grid=abs(j-2)
                x=(j-2)*.472+.142*(1 if i%2 else -1)
                m.box((x,.188+i*.177,.24),(.468,.173,.072),
                      ROCK,.137+.024*grid+.049*f,.009)
        for i in range(-3,4):
            x=.414*i
            m.box((x,.126,1.056),(.407,.041,1.638),ROCK,.276+.044*i*i,.011)
    for s in (-1,1):
        m.box((s*1.334,.917,.761),(.439,1.704,1.514),ROCK,.441,.016)
        m.box((s*1.334,.214,.849),(.592,.241,1.676),ROCK,.746,.023,2)
        with m.at((s*1.349,.316,1.516)):
            m.turn(O,[(.192,0),(.193,.08),(.161,.109),(.133,.162),(.138,.221),
                   (.111,.251),(.123,.887),(.154,.937),(.152,.997),
                   (.206,1.066),(.214,1.14),(.192,1.158)],ROCK,.723,20,10,.133)
            m.box((0,1.17,-.146),(.472,.116,.762),ROCK,.801,.011)
            if not m.far:
                for i in (-1,0,1):
                    with m.at(ry=i*.622):
                        with m.at((0,.946,.15),rx=.218):
                            almond(m,O,.079,.168,'marble',.674)
                m.turn((0,.207,0),[(.109,0),(.151,.011),(.149,.037),(.11,.051)],
                       ROCK,.839,20)
        # The internal cheeks remain visible from beside the mantel.
        with m.at((s*1.116,0,.831),ry=-s*pi/2):
            m.box((0,.836,.011),(1.136,1.37,.055),ROCK,.153,.004)
            if not m.far:
                for row in range(7):
                    for k in (-1,0,1):
                        m.box((k*.369,.266+.176*row,.047),
                              (.366,.174,.039),ROCK,.154+.052*cos(7*row+k),.007)
        if not m.far:
            with m.at((s*1.553,0,.748),ry=s*pi/2,scale=(1,1,.85)):
                panel(m,(0,.883,.007),1.051,1.032,.041,ROCK,.72,.541)
                foil(m,(0,.884,.022),.308,.026,ROCK,.862,4,24)
                rosette(m,(0,.884,.021),.151,ROCK,.721,7)


def mantel(m):
    # A shallow two-centred mantel follows a Tudor curve. The voussoirs are
    # cut individually, leaving the central keystone deeper than the others.
    def arc(t,outer):
        width,bottom,rise=(1.333,1.504,.584) if outer else (1.113,1.498,.356)
        return width*sin(t),bottom+rise*cos(t)
    n=11
    for i in range(n):
        a=pi*(i/n-.5)
        b=pi*((i+1)/n-.5)
        mid=(a+b)*.5
        outline=[arc(t,0) for t in (a,mid,b)]+[arc(t,1) for t in (b,mid,a)]
        m.cut((0,0,.911),outline,1.481 if i==5 else 1.356,
              ROCK,.621+.112*cos(2.962*i),.01,1)
    for s in (-1,1):
        m.cut((0,0,.858),[(s*1.241,1.581),(s*1.597,1.581),(s*1.597,2.077),
              (s*.044,2.077),(s*.398,2.003),(s*.864,1.871),(s*1.132,1.712)],
              1.318,ROCK,.61,.009,1)
    m.box((0,2.124,.839),(3.207,.164,1.677),ROCK,.686,.011)
    m.box((0,2.243,.873),(3.289,.123,1.746),ROCK,.828,.019,2)
    if not m.far:
        for i in (-2,-1,0,1,2):
            t=pi*i/11
            x,y=arc(t,.0)
            with m.at((x,y+.112,1.584 if i else 1.645),rz=-t*.573):
                rosette(m,O,.063 if i else .094,'marble',.784,6,False)
        for i in range(-9,10):
            with m.at((i*.159,2.149,1.682),rz=pi*.25):
                m.box(O,(.059,.059,.019),ROCK,.452,.004)
                m.box((0,0,.009),(.034,.034,.021),GOLD,.723,.004)


def flue(m):
    # Cross-sections taper in both dimensions against the existing rear wall.
    rows=[(1.559,2.244,1.59),(1.573,2.326,1.601),(1.421,2.441,1.49),
          (.939,3.439,.949),(.895,3.514,.909),(.824,3.66,.854),
          (.781,3.812,.764),(.767,4.74,.74)]
    def roof(u,v,i,j):
        w,h,d=rows[j]
        return [(-w+.081,h,d),(w-.081,h,d),(w,h,d-.079),
                (w,h,.0),(-w,h,.0),(-w,h,d-.079)][i]
    m.grid(6,len(rows)-1,roof,ROCK,.583)
    m.box((0,4.698,.381),(1.583,.084,.762),ROCK,.705,.013)
    for y,w,d in ((3.562,1.877,.978),(3.653,1.799,.937)):
        m.box((0,y,.5*d),(w,.083,d),ROCK,.798,.014)
    if not m.far:
        for s in (-1,1):
            m.sweep([(s*(w-.078),h,d-.016) for w,h,d in rows[1:-1]],
                    .048,ROCK,.722,8)
        # Match the slight rake of the upper flue to keep the relief clear.
        with m.at((0,3.83,.771),rx=-.02586):
            for x in (-.564,-.283,.0,.283,.564):
                arch(m,(x,0,0),.198,.639,.017,ROCK,.668,back=.291)
        with m.at((0,2.969,1.205),rx=-.497):
            # A small heraldic escutcheon, with the rose repeated below.
            outline=[(-.36,.387),(-.119,.382),(0,.441),(.119,.382),(.36,.387),
                     (.338,-.071),(.256,-.24),(0,-.45),(-.256,-.24),(-.338,-.071)]
            m.cut(O,outline,.147,ROCK,.416,.019,1)
            m.sweep([(x,y,.061) for x,y in outline],.028,ROCK,.898,6,True)
            foil(m,(0,.011,.085),.229,.016,'marble',.777,5,25)
            rosette(m,(0,.019,.064),.129,GOLD,.527,7)
            for s in (-1,1):
                scroll(m,(s*.626,-.043,-.002),.197,1.12,.024,ROCK,.742,
                       pi if s>0 else 0,s,1.037)


def woodpile(m):
    rng=Random(917)
    m.turn((0,.145,1.186),[(.493,0),(.48,.036),(.337,.089),(0,.078)],
           ROCK,.097,15,7,.127)
    for s in (-1,1):
        # Paired wrought-iron andirons support the blackened logs.
        with m.at((s*.511,.119,1.114)):
            m.box((0,.111,0),(.054,.056,.813),IRON,.654,.007)
            for z in (-.374,.37):
                m.turn((0,0,z),[(.051,0),(.041,.059),(.031,.128),(.039,.191),
                       (.016,.227),(0,.23)],IRON,.77,11)
            finial(m,(0,.197,.369),.031,.112,IRON,.748,9)
    for i in range(4):
        y=.311 if i<3 else .412
        with m.at((0,y,.918+.173*i if i<3 else 1.099),
                  ry=.173*(i-1),rz=pi/2+.057*sin(i)):
            r=.066+.016*cos(i)
            m.turn(O,[(0,-.684),(r,-.683),(r+.006,-.495),(r-.019,.098),
                   (r+.003,.638),(0,.646)],WOOD,.196+.057*cos(i),10,5,.069)
            if not m.far:
                for k in range(8):
                    with m.at(ry=tau*k/8):
                        m.sweep([(.002,-.592,r*.914),(-.007,-.324,r*.91),
                                 (.009,.297,r*.882),(.001,.607,r*.886)],
                                [.004,.011,.008,.003],WOOD,.081+rng.random()*.07,5)
    for _ in range(m.steps(61,8)):
        x,z=rng.uniform(-.806,.816),rng.uniform(.56,1.647)
        r=rng.uniform(.014,.07)
        m.egg((x,.147,z),(r,.531*r,.824*r),ROCK,rng.uniform(.083,.27),6,4)


def hearth(m):
    ashlar(m)
    mantel(m)
    flue(m)
    woodpile(m)
