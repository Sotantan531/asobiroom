// Hand-drawn filigree on the four mitres, with a single directional glint.
// This is painted once per palette change on the same texture as the rails.
export function rosette(a) {
  const foil = a.createLinearGradient(-18,-14,15,18);
  foil.addColorStop(0,'#bf7434');
  foil.addColorStop(.44,'#ffedbc');
  foil.addColorStop(.7,'#f0b452');
  foil.addColorStop(1,'#965126');
  a.fillStyle = foil;
  for (let i=0;i<4;i++) {
    a.rotate(Math.PI/2);
    a.beginPath();
    a.moveTo(0,-22);
    a.bezierCurveTo(1,-14,6,-9,0,-5);
    a.bezierCurveTo(-6,-9,-1,-14,0,-22);
    a.fill();
  }
  a.fillRect(-3,-3,6,6);
}

export function rails(a,n,unit) {
  a.save();
  const glint = a.createLinearGradient(0,0,n,n);
  glint.addColorStop(0,'#fff1a8a0');
  glint.addColorStop(.35,'#fff7bf18');
  glint.addColorStop(.81,'#fff1ae9a');
  glint.addColorStop(1,'#f8d59022');
  for (let edge=0;edge<4;edge++) {
    a.strokeStyle=glint;
    a.lineWidth=1.7;
    for (let p=1.5;p<8;p++) {
      const x=p*unit, y=.295*unit;
      a.beginPath();
      a.moveTo(x-4,y);
      a.lineTo(x+4,y);
      a.moveTo(x,y-5);
      a.lineTo(x,y+5);
      a.stroke();
    }
    a.translate(n,0);
    a.rotate(Math.PI/2);
  }
  a.restore();
}
