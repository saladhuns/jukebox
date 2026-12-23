import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  Languages,
  Loader2,
  Maximize2,
  Mic,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
  Upload,
  VolumeX,
} from 'lucide-react';
import { triggerDownload } from '../audio/exporters';
import type { KaraokeLyrics, SeparatedStemSet, Track } from '../types/audio';
import { formatTime } from '../utils/format';
import {
  findActiveLyricPosition,
  normalizeLyricLines,
  parseLyricsText,
  serializeToEnhancedLrc,
} from '../utils/lyricsParser';

interface KaraokeViewProps {
  track: Track | undefined;
  lyrics: KaraokeLyrics | null;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  stemSet: SeparatedStemSet | null;
  isKaraokeMixActive: boolean;
  isTranscribing: boolean;
  isTranslating: boolean;
  transcribeError: string | null;
  /** The full-screen stage would cover an embedded video, so it can be turned off. */
  allowStage?: boolean;
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  onUpdateLyrics: (next: KaraokeLyrics | null) => void;
  onTranscribe: () => void;
  onTranslate: () => void;
  onToggleKaraokeMix: () => void;
  onClearTranscribeError: () => void;
}

type FontScale = 'normal' | 'large' | 'stage';

const SOURCE_LABELS: Record<KaraokeLyrics['source'], string> = {
  id3: 'Tags MP3 intégrés',
  lrc: 'Fichier .LRC',
  manual: 'Texte saisi',
  transcribed: 'Transcription audio',
};

export function KaraokeView({
  track,
  lyrics,
  currentTime,
  duration,
  isPlaying,
  stemSet,
  isKaraokeMixActive,
  isTranscribing,
  isTranslating,
  transcribeError,
  allowStage = true,
  onTogglePlay,
  onSeek,
  onUpdateLyrics,
  onTranscribe,
  onTranslate,
  onToggleKaraokeMix,
  onClearTranscribeError,
}: KaraokeViewProps) {
  const [fontScale, setFontScale] = useState<FontScale>('large');
  const [showTranslation, setShowTranslation] = useState(true);
  const [stageFullscreen, setStageFullscreen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorText, setEditorText] = useState('');
  const [syncMode, setSyncMode] = useState(false);
  const [syncCursor, setSyncCursor] = useState(0);
  const [syncDraftStarts, setSyncDraftStarts] = useState<number[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const lrcInputRef = useRef<HTMLInputElement | null>(null);
  const activeLineRef = useRef<HTMLDivElement | null>(null);

  const activePos = useMemo(
    () => findActiveLyricPosition(lyrics, currentTime),
    [lyrics, currentTime]
  );

  // Smoothly keep the currently sung line centered in the lyrics viewport
  useEffect(() => {
    if (activePos.lineIndex >= 0 && activeLineRef.current && !editorOpen && !syncMode) {
      activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activePos.lineIndex, editorOpen, syncMode]);

  // Allow Escape to exit fullscreen stage mode & Space to tap-sync when in sync mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (stageFullscreen) setStageFullscreen(false);
        if (syncMode) setSyncMode(false);
        return;
      }
      if (syncMode && e.code === 'Space') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        e.stopPropagation();
        handleTapSyncLine();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  if (!track) return null;

  const trackKey = lyrics?.trackKey ?? `${track.id}::${track.title}::${track.artist}`;
  const hasCurrentStems = Boolean(stemSet && stemSet.sourceTrackId === track.id);

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseLyricsText(text, trackKey, duration, 'lrc');
      if (!parsed) {
        setNotice('Le fichier importé ne contient aucune parole exploitable.');
        return;
      }
      onUpdateLyrics({ ...parsed, trackKey });
      setNotice(`Paroles importées depuis « ${file.name} » (${parsed.lines.length} lignes).`);
      setEditorOpen(false);
    } catch {
      setNotice('Impossible de lire ce fichier de paroles.');
    }
  };

  const handleOpenEditor = () => {
    if (lyrics) {
      setEditorText(
        lyrics.lines.map((l) => l.text).join('\n')
      );
    } else {
      setEditorText('');
    }
    setEditorOpen(true);
    setSyncMode(false);
  };

  const handleSaveEditorText = () => {
    const parsed = parseLyricsText(editorText, trackKey, duration, 'manual');
    if (!parsed) {
      setNotice('Ajoutez au moins une ligne de texte.');
      return;
    }
    onUpdateLyrics({ ...parsed, trackKey });
    setEditorOpen(false);
    setNotice('Paroles enregistrées. Utilisez « Synchro au rythme » pour caler chaque ligne.');
  };

  const handleExportLrc = () => {
    if (!lyrics) return;
    const lrc = serializeToEnhancedLrc(lyrics, track.title, track.artist);
    const blob = new Blob([lrc], { type: 'text/plain;charset=utf-8' });
    const safeName = (track.title || 'karaoke').replace(/[^\p{L}\p{N}._-]+/gu, '-');
    triggerDownload(blob, `${safeName}.lrc`);
    setNotice(`Fichier « ${safeName}.lrc » téléchargé (synchronisation mot à mot incluse).`);
  };

  const handleAdjustOffset = (delta: number) => {
    if (!lyrics) return;
    const nextOffset = Math.max(-10, Math.min(10, Number((lyrics.offsetSec + delta).toFixed(2))));
    onUpdateLyrics({ ...lyrics, offsetSec: nextOffset });
  };

  const handleStartSyncMode = () => {
    if (!lyrics || lyrics.lines.length === 0) return;
    setEditorOpen(false);
    setSyncCursor(0);
    setSyncDraftStarts([]);
    setSyncMode(true);
    onSeek(0);
    if (!isPlaying) onTogglePlay();
  };

  const handleTapSyncLine = () => {
    if (!lyrics || !syncMode) return;
    const nextStarts = [...syncDraftStarts, currentTime];
    const nextCursor = syncCursor + 1;

    if (nextCursor >= lyrics.lines.length) {
      // Finalize synchronized lines with word-level interpolation
      const rebuilt = normalizeLyricLines(
        lyrics.lines.map((l, i) => ({
          start: nextStarts[i] ?? l.start,
          text: l.text,
        })),
        duration
      );
      onUpdateLyrics({ ...lyrics, source: 'lrc', offsetSec: 0, lines: rebuilt });
      setSyncMode(false);
      setNotice('Synchronisation manuelle enregistrée avec surbrillance mot à mot.');
    } else {
      setSyncDraftStarts(nextStarts);
      setSyncCursor(nextCursor);
    }
  };

  const activeSizeClass =
    fontScale === 'stage'
      ? 'text-4xl sm:text-5xl lg:text-6xl leading-[1.22]'
      : fontScale === 'large'
        ? 'text-3xl sm:text-4xl lg:text-5xl leading-[1.25]'
        : 'text-2xl sm:text-3xl leading-[1.3]';

  const inactiveSizeClass =
    fontScale === 'stage'
      ? 'text-xl sm:text-2xl lg:text-3xl'
      : fontScale === 'large'
        ? 'text-lg sm:text-xl lg:text-2xl'
        : 'text-base sm:text-lg';

  const progressPct = duration > 0 ? Math.max(0, Math.min(100, (currentTime / duration) * 100)) : 0;

  return (
    <div
      className={
        stageFullscreen
          ? 'fixed inset-0 z-50 bg-[#0D0D10] flex flex-col p-4 sm:p-8'
          : 'space-y-5'
      }
    >
      {/* Hidden file picker for .lrc / .txt */}
      <input
        ref={lrcInputRef}
        type="file"
        accept=".lrc,.txt,.srt,text/plain"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImportFile(f);
          e.target.value = '';
        }}
      />

      {/* Top Controls Bar */}
      <section className="rounded-xl bg-[#18181B] border border-[#2B2B33] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F4F4F0] truncate">
              Karaoké
            </h1>
            {lyrics && (
              <span className="text-xs text-[#E59A3D] font-medium">
                {SOURCE_LABELS[lyrics.source]} · {lyrics.lines.length} lignes
              </span>
            )}
          </div>
          <p className="text-xs text-[#9B9BA4] truncate">
            {track.title} — {track.artist}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Vocal cut toggle when stems exist */}
          {hasCurrentStems && (
            <button
              type="button"
              onClick={onToggleKaraokeMix}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isKaraokeMixActive
                  ? 'bg-[#2A2419] border-[#E59A3D] text-[#F7DFBA]'
                  : 'bg-[#111113] border-[#2A2A31] text-[#C8C8CE] hover:border-[#41414D]'
              }`}
            >
              <VolumeX className="w-3.5 h-3.5" />
              {isKaraokeMixActive ? 'Voix coupée' : 'Couper la voix'}
            </button>
          )}

          {/* Auto-transcribe audio */}
          <button
            type="button"
            onClick={onTranscribe}
            disabled={isTranscribing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {isTranscribing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {isTranscribing
              ? 'Transcription…'
              : hasCurrentStems
                ? 'Transcrire la piste Voix'
                : 'Transcrire l’audio'}
          </button>

          {/* Translate lyrics to French */}
          {lyrics && (
            <button
              type="button"
              onClick={onTranslate}
              disabled={isTranslating}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111113] border border-[#3B2E1E] hover:border-[#E59A3D] text-xs font-medium text-[#F7DFBA] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {isTranslating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E59A3D]" />
              ) : (
                <Languages className="w-3.5 h-3.5 text-[#E59A3D]" />
              )}
              {isTranslating
                ? 'Traduction…'
                : lyrics.lines.some((l) => Boolean(l.translation))
                  ? 'Retraduire FR'
                  : 'Traduire en français'}
            </button>
          )}

          {/* Import .lrc / .txt */}
          <button
            type="button"
            onClick={() => lrcInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111113] border border-[#2A2A31] hover:border-[#41414D] text-xs font-medium text-[#C8C8CE] hover:text-[#F4F4F0] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Importer .LRC
          </button>

          {/* Text editor */}
          <button
            type="button"
            onClick={handleOpenEditor}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111113] border border-[#2A2A31] hover:border-[#41414D] text-xs font-medium text-[#C8C8CE] hover:text-[#F4F4F0] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Éditer
          </button>

          {/* Fullscreen stage */}
          {allowStage && <button
            type="button"
            onClick={() => setStageFullscreen((v) => !v)}
            aria-label={stageFullscreen ? 'Quitter le plein écran' : 'Mode scène plein écran'}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111113] border border-[#2A2A31] hover:border-[#41414D] text-xs font-medium text-[#C8C8CE] hover:text-[#F4F4F0] transition-colors cursor-pointer whitespace-nowrap"
          >
            {stageFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{stageFullscreen ? 'Réduire' : 'Scène'}</span>
          </button>}
        </div>
      </section>

      {/* Errors / Notices */}
      {transcribeError && (
        <div className="flex items-center justify-between gap-4 rounded-lg bg-[#2A1B1B] border border-[#5A2D2D] px-4 py-2.5 text-xs text-[#F28B82]">
          <span>{transcribeError}</span>
          <button
            type="button"
            onClick={onClearTranscribeError}
            className="text-[#F4F4F0] hover:underline shrink-0 cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}
      {notice && !transcribeError && (
        <div className="flex items-center justify-between gap-4 rounded-lg bg-[#211C15] border border-[#5C4529] px-4 py-2.5 text-xs text-[#F7DFBA]">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[#E59A3D] hover:underline shrink-0 cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Lyrics Editor Drawer */}
      {editorOpen && (
        <section className="rounded-xl bg-[#18181B] border border-[#2B2B33] p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-[#F4F4F0]">
              Coller ou modifier les paroles
            </h2>
            <span className="text-xs text-[#9B9BA4]">
              Formats acceptés : texte simple ou LRC avec minutage [mm:ss.xx]
            </span>
          </div>
          <textarea
            rows={8}
            value={editorText}
            onChange={(e) => setEditorText(e.target.value)}
            placeholder={'[00:12.00] Première ligne chantée\n[00:16.50] Deuxième ligne chantée\n...'}
            className="w-full rounded-lg bg-[#111113] border border-[#2A2A31] focus:border-[#E59A3D] focus:outline-none p-3 text-sm text-[#F4F4F0] placeholder:text-[#5B5B66] font-mono"
          />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="px-3 py-1.5 rounded-lg text-xs text-[#9B9BA4] hover:text-[#F4F4F0] cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleSaveEditorText}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] text-xs font-semibold cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Afficher en karaoké
            </button>
          </div>
        </section>
      )}

      {/* Tap-to-sync Live Bar */}
      {syncMode && lyrics && (
        <section className="rounded-xl bg-[#241E16] border border-[#E59A3D]/60 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-semibold text-[#E59A3D]">
              Synchronisation en direct · Ligne {syncCursor + 1} / {lyrics.lines.length}
            </p>
            <p className="font-display text-lg font-bold text-[#F4F4F0] truncate">
              {lyrics.lines[syncCursor]?.text}
            </p>
            <p className="text-[11px] text-[#C8C8CE]">
              Appuyez sur <span className="font-mono text-[#F7C97E]">Espace</span> ou cliquez au moment exact où cette phrase commence.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTapSyncLine}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] text-xs font-semibold cursor-pointer"
            >
              <Timer className="w-4 h-4" />
              Caler cette ligne ({formatTime(currentTime)})
            </button>
            <button
              type="button"
              onClick={() => setSyncMode(false)}
              className="px-3 py-2 rounded-lg text-xs text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer"
            >
              Annuler
            </button>
          </div>
        </section>
      )}

      {/* Main Karaoke Stage */}
      <section
        className={`relative rounded-xl border border-[#2B2B33] overflow-hidden flex flex-col justify-between ${
          stageFullscreen ? 'flex-1 min-h-0' : 'min-h-[460px] max-h-[68vh]'
        }`}
        style={{ backgroundColor: '#121216' }}
      >
        {/* Subtle blurred album art backdrop */}
        {track.coverUrl && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center opacity-18 blur-3xl scale-110 pointer-events-none"
            style={{ backgroundImage: `url(${track.coverUrl})` }}
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#111113]/80 via-[#111113]/65 to-[#111113]/92 pointer-events-none"
        />

        {/* Secondary stage toolbar (size, offset, sync, export) */}
        {lyrics && !editorOpen && (
          <div className="relative z-10 px-4 sm:px-6 py-3 border-b border-[#26262E]/80 flex flex-wrap items-center justify-between gap-3 bg-[#141418]/60 backdrop-blur">
            <div className="flex items-center gap-1 bg-[#111113] p-0.5 rounded-md border border-[#2A2A31]">
              {(
                [
                  { id: 'normal', label: 'Normal' },
                  { id: 'large', label: 'Grand' },
                  { id: 'stage', label: 'Scène' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setFontScale(s.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                    fontScale === s.id
                      ? 'bg-[#2A2A32] text-[#F4F4F0]'
                      : 'text-[#9B9BA4] hover:text-[#F4F4F0]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {lyrics.lines.some((l) => Boolean(l.translation)) && (
                <button
                  type="button"
                  onClick={() => setShowTranslation((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border transition-colors cursor-pointer ${
                    showTranslation
                      ? 'bg-[#2A2419] border-[#E59A3D]/60 text-[#F7DFBA]'
                      : 'bg-[#111113] border-[#2A2A31] text-[#9B9BA4] hover:text-[#F4F4F0]'
                  }`}
                >
                  <Languages className="w-3.5 h-3.5" />
                  Traduction FR
                </button>
              )}
              <div className="flex items-center gap-1 bg-[#111113] px-2 py-1 rounded-md border border-[#2A2A31]">
                <span className="text-[#9B9BA4] mr-1">Synchro</span>
                <button
                  type="button"
                  onClick={() => handleAdjustOffset(-0.25)}
                  className="px-1.5 py-0.5 rounded hover:bg-[#26262C] text-[#F4F4F0] font-mono-tabular cursor-pointer"
                >
                  −0,25s
                </button>
                <span className="font-mono-tabular text-[#E59A3D] min-w-[46px] text-center">
                  {lyrics.offsetSec >= 0 ? `+${lyrics.offsetSec.toFixed(2)}` : lyrics.offsetSec.toFixed(2)}s
                </span>
                <button
                  type="button"
                  onClick={() => handleAdjustOffset(0.25)}
                  className="px-1.5 py-0.5 rounded hover:bg-[#26262C] text-[#F4F4F0] font-mono-tabular cursor-pointer"
                >
                  +0,25s
                </button>
                {Math.abs(lyrics.offsetSec) > 0.01 && (
                  <button
                    type="button"
                    onClick={() => onUpdateLyrics({ ...lyrics, offsetSec: 0 })}
                    title="Remettre le décalage à 0"
                    className="p-0.5 text-[#9B9BA4] hover:text-[#F4F4F0] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleStartSyncMode}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#111113] border border-[#2A2A31] hover:border-[#E59A3D] text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer"
              >
                <Timer className="w-3.5 h-3.5 text-[#E59A3D]" />
                Synchro au rythme
              </button>

              <button
                type="button"
                onClick={handleExportLrc}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#111113] border border-[#2A2A31] hover:border-[#41414D] text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Exporter .LRC
              </button>

              <button
                type="button"
                onClick={() => {
                  onUpdateLyrics(null);
                  setNotice('Paroles effacées pour ce morceau.');
                }}
                title="Supprimer les paroles"
                className="p-1.5 rounded-md text-[#9B9BA4] hover:text-[#F28B82] hover:bg-[#2A1B1B] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Lyrics Scroll Canvas */}
        <div className="relative z-10 flex-1 overflow-y-auto px-5 sm:px-10 py-12 sm:py-16">
          {!lyrics ? (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center gap-4 max-w-lg mx-auto">
              <div className="w-14 h-14 rounded-2xl bg-[#241E16] border border-[#5C4529] flex items-center justify-center">
                <Mic className="w-7 h-7 text-[#E59A3D]" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-bold text-[#F4F4F0]">
                  Aucune parole pour « {track.title} »
                </h2>
                <p className="text-sm text-[#9B9BA4] leading-relaxed">
                  {track.source === 'demo'
                    ? 'Cette piste de démonstration intégrée est instrumentale. Importez un MP3 chanté pour transcrire ses paroles, ou importez un fichier .LRC.'
                    : 'Lancez la transcription automatique de l’audio pour synchroniser chaque mot chanté, ou importez votre fichier .LRC / collez le texte.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onTranscribe}
                  disabled={isTranscribing}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {isTranscribing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {isTranscribing ? 'Transcription en cours…' : 'Transcrire les paroles'}
                </button>
                <button
                  type="button"
                  onClick={() => lrcInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#18181B] border border-[#32323B] hover:border-[#E59A3D] text-[#F4F4F0] text-xs font-medium cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[#E59A3D]" />
                  Importer .LRC / .TXT
                </button>
                <button
                  type="button"
                  onClick={handleOpenEditor}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#18181B] border border-[#32323B] hover:border-[#41414D] text-[#C8C8CE] text-xs font-medium cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                  Coller le texte
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8 text-center py-6">
              {lyrics.lines.map((line, li) => {
                const isActive = li === activePos.lineIndex;
                const isPast = activePos.lineIndex >= 0 && li < activePos.lineIndex;

                return (
                  <div
                    key={`${li}-${line.start}`}
                    ref={isActive ? activeLineRef : undefined}
                    onClick={() => onSeek(Math.max(0, line.start - lyrics.offsetSec))}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onSeek(Math.max(0, line.start - lyrics.offsetSec));
                    }}
                    className={`cursor-pointer select-none transition-all duration-300 px-3 py-1.5 rounded-xl ${
                      isActive
                        ? `${activeSizeClass} font-display font-bold tracking-tight scale-[1.02]`
                        : isPast
                          ? `${inactiveSizeClass} font-display font-medium text-[#565662] hover:text-[#9B9BA4]`
                          : `${inactiveSizeClass} font-display font-semibold text-[#8A8A96] hover:text-[#E8E8EC]`
                    }`}
                  >
                    {isActive && line.words.length > 0 ? (
                      <span className="inline-flex flex-wrap items-baseline justify-center gap-x-[0.28em] gap-y-1">
                        {line.words.map((word, wi) => {
                          const sung = wi < activePos.wordIndex;
                          const singing = wi === activePos.wordIndex;
                          const pct = singing
                            ? Math.round(activePos.wordProgress * 100)
                            : sung
                              ? 100
                              : 0;

                          return (
                            <span
                              key={`${wi}-${word.start}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSeek(Math.max(0, word.start - lyrics.offsetSec));
                              }}
                              className={`inline-block transition-transform duration-150 ${
                                singing ? 'scale-105' : ''
                              }`}
                              style={
                                pct > 0 && pct < 100
                                  ? {
                                      backgroundImage: `linear-gradient(90deg, #F7C97E 0%, #E59A3D ${pct}%, #6F6F7C ${Math.min(
                                        100,
                                        pct + 2
                                      )}%, #6F6F7C 100%)`,
                                      WebkitBackgroundClip: 'text',
                                      backgroundClip: 'text',
                                      color: 'transparent',
                                      filter: 'drop-shadow(0 0 14px rgba(229, 154, 61, 0.35))',
                                    }
                                  : sung
                                    ? {
                                        color: '#F7C97E',
                                        textShadow: '0 0 18px rgba(229, 154, 61, 0.25)',
                                      }
                                    : {
                                        color: '#6F6F7C',
                                      }
                              }
                            >
                              {word.text}
                            </span>
                          );
                        })}
                      </span>
                    ) : (
                      <span>{line.text}</span>
                    )}

                    {/* French translation directly underneath the karaoke line */}
                    {showTranslation && line.translation && (
                      <p
                        className={`mt-1.5 font-sans font-normal italic tracking-normal transition-opacity ${
                          isActive
                            ? fontScale === 'stage'
                              ? 'text-xl sm:text-2xl text-[#D8D8DF]'
                              : fontScale === 'large'
                                ? 'text-lg sm:text-xl text-[#D8D8DF]'
                                : 'text-base text-[#D8D8DF]'
                            : isPast
                              ? 'text-sm text-[#4A4A55]'
                              : 'text-sm sm:text-base text-[#787886]'
                        }`}
                      >
                        {line.translation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom stage transport & timeline */}
        <div className="relative z-10 px-4 sm:px-6 py-3 bg-[#141418]/85 backdrop-blur border-t border-[#26262E] flex items-center gap-4">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Lecture'}
            className="w-9 h-9 rounded-full bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] flex items-center justify-center shrink-0 cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-[#111113]" />
            ) : (
              <Play className="w-4 h-4 fill-[#111113] ml-0.5" />
            )}
          </button>

          <span className="text-[11px] font-mono-tabular text-[#E59A3D] w-11 text-right shrink-0">
            {formatTime(currentTime)}
          </span>

          <div
            onClick={(e) => {
              if (duration <= 0) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              onSeek(ratio * duration);
            }}
            className="flex-1 h-2 rounded-full bg-[#2B2B33] overflow-hidden cursor-pointer"
          >
            <div className="h-full bg-[#E59A3D]" style={{ width: `${progressPct}%` }} />
          </div>

          <span className="text-[11px] font-mono-tabular text-[#9B9BA4] w-11 shrink-0">
            {duration > 0 ? formatTime(duration) : '—:—'}
          </span>
        </div>
      </section>
    </div>
  );
}
