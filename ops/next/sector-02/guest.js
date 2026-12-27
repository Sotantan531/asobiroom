import { Forms, MAT as M, frame, TAU, combine, point, rng } from '../../sector-02/forms.js?v=20261220';

// A porcelain funeral mask above a waterlogged veil. Construct the mask as
// a continuous surface. Dust, crazing and its metal staples follow that surface.
function mask(detail) {
  const f=new Forms();
  const random=rng(7029),count=detail?52:25;
  const linen=0x241828,bone=0xf0dfc4,brass=0xca9b53,ink=0x150c17;
  const rows=[
    [-.4,.082,.081,0,.082],[-.361,.139,.118,0,.075],[-.26,.183,.171,0,.063],
    [-.15,.226,.191,0,.067],[-.091,.241,.198,0,.063],[0,.248,.202,0,.05],
    [.083,.265,.214,0,.036],[.169,.258,.217,0,.03],[.261,.237,.196,0,.022],
    [.315,.191,.172,0,.018],[.368,.096,.093,0,.011],[.381,.016,.018]
  ];
  f.loft([[-.69,.224,.174,0,-.048],[-.462,.264,.228,0,-.043],
    [-.204,.303,.231,0,-.042],[.158,.297,.297,0,-.062],[.291,.247,.22],
    [.39,.094,.112],[.401,0,.018]],M.velvet,linen,40,([x,y,z],a)=>{
    const w=1+.034*Math.sin(a*12+y);
    return [x*w,y,z*w-.084];
  });
  f.loft(rows,M.bone,bone,count,([x,y,z],a)=>{
    const nose=.046*Math.exp(-x*x*395-(y+.116)**2*168);
    const hollow=.016*Math.exp(-((Math.abs(x)-.114)**2)*565-(y-.036)**2*761);
    return [x,y,z+Math.max(0,Math.cos(a))*(nose-hollow)];
  });
  for(const side of [-1,1]) {
    const s=side;
    f.space(frame([s*.109,.03,.231],s*.3,.092,s*.24),()=>{
      f.ellipsoid([0,0,0],[.096,.049,.034],M.ink,ink,20,9);
      f.ellipsoid([-.006*s,.007,.031],[.013,.023,.005],M.glow,0xffd68c,12,8);
      f.ellipsoid([-.006*s,.007,.038],[.006,.014,.004],M.ink,ink,8,5);
      f.tube([[-.081,0,.016],[-.012,.059,.015],[.044,.055,.015],[.093,.03,.011]],.006,M.bone,0x685646,6,11);
    });
    f.tube([[.029*s,.097,.254],[.102*s,.155,.233],[.198*s,.129,.196],[.223*s,.061,.165]],
      t=>.009+.009*Math.sin(Math.PI*t),M.ink,0x311a19,6,15);
    f.tube([[s*.066,-.007,.263],[s*.071,-.103,.259],[s*.104,-.149,.243],[s*.102,-.256,.212]],
      t=>.012*(1-.76*t),M.ink,0x53323a,5,12);
    f.tube([[s*.132,-.006,.249],[s*.146,-.058,.232],[s*.122,-.112,.238],[s*.134,-.178,.213]],.005,M.ink,0x68483d,5,11);
    f.ellipsoid([s*.029,-.139,.294],[.019,.01,.01],M.ink,ink,10,6);
    for(let i=0;i<4;i++) {
      const t=i*.057;
      f.tube([[s*(.202+t*.18),.169-t,.166],[s*(.26+.025*i),.09,.092],[s*(.29+.023*i),-.18,.091],
        [s*(.22+.042*i),-.52,.18],[s*(.37-.032*i),-.87-.23*random(),.067]],
        u=>.029*(1-u*.88),M.hair,0x20151d,6,detail?22:12);
    }
  }
  f.ellipsoid([0,-.248,.234],[.085,.067,.021],M.ink,ink,18,8);
  for(let i=-3;i<=3;i++) {
    const x=i*.021,a=Math.abs(i);
    f.tube([[x,-.194-a*.004,.249],[x-.005,-.262,.264],[x+.007,-.298+a*.005,.231]],.0037,M.iron,brass,4);
  }
  // Jagged fracture and two hand-driven repair pins.
  const crack=[[.108,.33,.167],[.132,.227,.194],[.094,.197,.242],[.123,.134,.224],[.091,.07,.254]];
  f.tube(crack,.005,M.ink,0x372018,5);
  for(const y of [.198,.243])f.tube([[.08,y,.218],[.143,y+.014,.201]],.006,M.brass,brass,6);
  // A pair of broken concentric headbands and the narrow tines of the comb.
  for(const r of [.315,.339]) {
    f.tube(Array.from({length:26},(_,i)=>{
      const a=TAU*(.17+.66*i/25);
      return [r*Math.sin(a),-.023-r*1.37*Math.cos(a),-.068];
    }),.01,M.brass,brass,6);
  }
  for(let i=-9;i<=9;i++) {
    const a=i*.138,s=Math.sin(a),c=Math.cos(a),w=i%3===0?.141:.071;
    f.tube([[s*.308,c*.399,-.063],[s*(.34+w),c*(.449+w),-.086]],.008,M.brass,brass,5);
    f.ellipsoid([s*(.34+w),c*(.449+w),-.084],[.015,.019,.013],M.brass,brass,7,5);
  }
  return f.build();
}

export function makeGuest(body) {
  const cloak=new Forms();
  cloak.loft([
    [-.406,.356,.253,0,-.041],[-.371,.336,.244],[-.119,.281,.233],[.082,.228,.189],
    [.271,.194,.163],[.412,.223,.174],[.583,.279,.196],[.698,.353,.213],[.728,.301,.163],
    [.759,.197,.131],[.912,.123,.134],[.998,.071,.042],
  ],M.velvet,0x443045,49,([x,y,z],a)=>{
    const r=1+.046*Math.sin(13*a+2*y)+.024*Math.sin(21*a);
    return [x*r,y+.022*Math.sin(a*8),z*r];
  });
  for(let i=0;i<11;i++) {
    const z=.177+.011*Math.cos(i*.54);
    cloak.ellipsoid([0,.148+.052*i,z],[.018,.017,.017],M.brass,0xb49465,7,5);
  }
  for(const side of [-1,1]) for(let i=0;i<3;i++) {
    cloak.tube([[side*.063,.279,.159],[side*.092,.53,.18],[side*(.21+i*.041),.724,.121],
      [side*(.197+i*.036),.699,-.17],[side*.14,.291,-.166]],.012,M.brass,0x957145,6,16);
  }
  const cane=new Forms();
  cane.tube([[0,-.89,0],[0,-.23,0],[0,-.11,0],[0,-.033,.006],
    [0,.01,-.027],[0,.008,-.11],[0,-.038,-.14]],v=>.021+.009*Math.sin(Math.PI*v),M.wood,0xb3804d,11,24);
  for(const h of [-.26,-.18,-.88])cane.turn([0,h,0],[[.023,0],[.031,.011],[.03,.041],[.021,.055]],M.brass,0xf9d783,13);
  cane.ellipsoid([0,-.063,.013],[.034,.058,.031],M.brass,0xe4c480,13,7);
  cane.ellipsoid([0,-.058,.034],[.018,.025,.017],M.bone,0xfff2af,13,7);
  return {...body,close:mask(true),far:mask(false),torso:cloak.build(),cane:cane.build()};
}

export function markGuest(objects,set,base,rig) {
  const wrist=rig.limbs[1].wrist;
  const p=point(wrist,[.009,-.126,.068]);
  const hand=frame(p,Math.atan2(wrist[6],wrist[8]),-.13,.095);
  // Plant the ferrule without distorting the handle when the arm moves.
  for(let k=3;k<6;k++)hand[k]*=Math.max(.46,p[1]/.9);
  objects.push({mesh:set.cane,matrix:combine(base,hand),actor:true});
}
