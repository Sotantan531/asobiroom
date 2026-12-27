// All permanent geometry uses the studio's cached primitives and materials.
// No additional WebGL context or per-position texture creation.
export function checkersCrown({cyl,torus,mat},group){
  cyl(0,.38,0,.184,.04,mat.gold,group);
  cyl(0,.41,0,.143,.04,mat.under,group);
  torus(0,.446,0,.166,.016,mat.gold,group);
  for(let j=0;j<6;j++){
    const theta=j*Math.PI/3,u=Math.cos(theta),v=Math.sin(theta);
    const pearl=cyl(.173*u,.465,.173*v,.039,.146,mat.gold,group);
    pearl.rotation.z=-.18*u;
    pearl.rotation.x=.18*v;
    cyl(.187*u,.541,.187*v,.03,.026,mat.silver,group);
  }
}

export function hexScale(kit,cells,pos) {
  const seen=new Set();
  for(let i=0;i<cells.length;i++){
    const q=cells[i];
    if(seen.has(q[1]))continue;
    seen.add(q[1]);
    const [x,,z]=pos(q);
    const text=String.fromCharCode(65+q[1]+(cells.length>100?8:4));
    const label=kit.label(text,x-.776,.04,z,2);
    label.scale.setScalar(.84);
  }
}
export function hexAim(kit,pos,q,shade) {
  const [x,,z]=pos(q);
  kit.torus(x,.126,z,.446,.071,shade);
  kit.torus(x,.068,z,.211,.043,kit.mat.guide);
  kit.cyl(x,.082,z,.095,.03,shade);
}
export function pushAim(kit,journal,pos,selection) {
  if(!selection||!journal.coaching())return;
  const model=journal.game,p=journal.current(),from=model.cell(selection);
  for(const q of model.actions(p))if(q[0]===from){
    const plan=model.line(p,q);
    if(!plan.opp.length)continue;
    for(const member of plan.own.slice(1)){
      const [x,,z]=pos(model.cells[member]);
      kit.torus(x,.13,z,.364,.028,kit.mat.gold);
    }
    const [x,,z]=pos(model.cells[plan.opp.at(-1)]);
    kit.torus(x,.136,z,.393,.03,plan.off?kit.mat.red:kit.mat.select);
    if(plan.off)kit.torus(x,.179,z,.458,.032,kit.mat.red);
  }
}

export function showRoute({coord,cyl,mat},game,p,side){
  const route=game.route(p,side);
  const m=side===1?mat.gold:mat.guide;
  const offset=side===1?-.105:.105;
  let prev=null;
  for(const q of route){
    const [x,z]=coord(...game.loc(q),9,9);
    if(prev){
      for(let k=1;k<=3;k++){
        const f=k/3;
        cyl(prev[0]+(x-prev[0])*f+offset,.067,prev[1]+(z-prev[1])*f+offset,
          k===3?.075:.046,.03,m);
      }
    }
    prev=[x,z];
  }
}

export function torque({coord,cyl,torus,box,mat},g,journal,mass) {
  const p=journal.current(),coaching=journal.coaching();
  const warning=p.norm>=12?mat.red:mat.guide;
  if(p.norm){
    // Inlaid compass at the edge in the direction the platform is tipping.
    const len=Math.max(Math.abs(p.x),Math.abs(p.z));
    const nx=p.x/p.norm,nz=p.z/p.norm;
    const x=3.585*p.x/len,z=3.585*p.z/len;
    cyl(x,.086,z,.139,.103,mat.under,g);
    torus(x,.149,z,.122,.023,warning,g);
    for(const d of [-1,1]){
      const tail=box(x-.032*nx+d*.032*nz,.146,z-.032*nz-d*.032*nx,.034,.04,.115,warning,g);
      tail.rotation.y=Math.atan2(nx,nz)-.65*d;
    }
  }
  if(!coaching||p.win!==null)return;
  const item=p.stock[p.turn][mass]?mass:p.stock[p.turn].findIndex(Boolean);
  for(let i=0;i<49;i++)if(!p.b[i]){
    const [x,z]=coord(...journal.game.loc(i),7,7);
    const load=journal.game.load(p,i,item);
    if(load>15)for(const d of [-1,1])box(x,.077,z,.057,.043,.37,mat.red,g).rotation.y=d*Math.PI/4;
    else if(load<p.norm)torus(x,.076,z,.115,.024,mat.guide,g);
    else if(load>=12)cyl(x,.073,z,.068,.038,mat.select,g);
  }
}
