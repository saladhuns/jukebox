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
  isStem?: boolean;
  stemLabel?: string;
  virtualBuffer?: AudioBuffer;
}

export type StemId = 'vocals' | 'bass' | 'drums' | 'instruments';

export interface StemMixChannel {
  gain: number; // 0..1.5
  pan: number; // -1..1
  muted: boolean;
  solo: boolean;
}

export type StemMixState = Record<StemId, StemMixChannel>;

export type StemSeparationPresetId = 'balanced' | 'karaoke' | 'acapella' | 'hq' | 'custom';

export interface StemSeparationSettings {
  presetId: StemSeparationPresetId;
  fftSize: 2048 | 4096;
  vocalLowHz: number; // 110..420 Hz
  vocalHighHz: number; // 2800..9000 Hz
  centerSelectivity: number; // 0.5..2.0 (Mid/Side + phase coherence tightness)
  vocalRemovalStrength: number; // 0.5..1.0 (mask strength for vocal/karaoke split)
  hpssStrength: number; // 0..1.5 (harmonic/percussive separation strength)
  bassCutoffHz: number; // 90..260 Hz
  smoothing: number; // 0..1 (temporal + spectral anti-artifact smoothing)
}

export interface SeparatedStemSet {
  sourceTrackId: string;
  sourceTitle: string;
  sourceArtist: string;
  coverUrl: string;
  sampleRate: number;
  duration: number;
  buffers: Record<StemId, AudioBuffer>;
  waveforms: Record<StemId, number[]>;
  settings?: StemSeparationSettings;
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

export interface LyricWord {
  text: string;
  start: number; // seconds
  end: number; // seconds
}

export interface LyricLine {
  start: number; // seconds
  end: number; // seconds
  text: string;
  words: LyricWord[];
  translation?: string;
}

export type LyricsSource = 'id3' | 'lrc' | 'manual' | 'transcribed';

export interface KaraokeLyrics {
  trackKey: string;
  source: LyricsSource;
  offsetSec: number; // positive = show lyrics earlier, negative = delay lyrics
  lines: LyricLine[];
  language?: string;
  translationLang?: string;
}

export type ActiveTab = 'deck' | 'karaoke' | 'stems' | 'effects' | 'library' | 'encoder' | 'youtube';

export type RackModuleId =
  | 'eq'
  | 'filter'
  | 'vocoder'
  | 'reverb'
  | 'delay'
  | 'modulation'
  | 'lofi'
  | 'compressor';
