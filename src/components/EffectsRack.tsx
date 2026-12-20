import { useState } from 'react';
import { Mic, MicOff, Plus, Power, RotateCcw, Trash2 } from 'lucide-react';
import { REVERB_SPACES, createDefaultFxState } from '../audio/presets';
import type {
  FilterMode,
  FxState,
  GlobalPreset,
  RackModuleId,
  VocoderWaveform,
} from '../types/audio';
import { formatDb, formatFreq, midiToLabel } from '../utils/format';
import { EqPanel } from './EqPanel';
import { FilterXYPad } from './FilterXYPad';

interface EffectsRackProps {
  fx: FxState;
  globalPresets: GlobalPreset[];
  activePresetId: string | null;
  micError: string | null;
  onChangeFx: (next: FxState) => void;
  onApplyPreset: (preset: GlobalPreset) => void;
  onSavePreset: (name: string) => void;
  onDeletePreset: (id: string) => void;
  onToggleMic: () => void;
  initialFocus?: RackModuleId;
}

const FILTER_TYPES: { id: FilterMode; label: string }[] = [
  { id: 'lowpass', label: 'Passe-bas' },
  { id: 'highpass', label: 'Passe-haut' },
  { id: 'bandpass', label: 'Passe-bande' },
  { id: 'notch', label: 'Coupe-bande' },
];

const VOCODER_WAVES: { id: VocoderWaveform; label: string }[] = [
  { id: 'sawtooth', label: 'Scie' },
  { id: 'square', label: 'Carrée' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'chord', label: 'Accord' },
];

const MODULE_TABS: { id: RackModuleId; label: string }[] = [
  { id: 'eq', label: 'Égaliseur' },
  { id: 'filter', label: 'Filtre' },
  { id: 'vocoder', label: 'Vocoder' },
  { id: 'reverb', label: 'Réverbération' },
  { id: 'delay', label: 'Écho' },
  { id: 'modulation', label: 'Modulation' },
  { id: 'lofi', label: 'Vinyle & Sat.' },
  { id: 'compressor', label: 'Compresseur' },
];

function BypassToggle({
  enabled,
  label,
  onToggle,
}: {
  enabled: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={enabled}
      aria-label={`${enabled ? 'Désactiver' : 'Activer'} ${label}`}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        enabled
          ? 'bg-[#E59A3D] text-[#111113] border-[#E59A3D]'
          : 'bg-[#111113] text-[#9B9BA4] border-[#34343D] hover:text-[#F4F4F0]'
      }`}
    >
      <Power className="w-3.5 h-3.5" />
      {enabled ? 'Actif' : 'Contourné'}
    </button>
  );
}

function ParamSlider({
  label,
  valueLabel,
  min,
  max,
  step,
  value,
  disabled,
  onChange,
}: {
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  disabled?: boolean;
  onChange: (val: number) => void;
}) {
  return (
    <div className={`space-y-1.5 ${disabled ? 'opacity-50' : ''}`}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-[#C8C8CE]">{label}</span>
        <span className="font-mono-tabular text-[#F4F4F0]">{valueLabel}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="studio-slider w-full"
      />
    </div>
  );
}

export function EffectsRack({
  fx,
  globalPresets,
  activePresetId,
  micError,
  onChangeFx,
  onApplyPreset,
  onSavePreset,
  onDeletePreset,
  onToggleMic,
  initialFocus = 'eq',
}: EffectsRackProps) {
  const [selectedModule, setSelectedModule] = useState<RackModuleId>(initialFocus);
  const [savingOpen, setSavingOpen] = useState(false);
  const [presetName, setPresetName] = useState('');

  const isEnabled = (id: RackModuleId): boolean => fx[id].enabled;

  const activeCount = MODULE_TABS.filter((m) => isEnabled(m.id)).length;

  const handleResetAll = () => {
    const clean = createDefaultFxState();
    clean.eq.enabled = false;
    clean.compressor.enabled = false;
    onChangeFx(clean);
  };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = presetName.trim();
    if (!trimmed) return;
    onSavePreset(trimmed);
    setPresetName('');
    setSavingOpen(false);
  };

  return (
    <section className="rounded-xl bg-[#18181B] border border-[#2B2B33] overflow-hidden">
      {/* Top preset strip */}
      <div className="p-4 sm:p-5 border-b border-[#26262E] space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F4F4F0]">
              Rack d’effets studio
            </h2>
            <p className="text-xs text-[#9B9BA4] mt-0.5 tabular-nums">
              {activeCount} {activeCount > 1 ? 'modules actifs' : 'module actif'} sur {MODULE_TABS.length} · Traitement audio en temps réel
            </p>
          </div>

          <div className="flex items-center gap-2">
            {savingOpen ? (
              <form onSubmit={handleSaveSubmit} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Nom de l’ambiance"
                  maxLength={28}
                  autoFocus
                  className="h-8 px-2.5 w-40 rounded-md bg-[#111113] border border-[#3A3A44] text-xs text-[#F4F4F0] placeholder:text-[#6F6F78] focus:outline-none focus:border-[#E59A3D]"
                />
                <button
                  type="submit"
                  className="h-8 px-3 rounded-md bg-[#E59A3D] text-[#111113] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                >
                  Enregistrer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSavingOpen(false);
                    setPresetName('');
                  }}
                  className="h-8 px-2.5 rounded-md text-xs text-[#9B9BA4] hover:text-[#F4F4F0] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Annuler
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setSavingOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23232A] hover:bg-[#2C2C35] text-xs font-medium text-[#F4F4F0] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-[#E59A3D]" />
                Sauvegarder
              </button>
            )}
            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#9B9BA4] hover:text-[#F4F4F0] hover:bg-[#23232A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Tout désactiver
            </button>
          </div>
        </div>

        {/* Global presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-[#9B9BA4] mr-1">Ambiances :</span>
          {globalPresets.map((preset) => (
            <div key={preset.id} className="inline-flex items-center">
              <button
                type="button"
                onClick={() => onApplyPreset(preset)}
                title={preset.description}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  activePresetId === preset.id
                    ? 'bg-[#2C2419] text-[#F4F4F0] border-[#E59A3D]/60'
                    : 'bg-[#111113] text-[#C8C8CE] border-[#2B2B33] hover:border-[#41414D] hover:text-[#F4F4F0]'
                }`}
              >
                {preset.label}
              </button>
              {preset.custom && (
                <button
                  type="button"
                  aria-label={`Supprimer ${preset.label}`}
                  onClick={() => onDeletePreset(preset.id)}
                  className="ml-0.5 p-1 text-[#6F6F78] hover:text-[#DC4C3E] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Module Selector Bar */}
      <div className="px-4 sm:px-5 pt-3 border-b border-[#26262E] overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          {MODULE_TABS.map((tab) => {
            const active = selectedModule === tab.id;
            const on = isEnabled(tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedModule(tab.id)}
                className={`relative px-3.5 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  active
                    ? 'border-[#E59A3D] text-[#F4F4F0]'
                    : 'border-transparent text-[#9B9BA4] hover:text-[#F4F4F0]'
                }`}
              >
                {tab.label}
                <span className={`ml-1.5 text-[10px] ${on ? 'text-[#E59A3D]' : 'text-[#555560]'}`}>
                  {on ? '●' : '○'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Module Detail Surface */}
      <div className="p-4 sm:p-6">
        {selectedModule === 'eq' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#F4F4F0]">
                  Égaliseur graphique 10 bandes
                </h3>
                <p className="text-xs text-[#9B9BA4] mt-0.5">
                  Sculptez les graves, médiums et aigus de 31 Hz à 16 kHz (±12 dB).
                </p>
              </div>
              <BypassToggle
                enabled={fx.eq.enabled}
                label="l’égaliseur"
                onToggle={() => onChangeFx({ ...fx, eq: { ...fx.eq, enabled: !fx.eq.enabled } })}
              />
            </div>
            <EqPanel eq={fx.eq} onChange={(eq) => onChangeFx({ ...fx, eq })} />
          </div>
        )}

        {selectedModule === 'filter' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#F4F4F0]">
                  Filtre multimode résonant
                </h3>
                <p className="text-xs text-[#9B9BA4] mt-0.5">
                  Déplacez le point sur le pavé X/Y pour balayer la fréquence de coupure et la résonance en direct.
                </p>
              </div>
              <BypassToggle
                enabled={fx.filter.enabled}
                label="le filtre"
                onToggle={() =>
                  onChangeFx({ ...fx, filter: { ...fx.filter, enabled: !fx.filter.enabled } })
                }
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7">
                <FilterXYPad
                  frequency={fx.filter.frequency}
                  q={fx.filter.q}
                  enabled={fx.filter.enabled}
                  onChange={(frequency, q) =>
                    onChangeFx({ ...fx, filter: { ...fx.filter, enabled: true, frequency, q } })
                  }
                />
              </div>

              <div className="lg:col-span-5 space-y-5">
                <div className="space-y-2">
                  <span className="text-xs text-[#C8C8CE] block">Type de filtre</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {FILTER_TYPES.map((ft) => (
                      <button
                        key={ft.id}
                        type="button"
                        onClick={() =>
                          onChangeFx({ ...fx, filter: { ...fx.filter, type: ft.id, enabled: true } })
                        }
                        className={`px-3 py-2 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                          fx.filter.type === ft.id
                            ? 'bg-[#2C2419] border-[#E59A3D] text-[#F4F4F0]'
                            : 'bg-[#111113] border-[#2B2B33] text-[#9B9BA4] hover:text-[#F4F4F0]'
                        }`}
                      >
                        {ft.label}
                      </button>
                    ))}
                  </div>
                </div>

                <ParamSlider
                  label="Fréquence de coupure"
                  valueLabel={formatFreq(fx.filter.frequency)}
                  min={60}
                  max={18000}
                  step={10}
                  value={fx.filter.frequency}
                  disabled={!fx.filter.enabled}
                  onChange={(frequency) =>
                    onChangeFx({ ...fx, filter: { ...fx.filter, frequency } })
                  }
                />

                <ParamSlider
                  label="Résonance (Q)"
                  valueLabel={fx.filter.q.toFixed(1)}
                  min={0.5}
                  max={18}
                  step={0.1}
                  value={fx.filter.q}
                  disabled={!fx.filter.enabled}
                  onChange={(q) => onChangeFx({ ...fx, filter: { ...fx.filter, q } })}
                />
              </div>
            </div>
          </div>
        )}

        {selectedModule === 'vocoder' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#F4F4F0]">
                  Vocoder 12 bandes
                </h3>
                <p className="text-xs text-[#9B9BA4] mt-0.5">
                  Analyse l’enveloppe du morceau (ou de votre microphone) pour moduler un synthétiseur porteur accordé.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleMic}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    fx.vocoder.micActive
                      ? 'bg-[#2E1E1B] text-[#F5B55B] border-[#DC4C3E]/60'
                      : 'bg-[#111113] text-[#C8C8CE] border-[#34343D] hover:text-[#F4F4F0]'
                  }`}
                >
                  {fx.vocoder.micActive ? (
                    <Mic className="w-3.5 h-3.5 text-[#DC4C3E]" />
                  ) : (
                    <MicOff className="w-3.5 h-3.5" />
                  )}
                  {fx.vocoder.micActive ? 'Micro actif' : 'Utiliser le micro'}
                </button>
                <BypassToggle
                  enabled={fx.vocoder.enabled}
                  label="le vocoder"
                  onToggle={() =>
                    onChangeFx({ ...fx, vocoder: { ...fx.vocoder, enabled: !fx.vocoder.enabled } })
                  }
                />
              </div>
            </div>

            {micError && (
              <p className="text-xs text-[#F28B82] bg-[#291B1B] border border-[#5A2D2D] rounded-lg px-3 py-2">
                {micError}
              </p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="space-y-2 md:col-span-2 lg:col-span-1">
                <span className="text-xs text-[#C8C8CE] block">Forme d’onde porteuse</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {VOCODER_WAVES.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() =>
                        onChangeFx({
                          ...fx,
                          vocoder: {
                            ...fx.vocoder,
                            waveform: w.id,
                            useHarmonicChord: w.id === 'chord' ? true : fx.vocoder.useHarmonicChord,
                            enabled: true,
                          },
                        })
                      }
                      className={`px-2.5 py-2 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                        fx.vocoder.waveform === w.id
                          ? 'bg-[#2C2419] border-[#E59A3D] text-[#F4F4F0]'
                          : 'bg-[#111113] border-[#2B2B33] text-[#9B9BA4] hover:text-[#F4F4F0]'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-5">
                <ParamSlider
                  label="Note porteuse"
                  valueLabel={midiToLabel(fx.vocoder.pitch)}
                  min={36}
                  max={67}
                  step={1}
                  value={fx.vocoder.pitch}
                  disabled={!fx.vocoder.enabled}
                  onChange={(pitch) =>
                    onChangeFx({ ...fx, vocoder: { ...fx.vocoder, pitch } })
                  }
                />
                <ParamSlider
                  label="Mélange (Dry / Wet)"
                  valueLabel={`${Math.round(fx.vocoder.mix * 100)} %`}
                  min={0}
                  max={1}
                  step={0.01}
                  value={fx.vocoder.mix}
                  disabled={!fx.vocoder.enabled}
                  onChange={(mix) => onChangeFx({ ...fx, vocoder: { ...fx.vocoder, mix } })}
                />
              </div>

              <div className="space-y-5">
                <ParamSlider
                  label="Sélectivité des bandes (Q)"
                  valueLabel={fx.vocoder.q.toFixed(1)}
                  min={2}
                  max={18}
                  step={0.5}
                  value={fx.vocoder.q}
                  disabled={!fx.vocoder.enabled}
                  onChange={(q) => onChangeFx({ ...fx, vocoder: { ...fx.vocoder, q } })}
                />
                <ParamSlider
                  label="Sensibilité du modulateur"
                  valueLabel={`${fx.vocoder.modulatorGain.toFixed(1)}×`}
                  min={0.5}
                  max={3.5}
                  step={0.1}
                  value={fx.vocoder.modulatorGain}
                  disabled={!fx.vocoder.enabled}
                  onChange={(modulatorGain) =>
                    onChangeFx({ ...fx, vocoder: { ...fx.vocoder, modulatorGain } })
                  }
                />
              </div>

              <div className="flex flex-col justify-between gap-3 rounded-lg bg-[#111113] border border-[#26262C] p-3.5">
                <div className="space-y-1">
                  <span className="text-xs font-medium text-[#F4F4F0]">Mode harmonique</span>
                  <p className="text-xs text-[#9B9BA4] leading-relaxed">
                    Superpose une quinte et une octave pour une texture vocale plus ample.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onChangeFx({
                      ...fx,
                      vocoder: {
                        ...fx.vocoder,
                        useHarmonicChord: !fx.vocoder.useHarmonicChord,
                      },
                    })
                  }
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                    fx.vocoder.useHarmonicChord
                      ? 'bg-[#2C2419] border-[#E59A3D] text-[#F4F4F0]'
                      : 'bg-[#18181B] border-[#34343D] text-[#9B9BA4]'
                  }`}
                >
                  {fx.vocoder.useHarmonicChord ? 'Accord riche activé' : 'Voix simple'}
                </button>
              </div>
            </div>
          </div>
        )}

        {selectedModule === 'reverb' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#F4F4F0]">
                  Réverbération à convolution
                </h3>
                <p className="text-xs text-[#9B9BA4] mt-0.5">
                  Réponses impulsionnelles stéréo générées pour 5 espaces acoustiques distincts.
                </p>
              </div>
              <BypassToggle
                enabled={fx.reverb.enabled}
                label="la réverbération"
                onToggle={() =>
                  onChangeFx({ ...fx, reverb: { ...fx.reverb, enabled: !fx.reverb.enabled } })
                }
              />
            </div>

            <div className="space-y-2">
              <span className="text-xs text-[#C8C8CE] block">Espace acoustique</span>
              <div className="flex flex-wrap gap-1.5">
                {REVERB_SPACES.map((space) => (
                  <button
                    key={space.id}
                    type="button"
                    onClick={() =>
                      onChangeFx({
                        ...fx,
                        reverb: {
                          ...fx.reverb,
                          enabled: true,
                          space: space.id,
                          decay: space.defaultDecay,
                          damping: space.defaultDamping,
                        },
                      })
                    }
                    className={`px-3.5 py-2 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      fx.reverb.space === space.id
                        ? 'bg-[#2C2419] border-[#E59A3D] text-[#F4F4F0]'
                        : 'bg-[#111113] border-[#2B2B33] text-[#9B9BA4] hover:text-[#F4F4F0]'
                    }`}
                  >
                    {space.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-1">
              <ParamSlider
                label="Mélange (Mix)"
                valueLabel={`${Math.round(fx.reverb.mix * 100)} %`}
                min={0}
                max={1}
                step={0.01}
                value={fx.reverb.mix}
                disabled={!fx.reverb.enabled}
                onChange={(mix) => onChangeFx({ ...fx, reverb: { ...fx.reverb, mix } })}
              />
              <ParamSlider
                label="Durée de traîne"
                valueLabel={`${fx.reverb.decay.toFixed(1)} s`}
                min={0.4}
                max={5.5}
                step={0.1}
                value={fx.reverb.decay}
                disabled={!fx.reverb.enabled}
                onChange={(decay) => onChangeFx({ ...fx, reverb: { ...fx.reverb, decay } })}
              />
              <ParamSlider
                label="Amortissement aigu"
                valueLabel={formatFreq(fx.reverb.damping)}
                min={1500}
                max={14000}
                step={100}
                value={fx.reverb.damping}
                disabled={!fx.reverb.enabled}
                onChange={(damping) => onChangeFx({ ...fx, reverb: { ...fx.reverb, damping } })}
              />
            </div>
          </div>
        )}

        {selectedModule === 'delay' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#F4F4F0]">
                  Écho stéréo & Ping-Pong
                </h3>
                <p className="text-xs text-[#9B9BA4] mt-0.5">
                  Répétitions analogiques filtrées avec rebond alterné gauche / droite.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onChangeFx({
                      ...fx,
                      delay: { ...fx.delay, pingPong: !fx.delay.pingPong },
                    })
                  }
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    fx.delay.pingPong
                      ? 'bg-[#2C2419] border-[#E59A3D] text-[#F4F4F0]'
                      : 'bg-[#111113] border-[#34343D] text-[#9B9BA4]'
                  }`}
                >
                  {fx.delay.pingPong ? 'Ping-Pong actif' : 'Stéréo droit'}
                </button>
                <BypassToggle
                  enabled={fx.delay.enabled}
                  label="l’écho"
                  onToggle={() =>
                    onChangeFx({ ...fx, delay: { ...fx.delay, enabled: !fx.delay.enabled } })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <ParamSlider
                label="Temps de délai"
                valueLabel={`${Math.round(fx.delay.time * 1000)} ms`}
                min={0.05}
                max={0.95}
                step={0.01}
                value={fx.delay.time}
                disabled={!fx.delay.enabled}
                onChange={(time) => onChangeFx({ ...fx, delay: { ...fx.delay, time } })}
              />
              <ParamSlider
                label="Rétroaction"
                valueLabel={`${Math.round(fx.delay.feedback * 100)} %`}
                min={0}
                max={0.85}
                step={0.01}
                value={fx.delay.feedback}
                disabled={!fx.delay.enabled}
                onChange={(feedback) => onChangeFx({ ...fx, delay: { ...fx.delay, feedback } })}
              />
              <ParamSlider
                label="Mélange (Mix)"
                valueLabel={`${Math.round(fx.delay.mix * 100)} %`}
                min={0}
                max={1}
                step={0.01}
                value={fx.delay.mix}
                disabled={!fx.delay.enabled}
                onChange={(mix) => onChangeFx({ ...fx, delay: { ...fx.delay, mix } })}
              />
              <ParamSlider
                label="Chaleur des échos"
                valueLabel={formatFreq(fx.delay.tone)}
                min={600}
                max={10000}
                step={100}
                value={fx.delay.tone}
                disabled={!fx.delay.enabled}
                onChange={(tone) => onChangeFx({ ...fx, delay: { ...fx.delay, tone } })}
              />
            </div>
          </div>
        )}

        {selectedModule === 'modulation' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#F4F4F0]">
                  Chorus & Trémolo
                </h3>
                <p className="text-xs text-[#9B9BA4] mt-0.5">
                  Élargissez l’image stéréo par modulation de phase et pulsation d’amplitude.
                </p>
              </div>
              <BypassToggle
                enabled={fx.modulation.enabled}
                label="la modulation"
                onToggle={() =>
                  onChangeFx({
                    ...fx,
                    modulation: { ...fx.modulation, enabled: !fx.modulation.enabled },
                  })
                }
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <p className="text-xs font-medium text-[#E59A3D]">Chorus stéréo</p>
                <ParamSlider
                  label="Vitesse"
                  valueLabel={`${fx.modulation.chorusRate.toFixed(1)} Hz`}
                  min={0.1}
                  max={5}
                  step={0.1}
                  value={fx.modulation.chorusRate}
                  disabled={!fx.modulation.enabled}
                  onChange={(chorusRate) =>
                    onChangeFx({ ...fx, modulation: { ...fx.modulation, chorusRate } })
                  }
                />
                <ParamSlider
                  label="Profondeur"
                  valueLabel={`${Math.round(fx.modulation.chorusDepth * 100)} %`}
                  min={0}
                  max={1}
                  step={0.01}
                  value={fx.modulation.chorusDepth}
                  disabled={!fx.modulation.enabled}
                  onChange={(chorusDepth) =>
                    onChangeFx({ ...fx, modulation: { ...fx.modulation, chorusDepth } })
                  }
                />
                <ParamSlider
                  label="Mélange"
                  valueLabel={`${Math.round(fx.modulation.chorusMix * 100)} %`}
                  min={0}
                  max={1}
                  step={0.01}
                  value={fx.modulation.chorusMix}
                  disabled={!fx.modulation.enabled}
                  onChange={(chorusMix) =>
                    onChangeFx({ ...fx, modulation: { ...fx.modulation, chorusMix } })
                  }
                />
              </div>

              <div className="space-y-4 md:border-l md:border-[#26262E] md:pl-6">
                <p className="text-xs font-medium text-[#E59A3D]">Trémolo rythmique</p>
                <ParamSlider
                  label="Vitesse"
                  valueLabel={`${fx.modulation.tremoloRate.toFixed(1)} Hz`}
                  min={0.5}
                  max={14}
                  step={0.1}
                  value={fx.modulation.tremoloRate}
                  disabled={!fx.modulation.enabled}
                  onChange={(tremoloRate) =>
                    onChangeFx({ ...fx, modulation: { ...fx.modulation, tremoloRate } })
                  }
                />
                <ParamSlider
                  label="Profondeur"
                  valueLabel={`${Math.round(fx.modulation.tremoloDepth * 100)} %`}
                  min={0}
                  max={1}
                  step={0.01}
                  value={fx.modulation.tremoloDepth}
                  disabled={!fx.modulation.enabled}
                  onChange={(tremoloDepth) =>
                    onChangeFx({ ...fx, modulation: { ...fx.modulation, tremoloDepth } })
                  }
                />
              </div>
            </div>
          </div>
        )}

        {selectedModule === 'lofi' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#F4F4F0]">
                  Vinyle, saturation & bitcrusher
                </h3>
                <p className="text-xs text-[#9B9BA4] mt-0.5">
                  Ajoutez la chaleur des lampes, une quantification rétro ou de fins craquements de disque.
                </p>
              </div>
              <BypassToggle
                enabled={fx.lofi.enabled}
                label="le grain vinyle"
                onToggle={() =>
                  onChangeFx({ ...fx, lofi: { ...fx.lofi, enabled: !fx.lofi.enabled } })
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <ParamSlider
                label="Saturation à lampes"
                valueLabel={`${Math.round(fx.lofi.drive * 100)} %`}
                min={0}
                max={1}
                step={0.01}
                value={fx.lofi.drive}
                disabled={!fx.lofi.enabled}
                onChange={(drive) => onChangeFx({ ...fx, lofi: { ...fx.lofi, drive } })}
              />
              <ParamSlider
                label="Résolution (Bitcrusher)"
                valueLabel={fx.lofi.bitDepth >= 16 ? 'Pure (16 bits)' : `${fx.lofi.bitDepth} bits`}
                min={3}
                max={16}
                step={1}
                value={fx.lofi.bitDepth}
                disabled={!fx.lofi.enabled}
                onChange={(bitDepth) => onChangeFx({ ...fx, lofi: { ...fx.lofi, bitDepth } })}
              />
              <ParamSlider
                label="Craquement vinyle"
                valueLabel={`${Math.round(fx.lofi.vinylCrackle * 100)} %`}
                min={0}
                max={1}
                step={0.01}
                value={fx.lofi.vinylCrackle}
                disabled={!fx.lofi.enabled}
                onChange={(vinylCrackle) =>
                  onChangeFx({ ...fx, lofi: { ...fx.lofi, vinylCrackle } })
                }
              />
              <ParamSlider
                label="Dosage global"
                valueLabel={`${Math.round(fx.lofi.mix * 100)} %`}
                min={0}
                max={1}
                step={0.01}
                value={fx.lofi.mix}
                disabled={!fx.lofi.enabled}
                onChange={(mix) => onChangeFx({ ...fx, lofi: { ...fx.lofi, mix } })}
              />
            </div>
          </div>
        )}

        {selectedModule === 'compressor' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#F4F4F0]">
                  Compresseur / Limiteur de sortie
                </h3>
                <p className="text-xs text-[#9B9BA4] mt-0.5">
                  Équilibre la dynamique globale et évite la saturation numérique lorsque plusieurs effets sont actifs.
                </p>
              </div>
              <BypassToggle
                enabled={fx.compressor.enabled}
                label="le compresseur"
                onToggle={() =>
                  onChangeFx({
                    ...fx,
                    compressor: { ...fx.compressor, enabled: !fx.compressor.enabled },
                  })
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
              <ParamSlider
                label="Seuil"
                valueLabel={`${fx.compressor.threshold} dB`}
                min={-48}
                max={0}
                step={1}
                value={fx.compressor.threshold}
                disabled={!fx.compressor.enabled}
                onChange={(threshold) =>
                  onChangeFx({ ...fx, compressor: { ...fx.compressor, threshold } })
                }
              />
              <ParamSlider
                label="Ratio"
                valueLabel={`${fx.compressor.ratio}:1`}
                min={1}
                max={20}
                step={0.5}
                value={fx.compressor.ratio}
                disabled={!fx.compressor.enabled}
                onChange={(ratio) =>
                  onChangeFx({ ...fx, compressor: { ...fx.compressor, ratio } })
                }
              />
              <ParamSlider
                label="Attaque"
                valueLabel={`${Math.round(fx.compressor.attack * 1000)} ms`}
                min={0.001}
                max={0.2}
                step={0.001}
                value={fx.compressor.attack}
                disabled={!fx.compressor.enabled}
                onChange={(attack) =>
                  onChangeFx({ ...fx, compressor: { ...fx.compressor, attack } })
                }
              />
              <ParamSlider
                label="Relâchement"
                valueLabel={`${Math.round(fx.compressor.release * 1000)} ms`}
                min={0.05}
                max={1}
                step={0.01}
                value={fx.compressor.release}
                disabled={!fx.compressor.enabled}
                onChange={(release) =>
                  onChangeFx({ ...fx, compressor: { ...fx.compressor, release } })
                }
              />
              <ParamSlider
                label="Gain de sortie"
                valueLabel={formatDb(fx.compressor.makeup)}
                min={0}
                max={12}
                step={0.5}
                value={fx.compressor.makeup}
                disabled={!fx.compressor.enabled}
                onChange={(makeup) =>
                  onChangeFx({ ...fx, compressor: { ...fx.compressor, makeup } })
                }
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
