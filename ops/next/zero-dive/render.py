from qa import run
from pathlib import Path
import sys

if __name__=='__main__':
    where='/dev/refresh/next/zero-dive/'
    with run(webgl=True) as t:
        for p in Path(__file__).parent.glob('*.js'):
            t.custom[where+p.name]=(p.read_bytes(),'text/javascript; charset=utf-8')
        t.custom['/reef/']=("""<!doctype html><html><meta charset="utf-8"><title>調査海域</title>
        <body style="margin:0;overflow:hidden"><canvas></canvas></body></html>""",'text/html')
        p=t.launch('/reef/',w=850,h=500,reduce=True)
        p.set_default_timeout(65000)
        p.on('console',lambda m:print(m.text[:220]) if m.type=='warning' else None)
        p.evaluate("""async base=>{
            const T=await import(base+'../vendor/three-0.160.1.js');
            const {habitat}=await import(base+'habitat.js');
            const canvas=document.querySelector('canvas');
            const renderer=new T.WebGLRenderer({canvas,antialias:true});
            let form;
            window.render=(zone,kind,width,height,t=0,focus=0)=>{
                if(form)form.release();
                const v={zone,kind,ship:zone%3,transition:0,angle:-.28,pan:0,focus};
                form=habitat(renderer,v,false);
                const items=form.frame(v,t,{width,height});
                const {calls,triangles}=renderer.info.render;
                return {calls,triangles,items,textures:renderer.info.memory.textures,buffers:renderer.info.memory.geometries};
            };
        }""",where)
        for i in ([0,2,6,7,10,8,5,1,9,4,3] if 'all' in sys.argv else [0,5,7,10]):
            for mode in (['photo','dock','inspect'] if 'models' in sys.argv else ['menu' if i==0 else 'photo']):
                name='water-'+str(i)+'-'+mode
                print(name,p.evaluate("([i,m])=>render(i,m,850,500,3)",[i,mode]))
                t.snap(p,name)
