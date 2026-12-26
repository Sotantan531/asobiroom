import { road } from '../../src/mini/feature/stage/temple';
import { readFileSync, writeFileSync } from 'node:fs';
import { v, type Batch, type V } from '../../src/mini/feature/stage/mesh';
import { shoreline } from '../../src/mini/feature/stage/shore';
import { bake } from './light';
function light(name: string, b: Batch, sun: V, n: number, count: number) {
  const path = 'src/mini/feature/stage/' + name + '.bin';
  const g = b.geometry();
  console.time(name);
  const bytes = bake(g, sun, n, count);
  if (process.argv.includes('--check')) {
    if (!readFileSync(path).equals(bytes)) throw Error('Lighting data changed for ' + name);
  } else writeFileSync(path, bytes);
  console.timeEnd(name);
  console.log(b.size, 'vertices', g.getIndex()!.count / 3, 'triangles');
}
if (!process.argv.includes('--jungle')) light('shore', shoreline(), v(-5.5, 11, -4.6), 1536, 30);

if (!process.argv.includes('--shore'))
  for (const i of [0, 1, 2]) light('jungle-' + i, road(i), v(-6.2, 11.8, 4.4), 1152, 24);
