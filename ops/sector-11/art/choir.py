"""Choir stalls, the sealed mensa and the seven-bay gallery instrument."""
from math import pi
from atelier import O, Z
from ornament import almond, arch, band, finial, foil, lancet, panel, rosette, scroll

OAK, WOOD, IRON, BRASS = 'oak', 'wood', 'iron', 'brass'
STONE, IVORY = 'stone', 'marble'


def pew(m):
    # Side profiles are cut in (-z,y). A hollow under the knee and shaped
    # toe give the aisle a lighter silhouette than a solid bench.
    cheek = [(-.31,0),(-.31,.075),(-.269,.108),(-.244,.166),(-.246,.239),
             (-.267,.317),(-.30,.352),(-.30,.561),(-.269,.586),(-.212,.586),
             (-.155,.565),(-.085,.555),(-.012,.583),(.055,.651),(.12,.768),
             (.164,.921),(.232,.95),(.299,.922),(.299,.857),(.256,.813),(.224,.65),
             (.215,.392),(.221,.176),(.249,.112),(.289,.086),(.289,0),
             (.151,0),(.142,.035),(.079,.071),(-.075,.071),(-.13,.047),(-.16,0)]
    for side in (-1,1):
        with m.at((side*1.68,0,0),ry=side*pi/2,scale=(side,1,1)):
            m.cut(O,cheek,.078,WOOD,.91,.009)
            m.box((-.01,.071,0),(.59,.047,.084),OAK,.90,.007)
            m.box((-.005,.485,0),(.524,.044,.087),OAK,.88,.008)
            with m.at((.232,.915,0),rx=0):
                m.egg(O,(.077,.081,.041),OAK,.96,12,8)
                finial(m,(0,.973-.915,0),.032,.057,WOOD,.97)
            if m.far:
                continue
            # Foliate poppy head above a pair of deeply recessed lancets.
            m.egg((-.261,.584,0),(.044,.036,.04),OAK,.92,10,6)
            scroll(m,(.231,.912,.036),.055,1.10,.009,WOOD,1.07,-.67)
            m.sweep([(.175,.898,.04),(.143,.731,.04),(.05,.594,.04),
                     (-.026,.545,.04),(-.125,.539,.04),(-.216,.56,.04)],
                    .009,OAK,.97,6,ref=Z)
            almond(m,(.163,.631,.04),.056,.135,OAK,.88,.194)
            almond(m,(.174,.623,.04),.046,.091,OAK,1.0,-.211)
            for x in (-.115,.081):
                arch(m,(x,.136,.043),.158,.307,.012,OAK,.87,back=.30)
                arch(m,(x,.149,.048),.124,.26,.006,WOOD,1.0)
                foil(m,(x,.31,.048),.05,.006,OAK,.99)
            m.hoop((.087,.509,.047),.055,.008,OAK,.97,18,5)
            rosette(m,(.087,.509,.047),.052,OAK,.87,6,False)
            for x in (-.23,.203):
                m.egg((x,.071,.042),(.013,.013,.006),BRASS,.6,7,4)
    # Slightly dished, rolled seat, sloping back board and handrail.
    with m.at(O,ry=pi/2):
        m.cut(O,[(-.279,.407),(-.291,.43),(-.286,.453),(-.247,.46),
                 (.09,.45),(.205,.454),(.218,.405)],3.346,OAK,.94,.006)
        m.cut(O,[(.129,.446),(.143,.535),(.224,.92),(.282,.92),
                 (.218,.522),(.202,.432)],3.344,WOOD,.88,.004)
        m.cut(O,[(.212,.876),(.197,.906),(.201,.936),(.22,.951),(.288,.951),
                 (.304,.934),(.304,.912),(.285,.897),(.28,.876)],
              3.351,OAK,1.,.004)
        m.cut(O,[(-.181,.096),(-.05,.11),(.162,.093),(.178,.165),(.123,.301),
                 (.237,.405),(-.243,.41),(-.159,.32),(-.108,.197)],
              .084,WOOD,.73,.008)
    m.box((0,.331,.185),(3.355,.16,.054),WOOD,.75,.006)
    m.box((0,.105,-.117),(3.355,.104,.078),WOOD,.64,.003)
    m.box((0,.294,-.177),(3.346,.026,.121),OAK,.80,.004)
    if m.far:
        return
    # Recessed tracery on the rear is what the entering player sees.
    with m.at((0,.493,-.219),ry=pi,rx=.154):
        m.box((0,0,0),(3.34,.061,.042),OAK,.95,.005)
        m.box((0,.357,.012),(3.34,.031,.043),OAK,.96,.005)
        for i in range(-4,5):
            m.box((i*.406,.18,.009),(.026,.337,.026),OAK,.82,.005)
        for i in range(8):
            x=(i-3.5)*.406
            arch(m,(x,.026,.013),.327,.294,.011,OAK,.91,.189,.4,profile=5)
            foil(m,(x,.152,.016),.095,.007,OAK,.77,4,16)
            m.egg((x,.152,.016),(.026,.026,.012),BRASS,.47,7,4)
    m.box((0,.38,.226),(3.348,.04,.022),OAK,.85,.004)
    for i in range(15):
        m.egg(((i-7)*.23,.381,.239),(.008,.008,.004),BRASS,.63,6,4)


def altar(m):
    # Stepped plinth, recessed stone fields and overhanging marble slab.
    m.box((0,.531,0),(3.45,.986,1.10),STONE,.83,.018,2)
    m.box((0,.033,0),(3.79,.066,1.334),STONE,.70,.012)
    band(m,O,3.46,1.10,[(.136,.048),(.136,.092),(.102,.119),(.065,.119),
         (.057,.148),(.042,.175),(.01,.186),(0,.221)],STONE,.92,.042)
    band(m,O,3.46,1.10,[(.007,.908),(.026,.946),(.065,.972),(.104,.983),
         (.104,.996),(.062,1.02),(.076,1.042),(.129,1.079)],IVORY,.83,.032)
    m.box((0,1.124,0),(3.8,.112,1.34),IVORY,.953,.014,2)
    band(m,O,3.798,1.338,[(.002,1.106),(.005,1.113),(.005,1.127),(.002,1.132)],BRASS,.67)
    for s in (-1,1):
        with m.at((0,0,s*.551),ry=(1-s)*pi/2):
            for x in (-1.657,-.493,.493,1.657):
                m.box((x,.552,0),(.13,.791,.109),STONE,.81,.01)
                m.turn((x,.14,.023),[(0,0),(.091,0),(.091,.059),(.067,.081),
                    (.067,.133),(.054,.151),(.054,.653),(.075,.698),(.083,.722),
                    (.068,.736),(.093,.776),(0,.803)],IVORY,.86,12,5,.142)
                if not m.far:
                    for y in (.255,.897):
                        m.turn((x,y,.023),[(.069,-.011),(.081,0),(.069,.011)],BRASS,.73,12)
            for side in (-1,1):
                for j in range(3):
                    x=side*(.73+j*.336)
                    arch(m,(x,.21,.026),.278,.693,.026,IVORY,.81,back=.31)
                    if not m.far:
                        arch(m,(x,.221,.016),.206,.591,.009,STONE,.91,foot=False)
                        m.egg((x,.62,.016),(.091,.092,.014),STONE,.64,12,6)
                        foil(m,(x,.62,.033),.087,.012,IVORY,.92,4,20)
                        almond(m,(x,.24,.023),.087,.264,STONE,1.)
                        for sign in (-1,1):
                            almond(m,(x,.286,.024),.041,.132,IVORY,.83,sign*.432)
                        finial(m,(x,.908,.025),.034,.071,BRASS,.68,9)
            # A circular hollow, centre y=.57 z=.584. The five playable
            # pieces sit just forward of this surface and inside the lip.
            with m.at((0,.57,0),rx=pi/2):
                m.turn(O,[(0,.016),(.331,.016),(.331,.033),(0,.033)],STONE,.34,48)
                m.turn(O,[(.317,.032),(.317,.064),(.326,.075),(.342,.087),
                       (.355,.071),(.372,.069),(.384,.075),(.402,.061),(.42,.004)][::-1],
                       IVORY,.94,56)
            m.hoop((0,.57,.085),.345,.009,BRASS,.91,48,6)
            if not m.far:
                m.hoop((0,.57,.073),.385,.006,BRASS,.78,48,5)
                for a in (-1,1):
                    for b in (-1,1):
                        rosette(m,(a*.352,.57+b*.318,.021),.054,BRASS,.77,7)
    for s in (-1,1):
        with m.at((s*1.727,0,0),ry=s*pi/2):
            panel(m,(0,.565,.006),.92,.705,.057,STONE,.9,.58)
            m.hoop((0,.565,.018),.247,.027,IVORY,.84)
            foil(m,(0,.565,.031),.206,.019,IVORY,.88)
            rosette(m,(0,.565,.044),.103,IVORY,.91)
            if not m.far:
                for x in (-.338,.338):
                    for y in (.344,.782):
                        rosette(m,(x,y,.02),.043,BRASS,.68,6,False)


def flute(m, x, z, y0, y1, radius, gilded):
    """Open metal flue with a tapered foot, cut-up, lip and dark bore."""
    h,r = y1-y0, radius
    foot = min(h*.23,.34)
    with m.at((x,y0,z)):
        m.turn(O,[(.29*r,0),(.79*r,foot*.79),(r,foot),(r,h),(.85*r,h),(.832*r,h-.07),
                  (0,h-.07)],'steel',.97 if gilded else .74,n=12)
        if m.far:
            return
        for y in (foot-.031,h-.041):
            m.turn((0,y,0),[(.945*r,0),(1.04*r,.009),(1.04*r,.023),(.955*r,.026)],
                   BRASS if gilded else 'steel',.70,12)
        m.box((0,foot+.53*r,r*.985),(1.18*r,1.13*r,.10*r),IRON,.25,0)
        m.cut((0,foot+1.1*r,1.02*r),[(-.62*r,0),(.62*r,0),(.34*r,.65*r),
               (0,1.14*r),(-.34*r,.65*r)],.07*r,'steel',.92)
        m.box((0,foot+.061*r,1.06*r),(1.22*r,.088*r,.196*r),BRASS,.77,0)


def organ(m):
    m.box((0,.137,.012),(6.78,.274,1.60),WOOD,.7,.035)
    m.box((0,.693,-.18),(6.52,.91,1.4),WOOD,.61,.014)
    m.box((0,1.156,-.157),(6.71,.145,1.485),OAK,.86,.013)
    m.box((0,1.228,-.135),(6.78,.037,1.529),BRASS,.68,.004)
    bays = [(0,1.29,6.8,.255,7)]
    for side in (-1,1):
        bays.extend([(side*1.058,.82,4.91,.033,5),
                     (side*1.994,1.05,6.04,.177,5),
                     (side*2.952,.86,4.33,-.034,5)])
    for x,width,height,depth,count in bays:
        with m.at((x,0,depth)):
            w = width
            # Deep cases sit behind a bowed rank of pipes.
            back = -.9-depth
            m.box((0,(height+.706)*.5,back+.121),(w,height-1.68,.242),WOOD,.46,.012)
            for side in (-1,1):
                post = side*(w/2-.064)
                m.box((post,(height+.61)*.5,(.358+back)*.5),(.124,height-1.69,.358-back),WOOD,.87,.008)
                m.turn((post,1.23,.39),[(.086,0),(.086,.161),(.065,.225),(.063,height-2.11),
                       (.087,height-2.02),(.089,height-1.74)],OAK,.89,10)
                finial(m,(post,height-.515,.385),.106,.471,BRASS,.8)
                if not m.far:
                    for y in (1.38,height-.94):
                        m.turn((post,y,.39),[(.062,0),(.086,.022),(.091,.063),(.061,.073)],BRASS,.9,10)
            span = width-.248
            step = span/count
            for i in range(count):
                dx = i-(count-1)/2
                bend = abs(dx*2/count)**1.5
                y1 = height-.76 - .564*bend
                flute(m,dx*step,.28-.133*bend,1.27,y1,.469*step,i % 2 == 1)
            # Hollow tracery over pipes. A shorter sill supports each rank.
            h = height-1.42
            # Arched wooden hood bridging the two jambs to the rear wall.
            outline = lancet(w-.082,1.027,.843,m.steps(8))[2:]
            roof = outline+[(a,b-.077) for a,b in outline[::-1]]
            m.cut((0,h,(back+.388)/2),roof,.388-back,WOOD,.83,.007)
            m.box((0,1.298,.304),(w,.137,.414),OAK,1.,.008)
            arch(m,(0,h,.428),w-.155,1.025,.064,OAK,.97,.842,foot=False)
            arch(m,(0,h,.459),w-.269,.86,.022,BRASS,.91,.742,foot=False)
            if not m.far:
                arch(m,(0,h,.367),w-.049,1.131,.061,WOOD,.95,.969,foot=False)
                m.spindle((0,h+.036,.46),(0,h+.226,.46),.021,BRASS,.86,8)
                m.spindle((0,h+.524,.46),(0,h+.86,.46),.022,BRASS,.9,8)
                for s in (-1,1):
                    m.sweep([(s*.157,h+.379,.46),(s*.181,h+.227,.46),
                             (s*.24,h+.123,.457),(s*(w/2-.087),h+.103,.444)],
                            .014,BRASS,.88,6)
                m.hoop((0,h+.379,.46),.163,.017,BRASS,.77)
                foil(m,(0,h+.379,.464),.143,.014,BRASS,.92)
                for sign in (-1,1):
                    rosette(m,(sign*(w-.19)/2,h-.017,.452),.076,BRASS,.77,7,False)
            finial(m,(0,height-.393,.427),.093,.393,BRASS,.88)
    for s in (-1,1):
        for j in range(4):
            x = s*(1.36+j*.51)
            panel(m,(x,.687,.539),.487,.787,.055,WOOD,.94,.63)
            if not m.far:
                arch(m,(x,.407,.552),.264,.54,.022,OAK,.99,back=.48)
                foil(m,(x,.641,.58),.093,.012,BRASS,.81)
    # Recessed console with two manuals, ebony sharps and draw stops.
    m.box((0,.536,.607),(2.08,.398,.263),WOOD,.62,.019)
    m.box((0,.716,.695),(1.79,.076,.406),OAK,.91,.011)
    m.box((0,1.075,.577),(2.11,.442,.134),WOOD,.88,.017)
    m.box((0,.9,.593),(1.36,.314,.142),WOOD,.41,.014)
    for level in range(2):
        y,z=.798+level*.118,.89-level*.094
        m.box((0,y-.019,z-.10),(1.29,.049,.21),WOOD,.81,.005)
        w=1.209/36
        if m.far:
            m.box((0,y+.015,z-.069),(1.21,.032,.144),IVORY,.81,0)
        else:
            for i in range(36):
                x=(i-17.5)*w
                m.box((x,y+.015,z-.069),(w*.965,.032,.14),IVORY,.85,0)
                if i%7 not in (2,6) and i<35:
                    m.box((x+w/2,y+.048,z-.097),(w*.578,.04,.091),WOOD,.113,0)
    for s in (-1,1):
        with m.at((.874*s,.949,.705),rx=-.19):
            panel(m,O,.383,.496,.027,OAK,.84,.4)
            for i in range(3):
                for j in range(3):
                    m.egg(((i-1)*.103,(j-1)*.123,.036),(.036,.036,.047),BRASS,.84,8,5)
    for i in range(-7,8):
        m.box((i*.058,.291,.746),(.045,.052,.305),OAK,.80,.003)
    panel(m,(0,1.193,.65),.985,.235,.018,OAK,.91,.65)
    rosette(m,(0,1.193,.67),.095,BRASS,.91,8)


def stool(m):
    m.box((0,.446,0),(1.,.07,.42),OAK,.94,.019,2)
    m.box((0,.477,0),(.979,.086,.401),'velvet',.86,.036,3)
    for s in (-1,1):
        with m.at((s*.386,0,0),ry=s*pi/2):
            outline=[(-.2,.014),(-.2,.054),(-.087,.127),(-.073,.25),
                     (-.131,.364),(-.198,.405),(-.198,.43),(.198,.43),
                     (.198,.405),(.131,.364),(.073,.25),(.087,.127),(.2,.054),(.2,.014)]
            m.cut(O,outline,.074,WOOD,.88,.009)
            m.box((0,.025,0),(.421,.05,.103),OAK,.86,.009)
            if not m.far:
                rosette(m,(0,.212,.043),.069,OAK,.95,6)
    m.box((0,.134,0),(.803,.074,.062),WOOD,.82,.008)


def pieces(_):
    return [('pew',pew,True),('altar',altar,True),('organ',organ,True),('stool',stool,True)]
