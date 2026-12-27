// Read only the two reviewed HTML payloads. Their existing Workers have
// no DEV gate and are never upload targets. Keep the original documents
// outside the repository; every edit must match a specific source revision.
import {readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {sha} from '../assets.mjs';

const expected={
  'five-bomber':'c19707f24be7f5b0ccba1fbe2024e55ea95e23a8fa09b61b68316e6e04ac4bd9',
  gymkhana:'7dc0244835c668e9888db385b8a236e02043ef9e99d3203afe46c5962257a05e'
};
const guides={
  'five-bomber':['FIVE BOMBER!',[
    '星継ぎ鉄道では、1駅に5つの答えが必要。ひらがなで答えても、漢字に変換しても大丈夫。',
    '切符があれば、ばらばらの文字から単語を復元。組み立てで正解すると60点です。',
    '従来のNORMALは30秒で5答、HYPERは60秒で10答の3ラウンドです。制限時間を使わずに練習もできます。'
  ],[['railOpen','星継ぎ鉄道に戻る'],['railRetry','同じ旅をもう一度'],['result-menu','モード選択へ']],''],
  gymkhana:['MIDNIGHT GYMKHANA',[
    '発進後は自動加速。画面を横にドラッグ、または A / D・左右キーで光るゲートを目指します。',
    '大きくスライドするとドリフト。キーボードは方向キーと Shift または Space の組み合わせでも滑らせられます。',
    'エンドレスは20秒から。ゲートで4秒、パイロンぎりぎりのドリフトで1.5秒加算。パイロンとの接触で2秒減ります。'
  ],[],'']
};
export function prepare(files,id,base=process.env.NEXT_EXTERNAL){
  if(!Object.hasOwn(expected,id))throw Error('Unknown independent preview');
  if(!base&&process.env.NEXT_VENDOR)base=dirname(process.env.NEXT_VENDOR);
  if(!base)throw Error('Set NEXT_EXTERNAL to the private reviewed game directory');
  const original=readFileSync(join(base,id+'.html'),'utf8');
  if(sha(original)!==expected[id])throw Error('Review the latest '+id+' HTML');
  const path='next/'+id+'/index.html';
  if(Object.hasOwn(files,path))throw Error('Game path collision '+path);
  if(!original.includes('href="https://asobiroom.net/"')||original.split('</head>').length!==2)
    throw Error('Review links on '+id);
  const addition=`<meta name="robots" content="noindex,nofollow,noarchive">
<link rel="icon" href="/dev/refresh/icon-192.png">
<script src="/dev/refresh/_isolate.js"></script>
<script src="/dev/refresh/asobi-config.js"></script>
<script src="/dev/platform/features/dev-player.js"></script>
<link rel="stylesheet" href="/dev/refresh/asobi-stage.css?v=room1">
<script data-experimental data-home="/dev/home-library/" data-favorite-key="asobiroom.library.dev.favorites.v1" data-theme-key="asobiroom.library.dev.theme.v1" src="/dev/refresh/asobi-runtime.js?v=room1" data-game="${id}"></script>
<script>window.AsobiGuides={"${id}":${JSON.stringify(guides[id])}};</script>
<script defer src="/dev/refresh/asobi-controls.js?v=room1"></script>
<script src="/dev/platform/features/asobi-share.js?v=poster1"></script>`;
  files[path]=original.replaceAll('href="https://asobiroom.net/"','href="/dev/home-library/"')
    .replace('</head>',()=>addition+'</head>');
  return path;
}
