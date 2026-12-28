// Keep the legacy client script intact, switching only its local
// workerd factory. No source file or stored fixture is rewritten.
import {registerHooks} from 'node:module';
const target=new URL('../../../grand-prix/test-local.mjs',import.meta.url).href;
const service=new URL('./local.mjs',import.meta.url).href;
registerHooks({
  load(url,context,next){
    if(url!==target)return next(url,context);
    const source=`
      import {local as create} from '${service}';
      export function local({short}){
        return create(process.argv[2],script=>{
          if(!short)return script;
          for(const [needle,value] of [['15 * 6e4','13500'],['4 * 6e4','1300']]){
            if(script.split(needle).length!==2)throw Error('Review GP clock '+needle);
            script=script.replace(needle,value);
          }
          return script;
        });
      }
    `;
    return {format:'module',source,shortCircuit:true};
  }
});
await import('../../../grand-prix/test-network.mjs');
