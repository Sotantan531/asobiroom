import {courseSpec} from './wire.js';

// Architectural and gameplay volumes share the same dimensions. Scenery
// beyond the parapet, seams, signs and other decoration stay out of Cannon.
export function roomFor(r){
  const v=r.venue;
  const [x,y,z]=courseSpec(r).targets[0];
  const end=Math.max(4.24,z+1.75),h=v===6?5.7:3.6;
  const objects=[],boxes=[],edges=[];
  const put=(kind,center,rest={})=>objects.push({kind,center,...rest});
  function box(center,size,color,surface='paint',edge=null,cast=false,rotation=[0,0,0]){
    put('box',center,{size,rotation,material:{color,surface},edge,cast});
  }
  function solid(center,size,color,surface='paint',edge=null,cast=true,floor=false){
    box(center,size,color,surface,edge,cast);
    const [w,h,d]=size;
    boxes.push({x:center[0]-w*.5,y:center[1]-h*.5,z:center[2]-d*.5,w,h,d,floor});
  }
  const wash=v===0,club=v===2,hotel=v===3,storm=v===4,track=v===5,high=v===6,mill=v===7,space=v===8;
  const outside=v===1||storm||high;
  const trim=['#258181','#336b88','#874677','#97543e','#5d87ab','#289d93','#fd774e','#ffbb32','#2f4864'][v];
  const wall=['#f8e9ca','#ffffff','#444677','#c69a74','#819bad','#dae7dc','#ffffff','#5a686b','#aabcca'][v];
  const ground=['#dfe0cb','#c88f6b','#4f567f','#995748','#637a94','#a5c4ba','#918991','#5a696e','#9baebe'][v];
  const frame='#324557',brass='#cda565',white='#fff7dc',light=club?'#ffc3e3':space?'#99f6ff':'#ffe8b4';
  const back={side:2,limit:end-.04};
  function paired(fn){for(const s of [-1,1])fn(s)}
  solid([0,-.05,(end-3)*.5],[6.4,.1,end+3],ground,hotel||v===1?'wood':'paint',null,false,true);
  if(wash||club||track||mill||space||storm||high){
    const stride=club?.48:space?1.1:high?.88:.61;
    for(let i=0;i*stride<=6.4;i++){
      const X=-3.2+i*stride;
      box([X,.002,(end-3)/2],[.009,.002,end+3],club?'#aa8cb8':'#718688');
      if(club)for(let j=i%2;j*stride<end+2.5;j+=2)
        box([X+stride*.5,.001,-3+stride*(j+.5)],[stride-.012,.002,stride-.012],'#9096ba');
    }
    for(let Z=-3;Z<=end;Z+=stride)box([0,.002,Z],[6.4,.002,.009],club?'#aa8cb8':'#718688');
  }else for(let X=-3.2;X<3.2;X+=.23)box([X,.001,(end-3)/2],[.005,.002,end+3],'#6a4940');
  if(outside){
    // Horizon and roof-level silhouette. Window groups form vertical
    // strips, not thousands of independent draw calls.
    for(let i=0;i<23;i++){
      const a=(i*1.91)%(Math.PI*2),d=7.8+2.3*Math.sin(i*.43);
      const X=d*Math.sin(a),Z=1.8+d*Math.cos(a),H=high?2.3+2.4*Math.sin(2*i):.5+Math.sin(i*1.7)*1.42;
      if(Z<end+.8&&Math.abs(X)<4.4)continue;
      const facade=storm?['#203b59','#405273','#273453']:high?['#b98280','#876d79','#976f78']:['#7db7c9','#95a9ae','#77a6b8'];
      box([X,H-4.8,Z],[1.46,9.6,1.5],facade[i%3]);
      box([X+.12,H+.11,Z],[.6,.22,.52],facade[(i+1)%3]);
      for(let j=1;j<=9;j+=2){
        const C=storm&&((j+i)%3===0)?'#fee8a4':storm?'#567391':'#eedeb3';
        box([X,H-j*.41,Z-.754],[1.04,.12,.008],C,'lamp');
        box([X-.733,H-j*.41,Z],[.012,.12,1.01],C,'lamp');
      }
    }
    const edge=high?.72:1.05;
    solid([0,.14,end],[6.45,.28,.16],wall,'paint',back);
    box([0,edge,end],[6.43,.062,.07],frame,'steel',back);
    for(let i=-3.15;i<=3.16;i+=.21)box([i,edge*.5,end],[.024,edge,.034],frame,'steel',back);
    paired(s=>{
      const cut={side:s,limit:s*3.08};
      box([s*3.14,edge,1],[.06,.06,2*(end-1)],frame,'steel',cut);
      for(let i=2-end;i<=end;i+=.31)box([s*3.14,edge*.5,i],[.024,edge,.034],frame,'steel',cut);
      if(!high)put('plant',[s*2.66,.003,end-.5]);
    });
    if(high){
      solid([0,1.365,-2.005],[6.4,2.73,1.99],'#a69691');
      box([0,2.729,-2.005],[6.43,.009,2],'#545c68');
      for(let i=-12;i<=12;i++)box([i*.25,2.738,-1.079],[.119,.008,.091],'#ffcf6b');
      paired(s=>{
        solid([s*2.63,.56,end-.82],[.77,1.12,.95],'#c3bfc3');
        for(let j=0;j<10;j++)box([s*2.63,.21+j*.08,end-1.306],[.65,.033,.016],frame);
        box([s*2.64,1.86,end-.64],[.038,1.67,.038],'#deddcf','steel');
        box([s*2.64,2.68,end-.64],[.094,.15,.094],'#ff774f','lamp');
      });
    }
  }else{
    if(!space)solid([0,h*.5,end],[6.44,h,.1],wall,'paint',back,false);
    paired(s=>{
      const edge={side:s,limit:s*3.09};
      const X=s*3.2;
      solid([X,h*.5,(end-3)/2],[.08,h,end+3],wall,'paint',edge,false);
      box([X-s*.05,.35,(end-3)/2],[.022,.7,end+3],trim,'paint',edge);
      for(const y of [.12,.72,2.52,3.27])box([X-s*.073,y,(end-3)/2],[.054,.051,end+3],hotel?brass:frame,'steel',edge);
      for(let Z=-2.85;Z<end;Z+=1.44){
        if(space||mill){
          box([X-s*.06,1.81,Z],[.178,h,.13],frame,'steel',edge);
          box([X-s*.153,1.81,Z],[.014,1.44,.056],light,'lamp',edge);
        }else{
          put('print',[X-s*.059,1.6,Z],{sign:s,edge});
        }
      }
    });
    box([0,.43,end-.05],[6.41,.86,.038],trim,'paint',back);
    box([0,.86,end-.088],[6.39,.043,.044],hotel?brass:frame,'steel',back);
    if(wash||hotel||track){
      const X=wash?1.63:-1.61;
      box([X,1.83,end-.087],[2.34,1.81,.051],white,'window',back);
      for(let i=-1;i<=1;i++)box([X+i*1.16,1.83,end-.125],[.051,1.87,.062],white,'wood',back);
      for(let i of [-1,1])box([X,1.83+i*.91,end-.132],[2.39,.041,.071],white,'wood',back);
      for(let i=0;i<5;i++)box([X,2.75-i*.06,end-.2],[2.49,.044,.083],wash?trim:white,'paint',back,false,[.37,0,0]);
      if(hotel)for(let i=0;i<10;i++)box([X-1.32+i*.073,1.41,end-.176+.048*Math.sin(i*2)],[.095,2.8,.115],i%2?'#873c43':'#a05250','cloth',back);
    }
    if(wash||club){
      const copies=wash?3:7;
      for(let j=0;j<copies;j++){
        const X=(j-(wash?2:3))*.77-.03;
        for(let k=0;k<(wash?1:2);k++){
          const Y=k*.93;
          solid([X,Y+.461,end-.5],[.738,.922,.76],wash?'#eee7d4':k?'#83bacc':'#e79496');
          put('washer',[X,Y+.402,end-.888]);
          box([X-.114,Y+.768,end-.889],[.286,.065,.025],frame);
          box([X-.114,Y+.768,end-.903],[.177,.024,.003],light,'lamp');
        }
      }
      if(wash){
        solid([-1.22,1.02,end-.52],[3.42,.13,.89],'#bb7e59','wood');
        for(let j=0;j<3;j++){
          box([-1.95+j*.205,1.253,end-.57],[.172,.332,.155],[trim,'#ffa62c','#d76f63'][j],'paint',null,true);
          box([-1.95+j*.205,1.447,end-.57],[.093,.06,.09],white);
          box([-1.95+j*.205,1.235,end-.651],[.105,.097,.008],white);
        }
        for(let j=0;j<4;j++)box([-.51,1.15+j*.087,end-.55],[.81,.086,.47],[white,trim,'#ffaa69',white][j],'cloth',null,true);
        put('plant',[2.58,.003,end-.51]);
      }
    }else if(hotel){
      solid([2.03,.18,end-1.21],[1.81,.36,2.22],'#695042','wood');
      box([2.03,.49,end-1.21],[1.82,.264,2.24],white,'cloth',null,true);
      box([2.03,.63,end-1.82],[1.85,.055,.45],trim,'cloth');
      for(let i of [1.59,2.46])box([i,.7,end-.52],[.79,.18,.55],'#fbeedb','cloth');
      solid([.61,.32,end-.48],[.72,.64,.6],'#795443','wood');
      box([.61,.865,end-.48],[.054,.43,.054],brass,'steel');
      put('shade',[.61,1.141,end-.48],{r:.26});
      put('plant',[-2.58,.003,end-.6]);
    }else if(mill||space){
      if(space){
        for(let i=0;i<3;i++){
          const Y=[.42,2.95,3.44][i];
          box([0,Y,end-.07],[6.42,i===0?.85:.38,.32],frame,'paint',back);
          box([0,Y+.123,end-.24],[6.42,.042,.021],light,'lamp',back);
        }
        for(const X of [-3,-1.46,1.46,3])box([X,1.76,end-.077],[.215,2,.31],trim,'steel',back);
      }else for(let i=0;i<19;i++)box([0,i*.157+.121,end-.099],[5.52,.125,.068],i%2?'#6a8083':'#576970','paint',back);
      paired(s=>{
        const X=s*2.85;
        solid([X,.96,end-.76],[.53,1.92,.64],wall,'paint');
        box([X,1.37,end-1.095],[.46,.38,.04],frame);
        for(let j=0;j<4;j++)box([X,1.24+j*.076,end-1.122],[.16+.071*Math.sin(j*2),.031,.013],j%2?light:trim,'lamp');
      });
    }
    if(!space&&!hotel){
      for(let i=0;i<2;i++){
        const X=i?2.6:-2.6;
        box([X,3.29,end-1.68],[.016,.68,.016],frame,'steel');
        put('shade',[X,2.94,end-1.68],{r:.215});
      }
    }
  }
  if(track||mill||r.span){
    const length=1.56+r.span*.02;
    for(const side of [-1,1]){
      box([x,y+.012,z+side*.317],[length,.025,.076],frame,'steel');
      for(let i=0;i<length-.052;i+=.135)
        box([x-length*.5+.054+i,y+.026,z+side*.317],[.055,.004,.065],mill?'#ffcd62':'#acfff0');
    }
  }
  if(y){
    const w=1.54+r.span*.02;
    solid([x,y*.5,z],[w,y,.88],mill||space?frame:'#aa836b',mill||space?'paint':'wood');
    box([x,y*.8,z-.446],[w-.02,.024,.012],light,'lamp');
  }
  if(r.trunk){
    const X=-r.boxX*.01,Y=r.trunk*.01,Z=-1.4+r.distance*.005;
    solid([X,Y*.5,Z],[.66,Y,.48],hotel?'#9e5744':trim,'wood');
    for(let i of [-1,1]){
      box([X+i*.192,Y*.5,Z],[.045,Y+.009,.489],hotel?brass:white);
      box([X,Y*.5,Z+i*.242],[.113,.05,.009],brass,'steel');
    }
  }
  return {tour:r,objects,boxes,edges,roomWidth:6.4,roomHeight:h,end};
}
