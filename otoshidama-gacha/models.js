import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
export {T};
const mat=(color,metalness=0,roughness=.58)=>new T.MeshStandardMaterial({color,metalness,roughness});
function mesh(g,geo,m,x=0,y=0,z=0){const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);return o}
const box=(g,w,h,d,c,x=0,y=0,z=0,m=0)=>mesh(g,new T.BoxGeometry(w,h,d),mat(c,m),x,y,z);
const ball=(g,r,c,x=0,y=0,z=0,s=[1,1,1],m=0)=>{const o=mesh(g,new T.SphereGeometry(r,24,16),mat(c,m),x,y,z);o.scale.set(...s);return o};
const cyl=(g,r1,r2,h,c,x=0,y=0,z=0,m=0)=>mesh(g,new T.CylinderGeometry(r1,r2,h,32),mat(c,m),x,y,z);
const tor=(g,r,t,c,x=0,y=0,z=0,m=0)=>mesh(g,new T.TorusGeometry(r,t,12,48),mat(c,m),x,y,z);
function print(g,w,h,d,bg,title,sub='',kind='paper',x=0,y=0,z=0){
 const c=document.createElement('canvas');c.width=768;c.height=480;const a=c.getContext('2d');a.fillStyle=bg;a.fillRect(0,0,768,480);a.strokeStyle='#9f8157';a.lineWidth=7;a.strokeRect(18,18,732,444);a.lineWidth=2;a.strokeRect(29,29,710,422);
 if(kind==='cash'){for(let i=0;i<11;i++){a.beginPath();a.ellipse(620,240,80+i*3,135+i*2,i*.15,0,Math.PI*2);a.stroke()}a.fillStyle='#796b52';a.beginPath();a.arc(620,207,43,0,Math.PI*2);a.fill();a.beginPath();a.ellipse(620,287,65,47,0,0,Math.PI*2);a.fill();a.fillStyle='#6c614e';a.font='24px serif';a.fillText('見本 • ASOBIROOM',55,90)}
 if(kind==='portrait'){a.fillStyle='#d5e1df';a.fillRect(40,40,688,330);a.fillStyle='#38485c';a.beginPath();a.ellipse(384,340,155,100,0,0,Math.PI*2);a.fill();a.fillStyle='#e6b798';a.beginPath();a.ellipse(384,178,100,120,0,0,Math.PI*2);a.fill();a.fillStyle='#34312e';a.fillRect(293,87,182,38);a.fillRect(330,165,15,10);a.fillRect(423,165,15,10);a.beginPath();a.arc(384,210,35,0,Math.PI);a.stroke()}
 a.textAlign=kind==='cash'?'left':'center';a.fillStyle='#4d3b2b';a.font='bold '+(title.length>12?35:49)+'px sans-serif';a.fillText(title,kind==='cash'?55:384,kind==='portrait'?410:230,kind==='cash'?455:665);a.font='25px sans-serif';a.fillText(sub,kind==='cash'?55:384,kind==='portrait'?447:315,kind==='cash'?455:665);
 const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;const surface=new T.MeshStandardMaterial({map:tx,roughness:.8});const side=mat(bg);return mesh(g,new T.BoxGeometry(w,h,d),[side,side,side,side,surface,side],x,y,z)
}
export function envelope(gold=false){const g=new T.Group();const color=gold?'#d2a742':'#fff1d4';box(g,1.65,2.12,.12,color);print(g,1.54,1.98,.025,color,'お年玉','謹 賀 新 年','paper',0,0,.077);const flap=new T.Group();flap.position.set(0,1.06,-.075);g.add(flap);box(flap,1.62,.57,.035,color,0,-.285,0);const red=mat('#b32737');for(let i=0;i<2;i++){let r=tor(g,.25,.025,'#b32737',i? .22:-.22,.16,.11);r.scale.set(1.1,.57,1);r.rotation.z=i?.35:-.35}box(g,.045,.65,.045,'#b32737',0,-.12,.115);g.userData.flap=flap;return g}
export function model(item){const g=new T.Group(),n=item.name,k=item.model;const paper=(bg='#fff0d0',sub='ASOBIROOM')=>print(g,2,1.3,.055,bg,n,sub);
 const gold='#d9ad45',white='#fff5e5',red='#b93636',black='#222b36';
 switch(k){
 case 'empty':g.add(envelope());break;
 case 'envelope':g.add(envelope(item.id===80));break;
 case 'cash':{let count=item.id===46||item.id===7?1:Math.min(12,Math.max(1,Math.ceil(Math.abs(item.amount||5000)/10000)));let bg=item.id===7?'#b6c6ae':item.id===46?'#c4b6a0':item.amount<0?'#e6b8b4':item.amount>=10000?'#e8d6ab':'#cbd9ce';for(let i=0;i<count;i++)print(g,2.2,1.13,.035,bg,n,'架空のお年玉','cash',i*.018,i*.015,i*.041);if(count>=6)box(g,.34,1.17,count*.041+.05,'#f5e7cc',-.35,.07,(count-1)*.02);break}
 case 'coin':case 'coins':{let num=k==='coins'?18:1;for(let i=0;i<num;i++){let a=cyl(g,.68,.68,.09,item.amount===10?'#b77949':item.amount===500?gold:'#c6cbd0',num===1?0:(i%3-1)*.52,num===1?0:Math.floor(i/3)*.075-.25,num===1?0:(i%2)*.14,.75);a.rotation.x=Math.PI/2;if(num===1){tor(g,.57,.022,'#e6d8ac',0,0,.055,.6);print(g,.8,.4,.012,'#ded8bc',String(item.amount),'','paper',0,0,.057)}}break}
 case 'paper':case 'ticket':case 'postcard':case 'card':case 'gamebox':paper(k==='ticket'?'#ffe8a3':k==='card'?'#b6d3e6':k==='postcard'?'#fff9ef':k==='gamebox'?'#a5d4ce':'#fff3d7',k==='postcard'?'謹賀新年':k==='ticket'?'特別引換券':'見本');break;
 case 'portrait':print(g,1.65,2.05,.055,'#fff7e9','おじさん','非売品','portrait');break;
 case 'acorn':ball(g,.56,'#9a5e32',0,-.15,0,[.8,1.15,.8]);ball(g,.59,'#644c32',0,.29,0,[1,.48,1]);cyl(g,.055,.08,.25,'#644c32',0,.64);break;
 case 'tissue':box(g,1.65,.7,1,item.id===58?gold:'#b7d4df');box(g,.65,.018,.24,black,0,.36);box(g,.75,.025,.68,white,0,.59).rotation.x=.85;break;
 case 'ring':tor(g,.72,.065,'#c18e46');break;
 case 'peel':for(let i=0;i<5;i++){let a=ball(g,.38,'#f39825',Math.cos(i*1.26)*.42,Math.sin(i*1.26)*.42,0,[.55,1.1,.24]);a.rotation.z=i*1.26}break;
 case 'stick':box(g,item.id===32?.32:.065,1.85,.065,'#d9b27a').rotation.z=.35;break;
 case 'stone':mesh(g,new T.DodecahedronGeometry(.78,0),mat('#858080'));break;
 case 'snack':{let a=cyl(g,.38,.38,1.8,'#f6ab32');a.rotation.z=.35;break}
 case 'mochi':box(g,1.3,.42,1.1,white);ball(g,.35,white,0,.31,0,[1.4,.5,1.4]);break;
 case 'dumpling':ball(g,.8,'#f4dbab',0,0,0,[1,.52,.55]);for(let i=0;i<8;i++)ball(g,.13,'#e7bb80',-.63+i*.18,.35,0,[1,1.5,.6]);break;
 case 'battery':cyl(g,.34,.34,1.65,'#35454d',0,0,0,.6);cyl(g,.34,.34,.42,gold,0,.61,0,.6);cyl(g,.15,.15,.12,'#b8bec0',0,.88,0,.7);break;
 case 'sock':box(g,.55,1.35,.38,'#9cacc5',0,.23);ball(g,.38,'#9cacc5',.27,-.47,0,[1.6,.7,.6]);box(g,.57,.17,.4,white,0,.82);break;
 case 'pig':ball(g,.67,'#eea4b0',0,0,0,[1.2,.85,.8]);ball(g,.3,'#e68092',0,0,.65,[1,.7,.5]);for(let x of [-.36,.36]){ball(g,.18,'#e68092',x,.5,.17,[.8,1.3,.6]);for(let z of [-.3,.3])cyl(g,.12,.13,.3,'#e68092',x,-.47,z)}box(g,.45,.035,.07,black,0,.57);break;
 case 'key':tor(g,.35,.09,gold,0,.57,0,.7);box(g,.15,1.08,.12,gold,0,-.13,0,.7);box(g,.38,.18,.12,gold,.13,-.58,0,.7);break;
 case 'lobster':for(let i=0;i<6;i++)ball(g,.3-i*.025,red,0,-.6+i*.23,0,[1,.85,.8]);for(let x of [-.53,.53]){ball(g,.36,red,x,.55,0,[.8,1.15,.55]);box(g,.13,.5,.13,red,x*.7,.24)}break;
 case 'console':box(g,1.8,.88,.22,black);box(g,1.25,.7,.025,'#395e78',0,0,.13);for(let x of [-.78,.78])ball(g,.11,'#ddd',x,.12,.15);break;
 case 'phone':box(g,.91,1.8,.12,'#c6c8ce',0,0,0,.5);box(g,.82,1.65,.02,'#30465e',0,0,.075);ball(g,.035,'#101820',0,.71,.095);break;
 case 'teeth':{let a=tor(g,.55,.15,'#d58b8c');a.scale.y=.7;for(let i=0;i<12;i++){let t=i*Math.PI/6;box(g,.21,.27,.23,white,Math.cos(t)*.55,Math.sin(t)*.39,.15).rotation.z=t}}break;
 case 'beef':box(g,1.7,.5,1.1,'#a93739');for(let i=0;i<8;i++)box(g,.065,.018,.95,'#f5b2a2',-.7+i*.19,.26).rotation.y=.32;break;
 case 'diamond':mesh(g,new T.OctahedronGeometry(.87),mat('#a8e6f4',.55,.16));break;
 case 'cat':case 'person':{let c=k==='cat'?gold:item.id===76?'#b48c4f':'#53657c';ball(g,.45,c,0,.61,0);box(g,.64,.86,.44,c,0,-.11);for(let x of [-.24,.24]){box(g,.24,.67,.3,c,x,-.68);ball(g,.046,black,x*.6,.66,.4)}if(k==='cat'){for(let x of [-.27,.27])mesh(g,new T.ConeGeometry(.19,.38,4),mat(c),x,1.01,0);ball(g,.15,c,.52,.45,0,[1,2.5,1])}else for(let x of [-.45,.45])box(g,.2,.8,.24,c,x,-.05);break}
 case 'gold':for(let i=0;i<3;i++)box(g,1.25,.3,.65,gold,(i-1)*.3,i*.31-.36,0,.83);break;
 case 'car':box(g,1.85,.44,.9,red,0,-.12);box(g,.94,.38,.77,'#37475b',-.12,.25);for(let x of [-.61,.61])for(let z of [-.47,.47]){let w=cyl(g,.25,.25,.17,black,x,-.32,z);w.rotation.x=Math.PI/2}break;
 case 'plane':{let a=cyl(g,.18,.24,2.25,white);a.rotation.z=Math.PI/2;box(g,.49,.095,1.9,white);box(g,.38,.07,.92,white,-.81,0);box(g,.33,.43,.08,white,-.85,.21);break}
 case 'island':ball(g,.87,'#d0ac6b',0,-.3,0,[1.15,.36,1]);ball(g,.69,'#6d9e49',0,-.13,0,[1.15,.17,1]);cyl(g,.07,.11,1.0,'#8d6541',0,.38);for(let i=0;i<6;i++){let a=ball(g,.43,'#548945',Math.cos(i)*.32,.89,Math.sin(i)*.32,[1,.15,.4]);a.rotation.y=-i}break;
 case 'fossil':for(let i=0;i<8;i++){let a=tor(g,.37,.065,'#e5d4ae',-.75+i*.21,0);a.rotation.y=Math.PI/2}ball(g,.35,'#e5d4ae',.87,.15,0,[1.3,.7,.6]);break;
 case 'store':box(g,1.85,1.2,1.1,'#f3ead8');box(g,1.9,.19,1.16,'#4a9d78',0,.61);box(g,1.4,.7,.04,'#8ab5c4',0,-.13,.57);box(g,.1,.7,.05,white,0,-.13,.6);break;
 case 'machine':tor(g,.77,.12,'#8ccfe4',0,.23,0,.7);tor(g,.51,.045,gold,0,.23,.03,.6);box(g,1.55,.3,.9,black,0,-.72);break;
 case 'oil':box(g,1.9,.18,1.1,'#b4976e',0,-.7);box(g,.15,1.2,.15,black,-.15,-.03);box(g,1.65,.16,.22,black,0,.53).rotation.z=.18;ball(g,.35,black,.78,.61,0,[.6,1,.5]);break;
 case 'potion':ball(g,.63,'#72d9b4',0,-.16,0,[.84,1,.84],.35);cyl(g,.19,.22,.46,'#8ce4c5',0,.51);cyl(g,.23,.22,.2,gold,0,.79,0,.6);break;
 case 'earth':{const c=document.createElement('canvas');c.width=1024;c.height=512;const a=c.getContext('2d');a.fillStyle='#2365aa';a.fillRect(0,0,1024,512);a.fillStyle='#7ba65d';for(const poly of [[[60,100],[130,70],[240,100],[280,170],[240,210],[170,190],[130,250],[85,210]],[[245,250],[335,270],[360,340],[305,440],[260,380]],[[450,130],[520,100],[590,140],[640,100],[780,110],[880,180],[780,235],[660,210],[580,270],[520,210]],[[520,220],[615,235],[640,310],[580,395],[530,335]],[[790,335],[885,320],[920,390],[825,410]]]){a.beginPath();poly.forEach(([x,y],i)=>i?a.lineTo(x,y):a.moveTo(x,y));a.closePath();a.fill()}const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;mesh(g,new T.SphereGeometry(.88,48,32),new T.MeshStandardMaterial({map:tx}));break}
 case 'universe':{ball(g,.24,'#f0b768');for(let i=0;i<110;i++){let t=i*.39,r=.14+i*.008;ball(g,.018+i%4*.006,i%3===0?'#e6a7ff':'#aed7ff',Math.cos(t)*r,Math.sin(t)*r*.48,Math.sin(t*.9)*r*.25)}break}
 default:paper();
 }
 const bounds=new T.Box3().setFromObject(g),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());g.position.sub(center);const wrap=new T.Group();wrap.add(g);wrap.scale.setScalar(2.25/Math.max(size.x,size.y,size.z,1));return wrap;
}
export function dispose(g){g.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material]){m.map?.dispose();m.dispose()}}})}
