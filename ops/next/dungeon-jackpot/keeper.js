import {sets,setOf,orders} from './relics.js';

const gold='#efb24d',leaf='#ffe7a2',iron='#c7dafa',steel='#5b7299',night='#171b35',ink='#100e21';
const sides=[-1,1],pi=Math.PI;
const gleam=c=>'!'+c;
export function keeper(m,base,job,kit){
  const {batch,stone,box,cone,disc}=m;
  const accent=orders[job][5],glow=gleam(accent);
  const [weapon,mail,charm]=kit;
  const [edge,trim,rune]=kit.map(id=>id<0?'#97a5c0':sets[setOf(id)][1]);
  const figure=batch(base,0,0,0,()=>{
    for(const side of sides){
      const x=.145*side;
      box(night,x,.31,.024*side,.181,.47,.201,0,side*.09);
      box(steel,x,.19,.046*side,.217,.244,.247);
      box(iron,x,.119,.059+.046*side,.218,.142,.29);
      box(ink,x,.058,.067+.046*side,.23,.081,.307);
      box(gold,x,.303,.046*side,.233,.044,.269);
    }
  });
  const body=batch(figure,0,.43,0,()=>{
    cone(job===1?accent:steel,0,.12,0,.246,.351,.36,8,pi/8);
    cone(gold,0,-.035,0,.332,.352,.055,8,pi/8);
    box(night,0,.228,0,.581,.12,.505);
    box(gold,0,.228,.261,.167,.125,.061);
    box(leaf,0,.228,.297,.1,.057,.025);
    cone(iron,0,.428,0,.38,.285,.382,8,pi/8);
    cone(trim,0,.594,0,.376,.34,.089,8,pi/8);
    for(const side of sides)box(gold,.156*side,.446,.302,.299,.061,.089,0,.39*side);
    if(charm>=0){
      stone(gold,0,.406,.356,.185,.22,.094);
      stone(gleam(rune),0,.421,.401,.119,.144,.054);
    }
  });
  const cape=batch(body,0,.54,-.26,()=>{
    box(accent,0,-.442,0,.62,.874,.1);
    for(const side of sides)box(accent,side*.338,-.463,.025,.182,.912,.091,.24*side,.09*side);
    box(gold,0,-.794,.007,.791,.057,.113);
    box(leaf,0,-.426,-.06,.216,.216,.047,0,.785);
    box(accent,0,-.426,-.089,.141,.141,.024,0,.785);
  });
  const head=batch(body,0,.714,0,()=>{
    cone(accent,0,-.051,0,.33,.362,.145,10);
    stone(job===2?accent:iron,0,.246,0,.924,.947,.871);
    box(night,0,.157,.289,.595,.302,.259);
    for(const sign of sides){
      box(glow,.131*sign,.159,.43,.107,.078,.029,0,sign*.1);
      box(job===1?accent:steel,.301*sign,.163,.267,.136,.346,.214,-sign*.35,.12*sign);
      box(gold,.29*sign,.302,.337,.142,.096,.091,-sign*.35,.12*sign);
      if(job===0){
        stone(leaf,.387*sign,.399,-.025,.217,.219,.199);
        cone(iron,.475*sign,.514,-.067,.025,.104,.378,6,0,-.65*sign,-.292);
      }
    }
    if(job===0){
      box(gold,0,.345,.346,.672,.089,.136);
      box(steel,0,.072,.369,.078,.317,.126);
      box(iron,0,.368,.421,.13,.236,.086);
      stone(accent,0,.713,-.163,.248,.44,.675,0,.052,-.29);
      stone(accent,0,.673,-.446,.137,.289,.472,0,.02,.452);
    }else if(job===1){
      disc('#443467',0,.364,0,.615,.077,12);
      cone('#624887',0,.555,0,.154,.426,.372,9);
      cone(accent,-.123,.782,0,.008,.163,.387,9,0,.81);
      cone(gold,0,.423,0,.339,.382,.066,9);
      stone('!#fbe7a1',-.278,.917,0,.138,.17,.122);
    }else{
      cone(accent,0,.446,0,.163,.422,.341,9);
      cone(accent,0,.637,-.139,.026,.191,.388,7,0,0,-.72);
      for(const side of sides)box(gold,side*.156,.361,.376,.353,.05,.081,0,-side*.211);
    }
    stone('!#fff7b1',0,.364,.449,.121,.14,.069);
  });
  const arm=batch(body,-.372,.55,0,()=>{
    stone(iron,-.028,0,0,.399,.371,.393);
    box(gold,-.047,-.076,0,.297,.046,.318);
    box(night,-.031,-.189,.116,.188,.297,.407,0,0,-.696);
    box(trim,-.038,-.246,.259,.209,.179,.235);
    stone(steel,-.042,-.279,.328,.242,.217,.23);
  });
  const sword=batch(arm,-.061,-.269,.372,()=>{
    box('#5b3851',0,.015,0,.082,.537,.08);
    stone(gold,0,-.249,0,.142,.147,.151);
    if(weapon===1||weapon===5){
      box(gold,0,.414,0,.069,1.553,.069);
      box('#402a52',0,.401,.011,.047,1.502,.074);
      for(const side of sides){
        box(gold,side*.09,1.074,0,.09,.367,.081,0,-side*.53);
        box(gold,side*.099,1.331,0,.06,.264,.078,0,side*.629);
      }
      stone(gleam(edge),0,1.271,0,.216,.343,.21);
      if(weapon===5)cone(leaf,0,1.501,0,.001,.119,.307,5);
    }else{
      box(gold,0,.15,0,.396,.069,.106);
      box(edge,0,.172,0,.149,.135,.142,0,.785);
      const h=weapon===2?.631:.823;
      box(iron,0,.197+h*.5,0,.144,h,.088);
      box(gleam(edge),0,.187+h*.5,.046,.043,h,.016);
      box('#eafff7',0,.191+h*.5,-.047,.032,h,.017);
      cone(iron,0,.269+h,0,.004,.113,.175,4);
      if(weapon===3)for(const side of sides)stone(edge,.142*side,.909,0,.322,.416,.169,0,-.419*side);
      if(weapon===2&&mail>=0){
        box(iron,.157,.484,.024,.093,.628,.062,0,-.391);
        cone(iron,.299,.829,.024,.001,.067,.127,4,0,-.391);
      }
      if(weapon===4)for(const side of sides)box(gold,.114*side,.713,0,.074,.732,.104,0,.371*side);
    }
  });
  const shield=batch(body,.389,.537,0,()=>{
    stone(iron,0,0,0,.391,.36,.363);
    box(steel,0,-.199,.146,.197,.311,.467,0,0,-.62);
    if(mail<0){
      box(gold,0,-.102,.407,.298,.087,.084);
      box(iron,0,.183,.411,.107,.527,.056);
      cone(iron,0,.533,.411,0,.092,.208,4);
    }else{
      disc(gold,0,-.157,.427,.393,.127,8,0,0,pi/2);
      disc(steel,0,-.157,.495,.339,.038,8,0,0,pi/2);
      box(trim,0,-.157,.525,.347,.347,.038,0,.785);
      box(gold,0,-.157,.548,.196,.196,.041,0,.785);
      stone(gleam(trim),0,-.157,.599,.134,.137,.122);
    }
  });
  function pose(t,swing,guard,cast,hit,win){
    body.position.y=.433+.019*Math.sin(t*2.1);
    body.rotation.set(.07+swing*.286+guard*.187-hit*.39,-swing*.449+guard*.122,hit*.223);
    head.rotation.set(.063+Math.sin(t*1.7)*.058-win*.275,Math.sin(t*.91)*.117,0);
    cape.rotation.x=.285+.08*Math.cos(t*1.94)+swing*.41;
    arm.rotation.set(-.426-swing*.37-cast*.95-win*1.34,.08+swing*.41,-.09-swing*.13-cast*.24);
    sword.rotation.set(1.07+Math.sin(t*1.78)*.071+1.577*swing-cast*.527-win*.145,0,.13-swing*.226);
    shield.rotation.set(-.185-guard*.321,.293-guard*.432,-.088+guard*.532);
    shield.position.x=.39-guard*.198;
  }
  return {figure,pose};
}
