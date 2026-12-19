/* Facet cuts, inclusions and obstacles are drawn once at board resolution.
   The pieces themselves are never cached or mutated. */
const crystalArt = (() => {
  const palette = ['#ff558b', '#51c8ff', '#a6eb57', '#ffbf51', '#bb8cff', '#3ce6c2'];
  const dark = ['#a7084e', '#1b57c4', '#24833e', '#ce5920', '#6330bf', '#007879'];
  const cuts = [
    [[0,-41],[36,-1],[0,41],[-36,-1]],
    [[-19,-34],[19,-34],[38,0],[19,34],[-19,34],[-38,0]],
    [[0,-40],[38,-11],[23,33],[-23,33],[-38,-11]],
    [[-15,-36],[15,-36],[36,-15],[36,15],[15,36],[-15,36],[-36,15],[-36,-15]],
    [[-24,-35],[24,-35],[35,-24],[35,24],[24,35],[-24,35],[-35,24],[-35,-24]],
    [[0,-40],[38,26],[28,34],[-28,34],[-38,26]]
  ];
  const cache = new Map();
  function polygon(c, vertices, color, stroke, width = 1.3) {
    c.beginPath();
    vertices.forEach(([x,y], i) => i ? c.lineTo(x,y) : c.moveTo(x,y));
    c.closePath();
    c.fillStyle = color;
    c.fill();
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  }
  function facet(c, i) {
    const base = cuts[i];
    const top = base.map(([x,y]) => [x*.6, y*.6 - 1.5]);
    const grad = c.createLinearGradient(-16,-36,16,36);
    grad.addColorStop(0, '#f9ffff');
    grad.addColorStop(.29, palette[i]);
    grad.addColorStop(1, dark[i]);
    c.lineJoin = 'round';
    c.shadowColor = '#03021ecc';
    c.shadowOffsetY = 4;
    c.shadowBlur = 5;
    polygon(c, base, grad, dark[i], 3);
    c.shadowBlur = c.shadowOffsetY = 0;
    base.forEach(([x,y], k) => {
      const j = (k+1) % base.length;
      polygon(c, [base[k], base[j], top[j]], y < 0 ? '#ffffff60' : '#fff4');
      polygon(c, [base[k], top[k], top[j]], x > 0 ? '#15032b50' : '#ffffff1a');
    });
    const core = c.createLinearGradient(3,-24,3,20);
    core.addColorStop(0, '#ffffff87');
    core.addColorStop(.58, palette[i]);
    core.addColorStop(1, '#ffffff21');
    polygon(c, top, core, '#fff6');
    polygon(c, base, 'transparent', '#ffffff9e', 1.6);
    c.save();
    c.translate(-11,-15);
    c.rotate(-.6);
    c.fillStyle='#ffffffe6';
    c.beginPath(); c.ellipse(0,0,6.6,2.8,0,0,Math.PI*2); c.fill();
    c.restore();
  }
  function sprite(key, paint) {
    if (!cache.has(key)) {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 128;
      const c = tile.getContext('2d');
      c.setTransform(1.28,0,0,1.28,64,64);
      paint(c);
      cache.set(key, tile);
    }
    return cache.get(key);
  }
  function rock(c, cracked) {
    const shape = [[-36,-21],[-16,-39],[23,-35],[40,0],[25,36],[-25,36],[-40,8]];
    polygon(c, shape, '#687998', '#b9c6df', 2);
    polygon(c, shape.slice(0,3).concat([[10,-11],[-27,-3]]), '#aebbcc');
    polygon(c, shape.slice(3,6).concat([[9,13]]), '#43506b');
    polygon(c, [[26,-17],[36,1],[27,12],[16,8]], '#8499b6');
    if (cracked) polygon(c, [[-17,-39],[11,-9],[-7,9],[8,36],[-18,8],[1,-11]], '#1d2536');
  }
  function chest(c) {
    c.fillStyle='#7b3d1b'; c.strokeStyle='#ffdd8d'; c.lineWidth=4;
    c.beginPath(); c.roundRect(-34,-24,68,54,7); c.fill(); c.stroke();
    c.fillStyle='#e89032'; c.fillRect(-30,-20,60,13);
    c.fillStyle='#ffc34c'; c.fillRect(-35,-6,70,7);
    c.fillRect(-23,-23,5,53); c.fillRect(18,-23,5,53);
    c.fillStyle='#fff1a6'; c.fillRect(-10,-9,20,20);
    c.fillStyle='#91451b'; c.fillRect(-3,-4,6,9);
  }
  function slime(c) {
    c.fillStyle='#9de951'; c.strokeStyle='#d9ff84'; c.lineWidth=2;
    c.beginPath(); c.moveTo(-37,19); c.bezierCurveTo(-39,-12,-13,-16,-8,-38);
    c.bezierCurveTo(7,-18,39,-12,37,19); c.bezierCurveTo(31,38,-31,38,-37,19);
    c.fill(); c.stroke();
    c.fillStyle='#234635';
    for (const x of [-12,12]) { c.beginPath(); c.ellipse(x,5,4,8,0,0,7); c.fill(); }
    c.fillStyle='#f2ffbf'; c.beginPath(); c.ellipse(-14,-12,7,3,-.6,0,7); c.fill();
  }
  function frozen(c, thick) {
    c.beginPath(); c.roundRect(-43,-43,86,86,11);
    c.fillStyle='#a3e6ff55'; c.fill(); c.strokeStyle='#cef5ffeb'; c.lineWidth=thick ? 4 : 2; c.stroke();
    polygon(c,[[-42,-34],[-38,-42],[11,-42],[-42,-7]],'#f3ffff85');
    polygon(c,[[40,5],[40,34],[34,40],[-6,40]],'#f3ffff66');
    if (thick) {
      c.fillStyle='#1763a1';
      c.fillRect(18,18,24,24);
      c.fillStyle='white'; c.fillRect(24,23,4,14); c.fillRect(32,23,4,14);
    }
  }
  function chains(c) {
    for (const a of [-.73, .73]) {
      c.save(); c.rotate(a);
      for (let k=-2;k<=2;k++) {
        c.beginPath(); c.ellipse(k*17,0,13,6,0,0,7);
        c.strokeStyle='#17203a'; c.lineWidth=7; c.stroke();
        c.strokeStyle=k%2 ? '#b6bdd7' : '#f7f7ff'; c.lineWidth=3.7; c.stroke();
      }
      c.restore();
    }
  }
  function jewel(c, p, x, y, s, t) {
    c.save();
    c.translate(x,y);
    const tile = (k,fn) => c.drawImage(sprite(k,fn), -s/2,-s/2,s,s);
    if (p.stone) tile('rock'+p.stone, a=>rock(a,p.stone===1));
    else if (p.treasure) tile('chest',chest);
    else if (p.slime) {
      c.scale(1,1+Math.sin(t*.004+x)*.045);
      tile('slime',slime);
    } else if (p.special === 'rainbow') {
      c.rotate(t*.00072);
      tile('rainbow',a=>{
        const g = a.createConicGradient(0,0,0);
        [...palette,palette[0]].forEach((col,k)=>g.addColorStop(k/6,col));
        a.beginPath(); a.arc(0,0,36,0,7); a.fillStyle=g; a.fill();
        a.lineWidth=3; a.strokeStyle='#fff'; a.stroke();
        a.fillStyle='#fffc'; a.beginPath(); a.ellipse(-10,-15,13,6,-.5,0,7); a.fill();
      });
    } else {
      tile(p.c, a=>facet(a,p.c));
      if (p.special) {
        c.shadowColor='#151b36'; c.shadowBlur=4;
        c.fillStyle='white'; c.font='900 '+s*.43+'px sans-serif'; c.textAlign='center'; c.textBaseline='middle';
        c.fillText(p.special==='big'?'✹':p.axis==='h'?'↔':'↕',0,1); c.shadowBlur=0;
      }
      if (p.ice) tile('ice'+p.ice, a=>frozen(a,p.ice===2));
      if (p.chain) tile('chains',chains);
      if (p.timer!==undefined) {
        c.beginPath(); c.arc(s*.23,-s*.23,s*.19,0,7);
        c.fillStyle=p.timer<=3?'#ce174f':'#17203c'; c.fill(); c.strokeStyle='#fff'; c.lineWidth=2; c.stroke();
        c.fillStyle='white'; c.font='800 '+s*.23+'px sans-serif'; c.textAlign='center'; c.textBaseline='middle';
        c.fillText(p.timer,s*.23,-s*.23);
      }
    }
    c.restore();
  }
  return {palette, jewel};
})();
