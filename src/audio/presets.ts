import type { EqPreset, FxState, GlobalPreset, ReverbSpace } from '../types/audio';

export const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export const EQ_LABELS = ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', label: 'Plat', bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'bass', label: 'Basses', bands: [6, 5.5, 4, 2, 0, -1, 0, 1, 2, 2.5] },
  { id: 'rock', label: 'Rock', bands: [4.5, 3, 1.5, -1, -2, -0.5, 2, 3.5, 4, 3] },
  { id: 'jazz', label: 'Jazz', bands: [2.5, 2, 1, 1.5, -1, -1, 1, 2.5, 3.5, 4] },
  { id: 'electro', label: 'Électro', bands: [5, 4, 1.5, -1.5, -2.5, 0.5, 2.5, 3, 4.5, 5] },
  { id: 'vocal', label: 'Voix', bands: [-2, -2, -1, 1.5, 3.5, 4.5, 3.5, 1.5, -0.5, -1.5] },
  { id: 'radio', label: 'Radio AM', bands: [-12, -11, -8, -1, 4, 6, 4, -2, -9, -12] },
  { id: 'club', label: 'Club', bands: [7, 6, 3.5, 0, -2, -1, 1.5, 3, 4, 3] },
];

export const REVERB_SPACES: { id: ReverbSpace; label: string; defaultDecay: number; defaultDamping: number }[] = [
  { id: 'studio', label: 'Studio', defaultDecay: 0.9, defaultDamping: 7200 },
  { id: 'hall', label: 'Salle', defaultDecay: 2.3, defaultDamping: 5200 },
  { id: 'cathedral', label: 'Cathédrale', defaultDecay: 4.5, defaultDamping: 4000 },
  { id: 'plate', label: 'Plaque', defaultDecay: 1.9, defaultDamping: 8800 },
  { id: 'spring', label: 'Ressort', defaultDecay: 1.4, defaultDamping: 4600 },
];

export function createDefaultFxState(): FxState {
  return {
    eq: {
      enabled: true,
      bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      presetId: 'flat',
    },
    filter: {
      enabled: false,
      type: 'lowpass',
      frequency: 12000,
      q: 1.2,
    },
    reverb: {
      enabled: false,
      space: 'hall',
      mix: 0.3,
      decay: 2.2,
      damping: 5500,
    },
    vocoder: {
      enabled: false,
      mix: 0.85,
      pitch: 45, // A2
      waveform: 'sawtooth',
      q: 8,
      modulatorGain: 1.8,
      micActive: false,
      useHarmonicChord: true,
    },
    delay: {
      enabled: false,
      time: 0.32,
      feedback: 0.38,
      mix: 0.28,
      tone: 3800,
      pingPong: true,
    },
    modulation: {
      enabled: false,
      chorusRate: 1.1,
      chorusDepth: 0.45,
      chorusMix: 0.42,
      tremoloRate: 4.2,
      tremoloDepth: 0.0,
    },
    lofi: {
      enabled: false,
      drive: 0.25,
      bitDepth: 12,
      vinylCrackle: 0.28,
      mix: 0.65,
    },
    compressor: {
      enabled: true,
      threshold: -16,
      ratio: 3,
      attack: 0.012,
      release: 0.18,
      makeup: 1.5,
    },
  };
}

export function cloneFx(fx: FxState): FxState {
  return {
    eq: { ...fx.eq, bands: [...fx.eq.bands] },
    filter: { ...fx.filter },
    reverb: { ...fx.reverb },
    vocoder: { ...fx.vocoder, micActive: false },
    delay: { ...fx.delay },
    modulation: { ...fx.modulation },
    lofi: { ...fx.lofi },
    compressor: { ...fx.compressor },
  };
}

export const GLOBAL_PRESETS: GlobalPreset[] = [
  {
    id: 'pure',
    label: 'Pur',
    description: 'Écoute transparente sans coloration.',
    fx: (() => {
      const base = createDefaultFxState();
      base.eq.enabled = false;
      base.compressor.enabled = false;
      return base;
    })(),
  },
  {
    id: 'concert',
    label: 'Salle de concert',
    description: 'Espace ample, réverbération douce et chaleur acoustique.',
    fx: {
      ...createDefaultFxState(),
      eq: { enabled: true, presetId: 'jazz', bands: [2.5, 2, 1, 1.5, -1, -1, 1, 2.5, 3.5, 4] },
      reverb: { enabled: true, space: 'hall', mix: 0.38, decay: 2.8, damping: 4800 },
      compressor: { enabled: true, threshold: -18, ratio: 2.5, attack: 0.02, release: 0.25, makeup: 1.5 },
    },
  },
  {
    id: 'robot-vocoder',
    label: 'Robot Vocoder',
    description: 'Synthèse vocoder 12 bandes avec écho stéréo léger.',
    fx: {
      ...createDefaultFxState(),
      eq: { enabled: true, presetId: 'vocal', bands: [-2, -2, -1, 1.5, 3.5, 4.5, 3.5, 1.5, -0.5, -1.5] },
      vocoder: {
        enabled: true,
        mix: 0.92,
        pitch: 45,
        waveform: 'sawtooth',
        q: 9,
        modulatorGain: 2.2,
        micActive: false,
        useHarmonicChord: true,
      },
      delay: { enabled: true, time: 0.24, feedback: 0.32, mix: 0.22, tone: 4200, pingPong: true },
      reverb: { enabled: true, space: 'plate', mix: 0.22, decay: 1.8, damping: 7500 },
      compressor: { enabled: true, threshold: -20, ratio: 5, attack: 0.008, release: 0.14, makeup: 4 },
    },
  },
  {
    id: 'vinyl-65',
    label: 'Vinyle 1965',
    description: 'Craquement analogique, saturation à lampes et médiums chauds.',
    fx: {
      ...createDefaultFxState(),
      eq: { enabled: true, presetId: 'custom', bands: [-6, -2, 1.5, 2.5, 2, 1, -0.5, -2.5, -5, -8] },
      filter: { enabled: true, type: 'lowpass', frequency: 6200, q: 0.9 },
      lofi: { enabled: true, drive: 0.32, bitDepth: 11, vinylCrackle: 0.45, mix: 0.85 },
      reverb: { enabled: true, space: 'spring', mix: 0.18, decay: 1.2, damping: 4200 },
      compressor: { enabled: true, threshold: -18, ratio: 4, attack: 0.015, release: 0.2, makeup: 2.5 },
    },
  },
  {
    id: 'dub-night',
    label: 'Nuit Dub',
    description: 'Basses profondes, filtre passe-bas et écho ping-pong.',
    fx: {
      ...createDefaultFxState(),
      eq: { enabled: true, presetId: 'bass', bands: [6, 5.5, 4, 2, 0, -1, 0, 1, 2, 2.5] },
      filter: { enabled: true, type: 'lowpass', frequency: 2400, q: 3.2 },
      delay: { enabled: true, time: 0.375, feedback: 0.58, mix: 0.42, tone: 2100, pingPong: true },
      reverb: { enabled: true, space: 'cathedral', mix: 0.32, decay: 3.8, damping: 3200 },
      compressor: { enabled: true, threshold: -15, ratio: 4.5, attack: 0.01, release: 0.18, makeup: 2 },
    },
  },
  {
    id: 'radio-am',
    label: 'Radio AM',
    description: 'Bande passante étroite et grain de transmission vintage.',
    fx: {
      ...createDefaultFxState(),
      eq: { enabled: true, presetId: 'radio', bands: [-12, -11, -8, -1, 4, 6, 4, -2, -9, -12] },
      filter: { enabled: true, type: 'bandpass', frequency: 1250, q: 1.6 },
      lofi: { enabled: true, drive: 0.48, bitDepth: 7, vinylCrackle: 0.22, mix: 0.78 },
      compressor: { enabled: true, threshold: -24, ratio: 8, attack: 0.004, release: 0.12, makeup: 5 },
    },
  },
];
