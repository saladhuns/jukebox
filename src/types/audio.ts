export type TrackSource = 'demo' | 'local';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  source: TrackSource;
  coverUrl: string;
  coverIsObjectUrl?: boolean;
  hasEmbeddedCover?: boolean;
  file?: File;
  folder?: string;
  relativePath?: string;
  demoKey?: 'analog' | 'synth' | 'dub' | 'robot';
  waveform: number[];
  formatLabel: string;
  sizeBytes?: number;
  year?: string;
  genre?: string;
  trackNumber?: string;
  bpm?: string;
  tagVersion?: string;
  metadataLoaded?: boolean;
}

export type RepeatMode = 'off' | 'all' | 'one';

export type VisualizerMode = 'spectrum' | 'oscilloscope' | 'vu';

export type FilterMode = 'lowpass' | 'highpass' | 'bandpass' | 'notch';

export type ReverbSpace = 'studio' | 'hall' | 'cathedral' | 'plate' | 'spring';

export type VocoderWaveform = 'sawtooth' | 'square' | 'triangle' | 'chord';

export interface EqState {
  enabled: boolean;
  bands: number[]; // 10 bands in dB, range -12..+12
  presetId: string;
}

export interface FilterState {
  enabled: boolean;
  type: FilterMode;
  frequency: number; // Hz 60..18000
  q: number; // 0.5..18
}

export interface ReverbState {
  enabled: boolean;
  space: ReverbSpace;
  mix: number; // 0..1
  decay: number; // 0.4..6.0 seconds
  damping: number; // Hz 1500..16000
}

export interface VocoderState {
  enabled: boolean;
  mix: number; // 0..1
  pitch: number; // MIDI note 36..67 (C2..G4)
  waveform: VocoderWaveform;
  q: number; // 2..18 bandpass selectivity
  modulatorGain: number; // 0.5..3.0
  micActive: boolean;
  useHarmonicChord: boolean;
}

export interface DelayState {
  enabled: boolean;
  time: number; // 0.05..1.0 seconds
  feedback: number; // 0..0.85
  mix: number; // 0..1
  tone: number; // Hz 600..10000
  pingPong: boolean;
}

export interface ModulationState {
  enabled: boolean;
  chorusRate: number; // Hz 0.1..5.0
  chorusDepth: number; // 0..1
  chorusMix: number; // 0..1
  tremoloRate: number; // Hz 0.5..14
  tremoloDepth: number; // 0..1
}

export interface LoFiState {
  enabled: boolean;
  drive: number; // 0..1
  bitDepth: number; // 3..16 (16 = clean)
  vinylCrackle: number; // 0..1
  mix: number; // 0..1
}

export interface CompressorState {
  enabled: boolean;
  threshold: number; // -48..0 dB
  ratio: number; // 1..20
  attack: number; // 0.001..0.2 s
  release: number; // 0.05..1.0 s
  makeup: number; // 0..12 dB
}

export interface FxState {
  eq: EqState;
  filter: FilterState;
  reverb: ReverbState;
  vocoder: VocoderState;
  delay: DelayState;
  modulation: ModulationState;
  lofi: LoFiState;
  compressor: CompressorState;
}

export interface EqPreset {
  id: string;
  label: string;
  bands: number[];
}

export interface GlobalPreset {
  id: string;
  label: string;
  description: string;
  fx: FxState;
  custom?: boolean;
}

export type ActiveTab = 'deck' | 'effects' | 'library';

export type RackModuleId =
  | 'eq'
  | 'filter'
  | 'vocoder'
  | 'reverb'
  | 'delay'
  | 'modulation'
  | 'lofi'
  | 'compressor';
