export function studio(change){
  const art=change('art.js');
  const family='"Noto Sans JP","Noto Sans CJK JP","Hiragino Sans",system-ui,sans-serif';
  art('800 37px "Noto Sans JP",sans-serif', '800 37px '+family);
  art('"Arial Black","DejaVu Sans","Noto Sans JP",sans-serif', '"Arial Black","DejaVu Sans",'+family);
  const coins=change('mint.js');
  coins("import { stride }", "import {engraved} from '../../next/medal-pusher/engraving.js';\nimport { stride }");
  coins('  return { sync, feeds };',`  function strike(id){
    for(const [i,map] of imprints.entries()){
      map.image=engraved(id,i===1);map.needsUpdate=true;
    }
    relief.image=engraved(id,false,true);relief.needsUpdate=true;
  }
  return {sync,feeds,strike};`);
  const stage=change('studio.js');
  stage('import { cabinet }',`import {attractions,train} from '../../next/medal-pusher/attractions.js';
import {feeder} from '../../next/medal-pusher/feeder.js';
import {vantage} from '../../next/medal-pusher/lens.js';
import { cabinet }`);
  stage('      if (wheel) {\n        screenWheel(m, f);', `      if (wheel && mirror.parentElement.hidden) screenWheel(c,f);
      else if (wheel) {
        screenWheel(m, f);`);
  stage('  const m = mirror.getContext',`  const park=attractions(T,scene),magazine=feeder(T,cab.move,coins.feeds[0]);
  let coat='original',tier=0,inspect=null,showTime=0;
  const m = mirror.getContext`);
  stage("  const narrow = matchMedia",`  const skyline=silhouette.concat([[-2.96,5.21,-4.6],[2.96,5.21,-4.6]]);
  const narrow = matchMedia`);
  // Three r170 floors its drawing buffer but rounds the viewport. Adaptive
  // fractional DPR can therefore send the outer row beyond the framebuffer.
  stage("    renderer.setDrawingBufferSize(w, h, dpr);",`    renderer.setDrawingBufferSize(w, h, dpr);
    if(Math.round(w*dpr)!==canvas.width||Math.round(h*dpr)!==canvas.height)
      renderer.setViewport(0,0,canvas.width/dpr,canvas.height/dpr);`);
  stage("    if (view !== prevView) {",`    if(inspect){
      const {x,y,z,d,elev,yaw,span}=vantage(inspect,camera.aspect,train(showTime));
      camera.position.set(x+Math.sin(yaw)*d*Math.cos(elev),y+Math.sin(elev)*d,
        z+d*Math.cos(yaw)*Math.cos(elev));
      camera.lookAt(x,y,z);camera.updateMatrixWorld(true);
      camera.fov=360*Math.atan(span)/Math.PI;
      camera.updateProjectionMatrix();
      priorAspect=0;prevView=-2;return;
    }
    if (view !== prevView) {`);
  stage("for (const p of silhouette)", "for (const p of tier>=3?skyline:silhouette)");
  stage("    look(view, time, kick);",`    showTime=reduced?0:inspect?.time??time;
    park(showTime,tier);
    const focus=magazine(frame.parade);
    if(force && view!==prevView)prevView=-2;
    look(view, time, kick);`);
  stage("    refreshLCD(frame, time, force);",`    if(!inspect)refreshLCD(frame,time,force);
    else{mirror.hidden=true;prevWheel=null}`);
  stage("shine[i] > time ? 0xfff297 : 0xff3958", "shine[i] > time ? 0xfff297 : focus===i ? 0x68ffff : 0xff3958");
  stage("    dispose,\n    checker",`    dispose,
    dress(n,id,detail){
      if(coat!==id){coins.strike(id);coat=id}
      if(tier!==n)priorAspect=0;
      tier=n;inspect=detail;
    },
    checker`);
  stage("      if (o.geometry) geo.add(o.geometry);",`      if (o.isInstancedMesh) o.dispose();
      if (o.geometry) geo.add(o.geometry);`);
}
