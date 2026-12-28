// Split a miniature into rigid parts only where it moves. All paint on one
// part is a vertex colour, so trim, pinstripes and brass share one draw.
export const ivory=0xfff0c8,brass=0xf3ae47,ruby=0xc12849,coral=0xfa715a,
  ocean=0x1961ad,teal=0x00aec7,blue=0x4adfff,navy=0x211d43,plum=0x762556;
const tau=Math.PI*2;
export function casting(T,build){
  const points=[],normals=[],colours=[],indices=[];
  const q=new T.Quaternion(),a=new T.Vector3(),b=new T.Vector3(),unit=new T.Vector3(0,1,0);
  const matrix=new T.Matrix4(),size=new T.Vector3(1,1,1),paint=new T.Color();
  function add(geo,col,x=0,y=0,z=0,rot){
    if(Array.isArray(rot))q.setFromEuler(new T.Euler(...rot));
    else if(rot!==q)q.identity();
    matrix.compose(a.set(x,y,z),q,size);
    geo.applyMatrix4(matrix);
    const {position,normal}=geo.attributes,offset=points.length/3;
    paint.setHex(col);
    for(let j=0;j<position.count;j++){
      points.push(position.getX(j),position.getY(j),position.getZ(j));
      normals.push(normal.getX(j),normal.getY(j),normal.getZ(j));
      colours.push(paint.r,paint.g,paint.b);
    }
    if(geo.index){for(let j=0;j<geo.index.count;j++)indices.push(offset+geo.index.getX(j))}
    else for(let j=0;j<position.count;j++)indices.push(offset+j);
    geo.dispose();
  }
  function tube(col,start,end,r,sides=8){
    const from=a.fromArray(start),to=b.fromArray(end);
    const length=from.distanceTo(to);
    q.setFromUnitVectors(unit,to.sub(from).normalize());
    add(new T.CylinderGeometry(r,r,length,sides),col,
      (start[0]+end[0])/2,(start[1]+end[1])/2,(start[2]+end[2])/2,q);
  }
  function frieze(col,shape,z,depth,edge=.01){
    add(new T.ExtrudeGeometry(shape,{depth,curveSegments:5,bevelEnabled:!!edge,bevelThickness:edge,
      bevelSize:edge,bevelSegments:2}),col,0,0,z-depth/2);
  }
  function cut(col,path,z,depth,r=.009){
    const s=new T.Shape(path.map(([x,y])=>new T.Vector2(x,y)));
    frieze(col,s,z,depth,r);
  }
  function round(col,x,y,z,r,height,n=20,rot,top=r){
    add(new T.CylinderGeometry(top,r,height,n),col,x,y,z,rot);
  }
  function ring(col,x,y,z,r,w,n=32,horizontal=false){
    add(new T.TorusGeometry(r,w,6,n),col,x,y,z,horizontal?[Math.PI/2,0,0]:null);
  }
  function bulb(col,x,y,z,r){add(new T.SphereGeometry(r,8,5),col,x,y,z)}
  function block(col,x,y,z,w,h,d){add(new T.BoxGeometry(w,h,d),col,x,y,z)}
  function strap(col,y,r,n,w,h){
    for(let i=0;i<n;i++){
      const t=i*tau/n;
      add(new T.BoxGeometry(w,h,.035),col,r*Math.sin(t),y,r*Math.cos(t),[0,t,0]);
    }
  }
  build({add,round,bulb,ring,tube,block,cut,frieze,strap});
  const result=new T.BufferGeometry();
  result.setAttribute('position',new T.Float32BufferAttribute(points,3));
  result.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  result.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  result.setIndex(indices);
  result.computeBoundingSphere();
  return result;
}

export function canopy(T){
  // Eight swags with a convex crown. Duplicate the seams so alternating
  // fabric colours never bleed into their neighbours.
  return casting(T,({add,round,bulb,ring})=>{
    const p=[],ix=[];
    for(let k=0;k<8;k++){
      p.length=0;ix.length=0;
      for(let i=0;i<=6;i++){
        const t=tau*(k+i/6)/8;
        const sag=Math.sin(Math.PI*i/6);
        const profile=[[.035,.977],[.127,.925],[.32,.825],[.49,.795],[.53,.753],[.526,.699-.064*sag]];
        for(const [r,h] of profile)p.push(r*Math.sin(t),h,r*Math.cos(t));
        if(!i)continue;
        const n=i*6;
        for(let j=n;j<n+5;j++)ix.push(j-6,j-5,j,j-5,j+1,j);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);
      g.computeVertexNormals();add(g,k%2?ivory:ruby);
      const u=tau*k/8;
      bulb(brass,.53*Math.sin(u),.703,.53*Math.cos(u),.032);
    }
    ring(brass,0,.75,0,.528,.018,40,true);
    round(brass,0,.696,0,.505,.035);
    round(brass,0,.979,0,.089,.062,16,null,.031);
    bulb(brass,0,1.026,0,.038);
  });
}

export function pony(T){
  return casting(T,({cut,frieze,tube,bulb,block})=>{
    const s=new T.Shape();
    s.moveTo(-.117,-.022);
    s.bezierCurveTo(-.146,.074,-.023,.026,.019,.054);
    s.bezierCurveTo(.04,.089,.006,.125,.069,.152);
    s.lineTo(.079,.176);s.lineTo(.097,.143);
    s.lineTo(.159,.095);s.lineTo(.146,.068);s.lineTo(.091,.085);
    s.bezierCurveTo(.088,-.038,.05,-.05,-.094,-.045);
    s.quadraticCurveTo(-.114,-.047,-.117,-.022);
    frieze(ivory,s,0,.069,.008);
    cut(brass,[[-.102,.033],[-.147,.022],[-.175,-.046],[-.205,-.066],[-.143,-.069]],0,.036,.003);
    cut(brass,[[.054,.147],[.003,.126],[-.014,.064],[.039,.05]],0,.077,.003);
    block(ruby,-.037,.036,0,.087,.032,.103);
    block(teal,-.036,.005,0,.055,.038,.107);
    for(const side of [-1,1]){
      bulb(navy,.091,.124,.041*side,.008);
      for(const front of [-1,1]){
        const x=front>0?.049:-.084,z=side*.022;
        const j=[x+side*.038,-.078+side*.005,z];
        const hoof=[x+front*.047,-.113,z];
        tube(ivory,[x,0,z],j,.016,6);tube(ivory,j,hoof,.012,6);
        block(navy,hoof[0],hoof[1],z,.032,.023,.026);
      }
    }
  });
}
