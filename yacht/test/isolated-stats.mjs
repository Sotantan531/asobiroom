import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createInterface} from 'node:readline';
import worker from '../../ops/stats-worker.mjs';
const YACHT_ROLL_KEY = crypto.randomUUID()
const sql = new DatabaseSync(':memory:');
sql.exec('CREATE TABLE zero_events(id TEXT PRIMARY KEY, delta_json TEXT, created INTEGER)');
for(const file of ['community-schema.sql','identity-schema.sql','sports-schema.sql','dev-usage-schema.sql'])
 sql.exec(readFileSync(new URL('../../ops/'+file,import.meta.url),'utf8'));
const DB = {
 prepare(text){
 const stmt=sql.prepare(text);let args=[];
 return {bind(...values){args=values;return this},first(){return stmt.get(...args)??null},all(){return {results:stmt.all(...args)}},run(){return {success:true,meta:stmt.run(...args)}}};
 },
 batch(list){return list.map(x=>x.run())}
};
for await(const line of createInterface({input:process.stdin})){
 const {url,method,body}=JSON.parse(line);
 const req=new Request(url,{method,body,headers:{Origin:'https://asobiroom.net','Content-Type':'application/json'}});
 const response=await worker.fetch(req,{DB,YACHT_ROLL_KEY});
 console.log(JSON.stringify({status:response.status,body:await response.text()}));
}
