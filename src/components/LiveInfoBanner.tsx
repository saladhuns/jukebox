import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Disc3,
  Pause,
  PictureInPicture2,
  Pin,
  Play,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import type { KaraokeLyrics, Track } from '../types/audio';
import { formatFileSize, formatTime } from '../utils/format';
import { findActiveLyricPosition } from '../utils/lyricsParser';

interface LiveInfoBannerProps {
  track: Track | undefined;
  isPlaying: boolean;
  isLoadingTrack: boolean;
  currentTime: number;
  duration: number;
  activeEffectsLabel: string;
  scanProgress: { done: number; total: number } | null;
  lyrics?: KaraokeLyrics | null;
  onOpenKaraoke?: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function LiveInfoBanner({
  track,
  isPlaying,
  isLoadingTrack,
  currentTime,
  duration,
  activeEffectsLabel,
  scanProgress,
  lyrics,
  onOpenKaraoke,
  onTogglePlay,
  onPrev,
  onNext,
}: LiveInfoBannerProps) {
  const lyricPos = lyrics ? findActiveLyricPosition(lyrics, currentTime) : null;
  const activeLyricLine =
    lyrics && lyricPos && lyricPos.lineIndex >= 0 ? lyrics.lines[lyricPos.lineIndex] : null;
  // Expanded by default so live ID3 metadata is immediately visible as a window
  const [expanded, setExpanded] = useState(true);
  const [floating, setFloating] = useState(false);
  const [hidden, setHidden] = useState(false);

  if (!track) return null;

  const stateLabel = isLoadingTrack ? 'Chargement…' : isPlaying ? 'En lecture' : 'En pause';
  const progressPct = duration > 0 ? Math.max(0, Math.min(100, (currentTime / duration) * 100)) : 0;
  const tagSourceLabel =
    track.source === 'demo'
      ? 'Piste studio intégrée'
      : track.tagVersion
        ? track.tagVersion
        : track.metadataLoaded
          ? 'Nom de fichier'
          : 'Analyse…';

  // If user closed the window, keep a crisp launcher button visible
  if (hidden) {
    return (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setHidden(false)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1C1C21] border border-[#E59A3D]/50 text-xs font-medium text-[#F4F4F0] hover:bg-[#26231D] transition-colors cursor-pointer"
        >
          <Disc3 className="w-4 h-4 text-[#E59A3D]" />
          Afficher la fenêtre d’informations en direct
        </button>
      </div>
    );
  }

  const windowContent = (
    <section
      aria-label="Fenêtre d’informations en direct"
      className={`rounded-xl bg-[#1C1C21] border border-[#E59A3D]/45 overflow-hidden shadow-2xl ${
        floating
          ? 'fixed bottom-4 right-4 z-40 w-[min(460px,calc(100vw-2rem))]'
          : 'w-full'
      }`}
    >
      {/* Window titlebar */}
      <div className="px-4 py-2 bg-[#141418] border-b border-[#2B2B33] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`text-xs font-semibold truncate ${
              isPlaying ? 'text-[#E59A3D]' : 'text-[#F4F4F0]'
            }`}
          >
            Informations en direct
          </span>
          <span aria-hidden="true" className="text-[#4A4A55]">·</span>
          <span className="text-xs text-[#C8C8CE] whitespace-nowrap">{stateLabel}</span>
          <span aria-hidden="true" className="text-[#4A4A55] hidden sm:inline">·</span>
          <span className="text-xs font-mono-tabular text-[#E59A3D] whitespace-nowrap hidden sm:inline">
            {formatTime(currentTime)} / {duration > 0 ? formatTime(duration) : '—:—'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setFloating((f) => !f)}
            title={floating ? 'Ancrer en haut de la page' : 'Détacher en fenêtre flottante'}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[#C8C8CE] hover:text-[#F4F4F0] hover:bg-[#26262C] transition-colors cursor-pointer whitespace-nowrap"
          >
            {floating ? (
              <>
                <Pin className="w-3 h-3 text-[#E59A3D]" />
                Ancrer
              </>
            ) : (
              <>
                <PictureInPicture2 className="w-3 h-3 text-[#E59A3D]" />
                Flottante
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            title={expanded ? 'Réduire les détails ID3' : 'Afficher les détails ID3'}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[#C8C8CE] hover:text-[#F4F4F0] hover:bg-[#26262C] transition-colors cursor-pointer whitespace-nowrap"
          >
            {expanded ? 'Réduire' : 'Détails'}
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setHidden(true)}
            aria-label="Masquer la fenêtre"
            title="Masquer la fenêtre"
            className="p-1 rounded text-[#9B9BA4] hover:text-[#F4F4F0] hover:bg-[#26262C] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main live banner row */}
      <div className="px-4 py-3.5 flex items-center gap-4">
        {/* Real embedded cover art thumbnail */}
        <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-lg overflow-hidden bg-[#111113] border border-[#34343D] shrink-0">
          {track.coverUrl ? (
            <img
              src={track.coverUrl}
              alt={track.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#2B2318] to-[#141418] flex items-center justify-center">
              <Disc3 className="w-8 h-8 text-[#E59A3D]" />
            </div>
          )}
        </div>

        {/* Title / Artist / Effects */}
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#F4F4F0] truncate">
            {track.trackNumber ? `${track.trackNumber.split('/')[0].padStart(2, '0')} · ` : ''}
            {track.title}
          </h2>
          <p className="text-sm text-[#D6D6DC] truncate">
            {track.artist}
            {track.album ? ` · ${track.album}` : ''}
          </p>
          <p className="text-xs text-[#9B9BA4] truncate">
            Effets actifs : <span className="text-[#E59A3D]">{activeEffectsLabel}</span>
            <span aria-hidden="true"> · </span>
            <span className="font-mono-tabular">
              {formatTime(currentTime)} / {duration > 0 ? formatTime(duration) : '—:—'}
            </span>
          </p>
        </div>

        {/* Inline live controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Piste précédente"
            className="p-2 rounded-lg text-[#C8C8CE] hover:text-[#F4F4F0] hover:bg-[#26262C] transition-colors cursor-pointer"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Lecture'}
            disabled={isLoadingTrack}
            className="w-10 h-10 rounded-full bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-[#111113]" />
            ) : (
              <Play className="w-4 h-4 fill-[#111113] ml-0.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Piste suivante"
            className="p-2 rounded-lg text-[#C8C8CE] hover:text-[#F4F4F0] hover:bg-[#26262C] transition-colors cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live progress bar */}
      <div className="h-[3px] w-full bg-[#26262E]">
        <div
          className="h-full bg-[#E59A3D] transition-all duration-100"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Live karaoke lyric ribbon when lyrics are loaded */}
      {activeLyricLine && lyricPos && (
        <button
          type="button"
          onClick={onOpenKaraoke}
          className="w-full px-4 py-2 bg-[#161411] border-t border-[#3B2E1E] text-center hover:bg-[#1E1913] transition-colors cursor-pointer"
        >
          <span className="inline-flex flex-wrap items-baseline justify-center gap-x-1.5 text-sm sm:text-base font-display font-bold">
            {activeLyricLine.words.map((w, wi) => {
              const sung = wi < lyricPos.wordIndex;
              const singing = wi === lyricPos.wordIndex;
              return (
                <span
                  key={`${wi}-${w.start}`}
                  className={
                    singing
                      ? 'text-[#F7C97E] underline decoration-[#E59A3D] underline-offset-4'
                      : sung
                        ? 'text-[#E59A3D]'
                        : 'text-[#868690]'
                  }
                >
                  {w.text}
                </span>
              );
            })}
          </span>
          {activeLyricLine.translation && (
            <span className="block text-xs italic text-[#C8C8CE] mt-0.5 truncate">
              {activeLyricLine.translation}
            </span>
          )}
        </button>
      )}

      {/* Full ID3 metadata grid — open by default */}
      {expanded && (
        <div
          className={`px-4 py-3 bg-[#141418] border-t border-[#26262E] grid gap-x-5 gap-y-2.5 text-xs ${
            floating ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
          }`}
        >
          <div>
            <p className="text-[#868690] mb-0.5">Titre (ID3)</p>
            <p className="text-[#F4F4F0] truncate font-medium">{track.title}</p>
          </div>
          <div>
            <p className="text-[#868690] mb-0.5">Artiste</p>
            <p className="text-[#F4F4F0] truncate">{track.artist || 'Non renseigné'}</p>
          </div>
          <div>
            <p className="text-[#868690] mb-0.5">Album</p>
            <p className="text-[#F4F4F0] truncate">{track.album || 'Non renseigné'}</p>
          </div>
          <div>
            <p className="text-[#868690] mb-0.5">Année · Genre</p>
            <p className="text-[#F4F4F0] truncate">
              {track.year || '—'} · {track.genre || '—'}
            </p>
          </div>
          <div>
            <p className="text-[#868690] mb-0.5">Piste · BPM</p>
            <p className="text-[#F4F4F0] font-mono-tabular truncate">
              {track.trackNumber || '—'} · {track.bpm ? `${track.bpm} BPM` : '—'}
            </p>
          </div>
          <div>
            <p className="text-[#868690] mb-0.5">Source · Pochette</p>
            <p className="text-[#F4F4F0] truncate">
              {tagSourceLabel} · {track.hasEmbeddedCover ? 'Intégrée' : track.coverUrl ? 'Incluse' : 'Aucune'}
              {track.sizeBytes ? ` (${formatFileSize(track.sizeBytes)})` : ''}
            </p>
          </div>
        </div>
      )}

      {/* Background ID3 scan status strip when importing a folder */}
      {scanProgress && scanProgress.total > 0 && (
        <div className="px-4 py-1.5 bg-[#211C15] border-t border-[#5C4529] flex items-center justify-between gap-4 text-[11px] font-mono-tabular text-[#F7DFBA]">
          <span>Analyse des tags ID3, pochettes et durées en cours…</span>
          <span className="text-[#E59A3D] shrink-0">
            {scanProgress.done} / {scanProgress.total}
          </span>
        </div>
      )}
    </section>
  );

  return windowContent;
}
