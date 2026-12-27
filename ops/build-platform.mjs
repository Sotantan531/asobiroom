import {readFileSync} from 'node:fs';
import catalog from '../home-catalog.js';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
export function sources(revision) {
  if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Full revision required');
  const paths=Object.fromEntries(catalog.games.map(g=>[g.id,g.href]));
  return {
    style:read('ops/platform-profile.css')+'\n'+read('home-preview.css')+'\n'+read('home-play.css').split('/* Game discovery */')[1],
    profile:read('ops/platform-profile.js'),
    trends:read('home-trends.js'),
    discovery:read('home-discovery.js'),
    preview:read('home-preview.js'),
    catalog:read('home-catalog.js'),
    qa:read('ops/platform-qa.js').replace('/* catalog */ {}',JSON.stringify(paths)).replace('PLATFORM_REVISION',revision)
  };
}
