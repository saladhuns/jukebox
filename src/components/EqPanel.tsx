import { useEffect, useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import { EQ_LABELS, EQ_PRESETS } from '../audio/presets';
import type { EqState } from '../types/audio';
import { formatDb } from '../utils/format';

interface EqPanelProps {
  eq: EqState;
  onChange: (next: EqState) => void;
}

export function EqPanel({ eq, onChange }: EqPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Draw smooth EQ response curve
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(120, Math.floor(rect.width));
    const h = Math.max(60, Math.floor(rect.height));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, w, h);

    // 0 dB center line and +6/-6 guides
    [-6, 0, 6].forEach((db) => {
      const y = h / 2 - (db / 14) * (h / 2);
      ctx.strokeStyle = db === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(w, Math.round(y) + 0.5);
      ctx.stroke();
    });

    const pts = eq.bands.map((gain, i) => ({
      x: (i / (eq.bands.length - 1)) * (w - 28) + 14,
      y: h / 2 - ((eq.enabled ? gain : 0) / 14) * (h / 2),
    }));

    // Fill area under curve
    ctx.beginPath();
    ctx.moveTo(pts[0].x, h / 2);
    ctx.lineTo(pts[0].x, pts[0].y);
    for (let i = 0; i < pts.length - 1; i++) {
      const xc = (pts[i].x + pts[i + 1].x) / 2;
      const yc = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.lineTo(last.x, h / 2);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, eq.enabled ? 'rgba(229, 154, 61, 0.28)' : 'rgba(155, 155, 164, 0.1)');
    grad.addColorStop(1, 'rgba(229, 154, 61, 0.02)');
    ctx.fillStyle = grad;
    ctx.fill();

    // Stroke curve
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 0; i < pts.length - 1; i++) {
      const xc = (pts[i].x + pts[i + 1].x) / 2;
      const yc = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
    }
    ctx.lineTo(last.x, last.y);
    ctx.strokeStyle = eq.enabled ? '#E59A3D' : '#6F6F78';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Control dots
    pts.forEach((p) => {
      ctx.fillStyle = eq.enabled ? '#F4F4F0' : '#6F6F78';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }, [eq.bands, eq.enabled]);

  const setBand = (index: number, value: number) => {
    const next = [...eq.bands];
    next[index] = value;
    onChange({ ...eq, bands: next, presetId: 'custom' });
  };

  return (
    <div className="space-y-4">
      {/* Header row with presets */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 bg-[#111113] p-1 rounded-lg border border-[#2A2A31]">
          {EQ_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange({ enabled: true, presetId: preset.id, bands: [...preset.bands] })}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                eq.presetId === preset.id && eq.enabled
                  ? 'bg-[#2A2A32] text-[#F4F4F0]'
                  : 'text-[#9B9BA4] hover:text-[#F4F4F0]'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onChange({ ...eq, presetId: 'flat', bands: new Array(10).fill(0) })}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#9B9BA4] hover:text-[#F4F4F0] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Réinitialiser
        </button>
      </div>

      {/* Live EQ curve */}
      <div className="h-24 w-full rounded-lg bg-[#111113] border border-[#2A2A31] px-2 py-1 overflow-hidden">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      {/* 10 Vertical Faders */}
      <div className="overflow-x-auto pb-1">
        <div className="grid grid-cols-10 gap-1 min-w-[540px] items-center justify-items-center pt-1">
          {EQ_LABELS.map((label, i) => (
            <div key={label} className="flex flex-col items-center gap-1.5">
              <span className="text-[11px] font-mono-tabular text-[#9B9BA4] h-4">
                {eq.bands[i] === 0 ? '0' : eq.bands[i] > 0 ? `+${eq.bands[i].toFixed(0)}` : eq.bands[i].toFixed(0)}
              </span>
              <input
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={eq.bands[i]}
                aria-label={`Bande ${label} Hz (${formatDb(eq.bands[i])})`}
                onChange={(e) => setBand(i, parseFloat(e.target.value))}
                className={`eq-fader ${eq.enabled ? '' : 'opacity-45'}`}
              />
              <span className="text-[11px] font-mono-tabular text-[#9B9BA4]">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
