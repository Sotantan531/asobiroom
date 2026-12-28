import {arsenal,randomFor,int} from './mound.js?v=stadium1228a';
import {settingsFor} from '../../homerun/atbat.js?v=stadium1228a';
import {touch} from './running.js?v=stadium1228a';
import {swingOK} from './battery.js?v=stadium1228a';

export const mode='inning-duel';
export const zone=(col,row)=>({x:(col-2)*.275,y:1.025+(2-row)*.298});
// Coordinates travel as integral millimetres. A previous saved turn may
// contain just the coarse row and column, in which case use its old centre.
const precise=m=>int(m.px,-730,730)&&int(m.py,310,1740);
export const legal=m=>int(m?.kind,0,6)&&int(m.col,0,4)&&int(m.row,0,4)&&int(m.target,0,4)
  &&((m.px===undefined&&m.py===undefined)||precise(m))&&int(m.shift,0,1)&&int(m.speed,arsenal[m.kind][1],arsenal[m.kind][2]);
function advance(mask,d){
  const moved=((mask<<1)|1)<<(d-1);
  return [moved&7,(moved>>3).toString(2).split('1').length-1];
}
export class Innings{
  constructor(seed,length=3,player=0,duel=null){
    Object.assign(this,{seed,length,player,duel,name:'diamond',park:0,wind:{x:0,z:0},rate:1,unit:'点',
      limit:0,half:0,runs:[0,0],hits:[0,0],lines:[[0],[]],order:[0,0],rows:[],done:false,
      inning:{runners:0,strikes:0,balls:0,outs:0}});
  }
  get side(){return this.half%2}
  get attack(){return this.side===this.player}
  get score(){return this.runs[this.player]}
  get caption(){return (1+(this.half>>1))+'回'+(this.side?'裏':'表')}
  get detail(){return [this.caption+'　'+this.runs.join(' − ')]}
  ability(strong){return settingsFor('A','A',strong)}
  pitch(n){
    const {kind,col,row,speed}=this.offer;
    const spot=precise(this.offer)?{x:this.offer.px/1000,y:this.offer.py/1000}:zone(col,row);
    return {kind,speed,...spot,flutter:randomFor(this.seed,n+99)()*6.28};
  }
  computerPitch(){
    const rng=randomFor(this.seed,this.rows.length+1);
    const kind=Math.floor(rng()*7),[,lo,hi]=arsenal[kind];
    let col=1+Math.floor(rng()*3),row=1+Math.floor(rng()*3);
    if(rng()<(this.inning.balls===3?.14:this.inning.strikes===2?.42:.26)){
      if(rng()<.5)col=rng()<.5?0:4;else row=rng()<.5?0:4;
    }
    return {kind,col,row,speed:Math.round(lo+(hi-lo)*rng()),target:0,shift:0};
  }
  computerBat(){
    const rng=randomFor(this.seed,21000+this.rows.length),p=this.pitch(this.rows.length);
    const strike=Math.abs(p.x)<.45&&p.y>=.5&&p.y<=1.55;
    const chase=strike?(this.inning.strikes>=2?.98:.82):.24;
    if(rng()>chase)return {play:0};
    const [,lo,hi,bx,by]=arsenal[p.kind];
    const movement=Math.hypot(bx,by)+(p.kind===6?.7:0);
    const err=.155+.081*movement+.04*(p.speed-lo)/(hi-lo);
    const x=p.x+err*(rng()+rng()-1)*1.62;
    const y=p.y-.034+err*(rng()+rng()-1)*1.44;
    const time=(rng()+rng()-1)*(1100+350*movement)+(p.speed-139)*3;
    return {play:1,x:Math.round(1e4*x),y:Math.round(1e4*y),t:Math.round(time),h:1,heavy:+(rng()<.46)};
  }
  take(row,pitch,play){
    const u=this.inning,s=this.side;
    const old=this.caption;
    let end=false,scored=0;
    if(row.foul){
      u.strikes=Math.min(2,u.strikes+1);
    }else if(row.miss){
      if(row.timing===null&&!pitch.inZone){
        row.label='ボール';
        if(++u.balls===4){
          row.label='フォアボール';end=true;
          if(u.runners===7)scored=1;
          u.runners=(u.runners|(u.runners+1))&7;
        }
      }else{
        row.label=row.timing===null?'見逃しストライク':'空振り';
        if(++u.strikes===3){
          row.label=row.timing===null?'見逃し三振':'空振り三振';end=true;u.outs++;
        }
      }
    }else{
      end=true;
      if(play){
        u.outs+=play.outs;
        // A third out tagging a runner taking an extra base is a time
        // play. Preserve earlier runs, never a run on a third force out.
        const last=play.throws.at(-1);
        const cutoff=u.outs<3?Infinity:last?.out&&last.tag?last.at+last.tag:0;
        u.runners=0;
        for(const r of play.runs){
          if(r.out)continue;
          if(r.end===4){
            if(touch(r)<cutoff)scored++;
          }else u.runners|=1<<(r.end-1);
        }
        if(play.verdict.bases)this.hits[s]++;
      }else if(row.bases){
        [u.runners,scored]=advance(u.runners,row.bases);
        this.hits[s]++;
      }else u.outs++;
    }
    if(end){
      this.order[s]=(this.order[s]+1)%9;u.balls=u.strikes=0;
    }
    const last=(this.half>>1)+1>=this.length;
    if(last&&s&&this.runs[1]+scored>this.runs[0]&&row.bases!==4)scored=this.runs[0]-this.runs[1]+1;
    this.runs[s]+=scored;
    this.lines[s][this.half>>1]+=scored;
    if(scored)row.label+='　+'+scored+'点';
    if(last&&s&&this.runs[1]>this.runs[0]){
      this.done=true;row.label+='　サヨナラ';
    }else if(u.outs>=3){
      if(last&&(s||this.runs[1]>this.runs[0]))this.done=true;
      else{
        this.half++;this.lines[this.side].push(0);
        u.outs=u.runners=0;row.label+=' ・ チェンジ';
      }
    }
    row.half=old;
    this.rows.push(row);
    row.state=this.checkpoint();
  }
  checkpoint(){
    const {runners,balls,strikes,outs}=this.inning;
    return {a:this.runs[0],b:this.runs[1],c:this.hits[0],d:this.hits[1],i:this.half,
      o:outs,r:runners,s:strikes,w:balls,end:+this.done,bat:this.order[0]*10+this.order[1]};
  }
  restore(n,m){
    this.runs=[m.a,m.b];this.hits=[m.c,m.d];this.half=m.i;this.done=!!m.end;
    this.lines=[[m.a],m.i?[m.b]:[]];this.order=[Math.floor(m.bat/10),m.bat%10];
    this.inning={runners:m.r,balls:m.w,strikes:m.s,outs:m.o};
    this.rows.length=n;
  }
}

// The room keeps the last 80 inputs. Each pair of matching receipts is
// a complete one-inning scoreboard checkpoint, including the batting order.
const fields={a:999,b:999,c:999,d:999,i:1,o:3,r:7,s:2,w:3,end:1,bat:88};
const valid=m=>Object.entries(fields).every(([k,max])=>int(m[k],0,max))&&m.bat%10<9;
export class Rival{
  constructor(api,seat,update){
    this.api=api;this.index=seat.index;this.update=update;
    this.count=0;this.log=[];this.sent=new Set();this.side=0;
    this.key='asobiroom:next:inning:'+seat.seed+'-'+seat.turn+'-'+seat.index;
    this.resuming=!!seat.resumed;
  }
  get attack(){return this.side===this.index}
  row(n=this.count){return this.log[n]??(this.log[n]={ack:[]})}
  receive({index,move:m}){
    if(this.conflict||!int(index,0,1)||!int(m?.n,0,20000)||m.n<this.count)return;
    const row=this.row(m.n);
    if(m.k===3&&valid(m)&&(row.swing||this.resuming)&&!row.ack[index]){
      row.ack[index]=m;
      const [a,b]=row.ack;
      if(a&&b){
        if(Object.keys(fields).some(k=>a[k]!==b[k]))this.conflict=true;
        else{this.count=m.n+1;this.side=a.i;this.latest=a;this.resuming=false}
      }
    }else if(m.n!==this.count)return;
    else if(m.k===1&&index!==this.side&&!row.pitch&&legal(m))row.pitch=m;
    else if(m.k===2&&index===this.side&&row.pitch&&!row.swing&&swingOK(m))row.swing=m;
    else return;
    this.update();
  }
  send(m){
    const k=3*m.n+m.k;
    if(this.sent.has(k)||this.conflict)return false;
    this.sent.add(k);this.api.move(m);return true;
  }
  serve(p){return !this.attack&&legal(p)&&!this.row().pitch&&this.send({...p,k:1,n:this.count})}
  swing(m){
    if(this.attack&&m.n===this.count&&swingOK(m)&&!this.row().swing){
      try{sessionStorage.setItem(this.key,JSON.stringify(m))}catch{}
      this.send(m);
    }
  }
  restorePending(){
    try{
      const m=JSON.parse(sessionStorage.getItem(this.key));
      if(m?.n===this.count&&m.k===2&&swingOK(m)&&!this.row().swing)return this.send(m);
    }catch{}
    return false;
  }
  verdict(n,row){
    const result=this.log[n];
    if(result?.swing&&!result.ack[this.index]&&n===this.count)this.send({k:3,n,...row.state});
  }
}
