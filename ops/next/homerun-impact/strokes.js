// QA helper. Loaded by Playwright only. Use DOM labels and ring positions
// to drive the same pointer/keyboard handlers as a player. No score, clock
// or private game state is modified. The timestamp is an input that occurs
// between rendering ticks. Use the browser clock separately for real time.
(() => {
  if(window.checkStrokes)return;
  const $=id=>document.getElementById(id);
  const audit=window.checkStrokes={on:false,deltas:[],cursor:0,aim:.27,shift:0,records:[],skip:true};
  let sent=false,raf=0;
  const original=requestAnimationFrame.bind(window);
  window.requestAnimationFrame=fn=>original(t=>{raf=t;fn(t)});
  const watch=()=>{
    const stage=$('stage');
    const take=()=>{
      if(!audit.on)return;
      if(stage.dataset.phase==='replay'&&audit.skip){$('skipReplay').click();return}
      if(stage.dataset.phase!=='pitch'){sent=false;return}
      if(sent||$('target').hidden||$('cursor').hidden)return;
      const target=$('target').style,marker=$('cursor').style;
      const scale=parseFloat(marker.width)/.68;
      const mark=Math.min(46,Math.max(16,scale*.175));
      const travel=Math.min(98,Math.max(42,scale*.48));
      const u=(parseFloat(target.width)-mark)/travel;
      const speed=Number($('pitchLabel').textContent.match(/(\d+) km/)[1]);
      const duration=18.44/(speed/3.6)*(stage.dataset.night?1.041:1);
      const rate=stage.dataset.night==='lab'?Number($('nightStat').textContent.match(/\d+/)[0])/100:1;
      const shift=audit.deltas[audit.cursor]??audit.shift;
      const offset=(u*duration+shift)/rate;
      if(offset>.045)return;
      sent=true;
      const now=raf+1000*Math.max(-.11,offset);
      const radius=parseFloat($('cursor').querySelector('i').style.width)/scale/2;
      const dx=(parseFloat(target.left)-parseFloat(marker.left))/scale;
      const dy=(parseFloat(target.top)-parseFloat(marker.top))/scale+radius*(audit.aims?.[audit.cursor]??audit.aim);
      const result={idx:audit.cursor++,speed,dx,dy,scale,rate,shift,offset};
      audit.records.push(result);
      function event(type,x,y,t){
        const e=new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:773,pointerType:'touch',
          isPrimary:true,button:0,buttons:type==='pointerup'?0:1,clientX:x,clientY:y});
        Object.defineProperty(e,'timeStamp',{value:t});
        $('field').dispatchEvent(e);
      }
      const x=innerWidth*.5,y=innerHeight*.53;
      event('pointerdown',x,y,now-18);
      event('pointermove',x+dx*scale/1.35,y+dy*scale/1.35,now-4);
      event('pointerup',x+dx*scale/1.35,y+dy*scale/1.35,now);
    };
    new MutationObserver(take).observe(stage,{attributes:true,subtree:true,attributeFilter:['style','data-phase']});
  };
  if(document.readyState==='loading')addEventListener('DOMContentLoaded',watch);else watch();
})();
