// Loaded by verify.py instead of game.js on a network-isolated test page.
import { createExperience } from './interface/experience.js';
import { buildMap } from './world/map.js';

const events = [];
const make = (level = 'normal') => ({
  visited:new Set(['nave','entry']),fragments:new Set(),
  level, outcome:null, killer:null, found:0, area:'大聖堂', objective:'封印の欠片を集める',
  hint:'西の回廊にまだ調べていない扉がある。', time:0, exploration:0, records:new Set(),
  stamina:1, dashCount:0, dashWait:0, fast:false, focus:null,
  player:{x:0,y:0,z:14,yaw:0,pitch:0,room:'nave',material:'stone'},
  hunters:[0,1,2].map(id => ({id,x:id*3,y:0,z:10,material:'stone',speed:0,frozen:true})),
  sites:[
    {id:'a',type:'record',x:1,y:1,z:15,label:'石に刻まれた名',text:'同じ門を何度もくぐったはずだ。'},
    {id:'b',type:'bell',x:-17,y:5,z:-15}, {id:'c',type:'altar',x:0,y:1,z:-13},
  ],
});
let s = make();
const ux = createExperience({
  map:buildMap(),
  sync:() => events.push('sync'),
  look:(dx,dy) => events.push(['look',dx,dy]),
  start() { s = make(ux.prefs.level); ux.show('intro',s); },
  act(key) { if (key==='run') s.dashCount++; events.push([key,ux.input.use]); },
  skip:() => ux.show('play',s), pause:() => ux.show('paused',s),
  resume:() => ux.show('play',s), home:() => ux.show('menu'), leave:() => events.push('leave'),
  change:(key,value) => events.push(['change',key,value]),
  async ranks(level) {
    events.push(['ranks',level]);
    if (level==='easy') throw Error('test error');
    if (level==='hard') return [];
    return [{name:'石工',seconds:570},{name:'<img onerror=invalid>',seconds:524.2}];
  },
  organ:{x:0,y:9.2,z:22.2}, blocked:() => false,
});
const show = name => ux.show(name,s);
function set(values) { Object.assign(s,values); ux.update(s); }
function finish(win) {
  s.time = 322.6;
  s.records.add('a');
  s.exploration = win ? 100 : 72;
  s.found = win ? 5 : 3;
  s.outcome = win ? 'escape' : 'caught';
  s.killer = win ? null : s.hunters[0];
  show(s.outcome);
  if (win) ux.event('exitDoor',null,s);
  show('end');
}
function event(name,data) { ux.event(name,data,s); }
function expose() { return s; }
window.test = {ux,events,play:() => show('play'),show,set,event,finish,expose};
ux.progress(.9);
show('menu');
