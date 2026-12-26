import {Batch,Skin,v,axisY,axisX,axisZ,tau,brass,cream,ink} from './base'
import {pennants,post} from '../../feature/stage/island'

/** Shaped fore and aft sections. The keel narrows to a point well before the upper fairing. */
export function waterbike(b:Batch,color:number,trim:number){
  type Profile=[z:number,height:number,halfWidth:number,depth:number]
  const hull=(rows:Profile[],tint:number,metal=false)=>{
    b.grid(24,rows.length-1,tint,metal?Skin.Steel:Skin.Plain,(u,_w,_k,j)=>{
      const [z,y,x,d]=rows[j],a=u*tau,sz=Math.sin(a),sy=Math.cos(a)
      return v(-Math.sign(sz)*Math.abs(sz)**.68*x,y+d*Math.sign(sy)*Math.abs(sy)**.74,z)
    },(u,w)=>.79+.21*Math.cos(tau*u)+.17*w)
  }
  hull([[-1.258,.045,.31,.01],[-1.216,.064,.487,.198],[-.84,.042,.591,.206],[-.29,.037,.648,.224],
    [.46,.076,.637,.259],[.883,.159,.523,.211],[1.232,.282,.342,.159],[1.433,.353,.152,.079],[1.453,.357,.008,.003]],trim)
  hull([[-1.27,.184,.324,.019],[-1.212,.201,.489,.053],[-.73,.197,.633,.062],[.018,.204,.682,.059],
    [.66,.248,.622,.059],[1.097,.333,.429,.059],[1.452,.379,.17,.043],[1.462,.403,.006,.004]],cream)
  hull([[-1.216,.26,.418,.026],[-.646,.256,.577,.05],[.065,.291,.621,.09],[.56,.36,.565,.146],
    [.85,.415,.49,.122],[1.26,.446,.291,.082],[1.47,.423,.092,.016]],color)
  hull([[.112,.294,.225,.035],[.25,.399,.287,.121],[.43,.502,.349,.185],[.645,.543,.396,.237],
    [.95,.49,.356,.164],[1.28,.458,.208,.062],[1.39,.459,.028,.012]],color)
  b.ball(v(0,.644,.614),.286,.205,.268,0x163b5b,Skin.Steel,18,9)
  b.ball(v(0,.697,.634),.28,.168,.252,0x34a2d7,Skin.Steel,18,9)
  b.sweep([v(-.336,.422,.323),v(-.177,.663,.326),v(.177,.663,.326),v(.336,.422,.323)],.047,ink,Skin.Steel,10)
  b.rod(v(-.267,.737,.335),v(.267,.737,.335),.043,ink,Skin.Plain)
  b.ball(v(0,.35,-.59),.291,.179,.612,ink,Skin.Cloth)
  b.ball(v(0,.429,-.644),.251,.117,.526,trim,Skin.Cloth)
  for(const a of [-1,1]){
    b.rod(v(a*.114,.736,.335),v(a*.285,.736,.335),.049,trim,Skin.Plain,9)
    b.sweep([v(a*.567,.221,-1),v(a*.669,.246,-.29),v(a*.693,.251,.284),v(a*.6,.314,.73),v(a*.387,.393,1.119),v(a*.065,.441,1.46)],
      .029,ink,Skin.Plain,7)
    b.sweep([v(a*.355,.537,.489),v(a*.411,.56,.661),v(a*.314,.554,1.069),v(a*.081,.486,1.323)],
      [.023,.044,.039,.009],cream,Skin.Plain,7)
    b.sweep([v(a*.321,.452,1.023),v(a*.228,.49,1.203),v(a*.089,.456,1.389)],.029,brass,Skin.Steel,6)
  }
  b.seal(v(0,.585,1.107),.139,5,axisX,v(0,.421,-.907),brass)
  b.rod(v(0,.109,-1.125),v(0,.109,-1.332),.193,ink,Skin.Steel)
  b.ring(v(0,.109,-1.332),.176,.029,brass,Skin.Steel,18,axisZ)
}

export function buoy(b:Batch,tint:number){
  b.ball(v(0,0,0),.175,.279,.175,tint,Skin.Plain)
  b.rod(v(0,-.055,0),v(0,.061,0),.182,cream,Skin.Plain)
  b.ring(v(0,-.082,0),.161,.034,tint,Skin.Plain,14)
  b.rod(v(0,.182,0),v(0,.41,0),.041,ink,Skin.Steel)
  b.ball(v(0,.413,0),.061,.061,.061,0xffba35,Skin.Melt)
}
export function startGate(b:Batch){
  for(const x of [-5.21,5.21]){
    post(b,v(x,-.53,0),3.758,.145,3)
    b.rod(v(x,3.22,0),v(x,3.49,0),.081,ink,Skin.Steel,9)
    b.seal(v(x,3.44,.117),.334,8)
  }
  pennants(b,v(-5.21,3.21,0),v(5.21,3.21,0),.536,21,[0xff3a28,0xffca28,cream,0x12c5ea],.351)
}
export function finFish(b:Batch){
  const body=(half:number,tint:number)=>{
    b.grid(12,18,tint,Skin.Plain,(u,w)=>{
      const t=(u+half)*Math.PI,r=Math.sin(w*Math.PI)**.628*(.291+.391*w)
      return v(-r*Math.cos(t),.015+r*Math.sin(t)*.879+.068*w,r*.09-1.517+3.21*w)
    },(_u,w)=>.718+.26*Math.sin(w*Math.PI))
  }
  body(0,0x3680b5);body(1,0xe5f4f8)
  for(const side of [-1,1]){
    b.grid(5,7,0x22649b,Skin.Plain,(u,w)=>v(side*(.286+u*.782),.069-u*.23+.08*Math.sin(w*Math.PI),-.049-u*.497+w*.46*(1-u)))
    b.ball(v(side*.308,.161,1.198),.079,.096,.1,cream,Skin.Plain)
    b.ball(v(side*.323,.146,1.26),.066,.074,.064,0x162239)
    b.ball(v(side*.324,.181,1.303),.022,.026,.027,cream)
    b.sweep([v(side*.298,.256,1.249),v(side*.212,.209,1.354),v(side*.16,.201,1.386)],[.038,.034,.013],ink,Skin.Plain)
    for(let j=0;j<3;j++)b.sweep([v(side*.472,.142,.594-j*.121),v(side*.509,.037,.55-j*.121),v(side*.482,-.057,.572-j*.121)],.013,ink)
    b.tri(v(side*.16,.15,-1.192),v(0,.73*side,-1.857),v(-side*.156,-.163,-1.32),0x2a6c9b)
  }
  b.grid(7,6,0x326f9c,Skin.Plain,(u,w)=>v(Math.sin(w*tau)*.153*(1-u),.25+u*.757,.042-u*.429+.381*Math.cos(w*tau)*(1-u)))
  b.ball(v(0,-.156,1.313),.309,.174,.259,0x771521,Skin.Plain,16,8)
  for(let j=-3;j<=3;j++){
    const x=j*.071,z=1.588-x*x*.98
    b.tri(v(x-.041,-.079,z-.028),v(x,-.186,z),v(x+.041,-.079,z-.028),cream)
    b.tri(v(x-.038,-.24,z-.031),v(x,-.186,z),v(x+.038,-.24,z-.031),cream)
  }
}
export function swimRing(b:Batch,r=.58){
  for(let j=0;j<8;j++){
    const path=Array.from({length:5},(_,k)=>{
      const a=tau*(j+k*.25)/8
      return v(Math.cos(a)*r,.024,Math.sin(a)*r)
    })
    b.sweep(path,.171,j%2?cream:0xff4121,Skin.Plain,11)
  }
  b.ring(v(0,.046,0),r+.18,.022,0xe4ae5b,Skin.Rope)
}
export function reef(b:Batch){
  b.rock(v(0,-.46,0),.634,1.117,.632,0x66566d,Skin.Crags,9,0x358272)
  for(const x of [-.521,.521]){
    b.rock(v(x,-.36,.12),.41,.728,.48,0x62475c)
    b.sweep([v(x,-.04,.362),v(x+.09,.31,.446),v(x,.53,.31)],[.076,.069,.014],0xff4c17,Skin.Cloth,8)
  }
  b.seal(v(0,.283,.56),.183,5,axisX,axisY,0xff8f18)
}
