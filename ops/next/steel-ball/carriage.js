import {target} from './gauge.js';

// The 24 walls and floor form one compound kinematic body. Give contacts the
// same surface velocity as the translating carriage between adjacent ticks.
export class Carriage{
  constructor(line,phase){
    this.line=line;this.phase=phase;

    this.current={};this.from={};
  }
  mount(C,world,section){
    if(!this.tool){
      this.tool=new C.Body({
        type:C.Body.KINEMATIC,mass:0,material:section.material,
        collisionFilterGroup:2,collisionFilterMask:4
      });
      world.addBody(this.tool);
    }
    const {position,quaternion,shapes}=section;
    const offset=new C.Vec3(position.x,position.y,position.z-2.6);
    this.tool.addShape(shapes[0],offset,quaternion);
  }
  home(){
    target(this.line,this.phase,0,this.current);
    this.vx=this.vz=0;
    const b=this.tool;
    b.position.set(this.current.x,0,this.current.z);
    b.velocity.setZero();b.angularVelocity.setZero();
    b.previousPosition.copy(b.position);b.aabbNeedsUpdate=true;
  }
  move(state,dt){
    const a=target(this.line,this.phase,state.ticks-1,this.from);
    const b=target(this.line,this.phase,state.ticks,this.current);
    this.vx=(b.x-a.x)/dt;this.vz=(b.z-a.z)/dt;
    const body=this.tool;
    body.position.set(a.x,0,a.z);
    body.velocity.set(this.vx,0,this.vz);
    body.aabbNeedsUpdate=true;
    const {ball}=state,p=ball.position;
    if(b.wind&&p.z>1.41&&p.y<1.01&&p.y>.52){
      ball.force.x+=ball.mass*b.wind;
    }
  }
  speed(ball){
    const {x,y,z}=ball.velocity;
    return Math.hypot(x-this.vx,y,z-this.vz);
  }
}
