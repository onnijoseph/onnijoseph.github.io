/* Generated soundscape: no audio files. A warm pad and a room texture that change with each space. */
const MOODS = {
  shop:      { notes: [146.83, 220, 277.18, 329.63], cut: 900,  noise: 0.010, nf: 700,  bell: 0 },
  celestial: { notes: [261.63, 392, 493.88, 587.33], cut: 2400, noise: 0.006, nf: 3000, bell: 0.9 },
  kingdom:   { notes: [98, 146.83, 196, 293.66],     cut: 1300, noise: 0.004, nf: 400,  bell: 0.35 },
  field:     { notes: [196, 293.66, 369.99, 440],    cut: 1600, noise: 0.030, nf: 1200, bell: 0.2, wind: 1 },
  temple:    { notes: [110, 164.81, 220, 277.18],    cut: 1100, noise: 0.008, nf: 600,  bell: 0.45 },
  candles:   { notes: [174.61, 261.63, 349.23, 440], cut: 1500, noise: 0.012, nf: 2600, bell: 0.6 }
};
export function createSound() {
  let ctx = null, master, pad = [], filt, noiseG, noiseF, mood = 'shop', on = true, bellT = 0, timer = null;
  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.connect(master);
    const verb = ctx.createConvolver(); verb.buffer = impulse(3.2); const wet = ctx.createGain(); wet.gain.value = 0.45; verb.connect(wet); wet.connect(comp);
    filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 900; filt.Q.value = 0.5; filt.connect(comp); filt.connect(verb);
    for (let i = 0; i < 4; i++) for (const det of [-6, 6]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = i === 0 ? 'triangle' : 'sine'; o.detune.value = det;
      o.frequency.value = MOODS.shop.notes[i]; g.gain.value = i === 0 ? 0.05 : 0.032; o.connect(g); g.connect(filt); o.start();
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07 + Math.random() * 0.1; lg.gain.value = 0.012; lfo.connect(lg); lg.connect(g.gain); lfo.start();
      pad.push({ o, i });
    }
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ns = ctx.createBufferSource(); ns.buffer = nb; ns.loop = true;
    noiseF = ctx.createBiquadFilter(); noiseF.type = 'bandpass'; noiseF.frequency.value = 700; noiseF.Q.value = 0.7;
    noiseG = ctx.createGain(); noiseG.gain.value = 0.01; ns.connect(noiseF); noiseF.connect(noiseG); noiseG.connect(comp); noiseG.connect(verb); ns.start();
    timer = setInterval(tick, 250);
    set(mood, 0.1);
  }
  function impulse(sec) { const r = ctx.sampleRate, b = ctx.createBuffer(2, r * sec, r); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6); } return b; }
  function set(name, fade = 2.5) {
    mood = name; if (!ctx) return; const m = MOODS[name] || MOODS.shop, t = ctx.currentTime;
    pad.forEach(p => p.o.frequency.setTargetAtTime(m.notes[p.i], t, fade / 3));
    filt.frequency.setTargetAtTime(m.cut, t, fade / 3);
    noiseG.gain.setTargetAtTime(on ? m.noise : 0, t, fade / 3); noiseF.frequency.setTargetAtTime(m.nf, t, fade / 3);
    master.gain.setTargetAtTime(on ? 0.9 : 0, t, 0.8);
  }
  function bell(freq, vol = 0.05, dur = 3) {
    if (!ctx || !on) return; const t = ctx.currentTime;
    [1, 2.76, 5.4].forEach((r, k) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = freq * r; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol / (k + 1), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur / (k + 1)); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur); });
  }
  function tick() {
    const m = MOODS[mood]; if (!m || !on) return;
    if (m.wind) noiseF.frequency.setTargetAtTime(700 + Math.sin(ctx.currentTime * 0.3) * 500, ctx.currentTime, 0.5);
    bellT -= 0.25; if (m.bell && bellT <= 0) { const n = m.notes[1 + Math.floor(Math.random() * 3)] * 2; bell(n, 0.02 * m.bell, 4); bellT = 3 + Math.random() * 5; }
  }
  return {
    init, mood: n => set(n), get on() { return on; },
    toggle() { on = !on; if (!ctx) init(); else set(mood, 0.4); return on; },
    tap() { if (!ctx || !on) return; bell(880, 0.018, 0.6); },
    open() { if (!ctx || !on) return; const t = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter(), s = ctx.createBufferSource();
      const b = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      s.buffer = b; f.type = 'bandpass'; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(4000, t + 1); g.gain.value = 0.12; s.connect(f); f.connect(g); g.connect(master); s.start();
      setTimeout(() => { bell(523.25, 0.05, 4); bell(783.99, 0.03, 4); }, 600); }
  };
}
