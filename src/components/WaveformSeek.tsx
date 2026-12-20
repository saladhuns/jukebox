import { useRef, useState } from 'react';
import { formatTime } from '../utils/format';

interface WaveformSeekProps {
  waveform: number[];
  currentTime: number;
  duration: number;
  onSeek: (seconds: number) => void;
}

export function WaveformSeek({ waveform, currentTime, duration, onSeek }: WaveformSeekProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const progress = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
  const bars = waveform.length > 0 ? waveform : new Array(80).fill(0.28);

  const ratioFromEvent = (clientX: number): number => {
    const el = containerRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    const ratio = ratioFromEvent(e.clientX);
    if (duration > 0) onSeek(ratio * duration);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ratio = ratioFromEvent(e.clientX);
    setHoverRatio(ratio);
    if (isDragging && duration > 0) {
      onSeek(ratio * duration);
    }
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  return (
    <div className="space-y-1.5 select-none">
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="Position de lecture"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(currentTime)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          setHoverRatio(null);
          setIsDragging(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') onSeek(Math.min(duration, currentTime + 5));
          if (e.key === 'ArrowLeft') onSeek(Math.max(0, currentTime - 5));
        }}
        className="relative h-14 w-full flex items-center gap-[2px] cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A3D]/60 px-1"
      >
        {bars.map((amp, i) => {
          const barRatio = i / Math.max(1, bars.length - 1);
          const isPlayed = barRatio <= progress;
          const isHovered = hoverRatio !== null && barRatio <= hoverRatio && !isPlayed;
          const heightPct = Math.max(12, Math.min(96, amp * 96));

          return (
            <div
              key={i}
              className="flex-1 rounded-full transition-colors duration-75"
              style={{
                height: `${heightPct}%`,
                backgroundColor: isPlayed
                  ? '#E59A3D'
                  : isHovered
                    ? '#5C4529'
                    : '#31313A',
              }}
            />
          );
        })}

        {/* Playhead */}
        <div
          className="absolute top-0 bottom-0 w-[2px] bg-[#F4F4F0] pointer-events-none"
          style={{ left: `calc(${progress * 100}% - 1px)` }}
        />

        {/* Hover preview timestamp */}
        {hoverRatio !== null && duration > 0 && (
          <div
            className="absolute -top-6 px-1.5 py-0.5 rounded bg-[#26262C] border border-[#3A3A44] text-[11px] font-mono-tabular text-[#F4F4F0] pointer-events-none -translate-x-1/2"
            style={{ left: `${Math.max(6, Math.min(94, hoverRatio * 100))}%` }}
          >
            {formatTime(hoverRatio * duration)}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-xs font-mono-tabular text-[#9B9BA4]">
        <span>{formatTime(currentTime)}</span>
        <span>-{formatTime(Math.max(0, duration - currentTime))}</span>
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  );
}
