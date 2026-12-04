const levels={
  easy:{name:'やさしい',farSpeed:2.90,accelStart:3,accelFull:10,count:4,fog:16},
  normal:{name:'ふつう',farSpeed:3.50,accelStart:2,accelFull:8,count:6,fog:11},
  hard:{name:'むずかしい',farSpeed:4.15,accelStart:1.25,accelFull:6.5,count:8,fog:5.3}
};
const devPreview=location.hostname==='asobiroom-dev.aza106302.workers.dev';
const prefs={level:'normal',sensitivity:100,bob:1,invert:false,left:false,devRadar:false};
if(devPreview){try{prefs.devRadar=localStorage.getItem('sector01-dev-radar')==='1'}catch{}}
const radarLabel=document.querySelector('#devRadarSetting');
if(devPreview)radarLabel.hidden=false;else radarLabel.remove();
try{
 const saved=JSON.parse(localStorage.getItem('sector09-controls')||'{}');
 if(Object.hasOwn(levels,saved.level))prefs.level=saved.level;
 if(Number.isFinite(saved.sensitivity))prefs.sensitivity=Math.max(50,Math.min(180,saved.sensitivity));
 if([0,.5,1].includes(saved.bob))prefs.bob=saved.bob;
 prefs.invert=saved.invert===true;prefs.left=saved.left===true;
}catch{}
function refreshSettings(){
 const panel=document.getElementById('options');
 for(const input of panel.querySelectorAll('[name]')){
   if(input.type==='checkbox')input.checked=prefs[input.name];
   else input.value=prefs[input.name];
 }
 const level=levels[prefs.level];
 panel.querySelector('output').value=prefs.sensitivity+'%';
 panel.querySelector('.level-info').textContent='欠片 '+level.count+'個 ／ '+level.accelStart+'mから加速 ／ 最大 '+level.farSpeed.toFixed(2)+'m/s ／ 霧 '+({easy:'薄い',normal:'標準',hard:'非常に濃い'}[prefs.level]);
 document.querySelectorAll('[data-difficulty]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.difficulty===prefs.level)));
 document.getElementById('difficultyNote').textContent='欠片 '+level.count+'個 · '+level.accelStart+'mから加速 · 霧 '+({easy:'薄い',normal:'標準',hard:'非常に濃い'}[prefs.level]);
 document.body.classList.toggle('left-hand',prefs.left);
}
const options=document.getElementById('options');
options.addEventListener('input',e=>{
 const input=e.target;if(!Object.hasOwn(prefs,input.name))return;if(input.name==='devRadar'){if(devPreview){prefs.devRadar=input.checked;try{localStorage.setItem('sector01-dev-radar',prefs.devRadar?'1':'0')}catch{}}return;}
 prefs[input.name]=input.type==='checkbox'?input.checked:input.name==='level'?input.value:Number(input.value);
 refreshSettings();try{localStorage.setItem('sector09-controls',JSON.stringify(prefs))}catch{}
});
document.getElementById('settings').onclick=()=>{refreshSettings();options.showModal()};
refreshSettings();

document.querySelectorAll('[data-difficulty]').forEach(b=>b.onclick=()=>{prefs.level=b.dataset.difficulty;refreshSettings();try{localStorage.setItem('sector09-controls',JSON.stringify(prefs))}catch{}});
