import { ZipArchive } from 'archiver';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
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
