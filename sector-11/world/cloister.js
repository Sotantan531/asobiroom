import {arch,door,grille,windowBay,E,W,N,S} from './plan.js';

export function cloister(b) {
  const {m,zone,floor,ceiling,along,across,rail,ramp,box,post,portal,prop,pier,arcade,
    rug,pool,shard,site,event,plaque,note,furniture}=b;
  zone('procession','彫像展示回廊',[-17,-17,-11,19,0,6]);
  floor(-17,-17,-11,19,0,'stone',{tiles:'check'});
  // Nine vaulted bays open onto the fountain court. The lower tracery wall
  // breaks at three bays. The middle opening is just north of the aisle
  // pier, between the reliquary and the king. Either chase can reach it.
  along(-17,-17,-11,0,5.89,[arch(-14,2.93,'vespers',3.2)]);
  for(let k=0;k<10;k++){
    const z=-17+4*k;
    pier(-16.9,0,z,.391,3.32,'leaf');
    if(z!==3&&z!==15)pier(-11.31,0,z,.333,3.32,'respond');
    arcade(-16.9,z,-11.31,z,3.26,2.33,.143);
    if(k===9)continue;
    arcade(-16.9,z,-16.9,z+4,3.26,2.27,.136,'open');
    arcade(-11.31,z,-11.31,z+4,3.26,2.27,.14);
    const passage=k===2||k===4||k===7;
    portal('court',-16.87,0,z+2,3.32,5,W,{gardenStep:passage});
    if(!passage)rail(-16.94,z+.2,-16.94,z+3.8,0,'stone',.88);
    if(k%2===0)prop('hanging',-14,3.63,z+1.29,0,1.51,{chain:1.77});
    // Gaunt, broken, crowned, kneeling and winged figures on separate plinths.
    for(const s of [-1,1]){
      const i=k+(s===-1?0:9);
      // Keep both swing arcs of the doors clear, including a full pull.
      const x=i===10?-12.47:-14+2.006*s, rot=s===-1?E:W;
      // Pair plinths in front of the solid balustrades. A player
      // side-stepping into the open arch must clear the corner and the
      // statue must be able to turn into the garden on the same line.
      const pz=s===-1?z+(passage?-1.04:.75):
        i===10?-9.33:i===16?13.31:i===13?1.23:z+3.16;
      furniture('pedestal',x,0,pz,rot,.97,.97,.63);
      post(x,.63,pz,.252,1.73,{kind:'figure'});
      prop('saint'+i,x,.63,pz,rot);
      if((i%3)!==1)prop('candles',x-.51*s,0,pz+.51,rot,1.04);
    }
    if(k%2)pool(-14,0,z+2,3.5,2.37);
    if(!passage)prop('vine',-16.76,4.96,z+.48,E,.94);
  }
  plaque(-11.28,1.72,-15.519,W,'彫像展示回廊','PROCESSIO');
  shard(0,1,-15.98,0,2.914,E);
  event('candle',-12.51,.28,-9.16);
  event('wind',-16.5,1.89,9.35);
  event('rain',-16.87,2.75,-4.9);

  zone('court','月下の中庭',[-31,-17,-17,19,0,24],'court');
  floor(-31,-17,-17,19,0,'wet',{tiles:'court'});
  post(-24,0,.34,1.83,.49,{kind:'fountain'});
  post(-24,.49,.34,.5,1.98,{kind:'jet'});
  prop('fountain',-24,0,.34);
  prop('jet',-24,.401,.34);
  for (const [x,z,h] of [[-27.95,-10.66,9.1],[-20.03,-6.6,6.45],[-21.63,6.22,8.832],[-28.1,15.13,6.65]]){
    prop('tree',x,0,z,S,h);
    post(x,0,z,h*.054,h*.52,{kind:'tree'});
    prop('bedflowers',x,0,z,S,1.44);
  }
  for (const x of [-29.24,-18.89])for (const z of [-14.52,-10.8,-3.72,3.7,8.95,15.88]){
    prop('bedflowers',x,0,z,S,1.22);
  }
  for(const z of [-12.4,12.4])for(const x of [-27,-21]){
    furniture('benchGarden',x===-27&&z<0?-27.64:x,0,z,z<0?S:N,2.42,.61,.87);
  }
  shard(0,0,-25.91,0,-12.62);
  note('fountain','苔むした銘板','石を数えるときは、水面に映るものも。',-24,.52,2.02);
  event('rain',-24,2,-1);
  event('thunder',-29,15,1.24);
  event('drip',-24,2,.34);
  pool(-21,0,3.2,4.7,5.33);
  along(19,-31,-17,0,5.82,[door(-24,'courtSouth','confession'),windowBay(-20.5,1.95,1,2.8),windowBay(-27.45,1.95,1,2.8)]);
  // A separate upper register leaves the bell stair completely open.
  // The lancets remain real apertures from both the landing and the court.
  along(-17,-31,-17,0,6.31,[arch(-24,2.61,'tower',3.18),windowBay(-19.255,2.461,1.36,3.1),
    windowBay(-28.745,2.461,1.36,3.1)]);
  along(-17,-31,-17,6.31,15.41,[
    ...[-29.719,-27.817,-20.183,-18.281].map(x=>windowBay(x,1.332,7.47,4.65,1.156)),
    windowBay(-24,4.836,8.392,4.836,0,'rose')]);
  for(const x of [-30.715,-26.909,-21.091,-17.285]){
    box(x,0,-16.549,.751,5.93,.576,0,{kind:'buttress',opaque:false});
    // The weatherings project at the foot. The shaft above them steps
    // back with every course, leaving a narrow view around the buttress.
    for(const [y,h,w,d] of [[0,.22,.838,.451],[.22,5.71,.663,.543],
      [5.93,3.87,.523,.398],[9.8,5.69,.441,.277]]){
      box(x,y,-16.839+d*.5,w,h,d,0,{kind:'optical',solid:false,source:'buttress'});
    }
  }
  for(const x of [-25.904,-22.096])post(x,0,-16.578,.128,3.2,{kind:'respond'});

  zone('cloister','西回廊',[-36,-17,-31,19,-4,6]);
  floor(-36,-17,-31,5);
  floor(-36,5,-34.9,13);
  floor(-32.1,5,-31,13);
  floor(-36,13,-31,19);
  ramp(-33.5,-4,5,-33.5,0,13,2.8);
  portal('undercroft',-33.5,-4,5,2.8,3.7);
  // This flight cuts through solid earth. The vault to the north stops
  // at the entrance arch. Both retaining walls meet its stone returns,
  // the tread edges and the pavement above.
  across(-35.13,5.021,13.073,-4.062,-.232,[],.46,'damp');
  across(-31.87,5.021,13.073,-4.062,-.232,[],.46,'damp');
  prop('lantern',-34.886,-1.382,5.973,E,.854);
  prop('lantern',-32.114,-.821,7.347,W,.773);
  for(const x of [-34.93,-32.07]){
    rail(x,5,x,13,0);
  }
  rail(-34.92,5,-32.08,5,0);
  across(-36,-17,19,0,5.84,[],.58);
  // The deep stone plinth closes the crevice between stair and wall.
  across(-35.53,5.005,12.995,0,.63,[],.345);
  along(-17,-36,-31,0,5.84,[arch(-33.5,2.65,'tower')]);
  along(19,-36,-31,0,5.84,[arch(-33.5,2.72,'confession')]);
  for(let k=0;k<=9;k++){
    const z=-17+k*4;
    pier(-31.16,0,z,.38,3.18,'leaf');
    pier(-35.64,0,z,.39,3.18,'respond');
    arcade(-31.16,z,-35.64,z,3.06,2.46);
    if(k===9)continue;
    const passage=k===1||k===4||k===8;
    portal('court',-31,0,z+2,3.22,5,W,{walkThrough:passage});
    arcade(-31.16,z,-31.16,z+4,3.1,2.34,.14,'open');
    if(!passage)rail(-31.22,z+.23,-31.22,z+3.77,0);
    if(k%2===0)prop('lantern',-35.67,1.72,z+1.88,E);
  }
  box(-34.74,0,-6.44,1.81,1.47,3.48,.09,{kind:'collapse'});
  prop('collapse',-34.74,0,-6.44,.09);
  plaque(-35.685,1.43,14.16,E,'地下搬入路','CRYPTA');
  event('pebble',-34.48,3.9,-6.26);
  event('drip',-32.17,2,2.38);

  zone('vespers','晩祷の間',[-17,-24,-11,-17,0,6]);
  floor(-17,-24,-11,-17);
  along(-24,-17,-11,0,5.92,[arch(-14,2.77,'apse')]);
  across(-17,-29,-17,0,5.92,[{...door(-26.41,'ring','apse'),from:'tower'},arch(-20.92,2.55,'tower')]);
  prop('candlestand',-12.17,0,-22.27);
  prop('candles',-12.34,0,-22.68,N);
  rug(-14,0,-20.76,2.2,6.3);
  plaque(-11.284,1.61,-18.32,W,'鐘楼','CAMPANA');

  zone('tower','鐘楼下の広間',[-36,-29,-17,-17,0,15],'tower');
  floor(-36,-29,-17,-17);
  along(-29,-36,-17,0,15.42,[-33.52,-28.6,-23.86,-19.41].map(x=>windowBay(x,2.48,1.59,8.3)));
  across(-36,-29,-17,0,15.42,[windowBay(-22.56,3.9,1.92,8.03)]);
  ramp(-30.68,0,-20.17,-20.24,6,-20.17,2.61,'wood');
  portal('belfry',-20.24,5.4,-20.17,3,4,W);
  for(const x of [-31.66,-26.07,-20.27]){
    pier(x,0,-23.19,.44,6,'timber');
    prop('lantern',x,2.04,-23.64,N);
  }
  prop('hanging',-33.3,4.42,-19.53,0,1,{chain:10.317});
  prop('lantern',-17.24,2.07,-24.18,W);
  furniture('barrel',-35.14,0,-26.93,0,.63,.63,.94);
  furniture('crate',-35.02,0,-25.98,.24,.81,.81,.81);
  event('chain',-27.56,4,-22);
  event('wind',-32.55,7,-24);

  zone('belfry','鐘楼',[-36,-29,-11,-17,6,16],'tower');
  floor(-36,-29,-17,-23.19,6,'wood');
  floor(-20.24,-23.19,-11,-17,6,'wood');
  floor(-17,-23.98,-11,-23.19,6,'wood');
  rail(-36,-23.23,-20.2,-23.23,6,'wood');
  rail(-20.2,-23.19,-20.2,-21.5,6,'wood');
  rail(-20.2,-18.84,-20.2,-17,6,'wood');
  across(-17,-29,-17,5.92,15.4,[{...arch(-20.24,2.9,'westLoft'),y:6}]);
  along(-17,-36,-31,5.84,15.4,[windowBay(-33.45,2.6,6.9,4.84)]);
  along(-17,-17,-11,5.92,11.45,[windowBay(-13.82,2.2,6.97,2.2)]);
  along(-23.98,-17,-11,5.92,11.45,[windowBay(-13.79,2.08,6.97,2.2)]);
  ceiling(-17,-24,-11,-17,11.35);
  ceiling(-36,-29,-17,-17,15.33,'wood');
  prop('bell',-27.01,11.39,-25.7,0,1.37,{moving:'bell'});
  prop('bellworks',-27.01,6,-25.7);
  post(-25.84,6,-24.97,.048,5.26,{kind:'rope',opaque:false});
  site('bell','rope',-25.84,7.3,-24.97);
  shard(1,0,-33.9,6,-25.87,E);
  prop('candles',-32.39,6,-23.91);
  prop('candlestand',-28.87,6,-24.09);
  prop('lantern',-17.23,8,-22.6,W);
  prop('hanging',-14.03,9.31,-20.6,0,1,{chain:1.84});
  event('bell',-27.01,10,-25.7);

  zone('confession','告解室',[-36,19,-17,31,0,6]);
  floor(-36,19,-17,31);
  ceiling(-36,19,-17,31,5.79);
  along(31,-36,-17,0,5.91,[-33.4,-27.2,-21.42].map(x=>windowBay(x,2,1.96,2.1)));
  across(-36,19,31,0,5.91,[],.56);
  for(const x of [-32.76,-28.84,-24.92,-21]){
    prop('booth',x,0,25.59,N);
    box(x,0,26.71,2.94,2.9,.17,0,{kind:'panel'});
    for(const s of [-1,1])box(x+s*1.39,0,25.54,.16,2.9,2.35,0,{kind:'panel'});
    box(x,0,25.53,.15,1.16,2.24,0,{kind:'panel'});
    box(x,1.16,25.53,.12,1.65,2.24,0,{kind:'screen',opaque:false});
    prop('curtain',x+.72,0,24.37,N,1,{width:1.23,height:2.49});
    box(x+.72,0,24.37,1.23,2.44,.07,0,{kind:'velvet'});
    prop('lantern',x,1.89,26.84,S);
    event('curtain',x+.72,1.25,24.33);
  }
  rug(-26.55,0,22.01,15.9,1.8);
  shard(0,2,-34.1,0,29.15,N);
  prop('hanging',-25.11,3.65,22.25,0,1,{chain:2});
  prop('candlestand',-34.83,0,23.33);
  prop('candlestand',-18.32,0,27.61);
  prop('candles',-29.13,0,26.97);
  note('confession','告解の断片','扉を閉じるたび、反対側の席が軋んだ。',-25.6,.042,25.82,.24);
  event('creak',-29.12,0,26.84);
}
