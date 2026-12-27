// Distances in metres. In the existing yard, positive Z points forward,
// and the chase camera sees positive X on its left. The new courses are
// authored left-to-right as viewed by the driver.
// Reserve a clear area for the car beside the desktop menu or between
// the logo and controls on portrait. Stage height excludes the site bar.
export function inset(w,h){
  const landscape=w>=491&&h+(w>930?56:42)<=540;
  const side=landscape||w>800&&w>h+56;
  const narrow=w/h<1.48;
  const x=!side?.5:landscape||narrow?.761:.715;
  const y=side?.506:clamp(.48-121/h,.24,.363);
  const portion=side?landscape||narrow?.395:.458:.864;
  return {x,y,portion,side};
}

export const zones=[
  {name:'第七埠頭',time:'20:16',tag:'CONTAINER WHARF',sky:0x152d54,haze:0x376182,sea:0x0e2840,ink:0x6bf5ed,lamp:0xffc05d},
  {name:'夕照橋',time:'17:34',tag:'GOLDEN BRIDGE',sky:0x542a53,haze:0xde7457,sea:0x2e1f37,ink:0xffca72,lamp:0xfdffff},
  {name:'凍雨倉庫街',time:'23:08',tag:'RAIN TERMINAL',sky:0x07182a,haze:0x233753,sea:0x0e1f3b,ink:0x96e3ff,lamp:0xff7e77},
  {name:'白灯台',time:'04:55',tag:'FIRST LIGHT',sky:0x395679,haze:0xffbd96,sea:0x253963,ink:0xff96cf,lamp:0x7bffca}
];
export const tour=[
  ['夜の出庫',[0,0,0],49,7.8,'ハンドルは小さく。中央を保って3つの門を抜けよう。'],
  ['青い誘導灯',[0,-4,-8,-5,0],44,6.6,'左へ少し向けたら、曲がり切る前に右へ切り返そう。'],
  ['コンテナの谷',[0,6,11,7,0],43,6.4,'2つ目の門で視線を右奥へ。出口を早めに探そう。'],
  ['細波',[1,7,0,-7,0],45,6,'波の頂点で次の門へ車の鼻先を向ける。'],
  ['水先人',[-3,-9,0,9,3,-4],46,5.8,'左、右、左。まっすぐの区間で車体の傾きを戻そう。'],
  ['港内一周',[0,-8,-12,-3,10,12,0],48,5.3,'大きなS字では二つ先の門まで見ておこう。'],

  ['欄干の光',[3,12,14,14,5,0],46,5.4,'外側から弧を描く。右端では切り込みすぎに注意。'],
  ['潮風',[0,10,-3,-10,2,7],42,5.8,'短く滑らせたらハンドルを戻す。長い横滑りは禁物。'],
  ['上り車線',[-4,-13,-15,-6,6,15,11],41,5.5,'中央の門は斜めに通過。次の直線に備えよう。'],
  ['トラスの窓',[3,12,0,-12,0,12,0],45,5,'左右の門を交互に通る。進路を変える瞬間に深く切ろう。'],
  ['橋脚の影',[0,12,15,3,-12,-15,-4,7],42,4.9,'外から内へ向きを変えるタイミングを意識。'],
  ['渡り鳥',[-3,-13,1,15,3,-11,-12,0],43,4.7,'左への切り返しは、右端の少し手前から。'],

  ['水面の灯',[0,7,13,6,-6,-13,-7,0],38,5.4,'光が映る足元より、遠くの誘導灯を追おう。'],
  ['鏡の回廊',[4,14,4,-7,3,13,1,-10],40,5,'曲がり始めが遅ければ、浅く向きを変える区間を早めに。'],
  ['連絡通路',[0,-13,0,12,0,-12,0],38,5.5,'切り過ぎたら一度中央に戻し、逆に切り足そう。'],
  ['百葉窓',[-4,-15,-2,10,12,0,-13,-8,1],39,5.1,'門が一列に見える区間でふらつきを抑えよう。'],
  ['灯台の予感',[4,14,8,-7,-15,-4,11,13,0],37,4.8,'次の門の中心と車体の向きが重なる前に、いったん手を離す。'],
  ['霧笛',[-2,12,-2,-15,-1,14,5,-9,0],39,4.6,'滑りを引きずらない。逆方向の短い入力で立て直す。'],

  ['遠い水平線',[0,-12,-16,-1,13,15,1,-11,0],38,4.8,'幅のあるコース。直線のまま連続して抜けられる門を探そう。'],
  ['外洋へ',[4,16,3,-13,-13,2,16,1,-12,-6],39,4.6,'連続する2つの左の門をまっすぐ結ぶ。'],
  ['白波',[0,13,-1,-15,-2,12,0,-12,1,12],38,4.5,'大きい波と小さい波。右へ切る深さを少しずつ調整。'],
  ['岬の先端',[-4,-16,0,15,12,-4,-16,-2,13,1],37,4.5,'端から端への大移動。外壁より内側で回り込んで時間を節約。'],
  ['残り星',[2,-13,2,16,1,-14,-2,14,0,-16,0],38,4.5,'早めの切り返しと短い逆ハンドルを繰り返そう。'],
  ['夜明けの帰港',[4,15,1,-14,-12,3,16,1,-15,-2,13,0],37,4.4,'最後は12の門。アクセルに任せてひとつずつ進もう。']
];
export const duet='wharf-race',cup='wharf-cup',sun='wharf-day',career='wharf-track',
  custom='wharf-design',practice='wharf-school',home='wharf-visit';
export const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const date=(mode,now=Date.now())=>+new Date(now+32400000).toISOString()
  .slice(0,mode===cup?7:10).replaceAll('-','');
export const format=ms=>(ms/1000).toFixed(3)+' 秒';
export function draw(seed){
  let s=seed|0;
  return n=>{
    s^=s<<13;s^=s>>>17;s^=s<<5;
    return (s>>>0)%n;
  };
}
export function shift(mode,seed){
  const r=draw(seed^272121);
  const n=mode===sun?6:4;
  const data=[r(7)-3];
  while(data.length<n){
    const last=data.at(-1);
    const x=clamp(last+(last>=1?-1:1)*(6+r(8)),-13,13);
    data.push(x);
  }
  return [mode===sun?'今日の埠頭':mode===cup?'月例タイムアタック':'港湾スプリント',data,40+r(6),5.8,
    'ゲートの通過時間とペナルティの合計でタイムを競います。',r(4)];
}
export function draft(code){
  if(typeof code!=='string'||!/^1[0-3][0-3][0-2][a-q]{3,12}$/.test(code))throw Error('Track code');
  const [v,zone,length,width]=code;
  const data=Array.from(code.slice(4),c=>(c.charCodeAt(0)-105)*2);
  if(Math.abs(data[0])>8||data.some((x,i)=>i&&Math.abs(x-data[i-1])>16))throw Error('Corner gap');
  return ['設計コース',data,[39,42,46,50][+length],[5.2,6.1,7.2][+width],'ゲート間の左右の差を小さくすれば、初めての人にも走りやすくなります。',+zone];
}
export function port(mode,seed,code=''){
  if(!int(seed,1,2147483647))throw Error('Track seed');
  let layout;
  if(mode===career||mode===practice){
    if(!int(seed,1,tour.length))throw Error('Track number');
    layout=[...tour[seed-1],Math.floor((seed-1)/6)];
  }else if([duet,cup,sun].includes(mode))layout=shift(mode,seed);
  else if(mode===custom||mode===home)layout=draft(code);
  else throw Error('Unknown gymkhana run');
  const [name,x,spacing,half,hint,zone]=layout;
  const gates=x.map((v,i)=>({x:-v,z:41+i*spacing,half}));
  const limit=[duet,cup].includes(mode)?18:Math.ceil(gates.at(-1).z/10)+9;
  return {mode,seed,code,name,hint,zone,gates,limit};
}
