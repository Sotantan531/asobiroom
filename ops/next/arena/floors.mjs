// Share reviewed geometry between a browser and the DEV score verifier.
// The private game source maps never become part of the Worker bundle.
import {readFileSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {sha} from '../assets.mjs';

const files=[
  ['NEXT_SKY_FLOORS','sky-stack/floors.js','sky-stack/lift.js',
    'e409e4dea4950a22b763b4341abaf9dc7786e5ede40dc360d8613d7ad752ae3a'],
  ['NEXT_CROON_MOTION','croon/motion.js','croon/mechanics.js',
    'dba31a6a16f12b5bc27fc0607c0a1aec609d0437c2a8a5465f58e0cd42e9476d']
];
function reviewed([key,path,,expected]){
  const entry='labs/'+path;
  let source;
  if(process.env[key])source=readFileSync(process.env[key],'utf8');
  else if(process.env.NEXT_VENDOR&&existsSync(resolve(dirname(process.env.NEXT_VENDOR),'src',entry)))
    source=readFileSync(resolve(dirname(process.env.NEXT_VENDOR),'src',entry),'utf8');
  else if(process.argv[3]&&process.argv[2]!=='bundle'&&existsSync(process.argv[3]))
    source=JSON.parse(readFileSync(process.argv[3],'utf8'))[entry];
  if(!source||sha(source)!==expected)throw Error('Set '+key+' to the verified DEV '+entry);
  return source;
}
export const reviewedFloors=()=>reviewed(files[0]);
export const floorsPlugin={
  name:'arena-geometry',
  setup(build){
    build.onResolve({filter:/^\.\.\/\.\.\/labs\/(sky-stack\/floors|croon\/motion)\.js$/},args=>{
      const found=files.find(row=>args.path==='../../labs/'+row[1]);
      if(!found||!args.importer.endsWith('/'+found[2]))throw Error('Unexpected game geometry');
      return {path:found[1],namespace:'arena-geometry'};
    });
    build.onLoad({filter:/.*/,namespace:'arena-geometry'},args=>({
      contents:reviewed(files.find(row=>row[1]===args.path)),loader:'js'
    }));
  }
};
