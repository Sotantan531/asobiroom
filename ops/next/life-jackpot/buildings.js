// Original miniature scenery. Coordinates are local to each building.
const pi=Math.PI;
const white='#ffefd9',slate='#304663',nut='#733f32',sun='#fbd77c',sea='#315d78';
export function buildings(k,night){
  const {box,cone,disc,stone,prism,place}=k;
  const glass=night?'!#ffba52':'#347c88';
  function home(wall,roof,floors=1,shop=false){
    const height=.62*floors;
    box('#7a685d',0,.055,0,1.07,.11,.88);
    box(wall,0,.075+height/2,0,1,height,.8);
    for(let i=1;i<floors;i++)box(white,0,.07+i*.62,0,1.04,.036,.835);
    box('#543937',0,height+.091,0,1.14,.07,.945);
    prism(roof,0,height+.123,0,.96,.33,1.19,pi/2);
    box(slate,-.33,height+.34,-.08,.15,.37,.17);
    box(nut,-.33,height+.52,-.08,.19,.06,.205);
    for(let row=0;row<floors;row++){
      const y=.425+row*.62;
      for(const x of [-.31,0,.31]){
        if(x===0&&row===0){
          box(nut,0,.303,.413,.195,.44,.052);
          box(glass,0,.402,.444,.105,.15,.016);
          box(sun,.052,.255,.449,.03,.027,.019);
          continue;
        }
        box(white,x,y,.41,.213,.263,.032);
        box(glass,x,y,.435,.178,.219,.02);
        box(wall,x,y,.452,.023,.219,.015);
        box(white,x,y-.142,.432,.27,.035,.083);
        if(row)box(glass,x,y,-.405,.19,.215,.027);
      }
      for(const d of [-1,1]){
        for(const z of [-.185,.185]){
          box(white,d*.505,y,z,.028,.26,.196);
          box(glass,d*.525,y,z,.02,.218,.156);
        }
      }
    }
    if(shop){
      for(let i=-4;i<=4;i++){
        const stripe=i%2===0?roof:white;
        box(stripe,i*.118,.59,.587,.118,.035,.38,0,0,.27);
        box(stripe,i*.118,.5,.764,.118,.10,.03);
      }
      for(const x of [-.35,.35])box(nut,x,.155,.57,.24,.2,.14);
      for(const sx of [-1,1])for(let i=0;i<3;i++)stone(i%2?sun:'#f48046',sx*.35+i*.064-.064,.28,.57,.082,.082,.079);
    }
    box('#b99870',0,.056,.53,.28,.102,.244);
  }
  function tower(power){
    const active=power>=4;
    disc('#74614b',0,.07,0,.57,.14);
    disc(white,0,.17,0,.49,.11);
    const colors=[white,'#d74539',white,'#d74539',white];
    colors.forEach((color,i)=>cone(color,0,.395+i*.36,0,.446-.04*(i+1),.446-.04*i,.366,24));
    const steel='#2a4660';
    box(nut,0,.385,.411,.19,.358,.066);
    box(sun,.053,.375,.455,.038,.034,.03);
    for(let i=0;i<3;i++){
      const angle=i*2.1+.34;
      place(0,0,0,angle,1,()=>{
        box(steel,0,.83+i*.41,.37-i*.049,.15,.232,.048);
        box(glass,0,.833+i*.41,.401-i*.049,.1,.183,.017);
      });
    }
    disc(steel,0,2.043,0,.423,.102,24);
    disc(white,0,2.12,0,.398,.061,24);
    for(let i=0;i<14;i++)place(0,0,0,i*pi/7,1,()=>{
      box(steel,0,2.228,.378,.018,.18,.018);
      box(steel,0,2.314,.373,.194,.019,.018);
    });
    disc(steel,0,2.22,0,.245,.176);
    disc(active?'!#ffdd86':night?'!#70b5d6':'#6a9ead',0,2.474,0,.2,.358,12);
    for(let i=0;i<6;i++)place(0,0,0,i*pi/3,1,()=>box(steel,0,2.495,.195,.027,.392,.027));
    disc(steel,0,2.659,0,.29,.064);
    cone('#cb4039',0,2.796,0,.035,.279,.218,12);
    disc(sun,0,2.984,0,.02,.22);
    stone('!#fff1ba',0,3.11,0,.087,.087,.087);
  }
  function pine(size=1,season=0){
    const top=season?['#bd622b','#ce8b32','#f6bf6d']:['#217456','#259357','#6fba68'];
    disc('#77452b',0,size*.19,0,.056*size,.37*size,6);
    for(let i=0;i<3;i++)cone(top[i],0,size*(.41+i*.207),0,0,(.29-i*.044)*size,.54*size,7);
  }
  function blossom(kind=0){
    const leaves=[['#cc6472','#f49f9a','#ffbeb3'],['#53762c','#91b634','#b6cc57'],['#c1642e','#ef8f3f','#ffbd5b']][kind];
    box(nut,0,.27,0,.082,.58,.082);
    box(nut,-.09,.416,0,.048,.272,.048,0,.634);
    for(const [i,[x,z]] of [[.15,.04],[-.12,-.064],[0,.064]].entries())
      stone(leaves[i],x,.59+i*.086,z,.46,.404,.44,.74*i);
  }
  function person(shirt,hair,hat=false){
    for(const d of [-1,1])box(slate,d*.035,.075,0,.051,.15,.065);
    cone(shirt,0,.208,0,.066,.085,.17,9);
    for(const d of [-1,1])box(shirt,d*.075,.214,0,.042,.112,.045,0,d*.29);
    stone('#f3bd8b',0,.343,0,.17,.17,.16);
    stone(hair,0,.385,-.02,.183,.133,.183);
    if(hat){
      disc(white,0,.421,.015,.106,.036,10);
      disc(sun,0,.456,0,.084,.064,10);
    }
  }
  function cat(){
    stone('#e1a14c',0,.071,0,.177,.146,.295);
    stone('#f6b168',0,.186,.076,.211,.178,.168);
    for(const d of [-1,1]){
      cone('#bf683c',.058*d,.284,.065,0,.036,.082,5);
      box(slate,d*.038,.196,.158,.021,.024,.02);
    }
    box('#f8cd80',0,.143,-.16,.033,.221,.042,0,0,-.29);
  }
  function tram(){
    const green='#10655d',red='#d75628';
    box(slate,0,.101,0,1.38,.107,.382);
    box(green,0,.25,0,1.38,.233,.42);
    box(white,0,.456,0,1.354,.242,.42);
    box('#4f686b',0,.587,0,1.405,.055,.46);
    box('#e8bb71',0,.652,0,.461,.088,.298);
    for(let i=-3;i<=3;i++)box(glass,.188*i,.45,0,.146,.157,.44);
    for(const d of [-1,1]){
      box(glass,d*.677,.45,0,.012,.17,.325);
      disc(slate,d*.437,.089,0,.087,.492,12,0,0,pi/2);
      for(const z of [-1,1])box(d>0?'!#ffe490':red,d*.694,.252,z*.113,.038,.071,.071);
    }
    box(sun,0,.322,0,1.39,.026,.433);
  }
  function ferry(){
    box('#912d23',0,.017,0,1.26,.206,.426);
    box(white,0,.148,0,1.39,.119,.479);
    box(nut,0,.229,0,1.427,.044,.481);
    box(white,-.075,.371,0,.75,.26,.372);
    for(let i=-2;i<=2;i++)box(glass,i*.143-.075,.405,0,.104,.12,.39);
    box(sea,-.055,.516,0,.881,.072,.432);
    disc('#da5141',-.237,.656,0,.081,.246);
    disc(slate,-.237,.768,0,.087,.057);
    disc(nut,.138,.679,0,.018,.242,8);
    box(sun,.211,.751,0,.155,.092,.021);
    for(const x of [-.561,.48])disc(slate,x,.123,0,.071,.481,10,0,0,pi/2);
  }
  return {home,tower,pine,blossom,person,cat,tram,ferry};
}
