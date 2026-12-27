import {sigil} from './labyrinth.js';
const pi=Math.PI,tau=2*pi,both=[-1,1];
const metal='#846238',gold='#e3b361',bright='!#ffe99b',torch='!#ff8845',ink='#15162a';
const palettes=[
  {floor:'#616682',brick:'#505671',stone:'#343852',dark:'#21223e',sky:'#151635',mist:'#575279',shine:'#82ece8',spark:'#f9bc80'},
  {floor:'#826160',brick:'#965f48',stone:'#6e4642',dark:'#402e3f',sky:'#251229',mist:'#95565a',shine:'#fb9858',spark:'#ffd997'},
  {floor:'#384f7c',brick:'#474475',stone:'#38355f',dark:'#271c4a',sky:'#111337',mist:'#354a89',shine:'#65edff',spark:'#a297ff'}
];
export function disposeGroup(group){
  if(!group)return;
  group.removeFromParent();
  group.traverse(obj=>obj.geometry?.dispose());
}
export function ruin(m,root,i){
  const c=palettes[i],{batch,place,box,disc,cone,stone}=m;
  const light='!'+c.shine;
  const floor=batch(root,0,0,0,()=>{
    cone(c.dark,0,-1.72,0,5.96,3.71,2.77,16);
    disc(c.stone,0,-.37,0,6.043,.362,24);
    disc(metal,0,-.217,0,5.983,.091,24);
    disc(c.floor,0,-.131,0,5.896,.205,24);
    for(let x=-5;x<=5;x++)for(let z=-5;z<=5;z++){
      const r=Math.hypot(x,z);
      if(r>5.41)continue;
      box((x*7-z*13)%5===0?c.brick:c.floor,x,-.077,z,.969,.154,.969);
    }
    for(const [rad,n] of [[2.66,36],[3.43,42],[5.31,52]]){
      for(let j=0;j<n;j++){
        const a=j*tau/n,sz=tau*rad/n;
        box(metal,rad*Math.sin(a),.007,rad*Math.cos(a),sz+.008,.014,.051,a);
        if(j%3===0)box(light,(rad+.146)*Math.sin(a),.009,(rad+.146)*Math.cos(a),sz*.351,.022,.039,a);
      }
    }
    for(let j=0;j<8;j++){
      const a=j*pi/4;
      place(Math.sin(a)*2.982,0,Math.cos(a)*2.982,a,.921,()=>{
        box(gold,0,.014,0,.321,.024,.321,.785);
        box(c.dark,0,.031,0,.226,.018,.226,.785);
        box(light,0,.043,0,.101,.014,.101,.785);
      });
    }
    for(let j=0;j<18;j++){
      const a=j*tau/18;
      if(Math.cos(a)>.29)continue;
      place(Math.sin(a)*5.75,0,Math.cos(a)*5.75,pi+a,.92,()=>{
        box(c.dark,0,.128,0,.833,.291,.837);
        box(c.brick,0,.317,0,.713,.151,.711);
        box(c.stone,0,.689,0,.46,.75,.46);
        box(gold,0,1.063,0,.534,.097,.538);
        box(c.dark,0,1.206,0,.619,.213,.619);
        for(const s of both)box(metal,s*.189,1.448,0,.077,.478,.077,0,-s*.337);
        stone(torch,0,1.558,0,.377,.598,.42);
        cone(bright,0,1.683,0,.004,.106,.583,5,0,.18);
      });
    }
    // The ruined colonnade leaves the centre clear for the stars.
    for(const side of both){
      for(let j=0;j<6;j++){
        const x=(4.6+j*2.552)*side,z=-6.21+j*.543;
        const h=4.41+(j%3)*1.541;
        place(x,-1,z,-side*.143,1,()=>{
          box(c.dark,0,-2,0,1.472,4,1.471);
          box(c.brick,0,.263,0,1.16,.595,1.167);
          box(metal,0,.624,0,1,.148,1);
          for(let k=0;k<6;k++)disc(k%2===0?c.stone:c.brick,0,.71+h*(k+.5)/6,0,.458,h/6-.024,8);
          disc(gold,0,h+.725,0,.541,.119,8);
          box(c.brick,0,h+.947,0,1.295,.325,1.293);
          for(const s of both)box(metal,.203*s,h*.5+.64,.44,.061,h*.821,.047);
          if(j%2===0){
            box(c.dark,0,h*2/3,.434,.522,.522,.135,0,.785);
            box(light,0,h*2/3,.524,.229,.229,.073,0,.785);
          }
        });
      }
      if(i===0){
        for(let j=0;j<17;j++){
          const x=side*(.683+j*.692),z=-7-j%4*1.254;
          const h=1.321+j%4*.336;
          place(x,-.882,z,j*.42,1,()=>{
            box(c.stone,0,.103,0,.891,.33,.709);
            box(c.brick,0,h/2,0,.607,h,.289,0,side*.082);
            box(c.floor,.111,1.113,0,.749,.236,.306);
            box('#426d6b',-.213,.385,.135,.561,.305,.319);
            stone(light,0,.781,.293,.083,.118,.091);
          });
        }
        for(let j=0;j<5;j++){
          const x=(2.661+j*1.875)*side;
          place(x,-1,-10.296-j,0,1,()=>{
            cone(c.dark,0,2.136,0,.172,.386,5.467,7,0,.188*side);
            for(let k=0;k<4;k++){
              const side=k%2?1:-1;
              cone(c.dark,side*.613,3.45+k*.437+j*.246,0,.006,.131,1.831+.159*k,6,0,-side*(.74+.061*j),-.238);
            }
          });
        }
      }else if(i===1){
        for(let j=0;j<6;j++){
          const x=side*(1.613+j*2.025);
          for(let k=0;k<12;k++)box(k%3===0?c.brick:c.stone,x,k*.711-2,-10-j%3,1.937,.679,1.661);
          box(gold,x,6.133,-10-j%3,2.003,.317,1.768);
        }
      }else{
        for(let j=0;j<11;j++){
          const x=(1.321+j*.938)*side;
          const r=.472+.101*(j%3),h=2.797+(j%4)*1.295;
          place(x,-2.235,-7-(j%5)*.774,0,.857,()=>{
            cone(j%3===0?'#b28ddb':'#409dd7',0,h*.5,0,r*.741,r,h,6,0,.217*side);
            cone(j%3===0?'#d5bdff':'#58d4e8',-side*(h*.107+.143),h*.989+.664,0,.011,r*.76,1.466,6,0,.217*side);
            box(light,-side*h*.11,h*.583,r*.797,.085,h*.865,.061,0,.217*side);
            cone(c.brick,0,10.343,0,r,.005,2.71+(j%3)*.612,6);
          });
        }
      }
    }
    if(i===0){
      disc('!#f9e2ac',-2.4,4.57,-13.5,1.209,.096,36,0,0,pi/2);
      disc('!#f8f2e4',-2.4,4.57,-13.402,1.143,.067,36,0,0,pi/2);
    }
    for(let j=0;j<37;j++){
      const x=7*Math.sin(j+.212),z=-37+(j%8)*2.101;
      cone(c.dark,2*x,-.525,z,.236,1.949,6.11+4.172*Math.sin(j*2.77),8);
    }
  });
  const gears=[];
  if(i===1)for(let k=0;k<3;k++){
    const r=k?1.683:2.713;
    const group=batch(floor,k?(k===1?-4.341:4.341):0,k?3.238:4.04,-8.14,()=>{
      const hub=(color,z,radius)=>disc(color,0,0,z,radius,.24,32,0,0,pi/2);
      hub(metal,0,r);hub(gold,.101,r*.934);hub(c.dark,.127,r*.852);hub(metal,.169,r*.678);
      hub(c.dark,.215,r*.62);hub(gold,.309,r*.236);hub(light,.339,r*.144);
      for(let j=0;j<24;j++){
        const a=j*tau/24;
        box(metal,Math.sin(a)*r,Math.cos(a)*r,0,r*.119,r*.26,.25,0,-a);
        box(bright,Math.sin(a)*r*.751,Math.cos(a)*r*.751,.307,.038,.097*r,.048,0,-a);
        if(j%4===0)box(gold,Math.sin(a)*r*.391,Math.cos(a)*r*.391,.362,.099,r*.481,.063,0,-a);
      }
    });
    gears.push(group);
  }
  return {floor,c,step(time){gears.forEach((v,k)=>v.rotation.z=time*(k?-.241:.15));}};
}
export function door(m,root,route,open,stride){
  const {batch,box,stone,disc,cone}=m;
  const hue=open?sigil[route.kind][1]:'#65637d',glow='!'+hue;
  const dark='#26263d',wall=open?'#52587c':'#38374f';
  const figure=batch(root,stride,0,-1.732,()=>{
    box(dark,0,1.154,-.273,1.792,2.302,.449);
    box(open?'#31234e':ink,0,1.004,-.011,1.364,2.012,.126);
    for(const s of both){
      for(let i=0;i<5;i++)box(wall,.798*s,.212+i*.417,.019,.32,.406,.486);
      box(metal,.781*s,.325,.021,.446,.105,.537);
      box(metal,.781*s,1.798,.021,.446,.105,.537);
      box(glow,.613*s,1.045,.099,.053,1.919,.142);
      box(gold,.693*s,2.38,.018,.813,.183,.462,0,-s*.63);
      cone(gold,.794*s,2.404,0,.005,.106,.429,6);
      for(let j=0;j<2;j++)box(wall,.292*s,1.594*j+.232,.079,.454,.115,.09);
    }
    for(let i=0;i<5;i++)box(wall,(i-2)*.392,2.181,0,.378,.312,.551);
    box(glow,0,1.993,.123,1.263,.079,.097);
    stone(gold,0,2.37,.201,.603,.661,.292);
    stone(route.spirit?'!#fff8b9':glow,0,2.373,.322,.384,.445,.173);
    if(route.spirit)for(const side of both)stone(bright,.398*side,2.59,.054,.545,.226,.147,0,.381*side);
    if(!open)for(const side of both)box(wall,0,1.043,.197,.136,1.96,.183,0,.636*side);
    else{
      disc(glow,0,1.218,.131,.396,.092,8,0,0,pi/2);
      disc(dark,0,1.218,.182,.347,.059,8,0,0,pi/2);
      for(let i=0;i<=route.lane;i++)box(glow,(i-route.lane*.5)*.137,1.218,.217,.076,.362,.037);
    }
  });
  return {figure,hue};
}
export function chest(m,root){
  const {batch,box,disc,stone}=m;
  const body=batch(root,1.03,0,0,()=>{
    box('#7e3830',0,.446,0,1.763,.839,1.247);
    for(const sign of both){
      box(metal,.629*sign,.446,0,.141,.956,1.334);
      box(gold,0,.446+sign*.383,0,1.834,.12,1.37);
    }
    box(gold,0,.618,.712,.294,.271,.105);
    box(ink,0,.659,.772,.071,.113,.038);
    for(let j=0;j<21;j++){
      const a=j*2.42,r=Math.sqrt(j)*.122;
      disc(gold,r*Math.sin(a),.94-j*.005,r*Math.cos(a),.134,.073,10);
    }
    stone(bright,0,1.039,0,.411,.427,.404);
  });
  const lid=batch(body,0,.879,-.619,()=>{
    box('#a04935',0,.19,.623,1.788,.354,1.247);
    for(const s of both)box(gold,.627*s,.214,.61,.132,.421,1.301);
  });
  return {body,lid};
}
