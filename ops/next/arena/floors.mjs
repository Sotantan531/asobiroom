// Use the exact existing floor geometry and carry-over rules in the
// browser and Worker. Load only the reviewed game file, never a private
// input map in its entirety into the Worker.
import {readFileSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {sha} from '../assets.mjs';
const expected='e409e4dea4950a22b763b4341abaf9dc7786e5ede40dc360d8613d7ad752ae3a';
const entry='labs/sky-stack/floors.js';

export function reviewedFloors(){
  let source;
  if(process.env.NEXT_SKY_FLOORS)source=readFileSync(process.env.NEXT_SKY_FLOORS,'utf8');
  else if(process.env.NEXT_VENDOR&&existsSync(resolve(dirname(process.env.NEXT_VENDOR),'src',entry)))
    source=readFileSync(resolve(dirname(process.env.NEXT_VENDOR),'src',entry),'utf8');
  else if(process.argv[3]&&process.argv[2]!=='bundle'&&existsSync(process.argv[3]))
    source=JSON.parse(readFileSync(process.argv[3],'utf8'))[entry];
  if(!source||sha(source)!==expected)throw Error('Set NEXT_SKY_FLOORS to the verified DEV labs/sky-stack/floors.js');
  return source;
}
export const floorsPlugin={
  name:'sky-geometry',
  setup(build){
    build.onResolve({filter:/^\.\.\/\.\.\/labs\/sky-stack\/floors\.js$/},args=>{
      if(!args.importer.endsWith('/sky-stack/lift.js'))throw Error('Unexpected import of the floor verifier');
      return {path:entry,namespace:'sky'};
    });
    build.onLoad({filter:/.*/,namespace:'sky'},()=>({contents:reviewedFloors(),loader:'js'}));
  }
};
