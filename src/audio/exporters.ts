import { Mp3Encoder } from '@breezystack/lamejs';
import type { KaraokeLyrics, SeparatedStemSet, StemId, StemMixState } from '../types/audio';
import { formatTime } from '../utils/format';
import { findActiveLyricPosition } from '../utils/lyricsParser';

export function sanitizeFilename(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'sonore-export'
  );
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function computeEffectiveStemGain(stemId: StemId, mix: StemMixState): number {
  const anySolo = (Object.keys(mix) as StemId[]).some((k) => mix[k].solo);
  const ch = mix[stemId];
  if (ch.muted) return 0;
  if (anySolo && !ch.solo) return 0;
  return ch.gain;
}

export async function renderStemMixBuffer(
  stemSet: SeparatedStemSet,
  mix: StemMixState,
  maxDurationSec?: number
): Promise<AudioBuffer> {
  const sr = stemSet.sampleRate;
  const fullLen = stemSet.buffers.vocals.length;
  const targetLen =
    maxDurationSec && maxDurationSec > 0
      ? Math.min(fullLen, Math.floor(maxDurationSec * sr))
      : fullLen;

  const ctx = new OfflineAudioContext(2, Math.max(1, targetLen), sr);

  (Object.keys(stemSet.buffers) as StemId[]).forEach((id) => {
    const effGain = computeEffectiveStemGain(id, mix);
    if (effGain <= 0.0001) return;

    const src = ctx.createBufferSource();
    src.buffer = stemSet.buffers[id];
    const g = ctx.createGain();
    g.gain.value = effGain;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-1, Math.min(1, mix[id].pan));

    src.connect(g);
    g.connect(pan);
    pan.connect(ctx.destination);
    src.start(0);
  });

  // Soft master limiter to avoid clipping when gains > 1.0
  const rendered = await ctx.startRendering();
  const l = rendered.getChannelData(0);
  const r = rendered.getChannelData(1);
  let peak = 0;
  for (let i = 0; i < rendered.length; i++) {
    const a = Math.max(Math.abs(l[i]), Math.abs(r[i]));
    if (a > peak) peak = a;
  }
  if (peak > 0.98) {
    const scale = 0.96 / peak;
    for (let i = 0; i < rendered.length; i++) {
      l[i] *= scale;
      r[i] *= scale;
    }
  }
  return rendered;
}

function floatToInt16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
  }
  return out;
}

export async function encodeAudioBufferToMp3(
  buffer: AudioBuffer,
  kbps = 192,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const channels = Math.min(2, buffer.numberOfChannels);
  const sr = buffer.sampleRate;
  const encoder = new Mp3Encoder(channels, sr, kbps);
  const leftI16 = floatToInt16(buffer.getChannelData(0));
  const rightI16 = channels > 1 ? floatToInt16(buffer.getChannelData(1)) : leftI16;

  const blockSize = 1152;
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  const totalBlocks = Math.ceil(leftI16.length / blockSize);

  for (let i = 0; i < leftI16.length; i += blockSize) {
    const lSlice = leftI16.subarray(i, Math.min(leftI16.length, i + blockSize));
    const encoded =
      channels > 1
        ? encoder.encodeBuffer(
            lSlice,
            rightI16.subarray(i, Math.min(rightI16.length, i + blockSize))
          )
        : encoder.encodeBuffer(lSlice);

    if (encoded.length > 0) {
      const copy = new Uint8Array(new ArrayBuffer(encoded.length));
      copy.set(encoded);
      chunks.push(copy);
    }

    const blockIdx = Math.floor(i / blockSize);
    if (blockIdx % 90 === 0) {
      onProgress?.(Math.min(98, Math.round((blockIdx / Math.max(1, totalBlocks)) * 100)));
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  const end = encoder.flush();
  if (end.length > 0) {
    const copy = new Uint8Array(new ArrayBuffer(end.length));
    copy.set(end);
    chunks.push(copy);
  }

  onProgress?.(100);
  return new Blob(chunks, { type: 'audio/mpeg' });
}

export function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = buffer.length * blockAlign;
  const ab = new ArrayBuffer(44 + dataSize);
  const view = new DataView(ab);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) channels.push(buffer.getChannelData(c));

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([ab], { type: 'audio/wav' });
}

export function getBestVideoMimeType(): { mimeType: string; extension: 'mp4' | 'webm'; label: string } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: '', extension: 'mp4', label: 'MP4' };
  }
  const candidates: { mimeType: string; extension: 'mp4' | 'webm'; label: string }[] = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4', label: 'MP4 (H.264/AAC)' },
    { mimeType: 'video/mp4;codecs=avc1', extension: 'mp4', label: 'MP4 (H.264)' },
    { mimeType: 'video/mp4', extension: 'mp4', label: 'MP4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm', label: 'WebM (VP9/Opus)' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm', label: 'WebM' },
    { mimeType: 'video/webm', extension: 'webm', label: 'WebM' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return { mimeType: '', extension: 'webm', label: 'WebM' };
}

export interface VideoExportController {
  promise: Promise<{ blob: Blob; extension: 'mp4' | 'webm'; label: string }>;
  stopEarly: () => void;
}

export async function encodeCompactMonoMp3ForTranscription(
  sourceBuffer: AudioBuffer,
  maxSeconds = 300
): Promise<{ base64: string; mimeType: string }> {
  const targetSr = 16000;
  const dur = Math.min(sourceBuffer.duration, maxSeconds);
  const frameCount = Math.max(1, Math.floor(dur * targetSr));
  const off = new OfflineAudioContext(1, frameCount, targetSr);
  const src = off.createBufferSource();
  src.buffer = sourceBuffer;
  src.connect(off.destination);
  src.start(0);
  const monoBuf = await off.startRendering();

  const ch0 = monoBuf.getChannelData(0);
  const samples = new Int16Array(ch0.length);
  for (let i = 0; i < ch0.length; i++) {
    const s = Math.max(-1, Math.min(1, ch0[i]));
    samples[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }

  const encoder = new Mp3Encoder(1, targetSr, 64);
  const blockSize = 1152;
  const chunks: Uint8Array[] = [];

  for (let i = 0; i < samples.length; i += blockSize) {
    const enc = encoder.encodeBuffer(samples.subarray(i, i + blockSize));
    if (enc.length > 0) chunks.push(enc);
  }
  const flushed = encoder.flush();
  if (flushed.length > 0) chunks.push(flushed);

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const merged = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    merged.set(c, pos);
    pos += c.length;
  }

  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < merged.length; i += step) {
    binary += String.fromCharCode(...merged.subarray(i, Math.min(i + step, merged.length)));
  }

  return { base64: btoa(binary), mimeType: 'audio/mp3' };
}

export function startVideoExport(params: {
  buffer: AudioBuffer;
  title: string;
  artist: string;
  subtitle: string;
  coverUrl?: string;
  lyrics?: KaraokeLyrics | null;
  previewCanvas: HTMLCanvasElement;
  durationSec: number;
  onProgress?: (pct: number, elapsedSec: number) => void;
}): VideoExportController {
  const {
    buffer,
    title,
    artist,
    subtitle,
    coverUrl,
    lyrics,
    previewCanvas,
    durationSec,
    onProgress,
  } = params;
  const spec = getBestVideoMimeType();

  const w = 1280;
  const h = 720;
  previewCanvas.width = w;
  previewCanvas.height = h;
  const ctx2d = previewCanvas.getContext('2d')!;

  const coverImg = new Image();
  coverImg.crossOrigin = 'anonymous';
  let coverLoaded = false;
  if (coverUrl) {
    coverImg.onload = () => {
      coverLoaded = true;
    };
    coverImg.src = coverUrl;
  }

  let stopped = false;
  let recorder: MediaRecorder | null = null;
  let audioCtx: AudioContext | null = null;
  let srcNode: AudioBufferSourceNode | null = null;
  let rafId = 0;

  const stopEarly = () => {
    if (stopped) return;
    stopped = true;
    try {
      srcNode?.stop();
    } catch {
      // ignore
    }
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
  };

  const promise = new Promise<{ blob: Blob; extension: 'mp4' | 'webm'; label: string }>(
    (resolve, reject) => {
      if (typeof MediaRecorder === 'undefined' || !previewCanvas.captureStream) {
        reject(new Error('L’enregistrement vidéo n’est pas pris en charge par ce navigateur.'));
        return;
      }

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        const streamDest = audioCtx.createMediaStreamDestination();
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.8;

        srcNode = audioCtx.createBufferSource();
        srcNode.buffer = buffer;
        srcNode.connect(analyser);
        analyser.connect(streamDest);

        const canvasStream = previewCanvas.captureStream(30);
        const combined = new MediaStream([
          ...canvasStream.getVideoTracks(),
          ...streamDest.stream.getAudioTracks(),
        ]);

        const recOptions: MediaRecorderOptions = spec.mimeType
          ? { mimeType: spec.mimeType, videoBitsPerSecond: 3_500_000, audioBitsPerSecond: 192_000 }
          : { videoBitsPerSecond: 3_500_000 };

        recorder = new MediaRecorder(combined, recOptions);
        const chunks: BlobPart[] = [];

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        recorder.onerror = () => {
          cancelAnimationFrame(rafId);
          audioCtx?.close().catch(() => {});
          reject(new Error('Erreur pendant la création de la vidéo.'));
        };

        recorder.onstop = () => {
          cancelAnimationFrame(rafId);
          audioCtx?.close().catch(() => {});
          const mime = spec.mimeType || (spec.extension === 'mp4' ? 'video/mp4' : 'video/webm');
          const blob = new Blob(chunks, { type: mime });
          resolve({ blob, extension: spec.extension, label: spec.label });
        };

        const freqData = new Uint8Array(analyser.frequencyBinCount);
        const startPerf = performance.now();
        const totalMs = Math.max(500, durationSec * 1000);

        const drawFrame = (now: number) => {
          const elapsedMs = now - startPerf;
          const elapsedSec = Math.min(durationSec, elapsedMs / 1000);
          const progress = Math.min(1, elapsedMs / totalMs);

          // Studio obsidian backdrop
          const bgGrad = ctx2d.createRadialGradient(w * 0.5, h * 0.35, 80, w * 0.5, h * 0.5, w * 0.72);
          bgGrad.addColorStop(0, '#251E16');
          bgGrad.addColorStop(0.55, '#151519');
          bgGrad.addColorStop(1, '#0C0C0E');
          ctx2d.fillStyle = bgGrad;
          ctx2d.fillRect(0, 0, w, h);

          // Subtle spinning vinyl + sleeve art
          const cx = 310;
          const cy = 330;
          const angle = elapsedSec * 0.48;

          ctx2d.save();
          ctx2d.translate(cx, cy);
          ctx2d.rotate(angle);
          ctx2d.beginPath();
          ctx2d.arc(0, 0, 195, 0, Math.PI * 2);
          ctx2d.fillStyle = '#0B0B0D';
          ctx2d.fill();
          ctx2d.strokeStyle = '#33333D';
          ctx2d.lineWidth = 3;
          ctx2d.stroke();

          for (let gr = 125; gr < 185; gr += 10) {
            ctx2d.beginPath();
            ctx2d.arc(0, 0, gr, 0, Math.PI * 2);
            ctx2d.strokeStyle = 'rgba(255,255,255,0.04)';
            ctx2d.lineWidth = 1;
            ctx2d.stroke();
          }

          ctx2d.beginPath();
          ctx2d.arc(0, 0, 108, 0, Math.PI * 2);
          ctx2d.clip();
          if (coverLoaded) {
            ctx2d.drawImage(coverImg, -108, -108, 216, 216);
          } else {
            ctx2d.fillStyle = '#2C2318';
            ctx2d.fillRect(-108, -108, 216, 216);
          }
          ctx2d.restore();

          // Spindle center
          ctx2d.beginPath();
          ctx2d.arc(cx, cy, 12, 0, Math.PI * 2);
          ctx2d.fillStyle = '#111113';
          ctx2d.fill();
          ctx2d.strokeStyle = '#E59A3D';
          ctx2d.lineWidth = 3;
          ctx2d.stroke();

          // Right-hand metadata
          ctx2d.fillStyle = '#E59A3D';
          ctx2d.font = '600 22px system-ui, -apple-system, sans-serif';
          ctx2d.fillText(`Sonore · ${subtitle}`, 575, 225);

          ctx2d.fillStyle = '#F4F4F0';
          ctx2d.font = '700 48px system-ui, -apple-system, sans-serif';
          const shortTitle = title.length > 26 ? `${title.slice(0, 25)}…` : title;
          ctx2d.fillText(shortTitle, 575, 290);

          ctx2d.fillStyle = '#C8C8CE';
          ctx2d.font = '400 28px system-ui, -apple-system, sans-serif';
          const shortArtist = artist.length > 34 ? `${artist.slice(0, 33)}…` : artist;
          ctx2d.fillText(shortArtist, 575, 338);

          // Real-time amber spectrum analyzer bars
          analyser.getByteFrequencyData(freqData);
          const barCount = 40;
          const bx0 = 575;
          const byBase = 525;
          const bw = 11;
          const gap = 4;

          for (let i = 0; i < barCount; i++) {
            const bin = Math.min(freqData.length - 1, Math.floor((i / barCount) * 84));
            const val = freqData[bin] / 255;
            const bh = Math.max(6, val * (lyrics && lyrics.lines.length > 0 ? 112 : 145));
            const g = ctx2d.createLinearGradient(0, byBase - bh, 0, byBase);
            g.addColorStop(0, '#F7C97E');
            g.addColorStop(1, '#C97E24');
            ctx2d.fillStyle = g;
            ctx2d.fillRect(bx0 + i * (bw + gap), byBase - bh, bw, bh);
          }

          // Karaoke word-by-word lyrics overlay (when lyrics are present)
          if (lyrics && lyrics.lines.length > 0) {
            const lPos = findActiveLyricPosition(lyrics, elapsedSec);
            if (lPos.lineIndex >= 0) {
              const activeLine = lyrics.lines[lPos.lineIndex];
              ctx2d.save();
              ctx2d.font = '700 34px system-ui, -apple-system, sans-serif';
              ctx2d.textBaseline = 'middle';
              const words = activeLine.words;
              const spaceW = ctx2d.measureText(' ').width;
              const widths = words.map((wd) => ctx2d.measureText(wd.text).width);
              const totalW =
                widths.reduce((sum, x) => sum + x, 0) + Math.max(0, words.length - 1) * spaceW;

              const hasTrans = Boolean(activeLine.translation);
              let wx = (w - totalW) / 2;
              const wy = hasTrans ? 566 : 582;

              // Subtle dark backing ribbon for maximum legibility
              ctx2d.fillStyle = 'rgba(12, 12, 14, 0.76)';
              const padX = 24;
              const boxW = Math.min(w - 80, Math.max(totalW, hasTrans ? 520 : 0) + padX * 2);
              const boxX = (w - boxW) / 2;
              ctx2d.fillRect(boxX, hasTrans ? wy - 28 : wy - 28, boxW, hasTrans ? 82 : 56);

              for (let wi = 0; wi < words.length; wi++) {
                const wd = words[wi];
                const ww = widths[wi];
                if (wi < lPos.wordIndex) {
                  ctx2d.fillStyle = '#F7C97E';
                } else if (wi === lPos.wordIndex) {
                  const grad = ctx2d.createLinearGradient(wx, 0, wx + ww, 0);
                  const stop = Math.max(0, Math.min(1, lPos.wordProgress));
                  grad.addColorStop(0, '#F7C97E');
                  grad.addColorStop(stop, '#E59A3D');
                  grad.addColorStop(Math.min(1, stop + 0.02), '#9B9BA4');
                  grad.addColorStop(1, '#9B9BA4');
                  ctx2d.fillStyle = grad;
                } else {
                  ctx2d.fillStyle = '#7E7E89';
                }
                ctx2d.fillText(wd.text, wx, wy);
                wx += ww + spaceW;
              }

              if (hasTrans && activeLine.translation) {
                ctx2d.font = 'italic 400 22px system-ui, -apple-system, sans-serif';
                ctx2d.fillStyle = '#D8D8DF';
                const trText =
                  activeLine.translation.length > 76
                    ? `${activeLine.translation.slice(0, 75)}…`
                    : activeLine.translation;
                const trW = ctx2d.measureText(trText).width;
                ctx2d.fillText(trText, (w - trW) / 2, wy + 34);
              }
              ctx2d.restore();
            }
          }

          // Bottom timeline bar
          const px = 90;
          const py = 626;
          const pw = w - 180;
          ctx2d.fillStyle = '#2B2B33';
          ctx2d.fillRect(px, py, pw, 6);
          ctx2d.fillStyle = '#E59A3D';
          ctx2d.fillRect(px, py, pw * progress, 6);

          ctx2d.fillStyle = '#9B9BA4';
          ctx2d.font = '500 20px monospace';
          ctx2d.fillText(formatTime(elapsedSec), px, py + 36);
          const totLabel = formatTime(durationSec);
          ctx2d.fillText(totLabel, px + pw - ctx2d.measureText(totLabel).width, py + 36);

          onProgress?.(Math.round(progress * 100), elapsedSec);

          if (!stopped && elapsedMs < totalMs) {
            rafId = requestAnimationFrame(drawFrame);
          } else if (!stopped) {
            stopEarly();
          }
        };

        recorder.start(250);
        srcNode.start(0);
        rafId = requestAnimationFrame(drawFrame);
      } catch (err) {
        audioCtx?.close().catch(() => {});
        reject(err instanceof Error ? err : new Error('Impossible de démarrer l’export vidéo.'));
      }
    }
  );

  return { promise, stopEarly };
}
