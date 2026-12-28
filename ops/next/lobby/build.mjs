// Offline-only builder for the shared GP/lobby service. Reuse the table
// service compiler so the chess and Cannon notices follow the exact rules.
// The authenticated refresh client map stays outside the repository.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {compose as buildTable} from '../table-room/build.mjs';

const checked={
  'reversi/rules.js':'7c7faeff88881cdb03c77cb5e606865fc6a8e5133f007a852a767f2f32a2bb5f',
  'shogi/rules.js':'8bfc22974b17937e9a6aff23f93438619a6e9731243b9ac6d037afcf0cd8d2d6',
  'bowling/cannon-es.js':'f0700cbd3a482954949b9d58c1b0f76dcc74767750297647a39d8c40dd63d37c'
};

export async function compose(input=process.env.NEXT_LOBBY_SOURCE){
  const files=typeof input==='string'?JSON.parse(readFileSync(input,'utf8')):input;
  for(const [path,sha] of Object.entries(checked)){
    if(typeof files?.[path]!=='string'||createHash('sha256').update(files[path]).digest('hex')!==sha)
      throw Error('Review shared lobby rule '+path);
  }
  const output=await buildTable(files,'../../gp-lobby.mjs');
  if(!output.includes('GrandPrixRoom')||!output.includes('asobi.lobby.v1'))
    throw Error('The shared lobby service is missing its room or protocol');
  return output;
}

if(import.meta.main){
  const [,,source,dest]=process.argv;
  if(!dest?.endsWith('.mjs'))throw Error('Expected PRIVATE_REFRESH_MAP PRIVATE_OUTPUT.mjs');
  writeFileSync(dest,await compose(source),{mode:0o600});
}
