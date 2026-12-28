import {checkerCenters,checkerZ} from '../../labs/medal-pusher/layout.js';
import {signals,section} from './signals.js';
import {casting,blue,plum,brass,ruby} from './casting.js';

export function litLane(){
  let plan,seed;
  const count=[0,0,0],state={count,lane:-1,hit:false};
  return f=>{
    if(!f){state.lane=-1;return state}
    const {proof,lit}=f;
    if(seed!==proof.seed){seed=proof.seed;plan=signals(seed)}
    const bar=section(proof.t+Number(!proof.t));
    count.fill(0);
    for(let j=0;j<lit.length;j++){
      if(lit[j][0]!==160||lit[j][1]!==160)count[plan[j].lane]++;
    }
    state.lane=plan[bar].lane;
    state.hit=proof.gates.some(code=>section(Math.floor(code/3))===bar);
    return state;
  };
}

// The six medals in this rack replace a row on the deck. The dropping
// body inherits the carriage velocity, and can still ricochet off coins.
export function feeder(T,carriage,source){
  const derive=litLane();
  let group,stock,pointer,lamps,prior;
  const matrix=new T.Matrix4();
  function build(){
    group=new T.Group();
    group.position.z=checkerZ;carriage.add(group);
    const g=casting(T,({tube,ring,block,bulb})=>{
      for(const s of [-1,1]){
        tube(brass,[s*2.54,.42,0],[s*2.54,1.327,0],.025);
        tube(brass,[s*2.54,.45,-.28],[s*2.54,1.27,0],.016);
        bulb(blue,s*2.54,1.322,0,.044);
      }
      for(const x of checkerCenters){
        ring(plum,x,1.327,0,.252,.031,24,true);
        ring(brass,x,1.648,0,.256,.018,24,true);
        for(let i=0;i<3;i++){
          const t=2*Math.PI*i/3,dx=Math.sin(t)*.252+x,dz=-Math.cos(t)*.252;
          tube(brass,[dx,1.323,dz],[dx,1.649,dz],.017);
        }
        block(ruby,x,1.311,.238,.12,.047,.028);
      }
      for(const [from,to] of [[-2.54,-1.653],[-1.147,-.253],[.253,1.147],[1.653,2.54]])
        tube(brass,[from,1.329,0],[to,1.329,0],.021);
    });
    group.add(new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,metalness:.55,roughness:.26})));
    stock=new T.InstancedMesh(source.geometry,source.material,6);
    stock.frustumCulled=false;
    group.add(stock);
    lamps=new T.MeshBasicMaterial({color:0x76ffff,toneMapped:false});
    pointer=new T.Mesh(new T.TorusGeometry(.261,.025,6,28),lamps);
    pointer.rotation.x=Math.PI/2;group.add(pointer);
  }
  return f=>{
    if(!f){if(group)group.visible=false;return -1}
    if(!group)build();
    group.visible=true;
    const {count,lane,hit}=derive(f);
    const digits=count[0]+10*count[1]+100*count[2];
    if(digits!==prior){
      stock.count=0;
      for(let i=0;i<3;i++)for(let j=0;j<count[i];j++)
        stock.setMatrixAt(stock.count++,matrix.makeTranslation(checkerCenters[i],1.39+j*.078,0));
      stock.instanceMatrix.needsUpdate=true;prior=digits;
    }
    pointer.position.set(checkerCenters[lane],1.65,0);
    lamps.color.setHex(hit?0xffed6f:0x51faff);
    return lane;
  };
}
