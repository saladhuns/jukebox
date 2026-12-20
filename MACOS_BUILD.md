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
