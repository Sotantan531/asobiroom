import {segment} from './woodwork.mjs';

export function towerBoard(files,edit){
  const path='labs/balance-tower/rules.js';
  const change=(a,b)=>edit(path,a,b);
  const region=(a,b,hash,text)=>change(segment(files,path,a,b,hash),text);
  change('export default async function create({',`import {stack,dt} from '../../next/table-labs/tower-kernel.js';
import {simulator} from '../../next/table-labs/tower-stream.js';
export default async function create({
  journal,`);
  region('    const pw =','    box(0, -0.1','977d2e307a418c0aa1d249afa21888b013a17088de83e132df7e0f860613b1e5',`    let simulation=stack(C,journal.current());
`);
  region('    let quiet =','    let height =','230b3bd061f2a24bbf7e77bac29558c6a1b56b59bfc55627369e2f6a3b513ae3',`    let collideAfter=0,hitCount=0,remainder=0,fallSound=false;
    const stream=simulator(C,contact);
    function contact(point,speed){
      if(!active||!state.started||reduced.matches||hitCount>=8||now()<collideAfter)return;
      if(speed<.72)return;
      hitCount++;collideAfter=now()+88;
      impact(point,{kind:'tap',amount:Math.min(5,Math.ceil(speed))});
    }
`);
  change('      settle = 0,','');
  region('        let alt = j %','        const o = mesh','73c76c9eb94d015bfcd1e0679b8fe502bc13b10f80a510f4bb5e5a8cced8ad3c',`        const body=simulation.bodies[blocks.length];
`);
  region("        body.addEventListener('collide'",'        hit(o, blocks.length);',
    'b67784e604612d1bc2c54630c0a068ced65733b83b523ad006b520f245ad02e8','');
  region('    let samples = null;', '    const valid =','6135ac47cbc2f334bed5242bb3a0c797dfe436a1505444c0b7ef7b13adb392fe',`    function assignBodies(){
      for(const [i,b] of blocks.entries())b.body=simulation.bodies[i];
    }
    function focus(p){
      for(const [i,b] of blocks.entries()){
        b.layer=Math.floor(p.slots[i]/3);
        wood.setColorAt(i,tone.setHex(b.tint));
      }
      wood.instanceColor.needsUpdate=true;
      placed=p.ply;
      height=.46+Math.floor((53+placed)/3)*.262;
      frameStack(height);
    }
`);
  change("      status('下から' + (blocks[i].layer + 1) + '段目　もう一度タップで抜く');",`      const current=journal.current(),risk=journal.game.risk(current,i);
      const direction=journal.game.where(current.slots[i]);
      status('下から'+direction+'　'+(journal.coaching()?risk.text:'もう一度で抜く'));
      if(journal.coaching()&&risk.med){
        wood.setColorAt(i,tone.setHex(risk.high?0xff5949:0xf9ca38));
        wood.instanceColor.needsUpdate=true;
      }`);
  region('      paused = false;\n      quiet','      lastMover =','4b6938fee23f2df1a142d9e4206971fd60f7d98456a538608a535ec02a78f0fd',`      remainder=0;fallSound=false;
`);
  change('      pw.removeBody(b.body);',`      simulation=stream.start(journal.current(),i);
      assignBodies();`);
  change('      state.busy = true;\n      settle = 0;', '      state.busy = true;');
  change('    function slide(dt) {\n      const a = transfer;\n      a.t += dt;',`    function slide() {
      const a=transfer;
      a.t=simulation.tick/120;`);
  region('        a.b.body.position.copy(a.target);','        height = a.target','4238f71f066095de8b51f7a8da61ddc5d82debd67f37536742d99dd4cff5609d','');
  change('        transfer = null;\n        settle = 0;', '        transfer = null;');
  region('    state.physics = {','    return {\n      click,','d4a665a7f3af0ff13bf42a35cefba65481d0a60ee897ad5262cf6f3bd61b6899',`    function restore(p){
      active=false;transfer=null;state.busy=false;lastMover=0;
      simulation=stack(C,p);
      assignBodies();
      focus(p);
      syncMesh();
    }
    function resolved(){
      const {action,frame}=simulation.final;
      state.busy=false;active=false;
      const next=journal.move(action,frame);
      if(!next){restore(journal.current());status('局面を復元しました。');update();return;}
      if(next.frame!==frame)restore(next);
      if(next.win!==null){
        const winner=next.win;
        end('タワー崩壊！ PLAYER '+winner+' の勝利',{
          winner,delay:reduced.matches?320:1100,note:'成功 '+(placed-1)+'本',
        });
      }else{
        const top=blocks[action[0]];
        impact(top.body.position.toArray(),{kind:'line',amount:placed%3?3:5});
        advance();
        status(placed%3?'成功！　'+placed+'本目':'一段完成！　'+placed+'本目');
      }
      update();
    }
    syncMesh();
    state.physics={
      dispose:stream.release,
      idle:()=>!active,
      tick(elapsed){
        if(!active)return;
        remainder+=elapsed*(reduced.matches?3:1);
        const ticks=Math.min(reduced.matches?18:6,Math.floor(remainder/dt));
        for(let n=0;n<ticks&&!simulation.final;n++)simulation.next();
        remainder=Math.max(0,remainder-ticks*dt);
        if(transfer)slide();
        syncMesh();
        if(simulation.collapse&&!fallSound){
          fallSound=true;
          const list=simulation.collapse.fallen.map(i=>blocks[i].body);
          impact(list[0].position.toArray(),{kind:'danger'});
          list.slice(0,5).forEach((b,i)=>wave(b.position.toArray(),'danger',i*84));
        }
        if(simulation.final)resolved();
      }
    };
`);
  change('    return {\n      click,',`    return {
      restore,
      execute([i]){move(i);},
      click,`);
  change('      lastMover = 0,','');
  change('      lastMover = state.turn;','');
  change('state.busy=false;lastMover=0;', 'state.busy=false;');
  edit('labs/table/studio.js','    Object.assign(state, {\n      initializing: true,',
    '    state.physics?.dispose?.();\n    Object.assign(state, {\n      initializing: true,');
  edit('labs/table/studio.js','    view.dispose();','    state.physics?.dispose?.();\n    view.dispose();');
}
