import {patch} from '../table-core/patch.mjs';
import {roomPatch} from './room-patch.mjs';
export const list=['opening.js','ledger.js','cup.js','widgets.js','archive.js','lineup.js',
  'clubs.js','lessons.js','medals.js','season.js','flight.js','inning.js','match.js','review.js','rewind.js','souvenir.js',
  'view.js','mini.js','snapshot.js','arena.js','uniform.js','venue.js','turf.js','trophy.js','crowd.js','entry.css','cup.css'];
export function apply(files){
  const job=patch(files,import.meta.url),target='next/baseball-jackpot/',base='/dev/refresh/'+target;
  for(const file of list)job.add(target+file,file);
  job.add(target+'stage-kit.js','../life-jackpot/model-kit.js');
  roomPatch(job,files);
  const slug='labs/baseball-jackpot/';
  if(files[slug+'game.js']?.includes('import {expansion}'))throw Error('Existing baseball expansion');
  const edit=(anchor,text)=>job.edit(slug+'index.html',anchor,text);
  edit('</head>','  <link rel="stylesheet" href="'+base+'entry.css">\n  </head>');
  edit('          <div class="introTools">',job.read('entry.html')+'          <div class="introTools">');
  edit('    <script type="module" src="./game.js"></script>',job.read('field.html')+'    <script type="module" src="./game.js"></script>');
  edit("            '毎年、3種類の練習から1つを選ぶ。",`            '青波カップでは12人から先発9人を選び、打順を組みます。投打の作戦を決めて3試合に挑戦。各打席を再生できます。',
            '選手生活では毎年、3種類の練習から1つを選ぶ。`);
  job.edit(slug+'game.js',"import { preview } from './preview.js';",`import { preview } from './preview.js';
import {expansion} from '${base}opening.js';`);
  job.edit(slug+'game.js',"  id: 'baseball-jackpot',","  id: 'baseball-jackpot',\n  expansion,");
  job.commit();
}
