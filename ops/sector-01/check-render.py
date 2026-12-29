"""Reproducible WebGL 1 material comparison. No game controls or remote services.

A frame fence is included in each timed batch. This is an A/B comparison on
one GPU and browser, not an estimate of frame rate on an emulated phone.
"""
import argparse
import base64
import json
import os
import statistics
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

GAME = Path(__file__).resolve().parents[2] / 'sector-01'
HERE = 'http://localhost/sector-01/'
START = """async () => {
 const [{scenery,lens,coverFrame,scareFrame},{webgl},{spawn,gate,detectorSites,shardSites}] =
   await Promise.all(['scene','webgl','layout'].map(name=>import('./'+name+'.js?v=20261223garden')));
 const w=innerWidth,h=innerHeight;
 let t=performance.now();
 const scene=scenery(), generate=performance.now()-t;
 const cvs=document.querySelector('canvas'), renderer=webgl(cvs,scene);
 if(!renderer)throw Error('missing WebGL');
 const gl=cvs.getContext('webgl');
 const ext=gl.getExtension('WEBGL_debug_renderer_info');
 const device=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
 const [x,z]=detectorSites[0], detector={x,z,status:'ground'};
 const items=shardSites.slice(0,6).map(([x,z])=>({x,z,on:false}));
 const spot=(x,z,yaw,pitch=0,actors=[])=>({pos:[x,.74,z],yaw,pitch,items,actors,detector,time:4.1,fog:11});
 const statue=(x,z,heading=0,pose=0)=>({x,z,pose,heading,face:heading,expression:pose});
 const frames={
    path:spot(spawn.x,spawn.z,0), stone:spot(spawn.x+.18,spawn.z,0,0,[statue(spawn.x+.36,spawn.z+1.68,-.1,1)]),
    gate:spot(gate.x,gate.z-3.55,0,.16), boxwood:spot(17.62,6.66,-.74,-.155),
    vault:spot(6.93,16.6,0,.15), pool:spot(22.86,16.38,0,.115),
    moon:spot(22.53,18.65,-.39,.55), pier:spot(17.86,4.21,-.55,.265),
    profile:coverFrame(w/h), face:scareFrame(.31,0)
 };
 let calls=0, triangles=0;
 for(const [name,i] of [['drawElements',1],['drawArrays',2]]){
    const f=gl[name].bind(gl);
    gl[name]=(...a)=>{calls++;if(a[0]===gl.TRIANGLES)triangles+=a[i]/3;return f(...a)};
 }
 const pixel=new Uint8Array(4);
 const draw=(f,t=0)=>{
    calls=triangles=0;
    const frame={...f,time:f.time+t,yaw:f.yaw+(f.portrait?0:.15*Math.sin(t*2.6))};
    // Pin the same existing 01 quality setting for the whole comparison.
    renderer.render(frame,lens(frame,w/h),w,h,1);
 };
 function fence(){gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)}
 window.picture=k=>{
    draw(frames[k]);fence();
    const png=cvs.toDataURL().split(',')[1], error=gl.getError();
    return {png,error,calls,triangles,size:[cvs.width,cvs.height]};
 };
 window.run=([name,count])=>{
    const f=frames[name];
    draw(f);fence();
    const before=performance.now();
    for(let i=0;i<count;i++)draw(f,i/60);
    fence();
    const elapsed=(performance.now()-before)/count;
    if(gl.getError())throw Error('WebGL error');
    return elapsed;
 };
 window.done=()=>renderer.dispose();
 return {device,generate,maps:Object.fromEntries(Object.entries(scene.maps).map(([k,m])=>[k,m.data.byteLength])),
         frames:Object.keys(frames)};
}"""


def camera(browser, folder, out, args):
    out.mkdir(parents=True, exist_ok=True)
    page = browser.new_page(viewport={'width': args.width, 'height': args.height},
                            device_scale_factor=args.scale, has_touch=True, service_workers="block")

    def fulfill(route):
        url = urlsplit(route.request.url)
        if route.request.url == HERE:
            return route.fulfill(content_type='text/html', body='<canvas></canvas>')
        name = url.path.split('/')[-1]
        path = folder / name
        if (url.hostname == 'localhost' and url.path == '/sector-01/' + name and path.is_file()
                and name.endswith('.js')):
            return route.fulfill(path=path)
        return route.abort()

    page.route('**/*', fulfill)
    page.goto(HERE)
    summary = page.evaluate(START)
    shots = summary['frames'] = dict.fromkeys(summary['frames'])
    for name in shots:
        shot = page.evaluate('k=>picture(k)', name)
        assert shot['error'] == 0
        (out / (name+'.png')).write_bytes(base64.b64decode(shot.pop('png')))
        shots[name] = shot
    return page, summary, out, []


def finish(page, summary, out, times, args):
    page.evaluate('done()')
    page.close()
    if times:
        summary['medianMs'] = {k: round(statistics.median(t[k] for t in times), 3) for k in times[0]}
        summary['framesPerView'] = args.frames
        summary['ms'] = times
    (out/'comparison.json').write_text(json.dumps(summary, indent=2)+'\n')
    print(out.name, summary['device'], summary['frames']['path'], summary.get('medianMs'), flush=True)


def check(browser, args):
    # Alternate order per view. Both tabs use the same browser and GPU
    # process and have no animation loop or background requests.
    groups = []
    if args.against:
        groups.append(camera(browser, args.against.resolve(), args.out/'before', args))
    groups.append(camera(browser, args.game.resolve(), args.out, args))
    if len(groups) > 1:
        a, b = [g[1] for g in groups]
        assert a['device'] == b['device'] and a['maps'] == b['maps']
        assert a['frames'] == b['frames'], (a['frames'], b['frames'])
    for i in range(args.rounds):
        for group in groups:
            group[3].append({})
        for j, k in enumerate(groups[0][1]['frames']):
            if k in ('profile', 'face'):
                continue
            for page, _, _, times in groups[::1 if (i+j)%2 == 0 else -1]:
                times[-1][k] = page.evaluate('input=>run(input)', [k, args.frames])
        print('round', i+1, [round(statistics.mean(g[-1][-1].values()), 2) for g in groups], flush=True)
    for group in groups:
        finish(*group, args)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('out', type=Path)
    p.add_argument('--game', type=Path, default=GAME)
    p.add_argument('--against', type=Path, help='Compare with a second, local sector-01 source tree')
    p.add_argument('--browser', default='/usr/bin/chromium')
    p.add_argument('--width', type=int, default=844)
    p.add_argument('--height', type=int, default=348)
    p.add_argument('--scale', type=float, default=1.19)
    p.add_argument('--rounds', type=int, default=0)
    p.add_argument('--frames', type=int, default=10)
    args = p.parse_args()
    flags = ['--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage']
    if os.environ.get('SECTOR_GL') == 'mesa':
        flags += ['--use-gl=angle', '--use-angle=gl', '--ozone-platform=x11', '--disable-software-rasterizer']
    else:
        flags += ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.browser, args=flags)
        try:
            check(browser, args)
        finally:
            browser.close()


if __name__ == '__main__':
    main()
