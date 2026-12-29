// Keep CSP strict on DEV and leave a retry path if a module fails to load.
window.addEventListener('error',event=>{
  if(event.target?.id==='gameEntry')document.getElementById('lost')?.showModal();
},true);
document.getElementById('reloadGame').addEventListener('click',()=>location.reload());
