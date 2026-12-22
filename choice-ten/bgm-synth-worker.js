/* Original scores. Normal runs for 90 s, then the dedicated 30 s rush. */
function synth(key) {
  const sr=44100, normal=key==='normal', bpm=normal?160:176, beat=60/bpm, bar=4*beat, duration=normal?60*bar:30, N=Math.round(sr*duration);
  const L=new Float32Array(N), R=new Float32Array(N);
  let state=normal?92:531;
  const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+0.5)/4294967296};
  const gaussian=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
  const pi=2*Math.PI, hz=m=>440*2**((m-69)/12), min=Math.min, max=Math.max, exp=Math.exp, sin=Math.sin;
  const cache=new Map();
  const wave=(d,fn)=>{const a=new Float32Array(Math.round(d*sr));for(let i=0;i<a.length;i++)a[i]=fn(i/sr,i,a.length);return a};
  const env=(t,d,a=.005,r=.025)=>min(1,t/a)*min(1,max(0,(d-1/sr-t)/r));
  const decay=(t,a,d)=>min(t/a,1)*exp(-t/d);
  const filters={
    a:[[.133811366392,.267622732784,.133811366392,-.617382014110,.362517126193],[1,-2,1,-1.667660799493,.739795092078]],
    b:[[.103105272487,.206210544975,.103105272487,-.902811435755,.374152856531],[1,-2,1,-1.845347200271,.859868716280]],
    c:[[.062131808895,.124263617790,.062131808895,-1.119396349601,.548649923214],[1,-2,1,-1.709349961863,.784252676924]],
    d:[[.156724780053,.313449560106,.156724780053,-.556478527821,.293517938064],[1,-2,1,-1.785818976944,.812507596342]],
    e:[[.224424534563,.448849069126,.224424534563,.618170675585,.406073823451],[1,-2,1,-.896897918467,.458880478695]],
    f:[[.075040790652,.150081581305,.075040790652,-1.017938756424,.504688241854],[1,-2,1,-1.698118855812,.772652834655]],
    g:[[.239692417686,.479384835372,.239692417686,-.035726672810,.252166225205],[1,-2,1,-1.647083038115,.714839546172]],
    h:[[.511432042330,-1.022864084660,.511432042330,-.767915775285,.277812394035]]
  };
  function noise(d,k) {
    const x=wave(d,gaussian);
    for(const [b0,b1,b2,a1,a2] of filters[k]){
      let z1=0,z2=0;
      for(let i=0;i<x.length;i++){const v=x[i],y=b0*v+z1;z1=b1*v-a1*y+z2;z2=b2*v-a2*y;x[i]=y}
    }
    return x;
  }
  function put(t,x,amp=1,pan=0){
    const offset=Math.round(t*sr), n=min(x.length,N-offset), l=amp*Math.sqrt((1-pan)/2), r=amp*Math.sqrt((1+pan)/2);
    for(let i=0;i<n;i++){L[offset+i]+=x[i]*l;R[offset+i]+=x[i]*r}
  }
  function cached(k,fn){if(!cache.has(k))cache.set(k,fn());return cache.get(k)}
  function click(high) {
    const f=high?2050:1450,d=.055,x=noise(d,normal?'a':'f');
    return wave(d,(t,i)=>normal?( .55*sin(pi*f*t)+.28*sin(pi*f*2.14*t)+.65*x[i])*exp(-t*95)*min(1,t/.0007):(sin(pi*f*t)+.45*sin(pi*f*1.63*t)+.5*x[i])*decay(t,.001,.009));
  }
  function bass(m,d){return cached('b'+m+':'+d,()=>wave(d,t=>{const p=pi*hz(m)*t;return normal?(sin(p)+.30*sin(2*p)+.14*sin(3*p))*env(t,d,.008,.035)*exp(-t*5):(sin(p)+.32*sin(2*p)+.22*sin(3*p)+.10*sin(5*p))*decay(t,.003,.095)*min((d-t)/.018,1)}))}
  function kick(){
    if(normal)return cached('k',()=>wave(.17,t=>sin(pi*(48*t+70*(1-exp(-t*35))/35))*exp(-t*22)*min(1,t/.002)));
    const x=noise(.22,'c');return wave(.22,(t,i)=>sin(pi*(52*t+65*.028*(1-exp(-t/.028))))*decay(t,.002,.052)+.18*x[i]*decay(t,.001,.009));
  }
  function pluck(m,d){return cached('p'+m+':'+d,()=>wave(d,t=>{const p=pi*hz(m)*t;return normal?(sin(p+.65*sin(p*2)*exp(-t*20))+.19*sin(2*p))*exp(-t*15)*env(t,d,.003,.025):(sin(p+1.5*sin(2*p)*exp(-t/.05))+.30*sin(2*p))*decay(t,.003,.065)*min((d-t)/.018,1)}))}
  function hat(open=false){const d=normal?.055:open?.12:.055,x=noise(d,normal?'h':'e');return wave(d,(t,i)=>x[i]*(normal?exp(-t*44)*env(t,d,.001,.014):decay(t,.001,open?.036:.012)))}
  function stab(m,d){return cached('s'+m+':'+d,()=>wave(d,t=>{const f=hz(m),p=pi*f*t;let x=0;for(let k=1;k<=(normal?5:6);k++)x+=sin(p*k+(normal?0:.18*sin(pi*5*t)))/k;return normal?x*env(t,d,.012,.055)*exp(-t*7):(x+.5*sin(p*1.006))*min(t/.012,1)*exp(-t/.13)*min((d-t)/.04,1)}))}
  function pad(m,d){return cached('a'+m+':'+d,()=>wave(d,t=>{const p=pi*hz(m)*t;return (sin(p)+.4*sin(p*1.003)+.2*sin(2*p))*env(t,d,.09,.12)}))}
  function snare(){const d=normal?.10:.16,x=noise(d,normal?'b':'d');return wave(d,(t,i)=>normal?(.6*x[i]+.3*sin(pi*175*t))*exp(-t*28)*env(t,d,.002,.01):(.65*x[i]+.28*sin(pi*178*t))*decay(t,.002,.041))}
  if(normal){
    const roots=[45,45,43,47], patterns=[[0,0,7,0,3,0,7,0],[0,0,5,0,7,0,3,0],[0,0,7,0,2,0,7,0],[0,0,6,0,5,0,2,0]];
    for(let b=0;b<60;b++){const section=b>>3,root=b<32?roots[b%4]:[45,43,41,47,45,45,43,47][b%8];
      for(let s=0;s<8;s++){const t=b*bar+s*beat/2;
        put(t,click(s%2===0),s%2===0?.26:.19,s%2===0?-.12:.12);
        if(s%2===0)put(t,bass(root,.25),.14);
        if(section>=1){if(s%2===1)put(t,bass(root+patterns[b%4][s],.16),.13);if(s===0||s===4)put(t,kick(),.20)}
        if(section>=2&&s%2)put(t,pluck(root+24+[0,7,3,10][(Math.floor(s/2)+b)%4],.13),.095,-.30);
        if(section>=3){put(t,hat(),s%2?.055:.032,.34);if(s===2||s===6)put(t,snare(),.10,.05)}
        if(section>=4&&[0,3,6].includes(s))for(const m of [root+12,root+19,root+24])put(t,stab(m,.18),.046,.20);
        if(section>=5&&[1,2,5,7].includes(s))put(t,pluck(root+36+[7,0,2,5][(s+b)%4],.12),.058,.35);
        if(section>=6){if(s===0||s===4)for(const m of [root+12,root+19])put(t,pad(m,beat*1.94),.042,-.24);if(s===3||s===7)put(t,kick(),.10)}
        if(section>=7&&[0,2,3,4,6,7].includes(s))put(t,stab(root+24+[0,0,7,3,0,5,7,2][s],.11),.055,-.08);
        // Later phrases introduce countermelody, fuller harmony and fills instead of a restart.
        if(section>=4&&[1,5].includes(s))put(t,pluck(root+31+[0,3,5,7][b%4],.21),.045,.42);
        if(section>=5&&[0,4].includes(s))put(t,pad(root+7,beat*1.9),.032,-.42);
        if(section>=6&&s%2===1)put(t+.5*beat/2,hat(),.035,.48);
        if(section>=6&&b%4===3&&s>=6)put(t+beat/4,snare(),.075,.12);
        if(section>=7&&[0,4].includes(s))for(const m of [root+12,root+19,root+27])put(t,stab(m,.25),.040,.24);
        if(b>=58&&s===7)put(t,pluck(root+36+[0,7][b%2],.15),.085,-.22);
      }
    }
  }else{
    // 22 bars at 176 BPM. The low string riff asks a question on the left,
    // the muted brass answers on the right. Gap in the middle for the verdict.
    const section = [
      [45, 60, 64, 71], [41, 60, 64, 69], [38, 57, 60, 65], [40, 56, 62, 64],
      [45, 60, 64, 69], [43, 59, 62, 69], [41, 57, 60, 67], [40, 56, 59, 64],
    ];
    const calls = [
      [[0, 69, 3], [3, 72, 1], [6, 76, 2], [10, 71, 3], [14, 69, 1]],
      [[2, 64, 2], [5, 69, 4], [10, 67, 2], [12, 64, 3]],
      [[0, 65, 2], [4, 69, 2], [7, 72, 3], [11, 74, 4]],
      [[0, 71, 3], [3, 68, 1], [6, 64, 3], [10, 62, 1], [12, 59, 2]],
      [[2, 76, 3], [5, 74, 1], [7, 72, 3], [10, 71, 3], [14, 69, 2]],
      [[1, 62, 2], [4, 67, 3], [8, 71, 5]],
      [[0, 69, 5], [6, 67, 2], [8, 65, 2], [10, 64, 4]],
      [[0, 64, 2], [3, 68, 2], [6, 71, 2], [10, 76, 2], [12, 80, 3]],
    ];
    const step = beat / 4;
    function bow(m, steps) {
      return cached('bow' + m + '/' + steps, () => {
        const d = step * steps;
        return wave(d, t => {
          const p = pi * hz(m) * t;
          const edge = 0.38 * exp(-21 * t);
          const buzz = sin(p) + 0.48 * sin(2 * p) + (0.26 + edge) * sin(3 * p) + 0.17 * sin(4 * p);
          return (buzz + 0.54 * sin(p * 0.993) + 0.29 * sin(2.009 * p)) *
            env(t, d, 0.017, 0.036) * exp(-t * 0.86 / d);
        });
      });
    }
    function horn(m, steps) {
      return cached('horn' + m + '/' + steps, () => {
        const d = step * steps;
        return wave(d, t => {
          const p = pi * hz(m) * (t - 0.00052 * (1 - exp(-66 * t)));
          const brassy = sin(p + 0.76 * sin(p) * exp(-4 * t)) + 0.18 * sin(3 * p) + 0.35 * sin(1.004 * p);
          return brassy * env(t, d, 0.023, 0.04) * (0.7 + 0.37 * exp(-8 * t));
        });
      });
    }
    const drum = kick(), snap = snare();
    const splash = noise(0.7, 'h');
    const cymbal = wave(0.7, (t,i) => splash[i] * decay(t,0.003,0.136));
    for (let b = 0; b < 22; b++) {
      const bridge = b >= 8 && b < 12, drive = b >= 12;
      const row = b < 8 ? b : bridge ? [1,2,5,3][b-8] : b < 20 ? (b-12) : b === 20 ? 6 : 7;
      const [root, ...triad] = section[row];
      const at = s => bar * b + s * step;
      const last = b === 21;
      if ([0, 8, 12, 20].includes(b)) put(at(0), cymbal, 0.113, 0.19);
      for (const s of bridge ? [0, 6] : b%2 ? [0,3,10] : [0,6,10]) put(at(s), drum, 0.54);
      for (const s of bridge ? [8] : last ? [4] : [4,12]) put(at(s), snap, 0.24, -0.06);
      const fill = [7,11,19,21].includes(b);
      for (let s = 0; s < (last ? 12 : 16); s++) {
        if (fill && s >= (last ? 8 : 12)) put(at(s), snap, 0.093 + (s%4)*0.042, s%2 ? 0.21 : -0.21);
        if (s%2 === 0 || drive && s%4 === 3)
          put(at(s), hat(!bridge && s===14), s%4===2 ? 0.083 : 0.036, s%4===2 ? 0.28 : -0.12);
      }
      for (const s of bridge ? [0,8] : last ? [0,3,6,9] : [0,3,6,8,10,14]) {
        const m = root + (s===6 ? 7 : s===14 ? 12 : 0);
        put(at(s), bow(m, bridge ? 7 : 2), bridge ? 0.132 : 0.166, -0.18);
        if (s===0 || s===8) put(at(s), bass(root-12, 0.32), 0.237);
      }
      if (bridge) {
        triad.forEach((m,i)=>put(at(i * 0.36), bow(m,11), 0.085, (i-1)*0.41));
        put(at(9), horn(triad[1]+12,5), 0.086, 0.18);
      } else {
        for (const [s,m,n] of calls[row]) {
          if (last && s>=10) continue;
          const answer = row%2 === 1;
          put(at(s), answer ? horn(m,n) : bow(m,n), 0.148, answer ? 0.21 : -0.24);
          if (drive) put(at(s)+0.012, answer ? bow(m-12,n) : horn(m-12,n), 0.062, answer ? -0.23 : 0.27);
        }
        for (const s of last ? [0,6] : [2,10])
          triad.forEach((m,i)=>put(at(s)+0.005*i,horn(m,2), drive ? 0.068 : 0.041, (i-1)*0.41));
      }
    }
    const hit = duration - beat;
    put(hit, drum, 0.67);
    [33,45,52,60,64,69].forEach((m,i)=>put(hit,i<2?bow(m,4):horn(m,4),i<2?0.19:0.096,(i%3-1)*0.19));
  }
  // Short stereo reflections; use a snapshot for each tap as in the approved offline arrangement.
  for(const [delay,gain] of normal?[[.043,.075],[.087,.045]]:[[.071,.055],[.121,.035]]){
    const k=Math.floor(delay*sr);for(let i=N-1;i>=k;i--){L[i]+=R[i-k]*gain;R[i]+=L[i-k]*gain}
  }
  let peak=0;for(let i=0;i<N;i++){L[i]=Math.tanh(L[i]*(normal?1.65:1.3));R[i]=Math.tanh(R[i]*(normal?1.65:1.3));peak=max(peak,Math.abs(L[i]),Math.abs(R[i]))}
  const scale=(normal?.89:.92)/max(.01,peak);
  for(let i=0;i<N;i++){L[i]*=scale;R[i]*=scale}
  const n = Math.floor((normal ? 0.012 : 0.023)*sr);
  for (let i=0;i<n;i++) {
    const f=i/(n-1);
    L[i]*=f; R[i]*=f; L[N-1-i]*=f; R[N-1-i]*=f;
  }
  return {key,sr,channels:[L,R]};
}
self.onmessage=({data})=>{try{const result=synth(data.key);self.postMessage(result,result.channels.map(c=>c.buffer))}catch(error){self.postMessage({key:data.key,error:String(error)})}};
