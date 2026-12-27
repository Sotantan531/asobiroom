/*
 * Copyright (c) 2015 cannon.js Authors
 *
 * Permission is hereby granted, free of charge, to any person
 * obtaining a copy of this software and associated documentation
 * files (the "Software"), to deal in the Software without
 * restriction, including without limitation the rights to use, copy,
 * modify, merge, publish, distribute, sublicense, and/or sell copies
 * of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be
 * included in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 * EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
 * LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
 * OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
 * WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

// Flat scratch buffers for the tower's fixed-size Cannon contact system.
// Preserve the Gauss–Seidel equation order, double precision, material,
// iteration count, tolerance and the original SPOOK constants. Only the
// invariant inverse-inertia products move out of the inner iteration.
export function accelerate(C,world){
  const solver=world.solver;
  const native=solver.solve.bind(solver);
  const stride=26;
  let row=new Float64Array(0),ids=new Int32Array(0),vel=new Float64Array(0);
  const v=new C.Vec3();
  function fill(q,body,jac){
    const a=jac.spatial,b=jac.rotational;
    row[q]=a.x;row[q+1]=a.y;row[q+2]=a.z;
    row[q+3]=b.x;row[q+4]=b.y;row[q+5]=b.z;
    body.invInertiaWorldSolve.vmult(b,v);
    row[q+6]=v.x;row[q+7]=v.y;row[q+8]=v.z;
    row[q+9]=body.invMassSolve;
  }
  function weight(i,k){
    return (vel[i]*row[k]+vel[i+1]*row[k+1]+vel[i+2]*row[k+2])+
      (vel[i+3]*row[k+3]+vel[i+4]*row[k+4]+vel[i+5]*row[k+5]);
  }
  function add(i,k,d){
    const dv=d*row[k+9];
    vel[i]+=dv*row[k];vel[i+1]+=dv*row[k+1];vel[i+2]+=dv*row[k+2];
    vel[i+3]+=d*row[k+6];vel[i+4]+=d*row[k+7];vel[i+5]+=d*row[k+8];
  }
  solver.solve=function(h,space){
    const bodies=space.bodies,eq=this.equations,n=eq.length;
    if(!n)return 0;
    if(n>8192||bodies.length>55)return native(h,space);
    if(row.length<stride*n){
      const cap=Math.max(2048,2*n);
      row=new Float64Array(stride*cap);ids=new Int32Array(2*cap);
    }
    if(vel.length<6*bodies.length)vel=new Float64Array(6*55);
    else vel.fill(0);
    for(let i=0;i<bodies.length;i++){
      if(bodies[i].index!==i)return native(h,space);
      bodies[i].updateSolveMassProperties();
    }
    for(let i=0,k=0;i<n;i++,k+=stride){
      const c=eq[i];
      row[k]=c.computeB(h);row[k+1]=1/c.computeC();
      row[k+2]=c.eps;row[k+3]=c.minForce;row[k+4]=c.maxForce;row[k+5]=0;
      ids[i*2]=6*c.bi.index;ids[i*2+1]=6*c.bj.index;
      fill(k+6,c.bi,c.jacobianElementA);fill(k+16,c.bj,c.jacobianElementB);
    }
    let pass=0;
    const tolerance=this.tolerance*this.tolerance;
    for(;pass<this.iterations;pass++){
      let residual=0;
      for(let i=0,k=0;i<n;i++,k+=stride){
        const a=ids[i*2],b=ids[i*2+1],x=row[k+5];
        const g=weight(a,k+6)+weight(b,k+16);
        let delta=row[k+1]*(row[k]-g-row[k+2]*x);
        if(x+delta<row[k+3])delta=row[k+3]-x;
        else if(x+delta>row[k+4])delta=row[k+4]-x;
        row[k+5]=x+delta;
        residual+=Math.abs(delta);
        add(a,k+6,delta);add(b,k+16,delta);
      }
      if(residual*residual<tolerance)break;
    }
    for(let i=0,k=0;i<bodies.length;i++,k+=6){
      const b=bodies[i];
      b.vlambda.set(vel[k],vel[k+1],vel[k+2]);
      b.wlambda.set(vel[k+3],vel[k+4],vel[k+5]);
      b.vlambda.vmul(b.linearFactor,b.vlambda);
      b.velocity.vadd(b.vlambda,b.velocity);
      b.wlambda.vmul(b.angularFactor,b.wlambda);
      b.angularVelocity.vadd(b.wlambda,b.angularVelocity);
    }
    const scale=1/h;
    for(let i=0;i<n;i++)eq[i].multiplier=row[i*stride+5]*scale;
    return pass;
  };

  // Keep Cannon's original broadphase ordering. Before the expensive
  // box/box narrowphase, reject separated bounds with a 1 cm guard band.
  const original=world.broadphase.intersectionTest.bind(world.broadphase);
  world.broadphase.intersectionTest=function(a,b,p1,p2){
    if(a.mass>0&&b.mass>0){
      if(a.aabbNeedsUpdate)a.updateAABB();
      if(b.aabbNeedsUpdate)b.updateAABB();
      const lo=a.aabb.lowerBound,hi=a.aabb.upperBound,u=b.aabb.lowerBound,v=b.aabb.upperBound;
      if(hi.y+.01<u.y||v.y+.01<lo.y||hi.x+.01<u.x||v.x+.01<lo.x||hi.z+.01<u.z||v.z+.01<lo.z)return;
    }
    original(a,b,p1,p2);
  };
}
