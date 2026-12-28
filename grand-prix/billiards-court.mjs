import { controls } from '../billiards/controls.js?v=20261220';
import { ShotFilm } from '../billiards/motion.js?v=20261220';
import { PoolView } from '../billiards/view.js?v=20261220b';
import { letter } from '../billiards/ink.js?v=20261220';
import { disposeModel } from '../asobi-mesh.js?v=20261220';
import { layout, release, unpack, valid, resolve, createTable, tally } from './billiards-round.mjs';
import { clamp } from './sport-shared.mjs';

const presets=[['player','構え'],['close','寄り'],['overhead','真上']];
const ramp=.072;
export function mount(ctx){
  const {$,surface,commands,signal}=ctx;
  ctx.note('決める球','狙う穴が金色です。1投目は1番、2投目は2番、最後は3番に当てて9番を落とします。白い手球を落とすとその配置は0点。');
  ctx.note('方向','画面を左右にドラッグ。小さく動かすなら「微調整」。上からの視点では台をタップして狙うこともできます。矢印キーも使えます。');
  ctx.note('引き方','右のバーを下に引いて放します。横に外すと中止。球を触って打点を選びます。キーボードはバーを選択し上下で調整してSpace。既定の強さは55％です。');
  ctx.inside.innerHTML=`
    <div id="poolFlag" class="score-flag">
      <strong id="destination"></strong><span id="cuePlan"></span>
    </div>
    <div id="strength">
      <output id="pull">引く</output>
      <div id="powerTrack" role="slider" tabindex="0" aria-valuemin="0"
        aria-valuemax="100" aria-orientation="vertical" aria-label="下に引いてキューの強さを決め、放す">
        <span id="powerMeter"></span><i></i>
      </div>
    </div>`;
  commands.innerHTML=`
    <div class="pool-controls">
      <div class="spotter">
        <button id="aimLeft" aria-label="左に向ける">‹</button>
        <div><output id="cueAngle"></output><button id="fine" aria-pressed="false">微調整</button></div>
        <button id="aimRight" aria-label="右に向ける">›</button>
      </div>
      <div class="cue-pair">
        <button id="cueCamera">構え</button>
        <button id="natural">狙いを戻す</button>
      </div>
      <div class="spin">
        <div id="spinPad" tabindex="0" role="group" aria-label="打点を変更。矢印キーで調整"><span></span></div>
        <button id="spinReset">中心</button>
      </div>
      <button id="stroke" class="action">55%で突く</button>
    </div>`;
  ctx.graphics(ctx.canvas);
  const view=new PoolView(ctx.canvas,ctx.ink,ctx.wake);
  if(view.club.renderer){
    ctx.canvas.addEventListener('webglcontextlost',()=>{
      $('engineNote').textContent='ソフトウェア3Dで表示中。';
      ctx.resize();
    },{signal:ctx.signal});
    ctx.canvas.addEventListener('webglcontextrestored',()=>{
      $('engineNote').textContent='WebGL 2で表示中。';
      ctx.resize();
    },{signal:ctx.signal});
  }
  const film=new ShotFilm();
  let camera=0,beginning=false,playing=false,recap=false,zoom=null,
    aim=0,spin={x:0,y:0},power=0,stroke=null,spec,physics,fine=false,snap=true;
  const names=['まずは中央を狙う','角度をつけて奥へ','3番から9番へ'];
  const input=controls({
    allowed:()=>ctx.enabled,
    state:()=>({power,spin}),
    tick:()=>ctx.sound.cue('click'),
    escape:()=>{},
    power:charge,
    spin:english,
    aim:(delta)=>rotate(aim+delta*(fine?.14:1)),
    place(x,y){
      if(presets[camera][0]!=='overhead'){
        ctx.tell('左右にドラッグ。真上からは台をタップしても狙えます。');return;
      }
      const hit=view.lens.hit(x,y);
      const ball=physics.cue;
      if(!hit||Math.hypot(hit[0]-ball.x,hit[1]-ball.z)<.12)return;
      rotate(Math.atan2(ball.x-hit[0],ball.z-hit[1]));
    },
    shoot:play
  });
  function rotate(angle){
    snap=true;
    aim=Math.atan2(Math.sin(angle),Math.cos(angle));
    $('cueAngle').textContent=(aim*180/Math.PI).toFixed(2)+'°';
    ctx.wake();
  }
  function charge(amount){
    power=clamp(amount,0,1);
    const value=Math.round(power*100);
    $('powerTrack').setAttribute('aria-valuenow',value);
    $('powerMeter').style.height=value+'%';
    $('pull').textContent=value?value+'%':'引く';
    $('stroke').textContent=(value||55)+'%で突く';
    ctx.wake();
  }
  function english(x,y){
    const n=Math.max(1,Math.hypot(x,y)/.92);
    spin={x:x/n,y:y/n};
    const marker=$('spinPad').firstElementChild;
    marker.style.left=(50+spin.x*41)+'%';
    marker.style.top=(50-spin.y*41)+'%';
    $('spinPad').setAttribute('aria-label','打点は横 '+Math.round(spin.x*100)+'、縦 '+Math.round(spin.y*100)+'。矢印キーで調整');
    ctx.wake();
  }
  function play(amount){
    if(!ctx.enabled)return;
    if(amount<.09){
      charge(0);ctx.tell('キューを9%以上引いてから放してください。');return;
    }
    ctx.launch(release(aim,amount,spin.x,spin.y));
  }
  function setCamera(index){
    camera=index;
    const name=presets[camera][1];
    $('cueCamera').textContent=name;
    $('cueCamera').setAttribute('aria-label','視点を切り替える。現在は'+name);
    ctx.wake();
  }
  $('natural').onclick=()=>{charge(0);rotate(spec.start);english(0,0);};
  $('stroke').onclick=()=>play(power||.55);
  $('cueCamera').onclick=()=>setCamera((camera+1)%presets.length);
  $('fine').onclick=()=>{
    $('fine').setAttribute('aria-pressed',fine=!fine);
    ctx.tell(fine?'微調整。短く押して方向を合わせよう。':'通常の向き調整に戻しました。');
  };
  function setup(index){
    input.cancel();
    spec=layout(ctx.seed,index);
    physics=createTable(spec,{
      onStrike:({speed})=>ctx.sound.cue('cue',speed/5),
      onCollide:({a,b,speed})=>{
        if(!film.contact){
          film.collision(a,b,physics);
          view.impact(film.contact,false);
        }
        ctx.sound.cue('ball',speed/2);
      },
      onRail:({speed})=>ctx.sound.cue('rail',speed/3),
      onPocket:({id,pocket})=>{
        film.pocket(id,pocket,physics);
        const pot=film.pots.at(-1);
        view.impact(pot,true);
        ctx.sound.cue('pot');
        $('cuePlan').textContent=id?id+'番を '+letter(pocket)+' へ':'手球が落ちました';
      }
    });
    view.effects.length=0;
    film.reset();film.align(physics.balls,true);
    snap=true;stroke=null;playing=beginning=false;recap=false;zoom=null;
    $('destination').textContent=spec.target+'番 → '+letter(spec.pocket.index)+' '+spec.pocket.name;
    $('cuePlan').textContent=names[index];
    charge(0);english(0,0);rotate(spec.start);setCamera(camera);
  }
  function begin(move,replay){
    input.cancel();
    const [angle,force,x,y]=unpack(move);
    rotate(angle);charge(force);english(x,y);
    stroke=0;playing=true;beginning=true;
    recap=replay&&!ctx.quiet;
    if(ctx.reduced)strike();
  }
  function strike(){
    beginning=false;
    stroke=null;
    physics.shoot(aim,power,spin.x,spin.y);
    film.begin(physics.balls);
    charge(0);
  }
  function frame(dt){
    if(!physics)return false;
    if(beginning){
      stroke+=dt;
      if(stroke>=ramp)strike();
    }else if(physics.inShot){
      const scale=recap&&film.contact&&film.time-film.contact.time<.35?.55:film.time>6?1.8:1;
      const done=film.advance(physics,dt*scale);
      if(recap&&film.pots.length)zoom={hit:film.pots.at(-1)};
      else if(recap&&film.contact&&film.time-film.contact.time<.36)zoom={hit:film.contact};
      else zoom=null;
      if(done){
        zoom=null;playing=false;
        ctx.settle(tally(spec,physics));
      }
    }
    const data={
      phase:'game',mode:'9',physics,
      pose:physics.inShot?film.interpolate():film.live,
      replay:zoom,moving:physics.inShot||!beginning&&ctx.phase!=='aim'&&ctx.phase!=='opening',
      view:presets[camera][0],aim,spin,power,stroke:beginning?(stroke/ramp)**2:undefined,
      reduced:ctx.quiet,assist:true,hand:null,
      call:{ball:spec.first,pocket:spec.pocket.index},target:spec.first,waiting:false
    };
    const moving=view.render(data,dt,snap);
    if(physics.inShot&&(film.contact||film.time>.53))ctx.still();
    snap=false;
    return moving||playing;
  }
  function resize(w,h,dpr){
    input.cancel();snap=true;
    const r=Math.max(dpr,view.club.renderer&&!view.lost?1:dpr);
    ctx.ink.width=Math.round(w*r);ctx.ink.height=Math.round(h*r);
    view.ctx.setTransform(r,0,0,r,0,0);
    view.dpr=r;
    view.lens.resize(w,h);
    if(!view.lost){
      view.club.resize(w,h,dpr);
      // WebGL buffers floor non-integer sizes. Match the renderer's
      // rounded viewport to the actual buffer, including power saving.
      view.club.renderer?.setViewport(0,0,ctx.canvas.width/dpr,ctx.canvas.height/dpr);
    }
  }
  function describe(result){
    if(result.scratch)return ['スクラッチ','手球も落ちたため0点。手球の下を突くと戻せます。'];
    if(!result.contact)return ['ファウル','最初に'+spec.first+'番に当てます。方向は「微調整」で少しずつ。'];
    if(result.direct)return [spec.combo?'コンビ成功！':'指定ポケット！',spec.target+'番を '+letter(result.pocket)+' に沈めました。'];
    if(result.pocket!=null)return ['ポケット成功','別の穴に入りました。狙いは '+letter(spec.pocket.index)+' です。'];
    return ['ナイスタッチ','最初の接触 25点、指定ポケットへの近さ '+(result.points-25)+'点'];
  }
  function dispose(){
    input.cancel();
    view.surface?.release();
    disposeModel(view.club.scene);
    view.club.renderer?.dispose();
    view.club.renderer?.forceContextLoss();
  }
  return {setup,frame,begin,describe,valid,resolve,cancel:input.cancel,dispose,resize};
}
