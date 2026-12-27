// node pack.mjs ONE.ndjson THREE.ndjson FIVE.ndjson > puzzles.js
import { readFileSync } from 'node:fs';
const rows=process.argv.slice(2).flatMap(path=>readFileSync(path,'utf8').trim().split('\n').filter(Boolean).map(line=>JSON.parse(line)));
console.log('// Original tsume positions composed by problems.mjs.');
console.log('export const lessons=[\n  '+rows.map(row=>JSON.stringify(row)).join(',\n  ')+'\n];');
