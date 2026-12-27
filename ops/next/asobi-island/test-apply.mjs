// node test-apply.mjs PATH/TO/ca39305e/dev/asobi-island PREPARED/dev/asobi-island
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { apply, inputs } from './apply.mjs';

const [source, candidate] = process.argv.slice(2);
if (!source || !candidate) throw Error('Specify the source and candidate game directories');
const read = (tree, path) => readFileSync(join(tree, path), 'utf-8');
const pristine = Object.fromEntries(inputs.map((path) => [path, read(source, path)]));
const original = { ...pristine };
const collision = 'src/post/office.ts';

for (const path of inputs) {
  for (const value of [undefined, original[path] + '\n']) {
    const changed = { ...pristine, [path]: value };
    const snapshot = { ...changed };
    assert.throws(() => apply(changed), /changed/);
    assert.deepEqual(changed, snapshot);
  }
}
const worker = { 'server/worker.ts': read(source, 'server/worker.ts') };
const other = { ...pristine, ...worker, [collision]: 'owned elsewhere' };
const snapshot = { ...other };
assert.throws(() => apply(other), /collision/);
assert.deepEqual(other, snapshot);
const out = { ...pristine, ...worker };
apply(out);
assert.equal(worker['server/worker.ts'], out['server/worker.ts']);
assert.throws(() => apply(out), /changed/);
assert.deepEqual(pristine, original);
for (const key of Object.keys(out)) {
  assert.equal(read(candidate, key), out[key], key);
}
function paths(root, folder) {
  return readdirSync(join(root, folder)).flatMap((item) => {
    const p = join(folder, item);
    return statSync(join(root, p)).isDirectory() ? paths(root, p) : [p];
  });
}
const base = ['server', 'src', 'ops', 'public', 'tests', 'tools'].flatMap((path) => paths(source, path));
for (const file of [...base, 'package-lock.json', 'package.json', 'vite.config.ts', 'index.html']) {
  if (!inputs.includes(file))
    assert(readFileSync(join(source, file)).equals(readFileSync(join(candidate, file))), file);
}
assert.deepEqual(
  paths(candidate, 'src/post').sort(),
  Object.keys(out)
    .filter((path) => path.startsWith('src/post/'))
    .sort(),
);
console.log('Island source checks, collision handling and unchanged legacy files passed:', base.length);
