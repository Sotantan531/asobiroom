// Test-only reader for an authorized, local archive of the original rail branch.
// The deployed build supplies the text subset itself.
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
export function base(directory){
  const out={}
  const path=join(directory,'treasure-rail')
  for(const file of readdirSync(path)) {
    if(!/^[a-z0-9-]+\.(?:html|js|mjs|css)$/.test(file))continue
    let text=readFileSync(join(path,file),'utf8')
    if(file.endsWith('.html'))text=text.replaceAll('../asobi-runtime.js','./asobi-runtime.js')
    if(file.endsWith('.js'))text=text.replaceAll('../billiards/vendor/','./vendor/')
    out['treasure-rail/'+file]=text
  }
  if(Object.keys(out).length!==11)throw Error('Expected the 11 rail source files from 5e6b91e')
  return out
}
