import {readFileSync} from 'node:fs';
import {sha} from '../assets.mjs';
import {views} from './collect.mjs';
import {previews} from './player.js';

export function approved(){
  return views(JSON.parse(readFileSync(new URL('./manifest.json',import.meta.url),'utf8'))).tags;
}

// This replaces the original listener set at its source. Never run two
// video controllers, insert a second button, or fetch an old public clip.
export function mediaEdits(html,tags=approved()){
  const start=html.indexOf('// One silent clip at a time.');
  const end=html.indexOf('/* The public site and the private preview',start);
  const before=html.slice(start,end);
  if(start<0||end<start||sha(before)!=='e0253d86f59f220abf80987257f64b57243e1ce4c7e4f182126ed21f2398ab5a')
    throw Error('Review changed DEV preview controls');
  const call="window.asobiPreview?.(el.querySelector('.ap-image'),g";
  const use=html.split('\n').filter(line=>line.includes(call));
  if(use.length!==1||!use[0].includes("g.dev?'/dev/platform/dev-clips/'")||
    !use[0].includes("'/dev/platform/assets/home/previews/'"))throw Error('Review clip source');
  const list=JSON.stringify(tags).replaceAll('<','\\u003c');
  return [
    [before,'('+previews.toString()+')('+list+');\n\n'],
    [use[0],'      '+call+');'],
    ["      const clip=el.querySelector('.ap-preview');if(clip){clip.classList.remove('ap-preview-low');clip.title=g.dev?'開発中のプレイ動画':'公開版のプレイ動画';}",
      '      // A single controller also serves the full game details.'],
    ["      dialog.querySelector('.ap-detail-art').append(picture(g, true));",
      "      const art=dialog.querySelector('.ap-detail-art');\n      art.append(picture(g, true));\n      window.asobiPreview?.(art,g);"],
    ['.ap-previewing .ap-clip { opacity: 1; }',
      '.ap-previewing .ap-clip { opacity: 1; }\n'+readFileSync(new URL('./player.css',import.meta.url),'utf8')],
    ['開発中の作品にはDEVの映像を使用しています','全作品のDEV版を実際にプレイした無音映像です']
  ];
}
