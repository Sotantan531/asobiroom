// Offline only. Usage: node delta.mjs ORIGINAL_DIST_DEV CANDIDATE_DIST_DEV
// The manifest keys are relative to each dist-dev, with no leading slash.
// Obsolete means "not in the new tree"; this tool never removes anything.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

function inventory(root) {
  const folder = resolve(root);
  if (!lstatSync(folder).isDirectory()) throw Error('Expected a development build directory');
  const files = [];
  function visit(path) {
    for (const item of readdirSync(path, { withFileTypes: true })) {
      const name = resolve(path, item.name);
      if (item.isDirectory()) {
        visit(name);
        continue;
      }
      const key = relative(folder, name).split(sep).join('/');
      if (!item.isFile() || !/^(?:[a-zA-Z0-9_@-]+\/)*[a-zA-Z0-9_.@-]+$/.test(key) || key.includes('..'))
        throw Error('Unexpected development asset ' + key);
      const bytes = readFileSync(name);
      files.push([key, [bytes.length, createHash('sha256').update(bytes).digest('hex')]]);
    }
  }
  visit(folder);
  const page = readFileSync(resolve(folder, 'index.html'), 'utf8');
  if (
    !page.includes('data-game="asobi-island"') ||
    !page.includes('data-home="/dev/"') ||
    !page.includes('data-experimental')
  )
    throw Error('Expected ASOBI ISLAND preview mode');
  return Object.fromEntries(files.sort(([a], [b]) => (a === b ? 0 : a < b ? -1 : 1)));
}
export function delta(before, after) {
  const original = inventory(before),
    candidate = inventory(after);
  const changed = Object.fromEntries(
    Object.entries(candidate).filter(
      ([k, [n, digest]]) => original[k]?.[0] !== n || original[k]?.[1] !== digest,
    ),
  );
  const obsolete = Object.fromEntries(Object.entries(original).filter(([k]) => !Object.hasOwn(candidate, k)));
  return { original, candidate, changed, obsolete };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 4) throw Error('node delta.mjs ORIGINAL_DIST_DEV CANDIDATE_DIST_DEV');
  const report = delta(...process.argv.slice(2));
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  for (const [key, list] of Object.entries(report)) {
    const rows = Object.values(list);
    console.error(
      key,
      rows.length,
      'files',
      rows.reduce((n, [size]) => n + size, 0),
      'bytes',
    );
  }
}
