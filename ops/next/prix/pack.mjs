import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {verifySports,verifyPrevious} from '../../../grand-prix/test-assets.mjs';
import {sha} from '../assets.mjs';

// The old development service remains intact. Route only the reviewed,
// session-free client files listed here. Neither SQL nor the room referee
// are ever sent to browsers.
export const previous='280eeea12ba94df603379d2b8a5922835aa041deb2cd213b6a4936120a601050';
export const original=[
  'archive.mjs','daily-board.mjs','daily.mjs','darts-frame.html','darts-stage.js',
  'index.html','prix.css','prix.mjs','qr.mjs','race.css','race.html','race.mjs',
  'replay.mjs','room-protocol.mjs','room.mjs','rules.mjs','share.mjs'
];
export const added=[
  'daily-screen.mjs','daily-sync.mjs','daily.css','daily-puzzle.mjs','daily-puzzle.css','daily-diagram.mjs',
  'awards.mjs','billiards-court.mjs','billiards-round.mjs','bowling-court.mjs',
  'bowling-round.mjs','cast-classics.mjs','cast-crystal.mjs','cast-pen.mjs','cast-sport.mjs',
  'course-book.mjs','dart-round.mjs','grandstand.mjs','kyudo-court.mjs','kyudo-hall.mjs',
  'kyudo-round.mjs','photo-roll.mjs','room-channel.mjs','room-menu.mjs','room-seats.mjs',
  'round-view.mjs','sport-shared.mjs','sport-stage.mjs','sport.css','stadium-kit.mjs',
  'stadium.css','telecast.css','track-feed.mjs','venue.mjs'
];
export const root='next/grand-prix';
export function legacy(input){
  const source=readFileSync(input,'utf8');
  if(sha(source)!==previous)throw Error('Review authenticated GP source');
  const files=JSON.parse(source.split('\n')[1].slice(12,-1));
  verifyPrevious(files);
  const keys=Object.keys(files).filter(k=>k.startsWith('/grand-prix/'));
  if(keys.length!==original.length||!original.every(file=>keys.includes('/grand-prix/'+file)))
    throw Error('Unexpected GP file set');
  return files;
}

export function prixAssets(files,input=process.env.NEXT_PRIX_SOURCE){
  const prior=legacy(input);
  let bytes=0;
  const emit=(path,content)=>{
    const key=root+path;
    if(!/^\/[\w.-]+(?:\/[\w.-]+)*$/.test(path)||path.includes('..')||Object.hasOwn(files,key))throw Error('Review asset '+path);
    if(path.endsWith('.webp')){
      if(content.toString('ascii',8,12)!=='WEBP')throw Error('Review picture '+path);
      files[key]=content;
      bytes+=content.length;
      return;
    }
    const source=content.toString('utf8');
    if(!Buffer.from(source).equals(content))throw Error('Non-text GP input '+path);
    files[key]=source;
    bytes+=content.length;
  };
  for(const [path,data] of Object.entries(verifySports())){
    if(Object.hasOwn(prior,path)){
      if(!data.equals(gunzipSync(Buffer.from(prior[path][1],'base64'))))throw Error('Shared GP conflict '+path);
      continue;
    }
    emit(path,data);
  }
  for(const file of [...original,...added]){
    const path='/grand-prix/'+file;
    if(added.includes(file)&&Object.hasOwn(prior,path))throw Error('Review new GP asset '+file);
    let content=readFileSync(new URL('../../..'+path,import.meta.url));
    if(file==='index.html'){
      let home=content.toString('utf8');
      for(const [from,to] of [
        ['<head>','<head><meta name="asobi-daily" content="v1"><meta name="asobi-room" content="v1">'],
        ['<a href="../"><img src="../icon-192.png"','<a href="/dev/#builds"><img src="../icon-192.png"']
      ]){
        if(home.split(from).length!==2||home.includes(to))throw Error('Review authenticated GP navigation');
        home=home.replace(from,to);
      }
      content=Buffer.from(home);
    }
    emit(path,content);
  }
  return bytes;
}
