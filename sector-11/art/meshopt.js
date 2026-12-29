/*
 * Synchronous KHR_meshopt_compression decoder for the Sector 11 workshop.
 * Adapted from meshoptimizer 1.3.0 meshopt_decoder_reference.js, originally
 * by Jasper St. Pierre. This subset handles the two unfiltered streams used
 * by pack.mjs. It runs with script-src 'self', including offline Node tests.
 *
 * MIT License
 *
 * Copyright (c) 2016-2026 Arseny Kapoulkine
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

export const codec = 'KHR_meshopt_compression';

function invalid() {
  throw Error('Invalid workshop meshopt stream');
}

function unzig(v) {
  return (v >>> 1) ^ -(v & 1);
}

// Index sequence v1 keeps two predictors. The low bit selects one of them.
// There are four bytes of tail padding, separate from the GLB alignment.
function indices(src, count, size) {
  if (src[0] !== 0xd1 || (size !== 2 && size !== 4)) invalid();
  const dst = size === 2 ? new Uint16Array(count) : new Uint32Array(count);
  const base = new Uint32Array(2);
  let p = 1;
  for (let i = 0; i < count; i++) {
    let b = src[p++], v = b & 127;
    for (let shift = 7; b >= 128; shift += 7) {
      if (shift > 28) invalid();
      b = src[p++];
      v |= (b & 127) << shift;
    }
    dst[i] = base[v & 1] += unzig(v >>> 1);
  }
  if (p + 4 !== src.length) invalid();
  return dst.buffer;
}

const widths = [0, 1, 2, 4, 1, 2, 4, 8];

// Each byte lane stores groups of 16 deltas. The column's control bits either
// select one row of widths above, mark the entire lane as 0 or copy raw bytes.
function readLane(src, p, mode, lane, start, rows) {
  if (mode === 2) {
    lane.fill(0, start, start + rows);
    return p;
  }
  if (mode === 3) {
    lane.set(src.subarray(p, p + rows), start);
    return p + rows;
  }
  const header = p;
  p += (rows + 63) >> 6;
  for (let i = 0; i < rows; i += 16) {
    const code = src[header + (i >> 6)] >> ((i >> 3) & 6);
    const bits = widths[mode * 4 + (code & 3)];
    const dest = start + i;
    if (bits === 0) lane.fill(0, dest, dest + 16);
    else if (bits === 8) {
      for (let j = 0; j < 16; j++) lane[dest + j] = src[p++];
    } else {
      // A code with every bit set is followed by a full-byte exception.
      const mask = (1 << bits) - 1, codes = p;
      p += bits * 2;
      for (let j = 0; j < 16; j++) {
        const bit = j * bits, shift = bits === 1 ? bit & 7 : 8 - bits - (bit & 7);
        const v = (src[codes + (bit >> 3)] >> shift) & mask;
        lane[dest + j] = v === mask ? src[p++] : v;
      }
    }
  }
  return p;
}

function attributes(src, count, size) {
  if (src[0] !== 0xa1 || (size !== 4 && size !== 8 && size !== 12)) invalid();
  const words = size / 4;
  const channels = src.length - words;
  if (src.length < 25) invalid();
  const state = src.slice(channels - size, channels);
  const old16 = new Uint16Array(state.buffer), old32 = new Uint32Array(state.buffer);
  const out = new Uint8Array(count * size);
  const out16 = new Uint16Array(out.buffer), out32 = new Uint32Array(out.buffer);
  // All three vertex formats fit the maximum 256 rows per block.
  const lane = new Uint8Array(size * 256);
  let p = 1;
  for (let i = 0; i < count; i += 256) {
    const rows = Math.min(count - i, 256);
    const control = p;
    p += words;
    for (let b = 0; b < size; b++) {
      const mode = (src[control + (b >> 2)] >> ((b & 3) * 2)) & 3;
      p = readLane(src, p, mode, lane, b * 256, rows);
    }
    if (p > src.length - 24) invalid();
    // Accumulate one lane at a time, keeping the predictor alive across blocks.
    for (let k = 0; k < words; k++) {
      const flags = src[channels + k], mode = flags & 3;
      if (mode === 0) {
        for (let b = k * 4; b < k * 4 + 4; b++) {
          let value = state[b];
          for (let j = 0; j < rows; j++)
            out[(i + j) * size + b] = value += unzig(lane[b * 256 + j]);
          state[b] = value;
        }
      } else if (mode === 1) {
        for (let b = k * 2; b < k * 2 + 2; b++) {
          let value = old16[b];
          for (let j = 0; j < rows; j++) {
            const q = b * 512 + j;
            out16[(i + j) * (size >> 1) + b] = value += unzig(lane[q] | lane[q + 256] << 8);
          }
          old16[b] = value;
        }
      } else if (mode === 2) {
        let value = old32[k];
        const shift = flags >> 4;
        for (let j = 0; j < rows; j++) {
          const q = k * 1024 + j;
          const d = lane[q] | lane[q + 256] << 8 | lane[q + 512] << 16 | lane[q + 768] << 24;
          out32[(i + j) * words + k] = value ^= (d >>> shift) | (d << (32 - shift));
        }
        old32[k] = value;
      } else invalid();
    }
  }
  if (p + 24 !== src.length) invalid();
  return out.buffer;
}

export function decode(bin, ext, count, stride, isIndex) {
  const {buffer, byteOffset = 0, byteLength, mode, filter = 'NONE'} = ext;
  if (buffer !== 0 || ext.count !== count || ext.byteStride !== stride ||
      !Number.isSafeInteger(byteOffset) || !Number.isSafeInteger(byteLength) ||
      byteOffset < 0 || byteLength < 1 || byteOffset + byteLength > bin.byteLength ||
      filter !== 'NONE' || mode !== (isIndex ? 'INDICES' : 'ATTRIBUTES')) invalid();
  const src = bin.subarray(byteOffset, byteOffset + byteLength);
  return (isIndex ? indices : attributes)(src, count, stride);
}
