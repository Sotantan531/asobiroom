"""Special furniture in the cloister, library, refectory and service wing."""
from math import atan2, cos, hypot, pi, sin, tau
from atelier import O, spline
from fireplace import hearth
from manuscripts import binding
from ornament import almond, arch, band, foil, panel, rosette, scroll
from vestry import saucer, taper

ROCK, IVORY, GOLD, IRON, WOOD, OAK='stone','marble','brass','iron','wood','oak'


def pierced(m):
    """The divider is open from 1.16m to the top rail. The two diagonals
    are cut to length against the frame, one course behind the other."""
    width,height=2.114,1.54
    with m.at((0,1.959,.059),ry=pi/2):
        for s in (-1,1):
            m.box((s*1.083,0,0),(.077,1.628,.118),OAK,.899,.007)
            m.box((0,s*.789,0),(2.181,.064,.119),OAK,.954,.008)
            for i in range(-10,11):
                intercept=i*.172
                x0=max(-.5*width,-height*.5-intercept)
                x1=min(.5*width,.5*height-intercept)
                if x1<=x0:
                    continue
                a=(x0,s*(x0+intercept),s*.011)
                b=(x1,s*(x1+intercept),s*.011)
                m.spindle(a,b,.012,WOOD,.893,5)
        m.box((0,0,.0),(.049,1.529,.068),WOOD,.718,.005)


def booth(m):
    # Matches the panel footprints and centre screen in world/cloister.js.
    # The two openings beneath the cornice stay accessible from the aisle.
    m.box((0,1.394,-1.12),(2.919,2.786,.107),WOOD,.528,.009)
    # Rear centre stile projects to meet the bracket of the wall lantern.
    m.box((0,2.077,-1.206),(.164,.728,.088),OAK,.741,.009)
    for y in (1.77,2.399):
        m.box((0,y,-1.211),(.184,.039,.094),WOOD,.853,.008)
    m.box((0,.577,.06),(.141,1.154,2.238),WOOD,.691,.008)
    m.box((0,1.139,.06),(.15,.054,2.24),OAK,.873,.007)
    pierced(m)
    for s in (-1,1):
        with m.at((s*1.39,0,.05),ry=pi/2*s):
            m.box((0,1.375,0),(2.346,2.751,.108),WOOD,.658,.007)
            for face in (-1,1):
                with m.at((0,0,.053*face),ry=pi*(1-face)/2,scale=(1,1,.45)):
                    if not m.far:
                        panel(m,(0,.572,.003),2.123,.92,.029,OAK,.821,.641)
                        m.box((0,1.117,.009),(2.308,.058,.042),OAK,.895,.008)
                        for k in range(3):
                            x=.713*(k-1)
                            arch(m,(x,1.246,.008),.577,1.221,.023,OAK,.936,back=.315)
                            foil(m,(x,1.896,.014),.183,.016,OAK,.85,4,20)
                            rosette(m,(x,1.896,.019),.077,WOOD,.961,7,False)
        # Deeply panelled backs on both sides of the booth.
        if not m.far:
            for rear in (False,True):
                with m.at((s*.677,.0,-1.177 if rear else -1.063),
                          ry=pi if rear else 0,scale=(1,1,.298 if rear else .64)):
                    panel(m,(0,.598,.0),1.147,.903,.044,OAK,.896,.637)
                    panel(m,(0,1.829,.0),1.147,1.393,.044,OAK,.91,.748)
                    arch(m,(0,1.216,.014),.801,1.184,.026,OAK,.977,back=.404)
                    foil(m,(0,1.897,.027),.261,.021,OAK,.844,5,28)
                    rosette(m,(0,1.901,.027),.128,OAK,.978,6,True)
    for x in (-1.389,.0,1.389):
        m.box((x,1.311,1.104),(.139,2.622,.117),WOOD,.778,.01)
        m.turn((x,0,1.156),[(.077,0),(.081,.145),(.067,.208),(.049,.316),
               (.046,2.129),(.067,2.211),(.079,2.259),(.08,2.372),
               (.068,2.427),(.072,2.469),(.073,2.58)],OAK,.849,13,6,.093)
        if not m.far:
            for y in (.191,2.231,2.406):
                m.turn((x,y,1.156),[(.04,-.019),(.083,-.016),(.083,.016),
                       (.04,.023)],GOLD,.679,12)
    m.box((0,2.803,.038),(2.929,.113,2.432),WOOD,.67,.014)
    m.box((0,2.607,1.134),(2.887,.216,.154),WOOD,.863,.008)
    m.box((0,2.86,.034),(2.94,.08,2.454),OAK,.876,.014)
    band(m,(0,2.725,.046),2.862,2.364,
         [(.014,-.029),(.025,0),(.018,.028),(.039,.059),(.039,.085),(.0,.096)],
         OAK,.828,.014)
    if not m.far:
        for i in (-1,1):
            for j in range(4):
                x=(.223+j*.3)*i
                with m.at((x,2.607,1.213)):
                    foil(m,O,.089,.012,OAK,.987,4,18)
                    rosette(m,(0,.0,.008),.049,GOLD,.731,6,False)
        # Coffered soffit, visible from the seats while looking up.
        for s in (-1,1):
            with m.at((s*.691,2.753,.056),rx=pi*.5):
                panel(m,O,1.104,1.961,.047,OAK,.861,.472)
                foil(m,(0,.012,.03),.29,.019,OAK,.947,4,24)


def benchGarden(m):
    # Slightly crowned coping and ogee supports around a stone garden seat.
    with m.at(ry=pi/2):
        m.cut(O,[(-.303,.389),(-.303,.428),(-.282,.449),(-.228,.458),
                 (-.081,.447),(.116,.449),(.247,.461),(.269,.434),(.273,.373),
                 (.201,.362),(-.219,.365),(-.273,.371)],2.414,ROCK,.806,.008)
        m.cut(O,[(.164,.442),(.209,.781),(.188,.816),(.185,.846),
                 (.232,.864),(.292,.859),(.303,.819),(.279,.779),(.254,.451)],
              2.271,ROCK,.744,.008)
    m.box((0,.347,.179),(2.249,.114,.092),ROCK,.595,.008)
    form=[(-.267,.0),(-.267,.069),(-.191,.103),(-.121,.128),(-.096,.179),
          (-.133,.249),(-.228,.321),(-.243,.398),(.217,.398),(.244,.331),
          (.147,.247),(.129,.202),(.162,.117),(.241,.068),(.254,.0)]
    for s in (-1,1):
        with m.at((.901*s,0,0),ry=pi/2*s,scale=(s,1,1)):
            m.cut(O,form,.191,ROCK,.743,.023,2)
            m.box((0,.041,0),(.559,.082,.241),ROCK,.629,.014)
            if not m.far:
                rosette(m,(0,.235,.1),.077,IVORY,.657,7)
            with m.at((.213,.513,.168),rz=.141):
                m.sweep([(-.341,0,0),(-.383,.052,0),(-.315,.096,0),(-.154,.084,0),
                         (-.061,.127,0),(.016,.22,0)],.043,ROCK,.891,11)
                m.spindle((-.317,-.024,0),(-.314,.103,0),.036,ROCK,.751,11)
    if not m.far:
        for k in range(11):
            x=(k-5)*.19
            with m.at((x,.621,-.187),rx=-.117,rz=pi/4):
                panel(m,O,.121,.121,.017,IVORY,.636,.646)
                rosette(m,(0,0,.013),.039,GOLD,(.472,.614,.525),5,False)


def tablelight(m):
    # Three cast branches converge above a weighted base. The actual flame
    # centres are exported as node extras, including a .672m central wick.
    m.turn(O,[(0,0),(.102,0),(.108,.009),(.102,.016),(.078,.021),(.073,.033),
           (.031,.057),(.021,.084),(.036,.114),(.026,.143),(.013,.188),
           (.016,.239),(.034,.254),(.042,.278),(.035,.298),(.019,.318),
           (.015,.412),(0,.418)],GOLD,.846,16,7,.09)
    saucer(m,(0,.431,0),.055)
    taper(m,(0,.432,0),.027,.209,.381)
    for s in (-1,1):
        with m.at(scale=(s,1,1)):
            arc=spline([(0,.227,.0),(.056,.241,.0),(.117,.217,.0),
                        (.161,.244,.0),(.158,.299,.0)],m.steps(4,1))
            m.sweep(arc,.009,GOLD,.89,7)
            if not m.far:
                scroll(m,(.106,.253,.0),.036,1.167,.005,GOLD,.891,-1.56)
                almond(m,(.026,.234,.0),.027,.088,GOLD,.943,-.409)
            saucer(m,(.158,.34,.0),.05)
            taper(m,(.158,.341,0),.024,.166+.014*s,.567+s*.91)


def cart(m):
    # Hand cart viewed broadside. X is the long axis and +X the draw handles.
    axle=-.36
    m.spindle((axle,.385,-.54),(axle,.385,.54),.034,IRON,.771,10)
    for s in (-1,1):
        with m.at((axle,.385,s*.467),ry=pi*(1-s)/2):
            with m.at(rx=pi*.5):
                m.turn(O,[(.326,-.031),(.37,-.035),(.375,.035),(.326,.035),
                       (.326,-.031)],OAK,.788,26)
                m.turn(O,[(.366,-.039),(.381,-.039),(.385,.031),(.369,.038)],
                       IRON,.612,26)
                m.turn(O,[(.021,-.079),(.067,-.073),(.054,.037),(.048,.06),
                       (.02,.071),(0,.071)],OAK,.811,14)
                m.turn(O,[(.052,.034),(.058,.037),(.056,.058),(.033,.063)],
                       IRON,.776,14)
            for i in range(12):
                with m.at(rz=tau*i/12):
                    m.turn(O,[(.022,.037),(.019,.075),(.011,.129),(.015,.293),
                           (.022,.327),(.021,.349)],OAK,.868,8)
                    if not m.far:
                        m.egg((0,.35,.036),.008,IRON,.746,6,4)
        # Pegs run up through the overlapping side boards and floor.
        for x in (-.885,.202):
            m.box((x,.72,s*.346),(.087,.641,.061),WOOD,.904,.008)
        for k in range(4):
            m.box((-.34,.579+k*.12,s*.378),(1.34,.114,.047),OAK,.639+.089*cos(k),.007)
        m.box((-.327,.449,s*.248),(1.307,.091,.1),WOOD,.839,.007)
        m.sweep([(.115,.443,s*.244),(.229,.45,s*.248),(.451,.543,s*.286),
                 (.773,.641,s*.326),(.992,.66,s*.336)],
                [.053,.049,.042,.032,.028],OAK,.861,9)
        m.spindle((.847,.648,s*.328),(1.016,.665,s*.337),.034,WOOD,.914,10)
        if not m.far:
            for x in (.843,.876):
                m.spindle((x,.647,s*.328),(x+.012,.648,s*.329),.036,IRON,.63,9)
        with m.at((.268,.224,s*.246),rz=.13):
            m.box(O,(.08,.45,.073),OAK,.763,.006)
        if not m.far:
            for x in (-.99,.287):
                m.box((x,.739,s*.391),(.039,.487,.025),IRON,.696,.004)
            for x in (-.886,.202):
                m.box((x,.757,s*.401),(.046,.514,.007),IRON,.636,.003)
                for k in range(4):
                    m.egg((x,.578+k*.12,s*.404),.009,IRON,.911,6,4)
    for x in (-.99,.287):
        for k in range(4):
            m.box((x,.579+k*.12,0),(.054,.112,.716),OAK,.841,.006)
    for i in range(5):
        m.box((-.324,.501,.147*(i-2)),(1.329,.069,.145),OAK,.672+.132*sin(i),.004)


def ladder(m):
    # The .65m treads remain level on inclined rails. At floor level the
    # iron wheels roll parallel to the stacks. Pads touch the case above.
    h=4.72
    pitch=-atan2(1.06,h-.137)
    length=hypot(h-.137,1.06)
    for s in (-1,1):
        x=.331*s
        with m.at((x,.081,.53),rx=pitch):
            m.box((0,length*.5,0),(.066,length,.089),OAK,.859,.01)
            for y in (.056,.433,length-.603,length-.081):
                m.box((0,y,0),(.08,.082,.094),IRON,.74,.008)
                if not m.far:
                    m.egg((.039*s,y,0),.014,GOLD,.711,7,5)
            m.egg((0,length,0),(.036,.056,.05),OAK,.827,11,7)
        with m.at((x,.079,.533),rx=pi/2):
            m.turn(O,[(0,-.041),(.063,-.041),(.079,-.029),(.079,.028),
                   (.066,.043),(0,.043)],IRON,.743,16)
            m.turn(O,[(.033,.036),(.038,.047),(.024,.056),(0,.057)],GOLD,.801,10)
    for i in range(14):
        t=(i+.832)/14.44
        y=.081+t*(h-.137)
        z=.53-1.06*t
        m.box((0,y,z),(.65,.041,.129),OAK,.852+.082*cos(i),.007)
        if not m.far:
            for s in (-1,1):
                m.spindle((s*.349,y,z),(s*.367,y,z),.017,WOOD,.764,8)
    if not m.far:
        # Forgotten volumes tucked under the first tread, clear of wheels.
        with m.at((-.103,.0,.45),ry=.158,scale=.911):
            binding(m,.072,(.385,.342,.253),False)
        with m.at((-.091,.069,.437),ry=-.251,scale=.807):
            binding(m,.059,(.758,.431,.222),True)


def pieces(_):
    return [(fn.__name__,fn,True) for fn in (booth,hearth,cart,benchGarden,tablelight,ladder)]
