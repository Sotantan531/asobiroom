const size = 41;
function multiply(x,y) {
  let value = 0;
  while (y) {
    if (y & 1) value ^= x;
    x <<= 1;
    if (x & 256) x ^= 0x11d;
    y >>= 1;
  }
  return value;
}

function codewords(url) {
  const bytes = new TextEncoder().encode(url);
  if (bytes.length > 134 || bytes.length !== url.length) throw Error('URLが長すぎます。');
  const data = [0x40 | (bytes.length >> 4)];
  let low = bytes.length & 15;
  for (const byte of bytes) {
    data.push(low << 4 | byte >> 4);
    low = byte & 15;
  }
  data.push(low << 4);
  for (let i=0;data.length<136;i++) data.push(i%2 ? 0x11 : 0xec);
  // Successive roots of the Reed–Solomon generator over GF(256).
  let polynomial = [1], root = 1;
  for (let n=0;n<18;n++) {
    const next = [...polynomial,0];
    polynomial.forEach((c,i) => { next[i+1] ^= multiply(c,root); });
    polynomial = next;
    root = multiply(root,2);
  }
  return (function interleave(data,polynomial,multiply) {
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
})(data,polynomial,multiply);
}
export function matrix(url) {
  const grid = Array.from({length:size},() => Array(size).fill(null));
  function bullseye(cx,cy,radius) {
    for (let dx=-radius;dx<=radius;dx++) for (let dy=-radius;dy<=radius;dy++) {
      const x = cx+dx, y = cy+dy;
      if (x<0 || x>=size || y<0 || y>=size) continue;
      const d = Math.max(Math.abs(dx),Math.abs(dy));
      grid[y][x] = radius===4 ? d!==2 && d!==4 : d!==1;
    }
  }
  for (let i=0;i<size;i++) grid[6][i] = grid[i][6] = i%2===0;
  bullseye(3,3,4);
  bullseye(size-4,3,4);
  bullseye(3,size-4,4);
  bullseye(size-7,size-7,2);

  // Level L / mask 0 format bits, redundant on both axes.
  for (let i=0;i<15;i++) {
    const dark = Boolean((0x77c4 >> i) & 1);
    if (i<8) grid[i<6 ? i : i+1][8] = grid[8][size-1-i] = dark;
    else grid[8][i===8 ? 7 : 14-i] = grid[size-15+i][8] = dark;
  }
  grid[size-8][8] = true;
  const data = codewords(url);
  let cursor=0, upward=true;
  for (let right=size-1;right>0;right-=2) {
    if (right===6) right--;
    for (let k=0;k<size;k++) {
      const y = upward ? size-1-k : k;
      for (const x of [right,right-1]) {
        if (grid[y][x] !== null) continue;
        const bit = data[cursor>>3] >> (7-cursor%8) & 1;
        grid[y][x] = Boolean(bit) !== ((x+y)%2===0);
        cursor++;
      }
    }
    upward = !upward;
  }
  return grid;
}

export function paintQR(ctx,url,left,top,step) {
  const grid = matrix(url);
  ctx.fillStyle = 'white';
  ctx.fillRect(left,top,(size+8)*step,(size+8)*step);
  ctx.fillStyle = '#0b172b';
  grid.forEach((row,y) => row.forEach((bit,x) => {
    if (bit) ctx.fillRect(left+(x+4)*step,top+(y+4)*step,step,step);
  }));
}
