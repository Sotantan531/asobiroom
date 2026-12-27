const gold='#efb24d',leaf='#ffe7a2',iron='#c7dafa',steel='#5b7299',night='#171b35',ink='#100e21';
const sides=[-1,1],pi=Math.PI;
export function phantom(m,root,e){
  const {batch,stone,box,cone,disc}=m;
  const boss=e.boss,shape=e.shape;
  const hue=boss?'!#ff664e':e.elite?'!#ff4188':'!#56f9ed';
  const skin=shape==='slime'?'#219baf':shape==='wolf'?'#624482':'#464478',purple='#9a64b8';
  const figure=batch(root,0,0,0,()=>{});
  const torso=batch(figure,0,0,0,()=>{});
  let jaw,tail,wingL,wingR,left,right;
  const face=(y,z,x=.155)=>{
    for(const s of sides)box(hue,x*s,y,z,.147,.069,.067,0,.188*s);
  };
  const rock=(x,y,z,k)=>stone('#63688a',x,y,z,.761*k,.679*k,.768*k);
  if(shape==='slime'){
    batch(torso,0,0,0,()=>{
      cone(skin,0,.339,0,.54,.782,.671,12);
      stone('#37bdc4',0,.563,0,1.371,1.087,1.407);
      cone('#46cfd6',0,.982,0,.025,.334,.478,9,0,-.316);
      for(const side of sides)stone(ink,.207*side,.495,.603,.182,.248,.102);
      stone('#a6e9dc',-.253,.779,.514,.194,.115,.104);face(.525,.651,.198);
      stone(ink,0,.316,.656,.223,.054,.067);
    });
  }else if(shape==='wolf'){
    batch(torso,0,0,0,()=>{
      stone(skin,0,.775,-.213,.938,.823,1.958);
      stone(steel,0,.937,.367,1.094,1.07,1.074);
      stone(skin,0,1.206,.658,.931,.777,1.019);
      for(const side of sides){
        cone(skin,.258*side,1.568,.578,.021,.19,.532,5,0,-.19*side);
        cone(purple,.258*side,1.563,.665,.011,.105,.37,5,0,-.19*side);
        for(const z of [-.617,.429]){
          box(skin,.239*side,.392,z,.211,.627,.274,0,0,.167*side);
          box(steel,.239*side,.13,z+.082,.272,.177,.414);
        }
      }
      face(1.275,1.064);
      box('#a29aba',0,1.082,1.089,.396,.247,.505);
      box(ink,0,1.179,1.355,.245,.122,.123);
      for(const side of sides)cone(iron,.13*side,.947,1.244,.056,.006,.175,4);
    });
    tail=batch(torso,0,.776,-.834,()=>stone(purple,0,.104,-.396,.412,.447,1.31,0,0,.49));
  }else if(shape==='golem'){
    batch(torso,0,0,0,()=>{
      for(const s of sides){
        rock(.339*s,.245,.021,.99);rock(.315*s,.703,-.035,.86);
        box(night,.29*s,.519,0,.311,.119,.343);
      }
      stone('#464963',0,1.136,0,1.649,1.094,1.072);
      for(const s of sides)rock(.588*s,1.32,0,.91);
      box('#858698',0,1.342,.418,.794,.427,.351);
      box(night,0,1.363,.606,.678,.173,.104);
      face(1.374,.672,.192);rock(0,1.61,0,.672);
      stone(gold,0,1.027,.475,.432,.438,.18);
      stone(hue,0,1.027,.557,.312,.319,.074);
      if(boss)for(const s of sides)cone(gold,.49*s,1.751,-.067,.037,.194,.774,6,0,-.562*s);
    });
    const fist=side=>batch(torso,.89*side,1.36,.01,()=>{
      rock(0,0,0,1.15);
      disc(gold,0,-.281,0,.313,.073,8);disc(hue,0,-.379,.025,.209,.133,8);
      box('#444163',0,-.641,.134,.621,.506,.604);
      for(let i=0;i<3;i++)box('#888fa6',.197*(i-1),-.704,.431,.17,.297,.277);
    });
    left=fist(-1);right=fist(1);
  }else if(shape==='mage'||shape==='knight'){
    const mage=shape==='mage';
    batch(torso,0,0,0,()=>{
      cone(mage?'#51377b':skin,0,.644,0,.309,mage?.601:.393,1.063,9);
      cone(gold,0,.216,0,mage?.566:.39,mage?.58:.404,.073,9);
      for(const side of sides){
        stone(purple,.356*side,1.145,.023,.513,.486,.409);
        box(steel,.126*side,.839,.37,.073,.559,.088,0,side*.261);
        if(!mage)box(night,.185*side,.218,.029,.24,.433,.347);
      }
      stone(ink,0,1.497,.137,.722,.777,.704);
      box(mage?night:'#e9d5ba',0,1.452,.37,.539,.377,.155);
      face(1.51,.478,.14);
      cone(mage?purple:steel,0,1.796,.023,.014,.489,.493,8,0,0,-.221);
      if(boss)for(let i=-2;i<=2;i++)cone(gold,i*.174,1.897,.218,.017,.116,.47+.122*(i%2),5,0,-.14*i);
      stone(hue,0,1.039,.423,.217,.284,.106);
    });
    left=batch(torso,-.439,1.064,.138,()=>{
      box(night,-.062,-.181,.157,.226,.536,.249,0,0,-.522);
      stone(steel,-.082,-.336,.348,.323,.319,.32);
      box(gold,-.14,.036,.398,.098,mage?1.843:.537,.099);
      if(mage){
        for(const s of sides)box(gold,-.14+.147*s,.884,.394,.058,.632,.051,0,-.421*s);
        stone(hue,-.14,1.078,.407,.319,.455,.312);
      }else{
        box(gold,-.14,-.193,.398,.479,.059,.087);
        box(iron,-.14,.251,.398,.21,.919,.084);
        box(hue,-.14,.251,.447,.037,.921,.022);
        cone(steel,-.14,.818,.398,.019,.143,.221,4);
      }
    });
    right=batch(torso,.418,1.067,.135,()=>{
      box(night,.074,-.169,.091,.262,.483,.239);
      stone(steel,.069,-.28,.336,.33,.294,.31);
      if(mage)stone(hue,.06,-.04,.451,.225,.235,.218);
      else{
        box(steel,0,-.196,.525,.613,.754,.135);
        box(purple,0,-.209,.631,.409,.414,.077,0,.785);
      }
    });
  }else{
    ({left:wingL,right:wingR,tail,jaw}=dragon(m,torso,hue));
  }
  return {figure,pose(t,attack,hit,defeat,enraged){
    const wobble=Math.sin(2.9*t),fly=shape==='mage'||shape==='dragon',squish=shape==='slime';
    torso.scale.y=1+wobble*(squish?.14:.016)-.16*hit+attack*.08;
    torso.position.y=fly?.177+.108*Math.sin(2*t):0;
    torso.rotation.set(.02+attack*.312-hit*.23,Math.sin(t*1.49)*.076,.19*hit+defeat*1.49);
    if(tail)tail.rotation.y=.28*Math.sin(t*3.47);
    if(left){
      left.rotation.x=(shape==='golem'?-.28:-.07)+wobble*.13-attack*1.19;
      right.rotation.x=-.21-wobble*.11-attack*.68;
    }
    if(wingL){
      wingL.rotation.y=.33+.34*Math.sin(t*2.6)+attack*.4;
      wingR.rotation.y=-wingL.rotation.y;
      jaw.rotation.x=.061+.118*wobble+attack*.41+(enraged?.11:0);
    }
  }};
}

function dragon(m,body,hue){
  const {batch,stone,box,cone}=m;
  const violet='#523875',deep='#30294e',belly='#e48951';
  batch(body,0,0,0,()=>{
    stone(deep,0,.923,-.218,1.763,1.856,2.111);
    stone(violet,0,1.412,.08,1.473,1.995,1.569,0,0,.469);
    for(let i=0;i<5;i++)stone(belly,0,.622+i*.226,.562+i*.113,1.152-i*.101,.391,.568,0,0,.461);
    for(const side of sides){
      stone(violet,.618*side,.486,-.379,.795,.916,1.103);
      stone(deep,.61*side,.171,.145,.782,.352,.941);
      for(let j=0;j<3;j++)cone(iron,.59*side+.151*(j-1),.161,.633,.006,.093,.323,5,0,0,1.73);
      stone(violet,.625*side,1.129,.449,.465,.861,.542,0,0,-.561);
      for(let j=0;j<3;j++)cone(leaf,.615*side+.107*(j-1),.788,.748,.067,.007,.396,4);
      for(let j=0;j<3;j++)cone(gold,.608*side,1.94+j*.099,.354-.226*j,.005,.137,.571,6,0,-.691*side,-.77);
    }
    stone(violet,0,1.881,.864,1.315,.998,1.376);
    box(violet,0,1.77,1.415,.943,.389,.875);
    box('#774e92',0,1.96,1.504,.941,.171,.624);
    for(const s of sides){
      stone(gold,.335*s,1.846,1.804,.156,.146,.124);
      stone(ink,.457*s,2.016,1.241,.282,.247,.351);
      stone(hue,.493*s,2.044,1.305,.172,.112,.287);
      box('#9d648c',.45*s,2.175,1.148,.42,.13,.424,.144*s,.229*s);
      cone(gold,.53*s,2.423,.59,.009,.203,.879,7,0,-.52*s,-.504);
      for(let i=0;i<4;i++)cone(leaf,.398*s,1.541,1.235+i*.168,.075,.004,.195,5);
    }
    stone(hue,0,2.283,1.209,.206,.254,.163);
  });
  const jaw=batch(body,0,1.574,1.023,()=>{
    box(deep,0,-.193,.387,.81,.218,.791);
    box(hue,0,-.064,.382,.67,.042,.732);
    for(const side of sides)for(let j=0;j<3;j++)cone(iron,.339*side,.013,.197+j*.196,.001,.055,.171,4);
  });
  const wing=side=>batch(body,.38*side,1.465,-.396,()=>{
    for(let i=0;i<10;i++){
      const u=(i+.5)/10;
      const base=.14+u*.623-.254*Math.abs(Math.sin(3*pi*u));
      const top=.87+u*1.296+.396*Math.sin(pi*u)-Math.pow(u,8)*1.253;
      const x=(.121+u*2.077)*side;
      box(i%3===0?'#98284e':'#b6445c',x,(base+top)/2,-u*.426,.242,top-base,.092,0,-side*.217);
      box(violet,x+.131*side,top,-u*.426,.37,.159,.177,0,.413*side);
      if(i===6)cone(gold,x,top+.138,-u*.426,.002,.12,.511,5,0,-.42*side);
    }
    box(violet,.611*side,.885,-.21,.221,2.112,.214,0,-.581*side);
  });
  const tail=batch(body,0,.679,-.728,()=>{
    for(let i=0;i<7;i++){
      const f=i/7;
      stone(violet,.651*Math.sin(f*3.663),.509*f*f,-i*.279,1.035-f*.861,.866-f*.582,.883-f*.427);
      if(i%2===0)cone(gold,.651*Math.sin(f*3.663),.387,-i*.279,.01,.123,.31,4);
    }
    stone(gold,-.079,.738,-1.953,.429,.785,.517);
  });
  return {left:wing(-1),right:wing(1),tail,jaw};
}
