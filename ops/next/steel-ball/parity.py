"""Compute the actual positions and times from rail inputs in the browser."""
import json

def parity(js,wait):
    from features import VECTORS
    js("""(()=>{
      Promise.all([
        import('/dev/refresh/next/vendor/three-0.160.1.js'),
        import('/dev/refresh/next/vendor/cannon-es-0.20.0.js'),
        import('/dev/refresh/next/steel-ball/press.js')
      ]).then(([T,C,{Press}])=>{
        const press=new Press(T,C);
        const results=[];
        for(const [line,cmd] of (%s).entries()){
          press.load(line,cmd).run();
          const {result:r,tick:t}=press;
          results.push([r.stars,r.score,r.distance,t]);
        }
        window.steelResults=JSON.stringify(results);
      });
      return true;
    })()"""%json.dumps(VECTORS))
    wait("typeof window.steelResults==='string'")
    actual=json.loads(js('window.steelResults'))
    expected=[[3,980,10,484],[3,977,2,514],[3,992,4,486],[3,952,4,535],
      [3,912,17,549],[3,886,25,559],[3,914,9,563],[3,898,11,575],
      [3,946,8,533],[3,928,14,539],[3,884,18,575],[3,992,4,473]]
    assert actual==expected,actual
    print('PASS 12 physical lines, stars, score, distance and completion tick')
