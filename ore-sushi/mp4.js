// Small ISO BMFF writer for this game's bounded, constant-rate video.
// The H.264 encoder is configured for baseline (no B frames), so decode
// order is presentation order. One chunk per sample keeps seeking simple.
const u16 = (n) => Uint8Array.of(n >>> 8, n)
const u32 = (n) => Uint8Array.of(n >>> 24, n >>> 16, n >>> 8, n)
const str = (s) => new TextEncoder().encode(s)
const empty = (n) => new Uint8Array(n)
const bytes = (...items) => {
  const size = items.reduce((n, item) => n + item.length, 0)
  const out = new Uint8Array(size)
  let i = 0
  for (const item of items) {
    out.set(item, i)
    i += item.length
  }
  return out
}
const box = (name, ...items) =>
  bytes(u32(8 + items.reduce((n, item) => n + item.length, 0)), str(name), ...items)
const full = (name, flags, ...items) => box(name, u32(flags), ...items)
const matrix = bytes(u32(65536), empty(12), u32(65536), empty(12), u32(1073741824))
const descriptor = (tag, ...values) => {
  const body = bytes(...values)
  if (body.length > 127) throw Error('Unexpected audio description')
  return bytes(Uint8Array.of(tag, body.length), body)
}

function entry({ config, description }) {
  const ref = bytes(empty(6), u16(1))
  if (config.width) {
    if (!description?.length) throw Error('Missing H.264 description')
    return box(
      'avc1',
      ref,
      empty(16),
      u16(config.width),
      u16(config.height),
      u32(72 << 16),
      u32(72 << 16),
      empty(4),
      u16(1),
      empty(32),
      u16(24),
      u16(65535),
      box('avcC', description),
    )
  }
  const header = bytes(ref, empty(8), u16(2), u16(16), empty(4), u32(48000 << 16))
  if (config.codec === 'opus') {
    const delay = description?.length >= 12 ? description[10] + description[11] * 256 : 312
    return box('Opus', header, box('dOps', Uint8Array.of(0, 2), u16(delay), u32(48000), empty(3)))
  }
  const spec = descriptor(5, description || Uint8Array.of(0x11, 0x90))
  const decoder = descriptor(4, Uint8Array.of(0x40, 0x15), empty(3), u32(192000), u32(config.bitrate), spec)
  const source = descriptor(3, u16(2), empty(1), decoder, descriptor(6, Uint8Array.of(2)))
  return box('mp4a', header, full('esds', 0, source))
}
function track(data, index, base, duration) {
  const { config, samples } = data
  const audio = !config.width
  const rate = audio ? 48000 : config.framerate
  const step = audio ? (config.codec === 'opus' ? 960 : 1024) : 1
  const count = samples.length
  const id = index + 1
  const tkhd = full(
    'tkhd',
    7,
    empty(8),
    u32(id),
    empty(4),
    u32(duration),
    empty(12),
    u16(audio ? 256 : 0),
    empty(2),
    matrix,
    u32(config.width << 16),
    u32(config.height << 16),
  )
  const mdhd = full('mdhd', 0, empty(8), u32(rate), u32(count * step), u16(0x55c4), empty(2))
  const hdlr = full(
    'hdlr',
    0,
    empty(4),
    str(audio ? 'soun' : 'vide'),
    empty(12),
    str(audio ? 'Sound' : 'Video'),
    empty(1),
  )
  const mh = audio ? full('smhd', 0, empty(4)) : full('vmhd', 1, empty(8))
  const dinf = box('dinf', full('dref', 0, u32(1), full('url ', 1)))
  const keys = samples.flatMap((sample, i) => (sample.key ? [u32(i + 1)] : []))
  const stbl = box(
    'stbl',
    full('stsd', 0, u32(1), entry(data)),
    full('stts', 0, u32(1), u32(count), u32(step)),
    audio ? empty(0) : full('stss', 0, u32(keys.length), ...keys),
    full('stsc', 0, u32(1), u32(1), u32(1), u32(1)),
    full('stsz', 0, u32(0), u32(count), ...samples.map((s) => u32(s.data.length))),
    full('stco', 0, u32(count), ...samples.map((s) => u32(base + s.offset))),
  )
  return box('trak', tkhd, box('mdia', mdhd, hdlr, box('minf', mh, dinf, stbl)))
}

export function mp4(tracks) {
  const [video] = tracks
  const duration = Math.ceil((video.samples.length * 1000) / video.config.framerate)
  const ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41'))
  const mvhd = full(
    'mvhd',
    0,
    empty(8),
    u32(1000),
    u32(duration),
    u32(65536),
    u16(256),
    empty(10),
    matrix,
    empty(24),
    u32(tracks.length + 1),
  )
  const samples = tracks.flatMap((t) => t.samples).sort((a, b) => a.time - b.time)
  let size = 0
  for (const s of samples) {
    s.offset = size
    size += s.data.length
  }
  const moov = (base) => box('moov', mvhd, ...tracks.map((t, i) => track(t, i, base, duration)))
  const start = ftyp.length + moov(0).length + 8
  return new Blob([ftyp, moov(start), u32(size + 8), str('mdat'), ...samples.map((s) => s.data)], {
    type: 'video/mp4',
  })
}
