import { useEffect, useRef, useState } from 'react';
import { Disc3, FolderOpen, Plus, X } from 'lucide-react';
import type { EncodeFormat, EncodeSource } from '../types/desktop';
import type { DiscoveredAudioFile } from '../utils/folderImport';

const FORMAT_OPTIONS: { id: EncodeFormat; label: string }[] = [
  { id: 'mp3', label: 'MP3 320 kb/s' },
  { id: 'aac', label: 'AAC 256 kb/s' },
  { id: 'alac', label: 'Apple Lossless (sans perte)' },
  { id: 'flac', label: 'FLAC (sans perte)' },
];

const MIME: Record<EncodeFormat, string> = {
  mp3: 'audio/mpeg',
  aac: 'audio/mp4',
  alac: 'audio/mp4',
  flac: 'audio/flac',
};

const BTN =
  'inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap bg-[#23232A] hover:bg-[#2C2C35] text-[#F4F4F0] disabled:opacity-50';

type Job = EncodeSource & { state: 'waiting' | 'running' | 'done' | 'error'; info: string };

interface EncoderPanelProps {
  onImport: (files: DiscoveredAudioFile[]) => void;
}

export function EncoderPanel({ onImport }: EncoderPanelProps) {
  const encoder = window.sonoreDesktop?.encoder;
  const [jobs, setJobs] = useState<Job[]>([]);
  const [format, setFormat] = useState<EncodeFormat>('mp3');
  const [ready, setReady] = useState(true);
  const [outputDir, setOutputDir] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const stopRef = useRef(false);

  const patch = (id: string, change: Partial<Job>) =>
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...change } : j)));

  useEffect(() => {
    if (!encoder) return;
    void encoder.info().then((i) => {
      setReady(i.ready);
      setOutputDir(i.outputDir);
    });
    return encoder.onProgress(({ id, value }) => patch(id, { info: `${Math.round(value * 100)} %` }));
  }, [encoder]);

  if (!encoder) {
    return (
      <p className="rounded-xl bg-[#18181B] border border-[#2B2B33] p-6 text-sm text-[#9B9BA4]">
        L’encodage des CD et des fichiers est disponible dans l’application Mac.
      </p>
    );
  }

  const add = async (load: () => Promise<EncodeSource[]>, emptyMessage: string | null) => {
    setNotice(null);
    const found = await load();
    if (found.length === 0) setNotice(emptyMessage);
    setJobs((prev) => [...prev, ...found.map((s): Job => ({ ...s, state: 'waiting', info: 'En attente' }))]);
  };

  const start = async () => {
    stopRef.current = false;
    setBusy(true);
    setNotice(null);
    const imported: DiscoveredAudioFile[] = [];
    let failed = 0;
    for (const job of jobs.filter((j) => j.state !== 'done')) {
      if (stopRef.current) break;
      patch(job.id, { state: 'running', info: '0 %' });
      const res = await encoder.run({ id: job.id, format });
      if (res.cancelled) {
        patch(job.id, { state: 'waiting', info: 'Annulé' });
      } else if (res.error || !res.bytes || !res.name) {
        failed++;
        patch(job.id, { state: 'error', info: res.error ?? 'Échec' });
      } else {
        patch(job.id, { state: 'done', info: 'Terminé' });
        const file = new File([res.bytes], res.name, { type: MIME[format] });
        imported.push({ file, relativePath: res.folder ? `${res.folder}/${res.name}` : res.name });
      }
    }
    if (imported.length > 0) onImport(imported);
    setNotice(
      `${imported.length} fichier(s) encodé(s) et ajouté(s) à la bibliothèque${failed ? `, ${failed} échec(s)` : ''}.`
    );
    setBusy(false);
  };

  const pending = jobs.filter((j) => j.state !== 'done').length;

  return (
    <section className="rounded-xl bg-[#18181B] border border-[#2B2B33] p-5 sm:p-6 space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-[#F4F4F0]">Encodeur</h2>
        <p className="text-xs text-[#9B9BA4] mt-1">
          Convertit vos CD audio, fichiers audio et vidéos. Les originaux ne sont jamais modifiés.
        </p>
      </div>

      {!ready && (
        <p className="rounded-lg bg-[#2A1B1B] border border-[#5A2D2D] px-4 py-2.5 text-xs text-[#F28B82]">
          L’outil ffmpeg est introuvable. Installez-le avec « brew install ffmpeg », puis relancez Sonore.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={BTN}
          disabled={busy}
          onClick={() => void add(encoder.cds, 'Aucun CD audio détecté. Insérez-le, attendez qu’il apparaisse dans le Finder, puis réessayez.')}
        >
          <Disc3 className="w-3.5 h-3.5 text-[#E59A3D]" /> Lire un CD audio
        </button>
        <button type="button" className={BTN} disabled={busy} onClick={() => void add(encoder.pick, null)}>
          <Plus className="w-3.5 h-3.5 text-[#E59A3D]" /> Ajouter des fichiers
        </button>
        <select
          value={format}
          disabled={busy}
          aria-label="Format de sortie"
          onChange={(e) => setFormat(e.target.value as EncodeFormat)}
          className="rounded-lg bg-[#111113] border border-[#3A3A44] px-3 py-2 text-xs text-[#F4F4F0]"
        >
          {FORMAT_OPTIONS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
        {busy ? (
          <button
            type="button"
            className={BTN}
            onClick={() => {
              stopRef.current = true;
              void encoder.cancel();
            }}
          >
            <X className="w-3.5 h-3.5" /> Arrêter
          </button>
        ) : (
          <button
            type="button"
            disabled={!ready || pending === 0}
            onClick={() => void start()}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] cursor-pointer disabled:opacity-50"
          >
            Encoder{pending > 0 ? ` (${pending})` : ''}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-[#9B9BA4]">
        <span className="break-all">Enregistrement dans : {outputDir}</span>
        <button
          type="button"
          className={BTN}
          disabled={busy}
          onClick={() => void encoder.chooseOutput().then(setOutputDir)}
        >
          Changer
        </button>
        <button type="button" className={BTN} onClick={() => void encoder.reveal()}>
          <FolderOpen className="w-3.5 h-3.5" /> Ouvrir
        </button>
      </div>

      {notice && <p className="text-xs text-[#F7DFBA]">{notice}</p>}

      {jobs.length > 0 && (
        <>
          <ul className="divide-y divide-[#26262C] rounded-lg border border-[#26262C]">
            {jobs.map((j) => (
              <li key={j.id} className="flex items-center justify-between gap-4 px-4 py-2.5 text-xs">
                <span className="truncate text-[#F4F4F0]">
                  {j.album && <span className="text-[#9B9BA4]">{j.album} · </span>}
                  {j.name}
                </span>
                <span
                  className={`shrink-0 ${j.state === 'error' ? 'text-[#F28B82]' : j.state === 'running' ? 'text-[#E59A3D]' : 'text-[#9B9BA4]'}`}
                >
                  {j.info}
                </span>
              </li>
            ))}
          </ul>
          <button type="button" className={BTN} disabled={busy} onClick={() => setJobs([])}>
            Vider la liste
          </button>
        </>
      )}
    </section>
  );
}
