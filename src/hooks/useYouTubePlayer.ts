import { useCallback, useEffect, useRef, useState } from 'react';

const PLAYER_ORIGIN = 'https://www.youtube-nocookie.com';
const PLAYING = 1;

const ERRORS: Record<number, string> = {
  2: 'Adresse de vidéo invalide.',
  5: 'YouTube n’arrive pas à lire cette vidéo.',
  100: 'Vidéo introuvable, supprimée ou privée.',
  101: 'Vidéo introuvable, ou son auteur interdit la lecture hors de YouTube. Essayez-en une autre.',
  150: 'Vidéo introuvable, ou son auteur interdit la lecture hors de YouTube. Essayez-en une autre.',
  153: 'YouTube a refusé la lecture dans Sonore.',
};

/**
 * Drives the official embedded player through its postMessage protocol, so that no
 * remote script ever runs in the page that holds the native bridge.
 */
export function useYouTubePlayer(videoId: string | null) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const clock = useRef({ time: 0, at: 0, rate: 1, playing: false });
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [error, setError] = useState<string | null>(null);

  const post = useCallback((message: object) => {
    iframeRef.current?.contentWindow?.postMessage(JSON.stringify(message), PLAYER_ORIGIN);
  }, []);
  const command = useCallback(
    (func: string, args: unknown[] = []) => post({ event: 'command', func, args }),
    [post]
  );

  useEffect(() => {
    clock.current = { time: 0, at: 0, rate: 1, playing: false };
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setTitle('');
    setAuthor('');
    setError(null);
    if (!videoId) return;

    let connected = false;
    const handshake = setInterval(() => {
      if (connected) clearInterval(handshake);
      else post({ event: 'listening', id: videoId, channel: 'widget' });
    }, 250);

    const onMessage = (e: MessageEvent) => {
      if (e.origin !== PLAYER_ORIGIN || e.source !== iframeRef.current?.contentWindow) return;
      let data: { event?: string; info?: unknown };
      try {
        data = JSON.parse(e.data);
      } catch {
        return;
      }
      if (!connected) {
        connected = true;
        command('addEventListener', ['onError']);
      }
      if (data.event === 'onError') {
        setError(ERRORS[Number(data.info)] ?? 'YouTube n’arrive pas à lire cette vidéo.');
        return;
      }
      if (!data.info || typeof data.info !== 'object') return;
      const info = data.info as {
        currentTime?: number;
        duration?: number;
        playerState?: number;
        playbackRate?: number;
        videoData?: { title?: string; author?: string };
      };
      const c = clock.current;
      if (typeof info.playbackRate === 'number') c.rate = info.playbackRate;
      if (typeof info.playerState === 'number') {
        c.playing = info.playerState === PLAYING;
        setIsPlaying(c.playing);
      }
      if (typeof info.currentTime === 'number') {
        c.time = info.currentTime;
        c.at = performance.now();
        setCurrentTime(info.currentTime);
      }
      if (info.duration) setDuration(info.duration);
      if (info.videoData?.title) setTitle(info.videoData.title);
      if (info.videoData?.author) setAuthor(info.videoData.author);
    };
    window.addEventListener('message', onMessage);

    // The player reports its position only a few times per second: fill the gaps for word sync.
    const tick = setInterval(() => {
      const c = clock.current;
      if (c.playing && c.at) {
        const elapsed = Math.min(2, (performance.now() - c.at) / 1000);
        setCurrentTime(c.time + elapsed * c.rate);
      }
    }, 80);

    return () => {
      clearInterval(handshake);
      clearInterval(tick);
      window.removeEventListener('message', onMessage);
    };
  }, [videoId, post, command]);

  return {
    iframeRef,
    src: videoId ? `${PLAYER_ORIGIN}/embed/${videoId}?enablejsapi=1&playsinline=1&rel=0&hl=fr` : '',
    currentTime,
    duration,
    isPlaying,
    title,
    author,
    error,
    togglePlay: () => command(clock.current.playing ? 'pauseVideo' : 'playVideo'),
    seek: (sec: number) => {
      command('seekTo', [sec, true]);
      setCurrentTime(sec);
    },
  };
}
