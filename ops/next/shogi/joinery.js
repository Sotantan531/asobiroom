// Original engraving painted into both the GPU atlas and Canvas fallback.
// Reuse the existing grain textures, geometry and drawing resolution.
export function rim(ctx) {
  ctx.save();
  const light=ctx.createLinearGradient(-4.8,-4.8,4.8,4.8);
  light.addColorStop(0,'#fff8d2cf');
  light.addColorStop(.35,'#dfa460a0');
  light.addColorStop(.75,'#a6683694');
  light.addColorStop(1,'#f2d390ef');
  ctx.lineWidth=.026;
  ctx.strokeStyle=light;
  ctx.strokeRect(-4.79,-4.79,9.58,9.58);
  ctx.strokeStyle='#86532e9a';
  ctx.lineWidth=.011;
  ctx.strokeRect(-4.76,-4.76,9.52,9.52);
  ctx.fillStyle='#754621';
  for(const x of [-4.64,4.64])for(const z of [-4.64,4.64]){
    ctx.save();
    ctx.translate(x,z);
    for(let i=0;i<4;i++){
      ctx.rotate(Math.PI*.5);
      ctx.beginPath();
      ctx.moveTo(0,-.119);
      ctx.quadraticCurveTo(.054,-.057,0,0);
      ctx.quadraticCurveTo(-.054,-.057,0,-.119);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function bevel(ctx,tile) {
  const light=ctx.createLinearGradient(0,0,256,288);
  light.addColorStop(0,'#fff9ce8a');
  light.addColorStop(.38,'#fffadc18');
  light.addColorStop(.91,'#99512235');
  light.addColorStop(1,'#4c220b60');
  ctx.fillStyle=light;
  ctx.fillRect(0,0,256,288);
  const rand=i=>Math.sin(tile*173+i*3);
  ctx.save();
  ctx.lineWidth=1.4;
  ctx.strokeStyle='#9d602218';
  for(let n=0;n<22;n++){
    const x=n*11+rand(n)*4;
    ctx.beginPath();
    ctx.moveTo(x,0);
    ctx.bezierCurveTo(x+rand(n)*12,90,x-rand(n)*5,220,x+2,288);
    ctx.stroke();
  }
  ctx.restore();
}

export function relief(ctx,word,y) {
  ctx.save();
  ctx.fillStyle='#fff0b4';
  ctx.fillText(word,1,y+3);
  ctx.fillStyle='#481f1173';
  ctx.fillText(word,-1,y-2);
  ctx.restore();
}
