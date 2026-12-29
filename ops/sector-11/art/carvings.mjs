// The 01 model is the single source of truth for all faces and robes.
// Stream its indexed arrays through stdout. Never include debug model pages
// or the 01 game bootstrap in a Sector 11 preview worker.
import { stone, statueScale } from '../../../sector-01/stone.js';

for (let i = 0; i < 4; i++) {
  for (const prefix of ['', 'small']) {
    for (const part of ['head', 'pose']) {
      const { vertices, shade, index } = stone(prefix + part + i);
      const header = Buffer.alloc(12);
      header.writeUInt32LE(shade.length, 0);
      header.writeUInt32LE(index.length, 4);
      header.writeFloatLE(prefix ? statueScale : 1, 8);
      process.stdout.write(header);
      for (const a of [vertices, shade, index]) {
        process.stdout.write(Buffer.from(a.buffer, a.byteOffset, a.byteLength));
      }
    }
  }
}
