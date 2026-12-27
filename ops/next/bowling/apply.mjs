// Patch only the selected client export. Stage edits locally so source drift
// cannot publish a partially-upgraded lane or replace a concurrent game.
import {readFileSync} from 'node:fs';
import {physics} from './physics.mjs';
import {screen} from './screen.mjs';

export function apply(files) {
  const changes = Object.create(null);
  function replace(file, before, after) {
    const path = 'bowling/' + file;
    const source = changes[path] ?? files[path];
    if (typeof source !== 'string' || source.split(before).length !== 2)
      throw Error('Bowling DEV build differs: ' + file + ' / ' + before.slice(0, 90));
    changes[path] = source.replace(before, () => after);
  }
  physics(replace);
  screen(replace);
  for (const file of ['modes.js', 'club.js', 'equipment.js', 'overlay.js', 'club.css']) {
    const path = 'next/bowling/' + file;
    if (Object.hasOwn(files, path)) throw Error('Bowling DEV asset already exists: ' + path);
    changes[path] = readFileSync(new URL(file, import.meta.url), 'utf8');
  }
  Object.assign(files, changes);
}
