// Reuse the site's Model 2 byte encoder. Version 6-L fits 134 ASCII
// bytes, two interleaved blocks of 68 data and 18 parity codewords. Its
// alignment, version and mask layout is the same pattern as 4-L.
import {readFileSync} from 'node:fs';
export function roomQR(){
  const source=readFileSync(new URL('../../../grand-prix/qr.mjs',import.meta.url),'utf8');
  const left=source.indexOf('  const buffer = '),right=source.indexOf('export function matrix');
  if(left<0||right<left||!source.includes('const size = 33;'))throw Error('Check QR source revision');
  return source.slice(source.indexOf('const size'),left)
    .replace('size = 33','size = 41')
    .replace('bytes.length > 78','bytes.length > 134')
    .replace('data.length<80','data.length<136').replace('n<20','n<18')+
    '  return ('+interleave.toString()+')(data,polynomial,multiply);\n}\n'+source.slice(right);
}
function interleave(data,polynomial,multiply) {
  const blocks=[data.slice(0,68),data.slice(68)];
  const parity=blocks.map(block=>{
    const buffer=[...block,...Array(18).fill(0)];
    for(let n=0;n<68;n++){
      const factor=buffer[n];
      polynomial.forEach((c,i)=>{buffer[n+i]^=multiply(c,factor);});
    }
    return buffer.slice(68);
  });
  const out=[];
  for(const pair of [blocks,parity])for(let i=0;i<pair[0].length;i++)out.push(pair[0][i],pair[1][i]);
  return out;
}
