import {train,carousel,wheel,wave} from './attractions.js';

const teal='#22bfd1',brass='#ffb651',ocean='#2961b5',navy='#251938',ivory='#fff3ce',
  blue='#78dcff',ruby='#c42c4d',ink='#620e35',tau=Math.PI*2;
export function smallWorld(g){
  const {dot,bar,box,path,disc,star,p,c}=g;
  function lamps(t,level){
    for(const s of [-1,1])for(let i=0;i<22;i++){
      const col=level===7?brass:level>=6?[blue,ruby,ivory,brass]:[brass,ivory,ivory,blue];
      dot(level===7?col:col[(i+Math.floor(t*4))%4],s*3.275,1.43,3.215-i*.326,.052,true);
    }
  }
  function railway(t){
    const mid=train(t),y=-.565,z=3.84;
    box(0,y-.081,z,5.18,.093,.256,navy,ink);
    for(let i=-20;i<=20;i++)box(i*.12,y-.045,z,.041,.03,.24,ink,'#944239');
    for(const side of [-1,1]){
      bar(brass,[-2.55,y-.034,z+side*.081],[2.55,y-.034,z+side*.081],.022);
      bar(brass,[side*2.48,y-.069,z],[side*2.48,y+.07,z],.055);
      dot(ruby,side*2.48,y+.08,z,.044,true);
    }
    for(let i=-1;i<=1;i++){
      const x=mid+.39*i,col=[teal,ruby,ocean][i+1];
      box(x,y+.051,z,.382,.041,.18,navy,navy);
      if(i<1){
        box(x,y+.106,z,.349,.08,.157,col,col);
        box(x,y+.176,z,.33,.067,.144,blue,ivory);
        for(let k=-2;k<=2;k++)box(x+k*.082,y+.176,z,.014,.074,.161,brass,ivory);
        box(x,y+.225,z,.377,.03,.183,col,brass);
      }else{
        box(x-.092,y+.145,z,.135,.14,.156,col,brass);
        box(x-.092,y+.168,z,.085,.063,.16,blue,ivory);
        box(x-.092,y+.221,z,.165,.02,.182,brass,ivory);
        bar(col,[x-.019,y+.126,z],[x+.165,y+.126,z],.126);
        bar(brass,[x+.153,y+.066,z],[x+.153,y+.186,z],.021);
        bar(navy,[x+.09,y+.183,z],[x+.09,y+.251,z],.057);
        dot(ivory,x+.168,y+.126,z+.049,.032,true);
      }
      for(const b of [-1,1]){
        const u=x+b*.11,h=y+.019,k=z+.095;
        dot(navy,u,h,k,.052);dot(brass,u,h,k,.039);
        const a=-mid/.046,dx=Math.cos(a)*.025,dy=Math.sin(a)*.025;
        bar(ruby,[u+dx,h+dy,k],[u-dx,h-dy,k],.012);
      }
    }
  }
  function ferris(t){
    const x=-1.61,y=4.533,z=-4.31;
    box(x,y-.856,z,1.34,.259,.604,ruby,brass,navy);
    for(const s of [-1,1])bar(teal,[x+s*.334,y-.721,z-.17],[x,y,z-.14],.078);
    const draw=[];
    for(let j=0;j<8;j++){
      const a=tau*j/8-wheel(t),dx=.521*Math.sin(a),dy=.521*Math.cos(a);
      draw.push([x+dx,y+dy,z]);
      for(const s of [-1,1]){
        bar(blue,[x,y,z+s*.093],[x+dx,y+dy,z+s*.093],.027);
        dot(ivory,x+dx,y+dy,z+s*.12,.034,true);
      }
    }
    for(const r of [.521,.449]){
      const ar=[];
      for(let i=0;i<=42;i++)ar.push([x+r*Math.sin(i*tau/42),y+r*Math.cos(i*tau/42),z+.1]);
      path(null,ar,r===.521?ruby:brass,.031);
    }
    for(const s of [-1,1])bar(teal,[x+s*.334,y-.721,z+.17],[x,y,z+.14],.078);
    for(const [i,[u,v,w]]of draw.entries()){
      const col=[ruby,blue,brass,'#cc69b8'][i%4],b=u+.007*Math.sin(t*3.2+i*4);
      for(const side of [-1,1])bar(ivory,[b+.061*side,v-.112,w],[b+.061*side,v-.051,w],.012);
      bar(brass,[u,v,w],[b,v-.052,w],.02);
      box(b,v-.135,w,.149,.068,.147,col,ivory);
      disc(col,b,v-.054,w,.101,brass);
      dot(col,b,v-.044,w,.048);
    }
    dot(brass,x,y,z+.174,.109);dot(ruby,x,y,z+.214,.081);star(x,y,z+.258,.071);
  }
  function merry(t){
    const x=1.6,y=3.735,z=-4.25,a=carousel(t);
    box(x,y-.139,z,1.21,.271,.693,navy,brass);
    const band=(h,r,d,col)=>{
      for(let j=0;j<20;j++){
        const q=j*tau/20+a,b=q+tau/20;
        const A=[x+Math.cos(q)*r,y+h,z+Math.sin(q)*r],B=[x+Math.cos(b)*r,y+h,z+Math.sin(b)*r];
        if(p(...A).depth>p(x,y+h,z).depth&&p(...B).depth>p(x,y+h,z).depth)continue;
        path(j%2?brass:col,[A,B,[B[0],B[1]+d,B[2]],[A[0],A[1]+d,A[2]]]);
      }
      disc(col,x,y+h+d,z,r,brass);
    };
    band(-.09,.552,.11,teal);band(.018,.519,.099,ruby);
    const horses=Array.from({length:4},(_,i)=>{
      const h=a+tau*i/4,u=x+.361*Math.sin(h),v=y+.355+.077*Math.sin(t*3.42+i*Math.PI),
        w=z+.361*Math.cos(h);
      return {u,v,w,h,depth:p(u,v,w).depth};
    }).sort((a,b)=>b.depth-a.depth);
    let pillar=false;
    for(const {u,v,w,h,depth} of horses){
      if(!pillar&&depth<p(x,y+.35,z).depth){
        band(.114,.149,.55,teal);pillar=true;
      }
      bar(brass,[u,y+.116,w],[u,y+.676,w],.032);
      function pt(k,j,side=0){
        return [u+k*Math.cos(h)+side*Math.sin(h),v+j,w-k*Math.sin(h)+side*Math.cos(h)];
      }
      path(ivory,[pt(-.12,.024),pt(.035,.063),pt(.068,.153),pt(.166,.09),pt(.087,.081),
        pt(.059,-.042),pt(-.096,-.044)],brass,.008);
      for(const s of [-1,1]){
        bar(ivory,pt(.055,-.026,s*.018),pt(.108,-.104,s*.026),.026);
        bar(ivory,pt(-.071,-.027,s*.016),pt(-.112,-.114,s*.036),.025);
        dot(navy,...pt(.097,.122,s*.034),.008);
      }
      bar(brass,pt(-.116,.023),pt(-.186,-.064),.039);
      bar(ruby,pt(-.07,.052),pt(.009,.052),.027);
    }
    for(let j=0;j<8;j++){
      const t=a+tau*j/8,s=t+tau/8,col=j%2?ivory:ruby;
      const A=[x+.529*Math.sin(t),y+.752,z+.529*Math.cos(t)];
      const B=[x+.529*Math.sin(s),y+.752,z+.529*Math.cos(s)];
      const mid=[x+.527*Math.sin(.5*(s+t)),y+.636,z+.527*Math.cos(.5*(s+t))];
      if(p(...mid).depth>p(x,y+.68,z).depth)continue;
      path(col,[A,[x,y+.982,z],B,mid],brass,.009);
      dot(brass,A[0],y+.701,A[2],.032,true);
    }
    dot(brass,x,y+1.01,z,.064);
  }
  function crescent(t){
    const y=5.039,z=-4.236,a=wave(t);
    const at=(u,v)=>[u*Math.cos(a)-v*Math.sin(a),y+v*Math.cos(a)+u*Math.sin(a),z];
    for(const s of [-1,1]){
      bar(ocean,[s*.666,y-1.408,z-.19],[0,y,z-.09],.077);
      bar(ivory,at(0,0),at(s*.31,-.341),.019);
      dot(ivory,...at(s*.392,-.219),.046,true);
    }
    const arc=[];
    for(let i=0;i<=22;i++){
      const k=i/11-1;
      arc.push(at(k*.394,-.22-.343*Math.sqrt(1-k*k)));
    }
    for(let i=22;i>=0;i--){
      const k=i/11-1;
      arc.push(at(k*.394,-.22-.185*Math.sqrt(1-k*k)));
    }
    path(brass,arc,ivory,.014);
    bar(ruby,at(-.211,-.434),at(0,-.492),.042);bar(ruby,at(.211,-.434),at(0,-.492),.042);
    dot(brass,...at(0,0),.092,true);star(...at(0,-.237),.119);
  }
  function skyline(t,level){
    if(level>=6)for(const s of [-1,1]){
      const x=s*2.615,z=-4.56;
      bar(brass,[x,3.496,z],[x,4.718,z],.045);
      let prior;
      for(let i=0;i<=25;i++){
        const u=i/25,k=(i+Math.floor(t*7))%4;
        const point=[x*(1-u),4.71+.33*u-.47*Math.sin(Math.PI*u),z];
        if(prior)bar(ink,prior,point,.023);
        dot(level===7?k?brass:ivory:[ruby,teal,brass,ivory][k],...point,.042,true);
        prior=point;
      }
      if(level===7){
        dot(brass,x,4.735,z+.06,.221,true);dot(ruby,x,4.735,z+.08,.19);star(x,4.735,z+.09,.165);
      }
    }
    if(level>=3)ferris(t);
    if(level>=4)merry(t);
    if(level>=5)crescent(t);
  }
  return {lamps,railway,skyline};
}
