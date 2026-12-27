// Port is deliberately local to game.js. Only methods which belong to
// this client are used. No connection to the ordinary match transport.
let studio;
const port = {
  $,audio,film,view,controller,selection,reduce,
  setAim,setSpin,setPower,shoot,refresh,wake,sleep,title,playHighlight,stopHighlight,human,
  mount:()=>match(0,'9'),
  idle:()=>phase==='title'&&!coin&&!online?.active,
  get replay(){return replay;},
  get world(){return physics;},
  get shot(){return {aim:aim*180/Math.PI,power:power*100,x:spin.x*100,y:spin.y*100,lift:studio?.lift||0};},
  get theater(){return theater;},
};
const theater=new Theater(port);
