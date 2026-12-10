import * as C from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js';
// Metres and kilograms throughout. USBC Equipment Specifications, nominal values.
export const SPEC=Object.freeze({laneWidth:41.5*.0254,headPin:60*.3048,gutterWidth:9.25*.0254,gutterDepth:3.5*.0254,ballDiameter:.218,pinHeight:15*.0254,pinDiameter:4.75*.0254,pinBase:2.25*.0254,pinMass:1.5875733,pinSpacing:12*.0254,pinCOM:5.78125*.0254,lanePitch:1.9});
export const BALLS={10:{mass:4.5359237,speed:1.10,color:'#29bda6',dark:'#075c62',label:'10ポンド · 軽量'},13:{mass:5.89670081,speed:1,color:'#538ce8',dark:'#233a91',label:'13ポンド · 標準'},15:{mass:6.80388555,speed:.96,color:'#d568ce',dark:'#662774',label:'15ポンド · 基準の実質量'}};
export const OILS={house:{length:11.6,transition:3.5,label:'ハウス · 38 ft'},short:{length:9.8,transition:3,label:'ショート · 32 ft'},long:{length:13.4,transition:3.2,label:'ロング · 44 ft'}};
export const PIN_Z=-SPEC.headPin,HALF=SPEC.laneWidth/2,BALL_R=SPEC.ballDiameter/2,PIN_COM=SPEC.pinCOM,ROW_DEPTH=SPEC.pinSpacing*Math.sqrt(3)/2,DECK_END=PIN_Z-3*ROW_DEPTH-.0762;
export const PIN_PROFILE=[[.028575,0],[.034,.0254],[.048,.0635],[.059,.1016],[.060325,.1143],[.058,.1397],[.051,.1778],[.035,.2286],[.023,.2667],[.022,.2921],[.031,.3175],[.033,.3429],[.029,.3651],[.018,.377],[0,.381]];
export function pinSpots(){let id=1;return Array.from({length:4},(_,row)=>Array.from({length:row+1},(_,col)=>({id:id++,x:(col-row/2)*SPEC.pinSpacing,z:PIN_Z-row*ROW_DEPTH}))).flat();}
export function gutterProfile(t){const w=SPEC.gutterWidth,d=SPEC.gutterDepth,r=(w*w/4+d*d)/(2*d),a=Math.asin(w/(2*r))*t;return {x:Math.sin(a)*r,y:r-d-Math.cos(a)*r,angle:a};}
export function oilGrip(z,x=0,pattern='house'){const oil=OILS[pattern]||OILS.house,t=Math.max(0,Math.min(1,(-z-oil.length)/Math.min(2.4,oil.transition)));return Math.min(1,.035+t*t*(3-2*t)+Math.min(.16,Math.abs(x)*.24)*t);}
const STATIC=1,BALL=2,PIN=4;
// Low-poly convex sections follow the lathed profile and preserve a flat base.
function pinSection(rings,segments=8){const center=(rings[0][1]+rings.at(-1)[1])/2,vertices=[],faces=[];for(const [r,y] of rings)for(let j=0;j<segments;j++){const t=j*2*Math.PI/segments;vertices.push(new C.Vec3(-r*Math.sin(t),y-center,r*Math.cos(t)))}faces.push(Array.from({length:segments},(_,i)=>i));for(let k=0;k<rings.length-1;k++)for(let j=0;j<segments;j++){const a=k*segments+j,b=k*segments+(j+1)%segments;faces.push([a,a+segments,b+segments,b])}faces.push(Array.from({length:segments},(_,i)=>(rings.length-1)*segments+segments-1-i));return {shape:new C.ConvexPolyhedron({vertices,faces}),offset:new C.Vec3(0,center-PIN_COM,0)}}
const pinColliders=()=>[pinSection([[.028575,0],[.060325,.1143],[.051,.1778],[.023,.2667]]),pinSection([[.023,.2667],[.033,.3429],[.003,.381]])];

export class LanePhysics{
 constructor(onImpact=()=>{}){this.world=new C.World({gravity:new C.Vec3(0,-9.81,0),allowSleep:true});this.world.solver.iterations=16;this.world.solver.tolerance=.0001;this.world.broadphase=new C.SAPBroadphase(this.world);this.onImpact=onImpact;this.contactClock=0;this.lastContact=new Map();
 const floor=new C.Material('wood'),pin=new C.Material('pin'),ball=new C.Material('ball'),kickback=new C.Material('kickback');this.pinMaterial=pin;this.ballMaterial=ball;
 for(const [a,b,friction,restitution]of [[floor,pin,.09,.16],[floor,ball,0,.005],[pin,pin,.085,.62],[ball,pin,.045,.36],[kickback,pin,.075,.55],[kickback,ball,.025,.18]])this.world.addContactMaterial(new C.ContactMaterial(a,b,{friction,restitution,contactEquationStiffness:2e7,contactEquationRelaxation:3,frictionEquationStiffness:2e7}));
 const box=(size,pos,angle=0,material=floor)=>{const b=new C.Body({mass:0,material,shape:new C.Box(new C.Vec3(...size)),collisionFilterGroup:STATIC});b.position.set(...pos);b.quaternion.setFromEuler(0,0,angle);this.world.addBody(b);return b;};
 this.staticBodies=[];const add=(...a)=>{const b=box(...a);this.staticBodies.push(b);return b;};
 // Extend the supporting surface behind the foul line: the release starts at z=+.10 m.
 const startZ=.50,length=startZ-DECK_END;this.deckBody=add([HALF,.10,length/2],[0,-.10,(startZ+DECK_END)/2]);
 const roundEnd=PIN_Z+.381,roundLength=-roundEnd;
 for(const side of [-1,1]){const cx=side*(HALF+SPEC.gutterWidth/2);for(let i=0;i<8;i++){const p=gutterProfile(-1+(i+.5)/4),a=gutterProfile(-1+i/4),b=gutterProfile(-1+(i+1)/4),half=Math.hypot(b.x-a.x,b.y-a.y)/2+.0006;add([half,.005,roundLength/2],[cx+p.x+Math.sin(p.angle)*.005,p.y-Math.cos(p.angle)*.005,-roundLength/2],p.angle);}
 // At the pin deck the channels are flat-bottomed, with full-depth kickbacks.
 add([SPEC.gutterWidth/2,.007,(roundEnd-DECK_END)/2],[cx,-SPEC.gutterDepth-.007,(roundEnd+DECK_END)/2]);
 add([.025,.25,(-DECK_END+.7)/2],[side*(HALF+SPEC.gutterWidth+.025),.15,(DECK_END-.7)/2],0,kickback);}
 add([.82,.06,.7],[0,-.45,DECK_END-.7]);add([.82,.55,.08],[0,.05,DECK_END-1.4]);
 this.installDeckFriction();this.pinShapes=pinColliders();this.pins=[];this.ball=null;this.active=false;this.elapsed=0;this.hitTime=null;this.trail=[];this.rack();}
 // Cannon normally gives each contact point the full mu*m*g friction budget.
 // A multi-point pin hull can therefore stick to the deck. Share the budget
 // across the manifold; classify the contact in pin-local coordinates.
 installDeckFriction(){const narrow=this.world.narrowphase,original=narrow.getContacts,deck=this.deckBody,axis=new C.Vec3(),up=new C.Vec3(0,1,0),counts=new Map(),axes=new Map();
 narrow.getContacts=function(p1,p2,world,contacts,old,friction,pool){original.call(this,p1,p2,world,contacts,old,friction,pool);counts.clear();axes.clear();
 const bodyOf=e=>e.bi===deck&&e.bj.collisionFilterGroup===PIN?e.bj:e.bj===deck&&e.bi.collisionFilterGroup===PIN?e.bi:null;
 for(const e of friction){const b=bodyOf(e);if(b)counts.set(b,(counts.get(b)||0)+1)}
 for(const e of friction){const b=bodyOf(e);if(!b)continue;let u=axes.get(b);if(!u){u=b.quaternion.vmult(up,new C.Vec3());axes.set(b,u)}const r=e.bi===b?e.ri:e.rj,localY=r.dot(u),base=Math.max(0,Math.min(1,(-localY-PIN_COM+.027)/.022)),upright=Math.max(0,Math.min(1,(u.y-.42)/.48)),blend=base*upright;
 const mu=.045+(.28-.045)*blend,limit=mu*b.mass*9.81*2/counts.get(b);e.maxForce=limit;e.minForce=-limit;}
 };}
 rack(ids=null){for(const p of this.pins)this.world.removeBody(p.body);this.pins=[];this.removeBall();const selected=ids?new Set(ids):null;
 for(const spot of pinSpots()){const body=new C.Body({mass:SPEC.pinMass,material:this.pinMaterial,linearDamping:.012,angularDamping:.012,sleepSpeedLimit:.025,sleepTimeLimit:.85,collisionFilterGroup:PIN});for(const {shape,offset} of this.pinShapes)body.addShape(shape,offset);
 // Transverse radius of gyration: 13.9 square inches. Low CG and correct inertia,
 // rather than impulses or forced tipping, preserve natural secondary collisions.
 body.inertia.set(SPEC.pinMass*.008967724,SPEC.pinMass*.0011,SPEC.pinMass*.008967724);body.invInertia.set(1/body.inertia.x,1/body.inertia.y,1/body.inertia.z);body.updateInertiaWorld(true);body.position.set(spot.x,PIN_COM+.001,spot.z);
 body.addEventListener('collide',e=>{const v=Math.abs(e.contact.getImpactVelocityAlongNormal()),other=e.body,key=[body.id,other.id].sort((a,b)=>a-b).join(':');const kind=other===this.ball?'ball':other.collisionFilterGroup===PIN?'pin':'deck';if(this.active&&v>(kind==='deck'?.65:.32)&&this.contactClock-(this.lastContact.get(key)??-1)>.075){this.lastContact.set(key,this.contactClock);this.onImpact(v,{kind,pin:spot.id,x:body.position.x,z:body.position.z});}if(other===this.ball&&v>1.5){if(this.hitTime===null)this.hitTime=this.elapsed;this.impactStrength=Math.max(this.impactStrength||0,v);}});
 const p={id:spot.id,body,home:{x:spot.x,z:spot.z},removed:!!selected&&!selected.has(spot.id),fallen:false};if(!p.removed)this.world.addBody(body);this.pins.push(p);}
 for(let i=0;i<20;i++)this.world.step(1/120);for(const p of this.pins)if(!p.removed)p.body.sleep();this.lastContact.clear();this.impactStrength=0;this.hitTime=null;this.contactClock=0;}
 removeBall(){if(this.ball)this.world.removeBody(this.ball);this.ball=null;this.active=false;this.trail=[];}
 throw({x=0,angle=0,spin=0,speed=7,bumpers=false,weight=15,oil='house'}){if(this.active)return false;this.removeBall();const b=new C.Body({mass:(BALLS[weight]||BALLS[15]).mass,material:this.ballMaterial,shape:new C.Sphere(BALL_R),linearDamping:0,angularDamping:.015,collisionFilterGroup:BALL});// Sphere inertia, not Cannon's default AABB-box approximation (2/3 mR²).
 const I=.4*b.mass*BALL_R*BALL_R;b.inertia.set(I,I,I);b.invInertia.set(1/I,1/I,1/I);b.updateInertiaWorld(true);
 b.position.set(x,BALL_R+.0005,.10);b.velocity.set(Math.sin(angle)*speed,0,-Math.cos(angle)*speed);b.angularVelocity.set(b.velocity.z/BALL_R*.70,spin*18,-b.velocity.x/BALL_R*.70-spin*27);this.world.addBody(b);this.ball=b;this.active=true;this.elapsed=0;this.oil=oil;this.weight=weight;this.spin=spin;this.bumpers=bumpers;this.gutter=false;this.gutterHeard=false;this.hitTime=null;this.impactStrength=0;this.quietTime=0;this.lastContact.clear();return true;}
 step(dt){if(!this.active)return false;this.elapsed+=dt;this.contactClock+=dt;const b=this.ball;
 if(b.position.z>PIN_Z+.55&&!this.gutter){const grip=oilGrip(b.position.z,b.position.x,this.oil);this.force||=new C.Vec3();// Friction at the ball's contact point couples slip and roll.
 const sx=b.velocity.x+b.angularVelocity.z*BALL_R,sz=b.velocity.z-b.angularVelocity.x*BALL_R,slip=Math.hypot(sx,sz),mu=.002+Math.pow(grip,1.65)*.23;
 const grounded=b.position.y<=BALL_R+.008&&Math.abs(b.velocity.y)<.35;
 const magnitude=grounded?Math.min(b.mass*9.81*mu,b.mass*slip*4):0;
 this.force.set(slip>.001?-sx/slip*magnitude:0,0,slip>.001?-sz/slip*magnitude:0);
 this.contactPoint||=new C.Vec3(0,-BALL_R,0);b.applyForce(this.force,this.contactPoint);
 this.rollingDrag||=new C.Vec3();this.rollingDrag.set(-b.velocity.x*b.mass*.008,0,-b.velocity.z*b.mass*.008);b.applyForce(this.rollingDrag);
 if(this.bumpers&&Math.abs(b.position.x)>HALF-BALL_R){b.position.x=Math.sign(b.position.x)*(HALF-BALL_R-.001);b.velocity.x=-Math.sign(b.position.x)*Math.abs(b.velocity.x)*.55;}
 else if(!this.bumpers&&Math.abs(b.position.x)>HALF+.022){this.gutter=true;this.gutterSide=Math.sign(b.position.x);b.position.x=this.gutterSide*(HALF+SPEC.gutterWidth/2);b.position.y=BALL_R-SPEC.gutterDepth+.001;b.velocity.x=0;b.velocity.y=Math.min(0,b.velocity.y);b.angularVelocity.z=0;b.collisionFilterMask=STATIC;b.aabbNeedsUpdate=true;}}
 const fastImpact=b.position.z<PIN_Z+.55&&b.position.z>DECK_END-.30&&(this.hitTime===null||this.elapsed-this.hitTime<.35)&&!this.gutter;if(fastImpact){this.stepContact(dt/2);this.stepContact(dt/2)}else this.stepContact(dt);if(this.gutter&&b.position.z>DECK_END){const center=this.gutterSide*(HALF+SPEC.gutterWidth/2),limit=(SPEC.gutterWidth/2-BALL_R)*.65;if(Math.abs(b.position.x-center)>limit){b.position.x=Math.max(center-limit,Math.min(center+limit,b.position.x));b.velocity.x=0;}if(b.position.y<BALL_R-SPEC.gutterDepth){b.position.y=BALL_R-SPEC.gutterDepth;b.velocity.y=Math.max(0,b.velocity.y);}b.aabbNeedsUpdate=true;}const down=this.knocked();if(this.hitTime===null&&b.position.z<PIN_Z-.15)this.hitTime=this.elapsed;if(this.trail.length<900)this.trail.push({x:b.position.x,z:b.position.z});
 const alive=this.pins.filter(p=>!p.removed).length,after=this.hitTime===null?0:this.elapsed-this.hitTime;
 if(this.gutter&&b.position.z<DECK_END-.15){b.sleep();this.active=false;return true;}
 const moving=this.pins.some(p=>!p.removed&&p.body.position.z>DECK_END-.12&&(p.body.velocity.length()>.10||p.body.angularVelocity.length()>.35));this.quietTime=after>0&&!moving?this.quietTime+dt:0;if(this.elapsed>=10||after>=4.8||(after>1.05&&this.quietTime>.45)||(after>1.25&&down.length===alive&&!moving)){this.active=false;return true;}return false;}
 // A rolling ball hitting a toppled pin may ride over it, but the rigid convex
 // approximation can inject an exaggerated upward impulse. Dissipate only excess
 // upward collision energy on the deck; keep gravity, planar momentum and free fall.
 stepContact(dt){const b=this.ball,vy=b.velocity.y;this.world.step(dt);if(this.gutter||b.position.z>PIN_Z+.55||b.position.z<DECK_END||b.velocity.y<=.85||b.velocity.y<=vy)return;const pinContact=this.world.contacts.some(c=>(c.bi===b&&c.bj.collisionFilterGroup===PIN)||(c.bj===b&&c.bi.collisionFilterGroup===PIN));if(pinContact)b.velocity.y=Math.max(vy-.009,Math.min(.85,b.velocity.y))}
 knocked(){const up=this.upVector||(this.upVector=new C.Vec3(0,1,0)),axis=this.axisVector||(this.axisVector=new C.Vec3());return this.pins.filter(p=>{if(p.removed)return false;p.body.quaternion.vmult(up,axis);p.fallen=axis.y<Math.cos(48*Math.PI/180)||Math.abs(p.body.position.x)>HALF+.035||p.body.position.z<DECK_END||p.body.position.y<PIN_COM*.58;return p.fallen;});}
 sweep(){const down=this.knocked();for(const p of down){this.world.removeBody(p.body);p.removed=true;}for(const p of this.pins.filter(p=>!p.removed)){p.body.velocity.setZero();p.body.angularVelocity.setZero();p.body.sleep();}this.removeBall();return down.length;}
}
