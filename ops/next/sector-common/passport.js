import {grant,has} from './records.js';

// Permanent v1 positions, independent of the display order and device.
// This is a local collection code, never accepted as a score, identity,
// proof of rank, or a credential. No dates, URLs or arbitrary keys.
export const entries=Object.freeze([
  'clear.01','clear.02','clear.03','clear.04','clear.11',
  '01.wax','01.log','01.tape','01.lone','01.broadcast','01.still',
  '02.log','02.receiver','02.morning','02.silent',
  '03.roll','03.name','03.reel','03.usual','03.erase','03.voice','03.mother',
  '04.specimen','04.cable','04.records','04.dark','04.block','04.return','04.chapel',
  '11.bell','11.frost','11.palm','11.pipe','11.twin','11.ashes','11.echo','11.reply',
  '00.relay','00.ending','00.voice',
]);
const symbols='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function check(code) {
  let sum=731;
  for(const c of code)sum=(sum*37+symbols.indexOf(c))%1021;
  return symbols[sum>>5]+symbols[sum&31];
}
export function encode(contains=has) {
  let s='';
  for(let i=0;i<40;i+=5){
    let flags=0;
    for(let j=0;j<5;j++)if(contains(entries[i+j]))flags|=1<<j;
    s+=symbols[flags];
  }
  return 'S1-'+s.slice(0,4)+'-'+s.slice(4)+'-'+check(s);
}
export function decode(input) {
  if(typeof input!=='string'||input.length>40)return null;
  const raw=input.normalize('NFKC').toUpperCase().replace(/[\s-]/g,'');
  if(!/^S1[0123456789ABCDEFGHJKMNPQRSTVWXYZ]{10}$/.test(raw))return null;
  const code=raw.slice(2,10);
  if(check(code)!==raw.slice(10))return null;
  return entries.filter((v,i)=>symbols.indexOf(code[Math.floor(i/5)])&(1<<(i%5)));
}
export function merge(input) {
  const keys=decode(input);
  if(!keys)throw TypeError('資料コードの形式が異なります');
  return keys.filter(id=>grant(id,true)).length;
}

export function passport(body,add,reload) {
  const panel=add('details','',body,'passport');
  add('summary','隔離区画11や別の端末と資料を持ち寄る',panel);
  add('p','11の開発版は保存場所が別です。こちらの資料コードをコピーし、もう一方の事件簿に入力すると、未回収の資料と脱出印だけを追加できます。',panel);
  add('p','含まれるのはこのシリーズの収集状況だけです。名前や得点、取得日時は含みません。サーバーには送信しません。',panel);
  const send=add('div','',panel,'portable');
  const source=add('input','',send);
  source.value=encode();source.readOnly=true;
  source.setAttribute('aria-label','現在の資料コード');
  const button=add('button','コピー',send);
  const announce=add('p','',panel,'copy');
  announce.setAttribute('role','status');
  button.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(source.value);
      announce.textContent='資料コードをコピーしました。';
    }catch{
      source.focus();source.select();source.setSelectionRange(0,source.value.length);
      announce.textContent='選択中のコードを長押し、または端末のコピー操作で控えてください。';
    }
  };
  const receive=add('div','',panel,'portable');
  const entry=add('input','',receive);
  entry.setAttribute('aria-label','受け取った資料コード');
  entry.maxLength=40;entry.autocomplete='off';entry.spellcheck=false;
  entry.placeholder='相手側の資料コード';
  const submit=add('button','追加する',receive);
  submit.disabled=true;
  const info=add('p','',panel,'copy');
  info.setAttribute('role','status');
  function preview() {
    submit.disabled=true;
    if(!entry.value.trim()){info.textContent='';return;}
    const list=decode(entry.value);
    if(!list){
      info.textContent='資料コードの文字と桁数をご確認ください。';
      return;
    }
    const fresh=list.filter(key=>!has(key));
    if(!fresh.length){
      info.textContent='追加できる資料・脱出印はありません。';
      return;
    }
    const clears=fresh.filter(v=>v.startsWith('clear.')).map(v=>v.slice(6));
    info.textContent='追加する資料　'+(fresh.length-clears.length)+'件　／　脱出印　'+(clears.join('・')||'なし');
    submit.disabled=false;
  }
  entry.addEventListener('input',preview);
  submit.onclick=()=>{
    if(!decode(entry.value)){preview();return;}
    const count=merge(entry.value);
    if(count>0)reload('資料・脱出印を'+count+'件追加しました。');
    else preview();
  };
}
