// Offline audit of the collected, original gameplay clips. Never accepts
// arbitrary asset paths and refuses to stamp a partial set as a release.
import {execFileSync} from 'node:child_process';
import {existsSync,lstatSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {parks} from '../world/atlas.js';
import {sha} from '../assets.mjs';
import {cinema} from './private.mjs';

export const ids=parks.flatMap(p=>p.ids).sort();
if(ids.length!==48||new Set(ids).size!==ids.length||ids.some(id=>!/^[a-z0-9-]+$/.test(id)))
  throw Error('Review catalogue');
const extensions=['webm','mp4'];
const pathFor=(dir,id,ext)=>join(dir,ext==='webm'?'clips':'mp4',id+'.'+ext);

function probe(file,ext){
  const entry=lstatSync(file);
  if(!entry.isFile()||entry.size<1024||entry.size>320000)throw Error('Review size '+file);
  const body=readFileSync(file);
  const metadata=JSON.parse(execFileSync('ffprobe',[
    '-v','error','-show_entries','stream=codec_type,codec_name,width,height,pix_fmt,r_frame_rate,profile,level:format=duration',
    '-of','json',resolve(file)
  ],{encoding:'utf8',timeout:20000}));
  const [track]=metadata.streams;
  const mp4=ext==='mp4';
  const ms=Math.round(Number(metadata.format.duration)*1000);
  if(metadata.streams.length!==1||track.codec_type!=='video'||track.codec_name!==(mp4?'h264':'vp9')||
      !Number.isInteger(ms)||ms<3000||ms>6000||track.r_frame_rate!=='24/1'||track.pix_fmt!=='yuv420p'||
      track.width<480||track.height<270||track.width*9!==track.height*16||
      mp4&&(track.level>31||track.profile!=='High'||body.indexOf('moov')<0||body.indexOf('moov')>body.indexOf('mdat')))
    throw Error('Review silent gameplay '+file+' '+JSON.stringify(metadata));
  return {width:track.width,height:track.height,ms,size:body.byteLength,sha:sha(body)};
}

export function scan(root,list=ids){
  const out={};
  for(const id of list){
    if(!ids.includes(id)||Object.hasOwn(out,id))throw Error('Review ID');
    const [webm,mp4]=extensions.map(ext=>probe(pathFor(root,id,ext),ext));
    if(webm.width!==mp4.width||webm.height!==mp4.height||Math.abs(webm.ms-mp4.ms)>42)
      throw Error('Two cuts differ '+id);
    out[id]={width:webm.width,height:webm.height,ms:webm.ms,
      webm:[webm.size,webm.sha],mp4:[mp4.size,mp4.sha]};
  }
  return out;
}

export function views(data,expected=ids){
  const keys=Object.keys(data);
  if(keys.length!==expected.length||keys.some(id=>!ids.includes(id)||!expected.includes(id)))
    throw Error('Missing or unrecognized movie');
  const files={},tags={},perType={webm:0,mp4:0},hashes=new Set();
  for(const id of keys){
    const item=data[id];
    if(!Number.isSafeInteger(item.ms)||item.ms<3000||item.ms>6000||item.width*9!==item.height*16||
        !Number.isSafeInteger(item.width)||!Number.isSafeInteger(item.height)||item.height<270)
      throw Error('Review movie metadata '+id);
    tags[id]=extensions.map(ext=>{
      const [bytes,hash]=item[ext];
      if(!Number.isSafeInteger(bytes)||bytes<1024||bytes>320000||!/^[a-f\d]{64}$/.test(hash)||hashes.has(hash))
        throw Error('Review movie bytes '+id);
      hashes.add(hash);
      const tag=hash.slice(0,24);
      files['/'+id+'.'+tag+'.'+ext]=[bytes,hash];
      perType[ext]+=bytes;
      return tag;
    });
  }
  return {files,tags,perType};
}

// Builds a separate, private Static Assets tree. No application files,
// source frames, state, credentials or executable content go inside reels/.
export function packageClips(root,out,data){
  const {files,tags,perType}=views(data);
  const bodies=[];
  for(const path of Object.keys(files)){
    const [id,,ext]=path.slice(1).split('.');
    const local=pathFor(root,id,ext);
    if(!lstatSync(local).isFile())throw Error('Review clip '+id);
    const body=readFileSync(local);
    if(body.length!==files[path][0]||sha(body)!==files[path][1])throw Error('New recording '+id);
    bodies.push([path,body]);
  }
  if(existsSync(out))throw Error('Use a new directory for private assets');
  mkdirSync(out,{mode:0o700});
  mkdirSync(join(out,'reels'),{mode:0o700});
  const write=(name,data)=>writeFileSync(join(out,name),data,{mode:0o600,flag:'wx'});
  for(const [path,body] of bodies)write('reels'+path,body);
  const service='const files='+JSON.stringify(files)+';\n'+cinema.toString()+
    '\nexport default {fetch(req,env){return cinema(req,env,files);}};\n';
  write('cinema.mjs',service);
  write('wrangler.jsonc',JSON.stringify({
    name:'asobiroom-next-cinema-dev',main:'cinema.mjs',compatibility_date:'2026-12-24',
    workers_dev:false,preview_urls:false,routes:[],keep_vars:true,
    assets:{directory:'./reels',binding:'REELS',run_worker_first:true,html_handling:'none',not_found_handling:'none'}
  },null,2)+'\n');
  const summary={count:bodies.length,perType,script:sha(service),content:sha(JSON.stringify(tags))};
  write('report.json',JSON.stringify(summary,null,2)+'\n');
  return summary;
}

if(import.meta.main){
  const [,,mode,src,dest,index]=process.argv;
  if(mode==='review'){
    const data=scan(src);
    const {perType}=views(data);
    writeFileSync(dest,JSON.stringify(data,null,2)+'\n',{mode:0o600,flag:'wx'});
    console.log(ids.length,'silent pairs, bytes',perType);
  }else if(mode==='pack'){
    const data=JSON.parse(readFileSync(index||new URL('./manifest.json',import.meta.url),'utf8'));
    console.log(packageClips(src,dest,data));
  }else throw Error('Use review SOURCE NEW_MANIFEST or pack SOURCE NEW_DIRECTORY [REVIEWED_MANIFEST]');
}
