// Photographs never leave the browser. A separate, bounded photo roll
// holds at most one small frame per species, independent of the quiz log.
import {specimen} from './creatures.js';

export const gradeLabel=n=>['','発見','よく撮れた','中心ぴったり'][n];
export const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);
const formatDate=time=>new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'numeric',day:'numeric'}).format(time);

export function print(canvas,species,scene,grade){
  const pic=document.createElement('canvas'),w=1200;
  const h=Math.min(1040,Math.max(420,Math.round(canvas.height*w/canvas.width)));
  pic.width=w;pic.height=h+172;
  const c=pic.getContext('2d');
  c.fillStyle='#061e2f';c.fillRect(0,0,w,pic.height);
  const scale=Math.min(w/canvas.width,h/canvas.height);
  const a=canvas.width*scale,b=canvas.height*scale;
  c.drawImage(canvas,(w-a)/2,(h-b)/2,a,b);
  c.fillStyle='#63f1ce';c.fillRect(0,h,14,172);
  const label=(text,x,y,font,size,color)=>{
    c.font=font+' '+size+'px system-ui,sans-serif';c.fillStyle=color;
    c.fillText(text,x,h+y);
  };
  label(species.name,52,75,840,46,'#f2ffff');
  label(scene.place+'  /  '+scene.depth.toLocaleString('ja-JP')+' m  •  '+formatDate(Date.now()),52,132,600,27,'#b8ddeb');
  c.textAlign='right';label(stars(grade),w-42,75,800,46,'#ffd977');
  label('深海ゼロダイブ   /   Asobiroom',w-42,132,740,27,'#c0fdf7');
  return pic;
}
export async function download(source,id){
  if(!specimen(id))return false;
  const blob=source instanceof Blob?source:await new Promise(done=>source.toBlob(done,'image/png'));
  if(!blob)return false;
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  const ext=blob.type==='image/png'?'png':blob.type==='image/webp'?'webp':'jpg';
  link.download='asobiroom-dive-'+id+'.'+ext;
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  return true;
}
function album(id,updating){
  return new Promise(resolve=>{
    if(!specimen(id)||!globalThis.indexedDB)return resolve(null);
    let active=true;
    const finish=value=>{if(active){active=false;clearTimeout(timer);resolve(value);}};
    const timer=setTimeout(()=>finish(null),2500);
    const open=indexedDB.open('asobiroom-next-dive-photo-v1',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('roll');
    open.onblocked=open.onerror=()=>finish(null);
    open.onsuccess=()=>{
      const db=open.result;
      if(!active||!db.objectStoreNames.contains('roll')){db.close();return finish(null);}
      const tx=db.transaction('roll',updating?'readwrite':'readonly');
      const store=tx.objectStore('roll');
      let current=null;
      const load=store.get(id);
      load.onsuccess=()=>{
        const row=load.result;
        if(row!==undefined&&(!(row?.blob instanceof Blob)||!['image/webp','image/jpeg','image/png'].includes(row.blob.type)||
           row.blob.size>230000||row.v!==1||![1,2,3].includes(row.grade)))return;
        current=row;
        if(active&&updating&&(!row||updating.grade>row.grade)){
          store.put(updating,id);current=updating;
        }
      };
      tx.oncomplete=()=>finish(current);
      tx.onabort=tx.onerror=()=>finish(null);
      db.close();
    };
  });
}
export async function readFrame(id){
  try{return (await album(id))?.blob||null;}catch{return null;}
}
export async function remember(canvas,species,grade){
  try{
    const small=document.createElement('canvas');
    small.width=720;small.height=Math.round(canvas.height*small.width/canvas.width);
    small.getContext('2d').drawImage(canvas,0,0,small.width,small.height);
    let blob=await new Promise(done=>small.toBlob(done,'image/webp',.83));
    if(!blob||blob.size>230000)blob=await new Promise(done=>small.toBlob(done,'image/jpeg',.77));
    if(!blob||blob.size>230000)return false;
    return !!await album(species.id,{blob,grade,v:1});
  }catch{return false;}
}
