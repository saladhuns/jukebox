import { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';

const BTN =
  'px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap bg-[#23232A] hover:bg-[#2C2C35] text-[#F4F4F0]';

export function GeminiKeyPanel() {
  const desktop = window.sonoreDesktop;
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void desktop?.key.status().then(setHasKey);
  }, [desktop]);

  if (!desktop || hasKey === null) return null;

  if (hasKey) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#18181B] border border-[#2B2B33] px-4 py-3 text-xs text-[#9B9BA4]">
        <span>Clé Gemini enregistrée. L’audio du morceau est envoyé à Google lors d’une transcription.</span>
        <button
          type="button"
          className={BTN}
          onClick={() => void desktop.key.remove().then(() => setHasKey(false))}
        >
          Supprimer la clé
        </button>
      </div>
    );
  }

  return (
    <form
      className="rounded-xl bg-[#211C15] border border-[#5C4529] p-4 space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const res = await desktop.key.save(value);
        setError(res.error ?? null);
        if (!res.error) {
          setValue('');
          setHasKey(true);
        }
      }}
    >
      <div className="flex items-start gap-3">
        <KeyRound className="w-4 h-4 mt-0.5 text-[#E59A3D] shrink-0" />
        <div className="text-xs text-[#F7DFBA] space-y-1">
          <p className="font-semibold">Ajoutez votre clé Gemini pour transcrire et traduire</p>
          <p>
            Elle est chiffrée sur ce Mac. L’audio et les paroles sont envoyés à Google ; selon votre
            compte, l’utilisation peut être limitée ou payante.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <input
          type="password"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-label="Clé API Gemini"
          placeholder="Collez votre clé ici"
          autoComplete="off"
          className="flex-1 min-w-56 rounded-lg bg-[#111113] border border-[#3A3A44] px-3 py-2 text-xs text-[#F4F4F0]"
        />
        <button
          type="submit"
          disabled={!value.trim()}
          className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] cursor-pointer disabled:opacity-50"
        >
          Enregistrer
        </button>
        <button type="button" className={BTN} onClick={() => void desktop.key.openPage()}>
          Obtenir une clé
        </button>
      </div>
      {error && <p className="text-xs text-[#F28B82]">{error}</p>}
    </form>
  );
}
