// Each row was first detected by a WebGL object-ID pass at 812 × 375.
// Keep those narrow reveals reproducible without a GPU.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {buildMap} from '../../../sector-11/world/map.js';
import {createSpace} from '../../../sector-11/sim/space.js';
import {createVision} from '../../../sector-11/sim/vision.js';
import {doorShape,gateShape,grilleShapes,alignGrille} from '../../../sector-11/sim/shapes.js';
import {geometry} from './packed.mjs';
const rows=JSON.parse(readFileSync(new URL('../qa/witnesses.json',import.meta.url)));
const map=buildMap();
for(const {j,eye,h,angles,progress} of rows){
  assert.equal(angles.length,map.doors.length);
  assert.equal(progress.length,map.gates.length);
  const devices=[
    ...map.doors.map((d,i)=>doorShape(d,angles[i])),
    ...map.gates.flatMap((g,i)=>{
      const z=gateShape(g,progress[i]);
      return [z,...alignGrille(grilleShapes(g),z)];
    }),
  ];
  const sight=createVision(createSpace(map,devices),geometry);
  sight.setCamera(eye,812/375);
  assert.equal(sight.visible(h),true,`Missed ${eye.room} → ${h.room} #${j}`);
}
console.log('PASS all previous pixel witnesses',rows.length);
