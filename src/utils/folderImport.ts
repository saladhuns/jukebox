export interface DiscoveredAudioFile {
  file: File;
  relativePath: string;
}

const AUDIO_EXT_REGEX = /\.(mp3|wav|ogg|flac|m4a|aac|opus|webm)$/i;

export function isSupportedAudioFile(file: File): boolean {
  if (file.type && file.type.startsWith('audio/')) return true;
  return AUDIO_EXT_REGEX.test(file.name);
}

interface WebkitFileSystemEntry {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  fullPath: string;
  file?: (success: (f: File) => void, error?: (err: unknown) => void) => void;
  createReader?: () => {
    readEntries: (
      success: (entries: WebkitFileSystemEntry[]) => void,
      error?: (err: unknown) => void
    ) => void;
  };
}

function readAllDirectoryEntries(entry: WebkitFileSystemEntry): Promise<WebkitFileSystemEntry[]> {
  return new Promise((resolve) => {
    const reader = entry.createReader?.();
    if (!reader) {
      resolve([]);
      return;
    }

    const allEntries: WebkitFileSystemEntry[] = [];

    // Chromium caps readEntries() at 100 items per call — loop until empty.
    const readBatch = () => {
      reader.readEntries(
        (batch) => {
          if (!batch || batch.length === 0) {
            resolve(allEntries);
          } else {
            allEntries.push(...batch);
            readBatch();
          }
        },
        () => resolve(allEntries)
      );
    };

    readBatch();
  });
}

function entryToFile(entry: WebkitFileSystemEntry): Promise<File | null> {
  return new Promise((resolve) => {
    if (!entry.file) {
      resolve(null);
      return;
    }
    entry.file(
      (file) => resolve(file),
      () => resolve(null)
    );
  });
}

async function traverseEntry(
  entry: WebkitFileSystemEntry,
  out: DiscoveredAudioFile[]
): Promise<void> {
  if (entry.isFile) {
    const file = await entryToFile(entry);
    if (file && isSupportedAudioFile(file)) {
      const cleanPath = entry.fullPath.startsWith('/') ? entry.fullPath.slice(1) : entry.fullPath;
      out.push({ file, relativePath: cleanPath || file.name });
    }
    return;
  }

  if (entry.isDirectory) {
    const children = await readAllDirectoryEntries(entry);
    for (const child of children) {
      await traverseEntry(child, out);
    }
  }
}

export async function collectAudioFilesFromDrop(
  dataTransfer: DataTransfer
): Promise<DiscoveredAudioFile[]> {
  const items = Array.from(dataTransfer.items ?? []);
  const entries: WebkitFileSystemEntry[] = [];
  for (const item of items) {
    const entry =
      typeof item.webkitGetAsEntry === 'function'
        ? (item.webkitGetAsEntry() as unknown as WebkitFileSystemEntry | null)
        : null;
    if (entry) entries.push(entry);
  }

  if (entries.length > 0) {
    const discovered: DiscoveredAudioFile[] = [];
    for (const entry of entries) {
      await traverseEntry(entry, discovered);
    }
    return sortDiscoveredFiles(discovered);
  }

  // Fallback when webkitGetAsEntry is unavailable
  const fallback = Array.from(dataTransfer.files ?? [])
    .filter(isSupportedAudioFile)
    .map((file) => ({
      file,
      relativePath:
        (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
    }));

  return sortDiscoveredFiles(fallback);
}

export function collectAudioFilesFromInput(fileList: FileList | File[]): DiscoveredAudioFile[] {
  const discovered = Array.from(fileList)
    .filter(isSupportedAudioFile)
    .map((file) => ({
      file,
      relativePath:
        (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
    }));

  return sortDiscoveredFiles(discovered);
}

export function sortDiscoveredFiles(files: DiscoveredAudioFile[]): DiscoveredAudioFile[] {
  return [...files].sort((a, b) =>
    a.relativePath.localeCompare(b.relativePath, 'fr', { numeric: true, sensitivity: 'base' })
  );
}

export function extractFolderFromPath(relativePath: string): string {
  const parts = relativePath.split('/').filter(Boolean);
  if (parts.length <= 1) return 'Fichiers importés';
  // Use the immediate parent folder name, or keep short path for nested albums
  if (parts.length === 2) return parts[0];
  return parts.slice(0, -1).join(' / ');
}

export function probeAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    let settled = false;

    const finish = (duration: number) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      audio.removeEventListener('loadedmetadata', onLoaded);
      audio.removeEventListener('error', onError);
      audio.src = '';
      audio.load();
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(duration) && duration > 0 ? duration : 0);
    };

    const onLoaded = () => finish(audio.duration);
    const onError = () => finish(0);
    const timer = window.setTimeout(() => finish(0), 4000);

    audio.preload = 'metadata';
    audio.addEventListener('loadedmetadata', onLoaded);
    audio.addEventListener('error', onError);
    audio.src = url;
  });
}

export function makePlaceholderWaveform(seed: string, bars = 96): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const out: number[] = [];
  for (let i = 0; i < bars; i++) {
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
    const r = ((hash >>> 0) % 1000) / 1000;
    const envelope = Math.sin((i / bars) * Math.PI) * 0.45 + 0.55;
    out.push(Math.max(0.14, Math.min(0.92, (0.28 + r * 0.68) * envelope)));
  }
  return out;
}
