import {readFileSync} from 'node:fs';
import {pack} from './bundle.mjs';
import {hooks} from './hooks.mjs';
import {layout} from './layout.mjs';
import {studio} from './studio.mjs';
import {drive} from './drive.mjs';
const source=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const dev='labs/medal-pusher/',extra='next/medal-pusher/';
export function gameSources(){
  const src={};
  for(const name of ['visitor.js','machinery.js','signals.js','conductor.js','projection.js',
    'store.js','keeps.js','engraving.js','casting.js','attractions.js','feeder.js','lens.js',
    'painter.js','skypark.js','flat.js','parade.js','gallery.js','sector.js','score.js','fair.js',
    'strip.js','film.js','plate.js','hall.css','entrance.css']){
    src[name]=source(name);
  }
  return src;
}
export function apply(files){
  const edits={};
  if(Object.keys(files).some(p=>p.startsWith(extra)))throw Error('Medal overlay conflict');
  function change(name){
    const path=dev+name;
    return (match,next)=>{
      const src=edits[path]??files[path];
      if(!src||src.split(match).length!==2)throw Error('Medal review '+path+' '+match.slice(0,50));
      edits[path]=src.replace(match,()=>next);
    };
  }
  drive(change);studio(change);layout(change,source);hooks(change);
  const built=pack(gameSources());
  for(const [k,v]of Object.entries(built))edits[extra+k]=v;
  const host={
    'game.js':['store','fair'],'mint.js':['engraving'],
    'studio.js':['attractions','feeder','lens'],
    'physics.js':['projection'],'engine.js':['conductor']
  };
  for(const [file,imports]of Object.entries(host)){
    const dest=file==='physics.js'||file==='engine.js'?'machinery':'visitor';
    for(const name of imports)change(file)('../../'+extra+name+'.js','../../'+extra+dest+'.js');
  }
  change('index.html')('    <link rel="stylesheet" href="/dev/refresh/next/medal-pusher/hall.css" />\n','');
  Object.assign(files,edits);
}
