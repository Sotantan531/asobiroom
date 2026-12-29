import {arch,door,windowBay,E,W,N,S} from './plan.js';
import {naveMemorials} from './memorial.js';
import {beam,insetBay,setbacks} from './moon.js';

export function cathedral(b) {
  const {m,zone,floor,ceiling,along,across,rail,ramp,box,gate,portal,prop,bench,pier,arcade,rug,site,
    event,plaque,note,pool,shard,furniture}=b;
  m.spawn={x:0,y:0,z:21.7,yaw:0,pitch:.092};
  m.hunters=[
    {x:1.32,y:0,z:-8.2,yaw:-Math.PI+.05,pose:0,expression:0},
    {x:-13.7,y:0,z:-10.6,yaw:Math.PI,pose:0,expression:1},
    {x:32.09,y:6,z:-2.2,yaw:0,pose:0,expression:2},
  ];
  // First rounds before the seal starts to ring. These constrain only
  // the choice of an idle destination, never movement or a live pursuit.
  m.rounds=[
    ['nave','altar','apse','vespers'],
    ['procession','court','tower','cloister','vespers'],
    ['reading','library','cells','abbot','scriptorium'],
  ];
  zone('entry','正面玄関と前室',[-17,18,17,31,0,12],'nave');
  floor(-11,18,11,24);
  floor(-17,24,17,31);
  along(31,-17,17,0,11,[{at:0,w:5.32,h:5.2,rise:2.36,type:'entry'}],.65);
  for(const s of [-1,1]){
    const west=s<0,loft=west?'westLoft':'eastLoft';
    const x1=west?-17:11,x2=west?-11:17;
    floor(x1,19,x2,24);
    floor(west?-17:14,24,west?-14:17,31,6);
    floor(x1,19,x2,24,6);
    floor(west?-14:-11,24,west?-11:14,25.56,6);
    across(s*17,19,31,0,west?11:12,[door(22,west?'penance':'supper',west?'confession':'refectory'),
      ...(!west?[door(26.8,'cells','cells',undefined,1.8,2.55)].map(o=>({...o,y:6})):[])]);
    along(19,x1,x2,0,west?11:12,west?[arch(-14,3,'procession',3.35)]:[arch(13.5,2.8,'east',3.25)]);
    ramp(s*3.5,0,27.6,s*14,6,27.6,2.86);
    rail(s*14,25.56,s*14,26.17,6);
    rail(s*14,29.03,s*14,31,6);
    portal(loft,s*11,6,21.5,3,3,W);
    pillarLights(s);
    prop('curtain',s*3.98,1.1,30.6,N,1,{width:1.63,height:5.83});
    prop('hanging',s*7.8,8.4,27.5);
    prop('candlestand',s*2.85,0,26.46);
    prop('candles',s*2.84,0,29.9);
    pier(s*2.63,0,24.4,.49,5.76);
    pier(s*10.67,0,24.4,.49,5.76);
    pier(s*13.92,0,24.4,.48,5.76);
    arcade(s*2.63,24.4,s*10.67,24.4,3.3,2.34,.16);
    arcade(s*10.67,24.4,s*13.92,24.4,3.8,1.84,.13);
    function pillarLights(side) {
      prop('lantern',side*10.67,2,24.84,S);
      prop('lantern',side*15.4,8,30.74,N);
      prop('lantern',side*16.77,1.94,25.85,west?E:W);
    }
  }
  arcade(-2.63,24.4,2.63,24.4,3.43,2.2,.16);
  plaque(5.75,1.82,30.66,N,'隔離区画　XI','SANCTUARIUM');
  furniture('pedestal',-6.3,0,30,N,.97,.97,.63);
  prop('saint17',-6.3,.63,30,N);
  prop('lantern',5.75,2.42,30.65,N);
  prop('candles',-6,.64,29.6);
  prop('chainDoor',0,0,30.78,N);
  portal('nave',0,0,18,22,5.76);
  event('chain',0,2.3,30.5);
  event('curtain',3.98,3.2,30.6);
  rug(0,0,23.5,2.35,10.95);
  pool(3.4,0,20.4,2.8,1.23);

  zone('nave','大聖堂',[-11,-24,11,19,0,22],'nave');
  floor(-11,-12.5,11,18);
  floor(-11,-24,-6.25,-12.5);
  floor(6.25,-24,11,-12.5);
  rug(0,0,2.75,2.35,30.5);
  portal('altar',0,0,-12.5,14,19);
  portal('choir',0,6,18,14,15);
  for(const s of [-1,1]){
    const west=s<0,loft=west?'westLoft':'eastLoft';
    const bays=[-15,-9,-3,3,9,15];
    const cuts=[
      {...arch(-21,2.92,west?'vespers':'east',3.32)},
      door(-10.5,west?'saintsNorth':'studyNorth',west?'procession':'east'),
      arch(3.0,3.02,west?'procession':'east',3.27),
      door(15,west?'saintsSouth':'studySouth',west?'procession':'east'),
      arch(21.5,3.1,'entry',3.18),
    ];
    across(s*11,-24,24,0,5.76,cuts,.52);
    const upper=bays.filter(z=>west||z!==-3).map(z=>windowBay(z,beam.span,beam.sill,beam.height,beam.rise));
    upper.push({...arch(21.5,3.1,'entry',3.18),y:6});
    if(west)upper.push({...arch(-21,2.87,'belfry',3.1),y:6});
    else upper.push({...arch(-21.46,2.83,'abbot',3.04),from:loft,y:6},{...arch(-3,2.9,'reading',3.22),y:6});
    across(s*11,-24,24,5.76,21,upper,.52);
    portal(loft,s*6.9,6,0,36,14,W);
    for(let j=0;j<=6;j++){
      const z=-18+j*6,x=s*6.9;
      pier(x,0,z,.769,13.34,'nave');
      pier(s*10.87,0,z,.57,5.74,'respond');
      pier(s*10.87,6,z,.54,8.65,'respond');
      arcade(x,z,s*10.87,z,3.65,1.98,.136);
      if(j){
        if(!west||!insetBay(z-6))arcade(x,z-6,x,z,3.39,2.27,.166);
        arcade(x,z-6,x,z,13.21,4.76,.214);
      }
      if(j===0||j===2||j===4||j===6){
        // The plinth by the sanctuary must stand clear of the raised dais.
        prop('candlestand',s*(j===0?6.816:6.15),0,z+(j===0?1.256:.9),S,.96);
        if(j!==6)prop('candles',s*7.6,0,z-.55,S,.95);
      }
      if(j%2){
        const hinge=j===1;
        prop('lantern',s*(hinge?10.377:10.71),2,z+(hinge?0:.69),west?E:W);
      }
    }
    // Leave the transverse aisle between the responds rather than
    // leading it into a compound pier. Keep all twelve ranks of pews.
    for(const z of [-9.65,-7.61,-5.57,-3.53,-1.49,.92,4.89,6.81,8.73,10.65,12.57,14.49]){
      bench(s*3.95,0,z,N);
    }
    // Burnt offerings at four pew ends. Wax pools live against the
    // carved cheek, clear of the central runner and the crossing.
    for(const z of [-9.65,-1.49,8.73,14.49]){
      prop('candles',s*2.039,0,z+.14,west?.63:-.374,west?.871:1.024);
      prop('drippings',s*2.051,.002,z+.239,0,.81);
    }
    for(const z of [-5.57,4.89,12.57])prop('candles',s*5.881,0,z-.044,0,1.08);
    // The pair above the chancel step hangs below the gallery ones.
    // From the central aisle their crowns flank the lantern of the cross.
    for (const [x,y,z] of [[4.27,6.611,-12.647],[3.83,7.492,2.11],[3.83,7.492,13.25]]){
      prop('chandelier',s*x,y,z,0,.936,{chain:20.16-y});
      event('chandelier',s*x,y-1.334,z);
    }
    for (const z of [-19.083,-5.28,6.72,17.79])prop('lantern',s*10.73,2.1,z,west?E:W);
    prop('candlestand',s*2.74,0,16.38);
    pool(s*5.94,0,15.2,2.68,2.31);
    event('dust',s*2,12,5.65);
    event('rain',s*10.68,8,-8.2);
  }
  naveMemorials(b);
  event('thunder',-9,11,1.8);
  event('candle',-6.15,1.54,.9);
  m.shafts.push(...[-15,-9,-3,3,9,15].map(z=>({room:'nave',x:beam.wall,y:beam.sill+beam.height*.5,z,w:beam.span,h:beam.height,depth:16,fall:beam.fall,drift:beam.drift})));
  along(24,-11,11,5.76,21,[],.53);
  // One rear wall: the radial stone tracery and the pointed lights have
  // independent physical apertures, with actual clear space in front.
  along(-24,-11,11,0,8,[
    arch(-8.55,2.56,'apse',3.5), ...[-5.22,-3.48,-1.74,0,1.74,3.48,5.22].map(t=>windowBay(t,1.43,1.63,4.69,1.33)),
    arch(8.55,2.56,'apse',3.5),
  ],.61);
  along(-24,-11,11,8,22,[
    windowBay(-6.8,1.55,8.26,4.5,1.6),windowBay(0,10.3,8.42,10.3,0,'rose'),
    windowBay(6.8,1.55,8.26,4.5,1.6),
  ],.61);
  plaque(-10.424,1.61,6,E,'聖像廊　／　中庭','CLAUSTRUM');
  plaque(10.424,1.61,6,W,'書庫　／　食堂','BIBLIOTHECA');

  zone('altar','主祭壇',[-6.25,-24,6.25,-12.5,0,21],'nave');
  ramp(0,0,-12.5,0,.6,-14.3,12.5,'stone','none',4);
  floor(-6.25,-24,-1.38,-14.3,.6);
  floor(1.38,-24,6.25,-14.3,.6);
  floor(-1.38,-16.24,1.38,-14.3,.6);
  // The altar's front guards the stair lip. A moving retable behind it
  // closes the tunnel for an approach from either side before the offering.
  gate('mensa','altar',0,.6,-16.4,3.8,1.18,1.34,0,'altar',{dx:4.19,dy:0});
  gate('predella','altar',0,.22,-17.22,2.82,3.04,.36,0,'stone',{dx:3.27,dy:0});
  box(0,3.24,-18.39,6.93,2.8,2.72,0,{kind:'canopy'});
  box(0,.6,-22.19,3.7,3.8,3.22,0,{kind:'apseBase'});
  for(const s of [-1,1]){
    box(s*1.62,.6,-18.52,.48,3.25,2.56,0,{kind:'altarSide'});
    prop('candlestand',s*5.38,.6,-17.79,0,1.24);
    prop('candlestand',s*4.73,.6,-15.04);
    prop('candlestand',s*2.54,.6,-17.78,0,1.12);
    prop('candles',s*4.96,0,-12.1);
    prop('candles',s*5.26,.6,-14.53);
    prop('candles',s*2.02,.6,-17.62);
    // Wicks on the carved cornice are the real light on the gold cross.
    for(const dx of [.74,1.8,2.93])prop('candles',s*dx,3.73,-17.74,0,.77);
    prop('lantern',s*1.619,2.01,-17.543,S,.98);
    prop('lantern',s*6.55,2.04,-23.64,S);
    furniture('pedestal',s*5.07,.6,-21.26,0,.97,.97,.63);
    prop(s===-1?'saint5':'saint13',s*5.07,1.23,-21.26);
    pier(s*6.84,0,-23.56,.79,13.34,'nave');
    arcade(s*6.9,-18,s*6.84,-23.56,13.23,4.74,.216);
  }
  rug(0,.6,-15.08,2.35,1.56);
  prop('reredos',0,.6,-18.83);
  site('altar','altar',0,1.17,-15.68);
  event('tremor',0,.6,-16.4);
  event('dust',0,6.2,-14.8);
  portal('seal',0,-.8,-17.24,2.7,4.04,0,{id:'predella'});
  // Side balconies and the organ loft are floors in this same nave.
  for(const s of [-1,1]){
    const west=s<0;
    zone(west?'westLoft':'eastLoft',west?'西の高廊':'東の高廊',west?[-11,-24,-6.9,18,6,21]:[6.9,-24,11,18,6,21],'nave');
    const {lip,end}=setbacks;
    if(!west)floor(6.9,-24,11,18,6);
    else{
      // Continuous 2.06 m gallery. Short landings wrap the great piers,
      // with uninterrupted crossings in the choir and the cantor's bay.
      floor(-11,-24,lip,18,6);
      let last=-24;
      for(const k of setbacks.starts){
        floor(lip,last,-6.9,k+end,6);
        last=k+6-end;
      }
      floor(lip,last,-6.9,18,6);
    }
    for(let k=-18;k<=12;k+=6){
      if(west&&insetBay(k)){
        const a=k+end-.056,b=k+6-end+.056;
        rail(-6.94,a,lip-.044,a,6);
        rail(lip-.044,a,lip-.044,b,6);
        rail(lip-.044,b,-6.94,b,6);
      }else if(west&&k===6){
        // Cantor's projecting gallery. A walkable landing at the height of
        // the chandelier, with a continuous stone curb on three edges.
        floor(-6.9,6.52,-5.21,11.48,6);
        rail(-6.94,6.58,-5.27,6.58,6);
        rail(-5.27,6.58,-5.27,11.42,6);
        rail(-5.27,11.42,-6.94,11.42,6);
        prop('candles',-5.61,6,6.88,S,.926);
      }else rail(s*6.94,k+.36,s*6.94,k+5.64,6);
      if(k%12===0) {
        prop('candlestand',s*7.78,6,west&&insetBay(k-6)?k-.26:k-1.07);
        event('wind',s*8,6.92,k);
      }
    }
    rail(s*6.94,-24,s*6.94,-18.22,6);
    prop('lantern',s*9.26,8.12,-23.69,S);
    portal('choir',s*8.9,6,18,4,9);
    if(!west){
      shard(1,2,8.42,6,-21.79);
      plaque(10.684,7.66,-19.463,W,'院長室','ABBAS',.717);
    }
    else note('vigil','夜番の楽譜','休符の上だけ、墨が乾かない。',-9.83,6.035,4.17,.21);
  }
  zone('choir','聖歌隊席',[-11,18,11,25.56,6,21],'nave');
  floor(-11,18,11,24,6,'wood');
  rail(-6.92,18,6.92,18,6);
  rail(-14,25.51,14,25.51,6);
  furniture('organ',0,6,22.68,N,6.8,1.8,6.8);
  furniture('stool',0,6,20.63,N,1,.42,.52);
  prop('openbook',0,7.198,21.852,N,1,{tilt:.982});
  for (const s of [-1,1]){
    bench(s*5.9,6,22.44,N,.94);
    prop('candlestand',s*3.9,6,21.79);
    prop('tablelight',s*1.548,7.286,21.922,0,.861);
    prop('lantern',s*2.487,9.447,22.049,N,.846);
    prop('candles',s*4.56,6,18.43);
    prop('lantern',s*8.5,8,23.67,N);
  }
  rug(0,6,19.81,5,2.73);
  shard(1,1,-5.72,6,19.52);
  event('page',.28,7.38,21.72);
  event('creak',-4,6,19.2);
  zone('apse','祭壇裏の周歩廊',[-17,-29,16,-24,0,5.8],'room');
  floor(-17,-29,16,-24);
  ceiling(-17,-29,16,-24,5.59);
  along(-29,-17,16,0,5.86,[-12,-6,0,6,12].map(t=>windowBay(t,2,1.39,2.7,1.22)));
  for(const x of [-14.35,-8.5,-2.85,2.85,8.5,13.45])prop('hanging',x,4.02,-26.4,0,1,{chain:1.4});
  plaque(15.776,1.62,-24.815,W,'禁書庫','INTERDICTUM');
  note('letter','封蝋の残った手紙','庭園の噴水は、あちら側でも鳴っている。',1.04,.054,-27.48,.38);
  event('drip',-4.76,0,-26.63);
}
