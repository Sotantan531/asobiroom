// Course cards are 68–168 CSS px. Keep the original 640px image for
// large detail dialogs, and generate responsive sizes only for the picker.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {legacy,root} from './pack.mjs';
const sharp=createRequire(import.meta.url)('sharp');
const ids=['kyudo','bowling','billiards','darts','gunman','crystal-pop','new-year-jump','otoshidama-gacha'];
export async function smallPicks(files,path=process.env.NEXT_PRIX_SOURCE){
  const key=root+'/grand-prix/venue.mjs';
  const source=files[key];
  let body=source;
  for(const [from,to] of [
    ['export function cover(id){', "export function cover(id,pick=''){"],
    ["  image.src='../thumbs/'+id+'-tile.webp';",`  if(pick){
    image.sizes=pick==='manual'?'76px':'(max-width:720px) calc(25vw - 9px), 128px';
    image.srcset='./tiles/'+id+'-256.webp 256w, ./tiles/'+id+'-384.webp 384w, ../thumbs/'+id+'-tile.webp 640w';
    image.decoding='async';
  }
  image.src='../thumbs/'+id+'-tile.webp';`],
    ['action.append(cover(id),','action.append(cover(id,"auto"),'],
    ['hint.replaceChildren(cover(select.value))','hint.replaceChildren(cover(select.value,"manual"))']
  ]){
    if(body.split(from).length!==2)throw Error('Review GP images');
    body=body.replace(from,()=>to);
  }
  const old=legacy(path);
  let bytes=0;
  for(const id of ids){
    const file='/thumbs/'+id+'-tile.webp';
    const webp=files[root+file]||gunzipSync(Buffer.from(old[file][1],'base64'));
    if(!webp.equals(readFileSync(new URL('../../..'+file,import.meta.url))))throw Error('GP covers changed');
    const image=sharp(webp,{limitInputPixels:640*360,failOn:'warning'});
    const meta=await image.metadata();
    if(meta.width!==640||meta.height!==360||meta.format!=='webp')throw Error('GP source size');
    for(const w of [256,384]){
      const out=root+'/grand-prix/tiles/'+id+'-'+w+'.webp';
      const buffer=await image.clone().resize(w,w*9/16).webp({quality:85,effort:5,smartSubsample:true}).toBuffer();
      if(Object.hasOwn(files,out)||buffer.length>webp.length||buffer.length<500)throw Error('GP tile '+id);
      files[out]=buffer;
      bytes+=buffer.length;
    }
  }
  files[key]=body;
  return bytes+Buffer.byteLength(body)-Buffer.byteLength(source);
}
