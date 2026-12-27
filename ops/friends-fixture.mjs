// Node 24 only. No listening socket, network requests or persistent data.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import friends from './friends-worker.mjs';
import stats from './stats-worker.mjs';

export const origin='http://localhost';
export function fixture(){
  const sql=new DatabaseSync(':memory:');
  for(const schema of ['community','identity','sports','friends']){
    sql.exec(readFileSync(new URL(schema+'-schema.sql',import.meta.url),'utf8'));
  }
  const plans=new Set();
  const DB={
    prepare(text){
      const stmt=sql.prepare(text);
      if(text.includes('WITH mine AS') && !plans.size){
        const q=sql.prepare('EXPLAIN QUERY PLAN '+text);
        for(const r of q.all(...Array(text.split('?').length-1).fill('x')))plans.add(r.detail);
      }
      let args=[];
      return {
        bind(...values){args=values;return this;},
        first(){return stmt.get(...args)??null;},
        all(){return {results:stmt.all(...args)};},
        run(){return stmt.columns().length?this.all():{meta:stmt.run(...args)};},
      };
    },
    batch(stmts){
      sql.exec('BEGIN');
      try {
        const values=stmts.map(s=>s.run());
        sql.exec('COMMIT');
        return values;
      } catch(e){sql.exec('ROLLBACK');throw e;}
    }
  };
  const isolated={FRIENDS_DEV:'isolated-v1',FRIENDS_DEV_DB:DB,FRIENDS_ORIGIN:origin};
  function dispatch(path,body,source=origin,env=isolated){
    const login=path==='/api/player';
    // Existing player endpoint only allows this Origin header. Both requests
    // are passed directly to local modules, never to global fetch.
    const req=new Request(origin+path,{method:'POST',body:JSON.stringify(body),
      headers:{Origin:login?'https://asobiroom.net':source,'Content-Type':'application/json'}});
    return login?stats.fetch(req,{DB}):friends.fetch(req,env);
  }
  return {dispatch,sql,DB,plans};
}
if(import.meta.main){
  const {dispatch,sql}=fixture();
  for await(const line of createInterface({input:process.stdin})){
    const {path,data}=JSON.parse(line);
    const r=await dispatch(path,data);
    console.log(JSON.stringify({status:r.status,json:await r.json()}));
  }
  sql.close();
}
