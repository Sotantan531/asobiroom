function scoreBowling(frames){
 if(!Array.isArray(frames)||frames.length!==10)throw Error("10フレームを入力してください。");
 for(let i=0;i<10;i++){
  const f=frames[i],bad=()=>{throw Error((i+1)+"フレーム目：倒した本数と投球数を確認してください。");};
  if(!Array.isArray(f)||!f.every(n=>Number.isInteger(n)&&n>=0&&n<=10))bad();
  const [a,b,c]=f;
  if(i<9){if(a===10?f.length!==1:f.length!==2||a+b>10)bad();}
  else if(a===10){if(f.length!==3||(b!==10&&b+c>10))bad();}
  else{if(f.length<2||a+b>10||(a+b===10?f.length!==3:f.length!==2))bad();}
 }
 const rolls=frames.flat();let offset=0,total=0;
 return frames.map((f,i)=>{const points=i===9?f.reduce((a,b)=>a+b,0):f[0]===10?10+rolls[offset+1]+rolls[offset+2]:f[0]+f[1]===10?10+rolls[offset+2]:f[0]+f[1];offset+=f.length;total+=points;return {points,total};});
}
(()=>{const form=document.querySelector('#bowling-form'),out=document.querySelector('#bowling-result'),fields=Array.from({length:10},(_,i)=>document.querySelector('#frame-'+i));const clear=()=>{for(let i=0;i<10;i++){document.querySelector('#points-'+i).textContent='—';document.querySelector('#total-'+i).textContent='—';}out.textContent='合計：—';};const calculate=()=>{clear();try{const frames=fields.map((f,i)=>{const s=f.value.trim();if(!/^\d{1,2}(?:\s+\d{1,2}){0,2}$/.test(s))throw Error((i+1)+'フレーム目：半角数字を空白で区切って入力してください。');return s.split(/\s+/).map(Number);});const result=scoreBowling(frames);result.forEach((r,i)=>{document.querySelector('#points-'+i).textContent=r.points;document.querySelector('#total-'+i).textContent=r.total;});out.textContent='合計：'+result[9].total+'点';}catch(e){out.textContent=e.message;}};form.addEventListener('submit',e=>{e.preventDefault();calculate();});form.addEventListener('input',clear);form.addEventListener('reset',clear);document.querySelector('#example-perfect').onclick=()=>{fields.forEach((f,i)=>f.value=i===9?'10 10 10':'10');calculate();};document.querySelector('#example-spare').onclick=()=>{fields.forEach((f,i)=>f.value=i===9?'5 5 5':'5 5');calculate();};})();
