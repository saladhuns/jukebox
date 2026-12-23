import type { KaraokeLyrics, LyricLine, LyricWord, Track } from '../types/audio';

const STORAGE_PREFIX = 'sonore_karaoke_lyrics_v1::';

export function buildTrackLyricsKey(track: Track): string {
  if (track.source === 'local' && track.relativePath) {
    return `${track.relativePath}::${track.sizeBytes ?? 0}`;
  }
  return `${track.id}::${track.title}::${track.artist}`;
}

export function loadSavedLyrics(trackKey: string): KaraokeLyrics | null {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + trackKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as KaraokeLyrics;
    if (!parsed || !Array.isArray(parsed.lines) || parsed.lines.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLyrics(lyrics: KaraokeLyrics): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + lyrics.trackKey, JSON.stringify(lyrics));
  } catch {
    // ignore storage quota errors
  }
}

export function deleteSavedLyrics(trackKey: string): void {
  try {
    localStorage.removeItem(STORAGE_PREFIX + trackKey);
  } catch {
    // ignore
  }
}

function parseTimestamp(str: string): number {
  const m = str.match(/(\d{1,2}):(\d{2})(?:[.,:](\d{1,3}))?/);
  if (!m) return 0;
  const mins = parseInt(m[1], 10);
  const secs = parseInt(m[2], 10);
  const fracRaw = m[3] ?? '0';
  const frac = parseInt(fracRaw, 10) / Math.pow(10, fracRaw.length);
  return mins * 60 + secs + frac;
}

/**
 * Distributes words smoothly across [start, end] weighted by phonetic/character length
 * so every sung word highlights naturally even when a source only gives line timestamps.
 */
export function interpolateWordsForLine(text: string, start: number, end: number): LyricWord[] {
  const tokens = text
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return [];

  const safeStart = Math.max(0, start);
  const safeEnd = Math.max(safeStart + Math.max(0.6, tokens.length * 0.28), end);
  const totalDur = safeEnd - safeStart;

  const weights = tokens.map((w) => {
    const cleaned = w.replace(/[^\p{L}\p{N}]/gu, '');
    return Math.max(1.2, cleaned.length + (/[.,;!?…]$/.test(w) ? 1.4 : 0));
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  let cursor = safeStart;
  return tokens.map((tok, i) => {
    const dur = (weights[i] / totalWeight) * totalDur;
    const wStart = cursor;
    const wEnd = i === tokens.length - 1 ? safeEnd : cursor + dur;
    cursor = wEnd;
    return {
      text: tok,
      start: Number(wStart.toFixed(3)),
      end: Number(wEnd.toFixed(3)),
    };
  });
}

/**
 * Normalizes raw line/word arrays so timestamps never overlap backwards and every line has words.
 */
export function normalizeLyricLines(
  rawLines: Array<{ start: number; end?: number; text: string; words?: LyricWord[] }>,
  durationSec = 180
): LyricLine[] {
  const cleaned = rawLines
    .map((l) => ({
      start: Math.max(0, Number.isFinite(l.start) ? l.start : 0),
      end: l.end !== undefined && Number.isFinite(l.end) ? Math.max(0, l.end) : undefined,
      text: (l.text ?? '').trim(),
      words: Array.isArray(l.words) ? l.words.filter((w) => w && w.text.trim()) : undefined,
    }))
    .filter((l) => l.text.length > 0)
    .sort((a, b) => a.start - b.start);

  return cleaned.map((line, i) => {
    const nextStart = cleaned[i + 1]?.start;
    const fallbackEnd =
      nextStart !== undefined && nextStart > line.start
        ? Math.min(nextStart, line.start + 8)
        : Math.max(line.start + 3.2, Math.min(durationSec > 0 ? durationSec : line.start + 4, line.start + 5));
    const end =
      line.end !== undefined && line.end > line.start + 0.15
        ? nextStart !== undefined && nextStart > line.start + 0.2
          ? Math.min(line.end, nextStart)
          : line.end
        : fallbackEnd;

    let words: LyricWord[];
    if (line.words && line.words.length > 0) {
      words = line.words.map((w, wi) => {
        const ws = Math.max(line.start, Number.isFinite(w.start) ? w.start : line.start);
        const nextWs = line.words![wi + 1]?.start;
        const rawWe = Number.isFinite(w.end) && w.end > ws + 0.05 ? w.end : nextWs ?? end;
        const we = Math.max(ws + 0.06, Math.min(end, rawWe));
        return {
          text: w.text.trim(),
          start: Number(ws.toFixed(3)),
          end: Number(we.toFixed(3)),
        };
      });
    } else {
      words = interpolateWordsForLine(line.text, line.start, end);
    }

    return {
      start: Number(line.start.toFixed(3)),
      end: Number(end.toFixed(3)),
      text: line.text,
      words,
    };
  });
}

/**
 * Parses standard LRC, enhanced word-level Karaoke LRC (<mm:ss.xx>word), or plain text lyrics.
 */
export function parseLyricsText(
  rawText: string,
  trackKey: string,
  durationSec: number,
  preferredSource: 'lrc' | 'id3' | 'manual' = 'lrc'
): KaraokeLyrics | null {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return null;

  const rawRows = normalized.split('\n');
  let globalOffsetSec = 0;
  const parsedTimed: Array<{ start: number; text: string; words?: LyricWord[] }> = [];
  const plainLines: string[] = [];

  for (const row of rawRows) {
    const trimmed = row.trim();
    if (!trimmed) continue;

    // Metadata tags like [ti:...], [ar:...], [offset:500]
    const offsetMatch = trimmed.match(/^\[offset:\s*([+-]?\d+)\s*\]$/i);
    if (offsetMatch) {
      globalOffsetSec = parseInt(offsetMatch[1], 10) / 1000;
      continue;
    }
    if (/^\[(ti|ar|al|by|re|ve|length|id):.*\]$/i.test(trimmed)) {
      continue;
    }

    // One or more leading [mm:ss.xx] timestamps
    const timeTagRegex = /\[(\d{1,2}:\d{2}(?:[.,:]\d{1,3})?)\]/g;
    const matches = [...trimmed.matchAll(timeTagRegex)];
    if (matches.length > 0) {
      const content = trimmed.replace(timeTagRegex, '').trim();
      if (!content) continue;

      // Check for enhanced word-level tags <mm:ss.xx>
      const wordTagRegex = /<(\d{1,2}:\d{2}(?:[.,:]\d{1,3})?)>\s*([^<]+)/g;
      const wordMatches = [...content.matchAll(wordTagRegex)];

      for (const m of matches) {
        const lineStart = parseTimestamp(m[1]);
        if (wordMatches.length > 0) {
          const words: LyricWord[] = [];
          for (let wi = 0; wi < wordMatches.length; wi++) {
            const ws = parseTimestamp(wordMatches[wi][1]);
            const nextWs = wordMatches[wi + 1] ? parseTimestamp(wordMatches[wi + 1][1]) : ws + 0.55;
            const wText = wordMatches[wi][2].trim();
            if (!wText) continue;
            // A single enhanced block might hold multiple space-separated words
            const split = wText.split(/\s+/).filter(Boolean);
            if (split.length === 1) {
              words.push({ text: split[0], start: ws, end: Math.max(ws + 0.08, nextWs) });
            } else {
              words.push(...interpolateWordsForLine(wText, ws, Math.max(ws + 0.3, nextWs)));
            }
          }
          const plainContent = words.map((w) => w.text).join(' ');
          parsedTimed.push({ start: lineStart, text: plainContent, words });
        } else {
          parsedTimed.push({ start: lineStart, text: content });
        }
      }
    } else {
      plainLines.push(trimmed);
    }
  }

  let lines: LyricLine[];
  let source: KaraokeLyrics['source'] = preferredSource;

  if (parsedTimed.length > 0) {
    lines = normalizeLyricLines(parsedTimed, durationSec);
  } else if (plainLines.length > 0) {
    // Plain text: distribute across track duration (leaving small intro/outro margins)
    const usableDur = durationSec > 10 ? durationSec * 0.9 : Math.max(12, plainLines.length * 3.5);
    const introOffset = durationSec > 15 ? Math.min(8, durationSec * 0.05) : 0.5;
    const step = usableDur / plainLines.length;
    lines = normalizeLyricLines(
      plainLines.map((text, idx) => ({
        start: introOffset + idx * step,
        end: introOffset + (idx + 1) * step - 0.15,
        text,
      })),
      durationSec
    );
    if (preferredSource === 'lrc') source = 'manual';
  } else {
    return null;
  }

  return {
    trackKey,
    source,
    offsetSec: globalOffsetSec,
    lines,
  };
}

function formatLrcTimestamp(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const whole = Math.floor(rem);
  const cs = Math.floor((rem - whole) * 100);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function serializeToEnhancedLrc(lyrics: KaraokeLyrics, title?: string, artist?: string): string {
  const header: string[] = [];
  if (title) header.push(`[ti:${title}]`);
  if (artist) header.push(`[ar:${artist}]`);
  if (Math.abs(lyrics.offsetSec) > 0.01) {
    header.push(`[offset:${Math.round(lyrics.offsetSec * 1000)}]`);
  }
  const body = lyrics.lines.map((line) => {
    const startTag = `[${formatLrcTimestamp(line.start)}]`;
    if (line.words && line.words.length > 0) {
      const enhanced = line.words
        .map((w) => `<${formatLrcTimestamp(w.start)}>${w.text}`)
        .join(' ');
      return `${startTag}${enhanced}`;
    }
    return `${startTag}${line.text}`;
  });
  return [...header, ...body].join('\n');
}

export interface ActiveLyricPosition {
  lineIndex: number; // -1 if before first line
  wordIndex: number; // -1 if no active word
  wordProgress: number; // 0..1 fill ratio inside active word
  effectiveTime: number;
}

export function findActiveLyricPosition(
  lyrics: KaraokeLyrics | null,
  currentTimeSec: number
): ActiveLyricPosition {
  if (!lyrics || lyrics.lines.length === 0) {
    return { lineIndex: -1, wordIndex: -1, wordProgress: 0, effectiveTime: currentTimeSec };
  }

  const t = currentTimeSec + (lyrics.offsetSec || 0);
  const lines = lyrics.lines;

  let lineIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    if (t >= lines[i].start - 0.12) {
      lineIndex = i;
    } else {
      break;
    }
  }

  if (lineIndex < 0) {
    return { lineIndex: -1, wordIndex: -1, wordProgress: 0, effectiveTime: t };
  }

  const activeLine = lines[lineIndex];
  const words = activeLine.words;
  let wordIndex = -1;
  let wordProgress = 0;

  for (let wi = 0; wi < words.length; wi++) {
    const w = words[wi];
    if (t >= w.start && t <= w.end) {
      wordIndex = wi;
      wordProgress = Math.max(0, Math.min(1, (t - w.start) / Math.max(0.05, w.end - w.start)));
      break;
    }
    if (t > w.end) {
      wordIndex = wi;
      wordProgress = 1;
    } else {
      break;
    }
  }

  return { lineIndex, wordIndex, wordProgress, effectiveTime: t };
}
