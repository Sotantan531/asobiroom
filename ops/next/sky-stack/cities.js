// Each district has three actual building sites. The renderer and score
// verifier share the same immutable site numbers, speed curve and weather.
export const units=7.5;
export const floorsToMetres=n=>Math.round(n*.46*units*10)/10;
export const route='sky-route',crew='sky-crew';
export const climate=[
  {name:'青葉水路',sky:'午後の運河',type:'ガラス',wind:0,time:0,accent:'#007fc1',slots:['水上ホテル','展望書店','水門タワー']},
  {name:'こがね港',sky:'夕暮れの埠頭',type:'赤れんが',wind:5,time:1,accent:'#b56117',slots:['港の市場','海風劇場','灯台ホテル']},
  {name:'しらゆき高原',sky:'雪の朝',type:'山小屋',wind:7,time:0,accent:'#3179ca',slots:['雪見ロッジ','空中駅','星見台']},
  {name:'ほたる横丁',sky:'城下町の夜',type:'瓦屋根',wind:9,time:2,accent:'#6453b6',slots:['納涼旅館','祭り会館','天守閣']},
  {name:'珊瑚海岸',sky:'日の出の海',type:'空中庭園',wind:12,time:1,accent:'#047984',slots:['南風テラス','サンゴ研究所','海上庭園']},
  {name:'銀河空港',sky:'流星群',type:'天文台',wind:15,time:2,accent:'#5e55b4',slots:['発着ロビー','気象センター','管制塔']},
];
export const sites=climate.flatMap(({slots},zone)=>slots.map((name,plot)=>({name,zone,plot,id:zone*3+plot})));
export const moods=['昼','夕暮れ','夜'];
export const crowns=['地域の屋根','空中花壇','風見塔','光の王冠'];
export const needed=[0,4,12,18];
export const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export function rng(seed){
  let k=seed|0;
  return ()=>{
    let s=(k+=0x6d2b79f5)|0;
    s=Math.imul(s^(s>>>15),s|1);
    s^=s+Math.imul(s^(s>>>7),s|61);
    return ((s^(s>>>14))>>>0)/4294967296;
  };
}
export function month(timestamp=Date.now()){
  const d=new Date(timestamp+32400000);
  return d.getUTCFullYear()*100+d.getUTCMonth()+1;
}
export function job(id){
  if(!int(id,0,sites.length-1))throw RangeError('Unknown site');
  const s=sites[id];
  return {...s,kind:'site',mode:'sky-site-'+id,seed:47531+id*15863,
    goal:6+s.zone+s.plot*3,wind:climate[s.zone].wind,guide:s.zone<2};
}
export function event(mode,seed){
  if(![route,crew].includes(mode)||!int(seed,1,2147483647))throw RangeError('Event');
  const r=rng(seed);
  const zone=Math.floor(r()*climate.length),plot=Math.floor(r()*3);
  return {id:zone*3+plot,zone,plot,name:mode===crew?'みんなの電波塔':'世界の高層ビル杯',kind:mode===crew?'crew':'route',
    mode,seed,goal:20,wind:8+Math.floor(r()*7),guide:false};
}
export function workshop(id,seed,goal,wind,guide){
  const base=job(id);
  if(!int(goal,3,20)||!int(wind,0,18)||!int(seed,1,2147483647)||typeof guide!=='boolean')throw RangeError('Workshop');
  return {...base,mode:'sky-studio',kind:'studio',name:'クレーン教室',seed,wind,goal,guide};
}
export function params(s){
  const data={v:1,id:s.id};
  if(s.kind==='studio')Object.assign(data,{goal:s.goal,wind:s.wind,guide:s.guide});
  return data;
}
export function challenge(msg){
  if(!msg||msg.params?.v!==1||msg.better!=='high'||!int(msg.score,0,4600))return;
  try{
    const {params:p,mode:m,seed}=msg;
    if(m===crew)return;
    const s=m===route?event(m,seed):m==='sky-studio'?workshop(p.id,seed,p.goal,p.wind,p.guide):job(p.id);
    if(m!==s.mode||s.seed!==seed||s.id!==p.id||msg.score>200*s.goal+600)return;
    return {...s,target:msg.score};
  }catch{}
}
