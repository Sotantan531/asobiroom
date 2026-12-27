import {base} from './asset-base.mjs'
import {readFileSync} from 'node:fs'
import {roomQR} from '../core/qr.mjs'
const [folder,edition]=process.argv.slice(2)
const files=base(folder)
if(edition!=='base'){
  const {apply}=await import('./apply.mjs')
  apply(files)
  const k='treasure-rail/index.html'
  files[k]=files[k].replace('</head>','<script data-game="treasure-rail" src="/dev/refresh/next/core/start.js"></script></head>')
  for(const name of ['start.js','sheet.js','sheet.css','film.js'])files['refresh/next/core/'+name]=readFileSync(new URL('../core/'+name,import.meta.url),'utf8')
  files['refresh/next/core/qr.js']=roomQR()
}
process.stdout.write(JSON.stringify(files))
