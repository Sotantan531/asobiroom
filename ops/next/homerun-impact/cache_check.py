"""Compare cached and dynamic defenders on the very same browser frame."""
from check import engine, candidate, client, ready, automate

INSTALL="""async()=>{
  const {FieldView}=await import('/dev/refresh/homerun/software.js?v=20261220c');
  const proto=FieldView.prototype;
  const draw=proto.draw;
  const phases=window.visited={};
  proto.draw=function(park,team,layers){
    const label=document.getElementById('stage').dataset.phase;
    draw.call(this,park,team,layers);
    if(!team.resting){phases.dynamic=(phases.dynamic||0)+1;return}
    if(!['waiting','windup','pitch'].includes(label))return;
    if(phases[label])return;
    const colors=this.rgb32.slice(),depth=this.depth.slice();
    draw.call(this,park,{...team,resting:null},layers);
    let changed=0;
    for(let i=0;i<colors.length;i++)if(colors[i]!==this.rgb32[i]||depth[i]!==this.depth[i])changed++;
    phases[label]={n:colors.length,changed};
    if(label==='waiting'){
      // Compare CPU paint times without scheduling extra animation frames
      // or changing application data. Reuse a warm park on both paths.
      const log=phases.time={static:[],dynamic:[]};
      const original={...team,resting:null};
      for(const line of ['dynamic','static','static','dynamic']){
        const list=log[line],pick=line==='static'?team:original;
        for(let n=0;n<13;n++){
          const start=performance.now();
          draw.call(this,park,pick,layers);
          if(n>=3)list.push(performance.now()-start);
        }
      }
      for(const [k,v] of Object.entries(log)){
        v.sort((x,y)=>x-y);log[k]=(v[9]+v[10])/2;
      }
    }
  };
}"""

with engine() as browser,client(browser,candidate(),(390,844),flat=True) as p:
    ready(p)
    p.evaluate(INSTALL)
    automate(p)
    p.tap('#nightOpen')
    p.tap('#night-rookie')
    p.tap('#nightGo')
    p.wait_for_function('visited.dynamic>2',timeout=95000)
    result=p.evaluate('visited')
    print(result)
    for k in ('waiting','windup','pitch'):
        assert result[k]['n']>1e5 and result[k]['changed']==0
