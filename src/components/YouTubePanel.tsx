import { useEffect, useMemo, useRef, useState } from 'react';
import { useYouTubePlayer } from '../hooks/useYouTubePlayer';
import type { KaraokeLyrics, Track } from '../types/audio';
import { requestKaraoke, translateLyrics } from '../utils/karaokeApi';
import {
  buildTrackLyricsKey,
  deleteSavedLyrics,
  loadSavedLyrics,
  normalizeLyricLines,
  saveLyrics,
} from '../utils/lyricsParser';
import { parseYouTubeId } from '../utils/youtube';
import { KaraokeView } from './KaraokeView';

/** Longest part of a video sent for transcription, in seconds (same value on the native side). */
const MAX_SECONDS = 600;

interface YouTubePanelProps {
  onPlay: () => void;
}

export function YouTubePanel({ onPlay }: YouTubePanelProps) {
  const [address, setAddress] = useState('');
  const [videoId, setVideoId] = useState<string | null>(null);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [lyrics, setLyrics] = useState<KaraokeLyrics | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const player = useYouTubePlayer(videoId);

  const track = useMemo<Track>(
    () => ({
      id: `youtube-${videoId}`,
      title: player.title || 'Vidéo YouTube',
      artist: player.author || 'YouTube',
      album: 'YouTube',
      duration: player.duration,
      source: 'local',
      coverUrl: '',
      waveform: [],
      formatLabel: 'YouTube',
    }),
    [videoId, player.title, player.author, player.duration]
  );

  // The title arrives late, so the saved lyrics are keyed by video id only.
  const lyricsKey = videoId ? buildTrackLyricsKey({ ...track, title: '', artist: '' }) : '';
  const keyRef = useRef(lyricsKey);
  keyRef.current = lyricsKey;

  useEffect(() => {
    setLyrics(lyricsKey ? loadSavedLyrics(lyricsKey) : null);
    setError(null);
  }, [lyricsKey]);

  useEffect(() => {
    if (player.isPlaying) onPlay();
  }, [player.isPlaying, onPlay]);

  const store = (next: KaraokeLyrics) => {
    saveLyrics(next);
    if (keyRef.current === next.trackKey) setLyrics(next);
  };
  const fail = (key: string, err: unknown) => {
    if (keyRef.current === key) setError(err instanceof Error ? err.message : 'Erreur inconnue.');
  };

  const translate = async (source: KaraokeLyrics) => {
    setIsTranslating(true);
    setError(null);
    try {
      store(await translateLyrics(source, track.title, track.artist));
    } catch (err) {
      fail(source.trackKey, err);
    } finally {
      setIsTranslating(false);
    }
  };

  const transcribe = async () => {
    if (!videoId || isTranscribing) return;
    const key = lyricsKey;
    setIsTranscribing(true);
    setError(null);
    try {
      const data = await requestKaraoke(
        'transcribe',
        {
          youtubeId: videoId,
          title: track.title,
          artist: track.artist,
          durationSec: Math.min(player.duration, MAX_SECONDS),
        },
        'Impossible de transcrire cette vidéo.'
      );
      const lines = normalizeLyricLines(Array.isArray(data.lines) ? data.lines : [], player.duration);
      if (lines.length === 0) {
        throw new Error('Aucune parole chantée détectée dans cette vidéo. Vous pouvez importer un fichier .LRC.');
      }
      const language = typeof data.language === 'string' ? data.language : undefined;
      const built: KaraokeLyrics = { trackKey: key, source: 'transcribed', offsetSec: 0, language, lines };
      store(built);
      if (language && language !== 'none' && !/^fr/i.test(language)) await translate(built);
    } catch (err) {
      fail(key, err);
    } finally {
      setIsTranscribing(false);
    }
  };

  return (
    <div className="space-y-5">
      <form
        className="rounded-xl bg-[#18181B] border border-[#2B2B33] p-4 space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          const id = parseYouTubeId(address);
          setAddressError(id ? null : 'Cette adresse ne correspond pas à une vidéo YouTube.');
          if (id) setVideoId(id);
        }}
      >
        <div className="flex flex-wrap gap-2">
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            aria-label="Adresse de la vidéo YouTube"
            placeholder="Collez l’adresse d’une vidéo YouTube"
            className="flex-1 min-w-64 rounded-lg bg-[#111113] border border-[#3A3A44] px-3 py-2 text-sm text-[#F4F4F0]"
          />
          <button
            type="submit"
            disabled={!address.trim()}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] cursor-pointer disabled:opacity-50"
          >
            Ouvrir la vidéo
          </button>
        </div>
        <p className="text-xs text-[#9B9BA4]">
          Vidéos publiques uniquement. La transcription porte sur les 10 premières minutes ; l’adresse
          est envoyée à Google Gemini.
        </p>
        {addressError && <p className="text-xs text-[#F28B82]">{addressError}</p>}
      </form>

      {videoId && (
        <div className="grid grid-cols-1 min-[900px]:grid-cols-[2fr_3fr] gap-5 items-start">
          <div className="sticky top-20 z-10 space-y-3">
            <iframe
              key={videoId}
              ref={player.iframeRef}
              src={player.src}
              title="Lecteur YouTube"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              referrerPolicy="strict-origin-when-cross-origin"
              className="w-full aspect-video rounded-xl border border-[#2B2B33] bg-black"
            />
            {player.error && (
              <p className="rounded-lg bg-[#2A1B1B] border border-[#5A2D2D] px-4 py-2.5 text-xs text-[#F28B82]">
                {player.error}
              </p>
            )}
          </div>
          <KaraokeView
            key={videoId}
            track={track}
            lyrics={lyrics}
            currentTime={player.currentTime}
            duration={player.duration}
            isPlaying={player.isPlaying}
            stemSet={null}
            isKaraokeMixActive={false}
            isTranscribing={isTranscribing}
            isTranslating={isTranslating}
            transcribeError={error}
            allowStage={false}
            onTogglePlay={player.togglePlay}
            onSeek={player.seek}
            onUpdateLyrics={(next) => {
              if (next) store({ ...next, trackKey: lyricsKey });
              else {
                deleteSavedLyrics(lyricsKey);
                setLyrics(null);
              }
            }}
            onTranscribe={() => void transcribe()}
            onTranslate={() => lyrics && void translate(lyrics)}
            onToggleKaraokeMix={() => {}}
            onClearTranscribeError={() => setError(null)}
          />
        </div>
      )}
    </div>
  );
}
