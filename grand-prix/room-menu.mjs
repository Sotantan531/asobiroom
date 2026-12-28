import { championship, events } from './rules.mjs';
import { courseOK } from './room-protocol.mjs';
import { mountBook } from './course-book.mjs';
import { el, button, cover } from './venue.mjs';

// An online roster uses aliases. Only event IDs, never the name of a local
// preset or a previous tournament, are sent to the room.
export function customize(target,initial=[],allowLuck=false){
  target.className='net-course';
  target.innerHTML=`
    <div class="pair">
      <label>コース<select class="count"><option value="2">短時間・2種目</option>
        <option value="3">通常・3種目</option><option value="5">長時間・5種目</option></select></label>
      <label class="tick"><input type="checkbox" class="random">抽選で決める</label>
    </div>
    <label class="tick"><input type="checkbox" class="lottery">お年玉ガチャも候補に含める</label>
    <div class="options"></div>
    <div class="shelf"></div>`;
  const count=target.querySelector('.count'),random=target.querySelector('.random');
  const options=target.querySelector('.options'),luck=target.querySelector('.lottery');
  count.value=String(initial.length||2);
  luck.checked=allowLuck||initial.some(id=>events[id].luck);
  let draft=initial.slice();
  function build(){
    const pool=Object.keys(events).filter(id=>luck.checked||!events[id].luck);
    options.replaceChildren();
    if(random.checked){
      options.append(el('small',pool.length+'種目の中から、重複なしで抽選します。'));
      return;
    }
    for(let i=0;i<+count.value;i++){
      const select=el('select'),row=el('label','','pick');
      for(const id of pool)select.add(new Option(events[id].title,id));
      select.value=pool.includes(draft[i])?draft[i]:pool[i%pool.length];
      const preview=el('div','','net-preview');
      function paint(){
        const id=draft[i]=select.value;
        const img=cover(id);
        img.alt='';
        preview.replaceChildren(img);
        row.title=events[id].rules;
      }
      select.onchange=paint;
      paint();
      row.append(el('span','0'+(i+1)),select,preview);
      options.append(row);
    }
  }
  count.onchange=random.onchange=luck.onchange=build;
  build();
  function selected(){
    return random.checked?championship(+count.value,luck.checked):draft.slice(0,+count.value);
  }
  mountBook(target.querySelector('.shelf'),selected,course=>{
    draft=course.slice();
    count.value=String(course.length);
    random.checked=false;
    luck.checked=course.some(id=>events[id].luck);
    build();
  });
  return ()=>({course:selected(),luck:luck.checked});
}

export function nextSeason(data,send,status){
  const again=el('details','','new-season');
  again.append(el('summary','同じメンバーで再戦'));
  const form=el('div');
  const choice=customize(form,data.course,data.luck);
  const team=el('input');
  team.type='checkbox';team.checked=data.team;
  if(data.limit===4){
    const mode=el('label','','tick');
    mode.append(team,'チーム戦（P1とP3、P2とP4）');
    again.append(mode);
  }
  again.append(form,button('再戦の準備へ',()=>{
    const menu=choice();
    if(courseOK(menu.course))send({type:'rematch',match:data.game.seed,team:team.checked,...menu});
    else status('異なる種目を2つ以上選んでください。');
  },'primary'));
  return again;
}

export function entry(port,code,notify,goHome){
  const menu=el('div','','room-lobby');
  menu.innerHTML=`
    <div class="lobby-title">
      <h2>オンラインロビー</h2>
      <small>DEVにログインした仲間とだけ遊べる非公開ルームです。選手は2〜4人、観戦は4人まで。途中で選手を交代できます。</small>
    </div>
    <div class="lock">
      <label>合言葉を決めて集合
        <input id="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8"
          aria-describedby="pinTip" placeholder="暗証番号　4〜8桁の数字">
      </label>
      <small id="pinTip">作る人も招待された人も同じ数字を入力。本物のパスワードは使わないでください。</small>
    </div>
    <details id="createRoom">
      <summary>新しいルームを作る</summary>
      <label>対戦形式<select id="capacity">
        <option value="2">2人・個人戦</option><option value="3">3人・個人戦</option>
        <option value="4">4人・個人戦</option><option value="team">4人・チーム戦（P1とP3、P2とP4）</option>
      </select></label>
      <div id="course"></div>
      <div class="row"><button id="openRoom" class="primary">作成する</button></div>
    </details>
    <div class="join-panel">
      <h3>ルームに参加</h3>
      <label>ルーム番号<input id="roomNumber" pattern="[0-9]{6}" maxlength="6" inputmode="numeric" autocomplete="off" placeholder="6桁の数字"></label>
      <label class="tick"><input id="watchRoom" type="checkbox">観戦席から見る</label>
      <div class="row"><button id="joinRoom" class="primary">参加する</button></div>
    </div>
    <div class="net-note">
      <small>各選手の持ち時間は4分。ゲーム中の時間計測は端末に依存します。公式記録やXPへの加算はありません。操作が15分間途絶えると解散します。</small>
    </div>`;
  const $=id=>menu.querySelector('#'+id);
  const numeric=/^\d{6}$/.test(code);
  $('roomNumber').value=numeric?code:'';
  $('createRoom').open=!numeric;
  const choice=customize($('course'));
  function enter(create){
    const pin=$('pin').value,number=$('roomNumber').value;
    if(!/^\d{4,8}$/.test(pin)){
      $('pin').focus();notify('暗証番号は数字4〜8桁です。');return;
    }
    if(!create&&!/^\d{6}$/.test(number)){
      $('roomNumber').focus();notify('ルーム番号は数字6桁です。');return;
    }
    const plan=create?choice():null;
    if(create&&!courseOK(plan.course)){notify('異なる種目を2つ以上選んでください。');return;}
    if(port.code===number&&!create){
      port.resume();return;
    }
    if(port.code&&!confirm('入室すると、このタブからルーム '+port.code+' へは復帰できなくなります。続けますか？'))return;
    const team=$('capacity').value==='team';
    port.enter(create?'new':number,create?
      {type:'create',pin,team,limit:team?4:+$('capacity').value,...plan}:
      {type:'join',pin,watch:$('watchRoom').checked});
    $('pin').value='';
  }
  $('joinRoom').onclick=()=>enter(false);
  $('openRoom').onclick=()=>enter(true);
  if(port.code){
    const restore=button('ルーム '+port.code+' に復帰',()=>port.resume());
    restore.id='resumeRoom';
    menu.prepend(restore);
  }
  menu.querySelector('.net-note').append(button('端末内の大会に戻る',goHome,'subtle'));
  return menu;
}
