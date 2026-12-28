// Export one frame per recording. On split-screen games the crop keeps
// the actual 3D stage, with no illegibly small touch controls. Titles, action
// buttons and layout remain HTML, so that they follow text and theme settings.
import {readFileSync,mkdirSync,existsSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {sha} from '../assets.mjs';
import {linked} from '../hub/linked.mjs';
export const moments={
  'sector-02':53,'sector-11':61, 'hanger-toss':57,'trick-shot':34,gymkhana:46,'sky-stack':67,
  'steel-ball':55,croon:62,'choice-ten':51,'dobon-quiz':69,'five-bomber':82,
  'dungeon-jackpot':31,'baseball-jackpot':28,'medal-pusher':25,'balance-tower':64,
  'gravity-balance':62,'labyrinth-duel':65,chess:98,checkers:68,'diamond-game':72,
  'connect-four':84,'kingdom-wars':82
};
const stage={
  'dungeon-jackpot':[352,240,4,60],
  'choice-ten':[218,172,0,90],
  'dobon-quiz':[230,184,2,92],
  'five-bomber':[220,130,368,20]
};
const names=()=>Object.fromEntries([...linked.map(g=>g.id),...Object.keys(moments)].map(id=>[id,id+'.webp']));
export function posterNames(root){
  const expected=JSON.parse(readFileSync(new URL('./posters.json',import.meta.url)));
  const files=names();
  if(Object.keys(expected).length!==Object.keys(files).length)throw Error('Review poster count');
  for(const [id,file] of Object.entries(files)){
    const row=expected[id];
    if(!row||row.frame!==(moments[id]??null)||row.sha!==sha(readFileSync(join(root,file))))
      throw Error('Review poster '+id);
  }
  return files;
}
if(import.meta.main){
  const [,,root,out]=process.argv;
  const table=JSON.parse(readFileSync(new URL('./manifest.json',import.meta.url)));
  if(existsSync(out))throw Error('Choose a new directory');
  mkdirSync(out,{mode:0o700});
  const entries={};
  function save(id,body,frame=null){
    if(body.length>160000||body.length<512||body.subarray(8,12).toString()!=='WEBP')
      throw Error('Review size/type '+id);
    writeFileSync(join(out,id+'.webp'),body,{flag:'wx',mode:0o600});
    entries[id]={frame,bytes:body.length,sha:sha(body)};
  }
  for(const {id} of linked)save(id,readFileSync(join(root,'covers',id+'.webp')));
  for(const [id,frame] of Object.entries(moments)){
    const video=join(root,'clips',id+'.webm');
    if(!Object.hasOwn(table,id)||sha(readFileSync(video))!==table[id].webm[1]||
       !Number.isInteger(frame)||frame<0||frame*1000>=24*table[id].ms)
      throw Error('Review sequence '+id);
    const view=stage[id]?',crop='+stage[id].join(':'):'';
    const body=execFileSync('ffmpeg',['-nostdin','-loglevel','error','-threads','1','-i',video,
      '-filter_threads','1','-vf','select=eq(n\\,'+frame+')'+view,'-frames:v','1','-an','-c:v','libwebp',
      '-compression_level','6','-q:v','85','-f','webp','pipe:1'],{timeout:20000});
    save(id,body,frame);
  }
  const bytes=Object.values(entries).reduce((n,row)=>n+row.bytes,0);
  writeFileSync(join(out,'posters.json'),JSON.stringify(entries,null,2),{mode:0o600,flag:'wx'});
  console.log('Approved covers and selected frames',Object.keys(entries).length,'bytes',bytes);
}
