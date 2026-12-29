import {reading} from './moon.js';
import {abbatialScreens} from './memorial.js';
import {arch,door,windowBay,E,W,S,N,PI} from './plan.js';

// Rigid ladder with rolling feet. Keep the movement volume separate from
// the actual 14 treads and two inclined side stiles seen through the gaps.
// All four sections have their rail fixed to the shelf face.
function rollingLadder(b,face,y,z,rot,k){
  const sign=Math.sin(rot),x=face+sign*.638*k;
  const h=4.72*k;
  const {prop,box}=b;
  prop('ladder',x,y,z,rot,k,{height:h});
  box(x,y,z,.76*k,h,1.22*k,rot,{kind:'ladder',opaque:false});
  const timber=(u,v,w,a,d,t)=>box(x+sign*k*w,y+v*k,z-sign*k*u,a*k,d*k,t*k,rot,
    {kind:'rung',solid:false});
  for(let j=0;j<14;j++){
    const t=(j+.832)/14.44;
    timber(0,.061+4.583*t,.53-1.06*t,.65,.041,.129);
  }
  for(const side of [-1,1]){
    for(let i=0;i<24;i++){
      const t=(i+.5)/24;
      timber(.331*side,.081+4.583*i/24,.53-1.06*t,.066,4.583/24,.059);
    }
  }
}

function writingDesk(b,x,y,z,rot=0,reading=false) {
  const {prop,furniture,event}=b;
  const c=Math.cos(rot),s=Math.sin(rot);
  const place=(id,u,v,h=y+.801,a=0,scale=1)=>prop(id,x+u*c+v*s,h,z+v*c-u*s,rot+a,scale);
  furniture('desk',x,y,z,rot,1.8,.86,.8);
  furniture('chair',x+s*.83,y,z+c*.83,rot+PI+.24,.53,.56,1.15);
  // Keep the ink, loose leaves, and the moving page in separate areas.
  // The southern desk faces the aisle. Present the quill to both approaches.
  if(reading){
    place('bookpile',.471,-.076,y+.8007,-.126);
    place('quill',.393,.213,y+.8006,z>0?-.955:-.316,1.105);
    place('paper',-.199,-.192,y+.8004,.03,.785);
    const p=place('openbook',.022,.078,y+.8006,.092);
    event('page',p.x,p.y+.055,p.z);
    place('book',-.428,.101,y+.8008,.246,.869);
    place('tablelight',-.716,-.198,y+.799,.727);
    place('waxspill',-.667,-.432,y+.792,PI,.881);
  }else{
    place('bookpile',-.559,-.102);
    place('quill',.532,.118,y+.801,-.24);
    place('paper',.599,-.145,y+.801,.124,.82);
    place('tablelight',-.726,.216,y+.798,.18);
    place('waxspill',-.657,.432,y+.792);
  }
}

export function abbey(b) {
  const {m,zone,floor,ceiling,along,across,rail,ramp,box,post,portal,prop,pier,arcade,
    rug,pool,shard,site,event,plaque,note,furniture,stack}=b;
  zone('east','東回廊',[11,-24,16,19,0,11]);
  floor(11,-24,16,19);
  along(-24,11,16,0,5.92,[arch(13.5,2.93,'apse')]);
  ceiling(11,-24,16,-15.58,5.68);
  ceiling(11,-15.58,16,-5.1,11);
  ceiling(11,-.9,16,19,5.68);
  across(16,-29,-19,0,6,[{...door(-26.43,'forbidden','archive','key'),from:'apse'},windowBay(-21.59,2.37,1.33,2.27,1.33,'grille')]);
  across(16,-19,7,0,5.92,[arch(-16.68,2.76,'library',3),windowBay(-11.95,2.33,1.15,2.7),
    windowBay(-7.82,2.33,1.15,2.7),windowBay(-2.67,2.33,1.15,2.7),arch(4.14,2.75,'library')]);
  across(16,7,19,0,6,[door(9.51,'table','refectory'),arch(16.36,2.95,'refectory')]);
  across(16,-15.58,-5.1,5.92,11,[windowBay(-10.26,3.15,6.49,2.63)]);
  along(-15.58,11,16,5.68,11);
  along(-.9,11,16,5.68,11);
  for(const z of [-23.62,-19.41,-14.96,-9.41,-5.13,-.64,5.87,11.53,18.59]){
    prop('lantern',15.72,1.85,z===-14.96?-14.498:z===5.87?6.433:z-.57,W);
    if(z<-15||z>-.2){
      pier(15.62,0,z,.354,3.06,'respond');
      pier(11.34,0,z,.37,3.06,'respond');
      arcade(11.34,z,15.62,z,3.02,2.46,.14);
    }
  }
  ramp(12.81,0,-15.38,12.81,6,-5.1,2.53);
  portal('reading',12.81,4.67,-5.1,2.56,5.22);
  event('wind',12.4,2.8,8.79);
  plaque(15.346,1.62,-19.41,W,'図書室　／　院長室 ↑','BIBLIOTHECA');
  plaque(15.776,1.62,12.96,W,'食堂　／　厨房','REFECTORIUM');

  zone('library','修道院図書室',[16,-19,34,7,0,13.9],'nave');
  floor(19,-19,34,7,0);
  floor(16,-19,19,-14.95);
  floor(16,1.5,19,7);
  // A narrow, open light well separates the library glazing and the east walk.
  const [lower,tall,north]=reading.panes.map(p=>windowBay(p.z,p.w,reading.sill,p.h,p.rise));
  across(19,-14.95,-5.1,0,13.38,[north,tall]);
  across(19,-5.1,1.5,0,5.75,[lower]);
  across(19,-5.1,1.5,5.75,13.38,[{...arch(-3,3.49,null,2.98),y:6}]);
  along(-14.95,16,19,0,12.43);
  along(1.5,16,19,0,12.43);
  across(16,-.9,1.5,5.92,12.43);
  across(34,-19,7,0,13.67,[-15.77,-6.24,3.58].map(t=>windowBay(t,3.22,2.38,7,2.12)),.49);
  along(-19,16,34,0,5.85,[door(21.48,'stacks','archive','key'),door(30.87,'script','scriptorium')]);
  along(7,16,34,0,5.87,[door(23.21,'readingHall','refectory'),arch(30.53,2.54,'kitchen')]);
  portal('reading',26.5,5.98,-6.15,9,6.3);
  for(const x of [22.07,30.86]){
    for(let i=0;i<=4;i++){
      const z=-14+i*4.25;
      pier(x,0,z,.382,9.21,'library');
      if(i)arcade(x,z-4.25,x,z,3.75,1.92,.136,'oak');
      if(i===0||i===4)arcade(22.07,z,30.86,z,3.18,2.52,.16,'oak');
    }
  }
  for(const z of [-14.88,-9.4,-4.03,1.38]){
    pier(19.45,0,z,.44,8.6,'leaf');
    if(z<1.37)arcade(19.45,z,19.45,z+5.37,8.57,2.61);
  }
  for (const z of [-10.16,-4.04,.24]){
    stack(29.04,0,z,3.2,3.08,W,7,true);
    stack(33.48,0,z+.54,3.08,5.54,W,12);
  }
  for(const z of [-10.16,-4.04,.24]){
    // Groups of candles on the lip of the end panels.
    prop('candles',28.953,3.08,z+1.26,.14,.991);
    prop('lantern',28.524,1.962,z+1.575,W,.74);
    prop('candles',28.65,0,z+1.773,-.38,.799);
  }
  prop('candles',21.12,1.21,-1.457,E,.746);
  prop('candles',22.69,0,-5.31,.63,1.183);
  prop('candles',27.91,0,-8.37,-.319,1.104);
  prop('candlestand',24.08,0,-11.073,E,.989);
  for(const z of [-11.91,-6.28])stack(21.1,0,z,3.54,4.75,E,11,true);
  // A waist-high catalogue cabinet leaves the western light well visible.
  stack(21.1,0,-.38,3.54,1.212,E,2,true);
  prop('armillary',21.08,1.21,-1.77,E,.932);
  prop('bookpile',21.09,1.21,-.91,E+.076);
  prop('hourglass',21.27,1.21,.51,E);
  prop('paper',21.14,1.211,.87,.067);
  prop('book',21.06,1.21,1.15,.47);
  stack(25.17,0,-18.3,5.13,5.75,0,12);
  stack(32.14,0,-15.09,2.55,5.57,N,12,true);
  stack(26.66,0,6.41,4.57,5.75,N,12);
  // Place small articles in sight of the first open spread and the stair.
  writingDesk(b,23.11,0,1.63,E+.19,true);
  writingDesk(b,28.82,0,-18.18,.19,true);
  furniture('desk',30.19,0,4.85,W,1.8,.86,.8);
  prop('globe',30.2,.81,5.23);
  prop('hourglass',30.2,.81,4.4);
  prop('armillary',30.12,.81,4.79,S,.69);
  prop('bookpile',30.18,.81,5.57,0,.84);
  prop('candlestand',29.92,0,3.46);
  prop('candles',27.68,0,5.43);
  rollingLadder(b,21.55,0,-6.64,E,.975);
  rollingLadder(b,33.22,0,-10.65,W,1.11);
  rollingLadder(b,28.59,0,-3.33,W,.621);
  rug(25.64,0,-4.04,2.04,20.08);
  pool(23.716,0,-3.055,1.304,2.776);
  pool(27.502,0,-8.912,2.334,2.404);
  pool(27.693,0,-.036,1.293,1.103);
  for(const z of [-8.12,.14]){
    prop('chandelier',26.55,7.57,z,0,.91,{chain:5.15});
    prop('candlestand',22.81,0,z);
    prop('lantern',21.31,3.07,z<0?-7.961:-4.618,E,.68);
    event('chandelier',26.55,6.02,z);
  }
  for(const z of [-15.7,-7.46,.76,4.66])prop('lantern',33.73,1.86,z,W);
  prop('candlestand',28.42,0,-12.75);
  prop('hanging',17.48,3.25,4.2,0,.89,{chain:2.42});
  prop('hanging',17.48,3.25,-16.66,0,.89,{chain:2.42});
  for(const p of reading.panes)m.shafts.push({...p,room:'library',x:reading.wall,
    y:reading.sill+p.h*.5,depth:reading.run,fall:reading.fall,drift:reading.drift});
  event('book',28.51,2.23,-4.875);
  event('book',21.6,3.56,-7.418);
  event('rain',19.29,4.96,-1.54);
  event('creak',25.6,1,-11.1);
  shard(2,0,27.72,0,-.96,W);
  note('margin','修道士の書き込み','歯車を外し、読んではならない書物と並べておいた。',23.41,.048,2.72,-.42);
  // Start below the north balcony. The final tangent points across its lip.
  m.spirals.push({room:'library',x:25.63,z:-14,inner:.94,outer:2.85,start:-.64*PI,arc:1.64*PI,
    y1:0,y2:6,material:'wood',steps:36,thickness:.18});
  pier(25.63,0,-14,.78,5.68,'timber');
  prop('lantern',25.63,1.78,-13.35,S);
  zone('reading','閲覧回廊',[11,-19,34,7,6,13.9],'nave');
  floor(11,-5.1,22.07,-.9,6,'wood');
  rail(14.08,-5.1,19,-5.1,6,'wood');
  rail(11,-5.1,11.55,-5.1,6,'wood');
  rail(11,-.9,19,-.9,6,'wood');
  // Twin traceried openings at the end of the east stair. Their piers
  // land on the edge joists, just outside the line of the oak railing.
  for(const z of [-5.14,-.86]){
    for(const x of [16.218,18.78])pier(x,6,z,.209,2.923,'respond');
    arcade(16.218,z,18.78,z,8.923,1.724,.139,'open');
  }
  prop('vine',16.248,10.974,-5.802,E,.877);
  prop('vine',18.719,10.876,-5.695,W,.716);
  prop('vine',16.219,10.852,-.006,E,.863);
  prop('vine',18.248,9.112,-14.709,S,.83);
  // Keep the two surfaces disjoint at the sky bridge.
  floor(19,-14,22.07,-5.1,6,'wood');
  floor(19,-.9,22.07,3,6,'wood');
  floor(30.86,-14,34,3,6,'wood');
  floor(19,-19,34,-14,6,'wood');
  floor(19,3,34,7,6,'wood');
  rail(22.07,-14,22.07,3,6,'wood');
  rail(30.86,-14,30.86,3,6,'wood');
  rail(22.07,3,30.86,3,6,'wood');
  rail(22.07,-14,22.78,-14,6,'wood');
  rail(24.69,-14,30.86,-14,6,'wood');
  // High walk through the window bay rests on the bridge.
  across(19,-19,-14.95,5.75,13.59,[windowBay(-16.93,2.22,7.18,3.62,1.69)]);
  across(19,1.5,7,5.75,13.59,[windowBay(4.34,3.07,7.25,3.67,1.87)]);
  along(-19,16,34,5.84,13.62,[
    {...arch(21.46,2.5,'abbot',3.05),y:6},
    {at:30.78,w:2.2,y:6,h:3.9,rise:0,to:'abbot',id:'stairShelf',lock:'bookSwitch',
     type:'books',motion:{dx:-2.42,dy:0}},
  ]);
  along(7,16,34,5.84,13.6,[{...door(26.5,'dorm','cells'),y:6}]);
  stack(25.12,6,-18.43,4.48,4.48,0,10);
  stack(22.61,6,6.51,5.52,4.58,N,10);
  stack(30.64,6,6.5,5.5,4.53,N,10);
  for(const z of [-11.7,-2.65,1.05])stack(33.48,6,z,3.18,4.63,W,10);
  rollingLadder(b,33.22,6,-11.43,W,.949);
  prop('candlestand',26.84,6,-14.79);
  prop('candles',27.66,6,-14.17,S,.86);
  prop('candles',21.768,6,-10.387,S,.917);
  prop('candlestand',22.91,6,3.64);
  prop('candlestand',30.12,6,3.64);
  prop('lantern',19.71,8,-9.46,E);
  prop('lantern',15.42,8,-1.17,N);
  prop('lantern',23.22,8.13,-18.167);
  prop('lantern',33.73,8,-8.212,W);
  prop('lantern',31.98,8,-18.72);
  shard(2,1,32.62,6,-16.59);
  shard(2,2,31.89,6,1.67,N);
  site('secret','bookSwitch',29.28,7.32,-18.6,{label:'金の背表紙を引く'});
  event('book',33.11,8.7,-2.6);
  event('page',31.42,6.03,-9.17);
  event('creak',28.58,6,4.03);
  plaque(19.692,7.64,-18.704,S,'院長室','ABBAS',.788);
  // The label is bolted to the first fluted upright, clear of the books.
  plaque(29.265,7.63,6.126,N,'修道士の居室','DORMITORIUM');
  ceiling(11,-5.1,19,-.9,10.94,'wood');

  archive(b);
  kitchens(b);
}

function archive(b) {
  const {zone,floor,ceiling,across,along,rug,prop,stack,site,note,shard,event,plaque,furniture}=b;
  zone('archive','禁書庫',[16,-29,24.5,-19,0,6]);
  floor(16,-29,24.5,-19);
  along(-29,16,34,0,12,[19.45,24.93,30.17].flatMap(x=>[windowBay(x,1.93,1.61,2.44),windowBay(x+2.67,1.83,7.32,2.48)]));
  across(24.5,-29,-19,0,6,[door(-22.53,'ironKey','scriptorium','key')]);
  across(34,-29,-19,0,12,[windowBay(-24.23,3.35,1.43,2.42),windowBay(-20.79,2.32,7.14,2.72)]);
  for (const x of [18.47,21.83])stack(x,0,-23.98,4.3,3.65,W,8,true);
  stack(19.54,0,-19.54,1.61,4.74,N,10);
  stack(23.86,0,-25.72,3.4,4.43,W,10);
  prop('lantern',16.28,1.79,-20.053,E);
  prop('lantern',24.21,1.93,-23.82,W);
  prop('hanging',20.14,3.79,-24.41,0,1,{chain:1.73});
  furniture('reliquary',20.04,0,-27.81,0,.58,.58,.86);
  site('gear','cog',20.04,1.17,-27.81);
  prop('candles',19.4,0,-27.63);
  shard(3,2,23.26,0,-20.03,N);
  note('register','収容目録','区画 01　搬入三体。区画 11　搬入なし。',17.06,.046,-20.73,-.3);
  event('book',18.92,2.07,-24.78);
  zone('scriptorium','写字室',[24.5,-29,34,-19,0,6]);
  floor(24.5,-29,34,-19,0,'wood');
  writingDesk(b,27.31,0,-26.76,0,true);
  writingDesk(b,31.63,0,-23.27,N,true);
  stack(25.08,0,-26.16,3.73,4.23,E,10);
  rug(29.52,0,-23.72,1.62,8.84);
  prop('candlestand',32.28,0,-27.43);
  prop('lantern',33.72,2.12,-20.47,W);
  shard(3,0,26.36,0,-20.28,N);
  event('book',25.4,3.54,-26.91);
  zone('abbot','院長室',[11,-29,34,-19,6,12]);
  floor(16,-29,34,-19,6,'wood');
  ceiling(16,-29,34,-19,11.9,'wood');
  // Northern vestibule. A second way off the eastern high walk
  // bridges the ground-floor arcade, directly above its last vault.
  floor(11,-24,16,-19,6);
  along(-24,11,16,6,12);
  along(-19,11,16,6,12);
  ceiling(11,-24,16,-19,11.87);
  for(const x of [11.315,15.689])for(const z of [-23.736,-19.276])
    b.pier(x,6,z,.328,3.28,'respond');
  abbatialScreens(b);
  rug(13.5,6,-21.46,4.98,2.324);
  prop('hanging',13.5,9.42,-21.5,S,1.133,{chain:2.09});
  prop('candles',13.009,6,-23.361,S,1.22);
  prop('candles',14.21,6,-19.638,N,.991);
  prop('book',14.415,6.006,-23.331,W-.155,.971);
  prop('paper',14.147,6.005,-23.133,S+.561,.963);
  across(16,-29,-19,6,12,[{...arch(-21.46,2.56,null,3.13),y:6}]);
  across(24.5,-29,-19,6,12,[{...arch(-22.15,2.88,null,3),y:6}]);
  for(const x of [18.73,23.9,25.12,33.52])stack(x,6,-25.97,4.1,4.64,x===23.9||x>32?W:E,10);
  writingDesk(b,28.41,6,-24.71,S);
  prop('plan',28.43,6.7915,-24.682,.083);
  furniture('desk',30.218,6,-28.216,S,1.8,.86,.8);
  prop('scrolls',29.793,6.803,-28.271,S,.918);
  prop('quill',30.5,6.803,-28.163,-.35,.912);
  prop('paper',30.225,6.801,-28.03,-.14,.833);
  prop('book',30.256,6.807,-28.342,-.321,.86);
  prop('tablelight',30.952,6.803,-28.326,-.16,1.162);
  prop('waxspill',30.903,6.792,-27.779);
  prop('armillary',26.03,6.803,-26.68);
  prop('scrolls',26.01,6.803,-26.128,W,.874);
  prop('hourglass',26.164,6.803,-27.343,W-.29,1.19);
  prop('paper',25.974,6.803,-27.069,.321);
  prop('book',25.856,6.806,-27.296,.23,.86);
  furniture('desk',26.03,6,-26.68,W,1.8,.86,.8);
  site('key','abbotKey',28.46,6.88,-24.58,{label:'禁書庫の鍵'});
  note('sketch','院長の覚書','鐘の重りが上がれば、二つの門が同時に開く。',27.01,6.032,-24.44,.14);
  prop('hanging',29.15,9.42,-24.37,0,1,{chain:2.37});
  prop('hanging',21.16,9.53,-25.869,0,.929);
  prop('candle',26.298,6.802,-26.749,S,1.117);
  prop('lantern',16.2,8,-23.16,E);
  prop('lantern',24.216,8,-20.42,W);
  prop('lantern',33.72,8,-22.1,W);
  prop('candles',30.93,6,-27.21);
  rug(29,6,-23.91,4.87,7.98);
  event('page',28.42,6.84,-24.54);
  event('book',33.17,8,-25.74);
  plaque(24.276,7.78,-19.87,W,'院長室','ABBAS');
}

function kitchens(b) {
  const {zone,floor,ceiling,across,along,rug,prop,stack,note,shard,event,plaque,furniture,
    rail,ramp,box,portal}=b;
  zone('refectory','修道院食堂',[16,7,26,24,0,6]);
  floor(16,7,26,19);
  floor(17,19,26,24);
  along(24,17,26,0,6,[windowBay(20.37,2.96,1,2.33)]);
  across(26,7,24,0,6,[arch(10.26,2.96,'kitchen'),door(20.88,'service','kitchen')]);
  for(const z of [13.06,17.01]){
    furniture('table',21,0,z,W,3.8,1.2,.8);
    for(const x of [19.89,22.11])for(const off of [-1.28,0,1.28]){
      const s=x<21?1:-1;
      furniture('chair',x,0,z+off,s*E+.11,.53,.56,1.15);
      prop('plate',21-.38*s,.81,z+off);
      prop('goblet',21-.19*s,.81,z+off+.29);
    }
    prop('tablelight',21,.807,z-.65);
    prop('ewer',20.995,.802,z+.688,z<14?W+.192:E+.49,z<14?.983:1.139);
    if(z<14){
      prop('porringer',21.362,.803,z+.619,W+.21);
      prop('porringer',20.632,.803,z-.521,E-.673,.976);
    }else{
      prop('trencher',21,.802,z-.057,W,.831);
    }
    prop('chandelier',21,4.65,z,0,.72,{chain:1.02});
  }
  box(24.85,0,15.18,1.91,4.74,3.29,0,{kind:'hearth'});
  prop('hearth',25.78,0,15.18,W);
  furniture('credence',19.25,0,7.693,S,3.456,.763,.945);
  prop('tapestry',18.008,1.693,7.339,S,1.137);
  prop('tapestry',20.482,1.693,7.339,S,1.137);
  prop('tablelight',19.256,.946,7.506,S,.927);
  prop('ewer',18.326,.947,7.632,.967,1.292);
  prop('plate',18.713,.947,7.759,.191,1.113);
  prop('goblet',17.843,.947,7.827,.148,1.032);
  prop('goblet',18.032,.947,7.586,-.529,.921);
  prop('cloth',20.182,.945,8.0745,S,1,{hem:true});
  prop('porringer',19.768,.947,7.811,.482);
  prop('candles',20.693,.947,7.55,.215,.931);
  prop('lantern',25.76,1.83,22.62,W);
  prop('lantern',16.24,1.83,11.59,E);
  shard(3,1,23.46,0,22.57,N);
  event('creak',22.43,0,14.31);
  zone('kitchen','厨房',[26,7,34,24,-4,6]);
  floor(26,7,34,12);
  floor(26,12,29.96,20);
  floor(32.74,12,34,20);
  floor(26,20,34,24);
  ramp(31.35,-4,12,31.35,0,20,2.78);
  portal('cellar',31.35,-4,12,2.78,3.5);
  rail(29.97,12,29.97,20,0,'wood');
  rail(32.73,12,32.73,20,0,'wood');
  rail(29.97,12,32.73,12,0,'wood');
  across(34,7,24,0,12,[windowBay(10.7,2.63,1.49,2.61),windowBay(18.4,2.63,1.49,2.61)]);
  along(24,26,34,0,6);
  furniture('table',26.95,0,15.14,E,3.8,1.2,.8);
  prop('cauldron',26.94,.803,15.69);
  prop('trencher',26.997,.803,16.52,S-.061);
  prop('porringer',27.143,.803,13.791,S+.58);
  prop('ewer',26.691,.803,13.607,E+.23);
  prop('ironrail',26.194,2.501,15.421,E);
  // Mount this above the casks. Neither end protrudes past their existing
  // collision envelope. The carved brackets carry the weight of the shelves.
  prop('dresser',28.014,1.386,23.806,N);
  box(28.014,1.108,23.602,2.132,1.754,.394,N,{kind:'dresser'});
  box(26.4665,1.631,15.421,2.606,.979,.531,E,{kind:'ironrail',opaque:false});
  prop('plate',26.91,.807,14.79);
  prop('tablelight',27.247,.802,14.976,.07,.827);
  prop('lantern',26.217,2.07,17.589,E,.91);
  prop('goblet',26.9,.81,14.28);
  prop('hearth',33.74,0,9.96,W,.89);
  box(32.9,0,9.96,1.69,4.58,3.04,0,{kind:'hearth'});
  for(const x of [27.19,27.96,28.81,32.11])furniture('barrel',x,0,23.33,0,.65,.65,.94);
  furniture('wardrobe',28.15,0,7.64,S,1.48,.6,2.23);
  prop('lantern',31.57,1.91,23.78,N);
  prop('lantern',26.23,2,12.47,E);
  prop('hanging',29.01,3.44,10.21,0,1,{chain:2.26});
  prop('hanging',29.52,4.1,19.97,0,1,{chain:1.61});
  plaque(31.51,1.47,23.776,N,'地下倉庫　／　歯車室','MACHINA');
  event('drip',29.31,0,14.64);
  zone('cells','修道士の居住区',[16,7,34,31,6,12]);
  floor(16,7,34,19,6,'wood');
  floor(17,19,34,31,6,'wood');
  ceiling(16,7,34,19,11.85,'wood');
  ceiling(17,19,34,31,11.85,'wood');
  across(16,7,19,6,12,[windowBay(10.1,2.13,7.11,2.44),windowBay(15.92,2.13,7.11,2.44)]);
  across(34,24,31,6,12);
  along(31,17,34,6,12,[windowBay(20.43,2.34,7,2.55),windowBay(30.66,2.34,7,2.55)]);
  for(const s of [-1,1]){
    const x=s===-1?22.47:28.03, wallX=s===-1?17:34;
    across(x,7,24,6,12,[10.69,16.88,21.81].map((z,i)=>({...door(z,'cell'+s+'-'+i,null),y:6})),.22,'oak');
    for(const z of [13.08,19,24])along(z,Math.min(x,wallX),Math.max(x,wallX),6,11.88,[],.24,'oak');
    for(const [i,z] of [8.53,14.64,20.39].entries()){
      const offset=s===1?.38:z>20?-.22:0;
      furniture('bed',x+s*3.92+offset,6,z+.47,s*W,1.05,2.18,1.07);
      furniture('wardrobe',x+s*1.33,6,z-(z>20?.77:.69),S,1.48,.60,2.23);
      prop('cloth',x+s*3.37+offset,6.54,z+.47,x<24?E:W);
      prop('lantern',x+s*.151,7.76,z,s*E,.88);
      // The lower side of each cell has room for devotion or study.
      const end=[13.08,19,24][i],u=x+s*(s<0?3.388:3.792);
      const tint=(i+(s<0?1:0))%3;
      prop('habit',x+s*2.906,6,[7.206,13.206,19.126][i],S,1,{tint});
      prop('wallShrine',u,6,end-.129,N,1,{tint});
      if(i!==1||s>0){
        furniture('desk',u,6,end-.64,N,1.8,.86,.8);
        prop('candle',u-s*.601,6.802,end-.744,S,1.24);
        prop('paper',u-s*.024,6.804,end-.799,N-.17*s);
        prop(i===2?'bookpile':'book',u+s*.486,6.804,end-.558,N+.194*s);
        if(i===1)prop('quill',u+s*.234,6.801,end-.837,N-.241);
      }else{
        prop('candlestand',u,6,end-.523);
        prop('candles',u-.382,6,end-.646);
      }
      prop('candle',x+s*1.77,8.236,z-(z>20?.77:.69),N,.939);
    }
  }
  for (const z of [10.24,15.77,21.87,26.35])prop('hanging',25.08,9.12,z,0,1,{chain:2.62});
  rug(25.18,6,17.35,1.67,19.8);
  writingDesk(b,30.53,6,28.68,N,true);
  stack(33.49,6,26.65,3.47,3.51,W,8);
  note('sleep','枕元の日記','昨夜も上の階から、濡れた石を引く音がした。',18.2,6.06,10.13);
  prop('candlestand',18.28,6,29.81);
  event('creak',23.46,6,14.03);
}
