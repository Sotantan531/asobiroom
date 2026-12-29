import {cryptMemorials} from './memorial.js';
import {crossing,vent,burial} from './moon.js';
import {arch,door,grille,windowBay,E,W,S,N} from './plan.js';

export function catacombs(b) {
  const {m,zone,floor,ceiling,along,across,rail,ramp,box,post,portal,prop,pier,arcade,
    rug,pool,shard,site,event,plaque,note,furniture,bench}=b;
  zone('cellar','地下倉庫',[22,6,34,24,-4,0],'crypt');
  floor(22,6,34,24,-4,'wet');
  along(24,-7,34,-4,0,[],.54,'damp');
  across(34,6,24,-4,0,[],.55,'damp');
  along(6,22,34,-4,0,[],.42,'damp');
  across(22,6,24,-4,0,[door(10.32,'freight','works',null,1.98,2.54),arch(20.49,2.96,'works',2.54,1.15)],.46,'damp');
  for(const [x,z] of [[23.51,13.23],[24.51,13.28],[25.42,13.33],[26.34,13.19],[27.24,13.34],
    [28.25,13.24],[29.19,13.46],[23.83,18],[25.04,18],[27.2,19.76],[28.14,19.7],[33,22.89],[32.97,21.95]]){
    const h=x<26||x>32?2:1;
    box(x,-4,z,.82,.82*h,.82,.045,{kind:'crate'});
    for(let j=0;j<h;j++)prop('crate',x,-4+.807*j,z,j*.09);
  }
  for(let j=0;j<4;j++)furniture('crate',33.22,-4,12.52+.88*j,0,.82,.82,.82);
  for(const z of [8,8.77,9.56,10.3,11.01,11.75])furniture('barrel',27,-4,z,0,.68,.68,.95);
  for(const z of [9.26,16.53,22.07])pier(29.48,-4,z,.35,2.28,'timber');
  prop('cart',25.3,-4,15.89,S);
  box(25.3,-4,15.89,2.04,1.05,1.09,0,{kind:'cart'});
  prop('cloth',24.052,-2.383,13.249,0,1.39);
  prop('lantern',33.69,-2.42,10.68,W);
  prop('lantern',22.27,-2.32,14.86,E);
  prop('lantern',25.16,-2.31,23.68,N);
  prop('hanging',25.29,-1.11,9.46,0,1,{chain:.72});
  prop('hanging',28.92,-1.11,17.11,0,1,{chain:.72});
  plaque(28.36,-2.5,6.23,S,'歯車室　←','MACHINA');
  event('creak',24.68,-4,12.61);
  event('drip',30.95,-4,10.47);
  pool(31.86,-4,10.27,3.51,2.71);
  zone('works','歯車室',[11,6,22,24,-4,0],'crypt');
  floor(11,6,22,24,-4);
  along(6,11,22,-4,0,[],.42,'damp');
  across(11,4,24,-4,0,[grille(15,2.74,'portcullis','ossuary','lever',2.72),
    windowBay(9.28,2.57,-3.72,2.34,.72,'grille')],.44,'damp');
  for (const z of [11.43,18.41]){
    for(const x of [14.14,18.91]){
      pier(x,-4,z,.39,2.42,'timber');
      prop('lantern',x,-2.23,z+(z<14?-.37:.37),z<14?N:S);
    }
    arcade(14.14,z,18.91,z,-1.63,1.22,.14,'timber');
  }
  // Protected sconces fixed into the side stiles, out of the teeth.
  for(const s of [-1,1]){
    prop('lantern',16.49+s*2.816,-2.07,12.97,S,.82);
    prop('lantern',16.51+s*2.478,-2.197,21.508,N,.82);
  }
  prop('gears',16.49,-4,12.43,S,1,{moving:'mill'});
  box(16.49,-4,12.43,5.97,3.56,1.53,0,{kind:'mill'});
  prop('gears',16.51,-4,21.99,N,.88,{moving:'mill'});
  box(16.51,-4,21.99,5.52,3.48,1.38,0,{kind:'mill'});
  prop('lantern',11.24,-2.33,18.4,E);
  prop('hanging',16.64,-1.11,15.84,0,1,{chain:.76});
  prop('candles',15.46,-4,13.62);
  prop('candles',17.85,-4,13.64);
  // Reserve the handle's sweep above the low step. Sight can pass
  // above the iron plate and between the opposing bearing cheeks.
  box(16.69,-4,13.315,1.221,1.431,.236,0,{kind:'winch',opaque:false});
  box(16.69,-4,13.737,1.221,.296,.608,0,{kind:'winchFoot',opaque:false});
  box(16.69,-4,13.616,1.166,.269,.813,0,{kind:'optical',solid:false,source:'winch'});
  box(16.69,-3.713,13.049,.997,1.106,.124,0,{kind:'optical',solid:false,source:'winch'});
  site('lever','winch',16.49,-2.92,13.46);
  plaque(11.244,-2.54,17.32,E,'納骨堂','OSSUARIUM');
  event('machine',16.42,-2,21.89);
  event('chain',17.53,-2,12.73);
  note('winchLog','巻上機の記録','地上の鍵は院長に。予備の歯車は禁書庫へ。',18.07,-3.94,13.93,.2);

  zone('ossuary','地下納骨堂',[-7,-8,11,24,-4,0],'crypt');
  floor(-7,12,11,24,-4,'wet');
  floor(-7,-8,4,12,-4,'wet');
  floor(4,4,5.14,12,-4,'wet');
  floor(8.82,4,11,12,-4,'wet');
  ramp(6.98,-6,4,6.98,-4,12,3.68,'stone','both',14);
  portal('chapel',6.98,-6,4,3.68,3.26);
  rail(5.13,4,5.13,12,-4,'stone',.57);
  rail(8.83,4,8.83,12,-4,'stone',.67);
  box(4.57,-6,8,1.14,1.76,8,0,{kind:'retaining'});
  box(9.91,-6,8,2.18,1.76,8,0,{kind:'retaining'});
  prop('lantern',5.278,-4.525,5.82,E,.811);
  prop('lantern',8.68,-4.00,7.88,W,.828);
  along(4,4,11,-6,0,[arch(6.98,3.68,'chapel',2.22,1.24)],.41,'damp');
  across(-7,-8,24,-4,0,[grille(2.41,2.73,'ossuaryWest','undercroft','lever',2.72)],.48,'damp');
  across(4,-8,4,-6,0,[{...arch(-3.64,2.65,'chapel',2.44,1.19),y:-4}],.42,'damp');
  along(-8,-7,4,-4,0,[grille(-4.38,2.68,'return','undercroft','altar',2.67),
    windowBay(1.38,2.48,-3.08,1.92,.84,'grille')],.44,'damp');
  for (const x of [-3.48,4.3,9.25]){
    for(const z of [6.08,11.71,17.35,22.97]){
      const r=x===4.3?.51:x===9.25?.36:.41;
      pier(x,-4,z,r,2.31,'crypt');
      if(z<22)arcade(x,z,x,z+5.62,-1.76,1.37,.149,'crypt');
      if(x===4.3)arcade(-3.48,z,x,z,-1.76,1.37,.151,'crypt');
      if(x===9.25)arcade(4.3,z,x,z,-1.76,1.37,.151,'crypt');
    }
  }
  for(const z of [-6.01,-.09]){
    pier(-3.48,-4,z,.419,2.31,'crypt');
    pier(3.59,-4,z,.41,2.31,'crypt');
    arcade(-3.48,z,3.59,z,-1.76,1.37,.151,'crypt');
  }
  for(const [x,z,rot] of [[2.35,13.57,E],[-1.08,20.3,N],[-5.61,9.36,0],[1.52,-4.83,E],
    [-1.48,2.64,S],[7.91,21.36,E],[1.273,3.05,E]]){
    furniture('tomb',x,-4,z,rot,1.02,2.45,1.04);
    prop('candles',x-.74,-4,z+.94);
  }
  for(const [x,z,a] of [[.685,13.79,.83],[-5.7,13.74,1.55],[.98,8.72,-1.24],[-5.66,-1.96,1.19],[-5.84,18.23,.87]]){
    prop('skull',x,-3.998,z,a,.94);
    prop('bone',x+.141,-3.995,z+.109,a+.61,.89);
    prop('bone',x-.158,-3.992,z+.122,a-1.18,.74);
  }
  for(const z of [-5.33,-1.61,6.57,10.38,14.14,17.98,21.83]){
    prop('bones',-6.73,-4,z,E);
    box(-6.48,-4,z,.53,2.93,3.47,0,{kind:'bones'});
    prop('lantern',-6.23,-2.21,z+1.56,E);
  }
  // Double-sided charnel screens divide the burial ambulatory. Both
  // ends are open. You can watch the upper aisle OR the stair in a fork.
  for(const z of [6.498,9.97]){
    box(.13,-4,z,1.074,2.93,3.47,0,{kind:'bones'});
    for(const s of [-1,1]){
      prop('bones',.13+s*.009,-4,z,s>0?E:W);
      prop('lantern',.13+s*.548,-2.18,z+1.651,s>0?E:W,.942);
    }
  }
  // A continuous marble spine seals the hairline seam between the four
  // separately carved racks. Both their edges and the coping are visible.
  box(.13,-4,8.234,.164,2.944,7.031,0,{kind:'spine',solid:false});
  // A pair of memorial niches close the free ends of the screen.
  prop('lantern',.13,-2.19,11.801,S,.782);
  prop('candles',.394,-4,11.979,S,.83);
  prop('skull',.13,-2.954,11.85,.218,.949);
  prop('skull',.13,-2.954,4.617,N-.41,.936);
  // The grille is at the very top of an angled light shaft. It lights the
  // landing without cutting through the walkable floor above.
  prop('well',burial.x,burial.y,burial.z,N);
  prop('lantern',4.802,-2.42,11.71,E,.91);
  prop('candles',3.594,-4,14.121,S,1.051);
  prop('candle',3.441,-3.28,13.888,S,.927);
  prop('candles',3.92,-4,12.18,S,.887);
  prop('candles',8.81,-4,12.09,S,1.03);
  for(const [x,z,rot] of [[-3.03,11.71,E],[-3.02,6.08,E],[-3.04,-.09,E],[3.14,-.09,W],[8.88,6.08,W],
    [10.69,12.54,W],[4.3,17.84,S],[4.31,22.39,N]]){
    prop('lantern',x,-2.35,z,rot);
  }
  prop('hanging',-.18,-1.175,-4.61,S,.95,{chain:.705});
  pool(2.11,-4,13.8,4.84,3.07);
  pool(-2.84,-4,-.63,4.25,4.8);
  pool(7.01,-4,14.57,4.08,3.74);
  shard(4,0,.05,-4,18.71,N);
  shard(4,1,-4.94,-4,-5.76);
  plaque(10.756,-2.6,17.11,W,'歯車室','MACHINA');
  event('drip',7.07,-4,13.85);
  event('pebble',1.74,-1.1,6.77);
  event('tremor',-2.13,-4,19.7);

  zone('chapel','地下礼拝堂',[4,-8,17,4,-6,-1.8],'crypt');
  floor(4,-8,17,4,-6,'wet');
  // The returning stair reaches the higher burial walk. Give it a raised
  // soffit all the way up to the arched doorway into the ossuary.
  ceiling(4,-8,7,4,-.31,'damp');
  ceiling(7,-8,17,4,-1.94,'damp');
  across(7,-8,4,-1.94,-.25,[],.31,'damp');
  along(-8,4,7,-1.84,-.25,[],.52,'damp');
  across(17,-8,4,-6,-1.84,[],.54,'damp');
  along(-8,4,17,-6,-1.84,[],.54,'damp');
  along(4,11,17,-6,-1.84,[],.48,'damp');
  // A second stair in the opposite direction joins the high burial aisle.
  // The wall between the levels occupies the foot of the retaining bank.
  floor(4,-5.23,6.49,-2.24,-4);
  box(5.245,-6,-4.10,2.49,1.76,3.72,0,{kind:'retaining'});
  box(7.19,-6,-7.49,3.8,1.18,.81,0,{kind:'retaining'});
  ramp(5.245,-6,2.66,5.245,-4,-2.24,2.49,'stone','both',12);
  rail(6.46,-5.21,6.46,-2.27,-4);
  rail(4,-5.21,6.46,-5.21,-4);
  prop('lantern',4.25,-2.38,-1.73,E);
  for(const z of [-3.54,-1.32,.92]){
    bench(11.52,-6,z,N,.71);
    pier(8.8,-6,z,.264,2.57,'crypt');
  }
  furniture('altar',7.19,-6,-6.49,0,3.8,1.34,1.18);
  prop('cross',7.19,-4.92,-6.47);
  for(const x of [5.69,6.24,8.09,8.68])prop('candles',x,-4.82,-6.48);
  prop('hanging',10.8,-3.149,-4.7,S,.95,{chain:1.199});
  prop('lantern',4.26,-4.36,.02,E);
  prop('lantern',5.16,-4.27,3.68,N);
  prop('lantern',16.68,-4.28,-3.56,W);
  rug(7,-6,-.7,1.99,9.31);
  shard(4,2,14.93,-6,-6.67);
  note('epitaph','十字架の裏書き','あれは祈っているのではない。目を伏せた者を数えている。',7.67,-4.76,-6.033);
  event('tremor',12.14,-6,-3.11);

  zone('undercroft','聖遺物庫と地下回廊',[-36,-25,13,6,-4,0],'crypt');
  floor(-36,-1,-7,5,-4,'wet');
  floor(-25,-8,-15,-1,-4);
  floor(-7,-25,4,-8,-4);
  along(-1,-36,-25,-4,0,[],.46,'damp');
  along(-1,-25,-15,-4,0,[arch(-23,2.65,null,2.39,1.07),arch(-17,2.67,null,2.39,1.07)],.43,'damp');
  along(-1,-15,-7,-4,0,[],.46,'damp');
  along(5,-36,-7,-4,0,[arch(-33.5,2.8,'cloister',2.53,1.09)],.44,'damp');
  across(-36,-1,5,-4,0,[],.46,'damp');
  for(const x of [-25,-15])across(x,-8,-1,-4,0,[],.43,'damp');
  along(-8,-25,-15,-4,0,[],.46,'damp');
  for(const x of [-33.48,-27.69,-21.86,-16.01,-10.14]){
    pier(x,-4,-.61,.358,2.32,'crypt');
    arcade(x,-.61,x,4.58,-1.72,1.34,.128,'crypt');
    prop('lantern',x,-2.26,-.246,S);
  }
  // Low offerings mark the memorial wall on the long way back to the
  // portcullis. The darkest break is opposite the two reliquary arches.
  for(const [x,k] of [[-30.24,.947],[-25.647,.806],[-13.951,.911],[-8.21,.763]]){
    prop('candles',x,-3.996,4.43,N+x*.04,k);
    prop('drippings',x+.074,-3.998,4.321,N,k);
  }
  prop('candle',-29.856,-3.998,4.483,N,.874);
  prop('skull',-13.605,-3.998,4.386,N+.69,.98);
  prop('bone',-13.487,-3.997,4.2,.949,.946);
  prop('bone',-13.609,-3.997,4.16,-.145,1.07);
  for (const x of [-23.28,-19.93,-16.79]){
    // Keep a continuous pursuit lane behind all three plinths even with
    // the projecting base and clustered shafts of the memorial wall.
    furniture('pedestal',x,-4,-6.016,S,.97,.97,.63);
    prop('urn',x,-3.36,-6.016);
    prop('candles',x+.38,-4,-5.306);
  }
  across(-7,-25,-8,-4,0,[],.48,'damp');
  // The old funeral procession used the east gallery below the apse.
  // Its grille opens to the escape fork only after the sealing wheel turns.
  across(4,-25,-8,-4,0,[arch(-12.93,2.9,null,2.46,1.14)],.48,'damp');
  floor(4,-15.78,13,-10.18,-4,'wet');
  for(const z of [-15.78,-10.18])along(z,4,13,-4,0,[],.46,'damp');
  for(const [z,d] of [[-15.34,1],[-10.62,-1]]){
    pier(8.5,-4,z,.36,2.37,'crypt');
    prop('lantern',8.5,-2.27,z+d*.35,d===1?S:N);
    prop('candles',8.5+d*.62,-4,z+d*.45,d===1?S:N);
  }
  arcade(8.5,-15.34,8.5,-10.62,-1.72,1.3,.128,'crypt');
  furniture('tomb',5.796,-4,-14.77,E,1.02,2.45,1.04);
  prop('candles',6.714,-4,-13.912,S,.83);
  furniture('tomb',11.112,-4,-11.1,W,1.02,2.45,1.04);
  prop('candles',11.97,-4,-11.988,N,.9);
  prop('lantern',12.7,-2.29,-15.16,W);
  pool(8.41,-4,-12.99,4.71,2.36);
  event('chain',12.67,-2.67,-12.87);
  for(const z of [-21.11,-16.46,-11.54]){
    pier(-2,-4,z,.43,2.33,'crypt');
    prop('lantern',-2.43,-2.31,z,W);
    prop('lantern',3.74,-2.25,z>-12?-9.68:z+.37,W);
  }
  prop('hanging',-19.9,-1.12,-4.11,S,1,{chain:.75});
  event('pebble',-22.5,-1.04,-4.21);
  event('drip',-3.12,-4,-12.21);
  pool(-30.06,-4,2.13,3.6,2.61);
  pool(-3.12,-4,-12.21,4.09,3.4);
  cryptMemorials(b);
  finalPassage(b);
}

function finalPassage(b) {
  const {zone,floor,along,across,ramp,gate,box,rail,portal,prop,pier,arcade,pool,site,event,plaque,note}=b;
  zone('seal','封印室',[-9,-34,9,-16,-4,0],'crypt');
  // The bearing stair goes all the way from the original mensa to the vault.
  ramp(0,-4,-25,0,.6,-16.24,2.76,'stone','none',26);
  for(const x of [-1.62,1.62]){
    // Step the retaining courses under the apse's floor slab.
    box(x,-4,-20.136,.48,4.55,7.722,0,{kind:'wellSide'});
    box(x,-4,-24.521,.48,3.821,1.048,0,{kind:'wellSide'});
    prop('lantern',x*.824,-.03,-21.28,x<0?E:W,.81);
  }
  for(const s of [-1,1])rail(s*1.51,-20.8,s*1.51,-19.76,.6,'stone',.94);
  // Stone lintel under the blind arcade. Keep its underside in the
  // lower room, continuously visible even beyond the altar portal.
  box(0,.484,-22.259,3.014,.121,3.458,0,{kind:'wellEnd'});
  box(0,-1.44,-15.88,3.28,2.04,.24,0,{kind:'wellEnd'});
  floor(-9,-34,9,-25,-4,'stone');
  along(-25,-9,9,-4,0,[grille(-4.39,2.68,'refuge','undercroft','altar',2.72),
    arch(0,2.76,'altar',2.54,1.096)],.47,'damp');
  along(-34,-9,9,-4,0,[],.54,'damp');
  across(-9,-34,-25,-4,0,[],.51,'damp');
  across(9,-34,-25,-4,0,[grille(-29.48,3.02,'escapeGate','escape','dial',2.73)],.52,'damp');
  for(const x of [-5.46,-2.85,2.85,5.46]){
    pier(x,-4,-28.33,.446,2.47,'crypt');
    prop('candles',x,-4,-27.78);
    prop('lantern',x,-2.22,-28.78,N);
  }
  site('dial','wheel',0,-2.55,-32.83);
  box(0,-4,-33.39,3.42,3.06,.9,0,{kind:'dial'});
  prop('wheel',0,-2.55,-33.03);
  for(const s of [-1,1]){
    prop('lantern',s*1.559,-2.16,-32.879,S,.824,s>0?{shutter:.02}:{});
    prop('candles',s*1.296,-4,-32.414,S,1.065);
  }
  for(const x of [-4.54,4.54]){
    prop('gears',x,-4,-32.86,0,.88,{moving:'seal'});
    box(x,-4,-32.86,5.32,3.2,1.42,0,{kind:'mill'});
    prop('lantern',x+Math.sign(x)*2.443,-2.18,-32.45,S,1,x>0?{shutter:.37}:{});
  }
  prop('lantern',8.71,-2.36,-31.57,W,1,{shutter:.69});
  prop('lantern',-8.71,-2.36,-31.57,E);
  event('dust',0,-.35,-30.41);
  event('chain',5.4,-1.8,-30.81);

  zone('escape','脱出通路',[9,-33,34,6,-4,0],'crypt');
  floor(9,-33,34,-26,-4,'wet');
  floor(13,-26,20,-14,-4,'wet');
  floor(28,-26,34,-14,-4,'wet');
  floor(20,-20,28,-16,-4);
  floor(13,-14,34,-9,-4,'wet');
  floor(21,-9,27,5.63,-4,'wet');
  along(-33,9,34,-4,0,[],.52,'damp');
  across(34,-33,-9,-4,0,[],.54,'damp');
  across(13,-26,-9,-4,0,[grille(-12.93,2.93,'postern','undercroft','dial',2.7)],.54,'damp');
  along(-26,9,13,-4,0,[],.5,'damp');
  along(-26,20,28,-4,0,[],.5,'damp');
  along(-14,20,28,-4,0,[],.52,'damp');
  // The cross-passage goes around the central rock. The two short
  // flanks prevent the passage from opening into an unexcavated void.
  for(const z of [-20,-16])along(z,20,28,-4,0,[],.46,'damp');
  for(const x of [20,28])across(x,-26,-14,-4,0,[arch(-18,3.73,null,2.32,1.37)],.46,'damp');
  along(-9,13,34,-4,0,[arch(24,4.24,null,2.34,1.34)],.46,'damp');
  across(21,-9,5.63,-4,0,[{...windowBay(vent.z,vent.w,vent.y,vent.h,vent.rise,'grille'),lightwell:true}],.52,'damp');
  across(27,-9,5.63,-4,0,[],.52,'damp');
  along(5.63,21,27,-4,0,[],.26,'damp');
  gate('lastDoor','dial',24,-4,-2.1,5.72,3.65,.34,0,'exit');
  prop('finale',24,-4,-2.1);
  site('exit','beyond',24,-3.12,3.86);
  for(const x of [13.35,18.24,24.43,30.14]){
    pier(x,-4,-29.63,.43,2.36,'crypt');
    prop('lantern',x,-2.19,-29.21,S);
  }
  for(const z of [-24.22,-19.73,-15.26,-10.76]){
    for(const x of [16.43,31.27]){
      pier(x,-4,z,.455,2.27,'crypt');
      prop('lantern',x,-2.26,z-.48,N);
      if(z<-11)arcade(x,z,x,z+4.48,-1.75,1.35,.137,'crypt');
    }
  }
  for(const x of [15.12,19.25,28.66,32.46]){
    prop('hanging',x,-1.012,-11.53,0,1.12,{chain:.632});
  }
  for(const x of [21.35,26.65]){
    prop('lantern',x,-2.19,-3.78,x<24?E:W);
    prop('lantern',x,-2.19,2.47,x<24?E:W);
  }
  prop('hanging',24,-.978,-18,0,1.22,{chain:.688});
  plaque(16.25,-2.32,-32.72,S,'南の鉄門　↓','PORTA');
  prop('well',crossing.x,crossing.y,crossing.z,E);
  event('drip',crossing.x,-4,crossing.z);
  pool(crossing.x+.34,-4,crossing.z,3.9,2.63);
  pool(24,-4,-11.4,5.44,2.69);
  pool(24.91,-4,vent.z+.51,3.38,2.71);
  event('chain',24,-2.4,-2.15);
}
