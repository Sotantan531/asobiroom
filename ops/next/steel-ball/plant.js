import {lacquer} from '../../labs/steel-ball/enamel.js';
import {target} from './gauge.js';
import {fixtures,moving,engrave} from './fixtures.js';

function instances(T,parent,capacity){
  const shapes=[new T.CylinderGeometry(1,1,1,14),new T.BoxGeometry(1,1,1),new T.TorusGeometry(1,.065,8,36)];
  const materials=[new T.MeshStandardMaterial({metalness:.74,roughness:.27}),new T.MeshBasicMaterial({toneMapped:false})];
  const objects=[];
  for(const material of materials)for(const shape of shapes){
    const mesh=new T.InstancedMesh(shape,material,capacity);
    mesh.count=0;mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    objects.push(mesh);parent.add(mesh);
  }
  const q=new T.Quaternion(),v=new T.Vector3(),s=new T.Vector3(),m=new T.Matrix4();
  const Y=new T.Vector3(0,1,0),X=new T.Vector3(1,0,0),d=new T.Vector3();
  const palette=new Map();
  function emit(i,ink,on){
    const mesh=objects[i+(on?3:0)];
    const n=mesh.count++;
    if(!palette.has(ink))palette.set(ink,new T.Color(ink));
    mesh.setColorAt(n,palette.get(ink));mesh.setMatrixAt(n,m.compose(v,q,s));
  }
  const pen={
    box(x,y,z,w,h,l,ink,on){
      v.set(x,y,z);s.set(w,h,l);q.identity();emit(1,ink,on);
    },
    rod(a,b,r,ink,on){
      v.fromArray(a);d.fromArray(b).sub(v);s.set(r,d.length(),r);v.addScaledVector(d,.5);
      q.setFromUnitVectors(Y,d.normalize());emit(0,ink,on);
    },
    ring(x,y,z,r,axis,ink,on){
      v.set(x,y,z);s.setScalar(r);q.setFromAxisAngle(axis==='x'?Y:X,Math.PI/2);emit(2,ink,on);
    }
  };
  return {
    draw(fn,...args){
      for(const mesh of objects)mesh.count=0;
      fn(pen,...args);
      for(const mesh of objects){
        mesh.visible=mesh.count>0;
        if(mesh.visible){
          mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
        }
      }
    },
    dispose(){
      for(const mesh of objects)mesh.dispose();
      for(const element of [...shapes,...materials])element.dispose();
    }
  };
}

function pen2D(c,project){
  const a=project(0,0,1),b=project(1,0,1),d=project(0,0,2);
  const unit=Math.max(Math.hypot(a[0]-b[0],a[1]-b[1]),Math.hypot(a[0]-d[0],a[1]-d[1]));
  function stroke(ink,width,on){
    c.lineWidth=Math.max(1,width);c.strokeStyle=ink;c.stroke();
    if(!on&&width>3){
      c.strokeStyle='#f5feff8c';c.lineWidth=Math.max(1,width*.29);c.stroke();
    }
  }
  return {
    box(x,y,z,w,h,l,ink,on){
      c.beginPath();
      for(const [u,v] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
        c.lineTo(...project(x+w*u/2,y+h*.5,z+l*v/2));
      }
      c.closePath();c.fillStyle=ink;c.fill();stroke(on?ink:'#9a733b',1,on);
    },
    rod(p,q,r,ink,on){
      c.beginPath();c.moveTo(...project(...p));c.lineTo(...project(...q));stroke(ink,unit*r*2,on);
    },
    ring(x,y,z,r,axis,ink,on){
      c.beginPath();
      for(let j=0;j<30;j++){
        const u=r*Math.sin(j*Math.PI/15),v=r*Math.cos(j*Math.PI/15);
        c.lineTo(...project(x+(axis==='x'?0:u),y+(axis==='x'?u:0),z+v));
      }
      c.closePath();stroke(ink,unit*r*.13,on);
    }
  };
}

export class Plant{
  constructor(host){
    this.host=host;
    this.base=lacquer();
    this.top=document.createElement('canvas');
    this.top.width=this.base.width;this.top.height=this.base.height;
    this.at={};this.follow=null;
    if(host.room.gl){
      this.group=new host.T.Group();
      this.shell=instances(host.T,this.group,56);
      this.tool=instances(host.T,this.group,24);
    }
    this.remove=host.room.mount(this);
  }
  prepare(k,archive){
    const signature=k+':'+archive.join(',');
    if(signature===this.signature)return;
    this.signature=signature;this.line=k;
    this.shell?.draw(fixtures,k);
    engrave(this.top,this.base,k,archive);
    if(this.texture)this.texture.needsUpdate=true;
  }
  update(phase,t,pose,flash,tint,camera){
    this.tick=t;
    this.tint=tint;
    this.heat=Math.max(0,.37-t*.0012);
    this.flash=flash>.28;
    target(this.line,phase,t,this.at);
    this.follow=camera==='ball'?[pose[0],pose[1],pose[2]]:camera==='socket'?[this.at.x,.31,this.at.z]:null;
    this.tool?.draw(moving,this.at,t,this.flash);
  }
  flat(c,project){
    c.save();c.lineCap='round';
    const pen=pen2D(c,project);
    fixtures(pen,this.line);
    moving(pen,this.at,this.tick,this.flash);
    c.restore();
  }
  dispose(){
    this.remove();
    this.shell?.dispose();this.tool?.dispose();
    this.base.width=this.top.width=1;
  }
}
