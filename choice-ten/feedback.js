/* One burst per verdict. Use the same audio clock as the game's synth.
   The 300 ms landing accent coincides with the stamp on the selected tile. */
function createRushFeedback(context, enabled) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Set();
  let bus;
  function resetSound() {
    if (!bus) return;
    const old = bus;
    bus = null;
    old.gain.setTargetAtTime(0, old.context.currentTime, .009);
    setTimeout(() => old.disconnect(), 80);
  }
  function note(midi, delay, duration, volume, bend=0, shape='sine') {
    const ctx = context();
    if (!enabled() || !ctx || ctx.state==='closed' || document.hidden) return;
    if (!bus) {
      bus = ctx.createGain();
      bus.connect((globalThis.AsobiRoom?.output(ctx, 'effects') ?? ctx.destination));
    }
    const at = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    const hz = 440 * 2 ** ((midi-69)/12);
    o.type = shape;
    o.frequency.setValueAtTime(hz,at);
    if (bend) o.frequency.exponentialRampToValueAtTime(hz * 2 ** (bend/12),at+duration);
    g.gain.setValueAtTime(.001,at);
    g.gain.exponentialRampToValueAtTime(volume,at+.007);
    g.gain.exponentialRampToValueAtTime(.001,at+duration);
    o.connect(g).connect(bus);
    o.start(at);
    o.stop(at+duration+.01);
  }
  function animate(el,frames,duration,delay=0,remove=false) {
    if (reduced.matches || !el.animate) { if (remove) el.remove(); return; }
    const a = el.animate(frames,{duration,delay,easing:'cubic-bezier(.2,.8,.3,1)',fill:'backwards'});
    active.add(a);
    a.oncancel = a.onfinish = () => {
      if (remove) el.remove();
      active.delete(a);
    };
  }
  function reset() {
    for (const a of active) a.cancel();
    active.clear();
    resetSound();
  }
  function choose(el,i) {
    note(62 + i%5,0,.075,.046,6);
    animate(el,[{opacity:.55,transform:'translateY(5px)'},{opacity:1,transform:'none'}],160);
  }
  function lock(el,ms) {
    // Three quieter contacts fill the judgement interval without disclosing the answer.
    [0,.36,.68].forEach((f,i)=>note(57+i*5,f*ms/1000,.085,.045+i*.008,-7,'triangle'));
    animate(el,[{transform:'scale(.94)'},{transform:'scale(1)'}],180);
  }
  function light(source, tile) {
    if (reduced.matches) return;
    const from=source.getBoundingClientRect(), to=tile.getBoundingClientRect();
    const x=from.x+from.width/2-7.5, y=from.y+from.height/2-7.5;
    const dx=to.x+to.width/2-7.5, dy=to.y+to.height/2-7.5;
    for (let i=0;i<4;i++) {
      const bolt=document.createElement('i');
      bolt.className='bolt';
      bolt.setAttribute('aria-hidden','true');
      document.body.append(bolt);
      const k=1-i*.22;
      animate(bolt,[
        {transform:'translate('+x+'px,'+y+'px) scale('+k+')',opacity:0},
        {transform:'translate('+(x+dx)*.5+'px,'+(y-28)+'px) scale('+k+')',opacity:k,offset:.32},
        {transform:'translate('+dx+'px,'+dy+'px) scale(.24)',opacity:0}
      ],300,i*24,true);
    }
  }
  function score(source, tile, count, won, urgent) {
    const step = [0,2,3,7,9,12,14,15,19,21][count-1];
    const root = (urgent ? 62 : 57) + step;
    note(root+12,0,.28,.105);
    note(root+19,.07,.26,.062);
    note(root,.30,.4,.082,0,'triangle');
    note(root+12,.30,.38,.052);
    light(source,tile);
    animate(tile,[{transform:'scale(.9)'},{transform:'scale(1.1)',offset:.43},{transform:'none'}],340,280);
    if (!won) return;
    [69,72,76,81,84].forEach((n,i)=>note(n,.45+i*.085,.53,.072));
    Array.from(tile.parentNode.children).forEach((item,i)=>{
      animate(item,[{transform:'none'},{transform:'translateY(-8px)',background:'#82ffda',color:'#113547'},{transform:'none'}],390,430+i*43);
    });
  }
  function miss() {
    note(54,0,.26,.103,-5,'triangle');
    note(45,.155,.46,.09,-3);
  }
  return {reset,resetSound,choose,lock,score,miss};
}
