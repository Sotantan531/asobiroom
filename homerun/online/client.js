// Only the 1-inning match uses a relay. Scores stay in the room.
let client,opening=false;
export const duels={
  game:'homerun-impact',
  roomInvite(mode){
    const m=/^#nr=(\d{6})\.inning-duel$/.exec(location.hash);
    return mode==='inning-duel'&&m?m[1]:null;
  },
  async room(options){
    if(opening)return;
    opening=true;
    try{
      const {open}=await import('./room.js?v=stadium1228a');
      open({...options,setClient:c=>client=c},duels);
    }catch{
      const label=document.querySelector('.diamondBox>small');
      if(label)label.textContent='対戦の読み込みに失敗しました。通信を確認してもう一度お試しください。';
    }finally{opening=false}
  },
  move:move=>client?.move(move)||false,
  post:score=>client?.post(score)||false,
  roomActive:()=>!!client?.active(),
  closeRoom:()=>client?.leave()
};
