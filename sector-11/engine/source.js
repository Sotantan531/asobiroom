// A level's materials are immutable. Retain the downloaded WebPs, not
// both a full second set of texels and its mipmapped GPU copy. Decoding
// from the blobs also works after the connection or session has expired.
export function sourceBank(pool,mobile=false){
  const blobs=pool.own(new Map(),cache=>cache.clear());
  const layers=[];
  async function bitmap(name){
    pool.check();
    if(!blobs.has(name)){
      const res=await fetch(new URL('../surfaces/'+(mobile?'handheld/':'')+name+'.webp',import.meta.url),{signal:pool.signal});
      if(!res.ok)throw Error(name+' '+res.status);
      const blob=await res.blob();
      pool.check();
      blobs.set(name,blob);
    }
    const blob=blobs.get(name);
    if(typeof createImageBitmap==='function')return createImageBitmap(blob);
    const url=URL.createObjectURL(blob),img=new Image();
    img.src=url;
    try { await img.decode(); } finally { URL.revokeObjectURL(url); }
    return img;
  }
  // Hold no closure over the first decoded buffer. The renderer finishes
  // texImage/texSubImage and mip generation before calling onUpdate.
  function track(texture,read){
    const bytes=texture.isDataArrayTexture||texture.isData3DTexture;
    const info={texture,read,bytes,decoded:true};
    layers.push(info);
    texture.onUpdate=()=>{
      if(!info.decoded)return;
      if(bytes)texture.image.data=null;
      else{
        const old=texture.image;
        texture.image={width:old.width,height:old.height};
        old.close?.();
      }
      info.decoded=false;
    };
    return pool.own(texture,t=>{
      t.onUpdate=null;
      t.dispose();
      if(!bytes)t.image?.close?.();
    });
  }
  async function rebuild(){
    for(const entry of layers){
      pool.check();
      if(entry.decoded)continue;
      const data=await entry.read();
      if(pool.signal.aborted){data.close?.();pool.check();}
      if(entry.bytes)entry.texture.image.data=data;
      else entry.texture.image=data;
      entry.decoded=true;
      entry.texture.needsUpdate=true;
    }
  }
  let pending;
  function restore(){
    // Two loss events can overlap while re-decoding on a busy device.
    return pending??=rebuild().finally(()=>{pending=null;});
  }
  return {bitmap,track,restore};
}
