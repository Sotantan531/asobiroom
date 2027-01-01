"""Check the actual WebGL lighting on the approach to the third and fourth drops.

Pass the game directory on a loopback server, either the source or its DEV bundle.
"""
import argparse
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('url', nargs='?', default='http://127.0.0.1:3022/treasure-rail/')
url = parser.parse_args().url.rstrip('/') + '/'
if urlsplit(url).hostname not in ('localhost', '127.0.0.1'):
    parser.error('serve the game on loopback')

# Each pair of scanlines samples the same ray against black and white objects.
# Vary x slightly along each strip to give the flow texture a nonzero gradient.
# Any surviving difference in the far field can outline a gap or a distant wall.
measure = """async () => {
  const {surfaces,jungleLight} = await import('./surface.js')
  const {tuning} = await import('./ride.mjs')
  const vendor = location.pathname.startsWith('/dev/') ? './vendor/' : '../billiards/vendor/'
  const T = await import(vendor+'three.module.min.js')
  const renderer = new T.WebGLRenderer()
  const camera = new T.OrthographicCamera(-1,1,1,-1,.1,8)
  camera.position.z = 1
  const scene = new T.Scene()
  const surface = await surfaces()
  const uniforms = surface.uniforms
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform float clock;
      ${jungleLight}
      void main(){
        float k=floor(gl_FragCoord.y*.5);
        vec3 eye=normalize(vec3(mod(k,9.)*.15-.6+.00001*gl_FragCoord.x,floor(k/9.)*.14-.31,1.));
        float dist=gl_FragCoord.x*.025;
        vec3 inputCol=vec3(mod(floor(gl_FragCoord.y),2.));
        vec3 lit=mix(inPassage(inputCol,eye*dist,0.),inputCol,ice);
        gl_FragColor=vec4(underCanopy(lit,eye,dist,0.),1.);
      }`,
  })
  const strip = new T.Mesh(new T.PlaneGeometry(2,2),mat)
  scene.add(strip)
  const w=800, h=108, pixels=new Uint8Array(w*h*4)
  const out = new T.WebGLRenderTarget(w,h,{depthBuffer:false})
  renderer.setRenderTarget(out)
  const result = {}
  for (const name of ['cave','jungle','ice']) {
    uniforms.woodland.value = Number(name!=='cave')
    uniforms.ice.value = Number(name==='ice')
    const half = []
    let maximumLeak = 0
    for (const time of [0,.94,3.45,24.6]) {
      uniforms.clock.value = time
      renderer.render(scene,camera)
      renderer.readRenderTargetPixels(out,0,0,w,h,pixels)
      for (let row=0;row<h;row+=2) {
        let reach = 0
        for (let x=0;x<w;x++) {
          const m = (x+.5)*.025
          let sum = 0
          for (let channel=0;channel<3;channel++) {
            const i = (w*row+x)*4+channel
            const diff = pixels[i+w*4]-pixels[i]
            if (m<4 && diff<254) throw Error('Unexpected near fog in '+name)
            if (m>=tuning.jungleShade) maximumLeak = Math.max(maximumLeak,Math.abs(diff))
            sum += diff
          }
          if (sum>=.5*765) reach = m
        }
        half.push(reach)
      }
    }
    result[name] = {min:Math.min(...half),max:Math.max(...half),mean:half.reduce((a,b)=>a+b)/half.length,maximumLeak}
  }
  renderer.setRenderTarget(null)
  out.dispose()
  strip.geometry.dispose()
  mat.dispose()
  surface.dispose()
  renderer.dispose()
  return result
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--enable-unsafe-swiftshader'])
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.route(url+'meter', lambda route: route.fulfill(
        content_type='text/html', body='<!doctype html><link rel="icon" href="data:,">'))
    page.goto(url+'meter')
    results = page.evaluate(measure)
    browser.close()
    assert not errors, errors
    print(results)
    # Keep the original cave falloff. In the open routes allow spindrift
    # and higher sightlines, with a soft transition to complete cover at 14 m.
    assert 11.1 < results['cave']['min'] < 11.5
    for area in ['jungle', 'ice']:
        assert 11 < results[area]['min'] < results[area]['max'] < 13.3
        assert results[area]['maximumLeak'] == 0
