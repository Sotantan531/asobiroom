// Do not downgrade a record from another tab, overwrite unknown fields,
// or replace damaged data. Sound only changes when its control was used.
export function retain(key,record){
  let previous=record.sound;
  const commit=()=>{
    try{
      const raw=localStorage.getItem(key),old=raw===null?{}:JSON.parse(raw);
      if(!old||typeof old!=='object'||Array.isArray(old)||old.version!=null||
        old.v!=null||('sound'in old&&typeof old.sound!=='boolean')||
        ('best'in old&&(!Number.isFinite(old.best)||old.best<0)))throw Error('record');
      if(old.best&&(!record.best||old.best<record.best))record.best=old.best;
      const sound=record.sound!==previous?record.sound:old.sound??previous;
      if(localStorage.getItem(key)!==raw)throw Error('Concurrent update');
      localStorage.setItem(key,JSON.stringify({...old,best:record.best,sound}));
      previous=record.sound;commit.blocked=false;
    }catch{commit.blocked=true}
    return !commit.blocked;
  };
  return commit;
}

export function analysis(round,trace,best){
  if(round.status==='clear'){
    if(!best)return '初成功　自己ベストを記録';
    const gap=round.elapsed-best;
    return '前のベスト比 '+(gap>0?'+':'')+gap.toFixed(3)+'秒';
  }
  if(round.peak<1.26)return '';
  // Read the measured descent, not the position after a bounce.
  const pose=new Float32Array(9);
  for(let i=0;i<trace.count;i++){
    trace.read(i,pose);
    if(pose[2]<1.39||pose[1]>.515)continue;
    const x=pose[0],z=pose[2]-2.6;
    const dx=Math.abs(x),dz=Math.abs(z);
    return '下降時　中心から'+(dx>dz?(x>0?'右':'左'):(z>0?'手前':'奥'))+
      Math.round(Math.max(dx,dz)*1000)+'mm';
  }
  return '';
}

// Record only the actual game viewport. Never capture another player's
// identity, browser chrome, or the surrounding page.
export async function legacyFilm(canvas,trace,seek,finished){
  const out=document.createElement('canvas');
  out.width=720;out.height=960;
  const c=out.getContext('2d');
  const duration=Math.min(10500,Math.max(3400,(trace.count-1)*20));
  const area=document.getElementById('window');
  const glass=document.getElementById('glass');
  const hud=document.getElementById('hud');
  let raf,started=false,released=false;
  const end=()=>{
    if(released)return;
    released=true;
    cancelAnimationFrame(raf);out.width=1;hud.inert=false;finished();
  };
  hud.inert=true;
  try{
    await window.AsobiNext.highlight({
      canvas:out,label:'鉄球の試練　タイム',duration,
      start(){
        const start=performance.now();
        started=true;
        function paint(){
          const age=performance.now()-start,index=Math.round((trace.count-1)*Math.min(1,age/(duration-250)));
          const elapsed=seek(index);
          const r=area.getBoundingClientRect(),d=canvas.getBoundingClientRect();
          if(r.width>1&&r.height>1&&d.width>1&&d.height>1){
            const scale=Math.min(720/r.width,780/r.height);
            const w=r.width*scale,h=r.height*scale;
            const g=c.createLinearGradient(0,0,0,960);
            g.addColorStop(0,'#184964');g.addColorStop(1,'#07131f');
            c.fillStyle=g;c.fillRect(0,0,720,960);
            for(const layer of [canvas,glass]){
              const sx=layer.width/d.width,sy=layer.height/d.height;
              c.drawImage(layer,(r.x-d.x)*sx,(r.y-d.y)*sy,r.width*sx,r.height*sy,
                360-w/2,480-h/2,w,h);
            }
            c.fillStyle='#ffe6b2';c.font='bold 39px sans-serif';c.textAlign='center';
            c.fillText('鉄球の試練　タイム',360,64);
            c.fillStyle='#a8f6ff';c.fillText(elapsed.toFixed(2)+' 秒',360,921);
          }
          if(age<duration)raf=requestAnimationFrame(paint);
        }
        paint();
      },
      end
    });
  }catch{
    end();
    document.getElementById('tip').textContent='録画の準備に失敗しました。';
  }finally{if(!started)end()}
}
