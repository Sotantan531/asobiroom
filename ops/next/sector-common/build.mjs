// Patch selected, verified DEV refresh assets in memory. Validate the complete
// chapter before mutating the caller's map; this also rejects applying twice.
import { readFileSync } from 'node:fs';

export function editChapter(files, chapter, source) {
  const changes = Object.create(null);
  const read = path => changes[path] ?? files[path];
  const include = (path, url) => {
    const body = readFileSync(url, 'utf8');
    if (read(path) !== undefined && read(path) !== body) throw Error('DEV collision: ' + path);
    changes[path] = body;
  };
  return {
    asset(...names) {
      for (const name of names) include('next/' + chapter + '/' + name, new URL(name, source));
    },
    common(...names) {
      for (const name of ['archive.js','records.js','passport.js',...names])
        include('next/sector-common/' + name, new URL(name, import.meta.url));
    },
    reuse(chapter,...names) {
      for (const name of names) include('next/' + chapter + '/' + name, new URL('../'+chapter+'/'+name, import.meta.url));
    },
    replace(path, from, to) {
      const text = read(path);
      if (typeof text !== 'string' || !from || text.split(from).length !== 2) {
        throw Error('Missing or ambiguous anchor in ' + path + ': ' + from.slice(0, 65));
      }
      changes[path] = text.replace(from, () => to);
    },
    finish() {
      Object.assign(files, changes);
    },
  };
}
