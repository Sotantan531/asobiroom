// Short damped modal response of a wooden box. Pan the impact by the
// dropped stone's column. This is an effect and obeys the existing mixer.
export function strike(ac, output, voices, i, side) {
  if (!ac || !output || voices.size>=31) return;
  const x = (i%8 - 3.5) / 3.5, z = ((i>>3)-3.5) / 3.5;
  const pan = ac.createStereoPanner?.();
  if (pan) {
    pan.pan.value=x*.48;
    pan.connect(output);
  }
  let left=3;
  const t=ac.currentTime;
  for (const [f,amplitude,tail] of [[187,.078,.16],[711,.044,.086],[1867,.033,.03]]) {
    const osc=ac.createOscillator(), gain=ac.createGain();
    osc.frequency.value=f*(1+side*.013+.036*z*z+.017*x*x);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(amplitude,t+.0015);
    gain.gain.exponentialRampToValueAtTime(.00001,t+tail);
    osc.connect(gain);
    gain.connect(pan ?? output);
    voices.add(osc);
    osc.onended=()=>{
      voices.delete(osc);
      gain.disconnect();
      osc.disconnect();
      if (!--left) pan?.disconnect();
    };
    osc.start(t);
    osc.stop(t+tail+.003);
  }
}
