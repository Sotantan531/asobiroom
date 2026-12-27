// Load the actual transformed browser modules from an authorized local map.
// No filesystem exports of the private bundle, network or browser required.
import { readFileSync } from 'node:fs';
import { SourceTextModule } from 'node:vm';

export const fixtures = (...paths) => Object.assign({},...paths.map(p=>JSON.parse(readFileSync(p,'utf8'))));
export function modules(files) {
  const cache = new Map();
  function obtain(path) {
    if (cache.has(path)) return cache.get(path);
    const source = files[path];
    if (typeof source !== 'string') throw Error('Unmapped fixture module '+ path);
    const module = new SourceTextModule(source, {identifier:path});
    cache.set(path,module);
    return module;
  }
  const link = (specifier, parent) => {
    const url = new URL(specifier,'https://invalid.test/dev/refresh/'+parent.identifier);
    if (url.host!=='invalid.test' || !url.pathname.startsWith('/dev/refresh/')) throw Error('External import blocked');
    return obtain(url.pathname.slice('/dev/refresh/'.length));
  };
  return async path => {
    const module = obtain(path);
    if (module.status==='unlinked') await module.link(link);
    if (module.status==='linked') await module.evaluate();
    return module.namespace;
  };
}
