"""Compare actual WebGL glyphs to the original nonzero-winding outlines.

Serve the repository on 127.0.0.1:3022. Requires Playwright + Chromium.
Writes contact sheets in /tmp, never requests a public endpoint.
"""
import base64
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

ORIGIN = "http://127.0.0.1:3022/"
PREPARE = r"""
async () => {
  const T = await import('../billiards/vendor/three.module.min.js')
  const {letter} = await import('./render.js')
  const {bank} = await import('./questions.mjs')
  const fonts = await Promise.all(bank.map(async (_, i) =>
    (await fetch('glyphs' + (i+1) + '.json')).json()))
  const samples = new Map()
  for(const q of bank.flat()){
    for(const c of q.text){
      const paths = fonts[q.level-1][c]
      if (!paths?.length) throw Error('Missing '+c)
      const complex = paths.reduce((n,p) => n+p.length, 0)>125 || q.text.length>=3
      samples.set(c+Number(complex), {c,complex,paths})
    }
  }

  // The camera spans 1120 font units vertically and two cells horizontally.
  // Render the in-game material and a mask of its actual front triangles.
  const size = 192, scale=size/1120
  const gl = new T.WebGLRenderer({antialias:true})
  gl.setSize(2*size,size)
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1.12,1.12,.56,-.56,.1,4)
  camera.position.z = 2
  const sun = new T.DirectionalLight(0xfff1de,2.4)
  sun.position.set(-6,9,5)
  const rim = new T.DirectionalLight(0x87ddff,2)
  rim.position.set(3,4,-5)
  scene.add(sun,rim,new T.HemisphereLight(0xfffaff,0xbfc7ed,2))
  const material = new T.MeshBasicMaterial({color:0xffffff})
  const canvas = document.createElement('canvas')
  canvas.width = 3*size
  canvas.height = size
  const ctx = canvas.getContext('2d',{willReadFrequently:true})
  // Keep the first material of each kind alive to reuse shader programs.
  let retained = false
  const missing = new Uint8Array(size*size), extra = new Uint8Array(size*size)
  function render(id, save){
    const {paths,c,complex} = samples.get(id)
    const mesh = letter(paths,complex)
    mesh.position.x=-.56
    // Use every disconnected face; do not use ShapePath to build the reference.
    const {position} = mesh.geometry.attributes
    const panels = new T.BufferGeometry()
    panels.setAttribute('position',position)
    const indices=[]
    for(const {start,count,materialIndex} of mesh.geometry.groups){
      if(materialIndex!==0) continue
      for(let i=start; i<start+count; i+=3){
        if(position.getZ(i)>0) indices.push(i,i+1,i+2)
      }
    }
    if(!indices.length) throw Error('No front triangles: '+c)
    panels.setIndex(indices)
    const face = new T.Mesh(panels,material)
    face.scale.copy(mesh.scale)
    face.position.x=.56
    scene.add(mesh,face)
    gl.render(scene,camera)
    ctx.fillStyle='black'
    ctx.fillRect(0,0,canvas.width,size)
    ctx.drawImage(gl.domElement,size,0)

    const path = new Path2D()
    for (const [[x,y],...rest] of paths) {
      path.moveTo(x,y)
      for(const p of rest) p.length===2 ? path.lineTo(...p) : path.bezierCurveTo(...p)
      path.closePath()
    }
    const offset = mesh.children[0].position
    ctx.save()
    ctx.translate(size/2,size/2)
    ctx.scale(scale,-scale)
    ctx.translate(offset.x,offset.y)
    ctx.fillStyle='white'
    ctx.fill(path,'nonzero')
    ctx.restore()

    const frame = ctx.getImageData(0,0,canvas.width,size)
    const image = frame.data
    let area=0, missed=0, filled=0, dark=0
    for(let y=0; y<size; ++y){
      for(let x=0; x<size; ++x){
        const i = (y*canvas.width + x)*4, j=y*size+x
        const expected = image[i] >= 128
        const actual = image[i+8*size] >= 128
        if(expected) ++area
        if(expected && image[i+4*size]<128) ++dark
        missing[j]=expected&&!actual
        extra[j]=actual&&!expected
        if(missing[j]) ++missed
        if(extra[j]) ++filled
        if(save){
          // White overlap, red missing ink, cyan overfill.
          image[i+8*size]=expected?255:0
          image[i+8*size+1]=image[i+8*size+2]=actual?255:0
        }
      }
    }
    if(!area) throw Error('Empty reference: '+c)
    // Ignore single-pixel slivers caused by sampling cubic curves and AA.
    function interior(mask){
      let n=0
      for(let j=size;j<mask.length-size;j++)
        if(mask[j]&&mask[j-1]&&mask[j+1]&&mask[j-size]&&mask[j+size]) n++
      return n
    }
    const lost=interior(missing), closed=interior(extra)
    const score=(lost+closed)/area + (missed+filled)/area*.025 + dark/area*.1
    if(save) ctx.putImageData(frame,0,0)
    scene.remove(mesh,face)
    panels.dispose()
    mesh.traverse(m=>{m.geometry.dispose();if(retained) m.material.dispose()})
    retained = true
    return {id,c,complex,area,missed,filled,dark,lost,closed,score}
  }
  window.sheet=ids=>{
    const out=document.createElement('canvas')
    out.width=canvas.width*2
    out.height=size*Math.ceil(ids.length/2)
    const dest=out.getContext('2d')
    ids.forEach((id,i)=>{
      render(id,true)
      dest.drawImage(canvas,i%2*canvas.width,Math.floor(i/2)*size)
    })
    return out.toDataURL().split(',')[1]
  }
  window.inspectGlyphs=ids=>ids.map(id=>render(id,false))
  return [...samples.keys()]
}
"""


def run(browser):
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(ORIGIN) else r.abort())
    page.route("**/favicon.ico", lambda r: r.fulfill(status=204))
    # Keep the local module base URL but avoid starting the game's animation loop.
    page.route("**/kanji-travelers/", lambda r: r.fulfill(content_type="text/html", body="<html></html>"))
    page.goto(ORIGIN+"kanji-travelers/")
    ids = page.evaluate(PREPARE)
    results = []
    for start in range(0, len(ids), 50):
        results.extend(page.evaluate("ids=>inspectGlyphs(ids)", ids[start:start+50]))
        print(f"{len(results)} / {len(ids)}", flush=True)
    results.sort(key=lambda x: x["score"], reverse=True)
    print(len(set(r["c"] for r in results)), "glyphs,", len(ids), "in-game variants")
    for row in results[:8]:
        print(row)
    for name, keys in [
        ("worst", [r["id"] for r in results[:12]]),
        ("reference", [k for k in ids if k[0] in "桜火山隕石逆鱗憂鬱魑魅魍魎"]),
    ]:
        encoded = page.evaluate("ids=>sheet(ids)", keys)
        path = Path("/tmp/travelers-glyphs-"+name+".png")
        path.write_bytes(base64.b64decode(encoded))
        print(path, "".join(k[0] for k in keys))
    assert not errors, errors
    failures = [r for r in results if r["lost"] or r["closed"] or r["dark"] > .06*r["area"]]
    assert not failures, (len(failures), failures[:4])


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"),
                                     args=["--enable-unsafe-swiftshader"])
        run(browser)
        browser.close()
