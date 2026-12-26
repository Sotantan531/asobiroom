// Export helper for a local preview. Keep all navigation in prepare(), then
// play real interactions in play(). Only the game tab's Web Audio is tapped.
// The browser is not given microphone, desktop, or production credentials.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { pipeline } from 'node:stream/promises';
import { preview, life } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

function installTap() {
  let captureRequested = false;
  let sink, recorder, ctx, audioAt, sampleAt;
  const pieces = [];
  const maybeStart = () => {
    if (!captureRequested || !ctx || ctx.state !== 'running' || recorder) return;
    const pcm = 'audio/webm;codecs=pcm';
    recorder = new MediaRecorder(sink.stream, {
      mimeType: MediaRecorder.isTypeSupported(pcm) ? pcm : 'audio/webm;codecs=opus',
      audioBitsPerSecond: 192000,
    });
    recorder.ondataavailable = (e) => pieces.push(e.data);
    audioAt = Date.now();
    sampleAt = ctx.currentTime;
    recorder.start(500);
  };
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...args) {
    if (dest === this.context.destination && this.context instanceof AudioContext) {
      if (!ctx) {
        ctx = this.context;
        sink = ctx.createMediaStreamDestination();
        ctx.addEventListener('statechange', maybeStart);
      }
      if (this.context === ctx) {
        connect.call(this, sink, args[0] ?? 0, 0);
        maybeStart();
      }
    }
    return connect.call(this, dest, ...args);
  };
  window.captureStart = () => {
    const at = Date.now();
    captureRequested = true;
    maybeStart();
    return at;
  };
  window.captureFinish = async () => {
    const end = Date.now();
    const renderedMs = Math.round(1000 * ((ctx?.currentTime || 0) - sampleAt));
    if (!recorder) throw Error('The game must open its Web Audio output after a gesture.');
    await new Promise((resolve, reject) => {
      recorder.onstop = resolve;
      recorder.onerror = reject;
      recorder.stop();
    });
    sink.stream.getTracks().forEach((t) => t.stop());
    const reader = new FileReader();
    const sound = await new Promise((resolve, reject) => {
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(new Blob(pieces));
    });
    return { end, sound, audioAt, renderedMs, codec: recorder.mimeType };
  };
}

// Browser frames arrive at irregular intervals and static UI may have no
// frames at all. Sample the last presented image on a uniform movie clock.
async function encode({ frames, start, end, sound, audioAt, renderedMs, fps, output }) {
  const duration = (end - start) / 1000;
  const offset = Math.max(0, audioAt - start);
  const count = Math.round(duration * fps);
  let index = 0;
  function* sample() {
    for (let i = 0; i < count; i++) {
      const t = start + (1000 * i) / fps;
      while (index + 1 < frames.length && frames[index + 1].at <= t) index++;
      yield frames[index].jpeg;
    }
  }
  // Recorded PCM samples are contiguous. Browsers may timestamp delayed
  // deliveries in bursts, so deriving timestamps from packet arrival time
  // would insert false gaps between contiguous blocks of audio.
  // The virtual output clock can be slightly slower than wall time. Align
  // the two measured durations without changing pitch. Avoid stretching
  // recordings that include a deliberately suspended context.
  const ratio = renderedMs / (end - audioAt);
  const tempo = Math.abs(ratio - 1) < 0.03 ? ratio : 1;
  const audio =
    'asetpts=N/SR/TB,aresample=48000,atempo=' +
    tempo.toFixed(7) +
    ',adelay=' +
    offset +
    ':all=1,apad,afade=t=out:st=' +
    Math.max(0, duration - 0.22) +
    ':d=0.22';
  const process = spawn(
    'ffmpeg',
    [
      '-nostdin',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'webm',
      '-i',
      'pipe:3',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-vcodec',
      'mjpeg',
      '-i',
      'pipe:0',
      '-map',
      '1:v:0',
      '-map',
      '0:a:0',
      '-vf',
      'pad=ceil(iw/2)*2:ceil(ih/2)*2,format=yuv420p',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '16',
      '-af',
      audio,
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-t',
      duration.toFixed(3),
      '-movflags',
      '+faststart',
      output,
    ],
    { stdio: ['pipe', 'ignore', 'inherit', 'pipe'] },
  );
  const [[status]] = await Promise.all([
    once(process, 'close'),
    pipeline(sample(), process.stdin),
    pipeline([Buffer.from(sound, 'base64')], process.stdio[3]),
  ]);
  if (status) throw Error('ffmpeg exit ' + status);
  return { output, duration, tempo, audioDelayMs: offset, sourceFrames: frames.length, outputFrames: count };
}

export async function capture({
  url,
  output,
  prepare = async () => {},
  play,
  width = 390,
  height = 844,
  dpr = 1.5,
  fps = 30,
  launchArgs = ['--enable-unsafe-swiftshader'],
  quality = 94,
}) {
  const host = new URL(url);
  if (!['127.0.0.1', 'localhost'].includes(host.hostname)) throw Error('Use a loopback test fixture.');
  if (!output?.endsWith('.mp4') || !play) throw Error('Provide .mp4 output path and play(page).');
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--force-device-scale-factor=' + dpr, '--high-dpi-support=1', ...launchArgs],
  });
  let take;
  try {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: dpr,
      isMobile: true,
      hasTouch: true,
      locale: 'ja-JP',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.addInitScript(installTap);
    await page.route('**/*', (route) => {
      const req = route.request();
      if (new URL(req.url()).origin === host.origin && ['GET', 'HEAD'].includes(req.method())) return route.continue();
      return route.abort();
    });
    const response = await page.goto(url);
    if (!response.ok()) throw Error('Game returned ' + response.status());
    await prepare(page);
    const frames = [];
    const cdp = await page.context().newCDPSession(page);
    cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
      cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
      frames.push({ at: metadata.timestamp * 1000, jpeg: Buffer.from(data, 'base64') });
    });
    const initial = once(cdp, 'Page.screencastFrame', { signal: AbortSignal.timeout(10000) });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality, everyNthFrame: 1 });
    await initial;
    const start = await page.evaluate(() => captureStart());
    await play(page);
    const result = await page.evaluate(() => captureFinish());
    await cdp.send('Page.stopScreencast');
    if (errors.length) throw Error(errors.join('\n'));
    if (!result.sound || Math.abs(frames[0].at - start) > 3000)
      throw Error('Missing sound or unsynchronized capture clocks.');
    take = { frames, start, ...result, fps, output };
  } finally {
    await browser.close();
  }
  const report = await encode(take);
  return { ...report, audio: take.codec, audioClockMs: take.renderedMs };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { server, url } = await preview();
  const classic = process.argv.includes('--classic');
  try {
    const result = await capture({
      url: url + life + (classic ? 'classic.html' : ''),
      output: process.argv[2],
      prepare: async (p) => {
        await p.locator(classic ? '#start' : '#begin').waitFor();
      },
      play: async (p) => {
        await p.waitForTimeout(700);
        await p.tap(classic ? '#start' : '#begin');
        await p.waitForTimeout(700);
        await p.tap(classic ? '#spin' : '#auto');
        await p.waitForTimeout(classic ? 4200 : 28000);
      },
    });
    console.log(result);
  } finally {
    server.close();
  }
}
