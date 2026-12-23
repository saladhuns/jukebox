import type {
  SeparatedStemSet,
  StemId,
  StemMixState,
  StemSeparationPresetId,
  StemSeparationSettings,
  Track,
} from '../types/audio';
import { extractWaveform } from './demoTracks';

export const STEM_META: {
  id: StemId;
  label: string;
  description: string;
  color: string;
}[] = [
  {
    id: 'vocals',
    label: 'Voix',
    description: 'Médiums centrés isolés par masque spectral Mid/Side + cohérence de phase.',
    color: '#E59A3D',
  },
  {
    id: 'bass',
    label: 'Basse',
    description: 'Fondamentales graves harmoniques filtrées en phase linéaire.',
    color: '#6CA6CD',
  },
  {
    id: 'drums',
    label: 'Batterie',
    description: 'Transitoires percussifs isolés par séparation harmonique/percussive (HPSS).',
    color: '#D97B66',
  },
  {
    id: 'instruments',
    label: 'Instruments',
    description: 'Accompagnement stéréo complet sans filtrage en peigne (somme phase-cohérente).',
    color: '#7DB38A',
  },
];

export const SEPARATION_PRESETS: {
  id: Exclude<StemSeparationPresetId, 'custom'>;
  label: string;
  summary: string;
  settings: StemSeparationSettings;
}[] = [
  {
    id: 'balanced',
    label: 'Équilibré',
    summary: 'Bon compromis naturel entre voix isolée, instruments stéréo et batterie.',
    settings: {
      presetId: 'balanced',
      fftSize: 2048,
      vocalLowHz: 185,
      vocalHighHz: 5200,
      centerSelectivity: 1.15,
      vocalRemovalStrength: 0.9,
      hpssStrength: 1.0,
      bassCutoffHz: 165,
      smoothing: 0.62,
    },
  },
  {
    id: 'karaoke',
    label: 'Karaoké propre',
    summary: 'Atténuation renforcée du chant centré tout en préservant l’ampleur stéréo.',
    settings: {
      presetId: 'karaoke',
      fftSize: 2048,
      vocalLowHz: 150,
      vocalHighHz: 6800,
      centerSelectivity: 0.88,
      vocalRemovalStrength: 0.98,
      hpssStrength: 0.85,
      bassCutoffHz: 155,
      smoothing: 0.55,
    },
  },
  {
    id: 'acapella',
    label: 'A cappella',
    summary: 'Resserrage strict du cône central et filtrage serré pour réduire les instruments.',
    settings: {
      presetId: 'acapella',
      fftSize: 4096,
      vocalLowHz: 215,
      vocalHighHz: 4800,
      centerSelectivity: 1.6,
      vocalRemovalStrength: 0.94,
      hpssStrength: 1.25,
      bassCutoffHz: 180,
      smoothing: 0.68,
    },
  },
  {
    id: 'hq',
    label: 'Précision haute',
    summary: 'Fenêtre FFT 4096 pour une meilleure séparation des harmoniques (un peu plus lent).',
    settings: {
      presetId: 'hq',
      fftSize: 4096,
      vocalLowHz: 175,
      vocalHighHz: 5600,
      centerSelectivity: 1.2,
      vocalRemovalStrength: 0.92,
      hpssStrength: 1.15,
      bassCutoffHz: 160,
      smoothing: 0.64,
    },
  },
];

export function createDefaultSeparationSettings(): StemSeparationSettings {
  return { ...SEPARATION_PRESETS[0].settings };
}

export function createDefaultStemMix(): StemMixState {
  return {
    vocals: { gain: 1, pan: 0, muted: false, solo: false },
    bass: { gain: 1, pan: 0, muted: false, solo: false },
    drums: { gain: 1, pan: 0, muted: false, solo: false },
    instruments: { gain: 1, pan: 0, muted: false, solo: false },
  };
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function createStereoBuffer(sr: number, length: number): AudioBuffer {
  const tmp = new OfflineAudioContext(2, Math.max(1, length), sr);
  return tmp.createBuffer(2, Math.max(1, length), sr);
}

/**
 * Branchless 5-element sorting network returning the exact median.
 * Zero heap allocations — ideal for real-time / large spectrogram HPSS filtering.
 */
function median5(a: number, b: number, c: number, d: number, e: number): number {
  let t: number;
  if (a > b) { t = a; a = b; b = t; }
  if (d > e) { t = d; d = e; e = t; }
  if (a > c) { t = a; a = c; c = t; }
  if (b > c) { t = b; b = c; c = t; }
  if (a > d) { t = a; a = d; d = t; }
  if (c > d) { t = c; c = d; d = t; }
  if (b > e) { t = b; b = e; e = t; }
  if (b > c) { t = b; b = c; c = t; }
  if (c > d) { t = c; c = d; d = t; }
  return c;
}

/**
 * Smooth cosine transition from 0 (at edge0) to 1 (at edge1).
 */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-9)));
  return t * t * (3 - 2 * t);
}

interface FFTPlan {
  size: number;
  bitRev: Uint32Array;
  cosFwd: Float32Array;
  sinFwd: Float32Array;
  sinInv: Float32Array;
  window: Float32Array;
}

function createFFTPlan(size: number): FFTPlan {
  const bitRev = new Uint32Array(size);
  const bits = Math.round(Math.log2(size));
  for (let i = 0; i < size; i++) {
    let x = i;
    let rev = 0;
    for (let b = 0; b < bits; b++) {
      rev = (rev << 1) | (x & 1);
      x >>= 1;
    }
    bitRev[i] = rev;
  }

  const half = size >> 1;
  const cosFwd = new Float32Array(half);
  const sinFwd = new Float32Array(half);
  const sinInv = new Float32Array(half);
  for (let i = 0; i < half; i++) {
    const angle = (-2 * Math.PI * i) / size;
    cosFwd[i] = Math.cos(angle);
    sinFwd[i] = Math.sin(angle);
    sinInv[i] = -sinFwd[i];
  }

  // Periodic sqrt-Hann window: w[n]^2 + w[n + N/2]^2 === 1.0 (exact COLA at 50% overlap)
  const window = new Float32Array(size);
  for (let n = 0; n < size; n++) {
    window[n] = Math.sqrt(0.5 * (1 - Math.cos((2 * Math.PI * n) / size)));
  }

  return { size, bitRev, cosFwd, sinFwd, sinInv, window };
}

function fftInPlace(plan: FFTPlan, re: Float32Array, im: Float32Array, inverse: boolean): void {
  const n = plan.size;
  const bitRev = plan.bitRev;
  for (let i = 0; i < n; i++) {
    const j = bitRev[i];
    if (j > i) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }

  const cosTable = plan.cosFwd;
  const sinTable = inverse ? plan.sinInv : plan.sinFwd;

  for (let len = 2; len <= n; len <<= 1) {
    const halfLen = len >> 1;
    const step = n / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < halfLen; k++) {
        const twIdx = k * step;
        const wr = cosTable[twIdx];
        const wi = sinTable[twIdx];
        const p = i + k;
        const q = p + halfLen;
        const qr = re[q] * wr - im[q] * wi;
        const qi = re[q] * wi + im[q] * wr;
        re[q] = re[p] - qr;
        im[q] = im[p] - qi;
        re[p] += qr;
        im[p] += qi;
      }
    }
  }

  if (inverse) {
    const invN = 1 / n;
    for (let i = 0; i < n; i++) {
      re[i] *= invN;
      im[i] *= invN;
    }
  }
}

/**
 * High-precision client-side STFT spectral separator:
 * - Exact COLA sqrt-Hann Overlap-Add (zero phase/comb-filtering artifacts)
 * - Per-bin Mid/Side + L/R phase coherence masking for centered vocal extraction
 * - Real-time 5-point median HPSS (Harmonic / Percussive Source Separation)
 * - Temporal + spectral Wiener soft-mask smoothing to avoid musical noise
 * - Exact complementary partition: vocals + bass + drums + instruments === original
 */
export async function separateAudioIntoStems(
  track: Track,
  sourceBuffer: AudioBuffer,
  options: {
    settings?: StemSeparationSettings;
    onProgress?: (pct: number, stepLabel: string) => void;
  } = {}
): Promise<SeparatedStemSet> {
  const settings: StemSeparationSettings = options.settings ?? createDefaultSeparationSettings();
  const { onProgress } = options;

  const sr = sourceBuffer.sampleRate;
  const len = sourceBuffer.length;
  const isStereo = sourceBuffer.numberOfChannels > 1;
  const inL = sourceBuffer.getChannelData(0);
  const inR = isStereo ? sourceBuffer.getChannelData(1) : inL;

  const fftSize = settings.fftSize === 4096 ? 4096 : 2048;
  const hop = fftSize >> 1; // 50% overlap (exact COLA with sqrt-Hann)
  const bins = hop + 1;
  const hzPerBin = sr / fftSize;

  onProgress?.(5, `Initialisation spectrale (FFT ${fftSize})…`);
  await yieldFrame();

  const plan = createFFTPlan(fftSize);
  const win = plan.window;

  const bassOut = createStereoBuffer(sr, len);
  const vocalOut = createStereoBuffer(sr, len);
  const drumOut = createStereoBuffer(sr, len);
  const instOut = createStereoBuffer(sr, len);

  const outBassL = bassOut.getChannelData(0);
  const outBassR = bassOut.getChannelData(1);
  const outVocL = vocalOut.getChannelData(0);
  const outVocR = vocalOut.getChannelData(1);
  const outDrumL = drumOut.getChannelData(0);
  const outDrumR = drumOut.getChannelData(1);
  const outInstL = instOut.getChannelData(0);
  const outInstR = instOut.getChannelData(1);

  // Precompute smooth static frequency weights per bin (zero math in hot loop)
  const vocBandWeight = new Float32Array(bins);
  const bassBandWeight = new Float32Array(bins);
  const drumHighWeight = new Float32Array(bins);
  const drumKickWeight = new Float32Array(bins);

  const vLow = settings.vocalLowHz;
  const vHigh = settings.vocalHighHz;
  const bCut = settings.bassCutoffHz;

  for (let k = 0; k < bins; k++) {
    const f = k * hzPerBin;
    // Vocal formant envelope: gentle cosine rise/fall avoiding harsh cliffs
    const rise = smoothstep(vLow * 0.68, vLow * 1.15, f);
    const fall = 1 - smoothstep(vHigh * 0.85, Math.min(sr * 0.49, vHigh * 1.55), f);
    // Slight presence boost around 300..3600 Hz where lead vocals dominate
    const formant = f >= 280 && f <= 3600 ? 1.0 : 0.88;
    vocBandWeight[k] = rise * fall * formant;

    // Bass crossover below bassCutoffHz
    bassBandWeight[k] = 1 - smoothstep(bCut * 0.72, bCut * 1.32, f);

    // Kick drum body lives ~42..165 Hz; cymbals/snare/hi-hat transients > 1.4 kHz (plus snare body 250..1400 Hz)
    const kickRise = smoothstep(28, 52, f);
    const kickFall = 1 - smoothstep(115, 195, f);
    drumKickWeight[k] = kickRise * kickFall;
    drumHighWeight[k] = smoothstep(180, 1200, f);
  }

  // Ring buffer of 9 frames for centered 5-tap temporal HPSS median filter (step 2: -4, -2, 0, +2, +4)
  const RING_SIZE = 9;
  const HALF_LAG = 4;
  const ringReM = Array.from({ length: RING_SIZE }, () => new Float32Array(bins));
  const ringImM = Array.from({ length: RING_SIZE }, () => new Float32Array(bins));
  const ringReS = Array.from({ length: RING_SIZE }, () => new Float32Array(bins));
  const ringImS = Array.from({ length: RING_SIZE }, () => new Float32Array(bins));
  const ringMagM = Array.from({ length: RING_SIZE }, () => new Float32Array(bins));
  const ringMagS = Array.from({ length: RING_SIZE }, () => new Float32Array(bins));
  const ringCoh = Array.from({ length: RING_SIZE }, () => new Float32Array(bins));

  // Reusable FFT scratch arrays (zero GC pressure inside the frame loop)
  const workRe = new Float32Array(fftSize);
  const workIm = new Float32Array(fftSize);
  const c1Re = new Float32Array(fftSize);
  const c1Im = new Float32Array(fftSize);
  const c2Re = new Float32Array(fftSize);
  const c2Im = new Float32Array(fftSize);
  const c3Re = new Float32Array(fftSize);
  const c3Im = new Float32Array(fftSize);

  const rawMaskV = new Float32Array(bins);
  const smoothMaskV = new Float32Array(bins);
  const prevMaskV = new Float32Array(bins);
  const rawMaskP = new Float32Array(bins);
  const prevMaskP = new Float32Array(bins);

  // Number of frames covering [0, len) with 1-hop zero pad at start and end
  const numFrames = Math.ceil((len + hop) / hop);
  const totalSteps = numFrames + HALF_LAG;

  // Derived separation tuning scalars
  const selectivity = Math.max(0.5, Math.min(2.0, settings.centerSelectivity));
  const vocStrength = Math.max(0.5, Math.min(1.0, settings.vocalRemovalStrength));
  const hpssStr = Math.max(0, Math.min(1.5, settings.hpssStrength));
  const smoothAmt = Math.max(0, Math.min(1, settings.smoothing));
  // Frequency neighbor mix weight & temporal EMA retention
  const freqBlur = 0.06 + smoothAmt * 0.24; // 0.06..0.30 side taps
  const timeEma = 0.1 + smoothAmt * 0.56; // 0.10..0.66 previous frame blend

  // Phase coherence exponent & M/S threshold shaped by centerSelectivity
  const msThreshold = Math.min(0.68, Math.max(0.18, 0.28 + (selectivity - 0.5) * 0.25));
  const msScale = 1 / Math.max(0.18, 0.94 - msThreshold);
  const cohPower = 0.55 + selectivity * 0.85;
  const hpssBinStep = fftSize === 4096 ? 4 : 2; // keeps ~170 Hz median span independent of FFT size

  const yieldEvery = fftSize === 4096 ? 24 : 48;

  for (let f = 0; f < totalSteps; f++) {
    // 1. Analyze frame `f` into ring slot `f % RING_SIZE`
    const inSlot = f % RING_SIZE;
    const rReM = ringReM[inSlot];
    const rImM = ringImM[inSlot];
    const rReS = ringReS[inSlot];
    const rImS = ringImS[inSlot];
    const rMagM = ringMagM[inSlot];
    const rMagS = ringMagS[inSlot];
    const rCoh = ringCoh[inSlot];

    if (f < numFrames) {
      const basePos = f * hop - hop;
      for (let n = 0; n < fftSize; n++) {
        const idx = basePos + n;
        const w = win[n];
        if (idx >= 0 && idx < len) {
          workRe[n] = inL[idx] * w;
          workIm[n] = inR[idx] * w;
        } else {
          workRe[n] = 0;
          workIm[n] = 0;
        }
      }

      // Single packed forward FFT extracts both L and R complex spectra
      fftInPlace(plan, workRe, workIm, false);

      // Unpack DC (k=0) and Nyquist (k=hop)
      const dcL = workRe[0];
      const dcR = workIm[0];
      const dcM = (dcL + dcR) * 0.5;
      const dcS = (dcL - dcR) * 0.5;
      rReM[0] = dcM;
      rImM[0] = 0;
      rReS[0] = dcS;
      rImS[0] = 0;
      rMagM[0] = Math.abs(dcM);
      rMagS[0] = Math.abs(dcS);
      rCoh[0] = 1;

      const nyL = workRe[hop];
      const nyR = workIm[hop];
      const nyM = (nyL + nyR) * 0.5;
      const nyS = (nyL - nyR) * 0.5;
      rReM[hop] = nyM;
      rImM[hop] = 0;
      rReS[hop] = nyS;
      rImS[hop] = 0;
      rMagM[hop] = Math.abs(nyM);
      rMagS[hop] = Math.abs(nyS);
      rCoh[hop] = 1;

      for (let k = 1; k < hop; k++) {
        const m = fftSize - k;
        const xkr = workRe[k];
        const xki = workIm[k];
        const xmr = workRe[m];
        const xmi = workIm[m];

        const reL = 0.5 * (xkr + xmr);
        const imL = 0.5 * (xki - xmi);
        const reR = 0.5 * (xki + xmi);
        const imR = 0.5 * (xmr - xkr);

        const reM = 0.5 * (reL + reR);
        const imM = 0.5 * (imL + imR);
        const reS = 0.5 * (reL - reR);
        const imS = 0.5 * (imL - imR);

        rReM[k] = reM;
        rImM[k] = imM;
        rReS[k] = reS;
        rImS[k] = imS;

        const magM = Math.hypot(reM, imM);
        const magS = Math.hypot(reS, imS);
        rMagM[k] = magM;
        rMagS[k] = magS;

        if (isStereo) {
          const eL = reL * reL + imL * imL;
          const eR = reR * reR + imR * imR;
          const denom = Math.sqrt(eL * eR) + 1e-12;
          const c = (reL * reR + imL * imR) / denom;
          rCoh[k] = c > 0 ? c : 0;
        } else {
          rCoh[k] = 1;
        }
      }
    } else {
      rReM.fill(0);
      rImM.fill(0);
      rReS.fill(0);
      rImS.fill(0);
      rMagM.fill(0);
      rMagS.fill(0);
      rCoh.fill(0);
    }

    // 2. Process centered frame once ring lookahead is filled
    if (f < HALF_LAG) continue;

    const cFrame = f - HALF_LAG;
    const s0 = cFrame % RING_SIZE;
    const sm4 = (cFrame - 4 + RING_SIZE * 2) % RING_SIZE;
    const sm2 = (cFrame - 2 + RING_SIZE * 2) % RING_SIZE;
    const sp2 = (cFrame + 2) % RING_SIZE;
    const sp4 = (cFrame + 4) % RING_SIZE;

    const curReM = ringReM[s0];
    const curImM = ringImM[s0];
    const curReS = ringReS[s0];
    const curImS = ringImS[s0];
    const curMagM = ringMagM[s0];
    const curMagS = ringMagS[s0];
    const curCoh = ringCoh[s0];

    const mM4 = ringMagM[sm4];
    const mM2 = ringMagM[sm2];
    const mP2 = ringMagM[sp2];
    const mP4 = ringMagM[sp4];

    // Pass A: Raw vocal & percussive soft Wiener masks per bin
    for (let k = 0; k < bins; k++) {
      const magM = curMagM[k];
      const magS = curMagS[k];

      // 5-tap HPSS harmonic vs percussive estimate
      let pSoft = 0;
      let hSoft = 1;
      if (hpssStr > 0.01) {
        const harm = median5(mM4[k], mM2[k], magM, mP2[k], mP4[k]);
        const k1 = Math.max(0, k - hpssBinStep * 2);
        const k2 = Math.max(0, k - hpssBinStep);
        const k3 = Math.min(hop, k + hpssBinStep);
        const k4 = Math.min(hop, k + hpssBinStep * 2);
        const perc = median5(curMagM[k1], curMagM[k2], magM, curMagM[k3], curMagM[k4]);

        const h2 = harm * harm;
        const p2 = perc * perc;
        const rawP = p2 / (h2 + p2 + 1e-12);
        // Scale gently by user hpssStrength
        pSoft = Math.max(0, Math.min(1, Math.pow(rawP, 1 / Math.max(0.35, hpssStr))));
        hSoft = 1 - pSoft;
      }

      rawMaskP[k] = prevMaskP[k] * (timeEma * 0.65) + pSoft * (1 - timeEma * 0.65);
      prevMaskP[k] = rawMaskP[k];

      // Per-bin Mid/Side centering + L/R phase coherence
      let centerScore = 0.72;
      if (isStereo) {
        const msRatio = magM / (magM + magS + 1e-9);
        const msGate = Math.max(0, Math.min(1, (msRatio - msThreshold) * msScale));
        const cohGate = Math.pow(Math.max(0, curCoh[k]), cohPower);
        // Squared soft Wiener weighting cleanly isolates centered vocals
        centerScore = Math.max(0, Math.min(1, msGate * (0.35 + 0.65 * cohGate)));
      }

      // Suppress percussive hits (snare / hi-hat) from bleeding into the vocal track
      const nonPercGate = 1 - rawMaskP[k] * Math.min(0.88, 0.52 + hpssStr * 0.25);
      const rawV = vocBandWeight[k] * centerScore * nonPercGate * vocStrength;
      rawMaskV[k] = Math.max(0, Math.min(1, rawV));
    }

    // Pass B: Frequency + temporal smoothing on vocal mask to eliminate musical noise
    const centerW = 1 - freqBlur * 2;
    for (let k = 0; k < bins; k++) {
      const prev = k > 0 ? rawMaskV[k - 1] : rawMaskV[k];
      const next = k < hop ? rawMaskV[k + 1] : rawMaskV[k];
      const freqSmoothed = prev * freqBlur + rawMaskV[k] * centerW + next * freqBlur;
      const finalV = prevMaskV[k] * timeEma + freqSmoothed * (1 - timeEma);
      smoothMaskV[k] = finalV;
      prevMaskV[k] = finalV;
    }

    // Pass C: Exact energy-preserving partition across the 4 stems
    // Mid: vocals + bass + drums + instruments === 1.0
    // Side: drums + instruments === 1.0 (full stereo width & reverb preserved!)
    for (let k = 0; k < bins; k++) {
      const reM = curReM[k];
      const imM = curImM[k];
      const reS = curReS[k];
      const imS = curImS[k];

      const mV = smoothMaskV[k];
      const remM = 1 - mV;

      const pVal = rawMaskP[k];
      const drumEnv =
        pVal * (drumHighWeight[k] * 0.92 + drumKickWeight[k] * 1.15);
      const mD_m = remM * Math.max(0, Math.min(0.96, drumEnv));
      const mB_m = Math.max(0, (remM - mD_m) * bassBandWeight[k]);
      const mI_m = Math.max(0, remM - mD_m - mB_m);

      // Stereo percussion (hi-hats, cymbals, wide claps) stays on drums; all other side energy stays on instruments
      const mD_s = Math.max(0, Math.min(0.75, pVal * drumHighWeight[k] * 0.72));
      const mI_s = 1 - mD_s;

      // Pack 6 real signals into 3 complex inverse FFTs:
      // c1 = Voc_M + j * Bass_M
      // c2 = Drum_M + j * Drum_S
      // c3 = Inst_M + j * Inst_S
      const vr = reM * mV;
      const vi = imM * mV;
      const br = reM * mB_m;
      const bi = imM * mB_m;

      const dmr = reM * mD_m;
      const dmi = imM * mD_m;
      const dsr = reS * mD_s;
      const dsi = imS * mD_s;

      const imr = reM * mI_m;
      const imi = imM * mI_m;
      const isr = reS * mI_s;
      const isi = imS * mI_s;

      c1Re[k] = vr - bi;
      c1Im[k] = vi + br;
      c2Re[k] = dmr - dsi;
      c2Im[k] = dmi + dsr;
      c3Re[k] = imr - isi;
      c3Im[k] = imi + isr;

      if (k > 0 && k < hop) {
        const m = fftSize - k;
        c1Re[m] = vr + bi;
        c1Im[m] = -vi + br;
        c2Re[m] = dmr + dsi;
        c2Im[m] = -dmi + dsr;
        c3Re[m] = imr + isi;
        c3Im[m] = -imi + isr;
      }
    }

    // 3 packed inverse FFTs
    fftInPlace(plan, c1Re, c1Im, true);
    fftInPlace(plan, c2Re, c2Im, true);
    fftInPlace(plan, c3Re, c3Im, true);

    // Overlap-add into output buffers (sqrt-Hann synthesis window guarantees exact unity gain)
    const outPos = cFrame * hop - hop;
    const nStart = outPos < 0 ? -outPos : 0;
    const nEnd = outPos + fftSize > len ? len - outPos : fftSize;

    for (let n = nStart; n < nEnd; n++) {
      const idx = outPos + n;
      const w = win[n];

      const v = c1Re[n] * w;
      const b = c1Im[n] * w;
      const dm = c2Re[n] * w;
      const ds = c2Im[n] * w;
      const im = c3Re[n] * w;
      const is = c3Im[n] * w;

      outVocL[idx] += v;
      outVocR[idx] += v;
      outBassL[idx] += b;
      outBassR[idx] += b;
      outDrumL[idx] += dm + ds;
      outDrumR[idx] += dm - ds;
      outInstL[idx] += im + is;
      outInstR[idx] += im - is;
    }

    if (cFrame % yieldEvery === 0) {
      const pct = Math.min(92, Math.round(8 + (cFrame / Math.max(1, numFrames)) * 84));
      onProgress?.(pct, `Analyse spectrale STFT & masque HPSS (${pct} %)…`);
      await yieldFrame();
    }
  }

  // Soft safety clamp to prevent any tiny float overshoot > 1.0
  const clampArr = (arr: Float32Array) => {
    for (let i = 0; i < arr.length; i++) {
      const s = arr[i];
      if (s > 1) arr[i] = 1;
      else if (s < -1) arr[i] = -1;
    }
  };
  clampArr(outVocL);
  clampArr(outVocR);
  clampArr(outBassL);
  clampArr(outBassR);
  clampArr(outDrumL);
  clampArr(outDrumR);
  clampArr(outInstL);
  clampArr(outInstR);

  onProgress?.(95, 'Calcul des formes d’onde…');
  await yieldFrame();

  const result: SeparatedStemSet = {
    sourceTrackId: track.id,
    sourceTitle: track.title,
    sourceArtist: track.artist,
    coverUrl: track.coverUrl,
    sampleRate: sr,
    duration: sourceBuffer.duration,
    buffers: {
      vocals: vocalOut,
      bass: bassOut,
      drums: drumOut,
      instruments: instOut,
    },
    waveforms: {
      vocals: extractWaveform(vocalOut, 96),
      bass: extractWaveform(bassOut, 96),
      drums: extractWaveform(drumOut, 96),
      instruments: extractWaveform(instOut, 96),
    },
    settings: { ...settings },
  };

  onProgress?.(100, 'Séparation spectrale terminée');
  return result;
}
