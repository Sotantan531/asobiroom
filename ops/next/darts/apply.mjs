// Integrate only into the selected, authorized DEV client export. A missing
// or repeated anchor is an upstream change, not permission to guess a merge.
import {readFileSync} from 'node:fs';
import {connect} from './connect.mjs';
const read = file=>readFileSync(new URL(file,import.meta.url),'utf8');
export function apply(files) {
  const changes = Object.create(null);
  function edit(file,from,to) {
    const key='darts/'+file;
    const source=changes[key] ?? files[key];
    if(typeof source!=='string'||source.split(from).length!==2) throw Error('Darts DEV build differs: '+file+' / '+from.slice(0,78));
    changes[key]=source.replace(from,()=>to);
  }
  function add(file,source) {
    const path='next/darts/'+file;
    if (Object.hasOwn(files,path)) throw Error('Darts DEV path already occupied: '+file);
    changes[path]=source;
  }
  connect(edit);
  // Existing scripts are classic scripts, so expose a single narrow adapter.
  // The heavier venue and replay modules are imported on demand.
  const sections=['physics','grip','profile','link','events','club'];
  add('club.js',"const DartClub=(()=>{'use strict';\n"+sections.map(s=>read(s+'.js')).join('\n')+'\n})();');
  for(const file of ['club.css','lounge.js','stage.js','cinema.js']) add(file,read(file));
  Object.assign(files,changes);
}
