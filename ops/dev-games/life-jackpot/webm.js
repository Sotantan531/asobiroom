// Small WebM writer for the fixed VP8 + optional Opus short. No codec is
// implemented here. The browser provides encoded chunks. Times are in ms.
// The segment advertises its duration and contains a cue for each keyframe.
const ascii = (s) => new TextEncoder().encode(s);
function join(...arrays) {
  const n = arrays.reduce((a, b) => a + b.length, 0);
  const result = new Uint8Array(n);
  let off = 0;
  for (const a of arrays) {
    result.set(a, off);
    off += a.length;
  }
  return result;
}
function uint(value, len = 1) {
  while (value >= 256 ** len) len++;
  const a = new Uint8Array(len);
  for (let i = len - 1; i >= 0; i--) {
    a[i] = value % 256;
    value = Math.floor(value / 256);
  }
  return a;
}
function size(n) {
  let len = 1;
  while (n >= 2 ** (len * 7) - 1) len++;
  const a = uint(n, len);
  a[0] |= 128 >> (len - 1);
  return a;
}
function float(n) {
  const a = new Uint8Array(8);
  new DataView(a.buffer).setFloat64(0, n);
  return a;
}
const prefix = (id, n) => join(uint(id), size(n));
function tag(id, ...data) {
  const a = data.map((x) => (typeof x === 'string' ? ascii(x) : typeof x === 'number' ? uint(x) : x));
  return join(
    prefix(
      id,
      a.reduce((n, x) => n + x.length, 0),
    ),
    ...a,
  );
}
const header = tag(
  0x1a45dfa3,
  tag(0x4286, 1),
  tag(0x42f7, 1),
  tag(0x42f2, 4),
  tag(0x42f3, 8),
  tag(0x4282, 'webm'),
  tag(0x4287, 4),
  tag(0x4285, 2),
);
function opusTrack(description) {
  const config = description && new Uint8Array(description);
  const head =
    config?.length >= 19 && String.fromCharCode(...config.slice(0, 8)) === 'OpusHead'
      ? config
      : join(ascii('OpusHead'), Uint8Array.of(1, 2, 56, 1, 128, 187, 0, 0, 0, 0, 0));
  const delay = Math.round(((head[10] + 256 * head[11]) * 1e9) / 48000);
  return tag(
    0xae,
    tag(0xd7, 2),
    tag(0x73c5, 2),
    tag(0x83, 2),
    tag(0x86, 'A_OPUS'),
    tag(0x63a2, head),
    tag(0x56aa, delay),
    tag(0x56bb, 80000000),
    tag(0xe1, tag(0xb5, float(48000)), tag(0x9f, 2)),
  );
}
export function movieFile({ width, height, fps, duration, items, config }) {
  const signature = 'Life Jackpot';
  const info = tag(
    0x1549a966,
    tag(0x2ad7b1, 1000000),
    tag(0x4489, float(duration)),
    tag(0x4d80, signature),
    tag(0x5741, signature),
  );
  const picture = tag(
    0xae,
    tag(0xd7, 1),
    tag(0x73c5, 1),
    tag(0x83, 1),
    tag(0x86, 'V_VP8'),
    tag(0x23e383, 1e9 / fps),
    tag(0xe0, tag(0xb0, width), tag(0xba, height)),
  );
  const tracks = tag(0x1654ae6b, picture, ...(items.some((p) => p.audio) ? [opusTrack(config)] : []));
  items.sort((a, b) => a.ms - b.ms || Number(a.audio) - Number(b.audio));
  if (!items[0]?.key || items[0].audio || items[0].ms !== 0) throw new Error('Missing video keyframe');
  const clusters = [],
    cues = [];
  let cursor = info.length + tracks.length,
    i = 0;
  while (i < items.length) {
    const t = items[i].ms;
    const blocks = [tag(0xe7, t)];
    do {
      const p = items[i++];
      const relative = p.ms - t;
      if (relative < 0 || relative > 32767) throw new Error('Cluster length');
      const buffer = Uint8Array.of(p.audio ? 130 : 129, relative >> 8, relative & 255, p.key ? 128 : 0);
      blocks.push(prefix(0xa3, p.bytes.length + 4), buffer, p.bytes);
    } while (i < items.length && (items[i].audio || !items[i].key));
    const bytes = blocks.reduce((len, x) => len + x.length, 0);
    const start = prefix(0x1f43b675, bytes);
    cues.push(tag(0xbb, tag(0xb3, t), tag(0xb7, tag(0xf7, 1), tag(0xf1, cursor))));
    clusters.push(start, ...blocks);
    cursor += start.length + bytes;
  }
  const index = tag(0x1c53bb6b, ...cues);
  return new Blob([header, prefix(0x18538067, cursor + index.length), info, tracks, ...clusters, index], {
    type: 'video/webm',
  });
}
