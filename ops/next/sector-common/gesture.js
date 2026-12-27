// Mobile browsers can suppress a click while another finger is steering
// or just after a two-finger look. Keep keyboard activation independent.
export function touchGuard(signal) {
  let released;
  document.addEventListener('pointerdown',()=>{released=null;},{capture:true,signal});
  document.addEventListener('click',event=>{
    // Compatibility clicks may be retargeted at the modal's return
    // control, so check the touch at document capture, not at the button.
    if(!released||!event.detail||event.timeStamp-released.timeStamp>650||
       Math.hypot(event.clientX-released.clientX,event.clientY-released.clientY)>4)return;
    released=null;
    event.preventDefault();event.stopImmediatePropagation();
  },{capture:true,signal});
  return event=>{released=event;};
}
export function fastTouch(button,signal,protect) {
  const held=new Set();
  button.addEventListener('pointerdown',event=>{
    if(button.disabled||event.pointerType!=='touch'||event.button!==0)return;
    event.preventDefault();
    held.add(event.pointerId);
    button.setPointerCapture(event.pointerId);
  },{signal});
  // Wait for release, otherwise the same finger can tap the return
  // button in an inspector opened exactly under the previous action.
  button.addEventListener('pointerup',event=>{
    if(!held.delete(event.pointerId)||button.disabled)return;
    event.preventDefault();
    protect(event);
    button.click();
  },{signal});
  for(const type of ['pointercancel','lostpointercapture'])
    button.addEventListener(type,event=>held.delete(event.pointerId),{signal});
}
