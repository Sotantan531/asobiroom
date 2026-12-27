import {readFileSync} from 'node:fs';
import {endless} from './wrap.mjs';
import {rendererSource} from './vendor.mjs';
import {modules} from '../standalone/modules.mjs';

const dir='next/gymkhana/';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
export async function apply(files){
  let page=files[dir+'index.html'];
  const edit=(a,b)=>{
    if(page.split(a).length!==2)throw Error('Gymkhana screen '+a.slice(0,40));
    page=page.replace(a,()=>b);
  };
  const script=page.split('<script type="module">')[1].split('</script>')[0];
  const classic=endless(script);
  const render=await rendererSource([classic,...['car.js','scenery.js','harbor.js'].map(read)]);
  for(const [name,src] of Object.entries({'endless.js':classic,'three.js':render,'harbour.css':read('harbour.css')})){
    if(Object.hasOwn(files,dir+name))throw Error('Asset conflict');
    files[dir+name]=src;
  }
  modules(files,'gymkhana',['launch.js'],['./endless.js']);
  edit('asobiroom TEST','asobiroom DEV');
  edit('</head>','<link rel="stylesheet" href="./harbour.css"></head>');
  edit('<body>','<body class="harbour">');
  edit('<div class="hud">','<div id="yard"><div class="hud">');
  edit('TEST BUILD · 01','ENDLESS');
  edit('WEBGL EXPERIMENT','ENDLESS');
  edit('PLAY FREE / NO LOGIN REQUIRED','<button type="button" id="yardBack">車庫に戻る</button>');
  edit('📱 画面','画面');edit('⌨ A / D','A / D');
  edit('<script type="module">'+script+'</script>','</div>'+read('dashboard.html')+
    '<script type="module" src="./launch.js"></script>');
  files[dir+'index.html']=page;
}
