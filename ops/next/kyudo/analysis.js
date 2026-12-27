// Render measured impact coordinates in metres and the original continuous
// solution, not a spline through the target. Contact truncates the arc.
const cm = m => (100 * m).toFixed(1) + ' cm';
const stamps = ['一','二','三','四'];
function line(ctx,x,y,xx,yy,colour='#b8c5c2',w=1) {
  ctx.beginPath();ctx.strokeStyle=colour;ctx.lineWidth=w;
  ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.stroke();
}
function dot(ctx,x,y,r,fill,stroke) {
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
  ctx.fillStyle=fill;ctx.fill();
  if (stroke) {ctx.strokeStyle=stroke;ctx.lineWidth=1.2;ctx.stroke();}
}
function paper(canvas) {
  const c=canvas.getContext('2d');
  c.setTransform(2,0,0,2,0,0);
  c.fillStyle='#f8f5eb';
  c.fillRect(0,0,400,288);
  c.font='bold 13px system-ui';
  return c;
}
const colours=['#d24725','#0a755f','#8e5189','#3947ab'];
const plotted = r => !r.ground && !r.fault && Number.isFinite(r.x) && Number.isFinite(r.y);
function face(c, shot, x, y, s) {
  const r=shot.radius||.18;
  const strip=(radius,color)=>dot(c,x,y,radius*s,color);
  dot(c,x,y,s*r,'#fffef7','#72695e');
  if(shot.target==='enteki') {
    for (const [i,hex] of ['#252f37','#4691bb','#d34632','#f3c84b'].entries()) strip([.4,.3,.2,.1][i],hex);
  } else if(shot.target==='small'||shot.target==='star') {
    strip(shot.target==='small'?.04:.06,'#202d31');
  } else if (['standard','entekiKasumi'].includes(shot.target)) {
    let radius=r;
    (shot.target==='standard'?[.033,.03,.015,.03,.036]:[.09,.08,.04,.08,.1]).forEach((width,i)=>{
      strip(radius,i%2?'#fffef7':'#263336');
      radius-=width;
    });
    strip(radius,'#fffef7');
  }
}
export function board(canvas,list,idx,ghost) {
  const c=paper(canvas),shot=list[idx],cx=200,cy=144;
  const zone = Math.max(.12,shot.radius||.18);
  const relevant = list.filter(r=>r.target===shot.target && plotted(r));
  const radius=Math.max(zone*1.15,...relevant.map(r=>Math.min(Math.hypot(r.x,r.y)*1.11,zone*8)));
  const s=128/radius;
  face(c,shot,cx,cy,s);
  c.setLineDash([4,4]);
  line(c,cx,0,cx,288,'#9d9484');
  line(c,20,cy,380,cy,'#9d9484');
  c.setLineDash([]);
  c.textAlign='left';c.fillStyle='#234144';
  c.fillText('正面',13,21);
  const mark=(r,i,shadow)=>{
    if (r.target!==shot.target || !plotted(r)) return;
    const x=cx+s*r.x, y=cy-s*r.y;
    if(x<12||x>388||y<12||y>276) {
      if(i===idx && !shadow) {
        c.textAlign='right';c.fillStyle='#9d3725';c.fillText('表示範囲外',388,22);
      }
      return;
    }
    if(shadow) {
      line(c,x-5,y-5,x+5,y+5,'#ad8b46',3);
      line(c,x+5,y-5,x-5,y+5,'#ad8b46',3);
    } else {
      if(i===idx) dot(c,x,y,15,'#f7cc64','#2a2a26');
      dot(c,x,y,11,colours[i%4],'white');
      c.fillStyle='white';c.textAlign='center';
      c.fillText(i<4?stamps[i]:String(i+1),x,y+4.5);
    }
  };
  ghost?.forEach((r,i)=>mark(r,i,true));
  list.forEach((r,i)=>{if(i!==idx)mark(r,i,false);});
  mark(shot,idx,false);
  const step=zone>=.4?.2:.1;
  line(c,12,259,12+step*s,259,'#243e40',2.5);
  c.textAlign='left';c.fillStyle='#243e40';c.fillText(Math.round(step*100)+' cm',12,278);
}
export function curve(canvas,list,idx,ratio,axis,flightAt) {
  const c=paper(canvas);
  const shot=list[idx], a=shot.trajectory;
  if(!a) {c.textAlign='center';c.fillStyle='#305651';c.fillText('この射には飛翔記録がありません',200,144);return;}
  const t=Math.min(1,Math.max(0,ratio));
  const ground=axis==='height';
  const lines=list.map((r,i)=>({r,i})).filter(({r})=>r.trajectory && r.target===shot.target);
  const sample = (r,dt)=>{
    const s = r.trajectory;
    const p = flightAt(s,dt*s.contactTime);
    return [s.origin.z-p.z,ground?p.y:p.x-s.origin.x];
  };
  const points=lines.map(({r,i})=>({i,set:Array.from({length:81},(_,n)=>sample(r,n/80))}));
  const maxX=Math.max(1,...points.map(l=>l.set.at(-1)[0]));
  const maxY=Math.max(ground?2:.1,...points.map(l=>Math.max(...l.set.map(p=>Math.abs(p[1])))))*1.16;
  const x=v=>42+v*318/maxX,y=v=>ground?249-202*v/maxY:148-100*v/maxY;
  c.fillStyle='#325454';c.textAlign='center';
  for(let i=0;i<=4;i++) {
    const d=maxX*i/4;
    line(c,x(d),40,x(d),252);
    line(c,42,48+i*50,372,48+i*50);
    c.fillText(d.toFixed(1),x(d),269);
  }
  c.fillText('m',393,269);
  c.textAlign='left';
  c.fillText((ground?'側面・高さ':'上面・離れからの横移動')+'　'+(a.contactTime*t).toFixed(2)+' 秒',13,23);
  c.textAlign='right';
  c.fillText(maxY.toFixed(2)+'m',389,23);
  c.fillText(ground?'0m':'左',34,249);
  c.fillText(ground?'↑':'右',32,50);
  line(c,42,y(0),375,y(0),'#82908a',1.6);
  for(const {i,set} of points) {
    c.beginPath();
    for(const [k,p] of set.entries()) c[k?'lineTo':'moveTo'](x(p[0]),y(p[1]));
    c.strokeStyle=i===idx?colours[i%4]:'#b0a895';c.lineWidth=i===idx?2.8:1.25;
    c.stroke();
  }
  const current=sample(shot,t);
  dot(c,x(current[0]),y(current[1]),6.5,colours[idx%4],'white');
}
export function insight(list, shot) {
  if (shot.fault) return '失です。弓を起こす、横へ開く、斜め下へ引く動作を一つずつ区切ってみましょう。';
  if (!shot.trajectory) return 'この射では矢を放っていません。持ち時間と動作を確認しましょう。';
  if (shot.ground) return '的まで届く前に接地。充実が満ちるまで待ち、離れで狙いを下げないように。';
  const cluster = list.filter(r=>r.target===shot.target && plotted(r));
  if (shot.charge<85) return '充実がまだ '+Math.round(shot.charge)+'%。引分けをゆっくり終え、会で力をためましょう。';
  const avg = key => cluster.reduce((n,r)=>n+r[key],0)/cluster.length;
  const dx=avg('x'),dy=avg('y');
  const spread=Math.sqrt(cluster.reduce((n,r)=>n+(r.x-dx)**2+(r.y-dy)**2,0)/cluster.length);
  const entry=cluster.length>1?'同じ的の'+cluster.length+'射が平均から '+cm(spread)+' 散らばりました。':'';
  if(cluster.length>=2 && spread>(shot.radius||.18)*.76) {
    const varied = Math.max(...cluster.map(s=>s.wind))-Math.min(...cluster.map(s=>s.wind))>1.1;
    return entry+(varied?'離れの横風と矢所の左右を比べ、同じ風で再度試しましょう。':'一点の矢所に合わせすぎず、会の長さをそろえてみましょう。');
  }
  if(Math.hypot(dx,dy)>(shot.radius||.18)*.28) {
    const side=Math.abs(dx)>Math.abs(dy)?(dx<0?'右':'左'):(dy>0?'下':'上');
    return entry+'矢所の中心が的心から '+cm(Math.hypot(dx,dy))+'。同じ風なら少し'+side+'へ。';
  }
  return entry+(shot.perfect?'会心の離れ。次の射でも会の長さを再現してみましょう。':'狙いは中央付近。会は3〜9秒を目安に、充実を満たして離してみましょう。');
}
