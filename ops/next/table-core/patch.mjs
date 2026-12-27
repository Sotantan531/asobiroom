// DEV build only. Check every anchor before mutating the shared refresh map.
import { readFileSync } from 'node:fs';

export function patch(files, owner) {
  const changed = Object.create(null);
  function edit(path, needle, text) {
    const s = changed[path] ?? files[path];
    const p = s?.indexOf(needle);
    if (!needle || p == null || p < 0 || s.indexOf(needle, p + 1) >= 0)
      throw Error('Missing or ambiguous DEV anchor in ' + path + ' near ' + needle.slice(0, 80));
    changed[path] = s.slice(0, p) + text + s.slice(p + needle.length);
  }
  const read = path => readFileSync(new URL(path, owner), 'utf8');
  function add(path, file) {
    const source = read(file);
    if ((path in files && files[path] !== source) || (path in changed && changed[path] !== source))
      throw Error('Refusing to overwrite ' + path);
    changed[path] = source;
  }
  return { edit, add, read, commit() { Object.assign(files, changed); } };
}
