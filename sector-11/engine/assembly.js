import {lining} from '../scene/lining.js';
import {markers} from '../scene/inscriptions.js';
import {brocade} from '../scene/brocade.js';
import {lapidary} from '../scene/lapidary.js';
import {echoes} from '../scene/echoes.js';
import {precinct} from '../scene/precinct.js';
import {court} from '../scene/court.js';
import {doors} from '../scene/joinery.js';
import {machinery} from '../scene/machinery.js';
import {relics} from '../scene/relics.js';
import {masonry} from '../scene/masonry.js';
import {bookcases} from '../scene/library.js';
import {stairs} from '../scene/stairs.js';
import {furnishing,hunters} from '../scene/workshop.js';

// Shared by the live renderer and the offline topology and clearance audits.
// Yield at asset boundaries so layout, input and the progress animation keep
// running during the build on small devices.
export function* architecture(yard,map){
  yield* masonry(yard,map);
  yield .43;
  yield* stairs(yard,map);
  yield .5;
  return yield* bookcases(yard,map);
}

export function* assemble(yard,map,maps,u,secret){
  yield .65;
  const props=furnishing(yard,map);
  yield .663;
  markers(yard,map);
  yield .67;
  brocade(yard,props.others);
  yield .68;
  lining(yard,props.others);
  yield .69;
  yield* court(yard,props.others,map);
  yield .76;
  precinct(yard,map);
  yield .78;
  lapidary(yard,map,props.others);
  yield .81;
  const events=echoes(yard,map,props,maps,u);
  yield .832;
  const updateMachines=machinery(yard,map,props);
  yield .85;
  const updateHunters=hunters(yard,map,u);
  const mensa=yard.put('altar',map.gates[0],{dynamic:true});
  const updateDoors=yield* doors(yard,map,secret,mensa);
  yield .90;
  const updateSites=relics(yard,map,u);
  yield .94;
  yield* yard.commit();
  return {events,updateMachines,updateHunters,updateDoors,updateSites};
}
