import { ZipArchive } from 'archiver';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { KaraokeError, runKaraoke } from './shared/karaoke.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  for (const kind of ['transcribe', 'translate'] as const) {
    app.post(`/api/karaoke/${kind}`, async (req, res) => {
      try {
        res.json(await runKaraoke(kind, req.body, process.env.GEMINI_API_KEY));
      } catch (err) {
        const status = err instanceof KaraokeError ? err.status : 500;
        res.status(status).json({ error: err instanceof Error ? err.message : 'Erreur inconnue.' });
      }
    });
  }

  app.get('/api/download/claude-guide', (_req, res) => {
    const filePath = path.resolve(__dirname, 'CLAUDE_REPRISE.md');
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Fichier CLAUDE_REPRISE.md introuvable.' });
      return;
    }
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="CLAUDE_REPRISE.md"');
    res.sendFile(filePath);
  });

  app.get('/api/download/project-zip', (_req, res) => {
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="sonore-source.zip"');

    const archive = new ZipArchive({ zlib: { level: 6 } });
    archive.on('error', (err: Error) => {
      if (!res.headersSent) {
        res.status(500).json({ error: `Impossible de créer l’archive ZIP : ${err.message}` });
      } else {
        res.end();
      }
    });

    archive.pipe(res);

    const projectRoot = path.resolve(__dirname);
    archive.glob('**/*', {
      cwd: projectRoot,
      dot: true,
      ignore: [
        'node_modules/**',
        'dist/**',
        'dev-dist/**',
        'release/**',
        '.git/**',
        '.env',
        '.env.local',
        '.env.*.local',
        '*.log',
        '*.zip',
        '.DS_Store',
        '**/.DS_Store',
      ],
    });

    archive.finalize().catch(() => {
      if (!res.headersSent) {
        res.status(500).json({ error: 'Erreur lors de la finalisation du ZIP.' });
      }
    });
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(hmrDisabled ? { hmr: false, ws: false } : { hmr: { server: httpServer } }),
      },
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

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Sonore server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Sonore server:', err);
  process.exit(1);
});
