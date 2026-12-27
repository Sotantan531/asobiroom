// Local Cannon extension for the test fixture only. Source the actual
// normal impulse of each contact and limit the pair of tangential impulses
// to a Coulomb disk. More corners in a shoe must not multiply its grip.
// No changes to a shared prototype, legacy world or another game's solver.
export function loadFriction(C,world){
  const narrow=world.narrowphase;
  const pair=narrow.createFrictionEquationsFromContact.bind(narrow);
  const contacts=new WeakMap();
  narrow.enableFrictionReduction=false;
  narrow.createFrictionEquationsFromContact=function(normal,list){
    const made=pair(normal,list);
    if(made){
      const u=list.at(-2),v=list.at(-1);
      contacts.set(normal,{u,v,mu:this.currentContactMaterial.friction});
    }else contacts.delete(normal);
    return made;
  };
  const residual=e=>(e.testRhs-e.computeGWlambda()-e.eps*e.testJ)*e.testInv;
  const push=(e,j)=>{
    const d=j-e.testJ;
    if(d)e.addToWlambda(d);
    e.testJ=j;
    return Math.abs(d);
  };
  const active=[];
  world.solver.solve=function(h,w){
    const eq=this.equations;
    if(!eq.length)return 0;
    active.length=0;
    for(const b of w.bodies){
      b.updateSolveMassProperties();
      b.vlambda.setZero();
      b.wlambda.setZero();
    }
    for(const e of eq){
      e.testRhs=e.computeB(h);
      e.testInv=1/e.computeC();
      e.testJ=0;
      if(!(e instanceof C.FrictionEquation))active.push(e);
    }
    let n=0;
    while(n<this.iterations){
      let correction=0;
      for(const e of active){
        const trial=e.testJ+residual(e);
        correction+=push(e,Math.max(e.minForce,Math.min(e.maxForce,trial)));
        const f=contacts.get(e);
        if(!f)continue;
        const a=f.u.testJ+residual(f.u),b=f.v.testJ+residual(f.v);
        const limit=f.mu*e.testJ;
        const sq=a*a+b*b;
        const t=sq>limit*limit?limit/Math.sqrt(sq):1;
        correction+=push(f.u,t*a)+push(f.v,t*b);
      }
      n++;
      if(correction<this.tolerance)break;
    }
    for(const b of w.bodies){
      if(!b.invMass)continue;
      b.vlambda.vmul(b.linearFactor,b.vlambda);
      b.velocity.vadd(b.vlambda,b.velocity);
      b.wlambda.vmul(b.angularFactor,b.wlambda);
      b.angularVelocity.vadd(b.wlambda,b.angularVelocity);
    }
    for(const e of eq)e.multiplier=e.testJ/h;
    active.length=0;
    return n;
  };
  return contacts;
}

// A ball-sphere broad phase alone visits every shoe bevel near a support.
// Cache each true hull's bounds for this step only, and avoid testing a
// separating direction again under its exact sign reversal.
export function cull(C,world){
  const boxes=new WeakMap();
  function box(shape,p,q){
    let item=boxes.get(shape);
    if(!item){
      item={lo:new C.Vec3(),hi:new C.Vec3(),step:-1};
      boxes.set(shape,item);
      const kept=[];
      for(const u of shape.uniqueEdges)
        if(!kept.some(v=>Math.abs(u.dot(v))>1-1e-13))kept.push(u);
      shape.uniqueEdges=kept;
    }
    if(item.step!==world.stepnumber){
      shape.calculateWorldAABB(p,q,item.lo,item.hi);
      item.step=world.stepnumber;
    }
    return item;
  }
  const narrow=world.narrowphase;
  const compare=narrow.convexConvex;
  narrow.convexConvex=function(a,b,p,q,r,s){
    const first=box(a,p,r),second=box(b,q,s);
    const e=1e-8;
    if(first.lo.y>second.hi.y+e||first.hi.y<second.lo.y-e||
       first.lo.x>second.hi.x+e||first.hi.x<second.lo.x-e||
       first.lo.z>second.hi.z+e||first.hi.z<second.lo.z-e)return;
    return compare.apply(this,arguments);
  };
}
