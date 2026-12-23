import type { KaraokeLyrics } from '../types/audio';

/** Uses the native bridge in the Mac app and the web server everywhere else. */
export async function requestKaraoke(
  kind: 'transcribe' | 'translate',
  body: unknown,
  fallbackError: string
): Promise<Record<string, unknown>> {
  if (window.sonoreDesktop) {
    const res = await window.sonoreDesktop.karaoke(kind, body);
    if (res.error || !res.data) throw new Error(res.error || fallbackError);
    return res.data;
  }
  const resp = await fetch(`/api/karaoke/${kind}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data?.error || fallbackError);
  return data;
}

export async function translateLyrics(
  lyrics: KaraokeLyrics,
  title: string,
  artist: string
): Promise<KaraokeLyrics> {
  const data = await requestKaraoke(
    'translate',
    { lines: lyrics.lines.map((l) => l.text), title, artist },
    'Impossible de traduire les paroles en français.'
  );
  const translations = Array.isArray(data.translations) ? data.translations : [];
  return {
    ...lyrics,
    translationLang: 'fr',
    language:
      lyrics.language ||
      (typeof data.detectedLanguage === 'string' ? data.detectedLanguage : undefined),
    lines: lyrics.lines.map((line, i) => ({
      ...line,
      translation: typeof translations[i] === 'string' ? translations[i] : line.translation,
    })),
  };
}
