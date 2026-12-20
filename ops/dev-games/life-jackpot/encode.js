import { FRAMES, FPS, WIDTH, HEIGHT, SECONDS } from './short.js';
import { RATE } from './overture.js';
import { movieFile } from './webm.js';

const picture = {
  codec: 'vp8',
  width: WIDTH,
  height: HEIGHT,
  framerate: FPS,
  bitrate: 2700000,
  latencyMode: 'realtime',
};
const music = { codec: 'opus', numberOfChannels: 2, sampleRate: RATE, bitrate: 128000 };
const avc = { ...picture, codec: 'avc1.42E01F', avc: { format: 'avc' } };
const aac = { ...music, codec: 'mp4a.40.2', aac: { format: 'aac' } };
const nextFrame = async (signal, time = 0) => {
  if (signal.aborted) throw new DOMException('中断', 'AbortError');
  await new Promise((resolve) => setTimeout(resolve, time));
};
const halted = (signal) => {
  if (signal.aborted) throw new DOMException('中断', 'AbortError');
};
async function checkEncoder(withMusic, mp4) {
  try {
    return (
      typeof VideoFrame !== 'undefined' &&
      (await VideoEncoder.isConfigSupported(mp4 ? avc : picture)).supported &&
      (!withMusic ||
        (typeof AudioData !== 'undefined' && (await AudioEncoder.isConfigSupported(mp4 ? aac : music)).supported))
    );
  } catch {
    return false;
  }
}
function recorderType(withMusic) {
  if (!globalThis.MediaRecorder?.isTypeSupported || !HTMLCanvasElement.prototype.captureStream) return '';
  if (withMusic && !(window.AudioContext || window.webkitAudioContext)) return '';
  const choices = withMusic
    ? ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/webm;codecs=vp8,opus']
    : ['video/mp4;codecs=avc1.42E01F', 'video/webm;codecs=vp8'];
  return choices.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}
export async function support(withMusic) {
  // Prefer frame-exact output. Use the native recorder only as a last
  // resort, e.g. on earlier versions of mobile Safari.
  if (await checkEncoder(withMusic, true)) return { extension: 'mp4', codec: true };
  if (await checkEncoder(withMusic, false)) return { extension: 'webm', codec: true };
  const recorder = recorderType(withMusic);
  if (recorder) return { extension: recorder.startsWith('video/mp4') ? 'mp4' : 'webm', codec: false, recorder };
  return null;
}
async function chunks({ canvas, film, buffer, signal, clock, progress, format }) {
  const mp4 = format.extension === 'mp4';
  let config,
    videoConfig,
    error,
    video,
    audio,
    soundSamples = 0;
  const items = [];
  function output(audio) {
    return (part, meta) => {
      const data = new Uint8Array(part.byteLength);
      part.copyTo(data);
      const desc = meta?.decoderConfig?.description;
      let ms = Math.round(part.timestamp / 1000);
      if (audio) {
        if (desc) config = desc;
        // Some encoders timestamp several packets with the same input time.
        // Use the actual fixed samples per packet for packet boundaries.
        ms = Math.round((soundSamples * 1000) / RATE);
        soundSamples += mp4 ? 1024 : 960;
      } else if (desc) videoConfig = desc;
      if (mp4 || ms < SECONDS * 1000)
        items.push({ audio, key: audio || part.type === 'key', ms, pts: part.timestamp, bytes: data });
    };
  }
  function fail(e) {
    error = e;
  }
  function abort() {
    if (video && video.state !== 'closed') video.close();
    if (audio && audio.state !== 'closed') audio.close();
  }
  async function budget(codec) {
    let waiting = 0;
    while (clock.paused || codec.encodeQueueSize > 6) {
      if (clock.paused)
        await new Promise((resolve) => {
          function unblock() {
            signal.removeEventListener('abort', unblock);
            document.removeEventListener('asobi:resume', unblock);
            resolve();
          }
          if (signal.aborted) return resolve();
          signal.addEventListener('abort', unblock, { once: true });
          document.addEventListener('asobi:resume', unblock, { once: true });
        });
      else await nextFrame(signal, 8);
      halted(signal);
      if (error) throw error;
      if (!clock.paused && ++waiting > 1250) throw new Error('Encoder stopped');
    }
    halted(signal);
    if (error) throw error;
  }
  signal.addEventListener('abort', abort, { once: true });
  try {
    if (buffer) {
      audio = new AudioEncoder({ output: output(true), error: fail });
      audio.configure(mp4 ? aac : music);
      const left = buffer.getChannelData(0),
        right = buffer.getChannelData(1);
      const step = mp4 ? 1024 : 960;
      for (let i = 0; i < left.length; i += step) {
        await budget(audio);
        const n = Math.min(left.length - i, step);
        const frame = new Float32Array(n * 2);
        frame.set(left.subarray(i, i + n));
        frame.set(right.subarray(i, i + n), n);
        const chunk = new AudioData({
          format: 'f32-planar',
          sampleRate: RATE,
          numberOfFrames: n,
          numberOfChannels: 2,
          timestamp: Math.round((1e6 * i) / RATE),
          data: frame,
        });
        try {
          audio.encode(chunk);
        } finally {
          chunk.close();
        }
      }
      await audio.flush();
      if (error) throw error;
      if (soundSamples < left.length - (mp4 ? 1024 : 960)) throw new Error('Incomplete soundtrack');
      audio.close();
    }
    video = new VideoEncoder({ output: output(false), error: fail });
    video.configure(mp4 ? avc : picture);
    let last = performance.now();
    const duration = 1e6 / FPS;
    for (let i = 0; i < FRAMES; i++) {
      await budget(video);
      // Directly draw the requested instant. An encoder or renderer running
      // below real time never advances the story or drops a whole scene.
      film.draw(canvas, i / FPS);
      const v = new VideoFrame(canvas, { timestamp: i * duration, duration, alpha: 'discard' });
      try {
        video.encode(v, { keyFrame: i % 40 === 0 });
      } finally {
        v.close();
      }
      if (i % 5 === 0) progress(i / FRAMES, canvas);
      if (performance.now() - last > 22) {
        await nextFrame(signal);
        last = performance.now();
      }
    }
    await video.flush();
    halted(signal);
    if (error) throw error;
    if (items.filter((p) => !p.audio).length !== FRAMES) throw new Error('Missing video frame');
    const mux = mp4 ? (await import('./mp4.js')).mp4File : movieFile;
    return mux({ width: WIDTH, height: HEIGHT, fps: FPS, duration: SECONDS * 1000, items, config, videoConfig });
  } finally {
    signal.removeEventListener('abort', abort);
    abort();
  }
}
// Safari and older browsers with no supported encoder pair. Only an owned
// canvas and an isolated mix of the original score enter the MediaStream.
function realTime({ canvas, film, buffer, signal, clock, progress, format }) {
  return new Promise((resolve, reject) => {
    let recorder,
      ac,
      source,
      stream,
      start,
      job,
      settled = false,
      pausing = false,
      previous = -1;
    const blocks = [];
    function done(err) {
      if (settled) return;
      settled = true;
      signal.removeEventListener('abort', cancel);
      document.removeEventListener('asobi:pause', pause);
      document.removeEventListener('asobi:resume', resume);
      clock.cancelAnimationFrame(job);
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      stream?.getTracks().forEach((t) => t.stop());
      if (ac) ac.close().catch(() => {});
      if (err) reject(err);
      else if (!blocks.length) reject(new Error('Empty recording'));
      else resolve(new Blob(blocks, { type: 'video/' + format.extension }));
    }
    function cancel() {
      done(new DOMException('中断', 'AbortError'));
    }
    function pause() {
      if (recorder?.state !== 'recording') return;
      try {
        pausing = true;
        recorder.pause();
        ac?.suspend().catch(done);
      } catch (e) {
        done(e);
      }
    }
    function resume() {
      if (!pausing || settled) return;
      try {
        pausing = false;
        previous = -1;
        recorder.resume();
        ac?.resume().catch(done);
      } catch (e) {
        done(e);
      }
    }
    function paint(now) {
      if (settled) return;
      try {
        const t = Math.max(0, ac ? ac.currentTime - start : (now - start) / 1000);
        const frame = Math.floor(t * FPS);
        if (frame !== previous) {
          previous = frame;
          film.draw(canvas, t);
          if (frame % 3 === 0 || t >= SECONDS) progress(Math.min(1, t / SECONDS), canvas);
        }
        if (t < SECONDS) job = clock.requestAnimationFrame(paint);
        else recorder.stop();
      } catch (e) {
        done(e);
      }
    }
    try {
      halted(signal);
      signal.addEventListener('abort', cancel, { once: true });
      document.addEventListener('asobi:pause', pause);
      document.addEventListener('asobi:resume', resume);
      film.draw(canvas, 0);
      stream = canvas.captureStream(FPS);
      if (buffer) {
        ac = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: RATE });
        const pipe = ac.createMediaStreamDestination();
        source = ac.createBufferSource();
        source.buffer = buffer;
        source.connect(pipe);
        stream.addTrack(pipe.stream.getAudioTracks()[0]);
      }
      recorder = new MediaRecorder(stream, {
        mimeType: format.recorder,
        videoBitsPerSecond: picture.bitrate,
        audioBitsPerSecond: music.bitrate,
      });
      recorder.ondataavailable = (e) => {
        if (e.data?.size) blocks.push(e.data);
      };
      recorder.onstop = () => done();
      recorder.onerror = (e) => done(e.error || new Error('Recording failed'));
      function begin() {
        if (settled) return;
        try {
          start = ac ? ac.currentTime : clock.performance.now();
          recorder.start();
          source?.start();
          if (clock.paused) pause();
          job = clock.requestAnimationFrame(paint);
        } catch (e) {
          done(e);
        }
      }
      if (ac) ac.resume().then(begin, done);
      else begin();
    } catch (e) {
      done(e);
    }
  });
}
export async function encode(options) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  try {
    const fn = options.format.codec ? chunks : realTime;
    const file = await fn({ ...options, canvas });
    halted(options.signal);
    if (!options.format.codec && options.format.extension === 'mp4') {
      const { recordedTracks } = await import('./mp4.js');
      if (!(await recordedTracks(file, !!options.buffer))) throw new Error('Recording has missing frames');
    }
    halted(options.signal);
    return file;
  } finally {
    canvas.width = canvas.height = 0;
  }
}
