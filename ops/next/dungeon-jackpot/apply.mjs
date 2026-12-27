import {patch} from '../table-core/patch.mjs';
import {roomPatch} from '../baseball-jackpot/room-patch.mjs';
export const list=['opening.js','entry.css','tower.css','labyrinth.js','relics.js','duelist.js','journey.js','journal.js',
  'viewport.js','mini.js','scene.js','keeper.js','phantoms.js','ruins.js','sparks.js','widgets.js','tower.js','welcome.js',
  'path.js','explore.js','battle.js','ritual.js','review.js','souvenir.js','legacy.js'];
export function apply(files){
  const job=patch(files,import.meta.url),target='next/dungeon-jackpot/',base='/dev/refresh/'+target;
  for(const file of list)job.add(target+file,file);
  job.add(target+'stage-kit.js','../life-jackpot/model-kit.js');
  job.add(target+'ledger.js','../baseball-jackpot/ledger.js');
  roomPatch(job,files);
  const slug='labs/dungeon-jackpot/';
  if(files[slug+'game.js']?.includes('import {expansion}'))throw Error('Existing dungeon expansion');
  const edit=(anchor,text)=>job.edit(slug+'index.html',anchor,text);
  edit('</head>','  <link rel="stylesheet" href="'+base+'entry.css">\n  </head>');
  edit('          <div class="introTools">',job.read('entry.html')+'          <div class="introTools">');
  edit('    <script type="module" src="./game.js"></script>',job.read('tower.html')+'    <script type="module" src="./game.js"></script>');
  edit("            '毎階、道を選んでから", "            '逆さの塔では地図で灯の精を探そう。敵の構えを崩すと反撃を止められます。装備は探索前に変更できます。',\n            '毎階、道を選んでから");
  job.edit(slug+'game.js',"import { music } from './minstrel.js';","import { music } from './minstrel.js';\nimport {expansion} from '"+base+"opening.js';");
  job.edit(slug+'game.js',"  id: 'dungeon-jackpot',","  id: 'dungeon-jackpot',\n  expansion,");
  job.commit();
}
