"""Review geometry and material transfer through the real Three.js renderer.
Run with e.g. python3 -B ops/sector-11/art/review.py OUT_DIR mourner0 head0+pose0
or ... OUT_DIR choir pew altar organ. Mesh review, not gameplay screenshots.
"""
from pathlib import Path
import os
import sys
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
PACKS = Path(os.environ.get('S11_PACK_DIR', ROOT / 'sector-11/art')).resolve()
ORIGIN = "http://localhost"
PREVIEW = """<!doctype html><style>*{margin:0}body{background:#18212c}</style>
<script type="module">
import * as T from '/sector-11/engine/three.js';
import {unpack} from '/sector-11/art/load.js';

const canvas = document.body.appendChild(document.createElement('canvas'));
const r = new T.WebGLRenderer({canvas, antialias:true, preserveDrawingBuffer:true});
r.setSize(innerWidth,innerHeight);
r.toneMapping=T.ACESFilmicToneMapping;
r.toneMappingExposure=1.18;
r.shadowMap.enabled=true;
r.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene();
scene.background=new T.Color('#1a2027');
const camera=new T.PerspectiveCamera(29,innerWidth/innerHeight,.05,90);
const lights = [new T.HemisphereLight(0xd9eaff,0xffdda8,1.55),
 new T.DirectionalLight(0xffdeb1,3.95),new T.DirectionalLight(0x89caff,3.8),
 new T.DirectionalLight(0xd5ebff,2.1)];
lights[1].position.set(-4,6,3);
lights[2].position.set(4,2,-3);
lights[3].position.set(2,-1,6);
lights[1].castShadow=true;
lights[1].shadow.mapSize.set(1024,1024);
scene.add(...lights);
const vessels = {};
window.show = async ({pack,ids,yaw,pitch,scale,focus,patina}) => {
 r.toneMappingExposure=patina?.55:1.18;
 lights[0].intensity=patina?.55:1.55;
 lights[3].intensity=patina?.34:2.1;
 if(!vessels[pack]){
    const a = await (await fetch('/sector-11/art/'+pack+'.glb')).arrayBuffer();
    const js = JSON.parse(new TextDecoder().decode(new Uint8Array(a,20,new DataView(a).getUint32(12,true))));
    const palette = {};
    for (let {name,pbrMetallicRoughness:p} of js.materials) {
      palette[name]=new T.MeshStandardMaterial({
        vertexColors:true,color:new T.Color().fromArray(p.baseColorFactor),
        metalness:p.metallicFactor,roughness:p.roughnessFactor,
        transparent:['glass','crystal'].includes(name),depthWrite:name!=='crystal',
        opacity:name==='glass'?.62:name==='crystal'?.22:1,
        emissive:name==='glass'?0x9c4823:0
      });
    }
    vessels[pack]={models:unpack(a),palette};
 }
 const {models,palette}=vessels[pack];
 const group=new T.Group();
 for (const id of ids.split('+')){
   for(const {geometry:g,material:m} of models[id].parts){
     const mesh=new T.Mesh(g,palette[m]);
     mesh.castShadow=m!=='glass'&&m!=='crystal';
     mesh.receiveShadow=true;
     group.add(mesh);
   }
 }
 if(/^(small)?(head|pose)/.test(ids)) group.rotation.y=Math.PI;
 const bounds=new T.Box3().setFromObject(group);
 const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
 group.position.copy(center).negate();
 const a=0.5*size.length();
 group.scale.setScalar(1/a);
 group.position.divideScalar(a);
 scene.add(group);
 const dir=new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
 const h=new T.Vector3(0,1,0).cross(dir).normalize(), v=dir.clone().cross(h).normalize();
 let radius=0;
 const tan=Math.tan(camera.fov*Math.PI/360);
 group.updateWorldMatrix(true,true);
 group.traverse(o=>{
   if(!o.geometry)return;
   const p=new T.Vector3(),attr=o.geometry.attributes.position;
   for(let i=0;i<attr.count;i++){
      p.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);
      radius=Math.max(radius,p.dot(dir)+1.1*Math.max(Math.abs(p.dot(h))/camera.aspect,Math.abs(p.dot(v)))/tan);
   }
 });
 radius/=scale;
 if(focus)group.position.set(...focus).multiplyScalar(-1/a);
 camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(radius);
 camera.lookAt(0,0,0);
 lights[1].shadow.normalBias=.003;
 lights[1].shadow.bias=-.00005;
 Object.assign(lights[1].shadow.camera,{left:-1.1,right:1.1,top:1.1,bottom:-1.1,near:4,far:12});
 lights[1].shadow.camera.updateProjectionMatrix();
 r.render(scene,camera);
 scene.remove(group);
 return Object.fromEntries(['x','y','z'].map(k=>[k,+size[k].toFixed(4)]));
};
</script>"""

def respond(route):
    u = urlsplit(route.request.url)
    p = (ROOT / u.path.lstrip('/')).resolve()
    if u.netloc != 'localhost':
        route.abort()
    elif u.path == '/review':
        route.fulfill(content_type="text/html", body=PREVIEW)
    elif p.suffix == '.glb' and p.parent == ROOT / 'sector-11/art':
        route.fulfill(path=PACKS / p.name)
    elif p.is_relative_to(ROOT) and p.is_file():
        route.fulfill(path=p)
    else:
        route.fulfill(status=404, body='')

if __name__ == '__main__':
    out, pack, *ids = sys.argv[1:]
    target = Path(out)
    target.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as runner:
        browser = runner.chromium.launch(executable_path='/usr/bin/chromium',
            args=['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'])
        page = browser.new_page(viewport={'width': 840, 'height': 720})
        page.route('**/*', respond)
        page.on('pageerror', lambda e: print('Page error:', e))
        page.goto(ORIGIN + '/review')
        page.wait_for_function('typeof window.show === "function"')
        for item in ids:
            parts = item.split(':')
            yaw, pitch, scale = [.39, .19, 1.]
            if len(parts) > 1:
                yaw, pitch, scale = map(float, parts[1:])
            name,_,point = parts[0].partition('@')
            opts = dict(pack=pack, ids=name, yaw=yaw, pitch=pitch, scale=scale,
                        focus=list(map(float,point.split(','))) if point else None,
                        patina=bool(os.environ.get('S11_PATINA')))
            print(parts[0], page.evaluate('s=>window.show(s)', opts), flush=True)
            page.screenshot(path=target / (item.replace(':', '_') + '.png'))
        browser.close()
