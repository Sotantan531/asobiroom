import {Batch,Skin,v,axisZ,iron,brass,bronze,medallion} from './models';
import {axisX} from '../../feature/stage/mesh';

export function wagon(tint:number,freight=false){
 const b=new Batch();
 b.box(v(0,.31),1.76,.198,1.89,0x70311a,Skin.Deck,.045);
 for(const side of [-1,1]){
   for(let j=0;j<3;j++){
     const y=.534+j*.226,z=side*(.82+j*.061);
     b.box(v(0,y,z),1.78+j*.113,.233,.146,tint,Skin.Wood,.034);
     b.box(v(z,y),.146,.233,1.78+j*.113,tint,Skin.Wood,.034);
   }
   for(const j of [0,1]){
     const e=side*(.86+j*.14),y=.413+.73*j;
     b.box(v(0,y,e),1.94+j*.28,.132,.163,brass,Skin.Steel,.034);
     b.box(v(e,y),.162,.132,1.94+j*.28,brass,Skin.Steel,.034);
   }
   for(const edge of [-1,1]){
     b.beam(v(side*.877,.331,edge*.873),v(side*.99,1.196,edge*.989),.166,.16,bronze,Skin.Steel,.034);
     b.box(v(side*.96,1.069,edge*.994),.26,.241,.22,brass,Skin.Steel,.047);
     b.ball(v(side*.953,1.073,edge*1.12),.048,.047,.051,0xffe078,Skin.Steel,6,4);
     const y=.234,z=edge*.615;
     b.rod(v(.6*side,y,z),v(.854*side,y,z),.247,iron,Skin.Steel,10);
     b.ring(v(.83*side,y,z),.198,.036,bronze,Skin.Steel,11,axisX,4);
     b.rod(v(.854*side,y,z),v(.91*side,y,z),.11,copperColor,Skin.Steel,8);
   }
 }
 b.rod(v(0,.72,1.052),v(0,.72,1.115),.296,bronze,Skin.Steel,17);
 b.ring(v(0,.72,1.13),.27,.029,brass,Skin.Steel,14,axisZ,5);
 medallion(b,v(0,.72,1.17),.249);
 if(!freight){
   b.rod(v(-.58,1.13,-.46),v(.58,1.13,-.46),.059,iron,Skin.Steel,8);
   for(const x of [-.51,.51])b.rod(v(x,.49,-.79),v(x,1.13,-.46),.048,iron,Skin.Steel,8);
 }
 return b;
}
const copperColor=0xff9d49;
