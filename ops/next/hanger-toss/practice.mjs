// Two distinct titles used to import the same game.js. Do not make the
// practice page depend on tour controls which exist only on the main page.
export function preservePractice(files,original){
  const source='hanger-toss/game.js';
  const loader='labs/trick-shot-room/game.js';
  const isolated='next/hanger-toss/practice.js';
  if(!Object.hasOwn(original,loader))throw Error('Include current Trick Shot Room in the DEV input');
  const key="../../"+source+"?v=20261221";
  const from="from './";
  if(original[source].split(from).length!==10||files[loader].split(key).length!==2||
    Object.hasOwn(files,isolated)||files[loader]!==original[loader])throw Error('Check the training entry point');
  files[isolated]=original[source].replaceAll(from,"from '/dev/refresh/hanger-toss/");
  files[loader]=files[loader].replace(key,'/dev/refresh/'+isolated);
}
