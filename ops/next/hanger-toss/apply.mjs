import {readFileSync} from 'node:fs';
import {join,media} from './join.mjs';
const assets=['travel.js','journal.js','director.js','chronicle.js','postcards.js','desk.js','weather.js','travel.css','catalog.js','wire.js','diorama.js','fittings.js'];
export function apply(files){
  const copy={};
  const edit=(file,a,b)=>{
    const key='hanger-toss/'+file;
    const original=copy[key]??files[key];
    if(typeof original!=='string'||original.split(a).length!==2)throw Error('Review '+key+' near '+a.slice(0,48));
    copy[key]=original.replace(a,()=>b);
  };
  for(const path of assets){
    const key='next/hanger-toss/'+path;
    if(Object.hasOwn(files,key))throw Error('Reserved '+key);
    copy[key]=readFileSync(new URL(path,import.meta.url),'utf8');
  }
  const sim=(a,b)=>edit('simulation.js',a,b);
  sim('export const LIMIT',`import {tune, washline, unpin, air, rail, courseSpec, releaseModel} from '../next/hanger-toss/wire.js';

export const LIMIT`);
  sim('  let level = 1;',`  let level = 1, tour = null, spec = STAGE_SPEC[1], clothes = [], budget = 3;`);
  sim('    const spec = STAGE_SPEC[level];','    unpin(world, clothes);');
  sim('    activate(0);',`    activate(0);
    if (tour) clothes = washline(CANNON,world,rodBody,ROD,tour,hangerMat);`);
  sim('  function load(n, boxes = []) {','  function load(n, boxes = [], map = null) {');
  sim('    [START.x, START.y, START.z] = STAGE_SPEC[level].start;',`    unpin(world, clothes);
    tour = map;
    budget = 3;
    spec = tour ? courseSpec(tour) : STAGE_SPEC[level];
    world.gravity.y = tour ? -G * tour.gravity / 100 : -G;
    [START.x, START.y, START.z] = spec.start;`);
  sim('    flight = flightModel(level, START, ROD, HOOK);\n    reset();',`    reset();
    flight = tour ? releaseModel(tour,START,ROD) : flightModel(level, START, ROD, HOOK);`);
  sim('    if (level !== 8) return;\n    const r = racks[0],','    if (level !== 8) { if(tour)motionTime += dt; return; }\n    const r = racks[0],');
  sim('      next = 0.76 * Math.sin','      next = tour ? rail(tour,motionTime+dt) : 0.76 * Math.sin');
  sim('    return !winner && now - lastThrowAt', '    return (!tour || throws < budget) && !winner && now - lastThrowAt');
  sim('speed, STAGE_SPEC[level].spin','speed, spec.spin');
  sim('    body.updateMassProperties();\n    world.addBody(body);',`    body.updateMassProperties();
    if(tour)tune(body);
    else body.collisionFilterMask = 1;
    world.addBody(body);`);
  sim("      const floor = floors.has(e.body),",`      if(tour && e.body.collisionFilterGroup >= 2){
        if(e.body.collisionFilterGroup === 4) b.garmentHit = true;
        else b.frameHit = true;
      }
      const floor = floors.has(e.body),`);
  sim("        emit(metal ? 'metal' : 'wood', b, speed);","        emit(metal ? 'metal' : tour && e.body.collisionFilterGroup === 4 ? 'cloth' : 'wood', b, speed);");
  sim('      if (!b.closest || dist < b.closest.dist) b.closest = g;',`      if(tour) {
        b.crest=Math.max(b.crest||0,p.y);
        b.revolutions=(b.revolutions||0)+b.body.angularVelocity.length()*dt/(2*Math.PI);
        if(!b.closest||dist<b.closest.dist)b.closestAt=b.age;
        if(g.deep)b.entered=true;
        if(b.age>7.5) {
          if(!b.failed) emit('miss',b);
          release(b);
          continue;
        }
      }
      if (!b.closest || dist < b.closest.dist) b.closest = g;`);
  sim('        if (b.age > 6 || (b.failed', '        if (b.age > (tour ? 7.5 : 6) || (b.failed');
  sim('(!active.length && level !== 8)','(!active.length && level !== 8 && !tour?.gust)');
  sim('    world.step(STEP);',`    if(tour) {
      for(const b of active)air(tour,motionTime-STEP,b.body);
      for(const g of clothes)air(tour,motionTime-STEP,g.body,true);
    }
    world.step(STEP);`);
  sim('    get flight() {',`    set budget(n){if(tour && Number.isInteger(n) && n >= 1 && n <= 3)budget=n;},
    get budget(){return budget;},
    get tour() {return tour;},
    get spec() {return spec;},
    get clothes() {return clothes;},
    get flight() {`);
  edit('lens.js','spec = STAGE_SPEC[level];','spec = sim.spec ?? STAGE_SPEC[level];');
  edit('lens.js','const spec = STAGE_SPEC[level],','const spec = sim.spec ?? STAGE_SPEC[level],');
  edit('lens.js','(level === 8 ? 1.35 : 0.6)','(spec.extent ?? (level === 8 ? 1.35 : 0.6))');
  edit('sparks.js','const cream =',"import {freeFlight} from '../next/hanger-toss/wire.js';\nconst cream =");
  edit('sparks.js','      v.y = v.y * damp - G * STEP;','      v.y = v.y * damp + freeFlight(sim,aim,STEP,i,v) * STEP;');
  join(edit,files);
  media(edit);
  Object.assign(files,copy);
}
