import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
const {featureOverlay}=await import(pathToFileURL(resolve(dirname(process.argv[3]),'next-gateway.mjs')));
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const assets=JSON.parse(readFileSync(process.argv[2],'utf8').split('\n')[1].slice(13,-1));
const result={};
for(const name of ['choice-ten','dobon-quiz']){
  const path='/guides/'+name+'/';
  const source=gunzipSync(Buffer.from(assets[path+'index.html'][1],'base64')).toString();
  const response=await featureOverlay({method:'GET'},path,new Response(source));
  const html=await response.text();
  assert(html.includes('id="quick-practice"')&&html.includes('#study-'));
  result['/dev/platform/features'+path]=html;
}
console.log(JSON.stringify(result));
