export function rig(change){
  const patch=change('trial.js');
  patch('function makeTrial(THREE, C) {','function makeTrial(THREE, C, carriage) {');
  patch('function fixed(x, y, z, shape, angle = 0) {','function fixed(x, y, z, shape, angle = 0, mobile = false) {');
  patch('    world.addBody(b);','    if(mobile&&carriage){carriage.mount(C,world,b);return;}\n    world.addBody(b);');
  patch('new C.Cylinder(goalR, goalR, 0.045, 24));','new C.Cylinder(goalR, goalR, 0.045, 24),0,true);');
  patch('      -a,\n    );','      -a, true,\n    );');
  patch('    world.addBody(body);','    if(carriage){body.collisionFilterGroup=2;body.collisionFilterMask=4}\n    world.addBody(body);');
  patch('  world.addBody(ball);','  if(carriage)ball.collisionFilterGroup=4;\n  world.addBody(ball);');
  patch('    ball.wakeUp();','    carriage?.home();\n    ball.wakeUp();');
  patch('    world.step(dt);','    carriage?.move(course,dt);\n    world.step(dt);');
  patch('    const inside = Math.hypot(p.x, p.z - goalZ) < goalR - R * 0.7;',
    `    const radius=carriage?Math.hypot(p.x-carriage.current.x,p.z-carriage.current.z):Math.hypot(p.x,p.z-goalZ);
    const inside=radius<goalR-R*.7;`);
  patch('&& ball.velocity.length() < 0.65','&& (carriage?carriage.speed(ball):ball.velocity.length()) < 0.65');
}
