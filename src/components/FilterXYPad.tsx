import { useRef, useState } from 'react';
import { formatFreq, freqToLogScale, logScaleToFreq } from '../utils/format';

interface FilterXYPadProps {
  frequency: number;
  q: number;
  enabled: boolean;
  onChange: (frequency: number, q: number) => void;
}

export function FilterXYPad({ frequency, q, enabled, onChange }: FilterXYPadProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const normX = freqToLogScale(frequency, 60, 18000);
  const normY = 1 - Math.max(0, Math.min(1, (q - 0.5) / 17.5));

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rx = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const ry = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    const newFreq = logScaleToFreq(rx, 60, 18000);
    const newQ = 0.5 + (1 - ry) * 17.5;
    onChange(Math.round(newFreq), Math.round(newQ * 10) / 10);
  };

  return (
    <div
      ref={padRef}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (dragging) updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerUp={() => setDragging(false)}
      className={`relative h-44 w-full rounded-lg border select-none touch-none overflow-hidden cursor-crosshair transition-opacity ${
        enabled
          ? 'bg-[#111113] border-[#34343D] opacity-100'
          : 'bg-[#111113] border-[#26262C] opacity-60'
      }`}
    >
      {/* Grid hairlines */}
      {[0.25, 0.5, 0.75].map((pos) => (
        <div
          key={`v-${pos}`}
          className="absolute top-0 bottom-0 w-px bg-[#23232A]"
          style={{ left: `${pos * 100}%` }}
        />
      ))}
      {[0.25, 0.5, 0.75].map((pos) => (
        <div
          key={`h-${pos}`}
          className="absolute left-0 right-0 h-px bg-[#23232A]"
          style={{ top: `${pos * 100}%` }}
        />
      ))}

      {/* Frequency axis markers */}
      <span className="absolute bottom-1.5 left-2 text-[10px] font-mono-tabular text-[#6F6F78] pointer-events-none">
        60 Hz
      </span>
      <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 text-[10px] font-mono-tabular text-[#6F6F78] pointer-events-none">
        1 kHz
      </span>
      <span className="absolute bottom-1.5 right-2 text-[10px] font-mono-tabular text-[#6F6F78] pointer-events-none">
        18 kHz
      </span>
      <span className="absolute top-1.5 left-2 text-[10px] font-mono-tabular text-[#6F6F78] pointer-events-none">
        Résonance Q
      </span>

      {/* Crosshair */}
      <div
        className="absolute top-0 bottom-0 w-px bg-[#E59A3D]/35 pointer-events-none"
        style={{ left: `${normX * 100}%` }}
      />
      <div
        className="absolute left-0 right-0 h-px bg-[#E59A3D]/35 pointer-events-none"
        style={{ top: `${normY * 100}%` }}
      />

      {/* Handle */}
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        style={{ left: `${normX * 100}%`, top: `${normY * 100}%` }}
      >
        <div
          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
            enabled
              ? 'border-[#E59A3D] bg-[#E59A3D]/25'
              : 'border-[#6F6F78] bg-[#26262C]/60'
          }`}
        >
          <div className={`w-1.5 h-1.5 rounded-full ${enabled ? 'bg-[#F4F4F0]' : 'bg-[#6F6F78]'}`} />
        </div>
      </div>

      {/* Live readout */}
      <div className="absolute top-1.5 right-2 text-[11px] font-mono-tabular text-[#F4F4F0] pointer-events-none">
        {formatFreq(frequency)} · Q {q.toFixed(1)}
      </div>
    </div>
  );
}
