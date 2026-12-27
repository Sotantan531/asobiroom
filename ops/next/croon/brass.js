import {sculpt} from './motor.js';

// A fixed number of instance buffers, shared across all six types of
// clock. They are added AFTER the original static colour/depth cache.
export function lathe(T,lens){
  const body=new T.Group();
  if(!lens.mount(body))return;
  const metal=new T.MeshStandardMaterial({metalness:.63,roughness:.24});
  const lamp=new T.MeshBasicMaterial({toneMapped:false});
  const shapes=[new T.CylinderGeometry(1,1,1,18),new T.TorusGeometry(1,.082,7,26),new T.SphereGeometry(1,14,10)];
  const sets=[];
  for(const material of [metal,lamp])for(const geometry of shapes){
    const mesh=new T.InstancedMesh(geometry,material,64);
    mesh.frustumCulled=false;mesh.count=0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    body.add(mesh);sets.push(mesh);
  }
  const pos=new T.Vector3(),rot=new T.Quaternion(),dim=new T.Vector3(),direction=new T.Vector3();
  const normal=new T.Vector3(0,1,0),xAxis=new T.Vector3(1,0,0),matrix=new T.Matrix4();
  const colors=new Map();
  function emit(shape,color,lit){
    const batch=sets[shape+(lit?3:0)];
    const index=batch.count++;
    if(!colors.has(color))colors.set(color,new T.Color(color));
    batch.setMatrixAt(index,matrix.compose(pos,rot,dim));
    batch.setColorAt(index,colors.get(color));
  }
  const pen={
    rod(a,b,r,color,lit){
      direction.fromArray(b).sub(pos.fromArray(a));
      const span=direction.length();
      if(span<1e-6)return;
      pos.addScaledVector(direction,.5);
      rot.setFromUnitVectors(normal,direction.normalize());
      dim.set(r,span,r);
      emit(0,color,lit);
    },
    ring(a,r,color,lit){
      pos.fromArray(a);dim.setScalar(r);
      rot.setFromAxisAngle(xAxis,Math.PI*.5);
      emit(1,color,lit);
    },
    orb(a,r,color,lit){
      pos.fromArray(a);dim.setScalar(r);rot.identity();
      emit(2,color,lit);
    }
  };
  return {
    draw(tray,board,arm,pulse,data,time){
      body.position.copy(tray.group.position);
      body.quaternion.copy(tray.group.quaternion);
      for(const mesh of sets)mesh.count=0;
      sculpt(pen,board,arm,tray.holes,pulse,data,time);
      for(const mesh of sets){
        mesh.visible=mesh.count!==0;
        if(mesh.visible){
          mesh.instanceMatrix.needsUpdate=true;
          mesh.instanceColor.needsUpdate=true;
        }
      }
    },
    dispose(){
      body.removeFromParent();
      for(const mesh of sets)mesh.dispose();
      for(const geometry of shapes)geometry.dispose();
      metal.dispose();lamp.dispose();
    }
  };
}

// The WebGL-free path keeps the same projected trays, rim, apertures and
// actuator coordinates. The original cabinet draws the rolling ball last.
export function copper(T,c,project,tray,board,arm,pulse,data,time){
  const tmp=new T.Vector3();
  const point=a=>project(tmp.fromArray(a).applyMatrix4(tray.group.matrixWorld));
  const [x,y]=point([0,0,0]),px=point([1,0,0]),pz=point([0,0,1]);
  const unit=Math.max(Math.hypot(x-px[0],y-px[1]),Math.hypot(x-pz[0],y-pz[1]));
  function ink(color,size,lit){
    c.strokeStyle=color;c.lineWidth=Math.max(.84,size);c.stroke();
    if(!lit&&size>2.4){
      c.lineWidth=Math.max(1,size*.39);c.strokeStyle='#fff0c85f';c.stroke();
    }
  }
  c.save();c.lineJoin='round';c.lineCap='round';
  sculpt({
    rod(a,b,r,color,lit){
      c.beginPath();c.moveTo(...point(a));c.lineTo(...point(b));
      ink(color,r*2*unit,lit);
    },
    ring([x,y,z],r,color,lit){
      c.beginPath();
      for(let j=0;j<=18;j++){
        const q=j*Math.PI/9;
        c.lineTo(...point([x+r*Math.sin(q),y,z+r*Math.cos(q)]));
      }
      c.closePath();ink(color,.164*r*unit,lit);
    },
    orb(a,r,color){
      const [x,y]=point(a);
      c.beginPath();c.arc(x,y,Math.max(1,r*unit),0,Math.PI*2);c.fillStyle=color;c.fill();
    }
  },board,arm,tray.holes,pulse,data,time);
  c.restore();
}
