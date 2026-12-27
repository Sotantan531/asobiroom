// Keep the network client, QR renderer and lobby off the offline play path.
export function mount(game,driver){
  let api,loading;
  const invite=/^#table=(\d{6})(\.watch)?$/.exec(location.hash);
  async function open(view='lobby'){
    if(api){api.open(view);return;}
    if(loading)return;
    if(!driver.available()){
      driver.notice?.('今の対局が終わってから対局室に入れます。');
      return;
    }
    loading=true;
    try{
      const {session}=await import('./session.js');
      api=session(game,driver,invite?{code:invite[1],watch:!!invite[2]}:null);
      api.open(view);
    }catch{
      const message='対局室を読み込めませんでした。通信を確認してもう一度お試しください。';
      if(driver.notice)driver.notice(message);else alert(message);
    }finally{loading=false;}
  }
  if(invite)queueMicrotask(()=>open());
  return {
    open,attached:()=>!!api?.attached(),canAct:()=>!!api?.canAct(),
    submit:q=>!!api?.submit(q),context:()=>api?.context(),
    name:i=>api?.context()?.name(i)||'',
    resign:()=>open('resign'),leave:()=>open('leave')
  };
}
