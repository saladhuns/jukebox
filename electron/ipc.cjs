const { app, dialog, ipcMain, safeStorage, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { runKaraoke } = require('./generated/karaoke.cjs');
const encoder = require('./encoder.cjs');

const keyFile = () => path.join(app.getPath('userData'), 'gemini-key.bin');
const defaultOutput = () => path.join(app.getPath('music'), 'Sonore');

function readKey() {
  if (!fs.existsSync(keyFile())) return undefined;
  try {
    return safeStorage.decryptString(fs.readFileSync(keyFile()));
  } catch {
    return undefined;
  }
}

function registerIpc() {
  // Paths stay in the main process: the page only handles opaque source ids.
  const sources = new Map();
  let nextId = 1;
  let outputDir = defaultOutput();
  let running = null;

  const register = (file, album, track) => {
    const id = String(nextId++);
    sources.set(id, { file, album, track });
    return { id, name: path.basename(file), album: album ?? '' };
  };

  ipcMain.handle('key:status', () => fs.existsSync(keyFile()));
  ipcMain.handle('key:save', (_e, raw) => {
    const key = typeof raw === 'string' ? raw.trim() : '';
    if (key.length < 20 || /\s/.test(key)) return { error: 'Cette clé ne semble pas complète.' };
    if (!safeStorage.isEncryptionAvailable()) return { error: 'Le trousseau macOS est indisponible.' };
    fs.writeFileSync(keyFile(), safeStorage.encryptString(key), { mode: 0o600 });
    return {};
  });
  ipcMain.handle('key:delete', () => fs.rmSync(keyFile(), { force: true }));
  ipcMain.handle('key:open-page', () => shell.openExternal('https://aistudio.google.com/apikey'));

  ipcMain.handle('karaoke', async (_e, kind, body) => {
    if (kind !== 'transcribe' && kind !== 'translate') return { error: 'Demande inconnue.' };
    try {
      return { data: await runKaraoke(kind, body, readKey()) };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Erreur inconnue.' };
    }
  });

  ipcMain.handle('encode:info', () => ({ ready: Boolean(encoder.findFfmpeg()), outputDir }));
  ipcMain.handle('encode:cds', async () =>
    (await encoder.readAudioCds()).flatMap((cd) => cd.files.map((f, i) => register(f, cd.name, i + 1)))
  );
  ipcMain.handle('encode:pick', async () => {
    const res = await dialog.showOpenDialog({
      title: 'Choisir des fichiers audio, des vidéos ou des dossiers',
      properties: ['openFile', 'openDirectory', 'multiSelections'],
    });
    return res.canceled ? [] : (await encoder.expandPaths(res.filePaths)).map((f) => register(f));
  });
  ipcMain.handle('encode:output', async () => {
    const res = await dialog.showOpenDialog({
      title: 'Dossier d’enregistrement',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (!res.canceled) outputDir = res.filePaths[0];
    return outputDir;
  });
  ipcMain.handle('encode:reveal', () => {
    fs.mkdirSync(outputDir, { recursive: true });
    return shell.openPath(outputDir);
  });
  ipcMain.handle('encode:cancel', () => running?.abort());

  ipcMain.handle('encode:run', async (e, { id, format }) => {
    const src = sources.get(id);
    const ffmpeg = encoder.findFfmpeg();
    if (!src) return { error: 'Source introuvable.' };
    if (!ffmpeg) return { error: 'ffmpeg est introuvable.' };
    if (running) return { error: 'Un encodage est déjà en cours.' };
    running = new AbortController();
    try {
      const output = await encoder.encodeFile({
        ffmpeg,
        input: src.file,
        outDir: src.album ? path.join(outputDir, encoder.safeName(src.album)) : outputDir,
        format,
        tags: src.album ? { album: src.album, track: src.track, title: path.parse(src.file).name } : {},
        signal: running.signal,
        onProgress: (value) => !e.sender.isDestroyed() && e.sender.send('encode:progress', { id, value }),
      });
      return { name: path.basename(output), folder: src.album ?? '', bytes: await fs.promises.readFile(output) };
    } catch (err) {
      if (running.signal.aborted) return { cancelled: true };
      return { error: err instanceof Error ? err.message : 'Échec de l’encodage.' };
    } finally {
      running = null;
    }
  });
  app.on('before-quit', () => running?.abort());
}

module.exports = { registerIpc };
