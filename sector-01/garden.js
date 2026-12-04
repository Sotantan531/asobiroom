// Hand-defined garden districts, each with its own irregular hedge rhythm.
// No traced coordinates, repeated global grid, or mirrored sectors.
const mapScale=1.2,baseDepth=41.08,gardenSize=46*mapScale,gardenDepth=baseDepth*mapScale;
const scalePoint=([x,z])=>[x*mapScale,z*mapScale];
const mazeLeft=.68,mazeBottom=.68,mazeRight=45.72,mazeTop=40.72;
const districts=[
 // x0,z0,x1,z1, typical passage cell width, typical length, preferred orientation
 [.68,.68,12.4,15.8,2.0,3.15,0],
 [.68,15.8,12.4,28.4,1.65,2.35,1],
 [.68,28.4,12.4,40.72,2.5,2.0,0],
 [12.4,.68,26.8,10.6,1.65,2.55,1],
 [12.4,10.6,26.8,24.5,2.35,3.05,0],
 [12.4,24.5,26.8,40.72,1.9,2.75,1],
 [26.8,.68,37.5,18.1,2.55,1.85,0],
 [26.8,18.1,37.5,31.7,1.7,2.6,1],
 [26.8,31.7,37.5,40.72,2.45,2.05,0],
 [37.5,.68,45.72,12.2,1.8,2.7,1],
 [37.5,12.2,45.72,26.9,2.15,2.35,0],
 [37.5,26.9,45.72,40.72,1.65,2.95,1]
];
function gardenLayout(seed){
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 function split(a,b,mean){
  const len=b-a,n=Math.max(1,Math.round(len/mean)),min=1.17;
  const weights=Array.from({length:n},()=>.18+random()**1.35*2.2),sum=weights.reduce((s,w)=>s+w,0);
  const spare=Math.max(0,len-min*n),out=[a];
  for(const w of weights)out.push(out[out.length-1]+min+spare*w/sum);
  out[n]=b;return out;
 }
 const tiles=[];
 for(const [x0,z0,x1,z1,w,h,dir] of districts){
  if(dir===0){const bands=split(z0,z1,h);for(let i=0;i<bands.length-1;i++){const cuts=split(x0,x1,w*(.85+.35*random()));for(let j=0;j<cuts.length-1;j++)tiles.push({x0:cuts[j],x1:cuts[j+1],z0:bands[i],z1:bands[i+1]});}}
  else{const bands=split(x0,x1,w);for(let i=0;i<bands.length-1;i++){const cuts=split(z0,z1,h*(.85+.35*random()));for(let j=0;j<cuts.length-1;j++)tiles.push({x0:bands[i],x1:bands[i+1],z0:cuts[j],z1:cuts[j+1]});}}
 }
 const edges=[],eps=1e-6,near=(a,b)=>Math.abs(a-b)<eps;
 for(let a=0;a<tiles.length;a++)for(let b=a+1;b<tiles.length;b++){
  const u=tiles[a],v=tiles[b];let vertical=false,k=0,lo=0,hi=0;
  if(near(u.x1,v.x0)||near(v.x1,u.x0)){vertical=true;k=near(u.x1,v.x0)?u.x1:v.x1;lo=Math.max(u.z0,v.z0);hi=Math.min(u.z1,v.z1);}
  else if(near(u.z1,v.z0)||near(v.z1,u.z0)){k=near(u.z1,v.z0)?u.z1:v.z1;lo=Math.max(u.x0,v.x0);hi=Math.min(u.x1,v.x1);}
  if(hi-lo>eps)edges.push({a,b,vertical,k,lo,hi,weight:random(),open:false});
 }
 const parent=tiles.map((_,i)=>i),degree=new Uint8Array(tiles.length);
 const root=a=>{while(parent[a]!==a){parent[a]=parent[parent[a]];a=parent[a];}return a;};
 const options=edges.filter(e=>e.hi-e.lo>=.83);
 const connect=e=>{e.open=true;degree[e.a]++;degree[e.b]++;};
 for(const e of [...options].sort((a,b)=>a.weight-b.weight)){const a=root(e.a),b=root(e.b);if(a!==b){connect(e);parent[a]=b;}}
 if(tiles.some((_,i)=>root(i)!==root(0)))return null;
 let loops=0;for(const e of options.filter(e=>!e.open).sort((a,b)=>(degree[a.a]+degree[a.b])-(degree[b.a]+degree[b.b])||a.weight-b.weight)){
  if(loops>=Math.round(tiles.length*.29))break;if(degree[e.a]>=4||degree[e.b]>=4)continue;connect(e);loops++;
 }
 const segments=new Map();
 function segment(e,a,b){if(b-a<.045)return;const key=(e.vertical?'v':'h')+e.k.toFixed(6);if(!segments.has(key))segments.set(key,{vertical:e.vertical,k:e.k,list:[]});segments.get(key).list.push([a,b]);}
 for(const e of edges){
  const len=e.hi-e.lo;
  if(!e.open){segment(e,e.lo,e.hi);continue;}
  // A varied opening: some broad junctions, some narrow offset doorways.
  if(len<1.55||random()<.32)continue;
  const width=Math.min(len, .99+random()*1.15);
  if(len-width<.24)continue;
  const shift=(len-width)*(.08+.84*random());
  segment(e,e.lo,e.lo+shift);segment(e,e.lo+shift+width,e.hi);
 }
 const hedges=[];
 for(const {vertical,k,list} of segments.values()){
  list.sort((a,b)=>a[0]-b[0]);const merged=[];
  for(const [a,b] of list){const prev=merged[merged.length-1];if(prev&&a<=prev[1]+.035)prev[1]=Math.max(prev[1],b);else merged.push([a,b]);}
  for(const [a,b] of merged){const r=.115+random()*.075;hedges.push(vertical?[k-r,a-r,k+r,b+r]:[a-r,k-r,b+r,k+r]);}
 }
 return {tiles,hedges,loops};
}
const maze=Array.from({length:8},(_,i)=>gardenLayout(0x73c154d+i*9187)).find(Boolean);
if(!maze)throw Error('Garden layout disconnected');
const originalHedges=maze.hedges,baseWalls=[...originalHedges];
const gateX=maze.tiles.filter(t=>t.z1===mazeTop).sort((a,b)=>Math.abs((a.x0+a.x1)/2-30.5)-Math.abs((b.x0+b.x1)/2-30.5))[0];
const gateCenter=(gateX.x0+gateX.x1)/2,gateLeftX=gateCenter-.645,gateRightX=gateCenter+.645;
const spawnTile=maze.tiles.filter(t=>t.z0===mazeBottom).sort((a,b)=>Math.abs((a.x0+a.x1)/2-18.5)-Math.abs((b.x0+b.x1)/2-18.5))[0];
const gate={x:gateCenter*mapScale,z:40.42*mapScale},spawn={x:(spawnTile.x0+spawnTile.x1)/2*mapScale,z:(spawnTile.z0+spawnTile.z1)/2*mapScale};
baseWalls.push([.32,.32,45.98,.68],[.32,40.72,gateLeftX,41.08],[gateRightX,40.72,45.98,41.08],[.32,.32,.68,41.08],[45.72,.32,46.08,41.08]);
const walls=baseWalls.map(rect=>rect.map(v=>v*mapScale));
const hedgeHeight=1.43,outerHeight=1.95;
const collisionWalls=[...walls,[gateLeftX,40.72,gateRightX,41.08].map(v=>v*mapScale)],wallBins=new Map();
for(const rect of collisionWalls){const [a,b,c,d]=rect;for(let x=Math.floor(a);x<=Math.floor(c);x++)for(let z=Math.floor(b);z<=Math.floor(d);z++){const key=z*64+x;if(!wallBins.has(key))wallBins.set(key,[]);wallBins.get(key).push(rect);}}
function fitsAt(x,z,r=.19){if(x-r<=.68*mapScale||x+r>=45.72*mapScale||z-r<=.68*mapScale||z+r>=40.72*mapScale)return false;for(let i=Math.floor(x-r);i<=Math.floor(x+r);i++)for(let j=Math.floor(z-r);j<=Math.floor(z+r);j++)for(const [a,b,c,d] of wallBins.get(j*64+i)||[])if(x+r>=a&&x-r<=c&&z+r>=b&&z-r<=d)return false;return true;}
const free=(x,z)=>fitsAt(x,z,0);
function gardenSpot(tx,tz,avoid=[]){
 let best=null,bestScore=Infinity;
 for(const t of maze.tiles){const x=(t.x0+t.x1)/2*mapScale,z=(t.z0+t.z1)/2*mapScale;
  if(!fitsAt(x,z,.37)||avoid.some(o=>Math.hypot(x-o[0],z-o[1])<2))continue;
  const d=Math.hypot(x-tx*mapScale,z-tz*mapScale);if(d<bestScore){bestScore=d;best=[x,z];}
 }
 return best;
}
const shardSites=[];for(const [x,z] of [[4.4,8.1],[7.4,32.7],[18.7,35.3],[23.7,16.4],[33.8,29.2],[42.4,7.6]])shardSites.push(gardenSpot(x,z,shardSites));
const hunterSites=[];for(const [x,z] of [[3.3,37.4],[42.0,23.1],[26.1,30.4]])hunterSites.push(gardenSpot(x,z,[...shardSites,...hunterSites]));
const detectorSites=[gardenSpot(spawn.x/mapScale+2.3,spawn.z/mapScale+1.4,[...shardSites,[spawn.x,spawn.z]])];
function corridorTraps(){
 const candidates=[],items=[...shardSites,...hunterSites,...detectorSites,[spawn.x,spawn.z],[gate.x,gate.z]];
 // Measure exact free cross-section of the actual hedges, not nominal tile width.
 function bounds(x,z,axis){
  let lo=axis==='x'?.68*mapScale:.68*mapScale,hi=axis==='x'?45.72*mapScale:40.72*mapScale;
  for(const [a,b,c,d] of collisionWalls){
   if(axis==='x'){if(z<b||z>d)continue;if(c<=x)lo=Math.max(lo,c);if(a>=x)hi=Math.min(hi,a);}
   else{if(x<a||x>c)continue;if(d<=z)lo=Math.max(lo,d);if(b>=z)hi=Math.min(hi,b);}
  }return [lo,hi];
 }
 for(let z=1.6;z<gardenDepth-1.6;z+=.44)for(let x=1.6;x<gardenSize-1.6;x+=.44){
  if(!fitsAt(x,z,.27)||items.some(p=>Math.hypot(p[0]-x,p[1]-z)<2.1))continue;
  for(const axis of ['z','x']){
   const cross=axis==='z'?'x':'z',[lo,hi]=bounds(x,z,cross),width=hi-lo;
   if(width<.95||width>2.85)continue;
   const cx=axis==='z'?(lo+hi)/2:x,cz=axis==='z'?z:(lo+hi)/2;
   if(!fitsAt(cx,cz,.27))continue;
   const slices=[-.47,0,.47].map(v=>bounds(cx+(axis==='x'?v:0),cz+(axis==='z'?v:0),cross));
   if(slices.some(([a,b])=>Math.abs(a-lo)>.025||Math.abs(b-hi)>.025))continue;
   if(!fitsAt(cx+(axis==='x'?-.72:0),cz+(axis==='z'?-.72:0),.19)||!fitsAt(cx+(axis==='x'?.72:0),cz+(axis==='z'?.72:0),.19))continue;
   candidates.push({x:cx,z:cz,halfX:axis==='z'?width/2:.46,halfZ:axis==='z'?.46:width/2,axis,width});
  }
 }
 const used=[];for(const [tx,tz] of [[7,7],[8,26],[19,18],[28,7],[34,28],[43,35]]){
  const eligible=candidates.filter(c=>!used.some(o=>Math.hypot(c.x-o.x,c.z-o.z)<5));
  eligible.sort((a,b)=>Math.hypot(a.x-tx*mapScale,a.z-tz*mapScale)-Math.hypot(b.x-tx*mapScale,b.z-tz*mapScale));
  if(eligible.length)used.push(eligible[0]);
 }
 return used;
}
const trapSites=corridorTraps();
const decoys=[];function nearbyDecoys(cam,angle){return decoys;}
const mat={stone:0,hedge:1,path:2,bark:3,leaf:4,iron:5,light:6,statue:7,dark:8,eye:9,moss:10,bronze:11};
let dest=[],seed=98172;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function tri(a,b,c,m){let u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;for(let p of [a,b,c])dest.push(...p,...n.map(k=>k/l),m)}
function quad(a,b,c,d,m){tri(a,b,c,m);tri(a,c,d,m)}
function box(x,y,z,w,h,d,m){let X=x+w,Y=y+h,Z=z+d;quad([x,y,z],[x,Y,z],[X,Y,z],[X,y,z],m);quad([X,y,Z],[X,Y,Z],[x,Y,Z],[x,y,Z],m);quad([x,y,Z],[x,Y,Z],[x,Y,z],[x,y,z],m);quad([X,y,z],[X,Y,z],[X,Y,Z],[X,y,Z],m);quad([x,Y,z],[x,Y,Z],[X,Y,Z],[X,Y,z],m)}
function tube(a,b,r,R,m,k=7){let axis=b.map((v,i)=>v-a[i]),l=Math.hypot(...axis);if(!l)return;axis=axis.map(v=>v/l);let u=Math.abs(axis[1])>.97?[1,0,0]:[axis[2],0,-axis[0]];l=Math.hypot(...u);u=u.map(v=>v/l);let v=[axis[1]*u[2]-axis[2]*u[1],axis[2]*u[0]-axis[0]*u[2],axis[0]*u[1]-axis[1]*u[0]];function at(c,rad,i){let t=2*Math.PI*i/k;return c.map((q,j)=>q+rad*(u[j]*Math.cos(t)+v[j]*Math.sin(t)))}for(let i=0;i<k;i++){quad(at(a,r,i),at(a,r,i+1),at(b,R,i+1),at(b,R,i),m);tri(b,at(b,R,i),at(b,R,i+1),m)}}
function oval(x,y,z,w,h,d,m,k=12,rows=8){function at(i,j){let a=i*2*Math.PI/k,b=Math.PI*j/rows;return [x+w*Math.sin(b)*Math.cos(a),y+h*Math.cos(b),z+d*Math.sin(b)*Math.sin(a)]}for(let j=0;j<rows;j++)for(let i=0;i<k;i++)quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),m)}
function tree(x,z,height){tube([x,0,z],[x+.07,height*.7,z],.19,.075,3);function branch(a,t,len,h,r,n){let b=[a[0]+Math.cos(t)*len,a[1]+h,a[2]+Math.sin(t)*len];tube(a,b,r,r*.48,3,5);if(n){for(let s of [-1,1])branch(b,t+s*(.3+rnd()),len*.62,h*(.4+rnd()*.35),r*.5,n-1)}}for(let i=0;i<6;i++)branch([x,height*(.36+i*.055),z],i*2.4,.65+rnd(),.4+rnd()*.4,.08,2)}
function lamp(x,z){box(x-.13,0,z-.13,.26,.14,.26,0);tube([x,.12,z],[x,1.5,z],.048,.027,5);box(x-.15,1.46,z-.15,.3,.07,.3,5);box(x-.105,1.53,z-.105,.21,.26,.21,6);for(let a of [-.11,.11])for(let b of [-.11,.11])box(x+a,1.52,z+b,.024,.29,.024,5);tube([x,1.8,z],[x,1.95,z],.21,.012,5,4)}
const lamps=[[20.2,40.4],[22.8,40.4],[14.4,5.5],[16.6,5.5],[8.5,10.5],[22.5,10.5],[6.5,18.6],[24.5,18.6],[17.3,33.7],[19.7,33.7],[32.5,6.5],[5.5,33.5]];
function bench(x,z){
for(let dx of [-.45,.45]){box(x+dx,.01,z-.13,.07,.32,.3,5);box(x+dx,.28,z+.12,.04,.36,.05,5)}
for(let k=0;k<3;k++)box(x-.55,.32,z-.17+k*.12,1.1,.045,.09,3);
for(let y of [.49,.60])box(x-.55,y,z+.14,1.1,.075,.045,3)}
function fountain(){let x=21.5,z=21.5;tube([x,1.17,z],[x,1.31,z],.98,1.05,0,24);tube([x,1.3,z],[x,1.34,z],.91,.91,5,24);tube([x,1.3,z],[x,1.85,z],.26,.13,0,16);tube([x,1.84,z],[x,2,z],.14,.53,0,24);tube([x,2,z],[x,2.29,z],.11,.05,0,12);oval(x,2.33,z,.09,.09,.09,0)}
// Turned limestone urns stand on the corners of the formal court.
function urn(x,z){
 const profile=[[0,.25],[.09,.25],[.12,.16],[.26,.11],[.32,.16],[.42,.25],[.52,.28],[.58,.25],[.60,.29],[.64,.29]];
 for(let i=1;i<profile.length;i++){const [a,r]=profile[i-1],[b,R]=profile[i];tube([x,a,z],[x,b,z],r,R,0,14)}
 tube([x,.64,z],[x,.646,z],.24,.24,8,16);
 for(let j=0;j<9;j++){
   const t=j*2.4,dx=Math.cos(t),dz=Math.sin(t),tip=[x+.2*dx,.79+rnd()*.17,z+.2*dz];
   tube([x,.64,z],tip,.009,.003,3,4);
   oval(tip[0],tip[1],tip[2],.045,.075,.035,1,5,3);
 }
}
function gardenDetails(){
 for(const x of [16.85,26.15])for(const z of [16.85,26.15])urn(x,z);
 // Inlaid paving and a broken rim on the existing central fountain: entirely
 // inside its blocked footprint or flush with the ground. No collision changes.
 // Aged stone paving and engraved edges around the fountain, flush with the walkable surface.
 for(let i=0;i<24;i++){const a=i*Math.PI/12,b=a+.19;const at=(t,r)=>[21.5+Math.cos(t)*r,.004,21.5+Math.sin(t)*r];quad(at(a,1.12),at(b,1.12),at(b,1.62),at(a,1.62),i%3===0?0:2);}
 for(const r of [2.35,3.15])for(let i=0;i<48;i++){const a=i*Math.PI/24,b=(i+.83)*Math.PI/24;const at=(t,d)=>[21.5+Math.cos(t)*d,.005,21.5+Math.sin(t)*d];quad(at(a,r),at(b,r),at(b,r+.06),at(a,r+.06),11);}
 for(let i=0;i<20;i++){const t=i*Math.PI/10,x=21.5+Math.cos(t)*.96,z=21.5+Math.sin(t)*.96;box(x-.065,1.305,z-.065,.13,.045,.13,i%4===0?8:0);}
 // Engraved radial stonework, flush with the central courtyard.
 for(let i=0;i<24;i++){const a=i*Math.PI/12,r=2.75;const point=(d,s)=>[21.5+Math.cos(a)*d-Math.sin(a)*s,.006,21.5+Math.sin(a)*d+Math.cos(a)*s];quad(point(r-.22,0),point(r,-.035),point(r+.22,0),point(r,.035),11);}
 // Weathered caps on blocked stone beds emphasize safe walkable ground.
 for(let z=2;z<gardenSize-2;z++)for(let x=2;x<gardenSize-2;x++)if(grid[z][x]==='S'&&(x+z)%3===0&&free(x+.5,z-1+.5)){box(x+.31,1.22,z+.10,.38,.065,.12,11);}
 for(const [x,z] of [[11,3],[22,4],[8,15],[31,20],[36,12],[14,35],[3,36],[21,30]]){
   if(free(x,z))continue;
   for(let j=0;j<4;j++){
    let prev=[x+.12+j*.18,1.24,z-.038];
    for(let k=0;k<7;k++){const pt=[prev[0]+(rnd()-.5)*.105,prev[1]-.115,prev[2]-.002];
     tube(prev,pt,.009,.006,3,4);
     const sign=k%2?1:-1;
     quad(pt,[pt[0]+sign*.042,pt[1]+.024,pt[2]-.018],[pt[0]+sign*.094,pt[1]-.018,pt[2]-.026],[pt[0]+sign*.045,pt[1]-.045,pt[2]-.018],1);
     prev=pt;
    }
   }
 }
 for(let i=0;i<2500;i++){
   const x=1+rnd()*(gardenSize-2),z=1+rnd()*(gardenSize-2);
   if(!free(x,z)||[[-1,0],[1,0],[0,-1],[0,1]].every(([a,b])=>free(x+a,z+b)))continue;
   const t=rnd()*6.28,u=Math.cos(t)*.055,v=Math.sin(t)*.055;
   quad([x-u,.008,z-v],[x-v*.38,.02,z+u*.38],[x+u,.009,z+v],[x+v*.38,.012,z-u*.38],3);
 }
}
function grounds(){
 dest=[];seed=912;quad([.32,0,.32],[.32,0,baseDepth],[45.98,0,baseDepth],[45.98,0,.32],2);
 // Dense clipped hedges use the existing narrow collision footprint.
 for(let i=0;i<baseWalls.length;i++){
  const [x,z,X,Z]=baseWalls[i],w=X-x,d=Z-z,edge=i>=originalHedges.length,h=hedgeHeight,alongX=w>d,len=alongX?w:d,thick=alongX?d:w;
  if(edge){ // Short solid masonry sections also render correctly in tile-binned fallback.
   const segments=Math.ceil(len/1.25);for(let j=0;j<segments;j++){const a=j/segments,b=(j+1)/segments,xx=alongX?x+w*a:x,zz=alongX?z:z+d*a,ww=alongX?w*(b-a):w,dd=alongX?d:d*(b-a);box(xx,0,zz,ww,outerHeight,dd,18);box(xx,outerHeight,zz,ww,.075,dd,18);}continue;
  }
  box(x,0,z,w,.09,d,3);box(x,.08,z,w,h-.17,d,1);
  // Irregular rounded crown, entirely within the original wall width.
  const n=Math.max(1,Math.ceil(len/.85));
  for(let j=0;j<n;j++){
   const t=(j+.5)/n,cx=alongX?x+t*w:(x+X)/2,cz=alongX?(z+Z)/2:z+t*d;
   const radiusLong=len/n*.49,radiusShort=thick*.49,top=h-.10+(rnd()-.5)*.055;
   oval(cx,top,cz,alongX?radiusLong:radiusShort,.10+rnd()*.045,alongX?radiusShort:radiusLong,1,6,3);
   // Leaf clusters on both faces: inset centers with tiny relief, no new collision.
   for(let side of [-1,1])for(let band=0;band<(j%2===0?1:0);band++){
    const yy=.22+rnd()*(h-.43),offset=side*thick*.37;
    const xx=cx+(alongX?(rnd()-.5)*radiusLong:offset),zz=cz+(alongX?offset:(rnd()-.5)*radiusLong);
    oval(xx,yy,zz,alongX?radiusLong*.60:thick*.125,.10+rnd()*.05,alongX?thick*.125:radiusLong*.60,1,5,2);
   }
  }
 }
 // Grey masonry gateposts, frame at north boundary.
 for(const x of [gateLeftX-.02,gateRightX+.02]){box(x-.11,0,40.70,.22,2.12,.36,18);box(x-.15,2.12,40.66,.30,.10,.44,18);}
 for(let x=2;x<45;x+=5){tree(x,.20,3.1+rnd());tree(x,41.22,3.1+rnd());}
 for(let z=3;z<40;z+=6){tree(.20,z,3.1+rnd());tree(46.05,z,3.1+rnd());}
 for(let i=0;i<dest.length;i+=7){dest[i]*=mapScale;dest[i+2]*=mapScale;const nx=dest[i+3]/mapScale,ny=dest[i+4],nz=dest[i+5]/mapScale,l=Math.hypot(nx,ny,nz)||1;dest[i+3]=nx/l;dest[i+4]=ny/l;dest[i+5]=nz/l;}
 return dest;
}
function effigy(pose=0,parts=false,expression=0,lod=.75,jumpscare=false){
dest=[];const stone=7,hair=14,stain=15,PI=Math.PI;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
// Smooth per-vertex normals; the legacy renderer consumes the same 7-float layout.
function surface(fn,U,V,m,outward){U=Math.max(5,Math.ceil(U*lod));V=Math.max(3,Math.ceil(V*lod));const points=[],normals=[];for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
 const u=i/U,v=j/V,p=fn(u,v),du=sub(fn(u+.0005,v),fn(u-.0005,v)),dv=sub(fn(u,v+.0005),fn(u,v-.0005));let n=unit(cross(du,dv));const o=outward?.(p,u,v);if(Math.hypot(...n)<.001)n=o&&Math.hypot(...o)>.001?unit(o):[0,1,0];if(o&&n.reduce((a,x,k)=>a+x*o[k],0)<0)n=n.map(x=>-x);points.push(p);normals.push(n);}
 for(let j=0;j<V;j++)for(let i=0;i<U;i++){let a=j*(U+1)+i,b=a+1,c=a+U+1,d=c+1;for(const k of [a,b,d,a,d,c])dest.push(...points[k],...normals[k],m);}
}
function interp(r,t){let v=clamp(t,0,1)*(r.length-1),i=Math.min(r.length-2,Math.floor(v)),u=v-i;return r[i].map((a,k)=>mix(a,r[i+1][k],u))}
function ell(x,y,z,w,h,d,m=stone,U=24,V=16){surface((u,v)=>{let a=u*2*PI,b=clamp(v,0,1)*PI;return [x+w*Math.sin(b)*Math.cos(a),y+h*Math.cos(b),z+d*Math.sin(b)*Math.sin(a)]},U,V,m,p=>[p[0]-x,p[1]-y,p[2]-z]);}
function strand(points,radii,m=stone,U=12,V=14,grooves=0){surface((u,v)=>{const c=interp(points,v),t=unit(sub(interp(points,v+.002),interp(points,v-.002))),a=unit(cross(t,Math.abs(t[1])>.96?[1,0,0]:[0,1,0])),b=cross(t,a),r=interp(radii.map(x=>[x]),v)[0],q=u*2*PI,rr=r*(1+grooves*Math.cos(q*6+v*3));return c.map((x,k)=>x+rr*(a[k]*Math.cos(q)+b[k]*Math.sin(q)))},U,V,m,(p,u,v)=>sub(p,interp(points,v)));}
const robe=[[.018,.355,.245],[.12,.34,.235],[.29,.31,.22],[.52,.27,.196],[.78,.235,.165],[1.02,.205,.148],[1.19,.235,.185],[1.40,.29,.17],[1.52,.13,.115]];
surface((u,v)=>{let t=u*2*PI,[y,w,d]=interp(robe,v);const fold=1+.10*Math.cos(t*13+y*2.1)+.035*Math.sin(t*24-y*5.3),hem=(1-v)**8*(.018+.012*Math.sin(t*19)+.010*Math.cos(t*31));return [w*Math.cos(t)*fold,y+hem,d*Math.sin(t)*fold-.025*Math.sin(v*PI)]},72,48,stone,p=>[p[0],0,p[2]]);
// Layered drapery panels: sculpted folds with uneven, eroded edges, never a pedestal.
for(const side of [-1,1]){
 surface((u,v)=>{let y=1.46-v*1.40,t=mix(.12,1.23,u)*side,w=.25+.10*v,d=.18+.075*v;let ripple=.021*Math.cos(u*PI*8+v*4);return [Math.sin(t)*(w+ripple),y+.024*Math.sin(u*PI*7)*v,-Math.cos(t)*(d+ripple)-.033*Math.sin(v*PI)]},24,30,stone,()=>[0,0,-1]);
}
// Shoulder mantle and diagonal folds, carved into the torso.
for(let j=0;j<4;j++){const points=[];for(let i=0;i<=16;i++){const t=i/16,x=(t-.5)*.52;points.push([x,1.44-j*.069-.13*Math.sin(t*PI)+.025*(t-.5),-.155-.06*Math.sin(t*PI)])}strand(points,[.019,.026,.021],stone,10,20,.09);}
ell(0,1.55,0,.10,.145,.095);
const arms=[
 [[[-.28,1.42,0],[-.35,1.10,-.08],[-.06,1.02,-.22]],[[.28,1.42,0],[.34,1.15,-.11],[.07,1.12,-.24]]],
 [[[-.28,1.42,0],[-.36,1.17,-.13],[-.26,1.27,-.46]],[[.28,1.42,0],[.36,1.17,-.13],[.26,1.27,-.46]]],
 [[[-.28,1.42,0],[-.37,1.08,-.10],[-.36,.74,-.12]],[[.28,1.42,0],[.36,1.21,-.13],[.085,1.43,-.24]]],
 [[[-.28,1.42,0],[-.36,1.20,-.12],[-.36,1.33,-.48]],[[.28,1.42,0],[.36,1.19,-.12],[.11,1.34,-.23]]]
 ][pose%4];
for(let a=0;a<2;a++){const side=a?1:-1,[shoulder,elbow,wrist]=arms[a],mid=elbow.map((v,i)=>mix(v,wrist[i],.46));ell(...shoulder,.125,.13,.12);
 strand([shoulder,elbow,mid],[.122,.101,.081],stone,24,24,.085);strand([elbow,mid,wrist],[.073,.063,.043],stone,20,20);
 // Flared, hanging stone sleeve and carved cuff.
 const sleeveEnd=mid.map((v,i)=>v+(i===1?-.24:0));surface((u,v)=>{const p=interp([shoulder,elbow,mid],v),t=u*2*PI,rr=.128-.037*v+.012*Math.cos(t*9+v*4);return [p[0]+rr*Math.cos(t),p[1]-(.09+.16*v)*Math.max(0,Math.sin(t))*v,p[2]+rr*Math.sin(t)]},32,24,stone,(p,u,v)=>sub(p,interp([shoulder,elbow,mid],v)));
 strand([mid.map((v,i)=>mix(v,wrist[i],.05)),mid.map((v,i)=>mix(v,wrist[i],.17))],[.085,.083],stone,20,4,.07);
 // Palm and articulated tapered fingers. The hand follows the forearm.
 const d=unit(sub(wrist,mid)),across=unit(cross(d,Math.abs(d[1])>.9?[0,0,1]:[0,1,0])),up=unit(cross(across,d));
 const at=(l,w,h)=>wrist.map((v,i)=>v+d[i]*l+across[i]*w+up[i]*h);
 strand([wrist,at(.04,0,0),at(.089,0,0)],[.043,.055,.041],stone,20,12);
 for(let k=0;k<4;k++){let w=(k-1.5)*.023,l=[.077,.094,.089,.069][k],b=at(.078,w,0),kn=at(.11,w*1.07,.008),tip=at(.078+l,w*1.25,-.014-(pose===1?.014:0));strand([b,kn,tip],[.0125,.011,.0075],stone,10,10);ell(...tip,.0075,.0075,.0075,stone,10,6);}
 strand([at(.026,-side*.036,0),at(.060,-side*.062,.011),at(.095,-side*.057,-.005)],[.016,.012,.008],stone,12,10);
}
const bodyEnd=dest.length;
// Open-faced sculpture with hair parted over the temples, no hood.
// Four completely dark-eyed expressions. The mouth is an actual opening in the facial mesh.
const ex=jumpscare?2:expression%4,jawDrop=[0,.012,.104,.026][ex];
const face=[[1.585,.023,.040,-.045],[1.62,.079,.068,-.041],[1.67,.114,.098,-.039],[1.73,.146,.120,-.027],[1.79,.151,.126,-.024],[1.85,.146,.126,-.019],[1.92,.127,.109,-.011],[1.973,.086,.077,-.002],[2.0,.008,.012,0]].map(([y,w,d,z])=>{
 const j=clamp((1.735-y)/.15,0,1);return [y-j*jawDrop,w*(1-.10*j*(ex===2?1:0)),d,z-.022*j*(ex===2?1:0)];});
function skin(u,v,offset=0){let [y,w,d,z]=interp(face,v);const t=u*2*PI,front=Math.max(0,Math.cos(t));const angle=Math.atan2(Math.sin(t),Math.cos(t));
 const gauss=(x,a,b)=>Math.exp(-((x/a)**2+(y-b[0])**2/(b[1]**2)));
 const socket=.035*(gauss(angle-.49,.22,[1.795,.028])+gauss(angle+.49,.22,[1.795,.028]));
 const nose=.039*gauss(angle,.16,[1.747,.038])+.013*gauss(angle,.24,[1.721,.014]);
 const cheek=(ex===1||ex===3?.021:.012)*(gauss(angle-.72,.25,[1.745,.028])+gauss(angle+.72,.25,[1.745,.028]));
 return [w*Math.sin(t)+offset*Math.sin(t),y,z-d*Math.cos(t)+front*(socket-nose-cheek)-offset*Math.cos(t)];}
const yV=y=>{let i=face.findIndex(r=>r[0]>=y);if(i<0)return 1;if(i===0)return 0;return (i-1+(y-face[i-1][0])/(face[i][0]-face[i-1][0]))/(face.length-1)};
const patch=(fn,U,V,m)=>surface(fn,U,V,m,()=>[0,0,-1]);
const eyeOpen=[.023,.025,.032,.022][ex],mouthHalf=[.43,.94,.73,.83][ex],eyeBandLow=1.751,eyeBandHigh=1.841,eyeHalf=.335,eyeBlack=16;
const faceNormal=p=>[p[0],p[1]-1.79,p[2]+.025];
function mouthY(t,lower){const q=clamp(t,-1,1),w=Math.max(0,1-q*q),corner=[.004,.053,.023,.034][ex]*q*q+(ex===3?.018*q:0);
 return 1.668+corner+(lower?-[.005,.019,.112,.027][ex]:[.003,.009,.020,.006][ex])*w;}
// Keep the rear and sides closed, then connect the upper/lower face to the opening.
// Split the face at the eye band. No pale facial triangles exist inside either socket.
const eyeLowV=yV(eyeBandLow),eyeHighV=yV(eyeBandHigh);
surface((u,v)=>skin(mix(mouthHalf,2*PI-mouthHalf,u)/(2*PI),mix(0,eyeLowV,v)),68,36,stone,faceNormal);
for(const lower of [false,true])surface((u,v)=>{const t=2*u-1,edge=yV(mouthY(t,lower));return skin(t*mouthHalf/(2*PI),lower?mix(0,edge,v):mix(edge,eyeLowV,v))},44,24,stone,faceNormal);
surface((u,v)=>skin(u-.5,mix(eyeHighV,1,v)),72,24,stone,faceNormal);
const eyeCenter=.49;
for(const [lo,hi] of [[-PI,-eyeCenter-eyeHalf],[-eyeCenter+eyeHalf,eyeCenter-eyeHalf],[eyeCenter+eyeHalf,PI]]){
 surface((u,v)=>skin(mix(lo,hi,u)/(2*PI),mix(eyeLowV,eyeHighV,v)),Math.max(8,Math.ceil((hi-lo)*13)),12,stone,faceNormal);
}
for(const side of [-1,1]){
 const edgeY=(t,lower)=>1.797+(lower?-1:1)*eyeOpen*Math.sqrt(Math.max(0,1-t*t))+.003*side*t;
 // Precisely adjacent top/bottom stone surfaces meet a fully black concave socket.
 for(const lower of [false,true])surface((u,v)=>{const t=2*u-1,a=(side*eyeCenter+eyeHalf*t)/(2*PI),edge=yV(edgeY(t,lower));return skin(a,lower?mix(eyeLowV,edge,v):mix(edge,eyeHighV,v))},40,12,stone,faceNormal);
 patch((u,v)=>{const t=2*u-1,a=(side*eyeCenter+eyeHalf*t)/(2*PI),y=mix(edgeY(t,true),edgeY(t,false),v),p=skin(a,yV(y),.0008);p[2]+=.012*Math.max(0,1-t*t)*Math.sin(PI*clamp(v,0,1));return p;},40,16,eyeBlack);
}
// Concave mineral-black mouth interior, not a flat decal. Its rear sits inside the skull.
patch((u,v)=>{const t=2*u-1,theta=t*mouthHalf/(2*PI),lo=mouthY(t,true),hi=mouthY(t,false),y=mix(lo,hi,v),p=skin(theta,yV(y),.0015);
 const recess=(ex===2?.073:.034)*Math.max(0,1-t*t)*Math.sin(PI*clamp(v,0,1));p[2]+=Math.min(recess,Math.max(0,-.106-p[2]));return p;},44,22,stain);
for(const lower of [false,true]){
 const lip=[];for(let i=0;i<=24;i++){const t=i/12-1;lip.push(skin(t*mouthHalf/(2*PI),yV(mouthY(t,lower)),.003));}
 strand(lip,lower?[.003,.006,.003]:[.003,.005,.003],stone,10,28);
}
// Broad asymmetrical smile and wide jaw both have carved, dark stone inner ridges.
// No bright teeth or eyeballs: leave the cavity predominantly black.
if(ex===1||ex===2||ex===3){for(const lower of [false,true]){
 const ridge=[];for(let i=0;i<=16;i++){const t=(i/8-1)*.76,lo=mouthY(t,true),hi=mouthY(t,false);
 const y=mix(lo,hi,lower?.15:.83),p=skin(t*mouthHalf/(2*PI),yV(y),-.008);p[2]+=.005;ridge.push(p);}
 strand(ridge,[.003,.005,.003],14,8,18,.18);
}}
for(const side of [-1,1]){
 // Black recessed sockets only, with a carved eyelid edge and uneven rain streaks.
 const brow=[];for(let i=0;i<=10;i++){const u=i/10;brow.push(skin((side*.49+(u-.5)*.59)/(2*PI),yV(1.797+eyeOpen+.016+(ex===2?-.008:ex===3?.010:0)*(u-.5)*side+.004*Math.sin(u*PI)),.005));}strand(brow,[.004,.006,.004],stone,10,14);
 // Each streak starts INSIDE the black socket and follows its curved lower edge.
 // Extra offset compensates for the triangulated skin approximation at low LOD.
 for(let k=0;k<3;k++){const len=[.124,.098,.073][k]+.010*(side===1?1:0),start=side*eyeCenter+(k-1)*.115;
 const streak=(u,v)=>{const t=clamp(v,0,1),w=(.17-.141*t)*(1+.12*Math.sin(t*29+k)),theta=start+side*(.13*t+.024*Math.sin(t*9)*t)+(u-.5)*w;
 const q=clamp((theta-side*eyeCenter)/eyeHalf,-1,1),lower=1.797-eyeOpen*Math.sqrt(Math.max(0,1-q*q))+.003*side*q;
 const floor=mouthY(clamp(theta/mouthHalf,-1,1),false)+.009;
 return skin(theta/(2*PI),yV(Math.max(floor,lower+.012-len*t)),.012);
 };
 patch(streak,12,32,stain);
 // Unlit black root overlaps the socket and the stain: no light-coloured seam.
 patch((u,v)=>streak(u,v*.23),12,10,eyeBlack);
 }
 // Broken stone creases next to the smile pull toward the cheeks.
 if(ex===1||ex===3){const pts=[];for(let i=0;i<=8;i++){const t=i/8,theta=side*(mouthHalf+.15*t);pts.push(skin(theta/(2*PI),yV(mouthY(side,false)+.028*t),.003));}strand(pts,[.004,.003,.0015],stain,7,12);}
}
// Hair cap and long stone tresses. Each ribbon is a curved, grooved 3D surface.
surface((u,v)=>{let t=u*2*PI,b=clamp(v,0,1)*1.50;let width=.161*(1+.025*Math.cos(t*22)),d=.149*(1+.028*Math.cos(t*22));return [width*Math.sin(b)*Math.sin(t),1.845+.174*Math.cos(b),.004+d*Math.sin(b)*Math.cos(t)]},64,22,hair,p=>[p[0],p[1]-1.84,p[2]]);
for(let k=0;k<24;k++){const a=-PI*.69+(k/23)*PI*1.38,side=a<0?-1:1;
 const x=Math.sin(a),z=Math.cos(a),len=.60+.065*Math.sin(k*1.9);
 const points=[[.10*x,1.965+.015*z,.085*z],[.164*x,1.84,.145*z],[.178*x+side*.017,1.65,.135*z],[.19*x+side*.038,1.965-len,.105*z-.017]];
 strand(points,[.025,.031,.027,.014],hair,12,24,.13);
}
for(const side of [-1,1])for(let k=0;k<7;k++){const t=k/6,points=[[side*(.018+.04*t),1.998-.012*t,-.043-.035*t],[side*(.115+.047*t),1.915-.019*t,-.114+.024*t],[side*(.157+.048*t),1.77,-.104+.026*t],[side*(.171+.062*t),1.56,-.125+.03*t],[side*(.187+.059*t),1.32+.07*Math.sin(k*1.4),-.157+.032*t]];strand(points,[.019,.025,.023,.022,.009],hair,12,30,.15);}
// Thin surface mineral trails down the chin and neck; no glowing eyes.
// Only stain the solid chin below the opening, never span its empty center.
for(let k=0;k<3;k++){const t=(k-1)*.21,top=mouthY(t,true)-.012,bottom=face[0][0]+.012;
 if(top>bottom)patch((u,v)=>{const y=mix(top,bottom,v),theta=t*mouthHalf+.035*Math.sin(v*5+k)+(u-.5)*(.065-.042*v);return skin(theta/(2*PI),yV(y),.004)},5,14,stain);}

// Bake a head-only tilt; it is stable while observed. The neck is anchored to the body.
const tilt=jumpscare?0:[-.23,.31,-.39,.14][ex],cs=Math.cos(tilt),sn=Math.sin(tilt),pivot=1.58;
for(let i=bodyEnd;i<dest.length;i+=7){const x=dest[i],y=dest[i+1]-pivot,nx=dest[i+3],ny=dest[i+4];dest[i]=x*cs-y*sn;dest[i+1]=pivot+x*sn+y*cs;dest[i+3]=nx*cs-ny*sn;dest[i+4]=nx*sn+ny*cs;}
return parts?{body:new Float32Array(dest.slice(0,bodyEnd)),head:new Float32Array(dest.slice(bodyEnd))}:dest}
function pillar(on){dest=[];if(on)return dest;const y=.35,r=.15;for(let i=0;i<8;i++){let a=i*Math.PI/4,b=(i+1)*Math.PI/4,A=[Math.cos(a)*r,y,Math.sin(a)*r],B=[Math.cos(b)*r,y,Math.sin(b)*r];tri([0,y+.23,0],A,B,17);tri([0,y-.19,0],B,A,17);}return dest}
const geom={ground:new Float32Array(grounds()),off:new Float32Array(pillar(false)),on:new Float32Array(pillar(true))};
const gateZ=40.9*mapScale,gateHalf=.645*mapScale;
function gateLeaf(sign){dest=[];const x0=Math.min(0,sign*gateHalf),w=gateHalf;
 for(let j=0;j<=6;j++){const x=sign*(.025+j*(w-.05)/6),h=1.72+.18*j/6;box(x-.014,.06,-.021,.028,h,.042,5);tube([x,h+.06,0],[x,h+.17,0],.044,0,5,5);}
 for(const y of [.13,.85,1.45])box(x0,y,-.029,w,.045,.058,5);
 return new Float32Array(dest);}
geom.gateLeft=gateLeaf(1);geom.gateRight=gateLeaf(-1);
dest=[];
function chainLink(cx,cy,cz,angle,alternate){const points=[];for(let j=0;j<=14;j++){const a=j*Math.PI*2/14,u=.073*Math.cos(a),v=.038*Math.sin(a),x=u*Math.cos(angle)-v*Math.sin(angle),y=u*Math.sin(angle)+v*Math.cos(angle);points.push([cx+x,cy+y,cz+(alternate?.033*Math.sin(a):0)]);}for(let j=0;j<14;j++)tube(points[j],points[j+1],.012,.012,19,6);}
for(const slope of [-1,1])for(let i=0;i<=12;i++){const t=i/12;chainLink((t-.5)*gateHalf*1.88,1.03+slope*(t-.5)*.43,-.065,Math.atan2(slope*.43,gateHalf*1.88),i%2===0);}
box(-.085,.84,-.122,.17,.16,.105,19);
for(let i=0;i<12;i++){const a=Math.PI*i/12,b=Math.PI*(i+1)/12;tube([.057*Math.cos(a),1.0+.075*Math.sin(a),-.07],[.057*Math.cos(b),1.0+.075*Math.sin(b),-.07],.016,.016,19,8);}
box(-.012,.893,-.126,.024,.045,.008,8);geom.gateLock=new Float32Array(dest);
function paintGate(items,draw){const locked=items.some(s=>!s.on);draw('gateLeft',gate.x-gateHalf,0,gateZ,locked?0:1.38);draw('gateRight',gate.x+gateHalf,0,gateZ,locked?0:-1.38);if(locked)draw('gateLock',gate.x,0,gateZ);}

for(let pose=0;pose<4;pose++){
  const model=effigy(pose,true,pose);
  geom['pose'+pose]=model.body;
  geom['head'+pose]=model.head;
}
geom.scarehead=effigy(2,true,2,.75,true).head;
geom.statue=new Float32Array(geom.pose0.length+geom.head0.length);geom.statue.set(geom.pose0);geom.statue.set(geom.head0,geom.pose0.length);
dest=[];
box(-.18,.01,-.13,.36,.55,.26,11);
box(-.13,.32,-.14,.26,.16,.29,9);
tube([.11,.55,0],[.11,.87,0],.018,.012,11);
geom.detector=new Float32Array(dest);
// The tallest fingertip fits below the 1.24-unit masonry screens.
const statueScale=.55,statueHeight=2.16*statueScale;
function gardenStatue(mesh){
 const scaled=mesh.slice();
 for(let i=0;i<scaled.length;i+=7)for(let j=0;j<3;j++)scaled[i+j]*=statueScale;
 return scaled;
}
for(let i=0;i<4;i++){const low=effigy(i,true,i,.36);geom['smallpose'+i]=gardenStatue(low.body);geom['smallhead'+i]=gardenStatue(low.head);}
function drawActors(statues,portrait,draw){
  if(!portrait&&detector.status==='ground')draw('detector',detector.x,0,detector.z,0);
  for(const s of statues){
    if(portrait&&s.expression===undefined){draw('statue',s.x,0,s.z,s.heading);continue}
    draw((portrait?'pose':'smallpose')+s.pose,s.x,0,s.z,s.heading);
    draw(portrait&&s.jumpscare?'scarehead':(portrait?'head':'smallhead')+s.expression,s.x,0,s.z,s.face);
  }
}
geom.decoy=new Float32Array(geom.smallpose0.length+geom.smallhead0.length);geom.decoy.set(geom.smallpose0);geom.decoy.set(geom.smallhead0,geom.smallpose0.length);
for(let i=6;i<geom.decoy.length;i+=7)geom.decoy[i]=geom.decoy[i]===7?12:8;
function trapPlate(spec,warning){
 dest=[];const a=spec.halfX,b=spec.halfZ;
 box(-a,.006,-b,a*2,.023,b*2,5);
 for(let x=-a+.13;x<a-.06;x+=.27)for(let z=-b+.13;z<b-.06;z+=.27)box(x-.065,.03,z-.065,.13,.012,.13,8);
 for(const z of [-b+.015,b-.035])box(-a,.033,z,a*2,.013,.025,warning?13:11);
 for(const x of [-a+.015,a-.035])box(x,.033,-b,.025,.013,b*2,warning?13:11);
 return new Float32Array(dest);
}
for(let i=0;i<trapSites.length;i++){
 const s=trapSites[i];geom['plate'+i]=trapPlate(s,false);geom['warningPlate'+i]=trapPlate(s,true);dest=[];
 for(let x=-s.halfX+.13;x<s.halfX-.06;x+=.27)for(let z=-s.halfZ+.13;z<s.halfZ-.06;z+=.27)tube([x,.035,z],[x,.82,z],.068,.002,7,6);
 geom['needles'+i]=new Float32Array(dest);
}
function paintTraps(camera,time,draw){
 for(const plate of plates){
  if(Math.hypot(plate.x-camera[0],plate.z-camera[2])>12)continue;
  const phase=trapPhase(plate,time),i=plate.index;
  draw((phase.warning||phase.dangerous?'warningPlate':'plate')+i,plate.x,0,plate.z);
  if(phase.height>0)draw('needles'+i,plate.x,(phase.height-1)*.79,plate.z);
 }
}
const vert=`attribute vec3 pos,norm;attribute float material;uniform vec3 cam,origin;uniform vec2 dir,rot;uniform float aspect,tilt;varying vec3 world,normal,local;varying float m,depth;void main(){local=pos;world=vec3(pos.x*rot.y+pos.z*rot.x,pos.y,-pos.x*rot.x+pos.z*rot.y)+origin;normal=vec3(norm.x*rot.y+norm.z*rot.x,norm.y,-norm.x*rot.x+norm.z*rot.y);vec3 d=world-cam;float side=d.x*dir.y-d.z*dir.x;float front=dot(d.xz,dir);float up=d.y*cos(tilt)-front*sin(tilt);float z=front*cos(tilt)+d.y*sin(tilt);gl_Position=vec4(side*1.48/aspect,up*1.48,z*1.0016-.064,z);depth=length(d);m=material;}`;

 // Repeatable, baked material maps. No per-pixel 3D noise in the main shader.
 let materialPixels=null;
 function buildMaterialMaps(){
  if(materialPixels)return materialPixels;
  const size=256,clamp01=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
  const wrap=(x,n)=>((x%n)+n)%n;
  const hash=(x,y,s)=>{let v=Math.imul(x+101,374761393)^Math.imul(y+73,668265263)^Math.imul(s+29,1274126177);v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967296;};
  const noise=(u,v,n,s)=>{const x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,f=a*a*(3-2*a),g=b*b*(3-2*b);
   return mix(mix(hash(wrap(i,n),wrap(j,n),s),hash(wrap(i+1,n),wrap(j,n),s),f),mix(hash(wrap(i,n),wrap(j+1,n),s),hash(wrap(i+1,n),wrap(j+1,n),s),f),g);};
  const cells=(u,v,n,s)=>{const x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y);let d=Infinity,d2=Infinity,r=0;
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const a=i+dx,b=j+dy,aa=wrap(a,n),bb=wrap(b,n),px=x-a-.15-.70*hash(aa,bb,s),py=y-b-.15-.70*hash(aa,bb,s+1),q=px*px+py*py;
    if(q<d){d2=d;d=q;r=hash(aa,bb,s+2);}else if(q<d2)d2=q;
   }return [Math.sqrt(d),Math.sqrt(d2)-Math.sqrt(d),r];};
  const maps=Array.from({length:4},()=>new Uint8Array(size*size*4));
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=x/size,v=y/size,idx=(y*size+x)*4,g=hash(x,y,11),b=noise(u,v,5,4),f=noise(u,v,23,8);
   // Dense layered oval leaves with dark crevices and subtle central veins.
   let value=0,leafRand=0,vein=0;
   const n=15,X=u*n,Y=v*n,ix=Math.floor(X),iy=Math.floor(Y);
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const a=ix+dx,c=iy+dy,aa=wrap(a,n),cc=wrap(c,n),r=hash(aa,cc,20);
    const px=X-a-.15-.7*hash(aa,cc,21),py=Y-c-.15-.7*hash(aa,cc,22),ang=(r-.5)*3.14,co=Math.cos(ang),si=Math.sin(ang);
    const U=px*co-py*si,V=px*si+py*co,shape=1-(U*U/((.31+.08*r)**2)+V*V/((.58+.13*r)**2));
    if(shape>value){value=shape;leafRand=r;vein=Math.max(0,1-Math.abs(U)*32)*Math.min(1,shape*4);}
   }
   const leaf=clamp01(value*5),lv=(.58+.42*b)*(.72+.28*f),lit=(.38+.62*clamp01(value*2))*lv;
   const hedge=[8+leaf*(20+36*leafRand)*lit+vein*8,17+leaf*(54+67*leafRand)*lit+vein*12,9+leaf*(16+25*leafRand)*lit+vein*5];
   // Irregular gravel stones, each with edge shadows and individual color.
   const [d,e,r]=cells(u,v,43,31),edge=clamp01(e*12),pebble=(.62+.38*clamp01(1-d))*(.53+.47*edge),gr=(57+78*r+22*b+13*g)*pebble;
   const gravel=[gr*1.04,gr*1.025,gr*.94];
   // Staggered masonry courses with chipped mortar and damp moss patches.
   const row=Math.floor(v*6),bx=u*5+(row%2)*.5,fx=bx-Math.floor(bx),fy=v*6-row;
   const seam=Math.min(fx,1-fx,fy,1-fy),mortar=clamp01((seam-.025+.022*(f-.5))/.07);
   const brick=hash(wrap(Math.floor(bx),5),row,42),moss=clamp01((b+.22*f-.68)*3.2),br=(88+57*brick+25*f+9*g)*(.8+.2*b);
   const masonry=[mix(45,br*(1-.22*moss),mortar),mix(49,br*(1-.03*moss),mortar),mix(48,br*(1-.29*moss),mortar)];
   // Limestone chips, small pits and broken mineral fissures.
   const [sd,se,sr]=cells(u+.055*(f-.5),v+.055*(b-.5),7,53);
   const crack=clamp01((.035-se)*30)*clamp01((sr-.22)*2.8),pit=clamp01((.21-noise(u,v,53,54))*7);
   const st=(105+68*b+35*f+12*g)*(1-.56*crack)*(1-.28*pit);
   const stone=[st*1.015,st,st*.94];
   for(const [k,c] of [hedge,gravel,masonry,stone].entries()){const ar=maps[k];for(let j=0;j<3;j++)ar[idx+j]=Math.max(0,Math.min(255,Math.round(c[j])));ar[idx+3]=255;}
  }
  return materialPixels=maps;
 }
 // Preserve all geometry; split static scene into bounded chunks for GPU culling.
 let renderChunks=null;
 function getRenderChunks(){
  if(renderChunks)return renderChunks;
  const bins=new Map(),v=geom.ground,step=7;
  for(let i=0;i<v.length;i+=21){
   const minX=Math.min(v[i],v[i+7],v[i+14]),maxX=Math.max(v[i],v[i+7],v[i+14]),minZ=Math.min(v[i+2],v[i+9],v[i+16]),maxZ=Math.max(v[i+2],v[i+9],v[i+16]);
   const key=maxX-minX>step||maxZ-minZ>step?'global':Math.floor((minX+maxX)/2/step)+':'+Math.floor((minZ+maxZ)/2/step);
   if(!bins.has(key))bins.set(key,[]);const a=bins.get(key);for(let j=0;j<21;j++)a.push(v[i+j]);
  }
  return renderChunks=Array.from(bins,([key,a])=>{const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
   for(let i=0;i<a.length;i+=7)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],a[i+j]);hi[j]=Math.max(hi[j],a[i+j]);}
   const c=lo.map((n,j)=>(n+hi[j])/2),r=Math.hypot(...hi.map((n,j)=>(n-lo[j])/2));
   return {global:key==='global',data:new Float32Array(a),c,r};
  });
 }
 function visibleChunk(chunk,camera,angle,tilt,aspect){
  if(chunk.global)return true;
  const [x,y,z]=chunk.c.map((v,i)=>v-camera[i]),s=Math.sin(angle),c=Math.cos(angle),ct=Math.cos(tilt),st=Math.sin(tilt),front=x*s+z*c;
  const depth=front*ct+y*st,side=(x*c-z*s)*1.48/aspect,up=(y*ct-front*st)*1.48,r=chunk.r;
  return depth+r>=.032&&depth-r<=40&&Math.abs(side)<=depth+r*Math.hypot(1,1.48/aspect)&&Math.abs(up)<=depth+r*Math.hypot(1,1.48);
 }

const frag=`precision highp float;
varying vec3 world,normal,local;varying float m,depth;
uniform vec3 cam;uniform vec2 dir;uniform float portrait,fogDistance;
uniform sampler2D hedgeMap,gravelMap,brickMap,stoneMap;
void main(){
 if(m>15.5&&m<16.5){gl_FragColor=vec4(.004,.004,.004,1.);return;}
 if(m>16.5&&m<17.5){gl_FragColor=vec4(.98,.70,.24,1.);return;}
 vec3 n=normalize(normal),col=vec3(.45,.45,.38);float wet=0.;
 vec2 wuv=abs(n.y)>.65?world.xz:vec2(abs(n.x)>.5?world.z:world.x,world.y);
 vec2 suv=abs(n.y)>.65?local.xz:vec2(abs(n.x)>.5?local.z:local.x,local.y);
 if(m>18.5){col=vec3(.78,.55,.075);wet=.45;}
 else if(m>17.5){col=texture2D(brickMap,wuv*vec2(.42,.78)).rgb;wet=.17;}
 else if(m<.5){col=texture2D(stoneMap,wuv*1.1).rgb*.8;wet=.20;}
 else if(m<1.5){col=texture2D(hedgeMap,wuv*1.4).rgb*(.65+.35*smoothstep(.03,1.,world.y));}
 else if(m<2.5){col=texture2D(gravelMap,world.xz*.92).rgb;wet=.25;}
 else if(m<3.5){col=vec3(.20,.16,.105)*(.72+.28*texture2D(stoneMap,wuv*vec2(1.9,.35)).r);}
 else if(m<5.5){col=vec3(.14,.17,.15);wet=.34;}
 else if(m<6.5){col=vec3(1.,.72,.36);}
 else if(m<7.5||(m>13.5&&m<14.5)){col=texture2D(stoneMap,suv*1.6).rgb;col=mix(col,vec3(.19,.24,.16),.19*(1.-smoothstep(.04,.8,local.y)));if(m>13.5)col*=.70;wet=.10;}
 else if(m>14.5){col=vec3(.035,.038,.035);}
 else if(m<8.5){col=vec3(.055,.052,.046);}
 else if(m<9.5){col=vec3(.67,.82,.65);}
 else if(m>12.5){col=vec3(.99,.16,.04);}
 else if(m>11.5){col=vec3(.10,.11,.11);}
 else{col=vec3(.36,.29,.19);}
 vec3 toCam=normalize(cam-world);float beam=smoothstep(.65,.97,dot(normalize(world.xz-cam.xz+.0001),dir));
 float torch=(.12+.48*beam)/(1.+depth*depth*.085);
 vec3 moon=vec3(-.38,.78,.49);float fill=.30+.49*max(0.,dot(n,moon));
 float ao=m<1.5?.71+.29*smoothstep(.02,.48,world.y):1.;
 float key=portrait>.5?.55*max(0.,dot(n,vec3(-.45,.52,-.67))):0.;
 vec3 light=(vec3(.67,.82,1.18)*fill+vec3(.94,.96,1.)*torch*(.44+.56*max(0.,dot(n,toCam)))+key)*ao;
 float sheen=wet*pow(max(0.,dot(n,normalize(toCam+moon))),16.)*torch;
 float f=depth/(portrait>.5?12.:fogDistance);
 float fog=exp(-f*f*(portrait>.5?1.:.84+.25*exp(-max(world.y,0.)*1.4)));
 if((m>5.5&&m<6.5)||(m>8.5&&m<9.5)||(m>12.5&&m<13.5))light=vec3(1.25);
 gl_FragColor=vec4(mix(portrait>.5?vec3(.021,.033,.033):vec3(.115,.155,.217),col*light+vec3(.62,.73,.90)*sheen,fog),1.);
}`;
function adaptiveSceneScale(){let last=0,seconds=0,frames=0,scale=1;return()=>{const now=performance.now(),dt=(now-last)/1000;last=now;if(dt<=0||dt>1.5){seconds=frames=0;return scale}seconds+=dt;frames++;if(seconds>=1.2&&frames>=4){const fps=frames/seconds;scale=fps<20?Math.max(.55,scale-.15):fps<32?Math.max(.65,scale-.08):fps>52?Math.min(1,scale+.05):scale;seconds=frames=0}return scale}}
function renderer(canvas){const qualityScale=adaptiveSceneScale();let gl=canvas.getContext('webgl',{alpha:false,antialias:false,powerPreference:'high-performance'});if(!gl)return softwareRenderer(canvas);function shader(type,src){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}let program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);let uniforms={};for(let key of ['cam','dir','rot','origin','aspect','tilt','portrait','fogDistance'])uniforms[key]=gl.getUniformLocation(program,key);let attr=['pos','norm','material'].map(k=>gl.getAttribLocation(program,k));for(let a of attr)gl.enableVertexAttribArray(a);let buffers={};for(let [key,data] of Object.entries(geom)){if(key==='ground')continue;let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);buffers[key]=b}const chunks=getRenderChunks().map(c=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,c.data,gl.STATIC_DRAW);return {...c,buffer:b};});
 const textures=buildMaterialMaps().map((data,i)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.generateMipmap(gl.TEXTURE_2D);return t;});
 ['hedgeMap','gravelMap','brickMap','stoneMap'].forEach((k,i)=>gl.uniform1i(gl.getUniformLocation(program,k),i));gl.enable(gl.DEPTH_TEST);
const sky=gl.createProgram();gl.attachShader(sky,shader(gl.VERTEX_SHADER,`attribute vec2 xy;varying vec2 uv;void main(){uv=xy;gl_Position=vec4(xy,0.,1.);}`));gl.attachShader(sky,shader(gl.FRAGMENT_SHADER,`precision mediump float;varying vec2 uv;uniform vec2 heading;uniform float ratio,pitch;void main(){float y=uv.y/1.48;float front=cos(pitch)-y*sin(pitch);vec3 ray=normalize(vec3(heading.x*front+heading.y*uv.x*ratio/1.48,y*cos(pitch)+sin(pitch),heading.y*front-heading.x*uv.x*ratio/1.48));vec3 skyCol=mix(vec3(.115,.155,.217),vec3(.012,.023,.055),smoothstep(.0,.72,ray.y));float moon=dot(ray,normalize(vec3(-.38,.48,.79)));float cloud=sin(ray.x*16.+ray.z*9.+sin(ray.z*17.)*1.2)+.48*sin(ray.x*33.-ray.z*24.);float veil=smoothstep(.28,1.1,cloud)*smoothstep(.03,.23,ray.y)*(1.-smoothstep(.52,.85,ray.y));skyCol+=vec3(.048,.056,.074)*veil+vec3(.13,.16,.22)*pow(max(0.,moon),25.)+vec3(.73,.83,.97)*smoothstep(.9993,.9996,moon)*(1.-.45*veil);gl_FragColor=vec4(skyCol,1.);}`));gl.linkProgram(sky);if(!gl.getProgramParameter(sky,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(sky));const skyBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const skyXY=gl.getAttribLocation(sky,'xy'),skyHeading=gl.getUniformLocation(sky,'heading'),skyRatio=gl.getUniformLocation(sky,'ratio'),skyPitch=gl.getUniformLocation(sky,'pitch');
return function(camera,angle,tilt,statues,switches,portrait=false,time=0,studio=false){let ratio=Math.min(1.0,1000/Math.max(1,canvas.clientWidth),780/Math.max(1,canvas.clientHeight))*(portrait?1:qualityScale()),w=Math.max(1,Math.round(canvas.clientWidth*ratio)),h=Math.max(1,Math.round(canvas.clientHeight*ratio));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}gl.viewport(0,0,w,h);gl.clearColor(...(portrait||studio?[.021,.033,.033,1]:[.115,.155,.217,1]));gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);if(!studio&&!portrait){gl.disable(gl.DEPTH_TEST);for(const a of attr)gl.disableVertexAttribArray(a);gl.useProgram(sky);gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);gl.enableVertexAttribArray(skyXY);gl.vertexAttribPointer(skyXY,2,gl.FLOAT,false,0,0);gl.uniform2f(skyHeading,Math.sin(angle),Math.cos(angle));gl.uniform1f(skyRatio,w/h);gl.uniform1f(skyPitch,tilt);gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(skyXY);gl.useProgram(program);for(const a of attr)gl.enableVertexAttribArray(a);gl.enable(gl.DEPTH_TEST);}gl.uniform3fv(uniforms.cam,camera);gl.uniform2f(uniforms.dir,Math.sin(angle),Math.cos(angle));gl.uniform1f(uniforms.aspect,w/h);gl.uniform1f(uniforms.tilt,tilt);gl.uniform1f(uniforms.fogDistance,levels[prefs.level].fog);gl.uniform1f(uniforms.portrait,portrait?1:0);function draw(k,x,y,z,a=0){gl.bindBuffer(gl.ARRAY_BUFFER,buffers[k]);attr.forEach((l,i)=>gl.vertexAttribPointer(l,i===2?1:3,gl.FLOAT,false,28,i*12));gl.uniform2f(uniforms.rot,Math.sin(a),Math.cos(a));gl.uniform3f(uniforms.origin,x,y,z);gl.drawArrays(gl.TRIANGLES,0,geom[k].length/7)}if(!studio){gl.uniform2f(uniforms.rot,0,1);gl.uniform3f(uniforms.origin,0,0,0);for(const chunk of chunks){if(!visibleChunk(chunk,camera,angle,tilt,w/h))continue;gl.bindBuffer(gl.ARRAY_BUFFER,chunk.buffer);attr.forEach((l,i)=>gl.vertexAttribPointer(l,i===2?1:3,gl.FLOAT,false,28,i*12));gl.drawArrays(gl.TRIANGLES,0,chunk.data.length/7);}}if(!portrait){paintTraps(camera,time,draw);paintGate(switches,draw);}for(let s of switches)if(!s.on)draw('off',s.x,0,s.z);if(!portrait)for(const s of nearbyDecoys(camera,angle))draw('decoy',s.x,.09,s.z,s.heading);drawActors(statues,portrait,draw)}}
// Tile-binned software projection for browsers that disable GPU contexts.
let groundBatches=null;
function softwareRenderer(canvas){
const ctx=canvas.getContext('2d'),palette=[[110,115,95],[76,113,67],[119,118,100],[69,59,44],[],[45,50,44],[255,190,112],[171,171,150],[21,21,20],[180,209,171],[],[103,86,61],[34,36,37],[244,48,17],[104,104,98],[18,19,18],[1,1,1],[250,178,61],[128,131,136],[235,177,27]];
if(!groundBatches){let bins=new Map(),v=geom.ground;for(let i=0;i<v.length;i+=21){let key=i<6*7||v[i+6]===18?-1:Math.floor(v[i]/4)+32*Math.floor(v[i+2]/4);if(!bins.has(key))bins.set(key,[]);for(let j=0;j<21;j++)bins.get(key).push(v[i+j])}groundBatches=[...bins].map(([key,v])=>({key,v:new Float32Array(v)}))}
let frame,depth;const qualityScale=adaptiveSceneScale();return function(cam,yaw,tilt,statues,switches,poster=false,time=0,studio=false){
let scale=Math.min(1,(poster?860:480)/canvas.clientWidth,(poster?850:400)/canvas.clientHeight)*(poster?1:qualityScale()),W=Math.max(1,Math.round(canvas.clientWidth*scale)),H=Math.max(1,Math.round(canvas.clientHeight*scale));if(!frame||W!==canvas.width||H!==canvas.height){canvas.width=W;canvas.height=H;frame=ctx.createImageData(W,H);depth=new Float32Array(W*H)}
let pix=new Uint32Array(frame.data.buffer),sn=Math.sin(yaw),cs=Math.cos(yaw),ct=Math.cos(tilt),st=Math.sin(tilt),focus=H*.74;pix.fill(poster?0xff0a0906:0xff503f2f);depth.fill(0);
function mesh(v,ox,oz,rot,oy=0){let sr=Math.sin(rot),cr=Math.cos(rot);for(let i=0;i<v.length;i+=21){let poly=[],m=v[i+6],nx=v[i+3]*cr+v[i+5]*sr,ny=v[i+4],nz=v[i+5]*cr-v[i+3]*sr;
for(let j=i;j<i+21;j+=7){let X=v[j]*cr+v[j+2]*sr+ox,Y=v[j+1]+oy,Z=v[j+2]*cr-v[j]*sr+oz,dx=X-cam[0],dy=Y-cam[1],dz=Z-cam[2],f=dx*sn+dz*cs;poly.push([dx*cs-dz*sn,dy*ct-f*st,f*ct+dy*st,X,Y,Z])}
if(poly.every(a=>a[2]<.04)||poly.every(a=>a[2]>24))continue;
if(poly.some(a=>a[2]<.04)){let cut=[];for(let j=0;j<3;j++){let a=poly[j],b=poly[(j+1)%3];if(a[2]>=.04)cut.push(a);if((a[2]>=.04)!==(b[2]>=.04)){let t=(.04-a[2])/(b[2]-a[2]);cut.push(a.map((n,k)=>n+(b[k]-n)*t))}}poly=cut}
let proj=poly.map(a=>[W/2+focus*a[0]/a[2],H/2-focus*a[1]/a[2],1/a[2],a[3]/a[2],a[4]/a[2],a[5]/a[2]]),base=palette[m],ambient=.40+.25*Math.max(0,ny*.82-nx*.45-nz*.35),front=.48+.52*Math.max(0,-nx*sn-nz*cs),key=poster?.46*Math.max(0,ny*.46-nx*.45-nz*.7):0;
for(let j=1;j<proj.length-1;j++){let [a,b,c]=[proj[0],proj[j],proj[j+1]],x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0]))),x1=Math.min(W-1,Math.floor(Math.max(a[0],b[0],c[0]))),y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1]))),y1=Math.min(H-1,Math.floor(Math.max(a[1],b[1],c[1])));if(x0>x1||y0>y1)continue;let det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(det)<.001)continue;let ax=(b[1]-c[1])/det,ay=(c[0]-b[0])/det,bx=(c[1]-a[1])/det,by=(a[0]-c[0])/det;
for(let y=y0;y<=y1;y++){let u=ax*(x0-c[0])+ay*(y-c[1]),v=bx*(x0-c[0])+by*(y-c[1]);for(let x=x0;x<=x1;x++,u+=ax,v+=bx){let w=1-u-v;if(u<0||v<0||w<0)continue;let iz=u*a[2]+v*b[2]+w*c[2],idx=y*W+x;if(iz<=depth[idx])continue;depth[idx]=iz;let z=1/iz,X=(u*a[3]+v*b[3]+w*c[3])*z,Y=(u*a[4]+v*b[4]+w*c[4])*z,Z=(u*a[5]+v*b[5]+w*c[5])*z,grain=(Math.imul(Math.floor(X*132),73856093)^Math.imul(Math.floor(Y*132),19349663)^Math.imul(Math.floor(Z*132),83492791))>>>0;let tex=.8+.32*(grain%101)/100;
if(m===0||m===2||m===18){let row=Math.floor((m===2?Z:Y)*3.2),tile=(m===2?X:Math.abs(nx)>.5?Z:X)*2+(row&1)*.5;if(tile-Math.floor(tile)<.056||((m===2?Z:Y)*3.2-row)<.09)tex*=.55}
let fog=Math.exp(-Math.pow(z/(poster?12:levels[prefs.level].fog),2)),light=m===6||m===9||m===13?1.3:ambient+key+front/(1+.13*z*z);let L=m===17?1:light*tex*fog;let r=Math.min(255,(poster?6:47)*(1-fog)+base[0]*L*.88),g=Math.min(255,(poster?9:63)*(1-fog)+base[1]*L),bval=Math.min(255,(poster?10:80)*(1-fog)+base[2]*L*1.13);pix[idx]=0xff000000|((bval|0)<<16)|((g|0)<<8)|(r|0)}}}}
}
if(!studio)for(let {key,v} of groundBatches){if(key!==-1){let dx=(key%32)*4+2-cam[0],dz=Math.floor(key/32)*4+2-cam[2];if(dx*dx+dz*dz>400||dx*sn+dz*cs< -4)continue}mesh(v,0,0,0)}if(!poster){paintTraps(cam,time,(k,x,y,z)=>mesh(geom[k],x,z,0,y));paintGate(switches,(k,x,y,z,a=0)=>mesh(geom[k],x,z,a,y));}for(let s of switches)if(!s.on)mesh(geom.off,s.x,s.z,0);if(!poster)for(const s of nearbyDecoys(cam,yaw))mesh(geom.decoy,s.x,s.z,s.heading);drawActors(statues,poster,(k,x,y,z,h)=>mesh(geom[k],x,z,h,y));ctx.putImageData(frame,0,0)}}
