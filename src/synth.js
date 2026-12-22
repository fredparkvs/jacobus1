// Analog-style voices and effects built with Web Audio. No samples.
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

function noiseBuffer(ctx, seconds) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}
// A reverb tail made of decaying noise. gated cuts it off sharply, the 80s drum sound.
function impulse(ctx, seconds, gated) {
  const buffer = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) {
      const t = i / data.length;
      const env = gated ? (t < 0.8 ? 1 - t * 0.4 : (1 - t) * 3) : (1 - t) ** 2.6;
      data[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return buffer;
}

export function createSynth(ctx) {
  const gain = (value, to) => {
    const g = ctx.createGain();
    g.gain.value = value;
    if (to) g.connect(to);
    return g;
  };
  const filter = (type, frequency, to, Q = 0.7) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = Q;
    if (to) f.connect(to);
    return f;
  };
  const source = (buffer, to, loop = false) => {
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = loop;
    s.connect(to);
    return s;
  };

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -16;
  compressor.ratio.value = 4;
  compressor.connect(ctx.destination);
  const master = gain(0.85, compressor);
  const music = gain(0.7, master);
  const sfx = gain(0.6, master);
  const tone = filter('lowpass', 12000, music); // opens and closes with the time of day

  const reverb = ctx.createConvolver();
  reverb.buffer = impulse(ctx, 2.2, false);
  reverb.connect(gain(0.3, tone));
  const gate = ctx.createConvolver();
  gate.buffer = impulse(ctx, 0.28, true);
  gate.connect(gain(0.35, tone));
  const echo = ctx.createDelay(1);
  const feedback = gain(0.34);
  echo.connect(filter('lowpass', 2600, feedback));
  feedback.connect(echo);
  echo.connect(gain(0.28, tone));

  // Chorus for the pads: two slowly wobbling short delays.
  const chorus = gain(1);
  chorus.connect(tone);
  for (const [base, rate] of [[0.017, 0.33], [0.024, 0.21]]) {
    const d = ctx.createDelay(0.1);
    d.delayTime.value = base;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = rate;
    lfo.connect(gain(0.004, d.delayTime));
    lfo.start();
    chorus.connect(d);
    d.connect(gain(0.6, tone));
  }

  const noise = noiseBuffer(ctx, 2);

  // Oscillators through an envelope; returns nothing, everything stops by itself.
  function voice({ types, detune = 0, freq, t, dur, peak, attack, release, cutoff, sweep, to, sends = [], vibrato = 0 }) {
    const env = gain(0);
    const lp = filter('lowpass', cutoff, env, 2);
    if (sweep) lp.frequency.setTargetAtTime(sweep, t, dur * 0.4);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(peak, t + attack);
    env.gain.setTargetAtTime(peak * 0.7, t + attack, 0.2);
    env.gain.setTargetAtTime(0, t + dur, release / 3);
    env.connect(to);
    for (const [bus, amount] of sends) env.connect(gain(amount, bus));
    const end = t + dur + release * 2;
    types.forEach((type, k) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = (k - (types.length - 1) / 2) * detune;
      if (vibrato) {
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 5.2;
        lfo.connect(gain(vibrato, o.detune));
        lfo.start(t + Math.min(0.25, dur / 2));
        lfo.stop(end);
      }
      o.connect(lp);
      o.start(t);
      o.stop(end);
    });
  }

  function hit(t, type, frequency, peak, decay, sends = []) {
    const env = gain(0, tone);
    env.gain.setValueAtTime(peak, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + decay);
    for (const [bus, amount] of sends) env.connect(gain(amount, bus));
    const s = source(noise, filter(type, frequency, env));
    s.start(t, Math.random());
    s.stop(t + decay + 0.02);
  }

  const voices = {
    bass: (f, t, dur, v) => voice({ types: ['sawtooth', 'square'], detune: 7, freq: f, t, dur: dur * 0.85, peak: v * 0.2, attack: 0.008, release: 0.08, cutoff: 1400, sweep: 260, to: tone }),
    arp: (f, t, dur, v) => voice({ types: ['square'], freq: f, t, dur: dur * 0.6, peak: v * 0.11, attack: 0.005, release: 0.1, cutoff: 3600, sweep: 900, to: tone, sends: [[echo, 0.7]] }),
    pad: (f, t, dur, v) => voice({ types: ['sawtooth', 'sawtooth', 'sawtooth'], detune: 11, freq: f, t, dur, peak: v * 0.055, attack: 0.5, release: 0.9, cutoff: 1700, to: chorus, sends: [[reverb, 0.5]] }),
    lead: (f, t, dur, v) => voice({ types: ['sawtooth', 'triangle'], detune: 9, freq: f, t, dur: dur * 0.9, peak: v * 0.14, attack: 0.03, release: 0.25, cutoff: 3200, to: tone, sends: [[echo, 0.6], [reverb, 0.4]], vibrato: 14 }),
    kick: (f, t, dur, v) => {
      const o = ctx.createOscillator();
      const env = gain(0, tone);
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
      env.gain.setValueAtTime(v * 0.6, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      o.connect(env);
      o.start(t);
      o.stop(t + 0.3);
    },
    snare: (f, t, dur, v) => hit(t, 'bandpass', 1900, v * 0.45, 0.16, [[gate, 1]]),
    hat: (f, t, dur, v) => hit(t, 'highpass', 8000, v * 0.3, 0.05),
    shaker: (f, t, dur, v) => hit(t, 'highpass', 6000, v * 0.3, 0.035),
  };

  return {
    ctx, master, music, sfx, tone, noise, filter, gain, source,
    setTempo(bpm) {
      echo.delayTime.value = (60 / bpm) * 0.75;
    },
    play(event, t, stepSeconds) {
      voices[event.voice](hz(event.midi), t, event.len * stepSeconds, event.vel);
    },
    // Short burst of radio static and a whistle between stations.
    tune(t) {
      const env = gain(0, sfx);
      env.gain.setValueAtTime(0.25, t);
      env.gain.linearRampToValueAtTime(0, t + 0.45);
      const band = filter('bandpass', 700, env, 3);
      band.frequency.exponentialRampToValueAtTime(4200, t + 0.4);
      const s = source(noise, band);
      s.start(t);
      s.stop(t + 0.5);
    },
  };
}
