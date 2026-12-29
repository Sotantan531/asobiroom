"""Joinery and study furniture of the two-storey library."""
from math import cos, pi, sin, tau
from atelier import O
from instruments import armillary, globe, hourglass
from manuscripts import book, openbook, bookpile, quill
from ornament import almond, arch, band, finial, foil, panel, rosette, scroll

WOOD, OAK, GOLD, CLOTH='wood','oak','brass','velvet'


def baluster(m,height,diameter,material=OAK):
    form=[(.0,0),(.53,0),(.51,.052),(.347,.117),(.498,.168),(.458,.218),
          (.226,.311),(.239,.616),(.355,.669),(.348,.72),(.485,.784),
          (.499,.848),(.358,.902),(.418,1.),(0,1.)]
    if m.far:
        form=[(0,0),(.51,0),(.273,.318),(.236,.647),(.5,.814),(.39,1.),(0,1.)]
    m.turn(O,[(r*diameter,y*height) for r,y in form],material,.883,
           12,6,.084)
    if not m.far:
        for y,r in ((.232,.489),(.668,.402),(.89,.485)):
            m.turn((0,y*height,0),[(r*diameter*.71,-.006),(r*diameter,-.005),
                   (r*diameter,.005),(r*diameter*.719,.01)],GOLD,.79,10)


def pull(m,xyz,w=.057):
    with m.at(xyz,scale=w/.057):
        m.egg(O,(.043,.028,.008),GOLD,.697,11,6)
        m.spindle((0,.004,.0),(0,.004,.018),.007,GOLD,.838,7)
        m.hoop((0,-.016,.018),.028,.0039,GOLD,.871,14,6,.836)
        if not m.far:
            m.egg((0,.006,.022),(.011,.011,.007),GOLD,.931,8,5)


def marquetry(m):
    """Pair of stringers and compass inlays let into the oak writing board."""
    # The insert top is .800. The surrounding board finishes at .794.
    # Each incised line has its own shoulder rather than a floating decal.
    for x,z,r,y,material,tone in [
            (.867,.398,.0027,.7937,WOOD,.423),(.858,.389,.0019,.7942,GOLD,.579),
            (.821,.352,.0031,.7934,WOOD,.483),(.812,.343,.0017,.7941,GOLD,.694),
            (.635,.262,.0021,.79855,GOLD,.662),(.626,.253,.0011,.79954,GOLD,.635)]:
        corners=[(-x+.027,-z),(x-.027,-z),(x,-z+.027),(x,z-.027),
                 (x-.027,z),(-x+.027,z),(-x,z-.027),(-x,-z+.027)]
        m.sweep([(a,y,b) for a,b in corners],r,material,tone,6,True)
    for i in (-1,1):
        for j in (-1,1):
            with m.at((i*.743,.794,j*.301),rx=-pi/2):
                m.hoop((0,0,.0005),.046,.0028,WOOD,.539,24,5)
                m.hoop((0,0,.0006),.039,.0015,GOLD,.496,24,4)
                foil(m,(0,0,.001),.032,.0018,GOLD,.837,4,24)
                for k in range(8):
                    a=k*tau/8.
                    def lozenge(u,v,p,q):
                        t=(u-.5)*.011*sin(pi*v)
                        r=.029*v+.005
                        return r*cos(a)-t*sin(a),r*sin(a)+t*cos(a),.0005+.0008*sin(u*pi)
                    m.grid(2,2,lozenge,GOLD if k%2 else WOOD,.728,wrap=False,flip=True)
                m.egg((0,0,.0004),(.007,.007,.0023),GOLD,.812,8,5)
            for k in range(6):
                m.egg((i*(.581-k*.039),.79899,j*.262),(.003,.0017,.003),GOLD,.758,6,4)
        # Mortises, alternating burl diamonds, and two pins on the end edge.
        for j in range(-4,5):
            h=j*.053
            m.grid(2,2,lambda u,v,p,q: (
                .746*i+(u-.5)*sin(pi*v)*.036,.7944+.001*sin(u*pi),
                h+.023-.046*v),WOOD if j%2 else GOLD,.548,wrap=False)
        for j in (-1,1):
            m.egg((i*.867,.794,j*.297),(.006,.0028,.006),GOLD,.641,8,4)


def desk(m):
    # The top is a continuous writing plane, height .8 including the inset.
    m.box((0,.767,0),(1.8,.054,.86),OAK,.97,.011,2)
    m.box((0,.797,0),(1.315,.006,.562),'leather',(.276,.471,.255),.002)
    band(m,(0,.726,0),1.718,.768,[(0,-.063),(.014,-.042),(.017,-.018),
         (.033,.003),(.034,.021),(.02,.033)],WOOD,.781)
    m.box((0,.659,.318),(1.637,.106,.081),WOOD,.814,.009)
    m.box((0,.458,-.289),(1.549,.465,.091),WOOD,.744,.009)
    if not m.far:
        marquetry(m)
        with m.at((0,.79669,0),rx=-pi*.5):
            m.sweep([(-.661,-.282,0),(.661,-.282,0),(.661,.282,0),(-.661,.282,0)],
                    .004,GOLD,.814,6,True)
        panel(m,(0,.662,.359),.691,.113,.016,OAK,.968,.646)
        pull(m,(0,.661,.368))
        with m.at((0,.0,-.331),ry=pi):
            panel(m,(0,.442,.009),.691,.418,.033,OAK,.866,.567)
            for k in (-1,0,1):
                arch(m,(k*.197,.269,.022),.167,.327,.011,OAK,.951,back=.471)
                foil(m,(k*.197,.438,.038),.059,.009,GOLD,.711,5,20)
    for side in (-1,1):
        x=side*.605
        with m.at((x,0,0)):
            m.box((0,.419,0),(.438,.581,.66),WOOD,.681,.008)
            m.box((0,.094,0),(.492,.087,.736),OAK,.847,.014)
            band(m,O,.444,.662,[(.015,.116),(.023,.127),(.011,.153),(.004,.191)],
                 WOOD,.938,.018)
            for s in (-1,1):
                for f in (-1,1):
                    m.turn((s*.183,.0,f*.287),[(0,0),(.056,0),(.068,.013),
                           (.06,.034),(.049,.068),(0,.073)],WOOD,.728,10)
                    with m.at((s*.204,.136,f*.341)):
                        baluster(m,.579,.081)
            for i in range(3):
                y=.248+i*.176
                panel(m,(0,y,.35),.354,.162,.022,OAK,.967,.69)
                pull(m,(0,y,.357))
            if m.far:
                continue
            panel(m,(0,.692,.358),.337,.057,.014,OAK,.822,.63)
            for lateral in (0,1):
                with m.at((side*.217 if lateral else 0.,.424,.0 if lateral else -.335),
                          ry=side*pi*.5 if lateral else pi):
                    width=.604 if lateral else .354
                    panel(m,O,width,.499,.027,OAK,.881,.63)
                    m.hoop((0,0,.012),.132,.012,OAK,.946,20,6)
                    foil(m,(0,0,.026),.106,.009,GOLD,.71)
                    rosette(m,(0,0,.028),.053,OAK,.94,6,False)
                    if lateral:
                        for dx in (-1,1):
                            scroll(m,(dx*.178,.022,.011),.076,.964,.011,OAK,.89,
                                   (1+dx)*pi/2,dx,1.56)


def chair(m):
    # Slender back rakes away from the seated reader. The divided stiles
    # carry an upholstered lumbar panel and a pierced tracery head.
    for x in (-.211,.211):
        for z in (-.187,.201):
            with m.at((x,0,z)):
                baluster(m,.36,.077,WOOD)
        m.box((x,.154,.003),(.031,.041,.411),OAK,.838,.008)
    m.box((0,.132,-.015),(.426,.036,.04),WOOD,.791,.007)
    m.box((0,.358,.011),(.515,.071,.494),WOOD,.891,.017,2)
    m.box((0,.414,.012),(.521,.089,.507),CLOTH,.85,.04,3)
    if not m.far:
        m.box((0,.367,.264),(.455,.021,.011),OAK,.865,.004)
        for k in range(-6,7):
            m.egg((k*.035,.402,.259),(.005,.005,.006),GOLD,.853,7,4)
    with m.at((0,.354,-.192),rx=-.086):
        for s in (-1,1):
            m.box((s*.213,.329,.002),(.051,.687,.054),WOOD,.939,.009)
            finial(m,(s*.213,.659,.002),.047,.109,OAK,.948)
            if not m.far:
                for y in (.102,.214,.483,.622):
                    m.box((s*.214,y,.004),(.068,.018,.067),OAK,.894,.004)
                m.egg((s*.214,.71,.039),.012,GOLD,.741,8,5)
        m.box((0,.339,.006),(.409,.277,.057),WOOD,.81,.012)
        m.box((0,.339,.045),(.335,.221,.043),CLOTH,.843,.017,2)
        h=.789
        pts=[(-.227,.528),(-.193,.643),(-.073,.729),(-.036,.768),(0,h),
             (.036,.768),(.073,.729),(.193,.643),(.227,.528),(.201,.516),
             (.164,.614),(.054,.696),(.0,.73),(-.054,.696),(-.164,.614),(-.202,.516)]
        m.cut(O,pts,.049,OAK,.931,.008,2)
        for s in (-1,1):
            arch(m,(s*.088,.475,.0),.161,.153,.015,WOOD,.973,rise=.117)
        m.hoop((0,.633,.004),.086,.013,OAK,.913,19,6)
        if not m.far:
            foil(m,(0,.633,.016),.074,.011,OAK,.963,4,20)
            for s in (-1,1):
                m.spindle((0,.633+s*.068,.015),(0,.633,.015),.006,OAK,.943,6)
            rosette(m,(0,.633,.016),.034,GOLD,.842,5,False)
            for i in range(8):
                x=(i-3.5)*.041
                for y in (.236,.444):
                    m.egg((x,y,.059),.005,GOLD,.871,6,4)
            for x in (-.087,0,.087):
                m.egg((x,.34,.063),(.008,.008,.006),GOLD,.804,7,5)
            for sign in (-1,1):
                almond(m,(sign*.092,.706,.026),.038,.077,GOLD,.862,sign*.861)


def pieces(_):
    return [(f.__name__,f,True)
            for f in (desk,chair,globe,armillary,openbook,book,bookpile,quill,hourglass)]
