const NOTE_NAMES = ['Do', 'Do#', 'Ré', 'Ré#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatFreq(hz: number): string {
  if (hz >= 1000) {
    const val = hz / 1000;
    return `${val >= 10 ? val.toFixed(0) : val.toFixed(1)} kHz`;
  }
  return `${Math.round(hz)} Hz`;
}

export function formatDb(db: number): string {
  if (Math.abs(db) < 0.05) return '0 dB';
  return `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToLabel(midi: number): string {
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${note}${octave}`;
}

export function parseTrackFilename(filename: string): { title: string; artist: string; format: string } {
  const dotIdx = filename.lastIndexOf('.');
  const ext = dotIdx > 0 ? filename.slice(dotIdx + 1).toUpperCase() : 'AUDIO';
  const base = (dotIdx > 0 ? filename.slice(0, dotIdx) : filename)
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const sepIdx = base.indexOf(' - ');
  if (sepIdx > 0) {
    return {
      artist: base.slice(0, sepIdx).trim(),
      title: base.slice(sepIdx + 3).trim(),
      format: ext,
    };
  }

  return {
    title: base || 'Piste sans titre',
    artist: 'Fichier local',
    format: ext,
  };
}

export function logScaleToFreq(normalized: number, minFreq = 60, maxFreq = 18000): number {
  const clamped = Math.max(0, Math.min(1, normalized));
  return minFreq * Math.pow(maxFreq / minFreq, clamped);
}

export function freqToLogScale(freq: number, minFreq = 60, maxFreq = 18000): number {
  const clamped = Math.max(minFreq, Math.min(maxFreq, freq));
  return Math.log(clamped / minFreq) / Math.log(maxFreq / minFreq);
}
