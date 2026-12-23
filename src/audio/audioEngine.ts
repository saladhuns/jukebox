import type { FxState, ReverbSpace, StemId, StemMixState } from '../types/audio';
import { midiToFreq } from '../utils/format';
import { EQ_FREQUENCIES } from './presets';

// 12 logarithmic vocoder band center frequencies spanning speech & synth presence
const VOCODER_BANDS = [120, 210, 320, 470, 660, 920, 1280, 1750, 2400, 3300, 4600, 6600];

function makeSaturationCurve(drive: number): Float32Array<ArrayBuffer> {
  const n = 2048;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const k = 1 + drive * 28;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

function makeBitcrushCurve(bitDepth: number): Float32Array<ArrayBuffer> {
  const n = 2048;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const bits = Math.max(2, Math.min(16, Math.round(bitDepth)));
  if (bits >= 16) {
    for (let i = 0; i < n; i++) {
      curve[i] = (i * 2) / n - 1;
    }
    return curve;
  }
  const steps = Math.pow(2, bits - 1);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.round(x * steps) / steps;
  }
  return curve;
}

function makeRectifierCurve(): Float32Array<ArrayBuffer> {
  const n = 1024;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.abs(x);
  }
  return curve;
}

function generateImpulseResponse(
  ctx: AudioContext,
  space: ReverbSpace,
  decay: number,
  damping: number
): AudioBuffer {
  const sr = ctx.sampleRate;
  const length = Math.max(Math.floor(sr * 0.3), Math.floor(sr * Math.min(6, Math.max(0.4, decay))));
  const ir = ctx.createBuffer(2, length, sr);

  const dampRatio = Math.max(0.15, Math.min(0.95, damping / 16000));

  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let lpState = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      let env = Math.pow(1 - t, space === 'cathedral' ? 2.4 : space === 'studio' ? 3.2 : 2.7);
      let sample = Math.random() * 2 - 1;

      if (space === 'spring') {
        // Metallic chirp spring modulation
        const chirp = Math.sin(i * 0.045 + Math.sin(i * 0.0009) * 18);
        sample = sample * 0.65 + chirp * 0.35 * Math.pow(1 - t, 1.8);
      } else if (space === 'plate') {
        // Dense smooth bright onset
        if (i < sr * 0.015) env *= i / (sr * 0.015);
      } else if (space === 'hall' || space === 'cathedral') {
        // Short pre-delay for spacious realism
        const pre = Math.floor(sr * (space === 'cathedral' ? 0.032 : 0.018));
        if (i < pre) {
          data[i] = 0;
          continue;
        }
      }

      // Simple 1-pole damping lowpass
      lpState = lpState + (sample - lpState) * (dampRatio * (1 - t * 0.65));
      data[i] = lpState * env;
    }
  }
  return ir;
}

function generateVinylCrackleBuffer(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = sr * 4;
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // Gentle warm tape/vinyl hiss
      const hiss = (Math.random() * 2 - 1) * 0.012;
      last = last * 0.92 + hiss * 0.08;
      // Sparse crackle & dust pops
      let pop = 0;
      const r = Math.random();
      if (r > 0.99945) pop = (Math.random() * 2 - 1) * 0.45;
      else if (r > 0.9982) pop = (Math.random() * 2 - 1) * 0.11;
      data[i] = Math.max(-1, Math.min(1, last * 4.5 + pop));
    }
  }
  return buf;
}

export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private currentBuffer: AudioBuffer | null = null;
  // Multi-stem synchronized playback mode
  private stemMode = false;
  private stemBuffers: Record<StemId, AudioBuffer> | null = null;
  private stemMix: StemMixState | null = null;
  private stemSources: Partial<Record<StemId, AudioBufferSourceNode>> = {};
  private stemGains: Partial<Record<StemId, GainNode>> = {};
  private stemPanners: Partial<Record<StemId, StereoPannerNode>> = {};
  private isPlaying = false;
  private startContextTime = 0;
  private pauseOffset = 0;
  private playbackRate = 1;
  private volume = 0.85;
  private muted = false;
  private onEndedCallback: (() => void) | null = null;

  // DSP graph nodes
  private inputBus: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private eqNodes: BiquadFilterNode[] = [];

  // Lo-fi / Saturation / Vinyl
  private lofiDryGain: GainNode | null = null;
  private lofiWetGain: GainNode | null = null;
  private satShaper: WaveShaperNode | null = null;
  private crushShaper: WaveShaperNode | null = null;
  private vinylSource: AudioBufferSourceNode | null = null;
  private vinylGain: GainNode | null = null;

  // 12-band Channel Vocoder
  private vocDryGain: GainNode | null = null;
  private vocWetGain: GainNode | null = null;
  private vocModInput: GainNode | null = null;
  private vocModBus: GainNode | null = null;
  private vocCarrierGain: GainNode | null = null;
  private vocCarrierOscs: OscillatorNode[] = [];
  private vocModFilters: BiquadFilterNode[] = [];
  private vocCarFilters: BiquadFilterNode[] = [];
  private vocBandGains: GainNode[] = [];
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private lastVocConfig = { pitch: -1, waveform: '', useHarmonicChord: false };

  // Chorus / Tremolo modulation
  private modInput: GainNode | null = null;
  private chorusDry: GainNode | null = null;
  private chorusWet: GainNode | null = null;
  private chorusDelayL: DelayNode | null = null;
  private chorusDelayR: DelayNode | null = null;
  private chorusLfo: OscillatorNode | null = null;
  private chorusDepthL: GainNode | null = null;
  private chorusDepthR: GainNode | null = null;
  private tremoloGain: GainNode | null = null;
  private tremoloLfo: OscillatorNode | null = null;
  private tremoloDepthGain: GainNode | null = null;

  // Delay (Stereo / Ping-Pong)
  private delayInput: GainNode | null = null;
  private delayDry: GainNode | null = null;
  private delayWet: GainNode | null = null;
  private delayNodeL: DelayNode | null = null;
  private delayNodeR: DelayNode | null = null;
  private delayFbL: GainNode | null = null;
  private delayFbR: GainNode | null = null;
  private delayToneL: BiquadFilterNode | null = null;
  private delayToneR: BiquadFilterNode | null = null;
  private delayOutputMerge: ChannelMergerNode | null = null;

  // Reverb (Convolution)
  private revInput: GainNode | null = null;
  private revDry: GainNode | null = null;
  private revWet: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private revDampFilter: BiquadFilterNode | null = null;
  private lastIrKey = '';

  // Compressor + Output
  private compInput: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private makeupGain: GainNode | null = null;
  private masterGain: GainNode | null = null;

  // Analysers
  public mainAnalyser: AnalyserNode | null = null;
  public leftAnalyser: AnalyserNode | null = null;
  public rightAnalyser: AnalyserNode | null = null;

  private lastFx: FxState | null = null;

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.buildGraph(this.ctx);
      if (this.lastFx) {
        this.applyFx(this.lastFx);
      }
      this.applyMasterVolume();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getSampleRate(): number {
    return this.ctx?.sampleRate ?? 44100;
  }

  public setOnEnded(cb: (() => void) | null) {
    this.onEndedCallback = cb;
  }

  private buildGraph(ctx: AudioContext) {
    // 1. Input -> Multimode Filter
    this.inputBus = ctx.createGain();
    this.filterNode = ctx.createBiquadFilter();
    this.filterNode.type = 'lowpass';
    this.filterNode.frequency.value = 20000;
    this.filterNode.Q.value = 0.7;
    this.inputBus.connect(this.filterNode);

    // 2. 10-band EQ chain
    let prev: AudioNode = this.filterNode;
    this.eqNodes = EQ_FREQUENCIES.map((freq, idx) => {
      const f = ctx.createBiquadFilter();
      if (idx === 0) f.type = 'lowshelf';
      else if (idx === EQ_FREQUENCIES.length - 1) f.type = 'highshelf';
      else f.type = 'peaking';
      f.frequency.value = freq;
      f.Q.value = 1.4;
      f.gain.value = 0;
      prev.connect(f);
      prev = f;
      return f;
    });

    // 3. Lo-Fi / Saturation / Bitcrusher / Vinyl
    const lofiSplit = prev;
    const lofiSum = ctx.createGain();
    this.lofiDryGain = ctx.createGain();
    this.lofiWetGain = ctx.createGain();
    this.satShaper = ctx.createWaveShaper();
    this.satShaper.oversample = '2x';
    this.satShaper.curve = makeSaturationCurve(0);
    this.crushShaper = ctx.createWaveShaper();
    this.crushShaper.curve = makeBitcrushCurve(16);

    lofiSplit.connect(this.lofiDryGain);
    this.lofiDryGain.connect(lofiSum);

    lofiSplit.connect(this.satShaper);
    this.satShaper.connect(this.crushShaper);
    this.crushShaper.connect(this.lofiWetGain);
    this.lofiWetGain.connect(lofiSum);

    // Looping vinyl crackle generator
    this.vinylGain = ctx.createGain();
    this.vinylGain.gain.value = 0;
    this.vinylSource = ctx.createBufferSource();
    this.vinylSource.buffer = generateVinylCrackleBuffer(ctx);
    this.vinylSource.loop = true;
    this.vinylSource.connect(this.vinylGain);
    this.vinylGain.connect(lofiSum);
    this.vinylSource.start();

    // 4. 12-band Channel Vocoder
    const vocSum = ctx.createGain();
    this.vocDryGain = ctx.createGain();
    this.vocWetGain = ctx.createGain();
    this.vocModInput = ctx.createGain();
    this.vocModBus = ctx.createGain();
    this.vocCarrierGain = ctx.createGain();
    this.vocCarrierGain.gain.value = 0.25;

    lofiSum.connect(this.vocDryGain);
    this.vocDryGain.connect(vocSum);

    lofiSum.connect(this.vocModInput);
    this.vocModInput.connect(this.vocModBus);

    const rectifierCurve = makeRectifierCurve();
    this.vocModFilters = [];
    this.vocCarFilters = [];
    this.vocBandGains = [];

    VOCODER_BANDS.forEach((centerFreq) => {
      // Modulator analysis band
      const modBp = ctx.createBiquadFilter();
      modBp.type = 'bandpass';
      modBp.frequency.value = centerFreq;
      modBp.Q.value = 8;
      this.vocModBus!.connect(modBp);

      // Envelope follower: full-wave rectify + smooth LPF
      const rect = ctx.createWaveShaper();
      rect.curve = rectifierCurve;
      const envLp = ctx.createBiquadFilter();
      envLp.type = 'lowpass';
      envLp.frequency.value = 34;

      const envScale = ctx.createGain();
      envScale.gain.value = 4.2;

      modBp.connect(rect);
      rect.connect(envLp);
      envLp.connect(envScale);

      // Carrier synthesis band
      const carBp = ctx.createBiquadFilter();
      carBp.type = 'bandpass';
      carBp.frequency.value = centerFreq;
      carBp.Q.value = 8;
      this.vocCarrierGain!.connect(carBp);

      const bandOut = ctx.createGain();
      bandOut.gain.value = 0;

      envScale.connect(bandOut.gain);
      carBp.connect(bandOut);
      bandOut.connect(this.vocWetGain!);

      this.vocModFilters.push(modBp);
      this.vocCarFilters.push(carBp);
      this.vocBandGains.push(bandOut);
    });

    this.vocWetGain.connect(vocSum);

    // 5. Modulation (Chorus + Tremolo)
    this.modInput = vocSum;
    const modSum = ctx.createGain();
    this.chorusDry = ctx.createGain();
    this.chorusWet = ctx.createGain();
    this.chorusDelayL = ctx.createDelay(0.1);
    this.chorusDelayR = ctx.createDelay(0.1);
    this.chorusDelayL.delayTime.value = 0.018;
    this.chorusDelayR.delayTime.value = 0.025;

    this.chorusLfo = ctx.createOscillator();
    this.chorusLfo.type = 'sine';
    this.chorusLfo.frequency.value = 1.1;
    this.chorusDepthL = ctx.createGain();
    this.chorusDepthR = ctx.createGain();
    this.chorusDepthL.gain.value = 0;
    this.chorusDepthR.gain.value = 0;

    this.chorusLfo.connect(this.chorusDepthL);
    this.chorusLfo.connect(this.chorusDepthR);
    this.chorusDepthL.connect(this.chorusDelayL.delayTime);
    this.chorusDepthR.connect(this.chorusDelayR.delayTime);
    this.chorusLfo.start();

    const chMerger = ctx.createChannelMerger(2);
    this.modInput.connect(this.chorusDry);
    this.chorusDry.connect(modSum);

    this.modInput.connect(this.chorusDelayL);
    this.modInput.connect(this.chorusDelayR);
    this.chorusDelayL.connect(chMerger, 0, 0);
    this.chorusDelayR.connect(chMerger, 0, 1);
    chMerger.connect(this.chorusWet);
    this.chorusWet.connect(modSum);

    // Tremolo
    this.tremoloGain = ctx.createGain();
    this.tremoloGain.gain.value = 1;
    this.tremoloLfo = ctx.createOscillator();
    this.tremoloLfo.type = 'sine';
    this.tremoloLfo.frequency.value = 4.2;
    this.tremoloDepthGain = ctx.createGain();
    this.tremoloDepthGain.gain.value = 0;
    this.tremoloLfo.connect(this.tremoloDepthGain);
    this.tremoloDepthGain.connect(this.tremoloGain.gain);
    this.tremoloLfo.start();

    modSum.connect(this.tremoloGain);

    // 6. Stereo / Ping-Pong Delay
    this.delayInput = this.tremoloGain;
    const delaySum = ctx.createGain();
    this.delayDry = ctx.createGain();
    this.delayWet = ctx.createGain();
    this.delayNodeL = ctx.createDelay(1.2);
    this.delayNodeR = ctx.createDelay(1.2);
    this.delayFbL = ctx.createGain();
    this.delayFbR = ctx.createGain();
    this.delayToneL = ctx.createBiquadFilter();
    this.delayToneR = ctx.createBiquadFilter();
    this.delayToneL.type = 'lowpass';
    this.delayToneR.type = 'lowpass';
    this.delayOutputMerge = ctx.createChannelMerger(2);

    this.delayInput.connect(this.delayDry);
    this.delayDry.connect(delaySum);

    this.delayInput.connect(this.delayNodeL);
    this.delayNodeL.connect(this.delayToneL);
    this.delayToneL.connect(this.delayFbL);
    this.delayFbL.connect(this.delayNodeR);

    this.delayNodeR.connect(this.delayToneR);
    this.delayToneR.connect(this.delayFbR);
    this.delayFbR.connect(this.delayNodeL);

    this.delayToneL.connect(this.delayOutputMerge, 0, 0);
    this.delayToneR.connect(this.delayOutputMerge, 0, 1);
    this.delayOutputMerge.connect(this.delayWet);
    this.delayWet.connect(delaySum);

    // 7. Convolution Reverb
    this.revInput = delaySum;
    const revSum = ctx.createGain();
    this.revDry = ctx.createGain();
    this.revWet = ctx.createGain();
    this.convolver = ctx.createConvolver();
    this.revDampFilter = ctx.createBiquadFilter();
    this.revDampFilter.type = 'lowpass';
    this.revDampFilter.frequency.value = 6000;

    this.revInput.connect(this.revDry);
    this.revDry.connect(revSum);

    this.revInput.connect(this.convolver);
    this.convolver.connect(this.revDampFilter);
    this.revDampFilter.connect(this.revWet);
    this.revWet.connect(revSum);

    // 8. Compressor / Limiter + Makeup Gain
    this.compInput = revSum;
    this.compressor = ctx.createDynamicsCompressor();
    this.makeupGain = ctx.createGain();
    this.compInput.connect(this.compressor);
    this.compressor.connect(this.makeupGain);

    // 9. Master Gain & Analysers
    this.masterGain = ctx.createGain();
    this.mainAnalyser = ctx.createAnalyser();
    this.mainAnalyser.fftSize = 2048;
    this.mainAnalyser.smoothingTimeConstant = 0.82;

    const splitter = ctx.createChannelSplitter(2);
    this.leftAnalyser = ctx.createAnalyser();
    this.rightAnalyser = ctx.createAnalyser();
    this.leftAnalyser.fftSize = 256;
    this.rightAnalyser.fftSize = 256;
    this.leftAnalyser.smoothingTimeConstant = 0.72;
    this.rightAnalyser.smoothingTimeConstant = 0.72;

    this.makeupGain.connect(this.masterGain);
    this.masterGain.connect(this.mainAnalyser);
    this.masterGain.connect(splitter);
    splitter.connect(this.leftAnalyser, 0);
    splitter.connect(this.rightAnalyser, 1);
    this.mainAnalyser.connect(ctx.destination);
  }

  private rebuildVocoderCarriers(enabled: boolean, pitch: number, waveform: string, useHarmonicChord: boolean) {
    if (!this.ctx || !this.vocCarrierGain) return;
    const key = `${enabled}-${pitch}-${waveform}-${useHarmonicChord}`;
    if (
      this.lastVocConfig.pitch === pitch &&
      this.lastVocConfig.waveform === waveform &&
      this.lastVocConfig.useHarmonicChord === useHarmonicChord &&
      (enabled ? this.vocCarrierOscs.length > 0 : this.vocCarrierOscs.length === 0)
    ) {
      return;
    }

    // Stop existing oscillators
    this.vocCarrierOscs.forEach((o) => {
      try {
        o.stop();
        o.disconnect();
      } catch {
        // ignore
      }
    });
    this.vocCarrierOscs = [];
    this.lastVocConfig = { pitch, waveform, useHarmonicChord };
    void key;

    if (!enabled) return;

    const intervals = useHarmonicChord || waveform === 'chord' ? [0, 7, 12, 15] : [0, 12];
    const oscType: OscillatorType = waveform === 'chord' ? 'sawtooth' : (waveform as OscillatorType);
    const perOscGain = this.ctx.createGain();
    perOscGain.gain.value = 0.45 / intervals.length;
    perOscGain.connect(this.vocCarrierGain);

    intervals.forEach((semi, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = oscType;
      osc.frequency.value = midiToFreq(pitch + semi);
      osc.detune.value = (idx - 1) * 5.5;
      osc.connect(perOscGain);
      osc.start();
      this.vocCarrierOscs.push(osc);
    });
  }

  public async setMicModulator(active: boolean): Promise<{ ok: boolean; error?: string }> {
    const ctx = this.ensureContext();
    if (!active) {
      if (this.micSource) {
        try {
          this.micSource.disconnect();
        } catch {
          // ignore
        }
        this.micSource = null;
      }
      if (this.micStream) {
        this.micStream.getTracks().forEach((t) => t.stop());
        this.micStream = null;
      }
      if (this.vocModInput && this.lastFx?.vocoder.enabled) {
        this.vocModInput.gain.setTargetAtTime(this.lastFx.vocoder.modulatorGain, ctx.currentTime, 0.02);
      }
      return { ok: true };
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      return { ok: false, error: 'Le microphone n’est pas disponible sur ce navigateur.' };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.micStream = stream;
      this.micSource = ctx.createMediaStreamSource(stream);
      if (this.vocModBus) {
        this.micSource.connect(this.vocModBus);
      }
      // Duck music modulator slightly so mic leads the vocoder clearly
      if (this.vocModInput) {
        this.vocModInput.gain.setTargetAtTime(0.25, ctx.currentTime, 0.03);
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Accès au microphone refusé. Vérifiez les permissions du navigateur.' };
    }
  }

  public applyFx(fx: FxState) {
    this.lastFx = fx;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Filter
    if (this.filterNode) {
      if (fx.filter.enabled) {
        this.filterNode.type = fx.filter.type;
        this.filterNode.frequency.setTargetAtTime(Math.max(40, Math.min(20000, fx.filter.frequency)), now, 0.015);
        this.filterNode.Q.setTargetAtTime(fx.filter.q, now, 0.015);
      } else {
        this.filterNode.type = 'lowpass';
        this.filterNode.frequency.setTargetAtTime(20000, now, 0.02);
        this.filterNode.Q.setTargetAtTime(0.7, now, 0.02);
      }
    }

    // 10-band EQ
    this.eqNodes.forEach((node, idx) => {
      const target = fx.eq.enabled ? (fx.eq.bands[idx] ?? 0) : 0;
      node.gain.setTargetAtTime(target, now, 0.015);
    });

    // Lo-Fi / Saturation / Bitcrusher / Vinyl
    if (this.lofiDryGain && this.lofiWetGain && this.satShaper && this.crushShaper && this.vinylGain) {
      if (fx.lofi.enabled) {
        this.satShaper.curve = makeSaturationCurve(fx.lofi.drive);
        this.crushShaper.curve = makeBitcrushCurve(fx.lofi.bitDepth);
        this.lofiDryGain.gain.setTargetAtTime(1 - fx.lofi.mix * 0.85, now, 0.02);
        this.lofiWetGain.gain.setTargetAtTime(fx.lofi.mix * 0.9, now, 0.02);
        this.vinylGain.gain.setTargetAtTime(this.isPlaying ? fx.lofi.vinylCrackle * 0.35 : 0, now, 0.05);
      } else {
        this.lofiDryGain.gain.setTargetAtTime(1, now, 0.02);
        this.lofiWetGain.gain.setTargetAtTime(0, now, 0.02);
        this.vinylGain.gain.setTargetAtTime(0, now, 0.04);
      }
    }

    // Vocoder
    if (this.vocDryGain && this.vocWetGain && this.vocModInput) {
      this.rebuildVocoderCarriers(
        fx.vocoder.enabled,
        fx.vocoder.pitch,
        fx.vocoder.waveform,
        fx.vocoder.useHarmonicChord
      );
      if (fx.vocoder.enabled) {
        this.vocDryGain.gain.setTargetAtTime(1 - fx.vocoder.mix, now, 0.02);
        this.vocWetGain.gain.setTargetAtTime(fx.vocoder.mix * 2.1, now, 0.02);
        this.vocModInput.gain.setTargetAtTime(
          this.micSource ? 0.25 : fx.vocoder.modulatorGain,
          now,
          0.02
        );
        this.vocModFilters.forEach((f) => f.Q.setTargetAtTime(fx.vocoder.q, now, 0.02));
        this.vocCarFilters.forEach((f) => f.Q.setTargetAtTime(fx.vocoder.q, now, 0.02));
      } else {
        this.vocDryGain.gain.setTargetAtTime(1, now, 0.02);
        this.vocWetGain.gain.setTargetAtTime(0, now, 0.02);
      }
    }

    // Modulation (Chorus + Tremolo)
    if (
      this.chorusDry &&
      this.chorusWet &&
      this.chorusLfo &&
      this.chorusDepthL &&
      this.chorusDepthR &&
      this.tremoloLfo &&
      this.tremoloDepthGain
    ) {
      if (fx.modulation.enabled) {
        this.chorusLfo.frequency.setTargetAtTime(fx.modulation.chorusRate, now, 0.03);
        const depthSec = fx.modulation.chorusDepth * 0.0055;
        this.chorusDepthL.gain.setTargetAtTime(depthSec, now, 0.03);
        this.chorusDepthR.gain.setTargetAtTime(-depthSec, now, 0.03);
        this.chorusDry.gain.setTargetAtTime(1 - fx.modulation.chorusMix * 0.45, now, 0.02);
        this.chorusWet.gain.setTargetAtTime(fx.modulation.chorusMix * 0.72, now, 0.02);

        this.tremoloLfo.frequency.setTargetAtTime(fx.modulation.tremoloRate, now, 0.03);
        this.tremoloDepthGain.gain.setTargetAtTime(fx.modulation.tremoloDepth * 0.48, now, 0.03);
      } else {
        this.chorusDry.gain.setTargetAtTime(1, now, 0.02);
        this.chorusWet.gain.setTargetAtTime(0, now, 0.02);
        this.chorusDepthL.gain.setTargetAtTime(0, now, 0.02);
        this.chorusDepthR.gain.setTargetAtTime(0, now, 0.02);
        this.tremoloDepthGain.gain.setTargetAtTime(0, now, 0.02);
      }
    }

    // Delay
    if (
      this.delayDry &&
      this.delayWet &&
      this.delayNodeL &&
      this.delayNodeR &&
      this.delayFbL &&
      this.delayFbR &&
      this.delayToneL &&
      this.delayToneR
    ) {
      if (fx.delay.enabled) {
        const tL = fx.delay.time;
        const tR = fx.delay.pingPong ? fx.delay.time * 0.75 : fx.delay.time;
        this.delayNodeL.delayTime.setTargetAtTime(tL, now, 0.035);
        this.delayNodeR.delayTime.setTargetAtTime(tR, now, 0.035);
        this.delayFbL.gain.setTargetAtTime(fx.delay.feedback, now, 0.02);
        this.delayFbR.gain.setTargetAtTime(fx.delay.feedback, now, 0.02);
        this.delayToneL.frequency.setTargetAtTime(fx.delay.tone, now, 0.03);
        this.delayToneR.frequency.setTargetAtTime(fx.delay.tone, now, 0.03);
        this.delayDry.gain.setTargetAtTime(1, now, 0.02);
        this.delayWet.gain.setTargetAtTime(fx.delay.mix * 0.85, now, 0.02);
      } else {
        this.delayDry.gain.setTargetAtTime(1, now, 0.02);
        this.delayWet.gain.setTargetAtTime(0, now, 0.02);
        this.delayFbL.gain.setTargetAtTime(0, now, 0.02);
        this.delayFbR.gain.setTargetAtTime(0, now, 0.02);
      }
    }

    // Reverb
    if (this.revDry && this.revWet && this.convolver && this.revDampFilter) {
      const irKey = `${fx.reverb.space}-${fx.reverb.decay.toFixed(1)}-${Math.round(fx.reverb.damping / 250)}`;
      if (fx.reverb.enabled && irKey !== this.lastIrKey) {
        this.convolver.buffer = generateImpulseResponse(
          this.ctx,
          fx.reverb.space,
          fx.reverb.decay,
          fx.reverb.damping
        );
        this.lastIrKey = irKey;
      }
      this.revDampFilter.frequency.setTargetAtTime(fx.reverb.damping, now, 0.03);
      if (fx.reverb.enabled) {
        this.revDry.gain.setTargetAtTime(1 - fx.reverb.mix * 0.45, now, 0.03);
        this.revWet.gain.setTargetAtTime(fx.reverb.mix * 0.95, now, 0.03);
      } else {
        this.revDry.gain.setTargetAtTime(1, now, 0.03);
        this.revWet.gain.setTargetAtTime(0, now, 0.03);
      }
    }

    // Compressor / Limiter
    if (this.compressor && this.makeupGain) {
      if (fx.compressor.enabled) {
        this.compressor.threshold.setTargetAtTime(fx.compressor.threshold, now, 0.02);
        this.compressor.ratio.setTargetAtTime(fx.compressor.ratio, now, 0.02);
        this.compressor.attack.setTargetAtTime(fx.compressor.attack, now, 0.02);
        this.compressor.release.setTargetAtTime(fx.compressor.release, now, 0.02);
        const makeupLinear = Math.pow(10, fx.compressor.makeup / 20);
        this.makeupGain.gain.setTargetAtTime(makeupLinear, now, 0.02);
      } else {
        this.compressor.threshold.setTargetAtTime(0, now, 0.02);
        this.compressor.ratio.setTargetAtTime(1, now, 0.02);
        this.makeupGain.gain.setTargetAtTime(1, now, 0.02);
      }
    }
  }

  public setVolume(vol: number, muted: boolean) {
    this.volume = Math.max(0, Math.min(1, vol));
    this.muted = muted;
    this.applyMasterVolume();
  }

  private applyMasterVolume() {
    if (!this.ctx || !this.masterGain) return;
    const target = this.muted ? 0 : this.volume * this.volume; // musical logarithmic-like curve
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
  }

  public setPlaybackRate(rate: number) {
    const clamped = Math.max(0.5, Math.min(2, rate));
    if (this.isPlaying && this.ctx) {
      this.pauseOffset = this.getCurrentTime();
      this.startContextTime = this.ctx.currentTime;
    }
    this.playbackRate = clamped;
    if (this.sourceNode && this.ctx) {
      this.sourceNode.playbackRate.setTargetAtTime(clamped, this.ctx.currentTime, 0.02);
    }
    if (this.ctx) {
      (Object.values(this.stemSources) as (AudioBufferSourceNode | undefined)[]).forEach((src) => {
        if (src) src.playbackRate.setTargetAtTime(clamped, this.ctx!.currentTime, 0.02);
      });
    }
  }

  public async decodeFile(file: File): Promise<AudioBuffer> {
    const ctx = this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    return ctx.decodeAudioData(arrayBuffer);
  }

  public loadBuffer(buffer: AudioBuffer, autoPlay = false, startAt = 0) {
    this.stopSourceNode();
    this.stemMode = false;
    this.stemBuffers = null;
    this.currentBuffer = buffer;
    this.pauseOffset = Math.max(0, Math.min(buffer.duration, startAt));
    if (autoPlay) {
      this.play(this.pauseOffset);
    } else {
      this.isPlaying = false;
    }
  }

  public loadStems(
    buffers: Record<StemId, AudioBuffer>,
    mix: StemMixState,
    autoPlay = false,
    startAt = 0
  ) {
    this.stopSourceNode();
    this.stemMode = true;
    this.stemBuffers = buffers;
    this.stemMix = mix;
    this.currentBuffer = null;
    const dur = buffers.vocals.duration;
    this.pauseOffset = Math.max(0, Math.min(dur, startAt));
    if (autoPlay) {
      this.play(this.pauseOffset);
    } else {
      this.isPlaying = false;
    }
  }

  public setStemMix(mix: StemMixState) {
    this.stemMix = mix;
    if (!this.ctx || !this.stemMode) return;
    const anySolo = (Object.keys(mix) as StemId[]).some((k) => mix[k].solo);
    const now = this.ctx.currentTime;
    (Object.keys(mix) as StemId[]).forEach((id) => {
      const ch = mix[id];
      const effGain = ch.muted || (anySolo && !ch.solo) ? 0 : ch.gain;
      const g = this.stemGains[id];
      const p = this.stemPanners[id];
      if (g) g.gain.setTargetAtTime(effGain, now, 0.015);
      if (p) p.pan.setTargetAtTime(Math.max(-1, Math.min(1, ch.pan)), now, 0.015);
    });
  }

  public isInStemMode(): boolean {
    return this.stemMode;
  }

  private stopSourceNode() {
    if (this.sourceNode) {
      this.sourceNode.onended = null;
      try {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // already stopped
      }
      this.sourceNode = null;
    }

    (Object.keys(this.stemSources) as StemId[]).forEach((id) => {
      const src = this.stemSources[id];
      if (src) {
        src.onended = null;
        try {
          src.stop();
          src.disconnect();
        } catch {
          // ignore
        }
      }
      try {
        this.stemGains[id]?.disconnect();
        this.stemPanners[id]?.disconnect();
      } catch {
        // ignore
      }
    });
    this.stemSources = {};
    this.stemGains = {};
    this.stemPanners = {};
  }

  public play(offset?: number) {
    const dur = this.getDuration();
    if (dur <= 0) return;
    const ctx = this.ensureContext();
    this.stopSourceNode();

    const startOffset =
      offset !== undefined
        ? Math.max(0, Math.min(dur - 0.01, offset))
        : this.pauseOffset >= dur - 0.05
          ? 0
          : this.pauseOffset;

    if (this.stemMode && this.stemBuffers && this.stemMix) {
      const anySolo = (Object.keys(this.stemMix) as StemId[]).some((k) => this.stemMix![k].solo);
      const startWhen = ctx.currentTime + 0.015;
      let leadSrc: AudioBufferSourceNode | null = null;

      (Object.keys(this.stemBuffers) as StemId[]).forEach((id) => {
        const ch = this.stemMix![id];
        const effGain = ch.muted || (anySolo && !ch.solo) ? 0 : ch.gain;
        const src = ctx.createBufferSource();
        src.buffer = this.stemBuffers![id];
        src.playbackRate.value = this.playbackRate;

        const g = ctx.createGain();
        g.gain.value = effGain;
        const p = ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, ch.pan));

        src.connect(g);
        g.connect(p);
        p.connect(this.inputBus!);

        this.stemSources[id] = src;
        this.stemGains[id] = g;
        this.stemPanners[id] = p;
        if (!leadSrc) leadSrc = src;

        src.start(startWhen, startOffset);
      });

      this.pauseOffset = startOffset;
      this.startContextTime = startWhen;
      this.isPlaying = true;

      if (this.vinylGain && this.lastFx?.lofi.enabled) {
        this.vinylGain.gain.setTargetAtTime(this.lastFx.lofi.vinylCrackle * 0.35, ctx.currentTime, 0.05);
      }

      if (leadSrc) {
        const capturedLead = leadSrc as AudioBufferSourceNode;
        capturedLead.onended = () => {
          if (this.stemSources.vocals === capturedLead && this.isPlaying) {
            this.isPlaying = false;
            this.pauseOffset = this.getDuration();
            if (this.vinylGain) {
              this.vinylGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
            }
            this.onEndedCallback?.();
          }
        };
      }
      return;
    }

    if (!this.currentBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.currentBuffer;
    src.playbackRate.value = this.playbackRate;
    src.connect(this.inputBus!);

    this.sourceNode = src;
    this.pauseOffset = startOffset;
    this.startContextTime = ctx.currentTime;
    this.isPlaying = true;

    if (this.vinylGain && this.lastFx?.lofi.enabled) {
      this.vinylGain.gain.setTargetAtTime(this.lastFx.lofi.vinylCrackle * 0.35, ctx.currentTime, 0.05);
    }

    src.onended = () => {
      if (this.sourceNode === src && this.isPlaying) {
        this.isPlaying = false;
        this.pauseOffset = this.currentBuffer?.duration ?? 0;
        if (this.vinylGain) {
          this.vinylGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
        }
        this.onEndedCallback?.();
      }
    };

    src.start(0, startOffset);
  }

  public pause() {
    if (!this.isPlaying) return;
    this.pauseOffset = this.getCurrentTime();
    this.isPlaying = false;
    this.stopSourceNode();
    if (this.vinylGain && this.ctx) {
      this.vinylGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
  }

  public seek(seconds: number) {
    const dur = this.getDuration();
    if (dur <= 0) return;
    const clamped = Math.max(0, Math.min(dur, seconds));
    if (this.isPlaying) {
      this.play(clamped);
    } else {
      this.pauseOffset = clamped;
    }
  }

  public getCurrentTime(): number {
    const dur = this.getDuration();
    if (dur <= 0) return 0;
    if (!this.isPlaying || !this.ctx) return this.pauseOffset;
    const elapsed = (this.ctx.currentTime - this.startContextTime) * this.playbackRate;
    return Math.min(dur, Math.max(0, this.pauseOffset + Math.max(0, elapsed)));
  }

  public getDuration(): number {
    if (this.stemMode && this.stemBuffers) return this.stemBuffers.vocals.duration;
    return this.currentBuffer?.duration ?? 0;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public dispose() {
    this.stopSourceNode();
    this.setMicModulator(false);
    this.vocCarrierOscs.forEach((o) => {
      try {
        o.stop();
      } catch {
        // ignore
      }
    });
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const audioEngine = new StudioAudioEngine();
