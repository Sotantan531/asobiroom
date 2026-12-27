import {panel,el,button} from './sheet.js';

let busy=false;
const formats=[
  ['video/webm;codecs=vp9','webm'],['video/webm;codecs=vp8','webm'],
  ['video/webm','webm'],['video/mp4','mp4']
];
export async function open(options,api) {
  if(busy) return;
  const {canvas,label,start,end}=options;
  const duration=Math.max(800,Math.min(12000,Math.round(options.duration)||6000));
  let stream, recorder, meter, timer;
  const fail=()=>panel('映像を保存できませんでした').log.textContent='このブラウザでの録画に失敗しました。ゲーム内でもう一度再生できます。';
  if(!canvas?.captureStream || !window.MediaRecorder) {fail();return;}
  const type=formats.find(([mime])=>MediaRecorder.isTypeSupported(mime));
  if(!type) {fail();return;}
  const [mimeType,ext]=type;
  const chunks=[];
  let aborted=false;
  const close=()=>{
    clearTimeout(timer);
    document.removeEventListener('visibilitychange',cancel);
    window.removeEventListener('pagehide',cancel);
    meter?.remove();
    stream?.getTracks().forEach(t=>t.stop());
    busy=false;
    end?.();
  };
  const cancel=event=>{
    if(!document.hidden && event?.type==='visibilitychange') return;
    aborted=true;
    if(recorder?.state==='recording') recorder.stop();
  };
  try {
    busy=true;
    stream=canvas.captureStream(30);
    recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:4200000});
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    recorder.onerror=()=>{aborted=true;fail();};
    recorder.onstop=()=>{
      close();
      if(aborted) return;
      if(!chunks.length) {fail();return;}
      const blob=new Blob(chunks,{type:'video/'+ext});
      const file=new File([blob],'Asobiroom-'+api.game+'-'+Date.now()+'.'+ext,{type:blob.type});
      const url=URL.createObjectURL(blob);
      const {body,dlg,log}=panel(label||'ハイライト','REPLAY  /  ゲーム映像');
      const preview=el('video',null,body);
      preview.controls=true;
      preview.muted=true;
      preview.playsInline=true;
      preview.src=url;
      preview.onerror=()=>{log.textContent='この端末ではプレビューできません。';};
      dlg.addEventListener('close',()=>{
        preview.pause();preview.removeAttribute('src');preview.load();
        URL.revokeObjectURL(url);
      },{once:true});
      el('small','ゲーム画面のみ・無音　'+ext.toUpperCase()+'　'+(file.size/1048576).toFixed(1)+' MB',body);
      const row=el('div',null,body,'row');
      const save=el('a','動画を保存',row,'primary');
      save.href=url;save.download=file.name;
      if(navigator.canShare?.({files:[file]})) {
        button(row,'動画を共有',async()=>{
          try{await navigator.share({files:[file],title:label||'Asobiroom'});}
          catch(e){if(e.name!=='AbortError')log.textContent='保存したファイルから共有してください。';}
        });
      }
    };
    meter=el('div',null,document.body);
    meter.setAttribute('role','status');
    meter.style.cssText='position:fixed;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);pointer-events:none;background:#621121eb;color:white;padding:5px 12px;border-radius:18px;font:600 13px system-ui;z-index:2147483647';
    meter.textContent='● 映像を作成中';
    document.addEventListener('visibilitychange',cancel);
    window.addEventListener('pagehide',cancel);
    recorder.start(500);
    start?.();
    timer=setTimeout(()=>{if(recorder.state==='recording')recorder.stop();},duration);
  } catch {
    aborted=true;
    if(recorder?.state==='recording')recorder.stop();
    else close();
    fail();
  }
}
