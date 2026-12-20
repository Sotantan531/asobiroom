// Non-fragmented ISO BMFF for one fixed-rate AVC baseline track and an
// optional stereo AAC-LC track. The browser supplies both elementary streams.
// One chunk per sample keeps the seek index small and interleaving explicit.
const RATE = 48000;
const ascii = (s) => new TextEncoder().encode(s);
const pad = (n) => new Uint8Array(n);
const byte = (n) => Uint8Array.of(n);
const u16 = (n) => Uint8Array.of(n >>> 8, n);
const u32 = (n) => Uint8Array.of(n >>> 24, n >>> 16, n >>> 8, n);
function bytes(...parts) {
  const out = pad(parts.reduce((n, a) => n + a.length, 0));
  let p = 0;
  for (const a of parts) {
    out.set(a, p);
    p += a.length;
  }
  return out;
}
function box(tag, ...parts) {
  return bytes(u32(8 + parts.reduce((n, a) => n + a.length, 0)), ascii(tag), ...parts);
}
const full = (tag, flags, ...parts) => box(tag, u32(flags), ...parts);
const matrix = bytes(u32(65536), pad(12), u32(65536), pad(12), u32(1 << 30));
function avc({ width, height, videoConfig }) {
  const config = new Uint8Array(videoConfig);
  if (config[0] !== 1 || config.length < 12) throw new Error('Missing AVC configuration');
  return box(
    'avc1',
    pad(6),
    u16(1),
    pad(16),
    u16(width),
    u16(height),
    u32(72 * 65536),
    u32(72 * 65536),
    pad(4),
    u16(1),
    pad(32),
    u16(24),
    u16(65535),
    box('avcC', config),
  );
}
function descriptor(type, ...parts) {
  const payload = bytes(...parts);
  if (payload.length > 127) throw new Error('Unexpected audio description');
  return bytes(byte(type), byte(payload.length), payload);
}
function aac({ config }) {
  const setup = config ? new Uint8Array(config) : Uint8Array.of(17, 144);
  if (setup.length < 2) throw new Error('Missing AAC configuration');
  const decoder = descriptor(4, byte(0x40), byte(0x15), pad(3), u32(256000), u32(128000), descriptor(5, setup));
  const es = descriptor(3, u16(2), byte(0), decoder, descriptor(6, byte(2)));
  return box('mp4a', pad(6), u16(1), pad(8), u16(2), u16(16), pad(4), u32(RATE * 65536), full('esds', 0, es));
}
function track(opts, samples, sound) {
  const { width, height, fps, duration } = opts;
  const handler = sound ? 'soun' : 'vide';
  const scale = sound ? RATE : 1000,
    step = sound ? 1024 : scale / fps;
  const length = samples.length * step;
  const nominal = (scale * duration) / 1000;
  if (length < nominal - step || length > nominal + 4 * step) throw new Error('Incomplete ' + handler + ' track');
  const tkhd = full(
    'tkhd',
    7,
    pad(8),
    u32(sound ? 2 : 1),
    pad(4),
    u32(duration),
    pad(12),
    u16(sound ? 256 : 0),
    pad(2),
    matrix,
    u32(sound ? 0 : width << 16),
    u32(sound ? 0 : height << 16),
  );
  // AAC encoders may prime the transform with a short lookahead. Trim the
  // leading priming samples at presentation without altering decoder input.
  const delay = sound
    ? Math.min(Math.max(0, length - nominal), Math.round((Math.max(0, -samples[0].pts) * RATE) / 1e6))
    : 0;
  const edits = box('edts', full('elst', 0, u32(1), u32(duration), u32(delay), u16(1), u16(0)));
  const mdhd = full('mdhd', 0, pad(8), u32(scale), u32(length), u16(0x55c4), pad(2));
  const hdlr = full('hdlr', 0, pad(4), ascii(handler), pad(12), ascii(sound ? 'Audio' : 'Video'), byte(0));
  const mh = sound ? full('smhd', 0, pad(4)) : full('vmhd', 1, pad(8));
  const dinf = box('dinf', full('dref', 0, u32(1), full('url ', 1)));
  const key = samples.flatMap((s, i) => (s.key ? [u32(i + 1)] : []));
  const table = box(
    'stbl',
    full('stsd', 0, u32(1), sound ? aac(opts) : avc(opts)),
    full('stts', 0, u32(1), u32(samples.length), u32(step)),
    ...(sound ? [] : [full('stss', 0, u32(key.length), ...key)]),
    full('stsc', 0, u32(1), u32(1), u32(1), u32(1)),
    full('stsz', 0, pad(4), u32(samples.length), ...samples.map((s) => u32(s.bytes.length))),
    full('stco', 0, u32(samples.length), ...samples.map((s) => u32(s.offset))),
  );
  return box('trak', tkhd, edits, box('mdia', mdhd, hdlr, box('minf', mh, dinf, table)));
}
export function mp4File(opts) {
  const { items, duration } = opts;
  const video = items.filter((s) => !s.audio),
    audio = items.filter((s) => s.audio);
  if (!video[0]?.key || video.some((s, i) => i && s.pts <= video[i - 1].pts))
    throw new Error('Unexpected AVC picture order');
  const type = box('ftyp', ascii('isom'), u32(512), ascii('isomiso2avc1mp41'));
  const head = full(
    'mvhd',
    0,
    pad(8),
    u32(1000),
    u32(duration),
    u32(65536),
    u16(256),
    pad(10),
    matrix,
    pad(24),
    u32(audio.length ? 3 : 2),
  );
  const moov = () =>
    box('moov', head, track(opts, video, false), ...(audio.length ? [track(opts, audio, true)] : []));
  items.sort((a, b) => a.ms - b.ms || Number(a.audio) - Number(b.audio));
  let position = 8;
  const headerSize = type.length + moov().length;
  for (const sample of items) {
    sample.offset = headerSize + position;
    position += sample.bytes.length;
  }
  return new Blob([type, moov(), u32(position), ascii('mdat'), ...items.map((s) => s.bytes)], {
    type: 'video/mp4',
  });
}

// Older devices without WebCodecs may report a successful MediaRecorder stop,
// even if they only wrote sound. Inspect sample counts in regular and fragmented
// MP4s before offering a file. Never load the result into an external player.
export async function recordedTracks(file, withMusic) {
  const data = new DataView(await file.arrayBuffer());
  const word = (offset) => data.getUint32(offset);
  const tracks = new Map();
  function visit(start, end, track = {}) {
    for (let pos = start; pos + 8 <= end; ) {
      let size = word(pos),
        at = pos + 8;
      const type = String.fromCharCode(
        data.getUint8(pos + 4),
        data.getUint8(pos + 5),
        data.getUint8(pos + 6),
        data.getUint8(pos + 7),
      );
      if (size === 1) {
        size = word(at) * 4294967296 + word(at + 4);
        at += 8;
      }
      if (size === 0) size = end - pos;
      if (pos + size < at || pos + size > end) throw new Error('Incomplete MP4');
      switch (type) {
        case 'trak':
        case 'traf':
          visit(at, pos + size, {});
          break;
        case 'moov':
        case 'mdia':
        case 'minf':
        case 'stbl':
        case 'moof':
          visit(at, pos + size, track);
          break;
        case 'tkhd':
          track.id = word(at + (data.getUint8(at) === 1 ? 20 : 12));
          track.frames = 0;
          tracks.set(track.id, track);
          break;
        case 'tfhd':
          track.id = word(at + 4);
          break;
        case 'hdlr':
          track.kind = word(at + 8);
          break;
        case 'stsz':
        case 'trun': {
          const t = tracks.get(track.id);
          if (t) t.frames += word(at + (type === 'trun' ? 4 : 8));
          break;
        }
      }
      pos += size;
    }
  }
  visit(0, data.byteLength);
  const enough = (kind, min) => [...tracks.values()].some((t) => t.kind === kind && t.frames >= min);
  return enough(0x76696465, 120) && (!withMusic || enough(0x736f756e, 100));
}
