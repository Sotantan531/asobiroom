// Apply a reviewed renderer-only update to the current authenticated preview.
// The shared asset table also contains games with newer work than the Git
// checkout. Never generate it from the repository or replace unrelated bytes.
export async function gardenSurface(installed, request) {
  const { revision, from, changes } = request;
  const assets = 'refresh-assets.mjs', gateway = 'refresh-gateway.mjs';
  const marker = /^[a-f0-9]{40}$/;
  function demand(ok, what) {
    if (!ok) throw Error('Garden DEV precondition failed for ' + what);
  }
  function swap(body, before, after, key) {
    const p = body.indexOf(before);
    demand(p !== -1 && p === body.lastIndexOf(before), key);
    return body.slice(0, p) + after + body.slice(p + before.length);
  }
  const bytes = new TextEncoder();
  async function hash(s) {
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.encode(s)));
    return Array.from(d, v => v.toString(16).padStart(2,'0')).join('');
  }
  const entry = 'sector-01/index.html', prefix='export default ';
  demand(marker.test(revision) && marker.test(from), 'revision');
  const allowed = ['materials.js','shaders.js','garden.js','webgl.js'];
  const items = Object.keys(changes).sort();
  demand(items.length && items.every(k => allowed.includes(k)), 'renderer scope');
  const input = installed[assets];
  demand(input.startsWith(prefix+'{') && input.endsWith('};\n'), 'asset envelope');
  const table = JSON.parse(input.slice(prefix.length, -2));
  const encode = (k, text) => JSON.stringify(k)+':'+JSON.stringify(text);
  let body = input;
  for (const file of items) {
    const path = 'sector-01/'+file, edit = changes[file];
    const previous = table[path];
    demand(typeof previous === 'string' && previous.length, path);
    demand(typeof edit.source === 'string' && edit.source.length && await hash(edit.source) === edit.after, path+' source');
    const actual = await hash(previous);
    demand(actual === edit.before || actual === edit.after, path+' previous');
    body = swap(body, encode(path,previous), encode(path,edit.source), path);
  }
  const stamp = id => '<meta name="asobiroom-preview" content="'+id+'">';
  const html = table[entry];
  demand(html.includes('name="robots" content="noindex,nofollow,noarchive"'), 'private index');
  const next = html.includes(stamp(revision)) ? html : swap(html,stamp(from),stamp(revision),entry);
  body = swap(body,encode(entry,html),encode(entry,next),entry);
  // Verify the entire parsed table including all other garden assets.
  const checked = JSON.parse(body.slice(prefix.length, -2));
  demand(Object.keys(checked).length === Object.keys(table).length, 'asset count');
  const edits = Object.fromEntries(items.map(f=>['sector-01/'+f, changes[f].source]));
  edits[entry] = next;
  for (const [k,v] of Object.entries(table)) {
    demand(checked[k] === (Object.hasOwn(edits,k) ? edits[k] : v), k);
  }

  let routing=installed[gateway];
  demand(routing.includes("'Cache-Control':'private, no-store'") &&
         routing.includes("const prefix='/dev/refresh/';"), 'private route');
  const base = /^  if\(key==='sector-01\/hud\.js'\)meta\['X-Asobiroom-Preview'\]='[a-f0-9]{40}';$/gm;
  const found = routing.match(base);
  demand(found?.length === 1, 'garden header anchor');
  const tag = ' // Garden surface revision';
  const override = '  if('+JSON.stringify(Object.keys(edits).sort())+
    ".includes(key))meta['X-Asobiroom-Preview']='"+revision+"';" + tag;
  const old = routing.split('\n').filter(line => line.endsWith(tag));
  demand(old.length <= 1, 'header count');
  if (old.length) {
    const paths = old[0].match(/^  if\((\[.*\])\.includes\(key\)\)meta\['X-Asobiroom-Preview'\]='([a-f0-9]{40})';/);
    demand(paths && [from,revision].includes(paths[2]), 'previous header');
    const names = JSON.parse(paths[1]);
    demand(names.every(path => path===entry || allowed.some(f => path==='sector-01/'+f)), 'previous header paths');
    routing = swap(routing, found[0]+'\n'+old[0], found[0]+'\n'+override, gateway);
  } else {
    routing = swap(routing, found[0], found[0]+'\n'+override, gateway);
  }
  return { [assets]: body, [gateway]: routing };
}
