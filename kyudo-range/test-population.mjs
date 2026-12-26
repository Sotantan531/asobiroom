import { athlete, condition, prepareAttempt, outcome, remember, randomStream } from './athletes.js?v=kyudo20261227';
import { appearance } from './roster.js?v=kyudo20261227';
import assert from 'node:assert/strict';
// The other distribution test fixes everything but the trait. This one
// includes the full mixture of abilities, bows, strengths and genders.
let previous = 0;
for(const mean of [.2,.35,.55,.75,.85,.95]){
 const rows=[];let n=0,h=0,practice=0,press=0;
 for(let i=0;i<500;i++){
  let key='U'+i,ability=athlete(key,mean),p={ability,...appearance(key,i%2?'male':'female','varied')},rng=randomStream(key+'-wk');
  let hi=0;
  for(let meet=0;meet<12;meet++){
   const m=condition(ability,rng);
   for(let j=0;j<16;j++){
    const ctx={phase:j<8?'qualifier':j<12?'team':'teamTie',matchKey:j>>2,standKey:j>>2,lane:i%4,lanes:4,remaining:16-j%4*4,title:j>=12,practice:j<4};
    const s=outcome(prepareAttempt(p,m,ctx,rng),'standard');
    remember(m,s,ctx.phase,ability);
    if(s.hit){hi++;h++;if(j<4)practice++;if(j>=12)press++;}
    n++;
   }
  }

  rows.push(hi/(16*12));
 }
 assert.ok(h/n>previous && Math.abs(h/n-mean)<.085);
 assert.ok(rows.filter(v=>v>.99).length<12);
 assert.ok(press<practice);
 previous=h/n;
 console.log(mean,'mean',h/n,'train',4*practice/n,'tie',4*press/n,'>99%',rows.filter(v=>v>.99).length,'min',Math.min(...rows),'max',Math.max(...rows));
}
