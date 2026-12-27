// Regulation Cannon bodies, the host solver and the host frame clock are
// reused. Only the novelty rack has a different size, mass and inertia.
export function physics(replace) {
  const p = (a,b) => replace('physics.js', a,b);
  p('this.pinMaterial = pin;', `this.pinMaterial = pin;
    this.floorMaterial = floor;
    this.posts = [];
    this.pinScale = 1;`);
  p('  rack(ids = null) {', `  setDrill(hundred = false, posts = []) {
    this.mini = hundred;
    this.world.broadphase.useBoundingBoxes = hundred;
    if (hundred) for (const b of this.staticBodies) b.aabbNeedsUpdate = true;
    this.pinScale = hundred ? 0.56 : 1;
    this.wear = null;
    this.setPosts(posts);
  }
  setPosts(posts) {
    for (const b of this.posts) this.world.removeBody(b);
    this.blocked = false;
    this.posts = posts.map(({x,z,r,angle}) => {
      if (angle!==undefined) {
        // Spring-faced kickbacks in the two king splits only. They neither
        // award pins nor apply artificial impulses to a struck pin.
        if (!this.bank) {
          this.bank = new C.Material('bank');
          this.world.addContactMaterial(new C.ContactMaterial(this.bank,this.pinMaterial,{
            friction:.02,restitution:.93,contactEquationStiffness:2e7,contactEquationRelaxation:3,
          }));
        }
        const b = new C.Body({mass:0,shape:new C.Box(new C.Vec3(.22,.20,.025)),
          material:this.bank,collisionFilterGroup:STATIC});
        b.position.set(x,.19,z);
        b.quaternion.setFromEuler(0,angle,0);
        b.aabbNeedsUpdate = true;
        this.world.addBody(b);
        return b;
      }
      const b = new C.Body({ mass:0, shape:new C.Cylinder(r,r,0.32,20), material:this.floorMaterial,
        collisionFilterGroup: STATIC, collisionFilterMask: BALL });
      b.position.set(x,0.16,z);
      b.aabbNeedsUpdate = true;
      b.addEventListener('collide', e => {
        if (!this.active || this.blocked || this.gutter || e.body !== this.ball) return;
        this.blocked = true;
        this.onImpact(Math.abs(e.contact.getImpactVelocityAlongNormal()), {kind:'post',x});
      });
      this.world.addBody(b);
      return b;
    });
  }
  rack(ids = null) {`);
  p('for (const spot of pinSpots()) {',`const scale = this.pinScale;
    // 10 rows of staggered miniature pins, each with its own contact history.
    const spots = !this.mini ? pinSpots() : Array.from({length:100}, (_,i) => ({
      id:i+1, x:(i%10-4.5 + (Math.floor(i/10)%2 ? .19 : -.19))*.102,
      z: PIN_Z + .85 - .176 * Math.floor(i/10),
    }));
    // A sphere envelope avoids ~10,000 convex hull tests/frame on the tiny
    // rack. Three independent foot contacts keep the base flat and stable.
    if (this.mini) this.miniShapes ??= [
      ...Array.from({length:3}, (_,i) => [.011,.019*Math.cos(i*2*Math.PI/3),.011,.019*Math.sin(i*2*Math.PI/3)]),
      [.043,0,.06,0], [.0603,0,.119,0], [.047,0,.183,0], [.029,0,.24,0],
      [.024,0,.288,0], [.034,0,.347,0],
    ].map(([r,x,y,z]) => [new C.Sphere(r*scale), new C.Vec3(x*scale,(y-PIN_COM)*scale,z*scale)]);
    const mass = SPEC.pinMass * scale ** 3;
    for (const spot of spots) {`);
  p('mass: SPEC.pinMass,','mass,');
  p('for (let k = 0; k < 3; k++)',`if (this.mini) {
        for (const [shape,offset] of this.miniShapes) body.addShape(shape,offset);
      } else for (let k = 0; k < 3; k++)`);
  p('for (let i = 0; i < 20; i++) this.world.step', 'if (!this.mini) for (let i = 0; i < 20; i++) this.world.step');
  p('body.inertia.set(SPEC.pinMass * 0.008967724, SPEC.pinMass * 0.0011, SPEC.pinMass * 0.008967724);',
    'const inertia = mass * scale * scale;\n      body.inertia.set(inertia * 0.008967724, inertia * 0.0011, inertia * 0.008967724);');
  p('spot.x, PIN_COM + 0.001, spot.z', 'spot.x, PIN_COM * scale + (this.mini ? .00001 : .001), spot.z');
  p('body.addEventListener(\'collide\'', 'if (this.mini) body.aabbNeedsUpdate = true;\n      body.addEventListener(\'collide\'');
  p('p.body.position.y < PIN_COM * 0.58', 'p.body.position.y < PIN_COM * this.pinScale * 0.58');
  p("pin: spot.id", "pin: spot.id, x:body.position.x");
  p('this.gutter = false;',`this.gutter = false;
    this.blocked = false;
    this.firstPin = null;
    this.release = null;
    this.entry = null;`);
  p('        if (other === this.ball && v > 1.5) {', `        if (other === this.ball) this.firstPin ??= spot.id;
        if (other === this.ball && v > 1.5) {`);
  p('  step(dt) {', `  readBall() {
    const {velocity:v, angularVelocity:w, position:p} = this.ball;
    return {x:p.x,z:p.z, angle:Math.atan2(v.x,-v.z)*180/Math.PI,
      speed:Math.hypot(v.x,v.z)*3.6, rpm:w.length()*30/Math.PI,
      axis:Math.atan2(w.z,-w.x)*180/Math.PI};
  }
  grip(z,x) {
    const base = oilGrip(z,x,this.oil);
    return this.wear ? this.wear.grip(z,x,base) : base;
  }
  step(dt) {`);
  p('const grip = oilGrip(b.position.z, b.position.x, this.oil);','const grip = this.grip(b.position.z,b.position.x);');
  p('    this.world.addBody(b);\n    this.ball = b;',`    if (this.lab) {
      const omega=this.lab.rpm*Math.PI/30, angle=this.lab.axis*spin*Math.PI/180;
      b.angularVelocity.set(-omega*Math.cos(angle),0,-omega*Math.sin(angle));
      // A solid sphere's I=2mr²/5 rather than the solver's box approximation.
      const I=.4*b.mass*BALL_R*BALL_R;
      b.inertia.set(I,I,I);
      b.invInertia.set(1/I,1/I,1/I);
      b.updateInertiaWorld(true);
    }
    this.world.addBody(b);
    this.ball = b;`);
  p('axis:Math.atan2(w.z,-w.x)', 'axis:Math.atan2(this.lab?-w.z:w.z,-w.x)');
  p('      this.force.set(',`      if (this.lab) {
        // In free practice only, resolve the contact patch's actual slip.
        // Rolling friction acts at the centre, sliding friction at -R.
        const sx=b.velocity.x+BALL_R*b.angularVelocity.z;
        const sz=b.velocity.z-BALL_R*b.angularVelocity.x;
        const slip=Math.hypot(sx,sz);
        const f=b.mass*Math.min((.012+.20*grip)*9.81/Math.max(slip,1e-8),1/(3.5*dt));
        if (b.position.y<BALL_R+.006) {
          this.force.set(-sx*f,0,-sz*f);
          this.patch ??= new C.Vec3(0,-BALL_R,0);
          b.applyForce(this.force,this.patch);
          this.force.set(0,0,Math.min(Math.max(0,-b.velocity.z)/dt,.025+grip*.037)*b.mass);
          b.applyForce(this.force);
        }
      } else {
      this.force.set(`);
  p('      if (this.bumpers &&', '      }\n      if (this.bumpers &&');
  p('    this.world.step(dt);' ,`    if (!this.release) this.release = this.readBall();
    if (!this.entry && !this.gutter && b.position.z < PIN_Z + (this.mini ? 1.18 : .44))
      this.entry = this.readBall();
    this.world.step(dt);`);
  const d = (a,b) => replace('delivery.js', a,b);
  d('const poses = () => Array.from({ length: 11 }, body);', 'const poses = (length=11) => Array.from({ length }, body);');
  d('  align(p, alpha = 1) {', `  align(p, alpha = 1) {
    const size = p.pins.length + 1;
    if (this.live.length !== size) {
      this.live = poses(size);
      this.clip = poses(size);
      this.record = new Float32Array(241 * size * stride);
      this.reset();
    }`);
  d('this.length * 11 * stride','this.length * this.live.length * stride');
  d('Math.floor(f) * 11 * stride', 'Math.floor(f) * this.clip.length * stride');
  d('Math.floor(f) + 1) * 11 * stride','Math.floor(f) + 1) * this.clip.length * stride');
  d('  sample(time) {',`  duplicate() {
    // One best shot per player in memory only. No video buffers or save writes.
    const copy = Object.create(Delivery.prototype);
    copy.clip = poses(this.live.length);
    copy.record = this.record.slice(0, this.length * this.live.length * stride);
    copy.length = this.length;
    copy.hit = this.hit;
    return copy;
  }
  sample(time) {`);
}
