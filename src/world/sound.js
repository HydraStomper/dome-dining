// All sound is synthesised (no audio files): a crowd murmur that follows how many people are inside,
// a drone hum that gets louder as a drone comes near, a hiss at the sanitiser, a crunch for each bite.
// Browsers only allow audio after a user gesture, so start() is called on Space / ENTER VR.
let ctx = null, murmur, hum, humGain;

function noise(seconds, shape = () => 1) {
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { last = 0.97 * last + 0.03 * (Math.random() * 2 - 1); d[i] = last * 6 * shape(i / d.length); }  // brownish
  return b;
}
function burst(seconds, type, freq, gain, white = true) {
  if (!ctx) return;
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (white ? Math.random() * 2 - 1 : Math.sin(i / 8)) * Math.pow(1 - i / d.length, 2);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = type; f.frequency.value = freq; g.gain.value = gain;
  s.buffer = b; s.connect(f).connect(g).connect(ctx.destination); s.start();
}

export const sound = {
  start() {
    if (ctx) { ctx.resume(); return; }
    ctx = new AudioContext();
    // murmur: looped low noise through a band-pass, like many voices far away
    const src = ctx.createBufferSource(); src.buffer = noise(4); src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.7;
    murmur = ctx.createGain(); murmur.gain.value = 0;
    src.connect(bp).connect(murmur).connect(ctx.destination); src.start();
    // drone hum: two detuned saws, low-passed
    humGain = ctx.createGain(); humGain.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    hum = [118, 236.7].map(f => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); return o; });
    lp.connect(humGain).connect(ctx.destination);
  },
  // people: how many students are inside (0-169); droneDist: metres to the nearest flying drone (Infinity if none)
  update(people, droneDist) {
    if (!ctx) return;
    const t = ctx.currentTime;
    murmur.gain.setTargetAtTime(0.10 * Math.min(1, people / 169), t, 0.5);
    humGain.gain.setTargetAtTime(Number.isFinite(droneDist) ? 0.05 / (1 + droneDist / 3) : 0, t, 0.2);
  },
  crunch() { burst(0.12, 'bandpass', 1800, 0.5); },
  hiss() { burst(0.6, 'highpass', 4000, 0.25); },
  done() { burst(0.35, 'lowpass', 700, 0.3, false); },     // a soft low "thunk" when the bowl goes in the bin
};
