// The original dungeon sprites also keep every encounter readable on
// devices that cannot create a WebGL2 context, or after context loss.
import {knight,foe,shadow,gem} from '/dev/refresh/labs/dungeon-jackpot/sprites.js';
import {sigil} from './labyrinth.js';
import {orders,sets} from './relics.js';
const palettes=[['#0f1133','#66537f','#302452'],['#211334','#934b31','#492c33'],['#131138','#345d91','#251b44']];
export function mini(canvas,settings){
  const ctx=canvas.getContext('2d');
  function draw(data,w,h){
    const scale=Math.min(devicePixelRatio||1,[1.54,1,1.49,1.85,2.2][settings.quality]);
    const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const {kind,area=0,p=0,move,order=0}=data;
    const t=settings.calm?0:data.time||0;
    const palette=palettes[area];
    ctx.setTransform(1,0,0,1,0,0);
    const grad=ctx.createLinearGradient(0,0,0,height);
    grad.addColorStop(0,palette[0]);grad.addColorStop(.69,palette[1]);grad.addColorStop(1,palette[2]);
    ctx.fillStyle=grad;ctx.fillRect(0,0,width,height);
    const r=Math.min(width/762,height/436);
    ctx.translate(width/2,height/2);ctx.scale(r,r);
    for(let i=0;i<72;i++){
      ctx.fillStyle=i%3?'#adffff99':'#ffdb8799';
      ctx.fillRect((i*137.276)%1060-530,(i*41.03)%543-361+Math.cos(t+i)*6,2,2);
    }
    for(let i=-5;i<=5;i++){
      const x=i*153;
      ctx.fillStyle=palette[2];ctx.fillRect(x-64,-362,44,391);
      ctx.fillStyle=palette[0];ctx.fillRect(x-74,-56,64,17);
      gem(ctx,x-42,-97,13,'#a8f6ff');
    }
    ctx.fillStyle=palette[2];ctx.strokeStyle='#c98b59';ctx.lineWidth=3;
    for(const rad of [543,421,316]){
      ctx.beginPath();ctx.ellipse(0,116,rad,rad*.172,0,0,2*Math.PI);
      if(rad===543)ctx.fill();
      ctx.stroke();
    }
    if(kind==='gates'){
      for(const [i,d] of data.doors.entries()){
        const x=(i-(data.doors.length-1)/2)*223,open=data.open.includes(i);
        const hue=open?sigil[d.kind][1]:'#796c84';
        ctx.lineWidth=7;ctx.fillStyle=palette[0];ctx.strokeStyle=hue;
        ctx.beginPath();ctx.moveTo(x-69,76);ctx.lineTo(x-69,-43);ctx.arc(x,-43,69,Math.PI,2*Math.PI);ctx.lineTo(x+69,76);
        ctx.closePath();ctx.fill();ctx.stroke();
        ctx.textAlign='center';ctx.fillStyle=hue;ctx.font='bold 34px Georgia';
        ctx.fillText(open?'ⅠⅡⅢ'[i]:'×',x,-6);
        gem(ctx,x,-113,d.spirit?29:16,d.spirit?'#fff9ce':hue);
      }
    }
    const enemy=kind==='poster'?{shape:'dragon',boss:true}:data.enemy;
    const dual=!!enemy,alone=kind==='hero'||kind==='victory'||kind==='fallen';
    const swing=move&&p<.6?Math.sin(p/.6*Math.PI):0;
    const counter=move&&move.enemy&&!move.broke&&p>.56?Math.sin((p-.56)/.44*Math.PI):0;
    const x=kind==='gates'?0:alone?0:-168+(move?.a===0?swing*151:0);
    const y=kind==='gates'?163:dual?129:110;
    shadow(ctx,x,y,133);
    ctx.save();ctx.translate(x,y);const k=kind==='gates'?.57:dual?.967:1.04;ctx.scale(k,k);
    if(kind==='fallen')ctx.rotate(-1.05);
    knight(ctx,{wind:.05*Math.sin(t*2.07),arc:swing,block:move?.a===2?counter:0,cast:move?.a===1?swing:0});
    ctx.restore();
    if(dual){
      const cx=163-counter*128;
      shadow(ctx,cx,119,157);
      ctx.save();ctx.translate(cx,110);
      const sz=(enemy.shape==='dragon'?.83:enemy.boss?1.1:.96)*(move&&!move.enemy?1-.73*p:1);
      ctx.scale(sz,sz);foe(ctx,enemy,Math.sin(t*2.12));ctx.restore();
      if(swing&&[1,4].includes(move.a))gem(ctx,x+60+259*p/.6,4,17+swing*11,'#a0f9ff');
    }
    if(kind==='loot'||kind==='wisps')gem(ctx,139,3+7*Math.cos(t*3),68,kind==='loot'?'#ffd875':'#caffec');
    for(const [i,id] of (data.gear||orders[order][4]).entries())if(id>=0)
      gem(ctx,x-29+29*i,y+21,11,sets[id%6][1]);
    for(const i of data.spirits||[])gem(ctx,x-64+i*38,y-199+5*Math.sin(i+t*2),13,'#ffffab');
  }
  function pick(x,y,frame){
    if(frame.kind!=='gates')return -1;
    const scale=Math.min(canvas.width/762,canvas.height/436);
    const u=(x-.5)*canvas.width/scale,v=(y-.5)*canvas.height/scale;
    if(v<-185||v>88)return -1;
    for(const i of frame.open)if(Math.abs(u-(i-(frame.doors.length-1)/2)*223)<98)return i;
    return -1;
  }
  return {draw,pick,dispose(){}};
}
