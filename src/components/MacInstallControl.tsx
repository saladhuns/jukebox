import { useState } from 'react';
import { Download, FileArchive, Laptop, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function MacInstallFooterBar() {
  const { isInstallable, isInstalled, isOnline, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  return (
    <>
      <footer className="border-t border-[#23232A] bg-[#111113] py-4 px-4 sm:px-6">
        <div className="max-w-[1380px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-[#9B9BA4]">
          <div className="flex items-center gap-3">
            <span>Sonore</span>
            <span aria-hidden="true">·</span>
            <span>Jukebox audio & studio d’effets</span>
            {!isOnline && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#E59A3D] font-medium">Mode hors ligne</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!window.sonoreDesktop && (
              <>
            <a
              href="/api/download/claude-guide"
              download="CLAUDE_REPRISE.md"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#23232A] hover:bg-[#2C2C35] text-[#F4F4F0] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#E59A3D]" />
              CLAUDE_REPRISE.md
            </a>

            <a
              href="/api/download/project-zip"
              download="sonore-source.zip"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#23232A] hover:bg-[#2C2C35] text-[#F4F4F0] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileArchive className="w-3.5 h-3.5 text-[#E59A3D]" />
              Télécharger ZIP
            </a>
              </>
            )}

            {!isInstalled && (
              <>
                {isInstallable ? (
                  <button
                    type="button"
                    onClick={install}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#23232A] hover:bg-[#2C2C35] text-[#F4F4F0] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-[#E59A3D]" />
                    Installer l’app Mac
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowGuide(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#23232A] hover:bg-[#2C2C35] text-[#F4F4F0] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Laptop className="w-3.5 h-3.5 text-[#E59A3D]" />
                    Installer sur Mac
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </footer>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="mac-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl bg-[#18181B] border border-[#2F2F38] p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="mac-guide-title" className="font-display text-lg font-semibold text-[#F4F4F0]">
                  Utiliser Sonore comme application Mac
                </h2>
                <p className="text-xs text-[#9B9BA4] mt-1">
                  Compatible Apple Silicon et Intel · Icône dans le Dock et touches média actives.
                </p>
              </div>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-md text-[#9B9BA4] hover:text-[#F4F4F0] hover:bg-[#26262C] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-sm text-[#C8C8CE]">
              <div className="space-y-1.5 pb-4 border-b border-[#26262E]">
                <p className="font-semibold text-[#F4F4F0]">1. Installation instantanée (sans compilation)</p>
                <p className="text-xs text-[#9B9BA4] leading-relaxed">
                  Dans <strong className="text-[#F4F4F0]">Safari sur macOS</strong>, ouvrez le menu{' '}
                  <strong className="text-[#F4F4F0]">Fichier → Ajouter au Dock</strong>. Dans{' '}
                  <strong className="text-[#F4F4F0]">Chrome ou Edge</strong>, cliquez sur l’icône
                  d’installation à droite de la barre d’adresse. Sonore s’ouvre alors dans sa propre
                  fenêtre dédiée, fonctionne hors ligne et répond aux touches lecture/pause du clavier Mac.
                </p>
              </div>

              <div className="space-y-2">
                <p className="font-semibold text-[#F4F4F0]">2. Générer le fichier natif Sonore.dmg</p>
                <p className="text-xs text-[#9B9BA4] leading-relaxed">
                  Le projet inclut déjà les fichiers macOS (<span className="font-mono-tabular text-[#E59A3D]">electron/</span> et{' '}
                  <span className="font-mono-tabular text-[#E59A3D]">electron-builder.json</span>).
                  Une fois le code téléchargé sur votre Mac, lancez ces commandes dans le Terminal :
                </p>
                <pre className="rounded-lg bg-[#111113] border border-[#2A2A31] p-3 text-[11px] font-mono-tabular text-[#F4F4F0] overflow-x-auto leading-relaxed">
{`npm install
npm install -D electron electron-builder
npx vite build --base=./
npx electron-builder --mac`}
                </pre>
                <p className="text-xs text-[#9B9BA4]">
                  Le programme d’installation <strong className="text-[#F4F4F0]">.dmg</strong> sera créé dans le dossier{' '}
                  <span className="font-mono-tabular">release/</span>. Consultez <span className="font-mono-tabular">MACOS_BUILD.md</span> pour les détails.
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 rounded-lg bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] text-xs font-semibold cursor-pointer"
              >
                Compris
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
