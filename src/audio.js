// The car radio and the sound of the car. Created on the first tap, as browsers require.
import { createSynth } from './synth.js';
import { composeSong, STATIONS, STEPS } from './music.js';
import { CRUISE, FAST } from './drive.js';

export function createAudio() {
  let synth = null;
  let station = 0;
  let song = null;
  let songNumber = 0;
  let bar = 0;
  let step = 0;
  let nextTime = 0;
  let notes = 0;
  let timer = null;
  let suspended = false;
  const seed = Math.floor(Math.random() * 1e6);
  const volume = { music: 0.7, sfx: 0.6, muted: false };
  const mood = { speed: CRUISE, night: 0, desert: 0, rumble: 0 };
  let layer = 0; // how much the extra percussion and filter follow the drive, updated per bar
  let car = null;

  const load = () => {
    song = composeSong(station, songNumber, seed);
    bar = step = 0;
    synth.setTempo(song.bpm);
  };

  function schedule() {
    const { ctx } = synth;
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05; // fell behind: do not burst
    while (nextTime < ctx.currentTime + 0.2) {
      const stepSeconds = 60 / song.bpm / 4;
      if (step === 0) {
        // Changes land on the bar.
        layer = Math.max(0, Math.min(1, (mood.speed - CRUISE) / (FAST - CRUISE)));
        const cutoff = 11000 - mood.night * 5500 - mood.desert * 2500;
        synth.tone.frequency.setTargetAtTime(cutoff + layer * 4000, nextTime, 0.6);
      }
      for (const e of song.bars[bar].events) {
        if (e.step !== step || (e.voice === 'shaker' && layer < 0.25)) continue;
        synth.play(e, nextTime, stepSeconds);
        notes += 1;
      }
      nextTime += stepSeconds;
      step = (step + 1) % STEPS;
      if (step === 0 && ++bar === song.bars.length) {
        songNumber += 1;
        load();
      }
    }
  }

  // Engine, wind, sea and rumble strip: continuous sounds whose levels follow the car.
  function buildCar() {
    const { ctx, sfx, gain, filter, source, noise } = synth;
    const engineGain = gain(0, sfx);
    const engineTone = filter('lowpass', 320, engineGain, 3);
    const engine = [['sawtooth', 1], ['sawtooth', 1.007], ['square', 0.5]].map(([type, ratio]) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.connect(engineTone);
      o.start();
      return { o, ratio };
    });
    const bed = (type, frequency) => {
      const g = gain(0, sfx);
      const f = filter(type, frequency, g);
      source(noise, f, true).start();
      return { g, f };
    };
    return { engine, engineGain, engineTone, wind: bed('bandpass', 700), sea: bed('lowpass', 420), strip: bed('lowpass', 130) };
  }

  const apply = () => {
    if (!synth) return;
    synth.master.gain.value = volume.muted ? 0 : 0.85;
    synth.music.gain.value = volume.music;
    synth.sfx.gain.value = volume.sfx;
  };

  return {
    volume,
    start() {
      if (synth) return synth.ctx.state === 'suspended' && !suspended ? synth.ctx.resume() : null;
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return null;
      // On iPhone this asks to be treated as media playback rather than a ringtone.
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      synth = createSynth(new Context());
      car = buildCar();
      apply();
      load();
      schedule();
      timer = setInterval(() => !suspended && schedule(), 40);
      return synth.ctx.resume();
    },
    apply,
    station: () => STATIONS[station].name,
    nextStation() {
      station = (station + 1) % STATIONS.length;
      if (synth) {
        synth.tune(synth.ctx.currentTime);
        nextTime = synth.ctx.currentTime + 0.45;
        load();
      }
      return STATIONS[station].name;
    },
    setStation(index) {
      station = ((index % STATIONS.length) + STATIONS.length) % STATIONS.length;
      if (synth) load();
    },
    stationIndex: () => station,
    update({ speed, night, desert, rumble }, time) {
      Object.assign(mood, { speed, night, desert, rumble });
      if (!synth || suspended) return;
      const t = synth.ctx.currentTime;
      const set = (param, value) => param.setTargetAtTime(value, t, 0.15);
      const pitch = 34 + speed * 1.35;
      for (const { o, ratio } of car.engine) set(o.frequency, pitch * ratio);
      set(car.engineTone.frequency, 180 + speed * 7);
      set(car.engineGain.gain, speed > 0.5 ? 0.05 + speed * 0.0009 : 0.04);
      set(car.wind.g.gain, (speed / FAST) ** 2 * 0.12);
      set(car.sea.g.gain, (1 - desert) * (0.09 + 0.07 * Math.sin(time * 0.7)));
      set(car.strip.g.gain, rumble * (0.35 + 0.25 * Math.sin(time * 60)));
    },
    suspend(hidden) {
      suspended = hidden;
      if (!synth) return;
      if (hidden) synth.ctx.suspend();
      else synth.ctx.resume();
    },
    stats: () => ({ state: synth?.ctx.state ?? 'none', notes, station: STATIONS[station].id }),
    stop: () => clearInterval(timer),
  };
}
