import { useEffect, useRef } from 'react';
import { audioEngine } from '../audio/audioEngine';
import type { VisualizerMode } from '../types/audio';

interface VisualizerProps {
  mode: VisualizerMode;
  isPlaying: boolean;
  onModeChange: (mode: VisualizerMode) => void;
}

const MODES: { id: VisualizerMode; label: string }[] = [
  { id: 'spectrum', label: 'Spectre' },
  { id: 'oscilloscope', label: 'Oscilloscope' },
  { id: 'vu', label: 'Vumètres' },
];

export function Visualizer({ mode, isPlaying, onModeChange }: VisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const peaksRef = useRef<number[]>(new Array(48).fill(0));
  const vuPeakRef = useRef({ l: 0, r: 0 });
  const vuSmoothRef = useRef({ l: 0, r: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const freqData = new Uint8Array(1024);
    const timeData = new Uint8Array(1024);
    const leftData = new Uint8Array(256);
    const rightData = new Uint8Array(256);

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(100, Math.floor(rect.width));
      const h = Math.max(60, Math.floor(rect.height));

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Subtle recessed analyzer grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const gy = Math.round((h / 4) * i) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      const analyser = audioEngine.mainAnalyser;
      const leftA = audioEngine.leftAnalyser;
      const rightA = audioEngine.rightAnalyser;

      if (mode === 'spectrum') {
        const barCount = 48;
        if (analyser) {
          analyser.getByteFrequencyData(freqData);
        } else {
          freqData.fill(0);
        }

        const gap = 3;
        const barW = Math.max(2, (w - gap * (barCount - 1)) / barCount);

        for (let i = 0; i < barCount; i++) {
          // Logarithmic bin sampling for musical visual balance
          const minBin = 1;
          const maxBin = Math.min(freqData.length - 1, 760);
          const startRatio = Math.pow(i / barCount, 2.05);
          const endRatio = Math.pow((i + 1) / barCount, 2.05);
          const sBin = Math.floor(minBin + startRatio * (maxBin - minBin));
          const eBin = Math.max(sBin + 1, Math.floor(minBin + endRatio * (maxBin - minBin)));

          let sum = 0;
          for (let b = sBin; b < eBin; b++) {
            sum += freqData[b];
          }
          const avg = sum / Math.max(1, eBin - sBin);
          let val = avg / 255;
          // Gentle treble tilt compensation
          val = Math.min(1, val * (0.95 + (i / barCount) * 0.45));
          if (!isPlaying && val < 0.01) val = 0;

          if (val > peaksRef.current[i]) {
            peaksRef.current[i] = val;
          } else {
            peaksRef.current[i] = Math.max(0, peaksRef.current[i] - 0.012);
          }

          const barH = Math.max(2, val * (h - 14));
          const x = i * (barW + gap);
          const y = h - barH;

          const grad = ctx.createLinearGradient(0, y, 0, h);
          grad.addColorStop(0, '#F5B55B');
          grad.addColorStop(0.6, '#E59A3D');
          grad.addColorStop(1, '#7D4E1D');
          ctx.fillStyle = val > 0.01 ? grad : '#2A2A31';
          ctx.fillRect(x, y, barW, barH);

          // Peak hold cap
          if (peaksRef.current[i] > 0.03) {
            const py = h - peaksRef.current[i] * (h - 14) - 3;
            ctx.fillStyle = '#F7DFBA';
            ctx.fillRect(x, Math.max(2, py), barW, 2);
          }
        }
      } else if (mode === 'oscilloscope') {
        if (analyser) {
          analyser.getByteTimeDomainData(timeData);
        } else {
          timeData.fill(128);
        }

        // Center reference line
        ctx.strokeStyle = 'rgba(229, 154, 61, 0.16)';
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();

        ctx.strokeStyle = '#E59A3D';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const slice = w / timeData.length;
        for (let i = 0; i < timeData.length; i++) {
          const v = (timeData[i] - 128) / 128;
          const x = i * slice;
          const y = h / 2 + v * (h * 0.44);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else {
        // Stereo L/R segmented VU meters
        let rmsL = 0;
        let rmsR = 0;
        if (leftA && rightA) {
          leftA.getByteTimeDomainData(leftData);
          rightA.getByteTimeDomainData(rightData);
          let sL = 0;
          let sR = 0;
          for (let i = 0; i < leftData.length; i++) {
            const vL = (leftData[i] - 128) / 128;
            const vR = (rightData[i] - 128) / 128;
            sL += vL * vL;
            sR += vR * vR;
          }
          rmsL = Math.min(1, Math.sqrt(sL / leftData.length) * 2.4);
          rmsR = Math.min(1, Math.sqrt(sR / rightData.length) * 2.4);
        }

        vuSmoothRef.current.l = vuSmoothRef.current.l * 0.72 + rmsL * 0.28;
        vuSmoothRef.current.r = vuSmoothRef.current.r * 0.72 + rmsR * 0.28;
        vuPeakRef.current.l = Math.max(vuSmoothRef.current.l, vuPeakRef.current.l - 0.008);
        vuPeakRef.current.r = Math.max(vuSmoothRef.current.r, vuPeakRef.current.r - 0.008);

        const segs = 32;
        const padLeft = 26;
        const meterW = w - padLeft - 8;
        const gap = 3;
        const segW = Math.max(3, (meterW - gap * (segs - 1)) / segs);
        const meterH = Math.max(16, (h - 38) / 2);

        const drawChannel = (label: string, val: number, peak: number, y: number) => {
          ctx.fillStyle = '#9B9BA4';
          ctx.font = '600 11px "JetBrains Mono", monospace';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, 6, y + meterH / 2);

          const peakIdx = Math.round(peak * (segs - 1));
          for (let i = 0; i < segs; i++) {
            const ratio = i / segs;
            const active = ratio <= val;
            const isPeak = peak > 0.03 && i === peakIdx;
            const x = padLeft + i * (segW + gap);

            if (active || isPeak) {
              if (ratio > 0.84) ctx.fillStyle = '#DC4C3E';
              else if (ratio > 0.66) ctx.fillStyle = '#F5B55B';
              else ctx.fillStyle = '#E59A3D';
            } else {
              ctx.fillStyle = '#26262C';
            }
            ctx.fillRect(x, y, segW, meterH);
          }
        };

        drawChannel('G', vuSmoothRef.current.l, vuPeakRef.current.l, 12);
        drawChannel('D', vuSmoothRef.current.r, vuPeakRef.current.r, 12 + meterH + 14);
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [mode, isPlaying]);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs font-medium text-[#9B9BA4]">Analyseur de sortie</span>
        <div className="flex items-center gap-0.5 rounded-md bg-[#111113] p-0.5 border border-[#2F2F36]">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onModeChange(m.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === m.id
                  ? 'bg-[#26262C] text-[#F4F4F0]'
                  : 'text-[#9B9BA4] hover:text-[#F4F4F0]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative h-28 w-full rounded-lg bg-[#111113] border border-[#2A2A31] overflow-hidden px-2 py-1.5">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>
    </div>
  );
}
