import {strict as assert} from 'node:assert';
import {actor,crewMode,cursor,points,stages,studioRoom,tally,validThrow,missing} from './referee.mjs';

for(let seed=1;seed<=2048;seed++){
  const path=stages(seed);
  assert.equal(new Set(path.map(id=>Math.floor(id/3))).size,3);
  assert.ok(path.every(n=>n>=0&&n<30));
}
for(let count=2;count<=4;count++){
  const players=Array.from({length:count},(_,index)=>({index}));
  const room={players,log:[],mode:crewMode,seed:33};
  const cast={x:0,z:1,p:172.5,ax:14,ay:8,bx:-21,by:41,d:29,h:2};
  for(let n=0;n<count*3;n++){
    const move={...cast,n};
    const sender=actor(n,count),post=()=>studioRoom(room,sender,{type:'post',score:3000});
    assert.equal(post(),false);
    const send=(index=sender,fields={})=>studioRoom(room,index,{type:'move',move:{...move,...fields}});
    assert.equal(send(),true);
    assert.equal(send((sender+1)%count),false);
    for(const bad of [{n:n+1},{n:n-1},{p:237},{p:Infinity},{p:17.9},{ax:0.5},{by:1e7},{z:0},{x:NaN},
      {h:3},{h:true},{d:209},{bx:missing},{v:1}])assert.equal(send(sender,bad),false);
    room.log.push({move,index:sender});
    assert.equal(send(),false);
    assert.equal(post(),n+1===count*3);
  }
  assert.equal(studioRoom(room,0,{type:'post',score:3001}),false);
  room.log.length=0;
  players[count-1].out=true;
  for(let i=0;i<3*(count-1);i++){
    const n=cursor(room.log,count,[count-1]);
    const sender=actor(n,count),move={...cast,n,h:0,d:320};
    assert.notEqual(sender,count-1);
    assert.equal(studioRoom(room,sender,{type:'move',move}),true);
    room.log.push({move,index:sender});
  }
  const final=3*(200+200+65);
  assert.equal(studioRoom(room,count-1,{type:'post',score:final}),false);
  assert.equal(studioRoom(room,0,{type:'post',score:final}),true);
  const missed={...cast,n:0,h:0,ax:missing,ay:missing,bx:missing,by:missing,d:900};
  assert.ok(validThrow(missed));assert.deepEqual(points(0,missed),[0,0,0,0]);
  const team=tally([0],2,[
    {index:0,move:{...missed,ax:0,ay:0}},
    {index:1,move:{...cast,ax:700,n:1}}
  ]);
  assert.equal(team.score,1000);
  assert.deepEqual(team.table[0].owners,[0,1,1,1]);
}
console.log('PASS rotation, 2/3/4 seats, 2048 seeds, relay totals, exits, outliers and duplicate submissions');
