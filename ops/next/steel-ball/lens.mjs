// Ordinary mode keeps the original merged cabinet. Allocate a second
// static shell with a movable cup only while the foundry is open.
export function lens(change){
  const wood=change('works.js'),plan=change('drafting.js');
  wood('function base(T, mat) {','function base(T, mat, motor) {');
  wood('  cup(goalZ, goalR, goalTop, mat.blue, mat.mint, false);',
    '  if(!motor)cup(goalZ, goalR, goalTop, mat.blue, mat.mint, false);');
  wood('  cup(-0.24, 0.2, 0.88, mat.red, mat.pink, true);',`  cup(-0.24, 0.2, 0.88, mat.red, mat.pink, true);
  if(motor){
    const table=pack();
    cup(goalZ,goalR,goalTop,mat.blue,mat.mint,false);
    motor.holder=pack();
    table.add(motor.holder);
    return table;
  }`);
  wood('  function frame(yaw, angle, close) {',`  let press=null;
  function mount(rig){
    const old=mat.enamel.map,metal=mat.ball.color.clone();
    const top=new T.CanvasTexture(rig.top);
    top.colorSpace=T.SRGBColorSpace;
    top.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    const body=base(T,mat,rig);
    machine.visible=false;
    mat.enamel.map=top;
    rig.texture=top;
    press=rig;
    scene.add(body,rig.group);
    return ()=>{
      scene.remove(body,rig.group);
      body.traverse(o=>{if(o.isMesh)o.geometry.dispose()});
      mat.enamel.map=old;
      mat.ball.color.copy(metal);
      mat.ball.emissive.set(0);mat.ball.emissiveIntensity=1;
      machine.visible=true;top.dispose();
      press=null;rig.texture=rig.holder=null;prior='';
    };
  }
  function frame(yaw,angle,close){
    const follow=press?.follow;`);
  wood("    const key = yaw + ' ' + angle + ' ' + close;",
    "    const key = yaw+' '+angle+' '+close+(follow?' '+follow.join(' '):'');");
  wood('    v.set(0, 0.28, goalZ).project(camera);',
    '    if(follow)v.fromArray(follow).project(camera);else v.set(0,0.28,goalZ).project(camera);');
  wood('    const cy = Math.hypot(x, z - goalZ) < goalR ? 0.052 : 0.004;',`    const pos=press?.at;
    if(press){
      press.holder.position.set(pos.x,0,pos.z-goalZ);
      mat.ball.color.set(press.tint);
      mat.ball.emissive.set(0xff5622);
      mat.ball.emissiveIntensity=press.heat;
    }
    const cy=Math.hypot(x-(pos?.x??0),z-(pos?.z??goalZ))<goalR ? .052 : .004;`);
  wood('  return { size, draw, project, planeX, handle, dispose };',
    '  return {size,draw,project,planeX,handle,dispose,mount,gl:true};');

  plan('  const top = lacquer();','  const top=lacquer();\n  let press=null;\n  function mount(next){press=next;return ()=>{press=null}}');
  plan('    const target = project(0, goalTop, goalZ);',
    '    const target = press?.follow ? project(...press.follow) : project(0,goalTop,goalZ);');
  plan('    c.drawImage(top, 0, 0, 1.8, 4.05);','    c.drawImage(press?.top||top,0,0,1.8,4.05);');
  plan('  function cup(z, h, r, palette) {\n    const [x, y] = project(0, h, z),\n      [u, v] = project(0, 0.02, z);',
    `  function cup(z,h,r,palette,dx=0){
    const [x,y]=project(dx,h,z),
      [u,v]=project(dx,.02,z);`);
  plan('        \'#d6e8ea\',',"        press?.tint||'#d6e8ea',");
  plan('        \'#bedaef\',',"        press?.heat>.18?'#ffb455':'#bedaef',");
  plan('    cup(goalZ, goalTop, goalR, blue);',`    press?.flat(c,project);
    cup(press?.at.z??goalZ,goalTop,goalR,blue,press?.at.x??0);`);
  plan('      dish(project(0, 0.37, goalZ), 0.306, null,', '      dish(project(press?.at.x??0,.37,press?.at.z??goalZ),.306,null,');
  plan('  return {\n    size,','  return {\n    mount,gl:false,\n    size,');
}
