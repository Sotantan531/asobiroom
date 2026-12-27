// Each passenger is an original small articulated sculpture. Bake surfaces by
// joint. Eyes, limbs and tail keep independent pivots without a mesh per bead.
import { gems, line } from './ride.mjs'
const {sin,cos,PI}=Math
function passenger(T,id){
  const root=new T.Group()
  const parts=new Map()
  const joint=(x,y,z)=>{
    const group=new T.Group()
    group.position.set(x,y,z)
    root.add(group)
    return group
  }
  const iris=joint(0,.09,.36),tail=joint(0,-.16,-.26)
  const arms=[joint(-.26,-.12,-.03),joint(.26,-.12,-.03)]
  function add(p,g,c,x,y,z,a=0,b=0,d=0){
    const geo=g.rotateX(a).rotateY(b).rotateZ(d).translate(x,y,z)
    const {position,normal}=geo.attributes
    let out=parts.get(p)
    if(!out){out={pos:[],normal:[],rgb:[],idx:[]};parts.set(p,out)}
    const col=new T.Color(c)
    const base=out.pos.length/3
    for(let i=0;i<position.count;i++){
      out.pos.push(position.getX(i),position.getY(i),position.getZ(i))
      out.normal.push(normal.getX(i),normal.getY(i),normal.getZ(i))
      const ao=.88+.12*normal.getY(i)
      out.rgb.push(col.r*ao,col.g*ao,col.b*ao)
    }
    if(geo.index)for(const j of geo.index.array)out.idx.push(j+base)
    else for(let i=0;i<position.count;i++)out.idx.push(base+i)
    geo.dispose()
  }
  const egg=(p,c,x,y,z,w,h,r,lean=0,tilt=0,k=14)=>
    add(p,new T.SphereGeometry(1,k,Math.max(5,Math.floor(k*.58))).scale(w,h,r),c,x,y,z,tilt,0,lean)
  const horn=(p,c,x,y,z,w,h,d,lean=0,tilt=0)=>
    add(p,new T.ConeGeometry(1,1,8).scale(w,h,d),c,x,y,z,tilt,0,lean)
  const jewel=(p,c,x,y,z,w,h,d)=>add(p,new T.OctahedronGeometry(1).scale(w,h,d),c,x,y,z)
  const colors=[0x16bb99,0xe57513,0x73cdf2,0xdf4223,0x8367d9]
  const body=colors[id],glow=gems[id],light=0xfff1d6,dark=0x15172f,gold=0xfdb535
  const whale=id===4,fox=id===1,dragon=id===3,bird=id===0
  if(!whale){
    egg(root,body,0,-.14,-.08,.31,.34,.32)
    egg(root,light,0,-.19,.105,.224,.247,.19)
    egg(root,body,0,.075,0,.39,.32,.378,0,0,24)
  }else{
    egg(root,body,0,0,-.104,.466,.354,.56,0,0,24)
    egg(root,light,0,-.148,-.064,.413,.214,.501,0,0,18)
    egg(tail,body,.07,.04,-.28,.239,.19,.34,-.26,.14)
  }
  for(const [j,s] of [-1,1].entries()){
    const wing=arms[j]
    if(!whale){
      egg(root,bird||dragon?gold:light,.15*s,-.418,.052,.111,.063,.146)
      egg(root,0xef736c,.253*s,-.024,.283,.052,.026,.018,.1*s)
    }
    if(bird){
      egg(root,0x186489,s*.192,.123,.218,.137,.129,.104,.3*s)
      egg(root,light,s*.177,.096,.265,.12,.127,.096)
      for(let k=0;k<3;k++){
        egg(wing,[0x19c8ca,0x39f2c7,0x148b91][k],s*(.09+.043*k),.033-.035*k,-.013-.055*k,
          .131+.035*k,.087,.084,.45*s,.2)
      }
      egg(root,body,.061*s,.355,-.062,.075,.176,.063,-.38*s,-.51)
      egg(tail,0x1889a4,.086*s,-.055,-.17,.101,.056,.228,0,-.14)
    }else if(fox){
      horn(root,body,.243*s,.308,-.035,.188,.411,.157,-.37*s)
      horn(root,0x713045,.255*s,.342,.031,.122,.288,.12,-.37*s)
      horn(root,dark,.314*s,.489,-.035,.038,.084,.033,-.37*s)
      egg(root,light,.192*s,-.028,.274,.185,.109,.064,.27*s)
      egg(wing,body,.041*s,.01,.136,.08,.11,.193,0,.5)
      egg(wing,0x702d24,.055*s,-.057,.261,.079,.087,.082)
    }else if(dragon){
      horn(root,0xffcf6a,.209*s,.364,-.071,.101,.347,.08,.29*s,-.37)
      horn(root,body,.318*s,.173,-.069,.142,.31,.094,-1.1*s)
      horn(wing,0xa71d42,.177*s,.093,0,.26,.419,.046,-.685*s,-.3)
      horn(wing,0xfda042,.206*s,.128,.018,.191,.288,.035,-.69*s,-.3)
      egg(root,body,.237*s,-.174,.14,.094,.111,.143)
      for(let k=0;k<2;k++)egg(root,light,s*(.212+k*.045),-.206,.267,.019,.019,.037)
    }else if(whale){
      egg(wing,body,.192*s,.015,.021,.189,.079,.154,.35*s)
      egg(tail,body,.183*s,.15,-.54,.22,.074,.135,.45*s)
      egg(root,glow,.062*s,.343,-.08,.024,.128,.031,-.48*s)
      egg(root,glow,.132*s,.453,-.08,.045,.043,.046)
    }else{
      egg(root,body,.164*s,.424,-.086,.102,.284,.096,-.205*s)
      egg(root,0xec94bc,.17*s,.45,-.02,.061,.196,.046,-.205*s)
      egg(wing,body,.041*s,.018,.101,.079,.101,.15,0,.38)
      egg(wing,light,.052*s,-.042,.211,.06,.068,.062)
    }
    const x=(whale?.22:.165)*s, z=whale?.017:-.016
    egg(iris,dark,x,0,z,.046,.071,.043)
    egg(iris,0xffffff,x-.014,.025,z+.038,.016,.02,.012,0,0,9)
    egg(iris,0x9fdadd,x+.012,-.029,z+.038,.009,.008,.006,0,0,8)
  }
  if(bird)horn(root,gold,0,-.018,.423,.095,.164,.061,0,PI/2)
  else if(whale){
    add(root,smile(T),dark,0,-.043,.444)
  }else{
    egg(root,light,0,-.019,.337,dragon?.203:.146,dragon?.101:.085,.085)
    if(dragon){
      for(const s of [-1,1])egg(root,0x904131,.072*s,-.006,.411,.021,.013,.013)
      for(let i=0;i<3;i++)horn(root,gold,0,.28-.044*i,-.125-.083*i,.051,.213,.075,0,-.36)
    }else{
      egg(root,fox?dark:0xe96e98,0,.018,.427,.043,.027,.021)
      add(root,smile(T),dark,0,-.029,.425)
    }
    if(fox){
      egg(tail,body,.303,.043,-.138,.196,.296,.183,-.74,-.3)
      horn(tail,light,.458,.196,-.153,.152,.237,.148,-.52)
    }else egg(tail,dragon?gold:light,0,-.151,-.156,.121,.13,.145)
  }
  if(!whale){
    add(root,new T.TorusGeometry(.279,.032,6,22),gold,0,-.123,.024,PI/2)
    jewel(root,gold,0,-.158,.307,.076,.112,.036)
    jewel(root,glow,0,-.15,.334,.048,.075,.02)
  }else jewel(root,gold,0,.195,.35,.051,.072,.041)
  const main=new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.08,
    emissive:new T.Color(body),emissiveIntensity:.106})
  parts.forEach((o,group)=>{
    const g=new T.BufferGeometry()
    for(const [key,a] of [['position',o.pos],['normal',o.normal],['color',o.rgb]])
      g.setAttribute(key,new T.Float32BufferAttribute(a,3))
    g.setIndex(o.idx)
    group.add(new T.Mesh(g,main))
  })
  parts.clear()
  return {root,tick(t){
    const wave=sin(t*(bird?10:dragon?6:3))
    iris.scale.y=1-.89*Math.max(0,1-Math.abs(t%3.5-2.7)/.087)
    for(const [j,s] of [-1,1].entries()){
      arms[j].rotation.z=(bird||dragon?.54:.28)*wave*s
      arms[j].rotation.x=.21*sin(t*3+s)
    }
    tail.rotation.x=.21*sin(t*5)
    tail.rotation.y=.46*cos(t*3)
  }}
}
function smile(T){
  const path=new T.CatmullRomCurve3([new T.Vector3(-.04,0,0),new T.Vector3(0,-.018,0),new T.Vector3(.04,0,0)])
  return new T.TubeGeometry(path,8,.006,5,false)
}
function free(o){
  const resources=new Set()
  o.removeFromParent()
  o.traverse(c=>{
    if(c.isInstancedMesh)c.dispose()
    if(c.geometry)resources.add(c.geometry)
    if(c.material)resources.add(c.material)
  })
  resources.forEach(r=>r.dispose())
}
export function companions(T,scene){
  const root=new T.Group()
  scene.add(root)
  const star=new T.OctahedronGeometry(1)
  const pearls=new T.InstancedMesh(star,new T.MeshBasicMaterial(),48)
  pearls.frustumCulled=false
  const stones=new T.InstancedMesh(star,new T.MeshBasicMaterial(),24)
  stones.frustumCulled=false
  const orbit=new T.Mesh(new T.TorusGeometry(.94,.009,5,60),new T.MeshBasicMaterial({color:0xfec762}))
  root.add(pearls,stones,orbit)
  const dummy=new T.Object3D()
  const members=new Map()
  function model(i){
    if(!members.has(i)){
      const friend=passenger(T,i)
      root.add(friend.root)
      members.set(i,friend)
    }
    return members.get(i)
  }
  const tones=[...gems,0xffdd8b,0xfaf7e8].map(c=>new T.Color(c))
  function jewel(mesh,i,x,y,z,s,time,c){
    dummy.position.set(x,y,z)
    dummy.scale.set(s*.73,s*1.5,s*.69)
    dummy.rotation.set(.15*sin(time+i),time*2+i,.36*sin(time*.83))
    dummy.updateMatrix()
    mesh.setMatrixAt(i,dummy.matrix)
    mesh.setColorAt(i,tones[c])
  }
  function flush(mesh){mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true}
  return {
    move(opts,time,d,x,y,turn,mood,fall,finish,reduced){
      root.visible=!!opts
      if(!opts)return
      const t=reduced?0:time
      const show=!!opts.show
      const i=opts.escort
      for(const item of members.values())item.root.visible=false
      stones.visible=false
      if(i>=0){
        const m=model(i)
        const r=m.root
        r.visible=true;m.tick(t)
        if(show){
          r.position.set(x,y+2.16+.047*sin(t*2),-d)
          r.scale.setScalar(1.74)
          r.rotation.set(-.08,.4*sin(t*.8),.044*sin(t*2))
        }else{
          const offset=finish?-.72:-1.16
          const lift=Math.min(1,fall*1.23)
          r.position.set(x+offset+.1*sin(t*1.9),y+2.05+.107*sin(3*t)+lift+(finish?1.21:0),-d+.3+.2*cos(2*t)-(finish?5.36:0))
          r.scale.setScalar(finish?.71:.68)
          r.rotation.set(-.06,.25+.14*sin(t*1.25),.136*sin(t*2))
        }
        stones.visible=!show&&!reduced
        if(stones.visible){
          for(let k=0;k<24;k++){
            const a=(k/24+t*.57)%1
            jewel(stones,k,r.position.x+sin(a*13+t)*.11,r.position.y-.36+.11*cos(a*18)-.34*a,r.position.z+.19+a*.86,
              .044*(1-a),t,i)
          }
          flush(stones)
        }
      }
      orbit.visible=show
      if(show){orbit.position.set(x,y+1.49,-d);orbit.rotation.set(1.32,.11,t*.73)}
      for(let k=0;k<48;k++){
        const sign=k%2?1:-1
        if(show||finish){
          const a=PI*2*k/48+t*.35
          const r=(show?1.31:2.88)+.13*sin(4*a+t)
          jewel(pearls,k,x+r*cos(a),y+(show?2.1:2.22)+r*.89*sin(a),-d-(finish?6.2:.28)+.24*sin(a*3),
            (k%6?.024:.065)*(show?1:1.6),t,k%6?5:k%5)
        }else{
          const distance=4+((Math.floor(k/2)*2.13-d+153.36)%51.12)
          const p=line(d+distance,turn,opts.zone)
          const lane=sign*(2.52+.47*sin(k*3.2))
          jewel(pearls,k,p.x+lane,p.y+1.7+Math.sin(k*3.21+t*.45)*.72,-d-distance,
            k%7?.076:.154,t,opts.rapid?5:opts.zone)
        }
      }
      flush(pearls)
    },
    dispose(){members.clear();free(root)}
  }
}
