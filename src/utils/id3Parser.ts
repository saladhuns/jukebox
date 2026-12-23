export interface ParsedSyncedLyric {
  timeSec: number;
  text: string;
}

export interface ParsedId3Tags {
  title?: string;
  artist?: string;
  album?: string;
  year?: string;
  genre?: string;
  trackNumber?: string;
  bpm?: string;
  coverUrl?: string;
  hasEmbeddedCover: boolean;
  tagVersion?: string;
  lyricsText?: string;
  syncedLyrics?: ParsedSyncedLyric[];
}

const ID3V1_GENRES = [
  'Blues', 'Classic Rock', 'Country', 'Dance', 'Disco', 'Funk', 'Grunge', 'Hip-Hop', 'Jazz',
  'Metal', 'New Age', 'Oldies', 'Other', 'Pop', 'R&B', 'Rap', 'Reggae', 'Rock', 'Techno',
  'Industrial', 'Alternative', 'Ska', 'Death Metal', 'Pranks', 'Soundtrack', 'Euro-Techno',
  'Ambient', 'Trip-Hop', 'Vocal', 'Jazz+Funk', 'Fusion', 'Trance', 'Classical', 'Instrumental',
  'Acid', 'House', 'Game', 'Sound Clip', 'Gospel', 'Noise', 'AlternRock', 'Bass', 'Soul',
  'Punk', 'Space', 'Meditative', 'Instrumental Pop', 'Instrumental Rock', 'Ethnic', 'Gothic',
  'Darkwave', 'Techno-Industrial', 'Electronic', 'Pop-Folk', 'Eurodance', 'Dream',
  'Southern Rock', 'Comedy', 'Cult', 'Gangsta', 'Top 40', 'Christian Rap', 'Pop/Funk',
  'Jungle', 'Native American', 'Cabaret', 'New Wave', 'Psychadelic', 'Rave', 'Showtunes',
  'Trailer', 'Lo-Fi', 'Tribal', 'Acid Punk', 'Acid Jazz', 'Polka', 'Retro', 'Musical',
  'Rock & Roll', 'Hard Rock', 'Folk', 'Folk-Rock', 'National Folk', 'Swing', 'Fast Fusion',
  'Bebob', 'Latin', 'Revival', 'Celtic', 'Bluegrass', 'Avantgarde', 'Gothic Rock',
  'Progressive Rock', 'Psychedelic Rock', 'Symphonic Rock', 'Slow Rock', 'Big Band',
  'Chorus', 'Easy Listening', 'Acoustic', 'Humour', 'Speech', 'Chanson', 'Opera',
  'Chamber Music', 'Sonata', 'Symphony', 'Booty Bass', 'Primus', 'Porn Groove', 'Satire',
  'Slow Jam', 'Club', 'Tango', 'Samba', 'Folklore', 'Ballad', 'Power Ballad', 'Rhythmic Soul',
  'Freestyle', 'Duet', 'Punk Rock', 'Drum Solo', 'A capella', 'Euro-House', 'Dance Hall',
  'Goa', 'Drum & Bass', 'Club-House', 'Hardcore', 'Terror', 'Indie', 'BritPop', 'Negerpunk',
  'Polsk Punk', 'Beat', 'Christian Gangsta Rap', 'Heavy Metal', 'Black Metal', 'Crossover',
  'Contemporary Christian', 'Christian Rock', 'Merengue', 'Salsa', 'Thrash Metal', 'Anime',
  'Jpop', 'Synthpop',
];

function readSynchsafeInt(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] & 0x7f) << 21) |
    ((bytes[offset + 1] & 0x7f) << 14) |
    ((bytes[offset + 2] & 0x7f) << 7) |
    (bytes[offset + 3] & 0x7f)
  );
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  );
}

function readUint24BE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 16) | (bytes[offset + 1] << 8) | bytes[offset + 2];
}

function removeUnsync(data: Uint8Array): Uint8Array<ArrayBuffer> {
  const out: number[] = [];
  for (let i = 0; i < data.length; i++) {
    out.push(data[i]);
    if (data[i] === 0xff && i + 1 < data.length && data[i + 1] === 0x00) {
      i++;
    }
  }
  const ab = new ArrayBuffer(out.length);
  const view = new Uint8Array(ab);
  view.set(out);
  return view;
}

function decodeTextBytes(bytes: Uint8Array, encoding: number): string {
  if (bytes.length === 0) return '';
  try {
    let decoder: TextDecoder;
    let slice = bytes;

    if (encoding === 0) {
      decoder = new TextDecoder('iso-8859-1');
    } else if (encoding === 1) {
      // UTF-16 with BOM
      if (slice.length >= 2 && slice[0] === 0xfe && slice[1] === 0xff) {
        decoder = new TextDecoder('utf-16be');
        slice = slice.subarray(2);
      } else if (slice.length >= 2 && slice[0] === 0xff && slice[1] === 0xfe) {
        decoder = new TextDecoder('utf-16le');
        slice = slice.subarray(2);
      } else {
        decoder = new TextDecoder('utf-16le');
      }
    } else if (encoding === 2) {
      decoder = new TextDecoder('utf-16be');
    } else {
      decoder = new TextDecoder('utf-8');
    }

    return decoder
      .decode(slice)
      .replace(/\0+$/g, '')
      .replace(/\0+/g, ' / ')
      .trim();
  } catch {
    return '';
  }
}

function findTerminator(bytes: Uint8Array, start: number, encoding: number): number {
  const isUtf16 = encoding === 1 || encoding === 2;
  if (isUtf16) {
    for (let i = start; i + 1 < bytes.length; i += 2) {
      if (bytes[i] === 0 && bytes[i + 1] === 0) return i;
    }
    return bytes.length;
  }
  for (let i = start; i < bytes.length; i++) {
    if (bytes[i] === 0) return i;
  }
  return bytes.length;
}

function normalizeGenre(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim();
  const match = cleaned.match(/^\((\d+)\)(.*)$/);
  if (match) {
    const rest = match[2].trim();
    if (rest) return rest;
    const idx = parseInt(match[1], 10);
    if (idx >= 0 && idx < ID3V1_GENRES.length) return ID3V1_GENRES[idx];
  }
  return cleaned || undefined;
}

function normalizeYear(raw?: string): string | undefined {
  if (!raw) return undefined;
  const match = raw.match(/(\d{4})/);
  return match ? match[1] : raw.trim() || undefined;
}

function sniffImageMime(data: Uint8Array, declaredMime: string): string {
  const lower = declaredMime.trim().toLowerCase();
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    data.length >= 8 &&
    data[0] === 0x89 &&
    data[1] === 0x50 &&
    data[2] === 0x4e &&
    data[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    data.length >= 12 &&
    data[0] === 0x52 &&
    data[1] === 0x49 &&
    data[2] === 0x46 &&
    data[3] === 0x46 &&
    data[8] === 0x57 &&
    data[9] === 0x45 &&
    data[10] === 0x42 &&
    data[11] === 0x50
  ) {
    return 'image/webp';
  }
  if (data.length >= 4 && data[0] === 0x47 && data[1] === 0x49 && data[2] === 0x46) {
    return 'image/gif';
  }
  if (lower === 'jpg' || lower === 'image/jpg') return 'image/jpeg';
  if (lower === 'png') return 'image/png';
  if (lower.startsWith('image/')) return lower;
  return 'image/jpeg';
}

function parseApicFrame(payload: Uint8Array): string | undefined {
  if (payload.length < 4) return undefined;
  const encoding = payload[0];
  let idx = 1;

  // MIME type (always ISO-8859-1 null-terminated)
  let mimeEnd = idx;
  while (mimeEnd < payload.length && payload[mimeEnd] !== 0) mimeEnd++;
  const mimeRaw = decodeTextBytes(payload.subarray(idx, mimeEnd), 0);
  idx = mimeEnd + 1;
  if (idx >= payload.length) return undefined;

  // Picture type byte (0x03 = Front cover preferred, but accept any first picture)
  idx += 1;
  if (idx >= payload.length) return undefined;

  // Description (null-terminated in frame encoding)
  const descEnd = findTerminator(payload, idx, encoding);
  idx = descEnd + (encoding === 1 || encoding === 2 ? 2 : 1);
  if (idx >= payload.length) return undefined;

  const imgData = payload.subarray(idx);
  if (imgData.length < 64) return undefined;

  const mime = sniffImageMime(imgData, mimeRaw);
  const blobCopy = new Uint8Array(imgData.length);
  blobCopy.set(imgData);
  const blob = new Blob([blobCopy.buffer], { type: mime });
  return URL.createObjectURL(blob);
}

function parsePicFrameV22(payload: Uint8Array): string | undefined {
  if (payload.length < 6) return undefined;
  const encoding = payload[0];
  const imgFormat = decodeTextBytes(payload.subarray(1, 4), 0);
  let idx = 5; // skip 1 byte picture type

  const descEnd = findTerminator(payload, idx, encoding);
  idx = descEnd + (encoding === 1 || encoding === 2 ? 2 : 1);
  if (idx >= payload.length) return undefined;

  const imgData = payload.subarray(idx);
  if (imgData.length < 64) return undefined;

  const mime = sniffImageMime(imgData, imgFormat);
  const blobCopy = new Uint8Array(imgData.length);
  blobCopy.set(imgData);
  const blob = new Blob([blobCopy.buffer], { type: mime });
  return URL.createObjectURL(blob);
}

function parseUsltFrame(payload: Uint8Array): string | undefined {
  if (payload.length < 5) return undefined;
  const encoding = payload[0];
  let idx = 4; // skip encoding (1) + language (3)
  const descEnd = findTerminator(payload, idx, encoding);
  idx = descEnd + (encoding === 1 || encoding === 2 ? 2 : 1);
  if (idx >= payload.length) return undefined;
  const text = decodeTextBytes(payload.subarray(idx), encoding).trim();
  return text.length > 0 ? text : undefined;
}

function parseSyltFrame(payload: Uint8Array): ParsedSyncedLyric[] | undefined {
  if (payload.length < 8) return undefined;
  const encoding = payload[0];
  // 3 bytes language, 1 byte timestamp format (2 = ms), 1 byte content type
  const timeFormat = payload[4];
  if (timeFormat !== 2) return undefined; // only handle ms timestamps cleanly
  let idx = 6;
  const descEnd = findTerminator(payload, idx, encoding);
  idx = descEnd + (encoding === 1 || encoding === 2 ? 2 : 1);

  const termLen = encoding === 1 || encoding === 2 ? 2 : 1;
  const entries: ParsedSyncedLyric[] = [];
  while (idx + termLen + 4 <= payload.length) {
    const end = findTerminator(payload, idx, encoding);
    const text = decodeTextBytes(payload.subarray(idx, end), encoding).trim();
    idx = end + termLen;
    if (idx + 4 > payload.length) break;
    const ms = readUint32BE(payload, idx);
    idx += 4;
    if (text) {
      entries.push({ timeSec: ms / 1000, text });
    }
  }
  return entries.length > 0 ? entries : undefined;
}

function assignTextFrame(result: ParsedId3Tags, id: string, text: string) {
  if (!text) return;
  switch (id) {
    case 'TIT2':
    case 'TT2':
      if (!result.title) result.title = text;
      break;
    case 'TPE1':
    case 'TP1':
      if (!result.artist) result.artist = text;
      break;
    case 'TALB':
    case 'TAL':
      if (!result.album) result.album = text;
      break;
    case 'TYER':
    case 'TDRC':
    case 'TYE':
      if (!result.year) result.year = normalizeYear(text);
      break;
    case 'TCON':
    case 'TCO':
      if (!result.genre) result.genre = normalizeGenre(text);
      break;
    case 'TRCK':
    case 'TRK':
      if (!result.trackNumber) result.trackNumber = text;
      break;
    case 'TBPM':
    case 'TBP':
      if (!result.bpm) result.bpm = text.replace(/[^\d.]/g, '') || undefined;
      break;
  }
}

async function parseId3v1(file: File): Promise<ParsedId3Tags | null> {
  if (file.size < 128) return null;
  const tail = new Uint8Array(await file.slice(file.size - 128, file.size).arrayBuffer());
  if (tail[0] !== 0x54 || tail[1] !== 0x41 || tail[2] !== 0x47) return null; // "TAG"

  const readLatin = (start: number, end: number) =>
    decodeTextBytes(tail.subarray(start, end), 0).trim() || undefined;

  const title = readLatin(3, 33);
  const artist = readLatin(33, 63);
  const album = readLatin(63, 93);
  const year = normalizeYear(readLatin(93, 97));
  const genreByte = tail[127];
  const genre = genreByte < ID3V1_GENRES.length ? ID3V1_GENRES[genreByte] : undefined;

  let trackNumber: string | undefined;
  if (tail[125] === 0 && tail[126] > 0) {
    trackNumber = String(tail[126]);
  }

  if (!title && !artist && !album) return null;

  return {
    title,
    artist,
    album,
    year,
    genre,
    trackNumber,
    hasEmbeddedCover: false,
    tagVersion: 'ID3v1',
  };
}

export async function readId3Tags(file: File): Promise<ParsedId3Tags> {
  const empty: ParsedId3Tags = { hasEmbeddedCover: false };
  if (file.size < 16) return empty;

  try {
    const header = new Uint8Array(await file.slice(0, 10).arrayBuffer());
    const hasId3v2 = header[0] === 0x49 && header[1] === 0x44 && header[2] === 0x33; // "ID3"

    if (!hasId3v2) {
      return (await parseId3v1(file)) ?? empty;
    }

    const major = header[3];
    const flags = header[5];
    const tagSize = readSynchsafeInt(header, 6);
    if (tagSize <= 0 || major < 2 || major > 4) {
      return (await parseId3v1(file)) ?? empty;
    }

    // Cap single tag block read to 12 MB to stay safe on corrupted/huge covers
    const bytesToRead = Math.min(tagSize, file.size - 10, 12 * 1024 * 1024);
    let body = new Uint8Array(await file.slice(10, 10 + bytesToRead).arrayBuffer());

    // Global unsynchronisation for v2.2 / v2.3
    const globalUnsync = (flags & 0x80) !== 0;
    if (globalUnsync && major < 4) {
      body = new Uint8Array(removeUnsync(body));
    }

    let offset = 0;

    // Skip extended header in v2.3 / v2.4
    if ((flags & 0x40) !== 0 && major >= 3 && body.length > 4) {
      const extSize = major === 4 ? readSynchsafeInt(body, 0) : readUint32BE(body, 0) + 4;
      if (extSize > 0 && extSize < body.length) {
        offset = extSize;
      }
    }

    const result: ParsedId3Tags = {
      hasEmbeddedCover: false,
      tagVersion: `ID3v2.${major}`,
    };

    let coverTypePriority = 999;

    if (major === 2) {
      // ID3v2.2: 3-char ID + 3-byte size
      while (offset + 6 <= body.length) {
        const frameId = String.fromCharCode(body[offset], body[offset + 1], body[offset + 2]);
        if (!/^[A-Z0-9]{3}$/.test(frameId)) break;
        const size = readUint24BE(body, offset + 3);
        offset += 6;
        if (size <= 0 || offset + size > body.length) break;

        const payload = body.subarray(offset, offset + size);
        offset += size;

        if (frameId === 'PIC' && !result.coverUrl) {
          const url = parsePicFrameV22(payload);
          if (url) {
            result.coverUrl = url;
            result.hasEmbeddedCover = true;
          }
        } else if (frameId.startsWith('T') && payload.length > 1) {
          const text = decodeTextBytes(payload.subarray(1), payload[0]);
          assignTextFrame(result, frameId, text);
        }
      }
    } else {
      // ID3v2.3 / ID3v2.4: 4-char ID + 4-byte size + 2-byte flags
      while (offset + 10 <= body.length) {
        const frameId = String.fromCharCode(
          body[offset],
          body[offset + 1],
          body[offset + 2],
          body[offset + 3]
        );
        if (!/^[A-Z0-9]{4}$/.test(frameId)) break;
        const size =
          major === 4 ? readSynchsafeInt(body, offset + 4) : readUint32BE(body, offset + 4);
        const frameFlags2 = body[offset + 9];
        offset += 10;
        if (size <= 0 || offset + size > body.length) break;

        let payload = body.subarray(offset, offset + size);
        offset += size;

        // Per-frame unsynchronisation flag in ID3v2.4
        if (major === 4 && ((frameFlags2 & 0x02) !== 0 || globalUnsync)) {
          payload = removeUnsync(payload);
        }

        if (frameId === 'APIC' && payload.length > 4) {
          // Prefer Front Cover (type 3) when multiple pictures exist
          let mimeEnd = 1;
          while (mimeEnd < payload.length && payload[mimeEnd] !== 0) mimeEnd++;
          const picType = mimeEnd + 1 < payload.length ? payload[mimeEnd + 1] : 0;
          const priority = picType === 3 ? 0 : picType === 0 ? 2 : 1;

          if (!result.coverUrl || priority < coverTypePriority) {
            const url = parseApicFrame(payload);
            if (url) {
              if (result.coverUrl) URL.revokeObjectURL(result.coverUrl);
              result.coverUrl = url;
              result.hasEmbeddedCover = true;
              coverTypePriority = priority;
            }
          }
        } else if (frameId === 'SYLT' && !result.syncedLyrics) {
          const parsedSylt = parseSyltFrame(payload);
          if (parsedSylt) result.syncedLyrics = parsedSylt;
        } else if (frameId === 'USLT' && !result.lyricsText) {
          const parsedUslt = parseUsltFrame(payload);
          if (parsedUslt) result.lyricsText = parsedUslt;
        } else if (frameId.startsWith('T') && payload.length > 1) {
          const text = decodeTextBytes(payload.subarray(1), payload[0]);
          assignTextFrame(result, frameId, text);
        }
      }
    }

    // Fill any missing text fields from ID3v1 if present
    if (!result.title || !result.artist || !result.album) {
      const v1 = await parseId3v1(file);
      if (v1) {
        result.title = result.title || v1.title;
        result.artist = result.artist || v1.artist;
        result.album = result.album || v1.album;
        result.year = result.year || v1.year;
        result.genre = result.genre || v1.genre;
        result.trackNumber = result.trackNumber || v1.trackNumber;
      }
    }

    return result;
  } catch {
    return (await parseId3v1(file)) ?? empty;
  }
}
