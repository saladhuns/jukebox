export type EncodeFormat = 'mp3' | 'aac' | 'alac' | 'flac';

export interface EncodeSource {
  id: string;
  name: string;
  album: string;
}

export interface EncodeResult {
  name?: string;
  folder?: string;
  bytes?: Uint8Array<ArrayBuffer>;
  error?: string;
  cancelled?: boolean;
}

export interface SonoreDesktop {
  isElectron: boolean;
  platform: string;
  karaoke: (
    kind: 'transcribe' | 'translate',
    body: unknown
  ) => Promise<{ data?: Record<string, unknown>; error?: string }>;
  key: {
    status: () => Promise<boolean>;
    save: (key: string) => Promise<{ error?: string }>;
    remove: () => Promise<void>;
    openPage: () => Promise<void>;
  };
  encoder: {
    info: () => Promise<{ ready: boolean; outputDir: string }>;
    cds: () => Promise<EncodeSource[]>;
    pick: () => Promise<EncodeSource[]>;
    chooseOutput: () => Promise<string>;
    reveal: () => Promise<string>;
    run: (job: { id: string; format: EncodeFormat }) => Promise<EncodeResult>;
    cancel: () => Promise<void>;
    onProgress: (cb: (p: { id: string; value: number }) => void) => () => void;
  };
}
