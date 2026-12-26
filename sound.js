/* The Living Library: music played live in the browser. No audio files.
   Twelve instruments, each world has its own score, and readers can choose a collection or a solo instrument. */
const NOTE = m => 440 * Math.pow(2, (m - 69) / 12);
const MAJOR = [0, 2, 4, 5, 7, 9, 11], CH = { I: [0, 4, 7], ii: [2, 5, 9], iii: [4, 7, 11], IV: [5, 9, 12], V: [7, 11, 14], vi: [9, 12, 16], bVII: [10, 14, 17] };

export const INSTRUMENTS = {
  piano:   { name: 'Grand piano', emoji: '🎹', role: 'keys' },
  harp:    { name: 'Harp', emoji: '🪕', role: 'arp' },
  strings: { name: 'Strings', emoji: '🎻', role: 'pad' },
  flute:   { name: 'Flute', emoji: '🪈', role: 'melody' },
  choir:   { name: 'Choir', emoji: '🙌', role: 'pad' },
  organ:   { name: 'Pipe organ', emoji: '⛪', role: 'pad' },
  bells:   { name: 'Bells', emoji: '🔔', role: 'bells' },
  kalimba: { name: 'Kalimba', emoji: '🎶', role: 'arp' },
  guitar:  { name: 'Highlife guitar', emoji: '🎸', role: 'riff' },
  horn:    { name: 'French horn', emoji: '📯', role: 'melody' },
  bass:    { name: 'Bass', emoji: '🎚️', role: 'bass' },
  drums:   { name: 'Talking drum & shaker', emoji: '🥁', role: 'perc' }
};
export const STYLES = {
  library:   { name: 'The Library', emoji: '📚', key: 62, bpm: 70, prog: ['I', 'V', 'vi', 'IV'], bars: 2, ins: ['piano', 'strings', 'harp'] },
  cathedral: { name: 'Cathedral', emoji: '⛪', key: 60, bpm: 56, prog: ['I', 'IV', 'vi', 'V'], bars: 2, ins: ['organ', 'choir', 'bells'] },
  royal:     { name: 'Royal court', emoji: '👑', key: 58, bpm: 76, prog: ['I', 'IV', 'V', 'I', 'vi', 'ii', 'V', 'I'], bars: 1, ins: ['horn', 'strings', 'drums', 'bass'], perc: 'march' },
  pastoral:  { name: 'Morning field', emoji: '🌾', key: 67, bpm: 92, prog: ['I', 'IV', 'I', 'V'], bars: 2, ins: ['flute', 'kalimba', 'guitar', 'bass'] },
  dawn:      { name: 'Dawn of wisdom', emoji: '🏛️', key: 63, bpm: 64, prog: ['vi', 'IV', 'I', 'V'], bars: 2, ins: ['strings', 'harp', 'piano', 'bells'] },
  candle:    { name: 'Psalms by candlelight', emoji: '🕯️', key: 65, bpm: 58, prog: ['I', 'iii', 'IV', 'V'], bars: 2, ins: ['choir', 'harp', 'flute', 'organ'] },
  highlife:  { name: 'Highlife praise', emoji: '💃🏾', key: 67, bpm: 112, prog: ['I', 'IV', 'V', 'IV'], bars: 1, ins: ['guitar', 'bass', 'drums', 'kalimba', 'horn'], perc: 'highlife' },
  meditation:{ name: 'Quiet time', emoji: '🙏🏾', key: 64, bpm: 50, prog: ['I', 'vi', 'IV', 'I'], bars: 2, ins: ['strings', 'bells', 'harp'] },
  vigil:     { name: 'Midnight vigil', emoji: '🔥', key: 57, bpm: 52, prog: ['vi', 'IV', 'I', 'V'], bars: 2, ins: ['choir', 'bells', 'strings', 'harp'] },
  grand:     { name: 'Grand piano', emoji: '🎹', key: 61, bpm: 66, prog: ['I', 'vi', 'ii', 'V'], bars: 2, ins: ['piano'] }
};
export const WORLD_STYLE = { shop: 'library', celestial: 'cathedral', kingdom: 'royal', field: 'pastoral', temple: 'dawn', candles: 'candle', throne: 'vigil' };
export const COLLECTIONS = ['highlife', 'cathedral', 'candle', 'vigil', 'meditation', 'royal', 'grand', 'pastoral'];

export function createSound() {
  let ctx = null, master, music, sfx, verb, on = true, world = 'shop', timer = null;
  let pref = load(); // { mode: 'world' | 'collection' | 'solo', col, solo, vol }
  let style = null, inst = [], gainMul = 1, beat = 0, nextT = 0, chordIx = 0, mel = 0, duck = 1;
  function load() { try { return Object.assign({ mode: 'world', col: 'highlife', solo: 'piano', vol: 0.8 }, JSON.parse(localStorage.getItem('ll-music') || '{}')); } catch (e) { return { mode: 'world', col: 'highlife', solo: 'piano', vol: 0.8 }; } }
  function store() { try { localStorage.setItem('ll-music', JSON.stringify(pref)); } catch (e) {} }
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); build();
    master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.8);
    apply(); nextT = ctx.currentTime + 0.15; timer = setInterval(schedule, 90);
    document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (on) ctx.resume(); });
  }
  function build() {
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = 0; master.connect(comp);
    verb = ctx.createConvolver(); verb.buffer = impulse(3.4); const wet = ctx.createGain(); wet.gain.value = 0.32; verb.connect(wet); wet.connect(master);
    music = ctx.createGain(); music.gain.value = pref.vol; music.connect(master); music.connect(verb);
    sfx = ctx.createGain(); sfx.gain.value = 0.9; sfx.connect(master); sfx.connect(verb);
  }
  function impulse(sec) { const r = ctx.sampleRate, b = ctx.createBuffer(2, r * sec, r); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.8); } return b; }
  const noiseBuf = () => { if (noiseBuf.b) return noiseBuf.b; const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (noiseBuf.b = b); };
  function apply() {
    const key = pref.mode === 'collection' ? pref.col : pref.mode === 'solo' ? null : WORLD_STYLE[world] || 'library';
    if (pref.mode === 'solo') { const base = STYLES[WORLD_STYLE[world] || 'library']; style = Object.assign({}, base, { ins: [pref.solo], solo: true, perc: pref.solo === 'drums' ? 'highlife' : base.perc }); if (pref.solo === 'drums') style.bpm = 108; }
    else style = Object.assign({}, STYLES[key]);
    inst = style.ins; chordIx = 0; beat = 0;
    gainMul = pref.mode === 'solo' ? ({ flute: 1.5, drums: 2.6, guitar: 3, kalimba: 2.6, horn: 2.8, organ: 1.1, harp: 1.1, bells: 4.5, bass: 1, piano: 1 }[pref.solo] || 1) : 1;
  }

  /* ---------- instruments ---------- */
  function env(g, t, a, peak, d, sus, rel, end) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(peak * sus, t + a, d); g.gain.setTargetAtTime(0.0001, end, rel); }
  function osc(type, f, t, end, dest, detune = 0) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune; o.connect(dest); o.start(t); o.stop(end + 2); return o; }
  function out(v, pan = 0) { const g = ctx.createGain(); g.gain.value = v * gainMul; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(music); } else g.connect(music); return g; }
  const PLAY = {
    piano(m, t, d, v) { const f = NOTE(m), o = out(0.22 * v, (m - 64) / 40), g = ctx.createGain(); g.connect(o); env(g, t, 0.005, 1, 0.35 + 30 / f, 0.25, 0.3, t + d);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(9000, f * 9), t); lp.frequency.setTargetAtTime(f * 2.5, t, 0.4); lp.connect(g);
      osc('triangle', f, t, t + d + 1.5, lp); osc('sine', f * 2, t, t + d + 1.5, lp, 3); const h = ctx.createGain(); h.gain.value = 0.25; h.connect(lp); osc('sine', f * 3, t, t + d + 1.5, h, -4); },
    harp(m, t, d, v) { const f = NOTE(m), o = out(0.2 * v, (m - 62) / 30), g = ctx.createGain(); g.connect(o); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + 0.004); g.gain.setTargetAtTime(0.0001, t + 0.01, 0.55 + 60 / f);
      const lp = ctx.createBiquadFilter(); lp.frequency.setValueAtTime(f * 8, t); lp.frequency.setTargetAtTime(f * 1.5, t, 0.25); lp.connect(g); osc('triangle', f, t, t + 3, lp); osc('sine', f * 2, t, t + 3, lp); },
    kalimba(m, t, d, v) { const f = NOTE(m + 12), o = out(0.16 * v, (m - 62) / 25), g = ctx.createGain(); g.connect(o); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + 0.002); g.gain.setTargetAtTime(0.0001, t + 0.005, 0.3);
      osc('sine', f, t, t + 2, g); const h = ctx.createGain(); h.gain.setValueAtTime(0.35, t); h.gain.setTargetAtTime(0.0001, t, 0.04); h.connect(g); osc('sine', f * 5.95, t, t + 1, h); },
    guitar(m, t, d, v) { const f = NOTE(m), o = out(0.13 * v, 0.25), g = ctx.createGain(); g.connect(o); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + 0.003); g.gain.setTargetAtTime(0.0001, t + 0.01, 0.16);
      const bp = ctx.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 3200; bp.Q.value = 2; bp.connect(g); osc('sawtooth', f, t, t + 1.2, bp); osc('square', f * 2, t, t + 1.2, bp, 5); },
    strings(m, t, d, v) { const f = NOTE(m), o = out(0.055 * v, (m - 60) / 30), g = ctx.createGain(); g.connect(o); env(g, t, Math.min(1.2, d * 0.4), 1, 0.5, 0.85, 0.6, t + d);
      const lp = ctx.createBiquadFilter(); lp.frequency.value = Math.min(5000, f * 5); lp.connect(g); const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5.2; vg.gain.value = 6; vib.connect(vg); vib.start(t); vib.stop(t + d + 3);
      [-8, 7, 0].forEach(dt => { const o2 = osc('sawtooth', f, t, t + d + 1, lp, dt); vg.connect(o2.detune); }); },
    choir(m, t, d, v) { const f = NOTE(m), o = out(0.09 * v, (m - 60) / 30), g = ctx.createGain(); g.connect(o); env(g, t, Math.min(1.4, d * 0.45), 1, 0.6, 0.9, 0.7, t + d);
      const src = ctx.createGain(); [[730, 1], [1090, 0.5], [2440, 0.25]].forEach(([fq, a]) => { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = 9; const ga = ctx.createGain(); ga.gain.value = a * 3; src.connect(bp); bp.connect(ga); ga.connect(g); });
      const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 4.6; vg.gain.value = 9; vib.connect(vg); vib.start(t); vib.stop(t + d + 3);
      [-10, 0, 11].forEach(dt => { const o2 = osc('sawtooth', f, t, t + d + 1, src, dt); vg.connect(o2.detune); }); },
    organ(m, t, d, v) { const f = NOTE(m), o = out(0.05 * v, 0), g = ctx.createGain(); g.connect(o); env(g, t, 0.06, 1, 0.2, 1, 0.25, t + d);
      [[1, 1], [2, 0.6], [3, 0.35], [4, 0.3], [8, 0.12], [0.5, 0.5]].forEach(([h, a]) => { const ga = ctx.createGain(); ga.gain.value = a; ga.connect(g); osc('sine', f * h, t, t + d + 1, ga, (h * 3) % 5); }); },
    bells(m, t, d, v) { const f = NOTE(m + 12), o = out(0.07 * v, (Math.random() - 0.5) * 0.8);
      [[1, 1, 3.2], [2.76, 0.5, 1.6], [5.4, 0.3, 0.8], [8.93, 0.15, 0.4]].forEach(([h, a, dc]) => { const g = ctx.createGain(); g.connect(o); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + 0.003); g.gain.setTargetAtTime(0.0001, t + 0.01, dc / 3); osc('sine', f * h, t, t + dc + 0.5, g); }); },
    flute(m, t, d, v) { const f = NOTE(m + 12), o = out(0.11 * v, -0.2), g = ctx.createGain(); g.connect(o); env(g, t, 0.08, 1, 0.3, 0.8, 0.12, t + d);
      const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(12, t + Math.min(0.6, d)); vib.connect(vg); vib.start(t); vib.stop(t + d + 1);
      const o1 = osc('sine', f, t, t + d + 0.6, g); vg.connect(o1.detune); const h = ctx.createGain(); h.gain.value = 0.12; h.connect(g); const o2 = osc('triangle', f * 2, t, t + d + 0.6, h); vg.connect(o2.detune);
      const n = ctx.createBufferSource(); n.buffer = noiseBuf(); n.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 3; const ng = ctx.createGain(); ng.gain.value = 0.08; n.connect(bp); bp.connect(ng); ng.connect(g); n.start(t); n.stop(t + d + 0.6); },
    horn(m, t, d, v) { const f = NOTE(m), o = out(0.08 * v, 0.15), g = ctx.createGain(); g.connect(o); env(g, t, 0.12, 1, 0.4, 0.75, 0.2, t + d);
      const lp = ctx.createBiquadFilter(); lp.frequency.setValueAtTime(f * 1.5, t); lp.frequency.linearRampToValueAtTime(f * 4, t + 0.15); lp.frequency.setTargetAtTime(f * 3, t + 0.2, 0.3); lp.Q.value = 1.5; lp.connect(g);
      osc('sawtooth', f, t, t + d + 1, lp, -4); osc('sawtooth', f, t, t + d + 1, lp, 4); },
    bass(m, t, d, v) { const f = NOTE(m - 24), o = out(0.2 * v, 0), g = ctx.createGain(); g.connect(o); env(g, t, 0.01, 1, 0.25, 0.6, 0.08, t + d * 0.9);
      const lp = ctx.createBiquadFilter(); lp.frequency.value = 600; lp.connect(g); osc('triangle', f, t, t + d + 1, lp); osc('sine', f, t, t + d + 1, g); },
    drum(kind, t, v) { // talking drum, low drum, shaker, agogo bell
      if (kind === 'shaker' || kind === 'snare') { const n = ctx.createBufferSource(); n.buffer = noiseBuf(); const hp = ctx.createBiquadFilter(); hp.type = kind === 'shaker' ? 'highpass' : 'bandpass'; hp.frequency.value = kind === 'shaker' ? 6000 : 1800; const g = out(kind === 'shaker' ? 0.05 * v : 0.12 * v, 0.3); const e = ctx.createGain(); e.gain.setValueAtTime(1, t); e.gain.exponentialRampToValueAtTime(0.001, t + (kind === 'shaker' ? 0.06 : 0.15)); n.connect(hp); hp.connect(e); e.connect(g); n.start(t, Math.random()); n.stop(t + 0.2); return; }
      if (kind === 'bell') { const g = out(0.05 * v, -0.4); [1, 1.48].forEach(h => { const e = ctx.createGain(); e.gain.setValueAtTime(0.6, t); e.gain.exponentialRampToValueAtTime(0.001, t + 0.18); e.connect(g); osc('square', 1180 * h, t, t + 0.3, e); }); return; }
      const talk = kind === 'talk', f0 = talk ? 260 + Math.random() * 120 : 90, g = out((talk ? 0.22 : 0.35) * v, talk ? -0.25 : 0), e = ctx.createGain(); e.connect(g);
      e.gain.setValueAtTime(1, t); e.gain.exponentialRampToValueAtTime(0.001, t + (talk ? 0.35 : 0.4));
      const o = osc('sine', f0, t, t + 0.5, e); o.frequency.setValueAtTime(f0 * (talk ? 0.9 : 1.6), t); o.frequency.exponentialRampToValueAtTime(talk ? f0 * (Math.random() < 0.5 ? 1.35 : 0.7) : 48, t + (talk ? 0.22 : 0.18));
    }
  };

  /* ---------- the score ---------- */
  function chordNotes(name, oct = 0) { return CH[name].map(s => style.key + s + oct); }
  const scaleNote = i => { const o = Math.floor(i / 7); return style.key + 12 + MAJOR[((i % 7) + 7) % 7] + o * 12; };
  function schedule() {
    if (!ctx || !on || !style) return;
    const spb = 60 / style.bpm;
    while (nextT < ctx.currentTime + 0.35) { playBeat(beat, nextT, spb); nextT += spb / 2; beat++; } // eighth-note grid
  }
  function playBeat(b, t, spb) {
    const per = style.bars * 8, step = b % per; if (step === 0 && b > 0) chordIx = (chordIx + 1) % style.prog.length;
    const ch = style.prog[chordIx], tones = chordNotes(ch), len = per * spb / 2, solo = style.solo, R = Math.random;
    for (const name of inst) {
      const role = INSTRUMENTS[name].role, v = solo ? 1.2 : 1;
      if (role === 'pad' && step === 0) tones.forEach((n, i) => PLAY[name](n - (i === 0 ? 12 : 0), t, len * 0.98, v));
      if (role === 'pad' && solo && step % 4 === 2 && R() < 0.5) PLAY[name](scaleNote(mel = Math.max(0, Math.min(9, mel + [-1, 1, 2, -2][R() * 4 | 0]))), t, spb * 1.8, 0.8);
      if (name === 'piano') { if (step === 0) tones.forEach((n, i) => PLAY.piano(n - 12 + (i ? 0 : -12), t + i * 0.02, len, 0.7));
        if (step % 2 === 0 || (solo && R() < 0.4)) { if (R() < (solo ? 0.85 : 0.55)) { mel = Math.max(0, Math.min(11, mel + [-2, -1, 1, 2, 0][R() * 5 | 0])); PLAY.piano(scaleNote(mel), t, spb, 0.75); } } }
      if (role === 'arp') { const pat = [0, 1, 2, 3, 2, 1, 0, 2], n = tones.concat(tones[0] + 12)[pat[step % 8] % 4]; if (solo || R() < 0.9) PLAY[name](n, t, spb, 0.8 + R() * 0.2); }
      if (role === 'riff') { const hit = [1, 0, 1, 1, 0, 1, 0, 1][step % 8]; if (hit) { const n = tones.concat(tones[0] + 12)[[3, 1, 2, 0, 2, 1, 3, 2][step % 8]]; PLAY.guitar(n + 12, t + (step % 2 ? spb * 0.04 : 0), spb, 0.9); } }
      if (role === 'melody') { if (step % 2 === 0 && R() < (solo ? 0.9 : 0.42)) { mel = Math.max(0, Math.min(9, mel + [-1, 1, 2, -2, 0, 1][R() * 6 | 0])); PLAY[name](scaleNote(mel) - (name === 'horn' ? 12 : 0), t, spb * (R() < 0.4 ? 2 : 1), 0.9); } }
      if (role === 'bells') { if ((step === 0 || (step === 4 && R() < 0.5)) || (solo && step % 2 === 0 && R() < 0.5)) PLAY.bells(tones[R() * 3 | 0] + 12, t, 2, 0.8); }
      if (role === 'bass') { const pat = style.perc === 'highlife' ? [1, 0, 0, 1, 1, 0, 1, 0] : [1, 0, 0, 0, 1, 0, 0, 0]; if (pat[step % 8]) PLAY.bass(step % 8 === 4 && style.perc ? tones[2] : tones[0], t, spb, 1); }
      if (role === 'perc') {
        const s = step % 8, p = style.perc || 'highlife';
        if (p === 'march') { if (s === 0 || s === 4) PLAY.drum('low', t, 1); if (s === 6) PLAY.drum('snare', t, 0.7); if (s === 7) PLAY.drum('snare', t, 0.5); }
        else { PLAY.drum('shaker', t, s % 2 ? 0.6 : 1); PLAY.drum('shaker', t + spb / 4, 0.4); if ([0, 2, 3, 5, 7].includes(s)) PLAY.drum('bell', t, 1); if (s === 0 || s === 4) PLAY.drum('low', t, 0.9); if ((s === 3 || s === 6) && R() < 0.75) PLAY.drum('talk', t, 1); if (solo && s === 7 && R() < 0.6) PLAY.drum('talk', t + spb / 4, 0.8); }
      }
    }
  }

  function set(name) { world = name; if (pref.mode === 'world' && ctx) apply(); }
  function bellTone(freq, vol = 0.05, dur = 3) { if (!ctx || !on) return; const t = ctx.currentTime; [1, 2.76, 5.4].forEach((r, k) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = freq * r; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol / (k + 1), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur / (k + 1)); o.connect(g); g.connect(sfx); o.start(t); o.stop(t + dur); }); }
  return {
    init, mood: set, get on() { return on; }, get pref() { return pref; }, get styleName() { return style ? style.name : ''; },
    toggle() { on = !on; if (!ctx) init(); else { master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.3); if (on) { ctx.resume(); nextT = ctx.currentTime + 0.1; } } return on; },
    setPref(p) { Object.assign(pref, p); store(); if (ctx) { apply(); music.gain.setTargetAtTime(pref.vol * duck, ctx.currentTime, 0.2); } if (!on) this.toggle(); },
    duck(d) { duck = d ? 0.28 : 1; if (ctx) music.gain.setTargetAtTime(pref.vol * duck, ctx.currentTime, 0.35); },
    preview(name) { if (!ctx) init(); const t = ctx.currentTime + 0.05, k = 62; if (name === 'drums') { [0, 0.25, 0.5, 0.75].forEach((d, i) => { PLAY.drum('shaker', t + d, 1); if (i % 2 === 0) PLAY.drum('low', t + d, 1); if (i === 1) PLAY.drum('talk', t + d, 1); PLAY.drum('bell', t + d, 0.8); }); return; }
      [0, 4, 7, 12].forEach((s, i) => PLAY[name](k + s, t + i * 0.18, 0.9, 1)); },
    async _offline(sec, p) { noiseBuf.b = null; ctx = new OfflineAudioContext(2, 44100 * sec, 44100); build(); master.gain.value = 1; Object.assign(pref, p); apply();
      const spb = 60 / style.bpm; for (let t = 0.1, b = 0; t < sec - 2; t += spb / 2, b++) playBeat(b, t, spb); return ctx.startRendering(); },
    fanfare() { if (!ctx || !on) return; const t = ctx.currentTime + 0.1, k = 58, sv = gainMul; gainMul = 1.6;
      [[0, 0, 0.3], [0.32, 4, 0.3], [0.64, 7, 0.3], [0.96, 12, 1.4], [2.5, 5, 0.3], [2.82, 9, 0.3], [3.14, 12, 0.3], [3.46, 17, 1.8]].forEach(([d, n, l]) => { PLAY.horn(k + n, t + d, l, 1); PLAY.horn(k + n - 12, t + d, l, 0.6); });
      [0.96, 3.46].forEach(d => { [0, 4, 7, 12].forEach(n => { PLAY.strings(k + n, t + d, 2, 1); PLAY.bells(k + n + 12, t + d + 0.05 * n, 2, 0.8); }); });
      for (let i = 0; i < 14; i++) PLAY.drum('low', t + 0.62 + i * 0.025, 0.25 + i / 20); PLAY.drum('low', t + 0.96, 1.2); PLAY.drum('low', t + 3.46, 1.2);
      gainMul = sv; },
    pop() { if (!ctx || !on) return; const t = ctx.currentTime, n = ctx.createBufferSource(); n.buffer = noiseBuf(); const bp = ctx.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 900 + Math.random() * 800; const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); n.connect(bp); bp.connect(g); g.connect(sfx); n.start(t, Math.random()); n.stop(t + 0.6);
      for (let i = 0; i < 6; i++) { const c = ctx.createBufferSource(); c.buffer = noiseBuf(); const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 4000; const e = ctx.createGain(), tt = t + 0.25 + Math.random() * 0.6; e.gain.setValueAtTime(0.05, tt); e.gain.exponentialRampToValueAtTime(0.001, tt + 0.04); c.connect(h); h.connect(e); e.connect(sfx); c.start(tt, Math.random()); c.stop(tt + 0.05); } },
    tap() { if (!ctx || !on) return; bellTone(880, 0.018, 0.6); },
    open() { if (!ctx || !on) return; const t = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter(), s = ctx.createBufferSource();
      const b = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      s.buffer = b; f.type = 'bandpass'; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(4000, t + 1); g.gain.value = 0.12; s.connect(f); f.connect(g); g.connect(sfx); s.start();
      setTimeout(() => { bellTone(523.25, 0.05, 4); bellTone(783.99, 0.03, 4); }, 600); }
  };
}
