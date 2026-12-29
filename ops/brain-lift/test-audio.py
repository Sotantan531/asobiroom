"""Exercise the real BRAIN LIFT audio graph in Chromium, without any remote requests."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64
import json
import mimetypes
import wave
import sys

ROOT = Path(__file__).resolve().parents[2]


def local(route):
    path = route.request.url.removeprefix("http://localhost/")
    if path == "favicon.ico": return route.fulfill(status=204)
    if path == "":
        return route.fulfill(status=200, content_type="text/html", body="<script src='/asobi-runtime.js'></script>")
    if path in {"asobi-runtime.js", "brain-lift/audio.js", "brain-lift/audio/drive.mp3", "brain-lift/audio/summit.mp3"}:
        return route.fulfill(status=200, path=ROOT / path, content_type=mimetypes.guess_type(path)[0])
    return route.abort()


with sync_playwright() as chrome:
    browser = chrome.chromium.launch(executable_path="/usr/bin/chromium", args=["--autoplay-policy=no-user-gesture-required"])
    tab = browser.new_page()
    tab.route("**/*", local)
    tab.goto("http://localhost/")
    for rate in (44100, 48000):
        result = tab.evaluate("""async rate => {
            const {LiftAudio} = await import('/brain-lift/audio.js');
            const real = window.AudioContext;
            const ctx = new OfflineAudioContext(2, 16*rate, rate);
            window.AudioContext = function(){return ctx};
            const mixer = new LiftAudio();
            mixer.volume(1,1);
            await mixer.init();
            window.AudioContext = real;
            const bed = mixer.files.drive.duration, fanfare = mixer.files.summit.duration;
            if (Math.abs(bed-25.6)>.002 || Math.abs(fanfare-4.6)>.002) throw Error('mp3 duration');
            // Queue scenes against the offline audio clock.
            const pending = [];
            const at = (t,fn) => pending.push(ctx.suspend(t).then(() => { try { fn(); } finally { ctx.resume(); }; }));
            const frame = (floor, speed=0, motion='idle', remaining=60) =>
              mixer.update({floor, speed, motion, remaining});
            const play = (...names) => names.forEach(name=>mixer.play(name));
            play('count');
            at(.42, () => play('count'));
            at(.84, () => play('count'));
            at(1.26, () => {play('start', 'question'); frame(1)});
            if (!mixer.samples.slide) throw Error('missing door sound');
            for(const [i, f] of [1,4,7].entries()){
                const t=[1.42,3.74,4.72][i];
                at(t, () => play('answer','correct'));
                if (i===0) {
                    at(t+.156, () => play('launch'));
                    at(t+.69, () => {play('pass'); frame(f+.5,8.27,'rise')});
                    at(t+1.2, () => {play('chime'); frame(f+1)});
                    at(t+2.02, () => play('slide'));
                    at(t+2.2, () => play('question'));
                    continue;
                }
                at(t+.08, () => {play('launch'); frame(f+.3,11,'rise')});
                at(t+.34, () => {play('pass'); frame(f+.6,15,'rise')});
                at(t+.62, () => {play('chime'); frame(f+1)});
                at(t+.79, () => play('question'));
            }
            at(5.68, () => {play('warning'); frame(10,0,'idle',10)});
            at(6.3, () => {play('answer','wrong'); frame(10,0,'fall',9)});
            at(6.37, () => play('release'));
            for(let i=0;i<9;i++) at(6.6+.20*i, () => {
                play('pass'); frame(10-i, -5-i*4,'fall',8);
            });
            at(8.16, () => play('brake'));
            at(8.45, () => {play('impact'); frame(1,0,'fall',7)});
            at(8.6, () => {frame(1,0,'idle',5); play('tick','question')});
            at(9.06, () => {mixer.stop(); play('end')});
            at(9.89, () => {play('start','final','launch'); frame(10,15,'roof',.1)});
            at(10.97, () => {mixer.stop(); play('rooftop')});
            at(14.3, () => {mixer.stop(); mixer.volume(0,0); play('start','correct')});
            at(14.8, () => {AsobiRoom.setVolume('muted',true); mixer.volume(1,1); play('wrong')});
            at(15.5, () => mixer.stop());
            const b = await Promise.race([ctx.startRendering(),new Promise((resolve,reject)=>setTimeout(()=>reject(Error(ctx.state+" at "+ctx.currentTime)),10000))]);
            await Promise.all(pending);
            const data = b.getChannelData(0), dataR = b.getChannelData(1);
            let peak=0, silent=0, rms=[];
            const pcm = new Int16Array(data.length);
            for(let i=0;i<data.length;i++){
                const amp=Math.max(Math.abs(data[i]),Math.abs(dataR[i]));
                peak=Math.max(peak,amp);
                pcm[i]=Math.round(16384*(data[i]+dataR[i]));
                if(i>=rate*15) silent=Math.max(silent,amp);
                const j=Math.floor(i/rate);
                rms[j]=(rms[j]||0)+amp*amp/rate;
            }
            if (!(peak<.985 && silent<.001 && rms.slice(0,12).every(x=>x>.0001))) throw Error(JSON.stringify({peak,silent,rms}));
            let str='';
            const bytes = new Uint8Array(pcm.buffer);
            for(let i=0;i<bytes.length;i+=32768) str+=String.fromCharCode(...bytes.subarray(i,i+32768));
            AsobiRoom.setVolume('muted',false);
            return {rate,peak,silent,rms:rms.map(x=>Math.round(Math.sqrt(x)*1000)/1000), audio:btoa(str)};
        }""", rate)
        pcm = base64.b64decode(result.pop("audio"))
        print(json.dumps(result))
        if len(sys.argv) > 1 and rate == 48000:
            with wave.open(sys.argv[1], "wb") as recording:
                recording.setparams((1, 2, rate, 0, "NONE", "not compressed"))
                recording.writeframes(pcm)
    print(tab.evaluate("""async () => {
        const {LiftAudio} = await import('/brain-lift/audio.js');
        const mixer = new LiftAudio();
        const delay = t=>new Promise(r=>setTimeout(r,t));
        await mixer.init();
        await delay(75);
        mixer.play('start');
        mixer.pause();
        await delay(75);
        if(mixer.ctx.state!=='suspended') throw Error('pause');
        mixer.resume();
        await delay(75);
        if(mixer.ctx.state!=='running') throw Error('resume');
        for(let n=0;n<8;n++){
            mixer.play('start');
            mixer.play('wrong');
            mixer.stop();
        }
        await delay(100);
        if (mixer.voices.size || Object.keys(mixer.loops).length) throw Error('replay');
        mixer.dispose();
        return 'pause, resume, replay, dispose OK';
    }"""))
    browser.close()
