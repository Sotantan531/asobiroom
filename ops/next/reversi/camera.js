import { $, clamp } from '../table-core/records.js';

const key = 'asobiroom.dev.reversi.wood.v1';
const radians = Math.PI/180;
const lens = () => !$('camera').hidden;

export function createCamera({ viewer, study, onView, onClose }) {
  const host = $('scene');
  let pan = null, trigger = null, draft;
  const palette = $('woodChoice');
  try {
    const choice = localStorage.getItem(key);
    if (['ebony','rose'].includes(choice)) {
      palette.value = choice;
      viewer.wood(choice);
    }
  } catch {}
  palette.onchange = () => {
    viewer.wood(palette.value);
    try { localStorage.setItem(key,palette.value); } catch {}
  };
  function show() {
    const controls = { zoom:draft.zoom*100, angle:draft.yaw/radians, elevate:draft.pitch/radians };
    for (const [id,value] of Object.entries(controls)) {
      $(id).value = Math.round(value);
      $(id+'Text').textContent = Math.round(value)+(id==='zoom'?'%':'°');
    }
  }
  function apply() {
    const limit = Math.max(0,(draft.zoom-1)*.6);
    draft.x = clamp(draft.x,-limit,limit);
    draft.y = clamp(draft.y,-limit,limit);
    viewer.lens(draft);
    show();
    onView(draft.pitch>=Math.PI/2-.0001);
  }
  function close() {
    if (!lens()) return;
    pan = null;
    $('camera').hidden = true;
    delete document.body.dataset.lens;
    onClose();
    trigger?.focus({preventScroll:true});
  }
  function open(e) {
    trigger = e.currentTarget;
    if (study.active()) study.pause();
    draft = viewer.readLens();
    show();
    document.body.dataset.lens = 'open';
    $('camera').hidden = false;
    $('cameraClose').focus({preventScroll:true});
    $('camera').scrollTop = 0;
  }
  $('zoom').oninput = () => { draft.zoom = +$('zoom').value/100; apply(); };
  $('angle').oninput = () => { draft.yaw = +$('angle').value*radians; apply(); };
  $('elevate').oninput = () => { draft.pitch = +$('elevate').value*radians; apply(); };
  $('cameraReset').onclick = () => {
    draft = {zoom:1,x:0,y:0,pitch:1.224,yaw:0};
    apply();
  };
  $('cameraFlip').onclick = () => {
    draft.yaw += draft.yaw>0 ? -Math.PI : Math.PI;
    draft.x = draft.y = 0;
    apply();
  };
  $('cameraTop').onclick = () => { draft.pitch = Math.PI/2; apply(); };
  $('cameraClose').onclick = close;
  for (const id of ['viewOptions','studyCamera','cameraOpen']) $(id).onclick = open;
  for (const name of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])
    host.addEventListener(name,e=>{
      if (!lens()) return;
      e.stopImmediatePropagation();
      if (e.type==='pointerdown' && e.isPrimary && e.button===0) {
        e.preventDefault();
        host.setPointerCapture(e.pointerId);
        pan = { id:e.pointerId, x:draft.x, y:draft.y, left:e.clientX, top:e.clientY };
      } else if (pan?.id===e.pointerId) {
        if (e.type!=='pointermove') { pan=null; return; }
        draft.x=pan.x+(e.clientX-pan.left)/host.clientWidth;
        draft.y=pan.y+(e.clientY-pan.top)/host.clientHeight;
        apply();
      }
    },true);
  document.addEventListener('keydown',e=>{
    if (!lens() || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    if (e.key==='Escape') {
      e.stopImmediatePropagation();
      e.preventDefault();
      close();
      return;
    }
    if (e.target.matches('select,input') || !e.key.startsWith('Arrow')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.key==='ArrowLeft') draft.x-=.05;
    if (e.key==='ArrowRight') draft.x+=.05;
    if (e.key==='ArrowUp') draft.y-=.05;
    if (e.key==='ArrowDown') draft.y+=.05;
    apply();
  },true);
  return { active:lens, close };
}
