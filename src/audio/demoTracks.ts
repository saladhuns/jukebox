import type { Track } from '../types/audio';
import { midiToFreq } from '../utils/format';

export const DEMO_TRACK_DEFS: Track[] = [
  {
    id: 'demo-analog',
    title: 'Nuit Analogique',
    artist: 'Studio Sonore',
    album: 'Sessions Magnétiques',
    duration: 24,
    source: 'demo',
    demoKey: 'analog',
    coverUrl: './src/assets/images/cover_nuit_analogique_1797713302293.jpg',
    waveform: [],
    formatLabel: 'STEREO 44.1k',
  },
  {
    id: 'demo-synth',
    title: 'Impulsion Synthé',
    artist: 'Atelier Ondes',
    album: 'Architecture Dorée',
    duration: 22,
    source: 'demo',
    demoKey: 'synth',
    coverUrl: './src/assets/images/cover_impulsion_synthe_1797713303759.jpg',
    waveform: [],
    formatLabel: 'STEREO 44.1k',
  },
  {
    id: 'demo-dub',
    title: 'Vague Dub',
    artist: 'Horizon Basse',
    album: 'Chambre d’Écho',
    duration: 24,
    source: 'demo',
    demoKey: 'dub',
    coverUrl: './src/assets/images/cover_vague_dub_1797713301873.jpg',
    waveform: [],
    formatLabel: 'STEREO 44.1k',
  },
  {
    id: 'demo-robot',
    title: 'Voix de Ruban',
    artist: 'Collectif Formant',
    album: 'Modulation Vocale',
    duration: 20,
    source: 'demo',
    demoKey: 'robot',
    coverUrl: './src/assets/images/cover_voix_robotique_1797713303468.jpg',
    waveform: [],
    formatLabel: 'STEREO 44.1k',
  },
];

export function extractWaveform(buffer: AudioBuffer, samples = 96): number[] {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const blockSize = Math.max(1, Math.floor(ch0.length / samples));
  const peaks: number[] = [];
  let maxPeak = 0.001;

  for (let i = 0; i < samples; i++) {
    const start = i * blockSize;
    const end = Math.min(ch0.length, start + blockSize);
    let sum = 0;
    let count = 0;
    const step = Math.max(1, Math.floor((end - start) / 128));
    for (let j = start; j < end; j += step) {
      const v = Math.max(Math.abs(ch0[j]), Math.abs(ch1[j]));
      sum += v;
      count++;
    }
    const avg = count > 0 ? sum / count : 0;
    peaks.push(avg);
    if (avg > maxPeak) maxPeak = avg;
  }

  return peaks.map((p) => Math.max(0.08, Math.min(1, p / maxPeak)));
}

function createNoiseBuffer(ctx: BaseAudioContext, seconds = 1): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

function scheduleKick(ctx: OfflineAudioContext, dest: AudioNode, time: number, gainPeak = 0.62, fStart = 148, fEnd = 42) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(fStart, time);
  osc.frequency.exponentialRampToValueAtTime(fEnd, time + 0.14);
  g.gain.setValueAtTime(gainPeak, time);
  g.gain.exponentialRampToValueAtTime(0.001, time + 0.34);
  osc.connect(g);
  g.connect(dest);
  osc.start(time);
  osc.stop(time + 0.36);
}

function scheduleSnare(ctx: OfflineAudioContext, noiseBuf: AudioBuffer, dest: AudioNode, time: number, vol = 0.28) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1850;
  bp.Q.value = 0.85;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, time);
  g.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
  src.connect(bp);
  bp.connect(g);
  g.connect(dest);
  src.start(time);
  src.stop(time + 0.2);

  const body = ctx.createOscillator();
  const bg = ctx.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime(210, time);
  body.frequency.exponentialRampToValueAtTime(110, time + 0.08);
  bg.gain.setValueAtTime(vol * 0.6, time);
  bg.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
  body.connect(bg);
  bg.connect(dest);
  body.start(time);
  body.stop(time + 0.1);
}

function scheduleHat(ctx: OfflineAudioContext, noiseBuf: AudioBuffer, dest: AudioNode, time: number, vol = 0.09, open = false) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 7200;
  const g = ctx.createGain();
  const dur = open ? 0.18 : 0.055;
  g.gain.setValueAtTime(vol, time);
  g.gain.exponentialRampToValueAtTime(0.001, time + dur);
  src.connect(hp);
  hp.connect(g);
  g.connect(dest);
  src.start(time);
  src.stop(time + dur + 0.02);
}

async function renderAnalogTrack(sampleRate: number): Promise<AudioBuffer> {
  const duration = 24;
  const bpm = 96;
  const beat = 60 / bpm;
  const ctx = new OfflineAudioContext(2, Math.floor(sampleRate * duration), sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.72;
  master.connect(ctx.destination);

  const noiseBuf = createNoiseBuffer(ctx, 0.5);

  // Warm Rhodes-style chords (Dm9 - G13 - Cmaj9 - A7alt)
  const chords = [
    [50, 57, 60, 64, 69],
    [43, 53, 59, 62, 69],
    [48, 55, 59, 62, 67],
    [45, 55, 61, 64, 67],
  ];
  const bassNotes = [38, 43, 36, 33];

  const barDur = beat * 4;
  const bars = Math.ceil(duration / barDur);

  for (let b = 0; b < bars; b++) {
    const t0 = b * barDur;
    const chord = chords[b % chords.length];
    const bass = bassNotes[b % bassNotes.length];

    // Electric piano pad
    chord.forEach((note, idx) => {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const pan = ctx.createStereoPanner();
      const g = ctx.createGain();

      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.value = midiToFreq(note);
      osc2.frequency.value = midiToFreq(note) * 2;
      osc.detune.value = (idx - 2) * 3.5;

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, t0);
      lp.frequency.exponentialRampToValueAtTime(520, t0 + barDur * 0.95);

      pan.pan.value = ((idx / Math.max(1, chord.length - 1)) * 2 - 1) * 0.45;
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.075, t0 + 0.045);
      g.gain.exponentialRampToValueAtTime(0.015, t0 + barDur * 0.96);

      const g2 = ctx.createGain();
      g2.gain.value = 0.25;

      osc.connect(lp);
      osc2.connect(g2);
      g2.connect(lp);
      lp.connect(g);
      g.connect(pan);
      pan.connect(master);

      osc.start(t0);
      osc2.start(t0);
      osc.stop(Math.min(duration, t0 + barDur));
      osc2.stop(Math.min(duration, t0 + barDur));
    });

    // Bass groove
    const bassHits = [0, 1.5, 2.5, 3.25];
    bassHits.forEach((offset, i) => {
      const t = t0 + offset * beat;
      if (t >= duration) return;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = midiToFreq(bass + (i === 3 ? 7 : 0));
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, t);
      lp.frequency.exponentialRampToValueAtTime(140, t + 0.35);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(Math.min(duration, t + 0.45));
    });

    // Drum loop
    for (let step = 0; step < 8; step++) {
      const t = t0 + step * (beat * 0.5);
      if (t >= duration) continue;
      if (step === 0 || step === 3 || step === 5) scheduleKick(ctx, master, t, step === 0 ? 0.58 : 0.42);
      if (step === 2 || step === 6) scheduleSnare(ctx, noiseBuf, master, t, 0.22);
      scheduleHat(ctx, noiseBuf, master, t, step % 2 === 0 ? 0.08 : 0.05, step === 7);
    }

    // Subtle lead motif
    const motif = [0, 2, 3, 4];
    motif.forEach((ci, idx) => {
      const t = t0 + (0.5 + idx * 0.75) * beat;
      if (t >= duration) return;
      const note = chord[ci % chord.length] + 12;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      const pan = ctx.createStereoPanner();
      osc.type = 'sine';
      osc.frequency.value = midiToFreq(note);
      lp.type = 'lowpass';
      lp.frequency.value = 2400;
      pan.pan.value = idx % 2 === 0 ? -0.3 : 0.3;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(lp);
      lp.connect(g);
      g.connect(pan);
      pan.connect(master);
      osc.start(t);
      osc.stop(Math.min(duration, t + 0.45));
    });
  }

  return ctx.startRendering();
}

async function renderSynthTrack(sampleRate: number): Promise<AudioBuffer> {
  const duration = 22;
  const bpm = 120;
  const beat = 60 / bpm;
  const ctx = new OfflineAudioContext(2, Math.floor(sampleRate * duration), sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.65;
  master.connect(ctx.destination);

  const noiseBuf = createNoiseBuffer(ctx, 0.5);
  const roots = [45, 41, 48, 43]; // Am - F - C - G
  const arpOffsets = [0, 7, 12, 15, 12, 7, 10, 7];
  const barDur = beat * 4;
  const totalSteps = Math.floor(duration / (beat * 0.25));

  for (let s = 0; s < totalSteps; s++) {
    const t = s * (beat * 0.25);
    const barIdx = Math.floor(t / barDur);
    const root = roots[barIdx % roots.length];
    const stepInBar = s % 16;

    // 4-on-the-floor kick
    if (stepInBar % 4 === 0) {
      scheduleKick(ctx, master, t, 0.6, 170, 44);
    }
    // Snare on 2 & 4
    if (stepInBar === 4 || stepInBar === 12) {
      scheduleSnare(ctx, noiseBuf, master, t, 0.28);
    }
    // Offbeat hats
    if (stepInBar % 2 === 1) {
      scheduleHat(ctx, noiseBuf, master, t, 0.085, stepInBar % 4 === 2);
    }

    // Driving octave bass
    if (stepInBar % 2 === 0) {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = midiToFreq(root - 12 + (stepInBar % 4 === 2 ? 12 : 0));
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(980, t);
      lp.frequency.exponentialRampToValueAtTime(220, t + 0.19);
      lp.Q.value = 3.2;
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(Math.min(duration, t + 0.24));
    }

    // Shimmering stereo arpeggio
    const arpNote = root + 12 + arpOffsets[stepInBar % arpOffsets.length];
    const aOsc = ctx.createOscillator();
    const aLp = ctx.createBiquadFilter();
    const aGain = ctx.createGain();
    const aPan = ctx.createStereoPanner();
    aOsc.type = 'square';
    aOsc.frequency.value = midiToFreq(arpNote);
    aLp.type = 'lowpass';
    aLp.frequency.setValueAtTime(2800 + Math.sin(s * 0.22) * 1400, t);
    aLp.frequency.exponentialRampToValueAtTime(600, t + 0.14);
    aLp.Q.value = 2.5;
    aPan.pan.value = Math.sin(s * 0.7) * 0.55;
    aGain.gain.setValueAtTime(0.08, t);
    aGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    aOsc.connect(aLp);
    aLp.connect(aGain);
    aGain.connect(aPan);
    aPan.connect(master);
    aOsc.start(t);
    aOsc.stop(Math.min(duration, t + 0.18));
  }

  return ctx.startRendering();
}

async function renderDubTrack(sampleRate: number): Promise<AudioBuffer> {
  const duration = 24;
  const bpm = 78;
  const beat = 60 / bpm;
  const ctx = new OfflineAudioContext(2, Math.floor(sampleRate * duration), sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.75;
  master.connect(ctx.destination);

  const noiseBuf = createNoiseBuffer(ctx, 0.5);
  const barDur = beat * 4;
  const bars = Math.ceil(duration / barDur);
  const progression = [
    { bass: 31, chord: [55, 58, 62, 65] }, // Gm7
    { bass: 31, chord: [55, 58, 62, 65] },
    { bass: 34, chord: [53, 58, 62, 65] }, // Bb
    { bass: 36, chord: [55, 60, 63, 67] }, // Cm7
  ];

  // Built-in dub delay bus
  const delayL = ctx.createDelay(1);
  delayL.delayTime.value = beat * 0.75;
  const delayFb = ctx.createGain();
  delayFb.gain.value = 0.42;
  const delayLp = ctx.createBiquadFilter();
  delayLp.type = 'lowpass';
  delayLp.frequency.value = 1800;
  const delayOut = ctx.createGain();
  delayOut.gain.value = 0.4;
  delayL.connect(delayLp);
  delayLp.connect(delayFb);
  delayFb.connect(delayL);
  delayLp.connect(delayOut);
  delayOut.connect(master);

  for (let b = 0; b < bars; b++) {
    const t0 = b * barDur;
    const item = progression[b % progression.length];

    // Deep sub bassline
    [0, 1.5, 2.75].forEach((offset, i) => {
      const t = t0 + offset * beat;
      if (t >= duration) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = midiToFreq(item.bass + (i === 2 ? 3 : 0));
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.42, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + beat * 1.1);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(Math.min(duration, t + beat * 1.15));
    });

    // Offbeat dub chord skanks
    [0.5, 1.5, 2.5, 3.5].forEach((offset) => {
      const t = t0 + offset * beat;
      if (t >= duration) return;
      item.chord.forEach((note, idx) => {
        const osc = ctx.createOscillator();
        const bp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        const pan = ctx.createStereoPanner();
        osc.type = 'sawtooth';
        osc.frequency.value = midiToFreq(note);
        bp.type = 'bandpass';
        bp.frequency.value = 1150;
        bp.Q.value = 1.8;
        pan.pan.value = idx % 2 === 0 ? -0.4 : 0.4;
        g.gain.setValueAtTime(0.075, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(bp);
        bp.connect(g);
        g.connect(pan);
        pan.connect(master);
        if (offset === 1.5 || offset === 3.5) {
          g.connect(delayL);
        }
        osc.start(t);
        osc.stop(Math.min(duration, t + 0.16));
      });
    });

    // One-drop percussion
    scheduleKick(ctx, master, t0 + 2 * beat, 0.65, 130, 38);
    scheduleSnare(ctx, noiseBuf, master, t0 + 2 * beat, 0.25);
    scheduleKick(ctx, master, t0, 0.35, 110, 40);
    for (let h = 0; h < 8; h++) {
      scheduleHat(ctx, noiseBuf, master, t0 + h * beat * 0.5, h % 2 === 1 ? 0.08 : 0.04);
    }
  }

  return ctx.startRendering();
}

async function renderRobotTrack(sampleRate: number): Promise<AudioBuffer> {
  const duration = 20;
  const bpm = 108;
  const beat = 60 / bpm;
  const ctx = new OfflineAudioContext(2, Math.floor(sampleRate * duration), sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.72;
  master.connect(ctx.destination);

  const noiseBuf = createNoiseBuffer(ctx, 0.5);

  // Rhythmic speech-like formant syllables — ideal for testing the Vocoder & Filter!
  const vowels = [
    { f1: 730, f2: 1090, f3: 2440 }, // A
    { f1: 530, f2: 1840, f3: 2480 }, // E
    { f1: 270, f2: 2290, f3: 3010 }, // I
    { f1: 570, f2: 840, f3: 2410 }, // O
    { f1: 300, f2: 870, f3: 2240 }, // U
  ];
  const melody = [57, 60, 62, 64, 60, 57, 55, 57, 60, 64, 67, 64, 62, 60, 57, 55];

  const totalSteps = Math.floor(duration / (beat * 0.5));
  for (let s = 0; s < totalSteps; s++) {
    const t = s * (beat * 0.5);
    const stepInBar = s % 8;

    // Tight crisp drums
    if (stepInBar === 0 || stepInBar === 4) scheduleKick(ctx, master, t, 0.55, 160, 48);
    if (stepInBar === 2 || stepInBar === 6) scheduleSnare(ctx, noiseBuf, master, t, 0.24);
    scheduleHat(ctx, noiseBuf, master, t, stepInBar % 2 === 0 ? 0.065 : 0.09);

    // Formant vocal lead
    const note = melody[s % melody.length];
    const vowel = vowels[s % vowels.length];
    const src = ctx.createOscillator();
    src.type = 'sawtooth';
    src.frequency.setValueAtTime(midiToFreq(note), t);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, t);
    env.gain.linearRampToValueAtTime(0.2, t + 0.025);
    env.gain.exponentialRampToValueAtTime(0.001, t + beat * 0.44);

    [
      { freq: vowel.f1, gain: 0.7 },
      { freq: vowel.f2, gain: 0.55 },
      { freq: vowel.f3, gain: 0.28 },
    ].forEach((formant) => {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = formant.freq;
      bp.Q.value = 6.5;
      const fg = ctx.createGain();
      fg.gain.value = formant.gain;
      src.connect(bp);
      bp.connect(fg);
      fg.connect(env);
    });

    env.connect(master);
    src.start(t);
    src.stop(Math.min(duration, t + beat * 0.48));
  }

  return ctx.startRendering();
}

export async function renderDemoTrackBuffer(
  key: 'analog' | 'synth' | 'dub' | 'robot',
  sampleRate = 44100
): Promise<AudioBuffer> {
  switch (key) {
    case 'analog':
      return renderAnalogTrack(sampleRate);
    case 'synth':
      return renderSynthTrack(sampleRate);
    case 'dub':
      return renderDubTrack(sampleRate);
    case 'robot':
      return renderRobotTrack(sampleRate);
  }
}
