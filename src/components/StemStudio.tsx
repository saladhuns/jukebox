import { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  ListPlus,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Square,
  Volume2,
} from 'lucide-react';
import {
  encodeAudioBufferToMp3,
  encodeAudioBufferToWav,
  getBestVideoMimeType,
  renderStemMixBuffer,
  sanitizeFilename,
  startVideoExport,
  triggerDownload,
  type VideoExportController,
} from '../audio/exporters';
import {
  SEPARATION_PRESETS,
  STEM_META,
  createDefaultSeparationSettings,
  createDefaultStemMix,
} from '../audio/stemSeparator';
import type {
  KaraokeLyrics,
  SeparatedStemSet,
  StemId,
  StemMixState,
  StemSeparationSettings,
  Track,
} from '../types/audio';
import { formatTime } from '../utils/format';

interface StemStudioProps {
  currentTrack: Track | undefined;
  stemSet: SeparatedStemSet | null;
  stemMix: StemMixState;
  isStemPlaying: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  isSeparating: boolean;
  separateProgress: { pct: number; label: string } | null;
  lyrics?: KaraokeLyrics | null;
  onSeparate: (settings: StemSeparationSettings) => void;
  onChangeMix: (next: StemMixState) => void;
  onTogglePlayStems: () => void;
  onSeek: (seconds: number) => void;
  onSendStemToJukebox: (stemId: StemId | 'karaoke') => void;
}

type ExportTarget = StemId | 'mix' | 'karaoke';

export function StemStudio({
  currentTrack,
  stemSet,
  stemMix,
  isStemPlaying,
  isPlaying,
  currentTime,
  duration,
  isSeparating,
  separateProgress,
  lyrics,
  onSeparate,
  onChangeMix,
  onTogglePlayStems,
  onSeek,
  onSendStemToJukebox,
}: StemStudioProps) {
  const [sepSettings, setSepSettings] = useState<StemSeparationSettings>(() =>
    createDefaultSeparationSettings()
  );
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [exportTarget, setExportTarget] = useState<ExportTarget>('mix');
  const [mp3Bitrate, setMp3Bitrate] = useState<128 | 192 | 320>(192);
  const [videoDurationMode, setVideoDurationMode] = useState<'15' | '30' | '60' | 'full'>('30');

  const updateSepSetting = <K extends keyof StemSeparationSettings>(
    key: K,
    value: StemSeparationSettings[K]
  ) => {
    setSepSettings((prev) => ({
      ...prev,
      [key]: value,
      presetId: 'custom',
    }));
  };

  const activePresetSummary =
    SEPARATION_PRESETS.find((p) => p.id === sepSettings.presetId)?.summary ??
    `Réglage personnalisé · FFT ${sepSettings.fftSize} · Voix ${sepSettings.vocalLowHz}–${sepSettings.vocalHighHz} Hz`;
  const [exportStatus, setExportStatus] = useState<{
    kind: 'mp3' | 'wav' | 'video';
    pct: number;
    label: string;
  } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoCtrlRef = useRef<VideoExportController | null>(null);

  const videoSpec = getBestVideoMimeType();
  const anySolo = (Object.keys(stemMix) as StemId[]).some((k) => stemMix[k].solo);

  const buildMixForTarget = (target: ExportTarget): StemMixState => {
    if (target === 'mix') return stemMix;
    const base = createDefaultStemMix();
    if (target === 'karaoke') {
      base.vocals.muted = true;
      return base;
    }
    (Object.keys(base) as StemId[]).forEach((id) => {
      base[id].solo = id === target;
    });
    return base;
  };

  const labelForTarget = (target: ExportTarget): string => {
    if (target === 'mix') return 'Mixage personnalisé';
    if (target === 'karaoke') return 'Karaoké (sans voix)';
    return STEM_META.find((m) => m.id === target)?.label ?? target;
  };

  const updateChannel = (id: StemId, patch: Partial<StemMixState[StemId]>) => {
    onChangeMix({
      ...stemMix,
      [id]: { ...stemMix[id], ...patch },
    });
  };

  const applyQuickMix = (preset: 'all' | 'karaoke' | 'acapella' | 'rhythm') => {
    const next = createDefaultStemMix();
    if (preset === 'karaoke') {
      next.vocals.muted = true;
    } else if (preset === 'acapella') {
      next.vocals.solo = true;
    } else if (preset === 'rhythm') {
      next.bass.solo = true;
      next.drums.solo = true;
    }
    onChangeMix(next);
  };

  const handleExportMp3 = async (target: ExportTarget = exportTarget) => {
    if (!stemSet || exportStatus) return;
    setExportError(null);
    setExportNotice(null);
    try {
      setExportStatus({ kind: 'mp3', pct: 4, label: 'Mixage des pistes…' });
      const mixToRender = buildMixForTarget(target);
      const rendered = await renderStemMixBuffer(stemSet, mixToRender);
      setExportStatus({ kind: 'mp3', pct: 12, label: `Encodage MP3 (${mp3Bitrate} kbps)…` });
      const blob = await encodeAudioBufferToMp3(rendered, mp3Bitrate, (pct) => {
        setExportStatus({
          kind: 'mp3',
          pct: Math.max(12, pct),
          label: `Encodage MP3 (${mp3Bitrate} kbps)…`,
        });
      });
      const slug = `${sanitizeFilename(stemSet.sourceTitle)}-${sanitizeFilename(labelForTarget(target))}`;
      triggerDownload(blob, `${slug}.mp3`);
      setExportNotice(`Fichier « ${slug}.mp3 » téléchargé.`);
    } catch {
      setExportError('L’export MP3 a échoué. Vérifiez que la piste contient du son actif.');
    } finally {
      setExportStatus(null);
    }
  };

  const handleExportWav = async (target: ExportTarget = exportTarget) => {
    if (!stemSet || exportStatus) return;
    setExportError(null);
    setExportNotice(null);
    try {
      setExportStatus({ kind: 'wav', pct: 35, label: 'Génération WAV lossless…' });
      const mixToRender = buildMixForTarget(target);
      const rendered = await renderStemMixBuffer(stemSet, mixToRender);
      const blob = encodeAudioBufferToWav(rendered);
      const slug = `${sanitizeFilename(stemSet.sourceTitle)}-${sanitizeFilename(labelForTarget(target))}`;
      triggerDownload(blob, `${slug}.wav`);
      setExportNotice(`Fichier « ${slug}.wav » téléchargé.`);
    } catch {
      setExportError('L’export WAV a échoué.');
    } finally {
      setExportStatus(null);
    }
  };

  const handleExportVideo = async () => {
    if (!stemSet || exportStatus || !previewCanvasRef.current) return;
    setExportError(null);
    setExportNotice(null);
    try {
      const targetSec =
        videoDurationMode === 'full'
          ? stemSet.duration
          : Math.min(stemSet.duration, parseInt(videoDurationMode, 10));

      setExportStatus({
        kind: 'video',
        pct: 1,
        label: `Préparation vidéo ${videoSpec.label}…`,
      });
      const mixToRender = buildMixForTarget(exportTarget);
      const rendered = await renderStemMixBuffer(stemSet, mixToRender, targetSec);

      const ctrl = startVideoExport({
        buffer: rendered,
        title: stemSet.sourceTitle,
        artist: stemSet.sourceArtist,
        subtitle: labelForTarget(exportTarget),
        coverUrl: stemSet.coverUrl || undefined,
        lyrics: lyrics ?? undefined,
        previewCanvas: previewCanvasRef.current,
        durationSec: rendered.duration,
        onProgress: (pct, elapsed) => {
          setExportStatus({
            kind: 'video',
            pct,
            label: `Enregistrement ${videoSpec.label} · ${formatTime(elapsed)} / ${formatTime(rendered.duration)}`,
          });
        },
      });
      videoCtrlRef.current = ctrl;

      const { blob, extension } = await ctrl.promise;
      const slug = `${sanitizeFilename(stemSet.sourceTitle)}-${sanitizeFilename(labelForTarget(exportTarget))}`;
      triggerDownload(blob, `${slug}.${extension}`);
      setExportNotice(`Vidéo « ${slug}.${extension} » enregistrée et téléchargée.`);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'L’enregistrement vidéo n’a pas abouti.'
      );
    } finally {
      videoCtrlRef.current = null;
      setExportStatus(null);
    }
  };

  const stemPlayingNow = isStemPlaying && isPlaying;
  const effectiveDuration = stemSet ? stemSet.duration : duration;
  const progress =
    stemSet && effectiveDuration > 0
      ? Math.max(0, Math.min(1, currentTime / effectiveDuration))
      : 0;

  return (
    <div className="space-y-6">
      {/* Separation launcher header */}
      <section className="rounded-xl bg-[#18181B] border border-[#2B2B33] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F4F4F0]">
              Séparation voix & instruments
            </h1>
            <p className="text-sm text-[#9B9BA4] leading-relaxed">
              Séparation spectrale STFT phase-cohérente en 4 pistes (<span className="text-[#F4F4F0]">Voix, Basse, Batterie, Instruments</span>)
              sans filtrage en peigne, avec analyse harmonique/percussive (HPSS) et export MP3, WAV ou vidéo HD.
            </p>
            <p className="text-xs text-[#6F6F78]">
              Traitement 100 % local dans le navigateur (zéro envoi serveur). Pour les voix superposées à des instruments centrés, ajustez les curseurs ci-dessous.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showAdvanced
                  ? 'bg-[#2A2419] border-[#E59A3D] text-[#F7DFBA]'
                  : 'bg-[#111113] border-[#2A2A31] text-[#C8C8CE] hover:border-[#41414D] hover:text-[#F4F4F0]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Affiner le filtrage
              {showAdvanced ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSeparate(sepSettings)}
              disabled={!currentTrack || isSeparating}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {isSeparating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Scissors className="w-4 h-4" />
              )}
              {isSeparating
                ? 'Séparation en cours…'
                : stemSet?.sourceTrackId === currentTrack?.id
                  ? 'Reséparer cette piste'
                  : 'Séparer les pistes'}
            </button>
          </div>
        </div>

        {/* Separation profile selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1 bg-[#111113] p-1 rounded-lg border border-[#2A2A31]">
            {SEPARATION_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setSepSettings({ ...preset.settings })}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  sepSettings.presetId === preset.id
                    ? 'bg-[#2A2A32] text-[#F4F4F0]'
                    : 'text-[#9B9BA4] hover:text-[#F4F4F0]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-[#9B9BA4]">{activePresetSummary}</p>
        </div>

        {/* Expandable fine-tuning controls */}
        {showAdvanced && (
          <div className="rounded-lg bg-[#111113] border border-[#2A2A31] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
            {/* Vocal low cutoff */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C8C8CE]">Coupe-bas voix</span>
                <span className="font-mono-tabular text-[#E59A3D]">{sepSettings.vocalLowHz} Hz</span>
              </div>
              <input
                type="range"
                min={110}
                max={420}
                step={5}
                value={sepSettings.vocalLowHz}
                onChange={(e) => updateSepSetting('vocalLowHz', parseInt(e.target.value, 10))}
                className="studio-slider w-full"
              />
              <p className="text-[11px] text-[#6F6F78]">
                Montez si la basse ou les guitares graves passent dans la voix.
              </p>
            </div>

            {/* Vocal high cutoff */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C8C8CE]">Coupe-haut voix</span>
                <span className="font-mono-tabular text-[#E59A3D]">
                  {(sepSettings.vocalHighHz / 1000).toFixed(1)} kHz
                </span>
              </div>
              <input
                type="range"
                min={2800}
                max={9000}
                step={100}
                value={sepSettings.vocalHighHz}
                onChange={(e) => updateSepSetting('vocalHighHz', parseInt(e.target.value, 10))}
                className="studio-slider w-full"
              />
              <p className="text-[11px] text-[#6F6F78]">
                Montez pour retirer le souffle/sifflantes en mode Karaoké.
              </p>
            </div>

            {/* Stereo center selectivity */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C8C8CE]">Centrage stéréo voix</span>
                <span className="font-mono-tabular text-[#E59A3D]">
                  {sepSettings.centerSelectivity.toFixed(2)}×
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.05}
                value={sepSettings.centerSelectivity}
                onChange={(e) => updateSepSetting('centerSelectivity', parseFloat(e.target.value))}
                className="studio-slider w-full"
              />
              <p className="text-[11px] text-[#6F6F78]">
                Plus haut = isole strictement le centre (moins d’accompagnement).
              </p>
            </div>

            {/* Vocal removal strength */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C8C8CE]">Force d’isolation / retrait</span>
                <span className="font-mono-tabular text-[#E59A3D]">
                  {Math.round(sepSettings.vocalRemovalStrength * 100)} %
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.0}
                step={0.02}
                value={sepSettings.vocalRemovalStrength}
                onChange={(e) =>
                  updateSepSetting('vocalRemovalStrength', parseFloat(e.target.value))
                }
                className="studio-slider w-full"
              />
              <p className="text-[11px] text-[#6F6F78]">
                95–100 % idéal pour le karaoké ; plus doux = rendu plus naturel.
              </p>
            </div>

            {/* HPSS Percussion separation */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C8C8CE]">Séparation percussions (HPSS)</span>
                <span className="font-mono-tabular text-[#E59A3D]">
                  {Math.round(sepSettings.hpssStrength * 100)} %
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={sepSettings.hpssStrength}
                onChange={(e) => updateSepSetting('hpssStrength', parseFloat(e.target.value))}
                className="studio-slider w-full"
              />
              <p className="text-[11px] text-[#6F6F78]">
                Écarte la caisse claire et le charley de la piste Voix.
              </p>
            </div>

            {/* Anti-artifact smoothing & bass cutoff */}
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#C8C8CE]">Douceur / Anti-artefacts</span>
                  <span className="font-mono-tabular text-[#E59A3D]">
                    {Math.round(sepSettings.smoothing * 100)} %
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={sepSettings.smoothing}
                  onChange={(e) => updateSepSetting('smoothing', parseFloat(e.target.value))}
                  className="studio-slider w-full"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-0.5">
                <span className="text-xs text-[#C8C8CE]">Résolution FFT</span>
                <div className="flex items-center gap-0.5 bg-[#18181B] p-0.5 rounded-md border border-[#2A2A31]">
                  {([2048, 4096] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => updateSepSetting('fftSize', sz)}
                      className={`px-2 py-0.5 text-[11px] font-mono-tabular rounded transition-colors cursor-pointer ${
                        sepSettings.fftSize === sz
                          ? 'bg-[#2A2A32] text-[#F4F4F0]'
                          : 'text-[#9B9BA4] hover:text-[#F4F4F0]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Bass crossover & reset footer */}
            <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#23232A]">
              <div className="flex items-center gap-3 min-w-[240px] flex-1 max-w-sm">
                <span className="text-xs text-[#C8C8CE] whitespace-nowrap">Coupure basse</span>
                <input
                  type="range"
                  min={90}
                  max={260}
                  step={5}
                  value={sepSettings.bassCutoffHz}
                  onChange={(e) => updateSepSetting('bassCutoffHz', parseInt(e.target.value, 10))}
                  className="studio-slider flex-1"
                />
                <span className="text-xs font-mono-tabular text-[#E59A3D] w-12 text-right">
                  {sepSettings.bassCutoffHz} Hz
                </span>
              </div>

              <button
                type="button"
                onClick={() => setSepSettings(createDefaultSeparationSettings())}
                className="inline-flex items-center gap-1.5 text-xs text-[#9B9BA4] hover:text-[#F4F4F0] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Réinitialiser les réglages
              </button>
            </div>
          </div>
        )}

        {/* Active separation progress */}
        {isSeparating && separateProgress && (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs font-mono-tabular">
              <span className="text-[#C8C8CE]">{separateProgress.label}</span>
              <span className="text-[#E59A3D]">{separateProgress.pct} %</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#111113] overflow-hidden border border-[#2A2A31]">
              <div
                className="h-full bg-[#E59A3D] transition-all duration-150"
                style={{ width: `${separateProgress.pct}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Multi-track Mixer */}
      {stemSet ? (
        <>
          <section className="rounded-xl bg-[#18181B] border border-[#2B2B33] overflow-hidden">
            {/* Mixer toolbar */}
            <div className="p-4 sm:p-5 border-b border-[#26262E] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={onTogglePlayStems}
                  aria-label={stemPlayingNow ? 'Pause multipiste' : 'Lire les pistes'}
                  className="w-10 h-10 rounded-full bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  {stemPlayingNow ? (
                    <Pause className="w-4 h-4 fill-[#111113]" />
                  ) : (
                    <Play className="w-4 h-4 fill-[#111113] ml-0.5" />
                  )}
                </button>
                <div className="min-w-0">
                  <p className="font-display text-base font-semibold text-[#F4F4F0] truncate">
                    {stemSet.sourceTitle}
                  </p>
                  <p className="text-xs text-[#9B9BA4] font-mono-tabular truncate">
                    {stemSet.sourceArtist} · {formatTime(isStemPlaying ? currentTime : 0)} / {formatTime(stemSet.duration)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyQuickMix('all')}
                  className="px-2.5 py-1.5 rounded-md bg-[#111113] border border-[#2B2B33] hover:border-[#41414D] text-xs text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer whitespace-nowrap"
                >
                  Tout activer
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickMix('karaoke')}
                  className="px-2.5 py-1.5 rounded-md bg-[#111113] border border-[#2B2B33] hover:border-[#41414D] text-xs text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer whitespace-nowrap"
                >
                  Karaoké (sans voix)
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickMix('acapella')}
                  className="px-2.5 py-1.5 rounded-md bg-[#111113] border border-[#2B2B33] hover:border-[#41414D] text-xs text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer whitespace-nowrap"
                >
                  Voix seule
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickMix('rhythm')}
                  className="px-2.5 py-1.5 rounded-md bg-[#111113] border border-[#2B2B33] hover:border-[#41414D] text-xs text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer whitespace-nowrap"
                >
                  Rythmique
                </button>
                <button
                  type="button"
                  onClick={() => onChangeMix(createDefaultStemMix())}
                  title="Réinitialiser les volumes"
                  className="p-1.5 rounded-md text-[#9B9BA4] hover:text-[#F4F4F0] hover:bg-[#23232A] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 4 Horizontal Stem Tracks */}
            <div className="divide-y divide-[#23232A]">
              {STEM_META.map((meta) => {
                const ch = stemMix[meta.id];
                const isAudible = !ch.muted && (!anySolo || ch.solo);
                const wave = stemSet.waveforms[meta.id];

                return (
                  <div
                    key={meta.id}
                    className={`p-4 sm:px-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center transition-opacity ${
                      isAudible ? 'opacity-100' : 'opacity-45'
                    }`}
                  >
                    {/* Stem name & M/S buttons */}
                    <div className="lg:col-span-3 flex items-center justify-between lg:justify-start gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: meta.color }}
                          />
                          <span className="font-display text-sm font-semibold text-[#F4F4F0]">
                            {meta.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#9B9BA4] mt-0.5 truncate">
                          {meta.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 ml-auto lg:ml-2">
                        <button
                          type="button"
                          onClick={() => updateChannel(meta.id, { muted: !ch.muted })}
                          aria-pressed={ch.muted}
                          title="Muet"
                          className={`w-7 h-7 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                            ch.muted
                              ? 'bg-[#3D1F1F] border-[#8B3A3A] text-[#F5A8A0]'
                              : 'bg-[#111113] border-[#34343D] text-[#9B9BA4] hover:text-[#F4F4F0]'
                          }`}
                        >
                          M
                        </button>
                        <button
                          type="button"
                          onClick={() => updateChannel(meta.id, { solo: !ch.solo })}
                          aria-pressed={ch.solo}
                          title="Solo"
                          className={`w-7 h-7 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                            ch.solo
                              ? 'bg-[#E59A3D] border-[#E59A3D] text-[#111113]'
                              : 'bg-[#111113] border-[#34343D] text-[#9B9BA4] hover:text-[#F4F4F0]'
                          }`}
                        >
                          S
                        </button>
                      </div>
                    </div>

                    {/* Interactive stem waveform */}
                    <div
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const ratio = Math.max(
                          0,
                          Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))
                        );
                        onSeek(ratio * stemSet.duration);
                      }}
                      className="lg:col-span-4 h-12 rounded-lg bg-[#111113] border border-[#2A2A31] px-2 flex items-center gap-[2px] cursor-pointer relative overflow-hidden"
                    >
                      {wave.map((amp, i) => {
                        const r = i / Math.max(1, wave.length - 1);
                        const played = isStemPlaying && r <= progress;
                        return (
                          <div
                            key={i}
                            className="flex-1 rounded-full"
                            style={{
                              height: `${Math.max(12, Math.min(92, amp * 92))}%`,
                              backgroundColor: played
                                ? meta.color
                                : isAudible
                                  ? `${meta.color}55`
                                  : '#2C2C35',
                            }}
                          />
                        );
                      })}
                      {isStemPlaying && (
                        <div
                          className="absolute top-0 bottom-0 w-[2px] bg-[#F4F4F0] pointer-events-none"
                          style={{ left: `calc(${progress * 100}% - 1px)` }}
                        />
                      )}
                    </div>

                    {/* Volume & Pan controls */}
                    <div className="lg:col-span-3 flex items-center gap-3">
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#9B9BA4]">
                          <span className="inline-flex items-center gap-1">
                            <Volume2 className="w-3 h-3" /> Vol.
                          </span>
                          <span>{Math.round(ch.gain * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1.5}
                          step={0.01}
                          value={ch.gain}
                          onChange={(e) => updateChannel(meta.id, { gain: parseFloat(e.target.value) })}
                          className="studio-slider w-full"
                        />
                      </div>

                      <div className="w-20 space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#9B9BA4]">
                          <span>Pan</span>
                          <span>
                            {Math.abs(ch.pan) < 0.05
                              ? 'C'
                              : ch.pan < 0
                                ? `G${Math.round(Math.abs(ch.pan) * 100)}`
                                : `D${Math.round(ch.pan * 100)}`}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-1}
                          max={1}
                          step={0.05}
                          value={ch.pan}
                          onChange={(e) => updateChannel(meta.id, { pan: parseFloat(e.target.value) })}
                          className="studio-slider w-full"
                        />
                      </div>
                    </div>

                    {/* Per-stem Jukebox & quick MP3 download */}
                    <div className="lg:col-span-2 flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSendStemToJukebox(meta.id)}
                        title="Ajouter cette piste au jukebox"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#23232A] hover:bg-[#2E2E37] text-xs font-medium text-[#F4F4F0] cursor-pointer whitespace-nowrap"
                      >
                        <ListPlus className="w-3.5 h-3.5 text-[#E59A3D]" />
                        Jukebox
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(exportStatus)}
                        onClick={() => handleExportMp3(meta.id)}
                        title={`Télécharger ${meta.label} en MP3`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#111113] border border-[#34343D] hover:border-[#E59A3D]/60 text-xs font-medium text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        MP3
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Export Studio (MP3, WAV & HD MP4 Video) */}
          <section className="rounded-xl bg-[#18181B] border border-[#2B2B33] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#F4F4F0]">
                  Exporter en MP3, WAV ou vidéo MP4
                </h2>
                <p className="text-xs text-[#9B9BA4] mt-0.5">
                  Enregistrez votre mixage personnalisé ou une piste isolée avec une vidéo visualiseur HD (1280×720).
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSendStemToJukebox('karaoke')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#23232A] hover:bg-[#2E2E37] text-xs font-medium text-[#F4F4F0] cursor-pointer whitespace-nowrap"
              >
                <ListPlus className="w-3.5 h-3.5 text-[#E59A3D]" />
                Ajouter Karaoké au jukebox
              </button>
            </div>

            {exportError && (
              <div className="rounded-lg bg-[#2A1B1B] border border-[#5A2D2D] px-4 py-2.5 text-xs text-[#F28B82]">
                {exportError}
              </div>
            )}
            {exportNotice && !exportError && (
              <div className="rounded-lg bg-[#211C15] border border-[#5C4529] px-4 py-2.5 text-xs text-[#F7DFBA]">
                {exportNotice}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Export options */}
              <div className="lg:col-span-7 space-y-5">
                <div className="space-y-2">
                  <span className="text-xs text-[#C8C8CE] block">Pistes à enregistrer</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'mix', label: 'Mixage actuel' },
                        { id: 'karaoke', label: 'Karaoké (sans voix)' },
                        ...STEM_META.map((m) => ({ id: m.id, label: m.label })),
                      ] as { id: ExportTarget; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setExportTarget(opt.id)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                          exportTarget === opt.id
                            ? 'bg-[#2C2419] border-[#E59A3D] text-[#F4F4F0]'
                            : 'bg-[#111113] border-[#2B2B33] text-[#9B9BA4] hover:text-[#F4F4F0]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <span className="text-xs text-[#C8C8CE] block">Qualité MP3</span>
                    <div className="flex items-center gap-1 bg-[#111113] p-1 rounded-lg border border-[#2A2A31]">
                      {([128, 192, 320] as const).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setMp3Bitrate(k)}
                          className={`flex-1 py-1.5 text-xs font-mono-tabular rounded-md cursor-pointer transition-colors ${
                            mp3Bitrate === k
                              ? 'bg-[#2A2A32] text-[#F4F4F0]'
                              : 'text-[#9B9BA4] hover:text-[#F4F4F0]'
                          }`}
                        >
                          {k}k
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs text-[#C8C8CE] block">Durée vidéo ({videoSpec.label})</span>
                    <div className="flex items-center gap-1 bg-[#111113] p-1 rounded-lg border border-[#2A2A31]">
                      {(
                        [
                          { id: '15', label: '15 s' },
                          { id: '30', label: '30 s' },
                          { id: '60', label: '1 min' },
                          { id: 'full', label: 'Complète' },
                        ] as const
                      ).map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setVideoDurationMode(d.id)}
                          className={`flex-1 py-1.5 text-xs font-mono-tabular rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                            videoDurationMode === d.id
                              ? 'bg-[#2A2A32] text-[#F4F4F0]'
                              : 'text-[#9B9BA4] hover:text-[#F4F4F0]'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={Boolean(exportStatus)}
                    onClick={() => handleExportMp3()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    Enregistrer en MP3
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(exportStatus)}
                    onClick={() => handleExportWav()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#23232A] hover:bg-[#2E2E37] text-[#F4F4F0] text-xs font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 text-[#C8C8CE]" />
                    WAV sans perte
                  </button>

                  {exportStatus?.kind === 'video' ? (
                    <button
                      type="button"
                      onClick={() => videoCtrlRef.current?.stopEarly()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#3D1F1F] border border-[#8B3A3A] text-[#F5A8A0] text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      Arrêter et sauvegarder
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(exportStatus)}
                      onClick={handleExportVideo}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2C2419] hover:bg-[#3A2F20] border border-[#E59A3D]/60 text-[#F4F4F0] text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      <Film className="w-4 h-4 text-[#E59A3D]" />
                      Enregistrer vidéo {videoSpec.extension.toUpperCase()}
                    </button>
                  )}
                </div>

                {/* Live export progress */}
                {exportStatus && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs font-mono-tabular">
                      <span className="text-[#C8C8CE]">{exportStatus.label}</span>
                      <span className="text-[#E59A3D]">{exportStatus.pct} %</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#111113] overflow-hidden border border-[#2A2A31]">
                      <div
                        className="h-full bg-[#E59A3D] transition-all duration-150"
                        style={{ width: `${exportStatus.pct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* HD Video Preview Canvas */}
              <div className="lg:col-span-5 space-y-2">
                <span className="text-xs text-[#9B9BA4] block">
                  Aperçu vidéo HD (1280×720 · {videoSpec.label})
                </span>
                <div className="aspect-video w-full rounded-lg bg-[#0E0E10] border border-[#2B2B33] overflow-hidden relative flex items-center justify-center">
                  <canvas
                    ref={previewCanvasRef}
                    className={`w-full h-full object-contain ${
                      exportStatus?.kind === 'video' ? 'block' : 'hidden'
                    }`}
                  />
                  {exportStatus?.kind !== 'video' && (
                    <div className="text-center p-6 space-y-2">
                      <Film className="w-8 h-8 text-[#555562] mx-auto" />
                      <p className="text-xs text-[#9B9BA4] max-w-xs">
                        Cliquez sur <strong className="text-[#F4F4F0]">Enregistrer vidéo {videoSpec.extension.toUpperCase()}</strong> pour générer un clip avec vinyle animé, pochette et analyseur synchronisé.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        </>
      ) : (
        <div className="rounded-xl bg-[#18181B] border border-[#2B2B33] p-10 text-center space-y-3">
          <Scissors className="w-8 h-8 text-[#E59A3D] mx-auto" />
          <h2 className="font-display text-lg font-semibold text-[#F4F4F0]">
            Aucune piste séparée pour l’instant
          </h2>
          <p className="text-sm text-[#9B9BA4] max-w-md mx-auto">
            Cliquez sur <strong className="text-[#F4F4F0]">Séparer les pistes</strong> ci-dessus pour découper «{' '}
            {currentTrack?.title ?? 'la piste active'} » en 4 pistes indépendantes (Voix, Basse, Batterie et Instruments).
          </p>
        </div>
      )}
    </div>
  );
}
