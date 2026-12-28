// Keep the audio device, the existing game and shared AsobiRoom mixer in sync.
export function presentation(edit){
  const game=(a,b)=>edit('homerun/game.js',a,b);
  const audio=(a,b)=>edit('homerun/organ.js',a,b);
  audio('const playClock =',`import {broadcast} from '../next/homerun-impact/broadcast.js';
const playClock =`);
  audio('  let context,','  let bank,context,');
  audio('        keys = ctx.createPeriodicWave(',`        bank=broadcast(ctx,organ,globalThis.AsobiRoom?.output(ctx,'effects',main)??main,options,setup);
        keys = ctx.createPeriodicWave(`);
  audio('    if (running && options.music && options.volume && !options.muted) {',`    bank.gate(running);
    if (bank.fallback && running && options.music && options.volume && !options.muted) {`);
  audio('    switch (name) {',`    const played=bank.cue(name,power,pan);
    if(played&&name==='hit'){
      tone(at,159,61,.139,.21*power,'triangle',pan);
      noise(at+.019,1200,.14,.092*power,.62,.002,-pan,450);
      return;
    }
    if(played&&name!=='hr')return;
    switch (name) {
      case 'relay':
        noise(at,790,.155,.66,.55,.002,pan,270);return;
      case 'throw':
        noise(at,620,.125,.33,.79,.024,pan,2370);return;
      case 'strikeout':
        noise(at,510,.74,.26,.66,.07,pan,1400);return;`);
  audio("      case 'hr':",`      case 'hr':
        if(played){
          tone(at,104,39,.36,.26,'triangle');
          noise(at+.08,1920,.31,.26,.7,.04,pan,510);
          return;
        }`);
  audio('    reset() {\n      gate(false);',`    phase(next){bank?.phase(next)},
    reset() {
      bank?.reset();
      gate(false);`);
  audio('      context?.close()?.catch(() => {});','      bank?.dispose();\n      context?.close()?.catch(() => {});');
  game('  state = stage.dataset.phase = next;',`  state = stage.dataset.phase = next;
  soundtrack.phase(next);`);
  game("  sound('hit', sweetHit ? 1 : 0.61, hit.x * 0.6);",`  sound('hit',sweetHit?1:clamp(flight.speed/193,.48,.89),hit.x*.6);
  flight.spark=sweetHit||rating==='JUST!';`);
  game('          f.hr = true;',`          f.hr = true;
          f.burstAt=f.age;`);
  game('    if(league.diamond)league.match.track(play,t);',`    if(league.diamond){
      league.match.track(play,t);
      for(const leg of play.throws){
        if(leg.carry)continue;
        if(t>=leg.release&&t-dt<leg.release)sound('throw',1,clamp(leg.a.x/38,-.75,.75));
        if(t>=leg.at&&t-dt<leg.at)sound('relay',leg.out?1:.74,clamp(leg.b.x/38,-.75,.75));
      }
    }`);
  game("  else if (!f.miss && !f.hr) sound('mitt', 0.67);",`  else if (!f.miss && !f.hr && !f.livePlay) sound('mitt', 0.67);
  if(league.diamond&&plate.label.includes('三振'))sound('strikeout');`);
  game("soundtrack.gate(false);sound('finish',hrs);league.finish();return;",`soundtrack.gate(false);
    const r=league.session;
    sound('finish',league.diamond?Number(r.score>r.runs[1-r.player]):hrs);
    league.finish();return;`);
}
