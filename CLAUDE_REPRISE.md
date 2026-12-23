# Sonore — Guide complet de reprise et d’installation (Claude / Claude Code)

Ce fichier rassemble **l’intégralité du code source texte**, la configuration serveur/Electron/PWA, la procédure d’installation et le contexte d’architecture pour reprendre le projet **Sonore** directement dans **Claude** ou **Claude Code**.

> **Sécurité** : aucune clé API réelle ni aucun secret n’est inclus dans ce fichier. Renseignez votre propre variable `GEMINI_API_KEY` dans un fichier `.env` local uniquement si vous souhaitez activer la transcription audio et la traduction française automatique côté serveur.

---

## 1. Présentation de l’application

**Sonore** est un jukebox MP3 haute fidélité et studio audio complet (interface 100 % en français, thème obsidienne `#111113` / `#18181B` / `#1C1C21` et accent ambre chaud `#E59A3D`).

### Fonctionnalités principales
- **Platine** : lecture audio Web Audio API, vinyle animé, vraie forme d’onde interactive, visualiseur 3 modes (spectre, oscilloscope, VU-mètre), raccourcis clavier (`Espace`, flèches, `M`), clés média macOS (`MediaSession`).
- **Bibliothèque massive** : import récursif de dossiers entiers (plusieurs centaines de MP3 via `webkitdirectory` et glisser-déposer), cache LRU de `AudioBuffer` (max 6), liste virtualisée 60 fps, déduplication, filtrage par dossier, scan de durée en arrière-plan.
- **Tags ID3 & pochettes** : parseur binaire autonome (`src/utils/id3Parser.ts`) supportant ID3v1 / v2.2 / v2.3 / v2.4, pochettes intégrées (`APIC` / `PIC`) et paroles intégrées (`USLT` / `SYLT`). Fenêtre **Informations en direct** visible en permanence (ancrable, flottante ou masquable).
- **Studio FX (8 modules DSP en temps réel)** : égaliseur graphique 10 bandes, filtre multimode avec pavé X/Y, vocoder à 12 bandes (avec entrée microphone optionnelle), réverbération à convolution, écho stéréo/ping-pong, modulation (chorus/trémolo), vinyle/saturation/bitcrusher, compresseur + préréglages sauvegardés dans `localStorage`.
- **Pistes (Séparation 4 pistes STFT)** : séparation **100 % locale** dans le navigateur en `Voix`, `Basse`, `Batterie` et `Instruments` par moteur spectral **STFT phase-cohérent** (fenêtre `sqrt-Hann` COLA exact, Mid/Side + cohérence de phase par bande, HPSS médian 5 points, lissage anti-artefacts). Profils (`Équilibré`, `Karaoké propre`, `A cappella`, `Précision haute` FFT 4096) + panneau **Affiner le filtrage**. Lecture synchronisée Mute/Solo/Volume/Pan, envoi direct dans le jukebox avec Studio FX.
- **Exports** : **MP3** (128/192/320 kbps via `@breezystack/lamejs`), **WAV** 16-bit lossless, et **vidéo HD MP4/WebM** (1280×720 avec vinyle tournant, pochette, spectre animé, paroles karaoké et traduction française incrustées).
- **Karaoké & Traduction française** : affichage grand format où **chaque mot chanté se remplit progressivement en doré**, défilement automatique, mode **Scène** plein écran, clic sur mot/ligne pour sauter, import/export **.LRC** enrichi mot à mot, outil **Synchro au rythme** à la barre d’espace, transcription audio serveur (`/api/karaoke/transcribe`) privilégiant la piste `Voix` isolée, et traduction française sous chaque ligne (`/api/karaoke/translate`, auto après transcription non-francophone ou bouton manuel, persistée dans `localStorage`).
- **macOS Desktop** : support PWA hors ligne (`vite-plugin-pwa`) + configuration complète Electron (`electron/main.cjs`, `electron/preload.cjs`, `electron-builder.json`, `MACOS_BUILD.md`).

---

## 2. Procédure d’installation et de lancement

### Option A — Reprise rapide avec Claude Code (recommandée)
1. Placez tous les fichiers ci-dessous dans un dossier nommé `sonore/` (ou clonez le dépôt depuis GitHub / exportez le ZIP depuis AI Studio).
2. Placez ce fichier `CLAUDE_REPRISE.md` à la racine du dossier.
3. Ouvrez un terminal dans `sonore/` et lancez :
```bash
npm install
cp .env.example .env
# Éditez .env et renseignez votre vraie clé GEMINI_API_KEY (optionnel mais requis pour transcrire/traduire)
npm run dev
```
4. L’application démarre sur **http://localhost:3000** (serveur Express + Vite middleware + routes `/api/karaoke/*`).

### Option B — Reconstruire depuis zéro en donnant ce fichier à Claude
Envoyez ce fichier `.md` à Claude avec le prompt suivant :

```text
Crée le projet Sonore exactement à partir des fichiers fournis dans CLAUDE_REPRISE.md.
Respecte l’arborescence exacte, TypeScript strict (sans warnings tsc --noEmit),
Tailwind v4 (@import "tailwindcss";), Vite 8, React 19, et le serveur Express (server.ts)
qui sert /api/karaoke/transcribe et /api/karaoke/translate avec @google/genai (model gemini-helium).
Ne hardcode aucune clé API. Après création des fichiers, exécute npm install, npm run lint et npm run build.
```

### Commandes utiles
```bash
npm run dev      # Serveur dev Express + Vite sur port 3000 (tsx server.ts)
npm run lint     # Vérification TypeScript strict (tsc --noEmit)
npm run build    # Compilation production dans dist/ (vite build)
npm run start    # Lancement serveur production (node server.ts)
```

### Packaging en application macOS (.dmg)
Consultez `MACOS_BUILD.md` ou installez Electron et electron-builder :
```bash
npm install -D electron electron-builder
npm run build
npx electron-builder --mac
```
> **Point d’attention Electron** : en mode `file://` (`dist/index.html`), les routes `/api/karaoke/*` nécessitent un serveur local ou distant actif, et les chemins des pochettes démo `/src/assets/images/...` dans `src/audio/demoTracks.ts` gagnent à être passés en imports ES (`import cover from "../assets/images/..."`) ou en chemins relatifs `./src/assets/images/...`.

---

## 3. Arborescence complète & fichiers binaires

### Fichiers texte inclus intégralement dans la section 4
- `package.json` — Scripts (dev/start/build/lint) et dépendances npm
- `tsconfig.json` — Configuration TypeScript strict
- `vite.config.ts` — Config Vite 8 + Tailwind v4 + PWA (Workbox, exclusion /api/) + copie src/assets
- `index.html` — Entrée HTML française, métadonnées PWA/iOS et polices Google Fonts
- `metadata.json` — Métadonnées de l’application (nom, permissions micro)
- `.env.example` — Modèle de variables d’environnement (aucun secret inclus)
- `electron-builder.json` — Configuration packaging macOS (.dmg et .zip arm64 + x64)
- `electron/main.cjs` — Processus principal Electron macOS (fenêtre, menu français, liens externes)
- `electron/preload.cjs` — Pont preload sécurisé (window.sonoreDesktop)
- `server.ts` — Serveur Express + Vite dev middleware + routes /api/karaoke/transcribe et /api/karaoke/translate
- `src/main.tsx` — Point d’entrée React 19 + enregistrement Service Worker PWA (hors Electron)
- `src/index.css` — Thème Tailwind v4, curseurs studio, faders EQ et animation vinyle
- `src/types/audio.ts` — Tous les types TypeScript (Track, FxState, Stems, STFT, KaraokeLyrics)
- `src/App.tsx` — Shell principal, navigation 5 onglets, lecture audio, LRU cache, ID3, pistes et karaoké
- `src/audio/audioEngine.ts` — Moteur Web Audio temps réel : 8 modules DSP + lecture 4 pistes synchronisées
- `src/audio/demoTracks.ts` — 4 pistes de démonstration synthétisées + extracteur de forme d’onde
- `src/audio/presets.ts` — Préréglages globaux et égaliseur 10 bandes
- `src/audio/stemSeparator.ts` — Séparateur spectral STFT phase-cohérent (Mid/Side + cohérence de phase + HPSS)
- `src/audio/exporters.ts` — Export MP3 (128/192/320), WAV 16-bit, MP3 mono transcription et vidéo HD MP4/WebM avec paroles
- `src/utils/format.ts` — Formatage temps, tailles de fichiers et analyse des noms de fichiers MP3
- `src/utils/folderImport.ts` — Import récursif de dossiers entiers (centaines de MP3) et scan de durée
- `src/utils/id3Parser.ts` — Parseur binaire ID3v1/v2.2/v2.3/v2.4 + pochettes APIC/PIC + paroles USLT/SYLT
- `src/utils/lyricsParser.ts` — Parseur/exporteur LRC et LRC enrichi mot à mot, interpolation, stockage local
- `src/hooks/usePWAInstall.ts` — Hook d’installation PWA / macOS
- `src/components/LiveInfoBanner.tsx` — Fenêtre visible d’informations ID3 en direct + ruban karaoké + mode flottant/ancré
- `src/components/WaveformSeek.tsx` — Barre de progression interactive sur vraie forme d’onde
- `src/components/Visualizer.tsx` — Visualiseur 3 modes (spectre, oscilloscope, VU-mètre)
- `src/components/FilterXYPad.tsx` — Pavé X/Y tactile pour le filtre multimode (fréquence / résonance)
- `src/components/EqPanel.tsx` — Égaliseur graphique 10 bandes avec préréglages
- `src/components/EffectsRack.tsx` — Rack Studio FX complet (EQ, filtre, vocoder+micro, réverb, écho, modulation, vinyle, compresseur)
- `src/components/LibraryPanel.tsx` — Bibliothèque virtualisée 60fps pour centaines de MP3, filtres dossier, tri, glisser-déposer
- `src/components/StemStudio.tsx` — Studio 4 pistes, réglages d’affinage STFT, mixeur Mute/Solo/Volume/Pan et exports MP3/WAV/Vidéo
- `src/components/KaraokeView.tsx` — Scène Karaoké mot à mot dorée, traduction française, mode scène, synchro au rythme et import/export .LRC
- `src/components/MacInstallControl.tsx` — Bandeau d’installation macOS / PWA hors ligne

### Fichiers binaires (à copier depuis le dépôt / ZIP ou à régénérer)
- `public/icon.svg` — Icône vectorielle source Sonore (ambré #E59A3D sur obsidienne #111113)
- `public/apple-touch-icon.png` — Icône Apple Touch 180×180 px
- `public/pwa-192x192.png` — Icône PWA 192×192 px
- `public/pwa-512x512.png` — Icône PWA 512×512 px
- `public/pwa-maskable-512x512.png` — Icône PWA maskable 512×512 px
- `public/icon-1024.png` — Icône macOS Electron 1024×1024 px
- `src/assets/images/cover_nuit_analogique_1797713302293.jpg` — Pochette piste démo Nuit Analogique
- `src/assets/images/cover_impulsion_synthe_1797713303759.jpg` — Pochette piste démo Impulsion Synthé
- `src/assets/images/cover_vague_dub_1797713301873.jpg` — Pochette piste démo Vague Dub
- `src/assets/images/cover_voix_robotique_1797713303468.jpg` — Pochette piste démo Voix Robotique

> Astuce : si vous n’avez pas les 4 pochettes `.jpg` ou les PNG d’icônes, l’application fonctionne sans crash (elle affiche un vinyle/icône de repli). Vous pouvez aussi générer les PNG macOS/PWA à partir de `public/icon.svg` avec `sharp` ou `rsvg-convert`.

---

## 4. Contenu intégral des fichiers source

### `package.json`
_Scripts (dev/start/build/lint) et dépendances npm_

```json
{
  "name": "react-example",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "tsx server.ts",
    "start": "node server.ts",
    "build": "vite build",
    "preview": "vite preview",
    "clean": "rm -rf dist server.js",
    "lint": "tsc --noEmit"
  },
  "dependencies": {
    "@breezystack/lamejs": "^1.2.7",
    "@google/genai": "^2.4.0",
    "@tailwindcss/vite": "^4.3.3",
    "@vitejs/plugin-react": "^6.1.1",
    "dotenv": "^17.2.3",
    "express": "^4.21.2",
    "lucide-react": "^0.546.0",
    "react": "^19.0.1",
    "react-dom": "^19.0.1",
    "vite": "^8.3.0"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "@types/node": "^22.14.0",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "autoprefixer": "^10.4.21",
    "esbuild": "^0.25.0",
    "tailwindcss": "^4.3.3",
    "tsx": "^4.21.0",
    "typescript": "^7.0.2",
    "vite-plugin-pwa": "^2.0.0"
  }
}
```

### `tsconfig.json`
_Configuration TypeScript strict_

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "experimentalDecorators": true,
    "useDefineForClassFields": false,
    "module": "ESNext",
    "types": ["vite/client", "vite-plugin-pwa/client"],
    "lib": [
      "ES2022",
      "DOM",
      "DOM.Iterable"
    ],
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "isolatedModules": true,
    "moduleDetection": "force",
    "allowJs": true,
    "jsx": "react-jsx",
    "paths": {
      "@/*": [
        "./*"
      ]
    },
    "allowImportingTsExtensions": true,
    "noEmit": true
  },
  "exclude": ["dist"]
}
```

### `vite.config.ts`
_Config Vite 8 + Tailwind v4 + PWA (Workbox, exclusion /api/) + copie src/assets_

```ts
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
        manifest: {
          id: '/',
          name: 'Sonore — Jukebox Studio',
          short_name: 'Sonore',
          description:
            'Jukebox MP3 haute fidélité avec égaliseur 10 bandes, filtres, réverbération, vocoder et effets studio en temps réel.',
          theme_color: '#111113',
          background_color: '#111113',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          lang: 'fr',
          categories: ['music', 'entertainment'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          navigateFallbackDenylist: [/^\/api\//],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,woff,woff2}'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
```

### `index.html`
_Entrée HTML française, métadonnées PWA/iOS et polices Google Fonts_

```html
<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Sonore — Jukebox MP3 & Studio d'effets audio</title>
    <meta
      name="description"
      content="Jukebox MP3 haute fidélité avec égaliseur 10 bandes, filtres multimodes, réverbération à convolution, vocoder, écho stéréo et effets vinyle en temps réel."
    />
    <meta property="og:title" content="Sonore — Jukebox MP3 & Studio d'effets audio" />
    <meta
      property="og:description"
      content="Jukebox MP3 haute fidélité avec égaliseur 10 bandes, filtres multimodes, réverbération à convolution, vocoder, écho stéréo et effets vinyle en temps réel."
    />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="theme-color" content="#111113" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="Sonore" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="icon" type="image/svg+xml" href="/icon.svg" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Outfit:wght@500;600;700&display=swap"
      rel="stylesheet"
    />
  </head>
  <body class="bg-[#111113] text-[#F4F4F0] antialiased selection:bg-[#E59A3D]/30 selection:text-[#F4F4F0]">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

### `metadata.json`
_Métadonnées de l’application (nom, permissions micro)_

```json
{
  "name": "Sonore",
  "description": "Jukebox MP3 haute fidélité avec égaliseur 10 bandes, filtres multimodes, réverbération à convolution, vocoder, écho stéréo et effets vinyle en temps réel.",
  "requestFramePermissions": ["microphone"],
  "majorCapabilities": ["MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"]
}
```

### `.env.example`
_Modèle de variables d’environnement (aucun secret inclus)_

```env
# GEMINI_API_KEY: Required for Gemini AI API calls.
# AI Studio automatically injects this at runtime from user secrets.
# Users configure this via the Secrets panel in the AI Studio UI.
GEMINI_API_KEY="MY_GEMINI_API_KEY"

# APP_URL: The URL where this applet is hosted.
# AI Studio automatically injects this at runtime with the Cloud Run service URL.
# Used for self-referential links, OAuth callbacks, and API endpoints.
APP_URL="MY_APP_URL"
```

### `electron-builder.json`
_Configuration packaging macOS (.dmg et .zip arm64 + x64)_

```json
{
  "appId": "com.sonore.jukebox",
  "productName": "Sonore",
  "directories": {
    "output": "release"
  },
  "files": [
    "dist/**/*",
    "electron/**/*"
  ],
  "extraMetadata": {
    "main": "electron/main.cjs"
  },
  "mac": {
    "category": "public.app-category.music",
    "icon": "public/icon-1024.png",
    "darkModeSupport": true,
    "target": [
      {
        "target": "dmg",
        "arch": ["arm64", "x64"]
      },
      {
        "target": "zip",
        "arch": ["arm64", "x64"]
      }
    ]
  },
  "dmg": {
    "title": "Sonore — Jukebox Studio",
    "backgroundColor": "#111113"
  }
}
```

### `electron/main.cjs`
_Processus principal Electron macOS (fenêtre, menu français, liens externes)_

```js
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 920,
    minWidth: 960,
    minHeight: 680,
    backgroundColor: '#111113',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 16, y: 18 },
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.once('ready-to-show', () => {
    win.show();
  });

  // Open external links in default browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  if (isDev) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  return win;
}

function buildMacMenu() {
  const template = [
    ...(process.platform === 'darwin'
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about', label: 'À propos de Sonore' },
              { type: 'separator' },
              { role: 'hide', label: 'Masquer Sonore' },
              { role: 'hideOthers', label: 'Masquer les autres' },
              { role: 'unhide', label: 'Tout afficher' },
              { type: 'separator' },
              { role: 'quit', label: 'Quitter Sonore' },
            ],
          },
        ]
      : []),
    {
      label: 'Édition',
      submenu: [
        { role: 'undo', label: 'Annuler' },
        { role: 'redo', label: 'Rétablir' },
        { type: 'separator' },
        { role: 'cut', label: 'Couper' },
        { role: 'copy', label: 'Copier' },
        { role: 'paste', label: 'Coller' },
        { role: 'selectAll', label: 'Tout sélectionner' },
      ],
    },
    {
      label: 'Présentation',
      submenu: [
        { role: 'reload', label: 'Actualiser' },
        { role: 'togglefullscreen', label: 'Plein écran' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'Taille réelle' },
        { role: 'zoomIn', label: 'Zoom avant' },
        { role: 'zoomOut', label: 'Zoom arrière' },
      ],
    },
    {
      label: 'Fenêtre',
      submenu: [
        { role: 'minimize', label: 'Réduire' },
        { role: 'zoom', label: 'Agrandir' },
        ...(process.platform === 'darwin'
          ? [{ type: 'separator' }, { role: 'front', label: 'Tout ramener au premier plan' }]
          : [{ role: 'close', label: 'Fermer' }]),
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  app.setName('Sonore');
  buildMacMenu();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
```

### `electron/preload.cjs`
_Pont preload sécurisé (window.sonoreDesktop)_

```js
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('sonoreDesktop', {
  isElectron: true,
  platform: process.platform,
});
```

### `server.ts`
_Serveur Express + Vite dev middleware + routes /api/karaoke/transcribe et /api/karaoke/translate_

```ts
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

// Shared server-side Gemini client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const LYRICS_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    language: {
      type: 'string',
      description: 'Code langue principal détecté (ex. fr, en, es).',
    },
    lines: {
      type: 'array',
      description: 'Liste chronologique des phrases chantées avec minutage précis en secondes.',
      items: {
        type: 'object',
        properties: {
          start: {
            type: 'number',
            description: 'Début de la phrase chantée en secondes.',
          },
          end: {
            type: 'number',
            description: 'Fin de la phrase chantée en secondes.',
          },
          text: {
            type: 'string',
            description: 'Texte exact chanté sur cette ligne.',
          },
          words: {
            type: 'array',
            description: 'Chaque mot chanté avec son minutage exact en secondes.',
            items: {
              type: 'object',
              properties: {
                text: { type: 'string' },
                start: { type: 'number' },
                end: { type: 'number' },
              },
              required: ['text', 'start', 'end'],
            },
          },
        },
        required: ['start', 'end', 'text', 'words'],
      },
    },
  },
  required: ['lines'],
};

const TRANSLATE_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    detectedLanguage: {
      type: 'string',
      description: 'Code langue source détecté (ex. en, es, it, de, ja, fr).',
    },
    translations: {
      type: 'array',
      description: 'Liste exacte des traductions françaises dans le même ordre que les lignes reçues.',
      items: { type: 'string' },
    },
  },
  required: ['translations'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.post('/api/karaoke/transcribe', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            'Clé API Gemini manquante côté serveur. Configurez GEMINI_API_KEY dans le panneau Settings > Secrets.',
        });
        return;
      }

      const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
      const mimeType =
        typeof req.body?.mimeType === 'string' && req.body.mimeType.startsWith('audio/')
          ? req.body.mimeType
          : 'audio/mp3';
      const title = typeof req.body?.title === 'string' ? req.body.title.slice(0, 120) : '';
      const artist = typeof req.body?.artist === 'string' ? req.body.artist.slice(0, 120) : '';
      const durationSec =
        typeof req.body?.durationSec === 'number' && Number.isFinite(req.body.durationSec)
          ? Math.max(1, Math.min(900, req.body.durationSec))
          : 0;

      if (!audioBase64 || audioBase64.length < 100) {
        res.status(400).json({ error: 'Audio invalide ou trop court pour la transcription.' });
        return;
      }

      if (audioBase64.length > 16 * 1024 * 1024) {
        res.status(413).json({
          error: 'Le fichier audio est trop volumineux. Essayez de séparer la piste Voix ou utilisez un extrait plus court.',
        });
        return;
      }

      const hintLines: string[] = [];
      if (title) hintLines.push(`Titre : ${title}`);
      if (artist) hintLines.push(`Artiste : ${artist}`);
      if (durationSec > 0) hintLines.push(`Durée : ${durationSec.toFixed(1)} secondes`);

      const prompt = [
        'Transcris exactement les paroles chantées dans cet audio pour un affichage karaoké synchronisé mot à mot.',
        'Respecte la langue d’origine chantée. Ne rajoute jamais de paroles inventées pendant les passages instrumentaux.',
        'Si l’audio est purement instrumental sans aucune voix chantée, retourne { "language": "none", "lines": [] }.',
        'Découpe en lignes courtes faciles à lire (4 à 10 mots maximum par ligne) et fournis les temps de début/fin précis (en secondes) pour chaque ligne ET pour chaque mot.',
        ...hintLines,
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Tu es un ingénieur expert en synchronisation karaoké. Tu écoutes attentivement la voix chantée et produis uniquement du JSON conforme au schéma avec des horodatages chronologiques réalistes en secondes.',
        input: [
          {
            type: 'audio',
            mime_type: mimeType,
            data: audioBase64,
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: LYRICS_RESPONSE_SCHEMA,
        },
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const rawOutput = interaction.output_text?.trim();
      if (!rawOutput) {
        res.status(502).json({ error: 'La transcription n’a renvoyé aucun texte.' });
        return;
      }

      const parsed = JSON.parse(rawOutput);
      const lines = Array.isArray(parsed?.lines) ? parsed.lines : [];
      res.json({
        language: typeof parsed?.language === 'string' ? parsed.language : undefined,
        lines,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erreur inconnue pendant la transcription.';
      if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(msg)) {
        res.status(403).json({
          error:
            'Clé API Gemini invalide ou accès refusé. Vérifiez la clé dans le panneau Settings > Secrets.',
        });
        return;
      }
      if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
        res.status(429).json({
          error:
            'Quota de transcription temporairement atteint. Réessayez dans quelques instants ou importez un fichier .LRC.',
        });
        return;
      }
      res.status(500).json({ error: `Échec de la transcription audio : ${msg}` });
    }
  });

  app.post('/api/karaoke/translate', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            'Clé API Gemini manquante côté serveur. Configurez GEMINI_API_KEY dans le panneau Settings > Secrets.',
        });
        return;
      }

      const rawLines = Array.isArray(req.body?.lines) ? req.body.lines : [];
      const lines = rawLines
        .map((l: unknown) => (typeof l === 'string' ? l.trim().slice(0, 300) : ''))
        .slice(0, 260);
      const title = typeof req.body?.title === 'string' ? req.body.title.slice(0, 120) : '';
      const artist = typeof req.body?.artist === 'string' ? req.body.artist.slice(0, 120) : '';

      if (lines.length === 0) {
        res.status(400).json({ error: 'Aucune ligne de paroles à traduire.' });
        return;
      }

      const numbered = lines.map((line: string, i: number) => `${i + 1}. ${line}`).join('\n');
      const header = [title ? `Titre : ${title}` : '', artist ? `Artiste : ${artist}` : '']
        .filter(Boolean)
        .join(' — ');

      const prompt = [
        'Traduis fidèlement chaque ligne de paroles de chanson en français naturel, fluide et chantable.',
        `Tu DOIS retourner EXACTEMENT ${lines.length} traductions dans le tableau "translations", dans le même ordre exact (sans numéro devant chaque ligne).`,
        'Si une ligne est déjà en français ou est une onomatopée/vocalise (ex. "Oh yeah", "La la la"), garde-la naturelle.',
        header ? `Contexte : ${header}` : '',
        '',
        numbered,
      ]
        .filter((s) => s !== undefined)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Tu es traducteur littéraire et musical spécialisé en sous-titrage karaoké vers le français. Tu respectes strictement le nombre de lignes et retournes uniquement du JSON conforme au schéma.',
        input: prompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: TRANSLATE_RESPONSE_SCHEMA,
        },
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const rawOutput = interaction.output_text?.trim();
      if (!rawOutput) {
        res.status(502).json({ error: 'La traduction n’a renvoyé aucun texte.' });
        return;
      }

      const parsed = JSON.parse(rawOutput);
      const translations = Array.isArray(parsed?.translations)
        ? parsed.translations.map((t: unknown) => (typeof t === 'string' ? t.trim() : ''))
        : [];

      res.json({
        detectedLanguage:
          typeof parsed?.detectedLanguage === 'string' ? parsed.detectedLanguage : undefined,
        translations,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erreur inconnue pendant la traduction.';
      if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(msg)) {
        res.status(403).json({
          error:
            'Clé API Gemini invalide ou accès refusé. Vérifiez la clé dans le panneau Settings > Secrets.',
        });
        return;
      }
      if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
        res.status(429).json({
          error: 'Quota de traduction temporairement atteint. Réessayez dans quelques instants.',
        });
        return;
      }
      res.status(500).json({ error: `Échec de la traduction : ${msg}` });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sonore server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Sonore server:', err);
  process.exit(1);
});
```

### `src/main.tsx`
_Point d’entrée React 19 + enregistrement Service Worker PWA (hors Electron)_

```tsx
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register service worker for macOS desktop PWA / offline app shell
if (typeof window !== 'undefined' && !window.sonoreDesktop?.isElectron) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(<App />);
```

### `src/index.css`
_Thème Tailwind v4, curseurs studio, faders EQ et animation vinyle_

```css
@import "tailwindcss";

@theme {
  --font-display: "Outfit", system-ui, sans-serif;
  --font-sans: "DM Sans", system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;
}

@layer base {
  html,
  body {
    background-color: #111113;
    color: #f4f4f0;
    font-family: var(--font-sans);
    overflow-x: hidden;
  }

  button,
  input,
  select {
    font-family: inherit;
  }
}

.font-display {
  font-family: var(--font-display);
}

.font-mono-tabular {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

/* Custom studio range sliders */
input[type="range"].studio-slider {
  -webkit-appearance: none;
  appearance: none;
  background: transparent;
  cursor: pointer;
}

input[type="range"].studio-slider:focus {
  outline: none;
}

input[type="range"].studio-slider::-webkit-slider-runnable-track {
  height: 4px;
  border-radius: 9999px;
  background: #2f2f36;
}

input[type="range"].studio-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 14px;
  border-radius: 9999px;
  background: #f4f4f0;
  border: 2px solid #e59a3d;
  margin-top: -5px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
  transition: transform 140ms cubic-bezier(0.16, 1, 0.3, 1), background-color 140ms ease;
}

input[type="range"].studio-slider:hover::-webkit-slider-thumb {
  transform: scale(1.12);
  background: #e59a3d;
}

input[type="range"].studio-slider:focus-visible::-webkit-slider-thumb {
  box-shadow: 0 0 0 3px rgba(229, 154, 61, 0.35);
}

input[type="range"].studio-slider::-moz-range-track {
  height: 4px;
  border-radius: 9999px;
  background: #2f2f36;
}

input[type="range"].studio-slider::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border-radius: 9999px;
  background: #f4f4f0;
  border: 2px solid #e59a3d;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
  transition: transform 140ms cubic-bezier(0.16, 1, 0.3, 1);
}

/* Vertical EQ fader */
input[type="range"].eq-fader {
  -webkit-appearance: none;
  appearance: none;
  writing-mode: vertical-lr;
  direction: rtl;
  width: 28px;
  height: 164px;
  background: transparent;
  cursor: pointer;
}

input[type="range"].eq-fader:focus {
  outline: none;
}

input[type="range"].eq-fader::-webkit-slider-runnable-track {
  width: 4px;
  border-radius: 9999px;
  background: #2c2c33;
}

input[type="range"].eq-fader::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 20px;
  height: 10px;
  border-radius: 3px;
  background: #e59a3d;
  border: 1px solid #f7d9ab;
  margin-left: -8px;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.55);
  transition: transform 120ms cubic-bezier(0.16, 1, 0.3, 1), background-color 120ms ease;
}

input[type="range"].eq-fader:hover::-webkit-slider-thumb {
  background: #f0ad58;
  transform: scale(1.06);
}

input[type="range"].eq-fader::-moz-range-track {
  width: 4px;
  border-radius: 9999px;
  background: #2c2c33;
}

input[type="range"].eq-fader::-moz-range-thumb {
  width: 20px;
  height: 10px;
  border-radius: 3px;
  background: #e59a3d;
  border: 1px solid #f7d9ab;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.55);
}

@keyframes vinyl-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.vinyl-spinning {
  animation: vinyl-spin 16s linear infinite;
}

.vinyl-paused {
  animation: vinyl-spin 16s linear infinite;
  animation-play-state: paused;
}

@media (prefers-reduced-motion: reduce) {
  .vinyl-spinning,
  .vinyl-paused {
    animation: none;
  }
}

/* Refined dark scrollbars */
::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  background: #2f2f36;
  border-radius: 9999px;
}

::-webkit-scrollbar-thumb:hover {
  background: #42424d;
}
```

### `src/types/audio.ts`
_Tous les types TypeScript (Track, FxState, Stems, STFT, KaraokeLyrics)_

```ts
export type TrackSource = 'demo' | 'local';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  source: TrackSource;
  coverUrl: string;
  coverIsObjectUrl?: boolean;
  hasEmbeddedCover?: boolean;
  file?: File;
  folder?: string;
  relativePath?: string;
  demoKey?: 'analog' | 'synth' | 'dub' | 'robot';
  waveform: number[];
  formatLabel: string;
  sizeBytes?: number;
  year?: string;
  genre?: string;
  trackNumber?: string;
  bpm?: string;
  tagVersion?: string;
  metadataLoaded?: boolean;
  isStem?: boolean;
  stemLabel?: string;
  virtualBuffer?: AudioBuffer;
}

export type StemId = 'vocals' | 'bass' | 'drums' | 'instruments';

export interface StemMixChannel {
  gain: number; // 0..1.5
  pan: number; // -1..1
  muted: boolean;
  solo: boolean;
}

export type StemMixState = Record<StemId, StemMixChannel>;

export type StemSeparationPresetId = 'balanced' | 'karaoke' | 'acapella' | 'hq' | 'custom';

export interface StemSeparationSettings {
  presetId: StemSeparationPresetId;
  fftSize: 2048 | 4096;
  vocalLowHz: number; // 110..420 Hz
  vocalHighHz: number; // 2800..9000 Hz
  centerSelectivity: number; // 0.5..2.0 (Mid/Side + phase coherence tightness)
  vocalRemovalStrength: number; // 0.5..1.0 (mask strength for vocal/karaoke split)
  hpssStrength: number; // 0..1.5 (harmonic/percussive separation strength)
  bassCutoffHz: number; // 90..260 Hz
  smoothing: number; // 0..1 (temporal + spectral anti-artifact smoothing)
}

export interface SeparatedStemSet {
  sourceTrackId: string;
  sourceTitle: string;
  sourceArtist: string;
  coverUrl: string;
  sampleRate: number;
  duration: number;
  buffers: Record<StemId, AudioBuffer>;
  waveforms: Record<StemId, number[]>;
  settings?: StemSeparationSettings;
}

export type RepeatMode = 'off' | 'all' | 'one';

export type VisualizerMode = 'spectrum' | 'oscilloscope' | 'vu';

export type FilterMode = 'lowpass' | 'highpass' | 'bandpass' | 'notch';

export type ReverbSpace = 'studio' | 'hall' | 'cathedral' | 'plate' | 'spring';

export type VocoderWaveform = 'sawtooth' | 'square' | 'triangle' | 'chord';

export interface EqState {
  enabled: boolean;
  bands: number[]; // 10 bands in dB, range -12..+12
  presetId: string;
}

export interface FilterState {
  enabled: boolean;
  type: FilterMode;
  frequency: number; // Hz 60..18000
  q: number; // 0.5..18
}

export interface ReverbState {
  enabled: boolean;
  space: ReverbSpace;
  mix: number; // 0..1
  decay: number; // 0.4..6.0 seconds
  damping: number; // Hz 1500..16000
}

export interface VocoderState {
  enabled: boolean;
  mix: number; // 0..1
  pitch: number; // MIDI note 36..67 (C2..G4)
  waveform: VocoderWaveform;
  q: number; // 2..18 bandpass selectivity
  modulatorGain: number; // 0.5..3.0
  micActive: boolean;
  useHarmonicChord: boolean;
}

export interface DelayState {
  enabled: boolean;
  time: number; // 0.05..1.0 seconds
  feedback: number; // 0..0.85
  mix: number; // 0..1
  tone: number; // Hz 600..10000
  pingPong: boolean;
}

export interface ModulationState {
  enabled: boolean;
  chorusRate: number; // Hz 0.1..5.0
  chorusDepth: number; // 0..1
  chorusMix: number; // 0..1
  tremoloRate: number; // Hz 0.5..14
  tremoloDepth: number; // 0..1
}

export interface LoFiState {
  enabled: boolean;
  drive: number; // 0..1
  bitDepth: number; // 3..16 (16 = clean)
  vinylCrackle: number; // 0..1
  mix: number; // 0..1
}

export interface CompressorState {
  enabled: boolean;
  threshold: number; // -48..0 dB
  ratio: number; // 1..20
  attack: number; // 0.001..0.2 s
  release: number; // 0.05..1.0 s
  makeup: number; // 0..12 dB
}

export interface FxState {
  eq: EqState;
  filter: FilterState;
  reverb: ReverbState;
  vocoder: VocoderState;
  delay: DelayState;
  modulation: ModulationState;
  lofi: LoFiState;
  compressor: CompressorState;
}

export interface EqPreset {
  id: string;
  label: string;
  bands: number[];
}

export interface GlobalPreset {
  id: string;
  label: string;
  description: string;
  fx: FxState;
  custom?: boolean;
}

export interface LyricWord {
  text: string;
  start: number; // seconds
  end: number; // seconds
}

export interface LyricLine {
  start: number; // seconds
  end: number; // seconds
  text: string;
  words: LyricWord[];
  translation?: string;
}

export type LyricsSource = 'id3' | 'lrc' | 'manual' | 'transcribed';

export interface KaraokeLyrics {
  trackKey: string;
  source: LyricsSource;
  offsetSec: number; // positive = show lyrics earlier, negative = delay lyrics
  lines: LyricLine[];
  language?: string;
  translationLang?: string;
}

export type ActiveTab = 'deck' | 'karaoke' | 'stems' | 'effects' | 'library';

export type RackModuleId =
  | 'eq'
  | 'filter'
  | 'vocoder'
  | 'reverb'
  | 'delay'
  | 'modulation'
  | 'lofi'
  | 'compressor';
```

### `src/App.tsx`
_Shell principal, navigation 5 onglets, lecture audio, LRU cache, ID3, pistes et karaoké_

```tsx
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Disc3,
  FolderOpen,
  Mic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Scissors,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audioEngine } from './audio/audioEngine';
import { DEMO_TRACK_DEFS, extractWaveform, renderDemoTrackBuffer } from './audio/demoTracks';
import { encodeCompactMonoMp3ForTranscription, renderStemMixBuffer } from './audio/exporters';
import { cloneFx, createDefaultFxState, GLOBAL_PRESETS } from './audio/presets';
import { STEM_META, createDefaultStemMix, separateAudioIntoStems } from './audio/stemSeparator';
import { EffectsRack } from './components/EffectsRack';
import { KaraokeView } from './components/KaraokeView';
import { LibraryPanel } from './components/LibraryPanel';
import { LiveInfoBanner } from './components/LiveInfoBanner';
import { MacInstallFooterBar } from './components/MacInstallControl';
import { StemStudio } from './components/StemStudio';
import { Visualizer } from './components/Visualizer';
import { WaveformSeek } from './components/WaveformSeek';
import type {
  ActiveTab,
  FxState,
  GlobalPreset,
  KaraokeLyrics,
  RepeatMode,
  SeparatedStemSet,
  StemId,
  StemMixState,
  StemSeparationSettings,
  Track,
  VisualizerMode,
} from './types/audio';
import { formatTime, parseTrackFilename } from './utils/format';
import {
  collectAudioFilesFromInput,
  extractFolderFromPath,
  makePlaceholderWaveform,
  probeAudioDuration,
  type DiscoveredAudioFile,
} from './utils/folderImport';
import { readId3Tags, type ParsedId3Tags } from './utils/id3Parser';
import {
  buildTrackLyricsKey,
  deleteSavedLyrics,
  loadSavedLyrics,
  normalizeLyricLines,
  parseLyricsText,
  saveLyrics,
} from './utils/lyricsParser';

const CUSTOM_PRESETS_KEY = 'sonore_custom_presets_v1';
const MAX_CACHED_BUFFERS = 6;

function mergeTrackTags(t: Track, tags: ParsedId3Tags, duration?: number): Track {
  const nextCover = tags.coverUrl ?? t.coverUrl;
  const isNewObjUrl = Boolean(tags.coverUrl);
  return {
    ...t,
    title: tags.title || t.title,
    artist: tags.artist || t.artist,
    album: tags.album || t.album,
    year: tags.year ?? t.year,
    genre: tags.genre ?? t.genre,
    trackNumber: tags.trackNumber ?? t.trackNumber,
    bpm: tags.bpm ?? t.bpm,
    coverUrl: nextCover,
    coverIsObjectUrl: isNewObjUrl ? true : t.coverIsObjectUrl,
    hasEmbeddedCover: tags.hasEmbeddedCover || t.hasEmbeddedCover,
    tagVersion: tags.tagVersion ?? t.tagVersion,
    duration: duration && duration > 0 ? duration : t.duration,
    metadataLoaded: true,
  };
}

function loadCustomPresets(): GlobalPreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p) => p && typeof p.id === 'string' && typeof p.label === 'string' && p.fx);
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('deck');
  const [tracks, setTracks] = useState<Track[]>(DEMO_TRACK_DEFS);
  const [currentTrackId, setCurrentTrackId] = useState<string>(DEMO_TRACK_DEFS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingTrack, setIsLoadingTrack] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(DEMO_TRACK_DEFS[0].duration);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('all');
  const [visualizerMode, setVisualizerMode] = useState<VisualizerMode>('spectrum');

  const [fx, setFx] = useState<FxState>(() => createDefaultFxState());
  const [customPresets, setCustomPresets] = useState<GlobalPreset[]>(() => loadCustomPresets());
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [scanProgress, setScanProgress] = useState<{ done: number; total: number } | null>(null);

  // Multi-stem separation & synchronized mixer state
  const [stemSet, setStemSet] = useState<SeparatedStemSet | null>(null);
  const [stemMix, setStemMix] = useState<StemMixState>(() => createDefaultStemMix());
  const [isStemMode, setIsStemMode] = useState(false);
  const [isSeparating, setIsSeparating] = useState(false);
  const [separateProgress, setSeparateProgress] = useState<{ pct: number; label: string } | null>(
    null
  );

  // Karaoke synchronized lyrics state
  const [currentLyrics, setCurrentLyrics] = useState<KaraokeLyrics | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [transcribeError, setTranscribeError] = useState<string | null>(null);

  const folderInputRef = useRef<HTMLInputElement | null>(null);
  // LRU cache of decoded AudioBuffers (keeps memory bounded even with 500+ MP3s)
  const buffersRef = useRef<Map<string, AudioBuffer>>(new Map());
  const loadTokenRef = useRef(0);
  const scanGenRef = useRef(0);
  const filteredTrackIdsRef = useRef<string[]>([]);
  const tracksRef = useRef<Track[]>(tracks);
  const currentTrackIdRef = useRef<string>(currentTrackId);
  const shuffleRef = useRef(shuffle);
  const repeatRef = useRef(repeat);

  tracksRef.current = tracks;
  currentTrackIdRef.current = currentTrackId;
  shuffleRef.current = shuffle;
  repeatRef.current = repeat;

  // Set non-standard directory attributes on header folder picker input
  useEffect(() => {
    const el = folderInputRef.current;
    if (!el) return;
    el.setAttribute('webkitdirectory', '');
    el.setAttribute('directory', '');
    el.setAttribute('mozdirectory', '');
  }, []);

  const currentTrack = tracks.find((t) => t.id === currentTrackId) ?? tracks[0];
  const allPresets = [...GLOBAL_PRESETS, ...customPresets];

  // Auto-load saved karaoke lyrics whenever the active track changes
  useEffect(() => {
    if (!currentTrack) {
      setCurrentLyrics(null);
      return;
    }
    const key = buildTrackLyricsKey(currentTrack);
    setCurrentLyrics(loadSavedLyrics(key));
    setTranscribeError(null);
  }, [currentTrack?.id]);

  const activeEffectsLabel = [
    isStemMode ? '4 pistes' : null,
    fx.eq.enabled ? 'Égaliseur' : null,
    fx.filter.enabled ? 'Filtre' : null,
    fx.vocoder.enabled ? 'Vocoder' : null,
    fx.reverb.enabled ? 'Réverbération' : null,
    fx.delay.enabled ? 'Écho' : null,
    fx.modulation.enabled ? 'Modulation' : null,
    fx.lofi.enabled ? 'Vinyle' : null,
    fx.compressor.enabled ? 'Compresseur' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // Push FX changes straight into Web Audio graph
  useEffect(() => {
    audioEngine.applyFx(fx);
  }, [fx]);

  // Sync master volume
  useEffect(() => {
    audioEngine.setVolume(volume, muted);
  }, [volume, muted]);

  // Sync playback rate
  useEffect(() => {
    audioEngine.setPlaybackRate(playbackRate);
  }, [playbackRate]);

  // Persist custom presets
  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(customPresets));
    } catch {
      // ignore storage quota errors
    }
  }, [customPresets]);

  // Poll playhead smoothly during playback
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      if (audioEngine.getIsPlaying()) {
        setCurrentTime(audioEngine.getCurrentTime());
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const cacheBuffer = useCallback((id: string, buffer: AudioBuffer) => {
    const cache = buffersRef.current;
    if (cache.has(id)) {
      cache.delete(id);
    }
    cache.set(id, buffer);
    while (cache.size > MAX_CACHED_BUFFERS) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey === undefined || oldestKey === currentTrackIdRef.current) break;
      cache.delete(oldestKey);
    }
  }, []);

  const ensureTrackBuffer = useCallback(
    async (track: Track): Promise<AudioBuffer> => {
      if (track.virtualBuffer) {
        return track.virtualBuffer;
      }

      const cached = buffersRef.current.get(track.id);
      if (cached) {
        // Refresh LRU recency
        buffersRef.current.delete(track.id);
        buffersRef.current.set(track.id, cached);
        return cached;
      }

      let buffer: AudioBuffer;
      if (track.source === 'demo' && track.demoKey) {
        buffer = await renderDemoTrackBuffer(track.demoKey, audioEngine.getSampleRate());
      } else if (track.file) {
        buffer = await audioEngine.decodeFile(track.file);
      } else {
        throw new Error('Source audio introuvable.');
      }

      cacheBuffer(track.id, buffer);
      const waveform = extractWaveform(buffer, 96);
      setTracks((prev) =>
        prev.map((t) =>
          t.id === track.id ? { ...t, duration: buffer.duration, waveform } : t
        )
      );
      return buffer;
    },
    [cacheBuffer]
  );

  const playTrack = useCallback(
    async (track: Track, autoPlay = true) => {
      const token = ++loadTokenRef.current;
      setErrorBanner(null);
      setIsLoadingTrack(true);
      setCurrentTrackId(track.id);
      if (track.duration > 0) {
        setDuration(track.duration);
      }
      setCurrentTime(0);

      try {
        audioEngine.ensureContext();

        // Parse ID3 tags immediately if not loaded yet so the live banner & lyrics update right away
        if (track.source === 'local' && track.file && !track.metadataLoaded) {
          readId3Tags(track.file)
            .then((tags) => {
              setTracks((prev) =>
                prev.map((t) => (t.id === track.id && !t.metadataLoaded ? mergeTrackTags(t, tags) : t))
              );
              const lKey = buildTrackLyricsKey(track);
              if (!loadSavedLyrics(lKey)) {
                if (tags.syncedLyrics && tags.syncedLyrics.length > 0) {
                  const lines = normalizeLyricLines(
                    tags.syncedLyrics.map((s) => ({ start: s.timeSec, text: s.text })),
                    track.duration || 180
                  );
                  const built: KaraokeLyrics = {
                    trackKey: lKey,
                    source: 'id3',
                    offsetSec: 0,
                    lines,
                  };
                  saveLyrics(built);
                  if (currentTrackIdRef.current === track.id) setCurrentLyrics(built);
                } else if (tags.lyricsText) {
                  const parsed = parseLyricsText(tags.lyricsText, lKey, track.duration || 180, 'id3');
                  if (parsed) {
                    saveLyrics(parsed);
                    if (currentTrackIdRef.current === track.id) setCurrentLyrics(parsed);
                  }
                }
              }
            })
            .catch(() => {});
        }

        const buffer = await ensureTrackBuffer(track);
        // Ignore stale decode if user skipped to another track while decoding
        if (loadTokenRef.current !== token) return;
        audioEngine.loadBuffer(buffer, autoPlay, 0);
        audioEngine.applyFx(fx);
        setIsStemMode(false);
        setDuration(buffer.duration);
        setCurrentTime(0);
        setIsPlaying(autoPlay);
      } catch {
        if (loadTokenRef.current !== token) return;
        setErrorBanner(
          `Impossible de lire « ${track.title} ». Vérifiez que le fichier audio n’est pas corrompu.`
        );
        setIsPlaying(false);
      } finally {
        if (loadTokenRef.current === token) {
          setIsLoadingTrack(false);
        }
      }
    },
    [ensureTrackBuffer, fx]
  );

  const handleTogglePlay = useCallback(async () => {
    if (!currentTrack) return;
    if (audioEngine.getIsPlaying()) {
      audioEngine.pause();
      setIsPlaying(false);
      return;
    }

    audioEngine.ensureContext();
    if (isStemMode && audioEngine.isInStemMode()) {
      audioEngine.play();
      setIsPlaying(true);
      return;
    }

    const hasReadyBuffer =
      Boolean(currentTrack.virtualBuffer) || buffersRef.current.has(currentTrack.id);
    if (!hasReadyBuffer || audioEngine.getDuration() === 0) {
      await playTrack(currentTrack, true);
    } else {
      audioEngine.play();
      setIsPlaying(true);
    }
  }, [currentTrack, isStemMode, playTrack]);

  const getActiveQueue = useCallback((): Track[] => {
    const ids = filteredTrackIdsRef.current;
    if (ids.length > 0) {
      const byId = new Map(tracksRef.current.map((t) => [t.id, t]));
      const mapped = ids.map((id) => byId.get(id)).filter((t): t is Track => Boolean(t));
      if (mapped.length > 0) return mapped;
    }
    return tracksRef.current;
  }, []);

  const handleNext = useCallback(
    (fromEnded = false) => {
      const list = getActiveQueue();
      if (list.length === 0) return;
      const curIdx = list.findIndex((t) => t.id === currentTrackIdRef.current);

      if (fromEnded && repeatRef.current === 'one' && curIdx >= 0) {
        playTrack(list[curIdx], true);
        return;
      }

      if (shuffleRef.current && list.length > 1) {
        let rand = Math.floor(Math.random() * list.length);
        if (rand === curIdx) rand = (rand + 1) % list.length;
        playTrack(list[rand], true);
        return;
      }

      const nextIdx = curIdx + 1;
      if (nextIdx >= list.length) {
        if (fromEnded && repeatRef.current === 'off') {
          setIsPlaying(false);
          setCurrentTime(audioEngine.getDuration());
          return;
        }
        playTrack(list[0], true);
      } else {
        playTrack(list[nextIdx], true);
      }
    },
    [getActiveQueue, playTrack]
  );

  const handlePrev = useCallback(() => {
    if (audioEngine.getCurrentTime() > 3) {
      audioEngine.seek(0);
      setCurrentTime(0);
      return;
    }
    const list = getActiveQueue();
    if (list.length === 0) return;
    const curIdx = list.findIndex((t) => t.id === currentTrackIdRef.current);
    const prevIdx = curIdx <= 0 ? list.length - 1 : curIdx - 1;
    playTrack(list[prevIdx], true);
  }, [getActiveQueue, playTrack]);

  // Register track end handler
  useEffect(() => {
    audioEngine.setOnEnded(() => handleNext(true));
    return () => audioEngine.setOnEnded(null);
  }, [handleNext]);

  // macOS Hardware Media Keys, Touch Bar & Now Playing widget integration
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    const ms = navigator.mediaSession;
    try {
      ms.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album,
        artwork: currentTrack.coverUrl
          ? [{ src: currentTrack.coverUrl, sizes: '512x512', type: 'image/jpeg' }]
          : [{ src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' }],
      });
      ms.playbackState = isPlaying ? 'playing' : 'paused';
      ms.setActionHandler('play', () => handleTogglePlay());
      ms.setActionHandler('pause', () => handleTogglePlay());
      ms.setActionHandler('previoustrack', () => handlePrev());
      ms.setActionHandler('nexttrack', () => handleNext(false));
      ms.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') {
          audioEngine.seek(details.seekTime);
          setCurrentTime(details.seekTime);
        }
      });
    } catch {
      // Ignore unsupported media session fields
    }
  }, [currentTrack, isPlaying, handleTogglePlay, handlePrev, handleNext]);

  // Pre-render initial waveform preview silently on mount for instant polish
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const demo of DEMO_TRACK_DEFS) {
        if (cancelled) break;
        try {
          const buf = await renderDemoTrackBuffer(demo.demoKey!, 22050);
          if (cancelled) break;
          // Store only waveform preview here; full 44.1k buffer renders on demand or play
          const waveform = extractWaveform(buf, 96);
          setTracks((prev) =>
            prev.map((t) => (t.id === demo.id ? { ...t, waveform, duration: buf.duration } : t))
          );
        } catch {
          // ignore
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowRight') {
        const t = Math.min(duration, audioEngine.getCurrentTime() + 5);
        audioEngine.seek(t);
        setCurrentTime(t);
      } else if (e.code === 'ArrowLeft') {
        const t = Math.max(0, audioEngine.getCurrentTime() - 5);
        audioEngine.seek(t);
        setCurrentTime(t);
      } else if (e.code === 'KeyM') {
        setMuted((m) => !m);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, duration]);

  const handleSelectTrack = (track: Track) => {
    const isLoaded =
      track.id === currentTrackId &&
      !isStemMode &&
      (Boolean(track.virtualBuffer) || buffersRef.current.has(track.id));
    if (isLoaded) {
      handleTogglePlay();
    } else {
      playTrack(track, true);
    }
  };

  const runMetadataAndDurationScan = useCallback(async (newTracks: Track[]) => {
    const gen = ++scanGenRef.current;
    const total = newTracks.length;
    if (total === 0) {
      setScanProgress(null);
      return;
    }

    setScanProgress({ done: 0, total });
    let cursor = 0;
    let done = 0;
    const pendingUpdates = new Map<string, { tags: ParsedId3Tags; duration: number }>();

    const flushUpdates = () => {
      if (pendingUpdates.size === 0) return;
      const snapshot = new Map(pendingUpdates);
      pendingUpdates.clear();
      setTracks((prev) =>
        prev.map((t) => {
          const update = snapshot.get(t.id);
          if (!update) return t;
          // Preserve existing cover URL if this track was already loaded on play
          if (t.metadataLoaded && t.coverUrl && update.tags.coverUrl) {
            URL.revokeObjectURL(update.tags.coverUrl);
            return {
              ...t,
              duration: t.duration > 0 ? t.duration : update.duration,
            };
          }
          return mergeTrackTags(t, update.tags, update.duration);
        })
      );
    };

    const worker = async () => {
      while (cursor < total && scanGenRef.current === gen) {
        const idx = cursor++;
        const item = newTracks[idx];
        if (!item?.file) {
          done++;
          continue;
        }
        const [tags, dur] = await Promise.all([
          readId3Tags(item.file),
          probeAudioDuration(item.file),
        ]);
        if (scanGenRef.current !== gen) {
          if (tags.coverUrl) URL.revokeObjectURL(tags.coverUrl);
          return;
        }
        pendingUpdates.set(item.id, { tags, duration: dur });
        done++;
        if (pendingUpdates.size >= 8 || done === total || done % 10 === 0) {
          flushUpdates();
          setScanProgress({ done, total });
        }
      }
    };

    const concurrency = Math.min(4, total);
    await Promise.all(Array.from({ length: concurrency }, () => worker()));
    if (scanGenRef.current === gen) {
      flushUpdates();
      setScanProgress(null);
    }
  }, []);

  const handleImportDiscovered = useCallback(
    (discovered: DiscoveredAudioFile[]) => {
      if (discovered.length === 0) {
        setErrorBanner(
          'Aucun fichier audio compatible trouvé. Formats acceptés : MP3, WAV, OGG, FLAC, M4A, Opus.'
        );
        return;
      }

      setErrorBanner(null);
      setIsImporting(true);

      // Deduplicate against already imported files using relativePath + size
      const existingKeys = new Set(
        tracksRef.current
          .filter((t) => t.source === 'local')
          .map((t) => `${t.relativePath || t.title}::${t.sizeBytes ?? 0}`)
      );

      const now = Date.now();
      const added: Track[] = [];
      let skipped = 0;

      for (let i = 0; i < discovered.length; i++) {
        const { file, relativePath } = discovered[i];
        const dedupKey = `${relativePath}::${file.size}`;
        if (existingKeys.has(dedupKey)) {
          skipped++;
          continue;
        }
        existingKeys.add(dedupKey);

        const parsed = parseTrackFilename(file.name);
        const folder = extractFolderFromPath(relativePath);
        const id = `local-${now}-${i}-${Math.random().toString(36).slice(2, 6)}`;

        added.push({
          id,
          title: parsed.title,
          artist: parsed.artist,
          album: folder,
          duration: 0,
          source: 'local',
          file,
          folder,
          relativePath,
          coverUrl: '',
          waveform: makePlaceholderWaveform(relativePath, 96),
          formatLabel: parsed.format,
          sizeBytes: file.size,
        });
      }

      setIsImporting(false);

      if (added.length === 0) {
        setImportNotice(
          skipped > 0
            ? `${skipped} ${skipped > 1 ? 'fichiers déjà présents' : 'fichier déjà présent'} dans la bibliothèque.`
            : null
        );
        return;
      }

      setImportNotice(
        `${added.length} ${added.length > 1 ? 'pistes ajoutées' : 'piste ajoutée'}${
          skipped > 0 ? ` (${skipped} doublon${skipped > 1 ? 's' : ''} ignoré${skipped > 1 ? 's' : ''})` : ''
        }.`
      );

      setTracks((prev) => [...added, ...prev]);

      // Start background non-blocking ID3 metadata + cover art + duration scan
      runMetadataAndDurationScan(added);

      // Play the first track immediately only if nothing is currently playing
      if (!audioEngine.getIsPlaying()) {
        playTrack(added[0], true);
      }
    },
    [playTrack, runMetadataAndDurationScan]
  );

  const handleRemoveTrack = (trackId: string) => {
    buffersRef.current.delete(trackId);
    setTracks((prev) => {
      const removed = prev.find((t) => t.id === trackId);
      if (removed?.coverIsObjectUrl && removed.coverUrl) {
        URL.revokeObjectURL(removed.coverUrl);
      }
      const remaining = prev.filter((t) => t.id !== trackId);
      if (trackId === currentTrackId && remaining.length > 0) {
        audioEngine.pause();
        setIsPlaying(false);
        setCurrentTrackId(remaining[0].id);
        setCurrentTime(0);
        setDuration(remaining[0].duration);
      }
      return remaining;
    });
  };

  const handleClearLocalTracks = () => {
    scanGenRef.current++;
    setScanProgress(null);
    setImportNotice(null);
    buffersRef.current.forEach((_, key) => {
      if (key.startsWith('local-') || key.startsWith('stem-')) buffersRef.current.delete(key);
    });
    const currentTrackObj = tracksRef.current.find((t) => t.id === currentTrackId);
    const currentIsLocal =
      currentTrackObj?.source === 'local' ||
      currentTrackId.startsWith('local-') ||
      currentTrackId.startsWith('stem-');
    if (currentIsLocal) {
      audioEngine.pause();
      setIsPlaying(false);
      setIsStemMode(false);
      setCurrentTime(0);
      setCurrentTrackId(DEMO_TRACK_DEFS[0].id);
      setDuration(DEMO_TRACK_DEFS[0].duration);
    }
    setTracks((prev) => {
      prev.forEach((t) => {
        if (t.source === 'local' && !t.isStem && t.coverIsObjectUrl && t.coverUrl) {
          URL.revokeObjectURL(t.coverUrl);
        }
      });
      return prev.filter((t) => t.source === 'demo');
    });
  };

  const handleSeparateTrack = useCallback(
    async (settings: StemSeparationSettings) => {
      if (!currentTrack || isSeparating) return;
      setIsSeparating(true);
      setErrorBanner(null);
      setSeparateProgress({ pct: 2, label: 'Décodage audio…' });

      try {
        audioEngine.ensureContext();
        const srcBuf = await ensureTrackBuffer(currentTrack);
        const result = await separateAudioIntoStems(currentTrack, srcBuf, {
          settings,
          onProgress: (pct, label) => setSeparateProgress({ pct, label }),
        });

        const freshMix = createDefaultStemMix();
        setStemSet(result);
        setStemMix(freshMix);
        setDuration(result.duration);
        setCurrentTime(0);
        setIsStemMode(true);

        audioEngine.loadStems(result.buffers, freshMix, true, 0);
        audioEngine.applyFx(fx);
        setIsPlaying(true);
      } catch {
        setErrorBanner(
          `Impossible de séparer les pistes de « ${currentTrack.title} ». Essayez un morceau plus court ou vérifiez le fichier.`
        );
      } finally {
        setIsSeparating(false);
        setSeparateProgress(null);
      }
    },
    [currentTrack, ensureTrackBuffer, fx, isSeparating]
  );

  const handleChangeStemMix = useCallback((next: StemMixState) => {
    setStemMix(next);
    audioEngine.setStemMix(next);
  }, []);

  const handleTogglePlayStems = useCallback(() => {
    if (!stemSet) return;
    if (isStemMode && audioEngine.isInStemMode()) {
      if (audioEngine.getIsPlaying()) {
        audioEngine.pause();
        setIsPlaying(false);
      } else {
        audioEngine.play();
        setIsPlaying(true);
      }
      return;
    }

    audioEngine.ensureContext();
    audioEngine.loadStems(stemSet.buffers, stemMix, true, 0);
    audioEngine.applyFx(fx);
    setIsStemMode(true);
    setDuration(stemSet.duration);
    setCurrentTime(0);
    setIsPlaying(true);
  }, [fx, isStemMode, stemMix, stemSet]);

  const handleSendStemToJukebox = useCallback(
    async (stemId: StemId | 'karaoke') => {
      if (!stemSet) return;
      try {
        let buf: AudioBuffer;
        let label: string;
        if (stemId === 'karaoke') {
          const karaokeMix = createDefaultStemMix();
          karaokeMix.vocals.muted = true;
          buf = await renderStemMixBuffer(stemSet, karaokeMix);
          label = 'Karaoké (sans voix)';
        } else {
          buf = stemSet.buffers[stemId];
          label = STEM_META.find((m) => m.id === stemId)?.label ?? stemId;
        }

        const newTrack: Track = {
          id: `stem-${Date.now()}-${stemId}`,
          title: `${stemSet.sourceTitle} — ${label}`,
          artist: stemSet.sourceArtist,
          album: 'Piste séparée',
          duration: buf.duration,
          source: 'local',
          isStem: true,
          stemLabel: label,
          virtualBuffer: buf,
          waveform: extractWaveform(buf, 96),
          coverUrl: stemSet.coverUrl,
          coverIsObjectUrl: false,
          formatLabel: 'STEM 44.1k',
          metadataLoaded: true,
        };

        setTracks((prev) => [newTrack, ...prev]);
        setImportNotice(`« ${label} » ajouté au Jukebox. Vous pouvez y appliquer les effets du Studio FX.`);
        await playTrack(newTrack, true);
      } catch {
        setErrorBanner('Impossible de préparer cette piste pour le Jukebox.');
      }
    },
    [playTrack, stemSet]
  );

  const handleUpdateLyrics = useCallback(
    (next: KaraokeLyrics | null) => {
      if (!currentTrack) return;
      const key = buildTrackLyricsKey(currentTrack);
      if (!next) {
        deleteSavedLyrics(key);
        setCurrentLyrics(null);
      } else {
        const stamped: KaraokeLyrics = { ...next, trackKey: key };
        saveLyrics(stamped);
        setCurrentLyrics(stamped);
      }
    },
    [currentTrack]
  );

  const handleToggleKaraokeMix = useCallback(() => {
    if (!stemSet || !currentTrack || stemSet.sourceTrackId !== currentTrack.id) return;
    const isMuted = stemMix.vocals.muted;
    const next: StemMixState = {
      ...stemMix,
      vocals: { ...stemMix.vocals, muted: !isMuted, solo: false },
    };
    setStemMix(next);
    if (!isStemMode || !audioEngine.isInStemMode()) {
      audioEngine.ensureContext();
      audioEngine.loadStems(stemSet.buffers, next, isPlaying, currentTime);
      audioEngine.applyFx(fx);
      setIsStemMode(true);
    } else {
      audioEngine.setStemMix(next);
    }
  }, [currentTime, currentTrack, fx, isPlaying, isStemMode, stemMix, stemSet]);

  const handleTranscribeCurrentTrack = useCallback(async () => {
    if (!currentTrack || isTranscribing) return;
    setIsTranscribing(true);
    setTranscribeError(null);
    try {
      audioEngine.ensureContext();
      // Prefer the isolated Vocals stem when already separated for cleaner transcription!
      const useVocalStem = stemSet && stemSet.sourceTrackId === currentTrack.id;
      const srcBuf = useVocalStem
        ? stemSet.buffers.vocals
        : await ensureTrackBuffer(currentTrack);

      const { base64, mimeType } = await encodeCompactMonoMp3ForTranscription(srcBuf, 300);

      const resp = await fetch('/api/karaoke/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType,
          title: currentTrack.title,
          artist: currentTrack.artist,
          durationSec: srcBuf.duration,
        }),
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data?.error || 'Impossible de transcrire cet audio.');
      }

      const rawLines = Array.isArray(data?.lines) ? data.lines : [];
      if (rawLines.length === 0) {
        setTranscribeError(
          'Aucune parole chantée détectée dans ce morceau. Essayez un MP3 avec voix ou importez un fichier .LRC.'
        );
        return;
      }

      const key = buildTrackLyricsKey(currentTrack);
      const normalized = normalizeLyricLines(rawLines, srcBuf.duration);
      const built: KaraokeLyrics = {
        trackKey: key,
        source: 'transcribed',
        offsetSec: 0,
        language: typeof data?.language === 'string' ? data.language : undefined,
        lines: normalized,
      };
      saveLyrics(built);
      setCurrentLyrics(built);

      // Automatically translate into French right underneath when the song isn't in French
      const lang = (built.language ?? '').toLowerCase();
      if (lang && lang !== 'none' && !lang.startsWith('fr')) {
        setImportNotice(
          `Paroles synchronisées détectées (${normalized.length} lignes). Traduction française en cours…`
        );
        void translateLyricsObject(built, currentTrack.title, currentTrack.artist);
      } else {
        setImportNotice(
          `Paroles synchronisées détectées (${normalized.length} lignes${
            useVocalStem ? ' depuis la piste Voix isolée' : ''
          }).`
        );
      }
    } catch (err) {
      setTranscribeError(
        err instanceof Error ? err.message : 'Erreur lors de la transcription audio.'
      );
    } finally {
      setIsTranscribing(false);
    }
  }, [currentTrack, ensureTrackBuffer, isTranscribing, stemSet]);

  const translateLyricsObject = useCallback(
    async (targetLyrics: KaraokeLyrics, title: string, artist: string) => {
      setIsTranslating(true);
      setTranscribeError(null);
      try {
        const resp = await fetch('/api/karaoke/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lines: targetLyrics.lines.map((l) => l.text),
            title,
            artist,
          }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          throw new Error(data?.error || 'Impossible de traduire les paroles en français.');
        }

        const translations = Array.isArray(data?.translations) ? data.translations : [];
        const updated: KaraokeLyrics = {
          ...targetLyrics,
          translationLang: 'fr',
          language:
            targetLyrics.language ||
            (typeof data?.detectedLanguage === 'string' ? data.detectedLanguage : undefined),
          lines: targetLyrics.lines.map((line, i) => ({
            ...line,
            translation: typeof translations[i] === 'string' ? translations[i] : line.translation,
          })),
        };
        saveLyrics(updated);
        if (currentTrackIdRef.current && buildTrackLyricsKey(tracksRef.current.find((t) => t.id === currentTrackIdRef.current) ?? tracksRef.current[0]) === targetLyrics.trackKey) {
          setCurrentLyrics(updated);
        }
        setImportNotice('Traduction française ajoutée sous chaque ligne du karaoké.');
      } catch (err) {
        setTranscribeError(
          err instanceof Error ? err.message : 'Erreur lors de la traduction française.'
        );
      } finally {
        setIsTranslating(false);
      }
    },
    []
  );

  const handleTranslateCurrentLyrics = useCallback(() => {
    if (!currentTrack || !currentLyrics || isTranslating) return;
    void translateLyricsObject(currentLyrics, currentTrack.title, currentTrack.artist);
  }, [currentLyrics, currentTrack, isTranslating, translateLyricsObject]);

  const handleFilteredTracksChange = useCallback((ids: string[]) => {
    filteredTrackIdsRef.current = ids;
  }, []);

  const handleFxChange = (next: FxState) => {
    setFx(next);
    setActivePresetId(null);
  };

  const handleApplyPreset = (preset: GlobalPreset) => {
    setFx(cloneFx(preset.fx));
    setActivePresetId(preset.id);
    if (fx.vocoder.micActive && !preset.fx.vocoder.enabled) {
      audioEngine.setMicModulator(false);
    }
  };

  const handleSavePreset = (name: string) => {
    const created: GlobalPreset = {
      id: `custom-${Date.now()}`,
      label: name,
      description: 'Ambiance personnalisée enregistrée localement.',
      fx: cloneFx(fx),
      custom: true,
    };
    setCustomPresets((prev) => [...prev, created]);
    setActivePresetId(created.id);
  };

  const handleDeletePreset = (id: string) => {
    setCustomPresets((prev) => prev.filter((p) => p.id !== id));
    if (activePresetId === id) setActivePresetId(null);
  };

  const handleToggleMic = async () => {
    setMicError(null);
    const next = !fx.vocoder.micActive;
    const res = await audioEngine.setMicModulator(next);
    if (!res.ok) {
      setMicError(res.error ?? 'Microphone indisponible.');
      return;
    }
    setFx((prev) => ({
      ...prev,
      vocoder: {
        ...prev.vocoder,
        micActive: next,
        enabled: next ? true : prev.vocoder.enabled,
      },
    }));
  };

  const cycleRepeat = () => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  };

  return (
    <div className="min-h-screen bg-[#111113] text-[#F4F4F0] flex flex-col">
      {/* Hidden global folder picker input */}
      <input
        ref={folderInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleImportDiscovered(collectAudioFilesFromInput(e.target.files));
            e.target.value = '';
          }
        }}
      />

      {/* Clean 3-zone Top Bar Contract */}
      <header
        className="sticky top-0 z-30 bg-[#111113]/95 backdrop-blur border-b border-[#23232A]"
        style={
          window.sonoreDesktop?.isElectron && window.sonoreDesktop.platform === 'darwin'
            ? ({ WebkitAppRegion: 'drag' } as React.CSSProperties)
            : undefined
        }
      >
        <div
          className={`max-w-[1380px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8 ${
            window.sonoreDesktop?.isElectron && window.sonoreDesktop.platform === 'darwin'
              ? 'pl-24'
              : ''
          }`}
        >
          {/* Zone 1: Brand wordmark only */}
          <button
            type="button"
            onClick={() => setActiveTab('deck')}
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
            className="font-display text-xl font-bold tracking-tight text-[#F4F4F0] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sonore
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
            className="flex items-center gap-5 sm:gap-7 text-sm font-medium"
          >
            {[
              { id: 'deck' as ActiveTab, label: 'Platine' },
              { id: 'karaoke' as ActiveTab, label: 'Karaoké' },
              { id: 'stems' as ActiveTab, label: 'Pistes' },
              { id: 'effects' as ActiveTab, label: 'Studio FX' },
              { id: 'library' as ActiveTab, label: 'Bibliothèque' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  activeTab === item.id
                    ? 'text-[#F4F4F0] border-[#E59A3D]'
                    : 'text-[#9B9BA4] hover:text-[#F4F4F0] border-transparent'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="shrink-0" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Importer dossier</span>
              <span className="sm:hidden">Dossier</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5 pb-24">
        {/* Always-visible live ID3 & now-playing banner window */}
        <LiveInfoBanner
          track={currentTrack}
          isPlaying={isPlaying}
          isLoadingTrack={isLoadingTrack}
          currentTime={currentTime}
          duration={duration}
          activeEffectsLabel={activeEffectsLabel || 'Son pur'}
          scanProgress={scanProgress}
          lyrics={currentLyrics}
          onOpenKaraoke={() => setActiveTab('karaoke')}
          onTogglePlay={handleTogglePlay}
          onPrev={handlePrev}
          onNext={() => handleNext(false)}
        />

        {errorBanner && (
          <div className="flex items-center justify-between gap-4 rounded-lg bg-[#2A1B1B] border border-[#5A2D2D] px-4 py-2.5 text-xs text-[#F28B82]">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="text-[#F4F4F0] hover:underline shrink-0 cursor-pointer"
            >
              Fermer
            </button>
          </div>
        )}
        {importNotice && !errorBanner && (
          <div className="flex items-center justify-between gap-4 rounded-lg bg-[#211C15] border border-[#5C4529] px-4 py-2.5 text-xs text-[#F7DFBA]">
            <span>{importNotice}</span>
            <button
              type="button"
              onClick={() => setImportNotice(null)}
              className="text-[#E59A3D] hover:underline shrink-0 cursor-pointer"
            >
              Fermer
            </button>
          </div>
        )}

        {/* PLATINE (Full Jukebox View) */}
        {activeTab === 'deck' && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Dominant focal Jukebox deck */}
              <section className="lg:col-span-8 rounded-xl bg-[#18181B] border border-[#2B2B33] p-5 sm:p-6 flex flex-col justify-between gap-6">
                {/* Turntable + Track Info */}
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                  {/* Vinyl & Sleeve art */}
                  <div className="relative shrink-0 w-44 h-44 sm:w-48 sm:h-48 flex items-center justify-center">
                    {/* Vinyl record peeking out on desktop */}
                    <div
                      className={`absolute w-40 h-40 sm:w-44 sm:h-44 rounded-full bg-[#0E0E10] border border-[#2F2F36] shadow-2xl flex items-center justify-center ${
                        isPlaying ? 'vinyl-spinning' : 'vinyl-paused'
                      }`}
                      style={{
                        backgroundImage:
                          'repeating-radial-gradient(circle at center, #141418 0px, #141418 2px, #0D0D10 3px, #0D0D10 5px)',
                      }}
                    >
                      <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-2 border-[#2A2A31] relative">
                        {currentTrack?.coverUrl ? (
                          <img
                            src={currentTrack.coverUrl}
                            alt={currentTrack.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#3B2E1E] to-[#1A1A20] flex items-center justify-center">
                            <Disc3 className="w-10 h-10 text-[#E59A3D]" />
                          </div>
                        )}
                      </div>
                      {/* Center spindle */}
                      <div className="absolute w-3.5 h-3.5 rounded-full bg-[#111113] border border-[#E59A3D]/60" />
                    </div>
                  </div>

                  {/* Metadata & Transport */}
                  <div className="flex-1 min-w-0 text-center sm:text-left space-y-4 w-full">
                    <div>
                      <p className="text-xs text-[#9B9BA4] mb-1">
                        {currentTrack?.source === 'local' ? currentTrack.formatLabel : 'Piste studio incluse'}
                        <span aria-hidden="true"> · </span>
                        {currentTrack?.album}
                      </p>
                      <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F4F0] text-balance truncate">
                        {currentTrack?.title ?? 'Aucune piste'}
                      </h1>
                      <p className="text-sm text-[#C8C8CE] mt-0.5 truncate">
                        {currentTrack?.artist}
                      </p>
                    </div>

                    {/* Transport buttons */}
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => setShuffle((s) => !s)}
                        aria-label="Lecture aléatoire"
                        aria-pressed={shuffle}
                        className={`p-2 rounded-lg transition-colors cursor-pointer ${
                          shuffle
                            ? 'text-[#E59A3D] bg-[#2C2419]'
                            : 'text-[#9B9BA4] hover:text-[#F4F4F0] hover:bg-[#23232A]'
                        }`}
                      >
                        <Shuffle className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={handlePrev}
                        aria-label="Piste précédente"
                        className="p-2.5 rounded-lg text-[#F4F4F0] hover:bg-[#23232A] transition-colors cursor-pointer"
                      >
                        <SkipBack className="w-5 h-5" />
                      </button>

                      <button
                        type="button"
                        onClick={handleTogglePlay}
                        aria-label={isPlaying ? 'Pause' : 'Lecture'}
                        disabled={isLoadingTrack}
                        className="w-12 h-12 rounded-full bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] flex items-center justify-center transition-transform active:scale-95 cursor-pointer disabled:opacity-60"
                      >
                        {isPlaying ? (
                          <Pause className="w-5 h-5 fill-[#111113]" />
                        ) : (
                          <Play className="w-5 h-5 fill-[#111113] ml-0.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleNext(false)}
                        aria-label="Piste suivante"
                        className="p-2.5 rounded-lg text-[#F4F4F0] hover:bg-[#23232A] transition-colors cursor-pointer"
                      >
                        <SkipForward className="w-5 h-5" />
                      </button>

                      <button
                        type="button"
                        onClick={cycleRepeat}
                        aria-label="Mode répétition"
                        className={`p-2 rounded-lg transition-colors cursor-pointer ${
                          repeat !== 'off'
                            ? 'text-[#E59A3D] bg-[#2C2419]'
                            : 'text-[#9B9BA4] hover:text-[#F4F4F0] hover:bg-[#23232A]'
                        }`}
                      >
                        {repeat === 'one' ? (
                          <Repeat1 className="w-4 h-4" />
                        ) : (
                          <Repeat className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    {/* Volume & Speed row */}
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-5 pt-1">
                      <div className="flex items-center gap-2 min-w-[148px]">
                        <button
                          type="button"
                          onClick={() => setMuted((m) => !m)}
                          aria-label={muted ? 'Rétablir le son' : 'Couper le son'}
                          className="text-[#9B9BA4] hover:text-[#F4F4F0] cursor-pointer"
                        >
                          {muted || volume === 0 ? (
                            <VolumeX className="w-4 h-4" />
                          ) : (
                            <Volume2 className="w-4 h-4" />
                          )}
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.01}
                          value={muted ? 0 : volume}
                          aria-label="Volume principal"
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            setVolume(v);
                            if (v > 0 && muted) setMuted(false);
                          }}
                          className="studio-slider w-24"
                        />
                        <span className="text-[11px] font-mono-tabular text-[#9B9BA4] w-8 text-right">
                          {muted ? '0%' : `${Math.round(volume * 100)}%`}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs text-[#9B9BA4]">Vitesse</span>
                        <div className="flex items-center gap-0.5 bg-[#111113] p-0.5 rounded-md border border-[#2A2A31]">
                          {[0.75, 1, 1.25, 1.5].map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setPlaybackRate(r)}
                              className={`px-2 py-0.5 text-[11px] font-mono-tabular rounded transition-colors cursor-pointer whitespace-nowrap ${
                                Math.abs(playbackRate - r) < 0.01
                                  ? 'bg-[#2A2A32] text-[#F4F4F0]'
                                  : 'text-[#9B9BA4] hover:text-[#F4F4F0]'
                              }`}
                            >
                              {r}×
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveTab('karaoke')}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-[#32323B] bg-[#1C1C21] hover:border-[#E59A3D] text-xs font-medium text-[#F4F4F0] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Mic className="w-3.5 h-3.5 text-[#E59A3D]" />
                        Karaoké
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('stems')}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-[#32323B] bg-[#1C1C21] hover:border-[#E59A3D] text-xs font-medium text-[#F4F4F0] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Scissors className="w-3.5 h-3.5 text-[#E59A3D]" />
                        Séparer pistes
                      </button>
                    </div>
                  </div>
                </div>

                {/* Real Waveform Timeline */}
                <WaveformSeek
                  waveform={currentTrack?.waveform ?? []}
                  currentTime={currentTime}
                  duration={duration}
                  onSeek={(sec) => {
                    audioEngine.seek(sec);
                    setCurrentTime(sec);
                  }}
                />

                {/* Post-FX Visualizer */}
                <Visualizer
                  mode={visualizerMode}
                  isPlaying={isPlaying}
                  onModeChange={setVisualizerMode}
                />
              </section>

              {/* Queue & Dropzone sidebar */}
              <div className="lg:col-span-4">
                <LibraryPanel
                  compact
                  tracks={tracks}
                  currentTrackId={currentTrackId}
                  isPlaying={isPlaying}
                  isImporting={isImporting}
                  scanProgress={scanProgress}
                  onSelectTrack={handleSelectTrack}
                  onRemoveTrack={handleRemoveTrack}
                  onClearLocalTracks={handleClearLocalTracks}
                  onImportDiscovered={handleImportDiscovered}
                  onFilteredTracksChange={handleFilteredTracksChange}
                />
              </div>
            </div>

            {/* Studio Effects Rack right below */}
            <EffectsRack
              fx={fx}
              globalPresets={allPresets}
              activePresetId={activePresetId}
              micError={micError}
              onChangeFx={handleFxChange}
              onApplyPreset={handleApplyPreset}
              onSavePreset={handleSavePreset}
              onDeletePreset={handleDeletePreset}
              onToggleMic={handleToggleMic}
            />
          </>
        )}

        {/* KARAOKE (Word-by-word highlighted lyrics stage) */}
        {activeTab === 'karaoke' && (
          <KaraokeView
            track={currentTrack}
            lyrics={currentLyrics}
            currentTime={currentTime}
            duration={isStemMode && stemSet ? stemSet.duration : duration}
            isPlaying={isPlaying}
            stemSet={stemSet}
            isKaraokeMixActive={isStemMode && stemMix.vocals.muted}
            isTranscribing={isTranscribing}
            isTranslating={isTranslating}
            transcribeError={transcribeError}
            onTogglePlay={handleTogglePlay}
            onSeek={(sec) => {
              audioEngine.seek(sec);
              setCurrentTime(sec);
            }}
            onUpdateLyrics={handleUpdateLyrics}
            onTranscribe={handleTranscribeCurrentTrack}
            onTranslate={handleTranslateCurrentLyrics}
            onToggleKaraokeMix={handleToggleKaraokeMix}
            onClearTranscribeError={() => setTranscribeError(null)}
          />
        )}

        {/* PISTES (Multi-Stem Separation & MP3/WAV/Video Export) */}
        {activeTab === 'stems' && (
          <StemStudio
            currentTrack={currentTrack}
            stemSet={stemSet}
            stemMix={stemMix}
            isStemPlaying={isStemMode && isPlaying}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={isStemMode && stemSet ? stemSet.duration : duration}
            isSeparating={isSeparating}
            separateProgress={separateProgress}
            lyrics={currentLyrics}
            onSeparate={handleSeparateTrack}
            onChangeMix={handleChangeStemMix}
            onTogglePlayStems={handleTogglePlayStems}
            onSeek={(sec) => {
              audioEngine.seek(sec);
              setCurrentTime(sec);
            }}
            onSendStemToJukebox={handleSendStemToJukebox}
          />
        )}

        {/* STUDIO FX FULL VIEW */}
        {activeTab === 'effects' && (
          <div className="space-y-6">
            <section className="rounded-xl bg-[#18181B] border border-[#2B2B33] p-5">
              <Visualizer
                mode={visualizerMode}
                isPlaying={isPlaying}
                onModeChange={setVisualizerMode}
              />
            </section>
            <EffectsRack
              fx={fx}
              globalPresets={allPresets}
              activePresetId={activePresetId}
              micError={micError}
              onChangeFx={handleFxChange}
              onApplyPreset={handleApplyPreset}
              onSavePreset={handleSavePreset}
              onDeletePreset={handleDeletePreset}
              onToggleMic={handleToggleMic}
              initialFocus="vocoder"
            />
          </div>
        )}

        {/* LIBRARY FULL VIEW */}
        {activeTab === 'library' && (
          <LibraryPanel
            tracks={tracks}
            currentTrackId={currentTrackId}
            isPlaying={isPlaying}
            isImporting={isImporting}
            scanProgress={scanProgress}
            onSelectTrack={(t) => {
              handleSelectTrack(t);
            }}
            onRemoveTrack={handleRemoveTrack}
            onClearLocalTracks={handleClearLocalTracks}
            onImportDiscovered={handleImportDiscovered}
            onFilteredTracksChange={handleFilteredTracksChange}
          />
        )}
      </main>

      {/* Persistent Compact Mini-Player Bar on secondary tabs */}
      {activeTab !== 'deck' && currentTrack && (
        <div className="fixed bottom-0 inset-x-0 z-30 bg-[#151518]/95 backdrop-blur border-t border-[#2A2A31]">
          <div className="max-w-[1380px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-md overflow-hidden bg-[#26262C] shrink-0">
                {currentTrack.coverUrl ? (
                  <img
                    src={currentTrack.coverUrl}
                    alt={currentTrack.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Disc3 className="w-5 h-5 text-[#E59A3D]" />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#F4F4F0] truncate">
                  {currentTrack.title}
                </p>
                <p className="text-xs text-[#9B9BA4] truncate">
                  {currentTrack.artist} · {formatTime(currentTime)} / {formatTime(duration)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Piste précédente"
                className="p-2 rounded-lg text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Pause' : 'Lecture'}
                className="w-9 h-9 rounded-full bg-[#E59A3D] text-[#111113] flex items-center justify-center cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-[#111113]" />
                ) : (
                  <Play className="w-4 h-4 fill-[#111113] ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleNext(false)}
                aria-label="Piste suivante"
                className="p-2 rounded-lg text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mac install & offline footer (hidden when mini-player covers bottom on secondary tabs) */}
      <div className={activeTab !== 'deck' ? 'pb-16' : ''}>
        <MacInstallFooterBar />
      </div>
    </div>
  );
}
```

### `src/audio/audioEngine.ts`
_Moteur Web Audio temps réel : 8 modules DSP + lecture 4 pistes synchronisées_

```ts
import type { FxState, ReverbSpace, StemId, StemMixState } from '../types/audio';
import { midiToFreq } from '../utils/format';
import { EQ_FREQUENCIES } from './presets';

// 12 logarithmic vocoder band center frequencies spanning speech & synth presence
const VOCODER_BANDS = [120, 210, 320, 470, 660, 920, 1280, 1750, 2400, 3300, 4600, 6600];

function makeSaturationCurve(drive: number): Float32Array<ArrayBuffer> {
  const n = 2048;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const k = 1 + drive * 28;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

function makeBitcrushCurve(bitDepth: number): Float32Array<ArrayBuffer> {
  const n = 2048;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const bits = Math.max(2, Math.min(16, Math.round(bitDepth)));
  if (bits >= 16) {
    for (let i = 0; i < n; i++) {
      curve[i] = (i * 2) / n - 1;
    }
    return curve;
  }
  const steps = Math.pow(2, bits - 1);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.round(x * steps) / steps;
  }
  return curve;
}

function makeRectifierCurve(): Float32Array<ArrayBuffer> {
  const n = 1024;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.abs(x);
  }
  return curve;
}

function generateImpulseResponse(
  ctx: AudioContext,
  space: ReverbSpace,
  decay: number,
  damping: number
): AudioBuffer {
  const sr = ctx.sampleRate;
  const length = Math.max(Math.floor(sr * 0.3), Math.floor(sr * Math.min(6, Math.max(0.4, decay))));
  const ir = ctx.createBuffer(2, length, sr);

  const dampRatio = Math.max(0.15, Math.min(0.95, damping / 16000));

  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let lpState = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      let env = Math.pow(1 - t, space === 'cathedral' ? 2.4 : space === 'studio' ? 3.2 : 2.7);
      let sample = Math.random() * 2 - 1;

      if (space === 'spring') {
        // Metallic chirp spring modulation
        const chirp = Math.sin(i * 0.045 + Math.sin(i * 0.0009) * 18);
        sample = sample * 0.65 + chirp * 0.35 * Math.pow(1 - t, 1.8);
      } else if (space === 'plate') {
        // Dense smooth bright onset
        if (i < sr * 0.015) env *= i / (sr * 0.015);
      } else if (space === 'hall' || space === 'cathedral') {
        // Short pre-delay for spacious realism
        const pre = Math.floor(sr * (space === 'cathedral' ? 0.032 : 0.018));
        if (i < pre) {
          data[i] = 0;
          continue;
        }
      }

      // Simple 1-pole damping lowpass
      lpState = lpState + (sample - lpState) * (dampRatio * (1 - t * 0.65));
      data[i] = lpState * env;
    }
  }
  return ir;
}

function generateVinylCrackleBuffer(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = sr * 4;
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // Gentle warm tape/vinyl hiss
      const hiss = (Math.random() * 2 - 1) * 0.012;
      last = last * 0.92 + hiss * 0.08;
      // Sparse crackle & dust pops
      let pop = 0;
      const r = Math.random();
      if (r > 0.99945) pop = (Math.random() * 2 - 1) * 0.45;
      else if (r > 0.9982) pop = (Math.random() * 2 - 1) * 0.11;
      data[i] = Math.max(-1, Math.min(1, last * 4.5 + pop));
    }
  }
  return buf;
}

export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private currentBuffer: AudioBuffer | null = null;
  // Multi-stem synchronized playback mode
  private stemMode = false;
  private stemBuffers: Record<StemId, AudioBuffer> | null = null;
  private stemMix: StemMixState | null = null;
  private stemSources: Partial<Record<StemId, AudioBufferSourceNode>> = {};
  private stemGains: Partial<Record<StemId, GainNode>> = {};
  private stemPanners: Partial<Record<StemId, StereoPannerNode>> = {};
  private isPlaying = false;
  private startContextTime = 0;
  private pauseOffset = 0;
  private playbackRate = 1;
  private volume = 0.85;
  private muted = false;
  private onEndedCallback: (() => void) | null = null;

  // DSP graph nodes
  private inputBus: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private eqNodes: BiquadFilterNode[] = [];

  // Lo-fi / Saturation / Vinyl
  private lofiDryGain: GainNode | null = null;
  private lofiWetGain: GainNode | null = null;
  private satShaper: WaveShaperNode | null = null;
  private crushShaper: WaveShaperNode | null = null;
  private vinylSource: AudioBufferSourceNode | null = null;
  private vinylGain: GainNode | null = null;

  // 12-band Channel Vocoder
  private vocDryGain: GainNode | null = null;
  private vocWetGain: GainNode | null = null;
  private vocModInput: GainNode | null = null;
  private vocModBus: GainNode | null = null;
  private vocCarrierGain: GainNode | null = null;
  private vocCarrierOscs: OscillatorNode[] = [];
  private vocModFilters: BiquadFilterNode[] = [];
  private vocCarFilters: BiquadFilterNode[] = [];
  private vocBandGains: GainNode[] = [];
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private lastVocConfig = { pitch: -1, waveform: '', useHarmonicChord: false };

  // Chorus / Tremolo modulation
  private modInput: GainNode | null = null;
  private chorusDry: GainNode | null = null;
  private chorusWet: GainNode | null = null;
  private chorusDelayL: DelayNode | null = null;
  private chorusDelayR: DelayNode | null = null;
  private chorusLfo: OscillatorNode | null = null;
  private chorusDepthL: GainNode | null = null;
  private chorusDepthR: GainNode | null = null;
  private tremoloGain: GainNode | null = null;
  private tremoloLfo: OscillatorNode | null = null;
  private tremoloDepthGain: GainNode | null = null;

  // Delay (Stereo / Ping-Pong)
  private delayInput: GainNode | null = null;
  private delayDry: GainNode | null = null;
  private delayWet: GainNode | null = null;
  private delayNodeL: DelayNode | null = null;
  private delayNodeR: DelayNode | null = null;
  private delayFbL: GainNode | null = null;
  private delayFbR: GainNode | null = null;
  private delayToneL: BiquadFilterNode | null = null;
  private delayToneR: BiquadFilterNode | null = null;
  private delayOutputMerge: ChannelMergerNode | null = null;

  // Reverb (Convolution)
  private revInput: GainNode | null = null;
  private revDry: GainNode | null = null;
  private revWet: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private revDampFilter: BiquadFilterNode | null = null;
  private lastIrKey = '';

  // Compressor + Output
  private compInput: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private makeupGain: GainNode | null = null;
  private masterGain: GainNode | null = null;

  // Analysers
  public mainAnalyser: AnalyserNode | null = null;
  public leftAnalyser: AnalyserNode | null = null;
  public rightAnalyser: AnalyserNode | null = null;

  private lastFx: FxState | null = null;

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.buildGraph(this.ctx);
      if (this.lastFx) {
        this.applyFx(this.lastFx);
      }
      this.applyMasterVolume();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getSampleRate(): number {
    return this.ctx?.sampleRate ?? 44100;
  }

  public setOnEnded(cb: (() => void) | null) {
    this.onEndedCallback = cb;
  }

  private buildGraph(ctx: AudioContext) {
    // 1. Input -> Multimode Filter
    this.inputBus = ctx.createGain();
    this.filterNode = ctx.createBiquadFilter();
    this.filterNode.type = 'lowpass';
    this.filterNode.frequency.value = 20000;
    this.filterNode.Q.value = 0.7;
    this.inputBus.connect(this.filterNode);

    // 2. 10-band EQ chain
    let prev: AudioNode = this.filterNode;
    this.eqNodes = EQ_FREQUENCIES.map((freq, idx) => {
      const f = ctx.createBiquadFilter();
      if (idx === 0) f.type = 'lowshelf';
      else if (idx === EQ_FREQUENCIES.length - 1) f.type = 'highshelf';
      else f.type = 'peaking';
      f.frequency.value = freq;
      f.Q.value = 1.4;
      f.gain.value = 0;
      prev.connect(f);
      prev = f;
      return f;
    });

    // 3. Lo-Fi / Saturation / Bitcrusher / Vinyl
    const lofiSplit = prev;
    const lofiSum = ctx.createGain();
    this.lofiDryGain = ctx.createGain();
    this.lofiWetGain = ctx.createGain();
    this.satShaper = ctx.createWaveShaper();
    this.satShaper.oversample = '2x';
    this.satShaper.curve = makeSaturationCurve(0);
    this.crushShaper = ctx.createWaveShaper();
    this.crushShaper.curve = makeBitcrushCurve(16);

    lofiSplit.connect(this.lofiDryGain);
    this.lofiDryGain.connect(lofiSum);

    lofiSplit.connect(this.satShaper);
    this.satShaper.connect(this.crushShaper);
    this.crushShaper.connect(this.lofiWetGain);
    this.lofiWetGain.connect(lofiSum);

    // Looping vinyl crackle generator
    this.vinylGain = ctx.createGain();
    this.vinylGain.gain.value = 0;
    this.vinylSource = ctx.createBufferSource();
    this.vinylSource.buffer = generateVinylCrackleBuffer(ctx);
    this.vinylSource.loop = true;
    this.vinylSource.connect(this.vinylGain);
    this.vinylGain.connect(lofiSum);
    this.vinylSource.start();

    // 4. 12-band Channel Vocoder
    const vocSum = ctx.createGain();
    this.vocDryGain = ctx.createGain();
    this.vocWetGain = ctx.createGain();
    this.vocModInput = ctx.createGain();
    this.vocModBus = ctx.createGain();
    this.vocCarrierGain = ctx.createGain();
    this.vocCarrierGain.gain.value = 0.25;

    lofiSum.connect(this.vocDryGain);
    this.vocDryGain.connect(vocSum);

    lofiSum.connect(this.vocModInput);
    this.vocModInput.connect(this.vocModBus);

    const rectifierCurve = makeRectifierCurve();
    this.vocModFilters = [];
    this.vocCarFilters = [];
    this.vocBandGains = [];

    VOCODER_BANDS.forEach((centerFreq) => {
      // Modulator analysis band
      const modBp = ctx.createBiquadFilter();
      modBp.type = 'bandpass';
      modBp.frequency.value = centerFreq;
      modBp.Q.value = 8;
      this.vocModBus!.connect(modBp);

      // Envelope follower: full-wave rectify + smooth LPF
      const rect = ctx.createWaveShaper();
      rect.curve = rectifierCurve;
      const envLp = ctx.createBiquadFilter();
      envLp.type = 'lowpass';
      envLp.frequency.value = 34;

      const envScale = ctx.createGain();
      envScale.gain.value = 4.2;

      modBp.connect(rect);
      rect.connect(envLp);
      envLp.connect(envScale);

      // Carrier synthesis band
      const carBp = ctx.createBiquadFilter();
      carBp.type = 'bandpass';
      carBp.frequency.value = centerFreq;
      carBp.Q.value = 8;
      this.vocCarrierGain!.connect(carBp);

      const bandOut = ctx.createGain();
      bandOut.gain.value = 0;

      envScale.connect(bandOut.gain);
      carBp.connect(bandOut);
      bandOut.connect(this.vocWetGain!);

      this.vocModFilters.push(modBp);
      this.vocCarFilters.push(carBp);
      this.vocBandGains.push(bandOut);
    });

    this.vocWetGain.connect(vocSum);

    // 5. Modulation (Chorus + Tremolo)
    this.modInput = vocSum;
    const modSum = ctx.createGain();
    this.chorusDry = ctx.createGain();
    this.chorusWet = ctx.createGain();
    this.chorusDelayL = ctx.createDelay(0.1);
    this.chorusDelayR = ctx.createDelay(0.1);
    this.chorusDelayL.delayTime.value = 0.018;
    this.chorusDelayR.delayTime.value = 0.025;

    this.chorusLfo = ctx.createOscillator();
    this.chorusLfo.type = 'sine';
    this.chorusLfo.frequency.value = 1.1;
    this.chorusDepthL = ctx.createGain();
    this.chorusDepthR = ctx.createGain();
    this.chorusDepthL.gain.value = 0;
    this.chorusDepthR.gain.value = 0;

    this.chorusLfo.connect(this.chorusDepthL);
    this.chorusLfo.connect(this.chorusDepthR);
    this.chorusDepthL.connect(this.chorusDelayL.delayTime);
    this.chorusDepthR.connect(this.chorusDelayR.delayTime);
    this.chorusLfo.start();

    const chMerger = ctx.createChannelMerger(2);
    this.modInput.connect(this.chorusDry);
    this.chorusDry.connect(modSum);

    this.modInput.connect(this.chorusDelayL);
    this.modInput.connect(this.chorusDelayR);
    this.chorusDelayL.connect(chMerger, 0, 0);
    this.chorusDelayR.connect(chMerger, 0, 1);
    chMerger.connect(this.chorusWet);
    this.chorusWet.connect(modSum);

    // Tremolo
    this.tremoloGain = ctx.createGain();
    this.tremoloGain.gain.value = 1;
    this.tremoloLfo = ctx.createOscillator();
    this.tremoloLfo.type = 'sine';
    this.tremoloLfo.frequency.value = 4.2;
    this.tremoloDepthGain = ctx.createGain();
    this.tremoloDepthGain.gain.value = 0;
    this.tremoloLfo.connect(this.tremoloDepthGain);
    this.tremoloDepthGain.connect(this.tremoloGain.gain);
    this.tremoloLfo.start();

    modSum.connect(this.tremoloGain);

    // 6. Stereo / Ping-Pong Delay
    this.delayInput = this.tremoloGain;
    const delaySum = ctx.createGain();
    this.delayDry = ctx.createGain();
    this.delayWet = ctx.createGain();
    this.delayNodeL = ctx.createDelay(1.2);
    this.delayNodeR = ctx.createDelay(1.2);
    this.delayFbL = ctx.createGain();
    this.delayFbR = ctx.createGain();
    this.delayToneL = ctx.createBiquadFilter();
    this.delayToneR = ctx.createBiquadFilter();
    this.delayToneL.type = 'lowpass';
    this.delayToneR.type = 'lowpass';
    this.delayOutputMerge = ctx.createChannelMerger(2);

    this.delayInput.connect(this.delayDry);
    this.delayDry.connect(delaySum);

    this.delayInput.connect(this.delayNodeL);
    this.delayNodeL.connect(this.delayToneL);
    this.delayToneL.connect(this.delayFbL);
    this.delayFbL.connect(this.delayNodeR);

    this.delayNodeR.connect(this.delayToneR);
    this.delayToneR.connect(this.delayFbR);
    this.delayFbR.connect(this.delayNodeL);

    this.delayToneL.connect(this.delayOutputMerge, 0, 0);
    this.delayToneR.connect(this.delayOutputMerge, 0, 1);
    this.delayOutputMerge.connect(this.delayWet);
    this.delayWet.connect(delaySum);

    // 7. Convolution Reverb
    this.revInput = delaySum;
    const revSum = ctx.createGain();
    this.revDry = ctx.createGain();
    this.revWet = ctx.createGain();
    this.convolver = ctx.createConvolver();
    this.revDampFilter = ctx.createBiquadFilter();
    this.revDampFilter.type = 'lowpass';
    this.revDampFilter.frequency.value = 6000;

    this.revInput.connect(this.revDry);
    this.revDry.connect(revSum);

    this.revInput.connect(this.convolver);
    this.convolver.connect(this.revDampFilter);
    this.revDampFilter.connect(this.revWet);
    this.revWet.connect(revSum);

    // 8. Compressor / Limiter + Makeup Gain
    this.compInput = revSum;
    this.compressor = ctx.createDynamicsCompressor();
    this.makeupGain = ctx.createGain();
    this.compInput.connect(this.compressor);
    this.compressor.connect(this.makeupGain);

    // 9. Master Gain & Analysers
    this.masterGain = ctx.createGain();
    this.mainAnalyser = ctx.createAnalyser();
    this.mainAnalyser.fftSize = 2048;
    this.mainAnalyser.smoothingTimeConstant = 0.82;

    const splitter = ctx.createChannelSplitter(2);
    this.leftAnalyser = ctx.createAnalyser();
    this.rightAnalyser = ctx.createAnalyser();
    this.leftAnalyser.fftSize = 256;
    this.rightAnalyser.fftSize = 256;
    this.leftAnalyser.smoothingTimeConstant = 0.72;
    this.rightAnalyser.smoothingTimeConstant = 0.72;

    this.makeupGain.connect(this.masterGain);
    this.masterGain.connect(this.mainAnalyser);
    this.masterGain.connect(splitter);
    splitter.connect(this.leftAnalyser, 0);
    splitter.connect(this.rightAnalyser, 1);
    this.mainAnalyser.connect(ctx.destination);
  }

  private rebuildVocoderCarriers(enabled: boolean, pitch: number, waveform: string, useHarmonicChord: boolean) {
    if (!this.ctx || !this.vocCarrierGain) return;
    const key = `${enabled}-${pitch}-${waveform}-${useHarmonicChord}`;
    if (
      this.lastVocConfig.pitch === pitch &&
      this.lastVocConfig.waveform === waveform &&
      this.lastVocConfig.useHarmonicChord === useHarmonicChord &&
      (enabled ? this.vocCarrierOscs.length > 0 : this.vocCarrierOscs.length === 0)
    ) {
      return;
    }

    // Stop existing oscillators
    this.vocCarrierOscs.forEach((o) => {
      try {
        o.stop();
        o.disconnect();
      } catch {
        // ignore
      }
    });
    this.vocCarrierOscs = [];
    this.lastVocConfig = { pitch, waveform, useHarmonicChord };
    void key;

    if (!enabled) return;

    const intervals = useHarmonicChord || waveform === 'chord' ? [0, 7, 12, 15] : [0, 12];
    const oscType: OscillatorType = waveform === 'chord' ? 'sawtooth' : (waveform as OscillatorType);
    const perOscGain = this.ctx.createGain();
    perOscGain.gain.value = 0.45 / intervals.length;
    perOscGain.connect(this.vocCarrierGain);

    intervals.forEach((semi, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = oscType;
      osc.frequency.value = midiToFreq(pitch + semi);
      osc.detune.value = (idx - 1) * 5.5;
      osc.connect(perOscGain);
      osc.start();
      this.vocCarrierOscs.push(osc);
    });
  }

  public async setMicModulator(active: boolean): Promise<{ ok: boolean; error?: string }> {
    const ctx = this.ensureContext();
    if (!active) {
      if (this.micSource) {
        try {
          this.micSource.disconnect();
        } catch {
          // ignore
        }
        this.micSource = null;
      }
      if (this.micStream) {
        this.micStream.getTracks().forEach((t) => t.stop());
        this.micStream = null;
      }
      if (this.vocModInput && this.lastFx?.vocoder.enabled) {
        this.vocModInput.gain.setTargetAtTime(this.lastFx.vocoder.modulatorGain, ctx.currentTime, 0.02);
      }
      return { ok: true };
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      return { ok: false, error: 'Le microphone n’est pas disponible sur ce navigateur.' };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.micStream = stream;
      this.micSource = ctx.createMediaStreamSource(stream);
      if (this.vocModBus) {
        this.micSource.connect(this.vocModBus);
      }
      // Duck music modulator slightly so mic leads the vocoder clearly
      if (this.vocModInput) {
        this.vocModInput.gain.setTargetAtTime(0.25, ctx.currentTime, 0.03);
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Accès au microphone refusé. Vérifiez les permissions du navigateur.' };
    }
  }

  public applyFx(fx: FxState) {
    this.lastFx = fx;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Filter
    if (this.filterNode) {
      if (fx.filter.enabled) {
        this.filterNode.type = fx.filter.type;
        this.filterNode.frequency.setTargetAtTime(Math.max(40, Math.min(20000, fx.filter.frequency)), now, 0.015);
        this.filterNode.Q.setTargetAtTime(fx.filter.q, now, 0.015);
      } else {
        this.filterNode.type = 'lowpass';
        this.filterNode.frequency.setTargetAtTime(20000, now, 0.02);
        this.filterNode.Q.setTargetAtTime(0.7, now, 0.02);
      }
    }

    // 10-band EQ
    this.eqNodes.forEach((node, idx) => {
      const target = fx.eq.enabled ? (fx.eq.bands[idx] ?? 0) : 0;
      node.gain.setTargetAtTime(target, now, 0.015);
    });

    // Lo-Fi / Saturation / Bitcrusher / Vinyl
    if (this.lofiDryGain && this.lofiWetGain && this.satShaper && this.crushShaper && this.vinylGain) {
      if (fx.lofi.enabled) {
        this.satShaper.curve = makeSaturationCurve(fx.lofi.drive);
        this.crushShaper.curve = makeBitcrushCurve(fx.lofi.bitDepth);
        this.lofiDryGain.gain.setTargetAtTime(1 - fx.lofi.mix * 0.85, now, 0.02);
        this.lofiWetGain.gain.setTargetAtTime(fx.lofi.mix * 0.9, now, 0.02);
        this.vinylGain.gain.setTargetAtTime(this.isPlaying ? fx.lofi.vinylCrackle * 0.35 : 0, now, 0.05);
      } else {
        this.lofiDryGain.gain.setTargetAtTime(1, now, 0.02);
        this.lofiWetGain.gain.setTargetAtTime(0, now, 0.02);
        this.vinylGain.gain.setTargetAtTime(0, now, 0.04);
      }
    }

    // Vocoder
    if (this.vocDryGain && this.vocWetGain && this.vocModInput) {
      this.rebuildVocoderCarriers(
        fx.vocoder.enabled,
        fx.vocoder.pitch,
        fx.vocoder.waveform,
        fx.vocoder.useHarmonicChord
      );
      if (fx.vocoder.enabled) {
        this.vocDryGain.gain.setTargetAtTime(1 - fx.vocoder.mix, now, 0.02);
        this.vocWetGain.gain.setTargetAtTime(fx.vocoder.mix * 2.1, now, 0.02);
        this.vocModInput.gain.setTargetAtTime(
          this.micSource ? 0.25 : fx.vocoder.modulatorGain,
          now,
          0.02
        );
        this.vocModFilters.forEach((f) => f.Q.setTargetAtTime(fx.vocoder.q, now, 0.02));
        this.vocCarFilters.forEach((f) => f.Q.setTargetAtTime(fx.vocoder.q, now, 0.02));
      } else {
        this.vocDryGain.gain.setTargetAtTime(1, now, 0.02);
        this.vocWetGain.gain.setTargetAtTime(0, now, 0.02);
      }
    }

    // Modulation (Chorus + Tremolo)
    if (
      this.chorusDry &&
      this.chorusWet &&
      this.chorusLfo &&
      this.chorusDepthL &&
      this.chorusDepthR &&
      this.tremoloLfo &&
      this.tremoloDepthGain
    ) {
      if (fx.modulation.enabled) {
        this.chorusLfo.frequency.setTargetAtTime(fx.modulation.chorusRate, now, 0.03);
        const depthSec = fx.modulation.chorusDepth * 0.0055;
        this.chorusDepthL.gain.setTargetAtTime(depthSec, now, 0.03);
        this.chorusDepthR.gain.setTargetAtTime(-depthSec, now, 0.03);
        this.chorusDry.gain.setTargetAtTime(1 - fx.modulation.chorusMix * 0.45, now, 0.02);
        this.chorusWet.gain.setTargetAtTime(fx.modulation.chorusMix * 0.72, now, 0.02);

        this.tremoloLfo.frequency.setTargetAtTime(fx.modulation.tremoloRate, now, 0.03);
        this.tremoloDepthGain.gain.setTargetAtTime(fx.modulation.tremoloDepth * 0.48, now, 0.03);
      } else {
        this.chorusDry.gain.setTargetAtTime(1, now, 0.02);
        this.chorusWet.gain.setTargetAtTime(0, now, 0.02);
        this.chorusDepthL.gain.setTargetAtTime(0, now, 0.02);
        this.chorusDepthR.gain.setTargetAtTime(0, now, 0.02);
        this.tremoloDepthGain.gain.setTargetAtTime(0, now, 0.02);
      }
    }

    // Delay
    if (
      this.delayDry &&
      this.delayWet &&
      this.delayNodeL &&
      this.delayNodeR &&
      this.delayFbL &&
      this.delayFbR &&
      this.delayToneL &&
      this.delayToneR
    ) {
      if (fx.delay.enabled) {
        const tL = fx.delay.time;
        const tR = fx.delay.pingPong ? fx.delay.time * 0.75 : fx.delay.time;
        this.delayNodeL.delayTime.setTargetAtTime(tL, now, 0.035);
        this.delayNodeR.delayTime.setTargetAtTime(tR, now, 0.035);
        this.delayFbL.gain.setTargetAtTime(fx.delay.feedback, now, 0.02);
        this.delayFbR.gain.setTargetAtTime(fx.delay.feedback, now, 0.02);
        this.delayToneL.frequency.setTargetAtTime(fx.delay.tone, now, 0.03);
        this.delayToneR.frequency.setTargetAtTime(fx.delay.tone, now, 0.03);
        this.delayDry.gain.setTargetAtTime(1, now, 0.02);
        this.delayWet.gain.setTargetAtTime(fx.delay.mix * 0.85, now, 0.02);
      } else {
        this.delayDry.gain.setTargetAtTime(1, now, 0.02);
        this.delayWet.gain.setTargetAtTime(0, now, 0.02);
        this.delayFbL.gain.setTargetAtTime(0, now, 0.02);
        this.delayFbR.gain.setTargetAtTime(0, now, 0.02);
      }
    }

    // Reverb
    if (this.revDry && this.revWet && this.convolver && this.revDampFilter) {
      const irKey = `${fx.reverb.space}-${fx.reverb.decay.toFixed(1)}-${Math.round(fx.reverb.damping / 250)}`;
      if (fx.reverb.enabled && irKey !== this.lastIrKey) {
        this.convolver.buffer = generateImpulseResponse(
          this.ctx,
          fx.reverb.space,
          fx.reverb.decay,
          fx.reverb.damping
        );
        this.lastIrKey = irKey;
      }
      this.revDampFilter.frequency.setTargetAtTime(fx.reverb.damping, now, 0.03);
      if (fx.reverb.enabled) {
        this.revDry.gain.setTargetAtTime(1 - fx.reverb.mix * 0.45, now, 0.03);
        this.revWet.gain.setTargetAtTime(fx.reverb.mix * 0.95, now, 0.03);
      } else {
        this.revDry.gain.setTargetAtTime(1, now, 0.03);
        this.revWet.gain.setTargetAtTime(0, now, 0.03);
      }
    }

    // Compressor / Limiter
    if (this.compressor && this.makeupGain) {
      if (fx.compressor.enabled) {
        this.compressor.threshold.setTargetAtTime(fx.compressor.threshold, now, 0.02);
        this.compressor.ratio.setTargetAtTime(fx.compressor.ratio, now, 0.02);
        this.compressor.attack.setTargetAtTime(fx.compressor.attack, now, 0.02);
        this.compressor.release.setTargetAtTime(fx.compressor.release, now, 0.02);
        const makeupLinear = Math.pow(10, fx.compressor.makeup / 20);
        this.makeupGain.gain.setTargetAtTime(makeupLinear, now, 0.02);
      } else {
        this.compressor.threshold.setTargetAtTime(0, now, 0.02);
        this.compressor.ratio.setTargetAtTime(1, now, 0.02);
        this.makeupGain.gain.setTargetAtTime(1, now, 0.02);
      }
    }
  }

  public setVolume(vol: number, muted: boolean) {
    this.volume = Math.max(0, Math.min(1, vol));
    this.muted = muted;
    this.applyMasterVolume();
  }

  private applyMasterVolume() {
    if (!this.ctx || !this.masterGain) return;
    const target = this.muted ? 0 : this.volume * this.volume; // musical logarithmic-like curve
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
  }

  public setPlaybackRate(rate: number) {
    const clamped = Math.max(0.5, Math.min(2, rate));
    if (this.isPlaying && this.ctx) {
      this.pauseOffset = this.getCurrentTime();
      this.startContextTime = this.ctx.currentTime;
    }
    this.playbackRate = clamped;
    if (this.sourceNode && this.ctx) {
      this.sourceNode.playbackRate.setTargetAtTime(clamped, this.ctx.currentTime, 0.02);
    }
    if (this.ctx) {
      (Object.values(this.stemSources) as (AudioBufferSourceNode | undefined)[]).forEach((src) => {
        if (src) src.playbackRate.setTargetAtTime(clamped, this.ctx!.currentTime, 0.02);
      });
    }
  }

  public async decodeFile(file: File): Promise<AudioBuffer> {
    const ctx = this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    return ctx.decodeAudioData(arrayBuffer);
  }

  public loadBuffer(buffer: AudioBuffer, autoPlay = false, startAt = 0) {
    this.stopSourceNode();
    this.stemMode = false;
    this.stemBuffers = null;
    this.currentBuffer = buffer;
    this.pauseOffset = Math.max(0, Math.min(buffer.duration, startAt));
    if (autoPlay) {
      this.play(this.pauseOffset);
    } else {
      this.isPlaying = false;
    }
  }

  public loadStems(
    buffers: Record<StemId, AudioBuffer>,
    mix: StemMixState,
    autoPlay = false,
    startAt = 0
  ) {
    this.stopSourceNode();
    this.stemMode = true;
    this.stemBuffers = buffers;
    this.stemMix = mix;
    this.currentBuffer = null;
    const dur = buffers.vocals.duration;
    this.pauseOffset = Math.max(0, Math.min(dur, startAt));
    if (autoPlay) {
      this.play(this.pauseOffset);
    } else {
      this.isPlaying = false;
    }
  }

  public setStemMix(mix: StemMixState) {
    this.stemMix = mix;
    if (!this.ctx || !this.stemMode) return;
    const anySolo = (Object.keys(mix) as StemId[]).some((k) => mix[k].solo);
    const now = this.ctx.currentTime;
    (Object.keys(mix) as StemId[]).forEach((id) => {
      const ch = mix[id];
      const effGain = ch.muted || (anySolo && !ch.solo) ? 0 : ch.gain;
      const g = this.stemGains[id];
      const p = this.stemPanners[id];
      if (g) g.gain.setTargetAtTime(effGain, now, 0.015);
      if (p) p.pan.setTargetAtTime(Math.max(-1, Math.min(1, ch.pan)), now, 0.015);
    });
  }

  public isInStemMode(): boolean {
    return this.stemMode;
  }

  private stopSourceNode() {
    if (this.sourceNode) {
      this.sourceNode.onended = null;
      try {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // already stopped
      }
      this.sourceNode = null;
    }

    (Object.keys(this.stemSources) as StemId[]).forEach((id) => {
      const src = this.stemSources[id];
      if (src) {
        src.onended = null;
        try {
          src.stop();
          src.disconnect();
        } catch {
          // ignore
        }
      }
      try {
        this.stemGains[id]?.disconnect();
        this.stemPanners[id]?.disconnect();
      } catch {
        // ignore
      }
    });
    this.stemSources = {};
    this.stemGains = {};
    this.stemPanners = {};
  }

  public play(offset?: number) {
    const dur = this.getDuration();
    if (dur <= 0) return;
    const ctx = this.ensureContext();
    this.stopSourceNode();

    const startOffset =
      offset !== undefined
        ? Math.max(0, Math.min(dur - 0.01, offset))
        : this.pauseOffset >= dur - 0.05
          ? 0
          : this.pauseOffset;

    if (this.stemMode && this.stemBuffers && this.stemMix) {
      const anySolo = (Object.keys(this.stemMix) as StemId[]).some((k) => this.stemMix![k].solo);
      const startWhen = ctx.currentTime + 0.015;
      let leadSrc: AudioBufferSourceNode | null = null;

      (Object.keys(this.stemBuffers) as StemId[]).forEach((id) => {
        const ch = this.stemMix![id];
        const effGain = ch.muted || (anySolo && !ch.solo) ? 0 : ch.gain;
        const src = ctx.createBufferSource();
        src.buffer = this.stemBuffers![id];
        src.playbackRate.value = this.playbackRate;

        const g = ctx.createGain();
        g.gain.value = effGain;
        const p = ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, ch.pan));

        src.connect(g);
        g.connect(p);
        p.connect(this.inputBus!);

        this.stemSources[id] = src;
        this.stemGains[id] = g;
        this.stemPanners[id] = p;
        if (!leadSrc) leadSrc = src;

        src.start(startWhen, startOffset);
      });

      this.pauseOffset = startOffset;
      this.startContextTime = startWhen;
      this.isPlaying = true;

      if (this.vinylGain && this.lastFx?.lofi.enabled) {
        this.vinylGain.gain.setTargetAtTime(this.lastFx.lofi.vinylCrackle * 0.35, ctx.currentTime, 0.05);
      }

      if (leadSrc) {
        const capturedLead = leadSrc as AudioBufferSourceNode;
        capturedLead.onended = () => {
          if (this.stemSources.vocals === capturedLead && this.isPlaying) {
            this.isPlaying = false;
            this.pauseOffset = this.getDuration();
            if (this.vinylGain) {
              this.vinylGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
            }
            this.onEndedCallback?.();
          }
        };
      }
      return;
    }

    if (!this.currentBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.currentBuffer;
    src.playbackRate.value = this.playbackRate;
    src.connect(this.inputBus!);

    this.sourceNode = src;
    this.pauseOffset = startOffset;
    this.startContextTime = ctx.currentTime;
    this.isPlaying = true;

    if (this.vinylGain && this.lastFx?.lofi.enabled) {
      this.vinylGain.gain.setTargetAtTime(this.lastFx.lofi.vinylCrackle * 0.35, ctx.currentTime, 0.05);
    }

    src.onended = () => {
      if (this.sourceNode === src && this.isPlaying) {
        this.isPlaying = false;
        this.pauseOffset = this.currentBuffer?.duration ?? 0;
        if (this.vinylGain) {
          this.vinylGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
        }
        this.onEndedCallback?.();
      }
    };

    src.start(0, startOffset);
  }

  public pause() {
    if (!this.isPlaying) return;
    this.pauseOffset = this.getCurrentTime();
    this.isPlaying = false;
    this.stopSourceNode();
    if (this.vinylGain && this.ctx) {
      this.vinylGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
  }

  public seek(seconds: number) {
    const dur = this.getDuration();
    if (dur <= 0) return;
    const clamped = Math.max(0, Math.min(dur, seconds));
    if (this.isPlaying) {
      this.play(clamped);
    } else {
      this.pauseOffset = clamped;
    }
  }

  public getCurrentTime(): number {
    const dur = this.getDuration();
    if (dur <= 0) return 0;
    if (!this.isPlaying || !this.ctx) return this.pauseOffset;
    const elapsed = (this.ctx.currentTime - this.startContextTime) * this.playbackRate;
    return Math.min(dur, Math.max(0, this.pauseOffset + Math.max(0, elapsed)));
  }

  public getDuration(): number {
    if (this.stemMode && this.stemBuffers) return this.stemBuffers.vocals.duration;
    return this.currentBuffer?.duration ?? 0;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public dispose() {
    this.stopSourceNode();
    this.setMicModulator(false);
    this.vocCarrierOscs.forEach((o) => {
      try {
        o.stop();
      } catch {
        // ignore
      }
    });
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const audioEngine = new StudioAudioEngine();
```

### `src/audio/demoTracks.ts`
_4 pistes de démonstration synthétisées + extracteur de forme d’onde_

```ts
import type { Track } from '../types/audio';
import { midiToFreq } from '../utils/format';

export const DEMO_TRACK_DEFS: Track[] = [
  {
    id: 'demo-analog',
    title: 'Nuit Analogique',
    artist: 'Studio Sonore',
    album: 'Sessions Magnétiques',
    duration: 24,
    source: 'demo',
    demoKey: 'analog',
    coverUrl: '/src/assets/images/cover_nuit_analogique_1797713302293.jpg',
    waveform: [],
    formatLabel: 'STEREO 44.1k',
  },
  {
    id: 'demo-synth',
    title: 'Impulsion Synthé',
    artist: 'Atelier Ondes',
    album: 'Architecture Dorée',
    duration: 22,
    source: 'demo',
    demoKey: 'synth',
    coverUrl: '/src/assets/images/cover_impulsion_synthe_1797713303759.jpg',
    waveform: [],
    formatLabel: 'STEREO 44.1k',
  },
  {
    id: 'demo-dub',
    title: 'Vague Dub',
    artist: 'Horizon Basse',
    album: 'Chambre d’Écho',
    duration: 24,
    source: 'demo',
    demoKey: 'dub',
    coverUrl: '/src/assets/images/cover_vague_dub_1797713301873.jpg',
    waveform: [],
    formatLabel: 'STEREO 44.1k',
  },
  {
    id: 'demo-robot',
    title: 'Voix de Ruban',
    artist: 'Collectif Formant',
    album: 'Modulation Vocale',
    duration: 20,
    source: 'demo',
    demoKey: 'robot',
    coverUrl: '/src/assets/images/cover_voix_robotique_1797713303468.jpg',
    waveform: [],
    formatLabel: 'STEREO 44.1k',
  },
];

export function extractWaveform(buffer: AudioBuffer, samples = 96): number[] {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const blockSize = Math.max(1, Math.floor(ch0.length / samples));
  const peaks: number[] = [];
  let maxPeak = 0.001;

  for (let i = 0; i < samples; i++) {
    const start = i * blockSize;
    const end = Math.min(ch0.length, start + blockSize);
    let sum = 0;
    let count = 0;
    const step = Math.max(1, Math.floor((end - start) / 128));
    for (let j = start; j < end; j += step) {
      const v = Math.max(Math.abs(ch0[j]), Math.abs(ch1[j]));
      sum += v;
      count++;
    }
    const avg = count > 0 ? sum / count : 0;
    peaks.push(avg);
    if (avg > maxPeak) maxPeak = avg;
  }

  return peaks.map((p) => Math.max(0.08, Math.min(1, p / maxPeak)));
}

function createNoiseBuffer(ctx: BaseAudioContext, seconds = 1): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

function scheduleKick(ctx: OfflineAudioContext, dest: AudioNode, time: number, gainPeak = 0.62, fStart = 148, fEnd = 42) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(fStart, time);
  osc.frequency.exponentialRampToValueAtTime(fEnd, time + 0.14);
  g.gain.setValueAtTime(gainPeak, time);
  g.gain.exponentialRampToValueAtTime(0.001, time + 0.34);
  osc.connect(g);
  g.connect(dest);
  osc.start(time);
  osc.stop(time + 0.36);
}

function scheduleSnare(ctx: OfflineAudioContext, noiseBuf: AudioBuffer, dest: AudioNode, time: number, vol = 0.28) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1850;
  bp.Q.value = 0.85;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, time);
  g.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
  src.connect(bp);
  bp.connect(g);
  g.connect(dest);
  src.start(time);
  src.stop(time + 0.2);

  const body = ctx.createOscillator();
  const bg = ctx.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime(210, time);
  body.frequency.exponentialRampToValueAtTime(110, time + 0.08);
  bg.gain.setValueAtTime(vol * 0.6, time);
  bg.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
  body.connect(bg);
  bg.connect(dest);
  body.start(time);
  body.stop(time + 0.1);
}

function scheduleHat(ctx: OfflineAudioContext, noiseBuf: AudioBuffer, dest: AudioNode, time: number, vol = 0.09, open = false) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 7200;
  const g = ctx.createGain();
  const dur = open ? 0.18 : 0.055;
  g.gain.setValueAtTime(vol, time);
  g.gain.exponentialRampToValueAtTime(0.001, time + dur);
  src.connect(hp);
  hp.connect(g);
  g.connect(dest);
  src.start(time);
  src.stop(time + dur + 0.02);
}

async function renderAnalogTrack(sampleRate: number): Promise<AudioBuffer> {
  const duration = 24;
  const bpm = 96;
  const beat = 60 / bpm;
  const ctx = new OfflineAudioContext(2, Math.floor(sampleRate * duration), sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.72;
  master.connect(ctx.destination);

  const noiseBuf = createNoiseBuffer(ctx, 0.5);

  // Warm Rhodes-style chords (Dm9 - G13 - Cmaj9 - A7alt)
  const chords = [
    [50, 57, 60, 64, 69],
    [43, 53, 59, 62, 69],
    [48, 55, 59, 62, 67],
    [45, 55, 61, 64, 67],
  ];
  const bassNotes = [38, 43, 36, 33];

  const barDur = beat * 4;
  const bars = Math.ceil(duration / barDur);

  for (let b = 0; b < bars; b++) {
    const t0 = b * barDur;
    const chord = chords[b % chords.length];
    const bass = bassNotes[b % bassNotes.length];

    // Electric piano pad
    chord.forEach((note, idx) => {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const pan = ctx.createStereoPanner();
      const g = ctx.createGain();

      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.value = midiToFreq(note);
      osc2.frequency.value = midiToFreq(note) * 2;
      osc.detune.value = (idx - 2) * 3.5;

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, t0);
      lp.frequency.exponentialRampToValueAtTime(520, t0 + barDur * 0.95);

      pan.pan.value = ((idx / Math.max(1, chord.length - 1)) * 2 - 1) * 0.45;
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.075, t0 + 0.045);
      g.gain.exponentialRampToValueAtTime(0.015, t0 + barDur * 0.96);

      const g2 = ctx.createGain();
      g2.gain.value = 0.25;

      osc.connect(lp);
      osc2.connect(g2);
      g2.connect(lp);
      lp.connect(g);
      g.connect(pan);
      pan.connect(master);

      osc.start(t0);
      osc2.start(t0);
      osc.stop(Math.min(duration, t0 + barDur));
      osc2.stop(Math.min(duration, t0 + barDur));
    });

    // Bass groove
    const bassHits = [0, 1.5, 2.5, 3.25];
    bassHits.forEach((offset, i) => {
      const t = t0 + offset * beat;
      if (t >= duration) return;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = midiToFreq(bass + (i === 3 ? 7 : 0));
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, t);
      lp.frequency.exponentialRampToValueAtTime(140, t + 0.35);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(Math.min(duration, t + 0.45));
    });

    // Drum loop
    for (let step = 0; step < 8; step++) {
      const t = t0 + step * (beat * 0.5);
      if (t >= duration) continue;
      if (step === 0 || step === 3 || step === 5) scheduleKick(ctx, master, t, step === 0 ? 0.58 : 0.42);
      if (step === 2 || step === 6) scheduleSnare(ctx, noiseBuf, master, t, 0.22);
      scheduleHat(ctx, noiseBuf, master, t, step % 2 === 0 ? 0.08 : 0.05, step === 7);
    }

    // Subtle lead motif
    const motif = [0, 2, 3, 4];
    motif.forEach((ci, idx) => {
      const t = t0 + (0.5 + idx * 0.75) * beat;
      if (t >= duration) return;
      const note = chord[ci % chord.length] + 12;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      const pan = ctx.createStereoPanner();
      osc.type = 'sine';
      osc.frequency.value = midiToFreq(note);
      lp.type = 'lowpass';
      lp.frequency.value = 2400;
      pan.pan.value = idx % 2 === 0 ? -0.3 : 0.3;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(lp);
      lp.connect(g);
      g.connect(pan);
      pan.connect(master);
      osc.start(t);
      osc.stop(Math.min(duration, t + 0.45));
    });
  }

  return ctx.startRendering();
}

async function renderSynthTrack(sampleRate: number): Promise<AudioBuffer> {
  const duration = 22;
  const bpm = 120;
  const beat = 60 / bpm;
  const ctx = new OfflineAudioContext(2, Math.floor(sampleRate * duration), sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.65;
  master.connect(ctx.destination);

  const noiseBuf = createNoiseBuffer(ctx, 0.5);
  const roots = [45, 41, 48, 43]; // Am - F - C - G
  const arpOffsets = [0, 7, 12, 15, 12, 7, 10, 7];
  const barDur = beat * 4;
  const totalSteps = Math.floor(duration / (beat * 0.25));

  for (let s = 0; s < totalSteps; s++) {
    const t = s * (beat * 0.25);
    const barIdx = Math.floor(t / barDur);
    const root = roots[barIdx % roots.length];
    const stepInBar = s % 16;

    // 4-on-the-floor kick
    if (stepInBar % 4 === 0) {
      scheduleKick(ctx, master, t, 0.6, 170, 44);
    }
    // Snare on 2 & 4
    if (stepInBar === 4 || stepInBar === 12) {
      scheduleSnare(ctx, noiseBuf, master, t, 0.28);
    }
    // Offbeat hats
    if (stepInBar % 2 === 1) {
      scheduleHat(ctx, noiseBuf, master, t, 0.085, stepInBar % 4 === 2);
    }

    // Driving octave bass
    if (stepInBar % 2 === 0) {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = midiToFreq(root - 12 + (stepInBar % 4 === 2 ? 12 : 0));
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(980, t);
      lp.frequency.exponentialRampToValueAtTime(220, t + 0.19);
      lp.Q.value = 3.2;
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(Math.min(duration, t + 0.24));
    }

    // Shimmering stereo arpeggio
    const arpNote = root + 12 + arpOffsets[stepInBar % arpOffsets.length];
    const aOsc = ctx.createOscillator();
    const aLp = ctx.createBiquadFilter();
    const aGain = ctx.createGain();
    const aPan = ctx.createStereoPanner();
    aOsc.type = 'square';
    aOsc.frequency.value = midiToFreq(arpNote);
    aLp.type = 'lowpass';
    aLp.frequency.setValueAtTime(2800 + Math.sin(s * 0.22) * 1400, t);
    aLp.frequency.exponentialRampToValueAtTime(600, t + 0.14);
    aLp.Q.value = 2.5;
    aPan.pan.value = Math.sin(s * 0.7) * 0.55;
    aGain.gain.setValueAtTime(0.08, t);
    aGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    aOsc.connect(aLp);
    aLp.connect(aGain);
    aGain.connect(aPan);
    aPan.connect(master);
    aOsc.start(t);
    aOsc.stop(Math.min(duration, t + 0.18));
  }

  return ctx.startRendering();
}

async function renderDubTrack(sampleRate: number): Promise<AudioBuffer> {
  const duration = 24;
  const bpm = 78;
  const beat = 60 / bpm;
  const ctx = new OfflineAudioContext(2, Math.floor(sampleRate * duration), sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.75;
  master.connect(ctx.destination);

  const noiseBuf = createNoiseBuffer(ctx, 0.5);
  const barDur = beat * 4;
  const bars = Math.ceil(duration / barDur);
  const progression = [
    { bass: 31, chord: [55, 58, 62, 65] }, // Gm7
    { bass: 31, chord: [55, 58, 62, 65] },
    { bass: 34, chord: [53, 58, 62, 65] }, // Bb
    { bass: 36, chord: [55, 60, 63, 67] }, // Cm7
  ];

  // Built-in dub delay bus
  const delayL = ctx.createDelay(1);
  delayL.delayTime.value = beat * 0.75;
  const delayFb = ctx.createGain();
  delayFb.gain.value = 0.42;
  const delayLp = ctx.createBiquadFilter();
  delayLp.type = 'lowpass';
  delayLp.frequency.value = 1800;
  const delayOut = ctx.createGain();
  delayOut.gain.value = 0.4;
  delayL.connect(delayLp);
  delayLp.connect(delayFb);
  delayFb.connect(delayL);
  delayLp.connect(delayOut);
  delayOut.connect(master);

  for (let b = 0; b < bars; b++) {
    const t0 = b * barDur;
    const item = progression[b % progression.length];

    // Deep sub bassline
    [0, 1.5, 2.75].forEach((offset, i) => {
      const t = t0 + offset * beat;
      if (t >= duration) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = midiToFreq(item.bass + (i === 2 ? 3 : 0));
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.42, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + beat * 1.1);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(Math.min(duration, t + beat * 1.15));
    });

    // Offbeat dub chord skanks
    [0.5, 1.5, 2.5, 3.5].forEach((offset) => {
      const t = t0 + offset * beat;
      if (t >= duration) return;
      item.chord.forEach((note, idx) => {
        const osc = ctx.createOscillator();
        const bp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        const pan = ctx.createStereoPanner();
        osc.type = 'sawtooth';
        osc.frequency.value = midiToFreq(note);
        bp.type = 'bandpass';
        bp.frequency.value = 1150;
        bp.Q.value = 1.8;
        pan.pan.value = idx % 2 === 0 ? -0.4 : 0.4;
        g.gain.setValueAtTime(0.075, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(bp);
        bp.connect(g);
        g.connect(pan);
        pan.connect(master);
        if (offset === 1.5 || offset === 3.5) {
          g.connect(delayL);
        }
        osc.start(t);
        osc.stop(Math.min(duration, t + 0.16));
      });
    });

    // One-drop percussion
    scheduleKick(ctx, master, t0 + 2 * beat, 0.65, 130, 38);
    scheduleSnare(ctx, noiseBuf, master, t0 + 2 * beat, 0.25);
    scheduleKick(ctx, master, t0, 0.35, 110, 40);
    for (let h = 0; h < 8; h++) {
      scheduleHat(ctx, noiseBuf, master, t0 + h * beat * 0.5, h % 2 === 1 ? 0.08 : 0.04);
    }
  }

  return ctx.startRendering();
}

async function renderRobotTrack(sampleRate: number): Promise<AudioBuffer> {
  const duration = 20;
  const bpm = 108;
  const beat = 60 / bpm;
  const ctx = new OfflineAudioContext(2, Math.floor(sampleRate * duration), sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.72;
  master.connect(ctx.destination);

  const noiseBuf = createNoiseBuffer(ctx, 0.5);

  // Rhythmic speech-like formant syllables — ideal for testing the Vocoder & Filter!
  const vowels = [
    { f1: 730, f2: 1090, f3: 2440 }, // A
    { f1: 530, f2: 1840, f3: 2480 }, // E
    { f1: 270, f2: 2290, f3: 3010 }, // I
    { f1: 570, f2: 840, f3: 2410 }, // O
    { f1: 300, f2: 870, f3: 2240 }, // U
  ];
  const melody = [57, 60, 62, 64, 60, 57, 55, 57, 60, 64, 67, 64, 62, 60, 57, 55];

  const totalSteps = Math.floor(duration / (beat * 0.5));
  for (let s = 0; s < totalSteps; s++) {
    const t = s * (beat * 0.5);
    const stepInBar = s % 8;

    // Tight crisp drums
    if (stepInBar === 0 || stepInBar === 4) scheduleKick(ctx, master, t, 0.55, 160, 48);
    if (stepInBar === 2 || stepInBar === 6) scheduleSnare(ctx, noiseBuf, master, t, 0.24);
    scheduleHat(ctx, noiseBuf, master, t, stepInBar % 2 === 0 ? 0.065 : 0.09);

    // Formant vocal lead
    const note = melody[s % melody.length];
    const vowel = vowels[s % vowels.length];
    const src = ctx.createOscillator();
    src.type = 'sawtooth';
    src.frequency.setValueAtTime(midiToFreq(note), t);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, t);
    env.gain.linearRampToValueAtTime(0.2, t + 0.025);
    env.gain.exponentialRampToValueAtTime(0.001, t + beat * 0.44);

    [
      { freq: vowel.f1, gain: 0.7 },
      { freq: vowel.f2, gain: 0.55 },
      { freq: vowel.f3, gain: 0.28 },
    ].forEach((formant) => {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = formant.freq;
      bp.Q.value = 6.5;
      const fg = ctx.createGain();
      fg.gain.value = formant.gain;
      src.connect(bp);
      bp.connect(fg);
      fg.connect(env);
    });

    env.connect(master);
    src.start(t);
    src.stop(Math.min(duration, t + beat * 0.48));
  }

  return ctx.startRendering();
}

export async function renderDemoTrackBuffer(
  key: 'analog' | 'synth' | 'dub' | 'robot',
  sampleRate = 44100
): Promise<AudioBuffer> {
  switch (key) {
    case 'analog':
      return renderAnalogTrack(sampleRate);
    case 'synth':
      return renderSynthTrack(sampleRate);
    case 'dub':
      return renderDubTrack(sampleRate);
    case 'robot':
      return renderRobotTrack(sampleRate);
  }
}
```

### `src/audio/presets.ts`
_Préréglages globaux et égaliseur 10 bandes_

```ts
import type { EqPreset, FxState, GlobalPreset, ReverbSpace } from '../types/audio';

export const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export const EQ_LABELS = ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', label: 'Plat', bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'bass', label: 'Basses', bands: [6, 5.5, 4, 2, 0, -1, 0, 1, 2, 2.5] },
  { id: 'rock', label: 'Rock', bands: [4.5, 3, 1.5, -1, -2, -0.5, 2, 3.5, 4, 3] },
  { id: 'jazz', label: 'Jazz', bands: [2.5, 2, 1, 1.5, -1, -1, 1, 2.5, 3.5, 4] },
  { id: 'electro', label: 'Électro', bands: [5, 4, 1.5, -1.5, -2.5, 0.5, 2.5, 3, 4.5, 5] },
  { id: 'vocal', label: 'Voix', bands: [-2, -2, -1, 1.5, 3.5, 4.5, 3.5, 1.5, -0.5, -1.5] },
  { id: 'radio', label: 'Radio AM', bands: [-12, -11, -8, -1, 4, 6, 4, -2, -9, -12] },
  { id: 'club', label: 'Club', bands: [7, 6, 3.5, 0, -2, -1, 1.5, 3, 4, 3] },
];

export const REVERB_SPACES: { id: ReverbSpace; label: string; defaultDecay: number; defaultDamping: number }[] = [
  { id: 'studio', label: 'Studio', defaultDecay: 0.9, defaultDamping: 7200 },
  { id: 'hall', label: 'Salle', defaultDecay: 2.3, defaultDamping: 5200 },
  { id: 'cathedral', label: 'Cathédrale', defaultDecay: 4.5, defaultDamping: 4000 },
  { id: 'plate', label: 'Plaque', defaultDecay: 1.9, defaultDamping: 8800 },
  { id: 'spring', label: 'Ressort', defaultDecay: 1.4, defaultDamping: 4600 },
];

export function createDefaultFxState(): FxState {
  return {
    eq: {
      enabled: true,
      bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      presetId: 'flat',
    },
    filter: {
      enabled: false,
      type: 'lowpass',
      frequency: 12000,
      q: 1.2,
    },
    reverb: {
      enabled: false,
      space: 'hall',
      mix: 0.3,
      decay: 2.2,
      damping: 5500,
    },
    vocoder: {
      enabled: false,
      mix: 0.85,
      pitch: 45, // A2
      waveform: 'sawtooth',
      q: 8,
      modulatorGain: 1.8,
      micActive: false,
      useHarmonicChord: true,
    },
    delay: {
      enabled: false,
      time: 0.32,
      feedback: 0.38,
      mix: 0.28,
      tone: 3800,
      pingPong: true,
    },
    modulation: {
      enabled: false,
      chorusRate: 1.1,
      chorusDepth: 0.45,
      chorusMix: 0.42,
      tremoloRate: 4.2,
      tremoloDepth: 0.0,
    },
    lofi: {
      enabled: false,
      drive: 0.25,
      bitDepth: 12,
      vinylCrackle: 0.28,
      mix: 0.65,
    },
    compressor: {
      enabled: true,
      threshold: -16,
      ratio: 3,
      attack: 0.012,
      release: 0.18,
      makeup: 1.5,
    },
  };
}

export function cloneFx(fx: FxState): FxState {
  return {
    eq: { ...fx.eq, bands: [...fx.eq.bands] },
    filter: { ...fx.filter },
    reverb: { ...fx.reverb },
    vocoder: { ...fx.vocoder, micActive: false },
    delay: { ...fx.delay },
    modulation: { ...fx.modulation },
    lofi: { ...fx.lofi },
    compressor: { ...fx.compressor },
  };
}

export const GLOBAL_PRESETS: GlobalPreset[] = [
  {
    id: 'pure',
    label: 'Pur',
    description: 'Écoute transparente sans coloration.',
    fx: (() => {
      const base = createDefaultFxState();
      base.eq.enabled = false;
      base.compressor.enabled = false;
      return base;
    })(),
  },
  {
    id: 'concert',
    label: 'Salle de concert',
    description: 'Espace ample, réverbération douce et chaleur acoustique.',
    fx: {
      ...createDefaultFxState(),
      eq: { enabled: true, presetId: 'jazz', bands: [2.5, 2, 1, 1.5, -1, -1, 1, 2.5, 3.5, 4] },
      reverb: { enabled: true, space: 'hall', mix: 0.38, decay: 2.8, damping: 4800 },
      compressor: { enabled: true, threshold: -18, ratio: 2.5, attack: 0.02, release: 0.25, makeup: 1.5 },
    },
  },
  {
    id: 'robot-vocoder',
    label: 'Robot Vocoder',
    description: 'Synthèse vocoder 12 bandes avec écho stéréo léger.',
    fx: {
      ...createDefaultFxState(),
      eq: { enabled: true, presetId: 'vocal', bands: [-2, -2, -1, 1.5, 3.5, 4.5, 3.5, 1.5, -0.5, -1.5] },
      vocoder: {
        enabled: true,
        mix: 0.92,
        pitch: 45,
        waveform: 'sawtooth',
        q: 9,
        modulatorGain: 2.2,
        micActive: false,
        useHarmonicChord: true,
      },
      delay: { enabled: true, time: 0.24, feedback: 0.32, mix: 0.22, tone: 4200, pingPong: true },
      reverb: { enabled: true, space: 'plate', mix: 0.22, decay: 1.8, damping: 7500 },
      compressor: { enabled: true, threshold: -20, ratio: 5, attack: 0.008, release: 0.14, makeup: 4 },
    },
  },
  {
    id: 'vinyl-65',
    label: 'Vinyle 1965',
    description: 'Craquement analogique, saturation à lampes et médiums chauds.',
    fx: {
      ...createDefaultFxState(),
      eq: { enabled: true, presetId: 'custom', bands: [-6, -2, 1.5, 2.5, 2, 1, -0.5, -2.5, -5, -8] },
      filter: { enabled: true, type: 'lowpass', frequency: 6200, q: 0.9 },
      lofi: { enabled: true, drive: 0.32, bitDepth: 11, vinylCrackle: 0.45, mix: 0.85 },
      reverb: { enabled: true, space: 'spring', mix: 0.18, decay: 1.2, damping: 4200 },
      compressor: { enabled: true, threshold: -18, ratio: 4, attack: 0.015, release: 0.2, makeup: 2.5 },
    },
  },
  {
    id: 'dub-night',
    label: 'Nuit Dub',
    description: 'Basses profondes, filtre passe-bas et écho ping-pong.',
    fx: {
      ...createDefaultFxState(),
      eq: { enabled: true, presetId: 'bass', bands: [6, 5.5, 4, 2, 0, -1, 0, 1, 2, 2.5] },
      filter: { enabled: true, type: 'lowpass', frequency: 2400, q: 3.2 },
      delay: { enabled: true, time: 0.375, feedback: 0.58, mix: 0.42, tone: 2100, pingPong: true },
      reverb: { enabled: true, space: 'cathedral', mix: 0.32, decay: 3.8, damping: 3200 },
      compressor: { enabled: true, threshold: -15, ratio: 4.5, attack: 0.01, release: 0.18, makeup: 2 },
    },
  },
  {
    id: 'radio-am',
    label: 'Radio AM',
    description: 'Bande passante étroite et grain de transmission vintage.',
    fx: {
      ...createDefaultFxState(),
      eq: { enabled: true, presetId: 'radio', bands: [-12, -11, -8, -1, 4, 6, 4, -2, -9, -12] },
      filter: { enabled: true, type: 'bandpass', frequency: 1250, q: 1.6 },
      lofi: { enabled: true, drive: 0.48, bitDepth: 7, vinylCrackle: 0.22, mix: 0.78 },
      compressor: { enabled: true, threshold: -24, ratio: 8, attack: 0.004, release: 0.12, makeup: 5 },
    },
  },
];
```

### `src/audio/stemSeparator.ts`
_Séparateur spectral STFT phase-cohérent (Mid/Side + cohérence de phase + HPSS)_

```ts
import type {
  SeparatedStemSet,
  StemId,
  StemMixState,
  StemSeparationPresetId,
  StemSeparationSettings,
  Track,
} from '../types/audio';
import { extractWaveform } from './demoTracks';

export const STEM_META: {
  id: StemId;
  label: string;
  description: string;
  color: string;
}[] = [
  {
    id: 'vocals',
    label: 'Voix',
    description: 'Médiums centrés isolés par masque spectral Mid/Side + cohérence de phase.',
    color: '#E59A3D',
  },
  {
    id: 'bass',
    label: 'Basse',
    description: 'Fondamentales graves harmoniques filtrées en phase linéaire.',
    color: '#6CA6CD',
  },
  {
    id: 'drums',
    label: 'Batterie',
    description: 'Transitoires percussifs isolés par séparation harmonique/percussive (HPSS).',
    color: '#D97B66',
  },
  {
    id: 'instruments',
    label: 'Instruments',
    description: 'Accompagnement stéréo complet sans filtrage en peigne (somme phase-cohérente).',
    color: '#7DB38A',
  },
];

export const SEPARATION_PRESETS: {
  id: Exclude<StemSeparationPresetId, 'custom'>;
  label: string;
  summary: string;
  settings: StemSeparationSettings;
}[] = [
  {
    id: 'balanced',
    label: 'Équilibré',
    summary: 'Bon compromis naturel entre voix isolée, instruments stéréo et batterie.',
    settings: {
      presetId: 'balanced',
      fftSize: 2048,
      vocalLowHz: 185,
      vocalHighHz: 5200,
      centerSelectivity: 1.15,
      vocalRemovalStrength: 0.9,
      hpssStrength: 1.0,
      bassCutoffHz: 165,
      smoothing: 0.62,
    },
  },
  {
    id: 'karaoke',
    label: 'Karaoké propre',
    summary: 'Atténuation renforcée du chant centré tout en préservant l’ampleur stéréo.',
    settings: {
      presetId: 'karaoke',
      fftSize: 2048,
      vocalLowHz: 150,
      vocalHighHz: 6800,
      centerSelectivity: 0.88,
      vocalRemovalStrength: 0.98,
      hpssStrength: 0.85,
      bassCutoffHz: 155,
      smoothing: 0.55,
    },
  },
  {
    id: 'acapella',
    label: 'A cappella',
    summary: 'Resserrage strict du cône central et filtrage serré pour réduire les instruments.',
    settings: {
      presetId: 'acapella',
      fftSize: 4096,
      vocalLowHz: 215,
      vocalHighHz: 4800,
      centerSelectivity: 1.6,
      vocalRemovalStrength: 0.94,
      hpssStrength: 1.25,
      bassCutoffHz: 180,
      smoothing: 0.68,
    },
  },
  {
    id: 'hq',
    label: 'Précision haute',
    summary: 'Fenêtre FFT 4096 pour une meilleure séparation des harmoniques (un peu plus lent).',
    settings: {
      presetId: 'hq',
      fftSize: 4096,
      vocalLowHz: 175,
      vocalHighHz: 5600,
      centerSelectivity: 1.2,
      vocalRemovalStrength: 0.92,
      hpssStrength: 1.15,
      bassCutoffHz: 160,
      smoothing: 0.64,
    },
  },
];

export function createDefaultSeparationSettings(): StemSeparationSettings {
  return { ...SEPARATION_PRESETS[0].settings };
}

export function createDefaultStemMix(): StemMixState {
  return {
    vocals: { gain: 1, pan: 0, muted: false, solo: false },
    bass: { gain: 1, pan: 0, muted: false, solo: false },
    drums: { gain: 1, pan: 0, muted: false, solo: false },
    instruments: { gain: 1, pan: 0, muted: false, solo: false },
  };
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function createStereoBuffer(sr: number, length: number): AudioBuffer {
  const tmp = new OfflineAudioContext(2, Math.max(1, length), sr);
  return tmp.createBuffer(2, Math.max(1, length), sr);
}

/**
 * Branchless 5-element sorting network returning the exact median.
 * Zero heap allocations — ideal for real-time / large spectrogram HPSS filtering.
 */
function median5(a: number, b: number, c: number, d: number, e: number): number {
  let t: number;
  if (a > b) { t = a; a = b; b = t; }
  if (d > e) { t = d; d = e; e = t; }
  if (a > c) { t = a; a = c; c = t; }
  if (b > c) { t = b; b = c; c = t; }
  if (a > d) { t = a; a = d; d = t; }
  if (c > d) { t = c; c = d; d = t; }
  if (b > e) { t = b; b = e; e = t; }
  if (b > c) { t = b; b = c; c = t; }
  if (c > d) { t = c; c = d; d = t; }
  return c;
}

/**
 * Smooth cosine transition from 0 (at edge0) to 1 (at edge1).
 */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-9)));
  return t * t * (3 - 2 * t);
}

interface FFTPlan {
  size: number;
  bitRev: Uint32Array;
  cosFwd: Float32Array;
  sinFwd: Float32Array;
  sinInv: Float32Array;
  window: Float32Array;
}

function createFFTPlan(size: number): FFTPlan {
  const bitRev = new Uint32Array(size);
  const bits = Math.round(Math.log2(size));
  for (let i = 0; i < size; i++) {
    let x = i;
    let rev = 0;
    for (let b = 0; b < bits; b++) {
      rev = (rev << 1) | (x & 1);
      x >>= 1;
    }
    bitRev[i] = rev;
  }

  const half = size >> 1;
  const cosFwd = new Float32Array(half);
  const sinFwd = new Float32Array(half);
  const sinInv = new Float32Array(half);
  for (let i = 0; i < half; i++) {
    const angle = (-2 * Math.PI * i) / size;
    cosFwd[i] = Math.cos(angle);
    sinFwd[i] = Math.sin(angle);
    sinInv[i] = -sinFwd[i];
  }

  // Periodic sqrt-Hann window: w[n]^2 + w[n + N/2]^2 === 1.0 (exact COLA at 50% overlap)
  const window = new Float32Array(size);
  for (let n = 0; n < size; n++) {
    window[n] = Math.sqrt(0.5 * (1 - Math.cos((2 * Math.PI * n) / size)));
  }

  return { size, bitRev, cosFwd, sinFwd, sinInv, window };
}

function fftInPlace(plan: FFTPlan, re: Float32Array, im: Float32Array, inverse: boolean): void {
  const n = plan.size;
  const bitRev = plan.bitRev;
  for (let i = 0; i < n; i++) {
    const j = bitRev[i];
    if (j > i) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }

  const cosTable = plan.cosFwd;
  const sinTable = inverse ? plan.sinInv : plan.sinFwd;

  for (let len = 2; len <= n; len <<= 1) {
    const halfLen = len >> 1;
    const step = n / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < halfLen; k++) {
        const twIdx = k * step;
        const wr = cosTable[twIdx];
        const wi = sinTable[twIdx];
        const p = i + k;
        const q = p + halfLen;
        const qr = re[q] * wr - im[q] * wi;
        const qi = re[q] * wi + im[q] * wr;
        re[q] = re[p] - qr;
        im[q] = im[p] - qi;
        re[p] += qr;
        im[p] += qi;
      }
    }
  }

  if (inverse) {
    const invN = 1 / n;
    for (let i = 0; i < n; i++) {
      re[i] *= invN;
      im[i] *= invN;
    }
  }
}

/**
 * High-precision client-side STFT spectral separator:
 * - Exact COLA sqrt-Hann Overlap-Add (zero phase/comb-filtering artifacts)
 * - Per-bin Mid/Side + L/R phase coherence masking for centered vocal extraction
 * - Real-time 5-point median HPSS (Harmonic / Percussive Source Separation)
 * - Temporal + spectral Wiener soft-mask smoothing to avoid musical noise
 * - Exact complementary partition: vocals + bass + drums + instruments === original
 */
export async function separateAudioIntoStems(
  track: Track,
  sourceBuffer: AudioBuffer,
  options: {
    settings?: StemSeparationSettings;
    onProgress?: (pct: number, stepLabel: string) => void;
  } = {}
): Promise<SeparatedStemSet> {
  const settings: StemSeparationSettings = options.settings ?? createDefaultSeparationSettings();
  const { onProgress } = options;

  const sr = sourceBuffer.sampleRate;
  const len = sourceBuffer.length;
  const isStereo = sourceBuffer.numberOfChannels > 1;
  const inL = sourceBuffer.getChannelData(0);
  const inR = isStereo ? sourceBuffer.getChannelData(1) : inL;

  const fftSize = settings.fftSize === 4096 ? 4096 : 2048;
  const hop = fftSize >> 1; // 50% overlap (exact COLA with sqrt-Hann)
  const bins = hop + 1;
  const hzPerBin = sr / fftSize;

  onProgress?.(5, `Initialisation spectrale (FFT ${fftSize})…`);
  await yieldFrame();

  const plan = createFFTPlan(fftSize);
  const win = plan.window;

  const bassOut = createStereoBuffer(sr, len);
  const vocalOut = createStereoBuffer(sr, len);
  const drumOut = createStereoBuffer(sr, len);
  const instOut = createStereoBuffer(sr, len);

  const outBassL = bassOut.getChannelData(0);
  const outBassR = bassOut.getChannelData(1);
  const outVocL = vocalOut.getChannelData(0);
  const outVocR = vocalOut.getChannelData(1);
  const outDrumL = drumOut.getChannelData(0);
  const outDrumR = drumOut.getChannelData(1);
  const outInstL = instOut.getChannelData(0);
  const outInstR = instOut.getChannelData(1);

  // Precompute smooth static frequency weights per bin (zero math in hot loop)
  const vocBandWeight = new Float32Array(bins);
  const bassBandWeight = new Float32Array(bins);
  const drumHighWeight = new Float32Array(bins);
  const drumKickWeight = new Float32Array(bins);

  const vLow = settings.vocalLowHz;
  const vHigh = settings.vocalHighHz;
  const bCut = settings.bassCutoffHz;

  for (let k = 0; k < bins; k++) {
    const f = k * hzPerBin;
    // Vocal formant envelope: gentle cosine rise/fall avoiding harsh cliffs
    const rise = smoothstep(vLow * 0.68, vLow * 1.15, f);
    const fall = 1 - smoothstep(vHigh * 0.85, Math.min(sr * 0.49, vHigh * 1.55), f);
    // Slight presence boost around 300..3600 Hz where lead vocals dominate
    const formant = f >= 280 && f <= 3600 ? 1.0 : 0.88;
    vocBandWeight[k] = rise * fall * formant;

    // Bass crossover below bassCutoffHz
    bassBandWeight[k] = 1 - smoothstep(bCut * 0.72, bCut * 1.32, f);

    // Kick drum body lives ~42..165 Hz; cymbals/snare/hi-hat transients > 1.4 kHz (plus snare body 250..1400 Hz)
    const kickRise = smoothstep(28, 52, f);
    const kickFall = 1 - smoothstep(115, 195, f);
    drumKickWeight[k] = kickRise * kickFall;
    drumHighWeight[k] = smoothstep(180, 1200, f);
  }

  // Ring buffer of 9 frames for centered 5-tap temporal HPSS median filter (step 2: -4, -2, 0, +2, +4)
  const RING_SIZE = 9;
  const HALF_LAG = 4;
  const ringReM = Array.from({ length: RING_SIZE }, () => new Float32Array(bins));
  const ringImM = Array.from({ length: RING_SIZE }, () => new Float32Array(bins));
  const ringReS = Array.from({ length: RING_SIZE }, () => new Float32Array(bins));
  const ringImS = Array.from({ length: RING_SIZE }, () => new Float32Array(bins));
  const ringMagM = Array.from({ length: RING_SIZE }, () => new Float32Array(bins));
  const ringMagS = Array.from({ length: RING_SIZE }, () => new Float32Array(bins));
  const ringCoh = Array.from({ length: RING_SIZE }, () => new Float32Array(bins));

  // Reusable FFT scratch arrays (zero GC pressure inside the frame loop)
  const workRe = new Float32Array(fftSize);
  const workIm = new Float32Array(fftSize);
  const c1Re = new Float32Array(fftSize);
  const c1Im = new Float32Array(fftSize);
  const c2Re = new Float32Array(fftSize);
  const c2Im = new Float32Array(fftSize);
  const c3Re = new Float32Array(fftSize);
  const c3Im = new Float32Array(fftSize);

  const rawMaskV = new Float32Array(bins);
  const smoothMaskV = new Float32Array(bins);
  const prevMaskV = new Float32Array(bins);
  const rawMaskP = new Float32Array(bins);
  const prevMaskP = new Float32Array(bins);

  // Number of frames covering [0, len) with 1-hop zero pad at start and end
  const numFrames = Math.ceil((len + hop) / hop);
  const totalSteps = numFrames + HALF_LAG;

  // Derived separation tuning scalars
  const selectivity = Math.max(0.5, Math.min(2.0, settings.centerSelectivity));
  const vocStrength = Math.max(0.5, Math.min(1.0, settings.vocalRemovalStrength));
  const hpssStr = Math.max(0, Math.min(1.5, settings.hpssStrength));
  const smoothAmt = Math.max(0, Math.min(1, settings.smoothing));
  // Frequency neighbor mix weight & temporal EMA retention
  const freqBlur = 0.06 + smoothAmt * 0.24; // 0.06..0.30 side taps
  const timeEma = 0.1 + smoothAmt * 0.56; // 0.10..0.66 previous frame blend

  // Phase coherence exponent & M/S threshold shaped by centerSelectivity
  const msThreshold = Math.min(0.68, Math.max(0.18, 0.28 + (selectivity - 0.5) * 0.25));
  const msScale = 1 / Math.max(0.18, 0.94 - msThreshold);
  const cohPower = 0.55 + selectivity * 0.85;
  const hpssBinStep = fftSize === 4096 ? 4 : 2; // keeps ~170 Hz median span independent of FFT size

  const yieldEvery = fftSize === 4096 ? 24 : 48;

  for (let f = 0; f < totalSteps; f++) {
    // 1. Analyze frame `f` into ring slot `f % RING_SIZE`
    const inSlot = f % RING_SIZE;
    const rReM = ringReM[inSlot];
    const rImM = ringImM[inSlot];
    const rReS = ringReS[inSlot];
    const rImS = ringImS[inSlot];
    const rMagM = ringMagM[inSlot];
    const rMagS = ringMagS[inSlot];
    const rCoh = ringCoh[inSlot];

    if (f < numFrames) {
      const basePos = f * hop - hop;
      for (let n = 0; n < fftSize; n++) {
        const idx = basePos + n;
        const w = win[n];
        if (idx >= 0 && idx < len) {
          workRe[n] = inL[idx] * w;
          workIm[n] = inR[idx] * w;
        } else {
          workRe[n] = 0;
          workIm[n] = 0;
        }
      }

      // Single packed forward FFT extracts both L and R complex spectra
      fftInPlace(plan, workRe, workIm, false);

      // Unpack DC (k=0) and Nyquist (k=hop)
      const dcL = workRe[0];
      const dcR = workIm[0];
      const dcM = (dcL + dcR) * 0.5;
      const dcS = (dcL - dcR) * 0.5;
      rReM[0] = dcM;
      rImM[0] = 0;
      rReS[0] = dcS;
      rImS[0] = 0;
      rMagM[0] = Math.abs(dcM);
      rMagS[0] = Math.abs(dcS);
      rCoh[0] = 1;

      const nyL = workRe[hop];
      const nyR = workIm[hop];
      const nyM = (nyL + nyR) * 0.5;
      const nyS = (nyL - nyR) * 0.5;
      rReM[hop] = nyM;
      rImM[hop] = 0;
      rReS[hop] = nyS;
      rImS[hop] = 0;
      rMagM[hop] = Math.abs(nyM);
      rMagS[hop] = Math.abs(nyS);
      rCoh[hop] = 1;

      for (let k = 1; k < hop; k++) {
        const m = fftSize - k;
        const xkr = workRe[k];
        const xki = workIm[k];
        const xmr = workRe[m];
        const xmi = workIm[m];

        const reL = 0.5 * (xkr + xmr);
        const imL = 0.5 * (xki - xmi);
        const reR = 0.5 * (xki + xmi);
        const imR = 0.5 * (xmr - xkr);

        const reM = 0.5 * (reL + reR);
        const imM = 0.5 * (imL + imR);
        const reS = 0.5 * (reL - reR);
        const imS = 0.5 * (imL - imR);

        rReM[k] = reM;
        rImM[k] = imM;
        rReS[k] = reS;
        rImS[k] = imS;

        const magM = Math.hypot(reM, imM);
        const magS = Math.hypot(reS, imS);
        rMagM[k] = magM;
        rMagS[k] = magS;

        if (isStereo) {
          const eL = reL * reL + imL * imL;
          const eR = reR * reR + imR * imR;
          const denom = Math.sqrt(eL * eR) + 1e-12;
          const c = (reL * reR + imL * imR) / denom;
          rCoh[k] = c > 0 ? c : 0;
        } else {
          rCoh[k] = 1;
        }
      }
    } else {
      rReM.fill(0);
      rImM.fill(0);
      rReS.fill(0);
      rImS.fill(0);
      rMagM.fill(0);
      rMagS.fill(0);
      rCoh.fill(0);
    }

    // 2. Process centered frame once ring lookahead is filled
    if (f < HALF_LAG) continue;

    const cFrame = f - HALF_LAG;
    const s0 = cFrame % RING_SIZE;
    const sm4 = (cFrame - 4 + RING_SIZE * 2) % RING_SIZE;
    const sm2 = (cFrame - 2 + RING_SIZE * 2) % RING_SIZE;
    const sp2 = (cFrame + 2) % RING_SIZE;
    const sp4 = (cFrame + 4) % RING_SIZE;

    const curReM = ringReM[s0];
    const curImM = ringImM[s0];
    const curReS = ringReS[s0];
    const curImS = ringImS[s0];
    const curMagM = ringMagM[s0];
    const curMagS = ringMagS[s0];
    const curCoh = ringCoh[s0];

    const mM4 = ringMagM[sm4];
    const mM2 = ringMagM[sm2];
    const mP2 = ringMagM[sp2];
    const mP4 = ringMagM[sp4];

    // Pass A: Raw vocal & percussive soft Wiener masks per bin
    for (let k = 0; k < bins; k++) {
      const magM = curMagM[k];
      const magS = curMagS[k];

      // 5-tap HPSS harmonic vs percussive estimate
      let pSoft = 0;
      let hSoft = 1;
      if (hpssStr > 0.01) {
        const harm = median5(mM4[k], mM2[k], magM, mP2[k], mP4[k]);
        const k1 = Math.max(0, k - hpssBinStep * 2);
        const k2 = Math.max(0, k - hpssBinStep);
        const k3 = Math.min(hop, k + hpssBinStep);
        const k4 = Math.min(hop, k + hpssBinStep * 2);
        const perc = median5(curMagM[k1], curMagM[k2], magM, curMagM[k3], curMagM[k4]);

        const h2 = harm * harm;
        const p2 = perc * perc;
        const rawP = p2 / (h2 + p2 + 1e-12);
        // Scale gently by user hpssStrength
        pSoft = Math.max(0, Math.min(1, Math.pow(rawP, 1 / Math.max(0.35, hpssStr))));
        hSoft = 1 - pSoft;
      }

      rawMaskP[k] = prevMaskP[k] * (timeEma * 0.65) + pSoft * (1 - timeEma * 0.65);
      prevMaskP[k] = rawMaskP[k];

      // Per-bin Mid/Side centering + L/R phase coherence
      let centerScore = 0.72;
      if (isStereo) {
        const msRatio = magM / (magM + magS + 1e-9);
        const msGate = Math.max(0, Math.min(1, (msRatio - msThreshold) * msScale));
        const cohGate = Math.pow(Math.max(0, curCoh[k]), cohPower);
        // Squared soft Wiener weighting cleanly isolates centered vocals
        centerScore = Math.max(0, Math.min(1, msGate * (0.35 + 0.65 * cohGate)));
      }

      // Suppress percussive hits (snare / hi-hat) from bleeding into the vocal track
      const nonPercGate = 1 - rawMaskP[k] * Math.min(0.88, 0.52 + hpssStr * 0.25);
      const rawV = vocBandWeight[k] * centerScore * nonPercGate * vocStrength;
      rawMaskV[k] = Math.max(0, Math.min(1, rawV));
    }

    // Pass B: Frequency + temporal smoothing on vocal mask to eliminate musical noise
    const centerW = 1 - freqBlur * 2;
    for (let k = 0; k < bins; k++) {
      const prev = k > 0 ? rawMaskV[k - 1] : rawMaskV[k];
      const next = k < hop ? rawMaskV[k + 1] : rawMaskV[k];
      const freqSmoothed = prev * freqBlur + rawMaskV[k] * centerW + next * freqBlur;
      const finalV = prevMaskV[k] * timeEma + freqSmoothed * (1 - timeEma);
      smoothMaskV[k] = finalV;
      prevMaskV[k] = finalV;
    }

    // Pass C: Exact energy-preserving partition across the 4 stems
    // Mid: vocals + bass + drums + instruments === 1.0
    // Side: drums + instruments === 1.0 (full stereo width & reverb preserved!)
    for (let k = 0; k < bins; k++) {
      const reM = curReM[k];
      const imM = curImM[k];
      const reS = curReS[k];
      const imS = curImS[k];

      const mV = smoothMaskV[k];
      const remM = 1 - mV;

      const pVal = rawMaskP[k];
      const drumEnv =
        pVal * (drumHighWeight[k] * 0.92 + drumKickWeight[k] * 1.15);
      const mD_m = remM * Math.max(0, Math.min(0.96, drumEnv));
      const mB_m = Math.max(0, (remM - mD_m) * bassBandWeight[k]);
      const mI_m = Math.max(0, remM - mD_m - mB_m);

      // Stereo percussion (hi-hats, cymbals, wide claps) stays on drums; all other side energy stays on instruments
      const mD_s = Math.max(0, Math.min(0.75, pVal * drumHighWeight[k] * 0.72));
      const mI_s = 1 - mD_s;

      // Pack 6 real signals into 3 complex inverse FFTs:
      // c1 = Voc_M + j * Bass_M
      // c2 = Drum_M + j * Drum_S
      // c3 = Inst_M + j * Inst_S
      const vr = reM * mV;
      const vi = imM * mV;
      const br = reM * mB_m;
      const bi = imM * mB_m;

      const dmr = reM * mD_m;
      const dmi = imM * mD_m;
      const dsr = reS * mD_s;
      const dsi = imS * mD_s;

      const imr = reM * mI_m;
      const imi = imM * mI_m;
      const isr = reS * mI_s;
      const isi = imS * mI_s;

      c1Re[k] = vr - bi;
      c1Im[k] = vi + br;
      c2Re[k] = dmr - dsi;
      c2Im[k] = dmi + dsr;
      c3Re[k] = imr - isi;
      c3Im[k] = imi + isr;

      if (k > 0 && k < hop) {
        const m = fftSize - k;
        c1Re[m] = vr + bi;
        c1Im[m] = -vi + br;
        c2Re[m] = dmr + dsi;
        c2Im[m] = -dmi + dsr;
        c3Re[m] = imr + isi;
        c3Im[m] = -imi + isr;
      }
    }

    // 3 packed inverse FFTs
    fftInPlace(plan, c1Re, c1Im, true);
    fftInPlace(plan, c2Re, c2Im, true);
    fftInPlace(plan, c3Re, c3Im, true);

    // Overlap-add into output buffers (sqrt-Hann synthesis window guarantees exact unity gain)
    const outPos = cFrame * hop - hop;
    const nStart = outPos < 0 ? -outPos : 0;
    const nEnd = outPos + fftSize > len ? len - outPos : fftSize;

    for (let n = nStart; n < nEnd; n++) {
      const idx = outPos + n;
      const w = win[n];

      const v = c1Re[n] * w;
      const b = c1Im[n] * w;
      const dm = c2Re[n] * w;
      const ds = c2Im[n] * w;
      const im = c3Re[n] * w;
      const is = c3Im[n] * w;

      outVocL[idx] += v;
      outVocR[idx] += v;
      outBassL[idx] += b;
      outBassR[idx] += b;
      outDrumL[idx] += dm + ds;
      outDrumR[idx] += dm - ds;
      outInstL[idx] += im + is;
      outInstR[idx] += im - is;
    }

    if (cFrame % yieldEvery === 0) {
      const pct = Math.min(92, Math.round(8 + (cFrame / Math.max(1, numFrames)) * 84));
      onProgress?.(pct, `Analyse spectrale STFT & masque HPSS (${pct} %)…`);
      await yieldFrame();
    }
  }

  // Soft safety clamp to prevent any tiny float overshoot > 1.0
  const clampArr = (arr: Float32Array) => {
    for (let i = 0; i < arr.length; i++) {
      const s = arr[i];
      if (s > 1) arr[i] = 1;
      else if (s < -1) arr[i] = -1;
    }
  };
  clampArr(outVocL);
  clampArr(outVocR);
  clampArr(outBassL);
  clampArr(outBassR);
  clampArr(outDrumL);
  clampArr(outDrumR);
  clampArr(outInstL);
  clampArr(outInstR);

  onProgress?.(95, 'Calcul des formes d’onde…');
  await yieldFrame();

  const result: SeparatedStemSet = {
    sourceTrackId: track.id,
    sourceTitle: track.title,
    sourceArtist: track.artist,
    coverUrl: track.coverUrl,
    sampleRate: sr,
    duration: sourceBuffer.duration,
    buffers: {
      vocals: vocalOut,
      bass: bassOut,
      drums: drumOut,
      instruments: instOut,
    },
    waveforms: {
      vocals: extractWaveform(vocalOut, 96),
      bass: extractWaveform(bassOut, 96),
      drums: extractWaveform(drumOut, 96),
      instruments: extractWaveform(instOut, 96),
    },
    settings: { ...settings },
  };

  onProgress?.(100, 'Séparation spectrale terminée');
  return result;
}
```

### `src/audio/exporters.ts`
_Export MP3 (128/192/320), WAV 16-bit, MP3 mono transcription et vidéo HD MP4/WebM avec paroles_

```ts
import { Mp3Encoder } from '@breezystack/lamejs';
import type { KaraokeLyrics, SeparatedStemSet, StemId, StemMixState } from '../types/audio';
import { formatTime } from '../utils/format';
import { findActiveLyricPosition } from '../utils/lyricsParser';

export function sanitizeFilename(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'sonore-export'
  );
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function computeEffectiveStemGain(stemId: StemId, mix: StemMixState): number {
  const anySolo = (Object.keys(mix) as StemId[]).some((k) => mix[k].solo);
  const ch = mix[stemId];
  if (ch.muted) return 0;
  if (anySolo && !ch.solo) return 0;
  return ch.gain;
}

export async function renderStemMixBuffer(
  stemSet: SeparatedStemSet,
  mix: StemMixState,
  maxDurationSec?: number
): Promise<AudioBuffer> {
  const sr = stemSet.sampleRate;
  const fullLen = stemSet.buffers.vocals.length;
  const targetLen =
    maxDurationSec && maxDurationSec > 0
      ? Math.min(fullLen, Math.floor(maxDurationSec * sr))
      : fullLen;

  const ctx = new OfflineAudioContext(2, Math.max(1, targetLen), sr);

  (Object.keys(stemSet.buffers) as StemId[]).forEach((id) => {
    const effGain = computeEffectiveStemGain(id, mix);
    if (effGain <= 0.0001) return;

    const src = ctx.createBufferSource();
    src.buffer = stemSet.buffers[id];
    const g = ctx.createGain();
    g.gain.value = effGain;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-1, Math.min(1, mix[id].pan));

    src.connect(g);
    g.connect(pan);
    pan.connect(ctx.destination);
    src.start(0);
  });

  // Soft master limiter to avoid clipping when gains > 1.0
  const rendered = await ctx.startRendering();
  const l = rendered.getChannelData(0);
  const r = rendered.getChannelData(1);
  let peak = 0;
  for (let i = 0; i < rendered.length; i++) {
    const a = Math.max(Math.abs(l[i]), Math.abs(r[i]));
    if (a > peak) peak = a;
  }
  if (peak > 0.98) {
    const scale = 0.96 / peak;
    for (let i = 0; i < rendered.length; i++) {
      l[i] *= scale;
      r[i] *= scale;
    }
  }
  return rendered;
}

function floatToInt16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
  }
  return out;
}

export async function encodeAudioBufferToMp3(
  buffer: AudioBuffer,
  kbps = 192,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const channels = Math.min(2, buffer.numberOfChannels);
  const sr = buffer.sampleRate;
  const encoder = new Mp3Encoder(channels, sr, kbps);
  const leftI16 = floatToInt16(buffer.getChannelData(0));
  const rightI16 = channels > 1 ? floatToInt16(buffer.getChannelData(1)) : leftI16;

  const blockSize = 1152;
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  const totalBlocks = Math.ceil(leftI16.length / blockSize);

  for (let i = 0; i < leftI16.length; i += blockSize) {
    const lSlice = leftI16.subarray(i, Math.min(leftI16.length, i + blockSize));
    const encoded =
      channels > 1
        ? encoder.encodeBuffer(
            lSlice,
            rightI16.subarray(i, Math.min(rightI16.length, i + blockSize))
          )
        : encoder.encodeBuffer(lSlice);

    if (encoded.length > 0) {
      const copy = new Uint8Array(new ArrayBuffer(encoded.length));
      copy.set(encoded);
      chunks.push(copy);
    }

    const blockIdx = Math.floor(i / blockSize);
    if (blockIdx % 90 === 0) {
      onProgress?.(Math.min(98, Math.round((blockIdx / Math.max(1, totalBlocks)) * 100)));
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  const end = encoder.flush();
  if (end.length > 0) {
    const copy = new Uint8Array(new ArrayBuffer(end.length));
    copy.set(end);
    chunks.push(copy);
  }

  onProgress?.(100);
  return new Blob(chunks, { type: 'audio/mpeg' });
}

export function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = buffer.length * blockAlign;
  const ab = new ArrayBuffer(44 + dataSize);
  const view = new DataView(ab);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) channels.push(buffer.getChannelData(c));

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([ab], { type: 'audio/wav' });
}

export function getBestVideoMimeType(): { mimeType: string; extension: 'mp4' | 'webm'; label: string } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: '', extension: 'mp4', label: 'MP4' };
  }
  const candidates: { mimeType: string; extension: 'mp4' | 'webm'; label: string }[] = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4', label: 'MP4 (H.264/AAC)' },
    { mimeType: 'video/mp4;codecs=avc1', extension: 'mp4', label: 'MP4 (H.264)' },
    { mimeType: 'video/mp4', extension: 'mp4', label: 'MP4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm', label: 'WebM (VP9/Opus)' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm', label: 'WebM' },
    { mimeType: 'video/webm', extension: 'webm', label: 'WebM' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return { mimeType: '', extension: 'webm', label: 'WebM' };
}

export interface VideoExportController {
  promise: Promise<{ blob: Blob; extension: 'mp4' | 'webm'; label: string }>;
  stopEarly: () => void;
}

export async function encodeCompactMonoMp3ForTranscription(
  sourceBuffer: AudioBuffer,
  maxSeconds = 300
): Promise<{ base64: string; mimeType: string }> {
  const targetSr = 16000;
  const dur = Math.min(sourceBuffer.duration, maxSeconds);
  const frameCount = Math.max(1, Math.floor(dur * targetSr));
  const off = new OfflineAudioContext(1, frameCount, targetSr);
  const src = off.createBufferSource();
  src.buffer = sourceBuffer;
  src.connect(off.destination);
  src.start(0);
  const monoBuf = await off.startRendering();

  const ch0 = monoBuf.getChannelData(0);
  const samples = new Int16Array(ch0.length);
  for (let i = 0; i < ch0.length; i++) {
    const s = Math.max(-1, Math.min(1, ch0[i]));
    samples[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }

  const encoder = new Mp3Encoder(1, targetSr, 64);
  const blockSize = 1152;
  const chunks: Uint8Array[] = [];

  for (let i = 0; i < samples.length; i += blockSize) {
    const enc = encoder.encodeBuffer(samples.subarray(i, i + blockSize));
    if (enc.length > 0) chunks.push(enc);
  }
  const flushed = encoder.flush();
  if (flushed.length > 0) chunks.push(flushed);

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const merged = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    merged.set(c, pos);
    pos += c.length;
  }

  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < merged.length; i += step) {
    binary += String.fromCharCode(...merged.subarray(i, Math.min(i + step, merged.length)));
  }

  return { base64: btoa(binary), mimeType: 'audio/mp3' };
}

export function startVideoExport(params: {
  buffer: AudioBuffer;
  title: string;
  artist: string;
  subtitle: string;
  coverUrl?: string;
  lyrics?: KaraokeLyrics | null;
  previewCanvas: HTMLCanvasElement;
  durationSec: number;
  onProgress?: (pct: number, elapsedSec: number) => void;
}): VideoExportController {
  const {
    buffer,
    title,
    artist,
    subtitle,
    coverUrl,
    lyrics,
    previewCanvas,
    durationSec,
    onProgress,
  } = params;
  const spec = getBestVideoMimeType();

  const w = 1280;
  const h = 720;
  previewCanvas.width = w;
  previewCanvas.height = h;
  const ctx2d = previewCanvas.getContext('2d')!;

  const coverImg = new Image();
  coverImg.crossOrigin = 'anonymous';
  let coverLoaded = false;
  if (coverUrl) {
    coverImg.onload = () => {
      coverLoaded = true;
    };
    coverImg.src = coverUrl;
  }

  let stopped = false;
  let recorder: MediaRecorder | null = null;
  let audioCtx: AudioContext | null = null;
  let srcNode: AudioBufferSourceNode | null = null;
  let rafId = 0;

  const stopEarly = () => {
    if (stopped) return;
    stopped = true;
    try {
      srcNode?.stop();
    } catch {
      // ignore
    }
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
  };

  const promise = new Promise<{ blob: Blob; extension: 'mp4' | 'webm'; label: string }>(
    (resolve, reject) => {
      if (typeof MediaRecorder === 'undefined' || !previewCanvas.captureStream) {
        reject(new Error('L’enregistrement vidéo n’est pas pris en charge par ce navigateur.'));
        return;
      }

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        const streamDest = audioCtx.createMediaStreamDestination();
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.8;

        srcNode = audioCtx.createBufferSource();
        srcNode.buffer = buffer;
        srcNode.connect(analyser);
        analyser.connect(streamDest);

        const canvasStream = previewCanvas.captureStream(30);
        const combined = new MediaStream([
          ...canvasStream.getVideoTracks(),
          ...streamDest.stream.getAudioTracks(),
        ]);

        const recOptions: MediaRecorderOptions = spec.mimeType
          ? { mimeType: spec.mimeType, videoBitsPerSecond: 3_500_000, audioBitsPerSecond: 192_000 }
          : { videoBitsPerSecond: 3_500_000 };

        recorder = new MediaRecorder(combined, recOptions);
        const chunks: BlobPart[] = [];

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        recorder.onerror = () => {
          cancelAnimationFrame(rafId);
          audioCtx?.close().catch(() => {});
          reject(new Error('Erreur pendant la création de la vidéo.'));
        };

        recorder.onstop = () => {
          cancelAnimationFrame(rafId);
          audioCtx?.close().catch(() => {});
          const mime = spec.mimeType || (spec.extension === 'mp4' ? 'video/mp4' : 'video/webm');
          const blob = new Blob(chunks, { type: mime });
          resolve({ blob, extension: spec.extension, label: spec.label });
        };

        const freqData = new Uint8Array(analyser.frequencyBinCount);
        const startPerf = performance.now();
        const totalMs = Math.max(500, durationSec * 1000);

        const drawFrame = (now: number) => {
          const elapsedMs = now - startPerf;
          const elapsedSec = Math.min(durationSec, elapsedMs / 1000);
          const progress = Math.min(1, elapsedMs / totalMs);

          // Studio obsidian backdrop
          const bgGrad = ctx2d.createRadialGradient(w * 0.5, h * 0.35, 80, w * 0.5, h * 0.5, w * 0.72);
          bgGrad.addColorStop(0, '#251E16');
          bgGrad.addColorStop(0.55, '#151519');
          bgGrad.addColorStop(1, '#0C0C0E');
          ctx2d.fillStyle = bgGrad;
          ctx2d.fillRect(0, 0, w, h);

          // Subtle spinning vinyl + sleeve art
          const cx = 310;
          const cy = 330;
          const angle = elapsedSec * 0.48;

          ctx2d.save();
          ctx2d.translate(cx, cy);
          ctx2d.rotate(angle);
          ctx2d.beginPath();
          ctx2d.arc(0, 0, 195, 0, Math.PI * 2);
          ctx2d.fillStyle = '#0B0B0D';
          ctx2d.fill();
          ctx2d.strokeStyle = '#33333D';
          ctx2d.lineWidth = 3;
          ctx2d.stroke();

          for (let gr = 125; gr < 185; gr += 10) {
            ctx2d.beginPath();
            ctx2d.arc(0, 0, gr, 0, Math.PI * 2);
            ctx2d.strokeStyle = 'rgba(255,255,255,0.04)';
            ctx2d.lineWidth = 1;
            ctx2d.stroke();
          }

          ctx2d.beginPath();
          ctx2d.arc(0, 0, 108, 0, Math.PI * 2);
          ctx2d.clip();
          if (coverLoaded) {
            ctx2d.drawImage(coverImg, -108, -108, 216, 216);
          } else {
            ctx2d.fillStyle = '#2C2318';
            ctx2d.fillRect(-108, -108, 216, 216);
          }
          ctx2d.restore();

          // Spindle center
          ctx2d.beginPath();
          ctx2d.arc(cx, cy, 12, 0, Math.PI * 2);
          ctx2d.fillStyle = '#111113';
          ctx2d.fill();
          ctx2d.strokeStyle = '#E59A3D';
          ctx2d.lineWidth = 3;
          ctx2d.stroke();

          // Right-hand metadata
          ctx2d.fillStyle = '#E59A3D';
          ctx2d.font = '600 22px system-ui, -apple-system, sans-serif';
          ctx2d.fillText(`Sonore · ${subtitle}`, 575, 225);

          ctx2d.fillStyle = '#F4F4F0';
          ctx2d.font = '700 48px system-ui, -apple-system, sans-serif';
          const shortTitle = title.length > 26 ? `${title.slice(0, 25)}…` : title;
          ctx2d.fillText(shortTitle, 575, 290);

          ctx2d.fillStyle = '#C8C8CE';
          ctx2d.font = '400 28px system-ui, -apple-system, sans-serif';
          const shortArtist = artist.length > 34 ? `${artist.slice(0, 33)}…` : artist;
          ctx2d.fillText(shortArtist, 575, 338);

          // Real-time amber spectrum analyzer bars
          analyser.getByteFrequencyData(freqData);
          const barCount = 40;
          const bx0 = 575;
          const byBase = 525;
          const bw = 11;
          const gap = 4;

          for (let i = 0; i < barCount; i++) {
            const bin = Math.min(freqData.length - 1, Math.floor((i / barCount) * 84));
            const val = freqData[bin] / 255;
            const bh = Math.max(6, val * (lyrics && lyrics.lines.length > 0 ? 112 : 145));
            const g = ctx2d.createLinearGradient(0, byBase - bh, 0, byBase);
            g.addColorStop(0, '#F7C97E');
            g.addColorStop(1, '#C97E24');
            ctx2d.fillStyle = g;
            ctx2d.fillRect(bx0 + i * (bw + gap), byBase - bh, bw, bh);
          }

          // Karaoke word-by-word lyrics overlay (when lyrics are present)
          if (lyrics && lyrics.lines.length > 0) {
            const lPos = findActiveLyricPosition(lyrics, elapsedSec);
            if (lPos.lineIndex >= 0) {
              const activeLine = lyrics.lines[lPos.lineIndex];
              ctx2d.save();
              ctx2d.font = '700 34px system-ui, -apple-system, sans-serif';
              ctx2d.textBaseline = 'middle';
              const words = activeLine.words;
              const spaceW = ctx2d.measureText(' ').width;
              const widths = words.map((wd) => ctx2d.measureText(wd.text).width);
              const totalW =
                widths.reduce((sum, x) => sum + x, 0) + Math.max(0, words.length - 1) * spaceW;

              const hasTrans = Boolean(activeLine.translation);
              let wx = (w - totalW) / 2;
              const wy = hasTrans ? 566 : 582;

              // Subtle dark backing ribbon for maximum legibility
              ctx2d.fillStyle = 'rgba(12, 12, 14, 0.76)';
              const padX = 24;
              const boxW = Math.min(w - 80, Math.max(totalW, hasTrans ? 520 : 0) + padX * 2);
              const boxX = (w - boxW) / 2;
              ctx2d.fillRect(boxX, hasTrans ? wy - 28 : wy - 28, boxW, hasTrans ? 82 : 56);

              for (let wi = 0; wi < words.length; wi++) {
                const wd = words[wi];
                const ww = widths[wi];
                if (wi < lPos.wordIndex) {
                  ctx2d.fillStyle = '#F7C97E';
                } else if (wi === lPos.wordIndex) {
                  const grad = ctx2d.createLinearGradient(wx, 0, wx + ww, 0);
                  const stop = Math.max(0, Math.min(1, lPos.wordProgress));
                  grad.addColorStop(0, '#F7C97E');
                  grad.addColorStop(stop, '#E59A3D');
                  grad.addColorStop(Math.min(1, stop + 0.02), '#9B9BA4');
                  grad.addColorStop(1, '#9B9BA4');
                  ctx2d.fillStyle = grad;
                } else {
                  ctx2d.fillStyle = '#7E7E89';
                }
                ctx2d.fillText(wd.text, wx, wy);
                wx += ww + spaceW;
              }

              if (hasTrans && activeLine.translation) {
                ctx2d.font = 'italic 400 22px system-ui, -apple-system, sans-serif';
                ctx2d.fillStyle = '#D8D8DF';
                const trText =
                  activeLine.translation.length > 76
                    ? `${activeLine.translation.slice(0, 75)}…`
                    : activeLine.translation;
                const trW = ctx2d.measureText(trText).width;
                ctx2d.fillText(trText, (w - trW) / 2, wy + 34);
              }
              ctx2d.restore();
            }
          }

          // Bottom timeline bar
          const px = 90;
          const py = 626;
          const pw = w - 180;
          ctx2d.fillStyle = '#2B2B33';
          ctx2d.fillRect(px, py, pw, 6);
          ctx2d.fillStyle = '#E59A3D';
          ctx2d.fillRect(px, py, pw * progress, 6);

          ctx2d.fillStyle = '#9B9BA4';
          ctx2d.font = '500 20px monospace';
          ctx2d.fillText(formatTime(elapsedSec), px, py + 36);
          const totLabel = formatTime(durationSec);
          ctx2d.fillText(totLabel, px + pw - ctx2d.measureText(totLabel).width, py + 36);

          onProgress?.(Math.round(progress * 100), elapsedSec);

          if (!stopped && elapsedMs < totalMs) {
            rafId = requestAnimationFrame(drawFrame);
          } else if (!stopped) {
            stopEarly();
          }
        };

        recorder.start(250);
        srcNode.start(0);
        rafId = requestAnimationFrame(drawFrame);
      } catch (err) {
        audioCtx?.close().catch(() => {});
        reject(err instanceof Error ? err : new Error('Impossible de démarrer l’export vidéo.'));
      }
    }
  );

  return { promise, stopEarly };
}
```

### `src/utils/format.ts`
_Formatage temps, tailles de fichiers et analyse des noms de fichiers MP3_

```ts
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
```

### `src/utils/folderImport.ts`
_Import récursif de dossiers entiers (centaines de MP3) et scan de durée_

```ts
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
```

### `src/utils/id3Parser.ts`
_Parseur binaire ID3v1/v2.2/v2.3/v2.4 + pochettes APIC/PIC + paroles USLT/SYLT_

```ts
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
```

### `src/utils/lyricsParser.ts`
_Parseur/exporteur LRC et LRC enrichi mot à mot, interpolation, stockage local_

```ts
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
```

### `src/hooks/usePWAInstall.ts`
_Hook d’installation PWA / macOS_

```ts
import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    sonoreDesktop?: {
      isElectron: boolean;
      platform: string;
    };
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
      Boolean(window.sonoreDesktop?.isElectron);

    setIsInstalled(isStandalone);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isOnline,
    isElectron: Boolean(window.sonoreDesktop?.isElectron),
    install,
  };
}
```

### `src/components/LiveInfoBanner.tsx`
_Fenêtre visible d’informations ID3 en direct + ruban karaoké + mode flottant/ancré_

```tsx
import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Disc3,
  Pause,
  PictureInPicture2,
  Pin,
  Play,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import type { KaraokeLyrics, Track } from '../types/audio';
import { formatFileSize, formatTime } from '../utils/format';
import { findActiveLyricPosition } from '../utils/lyricsParser';

interface LiveInfoBannerProps {
  track: Track | undefined;
  isPlaying: boolean;
  isLoadingTrack: boolean;
  currentTime: number;
  duration: number;
  activeEffectsLabel: string;
  scanProgress: { done: number; total: number } | null;
  lyrics?: KaraokeLyrics | null;
  onOpenKaraoke?: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function LiveInfoBanner({
  track,
  isPlaying,
  isLoadingTrack,
  currentTime,
  duration,
  activeEffectsLabel,
  scanProgress,
  lyrics,
  onOpenKaraoke,
  onTogglePlay,
  onPrev,
  onNext,
}: LiveInfoBannerProps) {
  const lyricPos = lyrics ? findActiveLyricPosition(lyrics, currentTime) : null;
  const activeLyricLine =
    lyrics && lyricPos && lyricPos.lineIndex >= 0 ? lyrics.lines[lyricPos.lineIndex] : null;
  // Expanded by default so live ID3 metadata is immediately visible as a window
  const [expanded, setExpanded] = useState(true);
  const [floating, setFloating] = useState(false);
  const [hidden, setHidden] = useState(false);

  if (!track) return null;

  const stateLabel = isLoadingTrack ? 'Chargement…' : isPlaying ? 'En lecture' : 'En pause';
  const progressPct = duration > 0 ? Math.max(0, Math.min(100, (currentTime / duration) * 100)) : 0;
  const tagSourceLabel =
    track.source === 'demo'
      ? 'Piste studio intégrée'
      : track.tagVersion
        ? track.tagVersion
        : track.metadataLoaded
          ? 'Nom de fichier'
          : 'Analyse…';

  // If user closed the window, keep a crisp launcher button visible
  if (hidden) {
    return (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setHidden(false)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1C1C21] border border-[#E59A3D]/50 text-xs font-medium text-[#F4F4F0] hover:bg-[#26231D] transition-colors cursor-pointer"
        >
          <Disc3 className="w-4 h-4 text-[#E59A3D]" />
          Afficher la fenêtre d’informations en direct
        </button>
      </div>
    );
  }

  const windowContent = (
    <section
      aria-label="Fenêtre d’informations en direct"
      className={`rounded-xl bg-[#1C1C21] border border-[#E59A3D]/45 overflow-hidden shadow-2xl ${
        floating
          ? 'fixed bottom-4 right-4 z-40 w-[min(460px,calc(100vw-2rem))]'
          : 'w-full'
      }`}
    >
      {/* Window titlebar */}
      <div className="px-4 py-2 bg-[#141418] border-b border-[#2B2B33] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`text-xs font-semibold truncate ${
              isPlaying ? 'text-[#E59A3D]' : 'text-[#F4F4F0]'
            }`}
          >
            Informations en direct
          </span>
          <span aria-hidden="true" className="text-[#4A4A55]">·</span>
          <span className="text-xs text-[#C8C8CE] whitespace-nowrap">{stateLabel}</span>
          <span aria-hidden="true" className="text-[#4A4A55] hidden sm:inline">·</span>
          <span className="text-xs font-mono-tabular text-[#E59A3D] whitespace-nowrap hidden sm:inline">
            {formatTime(currentTime)} / {duration > 0 ? formatTime(duration) : '—:—'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setFloating((f) => !f)}
            title={floating ? 'Ancrer en haut de la page' : 'Détacher en fenêtre flottante'}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[#C8C8CE] hover:text-[#F4F4F0] hover:bg-[#26262C] transition-colors cursor-pointer whitespace-nowrap"
          >
            {floating ? (
              <>
                <Pin className="w-3 h-3 text-[#E59A3D]" />
                Ancrer
              </>
            ) : (
              <>
                <PictureInPicture2 className="w-3 h-3 text-[#E59A3D]" />
                Flottante
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            title={expanded ? 'Réduire les détails ID3' : 'Afficher les détails ID3'}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[#C8C8CE] hover:text-[#F4F4F0] hover:bg-[#26262C] transition-colors cursor-pointer whitespace-nowrap"
          >
            {expanded ? 'Réduire' : 'Détails'}
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setHidden(true)}
            aria-label="Masquer la fenêtre"
            title="Masquer la fenêtre"
            className="p-1 rounded text-[#9B9BA4] hover:text-[#F4F4F0] hover:bg-[#26262C] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main live banner row */}
      <div className="px-4 py-3.5 flex items-center gap-4">
        {/* Real embedded cover art thumbnail */}
        <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-lg overflow-hidden bg-[#111113] border border-[#34343D] shrink-0">
          {track.coverUrl ? (
            <img
              src={track.coverUrl}
              alt={track.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#2B2318] to-[#141418] flex items-center justify-center">
              <Disc3 className="w-8 h-8 text-[#E59A3D]" />
            </div>
          )}
        </div>

        {/* Title / Artist / Effects */}
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#F4F4F0] truncate">
            {track.trackNumber ? `${track.trackNumber.split('/')[0].padStart(2, '0')} · ` : ''}
            {track.title}
          </h2>
          <p className="text-sm text-[#D6D6DC] truncate">
            {track.artist}
            {track.album ? ` · ${track.album}` : ''}
          </p>
          <p className="text-xs text-[#9B9BA4] truncate">
            Effets actifs : <span className="text-[#E59A3D]">{activeEffectsLabel}</span>
            <span aria-hidden="true"> · </span>
            <span className="font-mono-tabular">
              {formatTime(currentTime)} / {duration > 0 ? formatTime(duration) : '—:—'}
            </span>
          </p>
        </div>

        {/* Inline live controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Piste précédente"
            className="p-2 rounded-lg text-[#C8C8CE] hover:text-[#F4F4F0] hover:bg-[#26262C] transition-colors cursor-pointer"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Lecture'}
            disabled={isLoadingTrack}
            className="w-10 h-10 rounded-full bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-[#111113]" />
            ) : (
              <Play className="w-4 h-4 fill-[#111113] ml-0.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Piste suivante"
            className="p-2 rounded-lg text-[#C8C8CE] hover:text-[#F4F4F0] hover:bg-[#26262C] transition-colors cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live progress bar */}
      <div className="h-[3px] w-full bg-[#26262E]">
        <div
          className="h-full bg-[#E59A3D] transition-all duration-100"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Live karaoke lyric ribbon when lyrics are loaded */}
      {activeLyricLine && lyricPos && (
        <button
          type="button"
          onClick={onOpenKaraoke}
          className="w-full px-4 py-2 bg-[#161411] border-t border-[#3B2E1E] text-center hover:bg-[#1E1913] transition-colors cursor-pointer"
        >
          <span className="inline-flex flex-wrap items-baseline justify-center gap-x-1.5 text-sm sm:text-base font-display font-bold">
            {activeLyricLine.words.map((w, wi) => {
              const sung = wi < lyricPos.wordIndex;
              const singing = wi === lyricPos.wordIndex;
              return (
                <span
                  key={`${wi}-${w.start}`}
                  className={
                    singing
                      ? 'text-[#F7C97E] underline decoration-[#E59A3D] underline-offset-4'
                      : sung
                        ? 'text-[#E59A3D]'
                        : 'text-[#868690]'
                  }
                >
                  {w.text}
                </span>
              );
            })}
          </span>
          {activeLyricLine.translation && (
            <span className="block text-xs italic text-[#C8C8CE] mt-0.5 truncate">
              {activeLyricLine.translation}
            </span>
          )}
        </button>
      )}

      {/* Full ID3 metadata grid — open by default */}
      {expanded && (
        <div
          className={`px-4 py-3 bg-[#141418] border-t border-[#26262E] grid gap-x-5 gap-y-2.5 text-xs ${
            floating ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
          }`}
        >
          <div>
            <p className="text-[#868690] mb-0.5">Titre (ID3)</p>
            <p className="text-[#F4F4F0] truncate font-medium">{track.title}</p>
          </div>
          <div>
            <p className="text-[#868690] mb-0.5">Artiste</p>
            <p className="text-[#F4F4F0] truncate">{track.artist || 'Non renseigné'}</p>
          </div>
          <div>
            <p className="text-[#868690] mb-0.5">Album</p>
            <p className="text-[#F4F4F0] truncate">{track.album || 'Non renseigné'}</p>
          </div>
          <div>
            <p className="text-[#868690] mb-0.5">Année · Genre</p>
            <p className="text-[#F4F4F0] truncate">
              {track.year || '—'} · {track.genre || '—'}
            </p>
          </div>
          <div>
            <p className="text-[#868690] mb-0.5">Piste · BPM</p>
            <p className="text-[#F4F4F0] font-mono-tabular truncate">
              {track.trackNumber || '—'} · {track.bpm ? `${track.bpm} BPM` : '—'}
            </p>
          </div>
          <div>
            <p className="text-[#868690] mb-0.5">Source · Pochette</p>
            <p className="text-[#F4F4F0] truncate">
              {tagSourceLabel} · {track.hasEmbeddedCover ? 'Intégrée' : track.coverUrl ? 'Incluse' : 'Aucune'}
              {track.sizeBytes ? ` (${formatFileSize(track.sizeBytes)})` : ''}
            </p>
          </div>
        </div>
      )}

      {/* Background ID3 scan status strip when importing a folder */}
      {scanProgress && scanProgress.total > 0 && (
        <div className="px-4 py-1.5 bg-[#211C15] border-t border-[#5C4529] flex items-center justify-between gap-4 text-[11px] font-mono-tabular text-[#F7DFBA]">
          <span>Analyse des tags ID3, pochettes et durées en cours…</span>
          <span className="text-[#E59A3D] shrink-0">
            {scanProgress.done} / {scanProgress.total}
          </span>
        </div>
      )}
    </section>
  );

  return windowContent;
}
```

### `src/components/WaveformSeek.tsx`
_Barre de progression interactive sur vraie forme d’onde_

```tsx
import { useRef, useState } from 'react';
import { formatTime } from '../utils/format';

interface WaveformSeekProps {
  waveform: number[];
  currentTime: number;
  duration: number;
  onSeek: (seconds: number) => void;
}

export function WaveformSeek({ waveform, currentTime, duration, onSeek }: WaveformSeekProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const progress = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
  const bars = waveform.length > 0 ? waveform : new Array(80).fill(0.28);

  const ratioFromEvent = (clientX: number): number => {
    const el = containerRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    const ratio = ratioFromEvent(e.clientX);
    if (duration > 0) onSeek(ratio * duration);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ratio = ratioFromEvent(e.clientX);
    setHoverRatio(ratio);
    if (isDragging && duration > 0) {
      onSeek(ratio * duration);
    }
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  return (
    <div className="space-y-1.5 select-none">
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="Position de lecture"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(currentTime)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          setHoverRatio(null);
          setIsDragging(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') onSeek(Math.min(duration, currentTime + 5));
          if (e.key === 'ArrowLeft') onSeek(Math.max(0, currentTime - 5));
        }}
        className="relative h-14 w-full flex items-center gap-[2px] cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59A3D]/60 px-1"
      >
        {bars.map((amp, i) => {
          const barRatio = i / Math.max(1, bars.length - 1);
          const isPlayed = barRatio <= progress;
          const isHovered = hoverRatio !== null && barRatio <= hoverRatio && !isPlayed;
          const heightPct = Math.max(12, Math.min(96, amp * 96));

          return (
            <div
              key={i}
              className="flex-1 rounded-full transition-colors duration-75"
              style={{
                height: `${heightPct}%`,
                backgroundColor: isPlayed
                  ? '#E59A3D'
                  : isHovered
                    ? '#5C4529'
                    : '#31313A',
              }}
            />
          );
        })}

        {/* Playhead */}
        <div
          className="absolute top-0 bottom-0 w-[2px] bg-[#F4F4F0] pointer-events-none"
          style={{ left: `calc(${progress * 100}% - 1px)` }}
        />

        {/* Hover preview timestamp */}
        {hoverRatio !== null && duration > 0 && (
          <div
            className="absolute -top-6 px-1.5 py-0.5 rounded bg-[#26262C] border border-[#3A3A44] text-[11px] font-mono-tabular text-[#F4F4F0] pointer-events-none -translate-x-1/2"
            style={{ left: `${Math.max(6, Math.min(94, hoverRatio * 100))}%` }}
          >
            {formatTime(hoverRatio * duration)}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-xs font-mono-tabular text-[#9B9BA4]">
        <span>{formatTime(currentTime)}</span>
        <span>-{formatTime(Math.max(0, duration - currentTime))}</span>
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  );
}
```

### `src/components/Visualizer.tsx`
_Visualiseur 3 modes (spectre, oscilloscope, VU-mètre)_

```tsx
import { useEffect, useRef } from 'react';
import { audioEngine } from '../audio/audioEngine';
import type { VisualizerMode } from '../types/audio';

interface VisualizerProps {
  mode: VisualizerMode;
  isPlaying: boolean;
  onModeChange: (mode: VisualizerMode) => void;
}

const MODES: { id: VisualizerMode; label: string }[] = [
  { id: 'spectrum', label: 'Spectre' },
  { id: 'oscilloscope', label: 'Oscilloscope' },
  { id: 'vu', label: 'Vumètres' },
];

export function Visualizer({ mode, isPlaying, onModeChange }: VisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const peaksRef = useRef<number[]>(new Array(48).fill(0));
  const vuPeakRef = useRef({ l: 0, r: 0 });
  const vuSmoothRef = useRef({ l: 0, r: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const freqData = new Uint8Array(1024);
    const timeData = new Uint8Array(1024);
    const leftData = new Uint8Array(256);
    const rightData = new Uint8Array(256);

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(100, Math.floor(rect.width));
      const h = Math.max(60, Math.floor(rect.height));

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Subtle recessed analyzer grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const gy = Math.round((h / 4) * i) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      const analyser = audioEngine.mainAnalyser;
      const leftA = audioEngine.leftAnalyser;
      const rightA = audioEngine.rightAnalyser;

      if (mode === 'spectrum') {
        const barCount = 48;
        if (analyser) {
          analyser.getByteFrequencyData(freqData);
        } else {
          freqData.fill(0);
        }

        const gap = 3;
        const barW = Math.max(2, (w - gap * (barCount - 1)) / barCount);

        for (let i = 0; i < barCount; i++) {
          // Logarithmic bin sampling for musical visual balance
          const minBin = 1;
          const maxBin = Math.min(freqData.length - 1, 760);
          const startRatio = Math.pow(i / barCount, 2.05);
          const endRatio = Math.pow((i + 1) / barCount, 2.05);
          const sBin = Math.floor(minBin + startRatio * (maxBin - minBin));
          const eBin = Math.max(sBin + 1, Math.floor(minBin + endRatio * (maxBin - minBin)));

          let sum = 0;
          for (let b = sBin; b < eBin; b++) {
            sum += freqData[b];
          }
          const avg = sum / Math.max(1, eBin - sBin);
          let val = avg / 255;
          // Gentle treble tilt compensation
          val = Math.min(1, val * (0.95 + (i / barCount) * 0.45));
          if (!isPlaying && val < 0.01) val = 0;

          if (val > peaksRef.current[i]) {
            peaksRef.current[i] = val;
          } else {
            peaksRef.current[i] = Math.max(0, peaksRef.current[i] - 0.012);
          }

          const barH = Math.max(2, val * (h - 14));
          const x = i * (barW + gap);
          const y = h - barH;

          const grad = ctx.createLinearGradient(0, y, 0, h);
          grad.addColorStop(0, '#F5B55B');
          grad.addColorStop(0.6, '#E59A3D');
          grad.addColorStop(1, '#7D4E1D');
          ctx.fillStyle = val > 0.01 ? grad : '#2A2A31';
          ctx.fillRect(x, y, barW, barH);

          // Peak hold cap
          if (peaksRef.current[i] > 0.03) {
            const py = h - peaksRef.current[i] * (h - 14) - 3;
            ctx.fillStyle = '#F7DFBA';
            ctx.fillRect(x, Math.max(2, py), barW, 2);
          }
        }
      } else if (mode === 'oscilloscope') {
        if (analyser) {
          analyser.getByteTimeDomainData(timeData);
        } else {
          timeData.fill(128);
        }

        // Center reference line
        ctx.strokeStyle = 'rgba(229, 154, 61, 0.16)';
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();

        ctx.strokeStyle = '#E59A3D';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const slice = w / timeData.length;
        for (let i = 0; i < timeData.length; i++) {
          const v = (timeData[i] - 128) / 128;
          const x = i * slice;
          const y = h / 2 + v * (h * 0.44);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else {
        // Stereo L/R segmented VU meters
        let rmsL = 0;
        let rmsR = 0;
        if (leftA && rightA) {
          leftA.getByteTimeDomainData(leftData);
          rightA.getByteTimeDomainData(rightData);
          let sL = 0;
          let sR = 0;
          for (let i = 0; i < leftData.length; i++) {
            const vL = (leftData[i] - 128) / 128;
            const vR = (rightData[i] - 128) / 128;
            sL += vL * vL;
            sR += vR * vR;
          }
          rmsL = Math.min(1, Math.sqrt(sL / leftData.length) * 2.4);
          rmsR = Math.min(1, Math.sqrt(sR / rightData.length) * 2.4);
        }

        vuSmoothRef.current.l = vuSmoothRef.current.l * 0.72 + rmsL * 0.28;
        vuSmoothRef.current.r = vuSmoothRef.current.r * 0.72 + rmsR * 0.28;
        vuPeakRef.current.l = Math.max(vuSmoothRef.current.l, vuPeakRef.current.l - 0.008);
        vuPeakRef.current.r = Math.max(vuSmoothRef.current.r, vuPeakRef.current.r - 0.008);

        const segs = 32;
        const padLeft = 26;
        const meterW = w - padLeft - 8;
        const gap = 3;
        const segW = Math.max(3, (meterW - gap * (segs - 1)) / segs);
        const meterH = Math.max(16, (h - 38) / 2);

        const drawChannel = (label: string, val: number, peak: number, y: number) => {
          ctx.fillStyle = '#9B9BA4';
          ctx.font = '600 11px "JetBrains Mono", monospace';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, 6, y + meterH / 2);

          const peakIdx = Math.round(peak * (segs - 1));
          for (let i = 0; i < segs; i++) {
            const ratio = i / segs;
            const active = ratio <= val;
            const isPeak = peak > 0.03 && i === peakIdx;
            const x = padLeft + i * (segW + gap);

            if (active || isPeak) {
              if (ratio > 0.84) ctx.fillStyle = '#DC4C3E';
              else if (ratio > 0.66) ctx.fillStyle = '#F5B55B';
              else ctx.fillStyle = '#E59A3D';
            } else {
              ctx.fillStyle = '#26262C';
            }
            ctx.fillRect(x, y, segW, meterH);
          }
        };

        drawChannel('G', vuSmoothRef.current.l, vuPeakRef.current.l, 12);
        drawChannel('D', vuSmoothRef.current.r, vuPeakRef.current.r, 12 + meterH + 14);
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [mode, isPlaying]);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs font-medium text-[#9B9BA4]">Analyseur de sortie</span>
        <div className="flex items-center gap-0.5 rounded-md bg-[#111113] p-0.5 border border-[#2F2F36]">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onModeChange(m.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === m.id
                  ? 'bg-[#26262C] text-[#F4F4F0]'
                  : 'text-[#9B9BA4] hover:text-[#F4F4F0]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative h-28 w-full rounded-lg bg-[#111113] border border-[#2A2A31] overflow-hidden px-2 py-1.5">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>
    </div>
  );
}
```

### `src/components/FilterXYPad.tsx`
_Pavé X/Y tactile pour le filtre multimode (fréquence / résonance)_

```tsx
import { useRef, useState } from 'react';
import { formatFreq, freqToLogScale, logScaleToFreq } from '../utils/format';

interface FilterXYPadProps {
  frequency: number;
  q: number;
  enabled: boolean;
  onChange: (frequency: number, q: number) => void;
}

export function FilterXYPad({ frequency, q, enabled, onChange }: FilterXYPadProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const normX = freqToLogScale(frequency, 60, 18000);
  const normY = 1 - Math.max(0, Math.min(1, (q - 0.5) / 17.5));

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rx = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const ry = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    const newFreq = logScaleToFreq(rx, 60, 18000);
    const newQ = 0.5 + (1 - ry) * 17.5;
    onChange(Math.round(newFreq), Math.round(newQ * 10) / 10);
  };

  return (
    <div
      ref={padRef}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (dragging) updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerUp={() => setDragging(false)}
      className={`relative h-44 w-full rounded-lg border select-none touch-none overflow-hidden cursor-crosshair transition-opacity ${
        enabled
          ? 'bg-[#111113] border-[#34343D] opacity-100'
          : 'bg-[#111113] border-[#26262C] opacity-60'
      }`}
    >
      {/* Grid hairlines */}
      {[0.25, 0.5, 0.75].map((pos) => (
        <div
          key={`v-${pos}`}
          className="absolute top-0 bottom-0 w-px bg-[#23232A]"
          style={{ left: `${pos * 100}%` }}
        />
      ))}
      {[0.25, 0.5, 0.75].map((pos) => (
        <div
          key={`h-${pos}`}
          className="absolute left-0 right-0 h-px bg-[#23232A]"
          style={{ top: `${pos * 100}%` }}
        />
      ))}

      {/* Frequency axis markers */}
      <span className="absolute bottom-1.5 left-2 text-[10px] font-mono-tabular text-[#6F6F78] pointer-events-none">
        60 Hz
      </span>
      <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 text-[10px] font-mono-tabular text-[#6F6F78] pointer-events-none">
        1 kHz
      </span>
      <span className="absolute bottom-1.5 right-2 text-[10px] font-mono-tabular text-[#6F6F78] pointer-events-none">
        18 kHz
      </span>
      <span className="absolute top-1.5 left-2 text-[10px] font-mono-tabular text-[#6F6F78] pointer-events-none">
        Résonance Q
      </span>

      {/* Crosshair */}
      <div
        className="absolute top-0 bottom-0 w-px bg-[#E59A3D]/35 pointer-events-none"
        style={{ left: `${normX * 100}%` }}
      />
      <div
        className="absolute left-0 right-0 h-px bg-[#E59A3D]/35 pointer-events-none"
        style={{ top: `${normY * 100}%` }}
      />

      {/* Handle */}
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        style={{ left: `${normX * 100}%`, top: `${normY * 100}%` }}
      >
        <div
          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
            enabled
              ? 'border-[#E59A3D] bg-[#E59A3D]/25'
              : 'border-[#6F6F78] bg-[#26262C]/60'
          }`}
        >
          <div className={`w-1.5 h-1.5 rounded-full ${enabled ? 'bg-[#F4F4F0]' : 'bg-[#6F6F78]'}`} />
        </div>
      </div>

      {/* Live readout */}
      <div className="absolute top-1.5 right-2 text-[11px] font-mono-tabular text-[#F4F4F0] pointer-events-none">
        {formatFreq(frequency)} · Q {q.toFixed(1)}
      </div>
    </div>
  );
}
```

### `src/components/EqPanel.tsx`
_Égaliseur graphique 10 bandes avec préréglages_

```tsx
import { useEffect, useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import { EQ_LABELS, EQ_PRESETS } from '../audio/presets';
import type { EqState } from '../types/audio';
import { formatDb } from '../utils/format';

interface EqPanelProps {
  eq: EqState;
  onChange: (next: EqState) => void;
}

export function EqPanel({ eq, onChange }: EqPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Draw smooth EQ response curve
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(120, Math.floor(rect.width));
    const h = Math.max(60, Math.floor(rect.height));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, w, h);

    // 0 dB center line and +6/-6 guides
    [-6, 0, 6].forEach((db) => {
      const y = h / 2 - (db / 14) * (h / 2);
      ctx.strokeStyle = db === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(w, Math.round(y) + 0.5);
      ctx.stroke();
    });

    const pts = eq.bands.map((gain, i) => ({
      x: (i / (eq.bands.length - 1)) * (w - 28) + 14,
      y: h / 2 - ((eq.enabled ? gain : 0) / 14) * (h / 2),
    }));

    // Fill area under curve
    ctx.beginPath();
    ctx.moveTo(pts[0].x, h / 2);
    ctx.lineTo(pts[0].x, pts[0].y);
    for (let i = 0; i < pts.length - 1; i++) {
      const xc = (pts[i].x + pts[i + 1].x) / 2;
      const yc = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.lineTo(last.x, h / 2);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, eq.enabled ? 'rgba(229, 154, 61, 0.28)' : 'rgba(155, 155, 164, 0.1)');
    grad.addColorStop(1, 'rgba(229, 154, 61, 0.02)');
    ctx.fillStyle = grad;
    ctx.fill();

    // Stroke curve
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 0; i < pts.length - 1; i++) {
      const xc = (pts[i].x + pts[i + 1].x) / 2;
      const yc = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
    }
    ctx.lineTo(last.x, last.y);
    ctx.strokeStyle = eq.enabled ? '#E59A3D' : '#6F6F78';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Control dots
    pts.forEach((p) => {
      ctx.fillStyle = eq.enabled ? '#F4F4F0' : '#6F6F78';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }, [eq.bands, eq.enabled]);

  const setBand = (index: number, value: number) => {
    const next = [...eq.bands];
    next[index] = value;
    onChange({ ...eq, bands: next, presetId: 'custom' });
  };

  return (
    <div className="space-y-4">
      {/* Header row with presets */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 bg-[#111113] p-1 rounded-lg border border-[#2A2A31]">
          {EQ_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange({ enabled: true, presetId: preset.id, bands: [...preset.bands] })}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                eq.presetId === preset.id && eq.enabled
                  ? 'bg-[#2A2A32] text-[#F4F4F0]'
                  : 'text-[#9B9BA4] hover:text-[#F4F4F0]'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onChange({ ...eq, presetId: 'flat', bands: new Array(10).fill(0) })}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#9B9BA4] hover:text-[#F4F4F0] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Réinitialiser
        </button>
      </div>

      {/* Live EQ curve */}
      <div className="h-24 w-full rounded-lg bg-[#111113] border border-[#2A2A31] px-2 py-1 overflow-hidden">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      {/* 10 Vertical Faders */}
      <div className="overflow-x-auto pb-1">
        <div className="grid grid-cols-10 gap-1 min-w-[540px] items-center justify-items-center pt-1">
          {EQ_LABELS.map((label, i) => (
            <div key={label} className="flex flex-col items-center gap-1.5">
              <span className="text-[11px] font-mono-tabular text-[#9B9BA4] h-4">
                {eq.bands[i] === 0 ? '0' : eq.bands[i] > 0 ? `+${eq.bands[i].toFixed(0)}` : eq.bands[i].toFixed(0)}
              </span>
              <input
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={eq.bands[i]}
                aria-label={`Bande ${label} Hz (${formatDb(eq.bands[i])})`}
                onChange={(e) => setBand(i, parseFloat(e.target.value))}
                className={`eq-fader ${eq.enabled ? '' : 'opacity-45'}`}
              />
              <span className="text-[11px] font-mono-tabular text-[#9B9BA4]">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
```

### `src/components/EffectsRack.tsx`
_Rack Studio FX complet (EQ, filtre, vocoder+micro, réverb, écho, modulation, vinyle, compresseur)_

```tsx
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
```

### `src/components/LibraryPanel.tsx`
_Bibliothèque virtualisée 60fps pour centaines de MP3, filtres dossier, tri, glisser-déposer_

```tsx
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  FolderOpen,
  Music2,
  Pause,
  Play,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Track } from '../types/audio';
import { formatFileSize, formatTime } from '../utils/format';
import {
  collectAudioFilesFromDrop,
  collectAudioFilesFromInput,
  type DiscoveredAudioFile,
} from '../utils/folderImport';

type SortKey = 'default' | 'title' | 'folder' | 'duration';

const ROW_HEIGHT = 60;
const OVERSCAN = 6;

interface LibraryPanelProps {
  tracks: Track[];
  currentTrackId: string | null;
  isPlaying: boolean;
  isImporting: boolean;
  scanProgress: { done: number; total: number } | null;
  onSelectTrack: (track: Track) => void;
  onRemoveTrack: (trackId: string) => void;
  onClearLocalTracks: () => void;
  onImportDiscovered: (files: DiscoveredAudioFile[]) => void;
  onFilteredTracksChange?: (ids: string[]) => void;
  compact?: boolean;
}

export function LibraryPanel({
  tracks,
  currentTrackId,
  isPlaying,
  isImporting,
  scanProgress,
  onSelectTrack,
  onRemoveTrack,
  onClearLocalTracks,
  onImportDiscovered,
  onFilteredTracksChange,
  compact = false,
}: LibraryPanelProps) {
  const [query, setQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string>('__all__');
  const [sortKey, setSortKey] = useState<SortKey>('default');
  const [isDragOver, setIsDragOver] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(compact ? 420 : 540);

  const listRef = useRef<HTMLDivElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);

  // Set non-standard webkitdirectory attribute safely for TS compatibility
  useEffect(() => {
    const input = folderInputRef.current;
    if (!input) return;
    input.setAttribute('webkitdirectory', '');
    input.setAttribute('directory', '');
    input.setAttribute('mozdirectory', '');
  }, []);

  // Track visible scroll container height for accurate virtualization
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientHeight > 0) setViewportHeight(el.clientHeight);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [compact]);

  const localCount = useMemo(
    () => tracks.reduce((acc, t) => acc + (t.source === 'local' ? 1 : 0), 0),
    [tracks]
  );

  // Compute unique folders with counts
  const folderOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of tracks) {
      const key = t.folder || (t.source === 'demo' ? 'Pistes démo' : 'Fichiers importés');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], 'fr', { numeric: true, sensitivity: 'base' })
    );
  }, [tracks]);

  // Reset folder filter if selected folder was deleted
  useEffect(() => {
    if (selectedFolder !== '__all__' && !folderOptions.some(([name]) => name === selectedFolder)) {
      setSelectedFolder('__all__');
    }
  }, [folderOptions, selectedFolder]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tracks.filter((t) => {
      const folderName = t.folder || (t.source === 'demo' ? 'Pistes démo' : 'Fichiers importés');
      if (selectedFolder !== '__all__' && folderName !== selectedFolder) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        folderName.toLowerCase().includes(q)
      );
    });

    if (sortKey === 'default') return list;

    return [...list].sort((a, b) => {
      if (sortKey === 'title') {
        return a.title.localeCompare(b.title, 'fr', { numeric: true, sensitivity: 'base' });
      }
      if (sortKey === 'folder') {
        const fa = a.folder || a.album || '';
        const fb = b.folder || b.album || '';
        const cmp = fa.localeCompare(fb, 'fr', { numeric: true, sensitivity: 'base' });
        if (cmp !== 0) return cmp;
        return (a.relativePath || a.title).localeCompare(b.relativePath || b.title, 'fr', {
          numeric: true,
          sensitivity: 'base',
        });
      }
      return b.duration - a.duration;
    });
  }, [tracks, query, selectedFolder, sortKey]);

  // Keep parent next/prev aware of active filtered queue when searching/filtering
  useEffect(() => {
    onFilteredTracksChange?.(filtered.map((t) => t.id));
  }, [filtered, onFilteredTracksChange]);

  const totalHeight = filtered.length * ROW_HEIGHT;
  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const endIndex = Math.min(
    filtered.length,
    Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT) + OVERSCAN
  );
  const visibleSlice = filtered.slice(startIndex, endIndex);

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const discovered = await collectAudioFilesFromDrop(e.dataTransfer);
    onImportDiscovered(discovered);
  };

  const handleJumpToActive = () => {
    if (!currentTrackId || !listRef.current) return;
    const idx = filtered.findIndex((t) => t.id === currentTrackId);
    if (idx < 0) {
      setSelectedFolder('__all__');
      setQuery('');
      return;
    }
    const targetTop = Math.max(0, idx * ROW_HEIGHT - viewportHeight / 2 + ROW_HEIGHT / 2);
    listRef.current.scrollTo({ top: targetTop, behavior: 'smooth' });
  };

  const totalDuration = useMemo(
    () => filtered.reduce((acc, t) => acc + (t.duration || 0), 0),
    [filtered]
  );

  const formatTotalDuration = (sec: number) => {
    if (sec < 3600) return `${Math.floor(sec / 60)} min`;
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return `${h} h ${m.toString().padStart(2, '0')}`;
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragOver(false);
      }}
      onDrop={handleDrop}
      className={`rounded-xl bg-[#18181B] border transition-colors flex flex-col ${
        isDragOver ? 'border-[#E59A3D] bg-[#211C15]' : 'border-[#2B2B33]'
      } ${compact ? 'h-full' : ''}`}
    >
      {/* Hidden inputs */}
      <input
        ref={filesInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a,.opus"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportDiscovered(collectAudioFilesFromInput(e.target.files));
            e.target.value = '';
          }
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportDiscovered(collectAudioFilesFromInput(e.target.files));
            e.target.value = '';
          }
        }}
      />

      {/* Header */}
      <div className="p-4 border-b border-[#26262E] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-[#F4F4F0]">
              File de lecture
            </h2>
            <p className="text-xs text-[#9B9BA4] mt-0.5 font-mono-tabular">
              {filtered.length}
              {filtered.length !== tracks.length ? ` / ${tracks.length}` : ''}{' '}
              {filtered.length > 1 ? 'pistes' : 'piste'}
              {totalDuration > 0 ? ` · ${formatTotalDuration(totalDuration)}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#2C2419] hover:bg-[#3A2F20] border border-[#E59A3D]/50 text-xs font-medium text-[#F4F4F0] cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#E59A3D]" />
              Dossier
            </button>
            <button
              type="button"
              onClick={() => filesInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#23232A] hover:bg-[#2C2C35] text-xs font-medium text-[#F4F4F0] cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5 text-[#9B9BA4]" />
              MP3
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#6F6F78] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                listRef.current?.scrollTo({ top: 0 });
              }}
              placeholder="Rechercher un titre, artiste ou dossier..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#111113] border border-[#2A2A31] text-xs text-[#F4F4F0] placeholder:text-[#6F6F78] focus:outline-none focus:border-[#E59A3D]/60 transition-colors"
            />
          </div>

          <button
            type="button"
            onClick={handleJumpToActive}
            title="Aller à la piste en cours"
            aria-label="Aller à la piste en cours"
            className="h-9 w-9 rounded-lg bg-[#111113] border border-[#2A2A31] text-[#9B9BA4] hover:text-[#F4F4F0] hover:border-[#41414D] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <Crosshair className="w-4 h-4" />
          </button>
        </div>

        {/* Folder filter + Sort + Clear */}
        <div className="flex flex-wrap items-center gap-2">
          {folderOptions.length > 1 && (
            <select
              value={selectedFolder}
              onChange={(e) => {
                setSelectedFolder(e.target.value);
                listRef.current?.scrollTo({ top: 0 });
              }}
              aria-label="Filtrer par dossier"
              className="flex-1 min-w-[140px] h-8 px-2.5 rounded-md bg-[#111113] border border-[#2A2A31] text-xs text-[#C8C8CE] focus:outline-none focus:border-[#E59A3D]/60 cursor-pointer"
            >
              <option value="__all__">Tous les dossiers ({tracks.length})</option>
              {folderOptions.map(([name, count]) => (
                <option key={name} value={name}>
                  {name} ({count})
                </option>
              ))}
            </select>
          )}

          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            aria-label="Trier les pistes"
            className="h-8 px-2 rounded-md bg-[#111113] border border-[#2A2A31] text-xs text-[#C8C8CE] focus:outline-none focus:border-[#E59A3D]/60 cursor-pointer"
          >
            <option value="default">Tri : Ajout</option>
            <option value="title">Tri : Titre</option>
            <option value="folder">Tri : Dossier</option>
            <option value="duration">Tri : Durée</option>
          </select>

          {localCount > 0 && (
            confirmClear ? (
              <div className="inline-flex items-center gap-1 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    onClearLocalTracks();
                    setConfirmClear(false);
                  }}
                  className="h-8 px-2.5 rounded-md bg-[#3D1F1F] border border-[#7A3535] text-xs font-medium text-[#F5A8A0] cursor-pointer whitespace-nowrap"
                >
                  Confirmer ({localCount})
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="h-8 px-2 text-xs text-[#9B9BA4] hover:text-[#F4F4F0] cursor-pointer"
                >
                  Annuler
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="h-8 px-2.5 ml-auto rounded-md text-xs text-[#9B9BA4] hover:text-[#F28B82] hover:bg-[#2A2222] transition-colors cursor-pointer whitespace-nowrap"
              >
                Vider imports
              </button>
            )
          )}
        </div>
      </div>

      {/* Virtualized Track List (silky 60fps for 1000+ MP3s) */}
      <div
        ref={listRef}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        className={`flex-1 overflow-y-auto relative ${compact ? 'h-[400px]' : 'h-[540px]'}`}
      >
        {filtered.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Music2 className="w-7 h-7 text-[#4A4A55] mx-auto" />
            <p className="text-sm text-[#9B9BA4]">
              Aucune piste ne correspond à votre filtre.
            </p>
          </div>
        ) : (
          <div style={{ height: `${totalHeight}px`, position: 'relative', width: '100%' }}>
            {visibleSlice.map((track, offsetIdx) => {
              const idx = startIndex + offsetIdx;
              const active = track.id === currentTrackId;
              const displaySub =
                track.source === 'local'
                  ? [
                      track.artist,
                      track.album !== track.folder ? track.album : track.folder || track.formatLabel,
                      track.year,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : `${track.artist} · Démo`;

              return (
                <div
                  key={track.id}
                  onClick={() => onSelectTrack(track)}
                  style={{
                    position: 'absolute',
                    top: `${idx * ROW_HEIGHT}px`,
                    left: 0,
                    right: 0,
                    height: `${ROW_HEIGHT}px`,
                  }}
                  className={`group flex items-center gap-3 px-4 border-b border-[#23232A] cursor-pointer transition-colors ${
                    active ? 'bg-[#23201B]' : 'hover:bg-[#1F1F24]'
                  }`}
                >
                  <div className="relative w-10 h-10 rounded-md overflow-hidden bg-[#26262C] shrink-0">
                    {track.coverUrl ? (
                      <img
                        src={track.coverUrl}
                        alt={track.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#2B2620] to-[#17171B]">
                        <Music2 className="w-4 h-4 text-[#E59A3D]" />
                      </div>
                    )}
                    <div
                      className={`absolute inset-0 bg-black/55 flex items-center justify-center transition-opacity ${
                        active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      {active && isPlaying ? (
                        <Pause className="w-4 h-4 text-[#F4F4F0] fill-[#F4F4F0]" />
                      ) : (
                        <Play className="w-4 h-4 text-[#F4F4F0] fill-[#F4F4F0] ml-0.5" />
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[11px] font-mono-tabular text-[#6F6F78] shrink-0 w-7 text-right">
                        {(idx + 1).toString().padStart(2, '0')}
                      </span>
                      <p
                        className={`text-sm font-medium truncate ${
                          active ? 'text-[#E59A3D]' : 'text-[#F4F4F0]'
                        }`}
                      >
                        {track.title}
                      </p>
                    </div>
                    <p className="text-xs text-[#9B9BA4] truncate mt-0.5 pl-9">
                      {displaySub}
                      {track.sizeBytes ? ` · ${formatFileSize(track.sizeBytes)}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-mono-tabular text-[#9B9BA4] min-w-[38px] text-right">
                      {track.duration > 0 ? formatTime(track.duration) : '—:—'}
                    </span>
                    {track.source === 'local' && (
                      <button
                        type="button"
                        aria-label={`Supprimer ${track.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveTrack(track.id);
                        }}
                        className="p-1.5 rounded text-[#6F6F78] hover:text-[#DC4C3E] hover:bg-[#2A2222] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer status / drop guidance */}
      <div className="p-3 border-t border-[#26262E] text-center space-y-1.5">
        {scanProgress && scanProgress.total > 0 && (
          <div className="space-y-1">
            <div className="h-1 w-full rounded-full bg-[#26262E] overflow-hidden">
              <div
                className="h-full bg-[#E59A3D] transition-all duration-150"
                style={{
                  width: `${Math.round((scanProgress.done / Math.max(1, scanProgress.total)) * 100)}%`,
                }}
              />
            </div>
            <p className="text-[11px] font-mono-tabular text-[#9B9BA4]">
              Lecture des durées : {scanProgress.done} / {scanProgress.total}
            </p>
          </div>
        )}
        <p className="text-xs text-[#9B9BA4]">
          {isImporting
            ? 'Exploration du dossier en cours…'
            : isDragOver
              ? 'Déposez un dossier entier ou vos MP3 ici.'
              : 'Glissez-déposez un dossier complet (centaines de MP3) ou cliquez sur Dossier.'}
        </p>
      </div>
    </div>
  );
}
```

### `src/components/StemStudio.tsx`
_Studio 4 pistes, réglages d’affinage STFT, mixeur Mute/Solo/Volume/Pan et exports MP3/WAV/Vidéo_

```tsx
import { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  ListPlus,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Square,
  Volume2,
} from 'lucide-react';
import {
  encodeAudioBufferToMp3,
  encodeAudioBufferToWav,
  getBestVideoMimeType,
  renderStemMixBuffer,
  sanitizeFilename,
  startVideoExport,
  triggerDownload,
  type VideoExportController,
} from '../audio/exporters';
import {
  SEPARATION_PRESETS,
  STEM_META,
  createDefaultSeparationSettings,
  createDefaultStemMix,
} from '../audio/stemSeparator';
import type {
  KaraokeLyrics,
  SeparatedStemSet,
  StemId,
  StemMixState,
  StemSeparationSettings,
  Track,
} from '../types/audio';
import { formatTime } from '../utils/format';

interface StemStudioProps {
  currentTrack: Track | undefined;
  stemSet: SeparatedStemSet | null;
  stemMix: StemMixState;
  isStemPlaying: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  isSeparating: boolean;
  separateProgress: { pct: number; label: string } | null;
  lyrics?: KaraokeLyrics | null;
  onSeparate: (settings: StemSeparationSettings) => void;
  onChangeMix: (next: StemMixState) => void;
  onTogglePlayStems: () => void;
  onSeek: (seconds: number) => void;
  onSendStemToJukebox: (stemId: StemId | 'karaoke') => void;
}

type ExportTarget = StemId | 'mix' | 'karaoke';

export function StemStudio({
  currentTrack,
  stemSet,
  stemMix,
  isStemPlaying,
  isPlaying,
  currentTime,
  duration,
  isSeparating,
  separateProgress,
  lyrics,
  onSeparate,
  onChangeMix,
  onTogglePlayStems,
  onSeek,
  onSendStemToJukebox,
}: StemStudioProps) {
  const [sepSettings, setSepSettings] = useState<StemSeparationSettings>(() =>
    createDefaultSeparationSettings()
  );
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [exportTarget, setExportTarget] = useState<ExportTarget>('mix');
  const [mp3Bitrate, setMp3Bitrate] = useState<128 | 192 | 320>(192);
  const [videoDurationMode, setVideoDurationMode] = useState<'15' | '30' | '60' | 'full'>('30');

  const updateSepSetting = <K extends keyof StemSeparationSettings>(
    key: K,
    value: StemSeparationSettings[K]
  ) => {
    setSepSettings((prev) => ({
      ...prev,
      [key]: value,
      presetId: 'custom',
    }));
  };

  const activePresetSummary =
    SEPARATION_PRESETS.find((p) => p.id === sepSettings.presetId)?.summary ??
    `Réglage personnalisé · FFT ${sepSettings.fftSize} · Voix ${sepSettings.vocalLowHz}–${sepSettings.vocalHighHz} Hz`;
  const [exportStatus, setExportStatus] = useState<{
    kind: 'mp3' | 'wav' | 'video';
    pct: number;
    label: string;
  } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoCtrlRef = useRef<VideoExportController | null>(null);

  const videoSpec = getBestVideoMimeType();
  const anySolo = (Object.keys(stemMix) as StemId[]).some((k) => stemMix[k].solo);

  const buildMixForTarget = (target: ExportTarget): StemMixState => {
    if (target === 'mix') return stemMix;
    const base = createDefaultStemMix();
    if (target === 'karaoke') {
      base.vocals.muted = true;
      return base;
    }
    (Object.keys(base) as StemId[]).forEach((id) => {
      base[id].solo = id === target;
    });
    return base;
  };

  const labelForTarget = (target: ExportTarget): string => {
    if (target === 'mix') return 'Mixage personnalisé';
    if (target === 'karaoke') return 'Karaoké (sans voix)';
    return STEM_META.find((m) => m.id === target)?.label ?? target;
  };

  const updateChannel = (id: StemId, patch: Partial<StemMixState[StemId]>) => {
    onChangeMix({
      ...stemMix,
      [id]: { ...stemMix[id], ...patch },
    });
  };

  const applyQuickMix = (preset: 'all' | 'karaoke' | 'acapella' | 'rhythm') => {
    const next = createDefaultStemMix();
    if (preset === 'karaoke') {
      next.vocals.muted = true;
    } else if (preset === 'acapella') {
      next.vocals.solo = true;
    } else if (preset === 'rhythm') {
      next.bass.solo = true;
      next.drums.solo = true;
    }
    onChangeMix(next);
  };

  const handleExportMp3 = async (target: ExportTarget = exportTarget) => {
    if (!stemSet || exportStatus) return;
    setExportError(null);
    setExportNotice(null);
    try {
      setExportStatus({ kind: 'mp3', pct: 4, label: 'Mixage des pistes…' });
      const mixToRender = buildMixForTarget(target);
      const rendered = await renderStemMixBuffer(stemSet, mixToRender);
      setExportStatus({ kind: 'mp3', pct: 12, label: `Encodage MP3 (${mp3Bitrate} kbps)…` });
      const blob = await encodeAudioBufferToMp3(rendered, mp3Bitrate, (pct) => {
        setExportStatus({
          kind: 'mp3',
          pct: Math.max(12, pct),
          label: `Encodage MP3 (${mp3Bitrate} kbps)…`,
        });
      });
      const slug = `${sanitizeFilename(stemSet.sourceTitle)}-${sanitizeFilename(labelForTarget(target))}`;
      triggerDownload(blob, `${slug}.mp3`);
      setExportNotice(`Fichier « ${slug}.mp3 » téléchargé.`);
    } catch {
      setExportError('L’export MP3 a échoué. Vérifiez que la piste contient du son actif.');
    } finally {
      setExportStatus(null);
    }
  };

  const handleExportWav = async (target: ExportTarget = exportTarget) => {
    if (!stemSet || exportStatus) return;
    setExportError(null);
    setExportNotice(null);
    try {
      setExportStatus({ kind: 'wav', pct: 35, label: 'Génération WAV lossless…' });
      const mixToRender = buildMixForTarget(target);
      const rendered = await renderStemMixBuffer(stemSet, mixToRender);
      const blob = encodeAudioBufferToWav(rendered);
      const slug = `${sanitizeFilename(stemSet.sourceTitle)}-${sanitizeFilename(labelForTarget(target))}`;
      triggerDownload(blob, `${slug}.wav`);
      setExportNotice(`Fichier « ${slug}.wav » téléchargé.`);
    } catch {
      setExportError('L’export WAV a échoué.');
    } finally {
      setExportStatus(null);
    }
  };

  const handleExportVideo = async () => {
    if (!stemSet || exportStatus || !previewCanvasRef.current) return;
    setExportError(null);
    setExportNotice(null);
    try {
      const targetSec =
        videoDurationMode === 'full'
          ? stemSet.duration
          : Math.min(stemSet.duration, parseInt(videoDurationMode, 10));

      setExportStatus({
        kind: 'video',
        pct: 1,
        label: `Préparation vidéo ${videoSpec.label}…`,
      });
      const mixToRender = buildMixForTarget(exportTarget);
      const rendered = await renderStemMixBuffer(stemSet, mixToRender, targetSec);

      const ctrl = startVideoExport({
        buffer: rendered,
        title: stemSet.sourceTitle,
        artist: stemSet.sourceArtist,
        subtitle: labelForTarget(exportTarget),
        coverUrl: stemSet.coverUrl || undefined,
        lyrics: lyrics ?? undefined,
        previewCanvas: previewCanvasRef.current,
        durationSec: rendered.duration,
        onProgress: (pct, elapsed) => {
          setExportStatus({
            kind: 'video',
            pct,
            label: `Enregistrement ${videoSpec.label} · ${formatTime(elapsed)} / ${formatTime(rendered.duration)}`,
          });
        },
      });
      videoCtrlRef.current = ctrl;

      const { blob, extension } = await ctrl.promise;
      const slug = `${sanitizeFilename(stemSet.sourceTitle)}-${sanitizeFilename(labelForTarget(exportTarget))}`;
      triggerDownload(blob, `${slug}.${extension}`);
      setExportNotice(`Vidéo « ${slug}.${extension} » enregistrée et téléchargée.`);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'L’enregistrement vidéo n’a pas abouti.'
      );
    } finally {
      videoCtrlRef.current = null;
      setExportStatus(null);
    }
  };

  const stemPlayingNow = isStemPlaying && isPlaying;
  const effectiveDuration = stemSet ? stemSet.duration : duration;
  const progress =
    stemSet && effectiveDuration > 0
      ? Math.max(0, Math.min(1, currentTime / effectiveDuration))
      : 0;

  return (
    <div className="space-y-6">
      {/* Separation launcher header */}
      <section className="rounded-xl bg-[#18181B] border border-[#2B2B33] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F4F4F0]">
              Séparation voix & instruments
            </h1>
            <p className="text-sm text-[#9B9BA4] leading-relaxed">
              Séparation spectrale STFT phase-cohérente en 4 pistes (<span className="text-[#F4F4F0]">Voix, Basse, Batterie, Instruments</span>)
              sans filtrage en peigne, avec analyse harmonique/percussive (HPSS) et export MP3, WAV ou vidéo HD.
            </p>
            <p className="text-xs text-[#6F6F78]">
              Traitement 100 % local dans le navigateur (zéro envoi serveur). Pour les voix superposées à des instruments centrés, ajustez les curseurs ci-dessous.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showAdvanced
                  ? 'bg-[#2A2419] border-[#E59A3D] text-[#F7DFBA]'
                  : 'bg-[#111113] border-[#2A2A31] text-[#C8C8CE] hover:border-[#41414D] hover:text-[#F4F4F0]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Affiner le filtrage
              {showAdvanced ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSeparate(sepSettings)}
              disabled={!currentTrack || isSeparating}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {isSeparating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Scissors className="w-4 h-4" />
              )}
              {isSeparating
                ? 'Séparation en cours…'
                : stemSet?.sourceTrackId === currentTrack?.id
                  ? 'Reséparer cette piste'
                  : 'Séparer les pistes'}
            </button>
          </div>
        </div>

        {/* Separation profile selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1 bg-[#111113] p-1 rounded-lg border border-[#2A2A31]">
            {SEPARATION_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setSepSettings({ ...preset.settings })}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  sepSettings.presetId === preset.id
                    ? 'bg-[#2A2A32] text-[#F4F4F0]'
                    : 'text-[#9B9BA4] hover:text-[#F4F4F0]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-[#9B9BA4]">{activePresetSummary}</p>
        </div>

        {/* Expandable fine-tuning controls */}
        {showAdvanced && (
          <div className="rounded-lg bg-[#111113] border border-[#2A2A31] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
            {/* Vocal low cutoff */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C8C8CE]">Coupe-bas voix</span>
                <span className="font-mono-tabular text-[#E59A3D]">{sepSettings.vocalLowHz} Hz</span>
              </div>
              <input
                type="range"
                min={110}
                max={420}
                step={5}
                value={sepSettings.vocalLowHz}
                onChange={(e) => updateSepSetting('vocalLowHz', parseInt(e.target.value, 10))}
                className="studio-slider w-full"
              />
              <p className="text-[11px] text-[#6F6F78]">
                Montez si la basse ou les guitares graves passent dans la voix.
              </p>
            </div>

            {/* Vocal high cutoff */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C8C8CE]">Coupe-haut voix</span>
                <span className="font-mono-tabular text-[#E59A3D]">
                  {(sepSettings.vocalHighHz / 1000).toFixed(1)} kHz
                </span>
              </div>
              <input
                type="range"
                min={2800}
                max={9000}
                step={100}
                value={sepSettings.vocalHighHz}
                onChange={(e) => updateSepSetting('vocalHighHz', parseInt(e.target.value, 10))}
                className="studio-slider w-full"
              />
              <p className="text-[11px] text-[#6F6F78]">
                Montez pour retirer le souffle/sifflantes en mode Karaoké.
              </p>
            </div>

            {/* Stereo center selectivity */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C8C8CE]">Centrage stéréo voix</span>
                <span className="font-mono-tabular text-[#E59A3D]">
                  {sepSettings.centerSelectivity.toFixed(2)}×
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.05}
                value={sepSettings.centerSelectivity}
                onChange={(e) => updateSepSetting('centerSelectivity', parseFloat(e.target.value))}
                className="studio-slider w-full"
              />
              <p className="text-[11px] text-[#6F6F78]">
                Plus haut = isole strictement le centre (moins d’accompagnement).
              </p>
            </div>

            {/* Vocal removal strength */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C8C8CE]">Force d’isolation / retrait</span>
                <span className="font-mono-tabular text-[#E59A3D]">
                  {Math.round(sepSettings.vocalRemovalStrength * 100)} %
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.0}
                step={0.02}
                value={sepSettings.vocalRemovalStrength}
                onChange={(e) =>
                  updateSepSetting('vocalRemovalStrength', parseFloat(e.target.value))
                }
                className="studio-slider w-full"
              />
              <p className="text-[11px] text-[#6F6F78]">
                95–100 % idéal pour le karaoké ; plus doux = rendu plus naturel.
              </p>
            </div>

            {/* HPSS Percussion separation */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C8C8CE]">Séparation percussions (HPSS)</span>
                <span className="font-mono-tabular text-[#E59A3D]">
                  {Math.round(sepSettings.hpssStrength * 100)} %
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={sepSettings.hpssStrength}
                onChange={(e) => updateSepSetting('hpssStrength', parseFloat(e.target.value))}
                className="studio-slider w-full"
              />
              <p className="text-[11px] text-[#6F6F78]">
                Écarte la caisse claire et le charley de la piste Voix.
              </p>
            </div>

            {/* Anti-artifact smoothing & bass cutoff */}
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#C8C8CE]">Douceur / Anti-artefacts</span>
                  <span className="font-mono-tabular text-[#E59A3D]">
                    {Math.round(sepSettings.smoothing * 100)} %
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={sepSettings.smoothing}
                  onChange={(e) => updateSepSetting('smoothing', parseFloat(e.target.value))}
                  className="studio-slider w-full"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-0.5">
                <span className="text-xs text-[#C8C8CE]">Résolution FFT</span>
                <div className="flex items-center gap-0.5 bg-[#18181B] p-0.5 rounded-md border border-[#2A2A31]">
                  {([2048, 4096] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => updateSepSetting('fftSize', sz)}
                      className={`px-2 py-0.5 text-[11px] font-mono-tabular rounded transition-colors cursor-pointer ${
                        sepSettings.fftSize === sz
                          ? 'bg-[#2A2A32] text-[#F4F4F0]'
                          : 'text-[#9B9BA4] hover:text-[#F4F4F0]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Bass crossover & reset footer */}
            <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#23232A]">
              <div className="flex items-center gap-3 min-w-[240px] flex-1 max-w-sm">
                <span className="text-xs text-[#C8C8CE] whitespace-nowrap">Coupure basse</span>
                <input
                  type="range"
                  min={90}
                  max={260}
                  step={5}
                  value={sepSettings.bassCutoffHz}
                  onChange={(e) => updateSepSetting('bassCutoffHz', parseInt(e.target.value, 10))}
                  className="studio-slider flex-1"
                />
                <span className="text-xs font-mono-tabular text-[#E59A3D] w-12 text-right">
                  {sepSettings.bassCutoffHz} Hz
                </span>
              </div>

              <button
                type="button"
                onClick={() => setSepSettings(createDefaultSeparationSettings())}
                className="inline-flex items-center gap-1.5 text-xs text-[#9B9BA4] hover:text-[#F4F4F0] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Réinitialiser les réglages
              </button>
            </div>
          </div>
        )}

        {/* Active separation progress */}
        {isSeparating && separateProgress && (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs font-mono-tabular">
              <span className="text-[#C8C8CE]">{separateProgress.label}</span>
              <span className="text-[#E59A3D]">{separateProgress.pct} %</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#111113] overflow-hidden border border-[#2A2A31]">
              <div
                className="h-full bg-[#E59A3D] transition-all duration-150"
                style={{ width: `${separateProgress.pct}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Multi-track Mixer */}
      {stemSet ? (
        <>
          <section className="rounded-xl bg-[#18181B] border border-[#2B2B33] overflow-hidden">
            {/* Mixer toolbar */}
            <div className="p-4 sm:p-5 border-b border-[#26262E] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={onTogglePlayStems}
                  aria-label={stemPlayingNow ? 'Pause multipiste' : 'Lire les pistes'}
                  className="w-10 h-10 rounded-full bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  {stemPlayingNow ? (
                    <Pause className="w-4 h-4 fill-[#111113]" />
                  ) : (
                    <Play className="w-4 h-4 fill-[#111113] ml-0.5" />
                  )}
                </button>
                <div className="min-w-0">
                  <p className="font-display text-base font-semibold text-[#F4F4F0] truncate">
                    {stemSet.sourceTitle}
                  </p>
                  <p className="text-xs text-[#9B9BA4] font-mono-tabular truncate">
                    {stemSet.sourceArtist} · {formatTime(isStemPlaying ? currentTime : 0)} / {formatTime(stemSet.duration)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyQuickMix('all')}
                  className="px-2.5 py-1.5 rounded-md bg-[#111113] border border-[#2B2B33] hover:border-[#41414D] text-xs text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer whitespace-nowrap"
                >
                  Tout activer
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickMix('karaoke')}
                  className="px-2.5 py-1.5 rounded-md bg-[#111113] border border-[#2B2B33] hover:border-[#41414D] text-xs text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer whitespace-nowrap"
                >
                  Karaoké (sans voix)
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickMix('acapella')}
                  className="px-2.5 py-1.5 rounded-md bg-[#111113] border border-[#2B2B33] hover:border-[#41414D] text-xs text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer whitespace-nowrap"
                >
                  Voix seule
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickMix('rhythm')}
                  className="px-2.5 py-1.5 rounded-md bg-[#111113] border border-[#2B2B33] hover:border-[#41414D] text-xs text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer whitespace-nowrap"
                >
                  Rythmique
                </button>
                <button
                  type="button"
                  onClick={() => onChangeMix(createDefaultStemMix())}
                  title="Réinitialiser les volumes"
                  className="p-1.5 rounded-md text-[#9B9BA4] hover:text-[#F4F4F0] hover:bg-[#23232A] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 4 Horizontal Stem Tracks */}
            <div className="divide-y divide-[#23232A]">
              {STEM_META.map((meta) => {
                const ch = stemMix[meta.id];
                const isAudible = !ch.muted && (!anySolo || ch.solo);
                const wave = stemSet.waveforms[meta.id];

                return (
                  <div
                    key={meta.id}
                    className={`p-4 sm:px-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center transition-opacity ${
                      isAudible ? 'opacity-100' : 'opacity-45'
                    }`}
                  >
                    {/* Stem name & M/S buttons */}
                    <div className="lg:col-span-3 flex items-center justify-between lg:justify-start gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: meta.color }}
                          />
                          <span className="font-display text-sm font-semibold text-[#F4F4F0]">
                            {meta.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#9B9BA4] mt-0.5 truncate">
                          {meta.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 ml-auto lg:ml-2">
                        <button
                          type="button"
                          onClick={() => updateChannel(meta.id, { muted: !ch.muted })}
                          aria-pressed={ch.muted}
                          title="Muet"
                          className={`w-7 h-7 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                            ch.muted
                              ? 'bg-[#3D1F1F] border-[#8B3A3A] text-[#F5A8A0]'
                              : 'bg-[#111113] border-[#34343D] text-[#9B9BA4] hover:text-[#F4F4F0]'
                          }`}
                        >
                          M
                        </button>
                        <button
                          type="button"
                          onClick={() => updateChannel(meta.id, { solo: !ch.solo })}
                          aria-pressed={ch.solo}
                          title="Solo"
                          className={`w-7 h-7 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                            ch.solo
                              ? 'bg-[#E59A3D] border-[#E59A3D] text-[#111113]'
                              : 'bg-[#111113] border-[#34343D] text-[#9B9BA4] hover:text-[#F4F4F0]'
                          }`}
                        >
                          S
                        </button>
                      </div>
                    </div>

                    {/* Interactive stem waveform */}
                    <div
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const ratio = Math.max(
                          0,
                          Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))
                        );
                        onSeek(ratio * stemSet.duration);
                      }}
                      className="lg:col-span-4 h-12 rounded-lg bg-[#111113] border border-[#2A2A31] px-2 flex items-center gap-[2px] cursor-pointer relative overflow-hidden"
                    >
                      {wave.map((amp, i) => {
                        const r = i / Math.max(1, wave.length - 1);
                        const played = isStemPlaying && r <= progress;
                        return (
                          <div
                            key={i}
                            className="flex-1 rounded-full"
                            style={{
                              height: `${Math.max(12, Math.min(92, amp * 92))}%`,
                              backgroundColor: played
                                ? meta.color
                                : isAudible
                                  ? `${meta.color}55`
                                  : '#2C2C35',
                            }}
                          />
                        );
                      })}
                      {isStemPlaying && (
                        <div
                          className="absolute top-0 bottom-0 w-[2px] bg-[#F4F4F0] pointer-events-none"
                          style={{ left: `calc(${progress * 100}% - 1px)` }}
                        />
                      )}
                    </div>

                    {/* Volume & Pan controls */}
                    <div className="lg:col-span-3 flex items-center gap-3">
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#9B9BA4]">
                          <span className="inline-flex items-center gap-1">
                            <Volume2 className="w-3 h-3" /> Vol.
                          </span>
                          <span>{Math.round(ch.gain * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1.5}
                          step={0.01}
                          value={ch.gain}
                          onChange={(e) => updateChannel(meta.id, { gain: parseFloat(e.target.value) })}
                          className="studio-slider w-full"
                        />
                      </div>

                      <div className="w-20 space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#9B9BA4]">
                          <span>Pan</span>
                          <span>
                            {Math.abs(ch.pan) < 0.05
                              ? 'C'
                              : ch.pan < 0
                                ? `G${Math.round(Math.abs(ch.pan) * 100)}`
                                : `D${Math.round(ch.pan * 100)}`}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-1}
                          max={1}
                          step={0.05}
                          value={ch.pan}
                          onChange={(e) => updateChannel(meta.id, { pan: parseFloat(e.target.value) })}
                          className="studio-slider w-full"
                        />
                      </div>
                    </div>

                    {/* Per-stem Jukebox & quick MP3 download */}
                    <div className="lg:col-span-2 flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSendStemToJukebox(meta.id)}
                        title="Ajouter cette piste au jukebox"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#23232A] hover:bg-[#2E2E37] text-xs font-medium text-[#F4F4F0] cursor-pointer whitespace-nowrap"
                      >
                        <ListPlus className="w-3.5 h-3.5 text-[#E59A3D]" />
                        Jukebox
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(exportStatus)}
                        onClick={() => handleExportMp3(meta.id)}
                        title={`Télécharger ${meta.label} en MP3`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#111113] border border-[#34343D] hover:border-[#E59A3D]/60 text-xs font-medium text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        MP3
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Export Studio (MP3, WAV & HD MP4 Video) */}
          <section className="rounded-xl bg-[#18181B] border border-[#2B2B33] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#F4F4F0]">
                  Exporter en MP3, WAV ou vidéo MP4
                </h2>
                <p className="text-xs text-[#9B9BA4] mt-0.5">
                  Enregistrez votre mixage personnalisé ou une piste isolée avec une vidéo visualiseur HD (1280×720).
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSendStemToJukebox('karaoke')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#23232A] hover:bg-[#2E2E37] text-xs font-medium text-[#F4F4F0] cursor-pointer whitespace-nowrap"
              >
                <ListPlus className="w-3.5 h-3.5 text-[#E59A3D]" />
                Ajouter Karaoké au jukebox
              </button>
            </div>

            {exportError && (
              <div className="rounded-lg bg-[#2A1B1B] border border-[#5A2D2D] px-4 py-2.5 text-xs text-[#F28B82]">
                {exportError}
              </div>
            )}
            {exportNotice && !exportError && (
              <div className="rounded-lg bg-[#211C15] border border-[#5C4529] px-4 py-2.5 text-xs text-[#F7DFBA]">
                {exportNotice}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Export options */}
              <div className="lg:col-span-7 space-y-5">
                <div className="space-y-2">
                  <span className="text-xs text-[#C8C8CE] block">Pistes à enregistrer</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'mix', label: 'Mixage actuel' },
                        { id: 'karaoke', label: 'Karaoké (sans voix)' },
                        ...STEM_META.map((m) => ({ id: m.id, label: m.label })),
                      ] as { id: ExportTarget; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setExportTarget(opt.id)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                          exportTarget === opt.id
                            ? 'bg-[#2C2419] border-[#E59A3D] text-[#F4F4F0]'
                            : 'bg-[#111113] border-[#2B2B33] text-[#9B9BA4] hover:text-[#F4F4F0]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <span className="text-xs text-[#C8C8CE] block">Qualité MP3</span>
                    <div className="flex items-center gap-1 bg-[#111113] p-1 rounded-lg border border-[#2A2A31]">
                      {([128, 192, 320] as const).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setMp3Bitrate(k)}
                          className={`flex-1 py-1.5 text-xs font-mono-tabular rounded-md cursor-pointer transition-colors ${
                            mp3Bitrate === k
                              ? 'bg-[#2A2A32] text-[#F4F4F0]'
                              : 'text-[#9B9BA4] hover:text-[#F4F4F0]'
                          }`}
                        >
                          {k}k
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs text-[#C8C8CE] block">Durée vidéo ({videoSpec.label})</span>
                    <div className="flex items-center gap-1 bg-[#111113] p-1 rounded-lg border border-[#2A2A31]">
                      {(
                        [
                          { id: '15', label: '15 s' },
                          { id: '30', label: '30 s' },
                          { id: '60', label: '1 min' },
                          { id: 'full', label: 'Complète' },
                        ] as const
                      ).map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setVideoDurationMode(d.id)}
                          className={`flex-1 py-1.5 text-xs font-mono-tabular rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                            videoDurationMode === d.id
                              ? 'bg-[#2A2A32] text-[#F4F4F0]'
                              : 'text-[#9B9BA4] hover:text-[#F4F4F0]'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={Boolean(exportStatus)}
                    onClick={() => handleExportMp3()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    Enregistrer en MP3
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(exportStatus)}
                    onClick={() => handleExportWav()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#23232A] hover:bg-[#2E2E37] text-[#F4F4F0] text-xs font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 text-[#C8C8CE]" />
                    WAV sans perte
                  </button>

                  {exportStatus?.kind === 'video' ? (
                    <button
                      type="button"
                      onClick={() => videoCtrlRef.current?.stopEarly()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#3D1F1F] border border-[#8B3A3A] text-[#F5A8A0] text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      Arrêter et sauvegarder
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(exportStatus)}
                      onClick={handleExportVideo}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2C2419] hover:bg-[#3A2F20] border border-[#E59A3D]/60 text-[#F4F4F0] text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      <Film className="w-4 h-4 text-[#E59A3D]" />
                      Enregistrer vidéo {videoSpec.extension.toUpperCase()}
                    </button>
                  )}
                </div>

                {/* Live export progress */}
                {exportStatus && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs font-mono-tabular">
                      <span className="text-[#C8C8CE]">{exportStatus.label}</span>
                      <span className="text-[#E59A3D]">{exportStatus.pct} %</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#111113] overflow-hidden border border-[#2A2A31]">
                      <div
                        className="h-full bg-[#E59A3D] transition-all duration-150"
                        style={{ width: `${exportStatus.pct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* HD Video Preview Canvas */}
              <div className="lg:col-span-5 space-y-2">
                <span className="text-xs text-[#9B9BA4] block">
                  Aperçu vidéo HD (1280×720 · {videoSpec.label})
                </span>
                <div className="aspect-video w-full rounded-lg bg-[#0E0E10] border border-[#2B2B33] overflow-hidden relative flex items-center justify-center">
                  <canvas
                    ref={previewCanvasRef}
                    className={`w-full h-full object-contain ${
                      exportStatus?.kind === 'video' ? 'block' : 'hidden'
                    }`}
                  />
                  {exportStatus?.kind !== 'video' && (
                    <div className="text-center p-6 space-y-2">
                      <Film className="w-8 h-8 text-[#555562] mx-auto" />
                      <p className="text-xs text-[#9B9BA4] max-w-xs">
                        Cliquez sur <strong className="text-[#F4F4F0]">Enregistrer vidéo {videoSpec.extension.toUpperCase()}</strong> pour générer un clip avec vinyle animé, pochette et analyseur synchronisé.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        </>
      ) : (
        <div className="rounded-xl bg-[#18181B] border border-[#2B2B33] p-10 text-center space-y-3">
          <Scissors className="w-8 h-8 text-[#E59A3D] mx-auto" />
          <h2 className="font-display text-lg font-semibold text-[#F4F4F0]">
            Aucune piste séparée pour l’instant
          </h2>
          <p className="text-sm text-[#9B9BA4] max-w-md mx-auto">
            Cliquez sur <strong className="text-[#F4F4F0]">Séparer les pistes</strong> ci-dessus pour découper «{' '}
            {currentTrack?.title ?? 'la piste active'} » en 4 pistes indépendantes (Voix, Basse, Batterie et Instruments).
          </p>
        </div>
      )}
    </div>
  );
}
```

### `src/components/KaraokeView.tsx`
_Scène Karaoké mot à mot dorée, traduction française, mode scène, synchro au rythme et import/export .LRC_

```tsx
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  Languages,
  Loader2,
  Maximize2,
  Mic,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
  Upload,
  VolumeX,
} from 'lucide-react';
import { triggerDownload } from '../audio/exporters';
import type { KaraokeLyrics, SeparatedStemSet, Track } from '../types/audio';
import { formatTime } from '../utils/format';
import {
  findActiveLyricPosition,
  normalizeLyricLines,
  parseLyricsText,
  serializeToEnhancedLrc,
} from '../utils/lyricsParser';

interface KaraokeViewProps {
  track: Track | undefined;
  lyrics: KaraokeLyrics | null;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  stemSet: SeparatedStemSet | null;
  isKaraokeMixActive: boolean;
  isTranscribing: boolean;
  isTranslating: boolean;
  transcribeError: string | null;
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  onUpdateLyrics: (next: KaraokeLyrics | null) => void;
  onTranscribe: () => void;
  onTranslate: () => void;
  onToggleKaraokeMix: () => void;
  onClearTranscribeError: () => void;
}

type FontScale = 'normal' | 'large' | 'stage';

const SOURCE_LABELS: Record<KaraokeLyrics['source'], string> = {
  id3: 'Tags MP3 intégrés',
  lrc: 'Fichier .LRC',
  manual: 'Texte saisi',
  transcribed: 'Transcription audio',
};

export function KaraokeView({
  track,
  lyrics,
  currentTime,
  duration,
  isPlaying,
  stemSet,
  isKaraokeMixActive,
  isTranscribing,
  isTranslating,
  transcribeError,
  onTogglePlay,
  onSeek,
  onUpdateLyrics,
  onTranscribe,
  onTranslate,
  onToggleKaraokeMix,
  onClearTranscribeError,
}: KaraokeViewProps) {
  const [fontScale, setFontScale] = useState<FontScale>('large');
  const [showTranslation, setShowTranslation] = useState(true);
  const [stageFullscreen, setStageFullscreen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorText, setEditorText] = useState('');
  const [syncMode, setSyncMode] = useState(false);
  const [syncCursor, setSyncCursor] = useState(0);
  const [syncDraftStarts, setSyncDraftStarts] = useState<number[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const lrcInputRef = useRef<HTMLInputElement | null>(null);
  const activeLineRef = useRef<HTMLDivElement | null>(null);

  const activePos = useMemo(
    () => findActiveLyricPosition(lyrics, currentTime),
    [lyrics, currentTime]
  );

  // Smoothly keep the currently sung line centered in the lyrics viewport
  useEffect(() => {
    if (activePos.lineIndex >= 0 && activeLineRef.current && !editorOpen && !syncMode) {
      activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activePos.lineIndex, editorOpen, syncMode]);

  // Allow Escape to exit fullscreen stage mode & Space to tap-sync when in sync mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (stageFullscreen) setStageFullscreen(false);
        if (syncMode) setSyncMode(false);
        return;
      }
      if (syncMode && e.code === 'Space') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        e.stopPropagation();
        handleTapSyncLine();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  if (!track) return null;

  const trackKey = lyrics?.trackKey ?? `${track.id}::${track.title}::${track.artist}`;
  const hasCurrentStems = Boolean(stemSet && stemSet.sourceTrackId === track.id);

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseLyricsText(text, trackKey, duration, 'lrc');
      if (!parsed) {
        setNotice('Le fichier importé ne contient aucune parole exploitable.');
        return;
      }
      onUpdateLyrics({ ...parsed, trackKey });
      setNotice(`Paroles importées depuis « ${file.name} » (${parsed.lines.length} lignes).`);
      setEditorOpen(false);
    } catch {
      setNotice('Impossible de lire ce fichier de paroles.');
    }
  };

  const handleOpenEditor = () => {
    if (lyrics) {
      setEditorText(
        lyrics.lines.map((l) => l.text).join('\n')
      );
    } else {
      setEditorText('');
    }
    setEditorOpen(true);
    setSyncMode(false);
  };

  const handleSaveEditorText = () => {
    const parsed = parseLyricsText(editorText, trackKey, duration, 'manual');
    if (!parsed) {
      setNotice('Ajoutez au moins une ligne de texte.');
      return;
    }
    onUpdateLyrics({ ...parsed, trackKey });
    setEditorOpen(false);
    setNotice('Paroles enregistrées. Utilisez « Synchro au rythme » pour caler chaque ligne.');
  };

  const handleExportLrc = () => {
    if (!lyrics) return;
    const lrc = serializeToEnhancedLrc(lyrics, track.title, track.artist);
    const blob = new Blob([lrc], { type: 'text/plain;charset=utf-8' });
    const safeName = (track.title || 'karaoke').replace(/[^\p{L}\p{N}._-]+/gu, '-');
    triggerDownload(blob, `${safeName}.lrc`);
    setNotice(`Fichier « ${safeName}.lrc » téléchargé (synchronisation mot à mot incluse).`);
  };

  const handleAdjustOffset = (delta: number) => {
    if (!lyrics) return;
    const nextOffset = Math.max(-10, Math.min(10, Number((lyrics.offsetSec + delta).toFixed(2))));
    onUpdateLyrics({ ...lyrics, offsetSec: nextOffset });
  };

  const handleStartSyncMode = () => {
    if (!lyrics || lyrics.lines.length === 0) return;
    setEditorOpen(false);
    setSyncCursor(0);
    setSyncDraftStarts([]);
    setSyncMode(true);
    onSeek(0);
    if (!isPlaying) onTogglePlay();
  };

  const handleTapSyncLine = () => {
    if (!lyrics || !syncMode) return;
    const nextStarts = [...syncDraftStarts, currentTime];
    const nextCursor = syncCursor + 1;

    if (nextCursor >= lyrics.lines.length) {
      // Finalize synchronized lines with word-level interpolation
      const rebuilt = normalizeLyricLines(
        lyrics.lines.map((l, i) => ({
          start: nextStarts[i] ?? l.start,
          text: l.text,
        })),
        duration
      );
      onUpdateLyrics({ ...lyrics, source: 'lrc', offsetSec: 0, lines: rebuilt });
      setSyncMode(false);
      setNotice('Synchronisation manuelle enregistrée avec surbrillance mot à mot.');
    } else {
      setSyncDraftStarts(nextStarts);
      setSyncCursor(nextCursor);
    }
  };

  const activeSizeClass =
    fontScale === 'stage'
      ? 'text-4xl sm:text-5xl lg:text-6xl leading-[1.22]'
      : fontScale === 'large'
        ? 'text-3xl sm:text-4xl lg:text-5xl leading-[1.25]'
        : 'text-2xl sm:text-3xl leading-[1.3]';

  const inactiveSizeClass =
    fontScale === 'stage'
      ? 'text-xl sm:text-2xl lg:text-3xl'
      : fontScale === 'large'
        ? 'text-lg sm:text-xl lg:text-2xl'
        : 'text-base sm:text-lg';

  const progressPct = duration > 0 ? Math.max(0, Math.min(100, (currentTime / duration) * 100)) : 0;

  return (
    <div
      className={
        stageFullscreen
          ? 'fixed inset-0 z-50 bg-[#0D0D10] flex flex-col p-4 sm:p-8'
          : 'space-y-5'
      }
    >
      {/* Hidden file picker for .lrc / .txt */}
      <input
        ref={lrcInputRef}
        type="file"
        accept=".lrc,.txt,.srt,text/plain"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImportFile(f);
          e.target.value = '';
        }}
      />

      {/* Top Controls Bar */}
      <section className="rounded-xl bg-[#18181B] border border-[#2B2B33] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F4F4F0] truncate">
              Karaoké
            </h1>
            {lyrics && (
              <span className="text-xs text-[#E59A3D] font-medium">
                {SOURCE_LABELS[lyrics.source]} · {lyrics.lines.length} lignes
              </span>
            )}
          </div>
          <p className="text-xs text-[#9B9BA4] truncate">
            {track.title} — {track.artist}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Vocal cut toggle when stems exist */}
          {hasCurrentStems && (
            <button
              type="button"
              onClick={onToggleKaraokeMix}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isKaraokeMixActive
                  ? 'bg-[#2A2419] border-[#E59A3D] text-[#F7DFBA]'
                  : 'bg-[#111113] border-[#2A2A31] text-[#C8C8CE] hover:border-[#41414D]'
              }`}
            >
              <VolumeX className="w-3.5 h-3.5" />
              {isKaraokeMixActive ? 'Voix coupée' : 'Couper la voix'}
            </button>
          )}

          {/* Auto-transcribe audio */}
          <button
            type="button"
            onClick={onTranscribe}
            disabled={isTranscribing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {isTranscribing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {isTranscribing
              ? 'Transcription…'
              : hasCurrentStems
                ? 'Transcrire la piste Voix'
                : 'Transcrire l’audio'}
          </button>

          {/* Translate lyrics to French */}
          {lyrics && (
            <button
              type="button"
              onClick={onTranslate}
              disabled={isTranslating}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111113] border border-[#3B2E1E] hover:border-[#E59A3D] text-xs font-medium text-[#F7DFBA] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {isTranslating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E59A3D]" />
              ) : (
                <Languages className="w-3.5 h-3.5 text-[#E59A3D]" />
              )}
              {isTranslating
                ? 'Traduction…'
                : lyrics.lines.some((l) => Boolean(l.translation))
                  ? 'Retraduire FR'
                  : 'Traduire en français'}
            </button>
          )}

          {/* Import .lrc / .txt */}
          <button
            type="button"
            onClick={() => lrcInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111113] border border-[#2A2A31] hover:border-[#41414D] text-xs font-medium text-[#C8C8CE] hover:text-[#F4F4F0] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Importer .LRC
          </button>

          {/* Text editor */}
          <button
            type="button"
            onClick={handleOpenEditor}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111113] border border-[#2A2A31] hover:border-[#41414D] text-xs font-medium text-[#C8C8CE] hover:text-[#F4F4F0] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Éditer
          </button>

          {/* Fullscreen stage */}
          <button
            type="button"
            onClick={() => setStageFullscreen((v) => !v)}
            aria-label={stageFullscreen ? 'Quitter le plein écran' : 'Mode scène plein écran'}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111113] border border-[#2A2A31] hover:border-[#41414D] text-xs font-medium text-[#C8C8CE] hover:text-[#F4F4F0] transition-colors cursor-pointer whitespace-nowrap"
          >
            {stageFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{stageFullscreen ? 'Réduire' : 'Scène'}</span>
          </button>
        </div>
      </section>

      {/* Errors / Notices */}
      {transcribeError && (
        <div className="flex items-center justify-between gap-4 rounded-lg bg-[#2A1B1B] border border-[#5A2D2D] px-4 py-2.5 text-xs text-[#F28B82]">
          <span>{transcribeError}</span>
          <button
            type="button"
            onClick={onClearTranscribeError}
            className="text-[#F4F4F0] hover:underline shrink-0 cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}
      {notice && !transcribeError && (
        <div className="flex items-center justify-between gap-4 rounded-lg bg-[#211C15] border border-[#5C4529] px-4 py-2.5 text-xs text-[#F7DFBA]">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[#E59A3D] hover:underline shrink-0 cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Lyrics Editor Drawer */}
      {editorOpen && (
        <section className="rounded-xl bg-[#18181B] border border-[#2B2B33] p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-[#F4F4F0]">
              Coller ou modifier les paroles
            </h2>
            <span className="text-xs text-[#9B9BA4]">
              Formats acceptés : texte simple ou LRC avec minutage [mm:ss.xx]
            </span>
          </div>
          <textarea
            rows={8}
            value={editorText}
            onChange={(e) => setEditorText(e.target.value)}
            placeholder={'[00:12.00] Première ligne chantée\n[00:16.50] Deuxième ligne chantée\n...'}
            className="w-full rounded-lg bg-[#111113] border border-[#2A2A31] focus:border-[#E59A3D] focus:outline-none p-3 text-sm text-[#F4F4F0] placeholder:text-[#5B5B66] font-mono"
          />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="px-3 py-1.5 rounded-lg text-xs text-[#9B9BA4] hover:text-[#F4F4F0] cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleSaveEditorText}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] text-xs font-semibold cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Afficher en karaoké
            </button>
          </div>
        </section>
      )}

      {/* Tap-to-sync Live Bar */}
      {syncMode && lyrics && (
        <section className="rounded-xl bg-[#241E16] border border-[#E59A3D]/60 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-semibold text-[#E59A3D]">
              Synchronisation en direct · Ligne {syncCursor + 1} / {lyrics.lines.length}
            </p>
            <p className="font-display text-lg font-bold text-[#F4F4F0] truncate">
              {lyrics.lines[syncCursor]?.text}
            </p>
            <p className="text-[11px] text-[#C8C8CE]">
              Appuyez sur <span className="font-mono text-[#F7C97E]">Espace</span> ou cliquez au moment exact où cette phrase commence.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTapSyncLine}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] text-xs font-semibold cursor-pointer"
            >
              <Timer className="w-4 h-4" />
              Caler cette ligne ({formatTime(currentTime)})
            </button>
            <button
              type="button"
              onClick={() => setSyncMode(false)}
              className="px-3 py-2 rounded-lg text-xs text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer"
            >
              Annuler
            </button>
          </div>
        </section>
      )}

      {/* Main Karaoke Stage */}
      <section
        className={`relative rounded-xl border border-[#2B2B33] overflow-hidden flex flex-col justify-between ${
          stageFullscreen ? 'flex-1 min-h-0' : 'min-h-[460px] max-h-[68vh]'
        }`}
        style={{ backgroundColor: '#121216' }}
      >
        {/* Subtle blurred album art backdrop */}
        {track.coverUrl && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center opacity-18 blur-3xl scale-110 pointer-events-none"
            style={{ backgroundImage: `url(${track.coverUrl})` }}
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#111113]/80 via-[#111113]/65 to-[#111113]/92 pointer-events-none"
        />

        {/* Secondary stage toolbar (size, offset, sync, export) */}
        {lyrics && !editorOpen && (
          <div className="relative z-10 px-4 sm:px-6 py-3 border-b border-[#26262E]/80 flex flex-wrap items-center justify-between gap-3 bg-[#141418]/60 backdrop-blur">
            <div className="flex items-center gap-1 bg-[#111113] p-0.5 rounded-md border border-[#2A2A31]">
              {(
                [
                  { id: 'normal', label: 'Normal' },
                  { id: 'large', label: 'Grand' },
                  { id: 'stage', label: 'Scène' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setFontScale(s.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                    fontScale === s.id
                      ? 'bg-[#2A2A32] text-[#F4F4F0]'
                      : 'text-[#9B9BA4] hover:text-[#F4F4F0]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {lyrics.lines.some((l) => Boolean(l.translation)) && (
                <button
                  type="button"
                  onClick={() => setShowTranslation((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border transition-colors cursor-pointer ${
                    showTranslation
                      ? 'bg-[#2A2419] border-[#E59A3D]/60 text-[#F7DFBA]'
                      : 'bg-[#111113] border-[#2A2A31] text-[#9B9BA4] hover:text-[#F4F4F0]'
                  }`}
                >
                  <Languages className="w-3.5 h-3.5" />
                  Traduction FR
                </button>
              )}
              <div className="flex items-center gap-1 bg-[#111113] px-2 py-1 rounded-md border border-[#2A2A31]">
                <span className="text-[#9B9BA4] mr-1">Synchro</span>
                <button
                  type="button"
                  onClick={() => handleAdjustOffset(-0.25)}
                  className="px-1.5 py-0.5 rounded hover:bg-[#26262C] text-[#F4F4F0] font-mono-tabular cursor-pointer"
                >
                  −0,25s
                </button>
                <span className="font-mono-tabular text-[#E59A3D] min-w-[46px] text-center">
                  {lyrics.offsetSec >= 0 ? `+${lyrics.offsetSec.toFixed(2)}` : lyrics.offsetSec.toFixed(2)}s
                </span>
                <button
                  type="button"
                  onClick={() => handleAdjustOffset(0.25)}
                  className="px-1.5 py-0.5 rounded hover:bg-[#26262C] text-[#F4F4F0] font-mono-tabular cursor-pointer"
                >
                  +0,25s
                </button>
                {Math.abs(lyrics.offsetSec) > 0.01 && (
                  <button
                    type="button"
                    onClick={() => onUpdateLyrics({ ...lyrics, offsetSec: 0 })}
                    title="Remettre le décalage à 0"
                    className="p-0.5 text-[#9B9BA4] hover:text-[#F4F4F0] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleStartSyncMode}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#111113] border border-[#2A2A31] hover:border-[#E59A3D] text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer"
              >
                <Timer className="w-3.5 h-3.5 text-[#E59A3D]" />
                Synchro au rythme
              </button>

              <button
                type="button"
                onClick={handleExportLrc}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#111113] border border-[#2A2A31] hover:border-[#41414D] text-[#C8C8CE] hover:text-[#F4F4F0] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Exporter .LRC
              </button>

              <button
                type="button"
                onClick={() => {
                  onUpdateLyrics(null);
                  setNotice('Paroles effacées pour ce morceau.');
                }}
                title="Supprimer les paroles"
                className="p-1.5 rounded-md text-[#9B9BA4] hover:text-[#F28B82] hover:bg-[#2A1B1B] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Lyrics Scroll Canvas */}
        <div className="relative z-10 flex-1 overflow-y-auto px-5 sm:px-10 py-12 sm:py-16">
          {!lyrics ? (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center gap-4 max-w-lg mx-auto">
              <div className="w-14 h-14 rounded-2xl bg-[#241E16] border border-[#5C4529] flex items-center justify-center">
                <Mic className="w-7 h-7 text-[#E59A3D]" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-bold text-[#F4F4F0]">
                  Aucune parole pour « {track.title} »
                </h2>
                <p className="text-sm text-[#9B9BA4] leading-relaxed">
                  {track.source === 'demo'
                    ? 'Cette piste de démonstration intégrée est instrumentale. Importez un MP3 chanté pour transcrire ses paroles, ou importez un fichier .LRC.'
                    : 'Lancez la transcription automatique de l’audio pour synchroniser chaque mot chanté, ou importez votre fichier .LRC / collez le texte.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onTranscribe}
                  disabled={isTranscribing}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {isTranscribing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {isTranscribing ? 'Transcription en cours…' : 'Transcrire les paroles'}
                </button>
                <button
                  type="button"
                  onClick={() => lrcInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#18181B] border border-[#32323B] hover:border-[#E59A3D] text-[#F4F4F0] text-xs font-medium cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[#E59A3D]" />
                  Importer .LRC / .TXT
                </button>
                <button
                  type="button"
                  onClick={handleOpenEditor}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#18181B] border border-[#32323B] hover:border-[#41414D] text-[#C8C8CE] text-xs font-medium cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                  Coller le texte
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8 text-center py-6">
              {lyrics.lines.map((line, li) => {
                const isActive = li === activePos.lineIndex;
                const isPast = activePos.lineIndex >= 0 && li < activePos.lineIndex;

                return (
                  <div
                    key={`${li}-${line.start}`}
                    ref={isActive ? activeLineRef : undefined}
                    onClick={() => onSeek(Math.max(0, line.start - lyrics.offsetSec))}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onSeek(Math.max(0, line.start - lyrics.offsetSec));
                    }}
                    className={`cursor-pointer select-none transition-all duration-300 px-3 py-1.5 rounded-xl ${
                      isActive
                        ? `${activeSizeClass} font-display font-bold tracking-tight scale-[1.02]`
                        : isPast
                          ? `${inactiveSizeClass} font-display font-medium text-[#565662] hover:text-[#9B9BA4]`
                          : `${inactiveSizeClass} font-display font-semibold text-[#8A8A96] hover:text-[#E8E8EC]`
                    }`}
                  >
                    {isActive && line.words.length > 0 ? (
                      <span className="inline-flex flex-wrap items-baseline justify-center gap-x-[0.28em] gap-y-1">
                        {line.words.map((word, wi) => {
                          const sung = wi < activePos.wordIndex;
                          const singing = wi === activePos.wordIndex;
                          const pct = singing
                            ? Math.round(activePos.wordProgress * 100)
                            : sung
                              ? 100
                              : 0;

                          return (
                            <span
                              key={`${wi}-${word.start}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSeek(Math.max(0, word.start - lyrics.offsetSec));
                              }}
                              className={`inline-block transition-transform duration-150 ${
                                singing ? 'scale-105' : ''
                              }`}
                              style={
                                pct > 0 && pct < 100
                                  ? {
                                      backgroundImage: `linear-gradient(90deg, #F7C97E 0%, #E59A3D ${pct}%, #6F6F7C ${Math.min(
                                        100,
                                        pct + 2
                                      )}%, #6F6F7C 100%)`,
                                      WebkitBackgroundClip: 'text',
                                      backgroundClip: 'text',
                                      color: 'transparent',
                                      filter: 'drop-shadow(0 0 14px rgba(229, 154, 61, 0.35))',
                                    }
                                  : sung
                                    ? {
                                        color: '#F7C97E',
                                        textShadow: '0 0 18px rgba(229, 154, 61, 0.25)',
                                      }
                                    : {
                                        color: '#6F6F7C',
                                      }
                              }
                            >
                              {word.text}
                            </span>
                          );
                        })}
                      </span>
                    ) : (
                      <span>{line.text}</span>
                    )}

                    {/* French translation directly underneath the karaoke line */}
                    {showTranslation && line.translation && (
                      <p
                        className={`mt-1.5 font-sans font-normal italic tracking-normal transition-opacity ${
                          isActive
                            ? fontScale === 'stage'
                              ? 'text-xl sm:text-2xl text-[#D8D8DF]'
                              : fontScale === 'large'
                                ? 'text-lg sm:text-xl text-[#D8D8DF]'
                                : 'text-base text-[#D8D8DF]'
                            : isPast
                              ? 'text-sm text-[#4A4A55]'
                              : 'text-sm sm:text-base text-[#787886]'
                        }`}
                      >
                        {line.translation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom stage transport & timeline */}
        <div className="relative z-10 px-4 sm:px-6 py-3 bg-[#141418]/85 backdrop-blur border-t border-[#26262E] flex items-center gap-4">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Lecture'}
            className="w-9 h-9 rounded-full bg-[#E59A3D] hover:bg-[#F0AD58] text-[#111113] flex items-center justify-center shrink-0 cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-[#111113]" />
            ) : (
              <Play className="w-4 h-4 fill-[#111113] ml-0.5" />
            )}
          </button>

          <span className="text-[11px] font-mono-tabular text-[#E59A3D] w-11 text-right shrink-0">
            {formatTime(currentTime)}
          </span>

          <div
            onClick={(e) => {
              if (duration <= 0) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              onSeek(ratio * duration);
            }}
            className="flex-1 h-2 rounded-full bg-[#2B2B33] overflow-hidden cursor-pointer"
          >
            <div className="h-full bg-[#E59A3D]" style={{ width: `${progressPct}%` }} />
          </div>

          <span className="text-[11px] font-mono-tabular text-[#9B9BA4] w-11 shrink-0">
            {duration > 0 ? formatTime(duration) : '—:—'}
          </span>
        </div>
      </section>
    </div>
  );
}
```

### `src/components/MacInstallControl.tsx`
_Bandeau d’installation macOS / PWA hors ligne_

```tsx
import { useState } from 'react';
import { Download, Laptop, X } from 'lucide-react';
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

          {!isInstalled && (
            <div className="flex items-center gap-3">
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
            </div>
          )}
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
```

### `MACOS_BUILD.md`
_Procédure détaillée de création de l’application macOS_

````markdown
# Compiler Sonore en application native macOS (.dmg)

Ce projet fonctionne immédiatement comme **application de bureau macOS (PWA)** via Safari (**Fichier → Ajouter au Dock**), Chrome ou Edge.

Si vous souhaitez générer un véritable fichier **`Sonore.app` / `Sonore.dmg`** (compatible Apple Silicon M1/M2/M3/M4 et Intel) :

## Prérequis
- Un Mac avec **Node.js 20+** installé

## Étapes dans le Terminal

```bash
# 1. Installer les dépendances du projet
npm install

# 2. Ajouter Electron et l’outil de packaging macOS
npm install -D electron electron-builder

# 3. Compiler l’interface en chemins relatifs pour Electron
npx vite build --base=./

# 4. Générer les fichiers .dmg et .zip macOS
npx electron-builder --mac
```

Les installateurs seront générés dans le dossier **`release/`** (`Sonore-arm64.dmg` pour Apple Silicon et `Sonore-x64.dmg` pour Intel).

## Tester en local sans créer le .dmg

```bash
npx vite build --base=./ && npx electron electron/main.cjs
```

## Notes utiles
- Au premier lancement d’une application non signée sur macOS, faites **clic droit → Ouvrir** sur `Sonore.app`.
- Pour activer les touches média du clavier Mac (Lecture/Pause, Suivant, Précédent), **Sonore** intègre déjà la `Media Session API`.
- La permission microphone est demandée uniquement lorsque vous cliquez sur **Utiliser le micro** dans le module **Vocoder**.
````

---

### `public/icon.svg`
_Icône vectorielle source Sonore (utilisée pour générer les PNG PWA/macOS)_

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bgGrad" cx="50%" cy="30%" r="75%">
      <stop offset="0%" stop-color="#23232A" />
      <stop offset="100%" stop-color="#111113" />
    </radialGradient>
    <radialGradient id="amberGrad" cx="50%" cy="35%" r="65%">
      <stop offset="0%" stop-color="#F7C271" />
      <stop offset="100%" stop-color="#C97E24" />
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bgGrad)" />
  <rect x="6" y="6" width="500" height="500" rx="106" fill="none" stroke="#2F2F38" stroke-width="4" />
  <circle cx="256" cy="256" r="184" fill="#0C0C0E" stroke="#2E2E37" stroke-width="3" />
  <circle cx="256" cy="256" r="160" fill="none" stroke="#1E1E24" stroke-width="2" />
  <circle cx="256" cy="256" r="142" fill="none" stroke="#1B1B21" stroke-width="2" />
  <circle cx="256" cy="256" r="124" fill="none" stroke="#22222A" stroke-width="2" />
  <circle cx="256" cy="256" r="106" fill="none" stroke="#1A1A20" stroke-width="2" />
  <circle cx="256" cy="256" r="78" fill="url(#amberGrad)" />
  <circle cx="256" cy="256" r="68" fill="none" stroke="#111113" stroke-opacity="0.18" stroke-width="2" />
  <circle cx="256" cy="256" r="18" fill="#111113" />
  <!-- Minimal tonearm highlight -->
  <path d="M388 124 L350 286 L332 308" fill="none" stroke="#E5E5E0" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" />
  <circle cx="388" cy="124" r="18" fill="#2A2A32" stroke="#E59A3D" stroke-width="4" />
</svg>
```

---

## 5. Notes techniques importantes pour Claude
- **Moteur MP3** : utilise `@breezystack/lamejs` (ESM compatible Vite 8), et non l’ancien package `lamejs`.
- **TypeScript 7 strict** : attention aux types `Uint8Array<ArrayBuffer>` vs `Uint8Array<ArrayBufferLike>` (notamment dans `id3Parser.ts` et `exporters.ts`).
- **Gemini API côté serveur** : `server.ts` utilise `ai.interactions.create` (et non l’ancien `generateContent`) avec `model: "gemini-helium"`, `store: false`, `response_format: { type: "text", mime_type: "application/json", schema }`, et lit `interaction.output_text` (propriété).
- **PWA + API** : `vite.config.ts` configure `navigateFallbackDenylist: [/^\/api\//]` dans Workbox pour que le Service Worker n’intercepte jamais les requêtes POST vers `/api/karaoke/*`.
- **Pistes vers Jukebox** : les pistes virtuelles (`virtualBuffer`) court-circuitent le cache LRU dans `ensureTrackBuffer` (`src/App.tsx`).
