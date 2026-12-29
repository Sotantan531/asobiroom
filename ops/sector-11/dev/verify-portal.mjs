// Pure checks for the installed authenticated DEV worker. Run in the
// connector with GET .../content/v2. Never persist any shared module,
// cookie, deployment credential, database identifier or binding value.
export function readModules(raw){
  const fail=()=>{throw Error('Unexpected DEV module envelope');};
  if(typeof raw!=='string'||!raw.startsWith('--'))fail();
  const edge=raw.slice(0,raw.indexOf('\r\n'));
  if(edge.length>120||edge.length<6)fail();
  const chunks=raw.split(edge);
  if(chunks.shift()!==''||chunks.pop().trim()!=='--')fail();
  const modules=Object.create(null);
  for(const chunk of chunks){
    const n=chunk.indexOf('\r\n\r\n');
    if(n<0||!chunk.endsWith('\r\n'))fail();
    const heading=chunk.slice(0,n);
    const parsed=/^Content-Disposition: form-data; name="([^"]+)"; filename="([^"]+)"\r?$/im.exec(heading);
    if(!parsed||parsed[1]!==parsed[2]||!/^Content-Type: application\/javascript\+module\r?$/im.test(heading))fail();
    const name=parsed[1];
    if(!/^[\w./-]+\.m?js$/.test(name)||name.includes('..')||name in modules)fail();
    const part=chunk.slice(n+4,-2);
    if(part.includes('\ufffd')||!part.length)fail();
    modules[name]=part;
  }
  for(const file of ['worker.js','home-library.mjs','dev-progress.mjs'])if(!(file in modules))fail();
  return modules;
}

export async function inspectModules(modules){
  const own=['worker.js','home-library.mjs','dev-progress.mjs','cathedral-preview.mjs'];
  async function digest(data){
    const result=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
    return Array.from(result,x=>x.toString(16).padStart(2,'0')).join('');
  }
  const all=[],other=[],encoder=new TextEncoder();
  let bytes=0;
  for(const path of Object.keys(modules).sort()){
    const encoded=encoder.encode(modules[path]);
    bytes+=encoded.byteLength;
    const item=[path,encoded.byteLength,await digest(encoded)];
    all.push(item);
    if(!own.includes(path))other.push(item);
  }
  const signature=values=>digest(encoder.encode(JSON.stringify(values)));
  return {count:all.length,bytes,untouched:other.length,
    shared:await signature(other),all:await signature(all)};
}

export function verifyBindings(before,after,service='asobiroom-sector-11-dev'){
  if(!Array.isArray(before)||!Array.isArray(after))throw Error('Missing DEV inventory');
  const prior=before.filter(b=>b.name!=='CATHEDRAL_PREVIEW');
  const next=after.filter(b=>b.name!=='CATHEDRAL_PREVIEW');
  const unique=a=>new Set(a.map(b=>b.name)).size===a.length;
  const expected=after.find(b=>b.name==='CATHEDRAL_PREVIEW');
  if(!unique(before)||!unique(after)||prior.length!==next.length||
      expected?.type!=='service'||expected.service!==service)
    throw Error('DEV inventory or private destination changed');
  // Compare all returned fields in memory. Secrets are inherited from the
  // reviewed source, never sent from the client. Only report counts.
  const canonical=b=>JSON.stringify(Object.entries(b).sort(([x],[y])=>x.localeCompare(y)));
  for(const a of prior){
    const b=next.find(t=>t.name===a.name);
    if(!b||canonical(a)!==canonical(b))throw Error('DEV binding mismatch');
  }
  return {preserved:prior.length,total:after.length};
}
