// Export after a run. Encoder timestamps are tied to the simulation clock
// instead of requestAnimationFrame, so a slow renderer still saves every move.
import { mp4 } from './mp4.js'

const fps = 24
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))
const stamp = (i) => Math.round((i * 1000000) / fps)

export async function formats(withSound) {
  if (!window.VideoEncoder || !window.VideoFrame) return null
  const image = {
    codec: 'avc1.42E01F',
    width: 720,
    height: 1280,
    bitrate: 4600000,
    framerate: fps,
    latencyMode: 'realtime',
    avc: { format: 'avc' },
  }
  try {
    if (!(await VideoEncoder.isConfigSupported(image)).supported) return null
    if (!withSound) return [image]
    if (!window.OfflineAudioContext || !window.AudioEncoder || !window.AudioData) return null
    for (const codec of ['mp4a.40.2', 'opus']) {
      const config = { codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }
      if ((await AudioEncoder.isConfigSupported(config)).supported) return [image, config]
    }
  } catch {
    // Browsers with container-only recording are handled by the caller.
  }
  return null
}

function track(Encoder, config) {
  const samples = []
  const media = { config, samples }
  let failure
  const encoder = new Encoder({
    output(packet, meta) {
      if (meta?.decoderConfig?.description) media.description = new Uint8Array(meta.decoderConfig.description)
      const data = new Uint8Array(packet.byteLength)
      packet.copyTo(data)
      samples.push({ key: packet.type === 'key', time: packet.timestamp, data })
    },
    error(e) {
      failure = e
    },
  })
  encoder.configure(config)
  return {
    async submit(frame, options, stopped) {
      try {
        while (encoder.encodeQueueSize >= 3 && !stopped() && !failure) await nextFrame()
        if (failure) throw failure
        if (!stopped()) encoder.encode(frame, options)
      } finally {
        frame.close()
      }
    },
    async finish() {
      await encoder.flush()
      if (failure) throw failure
      if (!samples.length) throw Error('No encoded samples')
      return media
    },
    close() {
      if (encoder.state !== 'closed') encoder.close()
    },
  }
}

async function soundtrack(config, buffer, stopped) {
  const size = config.codec === 'opus' ? 960 : 1024
  const encoder = track(AudioEncoder, config)
  try {
    for (let offset = 0; offset < buffer.length; offset += size) {
      if (stopped()) return
      const data = new Float32Array(size * 2)
      for (let i = 0; i < 2; i++) data.set(buffer.getChannelData(i).subarray(offset, offset + size), size * i)
      const frame = new AudioData({
        format: 'f32-planar',
        sampleRate: 48000,
        numberOfFrames: size,
        numberOfChannels: 2,
        timestamp: Math.round((offset * 1000000) / 48000),
        data,
      })
      await encoder.submit(frame, undefined, stopped)
    }
    return await encoder.finish()
  } finally {
    encoder.close()
  }
}

export async function encode(config, canvas, duration, paint, mix, stopped) {
  const count = Math.ceil(duration * fps)
  const encoder = track(VideoEncoder, config[0])
  const tracks = []
  try {
    for (let i = 0; i < count; i++) {
      // Yield between frames so the cancel button and preview remain live.
      await nextFrame()
      if (stopped()) return
      paint(i / fps, 1 / fps)
      const frame = new VideoFrame(canvas, {
        timestamp: stamp(i),
        duration: stamp(i + 1) - stamp(i),
        alpha: 'discard',
      })
      await encoder.submit(frame, { keyFrame: i % (fps * 2) === 0 }, stopped)
    }
    if (stopped()) return
    const video = await encoder.finish()
    if (video.samples.length !== count || video.samples.some((s, i) => Math.abs(s.time - stamp(i)) >= 1000)) {
      throw Error('Incomplete frame sequence')
    }
    tracks.push(video)
  } finally {
    encoder.close()
  }
  if (config[1] && !stopped()) tracks.push(await soundtrack(config[1], await mix(count / fps), stopped))
  if (!stopped()) return mp4(tracks)
}
