// Rebuild the local lesson set from legal moves only. Usage:
// node problems.mjs /path/to/authorized/reversi/rules.js > puzzles.js
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { analyse } from './engine.js';

const { initial, move, legal } = await import(pathToFileURL(resolve(process.argv[2])));
let seed = 0x56b3;
const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) >>> 7) / 33554432;
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const lessons = new Set();
for (let trial = 0; lessons.size < 128 && trial < 100000; trial++) {
  let board = initial(), turn = 1, line = '';
  const empty = 4 + (lessons.size % 4);
  while (line.length < 60 - empty) {
    let choices = legal(board, turn);
    if (!choices.length) choices = legal(board, turn *= -1);
    if (!choices.length) break;
    const choice = choices[Math.floor(rand() * choices.length)];
    line += alphabet[choice.i];
    board = move(board, choice, turn);
    turn *= -1;
  }
  if (line.length !== 60 - empty || legal(board, turn).length < 3) continue;
  const { rows, solved } = analyse(board, turn, { depth: empty, ms: Infinity });
  if (!solved || rows[0].margin < 2 || rows[1].margin > 0) continue;
  if ([0, 7, 56, 63].includes(rows[0].i) && lessons.size % 7) continue;
  lessons.add(line);
}
if (lessons.size !== 128) throw Error('Insufficient verified lessons');
console.log('// Original legal move sequences. Reproduce using problems.mjs.');
console.log("export const alphabet = '" + alphabet + "';");
console.log("export const lessons = [\n  '" + [...lessons].join("',\n  '") + "',\n];");
