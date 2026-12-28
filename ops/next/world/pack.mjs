import {readFileSync} from 'node:fs';
import {sha} from '../assets.mjs';
import {library} from '../hub/covers.mjs';
import {linked} from '../hub/linked.mjs';
import {games} from '../hub/games.mjs';
import {parks} from './atlas.js';

export function roster(input) {
  const all=[...library(input).catalog,...linked];
  const ids=parks.flatMap(p=>p.ids);
  if(new Set(ids).size!==ids.length||all.length!==ids.length||
    ids.some(id=>!all.some(g=>g.id===id)))throw Error('Review park roster');
  const destinations={};
  for(const {id,title,genre,href,timeLabel,description} of all){
    if(!/^\/dev\/[a-z0-9./-]+$/.test(href)&&
       href!=='https://asobiroom-test.aza106302.workers.dev/sector-11/')throw Error('DEV link '+id);
    const x=games[id];
    const time=x.time?x.mode+' 約'+x.time+'分':timeLabel;
    destinations[id]={id,title,href,time,genre,description};
  }
  return destinations;
}

export function attractions(files,input,music){
  const entries=roster(input);
  const local=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8');
  const emit=(name,body)=>{
    const k='next/world/'+name;
    if(k in files)throw Error('Already used '+k);
    files[k]=body;
  };
  for(const k of ['index.html','world.css','main.js','atlas.js','book.js','scene.js','models.js','painter.js','walk.js','tour.js','photo.js','sound.js','desk.js','controls.js'])
    emit(k,local(k));
  if('next/hub/evidence.js' in files)throw Error('Repeated facts');
  files['next/hub/evidence.js']=local('../hub/evidence.js');
  emit('games.js','export const games='+JSON.stringify(entries)+';');
  const audio=readFileSync(music);
  if(sha(audio)!=='9ff952dea5d9de4b0173c749d0d120f9648d0b2b6f35cfb3c888d3d3eee43ec2')throw Error('Review original park recording');
  emit('sunroom.mp3',audio);
}
