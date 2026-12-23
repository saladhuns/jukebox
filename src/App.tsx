import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Disc3,
  FolderOpen,
  Mic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Scissors,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audioEngine } from './audio/audioEngine';
import { DEMO_TRACK_DEFS, extractWaveform, renderDemoTrackBuffer } from './audio/demoTracks';
import { encodeCompactMonoMp3ForTranscription, renderStemMixBuffer } from './audio/exporters';
import { cloneFx, createDefaultFxState, GLOBAL_PRESETS } from './audio/presets';
import { STEM_META, createDefaultStemMix, separateAudioIntoStems } from './audio/stemSeparator';
import { EffectsRack } from './components/EffectsRack';
import { EncoderPanel } from './components/EncoderPanel';
import { GeminiKeyPanel } from './components/GeminiKeyPanel';
import { YouTubePanel } from './components/YouTubePanel';
import { KaraokeView } from './components/KaraokeView';
import { LibraryPanel } from './components/LibraryPanel';
import { LiveInfoBanner } from './components/LiveInfoBanner';
import { MacInstallFooterBar } from './components/MacInstallControl';
import { StemStudio } from './components/StemStudio';
import { Visualizer } from './components/Visualizer';
import { WaveformSeek } from './components/WaveformSeek';
import type {
  ActiveTab,
  FxState,
  GlobalPreset,
  KaraokeLyrics,
  RepeatMode,
  SeparatedStemSet,
  StemId,
  StemMixState,
  StemSeparationSettings,
  Track,
  VisualizerMode,
} from './types/audio';
import { formatTime, parseTrackFilename } from './utils/format';
import {
  collectAudioFilesFromInput,
  extractFolderFromPath,
  makePlaceholderWaveform,
  probeAudioDuration,
  type DiscoveredAudioFile,
} from './utils/folderImport';
import { readId3Tags, type ParsedId3Tags } from './utils/id3Parser';
import { requestKaraoke, translateLyrics } from './utils/karaokeApi';
import {
  buildTrackLyricsKey,
  deleteSavedLyrics,
  loadSavedLyrics,
  normalizeLyricLines,
  parseLyricsText,
  saveLyrics,
} from './utils/lyricsParser';

const CUSTOM_PRESETS_KEY = 'sonore_custom_presets_v1';
const MAX_CACHED_BUFFERS = 6;

function mergeTrackTags(t: Track, tags: ParsedId3Tags, duration?: number): Track {
  const nextCover = tags.coverUrl ?? t.coverUrl;
  const isNewObjUrl = Boolean(tags.coverUrl);
  return {
    ...t,
    title: tags.title || t.title,
    artist: tags.artist || t.artist,
    album: tags.album || t.album,
    year: tags.year ?? t.year,
    genre: tags.genre ?? t.genre,
    trackNumber: tags.trackNumber ?? t.trackNumber,
    bpm: tags.bpm ?? t.bpm,
    coverUrl: nextCover,
    coverIsObjectUrl: isNewObjUrl ? true : t.coverIsObjectUrl,
    hasEmbeddedCover: tags.hasEmbeddedCover || t.hasEmbeddedCover,
    tagVersion: tags.tagVersion ?? t.tagVersion,
    duration: duration && duration > 0 ? duration : t.duration,
    metadataLoaded: true,
  };
}

function loadCustomPresets(): GlobalPreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p) => p && typeof p.id === 'string' && typeof p.label === 'string' && p.fx);
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('deck');
  const [tracks, setTracks] = useState<Track[]>(DEMO_TRACK_DEFS);
  const [currentTrackId, setCurrentTrackId] = useState<string>(DEMO_TRACK_DEFS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingTrack, setIsLoadingTrack] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(DEMO_TRACK_DEFS[0].duration);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('all');
  const [visualizerMode, setVisualizerMode] = useState<VisualizerMode>('spectrum');

  const [fx, setFx] = useState<FxState>(() => createDefaultFxState());
  const [customPresets, setCustomPresets] = useState<GlobalPreset[]>(() => loadCustomPresets());
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [scanProgress, setScanProgress] = useState<{ done: number; total: number } | null>(null);

  // Multi-stem separation & synchronized mixer state
  const [stemSet, setStemSet] = useState<SeparatedStemSet | null>(null);
  const [stemMix, setStemMix] = useState<StemMixState>(() => createDefaultStemMix());
  const [isStemMode, setIsStemMode] = useState(false);
  const [isSeparating, setIsSeparating] = useState(false);
  const [separateProgress, setSeparateProgress] = useState<{ pct: number; label: string } | null>(
    null
  );

  // Karaoke synchronized lyrics state
  const [currentLyrics, setCurrentLyrics] = useState<KaraokeLyrics | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [transcribeError, setTranscribeError] = useState<string | null>(null);

  const folderInputRef = useRef<HTMLInputElement | null>(null);
  // LRU cache of decoded AudioBuffers (keeps memory bounded even with 500+ MP3s)
  const buffersRef = useRef<Map<string, AudioBuffer>>(new Map());
  const loadTokenRef = useRef(0);
  const scanGenRef = useRef(0);
  const filteredTrackIdsRef = useRef<string[]>([]);
  const tracksRef = useRef<Track[]>(tracks);
  const currentTrackIdRef = useRef<string>(currentTrackId);
  const shuffleRef = useRef(shuffle);
  const repeatRef = useRef(repeat);

  tracksRef.current = tracks;
  currentTrackIdRef.current = currentTrackId;
  shuffleRef.current = shuffle;
  repeatRef.current = repeat;

  // Set non-standard directory attributes on header folder picker input
  useEffect(() => {
    const el = folderInputRef.current;
    if (!el) return;
    el.setAttribute('webkitdirectory', '');
    el.setAttribute('directory', '');
    el.setAttribute('mozdirectory', '');
  }, []);

  const currentTrack = tracks.find((t) => t.id === currentTrackId) ?? tracks[0];
  const allPresets = [...GLOBAL_PRESETS, ...customPresets];

  // Auto-load saved karaoke lyrics whenever the active track changes
  useEffect(() => {
    if (!currentTrack) {
      setCurrentLyrics(null);
      return;
    }
    const key = buildTrackLyricsKey(currentTrack);
    setCurrentLyrics(loadSavedLyrics(key));
    setTranscribeError(null);
  }, [currentTrack?.id]);

  const activeEffectsLabel = [
    isStemMode ? '4 pistes' : null,
    fx.eq.enabled ? 'Égaliseur' : null,
    fx.filter.enabled ? 'Filtre' : null,
    fx.vocoder.enabled ? 'Vocoder' : null,
    fx.reverb.enabled ? 'Réverbération' : null,
    fx.delay.enabled ? 'Écho' : null,
    fx.modulation.enabled ? 'Modulation' : null,
    fx.lofi.enabled ? 'Vinyle' : null,
    fx.compressor.enabled ? 'Compresseur' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // Push FX changes straight into Web Audio graph
  useEffect(() => {
    audioEngine.applyFx(fx);
  }, [fx]);

  // Sync master volume
  useEffect(() => {
    audioEngine.setVolume(volume, muted);
  }, [volume, muted]);

  // Sync playback rate
  useEffect(() => {
    audioEngine.setPlaybackRate(playbackRate);
  }, [playbackRate]);

  // Persist custom presets
  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(customPresets));
    } catch {
      // ignore storage quota errors
    }
  }, [customPresets]);

  // Poll playhead smoothly during playback
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      if (audioEngine.getIsPlaying()) {
        setCurrentTime(audioEngine.getCurrentTime());
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const cacheBuffer = useCallback((id: string, buffer: AudioBuffer) => {
    const cache = buffersRef.current;
    if (cache.has(id)) {
      cache.delete(id);
    }
    cache.set(id, buffer);
    while (cache.size > MAX_CACHED_BUFFERS) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey === undefined || oldestKey === currentTrackIdRef.current) break;
      cache.delete(oldestKey);
    }
  }, []);

  const ensureTrackBuffer = useCallback(
    async (track: Track): Promise<AudioBuffer> => {
      if (track.virtualBuffer) {
        return track.virtualBuffer;
      }

      const cached = buffersRef.current.get(track.id);
      if (cached) {
        // Refresh LRU recency
        buffersRef.current.delete(track.id);
        buffersRef.current.set(track.id, cached);
        return cached;
      }

      let buffer: AudioBuffer;
      if (track.source === 'demo' && track.demoKey) {
        buffer = await renderDemoTrackBuffer(track.demoKey, audioEngine.getSampleRate());
      } else if (track.file) {
        buffer = await audioEngine.decodeFile(track.file);
      } else {
        throw new Error('Source audio introuvable.');
      }

      cacheBuffer(track.id, buffer);
      const waveform = extractWaveform(buffer, 96);
      setTracks((prev) =>
        prev.map((t) =>
          t.id === track.id ? { ...t, duration: buffer.duration, waveform } : t
        )
      );
      return buffer;
    },
    [cacheBuffer]
  );

  const playTrack = useCallback(
    async (track: Track, autoPlay = true) => {
      const token = ++loadTokenRef.current;
      setErrorBanner(null);
      setIsLoadingTrack(true);
      setCurrentTrackId(track.id);
      if (track.duration > 0) {
        setDuration(track.duration);
      }
      setCurrentTime(0);

      try {
        audioEngine.ensureContext();

        // Parse ID3 tags immediately if not loaded yet so the live banner & lyrics update right away
        if (track.source === 'local' && track.file && !track.metadataLoaded) {
          readId3Tags(track.file)
            .then((tags) => {
              setTracks((prev) =>
                prev.map((t) => (t.id === track.id && !t.metadataLoaded ? mergeTrackTags(t, tags) : t))
              );
              const lKey = buildTrackLyricsKey(track);
              if (!loadSavedLyrics(lKey)) {
                if (tags.syncedLyrics && tags.syncedLyrics.length > 0) {
                  const lines = normalizeLyricLines(
                    tags.syncedLyrics.map((s) => ({ start: s.timeSec, text: s.text })),
                    track.duration || 180
                  );
                  const built: KaraokeLyrics = {
                    trackKey: lKey,
                    source: 'id3',
                    offsetSec: 0,
                    lines,
                  };
                  saveLyrics(built);
                  if (currentTrackIdRef.current === track.id) setCurrentLyrics(built);
                } else if (tags.lyricsText) {
                  const parsed = parseLyricsText(tags.lyricsText, lKey, track.duration || 180, 'id3');
                  if (parsed) {
                    saveLyrics(parsed);
                    if (currentTrackIdRef.current === track.id) setCurrentLyrics(parsed);
                  }
                }
              }
            })
            .catch(() => {});
        }

        const buffer = await ensureTrackBuffer(track);
        // Ignore stale decode if user skipped to another track while decoding
        if (loadTokenRef.current !== token) return;
        audioEngine.loadBuffer(buffer, autoPlay, 0);
        audioEngine.applyFx(fx);
        setIsStemMode(false);
        setDuration(buffer.duration);
        setCurrentTime(0);
        setIsPlaying(autoPlay);
      } catch {
        if (loadTokenRef.current !== token) return;
        setErrorBanner(
          `Impossible de lire « ${track.title} ». Vérifiez que le fichier audio n’est pas corrompu.`
        );
        setIsPlaying(false);
      } finally {
        if (loadTokenRef.current === token) {
          setIsLoadingTrack(false);
        }
      }
    },
    [ensureTrackBuffer, fx]
  );

  const handleTogglePlay = useCallback(async () => {
    if (!currentTrack) return;
    if (audioEngine.getIsPlaying()) {
      audioEngine.pause();
      setIsPlaying(false);
      return;
    }

    audioEngine.ensureContext();
    if (isStemMode && audioEngine.isInStemMode()) {
      audioEngine.play();
      setIsPlaying(true);
      return;
    }

    const hasReadyBuffer =
      Boolean(currentTrack.virtualBuffer) || buffersRef.current.has(currentTrack.id);
    if (!hasReadyBuffer || audioEngine.getDuration() === 0) {
      await playTrack(currentTrack, true);
    } else {
      audioEngine.play();
      setIsPlaying(true);
    }
  }, [currentTrack, isStemMode, playTrack]);

  const getActiveQueue = useCallback((): Track[] => {
    const ids = filteredTrackIdsRef.current;
    if (ids.length > 0) {
      const byId = new Map(tracksRef.current.map((t) => [t.id, t]));
      const mapped = ids.map((id) => byId.get(id)).filter((t): t is Track => Boolean(t));
      if (mapped.length > 0) return mapped;
    }
    return tracksRef.current;
  }, []);

  const handleNext = useCallback(
    (fromEnded = false) => {
      const list = getActiveQueue();
      if (list.length === 0) return;
      const curIdx = list.findIndex((t) => t.id === currentTrackIdRef.current);

      if (fromEnded && repeatRef.current === 'one' && curIdx >= 0) {
        playTrack(list[curIdx], true);
        return;
      }

      if (shuffleRef.current && list.length > 1) {
        let rand = Math.floor(Math.random() * list.length);
        if (rand === curIdx) rand = (rand + 1) % list.length;
        playTrack(list[rand], true);
        return;
      }

      const nextIdx = curIdx + 1;
      if (nextIdx >= list.length) {
        if (fromEnded && repeatRef.current === 'off') {
          setIsPlaying(false);
          setCurrentTime(audioEngine.getDuration());
          return;
        }
        playTrack(list[0], true);
      } else {
        playTrack(list[nextIdx], true);
      }
    },
    [getActiveQueue, playTrack]
  );

  const handlePrev = useCallback(() => {
    if (audioEngine.getCurrentTime() > 3) {
      audioEngine.seek(0);
      setCurrentTime(0);
      return;
    }
    const list = getActiveQueue();
    if (list.length === 0) return;
    const curIdx = list.findIndex((t) => t.id === currentTrackIdRef.current);
    const prevIdx = curIdx <= 0 ? list.length - 1 : curIdx - 1;
    playTrack(list[prevIdx], true);
  }, [getActiveQueue, playTrack]);

  // Register track end handler
  useEffect(() => {
    audioEngine.setOnEnded(() => handleNext(true));
    return () => audioEngine.setOnEnded(null);
  }, [handleNext]);

  // macOS Hardware Media Keys, Touch Bar & Now Playing widget integration
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    const ms = navigator.mediaSession;
    try {
      ms.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album,
        artwork: currentTrack.coverUrl
          ? [{ src: currentTrack.coverUrl, sizes: '512x512', type: 'image/jpeg' }]
          : [{ src: './pwa-512x512.png', sizes: '512x512', type: 'image/png' }],
      });
      ms.playbackState = isPlaying ? 'playing' : 'paused';
      ms.setActionHandler('play', () => handleTogglePlay());
      ms.setActionHandler('pause', () => handleTogglePlay());
      ms.setActionHandler('previoustrack', () => handlePrev());
      ms.setActionHandler('nexttrack', () => handleNext(false));
      ms.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') {
          audioEngine.seek(details.seekTime);
          setCurrentTime(details.seekTime);
        }
      });
    } catch {
      // Ignore unsupported media session fields
    }
  }, [currentTrack, isPlaying, handleTogglePlay, handlePrev, handleNext]);

  // Pre-render initial waveform preview silently on mount for instant polish
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const demo of DEMO_TRACK_DEFS) {
        if (cancelled) break;
        try {
          const buf = await renderDemoTrackBuffer(demo.demoKey!, 22050);
          if (cancelled) break;
          // Store only waveform preview here; full 44.1k buffer renders on demand or play
          const waveform = extractWaveform(buf, 96);
          setTracks((prev) =>
            prev.map((t) => (t.id === demo.id ? { ...t, waveform, duration: buf.duration } : t))
          );
        } catch {
          // ignore
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      // These shortcuts drive the local player, not the YouTube one
      if (activeTab === 'youtube') return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowRight') {
        const t = Math.min(duration, audioEngine.getCurrentTime() + 5);
        audioEngine.seek(t);
        setCurrentTime(t);
      } else if (e.code === 'ArrowLeft') {
        const t = Math.max(0, audioEngine.getCurrentTime() - 5);
        audioEngine.seek(t);
        setCurrentTime(t);
      } else if (e.code === 'KeyM') {
        setMuted((m) => !m);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, duration, activeTab]);

  const pauseLocalPlayback = useCallback(() => {
    if (!audioEngine.getIsPlaying()) return;
    audioEngine.pause();
    setIsPlaying(false);
  }, []);

  const handleSelectTrack = (track: Track) => {
    const isLoaded =
      track.id === currentTrackId &&
      !isStemMode &&
      (Boolean(track.virtualBuffer) || buffersRef.current.has(track.id));
    if (isLoaded) {
      handleTogglePlay();
    } else {
      playTrack(track, true);
    }
  };

  const runMetadataAndDurationScan = useCallback(async (newTracks: Track[]) => {
    const gen = ++scanGenRef.current;
    const total = newTracks.length;
    if (total === 0) {
      setScanProgress(null);
      return;
    }

    setScanProgress({ done: 0, total });
    let cursor = 0;
    let done = 0;
    const pendingUpdates = new Map<string, { tags: ParsedId3Tags; duration: number }>();

    const flushUpdates = () => {
      if (pendingUpdates.size === 0) return;
      const snapshot = new Map(pendingUpdates);
      pendingUpdates.clear();
      setTracks((prev) =>
        prev.map((t) => {
          const update = snapshot.get(t.id);
          if (!update) return t;
          // Preserve existing cover URL if this track was already loaded on play
          if (t.metadataLoaded && t.coverUrl && update.tags.coverUrl) {
            URL.revokeObjectURL(update.tags.coverUrl);
            return {
              ...t,
              duration: t.duration > 0 ? t.duration : update.duration,
            };
          }
          return mergeTrackTags(t, update.tags, update.duration);
        })
      );
    };

    const worker = async () => {
      while (cursor < total && scanGenRef.current === gen) {
        const idx = cursor++;
        const item = newTracks[idx];
        if (!item?.file) {
          done++;
          continue;
        }
        const [tags, dur] = await Promise.all([
          readId3Tags(item.file),
          probeAudioDuration(item.file),
        ]);
        if (scanGenRef.current !== gen) {
          if (tags.coverUrl) URL.revokeObjectURL(tags.coverUrl);
          return;
        }
        pendingUpdates.set(item.id, { tags, duration: dur });
        done++;
        if (pendingUpdates.size >= 8 || done === total || done % 10 === 0) {
          flushUpdates();
          setScanProgress({ done, total });
        }
      }
    };

    const concurrency = Math.min(4, total);
    await Promise.all(Array.from({ length: concurrency }, () => worker()));
    if (scanGenRef.current === gen) {
      flushUpdates();
      setScanProgress(null);
    }
  }, []);

  const handleImportDiscovered = useCallback(
    (discovered: DiscoveredAudioFile[]) => {
      if (discovered.length === 0) {
        setErrorBanner(
          'Aucun fichier audio compatible trouvé. Formats acceptés : MP3, WAV, OGG, FLAC, M4A, Opus.'
        );
        return;
      }

      setErrorBanner(null);
      setIsImporting(true);

      // Deduplicate against already imported files using relativePath + size
      const existingKeys = new Set(
        tracksRef.current
          .filter((t) => t.source === 'local')
          .map((t) => `${t.relativePath || t.title}::${t.sizeBytes ?? 0}`)
      );

      const now = Date.now();
      const added: Track[] = [];
      let skipped = 0;

      for (let i = 0; i < discovered.length; i++) {
        const { file, relativePath } = discovered[i];
        const dedupKey = `${relativePath}::${file.size}`;
        if (existingKeys.has(dedupKey)) {
          skipped++;
          continue;
        }
        existingKeys.add(dedupKey);

        const parsed = parseTrackFilename(file.name);
        const folder = extractFolderFromPath(relativePath);
        const id = `local-${now}-${i}-${Math.random().toString(36).slice(2, 6)}`;

        added.push({
          id,
          title: parsed.title,
          artist: parsed.artist,
          album: folder,
          duration: 0,
          source: 'local',
          file,
          folder,
          relativePath,
          coverUrl: '',
          waveform: makePlaceholderWaveform(relativePath, 96),
          formatLabel: parsed.format,
          sizeBytes: file.size,
        });
      }

      setIsImporting(false);

      if (added.length === 0) {
        setImportNotice(
          skipped > 0
            ? `${skipped} ${skipped > 1 ? 'fichiers déjà présents' : 'fichier déjà présent'} dans la bibliothèque.`
            : null
        );
        return;
      }

      setImportNotice(
        `${added.length} ${added.length > 1 ? 'pistes ajoutées' : 'piste ajoutée'}${
          skipped > 0 ? ` (${skipped} doublon${skipped > 1 ? 's' : ''} ignoré${skipped > 1 ? 's' : ''})` : ''
        }.`
      );

      setTracks((prev) => [...added, ...prev]);

      // Start background non-blocking ID3 metadata + cover art + duration scan
      runMetadataAndDurationScan(added);

      // Play the first track immediately only if nothing is currently playing
      if (!audioEngine.getIsPlaying()) {
        playTrack(added[0], true);
      }
    },
    [playTrack, runMetadataAndDurationScan]
  );

  const handleRemoveTrack = (trackId: string) => {
    buffersRef.current.delete(trackId);
    setTracks((prev) => {
      const removed = prev.find((t) => t.id === trackId);
      if (removed?.coverIsObjectUrl && removed.coverUrl) {
        URL.revokeObjectURL(removed.coverUrl);
      }
      const remaining = prev.filter((t) => t.id !== trackId);
      if (trackId === currentTrackId && remaining.length > 0) {
        audioEngine.pause();
        setIsPlaying(false);
        setCurrentTrackId(remaining[0].id);
        setCurrentTime(0);
        setDuration(remaining[0].duration);
      }
      return remaining;
    });
  };

  const handleClearLocalTracks = () => {
    scanGenRef.current++;
    setScanProgress(null);
    setImportNotice(null);
    buffersRef.current.forEach((_, key) => {
      if (key.startsWith('local-') || key.startsWith('stem-')) buffersRef.current.delete(key);
    });
    const currentTrackObj = tracksRef.current.find((t) => t.id === currentTrackId);
    const currentIsLocal =
      currentTrackObj?.source === 'local' ||
      currentTrackId.startsWith('local-') ||
      currentTrackId.startsWith('stem-');
    if (currentIsLocal) {
      audioEngine.pause();
      setIsPlaying(false);
      setIsStemMode(false);
      setCurrentTime(0);
      setCurrentTrackId(DEMO_TRACK_DEFS[0].id);
      setDuration(DEMO_TRACK_DEFS[0].duration);
    }
    setTracks((prev) => {
      prev.forEach((t) => {
        if (t.source === 'local' && !t.isStem && t.coverIsObjectUrl && t.coverUrl) {
          URL.revokeObjectURL(t.coverUrl);
        }
      });
      return prev.filter((t) => t.source === 'demo');
    });
  };

  const handleSeparateTrack = useCallback(
    async (settings: StemSeparationSettings) => {
      if (!currentTrack || isSeparating) return;
      setIsSeparating(true);
      setErrorBanner(null);
      setSeparateProgress({ pct: 2, label: 'Décodage audio…' });

      try {
        audioEngine.ensureContext();
        const srcBuf = await ensureTrackBuffer(currentTrack);
        const result = await separateAudioIntoStems(currentTrack, srcBuf, {
          settings,
          onProgress: (pct, label) => setSeparateProgress({ pct, label }),
        });

        const freshMix = createDefaultStemMix();
        setStemSet(result);
        setStemMix(freshMix);
        setDuration(result.duration);
        setCurrentTime(0);
        setIsStemMode(true);

        audioEngine.loadStems(result.buffers, freshMix, true, 0);
        audioEngine.applyFx(fx);
        setIsPlaying(true);
      } catch {
        setErrorBanner(
          `Impossible de séparer les pistes de « ${currentTrack.title} ». Essayez un morceau plus court ou vérifiez le fichier.`
        );
      } finally {
        setIsSeparating(false);
        setSeparateProgress(null);
      }
    },
    [currentTrack, ensureTrackBuffer, fx, isSeparating]
  );

  const handleChangeStemMix = useCallback((next: StemMixState) => {
    setStemMix(next);
    audioEngine.setStemMix(next);
  }, []);

  const handleTogglePlayStems = useCallback(() => {
    if (!stemSet) return;
    if (isStemMode && audioEngine.isInStemMode()) {
      if (audioEngine.getIsPlaying()) {
        audioEngine.pause();
        setIsPlaying(false);
      } else {
        audioEngine.play();
        setIsPlaying(true);
      }
      return;
    }

    audioEngine.ensureContext();
    audioEngine.loadStems(stemSet.buffers, stemMix, true, 0);
    audioEngine.applyFx(fx);
    setIsStemMode(true);
    setDuration(stemSet.duration);
    setCurrentTime(0);
    setIsPlaying(true);
  }, [fx, isStemMode, stemMix, stemSet]);

  const handleSendStemToJukebox = useCallback(
    async (stemId: StemId | 'karaoke') => {
      if (!stemSet) return;
      try {
        let buf: AudioBuffer;
        let label: string;
        if (stemId === 'karaoke') {
          const karaokeMix = createDefaultStemMix();
          karaokeMix.vocals.muted = true;
          buf = await renderStemMixBuffer(stemSet, karaokeMix);
          label = 'Karaoké (sans voix)';
        } else {
          buf = stemSet.buffers[stemId];
          label = STEM_META.find((m) => m.id === stemId)?.label ?? stemId;
        }

        const newTrack: Track = {
          id: `stem-${Date.now()}-${stemId}`,
          title: `${stemSet.sourceTitle} — ${label}`,
          artist: stemSet.sourceArtist,
          album: 'Piste séparée',
          duration: buf.duration,
          source: 'local',
          isStem: true,
          stemLabel: label,
          virtualBuffer: buf,
          waveform: extractWaveform(buf, 96),
          coverUrl: stemSet.coverUrl,
          coverIsObjectUrl: false,
          formatLabel: 'STEM 44.1k',
          metadataLoaded: true,
        };

        setTracks((prev) => [newTrack, ...prev]);
        setImportNotice(`« ${label} » ajouté au Jukebox. Vous pouvez y appliquer les effets du Studio FX.`);
        await playTrack(newTrack, true);
      } catch {
        setErrorBanner('Impossible de préparer cette piste pour le Jukebox.');
      }
    },
    [playTrack, stemSet]
  );

  const handleUpdateLyrics = useCallback(
    (next: KaraokeLyrics | null) => {
      if (!currentTrack) return;
      const key = buildTrackLyricsKey(currentTrack);
      if (!next) {
        deleteSavedLyrics(key);
        setCurrentLyrics(null);
      } else {
        const stamped: KaraokeLyrics = { ...next, trackKey: key };
        saveLyrics(stamped);
        setCurrentLyrics(stamped);
      }
    },
    [currentTrack]
  );

  const handleToggleKaraokeMix = useCallback(() => {
    if (!stemSet || !currentTrack || stemSet.sourceTrackId !== currentTrack.id) return;
    const isMuted = stemMix.vocals.muted;
    const next: StemMixState = {
      ...stemMix,
      vocals: { ...stemMix.vocals, muted: !isMuted, solo: false },
    };
    setStemMix(next);
    if (!isStemMode || !audioEngine.isInStemMode()) {
      audioEngine.ensureContext();
      audioEngine.loadStems(stemSet.buffers, next, isPlaying, currentTime);
      audioEngine.applyFx(fx);
      setIsStemMode(true);
    } else {
      audioEngine.setStemMix(next);
    }
  }, [currentTime, currentTrack, fx, isPlaying, isStemMode, stemMix, stemSet]);

  const handleTranscribeCurrentTrack = useCallback(async () => {
    if (!currentTrack || isTranscribing) return;
    setIsTranscribing(true);
    setTranscribeError(null);
    try {
      audioEngine.ensureContext();
      // Prefer the isolated Vocals stem when already separated for cleaner transcription!
      const useVocalStem = stemSet && stemSet.sourceTrackId === currentTrack.id;
      const srcBuf = useVocalStem
        ? stemSet.buffers.vocals
        : await ensureTrackBuffer(currentTrack);

      const { base64, mimeType } = await encodeCompactMonoMp3ForTranscription(srcBuf, 300);

      const data = await requestKaraoke(
        'transcribe',
        {
          audioBase64: base64,
          mimeType,
          title: currentTrack.title,
          artist: currentTrack.artist,
          durationSec: Math.min(srcBuf.duration, 300),
        },
        'Impossible de transcrire cet audio.'
      );

      const rawLines = Array.isArray(data?.lines) ? data.lines : [];
      if (rawLines.length === 0) {
        setTranscribeError(
          'Aucune parole chantée détectée dans ce morceau. Essayez un MP3 avec voix ou importez un fichier .LRC.'
        );
        return;
      }

      const key = buildTrackLyricsKey(currentTrack);
      const normalized = normalizeLyricLines(rawLines, srcBuf.duration);
      const built: KaraokeLyrics = {
        trackKey: key,
        source: 'transcribed',
        offsetSec: 0,
        language: typeof data?.language === 'string' ? data.language : undefined,
        lines: normalized,
      };
      saveLyrics(built);
      setCurrentLyrics(built);

      // Automatically translate into French right underneath when the song isn't in French
      const lang = (built.language ?? '').toLowerCase();
      if (lang && lang !== 'none' && !lang.startsWith('fr')) {
        setImportNotice(
          `Paroles synchronisées détectées (${normalized.length} lignes). Traduction française en cours…`
        );
        void translateLyricsObject(built, currentTrack.title, currentTrack.artist);
      } else {
        setImportNotice(
          `Paroles synchronisées détectées (${normalized.length} lignes${
            useVocalStem ? ' depuis la piste Voix isolée' : ''
          }).`
        );
      }
    } catch (err) {
      setTranscribeError(
        err instanceof Error ? err.message : 'Erreur lors de la transcription audio.'
      );
    } finally {
      setIsTranscribing(false);
    }
  }, [currentTrack, ensureTrackBuffer, isTranscribing, stemSet]);

  const translateLyricsObject = useCallback(
    async (targetLyrics: KaraokeLyrics, title: string, artist: string) => {
      setIsTranslating(true);
      setTranscribeError(null);
      try {
        const updated = await translateLyrics(targetLyrics, title, artist);
        saveLyrics(updated);
        if (currentTrackIdRef.current && buildTrackLyricsKey(tracksRef.current.find((t) => t.id === currentTrackIdRef.current) ?? tracksRef.current[0]) === targetLyrics.trackKey) {
          setCurrentLyrics(updated);
        }
        setImportNotice('Traduction française ajoutée sous chaque ligne du karaoké.');
      } catch (err) {
        setTranscribeError(
          err instanceof Error ? err.message : 'Erreur lors de la traduction française.'
        );
      } finally {
        setIsTranslating(false);
      }
    },
    []
  );

  const handleTranslateCurrentLyrics = useCallback(() => {
    if (!currentTrack || !currentLyrics || isTranslating) return;
    void translateLyricsObject(currentLyrics, currentTrack.title, currentTrack.artist);
  }, [currentLyrics, currentTrack, isTranslating, translateLyricsObject]);

  const handleFilteredTracksChange = useCallback((ids: string[]) => {
    filteredTrackIdsRef.current = ids;
  }, []);

  const handleFxChange = (next: FxState) => {
    setFx(next);
    setActivePresetId(null);
  };

  const handleApplyPreset = (preset: GlobalPreset) => {
    setFx(cloneFx(preset.fx));
    setActivePresetId(preset.id);
    if (fx.vocoder.micActive && !preset.fx.vocoder.enabled) {
      audioEngine.setMicModulator(false);
    }
  };

  const handleSavePreset = (name: string) => {
    const created: GlobalPreset = {
      id: `custom-${Date.now()}`,
      label: name,
      description: 'Ambiance personnalisée enregistrée localement.',
      fx: cloneFx(fx),
      custom: true,
    };
    setCustomPresets((prev) => [...prev, created]);
    setActivePresetId(created.id);
  };

  const handleDeletePreset = (id: string) => {
    setCustomPresets((prev) => prev.filter((p) => p.id !== id));
    if (activePresetId === id) setActivePresetId(null);
  };

  const handleToggleMic = async () => {
    setMicError(null);
    const next = !fx.vocoder.micActive;
    const res = await audioEngine.setMicModulator(next);
    if (!res.ok) {
      setMicError(res.error ?? 'Microphone indisponible.');
      return;
    }
    setFx((prev) => ({
      ...prev,
      vocoder: {
        ...prev.vocoder,
        micActive: next,
        enabled: next ? true : prev.vocoder.enabled,
      },
    }));
  };

  const cycleRepeat = () => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  };

  return (
    <div className="min-h-screen bg-[#111113] text-[#F4F4F0] flex flex-col">
      {/* Hidden global folder picker input */}
      <input
        ref={folderInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleImportDiscovered(collectAudioFilesFromInput(e.target.files));
            e.target.value = '';
          }
        }}
      />

      {/* Clean 3-zone Top Bar Contract */}
      <header
        className="sticky top-0 z-30 bg-[#111113]/95 backdrop-blur border-b border-[#23232A]"
        style={
          window.sonoreDesktop?.isElectron && window.sonoreDesktop.platform === 'darwin'
            ? ({ WebkitAppRegion: 'drag' } as React.CSSProperties)
            : undefined
        }
      >
        <div
          className={`max-w-[1380px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8 ${
            window.sonoreDesktop?.isElectron && window.sonoreDesktop.platform === 'darwin'
              ? 'pl-24 sm:pl-24'
              : ''
          }`}
        >
          {/* Zone 1: Brand wordmark only */}
          <button
            type="button"
            onClick={() => setActiveTab('deck')}
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
            className="font-display text-xl font-bold tracking-tight text-[#F4F4F0] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sonore
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
            className="flex items-center gap-5 sm:gap-7 text-sm font-medium"
          >
            {[
              { id: 'deck' as ActiveTab, label: 'Platine' },
              { id: 'karaoke' as ActiveTab, label: 'Karaoké' },
              { id: 'stems' as ActiveTab, label: 'Pistes' },
              { id: 'effects' as ActiveTab, label: 'Studio FX' },
              { id: 'library' as ActiveTab, label: 'Bibliothèque' },
              { id: 'encoder' as ActiveTab, label: 'Encodeur' },
              { id: 'youtube' as ActiveTab, label: 'YouTube' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  activeTab === item.id
                    ? 'text-[#F4F4F0] border-[#E59A3D]'
                    : 'text-[#9B9BA4] hover:text-[#F4F4F0] border-transparent'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="shrink-0" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Importer dossier</span>
              <span className="sm:hidden">Dossier</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5 pb-24">
        {/* Always-visible live ID3 & now-playing banner window */}
        {activeTab !== 'youtube' && (
        <LiveInfoBanner
          track={currentTrack}
          isPlaying={isPlaying}
          isLoadingTrack={isLoadingTrack}
          currentTime={currentTime}
          duration={duration}
          activeEffectsLabel={activeEffectsLabel || 'Son pur'}
          scanProgress={scanProgress}
          lyrics={currentLyrics}
          onOpenKaraoke={() => setActiveTab('karaoke')}
          onTogglePlay={handleTogglePlay}
          onPrev={handlePrev}
          onNext={() => handleNext(false)}
        />
        )}

        {errorBanner && (
          <div className="flex items-center justify-between gap-4 rounded-lg bg-[#2A1B1B] border border-[#5A2D2D] px-4 py-2.5 text-xs text-[#F28B82]">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="text-[#F4F4F0] hover:underline shrink-0 cursor-pointer"
            >
              Fermer
            </button>
          </div>
        )}
        {importNotice && !errorBanner && (
          <div className="flex items-center justify-between gap-4 rounded-lg bg-[#211C15] border border-[#5C4529] px-4 py-2.5 text-xs text-[#F7DFBA]">
            <span>{importNotice}</span>
            <button
              type="button"
              onClick={() => setImportNotice(null)}
              className="text-[#E59A3D] hover:underline shrink-0 cursor-pointer"
            >
              Fermer
            </button>
          </div>
        )}

        {/* PLATINE (Full Jukebox View) */}
        {activeTab === 'deck' && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Dominant focal Jukebox deck */}
              <section className="lg:col-span-8 rounded-xl bg-[#18181B] border border-[#2B2B33] p-5 sm:p-6 flex flex-col justify-between gap-6">
                {/* Turntable + Track Info */}
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                  {/* Vinyl & Sleeve art */}
                  <div className="relative shrink-0 w-44 h-44 sm:w-48 sm:h-48 flex items-center justify-center">
                    {/* Vinyl record peeking out on desktop */}
                    <div
                      className={`absolute w-40 h-40 sm:w-44 sm:h-44 rounded-full bg-[#0E0E10] border border-[#2F2F36] shadow-2xl flex items-center justify-center ${
                        isPlaying ? 'vinyl-spinning' : 'vinyl-paused'
                      }`}
                      style={{
                        backgroundImage:
                          'repeating-radial-gradient(circle at center, #141418 0px, #141418 2px, #0D0D10 3px, #0D0D10 5px)',
                      }}
                    >
                      <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-2 border-[#2A2A31] relative">
                        {currentTrack?.coverUrl ? (
                          <img
                            src={currentTrack.coverUrl}
                            alt={currentTrack.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#3B2E1E] to-[#1A1A20] flex items-center justify-center">
                            <Disc3 className="w-10 h-10 text-[#E59A3D]" />
                          </div>
                        )}
                      </div>
                      {/* Center spindle */}
                      <div className="absolute w-3.5 h-3.5 rounded-full bg-[#111113] border border-[#E59A3D]/60" />
                    </div>
                  </div>

                  {/* Metadata & Transport */}
                  <div className="flex-1 min-w-0 text-center sm:text-left space-y-4 w-full">
                    <div>
                      <p className="text-xs text-[#9B9BA4] mb-1">
                        {currentTrack?.source === 'local' ? currentTrack.formatLabel : 'Piste studio incluse'}
                        <span aria-hidden="true"> · </span>
                        {currentTrack?.album}
                      </p>
                      <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F4F0] text-balance truncate">
                        {currentTrack?.title ?? 'Aucune piste'}
                      </h1>
                      <p className="text-sm text-[#C8C8CE] mt-0.5 truncate">
                        {currentTrack?.artist}
                      </p>
                    </div>

                    {/* Transport buttons */}
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => setShuffle((s) => !s)}
                        aria-label="Lecture aléatoire"
                        aria-pressed={shuffle}
                        className={`p-2 rounded-lg transition-colors cursor-pointer ${
                          shuffle
                            ? 'text-[#E59A3D] bg-[#2C2419]'
                            : 'text-[#9B9BA4] hover:text-[#F4F4F0] hover:bg-[#23232A]'
                        }`}
                      >
                        <Shuffle className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={handlePrev}
                        aria-label="Piste précédente"
                        className="p-2.5 rounded-lg text-[#F4F4F0] hover:bg-[#23232A] transition-colors cursor-pointer"
                      >
                        <SkipBack className="w-5 h-5" />
                      </button>

                      <button
                        type="button"
                        onClick={handleTogglePlay}
                        aria-label={isPlaying ? 'Pause' : 'Lecture'}
                        disabled={isLoadingTrack}
                        className="w-12 h-12 rounded-full bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] flex items-center justify-center transition-transform active:scale-95 cursor-pointer disabled:opacity-60"
                      >
                        {isPlaying ? (
                          <Pause className="w-5 h-5 fill-[#111113]" />
                        ) : (
                          <Play className="w-5 h-5 fill-[#111113] ml-0.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleNext(false)}
                        aria-label="Piste suivante"
                        className="p-2.5 rounded-lg text-[#F4F4F0] hover:bg-[#23232A] transition-colors cursor-pointer"
                      >
                        <SkipForward className="w-5 h-5" />
                      </button>

                      <button
                        type="button"
                        onClick={cycleRepeat}
                        aria-label="Mode répétition"
                        className={`p-2 rounded-lg transition-colors cursor-pointer ${
                          repeat !== 'off'
                            ? 'text-[#E59A3D] bg-[#2C2419]'
                            : 'text-[#9B9BA4] hover:text-[#F4F4F0] hover:bg-[#23232A]'
                        }`}
                      >
                        {repeat === 'one' ? (
                          <Repeat1 className="w-4 h-4" />
                        ) : (
                          <Repeat className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    {/* Volume & Speed row */}
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-5 pt-1">
                      <div className="flex items-center gap-2 min-w-[148px]">
                        <button
                          type="button"
                          onClick={() => setMuted((m) => !m)}
                          aria-label={muted ? 'Rétablir le son' : 'Couper le son'}
                          className="text-[#9B9BA4] hover:text-[#F4F4F0] cursor-pointer"
                        >
                          {muted || volume === 0 ? (
                            <VolumeX className="w-4 h-4" />
                          ) : (
                            <Volume2 className="w-4 h-4" />
                          )}
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.01}
                          value={muted ? 0 : volume}
                          aria-label="Volume principal"
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            setVolume(v);
                            if (v > 0 && muted) setMuted(false);
                          }}
                          className="studio-slider w-24"
                        />
                        <span className="text-[11px] font-mono-tabular text-[#9B9BA4] w-8 text-right">
                          {muted ? '0%' : `${Math.round(volume * 100)}%`}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs text-[#9B9BA4]">Vitesse</span>
                        <div className="flex items-center gap-0.5 bg-[#111113] p-0.5 rounded-md border border-[#2A2A31]">
                          {[0.75, 1, 1.25, 1.5].map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setPlaybackRate(r)}
                              className={`px-2 py-0.5 text-[11px] font-mono-tabular rounded transition-colors cursor-pointer whitespace-nowrap ${
                                Math.abs(playbackRate - r) < 0.01
                                  ? 'bg-[#2A2A32] text-[#F4F4F0]'
                                  : 'text-[#9B9BA4] hover:text-[#F4F4F0]'
                              }`}
                            >
                              {r}×
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveTab('karaoke')}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-[#32323B] bg-[#1C1C21] hover:border-[#E59A3D] text-xs font-medium text-[#F4F4F0] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Mic className="w-3.5 h-3.5 text-[#E59A3D]" />
                        Karaoké
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('stems')}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-[#32323B] bg-[#1C1C21] hover:border-[#E59A3D] text-xs font-medium text-[#F4F4F0] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Scissors className="w-3.5 h-3.5 text-[#E59A3D]" />
                        Séparer pistes
                      </button>
                    </div>
                  </div>
                </div>

                {/* Real Waveform Timeline */}
                <WaveformSeek
                  waveform={currentTrack?.waveform ?? []}
                  currentTime={currentTime}
                  duration={duration}
                  onSeek={(sec) => {
                    audioEngine.seek(sec);
                    setCurrentTime(sec);
                  }}
                />

                {/* Post-FX Visualizer */}
                <Visualizer
                  mode={visualizerMode}
                  isPlaying={isPlaying}
                  onModeChange={setVisualizerMode}
                />
              </section>

              {/* Queue & Dropzone sidebar */}
              <div className="lg:col-span-4">
                <LibraryPanel
                  compact
                  tracks={tracks}
                  currentTrackId={currentTrackId}
                  isPlaying={isPlaying}
                  isImporting={isImporting}
                  scanProgress={scanProgress}
                  onSelectTrack={handleSelectTrack}
                  onRemoveTrack={handleRemoveTrack}
                  onClearLocalTracks={handleClearLocalTracks}
                  onImportDiscovered={handleImportDiscovered}
                  onFilteredTracksChange={handleFilteredTracksChange}
                />
              </div>
            </div>

            {/* Studio Effects Rack right below */}
            <EffectsRack
              fx={fx}
              globalPresets={allPresets}
              activePresetId={activePresetId}
              micError={micError}
              onChangeFx={handleFxChange}
              onApplyPreset={handleApplyPreset}
              onSavePreset={handleSavePreset}
              onDeletePreset={handleDeletePreset}
              onToggleMic={handleToggleMic}
            />
          </>
        )}

        {/* KARAOKE (Word-by-word highlighted lyrics stage) */}
        {(activeTab === 'karaoke' || activeTab === 'youtube') && <GeminiKeyPanel />}
        {activeTab === 'karaoke' && (
          <KaraokeView
            track={currentTrack}
            lyrics={currentLyrics}
            currentTime={currentTime}
            duration={isStemMode && stemSet ? stemSet.duration : duration}
            isPlaying={isPlaying}
            stemSet={stemSet}
            isKaraokeMixActive={isStemMode && stemMix.vocals.muted}
            isTranscribing={isTranscribing}
            isTranslating={isTranslating}
            transcribeError={transcribeError}
            onTogglePlay={handleTogglePlay}
            onSeek={(sec) => {
              audioEngine.seek(sec);
              setCurrentTime(sec);
            }}
            onUpdateLyrics={handleUpdateLyrics}
            onTranscribe={handleTranscribeCurrentTrack}
            onTranslate={handleTranslateCurrentLyrics}
            onToggleKaraokeMix={handleToggleKaraokeMix}
            onClearTranscribeError={() => setTranscribeError(null)}
          />
        )}

        {/* PISTES (Multi-Stem Separation & MP3/WAV/Video Export) */}
        {activeTab === 'stems' && (
          <StemStudio
            currentTrack={currentTrack}
            stemSet={stemSet}
            stemMix={stemMix}
            isStemPlaying={isStemMode && isPlaying}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={isStemMode && stemSet ? stemSet.duration : duration}
            isSeparating={isSeparating}
            separateProgress={separateProgress}
            lyrics={currentLyrics}
            onSeparate={handleSeparateTrack}
            onChangeMix={handleChangeStemMix}
            onTogglePlayStems={handleTogglePlayStems}
            onSeek={(sec) => {
              audioEngine.seek(sec);
              setCurrentTime(sec);
            }}
            onSendStemToJukebox={handleSendStemToJukebox}
          />
        )}

        {/* STUDIO FX FULL VIEW */}
        {activeTab === 'effects' && (
          <div className="space-y-6">
            <section className="rounded-xl bg-[#18181B] border border-[#2B2B33] p-5">
              <Visualizer
                mode={visualizerMode}
                isPlaying={isPlaying}
                onModeChange={setVisualizerMode}
              />
            </section>
            <EffectsRack
              fx={fx}
              globalPresets={allPresets}
              activePresetId={activePresetId}
              micError={micError}
              onChangeFx={handleFxChange}
              onApplyPreset={handleApplyPreset}
              onSavePreset={handleSavePreset}
              onDeletePreset={handleDeletePreset}
              onToggleMic={handleToggleMic}
              initialFocus="vocoder"
            />
          </div>
        )}

        {/* LIBRARY FULL VIEW */}
        {activeTab === 'library' && (
          <LibraryPanel
            tracks={tracks}
            currentTrackId={currentTrackId}
            isPlaying={isPlaying}
            isImporting={isImporting}
            scanProgress={scanProgress}
            onSelectTrack={(t) => {
              handleSelectTrack(t);
            }}
            onRemoveTrack={handleRemoveTrack}
            onClearLocalTracks={handleClearLocalTracks}
            onImportDiscovered={handleImportDiscovered}
            onFilteredTracksChange={handleFilteredTracksChange}
          />
        )}

        {/* YOUTUBE (official player, unmounted on leave so it never plays in the background) */}
        {activeTab === 'youtube' && <YouTubePanel onPlay={pauseLocalPlayback} />}

        {/* ENCODER stays mounted so a running job survives tab changes */}
        <div className={activeTab === 'encoder' ? '' : 'hidden'}>
          <EncoderPanel onImport={handleImportDiscovered} />
        </div>
      </main>

      {/* Persistent Compact Mini-Player Bar on secondary tabs */}
      {activeTab !== 'deck' && activeTab !== 'youtube' && currentTrack && (
        <div className="fixed bottom-0 inset-x-0 z-30 bg-[#151518]/95 backdrop-blur border-t border-[#2A2A31]">
          <div className="max-w-[1380px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-md overflow-hidden bg-[#26262C] shrink-0">
                {currentTrack.coverUrl ? (
                  <img
                    src={currentTrack.coverUrl}
                    alt={currentTrack.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Disc3 className="w-5 h-5 text-[#E59A3D]" />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#F4F4F0] truncate">
                  {currentTrack.title}
                </p>
                <p className="text-xs text-[#9B9BA4] truncate">
                  {currentTrack.artist} · {formatTime(currentTime)} / {formatTime(duration)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Piste précédente"
                className="p-2 rounded-lg text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Pause' : 'Lecture'}
                className="w-9 h-9 rounded-full bg-[#E59A3D] text-[#111113] flex items-center justify-center cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-[#111113]" />
                ) : (
                  <Play className="w-4 h-4 fill-[#111113] ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleNext(false)}
                aria-label="Piste suivante"
                className="p-2 rounded-lg text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mac install & offline footer (hidden when mini-player covers bottom on secondary tabs) */}
      <div className={activeTab !== 'deck' ? 'pb-16' : ''}>
        <MacInstallFooterBar />
      </div>
    </div>
  );
}
