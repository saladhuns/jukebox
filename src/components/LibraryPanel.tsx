import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  FolderOpen,
  Music2,
  Pause,
  Play,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Track } from '../types/audio';
import { formatFileSize, formatTime } from '../utils/format';
import {
  collectAudioFilesFromDrop,
  collectAudioFilesFromInput,
  type DiscoveredAudioFile,
} from '../utils/folderImport';

type SortKey = 'default' | 'title' | 'folder' | 'duration';

const ROW_HEIGHT = 60;
const OVERSCAN = 6;

interface LibraryPanelProps {
  tracks: Track[];
  currentTrackId: string | null;
  isPlaying: boolean;
  isImporting: boolean;
  scanProgress: { done: number; total: number } | null;
  onSelectTrack: (track: Track) => void;
  onRemoveTrack: (trackId: string) => void;
  onClearLocalTracks: () => void;
  onImportDiscovered: (files: DiscoveredAudioFile[]) => void;
  onFilteredTracksChange?: (ids: string[]) => void;
  compact?: boolean;
}

export function LibraryPanel({
  tracks,
  currentTrackId,
  isPlaying,
  isImporting,
  scanProgress,
  onSelectTrack,
  onRemoveTrack,
  onClearLocalTracks,
  onImportDiscovered,
  onFilteredTracksChange,
  compact = false,
}: LibraryPanelProps) {
  const [query, setQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string>('__all__');
  const [sortKey, setSortKey] = useState<SortKey>('default');
  const [isDragOver, setIsDragOver] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(compact ? 420 : 540);

  const listRef = useRef<HTMLDivElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);

  // Set non-standard webkitdirectory attribute safely for TS compatibility
  useEffect(() => {
    const input = folderInputRef.current;
    if (!input) return;
    input.setAttribute('webkitdirectory', '');
    input.setAttribute('directory', '');
    input.setAttribute('mozdirectory', '');
  }, []);

  // Track visible scroll container height for accurate virtualization
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientHeight > 0) setViewportHeight(el.clientHeight);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [compact]);

  const localCount = useMemo(
    () => tracks.reduce((acc, t) => acc + (t.source === 'local' ? 1 : 0), 0),
    [tracks]
  );

  // Compute unique folders with counts
  const folderOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of tracks) {
      const key = t.folder || (t.source === 'demo' ? 'Pistes démo' : 'Fichiers importés');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], 'fr', { numeric: true, sensitivity: 'base' })
    );
  }, [tracks]);

  // Reset folder filter if selected folder was deleted
  useEffect(() => {
    if (selectedFolder !== '__all__' && !folderOptions.some(([name]) => name === selectedFolder)) {
      setSelectedFolder('__all__');
    }
  }, [folderOptions, selectedFolder]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tracks.filter((t) => {
      const folderName = t.folder || (t.source === 'demo' ? 'Pistes démo' : 'Fichiers importés');
      if (selectedFolder !== '__all__' && folderName !== selectedFolder) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        folderName.toLowerCase().includes(q)
      );
    });

    if (sortKey === 'default') return list;

    return [...list].sort((a, b) => {
      if (sortKey === 'title') {
        return a.title.localeCompare(b.title, 'fr', { numeric: true, sensitivity: 'base' });
      }
      if (sortKey === 'folder') {
        const fa = a.folder || a.album || '';
        const fb = b.folder || b.album || '';
        const cmp = fa.localeCompare(fb, 'fr', { numeric: true, sensitivity: 'base' });
        if (cmp !== 0) return cmp;
        return (a.relativePath || a.title).localeCompare(b.relativePath || b.title, 'fr', {
          numeric: true,
          sensitivity: 'base',
        });
      }
      return b.duration - a.duration;
    });
  }, [tracks, query, selectedFolder, sortKey]);

  // Keep parent next/prev aware of active filtered queue when searching/filtering
  useEffect(() => {
    onFilteredTracksChange?.(filtered.map((t) => t.id));
  }, [filtered, onFilteredTracksChange]);

  const totalHeight = filtered.length * ROW_HEIGHT;
  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const endIndex = Math.min(
    filtered.length,
    Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT) + OVERSCAN
  );
  const visibleSlice = filtered.slice(startIndex, endIndex);

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const discovered = await collectAudioFilesFromDrop(e.dataTransfer);
    onImportDiscovered(discovered);
  };

  const handleJumpToActive = () => {
    if (!currentTrackId || !listRef.current) return;
    const idx = filtered.findIndex((t) => t.id === currentTrackId);
    if (idx < 0) {
      setSelectedFolder('__all__');
      setQuery('');
      return;
    }
    const targetTop = Math.max(0, idx * ROW_HEIGHT - viewportHeight / 2 + ROW_HEIGHT / 2);
    listRef.current.scrollTo({ top: targetTop, behavior: 'smooth' });
  };

  const totalDuration = useMemo(
    () => filtered.reduce((acc, t) => acc + (t.duration || 0), 0),
    [filtered]
  );

  const formatTotalDuration = (sec: number) => {
    if (sec < 3600) return `${Math.floor(sec / 60)} min`;
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return `${h} h ${m.toString().padStart(2, '0')}`;
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragOver(false);
      }}
      onDrop={handleDrop}
      className={`rounded-xl bg-[#18181B] border transition-colors flex flex-col ${
        isDragOver ? 'border-[#E59A3D] bg-[#211C15]' : 'border-[#2B2B33]'
      } ${compact ? 'h-full' : ''}`}
    >
      {/* Hidden inputs */}
      <input
        ref={filesInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a,.opus"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportDiscovered(collectAudioFilesFromInput(e.target.files));
            e.target.value = '';
          }
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportDiscovered(collectAudioFilesFromInput(e.target.files));
            e.target.value = '';
          }
        }}
      />

      {/* Header */}
      <div className="p-4 border-b border-[#26262E] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-[#F4F4F0]">
              File de lecture
            </h2>
            <p className="text-xs text-[#9B9BA4] mt-0.5 font-mono-tabular">
              {filtered.length}
              {filtered.length !== tracks.length ? ` / ${tracks.length}` : ''}{' '}
              {filtered.length > 1 ? 'pistes' : 'piste'}
              {totalDuration > 0 ? ` · ${formatTotalDuration(totalDuration)}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#2C2419] hover:bg-[#3A2F20] border border-[#E59A3D]/50 text-xs font-medium text-[#F4F4F0] cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#E59A3D]" />
              Dossier
            </button>
            <button
              type="button"
              onClick={() => filesInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#23232A] hover:bg-[#2C2C35] text-xs font-medium text-[#F4F4F0] cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5 text-[#9B9BA4]" />
              MP3
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#6F6F78] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                listRef.current?.scrollTo({ top: 0 });
              }}
              placeholder="Rechercher un titre, artiste ou dossier..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#111113] border border-[#2A2A31] text-xs text-[#F4F4F0] placeholder:text-[#6F6F78] focus:outline-none focus:border-[#E59A3D]/60 transition-colors"
            />
          </div>

          <button
            type="button"
            onClick={handleJumpToActive}
            title="Aller à la piste en cours"
            aria-label="Aller à la piste en cours"
            className="h-9 w-9 rounded-lg bg-[#111113] border border-[#2A2A31] text-[#9B9BA4] hover:text-[#F4F4F0] hover:border-[#41414D] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <Crosshair className="w-4 h-4" />
          </button>
        </div>

        {/* Folder filter + Sort + Clear */}
        <div className="flex flex-wrap items-center gap-2">
          {folderOptions.length > 1 && (
            <select
              value={selectedFolder}
              onChange={(e) => {
                setSelectedFolder(e.target.value);
                listRef.current?.scrollTo({ top: 0 });
              }}
              aria-label="Filtrer par dossier"
              className="flex-1 min-w-[140px] h-8 px-2.5 rounded-md bg-[#111113] border border-[#2A2A31] text-xs text-[#C8C8CE] focus:outline-none focus:border-[#E59A3D]/60 cursor-pointer"
            >
              <option value="__all__">Tous les dossiers ({tracks.length})</option>
              {folderOptions.map(([name, count]) => (
                <option key={name} value={name}>
                  {name} ({count})
                </option>
              ))}
            </select>
          )}

          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            aria-label="Trier les pistes"
            className="h-8 px-2 rounded-md bg-[#111113] border border-[#2A2A31] text-xs text-[#C8C8CE] focus:outline-none focus:border-[#E59A3D]/60 cursor-pointer"
          >
            <option value="default">Tri : Ajout</option>
            <option value="title">Tri : Titre</option>
            <option value="folder">Tri : Dossier</option>
            <option value="duration">Tri : Durée</option>
          </select>

          {localCount > 0 && (
            confirmClear ? (
              <div className="inline-flex items-center gap-1 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    onClearLocalTracks();
                    setConfirmClear(false);
                  }}
                  className="h-8 px-2.5 rounded-md bg-[#3D1F1F] border border-[#7A3535] text-xs font-medium text-[#F5A8A0] cursor-pointer whitespace-nowrap"
                >
                  Confirmer ({localCount})
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="h-8 px-2 text-xs text-[#9B9BA4] hover:text-[#F4F4F0] cursor-pointer"
                >
                  Annuler
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="h-8 px-2.5 ml-auto rounded-md text-xs text-[#9B9BA4] hover:text-[#F28B82] hover:bg-[#2A2222] transition-colors cursor-pointer whitespace-nowrap"
              >
                Vider imports
              </button>
            )
          )}
        </div>
      </div>

      {/* Virtualized Track List (silky 60fps for 1000+ MP3s) */}
      <div
        ref={listRef}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        className={`flex-1 overflow-y-auto relative ${compact ? 'h-[400px]' : 'h-[540px]'}`}
      >
        {filtered.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Music2 className="w-7 h-7 text-[#4A4A55] mx-auto" />
            <p className="text-sm text-[#9B9BA4]">
              Aucune piste ne correspond à votre filtre.
            </p>
          </div>
        ) : (
          <div style={{ height: `${totalHeight}px`, position: 'relative', width: '100%' }}>
            {visibleSlice.map((track, offsetIdx) => {
              const idx = startIndex + offsetIdx;
              const active = track.id === currentTrackId;
              const displaySub =
                track.source === 'local'
                  ? [
                      track.artist,
                      track.album !== track.folder ? track.album : track.folder || track.formatLabel,
                      track.year,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : `${track.artist} · Démo`;

              return (
                <div
                  key={track.id}
                  onClick={() => onSelectTrack(track)}
                  style={{
                    position: 'absolute',
                    top: `${idx * ROW_HEIGHT}px`,
                    left: 0,
                    right: 0,
                    height: `${ROW_HEIGHT}px`,
                  }}
                  className={`group flex items-center gap-3 px-4 border-b border-[#23232A] cursor-pointer transition-colors ${
                    active ? 'bg-[#23201B]' : 'hover:bg-[#1F1F24]'
                  }`}
                >
                  <div className="relative w-10 h-10 rounded-md overflow-hidden bg-[#26262C] shrink-0">
                    {track.coverUrl ? (
                      <img
                        src={track.coverUrl}
                        alt={track.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#2B2620] to-[#17171B]">
                        <Music2 className="w-4 h-4 text-[#E59A3D]" />
                      </div>
                    )}
                    <div
                      className={`absolute inset-0 bg-black/55 flex items-center justify-center transition-opacity ${
                        active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      {active && isPlaying ? (
                        <Pause className="w-4 h-4 text-[#F4F4F0] fill-[#F4F4F0]" />
                      ) : (
                        <Play className="w-4 h-4 text-[#F4F4F0] fill-[#F4F4F0] ml-0.5" />
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[11px] font-mono-tabular text-[#6F6F78] shrink-0 w-7 text-right">
                        {(idx + 1).toString().padStart(2, '0')}
                      </span>
                      <p
                        className={`text-sm font-medium truncate ${
                          active ? 'text-[#E59A3D]' : 'text-[#F4F4F0]'
                        }`}
                      >
                        {track.title}
                      </p>
                    </div>
                    <p className="text-xs text-[#9B9BA4] truncate mt-0.5 pl-9">
                      {displaySub}
                      {track.sizeBytes ? ` · ${formatFileSize(track.sizeBytes)}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-mono-tabular text-[#9B9BA4] min-w-[38px] text-right">
                      {track.duration > 0 ? formatTime(track.duration) : '—:—'}
                    </span>
                    {track.source === 'local' && (
                      <button
                        type="button"
                        aria-label={`Supprimer ${track.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveTrack(track.id);
                        }}
                        className="p-1.5 rounded text-[#6F6F78] hover:text-[#DC4C3E] hover:bg-[#2A2222] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer status / drop guidance */}
      <div className="p-3 border-t border-[#26262E] text-center space-y-1.5">
        {scanProgress && scanProgress.total > 0 && (
          <div className="space-y-1">
            <div className="h-1 w-full rounded-full bg-[#26262E] overflow-hidden">
              <div
                className="h-full bg-[#E59A3D] transition-all duration-150"
                style={{
                  width: `${Math.round((scanProgress.done / Math.max(1, scanProgress.total)) * 100)}%`,
                }}
              />
            </div>
            <p className="text-[11px] font-mono-tabular text-[#9B9BA4]">
              Lecture des durées : {scanProgress.done} / {scanProgress.total}
            </p>
          </div>
        )}
        <p className="text-xs text-[#9B9BA4]">
          {isImporting
            ? 'Exploration du dossier en cours…'
            : isDragOver
              ? 'Déposez un dossier entier ou vos MP3 ici.'
              : 'Glissez-déposez un dossier complet (centaines de MP3) ou cliquez sur Dossier.'}
        </p>
      </div>
    </div>
  );
}
