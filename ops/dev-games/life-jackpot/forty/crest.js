// Draw the live timeline caption on the cabinet and the exported card.
export function crest(g, art, x, y, w) {
  g.save();
  g.translate(x, y);
  g.scale(w / 880, w / 880);
  g.drawImage(art, 0, 0, 880, 451);
  const plaque = new Path2D('M245 328 Q440 337 635 328 L621 362 635 397 Q440 389 245 397 L259 362Z');
  const fill = g.createLinearGradient(0, 328, 0, 397);
  fill.addColorStop(0, '#113891');
  fill.addColorStop(0.55, '#020947');
  fill.addColorStop(1, '#12216e');
  g.fillStyle = fill;
  g.fill(plaque);
  g.strokeStyle = '#ffce65';
  g.lineWidth = 3;
  g.stroke(plaque);
  g.textAlign = 'center';
  g.font = 'italic 900 61px "Hiragino Mincho ProN","Noto Serif CJK JP",serif';
  g.lineWidth = 7;
  g.strokeStyle = '#041133';
  g.strokeText('運命の35年', 439, 383, 337);
  g.fillStyle = '#fff1b7';
  g.fillText('運命の35年', 439, 383, 337);
  g.restore();
}
export function installCrests() {
  const image = new Image();
  image.onload = () =>
    document.querySelectorAll('canvas.crest').forEach((c) => crest(c.getContext('2d'), image, 0, 0, 880));
  image.src = './forty/art/logo.webp';
}
